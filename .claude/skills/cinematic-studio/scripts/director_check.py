#!/usr/bin/env python3
"""The pre-code logic lock: is every beat's picture solved on paper before any 3D is written?
Usage: director_check.py <project name or folder>   (director_plan.json, and film.json when it is there); exit 1 on fail
       director_check.py --self-test
Every part and every name in a rule must be a thing in film.json's cast, or thing.part. A shot where nothing changes says "still": true.
Fields: references/visuals.md; parts, links, state_changes and rules: references/science.md, "Any topic". Example: template/example/director_plan.json."""
import json, re, sys, tempfile
from pathlib import Path
from causality_check import FOLEY, names_of, rule_kind, rule_problem

SKILL = Path(__file__).resolve().parent.parent
FIELDS = [f'{group}.{k}' for group, keys in (('physical_logic_check', 'starts_at moved_by contained_by ends_at'), ('motion_triplet', 't_start t_mid t_end'), ('three_layer_depth', 'foreground midground background camera_azimuth_deg'), ('atmosphere_and_lighting', 'look target_luma')) for k in keys.split()] + ['cutaway_containment_rule', 'asset_sourcing', 'foley_sync_anchor', 'shot_kind']
KINDS = ('organic', 'world', 'external_human', 'xray', 'object')
EVENTS = (None, 'gulp', 'splash', 'clack', 'click', 'thump', 'tear', 'grip', 'tray', 'xray')
ANGLED, MIN_AZIMUTH, LUMA = ('organic', 'world'), 20, (0.45, 0.52)   # these shots must show depth: never straight on

def get(d, path):
    for k in path.split('.'): d = d.get(k) if isinstance(d, dict) else None
    return d

def number(x): return isinstance(x, (int, float)) and not isinstance(x, bool)

def words(s): return re.findall(r"[a-z0-9']+", str(s or '').lower())

MOVING = ('follows', 'moves_only_with', 'meshes', 'becomes', 'tries')   # these need something to happen
IDLE = ('continuous', 'still', 'clear')                               # these also hold when nothing does

RIDES = re.compile(r"\b(rid(e|es|ing)|rest(s|ing)?|lean(s|ing)?|slid(e|es|ing)|roll(s|ing)?|lift(s|ing)?|push(es|ing)?|press(es|ing)?|prop(s|ping)?|(sit|lie|lying|stand|perch|balanc)\w* (up)?on)\b", re.I)
STUCK = re.compile(r"\b(block(s|ed|ing)?|stuck|jam(s|med)?|fail(s|ed)?|clog(s|ged)?|trapped|stopped by|(can't|cannot|can not|won't|unable to|refuses to)( \w+)? (turn|move|open|close|shut|go|get|pass|leave|reach|enter|escape|slide|push|pull|lift|flow|breathe|spin|start)|nothing (can )?(gets?|pass(es)?) (through|out|in))\b", re.I)

def pairs_with_why(v, n): return isinstance(v, list) and all(isinstance(x, list) and len(x) == n and all(isinstance(i, str) and i.strip() for i in x) for x in v)

def logic_fails(b, film_rules=()):
    """riding parts must stay out of each other, a block must be tried, and a jump at a cut needs a reason"""
    if not isinstance(b, dict): return []
    R = [r for r in [*(b['rules'] if isinstance(b.get('rules'), list) else []), *film_rules] if not rule_problem(r)]; bad = []
    for k, n, form in (('may_cross', 3, '[part, part, "why they may overlap"]'), ('reset', 2, '[name, "why it may jump at the cut into this beat"]')):
        if k in b and not pairs_with_why(b[k], n): bad.append(f'{k}: a list of {form}')
    kept = [set(names_of(r)) for r in R if rule_kind(r) == 'clear'] + [set(x[:2]) for x in b.get('may_cross', []) if pairs_with_why([x], 3)]
    if pairs_with_why(b.get('links'), 3): bad += [f'links: "{x}" {how} "{y}", so they must not pass through each other: add {{"clear": ["{x}", "{y}"]}}, or "may_cross": [["{x}", "{y}", "why"]]' for x, y, how in b['links'] if RIDES.search(how) and {x, y} not in kept]
    if 'no_try' in b and not (isinstance(b['no_try'], str) and b['no_try'].strip()): bad.append('no_try: say why no attempt is seen')
    # curly apostrophes are the same word
    text = [str(b.get('say') or ''), *(x[2] for x in b.get('state_changes') or [] if pairs_with_why([x], 3))]; hit = next((m.group(0) for t in text if (m := STUCK.search(t.replace('\u2019', "'")))), None)
    if hit and not b.get('no_try') and not any(rule_kind(r) == 'tries' for r in R): bad.append(f'"{hit}": show the attempt start and stop: add {{"tries": [part, "turn" or "move"], "blocked_by": part}}, or "no_try": "why it is not seen here"')
    return bad

def part_names(parts): return {n for p in parts or [] if isinstance(p, dict) for n in [p.get('name'), *part_names(p.get('parts'))] if n}

def unknown(n, cast):
    """-> why a name is not in this cast, or None"""
    who, _, part = n.partition('.')
    if who not in cast: return f'"{n}" is not in the cast of film.json there; there are {", ".join(cast) or "no things"}'
    c = cast[who]
    if '.' in n and not part: return f'"{n}" names no part'
    if part and isinstance(c, dict) and c.get('is') == 'build' and part not in (own := part_names(c.get('parts'))): return f'"{who}" has no part named "{part}" in film.json; there are {", ".join(sorted(own)) or "none with a name"}'

def model_fails(b, film_rules=()):
    """does the beat name its parts, how they are linked and what changes, and is all of it pinned by a rule?"""
    parts, links, changes, rules = (b.get(k) if isinstance(b, dict) else None for k in ('parts', 'links', 'state_changes', 'rules')); text = lambda x: isinstance(x, str) and bool(x.strip())
    if not isinstance(parts, list) or not parts or not all(map(text, parts)): return ['parts: name every thing that matters in the shot, as in film.json ("pump" or "pump.piston")']
    still = b.get('still') is True; rules = [] if still and rules is None else rules; bad = []; own = rules if isinstance(rules, list) else []
    if not isinstance(rules, list): bad.append('rules: a list of what must stay true (or [] when the film\'s rules pin it all)')
    bad += [f'rules: {e}' for r in own if (e := rule_problem(r))]
    sets = [set(names_of(r)) for r in [*own, *film_rules] if not rule_problem(r)]
    bad += [f'rules: {rule_kind(r)} names "{n}", which is not in parts' for r in own if not rule_problem(r) for n in names_of(r) if n not in parts]
    if not isinstance(links, list) or not all(isinstance(l, list) and len(l) == 3 and all(map(text, l)) for l in links): bad.append('links: a list of [part, part, "how one holds, drives or feeds the other"]')
    else:
        if not links and len(parts) > 1: bad.append('links: two or more parts and nothing links them')
        for x, y, _ in links:
            if lost := [n for n in (x, y) if n not in parts]: bad.append(f'links: "{lost[0]}" is not in parts')
            elif not still and not any({x, y} <= s for s in sets): bad.append(f'links: no rule pins "{x}" to "{y}"')
    if still:
        if changes: bad.append('still: true, but state_changes says that something changes')
        return bad + [f'still: true, but {rule_kind(r)} needs something to happen' for r in own if rule_kind(r) in MOVING]
    if not isinstance(changes, list) or not changes or not all(isinstance(c, list) and len(c) == 3 and all(map(text, c)) for c in changes): bad.append('state_changes: a list of [part, "state before", "state after"], or "still": true when nothing changes in this shot')
    else: bad += [f'state_changes: "{n}" is not in parts' if n not in parts else f'state_changes: "{n}" ends as it began' for n, x, y in changes if n not in parts or words(x) == words(y)]
    if isinstance(changes, list): bad += [f'state_changes: only {" or ".join(IDLE)} names "{c[0]}", which also holds when nothing happens: add a rule that shows the change' for c in changes if isinstance(c, list) and c and (K := {rule_kind(r) for r in [*own, *film_rules] if not rule_problem(r) and c[0] in names_of(r)}) and K <= set(IDLE)]
    return bad + [f'parts: no rule names "{n}"' for n in parts if not any(n in s for s in sets)]

def beat_fails(b):
    still = isinstance(b, dict) and b.get('still') is True
    empty = [p for p in FIELDS if not (still and p.startswith('motion_triplet')) and ((v := get(b, p)) is None or v == [] or v == {} or (isinstance(v, str) and not v.strip()))]
    bad = [f'{p} is missing or empty' for p in empty]
    if isinstance(b, dict) and not isinstance(b.get('still', False), bool): bad.append('still is true or false')
    states = [words(get(b, 'motion_triplet.' + k)) for k in ('t_start', 't_mid', 't_end')]
    if not still and all(states) and (states[0] == states[1] or states[1] == states[2]): bad.append('motion_triplet: two states in a row are identical, so nothing happens')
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
        elif foley['event'] and not number(t := foley.get('t')):
            if not isinstance(t, str) or not words(t): bad.append('foley_sync_anchor.t is missing: when the event is seen: a word of the line, the name of a probe event, or a second')
            elif t not in FOLEY and f' {" ".join(words(t))} ' not in f' {" ".join(words(get(b, "say")))} ': bad.append(f'foley_sync_anchor.t "{t}" is not said in this line and is no probe event ({", ".join(FOLEY)})')
    return bad

def problems(plan, film=None):
    """-> one line per fail, naming beat and field. film: the parsed film.json, or None"""
    beats = plan.get('beats') if isinstance(plan, dict) else None
    if not isinstance(beats, list) or not beats: return ['director_plan.json: "beats" must be a list with one entry per beat']
    whole = plan.get('rules') or []
    if not isinstance(whole, list): return ['director_plan.json: "rules" must be a list']
    bad = [f'film: rules: {e}' for r in whole if (e := rule_problem(r))] + [f'beat {i}: {x}' for i, b in enumerate(beats, 1) for x in beat_fails(b) + model_fails(b, whole) + logic_fails(b, [r for r in whole if not rule_problem(r)])]
    if all(isinstance(b, dict) and b.get('still') is True for b in beats): bad.append('beats: every one is "still", so nothing happens in this film')
    if film is None: return bad
    every = {n: c for s in film.get('scenes', []) for n, c in (s.get('cast') or {}).items()}   # no cast anywhere yet: Look-Dev writes it after the plan, and this runs again then
    bad += [f'film: rules: {rule_kind(r)}: {e}' for r in whole if every and not rule_problem(r) for n in names_of(r) if (e := unknown(n, every))]
    said = [b.get('say') for s in film.get('scenes', []) for b in s.get('beats', [])]
    if len(said) != len(beats): return bad + [f'the plan has {len(beats)} beats, film.json has {len(said)}']
    casts = [s.get('cast') or {} for s in film.get('scenes', []) for _ in s.get('beats', [])]
    for i, (b, cast) in enumerate(zip(beats, casts), 1):
        P, R = (b.get(k) if isinstance(b, dict) and isinstance(b.get(k), list) else [] for k in ('parts', 'rules'))
        bad += [f'beat {i}: {e}' for n in dict.fromkeys([*[p for p in P if isinstance(p, str) and p.strip()], *[n for r in R if not rule_problem(r) for n in names_of(r)]]) if every and (e := unknown(n, cast))]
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
    two = plan['beats'][0]['parts'][:2]; ride = [*plan['beats'][0]['links'], [*two, 'rides on it']]; crossed = lambda **k: ' '.join(logic_fails(dict(links=[['pin', 'key', 'rides on']], **k)))
    assert 'must not pass through' in broken('links', ride) and 'must not pass' in crossed() and crossed(rules=[{'clear': ['key', 'pin']}]) == '' and crossed(may_cross=[['pin', 'key', 'soft tissue gives way']]) == '' and 'may_cross: a list' in crossed(may_cross=[['pin', 'key']]) and logic_fails(dict(links=[['a', 'b', 'holds']])) == []
    tried = lambda say, **k: ' '.join(logic_fails(dict(say=say, **k))); assert all('show the attempt' in tried(s) for s in ("It can't turn right away.", 'It can\u2019t even move.', 'Even one would jam it.', 'The pump fails.')) and tried("You can't see it.") == '' and tried('It turns.') == ''
    assert 'show the attempt' in tried('x', state_changes=[['key', 'home', 'rattled and stuck']]) and tried('It is stuck.', rules=[{'tries': ['a', 'turn'], 'blocked_by': 'b'}]) == '' and tried('It is stuck.', no_try='beat 8 shows it') == '' and 'reset: a list' in tried('x', reset=['key']) and tried('x', reset=[['key', 'a second try']]) == ''
    lone = json.loads(json.dumps(plan)); lone['rules'] = rules; lone['beats'][0]['rules'] = []; assert problems(lone) == [], 'a rule of the film pins it too'
    film = {'scenes': [{'cast': {n: {'is': 'ball'} for b in plan['beats'] for n in b['parts']}, 'beats': [{'say': b['say']} for b in plan['beats']]}]}; assert problems(plan, film) == []
    def named(rules=None, part=None, top=None, **cast):   # the same plan with other names in it
        p, f = json.loads(json.dumps([plan, film])); f['scenes'][0]['cast'].update(cast)
        if rules: p['beats'][0]['rules'] += rules; p['beats'][0]['parts'] += [n for r in rules for n in names_of(r) if n not in p['beats'][0]['parts']]
        if part: p['beats'][0]['parts'].append(part); p['beats'][0]['rules'].append({'touches': [first, part]})
        if top: p['rules'] = top
        return ' '.join(problems(p, f))
    assert '"film" is not in the cast' in named([{'continuous': ['film']}]) and '"film" is not in the cast' in named([{'apart': [first, 'film', .1]}]) and 'film: rules: continuous: "film"' in named(top=[{'continuous': ['film']}]) and named(top=[{'continuous': [first]}]) == ''
    bare = json.loads(json.dumps(film)); del bare['scenes'][0]['cast']; assert problems(plan, bare) == [], 'the plan comes before the cast'
    pump = {'is': 'build', 'parts': [{'is': 'group', 'parts': [{'is': 'ball', 'name': 'valve'}]}]}; assert named(part='pump.valve', pump=pump) == '' and 'no part named "piston"' in named(part='pump.piston', pump=pump) and named(part='man.handR', man={'is': 'person'}) == '' and 'names no part' in named(part='man.', man={'is': 'person'})
    rest = json.loads(json.dumps(plan)); q = rest['beats'][0]; q['still'] = True; del q['rules'], q['state_changes'], q['motion_triplet']; assert problems(rest, film) == [], problems(rest, film)
    q['state_changes'] = [[first, 'open', 'shut']]; assert 'something changes' in problems(rest)[0]; q['state_changes'] = []; q['rules'] = [{'becomes': [first, 'darker']}]; assert 'needs something to happen' in problems(rest)[0]; q['rules'] = []; rest['beats'][1] = q; assert 'every one is "still"' in ' '.join(problems(rest))
    assert 'or "still": true' in broken('state_changes', []) and 'true or false' in broken('still', 'yes') and 'also holds when nothing happens' in broken('rules', [{'continuous': plan['beats'][0]['parts']}])
    assert all(broken('foley_sync_anchor', {'event': 'gulp', 't': t}) == '' for t in ('swallows', 'gulp', 1.2)) and 'is not said' in broken('foley_sync_anchor', {'event': 'gulp', 't': 'boom'})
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
