// Living tissue on MeshPhysicalMaterial: wet coat, light through the wall, capillaries, starving colour, ragged tear, and the deformation shared with the shadow pass.
import * as THREE from 'three';

// needs per vertex: aCentre (lumen point), aAxis (its direction), aArcS (metres along it), aLayer (0 mucosa, 0.5 muscle, 1 serosa)
const DEFORM = `
attribute vec3 aCentre, aAxis; attribute float aArcS, aLayer;
uniform float uWaveAmp, uPhase, uWaveLen, uPinchS, uPinchW, uPinchAmt, uShift, uTear, uTearR, uIschemia;
uniform vec3 uPinchDir, uTearC;
vec3 gutMove(vec3 p, vec3 c, float s) {
  vec3 d = p - c;
  d *= 1.0 - uWaveAmp * pow(max(0.0, sin((s / uWaveLen - uPhase) * 6.28318)), 4.0);
  float lip = exp(-pow((distance(p, uTearC) - uTearR * 1.15) / (uTearR * 0.3 + 1e-5), 2.0)) * uTear;
  d *= 1.0 + 0.45 * lip;
  d *= 1.0 + 0.16 * smoothstep(0.75, 0.95, uIschemia) * exp(-pow(distance(p, uTearC) / (uPinchW * 0.55), 2.0));   // the dead spot goes soft and sags out
  float g = exp(-pow((s - uPinchS) / uPinchW, 2.0)) * uPinchAmt;
  d -= uPinchDir * dot(d, uPinchDir) * mix(0.55, 0.75, lip) * g;
  return c + d + uPinchDir * uShift * exp(-pow((s - uPinchS) / (uPinchW * 1.7), 2.0));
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
  const U = { uWaveAmp: { value: 0 }, uPhase: { value: 0 }, uWaveLen: { value: 0.3 }, uPinchS: { value: 0 }, uPinchW: { value: 0.1 }, uPinchAmt: { value: 0 }, uShift: { value: 0 }, uPinchDir: { value: new THREE.Vector3(1, 0, 0) },
    uTear: { value: 0 }, uTearR: { value: 0 }, uTearC: { value: new THREE.Vector3(1e4, 0, 0) }, uIschemia: { value: 0 }, uTime: { value: 0 }, uFreq: { value: 2.2 / scale }, uBack: { value: null }, uRes: { value: new THREE.Vector2(1, 1) } };
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.1, sheen: 0.22, sheenColor: new THREE.Color('#ffc4be'), envMapIntensity: 0.7, ...opts });
  m.bio = U; const key = `bio-tissue-${twoPassSSS ? 2 : 1}`; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    let v = swap(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vRest; varying float vArc, vLayer;\n' + DEFORM);
    v = swap(v, '#include <beginnormal_vertex>', NORMAL);
    sh.vertexShader = swap(v, '#include <begin_vertex>', 'vec3 transformed = p0; vRest = position; vArc = aArcS; vLayer = aLayer;');
    let f = swap(sh.fragmentShader, '#include <common>', `#include <common>
varying vec3 vRest; varying float vArc, vLayer;
uniform float uTear, uTearR, uIschemia, uTime, uFreq; uniform vec3 uTearC; uniform sampler2D uBack; uniform vec2 uRes;
float gDead, gWet, gHollow;
` + NOISE);
    f = swap(f, '#include <color_fragment>', `#include <color_fragment>
  float tearD = distance(vRest, uTearC) + uTearR * 0.9 * (fbm(vRest * uFreq * 2.5) - 0.5);
  if (uTear > 0.01 && tearD < uTearR) discard;
  // radial mask round the clamp contact (uTearC, where a tear will open), rho in lumen radii: pale 0-0.35, plum spreads 0.35-0.75, dead centre 0.75-1
  float I = uIschemia, rho = distance(vRest, uTearC) * uFreq / 2.2 + 0.5 * (fbm(vRest * uFreq) - 0.5);
  float paleR = 0.85 + 0.45 * smoothstep(0.0, 0.35, I) + 0.45 * smoothstep(0.35, 0.75, I), plumR = 1.35 * smoothstep(0.35, 0.75, I), deadR = 0.8 * smoothstep(0.72, 0.95, I);
  float pale = smoothstep(0.02, 0.25, I) * (1.0 - smoothstep(paleR - 0.3, paleR, rho));
  float plum = smoothstep(0.35, 0.45, I) * (1.0 - smoothstep(plumR - 0.4, plumR + 0.05, rho));
  float dead = smoothstep(0.75, 0.85, I) * (1.0 - smoothstep(deadR - 0.25, deadR + 0.05, rho));
  if (uTear > 0.01) dead = max(dead, 1.0 - smoothstep(uTearR * 1.5, uTearR * 2.4, tearD));
  vec3 base = diffuseColor.rgb, shade = vec3(0.75) + 0.6 * vLayer * 0.4;
  diffuseColor.rgb = mix(base, vec3(0.82, 0.78, 0.68) * shade, pale * (0.75 + 0.25 * smoothstep(0.15, 0.6, rho)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.028, 0.2) * shade, plum);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.005, 0.001, 0.002), vec3(0.022, 0.002, 0.005), fbm(vRest * uFreq * 1.7)), dead);
  gDead = max(max(0.15 * pale, 0.55 * plum), dead);
  float cap = veins(vRest * uFreq) * (vLayer > 0.25 && vLayer < 0.75 ? 0.25 : 1.0);
  float still = smoothstep(0.3, 0.45, I) * (1.0 - smoothstep(paleR - 0.3, paleR, rho));   // where flow has stopped
  float beat = 0.82 + 0.18 * pow(max(0.0, sin(uTime * 7.5 - vArc * 12.0)), 3.0) * (1.0 - still);
  vec3 vessel = mix(vec3(0.38, 0.009, 0.014) * beat, vec3(0.04, 0.002, 0.05), plum);
  vessel = mix(vessel, vec3(0.085, 0.007, 0.028), dead);   // on dead wall they stand out lighter
  diffuseColor.rgb = mix(diffuseColor.rgb, vessel, cap * 0.85 * (1.0 - 0.9 * pale * (1.0 - plum)));
  gWet = 0.0; gHollow = 0.0;
  if (uTear > 0.01) {
    float lip = 1.0 - smoothstep(uTearR * 1.25, uTearR * 1.65, tearD);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23, 0.003, 0.006) * (0.55 + 0.9 * fbm(vRest * uFreq * 4.0)), lip);   // turned-out raw flesh
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.001, 0.003), (1.0 - smoothstep(0.0, uTearR * 0.14, tearD - uTearR)) * 0.85);
    gWet = lip;
    // what is seen through the hole: any wall from behind, and the lining near it
    gHollow = !gl_FrontFacing ? 1.0 : vLayer < 0.01 ? 1.0 - smoothstep(uTearR * 1.4, uTearR * 3.0, distance(vRest, uTearC)) : 0.0;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006, 0.0005, 0.001) + 0.025 * cap * vec3(1.0, 0.08, 0.1), gHollow);
    gWet *= 1.0 - gHollow;
  }`);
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
