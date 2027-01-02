// main.js — DREAM DRIFT: boots the renderer, runs the title attract mode, the menus (controller, keyboard,
// touch or hand cursor), races and the Grand Prix. Test hooks live on window.DD.
import * as THREE from 'three';
import { Renderer } from './engine/renderer.js';
import { Input } from './engine/input.js';
import { HandTracker } from './engine/hands.js';
import { GameAudio } from './engine/audio.js';
import { clamp, damp, disposeTree, makeRng, mod } from './engine/util.js';
import { preload, release, dropPending } from './engine/assets.js';
import { FX_ASSETS } from './fx/fx.js';
import { ITEM_ASSETS, ITEMS, ITEM_IDS, itemIconURL } from './race/items.js';
import { WORLD_ASSETS } from './track/world.js';
import { buildWorld } from './track/world.js';
import { Race, POINTS } from './race/race.js';
import { RaceCamera } from './race/camera.js';
import { SPEED_CLASSES } from './race/kart.js';
import { setPaintQuality } from './race/racers/paint.js';
import { CHARACTERS, charById, racerAssets, renderPortraits, renderKartShots, animateDriver } from './race/characters.js';
import { CharPreview } from './ui/charpreview.js';
import { COURSES, CUPS, cupOf, TITLE_MUSIC } from './courses/index.js';
import { Track } from './track/track.js';
import { Hud, fmtTime, drawTrack } from './ui/hud.js';
import { Fx2D } from './ui/fx2d.js';
import { Nav } from './ui/nav.js';
import { Tuner } from './ui/tuner.js';
import { TUNE, setTune, tuneText, applyTuneText, resetTune } from './race/tune.js';
import { XRManager } from './vr/xr.js';
import { VRInput } from './vr/vrinput.js';
import { VRCockpit } from './vr/cockpit.js';

const DD = window.DD;
// offline: only a published build (tools/bundle.mjs stamps DREAMDRIFT_BUILD) registers the service worker
if (window.DREAMDRIFT_BUILD && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => DD.errors.push('service worker: ' + e.message));
const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------------------------------------
// settings
const SETTINGS_KEY = 'dreamdrift.settings.v1';
const settings = { music: 0.6, sfx: 0.85, quality: 'high', sens: 1, mode: 'gp', cup: 'dream', cls: 'normal', cpu: 7, laps: 3, char: 'luna', vrView: 'first', vrVignette: 'on' };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) { /* private mode */ }
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } };
if (params.get('quality')) settings.quality = params.get('quality');
if (params.get('cpu')) settings.cpu = Math.max(0, Math.min(7, Number(params.get('cpu'))));
if (params.get('laps')) settings.laps = Number(params.get('laps'));
if (params.get('cls')) settings.cls = params.get('cls');
if (params.get('char')) settings.char = params.get('char');

// ---------------------------------------------------------------------------------------------
// records: best race and lap times per course, best place per cup (with the class it was won in)
const RECORDS_KEY = 'dreamdrift.records.v1';
const records = { race: {}, lap: {}, cup: {} };
try { const r = JSON.parse(localStorage.getItem(RECORDS_KEY) || '{}'); for (const k in records) Object.assign(records[k], r[k]); } catch (e) { /* private mode */ }
const saveRecords = () => { try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) { /* ignore */ } };
// a better (smaller) value for this key? then keep it and say so
function record(kind, key, v) { if (!(v > 0) || v >= (records[kind][key] ?? Infinity)) return false; records[kind][key] = +v.toFixed(3); saveRecords(); return true; }
const CLASS_NAMES = { easy: 'やさしい', normal: 'ふつう', hard: 'むずかしい' }, METALS = ['gold', 'silver', 'bronze'];

// ---------------------------------------------------------------------------------------------
// core objects
const renderer = new Renderer($('gl'), settings.quality);
renderer.onQuality = () => setPaintQuality(renderer.qname); renderer.onQuality(); // clear coat costs too much on low and in VR
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.3, 2400);
const raceCam = new RaceCamera(camera);
const input = new Input();
const hands = new HandTracker();
hands.interp.opts.sensitivity = settings.sens;
input.hands = hands;
const audio = new GameAudio();
audio.setVolumes(settings.music, settings.sfx);
if (params.has('nosound')) audio.setMuted(true);
// a sound by its wished name, and what to play until the sound engine knows that name
const sfx = (want, now, arg = 0) => audio.play(audio.has?.(want) ? want : now, arg);
const nav = new Nav({ audio });
const xr = new XRManager(renderer);
const vrInput = new VRInput(renderer);
let cockpit = null;
let tuner = null; // the handling tuning panel (test drive / pause menu / ?tune)
let portraits = new Map(), kartShots = new Map(), charPreview = null;
const portraitImgs = new Map();
let hud = null;
const fx2d = new Fx2D($('fx2d'));
const inVR = () => xr.presenting;
const vrWorldPos = new THREE.Vector3();

const state = {
  screen: 'loading', control: 'pad', inRace: false, paused: false, freeCam: null, testDrive: false,
  world: null, race: null, me: null, courseIdx: 0,
  gp: null, attractIdx: Number(params.get('attract') || 0), resultsTimer: 0, loadToken: 0, goingTitle: false,
  fps: 60, fpsAcc: 0, fpsN: 0, fpsT: 0, lowT: 0,
  history: [],
  ceremony: null, covered: false, shift: 0,
};
let raceSeed = Number(params.get('seed') || Date.now() % 100000);

// ---------------------------------------------------------------------------------------------
// screens
const BACK = { 's-control': 's-title', 's-hands': 's-control', 's-setup': 's-control', 's-char': 's-setup', 's-course': 's-char', 's-settings': 's-title', 's-help': 's-title' };
// these stand in front of the dusk sky; the others over the race itself
const ON_SKY = new Set(['s-control', 's-hands', 's-setup', 's-char', 's-course', 's-settings', 's-help']);
function showScreen(id) {
  const from = state.screen;
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('show', s.id === id);
  document.body.classList.toggle('paused', id === 's-pause');
  if (id === 's-char') charPreview?.start(); else charPreview?.stop();
  state.screen = id || 'race';
  // behind the menus: the sky (then the race behind it need not be drawn), a racer's colour, a course's picture
  const sky = ON_SKY.has(id);
  $('backdrop').classList.toggle('show', sky || (id === 's-loading' && ON_SKY.has(from) && !wipe.on));
  clearTimeout(showScreen.h); state.covered = false;
  if (sky) showScreen.h = setTimeout(() => { state.covered = true; }, 400);
  $('bd-tint').style.opacity = id === 's-char' ? 1 : 0; $('bd-pic').style.opacity = id === 's-course' ? 1 : 0;
  if (id === 's-loading') { loadingTip(); wipe.in(); } else wipe.out();
  nav.setRoot(id ? $(id) : null);
  if (id === 's-pause' || id === 's-results' || id === 's-gp') return;
  if (!id) $('cursor').classList.remove('on');
}

// the plate that sweeps over the screen while a course is built: ink with a cloud border, a gold and a cream line
// running ahead of it. (A compositor animation: it keeps moving while the main thread is busy building.)
const wipe = {
  on: false, el: $('wipe'),
  draw() {
    const H = innerHeight, m = H * 0.26, W = innerWidth + 2 * m, r = H / 9;
    if (this.W === W && this.H === H) return; this.W = W; this.H = H;
    const edge = (inset) => {
      let d = `M${m + inset} ${-r}`; const n = 7, st = (H + 2 * r) / n, k = (i) => 1 + 0.16 * Math.sin(i * 2.1);
      for (let i = 0; i < n; i++) d += `a${st * 0.56 * k(i)} ${st * 0.56 * k(i)} 0 0 0 0 ${st}`;
      d += `H${W - m - inset}`; for (let i = 0; i < n; i++) d += `a${st * 0.56 * k(i + 3)} ${st * 0.56 * k(i + 3)} 0 0 0 0 ${-st}`;
      return d + 'z';
    };
    let stars = ''; const g = makeRng(5);
    for (let i = 0; i < 46; i++) stars += `<circle cx="${(m + g.next() * innerWidth).toFixed(0)}" cy="${(g.next() * H).toFixed(0)}" r="${(1 + g.next() * 2.4).toFixed(1)}" fill="#fff6e2" opacity="${(0.12 + g.next() * 0.3).toFixed(2)}"/>`;
    this.el.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0f45"/><stop offset=".62" stop-color="#3a2488"/><stop offset="1" stop-color="#6b3fa6"/></linearGradient></defs><path d="${edge(0)}" fill="#ffc62e"/><path d="${edge(H * 0.03)}" fill="#fff6e2"/><path d="${edge(H * 0.05)}" fill="url(#wg)"/>${stars}</svg>`;
  },
  move(from, to, ms, done) {
    this.anim?.cancel(); this.el.style.visibility = 'visible'; this.el.style.transform = `translateX(${to}%)`;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.anim = this.el.animate(calm ? [{ opacity: from ? 0 : 1, transform: 'none' }, { opacity: to ? 0 : 1, transform: 'none' }] : [{ transform: `translateX(${from}%)` }, { transform: `translateX(${to}%)` }], { duration: ms, easing: to ? 'cubic-bezier(.6,0,.8,.5)' : 'cubic-bezier(.2,.6,.3,1)' });
    this.anim.onfinish = done || null;
  },
  in(ms = 420) { if (this.on) return; this.on = true; this.draw(); this.move(104, 0, ms, () => $('backdrop').classList.toggle('show', ON_SKY.has(state.screen))); },
  out() { if (!this.on) return; this.on = false; this.move(0, -104, 460, () => { this.el.style.visibility = 'hidden'; }); },
};
// something to read while waiting: an item, or a trick of the trade
const wbr = (s) => s.replace(/[・·]/g, '$&<wbr>'); // (names may break after the dot, not inside a word)
const TIPS = [
  ['ドリフト', 'まがりながら ボタンを おしつづけて、はなすと ブースト。3だんかい まで たまる'],
  ['ロケットスタート', '「2」が 出てから アクセルを ふみつづけると、スタートで 一気に とびだせる'],
  ['スリップストリーム', '前の カートの まうしろに つくと、風に のって はやくなる'],
  ['ジャンプ台', 'とびだす しゅんかんに ドリフトボタンで トリック。着地で ブースト'],
  ['ほしの かけら', '10こ まで あつめるほど はやくなる。やられると 3こ こぼれる'],
  ['うしろに まもる', 'アイテムボタンを おしたままに すると、うしろに かまえて ガード できる'],
];
function loadingTip() {
  const n = loadingTip.n = (loadingTip.n ?? Math.floor(Math.random() * 40)) + 1;
  const id = n % 2 && ITEM_IDS[(n * 5) % ITEM_IDS.length];
  const [t, d] = id ? [ITEMS[id].name, ITEMS[id].hint] : TIPS[(n >> 1) % TIPS.length];
  $('load-tip').innerHTML = `${id ? `<img alt="" src="${itemIconURL(id)}">` : ''}<div><b>${t}</b>${d}</div>`;
  loadTrouble(null); $('load-text').textContent = 'よみこみ中'; loadProgress.said = 0; loadProgress(0);
}
function toast(text, ms = 2600) {
  const t = $('toast'); t.textContent = text; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms);
}

input.onMenu = (a) => {
  audio.unlock();
  if (state.screen === 'race') {
    if (a === 'pause' && state.inRace) pause(true);
    return;
  }
  if (state.screen === 's-loading' && !loadRetry) return;
  if (a === 'ok') { nav.press(); return; }
  if (a === 'back' || a === 'pause') {
    if (state.screen === 's-pause') { pause(false); return; }
    const b = BACK[state.screen];
    if (b) { audio.play('back'); go(b); }
    return;
  }
  nav.move(a);
};
input.onPad = (name) => updatePadStatus(name);
function updatePadStatus(name) {
  const el = $('pad-status');
  el.textContent = name ? `つながって います（${name.replace(/\(.*?\)/g, '').trim().slice(0, 24)}）` : 'コントローラは ボタンを おすと つながる';
  el.classList.toggle('ok', !!name);
}

function go(id) {
  if (id === 's-title') { if (state.race && !state.me) showScreen('s-title'); else goTitle(); return; } // (the title's own race is still running behind the menus)
  if (id === 's-help') buildHelp();
  if (id === 's-course') buildCourseGrid();
  showScreen(id);
  if (id === 's-setup') refreshSetup();
  if (id === 's-char') refreshChar(true);
}

// click handling for every [data-act] / [data-val] button
document.addEventListener('click', (e) => {
  audio.unlock();
  const el = e.target.closest('[data-act], [data-val], [data-char], [data-course]');
  if (!el) return;
  if (el.dataset.val !== undefined) {
    const grp = el.closest('[data-group]').dataset.group;
    for (const b of el.parentElement.querySelectorAll('[data-val]')) b.classList.toggle('on', b === el);
    if (grp === 'laps') settings.laps = Number(el.dataset.val);
    else if (grp === 'quality') { settings.quality = el.dataset.val; setGameQuality(settings.quality); }
    else settings[grp] = el.dataset.val;
    if (grp === 'mode') refreshSetup();
    saveSettings();
    audio.play('select');
    return;
  }
  if (el.dataset.char) { settings.char = el.dataset.char; saveSettings(); refreshChar(); audio.play('select'); return; }
  if (el.dataset.course !== undefined) { audio.play('confirm'); startRace(Number(el.dataset.course)); return; }
  act(el.dataset.act);
});

function act(a) {
  switch (a) {
    case 'start': audio.play('confirm'); go('s-control'); break;
    case 'settings': audio.play('confirm'); go('s-settings'); break;
    case 'help': audio.play('confirm'); go('s-help'); break;
    case 'back': audio.play('back'); go(BACK[state.screen] || 's-title'); break;
    case 'ctl-pad':
      audio.play('confirm');
      state.control = 'pad'; input.handMode = false;
      go('s-setup');
      break;
    case 'ctl-hands':
      audio.play('confirm');
      state.control = 'hands';
      go('s-hands');
      startHands();
      break;
    case 'hands-ok': audio.play('confirm'); input.handMode = hands.ready; go('s-setup'); break;
    case 'ctl-vr':
      if (!xr.supported) { audio.play('back'); toast('この ブラウザでは VR が 使えません。Meta Quest の ブラウザで 開いてね'); break; }
      audio.play('confirm');
      state.control = 'vr'; input.handMode = false;
      go('s-setup');
      break;
    case 'vr-view':
      settings.vrView = settings.vrView === 'first' ? 'third' : 'first'; saveSettings();
      if (inVR() && state.race && state.me) { cockpit.setKart(state.me, settings.vrView); cockpit.needCenter = 2; if (state.paused) vrPauseMenu(); }
      break;
    case 'cpu-': settings.cpu = Math.max(0, settings.cpu - 1); saveSettings(); refreshSetup(); audio.play('select'); break;
    case 'cpu+': settings.cpu = Math.min(7, settings.cpu + 1); saveSettings(); refreshSetup(); audio.play('select'); break;
    case 'setup-ok': audio.play('confirm'); go('s-char'); break;
    case 'char-ok':
      audio.play('confirm');
      if (settings.mode === 'gp') startGP(); else go('s-course');
      break;
    case 'resume': pause(false); break;
    case 'restart': audio.play('confirm'); pause(false, true); startRace(state.courseIdx, true); break;
    case 'quit': audio.play('back'); pause(false, true); if (inVR()) xr.exit(); goTitle(); break;
    case 'next': audio.play('confirm'); nextGPRace(); break;
    case 'reload': { const again = loadRetry; if (!again) break; audio.play('confirm'); dropPending(); loadTrouble(null); if (inVR()) cockpit.message('よみこみ中…', { size: 130, dur: 600 }); again(); break; }
    case 'again': audio.play('confirm'); startRace(state.courseIdx); break;
    case 'courses': audio.play('confirm'); go('s-course'); break;
    case 'gp-final': audio.play('confirm'); showGPFinal(); break;
    case 'tune-drive': // test drive with the tuning panel: no CPUs, endless laps, straight onto the road
      audio.play('confirm');
      if (state.control === 'vr') state.control = 'pad';
      state.testDrive = true; state.gp = null;
      startRace(state.courseIdx || 0);
      break;
    case 'tune': pause(false, true); tuner?.open(state.courseIdx); break;
    default: break;
  }
}

// ---------------------------------------------------------------------------------------------
// hand tracking setup screen
function startHands() {
  const st = $('hand-status');
  $('hands-ok').disabled = true;
  hands.start((s, err) => {
    st.textContent = s === 'camera' ? 'カメラを 起動しています…（許可を 求められたら「許可」）'
      : s === 'model' ? '手の 認識モデルを 読みこみ中…'
        : s === 'ready' ? '準備 OK！ 手を カメラに 映してね'
          : s === 'error' ? `カメラが 使えません：${err}` : '';
    $('hands-ok').disabled = s !== 'ready';
    if (s === 'ready' && state.screen === 's-hands') nav.setFocus($('hands-ok'), false);
    if (s === 'error') toast('カメラが 使えないので、コントローラ・キーボードで あそべます');
  });
}
function updateHandSetup() {
  if (state.screen !== 's-hands' || !hands.ready) return;
  hands.drawPreview($('setup-cam'), hands.ctl.steer);
  const s = hands.ctl.steer;
  const m = $('setup-meter');
  m.style.left = s >= 0 ? '50%' : `${50 + s * 50}%`;
  m.style.width = `${Math.abs(s) * 50}%`;
  const poses = hands.ctl.poses || [];
  $('g-wheel').classList.toggle('live', hands.hands.length > 0 && Math.abs(s) > 0.15);
  $('g-go').classList.toggle('live', hands.hands.length > 0);
  $('g-peace').classList.toggle('live', poses.includes('peace'));
  $('g-pinch').classList.toggle('live', hands.cursor.pinch);
  const n = hands.hands.length;
  $('hand-status').textContent = n === 0 ? '手が 見えません。カメラの 前に 両手を 出してね'
    : n === 1 ? '片手 モード：手を かたむけて ハンドル' : `両手で ハンドル！ ${s > 0.15 ? '→ 右' : s < -0.15 ? '← 左' : 'まっすぐ'}`;
}

// ---------------------------------------------------------------------------------------------
// setup / character / course screens
function refreshSetup() {
  if (!CUPS.some((c) => c.id === settings.cup)) settings.cup = CUPS[0].id;
  for (const grp of ['mode', 'cup', 'cls', 'laps']) {
    for (const b of document.querySelectorAll(`[data-group="${grp}"] [data-val]`)) b.classList.toggle('on', String(settings[grp]) === b.dataset.val);
  }
  $('opt-cup').hidden = settings.mode !== 'gp';
  $('cpu-num').textContent = settings.cpu;
  const helmet = (c, o) => `<svg viewBox="0 0 32 28" style="opacity:${o}"><path d="M3 20C3 9 9 3 17 3s12 6 12 13v4a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="${c}" stroke="#160c38" stroke-width="2.500"/><path d="M14 12h15v7H17a3 3 0 0 1-3-3z" fill="#160c38"/><path d="M17 14h7" stroke="#fff6e2" stroke-width="2" stroke-linecap="round"/></svg>`;
  $('cpu-dots').innerHTML = helmet('#ffc62e', 1) + Array.from({ length: 7 }, (_, i) => helmet('#9c86ff', i < settings.cpu ? 1 : 0.22)).join('');
  // the trophies already won: the best one for each class
  for (const el of document.querySelectorAll('[data-won]')) {
    el.innerHTML = Object.keys(CLASS_NAMES).map((c) => { const pl = records.cup[`${el.dataset.won}.${c}`]; return pl <= 3 ? `<svg width="1.5em" height="1.5em" viewBox="0 0 24 24"><title>${CLASS_NAMES[c]} ${pl}位</title><path d="M6 3h12v5a6 6 0 0 1-12 0z" fill="${['#ffc62e', '#e3e9f7', '#e98a4c'][pl - 1]}" stroke="#160c38" stroke-width="1.500"/><path d="M12 14v4M8 20.500h8" stroke="${['#ffc62e', '#e3e9f7', '#e98a4c'][pl - 1]}" stroke-width="3" stroke-linecap="round"/></svg>${CLASS_NAMES[c]}` : ''; }).join('');
  }
  for (const img of document.querySelectorAll('.cups img')) { const cup = img.parentElement.dataset.val, best = Math.min(9, ...Object.keys(CLASS_NAMES).map((c) => records.cup[`${cup}.${c}`] || 9)); img.src = `assets/ui/cup-${cup}-${METALS[best <= 3 ? best - 1 : 0]}.webp`; }
}
// what each way of steering uses, under the three cards
const K = (t) => `<i class="key" style="font-style:normal">${t}</i>`;
const CTL_HELP = {
  'ctl-pad': [['ハンドル', `スティック ・ ${K('←')} ${K('→')}`], ['アクセル', `${K('A')} ・ ${K('↑')}`], ['ブレーキ', `${K('B')} ・ ${K('↓')}`], ['ドリフト', `${K('RB')} ・ ${K('スペース')}`], ['アイテム', `${K('X')} ・ ${K('E')}`], ['ポーズ', `スタート ・ ${K('Esc')}`]],
  'ctl-hands': [['ハンドル', '両手を かたむける'], ['アクセル', '手が 映れば じどう'], ['ブレーキ', '手を おろす'], ['ドリフト', '大きく まがりつづける'], ['アイテム', 'ピースサイン']],
  'ctl-vr': [['ハンドル', '両手で にぎって まわす'], ['アクセル', '右トリガー'], ['ブレーキ', '左トリガー'], ['ドリフト', `${K('A')} ${K('X')}`], ['アイテム', `${K('B')} ${K('Y')}`], ['ポーズ', '左スティックを おす']],
};
function controlHelp(id) { if (CTL_HELP[id]) $('ctl-help').innerHTML = CTL_HELP[id].map(([b, t]) => `<span><b>${b}</b>${t}</span>`).join(''); }
function buildHelp() {
  if (buildHelp.done) return; buildHelp.done = true;
  // four little pictures of our own: a kart from above and what it does
  const kart = (x, y, r, c = '#ff5fa2') => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-15" y="-13" width="7" height="10" rx="2.500" fill="#160c38"/><rect x="8" y="-13" width="7" height="10" rx="2.500" fill="#160c38"/><rect x="-16" y="6" width="8" height="12" rx="3" fill="#160c38"/><rect x="8" y="6" width="8" height="12" rx="3" fill="#160c38"/><path d="M-6-20h12l5 14v20a4 4 0 0 1-4 4H-7a4 4 0 0 1-4-4V-6z" fill="${c}" stroke="#fff6e2" stroke-width="2.500"/><circle cy="2" r="7" fill="#fff6e2"/></g>`;
  const pic = (g) => `<svg viewBox="0 0 160 84"><rect width="160" height="84" rx="14" fill="#160c38" opacity=".62"/>${g}</svg>`;
  $('help-steps').innerHTML = [
    ['ドリフト', 'まがりながら ボタンで はねて、おしつづける。はなすと ブースト', `<path d="M20 78C28 34 66 18 146 18" fill="none" stroke="#6a55c8" stroke-width="26" stroke-linecap="round"/><path d="M34 74C42 44 66 32 88 28" fill="none" stroke="#4fc3ff" stroke-width="4" stroke-linecap="round"/><path d="M42 78C50 54 72 42 92 38" fill="none" stroke="#ffb52e" stroke-width="4" stroke-linecap="round"/>${kart(110, 26, 104)}`],
    ['スリップストリーム', '前の カートの うしろに つくと 風に のれる', `<path d="M10 42h140" stroke="#6a55c8" stroke-width="40" stroke-linecap="round"/><path d="M62 32h44M56 42h50M62 52h44" stroke="#fff6e2" stroke-width="3" stroke-linecap="round" opacity=".8"/>${kart(128, 42, 90, '#35a0ff')}${kart(34, 42, 90)}`],
    ['トリック', 'ジャンプ台で とびだす ときに ドリフトボタン', `<path d="M8 72h60l28-26v26z" fill="#ffb52e" stroke="#fff6e2" stroke-width="2.500" stroke-linejoin="round"/><path d="M100 38C116 16 136 18 150 40" fill="none" stroke="#35e0c8" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round"/>${kart(120, 28, 60)}`],
    ['まもる ・ うしろに なげる', 'アイテムを おしつづけると ガード。ブレーキと いっしょで うしろへ', `<path d="M10 42h140" stroke="#6a55c8" stroke-width="40" stroke-linecap="round"/>${kart(96, 42, 90)}<circle cx="62" cy="42" r="10" fill="#5fd7ff" stroke="#fff6e2" stroke-width="3"/><path d="M14 42h22M28 34l10 8-10 8" stroke="#ff4d6d" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`],
  ].map(([t, d, g]) => `<div>${pic(g)}<div><b>${t}</b>${d}</div></div>`).join('');
  $('help-items').innerHTML = ITEM_IDS.map((id) => `<div><img alt="" src="${itemIconURL(id)}"><span><b>${ITEMS[id].name}</b>${ITEMS[id].hint}</span></div>`).join('');
}
function buildCharGrid() {
  $('chargrid').innerHTML = CHARACTERS.map((c) => `<button class="ch" data-nav data-char="${c.id}" style="--c:${c.kart}" title="${c.name}"><img alt="${c.name}" src="${portraits.get(c.id) || ''}"><div class="nm">${c.name}</div></button>`).join('');
}
let shownChar = null;
function refreshChar(quiet = false) {
  for (const b of document.querySelectorAll('[data-char]')) b.classList.toggle('on', b.dataset.char === settings.char);
  const c = charById(settings.char);
  const bar = (v) => `<span class="bar">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= v ? 'f' : ''}"></i>`).join('')}</span>`;
  $('bd-tint').style.background = `radial-gradient(ellipse 60% 75% at 72% 58%, color-mix(in srgb, ${c.kart} 72%, #fff) 0, ${c.kart} 38%, color-mix(in srgb, ${c.kart} 42%, #160c38) 100%)`;
  $('chtop').innerHTML = `<div class="kn">${c.species}</div><h3>${c.name}</h3><div class="ln">${c.quotes?.pick || c.line}</div>`;
  $('chinfo').innerHTML = `<div class="stat">スピード ${bar(c.speed)}</div><div class="stat">加速 ${bar(c.accel)}</div><div class="stat">ハンドル ${bar(c.handling)}</div><div class="stat">重さ ${bar(clamp(Math.round(1 + (c.weight - 0.8) / 0.15), 1, 5))}</div><p class="bio">${c.kartName ? `<b>${c.kartName}</b>　` : ''}${c.bio}</p>`;
  $('char-crumb').textContent = settings.mode === 'gp' ? `${(CUPS.find((x) => x.id === settings.cup) || CUPS[0]).name} ・ ${CLASS_NAMES[settings.cls]}` : `フリーレース ・ ${CLASS_NAMES[settings.cls]}`;
  if (!quiet && shownChar !== c.id) for (const el of $('chtop').children) el.animate([{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1,.3,1)' });
  charPreview?.set(c.id, quiet || shownChar === c.id);
  shownChar = c.id;
}
// moving the focus (arrows, d-pad, mouse, hand) already shows what is under it
function menuFocus(el, pick) {
  if (state.screen === 's-char' && pick && el.dataset.char && el.dataset.char !== settings.char) { settings.char = el.dataset.char; saveSettings(); refreshChar(); } // (like a fighting game's select screen)
  else if (state.screen === 's-course') courseFocus(el);
  else if (state.screen === 's-control') controlHelp(el.dataset.act);
}
const coursePic = ({ id, theme: { look: { sky = {} } = {}, sky: old = {} } }) => `url(img/course-${id}.jpg), linear-gradient(135deg, ${sky.zenith || old.top || '#4a86cc'}, ${sky.horizon || old.horizon || '#ffd9b0'})`;
function buildCourseGrid() {
  $('coursegrid').innerHTML = CUPS.map((cup) => `<div class="cuprow${cup.courses.length > 4 ? ' five' : ''}"><div class="cupc ot"><img alt="" src="assets/ui/cup-${cup.id}-gold.webp">${cup.name.replace('カップ', '<br>カップ')}</div>${cup.courses.map((i) => {
    const c = COURSES[i];
    return `<button class="course" data-nav${i === state.courseIdx ? ' data-default' : ''} data-course="${i}" style="background-image:${coursePic(c)}"><div class="nm">${wbr(c.name)}</div></button>`;
  }).join('')}</div>`).join('');
  $('course-crumb').textContent = `${settings.laps}周 ・ ${CLASS_NAMES[settings.cls]}`;
}
const outlines = new Map(); // course index → picture of its road
function courseFocus(el) {
  if (!el || el.dataset.course === undefined) return;
  const i = Number(el.dataset.course), c = COURSES[i], cup = cupOf(i), key = `${c.id}.${settings.laps}`;
  if (!outlines.has(i)) { try { outlines.set(i, drawTrack(new Track(c), 420, null, { line: 13, bed: 28 })); } catch (e) { outlines.set(i, document.createElement('canvas')); } }
  $('bd-pic').style.backgroundImage = `linear-gradient(90deg, rgba(22,12,56,.78) 30%, rgba(22,12,56,.12) 62%), linear-gradient(0deg, rgba(22,12,56,.7), rgba(22,12,56,0) 60%), ${coursePic(c)}`;
  const t = (v) => (v ? fmtTime(v) : '--:--.--');
  $('crsinfo').innerHTML = `<div class="no">${cup.name} ${cup.courses.indexOf(i) + 1}</div><h3>${wbr(c.name)}</h3><p>${c.tagline}</p><div class="rec">レース<b>${t(records.race[key])}</b>1周<b>${t(records.lap[c.id])}</b></div>`;
  $('crsinfo').prepend(outlines.get(i));
}
// "ドリームカップ 第2レース" in a Grand Prix, "カンボジアカップ 3" otherwise
function courseLabel(idx) {
  const cup = cupOf(idx), n = cup.courses.indexOf(idx) + 1;
  return state.gp ? `${cup.name} 第${n}レース` : `${cup.name} ${n}`;
}

// ---------------------------------------------------------------------------------------------
// worlds and races
function disposeWorld() {
  cockpit?.detach();
  if (state.race) { state.race.dispose(); state.race = null; }
  if (state.world) { disposeTree(state.world.scene); state.world = null; }
}

function loadCourse(idx) {
  disposeWorld();
  const course = COURSES[idx];
  for (const c of COURSES) if (c !== course && !course.assets?.some((f) => f.startsWith(`courses/${c.id}/`))) release(`courses/${c.id}/`); // the other courses' own models and textures (the two nights of Angkor share theirs)
  state.world = buildWorld(course, { shadowSize: renderer.q.shadowSize, quality: renderer.qname });
  renderer.setScene(state.world.scene, camera, course.theme.bloom);
  return course;
}

// run fn (building a course) once the loading screen has had a chance to show. Inside a VR session the page's
// own animation frames stop (only the headset's run), so this must not wait on requestAnimationFrame alone —
// it did, and the next race only loaded once you took the headset off. A newer call cancels an older one.
// needs: the asset paths (under assets/) fn uses; they are loaded first, with a progress bar.
function afterLoadingShown(fn, needs = []) {
  const token = ++state.loadToken, mine = () => token === state.loadToken;
  let done = false, seen = -1, still = 0, watch = 0;
  const run = async () => {
    if (done || !mine()) return;
    done = true;
    // nothing new for a while (a connection that hangs): say so and offer to ask again, instead of waiting for ever
    watch = setInterval(() => { if (!mine()) { clearInterval(watch); return; } if (++still === 15) loadTrouble('なかなか とどきません。', () => afterLoadingShown(fn, needs)); }, 1000);
    try {
      await preload(needs, (n, total) => { if (mine()) { if (n > seen) { seen = n; still = 0; loadTrouble(null); } loadProgress(total ? n / total : 1); } });
      clearInterval(watch);
      if (mine()) { loadTrouble(null); fn(); }
    } catch (e) {
      clearInterval(watch); reportError(e);
      if (mine()) loadTrouble('よみこめませんでした。', () => afterLoadingShown(fn, needs));
    }
  };
  if (inVR()) setTimeout(run, 150); // a few headset frames show the "loading" message first
  else { requestAnimationFrame(() => setTimeout(run, 30)); setTimeout(run, 400); }
}
// the way out of a loading screen that does not get anywhere: try again, or back to the title (on the page and in the headset)
let loadRetry = null;
function loadTrouble(textStr, retry = null) {
  if (!textStr && !loadRetry) return;
  loadRetry = retry;
  $('load-text').textContent = textStr || 'よみこみ中';
  $('load-btns').hidden = !retry;
  nav.setRoot($('s-loading'));
  if (!inVR()) return;
  if (!retry) { cockpit.closeMenu(); return; }
  cockpit.openMenu({ title: textStr, rows: [], buttons: [{ id: 'reload', label: 'もう いちど よみこむ', primary: true }, { id: 'quit', label: 'おわる' }] }, (id) => act(id));
}

function loadProgress(f) {
  const pc = Math.round(f * 100), b = $('load-bar'); if (b) b.style.width = `${pc}%`;
  if (inVR() && !loadRetry && pc >= (loadProgress.said || 0) + 10) { loadProgress.said = pc; cockpit.message('よみこみ中…', { size: 130, dur: 600, sub: `${pc}%` }); } // (in steps: drawing the message costs)
}
// everything a race on this course needs: the course's own files, the shared kits and all racers
const raceAssets = (course, chars) => [...WORLD_ASSETS, ...FX_ASSETS, ...ITEM_ASSETS, ...(course.assets || []), ...chars.flatMap((c) => racerAssets(c))];

function goTitle() {
  if (inVR()) xr.exit();
  cockpit?.closeMenu();
  state.inRace = false; state.gp = null; state.paused = false; state.goingTitle = true;
  state.testDrive = false; tuner?.close();
  hud?.show(false); endCeremony(); fx2d.clear();
  $('touch').classList.remove('show');
  showScreen('s-loading');
  const idx = state.attractIdx++ % COURSES.length;
  afterLoadingShown(() => {
    state.goingTitle = false;
    const course = loadCourse(idx);
    const rng = makeRng(raceSeed++);
    const chars = [...CHARACTERS].sort(() => rng.next() - 0.5);
    state.race = new Race({ scene: state.world.scene, course, track: state.world.track, hazards: state.world.hazards, entrants: chars.map((c) => ({ char: c })), cls: SPEED_CLASSES.normal, laps: 99, seed: raceSeed, attract: true, quality: renderer.qname });
    state.me = null;
    raceCam.cut.t = 0;
    audio.playMusic(TITLE_MUSIC);
    audio.setTempo(1);
    audio.engine(false);
    showScreen('s-title');
    DD.ready = true;
  }, raceAssets(COURSES[idx], CHARACTERS));
}

function entrantsFor(courseIdx) {
  const me = charById(settings.char);
  let grid;
  if (state.gp && state.gp.roster) {
    // later Grand Prix races keep the same rivals; the points leader starts at the back
    const pts = (c) => state.gp.totals.get(c.id) || 0;
    grid = state.gp.roster.map((id) => charById(id)).sort((a, b) => pts(a) - pts(b));
  } else {
    const rng = makeRng(raceSeed + courseIdx * 13);
    const others = CHARACTERS.filter((c) => c.id !== me.id).sort(() => rng.next() - 0.5).slice(0, state.testDrive ? 0 : settings.cpu);
    grid = [...others, me];
  }
  const seat = state.control === 'vr' && settings.vrView === 'first';
  return grid.map((c) => ({ char: c, human: c.id === me.id, vrSeat: seat && c.id === me.id }));
}

function startRace(idx, restart = false) {
  state.courseIdx = idx;
  state.inRace = false;
  endCeremony(); fx2d.clear();
  // VR: the headset session has to be requested inside this click
  if (state.control === 'vr' && xr.supported && !inVR()) {
    xr.enter().catch((e) => {
      toast(`VR を はじめられませんでした（${e && e.message || e}）`);
      state.control = 'pad';
      renderer.setQuality(settings.quality);
    });
  }
  showScreen('s-loading');
  hud?.show(false);
  cockpit?.closeMenu();
  if (inVR()) cockpit.message('よみこみ中…', { size: 130, dur: 600 });
  if (state.control === 'vr' && renderer.qname !== 'vr') renderer.setQuality('vr');
  afterLoadingShown(() => {
    const course = loadCourse(idx);
    const entrants = entrantsFor(idx);
    if (state.gp && !state.gp.roster) state.gp.roster = entrants.map((e) => e.char.id);
    if (!restart) raceSeed++;
    const race = state.race = new Race({
      scene: state.world.scene, course, track: state.world.track, hazards: state.world.hazards, entrants,
      cls: SPEED_CLASSES[settings.cls] || SPEED_CLASSES.normal, laps: state.testDrive ? 99 : settings.laps, seed: raceSeed,
      autoplay: params.has('autoplay'), quality: renderer.qname,
    });
    state.me = race.karts.find((k) => k.isHuman);
    race.on(onRaceEvent);
    raceCam.snap(state.me);
    raceCam.t = 0;
    hud.setup(race, state.me, course, state.control === 'hands' && hands.ready);
    if (!state.testDrive) hud.showBanner(courseLabel(idx), course.name, true, course.tagline, cupOf(idx)?.id);
    hud.show(state.control !== 'vr');
    if (state.control === 'vr') {
      cockpit.attach(state.world.scene);
      cockpit.setKart(state.me, settings.vrView);
      cockpit.vignetteOn = settings.vrVignette !== 'off';
      cockpit.message(course.name, { sub: courseLabel(idx), size: 110, dur: 3.4 });
      if (inVR()) cockpit.needCenter = 3;
    }
    $('touch').classList.toggle('show', state.control === 'pad' && matchMedia('(pointer: coarse)').matches);
    document.body.classList.toggle('touch-mode', $('touch').classList.contains('show'));
    audio.playMusic(course.id);
    audio.setTempo(1);
    state.inRace = true; state.paused = false; state.resultsTimer = 0;
    showScreen(null);
    rumble.t = {};
    if (params.has('skipintro') || state.testDrive) race.skipIntro();
    if (state.testDrive || params.has('tune')) tuner?.open(idx);
  }, raceAssets(COURSES[idx], CHARACTERS));
}

function startGP() {
  const cup = CUPS.find((c) => c.id === settings.cup) || CUPS[0];
  state.gp = { cup, index: 0, totals: new Map(), results: [], roster: null };
  startRace(cup.courses[0]);
}
function nextGPRace() {
  state.gp.index++;
  if (state.gp.index >= state.gp.cup.courses.length) { showGPFinal(); return; }
  startRace(state.gp.cup.courses[state.gp.index]);
}

function pause(on, silent = false) {
  if (!state.inRace) return;
  state.paused = on; audio.pause(on);
  if (on) {
    audio.engine(false); audio.play('back'); showScreen('s-pause');
    if (inVR()) vrPauseMenu();
  } else {
    if (!silent) audio.play('confirm');
    showScreen(null);
    cockpit?.closeMenu();
  }
}
function vrPauseMenu() {
  cockpit.openMenu({
    title: 'ポーズ',
    sub: '右スティック押しこみで 視点を 正面に もどせます',
    buttons: [{ id: 'resume', label: 'つづける', primary: true }, { id: 'vr-view', label: settings.vrView === 'first' ? '後ろから 見る' : '運転席から 見る' }, { id: 'restart', label: 'やり直す' }, { id: 'quit', label: 'おわる' }],
  }, (id) => act(id));
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.inRace && !state.paused && state.race && state.race.phase !== 'done') pause(true);
});
$('h-pause').addEventListener('click', (e) => { e.stopPropagation(); if (state.inRace && !state.paused) pause(true); });

// ---------------------------------------------------------------------------------------------
// race events → HUD and sound
// how strongly something at pos concerns the player: 1 right here … 0 at `reach` metres
const nearMe = (pos, reach) => (pos && state.me ? clamp(1 - pos.distanceTo(state.me.pos) / reach, 0, 1) : 0);
// the controller shakes, but not again and again for the same thing
function rumble(power, ms, key = '', gap = 0) { const t = rumble.t[key] || 0; if (gap && elapsed - t < gap) return; rumble.t[key] = elapsed; input.rumble(power, ms); }
rumble.t = {};
function onRaceEvent(type, d) {
  const me = state.me;
  const mine = d.kart === me;
  if (inVR()) vrEvent(type, d, me, mine);
  audio.event(type, d, me); // (what the others do, where it happens, and the voices)
  if (d.hurt && d.by && d.by !== d.kart) d.by.rig?.act?.('gotcha'); // whoever landed the hit enjoys it
  switch (type) {
    case 'count': hud.word(d.n, { dur: 0.95 }); audio.play('count'); rumble(0.25, 60); if (d.n === 3) hud.showBanner('', '', false); break;
    case 'go':
      hud.word(me.rocket ? 'rocket' : 'go', { cls: me.rocket ? 'wide' : '', dur: 1.15 }); audio.play('go');
      if (me.rocket) { audio.play('boost'); rumble(0.7, 260); }
      break;
    case 'lap': {
      const t = hud.lapDone(state.race.raceTime), best = !state.testDrive && record('lap', COURSES[state.courseIdx].id, t);
      const sub = fmtTime(t) + (best ? '　しんきろく！' : '');
      if (d.final) { hud.word('final', { cls: 'wide', sub, dur: 2.1 }); audio.play('finallap'); audio.setTempo(1.1); }
      else { hud.word(`${d.lap}周め`, { cls: 'mid', sub, dur: 1.7 }); audio.play('lap'); }
      break;
    }
    case 'finish': {
      const id = COURSES[state.courseIdx].id;
      hud.word('goal', { cls: 'goal', sub: fmtTime(state.race.raceTime), dur: 2.6 });
      if (!state.testDrive) { record('lap', id, hud.lapDone(state.race.raceTime)); state.newRecord = record('race', `${id}.${state.race.laps}`, me.finishTime || state.race.raceTime); }
      if (d.place <= 3 && !inVR()) fx2d.confetti(d.place === 1 ? 170 : 90);
      audio.play('finish', d.place); audio.engine(false); rumble(0.6, 400);
      break;
    }
    case 'done': state.resultsTimer = 2.2; break;
    case 'itemget': if (mine) audio.play('itemget'); break;
    case 'itemready': if (mine) audio.play('itemready'); break;
    case 'use':
      if (mine) sfx('use_' + d.item, ({ boost: 'boost', triple: 'boost', triplebubble: 'use_bubble', firework: 'use_homing', cream: 'use_pudding', ghost: 'use_shield', bell: 'itemget', giant: 'use_shield', meteor: 'use_comet', express: 'use_comet' })[d.item] || 'use_' + d.item);
      break;
    case 'hold': if (mine) sfx('hold', 'select'); break;
    case 'guard': if (mine) { audio.play('shieldpop'); hud.word('ガード！', { cls: 'mid', dur: 0.9 }); rumble(0.5, 140); } break;
    case 'steal':
      if (d.from) hud.feed(d.kart, 'ghost', d.from);
      if (d.from === me) { hud.announce('ghost', `${d.kart.char.name}に ${ITEMS[d.item]?.name || 'アイテム'}を とられた！`, { mine: true }); audio.play('back'); }
      else if (mine) hud.announce('ghost', `${ITEMS[d.item]?.name || 'アイテム'}を いただいた！`, { mine: true });
      break;
    case 'shothit': case 'trap':
      if (d.hurt && (type === 'shothit' || d.by || mine)) hud.feed(d.by, d.kind || (type === 'trap' ? 'pudding' : ''), d.kart);
      if (mine && d.hurt) { audio.play('hit'); raceCam.addShake(0.9); rumble(1, 280); renderer.post.hit = 1; }
      else if (d.by === me && d.hurt) { hud.word('ヒット！', { cls: 'mid gold', dur: 0.95 }); sfx('hitother', 'trick'); rumble(0.3, 80); }
      break;
    case 'shard': if (mine) sfx('shard', 'tick', d.n || 0); break;
    case 'warn': if (mine) { sfx('warn', 'wrong'); rumble(0.35, 90, 'warn', 1); } break;
    case 'cream': if (mine && d.hurt !== false) { sfx('cream', 'use_pudding'); rumble(0.4, 160); } break; // (the cream itself: fx2d, from k.cream)
    case 'bell':
      if (mine && d.hurt) { hud.announce('bell', 'ちびちび ベル！ 小さく なった', { mine: true }); renderer.post.hit = 0.6; rumble(0.6, 300); sfx('tiny', 'bell', 1); }
      else if (d.by === me && onRaceEvent.bell !== elapsed) { onRaceEvent.bell = elapsed; hud.announce('bell', 'みんな 小さく なった！', { mine: true }); }
      break;
    case 'meteor': // launch → lock (it circles over somebody) → fall → land
      if (d.phase === 'launch' || !d.phase) { sfx('meteor', 'use_comet'); hud.announce('meteor', mine ? 'ながれぼしに ねらわれた！ ブーストで よけて' : `ながれぼしが ${d.kart ? d.kart.char.name + 'を ' : ''}ねらってる`, { mine, dur: mine ? 4 : 2.6 }); if (mine) rumble(0.5, 200); }
      else if (d.phase === 'fall' && mine) { sfx('meteorfall', 'count'); rumble(0.8, 300); }
      break;
    case 'explode': { const n = nearMe(d.pos, 45); if (n > 0) { sfx('explode', 'bump', n); raceCam.addShake(1.1 * n * n); rumble(n, 120 + 220 * n); } break; }
    case 'bump':
      if (d.a === me || d.b === me) {
        const j = Math.min(1, d.power / 9);
        audio.play('bump', j); raceCam.addShake(0.3 + 0.6 * j); input.rumble(0.45 + 0.55 * j, 90 + 80 * j);
      }
      break;
    case 'trainbell': audio.play('bell', d.vol); break;
    case 'trainhorn': audio.play('horn', d.vol); break;
    case 'gazecharge': case 'gazefire': audio.play(type, d.vol); break; // the stone faces open their eyes, and look
    case 'pad': if (mine) { audio.play('pad'); rumble(0.4, 160, 'pad', 0.4); } break;
    case 'jump': if (mine) audio.play('jump'); break;
    default:
      if (type.startsWith('kart:') && mine) kartEvent(type.slice(5));
  }
}
// what your own kart does
function kartEvent(e) {
  if (e === 'hop') audio.play('hop');
  else if (e === 'land') sfx('land', 'none');
  else if (e === 'driftstart') sfx('driftstart', 'none');
  else if (e.startsWith('miniturbo')) { const n = Number(e.slice(-1)); audio.play('miniturbo', n); rumble(0.3 + 0.15 * n, 100 + 60 * n); }
  else if (e.startsWith('driftlevel')) { audio.play('driftlevel', Number(e.slice(-1))); rumble(0.2, 40); }
  else if (e === 'wall') { audio.play('wall'); raceCam.addShake(0.6); rumble(0.8, 140, 'wall', 0.25); }
  else if (e === 'scrape') { sfx('scrape', 'none'); rumble(0.25, 60, 'scrape', 0.15); }
  else if (e === 'shieldpop') { audio.play('shieldpop'); rumble(0.4, 120); }
  else if (e === 'trick') { audio.play('trick'); hud.word('トリック！', { cls: 'mid gold', dur: 0.9 }); rumble(0.3, 90); }
  else if (e === 'chargejump') sfx('chargejump', 'jump');
  else if (e === 'slipboost') { sfx('slipboost', 'boost'); rumble(0.35, 160); }
  else if (e === 'respawn') audio.play('respawn');
}

// the same events inside the headset: big messages and controller rumble
function vrEvent(type, d, me, mine) {
  const rum = (s, ms) => vrInput.rumble(s, ms, xr.session);
  switch (type) {
    case 'count': cockpit.message(String(d.n), { dur: 0.95 }); break;
    case 'go': cockpit.message(me.rocket ? 'ロケットスタート！' : 'GO!', { color: '#ffd93b', size: me.rocket ? 140 : 230 }); if (me.rocket) rum(0.6, 250); break;
    case 'lap': cockpit.message(d.final ? 'ファイナルラップ！' : `LAP ${d.lap}`, { size: d.final ? 140 : 190, dur: 1.5 }); break;
    case 'finish': cockpit.message('GOAL!', { color: '#ffd93b', sub: `${d.place}位`, dur: 3 }); rum(0.5, 300); break;
    case 'shothit': case 'trap':
      if (mine && d.hurt) rum(1, 350);
      else if (d.by === me && d.hurt) cockpit.message('ヒット！', { size: 130, dur: 0.9 });
      break;
    case 'guard': if (mine) { cockpit.message('ガード！', { size: 130, dur: 0.9 }); rum(0.5, 140); } break;
    case 'meteor': if (mine && (d.phase === 'launch' || !d.phase)) { cockpit.message('ながれぼしに ねらわれた！', { size: 100, dur: 2, sub: 'ブーストで よけて' }); rum(0.5, 200); } break;
    case 'bell': if (mine && d.hurt) { cockpit.message('小さく なった！', { size: 110, dur: 1.4 }); rum(0.6, 300); } break;
    case 'cream': if (mine && d.hurt !== false) rum(0.4, 160); break;
    case 'warn': if (mine) rum(0.3, 80); break;
    case 'explode': { const n = nearMe(d.pos, 40); if (n > 0) rum(n, 100 + 200 * n); break; }
    case 'bump': if (d.a === me || d.b === me) rum(0.5 + 0.5 * Math.min(1, d.power / 9), 110); break;
    case 'pad': case 'jump': if (mine) rum(0.35, 120); break;
    case 'itemready': if (mine) rum(0.2, 40); break;
    default:
      if (type.startsWith('kart:') && mine) {
        const e = type.slice(5);
        if (e === 'wall') rum(0.8, 130);
        else if (e.startsWith('miniturbo')) rum(0.4, 140);
        else if (e.startsWith('driftlevel')) rum(0.15, 30);
        else if (e === 'trick') cockpit.message('トリック！', { size: 130, dur: 0.8 });
      }
  }
}

// ---------------------------------------------------------------------------------------------
// results
const faceImg = (id) => `<img alt="" src="${portraits.get(id) || ''}" style="--c:${charById(id).kart}">`;
// numbers that count up; done() at the end
function countUp(list, ms, done) {
  const t0 = performance.now(), own = countUp.id = (countUp.id || 0) + 1;
  const step = () => {
    if (own !== countUp.id) return;
    const u = clamp((performance.now() - t0) / ms, 0, 1);
    for (const [el, from, to, fmt] of list) el.textContent = fmt(Math.round(from + (to - from) * u));
    if (u < 1) { audio.play('tick'); setTimeout(step, 45); } else done?.();
  };
  step();
}
function showResults() {
  const race = state.race, me = state.me;
  state.inRace = false;
  audio.engine(false); hud.show(false);
  $('touch').classList.remove('show');
  const order = race.standings();
  const gp = state.gp, before = gp && new Map(gp.totals);
  if (gp) {
    order.forEach((k, i) => gp.totals.set(k.char.id, (gp.totals.get(k.char.id) || 0) + (POINTS[i] || 0)));
    gp.results.push(order.map((k) => k.char.id));
  }
  // the live race stays on the left (your racer celebrates or sulks there), the table comes in on the right
  const q = me.char.quotes, line = q && (me.place <= 3 ? q.win : me.place >= 6 ? q.lose : me.char.line);
  $('res-title').textContent = gp ? `${gp.cup.name} 第${gp.index + 1}レース` : COURSES[state.courseIdx].name;
  $('res-hero').innerHTML = `<img alt="${me.place}位" src="assets/ui/place-${me.place}.webp">${line ? `<div class="q">「${line}」</div>` : ''}${state.newRecord ? '<div class="rec">しんきろく！</div>' : ''}`;
  state.newRecord = false;
  $('res-table').innerHTML = order.map((k, i) => `<div class="rrow ${k === me ? 'me' : 'ot'}" data-id="${k.char.id}" style="animation-delay:${0.15 + 0.06 * i}s">
    <span class="pl">${i + 1}</span>${faceImg(k.char.id)}<span>${k.char.name}</span>
    <span class="tm">${k.estimated ? '— —' : fmtTime(k.finishTime)}</span>${gp ? `<span class="pt"><i>+${POINTS[i] || 0}</i><b>${before.get(k.char.id) || 0}</b></span>` : ''}</div>`).join('');
  $('res-btns').innerHTML = gp
    ? (gp.index < gp.cup.courses.length - 1 ? '<button class="btn primary big" data-nav data-act="next">つぎの レースへ</button>' : '<button class="btn primary big" data-nav data-act="gp-final">ひょうしょうしきへ</button>') + '<button class="btn" data-nav data-act="quit">やめる</button>'
    : '<button class="btn primary big" data-nav data-act="again">もう いちど</button><button class="btn" data-nav data-act="courses">コースへ</button><button class="btn" data-nav data-act="quit">タイトルへ</button>';
  showScreen('s-results');
  if (gp) {
    // the points run up, then the rows slide into the order of the cup so far
    const rows = [...$('res-table').children], total = (r) => gp.totals.get(r.dataset.id) || 0;
    setTimeout(() => {
      if (state.screen !== 's-results') return;
      countUp(rows.map((r) => [r.querySelector('.pt b'), before.get(r.dataset.id) || 0, total(r), String]), 900, () => {
        const h = rows[1] ? rows[1].offsetTop - rows[0].offsetTop : 0, sorted = [...rows].sort((a, b) => total(b) - total(a));
        rows.forEach((r, i) => { const j = sorted.indexOf(r); r.style.transform = `translateY(${(j - i) * h}px)`; r.querySelector('.pl').textContent = j + 1; });
      });
    }, 1100);
  }
  if (inVR()) {
    cockpit.openMenu({
      title: `${me.place}位 ${me.place === 1 ? '— 優勝！' : me.place <= 3 ? '— 表彰台！' : ''}`,
      rows: order.map((k, i) => ({ text: `${i + 1}  ${k.char.name}`, right: (k.estimated ? '— —' : fmtTime(k.finishTime)) + (gp ? `　+${POINTS[i] || 0}（計 ${gp.totals.get(k.char.id)}）` : ''), me: k === me, img: portraitImgs.get(k.char.id) })),
      buttons: gp
        ? [gp.index < gp.cup.courses.length - 1 ? { id: 'next', label: 'つぎの レースへ', primary: true } : { id: 'gp-final', label: '総合結果へ', primary: true }, { id: 'quit', label: 'おわる' }]
        : [{ id: 'again', label: 'もう一度', primary: true }, { id: 'quit', label: 'おわる' }],
    }, (id) => act(id));
  }
}

function showGPFinal() {
  const gp = state.gp;
  const ids = [...gp.totals.keys()].sort((a, b) => gp.totals.get(b) - gp.totals.get(a));
  const myId = settings.char;
  const myPlace = ids.indexOf(myId) + 1;
  const key = `${gp.cup.id}.${settings.cls}`;
  if (myPlace && myPlace < (records.cup[key] || 9)) { records.cup[key] = myPlace; saveRecords(); refreshSetup(); }
  $('gp-title').textContent = myPlace === 1 ? `${gp.cup.name} ゆうしょう！` : `${gp.cup.name} ${myPlace}位`;
  $('gp-title').classList.toggle('gold', myPlace === 1);
  $('gp-podium').innerHTML = myPlace <= 3 ? `<img alt="${gp.cup.name}の トロフィー" src="assets/ui/cup-${gp.cup.id}-${METALS[myPlace - 1]}.webp">` : '';
  if (myPlace <= 3) $('gp-podium').firstChild.animate([{ opacity: 0, transform: 'translateY(-60%) scale(.6) rotate(-12deg)' }, { opacity: 1, transform: 'translateY(4%) scale(1.06)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 700, fill: 'backwards', easing: 'cubic-bezier(.3,1,.4,1)' });
  $('gp-table').innerHTML = ids.map((id, i) => `<div class="rrow ${id === myId ? 'me' : 'ot'}" style="animation:rowIn .4s ${0.4 + 0.07 * i}s backwards"><span class="pl">${i + 1}</span>${faceImg(id)}<span>${charById(id).name}</span><span class="pt">${gp.totals.get(id)}</span></div>`).join('');
  audio.play('finish', myPlace);
  hud?.show(false);
  if (!inVR()) startCeremony(ids);
  showScreen('s-gp');
  if (inVR()) {
    cockpit.openMenu({
      title: myPlace === 1 ? `${gp.cup.name} 優勝！` : `${gp.cup.name} 総合 ${myPlace}位`,
      rows: ids.map((id, i) => ({ text: `${i + 1}  ${charById(id).name}`, right: `${gp.totals.get(id)} pt`, me: id === myId, img: portraitImgs.get(id) })),
      buttons: [{ id: 'quit', label: 'おわる', primary: true }],
    }, (id) => act(id));
  }
}

// ---------------------------------------------------------------------------------------------
// the ceremony: the three best karts of the cup on a podium across the start line of the last course
const PODIUM = [[0, 1.25], [1, 0.8], [-1, 0.45]]; // place 1 2 3 → which side (+ is the kart's left, the viewer's left… seen from in front the right), height
function startCeremony(ids) {
  const race = state.race, tr = state.world?.track; if (!race || !tr) return;
  endCeremony();
  const g = new THREE.Group(); g.name = 'podium';
  const p = mod(Math.min(tr.N * 0.02, 26 / tr.step), tr.N), at = tr.pointAt(p, 0), ahead = tr.pointAt(p + 6 / tr.step, 0), yaw = Math.atan2(ahead.x - at.x, ahead.z - at.z);
  g.position.copy(at); g.rotation.y = yaw;
  const cream = new THREE.MeshStandardMaterial({ color: '#fff2dc', roughness: 0.45 }), gold = new THREE.MeshStandardMaterial({ color: '#ffc02a', roughness: 0.28, metalness: 0.55 }), ink = new THREE.MeshStandardMaterial({ color: '#2c1d73', roughness: 0.4 });
  const karts = ids.slice(0, 3).map((id) => race.karts.find((k) => k.char.id === id)).filter(Boolean);
  for (const k of race.karts) k.rig.root.visible = karts.includes(k);
  const W = 3.9;
  karts.forEach((k, i) => {
    const [side, h] = PODIUM[i], b = new THREE.Group(); b.position.set(side * W, 0, i ? -0.25 : 0);
    const prof = [[0, h], [1.72, h], [1.86, h - 0.05], [1.9, h - 0.16], [1.9, 0.06], [2.0, -0.4], [0, -0.4]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
    const drum = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), i ? cream : cream); drum.castShadow = drum.receiveShadow = true; b.add(drum);
    for (const [y, r, m] of [[h - 0.1, 1.9, gold], [0.1, 1.94, ink]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.055, 10, 64), m); t.rotation.x = Math.PI / 2; t.position.y = y; b.add(t); }
    const tex = new THREE.TextureLoader().load(`assets/ui/place-${i + 1}.webp`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const s = Math.min(1.5, h * 0.98), pl = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.34, s), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    pl.position.set(0, h * 0.5 + 0.02, 2.02); b.add(pl);
    g.add(b);
    k.rig.setLod?.(0); k.rig.look?.({ rainbow: 0, ghost: 0, flash: 0 });
  });
  state.world.scene.add(g);
  const R = new THREE.Matrix4().makeRotationY(yaw), v = new THREE.Vector3();
  state.ceremony = {
    t: 0, g, karts, yaw, at, burst: 0,
    update(dt) {
      this.t += dt;
      karts.forEach((k, i) => {
        const [side, h] = PODIUM[i], t = this.t - 0.35 * (2 - i), drop = t < 0 ? 3 : Math.max(0, 3 * (1 - t / 0.35) ** 3); // third, second, first drop onto their steps
        v.set(side * W, h + drop + (t > 0.35 ? Math.max(0, Math.sin((t - 0.35) * 5.2 + i * 1.3)) * 0.10 : 0), i ? -0.25 : 0).applyMatrix4(R).add(at);
        k.pos.copy(v); const r = k.rig.root; r.visible = t > -0.05; r.position.copy(v); r.rotation.set(0, yaw + side * -0.16 + Math.sin(this.t * 0.6 + i) * 0.05, 0);
        k.rig.visual.position.set(0, 0, 0); k.rig.visual.rotation.set(0, 0, 0); k.rig.visual.scale.set(1, 1, 1); k.rig.visual.visible = true; if (k.rig.blob) k.rig.blob.visible = t > 0.35;
        const f = k.podium || (k.podium = Object.create(k, { finished: { value: true, writable: true }, place: { value: i + 1, writable: true }, speed: { value: 0, writable: true }, steer: { value: 0, writable: true }, spin: { value: 0, writable: true } }));
        animateDriver(k.rig, f, dt);
      });
      if (this.t > 1.4 && (this.burst -= dt) <= 0) { this.burst = 1.5; v.set((Math.random() - 0.5) * 12, 4 + Math.random() * 2, 0).applyMatrix4(R).add(at); race.fx.burst('confetti', v, {}); }
      // the camera comes down from the side and settles in front
      const e = 1 - Math.exp(-this.t * 0.9), a = yaw + (1 - e) * 1.1 + Math.sin(this.t * 0.22) * 0.12, D = 13.2 - 1.2 * e, asp = camera.aspect < 1.5 ? 1.3 : 1;
      camera.position.set(at.x + Math.sin(a) * D * asp, at.y + 5.4 - 2.7 * e, at.z + Math.cos(a) * D * asp); camera.lookAt(at.x, at.y + 1.75, at.z);
      if (Math.abs(camera.fov - 40) > 0.01) { camera.fov = 40; camera.updateProjectionMatrix(); }
    },
  };
  setTimeout(() => { if (state.ceremony) fx2d.confetti(200); }, 1300);
}
function endCeremony() {
  const c = state.ceremony; if (!c) return; state.ceremony = null;
  c.g.removeFromParent(); disposeTree(c.g); for (const k of state.race?.karts || []) k.podium = null;
}

// ---------------------------------------------------------------------------------------------
// main loop
const STEP = 1 / 120;
let last = performance.now(), elapsed = 0;
const humanCtl = new Map();

// advance the race by exactly this frame's time, in equal sub-steps of at most 1/120 s. (A fixed step with a
// carried-over remainder made the karts move in uneven jumps against the display's refresh — 60, 120 or 144 Hz —
// which shook the whole picture.)
function stepRace(race, dt, ctl) {
  const n = Math.min(12, Math.max(1, Math.ceil(dt / STEP - 1e-6)));
  const h = dt / n;
  for (let i = 0; i < n; i++) race.step(h, ctl);
}

function frame(now) {
  const raw = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.05, raw);
  last = now;
  elapsed += dt;
  try { tick(dt, raw); } catch (e) { reportError(e); }
}

function tick(dt, raw = dt) {
  const vr = inVR();
  let ctl = input.poll(dt);
  if (hands.ready) hands.poll();
  if (vr) {
    ctl = vrInput.poll(dt, xr.session);
    if (vrInput.pauseEdge && state.inRace && state.race && state.race.phase !== 'done') pause(!state.paused);
    if (vrInput.recenterEdge) cockpit.recenter();
    if (cockpit.needCenter > 0 && --cockpit.needCenter === 0) cockpit.recenter();
  }
  const race = state.race, cer = state.ceremony;
  // a menu with its own sky covers the race completely: nothing to simulate or draw behind it
  if (state.covered && !vr) { nav.updateHand(dt, hands); updateHandSetup(); measure(Math.min(raw, 2)); return; }
  if (cer && race) { cer.update(dt); race.fx.update(dt); }
  else if (race && !state.paused && !state.frozen) {
    humanCtl.clear();
    if (state.me) humanCtl.set(state.me, ctl);
    stepRace(race, dt, humanCtl);
    race.frame(dt);
  }
  if (race) {
    const me = state.me;
    let mode = 'attract';
    if (me) mode = race.phase === 'intro' ? 'intro' : me.finished ? 'finish' : 'chase';
    let camPos = camera.position;
    if (cer) { /* (it has moved the camera already) */ }
    else if (vr && me && cockpit.kart === me) {
      cockpit.update(dt, race, ctl);
      camPos = cockpit.worldPosition(vrWorldPos);
    } else if (state.freeCam) { camera.position.copy(state.freeCam.pos); camera.lookAt(state.freeCam.look); camera.fov = state.freeCam.fov; camera.updateProjectionMatrix(); }
    else if (!state.paused && !vr) raceCam.update(dt, race, me || race.karts[0], mode);
    if (!state.freeCam && !cer) race.cameraCull(camPos);
    shiftView(vr || innerWidth < innerHeight ? 0 : state.screen === 's-results' ? 0.21 : state.screen === 's-gp' ? 0.1 : 0, dt);
    const focus = cer ? cer.at : state.freeCam ? state.freeCam.look : me ? me.pos : race.karts[raceCam.cut.kart]?.pos;
    state.world.update(dt, elapsed, vr ? { position: camPos } : camera, focus);
    const sh = vr ? 1800 : renderer.r.getDrawingBufferSize(new THREE.Vector2()).y;
    race.fx.setView(sh, vr ? 100 : camera.fov);
    // the picture answers to what happens to you: the rush of a boost, a knock
    const P = renderer.post;
    P.time = elapsed;
    P.speed = damp(P.speed, me && !me.finished && !state.paused && (me.boost > 0 || me.comet > 0) ? 1 : 0, 7, dt);
    P.hit = damp(P.hit, 0, 5, dt);
    if (me && state.inRace && !state.paused) tuner?.update(me, dt);
    if (me && state.inRace && !state.paused) {
      audio.engine(race.phase !== 'intro' && !me.finished, Math.max(0, me.speed) / me.maxSpeed, me.boost > 0, me.drift.active);
      audio.frame(dt, race, me, { vr });
      if (!vr) hud.update(dt, race, me, state.control === 'hands' ? hands : null, audio, camera);
      else if (me.roulette > 0) { cockpit.tickT = (cockpit.tickT || 0) - dt; if (cockpit.tickT <= 0) { cockpit.tickT = 0.07; audio.play('tick'); } }
      if (race.phase === 'intro' && (ctl.item || ctl.drift) && race.phaseT > 0.6) race.skipIntro();
    }
    if (race.phase === 'done' && state.inRace && state.resultsTimer > 0) {
      state.resultsTimer -= dt;
      if (state.resultsTimer <= 0) showResults();
    }
  }
  const me2 = state.me;
  if (!vr) fx2d.update(state.paused ? 0 : dt, me2 && state.inRace ? me2.cream || 0 : 0, me2 && me2.boost > 0 ? 1 : 0);
  if (state.screen !== 'race') nav.updateHand(dt, hands);
  updateHandSetup();
  renderer.render();
  measure(Math.min(raw, 2));
}

// slide the whole picture sideways (the results table covers the right half: the kart moves over to the left)
function shiftView(to, dt) {
  const v = damp(state.shift, to, 4, dt), s = Math.abs(v - to) < 0.0005 ? to : v;
  if (s === state.shift && (s === 0 || camera.view?.fullWidth === innerWidth)) return;
  state.shift = s;
  if (s) camera.setViewOffset(innerWidth, innerHeight, innerWidth * s, 0, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset();
}

// the renderer, the scenery and the effects all follow the quality setting
function setGameQuality(q) { renderer.setQuality(q); state.world?.setQuality(renderer.qname); state.race?.setQuality(renderer.qname); }

function measure(dt) {
  state.fpsAcc += dt; state.fpsN++;
  if (state.fpsAcc >= 1) {
    state.fps = state.fpsN / state.fpsAcc; state.fpsAcc = 0; state.fpsN = 0;
    if (state.inRace && !state.paused && !params.has('quality') && !inVR()) {
      state.lowT = state.fps < 40 ? state.lowT + 1 : 0;
      if (state.lowT >= 5 && renderer.qname !== 'low') {
        const next = renderer.qname === 'high' ? 'mid' : 'low';
        setGameQuality(next); settings.quality = next; saveSettings();
        toast(`動きが 重いので 画質を「${next === 'mid' ? '中' : '低'}」に 下げました`);
        state.lowT = 0;
      }
    }
  }
}

function reportError(e) {
  const msg = (e && (e.stack || e.message)) || String(e);
  if (DD.errors.length < 50) DD.errors.push(msg);
  if (!reportError.shown) { reportError.shown = true; console.error(e); }
}

// ---------------------------------------------------------------------------------------------
// boot
async function boot() {
  showScreen('s-loading');
  await new Promise((r) => setTimeout(r, 20));
  await preload(CHARACTERS.flatMap((c) => racerAssets(c)), (n, total) => loadProgress(total ? n / total : 1));
  portraits = renderPortraits(256);
  kartShots = renderKartShots(384);
  charPreview = new CharPreview($('chprev'));
  // the whole cast along the bottom of the title, the ones in front lower and larger
  $('cast').innerHTML = CHARACTERS.map((c, i) => { const n = CHARACTERS.length, u = (i + 0.5) / n, back = i % 2; return `<img alt="${c.name}" src="${kartShots.get(c.id) || ''}" style="left:calc(${(u * 100).toFixed(1)}% - ${back ? 7.5 : 9} * var(--u));width:calc(${back ? 15 : 18} * var(--u));bottom:calc(${back ? 3.2 : -1.6} * var(--u));z-index:${back ? 0 : 1}">`; }).join('');
  nav.onFocus = menuFocus;
  hud = new Hud(portraits);
  tuner = new Tuner({ courses: COURSES, onCourse: (i) => startRace(i), onRestart: () => startRace(state.courseIdx, true) });
  buildCharGrid();
  refreshSetup();
  updatePadStatus(input.firstPad()?.id || '');
  input.bindTouch($('touch'));
  // settings sliders
  const sm = $('set-music'), ss = $('set-sfx'), se = $('set-sens');
  sm.value = settings.music; ss.value = settings.sfx; se.value = settings.sens;
  const vol = () => { settings.music = Number(sm.value); settings.sfx = Number(ss.value); audio.setVolumes(settings.music, settings.sfx); saveSettings(); };
  sm.addEventListener('input', vol); ss.addEventListener('input', vol);
  se.addEventListener('input', () => { settings.sens = Number(se.value); hands.interp.opts.sensitivity = settings.sens; vrInput.sens = settings.sens; saveSettings(); });
  for (const b of document.querySelectorAll('[data-group="quality"] [data-val]')) b.classList.toggle('on', b.dataset.val === renderer.qname);
  addEventListener('pointerdown', () => audio.unlock(), { once: false });
  // VR: the cockpit (needs the portraits for the result panels) and the session hooks
  for (const [id, url] of portraits) { const im = new Image(); im.src = url; portraitImgs.set(id, im); }
  cockpit = new VRCockpit({ camera, renderer, vrInput, portraits });
  vrInput.sens = settings.sens;
  xr.onStart = () => {
    cockpit.takeCamera();
    hud?.show(false);
    $('touch').classList.remove('show');
    if (state.race && state.me && state.control === 'vr') { cockpit.attach(state.world.scene); cockpit.setKart(state.me, settings.vrView); }
    cockpit.needCenter = 3;
  };
  xr.onEnd = () => {
    cockpit.releaseCamera();
    cockpit.closeMenu();
    renderer.setQuality(settings.quality);
    // back to the title — also when a race was still loading (it would start with no way to drive it)
    if (state.screen !== 's-title' && !state.goingTitle) { toast('VR を おわりました'); goTitle(); }
  };
  xr.onBlur = () => { if (state.inRace && !state.paused && state.race && state.race.phase !== 'done') pause(true); };
  xr.ready.then((ok) => {
    const card = $('ctl-vr-card');
    card.classList.toggle('na', !ok);
    $('vr-status').textContent = ok ? 'この 端末で つかえます' : 'この ブラウザでは つかえません';
    $('vr-status').classList.toggle('ok', ok);
  });
  for (const b of document.querySelectorAll('[data-group="vrView"] [data-val], [data-group="vrVignette"] [data-val]')) {
    const grp = b.closest('[data-group]').dataset.group;
    b.classList.toggle('on', b.dataset.val === settings[grp]);
  }
  renderer.r.setAnimationLoop(frame);

  if (params.has('course')) {
    // test / direct link: ?course=1..8 starts a free race at once
    settings.mode = 'free';
    startRace(Math.max(0, Math.min(COURSES.length - 1, Number(params.get('course')) - 1)));
    DD.ready = true;
  } else {
    goTitle();
    const sc = params.get('screen');
    if (sc) { const open = () => (state.screen === 's-title' ? go(sc) : setTimeout(open, 100)); open(); }
  }
}

// ---------------------------------------------------------------------------------------------
// test hooks
DD.debug = {
  state() {
    const r = state.race, me = state.me;
    const info = renderer.r.info;
    return {
      screen: state.screen, phase: r?.phase, fps: Math.round(state.fps), quality: renderer.qname,
      drawCalls: info.render.calls, triangles: info.render.triangles,
      raceTime: r?.raceTime, course: state.courseIdx,
      me: me && { place: me.place, lap: me.lap, raceDist: me.raceDist, speed: me.speed, finished: me.finished, item: me.item, x: me.pos.x, y: me.pos.y, z: me.pos.z, offroad: me.offroad },
      karts: r?.karts.map((k) => ({ id: k.char.id, place: k.place, lap: k.lap, dist: +k.raceDist.toFixed(1), finished: k.finished, time: k.finishTime, respawns: k.respawns || 0 })),
      errors: DD.errors.length,
    };
  },
  // run the physics without rendering (fast-forward). returns the state afterwards
  simulate(seconds, step = 1 / 60) {
    const r = state.race; if (!r) return null;
    r.skipIntro();
    const ctl = new Map();
    for (let t = 0; t < seconds; t += step) {
      if (state.me) ctl.set(state.me, { steer: 0, throttle: 1, brake: 0 });
      r.step(step, ctl);
      if (r.phase === 'done') break;
    }
    r.frame(0.016);
    if (state.me && raceCam.mode === 'chase') raceCam.snap(state.me); // (the camera did not see the way there)
    return this.state();
  },
  skipIntro() { state.race?.skipIntro(); },
  // tests and design work: put an item in your slot (or the second), set any kart state, hold the race still
  give(id, slot = 1, count) {
    const k = state.me; if (!k || !ITEMS[id]) return false;
    const n = count ?? (id.startsWith('triple') ? 3 : 1);
    if (slot === 2) { k.item2 = id; k.item2Count = n; } else { k.roulette = 0; k.item = id; k.itemCount = n; }
    return true;
  },
  setKart(st, k = state.me) { if (k) for (const [key, v] of Object.entries(st)) { if (v && typeof v === 'object' && !Array.isArray(v) && k[key]) Object.assign(k[key], v); else k[key] = v; } return !!k; },
  freeze(on = true) { state.frozen = on; },
  hazards: () => state.world?.hazards || [],
  emit(type, d = {}) { onRaceEvent(type, { kart: state.me, ...d }); },
  gpFinal(totals) { const cup = CUPS.find((c) => c.courses.includes(state.courseIdx)) || CUPS[0]; state.gp = { cup, index: cup.courses.length - 1, totals: new Map(Object.entries({ ...Object.fromEntries(state.race.standings().map((k, i) => [k.char.id, 53 - i * 7])), ...totals })), results: [], roster: null }; state.inRace = false; showGPFinal(); },
  hud(on) { hud?.show(on); },
  // fast-forward the cameras (title cuts, course intro, chase) and record frames where the lens is inside a
  // scenery object (bounding spheres of every mesh / instance outside the road and the race)
  sceneryProbe(seconds = 30, dt = 1 / 30) {
    const r = state.race; if (!r) return null;
    const spheres = [];
    const m = new THREE.Matrix4(), w = new THREE.Matrix4(), c = new THREE.Vector3(), sc = new THREE.Vector3(), q = new THREE.Quaternion();
    state.world.scene.updateMatrixWorld(true);
    state.world.scene.traverse((o) => {
      if (!o.isMesh || o.name === 'sky') return;
      for (let p = o; p; p = p.parent) if (p.name === 'track' || p.name === 'race' || p.name === 'vr-rig') return;
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const bs = g.boundingSphere;
      const add = (mat) => {
        w.copy(o.matrixWorld).multiply(mat); w.decompose(c, q, sc);
        const rad = bs.radius * Math.max(sc.x, sc.y, sc.z);
        if (rad > 60) return; // floors and sky-sized things
        const ctr = bs.center.clone().applyMatrix4(w);
        spheres.push([ctr.x, ctr.y, ctr.z, rad, o.name || o.parent?.name || g.type, o]);
      };
      if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); add(m); } else add(m.identity());
    });
    const hits = [];
    const ray = new THREE.Raycaster();
    const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((a) => new THREE.Vector3(...a));
    const me = state.me, ctl = new Map(me ? [[me, { steer: 0, throttle: 1 }]] : []);
    for (let t = 0; t < seconds; t += dt) {
      r.step(dt, ctl); r.frame(dt);
      const mode = me ? (r.phase === 'intro' ? 'intro' : me.finished ? 'finish' : 'chase') : 'attract';
      raceCam.update(dt, r, me || r.karts[0], mode);
      const p = camera.position;
      const cand = new Set();
      for (const sp of spheres) if (Math.hypot(p.x - sp[0], p.y - sp[1], p.z - sp[2]) < sp[3]) cand.add(sp[5]);
      for (const o of cand) {
        // inside = most rays from the lens meet the inside (a back face) of this object first
        let inside = 0;
        for (const dir of DIRS) {
          ray.set(p, dir); ray.far = 80;
          const mats = Array.isArray(o.material) ? o.material : [o.material], sides = mats.map((mm) => mm.side);
          mats.forEach((mm) => { mm.side = THREE.DoubleSide; });
          const hit = ray.intersectObject(o, false)[0];
          mats.forEach((mm, i) => { mm.side = sides[i]; });
          if (hit && hit.face) {
            const n = hit.face.normal.clone().transformDirection(o.matrixWorld);
            if (n.dot(dir) > 0) inside++;
          }
        }
        if (inside >= 4) { hits.push([+t.toFixed(2), mode, o.name || o.parent?.name || o.geometry.type, inside]); break; }
      }
    }
    return { spheres: spheres.length, frames: Math.round(seconds / dt), hits };
  },
  // judder: run n display frames of dt (e.g. 1/144 with a little timing noise) through the real per-frame path
  // (physics stepping + camera) and measure how unevenly your kart moves across the screen (px, RMS of the
  // frame-to-frame change in its screen velocity)
  judderProbe(n = 240, dt = 1 / 144, noise = 0.0007) {
    const r = state.race, me = state.me; if (!r || !me) return null;
    r.skipIntro();
    const v = new THREE.Vector3(), pts = [];
    const H = 720, W = 1280;
    for (let i = 0; i < n; i++) {
      const d = dt + (Math.sin(i * 12.9898) * 43758.5453 % 1) * noise;
      stepRace(r, Math.max(0.001, d), new Map([[me, { steer: 0, throttle: 1 }]]));
      r.frame(d);
      raceCam.update(d, r, me, r.phase === 'intro' ? 'intro' : 'chase');
      camera.updateMatrixWorld(); camera.aspect = W / H; camera.updateProjectionMatrix();
      v.copy(me.pos); v.y += 1; v.project(camera);
      if (r.phase === 'race') pts.push([(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]);
    }
    let s2 = 0, k = 0;
    for (let i = 2; i < pts.length; i++) {
      const ax = pts[i][0] - 2 * pts[i - 1][0] + pts[i - 2][0], ay = pts[i][1] - 2 * pts[i - 1][1] + pts[i - 2][1];
      s2 += ax * ax + ay * ay; k++;
    }
    return { frames: pts.length, judderPx: +Math.sqrt(s2 / Math.max(1, k)).toFixed(3) };
  },
  // drive your kart with ctlFn(t) for n frames of dt (physics + chase camera, no rendering) and record
  // [t, kart heading, camera yaw, slip angle, speed, drifting, lateral offset d, half width]
  steerProbe(n, dt, ctlFn) {
    const r = state.race, me = state.me; if (!r || !me) return null;
    const ctl = { steer: 0, throttle: 1, brake: 0, drift: false, item: false }, map = new Map([[me, ctl]]);
    const fwd = new THREE.Vector3(), out = [];
    for (let i = 0; i < n; i++) {
      Object.assign(ctl, ctlFn(i * dt));
      stepRace(r, dt, map); r.frame(dt);
      raceCam.update(dt, r, me, r.phase === 'intro' ? 'intro' : 'chase');
      camera.getWorldDirection(fwd);
      const vh = Math.atan2(me.vel.x, me.vel.z);
      let slip = vh - me.heading; while (slip > Math.PI) slip -= 2 * Math.PI; while (slip < -Math.PI) slip += 2 * Math.PI;
      out.push([+(i * dt).toFixed(3), me.heading, Math.atan2(fwd.x, fwd.z), slip, me.speed, me.drift.active ? 1 : 0, me.loc.d, me.loc.hw]);
    }
    return out;
  },
  // render n frames at a fixed time step and return each as a PNG data URL (flicker analysis in tests)
  captureFrames(n = 60, dt = 1 / 60, onFrame = null, keep = () => true) {
    renderer.r.setAnimationLoop(null);
    const out = [];
    try {
      for (let i = 0; i < n; i++) {
        onFrame?.(i);
        elapsed += dt;
        tick(dt, dt);
        if (keep(i)) out.push(renderer.r.domElement.toDataURL('image/png'));
      }
    } finally { last = performance.now(); renderer.r.setAnimationLoop(frame); }
    return out;
  },
  // fast-forward frame by frame (physics + camera, no rendering) and record moments that can make the screen
  // flicker: glow motes or particles right in front of the lens, karts touching the camera, the camera outside the walls
  probe(seconds = 30, dt = 1 / 60) {
    const r = state.race, me = state.me; if (!r || !me) return null;
    r.skipIntro();
    const motes = [];
    state.world.scene.traverse((o) => { if (o.isPoints && o.geometry.attributes.phase) motes.push(o); });
    const loc = {}, ctl = new Map([[me, { steer: 0, throttle: 1 }]]);
    const rec = { frames: 0, moteNear: [], partNear: [], kartNear: [], outside: [] };
    const cam = camera.position;
    const near = (arr, n, lim) => { let best = Infinity; for (let i = 0; i < n; i++) { const d = Math.hypot(arr[i * 3] - cam.x, arr[i * 3 + 1] - cam.y, arr[i * 3 + 2] - cam.z); if (d < best) best = d; } return best < lim ? best : null; };
    let hint = -1;
    for (let t = 0; t < seconds; t += dt) {
      r.step(dt, ctl); r.frame(dt);
      raceCam.update(dt, r, me, r.phase === 'intro' ? 'intro' : me.finished ? 'finish' : 'chase');
      r.cameraCull(cam);
      state.world.update(dt, elapsed + t, camera, me.pos);
      rec.frames++;
      if (r.phase !== 'race') continue;
      const tt = +r.raceTime.toFixed(2);
      for (const m of motes) {
        const d = near(m.geometry.attributes.position.array, m.geometry.attributes.position.count, 4.5);
        if (d !== null) { rec.moteNear.push([tt, +d.toFixed(2)]); break; }
      }
      for (const P of [r.parts.add, r.parts.soft]) { const d = near(P.pos, P.alive, 2.5); if (d !== null) { rec.partNear.push([tt, +d.toFixed(2)]); break; } }
      for (const k of r.karts) if (k !== me && !k.camHide && Math.hypot(k.pos.x - cam.x, k.pos.y + 0.9 - cam.y, k.pos.z - cam.z) < 2.0) { rec.kartNear.push([tt, k.char.id]); break; }
      const L = r.track.locate(cam, hint, loc); hint = L.i;
      if (Math.abs(L.d) > L.wall) rec.outside.push([tt, +(Math.abs(L.d) - L.wall).toFixed(2)]);
      if (r.phase === 'done') break;
    }
    return rec;
  },
  // park the camera on the course: f = lap fraction 0…1, d = lateral offset, h = height, back = metres behind,
  // look = metres ahead to look at. view(null) returns to the race camera.
  view(f, { d = 0, h = 5, back = 12, look = 25, fov = 68, showHud = false } = {}) {
    if (f === null) { state.freeCam = null; hud?.show(state.inRace); return; }
    const tr = state.race.track, p = f * tr.N;
    const pos = tr.pointAt(p - back / tr.step, d); pos.y += h;
    const lk = tr.pointAt(p + look / tr.step, 0); lk.y += 1.5;
    state.freeCam = { pos, look: lk, fov };
    hud?.show(showHud);
    return { pos: pos.toArray(), look: lk.toArray() };
  },
  // raw camera placement in world coordinates
  camAt(pos, look, fov = 60) { state.freeCam = { pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look), fov }; hud?.show(false); },
  startRace(idx) { startRace(idx); },
  vrGP(cup) { settings.cup = cup; startGP(); },
  go, act, showResults: () => showResults(),
  hands, input, audio, renderer, xr, vrInput, get cockpit() { return cockpit; },
  get race() { return state.race; },
  get raceCam() { return raceCam; },
  get charPreview() { return charPreview; },
  get hudObj() { return hud; }, fx2d, settings, records,
  tune: { TUNE, setTune, tuneText, applyTuneText, resetTune, get panel() { return tuner; } },
  setControl(c) { state.control = c; },
};

boot().catch((e) => {
  reportError(e);
  const f = $('fatal');
  f.style.display = 'flex';
  f.innerHTML = `<div><h2>はじめられませんでした</h2><p>WebGL に 対応した ブラウザ（Chrome・Edge・Safari・Firefox の 最新版）で 開いてください。</p><pre style="white-space:pre-wrap;opacity:.7">${String(e && e.message || e)}</pre></div>`;
});
