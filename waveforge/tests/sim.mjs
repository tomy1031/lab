// tests/sim.mjs — the game logic in a headless simulation: node tests/sim.mjs  (prints ok / FAIL lines).
// Hand-made charts for every weapon → Bot + WeaponKinematics + GameSession at several frame rates; scripted wrong
// play; a speed check; and, when js/chart/generate.js exists, generated charts for all difficulties (report only).

import * as THREE from 'three';
import { DIR, TIMING, energyRule, laneX, laneY, HIT_Z, NOTE_SHAPES, CUBE, RADIUS } from '../js/core/constants.js';
import { kindForHand, LOADOUT_PRESETS } from '../js/core/weapons.js';
import { makeRng } from '../js/core/rng.js';
import { WeaponKinematics } from '../js/game/kinematics.js';
import { GameSession, punchVerdict } from '../js/game/session.js';
import { Bot, MAX_HAND_SPEED } from '../js/game/bot.js';
import { multiplierForCombo, rankForPercent, maxScoreOf } from '../js/game/scoring.js';

const VERBOSE = process.argv.includes('-v');
let failures = 0;
function ok(cond, label, extra = '') {
  if (cond) console.log(`ok   ${label}${extra ? '  — ' + extra : ''}`);
  else { failures++; console.log(`FAIL ${label}${extra ? '  — ' + extra : ''}`); }
}
const EYE = 1.6;
/** settings.noteShape the play-throughs below use (both are run). */
let SHAPE = 'cube';
const { N, NE, E, SE, S, SW, W, NW, ANY } = DIR;

// ---------------------------------------------------------------------------------------------------------------
// chart helpers
// ---------------------------------------------------------------------------------------------------------------
function chartOf(loadout, parts, speed = 13, lead = 1.6) {
  const byT = (a, b) => a.t - b.t;
  const notes = (parts.notes || []).map(([t, hand, x, y, dir = ANY]) => ({ t, hand, kind: kindForHand(loadout, hand), x, y, dir, strength: 0.5, src: 'beat' })).sort(byT);
  const beads = (parts.beads || []).map(([t, hand, x, y, chain = 0]) => ({ t, hand, x, y, chain })).sort(byT);
  const walls = (parts.walls || []).map(([t, dur, type]) => ({ t, dur, type })).sort(byT);
  const mines = (parts.mines || []).map(([t, x, y]) => ({ t, x, y })).sort(byT);
  let last = 0;
  for (const n of [...notes, ...beads, ...mines]) last = Math.max(last, n.t);
  for (const w of walls) last = Math.max(last, w.t + w.dur);
  const events = [];
  for (let i = 0; i * 0.5 < last + 1; i++) events.push({ t: i * 0.5, type: 'beat', index: i, downbeat: i % 4 === 0 });
  const chart = { version: 1, difficulty: 'expert', loadout, speed, lead, duration: last + 3, notes, beads, walls, mines, events, stats: {} };
  chart.stats = { notes: notes.length, beads: beads.length, nps: 0, peakNps: 0, maxScore: maxScoreOf(chart) };
  return chart;
}
/** A chain of beads from (x0, y0) to (x1, y1). */
function chain(t, hand, x0, y0, x1, y1, n, step, id) {
  const out = [];
  for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 0; out.push([t + i * step, hand, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, id]); }
  return out;
}

const charts = {};
{ // dual blades: every direction with both hands, doubles, streams, beads, walls, mines
  const notes = []; let t = 2;
  const dirs = [S, N, W, E, SE, NW, SW, NE, ANY, ANY];
  for (let i = 0; i < dirs.length; i++) {
    notes.push([t, 1, 2 + (i % 2), i % 3, dirs[i]]); t += 0.4;
    notes.push([t, 0, 1 - (i % 2), (i + 1) % 3, dirs[i] === W ? E : dirs[i] === E ? W : dirs[i]]); t += 0.4;
  }
  for (const d of [S, N]) { notes.push([t, 0, 1, 1, d], [t, 1, 2, 1, d]); t += 0.6; }      // doubles
  notes.push([t, 0, 0, 1, W], [t, 1, 3, 1, E]); t += 0.6;
  notes.push([t, 0, 0, 2, ANY], [t, 1, 3, 0, ANY]); t += 0.7;
  for (let i = 0; i < 8; i++) { notes.push([t + i * 0.28, 1, 2, 1, i % 2 ? N : S]); notes.push([t + 0.14 + i * 0.28, 0, 1, 1, i % 2 ? N : S]); } // streams
  t += 8 * 0.28 + 0.8;
  const beads = [...chain(t, 1, 2, 0, 3, 2, 7, 0.12, 1), ...chain(t + 1.2, 0, 1, 2, 0, 0, 7, 0.12, 2)];
  t += 2.6;
  const walls = [[t, 0.6, 'left'], [t + 1.6, 0.6, 'top'], [t + 3.2, 0.5, 'right']];
  notes.push([t + 0.1, 1, 3, 1, S], [t + 0.5, 1, 3, 1, N], [t + 1.7, 0, 1, 0, S], [t + 2.0, 1, 2, 0, S], [t + 3.3, 0, 0, 1, S], [t + 3.6, 0, 0, 1, N]);
  t += 4.6;
  const mines = [[t, 0, 2], [t + 0.4, 1.5, 1]];
  notes.push([t, 1, 3, 0, S], [t + 0.4, 1, 3, 0, N], [t + 2.4, 0, 1, 1, ANY]);
  charts['dual-blades'] = chartOf({ left: 'blade', right: 'blade' }, { notes, beads, walls, mines });
}
{ // hammers
  const notes = []; let t = 2;
  const dirs = [ANY, S, ANY, S, E, W, N, ANY];
  for (let i = 0; i < dirs.length; i++) { notes.push([t, 1, 2 + (i % 2), i % 2, dirs[i]]); t += 0.45; notes.push([t, 0, 1 - (i % 2), (i + 1) % 2, dirs[i]]); t += 0.45; }
  notes.push([t, 0, 1, 1, ANY], [t, 1, 2, 1, ANY]); t += 0.9;
  notes.push([t, 0, 0, 0, S], [t, 1, 3, 0, S]); t += 0.9;
  const beads = [...chain(t, 1, 2, 0, 3, 1, 5, 0.15, 1), ...chain(t + 1, 0, 1, 1, 0, 0, 5, 0.15, 2)];
  t += 2.2;
  const walls = [[t, 0.5, 'top']];
  notes.push([t + 1.2, 1, 2, 1, ANY], [t + 1.8, 0, 1, 1, ANY]);
  charts.hammers = chartOf({ left: 'hammer', right: 'hammer' }, { notes, beads, walls });
}
{ // fists: straights, hooks, uppercuts
  const notes = []; let t = 2;
  for (let i = 0; i < 4; i++) {
    notes.push([t, 0, 1, 1 + (i % 2), ANY]); t += 0.35; notes.push([t, 1, 2, 1 + (i % 2), ANY]); t += 0.35;
    notes.push([t, 0, 0, 1, E]); t += 0.35; notes.push([t, 1, 3, 1, W]); t += 0.35;
    notes.push([t, 0, 1, 0, N]); t += 0.35; notes.push([t, 1, 2, 0, N]); t += 0.35;
  }
  notes.push([t, 0, 1, 2, ANY], [t, 1, 2, 2, ANY]); t += 0.8;
  const beads = [...chain(t, 0, 1, 1, 0, 2, 5, 0.14, 1), ...chain(t + 0.9, 1, 2, 1, 3, 2, 5, 0.14, 2)];
  t += 2;
  const walls = [[t, 0.5, 'left']];
  notes.push([t + 0.2, 1, 2, 1, ANY], [t + 1, 0, 1, 1, ANY]);
  charts.fists = chartOf({ left: 'gauntlet', right: 'gauntlet' }, { notes, beads, walls });
}
{ // twin blasters
  const notes = []; let t = 2;
  for (let i = 0; i < 12; i++) { notes.push([t, i % 2, (i * 7) % 4, (i * 5) % 3, ANY]); t += 0.42; }
  notes.push([t, 0, 0, 2, ANY], [t, 1, 3, 0, ANY]); t += 0.7;
  notes.push([t, 0, 1, 0, ANY], [t, 1, 2, 2, ANY]); t += 0.9;
  const beads = [...chain(t, 1, 1.5, 0, 3, 2, 6, 0.13, 1), ...chain(t + 1.1, 0, 1.5, 2, 0, 0, 6, 0.13, 2)];
  t += 2.4;
  notes.push([t, 1, 2, 1, ANY], [t + 0.3, 0, 1, 1, ANY], [t + 0.6, 1, 3, 2, ANY]);
  charts.gunner = chartOf({ left: 'blaster', right: 'blaster' }, { notes, beads, walls: [[t + 0.1, 0.5, 'top']] });
}
{ // sword and shield (left shield, right blade)
  const notes = []; let t = 2;
  const gx = [0, 0.5, 1, 1, 0.5, 0, 0, 1], gy = [1, 1, 1, 2, 2, 1, 0, 0];
  const dirs = [S, N, W, E, S, N, ANY, ANY];
  for (let i = 0; i < 8; i++) { notes.push([t, 0, gx[i], gy[i], ANY]); t += 0.4; notes.push([t, 1, 2 + (i % 2), 1, dirs[i]]); t += 0.4; }
  notes.push([t, 0, 0, 1, ANY], [t, 1, 3, 1, S]); t += 0.8;
  const beads = [...chain(t, 0, 0, 1, 1, 2, 5, 0.15, 1), ...chain(t + 1, 1, 3, 0, 2, 2, 5, 0.12, 2)];
  charts['sword-shield'] = chartOf({ left: 'shield', right: 'blade' }, { notes, beads });
}
{ // gun and blade (left blaster, right blade)
  const notes = []; let t = 2;
  const dirs = [S, N, E, W, SE, NW, ANY, ANY];
  for (let i = 0; i < 8; i++) { notes.push([t, 0, (i * 3) % 4, i % 3, ANY]); t += 0.4; notes.push([t, 1, 2 + (i % 2), i % 3, dirs[i]]); t += 0.4; }
  notes.push([t, 0, 1, 1, ANY], [t, 1, 2, 1, S]); t += 0.8;
  charts['gun-blade'] = chartOf({ left: 'blaster', right: 'blade' }, { notes, beads: chain(t, 0, 0, 0, 3, 2, 6, 0.13, 1), walls: [[t + 1.2, 0.5, 'right']] });
}
{ // hammer and shield (left shield, right hammer)
  const notes = []; let t = 2;
  for (let i = 0; i < 8; i++) { notes.push([t, 0, i % 2, 1 + (i % 2), ANY]); t += 0.45; notes.push([t, 1, 2 + (i % 2), i % 2, i % 2 ? S : ANY]); t += 0.45; }
  notes.push([t, 0, 0, 1, ANY], [t, 1, 3, 0, ANY]); t += 0.8;
  charts['hammer-shield'] = chartOf({ left: 'shield', right: 'hammer' }, { notes });
}
{ // twin staff: alternation, opposite doubles, horizontals, beads
  const notes = []; let t = 2;
  const seq = [[1, 3, 1, S], [0, 0, 1, N], [1, 3, 1, N], [0, 0, 1, S], [1, 3, 2, S], [0, 0, 0, N], [1, 3, 0, ANY], [0, 0, 2, ANY],
    [1, 3, 1, W], [0, 0, 1, E], [1, 2, 1, S], [0, 1, 1, S], [1, 3, 2, SW], [0, 0, 2, SE]];
  for (const [h, x, y, d] of seq) { notes.push([t, h, x, y, d]); t += 0.5; }
  notes.push([t, 1, 3, 1, S], [t, 0, 0, 1, N]); t += 0.7;
  notes.push([t, 1, 3, 1, N], [t, 0, 0, 1, S]); t += 0.7;
  notes.push([t, 1, 3, 2, ANY], [t, 0, 0, 0, ANY]); t += 0.9;
  const beads = [...chain(t, 1, 3, 0, 3, 2, 5, 0.14, 1), ...chain(t + 1.1, 0, 0, 2, 0, 0, 5, 0.14, 2)];
  charts['twin-staff'] = chartOf({ left: 'staff', right: 'staff' }, { notes, beads, walls: [[t + 2.6, 0.5, 'top']] });
}

// ---------------------------------------------------------------------------------------------------------------
// the simulation
// ---------------------------------------------------------------------------------------------------------------
function play(chart, o = {}) {
  const { hz = 72, jitter = 0.3, seed = 7, speedScale = 1, tilt = 0, drive = null, judge = null, head = null, noFail = false } = o;
  const rng = makeRng(seed);
  const jc = judge || chart;
  const session = new GameSession({ chart: jc, eyeHeight: EYE, speedScale, noFail, noteShape: SHAPE });
  const kin = new WeaponKinematics();
  kin.setLoadout(jc.loadout);
  const bot = drive ? null : new Bot({ chart, eyeHeight: EYE, speedScale, bladeTiltDeg: tilt, noteShape: SHAPE });
  const log = { hits: [], bads: [], misses: 0, collects: 0, shots: [], walls: [], fails: 0, finishes: 0, order: [], breaks: 0, cues: 0, cueOrder: true, afterEnd: 0 };
  const life = new Map();
  let lastCue = -Infinity, ended = false;
  const any = () => { if (ended) log.afterEnd++; };
  session.on('spawn', (e) => { any(); if (life.has(e.id)) log.order.push(`spawn twice ${e.id}`); life.set(e.id, 'live'); });
  const outcome = (name) => (p) => { any(); const st = life.get(p.entity.id); if (st !== 'live') log.order.push(`${name} while ${st}`); life.set(p.entity.id, 'done'); };
  session.on('hit', outcome('hit')); session.on('bad', outcome('bad')); session.on('miss', outcome('miss')); session.on('collect', outcome('collect'));
  session.on('despawn', (e) => { any(); const st = life.get(e.id); if (st !== 'live' && st !== 'done') log.order.push(`despawn while ${st}`); life.set(e.id, 'gone'); });
  session.on('hit', (h) => log.hits.push(h));
  session.on('bad', (b) => log.bads.push(b));
  session.on('miss', () => log.misses++);
  session.on('collect', () => log.collects++);
  session.on('shot', (s) => { any(); log.shots.push(s); });
  session.on('wall', (w) => { any(); log.walls.push(w.inside); });
  session.on('combo', (c) => { any(); if (c.broke) log.breaks++; });
  session.on('cue', (c) => { any(); log.cues++; if (c.t < lastCue) log.cueOrder = false; lastCue = c.t; });
  session.on('fail', () => { log.fails++; ended = true; });
  session.on('finish', () => { log.finishes++; ended = true; });

  const shoulders = [new THREE.Vector3(-0.2, EYE - 0.22, 0), new THREE.Vector3(0.2, EYE - 0.22, 0)];
  const prevPos = [new THREE.Vector3(), new THREE.Vector3()];
  const stillHead = { position: new THREE.Vector3(0, EYE, 0) };
  let t = -0.6, frames = 0, maxSpeed = 0, maxReach = 0;
  const end = jc.duration + 4;
  while (t < end) {
    let dt = 1 / hz;
    if (jitter) { dt *= 1 + jitter * (rng() * 2 - 1); if (rng() < 0.02) dt *= 2; }
    t += dt;
    let hands;
    if (bot) { bot.update(t, dt); hands = bot.hands; } else hands = drive(t, dt);
    kin.update(dt, hands, { bladeTiltDeg: tilt });
    session.update(t, dt, kin, head || (bot ? bot.head : stillHead));
    if (bot) {
      for (let h = 0; h < 2; h++) {
        if (frames > 0) maxSpeed = Math.max(maxSpeed, prevPos[h].distanceTo(hands[h].position) / dt);
        prevPos[h].copy(hands[h].position);
        maxReach = Math.max(maxReach, hands[h].position.distanceTo(shoulders[h]));
      }
    }
    frames++;
    if (session.state !== 'running' && !o.keepGoing) break;
  }
  const left = [...life.values()].filter((v) => v !== 'gone').length;
  return { session, log, results: session.results(), frames, maxSpeed, maxReach, left, kin };
}

function summary(r) {
  const c = r.results.counts, errs = r.log.hits.map((h) => h.timingError * 1000);
  const mean = errs.length ? errs.reduce((a, b) => a + b, 0) / errs.length : 0;
  const worst = errs.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
  return `P${c.perfect} G${c.great} g${c.good} B${c.bad} M${c.miss} beads ${r.results.beads}/${r.results.beadsTotal} ` +
    `score ${(100 * r.results.percent).toFixed(1)}% err mean ${mean.toFixed(1)} worst ${worst.toFixed(1)} ms ` +
    `hand ≤ ${r.maxSpeed.toFixed(1)} m/s reach ≤ ${r.maxReach.toFixed(2)} m`;
}

function expectPerfect(name, chart, o) {
  const r = play(chart, o);
  const c = r.results.counts, res = r.results;
  const label = `[${SHAPE}] ${name} @${o.hz || 72}Hz${o.jitter === 0 ? '' : '~'}${o.tilt ? ' tilt' + o.tilt : ''}${o.speedScale ? ' x' + o.speedScale : ''}`;
  const good = c.perfect + c.great === chart.notes.length && c.good === 0 && c.bad === 0 && c.miss === 0 &&
    res.beads === chart.beads.length && res.wallHits === 0 && res.mineHits === 0 && res.fullCombo &&
    res.percent >= 0.9 && r.log.finishes === 1 && r.log.fails === 0 && r.log.order.length === 0 && r.left === 0 &&
    r.log.cueOrder && r.log.cues === chart.events.length && r.maxSpeed <= MAX_HAND_SPEED + 0.5 &&
    r.session.score.maxSoFar === res.maxScore && r.log.afterEnd === 0;
  ok(good, label, summary(r));
  if (!good || VERBOSE) {
    for (const b of r.log.bads) console.log(`     bad ${b.reason} hand ${b.hand} ${b.entity.type}/${b.entity.kind} t=${b.entity.t.toFixed(2)} dir=${b.entity.dir}`);
    for (const h of r.log.hits) if (h.judgement !== 'perfect' || VERBOSE) console.log(`     ${h.judgement} ${h.entity.kind} t=${h.entity.t.toFixed(2)} dir=${h.entity.dir} hand=${h.hand} err=${(h.timingError * 1000).toFixed(1)}ms q=${h.quality.toFixed(2)} v=${h.speed.toFixed(1)}`);
    if (!good) console.log(`     finishes ${r.log.finishes} fails ${r.log.fails} order ${JSON.stringify(r.log.order.slice(0, 4))} left ${r.left} walls ${res.wallHits} mines ${res.mineHits} cues ${r.log.cues}/${chart.events.length} maxSoFar ${r.session.score.maxSoFar}/${res.maxScore} fullCombo ${res.fullCombo} afterEnd ${r.log.afterEnd}`);
  }
  return r;
}

// ---------------------------------------------------------------------------------------------------------------
// 1. score rules
// ---------------------------------------------------------------------------------------------------------------
ok([0, 7, 8, 23, 24, 47, 48, 500].map(multiplierForCombo).join() === '1,1,2,2,3,3,4,4', 'multiplierForCombo steps');
{ // punch rule: hooks / uppercuts are lenient on the angle (an arc that also goes forward), still not a jab
  const E = 2, W = 6, N = 0, ANYD = 8;
  const pv = (vx, vy, vz, d) => punchVerdict(vx, vy, vz, d).reason;
  ok(pv(0.6, 0, -2.0, E) === null, 'hook: mostly forward with 0.6 m/s sideways counts');
  ok(pv(-0.6, 0, -2.0, W) === null && pv(0, 0.6, -2.0, N) === null, 'hook W and uppercut: the same leniency');
  ok(pv(0.1, 0, -3.0, E) === 'direction', 'a jab on a hook note is still the wrong direction');
  ok(pv(-1.5, 0, -1.0, E) === 'direction', 'a hook the wrong way is the wrong direction');
  ok(pv(0.5, 0, -0.5, E) === 'speed', 'too slow is speed');
  ok(pv(0, 0, -2.0, ANYD) === null && pv(1.5, 0, -0.3, ANYD) === 'direction', 'straight punch unchanged');
}
ok(rankForPercent(0.96) === 'SS' && rankForPercent(0.9) === 'S' && rankForPercent(0.7) === 'B' && rankForPercent(0.1) === 'D' && rankForPercent(1, true) === 'F', 'rankForPercent');
{
  const c = { notes: [], beads: [] };
  for (let i = 0; i < 10; i++) c.notes.push({ t: i });
  for (let i = 0; i < 4; i++) c.beads.push({ t: 2 + i * 0.25 });   // t = 2 coincides with a note: the note counts first
  // order: n0 n1 n2 b b b b n3 … → combos 1..14: notes at combo 1,2,3,8,9,10,11,12,13,14; beads at 4,5,6,7
  ok(maxScoreOf(c) === 3 * 100 + 4 * 10 + 7 * 200, 'maxScoreOf merges notes and beads by time', String(maxScoreOf(c)));
}

// ---------------------------------------------------------------------------------------------------------------
// 2–4 for both note shapes (settings.noteShape): the Bot, wrong play, speed
// ---------------------------------------------------------------------------------------------------------------
for (SHAPE of NOTE_SHAPES) {
console.log(`info --- noteShape ${SHAPE} ---`);
// ---------------------------------------------------------------------------------------------------------------
// 2. the Bot plays every loadout at several frame rates
// ---------------------------------------------------------------------------------------------------------------
for (const name of Object.keys(charts)) {
  for (const hz of [72, 90, 30]) expectPerfect(name, charts[name], { hz, seed: hz });
}
expectPerfect('dual-blades', charts['dual-blades'], { hz: 120, jitter: 0 });
expectPerfect('dual-blades', charts['dual-blades'], { hz: 72, tilt: 25 });
for (const tilt of [20, -30, 60]) { // the default tilt (20) and both ends of the settings range, for every tilted weapon
  for (const name of Object.keys(charts)) expectPerfect(name, charts[name], { hz: 72, tilt });
}
expectPerfect('dual-blades', charts['dual-blades'], { hz: 72, speedScale: 1.3 });
expectPerfect('twin-staff', charts['twin-staff'], { hz: 72, speedScale: 0.8 });
expectPerfect('fists', charts.fists, { hz: 45, speedScale: 1.2 });
{ // tiny steps and a different eye height must not matter
  const r = play(charts.hammers, { hz: 400, jitter: 0 });
  ok(r.results.counts.perfect + r.results.counts.great === charts.hammers.notes.length && r.results.fullCombo, `[${SHAPE}] hammers @400Hz (tiny steps)`, summary(r));
}

// ---------------------------------------------------------------------------------------------------------------
// 3. wrong play
// ---------------------------------------------------------------------------------------------------------------
const hand = (connected = true) => ({ connected, position: new THREE.Vector3(0, 0.6, 0.4), quaternion: new THREE.Quaternion(), aimPosition: new THREE.Vector3(), aimQuaternion: new THREE.Quaternion(), trigger: 0, triggerDown: false, triggerHeld: false });
const blades = { left: 'blade', right: 'blade' };
const ENERGY = energyRule('expert');
const flip = (chart, f) => ({ ...chart, notes: chart.notes.map(f) });
{
  const base = chartOf(blades, { notes: [[2, 1, 2, 1, N], [2.6, 1, 3, 1, N], [3.2, 1, 2, 2, E], [3.8, 1, 3, 0, N], [4.4, 1, 2, 1, N], [5, 1, 3, 1, N]] });
  // the bot cuts as written; the judge wants the opposite direction
  let r = play(base, { judge: flip(base, (n) => ({ ...n, dir: (n.dir + 4) % 8 })) });
  ok(r.log.bads.length === 6 && r.log.bads.every((b) => b.reason === 'direction' && b.hand === 1) && r.log.hits.length === 0, 'wrong direction → bad: direction', `${r.log.bads.map((b) => b.reason)}`);
  ok(r.log.fails === 0 && r.results.counts.bad === 6 && Math.abs(r.session.score.energy - Math.max(0, ENERGY.start + 6 * ENERGY.bad)) < 1e-9, 'bad costs energy, no fail above zero', `energy ${r.session.score.energy.toFixed(2)}`);
  // the judge says these are left-hand notes: the right blade is the wrong weapon
  r = play(base, { judge: flip(base, (n) => ({ ...n, hand: 0 })) });
  ok(r.log.bads.length === 6 && r.log.bads.every((b) => b.reason === 'hand' && b.hand === 1), 'wrong hand → bad: hand', `${r.log.bads.map((b) => b.reason)} misses ${r.log.misses}`);
  // a blade held still across the lane: the note runs into it
  const hs = [hand(false), hand()];
  hs[1].position.set(laneX(2), laneY(1, EYE), -0.3);
  const still = chartOf(blades, { notes: [[2, 1, 2, 1, N], [3, 1, 2, 1, ANY]] });
  r = play(still, { drive: () => hs });
  ok(r.log.bads.length === 2 && r.log.bads.every((b) => b.reason === 'speed'), 'blade held still → bad: speed', `${r.log.bads.map((b) => b.reason)} misses ${r.log.misses}`);
  // nobody plays: all misses, then fail
  const many = chartOf(blades, { notes: Array.from({ length: 12 }, (_, i) => [2 + i * 0.4, i % 2, 1 + (i % 2), 1, S]) });
  const idle = [hand(), hand()];
  r = play(many, { drive: () => idle, keepGoing: true });
  ok(r.log.misses === 5 && r.log.fails === 1 && r.log.finishes === 0 && r.session.state === 'failed' && r.results.rank === 'F' && r.log.afterEnd === 0 && r.log.hits.length === 0,
    'standing still → misses, then fail, then silence', `misses ${r.log.misses} fails ${r.log.fails} afterEnd ${r.log.afterEnd}`);
  r = play(many, { drive: () => idle, noFail: true });
  ok(r.log.misses === 12 && r.log.fails === 0 && r.log.finishes === 1 && r.session.score.energy === 0 && r.left === 0 && r.log.order.length === 0, 'noFail: energy stays at 0, the run finishes', `misses ${r.log.misses}`);
  // easy: the energy has a floor, nobody is thrown out
  r = play({ ...many, difficulty: 'easy' }, { drive: () => idle });
  ok(r.log.misses === 12 && r.log.fails === 0 && r.log.finishes === 1 && r.session.score.energy === energyRule('easy').floor && !r.results.failed, 'easy: twelve misses in a row and the run goes on to its end', `energy ${r.session.score.energy}`);
  // a fall, and on from a little earlier: the score is what it was there, what comes after comes again
  {
    const song = chartOf(blades, { notes: Array.from({ length: 14 }, (_, i) => [2 + i * 0.6, i % 2, 1 + (i % 2), 1, i % 4 < 2 ? S : N]) });
    const ses = new GameSession({ chart: song, eyeHeight: EYE, noteShape: SHAPE }), kin = new WeaponKinematics(), bot = new Bot({ chart: song, eyeHeight: EYE, noteShape: SHAPE });
    kin.setLoadout(blades);
    const live = new Set(), at = {};
    let fell = 0, done = 0;
    ses.on('spawn', (e) => live.add(e.id)); ses.on('despawn', (e) => live.delete(e.id)); ses.on('fail', () => fell++); ses.on('finish', () => done++);
    const run = (from, to, playing) => { for (let t = from; t < to && ses.state === 'running'; t += 1 / 72) { bot.update(t, 1 / 72); kin.update(1 / 72, playing ? bot.hands : idle, {}); ses.update(t, 1 / 72, kin, bot.head); if (t > 5.3 && !at.score) Object.assign(at, JSON.parse(JSON.stringify(ses.score))); } };
    run(-0.5, 5.5, true); run(5.5, 20, false);
    ok(fell === 1 && ses.state === 'failed' && ses.score.counts.miss === 6, 'six misses in a row on expert: a fall', `misses ${ses.score.counts.miss}`);
    ses.rewind(5.3, 0.7);
    const s = ses.score;
    ok(live.size === 0 && ses.state === 'running' && s.energy === 0.7 && s.score === at.score && s.combo === at.combo && s.notesDone === at.notesDone && s.maxSoFar === at.maxSoFar && s.counts.miss === 0, 'rewind: the track is empty and the score is what it was there', `${s.score} / ${at.score}, combo ${s.combo} / ${at.combo}`);
    kin.reset(); run(3.6, 20, true);
    const res = ses.results();
    ok(done === 1 && res.fullCombo === false && res.continues === 1 && res.counts.miss === 0 && s.notesDone === 14 && live.size === 0, '… and the rest is played to the end', `done ${s.notesDone}, ${JSON.stringify(res.counts)}`);
  }
  // disconnected hands, then reconnecting inside a note: no sweep from the stale pose
  const hs2 = [hand(false), hand(false)];
  r = play(still, { drive: (t) => { hs2[1].connected = t > 1.99; if (t > 1.99) hs2[1].position.set(laneX(2), laneY(1, EYE) + 0.6, -0.3); return hs2; }, noFail: true });
  ok(r.log.bads.length === 0 && r.log.hits.length === 0 && r.log.misses === 2, 'a hand that reconnects does not sweep from its old pose', `bads ${r.log.bads.length} hits ${r.log.hits.length}`);
}
{ // shield turned away from the bolt
  const lo = { left: 'shield', right: 'blade' };
  const c = chartOf(lo, { notes: [[2, 0, 1, 1, ANY], [3, 0, 1, 1, ANY]] });
  const hs = [hand(), hand(false)];
  hs[0].quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1)); // face towards the player
  hs[0].position.set(laneX(1), laneY(1, EYE), -0.45);
  let r = play(c, { drive: () => hs });
  ok(r.log.bads.length === 2 && r.log.bads.every((b) => b.reason === 'facing'), 'shield turned away → bad: facing', `${r.log.bads.map((b) => b.reason)} misses ${r.log.misses}`);
  hs[0].quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, -1)); // a still shield facing the bolt is a hit
  r = play(c, { drive: () => hs });
  ok(r.log.hits.length === 2 && r.log.hits.every((h) => h.judgement === 'perfect'), 'a still shield facing the bolt catches it', r.log.hits.map((h) => `${(h.timingError * 1000).toFixed(0)}ms q${h.quality.toFixed(2)}`).join(' '));
}
{ // trigger with no target; and a late / off-target shot
  const lo = { left: 'blaster', right: 'blaster' };
  const c = chartOf(lo, { notes: [[4, 1, 2, 1, ANY]] });
  const hs = [hand(), hand()];
  hs[1].aimPosition.set(0.2, 1.3, -0.3);
  let fired = 0;
  const r = play(c, { noFail: true, drive: (t) => { const down = (t > 1 && fired === 0) || (t > 4 && fired === 1); hs[1].triggerDown = down; if (down) fired++; return hs; } });
  ok(r.log.shots.length === 2 && r.log.shots.every((s) => s.entity === null && s.hand === 1) && r.log.hits.length === 0 && r.log.bads.length === 0 && r.log.misses === 1,
    'trigger with no target in the cone → only `shot`', `shots ${r.log.shots.length} hits ${r.log.hits.length} misses ${r.log.misses}`);
}
{ // head inside a wall
  const c = chartOf(blades, { notes: [[2, 1, 2, 1, S], [2.4, 0, 1, 1, S], [2.8, 1, 2, 1, N]], walls: [[4, 0.8, 'top']] });
  const r = play(c, { head: { position: new THREE.Vector3(0, EYE, 0) } });
  const drain = ENERGY.start + 3 * ENERGY.perfect - r.session.score.energy;
  ok(r.log.walls.join() === 'true,false' && r.results.wallHits === 1 && r.log.breaks === 1 && r.session.score.combo === 0 && !r.results.fullCombo && Math.abs(drain - 0.25 * (0.8 + 2 * 0.11 / 13)) < 0.02,
    'head inside a wall → wall event, combo break, drain', `walls ${r.log.walls} breaks ${r.log.breaks} drain ${drain.toFixed(3)}`);
}
{ // a mine in the path of a stroke; and judging is not quantised to frames
  const c = chartOf(blades, { notes: [[2, 1, 2, 1, S]], mines: [[2.03, 2, 0.5]] });
  const r = play(c, {});
  ok(r.log.bads.some((b) => b.reason === 'mine') && r.results.mineHits === 1, 'a mine in the swing → bad: mine', `${r.log.bads.map((b) => b.reason)}`);
  const one = chartOf(blades, { notes: [[2, 1, 2, 1, S], [3, 1, 3, 1, E], [4, 0, 1, 2, N]] });
  const fine = play(one, { hz: 1000, jitter: 0 }).log.hits.map((h) => h.timingError);
  let worst = 0;
  for (const hz of [30, 45, 72, 90]) for (const seed of [1, 2, 3]) {
    const e = play(one, { hz, seed }).log.hits.map((h) => h.timingError);
    for (let i = 0; i < 3; i++) worst = Math.max(worst, Math.abs((e[i] ?? 9) - fine[i]));
  }
  ok(fine.length === 3 && worst < 0.004, 'hit time is sub-frame: 30–90 Hz agree with 1000 Hz', `worst difference ${(worst * 1000).toFixed(2)} ms (a 30 Hz frame is 33 ms)`);
}

// ---------------------------------------------------------------------------------------------------------------
// 4. speed: 3 minutes, 900 notes, 90 Hz
// ---------------------------------------------------------------------------------------------------------------
{
  const notes = [];
  for (let i = 0; i < 900; i++) notes.push([2 + i * 0.195, i % 2, i % 2 ? 2 + ((i >> 1) % 2) : 1 - ((i >> 1) % 2), (i >> 2) % 3, (i >> 1) % 2 ? N : S]);
  const big = chartOf(blades, { notes }, 15.5, 1.5);
  big.duration = 180;
  const t0 = performance.now();
  const r = play(big, { hz: 90, jitter: 0 });
  const ms = performance.now() - t0;
  ok(ms < 5000 && r.results.counts.perfect + r.results.counts.great === 900, `[${SHAPE}] 900 notes / 3 min at 90 Hz`, `${ms.toFixed(0)} ms for ${r.frames} frames (${(ms / r.frames * 1000).toFixed(1)} µs per frame) · ${summary(r)}`);
}

} // both note shapes
SHAPE = 'cube';

// ---------------------------------------------------------------------------------------------------------------
// 4b. the cube collider: a straight blade (axis along −Z, through the whole note) swept across a slash note
// ---------------------------------------------------------------------------------------------------------------
{
  const V = () => new THREE.Vector3();
  const blade = () => ({ active: true, kind: 'slash', radius: 0.025, base: V(), tip: V(), prevBase: V(), prevTip: V(), velocity: V(), baseVelocity: V() });
  /** One note (hand 1, lane 2 / row 1, dir) and a blade crossing its lane line at song time 2 moving along (ux, uy) at
   *  5 m/s, `off` m beside the centre (across the motion). Returns 'hit' | 'bad:reason' | 'miss'. */
  const pass = (shape, dir, ux, uy, off) => {
    const c = chartOf({ left: 'blade', right: 'blade' }, { notes: [[2, 1, 2, 1, dir]] });
    const s = new GameSession({ chart: c, eyeHeight: EYE, noteShape: shape });
    const hs = [blade(), blade()]; hs[0].active = false;
    const kin = { hands: hs };
    const cx = laneX(2), cy = laneY(1, EYE), l = Math.hypot(ux, uy); ux /= l; uy /= l;
    const at = (t, p, q) => { const k = (t - 2) * 5; const x = cx + ux * k - uy * off, y = cy + uy * k + ux * off; p.set(x, y, -0.2); q.set(x, y, -1.5); };
    let out = 'miss';
    s.on('hit', () => { out = 'hit'; }); s.on('bad', (b) => { out = `bad:${b.reason}`; });
    const w = hs[1]; w.velocity.set(ux * 5, uy * 5, 0); w.baseVelocity.copy(w.velocity);
    at(1.5, w.base, w.tip);
    for (let t = 1.5; t < 3 && out === 'miss'; t += 1 / 72) {
      w.prevBase.copy(w.base); w.prevTip.copy(w.tip);
      at(t, w.base, w.tip);
      s.update(t, 1 / 72, kin, { position: new THREE.Vector3(0, EYE, 0) });
    }
    return out;
  };
  const r1 = pass('cube', E, 1, 0, 0.18), r2 = pass('cube', E, 1, 0, 0.26);
  ok(r1 === 'hit' && r2 === 'miss', 'cube: a cut 0.18 m off-centre hits its face, 0.26 m off-centre misses', `${r1} / ${r2}`);
  // a diagonal note is the cube turned 45°: its corner reaches 0.2·√2 = 0.28 m along the axes
  const r3 = pass('cube', NE, 1, 0, 0.25), r4 = pass('cube', E, 1, 0, 0.25), r5 = pass('flat', NE, 1, 0, 0.25);
  ok(r3 === 'hit' && r4 === 'miss' && r5 === 'miss', 'cube: a cut clipping the top corner of a 45°-turned (NE) cube hits; not the square E cube, not the old sphere',
    `NE cube ${r3} · E cube ${r4} · NE flat ${r5}`);
  const r6 = pass('cube', N, 0, 1, -0.19), r7 = pass('cube', SW, -1, -1, 0.27);
  ok(r6 === 'hit' && r7 === 'miss', 'cube: an upward cut 0.19 m beside the centre hits; a diagonal cut 0.27 m beside a SW cube misses', `${r6} / ${r7}`);
  ok(CUBE.half === RADIUS.slash, 'cube edge = 2 × RADIUS.slash');
}

// ---------------------------------------------------------------------------------------------------------------
// 5. generated charts (report only — the generator is another module)
// ---------------------------------------------------------------------------------------------------------------
{
  let gen = null;
  try { gen = (await import('../js/chart/generate.js')).generateChart; } catch (e) { console.log(`info generated charts skipped: ${String(e.message).split('\n')[0]}`); }
  if (gen) {
    const dur = 48, beats = [], onsets = [], melody = [], values = [];
    for (let t = 0.5; t < dur; t += 0.5) beats.push(+t.toFixed(3));
    const loud = (t) => (t < 8 ? 0.4 : t < 28 ? 0.9 : t < 36 ? 0.3 : 0.8);
    beats.forEach((t, i) => {
      if (t < 2) return;
      onsets.push({ t, type: i % 2 ? 'snare' : 'kick', strength: i % 4 === 0 ? 1 : 0.7, pan: 0 });
      if (loud(t) > 0.5) onsets.push({ t: t + 0.25, type: 'hat', strength: 0.5, pan: i % 2 ? 0.4 : -0.4 });
    });
    onsets.sort((a, b) => a.t - b.t);
    for (let t = 4; t < dur - 3; t += 2) melody.push({ t, dur: t % 8 === 4 ? 1.4 : 0.5, pitch: 60 + [0, 4, 7, 12, 9, 5][(t / 2) % 6], strength: 0.8, vocal: 1 });
    for (let t = 0; t < dur; t += 0.25) values.push(loud(t));
    const analysis = { version: 1, duration: dur, bpm: 120, bpmConfidence: 1, beats, downbeats: beats.map((_, i) => i).filter((i) => i % 4 === 0), meter: 4, onsets, melody,
      sections: [{ t0: 0, t1: 8, energy: 0.4, label: 'intro' }, { t0: 8, t1: 28, energy: 0.9, label: 'chorus' }, { t0: 28, t1: 36, energy: 0.3, label: 'break' }, { t0: 36, t1: dur, energy: 0.8, label: 'outro' }],
      energy: { step: 0.25, values } };
    for (const p of LOADOUT_PRESETS) {
      const cells = [];
      for (const difficulty of ['easy', 'normal', 'hard', 'expert']) {
        try {
          const chart = gen(analysis, { difficulty, loadout: { left: p.left, right: p.right }, seed: 5, walls: true, mines: true });
          const r = play(chart, { hz: 72, noFail: true });
          const c = r.results.counts;
          const reasons = {};
          for (const b of r.log.bads) reasons[b.reason] = (reasons[b.reason] || 0) + 1;
          cells.push(`${difficulty} n${chart.notes.length} P${c.perfect} G${c.great} g${c.good} B${c.bad}${c.bad ? JSON.stringify(reasons).replace(/"/g, '') : ''} M${c.miss} beads ${r.results.beads}/${r.results.beadsTotal} walls ${r.results.wallHits} mines ${r.results.mineHits} ${(100 * r.results.percent).toFixed(0)}%` +
            `${chart.stats && chart.stats.maxScore !== r.results.maxScore ? ` maxScore ${chart.stats.maxScore}≠${r.results.maxScore}` : ''}${r.log.order.length || r.left || r.log.finishes !== 1 ? ' EVENT-ORDER?' : ''}`);
        } catch (e) { cells.push(`${difficulty} threw ${String(e.message).split('\n')[0]}`); }
      }
      console.log(`info generated ${p.id}: ${cells.join(' | ')}`);
    }
  }
}

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
