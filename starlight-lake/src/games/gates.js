import * as THREE from 'three';
import { Module } from './base.js';
import { Triplet, Glow, MoonGate } from '../stimuli.js';
import { CellGrid } from '../staircase.js';
import { pick, clamp, smooth, easeOutCubic } from '../util.js';
import { STIM_DIST, DEG } from '../config.js';
import { noteOf } from '../audio.js';

const _p = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);

// Star Gates — lateral masking with brief presentations, a spatial two-alternative forced choice.
// Two flanker triplets flash on either side of a fixation star; only one has the faint central
// target. Polat et al. trained this collinear configuration in adult amblyopia (PNAS 2004) and,
// with short and shrinking exposure times, in presbyopes aged ~51 (Sci Rep 2012). The target's
// contrast follows a per-cell staircase. Exposure time adapts separately; it is floored higher
// for players over 40, whose processing speed is the thing being trained.
// Answering is loose: point anywhere on the left or right and pinch, or push the stick. Each
// chapter opens with one slow, high-contrast demonstration so the "three versus two" is clear.

export class GatesModule extends Module {
  start() {
    super.start();
    const app = this.app, v = app.view;
    const bands = v.kind === 'screen' ? v.sfBands.filter((sf) => (1 / sf) * 14 < v.field.el * 2) : v.sfBands;
    this.bands = bands.length ? bands : v.sfBands.slice(-1);
    this.grid = new CellGrid(app.store, `${v.kind === 'screen' ? 'scr' : 'vr'}-lm3`, this.bands, { start: 0.5, min: 0.003, max: 1, steps: [0.2, 0.1, 0.05] });
    const s = app.store.data;
    this.minDur = app.settings.age >= 40 ? 0.1 : 0.08;
    this.dur = Math.max(this.minDur, s.gatesDuration ?? (app.settings.age >= 40 ? 0.6 : 0.5));
    if (this.opts.variant === 'brief') this.dur = Math.max(this.minDur, this.dur * 0.8);
    this.recent = [];
    this.fix = new Glow(0xdff2ff, { core: 30, halo: 0.25, star: 0.6 });
    this.fix.mesh.scale.setScalar(STIM_DIST * Math.tan(THREE.MathUtils.degToRad(0.9)));
    this.root.add(this.fix.mesh);
    this.gates = [0, 1].map(() => this.makeGate());
    this.phase = 'ready'; this.pt = 0;
    this.demo = true;
    this.newTrial();
  }

  makeGate() {
    const group = new THREE.Group();
    const tri = new Triplet();
    group.add(tri.mesh);
    this.app.eye(tri.mesh, 'weak');
    const body = new MoonGate();
    group.add(body.mesh);
    this.root.add(group);
    return { group, tri, body, pos: new THREE.Vector3(), flash: 0, az: 0, hover: 0, end: '' };
  }

  newTrial() {
    const cell = this.grid.pick();
    const sf = cell.sf, lambda = 1 / sf;
    const sigma = lambda;                      // Polat's stimuli: sigma = wavelength
    const sepL = pick(sf >= 4 ? [3, 4, 6] : [3, 4]);
    const sep = sepL * lambda;
    const target = Math.random() < 0.5 ? 0 : 1;
    const demo = this.demo; this.demo = false;
    this.trial = { cell, sf, sigma, sep, sepL, target, answered: false, demo };
    const ct = demo ? Math.max(0.6, cell.st.value) : cell.st.value;
    if (demo) this.app.caption(`お手本：${target === 0 ? '左' : '右'}の門が当たり（縞が3つ、真ん中にもある）。左右どちらかを指してえらぶ`, 6);
    const H = 2 * sep + 6 * sigma, W = 6 * sigma;
    // gates sit a few degrees either side of fixation, with open water between their frames even
    // when they lie on their sides; a small screen squeezes them inwards
    const half = W / 2 + (H - W) / 2 * Math.abs(Math.sin(THREE.MathUtils.degToRad(cell.ori))) + MoonGate.frame(W);
    const room = this.app.view.field.az * 1.15 - half - 0.1;
    const gx = Math.max(W / 2 + 0.45, Math.min(Math.max(2.4, W / 2 + 1.6, half + 0.9), room));
    this.gates.forEach((g, i) => {
      g.az = i === 0 ? -gx : gx;
      g.tri.set({ sf, sigma, sep, dist: STIM_DIST, cf: 0.6, ct: i === target ? ct : 0 });
      g.tri.mesh.rotation.z = THREE.MathUtils.degToRad(cell.ori);
      g.tri.uniforms.uShow.value = 0;
      g.body.fit(g.tri, STIM_DIST);
      g.body.mesh.rotation.z = g.tri.mesh.rotation.z;
      g.end = '';
    });
    this.phase = 'ready'; this.pt = 0;
  }

  update(dt) {
    super.update(dt);
    const app = this.app;
    this.at(0, 0, STIM_DIST, this.fix.mesh.position);
    this.face(this.fix.mesh);
    for (const g of this.gates) {
      this.at(g.az, 0, STIM_DIST, g.pos);
      g.group.position.copy(g.pos);
      this.face(g.group);
      g.tri.uniforms.uTime.value = this.t;
      g.flash = Math.max(0, g.flash - dt * 2);
      const hovered = this.phase === 'respond' && app.input.pointers.some((p) => this.pickGate(p.ray) === g);
      g.hover += ((hovered ? 1 : 0) - g.hover) * Math.min(1, dt * 12);
    }
    this.pt += dt;
    for (const g of this.gates) this.dress(g);
    if (this.phase === 'ready') {
      this.fix.opacity = 0.6 + 0.4 * Math.sin(this.pt * 9);
      if (this.pt > 0.75) {
        this.phase = 'show'; this.pt = 0;
        for (const g of this.gates) g.tri.uniforms.uShow.value = 1;
        app.audio.cue(this.at(0, 0, STIM_DIST), 5);
      }
    } else if (this.phase === 'show') {
      this.fix.opacity = 1;
      if (this.pt >= (this.trial.demo ? 2.5 : this.dur)) {
        for (const g of this.gates) g.tri.uniforms.uShow.value = 0;
        this.phase = 'respond'; this.pt = 0;
      }
    } else if (this.phase === 'respond') {
      this.fix.opacity = 0.5;
      if (this.pt > 6) { this.answer(-1); }
    } else if (this.phase === 'feedback') {
      if (this.pt > 0.8) {
        for (const g of this.gates) g.tri.uniforms.uShow.value = 0;
        this.newTrial();
      }
    }
  }

  /**
   * How a gate looks right now. It rises softly and fills with light until the flash, stands still
   * while the stripes show, breathes while it waits for an answer, and the one you got right
   * turns to light. Only the frame does this; the stripes are never dimmed or scaled.
   */
  dress(g) {
    const u = g.body.uniforms, t = this.pt, ph = this.phase;
    u.uTime.value = this.t;
    let a = 1, panel = 1, size = 1, lit = 0.3;
    u.uFill.value = 1.1; u.uWarm.value = 0; u.uBreak.value = 0;
    if (ph === 'ready') {
      a = panel = smooth(Math.min(1, t / 0.4));
      size = 0.9 + 0.1 * a;
      u.uFill.value = -0.1 + 1.2 * Math.min(1, t / 0.7);
    } else if (ph === 'respond') {
      lit = 0.3 + 0.12 * Math.sin(t * 3.2) + 0.7 * g.hover;
    } else if (ph === 'feedback') {
      const out = smooth(clamp((t - 0.55) / 0.25, 0, 1));
      if (g.end === 'won') {
        u.uWarm.value = Math.min(1, t / 0.08);
        u.uBreak.value = clamp((t - 0.12) / 0.6, 0, 1);
        panel = 1 - smooth(clamp((t - 0.06) / 0.3, 0, 1));
        size = 1 + 0.07 * easeOutCubic(Math.min(1, t / 0.5));
        lit = 0.4 + g.flash;
      } else if (g.end === 'shown') { lit = 0.3 + 0.8 * g.flash; u.uWarm.value = 0.75; a = panel = 1 - out; }
      else { lit = 0; a = 1 - smooth(Math.min(1, t / 0.35)) * 0.6 - out * 0.4; panel = a; }
    }
    u.uA.value = a; u.uLit.value = lit;
    g.tri.uniforms.uOpacity.value = panel;
    g.group.scale.setScalar(size);
  }

  /** The gate on the side the pointer is on: anywhere left or right of the star counts. */
  pickGate(ray) {
    const [a0, a1] = this.gates.map((g) => Module.rayAngle(ray, g.pos));
    if (Math.min(a0, a1) > 45 || Math.abs(a0 - a1) < 0.5) return null;   // pointing away, or dead centre
    return a0 < a1 ? this.gates[0] : this.gates[1];
  }

  pointerTarget(p) {
    if (this.phase !== 'respond') return null;
    const g = this.pickGate(p.ray);
    return g ? { point: g.pos, distance: g.pos.distanceTo(p.ray.origin) } : null;
  }

  onSelectStart(p) {
    if (this.phase !== 'respond') return;
    const g = this.pickGate(p.ray);
    if (g) this.answer(this.gates.indexOf(g), p);
  }

  onDirection(dir, p) {
    if (this.phase !== 'respond') return;
    if (dir === 0) this.answer(1, p); else if (dir === 2) this.answer(0, p);
  }

  /** Motes of light all along the frame of a gate that was answered right. */
  shed(g) {
    const u = g.body.uniforms, k = STIM_DIST * DEG, R = (u.uW.value / 2 + u.uFrame.value * 0.4) * k, L = (u.uH.value - u.uW.value) / 2 * k;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      _p.set(Math.cos(a) * R, Math.sin(a) * R + Math.sign(Math.sin(a)) * L, 0).applyAxisAngle(_z, g.tri.mesh.rotation.z).applyQuaternion(g.group.quaternion).add(g.pos);
      this.app.fx.burst(_p, { count: 3, color: i % 3 ? [1.0, 0.86, 0.55] : [0.75, 0.9, 1.0], speed: 0.16, size: 0.014, life: 1.1, rise: 0.3 });
    }
  }

  answer(choice, p) {
    const app = this.app, tr = this.trial;
    const ok = choice === tr.target;
    if (!tr.demo) {
      tr.cell.st.update(ok);
      this.stats.trials++;
      this.recent.push(ok ? 1 : 0);
      if (this.recent.length > 10) this.recent.shift();
    }
    const chosen = this.gates[choice];
    const right = this.gates[tr.target];
    if (ok) {
      if (!tr.demo) this.stats.correct++;
      const pts = app.score.reward(80, chosen.pos);
      this.stats.score += pts;
      chosen.flash = 1; chosen.end = 'won';
      if (p) app.input.pulse(p, 0.5, 30);
      this.shed(chosen);
      const dir = app.env.constellations.nextStarDir();
      const fly = dir || new THREE.Vector3(0, 0.7, -0.7).normalize();
      app.fx.fly(chosen.pos, fly, () => {
        const done = app.env.constellations.addStar();
        app.store.data.totals.stars++;
        if (done !== null) {
          app.store.data.totals.constellations.push({ seed: done });
          app.audio.fanfare(app.head.clone().addScaledVector(fly, 10));
          app.caption('星座がひとつ完成しました ✦', 3.5);
        } else app.audio.bell(app.head.clone().addScaledVector(fly, 10), { midi: noteOf(9), vel: 0.2, dur: 2.4 });
      });
    } else {
      app.score.miss(right.pos, choice >= 0);
      right.flash = 1; right.end = 'shown';
      if (p) app.input.pulse(p, 0.2, 60);
      // show where it was, clearly, for a moment: feedback helps the learning stick
      right.tri.uniforms.uCT.value = Math.max(0.35, tr.cell.st.value);
      right.tri.uniforms.uShow.value = 1;
      if (choice < 0) app.caption('左右どちらかを指してつまむ（スティック・矢印キーでもOK）', 3);
    }
    // exposure time adapts on a slower loop than contrast
    if (this.recent.length >= 10) {
      const acc = this.recent.reduce((a, b) => a + b, 0) / this.recent.length;
      if (acc >= 0.85) { this.dur = Math.max(this.minDur, this.dur * 0.85); this.recent = []; }
      else if (acc <= 0.6) { this.dur = Math.min(0.8, this.dur * 1.15); this.recent = []; }
    }
    this.phase = 'feedback'; this.pt = 0;
  }

  stop() {
    this.grid.save();
    this.app.store.data.gatesDuration = +clamp(this.dur, this.minDur, 0.8).toFixed(3);
    this.stats.metrics = { sensitivity: this.grid.sensitivityByBand(), duration: this.dur };
    return super.stop();
  }
}
