// tests/autotiming.mjs — automatic timing correction (js/game/autotiming.js): node tests/autotiming.mjs
// 1. the policy on synthetic error sets (perfect, scattered, weak, bot, caps, global suggestion);
// 2. the sign, proven in the headless sim: a player who is constantly late (or early) by L plays the same song again
//    and again; each run is judged on song time = clock − offset (as js/audio/engine.js does), the policy moves the
//    song's offset after each run, and the measured median must go to ≈ 0 and stay there, without oscillating.

import { DIFFICULTIES } from '../js/core/constants.js';
import { WeaponKinematics } from '../js/game/kinematics.js';
import { GameSession } from '../js/game/session.js';
import { Bot } from '../js/game/bot.js';
import { makeRng } from '../js/core/rng.js';
import { generateChart } from '../js/chart/generate.js';
import { Settings } from '../js/core/settings.js';
import {
  AUTO_TIMING, MEASURED_KINDS, TimingCollector, summarize, decideSongCorrection, recordRun, suggestGlobal, shiftForGlobal,
  offsetSettings,
} from '../js/game/autotiming.js';

const VERBOSE = process.argv.includes('-v');
let failures = 0;
function ok(cond, label, extra = '') {
  if (cond) console.log(`ok   ${label}${extra ? '  — ' + extra : ''}`);
  else { failures++; console.log(`FAIL ${label}${extra ? '  — ' + extra : ''}`); }
}
const C = AUTO_TIMING;
const gauss = (rng) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
const sample = (n, mean, sd, seed) => { const r = makeRng(seed); return Array.from({ length: n }, () => mean + sd * gauss(r)); };

// ---------------------------------------------------------------------------------------------------------------
// 1. policy
// ---------------------------------------------------------------------------------------------------------------
{
  const s = summarize([1, 2, 3, 100, -4]);
  ok(s.n === 5 && s.median === 2 && s.spread < 5, 'summary: median and MAD spread ignore a wild hit', JSON.stringify(s));
  const perfect = decideSongCorrection({ summary: summarize(sample(200, 0, 12, 1)), songOffsetMs: 0 });
  ok(perfect.stepMs === 0, 'perfect player: no change', perfect.reason);
  const small = decideSongCorrection({ summary: summarize(sample(400, 5, 6, 2)), songOffsetMs: 0 });
  ok(small.stepMs === 0 && small.reason === 'small' && small.tendency === 'ok', 'a small median (5 ms) does nothing', small.reason);
  const late = decideSongCorrection({ summary: summarize(sample(150, 24, 18, 3)), songOffsetMs: 0 });
  ok(late.stepMs > 0 && late.stepMs <= C.maxStep && late.tendency === 'late', 'late hits → the song offset grows (capped step)', `step ${late.stepMs}`);
  const early = decideSongCorrection({ summary: summarize(sample(150, -24, 18, 4)), songOffsetMs: 0 });
  ok(early.stepMs < 0 && early.stepMs >= -C.maxStep, 'early hits → the song offset shrinks', `step ${early.stepMs}`);
  const scattered = decideSongCorrection({ summary: summarize(sample(300, 30, 70, 5)), songOffsetMs: 0 });
  ok(scattered.stepMs === 0 && scattered.reason === 'scattered', 'scattered player (sd 70 ms): nothing', scattered.reason);
  const weak = decideSongCorrection({ summary: summarize(sample(15, 30, 10, 6)), songOffsetMs: 0 });
  ok(weak.stepMs === 0 && weak.reason === 'few', 'few hits: nothing', weak.reason);
  const unsure = decideSongCorrection({ summary: summarize(sample(26, 10, 38, 7)), songOffsetMs: 0 });
  ok(unsure.stepMs === 0, 'a noisy small median is not trusted', `${unsure.reason}`);
  const bot = decideSongCorrection({ summary: summarize(sample(300, 30, 3, 8)), songOffsetMs: 0, autoplay: true });
  ok(bot.stepMs === 0 && !bot.qualifies && bot.reason === 'bot', 'the bot / autoplay never teaches it');
  const capped = decideSongCorrection({ summary: summarize(sample(300, 60, 10, 9)), songOffsetMs: C.maxSong });
  ok(capped.stepMs === 0 && capped.newOffsetMs === C.maxSong && capped.reason === 'cap', 'the song offset stays within its cap');

  // a scattered / weak player over many runs: the offset must not wander
  let off = 0, maxAbs = 0;
  for (let i = 0; i < 40; i++) {
    const errs = i % 2 ? sample(18, 40 * gauss(makeRng(i)), 30, 100 + i) : sample(220, 15 * gauss(makeRng(i + 50)), 75, 200 + i);
    const d = decideSongCorrection({ summary: summarize(errs), songOffsetMs: off });
    off = d.newOffsetMs; maxAbs = Math.max(maxAbs, Math.abs(off));
  }
  ok(maxAbs === 0, 'a scattered or weak player over 40 runs leaves the offset at 0', `max |offset| ${maxAbs}`);

  // collector: only the measured kinds, preallocated, capped
  const tc = new TimingCollector(4);
  const fake = { on(type, fn) { this.fn = fn; return () => {}; } };
  tc.bind(fake);
  for (const [kind, e] of [['slash', 0.01], ['guard', 0.5], ['shot', -0.3], ['punch', -0.02], ['smash', 0.03], ['slash', 0], ['slash', 0.9]]) fake.fn({ entity: { kind }, timingError: e });
  ok(tc.n === 4 && Math.abs(tc.values[1] + 20) < 1e-3 && MEASURED_KINDS.join() === 'slash,smash,punch', 'collector keeps slash / smash / punch only, in a fixed array', `n ${tc.n}`);

  // global suggestion
  const now = Date.UTC(2026, 0, 1);
  let runs = [];
  runs = recordRun(runs, { songId: 'a', at: now, need: 32 });
  runs = recordRun(runs, { songId: 'b', at: now, need: 26 });
  ok(suggestGlobal(runs, now, 0) === null, 'global: two songs are not enough');
  runs = recordRun(runs, { songId: 'c', at: now, need: 38 });
  const g = suggestGlobal(runs, now, 0);
  ok(g && g.amountMs === 30 && g.songs === 3, 'global: three songs agreeing → suggest the common amount', JSON.stringify(g));
  ok(suggestGlobal(runs, now, 30) === null, 'global: nothing once the global offset has moved by it');
  ok(suggestGlobal(recordRun(runs, { songId: 'd', at: now, need: -20 }), now, 0) === null, 'global: a song pointing the other way blocks it');
  ok(suggestGlobal(recordRun(runs, { songId: 'd', at: now, need: 75 }), now, 0) === null, 'global: songs that disagree in size block it');
  ok(suggestGlobal(runs, now + 90 * 86400e3, 0) === null, 'global: old runs do not count');
  ok(shiftForGlobal(28, 30) === 0 && shiftForGlobal(45, 30) === 15 && shiftForGlobal(-12, 30) === -12 && shiftForGlobal(0, 30) === 0,
    'global accepted: same-direction song offsets give it back (never flipped)');

  // the audio engine's view of the settings: global + song
  const st = new Settings();
  const view = offsetSettings(st);
  const seen = [];
  view.on('change', (e) => { if (e.key === 'audioOffsetMs') seen.push(view.get('audioOffsetMs')); });
  st.set('audioOffsetMs', 20); view.setExtraMs(12); view.setExtraMs(12); view.setExtraMs(0);
  ok(seen.join() === '20,32,20' && st.get('audioOffsetMs') === 20 && view.get('musicVolume') === st.get('musicVolume'),
    'offsetSettings: the engine sees global + song, change events pass through', seen.join());
}

// ---------------------------------------------------------------------------------------------------------------
// 2. convergence in the sim
// ---------------------------------------------------------------------------------------------------------------
const EYE = 1.6;
function analysisOf(dur = 40) {
  const beats = [], onsets = [], melody = [], values = [];
  for (let t = 0.5; t < dur; t += 0.5) beats.push(+t.toFixed(3));
  beats.forEach((t, i) => { if (t >= 2) onsets.push({ t, type: i % 2 ? 'snare' : 'kick', strength: i % 4 === 0 ? 1 : 0.7, pan: 0 }); });
  for (let t = 4; t < dur - 3; t += 2) melody.push({ t, dur: 0.5, pitch: 60 + [0, 4, 7, 12, 9, 5][(t / 2) % 6], strength: 0.8, vocal: 1 });
  for (let t = 0; t < dur; t += 0.25) values.push(0.8);
  return { version: 1, duration: dur, bpm: 120, bpmConfidence: 1, beats, downbeats: beats.map((_, i) => i).filter((i) => i % 4 === 0), meter: 4,
    onsets, melody, sections: [{ t0: 0, t1: dur, energy: 0.8, label: 'verse' }], energy: { step: 0.25, values } };
}

/**
 * One run of a player who hits late by lateMs (− = early), e.g. because the sound reaches them late: they act on the
 * real clock shifted by their lateness (the bot is updated at clock − late), and since they swing at the note where it
 * really is at that moment, their whole body is moved along the note's path by speed × (lateness − offset) (the swing
 * is the bot's, translated). The game judges on song time = clock − offset (ms → s), as the engine does.
 */
function playRun(chart, { lateMs = 0, wobbleMs = 0, offsetMs = 0, hz = 72, seed = 3 }) {
  const session = new GameSession({ chart, eyeHeight: EYE, speedScale: 1, noFail: true, noteShape: 'cube' });
  const kin = new WeaponKinematics();
  kin.setLoadout(chart.loadout);
  const bot = new Bot({ chart, eyeHeight: EYE, speedScale: 1, bladeTiltDeg: 0, noteShape: 'cube' });
  const tc = new TimingCollector();
  tc.bind(session);
  const rng = makeRng(seed);
  const late = (t) => (lateMs + wobbleMs * Math.sin(t * 2.1) * Math.sin(t * 0.37 + 1)) / 1000;
  const copy = (h) => ({ ...h, position: h.position.clone(), aimPosition: h.aimPosition.clone(), quaternion: h.quaternion.clone(), aimQuaternion: h.aimQuaternion.clone() });
  const hands = [copy(bot.hands[0]), copy(bot.hands[1])];
  const head = { position: bot.head.position.clone() };
  let clock = -0.8;
  const end = chart.duration + 4;
  while (clock < end && session.state === 'running') {
    const dt = (1 / hz) * (1 + 0.2 * (rng() * 2 - 1));
    clock += dt;
    const l = late(clock);
    bot.update(clock - l, dt);
    const dz = chart.speed * (l - offsetMs / 1000);
    for (let i = 0; i < 2; i++) {
      const b = bot.hands[i], h = hands[i];
      Object.assign(h, { ...b, position: h.position, aimPosition: h.aimPosition, quaternion: h.quaternion, aimQuaternion: h.aimQuaternion });
      h.position.copy(b.position).setZ(b.position.z + dz);
      h.aimPosition.copy(b.aimPosition).setZ(b.aimPosition.z + dz);
      h.quaternion.copy(b.quaternion); h.aimQuaternion.copy(b.aimQuaternion);
    }
    head.position.copy(bot.head.position).setZ(bot.head.position.z + dz);
    kin.update(dt, hands, { bladeTiltDeg: 0 });
    session.update(clock - offsetMs / 1000, dt, kin, head);
  }
  return { summary: tc.summary(), results: session.results() };
}

function converge(chart, lateMs, runs = 10, o = {}) {
  let off = 0;
  const trail = [];
  for (let i = 0; i < runs; i++) {
    const r = playRun(chart, { lateMs, offsetMs: off, seed: 11 + i, ...o });
    const d = decideSongCorrection({ summary: r.summary, songOffsetMs: off });
    trail.push({ off, median: r.summary.median, spread: r.summary.spread, n: r.summary.n, step: d.stepMs, reason: d.reason, counts: r.results.counts });
    off = d.newOffsetMs;
  }
  return { off, trail };
}
const fmt = (trail) => trail.map((x) => `${x.off}:${x.median.toFixed(1)}`).join(' ');

{
  const analysis = analysisOf(40);
  const loadouts = [{ left: 'blade', right: 'blade' }, { left: 'gauntlet', right: 'hammer' }];
  for (const loadout of loadouts) {
    const chart = generateChart(analysis, { difficulty: 'normal', loadout, seed: 5, walls: false, mines: false });
    const lk = `${loadout.left}/${loadout.right}`;
    // the perfect player (the bot itself, not autoplay): its own geometric bias must sit in the dead zone
    const base = playRun(chart, {});
    // (the Bot aims its hammer / gauntlet strokes EARLY = 12 ms before note.t on purpose — js/game/bot.js — so only its
    // blades are a perfect player; with the others the runs below converge from that bias)
    const b = decideSongCorrection({ summary: base.summary, songOffsetMs: 0 });
    if (loadout.left === 'blade') ok(b.stepMs === 0, `${lk}: a perfect player changes nothing`, `n ${base.summary.n}, median ${base.summary.median.toFixed(1)} ms, spread ${base.summary.spread.toFixed(1)} ms, ${b.reason}`);
    else console.log(`info ${lk}: the bot's own bias ${base.summary.median.toFixed(1)} ms (n ${base.summary.n})`);
    for (const L of [40, -40, 25]) {
      const { off, trail } = converge(chart, L, 10);
      const meds = trail.map((x) => x.median);
      const settled = meds.slice(-4);
      const signs = trail.map((x) => Math.sign(x.step)).filter((s) => s !== 0);
      const monotone = signs.every((s) => s === signs[0]);
      const tail = trail.slice(-4).every((x) => x.off === trail[trail.length - 1].off);
      ok(Math.abs(meds[0] - (L + base.summary.median)) < 6, `${lk} late ${L} ms: the first run measures the lateness`, `median ${meds[0].toFixed(1)} ms`);
      ok(settled.every((m) => Math.abs(m) < C.deadZone + 2) && monotone && tail && Math.sign(off) === Math.sign(L),
        `${lk} late ${L} ms: converges to ≈ 0 and stays (monotone steps, no oscillation)`, `offset:median ${fmt(trail)} → offset ${off} ms`);
      if (VERBOSE) console.log(trail);
    }
    // a scattered player (the lateness wobbles up to ±110 ms): the offset stays
    const sc = converge(chart, 15, 5, { wobbleMs: 110 });
    ok(sc.off === 0, `${lk}: a scattered player does not drag the offset`, `${sc.trail.map((x) => `${x.reason}(${x.spread.toFixed(0)} ms)`).join(' ')}`);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// 3. the library: the offset belongs to an analysis (uploads: swap / re-analysis; built-ins: kv + fingerprint)
// ---------------------------------------------------------------------------------------------------------------
{
  const { Library } = await import('../js/store/library.js');
  const stores = new Map();
  const st = (s) => { if (!stores.has(s)) stores.set(s, new Map()); return stores.get(s); };
  const clone = (v) => (v instanceof Blob ? v : structuredClone(v));
  const db = {
    async get(s, k) { const v = st(s).get(k); return v === undefined ? undefined : clone(v); },
    async put(s, v, k) { st(s).set(k === undefined ? v.id : k, clone(v)); },
    async delete(s, k) { st(s).delete(k); },
    async getAll(s) { return [...st(s).values()].map(clone); },
    async keys(s) { return [...st(s).keys()]; },
    async batch(ops) { for (const o of ops) { if ('delete' in o) st(o.store).delete(o.delete); else st(o.store).set(o.key === undefined ? o.value.id : o.key, clone(o.value)); } },
  };
  const ana = (bpm, version = 2) => ({ version, duration: 1, bpm, bpmConfidence: 1, beats: [0, 0.5], downbeats: [0], meter: 4, onsets: [], melody: [], sections: [], energy: { step: 0.25, values: [0, 0, 0, 0] } });
  let builtinAnalysis = ana(128);
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    const json = (o) => ({ ok: true, json: async () => structuredClone(o) });
    if (u.endsWith('/songs/index.json')) return json([{ id: 'wf-zeta', title: 'ゼータ', file: 'zeta.ogg', analysis: 'zeta.analysis.json', duration: 1, bpm: 128 }]);
    if (u.endsWith('/songs/zeta.analysis.json')) return json(builtinAnalysis);
    return { ok: false };
  };
  const oldMeta = { id: 'u-a-0001', title: 'old', artist: '', source: 'user', duration: 1, bpm: 100, hue: 1, status: 'ready', addedAt: 1, analysisSource: 'device', analysisVersion: 2, analyzedAt: 5 };
  await db.put('songs', oldMeta); await db.put('analysis', ana(100), 'u-a-0001'); await db.put('audio', new Blob([new Uint8Array(64)]), 'u-a-0001');
  const audio = { decode: async () => ({ duration: 1, sampleRate: 8000, numberOfChannels: 1, length: 8000, getChannelData: () => new Float32Array(8000) }) };
  let nextBpm = 140;
  const make = () => new Library({ audio, db, analyze: async () => ana(nextBpm), analysisVersion: 2 });
  let lib = make(); await lib.init();
  const out = {};
  out.legacy = lib.timingOffset('u-a-0001') === 0 && JSON.stringify(await db.get('songs', 'u-a-0001')) === JSON.stringify(oldMeta);
  await lib.setTimingOffset('u-a-0001', 14.4);
  await lib.reanalyze('u-a-0001');
  const s1 = lib.get('u-a-0001');
  out.fresh = `${lib.timingOffset('u-a-0001')}/${s1.prevAnalysis && s1.prevAnalysis.timingOffsetMs}/${s1.bpm}`;
  await lib.setTimingOffset('u-a-0001', -6);
  await lib.restoreAnalysis('u-a-0001');
  out.back = `${lib.timingOffset('u-a-0001')}/${lib.get('u-a-0001').prevAnalysis.timingOffsetMs}/${lib.get('u-a-0001').bpm}`;
  lib = make(); await lib.init();
  out.reload = `${lib.timingOffset('u-a-0001')}/${lib.get('u-a-0001').prevAnalysis.timingOffsetMs}`;
  await lib.restoreAnalysis('u-a-0001');
  out.again = `${lib.timingOffset('u-a-0001')}/${lib.get('u-a-0001').prevAnalysis.timingOffsetMs}`;
  // built-in
  await lib.getAnalysis('wf-zeta');
  await lib.setTimingOffset('wf-zeta', 9);
  lib = make(); await lib.init();
  out.builtin = lib.timingOffset('wf-zeta') + '/' + (await lib.getAnalysis('wf-zeta')).bpm + '/' + lib.timingOffset('wf-zeta');
  builtinAnalysis = ana(129);
  lib = make(); await lib.init();
  await lib.getAnalysis('wf-zeta');
  out.regenerated = lib.timingOffset('wf-zeta');
  builtinAnalysis = ana(128);
  lib = make(); await lib.init(); await lib.getAnalysis('wf-zeta');
  // the global offset moved by +10: same-direction offsets give it back
  out.mapped = await lib.mapTimingOffsets((v) => shiftForGlobal(v, 10));
  out.after = `${lib.timingOffset('u-a-0001')}/${lib.get('u-a-0001').prevAnalysis.timingOffsetMs}/${lib.timingOffset('wf-zeta')}`;
  globalThis.fetch = realFetch;
  ok(out.legacy, 'library: a stored song without the field loads unchanged, offset 0');
  ok(out.fresh === '0/14/140', 'library: a new analysis starts at 0; the learned offset stays with the previous one', out.fresh);
  ok(out.back === '14/-6/100' && out.reload === '14/-6' && out.again === '-6/14', 'library: swapping analyses swaps their offsets (and survives a reload)', `${out.back} ${out.reload} ${out.again}`);
  ok(out.builtin === '9/128/9' && out.regenerated === 0, 'library: built-in offset kept in kv, back to 0 when its analysis file changes', `${out.builtin} → ${out.regenerated}`);
  ok(out.mapped === 2 && out.after === '-6/4/0', 'library: mapTimingOffsets covers current, previous and built-in offsets', `${out.mapped} ${out.after}`);
}

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
