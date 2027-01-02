// js/realms/awakening.js — SECRET REALM S3: 覚醒OS（物理 × ハーディング × ヌース 統合体験）
// Unlocked ONLY via VR/PC debug command.
// A unified 6-stage playable "Waking Up from the Material Matrix OS" journey:
//   0) ① 眠りのOS       : Trapped inside a narrow dark skull-mask with two tiny eye-holes, stared at by an "outside" world.
//   1) ② 物理の壁崩壊   : The solid world cracks open — walls dissolve into empty atomic grids, quantum waves & flowing space.
//   2) ③ 0cmスクリーン  : (Harding) The dark skull-mask shatters! Realistic finger points at 0cm -> you are the boundless Screen.
//   3) ④ 空間コード反転 : (Noos) True 1/r inside-out inversion! The town & sky fold INSIDE your awareness sphere; others turn back-to-back.
//   4) ⑤ 宇宙の呼吸     : (Ω & Φ) Seamless continuous zoom out to Earth -> Solar System -> Galaxy breathing as one living Φ torus.
//   5) ⑥ 覚醒した日常   : Sunlit everyday town returns WITHOUT the skull cage — same world, completely reversed operating system!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const STAGES = [
  { id: 'sleep', tab: '① 頭の中の私' },
  { id: 'crack', tab: '② ゆるんだ壁' },
  { id: 'screen', tab: '③ 開いた窓' },
  { id: 'invert', tab: '④ 裏返った街' },
  { id: 'cosmos', tab: '⑤ 大きな呼吸' },
  { id: 'awake', tab: '⑥ いつもの街' },
];

export class AwakeningRealm {
  constructor(app) {
    this.app = app;
    this.id = 'awakening';
    this.secret = true;
    this.shortLabel = 'S3 覚醒OS';
    this.title = 'SECRET S3 // 全部をつないで、いつもの街へ帰る';
    this.group = new THREE.Group();

    this.stageIdx = 0;
    this.prog = 0.0; // continuous 0..1 within or across stages (slider maps 0..1 across ALL 6 stages!)
    this.targetProg = 0.0;
    this._mixers = [];

    this._buildSkullMask();
    this._buildUnifiedTown();
    this._buildPointingFinger();
    this._buildCosmicBreath();
    this.setStage(0, false);
  }

  // ---- Narrow Dark Skull / Two-Eyehole Mask anchored to Viewer's Head (Stage 0 -> Shatters in Stage 2!) ----
  _buildSkullMask() {
    this.maskRig = new THREE.Group();
    this.group.add(this.maskRig);

    const darkMat = new THREE.MeshStandardMaterial({
      color: '#090d16',
      roughness: 0.9,
      metalness: 0.1,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    this.maskMat = darkMat;

    // Two narrow eyehole rings + nose bridge + outer blackout hood creating a palpable "trapped inside a small head" tunnel!
    this.eyeholeL = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.24, 32), darkMat);
    this.eyeholeL.position.set(-0.13, 0, -0.34);
    this.eyeholeR = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.24, 32), darkMat);
    this.eyeholeR.position.set(0.13, 0, -0.34);
    this.noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.02), darkMat);
    this.noseBridge.position.set(0, 0, -0.34);
    // Outer frame panels blocking peripheral vision in "Sleep OS"
    const topBar = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.72), darkMat); topBar.position.set(0, 0.45, -0.345);
    const botBar = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.72), darkMat); botBar.position.set(0, -0.45, -0.345);
    const leftBar = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.2), darkMat); leftBar.position.set(-0.56, 0, -0.345);
    const rightBar = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.2), darkMat); rightBar.position.set(0.56, 0, -0.345);

    this.maskPieces = [this.eyeholeL, this.eyeholeR, this.noseBridge, topBar, botBar, leftBar, rightBar];
    this.maskPieces.forEach((p) => {
      p.userData.basePos = p.position.clone();
      this.maskRig.add(p);
    });

    // Translucent dark wireframe "Cranium Cage" surrounding the viewer in Stage 0
    this.craniumCage = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 20, 14),
      new THREE.MeshBasicMaterial({ color: '#475569', wireframe: true, transparent: true, opacity: 0.45 })
    );
    this.maskRig.add(this.craniumCage);
  }

  // ---- Unified Everyday Town that transforms across all 6 stages ----
  _buildUnifiedTown() {
    const assets = this.app.assets;
    this.townGroup = new THREE.Group();
    this.group.add(this.townGroup);

    this.townItems = [];
    const specs = [
      { key: 'house', a: -0.55, r: 5.4, sc: 0.34, elev: 0.2 },
      { key: 'apple_tree', a: -1.15, r: 4.2, sc: 0.85, elev: 0.0 },
      { key: 'clock_tower', a: -2.05, r: 5.8, sc: 0.34, elev: 0.35 },
      { key: 'lighthouse', a: -1.57, r: 7.2, sc: 0.36, elev: 0.5 },
      { key: 'apple_tree', a: -2.55, r: 4.4, sc: 0.8, elev: 0.1 },
      { key: 'house', a: 0.55, r: 5.6, sc: 0.34, elev: 0.25 },
      { key: 'bench', a: -0.95, r: 2.9, sc: 0.72, elev: -0.15 },
      { key: 'lamp', a: -2.15, r: 3.1, sc: 0.75, elev: -0.1 },
      { key: 'lamp', a: -1.0, r: 3.3, sc: 0.75, elev: -0.1 },
    ];
    for (const sp of specs) {
      const solid = assets.spawn(sp.key);
      solid.scale.setScalar(sp.sc);
      const ghost = assets.makeGhost(assets.spawn(sp.key), '#38bdf8', 0.42);
      ghost.scale.setScalar(sp.sc);
      ghost.visible = false;
      const wrap = new THREE.Group();
      wrap.add(solid, ghost);
      this.townGroup.add(wrap);
      this.townItems.push({ wrap, solid, ghost, ...sp });
    }

    // Friendly Fox resting near bench
    const foxAnim = assets.spawnAnimated('fox', 'Idle', 0.2);
    this.fox = foxAnim.root;
    this.fox.scale.setScalar(0.82);
    this.fox.position.set(1.55, 0, -2.5);
    this.fox.rotation.y = -0.5;
    if (foxAnim.mixer) this._mixers.push(foxAnim.mixer);
    this.townGroup.add(this.fox);

    // 3 People initially staring at you from "outside" (Stage 0) -> dissolving into quantum waves (Stage 1) -> turning back-to-back co-creators (Stage 3)!
    this.people = [];
    for (const [x, z, ry] of [[0, -3.1, 0], [-1.35, -3.4, 0.38], [1.35, -3.4, -0.38]]) {
      const p = assets.spawn('adult');
      p.position.set(x, 0, z);
      p.rotation.y = ry;
      const g = assets.makeGhost(assets.spawn('adult'), '#fbbf24', 0.45);
      g.position.set(x + 0.35, 0, z - 0.15);
      g.visible = false;
      this.townGroup.add(p, g);
      this.people.push({ solid: p, ghost: g, baseX: x, baseZ: z, baseRot: ry });
    }

    // Quantum Crack Atomic Grid + Space Flow Rings (Stage 1)
    this.crackGroup = new THREE.Group();
    this.crackRings = [];
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.2 + i * 0.75, 0.014, 10, 64).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55 })
      );
      ring.position.set(0, 0.12 + i * 0.25, -2.8);
      this.crackGroup.add(ring);
      this.crackRings.push(ring);
    }
    this.crackGroup.visible = false;
    this.townGroup.add(this.crackGroup);

    // Luminous Golden Awareness Dome (Stage 3 Noos Inversion & Stage 5 Awakened Everyday Aura!)
    this.awareDome = new THREE.Mesh(
      new THREE.SphereGeometry(4.6, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', wireframe: true, transparent: true, opacity: 0.0, side: THREE.BackSide })
    );
    this.awareDome.position.set(0, 1.56, 0.55);
    this.townGroup.add(this.awareDome);
  }

  // ---- Realistic Sculpted Pointing Finger (appears in Stage 2: Harding 0cm Screen!) ----
  _buildPointingFinger() {
    this.fingerGroup = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: '#f1c7a6', roughness: 0.52 });
    const skinShade = new THREE.MeshStandardMaterial({ color: '#e5b38c', roughness: 0.58 });
    const nailMat = new THREE.MeshStandardMaterial({ color: '#fde7d9', roughness: 0.25 });

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.034, 0.092), skin);
    const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.038, 8, 14).rotateX(Math.PI / 2), skin);
    seg1.position.set(-0.028, 0.002, 0.072);
    const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0102, 0.032, 8, 14).rotateX(Math.PI / 2), skin);
    seg2.position.set(-0.028, 0.002, 0.115);
    const seg3 = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.024, 8, 14).rotateX(Math.PI / 2), skin);
    seg3.position.set(-0.028, 0.002, 0.15);
    const nail = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.003, 0.014), nailMat);
    nail.position.set(-0.028, 0.011, 0.156);
    for (let i = 0; i < 3; i++) {
      const curl = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.034, 6, 12), skinShade);
      curl.position.set(-0.004 + i * 0.022, -0.018, 0.058 - i * 0.005);
      curl.rotation.x = 1.15;
      this.fingerGroup.add(curl);
    }
    this.fingerGroup.add(palm, seg1, seg2, seg3, nail);
    this.fingerGroup.visible = false;
    this.group.add(this.fingerGroup);

    this.screenHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.014, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.0 })
    );
    this.screenHalo.position.set(0, 1.56, -1.05);
    this.group.add(this.screenHalo);
  }

  // ---- Stage 4: Nested Earth -> Solar System -> Galaxy inside Living Golden Φ Torus Breath ----
  _buildCosmicBreath() {
    this.cosmosGroup = new THREE.Group();
    this.cosmosGroup.position.set(0, 1.5, -2.7);
    this.group.add(this.cosmosGroup);

    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 28, 20),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.55 })
    );
    const sunRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.012, 10, 64).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55 })
    );
    this.phiTorusA = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.42, 24, 64).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', wireframe: true, transparent: true, opacity: 0.42 })
    );
    this.phiTorusB = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.55, 20, 64).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.25 })
    );

    const GN = 420;
    const pts = new Float32Array(GN * 3);
    for (let i = 0; i < GN; i++) {
      const arm = i % 3;
      const r = 0.5 + (i / GN) * 2.9;
      const a = r * 1.9 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.5;
      pts[i * 3] = Math.cos(a) * r;
      pts[i * 3 + 1] = (Math.random() - 0.5) * 0.3;
      pts[i * 3 + 2] = Math.sin(a) * r;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.galPoints = new THREE.Points(gGeo, new THREE.PointsMaterial({ color: '#fef08a', size: 0.055 }));

    this.cosmosGroup.add(earth, sunRing, this.phiTorusA, this.phiTorusB, this.galPoints);
    this.cosmosGroup.visible = false;

    this.stageBadge = makeBadge('① 頭の中の私', {
      w: 1.85, h: 0.22, color: '#0f172a', fontSize: 27,
    });
    this.stageBadge.position.set(0, 2.48, -2.5);
    this.group.add(this.stageBadge);
  }

  setStage(idx, playSound = true) {
    this.stageIdx = (idx + STAGES.length) % STAGES.length;
    this.targetProg = this.stageIdx / (STAGES.length - 1);
    if (playSound) {
      const freqs = [261.6, 329.6, 392.0, 528.0, 659.2, 528.0];
      this.app.audio.chime(freqs[this.stageIdx], this.stageIdx >= 2);
    }
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 108, cutoff: 260, shimmer: 0.25, shimmerFreq: 528 });
    this.setStage(this.stageIdx, false);
    this.prog = this.targetProg;
  }

  exit() {
    this.app.env.state.inversion = 0;
    this.app.env.state.darkTarget = 0;
  }

  setSlider(v) {
    this.targetProg = THREE.MathUtils.clamp(v, 0, 1);
    this.stageIdx = Math.min(STAGES.length - 1, Math.round(this.targetProg * (STAGES.length - 1)));
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = STAGES.findIndex((s) => s.id === id.slice(4));
      if (idx >= 0) this.setStage(idx, true);
      return;
    }
    if (id === 'act:prev') { this.setStage(this.stageIdx - 1, true); return; }
    if (id === 'act:next') { this.setStage(this.stageIdx + 1, true); return; }
    if (id === 'act:veil') {
      this.setStage(this.stageIdx >= STAGES.length - 1 ? 0 : this.stageIdx + 1, true);
    }
  }

  getUIState() {
    const subTabs = STAGES.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.stageIdx }));
    const [headline, readout, label] = [
      ['「自分は頭の中にいて、小さな穴から外を見ている」。いつもの感じを、形にするとこうなります。', '頭の中の私', '壁をゆるめる'],
      ['ここまでの領域では、時間の進み方も、粒の様子も、見る立場によって変わりました。外の世界は、思ったほど固くありません。', 'ゆるんだ壁', '指を自分へ向ける'],
      ['指を自分へ向けます。そこに見えるのは顔ではなく、世界が開いている場所です。（S2の実験）', '開いた窓', '空間を裏返す'],
      ['街と空を、自分の内側へ裏返します。相手の人たちは、こちらを見る敵ではなく、同じ世界を向こうから開く人になります。', '裏返った街', 'もっと遠くから見る'],
      ['街、地球、銀河。小さなものが大きなものの中にあり、全体が息をするように動いています。', '大きな呼吸', 'いつもの街へ帰る'],
      ['同じ街、同じ友だち、同じキツネ。何も変わっていません。変わったのは、自分がどこにいると感じるか、だけです。', 'いつもの街', '最初の感じとくらべる'],
    ][this.stageIdx];

    return {
      task: this.stageIdx === 5 ? 'ゴーグルを外したら、本物の部屋でも同じように見てみる' : '急がずに、まわりを一周見てから次へ進む',
      headline, subTabs,
      detail: { mark: 'art', text: 'ここは、相対性理論、量子、ハーディングの実験、ヌース理論をつないだ、この作品の表現です。科学で確かめられた話ではなく、1つの見方として味わってください。\n科学の部分は01から05、ヌース理論の考え方と、その元になった文はS1の「くわしく」にあります。' },
      slider: { label: '頭の中の私 → いつもの街', value: this.targetProg, readout },
      actions: [
        { id: 'act:prev', label: '◀ 前へ' },
        { id: 'act:veil', label, hot: true, active: this.stageIdx >= 2 },
        { id: 'act:next', label: '次へ ▶' },
      ],
    };
  }

  update(dt, t, input) {
    for (const m of this._mixers) m.update(dt);

    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) {
      this.setSlider(this.targetProg + stickY * dt * 0.32);
    }
    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.onAction('act:veil');
        h.haptic(0.5, 35);
      }
    }

    this.prog = THREE.MathUtils.lerp(this.prog, this.targetProg, Math.min(1, dt * 4.2));
    const s = this.prog * (STAGES.length - 1); // 0.0 .. 5.0
    const headLocal = this.group.worldToLocal(input.head.clone());

    // 1) Skull Mask (solid dark tunnel at s = 0 -> cracks at s = 1 -> shatters outward & vanishes at s >= 2!)
    this.maskRig.position.copy(headLocal);
    const shatter = THREE.MathUtils.smoothstep(s, 1.4, 2.25);
    this.maskRig.visible = shatter < 0.98;
    this.maskMat.opacity = (1 - shatter) * 0.94;
    this.craniumCage.material.opacity = (1 - shatter) * 0.45;
    this.craniumCage.scale.setScalar(1 + shatter * 8);
    this.maskPieces.forEach((p, idx) => {
      const bp = p.userData.basePos;
      p.position.set(
        bp.x * (1 + shatter * 4.5),
        bp.y * (1 + shatter * 4.5),
        bp.z - shatter * (1.2 + idx * 0.15)
      );
      p.rotation.z = shatter * (idx % 2 === 0 ? 0.6 : -0.6);
    });

    // 2) Physics Cracks (s around 0.6 .. 2.0)
    const crackAmt = THREE.MathUtils.smoothstep(s, 0.4, 1.0) * (1 - THREE.MathUtils.smoothstep(s, 1.7, 2.3));
    this.crackGroup.visible = crackAmt > 0.03;
    this.crackRings.forEach((r, i) => {
      const ph = (t * 0.55 + i / 6) % 1;
      r.scale.setScalar(0.4 + ph * 1.4);
      r.material.opacity = Math.sin(ph * Math.PI) * 0.6 * crackAmt;
    });

    // 3) Realistic Pointing Finger (s around 1.7 .. 2.65)
    const fingerAmt = THREE.MathUtils.smoothstep(s, 1.65, 2.0) * (1 - THREE.MathUtils.smoothstep(s, 2.45, 2.85));
    this.fingerGroup.visible = fingerAmt > 0.04;
    if (this.fingerGroup.visible) {
      this.fingerGroup.position.set(headLocal.x + 0.028, headLocal.y - 0.015, headLocal.z - 0.36);
      this.fingerGroup.lookAt(headLocal);
    }

    // 4) True 1/r Noos Inversion (s around 2.5 .. 3.85)
    const invAmt = THREE.MathUtils.smoothstep(s, 2.45, 3.0) * (1 - THREE.MathUtils.smoothstep(s, 3.65, 4.2));
    this.app.env.state.inversion = invAmt;
    this.awareDome.material.opacity = invAmt * 0.32 + THREE.MathUtils.smoothstep(s, 4.6, 5.0) * 0.08;
    this.awareDome.rotation.y = t * 0.08;

    // 5) Cosmos Ω & Φ Breath (s around 3.5 .. 4.65)
    const cosmosAmt = THREE.MathUtils.smoothstep(s, 3.5, 4.0) * (1 - THREE.MathUtils.smoothstep(s, 4.35, 4.85));
    this.cosmosGroup.visible = cosmosAmt > 0.03;
    if (this.cosmosGroup.visible) {
      const breath = 0.5 + 0.5 * Math.sin(t * 0.9);
      this.cosmosGroup.scale.setScalar(cosmosAmt * (0.85 + breath * 0.25));
      this.phiTorusA.rotation.z = t * 0.35;
      this.phiTorusB.rotation.z = -t * 0.25;
      this.galPoints.rotation.y = t * 0.14;
    }

    // 6) Town visibility & transformation across all 6 stages
    const townFade = 1 - cosmosAmt;
    this.townGroup.visible = townFade > 0.04;
    const cx = 0, cy = 1.56, cz = 0.55;
    for (const item of this.townItems) {
      const r = THREE.MathUtils.lerp(item.r, 3.7, invAmt);
      const y = THREE.MathUtils.lerp(0, cy + Math.sin(item.elev + 0.45) * 2.2, invAmt);
      item.wrap.position.set(cx + Math.cos(item.a) * r, y, cz + Math.sin(item.a) * r);
      item.wrap.rotation.set(
        Math.sin(item.a) * invAmt * 1.4,
        -item.a + Math.PI / 2,
        -Math.cos(item.a) * invAmt * 1.4
      );
      item.solid.visible = crackAmt < 0.6;
      item.ghost.visible = crackAmt > 0.25;
    }

    // Facing people: staring at you (Stage 0) -> shimmering superposition (Stage 1) -> turning back-to-back co-creators (Stage 3) -> warm everyday presence (Stage 5)!
    for (const p of this.people) {
      p.solid.visible = crackAmt < 0.65 && cosmosAmt < 0.5;
      p.ghost.visible = crackAmt > 0.25;
      p.solid.rotation.y = p.baseRot + invAmt * Math.PI;
      p.solid.position.set(p.baseX * (1 - invAmt * 0.45), invAmt * 0.45, THREE.MathUtils.lerp(p.baseZ, -2.0, invAmt));
    }

    this.screenHalo.material.opacity = fingerAmt * 0.6 + THREE.MathUtils.smoothstep(s, 4.7, 5.0) * 0.28;
    this.app.env.state.darkTarget = Math.max(crackAmt * 0.78, cosmosAmt * 0.94);

    // Update succinct floating stage badge
    if (this.stageIdx !== this._lastBadgeIdx) {
      this._lastBadgeIdx = this.stageIdx;
      const bText = [
        '① 頭の中の私',
        '② ゆるんだ壁',
        '③ 開いた窓',
        '④ 裏返った街',
        '⑤ 大きな呼吸',
        '⑥ いつもの街',
      ][this.stageIdx];
      const dark = this.stageIdx === 1 || this.stageIdx === 4;
      this.stageBadge.userData.updateText(
        bText,
        dark ? '#fbbf24' : this.stageIdx >= 2 ? '#b45309' : '#0f172a',
        dark ? 'rgba(10,16,30,0.9)' : 'rgba(255,255,255,0.95)',
        dark ? '#fbbf24' : '#b45309'
      );
    }
  }
}
