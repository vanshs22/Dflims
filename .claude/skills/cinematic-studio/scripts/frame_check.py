#!/usr/bin/env python3
"""Measure what can be measured in the pictures. Usage: frame_check.py <folder of t*.jpg | video.mp4> | --self-test
Folder (one frame per shot): exposure, caption contrast, detail, look-alike neighbours.
Video: the same on sampled frames, plus motion and whether the end loops back to the start.
Also the release gates qa.py and film.py use: tone (luma, near black), renderer, contact sheet, how often the view changes."""
import json, os, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image

W, H = 108, 192
LUMA, NEAR_BLACK, BLACK, SPREAD, VIEW_EVERY = (0.42, 0.54), 0.08, (0.04, 0.15), 0.48, 3.5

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

def tone(v, fps, cuts=()):
    """release gate on brightness -> (fails, notes, metrics). The film fails on its median frame; a single shot is only noted"""
    mean, black = v.mean(axis=(1, 2)), (v < NEAR_BLACK).mean(axis=(1, 2)); lo, hi = np.percentile(v, [5, 95], axis=(1, 2)); m = dict(luma=round(float(np.median(mean)), 3), black_pct=round(float(np.median(black)) * 100, 1), p95_p05=round(float(np.median(hi - lo)), 3)); bad, notes = [], []
    if not LUMA[0] <= m['luma'] <= LUMA[1]: bad.append(f"mean luma {m['luma']:.2f} (median frame), want {LUMA[0]}-{LUMA[1]}")
    if not BLACK[0] * 100 <= m['black_pct'] <= BLACK[1] * 100: bad.append(f"near black {m['black_pct']:.1f}% of the picture (median frame), want {BLACK[0]:.0%}-{BLACK[1]:.0%}")
    if m['p95_p05'] < SPREAD: bad.append(f"washed out: p95-p05 luma range {m['p95_p05']:.2f} (median frame), want at least {SPREAD}")
    C = [0, *cuts, len(v) / fps]
    for a, b in zip(C, C[1:]):
        i, j = round(a * fps), round(b * fps)
        if j <= i or i >= len(v): continue
        l, k = float(np.median(mean[i:j])), float(np.median(black[i:j]))
        if not LUMA[0] <= l <= LUMA[1] or not BLACK[0] <= k <= BLACK[1]: notes.append(f'shot {a:.1f}-{b:.1f}s: luma {l:.2f}, near black {k:.0%}')
    return bad, notes, m

def scene(P):
    """asks the project's own browser, started the way film.py starts it -> {gl: WebGL renderer, cuts: [s], p: camera 10 times a second}"""
    env = {**os.environ, 'QS': '&res=0.1&aa=0'}
    if not env.get('CHROME') and Path('/opt/pw-browsers/chromium').exists(): env['CHROME'] = os.path.realpath('/opt/pw-browsers/chromium')
    if env.get('GPU') != '1': env['SOFTWARE_GL'] = '1'
    js = "(()=>{const g=document.createElement('canvas').getContext('webgl2'),x=g&&g.getExtension('WEBGL_debug_renderer_info'),p=[];if(window.__film)for(let t=0;t<OP.duration();t+=.1)p.push(__film.probe(t));return JSON.stringify({gl:g?g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER):null,cuts:window.__film?__film.cuts():[],p})})()"
    r = subprocess.run(['node', 'tools/capture.mjs', 'eval', js], cwd=P, env=env, capture_output=True, text=True, timeout=600)
    if r.returncode or not r.stdout.strip().startswith('"'): raise RuntimeError('could not ask the scene: ' + (r.stderr or r.stdout)[-600:])
    return json.loads(json.loads(r.stdout))

def renderer_problems(gl):
    if not gl: return ['WebGL renderer unknown']
    # a GPU was asked for and the browser fell back to software in silence. Without GPU=1 software is the plan:
    # on a machine with no GPU SwiftShader measured faster (72 ms a frame) than Mesa llvmpipe (102 ms)
    soft = any(k in gl.lower() for k in ('swiftshader', 'llvmpipe'))
    if soft and os.environ.get('GPU') == '1': return [f'GPU=1 but the browser renders in software: {gl}']
    return [f'rendered by SwiftShader (ALLOW_SWIFTSHADER=1 to accept): {gl}'] if 'swiftshader' in gl.lower() and os.environ.get('ALLOW_SWIFTSHADER') != '1' else []

def view_gaps(samples, cuts, dt=0.1):
    """stretches over VIEW_EVERY seconds with no new angle (10 degrees) or size (15%) and no cut"""
    out, ref, start = [], None, 0.0
    def close(t):
        if t - start > VIEW_EVERY + 1e-6: out.append(f'{start:.1f}-{t:.1f}s: same angle and size for {t - start:.1f} s, want a change every {VIEW_EVERY} s')
    for i, s in enumerate(samples):
        if not s: continue
        t = i * dt; d = np.subtract(s['aim'], s['camera']); d = d / (np.linalg.norm(d) + 1e-9)
        if ref is None: ref = (d, s['h'])
        elif any(t - dt < c <= t for c in cuts) or float(d @ ref[0]) < np.cos(np.radians(10)) or not 1 / 1.15 < s['h'] / ref[1] < 1.15: close(t); ref, start = (d, s['h']), t
    close(len(samples) * dt)
    return out

def contact_sheet(video, lines, out):
    """one frame from the middle of every spoken line"""
    from io import BytesIO
    from PIL import ImageDraw
    cols = min(5, len(lines)); S = Image.new('RGB', (cols * 270, -(-len(lines) // cols) * 480))
    for i, l in enumerate(lines):
        t = (l['start'] + l['end']) / 2; png = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', str(video), '-frames:v', '1', '-vf', 'scale=270:480', '-f', 'image2pipe', '-c:v', 'png', '-'], capture_output=True, check=True).stdout
        im = Image.open(BytesIO(png)).convert('RGB'); ImageDraw.Draw(im).text((6, 6), f"{i + 1}  {t:.1f}s  {l.get('text', '')[:36]}", fill='white', stroke_width=2, stroke_fill='black'); S.paste(im, (i % cols * 270, i // cols * 480))
    Path(out).parent.mkdir(parents=True, exist_ok=True); S.save(out)

def check_video(v, fps=10):
    bad = check_stills(v[5::fps], [f'{i + 0.5:.1f}s' for i in range(len(v[5::fps]))])
    bad = [b for b in bad if 'almost the same' not in b]                    # neighbours in one shot are meant to match
    moving = np.abs(np.diff(v, axis=0)).mean(axis=(1, 2)) > 0.004
    if moving.mean() < 0.8: bad.append(f'only {moving.mean():.0%} of frames move, want 80%')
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
    def shot(mid, black=0.08):           # a gradient around mid, with a black part and highlights
        f = np.tile(np.linspace(mid - 0.2, mid + 0.2, W), (H, 1)); f[:int(H * black)] = 0; f[-H // 10:] = 0.95; return np.stack([f] * 20)
    ok, dark = shot(0.5), shot(0.25); bad = lambda v: ' '.join(tone(v, 10)[0])
    assert tone(ok, 10)[:2] == ([], []), tone(ok, 10)
    assert 'luma' in bad(dark) and 'near black' in bad(shot(0.6, 0.3)) and 'near black' in bad(shot(0.5, 0)) and 'washed out' in bad(np.full((20, H, W), 0.5))
    assert tone(np.concatenate([ok, ok, dark]), 10, [2, 4])[0] == [] and len(tone(np.concatenate([ok, ok, dark]), 10, [2, 4])[1]) == 1
    os.environ.pop('GPU', None); os.environ.pop('ALLOW_SWIFTSHADER', None); assert renderer_problems('SwiftShader') and renderer_problems(None) and not renderer_problems('Mesa llvmpipe')
    os.environ['ALLOW_SWIFTSHADER'] = '1'; assert not renderer_problems('SwiftShader'); os.environ['GPU'] = '1'; assert renderer_problems('SwiftShader Device') and renderer_problems('Mesa llvmpipe') and not renderer_problems('ANGLE (NVIDIA RTX)'); os.environ.pop('GPU'); os.environ.pop('ALLOW_SWIFTSHADER')
    cam = lambda x, h=2.0: {'camera': [x, 0, 5], 'aim': [0, 0, 0], 'h': h}
    assert len(view_gaps([cam(0)] * 50, [])) == 1 and view_gaps([cam(0)] * 30 + [cam(3)] * 30, []) == view_gaps([cam(0)] * 30 + [cam(0, 3.0)] * 30, []) == view_gaps([cam(0)] * 60, [3.0]) == []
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
