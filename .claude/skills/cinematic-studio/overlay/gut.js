// "gut": a thick-walled tube along a path, with an optional window cut into it that shows the three layers of the wall. Verbs: peristalsis, pinch, ischemia, tear.
// "shape": "gullet" (ribbed) or "stomach" (a bulged "radius": [..] along the path, amber fluid) fill in what the film leaves out.
import * as THREE from 'three';
import { createBiologicalTissueMaterial, tearEdge, FLAT, THIN, GRIP_MAX } from './bio_shaders.js';

const V = (a) => new THREE.Vector3(...a), ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** a named place: one triangle of no area. Nothing is drawn, but a camera and a rule can measure it (a bare Object3D has no surface) */
export const pointMesh = (name) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.name = name; return m; };
// from, to (share of the wall), layer, colour: mucosa, muscle, serosa
const LAYERS = [[0, 0.4, 0, '#D9545C'], [0.4, 0.78, 0.5, '#8E2F33'], [0.78, 1, 1, '#F0A58C']];

const SHAPES = {
  gullet: { path: [[0.015, 0.5, 0], [-0.015, 0.17, 0], [0.015, -0.17, 0], [0, -0.5, 0]], radius: 0.06, ribs: 0.14, window: 120 },
  stomach: { path: [[-0.03, 0.31, 0], [0.04, 0.18, 0], [0.08, 0.01, 0], [0.03, -0.13, 0], [-0.11, -0.18, 0], [-0.25, -0.14, 0]], radius: [0.035, 0.085, 0.125, 0.115, 0.065, 0.03], wall: 0.022, window: { open: 150, from: 0.1, to: 0.9 }, fluid: 0.45 },
};

/** c = { path: [[x,y,z],...] (from the thing's "at"), radius: of the hollow (0.1), or [..] spread along the path, wall (0.4 x radius), ribs: depth of the rings as a share of radius,
 *  window: degrees open or {open, from, to (0..1 of the length), face: [x,y,z]}, fluid: how full (0..1 of the height), sss: two-pass light, shape: a name in SHAPES }
 *  cut: the window is one flat plane this share of the radius in front of the centreline (in place of the edges along the radius), wave: how deep peristalsis squeezes (0.3)
 *  for gi_tract.js: curve (in place of path), radiusAt(u), rings: the u of every ring, span: [first ring, last ring] this piece builds (no end cap where the tube goes on), fluid: {share, from, to} */
export function gut(c) {
  if (c.shape) { if (!SHAPES[c.shape]) throw new Error(`"gut" "shape": "${c.shape}"? Use ${Object.keys(SHAPES)}`); c = { ...SHAPES[c.shape], ...c }; }
  if (!c.curve && !(c.path?.length >= 2)) throw new Error('"gut" needs "path": [[x, y, z], ...] with 2 points or more');
  const prof = [].concat(c.radius ?? 0.1), R = Math.max(...prof), W = c.wall ?? R * 0.4, win = typeof c.window === 'number' ? { open: c.window } : c.window, face = V(win?.face || [0, 0, 1]).normalize();
  const curve = c.curve || new THREE.CatmullRomCurve3(c.path.map(V), false, 'centripetal'), len = curve.getLength(), NA = c.rings ? c.rings.length - 1 : Math.max(40, Math.min(200, Math.round(len / (R * 0.2)))), NT = 48;
  const [first, last] = c.span || [0, NA], NS = last - first;
  const all = Array.from({ length: NA + 1 }, (_, i) => { const u = c.rings ? c.rings[i] : i / NA, p = curve.getPointAt(u), T = curve.getTangentAt(u), N = face.clone().addScaledVector(T, -face.dot(T)).normalize(); return { u, p, T, N, B: T.clone().cross(N) }; });
  // radius of the hollow ring by ring, and how fast it changes, so ribs and bulges catch the light
  const spline = prof.length > 1 && new THREE.SplineCurve(prof.map((r, i) => new THREE.Vector2(i, r)));
  all.forEach((f) => { f.r = (c.radiusAt ? c.radiusAt(f.u) : spline ? spline.getPoint(f.u).y : prof[0]) * (1 + (c.ribs ?? 0) * Math.cos((f.u * len * Math.PI * 2) / (R * 1.2))); });
  all.forEach((f, i) => { const a = Math.max(0, i - 1), b = Math.min(NA, i + 1); f.dr = (all[b].r - all[a].r) / ((all[b].u - all[a].u) * len); });
  const at = all.slice(first, last + 1);   // after the slopes, so two pieces share the same normals at their joint
  // with "cut", the cells next to the window end on its plane at every depth of the wall, so the cut face is flat and shows the full thickness
  const half = win && c.cut != null ? (Math.ceil((((win.open ?? 130) / 2) * NT) / 360 - 0.5) / NT) * 2 * Math.PI : 0;
  const turnAt = (i, j, s) => { let q = (j / NT) * Math.PI * 2; if (!half || s == null) return q; q = ((q + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; const a = Math.abs(q), e = Math.acos((c.cut * at[i].r) / (at[i].r + W * s)); return Math.sign(q) * (a < half ? (a / half) * e : e + ((a - half) / (Math.PI - half)) * (Math.PI - e)); };
  const dir = (i, j, s) => { const q = turnAt(i, j, s), f = at[i]; return f.N.clone().multiplyScalar(Math.cos(q)).addScaledVector(f.B, Math.sin(q)); };
  const nrm = (i, j, s) => dir(i, j, s).addScaledVector(at[i].T, -at[i].dr).normalize();
  // a cell of the wall that the window takes away; theta 0 looks along "face". Where a tear opens, the window on its side is whole, a slot on the other side keeps showing what is inside: "shut" = [u, half length in m, side]
  let shut = null;
  const gone = (i, j) => { if (!win) return false; const u = (at[Math.max(0, i)].u + at[Math.min(NS, i + 1)].u) / 2; const q = (((j + 0.5 + NT) % NT) / NT) * 360; if (shut && Math.abs(u - shut[0]) * len < shut[1] && (q > 180 ? q - 360 : q) * shut[2] > -18) return false; return u > (win.from ?? 0) && u < (win.to ?? 1) && Math.min(q, 360 - q) < (win.open ?? 130) / 2; };

  let A;
  const vert = (i, p, n, col, layer) => { const f = at[i]; A.position.push(p.x, p.y, p.z); A.normal.push(n.x, n.y, n.z); A.color.push(col.r, col.g, col.b); A.aCentre.push(f.p.x, f.p.y, f.p.z); A.aAxis.push(f.T.x, f.T.y, f.T.z); A.aArcS.push(f.u * len); A.aLayer.push(layer); };
  const wallAt = (i, j, share) => at[i].p.clone().addScaledVector(dir(i, j, share), at[i].r + W * share);
  // one quad, corners as (i, j, share), with a given normal per corner; wound to face that normal
  function quad(k, normal, col, layer) {
    const P = k.map(([i, j, s]) => wallAt(i, j, s)), N = k.map(normal), flip = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).add(P[2].clone().sub(P[0]).cross(P[3].clone().sub(P[0]))).dot(N[0]) < 0;
    for (const n of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) vert(k[n][0], P[n], N[n], col, layer);
  }
  const inner = new THREE.Color(LAYERS[0][3]), outer = new THREE.Color(LAYERS[2][3]);
  function build() {
  A = { position: [], normal: [], color: [], aCentre: [], aAxis: [], aArcS: [], aLayer: [] };
  for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) {
    const k = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    if (!gone(i, j)) { quad(k.map((q) => [...q, 0]), ([a, b, s]) => nrm(a, b, s).negate(), inner, 0); quad(k.map((q) => [...q, 1]), ([a, b, s]) => nrm(a, b, s), outer, 1); }
    // the cut faces: wherever wall meets nothing (window edges and both ends), in the three layer colours
    const faces = [];
    if (!gone(i, j)) {
      if (gone(i, j + 1)) faces.push([[i, j + 1], [i + 1, j + 1], ([a, b]) => (half ? at[a].N.clone() : dir(a, b + NT / 4))]);
      if (gone(i, j - 1)) faces.push([[i, j], [i + 1, j], ([a, b]) => (half ? at[a].N.clone() : dir(a, b + NT / 4).negate())]);
      if (i === 0 ? first === 0 : gone(i - 1, j)) faces.push([[i, j], [i, j + 1], ([a]) => at[a].T.clone().negate()]);
      if (i === NS - 1 ? last === NA : gone(i + 1, j)) faces.push([[i + 1, j], [i + 1, j + 1], ([a]) => at[a].T.clone()]);
    }
    for (const [a, b, n] of faces) for (const [s0, s1, layer, hex] of LAYERS) quad([[...a, s0], [...b, s0], [...b, s1], [...a, s1]], n, new THREE.Color(hex), layer || 0.02);
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['aCentre', 3], ['aAxis', 3], ['aArcS', 1], ['aLayer', 1]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(A[name], size));
  return geo;
  }

  const mat = createBiologicalTissueMaterial({ twoPassSSS: !!c.sss, scale: R }), U = mat.bio;
  U.uWaveLen.value = Math.max(R * 4, len / 4); U.uPinchW.value = R * 1.1; U.uTearR.value = 0; U.uWall.value = W;
  mat.side = THREE.DoubleSide;   // through a tear the eye meets the far wall from behind, never the backdrop
  const mesh = new THREE.Mesh(build(), mat); mesh.customDepthMaterial = mat.depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const group = new THREE.Group(); group.add(mesh);
  // the broken edge of a tear: a swollen, ragged lip that rolls from the outer face through the thickness of the wall to the lining. [height as a share of the wall, share of the tear's radius, colour]
  const LIP = [[0.96, 1.2, '#4A1330'], [1.22, 1.1, '#6E1420'], [1.2, 0.99, '#A01E22'], [0.85, 0.92, '#8A1418'], [0.4, 0.93, '#5A0A10'], [0, 0.98, '#2A0408'], [-0.08, 1.12, '#140204']], NL = 96;
  const lip = new THREE.Mesh(new THREE.BufferGeometry(), mat); lip.frustumCulled = false; lip.visible = false; lip.castShadow = lip.receiveShadow = true; lip.customDepthMaterial = mat.depth; group.add(lip);
  { const n = LIP.length * (NL + 1), g = lip.geometry, idx = []; for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['aCentre', 3], ['aAxis', 3], ['aArcS', 1], ['aLayer', 1]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size), size)); g.attributes.aLayer.array.fill(2);
    LIP.forEach(([, , hex], k) => { const q = new THREE.Color(hex); for (let a = 0; a <= NL; a++) g.attributes.color.setXYZ(k * (NL + 1) + a, q.r, q.g, q.b); if (k) for (let a = 0; a < NL; a++) { const i = (k - 1) * (NL + 1) + a, j = i + NL + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); } }); g.setIndex(idx); }
  let lipAt = '';
  function rag(f, d, size) {
    const key = `${f.u} ${size.toFixed(5)}`; if (key === lipAt) return; lipAt = key; const g = lip.geometry.attributes, B = d.clone().cross(f.T), c = new THREE.Vector3(), p = new THREE.Vector3();
    LIP.forEach(([high, wide], k) => { for (let a = 0; a <= NL; a++) { const q = (a / NL) * Math.PI * 2, rough = 1 + 0.5 * Math.sin(7 * q + 2) * Math.sin(4 * q) + 0.2 * Math.sin(13 * q), e = size * tearEdge(q) * (1 + (wide - 1) * rough), x = Math.cos(q) * e, y = Math.sin(q) * e, h = f.r + W * (high > 1 ? 1 + (high - 1) * rough : high), i = k * (NL + 1) + a;
      c.copy(f.p).addScaledVector(f.T, x); p.copy(c).addScaledVector(B, y).addScaledVector(d, Math.sqrt(Math.max(0, h * h - y * y)));
      g.position.setXYZ(i, p.x, p.y, p.z); g.aCentre.setXYZ(i, c.x, c.y, c.z); g.aAxis.setXYZ(i, f.T.x, f.T.y, f.T.z); g.aArcS.setX(i, f.u * len + x); } });
    for (const n of ['position', 'aCentre', 'aAxis', 'aArcS']) g[n].needsUpdate = true; lip.geometry.computeVertexNormals();
  }
  const spot = pointMesh('pinch'), mouth = pointMesh('hole'); group.add(spot, mouth);   // mouth: where the hole is
  if (typeof c.fluid === 'number' && c.fluid) group.add(liquid(at, dir, NS, NT, Math.min(1, c.fluid), null, U.uTime));
  else if (c.fluid) { const a = at.findIndex((f) => f.u >= c.fluid.from), b = at.findLastIndex((f) => f.u <= c.fluid.to); group.add(liquid(at.slice(a, b + 1), (i, j) => dir(i + a, j), b - a, NT, c.fluid.share, face, U.uTime)); }
  group.userData.rest = at.map((f) => f.p); const lumen = group.userData.lumen = { points: at.map((f) => f.p.clone()), radius: R };

  const keys = { peristalsis: [], pinch: [], ischemia: [], tear: [] };
  const val = (n, t) => keys[n].reduce((v, k) => (t < k.t ? v : v + (k.v - v) * (k.d > 0 ? ease((t - k.t) / k.d) : 1)), 0);
  let toward = null, speed = 1, where = 0.5, squash = 1;
  const O = {
    group, mats: [mat],
    part: (n) => (n === 'pinch' ? spot : n === 'hole' ? mouth : undefined),
    /** a verb: from t, over d seconds, to "amount" */
    key(name, t, d, amount, more = {}) { keys[name].push({ t, d, v: amount }); keys[name].sort((a, b) => a.t - b.t); if (more.toward) toward = more.toward; if (more.speed != null) speed = more.speed; if (more.at != null) where = more.at; if (more.squash != null) squash = more.squash; },
    rings: at, wall: W, len, uniforms: U, val, keys,
    /** where the wall's shader puts a point p of ring f (tear left out): keep in step with gutMove in bio_shaders.js */
    moved(p, f) {
      const s = f.u * len, d = p.clone().sub(f.p).multiplyScalar(1 - U.uWaveAmp.value * (1 - ease((s - U.uCalm.value.x) / 0.1) * (1 - ease((s - U.uCalm.value.y) / 0.1))) * Math.max(0, Math.sin((s / U.uWaveLen.value - U.uPhase.value) * 6.28318)) ** 4), x = (s - U.uPinchS.value) / U.uPinchW.value;
      const D = U.uPinchDir.value, R0 = U.uPinchR.value, g = Math.exp(-(x ** 4)) * U.uPinchAmt.value, l = d.length() + 1e-6, was = d.dot(D), inner = (was / l) * Math.min(l, R0);
      const e = was + (Math.min(inner, R0 * FLAT) + (was - inner) * (1 + (THIN - 1) * ease((inner / R0 - 0.45) / (FLAT - 0.45))) - was) * (inner >= 0 ? Math.min(1, g / GRIP_MAX) : 0);
      return d.addScaledVector(D, e * (1 - 0.55 * g) - was).add(f.p).addScaledVector(D, U.uShift.value * Math.exp(-((x / 1.7) ** 4)));
    },
    update(fill, t = 0) {
      U.uTime.value = t; U.uWaveAmp.value = (c.wave ?? 0.3) * val('peristalsis', t); U.uPhase.value = t * speed;
      // where the pinch is: the point of this tube nearest to what it is drawn to, else "at"
      let i0 = at.reduce((b, f, i) => (Math.abs(f.u - where) < Math.abs(at[b].u - where) - 1e-9 ? i : b), 0), want = null;
      if (Array.isArray(toward)) want = V(toward);
      else if (toward?.group) { group.updateWorldMatrix(true, false); toward.group.updateWorldMatrix(true, false);
        const theirs = toward.group.userData.rest; let best = 1e9;
        at.forEach((f, i) => theirs.forEach((q) => { const w = group.worldToLocal(toward.group.localToWorld(q.clone())), d = w.distanceTo(f.p); if (d < best - 1e-6) { best = d; i0 = i; want = w.add(f.p).multiplyScalar(0.5); } })); }
      else if (toward) throw new Error('"pinch": "toward" is a point [x, y, z] or another gut');
      if (Array.isArray(toward)) at.forEach((f, i) => { if (f.p.distanceTo(want) < at[i0].p.distanceTo(want)) i0 = i; });
      const f = at[i0], to = want ? want.clone().sub(f.p) : face.clone().cross(f.T), far = to.length();
      to.normalize(); U.uPinchS.value = f.u * len; U.uPinchDir.value.copy(to);
      const a = val('pinch', t); U.uPinchAmt.value = squash * ease((a - 0.3) / 0.7); const lean = a < 0 ? a : ease(a / 0.7);   /* the walls lean over to each other first, then go flat */ U.uPinchR.value = f.r;
      const press = Math.min(1, squash / GRIP_MAX); U.uShift.value = want ? lean * Math.max(0, far - (f.r + W + (f.r * (FLAT - 1) + W * (THIN - 1)) * press) * (1 - 0.55 * squash)) : 0;   // the outer faces meet
      const starved = U.uIschemia.value = val('ischemia', t);
      // the hole opens towards the lens, a little to the squeezed side, on wall the window leaves whole
      const hole = Math.max(val('tear', t), 0.5 * ease((starved - 0.92) / 0.08)), rt = half ? 1.15 * f.r : 0.72 * Math.min(f.r, W * 3), phi = ((half ? 84 : 18) * Math.PI) / 180,   /* with a flat window the hole goes through the squeezed wall itself, seen on the cut face */
      d = face.clone().multiplyScalar(Math.cos(phi)).addScaledVector(want ? to : f.T.clone().cross(face), Math.sin(phi)).normalize();
      // that side of the window is whole only from the key that opens the tear (put a cut there); before it the window shows what is inside
      const whole = win && !half && (hole > 0 || keys.tear.some((k) => k.v > 0 && t >= k.t));
      if (whole ? shut?.[0] !== f.u : shut) { shut = whole ? [f.u, rt * 2.6, Math.sign((want ? to : f.T.clone().cross(face)).dot(f.B)) || 1] : null; mesh.geometry.dispose(); mesh.geometry = build(); }
      U.uDeadC.value.copy(f.p).addScaledVector(want ? to : d, f.r + W * 0.5); U.uTearT.value.copy(f.T); U.uTearN.value.copy(d); lip.visible = hole > 0.01; if (lip.visible) rag(f, d, rt * hole);
      U.uTear.value = hole; U.uTearR.value = rt * hole; U.uTearC.value.copy(f.p).addScaledVector(d, f.r + W * 0.5);
      lumen.points.forEach((p, i) => p.copy(at[i].p).addScaledVector(to, U.uShift.value * Math.exp(-(((at[i].u - f.u) * len / (U.uPinchW.value * 1.7)) ** 4))));
      if (half) { mouth.position.copy(O.moved(U.uTearC.value, f)).addScaledVector(f.N, c.cut * f.r); U.uClip.value.set(f.N.x, f.N.y, f.N.z, f.p.dot(f.N) + c.cut * f.r); } else mouth.position.copy(U.uTearC.value).addScaledVector(to, U.uShift.value);
      spot.position.copy(f.p).addScaledVector(to, U.uShift.value).addScaledVector(face, f.r);
    },
    prepass: mat.sssPass && ((renderer, camera) => mat.sssPass(renderer, mesh, camera)),
  };
  O.update(0, 0);
  return O;
}

// what a stomach holds: the hollow again, a little smaller, everything above the level pressed flat onto it
// shortcut: it does not follow peristalsis or a pinch; give it the wall's deformation if a film squeezes a full stomach
// "face": the front is cut flat where the window is, like a tank's glass, so it never bulges out of the opening
function liquid(at, dir, NS, NT, share, face, uTime) {
  const low = Math.min(...at.map((f) => f.p.y - f.r)), level = low + share * (Math.max(...at.map((f) => f.p.y + f.r)) - low), pos = [], idx = [];
  at.forEach((f, i) => { for (let j = 0; j <= NT; j++) { const p = f.p.clone().addScaledVector(dir(i, j), i && i < NS ? f.r * 0.93 : 0); if (face) p.addScaledVector(face, -Math.max(0, p.clone().sub(f.p).dot(face) - f.r * 0.3)); pos.push(p.x, Math.min(p.y, level), p.z); } });
  for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const a = i * (NT + 1) + j, b = a + NT + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#E8930C', emissive: '#7A3A00', emissiveIntensity: 0.45, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.6 }));
  // faint caustics: the light net a moving surface throws through the liquid, cells sized to the vessel
  const uCell = { value: 3.5 / Math.max(1e-4, at.reduce((s, f) => s + f.r, 0) / at.length) };
  m.material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime, uCell });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime, uCell; varying vec3 vC;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 q = vC * uCell; q += 0.7 * sin(q.yzx * 1.3 + uTime * vec3(0.9, 1.1, 0.7));
    totalEmissiveRadiance += vec3(1.0, 0.72, 0.3) * 0.28 * pow(max(0.0, 1.0 - abs(sin(q.x) + sin(q.y + uTime * 0.8) + sin(q.z)) / 1.2), 4.0); }`);
  };
  m.material.customProgramCacheKey = () => 'fluid-caustics';
  m.name = 'fluid'; m.userData.level = level; return m;
}
