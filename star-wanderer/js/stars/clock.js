// js/stars/clock.js — とけい坂の星 (DESIGN 6.4; the mood of an old European puzzle town: slopes, a clock
// tower, tea, people who set you riddles). Three original riddles, solved with the body:
//   1 「ばらばらの 看板」 — find the one spot from which six hanging pieces line up into one sign (parallax)
//   2 「時計屋の 歯車」   — fill a gap of 9 with gears so the right gear turns clockwise: 2 + 3 + 4 (not 4 + 5)
//   3 「お茶の 時間」     — set the hands: between 12 and 6, minute hand straight up, hands at a right angle → 3:00
import * as THREE from 'three';
import { Planet, grabTrack, pcClick, noise3 } from '../planet.js';
import { envState } from '../env.js';
import { glowSprite, gearGeometry, Motes, TAU } from '../fx.js';
import { Board, FONT } from '../ui.js';
import { STAR_INFO } from './index.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const AFTERNOON = envState({
  top: '#5a7ab8', horizon: '#ffd79a', bottom: '#9a7a6a', sunDir: V(-0.6, 0.35, -0.7), sunColor: '#ffcf80', sunSize: 0.04,
  hemiSky: '#ffe2b8', hemiGround: '#6a4a3a', hemi: 1.0, light: '#ffd8a0', lightInt: 1.6, fog: '#f0c890', fogDensity: 0.006,
});
const EVENING = envState({
  top: '#3a3a7a', horizon: '#ff9a6a', bottom: '#5a4a6a', sunDir: V(-0.6, 0.06, -0.7), sunColor: '#ff8a50', sunSize: 0.05,
  hemiSky: '#ffc0a0', hemiGround: '#4a3a4a', hemi: 0.9, light: '#ffb080', lightInt: 1.1, fog: '#c89080', fogDensity: 0.007,
});

// the riddle 1 viewpoint, next to the cat on the fountain's rim, looking into the alley
const FOUNT = [0, -4.2];
const VIEW = [-2.75, -3.1];
const ALLEY = [-8.5, -11.5];
const SHOP = [-12.5, -15.5];
const TOWER = [7, -13];
const DIAL = [5.2, -9.6];
const LAMPS = [[3.5, -1.5], [-3.8, 1.2], [9, -6], [-9, -4], [2, 9], [-7, 10], [14, 4], [-15, 5], [8, 18], [-6, 22], [18, 16], [-2, 30]];

export async function build(app, opts = {}) {
  const save = app.save;
  const p = new Planet(app, { id: 'clock', ...STAR_INFO.clock, grade: { hue: 0.08, pull: 0.15, sat: 1.05, light: 1.0, tint: new THREE.Color('#ffd8a0'), tintAmt: 0.06 } });
  const cleared = opts.clear || (save.lights.clock && !opts.retry);
  p.hillAmp = 0.5;
  p.env = envState();
  const setEnv = (a, b, k) => { for (const key of Object.keys(a)) { const x = a[key], y = b[key]; if (x.isColor) p.env[key].copy(x).lerp(y, k); else if (x.isVector3) p.env[key].copy(x).lerp(y, k).normalize(); else p.env[key] = x + (y - x) * k; } };
  setEnv(AFTERNOON, EVENING, cleared ? 1 : 0);
  // a cobbled spiral street around the planet
  p.groundColor = (c, d) => {
    const lat = Math.acos(d.y), lon = Math.atan2(d.z, d.x);
    const s = Math.sin(lat * 9 + lon * 1.0);
    const n = noise3(d.x * 30, d.y * 30, d.z * 30);
    if (s > 0.55) c.setHSL(0.08, 0.18, 0.42 + n * 0.12); else c.setHSL(0.22, 0.38, 0.32 + n * 0.08);
  };
  await p.load(['clock_tower', 'townhouse_a', 'townhouse_b', 'townhouse_c', 'townhouse_d', 'shopfront', 'fountain', 'gas_lamp', 'bench', 'cafe_table', 'parasol', 'barrel', 'crate', 'hand_cart', 'flower_planter', 'stone_bridge', 'char_baker', 'char_flower_girl', 'char_clockmaker', 'char_gentleman', 'cat']);
  p.buildGround(60);
  // the town
  const towerKeep = ['minute-hand-front', 'hour-hand-front', 'minute-hand-right', 'hour-hand-right', 'minute-hand-back', 'hour-hand-back', 'minute-hand-left', 'hour-hand-left'];
  const tower = p.add('clock_tower', TOWER[0], TOWER[1], p.faceYaw(...TOWER, 0, 0), 1.1, { keep: towerKeep, collide: 2.0, glowIdx: 13 });
  const towerBase = {};
  for (const k of towerKeep) if (tower[k]) towerBase[k] = tower[k].quaternion.clone();
  p.add('fountain', FOUNT[0], FOUNT[1], 0, 1.4, { collide: 1.5, glowIdx: 14 });
  const houses = [
    ['townhouse_a', 15, -4, 0.75], ['townhouse_b', -9, 3, 0.9], ['townhouse_c', 13, 9, 0.7], ['townhouse_d', -15, -3, 0.85], ['townhouse_b', 16, -15, 0.9], ['townhouse_c', -2, -19, 0.7],
    ['townhouse_a', -6, 16, 0.7], ['townhouse_d', 7, 16, 0.85], ['townhouse_c', -16, 14, 0.7], ['townhouse_b', 20, 26, 0.9], ['townhouse_a', -20, 28, 0.7], ['townhouse_d', 4, 36, 0.85], ['townhouse_b', -12, -26, 0.9], ['townhouse_c', 24, -2, 0.7],
  ];
  for (const [n, x, z, s] of houses) p.add(n, x, z, p.faceYaw(x, z, 0, -2), s, { collide: n === 'townhouse_b' ? 3.2 : 4 });
  // the three shops (signs show which is which)
  const shops = [['パン', 5.2, 2.6, '#ffe7b0'], ['花', -5.6, 0.2, '#ffc0d8'], ['時計', ...SHOP, '#d8e8ff']];
  for (const [label, x, z, col] of shops) {
    p.add('shopfront', x, z, p.faceYaw(x, z, 0, -3), 1.15, { collide: 2.2, glowIdx: 15 });
    if (label === '時計') continue; // its sign is broken (riddle 1)
    const b = new Board(256, 128, 0.7);
    b.ctx.fillStyle = '#3a2a1a'; b.ctx.beginPath(); b.ctx.roundRect(8, 8, 240, 112, 20); b.ctx.fill();
    b.ctx.fillStyle = col; b.ctx.font = `800 64px ${FONT}`; b.ctx.textAlign = 'center'; b.ctx.fillText(label, 128, 86); b.tex.needsUpdate = true;
    p.placeObj(b.mesh, x, z, p.faceYaw(x, z, 0, -3), 1, 3.6);
    b.mesh.position.add(p.dir(0, -3).sub(p.dir(x, z)).setLength(1.6));
  }
  for (const [x, z, y] of [[3.2, -6.5, 0.4], [-3.5, 3.6, -0.5], [10, 3, 1]]) p.add('bench', x, z, y, 1.1, { collide: 0.7 });
  for (const [x, z] of [[2.8, -0.2], [-2.6, -0.6], [6.5, -2.2]]) { p.add('cafe_table', x, z, 0, 1, { collide: 0.7 }); p.add('parasol', x, z, 0, 0.9); }
  for (const [n, x, z] of [['barrel', -10, -9], ['barrel', -10.6, -8.2], ['crate', 9.5, -8], ['crate', 9.8, -7], ['hand_cart', -6.5, -7.5], ['flower_planter', -4.6, 2.4], ['flower_planter', -6.2, 2.2], ['barrel', 12, 4], ['crate', -12, 7]]) p.add(n, x, z, x + z, 1.05, { collide: 0.5 });
  p.add('stone_bridge', 0, 24, 0, 0.7);
  // gas lamps: lit one after another from the plaza when the clock runs again (glow index 1..12)
  const lampOrder = LAMPS.map((l, i) => [i, Math.hypot(l[0] - FOUNT[0], l[1] - FOUNT[1])]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  LAMPS.forEach(([x, z], i) => p.add('gas_lamp', x, z, i, 1.1, { glowIdx: 1 + lampOrder.indexOf(i), collide: 0.3 }));
  const lampsLit = { v: cleared ? 13 : 0 };
  // the shoe-shaped stone at the viewpoint
  const shoe = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), new THREE.MeshLambertMaterial({ color: 0x5a4a3a }));
  shoe.geometry.scale(0.7, 1.3, 1);
  shoe.rotation.x = -Math.PI / 2;
  const shoeG = new THREE.Group(); shoeG.add(shoe); shoe.position.y = 0.03;
  p.placeObj(shoeG, VIEW[0], VIEW[1], Math.atan2(ALLEY[0] - VIEW[0], ALLEY[1] - VIEW[1]));
  // the people
  const baker = p.person('char_baker', 3.2, -2.1, p.faceYaw(3.2, -2.1, 0, 0), { title: 'パン屋', lines: ['あら、旅の 方。お茶を お出し したいのに、まだ お茶の 時間に ならないのよ。', '塔の 時計が 止まって から、ずっと 午後の まま。お湯も 沸かないの。', '時計屋さんの 看板が、ばらばらに なって しまったの。でもね、ある 場所から 見ると、ちゃんと 一枚の 絵に 見えるのよ。その 場所は どこかしら？'] });
  const florist = p.person('char_flower_girl', -4.4, -0.8, p.faceYaw(-4.4, -0.8, 0, 0), { title: '花屋', lines: ['時計屋の おじいさんなら 直せるんだけど……看板が こわれて、お店が 見つからないの。'] });
  const maker = p.person('char_clockmaker', SHOP[0] + 2.4, SHOP[1] + 2.6, p.faceYaw(SHOP[0] + 2.4, SHOP[1] + 2.6, 0, 0), { title: '時計屋', lines: ['……おや、どうして ここが わかったんだい。'], talk: 3.2 });
  const gent = p.person('char_gentleman', -3.6, 4.2, p.faceYaw(-3.6, 4.2, 0, 0), { title: '紳士', lines: ['ナゾは 解く ために ある。そして お茶は、ナゾの あとが いちばん うまい。'] });
  const catA = p.person('cat', -2.2, -3.65, p.faceYaw(-2.2, -3.65, ...ALLEY), { scale: 1.6, clip: 'Lounge', lift: 0 });
  if (catA) catA.root.position.setLength(p.R + p.height(p.dir(-2.2, -3.65)) + 0.42);
  p.person('cat', 9, 1.5, 2, { scale: 1.6, clip: 'Lie down' });
  // takeoff above the fountain
  p.takeoff(FOUNT[0] + 2.6, FOUNT[1] - 0.6, 0xffd9a0, 1.2);

  // ---------- riddle 1: the scattered sign ----------
  const dV = p.dir(...VIEW);
  const eye = dV.clone().multiplyScalar(p.R + p.height(dV) + 1.5);
  const fwd = p.dir(...ALLEY).sub(dV); fwd.addScaledVector(dV, -fwd.dot(dV)).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, dV).normalize();
  const signTex = (() => {
    const c = document.createElement('canvas'); c.width = 768; c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#2e2216'; x.beginPath(); x.roundRect(10, 10, 748, 492, 40); x.fill();
    x.strokeStyle = '#d8b878'; x.lineWidth = 12; x.stroke();
    // a teapot
    x.fillStyle = '#f2e4c8';
    x.beginPath(); x.ellipse(300, 270, 150, 120, 0, 0, TAU); x.fill();
    x.fillRect(240, 130, 120, 30); x.beginPath(); x.arc(300, 125, 22, 0, TAU); x.fill();
    x.beginPath(); x.moveTo(440, 250); x.quadraticCurveTo(520, 220, 540, 150); x.lineTo(560, 160); x.quadraticCurveTo(540, 260, 445, 310); x.fill();
    x.lineWidth = 26; x.strokeStyle = '#f2e4c8'; x.beginPath(); x.arc(150, 270, 60, Math.PI * 0.5, Math.PI * 1.5); x.stroke();
    // an arrow
    x.fillStyle = '#ffcf6a';
    x.beginPath(); x.moveTo(470, 400); x.lineTo(660, 400); x.lineTo(660, 360); x.lineTo(740, 430); x.lineTo(660, 500 - 4); x.lineTo(660, 460); x.lineTo(470, 460); x.fill();
    x.fillStyle = '#d8e8ff'; x.font = `800 72px ${FONT}`; x.fillText('時計', 60, 470);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const W = 1.5, H = 1.0, REF = 6; // the sign seen at 6 m
  const depths = [2.2, 7.8, 4.1, 9, 3.0, 5.6];
  const pieces = [];
  for (let i = 0; i < 6; i++) {
    const cx = i % 3, cy = Math.floor(i / 3);
    const g = new THREE.PlaneGeometry(W / 3, H / 2);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + uv.getX(k)) / 3, 1 - (cy + 1 - uv.getY(k)) / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: signTex, side: THREE.DoubleSide }));
    const u = (cx - 1) * (W / 3), v = (0.5 - cy) * (H / 2) - H / 4 + 0.25;
    const target = eye.clone().addScaledVector(fwd, REF).addScaledVector(right, u).addScaledVector(dV, v);
    const d = depths[i], k = d / REF;
    const pos = eye.clone().addScaledVector(fwd, d).addScaledVector(right, u * k).addScaledVector(dV, v * k);
    m.position.copy(pos);
    m.scale.setScalar(k);
    const look = new THREE.Matrix4().makeBasis(right, dV, fwd.clone().negate());
    m.quaternion.setFromRotationMatrix(look);
    p.group.add(m);
    // a string up to nothing (they hang)
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 3, 3), new THREE.MeshBasicMaterial({ color: 0x3a3028 }));
    str.position.y = (H / 4) + 1.5; m.add(str);
    pieces.push({ m, pos, target, k, str });
  }
  const r1 = { done: cleared, hold: 0, t: 0, slide: cleared ? 1 : 0 };
  if (cleared) for (const pc of pieces) { pc.m.position.copy(pc.target); pc.m.scale.setScalar(1); pc.str.visible = false; }

  // ---------- riddle 2: the gears ----------
  const benchAt = [SHOP[0] + 1.2, SHOP[1] + 3.4];
  const bench = new THREE.Group();
  p.placeObj(bench, benchAt[0], benchAt[1], p.faceYaw(...benchAt, 0, 0));
  p.colliders.push({ dir: p.dir(...benchAt), r: 0.6 });
  const wood = new THREE.MeshLambertMaterial({ color: 0x7a5232 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.6), wood); top.position.y = 0.85; bench.add(top);
  for (const [x, z] of [[-0.62, -0.25], [0.62, -0.25], [-0.62, 0.25], [0.62, 0.25]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 0.06), wood); l.position.set(x, 0.425, z); bench.add(l); }
  const UNIT = 0.06, RAIL_L = -0.45;          // gear centres sit on a rail at y = 1.15, along x
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.62 + 0.36, 0.015, 0.015), new THREE.MeshLambertMaterial({ color: 0x9a8a6a })); rail.position.set(RAIL_L + 0.27, 1.02, 0); bench.add(rail);
  const brass = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.15) });
  const mkGear = (d, c) => { const m = new THREE.Mesh(gearGeometry((d * UNIT) / 2, 6 + d * 2, 0.02, 0.008), brass(c)); return m; };
  const leftG = mkGear(3, 0xb08a4a), rightG = mkGear(3, 0xb08a4a);
  leftG.position.set(RAIL_L - 1.5 * UNIT, 1.15, 0); rightG.position.set(RAIL_L + 9 * UNIT + 1.5 * UNIT, 1.15, 0);
  bench.add(leftG, rightG);
  const gearDefs = [[2, 0xd86a5a], [3, 0x6aa86a], [4, 0x5a8ad8], [5, 0xd8b84a]];
  const gears = gearDefs.map(([d, c], i) => {
    const m = mkGear(d, c);
    const home = new THREE.Vector3(-0.5 + i * 0.32, 0.88 + (d * UNIT) / 2 * 0 + 0.01, 0.18);
    m.position.copy(home); m.rotation.x = -Math.PI / 2;
    bench.add(m);
    return { d, m, home, st: {}, on: false };
  });
  const chain = cleared ? [gears[0], gears[1], gears[2]] : [];
  const layout = () => {
    let x = RAIL_L;
    for (const g of chain) { g.m.position.set(x + (g.d * UNIT) / 2, 1.15, 0); g.m.rotation.set(0, 0, 0); g.on = true; x += g.d * UNIT; }
    for (const g of gears) if (!chain.includes(g) && !g.st.hand && !g.pc) { g.m.position.copy(g.home); g.m.rotation.set(-Math.PI / 2, 0, 0); g.on = false; }
  };
  layout();
  const status = new Board(512, 96, 0.5);
  status.mesh.position.set(0.1, 1.42, 0); bench.add(status.mesh);
  const r2 = { done: cleared, spin: cleared ? 1 : 0, wrong: 0, t: 0 };
  const sum = () => chain.reduce((a, g) => a + g.d, 0);
  const evalGears = () => {
    const s = sum();
    if (s === 9 && chain.length === 3) {
      r2.done = true; r2.spin = 1;
      app.audio.chord(); app.audio.click();
      status.caption('');
      p.say(maker, ['みごと。あとは 針を 合わせる だけだが……はて、お茶の 時間は 何時だったかな。街の みんなに 聞いて ごらん。']);
      p.say(baker, ['お茶の 時間は、お昼の 12 時より あと、夕方の 6 時より まえ。']);
      p.say(florist, ['その とき、長い 針は まっすぐ 上を 指して いるわ。']);
      for (const n of [baker, florist, maker]) n.bang = true;
      maker.onDone = () => { p.say(maker, ['その とき、2 本の 針は ちょうど 直角に なる。']); maker.onDone = null; };
      r3.t = 0;
    } else if (s === 9) {
      r2.wrong = 2.5;
      app.audio.wrong();
      status.caption('おっと、時が 戻って しまう');
      p.say(maker, ['おっと、時が 戻って しまう。右の 歯車が、逆に 回って おるよ。']);
    } else if (s > 0) status.caption('すきまが あいて、回らない');
    else status.caption('');
  };
  const place = (g) => {
    if (sum() + g.d > 9) { app.audio.wrong(); layout(); return false; }
    chain.push(g); layout(); app.audio.click(); evalGears(); return true;
  };
  const unplace = (g) => { const i = chain.indexOf(g); if (i >= 0) chain.splice(i, 1); layout(); evalGears(); };

  // ---------- riddle 3: the dial ----------
  const dial = new THREE.Group();
  p.placeObj(dial, DIAL[0], DIAL[1], p.faceYaw(...DIAL, 0, 0));
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.95, 8), new THREE.MeshLambertMaterial({ color: 0x4a3a2a })); post.position.y = 0.47; dial.add(post);
  const face = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#f4ead6'; x.beginPath(); x.arc(256, 256, 250, 0, TAU); x.fill();
    x.strokeStyle = '#6a4a2a'; x.lineWidth = 14; x.stroke();
    x.fillStyle = '#3a2a1a'; x.font = `700 54px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * TAU; x.fillText(String(i), 256 + Math.sin(a) * 196, 256 - Math.cos(a) * 196); }
    for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU, r0 = i % 5 ? 232 : 222; x.lineWidth = i % 5 ? 3 : 6; x.beginPath(); x.moveTo(256 + Math.sin(a) * r0, 256 - Math.cos(a) * r0); x.lineTo(256 + Math.sin(a) * 244, 256 - Math.cos(a) * 244); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.4, 40), new THREE.MeshLambertMaterial({ map: face, emissive: 0x221a10 }));
  disc.position.set(0, 1.25, 0); dial.add(disc);
  const handMat = new THREE.MeshLambertMaterial({ color: 0x2a1a10 });
  const mkHand = (len, w) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.012), handMat); m.position.y = len / 2; g.add(m); g.position.set(0, 1.25, 0.012); dial.add(g); return g; };
  const hourHand = mkHand(0.2, 0.035), minHand = mkHand(0.32, 0.022);
  const r3 = { done: cleared, hour: cleared ? 3 : 11, min: cleared ? 0 : 9, held: null, st: {}, release: -1, t: -1 };
  const setHands = () => { hourHand.rotation.z = -(r3.hour % 12) / 12 * TAU; minHand.rotation.z = -(r3.min % 12) / 12 * TAU; };
  setHands();
  // the notice board next to the dial with the three clues
  const notice = new Board(640, 400, 0.8);
  p.placeObj(notice.mesh, DIAL[0] + 1.1, DIAL[1] + 0.2, p.faceYaw(DIAL[0] + 1.1, DIAL[1] + 0.2, 0, 0), 1, 1.35);
  const drawNotice = (clues) => {
    const c = notice.ctx; notice.clear();
    c.fillStyle = '#3a2a1a'; c.beginPath(); c.roundRect(6, 6, 628, 388, 24); c.fill();
    c.fillStyle = '#ffe7b0'; c.font = `800 34px ${FONT}`; c.fillText('この 街の お茶の 時間は 何時？', 30, 56);
    c.font = `600 26px ${FONT}`; c.fillStyle = '#f4ead6';
    const lines = clues ? ['パン屋「お昼の 12 時より あと、夕方の 6 時より まえ」', '花屋「長い 針は まっすぐ 上」', '時計屋「2 本の 針は ちょうど 直角」', '針を 合わせて ください。'] : ['（針を 合わせて ください）'];
    let y = 110; for (const l of lines) { for (const w of [l]) { c.fillText(w, 30, y); y += 62; } }
    notice.tex.needsUpdate = true;
  };
  drawNotice(r2.done);

  // ---------- clear ----------
  p.clear = cleared;
  let clearT = -1, towerTime = cleared ? 15 * 60 : 9 * 60 + 47; // minutes on the tower clock (stopped)
  const steam = new Motes(18, 0xffffff, { spread: 0.06, height: 0.6, speed: 0.25, size: 0.08, additive: false, opacity: 0.4 });
  p.placeObj(steam.points, 2.8, -0.2, 0, 1, 0.95);
  steam.points.visible = cleared;
  const bangs = [];
  const setTower = (mins, frac = 0) => {
    const m = mins + frac;
    const ma = ((m % 60) / 60) * TAU, ha = (((m / 60) % 12) / 12) * TAU;
    for (const k of towerKeep) {
      const n = tower[k]; if (!n) continue;
      const a = k.startsWith('minute') ? ma : ha;
      const ax = k.endsWith('front') ? [0, 0, -1] : k.endsWith('back') ? [0, 0, 1] : k.endsWith('right') ? [-1, 0, 0] : [1, 0, 0];
      n.quaternion.copy(towerBase[k]).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...ax), a));
    }
  };
  setTower(towerTime);
  p.u.uLamps.value[13] = cleared ? 1 : 0.2; // tower dials
  p.u.uLamps.value[14] = cleared ? 1 : 0.3; // fountain candles
  p.u.uLamps.value[15] = cleared ? 1 : 0.15; // shop windows
  if (cleared) {
    p.say(baker, ['鐘が 鳴ったわ！ 3 時よ、お茶の 時間よ！']);
    p.say(maker, ['時が 進むのは、いい ものだな。']);
  }
  p.onArrive = () => { if (!cleared) app.pou(['街の 人が、みんな 何かを 待ってる。']); };
  const hintAt = { 1: ['パン屋', 'うちの 猫は、あの 看板を 見るのが 好きでねえ。いつも 同じ 所に 座って いるわ。'], 2: ['時計屋', 'となり同士の 歯車は、逆向きに 回る。数を かぞえて ごらん。'], 3: ['時計屋', '長い 針が 真上なら、ちょうど 何時か だね。直角に なるのは、いくつ ある？'] };
  const stage = () => (!r1.done ? 1 : !r2.done ? 2 : !r3.done ? 3 : 0);
  let stageT = 0, lastStage = stage(), hinted = {};

  p.update = (dt, ctx) => {
    const t = p.t;
    const head = ctx.headWorld;
    const st = stage();
    if (st !== lastStage) { lastStage = st; stageT = 0; }
    stageT += dt;
    if (st === 1) baker.i < 2 ? app.setGoal('パン屋さんに 会う', baker.x, baker.z, 1.5) : app.setGoal('ばらばらの 看板の ナゾ');
    else if (st === 2) app.setGoal('歯車の ナゾ', ...benchAt, 1.2);
    else if (st === 3) app.setGoal('お茶の 時間の ナゾ', ...DIAL, 1.4);
    else if (save.lights.clock) app.setGoal('光の 柱から、つぎの 星へ', FOUNT[0] + 2.6, FOUNT[1] - 0.6, 1.4);
    else if (p.gave) app.setGoal('時計屋さんに 会う', maker.x, maker.z, 1.5);
    else app.setGoal('');
    if (st && stageT > 40 && !hinted[st]) {
      hinted[st] = true;
      const [who, line] = hintAt[st];
      app.pou([`${who}さんの ことば: 「${line}」`]);
    }
    // riddle 1: stand in the one spot, look down the alley for a second
    if (!r1.done && baker.i >= 2) {
      const pd = p.playerDir(head.x, head.z);
      const dist = pd.angleTo(dV) * p.R;
      // your view direction in the planet's frame, flattened onto the ground there
      const look = ctx.headDir.clone().applyQuaternion(p.group.quaternion.clone().invert());
      look.addScaledVector(pd, -look.dot(pd)).normalize();
      const fl = fwd.clone().addScaledVector(pd, -fwd.dot(pd)).normalize();
      const ang = THREE.MathUtils.radToDeg(look.angleTo(fl));
      if (dist < 0.55 && ang < 12) { r1.hold += dt; if (r1.hold > 0.3) app.guide('そのまま……', 'star'); } else r1.hold = 0;
      if (r1.hold > 1) {
        r1.done = true; r1.slide = 0;
        app.audio.chord();
        p.say(maker, ['おお、よく 見つけた。目の いい 人だ。では 手も 貸して おくれ。', '左の 歯車は 時計回りに 回る。右の 歯車も、同じ 時計回りに 回したい。あいだを 歯車で つないで おくれ。歯車は 4 つ あるが、全部 使うとは 限らんよ。']);
        app.pou(['看板の 矢印が、時計屋を 指してる。行って みよう。']);
      }
    }
    if (r1.done && r1.slide < 1) {
      r1.slide = Math.min(1, r1.slide + dt / 1.5);
      const k = r1.slide * r1.slide * (3 - 2 * r1.slide);
      for (const pc of pieces) { pc.m.position.lerpVectors(pc.pos, pc.target, k); pc.m.scale.setScalar(THREE.MathUtils.lerp(pc.k, 1, k)); pc.str.visible = k < 0.5; }
    }
    for (const pc of pieces) if (!r1.done) pc.m.rotation.z = Math.sin(t * 0.8 + pc.k * 3) * 0.02;
    // riddle 2: put gears on the rail
    if (r1.done && !r2.done) {
      for (const g of gears) {
        const gw = g.m.getWorldPosition(new THREE.Vector3());
        const ev = grabTrack(ctx, gw, 0.14 + (g.d * UNIT) / 2, g.st);
        if (ev.down) r2.tried = true;
        if (ev.down && chain.includes(g)) unplace(g);
        if (g.st.hand) { g.m.position.copy(bench.worldToLocal(g.st.hand.pos.clone())); g.m.rotation.set(0, 0, 0); }
        if (ev.up) {
          const lp = g.m.position;
          if (Math.abs(lp.z) < 0.2 && lp.y > 0.95 && lp.y < 1.4 && lp.x > RAIL_L - 0.1 && lp.x < RAIL_L + 9 * UNIT + 0.1) { if (place(g)) ctx.rumble(ev.hand, 0.7, 60); }
          else layout();
        }
      }
      // PC / phone: one click toggles the one gear under the pointer
      if (ctx.pointer) {
        const i = ctx.pick(gears.map((g) => ({ pos: g.m.getWorldPosition(new THREE.Vector3()), r: 0.05 + (g.d * UNIT) / 2 })), 6);
        if (i >= 0) { app.crossOn = true; if (ctx.pointer.down) { const g = gears[i]; if (chain.includes(g)) unplace(g); else place(g); } }
      }
      if (ctx.pointer && !ctx.demo && p.distTo(...benchAt, head.x, head.z) < 3) app.hint('歯車を クリックで レールへ（もう 一度で 外す）');
      if (!r2.tried && p.distTo(...benchAt, head.x, head.z) < 3) app.guide('歯車を つかんで、すきまに はめる', 'grip');
    }
    // gears turning (correct: all; wrong 4+5: the right gear turns the wrong way)
    if (r2.done || r2.wrong > 0) {
      r2.wrong = Math.max(0, r2.wrong - dt);
      const w = dt * 2;
      leftG.rotation.z -= w * 1;
      chain.forEach((g, i) => { g.m.rotation.z += w * (3 / g.d) * (i % 2 === 0 ? 1 : -1); });
      const rightDir = chain.length % 2 === 1 ? -1 : 1;
      rightG.rotation.z += w * rightDir;
      if (r2.wrong > 0) towerTime -= dt * 30; // the tower's hands run backward for a moment
    }
    // riddle 3: the dial
    if (r2.done && !r3.done) {
      const dc = disc.getWorldPosition(new THREE.Vector3());
      const dn = new THREE.Vector3(0, 0, 1).transformDirection(disc.matrixWorld);
      const handTip = (h, len) => h.localToWorld(new THREE.Vector3(0, len * 0.8, 0));
      // VR: grab a hand of the dial and turn it around the centre
      for (const [which, hand, len] of [['hour', hourHand, 0.2], ['min', minHand, 0.32]]) {
        const tip = handTip(hand, len);
        const ev = grabTrack(ctx, tip, 0.12, r3.st[which] || (r3.st[which] = {}));
        if (ev.down) { r3.held = which; r3.tried = true; }
        const st = r3.st[which];
        if (st.hand) {
          const v = st.hand.pos.clone().sub(dc); v.addScaledVector(dn, -v.dot(dn));
          const up = new THREE.Vector3(0, 1, 0).transformDirection(disc.matrixWorld);
          const rt = new THREE.Vector3().crossVectors(up, dn);
          const a = Math.atan2(v.dot(rt), v.dot(up));
          const step = Math.round(((a / TAU) * 12 + 12) % 12);
          if (step !== r3[which]) { r3[which] = step; app.audio.tick(); ctx.rumble(st.hand, 0.3, 20); setHands(); }
          r3.release = -1;
        }
        if (ev.up) r3.release = 1;
        if (pcClick(ctx, tip, 0.09)) { r3[which] = (r3[which] + 1) % 12; app.audio.tick(); setHands(); r3.release = 1; }
      }
      if (r3.release > 0) {
        r3.release -= dt;
        if (r3.release <= 0) {
          r3.release = -1;
          if (r3.hour === 3 && r3.min === 0) {
            r3.done = true; p.clear = true; clearT = 0;
          } else { app.audio.partials(160, [[1, 1], [2.4, 0.3]], { dec: 0.25, vol: 0.2 }); p.burst(p.toLocal(dc), 0xffd890, { n: 4, speed: 0.6, size: 0.06 }); }
        }
      }
      if (ctx.pointer && !ctx.demo && p.distTo(...DIAL, head.x, head.z) < 3) app.hint('針を クリックで ひと目盛り 進める');
      if (!r3.tried && p.distTo(...DIAL, head.x, head.z) < 3) app.guide('針を つかんで 回す', 'turn');
    }
    if (r2.done && !notice.drawnClues) { notice.drawnClues = true; drawNotice(true); }
    // "!" over the three who know the tea time
    for (const n of [baker, florist, maker]) {
      if (!n.bang && n.bangSp) { n.bangSp.visible = false; }
      if (n.bang && !r3.done) {
        if (!n.bangSp) { n.bangSp = glowSprite(0xffd860, 0.5); p.group.add(n.bangSp); }
        n.bangSp.position.copy(p.surface(p.dir(n.x, n.z), n.head + 0.35 + Math.sin(t * 3) * 0.05));
      } else if (n.bangSp) n.bangSp.visible = false;
    }
    // the clock runs again: three bells, the lamps light from the plaza, steam from the pot
    if (clearT >= 0) {
      clearT += dt;
      towerTime += dt * 0; // set below
      if (clearT < 3) setTower(15 * 60 - 3 + clearT);
      for (const [i, at] of [[0, 1.0], [1, 2.4], [2, 3.8]]) if (clearT > at && clearT - dt <= at) { app.audio.bell(196, { vol: 0.2, dec: 5 }); app.audio.bell(294, { vol: 0.08 }); void i; }
      lampsLit.v = Math.min(13, Math.max(0, (clearT - 4) * 1.6));
      setEnv(AFTERNOON, EVENING, Math.min(1, clearT / 10));
      steam.points.visible = true;
      if (clearT > 12 && !p.gave) {
        p.gave = true;
        p.say(baker, ['鐘が 鳴ったわ！ 3 時よ、お茶の 時間よ！']);
        p.say(maker, ['時が 進むのは、いい ものだな。ほれ、ともしびだ。あんたの 旅の 時間も、進むように。']);
        maker.onDone = () => { app.receiveLight('clock'); app.pou(['あったかい。紅茶の においが するよ。']); maker.onDone = null; };
        if (p.distTo(maker.x, maker.z, head.x, head.z) > 3.2) app.pou(['時計屋さんの ところへ 行こう。']);
      }
    } else if (!r3.done) setTower(towerTime);
    else if (p.clear) setTower(15 * 60 + (t % 60) * 0.02);
    for (let i = 1; i <= 12; i++) p.u.uLamps.value[i] = THREE.MathUtils.clamp(lampsLit.v - i + 1, 0, 1);
    p.u.uLamps.value[13] = p.clear ? 1 : 0.2;
    p.u.uLamps.value[15] = p.clear ? 1 : 0.15;
    steam.update(dt);
    void bangs;
  };
  p.status = () => ({ r1: r1.done, r2: r2.done, r3: r3.done, chain: chain.map((g) => g.d), hour: r3.hour, min: r3.min * 5, lamps: Math.min(12, Math.round(lampsLit.v)) });
  p.debug = {
    view: () => ({ x: VIEW[0], z: VIEW[1], fwd }), gears, bench: benchAt, dial: DIAL, maker: [maker.x, maker.z], baker: [baker.x, baker.z],
    tips: () => ({ hour: hourHand.localToWorld(new THREE.Vector3(0, 0.16, 0)), min: minHand.localToWorld(new THREE.Vector3(0, 0.26, 0)) }), place, unplace, chain, r1, r2, r3, setHands,
    // stand on the viewpoint, facing the alley (for tests)
    standOnView() {
      const d = dV.clone();
      p.group.quaternion.setFromUnitVectors(d, new THREE.Vector3(0, 1, 0));
      p.group.updateMatrixWorld(true);
      const f = fwd.clone().applyQuaternion(p.group.quaternion);
      return Math.atan2(-f.x, -f.z);
    },
  };
  p.finish();
  p.orient(0);
  return p;
}
