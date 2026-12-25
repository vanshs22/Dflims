// "leak": what comes out of a hole: thick amber-green drops that swell at the lip, hang on a strand and sag away, and small sharp specks. "fill" 0..1 starts it. Its origin is the hole ("stick": "<gut>.hole"). No sprites, no cone.
import * as THREE from 'three';

const h = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

export function leak(c = {}) {
  const group = new THREE.Group();
  const wet = new THREE.MeshPhysicalMaterial({ color: c.color || '#8C940C', emissive: '#2C3400', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, transparent: true, opacity: 0.94 });
  // a teardrop, fat end down: 2 units wide, 3.2 high
  const drop = new THREE.LatheGeometry([[0, -1], [0.6, -0.82], [0.95, -0.35], [1, 0], [0.86, 0.45], [0.56, 0.9], [0.3, 1.3], [0.12, 1.62], [0, 1.72]].map((p) => new THREE.Vector2(...p)), 20);
  const neck = new THREE.CylinderGeometry(1, 0.6, 1, 10, 1, true).translate(0, -0.5, 0);   // hangs down from its top
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); group.add(m); return m; };
  const pool = add(new THREE.SphereGeometry(1, 24, 16), wet);
  // what has run out so far: one unbroken stream from the lip to a puddle on the tissue below
  const stream = add(neck, wet), puddle = add(new THREE.SphereGeometry(1, 32, 16), wet);
  const drops = Array.from({ length: 5 }, () => ({ bead: add(drop, wet), strand: add(neck, wet) }));
  const speck = new THREE.OctahedronGeometry(1), tints = ['#E9F27C', '#6E7A10', '#FFF6C0'].map((color) => new THREE.MeshBasicMaterial({ color }));
  const specks = Array.from({ length: 36 }, (_, i) => add(speck, tints[i % 3]));
  const Y = new THREE.Vector3(0, 1, 0), end = new THREE.Vector3();
  return {
    group, mats: [wet],
    update(fill, t = 0) {
      const on = Math.min(1, fill * 2);
      group.visible = fill > 0.01;
      pool.scale.set(0.011, 0.008, 0.006).multiplyScalar(on);
      const run = Math.min(1, fill * 1.6), sway = 1 + 0.12 * Math.sin(t * 5);
      stream.scale.set(0.008 * on * sway, 0.062 * run, 0.006 * on); stream.position.set(0, 0, 0.008); stream.rotation.x = -0.35;   // leans out over the lower wall
      puddle.scale.set(0.02, 0.011, 0.013).multiplyScalar(Math.max(0.001, (fill - 0.4) / 0.6)); puddle.position.set(0, -0.058, 0.03);
      drops.forEach(({ bead, strand }, i) => {
        const u = (t * 0.42 + i / drops.length + 0.07 * h(i, 1)) % 1, hang = Math.min(1, u / 0.5), v = Math.max(0, (u - 0.5) / 0.5);
        const r = (0.0035 + 0.004 * hang + 0.0015 * h(i, 2)) * on * Math.min(1, (1 - u) * 8), x = (h(i, 3) - 0.5) * 0.026;
        // out past the wall below first, then down: slow while it hangs, gravity once it lets go
        const y = -0.022 * hang * hang - 0.085 * fill * v * v, z = 0.026 * Math.sqrt(hang) + 0.006 * v;
        bead.position.set(x, y, z); bead.scale.set(r, r * (1 + 0.5 * hang - 0.3 * v), r);
        strand.visible = v < 0.35;
        end.set(x, y + bead.scale.y * 1.3, z);
        const len = end.length(), w = 0.0046 * on * (1 - 0.7 * hang) * (1 - v / 0.35);
        strand.scale.set(w, len, w); strand.position.set(0, 0, 0); strand.quaternion.setFromUnitVectors(Y, end.negate().normalize());
      });
      specks.forEach((s, i) => {
        const u = (t * (0.1 + 0.1 * h(i, 4)) + h(i, 5)) % 1, a = h(i, 6) * 6.283, reach = 0.015 + 0.07 * u * h(i, 7);
        s.visible = fill > 0.8 * h(i, 8);
        s.position.set(Math.cos(a) * reach, Math.sin(a) * reach * 0.6 - 0.05 * u * u, 0.02 + 0.04 * u * h(i, 9));
        s.scale.setScalar((0.001 + 0.0014 * h(i, 10)) * Math.min(1, u * 10, (1 - u) * 5)); s.rotation.set(i + t, i * 2 + t * 0.7, i * 3);
      });
    },
  };
}
