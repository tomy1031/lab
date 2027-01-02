// js/main.js — start-up: renderer, scene, menu, entering VR or playing on PC.
//   ?demo        CPU vs CPU, seen from behind your side (also the attract mode)
//   ?seed=N      reproducible CPU decisions      ?set=key:value,…  override settings (tests)
import * as THREE from 'three';
import { Settings } from './settings.js';
import { Input } from './input.js';
import { Game } from './game.js';
import { buildMenu } from './menu.js';

const params = new URLSearchParams(location.search);
const demo = params.has('demo');
const timeScale = Math.max(0.1, Math.min(8, Number(params.get('fast')) || 1));   // tests run the game faster
const RC = (window.RC = { ready: false, errors: [] });
addEventListener('error', (e) => RC.errors.push(String(e.message)));
addEventListener('unhandledrejection', (e) => RC.errors.push(String(e.reason)));

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.prepend(renderer.domElement);
// ?lite: no shadows and a small XR framebuffer (tests in software rendering)
const lite = params.has('lite');
if (lite) { renderer.shadowMap.enabled = false; renderer.xr.setFramebufferScaleFactor(0.2); renderer.setPixelRatio(0.5); }

const scene = new THREE.Scene();
const rig = new THREE.Group();
scene.add(rig);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 900);
// upright phones: open the view so that the court still fits across
const fitView = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = Math.max(62, Math.min(86, 2 * Math.atan(0.5 / camera.aspect) * 180 / Math.PI));
  camera.updateProjectionMatrix();
};
fitView();
camera.position.set(0, 1.65, 0);
rig.add(camera);
rig.position.set(0, 0, 12.6);

const settings = new Settings();
const input = new Input(renderer, rig);
const game = new Game({ renderer, scene, camera, rig, settings, input, demo, seed: Number(params.get('seed')) || undefined });
game.player.isXR = () => renderer.xr.isPresenting;
game.autoSwing = params.has('autoswing');
if (lite) { game.world.crowd.visible = false; scene.traverse((o) => { o.castShadow = false; }); }
RC.game = game; RC.settings = settings; RC.THREE = THREE; RC.renderer = renderer;

addEventListener('resize', () => {
  fitView();
  renderer.setSize(innerWidth, innerHeight);
});

// ── menu ──
const menuEl = document.getElementById('menu');
const hud = document.getElementById('pc-hud');
const menuBtn = document.getElementById('pc-menu-btn');
const bigTip = document.getElementById('big-tip');
document.body.classList.toggle('touch', input.touch);
const noVrHere = () => {
  document.body.classList.add('no-vr');
  if (input.touch) document.getElementById('play-pc').textContent = 'スマホで遊ぶ';
};
buildMenu(menuEl, settings);
let playing = false;
const menuOpen = () => !menuEl.classList.contains('hidden');
function showMenu(on) {
  if (on) bigTip.classList.add('hidden'), bigTip.textContent = '';
  menuEl.classList.toggle('hidden', !on);
  hud.classList.toggle('hidden', on || renderer.xr.isPresenting);
  menuBtn.classList.toggle('hidden', on || renderer.xr.isPresenting);
  game.paused = on && playing;
}
game.onPcMenu = (on) => showMenu(on);
game.onHud = (lines) => {
  if (renderer.xr.isPresenting) return;
  const key = lines.join('|');
  document.body.classList.toggle('stick', input.stickArea && !menuOpen());
  // the first serves and rallies on a phone or PC: what to do now, large, in the middle
  const say = game.newcomer && !menuOpen() ? lines[lines.length - 1] : '';
  if (bigTip.textContent !== say) { bigTip.textContent = say; bigTip.classList.toggle('hidden', !say); }
  if (hud.dataset.key === key) return;
  hud.dataset.key = key;
  hud.innerHTML = lines.map((l, i) => (i === 0 ? `<b>${esc(l)}</b>` : i === lines.length - 1 ? `<span class="tip">${esc(l)}</span>` : esc(l))).join('<br>');
};
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
menuBtn.onclick = () => showMenu(true);

let menuSnapshot = '';
const sessionKeys = ['mode', 'level', 'sets', 'games', 'surface', 'noAd', 'firstServe', 'hand'];
const snap = () => JSON.stringify(sessionKeys.map((k) => settings.get(k)));

document.getElementById('play-pc').onclick = () => {
  game.sound.start();
  if (!playing || snap() !== menuSnapshot || game.sim.phase === 'over') { game.start(); playing = true; }
  menuSnapshot = snap();
  showMenu(false);
};
menuSnapshot = snap();

// ── VR ──
const vrBtn = document.getElementById('enter-vr');
const note = document.getElementById('xr-note');
let xrSession = null;
const noVr = `Meta Quest のブラウザで開くと、VR でラケットを振って遊べます。${input.touch ? 'スマホ' : 'ここ'}でもこのまま遊べます。`;
if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
    vrBtn.disabled = !ok;
    if (!ok) noVrHere();
    note.textContent = ok ? '' : noVr;
  }).catch(() => { note.textContent = 'VR の確認に失敗しました。PC で遊べます。'; });
} else {
  noVrHere();
  note.textContent = noVr;
}
vrBtn.onclick = async () => {
  if (xrSession) { xrSession.end(); return; }
  try {
    game.sound.start();
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    xrSession = s;
    s.addEventListener('end', () => { xrSession = null; vrBtn.textContent = 'VR をはじめる'; showMenu(true); playing = false; });
    await renderer.xr.setSession(s);
    // 90 Hz where the headset can (smoother racket tracking)
    try { if (s.supportedFrameRates && s.updateTargetFrameRate) { const rates = [...s.supportedFrameRates]; if (rates.includes(90)) await s.updateTargetFrameRate(90); } } catch { /* keep the default */ }
    vrBtn.textContent = 'VR をおわる';
    camera.position.set(0, 0, 0);
    game.needRecenter = 3;
    showMenu(false);
    game.start();
    playing = true;
    menuSnapshot = snap();
  } catch (e) {
    note.textContent = 'VR を開始できませんでした：' + (e && e.message ? e.message : e);
  }
};

// ── loop ──
const timer = new THREE.Timer();
timer.connect(document);
renderer.setAnimationLoop((t) => {
  timer.update(t);
  const dt = Math.min(0.25, timer.getDelta()) * timeScale;
  if (game.needRecenter && renderer.xr.isPresenting) {
    // after a few XR frames the head pose is real: face the net and stand where the session wants you
    if (--game.needRecenter === 0) { const b = { ...game.sim.body }; game.player.recenter(); game.player.place(b.x, b.z); }
  }
  try {
    // large steps (tests at ?fast=N) are split so that nothing moves more than 1/30 s at once
    const n = Math.max(1, Math.ceil(dt / (1 / 30)));
    for (let i = 0; i < n; i++) game.frame(dt / n);
  } catch (e) { RC.errors.push(String(e && e.stack || e)); console.error(e); }
  renderer.render(scene, camera);
  RC.frames = (RC.frames || 0) + 1;
});

if (demo) {
  menuEl.classList.add('hidden');
  hud.classList.remove('hidden');
  game.start();
  playing = true;
  // a click unlocks the sound
  addEventListener('pointerdown', () => game.sound.start(), { once: true });
}
// offline: the published build (tools/bundle.mjs stamps RALLY_COURT_BUILD) caches itself with sw.js
if (window.RALLY_COURT_BUILD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* online only */ });
}
RC.ready = true;
