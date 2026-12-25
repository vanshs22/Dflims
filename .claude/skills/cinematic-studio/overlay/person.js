// A person for the film runner: any make_character.py model. Named poses (limbs reach real points), named places on the body
// for cameras, nerves and effects, body parts that change colour, and a round window that opens the skin onto real bones.
import * as THREE from 'three';
import { sculptHair } from './hair.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { heroMan } from './hero.js';
import { face, MOODS } from './moods.js';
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
  // a sore belly: bent over it, one hand pressed to the side of it
  ache: pose({ hips: 0.915, back: -0.04, lean: 0.26, nod: 0.2, wrist: { R: [-0.15, 1.0, 0.2], L: [0.27, 0.8, 0.14] }, elbow: { R: [-0.55, 1.0, -0.05], L: [0.5, 1.0, -0.3] }, hand: { R: [0.95, -0.1, 0.1], L: [0.02, -1, 0.2] }, knee: two([-0.13, 0.5, 0.75]), curl: 0.35 }),
  // upright, head down to where it hurts; the pressing hand comes from the reveal's own "press"
  hurt: pose({ lean: 0.07, nod: 0.16, side: 0.01, knee: two([-0.13, 0.5, 0.7]), curl: 0.3 }),
  hands_up: pose({ hand: two([0.05, 1, 0.1]), wrist: two([-0.36, 1.62, 0.16]), elbow: two([-0.7, 1.25, 0]), lean: -0.06 }),
  reach: pose({ hand: { R: [0, 0, 1], L: [-0.05, -1, 0.15] }, lean: 0.2, wrist: { R: [-0.16, 1.2, 0.6], L: [0.27, 0.8, 0.02] }, elbow: { R: [-0.5, 0.9, 0.1], L: [0.45, 1, -0.4] } }),
  kneel: pose({ hand: two([0.1, -0.4, 1]), hips: 0.5, ankle: { L: [0.12, 0.075, 0.3], R: [-0.12, 0.09, -0.36] }, knee: { L: [0.14, 0.9, 0.8], R: [-0.13, 0.0, 0.4] }, toe: { L: [0.12, -0.25, 1], R: [0, -1, 0.35] }, wrist: two([-0.2, 0.6, 0.3]) }),
  lie: pose({ hips: 0.93, tilt: -Math.PI / 2 }),
  drive: pose({ ...SIT, back: -0.03, lean: 0.02, wrist: two([-0.19, 0.875, 0.385]), elbow: two([-0.42, 0.72, 0.05]), hand: two([0.12, 0.5, 0.85]), curl: 0.85 }),   // both hands on a wheel
  drive_inhale: pose({ ...SIT, back: -0.05, lean: -0.1, nod: -0.24, wrist: two([-0.19, 0.875, 0.385]), elbow: two([-0.42, 0.72, 0.05]), hand: two([0.12, 0.5, 0.85]), curl: 0.85 }),
  drive_sneeze: pose({ ...SIT, back: -0.03, lean: 0.34, nod: 0.12, wrist: two([-0.19, 0.875, 0.385]), elbow: two([-0.5, 0.8, 0.05]), hand: two([0.12, 0.5, 0.85]), curl: 0.9 }),
  shrug: pose({ nod: 0.05, side: 0.01, wrist: two([-0.27, 1.2, 0.3]), elbow: two([-0.34, 0.9, -0.12]), hand: two([-0.8, 0.45, 0.4]), curl: 0.18 }),
  hold_up: pose({ hand: { R: [0.1, 0.8, 0.6], L: [-0.05, -1, 0.15] }, wrist: { R: [-0.17, 1.24, 0.36], L: [0.27, 0.8, 0.06] }, elbow: { R: [-0.36, 0.98, 0.1], L: [0.45, 1, -0.4] }, curl: 0.8 }),
  // a foot on the ground goes back exactly as fast as the body goes forward, and never further than the leg reaches: anything else slides
  walk: (d) => { const L = 0.9, h = 0.3 * L, f = (o) => { const p = ((d / L + o) % 1 + 1) % 1; return p < 0.6 ? [h - L * p, 0] : [-h + 2 * h * THREE.MathUtils.smoothstep(p, 0.6, 1), Math.sin(((p - 0.6) / 0.4) * Math.PI) ** 2]; };
    const [zr, yr] = f(0), [zl, yl] = f(0.5);
    return pose({ hips: 0.885 + 0.01 * Math.cos(((d / L - 0.3) * Math.PI * 4)), lean: 0.05, twist: zr * 0.18,
      ankle: { R: [-0.09, 0.08 + 0.1 * yr, zr], L: [0.09, 0.08 + 0.1 * yl, zl] }, knee: two([-0.12, 0.6, 1.2]),
      toe: { R: [-0.1, -0.25 - 0.25 * yr, 1], L: [0.1, -0.25 - 0.25 * yl, 1] },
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
const VDEF = 'attribute vec4 aRegA; attribute vec4 aRegB; varying vec4 vRegA; varying vec4 vRegB; varying vec3 vWPos; varying float vFlush; uniform vec4 uSwell[8]; uniform float uSwellK[8]; uniform float uSwellN[8];';
// skin and clothes pushed out around up to six places (a swollen neck, puffed cheeks)
const VSWELL = (nrm) => `{ vec3 wq = (modelMatrix * vec4(transformed, 1.0)).xyz, on = normalize(objectNormal), push = vec3(0.0); vFlush = 0.0; for (int i = 0; i < 8; i++) if (abs(uSwellK[i]) > 1e-5) { vec3 dq = wq - uSwell[i].xyz; float e = exp(-dot(dq, dq) / (uSwell[i].w * uSwell[i].w)) * (1.0 - uSwellN[i] * smoothstep(0.036, 0.062, dq.y)) * mix(1.0, smoothstep(-0.03, 0.004, dq.y), uSwellN[i]); transformed += on * uSwellK[i] * e; vFlush += max(uSwellK[i], 0.0) * e * uSwellN[i]; push += dq * (2.0 * uSwellK[i] * e / (uSwell[i].w * uSwell[i].w)); } ${nrm} }\n`;
const VSET = 'vRegA = aRegA; vRegB = aRegB; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;';
const FDEF = `uniform vec4 uTint[8]; uniform vec3 uGlow[8]; uniform vec4 uGlove[2]; uniform vec3 uGloveC; uniform vec3 uOpenC; uniform float uOpenR; uniform vec4 uMaskA; uniform vec4 uMaskB; varying vec4 vRegA; varying vec4 vRegB; varying vec3 vWPos; varying float vFlush; uniform vec4 uVeil; uniform vec4 uVeilA; uniform vec4 uVeilB;
  float veilR(){ return distance(vWPos, uVeil.xyz) > 2.5 * uVeil.w ? 9.0 : length(cross(vWPos - uVeil.xyz, normalize(uVeil.xyz - cameraPosition))) / uVeil.w; }   /* a circle as the camera sees it */
  float veilMask(){ return smoothstep(0.25, 0.7, dot(vRegA, uVeilA) + dot(vRegB, uVeilB)); }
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
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VDEF).replace('#include <project_vertex>', VSWELL('vNormal = normalize(vNormal + mat3(viewMatrix) * push * 0.6);') + '#include <project_vertex>\n' + VSET); if (/suit/i.test(m.name)) s.vertexShader = s.vertexShader.replace('(1.0 - uSwellN[i] * smoothstep(0.036, 0.062, dq.y))', '(1.0 - uSwellN[i])');   // a swollen neck does not lift the collar
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FDEF)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float mk = clamp(dot(vRegA, uMaskA) + dot(vRegB, uMaskB), 0.0, 1.0), dOpen = distance(vWPos, uOpenC) - uOpenR * step(0.001, mk); if (dOpen < 0.0 && mk > 0.5) discard; dOpen = max(dOpen, 0.0) + (1.0 - step(0.98, mk));')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${tone ? ` { float sl = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, sl * vec3(${[tone.r, tone.g, tone.b].map((v) => v.toFixed(3))}), 0.6 * (1.0 - vRegA.x)); }` : ''}` + ` if (uVeil.w > 0.0) { float r = veilR(), m = veilMask(), ring = exp(-pow((r - 0.9) / 0.07, 2.0)) * m; diffuseColor.a *= mix(1.0, 0.08, (1.0 - smoothstep(0.72, 1.02, r)) * m); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.93, 1.0), 0.7 * ring); diffuseColor.a = max(diffuseColor.a, 0.6 * ring); }` + ` { vec4 rt = regTint(); float l = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, rt.rgb * (0.45 + 0.9 * l), rt.a); ${/suit/i.test(m.name) ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, l * vec3(1.9, 0.62, 0.55), 0.55 * smoothstep(0.006, 0.04, vFlush));'} for (int i = 0; i < 2; i++) if (distance(vWPos, uGlove[i].xyz) < uGlove[i].w && vRegA.z + vRegA.w > 0.5) diffuseColor.rgb = uGloveC * (0.8 + 0.3 * l); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += regGlow() + vec3(0.35, 0.85, 1.0) * smoothstep(0.012, 0.0, dOpen) * step(0.001, uOpenR);' + (tone ? ' { float fr = pow(max(0.0, 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)))), 2.5); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.028, 0.014) * (1.0 - vRegA.x) + vec3(0.20, 0.09, 0.05) * fr; }' : ''));   // skin: warm light under it and a warm edge
  };
  m.customProgramCacheKey = () => key + '|tint' + (tone ? tone.getHexString() : ''); m.needsUpdate = true;
}
function glassBody(U) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uCol: { value: new THREE.Color('#E9FBFF') } }, transparent: true, depthWrite: false,
    vertexShader: `#include <common>\n#include <skinning_pars_vertex>\n${VDEF} varying vec3 vN; varying vec3 vVw; varying float vDist; void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n ${VSWELL('')} vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vN = normalize(normalMatrix * objectNormal); vVw = normalize(-mv.xyz); vDist = length(mv.xyz); ${VSET} gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${FDEF} uniform vec3 uCol; varying vec3 vN; varying vec3 vVw; varying float vDist; void main(){ if (distance(vWPos, uOpenC) > openR()) discard;
      float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vVw))), 0.0, 1.0), 2.0); vec4 rt = regTint();
      vec3 c = mix(uCol * vec3(0.30, 0.52, 0.68), uCol * 1.15, smoothstep(0.05, 0.75, f)); c = mix(c, rt.rgb * (0.7 + 0.6 * f), rt.a) + regGlow();
      gl_FragColor = vec4(c, clamp(0.13 + 0.62 * f + 0.45 * rt.a, 0.0, 0.92) * smoothstep(0.1, 0.45, vDist)); }` });
}

/** reveal()'s built-in "gut": zero = the joint behind the navel. Loops of gut, two of them pressed together and glowing */
function bellyInside() {
  const g = new THREE.Group(), hot = { uHot: { value: V() }, uBeat: { value: 0 } }, spot = V(0.012, -0.005, 0.07);
  const gutSkin = (color) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.7, emissive: color, emissiveIntensity: 0.16 });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, hot); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGut;').replace('#include <project_vertex>', '#include <project_vertex>\n vGut = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHot; uniform float uBeat; varying vec3 vGut;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float h = exp(-dot(vGut - uHot, vGut - uHot) / 0.0016); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.0, 0.0), h); totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(0.95, 0.03, 0.01) * (0.7 + 0.8 * uBeat), h);'); };
    return m; };
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.noAO = true; g.add(m); return m; };
  const loop = (pts, r, mat) => { const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))); add(new THREE.TubeGeometry(curve, 160, r, 16), mat); for (const u of [0, 1]) add(new THREE.SphereGeometry(r, 16, 12), mat, ...curve.getPoint(u).toArray()); };
  const back = gutSkin('#8E4A46'), near = gutSkin('#D9837A');
  loop([[-0.085, 0.045, 0.03], [-0.03, 0.065, 0.045], [0.035, 0.045, 0.03], [0.09, 0.06, 0.035], [0.08, 0.02, 0.03], [0.02, 0.035, 0.02], [-0.06, 0.01, 0.025], [-0.09, -0.03, 0.03], [-0.07, -0.085, 0.04], [0, -0.1, 0.035], [0.075, -0.08, 0.03], [0.085, -0.035, 0.035]], 0.017, back);
  loop([[-0.08, 0.035, 0.065], [-0.035, 0.035, 0.072], [spot.x - 0.012, spot.y + 0.017, spot.z], [spot.x + 0.012, spot.y + 0.017, spot.z], [0.06, 0.035, 0.068], [0.082, 0.005, 0.055]], 0.0185, near);
  loop([[-0.075, -0.06, 0.06], [-0.035, -0.04, 0.07], [spot.x - 0.012, spot.y - 0.017, spot.z], [spot.x + 0.012, spot.y - 0.017, spot.z], [0.055, -0.042, 0.072], [0.04, -0.072, 0.06], [-0.015, -0.075, 0.062]], 0.0185, near);
  g.visible = false;
  return { g, beat(t) { hot.uHot.value.copy(g.localToWorld(spot.clone())); hot.uBeat.value = 0.5 + 0.5 * Math.sin(t * 3.2); } };
}

/** a soft red pulsing ball: the trouble spot, over any inside */
function troubleSpot() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying float f; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); f = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float f; void main(){ gl_FragColor = vec4(1.0, 0.06 + 0.3 * pow(f, 6.0), 0.03, 0.92 * f * f); }' }));
  m.renderOrder = 8; m.userData.noAO = true; m.visible = false; return m;
}
/** the far side of the body seen through the window: its own back faces, so nothing can stick out or leave a gap */
function cavity(meshes, U) {
  const m = new THREE.MeshBasicMaterial({ color: '#8A4A50', side: THREE.BackSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VDEF).replace('#include <project_vertex>', '#include <project_vertex>\n' + VSET + ' vFlush = 0.0; gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 + 0.3 / length(mvPosition.xyz)), 1.0);');   /* same place on screen, 30 cm deeper: eye sockets and the like never cover what is inside */
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FDEF).replace('#include <color_fragment>', '#include <color_fragment>\n float r = veilR(); if (r > 1.0 || veilMask() < 0.5) discard; diffuseColor.rgb *= 0.35 + 0.65 * r * r;'); };
  return meshes.map((o) => { const c = new THREE.SkinnedMesh(o.geometry, m); c.bind(o.skeleton, o.bindMatrix); c.frustumCulled = false; c.visible = false; c.userData.noAO = true; o.parent.add(c); return c; });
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

/** a surgical mask: the skin from the bridge of the nose to the chin, lifted off the face and smoothed */
function faceMask(skin, head, color) {
  const sp = skin.geometry.attributes.position, pts = Array.from({ length: sp.count }, (_, i) => skin.localToWorld(skin.getVertexPosition(i, V()))).filter((p) => Math.abs(p.y - head.y) < 0.1 && p.z > head.z + 0.01 && Math.abs(p.x - head.x) < 0.09), NX = 28, NY = 20, Z = [], P = [], I = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1, w = 0.064 - 0.018 * (j / NY) ** 2, x = head.x + u * w, y = head.y + 0.03 - 0.1 * j / NY - 0.012 * (1 - u * u) * (j / NY); let z = -9; for (const p of pts) if ((p.x - x) ** 2 + (p.y - y) ** 2 < 0.0143 ** 2 && p.z > z) z = p.z; Z.push(z); P.push(x, y, 0); }
  for (let it = 0; it < 8; it++) { const Q = Z.slice(); for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { let s = 0, n = 0; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x >= 0 && x <= NX && y >= 0 && y <= NY && Q[y * (NX + 1) + x] > -1) { s += Q[y * (NX + 1) + x]; n++; } } Z[j * (NX + 1) + i] = n ? s / n : head.z; } }
  Z.forEach((z, i) => (P[i * 3 + 2] = z + 0.003)); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; I.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}

/** wash out the scan steps of an organ */
function evenOut(g, times) {
  const p = g.attributes.position, ix = g.index.array, nb = Array.from({ length: p.count }, () => new Set()); for (let i = 0; i < ix.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { nb[ix[i + a]].add(ix[i + b]); nb[ix[i + b]].add(ix[i + a]); }
  for (let it = 0; it < times; it++) { const q = p.array.slice(); nb.forEach((l, i) => { if (!l.size) return; for (let k = 0; k < 3; k++) { let s = 0; for (const j of l) s += q[j * 3 + k]; p.array[i * 3 + k] = 0.35 * q[i * 3 + k] + 0.65 * s / l.size; } }); }
  g.computeVertexNormals();
}

const turnOf = (b) => b.getWorldQuaternion(new THREE.Quaternion());
export function person(gltf, A, { hair = '#ffffff', organs = [], outfit = null, cap = null, mask = null } = {}) {
  const H = heroMan(gltf, A, { hair }), group = new THREE.Group(); group.add(H.group);
  const B = H.B, wp = (b) => { b.updateWorldMatrix(true, false); return b.getWorldPosition(V()); };
  for (const k in H.bones) { const b = H.bones[k]; b.userData.pos0 = b.position.clone(); b.userData.lid0 = b.rotation.x; }
  // glTF loading drops the dots from bone names: recover the side from the last letter
  const U = { uTint: { value: REGIONS.map(() => new THREE.Vector4(1, 1, 1, 0)) }, uGlow: { value: REGIONS.map(() => V()) }, uVeil: { value: new THREE.Vector4() }, uVeilA: { value: new THREE.Vector4() }, uVeilB: { value: new THREE.Vector4() }, uOpenC: { value: V() }, uOpenR: { value: 0 }, uMaskA: { value: new THREE.Vector4(1, 1, 1, 1) }, uMaskB: { value: new THREE.Vector4(1, 1, 1, 1) }, uGlove: { value: [new THREE.Vector4(0, -99, 0, 0), new THREE.Vector4(0, -99, 0, 0)] }, uGloveC: { value: new THREE.Color('#4FA3E3') }, uSwell: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 1)) }, uSwellK: { value: Array(8).fill(0) }, uSwellN: { value: Array(8).fill(0) } };
  const glass = glassBody(U), veil = glassBody(U), ghosts = [], faceBits = []; Object.assign(veil, { colorWrite: false, depthWrite: true });
  for (const o of H.meshes) {
    regionAttributes(o);
    if (!o.material.userData.tint) { o.material.userData.tint = 1; tintable(o.material, U, /body/i.test(o.material.name) && o.material.map ? skinTone(o.material.map) : null); }
    const n = o.material.name.toLowerCase(); if (outfit && /suit/.test(n)) { o.material.map = null; o.material.color.set(outfit); o.material.roughness = 0.85; o.material.needsUpdate = true; } if (/eye|teeth|tongue|brow|lash|high-poly/.test(n)) faceBits.push(o);
    if (/teeth/.test(n) && !o.geometry.attributes.color) {   // the mesh holds the gums too: the one big piece is gum, the small pieces are teeth
      const g = o.geometry = o.geometry.clone(), p = g.attributes.position, ix = g.index.array, up = Array.from({ length: p.count }, (_, i) => i), f = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; }, seen = new Map(), size = {}, C = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`; if (seen.has(k)) up[f(i)] = f(seen.get(k)); else seen.set(k, i); }
      for (let i = 0; i < ix.length; i += 3) { up[f(ix[i])] = f(ix[i + 1]); up[f(ix[i + 1])] = f(ix[i + 2]); }
      for (let i = 0; i < p.count; i++) size[f(i)] = (size[f(i)] || 0) + 1;
      for (let i = 0; i < p.count; i++) C.set(size[f(i)] > 500 ? [0.42, 0.09, 0.1] : [0.86, 0.82, 0.74], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(C, 3)); }
    if (/teeth/.test(n)) Object.assign(o.material, { map: null, normalMap: null, roughnessMap: null, metalnessMap: null, metalness: 0, roughness: 0.4, envMapIntensity: 0.5, color: new THREE.Color('#FFFFFF'), vertexColors: true, emissive: new THREE.Color('#000000'), needsUpdate: true });
    if (/high-poly/.test(n)) { o.material.depthWrite = true; if (/eye/.test(n) === false) o.castShadow = false; }
    if (/brow|lash/.test(n)) {                                           // solid core + soft see-through edges, so strands do not look cut out with scissors
      const core = false; Object.assign(o.material, { alphaHash: false, alphaTest: core ? 0.86 : 0.95, transparent: false, depthWrite: true, side: THREE.DoubleSide, roughness: 0.55, needsUpdate: true });
      const soft = o.material.clone(); soft.onBeforeCompile = () => {}; soft.customProgramCacheKey = () => ''; Object.assign(soft, { alphaTest: 0.02, transparent: true, depthWrite: false }); soft.userData = {}; tintable(soft, U);
      const e = new THREE.SkinnedMesh(o.geometry, soft); e.bind(o.skeleton, o.bindMatrix); e.frustumCulled = false; e.renderOrder = 3; e.receiveShadow = true; o.parent.add(e); if (!core) o.castShadow = false;
    }
    if (/body|ears/.test(n)) [veil, glass].forEach((m, i) => { const s = new THREE.SkinnedMesh(o.geometry, m); s.bind(o.skeleton, o.bindMatrix); s.frustumCulled = false; s.renderOrder = 9 + i; s.visible = false; s.userData.noAO = true; o.parent.add(s); ghosts.push(s); });
  }
  const sway = []; let hairMesh = null; B('head').traverse((o) => { if (o.isMesh && o.geometry.attributes.color) hairMesh = o; });
  if (hairMesh) { const m = hairMesh.material, pc = m.onBeforeCompile; m.onBeforeCompile = (s) => { pc && pc(s); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; uniform vec3 uOpenC; uniform float uOpenR;').replace('#include <clipping_planes_fragment>', 'if (distance(vWPos, uOpenC) < uOpenR) discard;'); }; m.customProgramCacheKey = () => 'hairOpen'; }

  // rest joints (bind pose), used to place landmarks and bones
  for (const k in H.bones) H.bones[k].rotation.copy(H.bones[k].rotation);
  const skel = H.meshes.find((o) => o.skeleton).skeleton; skel.pose(); group.updateMatrixWorld(true);
  for (const o of [...H.meshes]) if (/hair/i.test(o.material.name)) { const hb = B('head'); hb.updateWorldMatrix(true, false); const m = sculptHair(o, H.meshes.find((q) => /body/i.test(q.material.name)), wp(hb).y + 0.045, { cap, dye: hair === '#ffffff' ? null : hair }), inv = hb.matrixWorld.clone().invert(); m.geometry.applyMatrix4(inv); sway.push(m.material.userData.sway); tintable(m.material, { ...U, uTint: { value: REGIONS.map(() => new THREE.Vector4(1, 1, 1, 0)) }, uGlow: { value: REGIONS.map(() => V()) } });   /* a red face has no red hair */ hb.add(m); if (mask) { const k = faceMask(H.meshes.find((q) => /body/i.test(q.material.name)), wp(hb), mask); k.geometry.applyMatrix4(inv); hb.add(k); } }
  { // skin under clothes sits a little deeper, or a lifted arm pushes it through the cloth
    const suits = H.meshes.filter((o) => /suit/i.test(o.material.name)), CELL = 0.02, grid = new Map(), key = (p) => `${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)},${Math.floor(p.z / CELL)}`;
    for (const o of suits) for (let i = 0; i < o.geometry.attributes.position.count; i++) { const p = o.localToWorld(o.getVertexPosition(i, V())), k = key(p); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
    for (const o of H.meshes) if (/body/i.test(o.material.name) && !o.geometry.userData.under) { const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, k = 0.009 / o.getWorldScale(V()).x, nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld); g.userData.under = true;
      for (let i = 0; i < P.count; i++) { const p = o.localToWorld(o.getVertexPosition(i, V())), n = V().fromBufferAttribute(N, i), w = n.clone().applyMatrix3(nm).normalize(); let near = false;
        for (let x = -1; x < 2 && !near; x++) for (let y = -1; y < 2 && !near; y++) for (let z = -1; z < 2 && !near; z++) near = (grid.get(key(p.clone().add(V(x, y, z).multiplyScalar(CELL)))) || []).some((q) => { const d = q.clone().sub(p); return d.length() < CELL && d.dot(w) > -0.002; });
        if (near) P.setXYZ(i, P.getX(i) - n.x * k, P.getY(i) - n.y * k, P.getZ(i) - n.z * k); } P.needsUpdate = true; } }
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
    mark('shoulder' + s, 'upperarm01' + s, J('upperarm01' + s)); mark('shouldertop' + s, 'upperarm01' + s, J('upperarm01' + s).add(V(0, 0.055, 0))); mark('elbow' + s, 'lowerarm01' + s, J('lowerarm01' + s)); mark('wrist' + s, 'wrist' + s, w); mark('hand' + s, 'wrist' + s, mid(w, f, 0.7));
  }
  const air = [], hd = J('head'), hip = mid(J('upperleg01L'), J('upperleg01R'), 0.5), ch = J('spine01');
  mark('head', 'head', hd.clone().add(V(0, 0.06, 0.02))); mark('brain', 'head', hd.clone().add(V(0, 0.085, 0.0))); mark('face', 'head', hd.clone().add(V(0, 0.03, 0.09))); mark('eyes', 'head', hd.clone().add(V(0, 0.045, 0.1))); mark('mouth', 'head', hd.clone().add(V(0, -0.03, 0.1)));
  mark('neck', 'neck01', J('neck01').add(V(0, 0.03, -0.02))); mark('neckback', 'neck01', J('neck01').add(V(0, 0.03, -0.045))); mark('chest', 'spine01', ch.clone().add(V(0, -0.02, 0.09))); mark('heart', 'spine01', ch.clone().add(V(0.02, -0.03, 0.05)));
  mark('belly', 'spine04', J('spine04').add(V(0, 0.02, 0.1))); mark('back', 'spine01', ch.clone().add(V(0, 0, -0.09))); mark('spine', 'spine03', J('spine03').add(V(0, 0, -0.045))); mark('spinelow', 'spine05', J('spine05').add(V(0, 0.02, -0.06))); mark('body', 'spine03', J('spine03').add(V(0, 0.05, 0.02)));
  mark('bellyhold', 'spine04', J('spine04').add(V(-0.12 * S, -0.05 * S, 0.16 * S))); mark('chesthold', 'spine01', ch.clone().add(V(-0.12 * S, -0.07 * S, 0.17 * S)));

  { // nose, cheeks, throat and windpipe are measured on this person's own skin
    const o = H.meshes.find((m) => /body/i.test(m.material.name)), n = o.geometry.attributes.position.count, nk = J('neck01'), pts = Array.from({ length: n }, (_, i) => o.localToWorld(o.getVertexPosition(i, V()))).filter((p) => p.y > nk.y - 0.08 && Math.abs(p.x - hd.x) < 0.09);
    const front = (y, x = 0) => pts.filter((p) => Math.abs(p.y - y) < 0.012 && Math.abs(p.x - hd.x - x) < 0.012).reduce((m, p) => (p.z > m.z ? p : m), V(hd.x + x, y, -9)), tip = pts.filter((p) => Math.abs(p.x - hd.x) < 0.012 && p.y > hd.y - 0.02 && p.y < hd.y + 0.07).reduce((m, p) => (p.z > m.z ? p : m));
    mark('forehead', 'head', front(hd.y + 0.082).clone()); for (const [s, x] of [['R', -0.062], ['L', 0.062]]) mark('temple' + s, 'head', front(hd.y + 0.1).clone().add(V(x, 0.012, -0.028)));   /* where a hand rubs a knock without covering the eyes */ mark('crown', 'head', pts.filter((p) => Math.abs(p.x - hd.x) < 0.03).reduce((m, p) => (p.y > m.y ? p : m), V(hd.x, -9, hd.z)).clone().add(V(0, 0.012, 0)));
    mark('nose', 'head', tip.clone().add(V(0, -0.004, -0.004))); for (const [s, x] of [['L', 1], ['R', -1]]) mark('nostril' + s, 'head', tip.clone().add(V(x * 0.0125, -0.003, -0.013))); for (const [s, x] of [['L', 1], ['R', -1]]) mark('wing' + s, 'head', tip.clone().add(V(x * 0.0165, 0.001, -0.007))); mark('nosein', 'head', tip.clone().add(V(0, 0.012, -0.05))); mark('throatback', 'head', V(hd.x, tip.y - 0.012, tip.z - 0.1));
    mark('mouthin', 'head', V(hd.x, tip.y - 0.045, tip.z - 0.045)); for (const [s, x] of [['L', 1], ['R', -1]]) mark('cheek' + s, 'head', front(tip.y - 0.035, x * 0.04).clone());
    let ny = nk.y, nz = 9; for (let y = tip.y - 0.075; y > nk.y - 0.07; y -= 0.004) { const f = front(y); if (f.z > -1 && f.z < nz) { nz = f.z; ny = y; } } ny += 0.046; nz = front(ny).z;   // the neck is where the profile is furthest back, under the chin
    mark('throat', 'neck02', V(hd.x, ny + 0.03, nz - 0.028)); mark('windpipe', 'neck01', V(hd.x, ny - 0.004, nz - 0.02)); mark('neckfront', 'neck01', V(hd.x, ny - 0.002, nz)); mark('windpipelow', 'spine01', V(hd.x, ny - 0.05, nz - 0.032)); mark('lungs', 'spine01', V(hd.x, nk.y - 0.11, nk.z - 0.012));
    const c0 = V(hd.x, ny - 0.02, nz - 0.012), near = pts.filter((p) => p.y < ny + 0.026 && p.y > ny - 0.075 && p.z > nz - 0.075).map((p) => ({ p, d: p.distanceTo(c0) })).sort((a, b) => a.d - b.d), far = near.length ? near[near.length - 1].d : 1;
    for (let i = 0; i < near.length * 6 && air.length < 150; i++) { const h = (k) => { const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); }, o = near[Math.floor(h(1) * near.length)], r = 0.0022 + 0.0052 * h(2) ** 2, out = V(o.p.x - hd.x, 0, o.p.z - (nk.z - 0.01)).normalize(), at = o.p.clone().addScaledVector(out, -r - 0.0015 - 0.004 * h(3)); if (air.every((q) => q.w.distanceTo(at) > (q.r + r) * 0.8)) { const b = B(o.p.y < nk.y - 0.02 ? 'spine01' : 'neck01'); b.updateWorldMatrix(true, false); air.push({ b, w: at, p: b.worldToLocal(at.clone()), r, d: o.d / far }); } }
    for (const [s, x] of [['L', 1], ['R', -1]]) mark('lung' + s, 'spine01', V(hd.x + x * 0.062, nk.y - 0.165, nk.z - 0.004)); for (const [s, x] of [['L', 1], ['R', -1]]) mark('neckside' + s, 'neck01', V(hd.x + x * 0.05, ny + 0.004, nz - 0.045));
  }

  // air trapped under the skin of the neck: clear bubbles that spread outwards from the windpipe
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: '#DDF6FF', roughness: 0.06, clearcoat: 1, transparent: true, depthWrite: false, emissive: '#5FC4E6', emissiveIntensity: 0.22 }), bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 18), bubbleMat, Math.max(1, air.length)); bubbles.frustumCulled = false; bubbles.visible = false; bubbles.renderOrder = 6; bubbles.userData.noAO = true; group.add(bubbles);
  bubbleMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rimA = pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)))), 1.6); diffuseColor.a = 0.22 + 0.75 * rimA + 0.5 * smoothstep(0.6, 1.6, dot(outgoingLight, vec3(0.33)));\n#include <opaque_fragment>'); };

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
    for (const k of keys) { const p = bonePiece(A.obj[k], mat); if (n === 'lungs') p.g.children.forEach((m) => evenOut(m.geometry, 40)); fitBetween(p, un(V(0, 0.961, -0.005)), un(V(0, 1.541, 0.014)), hip, J('neck01')); hold.add(p.g); } hold.updateMatrixWorld(true);
    const c = new THREE.Box3().setFromObject(hold).getCenter(V()), piv = new THREE.Group(); piv.position.copy(c); hold.position.sub(c); piv.add(hold); group.add(piv); piv.updateMatrixWorld(true); mark('organ:' + n, n === 'brain' ? 'head' : 'spine02', c); B(n === 'brain' ? 'head' : c.y > hip.y + 0.22 ? 'spine02' : 'spine04').attach(piv); piv.userData.s0 = piv.scale.clone(); if (n === 'lungs') { piv.scale.multiplyScalar(0.9); piv.position.z -= 0.012; } mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; uniform vec3 uOpenC; uniform float uOpenR; uniform vec4 uVeil;').replace('#include <clipping_planes_fragment>', 'if (distance(vWPos, uOpenC) > uOpenR && distance(vWPos, uVeil.xyz) > 2.0 * uVeil.w) discard;'); }; mat.customProgramCacheKey = () => 'organ'; if (n === 'lungs') { mat.color.set('#D9707C'); mat.roughness = 0.6; mat.clearcoat = 0.25; if (mat.bumpMap) mat.bumpScale *= 0.25; if (mat.normalMap) mat.normalScale.multiplyScalar(0.25); } mat.userData.c0 = mat.color.clone(); mat.userData.e0 = mat.emissive.clone(); mat.userData.i0 = mat.emissiveIntensity; organ[n] = { g: piv, mat, region: n === 'brain' ? 0 : 1 }; }
  { const g = H.anatomy.group; g.position.add(hd.clone().sub(V(0, 1.639, 0.047))); group.add(g); g.updateMatrixWorld(true); B('head').attach(g); H.anatomy.boneMat.opacity = 0.35; }

  // ── posing ──
  // what a neck can do, measured between the head and the top of the trunk (0 = as modelled): beyond it the trunk turns
  const RAD = Math.PI / 180, lim = THREE.MathUtils.clamp, head0 = turnOf(B('head')), chest0 = turnOf(B('spine01')), spine0 = turnOf(B('spine03')), thigh0 = {}, shin0 = {}, SHUT = 0.55;
  for (const s of ['L', 'R']) { thigh0[s] = turnOf(B('lowerleg01' + s).parent); shin0[s] = J('foot' + s).sub(J('lowerleg01' + s)).normalize(); }
  const since = (b, q0) => turnOf(b).multiply(q0.clone().invert()), neckNow = () => new THREE.Euler().setFromQuaternion(since(B('spine01'), chest0).invert().multiply(since(B('head'), head0)), 'YXZ');
  const holdNeck = () => { const e = neckNow(), x = lim(e.x, -30 * RAD, 35 * RAD), y = lim(e.y, -45 * RAD, 45 * RAD), z = lim(e.z, -15 * RAD, 15 * RAD); if (x === e.x && y === e.y && z === e.z) return;
    const h = B('head'), q = since(B('spine01'), chest0).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'))).multiply(head0); h.quaternion.copy(turnOf(h.parent).invert().multiply(q)); h.updateMatrixWorld(true); };
  /** degrees a knee is bent, minus = backwards, read from the bones */
  const kneeNow = (s) => { const d = wp(B('foot' + s)).sub(wp(B('lowerleg01' + s))).normalize().applyQuaternion(since(B('lowerleg01' + s).parent, thigh0[s]).invert()); return d.angleTo(shin0[s]) / RAD * (d.z > shin0[s].z ? -1 : 1); };
  const lidBone = (e) => B('orbicularis03' + e), lidNow = (e) => 1 - (lidBone(e).rotation.x - lidBone(e).userData.lid0) / SHUT;
  const rotW = (b, q) => { b.updateWorldMatrix(true, false); const c = b.getWorldQuaternion(new THREE.Quaternion()), p = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(p.invert().multiply(q.clone().multiply(c))); b.updateMatrixWorld(true); };
  const turn = (b, from, to) => rotW(b, new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()));
  const reach = (up, lo, end, T, hint, soft = 0, least = 0) => {   // soft: an arm that is nearly straight gives way slowly, or the elbow jumps as it locks
    const s = wp(up), e = wp(lo), w = wp(end), a = s.distanceTo(e), b = e.distanceTo(w), to = T.clone().sub(s), far = (a + b) * (1 - soft), len = to.length(), c = THREE.MathUtils.clamp(soft && len > far ? far + (a + b) * soft * (1 - Math.exp((far - len) / ((a + b) * soft))) : len, Math.max(least && Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(least)), Math.abs(a - b) + 1e-3), (a + b) * 0.9985), d = to.normalize();   // least: how far the joint may bend
    const n = hint.clone().sub(s); n.sub(d.clone().multiplyScalar(n.dot(d))).normalize(); const x = (a * a - b * b + c * c) / (2 * c), h = Math.sqrt(Math.max(0, a * a - x * x));
    if (soft) { const low = V(0, -1, 0).addScaledVector(d, d.y); if (low.lengthSq() > 1e-4) { low.normalize(); const y = (d.y * x + n.y * h - 0.5 * a) / Math.max(1e-6, (n.y - low.y) * h); if (y > 0) n.lerp(low, Math.min(1, y)).normalize(); } }   // an upper arm goes 30 degrees over level, no more: past that the shoulder tears
    const E = s.clone().addScaledVector(d, x).addScaledVector(n, h); turn(up, e.sub(s), E.clone().sub(s)); const e2 = wp(lo); turn(lo, wp(end).sub(e2), s.clone().addScaledVector(d, c).sub(e2));
  };
  /** the left hand closes like the right one, mirrored */
  const curlL = (k) => { for (let f = 2; f <= 5; f++) for (let j = 1; j <= 3; j++) { const b = B(`finger${f}-${j}L`); if (b) rotW(b, new THREE.Quaternion().setFromAxisAngle(wp(B('finger2-1L')).sub(wp(B('finger5-1L'))).normalize(), -[0.95, 1.05, 0.7][j - 1] * k)); } };
  const casters = H.meshes.filter((o) => o.castShadow); group.traverse((o) => { if (o.isMesh && o.castShadow && o.geometry.attributes.aRegA && !casters.includes(o)) casters.push(o); });   // hair too
  const gutWin = bellyInside(), see = H.meshes.filter((o) => /body|suit/i.test(o.material.name)); group.add(gutWin.g); gutWin.g.position.copy(J('spine04')).add(V(0, 0.02 * S, 0)); gutWin.g.scale.setScalar(S); group.updateMatrixWorld(true); B('spine04').attach(gutWin.g);
  const walls = cavity(see, U), hot = troubleSpot(); group.add(hot); const gutAt = gutWin.g.position.clone(), gutSize = gutWin.g.scale.clone();
  const hairs = []; B('head').traverse((o) => { if (o.isMesh && o.geometry.attributes.color) hairs.push(o); });
  /** where the window is for a place on the body: centre, radius, which body part may open, how far in the inside sits */
  const windowAt = (part) => { const m = marks[part]; if (!m) throw new Error(`no place "${part}" on a person. Places: ${Object.keys(marks).join(' ')}`);
    const region = REGIONS.indexOf(regionOf(m.b.userData.name || m.b.name)), trunk = region === 1, head = region === 0;
    const c = api.at(part); if (part === 'belly') c.y += 0.025 * S; if (head) c.copy(api.at('head')).y += 0.01 * S;
    return { c, region, head, r: (trunk ? 0.15 : head ? 0.105 : 0.08) * S, deep: trunk && !/back|spine/.test(part) ? -0.055 * S : /back|spine/.test(part) && trunk ? 0.04 * S : 0 }; };
  const api = {
    group, H, marks, S, regions: REGIONS, U, organ,
    has: (n) => n in marks,
    at(n, out = V()) { const m = marks[n]; if (!m) throw new Error(`no place "${n}" on a person. Places: ${Object.keys(marks).join(' ')}`); m.b.updateWorldMatrix(true, false); return m.b.localToWorld(out.copy(m.p)); },
    /** P = pose numbers (see POSES), f = { name, k }, t = film time */
    pose(P, f, t, look, touch, eyes = [0, 0], slowF = f) {   // slowF: the same face a little behind, for the head: a mouth may snap, a skull may not
      const r = B('root'); for (const k in H.bones) H.bones[k].position.copy(H.bones[k].userData.pos0);
      const lag = (k) => { const o = [0, 0, 0]; for (const [m, q] of [[slowF, 0.95], [f, -0.95]]) { const e = typeof m === 'string' ? { [m]: 1 } : m; for (const n in e) (MOODS[n]?.[k] || o).forEach((v, i) => (o[i] += v * e[n] * q)); } return o; }, hl = lag('head');
      const yaw = P.turnHead + (look ? look[0] : 0), nod = P.nod + (look ? look[1] : 0), hy = lim(yaw, -0.7, 0.7), hx = lim(nod, -0.5, 0.56), twist = P.twist + lim(yaw - hy, -0.7, 0.7), lean = P.lean + lim(nod - hx, -0.2, 0.3), nk = lag('neck');   // what the neck cannot do, the trunk does
      face(H, f, 0.92 + 0.06 * Math.sin(t * 2.1) + 0.02 * Math.sin(t * 5.3), t, { arms: 1, head: [hl[0] + 0.6 * hx, hl[1] + 0.6 * hy, hl[2]], neck: [nk[0] + 0.4 * hx, nk[1] + 0.4 * hy, nk[2]], spine: lag('spine'), look: eyes });
      for (const e of ['L', 'R']) { const l = B('orbicularis03.' + e) || B('orbicularis03' + e); if (l && f !== 'asleep' && f !== 'sleepy' && f !== 'crash') l.rotation.x -= 0.07; if (l && P.flutter) l.rotation.x += 0.16 * P.flutter * Math.max(0, Math.sin(t * 24)); if (l) { const u = l.userData.lid0; l.rotation.x = u + SHUT * lim(0.15 + 0.85 * (l.rotation.x - u) / SHUT, 0, 1); } }   // this cast's lids rest a little low
      group.updateMatrixWorld(true);
      const qg = group.getWorldQuaternion(new THREE.Quaternion()), W = (a) => V(a[0] * S, a[1] * S, a[2] * S).applyMatrix4(group.matrixWorld), dir = (a) => V(...a).applyQuaternion(qg);
      const want = W([P.side, P.hips, P.back]), hips = mid(wp(B('upperleg01L')), wp(B('upperleg01R')), 0.5), par = r.parent; par.updateWorldMatrix(true, false);
      r.position.copy(par.worldToLocal(wp(r).add(want.sub(hips)))); group.updateMatrixWorld(true);
      const X = dir([1, 0, 0]), Y = dir([0, 1, 0]);
      for (const b of ['spine05', 'spine03', 'spine01']) { rotW(B(b), new THREE.Quaternion().setFromAxisAngle(X, lean / 3)); rotW(B(b), new THREE.Quaternion().setFromAxisAngle(Y, twist / 3)); }
      if (lean) rotW(B('neck01'), new THREE.Quaternion().setFromAxisAngle(X, -lean * 0.35));
      holdNeck();
      for (const s of ['L', 'R']) {
        reach(B('upperleg01' + s), B('lowerleg01' + s), B('foot' + s), W(P.ankle[s]), W(P.knee[s]), 0, 130 * RAD);
        { const a = B('upperleg01' + s), k = B('lowerleg01' + s), th = k.parent, u = wp(k).sub(wp(a)).normalize(), sh = wp(B('foot' + s)).sub(wp(k)), back = V(0, 0, -1).applyQuaternion(since(th, thigh0[s])), flat = (v) => v.addScaledVector(u, -v.dot(u)), bent = sh.angleTo(u) / RAD, to = sh.clone();   // the thigh rolls until the shin folds towards its back: a knee is a hinge
          flat(back); flat(to); const roll = Math.atan2(back.clone().cross(to).dot(u), back.dot(to)) * THREE.MathUtils.smoothstep(bent, 15, 40); if (Math.abs(roll) > 0.02) { for (const b of a === th ? [a] : [a, th]) rotW(b, new THREE.Quaternion().setFromAxisAngle(u, roll / (a === th ? 1 : 2))); turn(k, wp(B('foot' + s)).sub(wp(k)), sh); } }
        const f0 = B('foot' + s); turn(f0, wp(B('toe3-1' + s)).sub(wp(f0)), dir(P.toe[s]));
        reach(B('upperarm01' + s), B('lowerarm01' + s), B('wrist' + s), W(P.wrist[s]), W(P.elbow[s]), 0.05);
        const w0 = B('wrist' + s); turn(w0, wp(B('finger3-1' + s)).sub(wp(w0)), dir(P.hand[s]));
      }
      const F0 = {}; for (const e of ['L', 'R']) for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) { const b = B(`finger${f}-${j}${e}`); if (b) F0[`${f}${j}${e}`] = b.quaternion.clone(); }
      H.curlR(P.curl, P.curl); curlL(P.curl); api.contact = [];
      const loose = THREE.MathUtils.clamp((0.6 - P.curl) / 0.3, 0, 1); if (loose > 0) for (const s of ['L', 'R']) { const ax = wp(B('finger2-1' + s)).sub(wp(B('finger5-1' + s))).normalize().multiplyScalar(s === 'R' ? 1 : -1); for (let f = 2; f <= 5; f++) { const b = B(`finger${f}-1${s}`); if (b) rotW(b, new THREE.Quaternion().setFromAxisAngle(ax, loose * (0.09 * (f - 3.2) + 0.05 * Math.sin(t * 0.9 + f * 1.3)))); } }   // no two fingers of a resting hand are bent alike
      for (const q of touch || []) if (q.k > 0.001) {
        // solve the arm as if the hand were already there, then blend joint by joint: the hand travels on an arc and lands exactly
        group.updateMatrixWorld(true); const s = q.hand, sx = s === 'R' ? -1 : 1, fb = []; for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) fb.push(B(`finger${f}-${j}${s}`)); const chain = [B('upperarm01' + s), B('lowerarm01' + s), B('wrist' + s), ...fb].filter(Boolean), from = chain.map((b) => b.quaternion.clone());
        const tipOf = (f, e) => { const a = wp(B(`finger${f}-2${s}`)), b = wp(B(`finger${f}-3${s}`)); return b.addScaledVector(b.clone().sub(a), e); }, qf = (q.frame || group).getWorldQuaternion(new THREE.Quaternion()), D = (a) => V(...a).applyQuaternion(qf), T = q.at(), hint = W([sx * 0.55, 1.02, 0.15]);
        const laid = () => tipOf(2, 0.7).add(tipOf(3, 0.7)).add(tipOf(4, 0.7)).multiplyScalar(1 / 3);
        if (s === 'R') { fb.forEach((b, i) => b && b.quaternion.copy(F0[`${1 + Math.floor(i / 3)}${1 + i % 3}R`])); group.updateMatrixWorld(true); if (q.how === 'press') H.curlR(1, 0.9, [[0.12, 0.1, 0.06], [1.05, 1.2, 0.7], [1.15, 1.25, 0.7], [1.2, 1.3, 0.7]]); else if (q.how === 'pinch') H.curlR(1, 0.35, [[0.55, 0.6, 0.35], [1.05, 1.15, 0.7], [1.15, 1.25, 0.75], [1.2, 1.3, 0.8]]); else if (q.how === 'rest') H.curlR(1, 0.35, [[0.2, 0.28, 0.16], [0.24, 0.32, 0.18], [0.32, 0.4, 0.22], [0.44, 0.5, 0.28]]); else H.curlR(0.45, 0.8); }
        for (let it = 0; it < 6; it++) {
          group.updateMatrixWorld(true); const w0 = wp(B('wrist' + s));
          if (q.how === 'pinch' && s === 'R') {   // thumb on one side, first finger on the other, the hand in front and a little below
            if (it === 0) H.handFrameR(D([0.42, 0.34, -0.84]).normalize(), D([-0.1, 0.93, 0.34]).normalize()); else { const a = tipOf(2, 0.55).sub(tipOf(1, 0.55)).normalize(); rotW(B('wristR'), new THREE.Quaternion().setFromUnitVectors(a, D([1, 0.12, 0]).normalize())); }
          } else if (q.how === 'rest') turn(B('wrist' + s), laid().sub(w0), D([-sx * 0.55, 0.66, -0.4]));   // from below and in front, where an arm can reach
          else { const g = q.how === 'press' ? tipOf(2, 0.7) : mid(tipOf(2, 0), tipOf(1, 0), 0.5), d = q.how === 'press' && q.from ? q.from.clone() : T.clone().sub(wp(B('upperarm01' + s))).normalize(); turn(B('wrist' + s), g.sub(w0), d); }
          group.updateMatrixWorld(true); const g = q.how === 'press' ? tipOf(2, 1.02) : q.how === 'rest' ? laid() : q.how === 'pinch' ? mid(tipOf(2, 0.6), tipOf(1, 0.6), 0.5) : mid(tipOf(2, 0), tipOf(1, 0), 0.5), wq = B('wrist' + s).getWorldQuaternion(new THREE.Quaternion());
          reach(chain[0], chain[1], chain[2], w0.clone().add(T.clone().sub(g)), hint); const b = B('wrist' + s); b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq)); b.updateMatrixWorld(true);   // the reach must not turn the hand away again
        }
        const g = q.how === 'press' ? tipOf(2, 1.02) : q.how === 'rest' ? laid() : mid(tipOf(2, 0.6), tipOf(1, 0.6), 0.5); let gap = g.distanceTo(T);
        if (q.how === 'pinch' && s === 'R' && q.sides) {   // each finger goes on to its own side until it touches
          const [L, R] = q.sides(); for (let pass = 0; pass < 5; pass++) {
          for (const [f, to] of [[2, L], [1, R]]) for (let it = 0; it < 14; it++) for (const j of [3, 2, 1]) { const b = B(`finger${f}-${j}${s}`), p = wp(b), a = tipOf(f, 0.6).sub(p).normalize(), c = to.clone().sub(p).normalize(); rotW(b, new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, c), j === 3 ? 0.25 : 0.6)); }
          const off = L.clone().sub(tipOf(2, 0.6)).add(R.clone().sub(tipOf(1, 0.6))).multiplyScalar(0.5), wb = B('wrist' + s), wq = wb.getWorldQuaternion(new THREE.Quaternion()); if (pass === 4 || off.length() < 0.0005) break;   // both fingers short by the same way: the hand comes closer
          reach(chain[0], chain[1], chain[2], wp(wb).add(off), hint); wb.quaternion.copy(wb.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq)); wb.updateMatrixWorld(true); }
          gap = Math.max(tipOf(2, 0.6).distanceTo(L), tipOf(1, 0.6).distanceTo(R));
        }
        api.contact.push({ how: q.how, gap, width: tipOf(2, 0.6).distanceTo(tipOf(1, 0.6)), k: q.k });
        chain.forEach((b, i) => { const to = b.quaternion.clone(); b.quaternion.copy(from[i]).slerp(to, Math.min(1, q.k)); });
      }
      group.updateMatrixWorld(true); setCaps(); group.updateMatrixWorld(true);
    },
    /** the joints as they really stand after pose(): degrees, eyelid 0 = shut to 1 = wide, ankles in the world */
    rig() { const e = neckNow(), r = (v) => +v.toFixed(3); return { yaw: r(e.y / RAD), pitch: r(e.x / RAD), roll: r(e.z / RAD), kneeL: r(kneeNow('L')), kneeR: r(kneeNow('R')), lidL: r(lidNow('L')), lidR: r(lidNow('R')), footL: wp(B('footL')).toArray().map(r), footR: wp(B('footR')).toArray().map(r) }; },
    headTurn: () => turnOf(B('head')),
    /** was = the turn of the head a moment ago: the tips of the hair are still partly there */
    hairSway(was) { const q = turnOf(B('head')).invert().multiply(was), s = q.w < 0 ? -2 : 2; for (const u of sway) u.value.set(q.x * s, q.y * s, q.z * s).clampLength(0, 0.35); },
    /** 0..1: air creeps out from the windpipe under the skin of the neck */
    bubbles(k, t) { bubbles.visible = k > 0.002; if (!bubbles.visible) return; const M = new THREE.Matrix4(), inv = group.matrixWorld.clone().invert(); air.forEach((q, i) => { const u = THREE.MathUtils.clamp((k * 1.25 - q.d) / 0.22, 0, 1), r = Math.max(1e-6, q.r * u * u * (3 - 2 * u) * (1 + 0.07 * Math.sin(t * 5 + i * 2.1))), p = q.p.clone(); q.b.localToWorld(p); const sw = V();
      for (const n of [0, 1, 2, 3, 6, 7]) { const c = U.uSwell.value[n], d = p.distanceTo(V(c.x, c.y, c.z)), a = U.uSwellK.value[n]; if (a > 1e-5) sw.addScaledVector(V(p.x - wp(B('neck01')).x, 0, p.z - wp(B('neck01')).z).normalize(), a * Math.exp(-(d * d) / (c.w * c.w))); }   // the swollen skin takes them along
      p.add(sw).applyMatrix4(inv); bubbles.setMatrixAt(i, M.makeScale(r, r, r).setPosition(p)); }); bubbles.instanceMatrix.needsUpdate = true; },
    /** coloured gloves: r metres around each hand (0 = none) */
    gloves(color, r) { U.uGloveC.value.set(color); ['handL', 'handR'].forEach((n, i) => { const p = api.at(n); U.uGlove.value[i].set(p.x, p.y, p.z, r); }); },
    tint(region, color, k, glow = 0) { const i = REGIONS.indexOf(region); U.uTint.value[i].set(color.r, color.g, color.b, k); U.uGlow.value[i].set(color.r * glow, color.g * glow, color.b * glow); },
    /** round window through skin and clothes: everything within r metres of c turns to glass and shows the bones. mask = how far each body part may open (0..1) */
    swell(i, c, r, k, neck = 0) { U.uSwellN.value[i] = neck; U.uSwell.value[i].set(c.x, c.y, c.z, r); U.uSwellK.value[i] = k; },
    open(c, r, mask, bones = 1) { mask = mask || [1, 1, 1, 1, 1, 1, 1, 1]; U.uMaskA.value.fromArray(mask); U.uMaskB.value.fromArray(mask, 4); U.uOpenC.value.copy(c); U.uOpenR.value = r; const on = r > 0.004; casters.forEach((o) => (o.castShadow = !on));   // glass must not shade what is inside it
      ghosts.forEach((g) => (g.visible = on)); const face = !(on && mask[0] > 0.5 && (r > 1 || wp(B('head')).distanceTo(c) < r)); faceBits.forEach((o) => (o.visible = face)); pieces.forEach((g) => (g.visible = on && bones > 0.5 && mask[g.userData.region] > 0.5)); H.anatomy.group.visible = on && bones > 0.5 && mask[0] > 0.5 && wp(B('head')).distanceTo(c) < r; },
    /** 0..1: the skin and clothes at one place turn to glass in a round, soft-edged window. inside = "gut", "bones", or any Object3D (a thing or an organ of this person);
     *  spot = a pulsing red trouble spot. Call after open(), which also sets bones and shadows, and after the thing has been posed */
    reveal(k, t, { part = 'belly', inside = 'gut', spot = inside === 'gut' } = {}) {
      const on = k > 0.004; gutWin.g.visible = hot.visible = false; walls.forEach((o) => (o.visible = on)); U.uVeil.value.w = 0; if (!on) return;
      const w = windowAt(part), R = w.r * Math.min(1, k), M = [0, 0, 0, 0, 0, 0, 0, 0]; M[w.region] = 1; U.uVeilA.value.fromArray(M); U.uVeilB.value.fromArray(M, 4); U.uVeil.value.set(w.c.x, w.c.y, w.c.z, R);
      for (const o of see) if (!o.material.transparent) { o.material.transparent = o.material.depthWrite = true; o.material.needsUpdate = true; o.renderOrder = /suit/i.test(o.material.name) ? -2 : -1; }   // before the eyes and hair, which do not write depth
      casters.forEach((o) => (o.castShadow = false)); pieces.forEach((g) => (g.visible = inside === 'bones' && g.userData.region === w.region)); H.anatomy.group.visible = inside === 'bones' && w.head; if (w.head) { faceBits.forEach((o) => (o.visible = false)); hairs.forEach((o) => (o.visible = false)); }
      const fwd = V(0, 0, 1).applyQuaternion(turnOf(B(w.region === 1 ? 'spine03' : 'head')).multiply((w.region === 1 ? spine0 : head0).clone().invert())), mid = w.c.clone().addScaledVector(fwd, w.deep);
      if (inside === 'gut') { const g = gutWin.g; g.visible = true; if (part === 'belly') { g.position.copy(gutAt); g.scale.copy(gutSize); } else { g.parent.updateWorldMatrix(true, false); g.position.copy(g.parent.worldToLocal(mid.clone().addScaledVector(fwd, -0.04 * S))); g.scale.copy(gutSize).multiplyScalar(w.r / (0.15 * S)); } g.updateWorldMatrix(true, true); gutWin.beat(t); }
      else if (inside !== 'bones' && !inside.userData.organ) {   // a thing, fitted into the window. shortcut: fitted by its box, not clipped to the skin: a long thin one may poke out of a limb
        inside.visible = true; const box = () => { inside.updateMatrixWorld(true); return new THREE.Box3().setFromObject(inside, true); }, z = box().getSize(V()), fit = (w.region === 1 ? 1.35 : 1.1) * R / Math.max(z.x, z.y, z.z, 1e-6);
        inside.scale.multiplyScalar(fit); inside.position.add(mid.clone().sub(box().getCenter(V()))); inside.updateMatrixWorld(true); }
      else if (inside !== 'bones') inside.visible = true;
      if (spot) { const beat = 0.5 + 0.5 * Math.sin(t * 3.2); hot.visible = true; hot.position.copy(group.worldToLocal(w.c.clone().addScaledVector(fwd, 0.02 * S))); hot.scale.setScalar(R * (0.2 + 0.07 * beat)); }
    },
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
