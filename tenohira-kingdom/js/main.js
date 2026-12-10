// てのひら王国 — TENOHIRA KINGDOM
// A lap-sized kingdom diorama: pinch buildings onto the island, villagers show what they do in speech bubbles.
// Everything in the kingdom lives in "kingdom units" (island radius 16) inside `kingdom`, which is scaled to metres.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V3 = THREE.Vector3;
const FONT = '"Zen Maru Gothic","Hiragino Maru Gothic ProN","Noto Sans JP","Hiragino Sans","IPAPGothic",system-ui,sans-serif,"Noto Color Emoji"';
const ISLAND_R = 16, BUILD_R = 13.2, SHELF_R = 19.2, SAVE_KEY = 'tenohira-kingdom-v1';

// ───────────────────────── renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
$('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const skyColor = new THREE.Color(0x9fd4ff);
scene.background = skyColor;
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.02, 60);
const hemi = new THREE.HemisphereLight(0xffffff, 0x9a8f7a, 1.7);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.0);
sun.position.set(0.6, 1.2, 0.8);
scene.add(hemi, sun);

const root = new THREE.Group();      // where the island sits in the room
const shakeG = new THREE.Group();    // quake jitter
const kingdom = new THREE.Group();   // scaled world
let S = 0.0165;
kingdom.scale.setScalar(S);
root.add(shakeG); shakeG.add(kingdom); scene.add(root);

const orbit = { az: 0, el: 0.72, dist: 0.9 };
function placeCamera() {
  const t = new V3(0, 0.03, -0.02);
  camera.position.set(t.x + orbit.dist * Math.sin(orbit.az) * Math.cos(orbit.el), t.y + orbit.dist * Math.sin(orbit.el), t.z + orbit.dist * Math.cos(orbit.az) * Math.cos(orbit.el));
  camera.lookAt(t);
}
function fitCamera() {
  const a = window.innerWidth / window.innerHeight;
  camera.aspect = a; camera.updateProjectionMatrix();
  orbit.dist = 0.9 * Math.max(1, 1.0 / Math.max(a, 0.4));
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', () => { if (!renderer.xr.isPresenting) fitCamera(); });
fitCamera(); placeCamera();

// ───────────────────────── sound (tiny synth, no files)
let actx = null;
function tone(freq, dur = 0.12, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
  o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
const sfx = {
  grab: () => tone(520, 0.09, 'triangle', 0.1, 260),
  place: () => { tone(330, 0.1, 'triangle', 0.14); tone(495, 0.14, 'triangle', 0.12, 0, 0.08); },
  bad: () => tone(160, 0.18, 'square', 0.06, -60),
  pop: () => tone(880, 0.06, 'sine', 0.07, 300),
  yelp: () => tone(700, 0.16, 'sawtooth', 0.05, 500),
  quake: () => { tone(55, 1.6, 'sawtooth', 0.12, -20); tone(41, 1.8, 'square', 0.07, 10, 0.1); },
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, 0, i * 0.11)),
  fox: () => { tone(900, 0.08, 'square', 0.05, -300); tone(700, 0.1, 'square', 0.05, -300, 0.1); },
  fix: () => tone(240, 0.07, 'square', 0.08, -80),
};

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
  if (style !== 'n') {
    ctx.fillStyle = { w: '#fffdf5', k: '#ffe28a', a: '#ffd9d4', g: '#dff5d8', l: '#fff3d6' }[style] || '#fff';
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(4, 4, w - 8, 64, 24); ctx.fill(); ctx.stroke();
    if (style !== 'l') {
      ctx.beginPath(); ctx.moveTo(w / 2 - 12, 66); ctx.lineTo(w / 2, 84); ctx.lineTo(w / 2 + 12, 66); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w / 2 - 12, 67); ctx.lineTo(w / 2, 84); ctx.lineTo(w / 2 + 12, 67); ctx.stroke();
      ctx.fillRect(w / 2 - 10, 60, 20, 8);
    }
    ctx.fillStyle = '#3a2a1a';
  } else {
    ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round'; ctx.strokeText(text, w / 2, 38); ctx.fillStyle = '#3a2a1a';
  }
  ctx.fillText(text, w / 2, 38);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const o = { tex, aspect: w / h };
  texCache.set(key, o);
  return o;
}
function makeSprite(h = 1.7) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
  s.center.set(0.5, 0); s.renderOrder = 5; s.userData.h = h; s.visible = false;
  return s;
}
function setSprite(s, text, style = 'w') {
  if (!text) { s.visible = false; s.userData.text = ''; return; }
  if (s.userData.text === style + text) return;
  const o = textTex(text, style);
  s.material.map = o.tex; s.material.needsUpdate = true;
  s.scale.set(s.userData.h * o.aspect, s.userData.h, 1);
  s.userData.text = style + text; s.visible = true;
}

// floating emoji / text particles
const parts = [];
for (let i = 0; i < 28; i++) { const s = makeSprite(1.5); s.userData.life = 0; kingdom.add(s); parts.push(s); }
function puff(text, pos, h = 1.4, rise = 2.6, life = 1.2, style = 'n') {
  const s = parts.find((p) => p.userData.life <= 0) || parts[0];
  s.userData.h = h; s.userData.text = '';
  setSprite(s, text, style);
  s.position.set(pos.x + rand(-0.4, 0.4), (pos.y || 0) + 2.2, pos.z + rand(-0.4, 0.4));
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

// ───────────────────────── static world: island, shelf, board
const flat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const islandTop = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R, ISLAND_R - 1.2, 1.6, 30), flat(0x8fd16a));
islandTop.position.y = -0.8;
const islandUnder = new THREE.Mesh(new THREE.ConeGeometry(ISLAND_R - 1.2, 7, 11), flat(0x9a6b43));
islandUnder.rotation.x = Math.PI; islandUnder.position.y = -5.1;
const plaza = new THREE.Mesh(new THREE.CircleGeometry(3.2, 20), flat(0xe9d7a0));
plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03;
const shelf = new THREE.Mesh(new THREE.RingGeometry(SHELF_R - 2.2, SHELF_R + 2.2, 28, 1, Math.PI * 1.5 - 1.15, 2.3), new THREE.MeshLambertMaterial({ color: 0xc89a5e, side: THREE.DoubleSide }));
shelf.rotation.x = -Math.PI / 2; shelf.position.y = -0.3;
const table = new THREE.Mesh(new THREE.CylinderGeometry(27, 27, 0.8, 40), flat(0xb98b5a));
table.position.y = -9.2;
kingdom.add(islandTop, islandUnder, plaza, shelf, table);

const boardCanvas = document.createElement('canvas'); boardCanvas.width = 1100; boardCanvas.height = 380;
const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace;
const board = new THREE.Mesh(new THREE.PlaneGeometry(24, 8.3), new THREE.MeshBasicMaterial({ map: boardTex, transparent: true }));
board.position.set(0, 8.2, -19); board.rotation.x = -0.22;
const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 8, 6), flat(0x8a5a2b)); postL.position.set(-10, 1.5, -19.6);
const postR = postL.clone(); postR.position.x = 10;
kingdom.add(board, postL, postR);

// ───────────────────────── game state
const BUILD = {
  cottage: { name: 'いえ', model: 'cottage', w: 4.6, h: 4.6, cost: { wood: 5 }, r: 2.5 },
  windmill: { name: '風車', model: 'windmill', w: 4.2, h: 7.6, cost: { wood: 8 }, r: 2.3, job: 'farm' },
  market: { name: 'いちば', model: 'market_stall', w: 3.3, h: 3.0, cost: { wood: 6 }, r: 1.9, job: 'trade' },
  smithy: { name: 'かじや', model: 'smithy', w: 4.6, h: 3.8, cost: { wood: 10, gold: 4 }, r: 2.5, job: 'smith' },
  tavern: { name: 'さかば', model: 'tavern', w: 5.6, h: 5.6, cost: { wood: 12, gold: 8 }, r: 2.9, job: 'drink' },
  tower: { name: 'みはり台', model: 'watchtower', w: 2.4, h: 7.0, cost: { wood: 10, gold: 8 }, r: 1.6, job: 'guard' },
  well: { name: 'いど', model: 'well', w: 1.7, h: 2.5, cost: { wood: 3 }, r: 1.2, job: 'water' },
  chapel: { name: 'おどう', model: 'chapel', w: 5.2, h: 5.0, cost: { wood: 14, gold: 12 }, r: 2.6, job: 'pray' },
};
const TASKS = {
  chop: { say: '🪓 木こり中', dur: 6, gain: { wood: 2 }, p: '🪵', done: ['🪵 +2', '🪵 うでが パンパン', '🪵 いい 木だ！'] },
  farm: { say: '🌾 はたけ仕事', dur: 7, gain: { food: 3 }, p: '🌾', done: ['🍞 +3', '🍞 ちょっと こげた', '🍞 やきたて！'] },
  trade: { say: '💰 あきない中', dur: 6, gain: { gold: 3, food: -1 }, p: '💰', done: ['💰 +3', '💰 ぼろもうけ', '💰 おつり まちがえた'] },
  smith: { say: '⚒️ トンテンカン', dur: 7, gain: { gold: 2 }, p: '✨', done: ['💰 +2', '⚒️ 指 うった！', '⚒️ めいとう できた'] },
  guard: { say: '👀 みはり中', dur: 14, gain: {}, p: '', done: ['👀 いじょう なし', '👀 ちょっと ねてた'] },
  drink: { say: '🍺 いっぱいだけ…', dur: 7, gain: { happy: 4, gold: -1 }, p: '🍺', done: ['😊 ぷはー！', '🍺 もう いっぱい…', '🥴 うぃ〜'] },
  pray: { say: '🙏 おいのり中', dur: 5, gain: { happy: 3 }, p: '✨', done: ['😌 すっきり', '🙏 パンが ふえますように'] },
  water: { say: '💧 水くみ中', dur: 4, gain: { happy: 1 }, p: '💧', done: ['💧 つめたい！', '💧 こぼした…'] },
  wander: { say: '🚶 おさんぽ', dur: 2, gain: {}, p: '', done: ['🎵 ふんふ〜ん', '🌼 いい 天気'] },
  slack: { say: '😴 さぼり中…', dur: 26, gain: {}, p: '💤', done: ['🥱 よく ねた', '😪 あと 5 分…'] },
};
const NAMES = ['トム', 'ハナ', 'ゴン', 'ミミ', 'タロ', 'ベン', 'ルル', 'ポポ', 'ノエ', 'クマ'];
const CHARS = ['char_townswoman', 'char_boy', 'char_smith', 'char_merchant', 'char_herbalist', 'char_guard'];
const state = {
  wood: 12, food: 10, gold: 5, happy: 70, elapsed: 0, len: 900, quakeMode: 'auto', started: false, finished: false, questIdx: 0,
  stats: { fox: 0, stolen: 0, woke: 0, quests: 0, quakes: 0, fixed: 0 },
  news: ['王国、ひっそりと はじまる'], quakeT: 0, quakeCool: 10, time: 0,
};
const ents = [], buildings = [], villagers = [], trees = [], animals = [];
let king = null, fox = null, boardDirty = true;
const count = (type) => buildings.filter((b) => b.type === type).length;
const findB = (job) => { const l = buildings.filter((b) => BUILD[b.type].job === job); return l.length ? pick(l) : null; };
function news(text) { state.news.unshift(text); state.news.length = Math.min(state.news.length, 4); boardDirty = true; }
function gain(g) {
  for (const k in g) state[k] = Math.max(0, state[k] + g[k]);
  state.happy = clamp(state.happy, 0, 100); boardDirty = true;
}
const canAfford = (cost) => Object.keys(cost).every((k) => state[k] >= cost[k]);
const costText = (cost) => Object.keys(cost).map((k) => ({ wood: '🪵', gold: '💰' }[k]) + cost[k]).join(' ');
function validSpot(x, z, r, self) {
  if (Math.hypot(x, z) > BUILD_R - r * 0.5) return false;
  if (Math.hypot(x, z) < 2.2 + r * 0.5) return false; // keep the plaza free
  return buildings.every((b) => b === self || Math.hypot(b.pos.x - x, b.pos.z - z) > (b.r + r) * 0.82);
}
function freeRimSpot() {
  for (let i = 0; i < 40; i++) {
    const a = rand(0, Math.PI * 2), r = rand(8.5, 14.6), x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (buildings.every((b) => Math.hypot(b.pos.x - x, b.pos.z - z) > b.r + 1.4) && trees.every((t) => Math.hypot(t.pos.x - x, t.pos.z - z) > 2)) return new V3(x, 0, z);
  }
  return new V3(0, 0, 14);
}

// ───────────────────────── quests (the king's wishes)
const QUESTS = [
  { t: 'いえを 建てて おくれ', ok: () => count('cottage') >= 1 },
  { t: '風車で パンを 作るのじゃ', ok: () => count('windmill') >= 1 },
  { t: 'さぼりを つまんで 起こせ', ok: () => state.stats.woke >= 1 },
  { t: 'いちばが ほしいのう', ok: () => count('market') >= 1 },
  { t: 'パンを 20 ためよ', ok: () => state.food >= 20 },
  { t: 'かじやを 建てよ', ok: () => count('smithy') >= 1 },
  { t: 'わしも 飲みたい。さかばを！', ok: () => count('tavern') >= 1 },
  { t: 'キツネが こわい。みはり台を', ok: () => count('tower') >= 1 },
  { t: 'いどを ほって おくれ', ok: () => count('well') >= 1 },
  { t: 'おどうで いのりたい', ok: () => count('chapel') >= 1 },
  { t: '住民を 8 人に ふやせ', ok: () => villagers.length >= 8 },
  { t: 'ゴールドを 40 ためよ', ok: () => state.gold >= 40 },
];
let quest = null;
function setQuest() {
  if (state.questIdx < QUESTS.length) quest = QUESTS[state.questIdx];
  else { const n = state.gold + 25; quest = { t: `ゴールドを ${n} ためよ`, ok: () => state.gold >= n }; }
  if (quest.ok() && state.questIdx < QUESTS.length) { state.questIdx++; return setQuest(); }
  boardDirty = true;
}
function checkQuest() {
  if (!quest || !quest.ok()) return;
  state.questIdx++; state.stats.quests++;
  gain({ gold: 5, happy: 6 });
  news('👑 王さま ごまんえつ！ ごほうび 💰5');
  if (king) { king.flash('👑 でかした！ 💰5', 2.5); puff('🎉', king.pos, 2, 3, 1.5); }
  sfx.fanfare();
  setQuest();
}

// ───────────────────────── entities
class Ent {
  constructor() { this.pos = new V3(); this.grabR = 1; this.grabY = 1; ents.push(this); }
  canGrab() { return true; }
  remove() { const i = ents.indexOf(this); if (i >= 0) ents.splice(i, 1); if (this.g) kingdom.remove(this.g); }
}

class Building extends Ent {
  constructor(type, x, z, fresh) {
    super();
    const def = BUILD[type];
    this.type = type; this.def = def; this.r = def.r; this.grabR = def.r; this.grabY = Math.min(2, def.h * 0.4);
    const key = type === 'cottage' && Math.random() < 0.5 ? 'thatched_cottage' : def.model;
    this.g = makeStatic(key, def.w, def.h);
    this.pos = this.g.position; this.pos.set(x, 0, z);
    this.g.rotation.y = rand(-0.3, 0.3);
    this.damaged = 0; this.popT = fresh ? 0.45 : 0; this.age = 0;
    this.tag = makeSprite(1.5); this.tag.position.y = def.h + 0.3; this.g.add(this.tag);
    if (type === 'windmill') {
      const f = new THREE.Mesh(new THREE.CircleGeometry(3.1, 9), flat(0xd9b76a)); f.rotation.x = -Math.PI / 2; f.position.y = 0.04; this.g.add(f);
    }
    kingdom.add(this.g); buildings.push(this);
  }
  spot() { return new V3(this.pos.x + rand(-1.2, 1.2), 0, this.pos.z + this.r * 0.75 + rand(0.4, 1.0)); }
  onGrab() {
    if (this.damaged > 0) {
      this.damaged--; sfx.fix(); puff('🔨', this.pos, 1.6); this.popT = 0.25;
      if (this.damaged === 0) { this.g.rotation.z = 0; setSprite(this.tag, ''); state.stats.fixed++; gain({ happy: 2 }); puff('✨ なおった！', this.pos, 1.5, 2, 1.4, 'g'); }
      return false;
    }
    this.from = this.pos.clone(); sfx.grab();
  }
  onDrag(p, lp) { this.pos.set(lp.x, 0.8, lp.z); p.ringOk = validSpot(lp.x, lp.z, this.r, this); }
  onDrop(p, lp) {
    if (validSpot(lp.x, lp.z, this.r, this)) { this.pos.set(lp.x, 0, lp.z); sfx.place(); this.popT = 0.3; moveTreesAway(this); }
    else { this.pos.copy(this.from); sfx.bad(); }
  }
  damage() { this.damaged = 2; this.g.rotation.z = pick([-0.2, 0.2]); setSprite(this.tag, '🔨 なおして！', 'a'); }
  update(dt) {
    this.age += dt;
    if (this.popT > 0) { this.popT -= dt; const k = 1 + Math.sin(clamp(this.popT, 0, 1) * 14) * 0.12; this.g.scale.set(1 / k, k, 1 / k); if (this.popT <= 0) this.g.scale.setScalar(1); }
  }
}
function moveTreesAway(b) {
  for (const t of trees) if (Math.hypot(t.pos.x - b.pos.x, t.pos.z - b.pos.z) < b.r + 1.2) t.pos.copy(freeRimSpot());
}
function addBuilding(type, x, z, fresh = true) {
  const b = new Building(type, x, z, fresh);
  if (fresh) {
    moveTreesAway(b);
    puff('🎉', b.pos, 1.8, 3);
    news(`🏗️ ${b.def.name}が できた！`);
    if (type === 'cottage') for (let i = 0; i < 2 && villagers.length < 10; i++) { const v = addVillager(b.spot()); v.flash('👋 ひっこして きました', 2.5); }
  }
  boardDirty = true;
  return b;
}

class PaletteItem extends Ent {
  constructor(type, pos) {
    super();
    const def = BUILD[type];
    this.type = type; this.def = def; this.grabR = 1.5; this.grabY = 1.2;
    this.g = makeStatic(def.model, def.w * 0.42, def.h * 0.42);
    this.g.position.copy(pos); this.pos.copy(pos);
    this.g.rotation.y = Math.atan2(pos.x, pos.z) * 0.6;
    this.label = makeSprite(1.15); this.label.position.y = def.h * 0.42 + 0.15; this.g.add(this.label);
    kingdom.add(this.g);
  }
  update() {
    const ok = canAfford(this.def.cost);
    setSprite(this.label, `${this.def.name} ${costText(this.def.cost)}`, ok ? 'l' : 'a');
  }
  onGrab() { this.ghost = makeStatic(this.def.model, this.def.w, this.def.h); kingdom.add(this.ghost); sfx.grab(); }
  onDrag(p, lp) {
    const ok = validSpot(lp.x, lp.z, this.def.r, null) && canAfford(this.def.cost);
    this.ghost.position.set(lp.x, p.mode === 'ray' ? 0.6 : Math.max(0.2, lp.y - 1.2), lp.z);
    this.ghost.scale.setScalar(ok ? 1 : 0.75); p.ringOk = ok;
  }
  onDrop(p, lp) {
    kingdom.remove(this.ghost); this.ghost = null;
    const at = new V3(clamp(lp.x, -15, 15), 0, clamp(lp.z, -15, 15));
    if (!canAfford(this.def.cost)) { puff(`${costText(this.def.cost)} たりない！`, at, 1.5, 1.6, 1.6, 'a'); sfx.bad(); return; }
    if (!validSpot(lp.x, lp.z, this.def.r, null)) { if (Math.hypot(lp.x, lp.z) < ISLAND_R) puff('❌ ここは せまい', at, 1.5, 1.6, 1.4, 'a'); sfx.bad(); return; }
    const c = {}; for (const k in this.def.cost) c[k] = -this.def.cost[k];
    gain(c); sfx.place(); addBuilding(this.type, lp.x, lp.z, true);
  }
}

class Actor extends Ent {
  constructor(key, scale) {
    super();
    this.g = new THREE.Group(); this.pos = this.g.position;
    this.model = skClone(lib[key].scene); this.model.scale.multiplyScalar(scale); this.g.add(this.model);
    this.h = lib[key].box.getSize(new V3()).y * scale;
    this.mixer = new THREE.AnimationMixer(this.model); this.acts = {};
    for (const c of lib[key].animations) this.acts[c.name] = this.mixer.clipAction(c);
    this.cur = null; this.anim('Idle');
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55 * scale, 10), new THREE.MeshBasicMaterial({ color: 0x1c2b12, transparent: true, opacity: 0.28, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.05; this.g.add(blob); this.blob = blob;
    this.bubble = makeSprite(1.7); this.bubble.position.y = this.h + 0.25; this.g.add(this.bubble);
    this.flashT = 0; this.base = ''; this.baseStyle = 'w'; this.grabR = 1.1; this.grabY = this.h * 0.5;
    this.mixer.timeScale = rand(0.9, 1.15);
    kingdom.add(this.g);
  }
  anim(name) {
    const a = this.acts[name]; if (!a || this.cur === a) return;
    a.reset().fadeIn(0.2).play(); if (this.cur) this.cur.fadeOut(0.2); this.cur = a;
  }
  say(text, style = 'w') { this.base = text; this.baseStyle = style; if (this.flashT <= 0) setSprite(this.bubble, text, style); }
  flash(text, t = 1.8, style = 'w') { this.flashT = t; setSprite(this.bubble, text, style); }
  moveTo(target, speed, dt) {
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.25) return true;
    const st = Math.min(d, speed * dt);
    this.pos.x += dx / d * st; this.pos.z += dz / d * st;
    let da = Math.atan2(dx, dz) - this.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.g.rotation.y += da * Math.min(1, dt * 10);
    return false;
  }
  lift(p, lp) { this.pos.set(lp.x, p.mode === 'ray' ? 1.8 : Math.max(0.3, lp.y - this.h * 0.6), lp.z); this.blob.visible = false; }
  land() {
    this.pos.y = 0; this.blob.visible = true;
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > ISLAND_R - 1.2) { this.pos.x *= (ISLAND_R - 1.5) / r; this.pos.z *= (ISLAND_R - 1.5) / r; return true; }
    return false;
  }
  tick(dt) {
    this.mixer.update(dt);
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) { this.bubble.userData.text = ''; setSprite(this.bubble, this.base, this.baseStyle); } }
  }
}

class Villager extends Actor {
  constructor(i) {
    super(CHARS[i % CHARS.length], 1.9);
    this.name = NAMES[i % NAMES.length]; this.st = 'done'; this.t = rand(0.2, 1.5); this.task = 'wander'; this.target = new V3(); this.assigned = 0; this.pT = 0; this.site = null;
    villagers.push(this);
  }
  choose() {
    if (this.assigned > 0 && this.task !== 'slack' && (this.task === 'chop' || findB(this.task))) { this.assigned--; return this.task; }
    const w = [], add = (k, v) => { if (v > 0) w.push([k, v]); };
    const slackP = clamp(0.5 + (65 - state.happy) / 40, 0.25, 2.2) * (quest && quest.t.includes('さぼり') && !villagers.some((v) => v.task === 'slack') ? 6 : 1);
    add('chop', state.wood < 10 ? 5 : state.wood > 40 ? 0.6 : 2.4);
    if (findB('farm')) add('farm', state.food < 8 ? 5 : state.food > 40 ? 0.5 : 2.6);
    if (findB('trade') && state.food > 3) add('trade', 2);
    if (findB('smith')) add('smith', 1.8);
    if (findB('guard') && !villagers.some((v) => v.task === 'guard')) add('guard', 1.5);
    if (findB('drink') && state.gold > 0) add('drink', state.happy < 50 ? 2.5 : 1.1);
    if (findB('pray')) add('pray', 0.8);
    if (findB('water')) add('water', 0.8);
    add('wander', 0.7); add('slack', slackP);
    let r = Math.random() * w.reduce((s, x) => s + x[1], 0);
    for (const [k, v] of w) { r -= v; if (r <= 0) return k; }
    return 'wander';
  }
  begin(task) {
    this.task = task; this.st = 'go'; this.site = null;
    if (task === 'chop') { const t = pick(trees); this.site = t; this.target.set(t.pos.x + 1.1, 0, t.pos.z + 0.7); }
    else if (task === 'wander' || task === 'slack') { const a = rand(0, 6.28), r = rand(2, 12); this.target.set(Math.sin(a) * r, 0, Math.cos(a) * r); }
    else { const b = findB(task); if (!b) return this.begin('wander'); this.site = b; this.target.copy(b.spot()); }
    this.say(TASKS[task].say); this.anim('Walk');
  }
  wake() {
    this.st = 'dizzy'; this.t = 1.6; this.model.rotation.x = 0; this.model.position.y = 0; this.anim('Idle');
    state.stats.woke++; this.flash('😳 はっ！ねてません！', 1.8, 'a'); gain({ happy: 1 });
    if (Math.random() < 0.5) news(`😴 ${this.name}、いねむりを 神さまに 見つかる`);
  }
  onGrab() {
    sfx.yelp();
    if (this.st === 'work' && this.task === 'slack') { this.wasSlack = true; }
    this.model.rotation.x = 0; this.model.position.y = 0;
    this.st = 'held'; this.anim('Run');
    this.flash(pick(['🙀 うわぁ〜！', '😱 神さま やめて〜', '🫨 たかい たかい！', '😵 おろして〜']), 99, 'a');
  }
  onDrag(p, lp) { this.lift(p, lp); }
  onDrop() {
    const out = this.land(); this.flashT = 0.01;
    if (this.wasSlack) { this.wasSlack = false; return this.wake(); }
    if (out) { this.st = 'dizzy'; this.t = 1.8; this.anim('Idle'); this.flash('😨 おちる かと 思った', 1.8, 'a'); return; }
    const b = buildings.find((x) => Math.hypot(x.pos.x - this.pos.x, x.pos.z - this.pos.z) < x.r + 1.6 && x.def.job);
    const tr = trees.find((x) => Math.hypot(x.pos.x - this.pos.x, x.pos.z - this.pos.z) < 2.2);
    if (b || tr) {
      this.assigned = 3; this.begin(b ? b.def.job : 'chop');
      if (b) { this.site = b; this.target.copy(b.spot()); } else { this.site = tr; this.target.set(tr.pos.x + 1.1, 0, tr.pos.z + 0.7); }
      this.flash(pick(['🫡 はい よろこんで！', '😅 やります やります', '💦 いま やろうと…']), 1.6);
      return;
    }
    this.st = 'dizzy'; this.t = 1.8; this.anim('Idle'); this.flash('😵 目が まわる〜', 1.8);
  }
  panic(t) { if (this.st === 'held') return; this.model.rotation.x = 0; this.model.position.y = 0; this.st = 'panic'; this.t = t; this.anim('Run'); this.target.set(rand(-9, 9), 0, rand(-9, 9)); this.say(pick(['😱 ゆれてる〜！', '🫨 じしんだ〜！', '😱 パンを まもれ〜！']), 'a'); }
  update(dt) {
    this.tick(dt);
    const task = TASKS[this.task];
    if (this.st === 'held') return;
    if (this.st === 'dizzy') { this.g.rotation.y += dt * 9; this.t -= dt; if (this.t <= 0) this.begin(this.choose()); return; }
    if (this.st === 'panic') {
      if (this.moveTo(this.target, 6, dt)) this.target.set(rand(-9, 9), 0, rand(-9, 9));
      this.t -= dt; if (this.t <= 0) { this.say(''); this.begin(this.choose()); }
      return;
    }
    if (this.st === 'go') {
      if (this.moveTo(this.target, 2.6, dt)) {
        this.st = 'work'; this.t = task.dur * rand(0.85, 1.15); this.anim('Idle'); this.pT = 0.6;
        if (this.site) this.g.rotation.y = Math.atan2(this.site.pos.x - this.pos.x, this.site.pos.z - this.pos.z);
        if (this.task === 'slack') { this.model.rotation.x = -Math.PI / 2; this.model.position.y = 0.35; }
      }
      return;
    }
    if (this.st === 'work') {
      this.t -= dt; this.pT -= dt;
      if (this.task !== 'slack' && this.task !== 'guard' && this.task !== 'wander') this.model.position.y = Math.abs(Math.sin(state.time * 7 + this.pos.x)) * 0.35;
      if (this.pT <= 0 && task.p) { this.pT = this.task === 'slack' ? 1.6 : 1.3; puff(task.p, this.pos, 1.1, 2.2, 1.0); if (this.task === 'chop' && this.site) this.site.wob = 0.4; }
      if (this.t <= 0) {
        this.model.position.y = 0; this.model.rotation.x = 0;
        gain(task.gain);
        const line = Math.random() < 0.55 ? task.done[0] : pick(task.done);
        this.flash(line, 1.5, 'g'); this.st = 'done'; this.t = 1.5;
        if (line.includes('もう いっぱい')) { this.assigned = 1; if (Math.random() < 0.5) news(`🍺 ${this.name}、さかばに 入りびたり`); }
        if (line.includes('こげた') && Math.random() < 0.5) news(`🍞 ${this.name}、パンを こがす（${rand(2, 9) | 0} 回目）`);
        if (line.includes('指 うった')) news(`⚒️ ${this.name}、じぶんの 指を うつ`);
      }
      return;
    }
    this.t -= dt; if (this.t <= 0) this.begin(this.choose());
  }
}
function addVillager(pos) {
  const v = new Villager(villagers.length);
  v.pos.copy(pos || new V3(rand(-2, 2), 0, rand(-2, 2)));
  boardDirty = true;
  return v;
}

class King extends Actor {
  constructor() {
    super('char_knight', 2.4);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.42, 6, 1, true), new THREE.MeshLambertMaterial({ color: 0xffc928, side: THREE.DoubleSide, emissive: 0x6b4a00 }));
    crown.position.y = this.h + 0.12; this.g.add(crown);
    this.bubble.position.y = this.h + 0.6; this.bubble.userData.h = 1.9;
    this.target = new V3(0, 0, 1); this.t = 2; this.st = 'idle'; this.grabR = 1.3;
  }
  onGrab() { sfx.yelp(); this.st = 'held'; this.anim('Run'); this.flash('👑 ぶれいもの〜！', 99, 'a'); }
  onDrag(p, lp) { this.lift(p, lp); }
  onDrop() { this.land(); this.st = 'dizzy'; this.t = 1.8; this.anim('Idle'); this.flash('👑 …いまのは ゆるす', 1.8, 'k'); news('👑 王さま、神さまに つままれる'); }
  update(dt) {
    this.tick(dt);
    this.say(quest ? `👑 ${quest.t}` : '', 'k');
    if (this.st === 'held') return;
    if (this.st === 'dizzy') { this.g.rotation.y += dt * 9; this.t -= dt; if (this.t <= 0) this.st = 'idle'; return; }
    if (this.st === 'walk') { if (this.moveTo(this.target, state.quakeT > 0 ? 5 : 1.6, dt)) { this.st = 'idle'; this.t = rand(3, 7); this.anim('Idle'); } return; }
    this.t -= dt;
    if (this.t <= 0) { const a = rand(0, 6.28), r = rand(0, 4.5); this.target.set(Math.sin(a) * r, 0, Math.cos(a) * r); this.st = 'walk'; this.anim('Walk'); }
  }
}

class Animal extends Actor {
  constructor(key, cry) {
    super(key, 1.5);
    this.cry = cry; this.target = freeRimSpot(); this.t = rand(1, 4); this.st = 'idle'; this.bubble.userData.h = 1.4;
    animals.push(this);
  }
  onGrab() { sfx.pop(); this.st = 'held'; this.anim('Run'); this.flash(this.cry + '！？', 99, 'a'); }
  onDrag(p, lp) { this.lift(p, lp); }
  onDrop() { this.land(); this.st = 'idle'; this.t = 1.5; this.anim('Idle'); this.flash(this.cry, 1.5); }
  update(dt) {
    this.tick(dt);
    if (this.st === 'held') return;
    if (this.st === 'walk') { if (this.moveTo(this.target, state.quakeT > 0 ? 5 : 1.1, dt)) { this.st = 'idle'; this.t = rand(3, 9); this.anim('Idle'); if (Math.random() < 0.4) this.flash(this.cry, 1.6); } return; }
    this.t -= dt;
    if (this.t <= 0) { this.target.copy(freeRimSpot()); this.st = 'walk'; this.anim('Walk'); }
  }
}

class Fox extends Actor {
  constructor() {
    super('fox', 1.7);
    const a = rand(0, 6.28); this.pos.set(Math.sin(a) * 15, 0, Math.cos(a) * 15);
    const b = findB('trade') || findB('farm');
    this.target = b ? b.spot() : new V3(rand(-2, 2), 0, rand(-2, 2));
    this.st = 'sneak'; this.grabR = 1.4; this.anim('Walk'); this.say('🦊 パン… パン…', 'a'); this.bubble.userData.h = 1.5; this.t = 0;
    news('🦊 キツネが パンを ねらっている！'); sfx.fox();
  }
  flee(msg) { this.st = 'flee'; this.anim('Run'); const r = Math.hypot(this.pos.x, this.pos.z) || 1; this.target.set(this.pos.x / r * 17, 0, this.pos.z / r * 17); this.say(msg, 'a'); }
  onGrab() { sfx.yelp(); this.st = 'held'; this.anim('Run'); this.flash('🦊 キャン！', 99, 'a'); }
  onDrag(p, lp) { this.lift(p, lp); }
  onDrop() { this.land(); this.flashT = 0.01; state.stats.fox++; gain({ happy: 2 }); news('🦊 キツネ、神さまに つまみ出される'); this.flee('🦊 おぼえてろ〜！'); }
  update(dt) {
    this.tick(dt);
    if (this.st === 'held') return;
    if (this.st === 'sneak') {
      const g = villagers.find((v) => v.task === 'guard' && v.st === 'work');
      if (g && Math.hypot(this.pos.x, this.pos.z) < 10 && !this.seen) { this.seen = true; if (Math.random() < 0.6) { g.flash('🚨 こらー！', 2, 'a'); state.stats.fox++; news('💂 みはりが キツネを 追い払った！'); return this.flee('🦊 ひえっ！'); } }
      if (this.moveTo(this.target, 2.3, dt)) {
        const n = Math.min(3, state.food); gain({ food: -n, happy: -2 }); state.stats.stolen += n;
        puff(`🍞 -${n}`, this.pos, 1.5, 2, 1.5, 'a'); news(`🦊 キツネ、パン ${n} 個を ぬすむ`); sfx.bad(); this.flee('🦊 いただき！');
      }
      return;
    }
    if (this.moveTo(this.target, 7, dt)) { this.remove(); fox = null; }
  }
}

// ───────────────────────── world setup / save
function clearWorld() {
  for (const e of [...buildings, ...villagers, ...animals]) e.remove();
  for (const t of trees) kingdom.remove(t.g);
  if (king) king.remove(); if (fox) fox.remove();
  buildings.length = villagers.length = animals.length = trees.length = 0; king = fox = null;
}
function buildWorld(save) {
  clearWorld();
  if (save) { for (const k of ['wood', 'food', 'gold', 'happy', 'questIdx']) state[k] = save[k]; Object.assign(state.stats, save.stats); }
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + rand(-0.15, 0.15), r = rand(10.5, 14.4), sc = rand(3.0, 4.4);
    const g = makeStatic('pine', 9, sc); g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); g.rotation.y = rand(0, 6);
    kingdom.add(g); trees.push({ g, pos: g.position, wob: 0 });
  }
  if (!rocksMade) { rocksMade = true; for (const [x, z, w] of [[-6, -13, 1.6], [12.5, -6, 1.2], [5, 14, 1.0]]) { const g = makeStatic('rock_a', w, 9); g.position.set(x, 0, z); kingdom.add(g); } }
  if (save) for (const b of save.buildings) addBuilding(b.type, b.x, b.z, false);
  for (const b of buildings) moveTreesAway(b);
  const n = save ? clamp(save.pop, 3, 10) : 3;
  for (let i = 0; i < n; i++) addVillager();
  king = new King(); king.pos.set(0, 0, 1.5);
  new Animal('sheep', '🐑 メェ〜').pos.set(-9, 0, 9); new Animal('sheep', '🐑 メェ〜').pos.set(10, 0, 8);
  setQuest();
}
let rocksMade = false;
function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ wood: state.wood, food: state.food, gold: state.gold, happy: state.happy, questIdx: state.questIdx, stats: state.stats, pop: villagers.length,
      buildings: buildings.map((b) => ({ type: b.type, x: +b.pos.x.toFixed(2), z: +b.pos.z.toFixed(2) })) }));
  } catch { /* private mode: play without saving */ }
}
function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && Array.isArray(s.buildings) ? s : null; } catch { return null; } }

// ───────────────────────── events: quake, fox, hunger, flavour news
function quake(strong = 1) {
  if (!state.started || state.quakeT > 0) return;
  state.quakeT = 3.2; state.quakeCool = 45; state.stats.quakes++;
  sfx.quake(); gain({ happy: -2 });
  for (const v of villagers) v.panic(3.6);
  const p = (count('chapel') ? 0.2 : 0.4) * strong, hit = [];
  for (const b of buildings) if (b.age > 6 && !b.damaged && hit.length < 2 && Math.random() < p) { b.damage(); hit.push(b.def.name); }
  news(hit.length ? `🫨 ゆれた！ ${hit.join('と ')}が かたむく` : '🫨 ゆれた！ でも みんな 無事');
}
let foxT = rand(40, 60), hungerT = 28, flavorT = 30, autoQuakeT = rand(70, 120), saveT = 10, damageT = 20;
function flavor() {
  const v = villagers.length ? pick(villagers) : null, s = state, l = [];
  if (v) l.push(`📣 ${v.name}の うわさ：じつは パンより 米が すき`, `📣 ${v.name}、くつしたを 片方 なくす`);
  if (!count('cottage')) l.push('⛺ 王さま、こんやも 野宿の もよう');
  if (s.food > 30) l.push('🍞 パンが あまりすぎて まくらに される');
  if (s.food < 4) l.push('🍞 パン不足。王さまの おやつも カット');
  if (s.wood > 35) l.push('🪵 木が あまって つみ木大会 ひらかれる');
  if (s.happy > 85) l.push('😊 みんな ごきげん。なぜか おどりだす');
  if (s.happy < 35) l.push('😠 「神さま ちゃんと 見て」との 声');
  if (villagers.filter((x) => x.task === 'slack').length >= 2) l.push('😴 さぼりが はやっている もよう');
  if (count('tavern')) l.push('🍺 さかば、こんやも まんいん');
  if (count('tower')) l.push('💂 みはり台、ながめが よいと ひょうばん');
  if (l.length) news(pick(l));
}
function simulate(dt) {
  state.time += dt; state.elapsed += dt;
  state.quakeCool -= dt;
  if (state.quakeT > 0) { state.quakeT -= dt; const k = Math.max(0, state.quakeT / 3.2) * 0.006; shakeG.position.set(rand(-k, k), rand(-k, k) * 0.6, rand(-k, k)); if (state.quakeT <= 0) shakeG.position.set(0, 0, 0); }
  for (const b of buildings) b.update(dt);
  for (const v of villagers) v.update(dt);
  for (const a of animals) a.update(dt);
  if (king) king.update(dt);
  if (fox) fox.update(dt);
  for (const t of trees) if (t.wob > 0) { t.wob -= dt; t.g.rotation.z = Math.sin(t.wob * 30) * 0.12 * Math.max(0, t.wob); }
  foxT -= dt; if (foxT <= 0) { foxT = rand(50, 85); if (!fox && state.food >= 3) fox = new Fox(); }
  hungerT -= dt;
  if (hungerT <= 0) {
    hungerT = 28; const need = Math.ceil(villagers.length / 2);
    if (state.food >= need) gain({ food: -need, happy: 1 });
    else { gain({ food: -state.food, happy: -5 }); const v = pick(villagers); if (v && v.st !== 'held') v.flash('😫 はらぺこ…', 2.5, 'a'); news('😫 パンが ない！ みんな はらぺこ'); }
  }
  damageT -= dt; if (damageT <= 0) { damageT = 20; const n = buildings.filter((b) => b.damaged).length; if (n) gain({ happy: -n }); }
  flavorT -= dt; if (flavorT <= 0) { flavorT = rand(26, 40); flavor(); }
  if (state.quakeMode === 'auto') { autoQuakeT -= dt; if (autoQuakeT <= 0) { autoQuakeT = rand(80, 140); quake(0.8); } }
  saveT -= dt; if (saveT <= 0) { saveT = 10; saveGame(); boardDirty = true; }
  checkQuest();
  if (state.len > 0 && !state.finished && state.elapsed >= state.len) finishDay();
}

// ───────────────────────── day → night, board, HUD, end of day
const SKY = [[0, 0xc9e6ff], [0.07, 0x9fd4ff], [0.62, 0x8ecbff], [0.84, 0xff9e6b], [1, 0x27306a]].map(([t, c]) => [t, new THREE.Color(c)]);
function dayT() { return state.len > 0 ? clamp(state.elapsed / state.len, 0, 1) : (state.elapsed % 1200) / 1200 * 0.8; }
function updateSky() {
  const t = dayT(); let i = 0; while (i < SKY.length - 2 && t > SKY[i + 1][0]) i++;
  const [t0, c0] = SKY[i], [t1, c1] = SKY[i + 1];
  skyColor.copy(c0).lerp(c1, clamp((t - t0) / (t1 - t0), 0, 1));
  const night = clamp((t - 0.84) / 0.16, 0, 1);
  hemi.intensity = 1.7 - night * 0.75; sun.intensity = 2.0 - night * 1.5;
  sun.position.set(Math.cos(t * Math.PI) * 1.2, 0.5 + Math.sin(t * Math.PI) * 1.0, 0.8);
}
function title() {
  const sc = buildings.length * 10 + villagers.length * 5 + state.stats.quests * 15 + state.gold + state.food * 0.5 + state.happy * 0.3;
  return sc < 70 ? 'ちいさな 村' : sc < 150 ? 'にぎやかな 町' : sc < 250 ? 'りっぱな 王国' : 'でんせつの 王国';
}
function fmtTime() {
  if (state.len <= 0) return '⏳ のんびり';
  const r = Math.max(0, state.len - state.elapsed);
  return state.finished ? '🌙 一日の おわり' : `⏳ のこり ${Math.floor(r / 60)}:${String(Math.floor(r % 60)).padStart(2, '0')}`;
}
function drawBoard() {
  boardDirty = false;
  const c = boardCanvas.getContext('2d'), W = 1100, H = 380, s = state;
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#fff8e7'; c.strokeStyle = '#3a2a1a'; c.lineWidth = 8;
  c.beginPath(); c.roundRect(6, 6, W - 12, H - 12, 34); c.fill(); c.stroke();
  c.fillStyle = '#3a2a1a'; c.textBaseline = 'middle'; c.textAlign = 'left';
  const res = `🪵 ${s.wood}   🍞 ${s.food}   💰 ${s.gold}   ${s.happy >= 70 ? '😊' : s.happy >= 40 ? '😐' : '😠'} ${s.happy}%   👥 ${villagers.length}`;
  if (s.finished && s.showSummary) {
    c.textAlign = 'center';
    c.font = '700 62px ' + FONT; c.fillText(`🌙 きょうの 称号：${title()}`, W / 2, 76);
    c.font = '700 44px ' + FONT; c.fillText(res, W / 2, 160);
    c.fillText(`🏠 建物 ${buildings.length}   👑 おふれ ${s.stats.quests}   🦊 追い払い ${s.stats.fox}`, W / 2, 232);
    c.fillText(`😴 起こした ${s.stats.woke}   🫨 ゆれ ${s.stats.quakes}   🔨 修理 ${s.stats.fixed}`, W / 2, 304);
  } else {
    c.font = '700 44px ' + FONT; c.fillText(res, 40, 70, 740);
    c.textAlign = 'right'; c.font = '700 34px ' + FONT; c.fillText(fmtTime(), W - 40, 70); c.textAlign = 'left';
    c.fillStyle = '#ffe28a'; c.beginPath(); c.roundRect(28, 118, W - 56, 86, 22); c.fill();
    c.fillStyle = '#3a2a1a'; c.font = '700 48px ' + FONT; c.fillText(`👑 おふれ：${quest ? quest.t : ''}`, 46, 163, W - 92);
    c.font = '700 26px ' + FONT; c.fillStyle = '#a0703a'; c.fillText('王国かわら版', 44, 236);
    c.fillStyle = '#3a2a1a'; c.font = '700 44px ' + FONT; c.fillText(s.news[0] || '', 44, 288, W - 88);
    c.fillStyle = '#9a8468'; c.font = '700 30px ' + FONT; c.fillText(s.news[1] || '', 44, 342, W - 88);
  }
  boardTex.needsUpdate = true;
  $('hudRes').textContent = res; $('hudTime').textContent = fmtTime();
  $('hudKing').textContent = `👑 おふれ：${quest ? quest.t : ''}`; $('hudNews').textContent = `📰 ${s.news[0] || ''}`;
}
function finishDay() {
  state.finished = true; state.showSummary = true; boardDirty = true; saveGame();
  sfx.fanfare(); news(`🌙 一日の おわり。称号は「${title()}」`);
  for (let i = 0; i < 10; i++) setTimeout(() => puff(pick(['🎆', '🎇', '✨', '🎉']), new V3(rand(-10, 10), rand(2, 7), rand(-10, 6)), 2.6, 2, 1.8), i * 260);
  for (const v of villagers) if (v.st !== 'held') v.flash(pick(['🎆 たまや〜！', '😊 いい 一日だった', '🥱 ねむい…']), 4);
  setTimeout(() => { state.showSummary = false; boardDirty = true; }, 30000);
  if (!renderer.xr.isPresenting) {
    const s = state.stats;
    $('endTitle').textContent = `🌙 ${title()}`;
    $('endLead').textContent = '王国の 一日が おわりました。きょうの 王国史：';
    $('endTable').innerHTML = [['👥 住民', villagers.length], ['🏠 建物', buildings.length], ['🪵 木 / 🍞 パン / 💰 ゴールド', `${state.wood} / ${state.food} / ${state.gold}`], ['😊 ごきげん', state.happy + '%'],
      ['👑 かなえた おふれ', s.quests], ['🦊 追い払った キツネ', s.fox], ['🍞 ぬすまれた パン', s.stolen], ['😴 起こした さぼり', s.woke], ['🫨 ゆれ / 🔨 修理', `${s.quakes} / ${s.fixed}`]]
      .map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
    $('end').style.display = 'flex';
  }
}

// ───────────────────────── pointers: mouse/touch ray, VR pinch points
const raycaster = new THREE.Raycaster(), invK = new THREE.Matrix4();
function makePointer(mode) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 6, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }));
  ring.rotation.x = Math.PI / 2; ring.visible = false; ring.renderOrder = 4; kingdom.add(ring);
  return { mode, active: false, down: false, was: false, held: null, hover: null, ndc: new THREE.Vector2(), lo: new V3(), ld: new V3(), lpos: new V3(), wpos: new V3(), last: new V3(), ring, ringOk: true, orbit: false };
}
const mouse = makePointer('ray'), hands = [makePointer('point'), makePointer('point')];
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
      const d2 = ox * ox + oy * oy + oz * oz - t * t, R = e.grabR + 0.25;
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
function pointerFrame(p) {
  if (!p.active) { if (p.held) { p.held.onDrop?.(p, p.last); p.held = null; } p.ring.visible = false; p.was = false; return; }
  if (p.mode === 'ray') { raycaster.setFromCamera(p.ndc, camera); p.lo.copy(raycaster.ray.origin).applyMatrix4(invK); p.ld.copy(raycaster.ray.direction).transformDirection(invK); }
  else p.lpos.copy(p.wpos).applyMatrix4(invK);
  const justDown = p.down && !p.was; p.was = p.down;
  if (!p.held) {
    p.hover = state.started ? pickEnt(p) : null;
    if (justDown) {
      if (p.hover) { p.ringOk = true; dragPos(p); if (p.hover.onGrab(p) !== false) p.held = p.hover; }
      else if (p.mode === 'ray') p.orbit = true;
    }
  }
  if (p.held) {
    const lp = dragPos(p);
    p.held.onDrag?.(p, lp);
    if (!p.down) { p.held.onDrop?.(p, lp); p.held = null; }
  }
  if (!p.down) p.orbit = false;
  const tgt = p.held || p.hover;
  p.ring.visible = !!tgt && !(p.mode === 'ray' && !p.held && p.touch);
  if (tgt) {
    const dragging = p.held && (p.held instanceof Building || p.held instanceof PaletteItem);
    p.ring.position.set(dragging ? p.last.x : tgt.pos.x, 0.12, dragging ? p.last.z : tgt.pos.z);
    p.ring.scale.setScalar(tgt.def ? tgt.def.r : tgt.grabR);
    p.ring.material.color.set(p.held ? (p.ringOk ? 0x4caf6a : 0xe2574c) : 0xffffff);
    if (tgt instanceof PaletteItem && !p.held) p.ring.position.y = -0.2;
  }
}
const cv = renderer.domElement;
function setNdc(e) { mouse.ndc.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); }
cv.addEventListener('pointerdown', (e) => { if (renderer.xr.isPresenting) return; cv.setPointerCapture(e.pointerId); setNdc(e); mouse.active = true; mouse.down = true; mouse.touch = e.pointerType === 'touch'; mouse.px = e.clientX; mouse.py = e.clientY; });
cv.addEventListener('pointermove', (e) => {
  if (renderer.xr.isPresenting) return;
  setNdc(e); mouse.active = true;
  if (mouse.orbit) { orbit.az -= (e.clientX - mouse.px) * 0.006; orbit.el = clamp(orbit.el + (e.clientY - mouse.py) * 0.005, 0.25, 1.45); }
  mouse.px = e.clientX; mouse.py = e.clientY;
});
const up = () => { mouse.down = false; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { e.preventDefault(); orbit.dist = clamp(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 0.3, 2.8); }, { passive: false });
window.addEventListener('keydown', (e) => { if (e.key === 'q' && state.started) quake(1); });
$('quakeBtn').addEventListener('click', () => quake(1));

// ───────────────────────── XR: hands (pinch) and controllers (trigger / grip)
const xr = { mode: null, placeIn: 0, sel: [false, false], hand: [], ctrl: [], cur: [], headPrev: new V3(), headVel: new V3(), shake: 0, hasPrev: false };
const dotGeo = new THREE.SphereGeometry(0.0055, 8, 6), dotMat = new THREE.MeshBasicMaterial({ color: 0xfff1d0 });
for (let i = 0; i < 2; i++) {
  const hand = renderer.xr.getHand(i), ctrl = renderer.xr.getController(i);
  scene.add(hand, ctrl); xr.hand.push(hand); xr.ctrl.push(ctrl);
  for (const [a, b] of [['selectstart', true], ['selectend', false], ['squeezestart', true], ['squeezeend', false]]) ctrl.addEventListener(a, () => { xr.sel[i] = b; });
  ctrl.addEventListener('disconnected', () => { xr.sel[i] = false; });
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
    // the flag moves the whole island
  }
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
  if (tmpB.lengthSq() < 1e-4) tmpB.set(0, 0, -1); tmpB.normalize();
  root.position.copy(tmpA).addScaledVector(tmpB, SHELF_R * S + 0.19); root.position.y = tmpA.y - 0.40;
  root.rotation.y = Math.atan2(-tmpB.x, -tmpB.z);
}
class Flag extends Ent {
  constructor() {
    super();
    this.g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 6), flat(0x8a5a2b)); pole.position.y = 1.5;
    const cloth = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.5, 3), flat(0xe2574c)); cloth.rotation.z = -Math.PI / 2; cloth.position.set(0.75, 2.5, 0);
    this.g.add(pole, cloth); this.g.position.set(15.5, 0, 14.5); this.pos = this.g.position; this.grabR = 1.3; this.grabY = 2.2;
    const tag = makeSprite(1.0); setSprite(tag, '🚩 島を うごかす', 'l'); tag.position.y = 3.3; this.g.add(tag);
    kingdom.add(this.g); this.g.visible = false;
  }
  canGrab() { return this.g.visible; }
  onGrab(p) { this.off = root.position.clone().sub(p.wpos); sfx.grab(); }
  onDrag(p) { root.position.copy(p.wpos).add(this.off); }
}
let flag = null;
async function startXR(mode) {
  const session = await navigator.xr.requestSession(mode, { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] });
  renderer.xr.setReferenceSpaceType('local-floor');
  await renderer.xr.setSession(session);
  xr.mode = mode; xr.placeIn = 25; xr.hasPrev = false; xr.shake = 0;
  document.body.classList.add('xr');
  scene.background = mode === 'immersive-ar' ? null : skyColor;
  table.visible = mode !== 'immersive-ar'; flag.g.visible = true;
  root.position.set(0, 0.8, -0.5);
  session.addEventListener('end', () => {
    document.body.classList.remove('xr'); xr.mode = null; scene.background = skyColor; table.visible = true; flag.g.visible = false;
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); kingdom.scale.setScalar(S = 0.0165);
    for (const p of hands) { p.active = false; p.down = false; } for (const c of xr.cur) c.visible = false;
    fitCamera(); $('start').style.display = 'flex'; state.started = false; saveGame();
  });
}

// ───────────────────────── start / loop
function radio(name) { return document.querySelector(`input[name="${name}"]:checked`).value; }
function begin(inXR) {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* silent */ } } else actx.resume();
  state.len = +radio('len') * 60; state.quakeMode = radio('quake');
  S = inXR ? +radio('size') : 0.0165; kingdom.scale.setScalar(S);
  const save = $('chkNew').checked ? null : loadSave();
  if (!save) Object.assign(state, { wood: 12, food: 10, gold: 5, happy: 70, questIdx: 0, stats: { fox: 0, stolen: 0, woke: 0, quests: 0, quakes: 0, fixed: 0 } });
  Object.assign(state, { elapsed: 0, finished: false, showSummary: false, started: true, quakeT: 0, quakeCool: 12, news: [save ? '☀️ あたらしい 朝。王国は きょうも へいわ' : '☀️ 王国、ひっそりと はじまる'] });
  foxT = rand(40, 60); hungerT = 28; flavorT = 22; autoQuakeT = rand(70, 120);
  buildWorld(save);
  $('chkNew').checked = false; $('saveRow').style.display = '';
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
$('btnScreen').addEventListener('click', () => begin(false));
$('btnVR').addEventListener('click', async () => { try { begin(true); await startXR('immersive-vr'); } catch (e) { console.warn(e); alert('VR を はじめられませんでした：' + e.message); S = 0.0165; kingdom.scale.setScalar(S); } });
$('btnAR').addEventListener('click', async () => { try { begin(true); await startXR('immersive-ar'); } catch (e) { console.warn(e); alert('MR を はじめられませんでした：' + e.message); S = 0.0165; kingdom.scale.setScalar(S); } });
$('btnContinue').addEventListener('click', () => { $('end').style.display = 'none'; });
$('btnAgain').addEventListener('click', () => { $('end').style.display = 'none'; state.started = false; document.body.classList.remove('playing'); $('start').style.display = 'flex'; });
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });

let lastT = performance.now();
let boardT = 0;
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min((now - lastT) / 1000, 0.1); lastT = now;
  const inXR = renderer.xr.isPresenting;
  if (!inXR) { if (!state.started) orbit.az += dt * 0.08; placeCamera(); }
  root.updateMatrixWorld(true); invK.copy(kingdom.matrixWorld).invert();
  if (inXR) { xrFrame(dt); mouse.active = false; }
  pointerFrame(mouse); pointerFrame(hands[0]); pointerFrame(hands[1]);
  if (state.started && !document.hidden) simulate(dt);
  else { for (const v of villagers) v.tick(dt); if (king) king.tick(dt); for (const a of animals) a.tick(dt); }
  for (const p of palette) p.update();
  updateParts(dt); updateSky();
  boardT -= dt; if (boardT <= 0 && (boardDirty || state.len > 0)) { boardT = 0.5; drawBoard(); }
  renderer.render(scene, camera);
});

// ───────────────────────── boot
const palette = [];
(async function boot() {
  const bar = document.querySelector('#loadbar i');
  try { await loadModels((f) => { bar.style.width = (f * 100).toFixed(0) + '%'; }); }
  catch (e) { console.error(e); document.querySelector('#loadbar').outerHTML = '<p style="color:#b00020;font-weight:700">モデルを 読みこめませんでした。通信を たしかめて、もう一度 ひらいて ください。</p>'; return; }
  const types = Object.keys(BUILD);
  types.forEach((t, i) => { const a = (i / (types.length - 1) - 0.5) * 2.0; palette.push(new PaletteItem(t, new V3(Math.sin(a) * SHELF_R, -0.25, Math.cos(a) * SHELF_R))); });
  flag = new Flag();
  buildWorld(null); // a quiet preview behind the title card
  for (const v of villagers) v.say('');
  $('loadbar').style.display = 'none';
  $('btnScreen').disabled = false;
  if (loadSave()) $('saveRow').style.display = '';
  if (navigator.xr) {
    navigator.xr.isSessionSupported('immersive-vr').then((ok) => { $('btnVR').disabled = !ok; }).catch(() => {});
    navigator.xr.isSessionSupported('immersive-ar').then((ok) => { $('btnAR').disabled = !ok; }).catch(() => {});
  }
  window.TK = { cam: camera, state, quake, spawnFox: () => { if (!fox) fox = new Fox(); }, finishDay, buildings, villagers, addBuilding, gain, ents, hands, mouse, orbit };
})();
