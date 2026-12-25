// Things that fly: air, droplets, bubbles, sparks, dust, blood. Every particle is a pure function of film time.
import * as THREE from 'three';
export const SPRAYS = {   // life s, speed m/s, spread 0..1, gravity, drag, size m, soft = cloud instead of a wet ball
  puff: { color: '#EAFBFF', n: 420, life: 0.75, speed: 0.5, spread: 0.2, gravity: 0, drag: 2.2, size: 0.014, grow: 2.6, soft: 1, alpha: 0.34 },
  droplets: { color: '#D8F6FF', n: 1800, life: 1.1, speed: 2.3, spread: 0.34, gravity: 1.1, drag: 1.9, size: 0.0065, grow: 0, soft: 0, alpha: 0.95 },
  bubbles: { color: '#BDF3FF', n: 160, life: 1.6, speed: 0.055, spread: 0.9, gravity: -0.01, drag: 1.2, size: 0.007, grow: 0.8, soft: 0, alpha: 0.8 },
  sparks: { color: '#FFD75A', n: 260, life: 0.5, speed: 0.9, spread: 0.7, gravity: 1.5, drag: 1.5, size: 0.005, grow: -0.5, soft: 1, alpha: 1 },
  dust: { color: '#CDBFA6', n: 420, life: 1.8, speed: 0.4, spread: 0.6, gravity: -0.03, drag: 1.8, size: 0.05, grow: 2, soft: 1, alpha: 0.22 },
  pollen: { color: '#FFE36B', n: 150, life: 5, speed: 0.22, spread: 1.6, gravity: 0.004, drag: 0.5, size: 0.007, grow: 0, soft: 1, alpha: 0.95 },
  jet: { color: '#FFFFFF', n: 1400, life: 0.3, speed: 0.5, spread: 0.2, gravity: 0, drag: 5, size: 0.0008, grow: 0.9, soft: 1, alpha: 0.42 },   // air under pressure
  fire: { color: '#FFD36A', color2: '#E2310C', n: 700, life: 0.85, speed: 0.6, spread: 0.22, gravity: -0.7, drag: 1.3, size: 0.13, grow: -0.6, soft: 1, alpha: 0.3, light: 1, area: [0.26, 0.26] },
  smoke: { color: '#5A5A5C', color2: '#9A9A9C', n: 420, life: 3.2, speed: 0.5, spread: 0.3, gravity: -0.1, drag: 0.7, size: 0.16, grow: 2.6, soft: 1, alpha: 0.13, area: [0.2, 0.2] },
  steam: { color: '#FFFFFF', n: 420, life: 1.8, speed: 0.6, spread: 0.2, gravity: -0.15, drag: 1.2, size: 0.05, grow: 4, soft: 1, alpha: 0.16 },
  splash: { color: '#CFEFFF', n: 1500, life: 0.9, speed: 2.6, spread: 0.55, gravity: 7, drag: 0.7, size: 0.016, grow: 0, soft: 1, alpha: 0.55, thin: 5 },
  rain: { color: '#D5E8F5', n: 1800, life: 0.7, speed: 7, spread: 0.02, gravity: 0, drag: 0.02, size: 0.05, grow: 0, soft: 1, alpha: 0.5, thin: 14, area: [5, 5] },
  snow: { color: '#FFFFFF', n: 1100, life: 6, speed: 0.55, spread: 0.15, gravity: 0, drag: 0.05, size: 0.022, grow: 0, soft: 1, alpha: 0.95, area: [5, 5] },
  blood: { color: '#B3101C', n: 380, life: 0.9, speed: 0.6, spread: 0.35, gravity: 1.6, drag: 1, size: 0.006, grow: 0, soft: 0, alpha: 1 },
};
// soft particles and light cones fade where they meet a surface: one small depth picture of the solid things, taken each frame that needs it
export const softUniforms = { uDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNearFar: { value: new THREE.Vector2(0.02, 200) }, uHasDepth: { value: 0 } };
export const SOFT_GLSL = 'uniform sampler2D uDepth; uniform vec2 uRes, uNearFar; uniform float uHasDepth; float softFade(float z, float w) { if (uHasDepth < 0.5) return 1.0; float d = texture2D(uDepth, gl_FragCoord.xy / uRes).x, n = uNearFar.x, f = uNearFar.y; return clamp((n * f / (f - d * (f - n)) - z) / max(w, 1e-4), 0.0, 1.0); }';
let rt = null;
/** call before the frame is rendered; the real materials draw it, so cut skin and moved vertices are as in the picture */
export function softDepth(renderer, scene, camera) {
  const s = renderer.getDrawingBufferSize(softUniforms.uRes.value), w = Math.max(1, s.x >> 2), h = Math.max(1, s.y >> 2);
  if (!rt) rt = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h) }); else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
  const off = []; scene.traverseVisible((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && [].concat(o.material).every((m) => m.transparent || !m.depthWrite)) off.push(o); }); off.forEach((o) => (o.visible = false));
  const was = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  softUniforms.uHasDepth.value = 0; softUniforms.uDepth.value = null;   // never read the picture being written
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(was);
  renderer.shadowMap.autoUpdate = sh; off.forEach((o) => (o.visible = true));
  softUniforms.uDepth.value = rt.depthTexture; softUniforms.uNearFar.value.set(camera.near, camera.far); softUniforms.uHasDepth.value = 1;
}
const h = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

export function spray(kind, o = {}) {
  const D = { ...SPRAYS[kind], ...Object.fromEntries(Object.entries(o).filter(([, v]) => v != null)) }, n = D.n, area = D.area || [0, 0], own = o.color ? null : D.color2, age01 = new Float32Array(n), pos = new Float32Array(n * 3), siz = new Float32Array(n), alp = new Float32Array(n), g = new THREE.BufferGeometry();
  for (const [k, a, s] of [['position', pos, 3], ['aSize', siz, 1], ['aAlpha', alp, 1], ['aAge', age01, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: D.light ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...softUniforms, uC2: { value: new THREE.Color(own || o.color || D.color) }, uThin: { value: D.thin || 1 }, uC: { value: new THREE.Color(D.color) }, uH: { value: 1920 }, uSoft: { value: D.soft } },
    vertexShader: 'attribute float aSize; attribute float aAlpha, aAge; uniform float uH; varying float vA, vU, vZ, vS; void main(){ vU = aAge; vS = aSize; vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = aAlpha; vZ = -mv.z; gl_Position = projectionMatrix * mv; gl_PointSize = aAlpha > 0.0 ? max(1.5, aSize * projectionMatrix[1][1] * 0.5 * uH / -mv.z) : 0.0; }',
    fragmentShader: `uniform vec3 uC, uC2; uniform float uSoft, uThin; varying float vA, vU, vZ, vS; ${SOFT_GLSL} void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; q.x *= uThin; float r = dot(q, q); if (r > 1.0 || vA <= 0.0) discard;
      if (uSoft > 0.5) { gl_FragColor = vec4(mix(uC, uC2, smoothstep(0.1, 0.7, vU)), vA * pow(max(0.0, 1.0 - r), 1.6) * softFade(vZ, vS)); return; }
      vec3 n = vec3(q.x, -q.y, sqrt(1.0 - r)); float d = 0.55 + 0.45 * max(0.0, dot(n, normalize(vec3(-0.5, 0.7, 0.6)))), s = pow(max(0.0, dot(n, normalize(vec3(-0.35, 0.5, 0.9)))), 40.0), rim = pow(1.0 - n.z, 2.0);
      gl_FragColor = vec4(uC * d + s + 0.25 * rim, vA * (0.62 + 0.38 * rim + s)); }` });
  const mesh = new THREE.Points(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.userData.noAO = true;
  mesh.onBeforeRender = (r) => { const t = r.getRenderTarget(); mat.uniforms.uH.value = t ? t.height : r.domElement.height; };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), p = new THREE.Vector3();
  return {
    mesh, D,
    /** from = world point, dir = unit vector, rate(t) = how open the tap was at that moment (0..1), k = colour */
    update(from, dir, rate, t, color, since = -1e9, always = false) {
      if (color) { mat.uniforms.uC.value.copy(color); if (!own) mat.uniforms.uC2.value.copy(color); } let any = false;
      a.set(0, 1, 0).cross(dir); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); b.crossVectors(dir, a);
      for (let i = 0; i < n; i++) {
        const life = D.life * (0.6 + 0.8 * h(i, 1)), off = h(i, 2) * life * 1.2, period = life * 1.2, birth = Math.floor((t - off) / period) * period + off, age = t - birth, on = age < life && birth >= (always ? since : Math.max(0, since)) ? rate(birth) : 0;
        if (on < h(i, 3) * 0.999 + 0.001) { alp[i] = 0; siz[i] = 0; continue; } any = true;
        const an = h(i, 4) * 6.283, sp = D.spread * Math.sqrt(h(i, 5)), v = D.speed * (0.45 + 0.75 * h(i, 6)) * (0.4 + 0.6 * on), s = v * (1 - Math.exp(-D.drag * age)) / D.drag, u = age / life;
        d.copy(dir).addScaledVector(a, Math.cos(an) * sp).addScaledVector(b, Math.sin(an) * sp).normalize(); p.copy(from).addScaledVector(d, s); p.x += (h(i, 8) - 0.5) * area[0]; p.z += (h(i, 9) - 0.5) * area[1]; age01[i] = u; p.y -= 0.5 * D.gravity * age * age;
        if (D.soft || kind === 'bubbles') { const w = 0.12 * s; p.x += w * Math.sin(age * 9 + i); p.y += w * Math.cos(age * 7 + i * 2.1); }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; siz[i] = D.size * (0.4 + 1.1 * h(i, 7) ** 2) * (1 + D.grow * u); alp[i] = D.alpha * Math.min(1, age / 0.05) * Math.min(1, (1 - u) * 3);
      }
      mesh.visible = any; for (const k of ['position', 'aSize', 'aAlpha', 'aAge']) g.attributes[k].needsUpdate = true;
    },
  };
}
