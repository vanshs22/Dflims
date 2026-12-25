#!/usr/bin/env python3
"""Does the film show its causal chain, in order, where it says it happens?
Usage: causality_check.py <project name or folder>   (needs data/scene_telemetry.json from film.py look); exit 1 on fail
       causality_check.py --self-test
film.json: "causality_dag": [{"id", "zone", "things": [cast names], "mode": "inside_lumen|external|clinical", "say": "words"}]
Probe checks run on whatever a visible thing's userData.probe() reports:
  tract   {junctions: [{name, gap}], travellers: [{name, u, loop, contact_dist, limit}], clamped}
  swallow {lip_close, larynx_lift_m, epiglottis_deg, inside_oral, beads}
  xray    {magnet_frac_of_abdomen}
film.json "probe_checks": [names below], only for things the film has: a named check with no probe to read fails."""
import hashlib, json, re, sys, tempfile
from pathlib import Path

MODES = ('inside_lumen', 'external', 'clinical')
REACH = 1.05                      # x lumen radius

def film_key(P): return hashlib.md5((P / 'film.json').read_bytes() + (P / 'data/lines.json').read_bytes()).hexdigest()

def project(arg, studio):
    """a project folder, or its bare name as film.py takes it"""
    if arg == Path(arg).name and studio and not (Path(arg) / 'film.json').exists(): arg = studio / 'projects' / arg
    return Path(arg).resolve()

def norm(s): return re.sub(r'[^a-z0-9]', '', s.lower())

def windows(dag, words, lines):
    """-> [(stage, start, end)]: from the first of its words to the end of the line with the last; None when not said"""
    said = [norm(w['w']) for w in words]; out = []
    for s in dag:
        want = [norm(w) for w in str(s.get('say', '')).split()]
        i = next((i for i in range(len(said) - len(want) + 1) if said[i:i + len(want)] == want), None) if want else None
        if i is None: out.append((s, None, None)); continue
        last = words[i + len(want) - 1]; out.append((s, words[i]['s'], max(lines[last['line']]['end'], last['e'])))
    return out

CHECKS = dict(SEAM_CONTINUITY='junctions', SWALLOW_VERIFIED='lip_close', SEPARATION_ORDER='travellers', CLAMP_LOCK='travellers', XRAY_SCALE='magnet_frac_of_abdomen')   # -> the probe key it reads
SEAM, LIPS, TILT, APART, SLACK, SHADOW = 0.005, 0.85, 25, 0.18, 1.05, 0.06

def probe_fails(samples, gullet_at=None, declared=()):
    """-> fails; one line per check and culprit, at the first time it goes wrong. gullet_at: when the words reach the gullet"""
    bad = {f'?{n}': f'probe_checks: no check "{n}"; there are {", ".join(CHECKS)}' for n in declared if n not in CHECKS}
    P = [(q['t'], x['name'], x['probe']) for q in sorted(samples, key=lambda q: q['t']) for x in q['things'] if x.get('probe') and x.get('visible', True)]
    for n in declared:
        if n in CHECKS and not any(CHECKS[n] in p for _, _, p in P): bad[n] = f'{n}: no thing on screen reports "{CHECKS[n]}" from userData.probe()'
    def fail(check, who, t, why): bad.setdefault(check + who, f'{check}: {who} at {t:.1f}s: {why}')
    for t, who, p in P:
        try:
            for j in p.get('junctions', []):
                if not j['gap'] < SEAM: fail('SEAM_CONTINUITY', f'{who}.{j["name"]}', t, f'gap {j["gap"]:.4f} m, want under {SEAM}')
            T, held = p.get('travellers', []), p.get('clamped')
            if len(T) == 2:
                a, b = T
                if (held or p.get('pulling')) and a['loop'] == b['loop']: fail('SEPARATION_ORDER', who, t, f'clamped in one loop ({a["loop"]}): they must meet across two walls')
                if not held and not p.get('pulling') and abs(a['u'] - b['u']) < APART: fail('SEPARATION_ORDER', who, t, f'{a["name"]} and {b["name"]} only {abs(a["u"] - b["u"]):.2f} apart before the clamp, want {APART}')
            for q in T if held else []:
                if not q['contact_dist'] <= SLACK * q['limit']: fail('CLAMP_LOCK', f'{who}.{q["name"]}', t, f'{q["contact_dist"]:.4f} m from contact while clamped, limit {q["limit"]:.4f}')
            if 'magnet_frac_of_abdomen' in p and not p['magnet_frac_of_abdomen'] <= SHADOW: fail('XRAY_SCALE', who, t, f'a magnet is {p["magnet_frac_of_abdomen"]:.2f} of the abdomen, at most {SHADOW}')
        except (KeyError, TypeError) as e: fail('BAD_PROBE', who, t, f'wrong shape: {e!r}')
    S = [(t, who, p) for t, who, p in P if 'lip_close' in p]
    if S:
        t, who = S[0][:2]; top = lambda k: max((p.get(k) or 0 for _, _, p in S), default=0)
        if top('lip_close') < LIPS: fail('SWALLOW_VERIFIED', who, t, f'lips only close to {top("lip_close"):.2f}, want {LIPS}')
        if not top('larynx_lift_m') > 0: fail('SWALLOW_VERIFIED', who + ' ', t, 'the larynx never lifts')
        if not top('epiglottis_deg') > TILT: fail('SWALLOW_VERIFIED', who + '  ', t, f'epiglottis tips {top("epiglottis_deg"):g} deg, want over {TILT}')
        if not any(p.get('inside_oral') and (gullet_at is None or t < gullet_at) for t, _, p in S): fail('SWALLOW_VERIFIED', who + '   ', t, 'nothing is inside the mouth before the gullet')
    return list(bad.values())

def check_probes(P, F):
    declared = F.get('probe_checks', []); T = P / 'data/scene_telemetry.json'
    T = json.loads(T.read_text()) if T.exists() else {}
    if not T or T.get('film') != film_key(P): return ['probe_checks: no fresh telemetry: run film.py look'] if declared else []
    at = None
    if F.get('causality_dag'):
        g = [s for s in F['causality_dag'] if s.get('zone') == 'gullet']
        if g: at = windows(g[:1], json.loads((P / 'data/words.json').read_text()), json.loads((P / 'data/lines.json').read_text())['lines'])[0][1]
    return probe_fails(T['samples'], at, declared)

def check(P):
    """-> (fails, warnings)"""
    bad, warn = check_chain(P)
    return bad + check_probes(P, json.loads((P / 'film.json').read_text())), warn

def check_chain(P):
    F = json.loads((P / 'film.json').read_text()); dag = F.get('causality_dag')
    if not dag:
        msg = 'no "causality_dag" in film.json (references/film-file.md)'
        return ([msg + ': a medical or mechanism film must have one'], []) if F.get('medical') or F.get('mechanism') else ([], [msg])
    cast = {n for s in F['scenes'] for n in s.get('cast', {})}; bad = []
    for i, s in enumerate(dag):
        for k in ('id', 'zone', 'things', 'mode', 'say'):
            if not s.get(k): bad.append(f'stage {s.get("id", i + 1)}: no "{k}"')
        if s.get('mode') and s['mode'] not in MODES: bad.append(f'stage {s.get("id", i + 1)}: "mode" is one of {", ".join(MODES)}')
        for n in s.get('things') or []:
            if n not in cast: bad.append(f'stage {s.get("id", i + 1)}: "{n}" is not in any cast')
    if bad: return bad, []
    T = P / 'data/scene_telemetry.json'
    if not T.exists(): return [f'no {T}: run film.py look'], []
    T = json.loads(T.read_text())
    if T.get('film') != film_key(P): return ['scene_telemetry.json is older than film.json or the voice: run film.py look'], []
    W = windows(dag, json.loads((P / 'data/words.json').read_text()), json.loads((P / 'data/lines.json').read_text())['lines']); before = None
    for s, a, b in W:
        if a is None: bad.append(f'stage {s["id"]}: "{s["say"]}" is never said'); continue
        if before and a < before[1]: bad.append(f'stage {s["id"]} ({a:.1f}s) comes before stage {before[0]} ({before[1]:.1f}s): out of order')
        before = (s['id'], a)
        inside = [q for q in T['samples'] if a - 1e-3 <= q['t'] <= b + 1e-3]
        if not inside: bad.append(f'stage {s["id"]}: no telemetry sample in {a:.1f}-{b:.1f}s: run film.py look'); continue
        for n in s['things']:
            seen = [(q['t'], x) for q in inside for x in q['things'] if x['name'] == n and x['coverage'] > 0]
            if not seen: bad.append(f'stage {s["id"]}: "{n}" is never on screen while "{s["say"]}" is said ({a:.1f}-{b:.1f}s)'); continue
            if s['mode'] != 'inside_lumen': continue
            for t, x in seen:
                if x['ownsLumen']: continue
                l = x['lumen']
                if not l: bad.append(f'stage {s["id"]}: "{n}" should be inside a lumen, but no "gut" is on screen at {t:.1f}s'); break
                if l['distance'] > REACH * l['radius']: bad.append(f'stage {s["id"]}: "{n}" floats outside {l["gut"]} at {t:.1f}s: {l["distance"]:.3f} m from the centre line, radius {l["radius"]:.3f}'); break
    return bad, []

def self_test():
    with tempfile.TemporaryDirectory() as d:
        P = Path(d); (P / 'data').mkdir()
        lines = [dict(start=0, end=2), dict(start=2, end=4)]
        words = [dict(w=w, line=i // 2, s=i, e=i + .5) for i, w in enumerate(['You', 'swallow.', 'It', 'sinks.'])]
        (P / 'data/lines.json').write_text(json.dumps(dict(duration=4, lines=lines))); (P / 'data/words.json').write_text(json.dumps(words))
        stage = lambda i, say, mode='inside_lumen': dict(id=i, zone='z', things=['coin'], mode=mode, say=say)
        def run(dag, coverage=1.0, distance=.05, **top):
            (P / 'film.json').write_text(json.dumps(dict(scenes=[{'cast': {'coin': {}}}], causality_dag=dag, **top)))
            thing = dict(name='coin', coverage=coverage, ownsLumen=False, lumen=dict(gut='g', distance=distance, radius=.1))
            (P / 'data/scene_telemetry.json').write_text(json.dumps(dict(film=film_key(P), samples=[dict(t=t, things=[thing]) for t in (1.2, 3.5)])))
            return check(P)
        good = [stage('a', 'swallow'), stage('b', 'it sinks')]
        assert run(good) == ([], []), run(good)
        assert 'out of order' in run(good[::-1])[0][0]
        assert 'never on screen' in run(good, coverage=0)[0][0] and 'outside' in run(good, distance=.2)[0][0] and run([stage('a', 'swallow', 'external')], distance=.2) == ([], [])
        assert 'never said' in run([stage('a', 'vomit')])[0][0]
        assert run([], medical=True)[0] and run([])[1] and not run([])[0]
        run(good); (P / 'film.json').write_text((P / 'film.json').read_text() + ' '); assert 'older' in check(P)[0][0]
        (P / 'projects/x').mkdir(parents=True); assert project('x', P) == (P / 'projects/x').resolve() and project(d, P) == P.resolve()
    def one(*probes, **k): return ' '.join(probe_fails([dict(t=t, things=[dict(name='x', probe=p)]) for t, p in enumerate(probes)], **k))
    tract = lambda **k: dict(dict(junctions=[dict(name='j', gap=.001)], travellers=[dict(name='a', u=.5, loop=1, contact_dist=.01, limit=.01), dict(name='b', u=.2, loop=2, contact_dist=.01, limit=.01)], clamped=False), **k)
    pair = lambda u, loop, d=.01: [dict(name=n, u=u + i * .01, loop=loop[i], contact_dist=d, limit=.01) for i, n in enumerate('ab')]
    assert one(tract(), tract(clamped=True, travellers=pair(.5, (1, 2)))) == ''
    assert 'SEAM_CONTINUITY' in one(tract(junctions=[dict(name='j', gap=.005)]))
    assert 'SEPARATION_ORDER' in one(tract(travellers=pair(.5, (1, 2)))) and 'one loop' in one(tract(clamped=True, travellers=pair(.5, (1, 1))))
    assert one(tract(pulling=True, travellers=pair(.5, (1, 2)))) == '' and 'one loop' in one(tract(pulling=True, travellers=pair(.5, (1, 1))))   # a clamp on its way: neighbours, still in two loops
    assert 'CLAMP_LOCK' in one(tract(clamped=True, travellers=pair(.5, (1, 2), .0106)))
    gulp = dict(lip_close=.9, larynx_lift_m=.01, epiglottis_deg=40, inside_oral=True, beads=2)
    assert one(gulp, gullet_at=1) == ''
    for k, v in (('lip_close', .8), ('larynx_lift_m', 0), ('epiglottis_deg', 25), ('inside_oral', False)): assert 'SWALLOW_VERIFIED' in one({**gulp, k: v}), k
    assert 'before the gullet' in one(dict(gulp, inside_oral=False), gulp, gullet_at=1)
    assert one(dict(magnet_frac_of_abdomen=.06)) == '' and 'XRAY_SCALE' in one(dict(magnet_frac_of_abdomen=.07))
    assert 'no thing' in one(declared=['XRAY_SCALE']) and 'no check' in one(declared=['NOPE']) and 'BAD_PROBE' in one(dict(travellers=[{}, {}]))
    print('self-test OK')

def main():
    if '--self-test' in sys.argv: self_test(); return
    if len(sys.argv) != 2: sys.exit(__doc__)
    from film import STUDIO
    P = project(sys.argv[1], STUDIO)
    if not (P / 'film.json').exists(): sys.exit(f'no film.json in {P}')
    bad, warn = check(P)
    for x in warn: print('WARNING: ' + x)
    print('\n'.join('- ' + x for x in bad) or 'CAUSALITY OK'); sys.exit(1 if bad else 0)

if __name__ == '__main__': main()
