// The film runner: turns film.json (who, where, what happens on which word) into shots. Nobody writes three.js to make a video.
// Everything is a pure function of film time, so any frame can be rendered on its own. Format: references/film-file.md
import * as THREE from 'three';
import { A } from './assets.js';
import { T, L, Le, Wd } from './timing.js';
import { ctx } from './lib.js';
import { studioVoid } from './sets.js';
import { SHADOW } from './engine.js';
import { person, POSES, mixPose, REGIONS, ORGANS } from './person.js';
import { fibre, FIBRES } from './fibre.js';
import { spray, SPRAYS } from './spray.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const io = (k) => { k = clamp(k); return k * k * k * (k * (k * 6 - 15) + 10); };
export const COLORS = { danger: '#E8252B', blood: '#C81E2E', cold: '#3E63C9', answer: '#FFC928', nerve: '#F6C945', air: '#37C98B', pressure: '#35D6E8', numb: '#74808C', dead: '#515C66', alive: '#FF9D7A', white: '#FFFFFF', black: '#15181D' };
const colour = (c) => new THREE.Color(COLORS[c] || c);
const SIZES = { detail: 0.2, close: 0.42, medium: 0.9, wide: 1.95, huge: 4.5 };                       // metres of world the frame is tall
const FROM = { front: [0, 6], 'front-left': [38, 8], 'front-right': [-38, 8], left: [82, 6], right: [-82, 6], back: [180, 10], 'back-left': [140, 10], 'back-right': [-140, 10], above: [20, 55], below: [10, -28] };
const HEADS = ['brain', 'skull', 'nerves', 'tongue', 'softpalate', 'carotid', 'circle', 'aca', 'mca', 'basilar'], LIMBS = ['femur', 'shank', 'foot', 'humerus', 'forearm', 'shoulder'].flatMap((k) => [k + 'L', k + 'R']);

const scenesOf = (F) => F.scenes, castOf = (F) => scenesOf(F).flatMap((s, i) => Object.entries(s.cast || {}).map(([n, c]) => ({ id: `${i}:${n}`, n, c, s })));
export function filmPreload(F) {
  const P = { models: {}, obj: {}, hdri: { studio: 'assets/hdri/studio_small_09_2k.hdr' }, tex: {} };
  for (const { id, c } of castOf(F)) {
    if (c.is === 'person') { P.models[id] = `assets/cast/${c.model}.glb`; for (const k of [...HEADS, ...LIMBS, 'pelvis', 'spine', 'ribcage']) P.obj[k] = `assets/anatomy/${k}.obj`; }
    if (c.is === 'organ') for (const k of ORGANS[c.part] || []) P.obj[k] = `assets/anatomy/${k}.obj`;
    if (c.is === 'prop') P.models[id] = `assets/props/${c.model}/model.gltf`;
  }
  for (const s of scenesOf(F)) {
    if (s.world?.sky) P.hdri[s.world.sky] = `assets/hdri/${s.world.sky}.hdr`;
    for (const k of ['floor', 'wall']) if (s.world?.[k] && !/^#/.test(s.world[k])) for (const m of ['color', 'normal', 'rough']) P.tex[s.world[k] + '.' + m] = `assets/textures/${s.world[k]}/${m}.jpg`;
  }
  return P;
}

// ── worlds: each returns { scene, key } ──
function surface(name, rep) {
  if (/^#/.test(name)) return new THREE.MeshStandardMaterial({ color: name, roughness: 0.85 });
  const t = (k, srgb) => { const x = A.tex[`${name}.${k}`]; if (!x) return null; const y = x.clone(); y.wrapS = y.wrapT = THREE.RepeatWrapping; y.repeat.set(rep, rep); y.anisotropy = 8; if (srgb) y.colorSpace = THREE.SRGBColorSpace; y.needsUpdate = true; return y; };
  return new THREE.MeshStandardMaterial({ map: t('color', true), normalMap: t('normal'), roughnessMap: t('rough') });
}
function stageLights(sc, { key = '#FFE9D0', keyI = 3, rim = '#CFE8FF', rimI = 2.6 } = {}) {
  const k = new THREE.DirectionalLight(key, keyI); k.position.set(-2.4, 2.9, 1.9); k.castShadow = true; const r = new THREE.DirectionalLight(rim, rimI); r.position.set(2.2, 2.4, -2.2); sc.add(k, k.target, r); return k;
}
const WORLDS = {
  /** plain bright studio: one colour behind, a soft shadow on the ground. The default */
  studio(w) {
    const S = studioVoid(A.env.studio, w.color || '#62C6F2'), f = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.32 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; f.userData.noAO = true; S.scene.add(f); S.key.intensity = 4.2; S.key.color.set('#FFF4E8'); S.rim.intensity = 1.5; S.scene.environmentIntensity = 0.62;
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'), g = x.createRadialGradient(128, 200, 0, 128, 220, 400), base = new THREE.Color(w.color || '#62C6F2'); [[0, 0.1], [0.55, -0.02], [1, -0.15]].forEach(([k, l]) => g.addColorStop(k, '#' + base.clone().offsetHSL(0, 0, l).getHexString())); x.fillStyle = g; x.fillRect(0, 0, 256, 512);
    S.scene.background = new THREE.CanvasTexture(c); S.scene.background.colorSpace = THREE.SRGBColorSpace; S.ao = 0; return S;
  },
  /** floor and back wall with real textures (or "#hex") */
  room(w) {
    const sc = new THREE.Scene(); sc.environment = A.env.studio; sc.environmentIntensity = 0.45; sc.background = new THREE.Color(w.color || '#cfd8dc');
    const plane = (m, W, H) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m); p.receiveShadow = true; sc.add(p); return p; };
    plane(surface(w.floor || '#9a7b5f', 6), 12, 12).rotation.x = -Math.PI / 2; const d = w.depth || 2.2, wall = surface(w.wall || '#dfe6e8', 3);
    plane(wall, 12, 6).position.set(0, 3, -d); const s = plane(wall, 12, 6); s.rotation.y = -Math.PI / 2; s.position.set(w.width || 3.4, 3, 0); return { scene: sc, key: stageLights(sc) };
  },
  /** outdoors or anywhere: a photographed place all around (fetch_assets.py sky) with a matching ground shadow */
  place(w) {
    const sc = new THREE.Scene(); sc.environment = A.env[w.sky]; sc.background = A.hdr[w.sky]; sc.backgroundBlurriness = w.blur ?? 0.12; sc.environmentIntensity = 0.9; const r = (w.turn || 0) * Math.PI / 180; sc.backgroundRotation.y = r; sc.environmentRotation.y = r;
    const g = new THREE.Mesh(new THREE.CircleGeometry(14, 64), w.floor ? surface(w.floor, 10) : new THREE.ShadowMaterial({ opacity: 0.45 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; g.userData.noAO = !w.floor; sc.add(g); return { scene: sc, key: stageLights(sc, { keyI: 2.4, rimI: 1.4 }) };
  },
  /** inside the body: warm wet fog */
  micro(w) {
    const sc = new THREE.Scene(), c = new THREE.Color(w.color || '#7a1f2b'); sc.environment = A.env.studio; sc.environmentIntensity = 0.35; sc.background = c; sc.fog = new THREE.FogExp2(c, w.fog ?? 0.9); return { scene: sc, key: stageLights(sc, { key: '#FFD9C8', rim: '#FF9A8A' }) };
  },
  /** stars and black */
  space() {
    const sc = new THREE.Scene(); sc.background = new THREE.Color('#05070d'); sc.environment = A.env.studio; sc.environmentIntensity = 0.12; const p = new Float32Array(6000); let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2000; i++) { const v = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(60); p.set([v.x, v.y, v.z], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); sc.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.12, color: '#dfe8ff' }))); return { scene: sc, key: stageLights(sc, { keyI: 4 }) };
  },
};
export const WORLD_NAMES = Object.keys(WORLDS);

// ── tracks: a value that eases to each new key in turn ──
const lerpN = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
class Track {
  constructor(v) { this.v0 = v; this.k = []; }
  key(t, dur, v) { this.k.push({ t, dur: Math.max(dur, 1e-3), v }); this.k.sort((a, b) => a.t - b.t); }
  at(t, mix = lerpN, get = (x) => x) { let c = get(this.v0); for (const k of this.k) { if (t <= k.t) break; c = mix(c, get(k.v), io((t - k.t) / k.dur)); } return c; }
  /** the names in play at time t: from → to and how far */
  names(t) { let a = this.v0, b = this.v0, k = 1; for (const q of this.k) { if (t <= q.t) break; a = b; b = q.v; k = io((t - q.t) / q.dur); } return { a, b, k }; }
}
const SHAPES = {
  ball: () => new THREE.SphereGeometry(0.5, 48, 32), box: () => new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), cylinder: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 48), ring: () => new THREE.TorusGeometry(0.45, 0.06, 24, 64), cone: () => new THREE.ConeGeometry(0.5, 1, 48),
  // a sharpened pencil, tip at the origin, to show how small something is
  pencil: () => { const g = new THREE.LatheGeometry([[0, 0], [0.012, 0.03], [0.045, 0.16], [0.045, 1.2], [0, 1.2]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, q = new THREE.Color(y < 0.03 ? '#22252B' : y < 0.13 ? '#E9C48F' : '#F4B41A'); for (let j = 0; j < 3; j++) c.set([q.r, q.g, q.b], (i + j) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; },
  arrow: () => { const s = new THREE.Shape(); [[-0.12, 0.5], [0.12, 0.5], [0.12, -0.05], [0.32, -0.05], [0, -0.5], [-0.32, -0.05], [-0.12, -0.05]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }); g.translate(0, 0.5, -0.06); return g; },   // tip at the origin, points down
};

// ── verbs: what `do` can say, per kind of thing. Each gets (actor, event, time, seconds) and sets keys ──
const partsOf = (p) => (p === 'body' || !p ? REGIONS : p === 'legs' ? ['legL', 'legR', 'footL', 'footR'] : p === 'bust' ? ['head', 'torso'] : p === 'legR' ? ['legR'] : p === 'legL' ? ['legL'] : REGIONS.includes(p) ? [p] : null);
export const VERBS = {
  person: {
    pose: [0.9, (a, e, t, d) => a.tr.pose.key(t, d, e.to)], face: [0.4, (a, e, t, d) => a.tr.face.key(t, d, e.to)], move: [2, (a, e, t, d) => a.tr.pos.key(t, d, e.to)], turn: [0.8, (a, e, t, d) => a.tr.turn.key(t, d, e.to)],
    look: [0.5, (a, e, t, d) => a.tr.look.key(t, d, e.to || null)],
    // a hand goes to a place and stays on it while everything moves; letgo hands it back to the pose
    touch: [0.45, (a, e, t, d) => { a.press = e.how === 'press'; a.tr['touch' + (e.hand || 'R')].key(t, d, e.to); }], letgo: [0.4, (a, e, t, d) => a.tr['touch' + (e.hand || 'R')].key(t, d, null)],
    // skin pushed out around a place: part "neckfront", "cheekL"... amount and size in metres. amount 0 takes it back
    swell: [0.8, (a, e, t, d) => { const p = e.part || 'neckfront'; if (!a.sw[p]) { if (Object.keys(a.sw).length > 3) throw new Error('one person can swell in four places at most'); a.sw[p] = { k: new Track(0), size: e.size ?? 0.05 }; } a.sw[p].k.key(t, d, e.amount ?? 0.014); }],
    colour: [0.6, (a, e, t, d) => partsOf(e.part).forEach((p) => { const c = colour(e.to); a.tr['tint.' + p].key(t, d, [c.r, c.g, c.b, e.amount ?? 0.85, e.glow ?? 0]); })],
    clear: [0.6, (a, e, t, d) => partsOf(e.part).forEach((p) => a.tr['tint.' + p].key(t, d, [1, 1, 1, 0, 0]))],
    // open "legR" / "legs" / "armL" / "torso" / "head": only that part turns to glass. "body": all of it. Any other place ("chest", "kneesideR"): a round window
    open: [0.9, (a, e, t, d) => { const only = /^(leg|arm|torso|head|bust)/.test(e.part || '') ? partsOf(e.part) : null, at = { legs: 'kneeR', legR: 'kneeR', legL: 'kneeL', armR: 'elbowR', armL: 'elbowL', torso: 'spine', bust: 'windpipelow' }[e.part] || e.part || 'body';
      a.tr.bones.key(t, 0.001, e.bones === false ? 0 : 1); a.tr.mask.key(t, a.tr.open.at(t) < 0.01 ? 0.001 : d, REGIONS.map((r) => (!only || only.includes(r) ? 1 : 0))); a.tr.openAt.key(t, 0.001, at); a.tr.open.key(t, d, e.size ?? (only || at === 'body' ? 2.4 : 0.3)); }], close: [0.7, (a, e, t, d) => a.tr.open.key(t, d, 0)],
    pins: [0.5, (a, e, t, d) => { a.pinPart = e.part || 'footR'; a.tr.pins.key(t, d, e.amount ?? 1); }], calm: [0.8, (a, e, t, d) => a.tr.pins.key(t, d, 0)],
  },
  fibre: {
    flow: [0.5, (a, e, t, d) => { a.tr.flow.key(t, d, e.amount ?? 1); a.tr.rate.key(t, d, e.speed ?? 1.4); }], stop: [0.3, (a, e, t, d) => a.tr.flow.key(t, d, 0)],
    squeeze: [0.5, (a, e, t, d) => { if (e.at) a.sq = e.at; a.tr.squeeze.key(t, d, e.amount ?? 1); }], release: [0.4, (a, e, t, d) => a.tr.squeeze.key(t, d, 0)],
    storm: [0.4, (a, e, t, d) => a.tr.wild.key(t, d, e.amount ?? 1)], calm: [0.8, (a, e, t, d) => a.tr.wild.key(t, d, 0)],
    show: [0.6, (a, e, t, d) => a.tr.show.key(t, d, 1)], hide: [0.5, (a, e, t, d) => a.tr.show.key(t, d, 0)], grow: [0.6, (a, e, t, d) => a.tr.size.key(t, d, e.to ?? 1.6)],
    bulge: [0.8, (a, e, t, d) => { if (e.at) a.sq = e.at; a.tr.bulge.key(t, d, e.amount ?? 1); }], tear: [0.18, (a, e, t, d) => { if (e.at) a.sq = e.at; if (e.side) a.side = e.side; a.tr.tear.key(t, d, e.size ?? 0.004); }], heal: [1, (a, e, t, d) => { a.tr.tear.key(t, d, 0); a.tr.bulge.key(t, d, 0); }],
    colour: [0.6, (a, e, t, d) => { const c = colour(e.to); a.tr.tint.key(t, d, [c.r, c.g, c.b, e.amount ?? 0.85]); }],
  },
  spray: {
    burst: [0.25, (a, e, t, d) => { a.tr.rate.key(t, 0.02, e.amount ?? 1); a.tr.rate.key(t + d, 0.06, 0); }], stream: [0.2, (a, e, t, d) => a.tr.rate.key(t, d, e.amount ?? 0.6)], stop: [0.2, (a, e, t, d) => a.tr.rate.key(t, d, 0)],
    colour: [0.4, (a, e, t, d) => { const c = colour(e.to); a.tr.tint.key(t, d, [c.r, c.g, c.b, 1]); }],
  },
  organ: {
    show: [0.5, (a, e, t, d) => a.tr.show.key(t, d, 1)], hide: [0.4, (a, e, t, d) => a.tr.show.key(t, d, 0)], grow: [0.6, (a, e, t, d) => a.tr.size.key(t, d, e.to ?? 1.2)], pulse: [0.3, (a, e, t, d) => { a.tr.beat.key(t, d, e.amount ?? 1); a.rate = e.speed ?? 1.2; }], calm: [0.5, (a, e, t, d) => a.tr.beat.key(t, d, 0)],
    colour: [0.6, (a, e, t, d) => { const c = colour(e.to); a.tr.tint.key(t, d, [c.r, c.g, c.b, e.amount ?? 0.7, e.glow ?? 0]); }], clear: [0.6, (a, e, t, d) => a.tr.tint.key(t, d, [1, 1, 1, 0, 0])],
  },
  thing: {
    move: [1, (a, e, t, d) => a.tr.pos.key(t, d, e.to)], turn: [0.8, (a, e, t, d) => a.tr.turn.key(t, d, e.to)], tilt: [0.8, (a, e, t, d) => a.tr.tilt.key(t, d, e.to)], show: [0.45, (a, e, t, d) => a.tr.show.key(t, d, 1)], hide: [0.35, (a, e, t, d) => a.tr.show.key(t, d, 0)],
    grow: [0.6, (a, e, t, d) => a.tr.size.key(t, d, e.to ?? 1.5)], colour: [0.6, (a, e, t, d) => { const c = colour(e.to); a.tr.tint.key(t, d, [c.r, c.g, c.b, e.amount ?? 0.85, e.glow ?? 0]); }],
    spin: [0.5, (a, e, t, d) => a.tr.spin.key(t, d, e.speed ?? 0.5)], shake: [0.2, (a, e, t, d) => { a.tr.shake.key(t, 0.1, e.amount ?? 1); a.tr.shake.key(t + (e.for ?? 0.6), 0.2, 0); }],
  },
};
const kindOf = (c) => (c.is === 'person' ? 'person' : FIBRES[c.is] ? 'fibre' : SPRAYS[c.is] ? 'spray' : c.is === 'organ' ? 'organ' : 'thing');
/** sound each verb makes unless the event says "sfx": false (or names its own) */
const VERB_SFX = { 'person.open': 'whoosh-slow-soft', 'person.close': 'reverse-whoosh-short-soft', 'person.pose': ['foley-fabric-slide', 0.35], 'person.touch': ['foley-fabric-touch', 0.5], 'person.swell': 'transform-inflate', 'person.pins': ['digital-static', 0.22], 'fibre.squeeze': 'impact-deep-soft', 'fibre.storm': ['digital-interference', 0.22], 'fibre.bulge': ['transform-stretch', 0.55], 'fibre.tear': ['impact-heavy-firm', 0.9], 'fibre.heal': ['shimmer-medium-soft', 0.4], 'fibre.release': ['move-spring', 0.4], 'spray.burst': ['whoosh-fast-hard', 0.7], 'thing.show': ['pop-small-in', 0.4], 'thing.move': ['swish-soft', 0.4], 'organ.show': ['pop-medium-in', 0.35] };

export function buildFilm(E, F) {
  const shots = [], cues = [], report = []; let line = 0;
  const cam = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.02, 200);
  scenesOf(F).forEach((S, si) => {
    const W = WORLDS[S.world?.is || 'studio'](S.world || {}), sc = W.scene, cast = {}, first = line, at0 = si === 0 ? 0 : L(line) - 0.06;
    W.key.shadow.mapSize.set(SHADOW, SHADOW); W.key.shadow.radius = 9; W.key.shadow.bias = -0.0003; W.key.shadow.normalBias = 0.01;

    for (const [n, c] of Object.entries(S.cast || {})) {
      const kind = kindOf(c), a = (cast[n] = { n, c, kind, tr: {} }), tr = (k, v) => (a.tr[k] = new Track(v)), p3 = (p) => (p && p.length === 2 ? [p[0], 0, p[1]] : p || [0, 0, 0]);
      if (kind === 'person') {
        a.P = person(A.models[`${si}:${n}`], A, { hair: c.hairColor, organs: Object.values(S.cast).filter((o) => o.is === 'organ' && o.of === n).map((o) => o.part) }); a.obj = a.P.group; sc.add(a.obj); a.sw = {}; tr('touchR', c.touch || null); tr('touchL', null); tr('bones', 1);
        tr('pose', c.pose || 'stand'); tr('face', c.face || 'neutral'); tr('look', c.look || null); tr('open', 0); tr('openAt', 'body'); tr('mask', REGIONS.map(() => 1)); tr('pins', 0); REGIONS.forEach((r) => tr('tint.' + r, [1, 1, 1, 0, 0]));
        const NP = 80, needle = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0011, 0.00012, 0.05, 10).translate(0, 0.025, 0), new THREE.MeshStandardMaterial({ color: '#e8edf2', metalness: 0.95, roughness: 0.18 }), NP), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0032, 16, 12).translate(0, 0.05, 0), new THREE.MeshPhysicalMaterial({ color: '#F0392B', roughness: 0.25, clearcoat: 1 }), NP);
        needle.frustumCulled = heads.frustumCulled = false; needle.castShadow = true; a.pins = [needle, heads]; sc.add(needle, heads); a.NP = NP;
      } else if (kind === 'fibre') { a.F = fibre(c.is, { radius: c.radius, color: c.color }); sc.add(a.F.mesh); a.win = cast[c.of].P.U; a.F.window(c.outside ? null : a.win); a.sq = c.squeezeAt || c.path[0]; tr('flow', c.flow ?? 1); tr('rate', 1.4); tr('squeeze', 0); tr('wild', 0); tr('show', c.hidden ? 0 : 1); tr('size', 1); tr('bulge', 0); tr('tear', 0); tr('tint', [1, 1, 1, 0]); a.side = c.side || [-0.6, 0.1, 0.8]; a.extra = (c.branches || []).map(() => { const f = fibre(c.is, { radius: (c.radius || FIBRES[c.is].radius) * 0.55, color: c.color }); f.window(c.outside ? null : a.win); sc.add(f.mesh); return f; }); }
      else if (kind === 'spray') { a.S = spray(c.is, { color: c.color && '#' + colour(c.color).getHexString(), speed: c.speed, spread: c.spread, size: c.size, life: c.life, gravity: c.gravity, n: c.count }); sc.add(a.S.mesh); tr('rate', c.on ? 0.6 : 0); const q = new THREE.Color(a.S.D.color); tr('tint', [q.r, q.g, q.b, 1]); }
      else if (kind === 'organ') { a.O = cast[c.of].P.organ[c.part]; tr('show', c.hidden ? 0 : 1); tr('size', 1); tr('beat', 0); tr('tint', [1, 1, 1, 0, 0]); a.rate = 1.2; }
      else {
        a.obj = new THREE.Group(); a.spinner = new THREE.Group(); a.obj.add(a.spinner); sc.add(a.obj); a.mats = [];
        if (c.is === 'prop') { const m = A.models[`${si}:${n}`].scene; m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m), z = b.getSize(V()); if (c.height) m.scale.multiplyScalar(c.height / z.y); m.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(m), q = b2.getCenter(V()); m.position.sub(V(q.x, b2.min.y, q.z)); a.spinner.add(m); m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = o.material.clone(); a.mats.push(o.material); } }); a.mid = b2.getSize(V()).y / 2; }
        else if (SHAPES[c.is]) { const m = new THREE.Mesh(SHAPES[c.is](), new THREE.MeshPhysicalMaterial({ color: colour(c.color || 'white'), roughness: 0.35, clearcoat: 0.6, vertexColors: c.is === 'pencil' })); m.castShadow = m.receiveShadow = true; m.scale.set(...(Array.isArray(c.size) ? c.size : [c.size || 0.3, c.size || 0.3, c.size || 0.3])); a.spinner.add(m); a.mats.push(m.material); a.mid = 0; }
        else throw new Error(`"${n}" is "${c.is}": use person, prop, organ, ${Object.keys(FIBRES)}, ${Object.keys(SPRAYS)}, ${Object.keys(SHAPES)}`);
        for (const m of a.mats) m.userData = { c: m.color.clone(), e: m.emissive.clone() };
        tr('show', c.hidden ? 0 : 1); tr('size', 1); tr('tilt', c.tilt || 0); tr('tint', [1, 1, 1, 0, 0]); tr('spin', 0); tr('shake', 0);
      }
      if (kind === 'person' || kind === 'thing') { tr('pos', p3(c.at)); tr('turn', c.turn || 0); }
    }

    // where a name points: "man.footR", "chair", "nerve.kneesideR" or [x, y, z]
    const find = (q) => { if (Array.isArray(q)) return () => V(...q); const [n, p] = String(q).split('.'), a = cast[n]; if (!a) throw new Error(`nobody called "${n}" in scene ${si + 1}: ${Object.keys(cast)}`);
      if (a.kind === 'person') { const k = p || 'body'; if (!a.P.has(k)) a.P.at(k); return () => a.P.at(k); } if (a.kind === 'fibre') return () => cast[a.c.of].P.at(p || a.c.path[a.c.path.length >> 1]);
      if (a.kind === 'organ') return () => cast[a.c.of].P.at('organ:' + a.c.part); if (a.kind === 'spray') return find(a.c.at);
      return () => V(0, a.mid || 0, 0).applyMatrix4(a.obj.matrixWorld); };
    const camKeys = [], hits = [], tags = [];
    S.beats.forEach((b, bi) => {
      const li = b.say ? line++ : null, start = li == null ? (T.lines[line - 1]?.end ?? 0) : L(li), id = `scene ${si + 1} beat ${bi + 1}`;
      const when = (e) => { let t = start; if (typeof e.on === 'number') t += e.on; else if (e.on) { if (li == null) throw new Error(`${id}: "on" needs "say"`); t = Wd(e.on, li) - 0.05; } return Math.max(0, t + (e.delay || 0)); };
      const cams = b.cam ? [].concat(b.cam) : [];
      cams.forEach((c, i) => { const o = camKeys[camKeys.length - 1] || {}, look = c.look ?? o.look, from = c.from ?? o.from ?? 'front-left', ft = Array.isArray(from) ? from : FROM[from]; if (!ft) throw new Error(`${id}: camera from "${from}"? Use ${Object.keys(FROM)} or [degrees round, degrees up]`);
        const size = c.size ?? o.size ?? 'medium', h = typeof size === 'number' ? size : SIZES[size]; if (!h) throw new Error(`${id}: camera size "${size}"? Use ${Object.keys(SIZES)}`);
        const t = when(c) - (c.cut ? 0 : c.on ? 0.35 : 0.25);   // a cut lands with the actions of its own moment, never before them
         camKeys.push({ look, from, size, fn: find(look), az: ft[0], el: ft[1], h, t: bi === 0 && i === 0 ? -99 : Math.max(0, t), dur: c.cut ? 0.001 : c.over ?? 1.3, cut: !!c.cut, id }); if (c.cut || (i + bi > 0 && Math.abs(Math.log(h / (o.h || h))) > 0.9)) { const ct = Math.max(0, t); if (!cues.some((q) => Math.abs(q.t - ct) < 0.12)) cues.push({ t: ct, type: 'whoosh-medium-soft', gain: 0.3 }); } });
      for (const e of b.do || []) {
        const [n, p] = String(e.who).split('.'), a = cast[n]; if (!a) throw new Error(`${id}: nobody called "${n}". Cast: ${Object.keys(cast)}`);
        const v = VERBS[a.kind][e.act]; if (!v) throw new Error(`${id}: ${n} can't "${e.act}". ${a.kind} can: ${Object.keys(VERBS[a.kind])}`);
        const t = when(e), ev = { ...e, part: e.part || p }; if (e.act === 'move') ev.to = ev.to.length === 2 ? [ev.to[0], 0, ev.to[1]] : ev.to; if (e.act === 'pose' && !POSES[e.to]) throw new Error(`${id}: pose "${e.to}"? Use ${Object.keys(POSES)}`);
        if (e.act === 'colour' && a.kind === 'person' && !partsOf(ev.part)) throw new Error(`${id}: part "${ev.part}" can't take a colour. Use ${REGIONS}, legs, body`);
        v[1](a, ev, t, e.over ?? v[0]); const au = [].concat(VERB_SFX[a.kind + '.' + e.act] || []), s = e.sfx === false || e.over === 0 ? null : typeof e.sfx === 'string' ? e.sfx : au[0]; if (s && (typeof e.sfx === 'string' || !cues.some((c) => Math.abs(c.t - t) < 0.12))) cues.push({ t, type: s, gain: e.gain ?? (typeof e.sfx === 'string' ? 0.5 : au[1] ?? 0.5) });
      }
      for (const s of b.sfx || []) cues.push({ t: when(s), type: s.play, gain: s.gain ?? 0.5, ...(s.dur ? { dur: s.dur } : {}) });
      if (b.hit) { const q = typeof b.hit === 'string' ? { on: b.hit } : b.hit, t = when(q); hits.push({ t, k: q.amount ?? 1 }); if (q.play !== false) cues.push({ t, type: q.play || 'cinematic-slam-big', gain: q.gain ?? 0.8 }); }   // the camera jolts and a heavy sound lands
      if (b.tag) { const q = typeof b.tag === 'string' ? { text: b.tag } : b.tag, t = when(q); tags.push({ t, e: t + (q.for ?? 2.6), text: q.text }); }   // a small note at the top: the source, a size, a date
      if (b.quiet) cues.push({ t: when(b.quiet === true ? {} : b.quiet), type: 'drop', dur: b.quiet.for ?? 1.2 });
    });
    if (!camKeys.length) throw new Error(`scene ${si + 1} has no camera: the first beat needs "cam"`);
    for (const a of Object.values(cast)) {
      if (a.kind === 'fibre') { a.c.path.forEach((p) => find(`${a.c.of}.${p}`)); a.ph = [0]; for (let i = 1; i < (T.dur + 2) * 30; i++) a.ph.push(a.ph[i - 1] + a.tr.rate.at(i / 30) / 30); }
      if (a.kind === 'person') { a.dist = [0]; for (let i = 1; i < (T.dur + 2) * 30; i++) { const p = a.tr.pos.at(i / 30), q = a.tr.pos.at((i - 1) / 30); a.dist.push(a.dist[i - 1] + Math.hypot(p[0] - q[0], p[2] - q[2])); } }
    }
    const sample = (arr, t) => { const f = clamp(t, 0, T.dur + 1.9) * 30, i = Math.floor(f); return arr[i] + ((arr[i + 1] ?? arr[i]) - arr[i]) * (f - i); };

    const pose = (t) => {
      for (const a of Object.values(cast)) if (a.kind === 'person' || a.kind === 'thing') {
        const p = a.tr.pos.at(t), tn = a.tr.turn.at(t) * Math.PI / 180; a.obj.position.set(...p); a.obj.rotation.set(0, tn, 0);
        if (a.kind === 'thing') { const k = a.tr.show.at(t) * a.tr.size.at(t), sh = a.tr.shake.at(t); a.obj.visible = k > 0.005; a.obj.scale.setScalar(Math.max(k, 1e-3)); a.obj.rotation.z = a.tr.tilt.at(t) * Math.PI / 180 + 0.03 * sh * Math.sin(t * 55); a.obj.position.x += 0.004 * sh * Math.sin(t * 71); a.spinner.rotation.y = a.tr.spin.k.length ? t * a.tr.spin.at(t) * Math.PI * 2 : 0;
          const q = a.tr.tint.at(t); for (const m of a.mats) { m.color.copy(m.userData.c).lerp(new THREE.Color(q[0], q[1], q[2]), q[3]); m.emissive.copy(m.userData.e).add(new THREE.Color(q[0] * q[4], q[1] * q[4], q[2] * q[4])); } }
        a.obj.updateMatrixWorld(true);
      }
      for (const a of Object.values(cast)) if (a.kind === 'person') {
        const d = sample(a.dist, t), get = (n) => (typeof POSES[n] === 'function' ? POSES[n](d) : POSES[n]), P = a.tr.pose.at(t, mixPose, get), f = a.tr.face.names(t);
        a.obj.rotation.x = P.tilt; const lk = a.tr.look.names(t), lookTo = (q) => { if (!q) return [0, 0]; const h = a.P.at('head'), v = a.obj.worldToLocal(find(q)()).sub(a.obj.worldToLocal(h)); return [clamp(Math.atan2(v.x, v.z), -1.1, 1.1), clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.5, 0.75)]; };
        a.P.pose(P, f.a === f.b ? f.b : { [f.a]: 1 - f.k + 1e-4, [f.b]: f.k + 1e-4 }, t, lerpN(lookTo(lk.a), lookTo(lk.b), lk.k), ['R', 'L'].map((hand) => { const q = a.tr['touch' + hand].names(t), to = q.b || q.a; return to && { hand, press: a.press, at: find(to), k: (q.a ? 1 - q.k : 0) + (q.b ? q.k : 0) }; }).filter(Boolean));
        Object.entries(a.sw).forEach(([p, w], i) => a.P.swell(i, a.P.at(p), w.size, w.k.at(t)));
        for (const r of REGIONS) { const q = a.tr['tint.' + r].at(t); a.P.tint(r, { r: q[0], g: q[1], b: q[2] }, q[3], q[4]); }
        a.P.open(a.P.at(a.tr.openAt.names(t).b), a.tr.open.at(t), a.tr.mask.at(t), a.tr.bones.at(t));
        const k = a.tr.pins.at(t); a.pins.forEach((m) => (m.visible = k > 0.01)); if (k > 0.01) { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), pts = a.P.skin(a.pinPart, a.NP, 3); a.pins.forEach((m) => { m.count = Math.min(a.NP, pts.length); });
          pts.forEach((s, i) => { const h = Math.sin(i * 12.9898) * 43758.5453, r = h - Math.floor(h), ph = (t * (1.7 + r * 1.6) + r * 7) % 1, out = ph < 0.15 ? 0.03 * (1 - ph / 0.15) ** 2 : ph < 0.75 ? 0 : 0.03 * io((ph - 0.75) / 0.25), on = i / pts.length < k ? clamp((s.n.y + 0.25) * 6) : 0; q.setFromUnitVectors(V(0, 1, 0), s.n); M.compose(s.p.clone().addScaledVector(s.n, out - 0.008), q, V(on, on, on)); a.pins.forEach((m) => m.setMatrixAt(i, M)); }); a.pins.forEach((m) => (m.instanceMatrix.needsUpdate = true)); }
      }
      for (const a of Object.values(cast)) if (a.kind === 'organ') { const k = a.tr.show.at(t), bt = a.tr.beat.at(t), w = Math.sin(t * a.rate * Math.PI * 2), q = a.tr.tint.at(t), m = a.O.mat; a.O.g.visible = k > 0.01 && a_open(cast[a.c.of], t) && cast[a.c.of].tr.mask.at(t)[a.O.region] > 0.5; a.O.g.scale.copy(a.O.g.userData.s0).multiplyScalar(k * a.tr.size.at(t) * (1 + 0.06 * bt * w)); m.color.copy(m.userData.c0).lerp(new THREE.Color(q[0], q[1], q[2]), q[3]); m.emissive.copy(m.userData.e0).multiplyScalar(m.userData.i0).add(new THREE.Color(q[0], q[1], q[2]).multiplyScalar(q[4])); m.emissiveIntensity = 1; a.O.g.updateMatrixWorld(true); }
      for (const a of Object.values(cast)) if (a.kind === 'spray') { const o = find(a.c.at)(), of = cast[String(a.c.at).split('.')[0]], q = a.tr.tint.at(t), d = a.c.to ? find(a.c.to)().sub(o) : V(...(a.c.dir || [0, 0, 1])).applyQuaternion(of && of.obj ? of.obj.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion()); if (a.c.off) o.add(V(...a.c.off)); a.S.update(o, d.normalize(), (x) => (x < 0 ? 0 : a.tr.rate.at(x)), t, new THREE.Color(q[0], q[1], q[2])); }
      for (const a of Object.values(cast)) if (a.kind === 'thing' && a.c.stick) { a.obj.position.add(find(a.c.stick)()); a.obj.updateMatrixWorld(true); }   // rides on a place on someone; its own "at" is the distance from there
      for (const a of Object.values(cast)) if (a.kind === 'fibre') {
        const P = cast[a.c.of].P, pts = a.c.path.map((n) => P.at(n)), si2 = a.c.path.indexOf(a.sq), curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = curve.getLengths(400), tot = len[400], uAt = (i) => i / (pts.length - 1);
        const s = { back: a.tr.rate.at(t) < 0, phase: sample(a.ph, t), flow: a.tr.flow.at(t), dead: 1 - clamp(a.tr.flow.at(t)), wild: a.tr.wild.at(t), squeeze: a.tr.squeeze.at(t), at: uAt(Math.max(0, si2)), show: a.tr.show.at(t), size: a.tr.size.at(t), bulge: a.tr.bulge.at(t), tear: a.tr.tear.at(t), side: V(...a.side).normalize().applyQuaternion(cast[a.c.of].obj.getWorldQuaternion(new THREE.Quaternion())) }, tq = a.tr.tint.at(t); if (tq[3] > 0.01) s.color = '#' + new THREE.Color(a.F.D.color).lerp(new THREE.Color(tq[0], tq[1], tq[2]), tq[3]).getHexString(); a.F.update(pts, s, t);
        a.extra.forEach((f, i) => { const b = a.c.branches[i], root = P.at(a.c.path[a.c.path.length - 1]), prev = P.at(a.c.path[a.c.path.length - 2]), end = P.at(b); f.update([prev.clone().lerp(root, 0.9), root, root.clone().lerp(end, 0.5).add(V(0, 0.004, 0)), end], { ...s, squeeze: 0, tear: 0, phase: s.phase + i * 0.17 }, t); }); void tot;
      }
    };
    const a_open = (p, t) => p.tr.open.at(t) > 0.02;
    // holds never freeze: a slow push in, 2 % a second. Long jumps pull back on the way, so both ends are in the picture and nothing big flies past the lens
    const PUSH = 0.02;
    const aim = (t) => { let c = null; for (const k of camKeys) { if (c && t <= k.t) break; const p = k.fn(), x = c ? io((t - k.t) / k.dur) : 1, kh = k.h * Math.exp(-PUSH * clamp(t - Math.max(k.t, at0), 0, 6)); if (!c) { c = { p, az: k.az, el: k.el, h: kh }; continue; }
      const far = c.p.distanceTo(p), arch = k.cut ? 0 : Math.max(0, Math.log(Math.min(2.2, far * 1.5) / Math.max(c.h, kh))) * 4 * x * (1 - x); c = { p: c.p.clone().lerp(p, x), az: c.az + ((((k.az - c.az) % 360) + 540) % 360 - 180) * x, el: c.el + (k.el - c.el) * x, h: Math.exp(Math.log(c.h) + (Math.log(kh) - Math.log(c.h)) * x + arch) }; } return c; };
    const place = (t) => {
      const c = aim(t), az = (c.az + 3.2 * Math.sin(t * 0.42)) * Math.PI / 180, el = (c.el + 1.0 * Math.sin(t * 0.31 + 1)) * Math.PI / 180, h = c.h * (1 + 0.02 * Math.sin(t * 0.5)), dist = h / (2 * Math.tan(cam.fov * Math.PI / 360)), look = c.p.clone().add(V(0, -0.07 * h, 0));
      cam.position.set(look.x + dist * Math.sin(az) * Math.cos(el), Math.max(0.03, look.y + dist * Math.sin(el)), look.z + dist * Math.cos(az) * Math.cos(el)); cam.near = Math.min(0.05, dist * 0.1); cam.updateProjectionMatrix(); cam.lookAt(look); for (const q of hits) { const u = t - q.t; if (u > 0 && u < 0.45) { const f = q.k * 0.018 * Math.exp(-u * 9); cam.rotateX(f * Math.sin(u * 70)); cam.rotateY(f * Math.sin(u * 57 + 1)); cam.rotateZ(f * 0.6 * Math.sin(u * 63 + 2)); } } cam.updateMatrixWorld(true);
      const b = clamp(h * 0.8, 0.35, 3), K = W.key; K.target.position.copy(c.p); K.position.copy(c.p).add(V(-2.4, 2.9, 1.9).normalize().multiplyScalar(4)); Object.assign(K.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 0.5, far: 9 }); K.shadow.camera.updateProjectionMatrix(); K.target.updateMatrixWorld(true);
      return { ...c, h, dist };
    };
    shots.push({ id: `S${String(si + 1).padStart(2, '0')}`, at: at0, note: S.beats.map((b) => b.see).filter(Boolean).join(' / '), transition: si && S.enter ? { type: S.enter, dur: 0.4 } : undefined, draw(lt, d, t, blit) {
      pose(t); const c = place(t); E.render(sc, cam, { bloom: 0.28, bloomThreshold: 0.9, focus: c.dist, ao: W.ao ?? 0.85, aperture: S.sharp ? 0 : clamp(0.0006 / c.h, 0.0003, 0.0022), maxblur: 0.007, vignette: 0.18, grain: 0.012, warm: 0.02, aoRadius: clamp(c.h * 0.12, 0.02, 0.2), t }); blit(); for (const q of tags) if (t > q.t && t < q.e) { const k = io(Math.min((t - q.t) / 0.25, (q.e - t) / 0.25)); ctx.save(); ctx.globalAlpha = k; ctx.font = '700 40px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(q.text).width + 56; ctx.fillStyle = 'rgba(12,26,38,0.55)'; ctx.beginPath(); ctx.roundRect(540 - w / 2, 236 - 36 - 12 * (1 - k), w, 72, 36); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(q.text, 540, 238 - 12 * (1 - k)); ctx.restore(); } } });
    // for film_check: is the thing the camera looks at really in view, big enough and not hidden behind a prop?
    report.push((t) => { if (t < at0 || (si < F.scenes.length - 1 && t >= L(line0(F, si + 1)) - 0.06)) return null; pose(t); const c = place(t), p = c.p.clone().project(cam), hidden = []; const ray = new THREE.Raycaster(cam.position, c.p.clone().sub(cam.position).normalize(), 0.01, c.dist * 0.96);
      for (const a of Object.values(cast)) if (a.kind === 'thing' && a.obj.visible && !camKeys.some((k) => String(k.look).split('.')[0] === a.n && k.t <= t) && ray.intersectObject(a.obj, true).length) hidden.push(a.n); const k = [...camKeys].reverse().find((q) => q.t <= t) || camKeys[0]; const [who, part] = String(k.look).split('.'), body = cast[who], shut = /^(windpipe|windpipelow|throatback|nosein|mouthin|lungs|organ)/.test(part || '') && body?.P && body.P.U.uOpenR.value < 0.02; return { t, look: k.look, shut: !!shut, x: +p.x.toFixed(2), y: +p.y.toFixed(2), h: +c.h.toFixed(2), hidden, moving: t - k.t < k.dur, d: +c.dist.toFixed(3), cam: cam.position.toArray().map((v) => +v.toFixed(3)) }; });
  });
  window.__film = { report: (t) => report.map((f) => f(t)).find(Boolean) || null, list: () => ({ verbs: Object.fromEntries(Object.entries(VERBS).map(([k, v]) => [k, Object.keys(v)])), poses: Object.keys(POSES), worlds: WORLD_NAMES, colors: Object.keys(COLORS), sizes: Object.keys(SIZES), from: Object.keys(FROM) }) };
  void Le; return { shots, cues };
}
const line0 = (F, si) => F.scenes.slice(0, si).reduce((n, s) => n + s.beats.filter((b) => b.say).length, 0);
