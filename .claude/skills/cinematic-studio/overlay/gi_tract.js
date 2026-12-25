// "tract": pharynx, gullet, stomach, pylorus and coiled small intestine as one tube on one centreline, built by gut.js, cut open by one window plane.
// It is built as two pieces of the same ring list, because the tissue shader knows one pinch per piece and a clamp needs two. The joint shares its ring, so there is no seam.
import * as THREE from 'three';
import { gut } from './gut.js';
import { THIN } from './bio_shaders.js';

// [x, y, z, radius of the hollow], in units; film metres = units x "unit"
const LINE = [
  [0, 5.3, -0.05, 0.27], [-0.03, 4.75, 0, 0.2], [0.03, 4.1, 0.02, 0.18], [0.02, 3.45, 0, 0.18], [0.02, 2.85, 0, 0.18], [0.09, 2.4, 0, 0.23], [0.3, 1.95, 0, 0.47], [0.52, 1.4, 0, 0.74], [0.52, 0.75, 0, 0.78],
  [0.2, 0.12, 0, 0.62], [-0.4, -0.2, 0, 0.38], [-0.92, -0.2, 0, 0.14], [-1.32, -0.4, -0.02, 0.19], [-1.58, -0.85, -0.1, 0.21], [-1.5, -1.3, -0.1, 0.21], [-1.05, -1.6, 0, 0.21], [-0.4, -1.64, 0.1, 0.21], [0.4, -1.7, 0.1, 0.21],
  [1.05, -1.62, 0, 0.21], [1.36, -1.74, -0.09, 0.21], [1.489, -2.05, -0.14, 0.21], [1.36, -2.36, -0.1, 0.21], [1.05, -2.48, 0, 0.21], [0.4, -2.44, 0.1, 0.21], [-0.4, -2.52, 0.1, 0.21], [-1.05, -2.48, 0, 0.21], [-1.36, -2.6, -0.1, 0.21],
  [-1.489, -2.91, -0.14, 0.21], [-1.36, -3.22, -0.1, 0.21], [-1.12, -3.35, -0.03, 0.21], [-0.4, -3.35, 0.06, 0.21], [0.05, -3.45, 0.12, 0.21], [0.5, -3.4, 0.1, 0.21], [1.05, -3.34, 0, 0.21], [1.36, -3.46, -0.09, 0.21], [1.489, -3.77, -0.14, 0.21],
  [1.36, -4.08, -0.1, 0.21], [1.05, -4.2, 0, 0.21], [0.5, -4.14, 0.1, 0.21], [0.05, -4.09, 0.12, 0.21], [-0.4, -4.19, 0.06, 0.21], [-1.05, -4.2, 0, 0.21], [-1.36, -4.32, -0.09, 0.21], [-1.489, -4.63, -0.14, 0.21], [-1.36, -4.94, -0.1, 0.21],
  [-1.12, -5.07, -0.03, 0.21], [0, -5.1, 0.1, 0.21], [1.05, -5.02, 0, 0.21], [1.6, -5.3, -0.3, 0.21]];
// the point of LINE where each section starts; coils are counted run by run
const SECTIONS = { pharynx: 0, gullet: 1, stomach: 5, pylorus: 10, coil1: 12, coil2: 20, coil3: 27, coil4: 35, coil5: 43 };
const PLACES = { cardia: 5, pylorus: 11, coil: 23 }, SPLIT = 35;   // SPLIT: the turn between the two coils that clamp
const GRIP = 0.5, SINK = 0.12;   // how flat the clamp presses the tubes; how deep a bead sits in the wall (share of its radius)
const mix = (a, b, k) => a + (b - a) * k, smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** c = { unit: metres per unit (0.24: bowel 5 cm, whole tract 2.5 m tall; "at" is its middle), wall (0.076 units), window: degrees (130), fluid: how full the stomach is (0.4) } */
export function giTract(c = {}) {
  const S = c.unit ?? 0.24, W = c.wall ?? 0.076 * S, PRESSED = W * THIN * (1 - 0.55 * GRIP) /* one wall once clamped */, face = new THREE.Vector3(0, 0, 1);
  const curve = new THREE.CatmullRomCurve3(LINE.map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(S)), false, 'centripetal'); curve.arcLengthDivisions = 4000;
  // share of the length at each point of LINE, then the radius between them without overshoot (monotone cubic)
  const lens = curve.getLengths(), total = lens[lens.length - 1], U = LINE.map((_, i) => lens[Math.round((i / (LINE.length - 1)) * 4000)] / total), Rs = LINE.map((q) => q[3] * S);
  const sl = Rs.map((r, i) => { if (!i || i === Rs.length - 1) return 0; const a = (r - Rs[i - 1]) / (U[i] - U[i - 1]), b = (Rs[i + 1] - r) / (U[i + 1] - U[i]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  const getRadiusAt = (u) => { let i = 0; while (i < U.length - 2 && u > U[i + 1]) i++; const h = U[i + 1] - U[i], x = Math.min(1, Math.max(0, (u - U[i]) / h)), y = x * x, z = y * x; return (2 * z - 3 * y + 1) * Rs[i] + (z - 2 * y + x) * h * sl[i] + (3 * y - 2 * z) * Rs[i + 1] + (z - y) * h * sl[i + 1]; };
  const rings = [0]; while (rings[rings.length - 1] < 1) rings.push(rings[rings.length - 1] + (Math.min(getRadiusAt(rings[rings.length - 1]), 0.3 * S) * 0.24) / total);
  rings[rings.length - 1] = 1;
  const cut = rings.findIndex((u) => u >= U[SPLIT]), base = { curve, rings, radiusAt: getRadiusAt, radius: 0.21 * S, wall: W, window: c.window ?? 130, sss: c.sss };
  const share = c.fluid ?? 0.4, parts = [gut({ ...base, span: [0, cut], fluid: share && { share, from: U[5], to: U[11] } }), gut({ ...base, span: [cut, rings.length - 1] })];
  const group = new THREE.Group(); parts.forEach((p) => group.add(p.group));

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
  const beads = {}, down = new THREE.Vector3(0, -1, -0.6), clampAt = (t) => parts[0].val('pinch', t), local = new THREE.Vector3(); let now = null;
  const pieceOf = (u) => (u < rings[cut] ? 0 : 1);
  const sync = (t) => { if (now !== t) { now = t; parts.forEach((p) => p.update(0, t)); } };
  const travelled = (b, t) => b.keys.reduce((v, k) => (t < k.t ? v : mix(v, k.to, k.d > 0 ? smooth((t - k.t) / k.d) : 1)), b.keys[0].from);
  // once clamped a bead belongs to its coil: the one ahead to the lower, the one behind to the upper
  const gripOf = (b, t) => { const k = clampAt(t); if (k <= 0) return null; const two = Object.values(beads).filter((q) => q.keys.length && t >= q.keys[0].t).sort((p, q) => travelled(p, t) - travelled(q, t)); if (two.length < 2) return null; const i = two.indexOf(b); return i < 0 || i > 1 ? null : { i, k }; };
  function place(b, t) {
    sync(t); let u = travelled(b, t); const g = gripOf(b, t); if (g) { if (u > site[g.i].u + 0.02) throw new Error(`"clamp": ${b.a.n} is already past its coil; end its "travel" at "${g.i ? 'clampB' : 'clampA'}"`); u = mix(u, site[g.i].u, smooth(g.k * 2)); }
    const p = curve.getPointAt(u), T = curve.getTangentAt(u), r = getRadiusAt(u), piece = pieceOf(u), f = { u, p }, dir = down.clone().addScaledVector(T, -down.dot(T)).normalize();
    if (g) dir.lerp(into[g.i].clone().negate(), smooth(g.k)).normalize();
    const wall = parts[piece].moved(p.clone().addScaledVector(dir, r), f), centre = parts[piece].moved(p, f), out = wall.clone().sub(centre);
    // free: resting a little sunk into the wall. Clamped: on the lining, so only the two squeezed walls are between the beads
    const deep = mix(b.r * (1 - SINK), b.r, g ? g.k : 0);
    return { u, pos: wall.addScaledVector(out.normalize(), -deep), piece, dir };
  }

  // ── what flies up when a bead lands in the stomach ──
  const fluid = parts[0].group.getObjectByName('fluid'), N = 26, wet = fluid && fluid.material.clone(); let drops, ripples;
  if (fluid) {
    Object.assign(fluid.material, { color: new THREE.Color('#D98200'), roughness: 0.03, opacity: 0.36, depthWrite: false });
    wet.opacity = 0.9; drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), wet, N * 2); drops.frustumCulled = false;
    ripples = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 8, 48), wet); m.rotation.x = Math.PI / 2; m.visible = false; group.add(m); return m; }); group.add(drops);
  }
  const landing = (b) => { if (b.land !== undefined) return b.land; b.land = null; if (!fluid) return null; let u = U[6]; const lo = fluid.userData.level; const y = (q) => { const T = curve.getTangentAt(q); return curve.getPointAt(q).addScaledVector(down.clone().addScaledVector(T, -down.dot(T)).normalize(), getRadiusAt(q) - b.r).y - b.r; }; while (u < U[10] && y(u) > lo) u += 0.001; const e = b.keys[b.keys.length - 1]; for (let t = b.keys[0].t; t <= e.t + e.d; t += 1 / 60) if (travelled(b, t) >= u) { if (t > b.keys[0].t) b.land = { t, u }; break; } return b.land; };
  const rnd = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }, M4 = new THREE.Matrix4();
  function splash(t) {
    if (!fluid) return; let n = 0; ripples.forEach((m) => (m.visible = false));
    Object.values(beads).filter((b) => b.keys.length).slice(0, 2).forEach((b, k) => { const L = landing(b), w = L ? t - L.t : -1; if (w < 0 || w > 0.9) return;
      const o = place(b, L.t).pos; o.y = fluid.userData.level; sync(t);
      ripples[k].visible = true; ripples[k].position.copy(o); ripples[k].scale.setScalar((0.05 + 0.34 * Math.sqrt(w / 0.9)) * S * 1.1); ripples[k].scale.z = S * 0.25 * (1 - w / 0.9);
      for (let i = 0; i < N; i++) { const th = rnd(i) * 6.283, v = (0.25 + 0.5 * rnd(i + 50)) * S * 1.6, up = (1.6 + 2.2 * rnd(i + 90)) * S, y = up * w - 5.5 * S * w * w, r = (0.018 + 0.03 * rnd(i + 130)) * S; if (y > 0) drops.setMatrixAt(n++, M4.makeScale(r, r * 1.25, r).setPosition(o.x + Math.cos(th) * v * w, o.y + y, o.z + Math.sin(th) * v * w)); } });
    drops.count = n; drops.instanceMatrix.needsUpdate = true;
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
      const centre = curve.getPointAt(q.u), wall = parts[q.piece].moved(centre.clone().addScaledVector(q.dir, getRadiusAt(q.u)), { u: q.u, p: centre });
      return { name: b.a.n, u: +q.u.toFixed(4), loop: sectionOf(q.u), contact_dist: +x.distanceTo(held ? contact : wall).toFixed(5), limit: +(held ? PRESSED + b.r + 0.001 : b.r * 1.1).toFixed(5) }; });
    return { junctions: seams(), travellers, pulling: clampAt(t) > 0, clamped: clampAt(t) > 0.98 && travellers.length > 1 && travellers.every((q) => q.contact_dist <= q.limit) };
  };

  const O = {
    group, mats: parts.flatMap((p) => p.mats), parts, places: at,
    getPointAt: (u) => curve.getPointAt(u), getTangentAt: (u) => curve.getTangentAt(u), getRadiusAt,
    part: (n) => (n === 'pinch' ? parts[0].part('pinch') : spots[n]),
    key(name, t, d, amount, more = {}) {
      if (name === 'clamp') parts.forEach((p) => p.key('pinch', t, d, amount, { toward: contact.toArray(), squash: GRIP }));
      else if (name === 'pinch') throw new Error('a "tract" has no "pinch": use "clamp"');
      else if (name === 'tear') parts[torn = more.at == null ? 0 : pieceOf(more.at)].key(name, t, d, amount, more);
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
      spots.hole.position.copy(parts[torn].part('hole').position); },
    prepass: parts[0].prepass && ((r, cam) => parts.forEach((p) => p.prepass(r, cam))),
  };
  group.userData.tract = O; O.update(0, 0);
  return O;
}
