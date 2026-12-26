// "atmosphere": "<name>" on a scene or a beat: one rig (key, fill, rim, environment, AO, tone curve, depth of field, fog,
// backdrop, light cone) that eases into the next name. Everything is a pure function of film time.
import * as THREE from 'three';
import { setPost, POST, softbox } from './postfx.js';
import { threePoint } from './lighting.js';
import { softUniforms, SOFT_GLSL } from './spray.js';
import { RELIEF_GLSL } from './bio_shaders.js';

// top/bot = backdrop middle and edge (the corners fall to near black); ratio = key:fill; fog = haze at the camera's subject
const M = 'AGX', F = 'ACES_FILMIC';
export const ATMOS = {
  internal_medical_clean:    { top: '#A4626A', bot: '#240A10', key: 4.0, keyC: '#FFE6D6', ratio: 4.5, rim: 2.8, rimC: '#FFB0A0', env: 0.65, ao: '#3b0e16', aoR: 28, tone: M, dof: 2.6, fog: 0.22, exp: 2.1, vig: 0.5, warm: 0.05, cone: 0, grid: 0, mist: 0.7 },
  internal_medical_trauma:   { top: '#7A3038', bot: '#160508', key: 4.4, keyC: '#FFD2BC', ratio: 7.0, rim: 3.2, rimC: '#FF5A48', env: 0.4,  ao: '#1c040c', aoR: 34, tone: M, dof: 3.2, fog: 0.32, exp: 2.25, vig: 0.62, warm: 0.08, cone: 0, grid: 0, mist: 1.0 },
  clinical_xray_or:          { top: '#56788C', bot: '#101E2A', key: 3.8, keyC: '#EAF6FF', ratio: 5.5, rim: 3.0, rimC: '#6FD8FF', env: 0.45, ao: '#0b1622', aoR: 28, tone: M, dof: 1.8, fog: 0.15, exp: 1.3, vig: 0.55, warm: -0.04, cone: 0.16, grid: 0, bloom: 0.22, bloomThr: 1.4, mist: 0.6 },
  workshop_lamp:             { top: '#6E6A62', bot: '#17150F', key: 4.2, keyC: '#FFE9C4', ratio: 5.0, rim: 2.6, rimC: '#9FC4FF', env: 0.6,  ao: '#140f08', aoR: 26, tone: M, dof: 1.8, fog: 0.08, exp: 2.15, vig: 0.5, warm: 0.04, cone: 0.16, grid: 0, mist: 0.35, box: 1 },
  exterior_daylight_haze:    { top: '#B4D2F0', bot: '#6C7C90', key: 4.6, keyC: '#FFF1DC', ratio: 4.0, rim: 2.4, rimC: '#CFE4FF', env: 0.85, ao: '#16243b', aoR: 24, tone: M, dof: 2.0, fog: 0.28, exp: 1.0, vig: 0.4, warm: 0.04, cone: 0.07, grid: 0 },
  night_mystery_noir:        { top: '#3A4C70', bot: '#090D18', key: 3.4, keyC: '#C4D4FF', ratio: 8.0, rim: 3.5, rimC: '#5C86FF', env: 0.3,  ao: '#050a14', aoR: 32, tone: F, dof: 3.6, fog: 0.3, exp: 1.05, vig: 0.65, warm: -0.06, cone: 0, grid: 0, mist: 0.9 },
  mechanical_blueprint_grid: { top: '#4A78B0', bot: '#142A4A', key: 3.6, keyC: '#F4F8FF', ratio: 4.0, rim: 2.6, rimC: '#8FC8FF', env: 0.6,  ao: '#18202c', aoR: 22, tone: F, dof: 1.0, fog: 0.08, exp: 1.0, vig: 0.45, warm: -0.05, cone: 0, grid: 1 },
};
const FADE = 0.8;
let BASE = null;
/** a film with no atmosphere anywhere never calls this; scenes without one in a film that has some get the plain post settings back */
export const basePost = () => { if (BASE) setPost(BASE); };

const COL = ['top', 'bot', 'keyC', 'rimC', 'ao'], NUM = ['key', 'ratio', 'rim', 'env', 'aoR', 'dof', 'fog', 'exp', 'vig', 'warm', 'cone', 'grid', 'bloom', 'bloomThr', 'mist'];
const parse = (n) => { const P = ATMOS[n]; if (!P) throw new Error(`"atmosphere": "${n}"? Use ${Object.keys(ATMOS).join(', ')}`); return { box: 0, mist: 0, bloom: 0.35, bloomThr: 1.05, ...P, ...Object.fromEntries(COL.map((k) => [k, new THREE.Color(P[k])])) }; };
function mix(a, b, k) { const o = { tone: k < 0.5 ? a.tone : b.tone, box: k < 0.5 ? a.box : b.box }; for (const q of COL) o[q] = a[q].clone().lerp(b[q], k); for (const q of NUM) o[q] = a[q] + (b[q] - a[q]) * k; return o; }

/** keys = [{ t, name }] in time order; returns null when the scene names none. apply(t, look) once a frame, before render */
export function atmosphere(W, keys, scale = 1) {
  if (!keys.length) return null;
  BASE ||= { ...POST };
  const P = keys.map((k) => ({ t: k.t, p: parse(k.name) })), sc = W.scene, L = threePoint(W), env = sc.environment;
  const cv = document.createElement('canvas'); cv.width = 144; cv.height = 256; const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  if (sc.background?.mapping !== THREE.EquirectangularReflectionMapping) sc.background = tex;   // a photographed sky stays
  sc.fog = new THREE.FogExp2(0x000000, 0.01);   // attached once: only density and colour move, so nothing recompiles
  const cone = lightCone(); sc.add(cone.mesh);
  brushMetals(sc);
  const air = hazeAndMotes(); sc.add(air.group);
  let drawn = '';
  const backdrop = (p) => {
    const top = '#' + p.top.getHexString(), bot = '#' + p.bot.getHexString(), key = top + bot + p.grid.toFixed(2); if (key === drawn) return; drawn = key;
    const r = g.createRadialGradient(72, 112, 0, 72, 128, 150); r.addColorStop(0, top); r.addColorStop(0.62, bot); r.addColorStop(1, '#020203'); g.fillStyle = r; g.fillRect(0, 0, 144, 256);
    if (p.grid > 0.01) { g.strokeStyle = `rgba(150,205,255,${0.3 * p.grid})`; g.lineWidth = 1; g.beginPath(); for (let x = 8; x < 144; x += 16) { g.moveTo(x, 0); g.lineTo(x, 256); } for (let y = 8; y < 256; y += 16) { g.moveTo(0, y); g.lineTo(144, y); } g.stroke(); }
    tex.needsUpdate = true;
  };
  return {
    soft: () => cone.mesh.visible || air.group.visible,
    /** at = what the camera looks at, h = metres the frame is tall, dist = camera distance */
    apply(t, at, h, dist, look) {
      let p = P[0].p; for (const k of P.slice(1)) { const u = Math.min(1, Math.max(0, (t - k.t) / FADE)); if (u > 0) p = mix(p, k.p, u * u * (3 - 2 * u)); }
      L.key.color.copy(p.keyC); L.key.intensity = p.key * scale; L.fill.color.set('#DDE8FF'); L.fill.intensity = (p.key / p.ratio) * scale; L.rim.color.copy(p.rimC); L.rim.intensity = p.rim * scale; L.rim2.intensity = 0;
      sc.environment = p.box ? softbox : env; sc.environmentIntensity = p.env * scale; backdrop(p); sc.fog.color.copy(p.bot); sc.fog.density = p.fog / Math.max(0.1, dist);
      setPost({ tone: p.tone, aoColor: '#' + p.ao.getHexString(), aoRadius: p.aoR, dof: p.dof, exposure: p.exp, bloom: p.bloom, bloomThreshold: p.bloomThr });
      cone.set(at, h, p.cone, p.keyC); air.set(t, at, h, p.mist, p.cone, p.keyC, p.rimC); look.vignette = p.vig; look.warm = p.warm;
    },
  };
}

/** enclosed air: a few broad drifting haze sheets and small dust motes around what the camera looks at, both fading out where they meet a surface.
 *  Motes inside the lamp beam (cone > 0) catch the light. All a function of t */
function hazeAndMotes() {
  const h1 = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const group = new THREE.Group();
  const U = { ...softUniforms, uT: { value: 0 }, uK: { value: 0 }, uBeam: { value: 0 }, uAt: { value: new THREE.Vector3() }, uH: { value: 1 }, uC: { value: new THREE.Color() }, uR: { value: new THREE.Color() } };
  const make = (n, geo, mat) => {
    const seed = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) seed[i * 3 + k] = h1(i + 1, k + n);
    const o = new (geo ? THREE.InstancedMesh : THREE.Points)(geo || new THREE.BufferGeometry(), mat, n);
    if (geo) { const id = new THREE.Matrix4(); for (let i = 0; i < n; i++) o.setMatrixAt(i, id); o.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 3)); }
    else { o.geometry.setAttribute('position', new THREE.BufferAttribute(seed, 3)); }
    o.renderOrder = 9; o.frustumCulled = false; o.userData.noAO = true; o.raycast = () => {}; group.add(o);
  };
  const base = { transparent: true, depthWrite: false, uniforms: U };
  // haze: camera-facing sheets, mostly behind the subject
  make(5, new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...base,
    vertexShader: 'attribute vec3 aSeed; uniform float uT, uH; uniform vec3 uAt; varying vec2 vQ; varying float vZ; void main(){ vec4 mv = viewMatrix * vec4(uAt, 1.0); mv.xyz += uH * vec3((aSeed.x - 0.5) * 0.9 + 0.08 * sin(uT * 0.21 + aSeed.y * 6.28), (aSeed.y - 0.5) * 1.1 + 0.05 * sin(uT * 0.17 + aSeed.x * 6.28), (aSeed.z - 0.75) * 0.8); vQ = position.xy * 2.0; mv.xy += position.xy * uH * (0.55 + 0.45 * aSeed.z); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uR; uniform float uK, uH; varying vec2 vQ; varying float vZ; ${SOFT_GLSL}
      void main(){ float a = max(0.0, 1.0 - dot(vQ, vQ)); gl_FragColor = vec4(uR, 0.055 * uK * a * a * softFade(vZ, uH * 0.2)); }` }));
  make(140, null, new THREE.ShaderMaterial({ ...base, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uT, uH, uBeam; uniform vec3 uAt; uniform vec2 uRes; varying float vA, vZ; void main(){ vec3 q = fract(position + uT * vec3(0.006, 0.011, 0.004) + 0.012 * sin(uT * 0.6 + position.yzx * 6.28)); vec3 edge = smoothstep(vec3(0.0), vec3(0.12), q) * smoothstep(vec3(0.0), vec3(0.12), 1.0 - q); vec3 r = (q - 0.5) * vec3(0.9, 1.3, 0.9); vec3 axis = vec3(-0.33, 0.93, -0.14); float off = length(r - axis * dot(r, axis)); vA = edge.x * edge.y * edge.z * (1.0 + 14.0 * uBeam * exp(-off * off * 14.0)); vec4 mv = viewMatrix * vec4(uAt + r * uH, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uH * (0.004 + 0.006 * position.x * position.z) * projectionMatrix[1][1] * 0.5 * uRes.y / max(1e-4, -mv.z), 1.5, 24.0); }',
    fragmentShader: `uniform vec3 uC; uniform float uK, uH; varying float vA, vZ; ${SOFT_GLSL}
      void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float a = max(0.0, 1.0 - dot(q, q)); gl_FragColor = vec4(uC, min(1.0, 0.16 * uK * vA) * a * softFade(vZ, uH * 0.05)); }` }));
  return { group, set(t, at, h, k, beam, key, rim) { group.visible = k > 0.01; U.uT.value = t; U.uAt.value.copy(at); U.uH.value = h; U.uK.value = k; U.uBeam.value = beam / 0.16; U.uC.value.copy(key); U.uR.value.copy(rim); } };
}

/** every metal gets a brushed grain: scratches run along the object's y, sized to the object, gone where finer than a pixel */
function brushMetals(sc) {
  sc.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (!m.isMeshStandardMaterial || !(m.metalness > 0.8) || m.userData.brushed) continue;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const R = Math.max(1e-4, o.geometry.boundingSphere.radius), W = o.getWorldScale(new THREE.Vector3()).x * R;
      const U = { uBrush: { value: 1 / R }, uBrushH: { value: 0.0007 * Math.abs(W) } }, before = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.userData.brushed = true;
      m.customProgramCacheKey = () => key + '|brushed';
      m.onBeforeCompile = (sh, r) => {
        before.call(m, sh, r); Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBrush; varying vec3 vBrush;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrush = position * uBrush;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uBrushH; varying vec3 vBrush;
float brushHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float brushNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(brushHash(i), brushHash(i + vec3(1, 0, 0)), f.x), mix(brushHash(i + vec3(0, 1, 0)), brushHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(brushHash(i + vec3(0, 0, 1)), brushHash(i + vec3(1, 0, 1)), f.x), mix(brushHash(i + vec3(0, 1, 1)), brushHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
${RELIEF_GLSL}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 q = vBrush * vec3(60.0, 4.0, 60.0); float seen = 1.0 - smoothstep(0.4, 1.4, length(fwidth(q)));
    if (seen > 0.0) { float n = brushNoise(q) - 0.5; normal = reliefNormal(normal, -vViewPosition, n * seen * uBrushH);
      roughnessFactor = clamp(roughnessFactor * (1.0 + 0.5 * n * seen), 0.04, 1.0); } }`);
      };
      m.needsUpdate = true;
    }
  });
}

/** the beam of an operating lamp or the sun: additive, soft at its edges and where it meets anything */
function lightCone() {
  const geo = new THREE.CylinderGeometry(0.12, 0.62, 1, 48, 1, true);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...softUniforms, uC: { value: new THREE.Color() }, uK: { value: 0 }, uFade: { value: 0.2 } },
    vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vY = uv.y; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uC; uniform float uK, uFade; varying vec3 vN, vV; varying float vY; ${SOFT_GLSL}
      void main(){ float e = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0); float a = uK * e * e * smoothstep(0.0, 0.45, vY) * (1.0 - 0.5 * smoothstep(0.7, 1.0, vY)) * softFade(vV.z, uFade); gl_FragColor = vec4(uC * a, 1.0); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 9; mesh.frustumCulled = false; mesh.visible = false; mesh.userData.noAO = true; mesh.raycast = () => {};
  const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(-0.35, 1, -0.15).normalize();
  return { mesh, set(at, h, k, color) { mesh.visible = k > 0.005; mat.uniforms.uK.value = k; mat.uniforms.uC.value.copy(color); mat.uniforms.uFade.value = h * 0.15; mesh.quaternion.setFromUnitVectors(UP, dir); mesh.scale.set(h * 0.8, h * 1.8, h * 0.8); mesh.position.copy(at).addScaledVector(dir, h * 0.75); } };
}
