#!/usr/bin/env python3
"""Approved shot templates: a scene names one, expand() writes the ordinary world, atmosphere, cast, see, cam and do.
Deleting "template" from a scene freezes it as plain fields. Cards: references/cards/tpl_*.md.  Self-test: --self-test"""
import copy, hashlib, json, sys

DEFAULTS = {'thing': 'lock', 'size': 0.05, 'wrong': False, 'world': {'is': 'workshop', 'bench': True}, 'atmosphere': 'workshop_lamp', 'az': 35, 'el': 18, 'min_cover': 1.5}
BENCH = 0.90   # top of the workshop bench, metres

def fill(n, to, over): return {'who': n, 'act': 'fill', 'on': 0, 'amount': to, 'over': over}

# each gives one (see, cam, do) per beat; beats past the last repeat the last one without its action
def cutaway_solid(n, s, view):
    return [('a lock cut open, seen at an angle: a key slides in', {'look': f'{n}.body', 'size': 2.8 * s, 'from': view, 'move': 'orbit_45'}, [fill(n, 1, 2.0)]),
            ('close on the middle pin inside the lock', {'look': f'{n}.pin3', 'size': 2.2 * s, 'from': [view[0] / 2, view[1] / 2], 'push': 0.08}, [])]

def blocked_attempt(n, s, view):
    return [('the wrong key slides in and the pins end up uneven', {'look': f'{n}.body', 'size': 2.8 * s, 'from': view}, [fill(n, 1, 1.6)]),
            ('the key tries to turn, jams on a pin, shudders and springs back', {'look': f'{n}.line', 'size': 2.4 * s, 'from': [8, 6], 'push': 0.05}, [fill(n, 2, 1.6)])]

def align_and_release(n, s, view):
    return [('the right key slides in and every pin lifts to the same line', {'look': f'{n}.body', 'size': 2.8 * s, 'from': view}, [fill(n, 1, 2.0)]),
            ('the cylinder turns and the bolt slides open', {'look': [f'{n}.body', f'{n}.bolt'], 'size': 'fit', 'from': view, 'move': 'pull_back_reveal'}, [fill(n, 2, 1.8)])]

TEMPLATES = {'tpl_cutaway_solid': (cutaway_solid, 1, None), 'tpl_blocked_attempt': (blocked_attempt, 2, True), 'tpl_align_and_release': (align_and_release, 2, False)}   # shots, beats needed, forced "wrong"

def expand(F):
    """fills every scene that names a template, in place -> problems. A scene already filled from the same template and params is left alone"""
    bad = []
    for i, s in enumerate(F.get('scenes', [])):
        if 'template' not in s: continue
        t, P = f'scene {i + 1}', s.get('params', {})
        if s['template'] not in TEMPLATES: bad.append(f'{t}: no template "{s["template"]}". There are: {", ".join(TEMPLATES)}'); continue
        shots, need, wrong = TEMPLATES[s['template']]
        if set(P) - set(DEFAULTS): bad.append(f'{t}: no param {", ".join(sorted(set(P) - set(DEFAULTS)))}. There are: {", ".join(DEFAULTS)}'); continue
        if len(s.get('beats', [])) < need: bad.append(f'{t}: {s["template"]} needs {need} beats'); continue
        key = hashlib.md5(json.dumps([s['template'], P], sort_keys=True).encode()).hexdigest()
        if s.get('_tpl') == key: continue
        p = {**copy.deepcopy(DEFAULTS), **P}; n, size = p['thing'], p['size']; S = shots(n, size, [p['az'], p['el']])
        s.update(world=p['world'], atmosphere=p['atmosphere'], _tpl=key)
        s['cast'] = {**s.get('cast', {}), n: {'is': 'lock', 'at': [0, round(BENCH + 0.40 * size, 4), 0], 'size': size, 'wrong': p['wrong'] if wrong is None else wrong}}
        for j, b in enumerate(s['beats']):
            see, cam, do = copy.deepcopy(S[min(j, len(S) - 1)])
            b.update(see=see, cam={**cam, 'cut': True}, do=do if j < len(S) else [])
    return bad

def hero_check(samples, k, heroes, least):
    """-> (ok, message) from the telemetry samples of scene k (0 = first). Coverage is percent of the screen"""
    # shortcut: heroes are cast names only, not parts ("lock.pin3"); telemetry would need to measure parts for that
    mine = [q for q in samples if q['scene'] == k]
    if not mine: return False, f'HERO FAIL: no telemetry sample in scene {k + 1}'
    for q in mine:
        seen = {x['name']: x['coverage'] if x['visible'] else 0 for x in q['things']}
        for n in heroes:
            if seen.get(n, 0) < least: return False, f'HERO FAIL: {n} {seen.get(n, 0):g}% < {least:g}% at {q["t"]:g}s'
    return True, 'HERO OK'

def span(F, lines, duration, k):
    """start and end of scene k (0 = first) in film seconds, from its spoken lines"""
    first = lambda j: sum(1 for s in F['scenes'][:j] for b in s.get('beats', []) if b.get('say'))
    at = lambda j: lines[first(j)]['start'] if first(j) < len(lines) else duration
    return (at(k) if k else 0), (at(k + 1) if k + 1 < len(F['scenes']) else duration)

def scene_check(P, F, i, run):
    """film.py scene <name> <i>: the hero check, then a strip at 15/50/85% of scene i (1 = first) -> True when the heroes pass"""
    from PIL import Image
    if not 1 <= i <= len(F['scenes']): sys.exit(f'no scene {i}: the film has {len(F["scenes"])}')
    s = F['scenes'][i - 1]; L = json.loads((P / 'data/lines.json').read_text())
    ok, msg = hero_check(json.loads((P / 'data/scene_telemetry.json').read_text())['samples'], i - 1, s.get('heroes', []), s.get('params', {}).get('min_cover', DEFAULTS['min_cover'])); print(msg)
    a, b = span(F, L['lines'], L['duration'], i - 1); T = [f'{a + (b - a) * q:.2f}' for q in (.15, .5, .85)]; d = P / f'review/scenes/frames_{i:02d}'
    run(['node', 'tools/capture.mjs', 'frames', str(d.relative_to(P)), ','.join(T)], P, QS='&res=0.5&nocaps=1')
    S = Image.new('RGB', (3 * 540 + 12, 960), 'white')
    for k, t in enumerate(T): S.paste(Image.open(d / f't{t}.jpg').resize((540, 960)), (k * 546, 0))
    out = P / f'review/scenes/scene_{i:02d}.png'; S.save(out); print(out); return ok

def self_test():
    from film import field_problems
    F = {'scenes': [{'template': t, 'params': {'size': 0.05}, 'heroes': ['lock'], 'beats': [{'say': 'one', 'gap': 0.2}, {'say': 'two'}, {'say': 'three'}]} for t in TEMPLATES]}
    assert expand(F) == [] and field_problems(F) == [], field_problems(F)
    once = json.dumps(F); assert expand(F) == [] and json.dumps(F) == once
    for s in F['scenes']:
        assert [b['say'] for b in s['beats']] == ['one', 'two', 'three'] and s['beats'][0]['gap'] == 0.2 and s['beats'][0]['cam'] and s['cast']['lock']['at'] == [0, 0.92, 0]
    assert [s['cast']['lock']['wrong'] for s in F['scenes']] == [False, True, False] and F['scenes'][1]['beats'][1]['do'][0]['amount'] == 2
    F['scenes'][0]['params']['az'] = 10; expand(F); assert F['scenes'][0]['beats'][0]['cam']['from'] == [10, 18]
    assert len(expand({'scenes': [{'template': 'x'}, {'template': 'tpl_blocked_attempt', 'beats': [{}]}]})) == 2
    q = lambda c: [{'t': 1.0, 'scene': 0, 'things': [{'name': 'lock', 'coverage': c, 'visible': True}]}]
    assert hero_check(q(0.8), 0, ['lock'], 1.5) == (False, 'HERO FAIL: lock 0.8% < 1.5% at 1s') and hero_check(q(2.0), 0, ['lock'], 1.5) == (True, 'HERO OK') and not hero_check(q(2.0), 1, ['lock'], 1.5)[0]
    assert span({'scenes': [{'beats': [{'say': 'a'}]}, {'beats': [{'say': 'b'}]}]}, [{'start': 0.1}, {'start': 2}], 5, 1) == (2, 5)
    print('SELF-TEST OK')

if __name__ == '__main__':
    if '--self-test' in sys.argv: self_test()
    else: sys.exit(__doc__)
