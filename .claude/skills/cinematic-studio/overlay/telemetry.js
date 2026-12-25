// What is really in the picture: per thing its world box, share of the screen (hidden parts do not count) and distance to a gut's centre line. film.py look writes it; causality_check.py reads it.
import * as THREE from 'three';

const W = 108, H = 192;
let target = null;
const flat = new Map();
const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const objectOf = (a) => (a.kind === 'organ' ? a.O.g : a.kind === 'fibre' ? a.F.mesh : a.kind === 'spray' ? a.S.mesh : a.obj);
const round = (v) => +v.toFixed(4);

// does a mesh go into the coverage picture? Every owned one that draws colour (an X-ray is noAO); an unowned helper only if it hides things
export const painted = (o, m, id) => !!(o.isMesh && m.visible && m.colorWrite && m.opacity >= 0.05 && (id || !(o.userData.noAO || m.transparent)));

/** share (%) of the screen each thing covers: every mesh is painted in its owner's flat colour, the nearest wins */
// shortcut: the flat paint drops shader displacement (a gut's pinch and tear) and shader cut-outs of skin; a material-aware id pass if a check ever needs those
function coverage(renderer, scene, camera, things) {
  const owner = new Map(), open = new Set();
  [...things].sort((a, b) => (a.kind === 'person' ? 0 : 1) - (b.kind === 'person' ? 0 : 1)).forEach((a) => objectOf(a)?.traverse((o) => owner.set(o, things.indexOf(a) + 1)));
  for (const a of things) if (a.kind === 'organ' && shown(a.O.g)) open.add(things.findIndex((p) => p.n === a.c.of) + 1);   // a person whose organs show is see-through here
  const undo = [], seen = [];
  scene.traverseVisible((o) => {
    if (!o.isMesh && !o.isPoints && !o.isLine && !o.isSprite) return;
    const id = owner.get(o) || 0, m = [].concat(o.material)[0];
    if (!painted(o, m, id)) { undo.push([o, 'visible', o.visible]); o.visible = false; return; }
    // see-through walls and opened skin hide nothing: painted first, leaving no depth
    const see = m.transparent || open.has(id), key = `${id}:${m.side}:${see}:${m.depthTest}:${m.depthWrite}:${m.clippingPlanes ? o.uuid : ''}`;
    let p = flat.get(key);
    if (!p) { p = new THREE.MeshBasicMaterial({ side: m.side, fog: false, toneMapped: false, depthWrite: !see && m.depthWrite, depthTest: m.depthTest }); p.color.setRGB(id / 255, 0, 0); if (!m.clippingPlanes) flat.set(key, p); }
    p.clippingPlanes = m.clippingPlanes;
    undo.push([o, 'material', o.material]); o.material = p;
    if (see) { undo.push([o, 'renderOrder', o.renderOrder]); seen.push(o); }
  });
  target ||= new THREE.WebGLRenderTarget(W, H);
  const was = { target: renderer.getRenderTarget(), colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), background: scene.background, auto: renderer.autoClear };
  scene.background = null; renderer.autoClear = true; renderer.setClearColor(0x000000, 1); renderer.setRenderTarget(target);
  // two pictures, the larger share counts: see-through painted first (what is inside shows over it), then last (it shows over what is behind it)
  const px = new Uint8Array(W * H * 4), pictures = [-1, 1e6].map((order) => {
    for (const o of seen) o.renderOrder = order;
    renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, W, H, px);
    const n = new Array(things.length + 1).fill(0); for (let i = 0; i < px.length; i += 4) n[px[i]]++;
    return n;
  });
  renderer.setRenderTarget(was.target); renderer.setClearColor(was.colour, was.alpha); scene.background = was.background; renderer.autoClear = was.auto;
  for (const [o, k, v] of undo.reverse()) o[k] = v;
  return things.map((_, i) => (Math.max(...pictures.map((n) => n[i + 1])) / (W * H)) * 100);
}

/** every gut centre line that is switched on, in world space */
function lumens(things) {
  const out = [];
  for (const a of things) objectOf(a)?.traverse((o) => { const l = o.userData.lumen; if (l && shown(o)) { o.updateWorldMatrix(true, false); out.push({ gut: a.n, points: l.points.map((p) => p.clone().applyMatrix4(o.matrixWorld)), radius: l.radius * o.matrixWorld.getMaxScaleOnAxis() }); } });
  return out;
}

/** the gut this point is deepest in (or nearest to): distance to the centre line, signed = distance - radius */
function nearest(p, L) {
  const line = new THREE.Line3(), q = new THREE.Vector3(); let best = null;
  for (const l of L) for (let i = 1; i < l.points.length; i++) {
    const d = line.set(l.points[i - 1], l.points[i]).closestPointToPoint(p, true, q).distanceTo(p);
    if (!best || d / l.radius < best.distance / best.radius) best = { gut: l.gut, distance: d, radius: l.radius };
  }
  return best && { gut: best.gut, distance: round(best.distance), radius: round(best.radius), signed: round(best.distance - best.radius) };
}

// ---- what the plan's rules need: true surfaces, not boxes ----
// even directions, tilted off the axes so that no ray runs along a mesh edge
const RAYS = Array.from({ length: 26 }, (_, i) => { const y = 1 - (2 * i + 1) / 26, r = Math.sqrt(1 - y * y), k = i * 2.399963 + 0.37; return new THREE.Vector3(r * Math.cos(k), y, r * Math.sin(k)).applyEuler(new THREE.Euler(0.31, 0.17, 0.23)); });
const fine = (v) => +v.toFixed(7);

const drawn = (m) => m.isMesh || m.isPoints || m.isLine || m.isSprite;
/** what is drawn as the part o itself: a named part nested in it (the key in a lock's barrel) is a thing of its own.
 *  shortcut: a group with only named things in it is all of them, so a model file's node keeps its named meshes and any part among them */
export function ownOf(o) {
  const own = [], all = [], walk = (m, mine) => { if (drawn(m)) { all.push(m); if (mine) own.push(m); } for (const c of m.children) walk(c, mine && !c.name && !c.userData.part); };
  walk(o, true); return own.length ? own : all;
}
const allOf = (o) => { const all = []; o.traverse((m) => drawn(m) && all.push(m)); return all; };
/** the world box of a named part without the named parts nested in it */
export function ownBox(o) {
  const B = new THREE.Box3(); o.updateWorldMatrix(true, true);
  for (const m of ownOf(o)) { const kids = m.children; m.children = []; B.expandByObject(m, true); m.children = kids; }
  return B;
}

/** the world triangles of all that shows of o (or of its meshes `of`), and the box round them that turns with it. shortcut: shader displacement is not in it */
export function shapeOf(o, of = allOf(o)) {
  const tri = [], p = new THREE.Vector3(), M = new THREE.Matrix4(), I = new THREE.Matrix4(); let main = null, most = -1;
  o.updateWorldMatrix(true, true);
  const on = shown(o);
  for (const m of of) {
    if (on && !shown(m)) continue;
    if (!m.isMesh || !m.geometry.attributes.position) continue;
    const mat = [].concat(m.material)[0]; if (!painted(m, mat, 1) && on) continue;
    const ix = m.geometry.index, n = ix ? ix.count : m.geometry.attributes.position.count, planes = mat.clippingPlanes || [];
    if (n > most) { most = n; main = m; }   // a thing turns as its biggest mesh does: spinners sit below the thing's own group
    for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) {
      M.copy(m.matrixWorld); if (m.isInstancedMesh) { m.getMatrixAt(k, I); M.multiply(I); }
      for (let i = 0; i + 2 < n; i += 3) {
        const at = tri.length, mid = new THREE.Vector3();
        for (let j = 0; j < 3; j++) { m.getVertexPosition(ix ? ix.getX(i + j) : i + j, p).applyMatrix4(M); tri.push(p.x, p.y, p.z); mid.addScaledVector(p, 1 / 3); }
        if (planes.some((q) => q.distanceToPoint(mid) < 0)) tri.length = at;   // cut away
      }
    }
  }
  if (!tri.length) return null;
  const q = new THREE.Quaternion(); (main || o).matrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3());
  const back = q.clone().invert(), turned = new THREE.Box3(), box = new THREE.Box3();
  for (let i = 0; i < tri.length; i += 3) { p.set(tri[i], tri[i + 1], tri[i + 2]); box.expandByPoint(p); turned.expandByPoint(p.applyQuaternion(back)); }
  const half = turned.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  return { tri, q, box, half, centre: turned.getCenter(new THREE.Vector3()).applyQuaternion(q), wide: 2 * Math.max(half.x, half.y, half.z) };
}
/** a place without a mesh, such as a hand on a person */
export const pointShape = (v) => ({ tri: [v.x, v.y, v.z, v.x, v.y, v.z, v.x, v.y, v.z], q: new THREE.Quaternion(), box: new THREE.Box3(v.clone(), v.clone()), half: new THREE.Vector3(), centre: v.clone(), wide: 0 });

/** the triangles of X that can be within `reach` of a box */
function near(X, box, reach) {
  const out = [], v = (i) => new THREE.Vector3(X.tri[i], X.tri[i + 1], X.tri[i + 2]);
  for (let i = 0; i < X.tri.length; i += 9) { const a = v(i), b = v(i + 3), c = v(i + 6), m = a.clone().add(b).add(c).divideScalar(3), r = Math.sqrt(Math.max(m.distanceToSquared(a), m.distanceToSquared(b), m.distanceToSquared(c))); if (box.distanceToPoint(m) - r <= reach) out.push({ T: new THREE.Triangle(a, b, c), m, r }); }
  return out;
}

/** the smallest distance between two surfaces, 0 where they cross */
export function gapOf(A, B) {
  const step = Math.min(A.wide || Infinity, B.wide || Infinity) / 20, some = (X) => { const o = [], k = 3 * Math.ceil(X.tri.length / 450); for (let i = 0; i < X.tri.length; i += k) o.push(new THREE.Vector3(X.tri[i], X.tri[i + 1], X.tri[i + 2])); return o; };
  let best = Infinity; const b0 = some(B); for (const p of some(A)) for (const q of b0) best = Math.min(best, p.distanceTo(q));
  const q = new THREE.Vector3(), line = new THREE.Line3();
  for (const [X, Y] of [[A, B], [B, A]]) {
    const faces = near(Y, X.box, best); let pts = [];
    // long edges are walked in small steps: two things can cross far from any corner
    for (const { T, m } of near(X, Y.box, best)) { pts.push(m); for (const [a, b] of [[T.a, T.b], [T.b, T.c], [T.c, T.a]]) { const n = Number.isFinite(step) ? Math.min(400, Math.max(1, Math.ceil(a.distanceTo(b) / step))) : 1; for (let i = 0; i < n; i++) pts.push(line.set(a, b).at(i / n, new THREE.Vector3())); } }
    pts = pts.filter((p) => Y.box.distanceToPoint(p) <= best); const every = Math.ceil(pts.length / 1500);
    for (let i = 0; i < pts.length; i += every) for (const f of faces) if (pts[i].distanceTo(f.m) - f.r < best) { const d = f.T.closestPointToPoint(pts[i], q).distanceTo(pts[i]); if (d < best) best = d; }   // a zero-area face answers NaN: not a distance
  }
  return best;
}

/** how much of B is round A: the share of directions that meet B's surface, from A's middle and its six ends, the worst counts. Under a half: outside, or out of the open side */
export function enclosureOf(A, B) {
  const ends = [A.centre], v = new THREE.Vector3(), ray = new THREE.Ray(), hit = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), T = B.tri;
  if (A.wide) for (const axis of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) for (const s of [1, -1]) {
    const d = new THREE.Vector3(...axis).multiplyScalar(s).applyQuaternion(A.q); let far = -Infinity, end = null;
    for (let i = 0; i < A.tri.length; i += 3) { const k = v.set(A.tri[i], A.tri[i + 1], A.tri[i + 2]).dot(d); if (k > far) { far = k; end = v.clone(); } }
    ends.push(end.lerp(A.centre, 0.1));
  }
  return Math.min(...ends.map((p) => RAYS.filter((d) => { ray.set(p, d); for (let i = 0; i < T.length; i += 9) if (ray.intersectTriangle(a.set(T[i], T[i + 1], T[i + 2]), b.set(T[i + 3], T[i + 4], T[i + 5]), c.set(T[i + 6], T[i + 7], T[i + 8]), false, hit)) return true; return false; }).length / RAYS.length));
}

/** how deep two surfaces go into each other, in metres; 0: they do not cross. A thing wholly inside another (a ball in a pipe) crosses nothing */
export function depthOf(A, B) {
  const step = Math.min(A.wide, B.wide) / 20, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), line = new THREE.Line3(); let worst = 0;
  if (!step || !A.box.intersectsBox(B.box)) return 0;
  // winding number: how far Y closes round p. It holds for open and cut meshes too
  const inside = (p, T) => { let w = 0; for (let i = 0; i < T.length; i += 9) { a.set(T[i], T[i + 1], T[i + 2]).sub(p); b.set(T[i + 3], T[i + 4], T[i + 5]).sub(p); c.set(T[i + 6], T[i + 7], T[i + 8]).sub(p); const x = a.length(), y = b.length(), z = c.length(); w += 2 * Math.atan2(a.dot(q.crossVectors(b, c)), x * y * z + a.dot(b) * z + b.dot(c) * x + c.dot(a) * y); } return Math.abs(w) > 2 * Math.PI; };
  for (const [X, Y] of [[A, B], [B, A]]) {
    let pts = []; const faces = near(Y, X.box, Infinity);
    for (const { T, m } of near(X, Y.box, 0)) { pts.push(m); for (const [u, v] of [[T.a, T.b], [T.b, T.c], [T.c, T.a]]) { const n = Math.min(400, Math.max(1, Math.ceil(u.distanceTo(v) / step))); for (let i = 0; i < n; i++) pts.push(line.set(u, v).at(i / n, new THREE.Vector3())); } }
    pts = pts.filter((p) => Y.box.containsPoint(p)); const every = Math.max(1, Math.ceil(pts.length / 400)), far = (p) => { let d = Infinity; for (const f of faces) if (p.distanceTo(f.m) - f.r < d) { const k = f.T.closestPointToPoint(p, q).distanceTo(p); if (k < d) d = k; } return d; };
    let deep = 0, out = 0; for (let i = 0; i < pts.length; i += every) if (inside(pts[i], Y.tri)) deep = Math.max(deep, far(pts[i])); else out = Math.max(out, far(pts[i]));
    if (deep > out) for (let i = 0; i < X.tri.length; i += 3) { q.set(X.tri[i], X.tri[i + 1], X.tri[i + 2]); out = Math.max(out, Y.box.distanceToPoint(q)); }
    worst = Math.max(worst, Math.min(deep, out));
  }
  return worst;
}

let film = null;
/** how o looks: the picture with it against the same picture without it. The pixels that differ are where it shows: {share: % of the picture, rgb: their mean, 0 to 1, solid: how much they differ, in_frame}.
 *  Real shaders, fades and sprays count. shortcut: before colour grade and bloom; a thing of exactly the colour behind it is not seen */
function lookOf(renderer, scene, camera, o, box, of = allOf(o)) {
  film ||= new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
  const was = { target: renderer.getRenderTarget(), auto: renderer.autoClear, shadow: renderer.shadowMap.autoUpdate, on: o.visible, masks: of.map((m) => m.layers.mask) }, whole = of.length === allOf(o).length, raw = new Uint16Array(W * H * 4);
  const shot = () => { renderer.setRenderTarget(film); renderer.render(scene, camera); renderer.readRenderTargetPixels(film, 0, 0, W, H, raw); return Float32Array.from(raw, (v) => Math.max(0, THREE.DataUtils.fromHalfFloat(v)) ** (1 / 2.2)); };
  renderer.autoClear = true; const A = shot(); renderer.shadowMap.autoUpdate = false; if (whole) o.visible = false; else for (const m of of) m.layers.mask = 0; const B = shot();   // its shadow stays, so only the thing itself differs
  o.visible = was.on; of.forEach((m, i) => (m.layers.mask = was.masks[i])); renderer.shadowMap.autoUpdate = was.shadow; renderer.setRenderTarget(was.target); renderer.autoClear = was.auto;
  const rgb = [0, 0, 0]; let n = 0, solid = 0;
  for (let i = 0; i < A.length; i += 4) { const d = Math.max(...[0, 1, 2].map((k) => Math.abs(A[i + k] - B[i + k]))); if (d < 0.02) continue; n++; solid += d; for (let k = 0; k < 3; k++) rgb[k] += A[i + k]; }
  const lens = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  return { share: +(100 * n / (W * H)).toFixed(3), rgb: rgb.map((v) => round(v / (n || 1))), solid: round(solid / (n || 1)), in_frame: n > 0 || lens.intersectsBox(box) };
}

/** window.__rules = [{from, to, names, gaps: [[a, b]], inside: [[a, b]], looks: [a]}] (scripts/telemetry.py sets it): only what those need; a picture is drawn for looks alone */
function ruleTelemetry(renderer, scene, camera, things, at, t, sceneId) {
  const now = window.__rules.filter((r) => r.from - 1e-3 <= t && t <= r.to + 1e-3), names = {}, S = {}, pairs = {}, tick = Math.round(t * 30) % 3 === 0;
  const lens = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (now.some((r) => r.looks?.length)) for (const g of things.flatMap((x) => Object.values(x.glows || {}))) g.set(...g.k.at(t));   // film.js sets glows only when it draws
  for (const n of new Set(now.flatMap((r) => r.names))) {
    const [who, ...rest] = n.split('.'), part = rest.join('.'), a = things.find((q) => q.n === who); if (!a) continue;   // not in this scene
    let o = part ? a.M?.part?.(part) : objectOf(a); if (part && !o?.isObject3D) o = objectOf(a)?.getObjectByName(part);
    const of = !o?.isObject3D ? [] : part && o !== objectOf(a) ? ownOf(o) : allOf(o); let s = o?.isObject3D ? shapeOf(o, of) : null;
    if (part && !o) try { s = pointShape(at({ c: { at: n } }).clone()); o = objectOf(a); } catch { s = null; }   // a place on a person
    const watch = now.filter((r) => r.looks?.includes(n)), due = tick || watch.some((r) => Math.min(Math.abs(t - r.from), Math.abs(t - r.to)) < 0.02);
    const look = watch.length && due && o?.isObject3D && (!part || o !== objectOf(a)) ? lookOf(renderer, scene, camera, o, s?.box || new THREE.Box3().setFromCenterAndSize(o.getWorldPosition(new THREE.Vector3()), new THREE.Vector3()), of) : undefined;
    if (!s && (of.length || (watch.length && o?.isObject3D))) { names[n] = { visible: false, look }; continue; }   // faded out, or a spray: no surface to measure, but it may have a look
    if (!s) { names[n] = { missing: true }; continue; }
    S[n] = s; names[n] = { visible: shown(o), c: s.centre.toArray().map(fine), q: s.q.toArray().map(fine), half: s.half.toArray().map(fine), box: [s.box.min.toArray().map(fine), s.box.max.toArray().map(fine)], look, out: lens.intersectsBox(s.box) ? undefined : true };
  }
  const both = (key, f) => { for (const [a, b] of now.flatMap((r) => r[key] || [])) if (S[a] && S[b] && names[a].visible && names[b].visible) { const k = `${a}|${b}`; (pairs[k] ||= {})[key] ??= f(a, b); } };
  both('gaps', (a, b) => fine(gapOf(S[a], S[b])));
  if (tick || now.some((r) => r.to - r.from < 0.2)) {
    both('depth', (a, b) => fine(depthOf(S[a], S[b])));
    const L = lumens(things);
    // a gut's wall moves in its shader: its centre line is the truth
    both('inside', (a, b) => { const own = L.filter((l) => l.gut === b); if (own.length) return nearest(S[a].centre, own).distance <= 1.05 * nearest(S[a].centre, own).radius ? 1 : 0; return +enclosureOf(S[a], S[b]).toFixed(3); });
  }
  return { t: +t.toFixed(3), scene: sceneId, names, pairs };
}

/** every thing and every named part in it, for the check across cuts: where it is in the world and in its thing, its colour, and whether a pixel of it is on screen */
// shortcut: 60 named parts a thing and 250 in all, the first ones; a person is one whole
function shotTelemetry(renderer, scene, camera, things, t, sceneId) {
  const list = [], names = {}, inv = new THREE.Matrix4(), root = new THREE.Quaternion(), scale = new THREE.Vector3(), v = new THREE.Vector3();
  for (const a of things) {
    const o = objectOf(a); if (!o || a.kind === 'spray') continue; const parts = new Map();
    if (a.kind !== 'person') o.traverse((m) => { const p = m.name || m.userData.part; if (m !== o && p && !parts.has(p) && parts.size < 60 && allOf(m).length) parts.set(p, m); });
    const own = ownOf(o); if (!parts.size || own.length < allOf(o).length) list.push({ n: a.n, a, o, of: parts.size ? own : undefined });
    for (const [p, m] of parts) list.push({ n: `${a.n}.${p}`, a, o: m, of: ownOf(m), part: true });
  }
  list.length = Math.min(list.length, 250);
  const cover = coverage(renderer, scene, camera, list.map((e) => (e.part ? { n: e.n, kind: 'thing', obj: e.o, c: {} } : e.a)));
  list.forEach(({ n, a, o, of, part }, i) => {
    const s = shapeOf(o, of), top = objectOf(a), x = (names[n] = { visible: !!s && shown(o), seen: cover[i] >= 0.02 }); if (a.kind === 'person') x.person = true;
    const T = Object.entries(a.tr || {}).filter(([k]) => /^tint/.test(k)).flatMap(([, k]) => { const q = k.at(t); return Array.isArray(q) && q.length > 3 ? q.slice(0, 3).map((c) => round(1 + (c - 1) * q[3])) : []; }); if (T.length) x.tint = T;
    if (!s) return;
    top.matrixWorld.decompose(v, root, scale); const r = s.centre.clone().applyMatrix4(inv.copy(top.matrixWorld).invert());
    Object.assign(x, { c: s.centre.toArray().map(fine), q: s.q.toArray().map(fine), half: s.half.toArray().map(fine), scale: fine(scale.x) }, part && { rel: r.toArray().map(fine), relq: root.invert().multiply(s.q).toArray().map(fine) });
  });
  return { t: +t.toFixed(3), scene: sceneId, names, cam: new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements.map(fine) };
}

/** call after the scene is posed and the camera placed for time t */
export function frameTelemetry(renderer, scene, camera, things, at, t, sceneId) {
  scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  if (window.__shots) return shotTelemetry(renderer, scene, camera, things, t, sceneId);
  if (window.__rules) return ruleTelemetry(renderer, scene, camera, things, at, t, sceneId);
  const L = lumens(things), cover = coverage(renderer, scene, camera, things);
  const list = things.map((a, i) => {
    const o = objectOf(a), visible = !!o && shown(o), box = new THREE.Box3(); if (o) box.setFromObject(o);
    let c = cover[i];
    if (a.kind === 'spray') { const p = at(a).project(camera); c = visible && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1 ? 0.1 : 0; }   // shortcut: sprays move in their shader; "source in frame" stands for coverage
    const ownsLumen = L.some((l) => l.gut === a.n), mid = box.isEmpty() ? null : box.getCenter(new THREE.Vector3());
    return { name: a.n, is: a.c.is, aabb: mid && [box.min.toArray().map(round), box.max.toArray().map(round)], coverage: +c.toFixed(3), visible, lumen: mid && !ownsLumen ? nearest(mid, L) : null, ownsLumen, cutaway: !!(a.c.cut || a.c.window), probe: (a.M?.group.userData.probe || o?.userData.probe)?.() };
  });
  return { t: +t.toFixed(3), scene: sceneId, cutaway: list.some((q) => q.cutaway && q.coverage > 0), things: list };
}
