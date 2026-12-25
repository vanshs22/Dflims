#!/usr/bin/env python3
"""Does the view really change? Captions and particles fool a pixel diff; this compares what is in the picture.
Usage: novelty_check.py <project | video.mp4> [--video x.mp4]   prints findings, last line is JSON; exit 1 on fail
       novelty_check.py --self-test
Needs the venv /home/user/qa-venv (torch, transformers, lpips, opencv-python-headless); without it: SSIM, weaker. `--setup` makes the venv."""
import json, math, os, subprocess, sys, tempfile
from pathlib import Path
import numpy as np

VENV = Path(os.environ.get('QA_VENV', '/home/user/qa-venv'))
W, H = 224, 392                          # multiples of 14 for DINOv2
CAPTION, TOP = (0.58, 0.84), 0.15        # blanked before anything is compared
WINDOW = 3.5                             # seconds; samples are 1 s apart
# STATIC_SHOT_HOLD: nothing really changed for more than HOLD_MAX seconds
DINO, LPIPS, ORBIT, SCALE, HOLD_MAX = 0.08, 0.14, 6.0, 0.12, 4.0
# A new composition (a "visual shift") is a jump between neighbouring seconds, or the logged camera moving far from
# where the composition began. Measured on one film: its cuts read DINOv2 0.41-0.69, the seconds inside its single
# locked angle stayed under 0.35 (LPIPS under 0.40). Drift from the first picture does not separate the two.
# shortcut: without camera_log.json a smooth move with no jump counts as one composition; the log fixes it
NEW_DINO, NEW_LPIPS, NEW_ORBIT, NEW_SCALE, SHIFT_MEDIAN_MAX, COMPOSITION_MAX = 0.35, 0.40, 25.0, 0.50, 3.6, 4.5
SSIM_STATIC, SSIM_NEW = 0.25, 0.35       # fallback only, on 1-SSIM. Poor: it cannot tell the measured film's cuts (0.29) from motion (0.30)

def samples(video):
    """one RGB frame a second, caption band and top strip zeroed"""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(video), '-vf', f'fps=1,scale={W}:{H}:flags=area,format=rgb24', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).copy()
    a[:, int(H * CAPTION[0]):int(H * CAPTION[1])] = 0; a[:, :int(H * TOP)] = 0
    return a

def ssim_distance(a, b):
    a, b = (x.astype(np.float32).mean(axis=2).reshape(H // 8, 8, W // 8, 8).swapaxes(1, 2).reshape(-1, 64) / 255 for x in (a, b))
    ma, mb = a.mean(1), b.mean(1); cov = ((a - ma[:, None]) * (b - mb[:, None])).mean(1)
    s = (2 * ma * mb + 1e-4) * (2 * cov + 9e-4) / ((ma ** 2 + mb ** 2 + 1e-4) * (a.var(1) + b.var(1) + 9e-4))
    return float(1 - s.mean())

def distances(a):
    """-> (backend name, f(i, j) -> (dino, lpips) or (1-ssim, None))"""
    try:
        if os.environ.get('NOVELTY_SSIM') == '1': raise ImportError('NOVELTY_SSIM=1')
        import torch, lpips
        from transformers import AutoModel
        dino = AutoModel.from_pretrained('facebook/dinov2-small').eval()
        os.environ['TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD'] = '1'   # the lpips package ships its own weights in the old torch format
        try: net = lpips.LPIPS(net='alex', verbose=False).eval()
        finally: del os.environ['TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD']
    except Exception as e:   # missing package or model weights
        print(f'WARNING: DINOv2/LPIPS not available ({e}). FALLING BACK TO SSIM: a much weaker gate. Install the venv (references/quality.md).', file=sys.stderr)
        return 'ssim', lambda i, j: (ssim_distance(a[i], a[j]), None)
    x = torch.from_numpy(a).permute(0, 3, 1, 2).float() / 255
    mean, std = torch.tensor([.485, .456, .406]).view(1, 3, 1, 1), torch.tensor([.229, .224, .225]).view(1, 3, 1, 1)
    with torch.no_grad():
        e = torch.cat([dino(pixel_values=(c - mean) / std).last_hidden_state[:, 0] for c in x.split(16)])
    e = torch.nn.functional.normalize(e, dim=1); y = x * 2 - 1; seen = {}
    def f(i, j):
        if (i, j) not in seen:
            with torch.no_grad(): seen[i, j] = (float(1 - e[i] @ e[j]), float(net(y[i:i + 1], y[j:j + 1])))
        return seen[i, j]
    return 'dinov2+lpips', f

def load_camera(P, seconds):
    """camera_log.json: [{position, lookAt, fov}] per frame, or {fps, frames}. Absent, unreadable or of another length: unknown"""
    for f in (P / d / 'camera_log.json' for d in ('.', 'data', 'review', 'renders')) if P else ():
        if not f.exists(): continue
        try:
            j = json.loads(f.read_text()); frames, fps = (j['frames'], j.get('fps', 30)) if isinstance(j, dict) else (j, 30)
            if abs(len(frames) / fps - seconds) > 1.5: print(f'WARNING: {f} is {len(frames) / fps:.1f}s, video {seconds:.1f}s: ignored (stale?)', file=sys.stderr); return None
            C = [(np.subtract(c['position'], c['lookAt']).astype(float), math.tan(math.radians(c['fov']) / 2)) for c in frames]
            return lambda t: C[min(len(C) - 1, round(t * fps))]
        except (ValueError, KeyError, TypeError) as e: print(f'WARNING: {f} unreadable ({e!r}): camera unknown', file=sys.stderr); return None
    return None

def camera_change(cam, i, j):
    """(orbit in degrees, relative change of on-screen size) between two moments; (None, None) when unknown"""
    if not cam: return None, None
    (a, fa), (b, fb) = cam(i), cam(j); na, nb = np.linalg.norm(a), np.linalg.norm(b)
    orbit = math.degrees(math.acos(float(np.clip(a @ b / (na * nb + 1e-9), -1, 1))))
    r = (na * fa + 1e-9) / (nb * fb + 1e-9)
    return orbit, max(r, 1 / r) - 1

def analyse(n, dist, backend, cam=None, seconds=None):
    seconds = seconds or n; ssim = backend == 'ssim'
    def static(i, j):
        d, l = dist(i, j); o, s = camera_change(cam, i, j)
        return (d < SSIM_STATIC if ssim else d < DINO and l < LPIPS) and (o is None or o < ORBIT) and (s is None or s < SCALE)
    def new(i, j):
        d, l = dist(j - 1, j); o, s = camera_change(cam, i, j)
        return (d >= SSIM_NEW if ssim else d >= NEW_DINO or l >= NEW_LPIPS) or (o is not None and (o >= NEW_ORBIT or s >= NEW_SCALE))
    holds = []                                            # union of the static rolling windows
    k = int(WINDOW)
    for i in range(max(0, n - k)):
        if all(static(i, j) for j in range(i + 1, i + k + 1)):
            if holds and i <= holds[-1][1]: holds[-1][1] = i + k
            else: holds.append([i, i + k])
    cuts, ref = [0], 0
    for j in range(1, n):
        if new(ref, j): cuts.append(j); ref = j
    spans = [(a, b) for a, b in zip(cuts, [*cuts[1:], seconds]) if b > a]
    longest = max(spans, key=lambda s: s[1] - s[0]); median = float(np.median([b - a for a, b in spans]))
    adj = [dist(i, i + 1) for i in range(n - 1)]; hold = max((b - a for a, b in holds), default=0)
    m = dict(backend=backend, camera='known' if cam else 'unknown', max_static_hold=hold, max_composition=round(longest[1] - longest[0], 1), median_shift=round(median, 1), compositions=len(spans),
             novelty_dino=None if ssim else round(float(np.median([d for d, _ in adj])), 3), novelty_lpips=None if ssim else round(float(np.median([l for _, l in adj])), 3))
    if ssim: m['novelty_ssim_distance'] = round(float(np.median([d for d, _ in adj])), 3)
    def numbers(a, b):
        v = [dist(int(a), j) for j in range(int(a) + 1, min(n, int(math.ceil(b))))]
        return '' if not v else f' (from its first picture: {"1-SSIM" if ssim else "DINOv2"} median {np.median([d for d, _ in v]):.3f} max {max(d for d, _ in v):.3f}' + ('' if ssim else f', LPIPS median {np.median([l for _, l in v]):.3f} max {max(l for _, l in v):.3f}') + ')'
    bad = [f'STATIC_SHOT_HOLD {a:.0f}-{b:.0f}s: nothing really changes for {b - a:.0f}s{numbers(a, b + 1)}' for a, b in holds if b - a > HOLD_MAX]
    bad += [f'SAME_COMPOSITION {a:.0f}-{b:.0f}s: one composition for {b - a:.1f}s, max {COMPOSITION_MAX}{numbers(a, b)}' for a, b in spans if b - a > COMPOSITION_MAX]
    if median > SHIFT_MEDIAN_MAX: bad.append(f'SLOW_SHIFTS: median {median:.1f}s between visual shifts, max {SHIFT_MEDIAN_MAX}')
    return bad, m

def flow(a):
    """median optical flow outside the blanked bands, pixels between samples; None without opencv"""
    try: import cv2
    except ImportError: return None
    mask = np.ones((H, W), bool); mask[int(H * CAPTION[0]):int(H * CAPTION[1])] = False; mask[:int(H * TOP)] = False
    g = [cv2.cvtColor(f, cv2.COLOR_RGB2GRAY) for f in a]
    v = [float(np.median(np.linalg.norm(cv2.calcOpticalFlowFarneback(p, q, None, 0.5, 3, 21, 3, 5, 1.1, 0), axis=2)[mask])) for p, q in zip(g, g[1:])]
    return round(float(np.median(v)), 2) if v else None

def check(video, P=None):
    """-> (fails, metrics)"""
    seconds = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(video)], capture_output=True, text=True, check=True).stdout)
    a = samples(video); backend, dist = distances(a)
    bad, m = analyse(len(a), dist, backend, load_camera(P, seconds), seconds); m['flow_px'] = flow(a)
    return bad, m

def clip(path, frames, fps=5):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-', '-pix_fmt', 'yuv420p', str(path)], input=np.stack(frames).tobytes(), check=True)

def self_test():
    from PIL import Image, ImageDraw
    def scene(k):
        r = np.random.default_rng(k); im = Image.fromarray(np.kron(r.integers(0, 2, (H // (7 * (1 + k % 3)) + 1, W // (7 * (1 + k % 2)) + 1, 3)) * 200, np.ones((7 * (1 + k % 3), 7 * (1 + k % 2), 1)))[:H, :W].astype(np.uint8)); d = ImageDraw.Draw(im)
        for _ in range(2):
            x, y, s = int(r.integers(0, W)), int(r.integers(40, H)), int(r.integers(10, 130 - 35 * (k % 3))); c = tuple(int(x) for x in r.integers(0, 256, 3))
            (d.ellipse if k % 2 else d.rectangle)([x - s, y - s, x + s, y + s], fill=c)
        return np.asarray(im)
    def frozen(t):                       # one picture, a blinking caption and two small moving particles
        f = scene(0).copy()
        if t % 4 < 2: f[int(H * .66):int(H * .73), 30:190] = 255
        for x in (40, 150): f[120 + t % 30:124 + t % 30, x:x + 4] = 255
        return f
    with tempfile.TemporaryDirectory() as d:
        d = Path(d); clip(d / 'a.mp4', [frozen(t) for t in range(60)]); clip(d / 'b.mp4', [scene(1 + t // 10) for t in range(60)])
        for env in ('0', '1'):           # the real models, then the fallback
            os.environ['NOVELTY_SSIM'] = env
            bad, m = check(d / 'a.mp4'); assert any(b.startswith('STATIC_SHOT_HOLD') for b in bad) and m['max_static_hold'] > HOLD_MAX, (bad, m)
            bad, m = check(d / 'b.mp4'); assert bad == [], (bad, m)
        cams = [dict(position=[0, 0, 5], lookAt=[0, 0, 0], fov=40)] * 180
        (d / 'camera_log.json').write_text(json.dumps(cams)); cam = load_camera(d, 6.0)
        assert max(camera_change(cam, 0, 3)) < 0.01 and load_camera(d, 40.0) is None and load_camera(None, 6.0) is None
        turn = lambda t: (np.array([5 * math.sin(t), 0, 5 * math.cos(t)]), 0.36)   # one radian a second: a shift in every second
        assert analyse(6, lambda i, j: (0.0, 0.0), 'x', turn)[0] == [] and analyse(8, lambda i, j: (0.0, 0.0), 'x')[0]
    print('self-test OK')

def setup():
    """makes the venv the full gate needs (about 1 GB, CPU only)"""
    run = lambda *c: subprocess.run(c, check=True)
    run(sys.executable, '-m', 'venv', str(VENV))
    pip = str(VENV / 'bin/pip')
    run(pip, 'install', 'torch==2.16.0', 'torchvision==0.29.2', '--index-url', 'https://download.pytorch.org/whl/cpu')
    run(pip, 'install', 'lpips==0.1.4', 'transformers==5.27.1', 'opencv-python-headless', 'scipy', 'pillow', 'numpy')


def main():
    if '--setup' in sys.argv: setup(); return
    if '--self-test' in sys.argv: self_test(); return
    args = sys.argv[1:]; video = None
    if '--video' in args: i = args.index('--video'); video = Path(args[i + 1]).resolve(); del args[i:i + 2]
    if len(args) != 1: sys.exit(__doc__)
    t = Path(args[0]).resolve(); P = t if t.is_dir() else None
    video = video or (t if not P else next((x for x in (P / 'renders/final.mp4', P / 'renders/preview.mp4') if x.exists()), None)) or sys.exit('no render yet')
    bad, m = check(video, P)
    print('\n'.join(bad) or 'NOVELTY OK'); print(json.dumps(dict(fails=bad, metrics=m))); sys.exit(1 if bad else 0)

if __name__ == '__main__':
    if (VENV / 'bin/python').exists() and Path(sys.prefix).resolve() != VENV.resolve(): os.execv(str(VENV / 'bin/python'), [str(VENV / 'bin/python'), __file__, *sys.argv[1:]])
    main()
