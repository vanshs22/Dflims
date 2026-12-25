// Operating-room things: a laparoscopic grasper, a steel tray and a lit slate theatre backdrop with a drape.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const steel = (color = '#D3DBE2', roughness = 0.26) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.92, roughness, clearcoat: 0.5, emissive: '#1B2229' });
const mesh = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const solid = (shape, depth, bevel) => new THREE.ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 }).translate(0, 0, -depth / 2);

/** origin = the middle of what it holds. "dir": where the shaft runs off; "grip": how wide the held thing is; "fill": 0 shut on it, 1 wide open */
export function grasper(c = {}) {
  const group = new THREE.Group(), tool = new THREE.Group(), body = steel(), jaw = steel('#EEF3F7', 0.2), dark = new THREE.MeshPhysicalMaterial({ color: '#171C22', roughness: 0.35, clearcoat: 1 });
  const y = V(...(c.dir || [0, 1, 0])).normalize(), z = V(0, 0, 1).addScaledVector(y, -y.z); if (z.lengthSq() < 1e-4) z.set(1, 0, 0).addScaledVector(y, -y.x); z.normalize();
  tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)); group.add(tool);   // the jaws open across the lens, so both are seen
  const w = c.grip ?? 0.05, H = Math.max(0.07, w * 0.95), hinge = [0, H], tips = [];   // tips: where each jaw touches what it holds
  const jaws = [1, -1].map((s) => {
    const p = new THREE.Group(); p.position.set(0, H, 0); tool.add(p);
    const X = (x) => s * x, h = w / 2, o = new THREE.Shape();   // inner face touches ±grip/2 at the origin and hooks in under it
    o.moveTo(X(0.002), 0); o.bezierCurveTo(X(h * 0.7), -H * 0.3, X(h), -H * 0.65, X(h), -H); o.quadraticCurveTo(X(h), -H - 0.016, X(h - 0.012), -H - 0.022);
    o.quadraticCurveTo(X(h + 0.016), -H - 0.026, X(h + 0.015), -H + 0.004); o.bezierCurveTo(X(h + 0.015), -H * 0.55, X(h * 0.8 + 0.014), -H * 0.2, X(0.014), 0.006); o.closePath();
    mesh(solid(o, 0.016, 0.0035), jaw, p);
    const tip = new THREE.Object3D(); tip.position.set(X(h), -H, 0); p.add(tip); tips.push(tip); p.name = s > 0 ? 'jaw1' : 'jaw2';
    return p;
  });
  const rod = (r, len, at, m = body) => (mesh(new THREE.CylinderGeometry(r, r, len, 24), m, tool).position.y = at);
  mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.03, 20).rotateX(Math.PI / 2), dark, tool).position.set(...hinge, 0);
  rod(0.014, 0.05, H + 0.028); rod(0.0165, 0.012, H + 0.058, dark); rod(0.0125, 0.8, H + 0.46);
  for (const k of [0.2, 0.23]) rod(0.0135, 0.008, H + k, dark);
  return { group, tips, mats: [body, jaw], part: (n) => group.getObjectByName(n), update(open = 0) { jaws.forEach((p, i) => (p.rotation.z = (i ? -1 : 1) * 0.42 * open)); } };
}

/** a steel instrument tray, its floor at local y = 0; inside 0.36 x 0.24 m. Beads "fall" "onto" [x, y of the tray, z] with "stay": true */
export function tray() {
  const group = new THREE.Group(), m = steel('#AEB9C3', 0.3), flat = steel('#7F8C97', 0.42);
  const round = (o, w, d, r) => { const x = w / 2, y = d / 2; o.moveTo(-x + r, -y); o.lineTo(x - r, -y); o.quadraticCurveTo(x, -y, x, -y + r); o.lineTo(x, y - r); o.quadraticCurveTo(x, y, x - r, y); o.lineTo(-x + r, y); o.quadraticCurveTo(-x, y, -x, y - r); o.lineTo(-x, -y + r); o.quadraticCurveTo(-x, -y, -x + r, -y); return o; };
  const slab = (w, d, depth, at, mat, hole) => { const s = round(new THREE.Shape(), w, d, 0.06); if (hole) s.holes.push(round(new THREE.Path(), ...hole, 0.05)); const o = mesh(solid(s, depth, 0.006).rotateX(-Math.PI / 2), mat, group); o.position.y = at; return o; };
  slab(0.38, 0.26, 0.012, -0.012, flat); slab(0.39, 0.27, 0.04, 0.02, m, [0.355, 0.235]); slab(0.425, 0.305, 0.004, 0.047, m, [0.37, 0.25]);
  return { group, mats: [m, flat] };
}

function lit(draw) { const c = document.createElement('canvas'); c.width = c.height = 512; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/** origin = the work. A dark slate wall with a pool of light and an operating lamp, and a folded teal drape "drop" metres below.
 *  "field": [w, h] in metres hangs the drape round the work instead, with an opening that size and a lamp head over it: only what lies in the opening is seen */
export function theatre(c = {}) {
  const group = new THREE.Group(), drop = c.drop ?? 0.22;
  if (c.field) return field(group, ...c.field);
  const map = lit((x) => { const g = x.createRadialGradient(256, 230, 10, 256, 250, 300); g.addColorStop(0, '#587487'); g.addColorStop(0.45, '#2F4352'); g.addColorStop(1, '#121B24'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    x.strokeStyle = 'rgba(0,0,0,0.22)'; x.lineWidth = 2; for (let i = 32; i < 512; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); }
    for (const [u, v, r] of [[150, 92, 34], [214, 70, 30]]) { const l = x.createRadialGradient(u, v, 2, u, v, r); l.addColorStop(0, '#F4FBFF'); l.addColorStop(0.55, 'rgba(190,225,240,0.8)'); l.addColorStop(1, 'rgba(120,170,190,0)'); x.fillStyle = l; x.fillRect(u - r, v - r, 2 * r, 2 * r); } });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map, fog: false })); wall.position.z = -0.9; wall.userData.noAO = true; group.add(wall);
  const geo = new THREE.PlaneGeometry(1.8, 1.3, 160, 120).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), edge = Math.max(0, Math.abs(x) - 0.45) + Math.max(0, z - 0.3); p.setY(i, 0.022 * Math.sin(x * 19 + 2.2 * Math.sin(z * 7)) + 0.012 * Math.sin(z * 23 + x * 9) - edge * edge * 1.6); }
  geo.computeVertexNormals();
  const cloth = new THREE.MeshPhysicalMaterial({ color: '#1F615B', roughness: 0.85, sheen: 1, sheenColor: '#9FE0D5', sheenRoughness: 0.5, side: THREE.DoubleSide });
  mesh(geo, cloth, group).position.set(0, -drop, -0.15);
  return { group, mats: [cloth] };
}

function field(group, w, h) {
  const cloth = new THREE.MeshPhysicalMaterial({ color: '#1F615B', roughness: 0.85, sheen: 1, sheenColor: '#9FE0D5', sheenRoughness: 0.5, side: THREE.DoubleSide }), hem = new THREE.MeshPhysicalMaterial({ color: '#2F857C', roughness: 0.7 });
  // rings from the hem outwards: a rounded opening that grows into a wide cloth
  const N = 160, R = 60, pos = [], index = [], edge = [], sq = (v) => Math.sign(v) * Math.abs(v) ** 0.6;
  for (let i = 0; i <= R; i++) for (let j = 0; j <= N; j++) {
    const q = (j / N) * 2 * Math.PI, k = (i / R) ** 1.7 * 2.2, x = sq(Math.cos(q)) * w / 2 + Math.cos(q) * k, y = sq(Math.sin(q)) * h / 2 + Math.sin(q) * k;
    pos.push(x, y, 0.11 * Math.min(1, k / 0.08) + Math.min(1, k / 0.25) * (0.016 * Math.sin(x * 17 + 2.2 * Math.sin(y * 7)) + 0.01 * Math.sin(y * 21 + x * 9)));
    if (!i && j < N) edge.push(V(x, y, 0));
    if (i < R && j < N) { const a = i * (N + 1) + j, b = a + N + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(index); geo.computeVertexNormals();
  mesh(geo, cloth, group); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 240, 0.009, 12, true), hem, group);
  const lamp = new THREE.Group(), shell = steel('#C9D3DA', 0.35), glass = new THREE.MeshBasicMaterial({ color: new THREE.Color('#F6FCFF').multiplyScalar(4), fog: false }); lamp.position.set(0, h / 2 + 0.12, 0.22); lamp.rotation.x = -0.5; group.add(lamp);
  mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.045, 48), shell, lamp); mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 20), shell, lamp).position.y = 0.26;
  for (let i = 0; i < 7; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.006, 28), glass), q = (i / 6) * 2 * Math.PI; o.position.set(i < 6 ? 0.092 * Math.cos(q) : 0, -0.025, i < 6 ? 0.092 * Math.sin(q) : 0); o.userData.noAO = true; lamp.add(o); }
  const spot = new THREE.SpotLight('#FFF6E8', 3, 2, 0.5, 0.7, 1); spot.position.copy(lamp.position); group.add(spot, spot.target);
  return { group, mats: [cloth, hem, shell] };
}
