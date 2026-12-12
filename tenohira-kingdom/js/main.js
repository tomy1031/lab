// てのひら王国 — TENOHIRA KINGDOM
// A lap-sized kingdom diorama you mostly WATCH: the king and villagers plan and build by themselves,
// a story with a rival kingdom unfolds, and you — a god — lend a hand only when they pray for it.
// Everything in the kingdom lives in "kingdom units" inside `kingdom`, which is scaled to metres.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { createAudio } from './audio.js';
import { initOffline } from './offline.js';
import { createFate } from './fate.js';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V3 = THREE.Vector3;
const FONT = '"Zen Maru Gothic","Hiragino Maru Gothic ProN","Noto Sans JP","Hiragino Sans","IPAPGothic",system-ui,sans-serif,"Noto Color Emoji"';
const HX0 = 18, HZ0 = 14;                 // our field at the start: x ∈ [-18,18], z ∈ [-14,14]  (+z is the player's side)
let HX = HX0, HZ = HZ0;                   // the field now: it grows (and sometimes shrinks) with state.land
const LAND_STEP = 0.14, LAND_MAX = 6;     // each land level adds 14 % to both sides
const landF = (lv) => 1 + LAND_STEP * lv;
const RHX = 11, RHZ = 5.5;                // the rival island sits across the water at the back
const VIS_MAX = 16;                       // villagers you can see; a bigger population lives "in the houses"
const MAX_BUILDINGS = 48;
const SAVE_KEY = 'tenohira-kingdom-v2';

const audio = createAudio();
const sfx = audio.sfx;

// ───────────────────────── renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const skyColor = new THREE.Color(0x9fd4ff);
scene.background = skyColor;
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.02, 60);

const root = new THREE.Group();      // where the diorama sits in the room
const shakeG = new THREE.Group();    // quake jitter
const kingdom = new THREE.Group();   // scaled world
let S0 = 0.0165, S = S0;             // S0: the size you chose. S: S0 × your zoom ÷ how far the land has grown
const view = { zoom: 1 };            // VR / MR zoom (the screen zooms with its camera instead)
let landNow = 1, uiK = 1;            // the land's size factor right now (eases toward landF(state.land)); bubbles grow a little with it
let sunK = 1;
kingdom.scale.setScalar(S);
function fitScale() { S = S0 * view.zoom / landNow; kingdom.scale.setScalar(S); }
root.add(shakeG); shakeG.add(kingdom); scene.add(root);

const hemi = new THREE.HemisphereLight(0xffffff, 0x9a8f7a, 1.6);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.002;
root.add(sun, sun.target); scene.add(hemi);
function fitShadow() {
  const e = 31 * S0 * Math.max(1, view.zoom), c = sun.shadow.camera;
  sunK = Math.max(1, e / (31 * 0.0165));
  c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 0.05; c.far = 4 * sunK; c.updateProjectionMatrix();
  sun.target.position.set(0, 0, -8 * S0);
}
fitShadow();

const orbit = { az: 0, el: 0.74, dist: 1.2, fit: 1.2, tx: 0, tz: 0 }; // tx, tz: where the screen camera looks (pan)
function placeCamera() {
  const t = new V3(orbit.tx, 0.02, -0.1 + orbit.tz);
  camera.position.set(t.x + orbit.dist * Math.sin(orbit.az) * Math.cos(orbit.el), t.y + orbit.dist * Math.sin(orbit.el), t.z + orbit.dist * Math.cos(orbit.az) * Math.cos(orbit.el));
  camera.lookAt(t);
}
function fitCamera() {
  const a = window.innerWidth / window.innerHeight;
  camera.aspect = a; camera.updateProjectionMatrix();
  orbit.dist = orbit.fit = 0.98 * Math.max(1, 1.15 / Math.max(a, 0.4));
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', () => { if (!renderer.xr.isPresenting) fitCamera(); });
fitCamera(); placeCamera();

// ───────────────────────── text → textures (bubbles, labels, floating text)
const texCache = new Map();
function textTex(text, style = 'w') {
  const key = style + '|' + text;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  const font = '700 44px ' + FONT;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 48, h = 88;
  c.width = w; c.height = h;
  ctx.font = font; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  if (style === 'n') {
    ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round'; ctx.strokeText(text, w / 2, 38); ctx.fillStyle = '#3a2a1a';
  } else {
    // w: plain, k: our king, r: rival king, a: alarm, g: good news, l: label, p: prayer, c: chapter card
    ctx.fillStyle = { w: '#fffdf5', k: '#ffe28a', r: '#f3c6ff', a: '#ffd9d4', g: '#dff5d8', l: '#fff3d6', p: '#fff0a8', c: '#3a2a1a' }[style] || '#fff';
    ctx.strokeStyle = style === 'p' ? '#c98a00' : '#3a2a1a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(4, 4, w - 8, 64, 24); ctx.fill(); ctx.stroke();
    if (style !== 'l' && style !== 'c') {
      ctx.beginPath(); ctx.moveTo(w / 2 - 12, 66); ctx.lineTo(w / 2, 84); ctx.lineTo(w / 2 + 12, 66); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w / 2 - 12, 67); ctx.lineTo(w / 2, 84); ctx.lineTo(w / 2 + 12, 67); ctx.stroke();
      ctx.fillRect(w / 2 - 10, 60, 20, 8);
    }
    ctx.fillStyle = style === 'c' ? '#fff8e7' : '#3a2a1a';
  }
  ctx.fillText(text, w / 2, 38);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const o = { tex, aspect: w / h };
  texCache.set(key, o);
  return o;
}
function makeSprite(h = 1.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
  s.center.set(0.5, 0); s.renderOrder = 5; s.userData.h = h; s.visible = false;
  return s;
}
function setSprite(s, text, style = 'w', h) {
  if (!text) { s.visible = false; s.userData.text = ''; return; }
  const hh = (h || s.userData.h) * (s.userData.fixed ? 1 : uiK);
  if (s.userData.text === style + text + hh) { s.visible = true; return; }
  const o = textTex(text, style);
  s.material.map = o.tex; s.material.needsUpdate = true;
  s.scale.set(hh * o.aspect, hh, 1);
  s.userData.text = style + text + hh; s.visible = true;
}
// floating emoji / text particles
const parts = [];
for (let i = 0; i < 40; i++) { const s = makeSprite(1.4); s.userData.life = 0; kingdom.add(s); parts.push(s); }
function puff(text, pos, h = 1.3, rise = 2.6, life = 1.2, style = 'n') {
  const s = parts.find((p) => p.userData.life <= 0) || parts[0];
  s.userData.text = '';
  setSprite(s, text, style, h);
  s.position.set(pos.x + rand(-0.4, 0.4), (pos.y || 0) + 2.0, pos.z + rand(-0.4, 0.4));
  s.userData.life = s.userData.max = life; s.userData.rise = rise; s.material.opacity = 1;
}
function updateParts(dt) {
  for (const s of parts) {
    if (s.userData.life <= 0) continue;
    s.userData.life -= dt; s.position.y += s.userData.rise * dt;
    s.material.opacity = clamp(s.userData.life / s.userData.max * 2, 0, 1);
    if (s.userData.life <= 0) s.visible = false;
  }
}
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const glows = [];
function makeGlow(size, color = 0xffb347) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size); glows.push(s); return s;
}

// ───────────────────────── models
const MODELS = ['cottage', 'thatched_cottage', 'tavern', 'smithy', 'windmill', 'market_stall', 'chapel', 'watchtower', 'well', 'pine', 'rock_a',
  'sheep', 'fox', 'char_smith', 'char_merchant', 'char_townswoman', 'char_boy', 'char_guard', 'char_knight', 'char_herbalist'];
const lib = {};
const matCache = new Map();
function lambert(mat) {
  if (!mat || !(mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial)) return mat;
  if (matCache.has(mat.uuid)) return matCache.get(mat.uuid);
  const m = new THREE.MeshLambertMaterial({
    color: mat.color.clone(), map: mat.map || null, vertexColors: !!mat.vertexColors, transparent: !!mat.transparent,
    opacity: mat.opacity ?? 1, side: mat.side, emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0), emissiveIntensity: mat.emissiveIntensity ?? 1,
  });
  matCache.set(mat.uuid, m);
  return m;
}
async function loadModels(onStep) {
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(MODELS.map(async (k) => {
    const g = await loader.loadAsync(`models/${k}.glb`);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map(lambert) : lambert(o.material);
      o.castShadow = true;
      if (o.isSkinnedMesh) o.frustumCulled = false;
    });
    g.scene.updateMatrixWorld(true);
    g.box = new THREE.Box3().setFromObject(g.scene);
    lib[k] = g;
    onStep(++done / MODELS.length);
  }));
}
function makeStatic(key, fitW, fitH) {
  const g = lib[key], size = g.box.getSize(new V3()), c = g.box.getCenter(new V3());
  const s = Math.min(fitW / Math.max(size.x, size.z), fitH / size.y);
  const m = g.scene.clone(true);
  m.scale.multiplyScalar(s);
  m.position.set(-c.x * s, -g.box.min.y * s, -c.z * s);
  const wrap = new THREE.Group(); wrap.add(m);
  wrap.userData.h = size.y * s;
  return wrap;
}
const tintCache = new Map();
function tint(obj, hex) { // the rival kingdom wears a different colour
  const col = new THREE.Color(hex);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const one = (m) => { const k = m.uuid + hex; if (!tintCache.has(k)) { const n = m.clone(); n.color.multiply(col); tintCache.set(k, n); } return tintCache.get(k); };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
  return obj;
}

// ───────────────────────── static world: tray, sea, our field, rival island, bridge, board
const flat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
function slab(w, h, d, color, y) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(color)); m.position.y = y; m.receiveShadow = true; return m; }
const tray = slab(46, 1.2, 56, 0x9a6b43, -3.2); tray.position.z = -8;
const sea = slab(44, 0.4, 54, 0x62b8e8, -2.5); sea.position.z = -8; sea.material.transparent = true; sea.material.opacity = 0.92;
const field = slab(HX * 2, 2.2, HZ * 2, 0x8fd16a, -1.1);
const fieldDirt = slab(HX * 2 - 0.8, 1.4, HZ * 2 - 0.8, 0xa9794a, -2.2);
const plaza = new THREE.Mesh(new THREE.CircleGeometry(3.4, 20), flat(0xe9d7a0));
plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.03, 1.5); plaza.receiveShadow = true;
kingdom.add(tray, sea, field, fieldDirt, plaza);
// campfire in the plaza (the kingdom starts as a camp)
const campfire = new THREE.Group();
{ const logs = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.3, 6), flat(0x6b4423)); logs.position.y = 0.15;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.0, 5), new THREE.MeshBasicMaterial({ color: 0xff9a2e })); flame.position.y = 0.8; campfire.userData.flame = flame;
  const g = makeGlow(5, 0xff9a2e); g.position.y = 1; g.userData.always = 0.35;
  campfire.add(logs, flame, g); campfire.position.set(0, 0, 1.5); kingdom.add(campfire); }
// wheat field beside the windmill
const wheat = new THREE.Mesh(new THREE.CircleGeometry(2.6, 10), flat(0xe2c15a));
wheat.rotation.x = -Math.PI / 2; wheat.position.set(14, 0.04, 10.5); wheat.receiveShadow = true; wheat.visible = false; kingdom.add(wheat);

const rivalG = new THREE.Group(); rivalG.position.set(0, -9, -HZ - 4.5 - RHZ); rivalG.visible = false; kingdom.add(rivalG);
const rivalLand = new THREE.Group(); rivalG.add(rivalLand); // Tonaria grows too
rivalLand.add(slab(RHX * 2, 2.2, RHZ * 2, 0xb5cf6b, -1.1), slab(RHX * 2 - 0.8, 1.4, RHZ * 2 - 0.8, 0x8f6a4f, -2.2));
const bridge = new THREE.Group(); kingdom.add(bridge);
for (let i = 0; i < 6; i++) { const p = slab(2.2, 0.25, 0.8, 0xc89a5e, -0.05); p.position.z = -HZ - 0.5 - i * 0.84; p.visible = false; p.castShadow = true; bridge.add(p); }
const rocks = [];
const rivalK = () => 1 + 0.09 * rivalMore.length;
// Lay the land out at size factor f (1 = the starting field). The whole kingdom is scaled back by 1/f, so a
// bigger land still fits on your lap: the houses look smaller and the country looks bigger.
function applyLandVisual(f) {
  landNow = f; uiK = Math.sqrt(f);
  const hx = HX0 * f, hz = HZ0 * f, rk = rivalK();
  field.scale.set(f, 1, f); fieldDirt.scale.set((hx * 2 - 0.8) / (HX0 * 2 - 0.8), 1, (hz * 2 - 0.8) / (HZ0 * 2 - 0.8));
  tray.scale.set((hx * 2 + 10) / 46, 1, (hz * 2 + 28) / 56); sea.scale.set((hx * 2 + 8) / 44, 1, (hz * 2 + 26) / 54);
  rivalLand.scale.set(rk, 1, rk); rivalG.position.z = -hz - 4.5 - RHZ * rk;
  bridge.children.forEach((p, i) => { p.position.z = -hz - 0.5 - i * 0.84; });
  fitScale();
}

const boardCanvas = document.createElement('canvas'); boardCanvas.width = 1100; boardCanvas.height = 380;
const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace;
const board = new THREE.Mesh(new THREE.PlaneGeometry(33, 11.4), new THREE.MeshBasicMaterial({ map: boardTex, transparent: true }));
board.position.set(0, 12.5, -33); board.rotation.x = -0.3;
const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 12, 6), flat(0x8a5a2b)); postL.position.set(-13, 3, -34.4);
const postR = postL.clone(); postR.position.x = 13;
// The sign stands in the room (not in the scaled kingdom), so it keeps its size when the land grows or you zoom.
const boardG = new THREE.Group(); boardG.add(board, postL, postR); boardG.scale.setScalar(S0); root.add(boardG);
const banner = makeSprite(2.8); banner.position.set(0, 8.5, 2); banner.renderOrder = 7; kingdom.add(banner);
let bannerT = 0;
function showBanner(text, t = 4.5) { banner.position.y = 8.5 * landNow; banner.userData.text = ''; setSprite(banner, text, 'c', 2.8 * landNow / uiK); banner.material.opacity = 1; bannerT = t; }

// ───────────────────────── definitions
const BUILD = {
  cottage: { name: 'いえ', model: 'cottage', w: 3.7, h: 3.7, cost: { wood: 6 }, r: 2.0, work: 16, lots: [[-12.5, -9.5], [-7, -9.5], [-13, -2.5], [-7.5, -2.5], [-12.5, 7], [9.5, -9.5], [13.5, -2.5]] },
  windmill: { name: '風車', model: 'windmill', w: 3.4, h: 6.4, cost: { wood: 8 }, r: 1.9, job: 'farm', work: 22, lots: [[10, 7]] },
  well: { name: 'いど', model: 'well', w: 1.5, h: 2.2, cost: { wood: 4 }, r: 1.0, job: 'water', work: 8, lots: [[4.6, 6.6]] },
  market: { name: 'いちば', model: 'market_stall', w: 2.9, h: 2.6, cost: { wood: 7 }, r: 1.6, job: 'trade', work: 12, lots: [[-1, 8.8]] },
  smithy: { name: 'かじや', model: 'smithy', w: 3.9, h: 3.2, cost: { wood: 10, gold: 4 }, r: 2.1, job: 'smith', work: 20, lots: [[8, -3]] },
  tavern: { name: 'さかば', model: 'tavern', w: 4.7, h: 4.7, cost: { wood: 12, gold: 8 }, r: 2.5, job: 'drink', work: 24, lots: [[-1.2, -9.3]] },
  tower: { name: 'みはり台', model: 'watchtower', w: 2.1, h: 6.2, cost: { wood: 10, gold: 6 }, r: 1.4, job: 'guard', work: 20, lots: [[4.6, -10.6]] },
  chapel: { name: 'おどう', model: 'chapel', w: 4.3, h: 4.2, cost: { wood: 14, gold: 10 }, r: 2.3, job: 'pray', work: 26, lots: [[-6.5, 8]] },
  castle: { name: 'お城', make: makeCastle, w: 8, h: 9.5, cost: { wood: 40, gold: 30 }, r: 5.2, work: 70, lots: [] },
};
function makeCastle() { // a keep, four walls and four corner towers, made from the watchtower model and plain stone
  const g = new THREE.Group(), stone = flat(0xb9b2a6), roof = flat(0xc0503f), R = 3.6;
  g.add(makeStatic('watchtower', 4.2, 9.5));
  for (const [x, z, w, d] of [[0, R, R * 2, 0.5], [0, -R, R * 2, 0.5], [R, 0, 0.5, R * 2], [-R, 0, 0.5, R * 2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.8, d), stone); m.position.set(x, 0.9, z); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  for (const [x, z] of [[R, R], [-R, R], [R, -R], [-R, -R]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 3.2, 8), stone); t.position.set(x, 1.6, z); t.castShadow = true;
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.4, 8), roof); c.position.set(x, 3.9, z); c.castShadow = true; g.add(t, c);
  }
  const gate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.56), flat(0x5a3a22)); gate.position.set(0, 0.7, R); g.add(gate);
  g.userData.h = 9.5;
  return g;
}
// what the king wants next; the number is the chapter that unlocks it
const ORDER = [['cottage', 1], ['windmill', 2], ['cottage', 2], ['well', 2], ['market', 3], ['cottage', 3], ['smithy', 4], ['tower', 5], ['tavern', 5], ['cottage', 5], ['chapel', 7], ['cottage', 6], ['cottage', 7]];
const TASKS = {
  chop: { say: '🪓 木こり中', dur: 6, gain: { wood: 2 }, p: '🪵', done: ['🪵 +2', '🪵 うでが パンパン', '🪵 いい 木だ！'] },
  farm: { say: '🌾 はたけ仕事', dur: 7, gain: { food: 3 }, p: '🌾', done: ['🍞 +3', '🍞 ちょっと こげた', '🍞 やきたて！'] },
  trade: { say: '💰 あきない中', dur: 7, gain: { gold: 2, food: -2 }, p: '💰', done: ['💰 +2', '💰 ぼろもうけ', '💰 おつり まちがえた'] },
  smith: { say: '⚒️ トンテンカン', dur: 8, gain: { gold: 1 }, p: '✨', done: ['💰 +1', '⚒️ 指 うった！', '⚒️ めいとう できた'] },
  guard: { say: '👀 みはり中', dur: 16, gain: {}, p: '', done: ['👀 いじょう なし', '👀 ちょっと ねてた'] },
  drink: { say: '🍺 いっぱいだけ…', dur: 7, gain: { happy: 3, gold: -2 }, p: '🍺', done: ['😊 ぷはー！', '🍺 もう いっぱい…', '🥴 うぃ〜'] },
  pray: { say: '🙏 おいのり中', dur: 5, gain: { happy: 2, faith: 1 }, p: '✨', done: ['😌 すっきり', '🙏 パンが ふえますように'] },
  water: { say: '💧 水くみ中', dur: 4, gain: { happy: 1 }, p: '💧', done: ['💧 つめたい！', '💧 こぼした…'] },
  build: { say: '🔨 けんちく中', dur: 8, gain: {}, p: '🔨', done: ['🔨 ふぅ', '🔨 くぎ たりない', '🔨 まがった…ま、いっか'] },
  reclaim: { say: '⛏️ かいたく中', dur: 8, gain: {}, p: '⛏️', done: ['⛏️ ふぅ', '⛏️ こしが いたい…', '⛏️ 海が 土に なって いく'] },
  repair: { say: '🔧 しゅうり中', dur: 10, gain: {}, p: '🔧', done: ['🔧 なおった！', '🔧 たぶん だいじょうぶ'] },
  douse: { say: '💦 バケツリレー', dur: 4.5, gain: {}, p: '💦', done: ['💦 もう いっぱい！', '💦 あちち'] },
  trip: { say: '🧳 おとなりへ', dur: 16, gain: { happy: 2, gold: 1 }, p: '', done: ['🎁 おみやげ', '😊 いい 国だった', '🧳 むこうの パン うまい'] },
  wander: { say: '🚶 おさんぽ', dur: 2, gain: {}, p: '', done: ['🎵 ふんふ〜ん', '🌼 いい 天気'] },
  slack: { say: '😴 さぼり中…', dur: 22, gain: {}, p: '💤', done: ['🥱 よく ねた', '😪 あと 5 分…'] },
  dance: { say: '💃 おどり中', dur: 9, gain: { happy: 2 }, p: '🎵', done: ['😊 たのしい！', '🥳 もう いっきょく'] },
};
const NAMES = ['トム', 'ハナ', 'ゴン', 'ミミ', 'タロ', 'ベン', 'ルル', 'ポポ', 'ノエ', 'クマ', 'サラ', 'ジロ', 'モモ', 'ケン', 'リリ', 'ダン', 'ユズ', 'ボブ'];
// The kingdom is named after how many people live in it.
const ERAS = [[0, '⛺ 野宿'], [5, '🏡 村'], [12, '🏘️ 町'], [24, '🏙️ 大きな 町'], [40, '🏰 王国'], [75, '👑 大王国'], [120, '🌟 でんせつの 帝国']];
const eraOf = (pop) => { let i = 0; while (i < ERAS.length - 1 && pop >= ERAS[i + 1][0]) i++; return i; };
const CHARS = ['char_townswoman', 'char_boy', 'char_smith', 'char_merchant', 'char_herbalist', 'char_guard'];
const freshStats = () => ({ miracles: 0, fox: 0, stolen: 0, woke: 0, quakes: 0, fixed: 0, fires: 0, rescued: 0 });
const state = {
  wood: 14, food: 12, gold: 6, happy: 70, faith: 0, elapsed: 0, len: 900, quakeMode: 'auto', started: false, finished: false,
  day: 1, chapter: 0, chapterTitle: '', storyIdx: 0, orderIdx: 0, pace: 1, speed: 1,
  stats: freshStats(), log: [], quakeT: 0, quakeCool: 10, time: 0, rival: 0, bridge: false, friends: false, drought: 0, festival: 0,
  // growth: people (more than the villagers you see), land level, the era's index, a land project in progress (0…1 or null)
  pop: 3, land: 0, era: 0, reclaim: null, wantType: null, sickT: 0, rainT: 0, rumble: 0, houseLv: 0,
  // できごと: how often each has happened (all days / today), the chronicle, Tonaria's extra buildings, monuments
  seen: {}, today: {}, chron: [], monuments: [],
};
const ents = [], buildings = [], villagers = [], trees = [], animals = [], intruders = [], rivalStuff = [], rivalMore = [], monuments = [], sites = [], flyers = [];
const prayers = new Map(); // key → { text, who }
let king = null, rivalKing = null, cloud = null, boardDirty = true;
const count = (type) => buildings.filter((b) => b.type === type && b.done).length;
const countAll = (type) => buildings.filter((b) => b.type === type).length;
const perHouse = () => 4 + 2 * state.houseLv; // houses get a floor added when the town is full
const capacity = () => 3 + perHouse() * count('cottage') + (count('castle') ? 8 : 0);
const room = () => capacity() - state.pop;
const rep = () => Math.max(1, state.pop / Math.max(1, villagers.length)); // how many people one visible villager stands for
function chron(text) { state.chron.push([state.day, text]); if (state.chron.length > 40) state.chron.shift(); }
const findB = (job) => { const l = buildings.filter((b) => b.done && !b.fire && BUILD[b.type].job === job); return l.length ? pick(l) : null; };
function log(text) { state.log.unshift(text); state.log.length = Math.min(state.log.length, 5); boardDirty = true; }
function gain(g) {
  for (const k in g) state[k] = Math.max(0, state[k] + g[k]);
  state.happy = clamp(state.happy, 0, 100); state.faith = Math.min(state.faith, 999); boardDirty = true;
}
const canAfford = (cost) => Object.keys(cost).every((k) => state[k] >= cost[k]);
const inField = (x, z, m = 0) => Math.abs(x) <= HX - m && Math.abs(z) <= HZ - m;
function spotFree(x, z, r) { return buildings.every((b) => Math.hypot(b.pos.x - x, b.pos.z - z) > b.r + r) && Math.hypot(x, z - 1.5) > 3.6 + r; }
function freeSpot(r = 1.2) {
  for (let i = 0; i < 40; i++) { const x = rand(-HX + 1.5, HX - 1.5), z = rand(-HZ + 1.5, HZ - 1.5); if (spotFree(x, z, r)) return new V3(x, 0, z); }
  return new V3(rand(-3, 3), 0, rand(11, 13));
}

// ───────────────────────── prayers: villagers ask, you may answer (or not)
function pray(key, text, who) {
  if (prayers.has(key)) return;
  const v = who || pick(villagers.filter((x) => x.st !== 'held' && x.st !== 'hang' && !x.prayKey));
  prayers.set(key, { text, who: v });
  if (v) { v.prayKey = key; v.say(`🙏 ${text}`, 'p', true); }
  log(`🙏 いのり：${text}`); sfx.ui(); boardDirty = true;
}
function answer(key, byGod, thanks) {
  const p = prayers.get(key);
  if (!p) return;
  prayers.delete(key); boardDirty = true;
  if (p.who && p.who.prayKey === key) { p.who.prayKey = null; p.who.say(TASKS[p.who.task] ? TASKS[p.who.task].say : ''); }
  if (byGod) {
    state.stats.miracles++; gain({ faith: 8, happy: 3 }); sfx.coin();
    const v = p.who && villagers.includes(p.who) ? p.who : pick(villagers);
    if (v && v.st !== 'held') { v.flash(thanks || pick(['✨ 神さま ありがとう！', '✨ きせきだ〜！', '🙌 神さまは 見ていた！']), 3, 'g'); puff('✨', v.pos, 1.6, 3); }
    log('✨ 神さまの おかげ！ 信仰 +8');
  } else if (byGod === false) log('😮‍💨 村人たちが じぶんで なんとか した');
}

// ───────────────────────── entities
class Ent {
  constructor() { this.pos = new V3(); this.grabR = 1; this.grabY = 1; ents.push(this); }
  canGrab() { return true; }
  remove() { const i = ents.indexOf(this); if (i >= 0) ents.splice(i, 1); if (this.g && this.g.parent) this.g.parent.remove(this.g); }
}

let bid = 0;
class Building extends Ent {
  constructor(type, x, z, done = true) {
    super();
    const def = BUILD[type];
    this.id = ++bid; this.type = type; this.def = def; this.r = def.r; this.grabR = def.r; this.grabY = Math.min(2, def.h * 0.4);
    this.g = def.make ? def.make() : makeStatic(type === 'cottage' && this.id % 2 ? 'thatched_cottage' : def.model, def.w, def.h);
    this.pos = this.g.position; this.pos.set(x, 0, z); this.g.rotation.y = rand(-0.2, 0.2);
    if (type === 'windmill' && Math.hypot(x - 10, z - 7) > 1) { // a later windmill brings its own wheat field
      const p = new THREE.Mesh(new THREE.CircleGeometry(3.1, 10), flat(0xe2c15a)); p.rotation.x = -Math.PI / 2; p.position.y = 0.05; p.receiveShadow = true; this.g.add(p); this.r = 3.2;
    }
    this.done = done; this.progress = done ? 1 : 0; this.damaged = 0; this.damagedAt = 0; this.fire = 0; this.fireT = 0; this.popT = 0;
    this.tag = makeSprite(1.3); this.tag.position.y = def.h + 0.2; this.g.add(this.tag);
    this.glow = makeGlow(def.w * 1.5); this.glow.position.set(0, def.h * 0.35, def.r * 0.6); this.g.add(this.glow);
    this.flames = [0, 1].map((i) => { const f = makeSprite(1.9); f.position.set(i ? 0.8 : -0.6, def.h * (i ? 0.5 : 0.75), 0.4); f.userData.y0 = f.position.y; this.g.add(f); return f; });
    kingdom.add(this.g); buildings.push(this); this.show();
  }
  show() {
    const tall = this.type === 'cottage' ? 1 + 0.13 * state.houseLv : 1;
    this.g.scale.set(1, this.done ? tall : 0.1 + 0.9 * this.progress, 1);
    if (!this.done) setSprite(this.tag, `🚧 ${this.def.name} ${Math.round(this.progress * 100)}%`, 'l');
    else if (this.fire) setSprite(this.tag, '🔥 かじだ！', 'a');
    else if (this.damaged) setSprite(this.tag, '🔨 かたむいた', 'a');
    else setSprite(this.tag, '');
  }
  spot() { return new V3(clamp(this.pos.x + rand(-1.1, 1.1), -HX + 1, HX - 1), 0, clamp(this.pos.z + this.r * 0.8 + rand(0.5, 1.1), -HZ + 1, HZ - 1)); }
  canGrab() { return this.done && this.damaged > 0 && !this.fire; }
  onGrab() { // the god's finger straightens a tilted building: two pinches
    this.damaged--; sfx.fix(); puff('🔨', this.pos, 1.5); this.popT = 0.25;
    if (this.damaged === 0) this.fixed(true);
    return false;
  }
  fixed(byGod) { this.damaged = 0; this.g.rotation.z = 0; this.show(); state.stats.fixed++; puff('✨ なおった！', this.pos, 1.4, 2, 1.4, 'g'); answer('fix' + this.id, byGod); }
  // byGod: true = your hand, false = the villagers managed, null = something else did it (rain, a wizard)
  damage() { if (!this.done || this.damaged) return; this.damaged = 2; this.damagedAt = state.time; this.g.rotation.z = pick([-0.2, 0.2]); this.show(); pray('fix' + this.id, `かたむいた ${this.def.name}を なおして`); }
  ignite() {
    if (!this.done || this.fire) return;
    this.fire = 3; this.fireT = 0; this.show(); state.stats.fires++; sfx.bad();
    for (const f of this.flames) setSprite(f, '🔥', 'n');
    pray('fire' + this.id, `${this.def.name}の 火を けして！ ☁️`);
    for (const v of villagers) if (Math.random() < 0.5) v.panic(2.5, '🔥 かじだ〜！');
  }
  extinguish(byGod) { this.fire = 0; for (const f of this.flames) setSprite(f, ''); this.show(); puff('💨', this.pos, 2, 2.5, 1.5); answer('fire' + this.id, byGod); log(`💨 ${this.def.name}の 火が きえた`); }
  finish() {
    this.done = true; this.progress = 1; this.popT = 0.45; this.show(); sfx.place(); puff('🎉', this.pos, 1.8, 3);
    log(`🏠 ${this.def.name}が かんせい！`);
    if (this.type === 'windmill') wheat.visible = true;
    if (this.type === 'cottage') { const n = Math.min(2, room()); if (n > 0) addPeople(n, 'boat'); this.tag.position.y = this.def.h * (1 + 0.13 * state.houseLv) + 0.2; campfire.visible = count('cottage') < 2; }
    if (this.type === 'castle') { fireworks(6); sfx.fanfare(); showBanner('🏰 お城が かんせい！'); }
    if (count(this.type) === 1 && state.started) chron(`🏠 はじめての ${this.def.name}が かんせい`);
    if (king && king.st !== 'held') king.flash(pick([`👑 よい ${this.def.name}じゃ！`, '👑 うむ、でかした！', '👑 国が そだって おる']), 3, 'k');
    const si = sites.indexOf(this); if (si >= 0) sites.splice(si, 1);
  }
  update(dt) {
    if (this.popT > 0) { this.popT -= dt; const k = 1 + Math.sin(clamp(this.popT, 0, 1) * 14) * 0.12; this.g.scale.set(1 / k, k, 1 / k); if (this.popT <= 0) this.show(); }
    if (this.fire) {
      this.fireT += dt;
      this.flames.forEach((f, i) => { f.position.y = f.userData.y0 + Math.sin(state.time * 9 + i * 2) * 0.18; });
      if (this.fireT > 55 / state.pace) { this.extinguish(false); this.damage(); log(`🔥 ${this.def.name}が こげて かたむいた`); }
    }
  }
}

class Actor extends Ent {
  constructor(key, scale, parent = kingdom, tintHex = 0) {
    super();
    this.g = new THREE.Group(); this.pos = this.g.position;
    this.model = skClone(lib[key].scene); if (tintHex) tint(this.model, tintHex);
    this.model.scale.multiplyScalar(scale); this.g.add(this.model);
    this.h = lib[key].box.getSize(new V3()).y * scale;
    this.mixer = new THREE.AnimationMixer(this.model); this.acts = {};
    for (const c of lib[key].animations) this.acts[c.name] = this.mixer.clipAction(c);
    this.cur = null; this.anim('Idle');
    this.bubble = makeSprite(1.45); this.bubble.position.y = this.h + 0.2; this.g.add(this.bubble);
    this.flashT = 0; this.base = ''; this.baseStyle = 'w'; this.baseKeep = false; this.fullT = 0; this.peek = 0;
    this.grabR = 1.0; this.grabY = this.h * 0.5; this.mixer.timeScale = rand(0.9, 1.15);
    parent.add(this.g);
  }
  anim(name) {
    const a = this.acts[name]; if (!a || this.cur === a) return;
    a.reset().fadeIn(0.2).play(); if (this.cur) this.cur.fadeOut(0.2); this.cur = a;
  }
  // The steady bubble: full text for a few seconds, then only its emoji (so a busy town stays readable).
  say(text, style = 'w', keep = false) { this.base = text; this.baseStyle = style; this.baseKeep = keep; this.fullT = 3.2; this.drawBase(); }
  drawBase() {
    if (this.flashT > 0) return;
    const full = this.baseKeep || this.fullT > 0 || this.peek > 0;
    if (!this.base) setSprite(this.bubble, '');
    else if (full) setSprite(this.bubble, this.base, this.baseStyle, 1.45);
    else setSprite(this.bubble, this.base.split(' ')[0], this.baseStyle, 1.15);
  }
  flash(text, t = 2, style = 'w') { this.flashT = t; setSprite(this.bubble, text, style, 1.5); }
  moveTo(target, speed, dt) {
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.25) return true;
    const st = Math.min(d, speed * dt);
    this.pos.x += dx / d * st; this.pos.z += dz / d * st;
    let da = Math.atan2(dx, dz) - this.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.g.rotation.y += da * Math.min(1, dt * 10);
    return false;
  }
  lift(p, lp) { this.pos.set(lp.x, p.mode === 'ray' ? 1.8 : Math.max(0.3, lp.y - this.h * 0.6), lp.z); }
  land() { this.pos.y = 0; const out = !inField(this.pos.x, this.pos.z, 0.6); this.pos.x = clamp(this.pos.x, -HX + 1, HX - 1); this.pos.z = clamp(this.pos.z, -HZ + 1, HZ - 1); return out; }
  tick(dt) {
    this.mixer.update(dt);
    const was = this.fullT > 0 || this.peek > 0;
    if (this.fullT > 0) this.fullT -= dt;
    if (this.peek > 0) this.peek -= dt;
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.drawBase(); }
    else if (was !== (this.fullT > 0 || this.peek > 0)) this.drawBase();
  }
}

class Villager extends Actor {
  constructor(i) {
    super(CHARS[i % CHARS.length], 1.6);
    this.name = NAMES[i % NAMES.length]; this.st = 'done'; this.t = rand(0.2, 1.5); this.task = 'wander'; this.target = new V3(); this.assigned = 0; this.pT = 0; this.site = null; this.prayKey = null;
    villagers.push(this);
  }
  choose() {
    const busy = (k) => villagers.filter((v) => v !== this && v.task === k && v.st !== 'done').length;
    const burning = buildings.find((b) => b.fire);
    if (burning && busy('douse') < 3) return 'douse';
    if (state.festival > 0) return 'dance';
    if (this.assigned > 0 && this.task !== 'slack' && (this.task === 'chop' || findB(this.task))) { this.assigned--; return this.task; }
    const w = [], add = (k, v) => { if (v > 0) w.push([k, v]); };
    const needWood = planNeed.wood || 0;
    if (sites.length && busy('build') < 2 + sites.length) add('build', 7);
    if (state.reclaim != null && busy('reclaim') < 3) add('reclaim', 6);
    if (buildings.some((b) => b.damaged && !b.fire && state.time - b.damagedAt > 14) && busy('repair') < 1) add('repair', 6);
    const k = rep();
    add('chop', state.wood < Math.max(10, needWood) ? 5 : state.wood > 40 * k ? 0.5 : 2);
    if (findB('farm') && !state.drought) add('farm', state.food < 8 * k ? 5 : state.food > 40 * k ? 0.5 : 2.6);
    const rich = state.gold > 50 * k; // enough gold: do something else
    if (findB('trade') && state.food > 3 * k) add('trade', rich ? 0.4 : 2);
    if (findB('smith')) add('smith', rich ? 0.5 : 1.8);
    if (findB('guard') && !busy('guard')) add('guard', 1.6);
    if (findB('drink') && state.gold > 0) add('drink', state.happy < 50 ? 2.5 : 1.0);
    if (findB('pray')) add('pray', 0.8);
    if (findB('water')) add('water', 0.7);
    if (state.bridge && busy('trip') < 2) add('trip', 0.9);
    add('wander', 0.6);
    add('slack', clamp(0.45 + (65 - state.happy) / 45 - state.faith / 160, 0.12, 1.8));
    let r = Math.random() * w.reduce((s, x) => s + x[1], 0);
    for (const [k, v] of w) { r -= v; if (r <= 0) return k; }
    return 'wander';
  }
  begin(task) {
    this.task = task; this.st = 'go'; this.site = null;
    if (task === 'chop') { const t = pick(trees); this.site = t; this.target.set(clamp(t.pos.x + (t.pos.x > 0 ? -1.1 : 1.1), -HX + 1, HX - 1), 0, t.pos.z + 0.5); }
    else if (task === 'wander' || task === 'slack') this.target.copy(freeSpot(0.8));
    else if (task === 'dance') this.target.set(rand(-3, 3), 0, 1.5 + rand(-3, 3));
    else if (task === 'trip') this.target.set(rand(-0.6, 0.6), 0, -HZ + 0.7);
    else if (task === 'build') { // the site with the fewest builders
      const n = (b) => villagers.filter((v) => v !== this && v.task === 'build' && v.site === b).length;
      const b = sites.length ? sites.reduce((a, c) => (n(c) < n(a) ? c : a)) : null;
      if (!b) return this.begin('wander'); this.site = b; this.target.copy(b.spot());
    } else if (task === 'reclaim') { const e = pick([0, 1, 2]); this.target.set(e === 2 ? rand(-HX + 2, HX - 2) : (e ? 1 : -1) * (HX - 0.9), 0, e === 2 ? HZ - 0.9 : rand(-HZ + 2, HZ - 2)); }
    else if (task === 'repair') { const b = buildings.find((x) => x.damaged && !x.fire); if (!b) return this.begin('wander'); this.site = b; this.target.copy(b.spot()); }
    else if (task === 'douse') { const b = buildings.find((x) => x.fire); if (!b) return this.begin('wander'); this.site = b; this.target.copy(b.spot()); }
    else { const b = findB(task); if (!b) return this.begin('wander'); this.site = b; this.target.copy(b.spot()); }
    if (!this.prayKey) this.say(TASKS[task].say);
    this.anim(task === 'douse' ? 'Run' : 'Walk');
  }
  upright() { this.model.rotation.x = 0; this.model.position.y = 0; }
  wake(byGod) {
    this.upright(); this.st = 'dizzy'; this.t = 1.4; this.anim('Idle'); sfx.wake();
    if (byGod) { state.stats.woke++; this.flash('😳 はっ！ねてません！', 1.8, 'a'); gain({ faith: 1 }); if (Math.random() < 0.5) log(`😴 ${this.name}、いねむりを 神さまに 見つかる`); }
  }
  hang() { // slipped off the edge: dangles until someone (or you) pulls them up
    this.upright(); this.st = 'hang'; this.t = 34 / state.pace; this.anim('Run');
    const side = pick([-1, 1]); this.pos.set(side * (HX + 0.45), -1.5, rand(-8, 9)); this.g.rotation.y = -side * Math.PI / 2;
    this.flash('🆘 おちる〜！', 99, 'a'); sfx.yelp();
    pray('hang', `${this.name}が がけから おちそう！`, pick(villagers.filter((v) => v !== this && v.st !== 'held' && !v.prayKey)));
  }
  onGrab() {
    sfx.grab(); sfx.yelp();
    this.wasSlack = this.st === 'work' && this.task === 'slack'; this.wasHang = this.st === 'hang';
    this.upright(); this.st = 'held'; this.anim('Run');
    this.flash(this.wasHang ? '😭 神さま〜！' : pick(['🙀 うわぁ〜！', '😲 そらを とんでる！', '🫨 たかい たかい！', '😵 おろして〜']), 99, 'a');
  }
  onDrag(p, lp) { this.lift(p, lp); }
  onDrop() {
    const out = this.land(); this.flashT = 0.01; sfx.drop();
    if (this.wasHang) { this.wasHang = false; state.stats.rescued++; this.st = 'dizzy'; this.t = 2; this.anim('Idle'); answer('hang', true, '🙌 神さまが たすけて くれた！'); this.flash('😭 たすかった… ありがとう', 2.5, 'g'); return; }
    if (this.wasSlack) { this.wasSlack = false; return this.wake(true); }
    if (out) { this.st = 'dizzy'; this.t = 1.8; this.anim('Idle'); this.flash('😨 おちる かと 思った', 1.8, 'a'); return; }
    const b = buildings.find((x) => x.done && Math.hypot(x.pos.x - this.pos.x, x.pos.z - this.pos.z) < x.r + 1.6 && x.def.job);
    const tr = trees.find((x) => Math.hypot(x.pos.x - this.pos.x, x.pos.z - this.pos.z) < 2.2);
    if (b || tr) {
      this.assigned = 3; this.begin(b ? b.def.job : 'chop');
      if (b) { this.site = b; this.target.copy(b.spot()); }
      this.flash(pick(['🫡 おつげだ！ やります', '😅 神さまが そう いうなら', '💦 いま やろうと…']), 1.8);
      return;
    }
    this.st = 'dizzy'; this.t = 1.8; this.anim('Idle'); this.flash('😵 目が まわる〜', 1.8);
  }
  panic(t, text) { if (this.st === 'held' || this.st === 'hang') return; this.upright(); this.st = 'panic'; this.t = t; this.anim('Run'); this.target.copy(freeSpot(0.8)); this.flash(text || pick(['😱 ゆれてる〜！', '🫨 じしんだ〜！', '😱 パンを まもれ〜！']), t, 'a'); }
  update(dt) {
    this.tick(dt);
    const task = TASKS[this.task], pace = state.pace * (1 + state.faith / 250) * (state.sickT > 0 ? 0.7 : 1);
    if (this.st === 'held') return;
    if (this.st === 'hang') {
      this.pos.y = -1.5 + Math.sin(state.time * 6) * 0.12; this.t -= dt;
      if (this.t <= 0) { this.pos.set(clamp(this.pos.x, -HX + 1.2, HX - 1.2), 0, this.pos.z); this.st = 'dizzy'; this.t = 1.5; this.flash('😮‍💨 ひっぱり あげて もらった', 2.5); answer('hang', false); }
      return;
    }
    if (this.st === 'dizzy') { this.g.rotation.y += dt * 9; this.t -= dt; if (this.t <= 0) this.begin(this.choose()); return; }
    if (this.st === 'panic') {
      if (this.moveTo(this.target, 6, dt)) this.target.copy(freeSpot(0.8));
      this.t -= dt; if (this.t <= 0) this.begin(this.choose());
      return;
    }
    if (this.st === 'go') {
      if (this.moveTo(this.target, (this.task === 'douse' ? 5.5 : 2.6) * Math.min(pace, 1.6), dt)) {
        this.st = 'work'; this.t = task.dur * rand(0.85, 1.15) / pace; this.dur = this.t; this.anim(this.task === 'trip' ? 'Walk' : 'Idle'); this.pT = 0.6;
        if (this.site && this.site.pos) this.g.rotation.y = Math.atan2(this.site.pos.x - this.pos.x, this.site.pos.z - this.pos.z);
        if (this.task === 'slack') { this.model.rotation.x = -Math.PI / 2; this.model.position.y = 0.3; }
      }
      return;
    }
    if (this.st === 'work') {
      this.t -= dt; this.pT -= dt;
      if (this.task === 'trip') { // over the bridge to Tonaria and back
        const k = 1 - this.t / this.dur, s = Math.sin(Math.PI * clamp(k, 0, 1));
        this.pos.z = -HZ + 0.7 - 9 * s; this.g.rotation.y = k < 0.5 ? Math.PI : 0; this.pos.x += (0 - this.pos.x) * Math.min(1, dt);
      } else if (this.task === 'dance') { this.g.rotation.y += dt * 4; this.model.position.y = Math.abs(Math.sin(state.time * 8 + this.pos.x)) * 0.5; }
      else if (!['slack', 'guard', 'wander'].includes(this.task)) this.model.position.y = Math.abs(Math.sin(state.time * 7 + this.pos.x)) * 0.3;
      if (this.task === 'build' && this.site && sites.includes(this.site)) { const b = this.site; b.progress = Math.min(1, b.progress + dt * pace / b.def.work); b.show(); if (b.progress >= 1) { b.finish(); this.t = 0; } }
      if (this.task === 'reclaim' && state.reclaim != null) { state.reclaim += dt * pace / (26 + 6 * state.land); if (state.reclaim >= 1) { state.reclaim = null; growLand(1, 'work'); this.t = 0; } }
      if (this.pT <= 0 && task.p) {
        this.pT = this.task === 'slack' ? 1.7 : 1.3; puff(task.p, this.pos, 1.0, 2.2, 1.0);
        if (this.task === 'chop' && this.site) { this.site.wob = 0.4; sfx.chop(); }
        if (this.task === 'build' || this.task === 'repair') sfx.fix();
      }
      if (this.t <= 0) {
        this.upright();
        // one villager you see works for `rep()` people, so the goods scale with the population
        const k = rep(), g = {}; let big = 0;
        for (const r in task.gain) { g[r] = r === 'happy' || r === 'faith' ? task.gain[r] : Math.round(task.gain[r] * k); if (g[r] > big) big = g[r]; }
        gain(g);
        if (this.task === 'repair' && this.site && this.site.damaged) this.site.fixed(false);
        if (this.task === 'douse' && this.site && this.site.fire) { this.site.fire--; if (this.site.fire <= 0) this.site.extinguish(false); }
        if (this.task === 'trip') this.pos.z = -HZ + 0.7;
        let line = Math.random() < 0.55 ? task.done[0] : pick(task.done);
        if (k > 1 && /\+\d/.test(line)) line = line.replace(/\+\d+/, '+' + big);
        this.flash(line, 1.5, 'g'); this.st = 'done'; this.t = 1.5;
        if (line.includes('もう いっぱい') && this.task === 'drink') { this.assigned = 1; if (Math.random() < 0.5) log(`🍺 ${this.name}、さかばに 入りびたり`); }
        if (line.includes('こげた') && Math.random() < 0.5) log(`🍞 ${this.name}、パンを こがす（${rand(2, 9) | 0} 回目）`);
        if (line.includes('指 うった')) log(`⚒️ ${this.name}、じぶんの 指を うつ`);
      }
      return;
    }
    this.t -= dt; if (this.t <= 0) this.begin(this.choose());
  }
}
function addVillager(pos) {
  const v = new Villager(villagers.length);
  v.pos.copy(pos || new V3(rand(-2.5, 2.5), 0, 1.5 + rand(-2.5, 2.5)));
  boardDirty = true;
  return v;
}
// People come and go. Up to VIS_MAX of them walk around; the rest live in the houses and still eat and work.
function addPeople(n, how) {
  state.pop += n;
  while (villagers.length < Math.min(state.pop, VIS_MAX)) { const v = addVillager(how === 'baby' ? null : new V3(rand(-4, 4), 0, HZ - 0.8)); v.flash(how === 'baby' ? '👶 おぎゃー！' : '⛵ ひっこして きました', 3); }
  puff(how === 'baby' ? '👶' : '⛵', how === 'baby' ? new V3(0, 0, 1.5) : new V3(rand(-4, 4), 0, HZ - 0.5), 1.6 * uiK, 2.4, 1.6);
  checkEra(); boardDirty = true;
}
function removePeople(n) {
  state.pop = Math.max(3, state.pop - n);
  while (villagers.length > Math.min(state.pop, VIS_MAX)) {
    const v = villagers.filter((x) => x.st !== 'held' && x.st !== 'hang' && !x.prayKey).pop(); if (!v) break;
    v.remove(); villagers.splice(villagers.indexOf(v), 1);
  }
  checkEra(); boardDirty = true;
}
function checkEra(quiet) {
  const e = eraOf(state.pop); if (e === state.era) return;
  const up = e > state.era; state.era = e; boardDirty = true;
  if (quiet || !state.started) return;
  if (up) {
    showBanner(`🎉 ${ERAS[e][1]}に なった！`, 6); sfx.fanfare(); fireworks(5);
    log(`🎉 人が ふえて「${ERAS[e][1]}」に なった`); chron(`🎉 ${ERAS[e][1]}に なった（👥 ${state.pop} 人）`);
    if (king && king.st !== 'held') king.flash('👑 わが国も 大きく なったのう！', 4, 'k');
  } else log(`🍂 人が へって「${ERAS[e][1]}」に もどった`);
}

class King extends Actor {
  constructor(rival) {
    super('char_knight', 2.0, rival ? rivalG : kingdom, rival ? 0xd08cff : 0);
    const col = rival ? 0xd04a4a : 0xffc928;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.28, 0.4, 6, 1, true), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide, emissive: new THREE.Color(col).multiplyScalar(0.3) }));
    c.position.y = this.h + 0.1; this.g.add(c); this.bubble.position.y = this.h + 0.55;
    this.rival = rival; this.home = new V3(0, 0, 1.5); this.range = 3.5;
    this.target = this.home.clone(); this.t = 2; this.st = 'idle'; this.grabR = 1.2; this.style = rival ? 'r' : 'k';
  }
  canGrab() { return !this.rival; }
  onGrab() { sfx.yelp(); this.st = 'held'; this.anim('Run'); this.flash('👑 おお、神よ…！ たかい！', 99, 'k'); }
  onDrag(p, lp) { this.lift(p, lp); }
  onDrop() { this.land(); sfx.drop(); this.st = 'dizzy'; this.t = 1.8; this.anim('Idle'); this.flash('👑 …ありがたき しあわせ', 2, 'k'); log('👑 王さま、神さまに つままれて ごきげん'); }
  update(dt) {
    this.tick(dt);
    if (this.st === 'held') return;
    if (this.st === 'dizzy') { this.g.rotation.y += dt * 9; this.t -= dt; if (this.t <= 0) this.st = 'idle'; return; }
    if (state.festival > 0) { this.g.rotation.y += dt * 3; this.model.position.y = Math.abs(Math.sin(state.time * 7)) * 0.4; return; }
    this.model.position.y = 0;
    if (this.st === 'walk') { if (this.moveTo(this.target, state.quakeT > 0 ? 5 : 1.5, dt)) { this.st = 'idle'; this.t = rand(3, 7); this.anim('Idle'); } return; }
    this.t -= dt;
    if (this.t <= 0) { const a = rand(0, 6.28), r = rand(0, this.range); this.target.set(this.home.x + Math.sin(a) * r, 0, this.home.z + Math.cos(a) * r); this.st = 'walk'; this.anim('Walk'); }
  }
}

class Animal extends Actor {
  constructor(key, cry) {
    super(key, 1.4);
    this.cry = cry; this.target = freeSpot(0.8); this.t = rand(1, 4); this.st = 'idle';
    animals.push(this);
  }
  onGrab() { sfx.sheep(); this.st = 'held'; this.anim('Run'); this.flash(this.cry + '！？', 99, 'a'); }
  onDrag(p, lp) { this.lift(p, lp); }
  onDrop() { this.land(); sfx.drop(); this.st = 'idle'; this.t = 1.5; this.anim('Idle'); this.flash(this.cry, 1.5); }
  update(dt) {
    this.tick(dt);
    if (this.st === 'held') return;
    if (this.st === 'walk') { if (this.moveTo(this.target, state.quakeT > 0 ? 5 : 1.0, dt)) { this.st = 'idle'; this.t = rand(3, 9); this.anim('Idle'); if (Math.random() < 0.3) this.flash(this.cry, 1.6); } return; }
    this.t -= dt;
    if (this.t <= 0) { this.target.copy(freeSpot(0.8)); this.st = 'walk'; this.anim('Walk'); }
  }
}

// Visitors from Tonaria with bad intentions: the fox (bread) and the spy (gold). Pinch them and toss them home.
const INTRUDER = {
  fox: { model: 'fox', scale: 1.6, tint: 0, sneak: '🦊 パン… パン…', got: '🦊 いただき！', toss: '🦊 キャン！', away: '🦊 おぼえてろ〜！', pray: 'キツネが パンを ねらってる！', loot: 'food', n: 3, icon: '🍞', name: 'キツネの コンタ' },
  spy: { model: 'char_merchant', scale: 1.6, tint: 0x8a6ad0, sneak: '🥷 ぬきあし さしあし…', got: '🥷 金貨 いただき！', toss: '🥷 ば、ばれた！', away: '🥷 おぼえておれ〜！', pray: 'あやしい スパイが しのびこんだ！', loot: 'gold', n: 6, icon: '💰', name: 'スパイ' },
};
class Intruder extends Actor {
  constructor(kind) {
    const c = INTRUDER[kind];
    super(c.model, c.scale, kingdom, c.tint);
    this.kind = kind; this.c = c;
    this.pos.set(rand(-5, 5), 0, -HZ + 0.6);
    const b = kind === 'fox' ? (findB('trade') || findB('farm')) : findB('trade');
    this.target = b ? b.spot() : new V3(rand(-2, 2), 0, 1.5 + rand(-2, 2));
    this.st = 'sneak'; this.grabR = 1.4; this.anim('Walk'); this.say(c.sneak, 'a', true);
    intruders.push(this); sfx.fox(); puff('⛵', this.pos, 1.6);
    pray(kind, c.pray);
  }
  flee(msg) { this.st = 'flee'; this.anim('Run'); this.target.set(clamp(this.pos.x, -6, 6), 0, -HZ - 1.5); this.say(msg, 'a', true); }
  shooed(byGod, msg) { state.stats.fox++; answer(this.kind, byGod); this.flee(msg || this.c.away); if (story.onIntruder) story.onIntruder(this.kind, true); }
  onGrab() { sfx.yelp(); this.st = 'held'; this.anim('Run'); this.flash(this.c.toss, 99, 'a'); }
  onDrag(p, lp) { this.lift(p, lp); }
  onDrop() { this.land(); sfx.drop(); this.flashT = 0.01; log(`👆 ${this.c.name}、神さまに つまみ出される`); this.shooed(true); }
  update(dt) {
    this.tick(dt);
    if (this.st === 'held') return;
    if (this.st === 'sneak') {
      const g = villagers.find((v) => v.task === 'guard' && v.st === 'work');
      if (g && !this.seen && Math.hypot(this.pos.x - g.pos.x, this.pos.z - g.pos.z) < 9) { this.seen = true; if (Math.random() < 0.55) { g.flash('🚨 こらー！', 2, 'a'); log(`💂 みはりが ${this.c.name}を 追い払った！`); return this.shooed(false, '😱 ひえっ！'); } }
      if (this.moveTo(this.target, 2.2 * Math.min(state.pace, 1.5), dt)) {
        const n = Math.min(this.c.n, state[this.c.loot]); gain({ [this.c.loot]: -n, happy: -2 }); state.stats.stolen += n;
        puff(`${this.c.icon} -${n}`, this.pos, 1.5, 2, 1.5, 'a'); log(`😱 ${this.c.name}に ${this.c.icon} ${n} を ぬすまれた`); sfx.bad();
        answer(this.kind, false); this.flee(this.c.got); if (story.onIntruder) story.onIntruder(this.kind, false);
      }
      return;
    }
    if (this.moveTo(this.target, 7, dt)) { this.remove(); intruders.splice(intruders.indexOf(this), 1); }
  }
}

// The rain cloud: your one "miracle" tool. Pinch it and hold it over a fire or the dry field.
class Cloud extends Ent {
  constructor() {
    super();
    this.g = new THREE.Group();
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    for (const [x, y, z, r] of [[0, 0, 0, 1.3], [1.2, -0.2, 0.2, 0.95], [-1.2, -0.25, -0.1, 1.0], [0.3, 0.5, -0.3, 0.9]]) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), m); s.position.set(x, y, z); s.castShadow = true; this.g.add(s); }
    this.pos = this.g.position; this.home = new V3(13, 6.5, 2); this.pos.copy(this.home); this.grabR = 1.9; this.grabY = 0; this.held = false; this.rainT = 0; this.wetT = 0; this.dry = 0;
    this.tag = makeSprite(1.15); this.tag.position.y = 1.6; this.g.add(this.tag); setSprite(this.tag, '☁️ つまむと 雨', 'l');
    kingdom.add(this.g);
  }
  onGrab() { this.held = true; sfx.grab(); setSprite(this.tag, ''); }
  onDrag(p, lp) { if (p.mode === 'ray') this.pos.set(lp.x, 5.5, lp.z); else this.pos.set(lp.x, Math.max(3.5, lp.y), lp.z); }
  onDrop() { this.held = false; this.dry = 0; sfx.drop(); }
  update(dt) {
    if (!this.held) { // drift in a lazy loop over the right side
      this.home.set(12 + Math.sin(state.time * 0.11) * 4, 6.5 + Math.sin(state.time * 0.5) * 0.25, 1 + Math.cos(state.time * 0.08) * 7);
      this.pos.lerp(this.home, Math.min(1, dt * 0.8)); this.g.scale.setScalar(1);
      return;
    }
    this.g.scale.setScalar(1 + Math.sin(state.time * 10) * 0.04);
    this.rainT -= dt; if (this.rainT <= 0) { this.rainT = 0.09; puff('💧', new V3(this.pos.x + rand(-1.4, 1.4), this.pos.y - 3.2, this.pos.z + rand(-1, 1)), 0.7, -7, 0.55); }
    const near = (o, r) => Math.hypot(o.x - this.pos.x, o.z - this.pos.z) < r;
    for (const b of buildings) if (b.fire && near(b.pos, b.r + 1.6)) { b.fire -= dt * 2.2; if (b.fire <= 0) { b.extinguish(true); log('🌧️ きせきの 雨で 火が きえた！'); } }
    if (state.drought > 0 && near(wheat.position, 4.5)) { this.dry += dt; if (this.dry > 1.6) endDrought(true); }
    for (const it of intruders) if (it.st === 'sneak' && near(it.pos, 2.6)) { log(`🌧️ ${it.c.name}、びしょぬれで にげる`); it.shooed(true, '🥶 つめたっ！'); }
    this.wetT -= dt;
    if (this.wetT <= 0) for (const v of villagers) if (near(v.pos, 2.4) && v.st !== 'held' && v.st !== 'hang') { this.wetT = 1.6; if (v.st === 'work' && v.task === 'slack') v.wake(true); else v.flash(pick(['☔ ぬれた〜', '🌧️ めぐみの 雨じゃ', '☔ せんたくもの！']), 1.6); break; }
  }
}

// ───────────────────────── the king plans, the villagers build
let planT = 4, grumbleT = 30, planNeed = {};
const noRoom = {}; // type → time until which the planner stops asking for it (no lot was found)
const lotFree = ([x, z]) => buildings.every((b) => Math.hypot(b.pos.x - x, b.pos.z - z) > 1);
function costOf(type) { // the first ones cost the listed price; later ones cost more (the town is richer by then)
  const def = BUILD[type], k = 1 + 0.35 * Math.max(0, countAll(type) - def.lots.length), c = {};
  for (const r in def.cost) c[r] = Math.round(def.cost[r] * k);
  return c;
}
// A free place for a new building: random tries, the one nearest the plaza wins (so the town grows outward).
function findLot(def, type) {
  const r = def.r + 0.7, keep = state.orderIdx < ORDER.length ? Object.values(BUILD).flatMap((d) => d.lots.filter(lotFree).map((l) => [l[0], l[1], d.r])) : [];
  let best = null, bs = 1e9;
  for (let i = 0; i < 70; i++) {
    const x = rand(-HX + r + 1.6, HX - r - 1.6), z = rand(-HZ + r + 1.4, HZ - r - 1.8);
    if (Math.hypot(x, z - 1.5) < 4.6 + r) continue;                         // the plaza
    if (Math.abs(x) < 1.4 + r && z < -HZ + 5) continue;                      // the road to the bridge
    if (Math.hypot(x - 14, z - 10.5) < 3 + r) continue;                      // the first wheat field
    if (!buildings.every((b) => Math.hypot(b.pos.x - x, b.pos.z - z) > b.r + r + 0.4)) continue;
    if (keep.some(([lx, lz, lr]) => Math.hypot(lx - x, lz - z) < lr + r)) continue; // lots the king's own list still needs
    if (monuments.some((m) => Math.hypot(m.pos.x - x, m.pos.z - z) < m.r + r) || rocks.some((m) => Math.hypot(m.x - x, m.z - z) < 1 + r)) continue;
    const sc = Math.hypot(x, z - 1.5) + rand(0, 7);
    if (sc < bs) { bs = sc; best = [x, z]; }
  }
  return best;
}
// What the town needs next, once the king's own list is waiting or finished.
function wantNext() {
  if (buildings.length >= MAX_BUILDINGS) return null;
  const ch = state.storyIdx >= STORY.length ? 99 : state.chapter, pop = state.pop, n = countAll, ok = (t) => !(noRoom[t] > state.time);
  if (ch >= 5 && pop >= 30 && !n('castle') && ok('castle')) return 'castle';
  const w = [], capAll = 3 + perHouse() * n('cottage') + (n('castle') ? 8 : 0);
  if (pop >= capAll - 1 && ok('cottage')) w.push('cottage', 'cottage');
  const more = (type, c, per) => { if (ch >= c && ok(type) && n(type) >= 1 && n(type) < 1 + Math.floor(pop / per)) w.push(type); };
  more('windmill', 2, 12); more('well', 2, 20); more('market', 3, 18); more('smithy', 4, 26); more('tavern', 5, 22); more('tower', 5, 24); more('chapel', 7, 40);
  return w.length ? pick(w) : null;
}
function needLand() {
  if (state.reclaim != null || state.land >= LAND_MAX) return false;
  state.reclaim = 0; log('⛏️ 土地が たりない！ 海を うめて 国を ひろげる'); sfx.pop(); boardDirty = true;
  if (king && king.st !== 'held') king.flash('👑 国が せまく なった。海を うめるのじゃ！', 3.5, 'k');
  return true;
}
function startSite(type, x, z, cost) {
  const def = BUILD[type], c = {}; for (const k in cost) c[k] = -cost[k];
  gain(c); planNeed = {};
  sites.push(new Building(type, x, z, false));
  for (const t of trees) if (Math.hypot(t.pos.x - x, t.pos.z - z) < def.r + 1.2) t.pos.copy(treeSpot());
  if (king && king.st !== 'held') king.flash(`👑 つぎは ${def.name}を 建てるぞ！`, 3.5, 'k');
  log(`🚧 ${def.name}の けんちくが はじまった`); sfx.pop();
}
function grumble(def, cost) {
  planNeed = cost; grumbleT -= 2.5;
  if (grumbleT <= 0 && king && king.st !== 'held') { grumbleT = 40; king.flash(`👑 ${def.name}を 建てたいが、${state.wood < (cost.wood || 0) ? '木' : 'ゴールド'}が たりんのう`, 3.5, 'k'); }
}
function plan(dt) {
  planT -= dt; if (planT > 0) return; planT = 2.5;
  if (sites.length >= 1 + (state.pop >= 12 ? 1 : 0) + (state.pop >= 30 ? 1 : 0)) return; // a bigger town builds 2 or 3 things at once
  // 1) the king's own list (the first buildings, in the story's order, on their fixed lots)
  const next = ORDER[state.orderIdx];
  if (next && !(next[1] > state.chapter && state.storyIdx < STORY.length)) {
    const def = BUILD[next[0]], lot = def.lots.find(lotFree);
    if (!lot) { state.orderIdx++; return; }
    if (!canAfford(def.cost)) return grumble(def, def.cost);
    state.orderIdx++; startSite(next[0], lot[0], lot[1], def.cost);
    return;
  }
  // 2) what the growing town needs: more houses for more people, more mills for more mouths …
  const type = wantNext(); state.wantType = type;
  if (!type) { planNeed = {}; if (state.pop >= capacity() - 1) addFloor(); return; }
  const def = BUILD[type], cost = costOf(type), full = 15 + 6 * state.land; // how many buildings this much land holds comfortably
  if (buildings.length >= full && state.land < LAND_MAX) { needLand(); return; } // crowded: more land first
  const lot = findLot(def, type);
  if (!lot) { if (buildings.length < full - 4 || (!needLand() && state.reclaim == null)) noRoom[type] = state.time + 90; return; }
  if (!canAfford(cost)) return grumble(def, cost);
  startSite(type, lot[0], lot[1], cost);
}
// No more room for new buildings, but people keep coming: every house gets another floor.
function addFloor() {
  if (state.houseLv >= 4 || buildings.length < MAX_BUILDINGS - 2) return;
  const cost = { wood: 120 * (state.houseLv + 1), gold: 50 * (state.houseLv + 1) };
  if (!canAfford(cost)) { planNeed = cost; return; }
  gain({ wood: -cost.wood, gold: -cost.gold }); planNeed = {}; state.houseLv++;
  for (const b of buildings) if (b.type === 'cottage' && b.done) { b.popT = 0.45; b.tag.position.y = b.def.h * (1 + 0.13 * state.houseLv) + 0.2; }
  log(`🏘️ 家を ぞうちく！ ${state.houseLv + 1} かいだてに なって、もっと 人が 住める`); chron(`🏘️ 国じゅうの 家が ${state.houseLv + 1} かいだてに なった`); showBanner('🏘️ 家を ぞうちく！'); sfx.place();
}

// ───────────────────────── the land grows and shrinks
const canGrow = () => state.land < LAND_MAX;
const landPct = () => Math.round(landF(state.land) ** 2 * 100);
function addTree() { const g = makeStatic('pine', 9, rand(2.6, 3.8)); g.position.copy(treeSpot()); g.rotation.y = rand(0, 6); kingdom.add(g); trees.push({ g, pos: g.position, wob: 0 }); }
// The rules change at once (where people may walk and build); the picture follows over a second or two.
function setLand(lv) {
  const grow = lv > state.land; state.land = lv; HX = HX0 * landF(lv); HZ = HZ0 * landF(lv);
  while (trees.length < 20 + 3 * lv) addTree();
  for (const t of trees) if (!inField(t.pos.x, t.pos.z, 0.6) || (grow && Math.random() < 0.45)) t.pos.copy(treeSpot());
  for (const a of [...villagers, ...animals, king]) {
    if (!a || a.st === 'held') continue;
    if (a.st === 'hang') { a.pos.x = Math.sign(a.pos.x) * (HX + 0.45); continue; }
    a.pos.x = clamp(a.pos.x, -HX + 1, HX - 1); a.pos.z = clamp(a.pos.z, -HZ + 1, HZ - 1);
    if (a.target) { a.target.x = clamp(a.target.x, -HX + 1, HX - 1); a.target.z = clamp(a.target.z, -HZ + 1, HZ - 1); }
  }
  boardDirty = true;
}
function growLand(n, how) {
  if (!canGrow()) return false;
  setLand(Math.min(LAND_MAX, state.land + n)); state.rumble = 1.8; sfx.quake();
  for (let i = 0; i < 10; i++) { const e = i % 3; puff('🌱', new V3(e === 2 ? rand(-HX, HX) : (e ? 1 : -1) * (HX - 1), 0, e === 2 ? HZ - 1 : rand(-HZ, HZ)), 1.5 * uiK, 2.2, 1.8); }
  if (how === 'work') { log(`⛏️ かいたく かんりょう！ 国が ひろがった（広さ ${landPct()}%）`); chron(`🗺️ かいたくで 国が ひろがった（広さ ${landPct()}%）`); showBanner('🗺️ 国が ひろがった！'); }
  else if (how === 'rise') log(`🌋 ゴゴゴ… 島が もり上がって、国が ひろがった（広さ ${landPct()}%）`);
  if (king && king.st !== 'held') king.flash('👑 おお、国が ひろく なった！', 3.5, 'k');
  for (const v of villagers) if (v.task === 'reclaim' && v.st !== 'held' && v.st !== 'hang') { v.st = 'done'; v.t = 0.6; v.upright(); v.flash('🎉 ひろがった〜！', 2, 'g'); }
  return true;
}
function bigWave() { // a big wave takes the newest strip of land back, unless a building stands on it
  const f = landF(state.land - 1), hx = HX0 * f, hz = HZ0 * f;
  sfx.quake(); state.rumble = 1.2;
  for (let i = 0; i < 8; i++) puff('🌊', new V3(pick([-1, 1]) * HX, 0, rand(-HZ, HZ)), 2 * uiK, 2, 1.8);
  if (buildings.some((b) => Math.abs(b.pos.x) > hx - b.r - 0.8 || Math.abs(b.pos.z) > hz - b.r - 0.8) || monuments.some((m) => Math.abs(m.pos.x) > hx - 2 || Math.abs(m.pos.z) > hz - 2)) {
    log('🌊 大波が 来た！ でも 岸の 建物が ふんばって、国は けずられなかった'); gain({ happy: -1 }); return true;
  }
  setLand(state.land - 1); gain({ happy: -3 }); log(`🌊 大波が 岸を けずって、国が すこし ちいさく なった（広さ ${landPct()}%）`);
  if (king && king.st !== 'held') king.flash('👑 わ、わしの 国が〜！', 3.5, 'k');
  return true;
}

// ───────────────────────── events
function quake(strong = 1) {
  if (!state.started || state.quakeT > 0) return false;
  state.quakeT = 3.2; state.quakeCool = 45; state.stats.quakes++;
  sfx.quake(); audio.setMood('quake'); gain({ happy: -2 });
  for (const v of villagers) v.panic(3.6);
  const p = (count('chapel') ? 0.2 : 0.42) * strong, hit = [];
  for (const b of buildings) if (b.done && !b.damaged && !b.fire && hit.length < 2 && Math.random() < p) { b.damage(); hit.push(b.def.name); }
  log(hit.length ? `🫨 ゆれた！ ${hit.join('と ')}が かたむく` : '🫨 ゆれた！ でも みんな 無事');
  if (strong >= 2 && state.rival) for (const r of rivalStuff) if (r.userData.kind === 'windmill') r.rotation.z = 0.3;
  return true;
}
function startDrought() {
  if (state.drought > 0 || !count('windmill')) return false;
  state.drought = 60 / state.pace; wheat.material.color.set(0xa8895a);
  pray('rain', '日でりで 畑が カラカラ。雨を ください ☁️'); log('☀️ 日でり。畑が かわいて パンが つくれない');
  return true;
}
function endDrought(byGod) {
  state.drought = 0; wheat.material.color.set(0xe2c15a);
  if (byGod) { gain({ food: 6 }); puff('🌾 +6', wheat.position, 1.6, 2, 1.8, 'g'); log('🌧️ きせきの 雨！ 畑が よみがえった 🍞+6'); }
  else log('🌦️ やっと 雨が ふった');
  answer('rain', byGod, '🌧️ めぐみの 雨だ〜！ ありがとう');
}
function startFire() { const l = buildings.filter((b) => b.done && !b.fire && b.type !== 'well'); if (!l.length) return false; pick(l).ignite(); return true; }
function startHang() { if (prayers.has('hang')) return false; const l = villagers.filter((v) => (v.st === 'go' || v.st === 'done') && !v.prayKey); if (l.length < 2) return false; pick(l).hang(); return true; }
function festival(t = 28) { state.festival = t / Math.min(state.pace, 1.5); audio.setMood('festival', state.festival); log('🎆 おまつりだ〜！'); sfx.fanfare(); for (const v of villagers) if (v.st !== 'held' && v.st !== 'hang') v.begin('dance'); }
function fireworks(n = 8) { for (let i = 0; i < n; i++) setTimeout(() => { puff(pick(['🎆', '🎇', '✨', '🎉']), new V3(rand(-12, 12) * landNow, rand(3, 8) * landNow, rand(-18, 8) * landNow), 2.8 * uiK, 2, 1.8); sfx.firework(); }, i * 420); }

// the rival kingdom of Tonaria
const RIVAL_B = [['cottage', -7, 1.5, 3.4, 3.4], ['thatched_cottage', 7, 2, 3.6, 3.2], ['windmill', -3.5, -2.2, 3.2, 6], ['watchtower', 4, -2.5, 2.3, 7.4], ['tavern', 8.2, -2.6, 3.6, 3.8]];
function revealRival(instant) {
  if (state.rival) return;
  state.rival = 1; rivalG.visible = true; rivalG.userData.rise = instant ? 0 : 1; if (instant) rivalG.position.y = 0;
  if (!rivalKing) { rivalKing = new King(true); rivalKing.pos.set(0, 0, 1.5); }
  rivalShow(3, true);
  if (!instant) sfx.quake();
  boardDirty = true;
}
function rivalShow(n, quiet) {
  for (let i = rivalStuff.length; i < Math.min(n, RIVAL_B.length); i++) {
    const [k, x, z, w, h] = RIVAL_B[i], g = tint(makeStatic(k, w, h), 0xe9b6ff);
    g.position.set(x, 0, z); g.userData.kind = k; g.userData.pop = quiet ? 0 : 0.5; rivalG.add(g); rivalStuff.push(g);
    if (!quiet) sfx.place();
  }
  boardDirty = true;
}
function buildBridge(instant) {
  state.bridge = true;
  bridge.children.forEach((p, i) => { if (instant) p.visible = true; else setTimeout(() => { p.visible = true; sfx.place(); puff('🔨', new V3(0, 0, p.position.z), 1.2); }, 700 * i); });
}
// Tonaria keeps up: when we pull ahead, it builds more and its island grows.
const RIVAL_MORE = [['chapel', 0.3, -4.4, 3.4, 3.6], ['cottage', -11, -1.8, 3.2, 3.2], ['market_stall', 12, 0, 2.8, 2.6], ['smithy', -11.5, 4.2, 3.4, 3], ['thatched_cottage', 12.5, 5.2, 3.4, 3.2], ['watchtower', -13.5, -5.5, 2.3, 7.4]];
function rivalGrow(quiet) {
  if (!state.rival || rivalMore.length >= RIVAL_MORE.length) return false;
  const [k, x, z, w, h] = RIVAL_MORE[rivalMore.length], g = tint(makeStatic(k, w, h), 0xe9b6ff);
  g.position.set(x, 0, z); g.userData.pop = quiet ? 0 : 0.5; rivalG.add(g); rivalMore.push(g);
  applyLandVisual(landNow); boardDirty = true;
  if (!quiet) { sfx.place(); log('🏗️ トナリアに 新しい 建物が できた。島も 大きく なった'); if (rivalKing && !story.beat && !story.after) say('rival', pick(['どうじゃ！ また 建てたぞ', 'わが国も まけては おれん！', 'ほっほっほ、見たか この 建物']))(); }
  return true;
}
const ourScore = () => Math.round(buildings.filter((b) => b.done).length * 10 + state.pop * 3 + state.happy * 0.2 + state.faith * 0.3);
const rivalScore = () => Math.round((rivalStuff.length + rivalMore.length) * 14 + 18 + state.chapter * 3);

// ───────────────────────── story
// A beat starts when the day has progressed far enough and the previous beat has finished its lines.
const story = { beat: null, t: 0, i: 0, base: 0, cast: {}, want: {}, after: null, afterT: 0, onIntruder: null, fest: false };
const say = (who, text, t = 3.4) => () => {
  let a = who === 'king' ? king : who === 'rival' ? rivalKing : story.cast[who];
  if (who !== 'king' && who !== 'rival' && (!a || !villagers.includes(a) || a.st === 'held' || a.st === 'hang')) a = story.cast[who] = pick(villagers.filter((v) => v.st !== 'held' && v.st !== 'hang' && !Object.values(story.cast).includes(v)));
  if (!a) return;
  if (a.st !== 'held') a.flash((a.style ? '👑 ' : '') + text, t, a.style || 'w');
  log(`${who === 'king' ? '👑 王さま' : who === 'rival' ? '👑 トナリ王' : '💬 ' + a.name}「${text}」`); sfx.pop();
};
function chapter(n, title) {
  return () => {
    state.chapter = n; state.chapterTitle = `第${n}章　${title}`; boardDirty = true;
    showBanner(`📖 第${n}章　${title}`); sfx.fanfare(); log(`📖 第${n}章　${title}`);
  };
}
function spawnIntruder(kind) { if (intruders.some((x) => x.kind === kind)) return false; new Intruder(kind); return true; }
function follow(steps) { story.after = steps; story.afterT = 0; }
const STORY = [
  { at: 0, steps: [[0.5, chapter(1, 'はじまりの 野宿')], [3, say('king', 'ここに わしの 国を つくるぞ！')], [7, say('a', 'えっ、ここ なにも ないですけど…')],
    [11, say('king', 'まずは いえじゃ。こんやも 野宿は いやじゃ')], [15, say('b', '（神さま、どうか 見まもって ください…）')],
    [19, () => log('☝️ あなたは 神さま。見まもって、いのりが 聞こえたら そっと 手を かす')]] },
  { at: 0.10, steps: [[0, chapter(2, 'パンが たりない')], [3, say('a', 'おなかが すいた…')], [7, say('king', 'よし、風車で パンを やくぞ！')],
    [11, say('b', 'こむぎ、はえるかなぁ')], [14, () => { story.want.drought = true; }]] },
  { at: 0.22, steps: [[0, chapter(3, 'むこう岸の 国')], [2, () => { revealRival(); log('🌫️ きりが 晴れて、むこう岸に 国が あらわれた'); }], [6, say('a', 'あっ！ きりの むこうに 国が！')],
    [10, say('rival', 'ふん。ちっぽけな 村じゃのう')], [14, say('king', 'なにを〜！ いまに 見ておれ！')], [18, say('rival', 'わが トナリア王国に かてるかな？ ほっほっほ')],
    [22, say('b', 'うちの 王さま、まけずぎらい だからなぁ')]] },
  { at: 0.33, steps: [[0, chapter(4, 'パンどろぼう')], [3, say('rival', 'ゆけ、コンタ！ パンを いただいて まいれ')],
    [6, () => { story.onIntruder = (k, caught) => { if (k !== 'fox') return; story.onIntruder = null; follow([[2, say('rival', caught ? 'ぐぬぬ… コンタを かえせ〜！' : 'うむ、うまい パンじゃ')], [6, say('king', caught ? 'わっはっは！ 神さまが ついて おるのじゃ' : 'パ、パンが〜！ ゆるさん！')]]); }; spawnIntruder('fox'); }],
    [9, say('a', 'キツネだ〜！ パンを かくせ！')]] },
  { at: 0.44, steps: [[0, chapter(5, 'じまん合戦')], [2, () => rivalShow(4)], [4, say('rival', 'どうじゃ、この 高い 塔！ 見あげて 首を いためるが よい')],
    [8, say('king', 'く、くやしい！ うちも みはり台じゃ！ いそげ〜！')], [12, say('a', 'また はじまった…')], [14, () => { story.want.boast = true; }]] },
  { at: 0.55, steps: [[0, chapter(6, 'スパイ さわぎ')], [3, say('rival', 'あの 国の ひみつを さぐって まいれ')],
    [6, () => { story.onIntruder = (k, caught) => { if (k !== 'spy') return; story.onIntruder = null; follow([[2, say('rival', caught ? 'なに、つまみ出された だと！？' : 'ほっほっほ、金貨が ふえたわい')], [6, () => { if (startFire()) log('🏮 スパイの おとした ランタンから 火が！'); }], [8, say('a', 'たいへん！ 火が ついてる！')]]); }; spawnIntruder('spy'); }],
    [9, say('b', 'あやしい ひとが いる…')]] },
  { at: 0.66, steps: [[0, chapter(7, '大じしん')], [3, () => { state.quakeT = 0; quake(2); }], [8, say('rival', 'うわぁ〜！ わが国の 風車が！ パンが〜！')], [12, say('a', 'トナリアの 人たち、はらぺこ みたい…')],
    [16, say('king', 'ふむ…。パンを わけて やれ。こまった ときは おたがいさまじゃ')],
    [18, () => { const n = Math.min(5, state.food); gain({ food: -n, happy: 5 }); puff(`🍞 ${n} を おすそわけ`, new V3(0, 0, -HZ + 1), 1.6, 2, 2.2, 'g'); state.friends = true; }],
    [21, say('rival', '…か、かたじけない。おぬし、いい やつ じゃな')], [25, say('b', 'あ、なかよく なった')]] },
  { at: 0.78, steps: [[0, chapter(8, '橋が かかる')], [3, say('king', 'トナリ王よ、橋を かけぬか')], [7, say('rival', 'ふ、ふん。べつに いいけど？')], [9, () => { buildBridge(); for (const r of rivalStuff) r.rotation.z = 0; rivalShow(5); }],
    [15, say('a', 'わーい、おとなりに 行ける！')], [19, () => log('🤝 トナリアと 行き来が はじまった')]] },
  { at: 0.90, steps: [[0, chapter(9, 'ふたつの 国の おまつり')], [3, say('king', 'こよいは まつりじゃ〜！')], [5, () => { festival(40); fireworks(10); }], [8, say('rival', 'おどるぞ〜！ トナリアの おどりを 見よ')],
    [12, say('a', 'かんぱーい！')], [16, say('b', '神さまも いっしょに どうぞ〜')]] },
];
function prog() { return state.len > 0 ? state.elapsed / state.len : state.elapsed / 1500; }
function storyTick(dt) {
  const s = story;
  if (s.after) { s.afterT += dt * Math.max(1, state.pace); while (s.after && s.after.length && s.afterT >= s.after[0][0]) s.after.shift()[1](); if (s.after && !s.after.length) s.after = null; }
  if (s.want.drought && count('windmill') && !s.beat) { s.want.drought = false; startDrought(); }
  if (s.want.boast && count('tower') && !s.beat && !s.after) { s.want.boast = false; follow([[2, say('king', 'わっはっは！ うちの ほうが 1 センチ 高い！')], [6, say('rival', 'は、はかりなおせ〜！')]]); }
  if (s.beat) {
    s.t += dt * Math.max(1, state.pace);
    while (s.i < s.beat.steps.length && s.t >= s.beat.steps[s.i][0]) s.beat.steps[s.i++][1]();
    if (s.i >= s.beat.steps.length) { s.beat = null; state.storyIdx++; saveGame(); }
    return;
  }
  if (state.storyIdx < STORY.length) { // a day resumed mid-story spreads the remaining beats over the whole day
    const at = (STORY[state.storyIdx].at - s.base) / (1 - s.base) * 0.92;
    if (prog() >= at) { s.beat = STORY[state.storyIdx]; s.t = 0; s.i = 0; s.cast = {}; }
    return;
  }
  // (everyday troubles and luck after the story come from the dice in fate.js)
  if (!s.fest && state.len > 0 && prog() > 0.9) { s.fest = true; say('king', 'きょうも よい 一日じゃった。まつりじゃ〜！')(); festival(30); fireworks(8); }
}

// ───────────────────────── world setup / save
function treeSpot() {
  for (let i = 0; i < 60; i++) {
    const side = Math.random() < 0.5, x = side ? pick([-1, 1]) * rand(HX - 2.7, HX - 0.8) : rand(-HX + 1, HX - 1), z = side ? rand(-HZ + 1, HZ - 1) : pick([rand(-HZ + 0.7, -HZ + 1.4), rand(HZ - 2.4, HZ - 0.8)]);
    if (spotFree(x, z, 1.0) && trees.every((t) => Math.hypot(t.pos.x - x, t.pos.z - z) > 1.7) && Math.hypot(x, z + HZ) > 3.5 && Math.hypot(x - 14, z - 10.5) > 3.4) return new V3(x, 0, z);
  }
  return new V3(pick([-1, 1]) * (HX - 1), 0, rand(-HZ + 2, HZ - 2));
}
function clearWorld() {
  for (const e of [...buildings, ...villagers, ...animals, ...intruders]) e.remove();
  for (const t of trees) kingdom.remove(t.g);
  for (const r of [...rivalStuff, ...rivalMore]) rivalG.remove(r);
  for (const m of monuments) kingdom.remove(m.g);
  for (const f of flyers) { kingdom.remove(f.s); f.s.material.dispose(); }
  if (king) king.remove();
  if (rivalKing) rivalKing.remove();
  if (cloud) cloud.remove();
  buildings.length = villagers.length = animals.length = trees.length = intruders.length = rivalStuff.length = rivalMore.length = monuments.length = sites.length = flyers.length = 0; king = rivalKing = cloud = null;
  planNeed = {}; for (const k in noRoom) delete noRoom[k];
  prayers.clear(); rivalG.visible = false; rivalG.position.y = -9; rivalG.userData.rise = 0; bridge.children.forEach((p) => { p.visible = false; });
  wheat.visible = false; wheat.material.color.set(0xe2c15a); campfire.visible = true;
  Object.assign(story, { beat: null, t: 0, i: 0, base: 0, cast: {}, want: {}, after: null, afterT: 0, onIntruder: null, fest: false });
}
let rocksMade = false;
function buildWorld(save) {
  clearWorld();
  Object.assign(state, { wood: 14, food: 12, gold: 6, happy: 70, faith: 0, day: 1, chapter: 0, chapterTitle: '', storyIdx: 0, orderIdx: 0, rival: 0, bridge: false, friends: false, drought: 0, festival: 0, stats: freshStats(),
    pop: 3, land: 0, era: 0, reclaim: null, wantType: null, sickT: 0, rainT: 0, rumble: 0, houseLv: 0, seen: {}, today: {}, chron: [], monuments: [] });
  if (save) {
    for (const k of ['wood', 'food', 'gold', 'happy', 'faith', 'day', 'chapter', 'chapterTitle', 'storyIdx', 'orderIdx', 'friends']) if (save[k] !== undefined) state[k] = save[k];
    Object.assign(state.stats, save.stats);
    state.pop = clamp(save.pop | 0, 3, 999); state.land = clamp(save.land | 0, 0, LAND_MAX); state.houseLv = clamp(save.houseLv | 0, 0, 4); state.reclaim = typeof save.reclaim === 'number' ? save.reclaim : null;
    if (save.seen && typeof save.seen === 'object') state.seen = { ...save.seen };
    if (Array.isArray(save.chron)) state.chron = save.chron.filter((c) => Array.isArray(c)).slice(-40);
    if (Array.isArray(save.monuments)) state.monuments = save.monuments.filter((m) => Array.isArray(m)).slice(0, 8);
  }
  HX = HX0 * landF(state.land); HZ = HZ0 * landF(state.land);
  if (save) for (const b of save.buildings) { if (!BUILD[b.type]) continue; const x = new Building(b.type, b.x, b.z, b.p >= 1); if (b.p < 1) { x.progress = b.p; x.show(); sites.push(x); } }
  if (count('windmill')) wheat.visible = true;
  campfire.visible = count('cottage') < 2;
  for (const [x, z, kind] of state.monuments) makeMonument(x, z, kind);
  for (let i = 0; i < 20 + 3 * state.land; i++) addTree();
  if (!rocksMade) { rocksMade = true; for (const [x, z, w] of [[-16.5, 12.5, 1.5], [16.6, -12, 1.2], [2.5, 12.6, 0.9]]) { const g = makeStatic('rock_a', w, 9); g.position.set(x, 0, z); kingdom.add(g); rocks.push({ x, z }); } }
  state.era = eraOf(state.pop);
  const n = Math.min(state.pop, VIS_MAX);
  for (let i = 0; i < n; i++) addVillager();
  king = new King(false); king.pos.set(0.8, 0, 2.5);
  new Animal('sheep', '🐑 メェ〜').pos.set(-10, 0, 3); new Animal('sheep', '🐑 メェ〜').pos.set(12, 0, 2);
  cloud = new Cloud();
  if (state.storyIdx >= 3) { revealRival(true); rivalShow(state.storyIdx >= 8 ? 5 : state.storyIdx >= 5 ? 4 : 3, true); }
  if (state.storyIdx >= 8) buildBridge(true);
  if (save && state.rival) for (let i = 0; i < (save.rivalExtra | 0); i++) rivalGrow(true);
  story.base = state.storyIdx < STORY.length ? STORY[state.storyIdx].at : 0;
  applyLandVisual(landF(state.land));
}
function saveGame() {
  if (!state.started) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ wood: state.wood, food: state.food, gold: state.gold, happy: state.happy, faith: state.faith, day: state.day + (state.finished ? 1 : 0), chapter: state.chapter, chapterTitle: state.chapterTitle,
      storyIdx: state.storyIdx, orderIdx: state.orderIdx, friends: state.friends, stats: state.stats, pop: state.pop,
      land: state.land, houseLv: state.houseLv, reclaim: state.reclaim, seen: state.seen, chron: state.chron, monuments: state.monuments, rivalExtra: rivalMore.length,
      buildings: buildings.map((b) => ({ type: b.type, x: b.pos.x, z: b.pos.z, p: b.done ? 1 : +b.progress.toFixed(2) })) }));
  } catch { /* private mode: play without saving */ }
}
function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && Array.isArray(s.buildings) ? s : null; } catch { return null; } }

// ───────────────────────── simulation
let hungerT = 28, flavorT = 30, saveT = 10, tradeT = 30, rainAcc = 0;

// ───────────────────────── できごと: what the events in fate.js look like and do
// Things that fly or walk across the scene as one big emoji.
function fly(emoji, from, to, dur, h = 3, o = {}) {
  const sp = makeSprite(h); setSprite(sp, emoji, 'n', h); sp.position.copy(from); sp.renderOrder = 6; kingdom.add(sp);
  const f = { s: sp, t: 0, dur, from: from.clone(), to: to.clone(), ...o }; flyers.push(f);
  return f;
}
function updateFlyers(dt) {
  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i]; f.t += dt; const k = Math.min(1, f.t / f.dur);
    f.s.position.lerpVectors(f.from, f.to, k);
    if (f.arc) f.s.position.y += Math.sin(k * Math.PI) * f.arc;
    if (f.wob) f.s.position.y += Math.sin(f.t * 5) * f.wob;
    if (f.tick) f.tick(f, k);
    if (f.mid && !f.midDone && k >= 0.5) { f.midDone = true; f.mid(f); }
    if (k >= 1) { kingdom.remove(f.s); f.s.material.dispose(); flyers.splice(i, 1); if (f.end) f.end(f); }
  }
}
const skyY = (y) => y * landNow, skyH = (h) => h * landNow / uiK; // the sky is as big as the land
const awake = () => villagers.filter((v) => v.st !== 'held' && v.st !== 'hang');
const kingSay = (text) => { if (king && king.st !== 'held') king.flash('👑 ' + text, 3.5, 'k'); };
function someoneSay(text, style = 'w') { const l = awake(); if (l.length) pick(l).flash(text, 2.5, style); }
function everyoneSay(lines, p = 0.5, style = 'w') { for (const v of awake()) if (Math.random() < p) v.flash(pick(lines), 2.5, style); }
function makeMonument(x, z, kind) {
  const g = new THREE.Group(), stone = flat(kind === 'crater' ? 0x5b5148 : 0xa9a394);
  if (kind === 'crater') {
    const c = new THREE.Mesh(new THREE.CircleGeometry(1.5, 12), flat(0x6b5a48)); c.rotation.x = -Math.PI / 2; c.position.y = 0.05; c.receiveShadow = true;
    const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), stone); r.position.y = 0.35; r.castShadow = true; g.add(c, r);
  } else {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 2.6, 4), stone); o.position.y = 1.3; o.castShadow = true; g.add(o);
    for (const [dx, dz, w] of [[0.9, 0.3, 0.5], [-0.8, 0.5, 0.4], [0.2, -0.9, 0.45]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, w * 0.8, w), stone); b.position.set(dx, w * 0.4, dz); b.rotation.y = dx * 3; b.castShadow = true; g.add(b); }
  }
  g.position.set(x, 0, z); kingdom.add(g); monuments.push({ g, pos: g.position, r: 1.4 });
}
function addMonument(kind = 'ruins', at) {
  if (state.monuments.length >= 8) return false;
  const lot = at || findLot({ r: 1.0 }, 'monument'); if (!lot) return false;
  state.monuments.push([+lot[0].toFixed(1), +lot[1].toFixed(1), kind]); makeMonument(lot[0], lot[1], kind);
  puff(kind === 'crater' ? '💥' : '🗿', new V3(lot[0], 0, lot[1]), 2 * uiK, 2.5, 2);
  return true;
}
const events = {
  whirlwind() {
    const z0 = rand(-HZ * 0.6, HZ * 0.6);
    fly('🌪️', new V3(-HX - 3, 0.5, z0), new V3(HX + 3, 0.5, rand(-HZ * 0.6, HZ * 0.6)), 7, skyH(4.5), { wob: 0.3,
      tick: (f) => { for (const v of villagers) if (v.st !== 'held' && v.st !== 'hang' && v.st !== 'panic' && Math.hypot(v.pos.x - f.s.position.x, v.pos.z - f.s.position.z) < 3.2) v.panic(1.8, '🌪️ とばされる〜！'); },
      mid: () => { const l = buildings.filter((b) => b.done && !b.damaged && !b.fire); if (l.length && Math.random() < 0.6) pick(l).damage(); } });
    gain({ wood: -Math.min(state.wood, 3) }); log('🌪️ つむじ風が 国を 通りぬけた 🪵-3'); sfx.bad();
  },
  shootingStar() { const x = rand(-HX, HX); fly('🌠', new V3(x, skyY(13), -HZ), new V3(x + rand(-8, 8), skyY(6), HZ * 0.3), 1.5, skyH(2.6)); someoneSay('🌠 あっ、流れ星！'); },
  rain() {
    state.rainT = 12; fly('🌧️', new V3(-HX, skyY(8), 0), new V3(HX, skyY(8), 0), 12, skyH(6));
    if (state.drought > 0) endDrought(false);
    for (const b of buildings) if (b.fire) { b.extinguish(null); log('🌦️ 通り雨で 火が きえた'); }
    if (count('windmill')) gain({ food: 2 });
    log('🌦️ 通り雨。畑が よろこんで いる'); everyoneSay(['☔ ぬれた〜', '🌧️ めぐみの 雨じゃ', '☔ せんたくもの！'], 0.4);
  },
  merchant() {
    const x = rand(-6, 6), k = Math.max(1, Math.round(rep()));
    fly('⛵', new V3(-HX - 5, 0.2, HZ + 2.6), new V3(x, 0.2, HZ + 2.2), 5, skyH(3.2), { wob: 0.08, end: () => {
      const at = new V3(x, 0, HZ - 0.6);
      if (state.food >= 12 * k) { gain({ food: -6 * k, gold: 5 * k }); puff(`💰 +${5 * k}`, at, 1.6, 2, 2, 'g'); log(`⛵ 旅の 商人に パンを 売った 🍞-${6 * k} 💰+${5 * k}`); }
      else if (state.gold >= 4 * k) { gain({ gold: -4 * k, wood: 8 * k }); puff(`🪵 +${8 * k}`, at, 1.6, 2, 2, 'g'); log(`⛵ 旅の 商人から 木を 買った 💰-${4 * k} 🪵+${8 * k}`); }
      else { gain({ happy: 3 }); log('⛵ 旅の 商人が めずらしい 話を して いった'); }
      someoneSay('⛵ いらっしゃい！');
      fly('⛵', new V3(x, 0.2, HZ + 2.2), new V3(HX + 5, 0.2, HZ + 2.6), 6, skyH(3.2), { wob: 0.08 });
    } });
  },
  boast() {
    if (story.after || !rivalKing) return false;
    say('rival', pick(['きょうの パンは うちの かち じゃ', 'おぬしの 国、また 大きく なったのう', 'こんど しょうぎ でも どうじゃ', 'わが国の ヒツジは 世界一 じゃ']))();
    follow([[3.5, say('king', pick(['まけぬぞ！', 'おぬしもな。わっはっは', 'のぞむ ところじゃ']))]]);
  },
  birds() { const z = rand(-HZ, HZ * 0.5); for (let i = 0; i < 5; i++) fly('🕊️', new V3(-HX - 4 - i * 1.6, skyY(7) + (i % 2) * 0.8, z + (i % 3 - 1) * 1.5), new V3(HX + 6 - i * 1.6, skyY(8), z + rand(-3, 3)), 8, skyH(1.6), { wob: 0.25 }); },
  ghost() {
    const b = buildings.length ? pick(buildings) : null, at = b ? b.pos : new V3(0, 0, 1.5);
    fly('👻', new V3(at.x, 1.5, at.z), new V3(at.x + rand(-6, 6), 4, at.z + rand(-4, 4)), 6, skyH(3), { wob: 0.5 });
    for (const v of awake()) if (Math.random() < 0.6) v.panic(2.2, '👻 で、でた〜！');
    gain({ happy: -2, faith: 1 }); log('👻 夜の 国に おばけが 出た！');
  },
  sky(emoji, dur) { const at = new V3(0, skyY(7), -HZ * 0.55); fly(emoji, at, at, dur, skyH(10)); },
  rivalSay(text) { if (rivalKing && !story.beat) say('rival', text)(); },
  addSheep() { const a = new Animal('sheep', '🐑 メェ'); a.g.scale.setScalar(0.65); const base = animals[0]; if (base) a.pos.set(clamp(base.pos.x + 1, -HX + 1, HX - 1), 0, base.pos.z); else a.pos.copy(freeSpot(0.8)); puff('🐑', a.pos, 1.6 * uiK, 2.5, 1.8); },
  dance(n) { for (const v of awake().slice(0, n)) v.begin('dance'); },
  balloon() {
    const z = rand(-HZ * 0.5, HZ * 0.5), x = rand(-HX * 0.5, HX * 0.5);
    fly('🎈', new V3(-HX - 4, skyY(8), z), new V3(HX + 4, skyY(9), z), 10, skyH(3.4), { wob: 0.2, mid: () => {
      fly('🎁', new V3(x, skyY(8), z), new V3(x, 0.4, z), 1.6, skyH(1.8), { end: () => {
        const g = pick([{ gold: 5 }, { food: 5 }, { wood: 6 }]), r = Object.keys(g)[0], ic = { gold: '💰', food: '🍞', wood: '🪵' }[r];
        gain(g); puff(`${ic} +${g[r]}`, new V3(x, 0, z), 1.6, 2, 2, 'g'); log(`🎈 気球から おとしものが ふって きた ${ic}+${g[r]}`); sfx.coin();
      } });
    } });
  },
  wizard() {
    fly('🧙', new V3(-HX - 2, 0.3, 4), new V3(0, 0.3, 4), 5, skyH(3), { wob: 0.1, end: () => {
      let n = 0; for (const b of buildings) if (b.damaged && !b.fire) { b.fixed(null); n++; }
      if (state.drought > 0) { endDrought(false); n++; }
      if (n) log('🧙 まほうつかいが つえを ふると、こわれた ものが なおった');
      else { const f = Math.min(20, Math.max(4, state.food)); gain({ food: f }); log(`🧙 まほうつかいが パンを ふやして くれた 🍞+${f}`); }
      gain({ faith: 5, happy: 5 }); fireworks(3); someoneSay('🧙 すごい、まほうだ！', 'g');
      fly('🧙', new V3(0, 0.3, 4), new V3(HX + 2, skyY(6), 4), 5, skyH(3));
    } });
  },
  dragon() {
    fly('🐉', new V3(-HX - 8, skyY(9), -HZ), new V3(HX + 8, skyY(8), HZ * 0.4), 9, skyH(8), { arc: -2, wob: 0.4, mid: () => {
      if (Math.random() < 0.5 && startFire()) log('🐉 りゅうの ひと吹きで 火が ついた！');
      else { const n = 15 * Math.max(1, Math.round(rep())); gain({ gold: n }); log(`🐉 りゅうが たからを おとして いった 💰+${n}`); }
    } });
    for (const v of awake()) v.panic(3, pick(['🐉 りゅうだ〜！', '😱 たべられる〜！', '🐉 でっかい…！']));
    gain({ faith: 3 }); log('🐉 りゅうが 空を よこぎった！'); sfx.quake(); events.rivalSay('ひ、ひぃ〜！ りゅうじゃ〜！');
  },
  meteor() {
    const lot = findLot({ r: 1.2 }, 'monument') || [rand(-HX + 3, HX - 3), rand(-HZ + 3, HZ - 3)];
    fly('☄️', new V3(lot[0] + 14, skyY(14), lot[1] - 8), new V3(lot[0], 0.5, lot[1]), 1.8, skyH(4), { end: () => {
      state.rumble = 2; sfx.quake(); addMonument('crater', lot);
      const n = 20 * Math.max(1, Math.round(rep())); gain({ gold: n, faith: 4 }); log(`☄️ いんせきが おちた！ ほしの かけらを ひろった 💰+${n}`);
      for (const v of awake()) v.panic(2.5, '☄️ そらが おちて きた〜！');
    } });
  },
  unicorn() {
    const z = rand(-HZ * 0.4, HZ * 0.6);
    fly('🦄', new V3(-HX - 2, 0.4, z), new V3(HX + 2, 0.4, z + rand(-3, 3)), 14, skyH(3.4), { wob: 0.25 });
    gain({ happy: 15, faith: 10 }); log('🦄 ユニコーンが 国を 歩いて いる…！ ごきげん +15 信仰 +10'); everyoneSay(['🦄 わぁ…！', '🦄 ほんとに いたんだ', '✨ きれい…'], 0.7, 'g');
  },
  ufo() {
    const a = animals.find((x) => x.st !== 'held'), at = a ? a.pos.clone() : new V3(0, 0, 1.5);
    fly('🛸', new V3(-HX - 6, skyY(10), at.z), new V3(at.x, skyY(5), at.z), 4, skyH(5), { end: () => {
      if (a && animals.includes(a) && a.st !== 'held') { a.remove(); animals.splice(animals.indexOf(a), 1); fly('🐑', new V3(at.x, 0.5, at.z), new V3(at.x, skyY(5), at.z), 2, skyH(1.6)); log('🛸 UFO が ヒツジを つれて いった…！ かわりに なぞの 金ぞくが のこされた 💰+10'); }
      else log('🛸 UFO が 国を ながめて いった。なぞの 金ぞくが のこされた 💰+10');
      gain({ gold: 10, faith: 2 }); everyoneSay(['🛸 な、なんだ あれ！', '👽 ヒツジ〜！', '🛸 ゆめ かな…'], 0.7, 'a');
      setTimeout(() => fly('🛸', new V3(at.x, skyY(5), at.z), new V3(HX + 8, skyY(14), at.z - 6), 3, skyH(5)), 2200);
    } });
  },
  miracle() {
    events.sky('🌟', 20); fireworks(14); festival(36);
    gain({ wood: 80, food: 80, gold: 80, faith: 80, happy: 100 }); if (canGrow()) growLand(1, 'rise');
    log('🌟 80億分の 1 の きせきが おきた！！ すべてが みちて いる'); kingSay('こ、これは… 80億分の 1 の きせきじゃ〜！！');
  },
};
const fate = createFate({
  state, rand, pick, log, gain, puff, spawnIntruder, startHang, quake, count, startDrought, startFire, room, addPeople, removePeople, kingSay, someoneSay,
  festival, canGrow, growLand, bigWave, addMonument: () => addMonument('ruins'), ourScore, rivalScore, rivalGrow: () => rivalGrow(false), chron,
  shore: () => new V3(rand(-6, 6), 0, HZ - 0.8), wheatPos: () => wheat.position, animalCount: () => animals.length,
  banner: (text) => { showBanner(text, 6); sfx.fanfare(); }, dirty: () => { boardDirty = true; },
  night: () => dayT() > 0.84, calm: () => prayers.size === 0 && !intruders.length && state.quakeT <= 0,
  ...events,
});
function flavor() {
  const v = villagers.length ? pick(villagers) : null, s = state, l = [];
  if (v) l.push(`📣 ${v.name}の うわさ：じつは パンより 米が すき`, `📣 ${v.name}、くつしたを 片方 なくす`, `📣 ${v.name}、ヒツジに なまえを つける`);
  if (!count('cottage')) l.push('⛺ 王さま、こんやも 野宿の もよう');
  if (s.food > 30) l.push('🍞 パンが あまりすぎて まくらに される');
  if (s.food < 4) l.push('🍞 パン不足。王さまの おやつも カット');
  if (s.wood > 35) l.push('🪵 木が あまって つみ木大会 ひらかれる');
  if (s.happy > 85) l.push('😊 みんな ごきげん。なぜか おどりだす');
  if (s.faith > 30) l.push('✨ 「神さまは ほんとに いる」と ひょうばん');
  if (s.faith > 70) l.push('✨ 神さまの 木ぼり人形が 大人気');
  if (villagers.filter((x) => x.task === 'slack').length >= 2) l.push('😴 さぼりが はやっている もよう');
  if (count('tavern')) l.push('🍺 さかば、こんやも まんいん');
  if (s.rival && !s.friends) l.push('👀 トナリ王、こっちを チラチラ 見ている');
  if (s.bridge) l.push('🤝 橋の 上で 両国の 子どもが あそぶ');
  if (l.length) log(pick(l));
}
function simulate(dt) {
  state.time += dt; state.elapsed += dt; state.quakeCool -= dt;
  if (state.quakeT > 0) { state.quakeT -= dt; const k = Math.max(0, state.quakeT / 3.2) * 0.006; shakeG.position.set(rand(-k, k), rand(-k, k) * 0.6, rand(-k, k)); if (state.quakeT <= 0) { shakeG.position.set(0, 0, 0); audio.setMood(state.festival > 0 ? 'festival' : 'calm'); } }
  if (state.rumble > 0) { state.rumble -= dt; if (state.quakeT <= 0) { const k = Math.max(0, state.rumble) * 0.0025; shakeG.position.set(rand(-k, k), rand(-k, k) * 0.6, rand(-k, k)); } }
  if (state.festival > 0) { state.festival -= dt; if (state.festival <= 0) { audio.setMood('calm'); gain({ happy: 8 }); } }
  if (state.sickT > 0) { state.sickT -= dt * state.pace; if (state.sickT <= 0) log('😌 かぜが おさまった'); }
  if (state.rainT > 0) { state.rainT -= dt; rainAcc -= dt; if (rainAcc <= 0) { rainAcc = 0.08; puff('💧', new V3(rand(-HX, HX), rand(3, 6), rand(-HZ, HZ)), 0.8 * uiK, -7, 0.55); } }
  updateFlyers(dt);
  if (state.drought > 0) { state.drought -= dt; if (state.drought <= 0) endDrought(false); }
  for (const b of buildings) b.update(dt);
  for (const v of villagers) v.update(dt);
  for (const a of animals) a.update(dt);
  for (const it of [...intruders]) it.update(dt);
  if (king) king.update(dt);
  if (rivalKing) rivalKing.update(dt);
  if (cloud) cloud.update(dt);
  for (const t of trees) if (t.wob > 0) { t.wob -= dt; t.g.rotation.z = Math.sin(t.wob * 30) * 0.12 * Math.max(0, t.wob); }
  if (rivalG.userData.rise > 0) { rivalG.userData.rise = Math.max(0, rivalG.userData.rise - dt / 3); rivalG.position.y = -9 * rivalG.userData.rise * rivalG.userData.rise; }
  for (const l of [rivalStuff, rivalMore]) for (const r of l) if (r.userData.pop > 0) { r.userData.pop -= dt; const k = 1 + Math.sin(clamp(r.userData.pop, 0, 1) * 14) * 0.12; r.scale.set(1 / k, k, 1 / k); if (r.userData.pop <= 0) r.scale.setScalar(1); }
  campfire.userData.flame.scale.y = 1 + Math.sin(state.time * 11) * 0.2;
  plan(dt); storyTick(dt);
  const p = state.pace, free = !story.beat;
  // できごと: the dice. Each event has its own odds per roll, so every day goes differently (see fate.js).
  if (free && !state.finished) fate.tick(dt * p);
  if (state.bridge) { tradeT -= dt * p; if (tradeT <= 0) { tradeT = 40; gain({ gold: 2 }); if (Math.random() < 0.4) log('🤝 トナリアと 商い 💰+2'); } }
  hungerT -= dt * p;
  if (hungerT <= 0) {
    hungerT = 28; const need = Math.ceil(state.pop / 2);
    if (state.food >= need) gain({ food: -need, happy: state.happy > 80 ? -2 : 1 });
    else { gain({ food: -state.food, happy: -4 }); const v = pick(villagers); if (v && v.st !== 'held') v.flash('😫 はらぺこ…', 2.5, 'a'); log('😫 パンが ない！ みんな はらぺこ'); }
  }
  flavorT -= dt; if (flavorT <= 0) { flavorT = rand(24, 38); if (free) flavor(); }
  saveT -= dt; if (saveT <= 0) { saveT = 10; saveGame(); boardDirty = true; }
  if (state.len > 0 && !state.finished && state.elapsed >= state.len && free) finishDay();
}

// ───────────────────────── day → night, board, HUD, end of day
const SKY = [[0, 0xc9e6ff], [0.07, 0x9fd4ff], [0.62, 0x8ecbff], [0.84, 0xffa873], [0.93, 0x8a6bb0], [1, 0x2a3470]].map(([t, c]) => [t, new THREE.Color(c)]);
function dayT() {
  if (!state.started) return 0.3;
  const p = prog();
  return state.len > 0 || p < 1 ? clamp(p, 0, 1) : 0.1 + (p % 1) * 0.75;
}
function updateSky() {
  const t = dayT(); let i = 0; while (i < SKY.length - 2 && t > SKY[i + 1][0]) i++;
  const [t0, c0] = SKY[i], [t1, c1] = SKY[i + 1];
  skyColor.copy(c0).lerp(c1, clamp((t - t0) / (t1 - t0), 0, 1));
  const night = clamp((t - 0.8) / 0.2, 0, 1);
  hemi.intensity = 1.6 - night * 0.8; sun.intensity = 2.1 - night * 1.6;
  sun.position.set((0.2 + Math.cos(t * Math.PI) * 0.9) * 0.9, 0.55 + Math.sin(t * Math.PI) * 0.75, 0.7).multiplyScalar(sunK);
  for (const g of glows) g.material.opacity = Math.max(g.userData.always || 0, night * 0.85);
  audio.setDay(t);
}
function title() {
  const sc = ourScore() + state.stats.miracles * 4;
  return sc < 60 ? 'ちいさな 村' : sc < 120 ? 'にぎやかな 町' : sc < 190 ? 'りっぱな 王国' : 'でんせつの 王国';
}
function fmtTime() {
  if (state.len <= 0) return '⏳ のんびり';
  const r = Math.max(0, state.len - state.elapsed);
  return state.finished ? '🌙 一日の おわり' : `⏳ ${Math.floor(r / 60)}:${String(Math.floor(r % 60)).padStart(2, '0')}`;
}
function drawBoard() {
  boardDirty = false;
  const c = boardCanvas.getContext('2d'), W = 1100, H = 380, s = state;
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#fff8e7'; c.strokeStyle = '#3a2a1a'; c.lineWidth = 8;
  c.beginPath(); c.roundRect(6, 6, W - 12, H - 12, 34); c.fill(); c.stroke();
  c.fillStyle = '#3a2a1a'; c.textBaseline = 'middle'; c.textAlign = 'left';
  const res = `🪵 ${s.wood}  🍞 ${s.food}  💰 ${s.gold}  ${s.happy >= 70 ? '😊' : s.happy >= 40 ? '😐' : '😠'} ${s.happy}%  👥 ${s.pop}  ✨ ${s.faith}`;
  const era = ERAS[s.era][1];
  const chap = `${era}｜` + (s.epilogue ? `第 ${s.day} 日　いつもの 一日` : s.chapterTitle || '…');
  const lastEv = fate.last ? `🎲 ${fate.last.text}（${fate.last.odds}）` : '';
  const score = s.rival ? `🏰 わが国 ${ourScore()} ： ${rivalScore()} トナリア` : '';
  const pr = prayers.size ? `🙏 いのり：${[...prayers.values()][0].text}` : '';
  if (s.finished && s.showSummary) {
    c.textAlign = 'center';
    c.font = '700 60px ' + FONT; c.fillText(`🌙 きょうの 称号：${title()}`, W / 2, 74, W - 80);
    c.font = '700 42px ' + FONT; c.fillText(res, W / 2, 156, W - 80);
    c.fillText(`✨ きせき ${s.stats.miracles} 回   🏠 建物 ${buildings.filter((b) => b.done).length}   ${score}`, W / 2, 230, W - 80);
    c.fillText(s.storyIdx >= STORY.length ? '🤝 ふたつの 国は なかよし。また あした' : '📖 物語は あしたへ つづく…', W / 2, 304, W - 80);
  } else {
    c.font = '700 42px ' + FONT; c.fillText(res, 40, 62, 830);
    c.textAlign = 'right'; c.font = '700 34px ' + FONT; c.fillText(fmtTime(), W - 40, 62); c.textAlign = 'left';
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.roundRect(28, 104, W - 56, 76, 20); c.fill();
    c.fillStyle = '#3a2a1a'; c.font = '700 42px ' + FONT; c.fillText(chap, 46, 143, score ? 560 : W - 92);
    if (score) { c.textAlign = 'right'; c.font = '700 32px ' + FONT; c.fillText(score, W - 46, 143, 440); c.textAlign = 'left'; }
    if (pr) { c.fillStyle = '#fff0a8'; c.strokeStyle = '#c98a00'; c.lineWidth = 4; c.beginPath(); c.roundRect(28, 196, W - 56, 72, 20); c.fill(); c.stroke(); c.fillStyle = '#3a2a1a'; c.font = '700 40px ' + FONT; c.fillText(pr, 46, 233, W - 92); }
    else { c.font = '700 40px ' + FONT; c.fillText(s.log[0] || '', 44, 233, W - 88); }
    c.fillStyle = '#8a7458'; c.font = '700 32px ' + FONT; c.fillText((fate.lastT > 0 && lastEv) || (pr ? s.log.find((x) => !x.startsWith('🙏')) : s.log[1]) || '', 44, 316, W - 88);
  }
  boardTex.needsUpdate = true;
  $('hudRes').textContent = res; $('hudTime').textContent = fmtTime();
  $('hudChap').textContent = chap + (score ? `　${score}` : '');
  $('hudEra').textContent = `👥 ${s.pop} / ${capacity()} 人　🏠 ${buildings.filter((b) => b.done).length}　🗺️ 広さ ${landPct()}%` + (s.reclaim != null ? `　⛏️ かいたく ${Math.round(s.reclaim * 100)}%` : '');
  $('hudFate').textContent = lastEv ? `${fate.lastT > 0 ? '' : 'さっき：'}${lastEv}` : ''; $('hudFate').style.display = lastEv ? '' : 'none'; $('hudFate').classList.toggle('hot', fate.lastT > 0);
  $('hudLog').textContent = s.log.find((x) => !x.startsWith('🙏')) || ''; $('hudPray').textContent = pr; $('hudPray').style.display = pr ? '' : 'none';
}
function finishDay() {
  state.finished = true; state.showSummary = true; boardDirty = true; saveGame();
  sfx.fanfare(); log(`🌙 一日の おわり。称号は「${title()}」`); fireworks(8);
  for (const v of villagers) if (v.st !== 'held' && v.st !== 'hang') v.flash(pick(['🎆 たまや〜！', '😊 いい 一日だった', '🥱 ねむい…', '🙏 神さま また あした']), 4);
  setTimeout(() => { state.showSummary = false; boardDirty = true; }, 30000);
  const st = state.stats;
  if (!renderer.xr.isPresenting) {
    $('endTitle').textContent = `🌙 ${title()}`;
    $('endLead').textContent = state.storyIdx >= STORY.length ? 'ふたつの 国は なかよく なりました。王国は あしたも つづきます。' : `物語は「${state.chapterTitle || 'はじまった ばかり'}」まで。つづきは「あしたへ」で。`;
    const evs = fate.list().filter((e) => state.today[e.id]), rare = evs.length ? evs[evs.length - 1] : null, evN = evs.reduce((a, e) => a + state.today[e.id], 0);
    $('endTable').innerHTML = [['👥 住民 / 🏠 建物', `${state.pop} 人（${ERAS[state.era][1]}） / ${buildings.filter((b) => b.done).length}`], ['🗺️ 国の 広さ', `${landPct()}%`],
      ['🎲 きょうの できごと', rare ? `${evN} 回（いちばん めずらしい：${rare.icon} ${rare.odds}）` : 'なし'], ['🪵 木 / 🍞 パン / 💰 ゴールド', `${state.wood} / ${state.food} / ${state.gold}`], ['😊 ごきげん / ✨ 信仰', `${state.happy}% / ${state.faith}`],
      ['✨ おこした きせき', st.miracles], ['👆 追い払った どろぼう', st.fox], ['🆘 たすけた 村人', st.rescued], ['🫨 ゆれ / 🔥 かじ', `${st.quakes} / ${st.fires}`], ['🏰 わが国 ： トナリア', state.rival ? `${ourScore()} ： ${rivalScore()}` : '—']]
      .map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
    $('end').style.display = 'flex';
  }
}

// ───────────────────────── pointers: mouse/touch ray, VR pinch points
const raycaster = new THREE.Raycaster(), invK = new THREE.Matrix4();
function makePointer(mode, idx) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 6, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }));
  ring.rotation.x = Math.PI / 2; ring.visible = false; ring.renderOrder = 4; kingdom.add(ring);
  return { mode, idx, active: false, down: false, was: false, held: null, hover: null, ndc: new THREE.Vector2(), lo: new V3(), ld: new V3(), lpos: new V3(), wpos: new V3(), last: new V3(), ring, orbit: false };
}
const mouse = makePointer('ray', -1), hands = [makePointer('point', 0), makePointer('point', 1)];
function pickEnt(p) {
  let best = null, score = 1e9;
  for (const e of ents) {
    if (!e.canGrab()) continue;
    const cx = e.pos.x, cy = e.pos.y + e.grabY, cz = e.pos.z;
    if (p.mode === 'point') {
      const d = Math.hypot(p.lpos.x - cx, p.lpos.y - cy, p.lpos.z - cz);
      if (d < e.grabR + 1.1 && d - e.grabR < score) { score = d - e.grabR; best = e; }
    } else {
      const ox = cx - p.lo.x, oy = cy - p.lo.y, oz = cz - p.lo.z, t = ox * p.ld.x + oy * p.ld.y + oz * p.ld.z;
      if (t < 0) continue;
      const d2 = ox * ox + oy * oy + oz * oz - t * t, R = e.grabR + 0.3;
      if (d2 < R * R && t - e.grabR * 0.5 < score) { score = t - e.grabR * 0.5; best = e; }
    }
  }
  return best;
}
function dragPos(p) {
  if (p.mode === 'point') return p.last.copy(p.lpos);
  if (p.ld.y < -1e-3) { const t = (0.6 - p.lo.y) / p.ld.y; p.last.copy(p.lo).addScaledVector(p.ld, t); }
  return p.last;
}
function buzz(p, v = 0.5, ms = 30) {
  if (p.idx < 0) return;
  try { const gp = xr.src[p.idx] && xr.src[p.idx].gamepad; if (gp && gp.hapticActuators && gp.hapticActuators[0]) gp.hapticActuators[0].pulse(v, ms); } catch { /* no haptics */ }
}
function pointerFrame(p) {
  if (!p.active) { if (p.held) { p.held.onDrop?.(p, p.last); p.held = null; } p.ring.visible = false; p.was = false; return; }
  if (p.mode === 'ray') { raycaster.setFromCamera(p.ndc, camera); p.lo.copy(raycaster.ray.origin).applyMatrix4(invK); p.ld.copy(raycaster.ray.direction).transformDirection(invK); }
  else p.lpos.copy(p.wpos).applyMatrix4(invK);
  const justDown = p.down && !p.was; p.was = p.down;
  if (!p.held) {
    const h = state.started ? pickEnt(p) : null;
    if (h !== p.hover && h) buzz(p, 0.2, 15);
    p.hover = h; if (h && h.peek !== undefined) h.peek = 0.4;
    if (justDown) {
      if (h) { dragPos(p); buzz(p, 0.7, 40); if (h.onGrab(p) !== false) p.held = h; }
      else if (p.mode === 'ray') p.orbit = true;
    }
  }
  if (p.held) {
    const lp = dragPos(p);
    p.held.onDrag?.(p, lp);
    if (!p.down) { p.held.onDrop?.(p, lp); p.held = null; buzz(p, 0.5, 30); }
  }
  if (!p.down) p.orbit = false;
  const tgt = p.held || p.hover;
  p.ring.visible = !!tgt && !(p.mode === 'ray' && !p.held && p.touch);
  if (tgt) { p.ring.position.set(tgt.pos.x, tgt instanceof Cloud ? tgt.pos.y - 1.2 : 0.12, tgt.pos.z); p.ring.scale.setScalar(tgt.grabR); p.ring.material.color.set(p.held ? 0xffc928 : 0xffffff); }
}
const cv = renderer.domElement;
function setNdc(e) { mouse.ndc.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); }
// One finger / left button: pinch things, or turn the view. Two fingers: zoom and move. Right button or Shift: move.
const touches = new Map(); let gest = null;
const gestNow = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
function zoomBy(k) { orbit.dist = clamp(orbit.dist * k, 0.16, 3.2); }
function panBy(dx, dy) {
  const k = orbit.dist * 0.93 / window.innerHeight, c = Math.cos(orbit.az), sn = Math.sin(orbit.az), f = dy * k / Math.max(0.45, Math.sin(orbit.el));
  orbit.tx = clamp(orbit.tx - c * dx * k - sn * f, -0.45, 0.45); orbit.tz = clamp(orbit.tz + sn * dx * k - c * f, -0.45, 0.45);
}
function fitView() { orbit.dist = orbit.fit; orbit.tx = orbit.tz = 0; orbit.az = 0; orbit.el = 0.74; resetXRView(); }
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('pointerdown', (e) => {
  if (renderer.xr.isPresenting) return;
  cv.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size >= 2) { mouse.down = false; mouse.orbit = false; gest = touches.size === 2 ? gestNow() : gest; return; }
  }
  setNdc(e); mouse.active = true; mouse.touch = e.pointerType === 'touch'; mouse.px = e.clientX; mouse.py = e.clientY;
  if (e.button === 2 || e.button === 1 || e.shiftKey) { mouse.pan = true; return; }
  mouse.down = true;
});
cv.addEventListener('pointermove', (e) => {
  if (renderer.xr.isPresenting) return;
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size >= 2) { if (gest && touches.size === 2) { const g = gestNow(); zoomBy(gest.d / Math.max(10, g.d)); panBy(g.x - gest.x, g.y - gest.y); gest = g; } return; }
  }
  setNdc(e); mouse.active = true;
  if (mouse.pan) panBy(e.clientX - mouse.px, e.clientY - mouse.py);
  else if (mouse.orbit) { orbit.az -= (e.clientX - mouse.px) * 0.006; orbit.el = clamp(orbit.el + (e.clientY - mouse.py) * 0.005, 0.25, 1.45); }
  mouse.px = e.clientX; mouse.py = e.clientY;
});
const up = (e) => { touches.delete(e.pointerId); if (touches.size < 2) gest = null; mouse.down = false; mouse.pan = false; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(1 + Math.sign(e.deltaY) * 0.08); }, { passive: false });
function setSpeed(n) { state.speed = n; $('spdBtn').textContent = `⏩×${n}`; $('spdBtn').classList.toggle('on', n > 1); if (hourglass) hourglass.label(); }
const nextSpeed = () => setSpeed(state.speed >= 4 ? 1 : state.speed * 2);
window.addEventListener('keydown', (e) => {
  if (e.key === 'm') toggleMute();
  if (!state.started) return;
  if (e.key === 'q') quake(1);
  if (e.key === 'f') nextSpeed();
  if (e.key === '+' || e.key === ';' || e.key === '=') zoomBy(0.8);
  if (e.key === '-') zoomBy(1.25);
  if (e.key === '0') fitView();
  if (e.key === 'b') toggleBook();
  if (e.key === 'Escape') $('book').style.display = 'none';
});
$('spdBtn').addEventListener('click', nextSpeed);
$('zinBtn').addEventListener('click', () => zoomBy(0.72));
$('zoutBtn').addEventListener('click', () => zoomBy(1.39));
$('fitBtn').addEventListener('click', fitView);
// 📖 the book: every event with its odds and how often it has happened, and the kingdom's chronicle
function toggleBook() {
  if ($('book').style.display === 'flex') { $('book').style.display = 'none'; return; }
  $('bookLead').textContent = `王国は やく 10 秒ごとに サイコロを ふります（この 回は ${fate.rolls} 回 ふった）。できごと ごとに 当たる 確率が きまって いて、いつ 何が 起きるかは 毎日 ちがいます。`;
  $('bookList').innerHTML = fate.list().map((e) => { const hide = !e.seen && e.n >= 1000; return `<tr class="${e.seen ? '' : 'un'}"><td>${hide ? '❓ ？？？' : `${e.icon} ${e.name}`}</td><td>${e.odds}</td><td>${e.seen ? '×' + e.seen : '—'}</td></tr>`; }).join('');
  $('bookChron').innerHTML = state.chron.slice().reverse().map(([d, t]) => `<li>第 ${d} 日　${t}</li>`).join('') || '<li>まだ なにも 起きて いません</li>';
  $('book').style.display = 'flex';
}
$('bookBtn').addEventListener('click', toggleBook);
$('bookClose').addEventListener('click', toggleBook);
function toggleMute() { audio.setMuted(!audio.muted); $('muteBtn').textContent = audio.muted ? '🔇' : '🔊'; try { localStorage.setItem('tenohira-mute', audio.muted ? '1' : ''); } catch { /* ignore */ } }
$('muteBtn').addEventListener('click', toggleMute);

// ───────────────────────── XR: hands (pinch) and controllers (trigger / grip)
const xr = { mode: null, placeIn: 0, zoom: null, sel: [false, false], hand: [], ctrl: [], cur: [], src: [null, null], headPrev: new V3(), headVel: new V3(), shake: 0, hasPrev: false };
const dotGeo = new THREE.SphereGeometry(0.0055, 8, 6), dotMat = new THREE.MeshBasicMaterial({ color: 0xfff1d0 });
for (let i = 0; i < 2; i++) {
  const hand = renderer.xr.getHand(i), ctrl = renderer.xr.getController(i);
  scene.add(hand, ctrl); xr.hand.push(hand); xr.ctrl.push(ctrl);
  for (const [a, b] of [['selectstart', true], ['selectend', false], ['squeezestart', true], ['squeezeend', false]]) ctrl.addEventListener(a, () => { xr.sel[i] = b; });
  ctrl.addEventListener('connected', (e) => { xr.src[i] = e.data; });
  ctrl.addEventListener('disconnected', () => { xr.sel[i] = false; xr.src[i] = null; });
  const cur = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false }));
  cur.visible = false; cur.renderOrder = 6; scene.add(cur); xr.cur.push(cur);
}
const tmpA = new V3(), tmpB = new V3(), tmpQ = new THREE.Quaternion();
function xrFrame(dt) {
  for (let i = 0; i < 2; i++) {
    const p = hands[i], hand = xr.hand[i], ctrl = xr.ctrl[i], cur = xr.cur[i];
    const tip = hand.joints['index-finger-tip'], th = hand.joints['thumb-tip'];
    if (hand.visible && tip && th && tip.visible !== false) {
      for (const k in hand.joints) { const j = hand.joints[k]; if (!j.userData.dot) { j.userData.dot = new THREE.Mesh(dotGeo, dotMat); j.add(j.userData.dot); } }
      tip.getWorldPosition(tmpA); th.getWorldPosition(tmpB);
      const d = tmpA.distanceTo(tmpB);
      if (!p.down && d < 0.02) p.down = true; else if (p.down && d > 0.035) p.down = false;
      p.wpos.copy(tmpA).add(tmpB).multiplyScalar(0.5); p.active = true;
    } else if (ctrl.visible) {
      ctrl.getWorldPosition(tmpA); ctrl.getWorldQuaternion(tmpQ);
      p.wpos.copy(tmpB.set(0, 0, -0.05).applyQuaternion(tmpQ)).add(tmpA); p.down = xr.sel[i]; p.active = true;
    } else { p.active = false; p.down = false; }
    cur.visible = p.active; cur.position.copy(p.wpos); cur.material.color.set(p.down ? 0xffc928 : 0xffffff); cur.scale.setScalar(p.down ? 1.5 : 1);
  }
  // Pinch the air with both hands and pull them apart / together: the kingdom grows / shrinks, and follows your hands.
  const a = hands[0], b = hands[1];
  if (a.active && b.active && a.down && b.down && !a.held && !b.held && xr.placeIn <= 0) {
    const d = Math.max(0.02, a.wpos.distanceTo(b.wpos)); tmpA.copy(a.wpos).add(b.wpos).multiplyScalar(0.5); root.worldToLocal(tmpA);
    if (!xr.zoom) xr.zoom = { d, z: view.zoom, px: (tmpA.x - kingdom.position.x) / S, pz: (tmpA.z - kingdom.position.z) / S };
    else {
      view.zoom = clamp(xr.zoom.z * d / xr.zoom.d, 0.5, 5); fitScale();
      const m = HX0 * S0 * view.zoom;
      kingdom.position.x = clamp(tmpA.x - xr.zoom.px * S, -m, m); kingdom.position.z = clamp(tmpA.z - xr.zoom.pz * S, -m, m);
    }
  } else xr.zoom = null;
  // controllers: stick up / down zooms, left / right turns the kingdom
  for (let i = 0; i < 2; i++) {
    const gp = xr.src[i] && xr.src[i].gamepad; if (!gp || !gp.axes || gp.axes.length < 4) continue;
    if (Math.abs(gp.axes[3]) > 0.3) { view.zoom = clamp(view.zoom * Math.exp(-gp.axes[3] * dt * 1.2), 0.5, 5); fitScale(); }
    if (Math.abs(gp.axes[2]) > 0.3) root.rotation.y -= gp.axes[2] * dt * 1.4;
  }
  if (view.zoom !== xr.lastZoom) { xr.lastZoom = view.zoom; fitShadow(); }
  for (const h of hudEnts) h.sync();
  // real shaking (turbulence, a bumpy road, or shaking your own head) becomes a quake
  camera.getWorldPosition(tmpA);
  if (xr.hasPrev && dt > 0.004 && dt < 0.05) {
    tmpB.copy(tmpA).sub(xr.headPrev).divideScalar(dt);
    const ay = (tmpB.y - xr.headVel.y) / dt;
    xr.headVel.lerp(tmpB, 0.5);
    xr.shake += (Math.min(ay * ay, 400) - xr.shake) * Math.min(1, dt / 0.35);
    if (state.quakeMode !== 'off' && state.quakeCool <= 0 && xr.shake > 16 && xr.placeIn <= 0) quake(1);
  }
  xr.headPrev.copy(tmpA); xr.hasPrev = true;
  if (xr.placeIn > 0 && --xr.placeIn === 0) placeIsland();
}
function placeIsland() {
  camera.getWorldPosition(tmpA); camera.getWorldDirection(tmpB); tmpB.y = 0;
  if (tmpB.lengthSq() < 1e-4) tmpB.set(0, 0, -1);
  tmpB.normalize();
  root.position.copy(tmpA).addScaledVector(tmpB, HZ0 * S0 + 0.2); root.position.y = tmpA.y - 0.42;
  root.rotation.y = Math.atan2(-tmpB.x, -tmpB.z);
}
// Tools that stand beside the kingdom in VR / MR. They keep their place and size in the room while the land
// grows or you zoom (they live in the scaled kingdom so the same pinch code finds them, and are scaled back).
const hudEnts = [];
class HudEnt extends Ent {
  constructor(ax, az, color, text) {
    super(); this.ax = ax; this.az = az;
    this.g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 6), flat(0x8a5a2b)); pole.position.y = 1.5;
    const cloth = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.5, 3), flat(color)); cloth.rotation.z = -Math.PI / 2; cloth.position.set(0.75, 2.5, 0);
    this.tag = makeSprite(1.0); this.tag.userData.fixed = true; this.tag.position.y = 3.3; setSprite(this.tag, text, 'l');
    this.g.add(pole, cloth, this.tag); this.pos = this.g.position; kingdom.add(this.g); this.g.visible = false; hudEnts.push(this); this.sync();
  }
  sync() { const k = S0 / S; this.g.position.set((this.ax * S0 - kingdom.position.x) / S, -k, (this.az * S0 - kingdom.position.z) / S); this.g.scale.setScalar(k); this.grabR = 1.3 * k; this.grabY = 2.2 * k; }
  canGrab() { return this.g.visible; }
}
class Flag extends HudEnt {
  constructor() { super(HX0 + 1.6, HZ0 + 1.2, 0xe2574c, '🚩 国ごと うごかす'); }
  onGrab(p) { this.off = root.position.clone().sub(p.wpos); sfx.grab(); }
  onDrag(p) { root.position.copy(p.wpos).add(this.off); }
}
class Hourglass extends HudEnt { // pinch: time runs ×1 → ×2 → ×4
  constructor() { super(HX0 + 1.6, HZ0 - 3, 0x4c9be2, '⏩ はやさ ×1'); }
  label() { this.tag.userData.text = ''; setSprite(this.tag, `⏩ はやさ ×${state.speed}`, 'l'); }
  onGrab() { nextSpeed(); sfx.ui(); return false; }
}
class Lens extends HudEnt { // pinch: back to the whole kingdom
  constructor() { super(HX0 + 1.6, HZ0 - 7.2, 0x57b86a, '🔍 ぜんたいを 見る'); }
  onGrab() { resetXRView(); sfx.ui(); return false; }
}
function resetXRView() { view.zoom = 1; kingdom.position.set(0, 0, 0); xr.zoom = null; fitScale(); for (const h of hudEnts) h.sync(); }
let hourglass = null;
let flag = null;
async function startXR(mode) {
  const session = await navigator.xr.requestSession(mode, { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] });
  renderer.xr.setReferenceSpaceType('local-floor');
  await renderer.xr.setSession(session);
  xr.mode = mode; xr.placeIn = 25; xr.hasPrev = false; xr.shake = 0;
  document.body.classList.add('xr');
  scene.background = mode === 'immersive-ar' ? null : skyColor;
  for (const h of hudEnts) h.g.visible = true;
  root.position.set(0, 0.8, -0.5);
  session.addEventListener('end', () => {
    document.body.classList.remove('xr', 'playing'); xr.mode = null; scene.background = skyColor; for (const h of hudEnts) h.g.visible = false;
    saveGame(); state.started = false;
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); setSize(0.0165);
    for (const p of hands) { p.active = false; p.down = false; }
    for (const c of xr.cur) c.visible = false;
    fitCamera(); $('start').style.display = 'flex'; audio.suspend(); refreshStart();
  });
}

// ───────────────────────── start / loop
function radio(name) { return document.querySelector(`input[name="${name}"]:checked`).value; }
function setSize(s0) { S0 = s0; boardG.scale.setScalar(S0); resetXRView(); fitShadow(); }
function begin(inXR) {
  audio.resume();
  state.len = +radio('len') * 60; state.quakeMode = radio('quake');
  state.pace = state.len > 0 ? clamp(900 / state.len, 0.8, 2.4) : 1;
  setSize(inXR ? +radio('size') : 0.0165);
  const save = $('chkNew').checked ? null : loadSave();
  buildWorld(save);
  Object.assign(state, { elapsed: 0, finished: false, showSummary: false, started: true, quakeT: 0, quakeCool: 12, time: 0, log: [] });
  state.epilogue = !!save && state.storyIdx >= STORY.length; orbit.az = 0; orbit.tx = orbit.tz = 0; orbit.dist = orbit.fit; hungerT = 28; flavorT = 26; tradeT = 30;
  state.today = {}; Object.assign(fate, { rollT: 8, holdT: 0, rolls: 0, last: null, lastT: 0 }); setSpeed(1);
  if (state.epilogue) { showBanner(`📖 第 ${state.day} 日　いつもの 一日`); log(`☀️ 第 ${state.day} 日の 朝。王国は きょうも へいわ`); }
  else if (save) log(`☀️ 第 ${state.day} 日の 朝。物語の つづき`);
  $('chkNew').checked = false;
  $('start').style.display = 'none'; $('end').style.display = 'none'; document.body.classList.add('playing');
  if (!inXR && state.quakeMode !== 'off' && window.DeviceMotionEvent) {
    const listen = () => window.addEventListener('devicemotion', onMotion);
    if (typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().then((r) => r === 'granted' && listen()).catch(() => {});
    else listen();
  }
  boardDirty = true;
}
function onMotion(e) {
  const a = e.acceleration; if (!a || a.x == null) return;
  if (Math.hypot(a.x, a.y, a.z) > 9 && state.started && state.quakeMode !== 'off' && state.quakeCool <= 0 && !renderer.xr.isPresenting) quake(1);
}
function refreshStart() {
  const s = loadSave(); $('saveRow').style.display = s ? '' : 'none';
  if (s) $('saveInfo').textContent = `つづきから：第 ${s.day || 1} 日・${s.storyIdx >= STORY.length ? '物語の あと' : (s.chapterTitle || '第1章')}（${ERAS[eraOf(s.pop | 0)][1]}・住民 ${s.pop} 人）`;
}
$('btnScreen').addEventListener('click', () => begin(false));
for (const [id, mode, name] of [['btnVR', 'immersive-vr', 'VR'], ['btnAR', 'immersive-ar', 'MR']]) {
  $(id).addEventListener('click', async () => { try { begin(true); await startXR(mode); } catch (e) { console.warn(e); alert(`${name} を はじめられませんでした：${e.message}`); setSize(0.0165); } });
}
$('btnContinue').addEventListener('click', () => { $('end').style.display = 'none'; });
$('btnAgain').addEventListener('click', () => { $('end').style.display = 'none'; saveGame(); state.started = false; document.body.classList.remove('playing'); $('start').style.display = 'flex'; refreshStart(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveGame(); audio.suspend(); } else if (state.started) audio.resume(); });

let lastT = performance.now(), boardT = 0;
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min((now - lastT) / 1000, 0.1); lastT = now;
  const inXR = renderer.xr.isPresenting;
  if (!inXR) { if (!state.started) orbit.az = Math.sin(now / 9000) * 0.35; placeCamera(); }
  root.updateMatrixWorld(true); invK.copy(kingdom.matrixWorld).invert();
  if (inXR) { xrFrame(dt); mouse.active = false; }
  { const tf = landF(state.land); if (landNow !== tf) applyLandVisual(Math.abs(tf - landNow) < 0.002 ? tf : landNow + (tf - landNow) * Math.min(1, dt * 1.5)); }
  pointerFrame(mouse); pointerFrame(hands[0]); pointerFrame(hands[1]);
  if (state.started && !document.hidden) { const n = Math.max(1, Math.round(state.speed)); for (let i = 0; i < n; i++) simulate(dt); }
  else { for (const v of villagers) v.tick(dt); if (king) king.tick(dt); for (const a of animals) a.tick(dt); updateFlyers(dt); }
  if (bannerT > 0) { bannerT -= dt; banner.material.opacity = clamp(bannerT, 0, 1); if (bannerT <= 0) banner.visible = false; }
  updateParts(dt); updateSky();
  boardT -= dt; if (boardT <= 0 && (boardDirty || state.len > 0)) { boardT = 0.5; drawBoard(); }
  renderer.render(scene, camera);
});

// ───────────────────────── boot
(async function boot() {
  const bar = document.querySelector('#loadbar i');
  try { if (localStorage.getItem('tenohira-mute')) toggleMute(); } catch { /* ignore */ }
  initOffline(({ state: st, done, total }) => {
    $('offline').textContent = st === 'ready' ? '✈️ オフラインで あそべます（保存ずみ）' : st === 'caching' ? `⬇️ オフライン用に 保存中… ${done}/${total}` : st === 'error' ? '⚠️ オフライン用の 保存が まだ 終わって いません。通信の ある 所で もう一度 ひらいて ください' : '';
  });
  try { await loadModels((f) => { bar.style.width = (f * 100).toFixed(0) + '%'; }); }
  catch (e) { console.error(e); document.querySelector('#loadbar').outerHTML = '<p style="color:#b00020;font-weight:700">モデルを 読みこめませんでした。通信を たしかめて、もう一度 ひらいて ください。</p>'; return; }
  flag = new Flag(); hourglass = new Hourglass(); new Lens();
  buildWorld(loadSave()); // a quiet preview behind the title card
  $('loadbar').style.display = 'none';
  $('btnScreen').disabled = false; refreshStart();
  if (navigator.xr) {
    navigator.xr.isSessionSupported('immersive-vr').then((ok) => { $('btnVR').disabled = !ok; }).catch(() => {});
    navigator.xr.isSessionSupported('immersive-ar').then((ok) => { $('btnAR').disabled = !ok; }).catch(() => {});
  }
  window.TK = { cam: camera, state, story, STORY, quake, spawnIntruder, startFire, startDrought, startHang, festival, finishDay, buildings, villagers, intruders, prayers, gain, ents, hands, mouse, orbit, kingdom, wheat,
    fate, sites, view, growLand, bigWave, addPeople, removePeople, setSpeed, simulate,
    get cloud() { return cloud; }, get king() { return king; }, get site() { return sites[0] || null; } };
})();
