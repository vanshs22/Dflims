// Cosmic set: ray-traced black hole backdrop, jointed astronaut (stretch / redshift / fade), observer ship, force arrows, debris.
import * as THREE from 'three';

const FRAG = `precision highp float; varying vec2 vUv;
uniform vec3 uPos, uFwd, uRight, uUp; uniform float uFov, uTime, uDisk, uClose;
float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h(vec3(i,0)),h(vec3(i+vec2(1,0),0)),f.x), mix(h(vec3(i+vec2(0,1),0)),h(vec3(i+1.0,0)),f.x), f.y); }
vec3 sky(vec3 d){
  vec3 c = vec3(0.002,0.003,0.010) + vec3(0.03,0.012,0.06) * pow(n2(d.xz*3.0+d.y*2.0)*n2(d.xy*7.0), 2.0);
  for (int k=0;k<2;k++){ float s = k==0 ? 90.0 : 190.0; vec3 g=d*s, i=floor(g); float r=h(i);
    if (r>0.985) c += mix(vec3(1.0,0.75,0.55), vec3(0.6,0.75,1.0), h(i+3.0)) * smoothstep(0.45,0.0,length(fract(g)-0.5)) * (r-0.985)*120.0; }
  return c; }
void main(){
  vec2 q = (vUv - 0.5) * vec2(0.5625, 1.0) * 2.0 * tan(uFov*0.5);
  vec3 p = uPos, v = normalize(uFwd + uRight*q.x + uUp*q.y);
  vec3 c = cross(p, v); float h2 = dot(c,c), a = 0.0; vec3 col = vec3(0.0); bool in_ = false;
  for (int i=0;i<150;i++){
    float r = length(p);
    if (r < 1.0) { in_ = true; break; }
    if (r > 30.0 && dot(p,v) > 0.0) break;
    float dt = clamp(0.09*r - 0.02, 0.04, 2.5);
    v += -1.5*h2*p/pow(r,5.0)*dt;
    vec3 np = p + v*dt;
    if (p.y*np.y < 0.0) {
      vec3 x = mix(p, np, p.y/(p.y-np.y)); float rr = length(x.xz);
      if (rr > 2.4 && rr < 11.0 && uDisk > 0.0) {
        float ang = atan(x.z, x.x), sw = ang + uTime*3.0/pow(rr,1.5) + rr*0.35;
        float band = n2(vec2(rr*2.6, sw*3.0))*0.6 + n2(vec2(rr*7.0, sw*9.0))*0.4;
        float edge = smoothstep(2.4,2.9,rr) * (1.0 - smoothstep(6.0,11.0,rr));
        float beta = 0.42/sqrt(rr-1.0); vec3 orb = vec3(-x.z,0.0,x.x)/rr;
        float dop = pow(1.0/(1.0 - beta*dot(orb, -normalize(v))), 3.0);      // approaching side is brighter
        vec3 hot = mix(vec3(1.0,0.93,0.82), vec3(1.0,0.42,0.08), smoothstep(2.6,5.5,rr));
        hot = mix(hot, vec3(0.45,0.07,0.02), smoothstep(5.5,10.0,rr));
        float al = clamp(edge*(0.25+band*band*1.3), 0.0, 1.0) * uDisk;
        col += (1.0-a) * al * hot * dop * 1.5 * (2.8/rr); a += (1.0-a)*al*0.85;
      }
    }
    p = np;
  }
  if (!in_) col += (1.0-a) * sky(normalize(v));
  // inside the horizon the outside universe shrinks to a circle overhead
  float hole = length((vUv - vec2(0.5,0.72)) * vec2(0.5625,1.0));
  col *= 1.0 - uClose * smoothstep(0.55 - uClose*0.45, 0.62 - uClose*0.4, hole);
  col *= 1.0 - 0.5*exp(-(vUv.y-0.22)*(vUv.y-0.22)/0.0072);   // keep captions readable over the disk
  gl_FragColor = vec4(col, 1.0);
}`;

/** backdrop(E) → { texture, update(view, t) }  view = { dist, elev, azim, fov, up (shift the hole), side, disk, close } */
export function blackHole(E, w = 720, h = 1280) {
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
  const u = Object.fromEntries(['uPos', 'uFwd', 'uRight', 'uUp'].map((k) => [k, { value: new THREE.Vector3() }]));
  Object.assign(u, { uFov: { value: 0.9 }, uTime: { value: 0 }, uDisk: { value: 1 }, uClose: { value: 0 } });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, fragmentShader: FRAG,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }' })));
  return { texture: rt.texture, update({ dist = 16, elev = 0.14, azim = 0, fov = 0.9, up = 0, side = 0, roll = -0.18, disk = 1, close = 0 }, t) {
    const P = u.uPos.value.set(Math.sin(azim) * Math.cos(elev), Math.sin(elev), Math.cos(azim) * Math.cos(elev)).multiplyScalar(dist);
    const F = u.uFwd.value.copy(P).negate().normalize();
    const R = u.uRight.value.crossVectors(F, new THREE.Vector3(Math.sin(roll), Math.cos(roll), 0)).normalize();
    const U = u.uUp.value.crossVectors(R, F);
    const k = Math.tan(fov / 2) * 2;                                        // shift the hole in frame: +up / +side, in screen fractions
    F.addScaledVector(U, -up * k).addScaledVector(R, -side * k * 0.5625).normalize();
    u.uFov.value = fov; u.uTime.value = t; u.uDisk.value = disk; u.uClose.value = close;
    E.renderer.setRenderTarget(rt); E.renderer.render(scene, cam); E.renderer.setRenderTarget(null);
  } };
}

/** shared deformation and colour shift, so the whole suit stretches as one body */
function cosmic(mat, U) {
  mat.transparent = true;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform float uStretch, uMid;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = modelMatrix * vec4(transformed, 1.0);
      float dy = wp.y - uMid;
      wp.y += dy * uStretch * (0.9 + abs(dy));
      wp.xz *= 1.0 / (1.0 + uStretch * (0.55 + dy*dy*0.3));
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = 'uniform float uRed, uFade;\n' + s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      float lum = min(dot(gl_FragColor.rgb, vec3(0.3,0.6,0.1)), 1.2);   // unclamped HDR squared overflows and bloom turns it into black blocks
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(lum*lum*0.75 + 0.02, lum*0.05, lum*0.015), uRed);
      gl_FragColor.a *= 1.0 - uFade;`);
  };
  mat.customProgramCacheKey = () => 'cosmic';
  return mat;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const canvasTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

export function astronaut() {
  const U = { uStretch: { value: 0 }, uMid: { value: 0 }, uRed: { value: 0 }, uFade: { value: 0 } };
  // seeded creases in the suit fabric
  let seed = 3; const R = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const creases = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.strokeStyle = R() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)'; g.lineWidth = 1 + R() * 5; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + R() * 50 - 25, y + R() * 16 - 8, x + R() * 90 - 45, y + R() * 24 - 12); g.stroke(); }
  });
  const visorEnv = canvasTexture(1024, 512, (g, w, h) => {
    g.fillStyle = '#02030a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${R()})`; g.fillRect(R() * w, R() * h, 2, 2); }
    const gr = g.createLinearGradient(0, h * 0.5, 0, h * 0.72); gr.addColorStop(0, 'rgba(255,120,20,0)'); gr.addColorStop(0.5, '#ffd9a0'); gr.addColorStop(1, 'rgba(255,90,0,0)');
    g.fillStyle = gr; g.fillRect(0, h * 0.5, w, h * 0.22);
    g.fillStyle = '#bcd4ff'; g.beginPath(); g.ellipse(w * 0.3, h * 0.2, 90, 40, 0, 0, 7); g.fill();
  });
  visorEnv.mapping = THREE.EquirectangularReflectionMapping; visorEnv.colorSpace = THREE.SRGBColorSpace;
  const std = (o) => cosmic(new THREE.MeshPhysicalMaterial(o), U);
  const suit = std({ color: '#d5d3ce', roughness: 0.66, sheen: 0.5, sheenColor: new THREE.Color('#ffffff'), bumpMap: creases, bumpScale: 2.2 });
  const grey = std({ color: '#8b9098', roughness: 0.45, metalness: 0.6 });
  const dark = std({ color: '#23262d', roughness: 0.6 });
  const orange = std({ color: '#e8641e', roughness: 0.4, clearcoat: 0.6 });
  const gold = std({ color: '#ffc45e', metalness: 1, roughness: 0.04, envMap: visorEnv, envMapIntensity: 1.6 });
  const lamp = (c) => std({ color: c, emissive: c, emissiveIntensity: 2 });

  const M = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl); m.frustumCulled = false; parent.add(m); return m; };
  const G = (parent, pos) => { const g = new THREE.Group(); g.position.set(...pos); parent.add(g); return g; };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 12, 32);       // many rings, or the stretch looks faceted
  const ball = (r) => new THREE.SphereGeometry(r, 48, 32);
  const ring = (r, t) => new THREE.TorusGeometry(r, t, 14, 48);
  const box = (w, h, d, r = 0.04) => {                                  // rounded box
    const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
    s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
    return new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * r), bevelThickness: r, bevelSize: r * 0.6, bevelSegments: 4, curveSegments: 12, steps: 12 }).translate(0, 0, -(d - 2 * r) / 2);
  };

  const smooth = (pts) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(90).map((p) => p.set(Math.max(0, p.x), p.y)), 48);
  /** limb hanging from y=0 down to -len, radius r0 to r1, fabric bellows near both joints */
  const limb = (len, r0, r1) => new THREE.LatheGeometry([...Array(91)].map((_, i) => {
    const u = i / 90, y = -len * (1 - u), cap = Math.sqrt(clamp01(Math.min(u, 1 - u) / 0.06));
    const fold = u < 0.24 || u > 0.76 ? 0.007 * Math.sin(u * len * 250) : 0.002 * Math.sin(u * 37);
    return new THREE.Vector2((r1 + (r0 - r1) * u + 0.012 * Math.sin(u * Math.PI) + fold) * cap, y);
  }), 48);
  const root = new THREE.Group(), body = G(root, [0, 0, 0]);
  M(body, smooth([[0, -0.09], [0.14, -0.08], [0.195, 0], [0.18, 0.09], [0.178, 0.16], [0.225, 0.29], [0.26, 0.43], [0.245, 0.52], [0.16, 0.585], [0.09, 0.61], [0, 0.615]]), suit, [0, 0, 0], [0, 0, 0], [1.06, 1, 0.74]);
  M(body, ring(0.182, 0.026), grey, [0, 0.11, 0], [Math.PI / 2, 0, 0], [1.08, 0.76, 1]);
  for (const s of [-1, 1]) M(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[s * 0.1, 0.12, 0.14], [s * 0.14, 0.38, 0.19], [s * 0.15, 0.56, 0.12], [s * 0.14, 0.6, -0.06], [s * 0.13, 0.5, -0.2]].map((p) => new THREE.Vector3(...p))), 48, 0.018, 10), grey);
  M(body, box(0.44, 0.6, 0.2), suit, [0, 0.36, -0.24]);                 // life-support pack
  M(body, box(0.3, 0.12, 0.06, 0.02), grey, [0, 0.55, -0.35]);
  for (const x of [-0.13, 0.13]) M(body, cap(0.035, 0.34), grey, [x, 0.32, -0.36]);
  M(body, box(0.22, 0.16, 0.07, 0.02), grey, [0, 0.3, 0.18]);           // chest control unit
  M(body, box(0.18, 0.06, 0.02, 0.008), dark, [0, 0.33, 0.22]);
  for (const [i, c] of ['#3df27a', '#ffb02e', '#4db8ff'].entries()) M(body, ball(0.012), lamp(c), [-0.06 + i * 0.06, 0.255, 0.225]);
  for (const s of [-1, 1]) M(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[s * 0.1, 0.25, 0.19], [s * 0.26, 0.14, 0.14], [s * 0.27, 0.2, -0.12], [s * 0.16, 0.24, -0.3]].map((p) => new THREE.Vector3(...p))), 48, 0.022, 12), dark);

  const head = G(body, [0, 0.74, 0]);
  M(head, ring(0.14, 0.035), grey, [0, -0.13, 0], [Math.PI / 2, 0, 0]);
  M(head, ball(0.215), suit);
  M(head, new THREE.SphereGeometry(0.219, 64, 48, Math.PI / 2 - 1.05, 2.1, 0.75, 1.5), gold);
  const rim = new THREE.CatmullRomCurve3([...Array(48)].map((_, i) => { const a = i / 48 * Math.PI * 2, x = Math.sin(a) * 0.19, y = -0.02 + Math.cos(a) * 0.145; return new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 0.05 - x * x - y * y))); }), true);
  M(head, new THREE.TubeGeometry(rim, 96, 0.016, 10, true), grey);
  for (const s of [-1, 1]) { M(head, new THREE.CylinderGeometry(0.05, 0.05, 0.05, 32), grey, [s * 0.215, 0, 0], [0, 0, Math.PI / 2]); M(head, ball(0.014), lamp('#bfe6ff'), [s * 0.245, 0.03, 0]); }

  const arm = (s) => {
    const sh = G(body, [s * 0.3, 0.46, 0]); M(sh, ball(0.115), suit); M(sh, limb(0.31, 0.1, 0.08), suit); M(sh, ring(0.1, 0.012), orange, [0, -0.09, 0], [Math.PI / 2, 0, 0]);
    const el = G(sh, [0, -0.3, 0]); M(el, ball(0.084), suit); M(el, limb(0.27, 0.083, 0.064), suit);
    const wr = G(el, [0, -0.27, 0]); M(wr, ring(0.064, 0.02), grey, [0, 0, 0], [Math.PI / 2, 0, 0]); M(wr, box(0.11, 0.12, 0.07, 0.025), dark, [0, -0.07, 0]);
    for (let i = 0; i < 4; i++) M(wr, cap(0.014, 0.055), dark, [-0.039 + i * 0.026, -0.155, 0.012], [-0.35, 0, 0]);
    M(wr, cap(0.018, 0.05), dark, [-s * 0.065, -0.085, 0.02], [0, 0, -s * 0.6]);
    return { sh, el };
  };
  const leg = (s) => {
    const hip = G(body, [s * 0.12, -0.03, 0]); M(hip, ball(0.118), suit); M(hip, limb(0.4, 0.122, 0.098), suit);
    const kn = G(hip, [0, -0.4, 0]); M(kn, ball(0.1), suit); M(kn, ball(0.062), grey, [0, -0.01, 0.075], [0, 0, 0], [1, 1.15, 0.55]); M(kn, limb(0.37, 0.099, 0.083), suit);
    const an = G(kn, [0, -0.37, 0]); M(an, ring(0.087, 0.022), grey, [0, 0, 0], [Math.PI / 2, 0, 0]); M(an, box(0.18, 0.13, 0.28, 0.05), suit, [0, -0.08, 0.05]); M(an, box(0.19, 0.045, 0.3, 0.015), dark, [0, -0.16, 0.05]);
    return { hip, kn };
  };
  const A = { l: arm(-1), r: arm(1) }, L = { l: leg(-1), r: leg(1) };

  return {
    group: root, U,
    /** weightless drift: limbs float, never symmetric. flail 0..1 = panic reach */
    pose(t, { flail = 0, straight = 0 } = {}) {
      const w = (a, p) => Math.sin(t * a + p) * (1 - straight);
      for (const [s, q, g] of [[-1, A.l, L.l], [1, A.r, L.r]]) {
        q.sh.rotation.set(-0.35 * (1 - straight) - flail * (0.8 + w(5, s) * 0.3) + w(0.9, s) * 0.12, 0, s * (0.55 + w(0.7, s * 2) * 0.12 + flail * 0.9) * (1 - straight * 0.8));
        q.el.rotation.set(-(0.6 + w(1.1, s) * 0.2 + flail * 0.3) * (1 - straight * 0.9), 0, 0);
        g.hip.rotation.set(-(s < 0 ? 0.45 : 0.15) * (1 - straight) + w(0.8, s) * 0.12 + flail * w(4.5, s * 2) * 0.3, 0, s * 0.1 * (1 - straight));
        g.kn.rotation.set(((s < 0 ? 0.8 : 0.45) + w(1, s) * 0.15) * (1 - straight * 0.9), 0, 0);
      }
    },
    /** call after placing group: centre of stretching = astronaut's middle */
    set({ stretch = 0, red = 0, fade = 0 } = {}) { U.uStretch.value = stretch; U.uRed.value = red; U.uFade.value = fade; U.uMid.value = root.position.y + 0.15; },
  };
}

/** the friend's ship: hull, lit window, solar wings, dish */
export function ship() {
  const g = new THREE.Group(), add = (geo, mat, p = [0, 0, 0], r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); g.add(m); return m; };
  const hull = new THREE.MeshPhysicalMaterial({ color: '#c9ccd2', metalness: 0.7, roughness: 0.35 });
  const cells = canvasTexture(256, 128, (c) => { c.fillStyle = '#0d1f4a'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#7fa6e8'; c.lineWidth = 2; for (let x = 0; x <= 256; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 128); c.stroke(); } for (let y = 0; y <= 128; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); } });
  cells.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.MeshPhysicalMaterial({ map: cells, metalness: 0.5, roughness: 0.2, clearcoat: 1 });
  add(new THREE.CapsuleGeometry(0.35, 0.9, 12, 32), hull, [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const x of [-0.45, 0, 0.45]) add(new THREE.TorusGeometry(0.355, 0.025, 12, 48), hull, [x, 0, 0], [0, Math.PI / 2, 0]);
  add(new THREE.SphereGeometry(0.17, 32, 24), new THREE.MeshPhysicalMaterial({ color: '#ffdca8', emissive: '#ffb45a', emissiveIntensity: 1.4, roughness: 0.1 }), [0.2, 0.05, 0.25]);
  add(new THREE.TorusGeometry(0.17, 0.035, 12, 48), hull, [0.2, 0.05, 0.36]);
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 12), hull, [0, s * 0.55, 0]); add(new THREE.BoxGeometry(0.9, 1.1, 0.03), panel, [0, s * 1.35, 0]); }
  add(new THREE.SphereGeometry(0.28, 32, 16, 0, Math.PI * 2, 0, 0.9), new THREE.MeshPhysicalMaterial({ color: '#e8e8e8', side: THREE.DoubleSide, roughness: 0.5 }), [-1.05, 0.22, 0], [0, 0, 2.2]);
  return g;
}

/** glowing force arrow pointing down; set length with .scale.y */
export function arrow(color) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.3, transparent: true });
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 16), m); a.position.y = -0.2;
  const b = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 32), m); b.position.y = -0.5; b.rotation.x = Math.PI;
  g.add(a, b); return g;
}

/** strands streaming toward the hole (downwards); update(t, k) with k 0..1 = how torn */
export function debris(n = 2200) {
  const geo = new THREE.OctahedronGeometry(0.018, 1).scale(0.4, 7, 0.4), mat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.2, emissive: '#ff7a1a', emissiveIntensity: 0.22 });
  const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), h = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const colours = ['#f1eee6', '#f1eee6', '#d9d6cf', '#e8641e', '#8b9098', '#ffc45e'].map((c) => new THREE.Color(c)), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  for (let i = 0; i < n; i++) m.setColorAt(i, colours[Math.floor(h(i, 7) * colours.length)]);
  m.frustumCulled = false;
  return { mesh: m, update(t, k) {
    m.visible = k > 0;
    for (let i = 0; i < n; i++) {
      const u = (h(i, 1) + t * (0.12 + h(i, 2) * 0.25)) % 1, a = h(i, 3) * 6.283 + u * 7, r = (0.05 + h(i, 4) * 0.45) * (1 - u * 0.85) * k;
      o.position.set(Math.cos(a) * r, 0.9 - u * 3.6 * k, Math.sin(a) * r); o.quaternion.setFromUnitVectors(up, dir.set(-Math.sin(a) * r * 2.4, 1, Math.cos(a) * r * 2.4).normalize()); o.scale.setScalar((0.35 + h(i, 6) * 1.2) * (1 - u * 0.65)); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  } };
}
