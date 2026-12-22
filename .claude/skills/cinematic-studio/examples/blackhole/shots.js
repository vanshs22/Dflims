// WHAT HAPPENS IF YOU FALL INTO A BLACK HOLE — one shot per storyboard row.
import * as THREE from 'three';
import { clamp, lerp, seg, eio, eo } from './core/lib.js';
import { L, Wd, T } from './core/timing.js';
import { camera } from './core/engine.js';
import { move } from './core/kit.js';
import { blackHole, astronaut, ship, arrow, debris } from './core/space.js';

export const PRELOAD = null;

export function buildShots(E) {
  const S = [], CUES = [];
  const BH = blackHole(E), scene = new THREE.Scene(); scene.background = BH.texture; scene.environment = E.envMap; scene.environmentIntensity = 0.12;
  const key = new THREE.DirectionalLight('#ffb066', 3.4); key.position.set(-1.5, -2.2, 1.6);      // the disk lights him from below
  const rim = new THREE.DirectionalLight('#8fb4ff', 3.0); rim.position.set(2.5, 2, -2);
  const fill = new THREE.DirectionalLight('#dfe8ff', 0.9); fill.position.set(1, 0.6, 3);
  scene.add(key, rim, fill);
  const man = astronaut(), friend = ship(), red = arrow('#ff3b2f'), blue = arrow('#3fa9ff'), bits = debris();
  scene.add(man.group, friend, red, blue, bits.mesh);
  const cam = camera(30);
  const LOOK = { ao: 0, aperture: 0, bloom: 0.55, bloomThreshold: 0.82, vignette: 0.42, grain: 0.02, warm: 0.02, exposure: 1.0 };

  const reset = () => { friend.visible = red.visible = blue.visible = false; bits.update(0, 0); man.group.visible = true; man.group.position.set(0, 0, 0); man.group.rotation.set(0, 0, 0); man.group.scale.setScalar(1); man.set(); };
  const shot = (id, at, note, transition, bg, draw) => S.push({ id, at, note, transition, draw(lt, d, t, blit) {
    reset(); const k = clamp(lt / d), o = draw(lt, k, t, d) || {};
    man.set(o); BH.update(typeof bg === 'function' ? bg(k, lt) : bg, t); E.render(scene, cam, { ...LOOK, ...o.look, t }); blit();
  } });
  const cue = (t, type, gain = 0.5, dur) => CUES.push({ t: +t.toFixed(3), type, gain, ...(dur ? { dur } : {}) });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.08);

  shot('S01', 0, 'astronaut tumbles toward the black hole', null, (k) => ({ dist: lerp(19, 14, eio(k)), up: -0.17, side: 0.05 }), (lt, k, t) => {
    man.pose(t, { flail: 0.25 }); man.group.position.set(-0.05, 0.62 - 0.35 * k, 0); man.group.rotation.set(0.25, -0.5 + 0.5 * k, 0.35 - 0.2 * k);
    move(cam, 'dolly', k, { from: [0, 0.2, 7.4], to: [0.2, 0.3, 6], target: [0, 0.2, 0] });
  });
  cue(0.1, 'rumble', 0.5, 2.5);

  shot('S02', cut(1), 'red arrow at the feet, small blue at the head', { type: 'zoomblur', dur: 0.3 }, { dist: 11, elev: 0.55, up: -0.3 }, (lt, k, t) => {
    man.pose(t, { straight: 0.8 }); man.group.rotation.y = 0.55;
    const a = eo(seg(lt, 0.1, 0.6)), b = eo(seg(lt, Wd('head', 1) - L(1) - 0.5, Wd('head', 1) - L(1)));
    red.visible = a > 0; red.position.set(0.55, 0.02, 0.2); red.scale.set(1.25, 1.1 * a, 1.25);
    blue.visible = b > 0; blue.position.set(0.55, 0.95, 0.2); blue.scale.set(0.8, 0.65 * b, 0.8);
    move(cam, 'track', k, { from: [1.3, 0.2, 6.8], to: [0.8, -0.1, 6.5], target: [0.15, -0.2, 0], targetTo: [0.15, -0.35, 0] });
    return { stretch: 0.06 * eio(k) };
  });
  cue(cut(1) + 0.1, 'whoosh', 0.6); cue(Wd('head', 1), 'tock', 0.6);

  shot('S03', cut(2), 'body stretches, he reaches up', { type: 'dissolve', dur: 0.25 }, (k) => ({ dist: 12, elev: 0.5, up: -0.34, azim: k * 0.2 }), (lt, k, t) => {
    man.pose(t, { flail: 0.7 * (1 - k * 0.6), straight: k * 0.5 }); man.group.rotation.y = -0.35;
    move(cam, 'dolly', k, { from: [0, 0.3, 4.8], to: [0, 0.2, 7.6], target: [0, 0.1, 0] });
    return { stretch: 0.55 * eio(k) };
  });
  cue(cut(2), 'slide', 0.6, 2);

  const noodle = Wd('spaghetti', 2) - 0.25;
  shot('S04', noodle, 'thin noodle falling into the disk', { type: 'whip', dur: 0.25 }, { dist: 13, elev: 0.75, up: -0.3 }, (lt, k, t) => {
    man.pose(t, { straight: 1 }); man.group.rotation.set(0, 0.6, 0.1); man.group.position.y = 0.3 - k * 0.5;
    move(cam, 'hold', k, { from: [0, 1.2, 11], target: [0, -0.2, 0] });
    return { stretch: 0.6 + 0.35 * eio(k) };
  });
  cue(noodle, 'slide', 0.5, 1.2);

  shot('S05', cut(3), 'gold visor close-up, shaking', { type: 'zoomblur', dur: 0.3 }, { dist: 9, elev: 0.1, up: 0.1, side: -0.25 }, (lt, k, t) => {
    man.pose(t, { flail: 0.4 }); man.group.rotation.set(0.05 * Math.sin(t * 23), -0.45 + 0.3 * k, -0.12 + 0.03 * Math.sin(t * 19));
    move(cam, 'dolly', k, { from: [0.1, 0.82, 2.5], to: [0.04, 0.78, 1.7], target: [0, 0.66, 0] });
  });

  shot('S06', cut(4), 'small black hole: torn apart outside the edge', { type: 'flip', dur: 0.35 }, (k) => ({ dist: 23, elev: 0.28, up: -0.27, azim: -0.25 * k }), (lt, k, t) => {
    const tear = eio(seg(lt, Wd('tears', 4) - L(4) - 0.2, Wd('tears', 4) - L(4) + 1.4));
    man.pose(t, { flail: 1 - tear, straight: tear }); man.group.position.y = 0.35 - tear * 0.5; man.group.rotation.y = 0.4;
    bits.update(t, tear);
    move(cam, 'orbit', k, { target: [0, -0.3, 0], radius: 7.5, height: 0.8, a0: 0.35, a1: -0.25 });
    return { stretch: tear * 1.1, fade: eio(clamp((tear - 0.45) * 1.8)) };
  });
  cue(Wd('tears', 4), 'crunch', 0.7, 0.9); cue(Wd('apart', 4), 'crunch', 0.5, 0.8);

  shot('S07', cut(5), 'giant black hole: tiny astronaut slips in whole', { type: 'zoomblur', dur: 0.4 }, (k) => ({ dist: lerp(8, 6.2, eio(k)), elev: 0.09, up: 0.02 }), (lt, k, t) => {
    man.pose(t, {}); man.group.scale.setScalar(lerp(0.55, 0.22, eio(k))); man.group.position.set(0.15 - 0.15 * k, lerp(-0.9, 0.05, eio(k)), 0); man.group.rotation.set(0.3, 0.3, 0.2 * (1 - k));
    move(cam, 'hold', k, { from: [0, 0, 7], target: [0, 0, 0] });
    return { look: { exposure: 0.72, bloom: 0.3 } };
  });
  cue(cut(5), 'rumble', 0.7, 2.5);

  const redAt = Wd('red', 6) - 0.6;
  shot('S08', cut(6), 'friend ship watches from far away', { type: 'whip', dur: 0.3 }, { dist: 17, elev: 0.2, up: -0.13, side: -0.12 }, (lt, k, t) => {
    friend.visible = true; friend.position.set(-0.75 + k * 0.15, 1.25, 0.4); friend.rotation.set(0.15, 0.55 - 0.25 * k, -0.12); friend.scale.setScalar(0.62);
    man.pose(t, {}); man.group.scale.setScalar(0.45); man.group.position.set(0.75, -0.35 - 0.35 * eo(k), 0); man.group.rotation.z = -0.3;
    move(cam, 'crane', k, { from: [0, 1.0, 8.2], to: [0, 0.5, 7.6], target: [0, 0.2, 0] });
  });

  shot('S09', redAt, 'he turns red and fades', { type: 'dissolve', dur: 0.3 }, { dist: 9.5, elev: 0.16, up: -0.3 }, (lt, k, t) => {
    man.pose(t * (1 - 0.8 * k), {}); man.group.rotation.set(0.1, 0.25, -0.2);
    move(cam, 'dolly', k, { from: [0, 0.4, 4.6], to: [0, 0.35, 3.8], target: [0, 0.2, 0] });
    return { red: eio(seg(lt, 0.2, 1.1)), fade: 0.45 * eio(seg(lt, 1.1, 2.0)) };
  });
  cue(redAt + 0.4, 'shimmer', 0.6, 1.4);

  shot('S10', cut(7), 'frozen red figure above the edge', null, { dist: 11, elev: 0.1, up: -0.02 }, (lt, k) => {
    man.pose(3.3, {}); man.group.scale.setScalar(0.42); man.group.position.set(0, 0.22, 0); man.group.rotation.set(0.1, 0.25, -0.2);
    move(cam, 'hold', k, { from: [0, 0, 7], target: [0, 0, 0] });
    return { red: 1, fade: 0.35 + 0.4 * k };
  });
  cue(cut(7), 'tock', 0.7);

  shot('S11', cut(8), 'inside: the sky shrinks to a circle overhead', { type: 'zoomblur', dur: 0.4 }, (k) => ({ dist: 3.4, elev: 0.5, up: -0.55, fov: 1.5, disk: 1 - 0.6 * k, close: eio(clamp(k * 1.2)) }), (lt, k, t) => {
    man.pose(t, { flail: 0.85 }); man.group.rotation.set(-0.35, 0.3, 0.1); man.group.position.y = -0.2 * k;
    move(cam, 'dolly', k, { from: [0.2, 1.4, 3], to: [0.4, 2.1, 5.2], target: [0, 0.3, 0] });
    return { stretch: 0.25 * eio(k), look: { vignette: 0.42 + 0.3 * k } };
  });
  cue(cut(8), 'rumble', 0.6, 3);

  return { shots: S, cues: CUES };
}
