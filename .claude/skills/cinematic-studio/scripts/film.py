#!/usr/bin/env python3
"""One film file in, a finished short out. film.json says who, where and what happens on which word (references/film-file.md).
  film.py new <name>        make work/studio/zackd/projects/<name> with a starter film.json
  film.py check <name>      story rules + every name, pose, word and camera in the file (seconds)
  film.py voice <name>      speak the script and time every word
  film.py look <name>       one picture per beat -> review/look.jpg, plus framing problems
  film.py mute <name>       the film as wordless pictures -> review/mute.jpg, for someone who has not read the script
  film.py preview <name>    quick low-detail video with real voice, music and sounds -> renders/preview.mp4
  film.py final <name>      full quality -> renders/final.mp4 (add --blur 4 for motion blur: 4x slower)
"""
import json, os, re, shutil, subprocess, sys, time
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
    for i, j, b in B:
        t = f'scene {i + 1} beat {j + 1}'
        if len(words(b.get('see', ''))) < 4: out.append(f'{t}: "see" must say what a person watching with the sound off understands')
        if b.get('say') and not (b.get('do') or b.get('cam')): out.append(f'{t}: nothing changes on screen while the line is spoken')
        if len({str(d.get('who')).split('.')[0] for d in b.get('do', [])}) > 3: out.append(f'{t}: more than three things act at once')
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
            for e in as_list(b.get('cam')) + b.get('do', []) + b.get('sfx', []):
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
        if re.search(r'[,.?!:;]$', w) or len(cur) == 3 or len(' '.join(cur)) > 15: out.append(' '.join(cur)); cur = []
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
        if r['hidden']: bad.append(f"{r['t']}s: {r['look']} is hidden behind {', '.join(r['hidden'])}")
        if abs(r['x']) > .75 or abs(r['y']) > .75: bad.append(f"{r['t']}s: {r['look']} is out of the frame")
    from PIL import Image, ImageDraw
    fs = [d / f't{t:.2f}.jpg' for t in T]; cols = 6; S = Image.new('RGB', (cols * 300, (len(fs) + cols - 1) // cols * 533))
    for i, f in enumerate(fs):
        im = Image.open(f).resize((300, 533)); ImageDraw.Draw(im).text((6, 6), f'{i // 2 + 1}{"ab"[i % 2]}  {T[i]}s', fill='white', stroke_width=2, stroke_fill='black'); S.paste(im, (i % cols * 300, i // cols * 533))
    S.save(P / 'review/look.jpg', quality=90); print(P / 'review/look.jpg'); print('\n'.join(bad) or 'FRAMING OK'); return bad

def self_test():
    good = {'remember': 'a squeezed nerve goes quiet', 'object': 'the nerve as a cable', 'before': 'foot glows with feeling', 'after': 'foot goes grey and dead', 'sources': ['a', 'b'],
            'scenes': [{'cast': {'man': {'is': 'person', 'model': 'x'}}, 'beats': [{'say': 'If you cross your legs too long, your foot falls asleep.', 'see': 'a man sits, one foot turns grey', 'cam': {'look': 'man'}, 'do': [{'who': 'man', 'act': 'pose', 'to': 'sit', 'on': 'cross'}]}] +
             [{'say': 'But the nerve is squeezed flat here, and nothing gets through to the brain.', 'see': 'a nerve is squeezed under the knee', 'cam': {'look': 'man'}}] * 3}]}
    assert story_problems(good) == [], story_problems(good); assert name_problems(good) == []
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
        print(run([sys.executable, STUDIO / 'scripts/voice.py', P], P).strip()[-300:]); print(run([sys.executable, STUDIO / 'scripts/words.py', P], P).strip()[-300:]); stamp.write_text(spoken)
    if mode == 'look' and look(P, F): sys.exit(1)
    if mode == 'mute': mute(P)
    if mode == 'preview': sound(P); film_video(P, P / 'renders/preview.mp4', '&res=0.4&aa=0&shadow=1024', 15, True); print(P / 'renders/preview.mp4', f'{time.time() - t0:.0f}s')
    if mode == 'final':
        b = sys.argv[sys.argv.index('--blur') + 1] if '--blur' in sys.argv else '1'
        sound(P); film_video(P, P / 'renders/final.mp4', f'&blur={b}', 30, False); print(P / 'renders/final.mp4', f'{time.time() - t0:.0f}s')
