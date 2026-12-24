#!/usr/bin/env python3
"""Find broken cuts in a finished video: a wrong picture for a few frames, or a shot that opens on the old state and then jumps to the new one.
  flash_check.py film.mp4 [--cuts "4.7,9.1"]     lists problems, exit code 1 if there are any
  flash_check.py --self-test
Without --cuts, cuts are found in the picture itself."""
import subprocess, sys
import numpy as np

W, H = 72, 128
def frames(f):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', str(f)], capture_output=True, text=True, check=True).stdout.strip().split('/'); fps = float(r[0]) / float(r[1])
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-vf', f'scale={W}:{H}:flags=area,format=rgb24', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout, np.uint8).reshape(-1, H, W, 3).astype(np.float32); return a, fps

def find_cuts(d):
    """frame numbers that open a new shot, from the change per frame"""
    base = lambda i: np.median(np.r_[d[max(0, i - 6):max(0, i - 1)], d[i + 2:i + 7], .5])
    return [i + 1 for i in range(1, len(d) - 1) if d[i] > 9 and d[i] > 4 * base(i)]

def problems(a, fps, known=()):
    a = a.copy(); y0, y1 = int(H * .655), int(H * .735); a[:, y0:y1] = 0; a[:, int(H * .1):int(H * .15)] = 0   # captions and the note at the top change on their own
    dist = lambda i, j: float(np.abs(a[i] - a[j]).mean()); n = len(a); d = np.array([dist(i, i + 1) for i in range(n - 1)])
    cuts = sorted(set(find_cuts(d)) | {min(n - 2, int(np.ceil(t * fps - 1e-6))) for t in known if t > .1}); cuts = [c for k, c in enumerate(cuts) if k == 0 or c - cuts[k - 1] > 1]; out = []
    for p, q in zip(cuts, cuts[1:]):
        if (q - p) / fps < .2 and d[p - 1] > 9 and d[q - 1] > 9: out.append((p / fps, f'a picture that lasts only {(q - p) / fps * 1000:.0f} ms'))
    marks = [min(n - 2, int(np.ceil(t * fps - 1e-6))) for t in known if t > .1]   # with the real cuts known, a sudden action inside a shot is not a cut
    marks = [max(range(max(1, c - 2), min(n - 1, c + 3)), key=lambda i: d[i - 1]) for c in marks]   # a joined video can sit a frame or two late: take the change you can see
    for c in (marks or cuts):
        k = max(2, round(.34 * fps)); nxt = min([x for x in cuts if x > c] + [n]) - 1; e, g = min(c + k, nxt), min(c + 2 * k, nxt)
        if e - c < 2 or g - e < 2: continue
        early, later = dist(c, e) / (e - c), dist(e, g) / (g - e)   # change per frame just after the cut, and once the shot runs
        if dist(c, e) > 11 and early > 2.6 * later: out.append((c / fps, f'the shot opens on another picture and changes over the next {(e - c) / fps:.1f} s (put the new state in the camera\'s "set")'))
    return sorted(out)

def self_test():
    r = np.random.default_rng(1); s = [np.kron(r.uniform(0, 255, (8, 6, 3)), np.ones((16, 12, 1))).astype(np.float32) for _ in range(4)]; roll = lambda im, n: [np.roll(im, i // 6, 1) for i in range(n)]
    good = np.array(roll(s[0], 40) + roll(s[1], 40)); assert problems(good, 30) == [], problems(good, 30)
    assert 'only' in problems(np.array(roll(s[0], 40) + [s[2]] * 3 + roll(s[1], 40)), 30)[0][1]
    assert problems(good, 30, [39 / 30]) == [], problems(good, 30, [39 / 30])
    fade = [s[2] * (1 - i / 8) + s[1] * i / 8 for i in range(8)]; assert 'opens' in problems(np.array(roll(s[0], 40) + fade + roll(s[1], 40)), 30)[0][1]; print('SELF-TEST OK')

if __name__ == '__main__':
    if '--self-test' in sys.argv: self_test(); sys.exit()
    k = [float(x) for x in sys.argv[sys.argv.index('--cuts') + 1].split(',')] if '--cuts' in sys.argv else []; bad = problems(*frames(sys.argv[1]), k); print('\n'.join(f'- {t:.2f}s: {w}' for t, w in bad) or 'NO FLASHES'); sys.exit(bool(bad))
