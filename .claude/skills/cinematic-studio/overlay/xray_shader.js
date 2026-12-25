// Radiograph: overlapping shells add their density (bright margins, dark middles), soft tissue is a faint solid shadow, anything foreign is flat white.
// As a thing: {"is": "xray", "at": [x, y, z], "metal": [[x, y, z, radius], ...], "inside": [{"thing": "<cast name>", "at": [x, y, z]}, {"size": m or [w, h, d], "at": [...]}], "plate": false}
// As a material: "mat": "xray" | "xray-tissue" | "xray-metal". On any object: "xray": true (its metal parts come out denser).
import * as THREE from 'three';

const INK = '#CFE4F2';
const NOISE = 'float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); } float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z); }';

/** mu = density; shell: a hollow wall (brighter seen edge-on), else a filled volume (brighter seen through its middle); dark: takes away (gas, lung); low: fades out below this y */
function film(mu, { shell = true, dark = false, mottle = 0, low = -1e3 } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: shell ? THREE.DoubleSide : THREE.FrontSide, blending: THREE.CustomBlending, blendEquation: dark ? THREE.ReverseSubtractEquation : THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uC: { value: new THREE.Color(INK) }, uMu: { value: mu }, uM: { value: mottle }, uLow: { value: low } },
    vertexShader: 'varying vec3 n, v, q; void main(){ q = position; n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); v = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform vec3 uC; uniform float uMu, uM, uLow; varying vec3 n, v, q; ${NOISE} void main(){ float c = abs(dot(normalize(n), normalize(v))); float d = uMu * ${shell ? 'min(1.0 / max(c, 0.001), 4.5)' : 'pow(c, 1.4)'};
      d *= (1.0 + uM * (nz(q * 520.0) + nz(q * 1300.0) - 1.0)) * (0.82 + 0.36 * h(vec3(gl_FragCoord.xy, 1.0))) * smoothstep(uLow, uLow + 0.06, q.y); gl_FragColor = vec4(uC * d, 1.0); }` });
}
const solid = () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#F4FBFF').multiplyScalar(1.25), fog: false });   // just over white: a little bloom, no flare

export function xrayMaterial(kind = 'bone') {
  return kind === 'metal' ? solid() : kind === 'tissue' ? film(0.035) : film(kind === 'dense' ? 0.2 : 0.085);
}

/** every mesh of obj becomes X-ray (kind from "mat": "xray", "xray-metal", "xray-tissue"; no mat = by what each part is made of) */
export function xrayAll(obj, mat) {
  const one = mat && xrayMaterial(String(mat).split('-')[1]), m = {};
  obj.traverse((o) => { if (!o.isMesh) return; const k = [].concat(o.material)[0]?.metalness > 0.5 ? 'dense' : 'bone'; o.material = one || (m[k] ||= xrayMaterial(k)); o.castShadow = o.receiveShadow = false; o.userData.noAO = true; });
}

/** a BodyParts3D piece (mm, z up, front = -y, navel near z 1000) as metres round the middle of the belly, with smooth normals */
function fromBP(src) {
  const geo = src.clone(), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) / 1000, (p.getZ(i) - 1000) / 1000, -p.getY(i) / 1000 - 0.1);
  geo.computeVertexNormals();
  const n = geo.attributes.normal, sum = new Map(), keys = [];
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i)},${p.getY(i)},${p.getZ(i)}`, s = sum.get(k) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sum.set(k, s); keys.push(k); }
  keys.forEach((k, i) => { const s = sum.get(k), l = Math.hypot(...s) || 1; n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); });
  return geo;
}

/** an adult's trunk seen AP, true size; zero = the middle of the belly. bones = loaded OBJ groups by name. userData.probe() measures what is inside against the belly */
export function xrayTorso(c = {}, bones = {}) {
  const group = new THREE.Group(), W = 0.32, metal = solid();
  const add = (geo, mat, [x, y, z] = [0, 0, 0], s = [1, 1, 1], order = 0, tilt = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(...s); m.rotation.z = tilt; m.renderOrder = order; m.userData.noAO = true; group.add(m); return m; };
  const ball = new THREE.SphereGeometry(1, 48, 32);
  for (const k of ['pelvis', 'spine', 'ribcage', 'femurL', 'femurR']) bones[k]?.traverse((o) => { if (o.isMesh) add(fromBP(o.geometry), film(k === 'ribcage' ? 0.06 : k === 'spine' ? 0.05 : 0.075, { mottle: 0.55, low: -0.43 })); });
  // soft tissue: flanks, liver, heart, psoas; then what takes density away: lungs above the diaphragm, stomach bubble, bowel gas
  const skin = new THREE.LatheGeometry([[-0.46, 0.15], [-0.34, 0.172], [-0.22, 0.175], [-0.1, 0.158], [0, 0.148], [0.1, 0.152], [0.22, 0.168], [0.34, 0.18], [0.43, 0.17], [0.48, 0.1]].map(([y, r]) => new THREE.Vector2(r, y)), 64);
  add(skin, film(0.085, { shell: false, low: -0.43 }), [0, 0, -0.02], [1, 1, 0.65]);
  add(ball, film(0.075, { shell: false }), [-0.05, 0.06, 0], [0.095, 0.075, 0.07], 0, 0.3);
  add(ball, film(0.09, { shell: false }), [0.025, 0.17, 0], [0.07, 0.065, 0.05], 0, -0.6);
  for (const s of [-1, 1]) add(ball, film(0.035, { shell: false }), [s * 0.045, -0.09, -0.03], [0.025, 0.17, 0.03], 0, s * 0.2);
  for (const [s, y] of [[-1, 0.215], [1, 0.2]]) add(ball, film(0.075, { shell: false, dark: true }), [s * 0.078, y + 0.02, -0.01], [0.062, 0.125, 0.06], 1, s * 0.12);
  for (const [x, y, rx, ry, k] of [[0.072, 0.085, 0.032, 0.028, 0.09], [-0.105, -0.085, 0.022, 0.035, 0.05], [-0.09, -0.045, 0.028, 0.02, 0.04], [0.095, -0.03, 0.02, 0.04, 0.045], [0.06, -0.115, 0.03, 0.018, 0.035], [-0.02, -0.135, 0.022, 0.016, 0.04], [0.02, -0.2, 0.03, 0.022, 0.035], [-0.04, 0.005, 0.035, 0.014, 0.03]]) add(ball, film(k, { shell: false, dark: true }), [x, y, 0.02], [rx, ry, 0.025], 1, x * 4);
  // beads: a stylised 3 to 5% of the belly, so a tiny one still shows; two given touching stay touching
  let widest = 0, big = 0, last = null;
  for (const [x, y, z, r] of c.metal || []) {
    const q = Math.min(0.025 * W, Math.max(0.0175 * W, r || 0)), given = new THREE.Vector3(x, y, z), at = given.clone();
    if (last && given.distanceTo(last.given) <= (r || 0) + last.r) at.sub(last.given).setLength(q + last.q).add(last.at);
    widest = Math.max(widest, 2 * q); last = { given, at, r: r || 0, q }; add(ball, metal, at.toArray(), [q, q, q]);
  }
  // any foreign object: its own shape at its true size (never under 3.5% of the belly), flat white
  const insert = (obj, e) => {
    const inner = obj.clone(true); inner.traverse((o) => { if (o.isMesh) { o.material = metal; o.castShadow = o.receiveShadow = false; o.userData.noAO = true; } });
    const hold = new THREE.Group(); hold.add(inner); inner.position.set(0, 0, 0); hold.rotation.set(...(e.rot || [0, 0, 0]).map(THREE.MathUtils.degToRad));
    const box = () => { hold.updateMatrixWorld(true); return new THREE.Box3().setFromObject(hold, true); }, z = box().getSize(new THREE.Vector3()), d = Math.max(z.x, z.y, z.z) || 1;
    const k = Math.max(e.size && !Array.isArray(e.size) ? e.size / d : 1, 0.035 * W / d); hold.scale.setScalar(k); big = Math.max(big, d * k);
    inner.position.sub(box().getCenter(new THREE.Vector3()).applyQuaternion(hold.quaternion.clone().invert()).divideScalar(k));   // "at" is its middle
    hold.position.set(...(e.at || [0, -0.05, 0])); group.add(hold); hold.updateMatrixWorld(true);
  };
  for (const e of c.inside || []) { if (!e.thing) { if (!e.size) throw new Error('"inside": each needs "thing" (a cast name) or "size" (metres)'); const s = [].concat(e.size); insert(new THREE.Mesh(s.length > 1 ? new THREE.BoxGeometry(...s) : new THREE.SphereGeometry(s[0] / 2, 32, 20)), e); } }
  group.userData.probe = () => ({ ...(widest && { magnet_frac_of_abdomen: +(widest / W).toFixed(4) }), ...(big && { object_frac_of_abdomen: +(big / W).toFixed(4) }) });
  if (c.plate !== false) add(new THREE.PlaneGeometry(0.6, 1.04), new THREE.ShaderMaterial({ fog: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 u; ${NOISE} void main(){ float g = h(vec3(gl_FragCoord.xy, 2.0)) - 0.5, v = 1.0 - smoothstep(0.3, 0.75, length(u - 0.5)); gl_FragColor = vec4(vec3(0.004, 0.008, 0.012) * (0.4 + v) + g * 0.006, 1.0); }` }), [0, 0.02, -0.25]);   // the film behind: an additive picture needs dark
  return { group, mats: [], insert };
}
