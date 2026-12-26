#!/usr/bin/env python3
"""The lock does what it shows: python3 scripts/lock_test.py (needs node and one built project for three.js)"""
import shutil, subprocess, tempfile
from pathlib import Path
from film import SKILL, STUDIO

JS = """import assert from 'node:assert'; import * as THREE from 'three'; import { lock } from './objects.mjs';
const ok = lock(), bad = lock({ wrong: true }), P = (L, n) => L.part(n), near = (a, b, e, m) => assert(Math.abs(a - b) <= e, `${m}: ${a} is not ${b}`), box = (o) => new THREE.Box3().setFromObject(o);
for (const L of [ok, bad]) for (const n of ['body', 'barrel', 'key', 'bolt', 'line', ...[1, 2, 3, 4, 5].flatMap((i) => ['pin' + i, 'driver' + i, 'spring' + i])]) assert(P(L, n), 'no part ' + n);
const at = (L, k) => { L.update(k, 0); L.group.updateMatrixWorld(true); }, top = (o) => box(o).max.y, hex = (L) => '#' + P(L, 'line').material.color.getHexString().toUpperCase();
// size, and the key waits in sight outside the keyway
at(ok, 0); near(box(P(ok, 'body')).min.y, -0.4, 0.003, 'bottom'); near(box(P(ok, 'body')).max.z, 0.12, 0.003, 'cut face'); const nose = box(P(ok, 'body')).max.x, wide = nose + 0.07 - box(P(ok, 'bolt')).min.x; assert(wide > 1.1 && wide < 1.4, 'width ' + wide); assert(P(ok, 'key').visible && box(P(ok, 'key')).min.x > nose, 'the key starts outside'); assert.equal(hex(ok), '#38E1FF');
// a right key: every split on the shear radius, the line green, a full turn, the bolt back
at(ok, 1); for (let i = 1; i <= 5; i++) { near(top(P(ok, 'pin' + i)), 0.2, 0.003, 'pin top ' + i); near(box(P(ok, 'driver' + i)).min.y, 0.2, 0.003, 'driver foot ' + i); } assert.equal(hex(ok), '#4CFF7A'); near(P(ok, 'barrel').rotation.x, 0, 1e-6, 'not turned yet');
const b0 = P(ok, 'bolt').position.x; at(ok, 2); near(P(ok, 'barrel').rotation.x, 1.25, 1e-6, 'turned'); assert(P(ok, 'bolt').position.x - b0 >= 0.2, 'the bolt draws back'); at(ok, 0.96); assert.equal(hex(ok), '#38E1FF');
// a wrong key: contact, shudder, back to nothing; the bolt never moves; what blocks turns red
at(bad, 1); assert.equal(hex(bad), '#FF3B30'); const off = [1, 2, 3, 4, 5].filter((i) => Math.abs(top(P(bad, 'pin' + i)) - 0.2) > 0.01), low = [1, 2, 3, 4, 5].filter((i) => top(P(bad, 'pin' + i)) < 0.19); assert(off.length >= 3 && low.length >= 2, 'pins miss the line');
at(bad, 1.3); near(P(bad, 'barrel').rotation.x, 0.06, 1e-6, 'contact'); for (const i of low) assert(P(bad, 'driver' + i).material.emissive.r > 0.2, 'driver goes red'); const R = Array.from({ length: 101 }, (_, i) => { at(bad, 1 + i / 100); assert.equal(P(bad, 'bolt').position.x, b0); return P(bad, 'barrel').rotation.x; });
assert(Math.max(...R) <= 0.0601 && Math.min(...R) >= -1e-9 && Math.abs(R[100]) < 1e-6, 'never past the contact'); const swing = (a, b) => { const q = R.slice(a, b); return Math.max(...q) - Math.min(...q); }; assert(swing(30, 42) > 0.02 && swing(48, 56) < swing(30, 42) / 2, 'the shudder dies away');
// the blade never enters a pin: heights of both real meshes, column by column
const blade = (L) => P(L, 'key').children[0].geometry.attributes.position;
for (const L of [ok, bad]) { let last = null, lifted = 0; const p = blade(L), E = new Map(); for (let i = 0; i < p.count; i++) { const x = p.getX(i).toFixed(5); E.set(x, Math.max(E.get(x) ?? -9, p.getY(i))); }
  for (let s = 0; s < 10; s++) { at(L, s / 9); const kx = P(L, 'key').position.x; for (let i = 1; i <= 5; i++) { const o = P(L, 'pin' + i), x0 = o.position.x; for (const [x, y] of E) { const d = Math.abs(+x + kx - x0); if (d < 0.043) assert(o.position.y + L.tip(d) >= y - 0.0015, `key in pin ${i} at fill ${s / 9}`); } if (last && Math.abs(o.position.y - last[i]) > 0.01) lifted++; } last = [0, ...[1, 2, 3, 4, 5].map((i) => P(L, 'pin' + i).position.y)]; } assert(lifted > 5, 'the teeth lift the pins'); }
"""

def lock_test():
    three = next(STUDIO.glob('projects/*/vendor/three.module.js'), None) if STUDIO else None
    if not three: raise SystemExit('no engine: run scripts/setup.py and make one project first')
    with tempfile.TemporaryDirectory() as d:
        t = (SKILL / 'overlay/objects.js').read_text()
        (Path(d) / 'node_modules').mkdir(); pkg = Path(d) / 'node_modules/three'; pkg.mkdir()
        (pkg / 'package.json').write_text('{"name": "three", "type": "module", "exports": {".": "./three.module.js", "./addons/*": "./addons/*"}}')
        shutil.copy(three, pkg / 'three.module.js'); shutil.copytree(three.parent / 'addons', pkg / 'addons')
        (Path(d) / 'objects.mjs').write_text(t); (Path(d) / 't.mjs').write_text(JS)
        subprocess.run(['node', '--preserve-symlinks', 't.mjs'], cwd=d, check=True)
    print('LOCK TEST OK')

if __name__ == '__main__': lock_test()
