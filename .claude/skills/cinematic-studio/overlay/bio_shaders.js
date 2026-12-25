// Living tissue on MeshPhysicalMaterial: wet coat, light through the wall, capillaries, starving colour, ragged tear, and the deformation shared with the shadow pass.
import * as THREE from 'three';

// needs per vertex: aCentre (lumen point), aAxis (its direction), aArcS (metres along it), aLayer (0 mucosa, 0.5 muscle, 1 serosa)
/** fine surface relief: tilts the normal n by the screen-space slope of a height h (metres); v = view-space position */
export const RELIEF_GLSL = `
vec3 reliefNormal(vec3 n, vec3 v, float h) {
  vec3 dx = dFdx(v), dy = dFdy(v), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
  return normalize(max(abs(det), 1e-20) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}
`;
export const FLAT = 0.82, THIN = 0.32, GRIP_MAX = 0.5;   // gut.js follows the same clamp in "moved"
/** the ragged outline of a tear: share of its radius at angle a; one value per angle, so no loose islands. The same in GLSL (tearEdge) */
export const tearEdge = (a) => 1 + 0.2 * Math.sin(2 * a + 0.6) + 0.13 * Math.sin(3 * a + 2.1) + 0.09 * Math.sin(5 * a + 0.9) + 0.06 * Math.sin(9 * a + 4) + 0.035 * Math.sin(17 * a + 1);
const DEFORM = `
#define FLAT ${FLAT}
#define THIN ${THIN}
#define GRIP_MAX ${GRIP_MAX}
attribute vec3 aCentre, aAxis; attribute float aArcS, aLayer;
uniform float uWaveAmp, uPhase, uWaveLen, uPinchS, uPinchW, uPinchAmt, uShift, uPinchR, uTear, uTearR, uIschemia;
uniform vec3 uPinchDir, uTearC; uniform vec2 uCalm;   // uCalm: from, to along the tube where no wave runs
vec3 gutMove(vec3 p, vec3 c, float s) {
  vec3 d = p - c;
  d *= 1.0 - uWaveAmp * (1.0 - smoothstep(uCalm.x, uCalm.x + 0.1, s) * (1.0 - smoothstep(uCalm.y, uCalm.y + 0.1, s))) * pow(max(0.0, sin((s / uWaveLen - uPhase) * 6.28318)), 4.0);
  d *= 1.0 + 0.16 * smoothstep(0.75, 0.95, uIschemia) * exp(-pow(distance(p, uTearC) / (uPinchW * 0.55), 2.0));   // the dead spot goes soft and sags out
  // the clamp: the wall facing the other bead is pressed onto one plane and thinned to THIN of itself, then the whole tube is squashed
  float x = (s - uPinchS) / uPinchW, x2 = x * x, g = exp(-x2 * x2) * uPinchAmt, len = length(d) + 1e-6, e = dot(d, uPinchDir);
  float inner = e / len * min(len, uPinchR), low = min(inner, uPinchR * FLAT), press = g / GRIP_MAX * step(0.0, inner);
  e += (low + (e - inner) * mix(1.0, THIN, smoothstep(0.45 * uPinchR, FLAT * uPinchR, inner)) - e) * min(1.0, press);
  d += uPinchDir * (e * (1.0 - 0.55 * g) - dot(d, uPinchDir));
  float y2 = x2 / 2.89; return c + d + uPinchDir * uShift * exp(-y2 * y2);
}`;
// the normal comes from two displaced neighbours on the surface
const NORMAL = `
vec3 t1 = normalize(cross(normal, abs(normal.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), t2 = cross(normal, t1);
float a1 = dot(t1, aAxis) * 0.002, a2 = dot(t2, aAxis) * 0.002;
vec3 p0 = gutMove(position, aCentre, aArcS);
vec3 objectNormal = normalize(cross(gutMove(position + t1 * 0.002, aCentre + aAxis * a1, aArcS + a1) - p0, gutMove(position + t2 * 0.002, aCentre + aAxis * a2, aArcS + a2) - p0));`;

const NOISE = `
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return 0.6 * vn(p) + 0.3 * vn(p * 2.1) + 0.1 * vn(p * 4.3); }
// thin branching lines: the ridges of noise bent by noise
float veins(vec3 p) { p += 1.6 * vec3(fbm(p), fbm(p + 7.3), fbm(p + 13.1)); return max(pow(1.0 - abs(vn(p) * 2.0 - 1.0), 9.0), 0.6 * pow(1.0 - abs(vn(p * 2.4) * 2.0 - 1.0), 12.0)); }`;

function swap(src, chunk, code) { if (!src.includes(chunk)) throw new Error(`bio_shaders: three.js has no "${chunk}"`); return src.replace(chunk, code); }

/** opts: { twoPassSSS (false: one-pass wrapped light, right for CPU rendering), scale (lumen radius, sizes the capillaries), ...material fields }.
 *  material.bio holds the uniforms. material.sssPass(renderer, mesh, camera) before each frame when twoPassSSS. material.depth = the matching shadow material. */
export function createBiologicalTissueMaterial({ twoPassSSS = false, scale = 0.1, ...opts } = {}) {
  const U = { uWaveAmp: { value: 0 }, uPhase: { value: 0 }, uWaveLen: { value: 0.3 }, uCalm: { value: new THREE.Vector2(1e5, 1e5) }, uRidge: { value: new THREE.Vector2(1, 0) }, uClip: { value: new THREE.Vector4(0, 0, 0, 1) }, uPinchS: { value: 0 }, uPinchW: { value: 0.1 }, uPinchAmt: { value: 0 }, uPinchR: { value: scale }, uWall: { value: scale * 0.4 }, uDeadC: { value: new THREE.Vector3(1e4, 0, 0) }, uTearT: { value: new THREE.Vector3(1, 0, 0) }, uTearN: { value: new THREE.Vector3(0, 0, 1) }, uBeads: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] }, uShift: { value: 0 }, uPinchDir: { value: new THREE.Vector3(1, 0, 0) },
    uTear: { value: 0 }, uTearR: { value: 0 }, uTearC: { value: new THREE.Vector3(1e4, 0, 0) }, uIschemia: { value: 0 }, uTime: { value: 0 }, uFreq: { value: 2.2 / scale }, uBack: { value: null }, uRes: { value: new THREE.Vector2(1, 1) } };
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.1, sheen: 0.22, sheenColor: new THREE.Color('#ffc4be'), envMapIntensity: 0.7, ...opts });
  m.bio = U; const key = `bio-tissue-${twoPassSSS ? 2 : 1}`; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    let v = swap(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vRest, vMoved; varying float vArc, vLayer; varying vec3 vAlong;\n' + DEFORM);
    v = swap(v, '#include <beginnormal_vertex>', NORMAL);
    sh.vertexShader = swap(v, '#include <begin_vertex>', 'vec3 transformed = p0; vRest = position; vMoved = p0; vArc = aArcS; vLayer = aLayer; vAlong = normalMatrix * aAxis;');
    let f = swap(sh.fragmentShader, '#include <common>', `#include <common>
varying vec3 vRest, vMoved; varying float vArc, vLayer; varying vec3 vAlong;
uniform float uTear, uTearR, uIschemia, uTime, uFreq, uWall; uniform vec3 uTearC, uTearT, uTearN, uDeadC; uniform vec4 uBeads[2]; uniform vec2 uRidge; uniform vec4 uClip; uniform sampler2D uBack; uniform vec2 uRes;
float gDead, gWet, gHollow;
float tearEdge(float a) { return 1.0 + 0.2 * sin(2.0 * a + 0.6) + 0.13 * sin(3.0 * a + 2.1) + 0.09 * sin(5.0 * a + 0.9) + 0.06 * sin(9.0 * a + 4.0) + 0.035 * sin(17.0 * a + 1.0); }
` + RELIEF_GLSL + NOISE);
    f = swap(f, '#include <color_fragment>', `#include <color_fragment>
  bool rim = vLayer > 1.5;   // the broken edge of the wall, a mesh of its own (gut.js)
  float layer = min(vLayer, 1.0), tearD = 1e3; vec3 tq = vRest - uTearC;
  if (uTear > 0.01) {
    float up = dot(tq, uTearN); vec2 h = vec2(dot(tq, uTearT), dot(tq, cross(uTearN, uTearT)));
    tearD = length(h) / (uTearR * tearEdge(atan(h.y, h.x)));
    if (up < -1.6 * uWall) tearD = 1e3;   // the far wall stays
    if (rim ? dot(vRest, uClip.xyz) > uClip.w : tearD < 1.0) discard;   // no lip where the window has taken the wall away
  }
  // everything spreads from the clamp contact (uDeadC), rho in lumen radii: flow stops first, the colour follows it, the middle dies last
  // the lining stands in circular folds: dark between them (the normal follows below). uRidge: spacing in metres, strength
  float fold = vArc / uRidge.x * 6.28318 + 1.6 * (vn(vRest * uFreq * 0.7) - 0.5);
  if (vLayer < 0.01) diffuseColor.rgb *= 1.0 - 0.5 * uRidge.y * pow(0.5 - 0.5 * sin(fold), 2.0);
  float I = uIschemia, ragged = 1.1 * (fbm(vRest * uFreq * 0.8) - 0.5) + 0.35 * (vn(vRest * uFreq * 3.0) - 0.5), rho = distance(vRest, uDeadC) * uFreq / 2.2 + ragged;
  float stopR = 3.2 * smoothstep(0.0, 0.6, I), plumR = 2.9 * smoothstep(0.08, 0.72, I), deadR = 1.5 * smoothstep(0.7, 0.95, I);
  float still = smoothstep(0.0, 0.06, I) * (1.0 - smoothstep(stopR - 0.5, stopR, rho));
  float plum = smoothstep(0.06, 0.2, I) * (1.0 - smoothstep(plumR - 1.1, plumR, rho));
  float dead = smoothstep(0.7, 0.9, I) * (1.0 - smoothstep(deadR - 0.9, deadR + 0.1, rho));
  if (uTear > 0.01) dead = max(dead, 0.9 * (1.0 - smoothstep(0.9, 2.3, tearD + 1.5 * ragged)));
  vec3 base = diffuseColor.rgb, shade = vec3(0.75) + 0.24 * layer;
  diffuseColor.rgb = mix(base, vec3(0.86, 0.68, 0.6) * shade, 0.8 * still);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.2, 0.035, 0.17), vec3(0.11, 0.02, 0.13), fbm(vRest * uFreq * 1.3)) * shade, 0.92 * plum);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.018, 0.004, 0.012), vec3(0.05, 0.01, 0.022), fbm(vRest * uFreq * 1.7)), dead);
  gDead = max(0.5 * plum, 0.85 * dead);
  // surface vessels: a coarse net and a fine one. Bright and beating while blood flows, dark and swollen where it has stopped
  float trunk = pow(max(0.0, 1.0 - abs(vn(vRest * uFreq * 0.75 + 1.3 * vec3(fbm(vRest * uFreq * 0.7), fbm(vRest * uFreq * 0.7 + 5.1), 0.0)) * 2.0 - 1.0)), mix(16.0, 9.0, still));
  float cap = max(veins(vRest * uFreq), smoothstep(0.15, 0.6, trunk)) * (layer > 0.25 && layer < 0.75 ? 0.25 : 1.0);
  float beat = 0.82 + 0.18 * pow(max(0.0, sin(uTime * 7.5 - vArc * 12.0)), 3.0) * (1.0 - still);
  vec3 vessel = mix(vec3(0.42, 0.006, 0.012) * beat, vec3(0.045, 0.004, 0.06), still);
  diffuseColor.rgb = mix(diffuseColor.rgb, vessel, cap * mix(0.88, 0.95, still));
  gWet = 0.0; gHollow = 0.0;
  if (uTear > 0.01 && !rim) {
    // what is seen through the hole: any wall from behind, and the lining near it
    gHollow = !gl_FrontFacing ? 1.0 : vLayer < 0.01 ? 1.0 - smoothstep(uTearR * 1.4, uTearR * 3.0, distance(vRest, uTearC)) : 0.0;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006, 0.0005, 0.001) + 0.025 * cap * vec3(1.0, 0.08, 0.1), gHollow);
  }
  if (rim) { diffuseColor.rgb = base * (0.45 + 1.1 * fbm(vRest * uFreq * 5.0)); gWet = 1.0; gDead = 0.0; }
  // the shadow a bead throws where it touches
  for (int i = 0; i < 2; i++) if (uBeads[i].w > 0.0) diffuseColor.rgb *= 1.0 - 0.82 * exp(-max(0.0, distance(vMoved, uBeads[i].xyz) - uBeads[i].w) / (uBeads[i].w * 0.45));`);
    f = swap(f, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (vLayer < 0.01 && uRidge.y > 0.0) normal = normalize(normal + vAlong * uRidge.y * cos(fold) * (1.0 - gHollow));');
    // pores and grain of the surface itself; faded out where a pixel is too coarse to hold it
    f = swap(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 q = vRest * uFreq; float seen = 1.0 - smoothstep(0.012, 0.04, length(fwidth(q)));
    if (seen > 0.0) normal = reliefNormal(normal, -vViewPosition, (vn(q * 5.0) + 0.45 * vn(q * 11.0)) * seen * (1.0 - gHollow) * 0.024
      * length(fwidth(vViewPosition)) / max(length(fwidth(q)), 1e-9));   /* metres per unit of q as seen, so a scaled organ gets the same slope */ }`);
    f = swap(f, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(mix(roughnessFactor, 0.85, smoothstep(0.08, 0.8, gDead)), 0.14, gWet);');
    // gloss dies with the tissue, and the dark inside mirrors no sky
    f = swap(f, '#include <lights_physical_fragment>', `#include <lights_physical_fragment>
  float dull = max(0.94 * smoothstep(0.08, 0.8, gDead) * (1.0 - gWet), gHollow);
  material.clearcoat *= 1.0 - dull;
  material.specularColor *= 1.0 - 0.9 * dull; material.specularF90 *= 1.0 - 0.9 * dull;
  material.sheenColor *= 1.0 - dull;`);
    // light that passes into the wall and comes out red
    f = swap(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    vec3 L = directionalLights[i].direction, c = directionalLights[i].color;
${twoPassSSS ? `    float thick = max(0.0, texture2D(uBack, gl_FragCoord.xy / uRes).r - vViewPosition.z);
    vec3 H = normalize(L + normal * 0.28);
    reflectedLight.directDiffuse += c * diffuseColor.rgb * vec3(1.0, 0.3, 0.22) * pow(clamp(dot(normalize(vViewPosition), -H), 0.0, 1.0), 2.5) * 2.8 * exp(-1.6 * thick) * (1.0 - 0.8 * gDead) * RECIPROCAL_PI;`
      : `    float d = dot(normal, L);
    reflectedLight.directDiffuse += c * diffuseColor.rgb * vec3(1.0, 0.25, 0.18) * max(0.0, max(0.0, (d + 0.6) / 1.6) - max(0.0, d)) * (1.0 - 0.8 * gDead) * RECIPROCAL_PI;`}
  }
#endif`);
    sh.fragmentShader = f;
  };
  // shadows follow the moved wall
  m.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.depth.customProgramCacheKey = () => 'bio-depth';
  m.depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    const v = swap(sh.vertexShader, '#include <common>', '#include <common>\n' + DEFORM);
    sh.vertexShader = swap(v, '#include <begin_vertex>', 'vec3 transformed = gutMove(position, aCentre, aArcS);');
  };
  if (twoPassSSS) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const back = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, vertexShader: DEFORM + 'varying float vZ; void main() { vec4 p = modelViewMatrix * vec4(gutMove(position, aCentre, aArcS), 1.0); vZ = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float vZ; void main() { gl_FragColor = vec4(vZ, 0.0, 0.0, 1.0); }' });
    U.uBack.value = rt.texture;
    m.sssPass = (renderer, mesh, camera) => {
      const was = renderer.getRenderTarget(), mat = mesh.material; renderer.getDrawingBufferSize(U.uRes.value); rt.setSize(U.uRes.value.x, U.uRes.value.y);
      mesh.material = back; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(mesh, camera); mesh.material = mat; renderer.setRenderTarget(was);
    };
  }
  return m;
}
