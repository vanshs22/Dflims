// Monochrome cyan radiograph: bone and soft tissue glow by their edges, metal is a solid white shadow-caster's opposite.
// As a thing: {"is": "xray", "at": [x, y, z], "metal": [[x, y, z, radius], ...], "plate": false}. As a material: "mat": "xray" | "xray-metal".
import * as THREE from 'three';

export function xrayMaterial(kind = 'bone') {
  if (kind === 'metal') return new THREE.MeshBasicMaterial({ color: new THREE.Color('#F2FEFF').multiplyScalar(2.2), fog: false });
  const [base, rim] = kind === 'tissue' ? [0.02, 0.22] : [0.16, 0.75];
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color('#5FE6FF') }, uBase: { value: base }, uRim: { value: rim } },
    vertexShader: 'varying vec3 n, v; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); v = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 uC; uniform float uBase, uRim; varying vec3 n, v; void main(){ float f = clamp(1.0 - abs(dot(normalize(n), normalize(v))), 0.0, 1.0); gl_FragColor = vec4(uC * (uBase + uRim * f * f), 1.0); }' });
}

/** every mesh of obj becomes X-ray (kind from "mat": "xray", "xray-metal", "xray-tissue") */
export function xrayAll(obj, mat) {
  const m = xrayMaterial(String(mat).split('-')[1]);
  obj.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = false; o.userData.noAO = true; } });
}

/** an adult's ribs, spine and pelvis from simple shapes; zero = the middle of the belly, about 0.75 m tall */
export function xrayTorso(c = {}) {
  const group = new THREE.Group(), bone = xrayMaterial('bone'), tissue = xrayMaterial('tissue'), metal = xrayMaterial('metal');
  const add = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.userData.noAO = true; group.add(m); return m; };
  const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 40, r, 10);
  const vert = new THREE.CylinderGeometry(0.022, 0.024, 0.026, 20), spur = new THREE.CapsuleGeometry(0.007, 0.06, 4, 10).rotateZ(Math.PI / 2);
  for (let i = 0; i < 18; i++) { const y = -0.16 + i * 0.033; add(vert, bone, 0, y, -0.05); add(spur, bone, 0, y, -0.06); }
  for (let i = 0; i < 9; i++) { const y = 0.4 - i * 0.031, w = 0.09 + 0.07 * Math.sin((Math.PI * (i + 1.5)) / 13);
    for (const s of [-1, 1]) add(tube([[s * 0.02, y, -0.06], [s * w * 0.8, y - 0.012, -0.06], [s * w, y - 0.045, 0], [s * w * 0.72, y - 0.075, 0.06], [s * 0.035, y - 0.07, 0.075]], 0.0062), bone); }
  add(new THREE.CapsuleGeometry(0.014, 0.19, 4, 12), bone, 0, 0.24, 0.075);
  for (const s of [-1, 1]) {
    add(tube([[s * 0.025, -0.17, -0.05], [s * 0.1, -0.11, -0.05], [s * 0.15, -0.14, 0], [s * 0.115, -0.21, 0.02], [s * 0.06, -0.26, 0.04], [s * 0.008, -0.27, 0.06]], 0.017), bone);
    add(new THREE.SphereGeometry(0.075, 32, 20), bone, s * 0.085, -0.16, -0.03, 0.85, 1, 0.22);
    add(new THREE.SphereGeometry(0.03, 24, 16), bone, s * 0.125, -0.25, 0.01); add(tube([[s * 0.125, -0.25, 0.01], [s * 0.15, -0.28, 0.01], [s * 0.135, -0.36, 0], [s * 0.12, -0.45, 0]], 0.018), bone);
  }
  add(new THREE.CylinderGeometry(0.19, 0.17, 0.76, 48, 1, true), tissue, 0, 0.05, 0, 1, 1, 0.6);
  const ball = new THREE.SphereGeometry(1, 32, 20);
  for (const [x, y, z, r] of c.metal || []) add(ball, metal, x, y, z).scale.setScalar(r || 0.012);
  if (c.plate !== false) add(new THREE.PlaneGeometry(0.52, 0.92), new THREE.MeshBasicMaterial({ color: '#04121C' }), 0, 0.02, -0.14);   // the film behind: an additive picture needs dark
  return { group, mats: [] };
}
