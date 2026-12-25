#!/usr/bin/env python3
"""Release gate. One pass/fail table and JSON metrics.
Usage: qa.py <project> [--video x.mp4]     all gates; writes review/qa.json and review/qa_contact_sheet.png
       qa.py video.mp4 [--min 20 --max 65] the gates a file alone can answer
       qa.py --self-test"""
import argparse, json, re, subprocess, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
import flash_check, frame_check, motion_check, sound, storyboard_check, vlm_audit

HERE = Path(__file__).resolve().parent

def run(*cmd): return subprocess.run(cmd, capture_output=True, text=True, check=True)

def file_problems(info, lo, hi):
    """size, frame rate, length, and picture and sound equally long"""
    v = next(s for s in info['streams'] if s['codec_type'] == 'video'); a = next((s for s in info['streams'] if s['codec_type'] == 'audio'), None); dur = float(info['format']['duration']); bad = []
    if (v['width'], v['height']) != (1080, 1920): bad.append(f"size {v['width']}x{v['height']}, want 1080x1920")
    if v['r_frame_rate'] != '30/1': bad.append(f"fps {v['r_frame_rate']}, want 30")
    if not lo <= dur <= hi: bad.append(f'length {dur:.1f}s outside {lo}-{hi}')
    if not a: bad.append('no audio')
    elif abs(float(v['duration']) - float(a['duration'])) > 0.1: bad.append(f"picture {float(v['duration']):.2f}s but sound {float(a['duration']):.2f}s")
    return bad

def script_gate(name, *args):
    """a gate that is its own program (novelty runs in its venv, causality is optional) -> (fails, warnings, last stdout line)"""
    r = subprocess.run([sys.executable, str(HERE / name), *map(str, args)], capture_output=True, text=True, timeout=1800)
    out = r.stdout.strip().splitlines(); warn = [l for l in r.stderr.splitlines() if l.startswith('WARNING')]
    bad = [] if r.returncode == 0 else out[-12:] or r.stderr.strip().splitlines()[-3:] or [f'{name} exited {r.returncode}']
    return bad, warn, out[-1] if out else ''

def novelty_gate(video, P):
    bad, warn, last = script_gate('novelty_check.py', P or video, '--video', video)
    try: j = json.loads(last); return j['fails'], warn, j['metrics']
    except (ValueError, KeyError, TypeError): return bad or ['novelty_check.py gave no result'], warn, {}

def black_problems(video, dur):
    log = run('ffmpeg', '-hide_banner', '-ss', '0.4', '-i', video, '-t', str(max(dur - 0.9, 0.1)), '-vf', 'blackdetect=d=0.2', '-an', '-f', 'null', '-').stderr   # skip the intentional fades at both ends
    return [f'black at {float(t) + 0.4:.1f}s' for t in re.findall(r'black_start:([\d.]+)', log)]

def loudness(video):
    s = run('ffmpeg', '-hide_banner', '-nostats', '-i', video, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-').stderr.rsplit('Summary:', 1)[-1]
    return dict(lufs=float(re.search(r'I:\s+(-?[\d.]+) LUFS', s)[1]), peak=float(re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', s)[1]))

def gates(video, P, lo, hi):
    """-> (rows [(gate, fails, notes)], metrics)"""
    info = json.loads(run('ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', video).stdout); dur = float(info['format']['duration']); M = dict(video=str(video), seconds=round(dur, 2))
    rows = [('file', file_problems(info, lo, hi) + black_problems(video, dur), [])]
    S, lines = None, None
    if P:
        lines = json.loads((P / 'data/lines.json').read_text())
        try: S = frame_check.scene(P)
        except (RuntimeError, subprocess.TimeoutExpired) as e: rows.append(('renderer', [str(e)], []))
    bad, warn, m = novelty_gate(video, P); rows.append(('novelty', bad, warn)); M.update(max_static_hold=m.get('max_static_hold'), novelty=m or None)
    a, fps = flash_check.frames(video); cuts = S['cuts'] if S else [i / fps for i in flash_check.find_cuts(np.abs(np.diff(a, axis=0)).mean(axis=(1, 2, 3)))]; M['cuts'] = len(cuts)
    bad, notes, tone = frame_check.tone(frame_check.video_frames(video), 10, cuts); M.update(tone, near_black=round(tone['black_pct'] / 100, 4)); rows.append(('tone', bad, notes))
    g, gfps = motion_check.pictures(video); rows.append(('motion', motion_check.holds(g, gfps), motion_check.pops(g, gfps)))
    flash = flash_check.problems(a, fps, S['cuts'] if S else ()); rows.append(('flashes', [f'{t:.2f}s: {w}' for t, w in flash if 'only' in w], [f'{t:.2f}s: {w}' for t, w in flash if 'only' not in w]))
    rows.append(('views', [], (frame_check.view_gaps(S['p'], cuts) if S else []) + ([f'{len(cuts)} hard cuts'] if len(cuts) > 2 else [])))
    if any(s['codec_type'] == 'audio' for s in info['streams']):
        m = loudness(video); M.update(lufs=m['lufs'], true_peak=m['peak'])
        mix = json.loads((P / 'data/sound.json').read_text()) if P and (P / 'data/sound.json').exists() else {}
        if 'music_lu' in mix: m['music_lu'] = M['voice_over_music_lu'] = mix['music_lu']
        bad = sound.loud_problems(m)
        if not P: bad = [b for b in bad if 'never measured' not in b]   # a file alone holds no separate voice and music
        rows.append(('sound', bad, []))
    if S: M['renderer'] = S['gl']; rows.append(('renderer', frame_check.renderer_problems(S['gl']), []))
    if P:
        said = sum(l['end'] - l['start'] for l in lines['lines']); M['wpm'] = round(sum(len(l['text'].split()) for l in lines['lines']) / said * 60)
        sheet = P / 'review/qa_contact_sheet.png'; frame_check.contact_sheet(video, lines['lines'], sheet); M['contact_sheet'] = str(sheet)
        if (P / 'storyboard.json').exists(): rows.append(('storyboard', storyboard_check.check(json.loads((P / 'script.json').read_text()), json.loads((P / 'storyboard.json').read_text()), lines['duration']), []))
        bad, v = vlm_audit.score(P, Path(video)); M.update(v); rows.append(('vlm', bad, []))
        if (HERE / 'causality_check.py').exists():
            bad, warn, _ = script_gate('causality_check.py', P); rows.append(('causality', bad, warn))
    else: M.update(vlm_recall=None, craft=None)
    return rows, M

def table(rows, M):
    out = [f"{'PASS' if not bad else 'FAIL'}  {name}" + ''.join(f'\n        {b}' for b in bad) + ''.join(f'\n        note: {n}' for n in notes[:8]) + (f'\n        note: and {len(notes) - 8} more' if len(notes) > 8 else '') for name, bad, notes in rows]
    return '\n'.join(out + [('QA FAIL' if any(b for _, b, _ in rows) else 'QA OK'), json.dumps(M)])

def self_test():
    v = dict(codec_type='video', width=1080, height=1920, r_frame_rate='30/1', duration='30.0'); info = lambda **k: {'streams': [v, dict(codec_type='audio', duration='30.0', **k)], 'format': {'duration': '30.0'}}
    assert file_problems(info(), 20, 65) == [] and 'sound 29.00s' in file_problems({'streams': [v, dict(codec_type='audio', duration='29.0')], 'format': {'duration': '30'}}, 20, 65)[0]
    t = table([('a', [], ['x']), ('b', ['broken'], [])], {'luma': .5}); assert 'PASS  a' in t and 'FAIL  b' in t and 'QA FAIL' in t and 'QA OK' in table([('a', [], [])], {})
    assert novelty_gate('/nonexistent.mp4', None)[0] and script_gate('flash_check.py', '--self-test')[0] == []
    print('self-test OK')

def main():
    if '--self-test' in sys.argv: self_test(); return
    ap = argparse.ArgumentParser(); ap.add_argument('target'); ap.add_argument('--video'); ap.add_argument('--min', type=float, default=20); ap.add_argument('--max', type=float, default=65); a = ap.parse_args()
    t = Path(a.target).resolve(); P = t if t.is_dir() else None
    video = Path(a.video).resolve() if a.video else t if not P else next((x for x in (P / 'renders/final.mp4', P / 'renders/preview.mp4') if x.exists()), None) or sys.exit('no render yet: film.py preview')
    rows, M = gates(video, P, a.min, a.max)
    if P: (P / 'review').mkdir(exist_ok=True); (P / 'review/qa.json').write_text(json.dumps(dict(ok=not any(b for _, b, _ in rows), metrics=M, gates={n: dict(fail=b, notes=o) for n, b, o in rows}), indent=1))
    print(table(rows, M)); sys.exit(1 if any(b for _, b, _ in rows) else 0)

if __name__ == '__main__': main()
