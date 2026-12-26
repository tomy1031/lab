// js/realms/strings.js — Realm 05: 物質という幻想 (2 Deep Perception-Resolution Shifts!)
//   1) ① 指は一度も触れていない！ : Press a sculpted finger against the Golden Apple -> zoom into the 0.001mm contact gap
//      and discover TWO glowing electric repulsion fields pushing each other back across empty space!
//   2) ② 一気通貫ダイブ（空っぽ→光の波）: Seamless continuous zoom inside the Apple into 99.9999% empty atomic space
//      and glowing volumetric standing-wave resonance — stop the vibration and all matter dissolves into stillness!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SUBS = [
  { id: 'touch', tab: '① 指は一度も触れていない' },
  { id: 'dive', tab: '② 空っぽの原子 → 光の波' },
];

export class StringsRealm {
  constructor(app) {
    this.app = app;
    this.id = 'strings';
    this.shortLabel = '05 物質の正体';
    this.title = '05 // 「硬いモノ」という幻想が解ける';
    this.group = new THREE.Group();

    this.subIdx = 0;
    this.val = 0.0;
    this.targetVal = 0.0;
    this.silent = false;

    this._tm = new THREE.Matrix4();
    this._tp = new THREE.Vector3();
    this._tq = new THREE.Quaternion();
    this._ts = new THREE.Vector3(1, 1, 1);

    this._buildTouchIllusion();
    this._buildSeamlessDive();
    this.setSub(0, false);
  }

  // ---- Sub-Screen 0: "Your Finger Has Never Once Touched Anything!" (Electric Repulsion Gap!) ----
  _buildTouchIllusion() {
    const assets = this.app.assets;
    this.touchRoot = new THREE.Group();
    this.touchRoot.position.set(0, 1.48, -2.0);
    this.group.add(this.touchRoot);

    this.touchZoomNode = new THREE.Group();
    this.touchRoot.add(this.touchZoomNode);

    // Golden Apple on the right (surface sits at x = +0.02)
    this.tApple = assets.spawn('apple');
    this.tApple.scale.setScalar(1.0);
    this.tApple.position.set(0.42, -0.58, 0);
    this.touchZoomNode.add(this.tApple);

    // Sculpted Finger approaching from the left (fingertip stops at x = -0.02 -> NEVER touches!)
    const skin = new THREE.MeshStandardMaterial({ color: '#f1c7a6', roughness: 0.5 });
    this.tFinger = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.55, 10, 16).rotateZ(Math.PI / 2), skin);
    this.tFinger.position.set(-0.36, 0, 0);
    this.touchZoomNode.add(this.tFinger);

    // Glowing Blue Electric Repulsion Force-Fields right inside the microscopic empty gap!
    this.repelGroup = new THREE.Group();
    const fieldMatL = new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.75 });
    const fieldMatR = new THREE.MeshBasicMaterial({ color: '#fbbf24', wireframe: true, transparent: true, opacity: 0.75 });
    this.fieldL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), fieldMatL);
    this.fieldL.position.set(-0.14, 0, 0);
    this.fieldR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), fieldMatR);
    this.fieldR.position.set(0.14, 0, 0);

    // Sparkling repulsion barrier sheet in the empty vacuum gap between finger & apple!
    this.gapWall = new THREE.Mesh(
      new THREE.RingGeometry(0.04, 0.22, 32).rotateY(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    this.repelGroup.add(this.fieldL, this.fieldR, this.gapWall);
    this.touchZoomNode.add(this.repelGroup);

    this.touchBadge = makeBadge('指とリンゴ：触れているように見えるが…拡大してみて！', {
      w: 1.78, h: 0.22, color: '#0284c7', fontSize: 27,
    });
    this.touchBadge.position.set(0, 1.05, 0);
    this.touchRoot.add(this.touchBadge);
  }

  // ---- Sub-Screen 1: Seamless Continuous Dive (Apple -> 99.9999% Empty Space -> Glowing Resonance Wave!) ----
  _buildSeamlessDive() {
    const assets = this.app.assets;
    this.diveRoot = new THREE.Group();
    this.diveRoot.position.set(0, 1.48, -2.2);
    this.group.add(this.diveRoot);

    this.diveApple = assets.spawn('apple');
    this.diveApple.scale.setScalar(1.05);
    this.diveApple.position.set(0, -0.55, 0);
    this.diveRoot.add(this.diveApple);

    // Vast 99.9999% Empty Atomic Space
    this.atomShells = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const orb = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.014, 10, 64),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55 })
      );
      orb.rotation.set(i * 0.85, i * 1.1, 0);
      this.atomShells.add(orb);
    }
    this.diveRoot.add(this.atomShells);

    // Glowing Volumetric 3D Resonance Ring String (InstancedMesh beads!)
    this.RN = 56;
    this.ringMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
    this.ringBeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 10, 8), this.ringMat, this.RN);
    this.ringBeads.frustumCulled = false;
    this.diveRoot.add(this.ringBeads);

    this.diveBadge = makeBadge('リンゴの中へ潜る：99.9999%空っぽの先に「光の波」だけがある', {
      w: 1.85, h: 0.22, color: '#fbbf24', bg: 'rgba(10,16,30,0.9)', border: '#fbbf24', fontSize: 26,
    });
    this.diveBadge.position.set(0, 1.25, 0);
    this.diveRoot.add(this.diveBadge);
  }

  setSub(idx, playSound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = SUBS[this.subIdx].id;
    this.touchRoot.visible = id === 'touch';
    this.diveRoot.visible = id === 'dive';
    this.targetVal = 0.0;
    this.val = 0.0;
    this.silent = false;
    if (playSound) this.app.audio.chime(520 + this.subIdx * 100, true);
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
    this.targetVal = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = SUBS.findIndex((s) => s.id === id.slice(4));
      if (idx >= 0) this.setSub(idx, true);
      return;
    }
    if (id === 'act:zoom') {
      this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
      this.app.audio.chime(this.targetVal > 0.5 ? 784 : 440, true);
    } else if (id === 'act:silent') {
      this.silent = !this.silent;
      this.app.audio.click(this.silent ? 220 : 660);
    } else if (id === 'act:next') {
      this.setSub(this.subIdx + 1, true);
    }
  }

  getUIState() {
    const id = SUBS[this.subIdx].id;
    const k = this.val;
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));

    if (id === 'touch') {
      return {
        headline: k > 0.6
          ? '【電気の反発の壁】あなたは人生で一度もモノに直接触れていない！隙間を隔てて電気で押し返しているだけ'
          : '指でリンゴを押している瞬間、接点の「0.001mmの隙間」へ一気にズームインしてみよう',
        subTabs,
        slider: { label: 'ふつうの目 ↔ ミクロの接点', value: this.targetVal, readout: k > 0.6 ? '触れていない！(電気反発)' : '触れている錯覚' },
        actions: [
          { id: 'act:zoom', label: k > 0.5 ? '↺ ふつうの目へ戻す' : '🔬 接点の隙間へズーム！', hot: true, active: k > 0.5 },
          { id: 'act:next', label: '次へ：空っぽの原子 → 光の波 ▶' },
        ],
      };
    }

    const scaleStr = k < 0.25 ? '10cm（硬いリンゴ）' : k < 0.65 ? '10⁻¹⁰m 原子（99.9999%空っぽ）' : '10⁻³⁵m 光の波の共鳴！';
    return {
      headline: this.silent
        ? '【振動ゼロ】波の響きが止まると、硬いリンゴも物質もすべて静寂の空っぽへ溶けて消える'
        : k > 0.65
          ? '【最深部】硬い粒は存在しない—あるのは空っぽの空間に響く「光の波の共鳴」だけ！'
          : 'リンゴの中へ切れ目なく潜ってみよう—99.9999%が空っぽの空間だった！',
      subTabs,
      slider: { label: 'リンゴ → 空っぽの原子 → 光の波', value: this.targetVal, readout: scaleStr },
      actions: [
        { id: 'act:zoom', label: k > 0.65 ? '↺ リンゴへ戻る' : '🔬 最深部（光の波）へ潜る！', hot: true, active: k > 0.65 },
        { id: 'act:silent', label: this.silent ? '🎵 波を鳴らす（物質が戻る）' : '🔇 波を止める（世界が消える）', active: this.silent },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetVal = THREE.MathUtils.clamp(this.targetVal + stickY * dt * 0.45, 0, 1);

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.onAction('act:zoom');
        h.haptic(0.45, 30);
      }
    }

    this.val = THREE.MathUtils.lerp(this.val, this.targetVal, Math.min(1, dt * 4.5));
    const k = this.val;
    const id = SUBS[this.subIdx].id;

    if (id === 'touch') {
      this.app.env.state.darkTarget = THREE.MathUtils.smoothstep(k, 0.25, 0.75) * 0.9;
      // Seamless zoom into the microscopic empty gap between finger and apple!
      this.touchZoomNode.scale.setScalar(1 + k * 4.5);
      const bounce = Math.sin(t * 4.2) * 0.012;
      this.tFinger.position.x = -0.36 - k * 0.04 + bounce;
      this.tApple.position.x = 0.42 + k * 0.04 - bounce;

      this.repelGroup.visible = k > 0.2;
      this.repelGroup.scale.setScalar(THREE.MathUtils.smoothstep(k, 0.2, 0.8));
      this.fieldL.rotation.y = t * 1.4;
      this.fieldR.rotation.y = -t * 1.4;
      this.gapWall.scale.setScalar(0.85 + Math.sin(t * 6) * 0.12);

      const zoomed = k > 0.6;
      if (zoomed !== this._lastTouchZoom) {
        this._lastTouchZoom = zoomed;
        this.touchBadge.userData.updateText(
          zoomed ? '隙間がある！電気の反発の壁が押し返しているだけ！' : '指とリンゴ：触れているように見えるが…拡大してみて！',
          zoomed ? '#38bdf8' : '#0284c7',
          zoomed ? 'rgba(10,16,30,0.9)' : 'rgba(255,255,255,0.95)',
          zoomed ? '#38bdf8' : '#0284c7'
        );
      }
    } else {
      this.app.env.state.darkTarget = this.silent ? 0.96 : THREE.MathUtils.smoothstep(k, 0.2, 0.7) * 0.92;
      const macro = this.silent ? 0 : (1 - THREE.MathUtils.smoothstep(k, 0.15, 0.55));
      this.diveApple.visible = macro > 0.02;
      this.diveApple.scale.setScalar(Math.max(0.01, macro * (1.05 + k * 2.2)));
      this.diveApple.rotation.y = t * 0.5;

      const atomVis = this.silent ? 0 : THREE.MathUtils.smoothstep(k, 0.2, 0.5) * (1 - THREE.MathUtils.smoothstep(k, 0.72, 0.95));
      this.atomShells.visible = atomVis > 0.02;
      this.atomShells.scale.setScalar(0.35 + k * 1.35);
      this.atomShells.rotation.y = t * 0.8;

      const waveVis = !this.silent && k > 0.52;
      this.ringBeads.visible = waveVis;
      if (waveVis) {
        const s = THREE.MathUtils.smoothstep(k, 0.52, 0.9);
        for (let i = 0; i < this.RN; i++) {
          const a = (i / this.RN) * Math.PI * 2;
          const r = (0.72 + Math.sin(a * 5 - t * 6.5) * 0.12) * s;
          this._tp.set(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a * 4 + t * 4.5) * 0.09 * s);
          this._ts.setScalar(1.05);
          this._tm.compose(this._tp, this._tq, this._ts);
          this.ringBeads.setMatrixAt(i, this._tm);
        }
        this.ringBeads.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
