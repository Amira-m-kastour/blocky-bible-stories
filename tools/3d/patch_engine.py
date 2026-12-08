import os
"""Build js/engine3d.js from js/engine.js: same story language, smooth high-quality 3D look."""
import re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
s = open(ROOT + 'js/engine.js').read()


def rep(a, b, cnt=1):
    global s
    n = s.count(a)
    assert n == cnt, (a[:80], n)
    s = s.replace(a, b)


def region(start, end, new):
    """Replace from the line starting with `start` up to (not including) the line starting with `end`."""
    global s
    i = s.index(start); j = s.index(end, i)
    s = s[:i] + new + s[j:]


rep("import * as THREE from './three.module.min.js';",
    "import * as THREE from './three.module.min.js';\nimport { RoundedBoxGeometry } from './addons/RoundedBoxGeometry.js';")
rep("// Blocky Bible Stories: voxel story engine (three.js).", "// Bible Stories 3D: smooth story engine (three.js), same beat language as engine.js.")

# ---- textures: soft, filtered, lower-contrast noise
rep("t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;",
    "t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;")
rep("const v = (r() - 0.5) * vary;", "const v = (r() - 0.5) * vary * .45;")
rep("new THREE.MeshLambertMaterial(", "stdMat(", cnt=s.count("new THREE.MeshLambertMaterial("))
rep("const texCache = new Map();", """const texCache = new Map();
function stdMat(o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: .82, metalness: 0 }, o)); }
const METAL = { gold: [.85, .3], bronze: [.8, .38], silver: [.9, .25], iron: [.75, .4] };""")
rep("  matCache.set(name, m); return m;\n}", """  if (!Array.isArray(m)) {
    if (METAL[name]) { m.metalness = METAL[name][0]; m.roughness = METAL[name][1]; }
    if (name === 'marble') m.roughness = .3; if (name === 'tile') m.roughness = .6;
    if (name === 'water' || name === 'redwater') { m.map = null; m.color = new THREE.Color(name === 'water' ? '#2f7fc0' : '#8a1a1a'); m.roughness = .07; m.metalness = .15; m.opacity = .86; }
    if (name === 'cloud') { m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = .35; m.roughness = 1; }
  }
  matCache.set(name, m); return m;
}""")

# ---- geometries
rep("const unitBox = new THREE.BoxGeometry(1, 1, 1);", """const unitBox = new RoundedBoxGeometry(1, 1, 1, 2, .13);
const softBox = new RoundedBoxGeometry(1, 1, 1, 3, .3);
const ballGeo = new THREE.SphereGeometry(.5, 24, 16);
const blobGeo = new THREE.IcosahedronGeometry(.8, 2);
const reedGeo = new THREE.CylinderGeometry(.06, .09, 1, 6);
const capGeo = new THREE.CapsuleGeometry(1, 1, 6, 14);
const coneGeo = new THREE.ConeGeometry(.5, 1, 16);
const cylGeo = new THREE.CylinderGeometry(.5, .5, 1, 18);
const SHARED = new Set([unitBox, softBox, ballGeo, blobGeo, reedGeo, capGeo, coneGeo, cylGeo]);
function mesh(geo, m, sx, sy, sz, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
function ball(d, m, x = 0, y = 0, z = 0) { return mesh(ballGeo, m, d, d, d, x, y, z); }
function ellip(w, h, d, m, x = 0, y = 0, z = 0) { return mesh(ballGeo, m, w, h, d, x, y, z); }
// capsule along y: radius r, total length L
function caps(r, L, m, x = 0, y = 0, z = 0) { return mesh(capGeo, m, r, Math.max(.01, (L - 2 * r) / 1), r, x, y, z).also?.() || (() => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(.01, L - 2 * r), 4, 12), m); o.position.set(x, y, z); o.castShadow = true; return o; })(); }""")
# simpler, correct capsule helper (the scaled-capsule trick distorts the caps)
rep("""function caps(r, L, m, x = 0, y = 0, z = 0) { return mesh(capGeo, m, r, Math.max(.01, (L - 2 * r) / 1), r, x, y, z).also?.() || (() => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(.01, L - 2 * r), 4, 12), m); o.position.set(x, y, z); o.castShadow = true; return o; })(); }""",
    """const capsCache = new Map();
function caps(r, L, m, x = 0, y = 0, z = 0) { const k = r.toFixed(3) + ':' + L.toFixed(3); if (!capsCache.has(k)) { const g = new THREE.CapsuleGeometry(r, Math.max(.01, L - 2 * r), 5, 14); SHARED.add(g); capsCache.set(k, g); } const o = new THREE.Mesh(capsCache.get(k), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }""")

# ---- voxel builder: hidden-voxel culling, per-instance tint, organic shapes, smooth water, smooth terrain
region("class Vox {", "// ---------------------------------------------------------------- sets", r"""const ORGANIC = { leaves: 'blob', darkleaves: 'blob', vine: 'blob', cloud: 'cloud', flowerR: 'flower', flowerY: 'flower', flowerW: 'flower', reed: 'reed', hay: 'box', wool: 'box' };
const NONSOLID = new Set(['water', 'redwater', 'glass', 'beam', 'cloud', 'leaves', 'darkleaves', 'vine', 'reed', 'flowerR', 'flowerY', 'flowerW']);
class Vox {
  constructor() { this.lists = new Map(); this.objs = []; }
  put(m, x, y, z) { if (!this.lists.has(m)) this.lists.set(m, []); this.lists.get(m).push(x, y, z); }
  obj(o, x, y, z) { o.position.set(x, y, z); this.objs.push(o); }
  box(m, x0, y0, z0, x1, y1, z1) { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) this.put(m, x, y, z); }
  shell(m, x0, y0, z0, x1, y1, z1, open) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const edge = x === x0 || x === x1 || z === z0 || z === z1; if (edge && !(open && open(x, y, z))) this.put(m, x, y, z); } }
  build(opts = {}) {
    const g = new THREE.Group(); const m4 = new THREE.Matrix4(); const s = opts.scale || 1; const q = new THREE.Quaternion(); const e = new THREE.Euler(); const V = new THREE.Vector3(), Sc = new THREE.Vector3();
    const key = (x, y, z) => Math.round(x * 2) + ',' + Math.round(y * 2) + ',' + Math.round(z * 2);
    const occ = new Set(); for (const [name, arr] of this.lists) if (!NONSOLID.has(name)) for (let i = 0; i < arr.length; i += 3) occ.add(key(arr[i], arr[i + 1], arr[i + 2]));
    const hidden = (x, y, z) => occ.has(key(x + 1, y, z)) && occ.has(key(x - 1, y, z)) && occ.has(key(x, y + 1, z)) && occ.has(key(x, y - 1, z)) && occ.has(key(x, y, z + 1)) && occ.has(key(x, y, z - 1));
    if (this.T) g.add(buildTerrain(this.T));
    const tint = new THREE.Color();
    for (const [name, arr0] of this.lists) {
      if (name === 'water' || name === 'redwater') { for (const w of waterPlanes(name, arr0, s)) g.add(w); continue; }
      const kind = ORGANIC[name] || 'box'; const arr = [];
      for (let i = 0; i < arr0.length; i += 3) if (NONSOLID.has(name) || !hidden(arr0[i], arr0[i + 1], arr0[i + 2])) arr.push(arr0[i], arr0[i + 1], arr0[i + 2]);
      const n = arr.length / 3; if (!n) continue;
      const geo = kind === 'blob' ? blobGeo : kind === 'cloud' ? blobGeo : kind === 'flower' ? ballGeo : kind === 'reed' ? reedGeo : unitBox;
      const im = new THREE.InstancedMesh(geo, mat(name), n);
      for (let i = 0; i < n; i++) {
        const x = arr[i * 3], y = arr[i * 3 + 1], z = arr[i * 3 + 2]; const h = hashStr(x + ':' + y + ':' + z + name); const r1 = (h % 1000) / 1000, r2 = ((h >>> 10) % 1000) / 1000, r3 = ((h >>> 20) % 1000) / 1000;
        if (kind === 'blob' || kind === 'cloud') { const k = (kind === 'cloud' ? 1.35 : .95) + r1 * .35; e.set(r2 * 6, r3 * 6, r1 * 6); q.setFromEuler(e); V.set((x + (r2 - .5) * .35) * s, (y + .5 + (r3 - .5) * .3) * s, (z + (r1 - .5) * .35) * s); Sc.set(k * s, k * s * (kind === 'cloud' ? .7 : 1), k * s); m4.compose(V, q, Sc); }
        else if (kind === 'flower') { q.identity(); V.set((x + (r2 - .5) * .5) * s, (y + .12) * s, (z + (r3 - .5) * .5) * s); Sc.setScalar(.28 * s); m4.compose(V, q, Sc); }
        else if (kind === 'reed') { e.set((r1 - .5) * .3, 0, (r2 - .5) * .3); q.setFromEuler(e); V.set((x + (r3 - .5) * .4) * s, (y + .5) * s, z * s); Sc.set(s, s * (1 + r1 * .4), s); m4.compose(V, q, Sc); }
        else m4.makeScale(s, s, s).setPosition(x * s, (y + .5) * s, z * s);
        im.setMatrixAt(i, m4);
        const j = kind === 'box' ? .9 + r1 * .18 : .82 + r1 * .3; tint.setRGB(j, j * (kind === 'blob' ? .96 + r2 * .08 : 1), j * (kind === 'blob' ? .9 + r3 * .1 : 1)); im.setColorAt(i, tint);
      }
      im.castShadow = opts.shadow !== false && name !== 'beam' && kind !== 'flower' && kind !== 'cloud'; im.receiveShadow = true; im.userData.mat = name; g.add(im);
    }
    for (const o of this.objs) { o.position.multiplyScalar(s); o.scale.multiplyScalar(s); g.add(o); }
    return g;
  }
}
const TERRAIN_COL = { grass: [86, 150, 58], dirt: [138, 102, 70], sand: [226, 204, 150], sandstone: [212, 184, 128], rock: [128, 120, 110], stone: [140, 138, 134], snow: [246, 248, 252], cobble: [150, 140, 122], marble: [230, 226, 218], black: [52, 50, 56], plank: [168, 124, 76], hay: [214, 184, 96], gold: [232, 196, 80] };
function vnoise(x, z) { return Math.sin(x * .37 + Math.sin(z * .21) * 2) * .5 + Math.sin(z * .43 - x * .13 + 1.7) * .35 + Math.sin((x + z) * 1.7) * .15; }
function buildTerrain(T) {
  const { S, TOP, x0, x1, z0, z1 } = T; const nx = x1 - x0 + 1, nz = z1 - z0 + 1;
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), idx = [];
  const c = new THREE.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i, z = z0 + j, k = x + ',' + z, p = (j * nx + i) * 3; const h = S.get(k); pos[p] = x; pos[p + 1] = h === undefined ? 0 : h; pos[p + 2] = z;
    // blend the surface colour of the 3x3 neighbourhood so material borders are soft
    let r = 0, g = 0, b = 0, w = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const t = TOP.get((x + dx) + ',' + (z + dz)); if (!t) continue; const cc = TERRAIN_COL[t] || COLORS[t] || [120, 120, 120]; const ww = dx || dz ? 1 : 3; r += cc[0] * ww; g += cc[1] * ww; b += cc[2] * ww; w += ww; }
    if (!w) { r = g = b = 120; w = 1; }
    const n = vnoise(x, z); const top = TOP.get(k); const v = 1 + n * (top === 'grass' ? .12 : .07);
    let R = r / w * v, G = g / w * v, B = b / w * v; if (top === 'grass') { R += n * 10; G += n * 4; }
    c.setRGB(R / 255, G / 255, B / 255, THREE.SRGBColorSpace); col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, cc = a + nx, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0, map: groundDetail() })); m.receiveShadow = true; m.castShadow = true; m.userData.terrain = true;
  return m;
}
// fine speckle so close shots of the ground are not flat colour
function groundDetail() {
  return makeTex('gdetail', (g, s) => { const r = rng(5); g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { const v = 200 + r() * 55 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); } }, 64);
}
function waterPlanes(name, arr, s) {
  const by = new Map(); for (let i = 0; i < arr.length; i += 3) { const y = arr[i + 1]; if (!by.has(y)) by.set(y, [1e9, -1e9, 1e9, -1e9]); const b = by.get(y); b[0] = Math.min(b[0], arr[i]); b[1] = Math.max(b[1], arr[i]); b[2] = Math.min(b[2], arr[i + 2]); b[3] = Math.max(b[3], arr[i + 2]); }
  const out = [];
  for (const [y, b] of by) {
    const w = (b[1] - b[0] + 1) * s, d = (b[3] - b[2] + 1) * s; if (by.size > 1 && [...by.keys()].some(yy => yy > y && by.get(yy)[0] <= b[0] && by.get(yy)[1] >= b[1])) continue;
    const big = w * d > 60; const geo = new THREE.PlaneGeometry(w, d, big ? Math.min(80, Math.ceil(w)) : 2, big ? Math.min(60, Math.ceil(d)) : 2); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat(name)); m.position.set((b[0] + b[1]) / 2 * s, (y + .85) * s, (b[2] + b[3]) / 2 * s); m.receiveShadow = true; m.userData.mat = name; if (big) m.userData.waves = geo.attributes.position.array.slice(); out.push(m);
  }
  return out;
}

""")

# ---- terrain: record heights and surface; no voxels. Ground lookups use the smoothed field.
region("function terrain(v, R, o) {", "function bumps(", r"""function terrain(v, R, o) {
  const H = new Map(), TOP = new Map(); const x0 = o.x0 ?? -34, x1 = o.x1 ?? 34, z0 = o.z0 ?? -30, z1 = o.z1 ?? 16;
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const h = o.h(x, z); if (h === null) continue; H.set(x + ',' + z, h); TOP.set(x + ',' + z, o.top ? o.top(x, z, h) : 'grass'); }
  const S = new Map();
  for (const [k, h] of H) { const [x, z] = k.split(',').map(Number); let sum = 0, w = 0; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const hh = H.get((x + dx) + ',' + (z + dz)); if (hh === undefined) continue; const ww = dx || dz ? 1 : 4; sum += hh * ww; w += ww; } S.set(k, sum / w); }
  H.smooth = S; v.T = { H, TOP, S, x0, x1, z0, z1 }; return H;
}
function groundFrom(H, water) {
  const S = H.smooth || H; const at = (x, z) => { const v = S.get(x + ',' + z); return v === undefined ? 1 : v; };
  return (x, z) => { const w = water ? water(Math.round(x), Math.round(z)) : null; if (w !== null && w !== undefined) return w; const fx = Math.floor(x), fz = Math.floor(z), tx = x - fx, tz = z - fz; return lerp(lerp(at(fx, fz), at(fx + 1, fz), tx), lerp(at(fx, fz + 1), at(fx + 1, fz + 1), tx), tz); };
}
""")

# ---- vegetation: smooth trees and palms
region("function tree(v, R, x, z, gy, kind = 'leaves', h = 4) {", "function house(", r"""const BARK = () => matCache.get('#bark') || (matCache.set('#bark', stdMat({ color: '#6e4a2c', roughness: .95 })), matCache.get('#bark'));
const LEAF = k => { const key = '#leaf' + k; if (!matCache.has(key)) matCache.set(key, stdMat({ color: k === 'darkleaves' ? '#2f6a2a' : k === 'olive' ? '#6f8a4a' : '#4c8f34', roughness: .9 })); return matCache.get(key); };
function smoothTree(R, h, kind = 'leaves', fruit = false) {
  const g = new THREE.Group(); const th = h * .75; const tr = .16 + h * .025;
  const trunk = mesh(new THREE.CylinderGeometry(tr * .7, tr * 1.25, th, 8), BARK(), 1, 1, 1, 0, th / 2, 0); g.add(trunk);
  const lm = LEAF(kind); const n = 4 + (R() * 3 | 0);
  for (let i = 0; i < n; i++) { const a = R() * 6.28, rr = i ? .9 + R() * .7 : 0, sz = (i ? 1.6 : 2.3) + R() * .8; const b = mesh(blobGeo, lm, sz * .62, sz * .55, sz * .62, Math.cos(a) * rr, th + .5 + R() * 1.1 - (i ? .2 : -.2), Math.sin(a) * rr); b.rotation.set(R() * 3, R() * 3, R() * 3); g.add(b); }
  if (fruit) { const fm = stdMat({ color: R() < .5 ? '#d23a2a' : '#e8902a', roughness: .45 }); for (let i = 0; i < 9; i++) { const a = R() * 6.28, el = R() * 1.2; g.add(ball(.24, fm, Math.cos(a) * 1.45 * Math.cos(el * .6), th + .6 + Math.sin(el) * 1.1, Math.sin(a) * 1.45 * Math.cos(el * .6))); } }
  return g;
}
function smoothPalm(R, h) {
  const g = new THREE.Group(); const bark = stdMat({ color: '#8a6a44', roughness: .95 }); let x = 0, y = 0; const lean = (R() - .5) * .5;
  for (let i = 0; i < 6; i++) { const seg = h / 6; const m = mesh(new THREE.CylinderGeometry(.13 - i * .008, .16 - i * .008, seg * 1.08, 7), bark, 1, 1, 1, x, y + seg / 2, 0); m.rotation.z = -lean * (i / 6); g.add(m); x += Math.sin(lean * (i / 6)) * seg; y += seg * .99; }
  const fm = LEAF('darkleaves');
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + R() * .3; const p = new THREE.Group(); p.position.set(x, y, 0); p.rotation.y = a; const f = ellip(.5, .07, 2.6, fm, 0, 0, 1.15); f.rotation.x = .45 + R() * .25; p.add(f); g.add(p); }
  g.add(ball(.35, stdMat({ color: '#5a3e1e' }), x + .12, y - .15, .1), ball(.3, stdMat({ color: '#5a3e1e' }), x - .1, y - .2, -.08));
  return g;
}
function tree(v, R, x, z, gy, kind = 'leaves', h = 4) { v.obj(smoothTree(R, h + R() * 2, kind), x, gy, z); }
function fruitTree(v, R, x, z, gy) { v.obj(smoothTree(R, 3.4 + R(), 'leaves', true), x, gy, z); }
function palm(v, R, x, z, gy) { v.obj(smoothPalm(R, 5 + R() * 2), x, gy, z); }
""")

# ---- characters and animals
region("function faceTex(o) {", "const ANIMAL_KINDS", open(ROOT + 'tools/3d/characters.js').read().replace('/*ANIMAL_TABLE*/', re.search(r'^const ANIMAL = \{.*?^\};\n', s, re.S | re.M).group(0)))

# ---- props that read better as smooth objects
rep("P.tree = { k: 'big', f: () =>", "P.tree = { k: 'big', f: () => { const t = smoothTree(rng(11), 8, 'leaves'); t.scale.setScalar(.85); return t; }, _old: () =>")
rep("P.fruittree = { k: 'big', f: () =>", "P.fruittree = { k: 'big', f: () => { const t = smoothTree(rng(12), 7, 'leaves', true); return t; }, _old: () =>")
rep("P.sycamore = { k: 'big', f: () =>", "P.sycamore = { k: 'big', seat: new THREE.Vector3(.8, 4.2, .6), f: () => { const t = smoothTree(rng(13), 6, 'olive'); t.scale.set(1.25, .9, 1.25); return t; }, _old: () =>")
rep("P.bush = { k: 'center', f: () =>", "P.bush = { k: 'center', f: () => { const g = new THREE.Group(); const R = rng(21); for (let i = 0; i < 7; i++) { const b = mesh(blobGeo, LEAF('darkleaves'), .9 + R() * .5, .8 + R() * .4, .9 + R() * .5, (R() - .5) * 1.6, .55 + R() * .5, (R() - .5) * 1.2); g.add(b); } return g; }, _old: () =>")
rep("P.cloud = { k: 'sky', f: () =>", "P.cloud = { k: 'sky', f: () => puffCloud(rng(31), 2.2), _old: () =>")

# ---- stage: renderer, sky dome, environment light, softer shadows
rep("this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !window.__noAA, preserveDrawingBuffer: !!window.__capture });",
    "this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !window.__noAA, preserveDrawingBuffer: !!window.__capture, powerPreference: 'high-performance' });")
rep("this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.outputColorSpace = THREE.SRGBColorSpace;",
    "this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.12;")
rep("this.hemi = new THREE.HemisphereLight(0xdff1ff, 0x6b5a3a, 1.2); this.scene.add(this.hemi);",
    "this.hemi = new THREE.HemisphereLight(0xdff1ff, 0x7a6448, 1.2); this.scene.add(this.hemi);\n    this.fill = new THREE.DirectionalLight(0xbfd6ff, .5); this.fill.position.set(30, 18, 40); this.scene.add(this.fill); this.scene.add(this.fill.target);")
rep("Object.assign(this.sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 }); this.sun.shadow.bias = -.0005;",
    "Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 180 }); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 3;")
rep("this.sky = this.makeSkyDecor(); this.scene.add(this.sky);",
    "this.sky = this.makeSkyDecor(); this.scene.add(this.sky); this.dome = makeDome(); this.scene.add(this.dome);\n    this.envGen = new THREE.PMREMGenerator(this.renderer); this.envKey = null;")
region("  makeSkyDecor() {", "  dispose(obj)", r"""  makeSkyDecor() {
    const g = new THREE.Group(); const R = rng(77);
    const clouds = new THREE.Group(); for (let i = 0; i < 14; i++) { const c = puffCloud(R, 2.5 + R() * 3); c.position.set(-90 + R() * 180, 34 + R() * 12, -110 + R() * 90); clouds.add(c); } g.add(clouds); g.userData.clouds = clouds;
    const sg = new THREE.BufferGeometry(); const pts = []; for (let i = 0; i < 900; i++) { const a = R() * Math.PI * 2, e = R() * 1.2 + .08, r = 250; pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r - 40); } sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .9 })); g.add(stars); g.userData.stars = stars;
    return g;
  }
""")
rep("dispose(obj) { obj.traverse(o => { if (o.isInstancedMesh || (o.isMesh && o.geometry !== unitBox)) o.geometry?.dispose?.(); }); }",
    "dispose(obj) { obj.traverse(o => { if ((o.isInstancedMesh || o.isMesh) && !SHARED.has(o.geometry)) o.geometry?.dispose?.(); }); }")
# sky colours -> dome + fog + environment
rep("this.scene.background = new THREE.Color(sky); this.scene.fog.color = new THREE.Color(sky); this.scene.fog.near = fogNear; this.scene.fog.far = fogFar;",
    """const night = sky === 0x0d1433 || sky === 0x14121a || sky === 0x1a1820; this.skyHex = sky; this.applySky(sky, night, sunC);
    this.scene.fog.near = fogNear * 1.1; this.scene.fog.far = fogFar * 1.25;
    this.sunOffset = fx.has('dusk') || fx.has('dawn') ? new THREE.Vector3(-46, 20, -38) : night ? new THREE.Vector3(-30, 50, 10) : new THREE.Vector3(-34, 44, 26);""")
rep("this.hemi.intensity = hemiI; this.sun.intensity = sunI;", "this.hemi.intensity = hemiI * .8; this.sun.intensity = sunI * 1.25; this.fill.intensity = sunI * .18;")
rep("this.baseLight = { hemiI, sunI };", "this.baseLight = { hemiI: hemiI * .8, sunI };")
rep("""  // ---- animation
  update(t, d) {""", r"""  applySky(sky, night, sunC) {
    const base = new THREE.Color(sky); const hsl = {}; base.getHSL(hsl);
    const top = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.15), hsl.l * (night ? .55 : .72));
    const hor = base.clone().lerp(new THREE.Color(night ? 0x2a3050 : 0xffffff), night ? .2 : .38);
    const U = this.dome.material.uniforms; U.top.value.copy(top); U.hor.value.copy(hor); U.bot.value.copy(hor.clone().multiplyScalar(.85)); U.sunCol.value.set(sunC).multiplyScalar(night ? .15 : 1);
    this.scene.background = hor.clone(); this.scene.fog.color.copy(hor);
    const k = sky + ':' + night;
    if (this.envKey !== k) {
      const es = new THREE.Scene(); const d = makeDome(); d.material.uniforms.top.value.copy(top); d.material.uniforms.hor.value.copy(hor); d.material.uniforms.bot.value.set(night ? 0x101018 : 0x6a5a44); d.scale.setScalar(.1); es.add(d);
      if (this.envRT) this.envRT.dispose(); this.envRT = this.envGen.fromScene(es, 0.02); this.scene.environment = this.envRT.texture; this.envKey = k;
    }
    this.scene.environmentIntensity = night ? .25 : .55;
  }
  // ---- animation
  update(t, d) {""")
rep("this.sky.userData.clouds.position.x = t * .4;", """this.sky.userData.clouds.position.x = t * .4;
    this.dome.position.copy(this.camera.position); this.dome.material.uniforms.sunDir.value.copy(this.sunOffset || new THREE.Vector3(-34, 44, 26)).normalize();
    for (const w of this.world.children) if (w.userData.waves) { const a = w.geometry.attributes.position, b = w.userData.waves, amp = this.fx.has('storm') ? .35 : .07; for (let i = 0; i < a.count; i++) { const x = b[i * 3], z = b[i * 3 + 2]; a.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(x * .55 + t * 1.6) * amp + Math.sin(z * .8 - t * 1.1 + x * .2) * amp * .7; } a.needsUpdate = true; w.geometry.computeVertexNormals(); }""")
rep("this.sun.target.position.copy(f); this.sun.position.copy(f).add(new THREE.Vector3(-30, 50, 30));",
    "this.sun.target.position.copy(f); this.sun.position.copy(f).add(this.sunOffset || new THREE.Vector3(-34, 44, 26)); this.fill.target.position.copy(f); this.fill.position.copy(f).add(new THREE.Vector3(26, 14, 34));")
# calm fx sets background directly; keep dome in step
rep("this.scene.background.setHex(k > .5 ? 0x8ec9ff : 0x55606e); this.scene.fog.color.copy(this.scene.background);",
    "if ((k > .5) !== this._calmSky) { this._calmSky = k > .5; this.applySky(k > .5 ? 0x8ec9ff : 0x55606e, false, 0xfff1d6); }")
# particles: round where it matters; rain as streaks
rep("const m = part(size, size, size, mat(matName), 0, 0, 0); m.castShadow = false;",
    "const m = ['fire', 'cloud', 'star', 'snow', 'white', 'flame', 'flowerY'].includes(matName) ? ball(size * 1.2, mat(matName)) : part(size, size, size, mat(matName), 0, 0, 0); if (matName === 'water') m.scale.set(.03, .55, .03); m.castShadow = false;")
rep("if (fx.has('sun')) { const s = part(5, 5, 1, mat('glow'), 0, 30, -60);", "if (fx.has('sun')) { const s = ball(6, mat('glow'), 0, 30, -60);")

# ---- shared helpers appended at module level (dome, clouds)
s += r"""
// ---------------------------------------------------------------- sky helpers
function makeDome() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a7bd5) }, hor: { value: new THREE.Color(0xcfe6ff) }, bot: { value: new THREE.Color(0xb0c4d8) }, sunDir: { value: new THREE.Vector3(-.5, .6, .4).normalize() }, sunCol: { value: new THREE.Color(0xfff1d6) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position,1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;
      void main(){ vec3 d = normalize(vP); float h = d.y; vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(hor, bot, clamp(-h*4.0,0.0,1.0));
        float s = max(dot(d, normalize(sunDir)), 0.0); c += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 24.0) * 0.18);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const d = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 20), m); d.renderOrder = -1; d.frustumCulled = false; return d;
}
function puffCloud(R, size) {
  const g = new THREE.Group(); const m = mat('cloud'); const n = 5 + (R() * 4 | 0);
  for (let i = 0; i < n; i++) { const r = size * (.55 + R() * .5) * (i ? 1 : 1.3); const b = mesh(blobGeo, m, r, r * .72, r * .9, (i - n / 2) * size * .55 + (R() - .5) * size * .4, (R() - .2) * size * .25, (R() - .5) * size * .6); b.castShadow = false; b.receiveShadow = false; g.add(b); }
  return g;
}
"""
exec(open(ROOT + 'tools/3d/patch2.py').read())
open(ROOT + 'js/engine3d.js', 'w').write(s)
print('ok', len(s))
