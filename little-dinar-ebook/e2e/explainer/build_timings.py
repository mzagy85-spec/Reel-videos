#!/usr/bin/env python3
"""Cut the voice takes into phrases and lay them out with natural pauses.

Usage: build_timings.py <work_dir> <take1.mp3> <take2.mp3> <take3.mp3> <take4.mp3>
Writes <work_dir>/sNN.wav (one file per scene, pauses included) and timings.json next to this script.
Each cut is moved to the quietest point between two phrases, and each phrase is trimmed to its speech,
so the pauses in the result are the ones set below and not the ones the model happened to produce.
"""
import json, subprocess, sys, wave
from pathlib import Path
import numpy as np

HERE = Path(__file__).parent
work, voices = Path(sys.argv[1]), [Path(a) for a in sys.argv[2:]]
work.mkdir(parents=True, exist_ok=True)
SR = 44100
def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
TAKES = {i + 1: load(v) for i, v in enumerate(voices)}
x = None  # the take being cut; set per scene

def rms(a, b):
    seg = x[max(0, int(a * SR)):min(len(x), int(b * SR))]
    return float(np.sqrt(np.mean(seg ** 2))) if len(seg) else 0.0

def quietest(a, b, win=0.02):
    """Centre of the quietest 20 ms window in [a, b]."""
    best, at, t = 9.0, (a + b) / 2, a
    while t + win <= b:
        r = rms(t, t + win)
        if r < best: best, at = r, t + win / 2
        t += 0.005
    return at

def trim(a, b, thr=0.012, pad=0.03):
    """Tighten [a, b] to where speech is, leaving a short pad."""
    step = 0.005
    s = a
    while s < b and rms(s, s + 0.02) < thr: s += step
    e = b
    while e > s and rms(e - 0.02, e) < thr: e -= step
    return max(a, s - pad), min(b, e + pad)

# Pause added after a phrase, by its last character. Scene and section pauses are set by the video timeline.
def pause_after(text):
    t = text.rstrip('»"')
    if t.endswith('…'): return 0.42
    if t.endswith('؟') or t.endswith('?'): return 0.50
    return 0.62

script = json.loads((HERE / 'script.json').read_text(encoding='utf-8'))
# Cut points per take: the quietest point between each phrase and the next one in the same take.
CUTS = {}
for take, audio in TAKES.items():
    x = audio
    flat = sorted((p for sc in script['scenes'] if sc['take'] == take for p in sc['phrases']), key=lambda p: p[0])
    CUTS[take] = {}
    for i, p in enumerate(flat):
        prev = flat[i - 1] if i else None
        nxt = flat[i + 1] if i + 1 < len(flat) else None
        # A gap of a second or more means lines of the take were left out: stay close to this phrase instead.
        left = quietest(prev[1] - 0.12, p[0] + 0.12) if prev and p[0] - prev[1] < 1.0 else max(0.0, p[0] - 0.12)
        right = quietest(p[1] - 0.12, nxt[0] + 0.12) if nxt and nxt[0] - p[1] < 1.0 else min(len(x) / SR, p[1] + 0.15)
        CUTS[take][p[0]] = (left, right)

out = []
for sc in script['scenes']:
    x = TAKES[sc['take']]
    parts, phrases, t = [], [], 0.0
    for i, p in enumerate(sc['phrases']):
        a, b = trim(*CUTS[sc['take']][p[0]])
        seg = x[int(a * SR):int(b * SR)].copy()
        f = int(0.012 * SR)
        seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
        last = i == len(sc['phrases']) - 1
        gap = 0.0 if last else (p[4] if len(p) > 4 else pause_after(p[2]))  # a 5th value in script.json sets the pause by hand
        phrases.append({'t': round(t, 3), 'dur': round(len(seg) / SR, 3), 'ar': p[2], 'en': p[3], 'src': [round(a, 3), round(b, 3)]})
        parts += [seg, np.zeros(int(gap * SR), dtype=np.float32)]
        t += len(seg) / SR + gap
    audio = np.concatenate(parts)
    with wave.open(str(work / f"{sc['id']}.wav"), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(audio, -1, 1) * 32767).astype(np.int16).tobytes())
    out.append({'id': sc['id'], 'dur': round(len(audio) / SR, 3), 'phrases': phrases})

(HERE / 'timings.json').write_text(json.dumps({'sampleRate': SR, 'scenes': out}, ensure_ascii=False, indent=1), encoding='utf-8')
print('scenes', len(out), 'speech+pauses', round(sum(s['dur'] for s in out), 1), 's')
for s in out: print(s['id'], s['dur'], [(p['t'], p['dur']) for p in s['phrases']])
