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
import { Herd, Bits, Glows, U, shapes, actors, bake, bakeModel, mergeSkins, dress, toy } from './actors.js';
import { SEA_Y, coast, radiusAt, rho, angleOf, cliffAt, N as COAST, basin, Island, Sea, Basin, Ground, streets, Sky, SEASONS } from './land.js';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V3 = THREE.Vector3;
const FONT = '"Zen Maru Gothic","Hiragino Maru Gothic ProN","Noto Sans JP","Hiragino Sans","IPAPGothic",system-ui,sans-serif,"Noto Color Emoji"';
const HX0 = 18, HZ0 = 14;                 // half the size of our land at land level 0 (+z is the player's side)
let HX = HX0, HZ = HZ0;                   // … and now: it grows (and is sometimes bitten off) with state.land and state.bites
const LAND_STEP = 0.14, LAND_MIN = -3, LAND_MAX = 6; // a new kingdom starts on an islet (-3); each level adds 14 % of level 0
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
renderer.shadowMap.type = THREE.PCFShadowMap;
$('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const FOV = 36;
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.02, 90);

const root = new THREE.Group();      // where the diorama sits in the room
const shakeG = new THREE.Group();    // quake jitter
const lapG = new THREE.Group();      // keeps the near shore at the same distance from you while the land grows
const kingdom = new THREE.Group();   // scaled world
let S0 = 0.0165, S = S0;             // S0: the size you chose. S: metres per kingdom unit right now
const view = { zoom: 1 };            // VR / MR zoom (the screen zooms with its camera instead)
let landNow = 1, uiK = 1;            // the land's size factor right now (eases toward landF(state.land)); bubbles keep their size on your lap
let sunK = 1;
// The land really gets bigger on your lap (from 45 cm across to 79 cm at the middle size) and the people a little smaller.
const air = () => Math.pow(landNow, landNow < 1 ? 0.3 : 0.66); // kingdom units per level-0 unit of lap: things in the sky keep their size with it
root.add(shakeG); shakeG.add(lapG); lapG.add(kingdom); scene.add(root);
function fitScale() {
  S = S0 * view.zoom / air(); kingdom.scale.setScalar(S);
  lapG.position.z = HZ0 * S0 - HZ0 * landNow * S0 / air();
  uiK = air() / Math.pow(view.zoom, 0.6);
}

const hemi = new THREE.HemisphereLight(0xffffff, 0x9a8f7a, 1.6);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.0012;
root.add(sun, sun.target); scene.add(hemi);
const reach = { back: 3, sig: '' };       // how far the sea goes on behind our island (it opens when Tonaria appears)
function fitShadow() {
  const k = S0 / air() * Math.max(1, view.zoom), hz = HZ0 * landNow, back = hz + reach.back, e = Math.max(HX0 * landNow + 5, (hz + back) / 2 + 4) * k, c = sun.shadow.camera;
  sunK = Math.max(1, e / (31 * 0.0165));
  c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 0.05; c.far = 4 * sunK; c.updateProjectionMatrix();
  sun.target.position.set(0, 0, lapG.position.z + (hz - back) / 2 * k);
}

// The screen's camera. dist = the distance that shows the whole island (fit) × your zoom (z); fit follows the land slowly,
// so you first see the island push outward and then the camera steps back.
const orbit = { az: 0, el: 0.5, dist: 1.2, fit: 1.2, z: 1, tx: 0, tz: 0 }; // tx, tz: where the screen camera looks (pan)
const EL = () => (window.innerWidth < window.innerHeight ? 0.86 : 0.46);
const camT = new V3(); let demo = false; // demo: the kingdom behind the title
function wantFit() {
  const a = window.innerWidth / window.innerHeight, t = Math.tan(FOV * Math.PI / 360), k = S0 / air(), tall = a < 1, hx = HX0 * landNow + (tall ? 1.4 : 3.2), hz = HZ0 * landNow;
  // (on a phone held upright a big island may run past the sides: the town stays big, 全体 and two fingers show the rest)
  const deep = (hz * 2 + reach.back * 0.75) * 0.5 * Math.sin(EL()) + 3.5, open = state.started ? 1.05 : 0.9;
  return Math.max(hx * k / (t * a * (tall ? 0.97 + 0.28 * clamp((landNow - 0.9) / 0.5, 0, 1) : 0.92)), deep * k / (t * (state.land < 0 ? 0.92 : 0.82))) * open + hz * k * 0.5;
}
function placeCamera() {
  const k = S0 / air();
  orbit.dist = orbit.fit * orbit.z;
  camT.set(orbit.tx, 0.02, lapG.position.z - reach.back * 0.12 * k + orbit.tz);
  camera.position.set(camT.x + orbit.dist * Math.sin(orbit.az) * Math.cos(orbit.el), camT.y + orbit.dist * Math.sin(orbit.el), camT.z + orbit.dist * Math.cos(orbit.az) * Math.cos(orbit.el));
  camT.y += orbit.dist * (demo ? 0.1 : 0); camera.lookAt(camT); // a little above the island, so the sky is in the picture
}
function fitCamera() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h; camera.fov = FOV;
  // behind the title the kingdom stands beside the card (wide screens) or above it (phones)
  if (!state.started && !renderer.xr.isPresenting) { if (w > h * 1.15) camera.setViewOffset(w, h, -w * 0.19, 0, w, h); else camera.setViewOffset(w, h, 0, h * 0.21, w, h); } else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', () => { if (!renderer.xr.isPresenting) { fitCamera(); orbit.fit = wantFit(); } });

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
  s.userData.hh = h || s.userData.h;
  if (s.userData.text !== style + text) { const o = textTex(text, style); s.material.map = o.tex; s.material.needsUpdate = true; s.userData.asp = o.aspect; s.userData.text = style + text; }
  s.visible = true; sizeSprite(s);
}
function sizeSprite(s) { const h = s.userData.hh * (s.userData.fixed ? 1 : uiK * screenK); s.scale.set(h * s.userData.asp, h, 1); }
let screenK = 1; // on the screen, bubbles grow slower than the town when you zoom in
// floating emoji / text particles
const parts = [];
for (let i = 0; i < 40; i++) { const s = makeSprite(1.4); s.userData.life = 0; kingdom.add(s); parts.push(s); }
function puff(text, pos, h = 1.3, rise = 2.6, life = 1.2, style = 'n') {
  const s = parts.find((p) => p.userData.life <= 0) || parts[0];
  s.userData.text = '';
  setSprite(s, text, style, h);
  s.position.set(pos.x + rand(-0.4, 0.4), (pos.y || 0) + 2.4, pos.z + rand(-0.4, 0.4));
  s.userData.life = s.userData.max = life; s.userData.rise = rise * uiK; s.material.opacity = 1;
}
function updateParts(dt) {
  for (const s of parts) {
    if (s.userData.life <= 0) continue;
    s.userData.life -= dt; s.position.y += s.userData.rise * dt; sizeSprite(s);
    s.material.opacity = clamp(s.userData.life / s.userData.max * 2, 0, 1);
    if (s.userData.life <= 0) s.visible = false;
  }
}
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const bits = new Bits(kingdom), glows = new Glows(kingdom, glowTex);

// ───────────────────────── models
const MODELS = ['cottage', 'thatched_cottage', 'tavern', 'smithy', 'windmill', 'market_stall', 'chapel', 'watchtower', 'well', 'pine', 'rock_a',
  'sheep', 'fox', 'char_smith', 'char_merchant', 'char_townswoman', 'char_boy', 'char_guard', 'char_knight', 'char_herbalist'];
const lib = {};
async function loadModels(onStep) {
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(MODELS.map(async (k) => {
    const g = await loader.loadAsync(`models/${k}.glb`);
    if (g.animations.length) mergeSkins(g, { head: k.startsWith('char_') ? 1.7 : 1.25, bright: 1.12 });
    g.scene.updateMatrixWorld(true);
    g.box = new THREE.Box3().setFromObject(g.scene);
    lib[k] = g;
    onStep(++done / MODELS.length);
  }));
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

// ───────────────────────── the place: two islands in a wooden basin of sea, up in the sky
const flat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const ground = new Ground(40, 1024), rivalGround = new Ground(20, 512);
const makeLand = (parent, map, seed, tones) => ({ seed, rule: new Float32Array(COAST), now: new Float32Array(COAST), old: new Float32Array(COAST), fresh: 0, island: new Island(parent, map, { seed, tones }), moving: true });
const puffGeo = bake([[1.3, 0, 0, 0], [0.95, 1.25, -0.2, 0.2], [1.0, -1.25, -0.25, -0.1], [0.85, 0.3, 0.55, -0.3], [0.6, 2.05, -0.4, 0], [0.55, -2.1, -0.45, 0.1]].map(([r, x, y, z]) => [new THREE.IcosahedronGeometry(r, r > 0.98 ? 2 : 1), 0xffffff, [x, y, z], [0, 0, 0], 1, { smooth: true }]));
const ours = makeLand(kingdom, ground, 0), sea = new Sea(kingdom), tub = new Basin(kingdom), sky = new Sky(scene, puffGeo);
const herd = new Herd(kingdom);
const season = () => SEASONS[(state.day - 1 + 400) % 4];
let mapDirty = true, mapT = 0, coastT = 0;
// campfire in the plaza (the kingdom starts as a camp); a fountain takes its place in a town
const campfire = new THREE.Group();
{ campfire.add(toy([[new THREE.CylinderGeometry(0.55, 0.7, 0.3, 6), 0x6b4423, [0, 0.15, 0]], ...[0, 1, 2, 3, 4, 5].map((i) => [new THREE.IcosahedronGeometry(0.2, 0), 0x9a9184, [Math.cos(i * 1.05) * 0.85, 0.1, Math.sin(i * 1.05) * 0.85]])]));
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.0, 5), new THREE.MeshBasicMaterial({ color: 0xff9a2e })); flame.position.y = 0.8; campfire.userData.flame = flame; campfire.add(flame);
  campfire.position.set(0, 0, 1.5); kingdom.add(campfire); }
const fountain = new THREE.Object3D(); fountain.position.set(0, 0, 1.5); fountain.visible = false;
const pier = new THREE.Object3D(); pier.visible = false; // where boats tie up
const statue = new THREE.Object3D(); statue.position.set(0, 0, -2.7); statue.visible = false; // the hand of God: grows with ✨ faith
// the first wheat field, beside the first windmill (later mills bring their own)
const wheat = { position: new V3(14, 0, 10.5), r: 2.5, visible: false, dry: false };

const rivalG = new THREE.Group(); rivalG.position.set(0, -9, -HZ - 4.5 - RHZ); rivalG.visible = false; kingdom.add(rivalG);
const theirs = makeLand(rivalG, rivalGround, 2.3, { edge: 0xc9c48a, sand: 0xf3dcc0, wet: 0xdcbfa0, rock: 0xa68fa6, rock2: 0x7f6c88 }); // Tonaria, the land of lavender
const LAVENDER = { grass: '#b7c274', light: '#cbb2ea', dark: '#a78ad4', flowers: ['#8a5fd0', '#ffffff', '#c79bf2'] };
const bridge = new THREE.Group(); kingdom.add(bridge);
for (let i = 0; i < 9; i++) { const p = new THREE.Object3D(); p.visible = false; bridge.add(p); }
const fog = new THREE.Group(); // the bank of cloud that hides Tonaria until chapter 3
{ const m = new THREE.InstancedMesh(puffGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x33383c, transparent: true }), 12), M = new THREE.Matrix4(); for (let i = 0; i < 12; i++) m.setMatrixAt(i, M.makeScale(1.5 + (i % 3) * 0.5, 1.1 + (i % 2) * 0.4, 1.3).setPosition((i - 5.5) * 2.3, (i % 3) * 0.7 - 0.2, (i % 2) * 1.8)); m.frustumCulled = false; fog.add(m); fog.userData = { m, away: 0 }; kingdom.add(fog); }
const rocks = [[2.02, 1.7], [1.16, 1.0], [2.95, 2.0], [0.16, 1.5], [-0.95, 1.9], [3.5, 1.2]].map(([a, w]) => ({ a, w, o: new THREE.Object3D() })); // boulders in the shallows
const rivalK = () => 1 + 0.09 * rivalMore.length;

// ── the rules' coast: where people can walk and build
const inField = (x, z, m = 0) => Math.hypot(x, z) <= radiusAt(ours.rule, angleOf(x, z)) - m;
function clampIn(v, m = 1) { const d = Math.hypot(v.x, v.z), r = radiusAt(ours.rule, angleOf(v.x, v.z)) - m; if (d > r && d > 0.01) { v.x *= r / d; v.z *= r / d; } return v; }
const shoreP = (a, m = 0) => { const r = radiusAt(ours.rule, a) - m; return new V3(Math.cos(a) * r, 0, Math.sin(a) * r); };
function shoreZ(x, side = 1) { let z = HZ * side; for (let i = 0; i < 5; i++) { const r = radiusAt(ours.rule, angleOf(x, z)); z = side * Math.sqrt(Math.max(1, r * r - x * x)); } return z; }
function recoast() {
  const keep = buildings.map((b) => [b.pos.x, b.pos.z, b.r]); for (const m of monuments) keep.push([m.pos.x, m.pos.z, m.r]); if (wheat.visible) keep.push([wheat.position.x, wheat.position.z, wheat.r]);
  coast(ours.rule, HX, HZ, { bites: state.bites, keep }); ours.moving = true;
}
function recoastRival() { const k = rivalK(); coast(theirs.rule, RHX * k, RHZ * k, { seed: 2.3, keep: [...rivalStuff, ...rivalMore].map((g) => [g.position.x, g.position.z, 1.7]) }); theirs.moving = true; }
const pierX = () => 4.6 * Math.min(1, HX / HX0);
const wonderSpot = (a, out = new V3()) => { const r = radiusAt(ours.now, a) + 4.4; return out.set(Math.cos(a) * r, 0, Math.sin(a) * r); };

// ── the picture eases toward the rules: land pushes out of the sea, is bitten off, and mends
function placeThings() {
  const hz = HZ0 * landNow, rk = rivalK();
  rivalG.position.z = -hz - 5.5 - RHZ * rk;
  const z0 = -radiusAt(ours.now, -Math.PI / 2) + 0.1, z1 = rivalG.position.z + radiusAt(theirs.now, Math.PI / 2) - 0.1, n = bridge.children.length;
  bridge.children.forEach((p, i) => { const k = (i + 0.5) / n; p.position.set(0, 0.02 + Math.sin(k * Math.PI) * 0.35, z0 + (z1 - z0) * k); p.scale.z = (z0 - z1) / n / 0.78; });
  { const x = pierX(); let z = HZ; for (let i = 0; i < 5; i++) { const r = radiusAt(ours.now, angleOf(x, z)); z = Math.sqrt(Math.max(1, r * r - x * x)); } pier.position.set(x, 0, z - 0.4); }
  for (const r of rocks) { const d = radiusAt(ours.now, r.a) + 2.0 - cliffAt(r.a) * 0.7; r.o.position.set(Math.cos(r.a) * d, -1.55, Math.sin(r.a) * d); }
  for (const w of wonders) { wonderSpot(w.def.at, w.base); w.isle.position.copy(w.base); w.walk.position.set(w.base.x * 0.915, -0.02, w.base.z * 0.915); w.walk.rotation.y = -w.def.at + Math.PI / 2; if (!w.fly) w.pos.copy(w.base); }
  fog.position.set(0, 0.6, -hz - 9); fitScale();
  const a = air(), hx = HX0 * landNow, tx = hx + 1 + Math.max(4.8 * a, wonders.length ? 6.3 : 0), zf = hz + 1 + Math.max(4.8 * a, wonders.length ? 5.6 : 0), zb = -hz - reach.back - 5;
  sea.shape(tx, (zf - zb) / 2, (zf + zb) / 2); tub.shape(tx, (zf - zb) / 2, (zf + zb) / 2);
  boardG.position.set(0, 0, lapG.position.z + (zb + 32) * S0 / air() - 0.04);
}
function sound() {
  const l = [{ tab: ours.now, x: 0, z: 0, seed: 0 }]; if (rivalG.visible && rivalG.position.y > -2.5) l.push({ tab: theirs.now, x: 0, z: rivalG.position.z, seed: 2.3 });
  for (const w of wonders) l.push({ r: 3.1, x: w.base.x, z: w.base.z });
  sea.soundings(l);
}
let frameN = 0;
function easeWorld(dt, now) {
  frameN++;
  const tf = landF(state.land), tb = state.rival ? 6 + RHZ * 2 * rivalK() + 2.5 : 4; let busy = false;
  if (Math.abs(landNow - tf) > 1e-4) { landNow = now ? tf : Math.abs(tf - landNow) < 0.003 ? tf : landNow + (tf - landNow) * Math.min(1, dt * 1.1); busy = true; }
  if (Math.abs(reach.back - tb) > 0.01) { reach.back = now ? tb : reach.back + (tb - reach.back) * Math.min(1, dt * 0.9); busy = true; }
  if (rivalG.userData.rise > 0) busy = true;
  for (const L of [ours, theirs]) {
    if (!L.moving && L.fresh <= 0) continue;
    let m = 0; if (L.moving) for (let i = 0; i < COAST; i++) { const d = L.rule[i] - L.now[i]; L.now[i] += now ? d : d * Math.min(1, dt * (1.3 + 0.7 * Math.sin(i * 0.31 + state.day))); m = Math.max(m, Math.abs(d)); }
    if (L.moving && m < 0.02) { L.now.set(L.rule); L.moving = false; }
    if (now) L.fresh = 0; else if (L.fresh > 0) L.fresh = Math.max(0, L.fresh - dt / 16);
    if (L.moving || now) busy = true;
    if (busy || L.fresh <= 0 || frameN % 5 === 0) L.island.update(L.now, L.old, L.fresh > 0 ? Math.min(1, L.fresh * 1.4) : 0);
  }
  if (busy || now) { placeThings(); if (now || frameN % 3 === 0 || !ours.moving) { sound(); fitShadow(); } seaT = 0.4; }
  else if (seaT > 0) { seaT -= dt; if (seaT <= 0) { sound(); fitShadow(); } }
}
let seaT = 0;

// ── the town map: streets, fields, yards, lamps, flowers. Redrawn (at most every second or so) when something changed.
const lamps = [], decor = [], tufts = [];
const hash = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
function fields() { const l = []; if (wheat.visible) l.push([wheat.position.x, wheat.position.z, wheat.r, 0]); for (const b of buildings) if (b.ownField && b.done) l.push([b.pos.x, b.pos.z, 3.1, 1.75]); return l; }
function repaint() {
  mapDirty = false; mapT = 1.2;
  const se = season(), doors = buildings.map((b) => [b.pos.x + Math.sin(b.g.rotation.y) * b.def.r * 0.75, b.pos.z + Math.cos(b.g.rotation.y) * b.def.r * 0.75]);
  const roads = streets(doors, state.rival && state.storyIdx >= 8 ? [0, -radiusAt(ours.rule, -Math.PI / 2) + 0.2] : null), fl = fields();
  ground.paint({ season: se, era: state.era, roads, fields: fl.map(([x, z, r]) => [x, z, r, state.drought > 0]), houses: [...buildings.map((b) => [b.pos.x, b.pos.z, b.def.r, b.done]), ...monuments.map((m) => [m.pos.x, m.pos.z, m.r, true])] });
  ours.island.T.edge.set(se.edge); if (!ours.moving && ours.fresh <= 0) ours.island.update(ours.now, ours.old, 0);
  if (state.rival) rivalGround.paint({ season: LAVENDER, era: 1, roads: streets([...rivalStuff, ...rivalMore].map((g) => [g.position.x, g.position.z + 1.4]), [0, radiusAt(theirs.rule, Math.PI / 2) - 0.2]), houses: [...rivalStuff, ...rivalMore].map((g) => [g.position.x, g.position.z, 1.8, true]) });
  const lit = [];
  if (state.era >= 2) for (const [x0, z0, , , x1, z1] of roads) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); if (l < 3.2 || lit.length >= 26) continue; const p = [(x0 + x1) / 2 - dz / l * 1.15, (z0 + z1) / 2 + dx / l * 1.15]; if (inField(p[0], p[1], 0.8) && spotFree(p[0], p[1], -0.4) && lit.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 3)) lit.push(p); }
  settle(lamps, lit, 'lamp', (o, p) => { o.position.set(p[0], 0, p[1]); });
  const dec = []; for (let i = 0; i < 130 && dec.length < 74; i++) { const a = i * 2.39996, r = radiusAt(ours.rule, a) * Math.sqrt((i + 0.5) / 130) * 0.96, x = Math.cos(a) * r, z = Math.sin(a) * r; if (spotFree(x, z, 0.1) && fl.every((f) => Math.hypot(f[0] - x, f[1] - z) > f[2] + 0.5)) dec.push([x, z, i]); }
  settle(decor, dec, (p) => (p[2] % 4 ? 'flower' : 'bush'), (o, p, it) => { o.position.set(p[0], 0, p[1]); o.rotation.y = p[2]; o.scale.setScalar(0.8 + (p[2] % 5) * 0.12); it.color.set(p[2] % 4 ? se.flowers[p[2] % se.flowers.length] : se.leaves[p[2] % 2]); });
  const tu = []; for (const [x, z, r, r0] of fl) for (let i = 0; i < 46; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.6) / 46) * (r - 0.25); if (q > r0) tu.push([x + Math.cos(a) * q, z + Math.sin(a) * q, i]); }
  settle(tufts, tu, 'wheat', (o, p) => { o.position.set(p[0], 0, p[1]); o.rotation.y = p[2]; });
  paintWheat();
}
// keep a pool of instances in step with a list of places
function settle(pool, list, kind, put) {
  const kindOf = typeof kind === 'function' ? kind : () => kind;
  list.forEach((p, i) => { const k = kindOf(p); let it = pool[i]; if (!it || it.k.name !== k) { if (it) herd.drop(it); it = pool[i] = herd.add(k, new THREE.Object3D(), 0xffffff); } put(it.o, p, it); });
  while (pool.length > list.length) herd.drop(pool.pop());
  for (const it of pool) it.k.dirty = true;
}
let crop = 0.5; // how high the wheat stands: it ripens slowly and is cut at a good harvest
function paintWheat() { const se = season(); for (const it of tufts) { const c = state.drought > 0 ? 0xb59a62 : crop > 0.75 ? se.wheatRipe : se.wheat; it.color.set(c); it.o.scale.set(1.15, (0.45 + crop * 0.75) * (state.drought > 0 ? 0.6 : 1), 1.15); it.k.dirty = true; } }
// roofs: each age of the kingdom paints them anew, street by street
const ROOFS = [[], [], [0xd8663c, 0xc9502f, 0xe08a45, null, null], [0xd8663c, 0xc94a3a, 0xe6a23c, 0xb5483a], [0x3b6fc4, 0x4a86d8, 0xd8663c, 0xc23b4e, 0x3b6fc4], [0x3458b8, 0x7a4fc0, 0xc23b4e, 0x2f9c95, 0xe6a23c], [0xf0b429, 0x3458b8, 0xc2255c, 0x2f9c95, 0xf0b429]];
const roofOf = (b) => { const l = ROOFS[Math.min(state.era, 6)]; return l.length ? l[(hash(b.pos.x, b.pos.z) * 97 | 0) % l.length] : null; };
const TONARIA = [0x9a6ad8, 0xb07ae0, 0x7d55c4];

const spinners = new Set();
let sailPose = null;
// a model on an Object3D (windmills bring turning sails). Returns the things to drop again.
function wear(kind, o, color) {
  const l = [herd.add(kind, o, color)];
  if (kind === 'windmill') { const pivot = new THREE.Object3D(), spin = new THREE.Object3D(); pivot.position.copy(sailPose.p); pivot.quaternion.copy(sailPose.q); pivot.add(spin); o.add(pivot); spinners.add(spin); l.push(herd.add('sails', spin)); l.spin = spin; }
  return l;
}
function undress(l) { for (const it of l) herd.drop(it); if (l.spin) spinners.delete(l.spin); }
function setupKinds() {
  for (const k of ['cottage', 'windmill', 'well', 'market', 'smithy', 'tavern', 'tower', 'chapel']) { const d = BUILD[k]; herd.kind(d.model, bakeModel(lib[d.model], d.model, d.w, d.h, k === 'windmill' ? (o) => o.parent.name !== 'sails' : null), { max: 16 }); }
  herd.kind('thatched_cottage', bakeModel(lib.thatched_cottage, 'thatched_cottage', 3.7, 3.7), { max: 16 });
  { const g = lib.windmill, fit = herd.kinds.get('windmill').geo.userData; let sm; g.scene.traverse((o) => { if (o.isMesh && o.parent.name === 'sails') sm = o; });
    const m = new THREE.Matrix4().multiplyMatrices(fit.fit, sm.matrixWorld), p = new V3(), q = new THREE.Quaternion(), s = new V3(); m.decompose(p, q, s); sailPose = { p, q };
    herd.kind('sails', bake([[sm.geometry, null, [0, 0, 0], [0, 0, 0], s.x * 1.12]]), { max: 12 }); }
  herd.kind('castle', shapes.castle(bakeModel(lib.watchtower, 'watchtower', 3.6, 9.5)), { max: 1 });
  herd.kind('floorA', shapes.floor(3.2, 3.2), { max: 32 }); herd.kind('floorB', shapes.floor(3.3, 2.3), { max: 32 });
  herd.kind('pine', bakeModel(lib.pine, 'pine', 9, 3.2), { max: 32 }); herd.kinds.get('pine').geo.attributes.mask.array.forEach((v, i, a) => { if (i % 2 === 0) { const c = herd.kinds.get('pine').geo.attributes.color; if (c.getY(i / 2) > c.getX(i / 2) * 1.4) a[i] = 1; } });
  herd.kind('rock', bakeModel(lib.rock_a, 'rock_a', 1, 9), { max: 8 });
  for (const [k, max, cast, still] of [['roundTree', 32], ['bush', 24, false, true], ['flower', 64, false, true], ['wheat', 200, false, true], ['lamp', 26, true, true], ['pier', 1], ['lantern', 24, false], ['plank', 24], ['scaffold', 4], ['fountain', 1], ['hand', 1], ['lighthouse', 1], ['wheelLegs', 1], ['wheel', 1], ['gondola', 8], ['greatTree', 1], ['airship', 1]]) herd.kind(k, shapes[k](), { max, cast: cast !== false, still });
  herd.kind('isle', bake([[new THREE.CylinderGeometry(2.7, 2.9, 0.5, 14), 0xffffff, [0, -0.25, 0], [0, 0, 0], 1, { roof: 1 }], [new THREE.CylinderGeometry(2.95, 3.6, 1.4, 14), 0xf2dcae, [0, -1.0, 0]]]), { max: 4, cast: false });
  // people cast the shadow of a simple doll, not of their 4,000 triangles
  herd.kind('doll', bake([[new THREE.CylinderGeometry(0.3, 0.5, 1.9, 6), 0, [0, 0.95, 0]], [new THREE.IcosahedronGeometry(0.55, 1), 0, [0, 2.35, 0]], [new THREE.BoxGeometry(1.3, 0.3, 0.35), 0, [0, 1.55, 0]]]), { max: 40, receive: false, mat: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }) });
  herd.add('fountain', fountain); herd.add('pier', pier); herd.add('hand', statue, 0xd9d3c6);
  for (const p of bridge.children) herd.add('plank', p);
  for (const r of rocks) { r.o.scale.setScalar(r.w); r.o.rotation.y = r.a * 9; herd.add('rock', r.o); }
}

const boardCanvas = document.createElement('canvas'); boardCanvas.width = 1100; boardCanvas.height = 380;
const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace;
const board = new THREE.Mesh(new THREE.PlaneGeometry(33, 11.4), new THREE.MeshBasicMaterial({ map: boardTex, transparent: true }));
board.position.set(0, 13.5, -33); board.rotation.x = -0.25;
const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 12, 6), flat(0x8a5a2b)); postL.position.set(-13, 3, -34.4);
const postR = postL.clone(); postR.position.x = 13;
// The sign stands in the room (not in the scaled kingdom), so it keeps its size when the land grows or you zoom.
const boardG = new THREE.Group(); boardG.add(board, postL, postR); boardG.scale.setScalar(S0); root.add(boardG);
const banner = makeSprite(2.8); banner.position.set(0, 9, 0); banner.renderOrder = 7; kingdom.add(banner);
let bannerT = 0;
function showBanner(text, t = 4.5) { banner.position.y = 9.5 * uiK; setSprite(banner, text, 'c', 2.8); banner.material.opacity = 1; bannerT = t; }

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
  castle: { name: 'お城', model: 'castle', w: 8, h: 9.5, cost: { wood: 40, gold: 30 }, r: 5.2, work: 70, lots: [] },
};
// what the king wants next; the number is the chapter that unlocks it
const ORDER = [['cottage', 1], ['cottage', 1], ['windmill', 2], ['well', 2], ['market', 3], ['cottage', 3], ['smithy', 4], ['tower', 5], ['tavern', 5], ['cottage', 5], ['chapel', 7], ['cottage', 6], ['cottage', 7]];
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
  dance: { say: '💃', dur: 9, gain: { happy: 2 }, p: '🎵', done: ['😊 たのしい！', '🥳 もう いっきょく'] },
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
  pop: 3, land: LAND_MIN, era: 0, reclaim: null, wantType: null, sickT: 0, rainT: 0, rumble: 0, houseLv: 0,
  // the sea's bites out of the coast [angle, half width, depth, [[type, x, z] …houses it took]]; the big dreams come true so far, and the one in progress
  bites: [], wonders: 0, wonderP: null,
  // today's prayers and how many of them you answered; yesterday's thanks as today's luck
  deed: { asked: 0, done: 0 }, luck: 1,
  // できごと: how often each has happened (all days / today), the chronicle, Tonaria's extra buildings, monuments
  seen: {}, today: {}, chron: [], monuments: [],
};
const ents = [], buildings = [], villagers = [], trees = [], animals = [], intruders = [], rivalStuff = [], rivalMore = [], monuments = [], sites = [], wonders = [];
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
function spotFree(x, z, r) { return buildings.every((b) => Math.hypot(b.pos.x - x, b.pos.z - z) > b.r + r) && Math.hypot(x, z - 1.5) > 3.6 + r; }
function freeSpot(r = 1.2) {
  for (let i = 0; i < 40; i++) { const a = rand(0, 6.283), d = Math.sqrt(Math.random()) * (radiusAt(ours.rule, a) - 1.5), x = Math.cos(a) * d, z = Math.sin(a) * d; if (spotFree(x, z, r)) return new V3(x, 0, z); }
  return clampIn(new V3(rand(-3, 3), 0, rand(5, 13)));
}

// ───────────────────────── prayers: villagers ask, you may answer (or not)
function pray(key, text, who) {
  if (prayers.has(key)) return;
  const v = who || pick(villagers.filter((x) => x.st !== 'held' && x.st !== 'hang' && !x.prayKey));
  prayers.set(key, { text, who: v }); state.deed.asked++;
  if (v) { v.prayKey = key; v.say(`🙏 ${text}`, 'p', true); }
  log(`🙏 いのり：${text}`); sfx.ui(); boardDirty = true;
}
function answer(key, byGod, thanks) {
  const p = prayers.get(key);
  if (!p) return;
  prayers.delete(key); boardDirty = true;
  if (p.who && p.who.prayKey === key) { p.who.prayKey = null; p.who.say(TASKS[p.who.task] ? TASKS[p.who.task].say : ''); }
  if (byGod) {
    state.stats.miracles++; state.deed.done++; gain({ faith: 8, happy: 3 }); sfx.coin(); buzzAll(0.35, 90);
    const v = p.who && villagers.includes(p.who) ? p.who : pick(villagers);
    if (v && v.st !== 'held') { v.flash(thanks || pick(['✨ 神さま ありがとう！', '✨ きせきだ〜！', '🙌 神さまは 見ていた！']), 3, 'g'); sparkle(v.pos, 22); }
    log('✨ 神さまの おかげ！ 信仰 +8　🍀 運が よくなった');
  } else if (byGod === false) log('😮‍💨 村人たちが じぶんで なんとか した');
  else state.deed.asked--; // the rain or a wizard did it: nobody's prayer to answer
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
    this.g = new THREE.Group(); this.pos = this.g.position; this.pos.set(x, 0, z); this.h01 = hash(x, z); this.g.rotation.y = (this.h01 - 0.5) * 0.7;
    this.body = new THREE.Object3D(); this.top = new THREE.Object3D(); this.body.add(this.top); this.g.add(this.body);
    this.model = type === 'castle' ? 'castle' : type === 'cottage' && this.h01 < 0.5 ? 'thatched_cottage' : def.model;
    this.wear = wear(this.model, this.top, roofOf({ pos: this.pos })); this.floors = []; this.pole = null;
    this.ownField = type === 'windmill' && Math.hypot(x - 10, z - 7) > 1; if (this.ownField) this.r = 3.2; // a later windmill brings its own wheat field
    this.done = done; this.progress = done ? 1 : 0; this.damaged = 0; this.damagedAt = 0; this.fire = 0; this.fireT = 0; this.popT = 0; this.paintT = 0; this.smokeT = rand(0, 2); this.sink = 0;
    this.tag = makeSprite(1.3); this.g.add(this.tag);
    kingdom.add(this.g); buildings.push(this); this.storeys(); this.show(); mapDirty = true;
  }
  remove() { super.remove(); undress(this.wear); for (const f of this.floors) herd.drop(f); if (this.pole) herd.drop(this.pole); const i = buildings.indexOf(this); if (i >= 0) buildings.splice(i, 1); const s = sites.indexOf(this); if (s >= 0) sites.splice(s, 1); mapDirty = true; }
  get tall() { return this.def.h + this.floors.length * 1.5; }
  storeys() { // the town adds storeys to its houses when the land is full
    const n = this.type === 'cottage' && this.done ? clamp(state.houseLv - (this.h01 % 0.5 < 0.15 ? 1 : 0), 0, 4) : 0;
    while (this.floors.length < n) { const o = new THREE.Object3D(); o.position.y = this.floors.length * 1.5; this.body.add(o); this.floors.push(herd.add(this.model === 'cottage' ? 'floorA' : 'floorB', o)); }
    while (this.floors.length > n) herd.drop(this.floors.pop());
    this.top.position.y = n * 1.5;
  }
  repaint() { const c = roofOf(this); for (const it of this.wear) if (it.k.name === this.model) it.color = c == null ? null : new THREE.Color(c); }
  show() {
    this.body.scale.set(1, this.done ? 1 : 0.08 + 0.92 * this.progress, 1); this.tag.position.y = (this.done ? this.tall : this.def.h * 0.75) + 0.4;
    if (!this.done && !this.pole) { const o = new THREE.Object3D(); o.scale.set(this.def.r * 0.85, Math.min(2, this.def.h * 0.4), this.def.r * 0.85); this.g.add(o); this.pole = herd.add('scaffold', o); } else if (this.done && this.pole) { herd.drop(this.pole); this.pole = null; }
    if (!this.done) setSprite(this.tag, `🚧 ${this.def.name}`, 'l', 1.05);
    else if (this.fire) setSprite(this.tag, '🔥 かじだ！', 'a', 1.3);
    else if (this.damaged) setSprite(this.tag, '🔨 かたむいた', 'a', 1.3);
    else setSprite(this.tag, '');
  }
  spot() { return clampIn(new V3(this.pos.x + rand(-1.1, 1.1), 0, this.pos.z + this.def.r * 0.8 + rand(0.5, 1.1))); }
  canGrab() { return this.done && this.damaged > 0 && !this.fire; }
  onGrab() { // the god's finger straightens a tilted building: two pinches
    this.damaged--; sfx.fix(); dust(this.pos, 10, 0xe9d7b0); this.popT = 0.25;
    if (this.damaged === 0) this.fixed(true);
    return false;
  }
  fixed(byGod) { this.damaged = 0; this.g.rotation.z = 0; this.show(); state.stats.fixed++; puff('✨ なおった！', this.pos, 1.4, 2, 1.4, 'g'); sparkle(this.pos, 14); answer('fix' + this.id, byGod); }
  // byGod: true = your hand, false = the villagers managed, null = something else did it (rain, a wizard)
  damage() { if (!this.done || this.damaged) return; this.damaged = 2; this.damagedAt = state.time; this.g.rotation.z = pick([-0.2, 0.2]); this.show(); dust(this.pos, 16, 0xd8c49a); pray('fix' + this.id, `かたむいた ${this.def.name}を なおして`); }
  ignite() {
    if (!this.done || this.fire) return;
    this.fire = 3; this.fireT = 0; this.show(); state.stats.fires++; sfx.bad();
    pray('fire' + this.id, `${this.def.name}の 火を けして！ ☁️`);
    for (const v of villagers) if (Math.random() < 0.5) v.panic(2.5, '🔥 かじだ〜！');
  }
  extinguish(byGod) { this.fire = 0; this.show(); for (let i = 0; i < 12; i++) bits.add(this.pos.x + rand(-1, 1), this.def.h * 0.6, this.pos.z + rand(-1, 1), { c: 0xf2f4f6, s: 0.6, grow: 1.4, life: 1.6, vy: rand(1, 2.4), g: 0 }); answer('fire' + this.id, byGod); log(`💨 ${this.def.name}の 火が きえた`); }
  finish() {
    this.done = true; this.progress = 1; this.popT = 0.45; this.storeys(); this.show(); sfx.place(); dust(this.pos, 18, 0xf3e4c4); confetti(this.pos.x, this.tall, this.pos.z, 16);
    log(`🏠 ${this.def.name}が かんせい！`);
    if (this.type === 'windmill' && !this.ownField) { wheat.visible = true; recoast(); }
    if (this.type === 'cottage') { const n = Math.min(2, room()); if (n > 0) boatIn(n); campFire(); }
    if (this.type === 'castle') { fireworks(6); sfx.fanfare(); showBanner('🏰 お城が かんせい！'); }
    if (count(this.type) === 1 && state.started) chron(`🏠 はじめての ${this.def.name}が かんせい`);
    if (king && king.st !== 'held') king.flash(pick([`👑 よい ${this.def.name}じゃ！`, '👑 うむ、でかした！', '👑 国が そだって おる']), 3, 'k');
    const si = sites.indexOf(this); if (si >= 0) sites.splice(si, 1);
    mapDirty = true;
  }
  slide() { // the ground under it is gone: it tips over into the sea
    if (this.sink) return; this.sink = 0.001; prayers.delete('fix' + this.id); prayers.delete('fire' + this.id); for (const v of villagers) if (v.prayKey === 'fix' + this.id || v.prayKey === 'fire' + this.id) v.prayKey = null;
    this.damaged = this.fire = 0; this.done = this.done || false; setSprite(this.tag, '');
  }
  update(dt) {
    if (this.sink) {
      this.sink += dt; const a = angleOf(this.pos.x, this.pos.z); this.g.rotation.x = Math.sin(a) * this.sink * 0.5; this.g.rotation.z = -Math.cos(a) * this.sink * 0.5; this.pos.y = -this.sink * this.sink * 1.5; this.pos.x += Math.cos(a) * dt * 1.6; this.pos.z += Math.sin(a) * dt * 1.6;
      if (this.sink > 0.7 && !this.wet) { this.wet = true; splash(this.pos.x, this.pos.z, 26); }
      if (this.sink > 1.7) this.remove();
      return;
    }
    if (this.paintT > 0) { this.paintT -= dt; if (this.paintT <= 0) { this.repaint(); this.popT = 0.4; sparkle(this.pos, 6, this.tall); } }
    if (this.popT > 0) { this.popT -= dt; const k = 1 + Math.sin(clamp(this.popT, 0, 1) * 14) * 0.12; this.body.scale.set(1 / k, k, 1 / k); if (this.popT <= 0) this.show(); }
    if (this.fire) {
      this.fireT += dt; this.smokeT -= dt;
      if (this.smokeT <= 0) { this.smokeT = 0.05; const x = this.pos.x + rand(-1, 1) * this.def.r * 0.5, z = this.pos.z + rand(-1, 1) * this.def.r * 0.5, y = this.tall * rand(0.4, 0.8); bits.add(x, y, z, { c: [0xff7a1f, 0xffb02e, 0xffe27a, 0xf04a1a], s: rand(0.4, 0.8), sy: 1.5, life: 0.7, vy: rand(2, 4), g: 0, glow: 1 }); if (Math.random() < 0.3) bits.add(x, y + 1.4, z, { c: 0x5a5250, s: 0.6, grow: 1.8, life: 1.8, vy: 2.2, g: 0 }); }
      if (this.fireT > 55 / state.pace) { this.extinguish(false); this.damage(); log(`🔥 ${this.def.name}が こげて かたむいた`); }
    } else if (this.done && CHIMNEY[this.model] && this.h01 * 7 % 1 < 0.3) {
      this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = 0.36; const c = CHIMNEY[this.model], cs = Math.cos(this.g.rotation.y), sn = Math.sin(this.g.rotation.y); bits.add(this.pos.x + c[0] * cs + c[2] * sn, this.top.position.y + c[1], this.pos.z - c[0] * sn + c[2] * cs, { c: 0xe4e2df, s: 0.4, grow: 1.0, life: 1.9, vx: 0.35 + Math.sin(state.time) * 0.15, vy: 1.0, g: 0 }); }
    }
  }
}
const CHIMNEY = { cottage: [0.4, 3.5, 0], thatched_cottage: [0.3, 3.0, 0], tavern: [-1.75, 3.9, 0], smithy: [-1.0, 3.2, 0] };
function campFire() { const f = count('cottage') < 2; campfire.visible = f; fountain.visible = !f && state.era >= 2; pier.visible = count('cottage') > 0; }
// roofs change colour from the plaza outward when a new age begins
function repaintTown() { for (const b of buildings) b.paintT = 0.4 + Math.hypot(b.pos.x, b.pos.z - 1.5) * 0.16; campFire(); mapDirty = true; }

// ── little bursts
const V = new V3();
function dust(p, n, c = 0xe3d3ac, y = 0.3) { bits.burst(p.x, y, p.z, n, { c, s: 0.42, life: 0.9, sp: 3.4, up: 0.55, g: 3, r: 1.2, grow: 0.8 }); }
function splash(x, z, n = 16, sp = 6) { bits.burst(x, SEA_Y, z, n, { c: [0xffffff, 0xd4f4ff, 0x9fdcf4], s: 0.36, life: 1.0, sp, up: 1, g: 11, r: 0.7 }); }
function sparkle(p, n = 10, y = 2) { bits.burst(p.x, (p.y || 0) + y, p.z, n, { c: [0xffe27a, 0xfff6cf, 0xffc94d], s: 0.2, life: 1.0, sp: 2.6, up: 1, g: 2, r: 0.8, glow: 1 }); }
function confetti(x, y, z, n = 24) { bits.burst(x, y, z, n, { c: [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xf783ac, 0xffffff], s: 0.22, life: 1.7, sp: 5, up: 1.1, g: 6, r: 0.3 }); }

// ───────────────────────── the big dreams: once the town is a kingdom, the king saves up for one wonder after another
const WONDERS = [
  { id: 'light', name: 'とうだい', icon: '🗼', kind: 'lighthouse', cost: { wood: 260, gold: 120 }, work: 300, at: 2.45, h: 11, done: 'ひかりが 海を まわりはじめた' },
  { id: 'wheel', name: 'かんらんしゃ', icon: '🎡', kind: 'wheelLegs', cost: { wood: 520, gold: 240 }, work: 420, at: -2.45, h: 10, done: '国が ぜんぶ 見えるぞ〜！' },
  { id: 'tree', name: '大きな 木の いえ', icon: '🌳', kind: 'greatTree', cost: { wood: 800, gold: 360 }, work: 520, at: -0.7, h: 10, done: '木の 上の まどに あかりが ついた' },
  { id: 'ship', name: '空とぶ ふね', icon: '🎈', kind: 'airship', cost: { wood: 1200, gold: 500 }, work: 620, at: 0.7, h: 7, done: 'ふわりと うかんで、空へ 出発した！' },
];
class Wonder {
  constructor(i, progress = 0) {
    this.def = WONDERS[i]; this.def.r = 2.6; this.progress = progress; this.done = false; this.base = new V3(); this.o = new THREE.Object3D(); this.pos = this.o.position; this.isle = new THREE.Object3D(); this.walk = new THREE.Object3D(); this.walk.scale.set(0.75, 1, 3.6);
    this.items = [herd.add(this.def.kind, this.o, this.def.id === 'tree' ? 0x7cc25a : null), herd.add('isle', this.isle, 0x9ad66b), herd.add('plank', this.walk)]; this.fly = 0; this.t = 0;
    this.tag = makeSprite(1.3); kingdom.add(this.tag);
    if (this.def.id === 'wheel') { this.hub = new THREE.Object3D(); this.hub.position.y = 5.4; this.o.add(this.hub); this.items.push(herd.add('wheel', this.hub)); this.cars = [0, 1, 2, 3, 4, 5, 6, 7].map((j) => { const c = new THREE.Object3D(); this.o.add(c); this.items.push(herd.add('gondola', c, [0xe2574c, 0xffc928, 0x4c9be2, 0x57b86a, 0xf28fb0, 0xff9a4d, 0x8a7be0, 0x4fc7b8][j])); return c; }); }
    this.o.rotation.y = { light: 0.4, wheel: 0.75, tree: -0.5, ship: 0 }[this.def.id];
    wonders.push(this); wonderSpot(this.def.at, this.base); this.pos.copy(this.base); this.show();
  }
  remove() { for (const it of this.items) herd.drop(it); kingdom.remove(this.tag); if (this.beam) kingdom.remove(this.beam); wonders.splice(wonders.indexOf(this), 1); }
  spot() { const a = this.def.at + rand(-0.12, 0.12); return shoreP(a, 1.1); }
  show() { const k = this.done ? 1 : 0.06 + 0.94 * this.progress; this.o.scale.set(this.done || this.def.id !== 'tree' ? 1 : k, k, this.done || this.def.id !== 'tree' ? 1 : k); if (this.done) setSprite(this.tag, ''); else setSprite(this.tag, `${this.def.icon} ${this.def.name} ${Math.round(this.progress * 100)}%`, 'l', 1.15); }
  finish(quiet) {
    this.done = true; this.progress = 1; this.show(); const si = sites.indexOf(this); if (si >= 0) sites.splice(si, 1);
    if (this.def.id === 'ship') this.fly = 0.01;
    if (this.def.id === 'light' && !this.beam) { const g = new THREE.ConeGeometry(1.9, 17, 14, 6, true).rotateX(Math.PI / 2).translate(0, 0, -8.5), P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) c.fill(Math.pow(1 + P.getZ(i) / 17, 1.6), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); // the light fades with distance
      this.beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffe9a8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); kingdom.add(this.beam); }
    if (quiet) { this.fly *= 900; return; }
    dreamAt = state.time + 840;
    state.wonders = Math.max(state.wonders, WONDERS.indexOf(this.def) + 1); state.wonderP = null;
    showBanner(`${this.def.icon} ${this.def.name}が できた！`, 7); sfx.fanfare(); fireworks(9); confetti(this.pos.x, this.def.h, this.pos.z, 60); gain({ happy: 12, faith: 6 });
    log(`${this.def.icon} 大きな ゆめが かなった：${this.def.name}`); chron(`${this.def.icon} ${this.def.name}が できた`); kingSay(this.def.done); everyoneSay(['🎉 できた〜！', '😭 ゆめ みたい…', '🙌 すごいぞ、わが国！'], 0.6, 'g'); buzzAll(0.6, 260); saveGame();
  }
  update(dt) {
    this.t += dt; const id = this.def.id; this.tag.position.set(this.pos.x, this.pos.y + this.def.h * (0.3 + 0.7 * this.progress) + 0.8, this.pos.z); if (this.tag.visible) sizeSprite(this.tag);
    if (!this.done) { state.wonderP = this.progress; return; }
    if (id === 'wheel') { const a = this.hub.rotation.z = -this.t * 0.35; this.cars.forEach((c, j) => { const b = a + j / 8 * Math.PI * 2; c.position.set(Math.cos(b) * 4.3, 5.4 + Math.sin(b) * 4.3, 0); }); }
    if (id === 'light') { this.beam.position.set(this.pos.x, 8.9, this.pos.z); this.beam.rotation.y = this.t * 0.7; this.beam.material.opacity = sky.night * 0.42; this.beam.visible = sky.night > 0.02; }
    if (id === 'ship') { // away it goes, round and round over the kingdom
      this.fly += dt; const k = Math.min(1, this.fly / 9), e = k * k * (3 - 2 * k), a = this.def.at - this.fly * 0.09, rx = HX0 * landNow * 0.95, rz = HZ0 * landNow * 0.9, x = Math.cos(a) * rx, z = Math.sin(a) * rz;
      const nx = this.base.x + (x - this.base.x) * e, nz = this.base.z + (z - this.base.z) * e, dx = nx - this.pos.x, dz = nz - this.pos.z; this.pos.set(nx, e * 8.5 * air() + Math.sin(this.t * 0.8) * 0.35, nz);
      if (dt > 0 && Math.hypot(dx, dz) > 1e-4) { let d = Math.atan2(dx, dz) - this.o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.o.rotation.y += d * Math.min(1, dt * 1.5); }
      this.o.rotation.z = Math.sin(this.t * 0.6) * 0.06;
    }
  }
}
const nextDream = () => (state.storyIdx >= STORY.length && !wonders.some((w) => !w.done) ? WONDERS[state.wonders] : null);

// people go around houses, the fountain and the statue, not through them
function walkAround(p, dx, dz, st) {
  const push = (x, z, r) => { const ox = p.x - x, oz = p.z - z, q = Math.hypot(ox, oz); if (q >= r || q < 0.01) return; const s = ox * dz - oz * dx > 0 ? -1 : 1; p.x = x + ox / q * r + oz / q * s * st; p.z = z + oz / q * r - ox / q * s * st; };
  for (const b of buildings) if (Math.abs(p.x - b.pos.x) < 4 && Math.abs(p.z - b.pos.z) < 4) push(b.pos.x, b.pos.z, b.type === 'market' || b.type === 'well' ? 0.9 : b.def.r * 0.74);
  if (fountain.visible) push(0, 1.5, 1.75); else push(0, 1.5, 1.2); if (statue.visible) push(0, -2.7, 0.9);
}
class Actor extends Ent {
  constructor(key, scale, parent = kingdom, tintHex = 0) {
    super();
    this.g = new THREE.Group(); this.pos = this.g.position;
    this.model = skClone(lib[key].scene); if (tintHex) tint(this.model, tintHex); this.model.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.doll = herd.add('doll', this.g); this.gaze = 0;
    this.model.scale.multiplyScalar(scale); this.g.add(this.model);
    this.h = lib[key].box.getSize(new V3()).y * scale;
    this.mixer = new THREE.AnimationMixer(this.model); this.acts = {};
    for (const c of lib[key].animations) this.acts[c.name] = this.mixer.clipAction(c);
    this.cur = null; this.anim('Idle');
    this.bubble = makeSprite(1.45); this.bubble.position.y = this.h + 0.2; this.g.add(this.bubble);
    this.flashT = 0; this.emoT = 0; this.base = ''; this.baseStyle = 'w'; this.baseKeep = false; this.fullT = 0; this.peek = 0;
    this.grabR = 1.0; this.grabY = this.h * 0.5; this.mixer.timeScale = rand(0.9, 1.15);
    parent.add(this.g);
  }
  anim(name) {
    const a = this.acts[name]; if (!a || this.cur === a) return;
    a.reset().fadeIn(0.2).play(); if (this.cur) this.cur.fadeOut(0.2); this.cur = a;
  }
  // The steady bubble: full text for a few seconds, then only its emoji (so a busy town stays readable).
  // In a big town most errands show only the emoji, for a moment: the houses stay in view.
  say(text, style = 'w', keep = false) { this.base = text; this.baseStyle = style; this.baseKeep = keep; this.fullT = keep || villagers.length < 7 || Math.random() < 0.2 ? 3 : 0; this.emoT = villagers.length < 7 ? 99 : 5.5; this.drawBase(); }
  drawBase() {
    if (this.flashT > 0) return;
    const full = this.baseKeep || this.fullT > 0 || this.peek > 0;
    if (!this.base || (!full && this.emoT <= 0)) setSprite(this.bubble, '');
    else if (full) setSprite(this.bubble, this.base, this.baseStyle, 1.35);
    else setSprite(this.bubble, this.base.split(' ')[0], this.baseStyle, 1.0);
  }
  // at most three people speak in full at once; the others say it with their emoji
  flash(text, t = 2, style = 'w') { this.flashT = t; if (!this.style && t < 90 && !this.prayKey) { let n = 0; for (const v of villagers) if (v !== this && v.loud && v.flashT > 0) n++; this.loud = n < (state.festival > 0 || state.finished ? 1 : 3); if (!this.loud) text = text.split(' ')[0]; } setSprite(this.bubble, text, style, 1.4); }
  remove() { super.remove(); herd.drop(this.doll); }
  moveTo(target, speed, dt) {
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.25) return true;
    const st = Math.min(d, speed * dt);
    this.pos.x += dx / d * st; this.pos.z += dz / d * st; if (this.g.parent === kingdom) walkAround(this.pos, dx, dz, st);
    let da = Math.atan2(dx, dz) - this.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.g.rotation.y += da * Math.min(1, dt * 10);
    return false;
  }
  lift(p, lp) { this.pos.set(lp.x, p.mode === 'ray' ? 1.8 : Math.max(0.3, lp.y - this.h * 0.6), lp.z); }
  land() { this.pos.y = 0; const out = !inField(this.pos.x, this.pos.z, 0.4); clampIn(this.pos); dust(this.pos, 8); return out; }
  tick(dt) {
    this.mixer.update(dt);
    if (this.bubble.visible) sizeSprite(this.bubble);
    if (this.gaze > 0) this.gaze -= dt;
    if (this.emoT > 0) { this.emoT -= dt; if (this.emoT <= 0 && this.flashT <= 0) this.drawBase(); }
    const was = this.fullT > 0 || this.peek > 0;
    if (this.fullT > 0) this.fullT -= dt;
    if (this.peek > 0) this.peek -= dt;
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.drawBase(); }
    else if (was !== (this.fullT > 0 || this.peek > 0)) this.drawBase();
  }
}

const HUES = [0, 0, 0, 0, 0, 0, 0.12, 0.33, 0.55, 0.08, 0, 0.62, 0.55, 0.7, 0.1, 0.45, 0, 0.9];
class Villager extends Actor {
  constructor(i) {
    super(CHARS[i % CHARS.length], 1.42);
    this.model.traverse((o) => { if (o.isSkinnedMesh) o.geometry = dress(o.geometry, HUES[i % HUES.length]); });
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
    if (sites.length && busy('build') < 2 + sites.length + (state.wonderP != null ? 2 : 0)) add('build', 7);
    if (state.reclaim != null && busy('reclaim') < (state.bites.length ? 5 : 3)) add('reclaim', state.bites.length ? 11 : 6);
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
    if (state.time > 45) add('slack', clamp(0.45 + (65 - state.happy) / 45 - state.faith / 160, 0.12, 1.8));
    let r = Math.random() * w.reduce((s, x) => s + x[1], 0);
    for (const [k, v] of w) { r -= v; if (r <= 0) return k; }
    return 'wander';
  }
  begin(task) {
    this.task = task; this.st = 'go'; this.site = null;
    if (task === 'chop') { const l = trees.filter((x) => x.grow > 0.8), t = pick(l.length ? l : trees); this.site = t; clampIn(this.target.set(t.pos.x + (t.pos.x > 0 ? -1.1 : 1.1), 0, t.pos.z + 0.5)); }
    else if (task === 'wander' || task === 'slack') this.target.copy(freeSpot(0.8));
    else if (task === 'dance') this.target.set(rand(-3, 3), 0, 1.5 + rand(-3, 3));
    else if (task === 'trip') this.target.set(rand(-0.5, 0.5), 0, shoreZ(0, -1) + 0.7);
    else if (task === 'build') { // the site with the fewest builders
      const n = (b) => villagers.filter((v) => v !== this && v.task === 'build' && v.site === b).length;
      const b = sites.length ? sites.reduce((a, c) => (n(c) < n(a) ? c : a)) : null;
      if (!b) return this.begin('wander'); this.site = b; this.target.copy(b.spot());
    } else if (task === 'reclaim') { const b = state.bites[0]; this.target.copy(b ? shoreP(b[0] + rand(-0.8, 0.8) * b[1], 1) : shoreP(pick([rand(-0.6, 0.6), rand(2.54, 3.74), rand(0.7, 2.4)]), 1)); }
    else if (task === 'repair') { const b = buildings.find((x) => x.damaged && !x.fire); if (!b) return this.begin('wander'); this.site = b; this.target.copy(b.spot()); }
    else if (task === 'douse') { const b = buildings.find((x) => x.fire); if (!b) return this.begin('wander'); this.site = b; this.target.copy(b.spot()); }
    else { const b = findB(task); if (!b) return this.begin('wander'); this.site = b; this.target.copy(b.spot()); }
    if (!this.prayKey) this.say(TASKS[task].say);
    this.anim(task === 'douse' ? 'Run' : 'Walk');
  }
  upright() { this.model.rotation.x = 0; this.model.position.y = 0; }
  gone() { this.remove(); const i = villagers.indexOf(this); if (i >= 0) villagers.splice(i, 1); }
  wake(byGod) {
    this.upright(); this.st = 'dizzy'; this.t = 1.4; this.anim('Idle'); sfx.wake();
    if (byGod) { state.stats.woke++; this.flash('😳 はっ！ねてません！', 1.8, 'a'); gain({ faith: 1 }); if (Math.random() < 0.5) log(`😴 ${this.name}、いねむりを 神さまに 見つかる`); }
  }
  hang() { // slipped off the edge: dangles until someone (or you) pulls them up
    this.upright(); this.st = 'hang'; this.t = 34 / state.pace; this.anim('Run');
    let a = 0, best = -9; for (let i = 0; i < 14; i++) { const q = pick([rand(-0.8, 0.75), rand(2.4, 3.9)]), c = cliffAt(q) + rand(0, 0.2); if (c > best && !state.bites.some((b) => Math.abs(Math.atan2(Math.sin(q - b[0]), Math.cos(q - b[0]))) < b[1] * 1.3)) { best = c; a = q; } }
    this.cliff = a; this.pos.copy(shoreP(a, -0.75)); this.pos.y = -1.5; this.g.rotation.y = -a - Math.PI / 2;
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
    if (this.baby) { this.baby -= dt / 90; const k = 1 - 0.55 * Math.max(0, this.baby); this.g.scale.setScalar(k); if (this.baby <= 0) this.baby = 0; }
    const task = TASKS[this.task], pace = state.pace * (1 + state.faith / 250) * (state.sickT > 0 ? 0.7 : 1);
    if (this.st === 'held') return;
    if (this.st === 'hang') {
      this.pos.y = -1.5 + Math.sin(state.time * 6) * 0.12; this.t -= dt; if (Math.random() < dt * 3) bits.add(this.pos.x, -0.1, this.pos.z, { c: 0xb09a82, s: 0.16, life: 0.8 });
      if (this.t <= 0) { this.pos.y = 0; clampIn(this.pos, 1.2); this.st = 'dizzy'; this.t = 1.5; this.flash('😮‍💨 ひっぱり あげて もらった', 2.5); answer('hang', false); }
      return;
    }
    if (this.st === 'dizzy') { this.g.rotation.y += dt * 9; this.t -= dt; if (this.t <= 0) this.begin(this.choose()); return; }
    if (this.st === 'panic') {
      if (this.moveTo(this.target, 6, dt)) this.target.copy(freeSpot(0.8));
      this.t -= dt; if (this.t <= 0) this.begin(this.choose());
      return;
    }
    if (this.gaze > 0) { this.anim('Idle'); this.wasGaze = true; return; } // something up there!
    if (this.wasGaze) { this.wasGaze = false; if (this.st === 'go') this.anim(this.task === 'douse' ? 'Run' : 'Walk'); }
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
        const z0 = shoreZ(0, -1) + 0.7; this.pos.z = z0 + (rivalG.position.z + 1.5 - z0) * s; this.pos.y = s > 0.05 && s < 0.75 ? 0.25 : 0; this.g.rotation.y = k < 0.5 ? Math.PI : 0; this.pos.x += (0 - this.pos.x) * Math.min(1, dt);
      } else if (this.task === 'dance') { this.g.rotation.y += dt * 4; this.model.position.y = Math.abs(Math.sin(state.time * 8 + this.pos.x)) * 0.5; }
      else if (!['slack', 'guard', 'wander'].includes(this.task)) this.model.position.y = Math.abs(Math.sin(state.time * 7 + this.pos.x)) * 0.3;
      if (this.task === 'build' && this.site && sites.includes(this.site)) { const b = this.site; b.progress = Math.min(1, b.progress + dt * pace / b.def.work); b.show(); if (b.progress >= 1) { b.finish(); this.t = 0; } }
      if (this.task === 'reclaim' && state.reclaim != null) { state.reclaim += dt * pace / (state.bites.length ? 34 : state.land < 1 ? 26 + 6 * state.land : 30 + 22 * state.land); if (state.reclaim >= 1) { state.reclaim = null; if (state.bites.length) mendBite(); else growLand(1, 'work'); this.t = 0; } }
      if (this.pT <= 0 && task.p) {
        this.pT = this.task === 'slack' ? 1.7 : 1.1; toil(this, task);
        if (this.task === 'chop' && this.site) { this.site.wob = 0.4; sfx.chop(); }
        if (this.task === 'build' || this.task === 'repair') sfx.fix();
      }
      if (this.t <= 0) {
        this.upright();
        // one villager you see works for `rep()` people, so the goods scale with the population
        const k = rep(), g = {}; let big = 0;
        for (const r in task.gain) { g[r] = r === 'happy' || r === 'faith' ? task.gain[r] : Math.round(task.gain[r] * (r === 'food' ? k : Math.pow(k, 0.6))); // bread for everyone; timber and gold grow slower than the crowd
          if (g[r] > big) big = g[r]; }
        gain(g);
        if (this.task === 'repair' && this.site && this.site.damaged) this.site.fixed(false);
        if (this.task === 'douse' && this.site && this.site.fire) { this.site.fire--; if (this.site.fire <= 0) this.site.extinguish(false); }
        if (this.task === 'trip') { this.pos.z = shoreZ(0, -1) + 0.7; this.pos.y = 0; }
        if (this.task === 'chop' && this.site && this.site.grow > 0.8 && Math.random() < 0.6) { this.site.grow = 0.18; this.site.wob = 0; sfx.drop(); dust(this.site.pos, 10, 0x9fd06a); bits.burst(this.site.pos.x, 1.2, this.site.pos.z, 14, { c: [0x7cc25a, 0x5fa844, 0x8a5a33], s: 0.4, life: 1.2, sp: 3.5, g: 8, floor: 0.1 }); } // the tree comes down; a sapling grows back
        if (this.task === 'farm') { crop = Math.max(0.2, crop - 0.12); paintWheat(); }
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
// what work looks like: chips, sparks, grain (an emoji only where a thing can't show it)
const TOIL = { chop: [0xc89a5e, 0x8a5a33], farm: [0xeec65a, 0xf6dd8a], smith: [0xffb02e, 0xffe27a], build: [0xe9d7b0, 0xc89a5e], repair: [0xe9d7b0, 0xc89a5e], reclaim: [0xa9794a, 0xd9bd84], water: [0x9fdcf4, 0xffffff], trade: [0xffd43b, 0xffe98a], douse: [0x9fdcf4, 0xffffff], pray: [0xfff0a8, 0xffffff] };
function toil(v, task) {
  const c = TOIL[v.task]; if (!c) { if (task.p && v.emoT > -99) puff(task.p, v.pos, 0.95, 2.0, 1.0); return; }
  const s = v.site && v.site.pos ? v.site.pos : v.pos, f = v.task === 'pray' || v.task === 'smith' || v.task === 'trade' ? 1 : 0, x = lerp(v.pos.x, s.x, 0.4), z = lerp(v.pos.z, s.z, 0.4);
  bits.burst(x, 1.1, z, 6, { c, s: 0.22, life: 0.8, sp: 3.2, up: 1, g: v.task === 'pray' ? -1 : 9, r: 0.3, glow: f, floor: 0.05 });
}
function addVillager(pos) {
  const v = new Villager(villagers.length);
  v.pos.copy(pos || new V3(rand(-2.5, 2.5), 0, 1.5 + rand(-2.5, 2.5))); clampIn(v.pos);
  boardDirty = true;
  return v;
}
// People come and go. Up to VIS_MAX of them walk around; the rest live in the houses and still eat and work.
function addPeople(n, how, at) {
  state.pop += n; const p = () => new V3((at ? at.x : 0) + rand(-1.6, 1.6), 0, at ? at.z : shoreZ(0) - 0.8);
  while (villagers.length < Math.min(state.pop, VIS_MAX)) { const v = addVillager(how === 'baby' ? null : p()); if (how === 'baby') { v.g.scale.setScalar(0.45); v.baby = 1; } v.flash(how === 'baby' ? '👶 おぎゃー！' : '⛵ ひっこして きました', 3); }
  if (how === 'baby') { puff('👶', V.set(0, 0, 1.5), 1.6, 2.4, 1.6); confetti(0, 2, 1.5, 14); } else if (at) puff(`👥 +${n}`, at, 1.5, 2.2, 1.6, 'g');
  checkEra(); boardDirty = true;
}
function removePeople(n) {
  state.pop = Math.max(3, state.pop - n);
  while (villagers.length > Math.min(state.pop, VIS_MAX)) {
    const v = villagers.filter((x) => x.st !== 'held' && x.st !== 'hang' && !x.prayKey).pop(); if (!v) break;
    v.gone();
  }
  checkEra(); boardDirty = true;
}
function checkEra(quiet) {
  const e = eraOf(state.pop); if (e === state.era) return;
  const up = e > state.era; state.era = e; boardDirty = true; mapDirty = true;
  if (quiet || !state.started) return;
  repaintTown();
  if (up) {
    showBanner(`🎉 ${ERAS[e][1]}に なった！`, 6); sfx.fanfare(); fireworks(5);
    log(`🎉 人が ふえて「${ERAS[e][1]}」に なった`); chron(`🎉 ${ERAS[e][1]}に なった（👥 ${state.pop} 人）`);
    if (king && king.st !== 'held') king.flash('👑 わが国も 大きく なったのう！', 4, 'k');
  } else log(`🍂 人が へって「${ERAS[e][1]}」に もどった`);
}

class King extends Actor {
  constructor(rival) {
    super('char_knight', 1.7, rival ? rivalG : kingdom, rival ? 0xd08cff : 0);
    const col = rival ? 0xd04a4a : 0xffc928;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.45, 0.55, 6, 1, true), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide, emissive: new THREE.Color(col).multiplyScalar(0.3) }));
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
    this.doll.o = new THREE.Object3D(); this.g.add(this.doll.o); this.doll.o.scale.set(0.8, 0.55, 1.5); // a low, long shadow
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
    const x0 = rand(-0.28, 0.28) * HX; this.pos.set(x0, 0, shoreZ(x0, -1) + 0.8);
    const b = kind === 'fox' ? (findB('trade') || findB('farm')) : findB('trade');
    this.target = b ? b.spot() : new V3(rand(-2, 2), 0, 1.5 + rand(-2, 2));
    this.st = 'sneak'; this.grabR = 1.4; this.anim('Walk'); this.say(c.sneak, 'a', true);
    intruders.push(this); sfx.fox(); puff('⛵', this.pos, 1.6);
    pray(kind, c.pray);
    if (kind === 'fox') this.g.scale.setScalar(1.15);
  }
  flee(msg) { this.st = 'flee'; this.anim('Run'); { const x = clamp(this.pos.x, -0.35 * HX, 0.35 * HX); this.target.set(x, 0, shoreZ(x, -1) - 1.5); } this.say(msg, 'a', true); }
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
    const m = new THREE.Mesh(puffGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x3a4048 })); m.castShadow = true; this.g.add(m);
    this.pos = this.g.position; this.home = new V3(13, 6.5, 2); this.pos.copy(this.home); this.grabR = 1.9; this.grabY = 0; this.held = false; this.rainT = 0; this.wetT = 0; this.dry = 0;
    this.tag = makeSprite(1.15); this.tag.position.y = 1.6; this.g.add(this.tag); this.tag.position.y = 2.1; this.tagT = 0;
    kingdom.add(this.g);
  }
  onGrab() { this.held = true; sfx.grab(); setSprite(this.tag, ''); }
  onDrag(p, lp) { if (p.mode === 'ray') this.pos.set(lp.x, 5.5, lp.z); else this.pos.set(lp.x, Math.max(3.5, lp.y), lp.z); }
  onDrop() { this.held = false; this.dry = 0; sfx.drop(); }
  update(dt) {
    if (!this.held) { // drift in a lazy loop over the right side
      this.home.set(HX * 0.6 + Math.sin(state.time * 0.11) * HX * 0.2, 7 + Math.sin(state.time * 0.5) * 0.25, -HZ * 0.1 + Math.cos(state.time * 0.08) * HZ * 0.4);
      this.pos.lerp(this.home, Math.min(1, dt * 0.8)); this.g.scale.setScalar(1);
      const need = state.drought > 0 || buildings.some((b) => b.fire); if (need !== this.need) { this.need = need; setSprite(this.tag, need ? '☁️ つまんで 雨を' : '', 'l'); } if (need) sizeSprite(this.tag); // it calls you only when it is needed
      return;
    }
    this.g.scale.setScalar(1 + Math.sin(state.time * 10) * 0.04);
    this.rainT -= dt; if (this.rainT <= 0) { this.rainT = 0.04; for (let i = 0; i < 5; i++) bits.add(this.pos.x + rand(-1.7, 1.7), this.pos.y - 0.8, this.pos.z + rand(-1.1, 1.1), { c: [0x9fdcf4, 0xd4f4ff], s: 0.13, sy: 4, life: 0.6, vy: -11, g: 0, floor: 0.1, grow: -1 }); }
    const near = (o, r) => Math.hypot(o.x - this.pos.x, o.z - this.pos.z) < r;
    for (const b of buildings) if (b.fire && near(b.pos, b.r + 1.6)) { b.fire -= dt * 2.2; if (b.fire <= 0) { b.extinguish(true); log('🌧️ きせきの 雨で 火が きえた！'); } }
    if (state.drought > 0 && fields().some((f) => near({ x: f[0], z: f[1] }, 4.5))) { this.dry += dt; if (this.dry > 1.6) endDrought(true); }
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
  const def = BUILD[type], k = 1 + 0.6 * Math.max(0, countAll(type) - def.lots.length), c = {};
  for (const r in def.cost) c[r] = Math.round(def.cost[r] * k);
  return c;
}
// A free place for a new building: random tries, the one nearest the plaza wins (so the town grows outward).
function findLot(def, type) {
  const r = def.r + 0.7, keep = state.orderIdx < ORDER.length ? Object.values(BUILD).flatMap((d) => d.lots.filter(lotFree).map((l) => [l[0], l[1], d.r])) : [];
  let best = null, bs = 1e9;
  for (let i = 0; i < 70; i++) {
    const x = rand(-HX, HX), z = rand(-HZ, HZ); if (!inField(x, z, r + 0.9)) continue;
    if (Math.hypot(x, z - 1.5) < 4.6 + r) continue;                         // the plaza
    if (Math.abs(x) < 1.4 + r && z < -HZ + 7) continue;                      // the road to the bridge
    if (Math.hypot(x - 14, z - 10.5) < 3 + r) continue;                      // the first wheat field
    if (!buildings.every((b) => Math.hypot(b.pos.x - x, b.pos.z - z) > b.r + r + 0.4)) continue;
    if (keep.some(([lx, lz, lr]) => Math.hypot(lx - x, lz - z) < lr + r)) continue; // lots the king's own list still needs
    if (monuments.some((m) => Math.hypot(m.pos.x - x, m.pos.z - z) < m.r + r)) continue;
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
  if (state.reclaim != null || state.bites.length || state.land >= LAND_MAX) return false;
  state.reclaim = 0; log('⛏️ 島が せまい！ 海を うめて ひろげるぞ'); sfx.pop(); boardDirty = true;
  if (king && king.st !== 'held') king.flash(pick(['👑 島が せまいのう。ひろげるのじゃ！', '👑 国が せまく なった。海を うめるのじゃ！']), 3.5, 'k');
  return true;
}
function startSite(type, x, z, cost) {
  const def = BUILD[type], c = {}; for (const k in cost) c[k] = -cost[k];
  gain(c); planNeed = {};
  sites.push(new Building(type, x, z, false));
  for (const t of trees) if (Math.hypot(t.pos.x - x, t.pos.z - z) < def.r + 1.2) { t.pos.copy(treeSpot()); t.grow = 0.05; }
  recoast(); dust(V.set(x, 0, z), 14, 0xc9a46a);
  if (king && king.st !== 'held') king.flash(`👑 つぎは ${def.name}を 建てるぞ！`, 3.5, 'k');
  log(`🚧 ${def.name}の けんちくが はじまった`); sfx.pop();
}
function grumble(def, cost) {
  planNeed = cost; grumbleT -= 2.5;
  if (grumbleT <= 0 && king && king.st !== 'held') { grumbleT = 40; king.flash(`👑 ${def.name}を 建てたいが、${state.wood < (cost.wood || 0) ? '木' : 'ゴールド'}が たりんのう`, 3.5, 'k'); }
}
const LAND_BY_CH = [0, -2, 0]; // the first two chapters push the islet out quickly, so the story's houses have room
function plan(dt) {
  planT -= dt; if (planT > 0) return; planT = 2.5;
  if (state.reclaim == null && state.storyIdx < STORY.length && buildings.length && state.land < (LAND_BY_CH[state.chapter] ?? 0)) needLand();
  if (dream()) return;
  if (sites.length >= 1 + (state.pop >= 12 ? 1 : 0) + (state.pop >= 30 ? 1 : 0)) return; // a bigger town builds 2 or 3 things at once
  // 1) the king's own list (the first buildings, in the story's order, on their fixed lots)
  const next = ORDER[state.orderIdx];
  if (next && !(next[1] > state.chapter && state.storyIdx < STORY.length)) {
    const def = BUILD[next[0]], free = def.lots.filter(lotFree), lot = free.find((l) => inField(l[0], l[1], def.r + 0.6));
    if (!free.length) { state.orderIdx++; return; }
    if (!lot) { needLand(); return; }
    if (!canAfford(def.cost)) return grumble(def, def.cost);
    state.orderIdx++; startSite(next[0], lot[0], lot[1], def.cost);
    return;
  }
  // 2) what the growing town needs: more houses for more people, more mills for more mouths …
  const type = wantNext(); state.wantType = type;
  if (!type) { planNeed = {}; if (state.pop >= capacity() - 1) addFloor(); if (!planNeed.wood) saveUp(); return; }
  const def = BUILD[type], cost = costOf(type), full = 15 + 6 * state.land; // how many buildings this much land holds comfortably
  if (buildings.length >= full && state.land < LAND_MAX) { needLand(); return; } // crowded: more land first
  const lot = findLot(def, type);
  if (!lot) { if (buildings.length < full - 4 || (!needLand() && state.reclaim == null)) noRoom[type] = state.time + 90; return; }
  if (!canAfford(cost)) return grumble(def, cost);
  startSite(type, lot[0], lot[1], cost);
}
// The next wonder: started when the wood and gold are there, from the third day on, and one a day (see WONDERS).
let dreamAt = 40;
function dream() {
  const d = nextDream(); if (!d || state.pop < 40 || state.time < dreamAt || sites.length > 2 || !canAfford(d.cost)) return false;
  gain({ wood: -d.cost.wood, gold: -d.cost.gold }); state.wonderP = 0; const w = new Wonder(state.wonders); sites.push(w); placeThings(); sound();
  log(`${d.icon} 王さまの 大きな ゆめ「${d.name}」の 工事が はじまった`); showBanner(`${d.icon} ${d.name}を つくるぞ！`); kingSay(`わしの ゆめ、${d.name}じゃ！`); sfx.fanfare(); chron(`${d.icon} ${d.name}の 工事が はじまった`);
  return true;
}
function saveUp() {
  const d = nextDream(); if (!d || state.pop < 40 || state.time < dreamAt) return; planNeed = d.cost; grumbleT -= 2.5;
  if (grumbleT <= 0 && king && king.st !== 'held') { grumbleT = 45; const w = d.cost.wood - state.wood; king.flash(w > 0 ? `👑 ${d.name}を 建てたいのう。木が あと ${w}…` : `👑 ${d.name}を 建てたいのう。ゴールドが あと ${d.cost.gold - state.gold}…`, 3.5, 'k'); }
}
// No more room for new buildings, but people keep coming: every house gets another floor.
function addFloor() {
  if (state.houseLv >= 4 || buildings.length < MAX_BUILDINGS - 2) return;
  const cost = { wood: 120 * (state.houseLv + 1), gold: 50 * (state.houseLv + 1) };
  if (!canAfford(cost)) { planNeed = cost; return; }
  gain({ wood: -cost.wood, gold: -cost.gold }); planNeed = {}; state.houseLv++;
  for (const b of buildings) if (b.type === 'cottage' && b.done) { b.storeys(); b.popT = 0.45; b.show(); dust(b.pos, 6); }
  log(`🏘️ 家を ぞうちく！ ${state.houseLv + 1} かいだてに なって、もっと 人が 住める`); chron(`🏘️ 国じゅうの 家が ${state.houseLv + 1} かいだてに なった`); showBanner('🏘️ 家を ぞうちく！'); sfx.place();
}

// ───────────────────────── the land grows, is bitten off, and mends
const canGrow = () => state.land < LAND_MAX;
const landX = () => landF(state.land) ** 2 / landF(LAND_MIN) ** 2; // how many times the first islet
const landTxt = () => `はじまりの ${landX() < 9.95 ? landX().toFixed(1).replace('.0', '') : Math.round(landX())} ばい`;
const treeN = () => Math.round(9 + 34 * (landF(state.land) - landF(LAND_MIN)));
function addTree(grown) {
  const o = new THREE.Object3D(), pine = Math.random() < 0.4, h = pine ? rand(0.95, 1.4) : rand(0.95, 1.4), se = season(); o.position.copy(treeSpot()); o.rotation.y = rand(0, 6);
  const t = { g: o, pos: o.position, wob: 0, grow: grown ? 1 : 0.02, wait: grown ? 0 : rand(0.3, 2.6), h, item: herd.add(pine ? 'pine' : 'roundTree', o, pick(pine ? se.pine : se.leaves)) };
  trees.push(t); return t;
}
function updateTrees(dt) {
  for (let i = trees.length - 1; i >= 0; i--) {
    const t = trees[i];
    if (t.sink) { t.sink += dt; t.pos.y = -t.sink * t.sink * 2; t.g.rotation.z = t.sink; if (t.sink > 1.3) { herd.drop(t.item); trees.splice(i, 1); } continue; }
    if (t.wait > 0) { t.wait -= dt; t.g.scale.setScalar(0.001); if (t.wait <= 0) { dust(t.pos, 5, 0xa9794a); sfx.pop(); } continue; }
    if (t.grow < 1) t.grow = Math.min(1, t.grow + dt * (t.grow < 0.18 ? 0.12 : 0.02 * state.pace) * (t.born ? 14 : 1));
    if (t.wob > 0) t.wob -= dt; const k = t.h * (0.12 + 0.88 * t.grow), w = Math.sin(state.time * 1.3 + t.pos.x) * 0.02 + (t.wob > 0 ? Math.sin(t.wob * 30) * 0.12 * t.wob : 0);
    t.g.scale.setScalar(k); t.g.rotation.z = w;
  }
}
// The rules change at once (where people may walk and build); the picture follows over a few seconds.
function setLand(lv) {
  const grow = lv > state.land; ours.old.set(ours.now); state.land = lv; HX = HX0 * landF(lv); HZ = HZ0 * landF(lv); recoast();
  if (grow) { ours.fresh = 1; for (let n = treeN() - trees.length; n > 0; n--) { const t = addTree(false); t.born = true; t.wait += 1.4; } }
  tidyLand(); boardDirty = true; mapDirty = true;
}
function tidyLand() { // whoever stands on ground that is gone runs inland; trees out there go with it
  for (const t of trees) if (!t.sink && !inField(t.pos.x, t.pos.z, 0.3)) { t.sink = 0.01; splash(t.pos.x, t.pos.z, 8); }
  for (const a of [...villagers, ...animals, king]) {
    if (!a || a.st === 'held') continue;
    if (a.st === 'hang') { const p = shoreP(a.cliff, -0.75); a.pos.x = p.x; a.pos.z = p.z; continue; }
    if (a.task === 'trip' && a.st === 'work') continue;
    clampIn(a.pos); if (a.target) clampIn(a.target);
  }
}
function quakeSea(n = 26, c = 0xffffff) { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), r = radiusAt(ours.now, a) + 0.8; bits.burst(Math.cos(a) * r, SEA_Y, Math.sin(a) * r, 3, { c: i % 3 ? [0xffffff, 0xd4f4ff] : [0xa9794a, 0xd9bd84], s: 0.42, life: 1.2, sp: 7, up: 1.1, g: 10, r: 0.6 }); } }
function growLand(n, how) {
  if (!canGrow()) return false;
  setLand(Math.min(LAND_MAX, state.land + n)); state.rumble = 2.6; state.swell = 2.4; sfx.quake(); sfx.rise(); buzzAll(0.55, 420); quakeSea(30);
  if (how === 'work') { log(`⛏️ かいたく かんりょう！ 国が ひろがった（${landTxt()}）`); chron(`🗺️ かいたくで 国が ひろがった（${landTxt()}）`); showBanner(`🗺️ 国が ひろがった！　${landTxt()}`); }
  else if (how === 'rise') log(`🌋 ゴゴゴ… 島が もり上がって、国が ひろがった（${landTxt()}）`);
  if (king && king.st !== 'held') king.flash('👑 おお、国が ひろく なった！', 3.5, 'k');
  for (const v of villagers) if (v.task === 'reclaim' && v.st !== 'held' && v.st !== 'hang') { v.st = 'done'; v.t = 0.6; v.upright(); v.flash('🎉 ひろがった〜！', 2, 'g'); }
  return true;
}
// Where the sea could take a bite: never the bridge side, a wonder's corner, the castle or a monument, and at most two houses.
function biteSpot(depth) {
  let best = null, bs = -1;
  for (let i = 0; i < 40; i++) {
    const a = pick([rand(-0.45, 0.45), rand(2.7, 3.6), rand(1.1, 2.05)]), w = rand(0.26, 0.4), d = depth * rand(0.85, 1.15);
    if (state.bites.some((b) => Math.abs(Math.atan2(Math.sin(a - b[0]), Math.cos(a - b[0]))) < b[1] + w + 0.25) || wonders.some((q) => Math.abs(Math.atan2(Math.sin(a - q.def.at), Math.cos(a - q.def.at))) < w + 0.22)) continue;
    const hit = (p, r) => Math.abs(Math.atan2(Math.sin(angleOf(p.x, p.z) - a), Math.cos(angleOf(p.x, p.z) - a))) < w * 0.95 && Math.hypot(p.x, p.z) + r * 0.5 > radiusAt(ours.rule, angleOf(p.x, p.z)) * (1 - d);
    if (monuments.some((m) => hit(m.pos, m.r)) || hit(wheat.position, wheat.r)) continue;
    const lost = buildings.filter((b) => !b.sink && hit(b.pos, b.r)); if (lost.length > 2 || lost.some((b) => b.type === 'castle' || !b.done) || (count('cottage') < 4 && lost.length)) continue;
    const sc = lost.length + Math.random() * 0.8; if (sc > bs) { bs = sc; best = { a, w, d, lost }; }
  }
  return best;
}
function bite(q) {
  ours.old.set(ours.now); state.bites.push([+q.a.toFixed(3), +q.w.toFixed(3), +q.d.toFixed(3), q.lost.map((b) => [b.type, +b.pos.x.toFixed(2), +b.pos.z.toFixed(2)])]);
  for (const b of q.lost) b.slide();
  const keep = buildings.filter((b) => !b.sink); coast(ours.rule, HX, HZ, { bites: state.bites, keep: [...keep.map((b) => [b.pos.x, b.pos.z, b.r]), ...monuments.map((m) => [m.pos.x, m.pos.z, m.r]), ...(wheat.visible ? [[wheat.position.x, wheat.position.z, wheat.r]] : [])] }); ours.moving = true;
  for (const v of villagers) { const a = Math.abs(Math.atan2(Math.sin(angleOf(v.pos.x, v.pos.z) - q.a), Math.cos(angleOf(v.pos.x, v.pos.z) - q.a))); if (a < q.w * 1.6) { v.panic(3.2, '😱 にげろ〜！'); v.target.set(rand(-3, 3), 0, rand(-1, 4)); } }
  tidyLand(); state.reclaim = Math.min(state.reclaim ?? 0, 0.1); boardDirty = true; mapDirty = true;
  const n = q.lost.map((b) => b.def.name).join('と ');
  return n;
}
function bigWave() { // a big wave rolls in, takes a bite out of the coast, and the villagers fill it in again
  const q = biteSpot(0.36); if (!q || state.bites.length >= 2) return false;
  const g = actors.wave(15), k = air(), R = radiusAt(ours.rule, q.a), dx = Math.cos(q.a), dz = Math.sin(q.a); let hit = false; g.rotation.y = Math.atan2(-dx, -dz);
  sfx.wave(); log('🌊 大波が くる〜！'); everyoneSay(['🌊 おおなみだ〜！', '😱 にげろ〜！'], 0.5, 'a');
  play(g, 4.4, (p, t) => {
    const u = Math.min(1, t / 2.9), d = lerp(R + 8, R * (1 - q.d * 0.7), u * u), h = t < 2.9 ? 0.35 + 0.85 * ease(u) : Math.max(0.02, 1.2 - (t - 2.9) * 1.1);
    g.position.set(dx * d, SEA_Y - 0.2, dz * d); g.scale.set(k * (0.7 + 0.35 * u), k * h, k); for (let i = 0; i < 4; i++) bits.add(g.position.x - dz * rand(-6, 6) * k, SEA_Y + 3.6 * h * k, g.position.z + dx * rand(-6, 6) * k, { c: [0xffffff, 0xd4f4ff], s: 0.28 * k, life: 0.8, vx: -dx * 4, vz: -dz * 4, vy: 2, g: 9 });
    if (hit || u < 0.86) return; hit = true; sfx.quake(); state.rumble = 2; buzzAll(0.9, 500); const n = bite(q);
    for (let i = 0; i < 9; i++) splash(dx * R * rand(0.72, 1.05) - dz * rand(-6, 6), dz * R * rand(0.72, 1.05) + dx * rand(-6, 6), 12, 9);
    gain({ happy: -4 }); log(n ? `🌊 大波が 岸を けずって、${n}が 海に のまれた…！` : '🌊 大波が 岸を けずって いった！'); chron('🌊 大波に 岸を けずられた'); showBanner('🌊 大波に 岸を けずられた！'); if (king && king.st !== 'held') king.flash('👑 わ、わしの 国が〜！', 3.5, 'k');
  });
  return true;
}
function mendBite() { // the bay is filled in, and what stood there is built again (nobody has to pay twice)
  const b = state.bites.shift(); ours.old.set(ours.now); const lost = b[3] || [];
  for (const [type, x, z] of lost) if (BUILD[type] && buildings.every((q) => Math.hypot(q.pos.x - x, q.pos.z - z) > q.r + 0.6)) sites.push(new Building(type, x, z, false));
  recoast(); ours.fresh = 1; for (let n = treeN() - trees.length; n > 0; n--) { const t = addTree(false); t.born = true; t.pos.copy(shoreP(b[0] + rand(-1, 1) * b[1], rand(1, 3))); }
  state.rumble = 1.2; sfx.rise(); buzzAll(0.4, 260); gain({ happy: 5 }); mapDirty = true;
  log(lost.length ? '⛏️ けずられた 岸が もどった！ 家も たてなおすぞ' : '⛏️ けずられた 岸が もどった！'); everyoneSay(['💪 もどった〜！', '🙌 まけないぞ'], 0.5, 'g'); if (state.bites.length) state.reclaim = 0;
}

// ───────────────────────── events
function quake(strong = 1) {
  if (!state.started || state.quakeT > 0) return false;
  state.quakeT = 3.2; state.quakeCool = 45; state.stats.quakes++;
  sfx.quake(); audio.setMood('quake'); gain({ happy: -2 }); buzzAll(0.8, 600); quakeSea(14);
  for (const v of villagers) v.panic(3.6);
  const p = (count('chapel') ? 0.2 : 0.42) * strong, hit = [];
  for (const b of buildings) if (b.done && !b.damaged && !b.fire && hit.length < 2 && Math.random() < p) { b.damage(); hit.push(b.def.name); }
  const q = state.land > -2 && !state.bites.length && (strong >= 2 || Math.random() < 0.3) ? biteSpot(strong >= 2 ? 0.26 : 0.17) : null, lost = q && bite(q);
  log(q ? (lost ? `🫨 岸が くずれて、${lost}が 海に おちた！` : '🫨 ゆれて、岸が くずれた！') : hit.length ? `🫨 ゆれた！ ${hit.join('と ')}が かたむく` : '🫨 ゆれた！ でも みんな 無事');
  if (strong >= 2 && state.rival) for (const r of rivalStuff) if (r.userData.kind === 'windmill') r.rotation.z = 0.3;
  return true;
}
function startDrought() {
  if (state.drought > 0 || !count('windmill')) return false;
  state.drought = 60 / state.pace; mapDirty = true;
  pray('rain', '日でりで 畑が カラカラ。雨を ください ☁️'); log('☀️ 日でり。畑が かわいて パンが つくれない');
  return true;
}
function endDrought(byGod) {
  state.drought = 0; mapDirty = true;
  if (byGod) { gain({ food: 6 }); crop = 1; puff('🌾 +6', wheat.position, 1.6, 2, 1.8, 'g'); log('🌧️ きせきの 雨！ 畑が よみがえった 🍞+6'); }
  else log('🌦️ やっと 雨が ふった');
  answer('rain', byGod, '🌧️ めぐみの 雨だ〜！ ありがとう');
}
function startFire() { const l = buildings.filter((b) => b.done && !b.fire && b.type !== 'well'); if (!l.length) return false; pick(l).ignite(); return true; }
function startHang() { if (prayers.has('hang')) return false; const l = villagers.filter((v) => (v.st === 'go' || v.st === 'done') && !v.prayKey); if (l.length < 2) return false; pick(l).hang(); return true; }
function festival(t = 28) { state.festival = t / Math.min(state.pace, 1.5); audio.setMood('festival', state.festival); log('🎆 おまつりだ〜！'); sfx.fanfare(); for (const v of villagers) if (v.st !== 'held' && v.st !== 'hang') v.begin('dance'); }
function fireworks(n = 8) { for (let i = 0; i < n; i++) setTimeout(() => {
  const k = air(), x = rand(-0.8, 0.8) * HX, y = rand(9, 14) * k, z = rand(-0.9, 0.4) * HZ, c = pick([[0xff6b6b, 0xffd0a8], [0xffd43b, 0xfff6cf], [0x6fe0ff, 0xe0f8ff], [0xf783ac, 0xffe0f0], [0x9be59a, 0xf0ffe0], [0xb197fc, 0xf0e8ff]]);
  for (let j = 0; j < 7; j++) bits.add(x, y * j / 8, z, { c: 0xfff0c0, s: 0.16 * k, life: 0.3 + j * 0.07, g: 0, glow: 1 }); sfx.firework();
  setTimeout(() => { bits.burst(x, y, z, 46, { c, s: 0.34 * k, life: 1.7, sp: 8.5 * k, sphere: true, even: true, g: 2.6 * k, glow: 1, r: 0.05 }); flashes.push([x, y, z, 1, c[0]]); }, 500);
}, i * 420); }
const flashes = [];

// the rival kingdom of Tonaria
const RIVAL_B = [['cottage', -7, 1.5, 3.4, 3.4], ['thatched_cottage', 7, 2, 3.6, 3.2], ['windmill', -3.5, -2.2, 3.2, 6], ['watchtower', 4, -2.5, 2.3, 7.4], ['tavern', 8.2, -2.6, 3.6, 3.8]];
function revealRival(instant) {
  if (state.rival) return;
  state.rival = 1; rivalG.visible = true; rivalG.userData.rise = instant ? 0 : 1; rivalG.position.y = instant ? 0 : -9; fog.userData.away = instant ? 1 : 0.001; fog.visible = !instant;
  if (!rivalKing) { rivalKing = new King(true); rivalKing.pos.set(0, 0, 1.5); }
  rivalShow(3, true);
  if (!instant) { sfx.quake(); buzzAll(0.4, 300); } mapDirty = true;
  boardDirty = true;
}
function rivalShow(n, quiet) {
  for (let i = rivalStuff.length; i < Math.min(n, RIVAL_B.length); i++) {
    const [k, x, z, w, h] = RIVAL_B[i], g = tonaHouse(k, x, z, w, h, quiet); rivalStuff.push(g);
    if (!quiet) sfx.place();
  }
  boardDirty = true; recoastRival();
}
function tonaHouse(k, x, z, w, h, quiet) {
  const g = new THREE.Object3D(), b = lib[k].box.getSize(new V3()); g.position.set(x, 0, z); g.scale.setScalar(Math.min(w / Math.max(b.x, b.z), h / b.y) / herd.kinds.get(k).geo.userData.s); g.userData = { kind: k, k: g.scale.x, pop: quiet ? 0 : 0.5, wear: null }; rivalG.add(g); g.userData.wear = wear(k, g, TONARIA[(Math.abs(x * 7) | 0) % 3]); return g;
}
function buildBridge(instant) {
  state.bridge = true;
  bridge.children.forEach((p, i) => { if (instant) p.visible = true; else setTimeout(() => { p.visible = true; sfx.place(); splash(0, p.position.z, 6, 4); dust(p.position, 5); }, 460 * i); });
  mapDirty = true;
}
// Tonaria keeps up: when we pull ahead, it builds more and its island grows.
const RIVAL_MORE = [['chapel', 0.3, -4.4, 3.4, 3.6], ['cottage', -11, -1.8, 3.2, 3.2], ['market_stall', 12, 0, 2.8, 2.6], ['smithy', -11.5, 4.2, 3.4, 3], ['thatched_cottage', 12.5, 5.2, 3.4, 3.2], ['watchtower', -13.5, -5.5, 2.3, 7.4]];
function rivalGrow(quiet) {
  if (!state.rival || rivalMore.length >= RIVAL_MORE.length) return false;
  const [k, x, z, w, h] = RIVAL_MORE[rivalMore.length], g = tonaHouse(k, x, z, w, h, quiet); rivalMore.push(g);
  theirs.old.set(theirs.now); recoastRival(); if (!quiet) theirs.fresh = 1; boardDirty = true;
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
  { at: 0.22, steps: [[0, chapter(3, 'むこう岸の 国')], [2, () => { revealRival(); log('🌫️ くもが 晴れて、むこう岸に 国が あらわれた'); }], [6, say('a', 'あっ！ きりの むこうに 国が！')],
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
    [18, () => { const n = Math.min(5, state.food); gain({ food: -n, happy: 5 }); puff(`🍞 ${n} を おすそわけ`, new V3(0, 0, shoreZ(0, -1) + 1), 1.6, 2, 2.2, 'g'); state.friends = true; }],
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
    const a = rand(0, 6.283), front = a > 0.5 && a < 2.64, m = front ? rand(0.9, 2.2) : rand(0.9, 4.5), r = radiusAt(ours.rule, a) - m, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (front && (Math.random() < 0.6 || (state.land < 1 && Math.abs(x) < 6))) continue; // keep the near side open: you look in from there
    if (spotFree(x, z, 1.0) && trees.every((t) => Math.hypot(t.pos.x - x, t.pos.z - z) > 1.7) && !(Math.abs(x) < 2.4 && z < 0) && (!wheat.visible || Math.hypot(x - wheat.position.x, z - wheat.position.z) > 3.4)) return new V3(x, 0, z);
  }
  return shoreP(pick([rand(-0.4, 0.4), rand(2.8, 3.5)]), 1);
}
function clearWorld() {
  for (const e of [...buildings, ...villagers, ...animals, ...intruders]) e.remove();
  for (const t of trees) herd.drop(t.item);
  for (const r of [...rivalStuff, ...rivalMore]) { rivalG.remove(r); undress(r.userData.wear); }
  for (const m of monuments) { kingdom.remove(m.g); m.g.geometry.dispose(); }
  for (const w of [...wonders]) w.remove();
  for (const a of acts) if (a.g) kingdom.remove(a.g);
  coming = 0; flashes.length = lanterns.length = acts.length = 0; bits.p.forEach((q) => { q.life = 0; });
  if (king) king.remove();
  if (rivalKing) rivalKing.remove();
  if (cloud) cloud.remove();
  buildings.length = villagers.length = animals.length = trees.length = intruders.length = rivalStuff.length = rivalMore.length = monuments.length = sites.length = 0; king = rivalKing = cloud = null;
  planNeed = {}; for (const k in noRoom) delete noRoom[k];
  prayers.clear(); rivalG.visible = false; rivalG.position.y = -9; rivalG.userData.rise = 0; bridge.children.forEach((p) => { p.visible = false; });
  wheat.visible = false; crop = 0.6; campfire.visible = true; fog.userData.away = 0; fog.visible = true;
  Object.assign(story, { beat: null, t: 0, i: 0, base: 0, cast: {}, want: {}, after: null, afterT: 0, onIntruder: null, fest: false });
}
function buildWorld(save) {
  clearWorld();
  Object.assign(state, { wood: 14, food: 12, gold: 6, happy: 70, faith: 0, day: 1, chapter: 0, chapterTitle: '', storyIdx: 0, orderIdx: 0, rival: 0, bridge: false, friends: false, drought: 0, festival: 0, stats: freshStats(),
    pop: 3, land: LAND_MIN, era: 0, reclaim: null, wantType: null, sickT: 0, rainT: 0, rumble: 0, houseLv: 0, seen: {}, today: {}, chron: [], monuments: [], bites: [], wonders: 0, wonderP: null, deed: { asked: 0, done: 0 }, luck: 1 });
  if (save) {
    for (const k of ['wood', 'food', 'gold', 'happy', 'faith', 'day', 'chapter', 'chapterTitle', 'storyIdx', 'orderIdx', 'friends']) if (save[k] !== undefined) state[k] = save[k];
    Object.assign(state.stats, save.stats);
    state.pop = clamp(save.pop | 0, 3, 999); state.land = clamp(save.land | 0, LAND_MIN, LAND_MAX); state.houseLv = clamp(save.houseLv | 0, 0, 4); state.reclaim = typeof save.reclaim === 'number' ? save.reclaim : null;
    if (save.seen && typeof save.seen === 'object') state.seen = { ...save.seen };
    if (Array.isArray(save.chron)) state.chron = save.chron.filter((c) => Array.isArray(c)).slice(-40);
    if (Array.isArray(save.monuments)) state.monuments = save.monuments.filter((m) => Array.isArray(m)).slice(0, 8);
    if (Array.isArray(save.bites)) state.bites = save.bites.filter((b) => Array.isArray(b) && b[1] > 0).slice(0, 2); if (state.bites.length) state.reclaim = 0;
    state.wonders = clamp(save.wonders | 0, 0, WONDERS.length); state.wonderP = typeof save.wonderP === 'number' && state.wonders < WONDERS.length ? save.wonderP : null; state.luck = clamp(+save.luck || 1, 1, 3);
  }
  state.era = eraOf(state.pop); HX = HX0 * landF(state.land); HZ = HZ0 * landF(state.land);
  if (save) for (const b of save.buildings) { if (!BUILD[b.type]) continue; const x = new Building(b.type, b.x, b.z, b.p >= 1); if (b.p < 1) { x.progress = b.p; x.show(); sites.push(x); } }
  if (count('windmill')) wheat.visible = true;
  for (const [x, z, kind] of state.monuments) makeMonument(x, z, kind);
  recoast(); recoastRival(); ours.now.set(ours.rule); theirs.now.set(theirs.rule);
  for (let i = treeN(); i > 0; i--) addTree(true);
  for (let i = 0; i < state.wonders; i++) new Wonder(i, 1).finish(true);
  if (state.wonderP != null) sites.push(new Wonder(state.wonders, state.wonderP));
  const n = Math.min(state.pop, VIS_MAX);
  for (let i = 0; i < n; i++) addVillager();
  king = new King(false); king.pos.set(0.8, 0, 3.4);
  new Animal('sheep', '🐑 メェ〜').pos.set(-0.55 * HX, 0, 3); new Animal('sheep', '🐑 メェ〜').pos.set(0.6 * HX, 0, 2);
  cloud = new Cloud();
  if (state.storyIdx >= 3) { revealRival(true); rivalShow(state.storyIdx >= 8 ? 5 : state.storyIdx >= 5 ? 4 : 3, true); }
  if (state.storyIdx >= 8) buildBridge(true);
  if (save && state.rival) for (let i = 0; i < (save.rivalExtra | 0); i++) rivalGrow(true);
  story.base = state.storyIdx < STORY.length ? STORY[state.storyIdx].at : 0;
  campFire(); showStatue(true); easeWorld(0.016, true); repaint(); for (const h of hudEnts) h.sync(); herd.update(); orbit.fit = wantFit();
}
function saveGame() {
  if (!state.started) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ wood: state.wood, food: state.food, gold: state.gold, happy: state.happy, faith: state.faith, day: state.day + (state.finished ? 1 : 0), chapter: state.chapter, chapterTitle: state.chapterTitle,
      storyIdx: state.storyIdx, orderIdx: state.orderIdx, friends: state.friends, stats: state.stats, pop: state.pop,
      land: state.land, houseLv: state.houseLv, reclaim: state.reclaim, bites: state.bites, wonders: state.wonders, wonderP: state.wonderP, luck: state.finished ? tomorrow() : state.luck, seen: state.seen, chron: state.chron, monuments: state.monuments, rivalExtra: rivalMore.length,
      buildings: buildings.filter((b) => !b.sink).map((b) => ({ type: b.type, x: b.pos.x, z: b.pos.z, p: b.done ? 1 : +b.progress.toFixed(2) })) }));
  } catch { /* private mode: play without saving */ }
}
function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && Array.isArray(s.buildings) ? s : null; } catch { return null; } }

// ───────────────────────── simulation
let hungerT = 28, flavorT = 30, saveT = 10, tradeT = 30, cropT = 2;

// ───────────────────────── できごと: what the events in fate.js look like and do
// Actors cross the scene as real little things: play(object, seconds, (k 0…1, seconds so far, dt) => …, end)
const acts = [];
function play(g, dur, run, end) { const a = { g, t: 0, dur, run, end }; if (g) kingdom.add(g); acts.push(a); run?.(0, 0, 0); return a; }
function updateActs(dt) {
  for (let i = acts.length - 1; i >= 0; i--) {
    const a = acts[i]; a.t += dt; const k = Math.min(1, a.t / a.dur); a.run?.(k, a.t, dt);
    if (a.t >= a.dur) { acts.splice(i, 1); if (a.g) { kingdom.remove(a.g); a.g.traverse((o) => { if (o.isMesh && !o.userData.keep) o.geometry.dispose(); }); } a.end?.(); }
  }
}
const ease = (k) => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k;
const awake = () => villagers.filter((v) => v.st !== 'held' && v.st !== 'hang');
const kingSay = (text) => { if (king && king.st !== 'held') king.flash('👑 ' + text, 3.5, 'k'); };
function someoneSay(text, style = 'w') { const l = awake(); if (l.length) pick(l).flash(text, 2.5, style); }
let chatN = 0;
function everyoneSay(lines, p = 0.5, style = 'w') { chatN = 0; for (const v of awake()) if (Math.random() < p && chatN++ < 5) v.flash(pick(lines), 2.5, style); }
function everyoneLook() { for (const v of awake()) if (v.st !== 'panic') v.gaze = 3; } // they stop and look up
function makeMonument(x, z, kind) {
  const p = [];
  if (kind === 'crater') { p.push([new THREE.CylinderGeometry(1.5, 1.7, 0.12, 12), 0x6b5a48, [0, 0.04, 0]], [new THREE.IcosahedronGeometry(0.6, 0), 0x4a4350, [0, 0.4, 0]], [new THREE.IcosahedronGeometry(0.22, 0), 0x9ff0ff, [0.35, 0.8, 0.2], [0, 0, 0], 1, { glow: 1.5 }], [new THREE.IcosahedronGeometry(0.17, 0), 0x9ff0ff, [-0.45, 0.55, 0.25], [0, 0, 0], 1, { glow: 1.5 }]); for (let i = 0; i < 8; i++) p.push([new THREE.IcosahedronGeometry(0.28, 0), 0x7d6b58, [Math.cos(i * 0.785) * 1.45, 0.12, Math.sin(i * 0.785) * 1.45], [i, i, 0]]); }
  else { p.push([new THREE.CylinderGeometry(0.22, 0.5, 2.6, 4), 0xa9a394, [0, 1.3, 0]]); for (const [dx, dz, w] of [[0.9, 0.3, 0.5], [-0.8, 0.5, 0.4], [0.2, -0.9, 0.45]]) p.push([new THREE.BoxGeometry(w, w * 0.8, w), 0xa9a394, [dx, w * 0.4, dz], [0, dx * 3, 0]]); for (const s of [-1, 1]) p.push([new THREE.CylinderGeometry(0.16, 0.2, 1.5, 6), 0xbdb6a4, [s * 1.1, 0.75, -0.6]]); p.push([new THREE.BoxGeometry(2.6, 0.24, 0.4), 0xbdb6a4, [0, 1.6, -0.6]]); }
  const g = toy(p); g.receiveShadow = true; g.position.set(x, 0, z); kingdom.add(g); monuments.push({ g, pos: g.position, r: 1.4 }); mapDirty = true;
}
function addMonument(kind = 'ruins', at) {
  if (state.monuments.length >= 8) return false;
  const lot = at || findLot({ r: 1.0 }, 'monument'); if (!lot) return false;
  state.monuments.push([+lot[0].toFixed(1), +lot[1].toFixed(1), kind]); makeMonument(lot[0], lot[1], kind); recoast();
  dust(V.set(lot[0], 0, lot[1]), 26); return true;
}
// a boat slides along the near shore to x, stays a moment, and leaves
function boatTo(x, sail, stripe, arrive, stay = 2) {
  const b = actors.boat(sail, stripe), k = air(), zs = () => shoreZ(x) + 3.4, x0 = -HX * 0.62 - 4, z0 = shoreZ(0) + 5.2; b.scale.setScalar(k); let there = false;
  const bob = (t) => { b.position.y = SEA_Y + 0.1 + Math.sin(t * 2) * 0.1; b.rotation.z = Math.sin(t * 1.6) * 0.06; };
  play(b, 5 + stay + 4.5, (q, t) => {
    bob(t);
    if (t < 5) { const e = ease(t / 5); b.position.x = lerp(x0, x, e); b.position.z = lerp(z0, zs(), e); b.rotation.y = 1.35; b.scale.setScalar(k * Math.min(1, t * 1.5)); if (Math.random() < 0.2) bits.add(b.position.x - 1.2, SEA_Y + 0.1, b.position.z + rand(-0.4, 0.4), { c: 0xffffff, s: 0.25, life: 0.8, vy: 0.6, g: 2 }); }
    else if (t < 5 + stay) { if (!there) { there = true; arrive?.(new V3(x, 0, shoreZ(x) - 0.8)); } }
    else { const e = ease((t - 5 - stay) / 4.5); b.position.x = lerp(x, HX * 0.62 + 4, e); b.position.z = lerp(zs(), z0, e); b.scale.setScalar(k * Math.min(1, (1 - (t - 5 - stay) / 4.5) * 4)); }
  });
}
let coming = 0; // people on their way in boats
function boatIn(n) { coming += n; boatTo(pierX() - 1.9, 0xfff3da, 0x57b86a, (at) => { coming -= n; addPeople(Math.max(1, Math.min(n, room() + 1)), 'boat', at); }); }
function hopSheep(at) { const a = new Animal('sheep', '🐑 メェ'); a.g.scale.setScalar(0.65); a.pos.copy(at); return a; }
const DUSK = () => dayT() > 0.8;

const events = {
  whirlwind() {
    const z0 = rand(-0.5, 0.5) * HZ, z1 = rand(-0.5, 0.5) * HZ, g = actors.tornado(); g.scale.setScalar(air()); let hit = false;
    play(g, 8, (k, t, dt) => {
      g.position.set(lerp(-HX - 5, HX + 5, k), 0, lerp(z0, z1, k) + Math.sin(t * 1.4) * 2.4); g.children.forEach((r, i) => { r.rotation.y += dt * (9 - i * 0.5); r.position.x = Math.sin(t * 3 + i * 0.5) * i * 0.07; r.position.z = Math.cos(t * 2.6 + i * 0.5) * i * 0.07; });
      if (Math.random() < 0.7) { const a = rand(0, 6.28), r = rand(0.5, 2); bits.add(g.position.x + Math.cos(a) * r, rand(0, 3), g.position.z + Math.sin(a) * r, { c: inField(g.position.x, g.position.z) ? [0x7cc25a, 0xc9a46a, 0x8a5a33] : 0xd4f4ff, s: 0.28, life: 1, vx: -Math.sin(a) * 6, vz: Math.cos(a) * 6, vy: rand(3, 7), g: 2 }); }
      for (const v of villagers) if (v.st !== 'held' && v.st !== 'hang' && v.st !== 'panic' && Math.hypot(v.pos.x - g.position.x, v.pos.z - g.position.z) < 3.4) v.panic(1.8, '🌪️ とばされる〜！');
      for (const tr of trees) if (tr.wob <= 0 && Math.hypot(tr.pos.x - g.position.x, tr.pos.z - g.position.z) < 4) tr.wob = 0.9;
      if (!hit && k > 0.5) { hit = true; const l = buildings.filter((b) => b.done && !b.damaged && !b.fire); if (l.length && Math.random() < 0.6) l.sort((a, b) => Math.hypot(a.pos.x - g.position.x, a.pos.z - g.position.z) - Math.hypot(b.pos.x - g.position.x, b.pos.z - g.position.z))[0].damage(); }
    });
    gain({ wood: -Math.min(state.wood, 3) }); log('🌪️ つむじ風が 国を 通りぬけた 🪵-3'); sfx.bad();
  },
  shootingStar(big) {
    const n = big ? 26 : 1, k = air();
    for (let i = 0; i < n; i++) setTimeout(() => {
      const x = rand(-1, 0.5) * HX, z = -HZ * rand(0.2, 1), y = rand(11, 15) * k, g = new THREE.Mesh(starGeo, starMat); g.userData.keep = true; g.scale.setScalar(k * rand(0.7, 1.2)); g.rotation.z = -0.5;
      play(g, 1.3, (q, t) => { g.position.set(x + q * 15 * k, y - q * 7.6 * k, z + q * 2); if (Math.random() < 0.8) bits.add(g.position.x, g.position.y, g.position.z, { c: [0xfff6cf, 0xbfe4ff], s: 0.16 * k, life: 0.8, vy: -0.5, g: 0.5, glow: 1 }); });
    }, i * 260);
    everyoneLook(); someoneSay('🌠 あっ、流れ星！');
  },
  rain() {
    state.rainT = 14; const g = new THREE.Group(), k = air(); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(puffGeo, greyMat); c.userData.keep = true; c.castShadow = true; c.position.set((i % 3 - 1) * 9 * landNow, 0, (i < 3 ? -1 : 1) * 5 * landNow); c.scale.setScalar(k * (1.5 + (i % 2) * 0.4)); g.add(c); }
    play(g, 15, (q, t) => { const e = t < 3 ? ease(t / 3) : t > 12 ? 1 - ease((t - 12) / 3) : 1; g.position.set(lerp(-6, 6, q), (9 + (1 - e) * 5) * k, 0); g.scale.setScalar(Math.max(0.01, e)); });
    if (state.drought > 0) endDrought(false);
    for (const b of buildings) if (b.fire) { b.extinguish(null); log('🌦️ 通り雨で 火が きえた'); }
    if (count('windmill')) { gain({ food: 2 }); crop = Math.min(1, crop + 0.3); paintWheat(); }
    log('🌦️ 通り雨。畑が よろこんで いる'); everyoneSay(['☔ ぬれた〜', '🌧️ めぐみの 雨じゃ', '☔ せんたくもの！'], 0.4);
    if (!DUSK() && Math.random() < 0.35) setTimeout(() => events.rainbow(), 15000);
  },
  rainbow() { const k = air(), m = actors.rainbow(15 * k); m.position.set(0, SEA_Y, -HZ * 0.72); m.rotation.y = 0.12; play(m, 18, (q) => { m.material.opacity = Math.min(1, q * 6, (1 - q) * 6) * 0.85; }); everyoneLook(); },
  merchant() {
    const k = Math.max(1, Math.round(rep()));
    boatTo(pierX() + 1.9, 0xffd34d, 0x4c9be2, (at) => {
      if (state.food >= 12 * k) { gain({ food: -6 * k, gold: 5 * k }); puff(`💰 +${5 * k}`, at, 1.6, 2, 2, 'g'); log(`⛵ 旅の 商人に パンを 売った 🍞-${6 * k} 💰+${5 * k}`); }
      else if (state.gold >= 4 * k) { gain({ gold: -4 * k, wood: 8 * k }); puff(`🪵 +${8 * k}`, at, 1.6, 2, 2, 'g'); log(`⛵ 旅の 商人から 木を 買った 💰-${4 * k} 🪵+${8 * k}`); }
      else { gain({ happy: 3 }); log('⛵ 旅の 商人が めずらしい 話を して いった'); }
      someoneSay('⛵ いらっしゃい！'); sfx.coin();
    }, 3);
  },
  boast() {
    if (story.after || !rivalKing) return false;
    say('rival', pick(['きょうの パンは うちの かち じゃ', 'おぬしの 国、また 大きく なったのう', 'こんど しょうぎ でも どうじゃ', 'わが国の ヒツジは 世界一 じゃ']))();
    follow([[3.5, say('king', pick(['まけぬぞ！', 'おぬしもな。わっはっは', 'のぞむ ところじゃ']))]]);
  },
  birds() {
    const g = new THREE.Group(), k = air(), z = rand(-0.6, 0.3) * HZ, dir = pick([-1, 1]), l = [];
    for (let i = 0; i < 7; i++) { const b = actors.bird(), r = (i + 1) >> 1; b.position.set(-r * 1.6, (r % 2) * 0.3, (i % 2 ? 1 : -1) * r * 1.3); b.rotation.y = Math.PI / 2; g.add(b); l.push(b); }
    g.scale.setScalar(k); g.rotation.y = dir > 0 ? 0 : Math.PI;
    play(g, 9, (q, t) => { g.position.set(dir * lerp(-HX - 14, HX + 16, q), (8 + Math.sin(t) * 0.5) * k, z + Math.sin(q * 3) * 3); l.forEach((b, i) => { const f = Math.sin(t * 9 + i) * 0.7; b.userData.wings[0].rotation.z = f; b.userData.wings[1].rotation.z = -f; }); });
  },
  fish() { // a shoal leaps off the near shore
    const z = shoreZ(0) + 4; for (let i = 0; i < 7; i++) { const f = toy([[new THREE.SphereGeometry(0.42, 7, 5), pick([0x6fb7e8, 0xff9a6b, 0xffd34d]), [0, 0, 0], [0, 0, 0], [0.5, 0.75, 1.5]], [new THREE.ConeGeometry(0.35, 0.5, 4), 0x4c86c0, [0, 0, -0.75], [1.57, 0, 0], [0.4, 1, 1]]]), x = rand(-0.5, 0.5) * HX, d = pick([-1, 1]), t0 = i * 0.45; f.visible = false; f.scale.setScalar(air());
      play(f, 3.2 + t0, (q, t) => { const u = ((t - t0) / 1.05) % 1.5; f.visible = t > t0 && u < 1; if (!f.visible) return; f.position.set(x + d * u * 3.4, SEA_Y + Math.sin(u * Math.PI) * 2.6 - 0.2, z + (i % 3) * 0.5); f.rotation.set(-Math.cos(u * Math.PI) * 1.1, d * 1.57, 0, 'YXZ'); if ((u < 0.06 || u > 0.94) && Math.random() < 0.6) splash(f.position.x, f.position.z, 4, 3); }); }
  },
  ghost() {
    const b = buildings.length ? pick(buildings) : null, x0 = b ? b.pos.x : 0, z0 = b ? b.pos.z : 1.5, g = actors.ghost(), dx = rand(-9, 9), dz = rand(-5, 5), k = air(); g.scale.setScalar(k * 1.25);
    play(g, 8, (q, t) => { g.position.set(x0 + dx * q + Math.sin(t * 2) * 0.6, 1.2 + Math.sin(t * 2.6) * 0.5 + q * 2, z0 + dz * q); g.rotation.y = Math.sin(t * 1.3) * 0.8; g.material.opacity = Math.min(1, q * 5, (1 - q) * 5) * 0.82; });
    for (const v of awake()) if (Math.random() < 0.6) v.panic(2.2, '👻 で、でた〜！');
    gain({ happy: -2, faith: 1 }); log('👻 夜の 国に おばけが 出た！');
  },
  rivalSay(text) { if (rivalKing && !story.beat) say('rival', text)(); },
  addSheep() { const base = animals[0], a = hopSheep(base ? new V3(base.pos.x + 1, 0, base.pos.z) : freeSpot(0.8)); clampIn(a.pos); sparkle(a.pos, 12); },
  dance(n) { for (const v of awake().slice(0, n)) v.begin('dance'); },
  circus() { // a striped tent on a raft, carried through the air by balloons, stops beside the island; everybody dances
    const g = actors.circus(), k = air() * 0.95; g.scale.setScalar(k); let gay = 0; const T = 27, X = radiusAt(ours.rule, 0) + 2.2;
    play(g, T, (q, t, dt) => {
      const e = t < 6 ? ease(t / 6) : t > T - 6 ? 1 - ease((t - T + 6) / 6) : 1; g.position.set(X + (1 - e) * 16, 1.6 * k + (1 - e) * 9 * k + Math.sin(t * 1.3) * 0.3, 2 + (1 - e) * (t < 6 ? -12 : 10)); g.scale.setScalar(k * Math.min(1, e * 3 + 0.02)); g.rotation.set(Math.sin(t * 1.1) * 0.03, -0.5, Math.sin(t * 1.3) * 0.03);
      const b = g.userData.ball; b.position.set(Math.sin(t * 1.3) * 2.4, 1.05 + Math.abs(Math.sin(t * 4)) * 0.9, 3.1); b.rotation.z = -t * 3;
      if (e > 0.98 && (gay -= dt) <= 0) { gay = 0.8; confetti(g.position.x + rand(-3, 1) * k, g.position.y + 3 * k, g.position.z + rand(-1, 3), 16); }
    });
  },
  balloon() {
    const z = rand(-0.4, 0.5) * HZ, x = rand(-0.5, 0.5) * HX, g = actors.balloon(), k = air(); g.scale.setScalar(k); let gone = false;
    play(g, 14, (q, t) => {
      g.position.set(lerp(-HX - 8, HX + 8, q), (6.6 + Math.sin(t * 0.8) * 0.6 + q) * k, z); g.rotation.y = t * 0.15;
      if (gone || g.position.x < x) return; gone = true; const p = actors.parcel(), y0 = g.position.y - 2 * k; p.scale.setScalar(k);
      play(p, 3.4, (u, s) => { p.position.set(x + Math.sin(s * 2.4) * 0.8, lerp(y0, 0.3, u), z); p.rotation.z = Math.sin(s * 2.4) * 0.2; }, () => {
        const n = Math.max(1, Math.round(rep())), r = pick(['gold', 'food', 'wood']), ic = { gold: '💰', food: '🍞', wood: '🪵' }[r], a = 5 * n; gain({ [r]: a }); puff(`${ic} +${a}`, V.set(x, 0, z), 1.6, 2, 2, 'g'); confetti(x, 0.5, z, 26); log(`🎈 気球から おとしものが ふって きた ${ic}+${a}`); sfx.coin();
      });
    });
    everyoneLook();
  },
  wizard() {
    const g = new THREE.Group(), m = skClone(lib.char_herbalist.scene), k = air(); m.scale.multiplyScalar(1.9); g.add(m); const mx = new THREE.AnimationMixer(m); mx.clipAction(lib.char_herbalist.animations.find((a) => a.name === 'Walk')).play();
    m.traverse((o) => { if (o.isSkinnedMesh) { o.material = o.material.clone(); o.material.color.set(0x8f7bff); o.userData.keep = true; } });
    const H = lib.char_herbalist.box.max.y * 1.9; g.add(toy([[new THREE.ConeGeometry(0.62, 1.7, 8), 0x5b3fc0, [0, H + 0.5, -0.05], [-0.12, 0, 0]], [new THREE.CylinderGeometry(1.0, 1.05, 0.1, 10), 0x5b3fc0, [0, H - 0.25, 0]], [new THREE.IcosahedronGeometry(0.16, 0), 0xffe14d, [0, H + 1.35, -0.12], [0, 0, 0], 1, { glow: 1.3 }], [new THREE.CylinderGeometry(0.07, 0.07, 3.4, 5), 0x7a5230, [1.0, 1.7, 0.4]], [new THREE.IcosahedronGeometry(0.28, 1), 0x7ff0ff, [1.0, 3.5, 0.4], [0, 0, 0], 1, { glow: 1.5 }]]));
    const x0 = -HX * 0.9; let cast = false;
    play(g, 14, (q, t, dt) => {
      mx.update(dt * (t < 5 || t > 9 ? 1 : 0)); if (t < 5) { g.position.set(lerp(x0, 0, t / 5), 0, 4.8); g.rotation.y = Math.PI / 2; } else if (t < 9) { g.rotation.y = lerp(Math.PI / 2, 0, Math.min(1, t - 5)); }
      else { const u = (t - 9) / 5; g.rotation.y = Math.PI / 2; g.position.set(u * u * (HX + 6), u * u * 11 * k, 4.8); }
      if (Math.random() < 0.5) bits.add(g.position.x + 1, g.position.y + 3.4, g.position.z + 0.4, { c: [0xb8a4ff, 0x7ff0ff, 0xffe27a], s: 0.2, life: 1.2, vy: 0.6, vx: rand(-1, 1), vz: rand(-1, 1), g: 0.5, glow: 1 });
      if (t < 6.2 || cast) return; cast = true; bits.burst(0, 4, 4.8, 90, { c: [0xb8a4ff, 0x7ff0ff, 0xffe27a, 0xff9ed2], s: 0.3, life: 1.9, sp: 11, sphere: true, g: 1, glow: 1 }); sfx.magic(); buzzAll(0.4, 160);
      let n = 0; for (const b of [...buildings]) if (b.damaged && !b.fire) { b.fixed(null); n++; }
      if (state.drought > 0) { endDrought(false); n++; }
      if (n) log('🧙 まほうつかいが つえを ふると、こわれた ものが なおった'); else { const f = Math.min(60, Math.max(6, state.food)); gain({ food: f }); log(`🧙 まほうつかいが パンを ふやして くれた 🍞+${f}`); }
      crop = 1; paintWheat(); for (const tr of trees) tr.wob = 0.8; gain({ faith: 5, happy: 5 }); someoneSay('🧙 すごい、まほうだ！', 'g');
    });
  },
  dragon() {
    const d = actors.dragon(), k = air(), hx = HX / k, hz = HZ / k; d.g.scale.setScalar(k); const T = 17; let did = 0;
    d.route([[-hx * 1.5, 5, -hz * 2.9], [-hx * 0.9, 13, -hz * 1.6], [hx * 0.5, 12, -hz * 1.1], [hx * 1.05, 9, 0], [hx * 0.35, 6.6, hz * 0.85], [-hx * 0.75, 6.8, hz * 0.6], [-hx * 0.8, 8, -hz * 0.4], [0, 9, -hz * 0.65], [hx * 0.7, 10, 0], [hx * 0.5, 12, hz * 1.2], [-hx * 1.2, 15, hz * 1.0], [-hx * 2.6, 20, -hz * 1.6], [-hx * 3.6, 23, -hz * 3]].map((p) => new V3(...p)));
    const total = d.len + d.body * 0.4;
    play(d.g, T, (q, t, dt) => {
      d.pose(Math.min(d.len, q * total), t); const h = d.head.position;
      if (q > 0.36 && q < 0.5) { if (!did) { did = 1; sfx.roar(); buzzAll(0.8, 500); state.rumble = 0.8; }
        V.set(0, -0.35, 1).applyQuaternion(d.head.quaternion); for (let i = 0; i < 3; i++) bits.add(h.x * k + V.x * 2, h.y * k + V.y * 2, h.z * k + V.z * 2, { c: [0xff7a1f, 0xffb02e, 0xffe27a, 0xf04a1a], s: rand(0.4, 0.9) * k, life: 0.75, vx: V.x * 13 + rand(-2, 2), vy: V.y * 13 + rand(-2, 2), vz: V.z * 13 + rand(-2, 2), g: -2, glow: 1 }); }
      if (q > 0.6 && did === 1) { did = 2; if (Math.random() < 0.4 && startFire()) log('🐉 りゅうの ひと吹きで 火が ついた！'); else { const n = 15 * Math.max(1, Math.round(rep())); gain({ gold: n }); log(`🐉 りゅうが たからを おとして いった 💰+${n}`); did = 3; sfx.coin(); } }
      if (did === 3 && q < 0.74) bits.add(h.x * k, h.y * k - 0.6, h.z * k, { c: [0xffd43b, 0xffe98a, 0xffb82e], s: 0.36, life: 2.2, vx: rand(-1, 1), vz: rand(-1, 1), g: 9, floor: 0.15, glow: 1 });
    }, () => events.rivalSay('ひ、ひぃ〜！ りゅうじゃ〜！'));
    setTimeout(() => { for (const v of awake()) if (Math.random() < 0.6) v.panic(3, pick(['🐉 りゅうだ〜！', '😱 たべられる〜！', '🐉 でっかい…！'])); }, 3500);
    everyoneLook(); gain({ faith: 3 }); log('🐉 りゅうが 空を よこぎった！'); sfx.quake();
  },
  whale() { // out of the sea of clouds, right over the roofs
    const w = actors.whale(), k = air() * 1.12, z = rand(-0.15, 0.25) * HZ, dir = pick([-1, 1]); w.g.scale.setScalar(k); let sung = 0;
    play(w.g, 26, (q, t) => {
      const x = lerp(-HX - 22 * k, HX + 24 * k, q), y = 7.6 * k - Math.pow(Math.abs(q - 0.5) * 2, 4) * 16 * k; w.g.position.set(dir * x, y + Math.sin(t * 0.7) * 0.5, z + Math.sin(q * Math.PI) * 2.5); w.g.rotation.set(Math.pow((q - 0.5) * 2, 3) * 0.5, dir * Math.PI / 2, Math.sin(t * 0.5) * 0.06, 'YXZ'); w.pose(t);
      if (t > 7 + sung * 6 && sung < 3) { sung++; sfx.whale(); buzzAll(0.25, 400); }
      if (q > 0.3 && q < 0.72 && Math.random() < 0.75) { const px = w.g.position.x + dir * 1.2 * k, py = w.g.position.y + 2.4 * k; for (let i = 0; i < 2; i++) bits.add(px, py, w.g.position.z, { c: [0xffffff, 0xbfe9ff, 0xffe6a8, 0xffc8e0], s: 0.24, life: 2.3, vx: rand(-3, 3), vy: rand(4, 7), vz: rand(-3, 3), g: 7, glow: 1 }); }
    });
    everyoneLook(); setTimeout(() => everyoneSay(['🐋 くじらだ…！', '🐋 空を およいでる', '✨ きれい…', '🎵 うたってる'], 0.5, 'g'), 5000);
    const f = 10 * Math.max(1, Math.round(rep())); gain({ happy: 12, food: f, faith: 4 }); log(`🐋 空とぶ くじらが 国の 上を およいで いった 🍞+${f} ごきげん +12`);
  },
  meteor() {
    const lot = findLot({ r: 1.2 }, 'monument') || [rand(-0.6, 0.6) * HX, rand(-0.6, 0.6) * HZ], g = actors.meteor(), k = air(), from = new V3(lot[0] + 26, 24, lot[1] - 18).multiplyScalar(1), to = new V3(lot[0], 0.4, lot[1]); g.scale.setScalar(k);
    g.quaternion.setFromUnitVectors(new V3(0, 1, 0), from.clone().sub(to).normalize()); everyoneSay(['☄️ なにか くる！', '😱 おちて くる〜！'], 0.5, 'a');
    play(g, 2.4, (q) => { g.position.lerpVectors(from, to, q * q); for (let i = 0; i < 3; i++) bits.add(g.position.x + rand(-0.5, 0.5), g.position.y + rand(-0.5, 0.5), g.position.z, { c: [0xff8a2e, 0xffd36b, 0xff5a1f], s: rand(0.4, 0.8) * k, life: 0.9, vy: 1, g: 0, glow: 1 }); }, () => {
      state.rumble = 2.4; sfx.boom(); buzzAll(1, 700); bits.burst(lot[0], 0.4, lot[1], 90, { c: [0xffb02e, 0xffe27a, 0x8a6a4a, 0x5b4a40], s: 0.5, life: 1.8, sp: 13, up: 1, g: 12, floor: 0.1 }); dust(to, 40, 0xcdb890);
      addMonument('crater', lot); const n = 20 * Math.max(1, Math.round(rep())); gain({ gold: n, faith: 4 }); log(`☄️ いんせきが おちた！ ほしの かけらを ひろった 💰+${n}`); for (const v of awake()) v.panic(2.5, '☄️ そらが おちて きた〜！');
    });
  },
  unicorn() {
    const g = actors.unicorn(), z = rand(0.1, 0.45) * HZ, RB = [0xff8fb8, 0xffc46b, 0xfff08a, 0x9be59a, 0x8fd0ff, 0xc3a4ff]; g.scale.setScalar(1.6); let n = 0;
    play(g, 18, (q, t) => { const a = lerp(Math.PI * 1.08, -Math.PI * 0.08, q), r = HX * 0.78; g.position.set(Math.cos(a) * r, Math.abs(Math.sin(t * 5)) * 0.35, z * Math.sin(a) + 3.2); g.rotation.y = Math.PI / 2 + Math.cos(a) * 0.5; g.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 9 + (i % 3 ? 0 : 3.1)) * 0.6; });
      for (let i = 0; i < 2; i++) bits.add(g.position.x - 1.2, 1.2 + (n % 6) * 0.2, g.position.z, { c: RB[n++ % 6], s: 0.32, life: 3.2, vy: 0.25, g: 0, glow: 1 }); });
    gain({ happy: 15, faith: 10 }); log('🦄 ユニコーンが 国を 歩いて いる…！ ごきげん +15 信仰 +10'); everyoneSay(['🦄 わぁ…！', '🦄 ほんとに いたんだ', '✨ きれい…'], 0.7, 'g');
  },
  ufo() {
    const a = animals.find((x) => x.st !== 'held'), at = a ? a.pos.clone() : new V3(0, 0, 1.5), g = actors.ufo(), k = air(), Y = 6 * k; g.scale.setScalar(k); let took = false; if (a) { a.st = 'idle'; a.t = 99; }
    play(g, 11, (q, t) => {
      g.userData.body.rotation.y = t * 3; const u = t < 3 ? ease(t / 3) : 1, o = t > 8.5 ? (t - 8.5) / 2.5 : 0; g.position.set(lerp(-HX - 9, at.x, u) + o * o * (HX + 26), lerp(15 * k, Y, u) + o * o * 16 + Math.sin(t * 3) * 0.2, lerp(-HZ, at.z, u)); g.rotation.z = Math.sin(t * 2) * 0.12;
      const b = g.userData.beam; b.visible = t > 3 && t < 8; b.scale.set(1, (Y / k), 1);
      if (b.visible && Math.random() < 0.6) bits.add(at.x + rand(-1.4, 1.4), rand(0, 2), at.z + rand(-1.4, 1.4), { c: 0xbdfcff, s: 0.16, life: 1, vy: 5, g: 0, glow: 1 });
      if (a && animals.includes(a) && t > 3.6 && t < 8) { a.t = 99; a.pos.y = Math.min(Y - 1, (t - 3.6) * Y / 4.2); a.g.rotation.y += 0.12; a.g.scale.setScalar(Math.max(0.2, 1 - (t - 3.6) * 0.16)); }
      if (t < 7.9 || took) return; took = true;
      if (a && animals.includes(a)) { a.remove(); animals.splice(animals.indexOf(a), 1); log('🛸 UFO が ヒツジを つれて いった…！ かわりに なぞの 金ぞくが のこされた 💰+10'); } else log('🛸 UFO が 国を ながめて いった。なぞの 金ぞくが のこされた 💰+10');
      gain({ gold: 10, faith: 2 }); everyoneSay(['🛸 な、なんだ あれ！', '👽 ヒツジ〜！', '🛸 ゆめ かな…'], 0.7, 'a');
    });
    everyoneLook();
  },
  miracle() {
    events.rainbow(); events.whale(); events.shootingStar(true); fireworks(14); festival(36);
    gain({ wood: 80, food: 80, gold: 80, faith: 80, happy: 100 }); if (canGrow()) growLand(1, 'rise');
    log('🌟 80億分の 1 の きせきが おきた！！ すべてが みちて いる'); kingSay('こ、これは… 80億分の 1 の きせきじゃ〜！！');
  },
};
const starGeo = bake([[new THREE.IcosahedronGeometry(0.4, 0), 0xffffff, [0, 0, 0]], [new THREE.ConeGeometry(0.3, 6, 6), 0xcfe8ff, [-3, 0, 0], [0, 0, Math.PI / 2]]]), starMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
const greyMat = new THREE.MeshLambertMaterial({ color: 0xaab6c4 });
// how lucky the kingdom is today: every prayer you answer (and every dream that came true) makes good, rare things likelier
const luck = () => state.luck + state.deed.done * 0.1 + state.wonders * 0.15;
const fate = createFate({
  state, rand, pick, log, gain, puff, spawnIntruder, startHang, quake, count, startDrought, startFire, room: () => room() - coming, addPeople, removePeople, kingSay, someoneSay, boatIn, luck,
  festival, canGrow, growLand, bigWave, addMonument: () => addMonument('ruins'), ourScore, rivalScore, rivalGrow: () => rivalGrow(false), chron,
  shore: () => new V3(rand(-6, 6), 0, shoreZ(0) - 0.8), wheatPos: () => wheat.position, animalCount: () => animals.length, ripe: () => { crop = 1; paintWheat(); }, goldRain: () => { const v = pick(awake()); if (v) for (let i = 0; i < 40; i++) bits.add(v.pos.x, 0.5, v.pos.z, { c: [0xffd43b, 0xffe98a, 0xffb82e], s: 0.3, life: rand(1, 2), vx: rand(-3, 3), vy: rand(5, 11), vz: rand(-3, 3), g: 12, floor: 0.15, glow: 1 }); },
  banner: (text) => { showBanner(text, 6); sfx.fanfare(); buzzAll(0.5, 200); }, dirty: () => { boardDirty = true; },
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
  if (state.rumble > 0) { state.rumble -= dt; if (state.quakeT <= 0) { const k = Math.max(0, state.rumble) * 0.0022; shakeG.position.set(rand(-k, k), rand(-k, k) * 0.6, rand(-k, k)); } }
  if (state.festival > 0) { state.festival -= dt; if (state.festival <= 0) { audio.setMood('calm'); gain({ happy: 8 }); } }
  if (state.sickT > 0) { state.sickT -= dt * state.pace; if (state.sickT <= 0) log('😌 かぜが おさまった'); }
  if (state.rainT > 0 && (state.rainT -= dt) < 12 && state.rainT > 1) for (let i = 0; i < 5; i++) { const x = rand(-1, 1) * HX, z = rand(-1, 1) * HZ; bits.add(x, 8 * air(), z, { c: [0x9fdcf4, 0xd4f4ff], s: 0.13 * air(), sy: 5, life: 0.62 * air(), vy: -13, g: 0, floor: inField(x, z) ? 0.1 : SEA_Y, grow: -1 }); }
  if (state.swell > 0) { state.swell -= dt; if (Math.random() < 0.6) quakeSea(1); }
  updateActs(dt); updateTrees(dt); updateLanterns(dt);
  crop = Math.min(1, crop + (state.drought > 0 ? 0 : dt * state.pace / 90)); if ((cropT -= dt) <= 0) { cropT = 2; paintWheat(); showStatue(); }
  if (state.drought > 0) { state.drought -= dt; if (state.drought <= 0) endDrought(false); }
  for (const b of [...buildings]) b.update(dt);
  for (const w of wonders) w.update(dt);
  for (const v of villagers) v.update(dt);
  for (const a of animals) a.update(dt);
  for (const it of [...intruders]) it.update(dt);
  if (king) king.update(dt);
  if (rivalKing) rivalKing.update(dt);
  if (cloud) cloud.update(dt);
  if (rivalG.userData.rise > 0) { rivalG.userData.rise = Math.max(0, rivalG.userData.rise - dt / 3); rivalG.position.y = -9 * rivalG.userData.rise * rivalG.userData.rise; if (Math.random() < 0.5) splash(rand(-1, 1) * RHX, rivalG.position.z + RHZ, 3); }
  if (fog.userData.away > 0 && fog.visible) { const f = fog.userData; f.away += dt / 5; f.m.material.opacity = clamp(1 - f.away, 0, 1); f.m.scale.setScalar(1 + f.away * 0.8); f.m.position.y = f.away * 3; if (f.away >= 1) fog.visible = false; }
  for (const l of [rivalStuff, rivalMore]) for (const r of l) if (r.userData.pop > 0) { r.userData.pop -= dt; const q = r.userData.k, k = 1 + Math.sin(clamp(r.userData.pop, 0, 1) * 14) * 0.12; r.scale.set(q / k, q * k, q / k); if (r.userData.pop <= 0) r.scale.setScalar(q); }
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
  if (state.len <= 0 && Math.floor(prog()) > Math.floor((state.elapsed - dt) / 1500)) newDay();
}

// ───────────────────────── day → night, thanks, board, HUD, end of day
function dayT() {
  if (!state.started) return 0.72; // the title: a golden afternoon
  const p = prog();
  return state.len > 0 ? clamp(p, 0, 1) : p % 1; // (のんびり: the days go round and round, see newDay)
}
let skyT = 0.72;
// 「のんびり」 has no end of the day: at midnight the lanterns go up and the next season begins
function newDay() {
  if (state.deed.done) releaseLanterns(state.deed.done); chron(`🌙 ${godName()[0]}（いのり ${state.deed.asked}・かなえた ${state.deed.done}）`);
  state.luck = tomorrow(); state.deed = { asked: prayers.size, done: 0 }; state.today = {}; state.day++; state.epilogue = state.storyIdx >= STORY.length;
  const se = season(); for (const t of trees) t.item.color.set(pick(t.item.k.name === 'pine' ? se.pine : se.leaves)); mapDirty = boardDirty = true;
  showBanner(`${se.icon} 第 ${state.day} 日　${se.name}`); sfx.fanfare(); saveGame();
}
const hemiTop = new THREE.Color(), hemiLow = new THREE.Color(0x9a8f7a);
function updateSky(dt) {
  const want = dayT(); skyT = demo ? want : skyT + clamp(want - skyT, -dt * 0.4, dt * 0.4);
  const t = skyT, n = sky.set(t), night = sky.night;
  U.uNight.value = clamp((t - 0.8) / 0.12, 0, 1); U.uTime.value += dt; const winter = season().icon === '❄️' ? 1 : 0; U.uSnow.value += clamp(winter - U.uSnow.value, -dt * 0.3, dt * 0.3);
  hemi.color.copy(hemiTop.copy(n[2]).lerp(n[4], 0.6)); hemi.groundColor.copy(hemiLow).lerp(n[4], 0.25); hemi.intensity = n[7] * (night > 0 ? 1 + night * 0.35 : 1); sun.color.copy(n[5]); sun.intensity = n[6];
  const a = t * Math.PI; sun.position.set((0.2 + Math.cos(a) * 0.95) * (1 - night) - 0.55 * night, (0.42 + Math.sin(a) * 0.8) * (1 - night) + 0.9 * night, 0.62 - night * 0.2).multiplyScalar(sunK);
  sea.tone.deep.value.copy(n[8]); sea.tone.shal.value.copy(n[9]); bits.light = 1 - night * 0.62 - clamp((t - 0.82) * 1.5, 0, 0.2);
  audio.setDay(t);
}
// all the little lights of the evening
function drawGlows(dt) {
  const k = U.uNight.value; glows.begin(); const a = air();
  if (campfire.visible) glows.add(0, 1, 1.5, 5 + Math.sin(state.time * 9) * 0.3, 0xff9a2e, 0.16 + k * 0.5);
  if (k > 0) {
    for (const b of buildings) if (b.done && !b.sink) glows.add(b.pos.x, 1.2, b.pos.z + b.def.r * 0.7, b.def.w * 1.35, 0xffa347, k * 0.34);
    for (const g of [...rivalStuff, ...rivalMore]) glows.add(g.position.x, 1.2 + rivalG.position.y, g.position.z + rivalG.position.z + 1.4, 4.4, 0xd9a0ff, k * 0.26);
    for (const l of lamps) glows.add(l.o.position.x, 1.8, l.o.position.z, 2.6, 0xffc46b, k * 0.6);
    if (season().icon !== '❄️') for (let i = 0; i < 16; i++) { const q = i * 2.4, r = (0.3 + (i % 5) * 0.14), t = state.time * 0.35 + i * 7; glows.add(Math.cos(q + Math.sin(t) * 0.2) * HX * r, 0.9 + Math.sin(t * 1.7) * 0.6, Math.sin(q + Math.cos(t * 0.8) * 0.2) * HZ * r, 0.55, 0xd8ff7a, k * Math.max(0, Math.sin(t * 2.3)) * 0.9); } // fireflies
  }
  if (statue.visible) glows.add(0, 1.95 * statue.scale.y, -2.7, 2.2 * statue.scale.y, 0xffe08a, 0.25 + k * 0.7);
  for (const w of wonders) if (w.done && k > 0) glows.add(w.pos.x, w.pos.y + { light: 8.9, wheel: 5.4, tree: 5.2, ship: 1.5 }[w.def.id], w.pos.z, { light: 5, wheel: 9.5, tree: 8, ship: 5 }[w.def.id], w.def.id === 'wheel' ? 0xffb0d8 : 0xffd98a, k * 0.32);
  for (const b of buildings) if (b.fire) glows.add(b.pos.x, 2, b.pos.z, 7 + Math.sin(state.time * 13) * 0.8, 0xff7a1f, 0.8);
  for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]; f[3] -= dt * 2.2; if (f[3] <= 0) flashes.splice(i, 1); else glows.add(f[0], f[1], f[2], 8 * a, f[4], f[3] * 0.4); }
  for (const l of lanterns) if (l.t > 0) glows.add(l.x, l.y, l.z, 2.1 * a, 0xffa040, l.a * 0.8);
  glows.end();
}
// The hand of thanks behind the plaza: it appears with faith and grows with it, and shrinks when you leave them alone.
const HAND = [30, 90, 200, 400]; let handLv = 0;
function showStatue(quiet) {
  let lv = 0; while (lv < 4 && state.faith >= HAND[lv]) lv++;
  if (lv === handLv && !quiet) return; const up = lv > handLv; handLv = lv; statue.visible = lv > 0; statue.scale.setScalar([0, 0.75, 1.05, 1.45, 1.85][lv]);
  const it = herd.kinds.get('hand').items[0]; if (it) it.color.set(lv >= 4 ? 0xf5c542 : lv >= 3 ? 0xf3efe6 : 0xd9d3c6);
  if (quiet || !up) return;
  sparkle(V.set(0, 0, -2.7), 30); sfx.magic(); log(['', '🖐️ 広場に 小さな 手の 石が おかれた。神さまの 手 らしい', '🖐️ 神さまの 手の 像が できた', '🖐️ 神さまの 手の 像が 大きく なった', '🖐️ 神さまの 手が 金色に なった！'][lv]); if (lv === 1 || lv === 4) chron(lv === 1 ? '🖐️ 神さまの 手の 像が できた' : '🖐️ 神さまの 手が 金色に なった');
}
// At the end of the day one paper lantern goes up for every prayer you answered.
const lanterns = [];
function releaseLanterns(n) {
  lanterns.length = 0; for (let i = 0; i < Math.min(n, 24); i++) lanterns.push({ x: rand(-3, 3), y: 1.6, z: 1.5 + rand(-3, 3), t: -i * 0.7 - 1.5, a: 1, s: i, item: null });
}
function updateLanterns(dt) {
  for (let i = lanterns.length - 1; i >= 0; i--) {
    const l = lanterns[i]; l.t += dt; if (l.t <= 0) continue;
    if (!l.item) { l.item = herd.add('lantern', new THREE.Object3D(), 0xffc46b); sfx.lantern(); }
    l.y += dt * (0.75 + (l.s % 4) * 0.12) * air(); l.x += Math.sin(l.t * 0.7 + l.s) * dt * 0.5; l.z -= dt * 0.12; l.a = clamp((46 - l.t) / 6, 0, 1); l.item.o.position.set(l.x, l.y, l.z); l.item.o.scale.setScalar(air() * 0.9 * Math.max(0.01, Math.min(1, l.t * 2) * l.a));
    if (l.t > 46) { herd.drop(l.item); lanterns.splice(i, 1); }
  }
}
// Who were you today? The day ends with a name for its god, and it is your prayers that decide it.
function godName() {
  const { asked, done } = state.deed, r = asked ? done / asked : 0;
  if (!asked) return ['見まもる 神さま', 'だれも こまらない、しずかな 一日でした。'];
  if (!done) return ['おひるね 神さま', `いのりが ${asked}つ。ぜんぶ 村人が じぶんで なんとか しました。`];
  const line = done >= asked ? `いのり ${asked}つ、ぜんぶ かなえた 一日でした。` : `いのり ${asked}つの うち、${done}つを かなえた 一日でした。`;
  if (r < 0.4) return ['きまぐれな 神さま', line];
  if (r < 0.75) return ['たよれる 神さま', line];
  return [done >= 8 ? 'でんせつの 神さま' : done >= 4 ? 'みんなの 神さま' : 'やさしい 神さま', line];
}
const tomorrow = () => +Math.min(1.8, 1 + state.deed.done * 0.1).toFixed(2); // today's thanks are tomorrow's luck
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
  const chap = `${era}｜` + (s.epilogue ? `第 ${s.day} 日・${season().name}` : s.chapterTitle || '…'), w = wonders.find((x) => !x.done), d = nextDream();
  const dreamTxt = w ? `${w.def.icon} ${w.def.name} 工事中 ${Math.round(w.progress * 100)}%` : d && s.pop >= 40 ? `つぎの ゆめ ${d.icon} ${d.name}　🪵 ${Math.min(s.wood, d.cost.wood)}/${d.cost.wood}　💰 ${Math.min(s.gold, d.cost.gold)}/${d.cost.gold}` : '';
  const lastEv = fate.last ? `🎲 ${fate.last.text}（${fate.last.odds}）` : '';
  const score = s.rival ? `🏰 わが国 ${ourScore()} ： ${rivalScore()} トナリア` : '';
  const pr = prayers.size ? `🙏 いのり：${[...prayers.values()][0].text}` : '';
  if (s.finished && s.showSummary) {
    c.textAlign = 'center';
    c.font = '700 60px ' + FONT; c.fillText(`🌙 ${godName()[0]}`, W / 2, 74, W - 80);
    c.font = '700 42px ' + FONT; c.fillText(res, W / 2, 156, W - 80);
    c.fillText(godName()[1], W / 2, 230, W - 80);
    c.fillText(dreamTxt || (s.storyIdx >= STORY.length ? '🤝 ふたつの 国は なかよし。また あした' : '📖 物語は あしたへ つづく…'), W / 2, 304, W - 80);
  } else {
    c.font = '700 42px ' + FONT; c.fillText(res, 40, 62, 830);
    c.textAlign = 'right'; c.font = '700 34px ' + FONT; c.fillText(fmtTime(), W - 40, 62); c.textAlign = 'left';
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.roundRect(28, 104, W - 56, 76, 20); c.fill();
    c.fillStyle = '#3a2a1a'; c.font = '700 42px ' + FONT; c.fillText(chap, 46, 143, score ? 560 : W - 92);
    if (score) { c.textAlign = 'right'; c.font = '700 32px ' + FONT; c.fillText(score, W - 46, 143, 440); c.textAlign = 'left'; }
    if (pr) { c.fillStyle = '#fff0a8'; c.strokeStyle = '#c98a00'; c.lineWidth = 4; c.beginPath(); c.roundRect(28, 196, W - 56, 72, 20); c.fill(); c.stroke(); c.fillStyle = '#3a2a1a'; c.font = '700 40px ' + FONT; c.fillText(pr, 46, 233, W - 92); }
    else { c.font = '700 40px ' + FONT; c.fillText(s.log[0] || '', 44, 233, W - 88); }
    c.fillStyle = '#8a7458'; c.font = '700 32px ' + FONT; c.fillText((fate.lastT > 0 && lastEv) || dreamTxt || (pr ? s.log.find((x) => !x.startsWith('🙏')) : s.log[1]) || '', 44, 316, W - 88);
  }
  boardTex.needsUpdate = true;
  $('hudRes').textContent = res; $('hudTime').textContent = fmtTime();
  $('hudChap').textContent = chap + (score ? `　${score}` : '');
  $('hudEra').textContent = `🏝️ ${landTxt()}` + (s.reclaim != null ? (s.bites.length ? '　⛏️ 岸を なおし中' : `　⛏️ かいたく ${Math.round(s.reclaim * 100)}%`) : '') + (luck() > 1.04 ? `　🍀 運 ×${luck().toFixed(1)}` : '');
  $('hudDream').textContent = dreamTxt; $('hudDream').style.display = dreamTxt ? '' : 'none';
  $('hudFate').textContent = lastEv ? `${fate.lastT > 0 ? '' : 'さっき：'}${lastEv}` : ''; $('hudFate').style.display = lastEv ? '' : 'none'; $('hudFate').classList.toggle('hot', fate.lastT > 0);
  $('hudLog').textContent = s.log.find((x) => !x.startsWith('🙏')) || ''; $('hudPray').textContent = pr; $('hudPray').style.display = pr ? '' : 'none';
}
function finishDay() {
  state.finished = true; state.showSummary = true; boardDirty = true;
  const [god, line] = godName(), n = state.deed.done; if (!n && state.deed.asked) gain({ faith: -Math.ceil(state.faith * 0.15), happy: -6 });
  saveGame(); sfx.fanfare(); log(`🌙 ${god}。${line}`); showBanner(`🌙 ${god}`, 7); chron(`🌙 ${god}（いのり ${state.deed.asked}・かなえた ${n}）`);
  // everybody comes to the plaza; a lantern goes up for each prayer you answered
  let i = 0; for (const v of awake()) { v.begin('dance'); v.site = null; const a = i * 0.7, r = 2.6 + (i % 3) * 0.8; v.target.set(Math.cos(a) * r, 0, 1.5 + Math.sin(a) * r); if (i % 4 === 0) v.flash((n ? ['🏮 神さまへ', '🙏 ありがとう', '😊 いい 一日だった', '🏮 とどくかな', '🌙 おやすみなさい'] : ['🥱 つかれたね', '😪 神さま、おひるね かな', '💤 また あした', '🌙 おやすみ', '🥱 ふわぁ'])[(i / 4) % 5], 5, n ? 'g' : 'w'); i++; }
  if (n) releaseLanterns(n); if (n >= state.deed.asked * 0.75) fireworks(Math.min(12, 3 + n)); showStatue();
  setTimeout(() => { state.showSummary = false; boardDirty = true; }, 30000);
  if (!renderer.xr.isPresenting) {
    $('endTitle').textContent = `🌙 ${god}`; const d = nextDream(), wd = wonders.find((x) => !x.done);
    $('endLead').textContent = `${line}${n ? ` 🏮 とうろうが ${Math.min(n, 24)}こ 空へ。あしたの 運 ×${(tomorrow() + state.wonders * 0.15).toFixed(1)}` : ''}`;
    $('endNext').textContent = wd ? `あしたの たのしみ：${wd.def.icon} ${wd.def.name}（いま ${Math.round(wd.progress * 100)}%）` : d && state.pop >= 40 ? `つぎの ゆめ：${d.icon} ${d.name}` : state.storyIdx < STORY.length ? `物語は「${state.chapterTitle || 'はじまった ばかり'}」まで。つづきは あした` : `あしたは ${SEASONS[state.day % 4].icon} ${SEASONS[state.day % 4].name}`;
    const evs = fate.list().filter((e) => state.today[e.id]), rare = evs.length ? evs[evs.length - 1] : null, evN = evs.reduce((a, e) => a + state.today[e.id], 0);
    $('endTable').innerHTML = [['🙏 かなえた いのり', `${n} / ${state.deed.asked}`], ['👥 住民', `${state.pop} 人（${ERAS[state.era][1]}）`], ['🏝️ 島の 広さ', landTxt()], ['🏠 建物', buildings.filter((b) => b.done).length + state.wonders],
      ['🎲 きょうの できごと', rare ? `${evN} 回（いちばん めずらしい：${rare.icon} ${rare.odds}）` : 'なし'], ['🪵 / 🍞 / 💰', `${state.wood} / ${state.food} / ${state.gold}`], ['✨ 信仰', state.faith], ['🏰 わが国 ： トナリア', state.rival ? `${ourScore()} ： ${rivalScore()}` : '—']]
      .map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
    setTimeout(() => { if (state.started && state.finished && !renderer.xr.isPresenting) $('end').style.display = 'flex'; }, n ? 9000 : 4000); // first the lanterns, then the card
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
function buzzAll(v = 0.5, ms = 200) { for (const p of hands) buzz(p, v, ms); }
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
const zr = new THREE.Raycaster(), zp = new THREE.Vector2(), za = new V3(), zb = new V3();
function groundAt(x, y, out) { zp.set(x / window.innerWidth * 2 - 1, -(y / window.innerHeight) * 2 + 1); camera.updateMatrixWorld(); zr.setFromCamera(zp, camera); const r = zr.ray; if (r.direction.y > -0.02) return null; return out.copy(r.origin).addScaledVector(r.direction, -r.origin.y / r.direction.y); }
// zoom toward the point (x, y) on the screen: what is under the pointer stays under it
function zoomBy(k, x, y) {
  const a = x != null && groundAt(x, y, za); orbit.z = clamp(orbit.z * k, 0.14, 2.2); placeCamera();
  const b = a && groundAt(x, y, zb); if (b) { orbit.tx = clamp(orbit.tx + a.x - b.x, -0.55, 0.55); orbit.tz = clamp(orbit.tz + a.z - b.z, -0.7, 0.5); }
}
function panBy(dx, dy) {
  const k = orbit.dist * 2 * Math.tan(FOV * Math.PI / 360) / window.innerHeight, c = Math.cos(orbit.az), sn = Math.sin(orbit.az), f = dy * k / Math.max(0.45, Math.sin(orbit.el));
  orbit.tx = clamp(orbit.tx - c * dx * k - sn * f, -0.55, 0.55); orbit.tz = clamp(orbit.tz + sn * dx * k - c * f, -0.7, 0.5);
}
function fitView() { orbit.z = window.innerWidth < window.innerHeight ? 1.27 : 1; orbit.fit = wantFit(); orbit.tx = orbit.tz = 0; orbit.az = 0; orbit.el = EL(); resetXRView(); }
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
    if (touches.size >= 2) { if (gest && touches.size === 2) { const g = gestNow(); zoomBy(gest.d / Math.max(10, g.d), g.x, g.y); panBy(g.x - gest.x, g.y - gest.y); gest = g; } return; }
  }
  setNdc(e); mouse.active = true;
  if (mouse.pan) panBy(e.clientX - mouse.px, e.clientY - mouse.py);
  else if (mouse.orbit) { orbit.az -= (e.clientX - mouse.px) * 0.006; orbit.el = clamp(orbit.el + (e.clientY - mouse.py) * 0.005, 0.12, 1.45); }
  mouse.px = e.clientX; mouse.py = e.clientY;
});
const up = (e) => { touches.delete(e.pointerId); if (touches.size < 2) gest = null; mouse.down = false; mouse.pan = false; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(1 + Math.sign(e.deltaY) * 0.1, e.clientX, e.clientY); }, { passive: false });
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
  $('bookLead').textContent = `王国は やく 10 秒ごとに サイコロを ふります（この 回は ${fate.rolls} 回 ふった）。できごと ごとに 当たる 確率が きまって いて、いつ 何が 起きるかは 毎日 ちがいます。いのりを かなえると 🍀 運（いま ×${luck().toFixed(1)}）が 上がって、いい ことが 起きやすく なります。`;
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
const dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0055, 1), new THREE.MeshBasicMaterial({ color: 0xfff1d0 }), 52); dots.count = 0; dots.frustumCulled = false; scene.add(dots); // finger joints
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
  let dn = 0;
  for (let i = 0; i < 2; i++) {
    const p = hands[i], hand = xr.hand[i], ctrl = xr.ctrl[i], cur = xr.cur[i];
    const tip = hand.joints['index-finger-tip'], th = hand.joints['thumb-tip'];
    if (hand.visible && tip && th && tip.visible !== false) {
      hand.updateMatrixWorld(true); for (const k in hand.joints) { const j = hand.joints[k]; if (j.visible !== false && dn < 52) dots.setMatrixAt(dn++, j.matrixWorld); }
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
  dots.count = dn; if (dn) dots.instanceMatrix.needsUpdate = true;
  // Pinch the air with both hands and pull them apart / together: the kingdom grows / shrinks, and follows your hands.
  const a = hands[0], b = hands[1];
  if (a.active && b.active && a.down && b.down && !a.held && !b.held && xr.placeIn <= 0) {
    const d = Math.max(0.02, a.wpos.distanceTo(b.wpos)); tmpA.copy(a.wpos).add(b.wpos).multiplyScalar(0.5); lapG.worldToLocal(tmpA);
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
  root.position.copy(tmpA).addScaledVector(tmpB, HZ0 * S0 + 0.23); root.position.y = tmpA.y - 0.4;
  root.rotation.y = Math.atan2(-tmpB.x, -tmpB.z);
}
// Tools that stand beside the kingdom in VR / MR. They keep their place and size in the room while the land
// grows or you zoom (they live in the scaled kingdom so the same pinch code finds them, and are scaled back).
const hudEnts = [];
class HudEnt extends Ent {
  constructor(at, color, text) { // at: where on the basin's rim (angle)
    super(); this.at = at;
    this.g = new THREE.Group();
    this.tag = makeSprite(1.0); this.tag.userData.fixed = true; this.tag.position.y = 3.3; setSprite(this.tag, text, 'l');
    this.g.add(toy([[new THREE.CylinderGeometry(0.1, 0.1, 3, 6), 0x8a5a2b, [0, 1.5, 0]], [new THREE.ConeGeometry(0.7, 1.5, 3), color, [0.75, 2.5, 0], [0, 0, -Math.PI / 2]], [new THREE.IcosahedronGeometry(0.16, 0), 0xffc928, [0, 3.05, 0]]]), this.tag); this.pos = this.g.position; kingdom.add(this.g); this.g.visible = false; hudEnts.push(this); this.sync();
  }
  sync() { const k = S0 / S, u = S0 / air(), r = basin(this.at, sea.tx, sea.tz) + 0.5; this.g.position.set((Math.cos(this.at) * r * u - kingdom.position.x) / S, -0.6 * k, ((sea.cz + Math.sin(this.at) * r) * u - kingdom.position.z) / S); this.g.rotation.y = 0.5; this.g.scale.setScalar(k); this.grabR = 1.3 * k; this.grabY = 2.2 * k; }
  canGrab() { return this.g.visible; }
}
class Flag extends HudEnt {
  constructor() { super(0.92, 0xe2574c, '🚩 国ごと うごかす'); }
  onGrab(p) { this.off = root.position.clone().sub(p.wpos); sfx.grab(); }
  onDrag(p) { root.position.copy(p.wpos).add(this.off); }
}
class Hourglass extends HudEnt { // pinch: time runs ×1 → ×2 → ×4
  constructor() { super(0.68, 0x4c9be2, '⏩ はやさ ×1'); }
  label() { this.tag.userData.text = ''; setSprite(this.tag, `⏩ はやさ ×${state.speed}`, 'l'); }
  onGrab() { nextSpeed(); sfx.ui(); return false; }
}
class Lens extends HudEnt { // pinch: back to the whole kingdom
  constructor() { super(0.44, 0x57b86a, '🔍 ぜんたいを 見る'); }
  onGrab() { resetXRView(); sfx.ui(); return false; }
}
function resetXRView() { view.zoom = 1; kingdom.position.set(0, 0, 0); xr.zoom = null; fitScale(); fitShadow(); for (const h of hudEnts) h.sync(); }
let hourglass = null;
let flag = null;
async function startXR(mode) {
  const session = await navigator.xr.requestSession(mode, { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] });
  renderer.xr.setReferenceSpaceType('local-floor');
  await renderer.xr.setSession(session);
  xr.mode = mode; xr.placeIn = 25; xr.hasPrev = false; xr.shake = 0;
  document.body.classList.add('xr');
  sky.g.visible = mode !== 'immersive-ar'; boardG.visible = true; camera.clearViewOffset();
  for (const h of hudEnts) h.g.visible = true;
  root.position.set(0, 0.8, -0.5);
  session.addEventListener('end', () => {
    document.body.classList.remove('xr', 'playing'); xr.mode = null; sky.g.visible = true; boardG.visible = false; for (const h of hudEnts) h.g.visible = false;
    saveGame(); state.started = false;
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); setSize(0.0165);
    for (const p of hands) { p.active = false; p.down = false; }
    for (const c of xr.cur) c.visible = false;
    $('start').style.display = 'flex'; audio.suspend(); refreshStart(); showTitle();
  });
}

// ───────────────────────── start / loop
function radio(name) { return document.querySelector(`input[name="${name}"]:checked`).value; }
function setSize(s0) { S0 = s0; boardG.scale.setScalar(S0 * 0.9); resetXRView(); placeThings(); }
function begin(inXR) {
  audio.resume();
  state.len = +radio('len') * 60; state.quakeMode = radio('quake');
  state.pace = state.len > 0 ? clamp(900 / state.len, 0.8, 2.4) : 1;
  setSize(inXR ? +radio('size') : 0.0165);
  const save = $('chkNew').checked ? null : loadSave();
  state.started = true; buildWorld(save); demo = false;
  Object.assign(state, { elapsed: 0, finished: false, showSummary: false, started: true, quakeT: 0, quakeCool: 12, time: 0, log: [] });
  state.epilogue = !!save && state.storyIdx >= STORY.length; state.deed = { asked: 0, done: 0 }; if (inXR) camera.clearViewOffset(); else fitCamera(); orbit.az = 0; orbit.el = EL(); orbit.tx = orbit.tz = 0; orbit.z = 1; orbit.fit = wantFit(); dreamAt = state.len > 0 && state.day < 3 ? 1e9 : 40; skyT = 0; hungerT = 28; flavorT = 26; tradeT = 30;
  state.today = {}; Object.assign(fate, { rollT: 8, holdT: 0, rolls: 0, last: null, lastT: 0 }); setSpeed(1);
  if (state.epilogue) { showBanner(`${season().icon} 第 ${state.day} 日　${season().name}`); log(`☀️ 第 ${state.day} 日、${season().name}の 朝。王国は きょうも へいわ`); }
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
// ── the title: your own kingdom if it is already a town, otherwise a little town as it can become
const SHOWCASE = { wood: 0, food: 0, gold: 0, happy: 90, faith: 90, day: 1, chapter: 9, storyIdx: 9, orderIdx: 13, pop: 46, land: 1, wonders: 0, rivalExtra: 1, buildings: [
  ['castle', -9.5, -4.6], ['cottage', -3.6, -8.6], ['cottage', -14.6, 2.6], ['cottage', -9.8, 4.6], ['chapel', -5.6, 9.2], ['cottage', -11.6, 9.4], ['tavern', 3.4, -6.4], ['cottage', 8.6, -9.4], ['tower', 13.6, -7.0], ['cottage', 8.0, -2.6], ['smithy', 13.2, -1.2],
  ['windmill', 10, 7], ['market', 1.0, 9.4], ['market', 5.6, 3.6], ['well', 5.2, 7.8], ['cottage', 15.6, 4.0], ['cottage', 0.6, -11.6], ['cottage', -5.2, 3.4]].map(([type, x, z]) => ({ type, x, z, p: 1 })) };
function showTitle() {
  const s = loadSave(); state.started = false; demo = true; buildWorld(s && s.buildings.length >= 9 ? s : SHOWCASE); state.time = 0; state.speed = 1; state.quakeT = state.festival = 0;
  for (const v of villagers) { v.say(''); v.begin(v.choose()); v.pos.copy(freeSpot(0.8)); } banner.visible = false; orbit.z = 1; orbit.tx = orbit.tz = 0; orbit.el = window.innerWidth < window.innerHeight ? 0.72 : 0.36; fitCamera(); orbit.fit = wantFit();
}
// behind the title people go about their day, but nothing counts and nobody talks
function idle(dt) {
  state.time += dt; crop = 1; for (const a of [...villagers, ...animals, king, rivalKing]) { if (!a) continue; a.update(dt); a.bubble.visible = false; }
  for (const p of parts) if (p.userData.life > 0) p.userData.life = 0.001;
  for (const b of buildings) b.update(dt); for (const w of wonders) w.update(dt); updateTrees(dt); updateActs(dt); cloud?.update(dt); state.wood = state.food = state.gold = 50; state.happy = 90;
}

$('btnScreen').addEventListener('click', () => begin(false));
for (const [id, mode, name] of [['btnVR', 'immersive-vr', 'VR'], ['btnAR', 'immersive-ar', 'MR']]) {
  $(id).addEventListener('click', async () => { try { begin(true); await startXR(mode); } catch (e) { console.warn(e); alert(`${name} を はじめられませんでした：${e.message}`); setSize(0.0165); } });
}
$('btnContinue').addEventListener('click', () => { $('end').style.display = 'none'; });
$('btnAgain').addEventListener('click', () => { $('end').style.display = 'none'; saveGame(); state.started = false; document.body.classList.remove('playing'); $('start').style.display = 'flex'; refreshStart(); showTitle(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveGame(); audio.suspend(); } else if (state.started) audio.resume(); });

let lastT = performance.now(), boardT = 0;
renderer.shadowMap.autoUpdate = false;
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min((now - lastT) / 1000, 0.1); lastT = now;
  const inXR = renderer.xr.isPresenting;
  if (!herd.kinds.size) return; // still loading
  if (inXR) screenK = 1;
  else {
    const f = wantFit(); if (Math.abs(f - orbit.fit) > 1e-4) orbit.fit += (f - orbit.fit) * Math.min(1, dt * 0.35);
    if (demo) orbit.az = Math.sin(now / 11000) * 0.3; placeCamera(); screenK = Math.pow(clamp(orbit.z, 0.14, 1), 0.72);
  }
  root.updateMatrixWorld(true); invK.copy(kingdom.matrixWorld).invert();
  if (inXR) { xrFrame(dt); mouse.active = false; }
  easeWorld(dt); if (mapT > 0) mapT -= dt; else if (mapDirty) repaint();
  pointerFrame(mouse); pointerFrame(hands[0]); pointerFrame(hands[1]);
  if (state.started && !document.hidden) { const n = Math.max(1, Math.round(state.speed)); for (let i = 0; i < n; i++) simulate(dt); }
  else if (demo) idle(dt);
  if (bannerT > 0) { bannerT -= dt; banner.material.opacity = clamp(bannerT, 0, 1); sizeSprite(banner); if (bannerT <= 0) banner.visible = false; }
  for (const s of spinners) s.rotation.z += dt * (state.quakeT > 0 ? 3 : 0.8);
  if (fountain.visible) for (let i = 0; i < 1; i++) bits.add(0, 1.7, 1.5, { c: [0xffffff, 0xbfe9ff], s: 0.17, life: 0.8, vx: rand(-1.3, 1.3), vz: rand(-1.3, 1.3), vy: 3.2, g: 9, floor: 0.45, grow: -1 });
  if (U.uSnow.value > 0.5 && Math.random() < 0.5) bits.add(rand(-1, 1) * HX, 9 * air(), rand(-1, 1) * HZ, { c: 0xffffff, s: 0.16 * air(), life: 6, vx: rand(-0.6, 0.6), vy: -1.7 * air(), g: 0, floor: 0.02 });
  if (season().icon === '🌸' && Math.random() < 0.1) { const t = trees.length && pick(trees); if (t) bits.add(t.pos.x, 2.4, t.pos.z, { c: 0xffc2d8, s: 0.15, life: 3.5, vx: rand(0.4, 1.4), vy: -0.4, vz: rand(-0.5, 0.5), g: 0.1, floor: 0.05 }); }
  updateParts(dt); updateSky(dt); bits.update(dt * (state.started ? state.speed : 1)); drawGlows(dt); herd.update();
  camera.getWorldPosition(sky.dome.position); sky.stars.position.copy(sky.dome.position); sky.floor.position.set(root.position.x, root.position.y - 0.75, root.position.z); sky.puffG.position.copy(root.position); sky.puffG.rotation.y = now / 90000;
  boardT -= dt; if (boardT <= 0 && !demo && (boardDirty || state.len > 0)) { boardT = 0.5; drawBoard(); }
  // in a headset the shadows are redrawn every other frame: half the cost, and nobody walks that fast
  if (!inXR || (frameN & 1)) renderer.shadowMap.needsUpdate = true;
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
  setupKinds(); flag = new Flag(); hourglass = new Hourglass(); new Lens();
  boardG.visible = false; showTitle();
  $('loadbar').style.display = 'none';
  $('btnScreen').disabled = false; refreshStart();
  if (navigator.xr) {
    navigator.xr.isSessionSupported('immersive-vr').then((ok) => { $('btnVR').disabled = !ok; }).catch(() => {});
    navigator.xr.isSessionSupported('immersive-ar').then((ok) => { $('btnAR').disabled = !ok; }).catch(() => {});
  }
  window.TK = { cam: camera, state, story, STORY, quake, spawnIntruder, startFire, startDrought, startHang, festival, finishDay, buildings, villagers, intruders, prayers, gain, ents, hands, mouse, orbit, kingdom, wheat,
    fate, sites, view, growLand, bigWave, addPeople, removePeople, setSpeed, simulate, events, wonders, trees, bits, herd, sky, boatIn, WONDERS, renderer, luck, get S() { return S; }, get coast() { return ours; },
    get cloud() { return cloud; }, get king() { return king; }, get site() { return sites[0] || null; } };
})();
