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
/*ANIMAL_TABLE*/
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
