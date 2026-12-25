// The film runner: turns film.json (who, where, what happens on which word) into shots. Nobody writes three.js to make a video.
// Everything is a pure function of film time, so any frame can be rendered on its own. Format: references/film-file.md
import { planet, lock, helmet, build, look as surfaceLook } from './objects.js';
import * as THREE from 'three';
import { A } from './assets.js';
import { T, L, Le, Wd } from './timing.js';
import { ctx } from './lib.js';
import { studioVoid } from './sets.js';
import { SHADOW } from './engine.js';
import { moveAt, drift, easeCubic } from './camera_rig.js';
import { relight, presetFor } from './lighting.js';
import { cutaway, glower } from './cutaway.js';
import { mech, pathflow } from './mech.js';
import { gut } from './gut.js';
import { leak } from './leak.js';
import { giTract } from './gi_tract.js';
import { frameTelemetry, ownBox } from './telemetry.js';
import { physical, translucent } from './quality.js';
import { person, POSES, mixPose, REGIONS, ORGANS } from './person.js';
import { fibre, FIBRES } from './fibre.js';
import { spray, SPRAYS, softDepth } from './spray.js';
import { atmosphere, basePost } from './atmosphere.js';
import { xrayTorso, xrayAll } from './xray_shader.js';
import { head, loadBody } from './swallow.js';
import { grasper, tray, theatre } from './tools.js';
import { LANDS, water, crowd } from './lands.js';
import { car, clinic, body as insideBody, skinBlock } from './worlds.js';

/** three.js objects of a film's own: things/<file>.js in its project folder. export default (c, kit) => ({ group, mats?, update?(fill, t, turned, flow, phase), part?(name) }). c = its entry in the cast, kit = { THREE, look, build } */
const OWN = {};
export async function loadThings(F) {
  const all = castOf(F).filter(({ c }) => c.is === 'ready' || c.is === 'stream'); if (all.length) { const R = await (await fetch(new URL('./ready.json', import.meta.url))).json(); for (const { c } of all) { if (!R[c.model]) throw new Error(`ready object "${c.model}"? Use ${Object.keys(R)}`); Object.assign(c, { is: c.is === 'stream' ? 'stream' : 'build', parts: R[c.model].parts }); } }
  const cut = castOf(F).find(({ c }) => c.is === 'head'); if (cut) await loadBody(cut.c.model);
  for (const { c } of castOf(F)) if (c.is === 'custom' && !OWN[c.file]) OWN[c.file] = (await import(new URL(`things/${c.file}.js`, location.href).href)).default;
}
function custom(c) {
  const o = OWN[c.file](c, { THREE, look: surfaceLook, build }); if (!o?.group?.isObject3D) throw new Error(`things/${c.file}.js must return { group }`);
  if (!o.mats) { const m = new Set(); o.group.traverse((q) => { if (q.isMesh) for (const x of [].concat(q.material)) if (x.color && x.emissive) m.add(x); }); o.mats = [...m]; }
  o.group.traverse((q) => { if (q.isMesh && !q.material.transparent) q.castShadow = q.receiveShadow = true; }); return { part: (n) => o.group.getObjectByName(n), ...o };
}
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
    if (c.is === 'xray') for (const k of ['pelvis', 'spine', 'ribcage', 'femurL', 'femurR']) P.obj[k] = `assets/anatomy/${k}.obj`;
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
  const k = new THREE.DirectionalLight(key, keyI); k.position.set(-2.4, 2.9, 1.9); k.castShadow = true; const r = new THREE.DirectionalLight(rim, rimI); r.position.set(2.2, 2.4, -2.2); const f = new THREE.DirectionalLight('#DDE8FF', 0.3); f.position.set(2.6, 0.9, 2.4); sc.add(k, k.target, r, f); return k;   // fill: the shadow side still has shape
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
    const sc = new THREE.Scene(); sc.environment = A.env[w.sky] || A.env.studio; sc.background = A.hdr[w.sky] || new THREE.Color(w.color || '#2C466E');   // no photo: a plain sky, never a black one
    sc.backgroundBlurriness = w.blur ?? 0.12; sc.environmentIntensity = 0.9; const r = (w.turn || 0) * Math.PI / 180; sc.backgroundRotation.y = r; sc.environmentRotation.y = r;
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
Object.assign(WORLDS, LANDS, { car: (w) => car(A.env.studio, w), clinic: (w) => clinic(A.env.studio, w), body: (w) => insideBody(A.env.studio, w) });
export const WORLD_NAMES = Object.keys(WORLDS);

// ── tracks: a value that eases to each new key in turn ──
const lerpN = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
class Track {
  constructor(v) { this.v0 = v; this.k = []; }
  key(t, dur, v) { this.k.push({ t, dur, v }); this.k.sort((a, b) => a.t - b.t); }
  /** late 0..1: this part starts later inside each move and still arrives on time */
  at(t, mix = lerpN, get = (x) => x, ease = io, late = 0) { let c = get(this.v0); for (const k of this.k) { if (t < k.t) break; c = mix(c, get(k.v), k.dur > 0 ? ease(((t - k.t) / k.dur - late) / (1 - late)) : 1); } return c; }
  /** the names in play at time t and how much of each, 1 in all. A move that starts before the last one is over takes over from where that one is */
  mix(t, ease = io, least = 0) { let c = [[this.v0, 1]]; for (const q of this.k) { if (t < q.t) break; const x = q.dur > 0 ? ease((t - q.t) / Math.max(least, q.dur)) : 1; c = [...c.map(([v, w]) => [v, w * (1 - x)]), [q.v, x]].filter((o) => o[1] > 1e-6); } return c; }
  now(t) { let v = this.v0; for (const q of this.k) if (q.t <= t) v = q.v; return v; }
}
// a hump that starts and ends with no speed and no jolt: every curve below is smooth all the way, or a move looks like a stutter
const hump = (k, a, b) => Math.sin(Math.PI * clamp((k - a) / (b - a))) ** 3;
/** past the mark and back: skin, lumps */
const over = (k) => io(k / 0.85) + 0.05 * hump(k, 0.5, 1);
/** a little wind-up first as well: how a body really moves */
const act = (k) => over(k) - 0.04 * hump(k, 0, 0.42);
/** what follows what: hips and chest lead, then the head, elbows, wrists, hands, fingers */
const LATE = { nod: 0.08, turnHead: 0.08, elbow: 0.06, wrist: 0.1, hand: 0.16, curl: 0.2 };
/** things made of several parts. Each returns { group, mats, update(amount, t) } */
const MODELS = {
  xray: (c) => xrayTorso(c, A.obj), head,
  planet, lock, helmet, build, water, crowd, custom, gut, leak, grasper, tray, theatre, tract: giTract, pathflow,
  /** air made visible: thin lines rushing up and parting round whatever sits at the middle, as strong and long as it is fast, gone when it rests. "stick": "<thing>" keeps them on it; "size" about 3x the thing */
  airflow: (c) => {
    const g = new THREE.Group(), N = 7, U = { uT: { value: 0 }, uK: { value: 1 }, uC: { value: new THREE.Color(c.color || '#BFEFFF') } };
    const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; attribute float seed; varying float vS, vN; void main(){ vU = uv; vS = seed; vN = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uT, uK; uniform vec3 uC; varying vec2 vU; varying float vS, vN; void main(){ float d = fract(vU.x - uT * 1.6 + vS) / max(uK, 0.05); float a = smoothstep(0.0, 0.5, d) * (1.0 - smoothstep(0.5, 0.95, d)) * smoothstep(0.0, 0.2, vU.x) * (1.0 - smoothstep(0.75, 1.0, vU.x)); gl_FragColor = vec4(uC, a * uK * vN * vN * 0.7); }' });
    for (let i = 0; i < N; i++) {
      const th = (i + 0.25) / N * Math.PI * 2, r0 = 0.14 + 0.16 * ((i * 0.618) % 1), pts = Array.from({ length: 24 }, (_, j) => { const y = -1 + 2 * j / 23, r = r0 + 0.24 * Math.exp(-(y * y) / 0.1); return V(Math.cos(th) * r, y, Math.sin(th) * r * 0.6); });
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0035, 8); tube.setAttribute('seed', new THREE.Float32BufferAttribute(new Float32Array(tube.attributes.position.count).fill((i * 0.377) % 1), 1)); const m = new THREE.Mesh(tube, mat); m.userData.noAO = true; m.renderOrder = 7; g.add(m);
    }
    return { group: g, mats: [], blow(k) { U.uK.value = k; }, update(k, t) { U.uT.value = t; } };
  },
  /** many copies of one finished object flying from "at" to "to" while it is told to "flow": banknotes, coins, books. "count", "size" of each, "spread" in metres, "arc" how high they rise, "speed" */
  stream: (c) => {
    const N = c.count ?? 24, one = build({ parts: c.parts }), g = new THREE.Group(), r = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, D = (c.to || [0, 1, 0]).map((v, j) => v - (c.at || [0, 0, 0])[j]), K = []; one.update(0, 0); const w = c.spread ?? 0.25, z = c.each ?? 0.4;
    for (let i = 0; i < N; i++) { const q = one.group.clone(true); g.add(q); K.push(q); }
    return { group: g, mats: one.mats, stream: true, update(k, t, turned, flow, phase) { K.forEach((q, i) => { const s = phase * 0.4 * (c.speed ?? 1) + (c.flow ? 1 : 0) - i / N, u = s - Math.floor(s), e = Math.min(1, u * 8, (1 - u) * 8); q.visible = s > 0 && flow > 0.02 && e > 0.02; q.scale.setScalar(Math.max(1e-3, z * e * Math.min(1, flow))); q.position.set(...D.map((v, j) => v * u + (r(i, j) - 0.5) * 2 * w * (0.3 + 0.7 * Math.sin(Math.PI * u)))); q.position.y += (c.arc ?? 0.4) * 4 * u * (1 - u); q.rotation.set((r(i, 4) - 0.5) * 2 + t * (1 + 2 * r(i, 5)), r(i, 6) * 6.28 + t * (r(i, 7) - 0.5) * 3, (r(i, 8) - 0.5) * 2 + t * (r(i, 9) - 0.5) * 2); }); } };
  },
  /** a block of skin, fat and muscle; "fill" pushes air in under the skin */
  skinblock: () => { const b = skinBlock(); return { group: b.group, mats: [], update: b.update }; },
  scalpel: () => { const g = new THREE.Group(), steel = new THREE.MeshPhysicalMaterial({ color: '#C9D2DA', metalness: 0.85, roughness: 0.28 }), s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.0065, 0.012, 0.006, 0.036); s.lineTo(-0.003, 0.036); s.lineTo(0, 0); const bl = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0008, bevelSize: 0.0003, bevelThickness: 0.0003 }), steel), h = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.1, 6, 16), steel); h.scale.z = 0.5; h.position.set(0.0015, 0.09, 0); g.add(bl, h); g.children.forEach((m) => (m.castShadow = true)); bl.name = 'blade'; h.name = 'handle'; return { part: (n) => g.getObjectByName(n), group: g, mats: [steel] }; },
  /** breath on glass: a soft white patch with fine drops, facing the camera side. "size" = metres across */
  fog: () => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < 260; i++) { const a = r(i, 1) * 6.283, d = 170 * Math.sqrt(r(i, 2)), q = 30 + 60 * r(i, 3), px = 256 + d * Math.cos(a), py = 256 + d * Math.sin(a), g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, 'rgba(245,251,255,0.16)'); g.addColorStop(1, 'rgba(245,251,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); } for (let i = 0; i < 260; i++) { const a = r(i, 4) * 6.283, d = 225 * Math.sqrt(r(i, 5)); x.fillStyle = `rgba(255,255,255,${0.5 + 0.4 * r(i, 6)})`; x.beginPath(); x.arc(256 + d * Math.cos(a), 256 + d * Math.sin(a), 1.2 + 3.2 * r(i, 7) ** 3, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), g = new THREE.Group(), q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.renderOrder = 12; q.userData.noAO = true; g.add(q); return { group: g, mats: [], fade: m }; },
};
const SHAPES = {
  rice: () => { const g = new THREE.SphereGeometry(0.5, 32, 24); g.scale(0.3, 1, 0.3); return g; },   // a grain of rice: give its length as "size"
  scan: () => new THREE.TorusGeometry(0.5, 0.012, 16, 96),   // a glowing scanner ring
  ball: () => new THREE.SphereGeometry(0.5, 48, 32), box: () => new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), cylinder: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 48), ring: () => new THREE.TorusGeometry(0.45, 0.06, 24, 64), cone: () => new THREE.ConeGeometry(0.5, 1, 48),
  // a sharpened pencil, tip at the origin, to show how small something is
  pencil: () => { const g = new THREE.LatheGeometry([[0, 0], [0.012, 0.03], [0.045, 0.16], [0.045, 1.2], [0, 1.2]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, q = new THREE.Color(y < 0.03 ? '#22252B' : y < 0.13 ? '#E9C48F' : '#F4B41A'); for (let j = 0; j < 3; j++) c.set([q.r, q.g, q.b], (i + j) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; },
  arrow: () => { const s = new THREE.Shape(); [[-0.12, 0.5], [0.12, 0.5], [0.12, -0.05], [0.32, -0.05], [0, -0.5], [-0.32, -0.05], [-0.12, -0.05]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }); g.translate(0, 0.5, -0.06); return g; },   // tip at the origin, points down
};

// ── verbs: what `do` can say, per kind of thing. Each gets (actor, event, time, seconds) and sets keys ──
{ const say = console.error; console.error = (...a) => { say(...a); if (String(a[0]).includes('Shader Error')) throw new Error('SHADER BROKEN: ' + a.join(' ').slice(0, 600)); }; }   // a thing whose shader fails is left out without a word: stop instead
const partsOf = (p) => (p === 'body' || !p ? REGIONS : p === 'legs' ? ['legL', 'legR', 'footL', 'footR'] : p === 'bust' ? ['head', 'torso'] : p === 'legR' ? ['legR'] : p === 'legL' ? ['legL'] : REGIONS.includes(p) ? [p] : null);
/** how a hand holds a place: "pinch" (a nose), "press" (one finger), "rest" (fingertips laid on skin), "hold" */
const hold = (e) => ({ to: e.to, how: e.how || (/\.nose$/.test(e.to) ? 'pinch' : /\.(neck|chest|cheek|throat|heart|belly|face|eyes|mouth|forehead|temple)/.test(e.to) ? 'rest' : 'hold') });
/** "glow": {"to": colour, "amount"} on a thing, one of its parts ("who": "lock.pin") or an organ; amount 0 puts it out */
function glowKey(a, e, t, d, to, amount) {
  const p = String(e.who).split('.')[1] || '', G = (a.glows ||= {});
  if (!G[p]) { const o = a.kind === 'organ' ? a.O.g : p ? a.M?.part?.(p) : a.spinner; if (!o) throw new Error(`"glow": ${a.n} has no part "${p}"`); G[p] = { set: glower(o), k: new Track([0, 0, 0, 0]) }; }
  const c = colour(to || "#35D6E8"); G[p].k.key(t, d, [c.r, c.g, c.b, amount ?? 1]);
}
function gutKey(a, name, t, d, amount, more) { if (a.c.is !== 'gut' && a.c.is !== 'tract') throw new Error(`"${name}": ${a.n} is not a "gut"`); a.M.key(name, t, d, amount, more); }
export const VERBS = {
  person: {
    pose: [0.9, (a, e, t, d) => a.tr.pose.key(t, d, e.to)], face: [0.4, (a, e, t, d) => a.tr.face.key(t, d, e.to)], move: [2, (a, e, t, d) => a.tr.pos.key(t, d, e.to)], turn: [0.8, (a, e, t, d) => a.tr.turn.key(t, Math.max(d, Math.abs(e.to - a.tr.turn.now(t)) / 240), e.to)],   // nobody spins faster than his feet can step
    look: [0.5, (a, e, t, d) => a.tr.look.key(t, d, e.to || null)],
    // a hand goes to a place and stays on it while everything moves; letgo hands it back to the pose
    touch: [0.45, (a, e, t, d) => { a.tr['touch' + (e.hand || 'R')].key(t, d, hold(e)); }], letgo: [0.4, (a, e, t, d) => a.tr['touch' + (e.hand || 'R')].key(t, d, null)],
    // skin pushed out around a place: part "neckfront", "cheekL"... amount and size in metres. amount 0 takes it back
    swell: [0.8, (a, e, t, d) => { const p = e.part || 'neckfront'; if (!a.sw[p]) { if (!(p in a.sw) && Object.keys(a.sw).length > 5) throw new Error('one person can swell in six places at most'); a.sw[p] = { k: new Track(0), size: e.size ?? 0.05 }; } a.sw[p].k.key(t, d, e.amount ?? 0.014); }],
    // air that leaked under the skin of the neck spreads out as bubbles and swells it. Seen through an open window ("open", part "neckfront")
    bubbles: [2, (a, e, t, d) => { const k = e.amount ?? 1; a.tr.air.key(t, d, k); if (e.swell !== false) for (const [p, m, z] of [['neckfront', 0.02, 0.05], ['necksideL', 0.022, 0.05], ['necksideR', 0.022, 0.05]]) VERBS.person.swell[1](a, { part: p, amount: m * k, size: z }, t + d * 0.15, d * 0.85); }],
    // a whole sneeze in one line. It fires at its own moment ("on"); the tickle, the fluttering lids and two short breaths come before it. "then": the face afterwards
    sneeze: [0.16, (a, e, t, d) => { const L = e.lead ?? 1.3, b = a.tr.breath, f = a.tr.face; f.key(t - L, 0.3 * L, 'tickle'); a.tr.flutter.key(t - L * 0.8, 0.2 * L, 1); b.key(t - L, 0.3 * L, 0.45); b.key(t - 0.66 * L, 0.18 * L, 0.25); b.key(t - 0.46 * L, 0.42 * L, 1); a.tr.flutter.key(t - 0.05, 0.05, 0); f.key(t, d * 0.8, 'sneeze'); b.key(t, d, -1); b.key(t + 0.45, 0.8, 0); f.key(t + 0.5, 0.5, e.then || 'relief'); }],
    // air popping under the skin: little lumps that jump about around a place while it lasts
    crackle: [1, (a, e, t, d) => a.pops.push({ t, e: t + d, part: e.part || 'neckfront', k: e.amount ?? 1 })],
    // struck: the head ducks, the face tightens, then it comes back
    // look up; be struck (head recoils, a hand goes to the forehead); breathe out
    react: [1.4, (a, e, t, d) => { const V_ = VERBS.person, say = (act, x, on = 0, over = 0.3) => V_[act][1](a, x, t + on, over), hand = e.hand || 'R';
      if (e.to === 'lookup') { say('look', { to: e.at }); say('face', { to: 'alert' }); }
      else if (e.to === 'relief') { say('letgo', { hand }); say('face', { to: 'relief' }, 0, 0.4); if (e.at) say('look', { to: e.at }, 0.15, 0.5); }
      else { say('flinch', { amount: e.amount ?? 1.4, then: 'neutral' }, 0, 0.6); say('touch', { to: a.n + '.forehead', hand }, 0.3, 0.4); say('letgo', { hand }, 0.3 + d, 0.45); } }],
    flinch: [0.7, (a, e, t, d) => { const was = e.then || a.tr.face.now(t); a.jolts.push({ t, d: Math.max(d, 0.5), k: e.amount ?? 1 }); a.tr.face.key(t, 0.14, 'strain'); a.tr.face.key(t + d, 0.4, was); }],
    colour: [0.6, (a, e, t, d) => partsOf(e.part).forEach((p) => { const c = colour(e.to); a.tr['tint.' + p].key(t, d, [c.r, c.g, c.b, e.amount ?? 0.85, e.glow ?? 0]); })],
    clear: [0.6, (a, e, t, d) => partsOf(e.part).forEach((p) => a.tr['tint.' + p].key(t, d, [1, 1, 1, 0, 0]))],
    // open "legR" / "legs" / "armL" / "torso" / "head": only that part turns to glass. "body": all of it. Any other place ("chest", "kneesideR"): a round window
    open: [0.9, (a, e, t, d) => { const only = /^(leg|arm|torso|head|bust)/.test(e.part || '') ? partsOf(e.part) : null, at = { legs: 'kneeR', legR: 'kneeR', legL: 'kneeL', armR: 'elbowR', armL: 'elbowL', torso: 'spine', bust: 'windpipelow' }[e.part] || e.part || 'body';
      a.bones = e.bones ?? a.bones ?? true; a.tr.bones.key(t, 0, a.bones ? 1 : 0);   // a second opening shows what the first one did
       a.tr.mask.key(t, a.tr.open.at(t) < 0.01 ? 0 : d, REGIONS.map((r) => (!only || only.includes(r) ? 1 : 0))); a.tr.openAt.key(t, 0, at); a.tr.open.key(t, d, e.size ?? (only || at === 'body' ? 2.4 : 0.3)); }], close: [0.7, (a, e, t, d) => { a.tr.open.key(t, d, 0); a.tr.reveal.key(t, d, 0); }],
    reveal: [1.2, (a, e, t, d) => { a.tr.reveal.key(t, d, e.amount ?? 1); if (!d || e.amount === 0) return; a.tr.revealAt.key(t, 0, { part: e.part || 'belly', inside: e.inside, spot: e.spot }); if (e.press) VERBS.person.touch[1](a, { to: a.n + '.' + ({ belly: 'bellyhold', chest: 'chesthold', head: 'templeR' }[e.part || 'belly'] || e.part), hand: e.press === true ? 'R' : e.press, how: 'press' }, t, 0.6); }],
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
    burst: [0.25, (a, e, t, d) => { a.tr.rate.key(t, 0.02, e.amount ?? 1); a.tr.rate.key(t + d, 0.06, 0); }], clear: [0, (a, e, t) => { a.since.push(t); a.tr.rate.key(t, 0, 0); }], stream: [0.2, (a, e, t, d) => a.tr.rate.key(t, d, e.amount ?? 0.6)], stop: [0.2, (a, e, t, d) => a.tr.rate.key(t, d, 0)],
    colour: [0.4, (a, e, t, d) => { const c = colour(e.to); a.tr.tint.key(t, d, [c.r, c.g, c.b, 1]); }],
  },
  organ: {
    glow: [0.5, (a, e, t, d) => glowKey(a, e, t, d, e.to, e.amount)],
    show: [0.5, (a, e, t, d) => a.tr.show.key(t, d, 1)], hide: [0.4, (a, e, t, d) => a.tr.show.key(t, d, 0)], grow: [0.6, (a, e, t, d) => a.tr.size.key(t, d, e.to ?? 1.2)], pulse: [0.3, (a, e, t, d) => { a.tr.beat.key(t, d, e.amount ?? 1); a.rate = e.speed ?? 1.2; }], calm: [0.5, (a, e, t, d) => a.tr.beat.key(t, d, 0)],
    colour: [0.6, (a, e, t, d) => { const c = colour(e.to); a.tr.tint.key(t, d, [c.r, c.g, c.b, e.amount ?? 0.7, e.glow ?? 0]); }], clear: [0.6, (a, e, t, d) => a.tr.tint.key(t, d, [1, 1, 1, 0, 0])],
  },
  thing: {
    glow: [0.5, (a, e, t, d) => glowKey(a, e, t, d, e.to, e.amount)],
    // true falling: "on" is the moment it LANDS. "onto": a place or thing (nothing = the floor). "drag": top speed m/s. "over": seconds the fall is seen for
    // "slowmo": the last "near" metres take this many seconds, so the eye sees it arrive
    fall: [0, (a, e, t, d) => { a.falls.push({ land: t, stay: !!e.stay, onto: e.onto, from: e.from, over: d, drag: e.drag || 0, bounce: e.sink ? 0 : e.bounce ?? 0.35, sink: e.sink || 0, tumble: e.tumble ?? 0, slowmo: e.slowmo || 0, near: e.near ?? 0.45 }); a.falls.sort((x, y) => x.land - y.land); }],
    // it flies apart into pieces that fall and stay. "inside": colour of what was in it
    break: [0, (a, e, t) => { a.broke = { t, n: e.pieces ?? 26, power: e.power ?? 1, inside: e.inside }; }],
    // a part flies in from "from" metres away and is seated on the word
    arrive: [0.5, (a, e, t, d) => { const at = a.c.at || [0, 0, 0], f = e.from || [1.2, 0.4, 0]; a.tr.pos.key(Math.max(0, t - d - 0.02), 0.01, at.map((v, i) => v + f[i])); a.tr.pos.key(t - d, d, at); a.tr.show.key(Math.max(0, t - d - 0.02), 0.01, 1); }],
    move: [1, (a, e, t, d) => a.tr.pos.key(t, d, e.to)], turn: [0.8, (a, e, t, d) => a.tr.turn.key(t, d, e.to)], tilt: [0.8, (a, e, t, d) => a.tr.tilt.key(t, d, e.to)], show: [0.45, (a, e, t, d) => a.tr.show.key(t, d, 1)], hide: [0.35, (a, e, t, d) => a.tr.show.key(t, d, 0)],
    /** new words on a painted label, from this moment on */
    write: [0, (a, e, t) => { if (!a.M?.write) throw new Error(`${a.n} has no label to write on`); a.M.write(e.part || 'card', e.to); (a.notes ||= []).push({ t, part: e.part || 'card', to: e.to }); a.notes.sort((x, y) => x.t - y.t); }],
    grow: [0.6, (a, e, t, d) => a.tr.size.key(t, d, e.to ?? 1.5)], colour: [0.6, (a, e, t, d) => { const c = colour(e.to); a.tr.tint.key(t, d, [c.r, c.g, c.b, e.amount ?? 0.85, e.glow ?? 0]); }],
    // a machine: its spinning parts turn (turns a second), current runs through its wires
    run: [1, (a, e, t, d) => a.tr.run.key(t, d, e.speed ?? 0.5)], stop: [0.8, (a, e, t, d) => a.tr.run.key(t, d, 0)], flow: [0.5, (a, e, t, d) => a.tr.flow.key(t, d, e.amount ?? 1)],
    // a "head" only: two fingers put the bead on the tongue, it is swallowed and stops at the lower end of the gullet
    swallow: [1.6, (a, e, t, d) => { if (!a.M?.swallow) throw new Error(`"swallow": ${a.n} is not a "head"`); a.M.swallow(t, d, e.bead); a.obj.userData.probe = a.M.group.userData.probe; }],
    // a "grasper": jaws open and shut; "grab" names what rides in them from the moment they shut until they open
    open: [0.35, (a, e, t, d) => { a.tr.fill.key(t, d, e.amount ?? 1); (a.lets ||= []).push(t); }], close: [0.35, (a, e, t, d) => { a.tr.fill.key(t, d, 0); if (e.grab) (a.grips ||= []).push({ t: t + d, who: [e.grab].flat(), from: e.from, join: e.join }); }],
    // a "gut" only
    peristalsis: [0.6, (a, e, t, d) => gutKey(a, 'peristalsis', t, d, e.amount ?? 1, { speed: e.speed })], pinch: [0.6, (a, e, t, d) => gutKey(a, 'pinch', t, d, e.amount ?? 1, { toward: e.toward, at: e.at })],
    ischemia: [2, (a, e, t, d) => gutKey(a, 'ischemia', t, d, e.amount ?? 1)], tear: [0.8, (a, e, t, d) => gutKey(a, 'tear', t, d, e.amount ?? 1, { at: e.at })],
    // a bead goes along a "tract"; a tract bends two of its coils together and holds a bead on each side
    travel: [2, (a, e, t, d) => { if (!e.along?.travel) throw new Error(`"travel": "along" must name a "tract" in this scene`); e.along.travel(a, t, d, e.to); }], clamp: [0.25, (a, e, t, d) => gutKey(a, 'clamp', t, d, e.amount ?? 1)],
    fill: [1, (a, e, t, d) => a.tr.fill.key(t, d, e.amount ?? 1)], fly: [0, (a, e, t) => { if (!a.c.orbit) throw new Error(`"fly" needs "orbit" on ${a.n}`); a.away = t; }], spin: [0.5, (a, e, t, d) => a.tr.spin.key(t, d, e.speed ?? 0.5)], shake: [0.2, (a, e, t, d) => { a.tr.shake.key(t, 0.1, e.amount ?? 1); a.tr.shake.key(t + (e.for ?? 0.6), 0.2, 0); }],
  },
};
const kindOf = (c) => (c.is === 'person' ? 'person' : FIBRES[c.is] ? 'fibre' : SPRAYS[c.is] ? 'spray' : c.is === 'organ' ? 'organ' : 'thing');
/** sound each verb makes unless the event says "sfx": false (or names its own) */
const VERB_SFX = { 'person.pose': ['foley-fabric-slide', 0.35], 'person.touch': ['foley-fabric-touch', 0.5], 'person.swell': 'transform-inflate', 'person.pins': ['digital-static', 0.22], 'fibre.squeeze': 'impact-deep-soft', 'fibre.storm': ['digital-interference', 0.22], 'fibre.bulge': ['transform-stretch', 0.55], 'fibre.tear': ['impact-heavy-firm', 0.9], 'fibre.heal': ['shimmer-medium-soft', 0.4], 'fibre.release': ['move-spring', 0.4], 'thing.tear': ['impact-heavy-firm', 0.8], 'thing.break': ['impact-heavy-hard', 0.8], 'thing.show': ['pop-small-in', 0.4], 'organ.show': ['pop-medium-in', 0.35] };

/** a number large on the picture: { text: "20x" } or a counter { count: [1, 5], label: "WEEK", over: 1.5 } */
function drawBig(q, t, spot) {
  if (q.at && spot) {   // a pill beside the thing, with a thin line to it
    const u = t - q.t, k = io(Math.min(u / 0.2, (q.e - t) / 0.15, 1)), [px, py] = spot, x = px < 540 ? Math.min(820, px + 260) : Math.max(260, px - 260), y = Math.max(230, Math.min(1150, py - 230));
    ctx.save(); ctx.globalAlpha = k; ctx.lineCap = 'round'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(px + Math.sign(x - px) * 70, py - 60); ctx.lineTo(x, y + 60); ctx.stroke();
    ctx.font = '900 96px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = Math.min(520, ctx.measureText(q.text).width) + 76; ctx.fillStyle = 'rgba(16,18,24,0.88)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 66, w, 132, 66); ctx.fill(); ctx.fillStyle = q.color || '#FFD52E'; ctx.fillText(q.text, x, y + 4, 520); ctx.restore(); return;
  }
  if (q.gauge) {   // a bar that climbs past the everyday value: how much more is it?
    const u = t - q.t, g = io(u / (q.over ?? 1.2)), v = 1 + (q.gauge - 1) * g, x0 = 150, w = 780, y = q.y ?? 420, x = x0 + w * v / q.gauge, x1 = x0 + w / q.gauge, hot = new THREE.Color('#FFD52E').lerp(new THREE.Color('#FF2A2A'), g).getStyle();
    ctx.save(); ctx.globalAlpha = io(Math.min(u / 0.15, (q.e - t) / 0.15)); ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#14161C'; ctx.beginPath(); ctx.roundRect(x0 - 12, y - 12, w + 24, 88, 44); ctx.fill(); ctx.fillStyle = hot; ctx.beginPath(); ctx.roundRect(x0, y, Math.max(32, x - x0), 64, 32); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x1 - 3, y - 12, 6, 118);
    const say = (text, px, X, Y, col, size) => { ctx.font = `900 ${size}px Inter`; ctx.textAlign = px; ctx.lineWidth = size * 0.18; ctx.strokeStyle = '#14161C'; ctx.strokeText(text, X, Y); ctx.fillStyle = col; ctx.fillText(text, X, Y); };
    say(q.base || 'normal', 'left', x0, y + 138, '#fff', 50); say(`${q.text || ''} ${Math.round(v)}×`.trim(), 'center', 540, y - 100, '#FFD52E', 130 * (1 + 0.12 * g)); ctx.restore(); return;
  }
  const u = t - q.t, n = q.count ? Math.min(q.count[1], q.count[0] + Math.floor(u / (q.over ?? 1.5) * (q.count[1] - q.count[0] + 1))) : null, step = q.count ? (u % ((q.over ?? 1.5) / (q.count[1] - q.count[0] + 1))) : u, live = !q.count || u < (q.over ?? 1.5) ? step : 1, pop = live < 0.1 ? 0.75 + 0.35 * (live / 0.1) : 1 + 0.1 * Math.max(0, 1 - (live - 0.1) / 0.1), text = q.count ? `${q.label ? q.label + ' ' : ''}${n}` : q.text, out = clamp((q.e - t) / 0.12);
  ctx.save(); ctx.globalAlpha = out; ctx.translate(540, q.y ?? 420); ctx.scale(pop, pop); ctx.font = `900 ${q.size ?? (q.count ? 130 : 250)}px Inter`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = q.count ? 22 : 34; ctx.strokeStyle = '#14161C'; const wide = ctx.measureText(text).width; if (wide > 900) ctx.scale(900 / wide, 900 / wide); ctx.strokeText(text, 0, 0); ctx.fillStyle = q.color || '#FFD52E'; ctx.fillText(text, 0, 0); ctx.restore();
}

const FLOOR = ['studio', 'room', 'place', 'clinic', 'workshop', 'land', 'city', 'skyscraper'];   // worlds with a floor at y = 0
const partsIn = (a) => { const o = []; a.obj.updateMatrixWorld(true); if (a.M?.list) for (const p of a.M.list()) { if (p.o.visible && !(p.o.material.opacity < 0.05)) o.push([p.name || p.is, new THREE.Box3().setFromObject(p.o, true)]); } else o.push(['', new THREE.Box3().setFromObject(a.obj, true)]); return o; };
/** parts more than half under the floor: nobody will ever see them */
const lowParts = (a) => partsIn(a).filter(([, b]) => (b.max.y + b.min.y) / 2 < -0.004 && b.min.y < -0.02).map(([n, b]) => ({ who: a.n + (n ? '.' + n : ''), y: +b.min.y.toFixed(2) }));
/** one thing by itself: its size, and parts that touch nothing */
function describe(a) {
  const P = partsIn(a), all = new THREE.Box3(); P.forEach(([, b]) => all.union(b)); const z = all.getSize(V()), e = Math.max(z.x, z.y, z.z) * 0.006, B = P.map(([, b]) => b.clone().expandByScalar(e)), G = P.map((_, i) => i), top = (i) => (G[i] === i ? i : (G[i] = top(G[i])));
  for (let i = 0; i < B.length; i++) for (let j = 0; j < i; j++) if (B[i].intersectsBox(B[j])) G[top(i)] = top(j); const n = {}; P.forEach((_, i) => { n[top(i)] = (n[top(i)] || 0) + 1; }); const main = Object.keys(n).sort((x, y) => n[y] - n[x])[0], stands = new Set(P.flatMap(([, b], i) => b.min.y < Math.max(all.min.y, 0) + 0.01 ? [top(i)] : []));
  return { size: z.toArray().map((v) => +v.toFixed(2)), parts: P.length, from: all.min.toArray().map((v) => +v.toFixed(2)), loose: P.filter((_, i) => String(top(i)) !== main && !stands.has(top(i))).map(([k, b]) => [k, ...b.getCenter(V()).toArray().map((v) => +v.toFixed(2))]), low: lowParts(a) };
}
const G9 = 9.81;
/** falling from rest with air drag: the top speed is vt (0 = no air). Seconds for h metres, and metres fallen after s seconds */
export const fallTime = (h, vt) => { if (!vt) return Math.sqrt(2 * h / G9); const z = G9 * h / (vt * vt); return (vt / G9) * (z > 30 ? z + Math.LN2 : Math.acosh(Math.exp(z))); };
export const fallen = (s, vt) => { if (!vt) return 0.5 * G9 * s * s; const z = G9 * s / vt; return (vt * vt / G9) * (z > 30 ? z - Math.LN2 : Math.log(Math.cosh(z))); };
/** hops after landing: height above the landing point w seconds later, falling on to "floor" (negative) if it landed on something high */
export const hop = (w, v, floor, e) => { let y = 0, up = v, t = w; for (let i = 0; i < 4; i++) { const land = (up + Math.sqrt(up * up + 2 * G9 * (y - floor))) / G9; if (t < land) return [y + up * t - 0.5 * G9 * t * t, w]; t -= land; up = Math.abs(up - G9 * land) * e; y = floor; if (up < 0.15) break; } return [floor, w - t]; };
const rnd = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/** cut what an object looks like now into pieces (nearest of n points), each with its own flight */
function shatter(obj, B, sc) {
  obj.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(obj, true), mid = box.getCenter(V()), size = box.getSize(V()), diag = size.length(), most = diag / 5;
  const seeds = Array.from({ length: B.n }, (_, i) => V(box.min.x + size.x * rnd(i, 1), box.min.y + size.y * rnd(i, 2), box.min.z + size.z * rnd(i, 3))), bins = new Map();
  const put = (tri, mat) => { const [a, b, c] = tri, e = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)], big = Math.max(...e); if (big > most) { const i = e.indexOf(big), p = tri[i], q = tri[(i + 1) % 3], r = tri[(i + 2) % 3], m = p.clone().add(q).multiplyScalar(0.5); put([p, m, r], mat); put([m, q, r], mat); return; }
    const c3 = a.clone().add(b).add(c).divideScalar(3); let best = 0; seeds.forEach((s, i) => { if (s.distanceToSquared(c3) < seeds[best].distanceToSquared(c3)) best = i; }); const k = best + ':' + mat.uuid; if (!bins.has(k)) bins.set(k, { mat, i: best, pos: [] }); bins.get(k).pos.push(a, b, c); };
  obj.traverseVisible((m) => { if (!m.isMesh || m.material.visible === false) return; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position, mat = m.material.clone(); mat.side = THREE.DoubleSide; mat.onBeforeCompile = m.material.onBeforeCompile; for (let i = 0; i + 2 < p.count; i += 3) put([0, 1, 2].map((j) => V().fromBufferAttribute(p, i + j).applyMatrix4(m.matrixWorld)), mat); });
  const group = new THREE.Group(), bits = [], fly = (mesh, at, r, i) => { const out = at.clone().sub(mid); if (out.lengthSq() < 1e-8) out.set(rnd(i, 4) - 0.5, 0.5, rnd(i, 5) - 0.5); out.normalize(); const v = out.multiplyScalar((1 + rnd(i, 6)) * B.power); v.y += (0.4 + 1.4 * rnd(i, 7)) * B.power; mesh.castShadow = true; group.add(mesh); bits.push({ mesh, at, v, r, axis: V(rnd(i, 8) - 0.5, rnd(i, 9) - 0.5, rnd(i, 10) - 0.5).normalize(), spin: 4 + 14 * rnd(i, 11) }); };
  for (const q of bins.values()) { const at = q.pos.reduce((s, p) => s.add(p), V()).divideScalar(q.pos.length), g = new THREE.BufferGeometry().setFromPoints(q.pos.map((p) => p.clone().sub(at))); g.computeVertexNormals(); fly(new THREE.Mesh(g, q.mat), at, diag * 0.04, q.i); }
  if (B.inside) { const g = new THREE.DodecahedronGeometry(1), m = new THREE.MeshPhysicalMaterial({ color: colour(B.inside), roughness: 0.3, clearcoat: 0.6 }); for (let i = 0; i < B.n * 3; i++) { const at = mid.clone().add(V((rnd(i, 12) - 0.5) * size.x * 0.6, (rnd(i, 13) - 0.5) * size.y * 0.6, (rnd(i, 14) - 0.5) * size.z * 0.6)), k = diag * (0.015 + 0.035 * rnd(i, 15)), q = new THREE.Mesh(g, m); q.scale.setScalar(k); fly(q, at, k, i + 500); } }
  group.visible = false; sc.add(group); return { group, bits };
}
const flyBits = (P, w) => { for (const b of P.bits) { const rest = b.r, land = (b.v.y + Math.sqrt(b.v.y * b.v.y + 2 * G9 * Math.max(0, b.at.y - rest))) / G9, u = Math.min(w, land); b.mesh.position.set(b.at.x + b.v.x * u, Math.max(Math.min(b.at.y, rest), b.at.y + b.v.y * u - 0.5 * G9 * u * u), b.at.z + b.v.z * u); b.mesh.quaternion.setFromAxisAngle(b.axis, b.spin * u); } };
const MOOD = { none: [0.02, 0.18], warm: [0.08, 0.18], cool: [-0.05, 0.18], danger: [0.1, 0.32], mystery: [-0.07, 0.36] };   // [warmth, vignette]
/** "haze" 0..1: far things fade into the background colour, in any world */
const haze = (W, w) => { if (w?.haze && !W.scene.fog) W.scene.fog = new THREE.FogExp2(new THREE.Color(W.scene.background?.isColor ? W.scene.background : w.color || '#9fb4c8'), 0.12 * w.haze); };
export function buildFilm(E, F) {
  window.__watermark = F.watermark || '';
  const shots = [], cues = [], report = [], probes = [], rigs = [], alone = {}, allHits = [], allCuts = [], gapAt = [], sizes = []; let line = 0, opening = null, last = null;   // "last": the scene before, to fly on from   // "loop": the last picture runs into the first
  const teles = [], camLogs = [];
  const cam = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.02, 200); const topCaps = [], wipes = [];
  scenesOf(F).forEach((S, si) => {
    const W = relight(WORLDS[S.world?.is || 'studio'](S.world || {}), presetFor(S)), sc = W.scene, cast = {}, first = line, at0 = si === 0 ? 0 : L(line) - 0.06; haze(W, S.world); if (si && S.enter === 'wipe') wipes.push(at0);
    W.key.shadow.mapSize.set(SHADOW, SHADOW); W.key.shadow.radius = 9; W.key.shadow.bias = -0.0003; W.key.shadow.normalBias = 0.01; W.key.shadow.intensity = S.shade ?? 0.62;

    if (S.world?.light != null) sc.traverse((o) => { if (o.isLight) o.intensity *= S.world.light; }), sc.environmentIntensity *= S.world.light;   // "light": 0.3 = dusk, 0.1 = night
    for (const [n, c] of Object.entries(S.cast || {})) {
      const kind = kindOf(c), a = (cast[n] = { n, c, kind, tr: {}, falls: [], jolts: [] }), tr = (k, v) => (a.tr[k] = new Track(v)), p3 = (p) => (p && p.length === 2 ? [p[0], 0, p[1]] : p || [0, 0, 0]);
      if (kind === 'person') {
        a.P = person(A.models[`${si}:${n}`], A, { hair: c.hairColor || (c.model === 'old_man' ? '#A9A6A0' : undefined), outfit: c.outfit, cap: c.cap, mask: c.mask, organs: Object.values(S.cast).filter((o) => o.is === 'organ' && o.of === n).map((o) => o.part) }); a.obj = a.P.group; sc.add(a.obj); a.sw = {}; a.pops = []; tr('touchR', c.touch ? hold(typeof c.touch === 'string' ? { to: c.touch } : c.touch) : null); tr('touchL', null); tr('bones', 1); tr('air', 0); tr('breath', 0); tr('flutter', 0);
        tr('pose', c.pose || 'stand'); tr('face', c.face || 'neutral'); tr('look', c.look || null); const ow = c.open ? (typeof c.open === 'string' ? { part: c.open } : c.open) : null; tr('open', 0); tr('reveal', c.reveal ? +c.reveal : 0); tr('revealAt', {}); tr('openAt', 'body'); tr('mask', REGIONS.map(() => 1)); tr('pins', 0); REGIONS.forEach((r) => tr('tint.' + r, [1, 1, 1, 0, 0])); if (ow) VERBS.person.open[1](a, { bones: false, ...ow }, -99, 0); for (const [p, q] of Object.entries(c.swell || {})) VERBS.person.swell[1](a, { part: p, amount: q[0], size: q[1] }, -99, 0); for (const [p, q] of Object.entries(c.paint || {})) VERBS.person.colour[1](a, { part: p, to: q, amount: 1 }, -99, 0);
        const NP = 80, needle = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0011, 0.00012, 0.05, 10).translate(0, 0.025, 0), new THREE.MeshStandardMaterial({ color: '#e8edf2', metalness: 0.95, roughness: 0.18 }), NP), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0032, 16, 12).translate(0, 0.05, 0), new THREE.MeshPhysicalMaterial({ color: '#F0392B', roughness: 0.25, clearcoat: 1 }), NP);
        needle.frustumCulled = heads.frustumCulled = false; needle.castShadow = true; a.pins = [needle, heads]; sc.add(needle, heads); a.NP = NP;
      } else if (kind === 'fibre') { a.F = fibre(c.is, { radius: c.radius, color: c.color }); sc.add(a.F.mesh); a.win = cast[c.of].P.U; a.F.window(c.outside ? null : a.win); a.sq = c.squeezeAt || c.path[0]; tr('flow', c.flow ?? 1); tr('rate', 1.4); tr('squeeze', 0); tr('wild', 0); tr('show', c.hidden ? 0 : 1); tr('size', 1); tr('bulge', 0); tr('tear', c.torn || 0); tr('tint', [1, 1, 1, 0]); a.side = c.side || [-0.6, 0.1, 0.8]; a.lungs = c.is === 'windpipe' && c.path[0] === 'lungs' ? ['L', 'R'].map((q) => { const f = fibre(c.is, { radius: (c.radius || FIBRES.windpipe.radius) * 0.68, color: c.color }); f.window(a.win, true); sc.add(f.mesh); return { f, q }; }) : []; a.extra = (c.branches || []).map(() => { const f = fibre(c.is, { radius: (c.radius || FIBRES[c.is].radius) * 0.55, color: c.color }); f.window(c.outside ? null : a.win); sc.add(f.mesh); return f; }); }
      else if (kind === 'spray') { a.S = spray(c.is, { color: c.color && '#' + colour(c.color).getHexString(), speed: c.speed, spread: c.spread, size: c.size, area: c.area, life: c.life, gravity: c.gravity, n: c.count }); sc.add(a.S.mesh); if (a.S.D.light) sc.add(a.lamp = new THREE.PointLight('#FF9A40', 0, 9, 1.6)); a.since = []; tr('rate', c.on ? 0.6 : 0); const q = new THREE.Color(a.S.D.color); tr('tint', [q.r, q.g, q.b, 1]); }
      else if (kind === 'organ') { a.O = cast[c.of].P.organ[c.part]; tr('show', c.hidden ? 0 : 1); tr('size', 1); tr('beat', 0); tr('tint', [1, 1, 1, 0, 0]); a.rate = 1.2; }
      else {
        a.obj = new THREE.Group(); a.spinner = new THREE.Group(); a.obj.add(a.spinner); sc.add(a.obj); a.mats = [];
        if (c.is === 'prop') { const m = A.models[`${si}:${n}`].scene; m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m), z = b.getSize(V()); if (c.height) m.scale.multiplyScalar(c.height / z.y); m.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(m), q = b2.getCenter(V()); m.position.sub(V(q.x, b2.min.y, q.z)); a.spinner.add(m); m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = physical(o.material); a.mats.push(o.material); } }); a.mid = b2.getSize(V()).y / 2; }
        else if (MODELS[c.is]) { a.M = MODELS[c.is](c); a.mats = a.M.mats; const q = Array.isArray(c.size) ? 1 : c.size || 1; a.M.group.scale.setScalar(q); a.M.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(a.M.group); a.mid = b.min.y > -0.02 && c.is !== 'stream' && c.is !== 'crowd' && c.is !== 'water' ? (b.min.y + b.max.y) / 2 : 0; a.spinner.add(a.M.group); }   // made standing on its own zero: the camera looks at its middle, not at its feet
        else if (SHAPES[c.is]) { const m = new THREE.Mesh(SHAPES[c.is](), c.mat ? surfaceLook(/^xray/.test(c.mat) ? 'plain' : c.mat, colour(c.color || 'white')) : new THREE.MeshPhysicalMaterial({ color: colour(c.color || 'white'), roughness: 0.35, clearcoat: 0.6, vertexColors: c.is === 'pencil' })); m.castShadow = m.receiveShadow = c.mat !== 'glass'; m.userData.noAO = c.mat === 'glass'; m.scale.set(...(Array.isArray(c.size) ? c.size : [c.size || 0.3, c.size || 0.3, c.size || 0.3])); a.spinner.add(m); a.mats.push(m.material); a.mid = 0; }
        else throw new Error(`"${n}" is "${c.is}": use person, prop, organ, ${Object.keys(FIBRES)}, ${Object.keys(SPRAYS)}, ${Object.keys(SHAPES)}, ${Object.keys(MODELS)}`);
        if (c.mech) a.M = mech(a, cast);
        for (const m of a.mats) m.userData = { c: m.color.clone(), e: m.emissive.clone() };
        tr('show', c.hidden ? 0 : 1); tr('size', 1); tr('tilt', c.tilt || 0); tr('tint', [1, 1, 1, 0, 0]); tr('spin', 0); tr('shake', 0); tr('fill', c.fill || 0); tr('run', c.run || 0); tr('flow', c.flow || 0);
        if (c.xray || /^xray/.test(c.mat)) { xrayAll(a.spinner, /^xray/.test(c.mat) && c.mat); a.mats = []; }   // no tint on an X-ray
        if (c.cut) { E.renderer.localClippingEnabled = true; a.recut = cutaway(a.spinner, c.cut, c.cut.part && [].concat(c.cut.part).map((n) => a.M?.part?.(n) || a.spinner.getObjectByName(n) || (() => { throw new Error(`"cut": ${a.n} has no part "${n}"`); })())); }
      }
      if (kind === 'organ') a.O.g.traverse((o) => { if (o.isMesh) translucent(o.material); });
      if (kind === 'person' || kind === 'thing') { tr('pos', p3(c.at)); tr('turn', c.turn || 0); }
    }
    for (const a of Object.values(cast)) if (a.c.is === 'xray') for (const e of a.c.inside || []) if (e.thing) { if (!cast[e.thing]?.spinner) throw new Error(`"inside": no object called "${e.thing}" in scene ${si + 1}`); a.M.insert(cast[e.thing].spinner, e); }

    // a sound comes from where the thing is on screen (worked out only when the cue list is written)
    const heard = (c, at) => { if (at) Object.defineProperty(c, 'pan', { enumerable: true, get: () => { pose(c.t); place(c.t); const x = at().project(cam).x; return +(clamp(Number.isFinite(x) ? x : 0, -1, 1) * 0.55).toFixed(2); } }); return c; };

    // where a name points: "man.footR", "chair", "nerve.kneesideR" or [x, y, z]
    const several = (q) => Array.isArray(q) && typeof q[0] === 'string', boxOf = (q) => { const B = new THREE.Box3(); for (const s of q) { const [n, p] = s.split('.'), a = cast[n]; if (a.kind === 'person') { const at = find(s)(); if (p) B.expandByPoint(at); else { const y = a.obj.getWorldPosition(V()); B.expandByPoint(y).expandByPoint(y.clone().add(V(0, 1.8, 0))).expandByPoint(at.clone().add(V(0.3, 0, 0.2))).expandByPoint(at.clone().add(V(-0.3, 0, -0.2))); } } else if (a.kind === 'thing') { const o = p && (a.M?.part?.(p) || a.obj.getObjectByName(p)); if (o) B.union(ownBox(o)); else partsIn(a).forEach(([, b]) => B.union(b)); } else B.expandByPoint(find(s)()); } if (B.isEmpty()) throw new Error(`"look": nothing to frame in ${JSON.stringify(q)} (scene ${si + 1})`); return B; };
    const find = (q) => { if (several(q)) { q.forEach((s) => find(s)); return () => boxOf(q).getCenter(V()); } if (Array.isArray(q)) return () => V(...q); const [n, p] = String(q).split('.'), a = cast[n]; if (!a) throw new Error(`nobody called "${n}" in scene ${si + 1}: ${Object.keys(cast)}`);
      if (a.kind === 'person') { const k = p || 'body'; if (!a.P.has(k)) a.P.at(k); return () => a.P.at(k); } if (a.kind === 'fibre') return () => cast[a.c.of].P.at(p || a.c.path[a.c.path.length >> 1]);
      if (a.kind === 'organ') return () => cast[a.c.of].P.at('organ:' + a.c.part); if (a.kind === 'spray') return find(a.c.at);
      if (p) { const o = a.M?.part?.(p) || a.obj.getObjectByName(p); if (!o) throw new Error(`"${q}": no part named "${p}"`); return () => o.getWorldPosition(V()); }
      return () => V(0, a.mid || 0, 0).applyMatrix4(a.obj.matrixWorld); };
    /** "size": "fit": just far enough to see the whole thing or part, in all its states */
    const fit = (q, [az, el]) => { const [n, p] = String(q).split('.'), a = cast[n]; if (a?.kind !== 'thing') return a?.kind === 'person' ? 2.1 : 1; const o = p && a.M?.part?.(p), B = new THREE.Box3(); for (const k of o ? [0] : [0, 1, 2]) { a.M?.update?.(k, 0); a.obj.updateMatrixWorld(true); if (o) B.copy(ownBox(o)); else partsIn(a).forEach(([, b]) => B.union(b)); } return far(B, [az, el]); };
    const far = (B, [az, el]) => { const z = B.getSize(V()); const c = Math.abs(Math.cos(az * Math.PI / 180)), s = Math.abs(Math.sin(az * Math.PI / 180)), e = el * Math.PI / 180; return Math.max((z.y * Math.cos(e) + (z.x * s + z.z * c) * Math.abs(Math.sin(e))) * 1.4, (z.x * c + z.z * s) * 2, 0.05); };
    const atmoKeys = [], camKeys = [], hits = [], tags = [], bigs = [], cuts = [], slows = [], splits = [], calls = [];
    /** slow motion: the scene's own clock runs slow, then catches up; voice, captions and camera keep real time */
    const warp = (t) => { for (const q of slows) { const u = t - q.t; if (u > 0 && u < q.d) return q.t + u * q.r; if (u >= q.d && u < 2 * q.d) return q.t + q.d * q.r + (u - q.d) * (2 - q.r); } return t; };
    S.beats.forEach((b, bi) => {
      const li = b.say ? line++ : null, start = li == null ? (T.lines[line - 1]?.end ?? 0) : L(li), id = `scene ${si + 1} beat ${bi + 1}`;
      if (b.atmosphere) atmoKeys.push({ t: start, name: b.atmosphere });
      const when = (e) => { let t = start; if (typeof e.on === 'number') t += e.on; else if (e.on) { if (li == null) throw new Error(`${id}: "on" needs "say"`); t = Wd(e.on, li) - 0.05; } return Math.max(0, t + (e.delay || 0)); };
      const cams = b.cam ? [].concat(b.cam) : [];
      const doIt = (e, t, now) => {
        const [n, p] = String(e.who).split('.'), a = cast[n]; if (!a) throw new Error(`${id}: nobody called "${n}". Cast: ${Object.keys(cast)}`);
        const v = VERBS[a.kind][e.act]; if (!v) throw new Error(`${id}: ${n} can't "${e.act}". ${a.kind} can: ${Object.keys(VERBS[a.kind])}`);
        const ev = { ...e, part: e.part || p }; if (e.act === 'move') ev.to = ev.to.length === 2 ? [ev.to[0], 0, ev.to[1]] : ev.to; if (e.act === 'pose' && !POSES[e.to]) throw new Error(`${id}: pose "${e.to}"? Use ${Object.keys(POSES)}`);
        if (e.act === 'colour' && a.kind === 'person' && !partsOf(ev.part)) throw new Error(`${id}: part "${ev.part}" can't take a colour. Use ${REGIONS}, legs, body`);
        const cut = now ? null : cuts.find((q) => Math.abs(q - t) < 0.09); if (cut != null && ['open', 'reveal', 'close', 'letgo', 'clear', 'hide'].includes(e.act)) { t = cut; now = true; }   // a change that belongs to a cut is finished when the new picture appears
        if (e.act === 'travel') ev.along = cast[e.along]?.M;
        if (e.act === 'pinch' && typeof e.toward === 'string') { ev.toward = cast[e.toward]?.M; if (!ev.toward || cast[e.toward].c.is !== 'gut') throw new Error(`${id}: "toward": "${e.toward}" is not a "gut" in this scene`); }
        if (e.act === 'swallow' && cast[e.bead]?.kind !== 'thing') throw new Error(`${id}: "swallow" needs "bead": the name of a thing in this scene`); if (e.act === 'swallow') ev.bead = cast[e.bead];
        v[1](a, ev, t, now ? 0 : e.over ?? v[0]); const au = [].concat(VERB_SFX[a.kind + '.' + e.act] || []), s = e.sfx === false || ((now || e.over === 0) && typeof e.sfx !== 'string') ? null : typeof e.sfx === 'string' ? e.sfx : au[0];
        if (s && (typeof e.sfx === 'string' || !cues.some((c) => Math.abs(c.t - t) < 0.12))) cues.push(heard({ t, type: s, gain: e.gain ?? (typeof e.sfx === 'string' ? 0.5 : au[1] ?? 0.5) }, () => (a.obj ? a.obj.getWorldPosition(V()) : find(e.who.includes('.') || a.kind !== 'person' ? e.who : n)())));
      };
      cams.forEach((c, i) => { const o = camKeys[camKeys.length - 1] || {}, look = c.look ?? o.look, from = c.from ?? o.from ?? 'front-left', ft = Array.isArray(from) ? from : FROM[from]; if (!ft) throw new Error(`${id}: camera from "${from}"? Use ${Object.keys(FROM)} or [degrees round, degrees up]`);
        const size = c.size ?? o.size ?? 'medium', h = size === 'fit' ? (several(look) ? 1 : fit(look, ft)) : typeof size === 'number' ? size : SIZES[size]; if (!h) throw new Error(`${id}: camera size "${size}"? Use ${Object.keys(SIZES)}`);
        const first = bi === 0 && i === 0, t = first ? -99 : Math.max(0, when(c) - (c.cut ? 0 : c.on ? 0.35 : 0.25)); if (c.cut && !first) { cuts.push(t); allCuts.push(t); }   // a cut lands with the actions of its own moment, never before them
        camKeys.push({ look, from, size, fn: find(look), az: ft[0], el: ft[1], h, t, dur: c.cut ? 0 : c.over ?? 1.3, cut: !!c.cut, push: c.push === true ? 0.02 : c.push ?? 0.02, shift: c.shift || [0, 0], move: c.move, eye: c.eye ? find(c.eye) : null, chase: !!c.chase, id }); if (c.move) moveAt(c.move, 0);
        if (c.eye && !c.cut && !first) throw new Error(`${id}: a camera with "eye" starts with "cut": true`);
        if (c.set && !c.cut && !first) throw new Error(`${id}: "set" belongs to a camera with "cut": true`); for (const e of c.set || []) doIt(e, t, true); });
      if (b.say) { const t0 = when({}) - 0.1, open = topCaps[topCaps.length - 1]; if (open) open[1] = Math.min(open[1], t0); if (b.captions === 'top') topCaps.push([t0, Infinity]); }
      for (const e of b.do || []) doIt(e, when(e));
      if (b.slow) { const q = typeof b.slow === 'string' ? { on: b.slow } : b.slow; slows.push({ t: when(q), d: q.for ?? 1, r: q.rate ?? 0.3 }); }
      if (b.split) { const q = b.split, t = when(q), ft = Array.isArray(q.from) ? q.from : FROM[q.from || 'front-left']; if (!q.with || !ft) throw new Error(`${id}: "split" needs "with" (what the lower half shows) and a known "from"`); const look = q.with, size = q.size ?? 'medium', h = size === 'fit' ? fit(look, ft) : typeof size === 'number' ? size : SIZES[size]; if (!h) throw new Error(`${id}: split size "${size}"? Use ${Object.keys(SIZES)}`); splits.push({ t, e: t + (q.for ?? 3), fn: find(look), az: ft[0], el: ft[1], h, labels: q.labels }); }
      for (const q of [].concat(b.callout || [])) { const t = when(q); calls.push({ t, e: t + (q.for ?? 2), text: q.text || '', fn: find(q.at) }); }
      for (const s of b.sfx || []) cues.push(heard({ t: when(s), type: s.play, gain: s.gain ?? 0.5, ...(s.dur ? { dur: s.dur } : {}), ...(s.pan != null ? { pan: s.pan } : {}) }, s.from && s.pan == null ? find(s.from) : null));
      if (b.hit) { const q = typeof b.hit === 'string' ? { on: b.hit } : b.hit, t = when(q); hits.push({ t, k: q.amount ?? 1, squash: q.squash }); allHits.push(t); gapAt.push({ si, t, squash: q.squash }); if (q.play !== false) cues.push({ t, type: q.play || 'blast', gain: q.gain ?? 0.8 }); }   // the camera jolts and a heavy sound lands
      if (b.tag) { const q = typeof b.tag === 'string' ? { text: b.tag } : b.tag, t = when(q); tags.push({ t, e: t + (q.for ?? 2.6), text: q.text }); }   // a small note at the top: the source, a size, a date
      for (const q of [].concat(b.big || [])) { const t = when(q); bigs.push({ ...q, t, e: t + (q.for ?? 1.6) }); if (q.count) for (let i = q.count[0]; i <= q.count[1] && q.tick !== false; i++) cues.push({ t: t + (i - q.count[0]) / Math.max(1, q.count[1] - q.count[0] + 1) * (q.over ?? 1.5), type: 'mechanical-switch-light', gain: 0.3 }); }   // a number or a counter written large
      for (const q of [].concat(b.music || [])) cues.push({ t: when(q), type: 'music', level: q.level ?? 1, ...(q.play ? { play: q.play } : {}) });   // the score follows the story
      if (b.quiet) cues.push({ t: when(b.quiet === true ? {} : b.quiet), type: 'drop', dur: b.quiet.for ?? 1.2 });
    });
    if (!camKeys.length) throw new Error(`scene ${si + 1} has no camera: the first beat needs "cam"`);
    for (const a of Object.values(cast)) {
      if (a.kind === 'fibre') { a.c.path.forEach((p) => find(`${a.c.of}.${p}`)); a.ph = [0]; for (let i = 1; i < (T.dur + 2) * 30; i++) a.ph.push(a.ph[i - 1] + a.tr.rate.at(i / 30) / 30); }
      if (a.kind === 'thing') { a.turned = [0]; a.flowed = [0]; for (let i = 1; i < (T.dur + 2) * 30; i++) { a.turned.push(a.turned[i - 1] + a.tr.run.at((i - 0.5) / 30) / 30); a.flowed.push(a.flowed[i - 1] + a.tr.flow.at((i - 0.5) / 30) * 1.6 / 30); } }
      if (a.kind === 'person') { a.dist = [0]; for (let i = 1; i < (T.dur + 2) * 30; i++) { const p = a.tr.pos.at(i / 30), q = a.tr.pos.at((i - 1) / 30); const th = a.tr.turn.at(i / 30) * Math.PI / 180; a.dist.push(a.dist[i - 1] + ((p[0] - q[0]) * Math.sin(th) + (p[2] - q[2]) * Math.cos(th)) / a.P.S); } }
    }
    const sample = (arr, t) => { const f = clamp(t, 0, T.dur + 1.9) * 30, i = Math.floor(f); return arr[i] + ((arr[i + 1] ?? arr[i]) - arr[i]) * (f - i); };
    const move = (a, t) => a.M?.update?.(a.tr.fill.at(t), t, sample(a.turned, t), a.tr.flow.at(t), sample(a.flowed, t));   // what a thing does inside itself: its marks ("tract.hole") are right only after this

    if (F.loop && si === F.scenes.length - 1) for (const a of Object.values(cast)) if (a.kind === 'thing') for (const k of ['turned', 'flowed']) { const end = sample(a[k], T.dur); a[k] = a[k].map((v) => v - end); }

    /** a place on the skin, moved out with any swelling there */
    const onSkin = (name, t) => { const q = find(name)(), [n, p] = String(name).split('.'), o = cast[n]; if (o?.kind !== 'person') return q; for (const [w, s] of Object.entries(o.sw)) { const c = o.P.at(w), k = s.k.at(t), d = c.distanceTo(o.P.at(p || 'body')); if (Math.abs(k) < 1e-4) continue; const out = c.clone().sub(o.P.at(/^neck/.test(w) ? 'neck' : 'head')); out.y = 0; q.addScaledVector(out.normalize(), k * Math.exp(-(d * d) / (s.size * s.size))); } return q; };
    // carried: once the jaws are shut a thing leaves its own path and moves only as much as the jaws do, until they open. "from": what it is taken out of. "join": things gripped together close up until they touch
    const taken = {}, halfOf = (n) => (cast[n].half ||= cast[n].c.radius ?? Math.min(...new THREE.Box3().setFromObject(cast[n].obj, true).getSize(V()).toArray()) / 2);
    const isOpen = (o, t) => { const m = [o.M?.parts?.[0], o.M].find((x) => x?.val); return m ? m.val('tear', t) > 0.3 : !o.tr.fill.k.length || o.tr.fill.at(t) > 0.3; };   // torn, else filled open (a lid), else never shut
    for (const a of Object.values(cast)) if (a.grips) {
      a.grips.sort((x, y) => x.t - y.t); const lets = (q) => Math.min(...(a.lets || []).filter((l) => l > q.t), 1e9);
      for (const q of a.grips) {
        for (const n of [...q.who, ...(q.from ? [q.from] : [])]) if (!cast[n]?.obj) throw new Error(`"grab" or "from": "${n}" is not a thing in the cast`);
        const own = q.who.map((n) => cast[n].tr.pos.at.bind(cast[n].tr.pos)); let base = null, mid, tight = 1;
        const start = () => { base = own.map((f) => V(...f(q.t))); mid = base.reduce((o, p) => o.add(p), V()).divideScalar(base.length); if (q.join) { const r = base.flatMap((p, i) => base.slice(i + 1).map((o, j) => (halfOf(q.who[i]) + halfOf(q.who[i + 1 + j])) / p.distanceTo(o))); tight = Math.min(1, ...(r.length ? [Math.max(...r)] : [])); } };
        q.who.forEach((n, i) => { if (q.from) (taken[q.from] ||= {})[n] = Math.min(taken[q.from]?.[n] ?? 1e9, q.t);
          cast[n].tr.pos.at = (x) => { if (x < q.t) return own[i](x); if (!base) start(); const d = V(...a.tr.pos.at(Math.min(x, lets(q)))).sub(V(...a.tr.pos.at(q.t))); return base[i].clone().sub(mid).multiplyScalar(1 + (tight - 1) * io(clamp(d.length() / 0.06))).add(mid).add(d).toArray(); }; });
      }
      if (a.M.tips) a.M.group.userData.probe = () => {   // the grip that is on, else the next one, else the last
        const t = window.__t, q = a.grips.find((g) => t < lets(g)) || a.grips[a.grips.length - 1], tips = a.M.tips.map((o) => o.getWorldPosition(V())), far = (n) => { const b = new THREE.Box3().setFromObject(cast[n].obj, true); return Math.min(...tips.map((p) => b.distanceToPoint(p))); };
        return { bead: q.who.join('+'), tip_to_bead_m: +Math.max(0, ...q.who.map(far)).toFixed(4), grip: +(1 - clamp(a.tr.fill.at(t))).toFixed(3), opening: q.from ? isOpen(cast[q.from], t) : false,
          events: a.grips.flatMap((g) => [{ name: 'grip', t: +g.t.toFixed(3) }, ...g.who.flatMap((n) => (cast[n].falls || []).filter((f) => f.land > g.t).map((f) => ({ name: 'tray', t: +f.land.toFixed(3) })))]) };
      };
    }
    for (const [n, out] of Object.entries(taken)) if (cast[n].M?.travel) {   // what was taken out no longer rides in the tube: no shade on its wall, no pull, not in its probe
      const M = cast[n].M, update = M.update, probe = M.group.userData.probe; let riders = null;
      M.update = (fill, t) => { update(fill, t); if (!(t >= Math.min(...Object.values(out)))) return; riders ||= probe().travellers.map((q) => q.name);
        riders.slice(0, 2).forEach((r, i) => { if (t >= out[r]) for (const p of M.parts) p.uniforms.uBeads.value[i].w *= 1 - clamp((t - out[r]) / 0.25); }); for (const o of M.group.children) if (o.children[0]?.userData.extra) o.visible = false; };
      M.group.userData.probe = () => { const p = probe(); return { ...p, travellers: p.travellers.filter((q) => !(window.__t >= out[q.name])) }; };
    }
    // where everybody and everything stands at time t (no colours, tubes or sprays)
    const stand = (t) => {
      window.__t = t;   // breathing and blinks read the time here
      for (const a of Object.values(cast)) if (a.kind === 'person' || a.kind === 'thing') {
        const p = a.tr.pos.at(t), tn = a.tr.turn.at(t) * Math.PI / 180; a.obj.position.set(...p); a.obj.rotation.set(0, tn, 0);
        if (a.c.orbit) { const o = a.c.orbit, u = Math.min(t, a.away ?? 1e9) - at0, w = (o.speed ?? 0.05) * Math.PI * 2, th = (o.start ?? 0) * Math.PI / 180 + w * u, r = o.r ?? 1, k = Math.cos((o.lean ?? 60) * Math.PI / 180), m = Math.sin((o.lean ?? 60) * Math.PI / 180), s = Math.max(0, t - (a.away ?? 1e9)) * w * r, x = r * Math.cos(th) - s * Math.sin(th), y = r * Math.sin(th) + s * Math.cos(th); a.obj.position.set(p[0] + x, p[1] + y * k, p[2] - y * m); }   // "at" is the middle; after "fly" it goes straight on at the same speed
        if (a.kind === 'thing') { const k = a.tr.show.at(t) * a.tr.size.at(t), sh = a.tr.shake.at(t); a.obj.visible = k > 0.005; a.obj.scale.setScalar(a.M?.fade ? Math.max(0.6 + 0.4 * k, 1e-3) : Math.max(k, 1e-3)); a.obj.rotation.z = a.tr.tilt.at(t) * Math.PI / 180 + 0.03 * sh * Math.sin(t * 31); a.obj.position.x += 0.004 * sh * Math.sin(t * 37); a.spinner.rotation.y = a.tr.spin.k.length ? t * a.tr.spin.at(t) * Math.PI * 2 : 0; }
        if (a.falls) { const f = [...a.falls].reverse().find((q) => q.go && q.start <= t && !a.tr.pos.k.some((k) => k.t > q.start && k.t <= t));
          if (f) { const u = f.d > 0 ? Math.min(1, (t - f.start) / f.d) : 1, p0 = f.go, p1 = f.end, fast = f.H - f.near, s = t - (f.land - f.slowmo);
            const k = (f.slowmo && s > 0 ? fast + f.near * Math.min(1, s / f.slowmo) : fallen(u * f.T, f.drag)) / f.H, across = f.slowmo && s > 0 ? 1 : u; a.obj.position.set(p0.x + (p1.x - p0.x) * across, p0.y + (p1.y - p0.y) * k, p0.z + (p1.z - p0.z) * across);
            if (t > f.land && f.bounce > 0) { const [y, w] = hop(t - f.land, f.up, f.floor - p1.y, f.bounce); const o = f.away || (f.stay ? V() : V(0.58, 0, 0.81)); a.obj.position.set(p1.x + 0.43 * o.x * w * Math.min(1, f.up), p1.y + y, p1.z + 0.43 * o.z * w * Math.min(1, f.up)); }
            if (t > f.land && f.sink) a.obj.position.y -= f.sink * (1 - (1 - Math.min(1, (t - f.land) / f.sunk)) ** 2);   // goes in at the speed it came with and is braked to a stop
            a.obj.rotation.x += f.tumble * Math.PI * 2 * (Math.min(t, f.land) - f.start) * (1 - io((t - f.land) / 0.25)); } }
        if (a.broke && t >= a.broke.t) a.obj.visible = false;
        for (const q of hits) if (q.squash === a.n && t > q.t && t < q.t + 0.6) { const u = t - q.t, s = 1 - 0.18 * Math.exp(-u * 7) * Math.sin(u * 24); a.obj.scale.y *= s; a.obj.scale.x /= Math.sqrt(s); a.obj.scale.z /= Math.sqrt(s); }   // struck: it gives, then springs back
        a.obj.updateMatrixWorld(true);
      }
      for (const a of Object.values(cast)) if (a.kind === 'person') {
        const d = sample(a.dist, t), get = (n) => (typeof POSES[n] === 'function' ? POSES[n](d) : POSES[n]), P = { ...a.tr.pose.at(t, mixPose, get, act) }; for (const k in LATE) P[k] = a.tr.pose.at(t, mixPose, (n) => get(n)[k], act, LATE[k]);
        // feet never slide: out of a walk they step to their place one after the other, and in a turn they step round
        { const m = a.tr.pose.mix(t, act), wk = clamp(m.reduce((s, [n, w]) => s + (n === 'walk' ? w : 0), 0)), rest = [...m].reverse().find(([n]) => n !== 'walk'); if (Math.abs(P.tilt) < 0.05) { P.ankle = { ...P.ankle }; P.toe = { ...P.toe };
          const q = a.tr.turn.k.findIndex((k) => t >= k.t && t < k.t + k.dur), T1 = a.tr.turn.k[q], was = q > 0 ? a.tr.turn.k[q - 1].v : a.tr.turn.v0, D = T1 ? T1.v - was : 0, n = Math.ceil(Math.abs(D) / 40), body = T1 ? io((t - T1.t) / T1.dur) : 0, x = body * n;
          for (const s of ['R', 'L']) { const first = s === 'R' ? 0 : 1;
            if (wk > 0 && wk < 1 && rest) { const k = io(clamp(2 * (1 - wk) - first)); P.ankle[s] = mixPose(POSES.walk(d).ankle[s], get(rest[0]).ankle[s], k); P.ankle[s][1] += 0.05 * Math.sin(Math.PI * k); }
            if (n && wk < 0.5) { const u = clamp(2 * (x % 1) - first), th = ((Math.floor(x) + io(u)) / n - body) * D * Math.PI / 180, rot = (v) => [v[0] * Math.cos(th) + v[2] * Math.sin(th), v[1], v[2] * Math.cos(th) - v[0] * Math.sin(th)]; P.ankle[s] = rot(P.ankle[s]); P.toe[s] = rot(P.toe[s]); P.ankle[s][1] += 0.05 * Math.sin(Math.PI * u) ** 2; } } } }
        const br = a.tr.breath.at(t); P.flutter = a.tr.flutter.at(t); P.lean += br > 0 ? -0.07 * br : -0.3 * br; P.nod += br > 0 ? -0.16 * br : -0.14 * br;   // breath: 1 = chest full, head back; -1 = thrown forward
        for (const j of a.jolts) { const u = t - j.t; if (u > 0 && u < j.d) { const w = io(u / 0.12) * (1 - io((u - 0.12) / (j.d - 0.12))) * j.k; P.nod += 0.25 * w; P.lean -= 0.06 * w; } }
        a.obj.rotation.x = P.tilt; a.obj.rotation.z = Math.abs(P.tilt) < 0.05 ? 0.012 * Math.sin(t * 0.55 + a.n.length) : 0; const h = a.P.at('head'), h0 = a.obj.worldToLocal(h.clone()), lookTo = (q) => { if (!q) return [0, 0]; const v = a.obj.worldToLocal(find(q)()).sub(h0); const back = clamp((v.z / Math.hypot(v.x, v.z) + 0.9) / 0.6); return [io(back) * clamp(Math.atan2(v.x, v.z), -1.4, 1.4), clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.7, 0.75)]; };
        const turnTo = (ease) => a.tr.look.mix(t, ease).reduce((o, [q, w]) => lookTo(q).map((v, i) => o[i] + v * w), [0, 0]), look = turnTo(io), eyes = turnTo((x) => io(x * 2.2)).map((v, i) => clamp(v - look[i], -0.45, 0.45));   // the eyes get there first
        const touch = ['R', 'L'].flatMap((hand) => { let sum = 0; const m = a.tr['touch' + hand].mix(t); m.sort((x, y) => (x[0] ? 1 : 0) - (y[0] ? 1 : 0)); return m.map(([to, w]) => { sum += w; return to && { hand, how: to.how, k: w / sum, sides: () => ['wingL', 'wingR'].map((q) => cast[to.to.split('.')[0]].P.at(q)), at: () => { const o = onSkin(to.to, t); if (to.how === 'press') { const h = a.P.at('shoulder' + hand).setY(o.y); o.addScaledVector(o.clone().sub(h).normalize(), 0.0045 * Math.sin(t * 9) - 0.002); } return o; } }; }).filter(Boolean); });
        const faces = (least) => a.tr.face.mix(t, io, least).reduce((o, [n, w]) => ({ ...o, [n]: (o[n] || 0) + w }), {});
        a.P.pose(P, faces(0), t, look, touch, eyes, faces(0.45));
      }
      for (const a of Object.values(cast)) if (a.kind === 'thing' && a.c.stick) { const to = find(a.c.stick)(); if (a.c.is === 'arrow') a.flat = { to, at: a.obj.position.clone(), q: a.obj.quaternion.clone() }; a.obj.position.add(to); a.obj.updateMatrixWorld(true); }   // rides on a place on someone; its own "at" is the distance from there
    };
    /** an arrow on a thing stands flat to the lens, its "at" along the picture's right and up: two of one size look the same size. Call it once the camera is where it stays */
    const faceArrows = () => { for (const a of Object.values(cast)) if (a.flat) { a.obj.position.copy(a.flat.at).applyQuaternion(cam.quaternion).add(a.flat.to); a.obj.quaternion.copy(cam.quaternion).multiply(a.flat.q); a.obj.updateMatrixWorld(true); } };
    /** how fast things go, 0 (under 1 m/s) to 1 (9 m/s): drives the air and the speed lines. Looks ahead where a cut lies just behind */
    const speeds = (t) => { const L = Object.values(cast).filter((a) => a.kind === 'thing' && (a.c.is === 'airflow' || a.falls.length)); if (!L.length) return; const D = 0.02, ahead = t < D || allCuts.some((c) => warp(c) > t - D && warp(c) <= t + 1e-6), at = (u) => { stand(u); return L.map((a) => a.obj.position.clone()); }, p = at(ahead ? t : t - D), q = at(ahead ? t + D : t); L.forEach((a, i) => (a.fast = clamp((p[i].distanceTo(q[i]) / D - 1) / 8))); };
    /** where each fall ends and what each broken thing looks like, worked out once, in time order */
    let settled = false;
    const settle = () => {
      if (settled) return; settled = true;
      const all = Object.values(cast).flatMap((a) => [...a.falls.map((f) => ({ t: f.land, a, f })), ...(a.broke ? [{ t: a.broke.t, a, b: a.broke }] : [])]).sort((x, y) => x.t - y.t || (x.b ? 1 : -1));
      for (const { t, a, f, b } of all) {
        if (b) { stand(t - 0.001); move(a, t); a.obj.visible = true; b.P = shatter(a.obj, b, sc); continue; }
        for (let pass = 0; pass < 2; pass++) {   // twice: a head that watches the thing fall moves with it
          stand(t);
          const box = new THREE.Box3().setFromObject(a.obj, true), off = V(a.obj.position.x - (box.min.x + box.max.x) / 2, a.obj.position.y - box.min.y, a.obj.position.z - (box.min.z + box.max.z) / 2);
          const from = V(...(f.from || a.tr.pos.at(Math.max(0, f.land - (f.over || 1))))); let end, floor = off.y;
          if (!f.onto) end = V(from.x, floor, from.z);
          else if (Array.isArray(f.onto)) end = V(...f.onto).add(off);
          else { const [n, p] = String(f.onto).split('.'), o = cast[n]; if (!o) throw new Error(`"onto": "${f.onto}" is not in the cast`); if (o.kind === 'thing' && !p) { move(o, t); o.obj.updateMatrixWorld(true); const q = new THREE.Box3().setFromObject(o.obj, true); end = V((q.min.x + q.max.x) / 2, q.max.y, (q.min.z + q.max.z) / 2);
            /* on what is really under it, not on the top of its box */ const solid = []; o.obj.children.forEach((c) => c.traverseVisible((m) => m.isMesh && solid.push(m))); const [hit] = new THREE.Raycaster(end.clone().setY(q.max.y + 1), V(0, -1, 0)).intersectObjects(solid, false); if (hit) end.y = hit.point.y; end.add(off); } else { end = find(f.onto)().clone();
            if (o.kind === 'person') { const n = end.clone().sub(o.P.at('head')).normalize(), h = box.getSize(V()).multiplyScalar(0.5); f.away = V(n.x, 0, n.z).normalize(); f.tumble = Math.round(f.tumble * 2 * (f.over || 1)) / 2 / (f.over || 1); end.addScaledVector(n, h.multiply(n).length()).add(V().subVectors(a.obj.position, box.getCenter(V()))); } else end.add(off); } }   // on the skin, touching it from outside, right way up as it lands
          const H = from.y - end.y; if (H <= 0.001) throw new Error(`${a.n} cannot fall: it starts at ${from.y.toFixed(2)} m, not above where it lands (${end.y.toFixed(2)} m). Give "from" or a higher "at"`);
          f.near = f.slowmo ? Math.min(f.near, H * 0.9) : 0; const T0 = fallTime(H - f.near, f.drag), d = f.over || T0; Object.assign(f, { go: from, end, floor: f.stay ? end.y : FLOOR.includes(S.world?.is || 'studio') ? floor : -1e3, H, T: T0, d, start: f.land - f.slowmo - d, sunk: clamp(2 * f.sink / (f.slowmo ? f.near / f.slowmo : (fallen(T0, f.drag) - fallen(T0 - 0.02, f.drag)) / 0.02), 0.12, 0.8), up: Math.min(f.onto ? 0.8 : 1.3, f.bounce * (fallen(T0, f.drag) - fallen(T0 - 0.02, f.drag)) / 0.02) });
        }
      }
    };
    const pose = (real) => {
      settle(); const t = warp(real); steady(real); W.tick?.(t); speeds(t); stand(t);
      for (const a of Object.values(cast)) if (a.kind === 'thing') {
        if (a.M?.blow) { a.M.blow(a.fast); a.obj.visible = a.obj.visible && a.fast > 0; }
        if (a.notes) for (const p of new Set(a.notes.map((q) => q.part))) a.M.write(p, a.notes.filter((q) => q.part === p && q.t <= t).pop()?.to);
        if (a.M?.fade) a.M.fade.opacity = 0.4 * clamp(a.tr.show.at(t) * a.tr.size.at(t)); move(a, t);
        if (a.broke?.P) { const w = t - a.broke.t; a.broke.P.group.visible = w >= 0; if (w >= 0) flyBits(a.broke.P, w); }
        const q = a.tr.tint.at(t); for (const m of a.mats) { m.color.copy(m.userData.c).lerp(new THREE.Color(q[0], q[1], q[2]), q[3]); m.emissive.copy(m.userData.e).add(new THREE.Color(q[0] * q[4], q[1] * q[4], q[2] * q[4])); }
      }
      for (const a of Object.values(cast)) if (a.kind === 'person') {
        Object.entries(a.sw).forEach(([p, w], i) => a.P.swell(i < 4 ? i : i + 2, a.P.at(p), w.size, w.k.at(t, lerpN, (x) => x, over), /^neck|^windpipe/.test(p) ? 1 : 0)); { const q = a.pops.find((x) => t >= x.t && t < x.e), D = 0.3;   // two lumps take turns: one swells while the other sinks
          for (const s of [0, 1]) { const x = t / D + s / 2, n = Math.floor(x) * 2 + s, r = (k) => { const v = Math.sin(n * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v) - 0.5; }; if (q) a.P.swell(4 + s, a.P.at(q.part).add(V(0.055 * r(1), 0.012 + 0.03 * r(2), 0).applyQuaternion(a.obj.quaternion)), 0.0075, 0.0052 * q.k * Math.sin(Math.PI * (x % 1)) ** 2 * clamp((q.e - t) / 0.1), 1); else a.P.swell(4 + s, V(), 1, 0); } }
        for (const r of REGIONS) { const q = a.tr['tint.' + r].at(t); a.P.tint(r, { r: q[0], g: q[1], b: q[2] }, q[3], q[4]); }
        a.P.open(a.P.at(a.tr.openAt.now(t)), a.tr.open.at(t), a.tr.mask.at(t), a.tr.bones.at(t)); { const o = a.tr.revealAt.now(t), x = o.inside && o.inside !== 'gut' && o.inside !== 'bones' ? cast[o.inside] : null; if (o.inside && o.inside !== 'gut' && o.inside !== 'bones' && x?.kind !== 'thing' && x?.kind !== 'organ') throw new Error(`"reveal": "inside": "${o.inside}" is not "gut", "bones", or a thing or organ in this scene`); if (x?.kind === 'organ') x.O.g.userData.organ = true; a.veiled = a.tr.reveal.at(t) > 0.004 && x?.kind === 'organ' ? x.O : null;
          a.P.reveal(a.tr.reveal.at(t), t, { part: o.part, inside: x ? (x.kind === 'organ' ? x.O.g : x.obj) : o.inside, spot: o.spot }); }
        a.P.bubbles(a.tr.air.at(t), t);
        if (a.c.gloves) a.P.gloves(COLORS[a.c.gloves] || a.c.gloves, 0.135);
        const k = a.tr.pins.at(t); a.pins.forEach((m) => (m.visible = k > 0.01)); if (k > 0.01) { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), pts = a.P.skin(a.pinPart, a.NP, 3); a.pins.forEach((m) => { m.count = Math.min(a.NP, pts.length); });
          pts.forEach((s, i) => { const h = Math.sin(i * 12.9898) * 43758.5453, r = h - Math.floor(h), ph = (t * (1.7 + r * 1.6) + r * 7) % 1, out = ph < 0.15 ? 0.03 * (1 - ph / 0.15) ** 2 : ph < 0.75 ? 0 : 0.03 * io((ph - 0.75) / 0.25), on = i / pts.length < k ? clamp((s.n.y + 0.25) * 6) : 0; q.setFromUnitVectors(V(0, 1, 0), s.n); M.compose(s.p.clone().addScaledVector(s.n, out - 0.008), q, V(on, on, on)); a.pins.forEach((m) => m.setMatrixAt(i, M)); }); a.pins.forEach((m) => (m.instanceMatrix.needsUpdate = true)); }
      }
      // skin gives way under a finger: pinched nostrils close, a pressed place dents
      for (const a of Object.values(cast)) if (a.kind === 'person') for (const hand of ['R', 'L']) for (const [to, w] of a.tr['touch' + hand].mix(t)) { if (!to) continue; const k = clamp((w - 0.8) / 0.2), [n, p] = to.to.split('.'), o = cast[n]; if (k <= 0 || o?.kind !== 'person') continue;
        if (to.how === 'pinch') { o.P.swell(4, o.P.at('nostrilL'), 0.011, -0.0042 * k); o.P.swell(5, o.P.at('nostrilR'), 0.011, -0.0042 * k); } else if (to.how === 'press') o.P.swell(4, o.P.at(p || 'body'), 0.016, -0.007 * k * (0.75 + 0.25 * Math.sin(t * 7))); }
      for (const a of Object.values(cast)) if (a.kind === 'organ') { const k = a.tr.show.at(t), bt = a.tr.beat.at(t), w = Math.sin(t * a.rate * Math.PI * 2), q = a.tr.tint.at(t), m = a.O.mat; a.O.g.visible = k > 0.01 && (cast[a.c.of].veiled === a.O || a_open(cast[a.c.of], t) && cast[a.c.of].tr.mask.at(t)[a.O.region] > 0.5); a.O.g.scale.copy(a.O.g.userData.s0).multiplyScalar(k * a.tr.size.at(t) * (1 + 0.06 * bt * w)); m.color.copy(m.userData.c0).lerp(new THREE.Color(q[0], q[1], q[2]), q[3]); m.emissive.copy(m.userData.e0).multiplyScalar(m.userData.i0).add(new THREE.Color(q[0], q[1], q[2]).multiplyScalar(q[4])); m.emissiveIntensity = 1; a.O.g.updateMatrixWorld(true); }
      for (const a of Object.values(cast)) if (a.kind === 'spray') { const o = find(a.c.at)(), of = cast[String(a.c.at).split('.')[0]], q = a.tr.tint.at(t), d = a.c.to ? find(a.c.to)().sub(o) : V(...(a.c.dir || [0, 0, 1])).applyQuaternion(of && of.obj ? of.obj.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion()); if (a.c.off) o.add(V(...a.c.off)); if (a.lamp) { a.lamp.position.copy(o).add(V(0, 0.35, 0.1)); a.lamp.intensity = 6 * a.tr.rate.at(t) * (1 + 0.16 * Math.sin(t * 9.1) + 0.1 * Math.sin(t * 14.3 + 1)); } a.S.update(o, d.normalize(), (x) => (x < 0 && !a.c.on ? 0 : a.tr.rate.at(x)), t, new THREE.Color(q[0], q[1], q[2]), Math.max(-1e9, ...a.since.filter((x) => x <= t)), !!a.c.on); }
      for (const a of Object.values(cast)) if (a.kind === 'fibre') {
        const P = cast[a.c.of].P, pts = a.c.path.map((n) => P.at(n)), si2 = a.c.path.indexOf(a.sq), curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = curve.getLengths(400), tot = len[400], uAt = (i) => i / (pts.length - 1);
        const s = { rate: a.tr.rate.at(t), jet: clamp(a.tr.tear.at(t) * 400) * (a.c.jet ?? 1), back: a.tr.rate.at(t) < 0, phase: sample(a.ph, t), flow: a.tr.flow.at(t), dead: 1 - clamp(a.tr.flow.at(t)), wild: a.tr.wild.at(t), squeeze: a.tr.squeeze.at(t), at: uAt(Math.max(0, si2)), show: a.tr.show.at(t), size: a.tr.size.at(t), bulge: a.tr.bulge.at(t), tear: a.tr.tear.at(t), side: V(...a.side).normalize().applyQuaternion(cast[a.c.of].obj.getWorldQuaternion(new THREE.Quaternion())) }, tq = a.tr.tint.at(t); if (tq[3] > 0.01) s.color = '#' + new THREE.Color(a.F.D.color).lerp(new THREE.Color(tq[0], tq[1], tq[2]), tq[3]).getHexString(); a.F.update(pts, s, t); for (const l of a.lungs) l.f.update([P.at('lung' + l.q), P.at('lungs').lerp(P.at('lung' + l.q), 0.3), P.at('lungs').lerp(P.at('windpipelow'), 0.12), P.at('lungs').lerp(P.at('windpipelow'), 0.4)], { ...s, flow: 0, squeeze: 0, tear: 0, bulge: 0 }, t);
        a.extra.forEach((f, i) => { const b = a.c.branches[i], root = P.at(a.c.path[a.c.path.length - 1]), prev = P.at(a.c.path[a.c.path.length - 2]), end = P.at(b); f.update([prev.clone().lerp(root, 0.9), root, root.clone().lerp(end, 0.5).add(V(0, 0.004, 0)), end], { ...s, squeeze: 0, tear: 0, phase: s.phase + i * 0.17 }, t); }); void tot;
      }
    };
    const a_open = (p, t) => p.tr.open.at(t) > 0.02;
    // holds never freeze: a slow push in, 2 % a second. Long jumps pull back on the way, so both ends are in the picture and nothing big flies past the lens
    // the camera has weight: it follows a calmed path of its subject (a second before and after, never across a cut), so a nod does not swing the whole room
    const G = 1 / 20, REACH = 0.6, seen = new Map(), sceneEnd = () => shots[si + 1]?.at ?? T.dur;
    const part = (t) => { let i = 0; camKeys.forEach((k, j) => { if (k.cut && k.t <= t) i = j; }); const j = camKeys.findIndex((k, n) => n > i && k.cut); return { i, from: Math.max(at0, camKeys[i].t), to: (j < 0 ? sceneEnd() : camKeys[j].t) - 1e-3, keys: camKeys.slice(i, j < 0 ? undefined : j).filter((k, n) => !n || k.t <= t) }; };
    const grid = (t, q) => { const o = []; for (let n = Math.ceil((t - REACH) / G); n * G < t + REACH; n++) o.push([clamp(n * G, q.from, Math.max(q.from, q.to)), Math.cos(Math.PI / 2 * (n * G - t) / REACH) ** 2]); return o; };
    const steady = (t) => { const q = part(t); for (const [u] of grid(t, q)) { let m = seen.get(u); if (!m) seen.set(u, (m = new Map())); if (q.keys.every((k) => m.has(k))) continue; stand(u); for (const a of Object.values(cast)) if (a.M?.part) move(a, u); for (const k of q.keys) m.set(k, k.fn()); } };
    const calm = (k, t, q) => { if (k.chase || k.move === 'follow') return k.fn().clone(); const p = V();   // "chase": stays on a fast thing exactly
       let w = 0; for (const [u, x] of grid(t, q)) { p.addScaledVector(seen.get(u).get(k), x); w += x; } return p.multiplyScalar(1 / w); };
    camKeys.forEach((k, i) => { if (k.size !== 'fit' || !several(k.look)) return; const e = Math.min(S.beats.length ? (camKeys[i + 1]?.t ?? k.t + 3) : 0, k.t + 6), at = (t) => { pose(Math.max(0, t)); return far(boxOf(k.look), [k.az, k.el]); }; k.h = Math.max(at(k.t + 0.02), at(e - 0.05)); });   // all of them, at the start and at the end of the shot
    const aim = (t) => { const q = part(t); let c = null; for (const k of q.keys) { const n = camKeys.indexOf(k), m = k.move ? moveAt(k.move, (t - Math.max(k.t, at0)) / Math.max(0.5, (camKeys[n + 1]?.t ?? sceneEnd()) - Math.max(k.t, at0)), si === 0 && n === 0) : { daz: 0, del: 0, h: 1 }, kaz = k.az + m.daz, kel = k.el + m.del, p = calm(k, t, q), x = c && k.dur > 0 ? io((t - k.t) / k.dur) : 1, kh = k.h * m.h * Math.exp(-k.push * clamp(t - Math.max(k.t, at0), 0, 6)); if (!c) { c = { p, az: kaz, el: kel, h: kh, sx: k.shift[0], sy: k.shift[1] }; continue; }
      const far = c.p.distanceTo(p), arch = k.cut ? 0 : Math.max(0, Math.log(Math.min(2.2, far * 1.5) / Math.max(c.h, kh))) * 4 * x * (1 - x); c = { p: c.p.clone().lerp(p, x), az: c.az + ((((kaz - c.az) % 360) + 540) % 360 - 180) * x, el: c.el + (kel - c.el) * x, h: Math.exp(Math.log(c.h) + (Math.log(kh) - Math.log(c.h)) * x + arch), sx: c.sx + (k.shift[0] - c.sx) * x, sy: c.sy + (k.shift[1] - c.sy) * x }; } return c; };
    const place = (t) => {
      const from = flight && t < at0 + FLY ? (flight.pose ||= flight.of(at0 - 1e-3)) : null;   // first, as it moves the lens itself
      const c = aim(t), d = drift(t), az = (c.az + d.daz) * Math.PI / 180, el = (c.el + d.del) * Math.PI / 180, h = c.h * d.h, dist = h / (2 * Math.tan(cam.fov * Math.PI / 360)), look = c.p.clone().add(V(-c.sx * h * Math.cos(az), -(0.07 + c.sy) * h, c.sx * h * Math.sin(az)));
      cam.position.set(look.x + dist * Math.sin(az) * Math.cos(el), Math.max(0.03, look.y + dist * Math.sin(el)), look.z + dist * Math.cos(az) * Math.cos(el)); cam.near = Math.min(0.05, dist * 0.1); cam.far = W.far || 200; cam.updateProjectionMatrix(); cam.lookAt(look); const eye = [...camKeys].reverse().find((q) => q.t <= t)?.eye; if (eye) { cam.position.copy(eye()); cam.near = 0.01; cam.updateProjectionMatrix(); cam.lookAt(look); } cam.rotateX(d.rx); cam.rotateY(d.ry); for (const a of Object.values(cast)) for (const f of a.falls || []) { const k = camKeys.filter((q) => q.t <= t).pop(); if (!f.go || t <= f.start || t >= f.land || !k || !(k.chase || k.look === a.n)) continue; const u = (t - f.start) / Math.max(0.3, f.d), up = Math.min(1, u * 2.5), top = clamp((u - 0.4) * 3), b = 0.0032 * up * (1 - 0.5 * top); cam.rotateX(b * Math.sin(t * 41) + 0.002 * top * Math.sin(t * 9)); cam.rotateZ(b * Math.sin(t * 33 + 1) + 0.004 * top * Math.sin(t * 7)); } for (const q of hits) { const u = t - q.t; if (u > 0 && u < 0.8) { const f = q.k * 0.016 * Math.exp(-u * 6) * (1 - io(u / 0.8)); cam.rotateX(f * Math.sin(u * 34)); cam.rotateY(-f * Math.sin(u * 27)); cam.rotateZ(f * 0.5 * Math.sin(u * 23)); } } cam.updateMatrixWorld(true); faceArrows();
      const b = h > 6 ? h * 0.8 : clamp(h * 0.8, 0.35, 3), away = b > 3 ? b * 1.5 : 4, K = W.key; K.target.position.copy(c.p); K.position.copy(c.p).add(V(-2.4, 2.9, 1.9).applyAxisAngle(V(0, 1, 0), W.follow ? az : 0).normalize().multiplyScalar(away)); Object.assign(K.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 0.5, far: b > 3 ? away * 2.2 : 9 }); K.shadow.camera.updateProjectionMatrix(); K.target.updateMatrixWorld(true);
      if (F.loop && opening && si === F.scenes.length - 1 && !part(T.dur - 0.01).keys.some((k) => k.chase)) {   // glide into the camera of the first frame over the end of the last shot
        const from = Math.max(part(T.dur - 0.01).from, T.dur - 1.6), x = io(clamp((t - from) / (T.dur - from), 0, 1));
        if (x > 0) { cam.position.lerp(opening.position, x); cam.quaternion.slerp(opening.quaternion, x); cam.near += (opening.near - cam.near) * x; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); faceArrows(); return { ...c, h: h + (opening.h - h) * x, dist: dist + (opening.dist - dist) * x }; }
      }
      if (from && from.position.distanceTo(cam.position) < 4 * Math.max(dist, from.dist)) {   // too far apart would be a whip pan: then it stays a cut
        const x = easeCubic(clamp((t - at0) / FLY, 0, 1)); cam.position.lerpVectors(from.position, cam.position.clone(), x); cam.quaternion.slerpQuaternions(from.quaternion, cam.quaternion.clone(), x); cam.updateMatrixWorld(true); faceArrows();
      }
      return { ...c, h, dist };
    };
    const firstCam = [].concat(S.beats[0]?.cam || [])[0], FLY = 0.8;
    const flight = last && !S.enter && !firstCam?.cut && last.world === JSON.stringify(S.world || {}) ? { of: last.of, pose: null } : null;
    last = { world: JSON.stringify(S.world || {}), of: (t) => { pose(t); const c = place(t); return { position: cam.position.clone(), quaternion: cam.quaternion.clone(), dist: c.dist }; } };
    if (F.loop && si === 0) { pose(0); const c = place(0); opening = { position: cam.position.clone(), quaternion: cam.quaternion.clone(), near: cam.near, h: c.h, dist: c.dist }; }
    /** split screen: the middle half of this camera on top, the middle half of a second one below */
    const half = document.createElement('canvas');
    const second = (sp, lens, blit) => {
      const cv = ctx.canvas, W2 = cv.width, H2 = cv.height; half.width = W2; half.height = H2 / 2; const x = half.getContext('2d'); x.drawImage(cv, 0, H2 / 4, W2, H2 / 2, 0, 0, W2, H2 / 2);
      const p = sp.fn(), az = (sp.az + drift(t).daz) * Math.PI / 180, el = (sp.el + drift(t).del) * Math.PI / 180, d = sp.h / (2 * Math.tan(cam.fov * Math.PI / 360)); cam.position.set(p.x + d * Math.sin(az) * Math.cos(el), Math.max(0.03, p.y + d * Math.sin(el)), p.z + d * Math.cos(az) * Math.cos(el)); cam.near = Math.min(0.05, d * 0.1); cam.updateProjectionMatrix(); cam.lookAt(p); cam.updateMatrixWorld(true); faceArrows();
      if (atm?.soft() || sprays.some((a) => a.S.mesh.visible)) softDepth(E.renderer, sc, cam); E.render(sc, cam, { ...lens, focus: d }); blit();
      const low = document.createElement('canvas'); low.width = W2; low.height = H2 / 2; low.getContext('2d').drawImage(cv, 0, H2 / 4, W2, H2 / 2, 0, 0, W2, H2 / 2);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(half, 0, 0); ctx.drawImage(low, 0, H2 / 2); ctx.fillStyle = '#fff'; ctx.fillRect(0, H2 / 2 - 4, W2, 8);
      (sp.labels || []).slice(0, 2).forEach((s, i) => { ctx.font = `900 ${W2 * 0.06}px Inter`; ctx.textAlign = 'center'; ctx.lineWidth = W2 * 0.012; ctx.strokeStyle = '#14161C'; ctx.strokeText(s, W2 / 2, H2 * (i ? 0.56 : 0.08)); ctx.fillText(s, W2 / 2, H2 * (i ? 0.56 : 0.08)); }); ctx.restore(); place(lens.t);
    };
    const flat = (p) => { const v = p.clone().project(cam); return [(v.x + 1) * 540, (1 - v.y) * 960]; };
    /** drawn over the picture: a ring and a named line on a part, dust where something is struck */
    const marks = (t, sp) => {
      for (const q of calls) if (t >= q.t && t < q.e) { const [x, y] = flat(q.fn()), k = io(Math.min((t - q.t) / 0.25, (q.e - t) / 0.2, 1)), r = 46 + 7 * Math.sin((t - q.t) * 7), tx = x < 540 ? x + 190 : x - 190, ty = Math.max(150, y - 190);
        ctx.save(); ctx.globalAlpha = k; ctx.lineCap = 'round'; for (const [w, col] of [[14, '#14161C'], [7, '#FFD52E']]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + Math.sign(tx - x) * r * 0.7, y - r * 0.7); ctx.lineTo(x + (tx - x) * k, y + (ty - y) * k); ctx.stroke(); }
        if (q.text) { ctx.font = '900 54px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = Math.min(520, ctx.measureText(q.text).width), cx = Math.max(w / 2 + 40, Math.min(1040 - w / 2, tx)); ctx.lineWidth = 16; ctx.lineJoin = 'round'; ctx.strokeStyle = '#14161C'; ctx.strokeText(q.text, cx, ty - 40, 520); ctx.fillStyle = '#fff'; ctx.fillText(q.text, cx, ty - 40, 520); } ctx.restore(); }
      // the name of an arrow, past its tail: inside the picture and clear of the captions
      for (const a of Object.values(cast)) if (a.c.is === 'arrow' && a.c.label && a.obj.visible) {
        const m = a.spinner.children[0], up = sp ? 480 : 0, [x0, y0] = flat(m.localToWorld(V())), [x, y1] = flat(m.localToWorld(V(0, 1, 0))), y = y1 - up, n = Math.hypot(x - x0, y1 - y0) || 1, dx = (x - x0) / n, dy = (y1 - y0) / n; if (Math.min(x, x0) > 1080 || Math.max(x, x0) < 0 || Math.min(y, y0 - up) > 1920 || Math.max(y, y0 - up) < 0) continue;
        ctx.save(); ctx.globalAlpha = clamp(a.obj.scale.x * 4); ctx.font = '900 54px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineCap = ctx.lineJoin = 'round'; const w = Math.min(520, ctx.measureText(a.c.label).width), high = window.__capY?.(t) != null, [lo, hi] = sp ? [230, 900] : high ? [560, 1500] : [150, 1180], off = 56 + Math.abs(dx) * w / 2 + Math.abs(dy) * 30, tx = clamp(x + dx * off, w / 2 + 40, 1040 - w / 2), ty = clamp(y + dy * off, lo, hi);
        const ex = clamp(x, tx - w / 2, tx + w / 2), ey = clamp(y, ty - 34, ty + 34), l = Math.hypot(ex - x, ey - y); if ((tx - x) * dx + (ty - y) * dy > 40) for (const [q, col] of [[9, '#14161C'], [4, '#fff']]) { ctx.lineWidth = q; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x + (ex - x) * 6 / l, y + (ey - y) * 6 / l); ctx.lineTo(ex, ey); ctx.stroke(); }
        ctx.lineWidth = 14; ctx.strokeStyle = '#14161C'; ctx.strokeText(a.c.label, tx, ty, 520); ctx.fillStyle = '#fff'; ctx.fillText(a.c.label, tx, ty, 520); ctx.restore(); }
      // a small glint where a small thing lands: the touch itself is too small to see. Speed lines while the camera rides a fall
      const on = [...camKeys].reverse().find((q) => q.t <= t) || camKeys[0];
      for (const a of Object.values(cast)) for (const f of a.falls || []) {
        const chasing = on.chase || on.look === a.n;
        if (chasing && f.go && t > f.start && t < f.land && a.fast > 0) { const v = a.fast; ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round';
          for (let i = 0; i < 26; i++) { const r = (i * 0.618034) % 1, x = i % 2 ? 40 + 330 * r : 1040 - 330 * r, len = (90 + 260 * ((i * 0.37) % 1)) * v, y = 1920 - ((t * (2200 + 1400 * r) + i * 331) % 2300); ctx.globalAlpha = 0.16 * v * (0.5 + r); ctx.lineWidth = 3 + 4 * r; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke(); } ctx.restore(); }
        const u = t - f.land; if (!f.onto || !f.end || u < 0 || u > 0.16) continue; if (new THREE.Box3().setFromObject(a.obj, true).getSize(V()).length() >= 0.15) continue;
        const [x, y] = flat(f.end); ctx.save();
        ctx.globalAlpha = 1 - u / 0.16; ctx.fillStyle = '#FFF4D6'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const g = i * Math.PI / 4, r = i % 2 ? 3 : 18; ctx.lineTo(x + Math.cos(g) * r, y + Math.sin(g) * r); } ctx.fill(); ctx.restore(); }
      for (const q of hits) { const u = t - q.t, a = q.squash && cast[q.squash]; if (!a || u <= 0 || u > 0.6) continue; const b = new THREE.Box3().setFromObject(a.obj, true); if (b.getSize(V()).length() < 0.15) continue;   // a tiny thing raises no dust
        ctx.save(); ctx.fillStyle = '#E9E2D6'; for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, v = (i * 0.618) % 1, [x, y] = flat(V(s < 0 ? b.min.x : b.max.x, b.min.y, b.max.z)), k = 1 - Math.exp(-u * 7); ctx.globalAlpha = 0.5 * (1 - u / 0.6); ctx.beginPath(); ctx.arc(x + s * (20 + 150 * v) * k, y - (8 + 60 * ((v * 7) % 1)) * k + 40 * u * u, 8 + 26 * v * k, 0, 7); ctx.fill(); } ctx.restore(); }
    };
    if (S.atmosphere) atmoKeys.unshift({ t: at0, name: S.atmosphere });
    const atm = atmosphere(W, atmoKeys, S.world?.light ?? 1), sprays = Object.values(cast).filter((a) => a.kind === 'spray' && a.S.D.soft);
    let drawn = false;
    shots.push({ scene: sc, id: `S${String(si + 1).padStart(2, '0')}`, at: at0, note: S.beats.map((b) => b.see).filter(Boolean).join(' / '), transition: si && S.enter && S.enter !== 'wipe' ? { type: S.enter, dur: 0.4 } : undefined, draw(lt, d, t, blit) {
      if (!drawn) { drawn = true; this.draw(lt, d, t, () => {}); }   // the first drawing of a scene comes out slightly different (some positions settle in it): do it twice, so slices join
      const late = Math.max(t - 0.07, Math.min(t, allCuts.filter((c) => c <= t + 1e-6).pop() ?? 0)), people = Object.values(cast).filter((a) => a.kind === 'person'); pose(late); const was = people.map((a) => a.P.headTurn()); pose(t); people.forEach((a, i) => a.P.hairSway(was[i]));   // hair follows the head a moment late
      const c = place(t); W.aimKey?.(c.p, c.h); for (const a of Object.values(cast)) { a.recut?.(); for (const g of Object.values(a.glows || {})) g.set(...g.k.at(t)); } const lens = { bloom: 0.28, bloomThreshold: 0.9, focus: c.dist, ao: W.ao ?? 0.85, aperture: S.sharp ? 0 : clamp(0.0006 / c.h, 0.0003, 0.0022), maxblur: 0.007, vignette: (MOOD[S.world?.mood] || MOOD.none)[1], grain: 0.012, warm: (MOOD[S.world?.mood] || MOOD.none)[0], aoRadius: clamp(c.h * 0.12, 0.02, 0.2), t }; if (atm) atm.apply(t, c.p, c.h, c.dist, lens); else basePost(); for (const a of Object.values(cast)) a.M?.prepass?.(E.renderer, cam); if (atm?.soft() || sprays.some((a) => a.S.mesh.visible)) softDepth(E.renderer, sc, cam); E.render(sc, cam, lens); blit(); const sp = splits.find((q) => t >= q.t && t < q.e && !allCuts.some((c) => c > q.t + 0.1 && c <= t)); if (sp) second(sp, lens, blit); marks(t, sp); for (const q of tags) if (t > q.t && t < q.e) { const k = io(Math.min((t - q.t) / 0.25, (q.e - t) / 0.25)); ctx.save(); ctx.globalAlpha = k; ctx.font = '800 56px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(q.text).width + 72; ctx.fillStyle = 'rgba(12,26,38,0.72)'; ctx.beginPath(); ctx.roundRect(540 - w / 2, 236 - 48 - 12 * (1 - k), w, 96, 48); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(q.text, 540, 238 - 12 * (1 - k)); ctx.restore(); } window.__badge = false; for (const q of bigs) if (t >= q.t && t < q.e) { if (!q.gauge) window.__badge = true; drawBig(q, t, q.at && cast[q.at] && flat(cast[q.at].obj.getWorldPosition(V()))); } } });
    // telemetry.js: what is on screen, and where the lens is
    teles.push((t) => { if (t < at0 || t >= sceneEnd()) return null; pose(t); place(t); for (const a of Object.values(cast)) a.recut?.(); return frameTelemetry(E.renderer, sc, cam, Object.values(cast), (a) => find(a.c.at)(), t, si); });
    camLogs.push((t) => { if (t < at0 || t >= sceneEnd()) return null; pose(t); const c = place(t), aim = cam.position.clone().add(cam.getWorldDirection(V()).multiplyScalar(c.dist)).toArray(); return { position: cam.position.toArray(), lookAt: aim, target: aim, fov: cam.fov, scene: si }; });
    for (const a of Object.values(cast)) if (a.kind === 'thing') alone[a.n] ||= (t) => { pose(t); return describe(a); };
    /** how far apart the things are at the moment of a hit: 0 = they touch */
    for (const g of gapAt.filter((q) => q.si === si && q.gap === undefined)) g.measure = () => {
      pose(g.t); const vis = Object.values(cast).filter((a) => a.kind === 'thing' && (a.obj.visible || a.broke)), box = (a) => { if (a.broke && g.t >= a.broke.t - 0.05) { const was = a.obj.visible; a.obj.visible = true; a.obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(a.obj, true); a.obj.visible = was; return b; } return new THREE.Box3().setFromObject(a.obj, true); };
      const movers = vis.filter((a) => a.falls.some((f) => Math.abs(f.land - g.t) < 0.3) || a.tr.pos.k.some((k) => k.t <= g.t + 0.1 && k.t + k.dur >= g.t - 0.3)), people = Object.values(cast).filter((a) => a.kind === 'person'); let best = null;
      for (const m of movers) {   /* nothing was coming: a heavy moment, not a collision */ if (m.kind !== 'thing') continue; const B = box(m), say = (gap, to) => { if (!best || gap < best.gap) best = { gap, a: m.n, b: to }; };
        for (const o of vis) if (o !== m) { const C2 = box(o), d = V(Math.max(0, B.min.x - C2.max.x, C2.min.x - B.max.x), Math.max(0, B.min.y - C2.max.y, C2.min.y - B.max.y), Math.max(0, B.min.z - C2.max.z, C2.min.z - B.max.z)); say(d.length(), o.n); }
        for (const o of people) for (const p of ['forehead', 'crown', 'shouldertopL', 'shouldertopR', 'chest', 'handL', 'handR']) say(B.distanceToPoint(o.P.at(p)), o.n + '.' + p);
        if (FLOOR.includes(S.world?.is || 'studio')) say(Math.max(0, B.min.y), 'floor'); }
      return { t: +g.t.toFixed(2), ...(best ? { ...best, gap: +best.gap.toFixed(3) } : { gap: null }) };
    };
    /** joints of every person: film.py look checks them */
    rigs.push((t) => { if (t < at0 || t >= sceneEnd()) return null; settle(); const u = warp(t); stand(u); return Object.values(cast).filter((a) => a.kind === 'person').map((a) => ({ who: a.n, t, ...a.P.rig(), walks: a.tr.pose.now(u) === 'walk' })); });
    // for motion_check.py: where the camera, heads, hands and things are, in picture heights
    probes.push((t) => { if (t < at0 || t >= sceneEnd()) return null; pose(t); const c = place(t), o = { t, h: c.h, camera: cam.position.toArray(), aim: cam.position.clone().add(cam.getWorldDirection(V()).multiplyScalar(c.dist)).toArray() }; for (const a of Object.values(cast)) for (const [n, f] of a.kind === 'person' ? ['head', 'handR', 'handL'].map((n) => [a.n + '.' + n, () => a.P.at(n)]) : a.kind === 'thing' && a.obj.visible && a.tr.show.at(t) > 0.5 ? [[a.n, find(a.n)]] : []) { const p = f().project(cam); if (Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && p.z < 1) o[n] = [p.x / 2 * 9 / 16, p.y / 2]; } return o; });
    // for film_check: is the thing the camera looks at really in view, big enough and not hidden behind a prop?
    report.push((t) => { if (t < at0 || (si < F.scenes.length - 1 && t >= L(line0(F, si + 1)) - 0.06)) return null; pose(t); const c = place(t), p = c.p.clone().project(cam), hidden = []; const ray = new THREE.Raycaster(cam.position, c.p.clone().sub(cam.position).normalize(), 0.01, c.dist * 0.96);
      const k = [...camKeys].reverse().find((q) => q.t <= t) || camKeys[0]; const look = k.look; for (const a of Object.values(cast)) if (a.kind === 'thing' && a.obj.visible && !Array.isArray(look) && !String(a.c.stick || '').startsWith(String(look).split('.')[0] + '.') && !camKeys.some((k) => String(k.look).split('.')[0] === a.n && k.t <= t) && ray.intersectObject(a.obj, true).some((q) => !q.object.material.transparent)) hidden.push(a.n);  const [who, part] = String(k.look).split('.'), body = cast[who], shut = /^(windpipe|windpipelow|throatback|nosein|mouthin|lungs|organ)/.test(part || '') && body?.P && body.P.U.uOpenR.value < 0.02; const things = Object.values(cast).filter((a) => a.obj), seenNow = things.filter((a) => { if (!a.obj.visible) return false; const q = find(a.n)().project(cam); return Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && q.z < 1; }).map((a) => a.n);
      const solid = things.filter((a) => a.kind === 'thing' && a.obj.visible), boxes = new Map(things.map((a) => [a, new THREE.Box3().setFromObject(a.obj, true)]));
      const air = FLOOR.includes(S.world?.is || 'studio') ? solid.filter((a) => !a.c.stick && !a.c.orbit && !['water', 'fog', 'stream', 'crowd', 'airflow'].includes(a.c.is) && boxes.get(a).min.y > 0.08 && !things.some((b) => b !== a && boxes.get(a).clone().expandByScalar(0.03).intersectsBox(boxes.get(b)))).map((a) => a.n) : [];
      const cut = solid.filter((a) => a.M?.list).flatMap((a) => a.M.list().filter((q) => q.is === 'label' && q.o.visible).map((q) => { const bx = new THREE.Box3().setFromObject(q.o, true), xs = [bx.min.x, bx.max.x].flatMap((x) => [bx.min.z, bx.max.z].map((z) => V(x, (bx.min.y + bx.max.y) / 2, z).project(cam))), lo = Math.min(...xs.map((v) => v.x)), hi = Math.max(...xs.map((v) => v.x)), y = xs[0].y; return lo < 1 && hi > -1 && Math.abs(y) < 0.9 && (lo < -1.02 || hi > 1.02) && hi - lo < 4 ? a.n : null; })).filter(Boolean);
      const where = {}, big = {}; for (const a of things) { if (a.kind === 'thing' && !a.obj.visible) continue; const bx = boxes.get(a), z = bx.getSize(V()); where[a.n] = (a.kind === 'person' ? a.P.at('head') : bx.getCenter(V())).toArray().map((v) => +v.toFixed(3)); if (a.kind === 'thing' && a.c.is !== 'stream' && a.c.is !== 'airflow') big[a.n] = +Math.max(z.x, z.y, z.z).toFixed(4); }
      return { camera: cam.position.toArray(), where, big, air, cut: [...new Set(cut)], under: S.world?.is === 'sea' ? solid.filter((a) => boxes.get(a).max.y < 0).map((a) => a.n) : [], low: FLOOR.includes(S.world?.is || 'studio') ? things.filter((a) => a.kind === 'thing' && a.obj.visible && !a.c.stick).flatMap((a) => lowParts(a)) : [], sees: seenNow, away: things.filter((a) => !seenNow.includes(a.n)).map((a) => a.n + (a.obj.visible ? '' : ' (hidden)')), at: c.p.toArray().map((v) => +v.toFixed(2)), t, world: S.world?.is || 'studio', look: k.look, shut: !!shut, x: +p.x.toFixed(2), y: +p.y.toFixed(2), h: +c.h.toFixed(2), hidden, moving: t - k.t < k.dur, touch: Object.values(cast).filter((a) => a.kind === 'person').flatMap((a) => (a.P.contact || []).filter((q) => q.k > 0.97).map((q) => ({ who: a.n, how: q.how, mm: +(q.gap * 1000).toFixed(1), wide: +(q.width * 1000).toFixed(1) }))), d: +c.dist.toFixed(3), cam: cam.position.toArray().map((v) => +v.toFixed(3)) }; });
  });
  allCuts.push(...shots.map((s) => s.at)); allCuts.sort((a, b) => a - b);
  /** captions move up out of the way for a beat with "captions": "top" */
  // or by themselves, when a head would be behind them
  const dodge = new Map(), headLow = (t) => { if (!dodge.has(t)) { const o = probe(t + 0.05); dodge.set(t, !!o && Object.entries(o).some(([k, v]) => k.endsWith('.head') && Math.abs(v[1] + 0.195) < 0.08 && Math.abs(v[0]) < 0.25)); } return dodge.get(t); };
  window.__capY = (t) => (topCaps.some(([a, b]) => t >= a && t < b) || headLow(t) ? 430 : null);
  /** "enter": "wipe": a dark shape passes close to the lens and the scene changes behind it */
  window.__wipe = (t) => { for (const s of wipes) { const u = (t - s + 0.2) / 0.4; if (u > 0 && u < 1) { const x = -1700 + 4300 * u; ctx.save(); const g = ctx.createLinearGradient(x, 0, x + 1500, 0); g.addColorStop(0, 'rgba(12,14,20,0)'); g.addColorStop(0.18, '#0C0E14'); g.addColorStop(0.82, '#0C0E14'); g.addColorStop(1, 'rgba(12,14,20,0)'); ctx.fillStyle = g; ctx.fillRect(x, 0, 1500, 1920); ctx.restore(); } } };
  /** motion blur must not mix two pictures: a sub-frame stays on its own side of a cut */
  window.__sameShot = (t, u) => { for (const c of allCuts) if (c > Math.min(t, u) && c <= Math.max(t, u)) return t; return u; };
  const probe = (t) => probes.map((f) => f(t)).find(Boolean) || null;
  /** how many moments to mix into one picture: one where little moves, up to n where something flies past */
  window.__blur = (t, fps, n) => { const a = probe(t), b = probe(window.__sameShot(t, t + 0.5 / fps)); let far = 0; for (const k in a) if (Array.isArray(a[k]) && b?.[k]) far = Math.max(far, Math.hypot(...a[k].map((v, i) => v - b[k][i])) / (k === 'camera' || k === 'aim' ? a.h : 1)); return clamp(Math.ceil(far / 0.002), 1, n); };
  const first = (list, t) => { for (const f of list) { const o = f(t); if (o) return o; } return null; };
  window.__film = { telemetry: (ts) => ts.map((t) => first(teles, t)).filter(Boolean), cameraLog: (fps) => Array.from({ length: Math.round(T.dur * fps) }, (_, i) => first(camLogs, i / fps) || first(camLogs, i / fps - 0.07)), gaps: () => gapAt.map((g) => g.measure?.()), scenes: () => shots.map((q) => q.at), probe, rig: (t) => rigs.map((f) => f(t)).find(Boolean) || [], alone: (n, t) => alone[n]?.(t) || null, hits: () => allHits, casters: (i, t) => { shots[i].draw(0, 0, t, () => {}); const o = []; shots[i].scene.traverseVisible((m) => m.isMesh && m.castShadow && o.push([m.name, m.material.name || m.material.type, m.geometry.attributes.position.count])); return o; }, cuts: () => allCuts.filter((c, i) => c > 0 && c - (allCuts[i - 1] ?? -9) > 0.02), report: (t) => report.map((f) => f(t)).find(Boolean) || null, list: () => ({ verbs: Object.fromEntries(Object.entries(VERBS).map(([k, v]) => [k, Object.keys(v)])), poses: Object.keys(POSES), worlds: WORLD_NAMES, things: [...Object.keys(SHAPES), ...Object.keys(MODELS)], colors: Object.keys(COLORS), sizes: Object.keys(SIZES), from: Object.keys(FROM) }) };
  void Le; return { shots, cues };
}
const line0 = (F, si) => F.scenes.slice(0, si).reduce((n, s) => n + s.beats.filter((b) => b.say).length, 0);
