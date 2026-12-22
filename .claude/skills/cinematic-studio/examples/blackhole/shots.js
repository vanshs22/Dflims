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
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.06);
  const word = (w, i, pre = 0.1) => Wd(w, i) - pre;

  shot('S01', 0, 'astronaut tumbles toward the black hole', null, (k) => ({ dist: lerp(20, 12.5, eio(k)), up: -0.17, side: 0.05 }), (lt, k, t) => {
    man.pose(t, { flail: 0.35 }); man.group.position.set(-0.05, 0.62 - 0.4 * k, 0); man.group.rotation.set(0.3, -0.7 + 0.8 * k, 0.5 - 0.35 * k);
    move(cam, 'dolly', k, { from: [0, 0.2, 7.6], to: [0.2, 0.3, 5.4], target: [0, 0.2, 0] });
  });
  cue(0.05, 'rumble', 0.6, 2);

  shot('S02', cut(1), 'small black hole seen over him', { type: 'zoomblur', dur: 0.25 }, (k) => ({ dist: 27 - 3 * k, elev: 0.32, up: -0.05, side: -0.18 }), (lt, k, t) => {
    man.pose(t, {}); man.group.position.set(0.55, -0.2, 0); man.group.rotation.set(0.15, 2.5 + 0.5 * k, -0.15);
    move(cam, 'crane', k, { from: [0, -0.5, 6.2], to: [0, 0.5, 6], target: [0.1, 0.2, 0] });
  });
  cue(cut(1), 'whoosh', 0.6);

  shot('S03', word('gravity', 1), 'red arrow at the feet, small blue at the head', { type: 'whip', dur: 0.22 }, { dist: 12, elev: 0.55, up: -0.3 }, (lt, k, t) => {
    man.pose(t, { straight: 0.85 }); man.group.rotation.y = 0.3;
    const a = eo(seg(lt, 0.05, 0.5)), b = eo(seg(lt, 0.6, 1.1));
    red.visible = a > 0; red.position.set(0.56, -0.02, 0.25); red.scale.set(1.35, 1.15 * a, 1.35);
    blue.visible = b > 0; blue.position.set(0.55, 0.95, 0.2); blue.scale.set(0.75, 0.6 * b, 0.75);
    move(cam, 'track', k, { from: [1.1, 0.1, 5.9], to: [0.5, -0.2, 5.4], target: [0.15, -0.1, 0], targetTo: [0.15, -0.35, 0] });
    return { stretch: 0.08 * eio(k) };
  });
  cue(word('feet', 1), 'tock', 0.7);

  shot('S04', cut(2), 'body stretches, arms reach up', { type: 'dissolve', dur: 0.2 }, (k) => ({ dist: 12, elev: 0.55, up: -0.34, azim: k * 0.25 }), (lt, k, t) => {
    const e = eio(k); man.pose(t, { flail: 0.9 * (1 - e), straight: e * 0.7 });
    man.group.rotation.set(0, -0.25, 0.06 * Math.sin(t * 17) * e);
    move(cam, 'dolly', k, { from: [0, 0.2, 5], to: [0, 0.1, 7.2], target: [0, 0.05, 0] });
    return { stretch: 1.0 * e };
  });
  cue(cut(2), 'slide', 0.7, 1.6);

  const rip = word('until', 2);
  shot('S05', rip, 'body breaks into spiralling strands', { type: 'flip', dur: 0.25 }, (k) => ({ dist: 14, elev: 0.5, up: -0.28, azim: 0.25 - 0.4 * k }), (lt, k, t) => {
    const tear = eio(seg(lt, 0.05, 1.0));
    man.pose(t, { flail: 1 - tear, straight: tear }); man.group.position.y = 0.3 - tear * 0.4; man.group.rotation.y = 0.25;
    bits.update(t, tear);
    move(cam, 'orbit', k, { target: [0, -0.2, 0], radius: 6.8, height: 0.7, a0: 0.45, a1: -0.3 });
    return { stretch: 1.0 + tear * 0.5, fade: eio(clamp((tear - 0.35) * 1.6)) };
  });
  cue(word('rip', 2, 0.05), 'crunch', 0.85, 0.9);

  shot('S06', cut(3), 'giant black hole, tiny astronaut', { type: 'zoomblur', dur: 0.35 }, (k) => ({ dist: lerp(9.5, 6.8, eio(k)), elev: 0.22, up: -0.08 }), (lt, k, t) => {
    man.pose(t, { flail: 0.2 }); man.group.scale.setScalar(lerp(0.75, 0.36, eio(k))); man.group.position.set(0.3 - 0.3 * k, lerp(-0.55, 0.25, eio(k)), 0); man.group.rotation.set(0.35, 0.5, 0.35 * (1 - k));
    move(cam, 'hold', k, { from: [0, 0, 7], target: [0, 0, 0] });
    return { look: { exposure: 0.75, bloom: 0.3 } };
  });
  cue(cut(3), 'rumble', 0.8, 2.5);

  shot('S07', word('slip', 3), 'visor as the universe closes to a circle', { type: 'dissolve', dur: 0.25 }, (k) => ({ dist: 3.4, elev: 0.5, up: -0.5, fov: 1.5, disk: 1 - 0.5 * k, close: eio(clamp(k * 1.15)) }), (lt, k, t) => {
    man.pose(t, {}); man.group.rotation.set(-0.12, -0.3 + 0.4 * k, 0.1);
    move(cam, 'dolly', k, { from: [0.3, 0.75, 3.4], to: [0.05, 0.75, 1.9], target: [0, 0.5, 0] });
    return { look: { vignette: 0.42 + 0.3 * k } };
  });

  shot('S08', cut(4), 'friend ship watches from far away', { type: 'whip', dur: 0.25 }, { dist: 17, elev: 0.24, up: -0.14, side: 0.1 }, (lt, k, t) => {
    friend.visible = true; friend.position.set(-0.45 + k * 0.12, 1.0, 0.6); friend.rotation.set(0.15, 0.7 - 0.3 * k, -0.15); friend.scale.setScalar(0.58);
    man.pose(t * (1 - 0.6 * k), {}); man.group.scale.setScalar(0.55); man.group.position.set(0.5, -0.2 - 0.2 * eo(k), 0); man.group.rotation.z = -0.3;
    move(cam, 'crane', k, { from: [0, 1.1, 7.6], to: [0, 0.5, 6.8], target: [0, 0.25, 0] });
  });
  cue(cut(4), 'whoosh', 0.55);

  const redAt = word('turn', 4, 0.2);
  shot('S09', redAt, 'he turns red and fades', { type: 'dissolve', dur: 0.25 }, { dist: 9.5, elev: 0.18, up: -0.3 }, (lt, k, t) => {
    man.pose(t * (1 - 0.85 * k), {}); man.group.rotation.set(0.1, 0.3, -0.22);
    move(cam, 'dolly', k, { from: [0, 0.45, 4.8], to: [0, 0.4, 3.7], target: [0, 0.25, 0] });
    return { red: eio(seg(lt, 0.1, 0.8)), fade: 0.4 * eio(seg(lt, 0.9, 1.7)) };
  });
  cue(redAt + 0.3, 'shimmer', 0.65, 1.3);

  shot('S10', cut(5), 'faint red figure dissolves at the edge', { type: 'dissolve', dur: 0.25 }, (k) => ({ dist: lerp(11, 20, eio(k)), elev: 0.14, up: -0.14 }), (lt, k) => {
    man.pose(3.3, {}); man.group.scale.setScalar(0.5); man.group.position.set(-0.05, 0.3, 0); man.group.rotation.set(0.1, 0.25, -0.2);
    move(cam, 'hold', k, { from: [0, 0, 7], target: [0, 0, 0] });
    return { red: 1, fade: 0.25 + 0.75 * eio(clamp(k * 1.1)) };
  });
  cue(cut(5), 'tock', 0.7);

  return { shots: S, cues: CUES };
}
