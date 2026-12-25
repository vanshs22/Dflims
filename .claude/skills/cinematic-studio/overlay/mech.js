// "mech" on any thing (build, prop, custom, ready): parts that drive each other as real machines do. Everything is worked out from how far the thing has "run", in the thing's own metres.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const mod = (a, n) => ((a % n) + n) % n;

/** how far the driven wheel turns when its driver turns once. Sizes are teeth, or diameters for a belt */
export const ratio = (driver, driven, belt = false) => (belt ? 1 : -1) * driver / driven;
/** slider-crank. a: crank angle from top dead centre. returns the slider's way down from the top (0 to 2r) and the rod's lean */
export function slider(a, r, l) { const s = r * Math.sin(a); return { drop: r + l - r * Math.cos(a) - Math.sqrt(l * l - s * s), lean: -Math.asin(s / l) }; }
/** where two bars meet: at "l" from p and "q" from c, on the given side (+1 or -1) of the line p to c; null when they cannot reach */
export function meet(p, l, c, q, side) { const dx = c[0] - p[0], dy = c[1] - p[1], d = Math.hypot(dx, dy), a = (d * d + l * l - q * q) / (2 * d), h2 = l * l - a * a; if (h2 < 0) return null; const h = side * Math.sqrt(h2); return [p[0] + (a * dx - h * dy) / d, p[1] + (a * dy + h * dx) / d]; }

const FIELDS = { turn: 'who axis speed pivot by', gear: 'who from teeth belt axis pivot phase', crank: 'crank rod piston radius long axis along pivot speed start by', linkage: 'from pin rod joint rocker pivot axis', explode: 'who axis gap', ride: 'who on along at' };
const specOf = (parts, n) => { for (const p of parts || []) { if (p.name === n) return p.is === 'group' ? (p.parts || []).find((q) => q.is === 'gear') : p; const q = specOf(p.parts, n); if (q) return q; } };

/** wraps a thing's model: its own update first, then the drives in the order they are written. cast: for "by", another thing whose run drives this one */
export function mech(a, cast = {}) {
  const old = a.M, root = a.spinner, L = [].concat(a.c.mech), rest = new Map(), turns = {}, seat = {}; root.updateMatrixWorld(true);
  const fail = (m) => { throw new Error(`"mech" of ${a.n}: ${m}`); };
  const names = () => { const o = []; root.traverse((q) => q.name && o.push(q.name)); return o.slice(0, 30).join(', ') || 'its named parts'; };
  const part = (n) => { const o = n === '*' ? root.children[0] : old?.part?.(n) || root.getObjectByName(n) || root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(String(n))); if (!o) fail(`no part "${n}". There are: ${names()}`); if (!rest.has(o)) rest.set(o, [o.position.clone(), o.quaternion.clone(), o.scale.clone()]); return o; };
  // an object's matrix in the thing's own frame, whatever the thing itself is doing
  const frame = (o) => { const m = new THREE.Matrix4(); for (let q = o; q && q !== root; q = q.parent) { q.updateMatrix(); m.premultiply(q.matrix); } return m; };
  const box = (o) => { const inv = root.matrixWorld.clone().invert(), B = new THREE.Box3(); o.traverse((q) => { if (q.isMesh) { q.geometry.computeBoundingBox(); B.union(q.geometry.boundingBox.clone().applyMatrix4(q.matrixWorld.clone().premultiply(inv))); } }); return B; };
  // a build's part turns about its own "at"; a downloaded mesh often has its zero far away, so there it is the middle
  const centre = (o, given) => given ? V(...given) : a.c.is === 'prop' ? box(o).getCenter(V()) : V().setFromMatrixPosition(frame(o));
  /** move a part by a motion written in the thing's frame */
  const shift = (o, M) => { const P = frame(o.parent === root ? root : o.parent), m = P.clone().invert().multiply(M).multiply(frame(o)); m.decompose(o.position, o.quaternion, o.scale); };
  const about = (p, ax, ang, to = p) => new THREE.Matrix4().makeTranslation(to.x, to.y, to.z).multiply(new THREE.Matrix4().makeRotationAxis(ax, ang)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  const axis = (d) => V(...(AXIS[d.axis || 'z'] || fail('"axis" is x, y or z')));
  const flat = { x: ['y', 'z'], y: ['z', 'x'], z: ['x', 'y'] }, two = (v, d) => flat[d.axis || 'z'].map((k) => v[k]);
  const driver = (d, t, own) => { if (!d.by) return own; const q = cast[d.by]?.turned; if (!q) return cast[d.by] ? 0 : fail(`"by": nobody called "${d.by}" is in the cast`); const f = Math.max(0, Math.min(q.length - 1.001, t * 30)), i = Math.floor(f); return q[i] + (q[i + 1] - q[i]) * (f - i); };
  const MAKE = {
    turn(d) { const o = part(d.who), c = centre(o, d.pivot), ax = axis(d); seat[d.who] = c; return (k, t, own) => { const n = turns[d.who] = driver(d, t, own) * (d.speed ?? 1); shift(o, about(c, ax, n * TAU)); }; },
    gear(d) {
      const o = part(d.who), c = centre(o, d.pivot), ax = axis(d), p = seat[d.from] || fail(`"${d.from}" must be turned by an earlier line`), A = specOf(a.c.parts, d.from), B = specOf(a.c.parts, d.who), real = !d.belt && A?.is === 'gear' && B?.is === 'gear';
      const [na, nb] = d.teeth || (real ? [A.teeth ?? 18, B.teeth ?? 18] : fail(`${d.who}: give "teeth" [of ${d.from}, of ${d.who}]${d.belt ? ' (or the two diameters)' : ''}`)), [x, y] = two(c.clone().sub(p), d), phi = Math.atan2(y, x), k = ratio(na, nb, d.belt); seat[d.who] = c;
      if (real) { const ma = (A.size ?? 0.4) / (na + 2), mb = (B.size ?? 0.4) / (nb + 2), want = ma * (na + nb) / 2, far = Math.hypot(x, y); if (Math.abs(ma - mb) > 0.03 * ma) fail(`teeth of ${d.from} and ${d.who} are not the same size: make ${d.who} "size" ${(ma * (nb + 2)).toFixed(4)}`); if (Math.abs(far - want) > 0.35 * ma) fail(`${d.from} and ${d.who} are ${far.toFixed(4)} m apart, they mesh at ${want.toFixed(4)}`); }
      const pitch = TAU / nb, off = d.belt || !(real || d.phase != null) ? 0 : mod(phi + Math.PI - (0.5 - phi * na / TAU) * pitch, pitch) + (d.phase || 0) * Math.PI / 180;   // a gap of one faces a tooth of the other
      const lead = seat[d.from + ' off'] || 0, o2 = off - (d.belt ? 0 : lead * na / nb); seat[d.who + ' off'] = o2;
      return () => { const n = turns[d.who] = turns[d.from] * k; shift(o, about(c, ax, n * TAU + o2)); };
    },
    crank(d) {
      const C = part(d.crank), R = part(d.rod), S = part(d.piston), c = centre(C, d.pivot), ax = axis(d), up = V(...(d.along || [0, 1, 0])).normalize(), r = d.radius, l = d.long; if (!(r > 0 && l > r)) fail('a crank needs "radius" and "long" (the rod), and the rod is the longer one'); if (Math.abs(up.dot(ax)) > 0.01) fail('"along" (the way the piston slides) must be square to the "axis"');
      const pin0 = c.clone().addScaledVector(up, r); seat[d.crank] = c;
      return (k, t, own) => { const n = turns[d.crank] = driver(d, t, own) * (d.speed ?? 1) + (d.start || 0) / 360, g = n * TAU, q = slider(g, r, l), pin = c.clone().add(up.clone().multiplyScalar(r).applyAxisAngle(ax, g)); shift(C, about(c, ax, g)); shift(R, about(pin0, ax, q.lean, pin)); shift(S, new THREE.Matrix4().makeTranslation(...up.clone().multiplyScalar(-q.drop).toArray())); };
    },
    linkage(d) {
      const F = part(d.from), R = part(d.rod), K = part(d.rocker), ax = axis(d), p0 = V(...(d.pin || fail('"pin": where the rod sits on the driver'))), j0 = V(...(d.joint || fail('"joint": where the rod meets the rocker'))), c = centre(K, d.pivot), l = p0.distanceTo(j0), q = c.distanceTo(j0), A = two(p0, d), B = two(j0, d), O = two(c, d), side = Math.sign((O[0] - A[0]) * (B[1] - A[1]) - (O[1] - A[1]) * (B[0] - A[0])) || 1, F0 = frame(F).invert(), ang = (u, v) => Math.atan2(v[1] - u[1], v[0] - u[0]);
      return () => { const P = p0.clone().applyMatrix4(frame(F).multiply(F0)), a2 = two(P, d), J = meet(a2, l, O, q, side) || fail(`the rod (${l.toFixed(3)} m) cannot reach the rocker all the way round: a longer rod or rocker, or a shorter crank`); shift(R, about(p0, ax, ang(a2, J) - ang(A, B), P)); const g = ang(O, J) - ang(O, B); turns[d.rocker] = Math.atan2(Math.sin(g), Math.cos(g)) / TAU; shift(K, about(c, ax, g)); };
    },
    ride(d) {
      const F = part(d.who), D = part(d.on), up = V(...(d.along || [0, 1, 0])).normalize(), B = box(F), half = B.getSize(V()).multiplyScalar(0.5);
      const tip = d.at ? V(...d.at) : B.getCenter(V()).addScaledVector(up, -(Math.abs(up.x) * half.x + Math.abs(up.y) * half.y + Math.abs(up.z) * half.z)), ray = new THREE.Raycaster();
      // shortcut: one point touches, so a wide roller cuts into steep slopes; sweep its outline if that shows
      return () => { D.updateWorldMatrix(true, true); const W = root.matrixWorld, from = tip.clone().addScaledVector(up, 100).applyMatrix4(W); ray.set(from, up.clone().negate().transformDirection(W)); const hit = ray.intersectObject(D, true)[0]; if (!hit) return; shift(F, new THREE.Matrix4().makeTranslation(...up.clone().multiplyScalar(hit.point.applyMatrix4(W.clone().invert()).sub(tip).dot(up)).toArray())); };
    },
    explode(d) {
      let W = d.who; if (!W) { let q = root.children[0]; while (q.children.length === 1 && !q.isMesh) q = q.children[0]; W = q.children.filter((o) => !o.isLight); if (W.length < 2) fail('explode: this object is one piece, it cannot come apart'); W.forEach((o) => rest.has(o) || rest.set(o, [o.position.clone(), o.quaternion.clone(), o.scale.clone()])); } else W = [].concat(W).map(part);
      const ax = d.axis && axis(d), mids = W.map((o) => box(o).getCenter(V())), mid = mids.reduce((s, m) => s.add(m), V()).multiplyScalar(1 / W.length), gap = d.gap ?? 0.2, rank = ax && mids.map((m, i) => [m.dot(ax), i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).reduce((o, [, i], n) => ((o[i] = n - (W.length - 1) / 2), o), []);
      const way = mids.map((m, i) => { if (ax) return ax.clone().multiplyScalar(rank[i] * gap); const v = m.clone().sub(mid); if (v.length() < 1e-4) return V(); return v.normalize().multiplyScalar(gap); });
      return (k) => W.forEach((o, i) => shift(o, new THREE.Matrix4().makeTranslation(...way[i].clone().multiplyScalar(Math.max(0, k)).toArray())));
    },
  };
  const go = L.map((d) => { if (!MAKE[d.is]) fail(`"${d.is}"? Use ${Object.keys(MAKE).join(', ')}`); const bad = Object.keys(d).find((k) => k !== 'is' && !FIELDS[d.is].split(' ').includes(k)); if (bad) fail(`${d.is} has no "${bad}"; it takes ${FIELDS[d.is]}`); return MAKE[d.is](d); });
  const pose = (k = 0, t = 0, own = 0) => go.forEach((f) => f(k, t, own));
  (a.obj || root).userData.turns = turns;   // turns made by each driven part; positions are read from the parts' own world matrices
  return { ...old, part: (n) => old?.part?.(n) || root.getObjectByName(n), update(k, t, own, flow, phase) { for (const [o, [p, q, s]] of rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); } old?.update?.(k, t, own, flow, phase); pose(k, t, own); } };
}

/** something running along a path: water, oil, gas, current. "path" [[x, y, z], ...]; "pipe": across, a clear pipe round it; "wire": a solid one under it; arrowheads point the way it goes. It moves while told to "flow" (negative = back) */
export function pathflow({ path, color = '#0B6FE0', thick = 0.03, count, pipe, wire, speed = 0.4, closed = false, shape = 'arrow' }) {
  if (!(path?.length > 1)) throw new Error('"pathflow" needs a "path" of two or more points');
  const g = new THREE.Group(), C = new THREE.CatmullRomCurve3(path.map((p) => V(...p)), closed, 'centripetal'), len = C.getLength(), n = count ?? Math.max(3, Math.round(len / (thick * 2.6))), m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, emissive: color, emissiveIntensity: 0.35 });
  const beads = new THREE.InstancedMesh(shape === 'arrow' ? new THREE.ConeGeometry(thick / 2, thick * 1.5, 20) : new THREE.SphereGeometry(thick / 2, 20, 14), m, n); beads.frustumCulled = false; g.add(beads);
  const tube = (d, q) => { const o = new THREE.Mesh(new THREE.TubeGeometry(C, path.length * 24, d / 2, 24, closed), new THREE.MeshPhysicalMaterial({ roughness: 0.12, ...q })); g.add(o); return o; };
  if (pipe) { const o = tube(pipe, { color: '#DFF2FF', transparent: true, opacity: 0.13, depthWrite: false, clearcoat: 1 }); o.userData.noAO = true; o.renderOrder = 6; } if (wire) tube(wire, { color: '#B87333', metalness: 0.7, roughness: 0.4 });
  const up = V(0, 1, 0), q = new THREE.Quaternion(), M = new THREE.Matrix4();
  const update = (k, t, turned, flow = 0, phase = 0) => { const s = phase * speed / len / 1.6; for (let i = 0; i < n; i++) { const u = mod(i / n + s, 1), z = closed ? 1 : Math.min(1, u * n * 0.8, (1 - u) * n * 0.8); beads.setMatrixAt(i, M.compose(C.getPointAt(u), q.setFromUnitVectors(up, C.getTangentAt(u).multiplyScalar(flow < 0 ? -1 : 1)), V(1, 1, 1).multiplyScalar(Math.max(z, 1e-3)))); } beads.instanceMatrix.needsUpdate = true; };
  update(0, 0); return { group: g, mats: [m], update };
}

/** node: the kinematics hold, on real three.js objects (film.py --self-test) */
export function test(assert) {
  const near = (x, y, e = 1e-6, m = '') => assert(Math.abs(x - y) < e, `${m} ${x} is not ${y}`), at = (n, M) => M.part(n).getWorldPosition(V());
  const thing = (c, kids, is = 'build') => { const obj = new THREE.Group(), spinner = new THREE.Group(), g = new THREE.Group(); obj.add(spinner); spinner.add(g); for (const [n, p, mid = [0, 0, 0]] of kids) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1).translate(...mid), new THREE.MeshBasicMaterial()); o.name = n; o.position.set(...p); g.add(o); } obj.position.set(3, 1, 2); obj.rotation.y = 0.7; obj.updateMatrixWorld(true); return { n: 'x', c: { is, ...c }, obj, spinner }; };
  const pose = (a, M, ...q) => { M.update(...q); a.obj.updateMatrixWorld(true); };
  let a = thing({ mech: [{ is: 'crank', crank: 'c', rod: 'r', piston: 'p', radius: 0.1, long: 0.4 }] }, [['c', [0, 0, 0]], ['r', [0, 0.3, 0]], ['p', [0, 0.5, 0]]]), M = mech(a), lo = 9, hi = -9;
  for (let i = 0; i <= 360; i++) { pose(a, M, 0, 0, i / 360); const y = at('p', M).y; lo = Math.min(lo, y); hi = Math.max(hi, y); near(M.part('r').localToWorld(V(0, 0.2, 0)).distanceTo(at('p', M)), 0, 1e-6, 'the rod left the piston'); near(M.part('r').localToWorld(V(0, -0.2, 0)).distanceTo(M.part('c').localToWorld(V(0, 0.1, 0))), 0, 1e-6, 'the rod left the crank'); }
  near(hi - lo, 0.2, 1e-6, 'stroke = 2 x crank radius');
  const parts = [{ is: 'gear', name: 'g1', teeth: 12, size: 0.28 }, { is: 'gear', name: 'g2', teeth: 24, size: 0.52 }]; a = thing({ parts, mech: [{ is: 'turn', who: 'g1' }, { is: 'gear', who: 'g2', from: 'g1' }, { is: 'gear', who: 'b', from: 'g1', teeth: [1, 3], belt: true }] }, [['g1', [0, 0, 0]], ['g2', [0.36, 0, 0]], ['b', [0, 1, 0]]]); M = mech(a);
  const spin = (n) => { const q = M.part(n).quaternion; return 2 * Math.atan2(q.z, q.w); }; pose(a, M, 0, 0, 0); const s0 = ['g1', 'g2', 'b'].map(spin); pose(a, M, 0, 0, 0.1); const d = ['g1', 'g2', 'b'].map((n, i) => (spin(n) - s0[i]) / TAU);
  near(d[0], 0.1); near(d[1], -0.05, 1e-6, 'half as fast, the other way'); near(d[2], 0.1 / 3, 1e-6, 'a belt keeps the sense'); near(mod(s0[1] - Math.PI, TAU / 24), TAU / 48, 1e-6, 'a tooth must face a gap');
  assert.throws(() => mech(thing({ parts, mech: a.c.mech.slice(0, 2) }, [['g1', [0, 0, 0]], ['g2', [0.5, 0, 0]]])), /mesh at 0.36/);
  a = thing({ mech: [{ is: 'turn', who: 'c' }, { is: 'linkage', from: 'c', pin: [0.1, 0, 0], rod: 'r', joint: [0.5, 0.3, 0], rocker: 'k', pivot: [0.5, 0, 0] }] }, [['c', [0, 0, 0]], ['r', [0.1, 0, 0]], ['k', [0.5, 0, 0]]]); M = mech(a); let sw = [9, -9]; for (let i = 0; i <= 72; i++) { pose(a, M, 0, 0, i / 72); const J = M.part('k').localToWorld(V(0, 0.3, 0)); near(J.distanceTo(M.part('r').localToWorld(V(0.4, 0.3, 0))), 0, 1e-6, 'the linkage came apart'); sw = [Math.min(sw[0], a.obj.userData.turns.k), Math.max(sw[1], a.obj.userData.turns.k)]; } assert(sw[1] - sw[0] > 0.05 && sw[1] - sw[0] < 0.5, 'a rocker swings');
  a = thing({ mech: [{ is: 'turn', who: 'c' }, { is: 'ride', who: 'f', on: 'c' }] }, [['c', [0, 0, 0], [0.05, 0, 0]], ['f', [0, 0.5, 0]]]); a.M = { update: (k) => (a.spinner.getObjectByName('c').position.x = k) }; M = mech(a);
  const lift = (...q) => { pose(a, M, ...q); return M.part('f').position.y; }; near(lift(0, 0, 0), 0.1, 1e-6, 'it sits on the cam'); near(lift(0, 0, 0.25), 0.15, 1e-6, 'the long side lifts it'); near(lift(0, 0, 0), 0.1, 1e-6, 'and lets it down'); near(lift(1, 0, 0), 0.5, 1e-6, 'the driver slid away: it stays where it was built');
  a = thing({ mech: [{ is: 'turn', who: 'w', speed: 1 }, { is: 'explode', axis: 'y', gap: 0.3 }] }, [['w', [0, 0, 0], [2, 0, 0]], ['v', [0, 0.2, 0]]], 'prop'); M = mech(a); const mid = () => M.part('w').localToWorld(V(2, 0, 0)), m0 = mid(); pose(a, M, 0, 0, 0.3); near(mid().distanceTo(m0), 0, 1e-6, 'a downloaded wheel turns about its middle'); pose(a, M, 1, 0, 0); near(at('v', M).y - 1.2, 0.15); near(mid().y - m0.y, -0.15); pose(a, M, 0, 0, 0); near(mid().distanceTo(m0), 0, 1e-6, 'and it goes together again');
}
