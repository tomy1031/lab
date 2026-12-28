// js/game/session.js — one run of one chart (pure): spawns the entities, moves them, judges every contact between
// the weapons and the notes with sub-frame precision, and keeps score, combo and energy.
//
// A frame covers the song time (prev, now]. Inside it every weapon collider is interpolated between its previous and
// its current pose while the note moves along its path (js/game/collision.js); the first contact counts and its
// interpolated song time is the hit time, so the judgement is not quantised to frames.
//
// Life of an entity: `spawn` → at most one outcome (`hit` | `bad` | `miss` | `collect`) → `despawn` (always last).
// During the `despawn` event `entity.state` still names the outcome ('hit', 'bad', 'missed', 'collected', or 'active'
// for walls and untouched mines); it becomes 'gone' right after.

import * as THREE from 'three';
import { Emitter } from '../core/events.js';
import {
  laneX, laneY, shotX, shotY, HIT_Z, RADIUS, TIMING, energyRule, SLASH, SMASH, PUNCH, GUARD, SHOT, WALLS, DIR_VECTORS,
  DEFAULT_EYE_HEIGHT, CUBE, cubeAngle,
} from '../core/constants.js';
import { WEAPONS, normalizeLoadout, kindForHand } from '../core/weapons.js';
import {
  multiplierForCombo, multiplierProgress, rankForPercent, notePoints, beadPoints, judgementFor, timingQuality,
  idealPoints, sortedByTime,
} from './scoring.js';
import { sweepWeaponSphere, sweepWeaponBox, rayAngle, sphereInBox, makeContactOut } from './collision.js';

/** A melee note that has flown past this z (m) can no longer be reached: it is a miss. */
export const PASS_Z = 0.3;
/** Missed notes keep flying and are removed at this z or after MISS_LINGER seconds. */
const GONE_Z = 2.5;
const MISS_LINGER = 0.5;
const SHOT_LINGER = 0.3;
/** Walls are removed once their back face has passed this z. */
const WALL_GONE_Z = 1.0;
/** The wrong hand's weapon must reach this share of a note's radius (a cube's half edge) before it counts as a touch (`bad: hand`). */
export const WRONG_HAND_CORE = 0.6;
/** Beads are collected a little before the collider really touches them. */
export const BEAD_MAGNET = 0.03;
/** A blaster collects a bead when its beam passes within this angle (rad) of it. */
const BEAD_BEAM = 3 * Math.PI / 180;
/** Shot targets glide in during this share of their lead time, then hover. */
const SHOT_GLIDE = 0.35;
const SHOT_GLIDE_UP = 3.0;
const SHOT_GLIDE_BACK = 16.0;
/** Nominal speed (m/s) reported as HitInfo.velocity for a blaster hit (along the beam). */
const BEAM_SPEED = 30;

const COS_MAX_ANGLE = Math.cos(SLASH.maxAngle);
const AIM_MAX = SHOT.aimDeg * Math.PI / 180;
const AIM_PERFECT = SHOT.perfectAimDeg * Math.PI / 180;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoother = (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };

const _A = makeContactOut();
const _B = makeContactOut();
const _vel = new THREE.Vector3();
const _ax = new THREE.Vector3();
const _rel = new THREE.Vector3();
const _n = new THREE.Vector3();
const _n2 = new THREE.Vector3();
const _d = new THREE.Vector3();
const _o = new THREE.Vector3();

function makeContact() {
  return { e: null, hand: 0, own: true, shot: false, time: 0, s: 0, px: 0, py: 0, pz: 0, cz: 0, h: 0, radial: 0, nz: 0 };
}

/** One run of one chart. Events: see docs/DESIGN.md §5.3. */
/**
 * The punch rule, pure: is a fist moving with velocity (vx, vy, vz) m/s a valid strike on a punch note of `dir`?
 * Straight punch (dir ANY): at least PUNCH.minSpeed forward (−Z). Hook (E / W) and uppercut (N): fast enough overall and
 * going the required way — lenient on the angle, because a hook is an arc that also travels forward.
 * @returns {{reason: null|'speed'|'direction', power: number}} power 0..1 for the quality
 */
export function punchVerdict(vx, vy, vz, dir) {
  const sp = Math.hypot(vx, vy, vz);
  const span = PUNCH.fullSpeed - PUNCH.minSpeed;
  if (dir >= 8) {
    const along = -vz;
    const reason = along >= PUNCH.minSpeed ? null : sp < PUNCH.minSpeed ? 'speed' : 'direction';
    return { reason, power: clamp01((along - PUNCH.minSpeed) / span) };
  }
  const along = vx * DIR_VECTORS[dir][0] + vy * DIR_VECTORS[dir][1];
  let reason = null;
  if (sp < PUNCH.minSpeed) reason = 'speed';
  else if (along < PUNCH.minAlong || along < PUNCH.minRatio * sp) reason = 'direction';
  return { reason, power: clamp01((sp - PUNCH.minSpeed) / span) };
}

export class GameSession extends Emitter {
  /**
   * @param {{chart: object, eyeHeight?: number, speedScale?: number, noFail?: boolean, noteShape?: 'cube'|'flat'}} opts
   */
  constructor(opts) {
    super();
    const chart = opts.chart;
    this.chart = chart;
    this.eyeHeight = opts.eyeHeight > 0 ? opts.eyeHeight : DEFAULT_EYE_HEIGHT;
    this.speedScale = opts.speedScale > 0 ? opts.speedScale : 1;
    /** Energy numbers of this chart's difficulty (constants.js ENERGY_RULES). */
    this.rule = energyRule(chart.difficulty);
    this.noFail = !!opts.noFail;
    /** How often the player went on from a little earlier after a fall (rewind()). */
    this.continues = 0;
    /** settings.noteShape: 'cube' = a slash note's collider is its cube (CUBE), 'flat' = the sphere RADIUS.slash. May change live. */
    this.noteShape = opts.noteShape === 'flat' ? 'flat' : 'cube';
    this.loadout = normalizeLoadout(chart.loadout);
    /** Note kind per hand, from the chart's loadout. */
    this.kinds = [kindForHand(this.loadout, 0), kindForHand(this.loadout, 1)];
    /** Approach speed of melee notes (m/s) and visible lead (s), both with speedScale applied. */
    this.speed = (chart.speed > 0 ? chart.speed : 11) * this.speedScale;
    this.lead = (chart.lead > 0 ? chart.lead : 1.8) / this.speedScale;
    /** @type {object[]} everything alive right now (order not guaranteed) */
    this.entities = [];
    /** @type {'running'|'failed'|'finished'} */
    this.state = 'running';
    /** Song time of the last update (null before the first). */
    this.songTime = null;

    this._notes = sortedByTime(chart.notes);
    this._beads = sortedByTime(chart.beads);
    this._mines = sortedByTime(chart.mines);
    this._walls = sortedByTime(chart.walls);
    this._events = sortedByTime(chart.events);
    this._ni = 0; this._bi = 0; this._mi = 0; this._wi = 0; this._ei = 0;
    const ideal = idealPoints(chart);
    this._idealNotes = ideal.notes;
    this._idealBeads = ideal.beads;
    let last = 0;
    for (const n of this._notes) if (n.t > last) last = n.t;
    for (const n of this._beads) if (n.t > last) last = n.t;
    for (const n of this._mines) if (n.t > last) last = n.t;
    for (const w of this._walls) if (w.t + (w.dur || 0) > last) last = w.t + (w.dur || 0);
    this._finishTime = chart.duration >= 1e6 ? Infinity : Math.min(chart.duration > 0 ? chart.duration : Infinity, last + 2);

    this._nextId = 1;
    this._contacts = [];
    this._nc = 0;
    this._breaks = 0;
    this._mineHits = 0;
    this._wallHits = 0;
    this._beadsMissed = 0;
    /** What became of every note and bead, in order: rewind() counts the score again from it. */
    this._log = [];
    this._tn = 0; this._tsum = 0; this._tsq = 0; this._early = 0; this._late = 0;

    /** ScoreState (js/core/types.js), mutated in place. */
    this.score = {
      score: 0, maxScore: ideal.total, maxSoFar: 0, percent: 1, rank: rankForPercent(1),
      combo: 0, maxCombo: 0, multiplier: 1, multiplierProgress: 0, energy: this.rule.start,
      counts: { perfect: 0, great: 0, good: 0, bad: 0, miss: 0 },
      beads: 0, notesTotal: this._notes.length, notesDone: 0,
    };
  }

  /**
   * Advance to songTime (seconds; negative during the count-in). Does nothing after `fail` or `finish`.
   * @param {number} songTime
   * @param {number} dt frame time (unused: the frame is the song time since the last update)
   * @param {{hands: object[]}|null} kinematics WeaponKinematics, already updated for this frame
   * @param {{position: {x:number, y:number, z:number}}|null} head world space
   */
  update(songTime, dt, kinematics, head) {
    if (this.state !== 'running') return;
    const now = songTime;
    let prev = this.songTime;
    if (prev === null || !(prev <= now)) prev = now; // first frame, or the clock stepped back: nothing is swept
    this.songTime = now;

    this._spawn(now);
    const ev = this._events;
    while (this._ei < ev.length && ev[this._ei].t <= now) this.emit('cue', ev[this._ei++]);
    const ents = this.entities;
    for (let i = 0; i < ents.length; i++) this._place(ents[i], now);
    if (kinematics) this._collide(prev, now, kinematics);
    this._pass(now);
    this._wallsAndHead(now - prev, head);
    this._despawn(now);

    const s = this.score;
    // (a bead taken a moment before a note can lift the score a little above the nominal maximum)
    s.percent = s.maxSoFar > 0 ? Math.min(1, s.score / s.maxSoFar) : 1;
    s.rank = rankForPercent(s.percent);
    s.multiplierProgress = multiplierProgress(s.combo);
    if (s.energy <= 0 && !this.noFail) {
      this.state = 'failed';
      this.emit('fail', {});
    } else if (ents.length === 0 && now >= this._finishTime && this._ni >= this._notes.length &&
      this._bi >= this._beads.length && this._mi >= this._mines.length && this._wi >= this._walls.length) {
      this.state = 'finished';
      this.emit('finish', { results: this.results() });
    }
  }

  /** @returns {object} Results (js/core/types.js) plus mineHits, wallHits, beadsMissed */
  results() {
    const s = this.score;
    const failed = this.state === 'failed';
    const percent = s.maxScore > 0 ? Math.min(1, s.score / s.maxScore) : 0;
    const n = this._tn;
    const mean = n ? this._tsum / n : 0;
    return {
      score: s.score, maxScore: s.maxScore, percent,
      rank: rankForPercent(percent, failed), failed,
      fullCombo: !failed && this.state === 'finished' && !this.continues && this._breaks === 0 && s.counts.bad === 0 && s.counts.miss === 0 &&
        s.notesDone === s.notesTotal && s.notesTotal > 0,
      maxCombo: s.maxCombo,
      counts: { ...s.counts },
      beads: s.beads, beadsTotal: this._beads.length, notesTotal: s.notesTotal,
      timing: {
        mean, std: n ? Math.sqrt(Math.max(0, this._tsq / n - mean * mean)) : 0,
        early: n ? this._early / n : 0, late: n ? this._late / n : 0,
      },
      difficulty: this.chart.difficulty, loadout: { ...this.loadout },
      continues: this.continues,
      mineHits: this._mineHits, wallHits: this._wallHits, beadsMissed: this._beadsMissed,
    };
  }

  /**
   * After a fall: go back to song time `time`. Everything from there on comes again and the score is what it was then
   * (counted again from the log); the energy starts at `energy`. The next update() may be earlier than `time`.
   */
  rewind(time, energy = 0.7) {
    const ents = this.entities, s = this.score;
    while (ents.length) {
      const e = ents.pop();
      if (e.type === 'wall' && e._inside) { e._inside = false; this.emit('wall', { entity: e, inside: false }); }
      this.emit('despawn', e);
      e.state = 'gone';
    }
    const from = (arr) => { let i = 0; while (i < arr.length && arr[i].t < time) i++; return i; };
    this._ni = from(this._notes); this._bi = from(this._beads); this._mi = from(this._mines); this._wi = from(this._walls); this._ei = from(this._events);
    const log = this._log.filter((l) => l.t < time);
    this._log = log;
    this._breaks = this._mineHits = this._wallHits = this._beadsMissed = 0;
    this._tn = this._tsum = this._tsq = this._early = this._late = 0;
    Object.assign(s, { score: 0, maxSoFar: 0, combo: 0, maxCombo: 0, multiplier: 1, beads: 0, notesDone: 0, counts: { perfect: 0, great: 0, good: 0, bad: 0, miss: 0 } });
    for (const l of log) {
      s.maxSoFar += l.ideal;
      if (l.what === 'hit' || l.what === 'bead') {
        this._grow();
        if (l.what === 'bead') { s.beads++; s.score += beadPoints(s.multiplier); continue; }
        s.score += notePoints(l.quality, s.multiplier);
        s.counts[l.judgement]++; s.notesDone++;
        this._tn++; this._tsum += l.err; this._tsq += l.err * l.err;
        if (l.err < -0.005) this._early++; else if (l.err > 0.005) this._late++;
      } else if (l.what === 'lost') this._beadsMissed++;
      else {
        if (l.what === 'mine') this._mineHits++; else if (l.what === 'wall') this._wallHits++; else { s.counts[l.what]++; s.notesDone++; }
        this._breaks++; s.combo = 0; s.multiplier = 1;
      }
    }
    s.percent = s.maxSoFar > 0 ? Math.min(1, s.score / s.maxSoFar) : 1;
    s.rank = rankForPercent(s.percent);
    s.multiplierProgress = multiplierProgress(s.combo);
    s.energy = energy;
    this.continues++;
    this.songTime = null;
    this.state = 'running';
  }

  /** Put one more note into a running session (js/game/lesson.js writes its notes as it goes). Later than all before it. */
  addNote(note) { this._notes.push(note); this._idealNotes.push(100); this.score.notesTotal = this._notes.length; }

  /**
   * A note cleared by something that is not a swept weapon: a click (hammer, fist) or the other half of a double
   * (js/game/pointer.js). Counts like any hit; `quality` 0..1, `vel` for the views.
   */
  clear(e, quality, err, vel, normal = null, power = 0.8) {
    if (e.state !== 'active') return;
    this._hit(e, e.hand, err, quality, e.pos.x, e.pos.y, Math.min(e.pos.z, -0.3), vel, normal, power);
    if (this.state === 'running') this._despawn(this.songTime);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // spawning and moving
  // ---------------------------------------------------------------------------------------------------------------

  _spawn(now) {
    const lead = this.lead;
    const N = this._notes, B = this._beads, M = this._mines, W = this._walls;
    while (this._ni < N.length && N[this._ni].t - lead <= now) { this._spawnTarget('note', N[this._ni], this._idealNotes[this._ni], now); this._ni++; }
    while (this._bi < B.length && B[this._bi].t - lead <= now) { this._spawnTarget('bead', B[this._bi], this._idealBeads[this._bi], now); this._bi++; }
    while (this._mi < M.length && M[this._mi].t - lead <= now) { this._spawnTarget('mine', M[this._mi], 0, now); this._mi++; }
    while (this._wi < W.length && W[this._wi].t - lead <= now) { this._spawnWall(W[this._wi], now); this._wi++; }
  }

  _spawnTarget(type, src, ideal, now) {
    const eye = this.eyeHeight;
    const hand = src.hand === 1 ? 1 : 0;
    const kind = type === 'mine' ? undefined : this.kinds[hand];
    const shot = kind === 'shot';
    const e = {
      id: this._nextId++, type, kind,
      hand: type === 'mine' ? undefined : hand,
      dir: type === 'note' ? (src.dir >= 0 && src.dir < 8 ? src.dir | 0 : 8) : undefined,
      t: src.t,
      strength: src.strength == null ? (type === 'note' ? 0.5 : 0.3) : src.strength,
      src: src.src, chain: src.chain,
      pos: new THREE.Vector3(), timeToHit: 0, life: 0,
      radius: type === 'note' ? RADIUS[kind] : type === 'bead' ? RADIUS.bead : RADIUS.mine,
      state: 'active',
      _ideal: ideal, _shot: shot,
      _hx: shot ? shotX(src.x) : laneX(src.x),
      _hy: shot ? shotY(src.y, eye) : laneY(src.y, eye),
      _hz: type === 'mine' ? HIT_Z.slash : HIT_Z[kind],
      _roll: type === 'note' && kind === 'slash' ? cubeAngle(src.dir >= 0 && src.dir < 8 ? src.dir | 0 : 8) : 0,
      _goneAt: Infinity,
    };
    this._place(e, now);
    this.entities.push(e);
    this.emit('spawn', e);
  }

  _spawnWall(src, now) {
    const type = WALLS[src.type] ? src.type : 'left';
    const W = WALLS[type];
    const y0 = type === 'top' ? this.eyeHeight * W.topFrac : W.y0;
    const e = {
      id: this._nextId++, type: 'wall', t: src.t, dur: src.dur > 0 ? src.dur : 0.5, wallType: type, strength: 0.5,
      pos: new THREE.Vector3((W.x0 + W.x1) / 2, (y0 + W.y1) / 2, 0),
      box: { min: new THREE.Vector3(W.x0, y0, 0), max: new THREE.Vector3(W.x1, W.y1, 0) },
      timeToHit: 0, life: 0, radius: 0, state: 'active', _inside: false,
    };
    this._place(e, now);
    this.entities.push(e);
    this.emit('spawn', e);
  }

  /** Position, timeToHit and life of an entity at song time `now`. */
  _place(e, now) {
    const tth = e.t - now;
    e.timeToHit = tth;
    e.life = 1 - tth / this.lead;
    if (e.type === 'wall') {
      const front = -tth * this.speed;
      e.box.max.z = front;
      e.box.min.z = front - e.dur * this.speed;
      e.pos.z = front;
    } else if (e._shot) {
      const k = e.life < SHOT_GLIDE ? 1 - smoother(e.life / SHOT_GLIDE) : 0;
      e.pos.set(e._hx, e._hy + SHOT_GLIDE_UP * k, e._hz - SHOT_GLIDE_BACK * k);
    } else {
      e.pos.set(e._hx, e._hy, e._hz - tth * this.speed);
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // contacts
  // ---------------------------------------------------------------------------------------------------------------

  _collide(prev, now, kin) {
    const span = now - prev, W = TIMING.window, speed = this.speed;
    const ents = this.entities;
    const h0 = kin.hands[0], h1 = kin.hands[1];
    this._nc = 0;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.state !== 'active' || e.type === 'wall' || e._passed) continue;
      const t = e.t;
      if (now < t - W || prev > t + W) continue;
      if (e._shot) {
        if (e.type === 'bead') this._beamBead(e, e.hand ? h1 : h0, prev, span);
        continue; // targets are only hit by a trigger pull
      }
      // the part of this frame in which a contact counts: inside the timing window and before the note has passed
      let tEnd = t + W;
      const tPass = t + (PASS_Z - e._hz) / speed;
      if (tPass < tEnd) tEnd = tPass;
      let f0 = 1, f1 = 1;
      if (span > 0) {
        f0 = (t - W - prev) / span; if (f0 < 0) f0 = 0;
        f1 = (tEnd - prev) / span; if (f1 > 1) f1 = 1;
        if (f1 < f0) continue;
      } else if (now > tEnd) continue;
      const z0 = e._hz - (t - (prev + f0 * span)) * speed;
      const z1 = e._hz - (t - (prev + f1 * span)) * speed;
      const x = e._hx, y = e._hy;
      if (e.type === 'note') {
        const own = e.hand ? h1 : h0, other = e.hand ? h0 : h1;
        const cube = e.kind === 'slash' && this.noteShape === 'cube';  // the box the player sees; else the sphere
        const a = own.active && own.kind !== 'shot' && (cube
          ? sweepWeaponBox(own, x, y, z0, z1, CUBE.half, e._roll, f0, f1, _A)
          : sweepWeaponSphere(own, x, y, z0, z1, e.radius, f0, f1, _A));
        const b = other.active && !other.soft && other.kind !== 'shot' && (cube
          ? sweepWeaponBox(other, x, y, z0, z1, CUBE.half * WRONG_HAND_CORE, e._roll, f0, f1, _B)
          : sweepWeaponSphere(other, x, y, z0, z1, e.radius * WRONG_HAND_CORE, f0, f1, _B));
        // the correct hand wins when both touch within the same sub-step
        if (a && (!b || _A.f <= _B.f + (_A.df > _B.df ? _A.df : _B.df))) this._push(e, e.hand, true, _A, prev, span);
        else if (b) this._push(e, 1 - e.hand, false, _B, prev, span);
      } else if (e.type === 'bead') {
        const own = e.hand ? h1 : h0;
        if (own.active && own.kind !== 'shot' && sweepWeaponSphere(own, x, y, z0, z1, e.radius + BEAD_MAGNET, f0, f1, _A)) {
          this._push(e, e.hand, true, _A, prev, span);
        }
      } else { // mine: any melee weapon
        const a = h0.active && h0.kind !== 'shot' && sweepWeaponSphere(h0, x, y, z0, z1, e.radius, f0, f1, _A);
        const b = h1.active && h1.kind !== 'shot' && sweepWeaponSphere(h1, x, y, z0, z1, e.radius, f0, f1, _B);
        if (a && (!b || _A.f <= _B.f)) this._push(e, 0, true, _A, prev, span);
        else if (b) this._push(e, 1, true, _B, prev, span);
      }
    }
    // trigger pulls: the button went down somewhere inside the frame — its middle is the unbiased guess
    for (let h = 0; h < 2; h++) {
      const w = kin.hands[h];
      if (w.active && w.kind === 'shot' && w.trigger) {
        const c = this._contact();
        c.e = null; c.hand = h; c.shot = true; c.own = true; c.time = prev + span * 0.5;
      }
    }
    // resolve in the order the contacts happened
    const C = this._contacts, n = this._nc;
    for (let i = 1; i < n; i++) {
      const c = C[i];
      let j = i - 1;
      while (j >= 0 && C[j].time > c.time) { C[j + 1] = C[j]; j--; }
      C[j + 1] = c;
    }
    for (let i = 0; i < n; i++) {
      const c = C[i];
      if (c.shot) this._resolveShot(c, kin.hands[c.hand]);
      else if (c.e.state !== 'active') continue;
      else if (c.e.type === 'note') this._resolveNote(c, kin.hands[c.hand]);
      else if (c.e.type === 'bead') this._collect(c.e, c.hand, c.px, c.py, c.pz);
      else this._resolveMine(c, kin.hands[c.hand]);
      c.e = null;
    }
  }

  _contact() {
    if (this._nc === this._contacts.length) this._contacts.push(makeContact());
    return this._contacts[this._nc++];
  }

  _push(e, hand, own, o, prev, span) {
    const c = this._contact();
    c.e = e; c.hand = hand; c.own = own; c.shot = false;
    c.time = prev + o.f * span;
    c.s = o.s; c.px = o.x; c.py = o.y; c.pz = o.z; c.cz = o.cz; c.h = o.h; c.radial = o.radial; c.nz = o.nz;
  }

  /** A bead of a blaster hand: the beam (swept over the frame) within BEAD_BEAM of it — no trigger needed. */
  _beamBead(e, w, prev, span) {
    if (!w.active || w.kind !== 'shot') return;
    const a = w.prevRayDir, b = w.rayDir, oa = w.prevRayOrigin, ob = w.rayOrigin;
    const turn = Math.acos(Math.max(-1, Math.min(1, a.dot(b))));
    let n = Math.ceil(turn / (BEAD_BEAM * 0.5));
    n = n < 1 ? 1 : n > 16 ? 16 : n;
    for (let k = 1; k <= n; k++) {
      const f = k / n, g = 1 - f;
      _d.set(a.x * g + b.x * f, a.y * g + b.y * f, a.z * g + b.z * f).normalize();
      const time = prev + span * f;
      if (Math.abs(time - e.t) > TIMING.window) continue;
      const ox = oa.x * g + ob.x * f, oy = oa.y * g + ob.y * f, oz = oa.z * g + ob.z * f;
      if (rayAngle(ox, oy, oz, _d.x, _d.y, _d.z, e.pos.x, e.pos.y, e.pos.z) <= BEAD_BEAM) {
        const c = this._contact();
        c.e = e; c.hand = e.hand; c.own = true; c.shot = false; c.time = time;
        c.px = e.pos.x; c.py = e.pos.y; c.pz = e.pos.z;
        return;
      }
    }
  }

  _resolveNote(c, w) {
    const e = c.e;
    const err = c.time - e.t;
    const vel = _vel;
    if (w.kind === 'slash') vel.copy(w.baseVelocity).lerp(w.velocity, c.s); // the contact point along the blade
    else vel.copy(w.velocity);
    if (!c.own) { this._bad(e, c.hand, 'hand', c.px, c.py, c.pz, vel); return; }
    const tq = timingQuality(Math.abs(err));
    let reason = null, q = 0, normal = null, power = -1;   // power: 0..1 how hard the swing was (HitInfo.power; feel only)
    switch (w.kind) {
      case 'slash': {
        const planar = Math.sqrt(vel.x * vel.x + vel.y * vel.y);
        const used = e.dir >= 8 ? vel.length() : planar;
        if (used < SLASH.minSpeed) reason = 'speed';
        else if (e.dir < 8) {
          const d = DIR_VECTORS[e.dir];
          if ((vel.x * d[0] + vel.y * d[1]) / planar < COS_MAX_ANGLE) reason = 'direction';
        }
        // How close does the cut pass to the centre (of the sphere or cube)? Two planes through the blade at the contact: the one it sweeps
        // in the world (blade × its motion) and the one it sweeps through the flying note (blade × relative motion).
        // The better one counts, and it is the cut plane handed to the view.
        _ax.subVectors(w.tip, w.base).normalize();
        _o.set(e._hx - c.px, e._hy - c.py, c.cz - c.pz);
        _n.crossVectors(_ax, vel);
        _rel.set(vel.x, vel.y, vel.z - this.speed);
        _n2.crossVectors(_ax, _rel);
        const l1 = _n.length(), l2 = _n2.length();
        const off1 = l1 > 1e-4 ? Math.abs(_n.dot(_o)) / l1 : Infinity;
        const off2 = l2 > 1e-4 ? Math.abs(_n2.dot(_o)) / l2 : Infinity;
        let off = off1;
        if (off2 < off1 - 0.02) { off = off2; _n.copy(_n2).multiplyScalar(1 / l2); }
        else if (l1 > 1e-4) _n.multiplyScalar(1 / l1);
        else { // no usable motion: cut across the note's own direction
          const d = DIR_VECTORS[e.dir] || DIR_VECTORS[8];
          _n.set(-d[1], d[0], 0); if (_n.lengthSq() < 0.5) _n.set(1, 0, 0);
          off = e.radius;
        }
        if (c.s <= 0.001 || c.s >= 0.999) { const al = _ax.dot(_o); off = Math.sqrt(off * off + al * al); } // only the end of the blade reached it
        const centring = 1 - clamp01(off / (this.noteShape === 'cube' ? CUBE.half : e.radius));
        power = clamp01((used - SLASH.minSpeed) / (SLASH.fullSpeed - SLASH.minSpeed));
        q = 0.55 * tq + 0.25 * centring + 0.2 * power;
        normal = _n;
        break;
      }
      case 'smash': {
        const sp = vel.length();
        if (sp < SMASH.minSpeed) reason = 'speed';
        power = clamp01((sp - SMASH.minSpeed) / (SMASH.fullSpeed - SMASH.minSpeed));
        q = 0.55 * tq + 0.45 * power;
        break;
      }
      case 'punch': {
        const v = punchVerdict(vel.x, vel.y, vel.z, e.dir);
        if (v.reason) reason = v.reason;
        power = v.power;
        q = 0.55 * tq + 0.45 * v.power;
        break;
      }
      default: { // guard: the bolt must land on the face of the disc while the face looks at it
        if (-c.nz < GUARD.minFacing || c.h < 0) reason = 'facing';
        const centring = 1 - clamp01(c.radial / w.radius);
        const bash = clamp01(-vel.z / GUARD.bashSpeed);
        power = bash;
        q = 0.6 + 0.25 * centring + 0.15 * bash;
      }
    }
    if (reason && w.soft) return;   // a mouse or a finger only cuts when the stroke is right (js/game/pointer.js)
    if (reason) this._bad(e, c.hand, reason, c.px, c.py, c.pz, vel);
    else this._hit(e, c.hand, err, q, c.px, c.py, c.pz, vel, normal, power);
  }

  _resolveMine(c, w) {
    const e = c.e;
    if (w.kind === 'slash') _vel.copy(w.baseVelocity).lerp(w.velocity, c.s); else _vel.copy(w.velocity);
    e.state = 'bad';
    this._mineHits++; this._breaks++;
    this._log.push({ what: 'mine', t: e.t, ideal: 0 });
    this._energy(this.rule.mine);
    this.emit('bad', { entity: e, hand: c.hand, reason: 'mine', point: new THREE.Vector3(c.px, c.py, c.pz), velocity: _vel.clone() });
    this._break();
  }

  /** A trigger pull: always a `shot` event; a hit when a target of that hand is inside the aim cone and the window. */
  _resolveShot(c, w) {
    const ents = this.entities;
    const o = w.rayOrigin, d = w.rayDir;
    let best = null, bestAngle = AIM_MAX;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.type !== 'note' || !e._shot || e.state !== 'active' || e.hand !== c.hand) continue;
      if (Math.abs(c.time - e.t) > TIMING.window) continue;
      const a = rayAngle(o.x, o.y, o.z, d.x, d.y, d.z, e.pos.x, e.pos.y, e.pos.z);
      if (a <= bestAngle) { bestAngle = a; best = e; }
    }
    const end = new THREE.Vector3();
    if (best) end.copy(o).addScaledVector(d, Math.max(0, _d.subVectors(best.pos, o).dot(d)));
    else end.copy(o).addScaledVector(d, WEAPONS.blaster.geom.range);
    this.emit('shot', { hand: c.hand, origin: o.clone(), dir: d.clone(), end, entity: best });
    if (!best) return;
    const err = c.time - best.t;
    const aim = bestAngle <= AIM_PERFECT ? 1 : clamp01(1 - (bestAngle - AIM_PERFECT) / (AIM_MAX - AIM_PERFECT));
    _vel.copy(d).multiplyScalar(BEAM_SPEED);
    this._hit(best, c.hand, err, 0.65 * timingQuality(Math.abs(err)) + 0.35 * aim, end.x, end.y, end.z, _vel, null);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // outcomes
  // ---------------------------------------------------------------------------------------------------------------

  _hit(e, hand, err, quality, px, py, pz, vel, normal, power = -1) {
    const s = this.score;
    const judgement = judgementFor(Math.abs(err));
    const stepped = this._grow();
    const points = notePoints(quality, s.multiplier);
    s.score += points;
    s.maxSoFar += e._ideal;
    s.counts[judgement]++;
    s.notesDone++;
    this._energy(this.rule[judgement]);
    this._tn++; this._tsum += err; this._tsq += err * err;
    if (err < -0.005) this._early++; else if (err > 0.005) this._late++;
    this._log.push({ what: 'hit', t: e.t, ideal: e._ideal, judgement, quality, err });
    e.state = 'hit';
    this.emit('hit', {
      entity: e, hand, judgement, quality: clamp01(quality), timingError: err, points,
      point: new THREE.Vector3(px, py, pz), velocity: vel.clone(), speed: vel.length(),
      normal: normal ? normal.clone() : undefined,
      combo: s.combo, multiplier: s.multiplier,
      power: power >= 0 ? power : undefined,
    });
    this._grown(stepped);
  }

  _bad(e, hand, reason, px, py, pz, vel) {
    const s = this.score;
    s.maxSoFar += e._ideal;
    s.counts.bad++;
    s.notesDone++;
    this._breaks++;
    this._log.push({ what: 'bad', t: e.t, ideal: e._ideal });
    this._energy(this.rule.bad);
    e.state = 'bad';
    this.emit('bad', { entity: e, hand, reason, point: new THREE.Vector3(px, py, pz), velocity: vel.clone() });
    this._break();
  }

  _miss(e) {
    const s = this.score;
    s.maxSoFar += e._ideal;
    s.counts.miss++;
    s.notesDone++;
    this._breaks++;
    this._log.push({ what: 'miss', t: e.t, ideal: e._ideal });
    this._energy(this.rule.miss);
    e.state = 'missed';
    this.emit('miss', { entity: e });
    this._break();
  }

  _collect(e, hand, px, py, pz) {
    const s = this.score;
    const stepped = this._grow();
    const points = beadPoints(s.multiplier);
    s.score += points;
    s.maxSoFar += e._ideal;
    s.beads++;
    this._log.push({ what: 'bead', t: e.t, ideal: e._ideal });
    this._energy(this.rule.bead);
    e.state = 'collected';
    this.emit('collect', { entity: e, hand, point: new THREE.Vector3(px, py, pz), points });
    this._grown(stepped);
  }

  /** combo += 1; returns true when the multiplier stepped up. */
  _grow() {
    const s = this.score;
    const before = s.multiplier;
    s.combo++;
    if (s.combo > s.maxCombo) s.maxCombo = s.combo;
    s.multiplier = multiplierForCombo(s.combo);
    return s.multiplier !== before;
  }

  _grown(stepped) {
    const s = this.score;
    this.emit('combo', { combo: s.combo, multiplier: s.multiplier, broke: false });
    if (stepped) this.emit('multiplier', { value: s.multiplier, up: true });
  }

  /** combo = 0, multiplier = 1 (events only when there was something to lose). */
  _break() {
    const s = this.score;
    if (s.combo === 0 && s.multiplier === 1) return;
    const before = s.multiplier;
    s.combo = 0;
    s.multiplier = 1;
    this.emit('combo', { combo: 0, multiplier: 1, broke: true });
    if (before !== 1) this.emit('multiplier', { value: 1, up: false });
  }

  _energy(delta) {
    const s = this.score;
    const v = s.energy + delta;
    const lo = this.rule.floor || 1e-9;
    s.energy = v < lo ? this.rule.floor : v > 1 ? 1 : v; // (0.5 − 5 × 0.1 must be exactly empty)
  }

  // ---------------------------------------------------------------------------------------------------------------
  // passing, walls, removal
  // ---------------------------------------------------------------------------------------------------------------

  /** Things that can no longer be reached: notes → `miss`; beads and mines just pass. */
  _pass(now) {
    const ents = this.entities, W = TIMING.window;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.state !== 'active' || e.type === 'wall' || e._passed) continue;
      if (!(e.timeToHit < -W || (!e._shot && e.pos.z > PASS_Z))) continue;
      e._goneAt = now + (e._shot ? SHOT_LINGER : MISS_LINGER);
      if (e.type === 'note') this._miss(e);
      else if (e.type === 'bead') { e.state = 'missed'; this.score.maxSoFar += e._ideal; this._beadsMissed++; this._log.push({ what: 'lost', t: e.t, ideal: e._ideal }); }
      else e._passed = true; // an untouched mine stays 'active' for the views but is no longer tested
    }
  }

  _wallsAndHead(span, head) {
    const ents = this.entities;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.type !== 'wall') continue;
      const inside = !!head && sphereInBox(head.position, RADIUS.head, e.box);
      if (inside !== e._inside) {
        e._inside = inside;
        this.emit('wall', { entity: e, inside });
        if (inside) { this._wallHits++; this._breaks++; this._log.push({ what: 'wall', t: e.t, ideal: 0 }); this._break(); }
      }
      if (inside) this._energy(this.rule.wallPerSec * span);
    }
  }

  _despawn(now) {
    const ents = this.entities;
    for (let i = ents.length - 1; i >= 0; i--) {
      const e = ents[i];
      let gone;
      if (e.type === 'wall') gone = e.box.min.z > WALL_GONE_Z;
      else if (e.state === 'active' && !e._passed) gone = false;
      else if (e.state === 'missed' || e.state === 'active') gone = now >= e._goneAt || e.pos.z > GONE_Z;
      else gone = true; // hit, bad, collected: removed in the same update
      if (!gone) continue;
      if (e.type === 'wall' && e._inside) { e._inside = false; this.emit('wall', { entity: e, inside: false }); }
      ents[i] = ents[ents.length - 1];
      ents.pop();
      this.emit('despawn', e);
      e.state = 'gone';
    }
  }
}
