// Ready objects for films that are not about the body: planets, a lock cut open, a space helmet.
// Each returns { group, mats (take "colour"), update(amount, t) (driven by "fill") }.
import * as THREE from 'three';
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
  return { group: g, mats: [m], update(k, t) { U.uOut.value = clamp(k); U.uT.value = t; ball.rotation.y = -1.2 + t * 0.03; if (clouds) { clouds.rotation.y = t * 0.045; clouds.material.opacity = 1 - 0.97 * clamp(k); } } };
}

/**
 * A pin tumbler lock cut open along its middle, about 1.3 wide at size 1, front towards +z.
 * "fill": 0 no key, 1 the key is all the way in, 2 the barrel has turned. "wrong": true gives it a key that does not fit: it only rattles.
 */
export function lock({ wrong = false } = {}) {
  const g = new THREE.Group(), X = [-0.36, -0.2, -0.04, 0.12, 0.28], R = 0.2, metal = (color, roughness = 0.3, metalness = 0.75) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat: 0.3 });
  const body = metal('#A3B1C2', 0.45, 0.55), plugM = metal('#C9A24A', 0.55, 0.6), hole = metal('#262B33', 0.7, 0.4), keyM = metal('#F1F4F7', 0.3, 0.45), lowM = metal('#FFC93C', 0.25), topM = metal('#E0483A', 0.28), spr = metal('#D5DCE4', 0.25), line = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true });
  const add = (geo, m, p, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const plate = (w, h, d, r = 0.02) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -d); };
  // the housing: a back wall, and solid metal between the five shafts so they read as shafts
  add(plate(1.16, 1.16, 0.12), body, [-0.02, 0.18, -0.12]); const xs = [-0.6, ...X, 0.56]; for (let i = 0; i < 6; i++) { const a = i ? xs[i] + 0.052 : -0.6, b = i < 5 ? xs[i + 1] - 0.052 : 0.56; add(plate(b - a, 0.5, 0.16, 0.008), body, [(a + b) / 2, R + 0.012 + 0.25, 0.04]); }
  add(plate(1.16, 0.06, 0.16, 0.01), body, [-0.02, 0.735, 0.04]); add(plate(1.16, 0.15, 0.16, 0.01), body, [-0.02, -0.325, 0.04]); for (const x of X) add(new THREE.PlaneGeometry(0.104, 0.52), hole, [x, 0.46, -0.105]);
  // the barrel: half a cylinder that turns with the key and the lower pins in it
  const plug = new THREE.Group(); g.add(plug); const half = new THREE.CylinderGeometry(R, R, 1.18, 64, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(0); add(half, plugM, [-0.02, 0, 0], plug); add(new THREE.PlaneGeometry(1.18, 2 * R), plugM, [-0.02, 0, -0.012], plug); add(new THREE.PlaneGeometry(1.18, 0.21), hole, [-0.02, -0.05, -0.008], plug); for (const x of X) add(new THREE.PlaneGeometry(0.1, 0.2), hole, [x, 0.1, -0.007], plug);
  const cuts = [0.02, -0.05, 0.05, -0.02, -0.07], bit = wrong ? [-0.06, 0.05, -0.03, 0.06, 0.03] : cuts, long = cuts.map((c) => R - c), rest = -0.12;   // a lower pin is as long as its own cut is deep: that is the secret of the lock
  const top = (x) => { if (x < -0.56) return -9; if (x < -0.46) return rest - 0.03 + (x + 0.56) / 0.1 * 0.13; for (let i = 0; i < 5; i++) { const d = Math.abs(x - X[i]); if (d < 0.022) return bit[i]; if (d < 0.08) return bit[i] + (0.085 - bit[i]) * (d - 0.022) / 0.058; } return x < -0.44 ? Math.min(0.085, -0.02 + (x + 0.46) * 5) : 0.085; };   // height of the key's edge
  const key = new THREE.Group(); plug.add(key); { const s = new THREE.Shape(); s.moveTo(-0.56, -0.145); for (let i = 0; i <= 260; i++) { const x = -0.558 + i / 260 * 1.06; s.lineTo(x, Math.max(-0.14, top(x))); } s.lineTo(0.62, 0.085); s.lineTo(0.62, -0.15); s.lineTo(-0.52, -0.15); const blade = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 2 }); add(blade, keyM, [0, 0, 0.0], key);
    const b = new THREE.Shape(); b.absarc(0, 0, 0.25, 0, Math.PI * 2); const o = new THREE.Path(); o.absarc(0.1, 0, 0.07, 0, Math.PI * 2); b.holes.push(o); add(new THREE.ExtrudeGeometry(b, { depth: 0.035, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 5, curveSegments: 48 }), keyM, [0.84, -0.03, -0.005], key); }
  const pin = (m, L, r = 0.043) => { const c = 0.014, geo = new THREE.LatheGeometry([[0, 0], [r - c, 0], [r, c], [r, L - c], [r - c, L], [0, L]].map(([x, y]) => new THREE.Vector2(x, y)), 32); return add(geo, m, [0, 0, 0.012]); };
  const lows = X.map((x, i) => { const p = pin(lowM, long[i]); plug.add(p); return p; }), tops = X.map(() => pin(topM, 0.15)), coil = new THREE.CatmullRomCurve3(Array.from({ length: 97 }, (_, i) => V(0.033 * Math.cos(i / 96 * Math.PI * 14), i / 96, 0.033 * Math.sin(i / 96 * Math.PI * 14)))), springs = X.map((x) => add(new THREE.TubeGeometry(coil, 200, 0.0065, 8), spr, [x, 0, 0.012]));
  const mark = add(new THREE.BoxGeometry(1.0, 0.007, 0.004), line, [-0.04, R + 0.004, 0.062]); mark.castShadow = false; mark.userData.noAO = true; mark.visible = false;
  const good = new THREE.Color('#4CFF7A'), bad = new THREE.Color('#FF3B30');
  return { group: g, mats: [keyM], update(k, t) {
    const inn = clamp(k), sl = 1.35 * (1 - inn), want = clamp(k - 1), turn = wrong ? 0.035 * want * Math.sin(t * 38) : want * 1.25; key.position.x = sl; key.visible = inn > 0.001; plug.rotation.x = turn;
    X.forEach((x, i) => { const y = Math.max(rest, inn > 0 ? top(x - sl) : -9), h = y + long[i]; lows[i].position.set(x, y, 0.012); const b = Math.max(want > 0.02 && !wrong ? R : h, wrong ? h : 0); tops[i].position.set(x, b, 0.012); springs[i].position.y = b + 0.15; springs[i].scale.y = 0.705 - b - 0.15; });
    mark.visible = inn > 0.97; line.color.copy(wrong ? bad : good); line.opacity = sm(inn, 0.97, 1) * (0.75 + 0.25 * Math.sin(t * 9)) * (1 - 0.6 * want); } };
}

/** a clear bubble helmet with a metal neck ring; ride it on a head: "stick": "man.head". Radius about 0.19 at size 1. "fill" 1 mists the glass over */
export function helmet() {
  const g = new THREE.Group(), glass = new THREE.MeshPhysicalMaterial({ color: '#DDF3FF', roughness: 0.03, transparent: true, opacity: 0.16, depthWrite: false, clearcoat: 1, envMapIntensity: 1.6 }), mist = new THREE.MeshStandardMaterial({ color: '#EAF4F8', roughness: 1, transparent: true, opacity: 0, depthWrite: false }), steel = new THREE.MeshPhysicalMaterial({ color: '#C7CED6', metalness: 0.85, roughness: 0.28 });
  const dome = new THREE.SphereGeometry(0.19, 96, 64, 0, Math.PI * 2, 0, 2.25), a = new THREE.Mesh(dome, glass), b = new THREE.Mesh(dome, mist), r = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.018, 24, 96), steel), r2 = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.012, 20, 96), new THREE.MeshStandardMaterial({ color: '#C0392B', roughness: 0.5 })); r.rotation.x = r2.rotation.x = Math.PI / 2; r.position.y = -0.122; r2.position.y = -0.15; a.renderOrder = 8; b.renderOrder = 7; b.scale.setScalar(0.985); a.userData.noAO = b.userData.noAO = true; g.add(a, b, r, r2);
  const o = new THREE.Group(); g.position.set(0, -0.055, 0.005); g.scale.setScalar(1.08); o.add(g); return { group: o, mats: [], update(k) { mist.opacity = 0.55 * clamp(k); } };
}
