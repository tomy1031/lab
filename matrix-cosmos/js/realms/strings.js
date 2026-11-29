// js/realms/strings.js — Realm 05: Matter Is Not Solid — It Is Pure Resonance (Superstrings & D-Branes)
// A serene solid alabaster sphere gracefully dissolves to reveal tensioned 1D strings stretched between crystalline D-branes.
import * as THREE from 'three';
import { makeHoloLabel } from '../hud3d.js';

const MODES = [
  { n: 1, name: 'GRAVITON (重力子)', spin: '閉じた弦 (輪)', closed: true, color: '#0284c7', desc: '閉じた輪の弦は私たちの3次元膜を離れて高次元へ浮かぶ＝重力が弱い理由の仮説。' },
  { n: 2, name: 'PHOTON (光子)', spin: '開いた弦', closed: false, color: '#d97706', desc: '両端が私たちの宇宙膜（Dブレーン）に固定された開いた弦。光の振動そのもの。' },
  { n: 3, name: 'ELECTRON (電子)', spin: '3次倍音', closed: false, color: '#0ea5e9', desc: '同じ1本の弦でも「奏でる倍音」が変わるだけで電子という物質の性質が生まれる。' },
  { n: 4, name: 'QUARK (クォーク)', spin: '4次高張力', closed: false, color: '#dc2626', desc: '高エネルギーの振動パターン。固体に見える世界の正体は、実は止まない音楽。' },
  { n: 5, name: 'SUPER HARMONIC', spin: '5次多重共鳴', closed: true, color: '#7c3aed', desc: 'すべての素粒子は、1種類の極小の弦が奏でる異なる和音にすぎない。' },
];

export class StringsRealm {
  constructor(app) {
    this.app = app;
    this.id = 'strings';
    this.shortLabel = '05 物質は響きである';
    this.title = 'STRINGS // 硬い物質は、響き合う弦に溶ける';
    this.group = new THREE.Group();

    this.modeIdx = 1;
    this.dissolve = 0.72; // 0 = solid everyday alabaster sphere, 1 = pure vibrating strings!
    this.worldsheetTimer = 0;

    this._buildSolidIllusion();
    this._buildBranes();
    this._buildHarp();
    this._buildClosedLoop();
    this._buildWorldsheet();
  }

  // Everyday illusion of "solid matter" that transparently dissolves as you look deeper!
  _buildSolidIllusion() {
    this.illusionSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 36, 28),
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.16,
        metalness: 0.1,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      })
    );
    this.illusionSphere.position.set(0, 1.56, -1.45);
    this.group.add(this.illusionSphere);
  }

  _buildBranes() {
    const geo = new THREE.PlaneGeometry(5.0, 3.0, 22, 14).rotateX(-Math.PI / 2);
    const makeB = (y, col) => {
      const g = new THREE.Group();
      g.position.set(0, y, -2.05);
      const wire = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.22 }));
      const skin = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
      g.add(wire, skin);
      return g;
    };
    this.lowerBrane = makeB(0.68, '#0284c7');
    this.upperBrane = makeB(2.44, '#d97706');
    this.group.add(this.lowerBrane, this.upperBrane);
  }

  _buildHarp() {
    this.strings = [];
    const SEGS = 64;
    const xs = [-1.2, -0.6, 0.0, 0.6, 1.2];
    xs.forEach((x, idx) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGS + 1) * 3), 3));
      const col = new THREE.Color(MODES[idx].color);
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col }));
      const halo = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.45 }));
      halo.position.x = 0.01;
      const beadGeo = new THREE.SphereGeometry(0.042, 14, 12);
      const beadMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.25, metalness: 0.35 });
      const topB = new THREE.Mesh(beadGeo, beadMat); topB.position.set(x, 2.44, -1.95);
      const botB = new THREE.Mesh(beadGeo, beadMat); botB.position.set(x, 0.68, -1.95);
      const tag = makeHoloLabel(`n=${idx + 1}\n${MODES[idx].name.split(' ')[0]}`, { w: 0.46, h: 0.15, color: MODES[idx].color, fontSize: 22 });
      tag.position.set(x, 2.66, -1.95);
      this.group.add(line, halo, topB, botB, tag);
      this.strings.push({ idx, modeNum: idx + 1, x, z: -1.95, yBot: 0.68, yTop: 2.44, SEGS, geom: g, topB, botB, energy: 0.3, phase: idx * 1.1, cooldown: 0 });
    });
  }

  _buildClosedLoop() {
    this.loopGroup = new THREE.Group();
    this.loopGroup.position.set(0, 1.56, -1.45);
    this.group.add(this.loopGroup);
    const N = 96;
    this.loopGeom = new THREE.BufferGeometry();
    this.loopGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 3), 3));
    this.loopLine = new THREE.Line(this.loopGeom, new THREE.LineBasicMaterial({ color: '#0284c7' }));
    this.loopGroup.add(this.loopLine);
    this.loopN = N;
    this.loopEnergy = 0.4;

    this.heroLabel = makeHoloLabel('PHOTON (光子)\n手で弦を弾いて響きを確かめよう', { w: 1.05, h: 0.2, color: '#0f172a', fontSize: 24 });
    this.heroLabel.position.set(0, 0.64, 0);
    this.loopGroup.add(this.heroLabel);
  }

  _buildWorldsheet() {
    this.wsGroup = new THREE.Group();
    this.wsGroup.position.set(0, 1.56, -2.75);
    this.wsGroup.visible = false;
    this.group.add(this.wsGroup);
    const rg = new THREE.TorusGeometry(0.28, 0.015, 10, 48);
    this.wsA = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.2 }));
    this.wsB = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.2 }));
    this.wsM = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.02, 12, 64), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2 }));
    this.wsGroup.add(this.wsA, this.wsB, this.wsM);
  }

  pluck(idx, strength = 1.0) {
    const s = this.strings[idx];
    if (!s) return;
    s.energy = Math.min(1.6, s.energy + 0.9 * strength);
    this.modeIdx = idx;
    this.loopEnergy = Math.min(1.5, this.loopEnergy + 0.85 * strength);
    const m = MODES[idx];
    this.loopLine.material.color.set(m.color);
    this.heroLabel.userData.updateText(`${m.name}\n${m.spin}`, m.color);
    this.app.audio.pluckString(s.modeNum, strength);
  }

  triggerWorldsheet() {
    this.worldsheetTimer = 5.0;
    this.wsGroup.visible = true;
    this.app.audio.pluckString(1, 0.9);
    setTimeout(() => this.app.audio.pluckString(3, 0.8), 150);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.darkTarget = 0.0;
    this.app.audio.setAtmosphere({ baseFreq: 110, cutoff: 260, shimmer: 0.22, shimmerFreq: 587 });
    this.pluck(1, 0.65);
  }

  exit() {}

  setSlider(v) {
    this.dissolve = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:strum') this.strings.forEach((_, i) => setTimeout(() => this.pluck(i, 0.85), i * 95));
    else if (id === 'act:nextmode') this.pluck((this.modeIdx + 1) % 5, 1.0);
    else if (id === 'act:worldsheet') this.triggerWorldsheet();
  }

  getUIState() {
    const m = MODES[this.modeIdx];
    return {
      telemetry: `振動モード n=${m.n}  |  ${m.name}  |  物質の透過度: ${Math.round(this.dissolve * 100)}%`,
      insight: this.dissolve < 0.25
        ? '【日常の錯覚】白い球は硬い固体に見える。スライダーを上げて内部へ潜ってみよう。'
        : m.desc,
      slider: { label: '固体の錯覚 ↔ 弦の響き', value: this.dissolve, readout: this.dissolve < 0.25 ? '固体' : `弦 ${Math.round(this.dissolve * 100)}%` },
      actions: [
        { id: 'act:strum', label: '♪ 弦をかき鳴らす', hot: true },
        { id: 'act:nextmode', label: '粒子モード切替', active: true },
        { id: 'act:worldsheet', label: '∞ 弦の融合(世界面)', active: this.worldsheetTimer > 0 },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.dissolve = THREE.MathUtils.clamp(this.dissolve + stickY * dt * 0.45, 0, 1);

    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      for (const s of this.strings) {
        s.cooldown = Math.max(0, s.cooldown - dt);
        if (Math.abs(h.pos.x - s.x) < 0.16 && Math.abs(h.pos.z - s.z) < 0.22 && h.pos.y > s.yBot && h.pos.y < s.yTop && s.cooldown <= 0) {
          this.pluck(s.idx, Math.min(1.4, Math.max(0.5, h.vel.length() * 0.7)));
          s.cooldown = 0.26;
          h.haptic(0.65, 45);
        }
      }
      if (h.triggerDown && !this.app.lastHudHit) { this.pluck((this.modeIdx + 1) % 5, 1.0); h.haptic(0.4, 30); }
    }

    // Solid everyday sphere fades smoothly out as you perceive the vibrating strings inside!
    this.illusionSphere.material.opacity = Math.max(0, (1 - this.dissolve) * 0.96);
    this.illusionSphere.visible = this.dissolve < 0.97;
    this.illusionSphere.scale.setScalar(1.0 + this.dissolve * 0.25);

    for (const s of this.strings) {
      s.energy = Math.max(0.18, s.energy * Math.exp(-dt * 1.1));
      const arr = s.geom.attributes.position.array;
      const amp = (0.035 + s.energy * 0.15) * (s.idx === this.modeIdx ? 1.4 : 0.85) * (0.25 + this.dissolve * 0.85);
      const omega = 5.2 + s.modeNum * 3.6;
      for (let i = 0; i <= s.SEGS; i++) {
        const u = i / s.SEGS;
        const env = Math.sin(u * Math.PI * s.modeNum);
        arr[i * 3] = s.x + env * Math.cos(t * omega + s.phase) * amp;
        arr[i * 3 + 1] = THREE.MathUtils.lerp(s.yBot, s.yTop, u);
        arr[i * 3 + 2] = s.z + env * Math.sin(t * omega * 0.92 + s.phase) * amp * 0.6;
      }
      s.geom.attributes.position.needsUpdate = true;
      s.topB.scale.setScalar(s.idx === this.modeIdx ? 1.4 : 0.9);
      s.botB.scale.setScalar(s.idx === this.modeIdx ? 1.4 : 0.9);
    }

    const cur = MODES[this.modeIdx];
    this.loopEnergy = Math.max(0.25, this.loopEnergy * Math.exp(-dt * 0.9));
    const lArr = this.loopGeom.attributes.position.array;
    const nw = cur.n + 2;
    for (let i = 0; i <= this.loopN; i++) {
      const a = (i / this.loopN) * Math.PI * 2;
      const r = 0.32 + Math.sin(a * nw - t * (5 + cur.n * 2.2)) * 0.08 * this.loopEnergy;
      lArr[i * 3] = Math.cos(a) * r;
      lArr[i * 3 + 1] = Math.sin(a) * r;
      lArr[i * 3 + 2] = Math.cos(a * (nw - 1) + t * 4) * 0.07 * this.loopEnergy;
    }
    this.loopGeom.attributes.position.needsUpdate = true;
    this.loopGroup.position.y = THREE.MathUtils.lerp(this.loopGroup.position.y, cur.closed ? 1.78 + Math.sin(t * 1.4) * 0.1 : 1.52, dt * 4);
    this.loopLine.rotation.y = t * 0.45;
    this.loopLine.scale.setScalar(0.4 + this.dissolve * 0.65);

    if (this.worldsheetTimer > 0) {
      this.worldsheetTimer -= dt;
      const p = 1 - Math.max(0, this.worldsheetTimer / 5.0);
      const sep = p < 0.45 ? (1 - p / 0.45) * 0.85 : p < 0.6 ? 0 : ((p - 0.6) / 0.4) * 0.85;
      const merged = sep < 0.08;
      this.wsA.visible = this.wsB.visible = !merged;
      this.wsM.visible = merged;
      this.wsA.position.x = -sep; this.wsB.position.x = sep;
      this.wsA.rotation.y = t * 2.4; this.wsB.rotation.y = -t * 2.4; this.wsM.rotation.x = t * 2.8;
      if (this.worldsheetTimer <= 0) this.wsGroup.visible = false;
    }
  }
}
