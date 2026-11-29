// js/realms/noos.js — SECRET REALM S1: Noos Theory (ヌース理論 — 幅と奥行きの反転・双対空間・球面反転)
// Grounded in everyday reality (chair, table, cup, facing person) so abstract spatial inversion becomes a direct visceral sensation.
import * as THREE from 'three';
import { makeHoloLabel } from '../hud3d.js';

export class NoosRealm {
  constructor(app) {
    this.app = app;
    this.id = 'noos';
    this.secret = true;
    this.shortLabel = 'S1 ヌース空間';
    this.title = 'NOOS // 反転する空間知覚（幅・奥行・内と外）';
    this.group = new THREE.Group();

    // 3 reality-grounded spatial perception modes:
    // 'depth': Width (visible 2D spread) vs Invisible Depth Axis (ψ3 -> ψ4)
    // 'dual':  Self vs Other dual spatial inversion (Kepler Star Octahedron / 見る空間と見られる空間)
    // 'invert': Continuous 3D Conformal Sphere Inversion (R²/r² — inside and outside turn inside-out!)
    this.mode = 'depth';
    this.inversion = 0.0; // 0 = everyday objective outer box (ψ3), 1 = inverted inner perceptual space (ψ4)
    this.targetInv = 0.0;
    this.viewFromOther = false;
    this.viewBlend = 0;

    this.stageGroup = new THREE.Group();
    this.group.add(this.stageGroup);

    this._buildEverydayRoom();
    this._buildDepthPerceptionLayer();
    this._buildDualSelfOther();
    this._buildSphereInversionField();
    this.setMode('depth');
  }

  // Familiar everyday minimalist objects: table, ceramic cup, chair, and a calm facing figure ("他者")
  _buildEverydayRoom() {
    this.roomGroup = new THREE.Group();
    this.stageGroup.add(this.roomGroup);

    const woodMat = new THREE.MeshStandardMaterial({ color: '#e2d5c3', roughness: 0.45, metalness: 0.05 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.1 });
    const cupMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.25, metalness: 0.15 });

    // Minimalist Table at z = -1.65
    this.tableGroup = new THREE.Group();
    this.tableGroup.position.set(0, 0, -1.65);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.62), woodMat);
    top.position.y = 0.82;
    this.tableGroup.add(top);
    for (const [lx, lz] of [[-0.42, -0.25], [0.42, -0.25], [-0.42, 0.25], [0.42, 0.25]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.82, 10), stoneMat);
      leg.position.set(lx, 0.41, lz);
      this.tableGroup.add(leg);
    }
    // Ceramic Coffee Cup sitting right on the table — everyday anchor object!
    this.cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.13, 20), cupMat);
    this.cup.position.set(0, 0.905, 0);
    this.tableGroup.add(this.cup);
    this.roomGroup.add(this.tableGroup);

    // Objective "Outer Box" wireframe (ψ3: everyday habit of thinking we sit inside a rigid 3D box)
    this.outerBox = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 3.0, 5.6, 5, 4, 6),
      new THREE.MeshBasicMaterial({ color: '#64748b', wireframe: true, transparent: true, opacity: 0.28 })
    );
    this.outerBox.position.set(0, 1.5, -1.65);
    this.roomGroup.add(this.outerBox);

    // Facing Serene Sculptural Figure ("他者 / OTHER") at z = -3.3 standing opposite you across the cup!
    this.otherGroup = new THREE.Group();
    this.otherGroup.position.set(0, 0, -3.3);
    const figMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.1 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.56, 10, 20), figMat);
    torso.position.y = 1.05;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 18), figMat);
    head.position.y = 1.56;
    // Two calm subtle eyes facing you (+Z)
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), eyeMat);
    eL.position.set(-0.045, 1.58, 0.118);
    const eR = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), eyeMat);
    eR.position.set(0.045, 1.58, 0.118);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.04, 32), stoneMat);
    pedestal.position.y = 0.02;
    this.otherGroup.add(torso, head, eL, eR, pedestal);
    this.roomGroup.add(this.otherGroup);

    this.otherLabel = makeHoloLabel('他者（見られる側／向こうの観察点）', { w: 1.05, h: 0.16, color: '#b45309', fontSize: 24 });
    this.otherLabel.position.set(0, 1.92, -3.3);
    this.roomGroup.add(this.otherLabel);
  }

  // ---- Mode A: Width (visible cobalt surface) vs Invisible Depth Axis (golden axis piercing straight into YOU!) ----
  _buildDepthPerceptionLayer() {
    this.depthGroup = new THREE.Group();
    this.stageGroup.add(this.depthGroup);

    // Visible "WIDTH" frame (左右・上下の2次元的広がり = 見えている面) around the cup at z = -1.65
    const widthRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.012, 10, 48),
      new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.85 })
    );
    widthRing.position.set(0, 1.25, -1.65);
    const widthCrossH = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.012, 0.012),
      new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.7 })
    );
    widthCrossH.position.set(0, 1.25, -1.65);
    const widthCrossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 1.3, 0.012),
      new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.7 })
    );
    widthCrossV.position.set(0, 1.25, -1.65);
    this.depthGroup.add(widthRing, widthCrossH, widthCrossV);

    // Invisible "DEPTH AXIS" (前↔後 = 虚軸／知覚を生み出す軸) piercing directly from the cup into YOUR eye origin!
    this.depthRay = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 3.2, 12).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706', transparent: true, opacity: 0.88 })
    );
    this.depthRay.position.set(0, 1.25, -1.65);
    this.depthGroup.add(this.depthRay);

    // Concentric radial depth ripples propagating between the cup and your unseen observer center
    this.depthRipples = [];
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.18 + i * 0.14, 0.006, 8, 48),
        new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.45 })
      );
      r.position.set(0, 1.25, -0.35 - i * 0.48);
      this.depthRipples.push(r);
      this.depthGroup.add(r);
    }

    const labW = makeHoloLabel('幅（左右・上下）＝ 外に見える2次元の広がり', { w: 1.25, h: 0.16, color: '#0284c7', fontSize: 24 });
    labW.position.set(0.95, 1.72, -1.65);
    const labD = makeHoloLabel('奥行（前後）＝ あなた自身を貫く「見えない軸」', { w: 1.28, h: 0.16, color: '#b45309', fontSize: 24 });
    labD.position.set(-0.95, 1.72, -1.65);
    this.depthGroup.add(labW, labD);
  }

  // ---- Mode B: Self-Other Dual Spatial Inversion (Kepler Star Octahedron / Dual Interlocking Spheres) ----
  _buildDualSelfOther() {
    this.dualGroup = new THREE.Group();
    this.dualGroup.position.set(0, 1.38, -1.65); // exact midpoint between You (z=0) and Other (z=-3.3)!
    this.stageGroup.add(this.dualGroup);

    // Self-side Tetrahedron (cobalt: seeing space / 自己側)
    this.tetSelf = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.82, 0),
      new THREE.MeshBasicMaterial({ color: '#0284c7', wireframe: true, transparent: true, opacity: 0.85 })
    );
    const tetSelfSkin = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.81, 0),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
    );
    this.tetSelf.add(tetSelfSkin);

    // Other-side Inverted Tetrahedron (amber: seen space / 他者側) -> interlocked = Kepler Star Octahedron (星型八面体)!
    this.tetOther = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.82, 0),
      new THREE.MeshBasicMaterial({ color: '#d97706', wireframe: true, transparent: true, opacity: 0.85 })
    );
    this.tetOther.rotation.set(Math.PI, 0, Math.PI / 2);
    const tetOtherSkin = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.81, 0),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
    );
    this.tetOther.add(tetOtherSkin);

    // Dual interlocking spheres (Self horizon sphere + Other horizon sphere touching at the shared cup!)
    this.sphSelf = new THREE.Mesh(
      new THREE.SphereGeometry(1.62, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#0284c7', wireframe: true, transparent: true, opacity: 0.14 })
    );
    this.sphSelf.position.z = 1.65; // centered on YOU
    this.sphOther = new THREE.Mesh(
      new THREE.SphereGeometry(1.62, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#d97706', wireframe: true, transparent: true, opacity: 0.14 })
    );
    this.sphOther.position.z = -1.65; // centered on OTHER

    this.dualGroup.add(this.tetSelf, this.tetOther, this.sphSelf, this.sphOther);

    const lab = makeHoloLabel('自他の双対空間（星型八面体）\nあなたの「奥行」は、他者から見ると「幅」になる', {
      w: 1.48, h: 0.2, color: '#0f172a', fontSize: 24,
    });
    lab.position.set(0, 1.15, 0);
    this.dualGroup.add(lab);
  }

  // ---- Mode C: Real 3D Conformal Sphere Inversion (p' = R² * p / |p|²) turning Inside & Outside Inside-Out! ----
  _buildSphereInversionField() {
    this.invertGroup = new THREE.Group();
    this.invertGroup.position.set(0, 1.5, -1.65);
    this.stageGroup.add(this.invertGroup);

    // Translucent Inversion Boundary Sphere (radius R = 1.55m)
    this.invSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 32, 20),
      new THREE.MeshBasicMaterial({ color: '#0284c7', wireframe: true, transparent: true, opacity: 0.2 })
    );
    this.invertGroup.add(this.invSphere);

    // 3D lattice of architectural markers (outer world cubes [cobalt] & inner micro-pearls [amber])
    // Under inversion, the tiny amber inner cluster EXPANDS to become the vast enclosing universe,
    // while the outer cobalt room FOLDS INWARD inside your perception!
    const COUNT = 160;
    this.invMeshes = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.065, 0),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, metalness: 0.2 }),
      COUNT
    );
    this.invMeshes.frustumCulled = false;
    this._invNodes = [];
    this._tm = new THREE.Matrix4();
    this._tp = new THREE.Vector3();
    this._ts = new THREE.Vector3();
    this._tq = new THREE.Quaternion();
    const cOuter = new THREE.Color('#0284c7');
    const cInner = new THREE.Color('#d97706');

    for (let i = 0; i < COUNT; i++) {
      const isInner = i < 60;
      const u = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const dir = new THREE.Vector3(Math.cos(phi) * s, u * 0.85, Math.sin(phi) * s).normalize();
      const r0 = isInner ? (0.42 + Math.random() * 0.65) : (2.1 + Math.random() * 3.2);
      const p0 = dir.clone().multiplyScalar(r0);
      // Conformal sphere inversion across R = 1.55: r1 = R^2 / r0
      const R = 1.55;
      const r1 = (R * R) / Math.max(0.35, r0);
      const p1 = dir.clone().multiplyScalar(r1);
      this._invNodes.push({ p0, p1, isInner, phase: i * 0.3 });
      this.invMeshes.setColorAt(i, isInner ? cInner : cOuter);
    }
    if (this.invMeshes.instanceColor) this.invMeshes.instanceColor.needsUpdate = true;
    this.invertGroup.add(this.invMeshes);

    const lab = makeHoloLabel('内と外の球面反転 (r → R² / r)\n小さな「内なる中心」が世界全体を包む器へひっくり返る', {
      w: 1.55, h: 0.2, color: '#0f172a', fontSize: 23,
    });
    lab.position.set(0, 1.38, 0);
    this.invertGroup.add(lab);
  }

  setMode(m) {
    this.mode = m;
    this.depthGroup.visible = m === 'depth';
    this.dualGroup.visible = m === 'dual';
    this.invertGroup.visible = m === 'invert';
    this.roomGroup.visible = m !== 'invert';
    this.targetInv = m === 'invert' ? 0.85 : 0.72;
    this.app.audio.chime(m === 'invert' ? 660 : m === 'dual' ? 587 : 528, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.darkTarget = 0.0;
    this.app.env.state.accent.set('#d97706');
    this.app.audio.setAtmosphere({ baseFreq: 108, cutoff: 260, shimmer: 0.25, shimmerFreq: 528 });
  }

  exit() {
    this.app.env.state.inversion = 0;
  }

  setSlider(v) {
    this.targetInv = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:depth') this.setMode('depth');
    else if (id === 'act:dual') this.setMode('dual');
    else if (id === 'act:invert') this.setMode('invert');
    else if (id === 'act:flipview') {
      this.viewFromOther = !this.viewFromOther;
      this.app.audio.chime(this.viewFromOther ? 740 : 494, true);
    }
  }

  getUIState() {
    const pct = Math.round(this.inversion * 100);
    if (this.mode === 'depth') {
      return {
        telemetry: `NOOS [幅と奥行]  |  反転度: ${pct}%  |  ${pct < 40 ? 'ψ3 客観箱空間 (外面)' : 'ψ4 知覚空間 (内面)'}`,
        insight: pct < 40
          ? '【通常の錯覚 ψ3】部屋という箱の中に自分とカップが並んでいると頭で思っている状態。'
          : '【ヌース知覚 ψ4】青い「幅」は外に見える面。金色の「奥行」はあなた自身を貫く見えない意識の軸！',
        slider: { label: '外面 (ψ3) ↔ 内面 (ψ4)', value: this.targetInv, readout: `${pct}%` },
        actions: [
          { id: 'act:depth', label: '① 幅と奥行', active: true },
          { id: 'act:dual', label: '② 自他の反転' },
          { id: 'act:invert', label: '③ 内外の球面反転', hot: true },
        ],
      };
    }
    if (this.mode === 'dual') {
      return {
        telemetry: `NOOS [自他の双対空間]  |  視点: ${this.viewFromOther ? '他者側 (反転視点)' : '自己側'}  |  星型八面体構造`,
        insight: 'あなたの前にある「見えない奥行」は、向かいの他者からは「横の幅」として見えている。2つの空間が反転して噛み合う。',
        slider: { label: '双対空間の可視化', value: this.targetInv, readout: `${pct}%` },
        actions: [
          { id: 'act:depth', label: '① 幅と奥行' },
          { id: 'act:flipview', label: this.viewFromOther ? '⇄ 自己側へ戻る' : '⇄ 他者の視点へ反転', hot: true, active: this.viewFromOther },
          { id: 'act:invert', label: '③ 内外の球面反転' },
        ],
      };
    }
    return {
      telemetry: `NOOS [内と外の球面反転]  |  反転率: ${pct}%  |  変換 r → R² / r`,
      insight: pct > 55
        ? '【反転完了】頭の中の小さな点(金)が世界を包む器へ広がり、外の宇宙(青)が知覚の内側へ折り畳まれた！'
        : 'スライダーを右へ：外側の世界(青)と内側の中心(金)が、境界球面を通して滑らかに裏返る。',
      slider: { label: '通常空間 ↔ 球面反転', value: this.targetInv, readout: `${pct}%` },
      actions: [
        { id: 'act:depth', label: '① 幅と奥行' },
        { id: 'act:dual', label: '② 自他の反転' },
        { id: 'act:invert', label: '③ 内外の球面反転', active: true, hot: true },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetInv = THREE.MathUtils.clamp(this.targetInv + stickY * dt * 0.45, 0, 1);

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        if (this.mode === 'dual') this.onAction('act:flipview');
        else this.targetInv = this.targetInv > 0.5 ? 0.0 : 1.0;
        h.haptic(0.4, 30);
      }
    }

    this.inversion = THREE.MathUtils.lerp(this.inversion, this.targetInv, Math.min(1, dt * 5));
    this.viewBlend = THREE.MathUtils.lerp(this.viewBlend, this.viewFromOther ? 1 : 0, Math.min(1, dt * 4));

    // Smoothly rotate stage around midpoint z = -1.65 when flipping to Other's perspective!
    const pivotZ = -1.65;
    const ang = this.viewBlend * Math.PI;
    this.stageGroup.position.set(Math.sin(ang) * pivotZ, 0, pivotZ - Math.cos(ang) * pivotZ);
    this.stageGroup.rotation.y = ang;

    // Outer box fades as inner depth perception awakens
    this.outerBox.material.opacity = THREE.MathUtils.lerp(0.32, 0.04, this.inversion);
    this.app.env.state.inversion = this.mode === 'invert' ? this.inversion : 0;

    if (this.mode === 'depth') {
      this.depthRay.scale.set(1 + this.inversion * 0.5, 1, 1 + this.inversion * 0.5);
      this.depthRipples.forEach((r, i) => {
        const flow = ((t * 0.45 + i / 6) % 1);
        r.position.z = -3.0 + flow * 2.85; // flowing along the invisible depth axis straight into YOU!
        r.scale.setScalar(0.5 + (1 - flow) * 1.15);
        r.material.opacity = this.inversion * 0.55 * Math.sin(flow * Math.PI);
      });
    } else if (this.mode === 'dual') {
      this.tetSelf.rotation.y = t * 0.35;
      this.tetOther.rotation.y = -t * 0.35;
      const sc = 0.45 + this.inversion * 0.65;
      this.tetSelf.scale.setScalar(sc);
      this.tetOther.scale.setScalar(sc);
      this.sphSelf.material.opacity = 0.06 + this.inversion * 0.14;
      this.sphOther.material.opacity = 0.06 + this.inversion * 0.14;
    } else if (this.mode === 'invert') {
      this.invSphere.rotation.y = t * 0.12;
      for (let i = 0; i < this._invNodes.length; i++) {
        const n = this._invNodes[i];
        this._tp.lerpVectors(n.p0, n.p1, this.inversion);
        // Gentle orbital breath
        const rot = t * 0.16 * (n.isInner ? 1 : -1);
        const cx = this._tp.x * Math.cos(rot) - this._tp.z * Math.sin(rot);
        const cz = this._tp.x * Math.sin(rot) + this._tp.z * Math.cos(rot);
        this._tp.x = cx;
        this._tp.z = cz;
        const sc = n.isInner ? (0.45 + this.inversion * 1.35) : (1.5 - this.inversion * 0.95);
        this._ts.setScalar(sc);
        this._tm.compose(this._tp, this._tq, this._ts);
        this.invMeshes.setMatrixAt(i, this._tm);
      }
      this.invMeshes.instanceMatrix.needsUpdate = true;
    }
  }
}
