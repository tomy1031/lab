// js/bot.js — an autopilot rider: the demo run behind the title screen, your rival, and the tests' test rider.
// It only ever sends the same intent a person sends (lean or steer, crouch, pop, spin, grab, absorb, boost).
import { clamp } from './course.js';

export class Bot {
  constructor(course, { tricks = true, greedy = true, seed = 1, arcade = false, boost = true, wide = 0, seek = null } = {}) {
    this.c = course;
    this.tricks = tricks;
    this.greedy = greedy;
    this.arcade = arcade; // ride with `steer` / `edge` as the keys do, instead of a leaning body
    this.boost = boost;
    this.wide = wide; // the rival rides to one side of the middle, so you see it
    this.seek = seek; // spots to ride through: [{ s, x }] (the tests go looking for hares and snowmen)
    this.spin = 0;
    this.spinTarget = 0;
    this.rand = seed;
    this.prefer = 0; // preferred side when the run splits
    this.lastLean = 0;
  }

  rnd() { this.rand = (this.rand * 16807) % 2147483647; return this.rand / 2147483647; }

  // free stretches of snow across the corridor at s (no island mound)
  lanes(s) {
    const c = this.c, cx = c.cx(s), w = c.hw(s) - 6.5;
    const out = [];
    let a = null;
    for (let x = cx - w; x <= cx + w + 1e-6; x += 0.5) {
      const free = c.featureLift(x, s) < 0.25;
      if (free && a === null) a = x;
      if ((!free || x + 0.5 > cx + w) && a !== null) { const b = free ? x : x - 0.5; if (b - a > 2) out.push([a, b]); a = null; }
    }
    return out.length ? out : [[cx - w, cx + w]];
  }

  // a leaning body turns wider than keys do: try a few leans a second and a half ahead, take the one that
  // stays clear of everything and ends nearest to where it wants to be
  plan(r, xt, lane, err) {
    const c = this.c, v = Math.max(5, r.speed), T = 0.08, s0 = r.s;
    const near = [];
    for (let q = 0; q <= 5; q++) for (const o of c.obstaclesNear(s0 + q * 10)) if (o.kind !== 'snowman' && o.s > s0 && !near.includes(o)) near.push(o);
    let best = 0, low = Infinity;
    const keep = clamp(err * 0.55, -0.3, 0.3);
    for (const l of [keep, -0.32, -0.22, -0.14, -0.07, 0, 0.07, 0.14, 0.22, 0.32]) for (const hold of [0.5, 1.1]) {
      let x = r.pos.x, s = s0, h = r.heading, e = this.lastLean, cost = Math.abs(l - this.lastLean) * 1.5;
      for (let t = 0; t < 1.7; t += T) {
        const to = t < hold ? l : clamp((h + Math.atan2(xt - x, 18)) * 0.55, -0.3, 0.3);
        e += (to - e) * 0.55;
        h -= ((9.81 * Math.tan(clamp(e * 3, -1.08, 1.08))) / v) * T;
        x -= Math.sin(h) * v * T; s += Math.cos(h) * v * T;
        for (const o of near) { const dx = Math.abs(x - o.x), ds = Math.abs(s - o.s); if (dx < o.r + 0.9 && ds < o.r + 0.4 + v * T * 0.5) cost += (1.2 - dx / (o.r + 0.9)) * 60 * (2 - t); }
        if (x < lane[0] - 1.5 || x > lane[1] + 1.5) cost += 1.5;
      }
      cost += Math.abs(x - xt) * 0.6 + Math.abs(h) * 2;
      if (cost < low) { low = cost; best = l; }
    }
    return best;
  }

  update(dt, run) {
    const r = run.rider, c = this.c, p = r.pos, s = r.s;
    const it = { lean: 0, crouch: 0, brake: 0, pop: 0, spin: 0, grab: null, absorb: 0 };
    if (run.state !== 'ride' && run.state !== 'finish') return it;
    const L = clamp(r.speed * 0.85, 7, 20);
    const sa = s + L;
    // which lane: keep the one you are heading into
    const lanes = this.lanes(sa);
    // at a fork, head for the side it likes (the rival picks one per fork)
    const fork = c.islands.find((i) => i.ox === 0 && i.s0 > s && i.s0 < s + 50);
    if (fork && this.fork !== fork) { this.fork = fork; this.prefer = this.rnd() < 0.5 ? -2 : 2; } else if (!fork && this.fork) { this.fork = null; this.prefer = 0; }
    let lane = lanes[0], best = Infinity;
    const want = p.x + this.prefer * 3;
    for (const l of lanes) { const d = want < l[0] ? l[0] - want : want > l[1] ? want - l[1] : 0; if (d < best) { best = d; lane = l; } }
    let xt = (lane[0] + lane[1]) / 2;
    if (lanes.length === 1) xt = c.cx(sa);
    // a kicker ahead in this lane: line up with it
    let kick = null;
    for (const k of c.kickers) {
      const kx = c.cx(k.s) + k.ox;
      if (k.s > s + 2 && k.s < s + 45 && kx > lane[0] - 2 && kx < lane[1] + 2) { kick = k; xt = kx; break; }
    }
    // balloons within reach in this lane
    if (this.greedy && !kick) {
      let bestC = null, bd = Infinity;
      for (let i = 0; i < run.balloons.length; i++) {
        const cr = run.balloons[i];
        if (run.got[i] || cr.air || cr.s < s + 5 || cr.s > s + 26) continue;
        if (cr.x < lane[0] - 1 || cr.x > lane[1] + 1) continue;
        // only what it can still reach: a sideways shift in the time that is left
        const eta = (cr.s - s) / Math.max(6, r.speed), side = cr.x - (p.x + (r.vel.x || 0) * eta);
        if ((2 * Math.abs(side)) / (eta * eta) > (this.arcade ? 24 : 9)) continue;
        const d = Math.abs(cr.x - p.x) + (cr.s - s) * 0.3;
        if (d < bd) { bd = d; bestC = cr; }
      }
      if (bestC) xt = bestC.x;
      for (const g of run.rings) if (g.s > s + 4 && g.s < s + 30 && g.x > lane[0] - 1 && g.x < lane[1] + 1) { xt = g.x; break; }
    }
    const goal = this.seek?.find((q) => q.s > s + 1 && q.s < s + 45);
    if (goal) { kick = null; xt = p.x + (goal.x - p.x) / clamp((goal.s - s) / L, 0.3, 1); }
    if (this.wide && !kick) xt += this.wide * (Math.sin(s / 90) > 0 ? 1 : -1);
    // steer around trees, rocks and ice
    let clearAhead = true, hit = null;
    for (const o of c.obstaclesNear(s).concat(c.obstaclesNear(s + 10), c.obstaclesNear(s + 20), c.obstaclesNear(s + 30))) {
      if (o.kind === 'snowman' || o.s < s + 0.5 || o.s > s + 32) continue;
      if (Math.abs(p.x - o.x) < 3) clearAhead = false;
      if (o.s > s + 26 || (hit && o.s >= hit.s)) continue;
      // where the line to the target passes it
      const k = Math.min(1, (o.s - s) / L), at = p.x + (xt - p.x) * k;
      if (Math.abs(at - o.x) < o.r + 1.5) hit = { ...o, k, at };
    }
    if (hit) {
      // round the nearest one, on the side with room that is nearer
      const need = hit.r + 2.1, sd = Math.abs(p.x - hit.x) > 0.4 ? Math.sign(p.x - hit.x) : hit.at >= hit.x ? 1 : -1;
      const side = hit.x + sd * need > lane[1] ? -1 : hit.x + sd * need < lane[0] ? 1 : sd;
      xt = p.x + (hit.x + side * need - p.x) / Math.max(0.3, hit.k);
    }
    xt = clamp(xt, lane[0], lane[1]);
    // heading toward the target
    const psiDes = -Math.atan2(xt - p.x, L);
    const err = r.heading - psiDes;
    let lean = this.arcade || r.air ? clamp(err * 0.55, -0.3, 0.3) : this.plan(r, xt, lane, err);
    if (this.arcade && !r.air) {
      const want = clamp(err * 2.4, -1, 1);
      this.steer = (this.steer || 0) + (want - (this.steer || 0)) * Math.min(1, dt * 9);
      it.steer = this.steer;
      it.edge = Math.abs(err) > 0.5 ? 1 : 0;
    }
    it.lean = this.lastLean + (lean - this.lastLean) * Math.min(1, dt * 10);
    this.lastLean = it.lean;
    it.crouch = Math.abs(err) < 0.15 && r.speed < 24 ? 0.8 : 0.2;
    if (r.speed > 31) it.brake = 0.5;
    // light the boost on a clear, straight stretch
    if (this.boost && !r.air && clearAhead && Math.abs(err) < 0.12 && (r.turbo ? r.fuel > 0.02 : r.fuel > 0.55) && r.speed < 26) it.boost = true;
    // pop at the lip, and over logs
    if (!r.air && kick) {
      const d = kick.s - s;
      if (d > 0.1 && d < Math.max(1.2, r.speed * 0.06)) it.pop = 1;
    }
    for (const l of c.logs) if (!r.air && l.s - s > 0 && l.s - s < Math.max(2.2, r.speed * 0.2) && p.x > l.x0 - 0.5 && p.x < l.x1 + 0.5) it.pop = 1;
    // in the air: spin and grab on the big ones, absorb the landing
    if (r.air) {
      if (r.airTime < 0.02) {
        const v = r.vel;
        const tAir = (v.y + Math.sqrt(Math.max(0, v.y * v.y + 2 * 9.81 * 1.5))) / 9.81;
        const turns = this.tricks ? Math.floor((tAir - 0.25) * 2.2) : 0;
        this.spinTarget = clamp(turns, 0, 4) * Math.PI * (this.rnd() < 0.5 ? 1 : -1);
        this.spin = 0;
      }
      const rate = 9 * dt;
      this.spin += clamp(this.spinTarget - this.spin, -rate, rate);
      it.spin = this.spin;
      if (this.tricks && r.airTime > 0.15 && r.vel.y > -4) it.grab = 'インディ';
      const h = c.heightS(p.x, -p.z);
      if (p.y - h < 0.8 && r.vel.y < 0) it.absorb = 1;
      it.lean = 0;
      delete it.steer;
    }
    return it;
  }
}
