// Places made here, not photographed: a workshop, open land, sea, a city street. Also water in a tank and a crowd.
// Each world returns { scene, key, tick?(t) } like the ones in film.js. The middle (a few metres around 0, 0, 0) is always flat at y = 0, so people and things can stand there.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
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
const many = (geo, mat, n, put) => { const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); const c = put(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (c?.isColor) m.setColorAt(i, c); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };

let shopLight;
/** {"is": "workshop", "bench": true}: a wooden bench (top at y = 0.90, 1.8 x 0.8 m) in front of a plank wall with a window. "color": wall */
function benchShop(w, sc) {
  const back = -1.3, mat = (color, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const add = (geo, m, x, y, z, cast = z > back + 0.2 && y > 0.05) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.receiveShadow = true; o.castShadow = cast; sc.add(o); return o; };
  const box = (sx, sy, sz, m, x, y, z, cast) => add(new THREE.BoxGeometry(sx, sy, sz), m, x, y, z, cast), rod = (r, len, m, x, y, z, cast) => add(new THREE.CylinderGeometry(r, r, len, 24), m, x, y, z, cast);
  sc.background = C('#2A231C'); sc.fog = null;
  const floor = add(new THREE.PlaneGeometry(26, 26), mat('#1E1712', 0.9), 0, 0, 0, false); floor.rotation.x = -Math.PI / 2;
  const wall = w.color || '#D6BF9C'; for (let i = -24; i <= 24; i++) box(0.275, 6, 0.04, mat(C(wall).multiplyScalar(0.88 + 0.24 * hash(i, 7)), 0.9), i * 0.28, 3, back - 0.02, false);
  const wood = look('wood', '#4A2D1A'), dark = look('wood', '#35200F');
  box(1.8, 0.07, 0.8, wood, 0, 0.865, 0); box(1.66, 0.14, 0.03, dark, 0, 0.76, 0.33); box(1.66, 0.04, 0.66, dark, 0, 0.3, 0);
  box(1.66, 0.83, 0.02, new THREE.MeshBasicMaterial({ color: '#070504' }), 0, 0.415, -0.32, false);   // closed back: the dark under the bench
  for (const x of [-0.82, 0.82]) for (const z of [-0.32, 0.32]) box(0.09, 0.83, 0.09, dark, x, 0.415, z);
  // window, high on the left, and the light that falls from it
  const frame = mat('#3A2718', 0.6), wx = -0.72, wy = 2.2;
  add(new THREE.PlaneGeometry(0.8, 1), new THREE.MeshBasicMaterial({ color: C('#BBD6F2').multiplyScalar(1.15) }), wx, wy, back + 0.01, false);
  for (const x of [-0.43, 0, 0.43]) box(x ? 0.08 : 0.035, 1.08, 0.06, frame, wx + x, wy, back + 0.04);
  for (const y of [-0.53, 0, 0.53]) box(0.94, y ? 0.08 : 0.035, 0.06, frame, wx, wy + y, back + 0.04);
  box(1.02, 0.05, 0.14, frame, wx, wy - 0.59, back + 0.07);
  const beam = add(new THREE.CylinderGeometry(0.34, 0.85, 2, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tint: { value: C('#FFE3B8') } },
    vertexShader: 'varying float vY, vF; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vY = uv.y; vF = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tint; varying float vY, vF; void main() { gl_FragColor = vec4(tint, 0.09 * vF * vF * smoothstep(0.0, 0.45, vY) * smoothstep(1.0, 0.7, vY)); }' }), wx + 0.45, wy - 0.75, back + 0.5, false);
  beam.rotation.set(-0.35, 0, 0.55); beam.receiveShadow = false; beam.userData.noAO = true;
  // things that stay behind the work: a shelf with jars, hanging tools, odds and ends at the ends of the bench
  box(0.8, 0.04, 0.2, dark, 0.72, 1.85, back + 0.1);
  for (const [i, c] of ['#7F9C8A', '#A8542F', '#C9A45A', '#56718C'].entries()) { const h = 0.16 + 0.1 * hash(i, 2), x = 0.43 + i * 0.19; rod(0.065, h, mat(c, 0.3), x, 1.87 + h / 2, back + 0.1); rod(0.05, 0.03, mat('#2B2B2E', 0.4, 0.8), x, 1.885 + h, back + 0.1); }
  const steel = mat('#8E949B', 0.35, 0.9);
  for (const [i, c] of ['#C0392B', '#E0A020', '#2E6DA4'].entries()) { const x = 0.55 + i * 0.17; rod(0.012, 0.3, steel, x, 1.47, back + 0.05); rod(0.035, 0.16, mat(c, 0.45), x, 1.68, back + 0.05); }
  rod(0.075, 0.13, mat('#8C3B2A', 0.35, 0.4), -0.72, 0.965, -0.22); rod(0.05, 0.19, mat('#B8B2A0', 0.3, 0.7), -0.56, 0.995, -0.3);
  box(0.24, 0.1, 0.18, mat('#2F4A5C', 0.45, 0.5), 0.68, 0.95, -0.2); box(0.24, 0.09, 0.05, steel, 0.68, 1.045, -0.25); box(0.24, 0.09, 0.05, steel, 0.68, 1.045, -0.15);
  const file = rod(0.016, 0.34, steel, -0.62, 0.917, 0.2); file.rotation.set(0, 0.5, Math.PI / 2); const grip = rod(0.028, 0.13, mat('#D08A2E', 0.5), -0.413, 0.928, 0.087); grip.rotation.copy(file.rotation);
  return { scene: sc, key: sun(sc, '#FFF1DE', 2.7, '#BFDCFF', 2.2), ao: 0.9 };
}
/** a machine hall: long lamps overhead, big windows, dark corners. "color": wall, "floor" */
function workshop(w) {
  const sc = new THREE.Scene(), strip = (x, a, b, s) => smooth(a - s, a, x) * (1 - smooth(b, b + s, x));
  shopLight ||= surroundings((v) => { const az = Math.atan2(v.x, v.z) * 57.3, el = Math.asin(clamp(v.y, -1, 1)) * 57.3, dark = 0.05 + 0.12 * clamp(v.y + 0.35); let k = dark; if (v.y > 0.2) for (const x of [-1.1, -0.1, 0.9]) k += 3.4 * strip(v.x / v.y, x, x + 0.22, 0.05) * strip(Math.abs(v.z / v.y), -1, 2.2, 0.1); k += 3 * strip(az, -118, -68, 3) * strip(el, -4, 38, 3) * (Math.abs((az + 93) % 17) < 1 ? 0.2 : 1) + 2.6 * strip(az, 74, 104, 4) * strip(el, -6, 44, 4); return v.y < -0.1 ? [0.11, 0.105, 0.1] : [k, k * 1.01, k * 1.04]; });
  if (w.bench) { sc.environment = shopLight; return benchShop(w, sc); }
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
  let i = 0; for (const s of [-1, 1]) for (const row of [0, 1]) for (let z = 10; z > -90; i++) { const D = 7 + 6 * hash(i, 1), H = Math.max(7, (w.tall ?? 22) * (0.4 + 0.6 * hash(i, 3)) * (row ? 1.3 : 1)); block(s * (10.5 + row * 11 + 0.8 * hash(i, 5)), z - D / 2, 10, D, H, i); z -= D + (hash(i, 6) > 0.75 ? 3 : 0.05); } block(0, -95, 60, 6, (w.tall ?? 22) * 1.4, 99);
  const flat = (W, D, c, a, b, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D), look('concrete', c)); m.position.set(a, h - 0.06, b); m.receiveShadow = true; sc.add(m); }; flat(60, 130, '#4A4D50', 0, -40, 0); for (const s of [-1, 1]) flat(2, 130, '#A3A19B', s * 4.8, -40, 0.12); for (let k = 0; k < 24; k++) flat(0.14, 1.8, '#E8E6DC', 0, 8 - k * 4, 0.004);
  return { scene: sc, key: sun(sc, night ? '#9FB4E8' : '#FFEBD0', night ? 0.8 : 3, '#CFE4FF', night ? 0.6 : 1) };
}

/** facade picture for instanced boxes: the window grid keeps its real size on every box. "bay", "step": metres of one window; the picture holds cols x rows windows. Low walls get less light, as in a real street */
function facade(mat, bay, step, cols, rows) {
  mat.customProgramCacheKey = () => `facade${bay},${step},${cols},${rows}`;
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <uv_vertex>', `#include <uv_vertex>
      vec3 big = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vec2 grid = vec2(${cols}.0, ${rows}.0);
      vMapUv = uv * max(vec2(1.0), floor(vec2(abs(normal.x) > 0.5 ? big.z : big.x, big.y) / vec2(${bay.toFixed(2)}, ${step.toFixed(2)}) + 0.5)) / grid + floor(fract(instanceMatrix[3].xz * 0.137) * grid) / grid;
      #ifdef USE_EMISSIVEMAP
        vEmissiveMapUv = vMapUv;
      #endif
      vUp = (instanceMatrix * vec4(position, 1.0)).y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.55, 1.0, smoothstep(-2.0, 40.0, vUp));');
  }; return mat;
}
/** a car, 4.5 m long along z, wheels on y = 0: painted body with wheel arches, glass, tyres, lamps */
function carParts() {
  // a side view pushed out sideways, then rounded: the nose and tail get narrower and the windows lean in
  const cut = (pts, wide, arches) => { const s = new THREE.Shape(); if (arches) { s.moveTo(-2.18, 0.28); s.splineThru(pts.map((q) => new THREE.Vector2(...q))); for (const a of [1.38, -1.36]) { s.lineTo(a + 0.4, 0.26); s.absarc(a, 0.32, 0.4, 0, Math.PI, false); s.lineTo(a - 0.4, 0.26); } } else pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
    const g = new THREE.ExtrudeGeometry(s, { depth: wide - 0.16, steps: 1, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -(wide - 0.16) / 2).rotateY(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - 0.16 * Math.min(1, Math.abs(p.getZ(i)) / 2.3) ** 4) * (1 - 0.3 * Math.max(0, p.getY(i) - 0.85))); return toCreasedNormals(g, 0.7); };
  const box = (x, y, z, a, b, c, color) => { const g = new THREE.BoxGeometry(a, b, c).toNonIndexed().translate(x, y, z), k = C(color); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => k.toArray()).flat(), 3)); return g; };
  const wheel = (x, z) => new THREE.CylinderGeometry(0.33, 0.33, 0.22, 18).rotateZ(Math.PI / 2).translate(x, 0.33, z), hub = (x, z) => { const g = new THREE.CylinderGeometry(0.2, 0.2, 0.23, 12).toNonIndexed().rotateZ(Math.PI / 2).translate(x, 0.33, z), k = C('#B4B9BD'); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => k.toArray()).flat(), 3)); return g; }, axles = [[-0.79, 1.38], [0.79, 1.38], [-0.79, -1.36], [0.79, -1.36]];
  return {
    body: mergeGeometries([cut([[-2.24, 0.5], [-2.2, 0.82], [-2.0, 0.93], [-1.4, 0.95], [0, 0.94], [0.95, 0.92], [1.6, 0.84], [2.05, 0.7], [2.22, 0.5], [2.16, 0.28]], 1.82, true), cut([[-1.1, 1.36], [-0.95, 1.4], [-0.1, 1.41], [0.22, 1.36]], 1.52), cut([[-0.42, 0.95], [-0.42, 1.36], [-0.36, 1.36], [-0.34, 0.95]], 1.5), cut([[-1.72, 0.93], [-1.12, 1.35], [-0.98, 1.35], [-1.3, 0.93]], 1.5)]),
    glass: cut([[-1.7, 0.93], [-1.08, 1.35], [0.24, 1.35], [1.02, 0.9]], 1.48),
    tyres: mergeGeometries(axles.map((q) => wheel(...q))),
    lamps: mergeGeometries([...[-0.58, 0.58].flatMap((x) => [box(x, 0.64, 2.16, 0.34, 0.1, 0.12, '#FFFDF0'), box(x, 0.76, -2.23, 0.36, 0.11, 0.1, '#C8141A')]), box(0, 0.5, 2.24, 0.9, 0.14, 0.1, '#15171A'), box(0, 0.36, 2.2, 1.3, 0.08, 0.14, '#1E2023'), box(0, 0.62, -2.27, 0.42, 0.12, 0.08, '#E4E2D6'), box(0, 0.36, -2.22, 1.3, 0.1, 0.1, '#1E2023'), ...axles.map((q) => hub(...q))]),
  };
}
const brush = (W, H, draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); draw(x, (s, a, b, w, h) => { x.fillStyle = s; x.fillRect(a, b, w, h); }); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** a tall glass tower over a city: its wall is the plane x = -2.5, its roof deck is at y = "tall" (200) with a glass rail at the edge. Pavement x -2.5..2.5, road 2.5..14.5, then blocks of houses to the horizon. Nothing on the wall stands out past x = -2.4, so things can fall beside it */
function skyscraper(w) {
  const night = !!w.night, H = w.tall ?? 200, bays = Math.round((w.wide ?? 27) / 1.5), W2 = bays * 1.5, face = -2.5, mid = face - W2 / 2, floors = Math.round(H / 4), step = H / floors, sc = new THREE.Scene();
  const low = C(w.sky || (night ? '#1B2438' : '#BFD9EC')).multiplyScalar(night ? 0.5 : 1), high = C(w.above || (night ? '#070B16' : '#2F78C6')).multiplyScalar(night ? 0.5 : 1), S = V(-2.4, 2.9, 1.9).normalize(), grey = C('#6A6D70').multiplyScalar(night ? 0.1 : 0.5);
  // the haze goes on a little below the horizon: from the roof the city ends there, never in a hard line
  const air = (v, houses) => { const c = v.y < 0 ? low.clone().lerp(grey, smooth(0.16, 0.4, -v.y)) : low.clone().lerp(high, Math.min(1, v.y * 1.6) ** 0.7), s = Math.max(0, v.dot(S)); if (v.y > 0.02) c.lerp(C(night ? '#1A2030' : '#FFFFFF'), 0.75 * smooth(0.5, 0.72, hills(v.x / (v.y + 0.15) * 1.6 + 7, v.z / (v.y + 0.15) * 1.6)) * smooth(0.02, 0.2, v.y));
    if (houses) { const a = Math.floor(Math.atan2(v.z, v.x) * 14), top = 0.05 + 0.3 * hash(a, 8) ** 2; if (v.y < top && v.y > -0.3) c.multiplyScalar(0.3 + 0.25 * hash(a, 4)); else if (v.y <= -0.3) c.lerp(low, 0.35); }   // only in reflections: other towers in the glass
    const q = night ? 0 : 1; return c.toArray().map((x) => x + (s ** 900 * 26 + s ** 40 * 0.3) * q); };
  sc.background = surroundings((v) => air(v), 1024, 512); sc.environment = surroundings((v) => air(v, true), 512, 256); sc.environmentIntensity = night ? 0.6 : 0.85; sc.fog = new THREE.Fog(low, 180, 1500);
  const std = (o) => new THREE.MeshStandardMaterial(o), glow = night ? { emissive: '#ffffff', emissiveIntensity: 0.9 } : {}, lit = (map, o) => std({ map, ...(night ? { ...glow, emissiveMap: map, emissiveIntensity: 0.25 } : {}), ...o });
  const steel = std({ color: '#B9C0C6', roughness: 0.32, metalness: 0.85 }), concrete = std({ color: '#A9A8A2', roughness: 0.9 }), dark = std({ color: '#1A1C20', roughness: 0.6 });
  const slab = (g, x, y, z, a, b, c, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };

  // the tower: rooms seen through mirror glass, each pane tilted a hair like real ones; metal frames on all four sides
  const shades = ['#6F97B0', '#7FA6BC', '#6389A2', '#90B4C6', '#7299AE'], panes = brush(1024, 1024, (x, box) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const a = i * 128, b = j * 128, r = hash(i, j + 3); box(shades[Math.floor(r * 5)], a, b, 128, 128); if (r > (night ? 0.4 : 0.92)) box(night ? '#E8C98C' : '#C9C3A6', a, b + 8, 128, 84); if (hash(i, j + 17) > 0.55) box('rgba(226,229,226,0.55)', a, b, 128, 14 + 60 * hash(i, j + 31)); box('#3E586A', a, b + 94, 128, 34); } });
  const tilt = brush(64, 64, (x, box) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) box(`rgb(${128 + Math.round(10 * hash(i, j + 50) - 5)},${128 + Math.round(10 * hash(i, j + 70) - 5)},255)`, i * 8, j * 8, 8, 8); }); tilt.colorSpace = THREE.NoColorSpace; tilt.magFilter = THREE.NearestFilter;
  for (const t of [panes, tilt]) t.repeat.set(bays / 8, floors / 8);
  slab(sc, mid, (H - 0.3) / 2, 0, W2, H - 0.3, W2, lit(panes, { color: w.glass || '#FFFFFF', normalMap: tilt, roughness: 0.08, metalness: 0.6 }));
  const lobby = brush(2048, 384, (x, box) => { box('#3A4046', 0, 0, 2048, 384); for (let i = 0; i < 9; i++) { const a = i * 227.5 + 14, g = x.createLinearGradient(0, 60, 0, 384); g.addColorStop(0, '#5E6E74'); g.addColorStop(0.45, '#39474F'); g.addColorStop(0.8, '#2C363C'); g.addColorStop(1, '#6B6A62'); x.fillStyle = g; x.fillRect(a, 62, 200, 322);
    for (let k = 0; k < 3; k++) box('#FFF1CF', a + 18 + k * 62, 84 + (k % 2) * 12, 40, 5); box('#8E7355', a + 24, 112, 30, 236); box('#6F5A44', a + 146, 124, 24, 214); if (i % 2) { box('#A58A66', a + 60, 292, 80, 44); box('#D9D2C2', a + 56, 286, 88, 7); } else { box('#4F7A45', a + 96, 262, 34, 52); box('#CFC9BC', a + 102, 314, 22, 26); }   // lights, columns, desk, plant
    x.fillStyle = 'rgba(190,214,226,0.20)'; x.beginPath(); x.moveTo(a + 30, 62); x.lineTo(a + 110, 62); x.lineTo(a + 40, 384); x.lineTo(a, 384); x.lineTo(a, 200); x.fill(); for (const q of [66, 132]) box('#14181C', a + q, 62, 5, 322); box('#14181C', a, 160, 200, 6);
    if (i % 2 === 0) { box('#C3C9CC', a + 58, 160, 86, 224); box('#46565F', a + 64, 168, 35, 210); box('#46565F', a + 103, 168, 35, 210); box('rgba(255,241,207,0.35)', a + 68, 190, 26, 60); box('#F1F3F3', a + 92, 258, 4, 54); box('#F1F3F3', a + 106, 258, 4, 54); } } });
  const frame = w.wall ? std({ color: w.wall, roughness: 0.6 }) : steel, bar = new THREE.BoxGeometry(0.07, H - 5, 0.06), band = new THREE.BoxGeometry(0.06, 0.3, W2), glass = new THREE.MeshPhysicalMaterial({ color: '#BFE0E4', roughness: 0.05, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  for (let q = 0; q < 4; q++) {   // each side is built as the front one and turned
    const g = new THREE.Group(), R = W2 / 2; g.position.set(mid, 0, 0); g.rotation.y = q * Math.PI / 2; sc.add(g);
    g.add(many(bar, frame, bays + 1, (o, i) => o.position.set(R + 0.035, 5 + (H - 5) / 2, -R + i * 1.5)), many(band, frame, floors - 1, (o, i) => o.position.set(R + 0.03, Math.max(5, (i + 1) * step), 0)));
    slab(g, R + 0.03, 2.5, 0, 0.06, 5, W2, lit(lobby, { roughness: 0.25 }));
    slab(g, R + 0.02, H - 0.2, 0, 0.05, 0.4, W2, steel); const e = R - 0.05; slab(g, e, H + 0.06, 0, 0.09, 0.12, W2 - 0.1, steel); slab(g, e, H + 0.99, 0, 0.06, 0.05, W2 - 0.1, steel); slab(g, e, H + 0.53, 0, 0.012, 0.82, W2 - 0.1, glass).castShadow = false;   // the rail: shoe, hand rail 1.02 m high, glass
    g.add(many(new THREE.BoxGeometry(0.05, 0.96, 0.035), steel, bays - 1, (o, i) => o.position.set(e, H + 0.5, -R + 0.75 + (i + 0.5) * 1.5)));
  }
  const pavers = brush(512, 512, (x, box) => { box('#8F8D87', 0, 0, 512, 512); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 158 + Math.round(22 * hash(i, j + 60)); box(`rgb(${v},${v - 2},${v - 8})`, i * 128 + 2, j * 128 + 2, 124, 124); } for (let i = 0; i < 2600; i++) box(hash(i, 3) > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)', 512 * hash(i, 1), 512 * hash(i, 2), 2, 2); for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(50,48,44,0.22)'; x.beginPath(); x.arc(512 * hash(i, 5), 512 * hash(i, 6), 3 + 3 * hash(i, 7), 0, 7); x.fill(); } });
  const paved = (a, b, c, m = 3) => { const g = new THREE.BoxGeometry(a, b, c), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a / m, u.getY(i) * c / m); return g; }, stone = std({ map: pavers, roughness: 0.88 });
  const deck = new THREE.Mesh(paved(W2, 0.3, W2, 4), stone); deck.position.set(mid, H - 0.15, 0); deck.receiveShadow = true; sc.add(deck);
  slab(sc, mid - 4, H + 2, -3, 11, 4, 12, std({ color: '#9BA1A4', roughness: 0.7, metalness: 0.2 })); slab(sc, mid - 4, H + 4.1, -3, 11.4, 0.2, 12.4, concrete); slab(sc, mid + 1.52, H + 1.05, -1, 0.06, 2.1, 1, dark); slab(sc, mid - 4, H + 13, -3, 0.25, 18, 0.25, steel);   // plant room, its door, a mast
  sc.add(many(new THREE.BoxGeometry(2.2, 1.3, 1.6), std({ color: '#C3C7C8', roughness: 0.5, metalness: 0.4 }), 6, (o, i) => o.position.set(mid - 9 + (i % 3) * 3.2, H + 0.75, i < 3 ? 6.5 : 9.5)), many(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 20), dark, 6, (o, i) => o.position.set(mid - 9 + (i % 3) * 3.2, H + 1.44, i < 3 ? 6.5 : 9.5)));

  // the ground: one picture of a crossing, 72 x 80 m, repeated. Paint is in the picture, because thin sheets flicker when seen from the roof
  const PX = 72, PZ = 80, X0 = -57.5, Z0 = -33, U = 2048 / PX, T = 2048 / PZ;
  const road = brush(2048, 2048, (x, box) => { const m = (s, a, b, c, d) => box(s, (a - X0) * U, (b - Z0) * T, c * U, d * T); box('#46494C', 0, 0, 2048, 2048); for (let i = 0; i < 9000; i++) box(hash(i, 3) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)', 2048 * hash(i, 1), 2048 * hash(i, 2), 3, 3);
    for (const l of [4, 7, 10, 13]) for (const k of [-0.75, 0.75]) m('rgba(20,20,22,0.16)', l + k - 0.25, Z0, 0.5, PZ); for (let i = 0; i < 12; i++) m('rgba(28,29,31,0.5)', 3 + 9 * hash(i, 11), Z0 + 76 * hash(i, 12), 1 + 1.6 * hash(i, 13), 1 + 5 * hash(i, 14));
    for (const s of [8.28, 8.56]) m('#E3B23A', s, -30, 0.15, 60); for (const l of [5.5, 11.5]) for (let z = -28; z < 28; z += 6) m('#E9E9E4', l - 0.08, z, 0.16, 3); for (const s of [39.75, 40.05]) m('#E3B23A', -54, s, 53, 0.14);
    for (let a = 2.9; a < 14.2; a += 1.05) { m('#EDEDE8', a, 29.6, 0.55, 3); m('#EDEDE8', a, -32.6, 0.55, 3); } for (let b = 33.5; b < 46.6; b += 1.05) { m('#EDEDE8', -0.9, b, 3, 0.55); m('#EDEDE8', -57.1, b, 3, 0.55); } m('#EDEDE8', 2.7, 28.2, 5.5, 0.4); m('#EDEDE8', 8.8, -28.6, 5.5, 0.4);
    for (let i = 0; i < 4; i++) { x.fillStyle = '#2B2C2E'; x.beginPath(); x.arc((5.5 + 3 * i % 9 + 1.2 - X0) * U, (-22 + i * 14 - Z0) * T, 0.38 * U, 0, 7); x.fill(); } });
  const plain = new THREE.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), pu = plain.attributes.uv, pp = plain.attributes.position; for (let i = 0; i < 4; i++) pu.setXY(i, (pp.getX(i) - X0) / PX, -(pp.getZ(i) - Z0) / PZ); const ground = new THREE.Mesh(plain, std({ map: road, roughness: 0.92 })); ground.position.y = -0.15; ground.receiveShadow = true; sc.add(ground);

  // houses: every block is cut into lots; now and then a tall one, or a small park. Across the road they stay low ("open"), so a camera out there sees the whole tower
  const blocks = [], lots = [], crowns = [], shops = [], trees = [], lamps = [], cars = [];
  for (let i = -15; i <= 15; i++) for (let j = -13; j <= 13; j++) {
    const cx = -27.5 + i * PX, cz = j * PZ, id = i * 41 + j * 7 + 900, home = !i && !j, d = Math.hypot(cx, cz), near = Math.abs(i) < 3 && Math.abs(j) < 4, park = !home && hash(id, 1) > 0.93 && !(i === 1 && !j); blocks.push([cx, cz, park]);
    if (near) for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { const z = cz - 27 + k * 9, x = cx + s * 28.7; if (home && s > 0 && Math.abs(z) < 8) continue; (k % 3 === 1 ? lamps : trees).push([x, z, s]); }
    if (near) for (let k = 0; k < 9; k++) for (const l of [4, 7, 10, 13]) if (!(home && l === 4 && Math.abs(cz - 27 + k * 6.4) < 7) && hash(id + k * 3, l) > (l === 4 || l === 13 ? 0.35 : 0.6)) cars.push([cx + 27.5 + l, cz - 27 + k * 6.4 + 1.2 * hash(id + k, l + 1), l < 8 ? 0 : Math.PI, id + k * 5 + l]);
    if (near) for (let k = 0; k < 4; k++) for (const s of [-1, 1]) if (hash(id + k, 30 + s) > 0.5) cars.push([cx - 20 + k * 11, cz + 40 + s * 3.4, s * Math.PI / 2, id + k * 9 + s]);
    if (park) { for (let k = 0; k < (d < 500 ? 34 : 12); k++) trees.push([cx - 24 + 48 * hash(id + k, 2), cz - 27 + 54 * hash(id + k, 3), 0]); continue; }
    if (home) { for (const s of [-1, 1]) lots.push([-15.5, s * 22.2, 21, 15, s < 0 ? 34 : 24, id + s]); lots.push([-43.5, -14, 22, 30, 42, id + 3], [-43.5, 15, 22, 28, 30, id + 4]); continue; }
    const nx = d > 520 ? 1 : 2, nz = d > 520 ? 2 : 3;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const k = id * 7 + a * 3 + b, wx = 50 / nx, wz = 58 / nz, centre = Math.exp(-(((cx - 260) / 260) ** 2 + ((cz + 420) / 300) ** 2)), open = cx > 0 && cz > -200 && d < 340, tall = !open && d > 110 && hash(k, 4) > 0.86 - 0.45 * centre, h = tall ? 60 + (60 + 60 * centre) * hash(k, 5)  : 13 + (open ? 13 : 34) * hash(k, 5) ** 1.5; lots.push([cx - 25 + wx * (a + 0.5), cz - 29 + wz * (b + 0.5), wx - (tall ? 3 : 0.1) - 2 * hash(k, 6), wz - 0.1 - (hash(k, 7) > 0.7 ? 3 : 0), h, k]); if (h > 38 && hash(k, 8) > 0.35) crowns.push([lots.at(-1), 0.55 + 0.25 * hash(k, 9), h * (0.12 + 0.3 * hash(k, 10))]); }
  }
  lots.forEach((q) => { if (Math.abs(q[0]) < 190 && Math.abs(q[1]) < 260) shops.push(q); });
  const tile = paved(59.4, 0.15, 65.4), edge = mergeGeometries([[29.85, 0, 0.3, 66], [-29.85, 0, 0.3, 66], [0, 32.85, 59.4, 0.3], [0, -32.85, 59.4, 0.3]].map(([a, c, b, e]) => new THREE.BoxGeometry(b, 0.15, e).translate(a, 0, c)));
  const kerb = std({ color: '#C4C2BA', roughness: 0.85 }), put = (o, i) => { o.position.set(blocks[i][0], -0.075, blocks[i][1]); return null; };
  sc.add(many(tile, stone, blocks.length, (o, i) => { put(o, i); return C(blocks[i][2] ? '#6E9A48' : '#FFFFFF'); }), many(edge, kerb, blocks.length, put));
  const looks = [
    [facade(lit(brush(512, 512, (x, box) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { box(['#54758B', '#64879B', '#466479', '#7397A9'][Math.floor(4 * hash(i, j + 9))], i * 128, j * 128, 128, 128); box('#2F4454', i * 128, j * 128 + 96, 128, 32); box('#C2CBD0', i * 128, j * 128, 7, 128); box('#AEB8BE', i * 128, j * 128 + 122, 128, 6); } }), { roughness: 0.16, metalness: 0.5 }), 1.8, 3.8, 4, 4), ['#FFFFFF', '#CFE3EA', '#B6C6D4', '#E8E2CF']],
    [facade(lit(brush(512, 512, (x, box) => { box('#E9E6E0', 0, 0, 512, 512); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = i * 128 + 32, b = j * 128 + 24; box('#CFCAC0', a - 6, b - 6, 76, 88); box(night && hash(i, j) > 0.5 ? '#FFD890' : '#2B3A46', a, b, 64, 76); box('#7E99A8', a + 4, b + 4, 26, 32); box('#55707F', a + 34, b + 4, 26, 32); box('#48606E', a + 4, b + 40, 56, 32); box('#A9A59C', a - 10, b + 80, 84, 8); } }), { roughness: 0.8 }), 2.4, 3.3, 4, 4), ['#B8694C', '#DCCBAB', '#A98B70', '#C9C6BD', '#8E5A48', '#D9D4C7']],
    [facade(lit(brush(512, 512, (x, box) => { for (let j = 0; j < 4; j++) { box('#DAD8D2', 0, j * 128, 512, 128); box('#33454F', 0, j * 128 + 20, 512, 66); for (let i = 0; i < 4; i++) { box(['#5C7988', '#3F5563', '#6F8E9C'][Math.floor(3 * hash(i, j + 5))], i * 128 + 6, j * 128 + 24, 116, 58); } box('#B7B4AC', 0, j * 128 + 86, 512, 5); } }), { roughness: 0.55, metalness: 0.1 }), 2.6, 3.6, 4, 4), ['#E9E4D8', '#BFC5C8', '#CDB99C', '#9FA6AA']],
  ];
  const roofs = std({ roughness: 0.92, map: brush(256, 256, (x, box) => { box('#D8D6D0', 0, 0, 256, 256); box('#8C8B87', 9, 9, 238, 238); box('#A3A29D', 14, 14, 228, 228); for (let i = 0; i < 40; i++) box(hash(i, 4) > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.09)', 14 + 190 * hash(i, 1), 14 + 190 * hash(i, 2), 8 + 40 * hash(i, 3), 6 + 30 * hash(i, 5)); }) });
  const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), masses = [...lots, ...crowns.map(([q, k, h]) => [q[0], q[1], q[2] * k, q[3] * k, h, q[5], q[4]])], kind = (q) => (q[4] + (q[6] || 0) > 55 ? (hash(q[5], 20) > 0.35 ? 0 : 2) : hash(q[5], 20) > 0.45 ? 1 : 2);
  looks.forEach(([m, tints], n) => { const M = masses.filter((q) => kind(q) === n); sc.add(many(cube, [m, m, roofs, roofs, m, m], M.length, (o, i) => { const q = M[i]; o.position.set(q[0], q[6] || 0, q[1]); o.scale.set(q[2], q[4], q[3]); return C(tints[Math.floor(hash(q[5], 21) * tints.length)]).multiplyScalar(0.85 + 0.2 * hash(q[5], 22)); })); });
  const shop = facade(lit(brush(1024, 256, (x, box) => { box('#5A5650', 0, 0, 1024, 256); ['#A63A2E', '#2F5D4A', '#D9A33B', '#2E4C77'].forEach((c, i) => { const a = i * 256; box('#E9C98F', a + 14, 84, 228, 150); box('#6D5138', a + 14, 170, 150, 64); box('#23272B', a + 172, 84, 6, 172); box('#23272B', a + 88, 84, 5, 150); box('#8FA9B2', a + 180, 92, 58, 164); box(c, a + 6, 34, 244, 52); for (let k = 0; k < 6; k++) box('rgba(255,255,255,0.8)', a + 60 + k * 23, 48, 14, 20); }); }), { roughness: 0.45 }), 5, 4.2, 4, 1);
  sc.add(many(cube, [shop, shop, concrete, concrete, shop, shop], shops.length, (o, i) => { const q = shops[i]; o.position.set(q[0], 0, q[1]); o.scale.set(q[2] + 0.4, 4.2, q[3] + 0.05); }));
  // on the roofs: air conditioners, stair heads, water tanks
  const flat = lots.filter((q) => Math.hypot(q[0], q[1]) < 420 && !crowns.some((c) => c[0] === q)), spot = (o, q, k, y) => o.position.set(q[0] + (hash(q[5] + k, 40) - 0.5) * q[2] * 0.6, q[4] + y, q[1] + (hash(q[5] + k, 41) - 0.5) * q[3] * 0.6);
  sc.add(many(cube, std({ color: '#C9CCCC', roughness: 0.6, metalness: 0.2 }), flat.length * 5, (o, i) => { const q = flat[Math.floor(i / 5)], k = i % 5; spot(o, q, k, 0); k ? o.scale.set(1.8, 1.2, 1.4 + hash(i, 3)) : o.scale.set(4, 2.8, 5); return C(k ? '#D5D8D8' : '#A79C90'); }));
  const tanks = flat.filter((q) => hash(q[5], 42) > 0.6); sc.add(many(mergeGeometries([new THREE.CylinderGeometry(1.5, 1.6, 3, 14).translate(0, 3.6, 0), new THREE.ConeGeometry(1.75, 1.1, 14).translate(0, 5.6, 0), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => new THREE.BoxGeometry(0.16, 2.2, 0.16).translate(a, 1.1, b))]), std({ color: '#7A5A41', roughness: 0.9 }), tanks.length, (o, i) => { spot(o, tanks[i], 9, 0); return null; }));

  const place = (o, [x, z, turn]) => { o.position.set(x, -0.15, z); o.rotation.y = turn; }, car = carParts(), paint = ['#E8E9EA', '#1B1D21', '#8C9298', '#B4232A', '#F2B91D', '#F2B91D', '#23497E', '#C9CCCE', '#3B4046'];
  sc.add(many(car.body, std({ roughness: 0.28, metalness: 0.15 }), cars.length, (o, i) => { place(o, cars[i]); return C(paint[Math.floor(hash(cars[i][3], 25) * paint.length)]); }), many(car.glass, std({ color: '#0E161C', roughness: 0.08, metalness: 0.4 }), cars.length, (o, i) => place(o, cars[i])), many(car.tyres, dark, cars.length, (o, i) => place(o, cars[i])), many(car.lamps, std({ vertexColors: true, roughness: 0.3, ...(night ? { emissive: '#ffffff', emissiveIntensity: 0.3 } : {}) }), cars.length, (o, i) => place(o, cars[i])));
  const leaf = mergeGeometries([[0, 5, 0, 1.7], [0.9, 4.4, 0.5, 1.2], [-0.8, 4.3, -0.6, 1.25], [0.2, 4.2, -1, 1.1], [-0.4, 4.5, 1, 1.15]].map(([x, y, z, r], n) => { const ico = new THREE.IcosahedronGeometry(r, 3); ico.deleteAttribute('uv'); ico.deleteAttribute('normal'); const g = mergeVertices(ico), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.78 + 0.44 * noise(p.getX(i) * 3.6 + n * 9 + p.getY(i) * 2.7, p.getZ(i) * 3.6); p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k + y, p.getZ(i) * k + z); } g.computeVertexNormals(); return g; }));
  const grow = (o, i) => { const [x, z] = trees[i], k = 0.8 + 0.4 * hash(i, 33); o.position.set(x, 0, z); o.rotation.y = i * 2.4; o.scale.setScalar(k); };
  sc.add(many(leaf, std({ roughness: 0.85 }), trees.length, (o, i) => { grow(o, i); return C('#5E8F3A').lerp(C('#86A845'), hash(i, 34)); }), many(new THREE.CylinderGeometry(0.09, 0.15, 4, 7).translate(0, 2, 0), std({ color: '#5B4633', roughness: 0.95 }), trees.length, (o, i) => grow(o, i)));
  sc.add(many(mergeGeometries([new THREE.CylinderGeometry(0.06, 0.1, 7.6, 8).translate(0, 3.8, 0), new THREE.CylinderGeometry(0.16, 0.2, 0.6, 8).translate(0, 0.3, 0), new THREE.CylinderGeometry(0.04, 0.05, 2.2, 6).rotateZ(Math.PI / 2).translate(1.05, 7.55, 0), new THREE.BoxGeometry(0.75, 0.12, 0.3).translate(2.2, 7.52, 0)]), std({ color: '#30363B', roughness: 0.5, metalness: 0.5 }), lamps.length, (o, i) => { o.position.set(lamps[i][0], 0, lamps[i][1]); o.rotation.y = lamps[i][2] < 0 ? Math.PI : 0; }));
  return { scene: sc, key: sun(sc, night ? '#9FB4E8' : '#FFEBD0', night ? 0.8 : 3, '#CFE4FF', night ? 0.6 : 1), far: 2600, follow: true };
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
