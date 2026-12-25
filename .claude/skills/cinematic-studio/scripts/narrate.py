#!/usr/bin/env python3
"""The narrator: Kokoro (kokoro-onnx, local), spoken in a few act-sized takes so the intonation carries.
  narrate.py <project>      script.json -> data/narration.wav + data/lines.json (exact line times)
  narrate.py --self-test
  narrate.py --check-words  say each pronunciation override and print what Whisper hears
script.json "voice": "blend" (default: 0.55 michael + 0.30 fenrir + 0.15 heart) or one Kokoro voice name.
The model, trim() and silences() come from the studio's voice.py; word alignment from its words.py.
"""
import importlib.util, json, re, sys
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

BLEND = {'am_michael': .55, 'am_fenrir': .30, 'af_heart': .15}
ACTS = (1.08, 1.04, .96, .95)   # hook, setup, impact, payoff
PIVOT = .20
TURN = re.compile(r'^(but|then|now|until|suddenly|instead|except)\b', re.I)
SAY = {'esophagus': 'ɪsˈɑːfəɡəs', 'peristalsis': 'pˌɛɹɪstˈɔːlsɪs', 'ischemia': 'ɪskˈiːmiə', 'necrosis': 'nəkɹˈoʊsɪs',
       'peritonitis': 'pˌɛɹɪtənˈaɪɾɪs', 'laparoscopic': 'lˌæpəɹəskˈɑːpɪk'}
OVERRIDE = re.compile(r'\b(' + '|'.join(SAY) + r')\b', re.I)

def studio(name):
    d = next(p / 'work/studio/zackd/scripts' for p in [Path.cwd().resolve(), *Path.cwd().resolve().parents] if (p / 'work/studio/zackd').is_dir())
    s = importlib.util.spec_from_file_location(name, d / f'{name}.py'); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m

def phonemes(text, to_ph):
    """None when the engine can read the text itself; else its phonemes with our words spliced in"""
    if not OVERRIDE.search(text): return None
    parts = OVERRIDE.split(text)   # odd places are the override words
    out = ''
    for i, p in enumerate(parts):
        q = SAY[p.lower()] if i % 2 else to_ph(p).strip() if p.strip() else ''
        if q: out += ('' if not out or re.match(r'[,.?!;:]', q) else ' ') + q
    return out

def takes(lines):
    """-> [[line indexes]]: whole sentences packed into takes of about 30 words, about four for a short film, never a stub"""
    sents, cur = [], []
    for i, l in enumerate(lines):
        cur.append(i)
        if re.search(r'[.?!]["\')]*$', l['text'].strip()) or l.get('break') or i == len(lines) - 1: sents.append(cur); cur = []
    words = [sum(len(lines[i]['text'].split()) for i in s) for s in sents]
    n = max(1, min(round(sum(words) / 30), sum(words) // 21, len(sents)))
    # the split into n runs of sentences that is closest to even (least squares), by dynamic programming
    total = sum(words) / n; best = {(0, 0): (0.0, [])}
    for k in range(1, n + 1):
        for b in range(k, len(sents) + 1):
            best[k, b] = min((best[k - 1, a][0] + (sum(words[a:b]) - total) ** 2, best[k - 1, a][1] + [(a, b)]) for a in range(k - 1, b) if (k - 1, a) in best)
    out = [[i for s in sents[a:b] for i in s] for a, b in best[n, len(sents)][1]]
    # a line with its own "pace" is the author's wish: it gets its own take, however short
    split = []
    for t in out:
        for j, i in enumerate(t):
            if j == 0 or lines[i].get('pace', 1.0) != lines[t[j - 1]].get('pace', 1.0): split.append([])
            split[-1].append(i)
    return split

def act_speed(k, n):
    """the first take is the hook, the last the payoff; the ones between go from setup to impact"""
    if k == 0: return ACTS[0]
    if k == n - 1: return ACTS[3]
    return ACTS[1] if k <= (n - 2) / 2 else ACTS[2]

def breaks(x, sr, times, quiet):
    """where each line ends and the next starts inside one take. times: one (start, end) per word, grouped by line"""
    out = []
    for before, after in zip(times, times[1:]):
        c = (before[-1][1] + after[0][0]) / 2
        near = [q for q in quiet if abs((q[0] + q[1]) / 2 - c) < .3]
        out.append(min(near, key=lambda q: abs((q[0] + q[1]) / 2 - c)) if near else (c, c))
    return out

def assemble(parts, sr):
    """parts: [(audio, [(line index, start, end, pause after or None=leave it)])] in order, one entry per line"""
    out, lines, t = [], {}, 0.0
    for x, rows in parts:
        add = 0.0; done = 0   # seconds added before this point of the take, samples already written
        for n, (i, a, b, want) in enumerate(rows):
            lines[i] = [t + a + add, t + b + add]
            if n == len(rows) - 1 or want is None: continue
            p, q = int(b * sr), int(rows[n + 1][1] * sr); pad = np.zeros(int(want * sr))   # the take's own pause makes way for the wanted one
            out += [x[done:p], pad]; done = q; add += (len(pad) - (q - p)) / sr
        out.append(x[done:]); t += len(x) / sr + add
        tail = np.zeros(int((rows[-1][3] or 0) * sr)); out.append(tail); t += len(tail) / sr
    return np.concatenate(out), lines

def main(P):
    from kokoro_onnx import Kokoro
    V, W = studio('voice'), studio('words'); V.ensure_models(); SR = V.SR
    S = json.loads((P / 'script.json').read_text()); L = S['lines']; name = S.get('voice', 'blend'); speed = S.get('speed', 1.0)
    k = Kokoro(str(V.KDIR / 'kokoro-v1.0.onnx'), str(V.KDIR / 'voices-v1.0.bin'))
    voice = sum(w * k.get_voice_style(n) for n, w in BLEND.items()) if name == 'blend' else name
    lang = 'en-gb' if name != 'blend' and name.startswith('b') else 'en-us'
    try:
        from faster_whisper import WhisperModel
        ear = WhisperModel('small.en', device='cpu', compute_type='int8')
    except Exception as e:
        ear = None; print(f'Whisper unavailable ({type(e).__name__}): line breaks are placed by length')
    T = takes(L); parts = []
    for n, take in enumerate(T):
        text = ' '.join(L[i]['text'] for i in take); ph = phonemes(text, lambda s: k.tokenizer.phonemize(s, lang))
        p = speed * act_speed(n, len(T)) * float(L[take[0]].get('pace', 1.0))
        x = V.trim(np.asarray(k.create(ph or text, voice=voice, speed=p, lang=lang, is_phonemes=ph is not None)[0], dtype=np.float64))
        dur = len(x) / SR; heard = []
        if ear and len(take) > 1:
            segs, _ = ear.transcribe(signal.resample_poly(x, 2, 3).astype(np.float32), word_timestamps=True, vad_filter=False)
            heard = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]
        said = [L[i]['text'].split() for i in take]; at = W.align([w for s in said for w in s], heard, 0.0, dur)
        times, c = [], 0
        for s in said: times.append(at[c:c + len(s)]); c += len(s)
        cut = breaks(x, SR, times, V.silences(x))
        rows = []
        for j, i in enumerate(take):
            a = cut[j - 1][1] if j else 0.0; b = cut[j][0] if j < len(cut) else dur
            turns = i + 1 < len(L) and TURN.match(L[i + 1]['text'])
            ends = re.search(r'[.?!]["\')]*$', L[i]['text'].strip())
            want = L[i]['gap'] if 'gap' in L[i] else PIVOT if (ends and turns) or j == len(take) - 1 else None
            rows.append((i, a, b, float(want) if want is not None else None))
        parts.append((x, rows)); print(f'take {n + 1}: {len(text.split())} words at x{p:.2f}', flush=True)
    lead = np.zeros(int(S.get('lead', .4) * SR)); y, at = assemble(parts, SR)
    y = np.concatenate([lead, y, np.zeros(int(float(S.get('outro', .9)) * SR))]); y = y / (np.abs(y).max() + 1e-9) * .9
    lines = [{'i': i, 'text': l['text'], 'start': round(at[i][0] + len(lead) / SR, 3), 'end': round(at[i][1] + len(lead) / SR, 3)} for i, l in enumerate(L)]
    for l in lines: print(f"{l['i']:2d} {l['start']:6.2f}-{l['end']:6.2f}  {l['text']}")
    (P / 'data').mkdir(exist_ok=True); wavfile.write(P / 'data/narration.wav', SR, (y * 32767).astype(np.int16))
    (P / 'data/lines.json').write_text(json.dumps({'duration': round(len(y) / SR, 3), 'voice': name, 'speed': speed, 'lines': lines}, indent=1))

def check_words():
    from kokoro_onnx import Kokoro
    from faster_whisper import WhisperModel
    V = studio('voice'); k = Kokoro(str(V.KDIR / 'kokoro-v1.0.onnx'), str(V.KDIR / 'voices-v1.0.bin')); ear = WhisperModel('small.en', device='cpu', compute_type='int8')
    voice = sum(w * k.get_voice_style(n) for n, w in BLEND.items())
    for word in SAY:
        ph = phonemes(f'The doctor said {word}, and explained it.', lambda s: k.tokenizer.phonemize(s, 'en-us'))
        x, sr = k.create(ph, voice=voice, speed=.85, is_phonemes=True)
        segs, _ = ear.transcribe(signal.resample_poly(x, 2, 3).astype(np.float32)); heard = ' '.join(s.text.strip() for s in segs)
        print(f"{'ok  ' if word in heard.lower() else 'MISS'} {word}: {heard}")

def self_test():
    L = [dict(text=' '.join(['w'] * n) + '.') for n in (11, 10, 12, 9, 10, 11, 12, 17, 12, 13)]
    T = takes(L); w = [sum(len(L[i]['text'].split()) for i in t) for t in T]
    assert [i for t in T for i in t] == list(range(10)) and len(T) == 4 and all(21 <= n <= 36 for n in w), w
    assert takes([dict(text='two words.')]) == [[0]]
    assert len(takes([dict(text='a b c.'), dict(text='d e f.', pace=1.1), dict(text='g.')])) == 3
    assert [act_speed(i, 4) for i in range(4)] == list(ACTS) and act_speed(2, 3) == ACTS[3]
    assert phonemes('Plain words.', str) is None and phonemes('The Necrosis, then.', str) == 'The ' + SAY['necrosis'] + ', then.'
    sr = 100; x = np.ones(5 * sr)
    y, at = assemble([(x, [(0, 0, 2, .5), (1, 2.2, 5, .2)]), (x, [(2, 0, 5, None)])], sr)
    assert abs(at[1][0] - at[0][1] - .5) < .03 and abs(at[2][0] - at[1][1] - .2) < .03 and abs(len(y) / sr - 10.5) < .03, (at, len(y) / sr)
    print('SELF-TEST OK')

if __name__ == '__main__':
    if '--self-test' in sys.argv: self_test()
    elif '--check-words' in sys.argv: check_words()
    else: main(Path(sys.argv[1]).resolve())
