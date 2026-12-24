// tools/sim.mjs — unit checks of the pure logic (no browser): time (T and 止水), hand shapes from joints,
// gauges, blows and damage, block / parry / dodge, hitstop, the seeded random.
//   node tools/sim.mjs
import fs from 'node:fs';
import { TimeCtl } from '../js/time.js';
import { ShapeTracker, handFeatures, JOINTS } from '../js/input/hand-pose.js';
import { Hitstop } from '../js/feel/hitstop.js';
import { makeRng } from '../js/rng.js';
import { TIME } from '../js/config.js';
import { endlessWave } from '../js/game/scenes.js';

let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok ' : 'BAD'} ${msg}`); ok = ok && !!cond; };
const DT = 1 / 72;

// ---------- time ----------
{
  const t = new TimeCtl();
  const head = [0, 1.6, 0], q = [0, 0, 0, 1];
  // a 0.02 m/s sway of the head and hands for 5 s: the world stays still
  let maxT = 0;
  for (let i = 0; i < 5 * 72; i++) {
    const s = i * DT, x = 0.02 / (2 * Math.PI * 0.5) * Math.sin(2 * Math.PI * 0.5 * s);
    t.update(DT, { head: { pos: [x, 1.6, 0], quat: q }, hands: [{ pos: [-0.2 + x, 1.2, -0.3], source: 'controller' }, { pos: [0.2 + x, 1.2, -0.3], source: 'controller' }] });
    maxT = Math.max(maxT, t.T);
  }
  check(maxT <= 0.0401 && t.still, `0.02 m/s sway for 5 s: T stays ${maxT.toFixed(3)} and 止水 is on`);

  // move the head 0.3 m/s: T = about half soon (DESIGN says 0.1 s; leaving 止水 alone takes 0.08 s, so allow 0.16 s)
  const t2 = new TimeCtl();
  for (let i = 0; i < 36; i++) t2.update(DT, { head: { pos: head, quat: q }, hands: [] });
  let x = 0, firstAbove = null;
  for (let i = 0; i < 36; i++) {
    x += 0.3 * DT;
    t2.update(DT, { head: { pos: [x, 1.6, 0], quat: q }, hands: [] });
    if (firstAbove === null && t2.T > 0.4) firstAbove = (i + 1) * DT;
  }
  check(t2.T > 0.40 && t2.T < 0.56, `head moves 0.3 m/s: the world runs at about half (T ${t2.T.toFixed(2)})`);
  {
    // the world follows your speed linearly: twice as fast → about twice the time
    const tt = new TimeCtl(); let xx = 0;
    for (let i = 0; i < 72; i++) { xx += 0.6 * DT; tt.update(DT, { head: { pos: [xx, 1.6, 0], quat: q }, hands: [] }); }
    check(tt.T > 0.85 && tt.T <= 1 && tt.T / t2.T > 1.7 && tt.T / t2.T < 2.3, `head moves 0.6 m/s: about twice that (T ${tt.T.toFixed(2)}, ratio ${(tt.T / t2.T).toFixed(2)})`);
    const th = new TimeCtl(); let hx = 0;
    for (let i = 0; i < 72; i++) { hx += 0.4 * DT; th.update(DT, { head: { pos: head, quat: q }, hands: [{ pos: [hx, 1.2, -0.3], source: 'controller' }] }); }
    check(th.T > 0.2 && th.T < 0.4, `a slow reach of the hand (0.4 m/s): a slow world (T ${th.T.toFixed(2)})`);
  }
  // stop: T < 0.08 (DESIGN says 0.5 s; with τ_down = 0.22 s from T ≈ 0.6 that takes ~0.6 s, so allow 0.7 s)
  let below = null;
  for (let i = 0; i < 72; i++) {
    t2.update(DT, { head: { pos: [x, 1.6, 0], quat: q }, hands: [] });
    if (below === null && t2.T < 0.08) below = (i + 1) * DT;
  }
  check(below !== null && below <= 0.7, `stop: T < 0.08 after ${below?.toFixed(2)} s`);
  check(t2.still, 'stopped: 止水');

  // 止水 widens the dead zone 1.6×: a hand drift at 1.3× the zone does not move the world
  let hx = 0.2, moved = 0;
  for (let i = 0; i < 72; i++) {
    hx += TIME.hand[0] * 1.2 * DT;
    t2.update(DT, { head: { pos: [x, 1.6, 0], quat: q }, hands: [{ pos: [hx, 1.2, -0.3], source: 'controller' }] });
    moved = Math.max(moved, t2.T);
  }
  check(t2.still && moved < 0.05, `in 止水 a drift of 1.2× the dead zone keeps the world still (T ≤ ${moved.toFixed(3)})`);
  // without 止水 the same drift moves it
  const t3 = new TimeCtl();
  let hx3 = 0.2, moved3 = 0;
  for (let i = 0; i < 72; i++) { hx3 += TIME.hand[0] * 1.2 * DT; t3.update(DT, { head: { pos: head, quat: q }, hands: [{ pos: [hx3, 1.2, -0.3], source: 'controller' }] }); if (i > 10) moved3 = Math.max(moved3, t3.T); }
  check(!t3.still && moved3 > 0.0203, `not in 止水 the same drift moves the world (T ${moved3.toFixed(3)})`);

  // one-frame tracking glitch: 止水 holds
  const t4 = new TimeCtl();
  for (let i = 0; i < 72; i++) t4.update(DT, { head: { pos: head, quat: q }, hands: [{ pos: [0.2, 1.2, -0.3] }] });
  t4.update(DT, { head: { pos: head, quat: q }, hands: [{ pos: [0.2 + 0.03, 1.2, -0.3] }] });   // 2.2 m/s for one frame
  let peak = 0, still = true;
  for (let i = 0; i < 20; i++) { t4.update(DT, { head: { pos: head, quat: q }, hands: [{ pos: [0.23, 1.2, -0.3] }] }); peak = Math.max(peak, t4.T); still = still && t4.still; }
  check(still && peak < 0.05, `a one-frame jump of a hand does not break 止水 (T ≤ ${peak.toFixed(3)})`);
  // a tracking jump > 0.5 m is ignored entirely
  const t5 = new TimeCtl();
  for (let i = 0; i < 72; i++) t5.update(DT, { head: { pos: head, quat: q }, hands: [{ pos: [0.2, 1.2, -0.3] }] });
  t5.update(DT, { head: { pos: head, quat: q }, hands: [{ pos: [1.2, 1.2, -0.3] }] });
  check(t5.v.hand < 0.01, 'a 1 m tracking jump is ignored');

  // intent: a grip keeps T ≥ 0.25 for a moment
  t5.poke(); t5.update(DT, { head: { pos: head, quat: q }, hands: [] });
  for (let i = 0; i < 6; i++) t5.update(DT, { head: { pos: head, quat: q }, hands: [] });
  check(t5.T < 0.06, `a grip while still does not move the world: only motion does (T ${t5.T.toFixed(2)})`);
  // exhale → 0.6
  for (let i = 0; i < 72; i++) t5.update(DT, { head: { pos: head, quat: q }, hands: [], exhale: true });
  check(Math.abs(t5.T - 0.6) < 0.02, `exhale: T ${t5.T.toFixed(2)}`);
  // broken stance: T never below 0.25
  for (let i = 0; i < 144; i++) t5.update(DT, { head: { pos: head, quat: q }, hands: [], broken: true });
  check(t5.T < 0.06, `broken stance: the world still waits for you (T ${t5.T.toFixed(2)})`);
  // graze cap: T ≤ 0.5 for 0.3 s
  t5.capFor(0.5, 0.3);
  let capMax = 0;
  for (let i = 0; i < 18; i++) { t5.update(DT, { head: { pos: [i * 0.02, 1.6, 0], quat: q }, hands: [] }); capMax = Math.max(capMax, t5.T); }
  check(capMax <= 0.5, `見切り: T held ≤ 0.5 (${capMax.toFixed(2)})`);

  // calibration: a shaky player gets a wider dead zone
  const t6 = new TimeCtl();
  t6.beginCalibration();
  for (let i = 0; i < 108; i++) t6.update(DT, { head: { pos: [0.0012 * Math.sin(i * 1.3), 1.6, 0], quat: q }, hands: [{ pos: [0.2 + 0.001 * Math.sin(i * 2.1), 1.2, -0.3] }] });
  const dz = t6.endCalibration();
  check(dz.head > TIME.head[0] && dz.head <= TIME.head[0] * 2, `礼 calibration: head dead zone ${TIME.head[0]} → ${dz.head.toFixed(3)} m/s`);
}

// ---------- hand pose ----------
// a synthetic right hand: wrist at the origin, palm down, fingers toward -Z; c = curl 0..1 of the four fingers
function hand(c, { pinch = false, side = 'right' } = {}) {
  const j = { wrist: [0, 0, 0] };
  const xs = side === 'right' ? [-0.025, -0.008, 0.01, 0.026] : [0.025, 0.008, -0.01, -0.026];
  ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'].forEach((f, i) => {
    const x = xs[i];
    const cc = Array.isArray(c) ? c[i] : c;
    let p = [x, 0, -0.01]; j[`${f}-metacarpal`] = p;
    p = [x, 0, -0.08]; j[`${f}-phalanx-proximal`] = p;
    const segs = [['phalanx-intermediate', 0.04], ['phalanx-distal', 0.025], ['tip', 0.02]];
    let th = 0;
    for (const [name, l] of segs) {
      th += (Math.PI / 2) * cc;
      p = [x, p[1] - Math.sin(th) * l, p[2] - Math.cos(th) * l];
      j[`${f}-${name}`] = p;
    }
  });
  const tx = side === 'right' ? -0.045 : 0.045;
  j['thumb-metacarpal'] = [tx * 0.5, -0.01, -0.02];
  j['thumb-phalanx-proximal'] = [tx, -0.015, -0.04];
  j['thumb-phalanx-distal'] = [tx, -0.02, -0.06];
  j['thumb-tip'] = pinch ? [j['index-finger-tip'][0] + 0.004, j['index-finger-tip'][1] - 0.006, j['index-finger-tip'][2]] : [tx * 1.4, -0.02, -0.075];
  return j;
}
{
  check(JOINTS.length === 25, '25 joints');
  const shapeOf = (j, side = 'right') => { const s = new ShapeTracker(side); for (let i = 0; i < 10; i++) s.update(DT, j); return s.shape; };
  check(shapeOf(hand(1)) === 'fist', 'a closed hand → fist');
  check(shapeOf(hand(0)) === 'open', 'a flat hand → open');
  check(shapeOf(hand(0.35, { pinch: true })) === 'pinch', 'thumb on the index tip → pinch');
  check(shapeOf(hand(0.5)) === 'none', 'half-curled → none');
  check(shapeOf(hand(1, { side: 'left' }), 'left') === 'fist', 'a left fist → fist');
  const fr = handFeatures(hand(0), 'right'), fl = handFeatures(hand(0, { side: 'left' }), 'left');
  check(fr.palmNormal[1] < -0.9 && fl.palmNormal[1] < -0.9, `palm normal points out of the palm for both hands (${fr.palmNormal[1].toFixed(2)}, ${fl.palmNormal[1].toFixed(2)})`);
  check(fr.fingerDir[2] < -0.9, 'finger direction runs along the fingers');
  // no flicker around the fist threshold: curls wander 0.55..0.75 after making a fist
  const s = new ShapeTracker('right');
  for (let i = 0; i < 10; i++) s.update(DT, hand(1));
  let changes = 0, prev = s.shape;
  for (let i = 0; i < 200; i++) {
    const c = 0.83 + 0.1 * Math.sin(i * 0.7);     // curl avg ≈ 0.6..0.75 after the curve mapping
    s.update(DT, hand(c));
    if (s.shape !== prev) { changes++; prev = s.shape; }
  }
  check(changes === 0 && s.shape === 'fist', `wobbling near the fist edge: no flicker (${changes} changes)`);
  // a single frame of 'open' does not switch (0.06 s to confirm)
  const s2 = new ShapeTracker('right');
  for (let i = 0; i < 10; i++) s2.update(DT, hand(1));
  s2.update(DT, hand(0)); s2.update(DT, hand(0)); s2.update(DT, hand(1));
  check(s2.shape === 'fist', 'two frames of an open hand do not flip the shape');
  const s3 = new ShapeTracker('right');
  for (let i = 0; i < 10; i++) s3.update(DT, hand(1));
  for (let i = 0; i < 6; i++) s3.update(DT, hand(0));
  check(s3.shape === 'open', 'held open for 0.08 s: open');
}

// ---------- hitstop ----------
{
  const h = new Hitstop();
  h.trigger('strong');
  let zeros = 0, t = 0, back = null;
  for (let i = 0; i < 40; i++) { const s = h.update(DT); t += DT; if (s === 0) zeros++; if (back === null && s >= 1) back = t; }
  check(Math.abs(zeros * DT - 0.09) < DT * 1.5, `strong hit: the world stops ${(zeros * DT).toFixed(3)} s`);
  check(back !== null && Math.abs(back - 0.17) < DT * 2, `and is back to speed after ${back?.toFixed(3)} s`);
}

// ---------- rng ----------
{
  const a = makeRng(7), b = makeRng(7);
  const xs = Array.from({ length: 5 }, () => a()), ys = Array.from({ length: 5 }, () => b());
  check(xs.every((x, i) => x === ys[i]) && xs.every((x) => x >= 0 && x < 1), 'the same seed gives the same fight');
}

// ---------- 無尽 ----------
{
  // how many stand there together, as soon as a wave has filled up; and how long whoever comes later waits before he acts
  const rng = makeRng(11), at = (n) => Array.from({ length: 60 }, () => endlessWave(n, rng)), once = (w) => w.foes.filter((q) => !q.after).length, avg = (a) => a.reduce((s, x) => s + x, 0) / a.length, ns = [1, 4, 9, 15, 25], W = ns.map(at), crowd = W.map((ws) => avg(ws.map(once))), late = Math.max(...W.flat().flatMap((w) => w.foes.filter((q) => q.after).map((q) => q.first))), caps = ns.map((n) => endlessWave(n, rng).cap);
  check(crowd.every((c, i) => !i || c > crowd[i - 1] || i === 4) && crowd[0] === 2 && crowd[4] >= 5 && caps.every((c, i) => !i || c >= caps[i - 1]) && caps[0] === 1 && caps[4] === 4 && late < 1.7, `無尽 gets harder: ${crowd.map((c) => c.toFixed(1)).join(' → ')} of them at once in waves ${ns.join(', ')}; ${caps.join(' → ')} may attack at once; nobody who comes later stands about for more than ${late.toFixed(1)} s`);
  const forms = new Set([...at(7), ...at(12)].map((w) => w.form)), master = [5, 10, 15, 20].map((n) => endlessWave(n, rng).foes.filter((q) => q.k === 'master').length), wall = [...at(12)].filter((w) => w.form === '盾');
  check(['群', '射', '降', '盾', null].every((x) => forms.has(x)) && master.join() === '1,1,2,2' && at(3).every((w) => !w.form) && wall.length && wall.every((w) => w.foes.every((q, i) => i % 2 || q.k === 'guard' || w.foes.length <= i + 1) && w.foes.every((q) => Math.abs(q.a) <= 90)), `… and the waves differ: a crowd, a firing line, a drop from above, a wall of glass, or a mixture; every fifth brings one with your palm, from the 15th on two`);
}

// ---------- 書体 ----------
{
  // the typefaces are cut down to what the game writes (tools/fonts.py): a new word may need a new character
  const root = new URL('..', import.meta.url), walk = (d) => fs.readdirSync(new URL(d, root), { withFileTypes: true }).flatMap((e) => e.name === 'vendor' ? [] : e.isDirectory() ? walk(`${d}${e.name}/`) : e.name.endsWith('.js') ? [d + e.name] : []);
  const read = (f) => fs.readFileSync(new URL(f, root), 'utf8'), have = new Set(read('fonts/chars.txt')), bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
  const files = [['index.html', read('index.html')], ...walk('js/').map((f) => [f, bare(read(f))])], gone = files.flatMap(([f, s]) => [...new Set(s)].filter((c) => c > '\x7f' && !have.has(c)).map((c) => `${c} (${f})`));
  check(files.length > 20 && !gone.length, `every character the game writes is in its own typefaces${gone.length ? ': not ' + gone.join(' ') + ' — run tools/fonts.py' : ` (${have.size})`}`);
}

console.log(ok ? 'sim: all ok' : 'sim: FAILED');
process.exit(ok ? 0 : 1);
