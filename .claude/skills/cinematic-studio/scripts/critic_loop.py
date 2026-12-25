#!/usr/bin/env python3
"""Look, judge, fix: the gate before film.py final. It patches nothing: the agent running it reads the fix list and edits.
  critic_loop.py <project>           film.py contact (and its triplet sheet), stills check, causality_check, vlm_audit prepare
     then two fresh agents answer review/vlm/pass1.txt and pass2.txt
  critic_loop.py <project> --judge   log the iteration, print the fix list, approve or not (exit 1); 3 tries at most
  critic_loop.py --self-test"""
import hashlib, json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageStat
import frame_check, vlm_audit

SCORE_MIN, TRIES, STILLS, SAME = 8.5, 3, (16, 18), 3.0   # SAME: mean grey difference (0-255) under which two stills are one picture
HERE = Path(__file__).resolve().parent

def md5(p): return hashlib.md5(p.read_bytes()).hexdigest()

def approved(P):
    a = P / 'review/critic/QA_APPROVED.json'
    return a.exists() and a.stat().st_mtime > (P / 'film.json').stat().st_mtime

def still_fails(stills, lines):
    """stills: paths in time order; lines: the caption lines as spoken"""
    bad = [] if STILLS[0] <= len(stills) <= STILLS[1] else [f'{len(stills)} contact stills, want {STILLS[0]} to {STILLS[1]} different beats (more spoken lines or a longer film)']
    im = [Image.open(p).convert('L').resize((54, 96)) for p in stills]
    bad += [f'stills {i + 1} and {i + 2} are near identical' for i, (a, b) in enumerate(zip(im, im[1:])) if ImageStat.Stat(ImageChops.difference(a, b)).mean[0] < SAME]
    said = [' '.join(x.lower().split()) for x in lines]
    return bad + [f'caption repeated: "{x}"' for x in dict.fromkeys(said) if said.count(x) > 1]

def luma_fails(stills):
    """the film's median frame, from the contact stills"""
    m = float(np.median([frame_check.luma(p).mean() for p in stills])); lo, hi = frame_check.LUMA
    return [] if lo <= m <= hi else [f'mean luma {m:.2f} (median still), want {lo}-{hi}']

def look(P):
    """-> fails of the checks a machine can make; writes them for --judge"""
    d = P / 'review/critic'; d.mkdir(parents=True, exist_ok=True); (d / 'QA_APPROVED.json').unlink(missing_ok=True)
    def run(script, *a):
        r = subprocess.run([sys.executable, str(HERE / script), *a], text=True, capture_output=True)
        return r.returncode, (r.stdout + r.stderr).strip()
    code, out = run('film.py', 'contact', P.name)
    if code: sys.exit(out[-2000:])
    stills = sorted((P / 'review/contact').glob('t*.jpg'), key=lambda p: float(p.stem[1:]))
    bad = still_fails(stills, [x['text'] for x in json.loads((P / 'data/lines.json').read_text())['lines']]) + luma_fails(stills)
    code, out = run('causality_check.py', str(P))
    if code: bad += [x.removeprefix('- ') for x in out.splitlines()]
    code, out = run('vlm_audit.py', 'prepare', str(P))
    if code: sys.exit(out[-2000:])
    (d / 'checks.json').write_text(json.dumps(dict(film=md5(P / 'film.json'), fails=bad), indent=1)); print(out)
    return bad

def judge(P, audit=None):
    """-> (approved, log entry). audit: vlm_audit's own fails"""
    d = P / 'review/critic'; log = json.loads((d / 'log.json').read_text()) if (d / 'log.json').exists() else []
    try:
        C = json.loads((d / 'checks.json').read_text()); raw = P / 'review/vlm/pass2.json'; J = json.loads(raw.read_text())
        score = float(J['overall_score']); defects = list(J['defects']); critical = sum(str(x['severity']).lower() == 'critical' for x in defects)
    except (OSError, ValueError, KeyError, TypeError) as e: sys.exit(f'nothing to judge ({e!r}): run critic_loop.py, then the two fresh agents')
    if C['film'] != md5(P / 'film.json'): sys.exit('film.json changed since the stills: run critic_loop.py again')
    if audit is None: audit = vlm_audit.score(P, vlm_audit.video_of(P))[0]
    if any('stale' in x for x in audit): sys.exit('\n'.join(audit))
    key = md5(raw); again = bool(log) and log[-1]['answers'] == key
    if again: log.pop()
    tried = 0
    for x in reversed(log):
        if x['approved']: break
        tried += 1
    if tried >= TRIES: sys.exit(f'{TRIES} iterations used without approval: show the user {d}/log.json')
    fails = C['fails'] + audit; ok = score >= SCORE_MIN and not critical and not fails
    log.append(dict(iteration=tried + 1, answers=key, score=score, critical=critical, checks=fails, defects=defects, approved=ok))
    (d / 'log.json').write_text(json.dumps(log, indent=1)); a = d / 'QA_APPROVED.json'; a.unlink(missing_ok=True)
    if ok: a.write_text(json.dumps(dict(score=score, iteration=tried + 1, film=C['film'])))
    return ok, log[-1]

def self_test():
    with tempfile.TemporaryDirectory() as t:
        P = Path(t); (P / 'review/critic').mkdir(parents=True); (P / 'review/vlm').mkdir(); (P / 'film.json').write_text('{}')
        S = [P / f's{i}.jpg' for i in range(16)]
        for i, p in enumerate(S): Image.new('RGB', (108, 192), (i * 15,) * 3).save(p)
        lines = ['a', 'b']
        def grey(v): p = P / f'g{v}.png'; Image.new('L', (108, 192), v).save(p); return p
        assert luma_fails([grey(122)]) == [] and luma_fails([grey(110)]) and luma_fails([grey(135)])
        assert still_fails(S, lines) == [] and 'contact stills' in still_fails(S[:15], lines)[0] and 'identical' in still_fails([*S[:8], S[7], *S[8:]], lines)[0] and 'repeated' in still_fails(S, ['a', ' A '])[0]
        (P / 'review/critic/checks.json').write_text(json.dumps(dict(film=md5(P / 'film.json'), fails=[])))
        def run(score, severity='minor', audit=()):
            (P / 'review/vlm/pass2.json').write_text(json.dumps(dict(overall_score=score, defects=[dict(severity=severity, note=[score, severity, list(audit)])])))
            return judge(P, list(audit))
        assert not run(8.4)[0] and not approved(P) and not run(9, 'critical')[0] and run(9, 'critical')[1]['iteration'] == 2
        assert run(8.5)[0] and approved(P) and not run(9, audit=['x'])[0] and not approved(P)
        run(1); run(2)
        try: run(9); raise AssertionError('a fourth try passed')
        except SystemExit as e: assert 'iterations' in str(e)
    print('self-test OK')

def main():
    if '--self-test' in sys.argv: self_test(); return
    a = [x for x in sys.argv[1:] if x != '--judge']
    if len(a) != 1: sys.exit(__doc__)
    from film import STUDIO
    from causality_check import project
    P = project(a[0], STUDIO)
    if not (P / 'film.json').exists(): sys.exit(f'no film.json in {P}')
    if '--judge' not in sys.argv:
        bad = look(P); print('\n'.join('- ' + x for x in bad) or 'CHECKS OK'); print(f'next: two fresh agents, then critic_loop.py {P.name} --judge'); sys.exit(1 if bad else 0)
    ok, e = judge(P)
    for x in e['checks']: print('- check: ' + x)
    for x in e['defects']: print(f"- [{x.get('severity')}] frame {x.get('frame_idx')} {x.get('category')}: {x.get('exact_issue')} -> {x.get('target_file')}: {x.get('concrete_fix_instruction')}")
    print(f"iteration {e['iteration']}/{TRIES}: score {e['score']:g}, {e['critical']} critical: " + ('APPROVED' if ok else 'NOT APPROVED')); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()
