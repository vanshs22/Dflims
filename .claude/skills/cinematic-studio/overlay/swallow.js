// "head": a head and neck cut down the middle, looking left, that swallows what two fingers put on its tongue.
// {"is": "head", "at": [x, y, z], "size": 1 (life size, 0.3 m tall)}; {"who": "head", "act": "swallow", "bead": "mag1"}: one bead takes 1.6 s, start the next 1 s later.
import * as THREE from 'three';
import { createBiologicalTissueMaterial } from './bio_shaders.js';
import { gut } from './gut.js';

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
const RIM = [[0.4, 0], [0.2, -0.06], [0.06, -0.2], [0, -0.42], [0, -2.1]];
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

// the outside of the face: [x, y, how much it goes with the jaw]
const BROW = [[-3.6, 14.4], [-6.6, 11.4], [-7.6, 8.6], [-7.1, 7.1], [-8.6, 5.1], [-9.9, 3.7], [-9.4, 2.95], [-8.1, 2.7], [-8.35, 1.8]], CHIN = [[-7.75, -1.4, 1], [-8.2, -2.7, 1], [-7.3, -4.1, 1], [-5.2, -4.9, 0.75], [-3.2, -5.7, 0.35], [-3.1, -7.4, 0], [-2.9, -9.4, 0], [-3.0, -13.6, 0]];
const NAPE = [[7.9, -13.6], [7.4, -9], [7.5, -5], [8.6, -1], [10, 3.4], [10.6, 8], [9.4, 12.2], [6, 15.2], [1, 16]];
const OUTLINE = [...BROW, [-8.5, 0.7, -0.1], [-5.9, 0.4, 0.25], [-5.9, 0.3, 0.6], [-8.4, 0, 1], ...CHIN, ...NAPE];
const UPPER = [...BROW.map((p) => [...p, 0, 1]), [-8.4, 0.75, -0.1, 1], [-7.8, 0.7, -0.1], [-7.4, 1.5], [-6.5, 1.9], [-5, 2.7], [-3, 3.1], [-1, 3.1], [-0.7, 3.5], [-1.2, 3.8], [-4, 3.75], [-7.4, 3.7], [-7.9, 4.3], [-6.4, 6.3], [-3, 7.3], [0.6, 7], [2.4, 5.7], [3, 4], [3.05, 1], [3.05, -3], [3, -6], [3, -13.6], ...NAPE.map((p) => [...p, 0, 1])];
const LOWER = [[-8.3, 0, 1, 1], ...CHIN.map((p) => [...p, 1]), [-1.75, -13.6, 0], [-1.75, -9, 0], [-1.75, -5.6, 0], [-1.9, -4.4, 0.1], [-3.4, -3, 0.5], [-5.4, -1.9, 0.9], [-6.7, -1.1, 1], [-7.2, -0.7, 1], [-7.6, -0.1, 1]];
// where a bead goes, from the tongue to the cut end of the gullet
const WAY = new THREE.CatmullRomCurve3([[-5.7, 1.35], [-3.2, 1.85], [-0.9, 1.65], [0.8, 0.7], [1.75, -1.2], [2.15, -3.4], [2.05, -5.6], [1.95, -8], [1.95, -14.4]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
// how far along it is, k = 0..1.6: thrown back by the tongue, then squeezed down
const travel = (k) => (k < 1.04 ? 0.56 * step(k, 0.6, 1.1) / step(1.04, 0.6, 1.1) : mix(0.56, 1, Math.min(1, (k - 1.04) / (ONE - 1.04))));
const roof = (x) => (x < -5 ? mix(1.7, 2.65, (x + 6.8) / 1.8) : x < -3 ? mix(2.65, 3.05, (x + 5) / 2) : x < -0.6 ? 3.05 : mix(3.05, 1.6, Math.min(1, (x + 0.6) / 1.8)));

export function head(c = {}) {
  const group = new THREE.Group(), S = new THREE.Group(), jaw = new THREE.Group(), lip = new THREE.Group(), larynx = new THREE.Group(), pipe = new THREE.Group(), lid = new THREE.Group(), hand = new THREE.Group(), mats = [];
  S.scale.setScalar(CM); group.add(S); S.add(jaw, lip, larynx, pipe, hand); larynx.add(lid);
  // everything soft shares the bowel's wet tissue, so a cut to a "gut" keeps the look
  const wet = (color, scale = 1.6, more = {}) => { const m = createBiologicalTissueMaterial({ scale, color, side: THREE.DoubleSide, ...more }); mats.push(m); return m; };
  const plain = (color, more = {}) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide, ...more }); mats.push(m); return m; };
  const add = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; };
  const flesh = wet('#ffffff', 5), skin = plain('#E3AD93', { roughness: 0.55, clearcoat: 0.15, sheen: 0.5, sheenColor: new THREE.Color('#ff9a80') }), bone = plain(BONE), tooth = plain('#FBF6E8', { roughness: 0.18, clearcoat: 1 }), red = wet('#D8505A'), lipM = wet('#D9626A', 3), gristle = plain('#BFD6DC', { roughness: 0.3, clearcoat: 0.9 }), pink = wet('#EE9A94', 2);

  // ── what moves with the jaw is drawn from its line again whenever the jaw or the larynx moves ──
  const moved = (pts, open, lift) => pts.map(([x, y, w = 0]) => { const [a, b] = w ? spin([x, y], w * open * JAW) : [x, y]; return [a - (x < -2.5 && y < -5 ? 0.5 * Math.exp(-(((y + 7.4 - lift) / 1.1) ** 2)) : 0), b]; });
  const soft = [];   // [geometry, (open, lift) => positions]
  const live = (geo, f) => soft.push([geo, f]);
  const dense = (pts, n) => loop(pts, n), isSkin = (pts, line) => line.map((p) => { let b = null, d = 1e9; for (let i = 0; i < pts.length; i++) { const q = pts[i], e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; b = q; } } return !!b[3]; });
  const shellAt = (o, l) => domePos(dense(moved(OUTLINE, o, l), 220), [1.5, 7, 2.4, -13.6], 0, 7), shell = add(S, geometry(shellAt(0, 0), domeIdx(220, [1])), skin, 0, 0, -0.3); live(shell.geometry, shellAt);
  for (const [pts, n] of [[UPPER, 320], [LOWER, 160]]) { const line = (o, l) => dense(moved(pts, o, l), n), rest = line(0, 0), g = plate(rest, isSkin(pts, rest), '#E08C7C'); add(S, g, flesh); live(g, (o, l) => platePos(line(o, l))); }
  // the far wall of mouth and throat
  { const f = (o, l) => { const L = dense(moved(OUTLINE, o, l), 160); return platePos(L).slice(0, 480).map((v, i) => (i % 3 === 2 ? -1.9 : v)); }, p = f(0, 0), idx = THREE.ShapeUtils.triangulateShape(Array.from({ length: 160 }, (_, i) => new THREE.Vector2(p[i * 3], p[i * 3 + 1])), []).flat(), g = geometry(p, idx); add(S, g, wet('#8E2F38', 2.5)); live(g, f); }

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
  add(jaw, dome([[-7.6, -1.5], [-7.7, -2.8], [-7, -3.7], [-6, -3.4], [-6.2, -2.2], [-6.7, -1.2]], [-7, -1.8, -6.8, -3], 0.4), bone);

  // ── lips and teeth: they run round to the corner of the mouth on the far side ──
  add(lip, dome([[-8.25, 1.95], [-8.8, 1.35], [-8.85, 0.75], [-8.35, 0.34], [-7.8, 0.5], [-7.75, 1.25]], [-8.35, 1.3, -8.3, 0.85], 0.4), lipM); add(jaw, dome([[-8.45, 0.27], [-8.8, -0.2], [-8.5, -0.95], [-7.9, -1.1], [-7.65, -0.35], [-7.85, 0.2]], [-8.25, -0.15, -8.15, -0.6], 0.4), lipM);
  add(lip, tube([[-8.35, 0.92, -0.2, 0.5], [-8.1, 0.95, -1.1, 0.5], [-7, 0.7, -2.4, 0.34], [-6, 0.4, -3, 0.15]]), lipM); add(jaw, tube([[-8.2, -0.2, -0.2, 0.46], [-7.95, -0.15, -1.1, 0.5], [-6.9, 0.1, -2.4, 0.34], [-6, 0.35, -3, 0.15]]), lipM);
  const inc = (y0, y1) => [[-0.3, y0], [-0.24, (y0 + y1) / 2], [-0.06, y1], [0.1, y1], [0.26, (y0 + y1) / 2], [0.3, y0]];
  for (let i = 0; i < 6; i++) { const a = i * 0.3, x = -7.2 + 4.6 * (1 - Math.cos(a)), z = -1.75 * Math.sin(Math.min(1.5, a * 1.1)), w = i ? 0.75 : 1; const u = add(S, dome(inc(0.75 * w, -0.7 * w), [0, 0.4, 0, -0.4], 0.38), tooth, x, 1.15, z), d = add(jaw, dome(inc(-0.75 * w, 0.62 * w), [0, -0.4, 0, 0.35], 0.34), tooth, x + 0.35, -0.42, z); u.scale.x = d.scale.x = i ? 1.2 : 1; }

  // ── tongue and soft palate ──
  const tongueLine = (o, push, bx, base) => ccw([[-6.6, 0.05, 1], [-5.7, 0.62, 0.8], [-4.4, 1.0, 0.6], [-3, 1.15, 0.45], [-1.7, 1.02, 0.3], [-0.4, 0.45, 0.15], [0.45, -0.7], [0.6, -2.2], [0, -3.5], [-1.4, -4.1], [-3.3, -3.1, 0.5], [-5.2, -1.9, 0.9], [-6.3, -0.8, 1]].map(([x, y, w = 0], i) => { let [X, Y] = spin([x, y], w * o * JAW * 0.4); if (i < 6) Y = mix(Y, roof(X) - 0.12, push * (1 - step(X, bx - 1.9, bx - 0.5))); if (i > 4 && i < 9) X += base * (i === 5 ? 0.5 : 1.0); return [X, Y]; }));
  const TA = [-4.6, -0.5, -0.7, -1.6], tonguePos = (...a) => domePos(loop(tongueLine(...a), 120), TA, 0.95, 1.2), tongue = add(S, geometry(tonguePos(0, 0, 0, 0), domeIdx(120)), wet('#E2737A', 1.4));
  const veilLine = (k) => ccw([[-1.3, 3.2], [-0.4, 3.75], [0.8, mix(3.3, 4.1, k)], [mix(1.5, 2.6, k), mix(2.3, 3.9, k)], [mix(1.75, 2.9, k), mix(1.2, 3.1, k)], [mix(1.35, 2.5, k), mix(1.1, 2.9, k)], [mix(0.95, 1.9, k), mix(1.9, 3.2, k)], [0.1, mix(2.75, 3.1, k)]]), veilPos = (k) => domePos(loop(veilLine(k), 72), [-0.7, 3.4, mix(1.2, 2.2, k), mix(2.3, 3.5, k)], 0.5, 0.9), veil = add(S, geometry(veilPos(0), domeIdx(72)), wet('#E0606A', 1.6));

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

  // ── two fingers; zero is the bead they hold ──
  add(hand, tube([[-0.62, 0.22, 0.42, 0.42], [-1.5, 0.4, 0.66, 0.62], [-3.2, 0.62, 0.8, 0.7], [-5.4, 1.2, 0.7, 0.8], [-8.4, 1.5, 0.3, 0.92], [-15, 0.6, -0.4, 1.1]], 60), skin);
  add(hand, tube([[-0.6, -0.3, -0.3, 0.48], [-1.6, -0.42, -0.6, 0.68], [-3.4, -0.62, -0.8, 0.76], [-6, -1.2, -0.8, 0.92], [-9, -1.4, -0.7, 1.05], [-15, -1, -0.6, 1.3]], 60), skin);
  const nail = add(hand, new THREE.SphereGeometry(1, 28, 18), plain('#F7CFC4', { clearcoat: 1, roughness: 0.2 }), -1.1, 0.72, 0.82); nail.scale.set(0.5, 0.16, 0.34); nail.rotation.set(0.5, 0, 0.2);

  const places = {}; for (const [n, x, y] of [['mouth', -5, 1], ['throat', 0.6, -3.4], ['exit', 1.95, -14.3], ['tongue', -4, 0.6]]) { const o = new THREE.Object3D(); o.position.set(x, y, 0); S.add(o); places[n] = o; }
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
        open = Math.max(open, step(k, 0, 0.2) * (1 - step(k, 0.48, 0.66)));
        lift = Math.max(lift, step(k, 0.7, 0.88) * (1 - step(k, 1.04, 1.3))); fold = Math.max(fold, step(k, 0.72, 0.88) * (1 - step(k, 1.06, 1.3)));
        const go = step(k, 0.62, 0.74) * (1 - step(k, 0.98, 1.15));
        WAY.getPointAt(travel(k), p); if (go >= push) { push = go; bx = p.x; } base = Math.max(base, step(k, 0.82, 0.92) * (1 - step(k, 1, 1.2))); seal = Math.max(seal, step(k, 0.64, 0.78) * (1 - step(k, 1.02, 1.2)));
        // carried in by the fingers, let go on the tongue
      }
      const key = [open, lift, push, bx, base, seal].map((v) => v.toFixed(4)).join(), L = lift * 2;
      if (key !== last) { last = key; for (const [g, f] of soft) setPos(g, f(open, L)); setPos(tongue.geometry, tonguePos(open, push, bx, base)); setPos(veil.geometry, veilPos(seal)); }
      for (const s of swallows) {
        const k = ((t - s.t) / s.d) * ONE; if (k < 0) { beads.push({ name: s.bead.n, path_u: 0 }); continue; }
        const u = travel(k); WAY.getPointAt(u, p);
        const far = 1 - step(k, 0, 0.4), away = step(k, 0.44, 0.7), r = (s.bead.c.radius ?? 0.0055) / (group.getWorldScale(q).x * CM);
        const bed = Math.max(...Array.from({ length: 120 }, (_, i) => (Math.abs(tongue.geometry.attributes.position.array[i * 3] - p.x) < 0.35 ? tongue.geometry.attributes.position.array[i * 3 + 1] : -9))), sit = Math.max(0, p.y - bed - r * 0.9); p.x -= far * 11; p.y += far * 1.2 - (u < 0.2 ? (1 - u / 0.2) * sit : 0);
        if (k < 0.75) { held = [p.x - away * 11, p.y + away * 1.2]; }
        const oral = p.x > -7.7 && p.x < 0.9; beads.push({ name: s.bead.n, path_u: +u.toFixed(4), oral });
        S.updateWorldMatrix(true, false); s.bead.obj.position.copy(S.localToWorld(p)); s.bead.obj.updateMatrixWorld(true);
      }
      hand.visible = !!held; if (held) hand.position.set(held[0], held[1], 0);
      for (const [g, a] of [[jaw, open * JAW], [lip, -0.1 * open * JAW]]) { g.rotation.z = a; const [x, y] = spin([0, 0], a); g.position.set(x, y, 0); }
      larynx.position.y = L; pipe.scale.y = 1 + L / (TOP - END); const deg = 82 * fold; lid.rotation.z = (78 - deg) * Math.PI / 180;
      food.update(0, t);
      state = { lip_close: +(1 - open).toFixed(4), larynx_lift_m: +(L * CM).toFixed(5), epiglottis_deg: +deg.toFixed(2), inside_oral: beads.some((b) => b.oral), beads: beads.map(({ name, path_u }) => ({ name, path_u })) };
    },
  };
  group.userData.probe = () => state;   // read after the film is posed for a time; metres and degrees of the life-size head
  O.update(0, 0);
  return O;
}
