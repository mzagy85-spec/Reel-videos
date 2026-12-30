#!/usr/bin/env python3
"""Lay the voice, soft click sounds and a quiet music bed over the recorded take.

Usage: assemble.py <work_dir> <scene_audio_dir> <music_file> <out.mp4> [--no-music-out <out2.mp4>]

<work_dir> holds take.mp4 and run.json from record.mjs. Each scene's audio starts at the time the recorder
logged for it, so the pauses between sentences are the ones built by build_timings.py.
Levels: voice about -16 LUFS, music about 13 LU below it and ducked further under speech, clicks far below both.
"""
import json, re, subprocess, sys, wave
from pathlib import Path
import numpy as np

work, audio_dir, music, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4])
out2 = Path(sys.argv[sys.argv.index('--no-music-out') + 1]) if '--no-music-out' in sys.argv else None
SR = 44100
run = json.loads((work / 'run.json').read_text())
D = run['duration']
N = int(D * SR)

def read_wav(p):
    with wave.open(str(p), 'rb') as w:
        assert w.getframerate() == SR and w.getnchannels() == 1
        return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
def write_wav(p, x):
    with wave.open(str(p), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
def place(track, clip, t):
    i = int(t * SR); j = min(len(track), i + len(clip))
    if i < len(track): track[i:j] += clip[:j - i]
def sh(*a): return subprocess.run(a, capture_output=True, text=True, check=True)
def lufs(path, extra=()):
    r = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-i', str(path), *extra, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True)
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr)[-1])

# Voice: one track, each scene at its logged start.
voice = np.zeros(N, dtype=np.float32)
for sc in run['scenes']: place(voice, read_wav(audio_dir / f"{sc['id']}.wav"), sc['t'])
write_wav(work / 'voice.wav', voice)

# Sound effects, synthesised here so nothing is licensed or downloaded.
rng = np.random.default_rng(7)
t = np.arange(int(0.03 * SR)) / SR
click = (np.sin(2 * np.pi * 1700 * t) * np.exp(-t / 0.004) + 0.3 * rng.standard_normal(len(t)) * np.exp(-t / 0.0015)) * 10 ** (-26 / 20)
n = int(0.5 * SR); spec = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
spec *= np.exp(-((np.log(np.maximum(f, 1) / 900)) ** 2) / 0.5)  # a soft band of noise around 900 Hz
whoosh = np.fft.irfft(spec, n); whoosh *= np.sin(np.linspace(0, np.pi, n)) ** 2; whoosh *= 10 ** (-22 / 20) / np.abs(whoosh).max()
sfx = np.zeros(N, dtype=np.float32)
for c in run['clicks']: place(sfx, click.astype(np.float32), c)
for w_ in run['whooshes']: place(sfx, whoosh.astype(np.float32), w_)
write_wav(work / 'sfx.wav', sfx)

vg = -16.0 - lufs(work / 'voice.wav')
mg = -29.0 - lufs(music)
print(f'voice gain {vg:+.1f} dB, music gain {mg:+.1f} dB, {len(run["clicks"])} clicks, {len(run["whooshes"])} transitions')

def mix(dst, with_music):
    ins = ['-i', str(work / 'voice.wav'), '-i', str(work / 'sfx.wav')]
    if with_music:
        ins += ['-stream_loop', '-1', '-i', str(music)]
        fc = (f"[0:a]volume={vg}dB,asplit=2[v][key];"
              f"[2:a]atrim=0:{D},aresample={SR},volume={mg}dB,afade=t=in:d=2,afade=t=out:st={D - 3.5}:d=3.5[m];"
              "[m][key]sidechaincompress=threshold=0.02:ratio=5:attack=120:release=900[md];"
              "[v][1:a][md]amix=inputs=3:normalize=0,alimiter=limit=0.84[a]")
    else:
        fc = f"[0:a]volume={vg}dB[v];[v][1:a]amix=inputs=2:normalize=0,alimiter=limit=0.84[a]"
    sh('ffmpeg', '-nostdin', '-y', '-loglevel', 'error', *ins, '-filter_complex', fc, '-map', '[a]', '-t', str(D), '-ar', '48000', '-ac', '2', str(dst))

def mux(mix_wav, dst, title):
    sh('ffmpeg', '-nostdin', '-y', '-loglevel', 'error', '-i', str(work / 'take.mp4'), '-i', str(mix_wav), '-map', '0:v', '-map', '1:a', '-t', str(D),
       '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
       '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
       '-metadata', f'title={title}', '-metadata', 'language=ara',
       '-metadata', "comment=Internal draft for approval. The voice-over is an AI-generated clone of the presenter's voice (ElevenLabs). Channels and next steps shown are proposals.",
       str(dst))

mix(work / 'mix.wav', True)
print('mix loudness', lufs(work / 'mix.wav'), 'LUFS')
mux(work / 'mix.wav', out, 'The Little Dinar Journey: narrated pitch')
if out2:
    mix(work / 'mix-nomusic.wav', False)
    mux(work / 'mix-nomusic.wav', out2, 'The Little Dinar Journey: narrated pitch (no music)')
print('wrote', out, out2 or '')
