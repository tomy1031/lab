import * as THREE from 'three';
import { Module } from './base.js';
import { GaborPatch, WispHalo } from '../stimuli.js';
import { CellGrid } from '../staircase.js';
import { rand, clamp } from '../util.js';
import { STIM_DIST } from '../config.js';

// Wisps — contrast-detection perceptual learning.
// Gabor "spirits" appear across the visual field, each announced by a sound from its position.
// Touch the ones that carry stripes and let the blank ones go. Every stripe target belongs to a
// (spatial frequency x orientation) cell with its own 3-down-1-up staircase, and weaker cells
// come up more often. Many studies informed this: Polat 2004 (Gabor detection), Deveau 2014
// (ULTIMEyes: many frequencies and orientations, visual field positions, sound cues, game
// rewards), Tan & Fong 2008 and Yan 2015 (contrast training in low myopia), and Sawides 2010
// (orientation-specific blur adaptation), which is why each orientation is trained separately.
// One target in five is shown well above threshold and does not move the staircase: seeing the
// stripes clearly now and then keeps the task meaningful and helps the learning (Ahissar &
// Hochstein 1997, easy trials). Wisps stay within the sharp middle of the headset's lenses.

export class SpiritsModule extends Module {
  start() {
    super.start();
    const app = this.app, v = app.view;
    // '-det3': the finest stripes used to be drawn faded by the anti-aliasing, so their old
    // thresholds measured the display, not the eye; start fresh
    this.grid = new CellGrid(app.store, `${v.kind === 'screen' ? 'scr' : 'vr'}-det3`, v.sfBands, {
      start: 0.5, min: 0.002, max: 1, steps: [0.2, 0.1, 0.05],
    });
    this.spirits = [];
    this.spawnIn = 1.2;
    this.blankRatio = 0.3;
    this.faHistory = [];
    this.hits = 0; this.misses = 0; this.fas = 0;
    this.maxActive = v.kind === 'screen' ? 2 : 3;
    this.life = 3.0;
    this.minSigma = v.kind === 'screen' ? 0.12 : 0.28;
    this.highOnly = this.opts.variant === 'high';
  }

  spawn() {
    const app = this.app, v = app.view;
    const isTarget = Math.random() > this.blankRatio;
    const nb = v.sfBands.length;
    const cell = this.grid.pick(this.highOnly && nb > 2 ? (c) => c.band >= nb - 2 : null);
    const sf = cell.sf;
    const sigma = clamp(1.3 / sf, this.minSigma, 0.95);   // a few more stripes: easier to spot
    const disc = sigma * 7;
    // fine gratings stay nearer the centre of gaze, where acuity is highest; all of them stay in
    // the sharp middle of the lenses (stripes blurred by the optics train nothing)
    const maxEcc = Math.min(sf > 4 ? 12 : 24, v.field.az);
    const maxEl = Math.min(14, v.field.el);
    let az = 0, el = 0, ok = false;
    for (let k = 0; k < 20 && !ok; k++) {
      az = rand(-maxEcc, maxEcc);
      el = rand(-maxEl, maxEl * 0.8);
      ok = this.spirits.every((s) => Math.hypot(s.az - az, s.el - el) > Math.max(s.disc, disc) * 1.2 + 2);
    }
    if (!ok) return;
    const easy = isTarget && Math.random() < 0.2;
    const contrast = !isTarget ? 0 : easy ? Math.min(1, cell.st.value * 3) : cell.st.value;
    const g = new GaborPatch();
    g.set({ sf, contrast, ori: cell.ori, sigmaDeg: sigma, discDeg: disc, dist: STIM_DIST });
    g.opacity = 0;
    // golden wisps are worth x3; blanks turn golden just as often, so gold is no hint
    const golden = Math.random() < 0.08;
    if (golden) g.uniforms.uRimColor.value.set(1.0, 0.82, 0.45);
    const halo = new WispHalo(golden);
    halo.fit(g.radiusM);
    this.root.add(halo.mesh, g.mesh);
    app.eye(g.mesh, 'weak'); app.eye(halo.mesh, 'weak');
    const life = this.life * (app.finale ? 0.85 : 1);
    const s = { g, halo, golden, cell, isTarget, easy, az, el, disc, age: 0, life, pos: new THREE.Vector3(), state: 'live', hover: 0 };
    this.place(s);
    this.spirits.push(s);
    if (golden) {
      s.label = app.fx.text('×3', this.labelPos(s), { color: '#ffe29a', size: v.kind === 'screen' ? 0.025 : 0.075, life, rise: 0, glow: 'rgba(255,200,90,0.9)' });
      if (!app.goldHintShown) {
        app.goldHintShown = true;
        app.caption('金色は得点3倍のチャンス。やることは同じ：縞があれば触れる、無地なら見送る', 4.5);
      }
    }
    app.audio.cue(s.pos, isTarget ? 0 : 0);   // same sound for both: sound says where, not what
  }

  labelPos(s) { return this.at(s.az, s.el + s.age * 0.12 + s.disc * 0.5 + 0.9, STIM_DIST); }

  place(s) {
    this.at(s.az, s.el + s.age * 0.12, STIM_DIST, s.pos);
    s.label?.move(this.labelPos(s));
    s.g.mesh.position.copy(s.pos);
    this.face(s.g.mesh);
    s.halo.mesh.position.copy(s.pos);
    s.halo.mesh.quaternion.copy(s.g.mesh.quaternion);
    s.halo.uniforms.uTime.value = this.t;
    // the halo blooms open as the wisp appears, and once more when it is caught
    const k = s.state === 'live' ? Math.min(1, s.age / 0.35) : 1 + (0.35 - s.fade) * 2;
    if (s.caught) {
      // caught: the disc draws together and the light closes over it
      s.halo.uniforms.uOpen.value = Math.min(1, (k - 1) * 2.4);
      s.g.mesh.scale.setScalar(s.size * (1 - 0.7 * (k - 1)));
    }
    s.halo.fit(s.g.radiusM * (0.6 + 0.4 * Math.min(1, k)) * (s.caught ? k : 1));
    s.halo.uniforms.uA.value = s.g.uniforms.uOpacity.value * (s.golden ? 1.2 : 0.85) * (1 + s.hover * 0.6);
  }

  update(dt) {
    super.update(dt);
    this.spawnIn -= dt;
    const live = this.spirits.filter((s) => s.state === 'live').length;
    const finale = this.app.finale;
    if (this.spawnIn <= 0 && live < this.maxActive + (finale ? 1 : 0)) {
      this.spawn();
      this.spawnIn = rand(0.6, 1.25) * (finale ? 0.65 : 1);
    }
    for (const p of this.app.input.pointers) p._spirit = this.pick(p.ray);
    for (let i = this.spirits.length - 1; i >= 0; i--) {
      const s = this.spirits[i];
      s.age += dt;
      s.g.time = this.t;
      if (s.state === 'live') {
        const fadeIn = Math.min(1, s.age / 0.25);
        const fadeOut = Math.min(1, (s.life - s.age) / 0.4);
        s.g.opacity = Math.max(0, Math.min(fadeIn, fadeOut));
        const hovered = this.app.input.pointers.some((p) => p._spirit === s);
        s.hover += ((hovered ? 1 : 0) - s.hover) * Math.min(1, dt * 12);
        s.g.hover = s.hover;
        if (s.age >= s.life) this.expire(s);
      } else {
        s.fade -= dt;
        s.g.opacity = Math.max(0, s.fade / 0.35);
        if (s.fade <= 0) {
          s.g.mesh.removeFromParent(); s.g.dispose();
          s.halo.mesh.removeFromParent(); s.halo.mesh.geometry.dispose(); s.halo.mesh.material.dispose();
          this.spirits.splice(i, 1); continue;
        }
      }
      this.place(s);
    }
  }

  pick(ray) {
    let best = null, bd = Infinity;
    for (const s of this.spirits) {
      if (s.state !== 'live') continue;
      const d = Module.raySphere(ray, s.pos, this.hitRadius(s.pos, s.g.radiusM, 1.5));
      if (d >= 0 && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  pointerTarget(p) {
    const s = this.pick(p.ray);
    return s ? { point: s.pos, distance: s.pos.distanceTo(p.ray.origin) } : null;
  }

  guessing() {
    const h = this.faHistory.slice(-10);
    return h.length >= 5 && h.reduce((a, b) => a + b, 0) / h.length > 0.34;
  }

  onSelectStart(p) {
    const s = this.pick(p.ray);
    if (!s) return;
    const app = this.app;
    this.stats.trials++;
    if (s.isTarget) {
      // While the player is tapping blanks too, hits don't make the next ones fainter.
      if (!s.easy && !this.guessing()) s.cell.st.update(true);
      this.stats.correct++; this.hits++;
      const pts = app.score.reward(60 + Math.round(40 * (1 - Math.log10(s.cell.st.value * 1000) / 3)), s.pos, { golden: s.golden });
      this.stats.score += pts;
      const col = s.golden ? [1.0, 0.85, 0.45] : [0.7, 0.92, 1.0];
      app.fx.burst(s.pos, { count: s.golden ? 70 : 40, color: col, speed: s.golden ? 0.9 : 0.6, size: 0.022 });
      app.fx.burst(s.pos, { count: 16, color: [0.85, 0.7, 1.0], speed: 0.25, size: 0.04, life: 1.4 });
      if (s.golden) app.fx.text(`GOLD  +${pts}`, s.pos.clone().add(new THREE.Vector3(0, 0.12, 0)), { color: '#ffe29a', size: 0.09 });
      app.input.pulse(p, 0.6, 30);
      app.store.data.totals.spirits++;
      s.caught = true; s.size = s.g.mesh.scale.x;
      this.vanish(s);
    } else {
      this.fas++;
      this.faHistory.push(1);
      app.input.pulse(p, 0.2, 60);
      app.score.miss(s.pos, true);
      app.fx.burst(s.pos, { count: 10, color: [0.6, 0.6, 0.75], speed: 0.2, size: 0.015 });
      if (this.fas % 3 === 1) app.caption('それは無地の精。縞が見えるものだけ触れよう', 3);
      this.vanish(s);
    }
  }

  expire(s) {
    if (s.isTarget) {
      if (!s.easy) s.cell.st.update(false);
      this.misses++;
      this.stats.trials++;
      this.app.score.miss(s.pos, false);
    } else {
      this.faHistory.push(0);
      if (s.golden) {
        // letting a golden blank go is the right answer too, and it pays like one
        const pts = this.app.score.reward(30, s.pos, { golden: true });
        this.stats.score += pts;
        this.app.fx.text(`見送りOK  +${pts}`, s.pos.clone().add(new THREE.Vector3(0, 0.1, 0)), { color: '#ffe29a', size: 0.08 });
      } else this.app.score.add(10);
    }
    this.vanish(s);
  }

  vanish(s) { s.state = 'gone'; s.fade = 0.35; s.label?.remove(); }

  stop() {
    this.grid.save();
    this.stats.metrics = {
      sensitivity: this.grid.sensitivityByBand(),
      orientation: this.grid.orientationProfile(),
      hits: this.hits, misses: this.misses, falseAlarms: this.fas,
    };
    return super.stop();
  }
}
