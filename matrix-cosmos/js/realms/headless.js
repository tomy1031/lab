// js/realms/headless.js — SECRET REALM S2: ダグラス・E・ハーディング「頭がない」5大体感実験
// Unlocked ONLY via VR/PC debug command.
// 5 authentic, classic experiments from Douglas E. Harding's "The Headless Way" with real-life take-home anchors:
//   1) ① 指差し実験     : Point at Tree/Fox -> 2m Mirror -> Chest -> 180° back into YOUR OWN EYES (0cm open sky!)
//   2) ② 紙の筒の実験   : Face-to-No-Face Paper Tube across Cafe Table (face at far end, empty window at 0cm!)
//   3) ③ 鏡の実験       : Compare your small framed "face" 2m away inside glass vs your vast 0cm headless space here!
//   4) ④ 層のズーム     : Harding's iconic Onion Layers (0cm Empty -> 2m Human -> 50m Town -> Earth -> Milky Way!)
//   5) ⑤ 単一の窓       : Glasses frame dissolves into ONE wide borderless window (never two tiny eyeballs!)
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const EXPERIMENTS = [
  { id: 'point', tab: '① 指差し' },
  { id: 'tube', tab: '② 紙の筒' },
  { id: 'mirror', tab: '③ 鏡の距離' },
  { id: 'layers', tab: '④ 層のズーム' },
  { id: 'window', tab: '⑤ 単一の窓' },
];

export class HeadlessRealm {
  constructor(app) {
    this.app = app;
    this.id = 'headless';
    this.secret = true;
    this.shortLabel = 'S2 頭がない';
    this.title = 'SECRET S2 // ダグラス・ハーディング：5つの体感実験';
    this.group = new THREE.Group();

    this.expIdx = 0; // 0..4
    this.val = 0.0;
    this.targetVal = 0.0;
    this._mixers = [];

    this._buildTerraceWorld();
    this._buildHeadlessBody();
    this._buildMirror();
    this._buildPointingHand();
    this._buildPaperTube();
    this._buildLayersZoom();
    this._buildSingleWindow();
    this.setExperiment(0, false);
  }

  _buildTerraceWorld() {
    const assets = this.app.assets;
    this.terraceGroup = new THREE.Group();
    this.group.add(this.terraceGroup);

    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5, 4.7, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.75 })
    );
    stone.position.y = -0.03;
    this.terraceGroup.add(stone);

    const mtnMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, flatShading: true });
    for (const pk of [[-12, -24, 9.5, 11.5], [-3, -26, 10.5, 13.8], [6, -25, 9.8, 12.2], [14, -22, 8.5, 9.6]]) {
      const [x, z, r, h] = pk;
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mtnMat);
      m.position.set(x, h * 0.42, z);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.355, h * 0.34, 6), snowMat);
      cap.position.set(x, h * 0.755, z);
      this.terraceGroup.add(m, cap);
    }

    const treeL = assets.spawn('apple_tree');
    treeL.scale.setScalar(0.85);
    treeL.position.set(-2.9, 0, -4.4);
    const treeR = assets.spawn('apple_tree');
    treeR.scale.setScalar(0.95);
    treeR.position.set(2.5, 0, -4.0);
    const bench = assets.spawn('bench');
    bench.scale.setScalar(0.75);
    bench.position.set(2.2, 0, -2.8);
    bench.rotation.y = -0.65;

    const foxAnim = assets.spawnAnimated('fox', 'Idle', 0.2);
    foxAnim.root.scale.setScalar(0.85);
    foxAnim.root.position.set(1.55, 0, -3.1);
    foxAnim.root.rotation.y = -0.5;
    if (foxAnim.mixer) this._mixers.push(foxAnim.mixer);

    this.terraceGroup.add(treeL, treeR, bench, foxAnim.root);
  }

  // First-person headless body directly beneath your viewpoint
  _buildHeadlessBody() {
    this.bodyGroup = new THREE.Group();
    const jacketMat = new THREE.MeshStandardMaterial({ color: '#d6c7b2', roughness: 0.75 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 });

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.56, 20), jacketMat);
    chest.position.set(0, -0.56, 0.05);
    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.36, 8, 16).rotateZ(Math.PI / 2), jacketMat);
    shoulders.position.set(0, -0.33, 0.05);
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.72, 12), pantsMat);
    legL.position.set(-0.09, -1.18, 0.05);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.72, 12), pantsMat);
    legR.position.set(0.09, -1.18, 0.05);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.008, 10, 36).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706' })
    );
    collar.position.set(0, -0.22, 0.05);

    this.bodyGroup.add(chest, shoulders, legL, legR, collar);
    this.group.add(this.bodyGroup);
  }

  // Standing Dressing Mirror (shared by Exp ① & Exp ③)
  _buildMirror() {
    const assets = this.app.assets;
    this.mirrorGroup = new THREE.Group();
    this.mirrorGroup.position.set(-1.85, 0, -2.05);
    this.mirrorGroup.rotation.y = 0.62;

    const mirror = assets.spawn('mirror');
    mirror.scale.setScalar(1.18);
    const refl = assets.spawn('adult');
    refl.scale.set(0.84, 0.84, 0.14);
    refl.position.set(0, 0.08, 0.055);

    this.mirrorBadge = makeBadge('鏡の顔（2m向こうにあるだけ）', { w: 1.15, h: 0.2, color: '#0284c7', fontSize: 30 });
    this.mirrorBadge.position.set(0, 2.16, 0.06);

    // Distance tape stretching from Mirror back toward viewer (visible in Exp ③!)
    this.mirrorTape = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.012, 2.0),
      new THREE.MeshBasicMaterial({ color: '#d97706' })
    );
    this.mirrorTape.position.set(0, 1.48, 1.05);
    this.mirrorTape.visible = false;

    this.mirrorGroup.add(mirror, refl, this.mirrorBadge, this.mirrorTape);
    this.group.add(this.mirrorGroup);
  }

  // ---- Experiment 1: 4-Stop Pointing Hand ----
  _buildPointingHand() {
    this.pointGroup = new THREE.Group();
    this.group.add(this.pointGroup);

    this.handRig = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: '#f3dcc4', roughness: 0.45 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.6 });
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.09, 16).rotateX(Math.PI / 2), cuffMat);
    cuff.position.z = -0.07;
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.045, 0.095), skinMat);
    const indexFinger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.13, 14).rotateX(Math.PI / 2), skinMat);
    indexFinger.position.set(-0.02, 0.008, 0.1);
    const tipDot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), new THREE.MeshBasicMaterial({ color: '#d97706' }));
    tipDot.position.set(-0.02, 0.008, 0.175);

    const ray = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.02, 0.008, 0.18), new THREE.Vector3(-0.02, 0.008, 1.55)]),
      new THREE.LineBasicMaterial({ color: '#d97706', transparent: true, opacity: 0.85 })
    );
    this.handRig.add(cuff, palm, indexFinger, tipDot, ray);
    this.pointGroup.add(this.handRig);

    this.openHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.016, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.0 })
    );
    this.openHalo.position.set(0, 1.54, -1.05);
    this.pointGroup.add(this.openHalo);
  }

  // ---- Experiment 2: Face-to-No-Face Paper Tube ----
  _buildPaperTube() {
    const assets = this.app.assets;
    this.tubeGroup = new THREE.Group();
    this.group.add(this.tubeGroup);

    const table = assets.spawn('table');
    table.position.set(0, 0, -1.35);
    const person = assets.spawn('adult');
    person.position.set(0, 0, -2.05);
    this.tubeGroup.add(table, person);

    this.tubeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 1.38, 36, 1, true).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#fffbeb', roughness: 0.7, side: THREE.DoubleSide, transparent: true, opacity: 0.94 })
    );
    this.tubeMesh.position.set(0, 1.54, -1.1);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.01, 10, 48), new THREE.MeshBasicMaterial({ color: '#d97706' }));
    rim.position.z = 0.69;
    this.tubeMesh.add(rim);
    this.tubeGroup.add(this.tubeMesh);

    const badge = makeBadge('向こう端に「相手の顔」、こちら端(0cm)は空っぽの窓', {
      w: 1.52, h: 0.2, color: '#b45309', fontSize: 28,
    });
    badge.position.set(0, 2.28, -2.05);
    this.tubeGroup.add(badge);
  }

  // ---- Experiment 4: Harding's Nested Onion Layers (0cm Empty -> 2m Human -> 50m Town -> Earth -> Galaxy) ----
  _buildLayersZoom() {
    const assets = this.app.assets;
    this.layersGroup = new THREE.Group();
    this.layersGroup.position.set(0, 1.5, -2.6);
    this.group.add(this.layersGroup);

    // Layer 0 (0cm): Pure Openness Ring (empty center!)
    this.layerOpen = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.016, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    this.layersGroup.add(this.layerOpen);

    // Layer 1 (2m): Human figure
    this.layerHuman = assets.spawn('adult');
    this.layerHuman.scale.setScalar(0.82);
    this.layerHuman.position.set(0, -0.85, 0);
    this.layersGroup.add(this.layerHuman);

    // Layer 2 (50m): Town cluster
    this.layerTown = new THREE.Group();
    const h = assets.spawn('house'); h.scale.setScalar(0.18); h.position.set(-0.55, -0.35, 0);
    const t = assets.spawn('apple_tree'); t.scale.setScalar(0.3); t.position.set(0.55, -0.35, 0.1);
    const l = assets.spawn('lighthouse'); l.scale.setScalar(0.14); l.position.set(0, -0.35, -0.35);
    this.layerTown.add(h, t, l);
    this.layersGroup.add(this.layerTown);

    // Layer 3 (10,000km): Blue Earth
    this.layerEarth = new THREE.Group();
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 32, 24),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.55 })
    );
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 24, 18),
      new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.25 })
    );
    this.layerEarth.add(earth, clouds);
    this.layersGroup.add(this.layerEarth);

    // Layer 4 (100,000 ly): Spiral Galaxy
    const N = 360;
    const pts = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const arm = i % 2;
      const r = 0.2 + (i / N) * 1.65;
      const a = r * 2.6 + arm * Math.PI + (Math.random() - 0.5) * 0.5;
      pts[i * 3] = Math.cos(a) * r;
      pts[i * 3 + 1] = (Math.random() - 0.5) * 0.22;
      pts[i * 3 + 2] = Math.sin(a) * r;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.layerGalaxy = new THREE.Points(gGeo, new THREE.PointsMaterial({ color: '#fef08a', size: 0.055 }));
    this.layersGroup.add(this.layerGalaxy);

    this.layerBadge = makeBadge('距離 0cm：境界のない「空っぽの広さ」', {
      w: 1.55, h: 0.22, color: '#b45309', fontSize: 30,
    });
    this.layerBadge.position.set(0, 1.32, 0);
    this.layersGroup.add(this.layerBadge);
  }

  // ---- Experiment 5: Single Eye / Glasses-to-One-Window ----
  _buildSingleWindow() {
    this.windowGroup = new THREE.Group();
    this.group.add(this.windowGroup);

    // Giant pair of glasses hovering in front of viewer that morph into ONE single borderless window!
    this.glassesRig = new THREE.Group();
    this.glassesRig.position.set(0, 1.55, -0.72);
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.4, transparent: true, opacity: 0.92 });
    this.lensL = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 12, 48), frameMat);
    this.lensL.position.x = -0.23;
    this.lensR = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 12, 48), frameMat);
    this.lensR.position.x = 0.23;
    this.bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.02), frameMat);

    this.singleWindowRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.016, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.0 })
    );
    this.glassesRig.add(this.lensL, this.lensR, this.bridge, this.singleWindowRim);
    this.windowGroup.add(this.glassesRig);
  }

  setExperiment(idx, playSound = true) {
    this.expIdx = (idx + EXPERIMENTS.length) % EXPERIMENTS.length;
    const id = EXPERIMENTS[this.expIdx].id;

    this.terraceGroup.visible = id !== 'layers';
    this.mirrorGroup.visible = id === 'point' || id === 'mirror';
    this.mirrorTape.visible = id === 'mirror';
    this.pointGroup.visible = id === 'point';
    this.tubeGroup.visible = id === 'tube';
    this.layersGroup.visible = id === 'layers';
    this.windowGroup.visible = id === 'window';

    if (id === 'mirror') {
      this.mirrorGroup.position.set(0, 0, -2.0);
      this.mirrorGroup.rotation.y = 0;
    } else {
      this.mirrorGroup.position.set(-1.85, 0, -2.05);
      this.mirrorGroup.rotation.y = 0.62;
    }

    this.targetVal = id === 'tube' ? 0.85 : 0.0;
    this.val = this.targetVal;
    if (playSound) this.app.audio.chime(500 + this.expIdx * 65, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.skyHorizon.set('#f8fafc');
    this.app.env.state.skyZenith.set('#bae6fd');
    this.app.audio.setAtmosphere({ baseFreq: 130.8, cutoff: 300, shimmer: 0.28, shimmerFreq: 528 });
    this.setExperiment(this.expIdx, false);
  }

  exit() {
    this.app.env.state.darkTarget = 0;
  }

  setSlider(v) {
    this.targetVal = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = EXPERIMENTS.findIndex((e) => e.id === id.slice(4));
      if (idx >= 0) this.setExperiment(idx, true);
      return;
    }
    if (id === 'act:prev') { this.setExperiment(this.expIdx - 1, true); return; }
    if (id === 'act:next') { this.setExperiment(this.expIdx + 1, true); return; }
    if (id === 'act:main') {
      const cur = EXPERIMENTS[this.expIdx].id;
      if (cur === 'point') {
        const stops = [0.0, 0.34, 0.67, 1.0];
        this.targetVal = stops.find((s) => s > this.targetVal + 0.12) ?? 0.0;
      } else if (cur === 'layers') {
        const stops = [0.0, 0.25, 0.5, 0.75, 1.0];
        this.targetVal = stops.find((s) => s > this.targetVal + 0.1) ?? 0.0;
      } else {
        this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
      }
      this.app.audio.chime(560 + this.targetVal * 260, true);
    }
  }

  getUIState() {
    const id = EXPERIMENTS[this.expIdx].id;
    const k = this.val;
    const subTabs = EXPERIMENTS.map((e, i) => ({
      id: `sub:${e.id}`,
      label: e.tab,
      active: i === this.expIdx,
    }));

    let headline = '';
    let slider = { label: '実験', value: this.targetVal, readout: '' };
    let mainLabel = '✦ 次へ進める';

    if (id === 'point') {
      if (k > 0.84) {
        headline = '【④ ここ(0cm)】現実でも今、自分の顔を指差してみて—そこは山と空が開く空っぽ！';
        slider = { label: '指差す場所', value: this.targetVal, readout: '④ ここ（頭がない！）' };
      } else if (k > 0.52) {
        headline = '【③ 自分の胸】下を見れば服と体がある。でも首から上には何もない！';
        slider = { label: '指差す場所', value: this.targetVal, readout: '③ 自分の胸・足' };
      } else if (k > 0.2) {
        headline = '【② 鏡の顔】あなたの「顔」があるのは、2m向こうのガラスの中だけ';
        slider = { label: '指差す場所', value: this.targetVal, readout: '② 2m先の鏡' };
      } else {
        headline = '【① 外のモノ】まずは木とキツネを指差す—そこには色と形がある';
        slider = { label: '指差す場所', value: this.targetVal, readout: '① 外の木・キツネ' };
      }
      mainLabel = k > 0.84 ? '👆 ① 外を指し直す' : '👆 次の場所を指差す！';
    } else if (id === 'tube') {
      headline = k > 0.55
        ? '【紙の筒】筒の向こう端には「相手の顔」、こちら端(0cm)は完全に空っぽの窓！'
        : '【紙の筒】現実でも紙を丸めて誰かと覗き合うと、顔は相手側に1つしかないとわかる';
      slider = { label: '筒をのぞく', value: this.targetVal, readout: k > 0.55 ? '0cm 空っぽの窓' : '外から見る' };
      mainLabel = k > 0.55 ? '◎ 筒から離れる' : '◎ 筒をのぞき込む！';
    } else if (id === 'mirror') {
      headline = k > 0.55
        ? '【鏡の距離】あなたの顔は「2m先のガラス」に閉じ込められ、手元(0cm)は無限に広い！'
        : '【鏡の距離】鏡に映る「小さな顔」と、いま見ている「ここ(0cm)」の距離を比べてみよう';
      slider = { label: '鏡の中 ↔ ここ(0cm)', value: this.targetVal, readout: k > 0.55 ? '顔は2m向こうだけ！' : '鏡を見る' };
      mainLabel = k > 0.55 ? '🪞 鏡へ近づく' : '✨ 0cmの広さを感じる！';
    } else if (id === 'layers') {
      const names = [
        ['距離 0cm（ここ）', '【タマネギの層】距離0cmの「ここ」には頭も境界もなく、すべての層を受け入れている！'],
        ['距離 2m（人間）', '【タマネギの層】2m離れて見たとき初めて「1人の人間・顔」という層が現れる'],
        ['距離 50m（街）', '【タマネギの層】50m離れると、あなたは家や木と溶け合う「街の一部」になる'],
        ['距離 1万km（地球）', '【タマネギの層】宇宙から見ると、あなたは青い「地球」そのものになる'],
        ['距離 10万光年（銀河）', '【タマネギの層】さらに離れると「銀河」—どの層も本物で、中心(0cm)は空っぽ！'],
      ];
      const lv = Math.min(4, Math.floor(k * 4.99));
      headline = names[lv][1];
      slider = { label: '見る距離（0cm → 銀河）', value: this.targetVal, readout: names[lv][0] };
      mainLabel = lv >= 4 ? '↺ 0cm(ここ)へ戻る' : '🔭 次の層へ離れる！';
    } else {
      headline = k > 0.55
        ? '【単一の窓】現実でメガネを外してみて—2つの小さな目ではなく「1つの大きな窓」から見ている！'
        : '【単一の窓】メガネの2つの丸い枠を、いま実際に見えている「1つの大きな窓」へ広げてみよう';
      slider = { label: '2つの目 ↔ 1つの窓', value: this.targetVal, readout: k > 0.55 ? '1つの大きな窓！' : '2つのメガネ枠' };
      mainLabel = k > 0.55 ? '👓 2つの枠へ戻す' : '🪟 1つの窓へひらく！';
    }

    return {
      headline,
      subTabs,
      slider,
      actions: [
        { id: 'act:prev', label: '◀ 前の実験' },
        { id: 'act:main', label: mainLabel, hot: true, active: k > 0.5 },
        { id: 'act:next', label: '次の実験 ▶' },
      ],
    };
  }

  update(dt, t, input) {
    for (const m of this._mixers) m.update(dt);

    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetVal = THREE.MathUtils.clamp(this.targetVal + stickY * dt * 0.45, 0, 1);

    const id = EXPERIMENTS[this.expIdx].id;
    let handNearFace = false;
    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      if (id === 'point' && h.pos.distanceTo(input.head) < 0.38) handNearFace = true;
      if (h.triggerDown && !this.app.lastHudHit) {
        this.onAction('act:main');
        h.haptic(0.4, 28);
      }
    }

    const goal = handNearFace ? 1.0 : this.targetVal;
    this.val = THREE.MathUtils.lerp(this.val, goal, Math.min(1, dt * 5));
    const k = this.val;

    const headLocal = this.group.worldToLocal(input.head.clone());
    this.bodyGroup.position.copy(headLocal);

    this.app.env.state.darkTarget = id === 'layers' && k > 0.55 ? THREE.MathUtils.smoothstep(k, 0.55, 0.9) * 0.92 : 0.0;

    if (id === 'point') {
      let targetLook;
      let handPos;
      if (k < 0.33) {
        const u = k / 0.33;
        handPos = new THREE.Vector3(THREE.MathUtils.lerp(0.28, -0.25, u), 1.38, -0.78);
        targetLook = new THREE.Vector3().lerpVectors(new THREE.Vector3(1.55, 0.9, -3.1), new THREE.Vector3(-1.85, 1.35, -2.05), u);
      } else if (k < 0.67) {
        const u = (k - 0.33) / 0.34;
        handPos = new THREE.Vector3(THREE.MathUtils.lerp(-0.25, 0.12, u), THREE.MathUtils.lerp(1.38, 1.25, u), -0.72);
        targetLook = new THREE.Vector3().lerpVectors(new THREE.Vector3(-1.85, 1.35, -2.05), new THREE.Vector3(0, 0.85, 0.05), u);
      } else {
        const u = (k - 0.67) / 0.33;
        handPos = new THREE.Vector3(THREE.MathUtils.lerp(0.12, 0.0, u), THREE.MathUtils.lerp(1.25, 1.48, u), THREE.MathUtils.lerp(-0.72, -0.46, u));
        targetLook = new THREE.Vector3().lerpVectors(new THREE.Vector3(0, 0.85, 0.05), headLocal.clone().add(new THREE.Vector3(0, 0, 0.15)), u);
      }
      this.handRig.position.copy(handPos);
      this.handRig.lookAt(targetLook);
      this.openHalo.material.opacity = THREE.MathUtils.smoothstep(k, 0.78, 1.0) * 0.7;
      this.openHalo.scale.setScalar(0.75 + k * 0.45);
    } else if (id === 'tube') {
      this.tubeMesh.position.z = THREE.MathUtils.lerp(-1.15, -0.35, k);
    } else if (id === 'mirror') {
      this.mirrorGroup.position.z = THREE.MathUtils.lerp(-1.55, -2.85, k);
      this.mirrorTape.scale.z = 0.75 + k * 0.7;
      this.mirrorTape.position.z = 0.85 + k * 0.65;
    } else if (id === 'layers') {
      const lv = Math.min(4, Math.floor(k * 4.99));
      this.layerOpen.visible = lv === 0;
      this.layerHuman.visible = lv === 1;
      this.layerTown.visible = lv === 2;
      this.layerEarth.visible = lv === 3;
      this.layerGalaxy.visible = lv === 4;
      this.layerOpen.scale.setScalar(0.95 + Math.sin(t * 2) * 0.05);
      this.layerEarth.rotation.y = t * 0.35;
      this.layerGalaxy.rotation.y = t * 0.25;
      if (lv !== this._lastLv) {
        this._lastLv = lv;
        const labels = [
          '距離 0cm：境界も頭もない「空っぽの広さ」',
          '距離 2m：1人の人間（顔と体）',
          '距離 50m：街と木の一部',
          '距離 1万km：青い地球',
          '距離 10万光年：渦巻く銀河',
        ];
        this.layerBadge.userData.updateText(
          labels[lv],
          lv >= 3 ? '#38bdf8' : '#b45309',
          lv >= 3 ? 'rgba(10,16,30,0.88)' : 'rgba(255,255,255,0.95)',
          lv >= 3 ? '#38bdf8' : '#b45309'
        );
      }
    } else if (id === 'window') {
      const fade = 1 - THREE.MathUtils.smoothstep(k, 0.25, 0.85);
      this.lensL.position.x = THREE.MathUtils.lerp(-0.23, -0.78, k);
      this.lensR.position.x = THREE.MathUtils.lerp(0.23, 0.78, k);
      this.lensL.scale.setScalar(1 + k * 2.2);
      this.lensR.scale.setScalar(1 + k * 2.2);
      this.lensL.material.opacity = fade * 0.92;
      this.bridge.visible = fade > 0.15;
      this.singleWindowRim.material.opacity = THREE.MathUtils.smoothstep(k, 0.45, 0.95) * 0.8;
      this.singleWindowRim.scale.setScalar(0.75 + k * 0.45);
    }
  }
}
