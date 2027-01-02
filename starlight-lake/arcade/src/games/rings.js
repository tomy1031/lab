import * as THREE from 'three';
import { ArcadeGame } from './base.js';
import { rgb } from '../cheer.js';
import { TargetDisc, laneMaterial } from '../visuals.js';
import { levelFrom } from '../progress.js';
import { rand, clamp, easeOutCubic } from '../../../src/util.js';

// Ring Rush (near <-> far focus): target boards fly in from 30 m along three lanes. Flick
// (pinch or trigger, then swipe) toward the gap of the Landolt C, or push the thumbstick, or
// press an arrow key. The earlier (farther) you read it, the more it is worth. Board size
// adapts so most reads happen in the middle distance, keeping the eyes moving near <-> far.
// No aiming needed: an answer goes to the board nearest the pointer within a wide cone, or else
// to the one closest to the player; that board glows so it is clear which one it is.
// Modelled on the Kwansei Gakuin VR game (Kawamori & Imura, Interaction 2025).

const LANES = [-12, 0, 12];
const LANE_COLORS = [0xff6fa8, 0x3fb8ff, 0x4fcf6f];
const LANE_RGB = ['#ff6fa8', '#3fb8ff', '#4fcf6f'].map(rgb);
const FAR = 30;

export class RingRush extends ArcadeGame {
  constructor(app) { super(app, 'rings'); }

  start() {
    super.start();
    const app = this.app, s = app.progress.data;
    this.near = app.settings.age >= 40 ? 1.0 : 0.8;
    s.rings = s.rings || { size: 0.6, approach: 9 };
    this.size = s.rings.size; this.baseApproach = s.rings.approach;
    this.items = LANES.map((az, i) => {
      const d = new TargetDisc(LANE_COLORS[i]);
      d.mesh.visible = false;
      this.root.add(d.mesh);
      return { d, az, i, state: 'wait', timer: 0.6 + i * 1.6, dist: FAR, pos: new THREE.Vector3(), gap: 0, lift: 0, flash: 0, golden: false };
    });
    // a runway of light under each lane, narrow and low at your feet, out to where the boards start
    this.uTime = { value: 0 };
    LANES.forEach((az, i) => {
      const g = new THREE.PlaneGeometry(1, 1), pos = g.attributes.position, v = new THREE.Vector3();
      [[-2.6, -4.6, FAR], [2.6, -4.6, FAR], [-5.5, -21, 2.2], [5.5, -21, 2.2]].forEach(([x, el, d], k) => {
        const w = d === FAR ? 0.36 : 1;
        this.at(az + x * w, el, d, v); pos.setXYZ(k, v.x, v.y, v.z);
      });
      const m = new THREE.Mesh(g, laneMaterial(LANE_COLORS[i], this.uTime));
      m.frustumCulled = false; m.renderOrder = 10;
      this.root.add(m);
    });
    this.held = new Map();
    this.hovered = new Set();
    this.streak = 0;
  }

  level() { return levelFrom(this.size, 0.7, 0.06); }
  approach() { return this.baseApproach * (1 - 0.3 * Math.min(1, this.t / 60)); }

  launch(o) {
    o.state = 'come'; o.dist = FAR + rand(-1, 2);
    o.gap = Math.floor(Math.random() * 4); o.d.uniforms.uGap.value = o.gap;
    o.golden = Math.random() < 0.1; o.d.uniforms.uGold.value = o.golden ? 1 : 0;
    o.d.mesh.visible = true; o.d.uniforms.uOpacity.value = 0;
    this.app.sound.cue(this.at(o.az, 0, 12), -5);
  }

  place(o) {
    this.at(o.az, -1.5 - 2.5 * (1 - o.dist / FAR), o.dist, o.pos);
    o.pos.y += o.lift;
    o.d.mesh.position.copy(o.pos);
    o.d.fit(this.size, o.dist);
    this.face(o.d.mesh);
  }

  update(dt) {
    super.update(dt);
    this.uTime.value = this.t;
    this.hovered = new Set();
    for (const p of this.app.input.pointers) {
      if (p.kind === 'xr' && !p.active) continue;
      const o = this.held.get(p) || this.target(p.ray);
      if (o) this.hovered.add(o);
    }
    for (const o of this.items) {
      o.flash = Math.max(0, o.flash - dt * 3);
      o.d.uniforms.uFlash.value = o.flash;
      const hov = this.hovered.has(o) ? 1 : 0;
      o.d.uniforms.uHover.value += (hov - o.d.uniforms.uHover.value) * Math.min(1, dt * 12);
      o.d.uniforms.uTime.value = this.t;
      if (o.state === 'wait') { o.timer -= dt; if (o.timer <= 0) this.launch(o); continue; }
      if (o.state === 'come') {
        o.dist -= (FAR - this.near) / this.approach() * dt;
        o.d.uniforms.uOpacity.value = Math.min(1, o.d.uniforms.uOpacity.value + dt * 2);
        if (o.dist <= this.near) this.missed(o);
      } else if (o.state === 'back') {
        o.rt += dt;
        const k = easeOutCubic(Math.min(1, o.rt / 0.9));
        o.dist = o.from + (FAR - o.from) * k;
        o.lift = Math.sin(Math.PI * k) * (0.8 + o.from * 0.1);
        // a trail of stars all the way back out: the eyes follow it to the far end
        if ((o.trail -= dt) <= 0 && k < 0.9) { o.trail = 0.05; this.app.cheer.spray(1, o.pos, 1, o.golden ? undefined : LANE_RGB[o.i], { speed: 0.12 + o.dist * 0.02, size: 0.05 + o.dist * 0.018, life: 0.5, grav: 0 }); }
        if (k >= 1) { o.state = 'wait'; o.timer = rand(0.2, 0.9); o.lift = 0; o.d.mesh.visible = false; }
      } else if (o.state === 'drop') {
        o.rt += dt;
        o.d.uniforms.uOpacity.value = Math.max(0, 1 - o.rt / 0.5);
        o.pos.y -= dt * 1.5; o.d.mesh.position.copy(o.pos);
        if (o.rt > 0.5) { o.state = 'wait'; o.timer = 0.6; o.d.mesh.visible = false; }
        continue;
      }
      this.place(o);
    }
  }

  /** The board nearest the pointer within 22 degrees, else the one closest to the player. */
  target(ray) {
    let best = null, ba = 22;
    for (const o of this.items) {
      if (o.state !== 'come') continue;
      const a = ArcadeGame.rayAngle(ray, o.pos);
      if (a < ba) { ba = a; best = o; }
    }
    if (best) return best;
    for (const o of this.items) if (o.state === 'come' && (!best || o.dist < best.dist)) best = o;
    return best;
  }
  pointerTarget(p) { const o = this.held.get(p) || this.target(p.ray); return o ? { point: o.pos, distance: o.pos.distanceTo(p.ray.origin) } : null; }
  onSelectStart(p) { const o = this.target(p.ray); if (o) this.held.set(p, o); }
  onSelectEnd(p) {
    const o = this.held.get(p); this.held.delete(p);
    if (!o || o.state !== 'come') return;
    const dir = this.app.input.flickDirection(p);
    if (dir < 0) { if ((this.hint = (this.hint || 0) + 1) % 3 === 1) this.app.say('つまんだまま、切れ目の方向へ「はじく」！'); return; }
    this.answer(o, dir, p);
  }
  onDirection(dir, p) {
    const o = this.target((p || this.app.input.mouse).ray);
    if (o) this.answer(o, dir, p);
  }

  answer(o, dir, p) {
    const app = this.app;
    if (dir === o.gap) {
      const d = o.dist;
      const word = d > 16 ? 'PERFECT!' : d > 8 ? 'GREAT!' : 'GOOD';
      // like a racket: near boards hit harder, gold rings longest
      if (p) app.input.pulse(p, o.golden ? 1 : 0.85 - 0.4 * Math.min(1, d / FAR), o.golden ? 80 : 45);
      this.reward(o.pos, { mult: (1 + d / 15) * (o.golden ? 3 : 1), word: o.golden ? 'GOLD!' : word, color: d > 16 ? '#ff4f9a' : undefined, big: o.golden || d > 16 });
      app.sound.good(o.pos, this.combo);
      o.flash = 1; o.state = 'back'; o.rt = 0; o.from = d; o.trail = 0;
      if (d > 15) this.size *= 0.93; else if (d < 6) this.size *= 1.06;
      if (++this.streak % 5 === 0) this.baseApproach = Math.max(4.5, this.baseApproach * 0.95);
    } else {
      this.streak = 0;
      this.fail(o.pos, { word: 'WRONG' });
      if (p) app.input.pulse(p, 0.25, 70);
      o.flash = 1; o.d.uniforms.uFlashColor.value.setRGB(1, 0.4, 0.4);
      setTimeout(() => o.d.uniforms.uFlashColor.value.setRGB(0.49, 1, 0.69), 350);
    }
    this.size = clamp(this.size, 0.05, 0.9);
  }

  missed(o) {
    this.streak = 0;
    this.fail(o.pos, { word: 'MISS' });
    for (const p of this.app.input.pointers) if (p.kind === 'xr') this.app.input.pulse(p, 0.2, 90);   // it brushes past you
    this.size = clamp(this.size * 1.08, 0.05, 0.9);
    this.baseApproach = Math.min(12, this.baseApproach * 1.03);
    o.state = 'drop'; o.rt = 0;
  }

  stop() {
    this.app.progress.data.rings = { size: +this.size.toFixed(3), approach: +this.baseApproach.toFixed(2) };
    this.app.progress.save();
    return super.stop();
  }
}
