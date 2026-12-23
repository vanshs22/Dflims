// Living tubes through the body: nerve (sparks run along it), artery, vein, airway. Follows the body as it moves.
import * as THREE from 'three';
const SEG = 28;
export const FIBRES = {
  nerve: { color: '#FFAA00', spark: '#FFE27A', radius: 0.0085, density: 5.5, dir: -1, rough: 0.35 },   // touch travels up to the brain
  artery: { color: '#D9263A', spark: '#FF6A5A', radius: 0.0055, density: 4, dir: 1, rough: 0.3 },
  vein: { color: '#3E63C9', spark: '#86A8FF', radius: 0.0055, density: 3, dir: -1, rough: 0.3 },
  windpipe: { color: '#E9938C', spark: '#BFF4FF', radius: 0.0105, density: 9, dir: 1, rough: 0.32, rings: true, arrows: true },   // pale rings of cartilage; can bulge and tear
  air: { color: '#8FE6FF', spark: '#FFFFFF', radius: 0.0055, density: 16, dir: 1, rough: 0.25, arrows: true },
  airway: { color: '#8FE3D0', spark: '#E4FFF8', radius: 0.012, density: 3, dir: 1, rough: 0.4 },
};
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const bump = (x, w) => Math.exp(-(x * x) / (w * w));

export function fibre(kind, { radius, color } = {}) {
  const D = { ...FIBRES[kind] }; if (radius) D.radius = radius; if (color) D.color = color;
  const RINGS = D.rings ? 560 : 260;
  const N = (RINGS + 1) * (SEG + 1), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), glo = new Float32Array(N * 3), idx = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  for (const [n, a] of [['position', pos], ['normal', nor], ['color', col], ['aGlow', glo]]) g.setAttribute(n, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: D.rough, clearcoat: 0.8, clearcoatRoughness: 0.2, sheen: 0.4, side: D.rings ? THREE.DoubleSide : THREE.FrontSide });
  const U = { uOpenC: { value: new THREE.Vector3() }, uOpenR: { value: 1e6 }, uTear: { value: new THREE.Vector4(0, 0, 0, 0) }, uAxis: { value: new THREE.Vector3(0, 1, 0) } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aGlow; varying vec3 vGl; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGl = aGlow; vWp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGl; varying vec3 vWp; uniform vec3 uOpenC; uniform float uOpenR; uniform vec4 uTear; uniform vec3 uAxis; float tearD(){ vec3 q = vWp - uTear.xyz; float al = dot(q, uAxis), ac = length(q - al * uAxis), an = atan(al, ac); return length(vec2(al * 0.62, ac)) * (1.0 + 0.1 * sin(an * 5.0) + 0.05 * sin(an * 11.0 + 1.0)) / max(uTear.w, 1e-6); }').replace('#include <clipping_planes_fragment>', 'if (distance(vWp, uOpenC) > uOpenR) discard; float tD = uTear.w > 0.0002 ? tearD() : 9.0; if (tD < 1.0) discard;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.01, 0.02), smoothstep(1.7, 1.05, tD)); if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.32, 0.03, 0.04);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGl * (gl_FrontFacing ? smoothstep(1.0, 2.2, tD) : 0.0);');
  };
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = true;
  // air cannot be seen, so arrowheads carry it: drawn over the tube, still behind nothing
  const NA = 16, heads = D.arrows && new THREE.InstancedMesh(new THREE.ConeGeometry(1, 2.1, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthTest: false, depthWrite: false, toneMapped: false }), NA);
  if (heads) { heads.frustumCulled = false; heads.renderOrder = 20; heads.castShadow = false; mesh.add(heads); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3();
  const base = new THREE.Color(), hot = new THREE.Color('#FF2E2E'), dead = new THREE.Color('#6d7178'), cart = new THREE.Color('#FBF0DE'), sp = new THREE.Color(), c = new THREE.Color();
  const T = new THREE.Vector3(), Nn = new THREE.Vector3(), Bn = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  return {
    mesh, D,
    /** show only inside a person's open window (null = always) */
    window(w) { if (w) { U.uOpenC = w.uOpenC; U.uOpenR = w.uOpenR; } },
    /** pts = world points; s = { phase, flow 0..1, wild 0..1, squeeze 0..1, at 0..1 (where), color, dead 0..1, size, show 0..1, bulge 0..1, tear metres, side = world direction the tear faces }; t = film time */
    update(pts, s, t) {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = curve.getLength(), R = D.radius * (s.size ?? 1); mesh.visible = (s.show ?? 1) > 0.01; if (!mesh.visible) return;
      if (s.at) { const ls = curve.getLengths(), f = s.at * (ls.length - 1), i0 = Math.floor(f); s = { ...s, at: (ls[i0] + ((ls[i0 + 1] ?? ls[i0]) - ls[i0]) * (f - i0)) / L }; }   // even steps along the tube
      base.set(s.color || D.color); sp.set(D.spark); Nn.set(0, 0, 1); U.uTear.value.w = 0;
      if (heads) {
        heads.visible = s.flow > 0.02; const gap = 0.024, n = Math.min(NA, Math.floor(L / gap)), sign = s.back ? -1 : 1, off = (((s.phase * 0.02) % gap) + gap) % gap;
        for (let i = 0; i < NA; i++) {
          const x = i * gap + off, k = i < n ? Math.min(1, (x - (D.rings ? 0.055 : 0)) / 0.012, (L - x) / 0.012) * s.flow * (s.show ?? 1) : 0; if (k <= 0) { heads.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
          curve.getPointAt(Math.min(1, x / L), p); curve.getTangentAt(Math.min(1, x / L), T); Q.setFromUnitVectors(up, T.multiplyScalar(sign)); heads.setMatrixAt(i, M.compose(p, Q, one.setScalar(0.0046 * Math.max(0.01, k)))); }
        heads.instanceMatrix.needsUpdate = true; heads.material.color.set(s.color && kind === 'air' ? s.color : '#ffffff');
      }
      let torn = false;
      for (let i = 0; i <= RINGS; i++) {
        const u = i / RINGS; curve.getPointAt(u, p); curve.getTangentAt(u, T); Nn.sub(q.copy(T).multiplyScalar(Nn.dot(T))).normalize(); Bn.crossVectors(T, Nn);
        const near = bump((u - s.at) * L, 0.03) * s.squeeze, past = D.dir < 0 ? THREE.MathUtils.smoothstep(s.at - u, -0.01, 0.02) : THREE.MathUtils.smoothstep(u - s.at, -0.01, 0.02), cut = past * s.squeeze;
        const f = (((u * L * D.density - D.dir * s.phase) % 1) + 1) % 1, pulse = bump(f - 0.5, 0.1) * s.flow * (1 - cut);
        const k = Math.floor(u * L * 45), storm = s.wild * Math.max(0, hash(k, Math.floor(t * 15)) - 0.45) * 1.8, jam = s.squeeze * s.flow * bump((u - s.at - D.dir * -0.028) * L * 1.0, 0.03);
        const big = (s.bulge || 0) * bump((u - s.at) * L, 0.024), ring = D.rings ? THREE.MathUtils.smoothstep(Math.sin(u * L * 2 * Math.PI / 0.0048), -0.25, 0.45) : 0;
        const wob = s.wild * 0.0035, a = R * (1 + (D.rings ? 0.14 : kind === 'air' ? 0.3 : 0.55) * pulse + 0.7 * storm) * (1 - 0.6 * near) * (1 + 0.85 * big) * (1 + 0.075 * ring) * (s.show ?? 1), fl = 1 - 0.7 * near;
        p.x += wob * (hash(k, Math.floor(t * 20)) - 0.5); p.y += wob * (hash(k + 9, Math.floor(t * 20)) - 0.5);
        c.copy(base).lerp(dead, 0.8 * Math.max(cut, D.arrows ? 0 : s.dead || 0)).lerp(cart, 0.8 * ring).lerp(hot, Math.min(1, near * 1.2 + 0.75 * big));
        if (s.tear > 0 && !torn && u >= s.at) { torn = true; q.copy(s.side).addScaledVector(T, -s.side.dot(T)).normalize(); U.uTear.value.set(p.x + q.x * a, p.y + q.y * a, p.z + q.z * a, s.tear); U.uAxis.value.copy(T); }
        const gk = (D.rings ? 0.35 : kind === 'air' ? 0.9 : 2.4) * pulse + 3.0 * storm;
        for (let j = 0; j <= SEG; j++) {
          const an = (j / SEG) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an), o = (i * (SEG + 1) + j) * 3, nx = Nn.x * cs + Bn.x * sn, ny = Nn.y * cs + Bn.y * sn, nz = Nn.z * cs + Bn.z * sn;
          pos[o] = p.x + a * (Nn.x * cs * fl + Bn.x * sn * (2 - fl)); pos[o + 1] = p.y + a * (Nn.y * cs * fl + Bn.y * sn * (2 - fl)); pos[o + 2] = p.z + a * (Nn.z * cs * fl + Bn.z * sn * (2 - fl));
          nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
          glo[o] = sp.r * gk + hot.r * (jam * 1.6 + near * 0.9 + big * 0.35); glo[o + 1] = sp.g * gk + hot.g * (jam * 1.6 + near * 0.9); glo[o + 2] = sp.b * gk * 0.6 + hot.b * (jam * 1.6 + near * 0.9);
        }
      }
      for (const n of ['position', 'normal', 'color', 'aGlow']) g.attributes[n].needsUpdate = true;
    },
  };
}
