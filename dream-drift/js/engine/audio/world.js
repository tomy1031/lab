// engine/audio/world.js — what a race sounds like all the time: your motor, wheels, drift and wind, the rivals passing by, things flying at you,
// the air of the course. frame() only turns knobs on a handful of loops; a loop that has been silent for a while is taken away.
import { clamp, lerp, smooth } from './dsp.js';
import { ENGINES } from './loops.js';

// what lies under the wheels → which recording rolls, which one skids
const GROUND = {
  asphalt: 'roll', asphalt_new: 'roll', asphalt_worn: 'rollRough', concrete: 'roll', pavement: 'rollRough', cobbles: 'rollRough', slabs: 'rollRough', seastone: 'rollRough', stone: 'rollRough', planks: 'rollWood', wafer: 'rollWood', wood: 'rollWood', glass: 'rollGlass',
  laterite: 'rollGravel', dirt: 'rollGravel', gravel: 'rollGravel', sand: 'rollGravel', earth: 'rollGravel', icing: 'rollGrass', cream: 'rollGrass', snow: 'rollGrass', grass: 'rollGrass', rice: 'rollWater', water: 'rollWater', mud: 'rollWater',
};
const SOFT = new Set(['rollGravel', 'rollGrass', 'rollWater']);
// The air: beds [loop, level, from, to (part of the lap; none = everywhere)], calls [effect, level, seconds between, from, to],
// crowd = [where, how wide, how loud] along the lap (0 = the start line)
export const AIRS = {
  candy: { ground: 'rollGrass', beds: [['airSoft', 0.8]], calls: [['twinkle', 0.6, 7], ['bird1', 0.5, 9]], crowd: [[0, 0.06, 1], [0.32, 0.05, 0.5]] },
  forest: { ground: 'rollGrass', beds: [['airNight', 0.8], ['airLeaves', 0.35], ['airWater', 0.9, 0.2, 0.42]], calls: [['owl', 0.8, 13], ['frog', 0.9, 4, 0.18, 0.44], ['twinkle', 0.4, 8, 0.6, 1]], crowd: [[0, 0.05, 0.5]] },
  coral: { ground: 'rollGravel', deep: 1, beds: [['airDeep', 1]], calls: [['bubbles', 1, 3.5], ['whale', 1, 17]], crowd: [[0, 0.04, 0.35]] },
  galaxy: { ground: 'rollGlass', beds: [['airSpace', 1]], calls: [['blip', 0.6, 8], ['twinkle', 0.5, 6]], crowd: [[0, 0.05, 0.7]] },
  angkor: { ground: 'rollGravel', beds: [['airLeaves', 0.5], ['airCicada', 0.7, 0.2, 0.92], ['airWater', 0.6, 0.94, 0.12]], calls: [['bird1', 0.9, 3.5], ['bird2', 0.9, 5], ['hoopoe', 0.8, 9], ['rooster', 0.4, 21]], crowd: [[0, 0.05, 0.6]] },
  angkorneon: { ground: 'rollRough', beds: [['airNight', 0.7], ['airSpace', 0.35], ['airWater', 0.5, 0.94, 0.12]], calls: [['blip', 0.5, 7], ['twinkle', 0.5, 6], ['frog', 0.5, 9, 0.02, 0.4]], crowd: [[0, 0.07, 1], [0.69, 0.05, 0.7]] },
  phnompenh: { ground: 'rollRough', beds: [['airTown', 1], ['airWater', 0.5, 0.94, 0.3]], calls: [['moto', 1, 5], ['beep', 0.8, 7], ['bikebell', 0.8, 9], ['bird2', 0.4, 14]], crowd: [[0, 0.08, 1], [0.6, 0.08, 0.5], [0.8, 0.06, 0.6]] },
  bokor: { ground: 'rollGravel', beds: [['airWind', 1], ['airLeaves', 0.3]], calls: [['hornbill', 0.7, 13], ['bird2', 0.7, 8], ['bird1', 0.4, 10]], crowd: [[0, 0.04, 0.4]] },
  battambang: { ground: 'rollGrass', beds: [['airLeaves', 0.6], ['airCicada', 0.45, 0.2, 0.9], ['airTown', 0.7, 0.86, 0.16]], calls: [['cowbell', 1, 6], ['cow', 0.8, 15], ['rooster', 0.7, 14], ['bird1', 0.7, 6], ['frog', 0.6, 7, 0.3, 0.7]], crowd: [[0, 0.06, 0.9]] },
};
const inside = (p, a, b) => (a === undefined ? 1 : a <= b ? smooth(a - 0.015, a + 0.015, p) * (1 - smooth(b - 0.015, b + 0.015, p)) : Math.max(smooth(a - 0.015, a + 0.015, p), 1 - smooth(b - 0.015, b + 0.015, p)));

class Loop {
  constructor(W, key, out) { this.W = W; this.key = key; this.out = out; this.g = -1; this.r = 1; this.p = 0; this.quiet = 0; }
  set(gain, rate = 1, pan = 0, ease = 0.05) {
    const { ctx, bank } = this.W, t = ctx.currentTime;
    if (!this.src) {
      if (gain < 0.004) return; const e = bank.get('l:' + this.key); if (!e) { if (!this.asked) { this.asked = true; bank.need(['l:' + this.key]); } return; }
      const s = this.src = ctx.createBufferSource(), a = this.amp = ctx.createGain(); s.buffer = e.buf; s.loop = true; a.gain.value = 0; s.connect(a); let n = a;
      if (ctx.createStereoPanner) { n = this.pan = ctx.createStereoPanner(); a.connect(n); } n.connect(this.out); s.playbackRate.value = this.r = rate; s.start(t, Math.random() * e.buf.duration); this.g = 0; this.p = 0;
    }
    if (Math.abs(gain - this.g) > 0.004 || (gain === 0 && this.g)) { this.amp.gain.setTargetAtTime(gain, t, ease); this.g = gain; }
    if (Math.abs(rate - this.r) > 0.002) { this.src.playbackRate.setTargetAtTime(rate, t, 0.03); this.r = rate; }
    if (this.pan && Math.abs(pan - this.p) > 0.02) { this.pan.pan.setTargetAtTime(pan, t, 0.05); this.p = pan; }
    if (gain < 0.004) { if (++this.quiet > 90) this.end(0.05); } else this.quiet = 0;
  }
  end(fade = 0.08) { if (!this.src) return; const t = this.W.ctx.currentTime; this.amp.gain.setTargetAtTime(0, t, fade); this.src.stop(t + fade * 6); this.src = null; this.g = -1; this.quiet = 0; }
}

export class World {
  constructor(A) { this.A = A; this.ctx = A.ctx; this.bank = A.bank; this.loops = new Map(); this.slots = [null, null, null]; this.reset(); }
  reset() { for (const l of this.loops.values()) l.end(); this.loops.clear(); this.slots.fill(null); this.gear = 0; this.dip = 0; this.r = 0.6; this.load = 0; this.place = 0; this.placeT = 0; this.was = {}; this.calls = []; this.t = 0; }
  // what the course and the field of racers will need
  open(id, chars = []) { this.air = AIRS[id] || AIRS.candy; this.calls = this.air.calls.map((c) => ({ c, t: 1 + Math.random() * c[2] })); this.A.deep(this.air.deep ? 1 : 0); return [...this.air.beds.map((b) => 'l:' + b[0]), ...chars.flatMap((c) => [`l:${c}.hi`]), ...this.air.calls.map((c) => `x:${c[0]}:0`)]; }
  loop(key, bus, tag = key) { let l = this.loops.get(tag); if (!l || l.key !== key) { l?.end(); l = new Loop(this, key, this.A.bus[bus]); this.loops.set(tag, l); } return l; }
  silence(fade = 0.08) { for (const l of this.loops.values()) l.end(fade); this.slots.fill(null); }

  // your own motor. k: { char, speed01, load 0…1, boost, air, rev, size }
  motor(dt, id, sp, load, { boost = 0, air = 0, rev = 0, size = 1, vol = 1 } = {}) {
    const E = ENGINES[id] || ENGINES.luna; let r;
    if (E.gears && sp > 0.03) {
      const x = clamp(sp, 0, 0.999) * E.gears, up = Math.floor(x + (Math.floor(x) < this.gear ? 0.12 : 0)); // (change down a little later than up)
      if (up !== this.gear) { if (up > this.gear) this.dip = 1; this.gear = up; }
      const u = clamp(x - this.gear, 0, 1); r = lerp(0.36 + 0.11 * this.gear, 0.86 + 0.045 * this.gear, u);
    } else r = lerp(0.05, 1, sp ** 0.8);
    r = Math.max(r, sp < 0.05 ? rev * 0.75 : 0) + 0.14 * (boost ? 1 : 0) + 0.1 * (air ? load : 0);
    this.r += (r - this.r) * (1 - Math.exp(-(this.dip > 0.4 ? 26 : 11) * dt)); this.load += (load - this.load) * (1 - Math.exp(-9 * dt)); this.dip = Math.max(0, this.dip - dt * 9);
    const rate = (E.from + (E.to - E.from) * this.r) * size, cut = 1 - 0.55 * this.dip, L = this.load;
    this.loop(id + '.lo', 'motor', 'me.lo').set(vol * E.v * cut * (0.62 - 0.34 * L), rate); this.loop(id + '.hi', 'motor', 'me.hi').set(vol * E.v * E.hi * cut * (0.10 + (0.30 + 0.26 * sp + (boost ? 0.12 : 0)) * L), rate);
  }

  frame(dt, race, me, o = {}) {
    const A = this.A, sp = Math.abs(me.speed) / (me.maxSpeed || 1), s1 = Math.min(1, sp), D = me.drift || {}, run = race.phase === 'race' && !me.finished, h = me.heading, rx = -Math.cos(h), rz = Math.sin(h); this.t += dt;
    const at = race.track ? ((((me.prog || 0) / race.track.N) % 1) + 1) % 1 : 0;
    // ---- your kart
    const alive = race.phase !== 'intro', out = me.finished ? 0 : 1, size = me.giant > 0 ? 0.74 : me.tiny > 0 ? 1.42 : 1, stop = me.spin > 0 || me.flat > 0;
    if (alive && out && !(me.express > 0)) this.motor(dt, me.char.id, s1, stop ? 0 : me.brake > 0.2 ? 0 : race.phase === 'race' ? me.throttle || 0 : me.rev || 0, { boost: me.boost > 0, air: me.air, rev: me.rev || 0, size, vol: me.ghost > 0 ? 0.5 : 1 });
    else for (const t of ['me.lo', 'me.hi']) this.loops.get(t)?.set(0);
    this.loop('steam', 'motor').set(me.express > 0 ? 0.9 : 0, 1.2 + 0.5 * s1);
    const ground = this.ground(race, me, at), roll = me.air || !alive ? 0 : smooth(0.04, 0.9, s1);
    for (const g of ['roll', 'rollRough', 'rollGravel', 'rollGrass', 'rollWood', 'rollWater', 'rollGlass']) { const on = g === ground ? roll : 0; if (on || this.loops.has(g)) this.loop(g, 'tyres').set(on * (SOFT.has(g) && me.offroad ? 0.85 : 0.5), g === 'rollWood' ? 0.5 + 0.9 * sp : 0.72 + 0.4 * sp, 0, 0.06); }
    const curb = me.surface === 'curb' && !me.air ? roll : 0; if (curb || this.loops.has('curb')) this.loop('curb', 'tyres').set(curb * 0.6, 0.35 + 0.9 * sp);
    const skid = D.active && !me.air ? smooth(0.2, 0.7, s1) : me.brake > 0.5 && sp > 0.25 && !me.air ? 0.5 : 0, soft = SOFT.has(ground), bend = Math.abs(me.steer || 0);
    this.loop('skid', 'tyres').set(soft ? 0 : skid * (0.42 + 0.2 * bend), 0.9 + 0.14 * bend + 0.05 * Math.sin(this.t * 7)); this.loop('skidSoft', 'tyres').set(soft ? skid * 0.7 : 0, 0.9 + 0.2 * s1);
    // the charge: a hum that climbs from step to step, and rises a little towards the next one
    const lv = D.active ? D.level || 0 : 0, next = [0.7, 1.45, 2.4][lv] || 2.4, prev = [0, 0.7, 1.45, 2.4][lv], u = D.active ? clamp((D.charge - prev) / (next - prev || 1)) : 0;
    this.loop('charge', 'fx').set(D.active && lv < 3 ? 0.14 + 0.16 * lv + 0.12 * u : 0, [1, 1.26, 1.5, 2][lv] * (1 + 0.05 * u), 0, 0.03); this.loop('chargeMax', 'fx').set(D.active && lv >= 3 ? 0.5 : 0, 1, 0, 0.02);
    this.loop('jet', 'fx').set(run && (me.boost > 0 || me.comet > 0) ? 0.55 : 0, 0.9 + 0.25 * s1, 0, me.boost > 0 ? 0.03 : 0.12);
    this.loop('wind', 'fx').set(alive && out ? 0.42 * s1 * s1 + (me.boost > 0 ? 0.18 : 0) + (me.air ? 0.1 : 0) : 0, 0.8 + 0.45 * sp); this.loop('slip', 'fx').set(run && me.slip > 0.05 ? 0.2 + 0.5 * me.slip : 0, 0.85 + 0.4 * (me.slip || 0));
    // ---- the others: the three nearest, with the pitch of coming and going
    this.rivals(race, me, rx, rz, alive);
    this.shots(race, me, rx, rz);
    // ---- places won and lost
    if (run && me.place) { if (!this.place) this.place = me.place; if (me.place !== this.place) { this.placeT += dt; if (this.placeT > 0.22) { const up = me.place < this.place; if (race.raceTime > 3 || !('raceTime' in race)) { A.play(up ? 'overtake' : 'overtaken'); if (up && Math.random() < 0.35) A.voice(me.char.id, 'happy', { gain: 0.8 }); } this.place = me.place; this.placeT = 0; } } else this.placeT = 0; }
    for (const [k, on, off] of [['tiny', null, 'shrinkback'], ['giant', null, 'shrinkback']]) { const now = me[k] > 0; if (this.was[k] && !now && off) A.play(off); this.was[k] = now; }
    if (run && me.wrongWay > 1.2 && (this.wrongT = (this.wrongT || 0) - dt) <= 0) { this.wrongT = 1.4; A.play('wrong'); } // (the sign on the screen comes at the same moment)
    // ---- the music listens
    A.band({ sp: run && (s1 > (this.fast ? 0.5 : 0.68) || me.boost > 0) ? (this.fast = 1) : (this.fast = 0), first: run && me.place === 1 && (race.karts?.length || 1) > 1 ? 1 : 0, star: run && (me.comet > 0 || me.giant > 0 || me.express > 0) });
    this.ambience(dt, at, race, me);
  }
  ground(race, me, at) {
    const road = race.track?.def?.road || race.track?.road || {}; let s;
    if (me.offroad) return GROUND[me.surface] || this.air?.ground || 'rollGrass';
    if (this.at === undefined || Math.abs(at - this.at) > 0.004 || this.def !== road) { // which stretch of the road
      this.at = at; this.def = road; s = road.surface; const list = Array.isArray(road.zones) ? road.zones : Object.values(road).find((v) => Array.isArray(v) && v[0]?.from !== undefined) || [];
      for (const z of list) if (z.surface && (z.from <= z.to ? at >= z.from && at < z.to : at >= z.from || at < z.to)) s = z.surface;
      this.under = GROUND[s] || 'roll';
    }
    return this.under;
  }
  // how something at pos with speed vel sounds from your seat
  hear(me, pos, vel, rx, rz) {
    const dx = pos.x - me.pos.x, dy = pos.y - me.pos.y, dz = pos.z - me.pos.z, d = Math.hypot(dx, dy, dz) || 0.01, v = vel ? ((vel.x - (me.vel?.x || 0)) * dx + (vel.z - (me.vel?.z || 0)) * dz) / d : 0;
    this.d = d; this.pn = clamp((dx * rx + dz * rz) / Math.max(d, 5), -1, 1) * 0.85; this.dop = clamp(1 - v / 130, 0.75, 1.35); return d;
  }
  rivals(race, me, rx, rz, alive) {
    const near = this.near || (this.near = []); near.length = 0;
    if (alive) for (const k of race.karts || []) if (k !== me) { k._hear = Math.hypot(k.pos.x - me.pos.x, k.pos.y - me.pos.y, k.pos.z - me.pos.z) - (this.slots.includes(k) ? 4 : 0); if (k._hear < 42) near.push(k); }
    near.sort((a, b) => a._hear - b._hear); near.length = Math.min(3, near.length);
    for (let i = 0; i < 3; i++) { const k = this.slots[i]; if (k && !near.includes(k)) { this.loops.get('r' + i)?.end(0.15); this.slots[i] = null; } }
    for (const k of near) {
      let i = this.slots.indexOf(k); if (i < 0) { i = this.slots.indexOf(null); if (i < 0) continue; this.slots[i] = k; }
      const E = ENGINES[k.char.id] || ENGINES.luna, d = this.hear(me, k.pos, k.vel, rx, rz), s = clamp(Math.abs(k.speed) / (k.maxSpeed || 1), 0, 1.3), size = k.giant > 0 ? 0.74 : k.tiny > 0 ? 1.42 : 1;
      this.loop(k.char.id + '.hi', 'rivals', 'r' + i).set(0.42 * E.v * clamp(1 - d / 42) ** 1.8 * (0.35 + 0.65 * Math.min(1, s)), (E.from + (E.to - E.from) * (0.2 + 0.62 * s)) * this.dop * size, this.pn, 0.06);
    }
  }
  shots(race, me, rx, rz) {
    let b = 0, h = 0, m = 0; const list = race.items?.shots || [];
    for (const s of list) { if (!s.pos) continue; const d = this.hear(me, s.pos, s.vel, rx, rz); if (d > 48) continue; const g = clamp(1 - d / 48) ** 1.6; if (s.kind === 'homing' && g > h) { h = g; this.hp = [this.pn, this.dop]; } else if (s.kind === 'meteor' && g > m) { m = g; this.mp = [this.pn, this.dop]; } else if (s.kind !== 'homing' && s.kind !== 'meteor' && g > b) { b = g; this.bp = [this.pn, this.dop]; } }
    if (b || this.loops.has('flyBubble')) this.loop('flyBubble', 'fx').set(b * 0.7, this.bp?.[1] || 1, this.bp?.[0] || 0); if (h || this.loops.has('flyHoming')) this.loop('flyHoming', 'fx').set(h * 0.8, this.hp?.[1] || 1, this.hp?.[0] || 0); if (m || this.loops.has('flyMeteor')) this.loop('flyMeteor', 'fx').set(m * 0.9, this.mp?.[1] || 1, this.mp?.[0] || 0);
  }
  ambience(dt, at, race, me) {
    const air = this.air; if (!air) return;
    for (const [key, lv, a, b] of air.beds) this.loop(key, 'air').set(lv * inside(at, a, b), 1, 0, 0.4);
    let c = 0; for (const [p, w, l] of air.crowd || []) { const d = Math.abs(((at - p + 1.5) % 1) - 0.5); c = Math.max(c, l * (1 - smooth(w * 0.35, w * 1.4, d))); }
    this.excite = Math.max(0, (this.excite || 0) - dt * 0.35); this.crowd = c; this.loop('crowd', 'air').set(c * (0.42 + 0.5 * this.excite), 1, 0, 0.3);
    for (const q of this.calls) { q.t -= dt; if (q.t <= 0) { q.t = q.c[2] * (0.5 + Math.random()); const g = inside(at, q.c[3], q.c[4]); if (g > 0.4) this.A.play(q.c[0], 0, { gain: q.c[1] * (0.5 + 0.5 * Math.random()), pan: (Math.random() - 0.5) * 1.6, rate: 0.92 + Math.random() * 0.16 }); } }
  }
  cheer(g = 1) { this.excite = 1; const c = Math.max(this.crowd || 0, 0.3); this.A.play('cheer', 0, { gain: g * c }); }
}
