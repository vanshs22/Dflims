#!/usr/bin/env python3
"""Measure what can be measured in the pictures. Usage: frame_check.py <folder of t*.jpg | video.mp4> | --self-test
Folder (one frame per shot): exposure, caption contrast, detail, look-alike neighbours.
Video: the same on sampled frames, plus motion and whether the end loops back to the start."""
import subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image

W, H = 108, 192

def luma(path): return np.asarray(Image.open(path).convert('L').resize((W, H), Image.BILINEAR), np.float32) / 255

def video_frames(path, fps=10):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-vf', f'fps={fps},scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32) / 255

def still(f):
    """problems of one frame"""
    bad, band = [], f[int(H * 0.72):int(H * 0.84), int(W * 0.1):int(W * 0.9)]
    if (f > 0.96).mean() > 0.10: bad.append(f'blown out ({(f > 0.96).mean():.0%} pure white)')
    if f.mean() < 0.07: bad.append(f'too dark (mean {f.mean():.2f})')
    if (band > 0.75).mean() > 0.45: bad.append('caption band too bright to read')
    if np.abs(np.diff(f, axis=1)).mean() < 0.006: bad.append('flat: almost no detail')
    rows = np.abs(np.diff(f, axis=0))                                      # a ruler-straight jump across the frame is a broken render
    if ((rows > 0.12).mean(axis=1) > 0.85).any() and (f < 0.03).mean() > 0.25: bad.append('black block with a hard edge: render glitch (overflow/NaN)')
    return bad

def corr(a, b):
    a, b = a - a.mean(), b - b.mean()
    return float((a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-9))

def check_stills(frames, names):
    bad = [f'{n}: {p}' for n, f in zip(names, frames) for p in still(f)]
    bad += [f'{b}: looks almost the same as {a}' for a, b, x, y in zip(names, names[1:], frames, frames[1:]) if corr(x, y) > 0.95]
    return bad

def check_video(v, fps=10):
    bad = check_stills(v[5::fps], [f'{i + 0.5:.1f}s' for i in range(len(v[5::fps]))])
    bad = [b for b in bad if 'almost the same' not in b]                    # neighbours in one shot are meant to match
    moving = np.abs(np.diff(v, axis=0)).mean(axis=(1, 2)) > 0.004
    if moving.mean() < 0.8: bad.append(f'only {moving.mean():.0%} of frames move, want 80%')
    run = 0
    for i, m in enumerate(moving):
        run = 0 if m else run + 1
        if run == int(fps * 0.8): bad.append(f'still for 0.8 s at {(i - run) / fps:.1f}s')
    print(f'motion {moving.mean():.0%} of frames · loop match {corr(v[4], v[-5]):.2f} (1.00 = seamless)')
    return bad

def self_test():
    rng = np.random.default_rng(1); a, b = rng.random((H, W)) * 0.6, rng.random((H, W)) * 0.6
    assert check_stills([a, b], ['a', 'b']) == []
    got = check_stills([np.ones((H, W)), np.zeros((H, W)), a, a], ['w', 'k', 'a', 'a2'])
    assert any('blown' in e for e in got) and any('dark' in e for e in got) and any('same as a' in e for e in got), got
    g = a.copy(); g[:H // 2] = 0; g[H // 2:] = 0.5
    assert any('glitch' in e for e in still(g))
    assert any('frames move' in e for e in check_video(np.stack([a] * 30)))
    print('self-test OK')

if __name__ == '__main__':
    if sys.argv[1] == '--self-test': self_test()
    else:
        p = Path(sys.argv[1])
        if p.is_dir():
            fs = sorted(p.glob('t*.jpg'), key=lambda f: float(f.stem[1:]))
            if not fs: sys.exit(f'no frames in {p}')
            errs = check_stills([luma(f) for f in fs], [f.stem for f in fs])
        else: errs = check_video(video_frames(p))
        print('\n'.join(errs) or 'FRAMES OK'); sys.exit(1 if errs else 0)
