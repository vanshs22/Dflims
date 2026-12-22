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

def apply_overlay(engine):
    core = engine / 'src/core'
    for f in (SKILL / 'overlay').glob('*.js'): shutil.copy(f, core / f.name)
    hero = core / 'hero.js'
    patch(hero, "import { realHead } from './anatomy.js';", "import { realHead } from './anatomy.js';\nimport { enhanceHero, life } from './quality.js';")
    patch(hero, "api.ARMDOWN = 0.82;", "const fx = enhanceHero(group, meshes, B, hair);\n  const xr = api.setXray; api.setXray = (on) => { xr(on); fx.visible(!on); return api; };\n  api.ARMDOWN = 0.82;")
    patch(hero, "api.pose({});\n  return api;", "const posed = api.pose; api.pose = (o) => { posed(o); life(B, group, window.__t || 0); return api; };\n  api.pose({});\n  return api;")
    patch(core.parent / 'main.js', "function draw(t) {\n  t = clamp(t, 0, T.dur - 1e-4);", "function draw(t) {\n  t = clamp(t, 0, T.dur - 1e-4); window.__t = t;")
    motion_patch(core.parent / 'main.js')
    studio(core / 'sets.js')
    moods = core / 'moods.js'   # wide-open lids read as a blank stare
    patch(moods, "alert: { lid: -0.16", "alert: { lid: -0.07")
    patch(moods, "wired: { lid: -0.27", "wired: { lid: -0.13")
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
