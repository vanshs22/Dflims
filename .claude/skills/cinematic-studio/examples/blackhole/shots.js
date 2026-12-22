// WHAT HAPPENS IF YOU FALL INTO A BLACK HOLE — one shot per storyboard row.
import * as THREE from 'three';
import { clamp, lerp, seg, eio, eo } from './core/lib.js';
import { L, Wd, T } from './core/timing.js';
import { camera } from './core/engine.js';
import { move, shake, spring, rate, noise1 } from './core/kit.js';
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

  const HOLE = [0, -2.5, -2.5];                                            // where the head turns when he looks at it
  const reset = () => { friend.visible = red.visible = blue.visible = false; bits.update(0, 0); man.group.position.set(0, 0, 0); man.group.rotation.set(0, 0, 0); man.group.scale.setScalar(1); man.set(); };
  const shot = (id, at, note, transition, bg, draw, still = false) => S.push({ id, at, note, transition, draw(lt, d, t, blit) {
    reset(); const k = clamp(lt / d), o = draw(lt, k, t, d) || {};
    man.set(o);
    if (!window.__dry) { BH.update(typeof bg === 'function' ? bg(k, lt) : bg, t); E.render(scene, cam, { ...LOOK, ...o.look, t }); }
    blit(); window.__fig = { id, still, ...man.probe(cam) };
  } });
  const cue = (t, type, gain = 0.5, dur) => CUES.push({ t: +t.toFixed(3), type, gain, ...(dur ? { dur } : {}) });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.06);
  const word = (w, i, pre = 0.1) => Wd(w, i) - pre;
  const out = eo;                                                          // cameras are already moving on the cut

  // 1 · tumbling in, then he sees it: head snaps down, arms grab at nothing
  const see = word('black', 0, 0.15);
  shot('S01', 0, 'tumbles, then sees the hole', null, (k) => ({ dist: lerp(20, 12, out(k)), up: -0.17, side: 0.05, azim: -0.12 + 0.2 * k }), (lt, k, t) => {
    const panic = spring(t - see, 2.2, 0.35);
    man.group.position.set(-0.05 + 0.08 * noise1(t, 3), 0.75 - 0.6 * k, 0); man.group.rotation.set(0.3 - 0.2 * panic, -1.5 + 1.7 * out(k), 0.9 - 0.75 * out(k));
    man.act(t, { flail: 0.25 + 0.6 * panic, fear: panic, look: HOLE, turn: clamp(panic) });
    move(cam, 'dolly', k, { from: [-0.5, 0, 8], to: [0.25, 0.35, 5], target: [0, 0.25, 0], curve: out });
    shake(cam, t, see, 0.07);
  });
  cue(0.05, 'rumble', 0.6, 2); cue(see, 'whoosh', 0.7);

  // 2 · looks over at the small hole and recoils from it
  const small = word('small', 1);
  shot('S02', cut(1), 'turns to the small hole and recoils', null, (k) => ({ dist: 27 - 6 * out(k), elev: 0.32, up: -0.05, side: -0.2 }), (lt, k, t) => {
    const r = spring(t - small, 2.4, 0.4);
    man.group.position.set(0.05 + 0.25 * r, -0.1 + 0.12 * r, -0.4 * r); man.group.rotation.set(-0.25 * r, -0.75 + 0.45 * r, -0.3 * r);
    man.act(t, { flail: 0.7 * r, fear: 0.3 + 0.7 * r, look: [-3, -0.5, -4], turn: spring(lt - 0.1, 2.5, 0.6) });
    move(cam, 'dolly', k, { from: [0.9, 0.9, 5.2], to: [-0.4, 0.45, 5.8], target: [0.15, 0.25, 0], curve: out });
  });
  cue(small, 'whoosh', 0.6);

  // 3 · the two pulls: feet yanked hard on "feet", head barely on "head"
  const feet = word('feet', 1), headAt = word('head', 1);
  shot('S03', word('gravity', 1), 'feet yanked down, small pull at the head', null, { dist: 12, elev: 0.55, up: -0.3 }, (lt, k, t) => {
    const a = spring(t - feet, 3, 0.35), b = spring(t - headAt, 3, 0.45), grav = spring(lt, 2, 0.5);
    man.group.rotation.set(0, 0.25 * noise1(t * 0.8, 5), -0.1 + 0.2 * k); man.group.position.y = -0.3 - 0.1 * a;
    man.act(t, { flail: 0.9 * grav * (1 - 0.35 * a), fear: 0.5 + 0.5 * a, straight: 0.3 * a, look: [0.1, -2, 1], turn: clamp(a) });
    red.visible = a > 0.01; red.position.set(0.56, -0.02 - 0.1 * a + 0.03 * Math.sin(t * 16), 0.25); red.scale.set(1.35 * a, 1.15 * a, 1.35 * a);
    blue.visible = b > 0.01; blue.position.set(0.55, 0.6, 0.2); blue.scale.set(0.75 * b, 0.6 * b, 0.75 * b);
    move(cam, 'track', k, { from: [1.5, 0.3, 6.8], to: [0.3, -0.45, 6.1], target: [0.15, -0.1, 0], targetTo: [0.15, -0.45, 0], curve: out });
    shake(cam, t, feet, 0.09);
    return { stretch: 0.16 * a };
  });
  cue(feet, 'thud', 0.8); cue(headAt, 'tock', 0.6);

  // 4 · stretch in two yanks, feet first, hands clawing for the lens
  const s1 = word('stretching', 2), s2 = word('spaghetti', 2);
  shot('S04', cut(2), 'yanked longer twice, reaching out', null, (k) => ({ dist: 12, elev: 0.55, up: -0.34, azim: k * 0.3 }), (lt, k, t) => {
    const a = spring(t - s1, 2.6, 0.35), b = spring(t - s2, 2.6, 0.35);
    man.group.position.y = 0.05; man.group.rotation.set(-0.12, -0.2 + 0.08 * noise1(t * 6, 2), 0.05 * noise1(t * 9, 4));
    man.act(t, { flail: 0.55 * (1 - b), reach: spring(lt - 0.15, 2, 0.6), fear: 1, look: [0, 0.6, 6] });
    move(cam, 'dolly', k, { from: [0.2, 0.45, 5.6], to: [-0.1, -0.35, 8.2], target: [0, 0.15, 0], targetTo: [0, -0.35, 0], curve: out });
    shake(cam, t, s1, 0.08); shake(cam, t, s2, 0.12);
    return { stretch: 0.3 * a + 0.55 * b };
  });
  cue(s1, 'slide', 0.7, 0.8); cue(s2, 'slide', 0.8, 0.8);

  // 5 · torn apart from the feet up, limbs tumbling off, strands pouring into the hole
  const rip = word('rip', 2, 0.05);
  shot('S05', word('until', 2), 'comes apart from the feet up', null, (k) => ({ dist: 14, elev: 0.5, up: -0.28, azim: 0.25 - 0.5 * k }), (lt, k, t) => {
    const u = seg(t, rip - 0.25, rip + 0.85), tear = u * u * (3 - 2 * u), line = lerp(-3.6, 1.35, tear);
    man.group.position.y = 0.05; man.group.rotation.set(-0.12, 0.2, 0.1 * noise1(t * 14, 6) * (1 - tear));
    man.act(t, { fear: 1, reach: 1 - tear, tear, look: [0, -3, 1] });
    bits.update(t, clamp(tear * 3), { top: clamp(line, -1.6, 1.0) });
    move(cam, 'orbit', k, { target: [0, -0.35, 0], radius: 7.4, height: 0.7, a0: 0.55, a1: -0.4, curve: out });
    shake(cam, t, rip, 0.22, 0.3);
    return { stretch: 0.85 + 0.35 * tear, cut: line, look: { exposure: 1 + 0.5 * Math.max(0, 1 - Math.abs(t - rip) / 0.15) } };
  });
  cue(rip, 'crunch', 0.9, 0.9); cue(rip + 0.35, 'crunch', 0.6, 0.7);

  // 6 · "but": whole again, the camera rushes back to show how big this one is
  shot('S06', cut(3), 'pull back: a giant black hole', { type: 'zoomblur', dur: 0.35 }, (k) => ({ dist: lerp(16, 6.6, out(k)), elev: 0.22, up: -0.08, azim: 0.3 * k }), (lt, k, t) => {
    man.group.scale.setScalar(0.55); man.group.position.set(0.3 - 0.3 * k, 0.45 - 0.55 * k, 0); man.group.rotation.set(0.3, -0.4 + 1.6 * k, 0.5 - 0.7 * k);
    man.act(t, { flail: 0.5, look: HOLE });
    move(cam, 'dolly', k, { from: [0, 0.1, 2.6], to: [0, 0, 10.5], target: [0, 0.05, 0], curve: (x) => 1 - Math.pow(1 - x, 4) });
    return { look: { exposure: 0.75, bloom: 0.3 } };
  });
  cue(cut(3), 'rumble', 0.8, 2.5);

  // 7 · in one piece: pats his chest, looks around, relaxes
  const slip = word('slip', 3);
  shot('S07', slip, 'checks he is whole', null, (k) => ({ dist: 3.4, elev: 0.5, up: -0.5, fov: 1.5, disk: 1 - 0.5 * k, close: eio(clamp(k * 1.15)) }), (lt, k, t) => {
    const pat = spring(lt - 0.05, 2.5, 0.55) * (1 - seg(lt, 0.9, 1.25));
    man.group.rotation.set(-0.08, -0.25 + 0.4 * k, 0.08 * Math.sin(t * 1.3));
    man.act(t, { pat, look: [lerp(-2.5, 2.5, spring(lt - 1.0, 1.6, 0.6)), lerp(-0.6, 1.2, k), 3], turn: seg(lt, 0.5, 0.8) });
    move(cam, 'dolly', k, { from: [0.45, 0.55, 3.8], to: [-0.1, 0.72, 2.3], target: [0, 0.42, 0], curve: out });
    return { look: { vignette: 0.42 + 0.3 * k } };
  });

  // 8/9/10 · seen from the ship: one clock that keeps slowing, so he never stops all at once
  const t8 = cut(4), slow = (t) => rate(t - t8, cut(5) - t8, 2.6, 0.04);
  shot('S08', t8, 'ship watches him, he reaches for it', null, { dist: 17, elev: 0.24, up: -0.14, side: 0.1 }, (lt, k, t) => {
    const p = slow(t);
    friend.visible = true; friend.position.set(-1.5 + 1.1 * spring(lt, 1.4, 0.65), 1.0, 0.6); friend.rotation.set(0.15, 0.9 - 0.55 * out(k), -0.15); friend.scale.setScalar(0.58);
    man.group.scale.setScalar(0.62); man.group.position.set(0.18 + 0.08 * out(k), -0.05 - 0.45 * out(k), 0); man.group.rotation.set(0, -0.35, -0.3 - 0.2 * out(k));
    man.act(t8 + p, { phase: t8 + p, flail: 0.45, reach: clamp(spring(lt - 0.2, 1.8, 0.6)), look: [-0.6, 1.2, 1] });
    move(cam, 'crane', k, { from: [-0.5, 1.3, 7.8], to: [0.1, 0.45, 6.2], target: [0, 0.25, 0], curve: out });
  });
  cue(t8, 'whoosh', 0.55);

  const redAt = word('turn', 4, 0.2);
  shot('S09', redAt, 'slows to a stop, turns red', null, { dist: 9.5, elev: 0.18, up: -0.3 }, (lt, k, t) => {
    const p = slow(t);
    man.group.rotation.set(0.1, 0.3, -0.22);
    man.act(t8 + p, { phase: t8 + p, flail: 0.45, reach: 1, look: [0, 0.5, 6] });
    move(cam, 'dolly', k, { from: [-0.4, 0.55, 5], to: [0.1, 0.4, 3.6], target: [0, 0.25, 0], curve: out });
    return { red: eio(seg(lt, 0.05, 0.7)), fade: 0.35 * eio(seg(lt, 0.9, 1.7)) };
  });
  cue(redAt + 0.3, 'shimmer', 0.65, 1.3);

  shot('S10', cut(5), 'frozen red figure fades at the edge', { type: 'dissolve', dur: 0.25 }, (k) => ({ dist: lerp(11, 20, eio(k)), elev: 0.14, up: -0.14 }), (lt, k) => {
    const p = slow(cut(5));
    man.group.scale.setScalar(0.5); man.group.position.set(-0.05, 0.3, 0); man.group.rotation.set(0.1, 0.25, -0.2);
    man.act(t8 + p, { phase: t8 + p, flail: 0.45, reach: 1 });
    move(cam, 'hold', k, { from: [0, 0, 7], target: [0, 0, 0] });
    return { red: 1, fade: 0.25 + 0.75 * eio(clamp(k * 1.1)) };
  }, true);
  cue(cut(5), 'tock', 0.7);

  return { shots: S, cues: CUES };
}
