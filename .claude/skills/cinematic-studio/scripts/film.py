#!/usr/bin/env python3
"""One film file in, a finished short out. film.json says who, where and what happens on which word (references/film-file.md).
  film.py new <name>        make work/studio/zackd/projects/<name> with a starter film.json
  film.py check <name>      story rules + every name, pose, word and camera in the file (seconds)
  film.py voice <name>      speak the script and time every word
  film.py scroll <name>     second-by-second sheet for ten test viewers -> review/scroll.txt; run again to count their answers
  film.py look <name>       one picture per beat -> review/look.jpg, plus framing problems
  film.py mute <name>       the film as wordless pictures -> review/mute.jpg, for someone who has not read the script
  film.py preview <name>    quick low-detail video with real voice, music and sounds -> renders/preview.mp4
  film.py watch <name>      measure the preview: speech speed, frozen or rushed moments, covered subjects, sound -> review/watch.jpg
  film.py final <name>      full quality -> renders/final.mp4 (add --blur 4 for motion blur: 4x slower)
"""
import hashlib, json, os, re, shutil, subprocess, sys, time
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent; ROOT = Path.cwd().resolve()
STUDIO = next((p / 'work/studio/zackd' for p in [ROOT, *ROOT.parents] if (p / 'work/studio/zackd').is_dir()), None)
FILLER = ('did you know', 'in this video', "let's dive", 'lets dive', 'welcome back', 'have you ever wondered', 'basically', 'fascinating', 'incredible', 'amazing')
TURN = ('but', 'until', 'except', 'instead', 'so', 'then', 'when', 'suddenly', 'yet', 'because')
words = lambda s: re.findall(r"[a-z0-9']+", s.lower())
beats = lambda F: [(i, j, b) for i, s in enumerate(F.get('scenes', [])) for j, b in enumerate(s.get('beats', []))]
as_list = lambda x: x if isinstance(x, list) else [x] if x else []

def story_problems(F):
    """what makes a short unclear or dull, found before anything is rendered"""
    out = []; B = beats(F); say = [b['say'] for _, _, b in B if b.get('say')]; text = ' '.join(say); n = len(words(text))
    for k, why in (('remember', 'the one sentence a viewer should repeat to a friend'), ('object', 'the one thing on screen that explains it'), ('before', 'what the picture looks like at the start'), ('after', 'how that same picture has changed at the end')):
        if len(words(str(F.get(k, '')))) < 3: out.append(f'"{k}" is missing: {why}')
    if len(F.get('sources', [])) < 2: out.append('"sources" needs at least two places the facts come from')
    if not 45 <= n <= 105: out.append(f'{n} words: aim for about 80 (45 to 105)')
    if say and not re.match(r'(if|when|your|you|this|in|one|every|a|the|most|right)\b', say[0].lower()): out.append('first line should start in the action: "If you...", "When you...", "This man..."')
    if say and len(words(re.split(r'[.?!]', say[0])[0])) > 16: out.append('first sentence is too long to hook (16 words at most)')
    for f in FILLER:
        if f in text.lower(): out.append(f'filler: "{f}"')
    for s in re.split(r'(?<=[.?!])\s+', text):
        if len(words(s)) > 24: out.append(f'sentence too long to follow ({len(words(s))} words): "{s[:60]}..."')
    if not any(w in TURN for w in words(text)[6:]): out.append('no turn: something has to change ("but", "until", "so")')
    if len(F.get('scenes', [])) - 1 > 5: out.append(f"{len(F['scenes']) - 1} cuts: too many places to follow (explainer 0-2, history up to 5)")
    if B:   # the first second decides whether anyone stays
        b0 = B[0][2]; ws = words(b0.get('say', '')); early = lambda e: (e.get('on', 0) if isinstance(e.get('on', 0), (int, float)) else next((k * .35 for k, w in enumerate(ws) if w.startswith(e['on'].lower())), 9)) <= 1
        if not any(early(d) and d.get('act') not in ('look', 'face', 'open') for d in b0.get('do', [])): out.append('weak hook: something must visibly move or change in the first second (not only a look or a face)')
        if not (any(early(x) for x in b0.get('sfx', [])) or b0.get('hit')): out.append('silent hook: give the first second a sound ("sfx" or "hit")')
    for (i, j, a), (i2, j2, b) in zip(B, B[1:]):
        gone = {str(d.get('who')) for d in b.get('do', []) if d.get('act') == 'clear'} & {str(d.get('who')) for d in a.get('do', []) if d.get('act') == 'colour'}
        if gone and j2 < len(F['scenes'][i2]['beats']) - 1: out.append(f'scene {i2 + 1} beat {j2 + 1}: {", ".join(gone)} changes colour and is changed back in the next beat; viewers read that as "it is over"')
    if B and len({json.dumps(d.get('to')) for _, _, b in B for d in b.get('do', []) if d.get('act') == 'face'}) < 2 and any(c.get('is') == 'person' for s in F['scenes'] for c in s.get('cast', {}).values()): out.append('the person needs at least two different faces: how they feel is what keeps strangers watching')
    for i, j, b in B:
        t = f'scene {i + 1} beat {j + 1}'
        if len(words(b.get('see', ''))) < 4: out.append(f'{t}: "see" must say what a person watching with the sound off understands')
        if b.get('say') and not (b.get('do') or b.get('cam')): out.append(f'{t}: nothing changes on screen while the line is spoken')
        if len({str(d.get('who')).split('.')[0] for d in b.get('do', [])}) > 4: out.append(f'{t}: more than four things act in one beat; the eye follows one or two')
        if b.get('say') and len(words(b['say'])) > 20: out.append(f'{t}: {len(words(b["say"]))} words over one picture; split the beat')
    return out

def name_problems(F, shared=None):
    """names, words and files the runner will need"""
    out = []
    for i, s in enumerate(F.get('scenes', [])):
        cast = s.get('cast', {})
        if s.get('beats') and not s['beats'][0].get('cam'): out.append(f'scene {i + 1}: the first beat needs "cam"')
        if shared:
            for n, c in cast.items():
                f = {'person': f"cast/{c.get('model')}.glb", 'prop': f"props/{c.get('model')}/model.gltf"}.get(c.get('is'))
                if f and not (shared / f).exists(): out.append(f'{n}: assets {f} missing (' + ('make_character.py' if c['is'] == 'person' else 'fetch_assets.py prop') + f" {c.get('model')})")
        for j, b in enumerate(s.get('beats', [])):
            t, ws = f'scene {i + 1} beat {j + 1}', words(b.get('say', ''))
            for e in as_list(b.get('cam')) + b.get('do', []) + b.get('sfx', []) + [{'on': h} if isinstance(h, str) else h for h in as_list(b.get('hit'))]:
                on = e.get('on')
                if isinstance(on, str) and not any(w.startswith(re.sub(r"[^a-z0-9']", '', on.lower())) for w in ws): out.append(f'{t}: "on": "{on}" is not a word in its line')
                if 'who' in e and e['who'].split('.')[0] not in cast: out.append(f'{t}: "{e["who"]}" is not in the cast')
                if shared and 'play' in e and not (shared / 'sfx' / f"{e['play']}.wav").exists(): out.append(f"{t}: no sound called {e['play']}")
    return out

def chunks(line):
    """caption text: one to three words at a time, never across punctuation"""
    out, cur = [], []
    for w in line.split():
        cur.append(w)
        if re.search(r'[,.?!:;]$', w) or len(cur) == 3 or len(' '.join(cur)) > 13: out.append(' '.join(cur)); cur = []
    if cur: out.append(' '.join(cur))
    return ' | '.join(out)

def write_script(P, F):
    L = [{'text': b['say'], 'caps': chunks(b['say']), **({'gap': b['gap']} if 'gap' in b else {})} for _, _, b in beats(F) if b.get('say')]
    v = F.get('voice', {})
    (P / 'script.json').write_text(json.dumps({'title': F.get('title', P.name), 'voice': v.get('name', 'am_michael'), 'speed': v.get('speed', 1.0), 'lead': v.get('lead', 0.25), 'outro': v.get('outro', 0.9), 'gap': v.get('gap', 0.28),
        'music': F.get('music', 'bed_documentary'), 'lines': L}, indent=1))

def sync(P):
    for f in (SKILL / 'overlay').glob('*.js'): shutil.copy(f, P / 'src/core' / f.name)
    shutil.copy(SKILL / 'template/shots.js', P / 'src/shots.js')

def run(cmd, P, **env):
    e = {**os.environ, **env}
    if not e.get('CHROME') and Path('/opt/pw-browsers/chromium').exists(): e['CHROME'] = os.path.realpath('/opt/pw-browsers/chromium')
    if e.get('GPU') != '1': e['SOFTWARE_GL'] = '1'
    r = subprocess.run([str(c) for c in cmd], cwd=P, env=e, text=True, capture_output=True)
    if r.returncode or 'boot failed' in r.stderr: raise SystemExit((r.stdout + r.stderr)[-1800:])
    return r.stdout

def film_video(P, out, qs, fps, draft):
    """render in parallel slices (one browser each), then join them with the sound"""
    dur = json.loads((P / 'data/lines.json').read_text())['duration']; n = max(1, int(os.environ.get('JOBS', 2))); frames = round(dur * fps); cut = [round(i * frames / n) / fps for i in range(n + 1)]
    env = {**os.environ, 'QS': qs, 'FPS': str(fps)}; env.setdefault('CHROME', os.path.realpath('/opt/pw-browsers/chromium'))
    if env.get('GPU') != '1': env['SOFTWARE_GL'] = '1'
    tmp = P / 'renders/parts'; tmp.mkdir(parents=True, exist_ok=True); parts = [tmp / f'p{i}.mp4' for i in range(n)]
    ps = [subprocess.Popen(['node', 'tools/capture.mjs', 'video', str(parts[i]), str(cut[i]), str(cut[i + 1])] + (['--draft'] if draft else []), cwd=P, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for i in range(n)]
    logs = [p.communicate()[0] for p in ps]
    for p, l in zip(ps, logs):
        if p.returncode: raise SystemExit(l[-1500:])
    (tmp / 'list.txt').write_text(''.join(f"file '{p}'\n" for p in parts))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', tmp / 'list.txt', '-i', P / 'data/mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], check=True)

def sound(P): run(['node', 'tools/capture.mjs', 'cues'], P, QS='&res=0.1&aa=0'); print(run([sys.executable, 'tools/mix.py', '.'], P).strip())

def mute(P):
    from PIL import Image
    dur = json.loads((P / 'data/lines.json').read_text())['duration']; T = [round((i + .5) * dur / 20, 2) for i in range(20)]
    run(['node', 'tools/capture.mjs', 'frames', 'review/mute', ','.join(map(str, T))], P, QS='&res=0.5&nocaps=1'); S = Image.new('RGB', (7 * 300, 3 * 533))
    for i, t in enumerate(T): S.paste(Image.open(P / f'review/mute/t{t:.2f}.jpg').resize((300, 533)), (i % 7 * 300, i // 7 * 533))
    S.save(P / 'review/mute.jpg', quality=90); print(P / 'review/mute.jpg')

def look(P, F):
    lines = json.loads((P / 'data/lines.json').read_text()); T, k, li = [], 0, 0
    for _, _, b in beats(F):
        if b.get('say'): l = lines['lines'][li]; li += 1; T += [round(l['start'] + .15, 2), round(l['end'] - .1, 2)]
    d = P / 'review/look'; shutil.rmtree(d, ignore_errors=True)
    run(['node', 'tools/capture.mjs', 'frames', 'review/look', ','.join(map(str, T))], P, QS='&res=0.6')
    rep = json.loads(run(['node', 'tools/capture.mjs', 'eval', '(' + json.dumps(T) + ').map(t => __film.report(t))'], P, QS='&res=0.1&aa=0')); bad = []
    for r in filter(None, rep):
        if r['shut']: bad.append(f"{r['t']}s: {r['look']} is inside the body, but the skin is closed; move the \"open\", \"close\" or the camera cut")
        if r['hidden']: bad.append(f"{r['t']}s: {r['look']} is hidden behind {', '.join(r['hidden'])}")
        if abs(r['x']) > .75 or abs(r['y']) > .75: bad.append(f"{r['t']}s: {r['look']} is out of the frame")
    from PIL import Image, ImageDraw, ImageFilter, ImageStat
    for t in T:   # one plain surface fills the picture: the subject is behind something
        im = Image.open(d / f't{t:.2f}.jpg').convert('L').resize((90, 160)).crop((4, 4, 86, 104)); e = ImageStat.Stat(im.filter(ImageFilter.FIND_EDGES).crop((2, 2, 80, 98))).mean[0]
        if e < 2.2: bad.append(f'{t}s: nearly empty picture, the subject is covered or missing')
    fs = [d / f't{t:.2f}.jpg' for t in T]; cols = 6; S = Image.new('RGB', (cols * 300, (len(fs) + cols - 1) // cols * 533))
    for i, f in enumerate(fs):
        im = Image.open(f).resize((300, 533)); ImageDraw.Draw(im).text((6, 6), f'{i // 2 + 1}{"ab"[i % 2]}  {T[i]}s', fill='white', stroke_width=2, stroke_fill='black'); S.paste(im, (i % cols * 300, i // cols * 533))
    S.save(P / 'review/look.jpg', quality=90); print(P / 'review/look.jpg'); print('\n'.join(bad) or 'FRAMING OK'); return bad

def slow_lines(lines):
    """lines spoken too fast to follow while also watching"""
    return [(i + 1, len(words(l['text'])) / (l['end'] - l['start']), l['text']) for i, l in enumerate(lines) if len(words(l['text'])) / (l['end'] - l['start']) > 3.35]

KINDS = {'ideal': 3, 'nearby': 3, 'casual': 2, 'skeptic': 1, 'fan': 1}
WHY = ('slow', 'confusing', 'preachy', 'seen-it', 'unbelievable', 'ugly', 'too-long', 'not-for-me')
CONTROL = '''0.0- 4.5s  SAID: Hello everyone, today we are going to talk about the respiratory system.
             SEEN: a man stands still and looks at the camera
 4.5-10.0s  SAID: The respiratory system is made of the nose, the trachea and the lungs.
             SEEN: the same man, still standing
10.0-18.0s  SAID: It is very important because it delivers oxygen, which the body needs for energy.
             SEEN: lungs turn slowly on a plain background
18.0-26.0s  SAID: There are many conditions that can affect it, so always look after your health.
             SEEN: the man waves goodbye'''
def tally(V):
    """the viewers' answers, ten per reader -> numbers and problems. second = when they scroll, null = stayed"""
    n10 = max(1, len(V) // 10); s = [v.get('second') for v in V]; stay = s.count(None); g3 = sum(x is not None and x <= 3 for x in s); g10 = sum(x is not None and x <= 10 for x in s); why = {}
    for v in V:
        if v.get('second') is not None: why[v.get('why')] = why.get(v.get('why'), 0) + 1
    bad = [] if V and len(V) % 10 == 0 else [f'{len(V)} viewers, not ten per reader']
    if g3 > n10: bad.append(f'{g3} of {len(V)} gone by second 3: rewrite the first line and first picture')
    if g10 > 3 * n10: bad.append(f'{g10} of {len(V)} gone by second 10: the question is answered too early or nothing new happens')
    bad += [f'{n} viewers left because "{w}"' for w, n in why.items() if n >= 3 * n10]
    return f'{g3} of {len(V)} gone by second 3, {g10} by second 10, {stay} stayed to the end', bad

def versus(film_, control):
    """simulated viewers have no true scale, so the film is judged by how far it beats a dull short seen by the same ten people"""
    a, b = (sum(v.get('second') is None for v in V) for V in (film_, control)); open_ = sum(not (x.get('second') is None and y.get('second') is None) for x, y in zip(film_, control)); wins = sum((x.get('second') or 99) > (y.get('second') or 99) for x, y in zip(film_, control))
    return f'against the dull control: watched longer by {wins} of {open_} (people who finish both are left out), stayed {a} v {b}', [] if open_ and wins >= .8 * open_ and a >= b + .2 * len(film_) else ['does not clearly beat a dull short (8 in 10 must watch it longer, and 2 in 10 more must stay)']

def scroll(P, F):
    """blind retention rehearsal (after Scouty's MIT-licensed scroll-test). Prints the sheet, or counts review/scroll.json"""
    sheet, t, li = [], 0, 0; f = P / 'data/lines.json'; L = json.loads(f.read_text())['lines'] if f.exists() else None
    for _, _, b in beats(F):
        n = len(words(b.get('say', '')))
        if L and b.get('say') and li < len(L) and L[li]['text'] == b['say']: a, t = L[li]['start'], L[li]['end']; li += 1
        else: a, t = t, t + max(1.5, n / 2.8)
        sheet.append(f'{a:4.1f}-{t:4.1f}s  SAID: {b.get("say", "(no words)")}\n             SEEN: {b.get("see", "")}')
    body = '\n'.join(sheet); key = hashlib.md5(body.encode()).hexdigest()[:8]; flip = int(key, 16) % 2; (P / 'review').mkdir(exist_ok=True); R = [a for a in (json.loads(q.read_text()) for q in sorted((P / 'review').glob('scroll-[123].json'))) if a.get('key') == key]; A = {k: [v for a in R for v in a[k]] for k in ('viewers', 'control')}
    if R:
        head, bad = tally(A['viewers']); print(head); h2, b2 = versus(A['viewers'], A['control']); print(h2); bad += b2; bad += [] if len(R) == 3 else [f'{len(R)} of 3 readers: one reader alone swings by 2 or 3 viewers, so get all three before you judge']; [print(f"  {v['kind']:8} {'stayed' if v.get('second') is None else str(v['second']) + 's':7} {v.get('why') or ''}: {v.get('said', '')}") for v in A['viewers']]; print('\n'.join('- ' + b for b in bad) or 'SCROLL TEST OK (simulated viewers: a rehearsal, not a forecast)'); return not bad
    (P / 'review/scroll.txt').write_text(f"""Ten different strangers see two shorts, A and B, in their feed, hours apart. Play each one alone, neither kind nor harsh, never changing an earlier answer. SEEN is the 3D animation on screen; it is not spoken.
Cast: {', '.join(f'{n} {k}' for k, n in KINDS.items())} (ideal = made for them, nearby = same interests, casual = no stake, skeptic = tired of such videos, fan = easy to please).
Each says the second they would scroll away, or null if they stay to the end; why (one of: {', '.join(WHY)}); the exact words or picture at that moment, and what would have kept them.

SHORT A
{CONTROL if flip else body}

SHORT B
{body if flip else CONTROL}

Write review/scroll-N.json (N = your reader number, 1, 2 or 3), the same ten people in the same order in both lists: {{"key": "{key}", "{'control' if flip else 'viewers'}": [ten answers to short A], "{'viewers' if flip else 'control'}": [ten answers to short B]}}. One answer looks like this: {{"kind": "ideal", "who": "...", "second": 4.5, "why": "slow", "said": "...", "keep": "..."}}
"""); print(P / 'review/scroll.txt'); print('NOT TESTED YET: give that sheet, and nothing else, to three fresh readers (numbers 1, 2, 3); then run this again'); return False

def motion_problems(d, fps):
    """d = mean change per frame (0-255). Frozen = nothing moves for 2 s; rushed = the whole picture flies by for many frames; a cut is one frame, so the largest frame is left out"""
    n = max(1, fps // 2); h = [sum(d[k:k + n]) / len(d[k:k + n]) for k in range(0, len(d), n)]; still = [(sum(w) - max(w)) / max(1, len(w) - 1) for w in (d[k:k + n] for k in range(0, len(d), n))] + [0]; out, run_ = [], 0
    for k, v in enumerate(h + [99]):
        if v < .55: run_ += 1; continue
        if run_ >= 4: out.append(f'{(k - run_) * n / fps:.1f}-{k * n / fps:.1f}s: the picture is almost frozen')
        run_ = 0
        if still[k] > 11: out.append(f'{k * n / fps:.1f}s: the camera rushes; use "cut": true, a longer "over", or fewer moves')
    return out

def watch(P, F):
    import numpy as np
    V = P / 'renders/preview.mp4'; L = json.loads((P / 'data/lines.json').read_text()); bad = [f'line {i}: {w:.1f} words a second is too fast: "{t[:40]}"' for i, w, t in slow_lines(L['lines'])]; fps = 15
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', V, '-vf', f'fps={fps},scale=90:160,format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout, np.uint8).reshape(-1, 160, 90).astype(float)
    T = [round(i / 5, 2) for i in range(int(L['duration'] * 5))]; rep = [r for r in json.loads(run(['node', 'tools/capture.mjs', 'eval', '(' + json.dumps(T) + ').map(t => __film.report(t))'], P, QS='&res=0.1&aa=0')) if r]
    bad += motion_problems(np.abs(np.diff(a, axis=0)).mean((1, 2)).tolist(), fps)
    if a[:fps].std() and np.abs(np.diff(a[:fps], axis=0)).mean() < .7: bad.append('first second barely moves: weak hook')
    flat = [i / fps for i in range(0, len(a), fps // 3) if np.abs(np.diff(a[i], axis=0)).mean() < 1.1]
    if flat: bad.append(f'nearly empty picture (one plain surface fills it) at {", ".join(f"{t:.1f}s" for t in flat[:6])}')
    shut = [r['t'] for r in rep if r['shut'] and not r['moving']]
    if shut: bad.append(f'only skin in the picture at {shut[0]}s: the camera looks inside a closed body')
    low = [r['t'] for r in rep if -.72 < r['y'] < -.42 and not r['moving']]
    if low: bad.append(f'captions sit on the subject at {low[0]}s')
    b = a.mean() / 255
    if not .5 <= b <= .92: bad.append(f'brightness {b:.2f}: keep it between 0.5 and 0.92')
    wav = lambda f: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', P / f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32); m, v = wav('data/mix.wav'), wav('data/narration.wav'); n = min(len(m), len(v)); g = np.dot(m[:n], v[:n]) / np.dot(v[:n], v[:n]); rest = m[:n] - g * v[:n]; db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
    talk = np.concatenate([np.arange(int(l['start'] * 16000), int(l['end'] * 16000)) for l in L['lines']]); talk = talk[talk < n]; gap = db(g * v[talk]) - db(rest[talk]); print(f'voice is {gap:.0f} dB above music and sounds, brightness {b:.2f}, {len(words(" ".join(l["text"] for l in L["lines"]))) / sum(l["end"] - l["start"] for l in L["lines"]):.1f} words a second')
    if gap < 11: bad.append(f'music and sounds are only {gap:.0f} dB under the voice (11 or more)')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', V, '-vf', f'fps=2,scale=200:-1,tile=12x{-(-int(L["duration"] * 2 + 1) // 12)}', '-frames:v', '1', P / 'review/watch.jpg'], check=True); print(P / 'review/watch.jpg'); print('\n'.join('- ' + x for x in bad) or 'WATCH OK'); return bad

def self_test():
    good = {'remember': 'a squeezed nerve goes quiet', 'object': 'the nerve as a cable', 'before': 'foot glows with feeling', 'after': 'foot goes grey and dead', 'sources': ['a', 'b'],
            'scenes': [{'cast': {'man': {'is': 'person', 'model': 'x'}}, 'beats': [{'say': 'If you cross your legs too long, your foot falls asleep.', 'see': 'a man sits, one foot turns grey', 'cam': {'look': 'man'}, 'sfx': [{'play': 'pop', 'on': 0}], 'do': [{'who': 'man', 'act': 'pose', 'to': 'sit', 'on': 'cross'}, {'who': 'man', 'act': 'face', 'to': 'pain'}, {'who': 'man', 'act': 'face', 'to': 'happy'}]}] +
             [{'say': 'But the nerve is squeezed flat here, and nothing gets through to the brain.', 'see': 'a nerve is squeezed under the knee', 'cam': {'look': 'man'}}] * 3}]}
    assert story_problems(good) == [], story_problems(good); assert name_problems(good) == []
    g2 = json.loads(json.dumps(good)); g2['scenes'][0]['beats'][0]['do'] = [{'who': 'man', 'act': 'look', 'to': None}]; assert 'weak hook' in ' '.join(story_problems(g2))
    g2['scenes'][0]['beats'][0]['do'].append({'who': 'man.footR', 'act': 'colour', 'to': 'numb'}); g2['scenes'][0]['beats'][1]['do'] = [{'who': 'man.footR', 'act': 'clear'}]; assert 'changed back' in ' '.join(story_problems(g2))
    assert tally([{'second': None}] * 7 + [{'second': 12, 'why': 'slow'}] * 3)[1] == ['3 viewers left because "slow"'] and len(tally([{'second': 2, 'why': 'slow'}] * 10)[1]) == 3; assert versus([{'second': None}] * 10, [{'second': 3}] * 10)[1] == [] and versus([{'second': 3}] * 10, [{'second': 3}] * 10)[1]
    assert motion_problems([2] * 60, 15) == [] and 'frozen' in motion_problems([2] * 14 + [.1] * 40, 15)[0] and 'rushes' in motion_problems([2] * 14 + [20] * 7 + [2] * 14, 15)[0] and motion_problems([2] * 14 + [90] + [2] * 14, 15) == []
    bad = json.loads(json.dumps(good)); bad['scenes'][0]['beats'][0]['do'][0]['on'] = 'banana'; assert 'banana' in name_problems(bad)[0]
    bad['remember'] = ''; bad['scenes'][0]['beats'][1]['see'] = ''; p = ' '.join(story_problems(bad)); assert 'remember' in p and '"see"' in p
    assert chunks('If you sit, your foot falls asleep.') == 'If you sit, | your foot falls | asleep.'; print('SELF-TEST OK')

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if '--self-test' in sys.argv: self_test(); sys.exit()
    if len(a) < 2: sys.exit(__doc__)
    if not STUDIO: sys.exit('engine missing: run scripts/setup.py first')
    mode, name = a[:2]; P = STUDIO / 'projects' / name
    if mode == 'new':
        subprocess.run([sys.executable, SKILL / 'scripts/new_video.py', name, '--studio', STUDIO], check=True); shutil.copy(SKILL / 'template/film.json', P / 'film.json'); sync(P); sys.exit()
    F = json.loads((P / 'film.json').read_text()); sync(P)
    bad = story_problems(F) + name_problems(F, STUDIO / 'assets/shared')
    if bad: print('\n'.join('- ' + b for b in bad)); sys.exit('STORY NOT READY: fix these in film.json')
    print('STORY OK'); write_script(P, F); t0 = time.time()
    spoken = json.dumps([[b.get('say'), b.get('gap')] for _, _, b in beats(F)] + [F.get('voice')]); stamp = P / 'data/spoken.txt'
    if mode == 'voice' or (mode != 'check' and (not stamp.exists() or stamp.read_text() != spoken)):
        print(run([sys.executable, STUDIO / 'scripts/voice.py', P], P).strip()[-300:])
        L = json.loads((P / 'data/lines.json').read_text())['lines']; w = sum(len(words(l['text'])) for l in L) / sum(l['end'] - l['start'] for l in L)
        if w > 3.05:   # people must watch and listen: slow the voice once to about 2.9 words a second
            j = json.loads((P / 'script.json').read_text()); j['speed'] = round(max(.8, j['speed'] * 2.9 / w), 2); (P / 'script.json').write_text(json.dumps(j, indent=1)); print(f'voice slowed to {j["speed"]} ({w:.1f} words a second was too fast)'); run([sys.executable, STUDIO / 'scripts/voice.py', P], P)
        print(run([sys.executable, STUDIO / 'scripts/words.py', P], P).strip()[-300:]); stamp.write_text(spoken)
    if mode == 'scroll': sys.exit(0 if scroll(P, F) else 1)
    if mode == 'look' and look(P, F): sys.exit(1)
    if mode == 'mute': mute(P)
    if mode == 'preview': sound(P); film_video(P, P / 'renders/preview.mp4', '&res=0.4&aa=0&shadow=1024', 15, True); print(P / 'renders/preview.mp4', f'{time.time() - t0:.0f}s')
    if mode in ('preview', 'watch') and watch(P, F): sys.exit(1)
    if mode == 'final':
        b = sys.argv[sys.argv.index('--blur') + 1] if '--blur' in sys.argv else '1'
        sound(P); film_video(P, P / 'renders/final.mp4', f'&blur={b}', 30, False); print(P / 'renders/final.mp4', f'{time.time() - t0:.0f}s')
