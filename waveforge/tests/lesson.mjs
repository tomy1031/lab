// tests/lesson.mjs — the first lesson (js/game/lesson.js) with every weapon, on the bundled songs and on broken analyses:
// someone who copies the ghost gets through in well under a minute, someone who does nothing is not kept, the ghost
// always hits what it shows, and the notes come slowly and on the bars. Pure Node (three only).
//   node tests/lesson.mjs
import { existsSync, readFileSync } from 'node:fs';
import { LOADOUT_PRESETS } from '../js/core/weapons.js';
import { WeaponKinematics } from '../js/game/kinematics.js';
import { GameSession } from '../js/game/session.js';
import { Lesson, LESSONS, lessonGrid, unseenWeapons, markSeen } from '../js/game/lesson.js';
import { degenerateAnalyses } from './chart-synth.mjs';

const EYE = 1.6, HZ = 72;
let failures = 0;
const ok = (cond, label, extra = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}${extra ? `  — ${extra}` : ''}`); if (!cond) failures++; };
const song = (id) => JSON.parse(readFileSync(new URL(`../songs/wf-${id}.analysis.json`, import.meta.url), 'utf8'));
const songs = ['ignition', 'aurora', 'abyss', 'lantern', 'crystal'].filter((id) => existsSync(new URL(`../songs/wf-${id}.analysis.json`, import.meta.url)));

function run(analysis, loadout, { how = 'vr', copy = true } = {}) {
  const l = new Lesson({ analysis, loadout, weapons: unseenWeapons(loadout, {}, how), how, eyeHeight: EYE });
  const session = new GameSession({ chart: l.chart, eyeHeight: EYE, noFail: true });
  l.bind(session);
  const ghost = new WeaponKinematics(), me = new WeaponKinematics(), log = { says: [], done: 0, demoMiss: 0, late: 0 };
  ghost.setLoadout(loadout); me.setLoadout(loadout);
  l.on('say', (s) => log.says.push(s)); l.on('done', () => log.done++);
  session.on('spawn', (e) => { if (e.timeToHit < 1.9) log.late++; });
  let t = l.grid.from - l.delay;
  const t0 = t;
  while (!l.over && t < t0 + 200) {
    t += 1 / HZ;
    l.update(t, 1 / HZ);
    if (l.over) break;
    ghost.update(1 / HZ, l.bot.hands, {}); me.update(1 / HZ, copy ? l.bot.hands : [{ connected: false }, { connected: false }], {});
    session.update(t, 1 / HZ, l.demoAt(t) ? ghost : me, null);
  }
  for (const n of l.notes) if (n.demo && n.done && !n.ok) log.demoMiss++;
  let gap = Infinity;
  for (let i = 1; i < l.notes.length; i++) gap = Math.min(gap, l.notes[i].t - l.notes[i - 1].t);
  return { l, log, seconds: t - t0, gap, mine: l.notes.filter((n) => !n.demo), session };
}

for (const p of LOADOUT_PRESETS) {
  const lo = { left: p.left, right: p.right }, times = [], idle = [];
  let good = true, why = '';
  for (const id of songs) for (const how of ['vr', 'mouse', 'touch']) {
    const r = run(song(id), lo, { how }), z = run(song(id), lo, { how, copy: false });
    times.push(r.seconds); idle.push(z.seconds);
    const all = r.mine.every((n) => n.ok) && r.log.demoMiss === 0 && z.log.demoMiss === 0 && r.log.done === 1 && z.log.done === 1 && r.gap > 1.2 && r.log.late === 0 && r.log.says.every((s) => s.text);
    if (!all) { good = false; why = `${id} ${how}: ${r.mine.filter((n) => !n.ok).length} not hit, ghost missed ${r.log.demoMiss} / ${z.log.demoMiss}, gap ${r.gap.toFixed(2)}, late ${r.log.late}, done ${r.log.done} ${z.log.done}`; }
  }
  ok(good, `${p.name}: copying the ghost hits everything, on every song and way of playing`, why || `${Math.min(...times).toFixed(0)}–${Math.max(...times).toFixed(0)} s, doing nothing ${Math.max(...idle).toFixed(0)} s`);
  ok(Math.max(...times) <= 36 && Math.max(...idle) <= 62, `${p.name}: … and is over soon`);
}
{ let bad = '';
  for (const [name, a] of [...Object.entries(degenerateAnalyses()), ['null', null], ['empty', {}]]) {
    try { const r = run(a, { left: 'blade', right: 'blade' }); if (r.log.done !== 1 || !r.mine.every((n) => n.ok) || r.gap < 1.2 || r.seconds > 60) bad += ` ${name}(${r.seconds.toFixed(0)} s, gap ${r.gap.toFixed(2)})`; } catch (e) { bad += ` ${name}: ${e.message}`; }
  }
  ok(!bad, 'songs with broken or strange analyses still get a lesson', bad); }
{ const g = lessonGrid(song('ignition')), a = song('ignition'), bars = a.downbeats.map((i) => a.beats[i]);
  ok([0, 1, 2, 9].every((i) => bars.some((b) => Math.abs(b - g.at(i)) < 1e-6)), 'the notes come on the bars of the song', `from ${g.from.toFixed(2)} s`); }
{ const lo = { left: 'shield', right: 'blade' };
  let seen = markSeen({}, ['blade'], 'vr');
  ok(unseenWeapons(lo, seen, 'vr').join() === 'shield' && unseenWeapons(lo, seen, 'mouse').join() === 'blade,shield' && unseenWeapons(lo, markSeen(seen, ['shield'], 'vr'), 'vr').length === 0, 'each weapon is taught once, for the headset and for the pointer');
  ok(Object.values(LESSONS).flat().every((p) => p.say.filter(Boolean).every((t) => t.length <= 20)), 'every sentence is short enough to take in while a note is coming'); }
console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
