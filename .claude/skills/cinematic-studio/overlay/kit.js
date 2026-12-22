// Camera moves by name, so shots say what they mean. k = 0..1 across the shot (eased here).
import * as THREE from 'three';

export const ease = (k) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
const v = (a) => new THREE.Vector3(...a);

/** move(cam, 'dolly' | 'track' | 'orbit' | 'crane' | 'hold', k, opts)
 *  dolly/crane: from, to (camera points), target · track: from, to, target, targetTo · orbit: target, radius, height, a0, a1 (rad) */
export function move(cam, kind, k, { from, to = from, target, targetTo = target, radius = 1, height = 0, a0 = 0, a1 = 0.4 }) {
  const e = ease(k), look = v(target).lerp(v(targetTo), e);
  if (kind === 'orbit') {
    const a = a0 + (a1 - a0) * e;
    cam.position.set(look.x + Math.sin(a) * radius, look.y + height, look.z + Math.cos(a) * radius);
  } else if (kind === 'hold') cam.position.copy(v(from));
  else cam.position.copy(v(from).lerp(v(to), e));
  cam.lookAt(look);
  return look;   // focus distance = cam.position.distanceTo(look)
}
