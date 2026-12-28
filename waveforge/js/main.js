// js/main.js — WAVEFORGE: builds every module and runs the game's states.
//   title (DOM page) → lobby (forge world + VR menus) → loading → (lesson →) playing ⇄ paused → results → lobby
//   a fall on normal and above: playing → fallen → playing (from a little earlier) or results
// See docs/DESIGN.md §4. window.WF is the handle the tests use (§6).
import * as THREE from 'three';
import { DEFAULT_EYE_HEIGHT, PALETTES } from './core/constants.js';
import { Settings } from './core/settings.js';
import { loadoutKey, normalizeLoadout } from './core/weapons.js';
import { hashString } from './core/rng.js';
import { resolveQuality } from './gfx/common.js';
import { createEnvironment, envById, LOBBY_ENV_ID, STAGE_ENVIRONMENTS } from './env/index.js';
import { XRRig } from './xr/rig.js';
import { AudioEngine } from './audio/engine.js';
import { Library } from './store/library.js';
import { DomUI } from './ui/dom.js';
import { Menus } from './ui/menus.js';
import { generateChart } from './chart/generate.js';
import { WeaponKinematics } from './game/kinematics.js';
import { GameSession } from './game/session.js';
import { Bot } from './game/bot.js';
import { Feedback } from './game/feedback.js';
import { PointerPlayer } from './game/pointer.js';
import { Lesson, unseenWeapons, markSeen } from './game/lesson.js';
import { Calibration, CAL_TAPS, fmtMs, appliedOffset } from './audio/calibration.js';
import { TimingCollector, decideSongCorrection, recordRun, suggestGlobal, shiftForGlobal, offsetSettings } from './game/autotiming.js';
import { NoteViews } from './game/view/notes.js';
import { WeaponViews } from './game/view/weapons.js';
import { Hud } from './game/view/hud.js';
import { Track } from './game/view/track.js';
import { Guide } from './game/view/guide.js';

const query = new URLSearchParams(location.search);
const corner = document.getElementById('corner'), pager = document.getElementById('pager');   // the window's buttons (PC, phone)
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The handle for tests and the console. */
const WF = (window.WF = { ready: false, state: 'boot', errors: [], frames: 0 });
function report(where, e) {
  const text = `${where}: ${e && e.message ? e.message : e}`;
  if (WF.errors.length < 60) WF.errors.push(text);
  console.error(`[waveforge] ${text}`, e);
}
addEventListener('error', (e) => report('error', e.error || e.message));
addEventListener('unhandledrejection', (e) => report('unhandled', e.reason));

// ------------------------------------------------------------------------------------------------------------
// modules
// ------------------------------------------------------------------------------------------------------------
const settings = new Settings();
const quality = resolveQuality(settings.get('quality'));
const rig = new XRRig({ container: document.getElementById('stage'), settings, quality });
// the engine sees audioOffsetMs = the global setting + the playing song's own learned offset (js/game/autotiming.js)
const audioSettings = offsetSettings(settings);
const audio = new AudioEngine({ settings: audioSettings });
const timingStats = new TimingCollector();
const library = new Library({ audio });
const dom = new DomUI({ root: document.getElementById('page'), library, settings, audio });
const kinematics = new WeaponKinematics();
const feedback = new Feedback({ audio, rig, settings });

let palette = PALETTES.ember;
const stage = new THREE.Group();
stage.name = 'stage';
rig.scene.add(stage);
const track = new Track({ palette, eyeHeight: DEFAULT_EYE_HEIGHT });
const hud = new Hud({ palette });
const notesView = new NoteViews({ palette, quality, noteShape: settings.get('noteShape') });
const weaponsView = new WeaponViews({ rig, palette, quality });
const guide = new Guide({ weapons: weaponsView, palette });
stage.add(track.group, notesView.group, hud.group, weaponsView.group, guide.group);
hud.setVisible(false);
const menus = new Menus({ rig, audio, library, settings });
rig.scene.add(menus.group);
menus.hide();

/** @type {import('./core/types.js').Environment | null} */
let env = null;
let envBusy = Promise.resolve();

// ------------------------------------------------------------------------------------------------------------
// state
// ------------------------------------------------------------------------------------------------------------
let state = 'boot';
// no song analysis starts while a run is loaded or played (a running one finishes; the rest wait)
const RUN_STATES = new Set(['loading', 'lesson', 'fallen', 'playing', 'paused', 'resuming', 'ending']);
const setState = (s) => { state = s; WF.state = s; library.setHold(RUN_STATES.has(s)); showCorner(); };
let autoplay = query.has('autoplay');
/** The page's 「お手本を見る」: one song played by the bot, then the lobby. */
let demo = false;
/** The song being played: { song, opts, analysis, buffer, chart, envId } */
let run = null;
/** @type {GameSession | null} */
let session = null;
/** @type {Bot | null} */
let bot = null;
/** @type {PointerPlayer | null} the mouse or the finger as both hands (window play without the bot) */
let pointer = null;
/** @type {Lesson | null} */
let lesson = null;
/** The weapons of the lesson's ghost, and what comes after the lesson. */
const ghostKin = new WeaponKinematics();
let afterLesson = null;
let sessionOffs = [];
/** Song time of the picture being built (display time, see stepPlay). The session and the views run on it. */
let lastSongTime = 0;
/** Display lead (s) used in the last frame: lastSongTime − audio.songTime while playing. */
let displayLead = 0;
let countShown = 0;
/** Song time at which the music comes in (0, or where the player goes on after a fall). */
let countTo = 0;
let resumeLeft = 0;
let eyeHeight = DEFAULT_EYE_HEIGHT;
const hold = [0, 0];

// timers that run on game frames (they stop with the loop, e.g. while the headset is off)
const timers = [];
const after = (seconds, fn) => { timers.push({ t: seconds, fn }); };
function runTimers(dt) {
  for (let i = timers.length - 1; i >= 0; i--) {
    timers[i].t -= dt;
    if (timers[i].t <= 0) { const { fn } = timers[i]; timers.splice(i, 1); try { fn(); } catch (e) { report('timer', e); } }
  }
}
const clearTimers = () => { timers.length = 0; };

// ------------------------------------------------------------------------------------------------------------
// colours, worlds, weapons
// ------------------------------------------------------------------------------------------------------------
function paletteFor(envId) {
  const key = settings.get('palette');
  if (key !== 'env' && PALETTES[key]) return PALETTES[key];
  const def = envById(envId);
  return def ? def.palette : PALETTES.ember;
}

function applyPalette(p) {
  palette = p;
  for (const v of [track, hud, notesView, weaponsView, guide]) { try { v.setPalette(p); } catch (e) { report('setPalette', e); } }
  if (env) { try { env.setPalette(p); } catch (e) { report('env.setPalette', e); } }
}

/** Replace the world (one at a time; the old one is freed first to keep memory low on the headset). */
function switchEnv(id) {
  envBusy = envBusy.then(async () => {
    if (env && env.id === id) { showWorld(); return; }
    if (env) { rig.scene.remove(env.group); try { env.dispose(); } catch (e) { report('env.dispose', e); } env = null; }
    try {
      env = await createEnvironment(id, { renderer: rig.renderer, quality, palette: paletteFor(id) });
      showWorld();
      rig.scene.add(env.group);
    } catch (e) { report(`world ${id}`, e); }
  });
  return envBusy;
}

/** In passthrough (MR) the room is the world: ours stays hidden. */
function showWorld() {
  if (env) env.group.visible = rig.mode !== 'ar';
}

function setLoadout(loadout, inRun = false) {
  const l = normalizeLoadout(loadout);
  kinematics.setLoadout(l);
  kinematics.reset();
  // on a desktop the weapon would lie along the mouse ray and hide the menu: empty hands in the lobby there
  weaponsView.setLoadout(rig.mode === 'desktop' && !inRun ? null : l);
  track.setLoadout(l);
  feedback.setLoadout(l);
}

function stageEnvFor(song, wanted) {
  if (wanted && wanted !== 'auto' && envById(wanted) && !envById(wanted).lobby) return wanted;
  if (song.env && envById(song.env) && !envById(song.env).lobby) return song.env;
  return STAGE_ENVIRONMENTS[hashString(song.id) % STAGE_ENVIRONMENTS.length].id;
}

function measureEyeHeight() {
  if (settings.get('heightMode') === 'manual') return clamp(settings.get('eyeHeightCm') / 100, 1.0, 2.0);
  const y = rig.head.position.y;
  if ((rig.mode === 'vr' || rig.mode === 'ar') && y > 0.9 && y < 2.15) return y;
  return DEFAULT_EYE_HEIGHT;
}

// ------------------------------------------------------------------------------------------------------------
// what the worlds and the track get every frame
// ------------------------------------------------------------------------------------------------------------
/** @type {import('./core/types.js').EnvFrame} */
const frame = { time: 0, playing: false, songTime: 0, beat: 0, beatPulse: 0, bass: 0, mid: 0, treble: 0, level: 0, energy: 0.2, intensity: 0 };
let beatIndex = 0;
let sectionIndex = 0;
let lobbyBeat = -1;

/** Beats since the start of the song as a float, from the analysis' beat times. */
function beatAt(beats, t) {
  const n = beats.length;
  if (n < 2) return t * 2;
  if (t <= beats[0]) return (t - beats[0]) / (beats[1] - beats[0]);
  if (t >= beats[n - 1]) return n - 1 + (t - beats[n - 1]) / (beats[n - 1] - beats[n - 2]);
  if (beatIndex > n - 2 || beats[beatIndex] > t) beatIndex = 0;
  while (beatIndex < n - 2 && beats[beatIndex + 1] <= t) beatIndex++;
  return beatIndex + (t - beats[beatIndex]) / (beats[beatIndex + 1] - beats[beatIndex]);
}

function sectionEnergyAt(sections, t) {
  if (!sections || !sections.length) return 0.6;
  if (sectionIndex >= sections.length || sections[sectionIndex].t0 > t) sectionIndex = 0;
  while (sectionIndex < sections.length - 1 && sections[sectionIndex].t1 <= t) sectionIndex++;
  return sections[sectionIndex].energy;
}

function updateFrame(dt) {
  frame.time += dt;
  const b = audio.bands();
  frame.bass = b.bass; frame.mid = b.mid; frame.treble = b.treble; frame.level = b.level;
  const inRun = session && run && (state === 'playing' || state === 'lesson' || state === 'paused' || state === 'resuming' || state === 'ending');
  frame.playing = state === 'playing' || state === 'lesson';
  if (inRun) {
    frame.songTime = lastSongTime;
    frame.beat = beatAt(run.analysis.beats, lastSongTime);
    const target = sectionEnergyAt(run.analysis.sections, Math.max(0, lastSongTime));
    frame.energy += (target - frame.energy) * Math.min(1, dt * 2);
    const want = clamp((session.score.multiplier - 1) / 3 * 0.7 + Math.min(session.score.combo, 100) / 100 * 0.3, 0, 1);
    frame.intensity += (want - frame.intensity) * Math.min(1, dt * 1.5);
  } else {
    // the lobby breathes at a steady 100 BPM
    frame.songTime = 0;
    frame.beat = frame.time * 100 / 60;
    frame.energy += (0.25 - frame.energy) * Math.min(1, dt);
    frame.intensity += (0 - frame.intensity) * Math.min(1, dt);
    const bi = Math.floor(frame.beat);
    if (bi !== lobbyBeat) { lobbyBeat = bi; if (env) env.onEvent({ type: 'beat', downbeat: bi % 4 === 0 }); }
  }
  const phase = frame.beat - Math.floor(frame.beat);
  frame.beatPulse = Math.exp(-phase * 5);
}

// ------------------------------------------------------------------------------------------------------------
// title ⇄ lobby
// ------------------------------------------------------------------------------------------------------------
async function enter(mode, asDemo = false) {
  demo = !!asDemo;
  try { await audio.unlock(); } catch (e) { report('audio.unlock', e); }
  try { await rig.enter(mode); } catch (e) { dom.toast((e && e.message) || 'VR を始められませんでした'); }
}

async function toLobby() {
  endCalib();
  endRun();
  if (state === 'results' || state === 'paused') { demo = false; autoplay = query.has('autoplay'); }   // the demo is one song
  setState('lobby');
  hud.setVisible(false);
  track.setVisible(true);
  await switchEnv(LOBBY_ENV_ID);
  applyPalette(paletteFor(LOBBY_ENV_ID));
  setLoadout(settings.get('loadout'));
  menus.show('songs');
}

function toTitle() {
  endCalib();
  endRun();
  clearTimers();
  audio.stop();
  audio.stopPreview();
  menus.hide();
  weaponsView.setLoadout(null);
  setState('title');
  dom.setVisible(true);
  switchEnv(LOBBY_ENV_ID).then(() => applyPalette(paletteFor(LOBBY_ENV_ID)));
}

// ------------------------------------------------------------------------------------------------------------
// a run
// ------------------------------------------------------------------------------------------------------------
function makeChart() {
  const { song, opts, analysis } = run;
  run.chart = generateChart(analysis, {
    difficulty: opts.difficulty,
    loadout: opts.loadout,
    // the content hash for uploads: the same audio file always gets the same chart, whatever its upload id
    seed: `${song.contentHash || song.id}|${opts.difficulty}|${loadoutKey(opts.loadout)}`,
    walls: settings.get('walls') && !usesPointer(),   // a cursor cannot step aside
    mines: settings.get('mines'),
    repeats: settings.get('chartRepeats'),
    dynamics: settings.get('chartDynamics'),
  });
}

/** Is the player's cursor the weapon (in the window, and no bot)? */
function usesPointer() { return rig.mode === 'desktop' && !autoplay; }
const playedWith = () => (rig.mode !== 'desktop' ? 'vr' : rig.desktop && rig.desktop.touch ? 'touch' : 'mouse');

/**
 * Load a song and start it. opts: { songId, difficulty, loadout, envId, lesson }
 * lesson: 'first' = weapons held for the first time are taught before the song · 'only' = the lesson, then the lobby
 */
async function startSong(opts) {
  if (state === 'loading') return;
  const song = library.get(opts.songId);
  if (!song || song.status !== 'ready') { menus.show('message', { title: 'この曲はまだ遊べません', text: '解析が終わるまでお待ちください。' }); return; }
  endRun();
  setState('loading');
  audio.stopPreview();
  const loadout = normalizeLoadout(opts.loadout || settings.get('loadout'));
  const difficulty = opts.difficulty || settings.get('difficulty');
  menus.show('loading', { title: song.title, sub: song.artist || '' });
  try {
    menus.setProgress(0.1, '曲を読みこんでいます');
    const [data, analysis] = await Promise.all([library.getAudioData(song.id), library.getAnalysis(song.id)]);
    menus.setProgress(0.4, '音声を展開しています');
    const buffer = await audio.decode(data);
    menus.setProgress(0.7, '譜面を鍛えています');
    run = { song, opts: { songId: song.id, difficulty, loadout, envId: opts.envId || 'auto' }, analysis, buffer, chart: null, envId: null };
    makeChart();
    run.envId = rig.mode === 'ar' ? LOBBY_ENV_ID : stageEnvFor(song, run.opts.envId);
    menus.setProgress(0.85, '世界をひらいています');
    await switchEnv(run.envId);
    applyPalette(paletteFor(run.envId));
    menus.setProgress(1, '');
    if (state !== 'loading') return; // left VR while loading
    menus.hide();
    const l = run.opts.loadout, todo = opts.lesson === 'only' ? unseenWeapons(l, null, 'vr') : opts.lesson === 'first' && !autoplay ? unseenWeapons(l, settings.get('hintsSeen'), playedWith()) : [];
    if (todo.length) beginLesson(todo, opts.lesson === 'only' ? () => toLobby() : beginRun); else beginRun();
  } catch (e) {
    report('startSong', e);
    run = null;
    setState('lobby');
    await switchEnv(LOBBY_ENV_ID);
    menus.show('message', { title: '曲を始められませんでした', text: (e && e.message) || String(e) });
  }
}

function firstTime(chart) {
  let t = chart.duration;
  if (chart.notes.length) t = Math.min(t, chart.notes[0].t);
  if (chart.beads.length) t = Math.min(t, chart.beads[0].t);
  if (chart.walls.length) t = Math.min(t, chart.walls[0].t);
  return t;
}

function beginRun() {
  const { chart, song } = run;
  const speedScale = settings.get('speedScale');
  eyeHeight = measureEyeHeight();
  setLoadout(chart.loadout, true);
  track.setEyeHeight(eyeHeight);
  track.setVisible(true);
  session = new GameSession({ chart, eyeHeight, speedScale, noFail: settings.get('noFail'), noteShape: settings.get('noteShape') });
  WF.session = session;
  notesView.clear();
  notesView.bind(session);
  weaponsView.bind(session);
  hud.bind(session);
  feedback.setAutoplay(autoplay);
  feedback.setAnalysis(run.analysis);   // the song's key for the tuned hit layer
  feedback.onMilestone = () => { if (env) env.onEvent({ type: 'combo', value: 8 }); };   // combo milestone: the world swells
  feedback.bind(session);
  sessionOffs = [
    session.on('cue', (c) => { if (env) env.onEvent(c); }),
    session.on('hit', (h) => { if (env) env.onEvent({ type: 'hit', hand: h.hand }); }),
    session.on('miss', () => { if (env) env.onEvent({ type: 'miss' }); }),
    session.on('multiplier', (m) => { if (m.up && env) env.onEvent({ type: 'combo', value: m.value }); }),
    session.on('fail', onFail),
    session.on('finish', onFinish),
    timingStats.bind(session),
  ];
  run.songOffsetMs = library.timingOffset(song.id);
  audioSettings.setExtraMs(run.songOffsetMs);
  pointer = usesPointer() ? new PointerPlayer({ session, loadout: chart.loadout, eyeHeight, bladeTiltDeg: settings.get('bladeTiltDeg') }) : null;
  bot = autoplay ? new Bot({ chart, eyeHeight, speedScale, bladeTiltDeg: settings.get('bladeTiltDeg'), noteShape: settings.get('noteShape') }) : null;
  hud.setVisible(true);
  hud.setBare(false);
  hud.showBanner(song.title, demo ? 'お手本' : song.artist || '', 2.6);
  // enough run-up for the first note to fly its whole way
  const delay = Math.max(2.6, chart.lead / speedScale + 0.8 - firstTime(chart));
  audio.setSong(run.buffer);
  audio.play({ from: 0, delay });
  lastSongTime = -delay - audio.soundDelay;
  countShown = 4; countTo = 0;
  beatIndex = 0; sectionIndex = 0;
  hold[0] = hold[1] = 0;
  if (env) env.onEvent({ type: 'start' });
  setState('playing');
}

// ------------------------------------------------------------------------------------------------------------
// the first lesson (js/game/lesson.js): slow notes on the bars of the chosen song, a ghost shows the movement
// ------------------------------------------------------------------------------------------------------------
function beginLesson(weapons, then) {
  const how = playedWith(), loadout = run.opts.loadout, bladeTiltDeg = settings.get('bladeTiltDeg'), noteShape = settings.get('noteShape');
  afterLesson = then;
  eyeHeight = measureEyeHeight();
  setLoadout(loadout, true);
  track.setEyeHeight(eyeHeight);
  track.setVisible(true);
  lesson = new Lesson({ analysis: run.analysis, loadout, weapons, how, eyeHeight, bladeTiltDeg, noteShape });
  WF.lesson = lesson;
  session = new GameSession({ chart: lesson.chart, eyeHeight, noFail: true, noteShape });
  WF.session = session;
  for (const v of [notesView, weaponsView, hud]) v.bind(session);
  notesView.clear();
  feedback.setAutoplay(false);
  feedback.setAnalysis(run.analysis);
  feedback.bind(session);
  lesson.bind(session);
  sessionOffs = [session.on('hit', (h) => { if (env) env.onEvent({ type: 'hit', hand: h.hand }); }), () => lesson && lesson.dispose()];
  ghostKin.setLoadout(loadout);
  guide.setLoadout(loadout, bladeTiltDeg);
  lesson.on('say', ({ text, tone }) => guide.say({ text, tone }, eyeHeight));
  lesson.on('turn', ({ who }) => guide.say({ who }, eyeHeight));
  lesson.on('steps', ({ done, total }) => guide.say({ done, total, ...(done >= total ? { who: '' } : null) }, eyeHeight));
  lesson.on('done', () => endLesson());
  const guns = loadout.left === 'blaster' || loadout.right === 'blaster';
  guide.say({ text: '', tone: 'say', done: 0, total: 0, who: '', hint: how === 'vr' ? 'B か Y で、とばす' : how === 'mouse' ? 'Esc で、とばす' : '' }, eyeHeight, guns);
  pointer = usesPointer() ? new PointerPlayer({ session, loadout, eyeHeight, bladeTiltDeg }) : null;
  hud.setVisible(true);
  hud.setBare(true);
  hud.showBanner('');
  const { from } = lesson.grid, { delay } = lesson;
  audio.setSong(run.buffer);
  audio.play({ from, delay });
  lastSongTime = from - delay - audio.soundDelay;
  beatIndex = 0; sectionIndex = 0;
  setState('lesson');
}

/** The lesson is over, or the player has had enough of it: it will not come by itself again. */
function endLesson() {
  if (state !== 'lesson') return;
  const l = lesson, then = afterLesson;
  settings.set('hintsSeen', markSeen(settings.get('hintsSeen'), new Set(l.phrases.map((p) => p.weapon)), playedWith()));
  audio.stop();
  endRun();
  then();
}

function stepLesson(dt) {
  displayLead = rig.displayLead || 0;
  const now = audio.songTime + displayLead;
  lesson.update(now, dt);
  if (state !== 'lesson') return;
  if (lesson.bot) ghostKin.update(dt, lesson.bot.hands, tiltOpts);
  const shows = lesson.demoAt(now);
  hud.mute = weaponsView.mute = feedback.mute = shows;
  if (pointer) stepPointer(now, dt); else kinematics.update(dt, rig.hands, tiltOpts);
  session.update(now, dt, shows ? ghostKin : pointer ? pointer.kin : kinematics, rig.head);
  guide.updateGhosts(dt, lesson.bot, ghostKin, (h) => lesson.ghost(h, now));
  lastSongTime = now;
  if (rig.hands[0].bDown || (rig.mode !== 'desktop' && rig.hands[1].bDown)) endLesson();
}

/** The cursor as both hands: its colliders for the session, its poses for the eye. */
function stepPointer(now, dt) {
  pointer.update(now, dt, rig.desktop, rig.camera);
  kinematics.update(dt, pointer.hands, tiltOpts);
  rig.setOverride(0, pointer.hands[0]);
  rig.setOverride(1, pointer.hands[1]);
}

function endRun() {
  for (const off of sessionOffs) off();
  sessionOffs = [];
  if (session) {
    notesView.unbind(); weaponsView.unbind(); hud.unbind(); feedback.unbind();
  }
  notesView.group.visible = true;
  notesView.clear();
  audioSettings.setExtraMs(0);
  session = null;
  WF.session = null;
  bot = null;
  if (pointer) { pointer.dispose(); pointer = null; }
  if (lesson) { lesson = null; WF.lesson = null; guide.setLoadout(null); }
  guide.say(null);
  guide.updateFrames(null);
  hud.mute = weaponsView.mute = feedback.mute = false;
  rig.setOverride(0, null);
  rig.setOverride(1, null);
  hud.showCountdown(null);
  hud.setVisible(false);
}

function onFinish({ results }) {
  if (state !== 'playing') return;
  setState('ending');
  hud.showBanner(results.fullCombo ? 'FULL COMBO' : 'CLEAR', `${results.rank}　${(results.percent * 100).toFixed(1)} %`, 3);
  audio.sfx('clear');
  if (env) env.onEvent({ type: 'clear' });
  after(3.2, () => showResults(results));
}

/** The energy ran out: the song runs down, and the player can go on from a little earlier. */
function onFail() {
  if (state !== 'playing') return;
  setState('ending');
  audio.runDown(0.9);
  audio.sfx('fail');
  if (env) env.onEvent({ type: 'fail' });
  const at = Math.max(0, lastSongTime);
  after(1.15, () => {
    if (state !== 'ending' || !session) return;
    audio.stop();
    freeHands(true);
    setState('fallen');
    menus.show('fallen', { at, from: backPoint(at), duration: run.chart.duration, song: run.song, continues: session.continues });
  });
}

/** Where to go on after a fall at song time t: a bar start some nine seconds back, best the start of a part. */
function backPoint(t) {
  const a = run.analysis, lo = t - 14, hi = t - 7;
  if (hi <= 2) return 0;
  const bars = (a.downbeats || []).map((i) => a.beats[i]).filter((x) => x > lo && x < hi);
  const part = (a.sections || []).map((s) => s.t0).filter((x) => x > 2 && x > lo && x < hi).pop();
  const want = part !== undefined ? part : t - 9;
  return Math.max(0, bars.length ? bars.reduce((p, q) => (Math.abs(q - want) < Math.abs(p - want) ? q : p)) : hi);
}

/** On from the bar the fall screen showed, with fresh energy. The run is not recorded any more. */
function continueRun() {
  if (state !== 'fallen' || !session) return;
  const { from } = menus.data;
  menus.hide();
  freeHands(false);
  session.rewind(from - 0.05, 0.75);
  hud.revive();
  kinematics.reset();
  const delay = Math.max(2.4, session.lead + 0.5);
  audio.play({ from, delay });
  countTo = from; countShown = 4;
  lastSongTime = from - delay - audio.soundDelay;
  beatIndex = 0; sectionIndex = 0;
  hold[0] = hold[1] = 0;
  setState('playing');
}

/** Enough: the results of what was played. */
function giveUp() {
  if (state !== 'fallen' || !session) return;
  menus.hide();
  setState('ending');
  showResults(session.results());
}

async function showResults(results) {
  if (state !== 'ending' || !run) return;
  let saved = { newBest: false };
  try { if (!results.continues && !bot) saved = await library.saveResult(run.song.id, results); } catch (e) { report('saveResult', e); }
  let timing = null;   // (a cursor's timing says nothing about the ears)
  try { if (!pointer) timing = await learnTiming(); } catch (e) { report('timing', e); }
  audio.stop();
  endRun();
  if (rig.mode === 'desktop') weaponsView.setLoadout(null);   // not in front of the panel
  setState('results');
  // the results screen plays its own reveal sounds
  menus.show('results', { results, song: library.get(run.song.id) || run.song, newBest: !!saved.newBest, timing });
}

/**
 * After a run: summarise the measured timing errors and apply the per-song policy (js/game/autotiming.js). With
 * settings.autoTiming the song's offset moves now; otherwise the step is offered on the results screen. A qualifying
 * run is remembered for the global suggestion. Returns what the results screen shows (WF.lastTiming for tests).
 */
async function learnTiming() {
  const songId = run.song.id;
  const summary = timingStats.summary();
  const used = run.songOffsetMs || 0;
  const decision = decideSongCorrection({ summary, songOffsetMs: used, autoplay: !!autoplay || !!bot });
  const auto = !!settings.get('autoTiming');
  let applied = 0;
  if (decision.qualifies) {
    settings.set('timingRuns', recordRun(settings.get('timingRuns'), { songId, at: Date.now(), need: (Number(settings.get('audioOffsetMs')) || 0) + used + summary.median }));
    if (auto && decision.stepMs) { await library.setTimingOffset(songId, decision.newOffsetMs); applied = decision.stepMs; }
  }
  const timing = {
    songId, summary, decision, auto, applied, offsetMs: library.timingOffset(songId),
    suggestion: decision.reason === 'bot' ? null : suggestGlobal(settings.get('timingRuns'), Date.now(), settings.get('audioOffsetMs')),
  };
  WF.lastTiming = timing;
  return timing;
}

/** Results screen buttons: 「この曲を補正」 (auto off) and the global suggestion (one tap). */
async function onTimingAction({ action }) {
  const t = WF.lastTiming;
  if (!t || state !== 'results') return;
  if (action === 'song' && !t.applied && t.decision.stepMs) {
    await library.setTimingOffset(t.songId, t.decision.newOffsetMs);
    t.applied = t.decision.stepMs;
  } else if (action === 'global' && t.suggestion) {
    const g0 = Number(settings.get('audioOffsetMs')) || 0;
    settings.set('audioOffsetMs', clamp(g0 + t.suggestion.amountMs, -300, 300));
    const a = settings.get('audioOffsetMs') - g0;
    await library.mapTimingOffsets((v) => shiftForGlobal(v, a));   // the same lateness is not corrected twice
    t.globalApplied = a;
    t.suggestion = null;
  } else return;
  t.offsetMs = library.timingOffset(t.songId);
  menus.updateTiming(t);
}

/** A menu over the running stage: the hands go back to the player, no note stands in front of the panel (nor, on a flat screen, the weapon). */
function freeHands(free) {
  notesView.group.visible = !free;
  if (free) { rig.setOverride(0, null); rig.setOverride(1, null); }
  if (rig.mode === 'desktop' && run) weaponsView.setLoadout(free ? null : run.chart.loadout);
}

function pause() {
  if (state !== 'playing' && state !== 'resuming') return;
  audio.pause();
  freeHands(true);
  hud.showCountdown(null);
  setState('paused');
  menus.show('pause');
}

function resume() {
  if (state !== 'paused') return;
  menus.hide();
  freeHands(false);
  resumeLeft = 1.5;
  countShown = 4;
  setState('resuming');
}

function restart() {
  if (!run) return;
  clearTimers();
  audio.stop();
  endRun();
  menus.hide();
  makeChart(); // the options (walls, mines) may have changed
  beginRun();
}

function quit() {
  clearTimers();
  audio.stop();
  toLobby();
}

/** 3 · 2 · 1 before the song time reaches `zeroAt` seconds from now. */
function countIn(secondsLeft) {
  const n = secondsLeft > 1.5 ? 4 : secondsLeft > 1.0 ? 3 : secondsLeft > 0.5 ? 2 : secondsLeft > 0 ? 1 : 0;
  if (n === countShown) return;
  countShown = n;
  // shown when the frame is seen; the click is held back so that it is heard then too (lead − sound delay)
  if (n >= 1 && n <= 3) { hud.showCountdown(n); audio.sfx('count', { delay: Math.max(0, Math.min(0.1, displayLead - audio.soundDelay)) }); } else hud.showCountdown(null);
}

// ------------------------------------------------------------------------------------------------------------
// timing calibration in VR (state 'calibrating', inside the lobby): a pulsing ring 2 m ahead closes on each click
// (js/audio/calibration.js); either trigger taps; a small panel shows the count, then 適用 / やりなおす / やめる
// ------------------------------------------------------------------------------------------------------------
const calib = new Calibration({ audio, settings });
let calibView = null;

function makeCalibView() {
  const g = new THREE.Group();
  g.name = 'calibration';
  const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
  const target = new THREE.Mesh(new THREE.RingGeometry(0.115, 0.13, 64), mat(0xffa033, 0.9));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.115, 0.13, 64), mat(0x33ccff, 0.9));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.1, 48), mat(0xffc477, 0.2));
  g.add(target, ring, disc);
  rig.scene.add(g);
  return { g, ring, disc };
}

function calibText() {
  if (calib.state === 'running') return `カチッという音に合わせて、どちらかのトリガーを ${CAL_TAPS} 回引いてください（${calib.taps} / ${CAL_TAPS}）。輪が閉じる瞬間が、ゲームが思っている音の瞬間です。`;
  const r = calib.result;
  if (!r) return 'うまく測れませんでした。もう一度どうぞ。';
  return `${fmtMs(r.ms)}　→ 適用するとタイミング補正は ${appliedOffset(settings.get('audioOffsetMs'), r.ms)} ms になります（今は ${settings.get('audioOffsetMs')} ms）。`;
}

function startCalib() {
  if (state !== 'lobby' && state !== 'calibrating') return;
  audio.stopPreview();
  if (!calibView) calibView = makeCalibView();
  calibView.g.position.set(0, measureEyeHeight(), -2);
  calibView.g.visible = true;
  calib.start();
  setState('calibrating');
  menus.show('calibrate', { text: calibText, phase: () => (calib.state === 'result' ? 'result' : 'running'), canApply: () => !!calib.result });
}

function endCalib() {
  calib.cancel();
  if (calibView) calibView.g.visible = false;
}

calib.on('tap', () => menus.refreshCalib());
calib.on('result', () => menus.refreshCalib());

function stepCalib() {
  // a trigger press is read in this frame; it happened, on average, half a frame earlier
  for (let i = 0; i < 2; i++) if (rig.hands[i].triggerDown) calib.tap(performance.now() - 500 * (rig.frameInterval || 0));
  const v = calibView;
  if (!v) return;
  const { u, flash } = calib.pulse(rig.displayLead || 0);
  v.ring.scale.setScalar(1 + 2.2 * u);
  v.ring.material.opacity = 0.3 + 0.6 * (1 - u);
  v.disc.material.opacity = 0.12 + 0.75 * flash;
}

menus.on('calibrate', () => startCalib());
menus.on('calib', ({ action }) => {
  if (state !== 'calibrating') return;
  if (action === 'retry') { startCalib(); return; }
  if (action === 'apply') calib.apply();
  endCalib();
  setState('lobby');
  menus.show('songs');
});

// ------------------------------------------------------------------------------------------------------------
// the frame
// ------------------------------------------------------------------------------------------------------------
const tiltOpts = { bladeTiltDeg: 0 };
/** The last playing frame's clocks (tests / debug): heard song time, display lead, display time. */
const clock = { heard: 0, lead: 0, display: 0 };

/**
 * One playing frame. Everything runs on DISPLAY time: tDisplay = audio.songTime (heard now) + rig.displayLead (until
 * this frame is seen; in XR the controller poses are predicted for that moment too). So a note is drawn where it is
 * when the player sees it, and a hit judged against it is judged at the moment it is seen. The demo bot is advanced
 * over (prev, tDisplay].
 */
function stepPlay(dt) {
  displayLead = rig.displayLead || 0;
  const heard = audio.songTime;
  const now = heard + displayLead;
  clock.heard = heard; clock.lead = displayLead; clock.display = now;
  const prev = Math.min(lastSongTime, now);
  const span = now - prev;
  if (bot) {
    feedback.schedule(dt); // its hit sounds are known in advance: scheduled on the audio clock to be heard on note.t
    // the demo player is advanced in small steps so that it plays the same at any frame rate
    const n = clamp(Math.ceil(span * 90), 1, 30);
    for (let i = 1; i <= n && state === 'playing'; i++) {
      const t = prev + span * i / n;
      const h = span / n;
      bot.update(t, h);
      kinematics.update(h, bot.hands, tiltOpts);
      session.update(t, h, kinematics, bot.head);
    }
    rig.setOverride(0, bot.hands[0]);
    rig.setOverride(1, bot.hands[1]);
  } else if (pointer) {
    stepPointer(now, dt);
    session.update(now, dt, pointer.kin, null);
  } else {
    kinematics.update(dt, rig.hands, tiltOpts);
    session.update(now, dt, kinematics, rig.head);
  }
  lastSongTime = now;
  if (now < countTo) countIn(countTo - now); else if (countShown !== 0) countIn(0);
  // pause: hold B or Y for half a second (a quick brush while swinging does nothing)
  for (let i = 0; i < 2; i++) {
    const h = rig.hands[i];
    hold[i] = h.connected && h.bHeld ? hold[i] + dt : 0;
    if (hold[i] > 0.5) { hold[i] = 0; pause(); break; }
  }
}

function step(dt) {
  WF.frames++;
  runTimers(dt);
  tiltOpts.bladeTiltDeg = settings.get('bladeTiltDeg');
  if (rig.mode === 'desktop') stepWindow(dt);
  if (state === 'playing') stepPlay(dt);
  else if (state === 'lesson') stepLesson(dt);
  else if (state === 'calibrating') { kinematics.update(dt, rig.hands, tiltOpts); stepCalib(); }
  else {
    kinematics.update(dt, rig.hands, tiltOpts);
    if (state === 'resuming') {
      resumeLeft -= dt;
      countIn(resumeLeft);
      if (resumeLeft <= 0) { hud.showCountdown(null); kinematics.reset(); audio.resume(); setState('playing'); }
    }
  }
  updateFrame(dt);
  notesView.update(state === 'playing' || state === 'lesson' || state === 'ending' ? dt : 0, lastSongTime);
  guide.updateFrames(pointer && (state === 'playing' || state === 'lesson') ? session : null);
  guide.update(dt);
  weaponsView.update(dt, kinematics);
  if (state !== 'title' && state !== 'boot') feedback.update(dt, kinematics);
  track.update(dt, frame);
  if (session && run) hud.update(dt, { songTime: lastSongTime, duration: run.chart ? run.chart.duration : 1, score: session.score });
  if (env) env.update(dt, frame);
  if (menus.visible) menus.update(dt);
  if (rig.mode === 'none') {
    // behind the title page: a slow look around the forge
    rig.camera.position.set(0, DEFAULT_EYE_HEIGHT, 0);
    rig.camera.rotation.set(0.02, Math.sin(frame.time * 0.06) * 0.3, 0);
  }
}

// ------------------------------------------------------------------------------------------------------------
// the window (PC, phone): where the eye stands, and one button in the corner
// ------------------------------------------------------------------------------------------------------------
const winView = { fov: 80, z: 0, yaw: 0, pitch: 0 };
/** The panels' angles (js/ui/menus.js SIDE_YAW): a swipe goes from one to the next. */
const PANEL_TURNS = [0.62, 0, -0.62];

/** Menus: close enough to read, leaning towards the cursor (a finger swipes instead). Play: a step behind the player's place. */
function stepWindow(dt) {
  const d = rig.desktop, aspect = rig.camera.aspect || 1, k = 1 - Math.exp(-dt * 6);
  if (!d) return;
  const inMenu = menus.visible, wide = inMenu && menus.screen === 'songs';
  let fov = aspect < 1 ? 80 : 70, z = aspect < 1 ? 1.6 : 0.6, yaw = 0, pitch = aspect < 1 ? -0.03 : -0.02;
  if (inMenu) {
    const [w, h] = menus.screen === 'results' ? [0.86, 0.74] : [0.74, 0.7];     // half the panel, in metres, 2.2 m away
    fov = 2 * Math.atan(Math.max(h / 2.2 * (wide && !d.touch ? 1.18 : 1), w / 2.2 / aspect) * 1.04) * 180 / Math.PI;
    z = 0; pitch = -0.068;
    if (wide && !d.touch) { yaw = -0.3 * clamp(d.cursor.x, -1, 1); pitch += 0.03 * clamp(d.cursor.y, -1, 1); }
  }
  winView.fov += (fov - winView.fov) * k; winView.z += (z - winView.z) * k;
  winView.yaw += (yaw - winView.yaw) * k; winView.pitch += (pitch - winView.pitch) * k;
  if (Math.abs(rig.fov - winView.fov) > 0.01) rig.setFov(winView.fov);
  d.eye.set(0, DEFAULT_EYE_HEIGHT, winView.z);
  d.lean.yaw = winView.yaw; d.lean.pitch = winView.pitch;
  if (!wide && d.touch && d.yaw) d.recenter();
  hud.setNarrow(aspect < 1);
  if (pager) {
    pager.hidden = !(wide && d.touch);
    if (!pager.hidden) [...pager.children].forEach((b, i) => b.setAttribute('aria-pressed', Math.abs(d.yaw - PANEL_TURNS[i]) < 0.31 ? 'true' : 'false'));
  }
}
if (pager) [...pager.children].forEach((b, i) => b.addEventListener('click', () => rig.desktop && rig.desktop.turnTo(PANEL_TURNS[i])));

/** The corner button of the window: back to the page, pause, or skip the lesson. */
function showCorner() {
  if (!corner) return;
  const label = rig.mode !== 'desktop' ? '' : state === 'lobby' || state === 'results' ? '← もどる' : state === 'playing' ? 'Ⅱ' : state === 'lesson' ? 'とばす' : '';
  if (pager && !(rig.mode === 'desktop' && state === 'lobby')) pager.hidden = true;
  corner.hidden = !label;
  corner.textContent = label;
  corner.setAttribute('aria-label', label === 'Ⅱ' ? '一時停止' : label);
}
if (corner) corner.addEventListener('click', () => { corner.blur(); if (state === 'playing') pause(); else if (state === 'lesson') endLesson(); else if (state === 'lobby' || state === 'results') rig.exit(); });

// ------------------------------------------------------------------------------------------------------------
// wiring
// ------------------------------------------------------------------------------------------------------------
dom.on('enter', ({ mode, demo: d }) => enter(mode, d));
rig.on('enter', ({ mode }) => {
  dom.setVisible(false);
  autoplay = demo || query.has('autoplay');
  showWorld();
  if (mode === 'desktop') { rig.desktop.snaps = PANEL_TURNS; rig.desktop.swipe = () => menus.screen === 'songs' && !menus.kit.capture; }
  toLobby().then(() => { if (demo && state === 'lobby') menus.emit('play', menus.choice({ difficulty: 'normal' })); });
});
rig.on('exit', () => toTitle());
rig.on('blur', () => { if (state === 'lesson') audio.pause(); else pause(); });
rig.on('focus', () => { if (state === 'lesson') audio.resume(); });

menus.on('play', (o) => startSong({ ...o, lesson: 'first' }));
menus.on('lesson', (o) => startSong({ ...o, lesson: 'only' }));
menus.on('continue', () => continueRun());
menus.on('giveup', () => giveUp());
menus.on('resume', () => resume());
menus.on('restart', () => restart());
menus.on('quit', () => quit());
menus.on('back', () => toLobby());
menus.on('timing', (o) => { onTimingAction(o).catch((e) => report('timing', e)); });
menus.on('loadout', ({ loadout }) => { if (state === 'lobby') setLoadout(loadout); });
menus.on('preview', async ({ songId }) => {
  if (!songId) { audio.stopPreview(); return; }
  try {
    const url = await library.getAudioUrl(songId);
    if (state === 'lobby') audio.startPreview(url, { at: 0.3 });
  } catch (e) { report('preview', e); }
});

settings.on('change', ({ key, value }) => {
  if (key === 'bladeTiltDeg') weaponsView.setTilt(value);
  if (key === 'noteShape') { notesView.setNoteShape(value); if (session) session.noteShape = value === 'flat' ? 'flat' : 'cube'; } // look and collider together
  if (key === 'palette' && (state === 'lobby' || state === 'title')) applyPalette(paletteFor(LOBBY_ENV_ID));
});

addEventListener('keydown', (e) => {
  if (state === 'calibrating' && (e.key === ' ' || e.code === 'Space') && !e.repeat) { e.preventDefault(); calib.tap(e.timeStamp); return; }
  if (e.key !== 'Escape' || rig.mode !== 'desktop') return;
  if (state === 'playing') pause(); else if (state === 'paused') resume(); else if (state === 'lesson') endLesson();
});

Object.defineProperties(WF, {
  env: { get: () => env },
  run: { get: () => run },
  bot: { get: () => bot },
  pointer: { get: () => pointer },
});
Object.assign(WF, {
  rig, audio, library, settings, menus, kinematics, dom, hud, track, notesView, weaponsView, THREE, feedback, calib, clock, guide,
  /** Start a song directly (tests): { songId, difficulty, loadout, envId, autoplay, lesson } */
  startSong(o) { if (o && o.autoplay !== undefined) autoplay = !!o.autoplay; return startSong(o); },
  setAutoplay(v) { autoplay = !!v; },
  pause, resume, restart, quit, continueRun, endLesson,
});

async function boot() {
  weaponsView.setTilt(settings.get('bladeTiltDeg'));
  weaponsView.setLoadout(null);
  rig.start((dt) => { try { step(dt); } catch (e) { report('frame', e); } });
  rig.support().then((s) => dom.setSupport(s)).catch(() => dom.setSupport({ vr: false, ar: false }));
  setState('title');
  const jobs = [
    library.init().catch((e) => report('library.init', e)),
    switchEnv(LOBBY_ENV_ID).then(() => applyPalette(paletteFor(LOBBY_ENV_ID))),
  ];
  await Promise.all(jobs);
  // offline: the published build registers its service worker (tools/bundle.mjs sets WAVEFORGE_BUILD)
  if (window.WAVEFORGE_BUILD && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => report('service worker', e));
  WF.ready = true;
  if (query.get('enter') === 'desktop') enter('desktop');
}

boot().catch((e) => report('boot', e));
