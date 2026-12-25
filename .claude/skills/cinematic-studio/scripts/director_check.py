#!/usr/bin/env python3
"""The pre-code logic lock: is every beat's picture solved on paper before any 3D is written?
Usage: director_check.py <project name or folder>   (director_plan.json, and film.json when it is there); exit 1 on fail
       director_check.py --self-test
Fields: references/visuals.md; parts, links, state_changes and rules: references/science.md, "Any topic". Example: template/example/director_plan.json."""
import json, re, sys, tempfile
from pathlib import Path
from causality_check import names_of, rule_kind, rule_problem

SKILL = Path(__file__).resolve().parent.parent
FIELDS = [f'{group}.{k}' for group, keys in (('physical_logic_check', 'starts_at moved_by contained_by ends_at'), ('motion_triplet', 't_start t_mid t_end'), ('three_layer_depth', 'foreground midground background camera_azimuth_deg'), ('atmosphere_and_lighting', 'look target_luma')) for k in keys.split()] + ['cutaway_containment_rule', 'asset_sourcing', 'foley_sync_anchor', 'shot_kind']
KINDS = ('organic', 'world', 'external_human', 'xray', 'object')
EVENTS = (None, 'gulp', 'splash', 'clack', 'tear', 'grip', 'tray', 'xray')
ANGLED, MIN_AZIMUTH, LUMA = ('organic', 'world'), 20, (0.45, 0.52)   # these shots must show depth: never straight on

def get(d, path):
    for k in path.split('.'): d = d.get(k) if isinstance(d, dict) else None
    return d

def number(x): return isinstance(x, (int, float)) and not isinstance(x, bool)

def words(s): return re.findall(r"[a-z0-9']+", str(s or '').lower())

def model_fails(b, film_rules=()):
    """does the beat name its parts, how they are linked and what changes, and is all of it pinned by a rule?"""
    parts, links, changes, rules = (b.get(k) if isinstance(b, dict) else None for k in ('parts', 'links', 'state_changes', 'rules')); text = lambda x: isinstance(x, str) and bool(x.strip())
    if not isinstance(parts, list) or not parts or not all(map(text, parts)): return ['parts: name every thing that matters in the shot, as in film.json ("pump" or "pump.piston")']
    bad = []; own = rules if isinstance(rules, list) else []
    if not isinstance(rules, list): bad.append('rules: a list of what must stay true (or [] when the film\'s rules pin it all)')
    bad += [f'rules: {e}' for r in own if (e := rule_problem(r))]
    sets = [set(names_of(r)) for r in [*own, *film_rules] if not rule_problem(r)]
    bad += [f'rules: {rule_kind(r)} names "{n}", which is not in parts' for r in own if not rule_problem(r) for n in names_of(r) if n not in parts]
    if not isinstance(links, list) or not all(isinstance(l, list) and len(l) == 3 and all(map(text, l)) for l in links): bad.append('links: a list of [part, part, "how one holds, drives or feeds the other"]')
    else:
        if not links and len(parts) > 1: bad.append('links: two or more parts and nothing links them')
        for x, y, _ in links:
            if lost := [n for n in (x, y) if n not in parts]: bad.append(f'links: "{lost[0]}" is not in parts')
            elif not any({x, y} <= s for s in sets): bad.append(f'links: no rule pins "{x}" to "{y}"')
    if not isinstance(changes, list) or not changes or not all(isinstance(c, list) and len(c) == 3 and all(map(text, c)) for c in changes): bad.append('state_changes: a list of [part, "state before", "state after"]')
    else: bad += [f'state_changes: "{n}" is not in parts' if n not in parts else f'state_changes: "{n}" ends as it began' for n, x, y in changes if n not in parts or words(x) == words(y)]
    return bad + [f'parts: no rule names "{n}"' for n in parts if not any(n in s for s in sets)]

def beat_fails(b):
    empty = [p for p in FIELDS if (v := get(b, p)) is None or v == [] or v == {} or (isinstance(v, str) and not v.strip())]
    bad = [f'{p} is missing or empty' for p in empty]
    states = [words(get(b, 'motion_triplet.' + k)) for k in ('t_start', 't_mid', 't_end')]
    if all(states) and (states[0] == states[1] or states[1] == states[2]): bad.append('motion_triplet: two states in a row are identical, so nothing happens')
    kind = get(b, 'shot_kind')
    if 'shot_kind' not in empty and kind not in KINDS: bad.append(f'shot_kind "{kind}" is not one of {", ".join(KINDS)}')
    az = get(b, 'three_layer_depth.camera_azimuth_deg')
    if az is not None and not number(az): bad.append('three_layer_depth.camera_azimuth_deg must be a number')
    elif az is not None and kind in ANGLED and abs((az + 180) % 360 - 180) < MIN_AZIMUTH: bad.append(f'three_layer_depth.camera_azimuth_deg {az}: a {kind} shot needs at least {MIN_AZIMUTH} degrees off straight on')
    luma = get(b, 'atmosphere_and_lighting.target_luma')
    if luma is not None and not (number(luma) and LUMA[0] <= luma <= LUMA[1]): bad.append(f'atmosphere_and_lighting.target_luma {luma} is outside {LUMA[0]} to {LUMA[1]}')
    foley = get(b, 'foley_sync_anchor')
    if 'foley_sync_anchor' not in empty:
        if not isinstance(foley, dict) or 'event' not in foley or foley['event'] not in EVENTS: bad.append(f'foley_sync_anchor needs "event": one of {", ".join(EVENTS[1:])} or null')
        elif foley['event'] and not number(foley.get('t')): bad.append('foley_sync_anchor.t is missing: the second at which the event is seen')
    return bad

def problems(plan, film=None):
    """-> one line per fail, naming beat and field. film: the parsed film.json, or None"""
    beats = plan.get('beats') if isinstance(plan, dict) else None
    if not isinstance(beats, list) or not beats: return ['director_plan.json: "beats" must be a list with one entry per beat']
    whole = plan.get('rules') or []
    if not isinstance(whole, list): return ['director_plan.json: "rules" must be a list']
    bad = [f'film: rules: {e}' for r in whole if (e := rule_problem(r))] + [f'beat {i}: {x}' for i, b in enumerate(beats, 1) for x in beat_fails(b) + model_fails(b, whole)]
    if film is None: return bad
    said = [b.get('say') for s in film.get('scenes', []) for b in s.get('beats', [])]
    if len(said) != len(beats): return bad + [f'the plan has {len(beats)} beats, film.json has {len(said)}']
    return bad + [f'beat {i}: say does not match film.json ("{s or ""}")' for i, (b, s) in enumerate(zip(beats, said), 1) if words(get(b, 'say')) != words(s)]

def check(P):
    a, f = P / 'director_plan.json', P / 'film.json'
    if not a.exists(): return ['director_plan.json is missing (start from template/example/director_plan.json)']
    try: plan = json.loads(a.read_text())
    except ValueError as e: return [f'director_plan.json is not valid JSON: {e}']
    return problems(plan, json.loads(f.read_text()) if f.exists() else None)

def self_test():
    plan = json.loads((SKILL / 'template/example/director_plan.json').read_text()); assert problems(plan) == [], problems(plan)
    def broken(path, value, i=0):
        p = json.loads(json.dumps(plan)); *head, last = path.split('.'); d = p['beats'][i]
        for k in head: d = d[k]
        d[last] = value; return ' '.join(problems(p))
    for f in FIELDS: assert f'beat 1: {f} is missing or empty' in broken(f, ''), f
    assert plan['beats'][0]['shot_kind'] == 'organic' and plan['beats'][1]['shot_kind'] == 'xray'
    assert 'identical' in broken('motion_triplet.t_mid', plan['beats'][0]['motion_triplet']['t_start'])
    assert all('degrees off' in broken('three_layer_depth.camera_azimuth_deg', a) for a in (0, 19, -19, 355)) and broken('three_layer_depth.camera_azimuth_deg', -20) == ''
    assert broken('three_layer_depth.camera_azimuth_deg', 0, 1) == '', 'xray is exempt'
    assert all('outside' in broken('atmosphere_and_lighting.target_luma', v) for v in (0.44, 0.53, '0.48')) and broken('atmosphere_and_lighting.target_luma', 0.45) == ''
    assert 'needs "event"' in broken('foley_sync_anchor', {'event': 'boom', 't': 1}) and '.t is missing' in broken('foley_sync_anchor', {'event': 'gulp'}) and broken('foley_sync_anchor', {'event': None, 't': None}) == ''
    assert 'not one of' in broken('shot_kind', 'closeup') and problems({}) and problems([])
    rules = plan['beats'][0]['rules']; first = plan['beats'][0]['parts'][0]
    assert all(f'{k}: ' in broken(k, None) for k in ('parts', 'links', 'state_changes', 'rules')) and 'no rule' in broken('rules', []) and 'a rule is one of' in broken('rules', [*rules, {'near': ['a', 'b']}])
    assert 'nothing links them' in broken('links', []) and 'no rule names "spare"' in broken('parts', [*plan['beats'][0]['parts'], 'spare']) and '"ghost" is not in parts' in broken('links', [[first, 'ghost', 'holds']]) and 'ends as it began' in broken('state_changes', [[first, 'Open', 'open']])
    lone = json.loads(json.dumps(plan)); lone['rules'] = rules; lone['beats'][0]['rules'] = []; assert problems(lone) == [], 'a rule of the film pins it too'
    film = {'scenes': [{'beats': [{'say': b['say']} for b in plan['beats']]}]}; assert problems(plan, film) == []
    film['scenes'][0]['beats'][1]['say'] = 'Another line.'; assert 'beat 2: say does not match' in problems(plan, film)[0]
    film['scenes'][0]['beats'].pop(); assert 'film.json has 1' in problems(plan, film)[0]
    with tempfile.TemporaryDirectory() as d:
        P = Path(d); assert 'is missing' in check(P)[0]; (P / 'director_plan.json').write_text('{'); assert 'not valid JSON' in check(P)[0]
    print('self-test OK')

def main():
    if '--self-test' in sys.argv: self_test(); return
    if len(sys.argv) != 2: sys.exit(__doc__)
    from causality_check import project; from film import STUDIO
    P = project(sys.argv[1], STUDIO)
    if not P.is_dir(): sys.exit(f'no project folder {P}')
    bad = check(P); print('\n'.join('- ' + x for x in bad) or 'DIRECTOR PLAN OK'); sys.exit(1 if bad else 0)

if __name__ == '__main__': main()
