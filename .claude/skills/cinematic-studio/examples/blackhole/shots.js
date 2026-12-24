// FALL INTO A BLACK HOLE — 12 beats, one per line. One continuous camera: man, camera and sky are all functions of the
// film clock, so a beat boundary is never a jump. The two dissolves are the only changes of place.
import * as THREE from 'three';
import { clamp, lerp, seg, eio } from './core/lib.js';
import { L, Wd } from './core/timing.js';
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

  const cue = (t, type, gain = 0.5, dur) => CUES.push({ t: +t.toFixed(3), type, gain, ...(dur ? { dur } : {}) });
  const HOLE = [0, -2.5, -2.5];                                            // where the head turns when he looks at it
  const word = (w, i, pre = 0.1) => Wd(w, i) - pre;
  const see = word('black', 0, 0.15), feet = word('feet', 3), headAt = word('head', 3), s1 = word('longer', 4), s2 = word('noodle', 4), rip = word('tears', 5, 0.05);
  const giant = L(7) - 0.06, slip = word('slip', 8), out = L(9) - 0.06, redAt = word('turn', 10, 0.2), away = L(11) - 0.06, end = L(11) + 4.4;

  // Catmull-Rom through [time, ...values] keys: the motion flows through every key instead of stopping on it
  const kf = (t, K) => {
    const n = K.length - 1; let i = 0; while (i < n - 1 && t > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h), u2 = u * u, u3 = u2 * u;
    const slope = (j, c) => (j === 0 || j === n ? 0 : (K[j + 1][c] - K[j - 1][c]) / (K[j + 1][0] - K[j - 1][0]));
    return a.slice(1).map((v, c) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * slope(i, c + 1) + (3 * u2 - 2 * u3) * b[c + 1] + (u3 - u2) * h * slope(i + 1, c + 1));
  };
  // camera: [t, x, y, z, look x, look y, look z] · sky: [t, dist, elev, up, azim], one list per place
  const CAM = [
    [[0, -0.5, 0, 8, 0, 0.25, 0], [L(1), 0.2, 0.35, 5.6, 0, 0.25, 0], [L(2), 0.6, -0.1, 6.2, 0.05, -0.3, 0], [L(3), 0.3, -0.45, 6.1, 0.15, -0.45, 0],
     [L(4), 0.2, 0.3, 6, 0, 0.1, 0], [L(5), 2.5, 0.35, 7.6, 0, -0.35, 0], [L(6), -2.4, 0.5, 7.4, 0, -0.45, 0], [giant, 0, 2.4, 10, 0, -0.9, 0]],
    [[giant, 0, 0.1, 6, 0, 0.05, 0], [L(8), 0, 0.1, 17, 0, 0.05, 0], [slip + 0.6, 0.45, 0.55, 3.8, 0, 0.42, 0], [out, -0.1, 0.72, 2.6, 0, 0.42, 0]],
    [[out, -0.5, 1.6, 12, 0, 0.5, 0], [L(10), 0.1, 0.7, 9.5, 0, 0.35, 0], [away, 0.1, 0.4, 4.6, 0, 0.25, 0], [end, 0, 0.2, 9, 0, 0, 0]],
  ];
  const SKY = [
    [[0, 20, 0.14, -0.17, -0.12], [L(1), 13, 0.14, -0.17, 0], [L(2), 12, 0.55, -0.3, 0], [L(4), 12, 0.55, -0.34, 0.1], [L(5), 14, 0.5, -0.28, 0.3], [L(6), 15, 0.45, -0.25, -0.2], [giant, 22, 0.4, -0.15, -0.2]],
    [[giant, 16, 0.22, -0.08, 0], [L(8), 6.6, 0.22, -0.08, 0.3], [slip + 0.6, 3.4, 0.5, -0.5, 0.3], [out, 3.4, 0.5, -0.5, 0.35]],
    [[out, 17, 0.24, -0.14, 0], [L(10), 13, 0.2, -0.2, 0], [away, 9.5, 0.18, -0.3, 0], [end, 20, 0.14, -0.14, 0]],
  ];
  const slow = (t) => rate(t - out, redAt - out + 0.6, 2.6, 0.04);          // one clock that keeps slowing, so he never stops all at once

  function frame(world, t) {
    friend.visible = red.visible = blue.visible = false; bits.update(0, 0);
    const p = man.group.position.set(0, 0, 0), r = man.group.rotation.set(0, 0, 0);
    let o = {}, look = {};
    if (world === 0) {                                                      // the small hole: stretched and torn outside its edge
      const upright = eio(seg(t, see, L(2))), pull = spring(t - feet, 3, 0.35), small = spring(t - headAt, 3, 0.45), scared = clamp(spring(t - see, 2.2, 0.35));
      const stretch = 0.16 * pull + 0.25 * spring(t - s1, 2.6, 0.35) + 0.45 * spring(t - s2, 2.6, 0.35);
      const u = seg(t, rip - 0.25, rip + 0.85), tear = u * u * (3 - 2 * u), line = lerp(-3.6, 1.35, tear);
      p.set(0.08 * noise1(t, 3) * (1 - upright), 0.75 * (1 - eio(seg(t, 0, L(2)))) - 0.15 * pull, 0);
      r.set(lerp(0.3, -0.08, upright), lerp(-1.5, 0.2, upright), lerp(0.9, -0.05, upright));
      man.act(t, { flail: 0.45 + 0.3 * pull, fear: scared, look: t < L(2) ? HOLE : t < L(4) ? [0.1, -2, 1] : [0, 0.6, 6], turn: scared, reach: spring(t - L(4), 2, 0.6) * (1 - tear), tear });
      red.visible = pull > 0.01 && t < L(4); red.position.set(0.56, -0.12 + 0.03 * Math.sin(t * 16), 0.25); red.scale.set(1.35 * pull, 1.15 * pull, 1.35 * pull);
      blue.visible = small > 0.01 && t < L(4); blue.position.set(0.55, 0.6, 0.2); blue.scale.set(0.75 * small, 0.6 * small, 0.75 * small);
      bits.update(t, clamp(tear * 3), { top: clamp(line, -1.6, 1.0) });
      o = { stretch: stretch + 0.35 * tear, cut: tear > 0 ? line : -99 };
      look = { exposure: 1 + 0.5 * Math.max(0, 1 - Math.abs(t - rip) / 0.15) };
    } else if (world === 1) {                                              // the giant one: in one piece
      const calm = seg(t, L(8), L(8) + 0.6), pat = spring(t - slip, 2.5, 0.55) * (1 - seg(t, slip + 0.9, slip + 1.3)), dark = eio(seg(t, slip, out));
      r.set(lerp(0.3, -0.08, calm), lerp(-0.4, 0.15, seg(t, giant, out)), lerp(0.5, 0, calm));
      man.act(t, { flail: 0.5 * (1 - calm), pat, look: calm ? [lerp(-2.5, 2.5, spring(t - slip - 1, 1.6, 0.6)), 0.5, 3] : HOLE });
      o = { close: dark, disk: 1 - 0.5 * dark, fov: lerp(0.9, 1.5, seg(t, L(8), slip + 0.6)) };
      look = { exposure: lerp(0.75, 1, calm), bloom: lerp(0.3, 0.55, calm), vignette: 0.42 + 0.3 * dark };
    } else {                                                                // seen from the ship: slows, reddens, fades
      const q = slow(t);
      friend.visible = t < away; friend.position.set(-2.4 + 1.5 * spring(t - out, 1.4, 0.65), 1.7, 0.6); friend.rotation.set(0.15, 0.6, -0.15); friend.scale.setScalar(0.8);
      p.set(0.1, -0.2 * eio(seg(t, out, away)), 0); r.set(0.05, 0.1, -0.25);
      man.act(out + q, { phase: out + q, flail: 0.45, reach: clamp(spring(t - out - 0.2, 1.8, 0.6)), look: [-0.6, 1.2, 1] });
      o = { red: eio(seg(t, redAt, redAt + 0.8)), fade: 0.35 * eio(seg(t, redAt + 0.9, away)) + 0.65 * eio(seg(t, away + 1.5, end - 0.5)) };
    }
    man.set(o);
    const [x, y, z, lx, ly, lz] = kf(t, CAM[world]), [dist, elev, up, azim] = kf(t, SKY[world]);
    cam.position.set(x, y, z); cam.lookAt(lx, ly, lz);
    if (world === 0) { shake(cam, t, feet, 0.09); shake(cam, t, s1, 0.08); shake(cam, t, s2, 0.12); shake(cam, t, rip, 0.22, 0.3); }
    return { view: { dist, elev, up, azim, ...o }, look };
  }

  const NOTES = ['tumbles, then sees the hole', 'swings feet first and speeds up', 'the feet are nearest', 'two unequal pulls', 'stretches long', 'comes apart',
    'still outside the edge', 'a giant one: whole again', 'inside, in one piece', 'the ship watches', 'slows and turns red', 'never arrives'];
  const at = (i) => (i === 0 ? 0 : i === 7 ? giant : i === 9 ? out : L(i) - 0.06);
  NOTES.forEach((note, i) => {
    const world = i < 7 ? 0 : i < 9 ? 1 : 2, id = 'S' + String(i + 1).padStart(2, '0');
    S.push({ id, at: at(i), note, transition: i === 7 || i === 9 ? { type: 'dissolve', dur: 0.3 } : null, draw(lt, d, t, blit) {
      const f = frame(world, t);
      if (!window.__dry) { BH.update(f.view, t); E.render(scene, cam, { ...LOOK, ...f.look, t }); }
      blit(); window.__fig = { id, still: i === 11, ...man.probe(cam) };
    } });
  });

  cue(0.05, 'rumble', 0.6, 2); cue(see, 'whoosh', 0.7); cue(feet, 'thud', 0.8); cue(headAt, 'tock', 0.6);
  cue(s1, 'slide', 0.7, 0.8); cue(s2, 'slide', 0.8, 0.8); cue(rip, 'crunch', 0.9, 0.9); cue(rip + 0.35, 'crunch', 0.6, 0.7);
  cue(giant, 'rumble', 0.8, 2.5); cue(out, 'whoosh', 0.55); cue(redAt + 0.3, 'shimmer', 0.65, 1.3); cue(away, 'tock', 0.7);

  return { shots: S, cues: CUES };
}
