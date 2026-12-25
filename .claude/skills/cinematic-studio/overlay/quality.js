// Close-up quality for the MPFB hero: strand hair on the scalp, skin pores + warm scatter, fabric weave, eye catchlight.
import * as THREE from 'three';

// seeded, so every frame and every render gets the same hair
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

/** alpha of the hair-cap texture at (u, v), so strands only grow where the cap has hair */
function alphaReader(tex) {
  const img = tex?.image; if (!img) return () => 1;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, f = (n) => n - Math.floor(n);
  return (u, v) => d[(Math.min(c.height - 1, f(v) * c.height | 0) * c.width + Math.min(c.width - 1, f(u) * c.width | 0)) * 4 + 3] / 255;
}

function strands(mesh, color, { count = 30000, len = 0.022, width = 0.00045, seed = 7 } = {}) {
  const geo = mesh.geometry, idx = geo.index, uv = geo.attributes.uv, R = rng(seed);
  mesh.updateWorldMatrix(true, false); mesh.skeleton?.update();
  const P = [...Array(geo.attributes.position.count)].map((_, i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
  const tri = [], cdf = []; let area = 0;
  const n3 = idx ? idx.count : P.length;
  for (let i = 0; i < n3; i += 3) {
    const t = [0, 1, 2].map((k) => (idx ? idx.getX(i + k) : i + k));
    area += new THREE.Triangle(P[t[0]], P[t[1]], P[t[2]]).getArea(); tri.push(t); cdf.push(area);
  }
  const centre = P.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / P.length);
  const box = new THREE.Box3().setFromPoints(P), size = box.getSize(new THREE.Vector3());
  const alpha = alphaReader(mesh.material.map);
  const pos = [], nor = [], col = [], base = new THREE.Color(color);
  const SEG = 3;
  for (let s = 0, tries = 0; s < count && tries < count * 4; tries++) {
    const r = R() * area; let lo = 0, hi = cdf.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; cdf[m] < r ? (lo = m + 1) : (hi = m); }
    const [a, b, c] = tri[lo];
    let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    const al = alpha(uv.getX(a) * w + uv.getX(b) * u + uv.getX(c) * v, uv.getY(a) * w + uv.getY(b) * u + uv.getY(c) * v);
    if (al < 0.1) continue;
    s++;
    const root = P[a].clone().multiplyScalar(w).addScaledVector(P[b], u).addScaledVector(P[c], v);
    const n = new THREE.Triangle(P[a], P[b], P[c]).getNormal(new THREE.Vector3());
    if (n.dot(root.clone().sub(centre)) < 0) n.negate();
    const comb = new THREE.Vector3(0.25 + (R() - 0.5) * 0.35, -0.15, -1);        // swept back, a little to one side
    const dir = comb.addScaledVector(n, -comb.dot(n)).normalize().addScaledVector(n, 0.22 + R() * 0.2);
    const top = THREE.MathUtils.smoothstep((root.y - box.min.y) / size.y, 0.6, 0.95);      // 1 on the crown
    const front = THREE.MathUtils.smoothstep((root.z - box.min.z) / size.z, 0.6, 0.95);    // 1 at the hairline
    dir.addScaledVector(new THREE.Vector3(0, 1, 0.5), top * front * 0.9).normalize();      // swept-up fringe covers the high forehead
    const L = len * (1 + 1.1 * top) * (0.55 + R() * 0.7) * (0.4 + 0.6 * al), side = new THREE.Vector3().crossVectors(dir, n).normalize();
    const shade = base.clone().multiplyScalar(0.3 + R() * 0.55);
    const pts = [];
    for (let k = 0; k <= SEG; k++) {
      const f = k / SEG, p = root.clone().addScaledVector(dir, L * f).addScaledVector(n, -L * 0.18 * f * f);
      const hw = width * (1 - f * 0.85) / 2;
      pts.push([p.clone().addScaledVector(side, hw), p.clone().addScaledVector(side, -hw)]);
    }
    for (let k = 0; k < SEG; k++) for (const q of [pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][0], pts[k][1], pts[k + 1][1]]) {
      pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); col.push(shade.r, shade.g, shade.b);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, arr] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(arr, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.25, side: THREE.DoubleSide }));
  m.receiveShadow = true; m.frustumCulled = false;
  return m;
}

const NOISE = `
  float qh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float qn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(qh(i), qh(i+vec3(1,0,0)), f.x), mix(qh(i+vec3(0,1,0)), qh(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(qh(i+vec3(0,0,1)), qh(i+vec3(1,0,1)), f.x), mix(qh(i+vec3(0,1,1)), qh(i+vec3(1,1,1)), f.x), f.y), f.z); }`;

/** procedural bump in bind-pose space (moves with the body), plus optional warm light scatter for skin */
function detail(mat, { freq, bump, rough, scatter }) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vBind;${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (qn(vBind * ${(freq * 0.12).toFixed(1)}) - 0.5) * ${rough.toFixed(3)}, 0.05, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float hgt = (qn(vBind * ${freq.toFixed(1)}) + 0.5 * qn(vBind * ${(freq * 2.3).toFixed(1)})) * ${bump.toFixed(6)};
          // fade the bump where one noise cell is under ~2 px, or it sparkles
          hgt *= clamp(1.5 - length(fwidth(vBind)) * ${freq.toFixed(1)} * 2.0, 0.0, 1.0);
          vec3 p = -vViewPosition, sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vec3(${scatter.join(', ')}) + vec3(0.07, 0.022, 0.012) * pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), 2.0));`);
  };
  mat.customProgramCacheKey = () => `detail-${freq}-${bump}`;
  mat.needsUpdate = true;
}

const wave = (t, a, b) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.4;

/** never a statue: breathing, small head drift and eye darts on top of any pose. Pure function of film time. */
export function life(bone, group, t) {
  const add = (name, x, y, z = 0) => { const b = bone(name); if (b) { b.rotation.x += x; b.rotation.y += y; b.rotation.z += z; } };
  const breath = Math.sin(t * 1.55);
  add('spine03', -0.02 * breath, 0.006 * wave(t, 0.5, 0.23));
  add('head', 0.022 * wave(t, 0.73, 0.31) + 0.012 * breath, 0.034 * wave(t, 0.47, 0.19), 0.01 * wave(t, 0.37, 0.61));
  const dart = Math.floor(t / 0.9), h = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v) - 0.5; };
  for (const s of ['L', 'R']) add(`eye.${s}`, h(dart + 3) * 0.025, h(dart) * 0.045);
  group.updateMatrixWorld(true);
}

/** fade the cap along its open edges, so the hairline breaks up into strands instead of ending in a cut line */
function softenEdges(mesh, width = 0.014) {
  const g = mesh.geometry, p = g.attributes.position, idx = g.index;
  const key = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;   // weld UV seams
  const edges = new Map(), n = idx ? idx.count : p.count;
  for (let i = 0; i < n; i += 3) for (let k = 0; k < 3; k++) {
    const a = idx ? idx.getX(i + k) : i + k, b = idx ? idx.getX(i + (k + 1) % 3) : i + (k + 1) % 3;
    const e = [key(a), key(b)].sort().join('|');
    edges.has(e) ? (edges.get(e).n++) : edges.set(e, { n: 1, a, b });
  }
  const rim = [...edges.values()].filter((e) => e.n === 1).flatMap((e) => [e.a, e.b]).map((i) => new THREE.Vector3().fromBufferAttribute(p, i));
  const col = new Float32Array(p.count * 4), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let d = width; for (const r of rim) d = Math.min(d, v.distanceTo(r));
    col.set([1, 1, 1, d / width], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  Object.assign(mesh.material, { vertexColors: true, alphaHash: true, alphaTest: 0, needsUpdate: true });
}

/** pull the front of the hair cap down the forehead: the source model's hairline sits very high */
function lowerHairline(mesh, drop = 0.016) {
  const p = mesh.geometry.attributes.position;
  mesh.geometry.computeBoundingBox();
  const b = mesh.geometry.boundingBox, size = b.getSize(new THREE.Vector3()), S = THREE.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    const k = S((p.getZ(i) - b.min.z) / size.z, 0.68, 0.97) * S((p.getY(i) - b.min.y) / size.y, 0.45, 0.8);
    p.setXYZ(i, p.getX(i), p.getY(i) - drop * k, p.getZ(i) + drop * 0.3 * k);
  }
  p.needsUpdate = true;
}

export function enhanceHero(group, meshes, bone, hairColor) {
  group.updateMatrixWorld(true);
  let hair = null;
  for (const o of meshes) {
    const m = o.material, n = m.name.toLowerCase();
    if (n.includes('short')) {
      lowerHairline(o);
      hair = strands(o, hairColor);
      softenEdges(o);
      m.color.multiplyScalar(0.55); m.roughness = 0.9;                 // the cap becomes the shadow under the strands
    } else if (/body|lips|ears/.test(n) && !m.userData.q) {
      m.userData.q = 1; m.roughness = n.includes('lips') ? 0.38 : 0.5;
      detail(m, { freq: 1500, bump: 0.00003, rough: 0.18, scatter: [0.022, 0.004, 0.002] });
    } else if (n.includes('suit') && !m.userData.q) {
      m.userData.q = 1; m.roughness = 0.85;
      detail(m, { freq: 900, bump: 0.00006, rough: 0.15, scatter: [0, 0, 0] });
    } else if (n.includes('high-poly')) { m.roughness = 0.04; m.color.set('#eef2f5'); }   // wet eye, clean white, sharp catchlight
    else if (n.includes('teeth')) { m.metalness = 0; m.roughness = 0.3; m.color.setRGB(1.5, 1.42, 1.28); }
  }
  const head = bone('head');
  if (hair && head) {                                                  // rigid on the head bone, so it follows every pose
    head.updateWorldMatrix(true, false); hair.geometry.applyMatrix4(head.matrixWorld.clone().invert()); head.add(hair);
  }
  return { visible: (v) => { if (hair) hair.visible = v; } };
}

/** a prop's flat standard material, made physical: a thin clearcoat, and see-through ones pass light */
export function physical(m) {
  if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return m.clone();
  const p = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(p, m); p.defines = { STANDARD: '', PHYSICAL: '' };
  p.clearcoat = 0.25; p.clearcoatRoughness = 0.35; if (m.transparent && m.opacity < 0.6) { p.transmission = 0.7; p.thickness = 0.02; p.opacity = 1; }
  return p;
}

/** organs: light wraps round the edge and shows a little through (skin already has this, in person.js) */
export function translucent(m) {
  if (m.userData.soft) return; m.userData.soft = 1;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { prev.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.55, 0.45) * (0.05 + 0.3 * pow(max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition)))), 2.5));'); };
  m.customProgramCacheKey = () => key + '|soft'; m.needsUpdate = true;
}
