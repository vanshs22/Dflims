// A person for the film runner: any make_character.py model. Named poses (limbs reach real points), named places on the body
// for cameras, nerves and effects, body parts that change colour, and a round window that opens the skin onto real bones.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { heroMan } from './hero.js';
import { face } from './moods.js';
import { organMat } from './anatomy_body.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const REGIONS = ['head', 'torso', 'armL', 'armR', 'legL', 'legR', 'footL', 'footR'];
const regionOf = (n) => {
  const s = /\.?L$/.test(n) ? 'L' : 'R', b = n.toLowerCase();
  if (/^(foot|toe)/.test(b)) return 'foot' + s;
  if (/leg/.test(b)) return 'leg' + s;
  if (/^(shoulder|upperarm|lowerarm|wrist|finger|metacarpal)/.test(b)) return 'arm' + s;
  if (/^(root|pelvis|spine|breast|clavicle)/.test(b)) return 'torso';
  return 'head';
};

// ── poses: metres in the person's own space (faces +z, feet on y = 0), written for hips at 0.93 m ──
// hips = height of the hip joints. ankle/wrist = where they go, knee/elbow = where the joint bends towards, toe = foot direction
const two = (r) => ({ R: r, L: [-r[0], r[1], r[2]] });
const STAND = { hips: 0.93, back: 0, side: 0, lean: 0, twist: 0, tilt: 0, nod: 0, turnHead: 0, curl: 0.25,
  ankle: two([-0.11, 0.075, 0]), knee: two([-0.13, 0.5, 0.6]), toe: two([-0.18, -0.25, 1]), wrist: two([-0.27, 0.8, 0.06]), elbow: two([-0.45, 1.0, -0.4]), hand: two([0.02, -1, 0.2]) };
const pose = (o) => ({ ...STAND, ...o });
const SIT = pose({ hips: 0.53, back: -0.05, lean: 0.04, ankle: two([-0.13, 0.075, 0.42]), knee: two([-0.15, 0.9, 0.7]), wrist: two([-0.15, 0.63, 0.26]), elbow: two([-0.5, 0.75, -0.3]), hand: two([0.15, -0.3, 1]), curl: 0.12 });
export const POSES = {
  stand: STAND,
  sit: SIT,
  // right knee over the left: the right foot hangs free
  sit_crossed: pose({ ...SIT, side: 0.01, lean: 0.07, ankle: { L: [0.08, 0.075, 0.4], R: [0.22, 0.3, 0.55] }, knee: { L: [0.1, 0.9, 0.7], R: [0.02, 0.95, 0.62] }, toe: { L: [0.12, -0.25, 1], R: [0.25, -0.55, 1] },
    wrist: two([-0.27, 0.56, 0.04]), elbow: two([-0.5, 0.8, -0.3]), hand: two([0.1, -0.9, 0.4]) }),   // hands on the seat, so the knees stay in view
  sit_lean: pose({ ...SIT, hand: two([0.4, -0.6, 0.5]), lean: 0.55, nod: 0.1, wrist: two([-0.12, 0.55, 0.42]), elbow: two([-0.4, 0.5, 0.1]) }),
  rub_foot: pose({ ...SIT, hand: { R: [0.8, -0.4, 0.2], L: [-0.8, -0.4, 0.2] }, curl: 0.45, lean: 0.62, nod: 0.25, ankle: { L: [0.12, 0.075, 0.42], R: [0.13, 0.52, 0.42] }, knee: { L: [0.16, 0.9, 0.7], R: [-0.5, 0.75, 0.45] }, toe: { L: [0.12, -0.25, 1], R: [1, -0.1, 0.35] }, wrist: { R: [0.06, 0.6, 0.5], L: [0.24, 0.62, 0.5] } }),
  // weight on the left leg, the right foot just off the floor
  hop: pose({ hips: 0.9, side: 0.06, lean: 0.12, ankle: { L: [0.07, 0.075, 0], R: [-0.12, 0.22, 0.1] }, knee: { L: [0.1, 0.5, 0.6], R: [-0.14, 0.6, 0.7] }, wrist: { R: [-0.5, 1.02, 0.12], L: [0.52, 1.08, 0.1] }, hand: two([-1, -0.1, 0.3]), elbow: two([-0.6, 0.9, -0.3]) }),
  think: pose({ nod: 0.08, hand: { R: [0.4, 0.9, -0.1], L: [-1, 0.1, 0.1] }, wrist: { R: [-0.07, 1.36, 0.2], L: [0.05, 1.03, 0.2] }, elbow: { R: [-0.35, 0.95, 0.35], L: [0.5, 0.95, 0.0] } }),
  point: pose({ hand: { R: [-0.1, 0.05, 1], L: [-0.05, -1, 0.15] }, wrist: { R: [-0.35, 1.36, 0.55], L: [0.27, 0.8, 0.06] }, elbow: { R: [-0.6, 1.1, 0.1], L: [0.45, 1, -0.4] }, curl: 0.5 }),
  hands_up: pose({ hand: two([0.05, 1, 0.1]), wrist: two([-0.36, 1.62, 0.16]), elbow: two([-0.7, 1.25, 0]), lean: -0.06 }),
  reach: pose({ hand: { R: [0, 0, 1], L: [-0.05, -1, 0.15] }, lean: 0.2, wrist: { R: [-0.16, 1.2, 0.6], L: [0.27, 0.8, 0.02] }, elbow: { R: [-0.5, 0.9, 0.1], L: [0.45, 1, -0.4] } }),
  kneel: pose({ hand: two([0.1, -0.4, 1]), hips: 0.5, ankle: { L: [0.12, 0.075, 0.3], R: [-0.12, 0.09, -0.36] }, knee: { L: [0.14, 0.9, 0.8], R: [-0.13, 0.0, 0.4] }, toe: { L: [0.12, -0.25, 1], R: [0, -1, 0.35] }, wrist: two([-0.2, 0.6, 0.3]) }),
  lie: pose({ hips: 0.93, tilt: -Math.PI / 2 }),
  walk: (d) => { const f = (o) => { const p = ((d / 1.36 + o) % 1 + 1) % 1; return p < 0.6 ? [0.34 - 0.68 * (p / 0.6), 0] : [-0.34 + 0.68 * ((p - 0.6) / 0.4), Math.sin(((p - 0.6) / 0.4) * Math.PI)]; };
    const [zr, yr] = f(0), [zl, yl] = f(0.5);
    return pose({ hips: 0.9 + 0.018 * Math.cos((d / 1.36) * Math.PI * 4), lean: 0.05, twist: zr * 0.18,
      ankle: { R: [-0.09, 0.08 + 0.1 * yr, zr], L: [0.09, 0.08 + 0.1 * yl, zl] }, knee: two([-0.12, 0.6, 1.2]),
      toe: { R: [-0.1, -0.25 - (zr < -0.1 ? 0.5 : -0.25 * yr), 1], L: [0.1, -0.25 - (zl < -0.1 ? 0.5 : -0.25 * yl), 1] },
      wrist: { R: [-0.27, 0.84, -zr * 0.75 + 0.06], L: [0.27, 0.84, -zl * 0.75 + 0.06] } }); },
};
export const mixPose = (a, b, k) => {
  if (typeof a === 'number') return a + (b - a) * k;
  if (Array.isArray(a)) return a.map((v, i) => mixPose(v, b[i], k));
  const o = {}; for (const n in a) o[n] = mixPose(a[n], b[n], k); return o;
};

// ── materials: tint per body part + round window ──
function regionAttributes(mesh) {
  const g = mesh.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight; if (!J) return;
  const a = new Float32Array(J.count * 4), b = new Float32Array(J.count * 4), reg = mesh.skeleton.bones.map((o) => REGIONS.indexOf(regionOf(o.userData.name || o.name)));
  for (let i = 0; i < J.count; i++) for (let k = 0; k < 4; k++) { const r = reg[J.getComponent(i, k)], w = W.getComponent(i, k); (r < 4 ? a : b)[i * 4 + (r % 4)] += w; }
  g.setAttribute('aRegA', new THREE.BufferAttribute(a, 4)); g.setAttribute('aRegB', new THREE.BufferAttribute(b, 4));
}
const VDEF = 'attribute vec4 aRegA; attribute vec4 aRegB; varying vec4 vRegA; varying vec4 vRegB; varying vec3 vWPos;';
const VSET = 'vRegA = aRegA; vRegB = aRegB; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;';
const FDEF = `uniform vec4 uTint[8]; uniform vec3 uGlow[8]; uniform vec3 uOpenC; uniform float uOpenR; uniform vec4 uMaskA; uniform vec4 uMaskB; varying vec4 vRegA; varying vec4 vRegB; varying vec3 vWPos;
  float openR(){ return uOpenR * clamp(dot(vRegA, uMaskA) + dot(vRegB, uMaskB), 0.0, 1.0); }
  vec4 regTint(){ vec4 t = vec4(0.0); for (int i = 0; i < 4; i++) { t += vec4(uTint[i].rgb, 1.0) * uTint[i].a * vRegA[i]; t += vec4(uTint[i + 4].rgb, 1.0) * uTint[i + 4].a * vRegB[i]; } return vec4(t.rgb / max(t.a, 1e-4), clamp(t.a, 0.0, 1.0)); }
  vec3 regGlow(){ vec3 g = vec3(0.0); for (int i = 0; i < 4; i++) g += uGlow[i] * vRegA[i] + uGlow[i + 4] * vRegB[i]; return g; }`;
/** average skin colour of a texture, as a ratio to its own brightness (linear light) */
function skinTone(map) {
  const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(map.image, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data, k = new THREE.Color(0, 0, 0), q = new THREE.Color();
  for (let i = 0; i < d.length; i += 4) k.add(q.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace)); return k.multiplyScalar(1 / (0.3 * k.r + 0.6 * k.g + 0.1 * k.b));
}
function tintable(m, U, tone) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (s, r) => {
    if (prev) prev.call(m, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VDEF).replace('#include <project_vertex>', '#include <project_vertex>\n' + VSET);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FDEF)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float dOpen = distance(vWPos, uOpenC) - openR(); if (dOpen < 0.0) discard;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${tone ? ` { float sl = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, sl * vec3(${[tone.r, tone.g, tone.b].map((v) => v.toFixed(3))}), 0.6 * (1.0 - vRegA.x)); }` : ''}` + ' { vec4 rt = regTint(); float l = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, rt.rgb * (0.45 + 0.9 * l), rt.a); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += regGlow() + vec3(0.35, 0.85, 1.0) * smoothstep(0.012, 0.0, dOpen) * step(0.001, uOpenR);');
  };
  m.customProgramCacheKey = () => key + '|tint' + (tone ? tone.getHexString() : ''); m.needsUpdate = true;
}
function glassBody(U) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uCol: { value: new THREE.Color('#E9FBFF') } }, transparent: true, depthWrite: false,
    vertexShader: `#include <common>\n#include <skinning_pars_vertex>\n${VDEF} varying vec3 vN; varying vec3 vVw; void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vN = normalize(normalMatrix * objectNormal); vVw = normalize(-mv.xyz); ${VSET} gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${FDEF} uniform vec3 uCol; varying vec3 vN; varying vec3 vVw; void main(){ if (distance(vWPos, uOpenC) > openR()) discard;
      float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vVw))), 0.0, 1.0), 2.0); vec4 rt = regTint();
      vec3 c = mix(uCol * vec3(0.30, 0.52, 0.68), uCol * 1.15, smoothstep(0.05, 0.75, f)); c = mix(c, rt.rgb * (0.7 + 0.6 * f), rt.a) + regGlow();
      gl_FragColor = vec4(c, clamp(0.13 + 0.62 * f + 0.45 * rt.a, 0.0, 0.92)); }` });
}

// ── skeleton: BodyParts3D bones, each piece fitted between this person's own joints ──
const BP = (p) => V(p.x * 0.001, p.z * 0.001, -p.y * 0.001);
function bonePiece(obj, mat) {
  const parts = []; obj.traverse((o) => { if (o.isMesh) parts.push(o.geometry); });
  const g = new THREE.Group(); let pts = [];
  for (const src of parts) {
    let geo = src.clone(); geo.deleteAttribute('normal'); if (geo.attributes.uv) geo.deleteAttribute('uv'); geo = mergeVertices(geo, 1e-3);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = BP(V().fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); if (i % 3 === 0) pts.push(v); }
    geo.computeVertexNormals(); const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + p.getZ(i)) * 14; uv[i * 2 + 1] = p.getY(i) * 14; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m);
  }
  return { g, pts };
}
/** split small loose parts (a kneecap) off a bone piece */
function splitLoose(piece) {
  const m = piece.g.children[0], ix = m.geometry.index.array, n = m.geometry.attributes.position.count, up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < ix.length; i += 3) { up[top(ix[i])] = top(ix[i + 1]); up[top(ix[i + 1])] = top(ix[i + 2]); }
  const size = {}; for (let i = 0; i < n; i++) { const r = top(i); size[r] = (size[r] || 0) + 1; } const A = [], B = [];
  for (let i = 0; i < ix.length; i += 3) (size[top(ix[i])] > n * 0.12 ? A : B).push(ix[i], ix[i + 1], ix[i + 2]); if (!B.length) return null;
  const g2 = m.geometry.clone(); g2.setIndex(B); m.geometry.setIndex(A); const g = new THREE.Group(), k = new THREE.Mesh(g2, m.material); k.castShadow = true; g.add(k); g.position.copy(piece.g.position); g.quaternion.copy(piece.g.quaternion); g.scale.copy(piece.g.scale);
  const c = V(); for (const i of B) c.add(new THREE.Vector3().fromBufferAttribute(g2.attributes.position, i)); c.multiplyScalar(1 / B.length); g2.translate(-c.x, -c.y, -c.z); g.position.add(c.multiply(g.scale).applyQuaternion(g.quaternion)); return { g };   // turns about its own middle
}
const mean = (a) => a.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / Math.max(1, a.length));
/** move a piece so its own axis a→b lies on the person's joint line A→B */
function fitBetween(piece, a, b, A, B, scale) {
  const d = b.clone().sub(a), D = B.clone().sub(A), s = scale || D.length() / d.length(), q = new THREE.Quaternion().setFromUnitVectors(d.normalize(), D.normalize());
  piece.g.quaternion.copy(q); piece.g.scale.setScalar(s); piece.g.position.copy(A).sub(a.clone().multiplyScalar(s).applyQuaternion(q));
}

export function person(gltf, A, { hair = '#ffffff' } = {}) {
  const H = heroMan(gltf, A, { hair }), group = new THREE.Group(); group.add(H.group);
  const B = H.B, wp = (b) => { b.updateWorldMatrix(true, false); return b.getWorldPosition(V()); };
  for (const k in H.bones) { const b = H.bones[k]; b.userData.pos0 = b.position.clone(); }
  // glTF loading drops the dots from bone names: recover the side from the last letter
  const U = { uTint: { value: REGIONS.map(() => new THREE.Vector4(1, 1, 1, 0)) }, uGlow: { value: REGIONS.map(() => V()) }, uOpenC: { value: V() }, uOpenR: { value: 0 }, uMaskA: { value: new THREE.Vector4(1, 1, 1, 1) }, uMaskB: { value: new THREE.Vector4(1, 1, 1, 1) } };
  const glass = glassBody(U), ghosts = [];
  for (const o of H.meshes) {
    regionAttributes(o);
    if (!o.material.userData.tint) { o.material.userData.tint = 1; tintable(o.material, U, /body/i.test(o.material.name) && o.material.map ? skinTone(o.material.map) : null); }
    const n = o.material.name.toLowerCase();
    if (/high-poly/.test(n)) { o.material.depthWrite = true; if (/eye/.test(n) === false) o.castShadow = false; }
    if (/hair|brow|lash/.test(n)) {                                           // solid core + soft see-through edges, so strands do not look cut out with scissors
      const core = /hair/.test(n); Object.assign(o.material, { alphaHash: false, alphaTest: core ? 0.7 : 0.95, transparent: false, depthWrite: true, side: THREE.DoubleSide, roughness: 0.55, needsUpdate: true });
      const soft = o.material.clone(); soft.onBeforeCompile = () => {}; soft.customProgramCacheKey = () => ''; Object.assign(soft, { alphaTest: 0.02, transparent: true, depthWrite: false }); soft.userData = {}; tintable(soft, U);
      const e = new THREE.SkinnedMesh(o.geometry, soft); e.bind(o.skeleton, o.bindMatrix); e.frustumCulled = false; e.renderOrder = 3; e.receiveShadow = true; o.parent.add(e); if (!core) o.castShadow = false;
    }
    if (/body|ears/.test(n)) { const s = new THREE.SkinnedMesh(o.geometry, glass); s.bind(o.skeleton, o.bindMatrix); s.frustumCulled = false; s.renderOrder = 5; s.visible = false; o.parent.add(s); ghosts.push(s); }
  }
  let hairMesh = null; B('head').traverse((o) => { if (o.isMesh && o.geometry.attributes.color) hairMesh = o; });
  if (hairMesh) { const m = hairMesh.material, pc = m.onBeforeCompile; m.onBeforeCompile = (s) => { pc && pc(s); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; uniform vec3 uOpenC; uniform float uOpenR;').replace('#include <clipping_planes_fragment>', 'if (distance(vWPos, uOpenC) < uOpenR) discard;'); }; m.customProgramCacheKey = () => 'hairOpen'; }

  // rest joints (bind pose), used to place landmarks and bones
  for (const k in H.bones) H.bones[k].rotation.copy(H.bones[k].rotation);
  const skel = H.meshes.find((o) => o.skeleton).skeleton; skel.pose(); group.updateMatrixWorld(true);
  const J = (n) => wp(B(n)), S = (B('upperleg01R') ? J('upperleg01R').y : 0.93) / 0.93;
  const marks = {}, mark = (name, bone, p) => { const b = B(bone); b.updateWorldMatrix(true, false); marks[name] = { b, p: b.worldToLocal(p.clone()) }; };
  const mid = (a, b, k, d = V()) => a.clone().lerp(b, k).add(d);
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    const h = J('upperleg01' + s), k = J('lowerleg01' + s), a = J('foot' + s), t = J('toe1-1' + s), t3 = J('toe3-1' + s), w = J('wrist' + s), f = J('finger3-1' + s);
    mark('hip' + s, 'upperleg01' + s, h.clone().add(V(0, 0, -0.045))); mark('thigh' + s, 'upperleg01' + s, mid(h, k, 0.5)); mark('thighback' + s, 'upperleg01' + s, mid(h, k, 0.55, V(x * 0.005, 0, -0.04)));
    mark('kneeback' + s, 'upperleg01' + s, k.clone().add(V(x * 0.012, 0.035, -0.045))); mark('knee' + s, 'lowerleg01' + s, k.clone().add(V(0, 0, 0.045))); mark('kneeside' + s, 'lowerleg01' + s, k.clone().add(V(x * 0.046, -0.045, -0.012)));
    mark('calf' + s, 'lowerleg01' + s, mid(k, a, 0.35, V(0, 0, -0.03))); mark('shin' + s, 'lowerleg01' + s, mid(k, a, 0.5, V(x * 0.024, 0, 0.018))); mark('ankle' + s, 'foot' + s, mid(k, a, 0.97, V(0, 0, 0.022)));
    mark('foot' + s, 'foot' + s, mid(a, t3, 0.5)); mark('foottop' + s, 'foot' + s, mid(a, t3, 0.5, V(0, 0.012, 0))); mark('heel' + s, 'foot' + s, a.clone().add(V(0, -0.045, -0.045))); mark('sole' + s, 'foot' + s, mid(a, t3, 0.55, V(0, -0.045, 0)));
    for (let i = 1; i <= 5; i++) { const b = B(`toe${i}-1${s}`), e = B(`toe${i}-2${s}`); if (b && e) mark(`toe${i}${s}`, `toe${i}-1${s}`, mid(wp(b), wp(e), 1.1, V(0, 0.006, 0))); }
    marks['toes' + s] = marks['toe3' + s] || marks['foottop' + s];
    mark('shoulder' + s, 'upperarm01' + s, J('upperarm01' + s)); mark('elbow' + s, 'lowerarm01' + s, J('lowerarm01' + s)); mark('wrist' + s, 'wrist' + s, w); mark('hand' + s, 'wrist' + s, mid(w, f, 0.7));
  }
  const hd = J('head'), hip = mid(J('upperleg01L'), J('upperleg01R'), 0.5), ch = J('spine01');
  mark('head', 'head', hd.clone().add(V(0, 0.06, 0.02))); mark('brain', 'head', hd.clone().add(V(0, 0.085, 0.0))); mark('face', 'head', hd.clone().add(V(0, 0.03, 0.09))); mark('eyes', 'head', hd.clone().add(V(0, 0.045, 0.1))); mark('mouth', 'head', hd.clone().add(V(0, -0.03, 0.1)));
  mark('neck', 'neck01', J('neck01').add(V(0, 0.03, -0.02))); mark('neckback', 'neck01', J('neck01').add(V(0, 0.03, -0.045))); mark('chest', 'spine01', ch.clone().add(V(0, -0.02, 0.09))); mark('heart', 'spine01', ch.clone().add(V(0.02, -0.03, 0.05)));
  mark('belly', 'spine04', J('spine04').add(V(0, 0.02, 0.1))); mark('back', 'spine01', ch.clone().add(V(0, 0, -0.09))); mark('spine', 'spine03', J('spine03').add(V(0, 0, -0.045))); mark('spinelow', 'spine05', J('spine05').add(V(0, 0.02, -0.06))); mark('body', 'spine03', J('spine03').add(V(0, 0.05, 0.02)));

  // skeleton
  const inside = new THREE.Group(), boneMat = organMat('bone', { opacity: 1 }); boneMat.transparent = false; boneMat.depthWrite = true;
  const pieces = [];
  const put = (piece, bone) => { const b = B(bone); piece.g.visible = false; group.add(piece.g); piece.g.updateMatrixWorld(true); b.attach(piece.g); piece.g.userData.region = REGIONS.indexOf(regionOf(bone)); pieces.push(piece.g); };
  const caps = [], kneecap = (piece, s) => { const c = splitLoose(piece); if (!c) return; const u = B('upperleg01' + s), l = B('lowerleg01' + s); c.g.updateMatrixWorld(true); const M = c.g.matrixWorld.clone(); put(c, 'lowerleg01' + s); caps.push({ g: c.g, u, l, mu: u.matrixWorld.clone().invert().multiply(M), ml: l.matrixWorld.clone().invert().multiply(M) }); };
  /** a kneecap turns half as far as the shin */
  const setCaps = () => { const p = V(), q = new THREE.Quaternion(), s = V(), p2 = V(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4(); for (const c of caps) { M.multiplyMatrices(c.u.matrixWorld, c.mu).decompose(p, q, s); M.multiplyMatrices(c.l.matrixWorld, c.ml).decompose(p2, q2, s); M.compose(p.lerp(p2, 0.5), q.slerp(q2, 0.5), s).premultiply(c.l.matrixWorld.clone().invert()).decompose(c.g.position, c.g.quaternion, c.g.scale); } };
  const band = (pts, lo, hi) => { const ys = pts.map((p) => p.y), a = Math.min(...ys), r = Math.max(...ys) - a; return pts.filter((p) => p.y >= a + lo * r && p.y <= a + hi * r); };
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    const has = (k) => A.obj[k + s];
    if (has('femur')) { const p = bonePiece(A.obj['femur' + s], boneMat), top = band(p.pts, 0.9, 1), mx = Math.min(...top.map((q) => q.x * x)); fitBetween(p, mean(top.filter((q) => q.x * x < mx + 0.045)), mean(band(p.pts, 0, 0.06)), J('upperleg01' + s), J('lowerleg01' + s)); kneecap(p, s); put(p, 'upperleg01' + s); }
    if (has('shank')) { const p = bonePiece(A.obj['shank' + s], boneMat); fitBetween(p, mean(band(p.pts, 0.84, 0.9)), mean(band(p.pts, 0, 0.07)), J('lowerleg01' + s), J('foot' + s)); kneecap(p, s); put(p, 'lowerleg01' + s); }
    if (has('foot')) { const p = bonePiece(A.obj['foot' + s], boneMat), bx = new THREE.Box3().setFromPoints(p.pts), len = bx.max.z - bx.min.z, a = mean(band(p.pts, 0.88, 1));
      const toe = V(bx.min.x * (x > 0 ? 1 : 0) + bx.max.x * (x > 0 ? 0 : 1) + x * 0.018, bx.min.y + 0.02, bx.min.z + len * 0.72); fitBetween(p, a, toe, J('foot' + s).add(V(0, 0.006, 0)), J('toe1-1' + s)); put(p, 'foot' + s); }
    if (has('humerus')) { const p = bonePiece(A.obj['humerus' + s], boneMat); fitBetween(p, mean(band(p.pts, 0.93, 1)), mean(band(p.pts, 0, 0.05)), J('upperarm01' + s), J('lowerarm01' + s)); put(p, 'upperarm01' + s); }
    if (has('forearm')) { const p = bonePiece(A.obj['forearm' + s], boneMat); fitBetween(p, mean(band(p.pts, 0.93, 1)), mean(band(p.pts, 0, 0.04)), J('lowerarm01' + s), J('wrist' + s)); put(p, 'lowerarm01' + s); }
  }
  // trunk: the kit is fitted to the engine's hero; move it onto this person's hips and neck
  const h0 = V(0, 0.961, -0.005), n0 = V(0, 1.541, 0.014);
  for (const [k, bone] of [['pelvis', 'root'], ['spine', 'spine03'], ['ribcage', 'spine02'], ['shoulderL', 'clavicleL'], ['shoulderR', 'clavicleR']]) if (A.obj[k]) {
    const p = bonePiece(A.obj[k], boneMat), un = (v) => v.clone().sub(V(0.005, 0.074, 0)).multiplyScalar(1 / 1.06); fitBetween(p, un(h0), un(n0), hip, J('neck01')); if (k === 'pelvis') p.g.scale.x *= 1.2; put(p, bone); }
  { const g = H.anatomy.group; g.position.add(hd.clone().sub(V(0, 1.639, 0.047))); group.add(g); g.updateMatrixWorld(true); B('head').attach(g); H.anatomy.boneMat.opacity = 0.35; }

  // ── posing ──
  const rotW = (b, q) => { b.updateWorldMatrix(true, false); const c = b.getWorldQuaternion(new THREE.Quaternion()), p = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(p.invert().multiply(q.clone().multiply(c))); b.updateMatrixWorld(true); };
  const turn = (b, from, to) => rotW(b, new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()));
  const reach = (up, lo, end, T, hint) => {
    const s = wp(up), e = wp(lo), w = wp(end), a = s.distanceTo(e), b = e.distanceTo(w), to = T.clone().sub(s), c = THREE.MathUtils.clamp(to.length(), Math.abs(a - b) + 1e-3, (a + b) * 0.9985), d = to.normalize();
    const n = hint.clone().sub(s); n.sub(d.clone().multiplyScalar(n.dot(d))).normalize(); const x = (a * a - b * b + c * c) / (2 * c), h = Math.sqrt(Math.max(0, a * a - x * x));
    const E = s.clone().addScaledVector(d, x).addScaledVector(n, h); turn(up, e.sub(s), E.clone().sub(s)); const e2 = wp(lo); turn(lo, wp(end).sub(e2), s.clone().addScaledVector(d, c).sub(e2));
  };
  const api = {
    group, H, marks, S, regions: REGIONS, U,
    has: (n) => n in marks,
    at(n, out = V()) { const m = marks[n]; if (!m) throw new Error(`no place "${n}" on a person. Places: ${Object.keys(marks).join(' ')}`); m.b.updateWorldMatrix(true, false); return m.b.localToWorld(out.copy(m.p)); },
    /** P = pose numbers (see POSES), f = { name, k }, t = film time */
    pose(P, f, t, look) {
      const r = B('root'); for (const k in H.bones) H.bones[k].position.copy(H.bones[k].userData.pos0);
      face(H, f, 0.95, t, { arms: 1, head: [P.nod + (look ? look[1] : 0), P.turnHead + (look ? look[0] : 0), 0], look: [0, 0] });
      for (const e of ['L', 'R']) { const l = B('orbicularis03.' + e) || B('orbicularis03' + e); if (l && f !== 'asleep' && f !== 'sleepy' && f !== 'crash') l.rotation.x -= 0.07; }   // this cast's lids rest a little low
      group.updateMatrixWorld(true);
      const qg = group.getWorldQuaternion(new THREE.Quaternion()), W = (a) => V(a[0] * S, a[1] * S, a[2] * S).applyMatrix4(group.matrixWorld), dir = (a) => V(...a).applyQuaternion(qg);
      const want = W([P.side, P.hips, P.back]), hips = mid(wp(B('upperleg01L')), wp(B('upperleg01R')), 0.5), par = r.parent; par.updateWorldMatrix(true, false);
      r.position.copy(par.worldToLocal(wp(r).add(want.sub(hips)))); group.updateMatrixWorld(true);
      const X = dir([1, 0, 0]), Y = dir([0, 1, 0]);
      for (const b of ['spine05', 'spine03', 'spine01']) { rotW(B(b), new THREE.Quaternion().setFromAxisAngle(X, P.lean / 3)); rotW(B(b), new THREE.Quaternion().setFromAxisAngle(Y, P.twist / 3)); }
      if (P.lean) rotW(B('neck01'), new THREE.Quaternion().setFromAxisAngle(X, -P.lean * 0.35));
      for (const s of ['L', 'R']) {
        reach(B('upperleg01' + s), B('lowerleg01' + s), B('foot' + s), W(P.ankle[s]), W(P.knee[s]));
        const f0 = B('foot' + s); turn(f0, wp(B('toe3-1' + s)).sub(wp(f0)), dir(P.toe[s]));
        reach(B('upperarm01' + s), B('lowerarm01' + s), B('wrist' + s), W(P.wrist[s]), W(P.elbow[s]));
        const w0 = B('wrist' + s); turn(w0, wp(B('finger3-1' + s)).sub(wp(w0)), dir(P.hand[s]));
      }
      H.curlR(P.curl, P.curl);
      group.updateMatrixWorld(true); setCaps(); group.updateMatrixWorld(true);
    },
    tint(region, color, k, glow = 0) { const i = REGIONS.indexOf(region); U.uTint.value[i].set(color.r, color.g, color.b, k); U.uGlow.value[i].set(color.r * glow, color.g * glow, color.b * glow); },
    /** round window through skin and clothes: everything within r metres of c turns to glass and shows the bones. mask = how far each body part may open (0..1) */
    open(c, r, mask) { mask = mask || [1, 1, 1, 1, 1, 1, 1, 1]; U.uMaskA.value.fromArray(mask); U.uMaskB.value.fromArray(mask, 4); U.uOpenC.value.copy(c); U.uOpenR.value = r; const on = r > 0.004; ghosts.forEach((g) => (g.visible = on)); pieces.forEach((g) => (g.visible = on && mask[g.userData.region] > 0.5)); H.anatomy.group.visible = on && mask[0] > 0.5 && wp(B('head')).distanceTo(c) < r; },
    /** n points on the skin of a body part (world), with outward normals: for pins, sparks, sweat */
    skin(region, n, seed = 1) {
      const o = H.meshes.find((m) => /body/i.test(m.material.name)), i = REGIONS.indexOf(region), at = o.geometry.attributes[i < 4 ? 'aRegA' : 'aRegB'];
      const key = region + n + seed; api._skin = api._skin || {};
      if (!api._skin[key]) { const ok = []; for (let v = 0; v < at.count; v++) if (at.getComponent(v, i % 4) > 0.9) ok.push(v); let s = seed * 7919; api._skin[key] = Array.from({ length: Math.min(n, ok.length) }, () => ok[(s = (s * 16807 + 11) % 2147483647) % ok.length]); }
      const c = V(); const P = api._skin[key].map((v) => o.localToWorld(o.getVertexPosition(v, V()))); P.forEach((p) => c.add(p)); c.multiplyScalar(1 / (P.length || 1));
      const sd = region.slice(-1), ax = /^foot/.test(region) ? ['heel', 'toes'] : /^leg/.test(region) ? ['hip', 'ankle'] : /^arm/.test(region) ? ['shoulder', 'wrist'] : null, dir = ax ? api.at(ax[1] + sd).sub(api.at(ax[0] + sd)).normalize() : null;   // long parts: point away from the middle line, not the middle point
      return P.map((p) => { const n = p.clone().sub(c); if (dir) n.addScaledVector(dir, -0.85 * n.dot(dir)); return { p, n: n.normalize() }; });
    },
  };
  return api;
}
