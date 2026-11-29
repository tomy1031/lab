// js/realms/noos.js — SECRET REALM S1: ヌース理論 観察子体系 (7 Finely-Divided Embodied Screens)
// Unlocked ONLY via VR/PC debug command.
// Covers all 4 observer families with dedicated perceptual-flip screens & real-life take-home anchors:
//   1) α  空間観察子 : Peel open a solid Apple & Cup to feel dual counter-rotating spatial vortices weaving matter
//   2) ψ1-2 奥行き   : Rotate a 2m rod straight into your eyes -> 2 full meters collapse into a 0cm SINGLE DOT!
//   3) ψ3-4 表と裏   : Unfold the unseen backside (ψ4) out from behind the visible front (ψ3) of House/Apple/Fox
//   4) ψ5-6 自己他者 : Step into the Facing Person's eyes -> YOUR invisible dot stretches into a 2m horizontal beam!
//   5) ψ7-8 内外反転 : Shatter the tiny "skull cage" -> the entire town & sky unfold INSIDE your awareness sphere!
//   6) Ω  大系観察子 : Nested cosmic consciousness spheres (Village -> Earth -> Solar System -> Milky Way)
//   7) Φ  脈性観察子 : Living cosmic double-torus breath (out-breath births form; in-breath dissolves to stillness)
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SCREENS = [
  { id: 'alpha', tab: 'α 空間' },
  { id: 'psi12', tab: 'ψ1-2 奥行' },
  { id: 'psi34', tab: 'ψ3-4 表裏' },
  { id: 'psi56', tab: 'ψ5-6 自他' },
  { id: 'psi78', tab: 'ψ7-8 反転' },
  { id: 'omega', tab: 'Ω 大系' },
  { id: 'phi', tab: 'Φ 脈動' },
];

export class NoosRealm {
  constructor(app) {
    this.app = app;
    this.id = 'noos';
    this.secret = true;
    this.shortLabel = 'S1 ヌース観察子';
    this.title = 'SECRET S1 // ヌース観察子：α・ψ・Ω・Φ';
    this.group = new THREE.Group();

    this.screenIdx = 0; // 0..6
    this.val = 0.0;
    this.targetVal = 0.0;
    this.phiBreathAuto = true;
    this.omegaInside = false;
    this._mixers = [];

    this._buildAlpha();
    this._buildPsiCafe();
    this._buildPsi34();
    this._buildPsi78();
    this._buildOmega();
    this._buildPhi();
    this.setScreen(0, false);
  }

  // ---- Screen 0: α 空間観察子 (Solid Matter = Paired Spatial Vortices) ----
  _buildAlpha() {
    const assets = this.app.assets;
    this.alphaGroup = new THREE.Group();
    this.group.add(this.alphaGroup);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.75, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5 })
    );
    plinth.position.set(0, 0.07, -2.1);
    this.alphaGroup.add(plinth);

    this.alphaApple = assets.spawn('apple');
    this.alphaApple.scale.setScalar(1.05);
    this.alphaApple.position.set(0, 0.14, -2.1);
    this.alphaGroup.add(this.alphaApple);

    this.alphaCup = assets.spawn('cup');
    this.alphaCup.scale.setScalar(1.4);
    this.alphaCup.position.set(1.05, 0.14, -2.25);
    this.alphaGroup.add(this.alphaCup);

    // Dual counter-rotating α spatial vortices (positive/negative twist weaving physical matter)
    this.alphaVortex = new THREE.Group();
    this.alphaVortex.position.set(0, 1.08, -2.1);
    this.alphaGroup.add(this.alphaVortex);

    this.alphaLoopsA = new THREE.Group();
    this.alphaLoopsB = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const rA = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.016, 12, 48),
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.85 })
      );
      rA.rotation.set(a, a * 0.7, 0);
      this.alphaLoopsA.add(rA);

      const rB = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.014, 12, 48),
        new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.85 })
      );
      rB.rotation.set(-a, a * 1.1, Math.PI / 4);
      this.alphaLoopsB.add(rB);
    }
    this.alphaCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true })
    );
    this.alphaVortex.add(this.alphaLoopsA, this.alphaLoopsB, this.alphaCore);

    this.alphaBadge = makeBadge('α 空間観察子：モノは「空間の渦の結び目」', {
      w: 1.48, h: 0.22, color: '#0284c7', fontSize: 30,
    });
    this.alphaBadge.position.set(0, 2.28, -2.1);
    this.alphaGroup.add(this.alphaBadge);
  }

  // ---- Screens 1 & 3: ψ1-2 (奥行きは0cmの点) & ψ5-6 (自己と他者の反転) ----
  _buildPsiCafe() {
    const assets = this.app.assets;
    this.psiCafeRoot = new THREE.Group();
    this.group.add(this.psiCafeRoot);

    this.cafeStage = new THREE.Group();
    this.psiCafeRoot.add(this.cafeStage);

    const table = assets.spawn('table');
    table.scale.setScalar(1.05);
    table.position.set(0, 0, -1.7);
    const cup = assets.spawn('cup');
    cup.scale.setScalar(1.35);
    cup.position.set(0, 0.83, -1.7);
    this.cafeStage.add(table, cup);

    this.otherPerson = assets.spawn('adult');
    this.otherPerson.position.set(0, 0, -3.4);
    this.cafeStage.add(this.otherPerson);

    this.selfAvatar = assets.spawn('child');
    this.selfAvatar.scale.setScalar(1.15);
    this.selfAvatar.position.set(0, 0, 0.15);
    this.selfAvatar.rotation.y = Math.PI;
    this.selfAvatar.visible = false;
    this.cafeStage.add(this.selfAvatar);

    const tree = assets.spawn('apple_tree');
    tree.scale.setScalar(0.75);
    tree.position.set(-2.6, 0, -5.2);
    const house = assets.spawn('house');
    house.scale.setScalar(0.38);
    house.position.set(3.2, 0, -6.5);
    house.rotation.y = -0.5;
    const lh = assets.spawn('lighthouse');
    lh.scale.setScalar(0.38);
    lh.position.set(0, 0, -14.0);
    this.cafeStage.add(tree, house, lh);

    // The 2m Depth Rod at exact eye level (y = 1.54)
    this.rodGroup = new THREE.Group();
    this.rodGroup.position.set(0, 1.54, -1.7);
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 2.0, 16).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706' })
    );
    const capGeo = new THREE.SphereGeometry(0.065, 16, 12);
    const capL = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: '#0284c7' }));
    capL.position.x = -1.0;
    const capR = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: '#dc2626' }));
    capR.position.x = 1.0;
    this.rodGroup.add(bar, capL, capR);
    this.cafeStage.add(this.rodGroup);

    this.rodBadge = makeBadge('ψ1-2：横に向けると 2m の長さが見える', {
      w: 1.48, h: 0.22, color: '#0284c7', fontSize: 30,
    });
    this.rodBadge.position.set(0, 2.15, -1.7);
    this.cafeStage.add(this.rodBadge);
  }

  // ---- Screen 2: ψ3-4 モノの表と裏 (Seen Front vs Assumed Invisible Backside) ----
  _buildPsi34() {
    const assets = this.app.assets;
    this.psi34Group = new THREE.Group();
    this.group.add(this.psi34Group);

    // Real House + Golden Apple + Red Fox whose "unseen back (ψ4)" splits & peels out from behind!
    this.frontGroup = new THREE.Group();
    this.backGhostGroup = new THREE.Group();
    this.psi34Group.add(this.frontGroup, this.backGhostGroup);

    const buildPair = (key, scale, pos, rotY = 0) => {
      const f = assets.spawn(key);
      f.scale.setScalar(scale);
      f.position.set(...pos);
      f.rotation.y = rotY;
      this.frontGroup.add(f);

      const b = assets.makeGhost(assets.spawn(key), '#f59e0b', 0.58);
      b.scale.setScalar(scale);
      b.position.set(...pos);
      b.rotation.y = rotY + Math.PI; // rotated 180° to expose the hidden backside!
      this.backGhostGroup.add(b);
    };

    buildPair('apple', 0.9, [0, 0.15, -2.0], 0);
    buildPair('fox', 0.85, [-1.45, 0, -2.5], 0.35);
    buildPair('house', 0.28, [1.55, 0, -3.2], -0.45);

    this.frontBadge = makeBadge('ψ3 いま見えている「表」', { w: 0.98, h: 0.19, color: '#0284c7', fontSize: 30 });
    this.frontBadge.position.set(-0.95, 2.05, -2.1);
    this.backBadge = makeBadge('ψ4 脳が補っている「見えない裏」', { w: 1.25, h: 0.19, color: '#d97706', fontSize: 28 });
    this.backBadge.position.set(0.95, 2.05, -2.1);
    this.psi34Group.add(this.frontBadge, this.backBadge);
  }

  // ---- Screen 4: ψ7-8 内と外の反転 (Dissolving the Skull Cage -> World Inside Awareness) ----
  _buildPsi78() {
    const assets = this.app.assets;
    this.psi78Group = new THREE.Group();
    this.group.add(this.psi78Group);

    this.skullCage = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#475569', wireframe: true, transparent: true, opacity: 0.42 })
    );
    this.skullCage.position.set(0, 1.56, 0.35);
    this.psi78Group.add(this.skullCage);

    this.invItems = [];
    const keys = ['house', 'apple_tree', 'lamp', 'bench', 'clock_tower', 'sapling'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const key = keys[i % keys.length];
      const m = assets.spawn(key);
      const baseScale = key === 'house' ? 0.22 : key === 'clock_tower' ? 0.18 : 0.45;
      m.scale.setScalar(baseScale);
      this.psi78Group.add(m);
      this.invItems.push({ mesh: m, a, baseScale });
    }

    this.awareSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', wireframe: true, transparent: true, opacity: 0.25 })
    );
    this.awareSphere.position.set(0, 1.5, -1.7);
    this.psi78Group.add(this.awareSphere);

    this.psi78Badge = makeBadge('ψ7-8：頭の中の檻が溶け、街まるごとが内側になる', {
      w: 1.56, h: 0.22, color: '#b45309', fontSize: 28,
    });
    this.psi78Badge.position.set(0, 2.38, -2.4);
    this.psi78Group.add(this.psi78Badge);
  }

  // ---- Screen 5: Ω 大系観察子 (Nested Solar System & Galaxy Consciousness Spheres) ----
  _buildOmega() {
    const assets = this.app.assets;
    this.omegaGroup = new THREE.Group();
    this.omegaGroup.position.set(0, 1.45, -3.2);
    this.group.add(this.omegaGroup);

    // Core miniature village at the heart of Ω
    this.omegaVillage = new THREE.Group();
    const vh = assets.spawn('house'); vh.scale.setScalar(0.11); vh.position.set(-0.22, -0.05, 0);
    const vt = assets.spawn('apple_tree'); vt.scale.setScalar(0.18); vt.position.set(0.22, -0.05, 0.1);
    const vl = assets.spawn('lighthouse'); vl.scale.setScalar(0.08); vl.position.set(0, -0.05, -0.2);
    this.omegaVillage.add(vh, vt, vl);
    this.omegaGroup.add(this.omegaVillage);

    // Layer 1: Blue Earth Sphere (Ω1)
    this.omegaEarth = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 28, 20),
      new THREE.MeshBasicMaterial({ color: '#0284c7', wireframe: true, transparent: true, opacity: 0.32 })
    );
    this.omegaGroup.add(this.omegaEarth);

    // Layer 2: Solar System Orbits & Golden Sun (Ω2)
    this.omegaSolar = new THREE.Group();
    this.omegaSun = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 24, 18),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    this.omegaSolar.add(this.omegaSun);
    this.omegaPlanets = [];
    for (let i = 0; i < 4; i++) {
      const r = 0.72 + i * 0.42;
      const orbit = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.008, 8, 64).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45 })
      );
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.065 + (i === 2 ? 0.04 : 0), 16, 12),
        new THREE.MeshStandardMaterial({ color: ['#94a3b8', '#f59e0b', '#38bdf8', '#ef4444'][i], roughness: 0.4 })
      );
      this.omegaSolar.add(orbit, p);
      this.omegaPlanets.push({ mesh: p, r, spd: 1.5 / (i + 1), a: i * 1.6 });
    }
    this.omegaGroup.add(this.omegaSolar);

    // Layer 3: Milky Way Spiral Galaxy Field (Ω3)
    const GN = 420;
    const gPos = new Float32Array(GN * 3);
    for (let i = 0; i < GN; i++) {
      const arm = i % 3;
      const rad = 0.5 + (i / GN) * 2.8;
      const ang = rad * 1.9 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.45;
      gPos[i * 3] = Math.cos(ang) * rad;
      gPos[i * 3 + 1] = (Math.random() - 0.5) * 0.28;
      gPos[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    this.omegaGalaxy = new THREE.Points(
      gGeo,
      new THREE.PointsMaterial({ color: '#fef08a', size: 0.055, transparent: true, opacity: 0.85 })
    );
    this.omegaGroup.add(this.omegaGalaxy);

    this.omegaBadge = makeBadge('Ω 大系観察子：街 → 地球 → 太陽系 → 銀河の入れ子', {
      w: 1.65, h: 0.22, color: '#38bdf8', bg: 'rgba(10,16,30,0.88)', border: '#38bdf8', fontSize: 28,
    });
    this.omegaBadge.position.set(0, 1.85, 0);
    this.omegaGroup.add(this.omegaBadge);
  }

  // ---- Screen 6: Φ 脈性観察子 (Living Cosmic Double-Torus Breath) ----
  _buildPhi() {
    const assets = this.app.assets;
    this.phiGroup = new THREE.Group();
    this.phiGroup.position.set(0, 1.48, -2.5);
    this.group.add(this.phiGroup);

    // Luminous breathing double-torus shells (Exhale = Expansion of Universe, Inhale = Return to Stillness)
    this.phiTorusOuter = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.42, 24, 64),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.35 })
    );
    this.phiTorusOuter.rotation.x = Math.PI / 2;
    this.phiTorusInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.26, 20, 48),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', wireframe: true, transparent: true, opacity: 0.5 })
    );
    this.phiTorusInner.rotation.x = Math.PI / 2;
    this.phiCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 24, 18),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    this.phiGroup.add(this.phiTorusOuter, this.phiTorusInner, this.phiCore);

    // Everyday forms (Golden Apple + Stars) blooming outward on exhale and dissolving into stillness on inhale
    this.phiBlooms = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const m = i % 2 === 0 ? assets.spawn('apple') : new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      if (i % 2 === 0) m.scale.setScalar(0.35);
      this.phiGroup.add(m);
      this.phiBlooms.push({ mesh: m, a });
    }

    this.phiBadge = makeBadge('Φ 脈性観察子：宇宙は毎瞬「生まれては還る」呼吸', {
      w: 1.62, h: 0.22, color: '#fbbf24', bg: 'rgba(10,16,30,0.88)', border: '#fbbf24', fontSize: 28,
    });
    this.phiBadge.position.set(0, 1.15, 0);
    this.phiGroup.add(this.phiBadge);
  }

  setScreen(idx, playSound = true) {
    this.screenIdx = (idx + SCREENS.length) % SCREENS.length;
    const id = SCREENS[this.screenIdx].id;

    this.alphaGroup.visible = id === 'alpha';
    this.psiCafeRoot.visible = id === 'psi12' || id === 'psi56';
    this.psi34Group.visible = id === 'psi34';
    this.psi78Group.visible = id === 'psi78';
    this.omegaGroup.visible = id === 'omega';
    this.phiGroup.visible = id === 'phi';

    this.cafeStage.position.set(0, 0, 0);
    this.cafeStage.rotation.set(0, 0, 0);
    this.selfAvatar.visible = false;
    this.rodBadge.rotation.y = 0;
    this.app.env.state.inversion = 0;

    // Default intuitive starting position per screen
    this.targetVal = id === 'phi' ? 0.5 : 0.0;
    this.val = this.targetVal;
    if (playSound) this.app.audio.chime(440 + this.screenIdx * 55, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 108, cutoff: 260, shimmer: 0.25, shimmerFreq: 528 });
    this.setScreen(this.screenIdx, false);
  }

  exit() {
    this.app.env.state.inversion = 0;
    this.app.env.state.darkTarget = 0;
  }

  setSlider(v) {
    this.targetVal = THREE.MathUtils.clamp(v, 0, 1);
    if (SCREENS[this.screenIdx].id === 'phi') this.phiBreathAuto = false;
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = SCREENS.findIndex((s) => s.id === id.slice(4));
      if (idx >= 0) this.setScreen(idx, true);
      return;
    }
    if (id === 'act:prev') { this.setScreen(this.screenIdx - 1, true); return; }
    if (id === 'act:next') { this.setScreen(this.screenIdx + 1, true); return; }
    if (id === 'act:flip') {
      const cur = SCREENS[this.screenIdx].id;
      if (cur === 'phi') {
        this.phiBreathAuto = !this.phiBreathAuto;
      } else if (cur === 'omega' && this.targetVal > 0.5) {
        this.omegaInside = !this.omegaInside;
      } else {
        this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
      }
      this.app.audio.chime(this.targetVal > 0.5 ? 784 : 528, true);
    }
  }

  getUIState() {
    const id = SCREENS[this.screenIdx].id;
    const k = this.val;
    const subTabs = SCREENS.map((s, i) => ({
      id: `sub:${s.id}`,
      label: s.tab,
      active: i === this.screenIdx,
    }));

    let headline = '';
    let slider = { label: '体感', value: this.targetVal, readout: '' };
    let flipLabel = '✦ 反転する';
    let flipActive = k > 0.5;

    if (id === 'alpha') {
      headline = k > 0.55
        ? '【α 空間観察子】硬いモノの殻を脱ぐと、正反対に回る「空間の渦の結び目」だった'
        : '【α 空間観察子】目の前のリンゴとカップの中身（空間の渦）を透かしてみよう';
      slider = { label: 'モノの表面 ↔ 空間の渦', value: this.targetVal, readout: k > 0.55 ? 'α 渦構造' : '日常のモノ' };
      flipLabel = k > 0.5 ? '🍎 日常のモノへ戻す' : '🌀 空間の渦を透かす！';
    } else if (id === 'psi12') {
      headline = k > 0.78
        ? '【ψ1-2】現実でもペンを目に向けてみて—「奥行き」は横幅と違い、0cmの1点に消える！'
        : '【ψ1-2】横に向けると2mある棒を、自分の目の方向（奥行き）へ向けてみよう';
      slider = { label: '横幅 2m ↔ 奥行き', value: this.targetVal, readout: k > 0.8 ? '0cm の1点！' : '横幅 2.0m' };
      flipLabel = k > 0.5 ? '↔ 横（幅）へ戻す' : '● 自分に向ける（点に消える）';
    } else if (id === 'psi34') {
      headline = k > 0.55
        ? '【ψ3-4】現実でも「表」と「裏」は同時に見えない—立体は見える表と見えない裏の合体！'
        : '【ψ3-4】今見えている「表」の裏側に隠れた「見えない裏側」を剥がして並べてみよう';
      slider = { label: '表だけ ↔ 裏側をひらく', value: this.targetVal, readout: k > 0.55 ? '表と裏が分離！' : '1つのモノ' };
      flipLabel = k > 0.5 ? '◀ 1つに重ねる' : '🌓 裏側(ψ4)をひらく！';
    } else if (id === 'psi56') {
      headline = k > 0.65
        ? '【ψ5-6】現実で人と向かい合うとき「私には点だった奥行きが、相手には横の線に見える」'
        : '【ψ5-6】あなたの見えない奥行きを、横と「相手の目」から覗き込んでみよう';
      slider = { label: '自分の目 ↔ 相手の目', value: this.targetVal, readout: k > 0.75 ? '相手の目' : k > 0.3 ? '横から見る' : '自分の目' };
      flipLabel = k > 0.5 ? '⇄ 自分の目へ戻る' : '⇄ 相手の目へ入る！';
    } else if (id === 'psi78') {
      headline = k > 0.65
        ? '【ψ7-8】「街の中に小さな頭がある」のではなく、見えている街と空まるごとがあなたの内側！'
        : '【ψ7-8】「頭の中に意識が閉じ込められている」という思い込みの檻を裏返してみよう';
      slider = { label: '頭の中の私 ↔ 街が私の内側', value: this.targetVal, readout: k > 0.65 ? '内外反転！' : '頭の中の檻' };
      flipLabel = k > 0.5 ? '🌐 頭の中へ戻る' : '🌐 内と外を裏返す！';
    } else if (id === 'omega') {
      headline = k > 0.72
        ? '【Ω 大系観察子】街→地球→太陽系→銀河まで、すべて同じ「包む意識の入れ子」になっている'
        : '【Ω 大系観察子】小さな街から地球・太陽系・銀河へと、宇宙の入れ子構造を広げてみよう';
      slider = {
        label: '街 → 地球 → 太陽系 → 銀河',
        value: this.targetVal,
        readout: k < 0.25 ? '日常の街' : k < 0.55 ? 'Ω1 地球' : k < 0.8 ? 'Ω2 太陽系' : 'Ω3 銀河大系',
      };
      flipLabel = k > 0.5 ? (this.omegaInside ? '🌌 外から宇宙を見る' : '🌌 宇宙の内側へ入る') : '🌌 銀河まで広げる！';
      flipActive = k > 0.5;
    } else {
      headline = '【Φ 脈性観察子】世界は静止画ではなく、毎瞬「生まれては静寂へ還る」宇宙の呼吸そのもの';
      slider = {
        label: '静寂（吸う） ↔ 展開（吐く）',
        value: this.phiBreathAuto ? (0.5 + 0.5 * Math.sin(this.app.t * 0.9)) : this.targetVal,
        readout: this.phiBreathAuto ? '呼吸に連動中' : (k > 0.5 ? '吐く（展開）' : '吸う（静寂）'),
      };
      flipLabel = this.phiBreathAuto ? '⏸ 手動で呼吸する' : '🌊 自動の脈動へ戻す';
      flipActive = this.phiBreathAuto;
    }

    return {
      headline,
      subTabs,
      slider,
      actions: [
        { id: 'act:prev', label: '◀ 前の観察子' },
        { id: 'act:flip', label: flipLabel, hot: true, active: flipActive },
        { id: 'act:next', label: '次の観察子 ▶' },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) {
      this.targetVal = THREE.MathUtils.clamp(this.targetVal + stickY * dt * 0.48, 0, 1);
      if (SCREENS[this.screenIdx].id === 'phi') this.phiBreathAuto = false;
    }

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.onAction('act:flip');
        h.haptic(0.45, 30);
      }
    }

    this.val = THREE.MathUtils.lerp(this.val, this.targetVal, Math.min(1, dt * 4.5));
    const k = this.val;
    const id = SCREENS[this.screenIdx].id;

    // Dark cosmic atmosphere for Ω & Φ, crisp Construct space for α & ψ
    this.app.env.state.darkTarget = (id === 'omega' || id === 'phi') ? 0.92 : (id === 'alpha' ? k * 0.55 : 0.0);

    if (id === 'alpha') {
      const solidScale = Math.max(0.01, 1 - k * 0.82);
      this.alphaApple.scale.setScalar(1.05 * solidScale);
      this.alphaApple.rotation.y = t * 0.45;
      this.alphaCup.scale.setScalar(1.4 * solidScale);
      this.alphaVortex.scale.setScalar(0.15 + k * 1.15);
      this.alphaLoopsA.rotation.y = t * (0.8 + k * 1.8);
      this.alphaLoopsA.rotation.x = t * 0.5;
      this.alphaLoopsB.rotation.y = -t * (0.9 + k * 2.1);
      this.alphaLoopsB.rotation.z = -t * 0.6;
      this.alphaCore.rotation.set(t * 1.2, t * 1.6, 0);
    } else if (id === 'psi12') {
      this.rodGroup.rotation.y = k * (Math.PI / 2);
      const isDot = k > 0.82;
      if (isDot !== this._lastDot) {
        this._lastDot = isDot;
        this.rodBadge.userData.updateText(
          isDot ? 'ψ1-2：奥行き＝長さゼロの「1点」に潰れた！' : 'ψ1-2：横に向けると 2m の長さが見える',
          isDot ? '#dc2626' : '#0284c7'
        );
      }
    } else if (id === 'psi34') {
      this.frontGroup.position.x = -k * 0.72;
      this.backGhostGroup.position.x = k * 0.92;
      this.backGhostGroup.position.z = k * 0.35;
      this.backGhostGroup.visible = k > 0.04;
      this.backBadge.visible = k > 0.15;
    } else if (id === 'psi56') {
      this.rodGroup.rotation.y = Math.PI / 2;
      const ang = k * (Math.PI * 0.65);
      const pivotZ = -1.7;
      this.cafeStage.position.set(-Math.sin(ang) * pivotZ, 0, pivotZ - Math.cos(ang) * pivotZ);
      this.cafeStage.rotation.y = ang;
      this.selfAvatar.visible = k > 0.15;
      this.rodBadge.rotation.y = -ang;
      this.rodBadge.userData.updateText('ψ5-6：あなたには点だった奥行きが、相手からは2mの線！', '#b45309');
    } else if (id === 'psi78') {
      this.app.env.state.inversion = k;
      this.skullCage.scale.setScalar(1 + k * 8);
      this.skullCage.material.opacity = (1 - k) * 0.42;
      this.awareSphere.scale.setScalar(0.25 + k * 6.5);
      this.awareSphere.rotation.y = t * 0.15;
      for (const item of this.invItems) {
        const r = THREE.MathUtils.lerp(6.2, 2.6, k);
        const yCurve = k * 1.45 * (1 + Math.sin(item.a * 2) * 0.3);
        item.mesh.position.set(Math.cos(item.a) * r, yCurve, -1.7 + Math.sin(item.a) * r);
        item.mesh.rotation.z = -Math.cos(item.a) * k * 0.45;
        item.mesh.rotation.x = Math.sin(item.a) * k * 0.45;
      }
    } else if (id === 'omega') {
      const zPos = this.omegaInside ? -1.4 : -3.2;
      this.omegaGroup.position.z = THREE.MathUtils.lerp(this.omegaGroup.position.z, zPos, Math.min(1, dt * 4));
      this.omegaVillage.scale.setScalar(Math.max(0.22, 1.35 - k * 1.05));
      this.omegaEarth.visible = k > 0.12;
      this.omegaEarth.scale.setScalar(0.4 + Math.min(1, k * 2.2) * 0.85);
      this.omegaEarth.rotation.y = t * 0.25;
      this.omegaSolar.visible = k > 0.32;
      this.omegaSolar.scale.setScalar(THREE.MathUtils.smoothstep(k, 0.32, 0.72));
      for (const p of this.omegaPlanets) {
        const ang = t * p.spd + p.a;
        p.mesh.position.set(Math.cos(ang) * p.r, 0, Math.sin(ang) * p.r);
      }
      this.omegaGalaxy.visible = k > 0.6;
      this.omegaGalaxy.scale.setScalar(THREE.MathUtils.smoothstep(k, 0.6, 1.0) * 1.15);
      this.omegaGalaxy.rotation.y = t * 0.18;
    } else if (id === 'phi') {
      const breath = this.phiBreathAuto ? (0.5 + 0.5 * Math.sin(t * 0.9)) : k;
      const sc = 0.28 + breath * 1.18;
      this.phiTorusOuter.scale.setScalar(sc);
      this.phiTorusOuter.rotation.z = t * 0.35;
      this.phiTorusInner.scale.setScalar(0.35 + (1 - breath * 0.45) * 0.95);
      this.phiTorusInner.rotation.z = -t * 0.55;
      this.phiCore.scale.setScalar(0.75 + (1 - breath) * 0.9);
      for (const b of this.phiBlooms) {
        const r = 0.25 + breath * 1.65;
        const ang = b.a + t * 0.4;
        b.mesh.position.set(Math.cos(ang) * r, Math.sin(ang * 2 + t) * 0.25 * breath, Math.sin(ang) * r);
        b.mesh.scale.setScalar(Math.max(0.01, breath * 0.45));
      }
    }
  }
}
