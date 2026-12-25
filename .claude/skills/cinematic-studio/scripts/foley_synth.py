#!/usr/bin/env python3
"""Procedural foley (numpy/scipy only, nothing downloaded), used by sound.py under these cue names.
  foley_synth.py --self-test
gulp, squelch, pulse, flatline, clack, tear, xray, ecg, tray; mallet() is the "music": "mallet" bed.
"""
import numpy as np
from scipy import signal

SR = 48000
def t_(d): return np.arange(int(d * SR)) / SR
def unit(x): return x / (np.abs(x).max() + 1e-9)
def _rng(): return np.random.default_rng(11)
def noise(d): return _rng().standard_normal(int(d * SR))
def band(x, lo, hi): return signal.sosfilt(signal.butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def put(y, at, x):
    i = int(at * SR); n = min(len(x), len(y) - i)
    if n > 0: y[i:i + n] += x[:n]
def edge(x, a=.004): n = min(int(a * SR), len(x) // 2); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n); return x
def tone(f, d, k): t = t_(d); return np.sin(2 * np.pi * f * t) * np.exp(-t * k) * np.minimum(1, t / .001)

def gulp(d=.45, **_):
    """noise through a low-pass that dives from 8 kHz to 600 Hz, then the throat closing"""
    x = noise(d); y = np.empty_like(x); n = len(x); step = 240; z = np.zeros((1, 2))
    for i in range(0, n, step):
        sos = signal.butter(2, 8000 * (600 / 8000) ** (i / n), 'low', fs=SR, output='sos'); y[i:i + step], z = signal.sosfilt(sos, x[i:i + step], zi=z)
    y = unit(y) * np.sin(np.pi * np.minimum(1, t_(d) / d)) ** .7 * .7; t = t_(.14)
    put(y, d * .6, np.sin(2 * np.pi * (240 * t - 600 * t * t)) * np.exp(-t * 26)); return unit(edge(y))

def squelch(d=1.4, **_):
    """peristalsis: wet squeezes travelling along, one every third of a second"""
    r = _rng(); y = np.zeros(int(d * SR))
    for at in np.arange(0, d - .2, .34):
        t = t_(.3); f = r.uniform(220, 380); put(y, at, (.5 * band(r.standard_normal(len(t)), f, f * 3) + .6 * np.sin(2 * np.pi * (f * t + 260 * t * t))) * np.sin(np.pi * t / .3) ** 3 * (1 + .25 * np.sin(2 * np.pi * r.uniform(5, 8) * t)))
    return unit(edge(y))

def pulse(d=4.0, flat=False, **_):
    """65 BPM heartbeat heard inside a vessel; flat=True: it stops two thirds through and a tone holds"""
    y = np.zeros(int(d * SR)); stop = d * 2 / 3 if flat else d
    for at in np.arange(0, stop, 60 / 65):
        put(y, at, tone(58, .2, 22)); put(y, at + .28, .65 * tone(72, .16, 28))
    if flat: put(y, stop, .25 * edge(np.sin(2 * np.pi * 440 * t_(d - stop)), .03))
    return unit(y)

def flatline(d=4.0, **_): return pulse(d, flat=True)

def clack(d=.5, **_):
    """two neodymium magnets snapping (2.4 + 4.8 kHz) with the wet thump of what is caught between"""
    y = np.zeros(int(d * SR)); put(y, 0, tone(2400, .12, 55)); put(y, 0, .7 * tone(4800, .08, 80)); put(y, 0, .8 * band(noise(.008), 2000, 9000))
    put(y, .006, 1.1 * tone(75, .3, 18)); put(y, .006, .5 * band(noise(.12), 200, 900) * np.exp(-t_(.12) * 30)); return unit(y)

def tear(d=.9, **_):
    """wet fibres giving way one after another, faster and faster, then a hiss"""
    r = _rng(); y = np.zeros(int(d * SR)); at = 0.0
    while at < d * .55:
        t = t_(.014); put(y, at, band(r.standard_normal(len(t)), 350, 4200) * np.exp(-t * 280) * r.uniform(.4, 1)); at += r.uniform(.004, .022) * (1.2 - at / d)
    h = t_(d * .6); put(y, d * .4, .3 * unit(band(noise(d * .6), 1800, 9000)) * np.minimum(1, h / .03) * np.exp(-h * 5)); return unit(edge(y))

def xray(d=.3, **_):
    y = np.zeros(int(d * SR))
    for at, a in ((0, 1.0), (.09, .7)): put(y, at, a * band(noise(.02), 1500, 8000) * np.exp(-t_(.02) * 240))
    put(y, .09, .2 * tone(120, .2, 14)); return unit(y)

def ecg(d=3.3, **_):
    y = np.zeros(int(d * SR))
    for at in np.arange(0, d - .1, 60 / 72): put(y, at, edge(tone(960, .12, 12), .006))
    return unit(y)

def tray(d=.8, **_):
    """something small dropped in a steel tray: inharmonic ring, one bounce"""
    hit = sum(a * tone(f, d, k) for f, a, k in ((1870, 1, 9), (3120, .6, 13), (5340, .35, 19), (7900, .2, 30)))
    y = hit.copy(); put(y, .13, .4 * hit); return unit(edge(y))

def mallet(d, bpm=105, **_):
    """plucked/mallet bed: eighth notes over four chords, stereo (n, 2)"""
    y = np.zeros((int(d * SR), 2)); step = 30 / bpm
    chords = ((57, 60, 64, 69), (53, 57, 60, 65), (48, 55, 60, 64), (55, 59, 62, 67))
    for k in range(int(d / step) + 1):
        midi = chords[k // 16 % 4][(0, 2, 1, 3, 2, 1, 3, 2)[k % 8]]; f = 440 * 2 ** ((midi - 69) / 12)
        x = tone(f, .5, 9); put(x, 0, .3 * tone(4 * f, .15, 30)); x = x * (1 if k % 2 == 0 else .7); side = .35 + .3 * (k % 2)
        i = int(k * step * SR); n = min(len(x), len(y) - i)
        if n > 0: y[i:i + n] += x[:n, None] * (1 - side, side)
    return unit(y)

SOUNDS = dict(gulp=gulp, squelch=squelch, pulse=pulse, flatline=flatline, clack=clack, tear=tear, xray=xray, ecg=ecg, tray=tray)

def self_test():
    for n, f in SOUNDS.items(): x = f(); assert np.isfinite(x).all() and .9 < np.abs(x).max() <= 1.001 and np.array_equal(x, f()), n
    def bright(x): s = np.abs(np.fft.rfft(x)); return (s * np.fft.rfftfreq(len(x), 1 / SR)).sum() / s.sum()
    g = gulp(); assert bright(g[:4800]) > 2 * bright(g[9600:14400]), 'gulp must dive'
    c = np.abs(np.fft.rfft(clack())); f = np.fft.rfftfreq(int(.5 * SR), 1 / SR)
    for hz in (2400, 4800): assert c[abs(f - hz) < 30].max() > 3 * np.median(c[abs(f - hz) < 600]), hz
    assert np.abs(flatline()[-SR // 2:-SR // 4]).max() > .1 and mallet(2).shape == (2 * SR, 2); print('SELF-TEST OK')

if __name__ == '__main__': self_test()
