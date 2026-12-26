// "cut" on a thing: a capped section. "glow" verb: a fresnel inner light on the part that is working.
// Upgraded: solid-looking caps with MeshStandardMaterial (roughness + slight metalness) so cut faces read as thick 3D material instead of flat paper. Full stencil-buffered two-pass caps still require stencilBuffer on the EffectComposer render target in the engine.
import * as THREE from 'three';

const meshes = (obj) => { const o = []; obj.traverse((m) => { if (m.isMesh && !m.userData.extra) o.push(m); }); return o; };

/** cut = { axis: "x"|"y"|"z", at: metres from the thing's own zero, color: section colour, roughness: 0.6 }. Keeps the side below "at"; "part": only these parts are cut, what moves inside them stays whole. Returns update(), call it after the thing has moved */
export function cutaway(obj, cut, only = [obj]) {
  const axis = { x: [-1, 0, 0], y: [0, -1, 0], z: [0, 0, -1] }[cut.axis || 'z']; if (!axis) throw new Error(`"cut": "axis" is x, y or z`);
  const local = new THREE.Plane(new THREE.Vector3(...axis), cut.at || 0), plane = local.clone();
  // solid-looking cap: BackSide MeshStandard with roughness so light falls on the cut face; still needs closed meshes. True stencil caps are the next engine upgrade.
  const cap = new THREE.MeshStandardMaterial({
    color: cut.color || '#C9545E',
    side: THREE.BackSide,
    clippingPlanes: [plane],
    roughness: cut.roughness ?? 0.55,
    metalness: cut.metalness ?? 0.15,
    envMapIntensity: 0.4
  });
  for (const m of only.flatMap(meshes)) {
    for (const q of [].concat(m.material)) { q.clippingPlanes = [plane]; q.clipShadows = true; q.side = THREE.FrontSide; }
    const c = new THREE.Mesh(m.geometry, cap); c.userData.extra = true; c.raycast = () => {}; m.add(c);
  }
  return () => { obj.updateWorldMatrix(true, false); plane.copy(local).applyMatrix4(obj.matrixWorld); };
}

/** returns set(r, g, b, amount) for a fresnel shell over every mesh of obj; amount 0 hides it */
export function glower(obj) {
  const mat = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec3 n, v; void main(){ n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); v = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 n, v; void main(){ float f = pow(max(0.0, 1.0 - abs(dot(normalize(n), normalize(v)))), 2.0); gl_FragColor = vec4(c * k * (0.25 + 1.5 * f), 1.0); }' });
  const shells = meshes(obj).map((m) => { const s = new THREE.Mesh(m.geometry, mat); s.userData = { extra: true, noAO: true }; s.raycast = () => {}; s.visible = false; m.add(s); return s; });
  return (r, g, b, k) => { mat.uniforms.c.value.setRGB(r, g, b); mat.uniforms.k.value = k; shells.forEach((s) => (s.visible = k > 0.01)); };
}
