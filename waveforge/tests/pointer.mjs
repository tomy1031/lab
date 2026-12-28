// tests/pointer.mjs — playing with a mouse or a finger (js/game/pointer.js): a careful hand on one cursor plays the
// charts of the bundled songs with every weapon; a lazy, a wrong and an absent one do not. Pure Node (three only).
//   node tests/pointer.mjs
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { DIR_VECTORS, DIFFICULTIES } from '../js/core/constants.js';
import { LOADOUT_PRESETS, normalizeLoadout } from '../js/core/weapons.js';
import { generateChart } from '../js/chart/generate.js';
import { GameSession } from '../js/game/session.js';
import { PointerPlayer } from '../js/game/pointer.js';

const EYE = 1.6, HZ = 60;
let failures = 0;
const ok = (cond, label, extra = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}${extra ? `  — ${extra}` : ''}`); if (!cond) failures++; };
const songs = ['ignition', 'aurora', 'crystal'].map((id) => new URL(`../songs/wf-${id}.analysis.json`, import.meta.url)).filter((u) => existsSync(u)).map((u) => JSON.parse(readFileSync(u, 'utf8')));

/** The game's window: eye 0.6 m behind the player's place, 80° (aspect: a PC, or a phone held upright from further back). */
function windowCamera(aspect) {
  const cam = new THREE.PerspectiveCamera(80, aspect, 0.05, 4000);
  cam.position.set(0, EYE, aspect < 1 ? 1.6 : 0.6); cam.updateMatrixWorld(true);
  return cam;
}

/**
 * One run. The hand knows where each note will be on the screen at its time: it goes there and, for a blade, sweeps
 * through it. opts: flip (sweeps the other way), speed (length of a sweep in NDC), touch (the finger lifts in between).
 */
function run(chart, { aspect = 16 / 9, flip = false, len = 0.3, touch = false, idle = false } = {}) {
  const session = new GameSession({ chart, eyeHeight: EYE, noFail: true });
  const cam = windowCamera(aspect), pl = new PointerPlayer({ session, loadout: chart.loadout, eyeHeight: EYE });
  const pointer = { cursor: { x: 0, y: 0 }, on: !touch, jumps: 0, presses: 0 };
  const log = { bads: 0 };
  if (process.env.DBG) session.on('miss', (m) => console.log('miss', m.entity.kind, m.entity.t.toFixed(2), m.entity.hand, m.entity.dir));
  session.on('bad', (b) => { log.bads++; log.why = b.reason; });
  const v = new THREE.Vector3(), jobs = [];
  // what to do: the notes (one of each double), and the beads as points to pass
  const probe = new GameSession({ chart, eyeHeight: EYE, noFail: true });
  const at = new Map();
  probe.on('spawn', (e) => at.set(e, 1));
  for (let t = 0; t < chart.duration; t += 0.01) { probe.update(t, 0.01, null, null); for (const e of at.keys()) if (Math.abs(e.timeToHit) <= 0.006 && !e._job) { e._job = 1; v.copy(e.pos).project(cam); jobs.push({ t: e.t, x: v.x, y: v.y, kind: e.type === 'bead' ? 'bead' : e.kind, dir: e.dir, hand: e.hand }); } }
  jobs.sort((a, b) => a.t - b.t);
  const plan = jobs.filter((j, i) => !(i && j.kind !== 'bead' && jobs[i - 1].kind !== 'bead' && j.t - jobs[i - 1].t < 0.02));
  const key = [{ t: -1, x: 0, y: 0 }];
  for (const j of plan) {
    if (j.kind === 'slash') {
      const d = j.dir < 8 ? DIR_VECTORS[j.dir] : [0, -1], s = (flip ? -1 : 1) * len / 2;
      key.push({ t: j.t - 0.05, x: j.x - d[0] * s / aspect, y: j.y - d[1] * s, down: true }, { t: j.t + 0.05, x: j.x + d[0] * s / aspect, y: j.y + d[1] * s, up: true });
    } else key.push({ t: j.t, x: j.x, y: j.y, press: j.kind !== 'bead', down: j.kind === 'guard' || j.kind === 'bead' });
  }
  key.sort((a, b) => a.t - b.t);
  let k = 0;
  for (let t = -0.5; t < chart.duration + 1 && session.state === 'running'; t += 1 / HZ) {
    if (!idle) {
      while (k + 1 < key.length && key[k + 1].t <= t) {
        k++;
        if (key[k].press) { pointer.presses++; if (touch) { pointer.jumps++; pointer.on = true; } }
        if (touch && key[k].down && !pointer.on) { pointer.on = true; pointer.jumps++; }
        if (touch && key[k].up) pointer.on = false;
      }
      const a = key[k], b = key[Math.min(k + 1, key.length - 1)], u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1;
      pointer.cursor.x = a.x + (b.x - a.x) * u; pointer.cursor.y = a.y + (b.y - a.y) * u;
    }
    pl.update(t, 1 / HZ, pointer, cam);
    session.update(t, 1 / HZ, pl.kin, null);
  }
  for (const h of pl.hands) if (![h.position.x, h.quaternion.x, h.aimQuaternion.w].every(Number.isFinite)) log.nan = true;
  const r = session.results(), c = r.counts, hits = c.perfect + c.great + c.good;
  return { ...r, hits, share: hits / Math.max(1, r.notesTotal), log };
}

const chartFor = (a, d, p) => generateChart(a, { difficulty: d, loadout: { left: p.left, right: p.right }, seed: 3, walls: false });
for (const p of LOADOUT_PRESETS) {
  const line = [];
  let worst = 1, bads = 0, nan = false, beads = 0, beadsAll = 0;
  for (const d of DIFFICULTIES) for (const a of songs) {
    const r = run(chartFor(a, d.id, p));
    if (d.id !== 'expert' && d.id !== 'hard') { worst = Math.min(worst, r.share); beads += r.beads; beadsAll += r.beadsTotal; }
    bads += r.log.bads; nan = nan || r.log.nan;
    if (a === songs[0]) line.push(`${d.id} ${(100 * r.share).toFixed(0)}% (${r.rank})`);
  }
  ok(worst >= 0.97 && !nan, `${p.name}: one mouse plays easy and normal`, `${line.join(' · ')} · beads ${beads}/${beadsAll} · bad ${bads}`);
}
const blades = LOADOUT_PRESETS[0], c0 = chartFor(songs[0], 'normal', blades);
{ const r = run(c0, { flip: true }); const any = c0.notes.filter((n) => n.dir === 8).length;
  ok(r.share < 0.45 && r.log.bads === 0, 'sweeping the wrong way cuts little (the way back to the next note cuts some), and costs nothing but the miss', `${r.hits} of ${r.notesTotal}, ${any} round, bad ${r.log.bads}`); }
{ const r = run(c0, { idle: true }); ok(r.hits === 0 && r.log.bads === 0, 'an idle cursor: only misses', `${r.hits} hits, ${r.log.bads} bad`); }
for (const p of [blades, LOADOUT_PRESETS[3], LOADOUT_PRESETS[1]]) {
  const r = run(chartFor(songs[0], 'normal', p), { aspect: 9 / 19, touch: true, len: 0.24 });
  ok(r.share >= 0.95, `${p.name}: one finger on an upright phone`, `${(100 * r.share).toFixed(0)}% ${r.rank}`);
}
console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
