// race/ai.js — CPU drivers. They follow a real racing line (out – in – out, worked out once per course), choose a lane
// a couple of seconds ahead (round slower karts and traps, over boost pads, through item boxes, into a slipstream),
// drift through the corners and let go in time for the mini-turbo, do tricks on ramps, lean on their neighbours, use
// their items with some thought — and make small mistakes. Every racer has a driving character of its own.
// The same brain also drives the player's kart in autoplay and after the finish line.
import { clamp, mod, wrapAngle, makeRng } from '../engine/util.js';
import { TUNE } from './tune.js';

// how they drive: line = how exactly they hold the racing line, aggr = elbows, drift = how gladly they slide, nerve =
// how rarely they slip up, items = how cleverly they use them, wide = how far from the line they like to roam
const STYLE = {
  luna: { line: 0.7, aggr: 1.0, drift: 1.0, nerve: 0.5, items: 0.6, wide: 0.9 },  // fearless and reckless
  bolt: { line: 1.0, aggr: 0.4, drift: 0.8, nerve: 0.7, items: 0.7, wide: 0.2 },  // by the numbers
  chili: { line: 0.95, aggr: 0.9, drift: 1.0, nerve: 1.0, items: 0.8, wide: 0.4 }, // seven world titles
  garu: { line: 0.7, aggr: 0.15, drift: 0.6, nerve: 0.5, items: 0.4, wide: 0.8 }, // keeps out of everybody's way
  abuku: { line: 0.9, aggr: 0.75, drift: 0.75, nerve: 0.65, items: 0.9, wide: 0.5 }, // gives orders, takes no advice
  doron: { line: 0.8, aggr: 0.6, drift: 0.95, nerve: 0.8, items: 1.0, wide: 0.75 }, // plays for applause, sees every chance
  popo: { line: 0.6, aggr: 0.3, drift: 0.7, nerve: 0.35, items: 0.5, wide: 1.0 }, // nods off now and then
  goro: { line: 0.85, aggr: 0.95, drift: 0.65, nerve: 0.8, items: 0.5, wide: 0.4 }, // does not give way
};
const PLAIN = { line: 0.8, aggr: 0.6, drift: 0.8, nerve: 0.7, items: 0.7, wide: 0.6 };
const GUARDS = new Set(['pudding', 'bubble', 'firework']); // items worth holding behind you

// ------------------------------------------------------------------------------------------------------------------
// the racing line of a track: lateral offsets that make the path as straight and as short as the road allows, and the
// corners along it. Kept per track.
const lines = new WeakMap();
export function racingLine(tr) {
  let r = lines.get(tr);
  if (r) return r;
  const N = tr.N, P = tr.P, o = new Float32Array(N), rx = new Float32Array(N), rz = new Float32Array(N), lim = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    const R = tr.R[k], h = Math.hypot(R.x, R.z) || 1;
    rx[k] = R.x / h; rz[k] = R.z / h; lim[k] = Math.max(0.5, tr.HW[k] - 1.7);
  }
  const X = (k) => P[k].x + rx[k] * o[k], Z = (k) => P[k].z + rz[k] * o[k];
  for (const [h, sweeps] of [[10, 90], [5, 90], [2, 70], [1, 24]]) {
    for (let s = 0; s < sweeps; s++) for (let k = 0; k < N; k++) {
      const a = mod(k - h, N), b = mod(k + h, N), a2 = mod(k - 2 * h, N), b2 = mod(k + 2 * h, N);
      const sx = X(a) + X(b), sz = Z(a) + Z(b);
      // the point that bends the path least, pulled a little towards the straight between its neighbours (shorter)
      const tx = 0.86 * (4 * sx - X(a2) - X(b2)) / 6 + 0.14 * sx / 2, tz = 0.86 * (4 * sz - Z(a2) - Z(b2)) / 6 + 0.14 * sz / 2;
      o[k] = clamp((tx - P[k].x) * rx[k] + (tz - P[k].z) * rz[k], -lim[k], lim[k]);
    }
  }
  // how sharply the line itself turns (+ = right), and its corners: { start, end, dir, angle }
  const curv = new Float32Array(N), W = 4;
  for (let k = 0; k < N; k++) {
    const a = mod(k - W, N), b = mod(k + W, N);
    const h1 = Math.atan2(X(k) - X(a), Z(k) - Z(a)), h2 = Math.atan2(X(b) - X(k), Z(b) - Z(k));
    curv[k] = -wrapAngle(h2 - h1) / (W * tr.step);
  }
  const corners = [], on = (k) => Math.abs(curv[mod(k, N)]) > 1 / 135;
  let first = 0; while (first < N && on(first)) first++;
  for (let i = first; i < first + N; i++) {
    if (!on(i)) continue;
    const dir = Math.sign(curv[mod(i, N)]);
    let j = i, gap = 0, angle = 0;
    while (j < first + N && gap < 5) { const c = curv[mod(j, N)] * dir; if (c > 1 / 135) gap = 0; else gap++; angle += Math.max(0, c) * tr.step; if (c < -1 / 135) break; j++; }
    j -= gap;
    if (angle > 0.36) corners.push({ start: mod(i, N), len: j - i, dir, angle });
    i = Math.max(i, j);
  }
  // the next corner from every point of the lap (index into corners, −1 = none)
  const next = new Int16Array(N).fill(-1);
  for (let k = 0; k < N; k++) {
    let best = -1, bd = Infinity;
    corners.forEach((c, i) => { let d = c.start + c.len - k; d = mod(d, N); if (d < bd) { bd = d; best = i; } });
    next[k] = best;
  }
  r = { off: o, curv, corners, next };
  lines.set(tr, r);
  return r;
}

export class AIDriver {
  constructor(kart, { skill = 0.95, aggr = 0.8, seed = 1 } = {}) {
    this.kart = kart;
    this.skill = skill;
    this.aggr = aggr;
    this.style = STYLE[kart.char.id] || PLAIN;
    this.rng = makeRng(seed);
    const r = () => this.rng.next();
    // 0 … 1: how good the driver is at everything that is not plain speed
    this.wit = clamp((skill - 0.84) / 0.14, 0.12, 1);
    this.lane = (r() - 0.5) * 2; this.laneT = 0;
    this.target = 0; this.off = null; this.thinkT = r() * 0.08;
    this.corner = null; this.wantDrift = false; this.phase = ''; this.phaseT = 0; this.openT = 0;
    this.itemDelay = 0; this.backT = 0; this.holdT = 0; this.holding = false; this.lastItem = null;
    this.trickAt = -1; this.pressT = 0;
    this.slipT = 6 + r() * 10; this.slip = null; // the next small mistake
    this.ram = null; this.ramT = 3 + r() * 6; this.hold = 0;
    this.steer = 0; this.t = r() * 20; this.reverseT = 0; this.goT = 0.05 + r() * 0.3 * (1.2 - this.wit);
    this.things = [];
    this.seen = new Map(); // traps noticed (or not) — decided once per trap
    this.ctl = { steer: 0, throttle: 1, brake: 0, drift: false, item: false, back: false };
  }

  update(dt, race) {
    const k = this.kart, tr = race.track, N = tr.N, ctl = this.ctl, line = race.lineInfo || (race.lineInfo = racingLine(tr));
    this.t += dt; this.step = tr.step; ctl.item = false;
    if (this.backT > 0) this.backT -= dt; else ctl.back = false; // (which way it goes is read when the button comes up again)
    if (this.goT > 0) this.goT -= dt; // reaction to the start signal
    this.thinkT -= dt;
    if (this.thinkT <= 0 || this.off === null) { this.thinkT = 0.07; this.plan(race, line); }
    this.mistakes(dt, k);

    // ---- where to aim: a point on the chosen lane, further ahead the faster we go
    const speed = Math.max(0, k.speed), D = k.drift;
    const lookM = (this.phase === 'slide' ? 8 + speed * 0.44 : 7 + speed * 0.4) * (k.cream > 0 ? 0.72 : 1);
    const p = k.prog + lookM / tr.step, ri = mod(Math.round(p), N);
    this.off += (this.target - this.off) * (1 - Math.exp(-3.4 * dt));
    const hw = tr.HW[ri], off = clamp(line.off[ri] + this.off, -hw + 1.25, hw - 1.25);
    const dx = tr.P[ri].x + tr.R[ri].x * off - k.pos.x, dz = tr.P[ri].z + tr.R[ri].z * off - k.pos.z;
    const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
    const lateral = dx * -fz + dz * fx, forward = dx * fx + dz * fz, dist = Math.hypot(dx, dz) || 1; // (right vector = (−fz, fx))
    const ang = Math.atan2(lateral, forward);
    // the turn rate that reaches it, and how far the wheel has to go for that
    const lock = Math.max(0.2, k.lockRate()), need = (2 * Math.max(speed, 4) * Math.sin(clamp(ang, -1.5, 1.5))) / dist / lock;
    let steer = clamp(need * 1.2, -1, 1);
    if (Math.abs(ang) > 1.5) steer = Math.sign(ang);

    // ---- drift
    this.slide(dt, race, line, need, speed, lock);
    if (this.phase === 'hop') steer = this.corner.dir * Math.max(0.55, Math.abs(steer));
    else if (D.active) {
      const want = need * D.dir, sd = want >= TUNE.driftNeutral ? (want - TUNE.driftNeutral) / Math.max(0.05, TUNE.driftIn) : (want - TUNE.driftNeutral) / Math.max(0.05, TUNE.driftOut);
      steer = clamp(sd * 1.1, -1, 1) * D.dir;
      this.openT = sd < -0.9 ? this.openT + dt : 0; // cannot open the slide any further: time to let go
    }
    ctl.drift = this.phase === 'hop' || this.phase === 'slide';

    // ---- ramps: a trick at the lip, most of the time
    if (k.rampM > -4 && k.rampM < 90 && this.trickAt < 0) this.trickAt = this.rng.next() < 0.35 + 0.6 * this.wit ? 0.03 + this.rng.next() * 0.2 : 9;
    if (k.padJump && !k.trick && this.trickAt >= 0 && k.airT > this.trickAt) { this.pressT = 0.08; this.trickAt = 9; if (this.rng.next() < 0.55) this.trickSteer = this.rng.next() < 0.5 ? -1 : 1; else this.trickSteer = 0; }
    if (!k.air && k.rampM <= -6 && this.trickAt >= 0) this.trickAt = -1;
    if (this.pressT > 0) { this.pressT -= dt; ctl.drift = !k.lastDriftBtn || this.pressT < 0.05; steer = this.trickSteer * 0.6; }

    // ---- the hand on the wheel: a little late, never perfectly still
    const hand = (1 - this.style.line * 0.6) * (1.15 - this.wit * 0.6) * 0.07;
    let shake = hand * (Math.sin(this.t * 2.3) + 0.6 * Math.sin(this.t * 5.1 + 1));
    if (k.cream > 0) shake += 0.42 * Math.sin(this.t * 3.4) * Math.min(1, k.cream);
    if (this.slip?.kind === 'wobble') shake += 0.55 * Math.sin(this.slip.t * 11);
    if (this.slip?.kind === 'late') steer *= 0.35;
    if (this.phase === 'hop') shake = 0;
    this.steer += (clamp(steer + shake, -1, 1) - this.steer) * (1 - Math.exp(-(this.phase === 'hop' ? 30 : 15) * dt));

    // ---- pedals
    let thr = this.goT > 0 ? 0 : Math.abs(ang) > 1.1 ? 0.4 : 1, brk = 0;
    if (this.slip?.kind === 'lift') thr = 0;
    // right behind the player, in the middle of their picture: drop back a few lengths, or come past on one side
    if (this.hold > 0.4 && k.boost <= 0) { thr = 0; if (this.closing > 1 && this.phase !== 'slide') brk = Math.max(brk, 0.45); }
    // too fast for the corner: ease off, or touch the brake
    const over = Math.abs(need) - 1.15;
    if (over > 0 && speed > 15 && !k.air) { thr = Math.min(thr, 0.3); if (over > 0.5 && k.boost <= 0) brk = clamp(over * 0.5, 0, 0.6); }
    // and look a second ahead: a corner that cannot be taken at this speed is braked for in time (which also ends a boost)
    const tight = speed > 15 && !k.air ? speed * this.bend(line, k, speed * 0.25, speed * 0.95) / (D.active ? lock * (TUNE.driftNeutral + TUNE.driftIn) : lock) : 0;
    if (tight > (D.active ? 0.9 : 1.12)) { // (a slide needs room: it answers late and cannot be tightened)
      thr = Math.min(thr, 0.2); if (tight > 1.3 || k.boost > 0.25) brk = Math.max(brk, 0.75); else if (D.active && tight > 1.02) brk = Math.max(brk, 0.45);
    }
    // stuck facing a wall → back off a bit
    if (this.reverseT > 0) { this.reverseT -= dt; thr = 0; brk = 1; this.steer = -Math.sign(ang); ctl.drift = false; }
    else if (Math.abs(ang) > 2.0 && speed < 4) this.reverseT = 0.8;
    this.thr = thr; this.brk = brk; this.crossing(race); thr = this.thr; brk = this.brk;

    ctl.steer = this.steer; ctl.throttle = thr; ctl.brake = brk;
    this.useItems(dt, race, line);
    return ctl;
  }

  // the sharpest turn of the line between a and b metres ahead (1/m)
  bend(line, k, a, b) {
    const N = line.curv.length, step = this.step, end = b / step; let c = 0;
    for (let i = Math.floor(a / step); i <= end; i += 2) c = Math.max(c, Math.abs(line.curv[(k.idx + i) % N]));
    return c;
  }

  // ---- lane choice: look at nine places across the road some way ahead and take the best one
  plan(race, line) {
    const k = this.kart, tr = race.track, N = tr.N, st = this.style, speed = Math.max(6, k.speed);
    const ahead = clamp(speed * 1.0, 10, 30), ai = mod(Math.round(k.prog + ahead / tr.step), N), hw = tr.HW[ai], lim = hw - 1.4;
    const base = line.off[ai], here = k.loc.d ?? 0;
    this.laneT -= 0.07;
    if (this.laneT <= 0) { this.laneT = 2.5 + this.rng.next() * 5; this.lane = (this.rng.next() - 0.5) * 2; }
    const home = clamp(base + this.lane * st.wide * (1.3 - 0.8 * this.wit) * 2.6, -lim, lim);
    const last = clamp(base + this.target, -lim, lim);

    // what is around: karts, traps, pads, item boxes — as metres ahead and lateral place
    const things = this.things; things.length = 0; // three numbers each: where, how wide, how bad (below 0: good)
    let hold = 0; this.closing = 0;
    const wrap = (ds) => (ds < -N / 2 ? ds + N : ds > N / 2 ? ds - N : ds) * tr.step;
    for (const o of race.karts) {
      if (o === k || o.ghost > 0) continue;
      const m = wrap(o.prog - k.prog);
      if (m < -4 || m > 26) continue;
      if (o.isHuman && !o.finished && m > 1.6 && m < 12) { hold = clamp((3.3 - Math.abs(o.loc.d - here)) / 0.8, 0, 1) * clamp((12 - m) / 2.5, 0, 1); this.closing = k.speed - o.speed; }
      const gap = k.speed - o.speed, danger = o.comet > 0 || o.giant > 0 || o.express > 0;
      if (Math.abs(m) < 3.2) things.push(o.loc.d, 2.7, 2.2 - st.aggr * this.aggr); // side by side
      else if (m > 0 && !danger && m < 15 && m > 4 && gap > -4 && gap < 5 && k.slip < 1 && k.boost <= 0 && !o.isHuman && this.wit > 0.3) things.push(o.loc.d, 1.7, -1.1 * this.wit); // a tow
      else if (m > 0 && o.isHuman && m < 18) things.push(o.loc.d, 4.4, 8); // the player's own view is right behind them: go past on one side, never sit there
      else if (m > 0) things.push(o.loc.d, 2.6, (gap > 0 ? 1.4 + gap * 0.35 : 0.5) * (1 - m / 30) + (danger ? 3 : 0)); // go round
      else if (danger) things.push(o.loc.d, 3.2, 3); // get out of the way of a giant or a comet
    }
    for (const t of race.items.traps) {
      const m = wrap(t.prog - k.prog);
      if (m < 1 || m > 34) continue;
      if (!this.seen.has(t)) { this.seen.set(t, this.rng.next() < 0.5 + 0.48 * this.wit); if (this.seen.size > 40) this.seen.delete(this.seen.keys().next().value); }
      if (this.seen.get(t) && !k.untouchable) things.push(t.d, 2.3, 7);
    }
    if (!(k.item && (k.item2 || k.item2 === undefined)) && !k.roulette) {
      const row = race.items.nextRow(k.prog, 18);
      if (row) for (const b of row.boxes) if (b.active) things.push(b.d, 1.5, k.item ? -1 : -2.6);
    }
    // eyes that sweep the road with beams: where will they be when this kart gets there?
    for (const h of race.hazards) if (h.gazes && !k.untouchable) for (const g of h.gazes) {
      const m = wrap(g.prog - k.prog); if (m < -2 || m > 42) continue;
      const d = h.ahead(g, Math.max(0, m) / speed); if (d !== null) things.push(d, 3.6, 3 + 5 * this.wit);
    }
    const shut = race.crossingAhead?.(k, 90); // the barriers are down: no time for a boost
    for (const p of race.pads) {
      if (p.kind !== 'boost') continue;
      const m = wrap(p.prog - k.prog);
      if (m > 2 && m < 45) things.push(p.d, 2.6, shut && shut.dist > m ? 6 : -2.4 * (0.4 + 0.6 * this.wit));
    }
    if (race.items.shardRows) this.wantShards(race.items.shardRows, wrap, things);

    let best = last, bc = Infinity;
    for (let j = 0; j <= 10; j++) {
      const c = j === 10 ? home : -lim + (2 * lim * j) / 9;
      let cost = (c - home) ** 2 * (0.05 + 0.05 * st.line) + (c - here) ** 2 * 0.012 + (c - last) ** 2 * 0.03;
      for (let i = 0; i < things.length; i += 3) { const g = Math.abs(c - things[i]) / things[i + 1]; if (g < 1) cost += things[i + 2] * (1 - g * g); }
      if (cost < bc) { bc = cost; best = c; }
    }
    this.hold += (hold - this.hold) * 0.25; // (race.js eases the kart off a little by this much)
    // lean on the kart beside you now and then
    this.ramT -= 0.07;
    if (this.ramT <= 0) {
      this.ramT = (4 + this.rng.next() * 9) / (0.3 + st.aggr * this.aggr);
      const n = race.karts.find((o) => o !== k && !o.untouchable && Math.abs(wrap(o.prog - k.prog)) < 2 && Math.abs(o.loc.d - here) < 4.5);
      if (n && this.rng.next() < st.aggr * this.aggr) this.ram = { o: n, t: 0.4 + this.rng.next() * 0.3 };
    }
    if (this.ram) { this.ram.t -= 0.07; best = this.ram.o.loc.d; if (this.ram.t <= 0) this.ram = null; }
    this.target = clamp(best, -lim, lim) - base;
    if (this.off === null) this.off = this.target;
  }

  // small stars on the road: worth a slight detour
  wantShards(list, wrap, things) {
    const k = this.kart; if (k.shards >= 10) return;
    let n = 0;
    for (const s of list) {
      if (s.active === false || s.d === undefined) continue;
      const m = wrap(s.prog - k.prog);
      if (m > 3 && m < 26 && n++ < 6) things.push(s.d, 1.6, -0.5);
    }
  }

  // ---- drifting: hop into the corner in time, hold the slide along the line, let go when the road opens up
  slide(dt, race, line, need, speed, lock) {
    const k = this.kart, tr = race.track, N = tr.N, D = k.drift, C = line.corners;
    this.phaseT += dt;
    if (this.phase === 'hop') {
      if (D.active) { this.phase = 'slide'; this.phaseT = 0; this.openT = 0; }
      else if (this.phaseT > 0.5 || k.spin > 0) { this.phase = 'rest'; this.phaseT = 0; }
      return;
    }
    if (this.phase === 'slide') {
      if (!D.active) { this.phase = 'rest'; this.phaseT = 0; return; }
      // how much of the corner is still to come
      const c = this.corner; let left = 0;
      const from = Math.round(k.prog + speed * 0.12 / tr.step), into = mod(from - c.start + N / 2, N) - N / 2;
      for (let i = into; i < c.len; i += 2) left += Math.max(0, line.curv[mod(c.start + i, N)] * c.dir) * tr.step * 2;
      const almost = D.level < 3 && k.charge > 0.72 && this.wit > 0.4; // the next colour is close: hold on a little longer
      const done = left < 0.09 + (D.level ? 0.05 : 0) && !(almost && this.openT < 0.05 && left > -1 && this.phaseT < 6 && need * D.dir > 0.03);
      // the turbo that follows makes it a third faster: not yet, if the road still turns too much for that
      if (done && D.level && this.openT < 0.05 && this.phaseT < 6 && speed * 1.33 * this.bend(line, k, 0, speed * 0.55) > lock * 0.72) return;
      if (done || this.openT > 0.16 || this.phaseT > 7 || k.offroad || this.slip?.kind === 'miss') { this.phase = 'rest'; this.phaseT = 0; }
      return;
    }
    if (this.phase === 'rest' && this.phaseT < 0.18) return;
    this.phase = '';
    if (!C.length || k.air || k.offroad || speed < 13 || k.spin > 0 || k.flat > 0 || k.express > 0 || k.rampM > -30) return;
    const c = C[line.next[mod(Math.floor(k.prog), N)]];
    if (c !== this.corner) { // decide once per corner
      this.corner = c;
      this.wantDrift = c && c.angle > 0.5 - 0.12 * this.wit && this.rng.next() < (0.62 + 0.38 * this.wit) * (0.6 + 0.4 * this.style.drift);
      this.early = 0.16 + this.rng.next() * 0.16; // seconds before the corner
    }
    if (!c || !this.wantDrift) return;
    let toGo = mod(c.start - k.prog + N / 2, N) - N / 2; toGo *= tr.step; // metres to the corner (negative: in it)
    const inside = -toGo / tr.step;
    if (toGo > speed * (0.2 + this.early) || inside > c.len * 0.55) return;
    if (need * c.dir < 0.04) return; // not turning in yet
    this.phase = 'hop'; this.phaseT = 0;
  }

  // ---- everybody slips up sometimes: turning in late, wobbling, lifting off, letting go of a drift too soon
  mistakes(dt, k) {
    if (this.slip) { this.slip.t += dt; if (this.slip.t > this.slip.dur) this.slip = null; return; }
    this.slipT -= dt;
    if (this.slipT > 0 || k.speed < 12 || k.isHuman) return;
    const calm = this.style.nerve * 0.6 + this.wit * 0.4;
    this.slipT = 5 + calm * 16 + this.rng.next() * 14;
    const kind = this.rng.pick(['late', 'wobble', 'lift', 'miss']);
    this.slip = { kind, t: 0, dur: kind === 'late' ? 0.32 : kind === 'wobble' ? 0.7 : kind === 'lift' ? 0.45 : 0.3 };
  }

  // a closed level crossing ahead: ease off and stop before the barrier (unless already too close to stop)
  crossing(race) {
    let { thr, brk } = this;
    const k = this.kart, tr = race.track, N = tr.N, cr = race.crossingAhead?.(k, 75);
    if (!cr || k.express > 0) return;
    // stop line 11 m before the rails (already past it at speed: carry on through), or behind a kart already
    // waiting in this lane
    const line = cr.dist - 11, v = Math.max(0, k.speed), step = tr.step;
    if (line > -1 || v < 7) {
      let stopAt = line;
      for (const o of race.karts) {
        if (o === k || o.speed > 4) continue;
        let ds = o.prog - k.prog; if (ds < -N / 2) ds += N; else if (ds > N / 2) ds -= N;
        const m = ds * step;
        if (m > 0 && m < line + 6 && Math.abs(o.loc.d - k.loc.d) < 2.8) stopAt = Math.min(stopAt, m - 4.8);
      }
      const need = (v * v) / (2 * Math.max(0.4, stopAt));
      if (stopAt < 0.5) { thr = 0; brk = v > 1.2 ? 1 : 0; }
      else if (v < 1.2) { thr = stopAt > 3 ? 0.35 : 0; brk = 0; }
      else if (need > 7) { thr = 0; brk = clamp(need / 30, 0.25, 1); }
      else if (stopAt < v * 1.6) thr = 0;
      if (thr === 0) { this.phase = 'rest'; this.phaseT = 0; this.ctl.drift = false; }
    }
    this.thr = thr; this.brk = brk;
  }

  // ---- items: think for a moment, then use each one for what it is good at. Puddings, bubbles and bombs are held
  // behind the kart as a guard while there is somebody to be afraid of
  useItems(dt, race, line) {
    const k = this.kart, ctl = this.ctl, tr = race.track, N = tr.N;
    if (!k.item || k.roulette > 0 || k.finished) { this.itemDelay = 0.5 + this.rng.next() * 2.4 / (0.5 + this.aggr); this.holding = false; this.lastItem = null; return; }
    if (k.item !== this.lastItem) { this.lastItem = k.item; this.itemT = 0; this.holding = false; this.itemDelay = Math.max(this.itemDelay, 0.4 + this.rng.next() * 1.6 / (0.5 + this.aggr)); }
    this.itemT += dt; this.itemDelay -= dt;
    if (this.holding) { ctl.item = true; this.holdT += dt; }
    if (this.itemDelay > 0) return;
    const it = k.item, clever = this.style.items * 0.5 + this.wit * 0.5, T = this.itemT;
    // karts ahead and behind, in metres and sideways
    let front = Infinity, back = Infinity, fd = 0, bd = 0, crowd = 0;
    for (const o of race.karts) {
      if (o === k || o.finished) continue;
      const m = (o.raceDist - k.raceDist) * tr.step, lat = o.loc.d - k.loc.d;
      if (Math.abs(m) < 14) crowd++;
      if (m > 1 && m < front) { front = m; fd = lat; }
      if (m < -1 && -m < back) { back = -m; bd = lat; }
    }
    const straight = this.bend(line, k, 6, 30) < 0.012, clear = straight && this.bend(line, k, 30, 30 + k.speed) < 0.02; // clear: room for a rocket
    const chased = race.items.shots.some((s) => s.target === k && Math.abs(((s.prog - k.prog + N * 1.5) % N) - N / 2) * tr.step < 45);
    let fire = false, bk = false;
    switch (it) {
      case 'boost': case 'triple': fire = k.boost <= 0.15 && (k.offroad || (clear && k.speed > 8) || (straight && T > 6) || T > 9) && !race.crossingAhead?.(k, 130); break;
      case 'pudding':
        if (back < 13 && Math.abs(bd) < 2.6 + (1 - clever) * 2) { fire = true; bk = true; }
        else if (front > 9 && front < 22 && Math.abs(fd) < 2 && straight && clever > 0.6 && T > 3) fire = true;
        else if (T > 14) { fire = true; bk = true; }
        break;
      case 'bubble': case 'triplebubble':
        if (front < 26 && front > 4 && Math.abs(fd) < 1.2 + front * 0.05 && straight) fire = true;
        else if (back < 11 && Math.abs(bd) < 1.8 && clever > 0.5) { fire = true; bk = true; }
        else fire = T > 13;
        break;
      case 'firework': if (front > 9 && front < 26) fire = true; else if (back < 12 && T > 1.5) { fire = true; bk = true; } else fire = T > 12; break;
      case 'homing': fire = (k.place > 1 && front < 160 && T > 1) || T > 8; break;
      case 'shield': fire = chased || crowd > 1 || T > 7; break;
      case 'comet': case 'giant': fire = crowd > 0 || k.offroad || T > 4; break;
      case 'meteor': case 'cream': case 'bell': fire = k.place > 1 ? T > 1.2 : T > 6; break;
      default: fire = true; // ghost, express …
    }
    if (chased && GUARDS.has(it) && !this.holding) { fire = false; this.holding = true; this.holdT = 0; }
    // the guard: pressed and held; letting the button go lets the thing go
    if (GUARDS.has(it) && !fire && !this.holding && back < 30 && clever > 0.45) { this.holding = true; this.holdT = 0; ctl.item = true; return; }
    if (this.holding) {
      if (fire && this.holdT > 0.3) { this.holding = false; ctl.item = false; ctl.back = bk; this.backT = 0.1; this.itemDelay = 0.6 + this.rng.next(); }
      return;
    }
    if (fire) { ctl.item = true; ctl.back = bk; this.backT = 0.1; this.itemDelay = 0.45 + this.rng.next() * 1.4 / (0.5 + this.aggr); }
  }
}
