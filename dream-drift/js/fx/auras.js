// fx/auras.js — effects that last and sit on something: fx.attach(kind, kart | object3D) → { stop() }.
//   on a kart: shield comet ghost tiny giant express (also drawn by themselves while the kart's state of that name runs)
//   on anything: glow (a held item, a pick-up) bubble firework (light, sparks and a trail) homing meteor (light and sparks;
//   their ribbon comes from fx.trail('homing' | 'meteor'))
import * as THREE from 'three';
import { FACE, FLAT, FOOT, REFX, REFZ, GY } from '../engine/particles.js';
import { S, T, PAL, hueAt } from './palette.js';

const R = Math.random, TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();
const WHITE = [0.95, 0.95, 1.0];

// each kind: start(fx, a) once, run(fx, a, dt, on) every frame. on: 0…1, how far it is faded in; a.t seconds alive; a.left
// seconds the kart's state still has (99 when nobody counts)
const KIND = {
  shield: {
    shell: 'shield', fade: 9, height: 0.95,
    start(fx, a) { a.shell.u.cA.value.setRGB(0.05, 0.75, 1.5); a.shell.u.cB.value.setRGB(0.6, 0.3, 1.6); a.shell.u.add.value = 0.72; a.shell.u.open.value = 0; fx.burst('shield', _p.copy(a.pos), { kart: a.kart }); },
    run(fx, a, dt, on) {
      const u = a.shell.u, m = a.shell.mesh, wob = Math.sin(a.t * 3.1) * 0.02, low = a.left < 1.6 ? 0.72 + 0.28 * Math.cos(a.t * 9) : 1; // about to go: it breathes
      u.open.value = Math.min(1, a.t * 2.6); m.scale.set(1.72 * (1 + wob), 1.45 * (1 - wob), 1.95 * (1 + wob)).multiplyScalar(0.9 + 0.1 * on); m.rotation.y = a.t * 0.35; u.alpha.value = on * low * a.dim;
      const n = a.normal; fx.parts.add.quad(fx.F.glow, a.pos.x, a.gy + 0.06, a.pos.z, 5.2, 5.2, PAL.cyan.glow, PAL.cyan.glow, 0.3 * on, 1, 0, FLAT, n.x, n.y, n.z, 0.2);
      for (let m2 = a.due(0, 5, dt); m2 > 0; m2--) { const g = R() * TAU, y = R() * 1.6; a.off(S.twinkle, Math.cos(g) * 1.6, y, Math.sin(g) * 1.75, 0, 0.6, 0, 1, 0.8, PAL.cyan); }
    },
  },
  comet: { // star power: a drop of running colour, stars, a band of rainbow behind, light on the road
    shell: 'comet', fade: 7, height: 0.85,
    start(fx, a) { a.shell.u.cA.value.setRGB(1.3, 1.2, 1.0); a.shell.u.add.value = 0.62; fx.burst('comet', _p.copy(a.pos), { kart: a.kart }); a.r1 = fx.ribbons.open(T.comet); },
    run(fx, a, dt, on) {
      const u = a.shell.u, m = a.shell.mesh, F = fx.F, A = fx.parts.add, low = a.left < 1.2 ? 0.7 + 0.3 * Math.cos(a.t * 11) : 1;
      m.scale.set(1.62, 1.35, 1.7).multiplyScalar(0.85 + 0.15 * on); u.alpha.value = on * low * a.dim; u.t.value += dt * 0.6;
      const q = hueAt(a.t * 0.9), q2 = hueAt(a.t * 0.9 + 0.35), n = a.normal, bx = -a.fwd.x, bz = -a.fwd.z;
      A.quad(F.glow, a.pos.x, a.gy + 0.06, a.pos.z, 6.5, 6.5, q.edge, q2.edge, 0.4 * on * low, 0.55, 0, FLAT, n.x, n.y, n.z, 0.25);
      // slow shafts of light behind the driver
      if (a.dim === 1) for (let i = 0; i < 5; i++) { const an = a.t * 0.7 + (i / 5) * TAU, c = hueAt(a.t * 0.35 + i / 5); A.quad(F.beam, a.pos.x + bx * 0.5, a.pos.y + 0.9, a.pos.z + bz * 0.5, 0.75, 2.5 + 0.4 * Math.sin(a.t * 3 + i * 2), c.edge, c.edge, 0.34 * on * low, 0.9, 0, FOOT, a.left3.x * Math.cos(an), Math.sin(an), a.left3.z * Math.cos(an)); }
      a.r1.add(a.pos.x + bx * 1.2, a.pos.y + 0.55, a.pos.z + bz * 1.2); a.r1.alpha = 0.8 * on * a.dim;
      for (let k = a.due(0, 30, dt); k > 0; k--) { const c = hueAt(R()), g = R() * TAU; a.off(R() < 0.55 ? S.starFloat : S.twinkle, Math.cos(g) * 1.1, 0.3 + 1.5 * R(), Math.sin(g) * 1.3, bx * (1 + 4 * R()), 0.8 * R(), bz * (1 + 4 * R()), 0.9, 1.15, c); }
      for (let k = a.due(1, 16, dt); k > 0; k--) { const c = hueAt(R()), g = R() * TAU; a.off(S.sparkBig, Math.cos(g) * 1.2, 0.3 + 1.3 * R(), Math.sin(g) * 1.2, bx * (5 + 6 * R()) + Math.cos(g) * 2, 1.4 * R(), bz * (5 + 6 * R()) + Math.sin(g) * 2, 0.95, 1.1, c); }
    },
    end(fx, a) { a.r1.end(); },
  },
  ghost: {
    shell: 'ghost', fade: 6, height: 1.0,
    start(fx, a) { a.shell.u.cA.value.setRGB(0.75, 0.85, 1.7); a.shell.u.cB.value.setRGB(0.35, 0.25, 1.1); a.shell.u.add.value = 0.6; fx.burst('ghost', _p.copy(a.pos), { kart: a.kart }); a.r1 = fx.ribbons.open(T.ghost); a.r2 = fx.ribbons.open(T.ghost); },
    run(fx, a, dt, on) {
      const u = a.shell.u, low = a.left < 1 ? 0.7 + 0.3 * Math.cos(a.t * 10) : 1; a.shell.mesh.scale.set(1.35, 1.6 + 0.05 * Math.sin(a.t * 6), 1.7).multiplyScalar(0.8 + 0.2 * on); u.alpha.value = on * low * a.dim;
      const bx = -a.fwd.x, bz = -a.fwd.z; for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, r = i ? a.r2 : a.r1, w = Math.sin(a.t * 5 + i * 3) * 0.3; r.add(a.pos.x + bx * 1.3 + a.left3.x * (0.6 * s + w), a.pos.y + 0.8 + 0.25 * Math.cos(a.t * 4 + i), a.pos.z + bz * 1.3 + a.left3.z * (0.6 * s + w)); }
      for (let k = a.due(0, 9, dt); k > 0; k--) { const g = R() * TAU; a.off(R() < 0.3 ? S.moon : S.twinkle, Math.cos(g) * 1.2, 0.2 + 1.6 * R(), Math.sin(g) * 1.3, 0, 1.0, 0, 0.8, 0.85, R() < 0.5 ? PAL.violet : PAL.sky); }
    },
    end(fx, a) { a.r1.end(); a.r2.end(); },
  },
  tiny: {
    fade: 8, height: 0.4,
    start(fx, a) { fx.burst('tiny', _p.copy(a.pos), { kart: a.kart }); },
    run(fx, a, dt, on) { // a few small stars hurry round the small kart
      for (let i = 0; i < 3; i++) { const g = a.t * 6 + (i / 3) * TAU, q = i === 1 ? PAL.gold : PAL.violet; fx.parts.add.quad(fx.F.twinkle, a.pos.x + Math.cos(g) * 0.95, a.pos.y + 0.7 + 0.3 * Math.sin(g * 0.7 + i), a.pos.z + Math.sin(g) * 0.95, 0.3, 0.3, q.edge, q.core, 0.8 * on, 0.8, 0, FACE); }
      for (let k = a.due(0, 5, dt); k > 0; k--) a.off(S.starFloat, (R() - 0.5) * 1.2, 0.5 + R(), (R() - 0.5) * 1.2, 0, 1, 0, 0.8, 0.7, PAL.violet);
    },
    end(fx, a) { if (a.kart && !a.gone) fx.burst('puff', _p.copy(a.pos), { kart: a.kart, scale: 1.2 }); },
  },
  giant: {
    // no bubble: a bubble means a shield. Gold light at its feet, dust at every step
    fade: 5,
    start(fx, a) { a.step = 0; fx.burst('grow', _p.copy(a.pos), { kart: a.kart }); },
    run(fx, a, dt, on) {
      const low = a.left < 1.4 ? 0.65 + 0.35 * Math.cos(a.t * 10) : 1;
      const n = a.normal;
      fx.parts.add.quad(fx.F.glow, a.pos.x, a.gy + 0.06, a.pos.z, 8, 8, PAL.gold.glow, PAL.gold.glow, 0.3 * on * low, 1, 0, FLAT, n.x, n.y, n.z, 0.25);
      const k = a.kart; if (k && !k.air && Math.abs(k.speed) > 4 && (a.step -= dt) <= 0) { a.step = 0.4; fx.burst('step', _p.copy(a.pos), { kart: k }); } // every "step" shakes dust loose
      for (let i = a.due(0, 8, dt); i > 0; i--) { const g = R() * TAU; a.off(S.twinkle, Math.cos(g) * 2, 0.5 + 2.4 * R(), Math.sin(g) * 2, 0, 1.2, 0, 0.85, 1.2, PAL.gold); }
    },
    end(fx, a) { if (a.kart && !a.gone) fx.burst('puff', _p.copy(a.pos).setY(a.pos.y + 0.8), { kart: a.kart, scale: 1.6 }); },
  },
  express: { // rails of light behind, steam from the stack, stars streaming past
    fade: 6,
    start(fx, a) { fx.burst('express', _p.copy(a.pos), { kart: a.kart }); a.r1 = fx.ribbons.open(T.express); a.r2 = fx.ribbons.open(T.express); a.r3 = fx.ribbons.open(T.comet); },
    run(fx, a, dt, on) {
      const bx = -a.fwd.x, bz = -a.fwd.z, l = a.left3, n = a.normal;
      a.r1.add(a.pos.x + bx * 1.2 + l.x * 0.85, a.gy + 0.12, a.pos.z + bz * 1.2 + l.z * 0.85); a.r2.add(a.pos.x + bx * 1.2 - l.x * 0.85, a.gy + 0.12, a.pos.z + bz * 1.2 - l.z * 0.85); a.r3.add(a.pos.x + bx * 1.5, a.pos.y + 0.9, a.pos.z + bz * 1.5); a.r3.alpha = 0.55 * on;
      fx.parts.add.quad(fx.F.glow, a.pos.x, a.gy + 0.06, a.pos.z, 8, 8, PAL.gold.glow, PAL.gold.glow, 0.4 * on, 1, 0, FLAT, n.x, n.y, n.z, 0.25);
      for (let k = a.due(0, 9, dt); k > 0; k--) { const L = fx.smokeTint(WHITE, PAL.gold.glow, 0.15), M = fx.parts.soft, v = a.kart ? a.kart.vel : _s.set(0, 0, 0), o = M.spawn(S.puff, a.pos.x - bx * 0.9, a.pos.y + 2.3, a.pos.z - bz * 0.9, v.x * 0.45, 2.4, v.z * 0.45, 0.85, L.shade, L.lit); if (o < 0) break; }
      for (let k = a.due(1, 26, dt); k > 0; k--) { const c = R() < 0.5 ? PAL.gold : hueAt(R()), g = R() * TAU; a.off(R() < 0.5 ? S.starFloat : S.sparkBig, Math.cos(g) * 1.6, 0.2 + 2 * R(), Math.sin(g) * 1.6, bx * (4 + 6 * R()), 0.6 * R(), bz * (4 + 6 * R()), 0.95, 1.2, c); }
    },
    end(fx, a) { a.r1.end(); a.r2.end(); a.r3.end(); if (a.kart && !a.gone) fx.burst('puff', _p.copy(a.pos).setY(a.pos.y + 0.8), { kart: a.kart, scale: 1.7 }); },
  },
  invuln: { // back on the road after a hit: the kart pulses softly (race/kartvisual.js), a few cool sparkles round it
    fade: 7, start() {},
    run(fx, a, dt) { for (let k = a.due(0, 7, dt); k > 0; k--) { const g = R() * TAU; a.off(S.twinkle, Math.cos(g) * 1.2, 0.3 + 1.4 * R(), Math.sin(g) * 1.4, 0, 0.8, 0, 0.9, 0.7, PAL.sky); } },
  },
  // ---- on things
  spirit: { // the little ghost on its way: a cold light, a veil waving behind it, moons; with its loot it glows gold
    fade: 9, start(fx, a) { a.r1 = fx.ribbons.open(T.ghost); a.r2 = fx.ribbons.open(T.ghost); a.loot = 0; },
    run(fx, a, dt, on) {
      a.loot += ((a.obj.userData.loot ? 1 : 0) - a.loot) * (1 - Math.exp(-7 * dt)); const A = fx.parts.add, C = PAL.violet, G = PAL.gold, p = a.pos, w = Math.sin(a.t * 9) * 0.22;
      a.r1.add(p.x + w, p.y - 0.25, p.z + w); a.r2.add(p.x - w, p.y + 0.15 + w * 0.6, p.z - w);
      A.quad(fx.F.glow, p.x, p.y, p.z, 4.4, 4.4, C.glow, C.edge, 0.75 * on, 0.85, 0, FACE, 0, 1, 0, -0.6);
      if (a.loot > 0.02) { A.quad(fx.F.fur + ((a.t * 12) & 3), p.x, p.y - 0.5, p.z, 2.6, 2.6, G.edge, G.core, 0.75 * a.loot * on, 0.7, a.t * 1.5, FACE, 0, 1, 0, -0.2); for (let k = a.due(1, 16, dt); k > 0; k--) a.free(S.starFloat, 0.8, 1.2, G, 1.3); }
      for (let k = a.due(0, 22, dt); k > 0; k--) a.free(R() < 0.35 ? S.moon : S.twinkle, 0.9, 1.0, R() < 0.5 ? C : PAL.sky, 1.3);
    },
    end(fx, a) { a.r1.end(); a.r2.end(); },
  },
  glow: { fade: 8, start() {}, run(fx, a, dt, on) { const g = 0.9 + 0.1 * Math.sin(a.t * 4); fx.parts.add.quad(fx.F.glow, a.pos.x, a.pos.y, a.pos.z, 1.7 * a.size * g, 1.7 * a.size * g, a.pal.glow, a.pal.edge, 0.55 * on, 0.95, 0, FACE, 0, 1, 0, -0.2); for (let k = a.due(0, 4, dt); k > 0; k--) a.free(S.twinkle, 0.5, 0.5, a.pal, 0.6); } },
  bubble: {
    fade: 14, start(fx, a) { a.r1 = fx.ribbons.open(T.bubble); },
    run(fx, a, dt, on) { const C = PAL.cyan; a.r1.add(a.pos.x, a.pos.y - 0.1, a.pos.z); fx.parts.add.quad(fx.F.glow, a.pos.x, a.pos.y, a.pos.z, 2.6, 2.6, C.glow, C.edge, 0.45 * on, 0.9, 0, FACE, 0, 1, 0, -0.4); fx.parts.add.quad(fx.F.glow, a.pos.x, a.pos.y - 0.68, a.pos.z, 3, 3, C.glow, C.edge, 0.4 * on, 1, 0, FLAT, 0, 1, 0, 0.2); for (let k = a.due(0, 22, dt); k > 0; k--) a.free(R() < 0.6 ? S.bubble : S.twinkle, 0.7, 1.2, C, 0.85); for (let k = a.due(1, 14, dt); k > 0; k--) { const L = fx.smokeTint(WHITE, C.glow, 0.2); fx.parts.soft.spawn(S.drop, a.pos.x, a.pos.y - 0.5, a.pos.z, (R() - 0.5) * 5, 2.5 * R() + 1, (R() - 0.5) * 5, 0.9, L.shade, L.lit); } },
    end(fx, a) { a.r1.end(); },
  },
  homing: { // a firefly: a pulsing lamp, a ribbon of light, sparks of pollen
    fade: 14, start() {},
    run(fx, a, dt, on) { const C = PAL.lime, g = 0.85 + 0.15 * Math.sin(a.t * 7); fx.parts.add.quad(fx.F.glow, a.pos.x, a.pos.y, a.pos.z, 3.2 * g, 3.2 * g, C.glow, C.edge, 0.7 * on, 0.9, 0, FACE, 0, 1, 0, -0.3); fx.parts.add.quad(fx.F.twinkle, a.pos.x, a.pos.y, a.pos.z, 1.7 * g, 1.7 * g, C.edge, C.core, 0.8 * on, 0.9, a.t * 1.2, FACE, 0, 1, 0, 0.1); fx.parts.add.quad(fx.F.glow, a.pos.x, a.pos.y - 0.95, a.pos.z, 3.4, 3.4, C.glow, C.edge, 0.35 * on, 1, 0, FLAT, 0, 1, 0, 0.2); for (let k = a.due(0, 26, dt); k > 0; k--) a.free(R() < 0.5 ? S.ember : S.twinkle, 0.3, 1.3, C, 0.9); },
  },
  firework: { // the bomb in the air: a spitting fuse
    fade: 20, start(fx, a) { a.r1 = fx.ribbons.open(T.firework); },
    run(fx, a, dt, on) { const C = PAL.gold, s = 1.1 + 0.25 * Math.sin(a.t * 31); a.r1.add(a.pos.x, a.pos.y + 0.35, a.pos.z); fx.parts.add.quad(fx.F.fur + ((a.t * 18) & 3), a.pos.x, a.pos.y + 0.5, a.pos.z, s, s, C.edge, C.core, 0.95 * on, 0.6, a.t * 5, FACE, 0, 1, 0, 0.3); fx.parts.add.quad(fx.F.glow, a.pos.x, a.pos.y + 0.4, a.pos.z, 2.6, 2.6, C.glow, C.edge, 0.55 * on, 0.9, 0, FACE); for (let k = a.due(0, 42, dt); k > 0; k--) a.free(S.spark, 0.1, 4.5, C, 1, 0.5); },
    end(fx, a) { a.r1.end(); },
  },
  bell: { // its sound on the road: notes dance in the wake of the wave
    fade: 20, start() {},
    run(fx, a, dt, on) { for (let k = a.due(0, 60, dt); k > 0; k--) a.free(R() < 0.4 ? S.note : R() < 0.6 ? S.notes : S.twinkle, 7, 1.5, hueAt(0.08 + 0.85 * R()), 1.5, 2.2); },
  },
  meteor: {
    fade: 8, start() {},
    run(fx, a, dt, on) { const C = PAL.coral, G = PAL.gold; fx.parts.add.quad(fx.F.glow, a.pos.x, a.pos.y, a.pos.z, 9, 9, C.glow, G.edge, 0.7 * on, 0.9, 0, FACE, 0, 1, 0, -0.5); fx.parts.add.quad(fx.F.fur + ((a.t * 14) & 3), a.pos.x, a.pos.y, a.pos.z, 4.8, 4.8, G.edge, G.core, 0.8 * on, 0.7, a.t * 2, FACE, 0, 1, 0, -0.3); for (let k = a.due(0, 30, dt); k > 0; k--) a.free(S.fire, 0.8, 2, C, 2.4); for (let k = a.due(1, 24, dt); k > 0; k--) a.free(R() < 0.5 ? S.starFloat : S.twinkle, 1.2, 3, G, 2); },
  },
};

export const AURA_KINDS = Object.keys(KIND);

export class Aura {
  constructor(fx, kind, target, auto) {
    this.fx = fx; this.kind = kind; this.K = KIND[kind]; this.auto = auto; this.kart = target.rig ? target : null; this.obj = this.kart ? target.rig.root : target;
    this.t = 0; this.on = 0; this.ending = false; this.gone = false; this.done = false; this.acc = [0, 0, 0, 0]; this.left = 99; this.size = 1; this.gy = 0;
    this.pos = new THREE.Vector3(); this.prev = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.normal = new THREE.Vector3(0, 1, 0); this.fwd = new THREE.Vector3(0, 0, 1); this.left3 = new THREE.Vector3(1, 0, 0);
    this.pal = PAL.gold; this.dim = this.kart?.vrSeat ? 0.3 : 1; // the player sits inside it in VR: only a hint of it
    this.place(0); this.prev.copy(this.pos);
    this.shell = this.K.shell ? fx.shells.open(this.K.shell, this.obj) : null;
    if (this.shell) { this.shell.mesh.position.set(0, this.K.height, 0); this.shell.u.alpha.value = 0; }
    this.K.start(fx, this);
  }
  place(dt) {
    const k = this.kart;
    if (k) { this.pos.copy(k.pos); this.normal.copy(k.normal); this.fwd.set(Math.sin(k.heading), 0, Math.cos(k.heading)); this.left3.set(this.fwd.z, 0, -this.fwd.x); this.gy = k.loc?.y ?? k.pos.y; this.vel.copy(k.vel); this.size = this.fx.of(k).size || 1; }
    else {
      this.obj.updateWorldMatrix(true, false); this.obj.matrixWorld.decompose(this.pos, _q, _s); this.size = Math.max(0.3, Math.min(3, _s.x));
      if (dt > 0) { this.vel.copy(this.pos).sub(this.prev).divideScalar(dt); if (this.vel.lengthSq() > 1e4) this.vel.set(0, 0, 0); } this.prev.copy(this.pos); this.gy = this.pos.y - 0.7;
    }
  }
  due(slot, perSec, dt) { this.acc[slot] += perSec * dt * this.fx.density * this.lod; const n = this.acc[slot] | 0; this.acc[slot] -= n; return Math.min(n, 8); }
  // particles: placed relative to the kart (x, y, z are metres in the world's directions) / shed by a flying thing
  off(s, x, y, z, vx, vy, vz, keep, scale, C) { const A = this.fx.parts.add, o = A.spawn(s, this.pos.x + x, this.pos.y + y, this.pos.z + z, this.vel.x * keep + vx, vy, this.vel.z * keep + vz, scale, C.edge, C.core); if (o >= 0) { A.D[o + REFX] = this.vel.x; A.D[o + REFZ] = this.vel.z; A.D[o + GY] = this.gy; } }
  free(s, spread, v, C, scale, up = 0) { const A = this.fx.parts.add, o = A.spawn(s, this.pos.x + (R() - 0.5) * spread, this.pos.y + up + (R() - 0.5) * spread, this.pos.z + (R() - 0.5) * spread, this.vel.x * 0.35 + (R() - 0.5) * v * 2, (R() - 0.3) * v, this.vel.z * 0.35 + (R() - 0.5) * v * 2, scale, C.edge, C.core); if (o >= 0) { A.D[o + REFX] = this.vel.x * 0.35; A.D[o + REFZ] = this.vel.z * 0.35; A.D[o + GY] = this.gy; } }
  stop() { this.ending = true; }
  update(dt) {
    const k = this.kart, c = this.fx.cam; this.t += dt;
    if (k) { this.left = this.auto || k[this.kind] > 0 ? k[this.kind] : 99; if (this.auto && (!(k[this.kind] > 0) || (this.kind === 'invuln' && (k.shield > 0 || k.comet > 0 || k.spin > 0)))) this.ending = true; }
    else if (!this.obj.parent) this.ending = true; // the thing was taken out of the scene
    this.place(dt);
    const d = Math.hypot(this.pos.x - c.x, this.pos.y - c.y, this.pos.z - c.z); this.lod = !this.fx.camKnown || d < 22 ? 1 : clamp(1.3 - d / 70, 0, 1);
    this.on += ((this.ending ? 0 : 1) - this.on) * (1 - Math.exp(-(this.ending ? 14 : this.K.fade) * dt));
    if (this.ending && (this.on < 0.03 || !this.obj.parent)) { this.close(); return false; }
    this.K.run(this.fx, this, dt, this.on);
    return true;
  }
  close() { if (this.done) return; this.done = true; this.K.end?.(this.fx, this); if (this.shell) { this.fx.shells.close(this.shell); this.shell = null; } }
}
