// Camera moves by name, so shots say what they mean. k = 0..1 across the shot (eased here).
import * as THREE from 'three';

export const ease = (k) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
const v = (a) => new THREE.Vector3(...a);

// Closed-form motion: every value depends on t only, so any frame can be rendered alone.
/** 0 to 1 with overshoot and settle, like a damped spring released at t = 0 */
export function spring(t, f = 3, z = 0.45) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t));
}
/** smooth value noise in -1..1 */
export function noise1(x, seed = 0) {
  const h = (i) => { const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  const i = Math.floor(x), f = ease(x - i);
  return h(i) + (h(i + 1) - h(i)) * f;
}
/** phase of something whose speed goes from r0 to r1 over d seconds (integrated, so it never runs backwards) */
export const rate = (t, d, r0, r1) => { const x = Math.min(t, d); return x * (r0 + (r1 - r0) * x / (2 * d)) + Math.max(0, t - d) * r1; };
/** impact shake: call after move(), only on hits */
export function shake(cam, t, t0, amp = 0.12, decay = 0.22) {
  if (t < t0) return;
  const a = amp * Math.exp(-(t - t0) / decay);
  cam.position.x += noise1((t - t0) * 30, 1) * a; cam.position.y += noise1((t - t0) * 30, 2) * a; cam.rotateZ(noise1((t - t0) * 22, 3) * a * 0.25);
}

/** move(cam, 'dolly' | 'track' | 'orbit' | 'crane' | 'hold', k, opts)
 *  dolly/crane: from, to (camera points), target · track: from, to, target, targetTo · orbit: target, radius, height, a0, a1 (rad) */
export function move(cam, kind, k, { curve = ease, from, to = from, target, targetTo = target, radius = 1, height = 0, a0 = 0, a1 = 0.4 }) {
  const e = curve(Math.min(1, Math.max(0, k))), look = v(target).lerp(v(targetTo), e);
  if (kind === 'orbit') {
    const a = a0 + (a1 - a0) * e;
    cam.position.set(look.x + Math.sin(a) * radius, look.y + height, look.z + Math.cos(a) * radius);
  } else if (kind === 'hold') cam.position.copy(v(from));
  else cam.position.copy(v(from).lerp(v(to), e));
  cam.lookAt(look);
  return look;   // focus distance = cam.position.distanceTo(look)
}
