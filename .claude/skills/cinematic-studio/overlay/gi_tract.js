// "tract": pharynx, gullet, stomach, pylorus and coiled small intestine as one tube on one centreline, built by gut.js, cut open by one window plane.
// It is built as two pieces of the same ring list, because the tissue shader knows one pinch per piece and a clamp needs two. The joint shares its ring, so there is no seam.
import * as THREE from 'three';
import { gut } from './gut.js';
import { THIN } from './bio_shaders.js';

// [x, y, z, radius of the hollow], in units; film metres = units x "unit"
const LINE = [
  [0, 5.3, -0.05, 0.27], [-0.03, 4.75, 0, 0.2], [0.03, 4.1, 0.02, 0.18], [0.02, 3.45, 0, 0.18], [0.02, 2.85, 0, 0.18], [0.09, 2.4, 0, 0.23], [0.3, 1.95, 0, 0.47], [0.52, 1.4, 0, 0.74],
  [0.52, 0.75, 0, 0.78], [0.2, 0.12, 0, 0.62], [-0.4, -0.2, 0, 0.38], [-0.92, -0.2, 0, 0.17], [-1.32, -0.42, -0.12, 0.19], [-1.62, -0.85, -0.32, 0.21], [-1.52, -1.32, -0.5, 0.21], [-1.05, -1.62, -0.58, 0.21],
  [-0.4, -1.6, -0.5, 0.21], [0.4, -1.78, -0.42, 0.21], [1.05, -1.62, -0.38, 0.21], [1.41, -1.725, -0.275, 0.21], [1.559, -1.98, -0.02, 0.21], [1.41, -2.235, 0.235, 0.21], [1.05, -2.34, 0.34, 0.21], [0.4, -2.42, 0.46, 0.21],
  [-0.4, -2.3, 0.5, 0.21], [-1.05, -2.36, 0.4, 0.21], [-1.398, -2.489, 0.336, 0.21], [-1.542, -2.8, 0.18, 0.21], [-1.398, -3.111, 0.024, 0.21], [-1.05, -3.24, -0.04, 0.21], [-0.45, -3.2, 0.06, 0.21], [0.05, -3.3, 0.1, 0.21],
  [0.5, -3.24, 0.06, 0.21], [1.08, -3.2, -0.06, 0.21], [1.419, -3.341, -0.06, 0.21], [1.56, -3.68, -0.06, 0.21], [1.419, -4.019, -0.06, 0.21], [1.08, -4.16, -0.06, 0.21], [0.5, -4.2, 0.06, 0.21], [0.05, -4.12, 0.1, 0.21],
  [-0.45, -4.22, 0.06, 0.21], [-1.05, -4.16, -0.04, 0.21], [-1.395, -4.263, -0.14, 0.21], [-1.538, -4.51, -0.38, 0.21], [-1.395, -4.757, -0.62, 0.21], [-1.05, -4.86, -0.72, 0.21], [0, -4.94, -0.7, 0.21], [0.95, -4.84, -0.66, 0.21],
  [1.6, -4.95, -0.75, 0.21]];
// the point of LINE where each section starts; coils are counted run by run
const SECTIONS = { pharynx: 0, gullet: 1, stomach: 5, pylorus: 10, coil1: 12, coil2: 20, coil3: 27, coil4: 35, coil5: 43 };
const PLACES = { cardia: 5, pylorus: 11, coil: 23 }, SPLIT = 35;   // SPLIT: the turn between the two coils that clamp
const CUT = 0.35;   // the window plane: this share of the hollow's radius in front of the centreline
const GRIP = 0.5, SINK = 0.12, BACK = 0.3;   // how flat the clamp presses the tubes; how deep a bead sits in the wall (share of its radius); how far clamped beads sit behind the centreline (slope)
const mix = (a, b, k) => a + (b - a) * k, smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** c = { unit: metres per unit (0.24: bowel 5 cm, whole tract 2.5 m tall; "at" is its middle), wall (0.095 units), window: degrees (130), fluid: how full the stomach is (0.4) } */
export function giTract(c = {}) {
  const S = c.unit ?? 0.24, W = c.wall ?? 0.095 * S, PRESSED = W * THIN * (1 - 0.55 * GRIP) /* one wall once clamped */, face = new THREE.Vector3(0, 0, 1);
  const curve = new THREE.CatmullRomCurve3(LINE.map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(S)), false, 'centripetal'); curve.arcLengthDivisions = 4000;
  // share of the length at each point of LINE, then the radius between them without overshoot (monotone cubic)
  const lens = curve.getLengths(), total = lens[lens.length - 1], U = LINE.map((_, i) => lens[Math.round((i / (LINE.length - 1)) * 4000)] / total), Rs = LINE.map((q) => q[3] * S);
  const sl = Rs.map((r, i) => { if (!i || i === Rs.length - 1) return 0; const a = (r - Rs[i - 1]) / (U[i] - U[i - 1]), b = (Rs[i + 1] - r) / (U[i + 1] - U[i]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  const getRadiusAt = (u) => { let i = 0; while (i < U.length - 2 && u > U[i + 1]) i++; const h = U[i + 1] - U[i], x = Math.min(1, Math.max(0, (u - U[i]) / h)), y = x * x, z = y * x; return (2 * z - 3 * y + 1) * Rs[i] + (z - 2 * y + x) * h * sl[i] + (3 * y - 2 * z) * Rs[i + 1] + (z - y) * h * sl[i + 1]; };
  const rings = [0]; while (rings[rings.length - 1] < 1) rings.push(rings[rings.length - 1] + (Math.min(getRadiusAt(rings[rings.length - 1]), 0.3 * S) * 0.24) / total);
  rings[rings.length - 1] = 1;
  const cut = rings.findIndex((u) => u >= U[SPLIT]), base = { curve, rings, radiusAt: getRadiusAt, radius: 0.21 * S, wall: W, window: c.window ?? 130, cut: CUT, wave: 0.42, sss: c.sss };
  const share = c.fluid ?? 0.4, parts = [gut({ ...base, span: [0, cut], fluid: share && { share, from: U[5], to: U[11] } }), gut({ ...base, span: [cut, rings.length - 1] })];
  const group = new THREE.Group(); parts.forEach((p) => { group.add(p.group); const q = p.uniforms; q.uWaveLen.value = 1.5 * S; q.uRidge.value.set(0.16 * S, 0.8); q.uCalm.value.set(U[5] * p.len, U[11] * p.len); });   /* squeeze rings travel; the full stomach stays calm */
  // more bowel behind, out of the light: closed, dull, never in focus
  const far = new THREE.MeshStandardMaterial({ color: '#4A1D22', roughness: 0.75 });
  for (const q of [[[-2.3, -0.9], [-1.1, -1.15], [0.6, -0.95], [2.2, -1.3], [2.3, -2.0], [0.9, -2.05], [-0.9, -1.95], [-2.2, -2.3], [-2.1, -3.0], [-0.6, -2.9]], [[2.3, -2.9], [0.9, -2.95], [0.5, -3.7], [2, -3.9], [2.2, -4.7], [0.7, -4.8], [-0.4, -3.9], [-2.1, -3.8], [-2.3, -4.7], [-0.9, -5.4], [1, -5.6]]]) {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q.map(([x, y], i) => new THREE.Vector3(x, y, -1.75 - 0.25 * (i % 3)).multiplyScalar(S))), 160, 0.33 * S, 16), far); m.name = 'far loops'; m.receiveShadow = true; m.raycast = () => {}; group.add(m); }

  // the two places that clamp: nearest rings of the 3rd and the 4th run, and the point half way
  const run = (p, a, b) => p.rings.filter((f) => f.u > U[a] && f.u < U[b]), site = [null, null]; let best = 1e9;
  for (const f of run(parts[0], 30, 32)) for (const g of run(parts[1], 38, 40)) { const d = f.p.distanceTo(g.p); if (d < best) { best = d; site[0] = f; site[1] = g; } }
  const contact = site[0].p.clone().add(site[1].p).multiplyScalar(0.5), into = site.map((f) => f.p.clone().sub(contact).normalize());

  // one lumen per section, each with its own radius, so "is it inside" is judged against the part it is in
  const names = Object.keys(SECTIONS), start = names.map((n) => U[SECTIONS[n]]), sectionOf = (u) => { let i = 0; while (i < names.length - 1 && u >= start[i + 1]) i++; return names[i]; };
  for (const p of parts) {
    const pts = p.group.userData.lumen.points; delete p.group.userData.lumen;
    names.forEach((n, i) => { const o = new THREE.Object3D(), end = start[i + 1] ?? 1, L = pts.filter((_, k) => p.rings[k].u >= start[i] - 0.004 && p.rings[k].u <= end + 0.004); if (L.length < 2) return; o.name = `lumen ${n}`; o.userData.lumen = { points: L, radius: Math.max(...p.rings.filter((f) => f.u >= start[i] - 0.004 && f.u <= end + 0.004).map((f) => f.r)) }; /* the same rings as L, or a sliver at a joint gets -Infinity */ group.add(o); });
  }
  const spots = {}; const mark = (n, p) => { const o = new THREE.Object3D(); o.name = n; o.position.copy(p); group.add(o); spots[n] = o; };
  const at = { ...Object.fromEntries(names.map((n, i) => [n, (start[i] + (start[i + 1] ?? 1)) / 2])), ...Object.fromEntries(Object.entries(PLACES).map(([n, i]) => [n, U[i]])), clampA: site[0].u, clampB: site[1].u };
  for (const n in at) mark(n, curve.getPointAt(at[n])); mark('clamp', contact); mark('hole', contact); let torn = 0;   // hole: the mouth of whichever piece the tear is in, for "stick": "<tract>.hole"

  // ── beads ──
  const beads = {}, down = new THREE.Vector3(0, -1, 0), clampAt = (t) => parts[0].val('pinch', t), local = new THREE.Vector3(); let now = null;
  // the side of the window at u, square to the tube
  const front = (T) => face.clone().addScaledVector(T, -face.dot(T)).normalize();
  // where a bead rests: low, and well back from the window
  const restOf = (T, N) => { const d = down.clone().addScaledVector(T, -down.dot(T)); d.addScaledVector(N, -d.dot(N)); return d.multiplyScalar(0.8).sub(N).normalize(); };
  const lock = contact.clone().addScaledVector(face, (-BACK / Math.hypot(1, BACK)) * site[0].r);   // clamped beads meet here, behind the centreline
  const pieceOf = (u) => (u < rings[cut] ? 0 : 1);
  const sync = (t) => { if (now !== t) { now = t; parts.forEach((p) => p.update(0, t)); } };
  const travelled = (b, t) => b.keys.reduce((v, k) => (t < k.t ? v : mix(v, k.to, k.d > 0 ? smooth((t - k.t) / k.d) : 1)), b.keys[0].from);
  // once clamped a bead belongs to its coil: the one ahead to the lower, the one behind to the upper
  const gripOf = (b, t) => { const k = clampAt(t); if (k <= 0) return null; const two = Object.values(beads).filter((q) => q.keys.length && t >= q.keys[0].t).sort((p, q) => travelled(p, t) - travelled(q, t)); if (two.length < 2) return null; const i = two.indexOf(b); return i < 0 || i > 1 ? null : { i, k }; };
  function place(b, t) {
    sync(t); let u = travelled(b, t); const g = gripOf(b, t); if (g) { if (u > site[g.i].u + 0.02) throw new Error(`"clamp": ${b.a.n} is already past its coil; end its "travel" at "${g.i ? 'clampB' : 'clampA'}"`); u = mix(u, site[g.i].u, smooth(g.k * 2)); }
    const p = curve.getPointAt(u), T = curve.getTangentAt(u), r = getRadiusAt(u), piece = pieceOf(u), f = { u, p }, N = front(T), dir = restOf(T, N), k = g ? smooth(g.k) : 0, to = g && into[g.i].clone().negate();
    if (g) dir.lerp(to.clone().addScaledVector(face, -BACK).normalize(), k).normalize();
    const wall = parts[piece].moved(p.clone().addScaledVector(dir, r), f), centre = parts[piece].moved(p, f), out = wall.clone().sub(centre).normalize(); if (g) out.lerp(to, k).normalize();
    // free: resting a little sunk into the wall. Clamped: on the lining, so only the two squeezed walls are between the beads
    const deep = mix(b.r * (1 - SINK), b.r, g ? g.k : 0), pos = wall.addScaledVector(out, -deep), L = landing(b);
    if (!L || t <= L.from || t >= L.t + L.sink) return { u, pos, piece, dir, centre, N, r };
    // out of the gullet, through the air, into the fluid: one unbroken path
    const w = (t - L.from) / (L.t - L.from), hit = L.hit, y = w < 1 ? mix(L.start.y, hit.y, w * w) : hit.y - 0.5 * S * (1 - Math.exp(-3.5 * (t - L.t)));
    const air = new THREE.Vector3(mix(L.start.x, hit.x, Math.min(1, w)), y, mix(L.start.z, hit.z, Math.min(1, w)));
    return { u, pos: w < 1 ? air : air.lerp(pos, smooth((t - L.t) / L.sink)), piece, dir, centre, N, r, loose: true };
  }

  // ── a bead drops into the stomach ──
  const SINKS = 0.6, fluid = parts[0].group.getObjectByName('fluid'), N = 12; let bubbles, top, flat;
  // t: it meets the surface; from: it leaves the gullet
  function landing(b) {
    if (b.land !== undefined) return b.land; b.land = null; if (!fluid) return null;
    const e = b.keys[b.keys.length - 1], when = (u) => { for (let t = b.keys[0].t; t <= e.t + e.d + 1 / 60; t += 1 / 60) if (travelled(b, t) >= u) return t; return null; };
    const from = when(U[5] + 1e-4), t = when(mix(U[6], U[7], 0.6)); if (t == null || from <= b.keys[0].t || t - from < 0.05) return null;
    const start = place(b, from).pos.clone(), out = when(U[10]) ?? 1e9, land = Math.min(Math.max(t, from + 0.4), Math.max(t, out - 0.3));   // a quick passage must be out of the fall before the pylorus
    return (b.land = { from, t: land, sink: Math.min(SINKS, Math.max(0.1, out - land)), start, hit: new THREE.Vector3(0.36 * S, fluid.userData.level, -0.12 * S) });
  }
  const rnd = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }, M4 = new THREE.Matrix4(), TA = 72, TR = 36;
  if (fluid) {
    Object.assign(fluid.material, { color: new THREE.Color('#D98200'), roughness: 0.03, opacity: 0.36, depthWrite: false });
    // the surface itself, a sheet that carries the ripples
    const mid = curve.getPointAt(U[8]), r = Rs[8], geo = new THREE.BufferGeometry(), pos = [], idx = []; flat = [];
    for (let i = 0; i <= TR; i++) for (let j = 0; j < TA; j++) { const q = (j / TA) * 2 * Math.PI, R = Math.min(0.9 * r, Math.sin(q) > 0 ? (0.29 * r) / Math.sin(q) : 9), e = i / TR; pos.push(mid.x + Math.cos(q) * R * e, fluid.userData.level, mid.z + Math.sin(q) * R * e); flat.push(1 - e ** 6); }
    for (let i = 0; i < TR; i++) for (let j = 0; j < TA; j++) { const a = i * TA + j, d = i * TA + ((j + 1) % TA); idx.push(a, d, a + TA, d, d + TA, a + TA); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    top = new THREE.Mesh(geo, Object.assign(fluid.material.clone(), { opacity: 0.62, side: THREE.DoubleSide, roughness: 0.08 })); top.frustumCulled = false; top.name = 'surface'; group.add(top);
    bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#FFE9BC', roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false }), N * 2); bubbles.frustumCulled = false; group.add(bubbles);
  }
  function splash(t) {
    if (!fluid) return; let n = 0; const hits = Object.values(beads).filter((b) => b.keys.length).map(landing).filter((L) => L && t >= L.t && t < L.t + 2.5), a = top.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) { let y = 0; for (const { t: t0, hit } of hits) { const w = t - t0, d = Math.hypot(a.getX(i) - hit.x, a.getZ(i) - hit.z) / S, edge = smooth((1.5 * w - d) / 0.12 + 0.5); y += 0.13 * S * edge * Math.exp(-2 * w - 1.6 * d) * Math.sin(26 * d - 20 * w - 1); } a.setY(i, fluid.userData.level + y * flat[i]); }
    a.needsUpdate = true; top.geometry.computeVertexNormals();
    // air dragged under: small, few, gone within a second
    hits.forEach(({ t: t0, hit }, k) => { for (let i = 0; i < N && k < 2; i++) { const w = (t - t0 - 0.06 - 0.2 * rnd(i)) / (0.4 + 0.4 * rnd(i + 9)); if (w <= 0 || w >= 1) continue; const q = 6.283 * rnd(i + 20), out = (0.05 + 0.12 * rnd(i + 40)) * S * (0.5 + w), r = (0.008 + 0.012 * rnd(i + 60)) * S; bubbles.setMatrixAt(n++, M4.makeScale(r, r, r).setPosition(hit.x + Math.cos(q) * out, hit.y - (0.12 + 0.4 * rnd(i + 80)) * S * (1 - w * w) - r, hit.z + Math.sin(q) * out * 0.6)); } });
    bubbles.count = n; bubbles.instanceMatrix.needsUpdate = true;
  }

  // ── the pull, before the snap: faint field lines from bead to bead ──
  const arcs = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: '#8FD8FF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }); group.add(arcs);
  for (const x of [-1, -0.55, 0, 0.55, 1]) { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x * 0.012, -0.5, 0), new THREE.Vector3(x * 0.075, 0, 0), new THREE.Vector3(x * 0.012, 0.5, 0)), 24, 0.0009, 6), glow); m.raycast = () => {}; m.userData = { extra: true, noAO: true }; m.renderOrder = 9; arcs.add(m); }
  function pull(t, on) {
    const k = clampAt(t); glow.opacity = on.length > 1 && k > 0 ? 0.55 * smooth(k / 0.12) * (1 - smooth((k - 0.5) / 0.3)) * (0.8 + 0.2 * Math.sin(t * 9)) : 0; arcs.visible = glow.opacity > 0.01; if (!arcs.visible) return;
    const [p, q] = on.map((b) => place(b, t).pos), d = q.clone().sub(p), len = d.length(); if (len > 1.6 * S) { arcs.visible = false; return; }
    arcs.position.copy(p).add(q).multiplyScalar(0.5); arcs.scale.set(1, len, 1); arcs.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  }

  // ── what the checks read ──
  // the real gap at a joint: how far the ring that ends one side is from the ring that starts the next, on the built meshes
  let joints = null;
  const seams = () => joints ||= [['pharynx-gullet', 1], ['gullet-stomach', 5], ['stomach-pylorus', 10], ['pylorus-intestine', 12], ['coil3-coil4', SPLIT]].map(([name, i]) => {
    const ring = i === SPLIT ? cut : rings.findIndex((u) => u >= U[i]), s = rings[ring] * parts[0].len, A = [], B = [], tol = 1e-5;
    for (const p of parts) { const g = p.group.children[0].geometry.attributes, a = g.aArcS.array, q = g.position.array; for (let k = 0; k < a.length; k += 3) { const m = (a[k] + a[k + 1] + a[k + 2]) / 3; if (Math.abs(m - s) > 0.1 * S) continue; for (let j = k; j < k + 3; j++) if (Math.abs(a[j] - s) < tol && Math.abs(m - s) > tol) (m < s ? A : B).push([q[j * 3], q[j * 3 + 1], q[j * 3 + 2]]); } }
    const gap = A.length && B.length ? Math.max(...A.map((x) => Math.min(...B.map((y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]))))) : 1;
    return { name, gap: +gap.toFixed(5) };
  });
  /** contact_dist: free, bead centre to the lining of the wall it rests on; clamped, bead centre to the point where the coils touch. Metres, measured where the bead really is. Good while <= limit */
  group.userData.probe = () => {
    group.updateWorldMatrix(true, false); const t = now ?? 0, on = Object.values(beads).filter((b) => b.keys.length && t >= b.keys[0].t);
    const travellers = on.map((b) => { const q = place(b, t), g = gripOf(b, t), held = g && g.k > 0.98, x = group.worldToLocal(b.a.obj.getWorldPosition(local.clone()));
      const p = curve.getPointAt(q.u), wall = parts[q.piece].moved(p.clone().addScaledVector(q.dir, getRadiusAt(q.u)), { u: q.u, p });
      // in the open stomach the nearest slice of the hollow counts, not the one it is on its way to
      const slice = !q.loose ? q : parts[0].rings.filter((f) => f.u >= U[4] && f.u <= U[11]).map((f) => ({ centre: f.p, r: f.r, N: f.N })).reduce((m, f) => (x.distanceTo(f.centre) / f.r < x.distanceTo(m.centre) / m.r ? f : m)), off = x.clone().sub(slice.centre);
      return { name: b.a.n, u: +q.u.toFixed(4), loop: sectionOf(q.u), contact_dist: +(q.loose ? off.length() : x.distanceTo(held ? lock : wall)).toFixed(5), limit: +(q.loose ? slice.r : held ? PRESSED + b.r + 0.001 : b.r * 1.1).toFixed(5) /* falling: inside the hollow */,
        pos: group.localToWorld(x.clone()).toArray().map((v) => +v.toFixed(5)), radial: +(off.length() / slice.r).toFixed(3), in_front_of_cut: off.dot(slice.N) + b.r > CUT * slice.r }; });
    return { junctions: seams(), travellers, depth: depth(), events: events(), pulling: clampAt(t) > 0, clamped: clampAt(t) > 0.98 && travellers.length > 1 && travellers.every((q) => q.contact_dist <= q.limit) };
  };
  // the centreline the camera sees, in its own space. Without a camera yet: all of it, from the front
  let eye = null; parts.forEach((p) => (p.group.children[0].onBeforeRender = (r, scene, cam) => { eye = cam; }));
  function depth() {
    const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(), q = new THREE.Vector3(); eye?.updateMatrixWorld(); if (eye) eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    for (const p of parts) for (const f of p.rings) { group.localToWorld(q.copy(f.p)); if (eye) { q.applyMatrix4(eye.matrixWorldInverse); const n = local.copy(q).applyMatrix4(eye.projectionMatrix); if (q.z > 0 || Math.abs(n.x) > 1 || Math.abs(n.y) > 1) continue; } lo.min(q); hi.max(q); }
    return hi.x < lo.x ? { z_range: 0, xy_span: 0 } : { z_range: +(hi.z - lo.z).toFixed(4), xy_span: +Math.max(hi.x - lo.x, hi.y - lo.y).toFixed(4) };
  }
  // when things happen, from the keys: a bead meets the fluid, the beads meet, the wall gives way
  function events() {
    const e = Object.values(beads).filter((b) => b.keys.length).map(landing).filter(Boolean).map((L) => ({ name: 'splash', t: L.t }));
    for (const k of parts[0].keys.pinch) if (k.v > 0.98) for (let t = k.t; t <= k.t + k.d + 1 / 60; t += 1 / 60) if (clampAt(t) > 0.98) { e.push({ name: 'clack', t }); break; }
    const rips = parts.flatMap((p) => p.keys.tear.filter((q) => q.v > 0).map((q) => q.t)); if (rips.length) e.push({ name: 'tear', t: Math.min(...rips) });
    return e.sort((p, q) => p.t - q.t).map((q) => ({ name: q.name, t: +q.t.toFixed(3) }));
  }

  const O = {
    group, mats: parts.flatMap((p) => p.mats), parts, places: at,
    getPointAt: (u) => curve.getPointAt(u), getTangentAt: (u) => curve.getTangentAt(u), getRadiusAt,
    part: (n) => (n === 'pinch' ? parts[0].part('pinch') : spots[n]),
    key(name, t, d, amount, more = {}) {
      if (name === 'clamp') parts.forEach((p) => p.key('pinch', t, d, amount, { toward: contact.toArray(), squash: GRIP }));
      else if (name === 'pinch') throw new Error('a "tract" has no "pinch": use "clamp"');
      else if (name === 'tear') { torn = more.at == null ? 0 : pieceOf(more.at); (more.at == null ? parts : [parts[torn]]).forEach((p) => p.key(name, t, d, amount, more)); }   /* both squeezed walls give way */
      else parts.forEach((p) => p.key(name, t, d, amount, more));
      now = null;
    },
    /** a = the film's thing. From t over d seconds to "to": 0..1 along the tract, or a place: cardia, stomach, pylorus, coil1..5, clampA, clampB */
    travel(a, t, d, to) {
      const u = typeof to === 'string' ? at[to] : to; if (!(u >= 0 && u <= 1)) throw new Error(`"travel": "to" is 0 to 1 or one of ${Object.keys(at)}`);
      const b = (beads[a.n] ||= { a, keys: [], r: a.c.radius ?? 0.022 }), before = b.keys[b.keys.length - 1];
      if (before && (t < before.t || u < before.to)) throw new Error(`"travel": ${a.n} only goes forward: ${to} (${u.toFixed(3)}) comes after ${before.to.toFixed(3)}`);
      // starts at the point of the centreline nearest to its "at"; "over": 0 puts it straight at "to"
      let from = before?.to ?? (d > 0 ? null : u);
      if (from == null) { const p = new THREE.Vector3(...a.tr.pos.at(t)).sub(new THREE.Vector3(...(c.at || [0, 0, 0]))); from = rings.reduce((m, q) => (curve.getPointAt(q).distanceTo(p) < curve.getPointAt(m).distanceTo(p) ? q : m), 0); }
      if (u < from) throw new Error(`"travel": ${a.n} only goes forward: it stands at ${from.toFixed(3)}, "to" is ${u.toFixed(3)}`);
      b.keys.push({ t: before ? Math.max(t, before.t + before.d) : t, d, from, to: u }); b.land = undefined;
      a.tr.pos.key(t, d, a.tr.pos.now(t));   // the camera reads from this that it moves
      if (!before) { const own = a.tr.pos.at.bind(a.tr.pos), t0 = t; a.tr.pos.at = (x) => { if (x < t0) return own(x); group.updateWorldMatrix(true, false); return group.localToWorld(place(b, x).pos).toArray(); }; }
    },
    update(fill, t = 0) { now = null; sync(t); splash(t); sync(t);
      const on = Object.values(beads).filter((b) => b.keys.length && t >= b.keys[0].t); for (let i = 0; i < 2; i++) { const p = on[i] && place(on[i], t).pos; parts.forEach((q) => q.uniforms.uBeads.value[i].set(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0, p ? on[i].r : 0)); }
      pull(t, on.slice(0, 2));
      spots.hole.position.copy(parts[torn].part('hole').position); },
    prepass: parts[0].prepass && ((r, cam) => parts.forEach((p) => p.prepass(r, cam))),
  };
  group.userData.tract = O; O.update(0, 0);
  return O;
}
