# Producción y publicación de microdramas de Luba

Esta guía conserva el flujo usado para **It's a Date!** y sus siguientes capítulos. Al recibir una solicitud de capítulo nuevo, primero identificar los archivos de origen que el usuario adjunte o indique; después montar y revisar el video. Publicar por Post for Me solo cuando el usuario lo pida y usar el horario que indique.

## Preparar otra computadora

Estas instrucciones se probaron en macOS con Apple Silicon; el transcriptor MLX requiere ese hardware. En otra plataforma, consigue o genera un SRT en inglés con una herramienta compatible y continúa desde «Montaje del video». Los scripts gráficos usan fuentes Arial de macOS y necesitan adaptación en otros sistemas.

1. Actualiza el repositorio en la computadora nueva y abre su carpeta raíz en la terminal o en Codex. Confirma que contiene esta guía, `AGENTS.md` y los scripts de `scripts/`.
2. Instala Python 3.11 y FFmpeg. El FFmpeg elegido debe incluir los filtros `subtitles` (libass) y `drawtext`, además de los codificadores H.264 y AAC. Verifica, por ejemplo, con `ffmpeg -filters` y `ffmpeg -encoders`. Los scripts usan primero `infra/node_modules/ffmpeg-static/ffmpeg` si existe; para escoger otro define `FFMPEG` con la ruta completa.
3. Crea un entorno virtual fuera de `output/` y actívalo. Desde la raíz del repo:

   ```sh
   python3.11 -m venv .venv-microdrama
   source .venv-microdrama/bin/activate
   python -m pip install -r scripts/requirements-microdrama.txt
   ```

   Ejecuta los comandos de esta guía con el entorno activado para que `python3` encuentre Pillow. La primera transcripción descarga el modelo público; las siguientes usan la caché local. Para transcribir, `ffmpeg` también debe estar disponible en `PATH`.
4. El logo reutilizable está en `assets/microdramas/luva_logo.png`. Descarga los videos y la portada original de la serie. El directorio `output/` está ignorado por Git, por lo que los medios y entregables de otra computadora no aparecerán automáticamente.
5. Para publicar en redes, copia `scripts/environment.local.example.json` a `scripts/environment.local.json` y reemplaza el marcador por la clave de Post for Me **en esa computadora**. El archivo local está ignorado por Git; no pegues la clave en el chat ni la incluyas en un commit. La edición y la transcripción local no requieren esta clave.

Para instalar episodios en la app Luva, en lugar de publicarlos en redes, sigue [ADMIN.md](ADMIN.md): utiliza una sesión administrativa y configuración de backend independientes de la clave de Post for Me.

## Generar subtítulos en inglés

Si no hay SRT, usa el transcriptor local en una Mac con Apple Silicon y el entorno activado:

```sh
python scripts/transcribe_microdrama.py \
  --output-dir output/mi_serie \
  /ruta/episode_01.mp4 /ruta/episode_02.mp4
```

Produce `episode_01_en.srt`, `episode_02_en.srt`, etc. No reemplaza archivos existentes salvo que se indique `--overwrite`. El modelo usado es `mlx-community/whisper-large-v3-turbo`; se puede cambiar con `--model`. La transcripción es automática: contrasta el texto y los tiempos con el audio y el guion si existe, especialmente nombres, cifras, silencios y frases poco claras. Corrige los SRT antes de quemarlos; no inventes diálogo. El transcriptor puede omitir o repetir palabras, y sus filtros pueden eliminar fragmentos.

Una vez revisado el SRT, ejecuta el montaje y crea la portada de cada capítulo con las instrucciones siguientes. El proceso no programa ninguna publicación automáticamente: para cada post indica el caption apropiado para la serie y el horario solicitado, y usa el script de Post for Me. Registra los ID y comprueba los resultados de cada red después de la hora programada antes de cualquier reintento.

## Archivos por capítulo

- Video original del capítulo (`episode_NN.mp4`).
- Subtítulos SRT en inglés (`episode_NN_en.srt`). No agregar subtítulos en español salvo que el usuario cambie esa instrucción.
- Clip final/cierre que corresponda a la serie.
  Si la serie no tiene cierre y se pide omitirlo, deja `CLOSING` sin definir; el montaje conserva el audio original del capítulo.
- Logo Luva y arte original de portada. Reutilizar el arte existente; no generar una portada nueva salvo que el usuario lo pida.

Los medios y entregables generados se guardan en `output/its_a_date_episode_01/` (ignorado por Git). Las herramientas reutilizables están en `scripts/` y la guía en este archivo.

## Montaje del video

Desde la raíz del repo, pasa los archivos del nuevo capítulo y reutiliza el logo y el clip de cierre locales:

```sh
EPISODE="/ruta/episode_03.mp4" \
CLOSING="/ruta/closing.mp4" \
EN_SRT="/ruta/episode_03_en.srt" \
ASSET_DIR="output/its_a_date_episode_01" \
OUTPUT_NAME="its_a_date_episode_03.mp4" \
./scripts/assemble_microdrama.sh
```

El formato predeterminado vigente desde el capítulo 13 es un par de pills flotantes y centradas con “Learn English with Stories” y el logo Luva, ubicadas con margen superior de 78 px, 54 px de alto, padding horizontal de 22 px y separación de 14 px. El montaje quema solo subtítulos ingleses blancos con contorno negro opaco y 48 px de margen lateral por lado; concatena el cierre al final conservando su audio. Exporta video vertical 480 × 854 a 30 fps, H.264 CRF 20 y AAC. El estilo anterior de banda superior se puede pedir explícitamente con `BRAND_STYLE=bar`; para ocultar el mensaje y dejar solo el logo, pasar `TAGLINE=''`. Si se usa otro FFmpeg, definir `FFMPEG=/ruta/a/ffmpeg`.

`scripts/make_brand_overlay.py` crea las pills y requiere Pillow. Ejemplo:

```sh
EPISODE="/ruta/episode_11.mp4" \
EN_SRT="/ruta/episode_11_en.srt" \
OUTPUT_NAME="its_a_date_episode_11.mp4" \
ASSET_DIR="output/its_a_date_episode_01" \
./scripts/assemble_microdrama.sh
```

## Portada

Usa el archivo gráfico original y añade el número con código:

```sh
python3 scripts/make_microdrama_cover.py \
  --input "/ruta/¡Es una cita! Romance bilingüe.png" \
  --output "output/its_a_date_episode_01/cover_chapter_03.png" \
  --chapter 3
```

La etiqueta aparece grande como **Chapter N** en inglés, sobre una caja rosa de alto contraste. FFmpeg genera el rótulo; no hace falta Pillow ni un generador de imágenes.

## Programación en Post for Me

La credencial de proyecto está en `scripts/environment.local.json` bajo `POST_FOR_ME_API_KEY`. El archivo es local/ignorado por Git: no copiar su valor a chats, logs, código ni capturas. El script consulta las conexiones actuales y selecciona solamente las cuentas conectadas de Instagram `luva.ingles`, TikTok `Luva` y YouTube `Luva Ingles`; no selecciona otras cuentas. Por defecto programa las tres, con Instagram en Reels, y adjunta la portada como thumbnail donde la plataforma la admite.

Ejemplo para programar a una hora de iniciar la operación:

```sh
python3 scripts/publish_microdrama.py \
  --video output/its_a_date_episode_01/its_a_date_episode_03.mp4 \
  --cover output/its_a_date_episode_01/cover_chapter_03.png \
  --chapter 3 \
  --in-minutes 60
```

También admite `--at "YYYY-MM-DDTHH:MM:SS-05:00"` para una hora exacta de Cancún, `--now` para publicar tan pronto como Post for Me lo procese, y `--platforms youtube` para un solo destino. Si el usuario no da hora, preguntarle antes de programar/publicar. El caption predeterminado usa el número del capítulo seguido de “A love story in two languages. ❤️”, el mensaje fijo “Learn English with stories you’ll love!”, la invitación a descargar Luva y los hashtags `#LearnEnglish #EnglishWithStories #LearnEnglishWithLuva`. Se puede reemplazar con `--caption` si el usuario da otro texto.

El script sube ambos assets mediante URLs temporales y crea el post con `scheduled_at` ISO 8601. Solo imprime el ID, el estado y los destinos, nunca la API key, URLs firmadas ni respuestas completas. La respuesta de detalle `GET /v1/social-posts/{id}` puede contener tokens OAuth: no imprimirla, guardarla ni pegarla en una respuesta. Para confirmar el resultado por plataforma, abrir el post en Post for Me o consultar un endpoint de resultados limitando explícitamente los campos impresos.

## Revisión y problemas conocidos

Antes de programar, revisar un fotograma con subtítulo largo y uno del cierre. Confirmar inglés únicamente, margen lateral, logo en el episodio y que el cierre tenga audio.

La API puede aceptar un post como `scheduled` aunque la publicación futura falle en una plataforma. En el primer capítulo YouTube rechazó la subida con HTTP 429 por su cuota de **Video Uploads per day**; esa cuota puede volver a afectar la cuenta de YouTube. Después de la hora programada, revisar el resultado de cada plataforma. Si fallan Instagram o TikTok no volver a publicar las tres juntas sin comprobar cuáles sí salieron, para evitar duplicados; si solo falla YouTube por cuota, subirlo por YouTube Studio cuando sea necesario.

La portada personalizada de YouTube no es fiable para Shorts. La portada sí se adjunta en el payload porque está disponible para otros destinos y puede funcionar donde cada plataforma lo permita. [Documentación de thumbnails de Post for Me](https://www.postforme.dev/resources/customizing-video-thumbnails).

**Seguimiento de seguridad:** al consultar el detalle del capítulo 1, Post for Me incluyó tokens OAuth en la respuesta. No están copiados en los archivos del proyecto. Después de que termine la programación del capítulo 2, volver a autorizar las tres cuentas de Luba para renovar sus tokens. No consultar ni imprimir respuestas completas del endpoint de detalle.

## Publicación registrada

- **It's a Date! — Chapter 1:** el registro de Post for Me tiene el caption `It's a Date! — Chapter 1 💕 A love story in two languages.`. Instagram y TikTok se publicaron; YouTube devolvió el error de cuota y se subió manualmente a YouTube Studio.
- **It's a Date! — Chapter 2:** post `sp_3EQY4f6ztNdX730Q787y`, aceptado como `scheduled` para el 25 de octubre de 2026 a las 12:10 p. m. hora de Cancún. Está dirigido a las tres cuentas conectadas y lleva `cover_chapter_02.png`. Hay que revisar el resultado por plataforma después de la hora programada.
- **It's a Date! — Chapter 3:** post `sp_iriLbJtXezZpRqOxjqkm`, aceptado como `scheduled` para el 25 de octubre de 2026 a las 3:00 p. m. hora de Cancún.
- **It's a Date! — Chapter 4:** post `sp_6HKo8PthATDVoyq9ZfOk`, aceptado como `scheduled` para el 25 de octubre de 2026 a las 6:00 p. m. hora de Cancún.
- **It's a Date! — Chapter 5:** post `sp_PJzaOPVk62Xkpvyh8wFjg`, aceptado como `scheduled` para el 25 de octubre de 2026 a las 9:00 p. m. hora de Cancún.
- **It's a Date! — Chapter 6:** post `sp_CV5Q5EYl6SipM833BI`, aceptado como `scheduled` para el 26 de octubre de 2026 a las 12:00 p. m. hora de Cancún.
- **It's a Date! — Chapter 7:** post `sp_aqH455au36WE8yd4cTLo0`, aceptado como `scheduled` para el 26 de octubre de 2026 a las 2:30 p. m. hora de Cancún.
- **It's a Date! — Chapter 8:** post `sp_cJXKM8hGOl7PZNCC2uinD`, aceptado como `scheduled` para el 26 de octubre de 2026 a las 5:00 p. m. hora de Cancún.
- **It's a Date! — Chapter 9:** post `sp_h1RXGlfWPeC0L0j4QYEL`, aceptado como `scheduled` para el 26 de octubre de 2026 a las 7:30 p. m. hora de Cancún.
- **It's a Date! — Chapter 10:** post `sp_bq7oPT8YxP56eFMbeCM0`, aceptado como `scheduled` para el 26 de octubre de 2026 a las 10:00 p. m. hora de Cancún.
- **It's a Date! — Chapter 11:** post `sp_6u8Wd7vMb2JmyXVcAQc`, creado el 28 de octubre de 2026 con estado `processing`. En la última revisión Instagram, TikTok y YouTube seguían pendientes; no repetir ni crear otro post hasta consultar resultados por plataforma.
- **It's a Date! — Chapter 12:** post `sp_iHptMaBF2Y6ek7W5uXl`, aceptado como `scheduled` para el 28 de octubre de 2026 a las 9:00 p. m. hora de Cancún.
- **It's a Date! — Chapter 13:** post `sp_A8qAboRz8w1Zh2WyX2YEZ`, aceptado como `scheduled` para el 29 de octubre de 2026 a las 12:00 p. m. hora de Cancún.
- **It's a Date! — Chapter 14:** post `sp_dDKvhpltGby2druBkoMS`, aceptado como `scheduled` para el 29 de octubre de 2026 a las 6:00 p. m. hora de Cancún.
- **It's a Date! — Chapter 15:** post `sp_wmRK0gyMqDZnuK7XBuYDS`, aceptado como `scheduled` para el 30 de octubre de 2026 a las 12:00 p. m. hora de Cancún.

Los capítulos 3–15 están programados en las tres cuentas conectadas. No se programó un capítulo 16 porque aún no hay video ni SRT disponible. Revisar el resultado por plataforma después de cada hora; `scheduled` confirma la programación, no que cada red terminó publicando correctamente.

- **Nobody’s Children — Chapters 1–15:** accepted as `scheduled` for November 4–6, 2026, five chapters per day, on Instagram `luva.ingles`, TikTok `luva`, and YouTube `luva ingles`. Chapters 1–5 are November 4 at 2:00, 4:00, 6:00, 8:00, and 10:00 p.m.; chapters 6–10 are November 5 at 9:00 a.m., noon, 3:00, 6:00, and 9:00 p.m.; chapters 11–15 are November 6 at the same times. All times are America/Cancun (EST). Post IDs by chapter: 1 `sp_YqUrIp8MJArY0LAFtgi`, 2 `sp_INe2FEXonppBiJZjcZdCI`, 3 `sp_vG9BgiY1v83NacT94OWVJ`, 4 `sp_vuGUjxv7XxiK40tVPtnHj`, 5 `sp_ASXhTENG13R4HQ3zDjP`, 6 `sp_1J4KyEsPFW4V7oBoYfd`, 7 `sp_BoEwZfCHM4HCDRb3FDYyK`, 8 `sp_PbdoLZgb1ZA8k7ewW5xT`, 9 `sp_Ic2OuNwm10zBnLRvabXi`, 10 `sp_rIrdSMfCvzvqXMoZocxhC`, 11 `sp_YilRr0emmjZLkFOEpDf`, 12 `sp_3vhtcnPjq9yDf6buk2RTM`, 13 `sp_FyIp88PVgpu5oIywukQwH`, 14 `sp_TVq4UYRRhGDiljDvyNyU5`, and 15 `sp_AuXZFACVaUjLDeC4eujVA`. The user requested no closing clip; check each platform’s result after its scheduled time before considering any retry.
- **My Wedding Day - Chapters 1-15:** all accepted as `scheduled` on Instagram `luva.ingles`, TikTok `luva`, and YouTube `luva ingles`, with covers and the fixed caption. Ch. 1-5: Nov 7, 2026 at 12:00, 14:00, 16:00, 18:00, 20:00; ch. 6-10: Nov 8 at 09:00, 12:00, 15:00, 18:00, 21:00; ch. 11-15: Nov 9 at the same times. America/Cancun (EST). IDs: 1 sp_2MDUvsWz5OjgffGqhFWO; 2 sp_9IhA1xJuecod5037eoGqM; 3 sp_6c8LwY0qizGxVluyTb6Lw; 4 sp_1DVmbTz15wTixVWdPNPY; 5 sp_DZyt0gUlXJKxjF2t155m3; 6 sp_76nCiF53kmKC4Fhi108H; 7 sp_w06lsb9QNTKbDUY0v0rz; 8 sp_A5KnZ57nCKxELEvNYn0I1; 9 sp_bvG2kvOXHCQ0facTomDdb; 10 sp_S4gdMSi8paTvyIzktAyqO; 11 sp_ZrVJIrFwufwRYoAsl1Plh; 12 sp_1yuXLYvRvdDWNPhKOjR2I; 13 sp_jczjOSGi2GDnZ3YMOXg7; 14 sp_OCLJq5gw46V5knwBmMrHB; 15 sp_AJzGtwlJ590eFm9M3ZIx. Check platform delivery after each time; `scheduled` does not confirm publication.
- **I Married a Vampire - Chapters 1-24:** all videos were edited with the centered floating Luva pills, English-only subtitles with opaque black outlines, and their original audio; no closing clip was available or added. Covers use the official `I Married a Vampire - Cover.png` art with the English chapter label. All 24 posts were accepted as `scheduled` on Instagram `luva.ingles`, TikTok `luva`, and YouTube `luva ingles`, using the fixed promotional caption. Chapters 3-24 were updated with the official cover while still scheduled; chapters 1-2 had already reached `processed` and retain the earlier frame thumbnail. Chapter 1-3: Nov 10, 2026 at 20:00, 21:00, 22:00; ch. 4-8: Nov 11 at 09:00, 12:00, 15:00, 18:00, 21:00; ch. 9-13: Nov 12 at the same times; ch. 14-18: Nov 13 at the same times; ch. 19-23: Nov 14 at the same times; ch. 24: Nov 15 at 09:00. All times America/Cancun (EST). Post IDs by chapter:
- 1 `sp_RgZ2dhokVTrYwRXe8wTS`; 2 `sp_vKiwau0L3IPvvlqJMDrFm`; 3 `sp_Gocsm0A2vYqsHPzaZS3Dt`; 4 `sp_P2nCebPQOisY7pvvUU0PN`; 5 `sp_UEiNgpERihNPjTYheSB`; 6 `sp_mO9vPIiSFxP10th7Ak2AH`; 7 `sp_ohS0CO3HZL83Ix1ckcrw8`; 8 `sp_ckwRtGQRxWx3240Fwbzp4`.
- 9 `sp_29ptzHNozgb87ENDlawkp`; 10 `sp_8nXq6zkyCFplnjODIUUwK`; 11 `sp_EDWLGV7q5Prh4qlibksVe`; 12 `sp_qaHHZWOBpLGtVF51AXxJn`; 13 `sp_k9DnxmCheVmgowNfUCsB`; 14 `sp_G7VMLV8QSWiZ0qaWCEnxD`; 15 `sp_xtw3TRAfNoWs6t6UVnAYE`; 16 `sp_IuEUYQn5MVlRFwEFpIBVw`.
- 17 `sp_bbDA2dbjG9tSHwgxiwFy`; 18 `sp_mMwH81XKDbXQgdZwLCZ`; 19 `sp_L0XiR4KJoELQW89NPI1`; 20 `sp_bChSXZHFUKJ4PrH3RO7Rj`; 21 `sp_typJGCT4nup7s9XYMAf9`; 22 `sp_Lqysm7JB18OntiJTy81X`; 23 `sp_IxqGwwzvH5rHVhDl9oq8`; 24 `sp_2Xh7ReuYYjqgmaF9bPSJ`. Check delivery result on each platform after the scheduled time; `scheduled` is not confirmation of successful publication.

- **Everything Must Go — Chapters 1–13:** accepted as `scheduled` on Instagram `luva.ingles`, TikTok `luva`, and YouTube `luva ingles`, with the original cover, English subtitles, floating Luva branding, and original audio; no closing clip. At the user’s explicit request, chapter 1 retains the unintelligible original subtitle at 00:14–00:20. Chapter 11 corrects $7.50 to $750. Chapters 1–3: Nov 15, 2026 at 15:00, 18:00 and 21:00; chapters 4–8: Nov 16 at 09:00, 12:00, 15:00, 18:00 and 21:00; chapters 9–13: Nov 17 at the same times. All times America/Cancun. IDs by chapter: 1 `sp_tdBNcX0B6CIJ54hp55ICJ`; 2 `sp_4gsqrGPMzdTxg4nTV1cJ`; 3 `sp_uBBi63Q2JIVKCJKRhpa7S`; 4 `sp_oImvoN6v3WSviXaJ4PYe`; 5 `sp_k15TgRqUXnMQsdR5eLi1`; 6 `sp_GebmCX5P8Wv0GPqoGsX5A`; 7 `sp_utlaLAx92VS4iFeb2aMD`; 8 `sp_fxlhtSTKTTYCea9y7RHpZ`; 9 `sp_oniG5ApluB4gVpJHGiSI`; 10 `sp_8MQjd5L2YG0Hv5J16Vpx`; 11 `sp_rBoddsKj7wnqYSQSmes`; 12 `sp_BqdNp8YsHAqBUwY1tmoX`; 13 `sp_bR4tjUEHBPhqaY6MnUyPy`. Check each platform after its scheduled time; `scheduled` is not confirmation of publication.

- **No One Leaves — Chapters 1–31:** accepted as `scheduled` on Instagram `luva.ingles`, TikTok `luva`, and YouTube `luva ingles`. Original cover, floating Luva branding, original audio and locally generated English subtitles; no closing clip was available. The subtitles were transcribed automatically and may contain errors. Chapters 1–30: Nov 19–24, 2026, five daily at 09:00, 12:00, 15:00, 18:00 and 21:00; chapter 31: Nov 25 at 09:00. All times America/Cancun. IDs by chapter: 1 `sp_LnWYgwmvNy7HPKvNvCcTU`; 2 `sp_92xS75lzUs8dTIw9W`; 3 `sp_QDXWjiOWJzgulZdBUYmP4`; 4 `sp_3NPkoDWFhS70BNREP221W`; 5 `sp_ZnatLAEAbDlFIJeccJtvA`; 6 `sp_kJicJIL0PsLUsClvmEk`; 7 `sp_mBJ2YiCwe7olyTHOjed6`; 8 `sp_XG1GsIrzqnq0wnwiY0KER`; 9 `sp_G5iqF2nxnWJBFrRh0YEm`; 10 `sp_C5WS5BfDzFHCEzoCp7f5`; 11 `sp_IR3hunl9D5j2aSopHA7rh`; 12 `sp_NglsB9ib5L0ZaSzOPiSMI`; 13 `sp_Ztn8UWsrbE2EdfvcGHLRk`; 14 `sp_8uRaLniI8qv7PFDCRif`; 15 `sp_CWhvJl0McAjIPZQMxhb9`; 16 `sp_du5lxiKOM5pMX6Ss9DVD`; 17 `sp_DE7ndDZH8EHsVuJdz2EkJ`; 18 `sp_4ZUzLwJboYVyM4R4LCI`; 19 `sp_IrOThf84tAjihaX3yacl`; 20 `sp_BKMWM9we6uVsZ18uXxb`; 21 `sp_MPxsJbovCuPKlNHlR4y`; 22 `sp_leHNJCwhkT5jbvdwtNJy`; 23 `sp_LSsPwS1VmnXZohKvML3v`; 24 `sp_QGlUr5W8XyELkoZbgUdYz`; 25 `sp_zoYauKV3S27Y02qdwPwIH`; 26 `sp_BkCFFdFPuFwRYrJcp8O3`; 27 `sp_0egpqyxtS0pTm6wmDmJl`; 28 `sp_gQX86yhJwuwfhv7faWgiU`; 29 `sp_esZhrpBpiqn9RIpo2tAY`; 30 `sp_OfKTiFIaC0jclb3myhwO`; 31 `sp_baDtjAfVlB992lknvGg3C`. Check each platform after its scheduled time; `scheduled` is not confirmation of publication.

- **The 5 A.M. Call — Chapters 1–27:** accepted as `scheduled` on Instagram `luva.ingles`, TikTok `luva`, YouTube `luva ingles`. Chapter 1 Nov 24 at 21:00; chapters 2–26 Nov 25–29 at 09:00, 12:00, 15:00, 18:00, 21:00; chapter 27 Nov 30 at 09:00, America/Cancun. Chapters 1–3 were early versions as authorized. English subtitles generated locally. Chapter 27 results checked Dec 1: successful on all three platforms. Other chapters require platform result checks before retry. IDs by chapter: 1 `sp_qoj2J9cSWJtAzusJJ1D`; 2 `sp_Xdo4VxpcVg70klTGoejC2`; 3 `sp_tkiOFzccVw62F29dWbhvD`; 4 `sp_vhDKXcAOFfmImWCdQqLq`; 5 `sp_bCRkZ2ZZEO0ZJ85qlGr5`; 6 `sp_kstd8LLAXxouYvQ8F16wq`; 7 `sp_kqaNekDv0AsyNzZnfwFWt`; 8 `sp_PYABclyyTYIoiOgaPJNcN`; 9 `sp_tOcSttb2zgS2atDUaUbf`; 10 `sp_ekLrxU4JUk55owZVBquSB`; 11 `sp_6oRg9MzaFycegPo96UQqz`; 12 `sp_B49KUUlM2sOaY87e0Vvsi`; 13 `sp_7TUcgBAtVcsmn1T2rfYe`; 14 `sp_x7Z6KHpEAtyJzkVEz76E`; 15 `sp_YqclbuIFYPXvj1mUMBFw`; 16 `sp_E9b3NZxKpKuQ41WrHu4DY`; 17 `sp_GvmMcNwD8f3NFJj9LLD`; 18 `sp_tBW6Jc0gkC5JAOqN9KNl`; 19 `sp_dwsrFUruXTzkuxm1YxgO`; 20 `sp_HpPRF9iScZ7kkbfY3j2`; 21 `sp_hBTAmjLPBYmoJTV1U6qKg`; 22 `sp_DmoBpym3UXynEk8rNBja`; 23 `sp_BmH7i51klARlN9tFW4VKW`; 24 `sp_L4n3ISuUDU7vNUtOZzvd`; 25 `sp_2mShxyC33OTXwWEjXkqvT`; 26 `sp_PM24pQKY1ZDoSUl6AKG8I`; 27 `sp_KZafRAKsqrjw1BeF8X0`.

- **Eres Real — Chapters 1–10:** accepted as `scheduled` on Instagram `luva.ingles`, TikTok `luva`, YouTube `luva ingles`, December 1–2, 2026 at 09:00, 12:00, 15:00, 18:00 and 21:00 America/Cancun (EST). Original cover and audio; English subtitles generated locally and may contain errors; no closing clip. IDs by chapter: 1 `sp_jo5NP95aoxES3VCjDnbW`; 2 `sp_odo5ePuBaXCmKN8Qls6H`; 3 `sp_ZiSCL0WMhbpdtONC8vsi`; 4 `sp_k7vhEPUlakRKBuy1b1vR6`; 5 `sp_EwtLrNybceqgVBptnaTvc`; 6 `sp_AWGiPRGqf0h6vUhl1AmE`; 7 `sp_1Im60PwhZgQa9bUwMcFQ`; 8 `sp_HDgcyUk8G4TptVGjUjqHi`; 9 `sp_DzgkLf1CXUyg6O8sUT`; 10 `sp_veu0rqbxxdZaNvmseXGfR`. Check delivery per platform after scheduled time.

- **The Last Bell — Chapters 1–38:** accepted as `scheduled` on Instagram `luva.ingles`, TikTok `luva`, YouTube `luva ingles`. Chapters 1–3 Dec 3, 2026 at 15:00, 18:00, 21:00; chapters 4–38 Dec 4–10 at 09:00, 12:00, 15:00, 18:00, 21:00 America/Cancun. Cover created from Nia reference and episode scene. Original audio and automatically generated English subtitles; no closing clip. IDs by chapter: 1 `sp_FfXSE2gutCclAdTJI1yIc`; 2 `sp_ErUEDEmZg32rUDTEVQE`; 3 `sp_ECbdSNZZlKuv3WDavxcD`; 4 `sp_VItTWI2CPDR90lEdCETk6`; 5 `sp_wbKevwI2GWCGCLGh1XaJD`; 6 `sp_EB1sYppxnJVW29j3AnHxg`; 7 `sp_Jr1uEHkCj84ipKApLrW`; 8 `sp_UWOgdcvbBfjyOMTzt8nQP`; 9 `sp_cH0lWFvP3NDeTEb6CA8VI`; 10 `sp_3I2JIu99RYkTf0xYZlgHA`; 11 `sp_VpyfuAqJsanPD8Mj3fo7`; 12 `sp_W8BpgbCOpPv4edZwAG3D4`; 13 `sp_A93UjFjOOSGuljKYChki6`; 14 `sp_J46T1Xl0Cd952vZnp7Fd1`; 15 `sp_PtUdjV0xwhkPCZa2TEYDU`; 16 `sp_L4iB2HX6sJbmDw8liPEk`; 17 `sp_SalcnnJZTPO1g41u4ct41`; 18 `sp_hDo7ua5Aq1aeG7A4xgQM`; 19 `sp_buUtgdNhZiVEv0BmZRHUZ`; 20 `sp_MJPdHO9kZdQoE30fUyuJL`; 21 `sp_9V9kgbU5jkxNueSH247`; 22 `sp_36h8GAEfwhL3KHHBoHd`; 23 `sp_k7sgjw5exnNbd4jr8qr9p`; 24 `sp_YlFiryvGCrljj0a6taec`; 25 `sp_fsNxIGBbj9suj8BU2NHT`; 26 `sp_RQ1VxBFIxhtMeAO4TDoB`; 27 `sp_G52NZQS9CrVmjCRzFaFJv`; 28 `sp_d5wyChNTWUQQFdbPUpQgq`; 29 `sp_EDDV8Jgx6SSEorEFYruH`; 30 `sp_TpZrxfwgdp95PDyNfbmt`; 31 `sp_dSPTeeFZR0lTHsPZg5nTu`; 32 `sp_Bz8DYdRgJYHxYDQ3Ap2`; 33 `sp_U04t29RHV9LSAAcltxMZM`; 34 `sp_E5JYHzsApzt07rzo4rDrW`; 35 `sp_wZPL0tr2twRCmxiWATX6`; 36 `sp_3JtlTZWf6yE5Q7zEf95v3`; 37 `sp_wnkBWZkOR7eDdz9JploG`; 38 `sp_zfAdNnC63KaBlMyLI1IbB`. Check each platform after its scheduled time.

- **Under His Roof — Chapters 1–16:** accepted as `scheduled` on Instagram `luva.ingles`, TikTok `luva`, YouTube `luva ingles`. Chapters 1–15 Dec 14–16, 2026 at 09:00, 12:00, 15:00, 18:00, 21:00; chapter 16 Dec 17 at 09:00, America/Cancun. Original cover and audio, locally generated English subtitles; no closing clip. IDs by chapter: 1 `sp_3BaDbqdxd4fqDOzbV4Rv9`; 2 `sp_sL3FWpxSLGUUqNdVStKU`; 3 `sp_Y4o7sTHSvhe1Wt1spJkPZ`; 4 `sp_cthoENLkPQPNxih18D2B`; 5 `sp_1FzCBdjee054yQCYIZBn`; 6 `sp_cNJ6FlClT9KLJEfz7uTw5`; 7 `sp_sVGMY3PtaJhTY8dPBD0Q`; 8 `sp_yWWKr9Vjkx72sbp8YfsBz`; 9 `sp_RVJxumfyzUcGtZzHARFPM`; 10 `sp_mdFZkARBjknQd3tXCI5T`; 11 `sp_R08TBNRQQDpXnBXwP77`; 12 `sp_10phOK02Fq6Gtz8TnKGc`; 13 `sp_T6HXc0d492127xGSTQ7V0`; 14 `sp_8dJLjVQRCITmKLyqgfp4r`; 15 `sp_n5bVcqySJFbNDkmgHpWV`; 16 `sp_ZDmcgYuU5BzxNQEejQ8Ab`. Check per-platform delivery after scheduled times.
