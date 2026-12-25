#!/usr/bin/env python3
"""Does the film show its causal chain, in order, where it says it happens?
Usage: causality_check.py <project name or folder>   (needs data/scene_telemetry.json from film.py look); exit 1 on fail
       causality_check.py --self-test
film.json: "causality_dag": [{"id", "zone", "things": [cast names], "mode": "inside_lumen|external|clinical", "say": "words"}]
Probe checks run on whatever a visible thing's userData.probe() reports:
  tract   {junctions: [{name, gap}], travellers: [{name, u, loop, contact_dist, limit, pos, radial, in_front_of_cut}], clamped, depth: {z_range, xy_span}, events: [{name, t}]}
  head    {lip_close, larynx_lift_m, epiglottis_deg, inside_oral, beads: [{name, pos, path_u}], events: [{name, t, bead}]}
  tools   {bead, tip_to_bead_m, grip, opening, events}
  xray    {magnet_frac_of_abdomen}
TRUE_3D_DEPTH reads director_plan.json; FOLEY_VISUAL_SYNC reads data/cues.json; bead motion is read from the bead's world box.
film.json "probe_checks": [names below], only for things the film has: a named check with no probe to read fails.
Rules, for any topic: director_plan.json "rules" of a beat (its spoken window) or of the whole film; see references/science.md, "Any topic"."""
import hashlib, json, math, re, sys, tempfile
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

CHECKS = dict(SEAM_CONTINUITY='junctions', SWALLOW_VERIFIED='lip_close', SEPARATION_ORDER='travellers', CLAMP_LOCK='travellers', XRAY_SCALE='magnet_frac_of_abdomen', NO_TELEPORT_JUMP=('travellers', 'beads'), LUMEN_ENCLOSURE='travellers', TRUE_3D_DEPTH='depth', SURGERY_EXTRACTION_CONTACT='tip_to_bead_m', FOLEY_VISUAL_SYNC='events')   # -> the probe key(s) it reads
SEAM, LIPS, TILT, APART, SLACK, SHADOW = 0.005, 0.85, 25, 0.18, 1.05, (0.03, 0.05)
STEP, RADIAL, DEPTH, REACH_TIP, SYNC = 3, 0.9, 0.18, 1.2, 0.06   # STEP: bead widths a frame; REACH_TIP: bead radii
# event -> words one of which a cue's type must hold (split at "-")
FOLEY = dict(splash=('splash',), clack=('clack',), gulp=('gulp', 'swallow'), tear=('tear', 'rip'), grip=('grip', 'clamp', 'clink'), tray=('tray',))

def bead_boxes(q):
    """name -> (world centre, widest side) of everything on screen in one sample"""
    return {x['name']: ([(a + b) / 2 for a, b in zip(*x['aabb'])], max(b - a for a, b in zip(*x['aabb']))) for x in q['things'] if x.get('aabb') and x.get('visible', True)}

def motion_fails(samples, cuts, events, fail):
    """steps between dense samples (at most 3 frames apart, no cut between)"""
    trays = [t for n, t in events if n == 'tray']
    for a, b in zip(samples, samples[1:]):
        dt = b['t'] - a['t']
        if not 0 < dt <= 0.1 + 1e-6 or any(a['t'] < c <= b['t'] + 1e-3 for c in cuts): continue
        A, B = bead_boxes(a), bead_boxes(b); probes = [x['probe'] for x in b['things'] if x.get('probe') and x.get('visible', True)]
        heroes = {h['name'] for p in probes for h in [*p.get('travellers', []), *p.get('beads', [])] if 'name' in h}
        tools = {p['bead']: p for p in probes if 'tip_to_bead_m' in p}
        for n in (heroes | set(tools)) & set(A) & set(B):
            (p, _), (q, wide) = A[n], B[n]; step = math.dist(p, q) / max(1, dt * 30)
            if step > STEP * wide: fail('NO_TELEPORT_JUMP', n, b['t'], f'jumps {step:.3f} m in a frame, at most {STEP * wide:.3f}')
            tool = tools.get(n)
            # shortcut: the drop into the tray is any move within 0.5 s of a tray event; a "released" probe field if that is too loose
            if not tool or math.dist(p, q) <= 0.05 * wide or any(abs(b['t'] - t) <= 0.5 for t in trays): continue
            why = [w for w, ok in ((f'grip {tool.get("grip")}', tool.get('grip', 0) > 0.98), (f'tips {tool["tip_to_bead_m"]:.4f} m off', tool['tip_to_bead_m'] <= REACH_TIP * wide / 2), ('no opening', tool.get('opening'))) if not ok]
            if why: fail('SURGERY_EXTRACTION_CONTACT', n, b['t'], 'moves with ' + ', '.join(why))

def probe_fails(samples, gullet_at=None, declared=(), cuts=(), cues=None, organic=()):
    """-> fails; one line per check and culprit, at the first time it goes wrong. gullet_at: when the words reach the gullet.
    cues: data/cues.json's list (None: sound not checked). organic: [(start, end)] of the beats that must show depth"""
    samples = sorted(samples, key=lambda q: q['t'])
    bad = {f'?{n}': f'probe_checks: no check "{n}"; there are {", ".join(CHECKS)}' for n in declared if n not in CHECKS}
    P = [(q['t'], x['name'], x['probe']) for q in samples for x in q['things'] if x.get('probe') and x.get('visible', True)]
    for n in declared:
        keys = CHECKS.get(n, ()); keys = (keys,) if isinstance(keys, str) else keys
        if keys and not any(k in p for k in keys for _, _, p in P): bad[n] = f'{n}: no thing on screen reports "{keys[0]}" from userData.probe()'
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
            if 'magnet_frac_of_abdomen' in p and not SHADOW[0] <= p['magnet_frac_of_abdomen'] <= SHADOW[1]: fail('XRAY_SCALE', who, t, f'a magnet is {p["magnet_frac_of_abdomen"]:.3f} of the abdomen, want {SHADOW[0]} to {SHADOW[1]}')
            for q in T:
                if q.get('in_front_of_cut'): fail('LUMEN_ENCLOSURE', f'{who}.{q["name"]}', t, 'sticks out in front of the cut face')
                if not held and not q.get('radial', 0) <= RADIAL: fail('LUMEN_ENCLOSURE', f'{who}.{q["name"]}', t, f'at {q["radial"]:.2f} of the radius, at most {RADIAL}')
        except (KeyError, TypeError) as e: fail('BAD_PROBE', who, t, f'wrong shape: {e!r}')
    S = [(t, who, p) for t, who, p in P if 'lip_close' in p]
    if S:
        t, who = S[0][:2]; top = lambda k: max((p.get(k) or 0 for _, _, p in S), default=0)
        if top('lip_close') < LIPS: fail('SWALLOW_VERIFIED', who, t, f'lips only close to {top("lip_close"):.2f}, want {LIPS}')
        if not top('larynx_lift_m') > 0: fail('SWALLOW_VERIFIED', who + ' ', t, 'the larynx never lifts')
        if not top('epiglottis_deg') > TILT: fail('SWALLOW_VERIFIED', who + '  ', t, f'epiglottis tips {top("epiglottis_deg"):g} deg, want over {TILT}')
        if not any(p.get('inside_oral') and (gullet_at is None or t < gullet_at) for t, _, p in S): fail('SWALLOW_VERIFIED', who + '   ', t, 'nothing is inside the mouth before the gullet')
    try:
        events = sorted({(e['name'], e['t']) for _, _, p in P for e in p.get('events', [])}, key=lambda e: e[1])
        motion_fails(samples, cuts, events, fail)
        for n, t in events if cues is not None else ():
            if n in FOLEY and not any(abs(c['t'] - t) <= SYNC + 1e-6 and set(FOLEY[n]) & set(str(c['type']).split('-')) for c in cues): fail('FOLEY_VISUAL_SYNC', f'{n} {t:.2f}', t, f'no "{FOLEY[n][0]}" sound within {SYNC} s')
        for a, b in organic:
            R = sorted((p['depth']['z_range'] / p['depth']['xy_span'], who) for t, who, p in P if a <= t <= b and p.get('depth', {}).get('xy_span'))
            if R and R[len(R) // 2][0] < DEPTH: fail('TRUE_3D_DEPTH', f'{R[len(R) // 2][1]} {a:.1f}', a, f'depth is {R[len(R) // 2][0]:.2f} of the width in the beat to {b:.1f}s, want {DEPTH}')
    except (KeyError, TypeError) as e: fail('BAD_PROBE', 'events', 0, f'wrong shape: {e!r}')
    return list(bad.values())

# ---- rules for any topic: which named things touch, hold, drive or follow each other ----
FPS = 30
# rule -> how many names it takes (None: one or more)
RULES = dict(inside=2, touches=2, apart=2, moves_only_with=2, meshes=2, follows=1, continuous=None, level=2, still=None, becomes=1, clear=2, tries=2)
OPTIONS = dict(inside=('behind',), touches=('at', 'within'), apart=(), moves_only_with=('within',), meshes=('teeth', 'same_way', 'within'), follows=('within',), continuous=('max_step',), level=('at', 'within', 'face', 'to_face'), still=('within',), becomes=('at',), clear=('at', 'within'), tries=('blocked_by', 'within'))
TOUCH, ENCLOSED, LOOSE, TEETH, RADII = 0.04, 0.5, 0.05, 0.05, 0.15   # share of the smaller thing's size; share of directions; free travel, share of its size; ratio errors
STILL, AT_REST = 0.01, 0.1        # how far a thing may stray, share of its size: under a "still" rule; in a beat that says "still": true (people breathe)
CLEAR, ATTEMPT, PUSH, HELD = 0.04, 0.05, 0.03, 0.2   # how deep surfaces may cross, share of the smaller thing; an attempt shows from this turn (radians), or this move (share of its size); seconds it must stay stopped
LOOKS = ('darker', 'brighter', 'fainter', 'solider', 'visible', 'hidden'); CHANGED, ON_SCREEN = 0.2, 0.02   # a look must change by this share; % of the picture that counts as seen

def rule_kind(r): return next((k for k in RULES if k in r), None) if isinstance(r, dict) else None

def names_of(r):
    k = rule_kind(r); v = r[k]
    if k == 'becomes': return v[:1]
    if k == 'tries': return [v[0], r['blocked_by']]
    return [v[0], *[x for x in v[1] if isinstance(x, str)]] if k == 'follows' else [x for x in v if isinstance(x, str)]

def rule_problem(r):
    """-> what is wrong with how a rule is written, or None"""
    k = rule_kind(r); num = lambda x: isinstance(x, (int, float)) and not isinstance(x, bool); text = lambda x: isinstance(x, str) and bool(x.strip())
    if not k: return f'{json.dumps(r)}: a rule is one of {", ".join(RULES)}'
    v = r[k]; extra = [o for o in r if o not in (k, 'from', 'to', *OPTIONS[k])]
    if extra: return f'{k}: "{extra[0]}" is not an option; there are {", ".join(["from", "to", *OPTIONS[k]])}'
    if any(not (num(r[o]) or text(r[o])) for o in ('at', 'from', 'to') if o in r): return f'{k}: at, from and to are a second of the film or words of the line'
    if any(not (num(r[o]) and r[o] >= 0) for o in ('within', 'max_step') if o in r): return f'{k}: within and max_step are metres'
    if not isinstance(v, list) or not v or not text(v[0]): return f'{k}: needs a list that starts with a name'
    if k == 'follows':
        way = v[1] if len(v) == 2 else None
        if not isinstance(way, list) or len(way) < 2 or not (all(map(text, way)) or all(isinstance(p, list) and len(p) == 3 and all(map(num, p)) for p in way)): return 'follows: [a, [thing, thing, ...]] in order, or [a, [[x, y, z], ...]], two or more of them'
        return None
    if k == 'becomes': return None if len(v) == 2 and (v[1] in LOOKS or isinstance(v[1], str) and re.fullmatch('#[0-9a-fA-F]{6}', v[1])) else f'becomes: [a, how it looks after]: {", ".join(LOOKS)} or a colour such as "#5a1020"'
    if k == 'tries': return None if len(v) == 2 and v[1] in ('turn', 'move') and text(r.get('blocked_by')) and r['blocked_by'] != v[0] else 'tries: {"tries": [a, "turn" or "move"], "blocked_by": b}'
    names = v[:2] if k == 'apart' else v
    if not all(map(text, names)) or (RULES[k] and len(names) != RULES[k]) or len(set(names)) != len(names): return f'{k}: needs {RULES[k] or "one or more"} different names'
    if k == 'apart' and not (len(v) == 3 and num(v[2]) and v[2] > 0): return 'apart: [a, b, the smallest gap in metres]'
    if 'behind' in r and not (isinstance(r['behind'], str) and re.fullmatch('[+-][xyz]', r['behind'])): return 'inside: behind is the side the cut faces: "+z", "-x", ...'
    if k == 'level':
        F = [r.get('face'), r.get('to_face', str(r.get('face'))[-1:])]
        if not all(isinstance(f, str) and re.fullmatch('[+-]?[xyz]', f) for f in F) or F[0][-1] != F[1][-1]: return 'level: "face" is the side of a that counts: "+y" its top, "-y" its bottom, "y" its middle, or the same with x or z; "to_face" is that of b, on the same axis'
    if 'teeth' in r and not (isinstance(r['teeth'], list) and len(r['teeth']) == 2 and all(num(n) and n > 0 for n in r['teeth'])): return 'meshes: teeth is [teeth of a, teeth of b]'

def plan_of(P): return json.loads((P / 'director_plan.json').read_text()) if (P / 'director_plan.json').exists() else {}

def plan_key(P):
    D = plan_of(P); return hashlib.md5(json.dumps([D.get('rules'), [[b.get('say'), b.get('rules'), b.get('still') and b.get('parts')] for b in D.get('beats', [])]], sort_keys=True).encode()).hexdigest()

def beat_spans(P, B):
    """-> [[start, end]] of every beat; start None: its words are not said"""
    L = json.loads((P / 'data/lines.json').read_text()); W = json.loads((P / 'data/words.json').read_text()); end = L['duration'] - 1 / FPS
    # in order, so a line that is said twice finds its own place; a silent beat lies between its neighbours
    spans, i = [], 0
    for b in B:
        got = windows([b], W[i:], L['lines'])[0][1:] if b.get('say') else (None, None)
        if got[0] is not None: i = next(k for k in range(i, len(W)) if W[k]['s'] == got[0]) + len(b['say'].split())
        spans.append([*got, bool(b.get('say'))])
    for k, s in enumerate(spans):
        if s[0] is None and not s[2]: s[:2] = max([q[1] for q in spans[:k] if q[1]], default=0), min([q[0] for q in spans[k + 1:] if q[0] is not None], default=end)
    return [s[:2] for s in spans]

def spoken_at(say, W, a, z):
    """-> (start, end) of these words between two seconds, or None"""
    W = [w for w in W if a - 1e-6 <= w['s'] <= z]; want = [norm(w) for w in say.split()]
    return next(((W[i]['s'], W[i + len(want) - 1]['e']) for i in range(len(W) - len(want) + 1) if [norm(w['w']) for w in W[i:i + len(want)]] == want), None) if want else None

def rule_windows(P):
    """-> [(where, rule, start, end)]; start None: its words are not said there. Badly written rules are left to director_check.py"""
    D = plan_of(P); B = D.get('beats', [])
    if not D.get('rules') and not any(b.get('rules') or b.get('still') for b in B): return []
    L = json.loads((P / 'data/lines.json').read_text()); W = json.loads((P / 'data/words.json').read_text()); end = L['duration'] - 1 / FPS
    spans = beat_spans(P, B)
    out = [(f'beat {n}', dict(still=[p], share=AT_REST), round(max(0, s[0]), 3), round(min(s[1], end), 3)) for n, (b, s) in enumerate(zip(B, spans), 1) if b.get('still') and s[0] is not None for p in b.get('parts') or []]
    for where, rules, a, z in [('film', D.get('rules') or [], 0, end), *((f'beat {n}', b.get('rules') or [], s[0], s[1]) for n, (b, s) in enumerate(zip(B, spans), 1))]:
        for r in rules:
            if rule_problem(r): continue
            def when(v, other):
                if v is None or a is None: return other
                return v if not isinstance(v, str) else windows([dict(say=v)], [w for w in W if a - 1e-6 <= w['s'] <= z], L['lines'])[0][1]
            if rule_kind(r) == 'becomes' and 'at' in r:   # needs the look before and after that moment
                r = dict(r, at=when(r['at'], None)); f, t = (None, None) if r['at'] is None else (when(r.get('from'), a), when(r.get('to'), z))
            else: f, t = (when(r['at'], None),) * 2 if 'at' in r else (when(r.get('from'), a), when(r.get('to'), z))
            out.append((where, r, *((None, None) if f is None or t is None else (round(max(0, f), 3), round(min(t, end), 3)))))
    return out

def frame_at(t):
    """the measured frame nearest to a second of the film: spoken words start between frames"""
    return round(round(t * FPS) / FPS, 3)

def first_frame(cut):
    """the number of the first frame after a cut, which can fall a hair after a frame"""
    return math.ceil(round(cut * FPS, 2))

def turned(p, q):
    """the turn from quaternion p to q -> its axis times its angle, in the world"""
    (a, b, c, d), (x, y, z, w) = p, q; a, b, c = -a, -b, -c
    v = [w * a + x * d + y * c - z * b, w * b - x * c + y * d + z * a, w * c + x * b - y * a + z * d]; s = w * d - x * a - y * b - z * c
    n = math.hypot(*v); k = 2 * math.atan2(n, abs(s)) / n * (1 if s >= 0 else -1) if n > 1e-9 else 0
    return [k * i for i in v]

def dot(a, b): return sum(x * y for x, y in zip(a, b))
def size(x): return 2 * max(x['half'])
def off_box(p, x):
    """from a point to the box that turns with a thing"""
    return math.hypot(*[max(0, abs(d) - h) for d, h in zip(turned_back(x['q'], [a - b for a, b in zip(p, x['c'])]), x['half'])])

def along(p, way):
    """-> (distance from a polyline, how far along it)"""
    best, done = (math.inf, 0), 0
    for a, b in zip(way, way[1:]):
        ab = [j - i for i, j in zip(a, b)]; n = math.hypot(*ab); k = min(1, max(0, dot([j - i for i, j in zip(a, p)], ab) / (n * n))) if n else 0
        best = min(best, (math.dist(p, [i + k * j for i, j in zip(a, ab)]), done + k * n), key=lambda x: x[0]); done += n
    return (*best, done)

def look_fail(r, S):
    """becomes: the pixels a covers, at the end of the window against its start"""
    n, want = r['becomes']; Q = [(q['t'], q['names'][n]['look']) for q in S if q['names'].get(n, {}).get('look', {}).get('in_frame')]
    if not Q: return S[0]['t'], f'"{n}" is never in the frame'
    seen = lambda l: l['share'] >= ON_SCREEN; light = lambda l: dot(l['rgb'], (.2126, .7152, .0722))
    if want not in ('visible', 'hidden'):
        Q = [x for x in Q if seen(x[1])]
        if not Q: return S[0]['t'], f'"{n}" cannot be told from what is behind it: no pixel changes without it'
    first, last = Q[0][1], Q[-1][1]; pct = lambda v: f'{v:.0%}'
    if want in ('visible', 'hidden'): done = lambda l: seen(l) == (want == 'visible'); tell = lambda l: f'{l["share"]:.2f}% of the picture'
    elif want[0] == '#':
        goal = [int(want[i:i + 2], 16) / 255 for i in (1, 3, 5)]; off = lambda l: math.dist(l['rgb'], goal); done = lambda l: off(l) <= (1 - CHANGED) * off(first) - 0.02; tell = lambda l: '#' + ''.join(f'{round(min(1, v) * 255):02x}' for v in l['rgb'])
    else:
        v = light if want in ('darker', 'brighter') else lambda l: l['solid']; tell = lambda l: pct(v(l))
        done = (lambda l: v(l) <= (1 - CHANGED) * v(first)) if want in ('darker', 'fainter') else (lambda l: v(l) >= (1 + CHANGED) * v(first) + 0.01)
    if done(first): return Q[0][0], f'"{n}" is {want} from the start, so nothing changes'
    if not done(last): return Q[-1][0], f'"{n}" does not become {want}: {tell(first)} at {Q[0][0]:.1f}s, {tell(last)} here'
    if 'at' in r:
        if Q[0][0] > r['at']: return Q[0][0], f'"{n}" is not seen before {r["at"]:.1f}s, so nothing shows how it was'
        if early := next((t for t, l in Q if t < r['at'] - 0.1 and done(l)), None): return early, f'"{n}" is already {want} before {r["at"]:.1f}s'

def rule_fail(r, S, cuts):
    """-> (time, why) at the first place where the samples break the rule, or None. S: the samples of its window, one a frame"""
    k = rule_kind(r); N = names_of(r); a, b = N[0], N[1] if len(N) > 1 else None
    if not S: return 0, 'no picture was measured in its window'
    for n in N:
        got = [q['names'][n] for q in S if n in q['names']]
        if not got: return S[0]['t'], f'nothing named "{n}" is in the scene'
        if any(x.get('missing') for x in got): return S[0]['t'], f'"{n}" has no such part: name the mesh or part in the model'
        if k not in ('follows', 'becomes') and not any(x['visible'] for x in got): return S[0]['t'], f'"{n}" is never visible (a spray or a faded-out part has no surface to measure)'
    if k == 'becomes': return look_fail(r, S)
    seen = lambda q, *n: all(q['names'].get(m, {}).get('visible') and None not in q['names'][m]['c'] for m in n); pair = lambda q, key: q['pairs'].get(f'{a}|{b}', {}).get(key)
    both = [q for q in S if b and seen(q, a, b)]
    if k in ('inside', 'touches', 'apart', 'moves_only_with', 'meshes', 'level', 'clear', 'tries') and not both: return S[0]['t'], f'"{a}" and "{b}" are never visible together'
    # a gap may be missing in a sample: that one says nothing, but one at least must be there
    gaps = lambda *Q: min((g for q in Q if (g := pair(q, 'gaps')) is not None), default=None); key = dict(inside='inside', clear='depth').get(k, 'gaps')
    if k in ('inside', 'touches', 'apart', 'moves_only_with', 'meshes', 'clear', 'tries') and all(pair(q, key) is None for q in both): return both[0]['t'], f'the {"walls round" if k == "inside" else "gap between"} "{a}" and "{b}" was never measured in this window: give it a longer "from" to "to"'
    wide = lambda q: (g := gaps(*q)) is not None and g > reach(q[-1])
    reach = lambda q: r.get('within', TOUCH * min([s for s in (size(q['names'][a]), size(q['names'][b])) if s] or [1]))
    steps = [(p, q) for p, q in zip(S, S[1:]) if p['scene'] == q['scene'] and q['t'] - p['t'] < 1.6 / FPS and not any(p['t'] < c <= q['t'] + 1e-3 for c in cuts)]
    if k == 'inside':
        for q in both:
            x, y, share = q['names'][a], q['names'][b], pair(q, 'inside')
            if share is not None and share < ENCLOSED: return q['t'], f'"{a}" is not inside "{b}": its worst end has the wall on {share:.0%} of its sides, want {ENCLOSED:.0%}'
            if r.get('behind'):
                s, i = (1 if r['behind'][0] == '+' else -1), 'xyz'.index(r['behind'][1]); front = lambda v: max(s * v['box'][0][i], s * v['box'][1][i])
                if front(x) > front(y) + 0.02 * size(x): return q['t'], f'"{a}" sticks {front(x) - front(y):.3f} m out of the cut face of "{b}" ({r["behind"]})'
    if k == 'touches':
        for q in both:
            if wide([q]): return q['t'], f'"{a}" is {pair(q, "gaps"):.3f} m from "{b}", touching is under {reach(q):.3f}'
    if k == 'clear':
        for q in both:
            free = r.get('within', CLEAR * min(size(q['names'][a]), size(q['names'][b])))
            if (d := pair(q, 'depth')) is not None and d > free: return q['t'], f'"{a}" and "{b}" go {d:.3f} m into each other, clear is under {free:.3f}'
    if k == 'apart':
        for q in both:
            if (g := gaps(q)) is not None and g < r[k][2]: return q['t'], f'"{a}" is {pair(q, "gaps"):.3f} m from "{b}", want at least {r[k][2]}'
    if k == 'level':
        i = 'xyz'.index(r['face'][-1])
        def side(q, n, f): B = q['names'][n]['box']; return B[1][i] if f[0] == '+' else B[0][i] if f[0] == '-' else (B[0][i] + B[1][i]) / 2
        for q in both:
            off = side(q, a, r['face']) - side(q, b, r.get('to_face', r['face'][-1]))
            if abs(off) > reach(q): return q['t'], f'"{a}" is {abs(off):.3f} m {("right of", "above", "in front of")[i] if off > 0 else ("left of", "below", "behind")[i]} the line of "{b}", level is within {reach(q):.3f}'
    def travel(p, q, n):
        x, y = p['names'][n], q['names'][n]; return math.dist(x['c'], y['c']) + math.hypot(*turned(x['q'], y['q'])) * size(y) / 2
    if k == 'tries':   # one shot must show it all: a sets off, comes to a stop against b and gets no further
        turn = r[k][1] == 'turn'; most, loose = 0, None; shots = [[both[0]]]
        for p, q in zip(both, both[1:]): shots[-1].append(q) if p['scene'] == q['scene'] and not any(p['t'] < c <= q['t'] + 1e-3 for c in cuts) else shots.append([q])
        for Q in shots:
            Q = [q for q in Q if not q['names'][a].get('out')]
            if not Q: continue
            x = Q[0]['names'][a]; D = [math.hypot(*turned(x['q'], q['names'][a]['q'])) if turn else math.dist(x['c'], q['names'][a]['c']) for q in Q]; far = max(D); most = max(most, far)
            if far < (ATTEMPT if turn else PUSH * size(x)): continue
            i = next(i for i, d in enumerate(D) if d >= .95 * far); near_ = [g for q in Q[max(0, i - 3):i + 4] if (g := pair(q, 'gaps')) is not None]
            if Q[-1]['t'] - Q[i]['t'] < HELD: loose = loose or (Q[i]['t'], f'"{a}" is still going when the shot ends: show it stop, and hold for {HELD} s')
            elif not near_ or min(near_) > reach(Q[i]): loose = loose or (Q[i]['t'], f'"{a}" stops, but "{b}" does not touch it there')
            else: return None
        return loose or (S[0]['t'], f'"{a}" never tries to {r[k][1]}: {most:.3f} {"radians" if turn else "m"} at most in the frame, so nothing shows that "{b}" stops it')
    if k == 'still':
        for n in N:
            base = before = None; Q = [q for q in S if seen(q, n)]
            if len(Q) < 2: return Q[0]['t'], f'"{n}" is seen for one moment only, which cannot show that it stays still'
            for q in Q:   # a new shot may place it anew
                if base is None or before['scene'] != q['scene'] or any(before['t'] < c <= q['t'] + 1e-3 for c in cuts): base = q
                before = q; x, y = base['names'][n], q['names'][n]; far = travel(base, q, n) + 2 * max(abs(i - j) for i, j in zip(x['half'], y['half'])); free = r.get('within', max(r.get('share', STILL) * size(x), 0.05 if 'share' in r else 0.001))
                if far > free: return q['t'], f'"{n}" moves {far:.3f} m, still is under {free:.3f}'
    if k == 'moves_only_with':
        free = total = 0
        for p, q in steps:
            if not seen(p, a) or not seen(q, a): continue
            far = travel(p, q, a); total += far; why = None
            if not seen(p, b) or not seen(q, b): why = f'"{b}" is not there'
            elif wide([p, q]): why = f'"{b}" is {gaps(p, q):.3f} m away'
            elif travel(p, q, b) < 0.1 * far * min(1, size(q['names'][b]) / (size(q['names'][a]) or 1)): why = f'"{b}" stands still'
            else:
                A, B = ([j - i for i, j in zip(p['names'][n]['c'], q['names'][n]['c'])] for n in (a, b)); la, lb = math.hypot(*A), math.hypot(*B)
                if la > 0.5 * far and lb > 0.9 * travel(p, q, b) and dot(A, B) < -0.2 * la * lb: why = f'"{b}" goes the other way'
            if why: free += far
            if why and free > LOOSE * (size(q['names'][a]) or 0.1): return q['t'], f'"{a}" moves while {why}'
        if total <= LOOSE * (size(both[0]['names'][a]) or 0.1): return S[0]['t'], f'"{a}" never moves, so nothing shows that "{b}" drives it'
    if k == 'meshes':
        bad, n = [], 0
        for p, q in steps:
            if not seen(p, a, b) or not seen(q, a, b): continue
            dt = q['t'] - p['t']; wa, wb = (turned(p['names'][m]['q'], q['names'][m]['q']) for m in (a, b)); fa, fb = math.hypot(*wa) / dt, math.hypot(*wb) / dt
            if max(fa, fb) < 0.1: continue
            n += 1
            if min(fa, fb) < 0.02: bad.append((q['t'], f'"{b if fb < fa else a}" stands still while "{a if fb < fa else b}" turns')); continue
            def radius(m, w):
                x = q['names'][m]; u = [abs(i) for i in turned_back(x['q'], w)]; return max(1e-9, *(h for i, h in enumerate(x['half']) if i != u.index(max(u))))
            want = r['teeth'][1] / r['teeth'][0] if 'teeth' in r else radius(b, wb) / radius(a, wa); cos = dot(wa, wb) / math.hypot(*wa) / math.hypot(*wb)
            if not r.get('same_way') and wide([q]): bad.append((q['t'], f'"{a}" and "{b}" turn {pair(q, "gaps"):.3f} m apart'))
            elif abs(cos) > 0.5 and (cos > 0) != bool(r.get('same_way')): bad.append((q['t'], f'"{a}" and "{b}" turn {"the same way" if cos > 0 else "opposite ways"}'))
            elif abs(fa / fb / want - 1) > (TEETH if 'teeth' in r else RADII): bad.append((q['t'], f'"{a}" turns {fa / fb:.2f} times as fast as "{b}", their {"teeth" if "teeth" in r else "radii"} ask for {want:.2f}'))
        if not n: return S[0]['t'], f'neither "{a}" nor "{b}" turns'
        if len(bad) > 0.1 * n: return bad[0]
    if k == 'follows':
        track = [q for q in S if seen(q, a)]; way = r[k][1]
        if not track: return S[0]['t'], f'"{a}" is never visible'
        near = lambda q: r.get('within', size(q['names'][a]) / 2 or 0.05)
        if isinstance(way[0], str):
            last, before = -1, None
            for n in way:
                t = next((q['t'] for q in track if q['names'].get(n, {}).get('c') and None not in q['names'][n]['c'] and off_box(q['names'][a]['c'], q['names'][n]) <= near(q)), None)
                if t is None: return track[-1]['t'], f'"{a}" never reaches "{n}"'
                if t < last: return t, f'"{a}" is at "{n}" before "{before}"'
                last, before = t, n
        else:
            most = 0
            for i, q in enumerate(track):
                off, done, whole = along(q['names'][a]['c'], way)
                if off > near(q): return q['t'], f'"{a}" is {off:.3f} m off its path'
                if i == 0 and done > near(q): return q['t'], f'"{a}" starts {done:.3f} m along its path, not at its start'
                if done < most - near(q): return q['t'], f'"{a}" goes back along its path'
                most = max(most, done)
            if whole - most > near(q): return q['t'], f'"{a}" stops {whole - most:.3f} m before the end of its path'
    if k == 'continuous':
        mid = lambda v: sorted(v)[len(v) // 2] if v else 0
        for n in N:
            Q = [q for q in S if seen(q, n)]
            # a thing that vanishes and comes back elsewhere jumps too; a new shot or scene may place it anew
            D = [None if p['scene'] != q['scene'] or any(p['t'] < c <= q['t'] + 1e-3 for c in cuts) or (q['t'] - p['t'] > 1.6 / FPS and any(p['t'] < o['t'] < q['t'] and n not in o['names'] for o in S)) else math.dist(p['names'][n]['c'], q['names'][n]['c']) for p, q in zip(Q, Q[1:])]
            for i, d in enumerate(D):
                if d is None: continue
                if 'max_step' in r: ok = d <= r['max_step']
                else:   # fast is fine; a jump stands out from the frames before and after it
                    lo, hi = i, i
                    while lo > 0 and i - lo < 5 and D[lo - 1] is not None: lo -= 1
                    while hi < len(D) - 1 and hi - i < 5 and D[hi + 1] is not None: hi += 1
                    ok = d <= 0.5 * (size(Q[i]['names'][n]) or 0.1) or d <= 5 * max(mid(D[lo:i]), mid(D[i + 1:hi + 1]))
                if not ok: return Q[i + 1]['t'], f'"{n}" jumps {d:.3f} m in one frame'

def turned_back(q, v):
    """a world direction, seen from a thing that is turned by q"""
    x, y, z, w = -q[0], -q[1], -q[2], q[3]; t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]
    return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]

def check_rules(P):
    D = plan_of(P); bad = [f'RULE {w}: {e}' for w, R in [('film', D.get('rules') or []), *((f'beat {i}', b.get('rules') or []) for i, b in enumerate(D.get('beats', []), 1))] for r in R if (e := rule_problem(r))]
    if bad or not (R := rule_windows(P)): return bad
    T = P / 'data/scene_telemetry.json'; T = json.loads(T.read_text()) if T.exists() else {}
    if T.get('film') != film_key(P) or T.get('plan') != plan_key(P): return ['RULES: the film or the rules changed since the last look: run film.py look']
    for w, r, a, z in R:
        if a is None: bad.append(f'RULE {w}: {json.dumps(r)}: its words are not said there'); continue
        if z < a: bad.append(f'RULE {w}: {json.dumps(r)}: ends before it starts'); continue
        if e := rule_fail(r, [q for q in T.get('rules', []) if frame_at(a) - 0.001 <= q['t'] <= frame_at(z) + 0.001], T.get('cuts', [])): bad.append(f'RULE {w}: {rule_kind(r)} at {e[0]:.1f}s: {e[1]}')
    return bad

def resets_of(b):
    """a beat's "reset": [[name, why it may jump at the cut into this beat], ...]"""
    return [x[0] for x in b.get('reset') or [] if isinstance(x, list) and len(x) == 2] if isinstance(b, dict) else []

def in_frame(cam, c):
    x, y, _, w = (sum(cam[i + 4 * j] * v for j, v in enumerate((*c, 1))) for i in range(4)); return w > 0 and abs(x) < w and abs(y) < w

def jump(x, y, dt, speed, pace, same):
    """how y differs from x, which was last seen dt seconds before, or None. speed: m/s it moved at when last seen, pace: at now; same: one scene, else only the place in its own thing counts"""
    wide = size(y); free = (AT_REST if y.get('person') else LOOSE) * wide + 3 * (speed * dt + pace / FPS); c, q, s, z = ('c', 'q', 1, 1) if same else ('rel', 'relq', y['scale'], x['scale'])
    if c in x and c in y:
        far, turn = math.dist(x[c], y[c]) * s, math.hypot(*turned(x[q], y[q]))
        if far > free: return f'jumps {far:.3f} m'
        if turn * wide / 2 > free: return f'jumps {math.degrees(turn):.0f} degrees'
    if (grown := 2 * max(abs(i / z - j / s) * s for i, j in zip(x['half'], y['half']))) > free: return f'changes size by {grown:.3f} m'
    if max((abs(i - j) for i, j in zip(x.get('tint', []), y.get('tint', []))), default=0) > CHANGED: return 'changes colour'

def continuity_fails(S, cuts, declared=lambda n, t: False):
    """-> [(cut, name, why)]: what a viewer saw before a cut and finds elsewhere, gone, back or changed after it. S: telemetry.py's shot samples"""
    shots = {}; bad = []; last = {}; ends = []   # last: name -> (how it was when its shot ended, second, speed, scene)
    for q in S: shots.setdefault(sum(first_frame(c) <= round(q['t'] * FPS) for c in cuts), []).append(q)
    pace = lambda p, q, n: math.dist(x['c'], y['c']) / (q['t'] - p['t']) + math.hypot(*turned(x['q'], y['q'])) * size(y) / 2 / (q['t'] - p['t']) if q['t'] > p['t'] and (x := p['names'].get(n, {})).get('c') and (y := q['names'].get(n, {})).get('c') else 0
    for _, Q in sorted(shots.items()):
        q = Q[0]; t = q['t']
        for n, x in q['names'].items():
            was, before, speed, scene = last.get(n, (None, 0, 0, None)); same = scene == q['scene']; why = None
            if x['visible'] and was is None:   # new to the viewer: fine in a new view, not where a shot has shown its place empty
                if x['seen'] and any(e['scene'] == q['scene'] and n in e['names'] and not e['names'][n]['visible'] and in_frame(e['cam'], x['c']) for e in ends): why = 'is suddenly there, and was not seen arriving'
            elif x['visible'] and not was['visible']: why = 'is back, and was not seen arriving' if x['seen'] else None
            elif x['visible'] and (x['seen'] or same and in_frame(q['cam'], was['c'])): why = jump(was, x, t - before, speed, pace(q, Q[min(1, len(Q) - 1)], n), same)
            elif not x['visible'] and was and was['visible'] and same and in_frame(q['cam'], was['c']): why = 'is gone, and was not seen leaving'
            if why and not declared(n, t): bad.append((t, n, why))
            if why or was and declared(n, t): last[n] = (x if x.get('c') else dict(x, visible=False), t, 0, q['scene'])
        e = Q[-1]
        for n, x in e['names'].items():
            if any(p['names'].get(n, {}).get('seen') for p in Q): last[n] = (x if x.get('c') else dict(x, visible=False), e['t'], pace(Q[-2], e, n) if len(Q) > 1 else 0, e['scene'])
        ends.append(e)
    return bad

def check_continuity(P):
    """always on: across every cut a thing keeps its place, turn, size, colour and visibility, unless that beat's "reset" names it"""
    T = P / 'data/scene_telemetry.json'; T = json.loads(T.read_text()) if T.exists() else {}
    if T.get('film') != film_key(P) or not (cuts := T.get('cuts')): return []   # stale or missing telemetry is reported by the other checks
    if not T.get('shots'): return ['CONTINUITY: nothing was measured across the cuts: run film.py look']
    B = plan_of(P).get('beats', []); spans = beat_spans(P, B) if B else []
    # a cut lands a moment before the words of its beat
    beat = lambda t: max((i for i, s in enumerate(spans) if s[0] is not None and s[0] <= t + 0.4), default=None)
    def declared(n, t): return (i := beat(t)) is not None and any(n == r or n.startswith(r + '.') for r in resets_of(B[i]))
    by = {}
    for t, n, why in continuity_fails(T['shots'], cuts, declared): by.setdefault((t, n.split('.')[0]), []).append((n, why))
    return [f'CONTINUITY {f"beat {i + 1} " if (i := beat(t)) is not None else ""}at {t:.1f}s: "{L[0][0]}" {L[0][1]} at the cut' + (f' (and {", ".join(n for n, _ in L[1:7])}{" ..." if len(L) > 7 else ""})' if L[1:] else '') + f': show it happen, or give the beat "reset": [["{who}", "why it may jump"]]' for (t, who), L in by.items()]

def check_foley(P):
    """a foley_sync_anchor whose "t" is a word of the line, or a probe event, resolved on the spoken film: is it there, and does its sound land on the word?"""
    D = plan_of(P); B = D.get('beats', []); A = [f for b in B if isinstance(f := b.get('foley_sync_anchor'), dict) and f.get('event') and isinstance(f.get('t'), str)]
    if not A: return []
    T, C = P / 'data/scene_telemetry.json', P / 'data/cues.json'; T = json.loads(T.read_text()) if T.exists() else {}
    if T.get('film') != film_key(P) or not C.exists(): return ['foley_sync_anchor: no fresh telemetry: run film.py look']
    cues = json.loads(C.read_text())['cues']; bad = []; W = json.loads((P / 'data/words.json').read_text())
    for i, (b, (a, z)) in enumerate(zip(B, beat_spans(P, B)), 1):
        f = b.get('foley_sync_anchor')
        if f not in A or a is None: continue
        kinds = set(FOLEY.get(f['event'], ())); hit = lambda s, e: not kinds or any(s - 0.15 <= c['t'] <= e + 0.15 and kinds & set(str(c['type']).split('-')) for c in cues)
        if (at := spoken_at(f['t'], W, a, z)): s, e = at
        else:
            s = e = next((v['t'] for q in T['samples'] for x in q['things'] for v in (x.get('probe') or {}).get('events', []) if v['name'] == f['t'] and a - 0.1 <= v['t'] <= z + 0.1), None)
            if s is None: bad.append(f'FOLEY beat {i}: "{f["t"]}" is not said and no probe reports it in {a:.1f}-{z:.1f}s'); continue
        if not hit(s, e): bad.append(f'FOLEY beat {i}: no "{f["event"]}" sound at "{f["t"]}" ({s:.1f}s)')
    return bad

def organic_windows(P):
    """the spoken windows of director_plan.json's organic beats that promise three layers of depth"""
    plan = P / 'director_plan.json'
    if not plan.exists(): return []
    B = [b for b in json.loads(plan.read_text()).get('beats', []) if b.get('shot_kind') == 'organic' and b.get('three_layer_depth')]
    return [(a, z) for _, a, z in windows(B, json.loads((P / 'data/words.json').read_text()), json.loads((P / 'data/lines.json').read_text())['lines']) if a is not None]

def check_probes(P, F):
    declared = F.get('probe_checks', []); T = P / 'data/scene_telemetry.json'
    T = json.loads(T.read_text()) if T.exists() else {}
    if not T or T.get('film') != film_key(P): return ['probe_checks: no fresh telemetry: run film.py look'] if declared else []
    at = None
    if F.get('causality_dag'):
        g = [s for s in F['causality_dag'] if s.get('zone') == 'gullet']
        if g: at = windows(g[:1], json.loads((P / 'data/words.json').read_text()), json.loads((P / 'data/lines.json').read_text())['lines'])[0][1]
    cues = P / 'data/cues.json'
    return probe_fails(T['samples'], at, declared, T.get('cuts', []), json.loads(cues.read_text())['cues'] if cues.exists() else [], organic_windows(P))

def check(P):
    """-> (fails, warnings)"""
    bad, warn = check_chain(P)
    return bad + check_probes(P, json.loads((P / 'film.json').read_text())) + check_rules(P) + check_continuity(P) + check_foley(P), warn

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

def rule_test():
    """a passing and a failing case for each rule"""
    def spin(ang, axis=(0, 0, 1)): return [*(math.sin(ang / 2) * i for i in axis), math.cos(ang / 2)]
    def film(t1, frames=31, cuts=(), scene=0, gap=0.0, share=1.0, **things):   # things: name -> f(second) -> (centre, quaternion, half sizes[, visible])
        S = []
        for i in range(frames):
            t = i / FPS; N = {}
            for n, f in things.items():
                c, q, h, *v = f(t); N[n] = dict(visible=v[0] if v else True, c=list(c), q=list(q), half=list(h), box=[[a - b for a, b in zip(c, h)], [a + b for a, b in zip(c, h)]])
            g = gap(t) if callable(gap) else gap; S.append(dict(t=round(t, 3), scene=0, names=N, pairs={f'{a}|{b}': dict(gaps=g, inside=share) for a in N for b in N if a != b}))
        e = rule_fail(t1, S, cuts); return e[1] if e else ''
    still, S1 = spin(0), (.1, .1, .1); at = lambda *c: lambda t: (c, still, S1); ab = dict(a=at(0, 0, 0), b=at(.2, 0, 0))
    inside = dict(inside=['a', 'b']); assert film(inside, **ab) == '' and 'not inside' in film(inside, share=.4, **ab)
    cut = dict(inside, behind='+z'); big = lambda t: ((0, 0, 0), still, (.5, .5, .1)); assert film(cut, a=at(0, 0, 0), b=big) == '' and 'cut face' in film(cut, a=at(0, 0, .05), b=big) and film(dict(inside, behind='-z'), a=at(0, 0, .05), b=big) == ''
    touch = dict(touches=['a', 'b']); assert film(touch, gap=.007, **ab) == '' and 'touching is under' in film(touch, gap=.02, **ab) and film(dict(touch, within=.03), gap=.02, **ab) == ''
    def deep(d): S = [dict(t=0, scene=0, names={n: dict(visible=True, c=[0, 0, 0], q=still, half=S1, box=[[0] * 3] * 2) for n in 'ab'}, pairs={'a|b': dict(depth=d)})]; e = rule_fail(dict(clear=['a', 'b']), S, ()); return e[1] if e else ''
    assert deep(.004) == '' and 'into each other' in deep(.03)
    tries = dict(tries=['a', 'turn'], blocked_by='b'); wall = lambda t: ((.2, 0, 0), still, S1); rock = lambda f: lambda t: ((0, 0, 0), spin(f(t)), S1)
    assert film(tries, a=rock(lambda t: min(t, .2)), b=wall) == '' and film(tries, a=rock(lambda t: max(0, .2 - abs(t - .3))), b=wall) == '', 'it stops, or springs back'
    assert 'never tries' in film(tries, **ab) and 'still going' in film(tries, a=rock(lambda t: t), b=wall) and 'does not touch' in film(tries, gap=.1, a=rock(lambda t: min(t, .2)), b=wall)
    push_ = dict(tries, tries=['a', 'move']); assert film(push_, a=lambda t: ((min(t, .2), 0, 0), still, S1), b=wall) == '' and 'never tries' in film(push_, **ab)
    assert rule_problem(dict(tries=['a', 'turn'])) and rule_problem(dict(tries=['a', 'fly'], blocked_by='b')) and not rule_problem(tries) and names_of(tries) == ['a', 'b']
    apart = dict(apart=['a', 'b', .1]); assert film(apart, gap=.11, **ab) == '' and 'at least' in film(apart, gap=.09, **ab)
    go = lambda x0, v: lambda t: ((x0 + v * t, 0, 0), still, S1); push = dict(moves_only_with=['a', 'b'])
    assert film(push, a=go(0, .5), b=go(.2, .5)) == '' and 'stands still' in film(push, a=go(0, .5), b=go(.2, 0)) and 'away' in film(push, gap=.1, a=go(0, .5), b=go(.2, .5)) and 'other way' in film(push, a=go(0, .5), b=go(.2, -.5)) and 'never moves' in film(push, **ab)
    wheel = lambda r, w, x=0: lambda t: ((x, 0, 0), spin(w * t), (r, r, .05)); gears = lambda wb, r=dict(meshes=['a', 'b']), **k: film(r, a=wheel(.1, 4), b=wheel(.2, wb, .3), **k)
    assert gears(-2) == '' and 'same way' in gears(2) and 'times as fast' in gears(-4) and 'stands still' in gears(0) and 'apart' in gears(-2, gap=.1) and 'neither' in film(dict(meshes=['a', 'b']), **ab)
    assert gears(-2, dict(meshes=['a', 'b'], teeth=[10, 20])) == '' and 'teeth' in gears(-2, dict(meshes=['a', 'b'], teeth=[10, 25])) and gears(2, dict(meshes=['a', 'b'], same_way=True), gap=.3) == ''
    tip = lambda t: ((0, 0, 0), spin(4 * t, (1, 0, 0)), (.05, .1, .1)); assert film(dict(meshes=['a', 'b']), a=tip, b=lambda t: ((0, .3, 0), spin(-2 * t, (1, 0, 0)), (.05, .2, .2))) == '', 'any axis'
    way = dict(follows=['a', ['m', 's']]); stops = dict(m=at(0, 0, 0), s=at(1, 0, 0)); assert film(way, a=go(0, 1), **stops) == '' and 'before' in film(way, a=go(1, -1), **stops) and 'never reaches "s"' in film(way, a=go(0, .5), **stops)
    line = dict(follows=['a', [[0, 0, 0], [1, 0, 0]]]); assert film(line, a=go(0, 1)) == '' and 'off its path' in film(line, a=at(0, .2, 0)) and 'before the end' in film(line, a=go(0, .5)) and 'not at its start' in film(line, a=go(.5, .5))
    jump = lambda t: ((0 if t < .5 else 1, 0, 0), still, S1); one = dict(continuous=['a'])
    assert film(one, a=go(0, 9)) == '' and 'jumps' in film(one, a=jump) and film(one, cuts=[.5], a=jump) == '' and film(one, a=lambda t: ((max(0, t - .5) * 9, 0, 0), still, S1)) == '', 'a fast start is no jump'
    assert 'jumps' in film(one, a=lambda t: (*jump(t), not .4 < t < .6)) and 'jumps' in film(dict(one, max_step=.01), a=go(0, 1))
    flat = dict(level=['a', 'b'], face='+y'); high = lambda y: dict(a=at(0, y, 0), b=at(.5, .1, 0))   # a's top is at y + 0.1
    assert film(flat, **high(0)) == '' and 'above' in film(flat, **high(.05)) and 'below' in film(flat, **high(-.05)) and film(dict(flat, within=.06), **high(.05)) == '' and film(dict(flat, to_face='+y'), **high(.1)) == '' and film(dict(level=['a', 'b'], face='x'), a=at(0, 0, 0), b=at(0, 1, 0)) == ''
    stay = dict(still=['a']); assert film(stay, **ab) == '' and 'moves' in film(stay, a=go(0, .1)) and 'moves' in film(stay, a=lambda t: ((0, 0, 0), spin(t), S1)) and 'moves' in film(stay, a=lambda t: ((0, 0, 0), still, (.1, .1 + .1 * t, .1))) and film(dict(stay, within=.2), a=go(0, .1)) == '' and film(stay, cuts=[.5], a=jump) == '' and 'one moment' in film(stay, frames=1, **ab)
    def turns(want, f, **k):   # f(second) -> share, brightness, how solid[, in frame]
        S = [dict(t=i / 10, scene=0, pairs={}, names=dict(a=dict(visible=True, look=dict(share=v[0], rgb=[v[1]] * 3, solid=v[2], in_frame=v[3:] != (0,))))) for i in range(11) for v in [f(i / 10)]]; e = rule_fail(dict(becomes=['a', want], **k), S, []); return e[1] if e else ''
    dim, lit, same = (lambda t: (5, .6 - .3 * t, .4)), (lambda t: (5, .1 + .5 * t, .4)), (lambda t: (5, .5, .4)); pops = lambda t: (0 if t < .5 else 3, .5, .4)
    assert turns('darker', dim) == turns('brighter', lit) == turns('visible', pops) == turns('fainter', lambda t: (5, .5, .4 - .3 * t)) == turns('solider', lambda t: (5, .5, .1 + .3 * t)) == turns('hidden', lambda t: pops(1 - t)) == turns('#404040', dim) == ''
    assert all('does not become' in turns(w, same) for w in ('darker', 'brighter', 'fainter', 'solider', 'hidden', '#404040')) and 'does not become' in turns('darker', lit) and 'from the start' in turns('visible', same)
    assert turns('visible', pops, at=.5) == '' and 'already visible' in turns('visible', pops, at=.9) and 'never in the frame' in turns('hidden', lambda t: (0, 0, 0, 0)) and 'cannot be told' in turns('darker', lambda t: (0, 0, 0))
    assert 'nothing named' in film(dict(continuous=['z']), **ab) and 'never visible' in film(one, a=lambda t: (*jump(t), False))
    half = lambda v: lambda t: None if t < .5 else v; never = lambda t: None; turn = dict(a=wheel(.1, 4), b=wheel(.2, -2, .3)); moving = dict(a=go(0, .5), b=go(.2, .5))   # a sample without the measurement is skipped
    for r, things, good, wrong in ((touch, ab, .007, .02), (apart, ab, .11, .09), (push, moving, .001, .1), (dict(meshes=['a', 'b']), turn, .001, .1)): assert film(r, gap=half(good), **things) == '' and film(r, gap=half(wrong), **things) and 'never measured' in film(r, gap=never, **things), r
    assert 'walls' in film(inside, share=None, **ab)
    spot = lambda x: dict(visible=True, c=[x, 0, 0], q=still, half=S1); faded = dict(visible=False)
    assert rule_fail(way, [dict(t=t, scene=0, pairs={}, names=dict(a=spot(x), m=spot(0), s=s)) for t, x, s in ((0, 0, faded), (.033, .5, faded), (.067, 1, spot(1)))], []) is None
    for r in (inside, cut, touch, dict(touch, at='go'), apart, push, way, line, one, flat, dict(flat, to_face='-y', at='go'), stay, dict(becomes=['a', 'darker'], at='go'), dict(becomes=['a', '#102030']), dict(meshes=['a', 'b'], teeth=[9, 9])): assert rule_problem(r) is None, r
    for r in ({}, 'x', dict(inside=['a']), dict(touches=['a', 'a']), dict(apart=['a', 'b']), dict(follows=['a', 'b']), dict(follows=['a', ['b']]), dict(continuous=[]), dict(level=['a', 'b']), dict(flat, to_face='x'), dict(flat, face='top'), dict(still=[]), dict(stay, at=1), dict(becomes=['a']), dict(becomes=['a', 'sad']), dict(touch, near=1), dict(cut, behind='z'), dict(meshes=['a', 'b'], teeth=[1]), dict(touch, at=[])): assert rule_problem(r), r
    with tempfile.TemporaryDirectory() as d:
        P = Path(d); (P / 'data').mkdir(); save = lambda n, x: (P / n).write_text(json.dumps(x)); save('film.json', {})
        save('data/lines.json', dict(duration=4, lines=[dict(start=0, end=1.5), dict(start=2, end=3.5)])); save('data/words.json', [dict(w=w, line=l, s=s, e=s + .4) for w, l, s in (('go', 0, 0), ('now', 0, .5), ('go', 1, 2), ('now', 1, 2.5))])
        plan = lambda *r: save('director_plan.json', dict(rules=[one], beats=[dict(say='go now'), dict(say='go now', rules=list(r))]))
        plan(dict(touch, at='now'), dict(touch, **{'from': 'now'}), dict(touch, at='never')); assert [x[2:] for x in rule_windows(P)] == [(0, 3.967), (2.5, 2.5), (2.5, 3.5), (None, None)]
        plan(touch); assert 'run film.py look' in check_rules(P)[0]
        N = {n: dict(visible=True, c=[0, 0, 0], q=still, half=S1) for n in 'ab'}; S = [dict(t=round(i / FPS, 3), scene=0, names=N, pairs={'a|b': dict(gaps=.5)}) for i in range(119)]
        save('data/scene_telemetry.json', dict(film=film_key(P), plan=plan_key(P), cuts=[], rules=S)); assert len(e := check_rules(P)) == 1 and e[0].startswith('RULE beat 2: touches at 2.0s'), e
        plan(dict(touch, at='now')); assert 'run film.py look' in check_rules(P)[0]
        plan(dict(becomes=['a', 'darker'], at='now')); assert rule_windows(P)[1][1:] == (dict(becomes=['a', 'darker'], at=2.5), 2, 3.5)
        def rest(v, **f):
            save('director_plan.json', dict(beats=[dict(say='go now', still=True, parts=['a']), dict(say='go now', **f)])); far = [dict(q, names=dict(a=dict(N['a'], c=[v * q['t'], 0, 0]))) for q in S]
            save('data/scene_telemetry.json', dict(film=film_key(P), plan=plan_key(P), cuts=[], rules=far, samples=[dict(t=2.2, things=[dict(name='x', probe=dict(events=[dict(name='splash', t=2.2)]))])])); return ' '.join(check_rules(P) + check_foley(P))
        assert rest(.01) == '' and 'RULE beat 1: still' in rest(.5)
        save('data/cues.json', dict(cues=[dict(t=2.6, type='clack'), dict(t=2.2, type='splash')])); f = lambda e, t: rest(0, foley_sync_anchor=dict(event=e, t=t))
        assert f('clack', 'now') == f('splash', 'splash') == '' and 'no "splash" sound' in f('splash', 'now') and 'not said' in f('clack', 'clack')

def continuity_test():
    still = [0, 0, 0, 1]; cam = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]   # sees x and y from -1 to 1
    def cut(before, after, scenes=(0, 0), names=('k', 'k'), **k):   # f(frame) -> x, or None: hidden; or a dict
        def thing(v): v = v if isinstance(v, dict) else dict(x=v); x = v.get('x'); at = 0.5 if x is None else x; return dict(dict(visible=x is not None, seen=x is not None and abs(at) < 1, c=[at, 0, 0], q=still, half=[.1] * 3, scale=1, rel=[at, 0, 0], relq=still), **{a: b for a, b in v.items() if a != 'x'})
        S = [dict(t=round(i / 30, 3), scene=scenes[i > 9], cam=cam, names={names[i > 9]: thing((after if i > 9 else before)(i))}) for i in range(20)]
        return ' '.join(w for _, _, w in continuity_fails(S, [.33], **k))
    at = lambda x: lambda i: x
    assert cut(at(0), at(0)) == '' and 'jumps 0.500 m' in cut(at(0), at(.5)) and cut(at(0), at(.5), declared=lambda n, t: n == 'k') == ''
    assert 'suddenly there' in cut(at(None), at(.5)) and 'is gone' in cut(at(.5), at(None)) and 'is back' in cut(lambda i: 0 if i < 5 else None, at(0))
    assert cut(lambda i: i * .05, lambda i: i * .05) == '', 'a move that runs on over the cut'
    assert 'colour' in cut(at(dict(x=0, tint=[1, 1, 1])), at(dict(x=0, tint=[1, .2, .2]))) and 'size' in cut(at(0), at(dict(x=0, half=[.2] * 3))) and 'degrees' in cut(at(0), at(dict(x=0, q=[0, 0, 1, 0])))
    assert 'jumps' in cut(at(0), at(.5), scenes=(0, 1)) and cut(at(dict(x=0, rel=[0, 0, 0])), at(dict(x=.5, rel=[0, 0, 0])), scenes=(0, 1)) == '', 'a new scene may place the thing anew, not its parts'
    S = [dict(t=t, scene=n, cam=cam, names={'k': dict(visible=True, seen=True, c=[x, 0, 0], rel=[x, 0, 0], q=still, relq=still, half=[.1] * 3, scale=1)} if n != 1 else {}) for t, n, x in ((33.133, 0, 0), (33.167, 1, 0), (33.2, 1, 0), (33.233, 2, .5))]; assert len(continuity_fails(S, [33.15, 33.201])) == 1, 'a cut a hair after a frame'
    assert cut(at(0), at(.5), names=('k', 'm')) == '', 'a thing new to the film'

def self_test():
    rule_test(); continuity_test()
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
    assert one(dict(magnet_frac_of_abdomen=.04)) == '' and all('XRAY_SCALE' in one(dict(magnet_frac_of_abdomen=v)) for v in (.02, .06))
    inside = lambda **k: dict(travellers=[dict(dict(name='a', u=.5, loop=1, contact_dist=0, limit=1, radial=.5, in_front_of_cut=False), **k)])
    assert one(inside()) == '' and all('LUMEN_ENCLOSURE' in one(inside(**k)) for k in (dict(radial=.95), dict(in_front_of_cut=True))) and one(dict(inside(radial=.95), clamped=True)) == ''
    def moved(x, probe, **k):   # one bead 2 cm wide, one frame apart
        return ' '.join(probe_fails([dict(t=i / 30, things=[dict(name='a', aabb=[[v, 0, 0], [v + .02, .02, .02]]), dict(name='x', probe=probe)]) for i, v in enumerate((0, x))], **k))
    beads = dict(beads=[dict(name='a', pos=[0, 0, 0], path_u=0)])
    assert moved(.05, beads) == '' and 'NO_TELEPORT_JUMP' in moved(.2, beads) and moved(.2, beads, cuts=[.033]) == ''
    tool = dict(bead='a', tip_to_bead_m=.01, grip=1.0, opening=True)
    assert moved(.01, tool) == '' and all('SURGERY_EXTRACTION_CONTACT' in moved(.01, dict(tool, **k)) for k in (dict(grip=.5), dict(tip_to_bead_m=.013), dict(opening=False)))
    assert moved(0, dict(tool, grip=0)) == ''
    ev = dict(events=[dict(name='splash', t=1.0), dict(name='tear', t=2.0)])
    assert one(ev, cues=[dict(t=1.05, type='splash'), dict(t=2.0, type='rip')]) == ''
    got = one(ev, cues=[dict(t=1.07, type='splash'), dict(t=2.0, type='grip')]); assert 'splash' in got and 'tear' in got
    deep = lambda z: dict(depth=dict(z_range=z, xy_span=1.0))
    assert one(deep(.2), organic=[(0, 9)]) == '' and 'TRUE_3D_DEPTH' in one(deep(.1), organic=[(0, 9)]) and one(deep(.1)) == ''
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
