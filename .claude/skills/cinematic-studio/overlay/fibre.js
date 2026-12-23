// Living tubes through the body: nerve (sparks run along it), artery, vein, airway. Follows the body as it moves.
import * as THREE from 'three';
export const FIBRES = {
  nerve: { color: '#FFAA00', spark: '#FFE27A', radius: 0.0085, density: 5.5, dir: -1, rough: 0.35 },   // touch travels up to the brain
  artery: { color: '#D9263A', spark: '#FF6A5A', radius: 0.0055, density: 4, dir: 1, rough: 0.3 },
  vein: { color: '#3E63C9', spark: '#86A8FF', radius: 0.0055, density: 3, dir: -1, rough: 0.3 },
  windpipe: { color: '#B8524F', spark: '#BFF4FF', radius: 0.0105, density: 9, dir: 1, rough: 0.32, rings: true, arrows: true },   // pale rings of cartilage; can bulge and tear
  air: { color: '#8FE6FF', spark: '#FFFFFF', radius: 0.0055, density: 16, dir: 1, rough: 0.25, arrows: true },
  airway: { color: '#8FE3D0', spark: '#E4FFF8', radius: 0.012, density: 3, dir: 1, rough: 0.4 },
};
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const slow = (a, x) => { const n = Math.floor(x), u = x - n, k = u * u * (3 - 2 * u); return hash(a, n) * (1 - k) + hash(a, n + 1) * k; };   // the same, gliding from one value to the next
const bump = (x, w) => Math.exp(-(x * x) / (w * w));
const step = THREE.MathUtils.smoothstep;
/** cartilage at x metres along a windpipe, angle an round it (0 = front): 0 = soft wall between rings, 1 = top of a ring. Rings are uneven, tilted, sometimes forked, and open at the back */
function cartilage(x, an) {
  const cs = Math.cos(an), sn = Math.sin(an), y = x / 0.0048 + 0.5 * (slow(1, x * 80) - 0.5) + 0.2 * (slow(2, x * 110) - 0.5) * cs + 0.26 * (slow(3, x * 100) - 0.5) * sn + 0.06 * Math.sin(an * 3 + x * 700), n = Math.floor(y), f = y - n - 0.5;
  const wide = 0.23 + 0.09 * hash(n, 21), fork = hash(n, 22) > 0.68 ? step(Math.sin(an + 6.28 * hash(n, 23)), 0.1, 0.7) : 0, body = 1 - step(Math.abs(f), wide - 0.13, wide + 0.1);
  return body * (1 - 0.8 * fork * bump(f, 0.075)) * (0.82 + 0.18 * hash(n, 24)) * step(cs, -0.8, -0.45);
}

/** soft things beside a windpipe: a muscle on each side and the gullet behind, so it sits in a neck and does not hang in the air */
function neighbours(U) {
  const NU = 90, NS = 40, mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.4, envMapIntensity: 0.6 }), group = new THREE.Group(), P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), q = new THREE.Vector3();
  mat.onBeforeCompile = (s) => { s.uniforms.uOpenC = U.uOpenC; s.uniforms.uOpenR = U.uOpenR; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec3 uOpenC; uniform float uOpenR;').replace('#include <clipping_planes_fragment>', 'if (distance(vWp, uOpenC) > uOpenR) discard;'); };
  // side, back, thickness (in pipe radii), colour, how stringy
  const parts = [[1.95, -0.55, 0.78, '#7A1A1E', 0.6], [-1.95, -0.55, 0.78, '#7A1A1E', 0.6], [0.15, -1.75, 0.95, '#A8545A', 0.15]].map(([x, z, r, col, string], n) => {
    const g = new THREE.BufferGeometry(), V = (NU + 1) * (NS + 1), pos = new Float32Array(V * 3), c = new Float32Array(V * 3), idx = [], base = new THREE.Color(col), pale = new THREE.Color('#B9584F'), k = new THREE.Color();
    for (let i = 0; i < NU; i++) for (let j = 0; j < NS; j++) { const a = i * (NS + 1) + j, b = a + NS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NS; j++) { const w = string * (0.65 * hash(j % NS, n) + 0.35 * slow(j % NS + 50 * n, i * 0.12)); k.copy(base).lerp(pale, w).multiplyScalar(0.85 + 0.3 * slow(n + 9, i * 0.2)); c.set([k.r, k.g, k.b], (i * (NS + 1) + j) * 3); }
    g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; group.add(m); return { g, pos, x, z, r, n, string };
  });
  return { group, update(curve, R) { for (const o of parts) { N.set(0, 0, 1);
    for (let i = 0; i <= NU; i++) { const v = i / NU, u = 0.3 + 0.62 * v; curve.getPointAt(u, P); curve.getTangentAt(u, T); N.sub(q.copy(T).multiplyScalar(N.dot(T))).normalize(); B.crossVectors(T, N); const thick = o.r * R * Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * v)), 0.4), sway = 0.25 * (slow(o.n + 30, v * 5) - 0.5);
      for (let j = 0; j <= NS; j++) { const an = j / NS * 6.2832, str = 1 + o.string * 0.09 * (hash(j % NS, o.n + 3) - 0.5), a = thick * str * Math.cos(an) * 1.05 + (o.x + sway) * R, b = thick * str * Math.sin(an) * 0.8 + o.z * R, e = (i * (NS + 1) + j) * 3; o.pos[e] = P.x + B.x * a + N.x * b; o.pos[e + 1] = P.y + B.y * a + N.y * b; o.pos[e + 2] = P.z + B.z * a + N.z * b; } }
    o.g.attributes.position.needsUpdate = true; o.g.computeVertexNormals(); } } };
}

export function fibre(kind, { radius, color } = {}) {
  const D = { ...FIBRES[kind] }; if (radius) D.radius = radius; if (color) D.color = color;
  const RINGS = D.rings ? 640 : 260, SEG = D.rings ? 72 : 28;
  const N = (RINGS + 1) * (SEG + 1), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), glo = new Float32Array(N * 3), idx = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  for (const [n, a] of [['position', pos], ['normal', nor], ['color', col], ['aGlow', glo]]) g.setAttribute(n, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: D.rough, clearcoat: D.rings ? 0.55 : 0.8, clearcoatRoughness: D.rings ? 0.3 : 0.2, sheen: D.rings ? 0 : 0.4, side: D.rings ? THREE.DoubleSide : THREE.FrontSide });
  const U = { uOpenC: { value: new THREE.Vector3() }, uOpenR: { value: 1e6 }, uTear: { value: new THREE.Vector4(0, 0, 0, 0) }, uAxis: { value: new THREE.Vector3(0, 1, 0) }, uSide: { value: new THREE.Vector3(0, 0, 1) } };
  // fine blood vessels and blotches in the wall of a windpipe, finer than its mesh
  const tube = new Float32Array(N * 2); if (D.rings) g.setAttribute('aTube', new THREE.BufferAttribute(tube, 2).setUsage(THREE.DynamicDrawUsage));
  const wall = `float tn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
    float vessel(vec2 p){ p += 1.3 * vec2(tn(p * 0.7), tn(p * 0.7 + 9.0)); return smoothstep(0.075, 0.0, abs(tn(p) - 0.5)) * smoothstep(0.35, 0.7, tn(p * 0.35 + 4.0)); }`;
  mat.onBeforeCompile = (s) => {
    if (D.rings) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aTube; varying vec2 vTube;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTube = aTube;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTube; ' + wall).replace('#include <color_fragment>', '#include <color_fragment>\n{ float v = max(vessel(vTube * 0.55), 0.8 * vessel(vTube * 1.25 + 20.0)); diffuseColor.rgb *= 0.8 + 0.4 * tn(vTube * 0.8 + 3.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.018, 0.03), 0.55 * v); }'); }
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aGlow; varying vec3 vGl; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGl = aGlow; vWp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGl; varying vec3 vWp; uniform vec3 uOpenC; uniform float uOpenR; uniform vec4 uTear; uniform vec3 uAxis; uniform vec3 uSide; float tearD(){ vec3 q = vWp - uTear.xyz; if (dot(q, uSide) < -0.006) return 9.0; float al = dot(q, uAxis), ac = abs(dot(q, cross(uAxis, uSide))), an = atan(al, ac); return length(vec2(al * 0.62, ac)) * (1.0 + 0.1 * sin(an * 5.0) + 0.05 * sin(an * 11.0 + 1.0)) / max(uTear.w, 1e-6); }').replace('#include <clipping_planes_fragment>', 'if (distance(vWp, uOpenC) > uOpenR) discard; float tD = uTear.w > 0.0002 ? tearD() : 9.0; if (tD < 1.0) discard;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.02, 0.03), smoothstep(1.6, 1.0, tD)); if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.12, 0.008, 0.015);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGl * (gl_FrontFacing ? smoothstep(1.0, 2.2, tD) : 0.0);');
  };
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = true;
  // air cannot be seen, so soft white streaks carry it: a round bright head and a fading tail show which way it goes
  const NA = 44, comet = new THREE.LatheGeometry([[0, -1], [0.35, -0.2], [0.8, 0.45], [1, 0.75], [0.75, 0.93], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 24), heads = D.arrows && new THREE.InstancedMesh(comet, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uC: { value: new THREE.Color('#ffffff') } },
    vertexShader: 'varying float vY; varying float vF; void main(){ vY = position.y * 0.5 + 0.5; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vF = abs(n.z); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 uC; varying float vY; varying float vF; void main(){ gl_FragColor = vec4(uC, 1.0 * pow(vY, 1.7) * smoothstep(1.0, 0.8, vY) * pow(vF, 2.0)); }' }), NA);
  if (heads) { heads.frustumCulled = false; heads.renderOrder = 20; heads.castShadow = false; heads.userData.noAO = true; mesh.add(heads); }
  const beside = D.rings && neighbours(U); if (beside) mesh.add(beside.group);
  if (kind === 'air') Object.assign(mat, { transparent: true, opacity: 0.2, depthWrite: false }), (mesh.castShadow = false);
  // ragged flaps that burst outward around a tear
  const NF = 7, FS = 6, fp = new Float32Array(NF * (FS + 1) * 2 * 3), fc = new Float32Array(fp.length), fi = []; for (let i = 0; i < NF; i++) for (let j = 0; j < FS; j++) { const a = (i * (FS + 1) + j) * 2; fi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); for (let k = 0; k < 6; k++) { const q = j / FS; fc.set([0.42 + 0.1 * q, 0.03 + 0.09 * q, 0.04 + 0.08 * q], (a + k % 4) * 3); } }
  const fg = new THREE.BufferGeometry(); fg.setIndex(fi); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3).setUsage(THREE.DynamicDrawUsage)); fg.setAttribute('color', new THREE.BufferAttribute(fc, 3)); const flaps = D.rings && new THREE.Mesh(fg, new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, clearcoat: 0.3, envMapIntensity: 0.5, emissive: '#8a1c1e', emissiveIntensity: 0.55 })); if (flaps) { flaps.frustumCulled = false; flaps.castShadow = true; mesh.add(flaps); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3();
  const base = new THREE.Color(), hot = new THREE.Color('#FF2E2E'), dead = new THREE.Color('#6d7178'), cart = new THREE.Color('#E3BFAE'), groove = new THREE.Color('#7A2428'), cc = new THREE.Color(), sp = new THREE.Color(), c = new THREE.Color();
  const T = new THREE.Vector3(), Nn = new THREE.Vector3(), Bn = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  return {
    mesh, D,
    /** show only inside a person's open window (null = always) */
    window(w, alone) { if (beside) beside.group.visible = !alone; if (w) { U.uOpenC = w.uOpenC; U.uOpenR = w.uOpenR; } },
    /** pts = world points; s = { phase, flow 0..1, wild 0..1, squeeze 0..1, at 0..1 (where), color, dead 0..1, size, show 0..1, bulge 0..1, tear metres, side = world direction the tear faces }; t = film time */
    update(pts, s, t) {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = curve.getLength(), R = D.radius * (s.size ?? 1); mesh.visible = (s.show ?? 1) > 0.01; if (!mesh.visible) return;
      if (s.at) { const ls = curve.getLengths(), f = s.at * (ls.length - 1), i0 = Math.floor(f); s = { ...s, at: (ls[i0] + ((ls[i0 + 1] ?? ls[i0]) - ls[i0]) * (f - i0)) / L }; }   // even steps along the tube
      base.set(s.color || D.color); sp.set(D.spark); Nn.set(0, 0, 1); U.uTear.value.w = 0;
      if (heads) {
        heads.visible = s.flow > 0.02 && U.uOpenR.value > 0.02; const sign = s.back ? -1 : 1, off = s.phase * 0.035, half = Math.max(R * 0.45, Math.abs(s.rate ?? 2) * 0.035 * 0.055);   // a streak is as long as the way it goes in about three pictures: shorter ones flicker
        for (let i = 0; i < NA; i++) {
          const x = (((i / NA * L + 0.03 * hash(i, 4) + off * (0.75 + 0.5 * hash(i, 5))) % L) + L) % L, on = hash(i, 6) < Math.min(1, 0.25 + 0.75 * s.flow), k = on ? Math.min(1, x / (half * 1.6), (L - x) / (half * 1.6)) * Math.min(1, s.flow * 1.4) * (s.show ?? 1) : 0; if (k <= 0) { heads.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
          curve.getPointAt(Math.min(1, x / L), p); curve.getTangentAt(Math.min(1, x / L), T); Bn.set(0, 0, 1).cross(T).normalize(); q.crossVectors(T, Bn); const an = hash(i, 1) * 6.283, r = R * 0.72 * Math.sqrt(hash(i, 2)); p.addScaledVector(Bn, r * Math.cos(an)).addScaledVector(q, r * Math.sin(an));
          Q.setFromUnitVectors(up, T.multiplyScalar(sign)); const w = R * (0.055 + 0.05 * hash(i, 3)) * k; heads.setMatrixAt(i, M.compose(p, Q, one.set(w, half * k * (0.7 + 0.6 * hash(i, 7)), w))); }
        heads.instanceMatrix.needsUpdate = true; heads.material.uniforms.uC.value.set(s.color && kind === 'air' ? s.color : '#ffffff');
      }
      if (beside?.group.visible) beside.update(curve, D.radius); let torn = false;
      for (let i = 0; i <= RINGS; i++) {
        const u = i / RINGS; curve.getPointAt(u, p); curve.getTangentAt(u, T); Nn.sub(q.copy(T).multiplyScalar(Nn.dot(T))).normalize(); Bn.crossVectors(T, Nn);
        const near = bump((u - s.at) * L, 0.03) * s.squeeze, past = D.dir < 0 ? THREE.MathUtils.smoothstep(s.at - u, -0.01, 0.02) : THREE.MathUtils.smoothstep(u - s.at, -0.01, 0.02), cut = past * s.squeeze;
        const f = (((u * L * D.density - D.dir * s.phase) % 1) + 1) % 1, pulse = bump(f - 0.5, 0.1) * s.flow * (1 - cut);
        const k = Math.floor(u * L * 45), storm = s.wild * Math.max(0, slow(k, t * 9) - 0.45) * 1.8, jam = s.squeeze * s.flow * bump((u - s.at - D.dir * -0.028) * L * 1.0, 0.03);
        const big = (s.bulge || 0) * bump((u - s.at) * L, 0.024);
        const wob = s.wild * 0.0035, a = R * (1 + (D.rings ? 0.14 : kind === 'air' ? 0.3 : 0.55) * pulse + 0.7 * storm) * (1 - 0.6 * near) * (1 + 0.85 * big) * (s.show ?? 1), fl = 1 - 0.7 * near;
        p.x += wob * (slow(k, t * 11) - 0.5); p.y += wob * (slow(k + 9, t * 11) - 0.5);
        c.copy(base).lerp(dead, 0.8 * Math.max(cut, D.arrows ? 0 : s.dead || 0));
        const heat = Math.min(1, near * 1.2 + (D.rings ? 0.4 : 0.75) * big); if (!D.rings) c.lerp(hot, heat);
        if (s.tear > 0 && !torn && u >= s.at) { torn = true; q.copy(s.side).addScaledVector(T, -s.side.dot(T)).normalize(); const rim = a * (D.rings ? 1.03 : 1); U.uTear.value.set(p.x + q.x * rim, p.y + q.y * rim, p.z + q.z * rim, s.tear); U.uAxis.value.copy(T); U.uSide.value.copy(q); }
        const gk = (D.rings ? 0.06 : kind === 'air' ? 0.9 : 2.4) * pulse + 3.0 * storm;
        for (let j = 0; j <= SEG; j++) {
          const an = Math.PI + (j / SEG) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an), o = (i * (SEG + 1) + j) * 3, nx = Nn.x * cs + Bn.x * sn, ny = Nn.y * cs + Bn.y * sn, nz = Nn.z * cs + Bn.z * sn;
          let r = a, k2 = c; if (D.rings) { const h = cartilage(u * L, an), soft = step(-cs, 0.45, 0.8); r = a * (0.95 + 0.115 * h - 0.14 * soft); k2 = cc.copy(c).lerp(groove, 0.5 * bump(h - 0.12, 0.12) * (1 - soft)).lerp(cart, 0.85 * h).lerp(hot, heat * (1 - 0.45 * h)); tube[o / 3 * 2] = u * L * 1000; tube[o / 3 * 2 + 1] = (an - Math.PI * 2) * R * 1000; }
          pos[o] = p.x + r * (Nn.x * cs * fl + Bn.x * sn * (2 - fl)); pos[o + 1] = p.y + r * (Nn.y * cs * fl + Bn.y * sn * (2 - fl)); pos[o + 2] = p.z + r * (Nn.z * cs * fl + Bn.z * sn * (2 - fl));
          nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; col[o] = k2.r; col[o + 1] = k2.g; col[o + 2] = k2.b;
          glo[o] = sp.r * gk + hot.r * (jam * 1.6 + near * 0.9 + big * 0.35); glo[o + 1] = sp.g * gk + hot.g * (jam * 1.6 + near * 0.9); glo[o + 2] = sp.b * gk * 0.6 + hot.b * (jam * 1.6 + near * 0.9);
        }
      }
      if (flaps) { flaps.visible = s.tear > 0.0003 && torn; if (flaps.visible) { const w = U.uTear.value, ax = U.uAxis.value, n = q.set(s.side.x, s.side.y, s.side.z).addScaledVector(ax, -s.side.dot(ax)).normalize(), b = Bn.crossVectors(ax, n), v = new THREE.Vector3(), e = new THREE.Vector3(), h = new THREE.Vector3();
        for (let i = 0; i < NF; i++) { const th = (i + 0.75 * hash(i, 8)) / NF * 6.283, r = w.w * 0.98, l = w.w * (0.45 + 1.5 * hash(i, 9)), flut = s.flow > 0 || s.jet ? 0.14 * Math.sin(t * 48 + i * 2.3) * (s.jet ?? 0) : 0; e.copy(ax).multiplyScalar(Math.cos(th) / 0.62).addScaledVector(b, Math.sin(th)); h.copy(ax).multiplyScalar(-Math.sin(th) / 0.62).addScaledVector(b, Math.cos(th));
          for (let j = 0; j <= FS; j++) { const f = j / FS, bend = f * (0.8 + 0.9 * hash(i, 5) + flut), half = r * Math.sin(Math.PI / NF) * (0.9 + 0.7 * hash(i, 6)) * Math.pow(1 - f, 0.38) * (1 + 0.22 * Math.sin(j * 2.6 + i * 1.7)) + 1e-6; v.set(w.x, w.y, w.z).addScaledVector(e, r + l * 0.55 * (1 - Math.cos(bend))).addScaledVector(n, l * Math.sin(bend) - (r * Math.sin(th)) ** 2 / (2.4 * R)); for (const [k, g2] of [[0, -1], [1, 1]]) { const o = ((i * (FS + 1) + j) * 2 + k) * 3; fp[o] = v.x + h.x * g2 * half; fp[o + 1] = v.y + h.y * g2 * half; fp[o + 2] = v.z + h.z * g2 * half; } } }
        fg.attributes.position.needsUpdate = true; fg.computeVertexNormals(); } }
      for (const n of ['position', 'normal', 'color', 'aGlow']) g.attributes[n].needsUpdate = true;
      if (D.rings) { g.attributes.aTube.needsUpdate = true; g.computeVertexNormals(); }   // real slopes, so every ring catches the light
    },
  };
}
