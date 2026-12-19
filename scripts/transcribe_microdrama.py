#!/usr/bin/env python3
"""Generate draft English SRT files locally on Apple Silicon with MLX Whisper."""
import argparse
import re
import sys
from pathlib import Path


def timestamp(seconds):
    ms = round(max(0, float(seconds)) * 1000)
    hours, ms = divmod(ms, 3600000)
    minutes, ms = divmod(ms, 60000)
    seconds, ms = divmod(ms, 1000)
    return f'{hours:02}:{minutes:02}:{seconds:02},{ms:03}'


def cues(segments):
    result = []
    previous, previous_end = '', -100.0
    for segment in segments:
        start, end = float(segment['start']), float(segment['end'])
        text = re.sub(r'\s+', ' ', segment['text']).strip()
        if not text or end - start < .22 or end - start > 12 or segment.get('no_speech_prob', 0) > .85:
            continue
        if text.lower() == previous.lower() and start - previous_end < 15:
            continue
        chunks, chunk = [], []
        for word in segment.get('words') or []:
            if chunk and len(''.join(w['word'] for w in chunk) + word['word']) > 48:
                chunks.append(chunk)
                chunk = []
            chunk.append(word)
        if chunk:
            chunks.append(chunk)
        if chunks:
            for chunk in chunks:
                value = ''.join(word['word'] for word in chunk).strip()
                first, last = float(chunk[0]['start']), float(chunk[-1]['end'])
                if value and last > first:
                    result.append((first, last, value))
        else:
            result.append((start, end, text))
        previous, previous_end = text, end
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('videos', nargs='+', type=Path, help='Videos to transcribe')
    parser.add_argument('--output-dir', type=Path, required=True, help='Where to save *_en.srt files')
    parser.add_argument('--model', default='mlx-community/whisper-large-v3-turbo')
    parser.add_argument('--overwrite', action='store_true', help='Replace existing SRT files')
    args = parser.parse_args()
    for video in args.videos:
        if not video.is_file():
            parser.error(f'Video not found: {video}')
        output = args.output_dir / f'{video.stem}_en.srt'
        if output.exists() and not args.overwrite:
            parser.error(f'Output already exists: {output}; use --overwrite to replace it')
    try:
        import mlx_whisper
    except ImportError:
        parser.exit(1, 'Install the microdrama requirements first; see docs/microdramas/PUBLISHING.md\n')
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for video in args.videos:
        print(f'Transcribing {video} locally...', flush=True)
        result = mlx_whisper.transcribe(str(video), path_or_hf_repo=args.model, language='en',
            word_timestamps=True, hallucination_silence_threshold=2,
            condition_on_previous_text=False, verbose=False)
        items = cues(result['segments'])
        if not items:
            raise SystemExit(f'No subtitle cues found for {video}; review the audio')
        output = args.output_dir / f'{video.stem}_en.srt'
        output.write_text('\n'.join(f'{i}\n{timestamp(a)} --> {timestamp(b)}\n{t}\n'
                                   for i, (a, b, t) in enumerate(items, 1)), encoding='utf-8')
        print(f'Created {output} ({len(items)} cues). Review against the audio.', flush=True)


if __name__ == '__main__':
    main()
