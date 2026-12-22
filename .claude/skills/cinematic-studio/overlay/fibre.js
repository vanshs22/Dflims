// Living tubes through the body: nerve (sparks run along it), artery, vein, airway. Follows the body as it moves.
import * as THREE from 'three';
const RINGS = 260, SEG = 14;
export const FIBRES = {
  nerve: { color: '#F6C945', spark: '#FFF3B0', radius: 0.0062, density: 5.5, dir: -1, rough: 0.35 },   // touch travels up to the brain
  artery: { color: '#D9263A', spark: '#FF6A5A', radius: 0.0055, density: 4, dir: 1, rough: 0.3 },
  vein: { color: '#3E63C9', spark: '#86A8FF', radius: 0.0055, density: 3, dir: -1, rough: 0.3 },
  airway: { color: '#8FE3D0', spark: '#E4FFF8', radius: 0.012, density: 3, dir: 1, rough: 0.4 },
};
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const bump = (x, w) => Math.exp(-(x * x) / (w * w));

export function fibre(kind, { radius, color } = {}) {
  const D = { ...FIBRES[kind] }; if (radius) D.radius = radius; if (color) D.color = color;
  const N = (RINGS + 1) * (SEG + 1), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), glo = new Float32Array(N * 3), idx = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  for (const [n, a] of [['position', pos], ['normal', nor], ['color', col], ['aGlow', glo]]) g.setAttribute(n, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: D.rough, clearcoat: 0.8, clearcoatRoughness: 0.2, sheen: 0.4 });
  const U = { uOpenC: { value: new THREE.Vector3() }, uOpenR: { value: 1e6 } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aGlow; varying vec3 vGl; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGl = aGlow; vWp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGl; varying vec3 vWp; uniform vec3 uOpenC; uniform float uOpenR;').replace('#include <clipping_planes_fragment>', 'if (distance(vWp, uOpenC) > uOpenR) discard;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGl;');
  };
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = true;
  const base = new THREE.Color(), hot = new THREE.Color('#FF2E2E'), dead = new THREE.Color('#6d7178'), sp = new THREE.Color(), c = new THREE.Color();
  const T = new THREE.Vector3(), Nn = new THREE.Vector3(), Bn = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  return {
    mesh, D,
    /** show only inside a person's open window (null = always) */
    window(w) { if (w) { U.uOpenC = w.uOpenC; U.uOpenR = w.uOpenR; } },
    /** pts = world points; s = { phase, flow 0..1, wild 0..1, squeeze 0..1, at 0..1 (where), color, dead 0..1, size, show 0..1 }; t = film time */
    update(pts, s, t) {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = curve.getLength(), R = D.radius * (s.size ?? 1); mesh.visible = (s.show ?? 1) > 0.01; if (!mesh.visible) return;
      base.set(s.color || D.color); sp.set(D.spark); Nn.set(0, 0, 1);
      for (let i = 0; i <= RINGS; i++) {
        const u = i / RINGS; curve.getPoint(u, p); curve.getTangent(u, T); Nn.sub(q.copy(T).multiplyScalar(Nn.dot(T))).normalize(); Bn.crossVectors(T, Nn);
        const near = bump((u - s.at) * L, 0.022) * s.squeeze, past = D.dir < 0 ? THREE.MathUtils.smoothstep(s.at - u, -0.01, 0.02) : THREE.MathUtils.smoothstep(u - s.at, -0.01, 0.02), cut = past * s.squeeze;
        const f = (((u * L * D.density - D.dir * s.phase) % 1) + 1) % 1, pulse = bump(f - 0.5, 0.1) * s.flow * (1 - cut);
        const k = Math.floor(u * L * 45), storm = s.wild * Math.max(0, hash(k, Math.floor(t * 15)) - 0.45) * 1.8, jam = s.squeeze * s.flow * bump((u - s.at - D.dir * -0.028) * L * 1.0, 0.03);
        const wob = s.wild * 0.0035, a = R * (1 + 0.55 * pulse + 0.7 * storm) * (1 - 0.35 * near) * (s.show ?? 1), fl = 1 - 0.62 * near;
        p.x += wob * (hash(k, Math.floor(t * 20)) - 0.5); p.y += wob * (hash(k + 9, Math.floor(t * 20)) - 0.5);
        c.copy(base).lerp(dead, 0.8 * Math.max(cut, s.dead || 0)).lerp(hot, Math.min(1, near * 1.2));
        const gk = 2.4 * pulse + 3.0 * storm;
        for (let j = 0; j <= SEG; j++) {
          const an = (j / SEG) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an), o = (i * (SEG + 1) + j) * 3, nx = Nn.x * cs + Bn.x * sn, ny = Nn.y * cs + Bn.y * sn, nz = Nn.z * cs + Bn.z * sn;
          pos[o] = p.x + a * (Nn.x * cs * fl + Bn.x * sn * (2 - fl)); pos[o + 1] = p.y + a * (Nn.y * cs * fl + Bn.y * sn * (2 - fl)); pos[o + 2] = p.z + a * (Nn.z * cs * fl + Bn.z * sn * (2 - fl));
          nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
          glo[o] = sp.r * gk + hot.r * (jam * 1.6 + near * 0.9); glo[o + 1] = sp.g * gk + hot.g * (jam * 1.6 + near * 0.9); glo[o + 2] = sp.b * gk * 0.6 + hot.b * (jam * 1.6 + near * 0.9);
        }
      }
      for (const n of ['position', 'normal', 'color', 'aGlow']) g.attributes[n].needsUpdate = true;
    },
  };
}
