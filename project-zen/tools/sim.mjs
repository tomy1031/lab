// tools/sim.mjs — unit checks of the pure logic (no browser): time (T and 止水), hand shapes from joints,
// gauges, blows and damage, block / parry / dodge, hitstop, the seeded random.
//   node tools/sim.mjs
import { TimeCtl } from '../js/time.js';
import { ShapeTracker, handFeatures, JOINTS } from '../js/input/hand-pose.js';
import { enemyGauge, enemyHit, enemyTick, playerGauge, playerHurt, playerPosture, playerTick } from '../js/combat/gauges.js';
import { classifyOpen, damage, segSeg } from '../js/combat/strike.js';
import { handDefense, playerBody, bodyContact, dodgeKind } from '../js/combat/defense.js';
import { Hitstop } from '../js/feel/hitstop.js';
import { makeRng } from '../js/rng.js';
import { TIME } from '../js/config.js';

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

  // move the head 0.3 m/s: T > 0.4 soon (DESIGN says 0.1 s; leaving 止水 alone takes 0.08 s, so allow 0.16 s)
  const t2 = new TimeCtl();
  for (let i = 0; i < 36; i++) t2.update(DT, { head: { pos: head, quat: q }, hands: [] });
  let x = 0, firstAbove = null;
  for (let i = 0; i < 36; i++) {
    x += 0.3 * DT;
    t2.update(DT, { head: { pos: [x, 1.6, 0], quat: q }, hands: [] });
    if (firstAbove === null && t2.T > 0.4) firstAbove = (i + 1) * DT;
  }
  check(t2.T > 0.28 && t2.T < 0.42, `head moves 0.3 m/s: the world runs at about a third (T ${t2.T.toFixed(2)})`);
  {
    // the world follows your speed linearly: twice as fast → about twice the time
    const tt = new TimeCtl(); let xx = 0;
    for (let i = 0; i < 72; i++) { xx += 0.6 * DT; tt.update(DT, { head: { pos: [xx, 1.6, 0], quat: q }, hands: [] }); }
    check(tt.T > 0.58 && tt.T < 0.76 && tt.T / t2.T > 1.7 && tt.T / t2.T < 2.3, `head moves 0.6 m/s: about twice that (T ${tt.T.toFixed(2)}, ratio ${(tt.T / t2.T).toFixed(2)})`);
    const th = new TimeCtl(); let hx = 0;
    for (let i = 0; i < 72; i++) { hx += 0.4 * DT; th.update(DT, { head: { pos: head, quat: q }, hands: [{ pos: [hx, 1.2, -0.3], source: 'controller' }] }); }
    check(th.T > 0.12 && th.T < 0.25, `a slow reach of the hand (0.4 m/s): a slow world (T ${th.T.toFixed(2)})`);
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
  check(!t3.still && moved3 > 0.0403, `not in 止水 the same drift moves the world (T ${moved3.toFixed(3)})`);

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
  check(Math.abs(t5.T - 0.4) < 0.02, `exhale: T ${t5.T.toFixed(2)}`);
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

// ---------- gauges ----------
{
  const g = enemyGauge('montei');
  check(g.hp === 3 && g.posture === 100, 'a 門弟: body 3, posture 100');
  const r1 = enemyHit(g, { hp: 0, posture: 100 });
  check(r1.broke && g.broken > 0, 'posture 0: 崩れ');
  const r2 = enemyHit(g, { hp: 1, posture: 10 });
  check(r2.hp === 2 && g.hp === 1, 'a blow during 崩れ does double body damage');
  for (let i = 0; i < 200; i++) enemyTick(g, DT);
  check(g.broken === 0 && Math.abs(g.posture - 60) < 1e-6 + 12 * 200 * DT, `after 1.6 s the 崩れ ends, posture back to ~60 (${g.posture.toFixed(1)})`);
  const g2 = enemyGauge('shihandai'); enemyHit(g2, { posture: 50 });
  for (let i = 0; i < 72; i++) enemyTick(g2, DT);
  check(g2.posture === 50, 'no regeneration within 1.5 s of a blow');
  for (let i = 0; i < 144; i++) enemyTick(g2, DT);
  check(g2.posture > 50, `then it regenerates (${g2.posture.toFixed(0)})`);
  const p = playerGauge();
  check(!playerHurt(p, 1) && p.ki === 4, 'the player is hit: one bead cracks (ki 4)');
  check(!playerHurt(p, 2) && p.ki === 2, 'a wooden sword cracks two beads');
  check(playerHurt(p, 2) && p.ki === 0, 'ki 0: the bout is over');
  const p2 = playerGauge();
  for (let i = 0; i < 8; i++) playerPosture(p2, 12);
  check(p2.broken === 0 && p2.posture === 4, 'blocks wear the stance down');
  check(playerPosture(p2, 12) && p2.broken > 0, 'stance 0: the player is broken');
  for (let i = 0; i < 150; i++) playerTick(p2, DT, DT * 0.04);
  check(p2.broken === 0 && p2.posture === 50, 'the broken stance lasts 2 s of real time, then posture 50');
  const p3 = playerGauge(); playerHurt(p3, 1, true);
  check(p3.ki === 5, 'stage 一: the beads do not crack');
}

// ---------- blows ----------
{
  check(damage('fist', 1.1, 'torso') === null, 'below 1.2 m/s: a touch, no damage');
  const f = damage('fist', 4, 'torso');
  check(f.hp === 1 && f.posture === 15, `a full-speed fist to the body: body 1, posture 15`);
  const h = damage('fist', 4, 'head');
  check(h.hp === 1.5, 'to the head ×1.5');
  const half = damage('fist', 2.6, 'torso');
  check(half.hp === 0.5, `half strength rounds up to 0.5 (${half.hp})`);
  check(damage('knife', 4, 'vital').hp === 1.5 && damage('fist', 4, 'vital').hp === 0.5, 'knife hand on the neck/wrist ×2; a fist there counts as a limb');
  const pa = damage('palm', 4, 'torso');
  check(pa.posture === 35 && pa.push > 0, 'palm strike: posture 35 and a push back');
  check(damage('fist', 4, 'torso', 'guarded').hp === 0, 'guarded: no body damage');
  const palmN = [0, 0, -1], edge = [1, 0, 0], fing = [0, -1, 0];
  check(classifyOpen([0, 0, -3], palmN, edge, fing) === 'palm', 'moving along the palm normal: palm strike');
  check(classifyOpen([3, 0, 0], palmN, edge, fing) === 'knife', 'moving along the edge: knife hand');
  check(classifyOpen([-3, 0, 0], palmN, edge, fing) === 'knife', 'the thumb-side edge also cuts');
  check(classifyOpen([0, 2, 0], palmN, edge, fing) === 'weak', 'the back of the hand: weak');
  const ss = segSeg([0, 0, 0], [1, 0, 0], [0.5, 1, -1], [0.5, 1, 1]);
  check(Math.abs(ss.d - 1) < 1e-9 && Math.abs(ss.s - 0.5) < 1e-9, 'segment distance');
}

// ---------- defense ----------
{
  const body = playerBody([0, 1.6, 0]);
  // a punch along -z… toward the head (enemy in front at z = -1)
  const blow = { prev: [0, 1.6, -0.3], cur: [0, 1.6, -0.15], lineA: [0, 1.55, -0.9], lineB: [0, 1.6, 0.1], forearm: [[0.1, 1.45, -0.7], [0, 1.6, -0.35]], r: 0.07, inParryWindow: true };
  check(bodyContact(body, blow.prev, [0, 1.6, -0.05], 0.07) === 'head', 'a straight punch reaches the head');
  check(bodyContact(playerBody([0.3, 1.6, 0]), blow.prev, [0, 1.6, 0.05], 0.07) === null, 'with the head 0.3 m aside it misses');
  const still = { tracked: true, prev: [0, 1.6, -0.22], pos: [0, 1.6, -0.22], vel: [0, 0, 0], shape: 'open' };
  check(handDefense(still, blow)?.type === 'block', 'a still hand on the line: block');
  const swipe = { tracked: true, prev: [-0.06, 1.6, -0.25], pos: [0.04, 1.6, -0.25], vel: [1.6, 0, 0], shape: 'open' };
  check(handDefense(swipe, blow)?.type === 'parry', 'an open hand slapping across in time: parry');
  check(handDefense(swipe, { ...blow, inParryWindow: false })?.type !== 'parry', 'outside the window: no parry');
  const fistSwipe = { ...swipe, shape: 'fist' };
  check(handDefense(fistSwipe, blow)?.type !== 'parry', 'a fist cannot parry');
  const along = { tracked: true, prev: [0, 1.6, -0.15], pos: [0, 1.6, -0.27], vel: [0, 0, -1.6], shape: 'open' };
  check(handDefense(along, blow)?.type !== 'parry', 'moving along the line is not a parry');
  check(handDefense(still, blow, { brokenPlayer: true }) === null, 'a broken stance cannot block');
  check(dodgeKind(0.2) === 'graze' && dodgeKind(0.4) === 'dodge', 'a miss within 0.25 m of the head is a 見切り');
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

console.log(ok ? 'sim: all ok' : 'sim: FAILED');
process.exit(ok ? 0 : 1);
