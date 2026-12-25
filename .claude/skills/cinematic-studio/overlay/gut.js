// "gut": a thick-walled tube along a path, with an optional window cut into it that shows the three layers of the wall. Verbs: peristalsis, pinch, ischemia, tear.
import * as THREE from 'three';
import { createBiologicalTissueMaterial } from './bio_shaders.js';

const V = (a) => new THREE.Vector3(...a), ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// from, to (share of the wall), layer, colour: mucosa, muscle, serosa
const LAYERS = [[0, 0.4, 0, '#D9545C'], [0.4, 0.78, 0.5, '#8E2F33'], [0.78, 1, 1, '#F0A58C']];

/** c = { path: [[x,y,z],...] (from the thing's "at"), radius: of the hollow (0.1), wall (0.4 x radius), window: degrees open or {open, from, to (0..1 of the length), face: [x,y,z]}, sss: two-pass light } */
export function gut(c) {
  if (!(c.path?.length >= 2)) throw new Error('"gut" needs "path": [[x, y, z], ...] with 2 points or more');
  const R = c.radius ?? 0.1, W = c.wall ?? R * 0.4, win = typeof c.window === 'number' ? { open: c.window } : c.window, face = V(win?.face || [0, 0, 1]).normalize();
  const curve = new THREE.CatmullRomCurve3(c.path.map(V), false, 'centripetal'), len = curve.getLength(), NS = Math.max(40, Math.min(200, Math.round(len / (R * 0.2)))), NT = 48;
  const at = Array.from({ length: NS + 1 }, (_, i) => { const u = i / NS, p = curve.getPointAt(u), T = curve.getTangentAt(u), N = face.clone().addScaledVector(T, -face.dot(T)).normalize(); return { u, p, T, N, B: T.clone().cross(N) }; });
  const dir = (i, j) => { const q = (j / NT) * Math.PI * 2, f = at[i]; return f.N.clone().multiplyScalar(Math.cos(q)).addScaledVector(f.B, Math.sin(q)); };
  // a cell of the wall that the window takes away; theta 0 looks along "face"
  const gone = (i, j) => { if (!win) return false; const u = (i + 0.5) / NS, q = (((j + 0.5 + NT) % NT) / NT) * 360; return u > (win.from ?? 0) && u < (win.to ?? 1) && Math.min(q, 360 - q) < (win.open ?? 130) / 2; };

  const A = { position: [], normal: [], color: [], aCentre: [], aAxis: [], aArcS: [], aLayer: [] };
  const vert = (i, p, n, col, layer) => { const f = at[i]; A.position.push(p.x, p.y, p.z); A.normal.push(n.x, n.y, n.z); A.color.push(col.r, col.g, col.b); A.aCentre.push(f.p.x, f.p.y, f.p.z); A.aAxis.push(f.T.x, f.T.y, f.T.z); A.aArcS.push(f.u * len); A.aLayer.push(layer); };
  const wallAt = (i, j, share) => at[i].p.clone().addScaledVector(dir(i, j), R + W * share);
  // one quad, corners as (i, j, share), with a given normal per corner; wound to face that normal
  function quad(k, normal, col, layer) {
    const P = k.map(([i, j, s]) => wallAt(i, j, s)), N = k.map(normal), flip = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).add(P[2].clone().sub(P[0]).cross(P[3].clone().sub(P[0]))).dot(N[0]) < 0;
    for (const n of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) vert(k[n][0], P[n], N[n], col, layer);
  }
  const inner = new THREE.Color(LAYERS[0][3]), outer = new THREE.Color(LAYERS[2][3]);
  for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) {
    const k = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    if (!gone(i, j)) { quad(k.map((q) => [...q, 0]), ([a, b]) => dir(a, b).negate(), inner, 0); quad(k.map((q) => [...q, 1]), ([a, b]) => dir(a, b), outer, 1); }
    // the cut faces: wherever wall meets nothing (window edges and both ends), in the three layer colours
    const faces = [];
    if (!gone(i, j)) {
      if (gone(i, j + 1)) faces.push([[i, j + 1], [i + 1, j + 1], ([a, b]) => dir(a, b + NT / 4)]);
      if (gone(i, j - 1)) faces.push([[i, j], [i + 1, j], ([a, b]) => dir(a, b + NT / 4).negate()]);
      if (i === 0 || gone(i - 1, j)) faces.push([[i, j], [i, j + 1], ([a]) => at[a].T.clone().negate()]);
      if (i === NS - 1 || gone(i + 1, j)) faces.push([[i + 1, j], [i + 1, j + 1], ([a]) => at[a].T.clone()]);
    }
    for (const [a, b, n] of faces) for (const [s0, s1, layer, hex] of LAYERS) quad([[...a, s0], [...b, s0], [...b, s1], [...a, s1]], n, new THREE.Color(hex), layer || 0.02);
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['aCentre', 3], ['aAxis', 3], ['aArcS', 1], ['aLayer', 1]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(A[name], size));

  const mat = createBiologicalTissueMaterial({ twoPassSSS: !!c.sss, scale: R }), U = mat.bio;
  U.uWaveLen.value = Math.max(R * 4, len / 4); U.uPinchW.value = R * 1.1; U.uTearR.value = 0;
  const mesh = new THREE.Mesh(geo, mat); mesh.customDepthMaterial = mat.depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const group = new THREE.Group(); group.add(mesh);
  const spot = new THREE.Object3D(); spot.name = 'pinch'; group.add(spot);
  group.userData.rest = at.map((f) => f.p); group.userData.lumen = { points: at.map((f) => f.p.clone()), radius: R };

  const keys = { peristalsis: [], pinch: [], ischemia: [], tear: [] };
  const val = (n, t) => keys[n].reduce((v, k) => (t < k.t ? v : v + (k.v - v) * (k.d > 0 ? ease((t - k.t) / k.d) : 1)), 0);
  let toward = null, speed = 1, where = 0.5;
  const O = {
    group, mats: [mat],
    part: (n) => (n === 'pinch' ? spot : undefined),
    /** a verb: from t, over d seconds, to "amount" */
    key(name, t, d, amount, more = {}) { keys[name].push({ t, d, v: amount }); keys[name].sort((a, b) => a.t - b.t); if (more.toward) toward = more.toward; if (more.speed != null) speed = more.speed; if (more.at != null) where = more.at; },
    update(fill, t = 0) {
      U.uTime.value = t; U.uWaveAmp.value = 0.3 * val('peristalsis', t); U.uPhase.value = t * speed;
      // where the pinch is: the point of this tube nearest to what it is drawn to, else "at"
      let i0 = Math.round(where * NS), want = null;
      if (Array.isArray(toward)) want = V(toward);
      else if (toward?.group) { group.updateWorldMatrix(true, false); toward.group.updateWorldMatrix(true, false);
        const theirs = toward.group.userData.rest; let best = 1e9;
        at.forEach((f, i) => theirs.forEach((q) => { const w = group.worldToLocal(toward.group.localToWorld(q.clone())), d = w.distanceTo(f.p); if (d < best - 1e-6) { best = d; i0 = i; want = w.add(f.p).multiplyScalar(0.5); } })); }
      else if (toward) throw new Error('"pinch": "toward" is a point [x, y, z] or another gut');
      if (Array.isArray(toward)) at.forEach((f, i) => { if (f.p.distanceTo(want) < at[i0].p.distanceTo(want)) i0 = i; });
      const f = at[i0], to = want ? want.clone().sub(f.p) : face.clone().cross(f.T), far = to.length();
      to.normalize(); U.uPinchS.value = f.u * len; U.uPinchDir.value.copy(to);
      const a = val('pinch', t); U.uPinchAmt.value = a; U.uShift.value = want ? a * Math.max(0, far - (R + W) * 0.45) : 0;
      U.uIschemia.value = val('ischemia', t);
      // the hole opens on the squeezed side, turned to the lens
      const hole = val('tear', t), // just outside the window's cut edge, or the hole would fall where there is no wall
      phi = ((win && f.u > (win.from ?? 0) && f.u < (win.to ?? 1) ? (win.open ?? 130) / 2 + 20 : 40) * Math.PI) / 180,
      d = face.clone().multiplyScalar(Math.cos(phi)).addScaledVector(want ? to : f.T.clone().cross(face), Math.sin(phi)).normalize();
      U.uTear.value = hole; U.uTearR.value = R * 0.95 * hole; U.uTearC.value.copy(f.p).addScaledVector(d, R + W * 0.5);
      group.userData.lumen.points.forEach((p, i) => p.copy(at[i].p).addScaledVector(to, U.uShift.value * Math.exp(-(((at[i].u - f.u) * len / (U.uPinchW.value * 1.7)) ** 2))));
      spot.position.copy(f.p).addScaledVector(to, U.uShift.value).addScaledVector(face, R);
    },
    prepass: mat.sssPass && ((renderer, camera) => mat.sssPass(renderer, mesh, camera)),
  };
  O.update(0, 0);
  return O;
}
