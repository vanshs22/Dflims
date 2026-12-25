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

/** call after the scene is posed and the camera placed for time t */
export function frameTelemetry(renderer, scene, camera, things, at, t, sceneId) {
  scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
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
