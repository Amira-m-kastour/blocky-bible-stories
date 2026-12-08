# Second pass: speed (fewer triangles), big merged blocks, smooth architecture and key props, richer light.

# ---- lighter geometry
rep("const unitBox = new RoundedBoxGeometry(1, 1, 1, 2, .13);", "const unitBox = new RoundedBoxGeometry(1, 1, 1, 1, .09);")
rep("const ballGeo = new THREE.SphereGeometry(.5, 24, 16);", "const ballGeo = new THREE.SphereGeometry(.5, 18, 12);\nconst flowerGeo = new THREE.IcosahedronGeometry(.5, 0);\nconst blobLo = new THREE.IcosahedronGeometry(.8, 1);")
rep("const SHARED = new Set([unitBox, softBox, ballGeo, blobGeo,", "const SHARED = new Set([unitBox, softBox, ballGeo, blobGeo, flowerGeo, blobLo,")
rep("const geo = kind === 'blob' ? blobGeo : kind === 'cloud' ? blobGeo : kind === 'flower' ? ballGeo : kind === 'reed' ? reedGeo : unitBox;",
    "const geo = kind === 'blob' ? blobLo : kind === 'cloud' ? blobLo : kind === 'flower' ? flowerGeo : kind === 'reed' ? reedGeo : unitBox;")
rep("wheat: 'box'", "wheat: 'reed'") if "wheat: 'box'" in s else rep("hay: 'box', wool: 'box' };", "hay: 'box', wool: 'box', wheat: 'reed' };")
rep("const NONSOLID = new Set(['water',", "const NONSOLID = new Set(['wheat', 'water',")
# set trees use the lighter blob, prop trees the detailed one
rep("function smoothTree(R, h, kind = 'leaves', fruit = false) {", "function smoothTree(R, h, kind = 'leaves', fruit = false, lo = false) {")
rep("const b = mesh(blobGeo, lm, sz * .62", "const b = mesh(lo ? blobLo : blobGeo, lm, sz * .62")
rep("function tree(v, R, x, z, gy, kind = 'leaves', h = 4) { v.obj(smoothTree(R, h + R() * 2, kind), x, gy, z); }", "function tree(v, R, x, z, gy, kind = 'leaves', h = 4) { v.obj(smoothTree(R, h + R() * 2, kind, false, true), x, gy, z); }")
rep("function fruitTree(v, R, x, z, gy) { v.obj(smoothTree(R, 3.4 + R(), 'leaves', true), x, gy, z); }", "function fruitTree(v, R, x, z, gy) { v.obj(smoothTree(R, 3.4 + R(), 'leaves', true, true), x, gy, z); }")

# ---- textures tile across big blocks
rep("t.anisotropy = 4;", "t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping;")

# ---- big solid boxes become one mesh with world-scaled texture
rep("  constructor() { this.lists = new Map(); this.objs = []; }", "  constructor() { this.lists = new Map(); this.objs = []; this.blocks = []; }")
rep("  box(m, x0, y0, z0, x1, y1, z1) { for (let x",
    "  box(m, x0, y0, z0, x1, y1, z1) { const vol = (Math.abs(x1 - x0) + 1) * (Math.abs(y1 - y0) + 1) * (Math.abs(z1 - z0) + 1); if (vol >= 6 && !NONSOLID.has(m) && m !== 'beam') { this.blocks.push([m, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)]); return; } for (let x")
rep("    for (const o of this.objs) { o.position.multiplyScalar(s); o.scale.multiplyScalar(s); g.add(o); }",
    """    for (const [name, x0, y0, z0, x1, y1, z1] of this.blocks) { const w = x1 - x0 + 1, h = y1 - y0 + 1, d = z1 - z0 + 1; const o = new THREE.Mesh(boxGeo(w, h, d), mat(name)); o.position.set((x0 + x1) / 2 * s, (y0 + h / 2) * s, (z0 + z1) / 2 * s); o.scale.setScalar(s); o.castShadow = true; o.receiveShadow = true; o.userData.mat = name; g.add(o); }
    for (const o of this.objs) { o.position.multiplyScalar(s); o.scale.multiplyScalar(s); g.add(o); }""")
rep("function buildTerrain(T) {", r"""const boxCache = new Map();
function boxGeo(w, h, d, r = .09) {
  const k = [w, h, d, r].join(':'); if (boxCache.has(k)) return boxCache.get(k);
  const g = new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.2, h / 2.2, d / 2.2)); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (ax >= ay && ax >= az) U.setXY(i, z, y); else if (ay >= az) U.setXY(i, x, z); else U.setXY(i, x, y); }
  U.needsUpdate = true; SHARED.add(g); boxCache.set(k, g); return g;
}
function blk(w, h, d, m, x, y, z) { const o = new THREE.Mesh(boxGeo(w, h, d), typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
function buildTerrain(T) {""")
# animations that walked instanced meshes now also handle merged blocks
rep("o.children.forEach((m, mi) => { if (!m.isInstancedMesh) return;", "o.children.forEach((m, mi) => { if (!m.isMesh) return;")
rep("F.writing.children.forEach(m => { m.count = Math.floor(k * m.instanceMatrix.count); });", "F.writing.children.forEach(m => { if (m.isInstancedMesh) m.count = Math.floor(k * m.instanceMatrix.count); });")

# ---- architecture
region("function house(", "function scatter(", r"""function house(v, x, z, gy, w, d, h, m = 'brick', roof = 'plank') {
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
""")
region("function cityWall(", "function cityHouses(", r"""function cityWall(v, z, gy, x0 = -34, x1 = 34, h = 6, m = 'sandstone', gate = true) {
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
""")
region("function interiorRoom(", "\nconst SETS", r"""function interiorRoom(v, gy, floor, wall, opts = {}) {
  const W = opts.w || 11, Dz = opts.d || 9, Hh = opts.h || 6;
  v.box(floor, -W - 2, gy - 1 + .03, -Dz, W + 2, gy - 1 + .03, 9);
  v.box(wall, -W, gy, -Dz, W, gy + Hh - 1, -Dz); v.box(wall, -W, gy, -Dz, -W, gy + Hh - 1, 2); v.box(wall, W, gy, -Dz, W, gy + Hh - 1, 2);
  v.box('log', -W, gy + Hh - .4, -Dz + .5, W, gy + Hh - .4, -Dz + .5);
  if (opts.window !== false) { for (const x of [-2.5, 2.5]) { v.obj(blk(1.6, 1.1, .2, mat('light'), x, 0, 0), x, gy + 3, -Dz + .45); } }
}
""")

# ---- smooth key props
rep("P.ark = { k: 'big', f: () =>", r"""P.ark = { k: 'big', f: () => {
    const g = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(-7.2, 1.7); sh.quadraticCurveTo(-6.4, .05, -4.6, 0); sh.lineTo(4.6, 0); sh.quadraticCurveTo(6.4, .05, 7.2, 1.7); sh.lineTo(7.4, 3.1); sh.lineTo(-7.4, 3.1); sh.closePath();
    const hull = new THREE.ExtrudeGeometry(sh, { depth: 3.8, bevelEnabled: true, bevelThickness: .25, bevelSize: .2, bevelSegments: 3, curveSegments: 18 }); hull.translate(0, 0, -1.9); g.add(mesh(hull, woodMat('#8a6038'), 1, 1, 1));
    g.add(blk(9.5, 2.1, 3.4, woodMat('#9a7046'), 0, 4.15, 0));
    const roof = new THREE.Shape(); roof.moveTo(-5.3, 0); roof.lineTo(0, 1.4); roof.lineTo(5.3, 0); roof.closePath(); const rg = new THREE.ExtrudeGeometry(roof, { depth: 4.2, bevelEnabled: true, bevelThickness: .1, bevelSize: .1, bevelSegments: 2 }); rg.translate(0, 0, -2.1); g.add(mesh(rg, woodMat('#6e4a2a'), 1, 1, 1, 0, 5.2, 0));
    g.add(blk(1.5, 1.7, .2, darkGlass(), -.5, 4, 1.75)); for (const x of [-3.6, 2.2, 3.6]) g.add(blk(.6, .5, .12, darkGlass(), x, 4.6, 1.72));
    const rail = woodMat('#5e3e22'); g.add(blk(14.6, .18, .25, rail, 0, 3.25, 2.05), blk(14.6, .18, .25, rail, 0, 3.25, -2.05));
    return g; }, _old: () =>""")
rep("P.boat = { k: 'center', f: () =>", "P.boat = { k: 'center', f: () => smoothBoat(1, false), _old: () =>")
rep("P.ship = { k: 'center', f: () =>", "P.ship = { k: 'center', f: () => smoothBoat(1.7, true), _old: () =>")
rep("P.tent = { k: 'big', f: () =>", r"""P.tent = { k: 'big', f: () => {
    const g = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(-2.7, 0); sh.quadraticCurveTo(-1.2, 1.4, 0, 2.7); sh.quadraticCurveTo(1.2, 1.4, 2.7, 0); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 2, curveSegments: 12 }); geo.translate(0, 0, -1.7);
    g.add(mesh(geo, tentMat(), 1, 1, 1)); const door = new THREE.Shape(); door.moveTo(-.7, 0); door.lineTo(0, 1.5); door.lineTo(.7, 0); door.closePath(); g.add(mesh(new THREE.ShapeGeometry(door), darkGlass(), 1, 1, 1, 0, .02, 1.8));
    for (const x of [-2.9, 2.9]) for (const z of [-1.6, 1.6]) g.add(mesh(cylGeo, mat('log'), .08, .5, .08, x, .25, z));
    return g; }, _old: () =>""")
rep("P.wall = { k: 'big', f: () => vg(v => { for (let x = -24; x <= 24; x++) for (let y = 0; y < 14; y++) v.put((x * 3 + y) % 7 ? 'sandstone' : 'brick', x, y, 0);",
    "P.wall = { k: 'big', f: () => vg(v => { for (let x = -24; x <= 24; x += 8) v.box(x % 16 ? 'sandstone' : 'brick', x, 0, 0, Math.min(24, x + 7), 13, 0);")
rep("P.gate = { k: 'big', f: () => vg(v => { for (let x = -10; x <= 10; x++) for (let y = 0; y < 12; y++) if (!(Math.abs(x) < 3 && y < 8)) v.put('sandstone', x, y, 0);",
    "P.gate = { k: 'big', f: () => vg(v => { v.box('sandstone', -10, 0, 0, -3, 11, 0); v.box('sandstone', 3, 0, 0, 10, 11, 0); v.box('sandstone', -2, 8, 0, 2, 11, 0); v.box('plank', -2, 0, -1, -2, 7, -1); v.box('plank', 2, 0, -1, 2, 7, -1);")
s += r"""
function woodMat(hex) { const k = '#wood' + hex; if (!matCache.has(k)) matCache.set(k, stdMat({ color: hex, map: makeTex('woodgrain', (g, sz) => { const r = rng(23); g.fillStyle = '#fff'; g.fillRect(0, 0, sz, sz); for (let y = 0; y < sz; y += 8) { g.fillStyle = 'rgba(60,35,15,.35)'; g.fillRect(0, y, sz, 1); for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(80,50,25,${.06 + r() * .08})`; g.fillRect(0, y + 1 + r() * 6, sz, 1); } } }, 64), roughness: .8 })); return matCache.get(k); }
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
"""

# ---- light and colour: deeper sky, stronger warm sun, less flat fill
rep("this.renderer.toneMappingExposure = 1.12;", "this.renderer.toneMappingExposure = 1.0;")
rep("this.hemi.intensity = hemiI * .8; this.sun.intensity = sunI * 1.25; this.fill.intensity = sunI * .18;", "this.hemi.intensity = hemiI * .55; this.sun.intensity = sunI * 1.5; this.fill.intensity = sunI * .14;")
rep("this.baseLight = { hemiI: hemiI * .8, sunI };", "this.baseLight = { hemiI: hemiI * .55, sunI };")
rep("const top = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.15), hsl.l * (night ? .55 : .72));", "const top = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.25), hsl.l * (night ? .5 : .56));")
rep("const hor = base.clone().lerp(new THREE.Color(night ? 0x2a3050 : 0xffffff), night ? .2 : .38);", "const hor = base.clone().lerp(new THREE.Color(night ? 0x2a3050 : 0xfff6ea), night ? .2 : .3);")
rep("this.scene.environmentIntensity = night ? .25 : .55;", "this.scene.environmentIntensity = night ? .2 : .42;")
rep("const TERRAIN_COL = { grass: [86, 150, 58],", "const TERRAIN_COL = { grass: [74, 138, 46],")

# ---- terrain UVs for the detail texture, grass tufts, deeper sky, more aerial haze
rep("const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));",
    "const uv = new Float32Array(nx * nz * 2); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { uv[(j * nx + i) * 2] = i * .35; uv[(j * nx + i) * 2 + 1] = j * .35; }\n  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));")
rep("  return m;\n}\n// fine speckle", """  const grp = new THREE.Group(); grp.add(m); grp.userData.terrain = true;
  // grass tufts on grassy ground near the stage
  const spots = []; const R = rng(99);
  for (let x = Math.max(x0, -28); x <= Math.min(x1, 28); x++) for (let z = Math.max(z0, -22); z <= Math.min(z1, 14); z++) { if (TOP.get(x + ',' + z) !== 'grass') continue; for (let k = 0; k < 2; k++) if (R() < .55) spots.push(x + R() - .5, z + R() - .5); }
  if (spots.length) {
    const tg = new THREE.ConeGeometry(.07, .42, 3, 1); tg.translate(0, .21, 0); const parts = [];
    const n = spots.length / 2; const im = new THREE.InstancedMesh(tg, stdMat({ color: '#ffffff', roughness: .9 }), n * 3); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), c = new THREE.Color(); let k = 0;
    const gnd = (x, z) => { const fx = Math.floor(x), fz = Math.floor(z), tx = x - fx, tz = z - fz, at = (a, b) => S.get(a + ',' + b) ?? 0; return lerp(lerp(at(fx, fz), at(fx + 1, fz), tx), lerp(at(fx, fz + 1), at(fx + 1, fz + 1), tx), tz); };
    for (let i = 0; i < n; i++) for (let b = 0; b < 3; b++) { const x = spots[i * 2] + (R() - .5) * .25, z = spots[i * 2 + 1] + (R() - .5) * .25; e.set((R() - .5) * .6, R() * 6, (R() - .5) * .6); q.setFromEuler(e); V.set(x, gnd(x, z) - .02, z); const sc = .6 + R() * .9; Sc.set(sc, sc * (.8 + R() * .6), sc); M.compose(V, q, Sc); im.setMatrixAt(k, M); c.setRGB(.2 + R() * .12, .42 + R() * .18, .12 + R() * .06, THREE.SRGBColorSpace); im.setColorAt(k++, c); }
    im.receiveShadow = true; im.castShadow = false; grp.add(im);
  }
  return grp;
}
// fine speckle""")
rep("const top = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.25), hsl.l * (night ? .5 : .56));", "const top = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.4), hsl.l * (night ? .5 : .47));")
rep("this.scene.fog.near = fogNear * 1.1; this.scene.fog.far = fogFar * 1.25;", "this.scene.fog.near = fogNear * .75; this.scene.fog.far = fogFar * 1.2;")

# ---- round 3: subtler textures, smaller grass, boulders, brighter nights
rep("const tg = new THREE.ConeGeometry(.07, .42, 3, 1); tg.translate(0, .21, 0);", "const tg = new THREE.ConeGeometry(.035, .24, 3, 1); tg.translate(0, .12, 0);")
rep("const sc = .6 + R() * .9;", "const sc = .7 + R() * .6;")
rep("uv[(j * nx + i) * 2] = i * .35; uv[(j * nx + i) * 2 + 1] = j * .35;", "uv[(j * nx + i) * 2] = i * .22; uv[(j * nx + i) * 2 + 1] = j * .22;")
rep("for (let i = 0; i < 900; i++) { const v = 200 + r() * 55 | 0;", "for (let i = 0; i < 700; i++) { const v = 232 + r() * 23 | 0;")
s = s.replace("g.fillStyle = 'rgba(0,0,0,.18)';", "g.fillStyle = 'rgba(0,0,0,.07)';").replace("g.fillStyle = 'rgba(60,35,15,.35)';", "g.fillStyle = 'rgba(60,35,15,.16)';")
rep("const ORGANIC = { leaves: 'blob',", "const ORGANIC = { rock: 'rock', leaves: 'blob',")
rep("const NONSOLID = new Set(['wheat',", "const NONSOLID = new Set(['rock', 'wheat',")
rep("const geo = kind === 'blob' ? blobLo :", "const geo = kind === 'rock' ? rockGeo : kind === 'blob' ? blobLo :")
rep("if (kind === 'blob' || kind === 'cloud') {", "if (kind === 'rock') { const k = 1.05 + r1 * .5; e.set(r2 * 6, r3 * 6, r1 * 6); q.setFromEuler(e); V.set((x + (r2 - .5) * .3) * s, (y + .35) * s, (z + (r3 - .5) * .3) * s); Sc.set(k * s, k * s * (.6 + r2 * .3), k * s * (.8 + r3 * .3)); m4.compose(V, q, Sc); }\n        else if (kind === 'blob' || kind === 'cloud') {")
rep("const reedGeo = new THREE.CylinderGeometry(.06, .09, 1, 6);", "const reedGeo = new THREE.CylinderGeometry(.06, .09, 1, 6);\nconst rockGeo = (() => { const g = new THREE.IcosahedronGeometry(.62, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + Math.sin(x * 7.1 + y * 3.3) * .08 + Math.sin(z * 6.3 - x * 2.1) * .07; p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; })();")
rep("const SHARED = new Set([unitBox,", "const SHARED = new Set([rockGeo, unitBox,")
rep("this.hemi.intensity = hemiI * .55;", "this.hemi.intensity = hemiI * (night || info.dark || fx.has('dark') ? 1.7 : .55);")
rep("this.baseLight = { hemiI: hemiI * .55, sunI };", "this.baseLight = { hemiI: hemiI * (night || info.dark || fx.has('dark') ? 1.7 : .55), sunI };")

# ---- checkered stone floors (palace, temple) as a real tiled texture
rep("  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color'",
    """  const t00 = TOP.get('0,0'), t10 = TOP.get('1,0'); const checker = t00 && t10 && t00 !== t10 && TOP.get('1,1') === t00 && ['marble', 'black', 'sandstone'].includes(t00);
  if (checker) { const ca = TERRAIN_COL[t00], cb = TERRAIN_COL[t10]; T.checkTex = makeTex('check' + t00 + t10, (g, sz) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const c = (i + j) % 2 ? cb : ca; g.fillStyle = `rgb(${c})`; g.fillRect(i * sz / 2, j * sz / 2, sz / 2, sz / 2); } g.strokeStyle = 'rgba(40,30,20,.35)'; g.lineWidth = 1; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * sz / 2, 0); g.lineTo(i * sz / 2, sz); g.stroke(); g.beginPath(); g.moveTo(0, i * sz / 2); g.lineTo(sz, i * sz / 2); g.stroke(); } }, 64); for (let i = 0; i < col.length; i++) col[i] = 1; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { uv[(j * nx + i) * 2] = (x0 + i + .5) / 2; uv[(j * nx + i) * 2 + 1] = (z0 + j + .5) / 2; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color'""")
rep("const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0, map: groundDetail() }));",
    "const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: T.checkTex ? .3 : .93, metalness: 0, map: T.checkTex || groundDetail() }));")

# ---- small everyday props, smooth
rep("P.jar = { k: 'ground', f: () =>", "P.jar = { k: 'ground', f: () => potJar('clay', null), _old: () =>")
rep("P.oil = { k: 'ground', f: () =>", "P.oil = { k: 'ground', f: () => potJar('clay', 'gold'), _old: () =>")
rep("P.flour = { k: 'ground', f: () =>", "P.flour = { k: 'ground', f: () => potJar('clay', 'white'), _old: () =>")
rep("P.bread = { k: 'ground', f: () =>", "P.bread = { k: 'ground', f: () => { const g = new THREE.Group(); const bm = stdMat({ color: '#c88a44', roughness: .7 }); for (let i = 0; i < 5; i++) { const b = ellip(.34, .16, .22, bm, (i % 3) * .36 - .36, .08 + (i / 3 | 0) * .13, (i / 3 | 0) * .05); b.rotation.y = i * .7; g.add(b); } return g; }, _old: () =>")
rep("P.coins = { k: 'ground', f: () =>", "P.coins = { k: 'ground', f: () => { const g = new THREE.Group(); const R = rng(41); for (let i = 0; i < 14; i++) { const c = mesh(cylGeo, mat('gold'), .13, .025, .13, (R() - .5) * .4, .015 + (i % 4) * .026, (R() - .5) * .4); c.rotation.set((R() - .5) * .3, 0, (R() - .5) * .3); g.add(c); } return g; }, _old: () =>")
rep("P.lamp = { k: 'hand', f: () =>", "P.lamp = { k: 'hand', f: () => { const g = new THREE.Group(); g.add(mesh(lathe('lamp', [[0, -.05], [.1, -.04], [.12, .02], [.06, .06], [0, .06]]), mat('clay'), 1, 1, 1.4)); g.add(ellip(.06, .12, .06, mat('flame'), .1, .1, 0)); const l = new THREE.PointLight(0xffc070, 1.8, 4.5); l.position.y = .3; g.add(l); return g; }, _old: () =>")
rep("P.cup = { k: 'hand', f: () =>", "P.cup = { k: 'hand', f: () => mesh(lathe('cup', [[0, -.08], [.06, -.08], [.02, -.05], [.02, .02], [.08, .05], [.085, .14], [.075, .14], [0, .07]]), mat('silver'), 1, 1, 1), _old: () =>")
rep("P.well = { k: 'center', f: () =>", "P.well = { k: 'center', f: () => { const g = new THREE.Group(); g.add(mesh(lathe('well', [[.55, 0], [.9, 0], [.92, .75], [.86, .82], [.6, .82], [.55, .6]], 32), mat('stone'), 1, 1, 1)); g.add(mesh(cylGeo, mat('water'), 1.1, .02, 1.1, 0, .55, 0)); for (const x of [-.85, .85]) g.add(mesh(cylGeo, mat('log'), .1, 1.6, .1, x, 1.5, 0)); const bar = mesh(cylGeo, mat('log'), .08, 1.9, .08, 0, 2.2, 0); bar.rotation.z = Math.PI / 2; g.add(bar); g.add(mesh(cylGeo, mat('brown'), .02, .9, .02, 0, 1.75, 0), potJar('wood', null).translateY(1.2).translateX(0)); return g; }, _old: () =>")
rep("if (fx.has('sparkle') || fx.has('heal') || fx.has('shine')) F.sparkle = particles(40, 'star', .1);", "if (fx.has('sparkle') || fx.has('heal') || fx.has('shine')) F.sparkle = particles(46, 'star', .055);")
s += r"""
function potJar(m, top) {
  const g = new THREE.Group(); const jm = m === 'wood' ? woodMat('#7a5232') : stdMat({ color: '#b5653e', roughness: .7, map: clothTex() });
  g.add(mesh(lathe('jar', [[0, 0], [.16, 0], [.24, .12], [.27, .3], [.22, .48], [.12, .58], [.11, .66], [.15, .7], [.13, .72], [0, .7]]), jm, 1, 1, 1));
  if (top) g.add(ellip(.2, .05, .2, mat(top), 0, .69, 0));
  if (m === 'wood') g.scale.setScalar(.45);
  return g;
}
"""

# ---- desert boulders in sandstone colour
rep("function rocks(v, R, ground, n, m = 'rock') {", "function rocks(v, R, ground, n, m = 'rock') { if (m === 'sandstone') m = 'sandrock';")
rep("const ORGANIC = { rock: 'rock',", "const ORGANIC = { sandrock: 'rock', rock: 'rock',")
rep("const NONSOLID = new Set(['rock',", "const NONSOLID = new Set(['sandrock', 'rock',")
rep("  clay: [170, 100, 70],", "  clay: [170, 100, 70], sandrock: [196, 160, 110],")

# ---- open sea reaches the horizon; softer heavenly beam
rep("    const big = w * d > 60; const geo = new THREE.PlaneGeometry(w, d,", "    const big = w * d > 60; const sea = w * d > 2400; const geo = new THREE.PlaneGeometry(w, d,")
rep("geo.rotateX(-Math.PI / 2);\n    const m = new THREE.Mesh(geo, mat(name));", "geo.rotateX(-Math.PI / 2);\n    const m = new THREE.Mesh(geo, mat(name)); if (sea) { const far = new THREE.Mesh(new THREE.PlaneGeometry(600, 400).rotateX(-Math.PI / 2), mat(name)); far.position.set(0, (y + .85) * s - .04, -150); far.receiveShadow = true; far.userData.mat = name; out.push(far); }")
rep("    m = new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: .22, depthWrite: false });", "    m = new THREE.MeshBasicMaterial({ color: 0xffe7a0, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });")
rep("F.beam.material.opacity = .16 + Math.sin(t * 2) * .05;", "F.beam.material.opacity = .1 + Math.sin(t * 2) * .03;")
rep("m.roughness = .07; m.metalness = .15; m.opacity = .86;", "m.roughness = .2; m.metalness = .1; m.opacity = .9;")
rep("U.bot.value.copy(hor.clone().multiplyScalar(.85));", "U.bot.value.copy(hor);")

# ---- second smoothing pass removes terracing on stepped hills
rep("  H.smooth = S; v.T = { H, TOP, S, x0, x1, z0, z1 }; return H;", """  for (let pass = 0; pass < 2; pass++) { const S2 = new Map(); for (const [k] of H) { const [x, z] = k.split(',').map(Number); let sum = 0, w = 0; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const hh = S.get((x + dx) + ',' + (z + dz)); if (hh === undefined) continue; const ww = dx || dz ? 1 : 2; sum += hh * ww; w += ww; } S2.set(k, sum / w); } for (const [k, v2] of S2) S.set(k, inStage(...k.split(',').map(Number)) && Math.abs(H.get(k) - v2) < .6 ? lerp(v2, H.get(k), .5) : v2); }
  H.smooth = S; v.T = { H, TOP, S, x0, x1, z0, z1 }; return H;""")
rep("function vnoise(x, z) { return Math.sin(x * .37 + Math.sin(z * .21) * 2) * .5 + Math.sin(z * .43 - x * .13 + 1.7) * .35 + Math.sin((x + z) * 1.7) * .15; }",
    "function vnoise(x, z) { return Math.sin(x * .27 + Math.sin(z * .19) * 2) * .55 + Math.sin(z * .31 - x * .11 + 1.7) * .45; }")

# ---- continuous (unrounded) terrain heights: no terraces to smooth away
_lines = s.split('\n')
for _i, _l in enumerate(_lines):
    if 'terrain(v, R, {' in _l or _l.startswith('function backHills('):
        _lines[_i] = _l.replace('Math.round(', '(')
s = '\n'.join(_lines)
rep("m.receiveShadow = true; m.castShadow = true; m.userData.terrain = true;", "m.receiveShadow = true; m.castShadow = false; m.userData.terrain = true;")
rep("this.sun.shadow.normalBias = .03;", "this.sun.shadow.normalBias = .05;")
rep("(hashStr(x + ':' + z) % 4 === 0 ? 'sand' : 'grass')", "(vnoise(x * 1.9 + 3, z * 1.9) > .74 ? 'sand' : 'grass')")
rep("(hashStr(x + ':' + z) % 5 === 0 ? 'rock' : 'sand')", "(vnoise(x * 1.9, z * 1.9 + 5) > .66 ? 'rock' : 'sand')")
rep("hashStr(x + ',' + z) % 3 ? 'sand' : 'dirt'", "vnoise(x * 1.5, z * 1.5) > -.3 ? 'sand' : 'dirt'")

# ---- an apron of ground around each set so the edge of the world never shows
rep("  const grp = new THREE.Group(); grp.add(m); grp.userData.terrain = true;", """  const grp = new THREE.Group(); grp.add(m); grp.userData.terrain = true;
  { let mn = 1e9, r = 0, g2 = 0, b2 = 0, n2 = 0; for (let i = 0; i < nx; i++) for (const j of [0, nz - 1]) { const p = (j * nx + i) * 3; mn = Math.min(mn, pos[p + 1]); r += col[p]; g2 += col[p + 1]; b2 += col[p + 2]; n2++; }
    for (let i = 1; i < pos.length; i += 3) mn = Math.min(mn, pos[i]);
    const ap = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color(r / n2, g2 / n2, b2 / n2), roughness: .95 })); ap.position.set((x0 + x1) / 2, mn - .06, (z0 + z1) / 2); ap.receiveShadow = true; grp.add(ap); }""")
