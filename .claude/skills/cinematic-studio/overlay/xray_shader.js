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

/** an adult's ribs, spine and pelvis seen AP; zero = the middle of the belly, about 0.75 m tall. userData.probe() measures the magnets against the belly */
export function xrayTorso(c = {}) {
  const group = new THREE.Group(), bone = xrayMaterial('bone'), tissue = xrayMaterial('tissue'), metal = xrayMaterial('metal');
  const add = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.userData.noAO = true; group.add(m); return m; };
  const tube = (pts, r, n = 48) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 10);
  const ball = new THREE.SphereGeometry(1, 32, 20), W = 0.38;
  // spine: waisted bodies with disc gaps, the two pedicle ovals, a spinous teardrop and transverse processes
  const body = new THREE.LatheGeometry([[0, -0.5], [0.95, -0.5], [1, -0.42], [0.82, 0], [1, 0.42], [0.95, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 24), pedicle = new THREE.TorusGeometry(1, 0.22, 8, 20);
  for (let i = 0; i < 19; i++) {
    const y = -0.165 + i * 0.031, w = 0.026 - i * 0.00065, low = Math.max(0, 1 - i / 7);
    add(body, bone, 0, y, -0.05, w, 0.025, w * 0.7);
    add(ball, bone, 0, y - 0.006, -0.08, 0.0045, 0.011, 0.008);
    for (const s of [-1, 1]) { add(pedicle, bone, s * w * 0.6, y + 0.003, -0.066, 0.0045, 0.007, 0.0045); add(tube([[s * w * 0.8, y, -0.06], [s * (w + 0.012 + 0.016 * low), y + 0.002, -0.066]], 0.0032, 6), bone); }
  }
  // ribs: back part falls from the spine, side turns forward, cartilage climbs to the sternum; the lowest float short
  for (let i = 0; i < 11; i++) {
    const y = 0.425 - i * 0.027, w = 0.075 + 0.085 * Math.sin((Math.PI * Math.min(i + 1.2, 9)) / 13), drop = 0.03 + 0.004 * i;
    for (const s of [-1, 1]) {
      const pts = [[s * 0.022, y, -0.06], [s * w * 0.62, y + 0.006, -0.085], [s * w * 0.96, y - drop * 0.4, -0.04], [s * w, y - drop, 0.01]];
      if (i < 10) pts.push([s * w * 0.8, y - drop * 1.45, 0.06]);
      add(tube(pts, 0.0046), bone);
      if (i < 9) add(tube([pts[pts.length - 1], [s * w * 0.45, y - drop * 1.4, 0.078], [s * 0.012, Math.max(y - drop * 0.95, 0.2), 0.08]], 0.0034, 24), tissue);
    }
  }
  add(new THREE.CapsuleGeometry(0.013, 0.17, 4, 12), tissue, 0, 0.29, 0.082);
  // pelvis: flared iliac wings with a bright crest, sacrum, pubic and ischial rings round their holes, hips
  const plate = (s, draw, z) => { const o = new THREE.Shape(); draw(o, (x, y) => [s * x, y]); add(new THREE.ExtrudeGeometry(o, { depth: 0.008, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 24 }), tissue, 0, 0, z); };
  for (const s of [-1, 1]) {
    plate(s, (o, m) => { o.moveTo(...m(0.035, -0.135)); o.bezierCurveTo(...m(0.06, -0.085), ...m(0.14, -0.075), ...m(0.165, -0.135)); o.bezierCurveTo(...m(0.172, -0.175), ...m(0.13, -0.195), ...m(0.115, -0.235)); o.bezierCurveTo(...m(0.095, -0.245), ...m(0.07, -0.235), ...m(0.062, -0.215)); o.bezierCurveTo(...m(0.055, -0.19), ...m(0.035, -0.18), ...m(0.035, -0.135)); }, -0.045);
    add(tube([[s * 0.036, -0.128, -0.04], [s * 0.08, -0.092, -0.035], [s * 0.135, -0.093, -0.025], [s * 0.165, -0.135, -0.01], [s * 0.15, -0.178, 0], [s * 0.12, -0.215, 0.01]], 0.0075), bone);
    add(tube([[s * 0.036, -0.135, -0.04], [s * 0.052, -0.19, -0.02], [s * 0.085, -0.225, 0], [s * 0.098, -0.245, 0.02]], 0.006), bone);   // pelvic brim
    add(tube([[s * 0.098, -0.245, 0.02], [s * 0.055, -0.262, 0.045], [s * 0.01, -0.275, 0.06], [s * 0.014, -0.3, 0.055], [s * 0.052, -0.33, 0.03], [s * 0.085, -0.315, 0.01], [s * 0.098, -0.268, 0.015]], 0.0085), bone);
    add(new THREE.SphereGeometry(0.029, 24, 16), bone, s * 0.122, -0.248, 0.015);
    add(tube([[s * 0.122, -0.248, 0.015], [s * 0.158, -0.282, 0.01], [s * 0.158, -0.32, 0.005], [s * 0.14, -0.38, 0], [s * 0.128, -0.45, 0]], 0.018), bone);
    add(ball, bone, s * 0.17, -0.27, 0.005, 0.017, 0.022, 0.016);
  }
  const sac = new THREE.Shape(); sac.moveTo(-0.045, -0.165); sac.quadraticCurveTo(0, -0.145, 0.045, -0.165); sac.quadraticCurveTo(0.025, -0.215, 0, -0.248); sac.quadraticCurveTo(-0.025, -0.215, -0.045, -0.165);
  add(new THREE.ExtrudeGeometry(sac, { depth: 0.008, bevelSize: 0.004, bevelThickness: 0.004 }), bone, 0, 0, -0.06);
  add(new THREE.CylinderGeometry(W / 2, W * 0.45, 0.76, 48, 1, true), tissue, 0, 0.05, 0, 1, 1, 0.6);
  let widest = 0;
  for (const [x, y, z, r] of c.metal || []) { const q = Math.min(r || 0.01, 0.03 * W); widest = Math.max(widest, 2 * q); add(ball, metal, x, y, z).scale.setScalar(q); }   // a swallowed bead is small: never over 6% of the belly
  group.userData.probe = () => ({ magnet_frac_of_abdomen: +(widest / W).toFixed(4) });
  if (c.plate !== false) add(new THREE.PlaneGeometry(0.52, 0.92), new THREE.MeshBasicMaterial({ color: '#04121C' }), 0, 0.02, -0.14);   // the film behind: an additive picture needs dark
  return { group, mats: [] };
}
