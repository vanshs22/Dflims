// Places made here, not photographed: a workshop, open land, sea, a city street. Also water in a tank and a crowd.
// Each world returns { scene, key, tick?(t) } like the ones in film.js. The middle (a few metres around 0, 0, 0) is always flat at y = 0, so people and things can stand there.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { look } from './objects.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (c) => new THREE.Color(c), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const hash = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => hash(a * 1.31 + b * 57.7, 3); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
const hills = (x, z) => noise(x, z) * 0.55 + noise(x * 2.1 + 9, z * 2.1) * 0.27 + noise(x * 4.7, z * 4.7 + 5) * 0.13 + noise(x * 11, z * 11) * 0.05;

/** light from all round as a picture: value(direction) -> [r, g, b], where 1 is white and lamps are far above it. Metal only looks like metal when it has such things to mirror */
function surroundings(value, W = 256, H = 128) {
  const d = new Uint16Array(W * H * 4), v = V(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const th = (j + 0.5) / H * Math.PI, ph = (i + 0.5) / W * Math.PI * 2; v.set(-Math.sin(th) * Math.cos(ph), -Math.cos(th), Math.sin(th) * Math.sin(ph)); const c = value(v); d.set([...c.map((q) => THREE.DataUtils.toHalfFloat(q)), THREE.DataUtils.toHalfFloat(1)], (j * W + i) * 4); }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
function sun(sc, color, power, rim, rimPower) { const k = new THREE.DirectionalLight(color, power); k.position.set(-2.4, 2.9, 1.9); k.castShadow = true; const r = new THREE.DirectionalLight(rim, rimPower); r.position.set(2.2, 2.4, -2.2); sc.add(k, k.target, r); return k; }
const many = (geo, mat, n, put) => { const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); const c = put(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (c) m.setColorAt(i, c); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };

let shopLight;
/** a machine hall: long lamps overhead, big windows, dark corners. "color": wall, "floor" */
function workshop(w) {
  const sc = new THREE.Scene(), strip = (x, a, b, s) => smooth(a - s, a, x) * (1 - smooth(b, b + s, x));
  shopLight ||= surroundings((v) => { const az = Math.atan2(v.x, v.z) * 57.3, el = Math.asin(clamp(v.y, -1, 1)) * 57.3, dark = 0.05 + 0.12 * clamp(v.y + 0.35); let k = dark; if (v.y > 0.2) for (const x of [-1.1, -0.1, 0.9]) k += 3.4 * strip(v.x / v.y, x, x + 0.22, 0.05) * strip(Math.abs(v.z / v.y), -1, 2.2, 0.1); k += 3 * strip(az, -118, -68, 3) * strip(el, -4, 38, 3) * (Math.abs((az + 93) % 17) < 1 ? 0.2 : 1) + 2.6 * strip(az, 74, 104, 4) * strip(el, -6, 44, 4); return v.y < -0.1 ? [0.11, 0.105, 0.1] : [k, k * 1.01, k * 1.04]; });
  const wall = C(w.color || '#3F5563'), back = -(w.depth || 3.2); sc.environment = shopLight; sc.environmentIntensity = 0.75; sc.background = wall.clone().multiplyScalar(0.5); sc.fog = new THREE.Fog(wall.clone().multiplyScalar(0.55), 7, 26);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = z > back + 0.3 && y > 0.01; sc.add(m); return m; };
  const floor = add(new THREE.PlaneGeometry(26, 26), look('concrete', w.floor || '#6C7072'), 0, 0, 0); floor.rotation.x = -Math.PI / 2; floor.material.roughness = 0.55; for (let i = -5; i <= 5; i++) { const l = add(new THREE.PlaneGeometry(0.012, 26), new THREE.MeshStandardMaterial({ color: '#4A4E50', roughness: 1 }), i * 1.6 + 0.8, 0.001, 0); l.rotation.x = -Math.PI / 2; l.castShadow = false; }
  add(new THREE.PlaneGeometry(26, 8), new THREE.MeshStandardMaterial({ color: wall, roughness: 0.85 }), 0, 4, back); add(new THREE.BoxGeometry(26, 0.9, 0.03), new THREE.MeshStandardMaterial({ color: wall.clone().multiplyScalar(0.62), roughness: 0.6 }), 0, 0.45, back + 0.01); add(new THREE.BoxGeometry(26, 0.03, 0.04), new THREE.MeshStandardMaterial({ color: '#E0B23A', roughness: 0.5 }), 0, 0.92, back + 0.02);
  const iron = look('iron', '#4B555D'), pipe = look('steel'); for (const x of [-4.2, -1.9, 1.7, 4]) { add(new THREE.BoxGeometry(0.22, 7, 0.05), iron, x, 3.5, back + 0.12); add(new THREE.BoxGeometry(0.05, 7, 0.2), iron, x, 3.5, back + 0.1); }
  for (const [y, r] of [[2.35, 0.055], [2.52, 0.035], [2.64, 0.035]]) { const p = add(new THREE.CylinderGeometry(r, r, 26, 24), pipe, 0, y, back + 0.24); p.rotation.z = Math.PI / 2; }
  const lamp = new THREE.MeshBasicMaterial({ color: '#F4F8FF' }); for (const x of [-3, 0.2, 3.4]) add(new THREE.BoxGeometry(1.5, 0.05, 0.12), lamp, x, 3.35, back + 0.8).castShadow = false;
  return { scene: sc, key: sun(sc, '#FFF1DE', 2.7, '#BFDcff', 2.2), ao: 0.9 };
}

const LAND = {   // ground, high ground, sky at the horizon, sky above, sun strength
  grass: ['#5E8C3A', '#7C8A5A', '#CFE6F2', '#4E93D6', 3.2], desert: ['#D9A766', '#B9783F', '#F6DDB6', '#5AA0DA', 3.6], snow: ['#B9C6D3', '#7D8A97', '#BFD0DE', '#6A9CC8', 2.2], rock: ['#8B8378', '#6D665E', '#CBD8E0', '#6C9CC4', 3], mars: ['#B65A32', '#8A3F22', '#E5B48E', '#B98968', 2.8], moon: ['#8D8D8F', '#6E6E70', '#050608', '#020203', 4.2], lava: ['#2B2523', '#1A1615', '#6A2A18', '#1B1218', 1.6],
};
function heaven(ground, low, high, day = 1, stars = false) {
  const g = C(ground), a = C(low), b = C(high), S = V(-2.4, 2.9, 1.9).normalize(); return surroundings((v) => { const k = v.y < 0 ? 0 : v.y ** 0.55, c = v.y < 0 ? g.clone().multiplyScalar(0.5).lerp(a, Math.exp(v.y * 30)) : a.clone().lerp(b, k), s = Math.max(0, v.dot(S)); let q = c.toArray().map((x) => x * day + (s ** 900 * 26 + s ** 40 * 0.35) * day); if (stars && v.y > 0 && hash(Math.round(v.x * 170) + Math.round(v.z * 170) * 3.7, Math.round(v.y * 170)) > 0.9985) q = [1, 1, 1]; return q; }, 1024, 512);
}
/** open ground under a sky. "kind": grass desert snow rock mars moon lava. "relief": how high the hills are in metres (far away they rise). "trees", "rocks": how many. "fog" 0..1 */
function land(w) {
  const q = LAND[w.kind || 'grass']; if (!q) throw new Error(`land "${w.kind}"? Use ${Object.keys(LAND)}`); const moon = w.kind === 'moon', sc = new THREE.Scene(), sky = heaven(q[0], w.sky || q[2], w.above || q[3], 1, moon), R = w.relief ?? 6, y = (x, z) => { const d = Math.hypot(x, z); return R * smooth(3, 46, d) * (hills(x * 0.055 + 40, z * 0.055 + 40) * 1.7 - 0.25) + 0.22 * smooth(2, 5, d) * (hills(x * 0.5, z * 0.5) - 0.5); };
  sc.background = sc.environment = sky; sc.environmentIntensity = moon ? 0.15 : 0.8; if (!moon) sc.fog = new THREE.Fog(C(w.sky || q[2]), 12, 150 - 120 * (w.fog ?? 0.25));
  const g = new THREE.PlaneGeometry(130, 130, 240, 240).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = (v) => Math.sign(v) * (Math.abs(v) / 65) ** 1.7 * 65; const x = k(p.getX(i)), z = k(p.getZ(i)); p.setXYZ(i, x, y(x, z), z); }
  g.computeVertexNormals(); const n = g.attributes.normal, a = C(w.color || q[0]), b = C(q[1]); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); a.clone().lerp(b, clamp((0.97 - n.getY(i)) * 7) * 0.9 + 0.35 * (hills(x * 0.7, z * 0.7) - 0.5)).offsetHSL(0, 0, 0.09 * (noise(x * 5, z * 5) - 0.5)).toArray(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = look('concrete', '#FFFFFF'); m.vertexColors = true; const G = new THREE.Mesh(g, m); G.receiveShadow = true; sc.add(G);
  const spot = (i, s, near, far) => { const an = hash(i, s) * 6.283, d = near + (far - near) * hash(i, s + 1) ** 1.4; return [Math.sin(an) * d, Math.cos(an) * d - 2]; }, set = (o, i, s, near, far) => { const [x, z] = spot(i, s, near, far); o.position.set(x, y(x, z), z); o.rotation.y = hash(i, s + 2) * 6.283; };
  let stone = new THREE.IcosahedronGeometry(1, 4); stone.deleteAttribute('uv'); stone.deleteAttribute('normal'); stone = mergeVertices(stone); const sp = stone.attributes.position; for (let i = 0; i < sp.count; i++) { const v = V().fromBufferAttribute(sp, i), k = 0.75 + 0.5 * hills(v.x * 1.6 + 9, v.z * 1.6 + v.y * 1.3 + 9); sp.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k); } stone.computeVertexNormals();
  sc.add(many(stone, look('concrete', '#FFFFFF'), w.rocks ?? 46, (o, i) => { set(o, i, 11, 2.4, 26); const k = 0.05 + 0.5 * hash(i, 14) ** 4; o.scale.set(k * 1.3, k, k); return b.clone().offsetHSL(0, 0, 0.12 * hash(i, 15)); }));
  if ((w.kind || 'grass') === 'grass') sc.add(many(new THREE.ConeGeometry(0.006, 0.13, 3).translate(0, 0.06, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 9000, (o, i) => { set(o, i, 21, 0.25, 9); o.rotation.x = 0.5 * (hash(i, 24) - 0.5); o.rotation.z = 0.5 * (hash(i, 25) - 0.5); o.scale.setScalar(0.5 + hash(i, 26)); return a.clone().offsetHSL(0.03 * (hash(i, 27) - 0.5), 0, 0.12 * (hash(i, 28) - 0.4)); }));
  const T = w.trees ?? (w.kind && w.kind !== 'grass' ? 0 : 26); if (T) { const at = [...Array(T).keys()].map((i) => { const o = new THREE.Object3D(); set(o, i, 31, 6, 40); return [o.position, 0.7 + 0.8 * hash(i, 34)]; }), L = 520, leaf = new THREE.CircleGeometry(0.085, 6).scale(1, 1.7, 1); sc.add(many(new THREE.CylinderGeometry(0.07, 0.13, 1.6, 12).translate(0, 0.8, 0), look('wood', '#6B4A30'), T, (o, i) => { o.position.copy(at[i][0]); o.scale.setScalar(at[i][1]); })); sc.add(many(leaf, new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), T * L, (o, i) => {   // each leaf by itself, on seven round clumps
      const [p2, s] = at[Math.floor(i / L)], k = i % 7, an = k * 2.4 + Math.floor(i / L), v = V(hash(i, 41) - 0.5, hash(i, 42) - 0.5, hash(i, 43) - 0.5).normalize(), r = 0.45 + 0.17 * hash(i, 44), out = k ? 0.5 : 0; o.position.copy(p2).add(V(Math.sin(an) * out + v.x * r, 1.75 + 0.21 * k + v.y * r * 0.8, Math.cos(an) * out + v.z * r).multiplyScalar(s)); o.rotation.set(hash(i, 45) * 6, hash(i, 46) * 6, hash(i, 47) * 6); o.scale.setScalar(s * (0.7 + 0.6 * hash(i, 48))); return C('#5C8F38').offsetHSL(0.04 * (hash(i, 36) - 0.5), 0, 0.1 * (hash(i, 37) - 0.5) + 0.09 * v.y); })); }
  return { scene: sc, key: sun(sc, moon ? '#FFFFFF' : '#FFF0D8', q[4], moon ? '#8899BB' : '#CFE4FF', moon ? 0.2 : 0.9) };
}

const WAVES = [[0.9, 0.35, 1.1, 1], [-0.5, 1.3, 1.5, 0.6], [2.3, 1.1, 2.2, 0.28], [-1.7, 3.1, 2.9, 0.16], [4.4, -2.6, 3.7, 0.09], [6.1, 5.3, 4.6, 0.05]];   // direction x, z, speed, height
const swell = (x, z, t, s = 1) => { let y = 0, dx = 0, dz = 0; for (const [a, b, w, h] of WAVES) { const p = (a * x + b * z) * s + t * w; y += h * Math.sin(p); dx += h * a * s * Math.cos(p); dz += h * b * s * Math.cos(p); } return [y, dx, dz]; };
function ripple(g, height, t, s) { const p = g.attributes.position, n = g.attributes.normal, v = V(); for (let i = 0; i < p.count; i++) { const [y, dx, dz] = swell(p.getX(i), p.getZ(i), t, s); const h = height * Math.exp(-Math.hypot(p.getX(i), p.getZ(i)) / 30); p.setY(i, y * h); v.set(-dx * h, 1, -dz * h).normalize(); n.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = n.needsUpdate = true; }
const watery = (color, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3, ...more });
/** open water with moving waves, its level at y = 0. "waves": height in metres, "color", "sky", "above" */
function sea(w) {
  const sc = new THREE.Scene(), low = w.sky || '#CFE4EE', deep = C(w.color || '#0E4A63'), h = deep.getHSL({}); deep.setHSL(h.h, h.s, Math.min(h.l, 0.2)); const dark = '#' + deep.getHexString();   // water paler than this reads as sky sc.background = sc.environment = heaven(dark, low, w.above || '#3F86C8'); sc.environmentIntensity = 0.9; sc.fog = new THREE.Fog(C(low), 20, 120);
  const g = new THREE.PlaneGeometry(130, 130, 260, 260).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = (v) => Math.sign(v) * (Math.abs(v) / 65) ** 2 * 65; p.setXYZ(i, k(p.getX(i)), 0, k(p.getZ(i))); } const m = new THREE.Mesh(g, watery(dark)); m.frustumCulled = false; m.userData.noAO = true; sc.add(m);
  return { scene: sc, key: sun(sc, '#FFF0D8', 3, '#CFE4FF', 1), tick: (t) => ripple(g, w.waves ?? 0.07, t, 1) };
}

/** a street between houses. "night": true lights the windows. "tall": metres of the highest house, "color" of the walls */
function city(w) {
  const night = !!w.night, sc = new THREE.Scene(), low = w.sky || (night ? '#1B2438' : '#D6E6F0'); sc.background = sc.environment = heaven('#6A6A6C', low, w.above || (night ? '#070B16' : '#5C9AD2'), night ? 0.5 : 1, night); sc.environmentIntensity = night ? 0.5 : 0.8; sc.fog = new THREE.Fog(C(low).multiplyScalar(night ? 0.5 : 1), 25, 120);
  const cv = document.createElement('canvas'), ev = document.createElement('canvas'); cv.width = cv.height = ev.width = ev.height = 512; const x = cv.getContext('2d'), e = ev.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); e.fillStyle = '#000'; e.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = i * 128 + 30, b = j * 128 + 22; x.fillStyle = '#c9c9c9'; x.fillRect(a - 8, b - 8, 84, 100); x.fillStyle = '#26343f'; x.fillRect(a, b, 68, 84); x.fillStyle = '#7d98a8'; x.fillRect(a + 4, b + 4, 28, 36); x.fillRect(a + 36, b + 4, 28, 36); x.fillStyle = '#4b6474'; x.fillRect(a + 4, b + 44, 28, 36); x.fillRect(a + 36, b + 44, 28, 36); x.fillStyle = '#8d8d8d'; x.fillRect(a - 10, b + 88, 88, 8); if (hash(i, j + 40) > 0.45) { e.fillStyle = hash(i, j) > 0.5 ? '#ffcf7a' : '#ffe3b0'; e.fillRect(a, b, 68, 84); } }
  const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }, face = tex(cv), glow = tex(ev), walls = ['#B9674A', '#D8C7A8', '#8E9AA3', '#C99C6B', '#A9B4B0', '#7C5B4C'];
  const block = (a, b, W, D, H, i) => { const g = new THREE.BoxGeometry(W, H, D), u = g.attributes.uv, n = g.attributes.normal; for (let k = 0; k < u.count; k++) { const side = Math.abs(n.getX(k)) > 0.5 ? D : W; if (Math.abs(n.getY(k)) > 0.5) u.setXY(k, 0.01, 0.01); else u.setXY(k, u.getX(k) * Math.round(side / 2.4) / 4, u.getY(k) * Math.round(H / 3) / 4); } const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: w.color || walls[Math.floor(hash(i, 2) * walls.length)], map: face, roughness: 0.8, ...(night ? { emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 1.1 } : {}) })); m.position.set(a, H / 2 + 0.9, b); const foot = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, 0.92, D + 0.12), look('concrete', '#7F7D78')); foot.position.set(a, 0.46, b); foot.receiveShadow = true; sc.add(foot); m.castShadow = m.receiveShadow = true; sc.add(m); const top = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.35, D + 0.4), new THREE.MeshStandardMaterial({ color: '#8b8b88', roughness: 0.9 })); top.position.set(a, H + 0.9, b); sc.add(top); };
  let i = 0; for (const s of [-1, 1]) for (const row of [0, 1]) for (let z = 10; z > -90; i++) { const D = 7 + 6 * hash(i, 1), H = Math.max(7, (w.tall ?? 22) * (0.4 + 0.6 * hash(i, 3)) * (row ? 1.3 : 1)); if (!(w.tower && s < 0 && z > -22 && z - D < 22)) block(s * (10.5 + row * 11 + 0.8 * hash(i, 5)), z - D / 2, 10, D, H, i); z -= D + (hash(i, 6) > 0.75 ? 3 : 0.05); } block(0, -95, 60, 6, (w.tall ?? 22) * 1.4, 99);
  const flat = (W, D, c, a, b, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D), look('concrete', c)); m.position.set(a, h - 0.06, b); m.receiveShadow = true; sc.add(m); }; flat(60, 130, '#4A4D50', 0, -40, 0); for (const s of [-1, 1]) flat(2, 130, '#A3A19B', s * 4.8, -40, 0.12); for (let k = 0; k < 24; k++) flat(0.14, 1.8, '#E8E6DC', 0, 8 - k * 4, 0.004);
  return { scene: sc, key: sun(sc, night ? '#9FB4E8' : '#FFEBD0', night ? 0.8 : 3, '#CFE4FF', night ? 0.6 : 1) };
}

/** a street with a real-size tower at its side: its wall is the plane x = -2.5, its roof edge is there at y = "tall" (200). Floor ledges and window bars stand out, so speed and height can be seen */
function skyscraper(w) {
  const H = w.tall ?? 200, W2 = w.wide ?? 26, face = -2.5, S = city({ ...w, tall: 24, tower: true }), sc = S.scene, floors = Math.round(H / 3.2), step = H / floors;
  sc.fog.near = 140; sc.fog.far = 900;
  // rooms behind the glass, so that something is always rushing past a fast camera: 8 rooms wide, 4 floors high, each its own shade, with blinds
  const rooms = document.createElement('canvas'), x = ((rooms.width = 512), (rooms.height = 512), rooms.getContext('2d'));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const a = i * 64, b = j * 128, r = hash(i, j + 3); x.fillStyle = r > 0.8 ? '#FFDDA0' : r > 0.55 ? '#9FC3D8' : r > 0.25 ? '#4F7590' : '#2C485E'; x.fillRect(a, b, 64, 128); x.fillStyle = 'rgba(240,236,224,0.85)'; x.fillRect(a + 5, b + 5, 54, 10 + 70 * hash(i, j + 17)); x.fillStyle = '#1B2A36'; x.fillRect(a, b, 4, 128); x.fillRect(a + 30, b, 3, 128); x.fillRect(a, b + 100, 64, 4); }
  const panes = new THREE.CanvasTexture(rooms); panes.wrapS = panes.wrapT = THREE.RepeatWrapping; panes.colorSpace = THREE.SRGBColorSpace; panes.anisotropy = 8; panes.repeat.set(W2 / 8, floors / 4);
  const glass = new THREE.MeshPhysicalMaterial({ map: panes, color: w.glass || '#FFFFFF', roughness: 0.12, metalness: 0.25, clearcoat: 1 }), stone = new THREE.MeshStandardMaterial({ color: w.wall || '#C9C2B2', roughness: 0.7 });
  const add = (x, y, z, a, b, c, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); q.position.set(x, y, z); q.receiveShadow = true; sc.add(q); return q; };
  add(face - W2 / 2 - 0.3, H / 2, 0, W2, H, W2, glass);
  sc.add(many(new THREE.BoxGeometry(0.45, 0.55, W2), stone, floors + 1, (o, i) => { o.position.set(face - 0.22, i * step, 0); }));   // a stone band at every floor
  sc.add(many(new THREE.BoxGeometry(0.22, H, 0.3), stone, Math.round(W2 / 2) + 1, (o, i) => { o.position.set(face - 0.12, H / 2, -W2 / 2 + i * 2); }));   // upright bars between windows
  const metal = new THREE.MeshStandardMaterial({ color: '#8D959C', roughness: 0.45, metalness: 0.6 }), rows = Math.min(floors, 90);
  sc.add(many(new THREE.BoxGeometry(0.3, 0.08, 1.7), stone, rows * 4, (o, i) => { o.position.set(face + 0.12, Math.floor(i / 4) * step + 1.05, -3 + (i % 4) * 2); }));   // a sill under every window
  sc.add(many(new THREE.BoxGeometry(0.42, 0.42, 0.7), metal, rows, (o, i) => { o.position.set(face + 0.2, i * step + 0.75, -5 + Math.floor(hash(i, 21) * 6) * 2); }));   // air-conditioner boxes
  sc.add(many(new THREE.BoxGeometry(0.75, 0.2, 5), stone, Math.floor(rows / 6), (o, i) => { o.position.set(face + 0.2, i * 6 * step + 0.1, (i % 2 ? 3 : -3)); }));   // a deeper ledge every few floors
  add(face - W2 / 2 - 0.3, H + 0.15, 0, W2 + 0.3, 0.3, W2 + 0.3, stone); add(face - 0.2, H + 0.75, 0, 0.4, 0.9, W2, stone);   // roof and the low wall at its edge
  const paint = ['#C0392B', '#2E6DB4', '#E0B12E', '#D9D9D9', '#2C3E50'].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 1 })), dark = new THREE.MeshStandardMaterial({ color: '#14161C', roughness: 0.6 });
  for (let i = 0; i < 16; i++) { const x = i % 2 ? 4.2 : 6.8, z = 14 - i * 5.5 - 2 * hash(i, 9); add(x, 0.62, z, 1.8, 0.6, 3.9, paint[i % 5]); add(x, 1.12, z - 0.2, 1.65, 0.5, 2, dark); for (const s of [-1, 1]) for (const e of [-1.3, 1.3]) add(x + s * 0.92, 0.32, z + e, 0.2, 0.64, 0.64, dark); }   // cars, for the size of it all
  for (let i = 0; i < 12; i++) { add(2.6, 2.6, 12 - i * 9, 0.12, 5.2, 0.12, dark); add(2.9, 5.2, 12 - i * 9, 0.7, 0.14, 0.22, dark); }
  return { scene: sc, key: S.key, far: 1500, follow: true };
}
export const LANDS = { workshop, land, sea, city, skyscraper };

/** water in a tank, a lock, a glass: "size" [wide, high, deep] when full, standing on "at". "fill" 0..1 is the level, "waves" height in metres */
export function water({ size = [1, 0.6, 0.6], color = '#2FA3C7', waves = 0.008 } = {}) {
  const [W, H, D] = size, g = new THREE.Group(), n = 60, top = new THREE.PlaneGeometry(W, D, n, Math.max(4, Math.round(n * D / W))).rotateX(-Math.PI / 2), soft = { transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.6, clearcoat: 0, envMapIntensity: 0.45, specularIntensity: 0.25 }, m = watery(color, { ...soft, opacity: 0.8 }), b = watery(color, { ...soft, opacity: 0.42 }), T = new THREE.Mesh(top, m), B = new THREE.Mesh(new THREE.BoxGeometry(W * 0.998, 1, D * 0.998).translate(0, 0.5, 0), b); T.frustumCulled = false; for (const o of [B, T]) { o.userData.noAO = true; o.receiveShadow = o.castShadow = false; o.renderOrder = o === T ? 5 : 4; g.add(o); }
  return { group: g, mats: [m, b], own: true, update(k, t) { const h = Math.max(0.001, H * k); B.scale.y = h; T.position.y = h; g.visible = k > 0.003; ripple(top, waves, t, 6 / Math.max(W, D)); } };
}
/** simple figures in rows, for "how many of us": "count", "gap" metres apart. "fill" 0..1 colours that share of them ("mark") */
export function crowd({ count = 100, gap = 0.42, color = '#C9D2DA', mark = '#E8252B', height = 1.7 } = {}) {
  const g = new THREE.Group(), body = new THREE.LatheGeometry([[0, 0], [0.14, 0], [0.15, 0.03], [0.1, 0.5], [0.17, 0.95], [0.18, 1.2], [0.1, 1.33], [0.05, 1.38], [0.05, 1.42], [0, 1.42]].map(([x, y]) => new THREE.Vector2(x, y)), 28), head = new THREE.SphereGeometry(0.115, 24, 18).translate(0, 1.54, 0), s = height / 1.66, cols = Math.ceil(Math.sqrt(count)), m = new THREE.MeshPhysicalMaterial({ roughness: 0.45, clearcoat: 0.3 }), order = [...Array(count).keys()].sort((a, b) => hash(a, 5) - hash(b, 5)), rank = []; order.forEach((v, i) => (rank[v] = i));
  const M = [body, head].map((q) => many(q, m, count, (o, i) => { o.position.set((i % cols - (cols - 1) / 2) * gap * 1.25 + 0.1 * (hash(i, 1) - 0.5), 0, -(Math.floor(i / cols)) * gap * 1.25 + 0.1 * (hash(i, 2) - 0.5)); o.scale.setScalar(s * (0.94 + 0.12 * hash(i, 3))); return C(color); })); g.add(...M); const a = C(color), b = C(mark), c = C();
  return { group: g, mats: [], update(k) { for (let i = 0; i < count; i++) { c.copy(a).lerp(b, clamp((k * count - rank[i]) * 0.5 + 0.0)); for (const q of M) q.setColorAt(i, c); } for (const q of M) q.instanceColor.needsUpdate = true; } };
}
