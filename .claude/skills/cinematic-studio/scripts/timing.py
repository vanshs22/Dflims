#!/usr/bin/env python3
"""Tighten the voice: every pause longer than 0.20 s is cut to 0.20, except where a line asked for its own "gap".
  timing.py <project>     after voice.py, before words.py: rewrites data/narration.wav and data/lines.json
  timing.py --self-test
"""
import json, sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile

PAUSE = 0.20

def cuts(x, sr, keep):
    """sample spans to drop: the middle of each quiet run over PAUSE. "keep" = (start_s, end_s) spans with a wanted gap"""
    hop = sr // 100; n = len(x) // hop
    quiet = np.sqrt(np.mean(x[:n * hop].reshape(n, hop) ** 2, axis=1)) < 0.012 * np.abs(x).max()
    edge = np.flatnonzero(np.diff(np.r_[False, quiet, False].astype(int))); out = []
    for a, b in edge.reshape(-1, 2):
        extra = int((b - a) * hop - PAUSE * sr)
        if extra <= 0 or b >= n or any(a * hop / sr < e and b * hop / sr > s for s, e in keep): continue   # the tail at the end stays
        i = a * hop + int((b - a) * hop - extra) // 2; out.append((i, i + extra))
    return out

def tighten(x, sr, lines, gapped):
    """-> (shorter sound, line times moved with it). "gapped": indexes of lines followed by their own gap"""
    keep = [(lines[i]['end'] - 0.02, lines[i + 1]['start'] + 0.02) for i in gapped if i + 1 < len(lines)]
    out = cuts(x, sr, keep); mask = np.ones(len(x), bool)
    for a, b in out: mask[a:b] = False
    move = lambda t: round(t - sum(min(max(t * sr - a, 0), b - a) for a, b in out) / sr, 3)
    return x[mask], [{**l, 'start': move(l['start']), 'end': move(l['end'])} for l in lines]

def main(P):
    sr, x = wavfile.read(P / 'data/narration.wav'); L = json.loads((P / 'data/lines.json').read_text())
    gapped = [i for i, l in enumerate(json.loads((P / 'script.json').read_text())['lines']) if l.get('gap', 0) > PAUSE]   # a wanted short gap needs no protection
    y, L['lines'] = tighten(x.astype(float), sr, L['lines'], gapped); L['duration'] = round(len(y) / sr, 3)
    wavfile.write(P / 'data/narration.wav', sr, y.astype(x.dtype)); (P / 'data/lines.json').write_text(json.dumps(L, indent=1))
    print(f'pauses trimmed: {(len(x) - len(y)) / sr:.2f} s shorter')

def self_test():
    sr = 1000; tone, hush = np.ones(sr), lambda s: np.zeros(int(s * sr))
    x = np.r_[tone, hush(0.5), tone, hush(0.8), tone]; L = [dict(start=0, end=1), dict(start=1.5, end=2.5), dict(start=3.3, end=4.3)]
    y, m = tighten(x, sr, L, [1])
    assert abs(len(y) / sr - 4.0) < 0.02 and abs(m[1]['start'] - 1.2) < 0.02 and abs(m[2]['start'] - m[1]['end'] - 0.8) < 0.02, (len(y), m)
    print('SELF-TEST OK')

if __name__ == '__main__': self_test() if '--self-test' in sys.argv else main(Path(sys.argv[1]).resolve())
