// js/realms/noos.js — SECRET REALM S1: ヌース理論（ヌーソロジー）観察子体系 7画面
// Grounded in Kohsen Handa's authentic spatial structure (cave syndrome / OCOT):
//   1) α  空間観察子 : Space born from center via antagonism (負荷α1/対化α2 -> 直交回転α5-6 -> 膨張収縮α7-8 -> 凝縮化)
//   2) ψ1-2 点球     : Depth collapses to 0cm — WHY it matters: Depth is YOUR SEEING ITSELF (持続空間), not an external ruler!
//   3) ψ3-4 垂子     : Separation & the Hidden Backside — Your unseen back (ψ4) is literally THE OTHER'S FRONT! Switch eyes to see!
//   4) ψ5-6 垂質     : True Self & Other are NOT face-to-face egos—they are BACK-TO-BACK INSIDE THE OBJECT (物の中で背中合わせ)!
//   5) ψ7-8 球精神   : TRUE Conformal Sphere Inversion (r' = R² / r) — tiny head-center explodes into the outer horizon while the town inverts inside-out!
//   6) Ω  大系観察子 : TRUE Seamless Nested Containment (凝縮化) — Town inside Earth, Earth inside Solar System, Solar System inside Galaxy!
//   7) Φ  脈性観察子 : Cosmic Pulse (double-torus out-breath of creation & in-breath returning to zero-point stillness)
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SCREENS = [
  { id: 'alpha', tab: 'α 空間' },
  { id: 'psi12', tab: 'ψ1-2 奥行' },
  { id: 'psi34', tab: 'ψ3-4 表裏と分離' },
  { id: 'psi56', tab: 'ψ5-6 背中合わせ' },
  { id: 'psi78', tab: 'ψ7-8 真・内外反転' },
  { id: 'omega', tab: 'Ω 入れ子大系' },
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

    this.screenIdx = 0;
    this.val = 0.0;
    this.targetVal = 0.0;
    this.phiBreathAuto = true;
    this.psi34View = 0; // 0 = Your eyes (ψ3 front), 1 = Other's eyes (ψ4 hidden back IS their front!), 2 = 3rd-person illusion (分離)

    this._buildAlpha();
    this._buildPsi12();
    this._buildPsi34();
    this._buildPsi56();
    this._buildPsi78Inversion();
    this._buildOmegaNested();
    this._buildPhi();
    this.setScreen(0, false);
  }

  // ---- 1) α 空間観察子: 負荷(α1) & 対化(α2) -> 直交回転(α5-6) -> 膨張収縮(α7-8) ----
  _buildAlpha() {
    this.alphaGroup = new THREE.Group();
    this.alphaGroup.position.set(0, 1.5, -2.3);
    this.group.add(this.alphaGroup);

    // Center Origin (重心 O)
    this.alphaOrigin = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    this.alphaGroup.add(this.alphaOrigin);

    // α1 (負荷: +X blue) & α2 (対化: -X amber)
    this.alphaLineGroup = new THREE.Group();
    const arrowA = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.0, 14).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    arrowA.position.x = 0.5;
    const arrowB = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.0, 14).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );
    arrowB.position.x = -0.5;
    this.alphaLineGroup.add(arrowA, arrowB);
    this.alphaGroup.add(this.alphaLineGroup);

    // α5 & α6: Orthogonal Rotated Circles (直交による真の次元上昇!)
    this.alphaOrthoGroup = new THREE.Group();
    const ring5 = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.022, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    const ring6 = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.022, 12, 64).rotateY(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );
    this.alphaOrthoGroup.add(ring5, ring6);
    this.alphaGroup.add(this.alphaOrthoGroup);

    // α7-8: Breathing Inner-Space Sphere (膨張・収縮 -> 凝縮化して ψ1-2 へ!)
    this.alphaSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 28, 20),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc', wireframe: true, transparent: true, opacity: 0.42 })
    );
    this.alphaGroup.add(this.alphaSphere);

    this.alphaBadge = makeBadge('α1-2 負荷と対化：相反する2つの力が引き合う', {
      w: 1.65, h: 0.22, color: '#38bdf8', bg: 'rgba(10,16,30,0.9)', border: '#38bdf8', fontSize: 28,
    });
    this.alphaBadge.position.set(0, 1.38, 0);
    this.alphaGroup.add(this.alphaBadge);
  }

  // ---- 2) ψ1-2 点球: Depth collapses to 0cm -> Depth IS your own Seeing (持続空間), NOT distance! ----
  _buildPsi12() {
    const assets = this.app.assets;
    this.psi12Group = new THREE.Group();
    this.group.add(this.psi12Group);

    const table = assets.spawn('table'); table.position.set(0, 0, -2.0);
    const apple = assets.spawn('apple'); apple.scale.setScalar(0.75); apple.position.set(0, 0.78, -2.0);
    const lh = assets.spawn('lighthouse'); lh.scale.setScalar(0.35); lh.position.set(0, 0, -12.0);
    this.psi12Group.add(table, apple, lh);

    // 2m Rod rotating straight into viewer's eye line + glowing "Seeing Ray" proving 2m = 0cm inside Seeing!
    this.rodGroup = new THREE.Group();
    this.rodGroup.position.set(0, 1.54, -1.7);
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 2.0, 16).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706' })
    );
    const capL = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), new THREE.MeshBasicMaterial({ color: '#0284c7' }));
    capL.position.x = -1.0;
    const capR = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), new THREE.MeshBasicMaterial({ color: '#dc2626' }));
    capR.position.x = 1.0;
    this.rodGroup.add(bar, capL, capR);
    this.psi12Group.add(this.rodGroup);

    // Luminous Golden "Seeing Ray" linking Lighthouse -> Apple -> Viewer's 0cm Eye when Depth collapses!
    this.seeingBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 12.6, 12).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.0 })
    );
    this.seeingBeam.position.set(0, 1.54, -5.8);
    this.psi12Group.add(this.seeingBeam);

    this.psi12Badge = makeBadge('横幅＝外の定規で測れる「2m」', { w: 1.55, h: 0.22, color: '#0284c7', fontSize: 30 });
    this.psi12Badge.position.set(0, 2.18, -1.7);
    this.psi12Group.add(this.psi12Badge);
  }

  // ---- 3) ψ3-4 垂子: Separation & Hidden Backside (Your unseen back IS the Other's front!) ----
  _buildPsi34() {
    const assets = this.app.assets;
    this.psi34Stage = new THREE.Group();
    this.group.add(this.psi34Stage);

    // Central Object (Two-colored Apple + House so Front=Blue-lit & Back=Gold-lit are unmistakable!)
    const apple = assets.spawn('apple');
    apple.scale.setScalar(1.0);
    apple.position.set(0, 0.78, -2.0);
    const table = assets.spawn('table');
    table.position.set(0, 0, -2.0);
    this.psi34Stage.add(table, apple);

    // Luminous Front Shield (ψ3: visible to YOU) & Back Shield (ψ4: invisible to YOU, visible to OTHER!)
    const frontArc = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 24, 18, 0, Math.PI),
      new THREE.MeshBasicMaterial({ color: '#0284c7', wireframe: true, transparent: true, opacity: 0.65 })
    );
    frontArc.position.set(0, 1.15, -2.0);
    const backArc = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 24, 18, Math.PI, Math.PI),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', wireframe: true, transparent: true, opacity: 0.65 })
    );
    backArc.position.set(0, 1.15, -2.0);
    this.psi34Stage.add(frontArc, backArc);

    // YOU avatar at z = -0.3 (facing -Z) & OTHER avatar at z = -3.7 (facing +Z)
    this.p34Self = assets.spawn('child');
    this.p34Self.scale.setScalar(1.1);
    this.p34Self.position.set(0, 0, -0.25);
    this.p34Self.rotation.y = Math.PI;
    this.p34Other = assets.spawn('adult');
    this.p34Other.position.set(0, 0, -3.75);
    this.psi34Stage.add(this.p34Self, this.p34Other);

    this.p34Badge = makeBadge('ψ3 あなたの目：青い「表」だけが見え、裏は存在しない', {
      w: 1.72, h: 0.22, color: '#0284c7', fontSize: 28,
    });
    this.p34Badge.position.set(0, 2.25, -2.0);
    this.psi34Stage.add(this.p34Badge);
  }

  // ---- 4) ψ5-6 垂質: Face-to-Face Egos vs Back-to-Back INSIDE the Object (物の中で背中合わせ!) ----
  _buildPsi56() {
    const assets = this.app.assets;
    this.psi56Group = new THREE.Group();
    this.group.add(this.psi56Group);

    // Central Object Sphere ("物" = the glowing Apple at z = -2.2 where Self & Other meet back-to-back!)
    const objSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 28, 20),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', wireframe: true, transparent: true, opacity: 0.35 })
    );
    objSphere.position.set(0, 1.15, -2.2);
    const objApple = assets.spawn('apple');
    objApple.scale.setScalar(0.85);
    objApple.position.set(0, 0.72, -2.2);
    this.psi56Group.add(objSphere, objApple);

    // Self (left/blue) & Other (right/amber) that smoothly flip from "Face-to-Face across space" -> "BACK-TO-BACK inside the Object"!
    this.p56Self = assets.spawn('child');
    this.p56Self.scale.setScalar(1.05);
    this.p56Other = assets.spawn('adult');
    this.p56Other.scale.setScalar(0.95);
    this.psi56Group.add(this.p56Self, this.p56Other);

    // Radiant cones showing each consciousness radiating OUTWARD from the Object's center!
    this.coneSelf = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 2.2, 20, 1, true).rotateZ(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    this.coneOther = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 2.2, 20, 1, true).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    this.psi56Group.add(this.coneSelf, this.coneOther);

    this.p56Badge = makeBadge('いつもの錯覚：空間を挟んで「向かい合う自我と他我」', {
      w: 1.72, h: 0.22, color: '#0284c7', fontSize: 28,
    });
    this.p56Badge.position.set(0, 2.38, -2.2);
    this.psi56Group.add(this.p56Badge);
  }

  // ---- 5) ψ7-8 球精神: TRUE Conformal Sphere Inversion (r' = R² / r)! ----
  // Narrow dark head-cage (r = 0.55m) explodes OUTWARD into the outermost horizon, while the distant outer town & sky invert INSIDE-OUT onto the concave inner wall wrapping 360° around & above you!
  _buildPsi78Inversion() {
    const assets = this.app.assets;
    this.psi78Group = new THREE.Group();
    this.group.add(this.psi78Group);

    // Inner "Skull Cage" + subtle dark vignette ring around viewer (r = 0.55m -> explodes via 1/r to outer horizon!)
    this.skullCage = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 24, 18),
      new THREE.MeshBasicMaterial({ color: '#334155', wireframe: true, transparent: true, opacity: 0.52 })
    );
    this.skullCage.position.set(0, 1.56, 0.55);
    this.skullHood = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 1.4, 36),
      new THREE.MeshBasicMaterial({ color: '#090d16', transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    this.skullHood.position.set(0, 1.56, 0.22);
    this.psi78Group.add(this.skullCage, this.skullHood);

    // Inverted Concave Awareness Dome (appears as the world turns inside-out!)
    this.invDome = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', wireframe: true, transparent: true, opacity: 0.0, side: THREE.BackSide })
    );
    this.invDome.position.set(0, 1.56, 0.55);
    this.psi78Group.add(this.invDome);

    // Outer Town objects arranged on a 3D spherical shell that undergo TRUE radial 1/r inversion & flip inward onto the concave ceiling/walls!
    this.invItems = [];
    const keys = ['house', 'apple_tree', 'clock_tower', 'lighthouse', 'lamp', 'bench'];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const key = keys[i % keys.length];
      const m = assets.spawn(key);
      const baseScale = key === 'house' ? 0.24 : key === 'clock_tower' || key === 'lighthouse' ? 0.2 : 0.48;
      m.scale.setScalar(baseScale);
      this.psi78Group.add(m);
      this.invItems.push({ mesh: m, a, baseScale, elev: (i % 3) * 0.35 - 0.15 });
    }

    this.psi78Badge = makeBadge('反転前：広い街の中に「小さな頭蓋骨」が閉じ込められている', {
      w: 1.75, h: 0.22, color: '#475569', fontSize: 27,
    });
    this.psi78Badge.position.set(0, 2.45, -2.4);
    this.psi78Group.add(this.psi78Badge);
  }

  // ---- 6) Ω 大系観察子: TRUE Seamless Nested Containment (街 INSIDE 地球 INSIDE 太陽系 INSIDE 銀河!) ----
  _buildOmegaNested() {
    const assets = this.app.assets;
    this.omegaRoot = new THREE.Group();
    this.omegaRoot.position.set(0, 1.48, -2.6);
    this.group.add(this.omegaRoot);

    this.omegaZoomNode = new THREE.Group();
    this.omegaRoot.add(this.omegaZoomNode);

    // Layer 1 (Town sitting directly ON the curved surface of Earth!)
    const town = new THREE.Group();
    for (const [k, x, z, sc] of [['house', -2.2, 0, 0.45], ['apple_tree', 2.0, 0.8, 0.8], ['lighthouse', 0, -2.4, 0.45], ['clock_tower', -3.6, -2.2, 0.4]]) {
      const m = assets.spawn(k);
      m.scale.setScalar(sc);
      m.position.set(x, 0, z);
      town.add(m);
    }
    this.omegaZoomNode.add(town);

    // Layer 2 (Earth literally containing the Town on its north pole!)
    const R = 24;
    this.omEarth = new THREE.Mesh(
      new THREE.SphereGeometry(R, 40, 30),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.55 })
    );
    this.omEarth.position.set(0, -R, 0);
    const eWire = new THREE.Mesh(
      new THREE.SphereGeometry(R + 0.3, 28, 20),
      new THREE.MeshBasicMaterial({ color: '#7dd3fc', wireframe: true, transparent: true, opacity: 0.28 })
    );
    this.omEarth.add(eWire);
    this.omegaZoomNode.add(this.omEarth);

    // Layer 3 (Solar System containing Earth!)
    const sun = new THREE.Mesh(new THREE.SphereGeometry(22, 28, 20), new THREE.MeshBasicMaterial({ color: '#fbbf24' }));
    sun.position.set(140, -R, -60);
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(152, 1.5, 10, 96).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.5 })
    );
    orbit.position.copy(sun.position);
    this.omegaZoomNode.add(sun, orbit);

    // Layer 4 (Milky Way Galaxy containing Solar System!)
    const GN = 480;
    const gPos = new Float32Array(GN * 3);
    for (let i = 0; i < GN; i++) {
      const arm = i % 3;
      const rad = 160 + (i / GN) * 1900;
      const ang = rad * 0.003 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.5;
      gPos[i * 3] = Math.cos(ang) * rad + 140;
      gPos[i * 3 + 1] = (Math.random() - 0.5) * 160 - R;
      gPos[i * 3 + 2] = Math.sin(ang) * rad - 60;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    this.omGalaxy = new THREE.Points(gGeo, new THREE.PointsMaterial({ color: '#fef08a', size: 0.08, sizeAttenuation: false }));
    this.omegaZoomNode.add(this.omGalaxy);
  }

  // ---- 7) Φ 脈性観察子: Living Cosmic Double-Torus Pulse ----
  _buildPhi() {
    const assets = this.app.assets;
    this.phiGroup = new THREE.Group();
    this.phiGroup.position.set(0, 1.48, -2.5);
    this.group.add(this.phiGroup);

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

    this.phiBlooms = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const m = i % 2 === 0 ? assets.spawn('apple') : new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      if (i % 2 === 0) m.scale.setScalar(0.35);
      this.phiGroup.add(m);
      this.phiBlooms.push({ mesh: m, a });
    }
  }

  setScreen(idx, playSound = true) {
    this.screenIdx = (idx + SCREENS.length) % SCREENS.length;
    const id = SCREENS[this.screenIdx].id;

    this.alphaGroup.visible = id === 'alpha';
    this.psi12Group.visible = id === 'psi12';
    this.psi34Stage.visible = id === 'psi34';
    this.psi56Group.visible = id === 'psi56';
    this.psi78Group.visible = id === 'psi78';
    this.omegaRoot.visible = id === 'omega';
    this.phiGroup.visible = id === 'phi';

    this.app.env.state.inversion = 0;
    this.psi34View = 0;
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
      if (cur === 'phi') this.phiBreathAuto = !this.phiBreathAuto;
      else if (cur === 'psi34') {
        this.psi34View = (this.psi34View + 1) % 3;
        this.targetVal = this.psi34View * 0.5;
      } else if (cur === 'alpha') {
        const stops = [0.0, 0.52, 1.0];
        this.targetVal = stops.find((s) => s > this.targetVal + 0.12) ?? 0.0;
      } else {
        this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
      }
      this.app.audio.chime(this.targetVal > 0.5 ? 784 : 528, true);
    }
  }

  getUIState() {
    const id = SCREENS[this.screenIdx].id;
    const k = this.val;
    const subTabs = SCREENS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.screenIdx }));

    let headline = '';
    let slider = { label: '体感', value: this.targetVal, readout: '' };
    let flipLabel = '✦ 反転する';
    let flipActive = k > 0.5;

    if (id === 'alpha') {
      const lv = k < 0.35 ? 0 : k < 0.72 ? 1 : 2;
      headline = [
        '【α1-2 負荷と対化】空間の始まり：1本の線(ヌース)に逆向きの力(ノス)が拮抗し止まる',
        '【α5-6 直交回転】拮抗を解くため90°直交回転！これが空間の次元上昇を生む',
        '【α7-8 膨張・収縮】直交する円が球の器へ統合され、ここから「見る意識(ψ)」が生まれる',
      ][lv];
      slider = { label: '空間の生成（α1 → α8）', value: this.targetVal, readout: ['α1-2 線と対化', 'α5-6 直交回転', 'α7-8 膨張収縮'][lv] };
      flipLabel = lv >= 2 ? '↺ α1へ戻す' : '🌀 次の次元上昇へ！';
    } else if (id === 'psi12') {
      headline = k > 0.78
        ? '【ψ1-2 奥行き＝見る力】2mが0cmに潰れた！だから「奥行き」は外の距離ではなく、あなたの意識そのもの'
        : '【ψ1-2 点球】横幅は定規で測れる2m。では自分の目へ向けるとどうなる？（現実のペンでも試せる）';
      slider = { label: '外の幅(2m) ↔ 奥行き(見る力)', value: this.targetVal, readout: k > 0.8 ? '0cm（意識そのもの）' : '幅 2.0m' };
      flipLabel = k > 0.5 ? '↔ 横幅(2m)へ戻す' : '● 自分の目へ向ける！';
    } else if (id === 'psi34') {
      const mode = k < 0.28 ? 0 : k < 0.72 ? 1 : 2;
      headline = [
        '【ψ3 あなたの目】いま見えているのは青い「表」だけ。見えない裏側(ψ4)はどこにある？',
        '【ψ4 向こう側の他者の目】あなたに見えなかった「裏側」は、実は他者が見ている「表」だった！',
        '【分離の正体】外から横目に両方を見て「1つの硬いモノ」と合体させるから、私とモノが分離する！',
      ][mode];
      slider = { label: 'あなたの目 → 他者の目 → 横の錯覚', value: this.targetVal, readout: ['ψ3 自分の目', 'ψ4 他者の目！', '分離(3人称)'][mode] };
      flipLabel = mode === 0 ? '⇄ 他者の目(裏側)へ入る！' : mode === 1 ? '👁 外から見る(分離の錯覚)' : '↺ 自分の目へ戻る';
    } else if (id === 'psi56') {
      headline = k > 0.55
        ? '【ψ5-6 物の中で背中合わせ】本当の自己と他者は向かい合っていない—物の中心で背中合わせに世界を開いている！'
        : '【いつもの錯覚】私たちは「空間を挟んで向かい合う自我と他我」と思い込んでいる—反転してみよう';
      slider = { label: '向かい合う自我 ↔ 物の中で背中合わせ', value: this.targetVal, readout: k > 0.55 ? '背中合わせ(ψ5-6)！' : '向かい合う錯覚' };
      flipLabel = k > 0.5 ? '⇄ 向かい合う錯覚へ戻す' : '✦ 物の中で背中合わせにする！';
    } else if (id === 'psi78') {
      headline = k > 0.65
        ? '【ψ7-8 真・内外反転】頭蓋骨が外の果てへ爆拡し、街と空まるごとがあなたの内側の壁へ裏返った！'
        : '【ψ7-8 内外反転】小さな頭蓋骨に閉じ込められた視点から、空間を1/rで完全に裏返してみよう';
      slider = { label: '頭の中の私 ↔ 世界を包む内側(1/r反転)', value: this.targetVal, readout: k > 0.65 ? '完全反転(1/r)！' : '頭蓋骨の中' };
      flipLabel = k > 0.5 ? '🌐 反転前へ戻す' : '🌐 空間を完全に裏返す！';
    } else if (id === 'omega') {
      headline = k < 0.25
        ? '【Ω 入れ子大系】いま立っている街から切れ目なく引いてみよう—街は地球の中に包まれている'
        : k < 0.6
          ? '【街 ⊂ 地球】さっきの街がそのまま青い地球の表面に収まり、さらに太陽系へ包まれていく'
          : '【地球 ⊂ 太陽系 ⊂ 銀河】個別の意識(ψ)がそのまま巨大な宇宙意識(Ω)の中へ凝縮されている！';
      slider = { label: '街 ⊂ 地球 ⊂ 太陽系 ⊂ 銀河', value: this.targetVal, readout: k < 0.25 ? '日常の街' : k < 0.55 ? '地球の中' : k < 0.8 ? '太陽系の中' : '銀河大系 Ω' };
      flipLabel = k > 0.5 ? '↺ 街へ一気に戻る' : '🌌 銀河まで入れ子を引く！';
    } else {
      headline = '【Φ 脈性観察子】α・ψ・Ωすべては静止画ではなく、毎瞬「生まれては静寂へ還る」1つの呼吸';
      slider = {
        label: '静寂（吸う） ↔ 展開（吐く）',
        value: this.phiBreathAuto ? (0.5 + 0.5 * Math.sin(this.app.t * 0.9)) : this.targetVal,
        readout: this.phiBreathAuto ? '宇宙の呼吸に連動' : (k > 0.5 ? '吐く（展開）' : '吸う（静寂）'),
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

    this.app.env.state.darkTarget = (id === 'alpha' || id === 'phi') ? 0.9 : (id === 'omega' ? THREE.MathUtils.smoothstep(k, 0.35, 0.7) * 0.94 : 0.0);

    if (id === 'alpha') {
      this.alphaLineGroup.rotation.z = k * Math.PI * 0.5 + Math.sin(t * 1.5) * 0.08;
      const orthoVis = THREE.MathUtils.smoothstep(k, 0.22, 0.58);
      this.alphaOrthoGroup.scale.setScalar(Math.max(0.01, orthoVis));
      this.alphaOrthoGroup.visible = orthoVis > 0.02;
      this.alphaOrthoGroup.rotation.y = t * 0.7;
      this.alphaOrthoGroup.rotation.x = t * 0.4;

      const sphVis = THREE.MathUtils.smoothstep(k, 0.62, 0.95);
      const pulse = 1 + Math.sin(t * 2.8) * 0.16;
      this.alphaSphere.scale.setScalar(Math.max(0.01, sphVis * pulse));
      this.alphaSphere.visible = sphVis > 0.02;

      const lv = k < 0.35 ? 0 : k < 0.72 ? 1 : 2;
      if (lv !== this._lastAlphaLv) {
        this._lastAlphaLv = lv;
        const txts = ['α1-2 負荷と対化：相反する2つの力が引き合う', 'α5-6 直交回転：90°ひねって新しい次元が誕生！', 'α7-8 膨張・収縮：空間の器が脈打ち ψ1-2 へ凝縮'];
        this.alphaBadge.userData.updateText(txts[lv], lv === 2 ? '#fbbf24' : '#38bdf8', 'rgba(10,16,30,0.9)', lv === 2 ? '#fbbf24' : '#38bdf8');
      }
    } else if (id === 'psi12') {
      this.rodGroup.rotation.y = k * (Math.PI / 2);
      this.seeingBeam.material.opacity = THREE.MathUtils.smoothstep(k, 0.55, 0.98) * 0.52;
      const isDot = k > 0.82;
      if (isDot !== this._lastDot) {
        this._lastDot = isDot;
        this.psi12Badge.userData.updateText(
          isDot ? '0cm の1点！奥行き＝「あなたの見る意識そのもの」' : '横幅＝外の定規で測れる「2m」',
          isDot ? '#dc2626' : '#0284c7'
        );
      }
    } else if (id === 'psi34') {
      // Orbit smoothly around the central Apple at z = -2.0:
      // k = 0 (0°: Your eyes seeing Blue Front) -> k = 0.5 (180°: Other's eyes seeing Gold Back AS Front!) -> k = 1.0 (90°: 3rd-person separation view!)
      const ang = k < 0.5 ? (k / 0.5) * Math.PI : Math.PI - ((k - 0.5) / 0.5) * (Math.PI * 0.5);
      const pz = -2.0;
      this.psi34Stage.position.set(-Math.sin(ang) * pz, 0, pz - Math.cos(ang) * pz);
      this.psi34Stage.rotation.y = ang;
      this.p34Self.visible = k > 0.12;
      this.p34Other.visible = Math.abs(k - 0.5) > 0.12;
      this.p34Badge.rotation.y = -ang;
      const mode = k < 0.28 ? 0 : k < 0.72 ? 1 : 2;
      if (mode !== this._lastP34) {
        this._lastP34 = mode;
        const txts = [
          ['ψ3 あなたの目：青い「表」だけが見える', '#0284c7'],
          ['ψ4 他者の目：見えない裏側＝他者の「表」だった！', '#d97706'],
          ['分離の錯覚：外から見て「1つのモノ」と切り離す', '#dc2626'],
        ];
        this.p34Badge.userData.updateText(txts[mode][0], txts[mode][1]);
      }
    } else if (id === 'psi56') {
      // k = 0: Self (-1.75) & Other (+1.75) facing each other across the apple (向かい合う自我と他我)
      // k = 1: Self (-0.32) & Other (+0.32) INSIDE the object sphere, facing OUTWARD BACK-TO-BACK (物の中で背中合わせ)!
      this.p56Self.position.set(THREE.MathUtils.lerp(-1.75, -0.32, k), 0, -2.2);
      this.p56Self.rotation.y = THREE.MathUtils.lerp(Math.PI / 2, -Math.PI / 2, k);
      this.p56Other.position.set(THREE.MathUtils.lerp(1.75, 0.32, k), 0, -2.2);
      this.p56Other.rotation.y = THREE.MathUtils.lerp(-Math.PI / 2, Math.PI / 2, k);

      this.coneSelf.visible = this.coneOther.visible = k > 0.25;
      this.coneSelf.position.set(-1.45, 1.15, -2.2);
      this.coneOther.position.set(1.45, 1.15, -2.2);
      this.coneSelf.material.opacity = THREE.MathUtils.smoothstep(k, 0.25, 0.85) * 0.28;
      this.coneOther.material.opacity = this.coneSelf.material.opacity;
      const flipped = k > 0.55;
      if (flipped !== this._lastP56) {
        this._lastP56 = flipped;
        this.p56Badge.userData.updateText(
          flipped ? 'ψ5-6：本当の自他は「物の中心で背中合わせ」に世界を開く！' : 'いつもの錯覚：空間を挟んで「向かい合う自我と他我」',
          flipped ? '#b45309' : '#0284c7'
        );
      }
    } else if (id === 'psi78') {
      // TRUE Mathematical Sphere Inversion (r' = R² / r around viewer at (0, 1.56, 0.55))!
      this.app.env.state.inversion = k;
      const headLocal = this.group.worldToLocal(input.head.clone());
      // Skull cage & narrow head-hood explode from r=0.55m -> infinite horizon!
      const skullScale = Math.pow(24, k);
      this.skullCage.position.copy(headLocal);
      this.skullCage.scale.setScalar(skullScale);
      this.skullCage.material.opacity = (1 - k) * 0.52;
      this.skullHood.position.set(headLocal.x, headLocal.y, headLocal.z - 0.33);
      this.skullHood.scale.setScalar(1 + k * 7.5);
      this.skullHood.material.opacity = (1 - THREE.MathUtils.smoothstep(k, 0.1, 0.65)) * 0.85;
      this.skullHood.visible = k < 0.72;
      this.invDome.material.opacity = k * 0.32;
      this.invDome.rotation.y = t * 0.08;

      const cx = 0, cy = 1.56, cz = 0.55;
      for (const item of this.invItems) {
        // Before (k=0): standing upright outside on ground at r = 6.5m
        // After (k=1): inverted onto the concave INNER dome at r = 3.8m, tilted radially inward & overhead!
        const r = THREE.MathUtils.lerp(6.5, 3.8, k);
        const y = THREE.MathUtils.lerp(0.0, cy + Math.sin(item.elev + 0.55) * 2.4, k);
        const x = cx + Math.cos(item.a) * r;
        const z = cz + Math.sin(item.a) * r;
        item.mesh.position.set(x, y, z);
        // Flip objects radially INWARD (pointing toward viewer's center = true inside-out!)
        item.mesh.rotation.set(
          Math.sin(item.a) * k * 1.45,
          -item.a + Math.PI / 2,
          -Math.cos(item.a) * k * 1.45
        );
      }
      const invNow = k > 0.6;
      if (invNow !== this._lastP78) {
        this._lastP78 = invNow;
        this.psi78Badge.userData.updateText(
          invNow ? 'ψ7-8 完全反転：街と空があなたの「内側の壁」になった！' : '反転前：広い街の中に「小さな頭蓋骨」が閉じ込められている',
          invNow ? '#b45309' : '#475569'
        );
      }
    } else if (id === 'omega') {
      // Seamless logarithmic containment zoom (Town -> Earth -> Solar System -> Galaxy)
      const sc = Math.pow(0.0014, k);
      this.omegaZoomNode.scale.setScalar(sc);
      this.omegaZoomNode.position.y = THREE.MathUtils.lerp(-1.1, 0.25, k);
      this.omEarth.rotation.y = t * 0.05;
      this.omGalaxy.rotation.y = t * 0.05;
    } else if (id === 'phi') {
      const breath = this.phiBreathAuto ? (0.5 + 0.5 * Math.sin(t * 0.9)) : k;
      this.phiTorusOuter.scale.setScalar(0.28 + breath * 1.18);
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
