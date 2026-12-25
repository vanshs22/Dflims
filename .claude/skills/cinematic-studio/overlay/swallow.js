// "head": a head and neck cut down the middle, looking left, that swallows what two fingers put on its tongue.
// {"is": "head", "at": [x, y, z], "size": 1 (life size, 0.3 m tall)}; {"who": "head", "act": "swallow", "bead": "mag1"}: one bead takes 1.6 s, start the next 1 s later.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createBiologicalTissueMaterial } from './bio_shaders.js';
import { gut, pointMesh } from './gut.js';

const ONE = 1.6, CM = 0.01, HINGE = [2.5, 4], JAW = 0.25, BONE = '#EBDDBE';   // everything below is drawn in centimetres; the face looks to -x, the cut is z = 0
const step = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const spin = ([x, y], a) => { const dx = x - HINGE[0], dy = y - HINGE[1], c = Math.cos(a), s = Math.sin(a); return [HINGE[0] + dx * c - dy * s, HINGE[1] + dx * s + dy * c]; };
/** a smooth closed line through [x, y] points */
const loop = (pts, n) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal'); return Array.from({ length: n }, (_, i) => { const p = c.getPoint(i / n); return [p.x, p.y]; }); };
const nearestOn = ([px, py], [ax, ay, bx, by]) => { const dx = bx - ax, dy = by - ay, k = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return [ax + dx * k, ay + dy * k]; };
const geometry = (pos, idx, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col || new Float32Array(pos.length).fill(1), 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const setPos = (g, pos) => { g.attributes.position.array.set(pos); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); };

/** a rounded body on a closed line: it swells to "front" towards the lens and "back" away from it, highest along the line "axis" [x0, y0, x1, y1] */
function domePos(line, axis, front, back, bump) {
  const pos = [], K = 12;
  for (const h of [front, -back]) for (let k = 0; k <= K; k++) { const a = (k / K) * Math.PI / 2, s = Math.cos(a), z = Math.sin(a) * h; for (const p of line) { const m = nearestOn(p, axis), x = mix(m[0], p[0], s), y = mix(m[1], p[1], s); pos.push(x, y, z + (bump && h > 0 ? bump(x, y) * Math.sin(a) : 0)); } }
  return pos;
}
function domeIdx(n, sides = [0, 1]) {
  const K = 12, idx = [];
  for (const side of sides) for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const o = (side * (K + 1) + k) * n, a = o + i, b = o + ((i + 1) % n), c = a + n, d = b + n; side ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  return idx;
}
const area = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
const ccw = (pts) => (area(pts) < 0 ? [...pts].reverse() : pts);
const dome = (pts, axis, front, back = front, n = 72, bump) => geometry(domePos(loop(ccw(pts), n), axis, front, back, bump), domeIdx(n));

/** a tube through points [x, y, z, radius], round at both ends */
function tube(pts, n = 40, m = 20) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), r = new THREE.SplineCurve(pts.map((p, i) => new THREE.Vector2(i, p[3]))), F = c.computeFrenetFrames(n), pos = [], idx = [];
  const ring = (i, q, k) => { const p = c.getPoint(i / n), R = r.getPoint(i / n).y; p.addScaledVector(F.tangents[i], q * R); for (let j = 0; j <= m; j++) { const a = (j / m) * Math.PI * 2; const v = p.clone().addScaledVector(F.normals[i], Math.cos(a) * R * k).addScaledVector(F.binormals[i], Math.sin(a) * R * k); pos.push(v.x, v.y, v.z); } };
  for (let e = 0; e < 6; e++) ring(0, -Math.cos((e / 6) * Math.PI / 2), Math.max(1e-3, Math.sin((e / 6) * Math.PI / 2)));
  for (let i = 0; i <= n; i++) ring(i, 0, 1);
  for (let e = 1; e <= 6; e++) ring(n, Math.sin((e / 6) * Math.PI / 2), Math.max(1e-3, Math.cos((e / 6) * Math.PI / 2)));
  const rows = pos.length / 3 / (m + 1); for (let i = 0; i < rows - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  return geometry(pos, idx);
}

/** the cut face: a thick plate with a rounded edge. Points [x, y, jaw share, skin?]; the edge is skin outside and wet lining inside */
const RIM = [[0.4, 0], [0.2, -0.06], [0.06, -0.2], [0, -0.42], [0, -0.75]];
function platePos(line) {
  const n = line.length, N = line.map((_, i) => { const a = line[(i + n - 1) % n], b = line[(i + 1) % n], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; });
  return RIM.flatMap(([d, z]) => line.flatMap((p, i) => [p[0] + N[i][0] * d, p[1] + N[i][1] * d, z]));
}
function plate(line, skin, face) {
  const n = line.length, pos = platePos(line), idx = THREE.ShapeUtils.triangulateShape(line.map((_, i) => new THREE.Vector2(pos[i * 3], pos[i * 3 + 1])), []).flat(), col = [], C = [face, '#E3AD93', '#B8404A'].map((c) => new THREE.Color(c));
  for (let k = 0; k < RIM.length; k++) for (let i = 0; i < n; i++) { const c = k ? C[skin[i] ? 1 : 2] : C[0]; col.push(c.r, c.g, c.b); }
  for (let k = 0; k < RIM.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
  return geometry(pos, idx, col);
}

// ── the real person: the far half of a make_character.py model is the face, its own teeth, eye and hand come with it ──
// inside lines are drawn; the outside line [x, y, how much it goes with the jaw, skin] is read off the model's middle
const UPPER_IN = [[-8.4, 1.2, 0], [-7.8, 1.7], [-6.9, 1.85], [-5, 2.7], [-3, 3.1], [-1, 3.1], [-0.7, 3.5], [-1.2, 3.8], [-4, 3.75], [-7.4, 3.7], [-7.9, 4.3], [-6.4, 6.3], [-3, 7.3], [0.6, 7], [2.4, 5.7], [3, 4], [3.05, 1], [3.05, -3], [3, -6], [3, -13.6]];
const LOWER_IN = [[-1.75, -13.6, 0], [-1.75, -9, 0], [-1.75, -5.6, 0], [-1.9, -4.4, 0.1], [-3.4, -3, 0.5], [-5.4, -1.9, 0.9], [-6.7, -1.3, 1], [-7.5, -0.9, 1], [-8.2, 0, 1]];
let BODY = null, MODEL = '', DROP = 0;   // DROP: how far a short figure's head sits below a grown man's (metres)
export async function loadBody(model = 'man_casual') {
  const url = `assets/cast/${model}.glb`; BODY = await new GLTFLoader().loadAsync(url).catch((e) => { throw new Error(`"head" needs ${url} (make_character.py ${model}): ${e.message}`); });
  let y = null; BODY.scene.updateMatrixWorld(true); BODY.scene.traverse((o) => { if (o.isBone && plainName(o) === 'head') y = o.getWorldPosition(new THREE.Vector3()).y; });
  MODEL = model; DROP = y !== null && y < 1.375 ? y - 1.475 : 0;   // 1.475: man_casual's head bone
}
const plainName = (b) => (b.userData.name || b.name).replace('.', '');
/** metres of the model to the centimetres of this drawing; the neck is brought forward over the drawn windpipe */
const toHead = (v) => { const y = Math.max(-13.6, (v.y - 1.437 - DROP) * 88); return [-(v.z - 0.055) * 102 - 2.1 * step(-y, 2, 7), y, v.x * 95]; };
/** one mesh of the model without the triangles "keep" drops: { pos, idx, uv, weight (share of the named bones), map } */
function piece(name, bones, at, keep) {
  let m; BODY.scene.traverse((o) => { if (o.isSkinnedMesh && name.test(o.userData.name || o.name)) m = o; }); if (!m) return null;
  const G = m.geometry, P = G.attributes.position, si = G.attributes.skinIndex, sw = G.attributes.skinWeight, on = m.skeleton.bones.map((b) => bones(b)), v = new THREE.Vector3(), pos = [], weight = [], to = new Map(), idx = [], ids = [];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); pos.push(at(v, i, m)); let w = 0; for (let k = 0; k < 4; k++) if (on[si.getComponent(i, k)]) w += sw.getComponent(i, k); weight.push(w); }
  const I = G.index.array; for (let i = 0; i < I.length; i += 3) { const T = [I[i], I[i + 1], I[i + 2]]; if (keep(T.map((k) => pos[k]), T.map((k) => weight[k]))) for (const k of T) { if (!to.has(k)) { to.set(k, ids.length); ids.push(k); } idx.push(to.get(k)); } }
  return { pos: ids.map((k) => pos[k]), weight: ids.map((k) => weight[k]), idx, uv: ids.flatMap((k) => [G.attributes.uv.getX(k), G.attributes.uv.getY(k)]), map: [].concat(m.material)[0].map };
}
const underJaw = (b) => { for (; b?.isBone; b = b.parent) if (plainName(b) === 'jaw') return true; return false; };
const farHalf = (T) => T.every((p) => p[2] < 0.02) && T.some((p) => p[1] > -13.5);
/** the outline down the middle, from the front of the neck round the mouth's lining and over the crown to the nape, cut in two at the lips */
function profile(skin) {
  const id = new Map(), rep = skin.pos.map((p, i) => { const k = p.map((x) => x.toFixed(2)).join(); if (!id.has(k)) id.set(k, i); return id.get(k); }), edges = new Map(), near = new Map();
  for (let i = 0; i < skin.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = rep[skin.idx[i + k]], b = rep[skin.idx[i + (k + 1) % 3]]; if (Math.abs(skin.pos[a][2]) > 0.02 || Math.abs(skin.pos[b][2]) > 0.02) continue; const e = Math.min(a, b) + '_' + Math.max(a, b); edges.set(e, [(edges.get(e)?.[0] || 0) + 1, a, b]); }
  for (const [n, a, b] of edges.values()) if (n === 1) for (const [p, q] of [[a, b], [b, a]]) near.set(p, [...(near.get(p) || []), q]);
  if (![...near.values()].some((v) => v.length === 1)) throw new Error(`"head": the model "${MODEL}" can't be cut down the middle for this drawing; use "model": "man_casual"`);
  const P = (i) => skin.pos[i], line = [[...near.keys()].filter((i) => near.get(i).length === 1).sort((a, b) => P(a)[0] - P(b)[0])[0]], seen = new Set(line);
  for (let n; (n = near.get(line.at(-1)).find((q) => !seen.has(q))) !== undefined;) { seen.add(n); line.push(n); }
  const pts = line.map((i) => [P(i)[0], P(i)[1], skin.weight[i], 1]).filter((p) => p[1] > -13.5), back = pts.findIndex((p, i) => i > 20 && p[0] > 0), a = pts.slice(0, back).reduce((m, p, i) => (p[0] < -8.5 && p[1] >= pts[m][1] ? i : m), 25), b = pts.findIndex((p, i) => i > back && p[0] < -8.5);
  const lower = pts.slice(0, a + 1).reverse(), upper = pts.slice(b).reverse();   // both run away from the drawn inside line
  return { lower: [...lower, [lower.at(-1)[0], -13.6, 0, 1], ...LOWER_IN], upper: [...upper, ...UPPER_IN, [upper[0][0], -13.6, 0, 1]] };
}
/** a hollow behind a line: it gets deeper away from the edge, as the inside of a cheek or a throat does */
function hollow(line, deep, wide, h = 0.22) {
  const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), nx = Math.ceil((Math.max(...xs) - x0) / h), ny = Math.ceil((Math.max(...ys) - y0) / h), pos = [], ok = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const p = [x0 + i * h, y0 + j * h]; let d = 1e9, inside = false;
    for (let k = 0; k < line.length; k++) { const a = line[k], b = line[(k + 1) % line.length], m = nearestOn(p, [...a.slice(0, 2), ...b.slice(0, 2)]); d = Math.min(d, Math.hypot(m[0] - p[0], m[1] - p[1])); if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; }
    const k = 1 - Math.min(1, d / wide); ok.push(inside || d < 0.35); pos.push(...p, -0.45 - (inside ? deep(p) * Math.sqrt(1 - k * k) : 0));
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (ok[a] && ok[b] && ok[c] && ok[d]) idx.push(a, b, c, b, d, c); }
  return geometry(pos, idx);
}
/** the model's left hand, thumb and first finger closed on a bead at zero (or let go, "gap" wider), pointing at the mouth */
function pinch(gap) {
  const B = {}, keep = []; let body; BODY.scene.updateMatrixWorld(true); BODY.scene.traverse((o) => { if (o.isBone) { B[plainName(o)] = o; keep.push([o, o.quaternion.clone()]); } if (o.isSkinnedMesh && (o.userData.name || o.name).endsWith('body')) body = o; });
  const at = (n) => B[n].getWorldPosition(new THREE.Vector3()), turn = (n, q) => { const b = B[n], w = b.getWorldQuaternion(new THREE.Quaternion()), up = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(up.invert().multiply(q.multiply(w))); b.updateMatrixWorld(true); };
  const si = body.geometry.attributes.skinIndex, sw = body.geometry.attributes.skinWeight, v = new THREE.Vector3(), bone = (n) => body.skeleton.bones.indexOf(B[n]);
  const tipOf = (f) => { const k = bone(`finger${f}-3L`), o = at(`finger${f}-3L`), dir = o.clone().sub(at(`finger${f}-2L`)).normalize(); let best = -1, id = 0; for (let i = 0; i < si.count; i++) for (let q = 0; q < 4; q++) if (si.getComponent(i, q) === k && sw.getComponent(i, q) > 0.5) { const d = body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld).sub(o).dot(dir); if (d > best) { best = d; id = i; } } return () => body.getVertexPosition(id, new THREE.Vector3()).applyMatrix4(body.matrixWorld); };
  const T1 = tipOf(1), T2 = tipOf(2), wrist = at('wristL'), knuckle = at('finger2-1L'), row = knuckle.clone().sub(at('finger5-1L')).normalize(), fwd = at('finger3-1L').sub(wrist).normalize(), palm = new THREE.Vector3().crossVectors(row, fwd).normalize();
  if (palm.dot(at('finger1-3L').sub(knuckle)) < 0) palm.negate();
  const flex = new THREE.Vector3().crossVectors(fwd, palm).normalize();   // turning about it takes a finger into the palm
  for (const [f, a] of [[3, [0.7, 0.8, 0.45]], [4, [0.95, 0.95, 0.5]], [5, [1.1, 0.95, 0.5]]]) a.forEach((q, i) => turn(`finger${f}-${i + 1}L`, new THREE.Quaternion().setFromAxisAngle(flex, q)));
  const meet = knuckle.clone().addScaledVector(fwd, 0.052).addScaledVector(palm, 0.040).addScaledVector(row, 0.006), away = palm.clone().multiplyScalar(gap / 2);
  [0.55, 0.75, 0.4].forEach((q, i) => turn(`finger2-${i + 1}L`, new THREE.Quaternion().setFromAxisAngle(flex, q)));
  for (let n = 0; n < 40; n++) for (const [f, tip, goal] of [[2, T2, meet.clone().sub(away)], [1, T1, meet.clone().add(away)]]) for (const j of [3, 2, 1]) { const o = at(`finger${f}-${j}L`), a = tip().sub(o).normalize(), b = goal.clone().sub(o).normalize(); turn(`finger${f}-${j}L`, new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), j === 3 ? 0.08 : j === 2 ? 0.25 : 0.5)); }
  const zero = T1().add(T2()).multiplyScalar(0.5).addScaledVector(fwd, -0.002), X = fwd.clone(), Y = palm.clone().negate(), Z = new THREE.Vector3().crossVectors(X, Y);
  const p = piece(/body$/, (b) => /^(finger|metacarpal|wrist|lowerarm).*L$/.test(plainName(b)), (q, i, m) => { m.getVertexPosition(i, q).applyMatrix4(m.matrixWorld).sub(zero); return [q.dot(X) * 95, q.dot(Y) * 95, q.dot(Z) * 95]; }, (T, w) => w.every((x) => x > 0.5));
  for (const [o, q] of keep) o.quaternion.copy(q); BODY.scene.updateMatrixWorld(true); return p;
}
// where a bead goes, from the tongue to the cut end of the gullet
const WAY = new THREE.CatmullRomCurve3([[-5.7, 1.35], [-3.2, 1.85], [-0.9, 1.65], [0.8, 0.7], [1.75, -1.2], [2.15, -3.4], [2.05, -5.6], [1.95, -8], [1.95, -14.4]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
// how far along it is, k = 0..1.6: thrown back by the tongue, then squeezed down
const travel = (k) => (k < 1.04 ? 0.56 * step(k, 0.6, 1.1) / step(1.04, 0.6, 1.1) : mix(0.56, 1, Math.min(1, (k - 1.04) / (ONE - 1.04))));
const roof = (x) => (x < -5 ? mix(1.7, 2.65, (x + 6.8) / 1.8) : x < -3 ? mix(2.65, 3.05, (x + 5) / 2) : x < -0.6 ? 3.05 : mix(3.05, 1.6, Math.min(1, (x + 0.6) / 1.8)));

export function head(c = {}) {
  if (!BODY) throw new Error('"head": call loadBody() first');
  const group = new THREE.Group(), S = new THREE.Group(), jaw = new THREE.Group(), larynx = new THREE.Group(), pipe = new THREE.Group(), lid = new THREE.Group(), hand = new THREE.Group(), mats = [];
  S.scale.setScalar(CM); group.add(S); S.add(jaw, larynx, pipe, hand); larynx.add(lid);
  // everything soft shares the bowel's wet tissue, so a cut to a "gut" keeps the look
  const wet = (color, scale = 1.6, more = {}) => { const m = createBiologicalTissueMaterial({ scale, color, side: THREE.DoubleSide, ...more }); mats.push(m); return m; };
  const plain = (color, more = {}) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide, ...more }); mats.push(m); return m; };
  const add = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; };
  const flesh = wet('#ffffff', 5), bone = plain(BONE), red = wet('#D8505A'), gristle = plain('#BFD6DC', { roughness: 0.3, clearcoat: 0.9 }), pink = wet('#EE9A94', 2);

  // ── what moves with the jaw is drawn from its line again whenever the jaw or the larynx moves ──
  const moved = (pts, open, lift) => pts.map(([x, y, w = 0]) => { const [a, b] = w ? spin([x, y], w * open * JAW) : [x, y]; return [a - (x < -2.5 && y < -5 ? 0.5 * Math.exp(-(((y + 7.4 - lift) / 1.1) ** 2)) : 0), b]; });
  const soft = [];   // [geometry, (open, lift) => positions]
  const live = (geo, f) => soft.push([geo, f]);
  const dense = (pts, n) => loop(pts, n), isSkin = (pts, line) => line.map((p) => { let b = null, d = 1e9; for (let i = 0; i < pts.length; i++) { const q = pts[i], e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; b = q; } } return !!b[3]; });
  const mesh = (to, p, mat) => { const g = geometry(p.pos.flat(), p.idx); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2)); return add(to, g, mat); };
  const real = (name, more) => { const q = piece(name, underJaw, toHead, farHalf); return q && [q, more && plain('#ffffff', { map: q.map, ...more })]; };
  const [face, faceMat] = real(/body$/, { vertexColors: true, roughness: 0.52, clearcoat: 0.12, sheen: 0.4, sheenColor: new THREE.Color('#ff9a80') }), { upper: UPPER, lower: LOWER } = profile(face);
  const bend = (P, w) => (o, l) => { const m = moved(P.map((p, i) => [p[0], p[1], w[i]]), o, l); return m.flatMap(([x, y], i) => [x, y, P[i][2]]); };
  { const m = mesh(S, face, faceMat), lining = new THREE.Color('#C23C48'), white = new THREE.Color('#ffffff'); m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(face.pos.flatMap(([x, y, z]) => (x > -8.1 && z > -3.7 && y > -2.4 && y < 4.8 ? lining : white).toArray()), 3)); live(m.geometry, bend(face.pos, face.weight)); }
  for (const n of [/high-poly$/, /eyebrow\d+$/, /eyelashes\d+$/, /hair$/, /suit\d+$/]) { const q = real(n, { alphaTest: n.source === 'high-poly$' ? 0 : 0.4, roughness: n.source === 'high-poly$' ? 0.08 : 0.6, clearcoat: n.source === 'high-poly$' ? 1 : 0 }); if (q) mesh(S, ...q); }
  { const q = piece(/teeth_base$/, underJaw, toHead, farHalf), g = mesh(S, q, plain('#ffffff', { vertexColors: true, emissive: '#3A2E26', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 })).geometry, ivory = new THREE.Color('#F6EEDB'), gum = new THREE.Color('#D4656B');
    // the model paints teeth and gums too dark for a cut head: ivory near the bite, pink above and below it
    g.setAttribute('color', new THREE.Float32BufferAttribute(q.pos.flatMap(([, y], i) => { const up = q.weight[i] <= 0.5; return ivory.clone().lerp(gum, up ? step(y, 1.15, 1.4) : step(-y, 0.35, 0.6)).toArray(); }), 3)); live(g, bend(q.pos, q.weight.map((w) => (w > 0.5 ? 1 : 0)))); }
  for (const [pts, n] of [[UPPER, 360], [LOWER, 200]]) { const line = (o, l) => dense(moved(pts, o, l), n), rest = line(0, 0), g = plate(rest, isSkin(pts, rest), '#E08C7C'); add(S, g, flesh); live(g, (o, l) => platePos(line(o, l))); }
  // the hollow of mouth and throat, and of the nose
  add(S, hollow([[-8.6, 1.4], [-7, 2], [-5, 2.8], [-3, 3.2], [-0.6, 3.2], [0.2, 4.5], [2.6, 5], [3.1, 1], [3.1, -13.6], [-1.8, -13.6], [-1.8, -5], [-3.4, -4.2], [-6, -4.2], [-7.4, -3]], (p) => mix(4.4, 1.7, step(p[0] - p[1] * 0.5, -2, 2)), 2.2), wet('#B4454E', 2.5));
  add(S, hollow([[-1.2, 3.7], [-4, 3.7], [-7.6, 3.6], [-8, 4.3], [-6.4, 6.4], [-3, 7.4], [0.7, 7.1], [2.5, 5.7], [3, 4], [1, 3.6]], () => 1.6, 1.4), wet('#C75F66', 2.5));

  // ── bones, brain, spine: they stay where they are ──
  const SKULL = [[-6.3, 8.3], [-5.6, 11.2], [-3, 13.7], [1, 15.2], [5.6, 14.4], [8.7, 11.8], [9.8, 8], [9.1, 4.2], [7.4, 2.2], [4.4, 3.4], [3, 6.2], [0, 7.7], [-3.4, 7.9]], small = (k, cx, cy) => SKULL.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
  add(S, dome(SKULL, [-2, 10, 6, 8.5], 0.3, 1, 120), bone);
  add(S, dome(small(0.88, 2, 9), [-1.5, 10.4, 5.5, 9], 1.0, 1, 200, (x, y) => 0.2 * Math.abs(Math.sin(x * 1.5 + 1.6 * Math.sin(y * 1.1)) + Math.sin(y * 1.7 + 1.3 * Math.sin(x * 0.9))) - 0.15), wet('#F0A9A2', 3, { clearcoat: 0.25, roughness: 0.6 }), 0, 0, 0.15);
  add(S, dome([[4.6, 5.4], [6.4, 6.1], [8.2, 5.4], [8, 3.9], [6.3, 3.2], [4.9, 4]], [5.6, 4.7, 7.2, 4.7], 0.9), wet('#D98078', 2), 0, 0, 0.35);
  add(S, tube([[3.9, 7.4, 0.4, 0.75], [4.4, 5, 0.4, 0.7], [5.4, 2, 0.2, 0.5], [5.75, -3, 0.1, 0.42], [5.6, -13.6, 0.1, 0.42]]), plain('#F4D58E'));
  for (let i = 0; i < 8; i++) { const y = 1.7 - i * 2.05, x = 4.25 + 0.14 * Math.sin(i * 0.8), box = (w, h) => [[-w, -h], [0, -h * 0.9], [w, -h], [w * 0.92, 0], [w, h], [0, h * 0.9], [-w, h], [-w * 0.92, 0]];
    add(S, dome(box(0.82, 0.78), [-0.4, 0, 0.4, 0], 0.55), bone, x, y); if (i < 7) add(S, dome(box(0.76, 0.2), [-0.6, 0, 0.6, 0], 0.4), gristle, x, y - 1.02); add(S, dome([[-0.5, 0.35], [0.6, 0.1], [0.75, -0.35], [0.2, -0.45], [-0.5, -0.2]], [-0.2, 0, 0.4, -0.15], 0.4), bone, 6.75, y - 0.4); }
  add(S, dome([[-7.2, 2.7], [-6.7, 3.4], [-4, 3.5], [-1.4, 3.5], [-1.3, 3.3], [-4, 3.25], [-6, 2.6], [-6.9, 2]], [-6.6, 2.8, -1.6, 3.4], 0.3), bone);
  for (const [y, w] of [[4.7, 2.6], [5.8, 2.2]]) add(S, tube([[-3.4 - w, y - 0.1, -1.2, 0.3], [-3.4, y + 0.15, -0.9, 0.5], [-3.4 + w, y, -1.2, 0.3]]), pink);
  add(jaw, dome([[-7.9, -1.1], [-8, -1.9], [-7.3, -2.45], [-6.4, -2.4], [-6.6, -1.7], [-7.2, -1.15]], [-7.6, -1.7, -7, -2], 0.15), bone);

  // ── tongue and soft palate ──
  const tongueLine = (o, push, bx, base) => ccw([[-6.6, 0.05, 1], [-5.7, 0.62, 0.8], [-4.4, 1.0, 0.6], [-3, 1.15, 0.45], [-1.7, 1.02, 0.3], [-0.4, 0.45, 0.15], [0.45, -0.7], [0.6, -2.2], [0, -3.5], [-1.4, -4.1], [-3.3, -3.1, 0.5], [-5.2, -1.9, 0.9], [-6.3, -0.8, 1]].map(([x, y, w = 0], i) => { let [X, Y] = spin([x, y], w * o * JAW * 0.4); if (i < 6) Y = mix(Y, roof(X) - 0.12, push * (1 - step(X, bx - 1.9, bx - 0.5))); if (i > 4 && i < 9) X += base * (i === 5 ? 0.5 : 1.0); return [X, Y]; }));
  const TA = [-4.6, -0.5, -0.7, -1.6], tonguePos = (...a) => domePos(loop(tongueLine(...a), 120), TA, 0.3, 2.3), tongue = add(S, geometry(tonguePos(0, 0, 0, 0), domeIdx(120)), plain('#D8626B', { roughness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.25 }));
  const veilLine = (k) => ccw([[-1.3, 3.2], [-0.4, 3.75], [0.8, mix(3.3, 4.1, k)], [mix(1.5, 2.6, k), mix(2.3, 3.9, k)], [mix(1.75, 2.9, k), mix(1.2, 3.1, k)], [mix(1.35, 2.5, k), mix(1.1, 2.9, k)], [mix(0.95, 1.9, k), mix(1.9, 3.2, k)], [0.1, mix(2.75, 3.1, k)]]), veilPos = (k) => domePos(loop(veilLine(k), 72), [-0.7, 3.4, mix(1.2, 2.2, k), mix(2.3, 3.5, k)], 0.3, 2), veil = add(S, geometry(veilPos(0), domeIdx(72)), wet('#E0606A', 1.6));

  // ── windpipe: pale, ringed, open to the lens; its top end is the larynx, which rises ──
  const WP = -0.55, WR = 0.92, TOP = -6.6, END = -14; pipe.position.set(WP, END, -0.15);
  { const h = TOP - END, m = add(pipe, new THREE.CylinderGeometry(WR, WR, h, 40, 1, true, Math.PI / 2, Math.PI), plain('#F2C9C2'), 0, h / 2);
    m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 3).fill(1), 3));
    for (let i = 0; i < 9; i++) { const r = add(pipe, new THREE.TorusGeometry(WR + 0.02, 0.2, 14, 40, Math.PI), gristle, 0, 0.45 + i * 0.82); r.rotation.x = -Math.PI / 2; for (const s of [-1, 1]) add(pipe, new THREE.SphereGeometry(0.24, 20, 14), gristle, s * (WR + 0.02), 0.45 + i * 0.82, 0.05); }
    add(pipe, tube([[WR + 0.05, 0, 0, 0.17], [WR + 0.05, h, 0, 0.17]]), pink); add(pipe, tube([[-WR - 0.05, 0, 0, 0.17], [-WR - 0.05, h, 0, 0.17]]), pink); }
  add(larynx, dome([[-2.1, -5.1], [-2.55, -6.6], [-2.2, -7.9], [-1.65, -7.8], [-1.6, -6.4], [-1.6, -5.2]], [-2, -5.8, -2, -7.2], 0.55), gristle);
  add(larynx, dome([[0.35, -5.6], [0.75, -5.2], [0.95, -6], [0.95, -7.6], [0.5, -7.7], [0.3, -6.6]], [0.65, -5.9, 0.7, -7.2], 0.5), pink);
  for (const s of [0, 1]) add(larynx, tube([[-1.5, -6.55 - s * 0.45, -0.3, 0.2], [WP, -6.6 - s * 0.45, -0.75, 0.13], [0.4, -6.55 - s * 0.45, -0.3, 0.2]]), plain('#FBEDE4'));
  add(larynx, dome([[-0.35, 0.3], [0.3, 0.25], [0.4, -0.2], [-0.3, -0.35]], [-0.1, 0, 0.1, 0], 0.45), bone, -2.3, -4.75);
  lid.position.set(-1.4, -5.15, 0.1); add(lid, dome([[-0.15, -0.22], [0.8, -0.3], [1.8, -0.2], [2.5, 0.12], [2.45, 0.34], [1.7, 0.22], [0.8, 0.14], [-0.1, 0.24]], [0.2, -0.03, 2.1, 0.08], 0.6), wet('#FFC46B', 3)); lid.scale.set(1.2, 1.7, 1.2);

  // ── gullet: the film's own gut tube, so another one can go on from "exit" ──
  const food = gut({ path: [[2.05, -5.4, 0], [1.95, -8, 0], [1.95, -11, 0], [1.95, -14.3, 0]], radius: [1.05, 0.82, 0.84, 0.84], wall: 0.24, window: 150, ribs: 0.05 }); S.add(food.group); mats.push(...food.mats);
  food.group.userData.lumen.radius = 0.84;   // telemetry.js scales it to the world

  // ── the hand: a real one, thumb and first finger; zero is the bead they hold ──
  const grip = pinch(0.013), loose = pinch(0.034), palmMesh = mesh(hand, grip, faceMat); hand.rotation.set(-0.35, 0, 0.22);
  let spread = 0; const spreadHand = (k) => { if (k === spread) return; spread = k; setPos(palmMesh.geometry, grip.pos.flatMap((p, i) => p.map((x, j) => mix(x, loose.pos[i][j], k)))); };

  const places = {}; for (const [n, x, y] of [['mouth', -5, 1], ['throat', 0.6, -3.4], ['exit', 1.95, -14.3], ['tongue', -4, 0.6]]) { const o = pointMesh(n); o.position.set(x, y, 0); S.add(o); places[n] = o; }
  const swallows = []; let state = {}, last = '';
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  const O = {
    group, mats, part: (n) => places[n],
    /** a verb: at t, "bead" (a cast member) is put on the tongue and swallowed over d seconds */
    swallow(t, d, bead) { swallows.push({ t, d, bead }); swallows.sort((a, b) => a.t - b.t); },
    update(fill, t = 0) {
      let open = 0, lift = 0, fold = 0, push = 0, base = 0, seal = 0, bx = -9, held = null; const beads = [];
      for (const s of swallows) {
        const k = ((t - s.t) / s.d) * ONE; s.bead.obj.visible = k >= 0; if (k < 0) continue;
        open = Math.max(open, step(k, 0, 0.2) * (1 - step(k, 0.5, 0.66)));
        lift = Math.max(lift, step(k, 0.7, 0.88) * (1 - step(k, 1.04, 1.3))); fold = Math.max(fold, step(k, 0.72, 0.88) * (1 - step(k, 1.06, 1.3)));
        const go = step(k, 0.62, 0.74) * (1 - step(k, 0.98, 1.15));
        WAY.getPointAt(travel(k), p); if (go >= push) { push = go; bx = p.x; } base = Math.max(base, step(k, 0.82, 0.92) * (1 - step(k, 1, 1.2))); seal = Math.max(seal, step(k, 0.64, 0.78) * (1 - step(k, 1.02, 1.2)));
        // carried in by the fingers, let go on the tongue
      }
      const key = [open, lift, push, bx, base, seal].map((v) => v.toFixed(4)).join(), L = lift * 2;
      if (key !== last) { last = key; for (const [g, f] of soft) setPos(g, f(open, L)); setPos(tongue.geometry, tonguePos(open, push, bx, base)); setPos(veil.geometry, veilPos(seal)); }
      for (const [n, s] of swallows.entries()) {
        const k = ((t - s.t) / s.d) * ONE; if (k < 0) { beads.push({ name: s.bead.n, path_u: 0, pos: null }); continue; }
        const u = travel(k); WAY.getPointAt(u < 0.56 ? u : mix(0.56, 1 - 0.09 * n, (u - 0.56) / 0.44), p); p.z = -0.6 * (1 - step(u, 0.3, 0.56));   // a later bead stops above the one before
        const far = 1 - step(k, 0, 0.4), away = step(k, 0.44, 0.72), r = (s.bead.c.radius ?? 0.0055) / (group.getWorldScale(q).x * CM);
        const bed = Math.max(...Array.from({ length: 120 }, (_, i) => (Math.abs(tongue.geometry.attributes.position.array[i * 3] - p.x) < 0.35 ? tongue.geometry.attributes.position.array[i * 3 + 1] : -9))), sit = Math.max(0, p.y - bed - r * 0.9); p.x -= far * 18; p.y -= far * 3 + (u < 0.2 ? (1 - u / 0.2) * sit : 0);
        if (k < 0.75) { held = [p.x - away * 18, p.y - away * 3 + 0.4 * step(k, 0.38, 0.46)]; spreadHand(step(k, 0.4, 0.48)); }
        const oral = p.x > -7.7 && p.x < 0.9; beads.push({ name: s.bead.n, path_u: +u.toFixed(4), oral });
        S.updateWorldMatrix(true, false); s.bead.obj.position.copy(S.localToWorld(p)); beads.at(-1).pos = p.toArray().map((v) => +v.toFixed(5)); s.bead.obj.updateMatrixWorld(true);
      }
      hand.visible = !!held; if (held) hand.position.set(held[0] + 0.4, held[1], -0.6);
      for (const [g, a] of [[jaw, open * JAW]]) { g.rotation.z = a; const [x, y] = spin([0, 0], a); g.position.set(x, y, 0); }
      larynx.position.y = L; pipe.scale.y = 1 + L / (TOP - END); const deg = 82 * fold; lid.rotation.z = (78 - deg) * Math.PI / 180;
      food.update(0, t);
      state = { lip_close: +(1 - open).toFixed(4), larynx_lift_m: +(L * CM).toFixed(5), epiglottis_deg: +deg.toFixed(2), inside_oral: beads.some((b) => b.oral), beads: beads.map(({ name, path_u, pos }) => ({ name, path_u, pos })), events: swallows.map((s) => ({ name: 'gulp', t: +(s.t + (0.85 / ONE) * s.d).toFixed(4), bead: s.bead.n })) };
    },
  };
  group.userData.probe = () => state;   // read after the film is posed for a time; metres and degrees of the life-size head
  O.update(0, 0);
  return O;
}
