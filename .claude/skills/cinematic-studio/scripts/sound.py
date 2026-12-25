#!/usr/bin/env python3
"""The soundtrack: voice, music that follows the story, layered effects placed left and right, mastered for phones.
  sound.py <project>     reads data/cues.json, data/narration.wav, script.json -> data/mix.wav and data/sound.json (measured levels)
  sound.py --self-test
Uses the engine's own mixer (tools/mix.py) for recorded sounds and music files. Layered sounds made here:
  blast (tear, burst: body thump + wet rip + pressure + hiss tail), thump (air hits a wall), crackle (popping bubble wrap), hiss (dur), creak (dur, stretching skin), squash
"""
import importlib.util, json, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile
sys.path.insert(0, str(Path(__file__).resolve().parent)); import foley_synth

SR = 48000; rng = np.random.default_rng(7); db = lambda x: 10 ** (x / 20); t_ = lambda d: np.arange(int(d * SR)) / SR; noise = lambda d: rng.standard_normal(int(d * SR))
def band(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, min(hi, 23000)], 'band', fs=SR, output='sos'), x)
def low(x, f): return signal.sosfilt(signal.butter(2, f, 'low', fs=SR, output='sos'), x)
unit = lambda x: x / (np.abs(x).max() + 1e-9)
def stack(d, *layers):
    y = np.zeros(int(d * SR))
    for at, x in layers: i = int(at * SR); n = min(len(x), len(y) - i); y[i:i + n] += x[:n]
    return unit(y)

def thump(f=52, d=.55, **_): t = t_(d); return unit(np.sin(2 * np.pi * (f * t + 34 * (1 - np.exp(-t * 26)) / 26 * 3)) * np.exp(-t * 7.5) * np.minimum(1, t / .002) + .35 * unit(low(noise(d), 900)) * np.exp(-t * 55))
def rip(d=.26, **_):
    y = np.zeros(int(d * SR)); at = 0.0   # many small tears, faster and faster, each a short wet click
    while at < d - .012: n = int(.012 * SR); i = int(at * SR); y[i:i + n] += band(rng.standard_normal(n), 500, 5200)[:n] * np.exp(-np.arange(n) / SR * 330) * rng.uniform(.5, 1); at += rng.uniform(.002, .009)
    return unit(y + .35 * unit(band(noise(d), 700, 3800)) * np.linspace(.5, 1, len(y)))
def hiss(d=.8, **_): t = t_(d); return unit(band(noise(d), 1400, 9000) * np.minimum(1, t / .008) * np.exp(-t * 2.6 / d) * (1 + .15 * np.sin(2 * np.pi * 23 * t)))
def blast(d=1.15, **_): return stack(d, (0, 1.0 * thump(50, .7)), (0, .95 * rip(.24)), (.012, .7 * unit(low(noise(.35), 2400)) * np.exp(-t_(.35) * 13)), (.05, .34 * hiss(1.05)))
def squash(d=.16, **_): t = t_(d); return unit(band(noise(d), 250, 1800) * np.sin(np.pi * t / d) ** 2 + .5 * np.sin(2 * np.pi * (170 - 300 * t) * t) * np.exp(-t * 22))
def creak(d=1.2, **_):
    t = t_(d); f = 70 + 120 * (t / d) ** 1.6 + 8 * np.sin(2 * np.pi * 5.3 * t); saw = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR); g = .55 + .45 * np.sin(2 * np.pi * np.cumsum(9 + 16 * t / d) / SR) ** 2
    return unit(band(saw * g, 260, 2300) * (t / d) ** .8 * np.minimum(1, (d - t) / .03))
def crackle(d=.8, rate=34, **_):
    """bubble wrap under a finger: sharp little pops, each with its own pitch, close together at first"""
    y = np.zeros(int(d * SR) + 4000); at = .004
    while at < d:
        n = int(rng.uniform(.012, .03) * SR); tt = np.arange(n) / SR; f = rng.uniform(900, 3400); a = rng.uniform(.35, 1) ** 1.5; i = int(at * SR)
        y[i:i + n] += a * (np.sin(2 * np.pi * (f - f * 6 * tt) * tt) * np.exp(-tt * rng.uniform(160, 380)) + .8 * rng.standard_normal(n) * np.exp(-tt * 900)); at += rng.exponential(1 / rate) * (1 + .8 * at / d) + .004
    return unit(y)
def riser(d=1.2, **_):
    t = t_(d); return unit((band(noise(d), 600, 5000) + .4 * np.sin(2 * np.pi * np.cumsum(180 + 700 * (t / d) ** 2) / SR)) * (t / d) ** 2.4 * np.minimum(1, (d - t) / .02))
HEAVY = ('clack', 'tear', 'blast', 'thump', 'thud', 'cinematic-drum-big', 'impact-heavy-soft')
def shape(lines, drops, hits, dur):
    """decibels for the voice, one level per line, sliding in the pauses"""
    t, g = [0.0], [0.0]
    for i, l in enumerate(lines):
        a, b = l['start'], l['end']; end = lines[i + 1]['start'] if i + 1 < len(lines) else dur
        x = 1.5 if any(a - .3 <= h < end for h in hits) else -2.0 if any(a <= d < end + .1 for d in drops) else 0.0
        t += [a, max(a, b)]; g += [x, x]
    return t, g
def fade(x, a=.15): n = min(int(a * SR), len(x) // 2); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n); return x
def wind(d=4.0, **_): t = t_(d); k = np.clip(t / (.6 * d), 0, 1); return fade(unit(band(noise(d), 120, 700) * (1 - .6 * k) + band(noise(d), 500, 2600) * (.2 + .7 * k)) * (.75 + .25 * np.sin(2 * np.pi * (.6 * t + .2 * np.sin(2.1 * t)))) * (.4 + .6 * k), .3)   # rises, then holds: top speed
def flutter(d=2.0, **_): t = t_(d); return fade(unit(band(noise(d), 180, 1400) * (.85 + .15 * np.sin(2 * np.pi * (1.7 * t + .3 * np.sin(1.3 * t))))), .25)   # a flat thing flipping: soft buffeting air, never a rattle
def whistle(d=1.6, **_): t = t_(d); f = 900 + 1500 * (t / d) ** 2; return fade(unit(np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / d) ** 1.5 + .15 * band(noise(d), 1500, 6000) * (t / d)), .04)   # something diving
def tink(d=.45, f=3100, **_): t = t_(d); return unit(sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k) for a, m, k in ((1, 1, 14), (.6, 2.76, 22), (.35, 5.4, 34))) * np.minimum(1, t / .0008))
def clink(d=.7, **_): return stack(d, (0, .8 * tink(.3, 4200)), (.13, .45 * tink(.25, 4600)), (.22, .25 * tink(.2, 4400)))   # a coin settling on stone
def crack(d=.5, **_): t = t_(d); return unit(band(noise(d), 1200, 7000) * np.exp(-t * 60) + .8 * low(noise(d), 500) * np.exp(-t * 14) + .7 * np.sin(2 * np.pi * 55 * t) * np.exp(-t * 7))
def click(d=.06, **_): return stack(d, (0, unit(band(noise(.012), 1500, 8000) * np.exp(-t_(.012) * 450))), (.001, .5 * tink(.05, 2300)))   # a pin, latch or switch seating
MINE = dict(click=click, blast=blast, thump=thump, rip=rip, hiss=hiss, squash=squash, creak=creak, crackle=crackle, riser=riser, wind=wind, flutter=flutter, whistle=whistle, tink=tink, clink=clink, crack=crack, **foley_synth.SOUNDS)
BEDS = ('pulse', 'flatline', 'ecg', 'squelch')   # run under the voice, not on top of it
VOICE = ('highpass=f=80,equalizer=f=220:t=q:w=1:g=1.5,equalizer=f=3200:t=q:w=1:g=2.5,deesser,'
         'acompressor=threshold=0.089:ratio=3:attack=10:release=120:makeup=1.4:knee=4')
DUCK = ('asplit[a][b];[a]pan=stereo|c0=c0|c1=c1,acrossover=split=300 4000:order=4th[lo][mid][hi];[b]pan=stereo|c0=c2|c1=c3[key];'
        '[mid][key]sidechaincompress=threshold=0.05:ratio=6:attack=15:release=1200:detection=rms:mix=0.75[m];[lo][m][hi]amix=inputs=3:normalize=0')

def clicks(x, per_s=6.0, hold=1.5):
    """times where a sound keeps ticking: more than per_s sharp onsets a second for hold seconds"""
    h = SR // 200; y = signal.sosfilt(signal.butter(2, 500, 'high', fs=SR, output='sos'), x); e = y[:len(y) // h * h].reshape(-1, h)
    e = np.sqrt(np.convolve((e ** 2).mean(1), np.ones(3) / 3, 'same')); floor = max(e.max() * .08, 1e-4); on, last = [], -99
    for i in range(8, len(e)):
        if i - last > 10 and e[i] > floor and e[i] > 2.2 * e[i - 8:i - 2].min() + 1e-9: on.append(i * h / SR); last = i
    out = []
    for t in on:
        if sum(t <= u < t + hold for u in on) > per_s * hold and (not out or t > out[-1] + hold): out.append(round(t, 2))
    return out

def ff(x, chain, out=None):
    """run stereo or mono float audio through an ffmpeg filter chain"""
    x = np.atleast_2d(x.T).T; r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-af', chain, '-ar', str(SR), '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, out or x.shape[1]).astype(float)

def measure(x):
    """loudness (LUFS), loudness range and true peak, as a phone app would measure them"""
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128=peak=true', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode().rsplit('Summary:', 1)[-1]
    g = lambda k: float(re.search(k + r':\s+(-?[\d.]+)', r).group(1)); return dict(lufs=g('I'), range=g('LRA'), peak=g('Peak'))

LUFS, TOP, GAP = (-15.0, -13.0), -1.5, (18.0, 21.0)   # release: loudness, true peak ceiling, voice over music in LU

def loud_problems(m):
    """release gate on measured levels: {lufs, peak, music_lu (None = no music)}"""
    bad = []
    if not LUFS[0] <= m['lufs'] <= LUFS[1]: bad.append(f"loudness {m['lufs']:.1f} LUFS, want -14 +/- 1")
    if m['peak'] > TOP: bad.append(f"true peak {m['peak']:.1f} dBTP, want {TOP} or lower")
    if 'music_lu' not in m: bad.append('voice over music was never measured: mix again with sound.py')
    elif m['music_lu'] is not None and not GAP[0] <= m['music_lu'] <= GAP[1]: bad.append(f"voice {m['music_lu']:.1f} LU above the music, want {GAP[0]:.0f}-{GAP[1]:.0f}")
    return bad

def voice_over(voice, music, talk):
    """LU between voice and music while someone speaks; None without music"""
    if not np.abs(music[talk]).max() > 1e-5: return None
    return measure(np.stack([voice[talk]] * 2, 1))['lufs'] - measure(music[talk])['lufs']

def master(x, goal=-14.0, top=-2.0):   # half a dB under the gate: AAC raises peaks
    push = goal - measure(x)['lufs']
    for _ in range(4):   # raise to the goal, catch only the tallest peaks, look again
        y = ff(x * db(push), f'aresample=192000,alimiter=level=false:limit={db(top - .3):.4f}:attack=2:release=60:latency=true'); m = measure(y)
        if abs(m['lufs'] - goal) < .3: break
        push += goal - m['lufs']
    return loudnorm(y * db(min(0, top - m['peak'])), goal)

def loudnorm(x, goal=-14.0):
    """two passes, linear: measure, then one even gain to the goal"""
    want = f'loudnorm=I={goal}:TP=-1.5:LRA=9'
    with tempfile.TemporaryDirectory() as d:
        w = Path(d) / 'a.wav'; wavfile.write(w, SR, x.astype(np.float32))
        r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(w), '-af', want + ':print_format=json', '-f', 'null', '-'], capture_output=True, check=True).stderr.decode()
    m = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
    return ff(x, f"{want}:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}")

def main(P):
    sp = importlib.util.spec_from_file_location('mix', P / 'tools/mix.py'); M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M); M.SFX_DIR = str(P / 'assets/sfx')
    cj = json.loads((P / 'data/cues.json').read_text()); script = json.loads((P / 'script.json').read_text()); lines = json.loads((P / 'data/lines.json').read_text())['lines']; dur = float(cj['duration']); N = int(dur * SR) + (0 if script.get('loop') else SR // 10); M.DUR, M.N = dur, N; cues = cj['cues']
    v = M.load_audio(P / 'data/narration.wav').mean(1); v = ff(v, VOICE)[:, 0]; pk = np.sqrt(np.mean(v[np.abs(v) > .01] ** 2)) * db(9.5); v = ff(v, f'alimiter=level=false:limit={min(1, pk):.4f}:attack=2:release=40')[:, 0]; voice = np.zeros(N); n = min(N, len(v)); voice[:n] = v[:n]
    talk = np.zeros(N, bool)
    for l in lines: talk[int(l['start'] * SR):int(l['end'] * SR)] = True
    voice *= db(-19) / np.sqrt(np.mean(voice[talk] ** 2)); vpk = np.percentile(np.abs(voice[talk]), 99.9)
    drops = [c['t'] for c in cues if c['type'] == 'drop']; hits = [c['t'] for c in cues if c['type'] in HEAVY and c['t'] > 1.5]   # the voice follows the story: a little closer and lower before a silence, stronger where it lands
    voice *= db(np.interp(np.arange(N) / SR, *shape(lines, drops, hits, dur)))
    # music: a file or built-in bed; a cue can change the tune or the level, so the score follows the story
    music = np.zeros((N, 2)); tunes = [dict(t=0.0, play=script.get('music'), level=1.0)] + sorted((c for c in cues if c['type'] == 'music'), key=lambda c: c['t']); bank = {}; now = dict(tunes[0])
    for i, c in enumerate(tunes):
        now = {**now, **{k: c[k] for k in ('play', 'level') if c.get(k) is not None}}; a, b = c['t'], tunes[i + 1]['t'] if i + 1 < len(tunes) else dur + .1
        if not now['play'] or now['play'] == 'none' or b <= a: continue
        if now['play'] not in bank: M.N = N + (SR if script.get('loop') else 0); m = foley_synth.mallet(M.N / SR) if now['play'] == 'mallet' else M.make_music(now['play'], P, None); M.N = N; bank[now['play']] = m / (np.sqrt(np.mean(m[:N] ** 2)) + 1e-9) * db(-19 - 12.2 - 2)
        s, r = np.arange(N) / SR, .18; g = np.interp(s, [a - r, a, b - r, b], [0, 1, 1, 0]) if i else np.interp(s, [b - r, b], [1, 0]); music += bank[now['play']][:N] * (g * now['level'])[:, None]
    music = ff(np.column_stack([music, voice, voice]), DUCK, out=2)[:N]; music = np.pad(music, ((0, N - len(music)), (0, 0)))   # only the middle band makes way for the voice
    music[:, 1] = .75 * music[:, 1] + .25 * np.roll(music[:, 1], int(.011 * SR))   # 3 dB lower while someone speaks; a little width
    fx = np.zeros((N, 2)); big = []; room = signal.butter(1, 3200, 'low', fs=SR, output='sos')
    for c in cues:
        if c['type'] == 'music': continue
        i = int(c['t'] * SR)
        if c['type'] == 'drop':
            e = np.interp(np.arange(N), [i - SR // 12, i, i + int(c.get('dur', 1.2) * SR), i + int((c.get('dur', 1.2) + .12) * SR)], [1, .02, .02, 1]); music *= e[:, None]; continue
        if c['type'] in MINE: x = MINE[c['type']](**({'d': c['dur']} if c.get('dur') else {})) * vpk * 1.8 * c.get('gain', .5) / .8 * (.3 if c['type'] in ('wind', 'flutter') else .4 if c['type'] in BEDS else 1)   # air is a bed, far under the voice
        else:
            x = M.render_fx(c)
            if x is None: print('unknown sound, skipped:', c['type']); continue
            x = x * (1.7 if c['type'] in HEAVY else .8)
        if c['type'] in HEAVY and c.get('gain', .5) >= .7: big.append(c['t'])
        n = min(len(x), N - i)
        if n > 0 and i >= 0:
            p = (c.get('pan', 0) + 1) * np.pi / 4; L, R = np.cos(p) * 1.414, np.sin(p) * 1.414; fx[i:i + n, 0] += x[:n] * L; fx[i:i + n, 1] += x[:n] * R
            for k, (dl, g) in enumerate([(.019, .10), (.027, .10), (.041, .06), (.053, .06)]): j = i + int(dl * SR); m = min(n, N - j); y = signal.sosfilt(room, x[:m]) if m > 0 else x[:0]; fx[j:j + m, k % 2] += y * g   # the room answers a little, different on each side
    for c in cues:
        if c['type'] == 'clack': music *= np.interp(np.arange(N) / SR, [c['t'] - .02, c['t'], c['t'] + .15, c['t'] + .2], [1, .2, .2, 1])[:, None]   # the hero snap gets 150 ms to itself
    gap = voice_over(voice, music, talk)
    if gap is not None: music *= db(gap - sum(GAP) / 2)   # one gain for the whole score, so the story's own levels stay
    raw = np.stack([voice, voice], 1) + music + fx; out = master(raw)[:N]; out = np.pad(out, ((0, N - len(out)), (0, 0)))
    if script.get('loop'): n = int(.015 * SR); out[:n] *= np.linspace(0, 1, n)[:, None]; out[-n:] *= np.linspace(1, 0, n)[:, None]   # the replay joins end to start: no click
    wavfile.write(P / 'data/mix.wav', SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))
    k = np.sqrt(np.mean(out[talk] ** 2) / np.mean(raw[talk] ** 2)); rep = measure(out); rms = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9); rep['music_under'] = round(rms(voice[talk]) - rms(music[talk]), 1); lu = voice_over(voice, music, talk); rep['music_lu'] = None if lu is None else round(lu, 1); rep['voice_over_rest'] = round(rms(voice[talk]) - rms((music + fx)[talk]), 1)
    rep['big'] = [dict(t=round(t, 2), over=round(float(20 * np.log10(np.abs(out[int(t * SR):int((t + .5) * SR)]).max() / (np.percentile(np.abs(k * voice[talk]), 99.9) + 1e-9))), 1)) for t in big]; rep['cues'] = len(cues); rep['clicks'] = clicks(fx.mean(1))
    (P / 'data/sound.json').write_text(json.dumps(rep)); print(f"sound: {rep['lufs']:.1f} LUFS, range {rep['range']:.1f}, true peak {rep['peak']:.1f} dB, music {rep['music_under']} dB under the voice, biggest hits {[b['over'] for b in rep['big']]} dB over speech, {len(cues)} cues")
    if bad := loud_problems(rep): sys.exit('SOUND FAIL: ' + '; '.join(bad))
    if rep['clicks']: sys.exit(f"SOUND FAIL: rapid clicking under the film from {rep['clicks']} s: a repeating effect; remove or replace it")

def self_test():
    q = shape([dict(start=0, end=1), dict(start=2, end=3), dict(start=4, end=5)], [3.0], [4.5], 6); assert q == ([0.0, 0, 1, 2, 3, 4, 5], [0.0, 0.0, 0.0, -2.0, -2.0, 1.5, 1.5]), q
    for n, f in MINE.items(): x = f(); assert np.isfinite(x).all() and .9 < np.abs(x).max() <= 1.001, n
    y = master(np.stack([creak(3) + blast(3), creak(3)], 1) * .02); m = measure(y); assert abs(m['lufs'] + 14) < 1 and m['peak'] <= TOP, m;
    ok = dict(lufs=-14.2, peak=-1.8, music_lu=19.0); assert loud_problems(ok) == [] and loud_problems({**ok, 'music_lu': None}) == []
    assert all(loud_problems({**ok, **q}) for q in (dict(lufs=-16), dict(peak=-1.0), dict(music_lu=12), dict(music_lu=24))) and loud_problems(dict(lufs=-14, peak=-2))
    t = np.ones(3 * SR, bool); v = unit(band(noise(3), 200, 3000)) * .3; u = voice_over(v, np.stack([v, v], 1) * .1, t); assert abs(u - 20) < .5 and voice_over(v, np.zeros((3 * SR, 2)), t) is None, u
    for n, f in foley_synth.SOUNDS.items(): assert not clicks(f()), n
    u = ff(np.column_stack([np.stack([v, v], 1) * .5, v, v]), DUCK, out=2); assert u.shape == (3 * SR, 2) and np.isfinite(u).all() and np.sqrt(np.mean(u[SR:] ** 2)) < .9 * np.sqrt(np.mean((v[SR:] * .5) ** 2)), 'mid band must duck'
    w = ff(np.stack([v, v], 1), VOICE); assert np.isfinite(w).all() and len(w) == len(v)
    old = band(noise(3), 700, 5000) * (.5 + .5 * np.sin(2 * np.pi * 11 * t_(3))) ** 3; assert clicks(old) and not clicks(flutter(3)) and not clicks(wind(3)); print('SELF-TEST OK')

if __name__ == '__main__': self_test() if '--self-test' in sys.argv else main(Path(sys.argv[1]).resolve())
