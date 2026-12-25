#!/usr/bin/env python3
"""Script-blind "analyze, then judge" gate. No outside service: two fresh agents answer two prompt files.
  vlm_audit.py prepare <project> [--video x.mp4]   -> review/vlm/strip.png, triplets.png, pass1.txt, pass2.txt
     agent 1 gets pass1.txt and those pictures only -> pass1.json; then agent 2 gets pass2.txt -> pass2.json
  vlm_audit.py score <project> [--video x.mp4]     hard fails; writes review/vlm/score.json; exit 1 on fail
  vlm_audit.py --self-test"""
import hashlib, json, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw

CAPTION, TOP, FRAMES = (0.58, 0.84), (0.10, 0.15), 14
RECALL_MIN, SAME_CAMERA_MAX, CRAFT_MIN = 0.85, 2, 8
FLAGS = dict(hole='CARTOON_HOLE', floating='FLOATING_OUTSIDE_ORGAN', washed_out='FLAT_WASHED_OUT')

PASS1 = """You have never heard of this video. Do not open any other file of this project; judge only the pictures.
Look at {strip}. The numbered frames are in time order, left to right, then top to bottom. {note}
{motion}In all pictures, look for: are objects inside hollow organs, or stuck on top of a cut edge? does a tool pull something out of tissue, or grab a loose thing?
is there true depth and believable anatomy, or toy shapes and flat empty voids? Report every such problem in "defects".
Write {out} as JSON, nothing else:
{{"video": "{key}",
 "frames": [{{"n": 1, "seen": "what is in the picture and what is happening", "setting": "place, object or part of something", "camera": "angle and distance in a few words", "camera_same_as_previous": false}}],
{rows} "setting_order": ["..."],
 "repeated_camera_angles": "which frames are taken from the same angle",
 "story": "what happens, step by step, as far as the pictures show it",
 "defects": [{{"frame": 1, "kind": "hole | floating | washed_out | cartoon | flat | detached | teleport | other", "what": "..."}}]}}
Kinds: hole = a hole or damage that looks like a flat drawn shape; floating = a thing that should be inside or attached to another thing sits outside it or in mid-air; washed_out = pale, hazy, no dark parts.
Be harsh. List every defect you see.
"""

MOTION = """Then look at {sheet}. Each row is one action at three moments, left to right: start (a), middle (b), end (c). For every row, write in "rows":
does each small object move continuously from a to c, or does it vanish, jump or teleport? does anything enter liquid, and does it splash?
A defect seen there has its cell as "frame", for example "2b".
"""
ROWS = ' "rows": [{"row": 1, "seen": "what happens from a to c", "motion": "continuous | teleports | nothing moves", "liquid": "none | enters with a splash | enters without a splash"}],\n'

PASS2 = """You are the judge. Read {pass1} (what a viewer who knows nothing saw) and compare it with the intended film below.
Judge only from what that viewer wrote: the numbered frames and, where there are "rows", one action each at start, middle and end. Put the defects from both into "defects"
(frame_idx is the frame number, or the cell such as "2b"); a row that teleports or enters liquid without a splash is a defect too. Answer every question true only when the viewer's words clearly show it.

Script:
{script}

Causality graph:
{dag}

Questions:
{questions}

Write {out} as JSON, nothing else:
{{"video": "{key}",
 "answers": {{"q1": false}},
 "flags": ["any of CARTOON_HOLE, FLOATING_OUTSIDE_ORGAN, FLAT_WASHED_OUT that the viewer's account supports"],
 "consecutive_identical_camera": 0,
 "craft": 0,
 "overall_score": 0,
 "defects": [{{"frame_idx": 1, "severity": "critical | major | minor", "category": "anatomy | causality | clipping | camera | lighting | label | other", "exact_issue": "...", "target_file": "film.json, things/<name>.js or overlay/<name>.js", "concrete_fix_instruction": "..."}}],
 "pass": false}}
overall_score: 0-10 for the whole film; 8.5 means ready to publish. A defect is critical when it breaks what a viewer understands. pass: true only when you would publish it.
consecutive_identical_camera: longest run of neighbouring frames from one identical camera angle. craft: 0-10 for picture quality against the best
medical animation on short video; 8 means a viewer would not notice it was made cheaply.
"""

def video_of(P, video=None):
    v = Path(video) if video else next((x for x in (P / 'renders/final.mp4', P / 'renders/preview.mp4') if x.exists()), None)
    clean = P / 'review/qa_contact_clean.png'   # before the long render the contact sheet is what gets judged
    if not video and clean.exists() and (not v or clean.stat().st_mtime > v.stat().st_mtime): v = clean
    if not v or not v.exists(): sys.exit('no render yet: run film.py contact first')
    return v.resolve()


def keys_of(P, video):
    """answers hold for this render, or for a contact sheet made after the last film.json edit"""
    clean, film = P / 'review/qa_contact_clean.png', P / 'film.json'
    fresh = clean.exists() and film.exists() and clean.stat().st_mtime >= film.stat().st_mtime
    return {key_of(video)} | ({key_of(clean)} if fresh else set())

def key_of(video): return hashlib.sha256(video.read_bytes()).hexdigest()[:16]

def frame(video, t):
    png = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', str(video), '-frames:v', '1', '-vf', 'scale=360:640', '-f', 'image2pipe', '-c:v', 'png', '-'], capture_output=True, check=True).stdout
    from io import BytesIO
    im = Image.open(BytesIO(png)).convert('RGB'); a, b = int(640 * CAPTION[0]), int(640 * CAPTION[1])
    out = Image.new('RGB', (360, a + 3 + 640 - b), (255, 0, 255)); out.paste(im.crop((0, 0, 360, a)), (0, 0)); out.paste(im.crop((0, b, 360, 640)), (0, a + 3))   # caption band cut out
    ImageDraw.Draw(out).rectangle([0, int(640 * TOP[0]), 360, int(640 * TOP[1])], fill=(0, 0, 0))   # the note at the top can name the topic
    return out

def strip(P, video, out):
    """-> what to tell the reader about the picture"""
    clean = P / 'review/qa_contact_clean.png'
    if clean.exists() and (video == clean.resolve() or clean.stat().st_mtime >= video.stat().st_mtime):
        Image.open(clean).convert('RGB').save(out); return ''
    seconds = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(video)], capture_output=True, text=True, check=True).stdout)
    F = [frame(video, seconds * (i + 0.5) / FRAMES) for i in range(FRAMES)]; h = F[0].height
    S = Image.new('RGB', (7 * 366, 2 * (h + 6)), 'white')
    for i, f in enumerate(F):
        ImageDraw.Draw(f).text((8, 8), str(i + 1), fill='white', stroke_width=3, stroke_fill='black', font_size=28); S.paste(f, (i % 7 * 366, i // 7 * (h + 6)))
    S.save(out); return 'A strip was cut out of each picture (the magenta line marks the seam) and a black bar covers part of the top; neither is a defect.'

def dag_questions(dag):
    """atomic questions from the graph: {nodes, edges} or a list of events; [] when the shape is not known"""
    nodes, edges = (dag.get('nodes') or [], dag.get('edges') or []) if isinstance(dag, dict) else (dag if isinstance(dag, list) else [], [])
    if isinstance(nodes, dict): nodes = [{'id': k, **(v if isinstance(v, dict) else {'label': v})} for k, v in nodes.items()]
    text = lambda n: n if isinstance(n, str) else next((str(n[k]) for k in ('label', 'event', 'description', 'text', 'id') if n.get(k)), json.dumps(n))
    name = {n['id']: text(n) for n in nodes if isinstance(n, dict) and 'id' in n}
    Q = [f'Does the viewer see this: {text(n)}?' for n in nodes]
    for e in edges:
        a, b = (e.get('from', e.get('cause')), e.get('to', e.get('effect'))) if isinstance(e, dict) else (e[0], e[1])
        Q.append(f'Does the viewer see "{name.get(a, a)}" happen before and lead to "{name.get(b, b)}"?')
    return Q

def prepare(P, video):
    d = P / 'review/vlm'; d.mkdir(parents=True, exist_ok=True); key = key_of(video)
    script = json.loads((P / 'script.json').read_text()); lines = [l['text'] for l in script.get('lines', [])]
    dag = script.get('causality_dag') or (json.loads((P / 'causality_dag.json').read_text()) if (P / 'causality_dag.json').exists() else None)
    Q = dag_questions(dag) or [f'Does the viewer see what this line says: "{l}"' for l in lines]
    if not Q: sys.exit('nothing to judge against: no lines and no causality_dag')
    Q = {f'q{i + 1}': q for i, q in enumerate(Q)}; note = strip(P, video, d / 'strip.png')
    sheet, film, motion = P / 'review/qa_triplets.png', P / 'film.json', ''
    (d / 'triplets.png').unlink(missing_ok=True)
    if sheet.exists() and (not film.exists() or sheet.stat().st_mtime >= film.stat().st_mtime):   # an older one shows another film
        shutil.copy(sheet, d / 'triplets.png'); motion = MOTION.format(sheet=d / 'triplets.png')
    (d / 'pass1.txt').write_text(PASS1.format(strip=d / 'strip.png', note=note, motion=motion, rows=ROWS if motion else '', out=d / 'pass1.json', key=key))
    (d / 'pass2.txt').write_text(PASS2.format(pass1=d / 'pass1.json', script='\n'.join(lines), dag=json.dumps(dag, indent=1) if dag else '(none)', questions='\n'.join(f'{k}: {q}' for k, q in Q.items()), out=d / 'pass2.json', key=key))
    (d / 'questions.json').write_text(json.dumps(dict(video=key, questions=Q), indent=1)); print(f'{d}: give pass1.txt to a fresh agent, then pass2.txt to another; then: vlm_audit.py score {P}')

def score(P, video):
    """-> (fails, metrics)"""
    d = P / 'review/vlm'; keys = keys_of(P, video); bad, J = [], {}
    for n in ('questions', 'pass1', 'pass2'):
        try: J[n] = json.loads((d / f'{n}.json').read_text()); assert isinstance(J[n], dict)
        except (OSError, ValueError, AssertionError): bad.append(f'{n}.json missing or not JSON: run vlm_audit.py prepare, then two fresh agents'); continue
        if J[n].get('video') not in keys: bad.append(f'{n}.json is stale: it answers another video')
    if bad: return bad, dict(vlm_recall=None, craft=None)
    try:
        Q, A = J['questions']['questions'], J['pass2']['answers']; recall = sum(A.get(q) is True for q in Q) / len(Q)
        run = longest = 1
        for f in J['pass1']['frames'][1:]:
            run = run + 1 if f['camera_same_as_previous'] else 1; longest = max(longest, run)
        same = max(longest, int(J['pass2']['consecutive_identical_camera'])); craft = float(J['pass2']['craft'])
        flags = sorted(({FLAGS.get(x['kind']) for x in J['pass1']['defects']} | set(J['pass2']['flags'])) & set(FLAGS.values()))
    except (KeyError, TypeError, ValueError, ZeroDivisionError) as e: return [f'answers have the wrong shape: {e!r}'], dict(vlm_recall=None, craft=None)
    if recall < RECALL_MIN: bad.append(f'recall {recall:.0%}, want {RECALL_MIN:.0%}; missed: ' + ', '.join(q for q in Q if A.get(q) is not True))
    if same > SAME_CAMERA_MAX: bad.append(f'CONSECUTIVE_IDENTICAL_CAMERA {same} frames')
    bad += flags
    if not craft >= CRAFT_MIN: bad.append(f'craft {craft:g}/10, want {CRAFT_MIN}')
    return bad, dict(vlm_recall=round(recall, 3), craft=craft, consecutive_identical_camera=same, flags=flags)

def self_test():
    with tempfile.TemporaryDirectory() as t:
        P = Path(t); (P / 'renders').mkdir(); v = P / 'renders/final.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=270x480:d=3', '-pix_fmt', 'yuv420p', str(v)], check=True)
        (P / 'script.json').write_text(json.dumps(dict(lines=[dict(text='zebra one'), dict(text='zebra two')])))
        assert 'missing' in score(P, v)[0][0]
        prepare(P, v); d = P / 'review/vlm'; key = key_of(v)
        assert 'zebra' not in (d / 'pass1.txt').read_text() and 'zebra' in (d / 'pass2.txt').read_text() and Image.open(d / 'strip.png').width == 7 * 366
        assert 'triplets.png' not in (d / 'pass1.txt').read_text()
        (P / 'review').mkdir(exist_ok=True); Image.new('RGB', (30, 20)).save(P / 'review/qa_triplets.png'); prepare(P, v); p1 = (d / 'pass1.txt').read_text()
        assert 'triplets.png' in p1 and '"rows"' in p1 and 'teleport' in p1 and 'zebra' not in p1 and (d / 'triplets.png').exists()
        def answer(same=False, kind='other', craft=9, yes=True, video=key):
            (d / 'pass1.json').write_text(json.dumps(dict(video=video, frames=[dict(camera_same_as_previous=same)] * 14, defects=[dict(kind=kind)])))
            (d / 'pass2.json').write_text(json.dumps(dict(video=video, answers=dict(q1=True, q2=yes), flags=[], consecutive_identical_camera=1, craft=craft)))
            return ' '.join(score(P, v)[0])
        assert answer() == '' and 'CONSECUTIVE' in answer(same=True) and 'CARTOON_HOLE' in answer(kind='hole') and 'FLOATING' in answer(kind='floating') and 'WASHED' in answer(kind='washed_out')
        assert 'craft' in answer(craft=7) and 'recall 50%' in answer(yes=False) and 'stale' in answer(video='0' * 16)
        assert len(dag_questions(dict(nodes=[dict(id='a', label='swallow'), dict(id='b', label='pinch')], edges=[['a', 'b']]))) == 3
    print('self-test OK')

def main():
    if '--self-test' in sys.argv: self_test(); return
    args = sys.argv[1:]; video = None
    if '--video' in args: i = args.index('--video'); video = args[i + 1]; del args[i:i + 2]
    if len(args) != 2 or args[0] not in ('prepare', 'score'): sys.exit(__doc__)
    from causality_check import project; from film import STUDIO
    P = project(args[1], STUDIO).resolve(); video = video_of(P, video)   # a name or a path, like the other scripts
    if args[0] == 'prepare': prepare(P, video); return
    bad, m = score(P, video); (P / 'review/vlm').mkdir(parents=True, exist_ok=True); (P / 'review/vlm/score.json').write_text(json.dumps(dict(ok=not bad, fails=bad, **m), indent=1))
    print('\n'.join(bad) or 'VLM OK'); print(json.dumps(m)); sys.exit(1 if bad else 0)

if __name__ == '__main__': main()
