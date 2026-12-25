// Places with their own look: a car on the road, a clinic, the inside of the body, and a block of skin cut open.
// Everything moves as a pure function of film time through tick(t).
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
function roundBox(w, h, d, r) { const x = w / 2, y = h / 2, s = new THREE.Shape(); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: 8, curveSegments: 10 }); g.translate(0, 0, -d / 2 + r); return toCreasedNormals(g, 0.5); }
const std = (color, roughness = 0.6, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, ...o });
/** soft round backdrop: bright behind the subject, darker at the edges */
function backdrop(mid, edge, y = 200) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'), g = x.createRadialGradient(128, y, 0, 128, y + 20, 380); g.addColorStop(0, mid); g.addColorStop(1, edge); x.fillStyle = g; x.fillRect(0, 0, 256, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function lights(sc, key, keyI, rim, rimI, rimAt = [2.2, 2.2, -2.2]) {
  const k = new THREE.DirectionalLight(key, keyI), r = new THREE.DirectionalLight(rim, rimI); k.position.set(-2.4, 2.9, 1.9); k.castShadow = true; r.position.set(...rimAt); sc.add(k, k.target, r); return k;
}
function box(sc, w, h, d, at, mat, r = 0.03, rot = [0, 0, 0]) { const m = new THREE.Mesh(roundBox(w, h, d, Math.min(r, w / 2.02, h / 2.02, d / 2.02)), mat); m.position.set(...at); m.rotation.set(...rot); m.receiveShadow = true; sc.add(m); return m; }
function rod(sc, a, b, r, mat) { const A = V(...a), B = V(...b), m = new THREE.Mesh(new THREE.CapsuleGeometry(r, A.distanceTo(B), 8, 16), mat); m.position.copy(A).lerp(B, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize()); sc.add(m); return m; }

/** a tree crown one metre in radius: leaves in uneven clumps round a dark heart, lit like one soft volume */
function leaves(clumps = 13, each = 46) {
  const P = [], N = [], C = [], c = V(), d = V(), a = V(), b = V(), p = V(), core = new THREE.IcosahedronGeometry(1, 2).attributes.position;
  for (let i = 0; i < clumps; i++) {
    const h = 1 - 2 * (i + 0.5) / clumps, an = i * 2.4, r = 0.36 + 0.2 * rnd(i, 1), w = Math.sqrt(1 - h * h); c.set(w * Math.cos(an), h * 0.9, w * Math.sin(an)).multiplyScalar(0.62 + 0.12 * rnd(i, 2));
    for (let j = 0; j < core.count; j++) { d.fromBufferAttribute(core, j); p.copy(c).addScaledVector(d, r * 0.86); P.push(p.x, p.y, p.z); d.addScaledVector(c, 0.8).normalize(); N.push(d.x, d.y, d.z); C.push(0.5, 0.56, 0.45); }
    for (let j = 0; j < each; j++) {
      const u = 1 - 2 * (j + 0.5) / each, f = j * 2.4 + i, q = Math.sqrt(1 - u * u); d.set(q * Math.cos(f), u, q * Math.sin(f)); a.set(rnd(j, i) - 0.5, rnd(j, i + 20) - 0.5, rnd(j, i + 40) - 0.5).cross(d).normalize(); b.crossVectors(d, a).addScaledVector(d, 0.7 * rnd(j, i + 60)).normalize();
      const s = 0.12 + 0.07 * rnd(j, i + 80), n = d.clone().addScaledVector(c, 0.8).normalize(), l = 0.75 + 0.55 * rnd(j, i + 100) + 0.15 * n.y; p.copy(c).addScaledVector(d, r * (0.88 + 0.2 * rnd(j, i + 90)));
      for (const [x, y] of [[-1, 0], [0, -0.55], [0, 0.55], [0, 0.55], [0, -0.55], [1, 0]]) { P.push(p.x + s * (a.x * x + b.x * y), p.y + s * (a.y * x + b.y * y), p.z + s * (a.z * x + b.z * y)); N.push(n.x, n.y, n.z); C.push(l, l, l * 0.85); }
    }
  }
  const g = new THREE.BufferGeometry(); for (const [n, v] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(n, new THREE.Float32BufferAttribute(v, 3)); return g;
}

/** the driver's seat of a moving car. The driver sits at [0, 0], looks along +z; film him through the windscreen ("from": [0..40, 0..12]) */
export function car(env, w) {
  const sc = new THREE.Scene(); sc.environment = env; sc.environmentIntensity = 0.55;
  const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [[0, '#5FB4EE'], [0.5, '#BFE6FA'], [0.62, '#F6F1D8'], [1, '#E8E2BE']].forEach(([k, q]) => g.addColorStop(k, q)); x.fillStyle = g; x.fillRect(0, 0, 8, 256); const sky = new THREE.CanvasTexture(c); sky.colorSpace = THREE.SRGBColorSpace; sc.background = sky;
  const key = lights(sc, '#FFF0D2', 3.6, '#DDF1FF', 2.2, [2.4, 1.6, -1.2]);
  // road and countryside slide past
  const rc = document.createElement('canvas'); rc.width = 128; rc.height = 256; const q = rc.getContext('2d'); q.fillStyle = '#5b6068'; q.fillRect(0, 0, 128, 256); q.fillStyle = '#f2efe2'; q.fillRect(61, 20, 6, 110); q.fillRect(5, 0, 4, 256); q.fillRect(119, 0, 4, 256); const rt = new THREE.CanvasTexture(rc); rt.colorSpace = THREE.SRGBColorSpace; rt.wrapT = THREE.RepeatWrapping; rt.repeat.set(1, 16);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 130), new THREE.MeshStandardMaterial({ map: rt, roughness: 0.95 })); road.rotation.x = -Math.PI / 2; road.position.set(1.8, -0.25, -30); sc.add(road);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(200, 160), std('#86B84E', 1)); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.28, -30); sc.add(grass);
  const N = 70, crown = new THREE.InstancedMesh(leaves(), std('#A9D07A', 0.95, { vertexColors: true, side: THREE.DoubleSide }), N), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 1.6, 10), std('#7A5636', 0.95), N); crown.frustumCulled = trunk.frustumCulled = false; for (let i = 0; i < N; i++) crown.setColorAt(i, new THREE.Color().setHSL(0.24 + 0.07 * rnd(i, 5), 0.5, 0.36 + 0.14 * rnd(i, 6))); sc.add(crown, trunk);
  // the cabin (UK car: the driver sits on the right, the empty seat is at his left)
  const dark = std('#2B2F36', 0.7), trim = std('#3A4049', 0.55), seat = std('#7C5B45', 0.8, { sheen: 0.4 }), paint = std('#D9483B', 0.3, { clearcoat: 1 }), cx = 0.36;
  for (const sx of [0, 0.74]) { box(sc, 0.5, 0.66, 0.14, [sx, 0.82, -0.27], seat, 0.069, [-0.16, 0, 0]); box(sc, 0.27, 0.17, 0.09, [sx, 1.27, -0.33], seat, 0.0445, [-0.1, 0, 0]); box(sc, 0.52, 0.16, 0.5, [sx, 0.42, 0.02], seat, 0.06); }
  box(sc, 1.5, 0.5, 0.2, [cx, 0.78, -1.15], seat, 0.08, [-0.2, 0, 0]);   // back bench
  box(sc, 1.62, 0.2, 0.42, [cx, 0.86, 0.86], dark, 0.099); box(sc, 1.6, 0.06, 0.28, [cx, 0.945, 0.97], dark, 0.029);   // dashboard
  for (const s of [-1, 1]) { const px = cx + s * 0.86; box(sc, 0.09, 0.62, 2.3, [px, 0.62, -0.25], trim, 0.04); rod(sc, [px, 0.96, 0.98], [px - s * 0.12, 1.5, 0.2], 0.028, paint); rod(sc, [px - s * 0.12, 1.5, 0.2], [px - s * 0.12, 1.5, -1.05], 0.03, paint); rod(sc, [px - s * 0.12, 1.5, -1.05], [px, 0.96, -1.45], 0.035, paint); rod(sc, [px - s * 0.06, 0.94, -0.42], [px - s * 0.12, 1.46, -0.42], 0.028, dark); }
  box(sc, 1.56, 0.05, 1.3, [cx, 1.53, -0.43], std('#D8D2C6', 0.95), 0.025); rod(sc, [cx - 0.74, 1.5, 0.2], [cx + 0.74, 1.5, 0.2], 0.028, paint); rod(sc, [cx - 0.74, 1.5, -1.05], [cx + 0.74, 1.5, -1.05], 0.03, paint);
  const wheel = new THREE.Group(), rim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.016, 20, 64), dark); wheel.add(rim); for (const an of [0.35, Math.PI - 0.35, -Math.PI / 2]) { const s = new THREE.Mesh(roundBox(0.165, 0.03, 0.02, 0.009), trim); s.position.set(Math.cos(an) * 0.085, Math.sin(an) * 0.085, 0); s.rotation.z = an; wheel.add(s); } const hub = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), trim); hub.scale.z = 0.4; wheel.add(hub); wheel.position.set(0, 0.86, 0.47); wheel.rotation.x = 0.42; sc.add(wheel);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), speed = w.speed ?? 11;
  return { scene: sc, key, ao: 0.6, tick(t) {
    rt.offset.y = -((t * speed) / 130 * 16) % 1; wheel.rotation.z = 0.05 * Math.sin(t * 1.3);
    for (let i = 0; i < N; i++) { const side = i % 2 ? 1 : -1, r = 1 + 1.3 * rnd(i, 1), z = 12 - ((rnd(i, 2) * 90 + t * speed) % 90), px = side > 0 ? 8.5 + 12 * rnd(i, 3) : -4.5 - 12 * rnd(i, 3); crown.setMatrixAt(i, M.compose(V(px, 1.1 + r * 0.9, z), Q.setFromAxisAngle(V(0, 1, 0), i * 1.7), V(r, r * 1.15, r))); trunk.setMatrixAt(i, M.compose(V(px, 0.4, z), Q, V(1, 1, 1))); }
    crown.instanceMatrix.needsUpdate = trunk.instanceMatrix.needsUpdate = true; } };
}

/** a sunlit living room painted all round as an out-of-focus photograph (equirectangular): the backdrop for a standing person. One texture lookup per pixel */
export function sunroom() {
  const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 512, g = c.getContext('2d'), d = W / 360;   // d = pixels per degree
  const grad = (y0, y1, ...cols) => { const l = g.createLinearGradient(0, y0, 0, y1); cols.forEach((q, i) => l.addColorStop(i / (cols.length - 1), q)); return l; };
  const rect = (fill, x, y, w, h, r = 4) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const glow = (x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const hz = H / 2, floor = hz + 7 * d;
  g.fillStyle = grad(hz - 40 * d, floor, '#8C7A66', '#D9C3A0', '#C2A886'); g.fillRect(0, 0, W, floor);
  g.fillStyle = grad(floor, hz + 30 * d, '#9A7450', '#5A3F2C'); g.fillRect(0, floor, W, H - floor);
  // every 60 degrees: a window, then furniture, so any camera azimuth has something behind the person
  for (let i = 0; i < 6; i++) {
    const x = W * 0.25 - 22 * d + i * 60 * d;
    for (const o of [-W, 0, W]) {
      const X = x + o;
      rect('#F6E7C8', X - 6 * d, hz - 15 * d, 11 * d, 18 * d); rect(grad(hz - 14 * d, hz + 2 * d, '#CFEBFF', '#FFFDF0', '#B9D89A'), X - 5.2 * d, hz - 14 * d, 9.4 * d, 16 * d);
      rect('#F6E7C8', X - 0.8 * d, hz - 14 * d, 0.6 * d, 16 * d); rect('#F6E7C8', X - 5 * d, hz - 6 * d, 9 * d, 0.6 * d);
      rect('#B96F55', X - 9 * d, hz - 17 * d, 3 * d, 25 * d, d); rect('#B96F55', X + 5 * d, hz - 17 * d, 3 * d, 25 * d, d);
      const S = X + 17 * d;
      if (i % 2) { rect('#3F6F78', S - 10 * d, hz + 0.5 * d, 19 * d, 8 * d, 2 * d); rect('#4E8690', S - 9 * d, hz + 4 * d, 17 * d, 5 * d, d); rect('#E3A94B', S - 7 * d, hz + 1.5 * d, 4 * d, 4 * d, d); rect('#F1E6D2', S - 4 * d, hz - 9 * d, 7 * d, 5 * d); }
      else { rect('#6E4C33', S - 7 * d, hz - 10 * d, 14 * d, 18 * d); for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) rect(['#C4574A', '#E8D5A8', '#3E6A70', '#D99A3C'][(j + k) % 4], S - 6 * d + j * 1.5 * d, hz - (8.5 - k * 5.5) * d, 1.1 * d, (3 + (j * 7 + k) % 3 * 0.5) * d, 2); }
      const P = X + 31 * d; rect('#A8562F', P - 2 * d, hz + 4 * d, 4 * d, 5 * d, d);
      for (let j = 0; j < 14; j++) { g.fillStyle = ['#3F6B38', '#5C8C46', '#2F5230'][j % 3]; g.beginPath(); g.ellipse(P + 3.2 * d * Math.sin(j * 2.4), hz + 3 * d - j * 0.8 * d, 2.2 * d, 0.9 * d, Math.sin(j * 1.7), 0, 7); g.fill(); }
     
      glow(X - 0.5 * d, hz - 6 * d, 17 * d, 'rgba(255,240,200,0.55)');
      g.fillStyle = 'rgba(255,226,160,0.22)'; g.beginPath(); g.moveTo(X - 4 * d, floor); g.lineTo(X + 4 * d, floor); g.lineTo(X + 16 * d, hz + 26 * d); g.lineTo(X + 4 * d, hz + 26 * d); g.fill();   // sun on the floor
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

/** a cool white examination room, out of focus behind the people */
export function clinic(env) {
  const sc = new THREE.Scene(); sc.environment = env; sc.environmentIntensity = 0.62; sc.background = backdrop('#EAF5F8', '#A9C9D4');
  const key = lights(sc, '#F4FBFF', 3.5, '#BFE9FF', 2.8), wall = std('#D6E8EC', 0.95), floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), std('#AFC6CC', 0.5)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), wall); back.position.set(0, 2.5, -2.2); sc.add(back);
  const cw = new THREE.PlaneGeometry(2.4, 2.5, 160, 1), p = cw.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.sin(p.getX(i) * 26) + 0.02 * Math.sin(p.getX(i) * 61)); cw.computeVertexNormals(); const curtain = new THREE.Mesh(cw, std('#69B7B4', 0.9, { side: THREE.DoubleSide })); curtain.position.set(-1.5, 1.35, -1.7); sc.add(curtain); rod(sc, [-2.9, 2.63, -1.7], [-0.2, 2.63, -1.7], 0.015, std('#C9D3D8', 0.3, { metalness: 0.8 }));
  box(sc, 0.95, 1.2, 0.35, [1.25, 1.65, -2.0], std('#F4F8F9', 0.4), 0.02); box(sc, 0.44, 1.1, 0.02, [1.02, 1.65, -1.82], std('#BFE0E6', 0.15), 0.01); box(sc, 0.44, 1.1, 0.02, [1.48, 1.65, -1.82], std('#BFE0E6', 0.15), 0.01);
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.34, 48), new THREE.MeshBasicMaterial({ color: '#ffffff' })); lamp.position.set(0.35, 2.35, -2.1); sc.add(lamp);
  return { scene: sc, key, ao: 0.4 };
}

/** inside the body: dark red into blue, so the bright pipe, air and organs stand out */
export function body(env, w) {
  const sc = new THREE.Scene(); sc.environment = env; sc.environmentIntensity = 0.5; sc.background = backdrop(w.color || '#8A2440', w.edge || '#141A3C', 230);
  return { scene: sc, key: lights(sc, '#FFE6D6', 3.2, '#7FD8FF', 4.5), ao: 0, follow: true };   // the light stays beside the camera: nothing is looked at from its dark side
}

/** a block of skin cut open: skin, fat, muscle. `fill` 0..1 = air pushing in from the left between skin and fat, lifting the skin */
export function skinBlock() {
  const W = 0.11, D = 0.05, NX = 110, NZ = 26, group = new THREE.Group(), B = Array.from({ length: 26 }, (_, i) => ({ x: -0.052 + 0.104 * rnd(i, 1), z: i < 13 ? D / 2 - 0.0005 : -D / 2 + D * rnd(i, 2), r: 0.0026 + 0.0042 * rnd(i, 3) ** 1.5, at: 0, k: 0 }));
  B.forEach((b) => (b.at = (b.x + 0.052) / 0.104 * 0.72));
  const lift = (x, z) => 0.0085 * (1 - Math.exp(-B.reduce((s, b) => s + b.k * b.r * 1.5 * Math.exp(-((x - b.x) ** 2 + (z - b.z) ** 2) / (2.6 * b.r) ** 2), 0) / 0.0085));
  const slab = (top, bot, col, rough, ft, fb, tex) => {   // ft / fb: how much the top / bottom follows the lifted skin
    const g = new THREE.BoxGeometry(W, 1, D, NX, 1, NZ), p = g.attributes.position, up = new Uint8Array(p.count), c = new Float32Array(p.count * 3), base = new THREE.Color(col); for (let i = 0; i < p.count; i++) { up[i] = p.getY(i) > 0 ? 1 : 0; const n = 1 + tex * (rnd(Math.round(p.getX(i) * 900), Math.round(p.getZ(i) * 900)) - 0.5); c.set([base.r * n, base.g * n, base.b * n], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: 0.35, clearcoatRoughness: 0.4 })); m.receiveShadow = true; group.add(m);
    return () => { for (let i = 0; i < p.count; i++) { const l = lift(p.getX(i), p.getZ(i)); p.setY(i, up[i] ? top + ft * l : bot + fb * l); } p.needsUpdate = true; g.computeVertexNormals(); };
  };
  const parts = [slab(0.006, 0, '#E9B493', 0.55, 1, 1, 0.05), slab(0, -0.017, '#F2C766', 0.4, -0.25, 0, 0.22), slab(-0.017, -0.05, '#B5333C', 0.38, 0, 0, 0.3)];
  const ball = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshPhysicalMaterial({ color: '#CFF4FF', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.72, emissive: '#3FA9C9', emissiveIntensity: 0.25 }), B.length); ball.frustumCulled = false; group.add(ball); const M = new THREE.Matrix4();
  return { group, update(fill, t) { B.forEach((b, i) => { const u = Math.min(1, Math.max(0, (fill * 1.15 - b.at) / 0.12)); b.k = fill <= 0 ? 0 : (u * u * (3 - 2 * u)) * (1 + 0.06 * Math.sin(t * 7 + i * 2)); const r = Math.max(1e-5, b.r * b.k); ball.setMatrixAt(i, M.makeScale(r, r * 0.8, r).setPosition(b.x, 0.0004 + r * 0.55, b.z)); }); ball.instanceMatrix.needsUpdate = true; parts.forEach((f) => f()); } };
}
