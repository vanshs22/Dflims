#!/usr/bin/env python3
"""Does the picture keep moving, does the figure animate, and does everything move without jumps?
Usage: motion_check.py <video.mp4 | film.json project> (still holds and one-frame pops, from the pixels)
       motion_check.py <project with shots that set window.__fig, see examples/blackhole> (joints from the scene) | --self-test
Films made from film.json: film.py smooth <name> (uses probe and jumps below)."""
import json, os, subprocess, sys
from pathlib import Path
import numpy as np

FPS, WIN = 10, 6           # samples per second, window of 0.6 s
MIN_SPEED = 0.06           # fastest joint, screen widths per second, mean over a window

def check(samples):
    """samples: [{id, still, pts: [[x,y]..], ang: [..]}] at FPS"""
    bad, shots = [], {}
    for s in samples: shots.setdefault(s['id'], []).append(s)
    for sid, S in shots.items():
        if len(S) < 3: continue
        p = np.array([s['pts'] for s in S])
        head, body = p[:, 0], p[:, -1]                                  # first and last joint
        out = ((head < [0.1, 0.04]) | (head > [0.9, 0.70])).any(axis=1) | (abs(body[:, 0] - 0.5) > 0.35)
        if out.mean() > 0.2: bad.append(f'{sid}: figure cut off or under the captions for {out.mean():.0%} of the shot')
        if S[0]['still']: continue
        speed = np.linalg.norm(np.diff(p, axis=0), axis=2) * FPS        # samples x joints
        for i in range(0, max(1, len(speed) - WIN + 1)):
            if speed[i:i + WIN].mean(axis=0).max() < MIN_SPEED: bad.append(f'{sid}: figure holds still around {i / FPS:.1f}s into the shot'); break
        a = np.diff(np.array([s['ang'] for s in S]), axis=0)
        acting = np.abs(a).max(axis=1) * FPS                            # fastest joint angle, rad/s
        if acting.max() < 0.3: bad.append(f'{sid}: no limb moves (camera only)')
        if acting.max() > 14: bad.append(f'{sid}: a limb snaps ({acting.max():.0f} rad/s)')
    return bad

def sample(project):
    js = f"(()=>{{window.__dry=true;const o=[];for(let t=0;t<OP.duration();t+={1 / FPS}){{OP.draw(t);o.push(window.__fig)}}window.__dry=false;return o}})()"
    r = subprocess.run(['node', 'tools/capture.mjs', 'eval', js], cwd=project, capture_output=True, text=True, timeout=600)
    if r.returncode or not r.stdout.strip().startswith('['): sys.exit('could not sample the scene:\n' + (r.stderr or r.stdout)[-800:])
    return json.loads(r.stdout)

HOLD, SEEN, POP = 0.5, 0.001, 0.02   # longest still hold (s); share of the picture that must change to be seen; to be a pop
MW, MH = 216, 384
def changed(a, b): return float((np.abs(a.astype(np.int16) - b) > 6).mean())

def pictures(video):
    """(gray frames with the caption band and the top note blanked, fps)"""
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', str(video)], capture_output=True, text=True, check=True).stdout.strip().split('/')
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(video), '-vf', f'scale={MW}:{MH}:flags=area,format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout, np.uint8).reshape(-1, MH, MW).copy()
    a[:, int(MH * .655):int(MH * .735)] = 0; a[:, int(MH * .1):int(MH * .15)] = 0
    return a, float(r[0]) / float(r[1])

def holds(a, fps):
    """release gate: stretches over HOLD seconds where nothing visible changes. Compared with the first frame of the stretch, so a slow drift counts as moving"""
    out, i = [], 0
    for j in range(1, len(a) + 1):
        if j < len(a) and changed(a[i], a[j]) < SEEN: continue
        if (j - i) / fps > HOLD: out.append(f'{i / fps:.2f}s: still hold of {(j - i) / fps:.2f} s, over {HOLD}')
        i = j
    return out

def pops(a, fps):
    """a frame unlike both neighbours while the neighbours match: something appears or jumps for one frame"""
    out = []
    for i in range(1, len(a) - 1):
        m = min(changed(a[i - 1], a[i]), changed(a[i], a[i + 1]))
        if m > POP and changed(a[i - 1], a[i + 1]) < m / 4: out.append(f'{i / fps:.2f}s: one-frame pop ({m:.0%} of the picture)')
    return out

def probe(P, fps=60):
    """where the camera, heads, hands and things are, 60 times a second, in picture heights"""
    import film
    return json.loads(json.loads(film.run(['node', 'tools/capture.mjs', 'eval', f"(()=>{{const p=[];for(let t=0;t<OP.duration();t+=1/{fps})p.push(__film.probe(t));return JSON.stringify({{p,cuts:__film.cuts(),hits:__film.hits()}})}})()"], P, QS='&res=0.1&aa=0')))

def jumps(d, fps=60, limit=0.9):
    """speed that changes by more than `limit` picture heights a second from one 1/60 s to the next, away from cuts and planned hits. Real moves gather speed"""
    P, out = d['p'], {}
    for a, b, c in zip(P, P[1:], P[2:]):
        if not (a and b and c) or any(abs(b['t'] - q) < 2.5 / fps for q in d['cuts']) or any(-.03 < b['t'] - q < .2 for q in d['hits']): continue
        for k in (set(a) & set(b) & set(c)) - {'t', 'h'}:
            A, B, C = (np.array(x[k]) for x in (a, b, c)); j = np.linalg.norm(C - 2 * B + A) * fps / (b['h'] if k in ('camera', 'aim') else 1)
            if j > limit: out.setdefault((k, int(b['t'] * 2)), []).append((j, b['t']))
    return [f'{max(v)[1]:.2f}s: {k} jumps instead of gathering speed ({max(v)[0]:.1f}); give the move more time ("over") or start it earlier' for (k, _), v in sorted(out.items(), key=lambda x: x[1][0][1])]

OLD_ACT = "(k)=>{k=clamp(k);return io(k)-0.045*Math.sin(Math.PI*clamp(k/0.3))*(k<0.3?1:0)+0.055*Math.sin(Math.PI*clamp((k-0.68)/0.32))}"   # up to December 2026: jumped at its start, a third in, two thirds in and at its end

def curve_jump(js):
    """largest sudden change of speed in a 0..1 movement curve, read from film.js itself"""
    src = (Path(__file__).resolve().parent.parent / 'overlay/film.js').read_text(); lines = [l for l in src.splitlines() if l.startswith(('const io =', 'const hump =', 'const over =', 'const act ='))]
    code = 'const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));' + '\n'.join(lines) + f"\nconst f={js},v=[];for(let i=-20;i<1020;i++)v.push((f((i+1)/1000)-f(i/1000))*1000);console.log(Math.max(...v.slice(1).map((x,i)=>Math.abs(x-v[i]))),f(1))"
    return [float(x) for x in subprocess.run(['node', '-e', code], capture_output=True, text=True, check=True).stdout.split()]

def self_test():
    def run(f, g): return check([{'id': 'S', 'still': False, 'pts': [[f(i), 0.5]], 'ang': [g(i)]} for i in range(20)])
    assert any('cut off' in e for e in run(lambda i: 0.96 + i * 0.02, lambda i: 0.2 * np.sin(i)))
    assert run(lambda i: 0.3 + i * 0.02, lambda i: 0.2 * np.sin(i)) == []
    assert any('holds still' in e for e in run(lambda i: 0.5, lambda i: 0.2 * np.sin(i)))
    assert any('camera only' in e for e in run(lambda i: 0.3 + i * 0.02, lambda i: 0.0))
    assert any('snaps' in e for e in run(lambda i: 0.3 + i * 0.02, lambda i: 3.0 * (i % 2)))
    for name in ('io', 'over', 'act'): j, end = curve_jump(name); assert j < .05 and abs(end - 1) < 1e-6, (name, j, end)
    assert curve_jump(OLD_ACT)[0] > .3
    walk = lambda f, **k: jumps({'p': [{'t': i / 60, 'h': 1, 'hand': [f(i / 60), 0]} for i in range(120)], 'cuts': [], 'hits': [], **k})
    assert walk(lambda t: .3 * np.sin(3 * t)) == [] and 'hand jumps' in walk(lambda t: 2 * max(0, t - 1))[0] and walk(lambda t: 2 * max(0, t - 1), cuts=[1.0]) == [] and walk(lambda t: 2 * max(0, t - 1), hits=[1.0]) == []
    rng = np.random.default_rng(1); pic = rng.integers(0, 255, (MH, MW), np.uint8)
    moving = np.stack([np.roll(pic, i, 1) for i in range(30)]); frozen = np.concatenate([moving, np.repeat(moving[-1:], 20, 0), moving])
    assert holds(moving, 30) == [] and holds(np.repeat(pic[None], 14, 0), 30) == [] and len(holds(frozen, 30)) == 1
    blip = np.repeat(pic[None], 9, 0); blip[4, 100:200] = 0; assert len(pops(blip, 30)) == 1 and pops(moving, 30) == []
    print('self-test OK')

if __name__ == '__main__':
    if sys.argv[1] == '--self-test': self_test()
    else:
        p, notes = Path(sys.argv[1]), []
        if p.is_dir() and (p / 'film.json').exists(): p = next((v for v in (p / 'renders/final.mp4', p / 'renders/preview.mp4') if v.exists()), None) or sys.exit('no render yet: film.py preview')
        if p.is_dir(): errs = check(sample(p))
        else: a, fps = pictures(p); errs, notes = holds(a, fps), pops(a, fps)
        print('\n'.join(errs + ['- look at: ' + n for n in notes]) or 'MOTION OK'); sys.exit(1 if errs else 0)
