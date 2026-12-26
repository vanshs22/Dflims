// "light": "<preset>" on a scene: backdrop, floor and a three-point rig whose tight shadow box follows what the camera looks at.
import * as THREE from 'three';
import { SHADOW } from './engine.js';
import { sunroom } from './worlds.js';

//                 backdrop top, bottom      floor      env   key  fill  cyan rim, amber rim
export const PRESETS = {
  clinical_blue_grid:      { top: '#8FB0D4', bot: '#557AA6', floor: '#5F84AD', grid: '#2F6FD0', env: 0.75, key: 2.6, fill: 0.9, cyan: 1.6, amber: 0.7 },
  bright_studio_cyclorama: { top: '#8F97A3', bot: '#5F6875', floor: '#6C7581', env: 0.7, key: 2.8, fill: 0.8, cyan: 1.4, amber: 1.0 },
  daylight_diorama:        { top: '#9CCBF0', bot: '#D9D2BC', floor: '#A8A184', env: 0.65, key: 3.6, fill: 0.6, cyan: 0.6, amber: 1.2 },
  dramatic_space:          { top: '#0B1224', bot: '#04060C', floor: null, env: 0.2, key: 3.6, fill: 0.15, cyan: 3.0, amber: 2.4 },
};

/** the plain studio with a near-black colour is turned bright, unless the film asked for a preset or dimmed it itself */
export function presetFor(S) {
  if (S.light) return S.light;
  const w = S.world || {}, is = w.is || 'studio';
  // someone in an empty studio or an unphotographed place stands in a sunlit room instead of a grey void ("light": any preset opts out)
  if ((is === 'studio' || (is === 'place' && !w.sky)) && w.light == null && Object.values(S.cast || {}).some((c) => c.is === 'person')) return 'sunlit_room'; if ((w.is || 'studio') !== 'studio' || !w.color || w.light != null) return null;
  const c = new THREE.Color(w.color).convertLinearToSRGB(); return 0.21 * c.r + 0.72 * c.g + 0.07 * c.b < 0.2 ? 'bright_studio_cyclorama' : null;
}

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

/** changes a world { scene, key } in place; adds aimKey(point, frameHeight) */
export function relight(W, name) {
  if (!name) return W;
  if (name === 'sunlit_room') {   // the shadow floor stays; an atmosphere keeps an equirectangular backdrop
    W.scene.background = sunroom(); W.scene.backgroundBlurriness = 0; W.scene.backgroundRotation.y = 0; W.scene.fog = null; W.ao ||= 0.5;
    const R = threePoint(W); R.key.intensity = 3; R.fill.intensity = 1; R.rim.intensity = 1; R.rim2.intensity = 1.6; return W;
  }
  const P = PRESETS[name]; if (!P) throw new Error(`"light": "${name}"? Use ${Object.keys(PRESETS).join(', ')}`);
  const sc = W.scene, old = []; sc.traverse((o) => { if (o.isMesh && o.material.isShadowMaterial) old.push(o); }); old.forEach((o) => o.removeFromParent());
  sc.fog = null; sc.environmentIntensity = P.env;
  sc.background = canvas(16, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, P.top); gr.addColorStop(1, P.bot); g.fillStyle = gr; g.fillRect(0, 0, 16, 256); });
  if (P.floor) {
    const map = canvas(256, 256, (g) => { g.fillStyle = P.floor; g.fillRect(0, 0, 256, 256); if (P.grid) { g.strokeStyle = P.grid; g.lineWidth = 5; g.strokeRect(0, 0, 256, 256); } });
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(80, 80);   // one square = 0.5 m
    const f = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map, roughness: 0.9 })); f.rotation.x = -Math.PI / 2; f.position.y = -0.002; f.receiveShadow = true; f.userData.noAO = true; sc.add(f);
  }
  const R = threePoint(W); R.key.intensity = P.key; R.fill.intensity = P.fill; R.rim.intensity = P.cyan; R.rim2.intensity = P.amber;
  return W;
}

/** swaps a world's sun-like lights for key, fill and two rims, with a shadow box that follows the subject: returns them */
export function threePoint(W) {
  const sc = W.scene, old = []; sc.traverse((o) => { if (o.isDirectionalLight || o.isHemisphereLight) old.push(o); }); old.forEach((o) => o.removeFromParent());
  const light = (color, x, y, z) => { const l = new THREE.DirectionalLight(color, 1); l.position.set(x, y, z); sc.add(l); return l; };
  const key = light('#FFF3E4', -2.4, 2.9, 1.9); key.castShadow = true; key.shadow.mapSize.set(SHADOW, SHADOW); key.shadow.radius = 3; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.01; sc.add(key.target);
  const fill = light('#E6F0FF', 2.6, 1.2, 2.4), rim = light('#4FE0FF', 2.4, 2.2, -2.2), rim2 = light('#FFB45A', -2.6, 1.4, -2);
  W.key = key;
  W.aimKey = (at, h) => { const r = Math.min(4, Math.max(0.15, h * 0.65)); key.target.position.copy(at); key.position.set(at.x - 2.4, at.y + 2.9, at.z + 1.9); Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: 12 }); key.shadow.camera.updateProjectionMatrix(); key.target.updateMatrixWorld(); };
  return { key, fill, rim, rim2 };
}
