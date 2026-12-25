#!/usr/bin/env python3
"""Used by film.py: write() makes camera_log.json and data/scene_telemetry.json, contact() the beat sheet."""
import json, re, shutil
from causality_check import film_key, windows

def times(P, F):
    """30 moments spread over the film, and 3 inside each causality stage's spoken window (12 when it is a swallow or a clamp)"""
    L = json.loads((P / 'data/lines.json').read_text()); dur = L['duration']; T = [(i + .5) * dur / 30 for i in range(30)]
    if F.get('causality_dag'):
        for s, a, b in windows(F['causality_dag'], json.loads((P / 'data/words.json').read_text()), L['lines']):
            if a is None: continue
            close = re.search('swallow|mouth|clamp|snap|crush|pinch', f"{s.get('id')} {s.get('zone')}", re.I)
            T += [a + (b - a) * k for k in ([(i + .5) / 12 for i in range(12)] if close else (.1, .5, .9))]
    return sorted({round(min(t, dur - 1 / 30), 3) for t in T})

def write(P, F, run):
    def ask(js): return json.loads(run(['node', 'tools/capture.mjs', 'eval', js], P, QS='&res=0.1&aa=0'))
    (P / 'data/scene_telemetry.json').unlink(missing_ok=True)
    samples = ask(f'__film.telemetry({json.dumps(times(P, F))})')
    (P / 'camera_log.json').write_text(json.dumps(dict(fps=30, frames=ask('__film.cameraLog(30)'))))
    (P / 'data/scene_telemetry.json').write_text(json.dumps(dict(film=film_key(P), samples=samples)))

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
