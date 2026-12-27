// tools/sim.mjs — the physics and the body reading, in Node (no browser):
//   speeds on a slope (standing vs tucked), the lean → centripetal acceleration law at two speeds,
//   lean direction, kickers and ollies, spins counted from the body's turn, crashes and respawns,
//   the body tracker (lean angle, crouch, pop from a crouch-and-extend, no pop from slowly standing up,
//   soft-landing absorb, spin unwrap, grabs), the autopilot finishing every course,
//   the arcade steering (keys / pad: turn, edge, the stored push of a held edge), the boost gauge, flips, the
//   chain, near misses, snowmen, blue ice, tumbling, the avalanche, the mark out of 100, the race and the stars.
//   node tools/sim.mjs
import { Course, G } from '../js/course.js';
import { SPECS, getCourse } from '../js/courses.js';
import { Rider, Run, TUNE, STEP_DT, BOARDS, chainMult, rubberBand } from '../js/physics.js';
import { MISSIONS, STARS, RIVAL, missions, countStars } from '../js/missions.js';
import { Body, BODY } from '../js/body.js';
import { Bot } from '../js/bot.js';

let ok = true;
const check = (cond, msg) => { console.log(`${cond ? 'ok ' : 'BAD'} ${msg}`); ok = ok && !!cond; };
const DEG = Math.PI / 180;

// a plain test slope: constant angle, wide, optional features
function testCourse(deg, build = () => {}, length = 3000) {
  return new Course({ id: 't', name: 't', theme: { trees: 0.01 }, par: 100, length, slope: [[-60, deg], [5000, deg]], cx: [[0, 0]], hw: [[0, 40]], build, seed: 1 });
}
const ride = (rider, it, sec) => { const ev = []; for (let t = 0; t < sec; t += STEP_DT) rider.step(STEP_DT, typeof it === 'function' ? it(t) : it, ev); return ev; };

// 1. terminal speed: g(sinα − μ cosα) = c v²
{
  const c = testCourse(15);
  const a = 15 * DEG;
  for (const [crouch, cd, label] of [[0, TUNE.dragStand, 'standing'], [1, TUNE.dragTuck, 'tucked']]) {
    const r = new Rider(c); r.reset(0, 0, 5);
    ride(r, { lean: 0, crouch }, 40);
    const vt = Math.sqrt((G * (Math.sin(a) - TUNE.mu * Math.cos(a))) / cd);
    check(Math.abs(r.speed - vt) / vt < 0.03, `${label} on 15°: ${r.speed.toFixed(1)} m/s (${(r.speed * 3.6).toFixed(0)} km/h), theory ${vt.toFixed(1)}`);
  }
}

// 2. lean → centripetal acceleration a = g·tan(gain·φ), the same at any speed (radius grows as v²)
{
  const c = testCourse(12);
  for (const v0 of [10, 18]) {
    const r = new Rider(c); r.reset(0, 0, v0);
    const phi = 8 * DEG;
    ride(r, { lean: 0 }, 0.2);
    const h0 = r.heading, sp0 = r.speed;
    ride(r, { lean: phi }, 0.25);
    const omega = (r.heading - h0) / 0.25, v = (sp0 + r.speed) / 2;
    const aMeasured = Math.abs(omega * v) * 1; // horizontal turn rate × speed (≈ centripetal on a 12° slope)
    const aLaw = G * Math.tan(TUNE.gain * phi) * Math.cos(12 * DEG);
    check(Math.abs(aMeasured - aLaw) / aLaw < 0.12, `lean 8° at ${v0} m/s: sideways ${aMeasured.toFixed(2)} m/s² (law ${aLaw.toFixed(2)}), radius ${(v * v / aMeasured).toFixed(0)} m`);
    check(r.heading < h0, `lean right → turns right (heading ${(h0 / DEG).toFixed(1)}° → ${(r.heading / DEG).toFixed(1)}°)`);
  }
  const r = new Rider(c); r.reset(0, 0, 12);
  ride(r, { lean: 6 * DEG }, 2);
  check(r.pos.x > 3, `lean right for 2 s: moved ${r.pos.x.toFixed(1)} m to the right`);
  const l = new Rider(c); l.reset(0, 0, 12);
  ride(l, { lean: -6 * DEG }, 2);
  check(l.pos.x < -3, `lean left for 2 s: moved ${(-l.pos.x).toFixed(1)} m to the left`);
  const b = new Rider(c); b.reset(0, 0, 15);
  ride(b, { brake: 1 }, 2);
  check(b.speed < 8, `sit back (brake) 2 s: 15 → ${b.speed.toFixed(1)} m/s`);
}

// 3. a kicker throws you in the air; an ollie at the lip goes higher; a plain ollie on the flat
{
  const mk = () => testCourse(14, (C, H) => H.kicker(80, 0, { len: 7, h: 1.4, w: 6, balloons: null }));
  const fly = (pop) => {
    const c = mk(); const r = new Rider(c); r.reset(30, 0, 14);
    const ev = [];
    let popped = false;
    for (let t = 0; t < 8; t += STEP_DT) {
      const it = { lean: 0, crouch: 0.5, pop: 0 };
      if (pop && !popped && !r.air && r.s > 80 - 1.0) { it.pop = 1; popped = true; }
      r.step(STEP_DT, it, ev);
    }
    return ev.find((e) => e.type === 'land' && e.air > 0.3);
  };
  const plain = fly(false), withPop = fly(true);
  check(plain && plain.air > 0.5, `kicker at ~15 m/s: ${plain?.air.toFixed(2)} s in the air, ${plain?.height.toFixed(1)} m high`);
  check(withPop && withPop.air > plain.air + 0.3, `ollie at the lip: ${withPop?.air.toFixed(2)} s, ${withPop?.height.toFixed(1)} m (lip bonus)`);
  const c = testCourse(10); const r = new Rider(c); r.reset(10, 0, 10);
  const ev = ride(r, (t) => ({ pop: t < STEP_DT ? 0.6 : 0 }), 2);
  const land = ev.find((e) => e.type === 'land');
  check(land && land.air > 0.4 && land.air < 1.0, `ollie on the slope (strength 0.6): ${land?.air.toFixed(2)} s in the air, ${land?.quality}`);
}

// 4. spins: the board turns with the body; land a 360 clean, a 540 as fakie, 90° off is a bail
{
  const mk = () => testCourse(14, (C, H) => H.kicker(80, 0, { len: 8, h: 2.0, w: 7, balloons: null }));
  const spin = (total) => {
    const c = mk(); const run = new Run(c); run.state = 'ride'; run.rider.reset(30, 0, 16);
    let landed = null;
    for (let t = 0; t < 8 && !landed; t += STEP_DT) {
      const r = run.rider;
      const it = { lean: 0, crouch: 0.3, pop: !r.air && r.s > 79 ? 1 : 0, spin: r.air ? Math.min(total, r.airTime * 10) * Math.sign(total || 1) : 0, absorb: 0 };
      if (total < 0) it.spin = r.air ? Math.max(total, -r.airTime * 10) : 0;
      const ev = run.update(STEP_DT, it);
      landed = ev.find((e) => e.type === 'trick') || landed;
    }
    return landed && { ...landed, switch: run.rider.switch };
  };
  const s360 = spin(2 * Math.PI);
  check(s360 && /360/.test(s360.name) && s360.quality === 'perfect', `turn your body 360° in the air: 「${s360?.name}」 ${s360?.pts} pts, ${s360?.quality}`);
  const s540 = spin(-3 * Math.PI);
  check(s540 && /BS 540/.test(s540.name) && s540.switch && s540.quality === 'perfect', `turn −540° (clockwise, regular stance): 「${s540?.name}」 ${s540?.pts} pts, now riding switch`);
  const s90 = spin(Math.PI / 2);
  check(s90 && s90.quality === 'bail', `land 90° sideways: ${s90?.quality}`);
}

// 5. trees: hit one fast → crash, then back on the snow a little uphill, moving again
{
  const c = testCourse(14, (C, H) => H.tree(60, 0));
  const r = new Rider(c); r.reset(30, 0, 14);
  const ev = ride(r, { lean: 0 }, 5);
  const crash = ev.find((e) => e.type === 'crash'), resp = ev.find((e) => e.type === 'respawn');
  check(crash && crash.why === 'tree' && resp && r.speed > 3, `hit a tree at speed: crash, then respawn (now ${r.speed.toFixed(1)} m/s at s=${r.s.toFixed(0)})`);
}

// 5b. logs: a fall restarts you past the log (not in front of it again), a slow bump never pins you,
//     and a light ollie clears one with a wide timing window
{
  const c = getCourse('practice'), log = c.logs[0];
  const r = new Rider(c); r.reset(log.s - 25, 0, 11);
  const ev = ride(r, { lean: 0 }, 5);
  const resp = ev.findIndex((e) => e.type === 'respawn');
  const after = ev.slice(resp + 1);
  check(ev.some((e) => e.type === 'crash' && e.why === 'log') && resp >= 0 && after.every((e) => e.type !== 'graze') && r.s > log.s + 3 && r.speed > 5,
    `fall on a log: restart ${'past it'} (now s=${r.s.toFixed(0)} > ${log.s}, ${r.speed.toFixed(1)} m/s), not stopped by it again`);
  const slow = new Rider(c); slow.reset(log.s - 1.5, 0, 2);
  slow.invuln = 0;
  const ev2 = ride(slow, { lean: 0 }, 3);
  check(slow.s > log.s + 1 && !ev2.some((e) => e.type === 'crash'), `crawl into a log at 2 m/s: bumped over it (s=${slow.s.toFixed(1)})`);
  for (const st of [0.3, 0.5]) {
    const ok = [];
    for (let d = 0.25; d <= 9; d += 0.25) {
      const q = new Rider(c); q.reset(log.s - 25, 0, 10);
      const e = []; let popped = false;
      for (let t = 0; t < 2.6; t += STEP_DT) { const it = { pop: 0 }; if (!popped && !q.air && q.s > log.s - d) { it.pop = st; popped = true; } q.step(STEP_DT, it, e); }
      if (!e.some((x) => x.type === 'crash')) ok.push(d);
    }
    check(ok.length && ok[ok.length - 1] - ok[0] >= 3, `ollie strength ${st} at ~11 m/s clears the log when popped ${ok[0]}–${ok[ok.length - 1]} m before it`);
  }
}

// 6. the body tracker
{
  const b = new Body();
  b.calibrate({ x: 0.1, y: 1.7, z: -0.2, yaw: 0 });
  const H = { x: 0.1, y: 1.7, z: -0.2, yaw: 0 };
  const step = (n, f, air = false, hands = []) => { let o; for (let i = 0; i < n; i++) { f(i); o = b.update(1 / 72, { ...H }, hands, air, { stance: 'regular' }); } return o; };
  let o = step(30, () => {});
  check(Math.abs(o.lean) < 1e-6 && o.crouch === 0 && o.pop === 0, 'standing still: no lean, no crouch, no pop');
  o = step(40, () => { H.x = 0.1 + 0.12; });
  const want = Math.asin((0.12 - BODY.dead) / (BODY.pivot * 1.7));
  check(Math.abs(o.lean - want) < 0.003, `head 12 cm to the right: lean ${(o.lean / DEG).toFixed(1)}° (expected ${(want / DEG).toFixed(1)}°)`);
  H.x = 0.1;
  o = step(40, () => { H.z = -0.2 + 0.18; });
  check(o.brake > 0.5 && Math.abs(o.lean) < 0.01, `head 18 cm back (uphill): brake ${o.brake.toFixed(2)}`);
  H.z = -0.2;
  // slowly crouch, hold, then stand up slowly: crouch but no pop
  let pops = 0;
  o = step(72, (i) => { H.y = 1.7 - 0.3 * (i / 72); });
  check(o.crouch > 0.6, `head 30 cm lower: crouch ${o.crouch.toFixed(2)}`);
  for (let i = 0; i < 144; i++) { H.y = 1.4 + 0.3 * (i / 144); const q = b.update(1 / 72, { ...H }, [], false, {}); if (q.pop) pops++; }
  check(pops === 0, 'standing up slowly (0.2 m/s): no ollie');
  // crouch, then extend fast (≈1.2 m/s): one pop, strong
  step(50, (i) => { H.y = 1.7 - 0.25 * Math.min(1, i / 25); });
  let popS = 0, popCount = 0;
  for (let i = 0; i < 40; i++) { H.y = Math.min(1.72, 1.45 + 1.2 * (i / 72)); const q = b.update(1 / 72, { ...H }, [], false, {}); if (q.pop) { popCount++; popS = q.pop; } }
  check(popCount === 1 && popS > 0.6, `crouch and extend fast: ${popCount} ollie, strength ${popS.toFixed(2)}`);
  // knees bending fast: absorb
  H.y = 1.7; step(40, () => {});
  o = step(10, (i) => { H.y = 1.7 - 0.06 * i; });
  check(o.absorb > 0.5, `knees bending (head dropping ~4 m/s): absorb ${o.absorb.toFixed(2)}`);
  // spin: turn 400° while in the air, unwrapped
  H.y = 1.7; step(20, () => {});
  o = step(80, (i) => { H.yaw = ((((i + 1) / 80) * 400 * DEG + Math.PI) % (2 * Math.PI)) - Math.PI; }, true);
  check(Math.abs(o.spin - 400 * DEG) < 0.05, `turning 400° in the air: spin ${(o.spin / DEG).toFixed(0)}°`);
  // grab: right (back) hand low on the toe side with the grip, in the air
  H.yaw = 0;
  o = step(5, () => {}, true, [{ side: 'R', x: 0.35, y: 0.55, z: -0.2, grip: 1, tracked: true }]);
  check(o.grab === 'インディ', `back hand down at the toes with the grip: ${o.grab}`);
  o = step(5, () => {}, true, [{ side: 'R', x: 0.35, y: 1.0, z: -0.2, grip: 1, tracked: true }]);
  check(o.grab === null, 'hand at the hip with the grip held: no grab');
}

// 7. the autopilot rides every course to the finish
for (const spec of SPECS) {
  const c = getCourse(spec.id);
  const run = new Run(c);
  const bot = new Bot(c);
  run.countdown(0.01);
  let t = 0;
  const dt = 1 / 72;
  let crashes = 0, tricks = [];
  while (run.state !== 'done' && t < 400) {
    const it = bot.update(dt, run);
    const ev = run.update(dt, it);
    for (const e of ev) { if (e.type === 'crash') crashes++; if (e.type === 'trick' && e.pts > 0) tricks.push(e.name); }
    t += dt;
  }
  const tot = run.totals();
  check(run.state === 'done', `${spec.name}: autopilot finished in ${run.time.toFixed(1)} s (par ${c.par}), score ${run.score} (rank ${run.rank()}, ${run.marks().total} / 100), balloons ${run.stats.balloons}/${tot.balloons}, rings ${run.stats.rings}/${tot.rings}, crashes ${crashes}, max ${(run.stats.maxSpeed * 3.6).toFixed(0)} km/h, tricks ${tricks.length}: ${[...new Set(tricks)].slice(0, 6).join('・')}`);
  check(crashes <= 2, `${spec.name}: at most 2 crashes for the autopilot (${crashes})`);
}

// 8. arcade steering: the same turn in much less room, and more with the edge dug in; blue ice takes grip away
{
  const c = testCourse(12);
  const turn = (it, course = c) => { const r = new Rider(course); r.reset(200, 0, 18); ride(r, it, 0.8); return -r.heading / DEG; };
  const flat = turn({ steer: 1, edge: 0 }), edge = turn({ steer: 1, edge: 1 }), left = turn({ steer: -1, edge: 0 });
  check(flat > 25 && edge > flat * 1.35 && Math.abs(left + flat) < 1, `steer right 0.8 s at 65 km/h: ${flat.toFixed(0)}°, with the edge ${edge.toFixed(0)}°, left ${left.toFixed(0)}°`);
  const icy = testCourse(12, (C, H) => H.ice(150, 400, 0, 30));
  const slip = turn({ steer: 1, edge: 0 }, icy);
  check(slip < flat * 0.75, `the same on blue ice: only ${slip.toFixed(0)}°`);
}
// 9. hold a deep edge: it stores a push (two levels), given back when you let go
{
  const c = testCourse(12);
  for (const [sec, level] of [[0.3, 0], [0.8, 1], [1.6, 2]]) {
    const r = new Rider(c); r.reset(100, 0, 16);
    const ev = [...ride(r, { steer: 1, edge: 1 }, sec), ...ride(r, { steer: 0, edge: 0 }, 0.25)];
    const got = ev.find((e) => e.type === 'carve');
    check((got ? got.level : 0) === level, `edge held ${sec} s: push ${level ? 'level ' + level : 'none'}${got ? ` (${r.boost.toFixed(2)} s left)` : ''}`);
  }
}
// 10. the boost gauge: nothing without fuel, a real push with it, and it runs dry
{
  const c = testCourse(12);
  const go = (fuel) => { const r = new Rider(c); r.reset(100, 0, 16); r.fuel = fuel; const ev = ride(r, { steer: 0, crouch: 0.9, boost: true }, 1.2); return { r, ev }; };
  const a = go(0), b = go(1);
  check(!a.ev.some((e) => e.type === 'turbo') && b.ev.some((e) => e.type === 'turbo') && b.r.speed > a.r.speed + 5, `boost for 1.2 s: ${(a.r.speed * 3.6).toFixed(0)} → ${(b.r.speed * 3.6).toFixed(0)} km/h, gauge left ${(b.r.fuel * 100).toFixed(0)} %`);
  ride(b.r, { steer: 0, boost: true }, 3);
  check(!b.r.turbo && b.r.fuel < 0.01 && b.r.speed <= TUNE.vMaxTurbo + 0.01, 'held on: the gauge runs dry and the boost stops');
}
// 11. flips; the same trick again is worth less; an unfinished flip is a fall
{
  const c = testCourse(14, (C, H) => { for (const s of [80, 200]) H.kicker(s, 0, { len: 8, h: 2.0, w: 7, balloons: null }); });
  const jump = (run, s, flip) => {
    run.state = 'ride'; run.rider.reset(s - 50, 0, 16);
    for (let t = 0; t < 8; t += STEP_DT) {
      const r = run.rider;
      const f = r.air ? Math.sign(flip) * Math.min(Math.abs(flip), r.airTime * 7) : 0;
      const e = run.update(STEP_DT, { steer: 0, crouch: 0.3, pop: !r.air && r.s > s - 1 && r.s < s + 1 ? 1 : 0, spin: 0, flip: f }).find((x) => x.type === 'trick');
      if (e) return e;
    }
    return null;
  };
  const run = new Run(c), a = jump(run, 80, 2 * Math.PI);
  run.chain = 0;
  const b = jump(run, 200, 2 * Math.PI);
  check(/フロントフリップ/.test(a?.name) && a.pts > 300 && b.again === 1 && b.pts < a.pts * 0.8, `「${a?.name}」 ${a?.pts} pts, the same again ${b?.pts}`);
  const back = jump(new Run(c), 80, -2 * Math.PI), half = jump(new Run(c), 80, Math.PI);
  check(/バックフリップ/.test(back?.name) && half?.quality === 'bail', `the other way 「${back?.name}」; half a flip: ${half?.quality}`);
}
// 12. balloons in a row raise the multiplier; the chain runs out, and a fall ends it
{
  check([0, 8, 16, 28, 44].map(chainMult).join() === '1,1.5,2,3,4', 'chain 8 → ×1.5, 16 → ×2, 28 → ×3, 44 → ×4');
  const c = testCourse(12, (C, H) => H.line(20, 160, 7, () => 0));
  const run = new Run(c); run.state = 'ride'; run.rider.reset(5, 0, 14);
  const ev = [];
  for (let t = 0; t < 30 && run.rider.s < 170; t += 1 / 60) ev.push(...run.update(1 / 60, { steer: 0 }));
  const first = ev.find((e) => e.type === 'balloon'), last = ev.filter((e) => e.type === 'balloon').pop();
  check(run.stats.balloons >= 19 && first.pts === 10 && last.pts === 20 && run.mult === 2, `${run.stats.balloons} balloons in a row: ${first.pts} → ${last.pts} points each, gauge ${(run.rider.fuel * 100).toFixed(0)} %`);
  for (let t = 0; t < 4; t += 1 / 60) ev.push(...run.update(1 / 60, { steer: 0 }));
  check(run.mult === 1 && ev.some((e) => e.type === 'chainEnd'), 'nothing for 3.6 s: the chain ends');
}
// 13. brushing past a tree, a snowman, and a fall on a PC (you roll on and get up riding)
{
  const c = testCourse(12, (C, H) => { H.tree(60, 1.9); H.snowman(120, 0); H.tree(200, 0); });
  const run = new Run(c, { tumble: true }); run.state = 'ride'; run.rider.reset(20, 0, 14);
  const ev = [];
  for (let t = 0; t < 30 && run.rider.s < 260; t += 1 / 60) for (const e of run.update(1 / 60, { steer: 0 })) ev.push({ ...e, s: run.rider.s, v: run.rider.speed });
  const near = ev.find((e) => e.type === 'nearMiss'), man = ev.find((e) => e.type === 'smashed'), fall = ev.find((e) => e.type === 'crash'), up = ev.find((e) => e.type === 'respawn');
  check(near && Math.abs(near.s - 60) < 2 && man && Math.abs(man.s - 120) < 3, `near miss +${near?.pts} at ${near?.s.toFixed(0)} m, snowman +${man?.pts} at ${man?.s.toFixed(0)} m`);
  check(fall && up && up.s > fall.s + 1 && up.v >= 7.9, `a tree head-on: tumbles from ${fall?.s.toFixed(0)} m to ${up?.s.toFixed(0)} m and rides on at ${((up?.v || 0) * 3.6).toFixed(0)} km/h`);
}
// 14. the avalanche: stand still and it has you; a clean ride gets away
{
  const c = getCourse('slide');
  const run = new Run(c, { tumble: true }); run.countdown(0.01);
  let t = 0, swallowed = 0;
  while (run.state !== 'done' && t < 200) { for (const e of run.update(1 / 60, { steer: 0, brake: 1 })) if (e.type === 'swallowed') swallowed = t; t += 1 / 60; }
  check(run.failed && swallowed > 5 && run.rank() === 'C' && run.marks().time === 0, `braking all the way: swallowed after ${swallowed.toFixed(0)} s, no time points`);
  const run2 = new Run(c, { tumble: true }), bot = new Bot(c, { arcade: true, seed: 77 }); run2.countdown(0.01);
  let min = Infinity;
  for (t = 0; t < 200 && run2.state !== 'done'; t += 1 / 60) { run2.update(1 / 60, bot.update(1 / 60, run2)); min = Math.min(min, run2.av.gap); }
  check(!run2.failed && min < 40, `ridden well: away in ${run2.finishedAt.toFixed(0)} s, it came as near as ${min.toFixed(0)} m`);
}
// 15. the mark: a careless ride and a good one; the race stays close; the stars and boards
const earned = {};
const note = (id, me, won) => missions(id).forEach((m, i) => { if (m.done({ failed: me.failed, total: me.marks().total, stats: me.stats, won })) (earned[id] ||= new Set()).add(i); });
for (const spec of SPECS) {
  const c = getCourse(spec.id);
  const go = (o, rival) => {
    const me = new Run(c, { tumble: true }), he = rival && new Run(c, { tumble: true, rival: true });
    const b = new Bot(c, { arcade: true, seed: 77, ...o }), h = new Bot(c, { arcade: true, greedy: false, wide: 2.6, seed: 36 });
    me.countdown(0.01); he && he.countdown(0.01);
    let far = 0;
    for (let t = 0; t < 250 && me.state !== 'done'; t += 1 / 60) {
      me.update(1 / 60, b.update(1 / 60, me));
      if (he) { rubberBand(me.rider, he.rider, RIVAL.level[spec.id]); he.update(1 / 60, h.update(1 / 60, he)); if (me.state === 'ride') far = Math.max(far, Math.abs(me.rider.s - he.rider.s)); }
    }
    return { me, he, far, m: me.marks() };
  };
  const race = !!RIVAL.level[spec.id], good = go({}, race), plain = go({ tricks: false, greedy: false, boost: false });
  check(good.m.total > plain.m.total + 15 && good.m.total <= 100, `${spec.name}: ${good.m.total} / 100 with tricks and balloons (${good.m.time}+${good.m.balloon}+${good.m.tech}), ${plain.m.total} just riding down`);
  note(spec.id, good.me, race && (!good.he.finishedAt || good.me.finishedAt < good.he.finishedAt));
  // out for the hares, and for the snowmen
  const men = c.obstacles.filter((o) => o.kind === 'snowman');
  for (const seek of [c.hares.map((h) => ({ s: h.s, x: h.x + (h.ox > 0 ? -2 : 2) })), men]) note(spec.id, go({ seek }).me, false);
  if (good.he) check(Math.abs(good.me.finishedAt - (good.he.finishedAt || good.me.finishedAt + 3)) < 6, `${spec.name}: against ${RIVAL.name} ${good.me.finishedAt.toFixed(1)} s to ${(good.he.finishedAt || NaN).toFixed(1)} s, at most ${good.far.toFixed(0)} m apart`);
}
{
  // a race on the hardest course is won by a leaning rider too (it is not the same line every time)
  const c = getCourse('aurora'), me = new Run(c), he = new Run(c, { rival: true }), b = new Bot(c, { seed: 77 }), h = new Bot(c, { arcade: true, greedy: false, wide: 2.6, seed: 36 });
  me.countdown(0.01); he.countdown(0.01);
  for (let t = 0; t < 250 && me.state !== 'done'; t += 1 / 60) { me.update(1 / 60, b.update(1 / 60, me)); rubberBand(me.rider, he.rider, RIVAL.level.aurora); he.update(1 / 60, h.update(1 / 60, he)); }
  const won = !he.finishedAt || me.finishedAt < he.finishedAt;
  note('aurora', me, won);
  check(won, `${c.name}: leaning, ${me.finishedAt.toFixed(1)} s to ${(he.finishedAt || NaN).toFixed(1)} s`);
  const list = SPECS.map((s) => `${s.id} ${missions(s.id).map((_, i) => (earned[s.id]?.has(i) ? '★' : '☆')).join('')}`).join(' ');
  check(SPECS.every((s) => earned[s.id]?.size === 3), `every star was really earned by some rider: ${list}`);
}
{
  check(SPECS.every((s) => missions(s.id).length === 3) && STARS === SPECS.length * 3, `3 stars on each course, ${STARS} in all`);
  const best = { failed: false, total: 100, won: true, stats: { smash: 9, crashes: 0, hares: 9, bestChain: 50 } }, none = { failed: true, total: 0, won: false, stats: { smash: 0, crashes: 3, hares: 0, bestChain: 0 } };
  const all = Object.values(MISSIONS).flat();
  check(all.every((m) => m.done(best)) && !all.some((m) => m.done(none)), 'every star can be earned, and none for a failed run');
  check(countStars({ hill: { stars: [1, 0, 1] }, slide: { stars: [1, 1, 1] }, old: { stars: [1, 1, 1] } }) === 5, 'stars are counted over the courses');
  check(BOARDS[0].need === 0 && BOARDS.every((b, i) => !i || b.need > BOARDS[i - 1].need) && BOARDS[BOARDS.length - 1].need < STARS, `boards open at ${BOARDS.map((b) => b.need).join(', ')} stars`);
}

process.exit(ok ? 0 : 1);
