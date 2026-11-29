// js/realms/strings.js — Realm 05: すべては弦の音楽 (Zero-Jargon Embodied Superstring Theory)
// 1) Zoom inside a real Golden Apple: past skin -> past atoms (mostly empty space!) -> at the bottom there are NO hard particles, only vibrating strings!
// 2) Play ONE Giant String right in front of you:
//    - Stop the string -> Everything vanishes into nothing!
//    - Slow deep note -> Gravity is born (pulls floating apples inward)
//    - Bright clear note -> Light is born (sunbeams illuminate the courtyard)
//    - Rich chord -> Solid Matter (Golden Apple & Apple Tree) materializes out of pure music!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SONGS = [
  { id: 'silent', n: 0, label: '無音（揺れゼロ）', color: '#64748b', headline: '弦の揺れが止まると、リンゴも光も重力もすべて消える' },
  { id: 'gravity', n: 1, label: '低い音 → 重力', color: '#0284c7', headline: 'ゆったり揺らすと「重力」になり、周りのものを引き寄せる' },
  { id: 'light', n: 2, label: '澄んだ音 → 光', color: '#f59e0b', headline: '軽やかに弾くと「光」になり、空間を明るく照らし出す' },
  { id: 'matter', n: 4, label: '豊かな和音 → リンゴ', color: '#dc2626', headline: '同じ弦を細かく響かせると「硬いリンゴや木」が生まれる！' },
];

export class StringsRealm {
  constructor(app) {
    this.app = app;
    this.id = 'strings';
    this.shortLabel = '05 世界は弦の音';
    this.title = '05 // モノの正体は「粒」ではなく「音色」';
    this.group = new THREE.Group();

    this.songIdx = 3; // Start with Matter (Golden Apple) materialized, ready to play or stop!
    this.zoom = 0.0; // 0 = everyday solid apple, 0.5 = empty atom, 1.0 = pure string closeup
    this.targetZoom = 0.0;
    this.energy = 1.0;

    this._buildCourtyard();
    this._buildMasterString();
    this._buildManifestations();
  }

  _buildCourtyard() {
    const assets = this.app.assets;

    // Real Concert Pedal Harp beside you as a musical anchor!
    this.harp = assets.spawn('harp');
    this.harp.scale.setScalar(0.95);
    this.harp.position.set(-1.55, 0, -2.1);
    this.harp.rotation.y = 0.55;
    this.group.add(this.harp);

    // Central Stone Creation Plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.65, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.55 })
    );
    plinth.position.set(0, 0.07, -2.55);
    this.group.add(plinth);
  }

  _buildMasterString() {
    // ONE Giant Playable Cosmic String right within arm's reach (z = -1.45)
    const SEGS = 80;
    this.SEGS = SEGS;
    this.strGeom = new THREE.BufferGeometry();
    this.strGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGS + 1) * 3), 3));

    this.strMain = new THREE.Line(this.strGeom, new THREE.LineBasicMaterial({ color: '#dc2626' }));
    this.strGlow = new THREE.Line(
      this.strGeom,
      new THREE.LineBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.55 })
    );
    this.strGlow.position.x = 0.012;

    const capGeo = new THREE.SphereGeometry(0.045, 16, 12);
    const capMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.25 });
    const topCap = new THREE.Mesh(capGeo, capMat); topCap.position.set(0, 2.32, -1.45);
    const botCap = new THREE.Mesh(capGeo, capMat); botCap.position.set(0, 0.58, -1.45);

    this.group.add(this.strMain, this.strGlow, topCap, botCap);

    // Closed Ring String (floats up when playing Gravity!)
    const RN = 80;
    this.RN = RN;
    this.ringGeom = new THREE.BufferGeometry();
    this.ringGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RN + 1) * 3), 3));
    this.ringLine = new THREE.Line(this.ringGeom, new THREE.LineBasicMaterial({ color: '#0284c7' }));
    this.ringLine.position.set(0, 1.55, -2.55);
    this.group.add(this.ringLine);
  }

  _buildManifestations() {
    const assets = this.app.assets;

    // 1) Solid Matter manifestation: Golden Apple on Pedestal + Apple Tree!
    this.matterGroup = new THREE.Group();
    this.matterGroup.position.set(0, 0.14, -2.55);
    this.apple = assets.spawn('apple');
    this.apple.scale.setScalar(0.95);
    this.tree = assets.spawn('apple_tree');
    this.tree.scale.setScalar(0.68);
    this.tree.position.set(1.25, -0.14, -0.5);
    this.matterGroup.add(this.apple, this.tree);
    this.group.add(this.matterGroup);

    // Zoom-in Atomic Empty Shell (shown at mid-zoom inside the apple!)
    this.atomGroup = new THREE.Group();
    this.atomGroup.position.set(0, 1.35, -2.35);
    for (let i = 0; i < 3; i++) {
      const orb = new THREE.Mesh(
        new THREE.TorusGeometry(0.75, 0.006, 8, 64),
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.5 })
      );
      orb.rotation.set(i * 1.05, i * 0.8, 0);
      this.atomGroup.add(orb);
    }
    this.group.add(this.atomGroup);

    // 2) Light manifestation: Radiant Sunburst Beams!
    this.lightGroup = new THREE.Group();
    this.lightGroup.position.set(0, 1.45, -2.55);
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 24, 18),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    this.lightGroup.add(sunCore);
    this.sunRays = [];
    for (let i = 0; i < 12; i++) {
      const ray = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 2.4, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
      );
      const a = (i / 12) * Math.PI * 2;
      ray.rotation.z = a;
      ray.position.set(-Math.sin(a) * 1.1, Math.cos(a) * 1.1, 0);
      this.sunRays.push(ray);
      this.lightGroup.add(ray);
    }
    this.group.add(this.lightGroup);

    // 3) Gravity manifestation: Floating pebbles/cups gently pulled inward toward the closed ring!
    this.gravGroup = new THREE.Group();
    this.gravGroup.position.set(0, 1.55, -2.55);
    this.orbitCups = [];
    for (let i = 0; i < 6; i++) {
      const c = assets.spawn('cup');
      c.scale.setScalar(1.4);
      this.orbitCups.push({ mesh: c, a: (i / 6) * Math.PI * 2 });
      this.gravGroup.add(c);
    }
    this.group.add(this.gravGroup);

    this.stateBadge = makeBadge('豊かな和音 ＝ リンゴ（物質）', { w: 1.08, h: 0.2, color: '#dc2626', fontSize: 34 });
    this.stateBadge.position.set(0, 2.54, -1.45);
    this.group.add(this.stateBadge);
  }

  playSong(idx) {
    this.songIdx = idx;
    const s = SONGS[idx];
    this.energy = idx === 0 ? 0.0 : 1.35;
    this.strMain.material.color.set(s.color);
    this.stateBadge.userData.updateText(s.label, s.color);
    if (idx === 0) {
      this.app.audio.click(220);
    } else {
      this.app.audio.pluckString(idx * 2 - 1, 1.0);
      if (idx === 3) setTimeout(() => this.app.audio.pluckString(5, 0.85), 90);
    }
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 110, cutoff: 260, shimmer: 0.2, shimmerFreq: 587 });
    this.playSong(3);
  }

  exit() {}

  setSlider(v) {
    this.targetZoom = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:matter') this.playSong(3);
    else if (id === 'act:light') this.playSong(2);
    else if (id === 'act:gravity') this.playSong(1);
    else if (id === 'act:silent') this.playSong(this.songIdx === 0 ? 3 : 0);
  }

  getUIState() {
    const s = SONGS[this.songIdx];
    const headline = this.zoom > 0.72
      ? 'リンゴを100億倍に拡大すると「硬い粒」はなく、揺れる弦だけがある'
      : s.headline;

    return {
      headline,
      slider: {
        label: 'リンゴの中へ潜る',
        value: this.targetZoom,
        readout: this.targetZoom < 0.3 ? 'ふつうの目' : this.targetZoom < 0.72 ? '原子（スカスカ）' : '最深部：弦！',
      },
      actions: [
        { id: 'act:matter', label: '🍎 リンゴの音', active: this.songIdx === 3, hot: this.songIdx === 3 },
        { id: 'act:light', label: '☀ 光の音', active: this.songIdx === 2 },
        { id: 'act:gravity', label: '🌀 重力の音', active: this.songIdx === 1 },
        { id: 'act:silent', label: this.songIdx === 0 ? '🎵 もう一度鳴らす' : '🔇 弦を止める（消える）', active: this.songIdx === 0 },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + stickY * dt * 0.45, 0, 1);

    // Physical VR Hand Strumming right across the Master String at (0, y, -1.45)!
    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      this._cool = Math.max(0, (this._cool || 0) - dt);
      if (Math.abs(h.pos.x) < 0.22 && Math.abs(h.pos.z + 1.45) < 0.25 && h.pos.y > 0.58 && h.pos.y < 2.32 && this._cool <= 0) {
        this.playSong((this.songIdx + 1) % 4 || 1);
        this._cool = 0.32;
        h.haptic(0.7, 45);
      }
      if (h.triggerDown && !this.app.lastHudHit) {
        this.playSong((this.songIdx + 1) % 4);
        h.haptic(0.4, 30);
      }
    }

    this.zoom = THREE.MathUtils.lerp(this.zoom, this.targetZoom, Math.min(1, dt * 5));
    const s = SONGS[this.songIdx];

    // Decay pluck energy to steady sustained tone (or 0 when silent!)
    this.energy = this.songIdx === 0 ? THREE.MathUtils.lerp(this.energy, 0, dt * 8) : Math.max(0.45, this.energy * Math.exp(-dt * 1.2));

    // Animate Master String standing wave
    const arr = this.strGeom.attributes.position.array;
    const nModes = s.n;
    const amp = nModes === 0 ? 0 : 0.18 * this.energy;
    const omega = 5 + nModes * 3.5;
    for (let i = 0; i <= this.SEGS; i++) {
      const u = i / this.SEGS;
      const env = nModes === 0 ? 0 : Math.sin(u * Math.PI * nModes);
      arr[i * 3] = env * Math.cos(t * omega) * amp;
      arr[i * 3 + 1] = THREE.MathUtils.lerp(0.58, 2.32, u);
      arr[i * 3 + 2] = -1.45 + env * Math.sin(t * omega * 0.9) * amp * 0.5;
    }
    this.strGeom.attributes.position.needsUpdate = true;

    // Show ONLY what the current string vibration manifests!
    const macroVis = 1 - THREE.MathUtils.smoothstep(this.zoom, 0.25, 0.7);
    this.matterGroup.visible = this.songIdx === 3 && macroVis > 0.05;
    this.matterGroup.scale.setScalar(Math.max(0.01, macroVis * (1 + this.zoom * 1.6)));
    this.apple.rotation.y = t * 0.5;

    this.atomGroup.visible = this.songIdx !== 0 && this.zoom > 0.25 && this.zoom < 0.85;
    this.atomGroup.rotation.y = t * 0.8;

    this.lightGroup.visible = this.songIdx === 2;
    if (this.lightGroup.visible) {
      this.lightGroup.rotation.z = t * 0.35;
    }

    this.gravGroup.visible = this.songIdx === 1;
    this.ringLine.visible = this.songIdx === 1 || this.zoom > 0.68;
    if (this.ringLine.visible) {
      const rArr = this.ringGeom.attributes.position.array;
      const wN = Math.max(3, s.n + 2);
      for (let i = 0; i <= this.RN; i++) {
        const a = (i / this.RN) * Math.PI * 2;
        const r = 0.38 + Math.sin(a * wN - t * 6) * 0.06 * this.energy;
        rArr[i * 3] = Math.cos(a) * r;
        rArr[i * 3 + 1] = Math.sin(a) * r;
        rArr[i * 3 + 2] = Math.cos(a * (wN - 1) + t * 4) * 0.05 * this.energy;
      }
      this.ringGeom.attributes.position.needsUpdate = true;
    }

    if (this.gravGroup.visible) {
      for (const oc of this.orbitCups) {
        oc.a += dt * 1.2;
        const pullR = 0.65 + 0.35 * Math.sin(t * 2.2 + oc.a);
        oc.mesh.position.set(Math.cos(oc.a) * pullR, Math.sin(oc.a * 2) * 0.22, Math.sin(oc.a) * pullR);
        oc.mesh.rotation.x = t * 1.5;
      }
    }

    // Subtle dark sky when Silent or Light-only so Light beams pop dramatically!
    this.app.env.state.darkTarget = this.songIdx === 0 ? 0.85 : this.songIdx === 2 ? 0.45 : 0.0;
  }
}
