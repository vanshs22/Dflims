// Ready objects for films that are not about the body: planets, a lock cut open, a space helmet.
// Each returns { group, mats (take "colour"), update(amount, t) (driven by "fill") }.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = THREE.MathUtils.smoothstep, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const h3 = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (v) => v * v * (3 - 2 * v), u = f(x - i), v = f(y - j), w = f(z - k), L = (a, b, t) => a + (b - a) * t; return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); }
const fbm = (x, y, z, o = 5) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; };

/** paint a globe point by point: f(direction, latitude -1..1) gives [r, g, b] 0..1 */
function globe(f, w = 768) {
  const c = document.createElement('canvas'), H = w / 2; c.width = w; c.height = H; const x = c.getContext('2d'), im = x.createImageData(w, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) { const la = Math.PI * (0.5 - (j + 0.5) / H), lo = (i / w) * Math.PI * 2, q = f(-Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)), o = (j * w + i) * 4; for (let k = 0; k < 3; k++) im.data[o + k] = 255 * clamp(q[k]); im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), hex = (h) => { const c = new THREE.Color(h).convertLinearToSRGB(); return [c.r, c.g, c.b]; };
const PAINT = {
  earth: (x, y, z) => { const l = fbm(x * 1.7 + 4.2, y * 1.7 + 1.3, z * 1.7 + 7.7), land = sm(l, 0.485, 0.51), dry = fbm(x * 3 + 9, y * 3, z * 3), green = mix(hex('#2F6B35'), hex('#B99A5B'), sm(dry + 0.25 * (1 - Math.abs(Math.abs(y) - 0.4) * 3), 0.5, 0.75)), sea = mix(hex('#0A2F66'), hex('#1D6FA8'), sm(l, 0.4, 0.49)); return mix(mix(sea, green, land), [0.95, 0.97, 1], sm(Math.abs(y) + 0.12 * fbm(x * 5, y * 5, z * 5), 0.9, 0.96)); },
  moon: (x, y, z) => { const m = fbm(x * 1.6 + 2, y * 1.6, z * 1.6), k = 0.74 - 0.3 * sm(m, 0.45, 0.6) + 0.22 * (fbm(x * 9, y * 9, z * 9) - 0.5); return [k, k * 0.98, k * 0.94]; },
  mars: (x, y, z) => mix(mix(hex('#C4683A'), hex('#7A3B22'), sm(fbm(x * 2.2, y * 2.2 + 3, z * 2.2), 0.42, 0.62)), [0.95, 0.93, 0.9], sm(Math.abs(y), 0.94, 0.97)),
  jupiter: (x, y, z) => { const w = y + 0.05 * (fbm(x * 4, y * 9, z * 4) - 0.5), b = 0.5 + 0.5 * Math.sin(w * 24 + 2 * Math.sin(w * 9)), spot = sm(Math.hypot((x - 0.75) * 1.0, (y + 0.36) * 2.1, z - 0.55), 0.34, 0.2); return mix(mix(hex('#E9D9BE'), hex('#A9683F'), b * (0.55 + 0.6 * fbm(x * 3, y * 14, z * 3))), hex('#B4452A'), spot); },
  sun: (x, y, z) => mix(hex('#FF8A1E'), hex('#FFF0A8'), sm(fbm(x * 5, y * 5, z * 5), 0.32, 0.66)),
};
const bumps = { moon: 1, mars: 1, earth: 1 };

/** kind: earth moon mars jupiter sun. Radius 0.5 at size 1. "fill" 1 takes its light away: a sun goes out, an earth falls into night and its cities show */
export function planet({ kind = 'earth' } = {}) {
  if (!PAINT[kind]) throw new Error(`planet "${kind}"? Use ${Object.keys(PAINT)}`);
  const g = new THREE.Group(), map = globe(PAINT[kind]); map.colorSpace = THREE.SRGBColorSpace; const sun = kind === 'sun', U = { uOut: { value: 0 }, uT: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ map, roughness: kind === 'earth' ? 0.62 : 0.95, envMapIntensity: 0.25, ...(sun ? { emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: 0.95 } : {}) });
  if (bumps[kind]) { m.bumpMap = globe((x, y, z) => { let k = fbm(x * 9, y * 9, z * 9); if (kind === 'moon') for (let i = 0; i < 46; i++) { const a = i * 2.4, u = 1 - 2 * (i + 0.5) / 46, q = Math.sqrt(1 - u * u), r = 0.05 + 0.13 * h3(i, 1, 2) ** 2, d = Math.hypot(x - q * Math.cos(a), y - u, z - q * Math.sin(a)) / r; if (d < 1.4) k += d < 1 ? -0.5 * (1 - d * d) : 0.4 * (1.4 - d); } return [k, k, k]; }); m.bumpScale = kind === 'moon' ? 3 : 1.2; }
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp; uniform float uOut; uniform float uT; float ph(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }')
      .replace('#include <opaque_fragment>', (sun ? 'outgoingLight *= (0.75 + 0.45 * abs(dot(normalize(vNormal), normalize(vViewPosition)))) * mix(1.0, 0.012, uOut);' : `outgoingLight *= mix(1.0, 0.03, uOut);${kind === 'earth' ? ' { vec3 c = floor(vOp * 90.0); float land = step(diffuseColor.b, diffuseColor.r * 1.6 + 0.02) * step(diffuseColor.r, 0.6); float lit = step(0.86, ph(c)) * smoothstep(0.55, 0.1, length(fract(vOp * 90.0) - 0.5)) * step(0.45, ph(floor(vOp * 9.0))); outgoingLight += vec3(1.0, 0.72, 0.32) * 1.6 * lit * land * uOut; }' : ''}`) + '\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'planet-' + kind;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 128, 80), m); ball.castShadow = ball.receiveShadow = !sun; ball.rotation.y = -1.2; g.add(ball); const glow = { value: kind === 'earth' ? 1 : 0 };
  if (kind === 'earth' || sun) {   // thin air round the earth, a wide glow round the sun
    const air = new THREE.Mesh(new THREE.SphereGeometry(sun ? 0.95 : 0.522, 96, 64), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: `uniform float uOut; varying vec3 n; varying vec3 v; void main(){ float k = max(0.0, -dot(n, v)); gl_FragColor = vec4(${sun ? 'vec3(1.0, 0.55, 0.16) * pow(k, 4.0) * 1.2' : 'vec3(0.35, 0.65, 1.0) * smoothstep(0.0, 0.34, k) * 1.1'} * (1.0 - uOut), 1.0); }` })); air.userData.noAO = true; g.add(air); }
  let clouds = null; if (kind === 'earth') { const a = globe((x, y, z) => { const k = sm(fbm(x * 3 + 0.6 * fbm(x * 4, y * 4, z * 4), y * 4.5, z * 3 + 5), 0.5, 0.72); return [k, k, k]; }); clouds = new THREE.Mesh(new THREE.SphereGeometry(0.506, 96, 64), new THREE.MeshStandardMaterial({ color: '#FFFFFF', alphaMap: a, transparent: true, depthWrite: false, roughness: 1, envMapIntensity: 0.2 })); clouds.castShadow = false; g.add(clouds); }
  ball.name = 'globe'; if (clouds) clouds.name = 'clouds';
  return { group: g, mats: [m], part: (n) => g.getObjectByName(n), update(k, t) { U.uOut.value = clamp(k); U.uT.value = t; ball.rotation.y = -1.2 + t * 0.03; if (clouds) { clouds.rotation.y = t * 0.045; clouds.material.opacity = 1 - 0.97 * clamp(k); } } };
}

/**
 * A pin tumbler lock cut open along its middle, about 1.3 wide at size 1, front towards +z.
 * "fill": 0 no key, 1 the key is all the way in, 2 the barrel has turned. "wrong": true gives it a key that does not fit: it only rattles.
 */
export function lock({ wrong = false } = {}) {
  const g = new THREE.Group(), X = [-0.36, -0.2, -0.04, 0.12, 0.28], R = 0.2, metal = (color, roughness = 0.3, metalness = 0.75) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat: 0.3 });
  const body = metal('#A3B1C2', 0.45, 0.55), plugM = metal('#C9A24A', 0.55, 0.6), hole = metal('#262B33', 0.7, 0.4), keyM = metal('#F1F4F7', 0.3, 0.45), lowM = metal('#FFC93C', 0.25), topM = metal('#E0483A', 0.28), spr = metal('#D5DCE4', 0.25), line = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true });
  const add = (geo, m, p, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const body_ = new THREE.Group(); body_.name = 'body'; g.add(body_);
  const plate = (w, h, d, r = 0.02) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -d); };
  // the housing: a back wall, and solid metal between the five shafts so they read as shafts
  add(plate(1.16, 1.16, 0.12), body, [-0.02, 0.18, -0.12], body_); const xs = [-0.6, ...X, 0.56]; for (let i = 0; i < 6; i++) { const a = i ? xs[i] + 0.052 : -0.6, b = i < 5 ? xs[i + 1] - 0.052 : 0.56; add(plate(b - a, 0.5, 0.16, 0.008), body, [(a + b) / 2, R + 0.012 + 0.25, 0.04], body_); }
  add(plate(1.16, 0.06, 0.16, 0.01), body, [-0.02, 0.735, 0.04], body_); add(plate(1.16, 0.15, 0.16, 0.01), body, [-0.02, -0.325, 0.04], body_); for (const x of X) add(new THREE.PlaneGeometry(0.104, 0.52), hole, [x, 0.46, -0.105], body_);
  // the barrel: half a cylinder that turns with the key and the lower pins in it
  const plug = new THREE.Group(); plug.name = 'barrel'; g.add(plug); const half = new THREE.CylinderGeometry(R, R, 1.18, 64, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(0); add(half, plugM, [-0.02, 0, 0], plug); add(new THREE.PlaneGeometry(1.18, 2 * R), plugM, [-0.02, 0, -0.012], plug); add(new THREE.PlaneGeometry(1.18, 0.21), hole, [-0.02, -0.05, -0.008], plug); for (const x of X) add(new THREE.PlaneGeometry(0.1, 0.2), hole, [x, 0.1, -0.007], plug);
  const cuts = [0.02, -0.05, 0.05, -0.02, -0.07], bit = wrong ? [-0.06, 0.05, -0.03, 0.06, 0.03] : cuts, long = cuts.map((c) => R - c), rest = -0.12;   // a lower pin is as long as its own cut is deep: that is the secret of the lock
  const top = (x) => { if (x < -0.56) return -9; if (x < -0.46) return rest - 0.03 + (x + 0.56) / 0.1 * 0.13; for (let i = 0; i < 5; i++) { const d = Math.abs(x - X[i]); if (d < 0.022) return bit[i]; if (d < 0.08) return bit[i] + (0.085 - bit[i]) * (d - 0.022) / 0.058; } return x < -0.44 ? Math.min(0.085, -0.02 + (x + 0.46) * 5) : 0.085; };   // height of the key's edge
  const key = new THREE.Group(); key.name = 'key'; plug.add(key); { const s = new THREE.Shape(); s.moveTo(-0.56, -0.145); for (let i = 0; i <= 260; i++) { const x = -0.558 + i / 260 * 1.06; s.lineTo(x, Math.max(-0.14, top(x))); } s.lineTo(0.62, 0.085); s.lineTo(0.62, -0.15); s.lineTo(-0.52, -0.15); const blade = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 2 }); add(blade, keyM, [0, 0, 0.0], key);
    const b = new THREE.Shape(); b.absarc(0, 0, 0.25, 0, Math.PI * 2); const o = new THREE.Path(); o.absarc(0.1, 0, 0.07, 0, Math.PI * 2); b.holes.push(o); add(new THREE.ExtrudeGeometry(b, { depth: 0.035, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 5, curveSegments: 48 }), keyM, [0.84, -0.03, -0.005], key); }
  const pin = (m, L, r = 0.043) => { const c = 0.014, geo = new THREE.LatheGeometry([[0, 0], [r - c, 0], [r, c], [r, L - c], [r - c, L], [0, L]].map(([x, y]) => new THREE.Vector2(x, y)), 32); return add(geo, m, [0, 0, 0.012]); };
  const lows = X.map((x, i) => { const p = pin(lowM, long[i]); plug.add(p); return p; }), tops = X.map(() => pin(topM, 0.15)), coil = new THREE.CatmullRomCurve3(Array.from({ length: 97 }, (_, i) => V(0.033 * Math.cos(i / 96 * Math.PI * 14), i / 96, 0.033 * Math.sin(i / 96 * Math.PI * 14)))), springs = X.map((x) => add(new THREE.TubeGeometry(coil, 200, 0.0065, 8), spr, [x, 0, 0.012]));
  const mark = add(new THREE.BoxGeometry(1.0, 0.007, 0.004), line, [-0.04, R + 0.004, 0.062]); mark.castShadow = false; mark.userData.noAO = true; mark.visible = false; mark.name = 'line';
  for (const [n, L] of [['pin', lows], ['driver', tops], ['spring', springs]]) L.forEach((q, i) => (q.name = n + (i + 1)));
  const good = new THREE.Color('#4CFF7A'), bad = new THREE.Color('#FF3B30');
  return { group: g, mats: [keyM], part: (n) => g.getObjectByName(n), update(k, t) {
    const inn = clamp(k), sl = 1.35 * (1 - inn), want = clamp(k - 1), turn = wrong ? 0.035 * want * Math.sin(t * 38) : want * 1.25; key.position.x = sl; key.visible = inn > 0.001; plug.rotation.x = turn;
    X.forEach((x, i) => { const y = Math.max(rest, inn > 0 ? top(x - sl) : -9), h = y + long[i]; lows[i].position.set(x, y, 0.012); const b = Math.max(want > 0.02 && !wrong ? R : h, wrong ? h : 0); tops[i].position.set(x, b, 0.012); springs[i].position.y = b + 0.15; springs[i].scale.y = 0.705 - b - 0.15; });
    mark.visible = inn > 0.97; line.color.copy(wrong ? bad : good); line.opacity = sm(inn, 0.97, 1) * (0.75 + 0.25 * Math.sin(t * 9)) * (1 - 0.6 * want); } };
}

/** a clear bubble helmet with a metal neck ring; ride it on a head: "stick": "man.head". Radius about 0.19 at size 1. "fill" 1 mists the glass over */
export function helmet() {
  const g = new THREE.Group(), glass = new THREE.MeshPhysicalMaterial({ color: '#DDF3FF', roughness: 0.03, transparent: true, opacity: 0.16, depthWrite: false, clearcoat: 1, envMapIntensity: 1.6 }), mist = new THREE.MeshStandardMaterial({ color: '#EAF4F8', roughness: 1, transparent: true, opacity: 0, depthWrite: false }), steel = new THREE.MeshPhysicalMaterial({ color: '#C7CED6', metalness: 0.85, roughness: 0.28 });
  const dome = new THREE.SphereGeometry(0.19, 96, 64, 0, Math.PI * 2, 0, 2.25), a = new THREE.Mesh(dome, glass), b = new THREE.Mesh(dome, mist), r = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.018, 24, 96), steel), r2 = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.012, 20, 96), new THREE.MeshStandardMaterial({ color: '#C0392B', roughness: 0.5 })); r.rotation.x = r2.rotation.x = Math.PI / 2; r.position.y = -0.122; r2.position.y = -0.15; a.renderOrder = 8; b.renderOrder = 7; b.scale.setScalar(0.985); a.userData.noAO = b.userData.noAO = true; g.add(a, b, r, r2);
  const o = new THREE.Group(); g.position.set(0, -0.055, 0.005); g.scale.setScalar(1.08); o.add(g); a.name = 'glass'; b.name = 'mist'; r.name = 'ring'; r2.name = 'seal'; return { group: o, mats: [], part: (n) => o.getObjectByName(n), update(k) { mist.opacity = 0.55 * clamp(k); } };
}

// ── build: any object or machine out of parts, written in film.json ──
// color (used when the part gives none), roughness, metalness, clearcoat, grain (how uneven the surface is), brushed (fine lines)
const LOOKS = {
  plain: ['#FFFFFF', 0.45, 0, 0.3, 0, 0], paint: ['#D8432F', 0.32, 0, 0.7, 0.25, 0], plastic: ['#2B2F36', 0.42, 0, 0.35, 0.15, 0], rubber: ['#1B1D21', 0.9, 0, 0, 0.5, 0], paper: ['#EFE9DC', 0.95, 0, 0, 0.5, 0], wood: ['#A8703F', 0.7, 0, 0.1, 0.6, 1.6], wet: ['#C8504A', 0.12, 0, 1, 0, 0], ceramic: ['#F3EFE6', 0.2, 0, 1, 0.1, 0], concrete: ['#9A9A96', 0.95, 0, 0, 1.2, 0],
  metal: ['#D3D8DE', 0.3, 0.85, 0.1, 0.35, 0], steel: ['#B9C1CA', 0.34, 0.9, 0, 0.45, 0.6], brushed: ['#C4CAD1', 0.48, 0.75, 0, 0.3, 1.4], iron: ['#5C636B', 0.62, 0.6, 0, 1.3, 0], chrome: ['#EEF1F4', 0.08, 1, 0, 0, 0], copper: ['#D9793F', 0.3, 0.9, 0.2, 0.35, 0], brass: ['#D9AE4C', 0.3, 0.9, 0.1, 0.4, 0.3], gold: ['#F2C14E', 0.22, 0.95, 0, 0.2, 0], rust: ['#8A4A2B', 0.9, 0.25, 0, 1.6, 0],
};
const NOISE = `float bh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** "mat": how a surface takes light. glass (see-through), glow (gives light), or one of LOOKS. Real metal is never even: small marks change its shine and its bumps. "flow": beads of light run along a wire */
export function look(name = 'plain', color, flow = 0) {
  if (name === 'glass') { const m = new THREE.MeshPhysicalMaterial({ color: color || '#DFF2FF', roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.24, depthWrite: false, envMapIntensity: 1.7, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'glass-rim'; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = min(1.0, diffuseColor.a + 0.6 * pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)))), 2.0));\n#include <opaque_fragment>'); }; return m; }   // glass is seen by its edges
  if (name === 'glow') return new THREE.MeshPhysicalMaterial({ color: color || '#FFC24A', emissive: color || '#FFC24A', emissiveIntensity: 1.1, roughness: 0.6 });
  const q = LOOKS[name]; if (!q) throw new Error(`mat "${name}"? Use glass, glow, ${Object.keys(LOOKS)}`);
  const m = new THREE.MeshPhysicalMaterial({ color: color || q[0], roughness: q[1], metalness: q[2], clearcoat: q[3], clearcoatRoughness: 0.22, envMapIntensity: q[2] > 0.5 ? 1.35 : 1 }), U = m.userData.U = { uGrain: { value: q[4] }, uLines: { value: q[5] }, uBeads: { value: flow }, uPhase: { value: 0 }, uFlow: { value: 0 } };
  if (q[2] > 0.55) { const h = m.color.getHSL({}).l; if (h < 0.28) m.metalness *= Math.max(0.3, h / 0.28); }   // dark metal shows only dark reflections: a black hole. Treat it as painted
  if (!q[4] && !q[5] && !flow) return m;
  m.customProgramCacheKey = () => 'surface-1'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying float vAlong;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vAlong = uv.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj; varying float vAlong; uniform float uGrain, uLines, uBeads, uPhase, uFlow; ${NOISE}\nfloat relief(vec3 p){return (bn(p*46.)*.6+bn(p*120.)*.4)*uGrain;}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat gA = bn(vObj*9.)*.6+bn(vObj*31.)*.4, gL = bn(vec3(vObj.x*6., vObj.y*420., vObj.z*6.)); diffuseColor.rgb *= 1.0 - 0.22*uGrain*(gA-.35) - 0.16*uLines*(gL-.5);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + 0.28*uGrain*(gA-.5) + 0.2*uLines*(gL-.5), 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float h0 = relief(vObj); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float hx = relief(vObj + dFdx(vObj)) - h0, hy = relief(vObj + dFdy(vObj)) - h0; vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1), near = clamp(1.0 - length(fwidth(vObj)) * 90.0, 0.0, 1.0); normal = normalize(abs(dt) * normal - 0.0011 * near * sign(dt) * (hx * r1 + hy * r2)); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uFlow > 0.001) { float b = fract(vAlong * uBeads - uPhase); totalEmissiveRadiance += vec3(1.0, 0.86, 0.32) * uFlow * (0.02 + 1.7 * exp(-pow((b - 0.5) * 9.0, 2.0))); }');
  }; return m;
}
/** three's helper takes points nearer than 1 cm for one point, which gives small round things flat sides: do it 100 times larger */
const creased = (g, a) => toCreasedNormals(g.scale(100, 100, 100), a).scale(0.01, 0.01, 0.01);
const outline = (P, w, h, r, x = 0, y = 0) => { const a = w / 2, b = h / 2, q = Math.min(r, a, b), k = 0.4477 * q; P.moveTo(x - a + q, y - b); P.lineTo(x + a - q, y - b); P.bezierCurveTo(x + a - k, y - b, x + a, y - b + k, x + a, y - b + q); P.lineTo(x + a, y + b - q); P.bezierCurveTo(x + a, y + b - k, x + a - k, y + b, x + a - q, y + b); P.lineTo(x - a + q, y + b); P.bezierCurveTo(x - a + k, y + b, x - a, y + b - k, x - a, y + b - q); P.lineTo(x - a, y - b + q); P.bezierCurveTo(x - a, y - b + k, x - a + k, y - b, x - a + q, y - b); return P; };
/** turn an outline [[radius, height], ...] round the upright axis. "open": degrees cut out at the front, with solid cut faces */
function turned(pts, open = 0, seg = 96, sharp = true) {
  const v = pts.map((p) => new THREE.Vector2(...p)), o = open * Math.PI / 180; let g = new THREE.LatheGeometry(v, seg, o / 2, Math.PI * 2 - o); if (sharp) g = creased(g, 0.7); if (!o) return g;
  const face = (phi, flip) => { let f = new THREE.ShapeGeometry(new THREE.Shape(v)); f = f.toNonIndexed().rotateY(phi - Math.PI / 2); if (flip) { f.scale(1, 1, 1); } f.computeVertexNormals(); return f; };
  return mergeGeometries([g.index ? g.toNonIndexed() : g, face(o / 2), face(Math.PI * 2 - o / 2, true)]);
}
const pair = (s, d) => (Array.isArray(s) ? s : [s ?? d[0], s ?? d[1]]);
class Winding extends THREE.Curve {   // a wire wound round and round an upright core, round or square
  constructor(w, d, h, n, layers, th) { super(); Object.assign(this, { w, d, h, n, layers, th }); }
  getPoint(u, o = V()) { const k = u * this.layers, l = Math.min(this.layers - 1, Math.floor(k)), f = k - l, y = (l % 2 ? 1 - f : f) - 0.5, a = u * this.layers * this.n * Math.PI * 2, sq = this.d != null, x = Math.cos(a), z = Math.sin(a), q = sq ? 1 / Math.pow(x ** 6 + z ** 6, 1 / 6) : 1, r = l * this.th * 0.9; return o.set(x * q * (this.w / 2 + r), y * this.h, z * q * ((sq ? this.d : this.w) / 2 + r)); }
}
const FORMS = {
  /** size [wide, high, deep]; "round" rounds the corners of the front; "holes" [{at: [x, y], size: across or [wide, high], round}] go right through from front to back */
  box: ({ size = 0.3, round, holes = [] }) => {
    const [w, h, d] = Array.isArray(size) ? size : [size, size, size], b = Math.min(0.02, Math.min(w, h, d) * 0.12), s = outline(new THREE.Shape(), w - 2 * b, h - 2 * b, Math.max(0, (round ?? Math.min(w, h) * 0.04) - b) || b * 0.5);
    for (const q of holes) { const [x, y] = Array.isArray(q.size) ? q.size : [q.size ?? 0.05, q.size ?? 0.05], c = Math.min(b, x * 0.2, y * 0.2); s.holes.push(outline(new THREE.Path(), x + 2 * c, y + 2 * c, (q.round ?? Math.min(x, y) / 2) + c, ...(q.at || [0, 0]))); }
    const e = Math.min(b, ...holes.map((q) => 0.2 * Math.min(...[].concat(q.size ?? 0.05)))); return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelSize: e, bevelThickness: b, bevelSegments: 4, curveSegments: 24 }).translate(0, 0, -d / 2 + b);
  },
  ball: ({ size = 0.3 }) => new THREE.SphereGeometry(0.5, 64, 40).scale(...(Array.isArray(size) ? size : [size, size, size])),
  /** size [across, high], standing up; "top": across at the top (0 = a cone); "sides": 6 = a nut or bolt head; "open": degrees cut away at the front */
  cylinder: ({ size = [0.2, 0.4], top, sides, open }) => { const [w, h] = pair(size), a = w / 2, q = (top ?? w) / 2, b = Math.min(0.012, Math.min(a, h) * 0.12); return turned([[0, -h / 2], [a - b, -h / 2], [a, -h / 2 + b], ...(q ? [[q, h / 2 - b], [Math.max(0, q - b), h / 2]] : []), [0, h / 2]], open, sides || 96); },
  /** a hollow shell, housing or pipe: size [across, high], "wall" thickness, "open": degrees cut away at the front so the inside shows */
  shell: ({ size = [0.6, 0.6], wall = 0.03, open }) => { const [w, h] = pair(size), a = w / 2, i = a - wall, b = Math.min(0.01, wall * 0.25, h * 0.2); return turned([[i, -h / 2], [a - b, -h / 2], [a, -h / 2 + b], [a, h / 2 - b], [a - b, h / 2], [i, h / 2], [i, -h / 2]], open); },
  /** size: across; "thick": of the ring itself */
  ring: ({ size = 0.3, thick = 0.03 }) => new THREE.TorusGeometry(size / 2, thick / 2, 24, 96),
  /** "profile" [[radius, height], ...] from bottom to top, turned on a lathe: bottles, bowls, bulbs, rockets, wheels. "open" as above needs a closed profile */
  lathe: ({ profile, open }) => turned(new THREE.CatmullRomCurve3(profile.map(([x, y]) => V(x, y, 0)), false, 'centripetal').getPoints(profile.length * 12).map((p) => [Math.max(0, p.x), p.y]), open, 96, false),
  /** a round bar, pipe, wire or rope through "path" [[x, y, z], ...] */
  tube: ({ path, thick = 0.03 }) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map((p) => V(...p)), false, 'centripetal'), path.length * 24, thick / 2, 20),
  /** a wire winding standing up: size [across, high] round, or [wide, high, deep] square; "turns", "layers", "thick" of the wire */
  coil: ({ size = [0.2, 0.3], turns = 10, layers = 1, thick = 0.015 }) => new THREE.TubeGeometry(new Winding(size[0], size[2], size[1] - thick, turns, layers, thick), Math.min(3600, turns * layers * 40), thick / 2, 10),
  /** a spring is a coil with air between its turns */
  spring: ({ size = [0.1, 0.3], turns = 7, thick = 0.014 }) => new THREE.TubeGeometry(new Winding(size[0], undefined, size[1] - thick, turns, 1, thick), turns * 48, thick / 2, 12),
  /** any flat shape made thick: "points" [[x, y], ...] drawn facing you, "deep": a hull, a roof, a blade, a flag, a mountain */
  outline: ({ points, deep = 0.2 }) => { const b = Math.min(0.012, deep * 0.1); return new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep - 2 * b, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 3 }).translate(0, 0, -deep / 2 + b); },
  /** lies facing you: size across, "deep", "teeth", "hole" in the middle */
  gear: ({ size = 0.4, deep = 0.06, teeth = 18, hole = 0.08 }) => {
    const R = size / 2, m = size / (teeth + 2), r = R - 2.2 * m, s = new THREE.Shape(), st = Math.PI * 2 / teeth; for (let i = 0; i < teeth; i++) for (const [k, q] of [[-0.27, r], [-0.13, R], [0.13, R], [0.27, r]]) { const a = (i + k) * st; s[i || k > -0.27 ? 'lineTo' : 'moveTo'](q * Math.cos(a), q * Math.sin(a)); }
    s.closePath(); s.holes.push(new THREE.Path().absarc(0, 0, hole / 2, 0, Math.PI * 2, true)); const b = Math.min(0.006, m * 0.15); return new THREE.ExtrudeGeometry(s, { depth: deep - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -deep / 2 + b);
  },
  /** a word or letter painted on, facing you: "text", "size" its height, "color"; "wide": the room it has, longer words get smaller */
  label: ({ size = 0.08, text = 'N', wide }) => new THREE.PlaneGeometry(wide ?? size * 0.72 * Math.max(1, String(text).length), size * 1.1),
  /** a propeller, fan or turbine wheel facing you: size across, "blades", "deep", "twist" degrees; "wide": slim blades this wide at the root, as on a wind turbine */
  fan: ({ size = 0.5, blades = 7, deep = 0.08, twist = 35, hub = 0.12, wide }) => {
    const G = [new THREE.CylinderGeometry(hub / 2, hub / 2, deep * 1.2, 48).rotateX(Math.PI / 2).toNonIndexed()], L = size / 2 - hub * 0.4, w = wide ?? Math.min(0.95 * Math.PI * size / 2 / blades, size * 0.3);
    for (let i = 0; i < blades; i++) { const g = new THREE.BoxGeometry(w, L, 0.012, 8, 16, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const v = V().fromBufferAttribute(p, j), k = clamp(v.y / L + 0.5), a = twist * Math.PI / 180 * (1.25 - 0.5 * k), x = v.x * (wide ? 1 - 0.72 * k : 0.55 + 0.45 * Math.sqrt(k)), z = v.z + 0.12 * (x * x) / w; p.setXYZ(j, x * Math.cos(a) - z * Math.sin(a), v.y + size / 2 - L / 2, x * Math.sin(a) + z * Math.cos(a)); } g.rotateZ(i * Math.PI * 2 / blades); G.push(g.toNonIndexed()); }
    const g = mergeGeometries(G); return creased(g, 0.6);
  },
};
const letters = (text, size = 0.08, wide = size * 0.72 * Math.max(1, String(text).length)) => { const c = document.createElement('canvas'), a = wide / (size * 1.1); c.height = Math.min(282, 2048 / a); c.width = c.height * a; const x = c.getContext('2d'); x.font = `900 ${c.height * 0.88}px Inter`; const w = x.measureText(text).width; if (w > c.width * 0.96) x.font = `900 ${c.height * 0.88 * c.width * 0.96 / w}px Inter`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, c.width / 2, c.height * 0.54); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
const painted = (p) => new THREE.MeshPhysicalMaterial({ color: p.color || '#FFFFFF', map: letters(p.text ?? '', p.size, p.wide), transparent: true, alphaTest: 0.35, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
const FIELDS = 'text is name at size turn color mat round holes top sides open wall thick profile path turns layers teeth hole deep points blades twist hub wide fog clear light flow to repeat parts spin axis'.split(' '), TO = 'at turn color fog clear light scale'.split(' '), AXIS = { x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1) };
/** parts: [{ is, at, size, turn: [x, y, z] degrees, color, mat, ..., to: {at, turn, color, fog, clear, scale} }]. "fill" 1 brings every part to its "to"; with "to": [first, second] "fill" 2 goes on to the second.
 *  { is: "group", parts, spin: 1, axis: "x" }: parts that turn together when the object is told to "run"; spin -2 = twice as fast the other way */
export function build({ parts, words = {} } = {}) {
  if (!parts?.length) throw new Error('"build" needs "parts"'); const g = new THREE.Group(), mats = [], P = [], spins = [], wires = [], rad = (q) => (q || [0, 0, 0]).map((v) => v * Math.PI / 180);
  const add = (p, into) => {
    if (p.is === 'label' && p.name in words) p = { ...p, text: words[p.name] };
    if (p.is !== 'group' && !FORMS[p.is]) throw new Error(`part "${p.is}"? Use group, ${Object.keys(FORMS)}`); const bad = Object.keys(p).find((k) => !FIELDS.includes(k)) || [].concat(p.to || []).flatMap(Object.keys).find((k) => !TO.includes(k)); if (bad) throw new Error(`part ${p.name || p.is}: "${bad}"? Use ${FIELDS}; in "to": ${TO}`);
    if (p.repeat) { const { n, step = [0, 0, 0], around } = p.repeat, one = { ...p, repeat: undefined }; delete one.repeat; for (let i = 0; i < n; i++) { const h = new THREE.Group(); h.position.set(...step.map((v) => v * i)); if (around) h.quaternion.setFromAxisAngle(AXIS[around], i / n * Math.PI * 2); into.add(h); add(i ? { ...one, name: p.name && `${p.name}${i + 1}` } : one, h); } return; }
    let o, m = null; const glass = p.mat === 'glass';
    if (p.is === 'group') { o = new THREE.Group(); const inner = new THREE.Group(); o.add(inner); if (p.spin) spins.push([inner, AXIS[p.axis || 'y'], p.spin]); for (const q of p.parts || []) add(q, inner); }
    else {
      if (Array.isArray(p.size) && p.size.length === 1) p = { ...p, size: p.size[0] }; const geo = FORMS[p.is](p); geo.computeBoundingBox(); if (!(geo.boundingBox.getSize(V()).length() > 0)) throw new Error(`part ${p.name || p.is}: "size" ${JSON.stringify(p.size)} does not fit a ${p.is}. ${/ball|box/.test(p.is) ? 'Use one number or [wide, high, deep]' : /ring|gear|fan|label/.test(p.is) ? 'Use one number' : 'Use [across, high]'}`); const len = p.flow ? (geo.parameters?.path?.getLength() ?? 1) : 0; m = p.is === 'label' ? painted(p) : look(p.mat, p.color, p.flow ? Math.max(1, Math.round(len / 0.13)) : 0); o = new THREE.Mesh(geo, m); if (p.is === 'lathe' || p.is === 'fan' || p.open) m.side = THREE.DoubleSide;
      o.castShadow = o.receiveShadow = !glass; if (glass) { o.userData.noAO = true; o.renderOrder = 6; } mats.push(m); if (p.flow) wires.push([m.userData.U, p.flow === true ? 1 : p.flow]);
    }
    o.position.set(...(p.at || [0, 0, 0])); o.rotation.set(...rad(p.turn)); into.add(o);
    const s = [{ at: p.at || [0, 0, 0], turn: rad(p.turn), c: m?.color.clone(), fog: p.fog || 0, clear: p.clear || 0, light: p.light || 0, scale: 1 }]; for (const q of [].concat(p.to || [])) { const l = s[s.length - 1]; s.push({ at: q.at || l.at, turn: q.turn ? rad(q.turn) : l.turn, c: q.color ? new THREE.Color(q.color) : l.c, fog: q.fog ?? l.fog, clear: q.clear ?? l.clear, light: q.light ?? l.light, scale: q.scale ?? l.scale }); }
    let lamp = null; if (s.some((q) => q.light)) o.add(lamp = new THREE.PointLight(s[s.length - 1].c.clone().lerp(new THREE.Color('#FFFFFF'), 0.55), 0, 7, 1.7));   // it lights what is near
    o.userData.part = p.name;   // telemetry.js measures a named part without the named parts in it
    P.push({ o, m, s, lamp, glass, glow: p.mat === 'glow', name: p.name, is: p.is, p });
  };
  for (const p of parts) add(p, g);
  const white = new THREE.Color('#EEF4F7');
  /** k: "fill"; turned: how many turns the machine has made; flow: strength of the current; phase: how far it has run */
  return { group: g, mats, part: (n) => P.find((p) => p.name === n)?.o, list: () => P.filter((p) => p.m), write(n, text) { const q = P.find((p) => p.name === n && p.is === 'label'); if (!q) throw new Error(`no label named "${n}". There are: ${P.filter((p) => p.is === 'label' && p.name).map((p) => p.name).join(', ') || 'none'}`); const k = String(text ?? q.p.text ?? ''), T = q.maps ||= {}; q.m.map = T[k] ||= letters(k, q.p.size, q.p.wide); }, update(k, t, turned = 0, flow = 0, phase = 0) {
    for (const [o, ax, r] of spins) o.quaternion.setFromAxisAngle(ax, turned * r * Math.PI * 2); for (const [U, way] of wires) { U.uFlow.value = flow; U.uPhase.value = phase * way; }
    for (const p of P) { const i = Math.min(p.s.length - 1, Math.floor(Math.max(0, k))), a = p.s[i], b = p.s[Math.min(p.s.length - 1, i + 1)], f = clamp(k - i), L = (x, y) => x + (y - x) * f, fog = L(a.fog, b.fog), clear = L(a.clear, b.clear), z = L(a.scale, b.scale); p.o.position.set(...a.at.map((v, j) => L(v, b.at[j]))); p.o.rotation.set(...a.turn.map((v, j) => L(v, b.turn[j]))); p.o.scale.setScalar(Math.max(z, 1e-3)); p.o.visible = z > 0.004 && clear < 0.995;
      if (p.lamp) p.lamp.intensity = L(a.light, b.light); if (!p.m) continue; const c = a.c.clone().lerp(b.c, f); if (p.glass) { c.lerp(white, fog); p.m.opacity = (0.24 + 0.62 * fog) * (1 - clear); p.m.roughness = 0.04 + 0.9 * fog; } else { const see = clear > 0.004; if (p.m.transparent !== see) { p.m.transparent = see; p.m.needsUpdate = true; } p.m.opacity = 1 - clear; p.m.depthWrite = clear < 0.35; p.o.castShadow = clear < 0.35; p.o.userData.noAO = clear > 0.35; p.o.renderOrder = see ? 5 : 0; } p.m.userData.c = c; if (p.glow) p.m.userData.e = c; }
  } };
}
