// The engine's post chain on pmndrs/postprocessing: render → N8AO → one pass of depth of field, bloom, tone curve, grade, SMAA.
// Same face as the old makeEngine: E.render(scene, camera, look). A scene or atmosphere module tunes it with setPost({...}).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer, RenderPass, EffectPass, Effect, DepthOfFieldEffect, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, SMAAPreset } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

/** exposure multiplies the look's; tone: 'AGX' | 'ACES_FILMIC'; aoRadius in screen pixels; bloom 0 removes it; dof 0 = all sharp */
export const POST = { exposure: 1, tone: 'AGX', aoColor: '#3b0e16', aoRadius: 28, aoIntensity: 3.2, bloom: 0.35, bloomThreshold: 1.05, dof: 2.6 };
export const setPost = (s) => Object.assign(POST, s);

// a dark studio with three softboxes, so brass and steel get long clean highlights. Only atmosphere "workshop_lamp" uses it
export let softbox = null;
function softboxes() {
  const sc = new THREE.Scene(), box = (size, k, at, side) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(...k), side })); m.position.set(...at); sc.add(m); };
  box([10, 10, 10], [0.16, 0.14, 0.12], [0, 0, 0], THREE.BackSide);
  box([6, 0.1, 1.6], [7, 6.6, 6], [0, 4.8, 1]); box([0.1, 6, 1.1], [5, 4.4, 3.6], [-4.8, 0.5, 2]); box([0.1, 6, 0.7], [2.6, 3.2, 4.2], [4.8, 0.5, -1]);
  return sc;
}

// vignette, warmth, contrast, saturation and grain, as the old grade pass did them (on the display colour)
class GradeEffect extends Effect {
  constructor() {
    super('Grade', `uniform float uVig, uGrain, uTime, uWarm;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = inputColor.rgb; vec2 d = uv - 0.5; d.x *= 0.5625;
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.12); c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.06);
        c *= 1.0 - uVig * smoothstep(0.25, 0.75, length(d) * 1.4);
        c += fract(sin(dot(uv * 1000.0, vec2(12.9898, 78.233)) + uTime * 7.13) * 43758.5453) * uGrain - uGrain * 0.5;
        c.r += uWarm * 0.5; c.b -= uWarm * 0.5; outputColor = vec4(c, inputColor.a); }`,
      { uniforms: new Map(['uVig', 'uGrain', 'uTime', 'uWarm'].map((k) => [k, new THREE.Uniform(0)])) });
    this.inputColorSpace = THREE.SRGBColorSpace;
  }
}

export function makeEngine(canvas, { w = 1080, h = 1920, shadowSize = 2048 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setSize(w, h, false); renderer.setPixelRatio(1); renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer), envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; softbox = pmrem.fromScene(softboxes(), 0.04).texture;
  renderer.userData = { shadowSize };
  const scene0 = new THREE.Scene(), cam0 = new THREE.PerspectiveCamera();
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
  composer.setSize(w, h, false);
  composer.addPass(new RenderPass(scene0, cam0));
  const ao = new N8AOPostPass(scene0, cam0, w, h);
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  if (/SwiftShader|llvmpipe/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '')) ao.setQualityMode('Performance');   // no GPU
  Object.assign(ao.configuration, { halfRes: true, screenSpaceRadius: true, distanceFalloff: 0.2, gammaCorrection: false });
  composer.addPass(ao);
  const dof = new DepthOfFieldEffect(cam0, { focusRange: 1.6, bokehScale: POST.dof, resolutionScale: 0.5 });
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.05, intensity: POST.bloom });
  const tone = new ToneMappingEffect({ mode: ToneMappingMode[POST.tone] }), grade = new GradeEffect(), smaa = new SMAAEffect({ preset: SMAAPreset.HIGH });
  let pass = null, lit = null, camera0 = cam0;
  const build = (on) => {   // bloom at 0 is left out of the shader altogether
    if (pass) composer.removePass(pass);
    pass = new EffectPass(camera0, ...[dof, on && bloom, tone, grade, smaa].filter(Boolean)); composer.addPass(pass); lit = on;
  };
  const dispose = () => { composer.dispose(); renderer.dispose(); };
  addEventListener('pagehide', dispose, { once: true });
  return {
    renderer, envMap, composer, dispose,
    /** look = { bloom (0 = off), focus (m, distance to the shot's hero), aperture (0 = all sharp), exposure, ao (0 = off), vignette, grain, warm, t } */
    render(scene, camera, look = {}) {
      const on = POST.bloom > 0 && look.bloom !== 0;
      if (!pass || on !== lit) build(on);
      if (camera !== camera0) { camera0 = camera; composer.setMainCamera(camera); }
      composer.setMainScene(scene); ao.scene = scene; ao.camera = camera;
      const k = (look.ao ?? 0.85) / 0.85; ao.enabled = k > 0;
      const c = ao.configuration; c.aoRadius = POST.aoRadius; c.intensity = POST.aoIntensity * k; c.color.set(POST.aoColor);
      dof.cocMaterial.focusDistance = look.focus ?? 3; dof.bokehScale = (look.aperture ?? 0.0015) > 0 ? POST.dof : 0;
      bloom.intensity = POST.bloom; bloom.luminanceMaterial.threshold = POST.bloomThreshold; tone.mode = ToneMappingMode[POST.tone]; renderer.toneMappingExposure = (look.exposure ?? 1) * POST.exposure;
      const u = grade.uniforms; u.get('uVig').value = look.vignette ?? 0.35; u.get('uGrain').value = look.grain ?? 0.02; u.get('uWarm').value = look.warm ?? 0.03; u.get('uTime').value = look.t ?? 0;
      composer.render();
    },
  };
}
