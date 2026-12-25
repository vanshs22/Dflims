#!/usr/bin/env python3
"""Used by film.py: write() makes camera_log.json and data/scene_telemetry.json, contact() the beat sheet, triplets() the start/middle/end sheet.
Usage: telemetry.py --self-test"""
import json, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from causality_check import FPS, film_key, first_frame, frame_at, names_of, plan_key, rule_kind, rule_windows, windows

def times(P, F):
    """30 moments spread over the film, and 3 inside each causality stage's spoken window (12 when it is a swallow or a clamp)"""
    L = json.loads((P / 'data/lines.json').read_text()); dur = L['duration']; T = [(i + .5) * dur / 30 for i in range(30)]
    if F.get('causality_dag'):
        for s, a, b in windows(F['causality_dag'], json.loads((P / 'data/words.json').read_text()), L['lines']):
            if a is None: continue
            close = re.search('swallow|mouth|clamp|snap|crush|pinch', f"{s.get('id')} {s.get('zone')}", re.I)
            T += [a + (b - a) * k for k in ([(i + .5) / 12 for i in range(12)] if close else (.1, .5, .9))]
    return sorted({round(min(t, dur - 1 / 30), 3) for t in T})

def dense(events, duration, around=0.5):
    """every frame (30 fps) within `around` seconds of an event"""
    return sorted({round(k / 30, 3) for e in events for k in range(round((e - around) * 30), round((e + around) * 30) + 1) if 0 <= k / 30 <= duration - 1 / 30})

def events_of(samples):
    """-> [(name, t)] from every probe, in time order"""
    return sorted({(e['name'], e['t']) for q in samples for x in q['things'] for e in (x.get('probe') or {}).get('events', [])}, key=lambda e: e[1])

def rule_jobs(R):
    """what the page must measure for the plan's rules, and at which frames"""
    J = []
    for _, r, a, z in R:
        if a is None: continue
        n, k = names_of(r), rule_kind(r)
        J.append(dict([('from', frame_at(a)), ('to', frame_at(z))], names=n, gaps=[n[:2]] if k in ('touches', 'apart', 'moves_only_with', 'meshes', 'tries') else [], depth=[n[:2]] if k == 'clear' else [], inside=[n[:2]] if k == 'inside' else [], looks=n if k == 'becomes' else []))
    return J, sorted({round(k / FPS, 3) for j in J for k in range(round(j['from'] * FPS), round(j['to'] * FPS) + 1)})

def rule_samples(P, ask):
    J, T = rule_jobs(rule_windows(P)); out = []
    for i in range(0, len(T), 150): out += ask(f'(window.__rules = {json.dumps(J)}, __film.telemetry({json.dumps(T[i:i + 150])}))')
    return out

def shot_times(cuts, duration):
    """for the check across cuts: the first two and last two frames of every shot, and four between"""
    n = round(duration * FPS); K = sorted({0, n, *(k for c in cuts if 0 < (k := first_frame(c)) < n)})
    return sorted({round(f / FPS, 3) for a, z in zip(K, K[1:]) for f in (a, min(a + 1, z - 1), *(a + (z - 1 - a) * i // 5 for i in range(1, 5)), max(a, z - 2), z - 1)})

def shot_samples(cuts, duration, ask):
    T = shot_times(cuts, duration); out = []
    for i in range(0, len(T), 40): out += ask(f'(window.__shots = true, __film.telemetry({json.dumps(T[i:i + 40])}))')
    return out

def write(P, F, run):
    def ask(js): return json.loads(run(['node', 'tools/capture.mjs', 'eval', js], P, QS='&res=0.1&aa=0'))
    (P / 'data/scene_telemetry.json').unlink(missing_ok=True)
    T = times(P, F); samples = ask(f'__film.telemetry({json.dumps(T)})')
    more = sorted(set(dense([t for _, t in events_of(samples)], json.loads((P / 'data/lines.json').read_text())['duration'])) - set(T))
    if more: samples = sorted(samples + ask(f'__film.telemetry({json.dumps(more)})'), key=lambda q: q['t'])
    run(['node', 'tools/capture.mjs', 'cues'], P, QS='&res=0.1&aa=0')   # data/cues.json, for FOLEY_VISUAL_SYNC
    cuts = ask('__film.cuts()'); (P / 'camera_log.json').write_text(json.dumps(dict(fps=30, frames=ask('__film.cameraLog(30)'))))
    (P / 'data/scene_telemetry.json').write_text(json.dumps(dict(film=film_key(P), samples=samples, cuts=cuts, shots=shot_samples(cuts, json.loads((P / 'data/lines.json').read_text())['duration'], ask) if cuts else [], plan=plan_key(P), rules=rule_samples(P, ask))))

def beat_times(lines, duration, want=16, most=18):
    """the middle of every spoken line; the longest lines get more until there are `want`; never more than `most`"""
    spans = [(a['start'], b['start'] if b else duration, a['text']) for a, b in zip(lines, [*lines[1:], None])]
    cuts = [1] * len(spans)
    while sum(cuts) < want: i = max(range(len(spans)), key=lambda i: (spans[i][1] - spans[i][0]) / cuts[i]); cuts[i] += 1
    T = [(round(a + (b - a) * (k + .5) / n, 2), text) for (a, b, text), n in zip(spans, cuts) for k in range(n)]
    return T if len(T) <= most else [T[round(i * (len(T) - 1) / (most - 1))] for i in range(most)]

def contact(P, run):
    from PIL import Image, ImageDraw, ImageFont
    L = json.loads((P / 'data/lines.json').read_text()); T = beat_times(L['lines'], L['duration']); d = P / 'review/contact'; shutil.rmtree(d, ignore_errors=True)
    run(['node', 'tools/capture.mjs', 'frames', 'review/contact', ','.join(str(t) for t, _ in T)], P, QS='&res=1&nocaps=1')
    cols, rows = 5, (len(T) + 4) // 5; clean = Image.new('RGB', (cols * 1080, rows * 1920))
    for i, (t, _) in enumerate(T): clean.paste(Image.open(d / f't{t:.2f}.jpg').resize((1080, 1920)), (i % cols * 1080, i // cols * 1920))
    clean.save(P / 'review/qa_contact_clean.png'); pen = ImageDraw.Draw(clean); font = ImageFont.load_default(44)
    for i, (t, text) in enumerate(T):
        x, y = i % cols * 1080, i // cols * 1920
        pen.text((x + 24, y + 24), f'{i + 1}  {t:.2f}s\n{text[:44]}\n{text[44:88]}', font=font, fill='white', stroke_width=4, stroke_fill='black')
    clean.save(P / 'review/qa_contact_labeled.png'); print(P / 'review/qa_contact_clean.png'); print(P / 'review/qa_contact_labeled.png')

def triplet_times(P):
    """-> [(start, middle, end)] per moving beat: director_plan.json's motion_triplet beats, else the probes' events, else the causality stages"""
    def j(f): return json.loads((P / f).read_text()) if (P / f).exists() else {}
    L = j('data/lines.json'); end = L['duration'] - 1 / 30; W = []
    for beats in ([b for b in j('director_plan.json').get('beats', []) if b.get('motion_triplet')], None, j('film.json').get('causality_dag') or []):
        if beats is None: W = [(t - 0.4, t + 0.4) for _, t in events_of(j('data/scene_telemetry.json').get('samples', []))]
        elif beats: W = [(a + 0.05, b - 0.05) for _, a, b in windows(beats, j('data/words.json'), L['lines']) if a is not None]
        if W: break
    return [tuple(round(min(max(t, 0), end), 2) for t in (a, (a + b) / 2, b)) for a, b in W]

def triplets(P, run):
    from PIL import Image, ImageDraw
    R = triplet_times(P); out = P / 'review/qa_triplets.png'; d = P / 'review/triplets'; shutil.rmtree(d, ignore_errors=True); out.unlink(missing_ok=True)
    if not R: print('no moving beats: no qa_triplets.png'); return
    run(['node', 'tools/capture.mjs', 'frames', 'review/triplets', ','.join(map(str, sorted({t for r in R for t in r})))], P, QS='&res=0.5&nocaps=1')
    S = Image.new('RGB', (3 * 360 + 12, len(R) * 652 - 12), 'white')
    for i, row in enumerate(R):
        for k, t in enumerate(row):
            im = Image.open(d / f't{t:.2f}.jpg').resize((360, 640)); ImageDraw.Draw(im).text((8, 8), f'{i + 1}{"abc"[k]}', fill='white', stroke_width=3, stroke_fill='black', font_size=28); S.paste(im, (k * 366, i * 652))
    S.save(out); print(out)

def shape_test(three):
    """in node: the surface measurements behind the rules"""
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / 't.mjs').write_text((Path(__file__).resolve().parent.parent / 'overlay/telemetry.js').read_text().replace("from 'three'", f"from '{three.as_uri()}'"))
        js = """import assert from 'node:assert'; import * as THREE from 'THREE_URL'; import { shapeOf, ownOf, ownBox, gapOf, depthOf, enclosureOf, pointShape } from './t.mjs';
          const M = new THREE.MeshBasicMaterial(), put = (g, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(g, M); m.position.set(x, y, z); return m; }, near = (a, b, e = 0.004) => assert(Math.abs(a - b) < e, `${a} is not ${b}`);
          const ball = (r, ...p) => shapeOf(put(new THREE.SphereGeometry(r, 32, 24), ...p)), box = (w, h, l, ...p) => shapeOf(put(new THREE.BoxGeometry(w, h, l), ...p));
          near(gapOf(ball(.1), ball(.1, .3)), .1); near(gapOf(box(1, 1, 1), ball(.1, .8, .2, .1)), .2); near(gapOf(box(1, .1, .1), box(.1, 1, .1)), 0, .004); near(gapOf(pointShape(new THREE.Vector3(0, .7, 0)), box(1, 1, 1)), .2);
          near(depthOf(ball(.1), ball(.1, .3)), 0); near(depthOf(box(1, 1, 1), box(.2, .2, .2, .6)), 0); near(depthOf(box(1, .06, .06), box(.1, 1, .1)), .035, .02); near(depthOf(box(1, 1, 1), box(.2, 1, .2, 0, .9)), .1, .02);
          const pipe = (len) => shapeOf(put(new THREE.CylinderGeometry(.2, .2, 2, 48, 1, true, 0, len)));   // starts at +z, runs to +x
          assert(enclosureOf(ball(.1), pipe(Math.PI * 2)) >= .5 && enclosureOf(ball(.1, .3), pipe(Math.PI * 2)) < .5 && enclosureOf(ball(.1, .17), pipe(Math.PI * 2)) < .5, 'whole pipe'); near(depthOf(ball(.1), pipe(Math.PI * 2)), 0);
          assert(enclosureOf(ball(.05, .08), pipe(Math.PI)) >= .5 && enclosureOf(ball(.05, -.08), pipe(Math.PI)) < .5, 'cut pipe');
          const thing = new THREE.Group(), spin = new THREE.Group(); thing.add(spin); spin.add(put(new THREE.BoxGeometry(.4, .4, .1))); spin.rotation.z = .5; thing.position.x = 2; const s = shapeOf(thing); near(s.half.x, .2); near(s.centre.x, 2); near(s.q.z, Math.sin(.25));
          const cut = put(new THREE.SphereGeometry(.2, 32, 24)); cut.material = new THREE.MeshBasicMaterial({ clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)] }); assert(shapeOf(cut).box.max.z < .02, 'the cut half is gone');
          const barrel = new THREE.Group(), key = new THREE.Group(), pin = put(new THREE.BoxGeometry(.1, 3, .1)); barrel.name = 'barrel'; key.name = 'key'; pin.userData.part = 'pin'; barrel.add(put(new THREE.BoxGeometry(.4, .4, .4)), key, pin); key.add(put(new THREE.BoxGeometry(.2, .2, .2), 2));
          const own = shapeOf(barrel, ownOf(barrel)); near(own.centre.x, 0); near(own.half.x, .2); near(own.half.y, .2); near(ownBox(barrel).max.x, .2); near(ownBox(barrel).max.y, .2); near(ownBox(key).max.x, 2.1); near(shapeOf(barrel).box.max.x, 2.1); assert(barrel.children.length === 3 && key.children.length === 1);
          const node = new THREE.Group(); node.add(pin); near(ownBox(node).max.y, 1.5);   // nothing but named things: all of them"""
        subprocess.run(['node', '--input-type=module', '-e', js.replace('THREE_URL', three.as_uri())], cwd=d, check=True)

def self_test():
    from film import STUDIO
    if STUDIO and (three := next(STUDIO.glob('projects/*/vendor/three.module.js'), None)): shape_test(three)
    else: print('no engine: the surface measurements were not tested')
    J, T = rule_jobs([('beat 1', dict(meshes=['g.a', 'g.b']), 1.0, 1.1), ('beat 1', dict(inside=['a', 'b']), 1.0, 1.0), ('beat 2', dict(continuous=['a']), None, None), ('beat 2', dict(becomes=['a', 'darker'], at=1.0), 1.0, 1.1)])
    assert J[0]['names'] == ['g.a', 'g.b'] and J[0]['gaps'] == [['g.a', 'g.b']] and J[1]['inside'] == [['a', 'b']] and J[2]['looks'] == ['a'] and J[0]['looks'] == [] and len(J) == 3 and T == [1.0, 1.033, 1.067, 1.1]
    for t in (1.01, 1.016, 1.018, 1.025):
        J, T = rule_jobs([('beat 1', dict(level=['a', 'b'], face='y', at='go'), t, t)]); assert len(T) == 1 and J[0]['from'] == J[0]['to'] == T[0], 'a word between two frames is measured at the nearest'
    assert rule_jobs([('b', dict(clear=['a', 'b']), 1.0, 1.0), ('b', dict(tries=['a', 'turn'], blocked_by='b'), 1.0, 1.0)])[0][0]['depth'] == [['a', 'b']] and rule_jobs([('b', dict(tries=['a', 'turn'], blocked_by='b'), 1.0, 1.0)])[0][0]['gaps'] == [['a', 'b']]
    assert shot_times([1.01], 2)[-2:] == [1.933, 1.967] and {0, .033, 1.0, 1.033, 1.067} <= set(shot_times([1.01], 2))
    assert dense([1.0], 9)[0] == 0.5 and len(dense([1.0], 9)) == 31 and dense([0.0], 1)[0] == 0
    with tempfile.TemporaryDirectory() as d:
        P = Path(d); (P / 'data').mkdir()
        (P / 'data/lines.json').write_text(json.dumps(dict(duration=4, lines=[dict(start=0, end=4)])))
        (P / 'data/words.json').write_text(json.dumps([dict(w='go', line=0, s=1, e=2)])); (P / 'film.json').write_text('{}')
        assert triplet_times(P) == []
        thing = dict(name='x', probe=dict(events=[dict(name='splash', t=2.0)]))
        (P / 'data/scene_telemetry.json').write_text(json.dumps(dict(samples=[dict(t=0, things=[thing])])))
        assert triplet_times(P) == [(1.6, 2.0, 2.4)]
        (P / 'director_plan.json').write_text(json.dumps(dict(beats=[dict(say='go', motion_triplet=dict(t_start='a'))])))
        assert triplet_times(P) == [(1.05, 2.5, 3.95)]
    print('self-test OK')

if __name__ == '__main__':
    if '--self-test' in sys.argv: self_test()
    else: sys.exit(__doc__)
