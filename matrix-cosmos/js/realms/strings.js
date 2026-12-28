// js/realms/strings.js — Realm 05: 物質という幻想 (2 Deep Perception-Resolution Shifts!)
//   1) ① ふれるとは？！ : Press a sculpted finger against the Golden Apple -> zoom into the 0.001mm contact gap
//      and discover TWO glowing electric repulsion fields pushing each other back across empty space!
//   2) ② 一気通貫ダイブ（空っぽ→光の波）: Seamless continuous zoom inside the Apple into 99.9999% empty atomic space
//      and glowing volumetric standing-wave resonance — stop the vibration and all matter dissolves into stillness!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SUBS = [
  { id: 'touch', tab: '① ふれるとは？' },
  { id: 'dive', tab: '② りんごの奥' },
];

export class StringsRealm {
  constructor(app) {
    this.app = app;
    this.id = 'strings';
    this.shortLabel = '05 物質の正体';
    this.title = '05 // かたい物は、奥で何でできている？';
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

    this.touchBadge = makeBadge('指とりんご', {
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

    this.diveBadge = makeBadge('りんごの奥へ', {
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
        task: k > 0.6 ? 'もとに戻して、自分の指でも机を押してみる' : '「ふれている所を拡大」を押す',
        headline: k > 0.6
          ? '原子どうしは、重なる前に押し返し合います。「さわった」という感じは、この押し返す力です。'
          : '指でりんごを押しています。ふれている所を、うんと拡大してみましょう。',
        detail: { mark: 'sci', text: '原子の外側には電子がいます。2つの電子は、同じ場所で同じ状態にはなれません（パウリの排他原理）。電気の力も合わさって、近づくほど強く押し返します。\n「一度も何にも触れていない」と言う人もいますが、押し返し合うことが、私たちの言う「触れる」です。原子の大きさやすき間は、見やすいように描いています。' },
        subTabs,
        slider: { label: 'ふつうの目 ↔ 拡大', value: this.targetVal, readout: k > 0.6 ? '原子の大きさ' : 'いつもの大きさ' },
        actions: [
          { id: 'act:zoom', label: k > 0.5 ? 'ふつうの目へ戻す' : 'ふれている所を拡大', hot: true, active: k > 0.5 },
          { id: 'act:next', label: '次へ：りんごの奥 ▶' },
        ],
      };
    }

    const scaleStr = k < 0.25 ? '10cm　りんご' : k < 0.65 ? '100億分の1m　原子' : '10⁻³⁵m　ひも（仮説）';
    return {
      task: k > 0.65 ? '「震えを止める」を押して、想像してみる' : 'つまみを右へ動かして、りんごの奥へもぐる',
      headline: this.silent
        ? 'もし、このひもの震えが止まったら。粒も、りんごも、なくなってしまうという想像です。'
        : k > 0.65
          ? 'ここから先は、まだだれも見ていません。弦理論は、粒の正体を、小さなひもの震えだと考えます。'
          : 'りんごの奥には原子があります。重さのほとんどは、真ん中のとても小さな核に集まっています。',
      detail: { mark: 'model', text: '原子の核は、原子の大きさの約1万分の1から10万分の1。まわりには電子が、雲のように広がっています。ここまでは確かめられた科学です。\nその先の「ひも」は弦理論（超弦理論）という考えで、まだ実験では確かめられていません。大きさは、原子核のさらに1兆分の1の、1億分の1ほどとされます。ひもの形と音は、想像をたすけるための工夫です。' },
      subTabs,
      slider: { label: 'りんご → 原子 → ひも', value: this.targetVal, readout: scaleStr },
      actions: [
        { id: 'act:zoom', label: k > 0.65 ? 'りんごへ戻る' : '一番奥までもぐる', hot: true, active: k > 0.65 },
        { id: 'act:silent', label: this.silent ? '震えを戻す' : '震えを止める', active: this.silent },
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
          zoomed ? '重なる前に、押し返し合う' : '指とりんご',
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
