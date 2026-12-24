// Camera moves ("move" on a beat's cam) and the handheld drift every shot has. Pure numbers: film.js places the lens.
// A move is a Catmull-Rom path through [degrees round, degrees up, distance factor], run with a cubic ease.
export const MOVES = {
  dolly_in_slow: [[0, 0, 1.15], [0, 0, 1.04], [0, 0, 0.93], [0, 0, 0.84]],
  orbit_45: [[-22.5, 0, 1], [-8, 2, 0.97], [8, 2, 0.97], [22.5, 0, 1]],
  macro_dive: [[0, 8, 1], [-4, 4, 0.8], [-8, -2, 0.5], [-10, -4, 0.32]],
  pull_back_reveal: [[0, -2, 0.55], [2, 0, 0.8], [6, 3, 1.4], [8, 6, 2.1]],
  follow: [[-7, 0, 1], [-3, 1, 0.98], [3, 1, 0.98], [7, 0, 1]],
};
export const easeCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** where a move stands at u (0..1 of its shot). "opening": the film's first shot is already under way at frame 1 */
export function moveAt(name, u, opening = false) {
  const P = MOVES[name]; if (!P) throw new Error(`camera "move": "${name}"? Use ${Object.keys(MOVES)}`);
  const x = Math.min(1, Math.max(0, u)), s = easeCubic(opening ? 0.25 + 0.75 * x : x) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(s));
  const at = (k) => P[Math.min(P.length - 1, Math.max(0, k))];
  const [daz, del, h] = [0, 1, 2].map((n) => spline(at(i - 1)[n], at(i)[n], at(i + 1)[n], at(i + 2)[n], s - i));
  return { daz, del, h };
}

/** handheld: slow swings of unrelated speeds, so they never all stand still at once. Degrees, a factor, radians */
export const drift = (t) => ({
  daz: 3.2 * Math.sin(t * 0.42), del: 1.0 * Math.sin(t * 0.31 + 1), h: 1 + 0.02 * Math.sin(t * 0.5),
  rx: 0.0014 * (Math.sin(t * 2.3) + Math.sin(t * 3.7 + 2)), ry: 0.0014 * (Math.sin(t * 1.9 + 1) + Math.sin(t * 3.1)),
});
