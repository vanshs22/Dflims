#!/usr/bin/env python3
"""One film file in, a finished short out. film.json says who, where and what happens on which word (references/film-file.md).
  film.py new <name> --shape <shape>   make work/studio/zackd/projects/<name> with story.md to fill in and a starter film.json
                            shapes: case belief what-if how-it-works journey true-event comparison
  film.py check <name>      every name, pose, word and camera in the file, plus notes on the story (seconds)
                            add --script file.txt when the user gave the words
  film.py crew <name>       whose turn is it? The next job, what is missing, and its card (references/crew.md)
  film.py list              every person, prop, sound, track, world and object there is
  film.py object <name> <thing>   one object of the cast by itself: from all sides, open, running -> review/object-<thing>.jpg
  film.py voice <name>      speak the script and time every word
  film.py scroll <name>     second-by-second sheet for ten test viewers -> review/scroll.txt; run again to collect their reasons
  film.py scene <name> <i>  one scene (1 = first): every "heroes" thing big enough, and a 3-frame strip -> review/scenes/scene_<i>.png
  film.py look <name>       one picture per beat -> review/look.jpg, plus framing problems
  film.py mute <name>       the film as wordless pictures -> review/mute.jpg, for someone who has not read the script
  film.py contact <name>    one still per beat, 1080x1920, no captions -> review/qa_contact_clean.png and qa_contact_labeled.png, then triplets
  film.py triplets <name>   start, middle, end of every moving beat, no captions -> review/qa_triplets.png
  film.py preview <name>    quick low-detail video with real voice, music and sounds -> renders/preview.mp4
  film.py clip <name> <from> <to>   only these seconds, like the preview (add --fps 60)
  film.py smooth <name>     every sudden jump in the speed of the camera, heads, hands and things (no pictures drawn, under a minute)
  film.py watch <name>      measure the preview: broken cuts, covered or missing subjects, rhythm, sound -> review/watch.jpg
  film.py final <name>      needs critic_loop.py's approval (NOGATE=1 overrides); full quality -> renders/final.mp4 (add --blur 4 for motion blur where things move fast)
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, time
from pathlib import Path

import math
SKILL = Path(__file__).resolve().parent.parent; ROOT = Path.cwd().resolve()
STUDIO = next((p / 'work/studio/zackd' for p in [ROOT, *ROOT.parents] if (p / 'work/studio/zackd').is_dir()), None)
LAYERED = ('blast', 'thump', 'rip', 'hiss', 'squash', 'creak', 'crackle', 'riser', 'inhale', 'bubbles', 'gulp', 'sizzle', 'thud', 'rumble', 'heartbeat', 'heartbeat_fast', 'swallow', 'wind', 'flutter', 'whistle', 'tink', 'clink', 'crack', 'click', 'squelch', 'pulse', 'flatline', 'clack', 'tear', 'xray', 'ecg', 'tray')   # made by sound.py and the engine's mixer
WEAK = set('a an the his her its their your my our this that of to in on at by for from with and but so or as was is are it he she they who than'.split())
FILLER = ('did you know', 'in this video', "let's dive", 'lets dive', 'welcome back', 'have you ever wondered', 'basically', 'fascinating', 'incredible', 'amazing')
SHAPES = {'case': ('case', 'Strange case'), 'belief': ('how-it-works', 'Wrong belief'), 'what-if': ('what-if', 'What if'), 'how-it-works': ('how-it-works', 'How it works'), 'journey': ('case', 'Journey'), 'true-event': ('true-event', 'True event'), 'comparison': ('what-if', 'Comparison')}   # name: (nearest starter, its heading in story.md)
STOP = WEAK | set('i me us them him what when where why how which if not no nor only just even every all one some any then there here do does did can could would will has have had been being than too very into onto over under up down out off about after before through while'.split())
RISES = ('riser', 'heartbeat', 'creak', 'rumble', 'inhale', 'clock', 'drone')   # sounds that make people wait for something
words = lambda s: re.findall(r"[a-z0-9']+", s.lower())
bare = lambda w: re.sub(r"[^a-z0-9']", '', w.lower())   # one spoken word as Wd() in timing.js matches it: "X-ray" is "xray"
beats = lambda F: [(i, j, b) for i, s in enumerate(F.get('scenes', [])) for j, b in enumerate(s.get('beats', []))]
as_list = lambda x: x if isinstance(x, list) else [x] if x else []

def ideas(s):
    """the words that carry meaning, cut short so that "boil" and "boiling" match"""
    return {w[:5] for w in words(s) if w not in STOP and len(w) > 2}

def starter_lines():
    return {b['say'] for f in (SKILL / 'template').glob('*.json') for _, _, b in beats(json.loads(f.read_text())) if b.get('say')}

def sheet(name, shape):
    """the one-page story.md of a new project, with the order of its shape taken from the guide"""
    m = re.search(r'\*\*' + SHAPES[shape][1] + r'\.\*\* (.*?)\*(.+?)\*', (SKILL / 'references/story.md').read_text())
    return (SKILL / 'template/story.md').read_text().replace('{name}', name).replace('{shape}', SHAPES[shape][1].lower()).replace('{order}', f'{m[1].strip()} Order: {m[2]}')

BLANK = re.compile(r'(?<=[:|]) \.\.\.(?= \||\s*$)', re.M)   # an answer not given yet
def key_of(F): return hashlib.md5(json.dumps(F.get('scenes'), sort_keys=True).encode()).hexdigest()[:8]
def key_of_thing(c): return hashlib.md5(json.dumps({k: v for k, v in c.items() if k not in ('at', 'hidden', 'turn', 'fill', 'stick', 'run', 'flow', 'size')}, sort_keys=True).encode()).hexdigest()[:8]

def turn(P, F):
    """(whose turn, what is missing), worked out from the project's files alone"""
    m = P / 'story.md'; parts = dict(re.findall(r'^## (\d)\..*?\n(.*?)(?=^## |\Z)', m.read_text(), re.S | re.M)) if m.exists() else {}; open_ = lambda *k: [f'story.md part {q} ' + ('is missing' if q not in parts else 'still has open places (...)') for q in k if q not in parts or BLANK.search(parts[q])]
    old = starter_lines(); own = [b.get('say') not in old for _, _, b in beats(F) if b.get('say')]; k = key_of(F); have = lambda n: [] if (P / n).exists() else [f'{n} is missing']
    if w := open_('1', '2', '3') + have('research.json') + ([] if len(F.get('sources', [])) > 1 and F.get('sources') not in [json.loads(f.read_text()).get('sources') for f in (SKILL / 'template').glob('*.json')] else ['"sources" in film.json: two or more of this film\'s own']): return 'Researcher', w
    if w := open_('4', '5', '6') + have('script.json') + ([] if own and all(own) else [f'{own.count(False)} lines of film.json are still the starter\'s' if own else 'film.json has no lines']): return 'Scriptwriter', w
    import director_check
    if w := open_('7') + director_check.check(P): return 'Director', w   # the logic lock: film.py final waits for it too
    built = {n: c for s in F.get('scenes', []) for n, c in s.get('cast', {}).items() if c.get('is') in ('build', 'custom') and 'is_' not in c}; seen = lambda n, c: (q := P / f'review/object-{n}.txt').exists() and q.read_text() == key_of_thing(c)
    if not any(s.get('cast') or s.get('world') for s in F.get('scenes', [])): return 'Look-Dev', ['film.json has no world or cast yet']
    if w := [f'{n}: not looked at since it changed (film.py object {P.name} {n})' for n, c in built.items() if not seen(n, c)]: return 'Look-Dev', w
    if w := name_problems(F) + field_problems(F): return 'Animator', w
    if not (P / f'review/analysis-{k}.md').exists(): return 'Animator', [f'review/analysis-{k}.md']
    if not (P / f'review/critic-{k}.md').exists(): return 'Critic', [f'review/critic-{k}.md']
    n = len(list((P / 'review').glob('critic-*.md'))); return 'Done', [f'the critic has seen {n} version{"s" * (n > 1)}. ' + ('Compare the story told back with yours. Fix what several people name, or go on to film.py preview.' if n < 2 else 'Stop changing: make film.py preview and let the user decide what is left.')]

def unpack(F):
    """{"is": "ready", "model": "bread"} is a finished object from overlay/ready.json"""
    R = json.loads((SKILL / 'overlay/ready.json').read_text()); bad = []
    for s in F.get('scenes', []):
        for n, c in s.get('cast', {}).items():
            if c.get('is') not in ('ready', 'stream'): continue
            if c.get('model') in R: c.update(is_='ready', **{'is': 'stream' if c['is'] == 'stream' else 'build', 'parts': R[c['model']]['parts']})
            else: bad.append(f'{n}: no ready object "{c.get("model")}". There are: {", ".join(R)}')
    return bad

def cards_of(): return dict(re.findall(r'^## ([A-Z][\w -]+)\n(.*?)(?=^## |\Z)', (SKILL / 'references/crew.md').read_text(), re.S | re.M))

# what one role needs: (sections of references/story.md, other files to open, files of the project it is handed)
BRIEF = {'researcher': ('123', 'science.md', 'story.md film.json'), 'scriptwriter': ('245678', '', 'story.md research.json film.json'), 'director': ('', 'visuals.md film-file.md', 'story.md research.json script.json film.json'),
         'look-dev': ('', 'build-real.md film-file.md', 'director_plan.json film.json'), 'animator': ('', 'film-file.md sound.md viewers.md', 'director_plan.json film.json'), 'critic': ('', '', 'review/mute.jpg, then review/scroll.txt')}

def brief(P, job):
    """one job's card with only the parts of the guides it needs: for whoever does that job, yourself or a fresh helper"""
    job = job.lower()
    if job not in BRIEF: sys.exit('which job? film.py brief <name> ' + ' | '.join(f'"{j}"' for j in BRIEF))
    secs, refs, hand = BRIEF[job]; card = next(v for k, v in cards_of().items() if k.lower() == job); guide = re.findall(r'^## (\d)\.(.*?)(?=^## |\Z)', (SKILL / 'references/story.md').read_text(), re.S | re.M)
    print(f'You are the {job} of this film. Do this one job and nothing else, then stop and report in a few lines.\nProject folder: {P}\nTool: python {SKILL / "scripts/film.py"} <command> {P.name}   (run it from {STUDIO.parents[2] if STUDIO else "the repository"})\nYou are handed: {hand}\n')
    print(card.strip())
    if refs: print('\nOpen only these guides: ' + ', '.join(str(SKILL / 'references' / r) for r in refs.split()))
    for n, body in guide:
        if n in secs: print(f'\n## {n}.{body.rstrip()}')

def crew(P, F):
    who, w = turn(P, F); cards = cards_of()
    print(f'NEXT: {who}'); print('\n'.join('- missing: ' + x if who != 'Done' else '- ' + x for x in w)); print(f'\nProject: {P}\nKey of this version: {key_of(F)}\n\n{cards.get(who, "").strip()}')

def story_notes(F):
    """advice, never a gate: the story decides its own length, order, number of shots and rhythm. Each note says what to look at, not what to do"""
    out = []; B = beats(F); say = [b['say'] for _, _, b in B if b.get('say')]; text = ' '.join(say)
    for k, why in (('remember', 'the one sentence a viewer should repeat to a friend'), ('question', 'what the first seconds make people want to know, and the last seconds answer')):
        if len(words(str(F.get(k, '')))) < 3: out.append(f'"{k}" is empty: {why}')
    if len(F.get('sources', [])) < 2: out.append('fewer than two "sources": can every fact be checked?')
    for f in FILLER:
        if f in text.lower(): out.append(f'filler: "{f}"')
    if B:
        b0 = B[0][2]; ws = [bare(w) for w in b0.get('say', '').split()]; early = lambda e: (e.get('on', 0) if isinstance(e.get('on', 0), (int, float)) else next((k * .35 for k, w in enumerate(ws) if w.startswith(bare(e['on']))), 9)) <= 1
        if not (b0.get('do') or b0.get('sfx') or b0.get('hit')) or not any(early(x) for x in b0.get('do', []) + b0.get('sfx', []) + as_list(b0.get('hit'))): out.append('nothing moves or sounds in the first second: is the strangest picture of the story on frame 1?')
    for i, j, b in B:
        t = f'scene {i + 1} beat {j + 1}'
        if len(words(b.get('see', ''))) < 4: out.append(f'{t}: "see" is empty: what does someone with the sound off understand here?')
        if b.get('say') and not (b.get('do') or b.get('cam') or b.get('big')): out.append(f'{t}: the picture does not change while this line is spoken; right for a held moment, dull otherwise')
        elif b.get('say') and not (b.get('do') or b.get('big') or b.get('hit') or any(c.get(k) for c in F['scenes'][i].get('cast', {}).values() for k in ('run', 'on', 'orbit'))): out.append(f'{t}: only the camera moves while this line is spoken; what does somebody or something DO here?')
    if len(B) > 2:
        key = ideas(F.get('remember', '')); first = B[0][2].get('say', ''); told = ideas(first) & key
        if len(told) * 2 > len(key) > 0 or re.search(r"\b(because|that's why|the reason)\b", first.lower()): out.append('the first line gives the answer away: show the effect, keep the cause for later')
        for (i, j, a), (k, l, b) in zip(B, B[1:]):
            x, y = ideas(a.get('see', '')), ideas(b.get('see', ''))
            if min(len(x), len(y)) > 2 and len(x & y) > .7 * min(len(x), len(y)): out.append(f'scene {i + 1} beat {j + 1} and scene {k + 1} beat {l + 1}: both pictures say the same thing; join them or show something new')
        H = [(h.get('amount', 1) * h.get('gain', 1), n) for n, (_, _, b) in enumerate(B) for h in as_list(b.get('hit')) for h in [h if isinstance(h, dict) else {}] if n]
        if not re.search(r'\b(but|so|until|except|instead)\b', text.lower()): out.append('no line turns with "but", "so" or "until": is it a story or a list of facts?')
        if not any(c.get('is') == 'person' for s in F['scenes'] for c in s.get('cast', {}).values()) and not re.search(r'\byour?\b', text.lower()): out.append('nobody is in this film: does the viewer see who it happens to, or how big things are?')
        if not H: out.append('no "hit" after the first line: which moment is the biggest, and does anyone feel it?')
        else:
            n = max(H)[1]; near = [b for _, _, b in B[n - 1:n + 1]]
            if not any(b.get('quiet') or 'music' in b or b.get('gap', 0) >= .3 or any(r in str(x.get('play', '')) for r in RISES for x in b.get('sfx', [])) for b in near): out.append(f'scene {B[n][0] + 1} beat {B[n][1] + 1}: the biggest moment arrives without a build-up; try "quiet", a riser or a held breath just before it')
        end = ideas(' '.join(say[-max(2, len(say) // 3):]))
        if key and len(end & (key | ideas(F.get('question', '')))) < 2: out.append('the last lines do not seem to answer the question; does a viewer leave knowing it?')
    return out

EVENT = set('who act on over delay sfx gain part'.split()); CAM = set('look size from on cut push shift set over delay eye chase move'.split()); BEAT = set('required_label say see cam do sfx hit quiet music big tag key gap pace captions slow split callout atmosphere'.split()); NEEDS_TO = ('colour', 'move', 'travel', 'turn', 'tilt', 'pose', 'face', 'look')
def action_fields():
    """what each action reads, taken from the engine itself so the list is never out of date"""
    s = (SKILL / 'overlay/film.js').read_text(); a = s.index('const VERBS'); s = s[a:s.index('const kindOf', a)]; M = list(re.finditer(r'(\w+): \[[\d.]+, \(', s)); out = {}
    for m, n in zip(M, M[1:] + [None]): out.setdefault(m[1], set()).update(re.findall(r'\be\.(\w+)', s[m.end():n.start() if n else None]))
    out['touch'] |= set(re.findall(r'\be\.(\w+)', next(l for l in (SKILL / 'overlay/film.js').read_text().split('\n') if re.search(r'const hold =', l)))); return out

def label_problems(F):
    """text on the picture besides the captions: each one is asked for, and there are two at most"""
    L = [(i, j, b, k) for i, j, b in beats(F) for k in ('tag', 'big', 'callout') for _ in as_list(b.get(k))]
    out = [f'scene {i + 1} beat {j + 1}: stray "{k}" label: cut it, or mark the beat "required_label": true' for i, j, b, k in L if b.get('required_label') is not True]
    return out + ([f'{len(L)} text labels, at most 2 in a film'] if len(L) > 2 else [])

def field_problems(F):
    """a wrong field name is silently ignored by the engine, so the picture just does nothing: say it here"""
    out, V = [], action_fields()
    for i, s in enumerate(F.get('scenes', [])):
        for n, c in s.get('cast', {}).items():
            if 'turn' in c and not isinstance(c['turn'], (int, float)): out.append(f'scene {i + 1}: {n}: "turn" of a whole object is one number of degrees; three numbers are only for the parts of a build')
    for i, j, b in beats(F):
        t = f'scene {i + 1} beat {j + 1}'
        for k in set(b) - BEAT: out.append(f'{t}: a beat has no "{k}"; use {", ".join(sorted(BEAT))}')
        for c in as_list(b.get('cam')):
            L = c.get('look'); cast = F['scenes'][i].get('cast', {}); L = L if isinstance(L, list) and L and isinstance(L[0], str) else [L] if isinstance(L, str) else []
            for q in L:
                if q.split('.')[0] not in cast: out.append(f'{t}: the camera looks at "{q}", which is not in the cast: {", ".join(cast)}')
            for k in set(c) - CAM: out.append(f'{t}: "cam" has no "{k}"; use {", ".join(sorted(CAM))}')
        for e in b.get('do', []) + [x for c in as_list(b.get('cam')) for x in c.get('set', [])]:
            if e.get('act') not in V: out.append(f'{t}: no action "{e.get("act")}"; use {", ".join(sorted(V))}'); continue
            for k in set(e) - EVENT - V[e['act']]: out.append(f'{t}: "{e["act"]}" has no "{k}"; it takes {", ".join(sorted(V[e["act"]])) or "nothing more"}')
            if e['act'] in NEEDS_TO and 'to' not in e: out.append(f'{t}: "{e["act"]}" needs "to"')
    return out

def name_problems(F, shared=None):
    """names, words and files the runner will need"""
    out = []
    for i, s in enumerate(F.get('scenes', [])):
        cast = s.get('cast', {})
        if s.get('beats') and not s['beats'][0].get('cam'): out.append(f'scene {i + 1}: the first beat needs "cam"')
        poses = re.findall(r'^  (\w+):', (t := (SKILL / 'overlay/person.js').read_text())[t.index('POSES = {'):], re.M)
        for n, c in cast.items():
            if c.get('is') == 'person' and c.get('pose', 'stand') not in poses[:poses.index('walk') + 1]: out.append(f'{n}: no pose "{c["pose"]}". There are: {", ".join(poses[:poses.index("walk") + 1])}')
        if shared:
            for n, c in cast.items():
                f = {'person': f"cast/{c.get('model')}.glb", 'prop': f"props/{c.get('model')}/model.gltf"}.get(c.get('is'))
                if c.get('is') == 'custom' and not (STUDIO / 'projects' / f"{F.get('_dir', '')}/things/{c.get('file')}.js").exists(): out.append(f"{n}: things/{c.get('file')}.js is missing in the project folder")
                if f and not (shared / f).exists(): out.append(f'{n}: assets {f} missing (' + ('make_character.py' if c['is'] == 'person' else 'fetch_assets.py prop') + f" {c.get('model')})")
        for j, b in enumerate(s.get('beats', [])):
            t, ws = f'scene {i + 1} beat {j + 1}', [bare(w) for w in b.get('say', '').split()]
            for e in as_list(b.get('cam')) + [x for c in as_list(b.get('cam')) for x in c.get('set', [])] + b.get('do', []) + b.get('sfx', []) + as_list(b.get('big')) + [{'on': h} if isinstance(h, str) else h for h in as_list(b.get('hit'))]:
                on = e.get('on')
                if isinstance(on, str) and not any(w.startswith(bare(on)) for w in ws): out.append(f'{t}: "on": "{on}" is not a word in its line')
                if 'who' in e and e['who'].split('.')[0] not in cast: out.append(f'{t}: "{e["who"]}" is not in the cast')
                if shared and isinstance(e.get('play'), str) and e['play'] not in LAYERED and not (shared / 'sfx' / f"{e['play']}.wav").exists(): out.append(f"{t}: no sound called {e['play']}")
    return out

STAKE = re.compile(r'(\d|danger|dead|death|die|kill|broke|break|burn|poison|blood|bleed|pain|crash|hurt|skull|air$|safe|save|fifty|hundred|thousand|million|twenty|never|wrong)')

def chunks(line, key=None):
    """caption text: one to three words that belong together, never across punctuation, never ending on a small word; "*" marks the one yellow word of the sentence"""
    W = line.split(); out, cur = [], []; clean = lambda w: re.sub(r"[^a-z0-9']", '', w.lower())
    for i, w in enumerate(W):
        cur.append(w); stop = re.search(r'[,.?!:;]$', w); nxt = W[i + 1] if i + 1 < len(W) else ''; full = len(cur) >= 3 or len(' '.join(cur + [nxt])) > 17
        if stop or not nxt: out.append(cur); cur = []
        elif full:
            keep = []
            while len(cur) > 1 and clean(cur[-1]) in WEAK: keep.insert(0, cur.pop())
            out.append(cur); cur = keep
    for i in range(len(out) - 1, 0, -1):   # no lonely last word
        if len(out[i]) == 1 and len(out[i - 1]) < 3 and not re.search(r'[,.?!:;]$', out[i - 1][-1]) and len(' '.join(out[i - 1] + out[i])) <= 18: out[i - 1] += out.pop(i)
    k = next((i for i, w in enumerate(W) if key and clean(w).startswith(clean(key))), None)
    if k is None: k = next((i for i, w in enumerate(W) if STAKE.match(clean(w))), None)   # a number, a harm or a safety word, or nothing
    n = 0; res = []
    for c in out: res.append(' '.join(('*' if n + q == k else '') + w for q, w in enumerate(c))); n += len(c)
    return ' | '.join(res)

def write_script(P, F):
    L = [{'text': b['say'], 'caps': chunks(b['say'], b.get('key')), **({'gap': b['gap']} if 'gap' in b else {}), **({'pace': b['pace']} if 'pace' in b else {})} for _, _, b in beats(F) if b.get('say')]
    v = F.get('voice', {})
    old = json.loads((P / 'script.json').read_text()).get('lines', []) if (P / 'script.json').exists() else []   # keep the Scriptwriter's claim for each line
    claim = {l.get('say', l.get('text')): l['claim'] for l in old if 'claim' in l}
    L = [{**l, 'claim': claim[l['text']]} if l['text'] in claim else l for l in L]
    (P / 'script.json').write_text(json.dumps({'title': F.get('title', P.name), 'voice': v.get('name', 'blend'), 'speed': v.get('speed', 0.82), 'lead': v.get('lead', 0.1), 'outro': 0.05 if F.get('loop') else v.get('outro', 0.4), 'loop': bool(F.get('loop')), 'gap': v.get('gap', 0.18),
        'music': F.get('music', 'bed_documentary'), 'lines': L}, indent=1))

BLUR = '''    const RATE = +(new URLSearchParams(location.search).get('fps') || 30);
    OP.draw = BLUR < 2 ? draw : (t) => { const n = window.__blur ? window.__blur(t, RATE, BLUR) : BLUR; if (n < 2) return draw(t); window.__capT = t; for (let i = 0; i < n; i++) { const u = t + (i / n - 0.5) * 0.5 / RATE; draw(window.__sameShot ? window.__sameShot(t, u) : u); XX.globalAlpha = 1 / (i + 1); XX.drawImage(cv, 0, 0); } MAIN.setTransform(1, 0, 0, 1, 0, 0); MAIN.globalAlpha = 1; MAIN.drawImage(acc, 0, 0); window.__capT = undefined; };'''

def sync(P):
    for f in [*(SKILL / 'overlay').glob('*.js'), SKILL / 'overlay/ready.json']: shutil.copy(f, P / 'src/core' / f.name)
    post_chain(P)
    shutil.copy(SKILL / 'template/shots.js', P / 'src/shots.js'); m = P / 'src/main.js'; t = m.read_text()   # motion blur: only where something moves fast, never across a cut, as long as half a picture
    m.write_text(re.sub(r'(    const RATE = .*\n)?    OP\.draw = BLUR < 2.*', lambda _: BLUR, t).replace(' drawCaption(t);', ' drawCaption(window.__capT ?? t);'))   # words stay sharp
    m = P / 'src/core/captions.js'; m.write_text(m.read_text().replace(*CAPEND).replace('ctx.translate(540, CAP.y)', 'ctx.translate(540, window.__capY?.(c.s) ?? CAP.y)'))
    m = P / 'tools/capture.mjs'; t = capture_patch(m.read_text()); m.write_text(t if NOHANG[1] in t else t.replace(*NOHANG))
    m = P / 'src/core/moods.js'; t = m.read_text()
    if 'MOODS' not in t: m.write_text(t.replace('t * f * 2.7', 't * f * 0.43') + '\nexport { P as MOODS };\n')   # a tremble no picture rate can show only flickers

# the new post chain: the pinned libraries, the import map, and main.js takes its engine from postfx.js
IMPORTS = ('"three/addons/":"./vendor/addons/"', '"three/addons/":"./vendor/addons/","three/examples/jsm/":"./vendor/addons/","postprocessing":"./vendor/libs/postprocessing.js","n8ao":"./vendor/libs/n8ao.js","three-good-godrays":"./vendor/libs/three-good-godrays.js"')
ENGINE = ("import { makeEngine, RES, AA } from './core/engine.js';", "import { RES, AA } from './core/engine.js';\nimport { makeEngine } from './core/postfx.js';")

# without a GPU: a real window on a virtual screen with Mesa's llvmpipe, much faster than headless SwiftShader; with GPU=1: Vulkan
CHROME_RUN = '''const soft = !!process.env.SOFTWARE_GL;   // cinematic-studio
  const argv = [soft ? '--use-angle=gl' : '--headless=new', ...(process.env.GPU === '1' ? ['--use-angle=vulkan', '--enable-features=Vulkan'] : []), '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--window-size=1080,1920', '--ignore-gpu-blocklist', ...(process.env.ALLOW_SWIFTSHADER === '1' ? ['--enable-unsafe-swiftshader'] : []), ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'];
  const chrome = soft ? spawn('xvfb-run', ['-a', '-s', '-screen 0 1920x2160x24', CHROME, ...argv], { stdio: 'ignore', detached: true, env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1' } }) : spawn(CHROME, argv, { stdio: 'ignore' });
  chrome.on('error', (e) => { console.error(`cannot start ${soft ? 'xvfb-run (install xvfb, or set GPU=1)' : CHROME}: ${e.message}`); process.exit(1); });
  const kill = (sig) => { try { soft ? process.kill(-chrome.pid, sig) : chrome.kill(sig); } catch {} };   // the whole group: xvfb-run, its screen and the browser
  process.on('exit', () => kill('SIGTERM'));'''
# the picture must not come from SwiftShader unless asked for
WHICH_GL = '''const gpu = await ev("(() => { const g = document.createElement('canvas').getContext('webgl2'); return String(g?.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)) })()");
  if (/SwiftShader|^undefined|^null/.test(gpu) && process.env.ALLOW_SWIFTSHADER !== '1') { kill('SIGKILL'); throw new Error(`renderer is "${gpu}", not llvmpipe or a GPU: install xvfb and Mesa, or set ALLOW_SWIFTSHADER=1`); }
  '''

def capture_patch(t):
    if '// cinematic-studio' in t: return t
    t, a = re.subn(r"const chrome = spawn\(CHROME, \['--headless=new'.*?\{ stdio: 'ignore' \}\);", lambda _: CHROME_RUN, t, flags=re.S)
    t, b = re.subn(r"(const close = \(\) => \{ try \{ ws\.close\(\); \} catch \{\} )chrome\.kill\('SIGKILL'\); setTimeout\(\(\) => \{", lambda m: WHICH_GL + m[1] + "kill('SIGTERM'); setTimeout(() => { kill('SIGKILL');", t)
    if (a, b) != (1, 1): raise SystemExit('patch failed: capture.mjs (different zip version?)')
    return t

def post_chain(P):
    from fetch_libs import fetch
    shutil.copytree(fetch(STUDIO), P / 'vendor/libs', dirs_exist_ok=True)
    from setup import patch
    patch(P / 'index.html', *IMPORTS); patch(P / 'src/main.js', *ENGINE)

def software_gl(e): return e.get('GPU') != '1' and sys.platform == 'linux'

# a browser killed for memory never answers: fail instead of waiting for ever
NOHANG = ('pend.set(i, { res, rej });', "pend.set(i, { res, rej }); setTimeout(() => pend.has(i) && (console.error('the browser stopped answering (out of memory?): run again with JOBS=1'), process.exit(1)), 300000).unref();")

CAPEND = ('end = T.lines[c.line].end + 0.1;', 'end = Math.min(T.lines[c.line].end + 0.1, (T.lines[c.line + 1]?.start ?? 1e9) - 0.07);')   # a caption must not spill over the cut into the next shot

def run(cmd, P, **env):
    e = {**os.environ, **env}
    if not e.get('CHROME') and Path('/opt/pw-browsers/chromium').exists(): e['CHROME'] = os.path.realpath('/opt/pw-browsers/chromium')
    if software_gl(e): e['SOFTWARE_GL'] = '1'
    r = subprocess.run([str(c) for c in cmd], cwd=P, env=e, text=True, capture_output=True)
    if r.returncode or 'boot failed' in r.stderr: raise SystemExit((r.stdout + r.stderr)[-1800:])
    return r.stdout

PREVIEW = '&res=0.45&aa=2&shadow=1024&blur=3'

def film_video(P, out, qs, fps, draft, a=0, b=None):
    """render in parallel slices (one browser each), then join them with the sound"""
    dur = json.loads((P / 'data/lines.json').read_text())['duration']; n = max(1, int(os.environ.get('JOBS', 2))); b = min(b or dur, dur); f0, frames = round(a * fps), round((b - a) * fps); cut = [(f0 + round(i * frames / n)) / fps for i in range(n + 1)]
    env = {**os.environ, 'QS': f'{qs}&fps={fps}', 'FPS': str(fps)}; env.setdefault('CHROME', os.path.realpath('/opt/pw-browsers/chromium'))
    if software_gl(env): env['SOFTWARE_GL'] = '1'
    tmp = P / f"renders/parts-{Path(out).stem}"; tmp.mkdir(parents=True, exist_ok=True); parts = [tmp / f'p{i}.mp4' for i in range(n)]
    ps = [subprocess.Popen(['node', 'tools/capture.mjs', 'video', str(parts[i]), str(cut[i]), str(cut[i + 1])] + (['--draft'] if draft else []), cwd=P, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for i in range(n)]
    logs = [p.communicate()[0] for p in ps]
    for p, l in zip(ps, logs):
        if p.returncode: raise SystemExit(l[-1500:])
    (tmp / 'list.txt').write_text(''.join(f"file '{p}'\n" for p in parts))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', tmp / 'list.txt', '-ss', str(cut[0]), '-i', P / 'data/mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], check=True)

def sound(P): run(['node', 'tools/capture.mjs', 'cues'], P, QS='&res=0.1&aa=0'); print(run([sys.executable, SKILL / 'scripts/sound.py', '.'], P).strip())

def mute(P, F):
    from PIL import Image
    dur = json.loads((P / 'data/lines.json').read_text())['duration']; T = [round((i + .5) * dur / 20, 2) for i in range(20)]
    run(['node', 'tools/capture.mjs', 'frames', 'review/mute', ','.join(map(str, T))], P, QS='&res=0.5&nocaps=1'); S = Image.new('RGB', (7 * 300, 3 * 533))
    for i, t in enumerate(T): S.paste(Image.open(P / f'review/mute/t{t:.2f}.jpg').resize((300, 533)), (i % 7 * 300, i // 7 * 533))
    S.save(P / 'review/mute.jpg', quality=90); print(P / 'review/mute.jpg')
    L = json.loads((P / 'data/lines.json').read_text())['lines']; R = [[round(a + d, 2) for d in (0.15, (b - a) * 0.4, (b - a) * 0.7, max(0.2, b - a - 0.1))] for a, b in zip([l['start'] for l in L], [l['start'] for l in L[1:]] + [dur])]
    T = [t for r in R for t in r]; run(['node', 'tools/capture.mjs', 'frames', 'review/beats', ','.join(map(str, T))], P, QS='&res=0.4&nocaps=1'); S = Image.new('RGB', (4 * 270, len(R) * 480))
    from PIL import ImageDraw
    for i, r in enumerate(R):
        for j, t in enumerate(r):
            im = Image.open(P / f'review/beats/t{t:.2f}.jpg').resize((270, 480)); ImageDraw.Draw(im).text((6, 6), f'row {i + 1}', fill='white', stroke_width=2, stroke_fill='black'); S.paste(im, (j * 270, i * 480))
    k = key_of(F); S.save(P / 'review/beats.jpg', quality=90); print(P / 'review/beats.jpg'); print(f'For honest viewers: give ONLY review/beats.jpg to a fresh helper who knows nothing of the film. Ask it to write review/seen-{k}.txt with exactly {len(R)} lines, line N saying plainly what row N shows happening (what moves, falls, touches, breaks, how big things look). No guessing at the story.')

def cuts_of(P): return json.loads(run(['node', 'tools/capture.mjs', 'eval', '__film.cuts()'], P, QS='&res=0.1&aa=0'))

def show_all():
    """everything a film file can name, read from the folders and the engine itself"""
    S = STUDIO / 'assets/shared'; names = lambda d, g: sorted(p.stem if p.is_file() else p.name for p in (S / d).glob(g)); s = (SKILL / 'overlay/film.js').read_text(); o = (SKILL / 'overlay/objects.js').read_text(); n = (SKILL / 'overlay/lands.js').read_text(); keys = lambda t, a, b: re.findall(r'^  (\w+): ', t[t.index(a):t.index(b, t.index(a))], re.M)
    row = lambda k, v: print(f'{k}: {" ".join(v)}'); row('people', names('cast', '*.glb')); row('props on disk (more: fetch_assets.py props <word>)', names('props', '*')); row('skies on disk (more: fetch_assets.py skies <word>)', names('hdri', '*.hdr')); row('music', [f'assets/music/{p.name}' for p in sorted((S / 'music').glob('*'))])
    print('finished objects, {"is": "ready", "model": ...}:'); [print(f'  {k}: {v["about"]}') for k, v in json.loads((SKILL / 'overlay/ready.json').read_text()).items()]
    row('worlds', ['studio', 'room', 'place', 'micro', 'space', 'car', 'clinic', 'body'] + re.findall(r'\w+', n[n.index('LANDS = {') + 9:n.index('};', n.index('LANDS = {'))])); row('sprays', keys((SKILL / 'overlay/spray.js').read_text(), 'SPRAYS = {', '\n};')); row('other objects', ['planet', 'stream', 'lock', 'helmet', 'water', 'crowd', 'skinblock', 'scalpel', 'fog']); row('parts for "build"', keys(o, 'const FORMS = {', '\n};')); row('"mat"', ['glass', 'glow'] + re.findall(r'(\w+): \[', o[o.index('const LOOKS'):o.index('\n};', o.index('const LOOKS'))]))
    kinds = {}; [kinds.setdefault(x.split('-')[0], []).append(x) for x in names('sfx', '*.wav')]; print('sounds:'); [print('  ' + ' '.join(v)) for v in kinds.values()]; print('  made by the mixer: ' + ' '.join(LAYERED))

def show_object(P, F, n):
    """a thing nobody would recognise here will not be recognised in the film"""
    from PIL import Image, ImageDraw
    c = next((s['cast'][n] for s in F['scenes'] if n in s.get('cast', {})), None)
    if not c: sys.exit(f'no "{n}" in the cast: {", ".join(sorted({k for s in F["scenes"] for k in s.get("cast", {})}))}')
    if c['is'] == 'person' or 'of' in c: sys.exit('this is for objects; use look for people and what is inside them')
    c = {k: v for k, v in c.items() if k not in ('stick', 'hidden', 'orbit', 'run', 'flow', 'fill')}; acts = lambda *a: any(e.get('who', '').split('.')[0] == n and e['act'] in a for _, _, b in beats(F) for e in b.get('do', []) + [x for k in as_list(b.get('cam')) for x in k.get('set', [])])
    parts = json.dumps(c); two = '"to": [' in parts; machine = '"spin"' in parts or '"flow"' in parts or acts('run', 'flow')
    V = [('as it stands', [28, 14], 0, 0), ('front', [0, 4], 0, 0), ('side', [88, 6], 0, 0), ('from above', [35, 55], 0, 0), ('fill 1', [28, 14], 1, 0), ('fill 1, front', [0, 4], 1, 0)] + ([('fill 2', [28, 14], 2, 0)] if two else []) + ([('running', [28, 14], 2 if two else 1, 1), ('a moment later', [28, 14], 2 if two else 1, 1)] if machine else [])
    cams = [{'look': n, 'size': 'fit', 'from': v[1], 'on': round(i * .5, 2), 'cut': True, 'over': 0} for i, v in enumerate(V)]; do = [{'who': n, 'act': 'fill', 'amount': v[2], 'on': round(i * .5, 2), 'over': 0, 'sfx': False} for i, v in enumerate(V)] + ([{'who': n, 'act': a, 'on': round((len(V) - 2) * .5, 2), 'over': 0, 'sfx': False} for a in ('run', 'flow')] if machine else [])
    if c['is'] not in ('build', 'custom', 'water', 'crowd', 'lock', 'helmet', 'planet', 'skinblock'): do = []; V = V[:4]; cams = cams[:4]
    (P / 'review').mkdir(exist_ok=True); (P / 'review/object.json').write_text(json.dumps({'scenes': [{'world': {'is': 'workshop'}, 'sharp': True, 'cast': {n: c}, 'beats': [{'see': 'the object', 'cam': cams, 'do': do}]}]}))
    if not (P / 'data/lines.json').exists(): (P / 'data').mkdir(exist_ok=True); (P / 'data/lines.json').write_text('{"duration": 8, "lines": []}'); (P / 'data/words.json').write_text('[]')
    T = [round(i * .5 + (.05 if i % 2 else .3), 2) for i in range(len(V))]; from concurrent.futures import ThreadPoolExecutor; Q = '&nocaps=1&film=review/object.json'
    with ThreadPoolExecutor(3) as pool:
        J = [pool.submit(run, ['node', 'tools/capture.mjs', 'frames', 'review/object', ','.join(map(str, T[i::2]))], P, QS='&res=0.6&aa=2' + Q) for i in range(2)]; R = json.loads(run(['node', 'tools/capture.mjs', 'eval', f'[0.3, {T[4] if do else 0.3}].map(t => __film.alone({json.dumps(n)}, t))'], P, QS='&res=0.1&aa=0' + Q)); [j.result() for j in J]
    (P / f'review/object-{n}.txt').write_text(key_of_thing(next(s['cast'][n] for s in F['scenes'] if n in s.get('cast', {}))))
    cols = -(-len(T) // 2); S = Image.new('RGB', (cols * 420, 2 * 747))
    for i, t in enumerate(T):
        im = Image.open(P / f'review/object/t{t:.2f}.jpg').resize((420, 747)); ImageDraw.Draw(im).text((8, 8), V[i][0], fill='white', stroke_width=2, stroke_fill='black', font_size=26); S.paste(im, (i % cols * 420, i // cols * 747))
    o = P / f'review/object-{n}.jpg'; S.save(o, quality=90); r = R[0]; print(o); print(f"{r['parts']} parts, {' x '.join(map(str, r['size']))} m (wide, high, deep); lowest point {r['from'][1]} m")
    bad = [f"{q['who']} is under the floor (down to {q['y']} m): raise the whole object, its \"at\" is its middle" for x in R for q in x['low']] + [f'{k or "a part"} at {xyz} touches nothing: does it hang in the air?' for k, *xyz in r['loose']]
    print('\n'.join('- ' + b for b in dict.fromkeys(bad)) or 'EVERY PART IS HELD AND ABOVE THE FLOOR'); print('Look at the picture: would a stranger name this thing without a label? What is missing next to a real photo of it?')

def same_view(a, b):
    """two camera states (__film.probe) that a viewer would call the same picture"""
    far = lambda p, q: sum((x - y) ** 2 for x, y in zip(p, q)) ** .5; h = max(a['h'], b['h'])
    return far(a['camera'], b['camera']) < .3 * h and far(a['aim'], b['aim']) < .15 * h and min(a['h'], b['h']) > .75 * h

def repeats(P, F, C):
    """shots that show the viewer a picture already seen. With "loop" the last may repeat the first"""
    mid = [round((a + b) / 2, 2) for a, b in zip(C, C[1:])]
    S = json.loads(run(['node', 'tools/capture.mjs', 'eval', '(' + json.dumps(mid) + ').map(t => __film.probe(t))'], P, QS='&res=0.1&aa=0'))
    worlds = [s.get('world', {}).get('is', 'studio') for s in F['scenes']]; starts = json.loads(run(['node', 'tools/capture.mjs', 'eval', '__film.scenes()'], P, QS='&res=0.1&aa=0'))
    w = [worlds[max(i for i, s in enumerate(starts) if s <= t)] for t in mid]; out = []
    for j in range(len(mid)):
        if F.get('loop') and j == len(mid) - 1: continue
        i = next((i for i in range(j) if S[i] and S[j] and w[i] == w[j] and same_view(S[i], S[j])), None)
        if i is not None: out.append(f'shot {j + 1} ({mid[j]}s) shows the same view as shot {i + 1}: change side, height or distance, or show something else')
    return out

def loop_check(P, F, dur):
    """the last frame beside the first: a loop is seamless when they match"""
    from PIL import Image, ImageChops, ImageStat
    T = [0.0, round(dur - 1 / 30, 3)]; run(['node', 'tools/capture.mjs', 'frames', 'review/loop', ','.join(map(str, T))], P, QS='&res=0.6&nocaps=1')
    a, b = (Image.open(P / f'review/loop/t{t:.2f}.jpg').convert('RGB') for t in T)
    S = Image.new('RGB', (600, 533)); S.paste(b.resize((300, 533)), (0, 0)); S.paste(a.resize((300, 533)), (300, 0)); S.save(P / 'review/loop.jpg', quality=90)
    d = sum(ImageStat.Stat(ImageChops.difference(a.resize((90, 160)), b.resize((90, 160)))).mean) / 3; print(P / 'review/loop.jpg', f'(last | first) difference {d:.1f} of 255')
    miss = sorted(set(F['scenes'][0].get('cast', {})) ^ set(F['scenes'][-1].get('cast', {})))
    return [f'loop: the last picture does not run into the first (difference {d:.0f}, over 8). Give the last scene the same cast and settings as the first' + (f'; only in one of them: {", ".join(miss)}' if miss else '')] if d > 8 else []

def frames(P):
    """every frame of the preview: release gates (tone, renderer, still holds), one-frame pops, and numbered sheets of 60 to read by eye"""
    from PIL import Image, ImageDraw
    sys.path.insert(0, str(SKILL / 'scripts')); import frame_check, motion_check
    d = P / 'review/frames'; shutil.rmtree(d, ignore_errors=True); d.mkdir(parents=True); V = P / 'renders/preview.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-i', V, '-vf', 'scale=216:384', '-qscale:v', '3', d / '%05d.jpg'], check=True)
    F = sorted(d.glob('*.jpg')); G, fps = motion_check.pictures(V); S_ = frame_check.scene(P)
    bad, notes, m = frame_check.tone(frame_check.video_frames(V), 10, S_['cuts']); bad += frame_check.renderer_problems(S_['gl']) + motion_check.holds(G, fps); notes += motion_check.pops(G, fps)
    frame_check.contact_sheet(V, json.loads((P / 'data/lines.json').read_text())['lines'], P / 'review/qa_contact_sheet.png')
    for k in range(0, len(F), 60):
        S = Image.new('RGB', (10 * 216, 6 * 384))
        for i, f in enumerate(F[k:k + 60]):
            x = Image.open(f); q = ImageDraw.Draw(x); q.rectangle([0, 0, 58, 18], fill='black'); q.text((4, 3), f.stem, fill='yellow'); S.paste(x, (i % 10 * 216, i // 10 * 384))
        S.save(d / f'sheet-{k // 60:02d}.jpg', quality=88)
    print(f"{len(F)} frames, sheets: {d}/sheet-*.jpg; luma {m['luma']}, near black {m['black_pct']}%; {P / 'review/qa_contact_sheet.png'}")
    print('\n'.join('- ' + b for b in bad) or 'FRAMES OK'); print('\n'.join('- look at: ' + n for n in notes)); return bad

def join_db(x, sr):
    """loudness of the last and the first 50 ms: what the ear gets at the replay"""
    import numpy as np
    n = sr // 20; level = lambda s: 20 * float(np.log10(np.sqrt(np.mean(s.astype(float) ** 2)) + 1e-9)); return level(x[-n:]), level(x[:n])

def listen(P, F):
    """what the mix measures, and (with Earshot installed) what is in it"""
    from scipy.io import wavfile
    sr, x = wavfile.read(P / 'data/mix.wav'); x = x / 32768; r = json.loads((P / 'data/sound.json').read_text())
    print(f"{len(x) / sr:.2f} s, {r['lufs']:.1f} LUFS, range {r['range']:.1f}, true peak {r['peak']:.1f} dB, music {r['music_under']} dB under the voice")
    if F.get('loop'): a, b = join_db(x, sr); print(f'loop join: end {a:.0f} dB, start {b:.0f} dB' + (' - a jump the ear hears; match the music "level" of the last and first beat' if abs(a - b) > 12 else ''))
    print('cues:', ', '.join(f"{c['t']:.2f} {c['type']}" for c in json.loads((P / 'data/cues.json').read_text())['cues']))
    exe = os.environ.get('EARSHOT') or shutil.which('earshot')
    if not exe: return print('Earshot is not installed, so nothing has listened to the mix: github.com/Leonxlnx/earshot (set EARSHOT to its command)')
    print(subprocess.run([exe, 'timeline', str(P / 'data/mix.wav')], text=True, capture_output=True, env={**os.environ, 'EARSHOT_OFFLINE': '1'}).stdout)

REAL = {'coin': .024, 'penny': .019, 'pen': .14, 'key': .06, 'egg': .06, 'apple': .08, 'bullet': .03, 'phone': .15, 'melon': .3, 'banknote': .16, 'candle': .2, 'bread': .3}   # largest side in metres
HAPPENS = re.compile(r'\b(fall|falls|falling|fell|drop|drops|dropped|hit|hits|smash|smashes|crash|crashes|punch|punches|break|breaks|burst|bursts|shatter|shatters|explode|explodes|flies|flew|lands?)\b', re.I)

def moved(samples):
    """the most any one thing travels in these moments, in picture heights; something that appears or goes counts as 1"""
    if len({frozenset(r['where']) for r in samples}) > 1: return 1.0
    return max((sum(math.dist(a['where'][n], b['where'][n]) / max(a['h'], .01) for a, b in zip(samples, samples[1:])) for n in samples[0]['where']), default=0.0) if samples else 0.0

def size_notes(F, reports):
    """is each thing about as big as the real one, and the same size from scene to scene?"""
    out, seen = [], {}; at = 0
    for i, s in enumerate(F.get('scenes', [])):
        for n, c in s.get('cast', {}).items():
            if c.get('is') in ('person', 'organ'): continue
            got = [r['big'][n] for r in reports if r and r.get('scene') == i and n in r.get('big', {})]
            if not got: continue
            name = next((str(k) for k in (c.get('model'), c.get('file'), n) if str(k) in REAL), None)
            if name:
                if not .5 <= max(got) / REAL[name] <= 2: out.append(f'scene {i + 1}: {n} is {max(got) * 100:.1f} cm; a real {name} is about {REAL[name] * 100:.1f} cm. Make it its real size and bring the camera close')
                seen.setdefault(name, []).append((max(got), i + 1))
    for name, q in seen.items():
        if max(q)[0] / max(1e-4, min(q)[0]) > 1.6: out.append(f'{name}: {min(q)[0] * 100:.1f} cm in scene {min(q)[1]}, {max(q)[0] * 100:.1f} cm in scene {max(q)[1]}: one object keeps one size')
    return out

def happening(P, F, dur):
    """does what the words say happen on screen? does a hit touch anything?"""
    L = json.loads((P / 'data/lines.json').read_text())['lines']; said = [(i, b['say']) for i, _, b in beats(F) if b.get('say')]
    spans = list(zip([l['start'] for l in L], [l['start'] for l in L[1:]] + [dur]))
    T = [[round(a + (b - a) * k / 9 + .02, 2) for k in range(9)] for a, b in spans]
    got = json.loads(run(['node', 'tools/capture.mjs', 'eval', '({ r: ' + json.dumps(T) + '.map(q => q.map(t => __film.report(t))), g: __film.gaps() })'], P, QS='&res=0.1&aa=0')); out = []
    for n, ((i, line), q) in enumerate(zip(said, got['r'])):
        q = [r for r in q if r]
        for r in q: r['scene'] = i
        m = moved(q)
        if (w := HAPPENS.search(line)) and m < .25: out.append(f'line {n + 1} says "{w[0]}" but nothing on screen moves more than {m:.2f} of the picture: show it happening ("fall", "break", a real move)')
    for g in got['g']:
        if g and g.get('gap') is not None and g['gap'] > .05: out.append(f"{g['t']}s: the hit touches nothing: {g['a']} is {g['gap']:.2f} m from the nearest thing ({g['b']}). Use \"fall\" with \"onto\", or move them together")
    H = [g for g in got['g'] if g and g.get('a')]
    if H:
        for g, r in zip(H, json.loads(run(['node', 'tools/capture.mjs', 'eval', json.dumps([g['t'] for g in H]) + '.map(t => __film.report(t))'], P, QS='&res=0.1&aa=0'))):
            if r and g['a'] not in r['sees']: out.append(f"{g['t']}s: the hit happens off screen: {g['a']} is not in the picture. Point the camera at the place it lands")
            elif r and r['big'].get(g['a'], 1) / r['h'] < .04: out.append(f"{g['t']}s: {g['a']} is too small to see when it hits ({r['big'][g['a']] / r['h'] * 100:.0f}% of the picture): bring the camera closer (size about 8 times the thing)")
    return out + size_notes(F, [r for q in got['r'] for r in q if r])

FALLING = re.compile(r'\b(fall|falls|falling|flutters?|fluttering|dives?|diving|plunges?|on the way down)\b', re.I)
UNSEEN = re.compile(r'\b(air|wind|drag|gravity|force|forces|pressure)\b', re.I)
SHOWS_AIR = ('airflow', 'arrow', 'spray', 'steam', 'smoke', 'dust', 'stream', 'arrows')

def rush(samples, secs):
    """picture heights a second that go past: the camera riding along, or the thing crossing the picture"""
    if len(samples) < 2: return 0.0
    cam = sum(math.dist(a['camera'], b['camera']) / max(a['h'], .01) for a, b in zip(samples, samples[1:]))
    own = max((sum(math.dist(a['where'][n], b['where'][n]) / max(a['h'], .01) for a, b in zip(samples, samples[1:]) if n in a['where'] and n in b['where']) for n in samples[0]['where']), default=0.0)
    return max(cam, own) / max(secs, .1)

def invisible(line, cast, samples):
    """the word for a force nobody can see, when nothing on screen shows it"""
    w = UNSEEN.search(line)
    if not w: return None
    shows = {n for n, c in cast.items() if any(k in str(c.get('is')) for k in SHOWS_AIR)}
    return None if any(n in r['where'] for r in samples for n in shows) or any(str(c.get('is')) in SPRAY_KINDS for c in cast.values()) else w[0]

SPRAY_KINDS = tuple(re.findall(r'^  (\w+): \{', (SKILL / 'overlay/spray.js').read_text().split('export const SPRAYS')[1].split('export function')[0], re.M))

def physics(P, F, dur):
    """a fall that hovers and a force nobody can see: both read as nothing happening"""
    L = json.loads((P / 'data/lines.json').read_text())['lines']; said = [(i, b['say']) for i, _, b in beats(F) if b.get('say')]
    spans = list(zip([l['start'] for l in L], [l['start'] for l in L[1:]] + [dur])); T = [[round(a + (b - a) * k / 9 + .02, 2) for k in range(9)] for a, b in spans]
    got = json.loads(run(['node', 'tools/capture.mjs', 'eval', json.dumps(T) + '.map(q => q.map(t => __film.report(t)))'], P, QS='&res=0.1&aa=0')); bad = []
    falls = any(d.get('act') == 'fall' for _, _, b in beats(F) for d in b.get('do', []))
    for n, ((i, line), q, (a, b)) in enumerate(zip(said, got, spans)):
        q = [r for r in q if r]
        if not q: continue
        if falls and (w := FALLING.search(line)) and (v := rush(q, b - a)) < .25: bad.append(f'line {n + 1} says "{w[0]}" but the picture hovers ({v:.2f} of a picture a second): use "fall" with the camera on the thing ("chase"), in front of something with detail')
        if w := invisible(line, F['scenes'][i].get('cast', {}), q): bad.append(f'line {n + 1} talks about "{w}" and nothing shows it: add an "airflow" around the thing ("stick"), or an "arrow"')
    gaps = [round(y['start'] - x['end'], 2) for x, y in zip(L, L[1:])]
    if len(gaps) >= 5 and max(gaps) - min(gaps) < .05: print('look at:', f'every pause is {gaps[0]:.2f} s: hold longer ("gap") before the turn, run on where it rushes; "pace" reads a line faster or slower')
    for i, s in enumerate(F.get('scenes', [])):
        for b in s.get('beats', []):
            for d in b.get('do', []):
                who = str(d.get('onto', '')).split('.')[0]
                if d.get('act') == 'fall' and s.get('cast', {}).get(who, {}).get('is') == 'person' and not any(x.get('who') == who and x.get('act') in ('react', 'flinch', 'touch', 'face') for y in s['beats'] for x in y.get('do', [])): print('look at:', f'scene {i + 1}: {who} is hit and does not react: "react" (hit, then relief)')
    return bad

def rig_problems(rows):
    """joints no living person has, read from the bones. rows: one per person and moment"""
    worst = {}
    for q in filter(None, rows):
        for part, v, over, say in [('neck', abs(q['yaw']), abs(q['yaw']) - 50, 'the head is turned {:.0f} degrees against the trunk (50 at most): turn the body too')] + \
            [(k, q[k], -2 - q[k], 'a knee bends {:.0f} degrees (below -2 is backwards)') for k in ('kneeL', 'kneeR')] + [(k, q[k], max(-q[k], q[k] - 1.05), 'an eyelid stands at {:.2f} (0 shut, 1 open)') for k in ('lidL', 'lidR')]:
            if over > 1e-6 and over > worst.get((q['who'], part), (0,))[0]: worst[q['who'], part] = (over, f"{q['t']:.2f}s: {q['who']}: " + say.format(v))
    return [x for _, x in worst.values()]

def rig(P, dur, step=1 / 15):
    """every person's joints over the whole film; bones only, nothing is drawn. In short pieces, so one slow answer cannot hang the browser"""
    rows = []
    for a in range(0, math.ceil(dur), 12): rows += json.loads(run(['node', 'tools/capture.mjs', 'eval', f'(()=>{{const o=[];for(let t={a};t<{min(a + 12, dur)};t+={step})o.push(...__film.rig(t));return o}})()'], P, QS='&res=0.1&aa=0'))
    bad = rig_problems(rows); print(f'RIG {"BROKEN" if bad else "OK"}: {len(rows)} poses' + (f", neck yaw up to {max(abs(q['yaw']) for q in rows):.0f}, knees {min(min(q['kneeL'], q['kneeR']) for q in rows):.0f}..{max(max(q['kneeL'], q['kneeR']) for q in rows):.0f}, eyelids {min(min(q['lidL'], q['lidR']) for q in rows):.2f}..{max(max(q['lidL'], q['lidR']) for q in rows):.2f}" if rows else '')); return bad

def opening_problems(F):
    """the first picture says where we are, and every arrow has a name"""
    out = [f'scene {i + 1}: arrow "{n}" has no name: add "label": "GRAVITY" (or what it is) in the cast' for i, s in enumerate(F.get('scenes', [])) for n, c in s.get('cast', {}).items() if c.get('is') == 'arrow' and not str(c.get('label') or '').strip()]
    s = (F.get('scenes') or [{}])[0]; w = s.get('world') or {}; k = w.get('is', 'studio')
    if s.get('is_establishing') is not True: out.append('scene 1 does not say "is_establishing": true: its first picture shows who, where and how big, in one look')
    things = [n for n, c in s.get('cast', {}).items() if c.get('is') not in ('person', 'arrow', 'airflow', *SPRAY_KINDS) and not {'stick', 'of'} & set(c)]   # what is worn or inside a body is no place
    if why := f'"{k}" is an empty backdrop' if k in ('studio', 'micro', 'body') else 'a "place" without "sky" is a plain colour' if k == 'place' and not w.get('sky') else 'a "room" with nothing but people in it could be anywhere' if k == 'room' and not things else '': out.append(f'scene 1 shows no place: {why}. Open somewhere a stranger can name (a street, a roof, a furnished room), then go close')
    return out

def look(P, F):
    dur = json.loads((P / 'data/lines.json').read_text())['duration']; C = [0] + cuts_of(P) + [dur]; T = sorted({round(t, 2) for a, b in zip(C, C[1:]) for t in ((a + .1, b - .08) if b - a < 1.6 else (a + .1, (a + b) / 2, b - .08))})
    d = P / 'review/look'; shutil.rmtree(d, ignore_errors=True)
    from concurrent.futures import ThreadPoolExecutor; J = int(os.environ.get('JOBS', 3)); d.mkdir(parents=True)
    with ThreadPoolExecutor(J) as pool: list(pool.map(lambda q: run(['node', 'tools/capture.mjs', 'frames', 'review/look', ','.join(map(str, q))], P, QS='&res=0.6'), [T[i::J] for i in range(J) if T[i::J]]))   # each browser takes every third picture
    rep = json.loads(run(['node', 'tools/capture.mjs', 'eval', '(' + json.dumps(T) + ').map(t => __film.report(t))'], P, QS='&res=0.1&aa=0')); bad = opening_problems(F)
    low = {}; [low.setdefault(q['who'].split('.')[0], {}).update({q['who'].split('.')[-1]: q['y']}) for r in rep if r for q in r['low']]
    for n, q in low.items(): bad.append(f'{n}: under the floor, so nobody sees it: {", ".join(list(q)[:6])}{f" and {len(q) - 6} more" if len(q) > 6 else ""} (down to {min(q.values())} m). Raise the whole object; its "at" is its middle')
    for r in filter(None, rep):
        if r['shut']: bad.append(f"{r['t']}s: {r['look']} is inside the body, but the skin is closed; move the \"open\", \"close\" or the camera cut")
        if r['hidden']: bad.append(f"{r['t']}s: {r['look']} is hidden behind {', '.join(r['hidden'])}")
        for q in r.get('touch', []):
            if q['mm'] > 3 and q['how'] != 'hold': bad.append(f"{r['t']}s: {q['who']}'s hand misses its place by {q['mm']} mm; move the person closer")
        if r['x'] is None or r['y'] is None or abs(r['x']) > .75 or abs(r['y']) > .75: bad.append(f"{r['t']}s: {r['look']} is out of the frame")
    from PIL import Image, ImageDraw, ImageFilter, ImageStat
    dark = {r['t'] for r in rep if r and r['world'] == 'space'}   # black round one thing is right in space
    for t in T:   # one plain surface fills the picture: the subject is behind something
        im = Image.open(d / f't{t:.2f}.jpg').convert('L').resize((90, 160)).crop((4, 4, 86, 104)); e = ImageStat.Stat(im.filter(ImageFilter.FIND_EDGES).crop((2, 2, 80, 98))).mean[0]
        if e < (.6 if t in dark else 2.2): r = next((r for r in rep if r and r['t'] == t), None); bad.append(f'{t}s: nearly empty picture. ' + (f"The camera looks at {r['look']} = {r['at']} from {r['d']} m, {r['h']} m high; in the frame: {', '.join(r['sees']) or 'nothing'}; not in it: {', '.join(r['away']) or 'nothing'}" + '. Name what must be seen and let the camera measure: "look": [' + ', '.join(f'"{x}"' for x in r['sees'][:2] or ['name']) + '], "size": "fit"' if r else 'The subject is covered or missing'))
    fs = [d / f't{t:.2f}.jpg' for t in T]; cols = 6; S = Image.new('RGB', (cols * 300, (len(fs) + cols - 1) // cols * 533))
    for i, f in enumerate(fs):
        im = Image.open(f).resize((300, 533)); ImageDraw.Draw(im).text((6, 6), f'shot {sum(c <= T[i] + 1e-6 for c in C)}  {T[i]}s', fill='white', stroke_width=2, stroke_fill='black'); S.paste(im, (i % cols * 300, i // cols * 533))
    for k, say in (('air', 'hangs in the air, touching nothing: rest it on the floor, a table or water, unless it is meant to float or fly'), ('cut', 'has painted words that run out of the picture: move the camera back'), ('under', 'is under the sea, where nobody can see it: to show something sinking use a "water" tank, not the sea world')):
        for n in sorted({n for r in filter(None, rep) for n in r.get(k, [])}): print('look at:', f"{n} ({next(r['t'] for r in rep if r and n in r.get(k, []))}s) {say}")
    S.save(P / 'review/look.jpg', quality=90); bad += (rig(P, dur) if any(c.get('is') == 'person' for s in F['scenes'] for c in s.get('cast', {}).values()) else []) + physics(P, F, dur) + (loop_check(P, F, dur) if F.get('loop') else [])
    for x in repeats(P, F, C) + happening(P, F, dur): print('look at:', x)   # advice only: a story may want a repeat
    sys.path.insert(0, str(SKILL / 'scripts')); import frame_check; S_ = frame_check.scene(P)   # advice: the release gate is film.py frames / qa.py
    for x in frame_check.renderer_problems(S_['gl']) + frame_check.view_gaps(S_['p'], S_['cuts']) + ([f"{len(S_['cuts'])} hard cuts: check each one earns its place"] if len(S_['cuts']) > 2 else []): print('look at:', x)
    print(P / 'review/look.jpg'); print('\n'.join('- ' + b for b in bad) or 'FRAMING OK'); return bad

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
    """the viewers' answers -> reasons, most common first. Simulated viewers cannot forecast real ones and small differences between runs are chance, so nothing here passes or fails a film"""
    why = {}
    for v in V:
        if v.get('second') is not None: why.setdefault(v.get('why') or '?', []).append(v)
    return [f"{len(L)} left, {k}: around {', '.join(str(v['second']) + 's' for v in L[:5])}; \"{L[0].get('said', '')}\" -> {L[0].get('keep', '')}" for k, L in sorted(why.items(), key=lambda q: -len(q[1]))]

def scroll(P, F):
    """blind retention rehearsal (after Scouty's MIT-licensed scroll-test). Prints the sheet, or counts review/scroll.json"""
    sheet, t, li = [], 0, 0; f = P / 'data/lines.json'; L = json.loads(f.read_text())['lines'] if f.exists() else None
    q = P / f'review/seen-{key_of(F)}.txt'; seen = [x.strip() for x in q.read_text().splitlines() if x.strip()] if q.exists() else None; spoken = sum(bool(b.get('say')) for _, _, b in beats(F))
    if seen is not None and len(seen) != spoken: print(f'{q.name} has {len(seen)} lines, the film speaks {spoken}: one line per spoken line'); return False
    if seen is None and L and '--script' not in sys.argv: print(f'NOT TESTED: viewers must read what is on screen, not what you meant. Run film.py mute {P.name} and do what it says (review/seen-{key_of(F)}.txt). To test only the words before anything is built: film.py scroll {P.name} --script'); return False
    n_said = 0
    for _, _, b in beats(F):
        n = len(words(b.get('say', '')))
        if L and b.get('say') and li < len(L) and L[li]['text'] == b['say']: a, t = L[li]['start'], L[li]['end']; li += 1
        else: a, t = t, t + max(1.5, n / 2.8)
        shown = b.get('see', '')
        if b.get('say') and seen: shown = seen[n_said]; n_said += 1
        sheet.append(f'{a:4.1f}-{t:4.1f}s  SAID: {b.get("say", "(no words)")}\n             SEEN: {shown}')
    body = '\n'.join(sheet); key = hashlib.md5(body.encode()).hexdigest()[:8]; flip = int(key, 16) % 2; (P / 'review').mkdir(exist_ok=True); R = [a for a in (json.loads(q.read_text()) for q in sorted((P / 'review').glob('scroll-[123].json'))) if a.get('key') == key]; A = {k: [v for a in R for v in a[k]] for k in ('viewers', 'control')}
    if R:
        V, C = A['viewers'], A['control']; print(f"{len(R)} readers. Stayed to the end: this film {sum(v.get('second') is None for v in V)} of {len(V)}, the dull control {sum(v.get('second') is None for v in C)} of {len(C)} (a rehearsal; a difference of a few people is chance)"); print('\n'.join('- ' + x for x in tally(V)) or 'nobody left'); print(f"Watched it again: this film {sum(bool(v.get('again')) for v in V)} of {len(V)}, the control {sum(bool(v.get('again')) for v in C)}"); print('Fix what several people name, ignore the count.'); return True
    (P / 'review/scroll.txt').write_text(f"""Ten different strangers see two shorts, A and B, in their feed, hours apart. Play each one alone, neither kind nor harsh, never changing an earlier answer. SEEN is the 3D animation on screen; it is not spoken.
Cast: {', '.join(f'{n} {k}' for k, n in KINDS.items())} (ideal = made for them, nearby = same interests, casual = no stake, skeptic = tired of such videos, fan = easy to please).
Each says the second they would scroll away, or null if they stay to the end; why (one of: {', '.join(WHY)}); the exact words or picture at that moment, and what would have kept them. For those who stay: "again" true if the ending made them watch it again.

SHORT A
{CONTROL if flip else body}

SHORT B
{body if flip else CONTROL}

Write review/scroll-N.json (N = your reader number, 1, 2 or 3), the same ten people in the same order in both lists: {{"key": "{key}", "{'control' if flip else 'viewers'}": [ten answers to short A], "{'viewers' if flip else 'control'}": [ten answers to short B]}}. One answer looks like this: {{"kind": "ideal", "who": "...", "second": 4.5, "why": "slow", "said": "...", "keep": "...", "again": false}}
"""); print(P / 'review/scroll.txt'); print('NOT TESTED YET: give that sheet, and nothing else, to three fresh readers (numbers 1, 2, 3); then run this again'); return True

def detours(scenes):
    """things that first turn up in the last third and never share a scene with the film's main thing"""
    casts = [{n for n, c in s.get('cast', {}).items() if c.get('is') not in ('person', 'airflow', 'arrow', 'ready') or c.get('is') == 'ready'} for s in scenes]
    if len(casts) < 3 or not casts[0]: return []
    hero = casts[0]; late = max(2, round(len(casts) * .66)); seen = set().union(*casts[:late])
    return sorted({n for c in casts[late:] for n in c - seen if not any(n in o and hero & o for o in casts)})

def motion_problems(d, fps):
    """d = mean change per frame (0-255). Frozen = nothing moves for 2 s; rushed = the whole picture flies by for many frames; a cut is one frame, so the largest frame is left out"""
    n = max(1, fps // 2); h = [sum(d[k:k + n]) / len(d[k:k + n]) for k in range(0, len(d), n)]; still = [(sum(w) - max(w)) / max(1, len(w) - 1) for w in (d[k:k + n] for k in range(0, len(d), n))] + [0]; out, run_ = [], 0
    for k, v in enumerate(h + [99]):
        if v < .55: run_ += 1; continue
        if run_ >= 3: out.append(f'{(k - run_) * n / fps:.1f}-{k * n / fps:.1f}s: the picture is almost frozen')
        run_ = 0
        if still[k] > 11: out.append(f'{k * n / fps:.1f}s: the whole picture changes fast: if the camera flies, cut or slow it; a spinning thing filling the frame is fine')
    return out

def watch(P, F):
    import numpy as np
    (P / 'review').mkdir(exist_ok=True); V = P / 'renders/preview.mp4'; L = json.loads((P / 'data/lines.json').read_text()); bad, notes = [], []; fps = 15   # the measures below are tuned to this
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', V, '-vf', f'fps={fps},scale=90:160,format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout, np.uint8).reshape(-1, 160, 90).astype(float)
    T = [round(i / 5, 2) for i in range(int(L['duration'] * 5))]; rep = [r for r in json.loads(run(['node', 'tools/capture.mjs', 'eval', '(' + json.dumps(T) + ').map(t => __film.report(t))'], P, QS='&res=0.1&aa=0')) if r]
    cuts = cuts_of(P); sys.path.insert(0, str(SKILL / 'scripts')); import flash_check
    flash = flash_check.problems(*flash_check.frames(V), cuts); bad += [f'{t:.2f}s: {w}' for t, w in flash if 'only' in w]; notes += [f'{t:.2f}s: {w}; fine if something is meant to happen right there' for t, w in flash if 'only' not in w]
    C = [0] + cuts + [L['duration']]; S = [round(b - a, 1) for a, b in zip(C, C[1:])]; gaps = [(round(a['end'], 1), round(b['start'] - a['end'], 2)) for a, b in zip(L['lines'], L['lines'][1:]) if b['start'] - a['end'] > .3]
    print(f"rhythm: {len(S)} shots, seconds each: {' '.join(map(str, S))}; pauses over 0.3 s: {gaps or 'none'}. Read it next to the story: short where things happen, long where something should sink in")
    import motion_check; notes += motion_check.jumps(motion_check.probe(P))
    notes += motion_problems(np.abs(np.diff(a, axis=0)).mean((1, 2)).tolist(), fps)
    if a[:fps].std() and np.abs(np.diff(a[:fps], axis=0)).mean() < .7: notes.append('the first second barely moves')
    flat = [i / fps for i in range(0, len(a), fps // 3) if np.abs(np.diff(a[i], axis=0)).mean() < (.25 if next((r['world'] for r in rep if r['t'] >= i / fps), '') == 'space' else 1.1)]
    if flat: bad.append(f'nearly empty picture (one plain surface fills it) at {", ".join(f"{t:.1f}s" for t in flat[:6])}')
    shut = [r['t'] for r in rep if r['shut'] and not r['moving']]
    if shut: bad.append(f'only skin in the picture at {shut[0]}s: the camera looks inside a closed body')
    low = [r['t'] for r in rep if -.5 < r['y'] < -.28 and not r['moving']]
    if low: bad.append(f'captions sit on the subject at {low[0]}s')
    q = json.loads((P / 'data/sound.json').read_text()); said = len(words(' '.join(l['text'] for l in L['lines']))) / sum(l['end'] - l['start'] for l in L['lines']); print(f"sound: {q['lufs']} LUFS, range {q['range']}, peak {q['peak']}; music {q['music_under']} dB under the voice; {said:.1f} words a second; brightness {a.mean() / 255:.2f}")
    if abs(q['lufs'] + 14) > 1 or q['peak'] > -.5: bad.append(f"loudness {q['lufs']} LUFS, peak {q['peak']}: phones expect about -14 and -1")
    if q['voice_over_rest'] < 3: bad.append(f"voice only {q['voice_over_rest']} dB above everything else: words get lost")
    if q['music_under'] < 11: notes.append(f"music is only {q['music_under']} dB under the voice")
    for h in q['big']:
        if h['over'] < 1: notes.append(f"the big sound at {h['t']}s is no louder than the talking ({h['over']} dB)")
    if a.mean() / 255 < .22: notes.append('a very dark film: check it on a phone in daylight')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', V, '-vf', f'fps=2,scale=200:-1,tile=12x{-(-int(L["duration"] * 2 + 1) // 12)}', '-frames:v', '1', P / 'review/watch.jpg'], check=True); print(P / 'review/watch.jpg'); print('\n'.join('- BROKEN ' + x for x in bad) or 'NOTHING BROKEN'); print('\n'.join('- look at: ' + x for x in notes)); return bad

def gut_test(three):
    """the gut verbs in node, against the three.js a project ships"""
    with tempfile.TemporaryDirectory() as d:
        for n in ('gut', 'bio_shaders', 'gi_tract'): (Path(d) / f'{n}.mjs').write_text((SKILL / f'overlay/{n}.js').read_text().replace("from 'three'", f"from '{three.as_uri()}'").replace('./bio_shaders.js', './bio_shaders.mjs').replace('./gut.js', './gut.mjs'))
        js = """import assert from 'node:assert'; import { gut } from './gut.mjs';
          const O = gut({ path: [[0, -0.5, 0], [0, 0.5, 0]], radius: 0.1, window: 130 }), U = O.mats[0].bio, mesh = O.group.children[0];
          const covered = () => { const p = mesh.geometry.attributes.position.array, c = U.uTearC.value; for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - c.x, p[i + 1] - c.y, p[i + 2] - c.z) < 0.04) return true; return false; };
          const n = mesh.geometry.attributes.position.count;
          for (const v of ['peristalsis', 'ischemia', 'tear']) O.key(v, 1, 1, 1); O.key('pinch', 1, 1, 1, { toward: [0.3, 0, 0] }); O.update(0, 3);
          assert(U.uBeads.value.every((b) => b.w === 0), 'a tube without beads is shaded as if one lay in it');
          assert(U.uWaveAmp.value > 0 && U.uIschemia.value === 1 && U.uPinchAmt.value === 1 && U.uShift.value > 0 && U.uTearR.value > 0);
          assert(U.uTearC.value.z > 0 && mesh.geometry.attributes.position.count > n && covered(), 'the tear is not on whole wall facing the lens');
          O.update(0, 0); assert(U.uTearR.value === 0 && U.uIschemia.value === 0);
          assert(mesh.geometry.attributes.position.count === n, 'the window is closed before the tissue starts to die');
          assert(gut({ shape: 'stomach' }).group.getObjectByName('fluid')); gut({ shape: 'gullet' });
          // one tract: no gap at a joint, no fold in the wall, beads on the lining all the way, apart, then locked where the clamp puts them
          const { giTract } = await import('./gi_tract.mjs'), { Object3D } = await import('THREE_URI'), G = giTract({}), W = G.parts[0].wall;
          G.group.traverse((o) => { if (o.userData.lumen) assert(Number.isFinite(o.userData.lumen.radius), o.name); });
          const bead = (n) => { const pos = { at: () => [0, 1.2, 0], key() {}, now: () => 0 }; return { n, c: { radius: 0.026 }, tr: { pos }, obj: new Object3D() }; }, a = bead('a'), b = bead('b');
          G.travel(a, 0, 6, 'clampB'); G.travel(b, 2, 6, 'clampA'); G.key('clamp', 9, 0.3, 1); assert.throws(() => G.travel(a, 10, 1, 'cardia'), /forward/);
          const see = (t) => { for (const q of [a, b]) q.obj.position.set(...q.tr.pos.at(t)); G.update(0, t); return G.group.userData.probe(); };
          for (let t = 0; t <= 9; t += 0.1) for (const q of see(t).travellers) assert(q.contact_dist <= q.limit, JSON.stringify([t, q]));
          assert(see(0).junctions.every((q) => q.gap < 1e-4), JSON.stringify(see(0).junctions)); const mid = see(5).travellers; assert(mid[0].loop !== mid[1].loop && !see(8.5).clamped);
          const end = see(12); assert(end.clamped && Math.abs(end.travellers[0].contact_dist - W * 0.232 - 0.026) < 1e-3, JSON.stringify(end)); b.obj.position.x += 0.02; assert(!G.group.userData.probe().clamped, 'a bead that drifts must show');
          // beads: always inside the hollow and behind the window plane, no jump on the way down into the stomach; the coils have depth
          b.obj.position.x -= 0.02; let was = null; for (let t = 3; t <= 12; t += 1 / 30) { const q = see(t).travellers; for (const k of q) assert(!k.in_front_of_cut && k.radial < 1, JSON.stringify([t, k])); }
          for (let t = 0; t <= 2; t += 1 / 30) { const q = see(t).travellers[0]; assert(!was || Math.hypot(...q.pos.map((v, i) => v - was[i])) < 0.2, JSON.stringify([t, q, was])); was = q.pos; }
          const { PerspectiveCamera } = await import('THREE_URI'), cam = new PerspectiveCamera(30, 9 / 16, 0.1, 50); cam.position.set(0, -0.79, 3.4); cam.lookAt(0, -0.79, 0); G.parts[0].group.children[0].onBeforeRender(null, null, cam); const D = see(12).depth; assert(D.z_range / D.xy_span >= 0.18, JSON.stringify(D));
          G.key('tear', 9.5, 0.5, 1); G.update(0, 12); assert.deepEqual(G.group.userData.probe().events.map((q) => q.name), ['splash', 'splash', 'clack', 'tear']); assert(G.part('hole').position.distanceTo(G.parts[0].part('hole').position) < 1e-9 && G.part('hole').position.length() > 0.1, 'a "leak" cannot ride on a tract tear');
          for (const p of G.parts) p.rings.forEach((f, i) => { const g = p.rings[i + 1]; if (g) assert(f.T.angleTo(g.T) / f.p.distanceTo(g.p) * (f.r + W) < 1.02, `the wall folds into itself at ${f.u}`); });""".replace('THREE_URI', three.as_uri())
        subprocess.run(['node', '--input-type=module', '-e', js], cwd=d, check=True)

def coverage_test(three):
    """in node: what telemetry.js counts as on screen"""
    with tempfile.TemporaryDirectory() as d:
        for n in ('telemetry', 'xray_shader'): (Path(d) / f'{n}.mjs').write_text((SKILL / f'overlay/{n}.js').read_text().replace("from 'three'", f"from '{three.as_uri()}'"))
        js = """import assert from 'node:assert'; import { painted } from './telemetry.mjs'; import { xrayTorso } from './xray_shader.mjs';
          let n = 0; xrayTorso({ metal: [[0, 0, 0]] }).group.traverse((o) => { if (o.isMesh) { n++; assert(painted(o, o.material, 1), 'an X-ray is not counted'); } }); assert(n > 9);
          const helper = { isMesh: true, userData: { noAO: true } }, m = { visible: true, colorWrite: true, opacity: 1 };
          assert(!painted(helper, m, 0) && !painted(helper, { ...m, colorWrite: false }, 1) && !painted(helper, { ...m, opacity: 0 }, 1));"""
        subprocess.run(['node', '--input-type=module', '-e', js], cwd=d, check=True)

def mech_test(three):
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / 'mech.mjs').write_text((SKILL / 'overlay/mech.js').read_text().replace("from 'three'", f"from '{three.as_uri()}'"))
        subprocess.run(['node', '--input-type=module', '-e', "import assert from 'node:assert'; import { test } from './mech.mjs'; test(assert);"], cwd=d, check=True)

def gap_test(three):
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / 't.mjs').write_text((SKILL / 'overlay/telemetry.js').read_text().replace("from 'three'", f"from '{three.as_uri()}'"))
        js = f"""import assert from 'node:assert'; import * as THREE from '{three.as_uri()}'; import {{ gapOf }} from './t.mjs';
const shape = (g, y) => {{ g = g.toNonIndexed(); g.translate(0, y, 0); const tri = Array.from(g.attributes.position.array), box = new THREE.Box3(); for (let i = 0; i < tri.length; i += 3) box.expandByPoint(new THREE.Vector3(tri[i], tri[i + 1], tri[i + 2])); return {{ tri, box, wide: 0.18 }}; }};
const pin = new THREE.LatheGeometry([[0, -0.09], [0.043, -0.07], [0.043, 0.09], [0, 0.09]].map(([x, y]) => new THREE.Vector2(x, y)), 24);   // its tips are zero-area faces
const g = gapOf(shape(pin, 0.97), shape(new THREE.CylinderGeometry(0.043, 0.043, 0.15, 32), 1.135)); assert(g >= 0 && g < 1e-3, 'gap ' + g);"""
        subprocess.run(['node', '--input-type=module', '-e', js], cwd=d, check=True)

def self_test():
    if STUDIO and (three := next(STUDIO.glob('projects/*/vendor/three.module.js'), None)): gut_test(three); coverage_test(three); mech_test(three); gap_test(three)
    lab = lambda *b: label_problems({'scenes': [{'beats': list(b)}]}); ok = {'big': {'text': 'x'}, 'required_label': True}
    assert lab(ok, ok) == [] and 'stray' in lab({'callout': {'text': 'x'}})[0] and 'at most 2' in lab(ok, ok, ok)[0] and field_problems({'scenes': [{'beats': [ok]}]}) == []
    old = "const chrome = spawn(CHROME, ['--headless=new'], { stdio: 'ignore' });\n  const close = () => { try { ws.close(); } catch {} chrome.kill('SIGKILL'); setTimeout(() => {}); };"; new = capture_patch(old); assert 'xvfb-run' in new and 'ALLOW_SWIFTSHADER' in new and capture_patch(new) == new
    assert not software_gl({'GPU': '1'})
    assert 'sink' in action_fields()['fall'] and {'gel-block', 'dummy-head'} <= set(json.loads((SKILL / 'overlay/ready.json').read_text()))
    good = {'remember': 'a squeezed nerve goes quiet', 'object': 'the nerve as a cable', 'before': 'foot glows with feeling', 'after': 'foot goes grey and dead', 'sources': ['a', 'b'],
            'scenes': [{'cast': {'man': {'is': 'person', 'model': 'x'}}, 'beats': [{'say': 'If you cross your legs too long, your foot falls asleep.', 'see': 'a man sits, one foot turns grey', 'cam': {'look': 'man'}, 'sfx': [{'play': 'pop', 'on': 0}], 'do': [{'who': 'man', 'act': 'pose', 'to': 'sit', 'on': 'cross'}, {'who': 'man', 'act': 'face', 'to': 'pain'}, {'who': 'man', 'act': 'face', 'to': 'happy'}]}] +
             [{'say': 'But the nerve is squeezed flat here, and nothing gets through to the brain.', 'see': 'a nerve is squeezed under the knee', 'cam': {'look': 'man'}}] * 3}]}
    good['question'] = 'why does it go numb'; assert 'first second' not in ' '.join(story_notes(good)) and '"see"' not in ' '.join(story_notes(good)); assert name_problems(good) == []
    g2 = json.loads(json.dumps(good)); g2['scenes'][0]['beats'][0].update(do=[], sfx=[]); assert 'first second' in ' '.join(story_notes(g2))
    cam = {'camera': [0, 1, 2], 'aim': [0, 1, 0], 'h': 2.0}; assert same_view(cam, {**cam, 'camera': [.2, 1, 2]}) and not same_view(cam, {**cam, 'camera': [2, 1, 0]}) and not same_view(cam, {**cam, 'h': 1.0})
    still = {'camera': [0, 0, 0], 'h': 1.0, 'where': {'coin': [0, 1, 0]}}
    assert rush([still, {**still, 'where': {'coin': [0, .96, 0]}}], 4) < .25 and rush([still, {**still, 'camera': [0, -3, 0]}], 2) > 1
    assert invisible('Air catches it.', {'coin': {'is': 'build'}}, [still]) == 'Air' and invisible('Air catches it.', {'coin': {'is': 'airflow'}}, [still]) is None and invisible('It lands.', {}, [still]) is None
    assert 'spray' not in SPRAY_KINDS and len(SPRAY_KINDS) > 3
    ok = {'who': 'man', 't': 1, 'yaw': -45, 'kneeL': -1, 'kneeR': 120, 'lidL': 0, 'lidR': 1.05}; assert rig_problems([ok, None]) == [] and all(w in ' '.join(rig_problems([{**ok, **q}])) for q, w in (({'yaw': -51}, 'against the trunk'), ({'kneeR': -3}, 'backwards'), ({'lidL': 1.2}, 'eyelid'), ({'lidR': -.1}, 'eyelid')))
    first = lambda world, cast={}, **k: opening_problems({'scenes': [{'is_establishing': True, 'world': world, 'cast': cast, **k}]}); man = {'is': 'person'}; assert first({'is': 'skyscraper'}) == [] and first({'is': 'room'}, {'man': man, 'desk': {'is': 'build'}}) == [] and first({'is': 'place', 'sky': 'x'}) == []
    for w in ({}, {'is': 'micro'}, {'is': 'place'}, {'is': 'room'}): assert 'shows no place' in ' '.join(first(w, {'man': man, 'hat': {'is': 'helmet', 'stick': 'man.head'}, 'leak': {'is': 'puff'}})), w
    assert 'is_establishing' in first({'is': 'city'}, is_establishing=False)[0] and '"up" has no name' in first({'is': 'city'}, {'up': {'is': 'arrow', 'label': ' '}})[0] and first({'is': 'city'}, {'up': {'is': 'arrow', 'label': 'LIFT'}}) == []
    s = lambda *n: {'cast': {k: {'is': 'ball'} for k in n}}; assert detours([s('coin'), s('coin'), s('pen')]) == ['pen'] and detours([s('coin'), s('coin'), s('pen', 'coin')]) == []
    import numpy as np; x = np.r_[np.full(800, .001), np.full(800, .5)]; a, b = join_db(x, 8000); assert a - b > 40
    assert 'T.lines[c.line + 1]' in CAPEND[1]
    assert tally([{'second': None}] * 7 + [{'second': 12, 'why': 'slow', 'said': 'x', 'keep': 'y'}] * 3)[0].startswith('3 left, slow')
    assert motion_problems([2] * 60, 15) == [] and 'frozen' in motion_problems([2] * 14 + [.1] * 40, 15)[0] and 'changes fast' in motion_problems([2] * 14 + [20] * 7 + [2] * 14, 15)[0] and motion_problems([2] * 14 + [90] + [2] * 14, 15) == []
    t = json.loads(json.dumps(good)); t['scenes'][0]['cast']['man']['turn'] = [0, 90, 0]; assert 'one number' in ' '.join(field_problems(t))
    bad = json.loads(json.dumps(good)); bad['scenes'][0]['beats'][0]['do'][0]['on'] = 'banana'; assert 'banana' in name_problems(bad)[0]
    x = json.loads(json.dumps(good)); x['scenes'][0]['beats'][0]['say'] += ' An X-ray.'; x['scenes'][0]['beats'][0]['do'][0]['on'] = 'X-ray'; assert name_problems(x) == [], name_problems(x)
    said = lambda f: ' '.join(story_notes(f)); full = json.loads((SKILL / 'template/case.json').read_text()); assert story_notes(full) == [], story_notes(full); C = lambda: json.loads(json.dumps(full)); every = lambda f: [b for s in f['scenes'] for b in s['beats']]
    for f in set((SKILL / 'template').glob('*.json')) - {SKILL / 'template/director_plan.json'}: assert opening_problems(json.loads(f.read_text())) == [], (f.name, opening_problems(json.loads(f.read_text())))
    for n in {v[0] for v in SHAPES.values()}: assert field_problems(json.loads((SKILL / f'template/{n}.json').read_text())) == [], field_problems(json.loads((SKILL / f'template/{n}.json').read_text()))
    f = C(); every(f)[1]['do'] = [{'who': 'man', 'act': 'colour', 'color': 'red'}]; q = ' '.join(field_problems(f)); assert 'has no "color"' in q and 'needs "to"' in q, q
    f = C(); every(f)[0]['say'] = 'He held in a sneeze and the trapped air ripped a hole in his windpipe.'; assert 'gives the answer away' in said(f)
    f = C(); [every(f)[3].pop(k, 0) for k in ('do', 'big', 'hit')]; assert 'only the camera moves' in said(f)
    f = C(); every(f)[4]['see'] = every(f)[3]['see']; assert 'same thing' in said(f)
    f = C(); [b.pop(k, 0) for b in every(f) for k in ('quiet', 'music', 'gap', 'sfx')]; assert 'without a build-up' in said(f)
    f = C(); [b.update(say='Blue bananas dance.') for b in every(f)[-5:]]; assert 'do not seem to answer' in said(f)
    assert all('{' not in sheet('x', k) and 'Order: ' in sheet('x', k) for k in SHAPES); assert all((SKILL / f'template/{v[0]}.json').exists() for v in SHAPES.values())
    import tempfile
    with tempfile.TemporaryDirectory() as d:   # the crew: an empty, a half-done and a finished project
        d = Path(d); (d / 'review').mkdir(); assert turn(d, full)[0] == 'Researcher'; T = lambda n: '\n'.join(f'## {i}. x\n- a: {"..." if i > n else "done"}' for i in range(1, 8)); mine = C(); mine['sources'] = ['a', 'b']
        def at_(n, who): (d / 'story.md').write_text(T(n)); assert turn(d, mine)[0] == who, (n, who, turn(d, mine))
        at_(2, 'Researcher'); at_(7, 'Researcher'); (d / 'research.json').write_text('{}'); at_(3, 'Scriptwriter'); (d / 'script.json').write_text('{}'); at_(7, 'Scriptwriter')   # still the starter's lines
        for i, b in enumerate(every(mine)): b.pop('do', 0); b.pop('sfx', 0); b.pop('hit', 0); b.pop('big', 0); b.pop('quiet', 0); b.pop('cam', 0); b.update(say=f'Line number {i} is mine.')
        for s in mine['scenes']: s['beats'][0]['cam'] = {'look': [0, 1, 0]}
        at_(6, 'Director'); at_(7, 'Director'); assert 'director_plan.json' in turn(d, mine)[1][0]
        import director_check; assert director_check.problems(json.loads((SKILL / 'template/director_plan.json').read_text())), 'the skeleton must not pass'; one = json.loads((SKILL / 'template/example/director_plan.json').read_text())['beats'][0]; (d / 'director_plan.json').write_text(json.dumps({'beats': [dict(one, say=b['say'], parts=[n], links=[], state_changes=[[n, 'pale', 'dark']], rules=[{'becomes': [n, 'darker']}]) for s in mine['scenes'] for n in [next(iter(s['cast']))] for b in s['beats']]})); (d / 'film.json').write_text(json.dumps(mine))
        bare_ = json.loads(json.dumps(mine)); [s.pop(k, 0) for s in bare_['scenes'] for k in ('cast', 'world')]; assert turn(d, bare_)[0] == 'Look-Dev'
        q = {'scenes': [{'cast': {'a': {'is': 'ready', 'model': 'bread'}, 'b': {'is': 'ready', 'model': 'nothing'}}}]}; assert 'nothing' in unpack(q)[0] and q['scenes'][0]['cast']['a']['parts'], 'ready objects'
        mine['scenes'][0]['cast']['pump'] = {'is': 'build', 'parts': [{'is': 'ball'}]}; assert turn(d, mine)[0] == 'Look-Dev' and 'pump' in turn(d, mine)[1][0]; (d / 'review/object-pump.txt').write_text(key_of_thing(mine['scenes'][0]['cast']['pump']))
        assert turn(d, mine)[0] == 'Animator', turn(d, mine); (d / f'review/analysis-{key_of(mine)}.md').write_text('x'); assert turn(d, mine)[0] == 'Critic'; (d / f'review/critic-{key_of(mine)}.md').write_text('x'); assert turn(d, mine)[0] == 'Done'
    at = lambda x, h=2.0: {'where': {'c': [x, 0, 0]}, 'h': h}; assert moved([at(0), at(.17), at(.34)]) < .25 < moved([at(0), at(1.0)]) and moved([at(0), {'where': {}, 'h': 2}]) == 1.0
    q = {'scenes': [{'cast': {'coin': {'is': 'custom', 'file': 'coin'}}}, {'cast': {'coin': {'is': 'ready', 'model': 'penny'}}}]}; n = ' '.join(size_notes(q, [{'scene': 0, 'big': {'coin': .2}}, {'scene': 1, 'big': {'coin': .019}}])); assert 'real coin' in n and 'real penny' not in n, n
    for f in (SKILL / 'overlay').glob('*.js'): assert 'pow(1.0 - abs(dot(' not in f.read_text(), f'{f.name}: a dot of two unit vectors can pass 1, and pow of a negative is NaN, which the blur spreads into a black frame; use pow(max(0.0, 1.0 - abs(dot(...'
    assert set(BRIEF) == {k.lower() for k in cards_of()}
    bad['remember'] = ''; bad['scenes'][0]['beats'][1]['see'] = ''; p = ' '.join(story_notes(bad)); assert 'remember' in p and '"see"' in p
    assert chunks('If you sit, your foot falls asleep.') == 'If you sit, | your foot falls | asleep.', chunks('If you sit, your foot falls asleep.'); assert '*rice.' in chunks('smaller than a grain of rice.', 'rice') and '*kill.' in chunks('That could kill.'); print('SELF-TEST OK')

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if '--self-test' in sys.argv: self_test(); sys.exit()
    if len(a) < 2 and a != ['list']: sys.exit(__doc__)
    if not STUDIO: sys.exit('engine missing: run scripts/setup.py first')
    if a[0] == 'list': show_all(); sys.exit()
    mode, name = a[:2]; P = STUDIO / 'projects' / name
    if mode == 'new':
        shape = sys.argv[sys.argv.index('--shape') + 1] if '--shape' in sys.argv[:-1] else ''
        if shape not in SHAPES: sys.exit('which shape? add --shape ' + ' | '.join(SHAPES) + ' (references/story.md, step 3)')
        subprocess.run([sys.executable, SKILL / 'scripts/new_video.py', name, '--studio', STUDIO], check=True); shutil.copy(SKILL / f'template/{SHAPES[shape][0]}.json', P / 'film.json'); (P / 'story.md').write_text(sheet(name, shape)); (P / 'script.json').unlink(missing_ok=True); sync(P); g = sys.argv[sys.argv.index('--script') + 1] if '--script' in sys.argv[:-1] else None
        if g: shutil.copy(g, P / 'script-given.txt')
        print(f'fill in {P}/story.md first, then replace every line and picture of film.json: the starter shows the form, not your story. film.py crew {name} says who does what next'); sys.exit()
    if not (P / 'film.json').exists(): sys.exit(f'there is no project "{name}" yet. Make it: film.py new {name} --shape ' + ' | '.join(SHAPES) + ' (which one: references/story.md, step 3)')
    F = json.loads((P / 'film.json').read_text()); was = json.dumps(F); import shot_templates; none = shot_templates.expand(F)   # "template" scenes become plain fields
    if json.dumps(F) != was: (P / 'film.json').write_text(json.dumps(F, indent=1))
    F['_dir'] = name; sync(P); none += unpack(F)
    if mode == 'crew': crew(P, F); sys.exit()
    if mode == 'brief': brief(P, ' '.join(a[2:])); sys.exit()   # before the name checks: a half-made film.json still has jobs
    bad = none + (name_problems(F, STUDIO / 'assets/shared') + field_problems(F) if not none else [])
    if bad: print('\n'.join('- ' + b for b in bad)); sys.exit('FILM FILE BROKEN: these names do not exist')
    if mode == 'check' and (stray := label_problems(F)): print('\n'.join('- ' + b for b in stray)); sys.exit('STRAY LABELS: the pictures and captions carry the story')
    if mode == 'check' and (P / 'director_plan.json').exists():
        import director_check
        if lock := director_check.check(P): print('\n'.join('- ' + b for b in lock)); sys.exit('LOGIC LOCK FAILS: fix director_plan.json before any 3D work')
    if mode in ('voice', 'look', 'preview', 'final', 'scene') and not os.environ.get('NOGATE'):
        who, w = turn(P, F)
        if who in ('Researcher', 'Scriptwriter', 'Director'): print('\n'.join('- missing: ' + x for x in w)); sys.exit(f'NOT YET: the {who.lower()} has not done the job. Pictures are built on the story, not before it. film.py crew {name}')
    if mode == 'object':
        if len(a) < 3: sys.exit('which object? film.py object <name> <thing>')
        show_object(P, F, a[2]); sys.exit()
    sys.path.insert(0, str(SKILL / 'scripts')); from script_lint import of_film
    lost, tips = of_film(F)
    if lost and not os.environ.get('NOGATE'): print('\n'.join('- ' + x for x in lost)); sys.exit('SCRIPT FAILS: fix the words before anything is voiced or built')
    if mode == 'check':
        N = story_notes(F); old = starter_lines(); left = sum(b.get('say') in old for _, _, b in beats(F)); m = P / 'story.md'; gaps = len(BLANK.findall(m.read_text())) if m.exists() else 0
        if left: N.insert(0, f'{left} lines are still the starter\'s: write your own')
        g = P / 'script-given.txt'; said = words(' '.join(b.get('say', '') for _, _, b in beats(F)))
        if g.exists() and words(g.read_text()) != said: N.insert(0, f'the user gave {len(words(g.read_text()))} words, the film says {len(said)} and they are not the same: keep the user\'s words, or ask')
        if gaps > 2: N.insert(0, f'story.md still has {gaps} open places: fill it in first')
        N += [f'"{n}" turns up late and never stands beside the main thing: a detour; put them side by side, or cut it' for n in detours(F.get('scenes', []))]
        N += tips
        print('\n'.join('- think about: ' + b for b in N) or 'NO NOTES')
    print('FILE OK'); write_script(P, F); t0 = time.time()
    spoken = json.dumps([[b.get('say'), b.get('gap'), b.get('pace')] for _, _, b in beats(F)] + [F.get('voice')]); stamp = P / 'data/spoken.txt'
    if mode == 'voice' or (mode != 'check' and (not stamp.exists() or stamp.read_text() != spoken)):
        print(run([sys.executable, SKILL / 'scripts/narrate.py', P], P, HF_HUB_OFFLINE='1').strip()[-300:])
        print(run([sys.executable, SKILL / 'scripts/timing.py', P], P).strip())
        print(run([sys.executable, STUDIO / 'scripts/words.py', P], P, HF_HUB_OFFLINE='1').strip()[-300:]); stamp.write_text(spoken)   # offline: the model on disk, or words.py says it estimates
    if mode == 'scroll': sys.exit(0 if scroll(P, F) else 1)
    if mode in ('look', 'contact', 'triplets', 'final', 'scene'): import telemetry; telemetry.write(P, F, run)   # camera_log.json, data/scene_telemetry.json
    if mode == 'look' and look(P, F): sys.exit(1)
    if mode == 'contact': import telemetry; telemetry.contact(P, run)
    if mode in ('contact', 'triplets'): import telemetry; telemetry.triplets(P, run)
    if mode == 'scene':
        if len(a) < 3 or not a[2].isdigit(): sys.exit('which scene? film.py scene <name> <i>  (1 = first)')
        if not shot_templates.scene_check(P, F, int(a[2]), run): sys.exit(1)
    if mode == 'mute': mute(P, F)
    if mode == 'frames' and frames(P): sys.exit(1)
    if mode == 'listen': listen(P, F)
    if mode == 'smooth':
        sys.path.insert(0, str(SKILL / 'scripts')); import motion_check; j = motion_check.jumps(motion_check.probe(P)); print('\n'.join('- look at: ' + x for x in j) or 'SMOOTH')
    if mode == 'clip':
        x, y = float(a[2]), float(a[3]); fps = int(sys.argv[sys.argv.index('--fps') + 1]) if '--fps' in sys.argv else 30; o = P / f'renders/clip-{x:g}-{y:g}-{fps}.mp4'; sound(P); film_video(P, o, PREVIEW, fps, False, x, y); print(o, f'{time.time() - t0:.0f}s')
    if mode == 'preview': sound(P); film_video(P, P / 'renders/preview.mp4', PREVIEW, 30, False); print(P / 'renders/preview.mp4', f'{time.time() - t0:.0f}s')
    if mode in ('preview', 'watch') and watch(P, F): sys.exit(1)
    if mode == 'final':
        b = sys.argv[sys.argv.index('--blur') + 1] if '--blur' in sys.argv else '1'
        if not os.environ.get('NOGATE'):
            import critic_loop
            if not critic_loop.approved(P): sys.exit('NO APPROVAL: run critic_loop.py until it writes review/critic/QA_APPROVED.json, after the last film.json edit (NOGATE=1 overrides)')
            print(run([sys.executable, SKILL / 'scripts/causality_check.py', P], P).strip())
            if (SKILL / 'scripts/vlm_audit.py').exists(): print(run([sys.executable, SKILL / 'scripts/vlm_audit.py', 'score', P], P).strip())
        sound(P); film_video(P, P / 'renders/final.mp4', f'&blur={b}', 30, False); print(P / 'renders/final.mp4', f'{time.time() - t0:.0f}s')
