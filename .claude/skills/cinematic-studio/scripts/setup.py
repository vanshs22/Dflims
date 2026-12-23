#!/usr/bin/env python3
"""Build the render engine from the user's zackd-skill.zip into work/studio, then apply our overlay.
Usage: setup.py path/to/zackd-skill.zip [--dest work/studio]"""
import argparse, shutil, zipfile
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent

def patch(f, old, new):
    s = f.read_text(encoding='utf-8')
    if new in s: return
    if old not in s: raise SystemExit(f'patch failed: {f.name}: {old!r} not found (different zip version?)')
    f.write_text(s.replace(old, new, 1), encoding='utf-8')

def studio(sets):
    """Shape and depth: spotlit backdrop, stronger key-to-fill ratio and rim, glass with a darker body and bright edges."""
    patch(sets, "scene.environmentIntensity = 0.85;", "scene.environmentIntensity = 0.55;")
    patch(sets, "scene.background = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#' + top.getHexString()); gr.addColorStop(1, '#' + bot.getHexString()); g.fillStyle = gr; g.fillRect(0, 0, w, h); });",
          "const hex = (c, l) => '#' + c.clone().offsetHSL(0, 0, l).getHexString();\n  scene.background = canvasTex(256, 512, (g, w, h) => { const gr = g.createRadialGradient(w * 0.5, h * 0.36, 0, w * 0.5, h * 0.4, h * 0.66); gr.addColorStop(0, hex(top, 0.06)); gr.addColorStop(0.5, hex(bot, -0.04)); gr.addColorStop(1, hex(bot, -0.3)); g.fillStyle = gr; g.fillRect(0, 0, w, h); });")
    patch(sets, "DirectionalLight('#FFF1E0', 2.4); key.position.set(-1.6, 3.2, 2.6)", "DirectionalLight('#FFEBD2', 3.1); key.position.set(-2.4, 2.9, 1.9)")
    patch(sets, "DirectionalLight('#D8F0FF', 1.8)", "DirectionalLight('#CFE8FF', 3.4)")
    patch(sets, "DirectionalLight('#BFE6FF', 0.5)", "DirectionalLight('#BFE6FF', 0.25)")
    patch(sets, "float a = clamp((0.08 + 0.85 * f) * uS, 0.0, 1.0); gl_FragColor = vec4(uCol * (0.85 + 0.35 * f), a);",
          "float a = clamp((0.16 + 0.8 * f) * uS, 0.0, 1.0); gl_FragColor = vec4(mix(uCol * vec3(0.22, 0.4, 0.55), uCol * 1.2, smoothstep(0.05, 0.75, f)), a);")

def unzip(src, dest):
    root = dest.resolve()
    with zipfile.ZipFile(src) as z:
        for i in z.infolist():
            if not (root / i.filename).resolve().is_relative_to(root): raise SystemExit(f'unsafe path in zip: {i.filename}')
        z.extractall(root)

def motion_patch(main_js):
    """outgoing shot keeps moving during a transition, plus a black-free 'smash' impact cut"""
    patch(main_js, "tr.run ? pd + lt : pd - 1e-3, tr.run ? t : at - 1e-3", "tr.run !== false ? pd + lt : pd - 1e-3, tr.run !== false ? t : at - 1e-3")
    patch(main_js, "  c.drawImage(B, 0, 0);   // unknown type: hard cut", """  if (type === 'smash') {   // hard cut, a two-frame flash, the new picture lands from slightly too close
    const s = 1 + 0.1 * Math.pow(1 - p, 3);
    c.drawImage(B, W * (1 - s) / 2, H * (1 - s) / 2, W * s, H * s);
    if (p < 0.25) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6 * (1 - p / 0.25); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    return;
  }
  c.drawImage(B, 0, 0);   // unknown type: hard cut""")

def sound_patch(mix_py):
    """real recorded sounds (assets/sfx), music at an even level under the voice, and moments where the music drops out"""
    patch(mix_py, "    fn = FX.get(c['type'])\n    if not fn: return None", """    wav = Path(SFX_DIR) / f"{c['type']}.wav"
    if wav.exists():                                                             # recorded sound: even loudness, 9 dB under the voice at gain 0.5
        x = load_audio(wav).mean(1); x = x[:int(c['dur'] * SR)] if c.get('dur') else x; n = min(len(x), SR // 20); x[-n:] *= np.linspace(1, 0, n)
        w = SR // 10; loud = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same').max()) + 1e-9
        x = x / loud * db(VOICE_RMS_DB - 9) * c.get('gain', 0.5) * 2; return np.clip(x, -0.7, 0.7)
    fn = FX.get(c['type'])
    if not fn: return None""")
    patch(mix_py, "def render_fx(c):", "SFX_DIR = 'assets/sfx'\ndef render_fx(c):")
    patch(mix_py, "m[:len(a)] = a.mean(1); m /= np.abs(m).max() + 1e-9\n        m = np.stack([m, m], 1) * db(-24 if voice is not None else -20)",
          """a = np.tile(a, (int(np.ceil(N / len(a))), 1))[:N]; m[:len(a)] = a.mean(1); m[-SR:] *= np.linspace(1, 0, SR)[-min(SR, N):]
            m = m / (np.sqrt(np.mean(m ** 2)) + 1e-9) * db(VOICE_RMS_DB - DOC_UNDER_DB)
        else: m = m / (np.abs(m).max() + 1e-9) * db(-24 if voice is not None else -20)
        m = np.stack([m, m], 1)""")
    patch(mix_py, "            m = m / (np.sqrt(np.mean(m ** 2)) + 1e-9) * db(VOICE_RMS_DB - DOC_UNDER_DB)\n        else", """            w = int(SR * 1.5); lv = np.sqrt(signal.fftconvolve(m ** 2, np.ones(w) / w, 'same').clip(1e-9)); m = m / np.maximum(lv, 0.25 * np.median(lv))   # recorded music swings by 15 dB: hold it level under the voice
            m = m / (np.sqrt(np.mean(m ** 2)) + 1e-9) * db(VOICE_RMS_DB - DOC_UNDER_DB - 1)
        else""")
    patch(mix_py, "    if m is not None: mix += m\n", """    if m is not None:
        for c in cj['cues']:                                                     # the music holds its breath before a big moment
            if c['type'] == 'drop':
                i0, i1, r = int(c['t'] * SR), int((c['t'] + c.get('dur', 1.2)) * SR), SR // 5; env = np.interp(np.arange(N), [i0 - r, i0, i1, i1 + r], [1, 0.04, 0.04, 1]); m *= env[:, None]
        mix += m
""")
    patch(mix_py, "        x = render_fx(c)\n        if x is None: print", "        if c['type'] == 'drop': continue\n        x = render_fx(c)\n        if x is None: print")

def film_patch(main_js):
    """?blur=N: average N moments inside each frame's shutter = real motion blur; no black fades, so the short loops"""
    patch(main_js, "    OP.draw = draw;", """    const BLUR = +(new URLSearchParams(location.search).get('blur') || 1), acc = layer(), XX = acc.getContext('2d');
    OP.draw = BLUR < 2 ? draw : (t) => { for (let i = 0; i < BLUR; i++) { draw(t + (i / BLUR - 0.5) * 0.5 / 30); XX.globalAlpha = 1 / (i + 1); XX.drawImage(cv, 0, 0); } MAIN.setTransform(1, 0, 0, 1, 0, 0); MAIN.globalAlpha = 1; MAIN.drawImage(acc, 0, 0); };""")
    patch(main_js, "\n  drawCaption(t);", "\n  if (!location.search.includes('nocaps')) drawCaption(t);")
    patch(main_js, "OP.frame = (t, q = 0.92) => { draw(t);", "OP.frame = (t, q = 0.92) => { OP.draw(t);")
    patch(main_js, "Math.min(clamp(t / 0.25), clamp((T.dur - t) / 0.4))", "1")
    patch(main_js.parent / 'core/captions.js', "lineEnd + 0.35 : next.s) : T.dur", "lineEnd + 0.35 : next.s) : lineEnd + 0.4")

def apply_overlay(engine):
    core = engine / 'src/core'
    for f in (SKILL / 'overlay').glob('*.js'): shutil.copy(f, core / f.name)
    hero = core / 'hero.js'
    patch(hero, "import { realHead } from './anatomy.js';", "import { realHead } from './anatomy.js';\nimport { enhanceHero, life } from './quality.js';")
    patch(hero, "api.ARMDOWN = 0.82;", "const fx = enhanceHero(group, meshes, B, hair);\n  const xr = api.setXray; api.setXray = (on) => { xr(on); fx.visible(!on); return api; };\n  api.ARMDOWN = 0.82;")
    patch(hero, "api.pose({});\n  return api;", "const posed = api.pose; api.pose = (o) => { posed(o); life(B, group, window.__t || 0); return api; };\n  api.pose({});\n  return api;")
    patch(core.parent / 'main.js', "function draw(t) {\n  t = clamp(t, 0, T.dur - 1e-4);", "function draw(t) {\n  t = clamp(t, 0, T.dur - 1e-4); window.__t = t;")
    motion_patch(core.parent / 'main.js'); film_patch(core.parent / 'main.js'); sound_patch(engine / 'tools/mix.py')
    studio(core / 'sets.js')
    moods = core / 'moods.js'   # wide-open lids read as a blank stare
    patch(moods, "alert: { lid: -0.16", "alert: { lid: -0.07")
    patch(moods, "wired: { lid: -0.27", "wired: { lid: -0.13")
    patch(moods, "const KEYS = ['smile'", """Object.assign(P, {   // big readable faces
  strain: { smile: -0.35, lid: 0.5, brow: -0.7, knit: 1.2, head: [0.1, 0, 0.03], neck: [0.05, 0, 0], spine: [0.04, 0, 0], jaw: 0, nod: 0, jit: 1, blinkRate: 0 },
  tickle: { smile: -0.1, lid: 0.3, brow: 1.1, knit: 0.8, head: [-0.2, 0, 0.03], neck: [-0.08, 0, 0], spine: [-0.05, 0, 0], jaw: 1, nod: 0, jit: 0.3, blinkRate: 0 },
  sneeze: { smile: 0.3, lid: 0.56, brow: -0.4, knit: 1.2, head: [0.12, 0, 0], neck: [0.05, 0, 0], spine: [0.05, 0, 0], jaw: 1.7, nod: 0, jit: 0, blinkRate: 0 },
  shock: { smile: -0.3, lid: -0.15, brow: 1.3, knit: 0.3, head: [-0.1, 0, 0], neck: [-0.06, 0, 0], spine: [-0.05, 0, 0], jaw: 1.2, nod: 0, jit: 0.4, blinkRate: 0.4 },
  pain: { smile: -0.9, lid: 0.3, brow: 0.5, knit: 1.3, head: [0.08, 0, 0.08], neck: [0.04, 0, 0], spine: [0.05, 0, 0], jaw: 0.5, nod: 0, jit: 0.5, blinkRate: 1.2 },
});
const KEYS = ['smile'""")
    eng = core / 'engine.js'
    patch(eng, "uWarm: { value: 0.04 } },", "uWarm: { value: 0.04 }, uSharp: { value: 0.35 }, uCon: { value: 0.12 }, uSat: { value: 1.06 } },")
    patch(eng, "uniform float uVig, uGrain, uTime, uWarm;", "uniform float uVig, uGrain, uTime, uWarm, uSharp, uCon, uSat;")
    patch(eng, "vec2 d = vUv - 0.5; d.x *= 0.5625;", """vec2 d = vUv - 0.5; d.x *= 0.5625;
      vec2 px = vec2(1.0 / 1080.0, 1.0 / 1920.0);
      vec3 nb = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
      c.rgb = clamp(c.rgb + clamp(c.rgb - nb * 0.25, -0.08, 0.08) * uSharp * 2.0, 0.0, 1.0);
      c.rgb = mix(c.rgb, c.rgb * c.rgb * (3.0 - 2.0 * c.rgb), uCon);
      c.rgb = mix(vec3(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722))), c.rgb, uSat);""")

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('zip'); ap.add_argument('--dest', default='work/studio'); a = ap.parse_args()
    dest = Path(a.dest).resolve(); dest.mkdir(parents=True, exist_ok=True)
    unzip(a.zip, dest)
    z = dest / 'zackd'
    for p in [z / 'engine', *(z / 'demo').iterdir()]:
        link = p / 'assets'
        if not link.exists(): link.symlink_to(z / 'assets/shared')
        apply_overlay(p)
    print('READY', z)

if __name__ == '__main__': main()
