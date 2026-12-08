// Bible Stories 3D: smooth story engine (three.js), same beat language as engine.js.
// A story is a list of beats. Each beat names a set, a cast, props and effects;
// the Stage builds that scene and animates it for the length of the narration.
import * as THREE from './three.module.min.js';
import { RoundedBoxGeometry } from './addons/RoundedBoxGeometry.js';

// ---------------------------------------------------------------- utilities
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
export const warnings = new Set();
const warn = m => { if (!warnings.has(m)) { warnings.add(m); console.warn('[stage]', m); } };

// ---------------------------------------------------------------- textures and materials
const COLORS = {
  dirt: [134, 96, 64], stone: [128, 128, 128], cobble: [112, 110, 104], sand: [222, 206, 150], sandstone: [212, 184, 128],
  brick: [178, 136, 98], plank: [160, 120, 72], log: [110, 80, 48], leaves: [58, 128, 44], darkleaves: [40, 100, 40],
  wool: [236, 236, 230], gold: [232, 192, 64], bronze: [184, 132, 52], red: [176, 48, 44], blue: [58, 90, 186],
  purple: [112, 52, 142], white: [236, 232, 222], hay: [212, 182, 92], dark: [58, 56, 62], rock: [104, 98, 92],
  marble: [228, 224, 216], tile: [180, 92, 60], black: [32, 30, 32], cloud: [250, 250, 255], reed: [112, 150, 64],
  wheat: [222, 192, 90], bone: [232, 228, 212], flowerR: [214, 60, 70], flowerY: [240, 210, 60], flowerW: [245, 245, 240],
  green: [70, 140, 60], tan: [196, 164, 108], brown: [120, 84, 52], grey: [150, 150, 150], iron: [160, 160, 170],
  orange: [220, 120, 40], teal: [40, 140, 140], pink: [220, 130, 150], vine: [90, 60, 110], snow: [245, 248, 252],
  clay: [170, 100, 70], sandrock: [196, 160, 110], silver: [200, 204, 212], lava: [240, 110, 30], redwater: [150, 30, 30],
};
const EMISSIVE = { glow: [255, 230, 140], fire: [255, 140, 40], flame: [255, 200, 70], light: [255, 255, 240], lamp: [255, 210, 120], star: [255, 250, 210], lava: [255, 90, 20] };
const texCache = new Map();
function stdMat(o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: .82, metalness: 0 }, o)); }
const METAL = { gold: [.85, .3], bronze: [.8, .38], silver: [.9, .25], iron: [.75, .4] };
function makeTex(key, draw, size = 16) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t); return t;
}
function noiseDraw(base, vary, seed = 1) {
  return (g, s) => { const r = rng(seed); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const v = (r() - 0.5) * vary * .45; g.fillStyle = `rgb(${base[0] + v | 0},${base[1] + v | 0},${base[2] + v | 0})`; g.fillRect(x, y, 1, 1); } };
}
const matCache = new Map();
export function mat(name) {
  if (matCache.has(name)) return matCache.get(name);
  let m;
  if (name === 'grass') {
    const top = stdMat({ map: makeTex('grassTop', noiseDraw([96, 160, 62], 34, 3)) });
    const dirt = stdMat({ map: makeTex('dirt', noiseDraw(COLORS.dirt, 30, 4)) });
    const side = stdMat({ map: makeTex('grassSide', (g, s) => { noiseDraw(COLORS.dirt, 30, 5)(g, s); const r = rng(9); for (let x = 0; x < s; x++) { const d = 3 + (r() * 3 | 0); for (let y = 0; y < d; y++) { const v = (r() - .5) * 30; g.fillStyle = `rgb(${96 + v | 0},${160 + v | 0},${62 + v | 0})`; g.fillRect(x, y, 1, 1); } } }) });
    m = [side, side, top, dirt, side, side];
  } else if (name === 'water' || name === 'redwater') {
    m = stdMat({ map: makeTex(name, noiseDraw(name === 'water' ? [52, 112, 210] : COLORS.redwater, 26, 6)), transparent: true, opacity: .82 });
  } else if (name === 'glass') {
    m = stdMat({ color: 0xcfe8ff, transparent: true, opacity: .35 });
  } else if (name === 'cloud') {
    m = stdMat({ color: 0xffffff, transparent: true, opacity: .93 });
  } else if (name === 'beam') {
    m = new THREE.MeshBasicMaterial({ color: 0xffe7a0, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  } else if (EMISSIVE[name]) {
    const c = EMISSIVE[name]; m = stdMat({ color: new THREE.Color(`rgb(${c})`), emissive: new THREE.Color(`rgb(${c})`), emissiveIntensity: .9 });
  } else if (name === 'log') {
    m = stdMat({ map: makeTex('log', (g, s) => { noiseDraw(COLORS.log, 26, 7)(g, s); g.fillStyle = 'rgba(60,40,20,.5)'; for (let x = 1; x < s; x += 4) g.fillRect(x, 0, 1, s); }) });
  } else if (name === 'brick' || name === 'sandstone' || name === 'cobble') {
    const base = COLORS[name];
    m = stdMat({ map: makeTex(name, (g, s) => { noiseDraw(base, 22, 8)(g, s); g.fillStyle = 'rgba(0,0,0,.07)'; for (let y = 3; y < s; y += 4) g.fillRect(0, y, s, 1); for (let y = 0; y < s; y += 4) { const o = (y / 4) % 2 ? 0 : 4; for (let x = o; x < s; x += 8) g.fillRect(x, y, 1, 3); } }) });
  } else if (name === 'plank') {
    m = stdMat({ map: makeTex('plank', (g, s) => { noiseDraw(COLORS.plank, 20, 10)(g, s); g.fillStyle = 'rgba(60,35,15,.16)'; for (let y = 3; y < s; y += 4) g.fillRect(0, y, s, 1); }) });
  } else if (name.startsWith('#')) {
    const c = new THREE.Color(name); m = stdMat({ map: makeTex(name, noiseDraw([c.r * 255, c.g * 255, c.b * 255].map(v => v | 0), 16, 11)) });
  } else {
    const base = COLORS[name]; if (!base) { warn('unknown material ' + name); return mat('stone'); }
    m = stdMat({ map: makeTex(name, noiseDraw(base, name === 'gold' || name === 'marble' ? 14 : 28, hashStr(name) % 97)) });
  }
  if (!Array.isArray(m)) {
    if (METAL[name]) { m.metalness = METAL[name][0]; m.roughness = METAL[name][1]; }
    if (name === 'marble') m.roughness = .3; if (name === 'tile') m.roughness = .6;
    if (name === 'water' || name === 'redwater') { m.map = null; m.color = new THREE.Color(name === 'water' ? '#2f7fc0' : '#8a1a1a'); m.roughness = .2; m.metalness = .1; m.opacity = .9; }
    if (name === 'cloud') { m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = .35; m.roughness = 1; }
  }
  matCache.set(name, m); return m;
}
const unitBox = new RoundedBoxGeometry(1, 1, 1, 1, .09);
const softBox = new RoundedBoxGeometry(1, 1, 1, 3, .3);
const ballGeo = new THREE.SphereGeometry(.5, 18, 12);
const flowerGeo = new THREE.IcosahedronGeometry(.5, 0);
const blobLo = new THREE.IcosahedronGeometry(.8, 1);
const blobGeo = new THREE.IcosahedronGeometry(.8, 2);
const reedGeo = new THREE.CylinderGeometry(.06, .09, 1, 6);
const rockGeo = (() => { const g = new THREE.IcosahedronGeometry(.62, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + Math.sin(x * 7.1 + y * 3.3) * .08 + Math.sin(z * 6.3 - x * 2.1) * .07; p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; })();
const capGeo = new THREE.CapsuleGeometry(1, 1, 6, 14);
const coneGeo = new THREE.ConeGeometry(.5, 1, 16);
const cylGeo = new THREE.CylinderGeometry(.5, .5, 1, 18);
const SHARED = new Set([rockGeo, unitBox, softBox, ballGeo, blobGeo, flowerGeo, blobLo, reedGeo, capGeo, coneGeo, cylGeo]);
function mesh(geo, m, sx, sy, sz, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
function ball(d, m, x = 0, y = 0, z = 0) { return mesh(ballGeo, m, d, d, d, x, y, z); }
function ellip(w, h, d, m, x = 0, y = 0, z = 0) { return mesh(ballGeo, m, w, h, d, x, y, z); }
// capsule along y: radius r, total length L
const capsCache = new Map();
function caps(r, L, m, x = 0, y = 0, z = 0) { const k = r.toFixed(3) + ':' + L.toFixed(3); if (!capsCache.has(k)) { const g = new THREE.CapsuleGeometry(r, Math.max(.01, L - 2 * r), 5, 14); SHARED.add(g); capsCache.set(k, g); } const o = new THREE.Mesh(capsCache.get(k), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }

// ---------------------------------------------------------------- voxel builder
const ORGANIC = { sandrock: 'rock', rock: 'rock', leaves: 'blob', darkleaves: 'blob', vine: 'blob', cloud: 'cloud', flowerR: 'flower', flowerY: 'flower', flowerW: 'flower', reed: 'reed', hay: 'box', wool: 'box', wheat: 'reed' };
const NONSOLID = new Set(['sandrock', 'rock', 'wheat', 'water', 'redwater', 'glass', 'beam', 'cloud', 'leaves', 'darkleaves', 'vine', 'reed', 'flowerR', 'flowerY', 'flowerW']);
class Vox {
  constructor() { this.lists = new Map(); this.objs = []; this.blocks = []; }
  put(m, x, y, z) { if (!this.lists.has(m)) this.lists.set(m, []); this.lists.get(m).push(x, y, z); }
  obj(o, x, y, z) { o.position.set(x, y, z); this.objs.push(o); }
  box(m, x0, y0, z0, x1, y1, z1) { const vol = (Math.abs(x1 - x0) + 1) * (Math.abs(y1 - y0) + 1) * (Math.abs(z1 - z0) + 1); if (vol >= 6 && !NONSOLID.has(m) && m !== 'beam') { this.blocks.push([m, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)]); return; } for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) this.put(m, x, y, z); }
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
      const geo = kind === 'rock' ? rockGeo : kind === 'blob' ? blobLo : kind === 'cloud' ? blobLo : kind === 'flower' ? flowerGeo : kind === 'reed' ? reedGeo : unitBox;
      const im = new THREE.InstancedMesh(geo, mat(name), n);
      for (let i = 0; i < n; i++) {
        const x = arr[i * 3], y = arr[i * 3 + 1], z = arr[i * 3 + 2]; const h = hashStr(x + ':' + y + ':' + z + name); const r1 = (h % 1000) / 1000, r2 = ((h >>> 10) % 1000) / 1000, r3 = ((h >>> 20) % 1000) / 1000;
        if (kind === 'rock') { const k = 1.05 + r1 * .5; e.set(r2 * 6, r3 * 6, r1 * 6); q.setFromEuler(e); V.set((x + (r2 - .5) * .3) * s, (y + .35) * s, (z + (r3 - .5) * .3) * s); Sc.set(k * s, k * s * (.6 + r2 * .3), k * s * (.8 + r3 * .3)); m4.compose(V, q, Sc); }
        else if (kind === 'blob' || kind === 'cloud') { const k = (kind === 'cloud' ? 1.35 : .95) + r1 * .35; e.set(r2 * 6, r3 * 6, r1 * 6); q.setFromEuler(e); V.set((x + (r2 - .5) * .35) * s, (y + .5 + (r3 - .5) * .3) * s, (z + (r1 - .5) * .35) * s); Sc.set(k * s, k * s * (kind === 'cloud' ? .7 : 1), k * s); m4.compose(V, q, Sc); }
        else if (kind === 'flower') { q.identity(); V.set((x + (r2 - .5) * .5) * s, (y + .12) * s, (z + (r3 - .5) * .5) * s); Sc.setScalar(.28 * s); m4.compose(V, q, Sc); }
        else if (kind === 'reed') { e.set((r1 - .5) * .3, 0, (r2 - .5) * .3); q.setFromEuler(e); V.set((x + (r3 - .5) * .4) * s, (y + .5) * s, z * s); Sc.set(s, s * (1 + r1 * .4), s); m4.compose(V, q, Sc); }
        else m4.makeScale(s, s, s).setPosition(x * s, (y + .5) * s, z * s);
        im.setMatrixAt(i, m4);
        const j = kind === 'box' ? .9 + r1 * .18 : .82 + r1 * .3; tint.setRGB(j, j * (kind === 'blob' ? .96 + r2 * .08 : 1), j * (kind === 'blob' ? .9 + r3 * .1 : 1)); im.setColorAt(i, tint);
      }
      im.castShadow = opts.shadow !== false && name !== 'beam' && kind !== 'flower' && kind !== 'cloud'; im.receiveShadow = true; im.userData.mat = name; g.add(im);
    }
    for (const [name, x0, y0, z0, x1, y1, z1] of this.blocks) { const w = x1 - x0 + 1, h = y1 - y0 + 1, d = z1 - z0 + 1; const o = new THREE.Mesh(boxGeo(w, h, d), mat(name)); o.position.set((x0 + x1) / 2 * s, (y0 + h / 2) * s, (z0 + z1) / 2 * s); o.scale.setScalar(s); o.castShadow = true; o.receiveShadow = true; o.userData.mat = name; g.add(o); }
    for (const o of this.objs) { o.position.multiplyScalar(s); o.scale.multiplyScalar(s); g.add(o); }
    return g;
  }
}
const TERRAIN_COL = { grass: [74, 138, 46], dirt: [138, 102, 70], sand: [226, 204, 150], sandstone: [212, 184, 128], rock: [128, 120, 110], stone: [140, 138, 134], snow: [246, 248, 252], cobble: [150, 140, 122], marble: [230, 226, 218], black: [52, 50, 56], plank: [168, 124, 76], hay: [214, 184, 96], gold: [232, 196, 80] };
function vnoise(x, z) { return Math.sin(x * .27 + Math.sin(z * .19) * 2) * .55 + Math.sin(z * .31 - x * .11 + 1.7) * .45; }
const boxCache = new Map();
function boxGeo(w, h, d, r = .09) {
  const k = [w, h, d, r].join(':'); if (boxCache.has(k)) return boxCache.get(k);
  const g = new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.2, h / 2.2, d / 2.2)); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (ax >= ay && ax >= az) U.setXY(i, z, y); else if (ay >= az) U.setXY(i, x, z); else U.setXY(i, x, y); }
  U.needsUpdate = true; SHARED.add(g); boxCache.set(k, g); return g;
}
function blk(w, h, d, m, x, y, z) { const o = new THREE.Mesh(boxGeo(w, h, d), typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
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
  const uv = new Float32Array(nx * nz * 2); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { uv[(j * nx + i) * 2] = i * .22; uv[(j * nx + i) * 2 + 1] = j * .22; }
  const t00 = TOP.get('0,0'), t10 = TOP.get('1,0'); const checker = t00 && t10 && t00 !== t10 && TOP.get('1,1') === t00 && ['marble', 'black', 'sandstone'].includes(t00);
  if (checker) { const ca = TERRAIN_COL[t00], cb = TERRAIN_COL[t10]; T.checkTex = makeTex('check' + t00 + t10, (g, sz) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const c = (i + j) % 2 ? cb : ca; g.fillStyle = `rgb(${c})`; g.fillRect(i * sz / 2, j * sz / 2, sz / 2, sz / 2); } g.strokeStyle = 'rgba(40,30,20,.35)'; g.lineWidth = 1; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * sz / 2, 0); g.lineTo(i * sz / 2, sz); g.stroke(); g.beginPath(); g.moveTo(0, i * sz / 2); g.lineTo(sz, i * sz / 2); g.stroke(); } }, 64); for (let i = 0; i < col.length; i++) col[i] = 1; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { uv[(j * nx + i) * 2] = (x0 + i + .5) / 2; uv[(j * nx + i) * 2 + 1] = (z0 + j + .5) / 2; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: T.checkTex ? .3 : .93, metalness: 0, map: T.checkTex || groundDetail() })); m.receiveShadow = true; m.castShadow = false; m.userData.terrain = true;
  const grp = new THREE.Group(); grp.add(m); grp.userData.terrain = true;
  { let mn = 1e9, r = 0, g2 = 0, b2 = 0, n2 = 0; for (let i = 0; i < nx; i++) for (const j of [0, nz - 1]) { const p = (j * nx + i) * 3; mn = Math.min(mn, pos[p + 1]); r += col[p]; g2 += col[p + 1]; b2 += col[p + 2]; n2++; }
    for (let i = 1; i < pos.length; i += 3) mn = Math.min(mn, pos[i]);
    const ap = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color(r / n2, g2 / n2, b2 / n2), roughness: .95 })); ap.position.set((x0 + x1) / 2, mn - .06, (z0 + z1) / 2); ap.receiveShadow = true; grp.add(ap); }
  // grass tufts on grassy ground near the stage
  const spots = []; const R = rng(99);
  for (let x = Math.max(x0, -28); x <= Math.min(x1, 28); x++) for (let z = Math.max(z0, -22); z <= Math.min(z1, 14); z++) { if (TOP.get(x + ',' + z) !== 'grass') continue; for (let k = 0; k < 2; k++) if (R() < .55) spots.push(x + R() - .5, z + R() - .5); }
  if (spots.length) {
    const tg = new THREE.ConeGeometry(.035, .24, 3, 1); tg.translate(0, .12, 0); const parts = [];
    const n = spots.length / 2; const im = new THREE.InstancedMesh(tg, stdMat({ color: '#ffffff', roughness: .9 }), n * 3); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), c = new THREE.Color(); let k = 0;
    const gnd = (x, z) => { const fx = Math.floor(x), fz = Math.floor(z), tx = x - fx, tz = z - fz, at = (a, b) => S.get(a + ',' + b) ?? 0; return lerp(lerp(at(fx, fz), at(fx + 1, fz), tx), lerp(at(fx, fz + 1), at(fx + 1, fz + 1), tx), tz); };
    for (let i = 0; i < n; i++) for (let b = 0; b < 3; b++) { const x = spots[i * 2] + (R() - .5) * .25, z = spots[i * 2 + 1] + (R() - .5) * .25; e.set((R() - .5) * .6, R() * 6, (R() - .5) * .6); q.setFromEuler(e); V.set(x, gnd(x, z) - .02, z); const sc = .7 + R() * .6; Sc.set(sc, sc * (.8 + R() * .6), sc); M.compose(V, q, Sc); im.setMatrixAt(k, M); c.setRGB(.2 + R() * .12, .42 + R() * .18, .12 + R() * .06, THREE.SRGBColorSpace); im.setColorAt(k++, c); }
    im.receiveShadow = true; im.castShadow = false; grp.add(im);
  }
  return grp;
}
// fine speckle so close shots of the ground are not flat colour
function groundDetail() {
  return makeTex('gdetail', (g, s) => { const r = rng(5); g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); for (let i = 0; i < 700; i++) { const v = 232 + r() * 23 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2); } }, 64);
}
function waterPlanes(name, arr, s) {
  const by = new Map(); for (let i = 0; i < arr.length; i += 3) { const y = arr[i + 1]; if (!by.has(y)) by.set(y, [1e9, -1e9, 1e9, -1e9]); const b = by.get(y); b[0] = Math.min(b[0], arr[i]); b[1] = Math.max(b[1], arr[i]); b[2] = Math.min(b[2], arr[i + 2]); b[3] = Math.max(b[3], arr[i + 2]); }
  const out = [];
  for (const [y, b] of by) {
    const w = (b[1] - b[0] + 1) * s, d = (b[3] - b[2] + 1) * s; if (by.size > 1 && [...by.keys()].some(yy => yy > y && by.get(yy)[0] <= b[0] && by.get(yy)[1] >= b[1])) continue;
    const big = w * d > 60; const sea = w * d > 2400; const geo = new THREE.PlaneGeometry(w, d, big ? Math.min(80, Math.ceil(w)) : 2, big ? Math.min(60, Math.ceil(d)) : 2); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat(name)); if (sea) { const far = new THREE.Mesh(new THREE.PlaneGeometry(600, 400).rotateX(-Math.PI / 2), mat(name)); far.position.set(0, (y + .85) * s - .04, -150); far.receiveShadow = true; far.userData.mat = name; out.push(far); } m.position.set((b[0] + b[1]) / 2 * s, (y + .85) * s, (b[2] + b[3]) / 2 * s); m.receiveShadow = true; m.userData.mat = name; if (big) m.userData.waves = geo.attributes.position.array.slice(); out.push(m);
  }
  return out;
}

// ---------------------------------------------------------------- sets (environments)
// Each set fills a Vox and returns {ground(x,z), sky, ...}. The stage area is |x|<9, -5<z<6.
const inStage = (x, z) => Math.abs(x) < 10 && z > -6 && z < 7;
const inView = (x, z) => (Math.abs(x) < 26 && z > -9) || inStage(x, z);
function terrain(v, R, o) {
  const H = new Map(), TOP = new Map(); const x0 = o.x0 ?? -34, x1 = o.x1 ?? 34, z0 = o.z0 ?? -30, z1 = o.z1 ?? 16;
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const h = o.h(x, z); if (h === null) continue; H.set(x + ',' + z, h); TOP.set(x + ',' + z, o.top ? o.top(x, z, h) : 'grass'); }
  const S = new Map();
  for (const [k, h] of H) { const [x, z] = k.split(',').map(Number); let sum = 0, w = 0; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const hh = H.get((x + dx) + ',' + (z + dz)); if (hh === undefined) continue; const ww = dx || dz ? 1 : 4; sum += hh * ww; w += ww; } S.set(k, sum / w); }
  for (let pass = 0; pass < 2; pass++) { const S2 = new Map(); for (const [k] of H) { const [x, z] = k.split(',').map(Number); let sum = 0, w = 0; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const hh = S.get((x + dx) + ',' + (z + dz)); if (hh === undefined) continue; const ww = dx || dz ? 1 : 2; sum += hh * ww; w += ww; } S2.set(k, sum / w); } for (const [k, v2] of S2) S.set(k, inStage(...k.split(',').map(Number)) && Math.abs(H.get(k) - v2) < .6 ? lerp(v2, H.get(k), .5) : v2); }
  H.smooth = S; v.T = { H, TOP, S, x0, x1, z0, z1 }; return H;
}
function groundFrom(H, water) {
  const S = H.smooth || H; const at = (x, z) => { const v = S.get(x + ',' + z); return v === undefined ? 1 : v; };
  return (x, z) => { const w = water ? water(Math.round(x), Math.round(z)) : null; if (w !== null && w !== undefined) return w; const fx = Math.floor(x), fz = Math.floor(z), tx = x - fx, tz = z - fz; return lerp(lerp(at(fx, fz), at(fx + 1, fz), tx), lerp(at(fx, fz + 1), at(fx + 1, fz + 1), tx), tz); };
}
function bumps(x, z, s = 1) { return Math.sin(x * .31 + z * .17) * .8 * s + Math.sin(z * .23 - x * .13) * .9 * s; }
function backHills(x, z, base, rise = .35) { return base + (inStage(x, z) ? 0 : Math.max(0, ((-z - 7) * rise + bumps(x, z)))) + (Math.abs(x) > 18 ? ((Math.abs(x) - 18) * .3) : 0); }
const BARK = () => matCache.get('#bark') || (matCache.set('#bark', stdMat({ color: '#6e4a2c', roughness: .95 })), matCache.get('#bark'));
const LEAF = k => { const key = '#leaf' + k; if (!matCache.has(key)) matCache.set(key, stdMat({ color: k === 'darkleaves' ? '#2f6a2a' : k === 'olive' ? '#6f8a4a' : '#4c8f34', roughness: .9 })); return matCache.get(key); };
function smoothTree(R, h, kind = 'leaves', fruit = false, lo = false) {
  const g = new THREE.Group(); const th = h * .75; const tr = .16 + h * .025;
  const trunk = mesh(new THREE.CylinderGeometry(tr * .7, tr * 1.25, th, 8), BARK(), 1, 1, 1, 0, th / 2, 0); g.add(trunk);
  const lm = LEAF(kind); const n = 4 + (R() * 3 | 0);
  for (let i = 0; i < n; i++) { const a = R() * 6.28, rr = i ? .9 + R() * .7 : 0, sz = (i ? 1.6 : 2.3) + R() * .8; const b = mesh(lo ? blobLo : blobGeo, lm, sz * .62, sz * .55, sz * .62, Math.cos(a) * rr, th + .5 + R() * 1.1 - (i ? .2 : -.2), Math.sin(a) * rr); b.rotation.set(R() * 3, R() * 3, R() * 3); g.add(b); }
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
function tree(v, R, x, z, gy, kind = 'leaves', h = 4) { v.obj(smoothTree(R, h + R() * 2, kind, false, true), x, gy, z); }
function fruitTree(v, R, x, z, gy) { v.obj(smoothTree(R, 3.4 + R(), 'leaves', true, true), x, gy, z); }
function palm(v, R, x, z, gy) { v.obj(smoothPalm(R, 5 + R() * 2), x, gy, z); }
function house(v, x, z, gy, w, d, h, m = 'brick', roof = 'plank') {
  const g = new THREE.Group(); const wallM = plaster(m);
  g.add(blk(w, h, d, wallM, (w - 1) / 2, h / 2, (d - 1) / 2));
  const rm = roof === 'tile' ? mat('tile') : plaster(roof === 'plank' ? 'roofmud' : roof);
  g.add(blk(w + .3, .3, d + .3, rm, (w - 1) / 2, h + .15, (d - 1) / 2));
  for (const [px, pz, pw, pd] of [[(w - 1) / 2, -.5, w + .3, .2], [(w - 1) / 2, d - .5, w + .3, .2], [-.5, (d - 1) / 2, .2, d + .3], [w - .5, (d - 1) / 2, .2, d + .3]]) g.add(blk(pw, .32, pd, rm, px, h + .45, pz));
  const wood = mat('plank'), dark = darkGlass();
  const dx = (w >> 1); g.add(blk(.95, 1.85, .14, wood, dx, .93, d - .45), blk(1.25, .18, .2, wood, dx, 1.95, d - .43));
  g.add(blk(.6, .55, .1, dark, Math.max(.6, dx - 1.6), h - 1.3, d - .47), blk(.75, .1, .16, wood, Math.max(.6, dx - 1.6), h - 1.6, d - .44));
  if (w > 4) g.add(blk(.6, .55, .1, dark, Math.min(w - 1.6, dx + 1.6), h - 1.3, d - .47));
  for (let i = 0; i < w; i += 1.2) { const b = mesh(cylGeo, mat('log'), .16, .5, .16, i, h - .25, d - .3); b.rotation.x = Math.PI / 2; g.add(b); }
  v.obj(g, x, gy, z);
}
const PLASTER = { brick: '#c99a72', sandstone: '#dcc49a', plank: '#b98e62', stone: '#a9a59d', roofmud: '#a88a68', marble: '#e8e4da', tile: '#b4583a', cobble: '#a49a88', rock: '#8a8278' };
function plaster(m) { const k = '#plaster' + m; if (!matCache.has(k)) matCache.set(k, stdMat({ color: PLASTER[m] || (COLORS[m] ? `rgb(${COLORS[m]})` : '#c8b090'), map: makeTex('plasterTex', (g, s) => { const r = rng(17); g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); for (let i = 0; i < 140; i++) { const v = 222 + r() * 33 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 14},.55)`; g.beginPath(); g.arc(r() * s, r() * s, 1 + r() * 4, 0, 6.3); g.fill(); } }, 64), roughness: .92 })); return matCache.get(k); }
function darkGlass() { const k = '#dark'; if (!matCache.has(k)) matCache.set(k, stdMat({ color: '#241a14', roughness: 1 })); return matCache.get(k); }
function scatter(v, R, n, fn, avoid = inView) { let k = 0, tries = 0; while (k < n && tries < n * 20) { tries++; const x = (R() * 64 - 32) | 0, z = (R() * 42 - 30) | 0; if (avoid(x, z)) continue; fn(x, z); k++; } }
function flowers(v, R, ground, n, kinds = ['flowerR', 'flowerY', 'flowerW']) { scatter(v, R, n, (x, z) => v.put(kinds[R() * kinds.length | 0], x, ground(x, z), z), (x, z) => Math.abs(x) < 6 && z > -3 && z < 6); }
function rocks(v, R, ground, n, m = 'rock') { if (m === 'sandstone') m = 'sandrock'; scatter(v, R, n, (x, z) => { const g = ground(x, z); v.put(m, x, g, z); if (R() < .5) v.put(m, x + 1, g, z); if (R() < .3) v.put(m, x, g + 1, z); }); }
function cityWall(v, z, gy, x0 = -34, x1 = 34, h = 6, m = 'sandstone', gate = true) {
  if (gate) { v.box(m, x0, gy, z, -2, gy + h - 1, z); v.box(m, 2, gy, z, x1, gy + h - 1, z); v.box(m, -1, gy + 4, z, 1, gy + h - 1, z); } else v.box(m, x0, gy, z, x1, gy + h - 1, z);
  for (let x = x0; x <= x1; x += 2) v.put(m, x, gy + h, z);
  for (const tx of [-12, 12]) v.box(m, tx - 1, gy, z - 1, tx + 1, gy + h + 2, z + 1);
}
function columnsRow(v, xs, z, gy, h, m = 'marble') {
  for (const x of xs) { const g = new THREE.Group(); const cm = mat(m); g.add(blk(1.1, .35, 1.1, cm, 0, .18, 0)); g.add(mesh(new THREE.CylinderGeometry(.34, .4, h - .6, 16), cm, 1, 1, 1, 0, .35 + (h - .6) / 2, 0)); g.add(blk(1.1, .3, 1.1, cm, 0, h - .1, 0)); g.add(blk(3, .9, 1, cm, 0, h + .45, 0)); v.obj(g, x, gy, z); }
}
function pyramid(v, cx, cz, gy, size, m = 'sandstone') {
  const geo = new THREE.ConeGeometry((size + .5) * Math.SQRT2, size, 4, 1); geo.rotateY(Math.PI / 4); const U = geo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * size * 2, U.getY(i) * size);
  const o = mesh(geo, mat(m), 1, 1, 1); o.position.set(0, size / 2, 0); const g = new THREE.Group(); g.add(o); v.obj(g, cx, gy, cz);
}
function cityHouses(v, R, ground, zmin = -26, zmax = -8, m = ['brick', 'sandstone']) {
  for (let x = -32; x < 32; x += 7) for (let z = zmin; z < zmax; z += 7) { if (R() < .2) continue; const w = 4 + (R() * 2 | 0), d = 4 + (R() * 2 | 0), h = 3 + (R() * 3 | 0); const gy = ground(x, z); house(v, x, z, gy, w, d, h, m[R() * m.length | 0], R() < .5 ? 'plank' : 'sandstone'); }
  for (let x = -32; x < 32; x += 8) { if (Math.abs(x) < 11) continue; for (let z = -6; z < 8; z += 8) { if (R() < .4) continue; house(v, x, z, ground(x, z), 4, 4, 3 + (R() * 2 | 0), m[R() * m.length | 0], 'sandstone'); } }
}
function interiorRoom(v, gy, floor, wall, opts = {}) {
  const W = opts.w || 11, Dz = opts.d || 9, Hh = opts.h || 6;
  v.box(floor, -W - 2, gy - 1 + .03, -Dz, W + 2, gy - 1 + .03, 9);
  v.box(wall, -W, gy, -Dz, W, gy + Hh - 1, -Dz); v.box(wall, -W, gy, -Dz, -W, gy + Hh - 1, 2); v.box(wall, W, gy, -Dz, W, gy + Hh - 1, 2);
  v.box('log', -W, gy + Hh - .4, -Dz + .5, W, gy + Hh - .4, -Dz + .5);
  if (opts.window !== false) { for (const x of [-2.5, 2.5]) { v.obj(blk(1.6, 1.1, .2, mat('light'), x, 0, 0), x, gy + 3, -Dz + .45); } }
}

const SETS = {
  field(v, R) { const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2) }); const g = groundFrom(H); scatter(v, R, 16, (x, z) => tree(v, R, x, z, g(x, z))); flowers(v, R, g, 40); return { ground: g }; },
  hills(v, R) { const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2, .5) + (inStage(x, z) ? 0 : (Math.abs(x) * .12)) }); const g = groundFrom(H); scatter(v, R, 12, (x, z) => tree(v, R, x, z, g(x, z))); rocks(v, R, g, 14); return { ground: g }; },
  garden(v, R) {
    const pond = (x, z) => ((x + 11) ** 2 + (z + 2) ** 2 < 10);
    const H = terrain(v, R, { h: (x, z) => pond(x, z) ? 1 : backHills(x, z, 2, .25) }); const g = groundFrom(H, (x, z) => pond(x, z) ? 1.6 : null);
    for (let x = -16; x <= -6; x++) for (let z = -6; z <= 2; z++) if (pond(x, z)) v.put('water', x, 1, z);
    scatter(v, R, 22, (x, z) => fruitTree(v, R, x, z, g(x, z)), (x, z) => inView(x, z) || pond(x, z)); flowers(v, R, g, 90); return { ground: g };
  },
  desert(v, R) { const H = terrain(v, R, { h: (x, z) => 2 + (inStage(x, z) ? 0 : Math.max(0, (bumps(x * .6, z * .6, 1.6) + (-z - 8) * .2))), top: () => 'sand', under: 'sandstone' }); const g = groundFrom(H); rocks(v, R, g, 16, 'sandstone'); scatter(v, R, 4, (x, z) => palm(v, R, x, z, g(x, z))); return { ground: g, sky: 0x9fd0f5 }; },
  wilderness(v, R) { const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2, .45), top: (x, z) => (vnoise(x * 1.9, z * 1.9 + 5) > .66 ? 'rock' : 'sand'), under: 'sandstone' }); const g = groundFrom(H); rocks(v, R, g, 30); return { ground: g, sky: 0xa6d2f2 }; },
  road(v, R) { const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2, .45) + (Math.abs(z) > 8 ? (Math.abs(z) * .15) : 0), top: (x, z) => Math.abs(z - 1) < 2 ? 'dirt' : (vnoise(x * 1.9 + 3, z * 1.9) > .74 ? 'sand' : 'grass') }); const g = groundFrom(H); rocks(v, R, g, 20); scatter(v, R, 6, (x, z) => tree(v, R, x, z, g(x, z), 'darkleaves', 3), (x, z) => Math.abs(z - 1) < 5); return { ground: g }; },
  river(v, R) {
    const isR = (x, z) => z >= -7 + Math.round(Math.sin(x * .2)) && z <= -3 + Math.round(Math.sin(x * .2));
    const H = terrain(v, R, { h: (x, z) => isR(x, z) ? 0 : (z < -3 ? backHills(x, z + 4, 2, .3) : 2), top: (x, z, h) => h <= 1 ? 'sand' : 'grass' }); const g = groundFrom(H, (x, z) => isR(x, z) ? 1.3 : null);
    for (let x = -34; x <= 34; x++) for (let z = -12; z <= 0; z++) if (isR(x, z)) v.put('water', x, 0, z);
    scatter(v, R, 40, (x, z) => { v.put('reed', x, g(x, z), z); v.put('reed', x, g(x, z) + 1, z); }, (x, z) => !(z > -9 && z < -1) || isR(x, z) || Math.abs(x) < 4);
    scatter(v, R, 10, (x, z) => palm(v, R, x, z, g(x, z)), (x, z) => inView(x, z) || (z > -10 && z < 0)); return { ground: g, waterLevel: 1.3, waterZ: -5 };
  },
  shore(v, R) {
    const sea = (x, z) => z < -4 + Math.round(Math.sin(x * .15) * 1.2);
    const H = terrain(v, R, { x0: -40, x1: 40, z0: -50, h: (x, z) => sea(x, z) ? 0 : 2 + (z > 8 ? ((z - 8) * .4) : 0), top: (x, z) => z < 2 ? 'sand' : 'grass' }); const g = groundFrom(H, (x, z) => sea(x, z) ? 1.2 : null);
    for (let x = -40; x <= 40; x++) for (let z = -50; z <= 0; z++) if (sea(x, z)) v.put('water', x, 0, z);
    rocks(v, R, g, 6); return { ground: g, waterLevel: 1.2, waterZ: -12, fogFar: 110 };
  },
  sea(v, R) { for (let x = -44; x <= 44; x++) for (let z = -50; z <= 18; z++) v.put('water', x, 0, z); return { ground: () => 1.1, waterLevel: 1.1, sea: true, fogFar: 90 }; },
  mountain(v, R) {
    const H = terrain(v, R, { h: (x, z) => { if (inStage(x, z)) return 2; const d = Math.hypot(x * .8, z + 22); return 2 + Math.max(0, (24 - d * 1.3 + bumps(x, z))); }, top: (x, z, h) => h > 20 ? 'snow' : h > 8 ? 'rock' : 'grass', under: 'stone' });
    const g = groundFrom(H); scatter(v, R, 8, (x, z) => tree(v, R, x, z, g(x, z), 'darkleaves'), (x, z) => inView(x, z) || g(x, z) > 5); return { ground: g };
  },
  summit(v, R) {
    const H = terrain(v, R, { x0: -40, x1: 40, z0: -40, h: (x, z) => { const d = Math.hypot(x, z * 1.3); return d < 11 ? 14 : Math.max(1, (14 - (d - 11) * 1.6 + bumps(x, z))); }, top: (x, z, h) => h > 11 ? 'rock' : 'grass', under: 'stone' });
    for (let x = -40; x <= 40; x++) for (let z = -40; z <= 16; z++) { const h = H.get(x + ',' + z); for (let y = 0; y < h - 2; y++) if ((x + z + y) % 3 === 0) v.put('stone', x, y, z); }
    const g = groundFrom(H); rocks(v, R, g, 12); return { ground: g, fogFar: 140 };
  },
  city(v, R) { const H = terrain(v, R, { h: (x, z) => z < -26 ? 3 : 2, top: (x, z) => Math.abs(x) < 3 || (z > -6 && z < 7) ? 'cobble' : 'sand', under: 'sandstone' }); const g = groundFrom(H); cityHouses(v, R, g); scatter(v, R, 5, (x, z) => palm(v, R, x, z, g(x, z)), (x, z) => inView(x, z) || z < -6); return { ground: g }; },
  jerusalem(v, R) {
    const H = terrain(v, R, { h: (x, z) => 2 + (z < -14 ? Math.min(5, ((-z - 14) * .5)) : 0), top: (x, z) => (z > -6 && z < 7) ? 'cobble' : 'sand', under: 'sandstone' }); const g = groundFrom(H);
    cityHouses(v, R, g, -13, -8); const ty = g(0, -24);
    v.box('marble', -12, ty, -30, 12, ty, -18); columnsRow(v, [-10, -6, -2, 2, 6, 10], -19, ty + 1, 7);
    v.box('marble', -7, ty + 1, -28, 7, ty + 10, -22); v.box('gold', -7, ty + 11, -28, 7, ty + 11, -22); v.box('black', -1, ty + 1, -21, 1, ty + 4, -21);
    cityWall(v, 12, 2, -34, 34, 5, 'sandstone', false); return { ground: g };
  },
  temple(v, R) {
    const H = terrain(v, R, { h: () => 2, top: (x, z) => ((x + z) & 1) ? 'marble' : 'sandstone', under: 'sandstone' }); const g = groundFrom(H);
    columnsRow(v, [-15, -15, -15], -2, 2, 8); for (const x of [-15, 15]) for (const z of [-14, -8, -2, 4]) { v.box('marble', x, 2, z, x, 9, z); v.put('marble', x, 10, z); }
    v.box('marble', -15, 10, -16, -15, 10, 5); v.box('marble', 15, 10, -16, 15, 10, 5);
    v.box('marble', -10, 2, -24, 10, 3, -16); v.box('marble', -8, 4, -26, 8, 15, -19); v.box('gold', -8, 16, -26, 8, 16, -19);
    columnsRow(v, [-7, -4, 4, 7], -17, 4, 10); v.box('black', -2, 4, -18, 2, 10, -18); v.box('gold', -2, 11, -18, 2, 11, -18);
    v.box('bronze', -12, 2, -12, -10, 3, -10); return { ground: g };
  },
  palace(v, R) {
    const H = terrain(v, R, { h: () => 2, top: (x, z) => ((x + z) & 1) ? 'marble' : 'black', under: 'stone' }); const g = groundFrom(H);
    for (let y = 2; y < 12; y++) for (let x = -20; x <= 20; x++) v.put(y > 9 ? 'gold' : 'sandstone', x, y, -14);
    for (const x of [-16, -8, 8, 16]) { v.box('marble', x, 2, -12, x, 11, -12); for (let y = 4; y < 10; y++) v.put(x % 16 ? 'purple' : 'red', x + (x > 0 ? -2 : 2), y, -13); }
    for (const x of [-20, 20]) for (let z = -14; z < 6; z++) for (let y = 2; y < 9; y++) if (z % 6 || y < 3) v.put('sandstone', x, y, z);
    v.box('purple', -5, 2, -12, 5, 2, -6); v.box('gold', -2, 3, -12, 2, 3, -9); v.box('gold', -2, 4, -12, 2, 6, -12); v.put('gold', -2, 4, -11); v.put('gold', 2, 4, -11);
    return { ground: g, throne: new THREE.Vector3(0, 4, -10.5) };
  },
  babylon(v, R) {
    const H = terrain(v, R, { h: () => 2, top: (x, z) => (z > -6 && z < 7) ? 'cobble' : 'sand', under: 'sandstone' }); const g = groundFrom(H); cityHouses(v, R, g, -26, -10, ['brick', 'sandstone']);
    for (let s = 0; s < 6; s++) v.box(s % 2 ? 'brick' : 'sandstone', -12 + s * 2, 2 + s * 3, -40 + s * 2, 12 - s * 2, 4 + s * 3, -28 - s * 2);
    for (let x = -30; x <= 30; x++) for (let y = 2; y < 8; y++) if (Math.abs(x) > 2 || y > 5) v.put((x + y) % 5 ? 'blue' : 'gold', x, y, -8);
    scatter(v, R, 6, (x, z) => palm(v, R, x, z, g(x, z)), (x, z) => inView(x, z) || z < -8); return { ground: g };
  },
  egypt(v, R) {
    const nile = (x, z) => z >= -14 && z <= -9;
    const H = terrain(v, R, { x0: -40, x1: 40, z0: -45, h: (x, z) => nile(x, z) ? 0 : 2 + (z < -16 ? Math.max(0, (bumps(x, z))) : 0), top: (x, z) => (z > -9 && z < -4) || (z < -14 && z > -19) ? 'grass' : 'sand', under: 'sandstone' });
    const g = groundFrom(H, (x, z) => nile(x, z) ? 1.3 : null); for (let x = -40; x <= 40; x++) for (let z = -14; z <= -9; z++) v.put('water', x, 0, z);
    pyramid(v, -14, -36, 2, 11); pyramid(v, 10, -40, 2, 14); pyramid(v, 30, -32, 2, 7);
    scatter(v, R, 12, (x, z) => palm(v, R, x, z, g(x, z)), (x, z) => !((z > -9 && z < -4) || (z < -14 && z > -19))); scatter(v, R, 30, (x, z) => { v.put('reed', x, 1, z); v.put('reed', x, 2, z); }, (x, z) => !(nile(x, z) && (z === -9 || z === -14)) || Math.abs(x) < 6);
    for (let x = 12; x < 32; x += 7) house(v, x, 0, 2, 5, 4, 4, 'sandstone', 'sandstone');
    return { ground: g, sky: 0x9ed0f5, waterLevel: 1.3, waterZ: -11 };
  },
  village(v, R) { const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2, .3), top: (x, z) => (Math.abs(z) < 3 && Math.abs(x) < 14) ? 'dirt' : 'grass' }); const g = groundFrom(H); for (const [x, z] of [[-18, -9], [-10, -12], [5, -13], [13, -9], [20, -12], [-24, 2], [18, 3]]) house(v, x, z, g(x, z), 5, 4, 4, R() < .5 ? 'brick' : 'sandstone', 'plank'); scatter(v, R, 8, (x, z) => tree(v, R, x, z, g(x, z), 'leaves', 3), (x, z) => inView(x, z) || z < -5); flowers(v, R, g, 20); return { ground: g }; },
  farm(v, R) { const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2, .25), top: (x, z) => (z < -6 && z > -20 && x % 3 !== 0) ? 'dirt' : 'grass' }); const g = groundFrom(H); for (let x = -30; x < 30; x++) for (let z = -19; z < -6; z++) if (x % 3 !== 0) v.put('wheat', x, g(x, z), z); house(v, 16, -4, 2, 6, 5, 5, 'plank', 'tile'); scatter(v, R, 6, (x, z) => tree(v, R, x, z, g(x, z)), (x, z) => inView(x, z) || (z < -5 && z > -21)); return { ground: g }; },
  vineyard(v, R) { const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2, .25) }); const g = groundFrom(H); for (let x = -30; x < 30; x++) for (let z = -24; z < -6; z += 3) { const gy = g(x, z); v.put('log', x, gy, z); v.put('darkleaves', x, gy + 1, z); if ((x + z) % 3 === 0) v.put('vine', x, gy + 1, z + 1); } for (let x = -30; x < 30; x += 2) v.put('sandstone', x, 2, 9); house(v, 18, -2, 2, 3, 3, 6, 'sandstone', 'sandstone'); return { ground: g }; },
  hillside(v, R) { const H = terrain(v, R, { h: (x, z) => z < 4 ? 2 + Math.max(0, ((-z + 4) * .32)) : 2 }); const g = groundFrom(H); scatter(v, R, 10, (x, z) => tree(v, R, x, z, g(x, z), 'leaves', 3), (x, z) => Math.abs(x) < 18 && z > -22); flowers(v, R, g, 50); for (let x = -40; x < 40; x++) for (let z = 8; z < 18; z++) v.put('water', x, 1, z + 4); return { ground: g, slope: true }; },
  interior(v, R) { const H = terrain(v, R, { h: () => 2, top: () => 'plank', under: 'stone' }); interiorRoom(v, 2, 'plank', 'brick'); v.box('plank', 6, 2, -6, 8, 2, -5); v.put('lamp', 7, 3, -6); v.box('clay', -8, 2, -7, -8, 3, -7); v.box('clay', -7, 2, -7, -7, 2, -7); return { ground: groundFrom(H), indoor: true }; },
  upper_room(v, R) { const H = terrain(v, R, { h: () => 2, top: () => 'plank', under: 'stone' }); interiorRoom(v, 2, 'plank', 'sandstone', { d: 10 }); v.box('plank', -6, 2, -6, 6, 2, -4); for (const x of [-5, -2, 1, 4]) v.put('lamp', x, 3, -5); return { ground: groundFrom(H), indoor: true, night: true }; },
  stable(v, R) {
    const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2, .2), top: (x, z) => inStage(x, z) ? 'hay' : 'grass' }); const g = groundFrom(H);
    for (let x = -9; x <= 9; x++) for (let y = 2; y < 8; y++) if (y < 7 || x % 2) v.put('plank', x, y, -7); for (const x of [-9, 9]) for (let z = -7; z <= 1; z++) for (let y = 2; y < 7; y++) if (z < -2 || y > 4) v.put('plank', x, y, z);
    v.box('plank', -9, 8, -7, 9, 8, -3); v.box('hay', -8, 2, -6, -5, 3, -5); v.box('hay', 5, 2, -6, 8, 2, -5); v.put('lamp', 7, 4, -6);
    house(v, -26, -16, g(-26, -16), 5, 5, 4); house(v, 20, -18, g(20, -18), 6, 4, 4); return { ground: g, night: true };
  },
  prison(v, R) { const H = terrain(v, R, { h: () => 2, top: () => 'stone', under: 'stone' }); interiorRoom(v, 2, 'stone', 'dark', { window: false, h: 8 }); for (let x = -2; x <= 2; x++) if (x % 2 === 0) v.box('iron', x, 5, -9, x, 6, -9); v.put('light', -1, 5, -9); v.put('light', 1, 5, -9); for (const x of [-8, 8]) v.box('iron', x, 3, -8, x, 5, -8); return { ground: groundFrom(H), indoor: true, dark: true }; },
  cave(v, R) {
    const H = terrain(v, R, { h: () => 2, top: () => 'rock', under: 'stone' });
    for (let a = 0; a < Math.PI; a += .04) for (let r = 12; r < 15; r++) for (let y = 0; y < 12; y++) { const x = Math.round(Math.cos(a) * r), z = Math.round(-Math.sin(a) * r * .8) + 2; const ry = y + Math.round(Math.sin(a * 3) * 2); if (ry < 10 + (a > 1.2 && a < 1.9 ? -6 : 0) || y < 3) v.put(hashStr(x + ':' + y + ':' + z) % 4 ? 'rock' : 'stone', x, 2 + y, z); }
    for (let x = -14; x <= 14; x++) for (let z = -10; z <= 0; z++) if (hashStr(x * 7 + ':' + z) % 3) v.put('rock', x, 13, z);
    return { ground: groundFrom(H), dark: true };
  },
  tomb(v, R) {
    const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2, .25) }); const g = groundFrom(H); scatter(v, R, 14, (x, z) => fruitTree(v, R, x, z, g(x, z)), (x, z) => inView(x, z) || (x > -4 && x < 14 && z < -2 && z > -16)); flowers(v, R, g, 50);
    for (let x = 1; x <= 12; x++) for (let z = -14; z <= -6; z++) { const h = 9 - Math.round(Math.abs(x - 6.5) * .6 + Math.max(0, z + 9) * 1.2); for (let y = 0; y < h; y++) if (!(x >= 5 && x <= 7 && z >= -9 && y < 4)) v.put('rock', x, 2 + y, z); }
    return { ground: g, tombDoor: new THREE.Vector3(6, 2, -5.6) };
  },
  bones(v, R) { const H = terrain(v, R, { h: (x, z) => backHills(x, z, 2, .5), top: (x, z) => vnoise(x * 1.5, z * 1.5) > -.3 ? 'sand' : 'dirt', under: 'sandstone' }); const g = groundFrom(H); rocks(v, R, g, 20); return { ground: g, sky: 0xb8c7d6 }; },
  heaven(v, R) { for (let x = -36; x <= 36; x++) for (let z = -36; z <= 14; z++) if (hashStr(x + ':' + z) % 9 || inStage(x, z)) v.put('cloud', x, 1, z); scatter(v, R, 40, (x, z) => v.put('cloud', x, 2, z)); return { ground: () => 2, sky: 0xfff3cf, glow: true }; },
  newcity(v, R) {
    const H = terrain(v, R, { h: () => 2, top: (x, z) => Math.abs(x) < 3 ? 'gold' : 'grass', under: 'marble' }); const g = groundFrom(H);
    for (let z = -40; z < 16; z++) { v.put('water', 0, 2, z); v.put('water', 1, 2, z); v.put('water', -1, 2, z); }
    cityWall(v, -20, 2, -34, 34, 9, 'gold', true); for (let x = -30; x <= 30; x += 6) if (x) for (let y = 0; y < 3; y++) v.put(['teal', 'purple', 'blue', 'red'][(x / 6 + 8) % 4 | 0], x, 4 + y, -20);
    for (const x of [-5, 5]) fruitTree(v, R, x, -10, 2); flowers(v, R, g, 60); return { ground: (x, z) => Math.abs(x) <= 1 ? 3 : g(x, z), sky: 0xd8ecff, glow: true };
  },
};
export const SET_NAMES = Object.keys(SETS);

// ---------------------------------------------------------------- characters
const SKINS = ['#e3b58c', '#d2a074', '#c48a5e', '#b07a52', '#9a6844', '#7f5537', '#e8c09a'];
const HAIRS = ['#2b1a0c', '#3d2614', '#1a1008', '#5a3417', '#24160c'];
const ROBES = ['#b84a3c', '#3c64b4', '#d9c49a', '#6a8a3c', '#8a5a2c', '#7a4a8c', '#c8a050', '#5a7a8a', '#a85a6a', '#e0d6c0', '#4a6a4a', '#9a7a5a'];
const ROLE = {
  man: {}, woman: { female: 1 }, boy: { scale: .78, nobeard: 1 }, girl: { female: 1, scale: .74 }, child: { scale: .62, nobeard: 1 }, baby: { baby: 1 },
  oldman: { hair: '#c8c8c8', beard: 1 }, oldwoman: { female: 1, hair: '#cfcfcf' }, king: { crown: 'gold', robe: '#6a2c8c', beard: 1, cape: '#8a1c1c' }, queen: { female: 1, crown: 'gold', robe: '#7a3c9c' },
  prophet: { beard: 1, hair: '#bdbdbd', robe: '#7a5a3a', staff: 1 }, priest: { robe: '#ece6d6', headcloth: '#ffffff', beard: 1, sash: '#3c64b4' }, highpriest: { robe: '#3c4ca4', headcloth: '#ffffff', beard: 1, sash: '#c8a040', breast: 1 },
  shepherd: { robe: '#c8aa74', headcloth: '#d8c49a', staff: 1, nobeard: 1 }, soldier: { helm: '#b07a2c', robe: '#a83c34' }, roman: { helm: '#9a9aa6', robe: '#b0342c', plume: 1 },
  giant: { scale: 2.6, helm: '#b07a2c', beard: 1, robe: '#96703c' }, angel: { robe: '#fffdf2', glow: 1, wings: 1, hair: '#e8c870', nobeard: 1 },
  jesus: { robe: '#f1ece0', sash: '#b03a2e', beard: 1, hair: '#4a2c14', skin: '#c48a5e' }, fisherman: { robe: '#4a74a4', headcloth: '#d8c49a' },
  pharaoh: { robe: '#f4efe0', nemes: 1, crown: 'nemes' }, egyptian: { robe: '#f0ead8', hair: '#111111', nobeard: 1 }, servant: { robe: '#bca37a' }, rich: { robe: '#6a2c8c', sash: '#c8a040', beard: 1 },
  beggar: { robe: '#8c8478', headcloth: '#8c8478' }, leper: { robe: '#9a948a', headcloth: '#9a948a' }, wiseman: { robe: '#3a4ca0', crown: 'turban', beard: 1, cape: '#c8a040' },
  devil: { shadow: 1 }, pharisee: { robe: '#2c4c8c', headcloth: '#f2f2f2', beard: 1, sash: '#d8b040' }, elder: { beard: 1, hair: '#c0c0c0', robe: '#6a5a4a' },
  mary: { female: 1, robe: '#3c64b4', headcloth: '#4a74c4', skin: '#c48a5e' }, disciple: { beard: 1 }, judge: { robe: '#5a4a8a', beard: 1, staff: 1 }, warrior: { helm: '#8a8a94', robe: '#6a5a3a', beard: 1 },
  philistine: { helm: '#b07a2c', robe: '#a8342c', beard: 1 }, babylonian: { robe: '#2c5ca4', crown: 'turban', beard: 1 }, persian: { robe: '#a8342c', crown: 'turban', beard: 1 },
  builder: {}, farmer: { headcloth: '#d8c49a' }, merchant: { robe: '#2c8a7a', sash: '#d8b040', beard: 1 }, taxman: { robe: '#7a2c5c', sash: '#d8b040', beard: 1, scale: .8 },
};
const GROUP = { crowd: { n: 14, roles: ['man', 'woman', 'child', 'oldman', 'man', 'woman', 'boy', 'girl'] }, army: { n: 10, roles: ['soldier'] }, romans: { n: 6, roles: ['roman'] }, disciples: { n: 11, roles: ['disciple'] }, family: { n: 5, roles: ['man', 'woman', 'boy', 'girl', 'oldwoman'] }, people: { n: 8, roles: ['man', 'woman', 'oldman', 'child'] }, angels: { n: 8, roles: ['angel'] }, priests: { n: 6, roles: ['priest'] }, shepherds: { n: 4, roles: ['shepherd'] }, israelites: { n: 12, roles: ['man', 'woman', 'child', 'oldman', 'boy'] }, egyptians: { n: 8, roles: ['egyptian'] }, philistines: { n: 8, roles: ['philistine'] }, workers: { n: 6, roles: ['builder', 'farmer'] }, guests: { n: 8, roles: ['man', 'woman', 'beggar', 'oldman'] }, children: { n: 6, roles: ['child', 'boy', 'girl'] } };

// Smooth, rounded characters: same rig as the blocky engine (s, head, armL, armR, legL, legR), so all actions still work.
const solidCache = new Map();
function solid(hex, rough = .78) { const k = hex + ':' + rough; if (!solidCache.has(k)) solidCache.set(k, stdMat({ color: hex, roughness: rough })); return solidCache.get(k); }
function fabric(hex) { const k = 'fab' + hex; if (!solidCache.has(k)) { const c = new THREE.Color(hex); solidCache.set(k, stdMat({ color: c, roughness: .9, map: clothTex() })); } return solidCache.get(k); }
function skinMat(hex) { const k = 'skin' + hex; if (!solidCache.has(k)) solidCache.set(k, stdMat({ color: hex, roughness: .58 })); return solidCache.get(k); }
function emissiveMat(hex, k = .6) { return stdMat({ color: hex, emissive: hex, emissiveIntensity: k, roughness: .6 }); }
function clothTex() { return makeTex('cloth', (g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 2) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, y, s, 1); } for (let x = 0; x < s; x += 2) { g.fillStyle = 'rgba(0,0,0,.035)'; g.fillRect(x, 0, 1, s); } }, 32); }
function part(w, h, d, m, x, y, z) { const o = new THREE.Mesh(softBox, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
function pivot(x, y, z, ...kids) { const p = new THREE.Group(); p.position.set(x, y, z); kids.forEach(k => p.add(k)); return p; }
const latheCache = new Map();
function lathe(key, pts, segs = 28) { if (!latheCache.has(key)) { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs); g.computeVertexNormals(); SHARED.add(g); latheCache.set(key, g); } return latheCache.get(key); }
const halfSphere = new THREE.SphereGeometry(.5, 24, 14, 0, Math.PI * 2, 0, Math.PI * .58); SHARED.add(halfSphere);
const hoodGeo = new THREE.SphereGeometry(.5, 24, 16, 0, Math.PI * 2, 0, Math.PI * .72); SHARED.add(hoodGeo);
const torusGeo = new THREE.TorusGeometry(.5, .12, 10, 32); SHARED.add(torusGeo);
const capeGeo = new THREE.CylinderGeometry(.3, .44, 1.15, 20, 1, true, Math.PI * .62, Math.PI * .76); SHARED.add(capeGeo);
function wingGeo() {
  if (latheCache.has('wing')) return latheCache.get('wing');
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.25, .35, .55, .75, .42, 1.15); sh.bezierCurveTo(.34, .9, .3, .8, .22, .72); sh.bezierCurveTo(.26, .6, .2, .45, .12, .38); sh.bezierCurveTo(.12, .25, .06, .12, 0, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 3, curveSegments: 16 }); g.center(); SHARED.add(g); latheCache.set('wing', g); return g;
}

function makePerson(name, roleName) {
  const base = ROLE[roleName] || (warn('unknown role ' + roleName), {});
  const R = rng(hashStr(name + '|' + roleName));
  const o = Object.assign({ skin: SKINS[R() * SKINS.length | 0], hair: HAIRS[R() * HAIRS.length | 0], robe: ROBES[R() * ROBES.length | 0], beard: R() < .35 }, base);
  if (o.nobeard || o.female) o.beard = false; if (o.shadow) { o.skin = '#2a2230'; o.robe = '#1c1824'; o.hair = '#111'; o.eye = '#d03030'; }
  if (o.baby) return makeBaby(o);
  const root = new THREE.Group(), s = new THREE.Group(); root.add(s);
  const skin = o.shadow ? solid('#2a2230', .9) : skinMat(o.skin), robe = o.glow ? emissiveMat(o.robe, .25) : fabric(o.robe), hair = solid(o.hair, .7), sandal = solid(o.shadow ? '#111' : '#5a3a22', .8);
  const short = !!o.helm, female = !!o.female;
  // body: one smooth robe from shoulders to ankles (a short tunic for soldiers)
  const robePts = short ? [[.0, .5], [.25, .5], [.27, .62], [.24, .9], [.23, 1.12], [.25, 1.3], [.23, 1.43], [.13, 1.53], [0, 1.55]]
    : [[0, .06], [.31, .06], [.32, .1], [.27, .45], [.23, .8], [.215, .98], [.235, 1.2], female ? [.22, 1.3] : [.25, 1.32], [.22, 1.44], [.12, 1.53], [0, 1.55]];
  const body = mesh(lathe(short ? 'tunic' : female ? 'robeF' : 'robeM', robePts), robe, 1, 1, .74); s.add(body);
  s.add(caps(.07, .2, skin, 0, 1.56, 0)); // neck
  if (short) { const legSkin = skin; s.userData.shortLegs = legSkin; }
  // head
  const headP = pivot(0, 1.52, 0); const H = new THREE.Group(); H.position.y = .27; headP.add(H);
  H.add(ellip(.47, .53, .5, skin));
  if (!o.helm && !o.headcloth && !o.nemes) { H.add(ellip(.1, .14, .07, skin, .235, -.01, 0)); H.add(ellip(.1, .14, .07, skin, -.235, -.01, 0)); }
  const white = solid('#f8f6f0', .3), pupil = o.eye ? emissiveMat(o.eye, 1) : solid('#4a2e1a', .25), brow = solid(o.hair === '#c8c8c8' || o.hair === '#cfcfcf' || o.hair === '#bdbdbd' || o.hair === '#c0c0c0' ? '#a8a8a8' : o.hair, .8);
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(sx * .088, .045, .21); e.rotation.y = sx * .32; e.scale.setScalar(.82); H.add(e);
    e.add(ellip(.1, .112, .06, white, 0, 0, 0)); e.add(ellip(.06, .074, .03, pupil, 0, -.008, .026)); e.add(ball(.024, emissiveMat('#ffffff', .6), .016, .018, .04));
    const b = caps(.013, .1, brow, 0, .09, .015); b.rotation.z = Math.PI / 2 + sx * .12; e.add(b);
  }
  H.add(ellip(.075, .085, .1, skin, 0, -.035, .245)); // nose
  H.add(ellip(.09, .025, .03, solid('#8a4a3c', .5), 0, -.13, .218)); // mouth
  if (female) { const blush = stdMat({ color: '#e08a80', transparent: true, opacity: .35, roughness: .8 }); H.add(ellip(.07, .045, .02, blush, .13, -.07, .2), ellip(.07, .045, .02, blush, -.13, -.07, .2)); }
  // hair, beard, headwear
  const capC = o.headcloth || o.helm || (o.nemes ? '#e8c040' : null);
  if (!capC) {
    const hc = mesh(halfSphere, hair, .53, .58, .55, 0, .02, -.02); hc.rotation.x = -.42; H.add(hc);
    if (female) { H.add(caps(.2, .62, hair, 0, -.2, -.13)); H.add(ellip(.2, .5, .22, hair, .2, -.12, -.06), ellip(.2, .5, .22, hair, -.2, -.12, -.06)); }
  }
  if (o.beard) { H.add(ellip(.36, .32, .26, hair, 0, -.19, .12)); const mu = caps(.035, .2, hair, 0, -.1, .225); mu.rotation.z = Math.PI / 2; H.add(mu); }
  if (o.headcloth) {
    const cm = fabric(o.headcloth); const hood = mesh(hoodGeo, cm, .58, .6, .6, 0, .03, -.03); hood.rotation.x = -.55; H.add(hood);
    H.add(mesh(lathe('drape', [[.0, -.05], [.27, -.04], [.3, -.25], [.34, -.48], [0, -.5]]), cm, 1, 1, .85, 0, 0, -.05));
    if (o.headcloth !== o.robe) { const band = mesh(torusGeo, solid('#8a6a3a', .6), .56, .56, .58, 0, .1, 0); band.rotation.x = Math.PI / 2 + .3; H.add(band); }
  }
  if (o.helm) {
    const hm = mat(o.helm === '#9a9aa6' ? 'iron' : 'bronze'); const hl = mesh(halfSphere, hm, .56, .6, .58, 0, .04, -.01); hl.rotation.x = -.2; H.add(hl);
    H.add(ellip(.03, .2, .05, hm, 0, -.03, .27));
    if (o.plume) { const pl = ellip(.08, .3, .5, solid('#c02020', .9), 0, .34, -.04); H.add(pl); }
  }
  if (o.nemes) {
    const nm = stdMat({ map: makeTex('nemes', (g, sz) => { for (let y = 0; y < sz; y += 4) { g.fillStyle = (y / 4) % 2 ? '#2c4ca4' : '#e8c040'; g.fillRect(0, y, sz, 4); } }, 32), roughness: .45, metalness: .3 });
    const hood = mesh(hoodGeo, nm, .6, .62, .62, 0, .03, -.03); hood.rotation.x = -.5; H.add(hood);
    H.add(mesh(lathe('nemesDrape', [[0, -.05], [.27, -.04], [.36, -.35], [.4, -.55], [0, -.56]]), nm, 1, 1, .7, 0, 0, -.04));
    const cob = caps(.03, .14, mat('gold'), 0, .27, .27); H.add(cob);
  }
  if (o.crown === 'gold') {
    const cm = mat('gold'); H.add(mesh(lathe('crown', [[.27, 0], [.28, .1], [.265, .1], [.255, 0]], 32), cm, 1, 1, 1, 0, .2, 0));
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; H.add(mesh(coneGeo, cm, .07, .12, .07, Math.sin(a) * .27, .35, Math.cos(a) * .27)); H.add(ball(.04, mat('red'), Math.sin(a) * .28, .25, Math.cos(a) * .28)); }
  }
  if (o.crown === 'turban') { const tm = fabric(o.cape || '#e8e0c8'); for (let i = 0; i < 3; i++) { const t = mesh(torusGeo, tm, .5 - i * .08, .5 - i * .08, .5 - i * .08, 0, .18 + i * .07, -.01); t.rotation.x = Math.PI / 2; H.add(t); } H.add(ellip(.3, .2, .3, tm, 0, .3, 0)); H.add(ball(.07, mat('gold'), 0, .24, .25)); }
  if (o.glow) { const halo = new THREE.Mesh(torusGeo, emissiveMat('#ffe58a', 1.6)); halo.scale.setScalar(.5); halo.rotation.x = Math.PI / 2 - .25; halo.position.set(0, .42, -.08); H.add(halo); }
  // arms: sleeve + hand
  const sleeve = robe;
  const arm = sx => pivot(sx * .29, 1.43, 0, caps(.085, .5, sleeve, 0, -.22, 0), ball(.15, skin, 0, -.52, .01));
  const armL = arm(1), armR = arm(-1);
  // legs: mostly under the robe; feet show
  const legM = short ? skin : robe;
  const leg = sx => pivot(sx * .11, .75, 0, caps(.09, .72, legM, 0, -.36, 0), ellip(.15, .09, .28, sandal, 0, -.71, .06));
  const legL = leg(1), legR = leg(-1);
  s.add(headP, armL, armR, legL, legR);
  if (o.sash) { const sm = solid(o.sash, .6); const sa = mesh(torusGeo, sm, .44, .44, .33, 0, .96, 0); sa.rotation.x = Math.PI / 2; s.add(sa); s.add(ellip(.08, .25, .05, sm, .12, .8, .17)); }
  if (o.breast) { const bp = part(.26, .26, .04, mat('gold'), 0, 1.22, .19); s.add(bp); for (let i = 0; i < 4; i++) s.add(ball(.05, mat(['red', 'blue', 'teal', 'purple'][i]), -.06 + (i % 2) * .12, 1.27 - (i >> 1) * .1, .215)); }
  if (o.cape) { const c = mesh(capeGeo, fabric(o.cape), 1, 1, 1, 0, .98, -.02); c.material.side = THREE.DoubleSide; s.add(c); }
  if (o.helm && !o.glow) { s.add(mesh(lathe('cuirass', [[0, .92], [.25, .92], [.26, 1.15], [.25, 1.38], [.15, 1.48], [0, 1.5]]), mat('bronze'), 1.04, 1, .8)); s.add(ellip(.26, .14, .22, mat('bronze'), .27, 1.42, 0), ellip(.26, .14, .22, mat('bronze'), -.27, 1.42, 0)); }
  if (o.wings) {
    const wm = emissiveMat('#fffbf0', .45); const wg = wingGeo();
    const wl = pivot(.12, 1.32, -.18), wr = pivot(-.12, 1.32, -.18);
    const a = new THREE.Mesh(wg, wm); a.castShadow = true; a.scale.set(1.25, 1.25, 1); a.position.set(.28, .2, -.06); a.rotation.set(.25, -.5, -.25); wl.add(a);
    const b = new THREE.Mesh(wg, wm); b.castShadow = true; b.scale.set(-1.25, 1.25, 1); b.position.set(-.28, .2, -.06); b.rotation.set(.25, .5, .25); wr.add(b);
    wl.rotation.z = -.3; wr.rotation.z = .3; s.add(wl, wr); root.userData.wings = [wl, wr];
  }
  if (o.glow) { const l = new THREE.PointLight(0xfff1c0, 3, 6); l.position.y = 1.4; s.add(l); }
  let staff = null; if (o.staff) { staff = new THREE.Group(); const sm = BARK(); staff.add(mesh(new THREE.CylinderGeometry(.035, .045, 2.05, 7), sm, 1, 1, 1, 0, -.2, .07)); const hook = mesh(new THREE.TorusGeometry(.12, .035, 6, 14, Math.PI * 1.2), sm, 1, 1, 1, .09, .82, .07); staff.add(hook); armR.add(staff); }
  s.scale.setScalar(o.scale || 1);
  return { root, s, head: headP, armL, armR, legL, legR, kind: 'person', scale: o.scale || 1, o };
}
function makeBaby(o) {
  const root = new THREE.Group(), s = new THREE.Group(); root.add(s);
  const wrap = fabric('#efe9da'); const b = caps(.13, .48, wrap, 0, .13, 0); b.rotation.z = Math.PI / 2; s.add(b);
  const head = pivot(.28, .17, 0, ball(.22, skinMat(o.skin)), ellip(.24, .16, .24, fabric('#efe9da'), -.03, .04, 0));
  head.add(ball(.03, solid('#20140c', .2), .07, .02, .09), ball(.03, solid('#20140c', .2), .07, .02, -.09)); s.add(head);
  return { root, s, head, kind: 'baby', scale: 1, o };
}
const ANIMAL = {
  sheep: { body: '#ecece4', head: '#3c322c', w: .9, h: .55, d: .55, leg: .38, hs: .3 }, ram: { body: '#e4dcc8', head: '#3c322c', w: .95, h: .6, d: .6, leg: .4, hs: .32, horns: 1 },
  goat: { body: '#6a5444', head: '#5a4434', w: .85, h: .5, d: .45, leg: .42, hs: .28, horns: 1 }, lamb: { body: '#f6f6f0', head: '#e8ddd0', w: .6, h: .38, d: .38, leg: .28, hs: .24 },
  cow: { body: '#8a5a3a', head: '#7a4a2a', w: 1.5, h: .8, d: .7, leg: .6, hs: .42 }, fatcow: { body: '#b07a4a', head: '#9a6a3a', w: 1.6, h: 1.0, d: .9, leg: .55, hs: .45 }, thincow: { body: '#7a6a5a', head: '#6a5a4a', w: 1.5, h: .45, d: .4, leg: .7, hs: .36 },
  ox: { body: '#6a4a3a', head: '#5a3a2a', w: 1.6, h: .85, d: .75, leg: .6, hs: .44, horns: 1 }, camel: { body: '#c8a06a', head: '#b8905a', w: 1.5, h: .7, d: .6, leg: 1.1, hs: .32, neck: 1.0, hump: 1 },
  donkey: { body: '#8a8278', head: '#7a7268', w: 1.1, h: .6, d: .45, leg: .6, hs: .32, ears: 1, neck: .4 }, horse: { body: '#6a4a2c', head: '#5a3a1c', w: 1.5, h: .75, d: .5, leg: .9, hs: .36, neck: .6 },
  lion: { body: '#d0a050', head: '#c89040', w: 1.4, h: .7, d: .6, leg: .55, hs: .55, mane: '#8a5420' }, dog: { body: '#9a7a5a', head: '#8a6a4a', w: .8, h: .4, d: .32, leg: .36, hs: .28 },
  pig: { body: '#e4a4a0', head: '#d89490', w: .9, h: .5, d: .5, leg: .26, hs: .34 }, bear: { body: '#5a3a24', head: '#4a2a14', w: 1.3, h: .8, d: .7, leg: .5, hs: .45 },
  calf: { body: '#e8c040', head: '#e0b030', w: 1.1, h: .6, d: .5, leg: .55, hs: .36, gold: 1 }, dragon: { body: '#3a7a4a', head: '#2a6a3a', w: 2.2, h: .8, d: .8, leg: .5, hs: .6, neck: 1.2, tail: 1 },
};

const ANIMAL_EXTRA = { sheep: { wool: 1 }, ram: { wool: 1 }, lamb: { wool: 1 } };
function makeAnimal(name, kind) {
  if (['dove', 'raven', 'bird', 'eagle', 'quail'].includes(kind)) return makeBird(kind);
  if (['fish', 'bigfish', 'whale'].includes(kind)) return makeFish(kind);
  if (['snake', 'serpent'].includes(kind)) return makeSnake();
  if (kind === 'frog') { const root = new THREE.Group(), s = new THREE.Group(); root.add(s); const fm = solid('#4a9a3a', .4); s.add(ellip(.38, .22, .42, fm, 0, .12, 0)); for (const sx of [-1, 1]) { s.add(ball(.13, fm, sx * .1, .25, .1)); s.add(ball(.07, solid('#111', .2), sx * .11, .28, .15)); s.add(ellip(.12, .08, .22, fm, sx * .18, .05, -.08)); } return { root, s, head: s, legs: [], kind: 'animal', a: { leg: .1 } }; }
  const a = ANIMAL[kind]; const ex = ANIMAL_EXTRA[kind] || {}; const root = new THREE.Group(), s = new THREE.Group(); root.add(s);
  const bm = a.gold ? mat('gold') : fabric(a.body), hm = a.gold ? mat('gold') : solid(a.head, .75);
  const legs = []; const by = a.leg + a.h / 2;
  if (ex.wool) { const R = rng(hashStr(name)); s.add(ellip(a.d * 1.1, a.h * 1.15, a.w * 1.1, bm, 0, by, 0)); for (let i = 0; i < 12; i++) { const u = R() * 6.28, v = R() * 1.4 - .3; s.add(ball(a.h * (.55 + R() * .2), bm, Math.cos(u) * Math.cos(v) * a.d * .45, by + Math.sin(v) * a.h * .45, Math.sin(u) * Math.cos(v) * a.w * .45)); } }
  else s.add(ellip(a.d * 1.05, a.h * 1.18, a.w * 1.12, bm, 0, by, 0));
  for (const [x, z] of [[a.d / 2 - .1, a.w / 2 - .14], [-a.d / 2 + .1, a.w / 2 - .14], [a.d / 2 - .1, -a.w / 2 + .14], [-a.d / 2 + .1, -a.w / 2 + .14]]) {
    const lr = Math.min(.09, .05 + a.leg * .05); const l = pivot(x, a.leg + .05, z, caps(lr, a.leg + .1, hm, 0, -a.leg / 2, 0), ellip(lr * 2.3, .07, lr * 2.6, solid(a.gold ? '#c8a030' : '#2a221c', .7), 0, -a.leg + .02, .02)); legs.push(l); s.add(l);
  }
  const nk = a.neck || 0; const head = pivot(0, a.leg + a.h * .8 + nk * .7, a.w / 2 + .1 + nk * .25);
  if (nk) { const n = caps(.13 + a.hs * .12, nk + .3, bm, 0, a.leg + a.h * .55 + nk / 2, a.w / 2 + nk * .12); n.rotation.x = .35; s.add(n); }
  const hs = a.hs; head.add(ellip(hs * .95, hs * 1.0, hs * 1.15, hm, 0, 0, hs * .25)); head.add(ellip(hs * .7, hs * .62, hs * .8, hm, 0, -hs * .18, hs * .75));
  head.add(ball(hs * .1, solid('#1a1410', .25), 0, -hs * .1, hs * 1.15));
  for (const sx of [-1, 1]) { head.add(ball(hs * .2, solid('#ffffff', .3), sx * hs * .32, hs * .16, hs * .68)); head.add(ball(hs * .13, solid('#120c08', .15), sx * hs * .34, hs * .17, hs * .77)); }
  if (a.mane) { const mm = fabric(a.mane); head.add(ellip(hs * 1.9, hs * 1.85, hs * 1.1, mm, 0, 0, -hs * .15)); s.add(caps(.06, .8, mm, 0, by + .2, -a.w / 2 - .2)); }
  if (a.horns) { const hm2 = solid('#d8ccb0', .5); for (const sx of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(hs * .32, hs * .09, 8, 16, Math.PI * 1.3), hm2, 1, 1, 1, sx * hs * .4, hs * .35, 0); h.rotation.y = Math.PI / 2; h.rotation.z = sx * .4; head.add(h); } }
  const earL = a.ears ? .32 : .14; for (const sx of [-1, 1]) { const e = ellip(.08, earL, .05, hm, sx * hs * .42, hs * .42, -hs * .05); e.rotation.z = sx * -.5; head.add(e); }
  if (a.hump) s.add(ellip(a.d * .7, .7, a.w * .4, bm, 0, a.leg + a.h + .08, -.05));
  if (a.tail) { const t = caps(.22, 1.6, bm, 0, a.leg + a.h * .4, -a.w / 2 - .6); t.rotation.x = -1.2; s.add(t); }
  else { const t = caps(.04, .4, hm, 0, by + a.h * .1, -a.w / 2 - .05); t.rotation.x = .5; s.add(t); }
  s.add(head); return { root, s, head, legs, kind: 'animal', a };
}
function makeBird(kind) {
  const root = new THREE.Group(), s = new THREE.Group(); root.add(s);
  const c = kind === 'raven' ? '#1c1c22' : kind === 'quail' ? '#8a6a4a' : kind === 'eagle' ? '#5a3a1c' : kind === 'dove' ? '#ffffff' : '#7a8aa0';
  const m = kind === 'dove' ? emissiveMat('#ffffff', .25) : solid(c, .7);
  s.add(ellip(.24, .22, .44, m, 0, 0, 0)); s.add(ball(.18, m, 0, .1, .22)); s.add(mesh(coneGeo, solid('#e8a030', .5), .06, .12, .06, 0, .08, .34).rotateX(Math.PI / 2));
  s.add(ball(.04, solid('#111', .2), .07, .13, .28), ball(.04, solid('#111', .2), -.07, .13, .28)); s.add(ellip(.16, .04, .22, m, 0, .02, -.26));
  const wl = pivot(.1, .05, 0, ellip(.42, .05, .26, m, .2, 0, 0)), wr = pivot(-.1, .05, 0, ellip(.42, .05, .26, m, -.2, 0, 0)); s.add(wl, wr);
  return { root, s, head: s, wings: [wl, wr], kind: 'bird', flying: true };
}
function makeFish(kind) {
  const big = kind !== 'fish'; const root = new THREE.Group(), s = new THREE.Group(); root.add(s);
  const L = big ? 7 : .5, Hh = big ? 2.6 : .2, W = big ? 2.4 : .14; const m = big ? stdMat({ color: '#3a5a7a', roughness: .35, metalness: .1 }) : stdMat({ color: '#9ab0c0', roughness: .3, metalness: .4 });
  s.add(ellip(W, Hh, L, m)); s.add(ellip(W * .9, Hh * .5, L * .8, solid('#d8dde2', .4), 0, -Hh * .22, .02));
  const tail = pivot(0, 0, -L / 2 + L * .05); const fin = mesh(coneGeo, m, W * .2, L * .3, Hh * 1.1, 0, 0, -L * .12); fin.rotation.x = Math.PI / 2; tail.add(fin); s.add(tail);
  for (const sx of [-1, 1]) { s.add(ball(Hh * .16, solid('#f4f4f0', .2), sx * W * .42, Hh * .15, L * .33)); s.add(ball(Hh * .09, solid('#111', .15), sx * W * .47, Hh * .16, L * .35)); }
  if (big) s.add(ellip(W * .8, .2, L * .25, solid('#7a2a3a', .6), 0, -Hh * .12, L * .4));
  return { root, s, head: s, tail, kind: 'fish', big };
}
function makeSnake() {
  const root = new THREE.Group(), s = new THREE.Group(); root.add(s); const segs = [];
  for (let i = 0; i < 9; i++) { const r = .17 - i * .012; const p = ball(r, solid(i % 2 ? '#5a7a2a' : '#6f8f34', .45), 0, r * .45, -i * .15); s.add(p); segs.push(p); }
  const hm = solid('#4a6a1a', .45); s.add(ellip(.2, .13, .26, hm, 0, .09, .17)); s.add(ball(.04, emissiveMat('#e8d040', .6), .06, .14, .25), ball(.04, emissiveMat('#e8d040', .6), -.06, .14, .25));
  return { root, s, head: s, segs, kind: 'snake' };
}
const ANIMAL_KINDS = new Set([...Object.keys(ANIMAL), 'dove', 'raven', 'bird', 'eagle', 'quail', 'fish', 'bigfish', 'whale', 'snake', 'serpent', 'frog']);

// ---------------------------------------------------------------- props
// Each prop builder returns a Group; placement is decided by the director. kind: big|center|hand|ground|sky
const P = {};
function vg(fn, scale = .5) { const v = new Vox(); fn(v); return v.build({ scale }); }
P.ark = { k: 'big', f: () => {
    const g = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(-7.2, 1.7); sh.quadraticCurveTo(-6.4, .05, -4.6, 0); sh.lineTo(4.6, 0); sh.quadraticCurveTo(6.4, .05, 7.2, 1.7); sh.lineTo(7.4, 3.1); sh.lineTo(-7.4, 3.1); sh.closePath();
    const hull = new THREE.ExtrudeGeometry(sh, { depth: 3.8, bevelEnabled: true, bevelThickness: .25, bevelSize: .2, bevelSegments: 3, curveSegments: 18 }); hull.translate(0, 0, -1.9); g.add(mesh(hull, woodMat('#8a6038'), 1, 1, 1));
    g.add(blk(9.5, 2.1, 3.4, woodMat('#9a7046'), 0, 4.15, 0));
    const roof = new THREE.Shape(); roof.moveTo(-5.3, 0); roof.lineTo(0, 1.4); roof.lineTo(5.3, 0); roof.closePath(); const rg = new THREE.ExtrudeGeometry(roof, { depth: 4.2, bevelEnabled: true, bevelThickness: .1, bevelSize: .1, bevelSegments: 2 }); rg.translate(0, 0, -2.1); g.add(mesh(rg, woodMat('#6e4a2a'), 1, 1, 1, 0, 5.2, 0));
    g.add(blk(1.5, 1.7, .2, darkGlass(), -.5, 4, 1.75)); for (const x of [-3.6, 2.2, 3.6]) g.add(blk(.6, .5, .12, darkGlass(), x, 4.6, 1.72));
    const rail = woodMat('#5e3e22'); g.add(blk(14.6, .18, .25, rail, 0, 3.25, 2.05), blk(14.6, .18, .25, rail, 0, 3.25, -2.05));
    return g; }, _old: () => vg(v => { for (let x = -14; x <= 14; x++) { const t = Math.abs(x) > 11 ? Math.abs(x) - 11 : 0; for (let y = t; y < 6; y++) for (const z of [-4 + Math.floor(t / 2), 4 - Math.floor(t / 2)]) v.put('plank', x, y, z); v.box('log', x, t, -3 + Math.floor(t / 2), x, t, 3 - Math.floor(t / 2)); } v.box('plank', -8, 6, -3, 8, 9, 3); v.box('log', -9, 10, -4, 9, 10, 4); v.box('black', -2, 6, 4, 1, 8, 4); v.put('black', 4, 8, 4); v.put('black', -6, 8, 4); }, .5) };
P.arkframe = { k: 'big', f: () => vg(v => { for (let x = -14; x <= 14; x += 2) { for (let y = 0; y < 5; y++) { v.put('log', x, y, -4); v.put('log', x, y, 4); } } v.box('log', -14, 0, -3, 14, 0, 3); v.box('plank', -14, 1, 4, 2, 3, 4); }, .5) };
P.boat = { k: 'center', f: () => smoothBoat(1, false), _old: () => vg(v => { for (let x = -6; x <= 6; x++) { const w = Math.abs(x) > 4 ? 1 : 2; v.box('plank', x, 0, -w, x, 0, w); v.put('plank', x, 1, -w - (Math.abs(x) > 4 ? 0 : 1)); v.put('plank', x, 1, w + (Math.abs(x) > 4 ? 0 : 1)); } v.box('plank', 7, 1, 0, 7, 2, 0); v.box('log', 0, 1, 0, 0, 10, 0); v.box('white', 1, 4, 0, 5, 9, 0); }, .5), deck: .6 };
P.ship = { k: 'center', f: () => smoothBoat(1.7, true), _old: () => vg(v => { for (let x = -10; x <= 10; x++) { const w = Math.abs(x) > 7 ? 2 : 3; v.box('plank', x, 0, -w, x, 0, w); for (let y = 1; y <= 2; y++) { v.put('plank', x, y, -w - 1); v.put('plank', x, y, w + 1); } } v.box('plank', 11, 1, -1, 12, 3, 1); v.box('log', 0, 1, 0, 0, 16, 0); v.box('white', 1, 5, -4, 1, 14, 4); }, .5), deck: .6 };
P.tower = { k: 'big', f: () => vg(v => { for (let y = 0; y < 30; y++) { const r = Math.max(2, 8 - (y / 4 | 0)); for (let a = -r; a <= r; a++) { v.put(y % 4 === 3 ? 'sandstone' : 'brick', a, y, -r); v.put('brick', a, y, r); v.put('brick', -r, y, a); v.put('brick', r, y, a); } } }, .5), grow: true };
P.ladder = { k: 'big', f: () => vg(v => { for (let i = 0; i < 40; i++) { v.box('glow', -2, i, -i, 2, i, -i); } }, .5) };
P.altar = { k: 'center', f: () => vg(v => { v.box('stone', -2, 0, -2, 2, 2, 2); v.box('log', -2, 3, -1, 2, 3, -1); v.box('log', -2, 3, 1, 2, 3, 1); }, .35) };
P.altars = { k: 'center', f: () => { const g = new THREE.Group(); const a = P.altar.f(), b = P.altar.f(); a.position.x = -4; b.position.x = 4; g.add(a, b); return g; } };
P.tent = { k: 'big', f: () => {
    const g = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(-2.7, 0); sh.quadraticCurveTo(-1.2, 1.4, 0, 2.7); sh.quadraticCurveTo(1.2, 1.4, 2.7, 0); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 2, curveSegments: 12 }); geo.translate(0, 0, -1.7);
    g.add(mesh(geo, tentMat(), 1, 1, 1)); const door = new THREE.Shape(); door.moveTo(-.7, 0); door.lineTo(0, 1.5); door.lineTo(.7, 0); door.closePath(); g.add(mesh(new THREE.ShapeGeometry(door), darkGlass(), 1, 1, 1, 0, .02, 1.8));
    for (const x of [-2.9, 2.9]) for (const z of [-1.6, 1.6]) g.add(mesh(cylGeo, mat('log'), .08, .5, .08, x, .25, z));
    return g; }, _old: () => vg(v => { for (let i = 0; i < 5; i++) for (let z = -3; z <= 3; z++) { v.put('wool', -5 + i, i, z); v.put('wool', 5 - i, i, z); } v.box('tan', 0, 5, -3, 0, 5, 3); v.box('black', -1, 0, 3, 1, 2, 3); }, .5) };
P.tents = { k: 'big', f: () => { const g = new THREE.Group(); for (const [x, z] of [[-8, 0], [0, -4], [8, 0]]) { const t = P.tent.f(); t.position.set(x, 0, z); g.add(t); } return g; } };
P.well = { k: 'center', f: () => { const g = new THREE.Group(); g.add(mesh(lathe('well', [[.55, 0], [.9, 0], [.92, .75], [.86, .82], [.6, .82], [.55, .6]], 32), mat('stone'), 1, 1, 1)); g.add(mesh(cylGeo, mat('water'), 1.1, .02, 1.1, 0, .55, 0)); for (const x of [-.85, .85]) g.add(mesh(cylGeo, mat('log'), .1, 1.6, .1, x, 1.5, 0)); const bar = mesh(cylGeo, mat('log'), .08, 1.9, .08, 0, 2.2, 0); bar.rotation.z = Math.PI / 2; g.add(bar); g.add(mesh(cylGeo, mat('brown'), .02, .9, .02, 0, 1.75, 0), potJar('wood', null).translateY(1.2).translateX(0)); return g; }, _old: () => vg(v => { v.shell('stone', -2, 0, -2, 2, 1, 2); v.box('water', -1, 0, -1, 1, 0, 1); v.box('log', -2, 2, 0, -2, 4, 0); v.box('log', 2, 2, 0, 2, 4, 0); v.box('log', -2, 5, 0, 2, 5, 0); }, .4) };
P.pit = { k: 'center', f: () => vg(v => { v.shell('rock', -3, 0, -3, 3, 0, 3); v.box('black', -2, 0, -2, 2, 0, 2); }, .4) };
P.tree = { k: 'big', f: () => { const t = smoothTree(rng(11), 8, 'leaves'); t.scale.setScalar(.85); return t; }, _old: () => vg(v => { v.box('log', 0, 0, 0, 0, 9, 0); v.box('log', 1, 0, 0, 1, 6, 0); for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) for (let y = 8; y < 12; y++) if (x * x + z * z + (y - 10) * (y - 10) * 2 < 28) v.put('leaves', x, y, z); }, .5), grow: true };
P.fruittree = { k: 'big', f: () => { const t = smoothTree(rng(12), 7, 'leaves', true); return t; }, _old: () => vg(v => { v.box('log', 0, 0, 0, 0, 9, 0); for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) for (let y = 8; y < 12; y++) if (x * x + z * z + (y - 10) * (y - 10) * 2 < 28) v.put((x * 7 + z * 3 + y) % 9 === 0 ? 'flowerR' : 'leaves', x, y, z); }, .5) };
P.sycamore = { k: 'big', seat: new THREE.Vector3(.8, 4.2, .6), f: () => { const t = smoothTree(rng(13), 6, 'olive'); t.scale.set(1.25, .9, 1.25); return t; }, _old: () => vg(v => { v.box('log', 0, 0, 0, 1, 6, 1); v.box('log', 2, 6, 0, 4, 6, 0); for (let x = -6; x <= 8; x++) for (let z = -5; z <= 5; z++) for (let y = 7; y < 11; y++) if ((x - 1) ** 2 + z * z + (y - 9) ** 2 * 2 < 34) v.put('leaves', x, y, z); }, .5), seat: new THREE.Vector3(1.6, 3.6, 1.2) };
P.vine = { k: 'big', f: () => vg(v => { v.box('log', 0, 0, 0, 0, 4, 0); v.box('darkleaves', -3, 4, -1, 3, 5, 1); }, .5), grow: true };
P.mustard = { k: 'big', f: () => P.tree.f(), grow: true };
P.bush = { k: 'center', f: () => { const g = new THREE.Group(); const R = rng(21); for (let i = 0; i < 7; i++) { const b = mesh(blobGeo, LEAF('darkleaves'), .9 + R() * .5, .8 + R() * .4, .9 + R() * .5, (R() - .5) * 1.6, .55 + R() * .5, (R() - .5) * 1.2); g.add(b); } return g; }, _old: () => vg(v => { for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = 0; y < 3; y++) if (x * x + z * z + y * y < 7) v.put('darkleaves', x, y, z); }, .4) };
P.tablets = { k: 'hand', f: () => { const g = new THREE.Group(); g.add(part(.28, .4, .06, mat('stone'), -.16, 0, 0), part(.28, .4, .06, mat('stone'), .16, 0, 0)); return g; } };
P.staff = { k: 'hand', f: () => part(.07, 2, .07, mat('log'), 0, 0, 0) };
P.scroll = { k: 'hand', f: () => { const g = new THREE.Group(); g.add(part(.4, .26, .03, mat('white'), 0, 0, 0), part(.06, .32, .06, mat('log'), -.22, 0, 0), part(.06, .32, .06, mat('log'), .22, 0, 0)); return g; } };
P.lamp = { k: 'hand', f: () => { const g = new THREE.Group(); g.add(mesh(lathe('lamp', [[0, -.05], [.1, -.04], [.12, .02], [.06, .06], [0, .06]]), mat('clay'), 1, 1, 1.4)); g.add(ellip(.06, .12, .06, mat('flame'), .1, .1, 0)); const l = new THREE.PointLight(0xffc070, 1.8, 4.5); l.position.y = .3; g.add(l); return g; }, _old: () => { const g = new THREE.Group(); g.add(part(.2, .1, .14, mat('clay'), 0, 0, 0), part(.06, .1, .06, mat('flame'), .08, .1, 0)); const l = new THREE.PointLight(0xffc070, 1.6, 4); l.position.y = .3; g.add(l); return g; } };
P.torch = { k: 'hand', f: () => { const g = new THREE.Group(); g.add(part(.07, .7, .07, mat('log'), 0, 0, 0), part(.14, .18, .14, mat('fire'), 0, .4, 0)); const l = new THREE.PointLight(0xff9040, 2, 6); l.position.y = .5; g.add(l); return g; } };
P.sword = { k: 'hand', f: () => { const g = new THREE.Group(); g.add(part(.06, .9, .02, mat('iron'), 0, .3, 0), part(.24, .05, .05, mat('bronze'), 0, -.15, 0)); return g; } };
P.spear = { k: 'hand', f: () => { const g = new THREE.Group(); g.add(part(.06, 2.4, .06, mat('log'), 0, .5, 0), part(.12, .3, .06, mat('iron'), 0, 1.8, 0)); return g; } };
P.sling = { k: 'hand', f: () => part(.04, .6, .04, mat('brown'), 0, -.2, 0) };
P.trumpet = { k: 'hand', f: () => { const g = new THREE.Group(); g.add(part(.08, .08, .6, mat('bronze'), 0, .3, .2), part(.18, .18, .1, mat('bronze'), 0, .3, .5)); return g; } };
P.harp = { k: 'hand', f: () => vg(v => { v.box('gold', 0, 0, 0, 0, 6, 0); v.box('gold', 0, 6, 0, 4, 6, 0); v.box('gold', 4, 2, 0, 4, 6, 0); for (let x = 1; x < 4; x++) v.box('white', x, 1, 0, x, 5, 0); }, .1) };
P.jar = { k: 'ground', f: () => potJar('clay', null), _old: () => vg(v => { v.box('clay', -1, 0, -1, 1, 2, 1); v.put('clay', 0, 3, 0); }, .2), multi: 3 };
P.jars = { k: 'ground', f: () => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const j = P.jar.f(); j.position.set((i % 3) * .8 - .8, 0, (i / 3 | 0) * .8); g.add(j); } return g; } };
P.basket = { k: 'ground', f: () => { const v = vg(v => { v.shell('hay', -2, 0, -1, 2, 1, 1); v.box('hay', -2, 0, -1, 2, 0, 1); }, .2); return v; } };
P.bread = { k: 'ground', f: () => { const g = new THREE.Group(); const bm = stdMat({ color: '#c88a44', roughness: .7 }); for (let i = 0; i < 5; i++) { const b = ellip(.34, .16, .22, bm, (i % 3) * .36 - .36, .08 + (i / 3 | 0) * .13, (i / 3 | 0) * .05); b.rotation.y = i * .7; g.add(b); } return g; }, _old: () => { const g = new THREE.Group(); for (let i = 0; i < 5; i++) g.add(part(.3, .14, .2, solid('#c89048'), (i % 3) * .35 - .35, .07 + (i / 3 | 0) * .14, 0)); return g; }, multiply: true };
P.fishes = { k: 'ground', f: () => { const g = new THREE.Group(); for (let i = 0; i < 2; i++) g.add(part(.12, .1, .4, solid('#8aa0b0'), i * .2, .05, 0)); return g; }, multiply: true };
P.coins = { k: 'ground', f: () => { const g = new THREE.Group(); const R = rng(41); for (let i = 0; i < 14; i++) { const c = mesh(cylGeo, mat('gold'), .13, .025, .13, (R() - .5) * .4, .015 + (i % 4) * .026, (R() - .5) * .4); c.rotation.set((R() - .5) * .3, 0, (R() - .5) * .3); g.add(c); } return g; }, _old: () => { const g = new THREE.Group(); for (let i = 0; i < 9; i++) g.add(part(.12, .03, .12, mat('gold'), (i % 3) * .14, .02 + (i / 3 | 0) * .03, ((i * 7) % 3) * .14)); return g; } };
P.gold = { k: 'ground', f: () => vg(v => { v.box('gold', -2, 0, -1, 2, 1, 1); v.box('gold', -1, 2, 0, 1, 2, 0); }, .2) };
P.stones = { k: 'ground', f: () => { const g = new THREE.Group(); for (let i = 0; i < 5; i++) g.add(part(.12, .1, .12, mat('grey'), i * .2, .05, (i % 2) * .15)); return g; } };
P.cup = { k: 'hand', f: () => mesh(lathe('cup', [[0, -.08], [.06, -.08], [.02, -.05], [.02, .02], [.08, .05], [.085, .14], [.075, .14], [0, .07]]), mat('silver'), 1, 1, 1), _old: () => { const g = new THREE.Group(); g.add(part(.14, .16, .14, mat('silver'), 0, .08, 0), part(.06, .1, .06, mat('silver'), 0, -.04, 0)); return g; } };
P.crown = { k: 'ground', f: () => vg(v => { v.shell('gold', -2, 0, -2, 2, 0, 2); for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) v.put('gold', x, 1, z); }, .12) };
P.table = { k: 'center', f: () => vg(v => { v.box('plank', -6, 2, -2, 6, 2, 2); for (const [x, z] of [[-5, -1], [5, -1], [-5, 1], [5, 1]]) v.box('log', x, 0, z, x, 1, z); v.put('lamp', 0, 3, 0); v.put('#c89048', -3, 3, 0); v.put('silver', 3, 3, 0); v.put('#c89048', 2, 3, -1); }, .3) };
P.feast = { k: 'center', f: () => vg(v => { v.box('plank', -10, 2, -2, 10, 2, 2); for (let x = -9; x <= 9; x += 3) { v.put('#c89048', x, 3, 0); v.put('vine', x + 1, 3, -1); v.put('silver', x + 1, 3, 1); } for (const x of [-9, 9]) for (const z of [-1, 1]) v.box('log', x, 0, z, x, 1, z); }, .3) };
P.manger = { k: 'center', f: () => vg(v => { v.shell('plank', -3, 0, -2, 3, 2, 2); v.box('hay', -2, 2, -1, 2, 2, 1); v.box('log', -3, 0, -2, -3, 0, 2); }, .2) };
P.throne = { k: 'big', f: () => vg(v => { v.box('purple', -3, 0, -3, 3, 0, 3); v.box('gold', -2, 1, -2, 2, 3, 2); v.box('gold', -2, 4, -2, 2, 9, -2); v.box('gold', -2, 4, -1, -2, 5, 2); v.box('gold', 2, 4, -1, 2, 5, 2); }, .3), seat: new THREE.Vector3(0, 1.2, .1) };
P.statue = { k: 'big', f: () => vg(v => { v.box('stone', -3, 0, -3, 3, 2, 3); v.box('gold', -1, 3, -1, 1, 22, 1); v.box('gold', -3, 18, -1, 3, 22, 1); v.box('gold', -1, 23, -1, 1, 26, 1); v.box('gold', -4, 12, 0, -3, 21, 0); v.box('gold', 3, 12, 0, 4, 21, 0); }, .5) };
P.dreamstatue = { k: 'big', f: () => vg(v => { v.box('clay', -2, 0, -1, -1, 2, 1); v.box('clay', 1, 0, -1, 2, 2, 1); v.box('iron', -2, 3, -1, -1, 8, 1); v.box('iron', 1, 3, -1, 2, 8, 1); v.box('bronze', -2, 9, -1, 2, 12, 1); v.box('silver', -2, 13, -1, 2, 17, 1); v.box('silver', -4, 13, 0, -3, 17, 0); v.box('silver', 3, 13, 0, 4, 17, 0); v.box('gold', -1, 18, -1, 1, 20, 1); }, .5) };
P.idol = { k: 'big', f: () => vg(v => { v.box('stone', -2, 0, -2, 2, 1, 2); v.box('#6a8a8a', -1, 2, -1, 1, 10, 1); v.box('#6a8a8a', -2, 7, 0, 2, 8, 0); v.box('#6a8a8a', -1, 11, -1, 1, 12, 1); }, .5) };
P.goldcalf = { k: 'center', f: () => { const a = makeAnimal('calf', 'calf'); const g = new THREE.Group(); const base = vg(v => v.box('stone', -2, 0, -3, 2, 1, 3), .3); a.root.position.y = .6; a.root.rotation.y = Math.PI / 2; g.add(base, a.root); return g; } };
P.furnace = { k: 'big', f: () => vg(v => { v.shell('brick', -5, 0, -4, 5, 9, 4); v.box('brick', -4, 10, -3, 4, 10, 3); v.box('fire', -4, 0, -3, 4, 3, 3); v.box('black', -2, 1, 4, 2, 5, 4); }, .5) };
P.wall = { k: 'big', f: () => vg(v => { for (let x = -24; x <= 24; x += 8) v.box(x % 16 ? 'sandstone' : 'brick', x, 0, 0, Math.min(24, x + 7), 13, 0); for (let x = -24; x <= 24; x += 2) v.put('sandstone', x, 14, 0); v.box('red', 10, 6, 1, 10, 13, 1); for (const tx of [-18, 0, 18]) v.box('sandstone', tx - 2, 0, -2, tx + 2, 17, 2); }, .5), collapse: true };
P.gate = { k: 'big', f: () => vg(v => { v.box('sandstone', -10, 0, 0, -3, 11, 0); v.box('sandstone', 3, 0, 0, 10, 11, 0); v.box('sandstone', -2, 8, 0, 2, 11, 0); v.box('plank', -2, 0, -1, -2, 7, -1); v.box('plank', 2, 0, -1, 2, 7, -1); for (let x = -10; x <= 10; x += 2) v.put('sandstone', x, 12, 0); }, .5) };
P.house = { k: 'big', f: () => vg(v => { house(v, -5, -4, 0, 10, 8, 7, 'brick', 'plank'); v.box('sandstone', -6, 8, -5, 5, 8, 4); }, .5) };
P.roofhouse = { k: 'big', f: () => vg(v => { v.shell('brick', -5, 0, -4, 5, 6, 4); for (let x = -5; x <= 5; x++) for (let z = -4; z <= 4; z++) if (!(Math.abs(x) < 2 && Math.abs(z) < 2)) v.put('plank', x, 7, z); v.box('black', -1, 0, 4, 1, 3, 4); for (let y = 0; y < 7; y++) v.put('log', 6, y, 3 - y); }, .5) };
P.rockhouse = { k: 'big', f: () => vg(v => { v.box('rock', -7, 0, -5, 7, 3, 5); house(v, -4, -3, 4, 8, 6, 6, 'plank', 'tile'); }, .5) };
P.sandhouse = { k: 'big', f: () => vg(v => { v.box('sand', -7, 0, -5, 7, 1, 5); house(v, -4, -3, 2, 8, 6, 6, 'plank', 'tile'); }, .5), collapse: true };
P.barn = { k: 'big', f: () => vg(v => { v.shell('plank', -7, 0, -5, 7, 8, 5); for (let i = 0; i < 6; i++) v.box('tile', -8, 9 + i, -5 + i, 8, 9 + i, 5 - i); v.box('black', -2, 0, 5, 2, 5, 5); v.box('wheat', -6, 0, -4, -3, 3, -2); }, .5), grow: true };
P.granary = { k: 'big', f: () => vg(v => { for (const x of [-8, 0, 8]) { for (let y = 0; y < 10; y++) for (let a = 0; a < 6.28; a += .3) v.put('sandstone', x + Math.round(Math.cos(a) * 3), y, Math.round(Math.sin(a) * 3)); v.box('wheat', x - 2, 7, -2, x + 2, 9, 2); } }, .5) };
P.tabernacle = { k: 'big', f: () => vg(v => { for (let x = -16; x <= 16; x++) { v.put('white', x, 0, -10); v.put('white', x, 1, -10); v.put('white', x, 0, 10); v.put('white', x, 1, 10); } for (let z = -10; z <= 10; z++) { v.put('white', -16, 0, z); v.put('white', -16, 1, z); v.put('white', 16, 0, z); v.put('white', 16, 1, z); } v.box('purple', -2, 0, -8, 8, 6, -2); v.box('red', -2, 7, -8, 8, 7, -2); v.box('bronze', -10, 0, -6, -6, 1, -2); }, .5) };
P.ark_covenant = { k: 'center', f: () => vg(v => { v.box('gold', -3, 2, -2, 3, 4, 2); v.box('log', -5, 1, -1, 5, 1, -1); v.box('log', -5, 1, 1, 5, 1, 1); v.box('gold', -3, 5, -1, -2, 7, 1); v.box('gold', 2, 5, -1, 3, 7, 1); }, .18) };
P.cross = { k: 'big', f: () => vg(v => { v.box('log', 0, 0, 0, 0, 14, 0); v.box('log', -4, 10, 0, 4, 10, 0); v.box('rock', -2, 0, -2, 2, 0, 2); }, .5) };
P.crosses = { k: 'big', f: () => { const g = new THREE.Group(); for (const [x, s] of [[-7, .8], [0, 1], [7, .8]]) { const c = P.cross.f(); c.position.x = x; c.scale.setScalar(s); g.add(c); } return g; } };
P.stone = { k: 'big', f: () => vg(v => { for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) if (x * x + y * y < 12) v.box('stone', x, y + 3, 0, x, y + 3, 1); }, .5), roll: true };
P.sundial = { k: 'center', f: () => vg(v => { for (let i = 0; i < 8; i++) v.box('marble', -4, i, -i, 4, i, -i); v.box('bronze', 0, 8, -8, 0, 12, -8); }, .4) };
P.potterwheel = { k: 'center', f: () => vg(v => { v.box('log', -1, 0, -1, 1, 2, 1); v.box('stone', -3, 3, -3, 3, 3, 3); v.box('clay', -1, 4, -1, 1, 6, 1); }, .25) };
P.chariot = { k: 'big', f: () => vg(v => { v.box('fire', -3, 2, -2, 3, 4, 2); for (const z of [-3, 3]) for (let a = 0; a < 6.28; a += .5) v.put('flame', Math.round(Math.cos(a) * 2), 2 + Math.round(Math.sin(a) * 2), z); v.box('fire', 4, 3, 0, 9, 3, 0); }, .45) };
P.chariots = { k: 'big', f: () => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const c = P.chariot.f(); c.position.set(-15 + i * 6, 3 + (i % 2) * 2, -6 - (i % 3) * 3); g.add(c); } return g; } };
P.sheet = { k: 'sky', f: () => { const g = new THREE.Group(); const s = part(5, .05, 5, mat('white'), 0, 0, 0); g.add(s); const kinds = ['pig', 'goat', 'snake', 'bird', 'lamb']; kinds.forEach((k, i) => { const a = makeAnimal('s' + i, k); a.root.position.set(-1.6 + i * .8, .05, (i % 2) * .8 - .4); g.add(a.root); }); for (const [x, z] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) g.add(part(.03, 6, .03, mat('white'), x * .4, 3, z * .4)); return g; } };
P.handwriting = { k: 'big', f: () => vg(v => { const marks = [[0, 0], [1, 1], [2, 0], [4, 0], [4, 1], [5, 2], [7, 1], [8, 0], [8, 2], [10, 1], [11, 0], [12, 2], [14, 1], [15, 0]]; for (const [x, y] of marks) v.put('glow', x - 7, y + 10, 0); }, .5) };
P.net = { k: 'ground', f: () => { const g = new THREE.Group(); for (let i = 0; i < 24; i++) g.add(part(.12, .08, .3, solid('#8aa0b0'), (i % 6) * .18 - .5, .05 + (i / 12 | 0) * .1, ((i / 6 | 0) % 2) * .25)); g.add(part(1.3, .02, .7, solid('#c8b890'), 0, .14, .1)); return g; } };
P.serpentpole = { k: 'center', f: () => vg(v => { v.box('log', 0, 0, 0, 0, 12, 0); v.box('bronze', -3, 10, 0, 3, 10, 0); v.box('bronze', -3, 9, 0, -3, 11, 0); v.box('bronze', 3, 11, 0, 3, 12, 0); }, .4) };
P.grapes = { k: 'center', f: () => vg(v => { v.box('log', -8, 6, 0, 8, 6, 0); for (let x = -2; x <= 2; x++) for (let y = 1; y <= 5; y++) if (Math.abs(x) <= (5 - Math.abs(y - 3))) v.box('vine', x, y, -1, x, y, 1); }, .3) };
P.oil = { k: 'ground', f: () => potJar('clay', 'gold'), _old: () => vg(v => { v.box('clay', -1, 0, -1, 1, 3, 1); v.box('gold', -1, 4, -1, 1, 4, 1); }, .18) };
P.flour = { k: 'ground', f: () => potJar('clay', 'white'), _old: () => vg(v => { v.box('clay', -1, 0, -1, 1, 2, 1); v.box('white', -1, 3, -1, 1, 3, 1); }, .2) };
P.axe = { k: 'ground', f: () => { const g = new THREE.Group(); g.add(part(.3, .2, .1, mat('iron'), 0, .1, 0)); return g; } };
P.bones = { k: 'ground', f: () => vg(v => { const R = rng(4); for (let i = 0; i < 40; i++) { const x = (R() * 30 - 15) | 0, z = (R() * 14 - 8) | 0; v.put('bone', x, 0, z); if (R() < .5) v.put('bone', x + 1, 0, z); } }, .5) };
P.seeds = { k: 'ground', f: () => { const g = new THREE.Group(); for (let i = 0; i < 12; i++) g.add(part(.06, .06, .06, solid('#6a4a2a'), (i % 4) * .3, .03, (i / 4 | 0) * .3)); return g; } };
P.sheaves = { k: 'center', f: () => { const g = new THREE.Group(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; g.add(part(.3, 1.1, .3, mat('wheat'), Math.cos(a) * 3, .55, Math.sin(a) * 3)); } g.add(part(.36, 1.4, .36, mat('gold'), 0, .7, 0)); return g; } };
P.dreamsky = { k: 'sky', f: () => { const g = new THREE.Group(); g.add(part(1.6, 1.6, .2, mat('glow'), 0, 0, 0)); g.add(part(.9, .9, .2, mat('star'), 4, 1, 0)); for (let i = 0; i < 11; i++) g.add(part(.35, .35, .2, mat('star'), -6 + i * 1.2, -2 + Math.sin(i) * 1.5, 0)); return g; } };
P.star = { k: 'sky', f: () => { const g = new THREE.Group(); g.add(part(1.2, .3, .3, mat('star'), 0, 0, 0), part(.3, 1.2, .3, mat('star'), 0, 0, 0), part(.7, .7, .3, mat('star'), 0, 0, 0)); const l = new THREE.PointLight(0xfff6d0, 4, 40); g.add(l); return g; } };
P.cloud = { k: 'sky', f: () => puffCloud(rng(31), 2.2), _old: () => vg(v => { for (let x = -6; x <= 6; x++) for (let z = -3; z <= 3; z++) for (let y = 0; y < 3; y++) if (x * x / 2 + z * z + y * y * 3 < 14) v.put('cloud', x, y, z); }, .6) };
P.rainbow = { k: 'sky', f: () => vg(v => { const cols = ['red', 'orange', 'flowerY', 'green', 'blue', 'purple']; cols.forEach((c, i) => { const r = 30 - i; for (let a = 0; a <= Math.PI; a += .02) v.put(c, Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), 0); }); }, .9) };
P.dove = { k: 'sky', f: () => makeBird('dove').root };
P.fire = { k: 'center', f: () => vg(v => { v.box('log', -1, 0, -1, 1, 0, 1); }, .4), fire: true };
P.bed = { k: 'center', f: () => vg(v => { v.box('plank', -4, 0, -2, 4, 1, 2); v.box('wool', -4, 2, -2, 4, 2, 2); }, .3) };
P.mat = { k: 'center', f: () => vg(v => { v.box('tan', -4, 0, -2, 4, 0, 2); }, .3) };
P.loom = { k: 'center', f: () => vg(v => v.box('plank', -2, 0, 0, 2, 4, 0), .3) };
P.chains = { k: 'ground', f: () => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) g.add(part(.1, .06, .2, mat('iron'), i * .14, .03, 0)); return g; } };
P.coat = { k: 'hand', f: () => { const g = new THREE.Group(); const cs = ['#c03030', '#e0a020', '#3060c0', '#30a050', '#8040a0']; cs.forEach((c, i) => g.add(part(.5, .12, .08, solid(c), 0, -.3 + i * .12, 0))); return g; } };
P.cauldron = { k: 'center', f: () => vg(v => { v.shell('black', -2, 1, -2, 2, 3, 2); v.box('red', -1, 3, -1, 1, 3, 1); v.box('fire', -1, 0, -1, 1, 0, 1); }, .25) };
P.locked = { k: 'big', f: () => vg(v => { v.box('plank', -2, 0, 0, 2, 7, 0); v.box('iron', 1, 3, 1, 1, 4, 1); }, .4) };
P.camp = P.tents; P.temple = P.house;
P.redcord = { k: 'big', f: () => part(.08, 6, .08, mat('red'), 0, 3, 0) };
P.lions = { k: 'big', f: () => new THREE.Group() };
P.boats = { k: 'center', f: () => { const g = new THREE.Group(); for (const x of [-6, 6]) { const b = P.boat.f(); b.position.x = x; g.add(b); } return g; } };
P.ram = { k: 'center', f: () => { const a = makeAnimal('ram', 'ram'); return a.root; } };
P.table2 = P.table;
P.basketboat = { k: 'center', f: () => { const g = vg(v => { v.shell('hay', -2, 0, -1, 2, 1, 1); v.box('hay', -2, 0, -1, 2, 0, 1); }, .2); const b = makeBaby({ skin: '#d2a074' }); b.root.position.set(0, .2, 0); g.add(b.root); return g; } };
export const PROP_NAMES = Object.keys(P);

// ---------------------------------------------------------------- the stage
const FX_NAMES = ['night', 'dusk', 'dawn', 'storm', 'rain', 'glow', 'voice', 'fire', 'firefall', 'flood', 'part', 'dark', 'sparkle', 'rainbow', 'smoke', 'quake', 'light', 'tongues', 'dove', 'multiply', 'wind', 'frogs', 'locusts', 'hail', 'blood', 'flies', 'manna', 'quail', 'stars', 'writing', 'shadow', 'snow', 'grow', 'build', 'collapse', 'roll', 'cloud', 'rise', 'calm', 'shine', 'clouds', 'gold', 'lightning', 'sun', 'eclipse', 'heal', 'tear', 'boil', 'mist', 'confetti', 'sing'];
export const FX_SET = new Set(FX_NAMES);
export const ACTIONS = ['idle', 'talk', 'walk', 'arrive', 'leave', 'run', 'kneel', 'pray', 'raise', 'cheer', 'dance', 'fall', 'lie', 'sleep', 'sit', 'point', 'carry', 'build', 'work', 'throw', 'weep', 'bow', 'fight', 'fly', 'hover', 'swim', 'climb', 'sink', 'rise', 'hug', 'hide', 'eat', 'wave', 'touch', 'look', 'shout', 'sling', 'play', 'wash', 'fish', 'sow', 'dig', 'graze', 'swimby', 'lead', 'follow', 'stand', 'float', 'jump', 'march', 'wrestle', 'blow', 'reach', 'roar', 'sail', 'drown', 'sing', 'listen', 'teach', 'read', 'write', 'die', 'wake', 'cry', 'strike', 'plead', 'serve', 'search', 'sweep', 'give', 'receive', 'feed', 'drink', 'chase', 'flee', 'shake', 'rest', 'pour', 'bless', 'heal', 'beg', 'tremble', 'stare', 'carried', 'ride', 'glow', 'hang', 'enter', 'gather'];
const ACTION_SET = new Set(ACTIONS);

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !window.__noAA, preserveDrawingBuffer: !!window.__capture, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(50, 16 / 9, .1, 400);
    this.hemi = new THREE.HemisphereLight(0xdff1ff, 0x7a6448, 1.2); this.scene.add(this.hemi);
    this.fill = new THREE.DirectionalLight(0xbfd6ff, .5); this.fill.position.set(30, 18, 40); this.scene.add(this.fill); this.scene.add(this.fill.target);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 2.4); this.sun.position.set(-30, 50, 30); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 180 }); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .05; this.sun.shadow.radius = 3; this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.scene.fog = new THREE.Fog(0x8ec9ff, 40, 100);
    this.world = null; this.setKey = null; this.beatGroup = new THREE.Group(); this.scene.add(this.beatGroup);
    this.sky = this.makeSkyDecor(); this.scene.add(this.sky); this.dome = makeDome(); this.scene.add(this.dome);
    this.envGen = new THREE.PMREMGenerator(this.renderer); this.envKey = null;
    this.resize();
  }
  resize() { const w = this.canvas.clientWidth || 1280, h = this.canvas.clientHeight || 720; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w / h < 1 ? 72 : w / h < 1.4 ? 60 : 50; this.camera.updateProjectionMatrix(); }
  makeSkyDecor() {
    const g = new THREE.Group(); const R = rng(77);
    const clouds = new THREE.Group(); for (let i = 0; i < 14; i++) { const c = puffCloud(R, 2.5 + R() * 3); c.position.set(-90 + R() * 180, 34 + R() * 12, -110 + R() * 90); clouds.add(c); } g.add(clouds); g.userData.clouds = clouds;
    const sg = new THREE.BufferGeometry(); const pts = []; for (let i = 0; i < 900; i++) { const a = R() * Math.PI * 2, e = R() * 1.2 + .08, r = 250; pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r - 40); } sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .9 })); g.add(stars); g.userData.stars = stars;
    return g;
  }
  dispose(obj) { obj.traverse(o => { if ((o.isInstancedMesh || o.isMesh) && !SHARED.has(o.geometry)) o.geometry?.dispose?.(); }); }
  buildSet(name) {
    if (this.setKey === name) return; if (this.world) { this.scene.remove(this.world); this.dispose(this.world); }
    const fn = SETS[name] || (warn('unknown set ' + name), SETS.field); const v = new Vox(); const R = rng(hashStr(name));
    this.setInfo = fn(v, R) || {}; this.world = v.build(); this.scene.add(this.world); this.setKey = name; this.ground = this.setInfo.ground || (() => 2);
  }
  // ---- beat loading
  load(beat, storyId, beatIndex, prev) {
    this.buildSet(beat.set); this.dispose(this.beatGroup); this.scene.remove(this.beatGroup); this.beatGroup = new THREE.Group(); this.scene.add(this.beatGroup);
    this.beat = beat; this.fx = new Set(beat.fx); for (const f of beat.fx) if (!FX_SET.has(f)) warn('unknown fx ' + f);
    this.actors = []; this.props = []; this.fxObjs = {}; const R = rng(hashStr(storyId + beatIndex)); this.R = R;
    const ground = this.ground;
    // props first (actors may sit on them)
    let bigCount = 0;
    for (const spec of beat.props) {
      const def = P[spec.name]; if (!def) { warn('unknown prop ' + spec.name); continue; }
      const obj = def.f(); const place = spec.at || def.k; let pos;
      if (place === 'big' || place === 'back') { const slots = [[0, -9], [-12, -6], [12, -6]]; const s = slots[bigCount++ % 3]; pos = new THREE.Vector3(s[0], ground(s[0], s[1]), s[1]); }
      else if (place === 'left') pos = new THREE.Vector3(-9, ground(-9, -3), -3);
      else if (place === 'right') pos = new THREE.Vector3(9, ground(9, -3), -3);
      else if (place === 'center') pos = new THREE.Vector3(0, ground(0, -1.5), -1.5);
      else if (place === 'front') pos = new THREE.Vector3(0, ground(0, 3), 3);
      else if (place === 'sky') pos = new THREE.Vector3(0, ground(0, -10) + 16, -14);
      else if (place === 'water') pos = new THREE.Vector3(0, this.setInfo.waterLevel ?? 1.2, this.setInfo.waterZ ?? -5);
      else pos = null; // hand/ground resolved after actors
      if (spec.name === 'boat' || spec.name === 'ship' || spec.name === 'boats') { if (this.setInfo.sea) pos = new THREE.Vector3(0, .9, 0); else if (place === 'water' || this.setInfo.waterLevel) pos = new THREE.Vector3(0, (this.setInfo.waterLevel ?? 1.2) - .3, this.setInfo.waterZ ?? -6); }
      if (spec.name === 'basketboat') pos = new THREE.Vector3(-2, (this.setInfo.waterLevel ?? 1.3) - .1, (this.setInfo.waterZ ?? -5) + 1.5);
      const p = { spec, def, obj, pos, place }; this.props.push(p); if (pos) { obj.position.copy(pos); obj.userData.base = pos.clone(); this.beatGroup.add(obj); }
    }
    this.boat = this.props.find(p => ['boat', 'ship'].includes(p.spec.name));
    // cast layout
    const mains = beat.cast.filter(c => !GROUP[c.role] && (c.n || 1) === 1), groups = beat.cast.filter(c => GROUP[c.role] || (c.n || 1) > 1);
    const slotsX = { 1: [0], 2: [-2.2, 2.2], 3: [-3, 0, 3], 4: [-4.5, -1.5, 1.5, 4.5], 5: [-5, -2.5, 0, 2.5, 5], 6: [-6, -3.6, -1.2, 1.2, 3.6, 6] };
    const xs = slotsX[Math.min(mains.length, 6)] || []; const deck = this.boat ? this.boat.obj.position.y + (this.boat.def.deck || .6) : null;
    mains.forEach((c, i) => {
      const a = this.spawn(c.name, c.role); let x = i < 6 ? xs[i] : -7 + i, z = i % 2 ? .4 : 1.2;
      if (this.boat && !['swim', 'sink', 'drown', 'swimby', 'walk', 'arrive', 'fly', 'hover'].includes(c.action) && this.boat) { x = this.boat.obj.position.x + (i - (mains.length - 1) / 2) * 1.1; z = this.boat.obj.position.z; }
      a.slot = new THREE.Vector3(x, 0, z); a.action = c.action; a.i = i; a.main = true; a.on = c.on;
      a.face = mains.length === 1 ? 0 : (x < 0 ? Math.PI / 2 - .5 : -Math.PI / 2 + .5); if (mains.length >= 3 && i === Math.floor(mains.length / 2) && mains.length % 2) a.face = 0;
      if (a.kind === 'animal' || a.kind === 'bird' || a.kind === 'fish') a.face += Math.PI / 2 * (x < 0 ? 0 : 0);
      if (deck !== null && Math.abs(x - this.boat.obj.position.x) < 4 && Math.abs(z - this.boat.obj.position.z) < 2) a.deck = deck;
      this.actors.push(a);
    });
    groups.forEach((c, gi) => {
      const G = GROUP[c.role]; const n = c.n && c.n > 1 ? c.n : G ? G.n : 1; const roles = G ? G.roles : [c.role];
      const row = gi; const width = Math.min(26, 3 + n * 1.5);
      for (let k = 0; k < n; k++) {
        const role = roles[k % roles.length]; const a = this.spawn(c.name + k, role);
        const x = -width / 2 + (k + .5) * width / n + (R() - .5) * .8 + (gi % 2 ? 1 : 0), z = -3.5 - row * 2.2 - (k % 2) * 1.1 + (R() - .5) * .6;
        a.slot = new THREE.Vector3(x, 0, this.setInfo.slope ? z - 2 : z); a.action = c.action; a.i = k + 10 * (gi + 1); a.main = false; a.face = Math.atan2(-x * .3, 4 - z) * .6 + (a.kind === 'animal' ? (R() - .5) * 2 : 0); a.jit = R();
        if (deck !== null && this.boat && ANIMAL_KINDS.has(role) === false && c.action !== 'swim' && Math.abs(this.boat.obj.position.x) < 1 && c.role === 'disciples') { a.slot.set(this.boat.obj.position.x - 4 + k * .8, 0, this.boat.obj.position.z + (k % 2 ? .7 : -.7)); a.deck = deck; }
        this.actors.push(a);
      }
    });
    // hand / ground props
    for (const p of this.props) {
      if (p.pos) continue; const who = this.actors[p.spec.who || 0];
      if (p.place === 'hand' && who && who.armR) { p.obj.position.set(0, -.7, .1); who.armR.add(p.obj); p.attached = who; continue; }
      const base = who ? who.slot : new THREE.Vector3(0, 0, 0); const pos = new THREE.Vector3(base.x + .9, 0, base.z + .9); pos.y = this.ground(pos.x, pos.z) + (who?.deck ? who.deck - this.ground(pos.x, pos.z) : 0);
      p.obj.position.copy(pos); p.obj.userData.base = pos.clone(); this.beatGroup.add(p.obj);
    }
    for (const a of this.actors) { if (!ACTION_SET.has(a.action)) warn('unknown action ' + a.action); this.beatGroup.add(a.root); }
    this.setupFx(); this.camMode = beat.cam || this.autoCam(beatIndex); this.focus = this.computeFocus();
  }
  spawn(name, role) {
    let a; if (ANIMAL_KINDS.has(role)) a = makeAnimal(name, role); else a = makePerson(name, role);
    a.name = name; a.role = role; return a;
  }
  autoCam(i) { if (i === 0) return 'wide'; const big = this.props.some(p => p.def.k === 'big' && !['bush'].includes(p.spec.name)); return ['mid', 'close', big ? 'low' : 'mid', 'pan'][i % 4]; }
  computeFocus() {
    const ms = this.actors.filter(a => a.main); const pts = ms.length ? ms : this.actors.slice(0, 6);
    if (!pts.length) { const b = this.props.find(p => p.pos); return b ? b.pos.clone().add(new THREE.Vector3(0, 3, 0)) : new THREE.Vector3(0, 3, -4); }
    const c = new THREE.Vector3(); pts.forEach(a => c.add(a.slot)); c.divideScalar(pts.length); c.y = this.ground(c.x, c.z) + 1.2; if (pts.some(a => a.deck)) c.y = (pts.find(a => a.deck).deck) + 1.2; return c;
  }
  setupFx() {
    const fx = this.fx, B = this.beatGroup, info = this.setInfo;
    let sky = info.sky ?? 0x8ec9ff, hemiI = 1.2, sunI = 2.4, sunC = 0xfff1d6, fogNear = 40, fogFar = info.fogFar ?? 100, stars = false;
    if (info.night || fx.has('night') || fx.has('stars')) { sky = 0x0d1433; hemiI = .35; sunI = .55; sunC = 0x9fb4ff; stars = true; fogNear = 30; fogFar = 90; }
    if (fx.has('dusk')) { sky = 0xf0a060; hemiI = .9; sunI = 1.6; sunC = 0xffb070; }
    if (fx.has('dawn')) { sky = 0xf8c8a0; hemiI = 1.0; sunI = 1.8; sunC = 0xffd0a0; }
    if (fx.has('storm') || fx.has('rain') || fx.has('hail')) { sky = 0x55606e; hemiI = .7; sunI = .6; fogNear = 20; fogFar = 70; }
    if (fx.has('dark') || fx.has('eclipse') || info.dark) { sky = fx.has('dark') || fx.has('eclipse') ? 0x14121a : sky; hemiI = .32; sunI = .35; fogNear = 18; fogFar = 70; }
    if (info.dark && !fx.has('dark')) { sky = 0x1a1820; hemiI = .45; sunI = .9; }
    if (info.glow || fx.has('shine')) { hemiI = 1.5; sunC = 0xfff0c0; }
    const night = sky === 0x0d1433 || sky === 0x14121a || sky === 0x1a1820; this.skyHex = sky; this.applySky(sky, night, sunC);
    this.scene.fog.near = fogNear * .75; this.scene.fog.far = fogFar * 1.2;
    this.sunOffset = fx.has('dusk') || fx.has('dawn') ? new THREE.Vector3(-46, 20, -38) : night ? new THREE.Vector3(-30, 50, 10) : new THREE.Vector3(-34, 44, 26);
    this.hemi.intensity = hemiI * (night || info.dark || fx.has('dark') ? 1.7 : .55); this.sun.intensity = sunI * 1.5; this.fill.intensity = sunI * .14; this.sun.color = new THREE.Color(sunC); this.sky.userData.stars.visible = stars; this.sky.userData.clouds.visible = !stars && !info.indoor && !fx.has('dark');
    this.baseLight = { hemiI: hemiI * (night || info.dark || fx.has('dark') ? 1.7 : .55), sunI };
    const F = this.fxObjs; const R = this.R; const fc = () => this.focus || new THREE.Vector3(0, 3, 0);
    const particles = (n, matName, size) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const m = ['fire', 'cloud', 'star', 'snow', 'white', 'flame', 'flowerY'].includes(matName) ? ball(size * 1.2, mat(matName)) : part(size, size, size, mat(matName), 0, 0, 0); if (matName === 'water') m.scale.set(.03, .55, .03); m.castShadow = false; m.userData.r = [R(), R(), R(), R()]; g.add(m); } B.add(g); return g; };
    if (fx.has('rain') || fx.has('storm')) F.rain = particles(260, 'water', .06);
    if (fx.has('hail')) F.hail = particles(160, 'snow', .18);
    if (fx.has('snow')) F.snow = particles(200, 'snow', .12);
    if (fx.has('manna')) F.manna = particles(160, 'white', .14);
    if (fx.has('locusts') || fx.has('flies')) F.swarm = particles(220, fx.has('locusts') ? 'green' : 'black', .1);
    if (fx.has('sparkle') || fx.has('heal') || fx.has('shine')) F.sparkle = particles(46, 'star', .055);
    if (fx.has('confetti') || fx.has('sing')) F.confetti = particles(60, 'flowerY', .1);
    if (fx.has('glow') || fx.has('voice') || fx.has('light')) { const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 60, 16, 1, true), mat('beam')); beam.position.copy(fc()).add(new THREE.Vector3(0, 28, 0)); B.add(beam); F.beam = beam; const l = new THREE.PointLight(0xfff0b0, 6, 22); l.position.copy(fc()).add(new THREE.Vector3(0, 5, 0)); B.add(l); F.glowLight = l; }
    if (fx.has('fire') || this.props.some(p => p.def.fire || p.spec.anim === 'fire')) { const target = this.props.find(p => p.def.fire || p.spec.anim === 'fire' || ['altar', 'altars', 'bush', 'furnace', 'cauldron'].includes(p.spec.name)); const at = target && target.pos ? target.pos.clone().add(new THREE.Vector3(0, target.spec.name === 'furnace' ? 2 : .9, 0)) : fc().clone().add(new THREE.Vector3(0, -1, -1.5)); F.fire = particles(50, 'fire', .22); F.fire.position.copy(at); const l = new THREE.PointLight(0xff8a30, 5, 14); l.position.copy(at).add(new THREE.Vector3(0, 1, 0)); B.add(l); F.fireLight = l; if (target?.spec.name === 'altars') F.fire.position.x += 4; }
    if (fx.has('firefall')) F.firefall = particles(80, 'fire', .3);
    if (fx.has('tongues')) { F.tongues = new THREE.Group(); this.actors.filter(a => a.kind === 'person').forEach(a => { const f = part(.16, .3, .16, mat('flame'), 0, 0, 0); f.userData.a = a; F.tongues.add(f); }); B.add(F.tongues); }
    if (fx.has('smoke') || fx.has('cloud') || fx.has('clouds') || fx.has('mist')) F.smoke = particles(46, 'cloud', 1.2);
    if (fx.has('flood')) { const w = part(90, 1, 70, mat('water'), 0, 0, -12); B.add(w); F.flood = w; }
    if (fx.has('part')) { const L = part(6, 9, 60, mat('water'), -5, 4.5, -10), Rr = part(6, 9, 60, mat('water'), 5, 4.5, -10); B.add(L, Rr); F.part = [L, Rr]; }
    if (fx.has('blood')) { this.world.children.forEach(m => { if (m.userData.mat === 'water') m.material = mat('redwater'); }); F.blood = true; } else { this.world.children.forEach(m => { if (m.userData.mat === 'water') m.material = mat('water'); }); }
    if (fx.has('rainbow')) { const r = P.rainbow.f(); r.position.set(0, 0, -40); B.add(r); F.rainbow = r; }
    if (fx.has('dove')) { const d = makeBird('dove'); B.add(d.root); F.dove = d; }
    if (fx.has('frogs')) { F.frogs = []; for (let i = 0; i < 26; i++) { const f = makeAnimal('frog' + i, 'frog'); f.root.position.set((R() - .5) * 18, 0, (R() - .5) * 10); f.root.userData.r = R(); B.add(f.root); F.frogs.push(f); } }
    if (fx.has('quail')) { F.quail = []; for (let i = 0; i < 18; i++) { const b = makeBird('quail'); b.root.userData.r = [R(), R(), R()]; B.add(b.root); F.quail.push(b); } }
    if (fx.has('lightning')) F.lightning = true;
    if (fx.has('writing')) { const hw = P.handwriting.f(); hw.position.set(0, 0, -13.4); B.add(hw); F.writing = hw; }
    if (fx.has('sun')) { const s = ball(6, mat('glow'), 0, 30, -60); B.add(s); F.sun = s; }
    if (fx.has('stars')) { }
    if (fx.has('tear')) { const c = part(10, 12, .4, mat('red'), 0, 8, -14); B.add(c); F.tear = c; }
  }
  applySky(sky, night, sunC) {
    const base = new THREE.Color(sky); const hsl = {}; base.getHSL(hsl);
    const top = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.4), hsl.l * (night ? .5 : .47));
    const hor = base.clone().lerp(new THREE.Color(night ? 0x2a3050 : 0xfff6ea), night ? .2 : .3);
    const U = this.dome.material.uniforms; U.top.value.copy(top); U.hor.value.copy(hor); U.bot.value.copy(hor); U.sunCol.value.set(sunC).multiplyScalar(night ? .15 : 1);
    this.scene.background = hor.clone(); this.scene.fog.color.copy(hor);
    const k = sky + ':' + night;
    if (this.envKey !== k) {
      const es = new THREE.Scene(); const d = makeDome(); d.material.uniforms.top.value.copy(top); d.material.uniforms.hor.value.copy(hor); d.material.uniforms.bot.value.set(night ? 0x101018 : 0x6a5a44); d.scale.setScalar(.1); es.add(d);
      if (this.envRT) this.envRT.dispose(); this.envRT = this.envGen.fromScene(es, 0.02); this.scene.environment = this.envRT.texture; this.envKey = k;
    }
    this.scene.environmentIntensity = night ? .2 : .42;
  }
  // ---- animation
  update(t, d) {
    const p = clamp(t / d, 0, 1); this.t = t;
    const bob = this.setInfo.sea || this.boat ? Math.sin(t * 1.6) * (this.fx.has('storm') ? .35 : .12) : 0; this.bob = bob;
    if (this.boat) { const o = this.boat.obj; o.position.y = o.userData.base.y + bob; o.rotation.z = Math.sin(t * 1.3) * (this.fx.has('storm') ? .12 : .03); if (this.boat.spec.anim === 'sail') o.position.x = o.userData.base.x + lerp(-6, 6, p); }
    for (const pr of this.props) this.animateProp(pr, p, t, d);
    for (const a of this.actors) this.animateActor(a, p, t, d);
    this.animateFx(p, t, d); this.animateCamera(p, t, d);
    this.sky.userData.clouds.position.x = t * .4;
    this.dome.position.copy(this.camera.position); this.dome.material.uniforms.sunDir.value.copy(this.sunOffset || new THREE.Vector3(-34, 44, 26)).normalize();
    for (const w of this.world.children) if (w.userData.waves) { const a = w.geometry.attributes.position, b = w.userData.waves, amp = this.fx.has('storm') ? .35 : .07; for (let i = 0; i < a.count; i++) { const x = b[i * 3], z = b[i * 3 + 2]; a.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(x * .55 + t * 1.6) * amp + Math.sin(z * .8 - t * 1.1 + x * .2) * amp * .7; } a.needsUpdate = true; w.geometry.computeVertexNormals(); }
  }
  animateProp(pr, p, t, d) {
    const o = pr.obj, b = o.userData.base, an = pr.spec.anim; if (!b && !pr.attached) return;
    if (an === 'grow' || an === 'build') { const k = ease(p * 1.15); o.scale.set(an === 'build' ? 1 : .2 + k * .8, .05 + k * .95, an === 'build' ? 1 : .2 + k * .8); }
    if (an === 'fall' || an === 'collapse') { const k = ease(seg(p, .35, .75)); if (pr.spec.name === 'wall' || pr.spec.name === 'sandhouse' || pr.spec.name === 'tower') { o.children.forEach((m, mi) => { if (!m.isMesh) return; m.position.y = -k * (4 + mi * 2); m.rotation.z = k * .2 * (mi % 2 ? 1 : -1); }); if (this.fxObjs.smoke == null && k > 0) { } } else { o.rotation.x = k * Math.PI / 2 * .95; } if (k > 0 && k < 1) this.shake = .25; }
    if (an === 'roll') { const k = ease(seg(p, .2, .7)); o.position.x = b.x + k * 6; o.rotation.z = -k * 3; }
    if (an === 'float') { o.position.y = b.y + Math.sin(t * 2) * .08; o.position.x = b.x + p * 2; o.rotation.y = Math.sin(t) * .2; }
    if (an === 'rise') { o.position.y = b.y + ease(p) * 20; }
    if (an === 'descend') { o.position.y = b.y + (1 - ease(seg(p, 0, .7))) * 18; }
    if (an === 'fire' || pr.def.fire) { }
    if (an === 'spin') o.rotation.y = t;
    if (an === 'shake') o.position.x = b.x + Math.sin(t * 30) * .1;
    if (pr.spec.name === 'star') { o.rotation.z = t * .3; if (an !== 'still') o.position.x = b.x + lerp(-6, 6, p); }
    if (pr.spec.name === 'dove') { o.position.y = b.y + Math.sin(t * 2) * .5; }
    if (pr.def.multiply || an === 'multiply' || (this.fx.has('multiply') && pr.def.multiply)) { const n = 1 + Math.floor(ease(p) * 6); o.scale.setScalar(.7 + n * .5); }
    if (an === 'appear') { const k = ease(seg(p, .2, .5)); o.scale.setScalar(.01 + k * .99); }
    if (an === 'vanish') { const k = ease(seg(p, .4, .8)); o.scale.setScalar(Math.max(.01, 1 - k)); }
    if (an === 'open') { const k = ease(seg(p, .1, .5)); o.position.y = b.y - k * 3; }
    if (an === 'sink') { o.position.y = b.y - ease(p) * 3; o.rotation.z = ease(p) * .4; }
    if (an === 'lower') { o.position.y = b.y + (1 - ease(seg(p, 0, .6))) * 8; }
  }
  animateActor(a, p, t, d) {
    const g = this.ground; const act = a.action; const sp = a.slot; const ph = (a.i || 0) * 1.7 + (a.jit || 0) * 5;
    let x = sp.x, z = sp.z, yOff = 0, face = a.face;
    const pose = { legL: 0, legR: 0, armL: 0, armR: 0, armLz: 0, armRz: 0, headX: 0, headY: 0, bodyX: 0, bodyZ: 0, lie: 0, drop: 0 };
    const walkCycle = (spd = 7, amt = .6) => { const s = Math.sin(t * spd + ph) * amt; pose.legL = s; pose.legR = -s; pose.armL = -s * .8; pose.armR = s * .8; };
    const breathe = () => { pose.headY = Math.sin(t * .8 + ph) * .15; pose.armL = Math.sin(t * 1.3 + ph) * .04; };
    breathe();
    switch (act) {
      case 'walk': case 'march': case 'lead': case 'follow': case 'gather': { const dir = a.slot.x <= 0 ? 1 : -1; const k = ease(p); x = sp.x - dir * 4 + dir * 5 * k; face = dir > 0 ? Math.PI / 2 : -Math.PI / 2; if (act === 'march' || !a.main) face = Math.PI / 2 * dir; walkCycle(act === 'march' ? 8 : 7, act === 'march' ? .7 : .55); break; }
      case 'run': case 'chase': case 'flee': { const dir = act === 'flee' ? 1 : (a.slot.x <= 0 ? 1 : -1); x = sp.x - dir * 6 + dir * 12 * p; face = dir > 0 ? Math.PI / 2 : -Math.PI / 2; walkCycle(12, .9); yOff = Math.abs(Math.sin(t * 12 + ph)) * .12; break; }
      case 'arrive': case 'enter': { const side = sp.x <= 0 ? -1 : 1; const k = ease(seg(p, 0, .55)); x = sp.x + side * 12 * (1 - k); if (k < 1) { face = side > 0 ? -Math.PI / 2 : Math.PI / 2; walkCycle(); } break; }
      case 'leave': { const side = sp.x <= 0 ? -1 : 1; const k = ease(seg(p, .3, 1)); x = sp.x + side * 14 * k; if (k > 0) { face = side < 0 ? -Math.PI / 2 : Math.PI / 2; walkCycle(); } break; }
      case 'talk': case 'teach': case 'shout': case 'plead': case 'bless': case 'sing': { pose.armR = -.6 - Math.max(0, Math.sin(t * 3 + ph)) * .6; pose.armRz = .1; pose.headX = Math.sin(t * 4 + ph) * .06; if (act === 'shout') { pose.armR = -2.4; pose.armL = -.4; } if (act === 'teach' || act === 'bless') { pose.armL = -1.3; pose.armR = -1.3; pose.armLz = -.5; pose.armRz = .5; } if (act === 'plead') { pose.armL = -1.2; pose.armR = -1.2; pose.headX = .2; } if (act === 'sing') { pose.headX = -.2; pose.armL = -1.0; pose.armR = -1.0; } break; }
      case 'kneel': case 'pray': case 'beg': { pose.drop = .3; pose.legL = -1.45; pose.legR = .25; if (act === 'pray') { pose.armL = -2.6; pose.armR = -2.6; pose.headX = -.3; } else if (act === 'beg') { pose.armR = -1.2; pose.armL = -1.2; } else pose.headX = .35; break; }
      case 'raise': case 'glow': { pose.armL = -2.8; pose.armR = -2.8; pose.headX = -.2; break; }
      case 'cheer': case 'jump': { pose.armLz = -2.6; pose.armRz = 2.6; yOff = Math.max(0, Math.sin(t * 7 + ph)) * .35; break; }
      case 'dance': { face += t * 2.2; pose.armLz = -1.5 - Math.sin(t * 5) * .8; pose.armRz = 1.5 + Math.sin(t * 5) * .8; yOff = Math.max(0, Math.sin(t * 8 + ph)) * .3; break; }
      case 'fall': case 'die': { const k = ease(seg(p, .25, .55)); pose.lie = k; pose.armL = -k * 2; pose.armR = -k * 2; break; }
      case 'drown': { yOff = -ease(seg(p, .2, .8)) * 3; pose.armL = -2.8; pose.armR = -2.8; break; }
      case 'lie': case 'sleep': case 'rest': case 'carried': { pose.lie = 1; if (act === 'sleep') pose.headY = 0; break; }
      case 'wake': { pose.lie = 1 - ease(seg(p, .3, .7)); break; }
      case 'sit': case 'listen': case 'read': case 'write': case 'eat': case 'drink': { pose.drop = .38; pose.legL = -1.5; pose.legR = -1.5; if (act === 'eat' || act === 'drink') pose.armR = -1.8 - Math.max(0, Math.sin(t * 3 + ph)) * .5; if (act === 'read' || act === 'write') { pose.armR = -1.1; pose.armL = -1.1; pose.headX = .3; } break; }
      case 'point': case 'reach': case 'touch': case 'heal': case 'give': case 'receive': case 'feed': case 'pour': case 'serve': { pose.armR = -1.5; if (act === 'touch' || act === 'heal') { pose.armR = -1.4 - Math.sin(t * 2) * .1; } if (act === 'give' || act === 'receive' || act === 'serve' || act === 'feed') { pose.armL = -1.3; pose.armR = -1.3; } if (act === 'pour') { pose.armR = -1.9; pose.bodyX = .2; } break; }
      case 'carry': { pose.armL = -1.3; pose.armR = -1.3; walkCycle(5, .3); pose.armL = -1.3; pose.armR = -1.3; break; }
      case 'build': case 'work': case 'dig': case 'strike': { const h = Math.sin(t * 6 + ph); pose.armR = -2.2 + Math.max(0, h) * 1.6; pose.armL = -.6; pose.bodyX = .12; if (act === 'dig') { pose.armL = -1.4; pose.armR = -1.4 + h * .5; pose.bodyX = .35; } break; }
      case 'sow': case 'search': case 'sweep': { const dir = 1; x = sp.x - 2 + 4 * p; face = Math.PI / 2; walkCycle(5, .4); pose.armR = act === 'sweep' ? -.8 + Math.sin(t * 5) * .3 : -1 + Math.sin(t * 5) * .6; pose.bodyX = act === 'search' || act === 'sweep' ? .3 : 0; break; }
      case 'throw': case 'sling': { const k = seg(p, .3, .6); pose.armR = k < 1 ? -2.6 - Math.sin(t * 14) * .3 : -1.2; if (act === 'sling') pose.armR = p < .6 ? -2.8 : -1.0; break; }
      case 'weep': case 'cry': { pose.headX = .5; pose.armL = -2.0; pose.armR = -2.0; pose.armLz = .6; pose.armRz = -.6; pose.bodyX = .1 + Math.sin(t * 6) * .03; break; }
      case 'bow': { pose.bodyX = .7; pose.headX = .3; break; }
      case 'fight': case 'wrestle': { pose.armL = -1.6 + Math.sin(t * 9 + ph) * .7; pose.armR = -1.6 - Math.sin(t * 9 + ph) * .7; x = sp.x + Math.sin(t * 3 + ph) * .3; if (act === 'wrestle') { x = sp.x * .4; pose.bodyX = .3; } break; }
      case 'fly': case 'hover': { yOff = 2.4 + Math.sin(t * 2 + ph) * .3; pose.legL = .2; pose.legR = .2; pose.armLz = -.6; pose.armRz = .6; break; }
      case 'swim': case 'swimby': case 'float': { yOff = -.9; pose.lie = .8; pose.armL = -2.5 + Math.sin(t * 4) * .8; pose.armR = -2.5 - Math.sin(t * 4) * .8; if (act === 'swimby') x = sp.x - 6 + 12 * p; break; }
      case 'sink': { yOff = -ease(p) * 1.6; pose.armL = -2.8; pose.armR = -2.4; break; }
      case 'climb': { const tr = this.props.find(q => q.def.seat || ['tree', 'sycamore', 'fruittree'].includes(q.spec.name)); if (tr && tr.pos) { const seat = tr.def.seat || new THREE.Vector3(0, 4.5, 1); const k = ease(seg(p, 0, .4)); x = lerp(tr.pos.x + 1.5, tr.pos.x + seat.x, k); z = lerp(tr.pos.z + 2.5, tr.pos.z + seat.z, k); yOff = k * seat.y + (tr.pos.y - g(x, z)); pose.legL = -1.2 * k; pose.legR = -1.2 * k; pose.armL = -2.6 * (1 - k); pose.armR = -2.6 * (1 - k); } break; }
      case 'rise': { yOff = ease(p) * 14; pose.armLz = -.8; pose.armRz = .8; break; }
      case 'hug': { const other = this.actors.find(b => b !== a && b.main && b.kind === 'person'); if (other) { const k = ease(seg(p, 0, .5)); x = lerp(sp.x, (sp.x + other.slot.x) / 2 + (sp.x < other.slot.x ? -.35 : .35), k); } pose.armL = -1.5; pose.armR = -1.5; pose.armLz = .5; pose.armRz = -.5; break; }
      case 'hide': case 'tremble': { pose.drop = .35; pose.legL = -1.2; pose.legR = -1.2; pose.armL = -2.2; pose.armR = -2.2; pose.bodyX = .5; x = sp.x + (act === 'tremble' ? Math.sin(t * 30) * .03 : 0); break; }
      case 'wave': { pose.armRz = 2.4 + Math.sin(t * 8) * .4; break; }
      case 'look': case 'stare': { pose.headX = -.45; pose.headY = Math.sin(t * .5) * .4; break; }
      case 'play': case 'blow': { pose.armL = -1.3; pose.armR = -1.3; pose.headX = -.15; break; }
      case 'wash': { pose.drop = .3; pose.legL = -1.45; pose.legR = .25; pose.armL = -1.1 + Math.sin(t * 5) * .3; pose.armR = -1.1 - Math.sin(t * 5) * .3; pose.bodyX = .3; break; }
      case 'fish': { pose.armL = -1.0; pose.armR = -1.0 + Math.sin(t * 2) * .3; pose.bodyX = .2; break; }
      case 'graze': { if (a.head) a.head.rotation.x = .6 + Math.sin(t + ph) * .1; x = sp.x + Math.sin(t * .2 + ph) * .3; break; }
      case 'ride': { yOff = .6; pose.legL = -1.3; pose.legR = -1.3; x = sp.x - 4 + 6 * ease(p); face = Math.PI / 2; break; }
      case 'roar': { if (a.head) a.head.rotation.x = -.4 + Math.sin(t * 10) * .1; break; }
      case 'shake': { x = sp.x + Math.sin(t * 20) * .05; pose.armL = -1.5 + Math.sin(t * 20) * .2; break; }
      case 'hang': { yOff = 3.6; pose.armLz = -1.5; pose.armRz = 1.5; break; }
      case 'sail': break;
      case 'stand': case 'idle': default: break;
    }
    // apply
    const ground = a.deck !== undefined && a.deck !== null ? a.deck + this.bob : g(x, z);
    a.root.position.set(x, ground + yOff, z); a.root.rotation.y = face;
    if (a.kind === 'person') {
      a.armL.rotation.set(pose.armL, 0, pose.armLz); a.armR.rotation.set(pose.armR, 0, pose.armRz); a.legL.rotation.x = pose.legL; a.legR.rotation.x = pose.legR;
      a.head.rotation.set(pose.headX, pose.headY, 0); a.s.rotation.set(pose.bodyX - pose.lie * Math.PI / 2, 0, pose.bodyZ); a.s.position.set(0, -pose.drop * a.scale + pose.lie * .3 * a.scale, 0);
      if (a.root.userData.wings) { const w = Math.sin(t * 3 + ph) * .25; a.root.userData.wings[0].rotation.z = -.3 - w; a.root.userData.wings[1].rotation.z = .3 + w; }
    } else if (a.kind === 'animal') {
      const moving = ['walk', 'run', 'arrive', 'leave', 'march', 'follow', 'flee', 'chase', 'lead', 'enter', 'gather'].includes(act);
      a.legs.forEach((l, li) => l.rotation.x = moving ? Math.sin(t * 7 + li * Math.PI / 2 + ph) * .5 : 0);
      a.root.rotation.y = face + (moving ? 0 : 0);
      if (act === 'lie' || act === 'sleep' || act === 'rest') { a.s.position.y = -a.a.leg * .8; a.legs.forEach(l => l.rotation.x = 1.5); }
      if (act !== 'graze' && act !== 'roar' && a.head) a.head.rotation.x = Math.sin(t * 1.3 + ph) * .08;
    } else if (a.kind === 'bird') {
      const w = Math.sin(t * 14 + ph) * .7; a.wings[0].rotation.z = w; a.wings[1].rotation.z = -w;
      const r = 3 + (a.jit || .5) * 3; a.root.position.set(sp.x + Math.cos(t * .8 + ph) * r, g(sp.x, sp.z) + 4 + Math.sin(t * 1.3 + ph) * 1, sp.z + Math.sin(t * .8 + ph) * r * .6); a.root.rotation.y = -t * .8 - ph + Math.PI;
      if (act === 'land' || act === 'idle' && a.main) { }
    } else if (a.kind === 'fish') {
      if (a.tail) a.tail.rotation.y = Math.sin(t * 5) * .4;
      const wl = this.setInfo.waterLevel ?? 1.1; if (a.big) { a.root.position.set(sp.x + Math.sin(t * .4) * 2, wl - .4 + Math.sin(t * 1.2) * .5, sp.z - 6); a.root.rotation.y = Math.PI / 2 + Math.sin(t * .4) * .3; if (act === 'swallow' || act === 'roar') { } } else { a.root.position.y = wl - .2 + Math.sin(t * 3 + ph) * .2; }
    } else if (a.kind === 'snake') { a.segs.forEach((sg, k) => sg.position.x = Math.sin(t * 5 - k * .8) * .12); }
    else if (a.kind === 'baby') { if (a.on === 'manger' || this.props.some(q => q.spec.name === 'manger')) { const m = this.props.find(q => q.spec.name === 'manger'); if (m && m.pos) a.root.position.set(m.pos.x, m.pos.y + .55, m.pos.z); } else if (this.actors.some(b => b.kind === 'person')) { const mother = this.actors.find(b => b.kind === 'person' && b.main); if (mother && act !== 'lie') { a.root.position.set(mother.root.position.x, mother.root.position.y + 1.05 - (mother.s.position.y < -.1 ? .3 : 0), mother.root.position.z + .3); a.root.rotation.y = mother.root.rotation.y + Math.PI / 2; } } }
  }
  animateFx(p, t, d) {
    const F = this.fxObjs, fcs = this.focus; const cam = this.camera.position;
    const fall = (grp, speed, spread, top, drift = 0) => grp.children.forEach((m, i) => { const r = m.userData.r; const yy = top - ((t * speed + r[0] * top) % top); m.position.set(cam.x + (r[1] - .5) * spread + Math.sin(t + i) * drift, Math.max(0, yy), cam.z - 4 - r[2] * spread * .8); });
    if (F.rain) fall(F.rain, 18, 40, 22); if (F.hail) fall(F.hail, 12, 30, 22); if (F.snow) fall(F.snow, 2, 30, 18, .5); if (F.manna) fall(F.manna, 2.2, 26, 14, .4);
    if (F.firefall) F.firefall.children.forEach((m, i) => { const r = m.userData.r; const tt = (t * 1.2 + r[0] * 2) % 2; const tgt = this.props.find(q => ['altar', 'altars'].includes(q.spec.name)); const base = tgt && tgt.pos ? tgt.pos : fcs; m.position.set(base.x + (r[1] - .5) * 2 + (tgt?.spec.name === 'altars' ? 4 : 0), base.y + 1 + (2 - tt) * 12 * (p > .3 ? 1 : 3), base.z + (r[2] - .5) * 2); m.visible = p > .25; });
    if (F.swarm) F.swarm.children.forEach((m, i) => { const r = m.userData.r; m.position.set(fcs.x + Math.sin(t * (1 + r[0]) + i) * 10 * r[1], fcs.y + 1 + Math.sin(t * 2 + r[2] * 9) * 2 + r[3] * 3, fcs.z + Math.cos(t * (1 + r[2]) + i) * 6 * r[3]); });
    if (F.sparkle) F.sparkle.children.forEach((m, i) => { const r = m.userData.r; const a = t * (1 + r[0]) + i; m.position.set(fcs.x + Math.cos(a) * (1 + r[1] * 1.5), fcs.y - 1 + ((t * .8 + r[2] * 3) % 3.5), fcs.z + Math.sin(a) * (1 + r[1] * 1.5)); m.rotation.set(t, t, 0); });
    if (F.confetti) F.confetti.children.forEach((m, i) => { const r = m.userData.r; m.position.set(fcs.x + (r[1] - .5) * 12, fcs.y + 6 - ((t * 1.5 + r[0] * 7) % 7), fcs.z + (r[2] - .5) * 8); m.rotation.set(t * 3, t * 2, 0); });
    if (F.fire) F.fire.children.forEach((m, i) => { const r = m.userData.r; const life = (t * (1.2 + r[0]) + r[1]) % 1; m.position.set((r[2] - .5) * 1.4 * (1 - life), life * 2.6, (r[3] - .5) * 1.4 * (1 - life)); m.scale.setScalar(1.4 - life * 1.2); });
    if (F.fireLight) F.fireLight.intensity = 4 + Math.sin(t * 17) * 1.2;
    if (F.smoke) F.smoke.children.forEach((m, i) => { const r = m.userData.r; const top = this.fx.has('cloud') || this.fx.has('clouds') ? 12 : 4; m.position.set(fcs.x + (r[1] - .5) * 16, fcs.y + top + r[0] * 4 + Math.sin(t * .5 + i) * .5, fcs.z - 4 + (r[2] - .5) * 10); m.scale.setScalar(1 + r[3] * 2); });
    if (F.tongues) F.tongues.children.forEach(f => { const a = f.userData.a; const hp = new THREE.Vector3(); a.head.getWorldPosition(hp); f.position.set(hp.x, hp.y + .65 * (a.scale || 1) + Math.sin(t * 9 + hp.x) * .05, hp.z); f.visible = p > .2; });
    if (F.beam) { F.beam.material.opacity = .1 + Math.sin(t * 2) * .03; F.glowLight.intensity = 5 + Math.sin(t * 2) * 1.5; if (this.fx.has('light')) { const k = Math.sin(seg(p, .1, .5) * Math.PI); this.hemi.intensity = this.baseLight.hemiI + k * 2.5; } }
    if (F.flood) F.flood.position.y = lerp(.5, 7, ease(p));
    if (F.part) { const k = ease(seg(p, .05, .45)); F.part[0].position.x = -1 - k * 6; F.part[1].position.x = 1 + k * 6; F.part[0].scale.y = F.part[1].scale.y = .3 + k * .7; F.part[0].position.y = F.part[1].position.y = 1 + 4.5 * (.3 + k * .7); }
    if (F.dove) { const k = ease(seg(p, 0, .6)); const f = fcs; F.dove.root.position.set(f.x + Math.sin(t) * .3, f.y + 1.6 + (1 - k) * 14, f.z); const w = Math.sin(t * 14) * .7; F.dove.wings[0].rotation.z = w; F.dove.wings[1].rotation.z = -w; }
    if (F.frogs) F.frogs.forEach((f, i) => { const r = f.root.userData.r; const hop = (t * 1.3 + r * 3) % 1; f.root.position.y = this.ground(f.root.position.x, f.root.position.z) + Math.sin(hop * Math.PI) * .5; f.root.position.x += Math.sin(r * 30) * .01; });
    if (F.quail) F.quail.forEach((b, i) => { const r = b.root.userData.r; const k = (t * .25 + r[0]) % 1; b.root.position.set(lerp(-25, 25, k), 3 + r[1] * 4 + Math.sin(t * 3 + i) * .3, -2 - r[2] * 8); b.root.rotation.y = Math.PI / 2; const w = Math.sin(t * 16 + i) * .7; b.wings[0].rotation.z = w; b.wings[1].rotation.z = -w; });
    if (F.lightning || this.fx.has('storm')) { const flash = Math.sin(t * 1.7) > .985 || Math.sin(t * 2.9 + 1) > .99; this.hemi.intensity = this.baseLight.hemiI + (flash ? 2.5 : 0); }
    if (F.writing) { const k = seg(p, .1, .6); F.writing.children.forEach(m => { if (m.isInstancedMesh) m.count = Math.floor(k * m.instanceMatrix.count); }); }
    if (F.rainbow) F.rainbow.scale.setScalar(.2 + ease(seg(p, .1, .6)) * .8);
    if (F.tear) { const k = ease(seg(p, .4, .7)); F.tear.scale.x = 1 - k; }
    if (this.fx.has('quake')) this.shake = .2;
    if (this.fx.has('eclipse')) { const k = ease(seg(p, 0, .5)); this.hemi.intensity = lerp(this.baseLight.hemiI + .4, .25, k); }
    if (this.fx.has('calm')) { const k = ease(seg(p, .2, .6)); this.hemi.intensity = lerp(.7, 1.2, k); if ((k > .5) !== this._calmSky) { this._calmSky = k > .5; this.applySky(k > .5 ? 0x8ec9ff : 0x55606e, false, 0xfff1d6); } if (this.fxObjs.rain) this.fxObjs.rain.visible = k < .5; }
  }
  animateCamera(p, t, d) {
    const f = this.focus.clone(); const m = this.camMode; const c = this.camera; let pos, look = f.clone();
    const big = this.props.find(q => q.pos && q.def.k === 'big');
    switch (m) {
      case 'wide': { const a = lerp(-.45, .1, p); const r = 17; pos = new THREE.Vector3(f.x + Math.sin(a) * r, f.y + 7.5 - p * 1.5, f.z + Math.cos(a) * r); look = f.clone().add(new THREE.Vector3(0, 1, -4)); break; }
      case 'close': { const lead = this.actors.find(a => a.main) || this.actors[0]; if (lead) { const lp = lead.root.position.clone(); lp.y += 1.4 * (lead.scale || 1); look = lp; pos = lp.clone().add(new THREE.Vector3(Math.sin(lead.face + .5) * 4.2 + .8, .6, Math.max(2.4, Math.cos(lead.face + .5) * 4.2) + 1.2 + p * -.6)); } else pos = f.clone().add(new THREE.Vector3(2, 1.5, 6)); break; }
      case 'low': { const tgt = big ? big.pos.clone().add(new THREE.Vector3(0, 6, 0)) : f.clone().add(new THREE.Vector3(0, 3, 0)); pos = f.clone().add(new THREE.Vector3(-3 + p * 2, -.4, 7.5)); pos.y = Math.max(pos.y, this.ground(pos.x, pos.z) + .7); look = tgt.lerp(f, .35); break; }
      case 'high': pos = f.clone().add(new THREE.Vector3(0, 20 - p * 3, 12)); break;
      case 'sky': { pos = f.clone().add(new THREE.Vector3(0, 1, 9)); look = f.clone().add(new THREE.Vector3(0, lerp(0, 14, ease(p)), -10)); break; }
      case 'pan': pos = f.clone().add(new THREE.Vector3(lerp(-6, 6, p), 3.5, 10)); break;
      case 'follow': { const lead = this.actors.find(a => a.main) || this.actors[0]; const lp = lead ? lead.root.position.clone() : f; look = lp.clone().add(new THREE.Vector3(0, 1.2, 0)); pos = lp.clone().add(new THREE.Vector3(0, 3.5, 9)); break; }
      case 'top': pos = f.clone().add(new THREE.Vector3(0, 30, 6)); break;
      case 'mid': default: { const spread = Math.max(0, ...this.actors.filter(a => a.main).map(a => Math.abs(a.slot.x - f.x))); const back = 7.2 + spread * .55; pos = f.clone().add(new THREE.Vector3(lerp(-1.4, 1.4, p), 2.7 - p * .3, back - p * 1.2)); look = f.clone().add(new THREE.Vector3(0, .5, -1)); break; }
    }
    if (this.setInfo.indoor) { pos.z = Math.min(pos.z, f.z + 11); pos.y = Math.min(pos.y, 8); }
    const gmin = this.ground(pos.x, pos.z) + .8; if (!this.setInfo.sea && pos.y < gmin) pos.y = gmin; if (this.setInfo.sea && pos.y < 2) pos.y = 2;
    if (this.shake) { pos.x += (Math.random() - .5) * this.shake; pos.y += (Math.random() - .5) * this.shake; this.shake *= .9; if (this.shake < .01) this.shake = 0; }
    c.position.copy(pos); c.lookAt(look);
    this.sun.target.position.copy(f); this.sun.position.copy(f).add(this.sunOffset || new THREE.Vector3(-34, 44, 26)); this.fill.target.position.copy(f); this.fill.position.copy(f).add(new THREE.Vector3(26, 14, 34));
  }
  render() { this.renderer.render(this.scene, this.camera); }
}

// ---------------------------------------------------------------- story DSL
// beat spec: "set | cast | props | fx | cam"
//   cast: "Name:role:action, Name:role:action*4"  (role = person role, group or animal)
//   props: "ark@big~build, staff"   (@place, ~animation)
export function parseBeat(spec, text) {
  const [set, cast = '', props = '', fx = '', cam = ''] = spec.split('|').map(s => s.trim());
  const castL = cast ? cast.split(',').map(s => s.trim()).filter(Boolean).map(s => { let [main, n] = s.split('*'); const [name, role = 'man', action = 'idle'] = main.split(':').map(x => x.trim()); return { name, role, action, n: n ? +n : 1 }; }) : [];
  const propL = props ? props.split(',').map(s => s.trim()).filter(Boolean).map(s => { const m = s.match(/^([a-z_0-9]+)(?:@([a-z]+))?(?:~([a-z]+))?(?:#(\d))?$/); if (!m) { warn('bad prop ' + s); return { name: s }; } return { name: m[1], at: m[2], anim: m[3], who: m[4] ? +m[4] : 0 }; }) : [];
  return { set, cast: castL, props: propL, fx: fx ? fx.split(',').map(s => s.trim()).filter(Boolean) : [], cam: cam || null, text };
}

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

function woodMat(hex) { const k = '#wood' + hex; if (!matCache.has(k)) matCache.set(k, stdMat({ color: hex, map: makeTex('woodgrain', (g, sz) => { const r = rng(23); g.fillStyle = '#fff'; g.fillRect(0, 0, sz, sz); for (let y = 0; y < sz; y += 8) { g.fillStyle = 'rgba(60,35,15,.16)'; g.fillRect(0, y, sz, 1); for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(80,50,25,${.06 + r() * .08})`; g.fillRect(0, y + 1 + r() * 6, sz, 1); } } }, 64), roughness: .8 })); return matCache.get(k); }
function tentMat() { const k = '#tent'; if (!matCache.has(k)) matCache.set(k, stdMat({ map: makeTex('tentStripes', (g, sz) => { const cs = ['#6a4a34', '#e2d2b4', '#a0522d', '#e2d2b4']; for (let i = 0; i < 8; i++) { g.fillStyle = cs[i % 4]; g.fillRect(i * sz / 8, 0, sz / 8, sz); } }, 64), roughness: .95, side: THREE.DoubleSide })); return matCache.get(k); }
function smoothBoat(k, big) {
  const g = new THREE.Group(); const L = 3.4 * k, Wd = 1.35 * k, D = 1.0 * k;
  const prof = []; for (let i = 0; i <= 16; i++) { const t = i / 16; const y = -L + t * 2 * L; const r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y) / L, 2.2)), .55); prof.push(new THREE.Vector2(Math.max(.001, r), y)); }
  const hull = new THREE.LatheGeometry(prof, 24, 0, Math.PI); hull.rotateZ(Math.PI / 2); hull.scale(1, D, Wd);
  const hm = woodMat('#7a5232').clone(); hm.side = THREE.DoubleSide; const H = mesh(hull, hm, 1, 1, 1, 0, .78, 0); H.rotation.x = Math.PI; g.add(H);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(1, 28), woodMat('#9a7248')); deck.rotation.x = -Math.PI / 2; deck.scale.set(L * .9, Wd * .82, 1); deck.position.y = .6; deck.receiveShadow = true; g.add(deck);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 40), woodMat('#5e3e22')); rim.rotation.x = Math.PI / 2; rim.scale.set(L * .99, Wd * .99, 1); rim.position.y = .8; g.add(rim);
  const mh = big ? 8 : 5.4; g.add(mesh(new THREE.CylinderGeometry(.07 * k, .1 * k, mh, 8), mat('log'), 1, 1, 1, 0, .6 + mh / 2, 0));
  const yard = mesh(cylGeo, mat('log'), .07 * k, 3.4 * k, .07 * k, 0, .6 + mh - .4, 0); yard.rotation.x = Math.PI / 2; g.add(yard);
  const sail = new THREE.Mesh(new THREE.CylinderGeometry(4 * k, 4 * k, mh * .62, 16, 1, true, -.42, .84), stdMat({ color: '#efe6d2', roughness: .9, side: THREE.DoubleSide, map: makeTex('sailcloth', (gg, sz) => { gg.fillStyle = '#fff'; gg.fillRect(0, 0, sz, sz); gg.fillStyle = 'rgba(150,120,80,.18)'; for (let x = 0; x < sz; x += 8) gg.fillRect(x, 0, 1, sz); if (big) { gg.fillStyle = 'rgba(160,50,40,.55)'; gg.fillRect(0, sz * .4, sz, sz * .12); } }, 64) }));
  sail.rotation.y = Math.PI / 2; sail.position.set(-4 * k + .15, .6 + mh - .4 - mh * .31, 0); sail.castShadow = true; g.add(sail);
  return g;
}

function potJar(m, top) {
  const g = new THREE.Group(); const jm = m === 'wood' ? woodMat('#7a5232') : stdMat({ color: '#b5653e', roughness: .7, map: clothTex() });
  g.add(mesh(lathe('jar', [[0, 0], [.16, 0], [.24, .12], [.27, .3], [.22, .48], [.12, .58], [.11, .66], [.15, .7], [.13, .72], [0, .7]]), jm, 1, 1, 1));
  if (top) g.add(ellip(.2, .05, .2, mat(top), 0, .69, 0));
  if (m === 'wood') g.scale.setScalar(.45);
  return g;
}
