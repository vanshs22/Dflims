#!/usr/bin/env python3
"""Does the figure actually animate? Reads joint positions from the scene, no pixels, no rendering.
Usage: motion_check.py <project> (needs shots that set window.__fig, see examples/blackhole) | --self-test"""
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

def self_test():
    def run(f, g): return check([{'id': 'S', 'still': False, 'pts': [[f(i), 0.5]], 'ang': [g(i)]} for i in range(20)])
    assert any('cut off' in e for e in run(lambda i: 0.96 + i * 0.02, lambda i: 0.2 * np.sin(i)))
    assert run(lambda i: 0.3 + i * 0.02, lambda i: 0.2 * np.sin(i)) == []
    assert any('holds still' in e for e in run(lambda i: 0.5, lambda i: 0.2 * np.sin(i)))
    assert any('camera only' in e for e in run(lambda i: 0.3 + i * 0.02, lambda i: 0.0))
    assert any('snaps' in e for e in run(lambda i: 0.3 + i * 0.02, lambda i: 3.0 * (i % 2)))
    print('self-test OK')

if __name__ == '__main__':
    if sys.argv[1] == '--self-test': self_test()
    else:
        errs = check(sample(Path(sys.argv[1])))
        print('\n'.join(errs) or 'MOTION OK'); sys.exit(1 if errs else 0)
