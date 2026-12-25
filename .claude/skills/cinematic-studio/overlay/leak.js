// "leak": what seeps out of a hole: thin see-through amber-green wisps that curl away and soft clouds that thin out as they spread. "fill" 0..1 starts it. Its origin is the hole ("stick": "<gut>.hole").
import * as THREE from 'three';

const h = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const NOISE = `float r2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(r2(i), r2(i + vec2(1, 0)), f.x), mix(r2(i + vec2(0, 1)), r2(i + vec2(1, 1)), f.x), f.y); }
float smoke(vec2 p) { return 0.55 * n2(p) + 0.3 * n2(p * 2.1 + 3.0) + 0.15 * n2(p * 4.3 + 7.0); }`;

export function leak(c = {}) {
  const group = new THREE.Group(), color = new THREE.Color(c.color || '#6F7414'), quad = new THREE.PlaneGeometry(2, 2);
  const soft = (vertexShader, fragmentShader, more) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: color }, k: { value: 0 }, t: { value: 0 }, id: { value: 0 }, ...more }, vertexShader, fragmentShader: `uniform vec3 c; uniform float k, t, id; varying vec2 q; ${NOISE} ${fragmentShader}` });
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.raycast = () => {}; m.userData = { extra: true, noAO: true }; group.add(m); return m; };
  // a cloud always faces the lens and stands half its size in front of its centre, so it never cuts the wall along a hard line
  const clouds = Array.from({ length: 12 }, (_, i) => add(quad, soft('uniform float size; varying vec2 q; void main() { q = position.xy; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * size; p.z += 0.5 * size; gl_Position = projectionMatrix * p; }',
    'void main() { float d = length(q), s = smoke(q * 1.7 + vec2(id * 9.1, id * 4.7 - t * 0.35)); float a = k * smoothstep(1.0, 0.15, d + 0.7 * (s - 0.5)) * (0.35 + 0.9 * s); gl_FragColor = vec4(c * (0.45 + 0.75 * s), a); }', { size: { value: 0.01 } })));
  // a wisp is a thin tube that is clearest at its edges and breaks up toward its end
  const wisps = Array.from({ length: 7 }, (_, i) => { const a = (h(i, 1) - 0.5) * 2.4, L = 0.06 + 0.05 * h(i, 2), P = Array.from({ length: 6 }, (_, j) => { const u = j / 5; return new THREE.Vector3(Math.sin(a) * L * u + 0.012 * Math.sin(u * 5 + i * 2) * u + (h(i, 3) - 0.5) * 0.02, -Math.cos(a) * L * u * (0.4 + 0.6 * u) + (h(i, 5) - 0.5) * 0.01, 0.004 + 0.04 * Math.sqrt(u)); });
    return add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 48, 0.0012 + 0.0012 * h(i, 4), 10), soft('uniform float t, id; varying vec2 q; varying vec3 n, v; void main() { q = uv; vec3 p = position + normal * 0.004 * uv.x; p.x += 0.006 * uv.x * sin(t * 1.3 + uv.x * 6.0 + id * 2.0); n = normalize(normalMatrix * normal); vec4 e = modelViewMatrix * vec4(p, 1.0); v = -e.xyz; gl_Position = projectionMatrix * e; }',
      'varying vec3 n, v; void main() { float f = abs(dot(normalize(n), normalize(v))), s = smoke(vec2(q.x * 7.0 - t * 0.9, id * 5.0)); float a = k * smoothstep(0.0, 0.7, f) * (1.0 - smoothstep(0.35, 1.0, q.x)) * smoothstep(q.x - 0.15, q.x + 0.05, k * 5.5) * (0.3 + s); gl_FragColor = vec4(c * (0.6 + 0.6 * s), a); }')); });
  return {
    group, mats: [],
    update(fill, t = 0) {
      group.visible = fill > 0.01;
      wisps.forEach((m, i) => { const U = m.material.uniforms; U.id.value = i; U.t.value = t; U.k.value = 0.2 * Math.min(1, fill); });
      clouds.forEach((m, i) => { const U = m.material.uniforms, u = (t * 0.22 + i / clouds.length + 0.05 * h(i, 6)) % 1, a = (h(i, 7) - 0.5) * 2.8, far = 0.012 + 0.085 * u * (0.5 + 0.5 * fill);
        m.position.set(Math.sin(a) * far, -Math.cos(a) * far * 0.8, 0.006 + 0.035 * u);
        U.id.value = i; U.t.value = t; U.size.value = 0.014 + 0.04 * u; U.k.value = 0.5 * Math.min(1, fill) * Math.min(1, u * 6) * (1 - u) ** 1.2; });
    },
  };
}
