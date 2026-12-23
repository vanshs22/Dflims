// A person for the film runner: any make_character.py model. Named poses (limbs reach real points), named places on the body
// for cameras, nerves and effects, body parts that change colour, and a round window that opens the skin onto real bones.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { heroMan } from './hero.js';
import { face } from './moods.js';
import { organMat, BODY_PARTS } from './anatomy_body.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const ORGANS = { ...BODY_PARTS, lungs: ['lobeR', 'lobeL'] };   // the kit's own lung files are only the airway tree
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
Object.assign(POSES, {
  // a sneeze: the breath in, then the whole body snaps forward
  inhale: pose({ lean: -0.12, nod: -0.3, wrist: two([-0.27, 0.86, 0.1]), elbow: two([-0.5, 1.0, -0.3]) }),
  sneeze: pose({ hips: 0.9, back: -0.06, lean: 0.4, nod: 0.05, wrist: two([-0.36, 0.8, -0.16]), elbow: two([-0.6, 1.0, -0.4]), knee: two([-0.13, 0.5, 0.9]), curl: 0.7 }),
  brace: pose({ hips: 0.915, lean: 0.08, nod: -0.06, wrist: { R: [-0.16, 1.38, 0.24], L: [0.3, 0.86, 0.12] }, elbow: { R: [-0.55, 1.12, 0.12], L: [0.5, 1.0, -0.25] }, hand: { R: [0.35, 0.9, -0.2], L: [0.02, -1, 0.3] }, curl: 0.75 }),   // one hand up by the face, the other a fist
});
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
const VDEF = 'attribute vec4 aRegA; attribute vec4 aRegB; varying vec4 vRegA; varying vec4 vRegB; varying vec3 vWPos; uniform vec4 uSwell[4]; uniform float uSwellK[4];';
// skin and clothes pushed out around up to four places (a swollen neck, puffed cheeks)
const VSWELL = (nrm) => `{ vec3 wq = (modelMatrix * vec4(transformed, 1.0)).xyz, on = normalize(objectNormal), push = vec3(0.0); for (int i = 0; i < 4; i++) if (abs(uSwellK[i]) > 1e-5) { vec3 dq = wq - uSwell[i].xyz; float e = exp(-dot(dq, dq) / (uSwell[i].w * uSwell[i].w)); transformed += on * uSwellK[i] * e; push += dq * (2.0 * uSwellK[i] * e / (uSwell[i].w * uSwell[i].w)); } ${nrm} }\n`;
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
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VDEF).replace('#include <project_vertex>', VSWELL('vNormal = normalize(vNormal + mat3(viewMatrix) * push * 0.6);') + '#include <project_vertex>\n' + VSET);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FDEF)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float mk = clamp(dot(vRegA, uMaskA) + dot(vRegB, uMaskB), 0.0, 1.0), dOpen = distance(vWPos, uOpenC) - uOpenR * step(0.001, mk); if (dOpen < 0.0 && mk > 0.12 + 0.76 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard; dOpen = max(dOpen, 0.0) + (1.0 - step(0.98, mk));')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${tone ? ` { float sl = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, sl * vec3(${[tone.r, tone.g, tone.b].map((v) => v.toFixed(3))}), 0.6 * (1.0 - vRegA.x)); }` : ''}` + ' { vec4 rt = regTint(); float l = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, rt.rgb * (0.45 + 0.9 * l), rt.a); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += regGlow() + vec3(0.35, 0.85, 1.0) * smoothstep(0.012, 0.0, dOpen) * step(0.001, uOpenR);');
  };
  m.customProgramCacheKey = () => key + '|tint' + (tone ? tone.getHexString() : ''); m.needsUpdate = true;
}
function glassBody(U) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uCol: { value: new THREE.Color('#E9FBFF') } }, transparent: true, depthWrite: false,
    vertexShader: `#include <common>\n#include <skinning_pars_vertex>\n${VDEF} varying vec3 vN; varying vec3 vVw; void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n ${VSWELL('')} vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vN = normalize(normalMatrix * objectNormal); vVw = normalize(-mv.xyz); ${VSET} gl_Position = projectionMatrix * mv; }`,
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

/** real strands on top of a hair model: rooted all over it and lying the way it is combed, so the edge breaks up like hair */
function strands(o, skin, eyeY, count) {
  o.visible = false;   // the flat cards only guide the strands and the soft layer; drawn solid they leave black dashes
  const g = o.geometry, p = g.attributes.position, uv = g.attributes.uv, ix = g.index.array, v = (i) => o.localToWorld(o.getVertexPosition(i, V())), c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d', { willReadFrequently: true }); if (o.material.map) x.drawImage(o.material.map.image, 0, 0, 128, 128); const px = x.getImageData(0, 0, 128, 128).data;
  let s = 77; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, cache = new Map(), at = (i) => { if (!cache.has(i)) cache.set(i, v(i)); return cache.get(i); }, T = []; let sum = 0; const mid = V();
  for (let i = 0; i < ix.length; i += 3) { const [a, b, d] = [ix[i], ix[i + 1], ix[i + 2]], A = at(a), e1 = at(b).clone().sub(A), e2 = at(d).clone().sub(A), n = e1.clone().cross(e2), area = n.length(); if (area < 1e-9) continue; const u1 = uv.getX(b) - uv.getX(a), v1 = uv.getY(b) - uv.getY(a), u2 = uv.getX(d) - uv.getX(a), v2 = uv.getY(d) - uv.getY(a), q = u1 * v2 - u2 * v1; if (Math.abs(q) < 1e-9) continue;
    T.push({ a, b, d, A, e1, e2, n: n.normalize(), dv: e2.clone().multiplyScalar(u1).addScaledVector(e1, -u2).multiplyScalar(1 / q).normalize(), w: (sum += area) }); mid.addScaledVector(A, area); }
  mid.multiplyScalar(1 / sum); const top = mid.clone().add(V(0, 0.06, -0.02)); let sg = 0; for (const t of T) sg += t.dv.dot(t.A.clone().sub(top)) > 0 ? 1 : -1; sg = Math.sign(sg) || 1;
  const P = [], N = [], C = [], I = [], base = new THREE.Color(); let r = 0, gg = 0, bb = 0, k = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { r += px[i]; gg += px[i + 1]; bb += px[i + 2]; k++; } base.setRGB(r / k / 255, gg / k / 255, bb / k / 255, THREE.SRGBColorSpace).multiply(o.material.color);
  for (let i = 0; i < count; i++) {
    const w = R() * sum; let lo = 0, hi = T.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; T[m].w < w ? (lo = m + 1) : (hi = m); } const t = T[lo]; let a = R(), b = R(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    const tu = uv.getX(t.a) * (1 - a - b) + uv.getX(t.b) * a + uv.getX(t.d) * b, tv = uv.getY(t.a) * (1 - a - b) + uv.getY(t.b) * a + uv.getY(t.d) * b, pi = (Math.min(127, Math.floor((((1 - tv) % 1) + 1) % 1 * 128)) * 128 + Math.min(127, Math.floor(((tu % 1) + 1) % 1 * 128))) * 4; if (o.material.map && px[pi + 3] < 40) continue;
    const root = t.A.clone().addScaledVector(t.e1, a).addScaledVector(t.e2, b), out = root.clone().sub(mid).normalize(), dir = t.dv.clone().multiplyScalar(sg).add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.45)).addScaledVector(out, 0.16).normalize(), side = V().crossVectors(dir, out).normalize(), L = 0.016 + 0.02 * R(), W = 0.0005 + 0.0005 * R(), sh = 0.55 + 0.9 * R() ** 1.6, j0 = P.length / 3;
    for (let j = 0; j <= 3; j++) { const f = j / 3, q = root.clone().addScaledVector(dir, L * f).addScaledVector(out, 0.0012 - L * 0.22 * f * f), hw = W * (1 - 0.9 * f); for (const e of [-1, 1]) { const z = q.clone().addScaledVector(side, e * hw), nn = out.clone().addScaledVector(side, e * 0.5).normalize(); P.push(z.x, z.y, z.z); N.push(nn.x, nn.y, nn.z); C.push(base.r * sh, base.g * sh, base.b * sh); } if (j < 3) I.push(j0 + 2 * j, j0 + 2 * j + 1, j0 + 2 * j + 2, j0 + 2 * j + 2, j0 + 2 * j + 1, j0 + 2 * j + 3); }
  }
  // scalp in the hair's own colour under the parting and thin places
  const sp = skin.geometry.attributes.position, si = skin.geometry.index.array, hv = Array.from({ length: p.count }, (_, i) => at(i)), near = new Map(), pt = (i) => skin.localToWorld(skin.getVertexPosition(i, V())), isNear = (i) => { if (!near.has(i)) { const q = pt(i); near.set(i, q.y > eyeY + 0.052 && hv.some((h) => h.distanceToSquared(q) < 0.0011) ? q.add(q.clone().sub(mid).normalize().multiplyScalar(0.0012)) : null); } return near.get(i); };
  for (let i = 0; i < si.length; i += 3) { if (sp.getY(si[i]) < -9) continue; const q = [isNear(si[i]), isNear(si[i + 1]), isNear(si[i + 2])]; if (q.every(Boolean)) { const j = P.length / 3; for (const z of q) { const nn = z.clone().sub(mid).normalize(); P.push(z.x, z.y, z.z); N.push(nn.x, nn.y, nn.z); C.push(base.r * 0.55, base.g * 0.55, base.b * 0.55); } I.push(j, j + 1, j + 2); } }
  const G = new THREE.BufferGeometry(), nv = P.length / 3, ra = new Float32Array(nv * 4); for (let i = 0; i < nv; i++) ra[i * 4] = 1; G.setIndex(I); for (const [n, a, z] of [['position', P, 3], ['normal', N, 3], ['color', C, 3]]) G.setAttribute(n, new THREE.Float32BufferAttribute(a, z)); G.setAttribute('aRegA', new THREE.BufferAttribute(ra, 4)); G.setAttribute('aRegB', new THREE.BufferAttribute(new Float32Array(nv * 4), 4));
  const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide, envMapIntensity: 0.25 })); m.receiveShadow = true; m.frustumCulled = false; return m;
}

export function person(gltf, A, { hair = '#ffffff', organs = [] } = {}) {
  const H = heroMan(gltf, A, { hair }), group = new THREE.Group(); group.add(H.group);
  const B = H.B, wp = (b) => { b.updateWorldMatrix(true, false); return b.getWorldPosition(V()); };
  for (const k in H.bones) { const b = H.bones[k]; b.userData.pos0 = b.position.clone(); }
  // glTF loading drops the dots from bone names: recover the side from the last letter
  const U = { uTint: { value: REGIONS.map(() => new THREE.Vector4(1, 1, 1, 0)) }, uGlow: { value: REGIONS.map(() => V()) }, uOpenC: { value: V() }, uOpenR: { value: 0 }, uMaskA: { value: new THREE.Vector4(1, 1, 1, 1) }, uMaskB: { value: new THREE.Vector4(1, 1, 1, 1) }, uSwell: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uSwellK: { value: [0, 0, 0, 0] } };
  const glass = glassBody(U), ghosts = [];
  for (const o of H.meshes) {
    regionAttributes(o);
    if (!o.material.userData.tint) { o.material.userData.tint = 1; tintable(o.material, U, /body/i.test(o.material.name) && o.material.map ? skinTone(o.material.map) : null); }
    const n = o.material.name.toLowerCase();
    if (/teeth/.test(n)) Object.assign(o.material, { metalness: 0, roughness: 0.55, envMapIntensity: 0.3, emissive: new THREE.Color('#4a4641') });
    if (/high-poly/.test(n)) { o.material.depthWrite = true; if (/eye/.test(n) === false) o.castShadow = false; }
    if (/hair|brow|lash/.test(n)) {                                           // solid core + soft see-through edges, so strands do not look cut out with scissors
      const core = /hair/.test(n); Object.assign(o.material, { alphaHash: false, alphaTest: core ? 0.86 : 0.95, transparent: false, depthWrite: true, side: THREE.DoubleSide, roughness: 0.55, needsUpdate: true });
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
  for (const o of [...H.meshes]) if (/hair/i.test(o.material.name)) { const hb = B('head'); hb.updateWorldMatrix(true, false); const m = strands(o, H.meshes.find((q) => /body/i.test(q.material.name)), wp(hb).y + 0.045, 24000), inv = hb.matrixWorld.clone().invert(); m.geometry.applyMatrix4(inv); tintable(m.material, U); hb.add(m); }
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

  { // nose, cheeks, throat and windpipe are measured on this person's own skin
    const o = H.meshes.find((m) => /body/i.test(m.material.name)), n = o.geometry.attributes.position.count, nk = J('neck01'), pts = Array.from({ length: n }, (_, i) => o.localToWorld(o.getVertexPosition(i, V()))).filter((p) => p.y > nk.y - 0.08 && Math.abs(p.x - hd.x) < 0.09);
    const front = (y, x = 0) => pts.filter((p) => Math.abs(p.y - y) < 0.012 && Math.abs(p.x - hd.x - x) < 0.012).reduce((m, p) => (p.z > m.z ? p : m), V(hd.x + x, y, -9)), tip = pts.filter((p) => Math.abs(p.x - hd.x) < 0.012 && p.y > hd.y - 0.02 && p.y < hd.y + 0.07).reduce((m, p) => (p.z > m.z ? p : m));
    mark('nose', 'head', tip.clone().add(V(0, -0.004, -0.004))); mark('nosein', 'head', tip.clone().add(V(0, 0.012, -0.05))); mark('throatback', 'head', V(hd.x, tip.y - 0.012, tip.z - 0.1));
    mark('mouthin', 'head', V(hd.x, tip.y - 0.045, tip.z - 0.045)); for (const [s, x] of [['L', 1], ['R', -1]]) mark('cheek' + s, 'head', front(tip.y - 0.035, x * 0.04).clone());
    let ny = nk.y, nz = 9; for (let y = tip.y - 0.075; y > nk.y - 0.07; y -= 0.004) { const f = front(y); if (f.z > -1 && f.z < nz) { nz = f.z; ny = y; } } ny += 0.034; nz = front(ny).z;   // the neck is where the profile is furthest back, under the chin
    mark('throat', 'neck02', V(hd.x, ny + 0.03, nz - 0.028)); mark('windpipe', 'neck01', V(hd.x, ny - 0.004, nz - 0.02)); mark('neckfront', 'neck01', V(hd.x, ny - 0.002, nz)); mark('windpipelow', 'spine01', V(hd.x, ny - 0.05, nz - 0.032)); mark('lungs', 'spine01', V(hd.x, nk.y - 0.11, nk.z - 0.012));
    for (const [s, x] of [['L', 1], ['R', -1]]) mark('neckside' + s, 'neck01', V(hd.x + x * 0.05, ny + 0.004, nz - 0.045));
  }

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
  const organ = {};
  for (const n of organs) { const keys = (ORGANS[n] || []).filter((k) => A.obj[k]); if (!keys.length) throw new Error(`no organ "${n}". Organs: ${Object.keys(ORGANS).join(' ')}`);
    const mat = organMat({ lungs: 'lung', kidneys: 'kidney', bones: 'bone', arteries: 'artery', veins: 'vein', trachea: 'bone', esophagus: 'stomach', nerves: 'nerve' }[n] || n, { opacity: 1 }), un = (v) => v.clone().sub(V(0.005, 0.074, 0)).multiplyScalar(1 / 1.06), hold = new THREE.Group();
    for (const k of keys) { const p = bonePiece(A.obj[k], mat); fitBetween(p, un(V(0, 0.961, -0.005)), un(V(0, 1.541, 0.014)), hip, J('neck01')); hold.add(p.g); } hold.updateMatrixWorld(true);
    const c = new THREE.Box3().setFromObject(hold).getCenter(V()), piv = new THREE.Group(); piv.position.copy(c); hold.position.sub(c); piv.add(hold); group.add(piv); piv.updateMatrixWorld(true); mark('organ:' + n, n === 'brain' ? 'head' : 'spine02', c); B(n === 'brain' ? 'head' : c.y > hip.y + 0.22 ? 'spine02' : 'spine04').attach(piv); piv.userData.s0 = piv.scale.clone(); if (n === 'lungs') { piv.scale.multiplyScalar(0.9); piv.position.z -= 0.012; } mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; uniform vec3 uOpenC; uniform float uOpenR;').replace('#include <clipping_planes_fragment>', 'if (distance(vWPos, uOpenC) > uOpenR) discard;'); }; mat.customProgramCacheKey = () => 'organ'; mat.userData.c0 = mat.color.clone(); mat.userData.e0 = mat.emissive.clone(); mat.userData.i0 = mat.emissiveIntensity; organ[n] = { g: piv, mat, region: n === 'brain' ? 0 : 1 }; }
  { const g = H.anatomy.group; g.position.add(hd.clone().sub(V(0, 1.639, 0.047))); group.add(g); g.updateMatrixWorld(true); B('head').attach(g); H.anatomy.boneMat.opacity = 0.35; }

  // ── posing ──
  const rotW = (b, q) => { b.updateWorldMatrix(true, false); const c = b.getWorldQuaternion(new THREE.Quaternion()), p = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(p.invert().multiply(q.clone().multiply(c))); b.updateMatrixWorld(true); };
  const turn = (b, from, to) => rotW(b, new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()));
  const reach = (up, lo, end, T, hint) => {
    const s = wp(up), e = wp(lo), w = wp(end), a = s.distanceTo(e), b = e.distanceTo(w), to = T.clone().sub(s), c = THREE.MathUtils.clamp(to.length(), Math.abs(a - b) + 1e-3, (a + b) * 0.9985), d = to.normalize();
    const n = hint.clone().sub(s); n.sub(d.clone().multiplyScalar(n.dot(d))).normalize(); const x = (a * a - b * b + c * c) / (2 * c), h = Math.sqrt(Math.max(0, a * a - x * x));
    const E = s.clone().addScaledVector(d, x).addScaledVector(n, h); turn(up, e.sub(s), E.clone().sub(s)); const e2 = wp(lo); turn(lo, wp(end).sub(e2), s.clone().addScaledVector(d, c).sub(e2));
  };
  const casters = H.meshes.filter((o) => o.castShadow);
  const api = {
    group, H, marks, S, regions: REGIONS, U, organ,
    has: (n) => n in marks,
    at(n, out = V()) { const m = marks[n]; if (!m) throw new Error(`no place "${n}" on a person. Places: ${Object.keys(marks).join(' ')}`); m.b.updateWorldMatrix(true, false); return m.b.localToWorld(out.copy(m.p)); },
    /** P = pose numbers (see POSES), f = { name, k }, t = film time */
    pose(P, f, t, look, touch) {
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
      const kT = touch ? Math.max(0, ...touch.map((q) => q.k)) : 0; const press = touch?.some((q) => q.press); H.curlR(P.curl + ((press ? 0.02 : 0.5) - P.curl) * kT, P.curl + (1.2 - P.curl) * kT);
      for (const q of touch || []) if (q.k > 0.001) for (let it = 0; it < 3; it++) {   // finger and thumb close on a place
        group.updateMatrixWorld(true); const s = q.hand, w = wp(B('wrist' + s)), tip = wp(B('finger2-3' + s)), g = q.press ? tip.clone().lerp(wp(B('finger2-2' + s)), -0.75) : mid(tip, wp(B('finger1-3' + s)), 0.5), T = w.clone().add(q.at().sub(g)); reach(B('upperarm01' + s), B('lowerarm01' + s), B('wrist' + s), w.lerp(T, q.k), W([s === 'R' ? -0.55 : 0.55, 1.05, 0.15]));
        const w0 = B('wrist' + s), want = wp(B('finger3-1' + s)).sub(wp(w0)).normalize().lerp(q.at().sub(wp(w0)).normalize(), 0.6 * q.k); turn(w0, wp(B('finger3-1' + s)).sub(wp(w0)), want); }
      group.updateMatrixWorld(true); setCaps(); group.updateMatrixWorld(true);
    },
    tint(region, color, k, glow = 0) { const i = REGIONS.indexOf(region); U.uTint.value[i].set(color.r, color.g, color.b, k); U.uGlow.value[i].set(color.r * glow, color.g * glow, color.b * glow); },
    /** round window through skin and clothes: everything within r metres of c turns to glass and shows the bones. mask = how far each body part may open (0..1) */
    swell(i, c, r, k) { U.uSwell.value[i].set(c.x, c.y, c.z, r); U.uSwellK.value[i] = k; },
    open(c, r, mask, bones = 1) { mask = mask || [1, 1, 1, 1, 1, 1, 1, 1]; U.uMaskA.value.fromArray(mask); U.uMaskB.value.fromArray(mask, 4); U.uOpenC.value.copy(c); U.uOpenR.value = r; const on = r > 0.004; casters.forEach((o) => (o.castShadow = !on));   // glass must not shade what is inside it
      ghosts.forEach((g) => (g.visible = on)); pieces.forEach((g) => (g.visible = on && bones > 0.5 && mask[g.userData.region] > 0.5)); H.anatomy.group.visible = on && bones > 0.5 && mask[0] > 0.5 && wp(B('head')).distanceTo(c) < r; },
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
