// race/race.js — one race: the grid, intro / countdown / race / finish phases, laps and standings,
// kart-to-kart bumps, boost pads and ramps, slipstreams, items, rubber-banding and the events the HUD and sound follow.
import * as THREE from 'three';
import { clamp, mod, makeRng, disposeTree } from '../engine/util.js';
import * as PADS from '../track/pads.js';
import { RaceFX } from '../fx/fx.js';
import { Kart, SPEED_CLASSES } from './kart.js';
import { AIDriver, racingLine } from './ai.js';
import { ItemSystem } from './items.js';

export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
export const INTRO_TIME = 6.4, COUNT_TIME = 3.0;
// rocket start: press the accelerator (or the drift button) between these seconds of the countdown and keep it held.
// The middle of the window is the best start
export const ROCKET = { from: 1.55, best: [1.9, 2.55], to: 2.8 };
const SLIP = { near: 3, far: 14, side: 1.6, time: 1.2, boost: 0.9 };
const IDLE = { steer: 0, throttle: 0, brake: 0, drift: false, item: false };
const RAMP_FOOT = PADS.RAMP_FOOT ?? -PADS.RAMP_L / 2; // where the ramp begins, in metres from the point given to buildJumpRamp
const rampSlope = (m) => (m <= 0.05 || m >= PADS.RAMP_L ? 0 : (PADS.rampLift(m) - PADS.rampLift(m - 0.05)) / 0.05);

export class Race {
  // entrants: [{ char, human }] in grid order (index 0 starts at the front)
  constructor({ scene, course, track, hazards = [], entrants, cls = SPEED_CLASSES.normal, laps = 3, seed = 1, attract = false, autoplay = false, quality = 'high' }) {
    this.scene = scene; this.course = course; this.track = track; this.cls = cls;
    this.hazards = hazards;
    this.laps = laps; this.attract = attract; this.autoplay = autoplay;
    this.rng = makeRng(seed);
    this.rnd = () => this.rng.next();
    this.listeners = [];
    this.phase = attract ? 'race' : 'intro';
    this.lights = attract ? 4 : 0; // the start lights: 0 dark, 1–3 red one after the other, 4 green
    this.t = 0; this.raceTime = 0; this.phaseT = 0;
    this.finishCount = 0;
    this.doneT = 0;
    this.group = new THREE.Group(); this.group.name = 'race';
    scene.add(this.group);
    this.quality = quality;
    this.dust = new THREE.Color(course.theme.dust || '#d8c8a8');
    this.fx = new RaceFX({ race: this, group: this.group, track, dust: this.dust, quality });
    this.parts = this.fx.parts;

    this.karts = []; this.ais = new Map();
    const N = track.N;
    entrants.forEach((e, i) => {
      const k = new Kart(e.char, { index: i, isHuman: !!e.human, cls, vrSeat: !!e.vrSeat });
      const back = 3.5 + i * 3.3; // a staggered grid, two abreast
      const side = (i % 2 === 0 ? -1 : 1) * track.HW[0] * 0.38;
      k.placeOnTrack(track, mod(-back / track.step, N), side);
      k.gridSlot = i;
      this.karts.push(k);
      this.group.add(k.rig.root);
      if (!e.human || autoplay) {
        const [a, b] = cls.ai;
        const skill = e.human ? 1 : a + (b - a) * this.rng.next();
        this.ais.set(k, new AIDriver(k, { skill, aggr: cls.aggr, seed: seed * 31 + i * 7 }));
      }
      k.lapTimes = []; k.lapStart = 0; k.lapMax = 1; k.lap = 1; k.rocket = false;
    });
    this.humans = this.karts.filter((k) => k.isHuman); this.order = [];
    this.items = new ItemSystem(this);
    this.group.add(this.items.group);
    this.buildPads();
    this.lineInfo = racingLine(track); this.line = this.lineInfo.off;
    this.updateStandings();
  }

  on(fn) { this.listeners.push(fn); }
  emit(type, data = {}) { for (const fn of this.listeners) fn(type, data); }

  // boost pads and jump ramps: the race knows where they are, track/pads.js what they look like
  buildPads() {
    const tr = this.track, N = tr.N;
    this.pads = [];
    for (const b of this.course.boosts || []) {
      const prog = mod(b.at * N, N), d = (b.d || 0) * tr.HW[Math.floor(prog)];
      const look = PADS.buildBoostPad(tr, prog, d, this.course);
      this.group.add(look.object);
      this.pads.push({ kind: 'boost', prog, d, look });
    }
    for (const j of this.course.jumps || []) {
      const prog = mod(j.at * N, N);
      const look = PADS.buildJumpRamp(tr, prog, this.course);
      this.group.add(look.object);
      this.pads.push({ kind: 'jump', prog, d: 0, look });
    }
    this.ramps = this.pads.filter((p) => p.kind === 'jump');
  }

  // the jump ramp under or just ahead of kart k (its physics follows the slope): metres past the foot, height, slope
  rampUnder(k) {
    const N = this.track.N;
    k.rampM = -99; k.rampLift = 0; k.rampSlope = 0; k.ramp = null;
    for (const p of this.ramps) {
      let ds = k.loc.prog - p.prog; if (ds < -N / 2) ds += N; else if (ds > N / 2) ds -= N;
      const m = ds * this.track.step - RAMP_FOOT;
      if (m < -40 || m > PADS.RAMP_L + 3) continue;
      k.rampM = m; k.ramp = p;
      if (Math.abs(k.loc.d) < k.loc.hw + 0.4) { k.rampLift = PADS.rampLift(m); k.rampSlope = rampSlope(m); }
    }
  }

  standings() { return this.order; }
  updateStandings() {
    const o = this.order; if (o.length !== this.karts.length) { o.length = 0; o.push(...this.karts); }
    o.sort(byPlace); for (let i = 0; i < o.length; i++) o[i].place = i + 1;
  }

  get started() { return this.phase === 'race' || this.phase === 'finish' || this.phase === 'done'; }

  startCountdown() { this.phase = 'countdown'; this.phaseT = 0; this.lights = 1; this.emit('count', { n: 3 }); }
  skipIntro() { if (this.phase === 'intro') this.startCountdown(); }

  // fixed physics step. humanCtl: Map kart → controls
  step(dt, humanCtl) {
    this.t += dt; this.phaseT += dt;
    const tr = this.track, N = tr.N;
    for (const h of this.hazards) h.step(dt, this);
    if (this.phase === 'intro') {
      for (const k of this.karts) { k.step(0, IDLE, this); this.idleRev(k, dt, 0); }
      if (this.phaseT >= INTRO_TIME) this.startCountdown();
      return;
    }
    if (this.phase === 'countdown') {
      const before = Math.floor(this.phaseT - dt), now = Math.floor(this.phaseT);
      if (now > before && now < 3 && now >= 1) { this.lights = now + 1; this.emit('count', { n: 3 - now }); }
      for (const k of this.karts) {
        const c = humanCtl.get(k);
        if (k.isHuman && c && !this.ais.has(k)) {
          const thr = c.throttle > 0.5, btn = !!c.drift;
          if (thr && !k.thrPrev) k.thrStart = this.phaseT;
          if (btn && !k.btnPrev) k.thrStart = this.phaseT; // (on a phone the accelerator is always down: the drift button times the start)
          if (!thr) k.thrStart = -1;
          k.thrPrev = thr; k.btnPrev = btn;
          this.idleRev(k, dt, thr ? 1 : 0);
        } else {
          // CPUs blip the throttle, then hold it as the last light comes on
          if (k.holdFrom === undefined) k.holdFrom = 1.6 + this.rng.next() * 1.1;
          this.idleRev(k, dt, this.phaseT > k.holdFrom ? 1 : Math.max(0, Math.sin(this.t * 5 + k.index * 2.1)) ** 3);
        }
        k.step(dt, IDLE, this);
      }
      if (this.phaseT >= COUNT_TIME) {
        this.phase = 'race'; this.phaseT = 0; this.raceTime = 0; this.lights = 4;
        for (const k of this.karts) {
          const ai = this.ais.get(k), at = ai ? 0 : k.thrStart;
          const rocket = ai ? this.rng.next() < 0.18 + ai.wit * 0.4 : k.thrPrev && at >= ROCKET.from && at <= ROCKET.to;
          const best = ai ? this.rng.next() < 0.5 : at >= ROCKET.best[0] && at <= ROCKET.best[1];
          if (rocket) { k.speed = Math.max(k.speed, 4); k.giveBoost(best ? 1.25 : 0.75, 'start'); k.rocket = true; k.rocketBest = best; if (ai) ai.goT = 0; }
        }
        this.emit('go');
      }
      return;
    }

    this.raceTime += dt;
    this.rubberBand(dt);

    for (const k of this.karts) {
      let c;
      if (k.isHuman && !this.autoplay && !k.finished) c = humanCtl.get(k) || IDLE;
      else c = (this.ais.get(k) || this.finishAI(k)).update(dt, this);
      k.lookBack = !!c.lookBack; // the camera looks behind while this is held
      k.step(dt, c, this);
      this.items.control(k, !!c.item, c.back ?? (c.brake || 0) > 0.5);
      this.checkPads(k);
      this.checkLap(k);
      for (const h of this.hazards) h.collide?.(k, this);
      // stuck → respawn (not while waiting at a closed level crossing, or queued behind karts that are)
      k.waiting = this.hazards.length > 0 && Math.abs(k.speed) < 5 && !!this.crossingAhead(k, 45);
      if (k.waiting) { k.stuckRef = k.raceDist; k.stuckT = 0; k.stuckCount = 0; }
      else if (!k.finished || this.attract) {
        k.stuckT += dt;
        if (k.stuckT > 1) {
          const moved = k.raceDist - k.stuckRef;
          k.stuckRef = k.raceDist; k.stuckT = 0;
          const driver = !k.isHuman || this.ais.has(k);
          // CPUs: back on the road after 3 s without progress. You: only when the kart has really stopped for 4 s
          const stuck = driver ? moved < 1.2 : moved < 0.6 && Math.abs(k.speed) < 3 && k.throttle > 0.5;
          k.stuckCount = stuck && k.spin <= 0 ? (k.stuckCount || 0) + 1 : 0;
          if (k.stuckCount >= (driver ? 3 : 4)) { k.stuckCount = 0; k.respawn(tr); }
        }
      }
    }
    this.slipstreams(dt);
    this.collide(dt);
    this.items.step(dt);
    this.updateStandings();

    if (this.phase === 'finish') {
      this.doneT += dt;
      const allDone = this.karts.every((k) => k.finished);
      if (allDone || this.doneT > 14) this.finishRace();
    }
  }

  idleRev(k, dt, on) { k.rev += ((on ? 0.45 + 0.55 * on : 0.12) - k.rev) * (1 - Math.exp(-(on ? 9 : 4) * dt)); k.throttle = on; }

  // keep the field together, fairly. Every CPU has a place in the pack it would like to hold — some a little ahead of
  // you, some behind; it eases off when it is further ahead than that and tries harder when it is further back.
  // It never gets more than a few percent, and the better ones want to be further up
  rubberBand(dt) {
    const step = this.track.step, attract = this.attract;
    let lead = this.humans.length ? this.humans.reduce((a, b) => (a.raceDist > b.raceDist ? a : b)) : null;
    let ref;
    if (lead && !lead.finished && !attract) ref = lead.raceDist;
    else { let s = 0, n = 0; for (const k of this.karts) if (!k.finished || attract) { s += k.raceDist; n++; } ref = n ? s / n : 0; lead = null; }
    if (!this.seats) { // who would like to run where: by skill, with some luck of the day
      const cpu = this.karts.filter((k) => this.ais.has(k) && !k.isHuman);
      cpu.sort((a, b) => this.ais.get(b).skill - this.ais.get(a).skill + (this.rng.next() - 0.5) * 0.03);
      this.seats = new Map(cpu.map((k, i) => [k, cpu.length > 1 ? 1 - (2 * i) / (cpu.length - 1) : 0])); // 1 … −1
    }
    const easy = this.cls.id === 'easy', hard = this.cls.id === 'hard';
    const spread = Math.min(1, 0.35 + this.raceTime / 60);
    const left = this.laps > 90 ? 1 : clamp((this.laps * this.track.N - ref) / (this.track.N * 0.5), 0.35, 1); // the last half lap is raced out
    for (const k of this.karts) {
      const ai = this.ais.get(k);
      if (!ai || (k.isHuman && !k.finished)) { k.rubber = 1; continue; }
      const seat = this.seats.get(k) ?? 0, want = seat * (lead ? 34 : 45) * spread + (lead ? (hard ? 10 : easy ? -9 : 0) : 0);
      const off = want - (k.raceDist - ref) * step; // metres short of where it would like to be
      const rb = off > 0 ? 1 + (clamp(off / 110, 0, 1) * (hard ? 0.07 : easy ? 0.09 : 0.065) + clamp((off - 90) / 120, 0, 1) * 0.07) * left : 1 - clamp(-off / 130, 0, 1) * (easy ? 0.14 : hard ? 0.07 : 0.125) * left;
      const target = ai.skill * rb * (k.finished ? 0.8 : 1) * (1 - 0.09 * ai.hold);
      k.rubber += (target - k.rubber) * Math.min(1, dt * 2);
    }
  }

  // slipstream: a while close behind another kart fills k.slip, and a full one gives a boost
  slipstreams(dt) {
    const N = this.track.N, step = this.track.step;
    for (const k of this.karts) {
      let tow = null;
      if (k.speed > k.maxSpeed * 0.62 && !k.air && k.boost <= 0 && k.spin <= 0 && k.flat <= 0 && !k.untouchable && !k.offroad) {
        const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
        for (const o of this.karts) {
          if (o === k || o.speed < k.maxSpeed * 0.55 || o.ghost > 0) continue;
          let ds = o.prog - k.prog; if (ds < -N / 2) ds += N; else if (ds > N / 2) ds -= N;
          if (ds < 0 || ds * step > SLIP.far + 2) continue;
          const dx = o.pos.x - k.pos.x, dz = o.pos.z - k.pos.z, ahead = dx * fx + dz * fz, side = dx * -fz + dz * fx;
          if (ahead > SLIP.near && ahead < SLIP.far && Math.abs(side) < SLIP.side && Math.abs(o.pos.y - k.pos.y) < 2.5) { tow = o; break; }
        }
      }
      k.tow = tow;
      if (tow) {
        k.slip += dt / SLIP.time;
        if (k.slip >= 1) { k.slip = 0; k.giveBoost(SLIP.boost, 'slip'); k.events.push('slipboost'); }
      } else if (k.slip > 0) k.slip = Math.max(0, k.slip - dt * 1.6);
    }
  }

  // the nearest closed level crossing ahead of kart k within maxM metres: { dist (m to the crossing's centre) }
  crossingAhead(k, maxM = 70) {
    const N = this.track.N, step = this.track.step;
    let best = null;
    for (const h of this.hazards) {
      for (const c of h.crossings || []) {
        if (!c.closed) continue;
        let ds = c.prog - k.prog; if (ds < -N / 2) ds += N; else if (ds > N / 2) ds -= N;
        const m = ds * step;
        if (m > -2 && m < maxM && (!best || m < best.dist)) best = { dist: m, c };
      }
    }
    return best;
  }

  finishAI(k) {
    if (!this.ais.has(k)) this.ais.set(k, new AIDriver(k, { skill: 0.9, aggr: 0, seed: 99 }));
    return this.ais.get(k);
  }

  checkPads(k) {
    const N = this.track.N, again = (p) => k.lastPad !== p || this.t - k.lastPadT > 1;
    if (!k.air) for (const p of this.pads) {
      if (p.kind !== 'boost') continue;
      let ds = Math.abs(k.prog - p.prog); if (ds > N / 2) ds = N - ds;
      if (ds * this.track.step < PADS.PAD_L / 2 + 0.4 && Math.abs(k.loc.d - p.d) < PADS.PAD_W / 2 + 0.4 && again(p)) {
        k.giveBoost(1.25, 'pad'); k.lastPad = p; k.lastPadT = this.t; this.emit('pad', { kart: k });
      }
    }
    // over the lip of a ramp: off it goes. (Also in the middle of a little hop over the ramp.)
    const p = k.ramp, m = k.rampM, past = p && m >= PADS.RAMP_L - 0.15 && m < PADS.RAMP_L + 3;
    if (past && (!k.air || k.airKind === 'hop') && k.speed > 8 && k.express <= 0 && Math.abs(k.loc.d) < k.loc.hw + 0.4 && again(p)) {
      k.lastPad = p; k.lastPadT = this.t;
      if (!k.air) k.pos.y = Math.max(k.pos.y, k.loc.y + PADS.RAMP_H * 0.96);
      k.leap('ramp', Math.max(7.6 + k.speed * 0.12, k.speed * rampSlope(PADS.RAMP_L - 0.1) * 0.9));
      this.emit('jump', { kart: k });
    }
  }

  checkLap(k) {
    const N = this.track.N;
    const lap = Math.max(1, Math.floor(k.raceDist / N) + 1);
    if (lap > k.lapMax) {
      k.lapMax = lap;
      k.lapTimes.push(this.raceTime - k.lapStart);
      k.lapStart = this.raceTime;
      if (lap > this.laps && !k.finished && !this.attract) {
        k.finished = true;
        k.finishTime = this.raceTime;
        this.finishCount++;
        k.finishPlace = this.finishCount;
        this.emit('kartfinish', { kart: k, place: this.finishCount });
        if (k.isHuman) {
          this.emit('finish', { kart: k, place: this.finishCount });
          if (this.humans.every((h) => h.finished) && this.phase === 'race') { this.phase = 'finish'; this.doneT = 0; }
        }
      } else if (k.isHuman && !k.finished) {
        this.emit('lap', { kart: k, lap, final: lap === this.laps });
      }
    }
    k.lap = Math.min(this.laps, lap);
  }

  // kart-to-kart contact: the karts bounce apart (always at least a firm shove), slide for a moment instead of
  // snapping straight back onto their line, and running into someone's back costs speed (they get a little)
  collide() {
    const ks = this.karts;
    for (let i = 0; i < ks.length; i++) {
      const a = ks[i];
      for (let j = i + 1; j < ks.length; j++) {
        const b = ks[j];
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dz * dz, R = 0.95 * (a.size + b.size);
        if (d2 > R * R || Math.abs(a.pos.y - b.pos.y) > 1.6 * Math.max(1, a.size, b.size)) continue;
        if (a.ghost > 0 || b.ghost > 0) continue; // straight through
        if (this.ride(a, b) || this.ride(b, a)) continue;
        const d = Math.sqrt(d2) || 0.001, nx = dx / d, nz = dz / d, over = R - d;
        const wa = heft(a), wb = heft(b), ws = wa + wb;
        a.pos.x -= nx * over * (wb / ws); a.pos.z -= nz * over * (wb / ws);
        b.pos.x += nx * over * (wa / ws); b.pos.z += nz * over * (wa / ws);
        const vrel = (b.vel.x - a.vel.x) * nx + (b.vel.z - a.vel.z) * nz;
        if (vrel < 0) {
          const m = 1 / (1 / wa + 1 / wb);
          const jimp = Math.max(-2.3 * vrel, 5) * m; // bouncier than a real collision: both karts spring apart
          a.vel.x -= (nx * jimp) / wa; a.vel.z -= (nz * jimp) / wa;
          b.vel.x += (nx * jimp) / wb; b.vel.z += (nz * jimp) / wb;
          // the part of the shove along each kart's nose changes its speed (a rear-end slows the one behind)
          a.speed -= (nx * Math.sin(a.heading) + nz * Math.cos(a.heading)) * (jimp / wa) * 0.3;
          b.speed += (nx * Math.sin(b.heading) + nz * Math.cos(b.heading)) * (jimp / wb) * 0.3;
          const power = -vrel;
          if (power > 1.5) {
            a.bumped(power, -nx, -nz, b);
            b.bumped(power, nx, nz, a);
          }
          if ((a.isHuman || b.isHuman) && power > 2) this.emit('bump', { a, b, power });
        }
      }
    }
  }

  // contact with a kart that is stronger just now: a comet or the express sends the other one tumbling, a giant flattens
  // tiny ones, and anybody at speed can drive over a tiny one. true = dealt with, no ordinary bump
  ride(a, b) {
    if (b.untouchable) return false;
    let kind = '', by = '';
    if (a.comet > 0 || a.express > 0) { kind = 'tumble'; by = a.express > 0 ? 'express' : 'comet'; }
    else if (b.tiny > 0 && a.tiny <= 0 && (a.giant > 0 || a.speed - b.speed > 3)) { kind = 'squash'; by = a.giant > 0 ? 'giant' : 'squash'; }
    else if (a.giant > 0 && b.giant <= 0 && a.speed > 8 && b.invuln <= 0 && b.shield <= 0) { // shouldered aside
      kind = a.speed - b.speed > 6 ? 'spin' : ''; by = 'giant';
    }
    if (!kind) return false;
    if (b.hit(kind)) { this.emit('shothit', { kart: b, hurt: true, by: a, kind: by }); a.events.push('smash'); return true; }
    return kind === 'squash' || a.express > 0;
  }

  finishRace() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    // karts still racing are ranked by how far they got
    const rest = this.karts.filter((k) => !k.finished).sort((a, b) => b.raceDist - a.raceDist);
    for (const k of rest) {
      k.finished = true;
      const remaining = Math.max(0, this.laps * this.track.N - k.raceDist) * this.track.step;
      k.finishTime = this.raceTime + remaining / Math.max(10, k.maxSpeed * 0.85);
      k.estimated = true;
    }
    this.updateStandings();
    this.emit('done', { order: this.order });
  }

  // a one-shot effect (kept short here: items and tests call it)
  burst(pos, kind, opts) { this.fx.burst(kind, pos, opts); }
  setQuality(q) { this.quality = q; this.fx.setQuality(q); }

  // after the camera has moved: a kart the camera is passing through is hidden for that moment instead of
  // filling the screen with its insides (hysteresis so it can't blink at the threshold)
  cameraCull(cam) {
    for (const k of this.karts) {
      if (k.isHuman) { k.camHide = false; continue; }
      const dx = k.pos.x - cam.x, dz = k.pos.z - cam.z, d = Math.hypot(dx, k.pos.y + 0.9 - cam.y, dz);
      const at = Math.hypot(dx, Math.max(0, cam.y - k.pos.y - 2.4), dz); // (up to the hat: the chase camera flies at that height)
      k.camHide = at < (k.camHide ? 1.9 : 1.5);
      k.rig.visual.visible = (k.blinkOn ?? true) && !k.camHide;
      const L = { mid: 13, low: 10, vr: 10 }[this.quality] || 18, far = d > (k.lodFar ? L - 2 : L + 1); // the simpler model from there on (not switching to and fro at the edge; a quarter of the triangles, and no difference to be seen)
      if (far !== k.lodFar) { k.lodFar = far; k.rig.setLod?.(far ? 1 : 0); }
    }
  }

  // per render frame
  frame(dt) {
    for (const k of this.karts) {
      k.syncVisual(dt, this.track);
      this.fx.kart(k, dt);
      // kart events → sound / HUD
      if (k.events.length) {
        for (const e of k.events) this.emit('kart:' + e, { kart: k });
        k.events.length = 0;
      }
    }
    this.items.frame(dt, this.fx);
    for (const p of this.pads) p.look.update?.(dt);
    this.fx.update(dt);
  }

  dispose() { this.scene.remove(this.group); disposeTree(this.group); }
}

// how hard a kart is to push: a giant is a wall, a tiny one a feather
const byPlace = (a, b) => (a.finished && b.finished ? a.finishTime - b.finishTime : a.finished ? -1 : b.finished ? 1 : b.raceDist - a.raceDist);
const heft = (k) => k.weight * (k.express > 0 ? 8 : k.giant > 0 ? 5 : k.tiny > 0 ? 0.35 : 1);
