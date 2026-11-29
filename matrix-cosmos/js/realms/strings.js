// js/realms/strings.js — Realm 05: 超弦理論 (2 Focused Sub-Screens + Thick Volumetric Glowing 3D String!)
//   1) ① リンゴの奥へ100億倍ダイブ : Dive inside a real Golden Apple -> 99.9999% empty atomic cathedral -> glowing 3D vibrating strings!
//   2) ② 音を止めると世界が消える  : Play ONE thick luminous 3D cosmic string (VR hand-strummable!):
//      Silent -> everything vanishes; Low -> Gravity pulls cups; Clear -> Sunbeams flood the dark; Rich Chord -> Apple & Tree!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SUBS = [
  { id: 'dive', tab: '① リンゴの奥へ100億倍ダイブ' },
  { id: 'play', tab: '② 音を止めると世界が消える' },
];

const SONGS = [
  { id: 'silent', n: 0, label: '無音（揺れゼロ）', color: '#64748b', headline: '弦の揺れが止まると、リンゴも光も重力もすべて消える' },
  { id: 'gravity', n: 1, label: '低い音 → 重力', color: '#38bdf8', headline: 'ゆったり揺らすと「重力」になり、周りのものを引き寄せる' },
  { id: 'light', n: 2, label: '澄んだ音 → 光', color: '#fbbf24', headline: '軽やかに弾くと「光」になり、空間を明るく照らし出す' },
  { id: 'matter', n: 4, label: '豊かな和音 → リンゴ', color: '#ef4444', headline: '同じ1本の弦を細かく響かせると「硬いリンゴや木」が生まれる！' },
];

export class StringsRealm {
  constructor(app) {
    this.app = app;
    this.id = 'strings';
    this.shortLabel = '05 世界は弦の音';
    this.title = '05 // モノの正体は「粒」ではなく「音色」';
    this.group = new THREE.Group();

    this.subIdx = 0; // Start on ① 10-Billion-x Dive inside Golden Apple!
    this.songIdx = 3;
    this.zoom = 0.0;
    this.targetZoom = 0.0;
    this.energy = 1.0;

    this._tm = new THREE.Matrix4();
    this._tp = new THREE.Vector3();
    this._tq = new THREE.Quaternion();
    this._ts = new THREE.Vector3(1, 1, 1);

    this._buildCourtyard();
    this._buildVolumetricString();
    this._buildManifestations();
    this.setSub(0, false);
  }

  _buildCourtyard() {
    const assets = this.app.assets;
    this.harp = assets.spawn('harp');
    this.harp.scale.setScalar(0.95);
    this.harp.position.set(-1.55, 0, -2.1);
    this.harp.rotation.y = 0.55;
    this.group.add(this.harp);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.65, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.55 })
    );
    plinth.position.set(0, 0.07, -2.55);
    this.group.add(plinth);
  }

  // Thick, glowing 3D volumetric standing-wave string (InstancedMesh beads -> rich, bold, unmistakable in VR!)
  _buildVolumetricString() {
    const N = 64;
    this.BEADS = N;
    const beadGeo = new THREE.SphereGeometry(0.032, 12, 10);
    this.beadMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    this.stringBeads = new THREE.InstancedMesh(beadGeo, this.beadMat, N);
    this.stringBeads.frustumCulled = false;
    this.group.add(this.stringBeads);

    const capGeo = new THREE.SphereGeometry(0.06, 16, 12);
    const capMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.25 });
    this.topCap = new THREE.Mesh(capGeo, capMat); this.topCap.position.set(0, 2.32, -1.45);
    this.botCap = new THREE.Mesh(capGeo, capMat); this.botCap.position.set(0, 0.58, -1.45);
    this.group.add(this.topCap, this.botCap);

    // Closed vibrating 3D ring string (Gravity & Deepest String Dive!)
    const RN = 48;
    this.RN = RN;
    this.ringMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
    this.ringBeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 10, 8), this.ringMat, RN);
    this.ringBeads.position.set(0, 1.48, -2.25);
    this.ringBeads.frustumCulled = false;
    this.group.add(this.ringBeads);
  }

  _buildManifestations() {
    const assets = this.app.assets;

    this.matterGroup = new THREE.Group();
    this.matterGroup.position.set(0, 0.14, -2.55);
    this.apple = assets.spawn('apple');
    this.apple.scale.setScalar(1.0);
    this.tree = assets.spawn('apple_tree');
    this.tree.scale.setScalar(0.68);
    this.tree.position.set(1.25, -0.14, -0.5);
    this.matterGroup.add(this.apple, this.tree);
    this.group.add(this.matterGroup);

    // Vast 99.9999% EMPTY atomic cathedral (mid-dive inside the Golden Apple!)
    this.atomGroup = new THREE.Group();
    this.atomGroup.position.set(0, 1.48, -2.25);
    for (let i = 0; i < 4; i++) {
      const orb = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.012, 10, 64),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.6 })
      );
      orb.rotation.set(i * 0.85, i * 1.1, 0);
      this.atomGroup.add(orb);
    }
    const nuc = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    this.atomGroup.add(nuc);
    this.group.add(this.atomGroup);

    this.lightGroup = new THREE.Group();
    this.lightGroup.position.set(0, 1.45, -2.55);
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 24, 18),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    this.lightGroup.add(sunCore);
    for (let i = 0; i < 12; i++) {
      const ray = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 2.5, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
      );
      const a = (i / 12) * Math.PI * 2;
      ray.rotation.z = a;
      ray.position.set(-Math.sin(a) * 1.15, Math.cos(a) * 1.15, 0);
      this.lightGroup.add(ray);
    }
    this.group.add(this.lightGroup);

    this.gravGroup = new THREE.Group();
    this.gravGroup.position.set(0, 1.48, -2.25);
    this.orbitCups = [];
    for (let i = 0; i < 6; i++) {
      const c = assets.spawn('cup');
      c.scale.setScalar(1.4);
      this.orbitCups.push({ mesh: c, a: (i / 6) * Math.PI * 2 });
      this.gravGroup.add(c);
    }
    this.group.add(this.gravGroup);

    this.stateBadge = makeBadge('豊かな和音 → リンゴ', { w: 1.25, h: 0.2, color: '#ef4444', fontSize: 32 });
    this.stateBadge.position.set(0, 2.56, -1.45);
    this.group.add(this.stateBadge);
  }

  setSub(idx, playSound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = SUBS[this.subIdx].id;
    if (id === 'dive') {
      this.songIdx = 3;
      this.targetZoom = 0.0;
      this.zoom = 0.0;
    } else {
      this.targetZoom = 0.0;
      this.zoom = 0.0;
      this.playSong(3);
    }
    if (playSound) this.app.audio.chime(520 + this.subIdx * 110, true);
  }

  playSong(idx) {
    this.songIdx = idx;
    const s = SONGS[idx];
    this.energy = idx === 0 ? 0.0 : 1.35;
    this.beadMat.color.set(s.color);
    this.stateBadge.userData.updateText(s.label, s.color);
    if (idx === 0) this.app.audio.click(220);
    else {
      this.app.audio.pluckString(idx * 2 - 1, 1.0);
      if (idx === 3) setTimeout(() => this.app.audio.pluckString(5, 0.85), 90);
    }
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 110, cutoff: 260, shimmer: 0.2, shimmerFreq: 587 });
    this.setSub(this.subIdx, false);
  }

  exit() {
    this.app.env.state.darkTarget = 0;
  }

  setSlider(v) {
    this.targetZoom = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = SUBS.findIndex((s) => s.id === id.slice(4));
      if (idx >= 0) this.setSub(idx, true);
      return;
    }
    if (id === 'act:dive_step') {
      const stops = [0.0, 0.52, 1.0];
      this.targetZoom = stops.find((s) => s > this.targetZoom + 0.12) ?? 0.0;
      this.app.audio.chime(480 + this.targetZoom * 340, true);
    } else if (id === 'act:matter') this.playSong(3);
    else if (id === 'act:light') this.playSong(2);
    else if (id === 'act:gravity') this.playSong(1);
    else if (id === 'act:silent') this.playSong(this.songIdx === 0 ? 3 : 0);
    else if (id === 'act:next') this.setSub(this.subIdx + 1, true);
  }

  getUIState() {
    const id = SUBS[this.subIdx].id;
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));

    if (id === 'dive') {
      const lv = this.zoom < 0.3 ? 0 : this.zoom < 0.72 ? 1 : 2;
      const headlines = [
        '目の前の硬いリンゴの中へ潜ってみよう—本当に「硬い粒」でできているのか？',
        '【原子の中】99.9999% が空っぽの空間！あなたの体も机もほとんど何もない空間だった',
        '【最深部】硬い粒は存在しない！あるのは激しく響く「光の弦」だけ！',
      ];
      return {
        headline: headlines[lv],
        subTabs,
        slider: { label: 'リンゴの中へ潜る', value: this.targetZoom, readout: ['ふつうの目', '原子（スカスカ！）', '最深部：光の弦！'][lv] },
        actions: [
          { id: 'act:dive_step', label: lv >= 2 ? '↺ リンゴへ戻る' : '🔬 さらに奥へ潜る！', hot: true, active: lv > 0 },
          { id: 'act:next', label: '次へ：弦を弾いて世界を作る ▶' },
        ],
      };
    }

    const s = SONGS[this.songIdx];
    return {
      headline: s.headline,
      subTabs,
      slider: { label: '弦の響き（拡大）', value: this.targetZoom, readout: s.label },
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

    const id = SUBS[this.subIdx].id;
    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      this._cool = Math.max(0, (this._cool || 0) - dt);
      if (id === 'play' && Math.abs(h.pos.x) < 0.22 && Math.abs(h.pos.z + 1.45) < 0.25 && h.pos.y > 0.58 && h.pos.y < 2.32 && this._cool <= 0) {
        this.playSong((this.songIdx + 1) % 4 || 1);
        this._cool = 0.32;
        h.haptic(0.7, 45);
      }
      if (h.triggerDown && !this.app.lastHudHit) {
        if (id === 'dive') this.onAction('act:dive_step');
        else this.playSong((this.songIdx + 1) % 4);
        h.haptic(0.4, 30);
      }
    }

    this.zoom = THREE.MathUtils.lerp(this.zoom, this.targetZoom, Math.min(1, dt * 5));
    const s = SONGS[this.songIdx];
    this.energy = this.songIdx === 0 ? THREE.MathUtils.lerp(this.energy, 0, dt * 8) : Math.max(0.55, this.energy * Math.exp(-dt * 1.1));

    const showMaster = id === 'play';
    this.stringBeads.visible = showMaster;
    this.topCap.visible = this.botCap.visible = showMaster;
    this.harp.visible = showMaster;
    this.stateBadge.visible = showMaster;

    if (showMaster) {
      const nModes = s.n;
      const amp = nModes === 0 ? 0 : 0.22 * this.energy;
      const omega = 5 + nModes * 3.5;
      for (let i = 0; i < this.BEADS; i++) {
        const u = i / (this.BEADS - 1);
        const env = nModes === 0 ? 0 : Math.sin(u * Math.PI * nModes);
        this._tp.set(
          env * Math.cos(t * omega) * amp,
          THREE.MathUtils.lerp(0.58, 2.32, u),
          -1.45 + env * Math.sin(t * omega * 0.9) * amp * 0.45
        );
        const sc = nModes === 0 ? 0.55 : 0.9 + Math.abs(env) * 0.6;
        this._ts.setScalar(sc);
        this._tm.compose(this._tp, this._tq, this._ts);
        this.stringBeads.setMatrixAt(i, this._tm);
      }
      this.stringBeads.instanceMatrix.needsUpdate = true;
    }

    const macroVis = id === 'dive' ? (1 - THREE.MathUtils.smoothstep(this.zoom, 0.2, 0.55)) : 1.0;
    this.matterGroup.visible = this.songIdx === 3 && macroVis > 0.04;
    this.matterGroup.scale.setScalar(Math.max(0.01, macroVis * (1 + (id === 'dive' ? this.zoom * 1.4 : 0))));
    this.apple.rotation.y = t * 0.5;

    this.atomGroup.visible = id === 'dive' && this.zoom > 0.24 && this.zoom < 0.85;
    this.atomGroup.rotation.y = t * 0.85;

    this.lightGroup.visible = id === 'play' && this.songIdx === 2;
    if (this.lightGroup.visible) this.lightGroup.rotation.z = t * 0.35;

    this.gravGroup.visible = id === 'play' && this.songIdx === 1;
    const showRing = (id === 'dive' && this.zoom > 0.62) || (id === 'play' && this.songIdx === 1);
    this.ringBeads.visible = showRing;
    if (showRing) {
      this.ringMat.color.set(id === 'dive' ? '#fbbf24' : '#38bdf8');
      const wN = id === 'dive' ? 5 : 3;
      for (let i = 0; i < this.RN; i++) {
        const a = (i / this.RN) * Math.PI * 2;
        const r = (id === 'dive' ? 0.65 : 0.45) + Math.sin(a * wN - t * 6.5) * 0.09 * this.energy;
        this._tp.set(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a * (wN - 1) + t * 4.5) * 0.07 * this.energy);
        this._ts.setScalar(1.1);
        this._tm.compose(this._tp, this._tq, this._ts);
        this.ringBeads.setMatrixAt(i, this._tm);
      }
      this.ringBeads.instanceMatrix.needsUpdate = true;
    }

    if (this.gravGroup.visible) {
      for (const oc of this.orbitCups) {
        oc.a += dt * 1.2;
        const pullR = 0.72 + 0.35 * Math.sin(t * 2.2 + oc.a);
        oc.mesh.position.set(Math.cos(oc.a) * pullR, Math.sin(oc.a * 2) * 0.22, Math.sin(oc.a) * pullR);
        oc.mesh.rotation.x = t * 1.5;
      }
    }

    this.app.env.state.darkTarget =
      id === 'dive'
        ? THREE.MathUtils.smoothstep(this.zoom, 0.25, 0.75) * 0.92
        : this.songIdx === 0 ? 0.88 : this.songIdx === 2 ? 0.5 : 0.0;
  }
}
