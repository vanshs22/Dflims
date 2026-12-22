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

def unzip(src, dest):
    root = dest.resolve()
    with zipfile.ZipFile(src) as z:
        for i in z.infolist():
            if not (root / i.filename).resolve().is_relative_to(root): raise SystemExit(f'unsafe path in zip: {i.filename}')
        z.extractall(root)

def apply_overlay(engine):
    core = engine / 'src/core'
    for f in (SKILL / 'overlay').glob('*.js'): shutil.copy(f, core / f.name)
    hero = core / 'hero.js'
    patch(hero, "import { realHead } from './anatomy.js';", "import { realHead } from './anatomy.js';\nimport { enhanceHero } from './quality.js';")
    patch(hero, "api.ARMDOWN = 0.82;", "const fx = enhanceHero(group, meshes, B, hair);\n  const xr = api.setXray; api.setXray = (on) => { xr(on); fx.visible(!on); return api; };\n  api.ARMDOWN = 0.82;")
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
