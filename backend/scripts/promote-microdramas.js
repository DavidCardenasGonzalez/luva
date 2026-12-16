'use strict';

// IAM console transport: reuses the same transactional catalog repository as the API.
const { CloudFormationClient, DescribeStacksCommand, ListStackResourcesCommand } = require('@aws-sdk/client-cloudformation');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, ScanCommand, PutCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');
const { S3Client, HeadObjectCommand, CopyObjectCommand } = require('@aws-sdk/client-s3');
const { mkdir, writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { createCharactersRepository } = require('../dist/characters');
const { createAdminMicrodramasRepository, normalizeAdminMicrodrama } = require('../dist/admin/microdramas');
const { validateMicrodramaManifest } = require('../dist/microdramas-data');
const config = { region: process.env.AWS_REGION || 'us-west-2' };
const db = DynamoDBDocumentClient.from(new DynamoDBClient(config), { marshallOptions: { removeUndefinedValues: true } });

async function scan(table) {
  const rows = [];
  let cursor;
  do {
    const page = await db.send(new ScanCommand({ TableName: table, ConsistentRead: true, ExclusiveStartKey: cursor }));
    rows.push(...page.Items || []);
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  return rows;
}

async function connectIam(stage) {
  if (!['dev', 'prod'].includes(stage)) throw new Error('Stage inválido.');
  const StackName = stage === 'prod' ? 'LuvaStack' : 'LuvaDevStack';
  const cf = new CloudFormationClient(config);
  const stack = await cf.send(new DescribeStacksCommand({ StackName }));
  const outputs = Object.fromEntries(stack.Stacks[0].Outputs.map(row => [row.OutputKey, row.OutputValue]));
  const resources = [];
  let NextToken;
  do {
    const page = await cf.send(new ListStackResourcesCommand({ StackName, NextToken }));
    resources.push(...page.StackResourceSummaries);
    NextToken = page.NextToken;
  } while (NextToken);
  const table = prefix => {
    const found = resources.find(row => row.ResourceType === 'AWS::DynamoDB::Table' && row.LogicalResourceId.startsWith(prefix));
    if (!found) throw new Error(`Falta la tabla ${prefix} en ${stage}.`);
    return found.PhysicalResourceId;
  };
  const tables = { characters: table('CharactersTable'), series: table('MicrodramasTable'), posts: table('CharacterPostsTable'), biographies: table('CharacterBiographiesTable') };
  const characters = createCharactersRepository(tables.characters, db);
  return { tables, outputs, characters, repo: createAdminMicrodramasRepository(db, characters, tables.series) };
}

function rewriteAssets(value, source, target, assets = new Map()) {
  if (typeof value === 'string' && value.startsWith(source.AssetsUrl + '/')) {
    const url = new URL(value);
    if (url.search || url.hash) throw new Error('No se admiten URLs de assets firmadas.');
    const key = decodeURIComponent(url.pathname.slice(1));
    const destination = `promoted/dev/${key}`;
    assets.set(key, destination);
    return `${target.AssetsUrl}/${destination.split('/').map(encodeURIComponent).join('/')}`;
  }
  if (Array.isArray(value)) return value.map(item => rewriteAssets(item, source, target, assets));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewriteAssets(item, source, target, assets)]));
  return value;
}

function content(row) {
  if (!row) return undefined;
  const { version, schemaVersion, createdAt, updatedAt, ...rest } = row;
  return rest;
}

async function promote(options) {
  if (options.from !== 'dev' || options.stage !== 'prod') throw new Error('Usa promote --from dev --stage prod.');
  const source = await connectIam('dev');
  const target = await connectIam('prod');
  const sourceRows = await scan(source.tables.series);
  const sourceIds = sourceRows.filter(row => row.sk === 'META').map(row => row.seriesId);
  const sourceSeries = [];
  for (const id of sourceIds) sourceSeries.push(await source.repo.get(id));
  const targetRows = await scan(target.tables.series);
  const targetCharacters = await scan(target.tables.characters);
  const sourceCharacters = await scan(source.tables.characters);
  const ids = new Set(sourceSeries.flatMap(row => row.manifest.series.chatCharacterIds));
  for (const id of ids) if (!sourceCharacters.some(row => row.characterId === id)) throw new Error(`Falta personaje en dev: ${id}`);
  const assets = new Map();
  const characters = sourceCharacters.filter(row => ids.has(row.characterId)).map(row => rewriteAssets(row, source.outputs, target.outputs, assets));
  const series = sourceSeries.map(row => normalizeAdminMicrodrama(rewriteAssets(row.manifest, source.outputs, target.outputs, assets)));
  const extra = [];
  for (const type of ['posts', 'biographies']) {
    const originals = await scan(target.tables[type]);
    const rows = (await scan(source.tables[type])).filter(row => ids.has(row.characterId));
    // Long biographies also have a semantic index: never silently copy text alone.
    if (type === 'biographies' && rows.some(row => !originals.some(old => old.characterId === row.characterId && old.biography === row.biography))) {
      throw new Error('Una biografía larga difiere: sincroniza su índice semántico mediante la API antes de promover.');
    }
    extra.push({ type, originals, rows: rows.map(row => rewriteAssets(row, source.outputs, target.outputs, assets)) });
  }
  for (const manifest of series) {
    if (manifest.series.publicationStatus === 'published') {
      const errors = validateMicrodramaManifest({ ...manifest, episodes: manifest.episodes.filter(row => row.publicationStatus === 'published') }, characters);
      if (errors.length) throw new Error(`Serie inválida ${manifest.series.seriesId}: ${errors.join(', ')}`);
    }
  }
  const plans = [];
  for (const manifest of series) {
    const current = await target.repo.get(manifest.series.seriesId).catch(error => { if (error.code !== 'MICRODRAMA_NOT_FOUND') throw error; });
    plans.push({ manifest, current, action: !current ? 'create' : isDeepStrictEqual(current.manifest, manifest) ? 'unchanged' : 'replace' });
  }
  const s3 = new S3Client(config);
  const copies = [];
  for (const [key, destination] of assets) {
    const head = await s3.send(new HeadObjectCommand({ Bucket: source.outputs.AssetsBucketName, Key: key }));
    const old = await s3.send(new HeadObjectCommand({ Bucket: target.outputs.AssetsBucketName, Key: destination })).catch(error => { if (error.$metadata?.httpStatusCode !== 404) throw error; });
    if (old?.Metadata?.['source-etag'] !== head.ETag || old.ContentLength !== head.ContentLength) copies.push({ key, destination, head });
  }
  console.log(JSON.stringify({ stage: 'prod', from: 'dev', mode: options.apply ? 'apply' : 'plan', series: plans.map(({ manifest, action }) => ({ id: manifest.series.seriesId, title: manifest.series.title, action, episodes: manifest.episodes.length, characters: manifest.series.chatCharacterIds })), characters: characters.length, assetsToCopy: copies.length, posts: extra.find(row => row.type === 'posts').rows.length }, null, 2));
  if (!options.apply) return;
  const folder = resolve(__dirname, '../../output/microdramas-promotions');
  await mkdir(folder, { recursive: true });
  const backup = resolve(folder, `${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  await writeFile(backup, JSON.stringify({ stage: 'prod', series: targetRows, characters: targetCharacters, extra: extra.map(({ type, originals }) => ({ type, rows: originals })) }), { mode: 0o600, flag: 'wx' });
  console.log(`Backup: ${backup}`);
  for (const { key, destination, head } of copies) {
    await s3.send(new CopyObjectCommand({ Bucket: target.outputs.AssetsBucketName, Key: destination, CopySource: `${source.outputs.AssetsBucketName}/${key.split('/').map(encodeURIComponent).join('/')}`, CopySourceIfMatch: head.ETag, MetadataDirective: 'REPLACE', Metadata: { ...head.Metadata, 'source-etag': head.ETag }, ContentType: head.ContentType, CacheControl: head.CacheControl, ContentDisposition: head.ContentDisposition, ContentEncoding: head.ContentEncoding }));
    const verified = await s3.send(new HeadObjectCommand({ Bucket: target.outputs.AssetsBucketName, Key: destination }));
    if (verified.ContentLength !== head.ContentLength || verified.Metadata?.['source-etag'] !== head.ETag) throw new Error('Falló la verificación de un archivo copiado.');
  }
  for (const row of characters) {
    const current = targetCharacters.find(old => old.characterId === row.characterId);
    if (isDeepStrictEqual(content(row), content(current))) continue;
    const now = new Date().toISOString();
    const Item = { ...row, version: (current?.version || 0) + 1, createdAt: current?.createdAt || now, updatedAt: now };
    await db.send(new PutCommand({ TableName: target.tables.characters, Item, ConditionExpression: current ? '#v = :v' : 'attribute_not_exists(characterId)', ...(current ? { ExpressionAttributeNames: { '#v': 'version' }, ExpressionAttributeValues: { ':v': current.version } } : {}) }));
    const read = await db.send(new GetCommand({ TableName: target.tables.characters, Key: { characterId: row.characterId }, ConsistentRead: true }));
    if (!isDeepStrictEqual(read.Item, Item)) throw new Error(`Personaje no verificado: ${row.characterId}`);
  }
  for (const { type, rows, originals } of extra) {
    for (const row of rows) {
      const old = originals.find(item => item.characterId === row.characterId && item.postId === row.postId);
      if (isDeepStrictEqual(content(old), content(row))) continue;
      // Preserve production engagement and existing long biographies.
      if (old) continue;
      await db.send(new PutCommand({ TableName: target.tables[type], Item: row, ConditionExpression: 'attribute_not_exists(characterId)' }));
      const Key = { characterId: row.characterId, ...(type === 'posts' ? { postId: row.postId } : {}) };
      const read = await db.send(new GetCommand({ TableName: target.tables[type], Key, ConsistentRead: true }));
      if (!isDeepStrictEqual(read.Item, row)) throw new Error(`Registro ${type} no verificado.`);
    }
  }
  for (const { manifest, current, action } of plans) {
    const id = manifest.series.seriesId;
    if (action !== 'unchanged') await target.repo.save(manifest, current?.version || 0, id);
    const verified = await target.repo.get(id);
    if (!isDeepStrictEqual(verified.manifest, manifest)) throw new Error(`Serie no verificada: ${id}. Usa show --iam antes de reintentar.`);
    if (manifest.series.publicationStatus === 'published') {
      const response = await fetch(`${target.outputs.ApiBaseUrl}/microdramas/${id}`, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`Catálogo público ${id}: HTTP ${response.status}. Usa show --iam antes de reintentar.`);
      const detail = await response.json();
      const episodes = manifest.episodes.filter(row => row.publicationStatus === 'published');
      if (detail.episodes.length !== episodes.length || detail.episodes.some((row, i) => row.episodeId !== episodes[i].episodeId || row.videoUrl !== episodes[i].videoUrl || row.subtitlesUrl !== episodes[i].subtitlesUrl) || !isDeepStrictEqual(detail.series.chatCharacters.map(row => row.characterId), manifest.series.chatCharacterIds)) throw new Error(`Catálogo público no coincide: ${id}. Usa show --iam antes de reintentar.`);
    }
    console.log(`Verified: ${id} (${manifest.episodes.length} episodios)`);
  }
}

module.exports = { connectIam, promote, rewriteAssets, content };
