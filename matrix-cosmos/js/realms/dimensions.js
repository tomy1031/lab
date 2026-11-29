// js/realms/dimensions.js — Realm 04: 四次元と隠れた次元 (Zero-Jargon Embodied Higher Dimensions)
// 3 concrete, zero-math miracles:
// 1) Locked-Room Miracle (2D Table -> 3D Sealed Glass Room -> 4th Dimension): lift a Golden Apple out of a sealed room without breaking a wall!
// 2) Time Becomes a Street (4D Spacetime): Child -> Youth -> Adult -> Elder & Sapling -> Apple Tree all stand simultaneously along one path!
// 3) Tightrope Walker vs Ant (Hidden Extra Dimensions): zoom 40x onto a thin rope until its hidden 360° circular dimension opens wide!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

export class DimensionsRealm {
  constructor(app) {
    this.app = app;
    this.id = 'dimensions';
    this.shortLabel = '04 四次元と高次元';
    this.title = '04 // 見えない次元を体でつかむ';
    this.group = new THREE.Group();

    this.mode = 'vault'; // 'vault' | 'lifepath' | 'rope'
    this.sliderVal = 0.0;
    this.targetVal = 0.0;
    this._mixers = [];

    this._buildLockedVaultMiracle();
    this._build4DLifeStreet();
    this._buildTightropeAnt();
    this.setMode('vault');
  }

  // ---- Miracle 1: 2D Closed Square vs 3D Sealed Vault -> Escaping via the Next Dimension! ----
  _buildLockedVaultMiracle() {
    const assets = this.app.assets;
    this.vaultGroup = new THREE.Group();
    this.group.add(this.vaultGroup);

    // LEFT: 2D Flat World on a Table (x = -1.25, z = -2.2)
    const table2D = new THREE.Group();
    table2D.position.set(-1.25, 0.85, -2.2);
    table2D.rotation.x = 0.28; // tilted slightly toward viewer for crystal visibility
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.04, 1.3),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 })
    );
    table2D.add(board);

    // Closed 4-sided 2D wall (impossible to exit inside the 2D plane!)
    const wall2DMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 });
    for (const [wx, wz, ww, wd] of [[-0.25, -0.32, 0.64, 0.05], [-0.25, 0.32, 0.64, 0.05], [-0.55, 0, 0.05, 0.68], [0.05, 0, 0.05, 0.68]]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.05, wd), wall2DMat);
      w.position.set(wx, 0.04, wz);
      table2D.add(w);
    }
    // Flat 2D Golden Coin/Apple inside the 2D square
    this.apple2D = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.025, 24),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.5, roughness: 0.25 })
    );
    this.apple2D.position.set(-0.25, 0.04, 0);
    table2D.add(this.apple2D);

    // Flat 2D Guard figure standing outside on the right of the board
    const guard2D = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16),
      new THREE.MeshBasicMaterial({ color: '#0284c7' })
    );
    guard2D.position.set(0.52, 0.04, 0.25);
    table2D.add(guard2D);

    this.badge2D = makeBadge('2Dの密室：上から持ち上げれば出せる', { w: 1.35, h: 0.2, color: '#0284c7', fontSize: 30 });
    this.badge2D.position.set(-1.25, 1.85, -2.2);
    this.vaultGroup.add(table2D, this.badge2D);

    // RIGHT: Completely Sealed 6-Walled 3D Glass & Steel Vault (x = 1.15, z = -2.35)
    this.box3DGroup = new THREE.Group();
    this.box3DGroup.position.set(1.15, 1.15, -2.35);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.34,
      roughness: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const vaultBox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.86), glassMat);
    const vaultEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.86, 0.86, 0.86)),
      new THREE.LineBasicMaterial({ color: '#0f172a' })
    );
    this.box3DGroup.add(vaultBox, vaultEdges);

    // Real 3D Golden Apple locked inside all 6 solid walls!
    this.apple3D = assets.spawn('apple');
    this.apple3D.scale.setScalar(0.52);
    this.apple3D.position.set(0.85, 0.82, -2.35);

    // 3D Adult Guard watching in disbelief beside the sealed 3D vault!
    this.guard3D = assets.spawn('adult');
    this.guard3D.scale.setScalar(0.88);
    this.guard3D.position.set(2.05, 0, -2.35);
    this.guard3D.rotation.y = -0.55;

    this.badge3D = makeBadge('3Dの密室：4番目の方向へずらすと壁を通らずに出る！', {
      w: 1.65, h: 0.22, color: '#b45309', fontSize: 28,
    });
    this.badge3D.position.set(1.25, 2.05, -2.35);

    this.vaultGroup.add(this.box3DGroup, this.apple3D, this.guard3D, this.badge3D);
  }

  // ---- Miracle 2: 4D Spacetime — A Person's Entire Life & Tree Exist Simultaneously Like a Street! ----
  _build4DLifeStreet() {
    const assets = this.app.assets;
    this.lifeGroup = new THREE.Group();
    this.group.add(this.lifeGroup);

    const walkway = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.08, 1.6),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.75 })
    );
    walkway.position.set(0, 0.04, -3.1);
    this.lifeGroup.add(walkway);

    // 5 simultaneous moments along X from Childhood (-3.0m) -> Old Age (+3.0m)
    const stages = [
      { x: -3.0, pKey: 'child', pScale: 0.85, tKey: 'sapling', tScale: 0.35, label: 'こども時代' },
      { x: -1.5, pKey: 'child', pScale: 1.05, tKey: 'sapling', tScale: 0.72, label: '少年時代' },
      { x: 0.0, pKey: 'adult', pScale: 0.95, tKey: 'apple_tree', tScale: 0.65, label: 'おとな時代' },
      { x: 1.5, pKey: 'adult', pScale: 0.98, tKey: 'apple_tree', tScale: 0.92, label: '熟年時代' },
      { x: 3.0, pKey: 'elder', pScale: 0.98, tKey: 'apple_tree', tScale: 1.15, label: '老後', bench: true },
    ];

    this.lifeNodes = stages.map((st) => {
      const g = new THREE.Group();
      g.position.set(st.x, 0.08, -3.1);
      const person = st.pKey === 'elder' ? assets.spawnAnimated('elder', 'Idle', 0).root : assets.spawn(st.pKey);
      person.scale.setScalar(st.pScale);
      person.position.set(0, 0, 0.25);

      const tree = assets.spawn(st.tKey);
      tree.scale.setScalar(st.tScale);
      tree.position.set(0, 0, -0.42);
      g.add(person, tree);

      if (st.bench) {
        const b = assets.spawn('bench');
        b.scale.setScalar(0.55);
        b.position.set(0, 0, 0.05);
        g.add(b);
      }

      const tag = makeBadge(st.label, { w: 0.62, h: 0.14, color: '#334155', fontSize: 28 });
      tag.position.set(0, 2.35, 0);
      g.add(tag);

      this.lifeGroup.add(g);
      return g;
    });

    // Golden continuous 4D "Life Ribbon" connecting all ages into ONE unbroken 4D object!
    const curvePts = stages.map((s) => new THREE.Vector3(s.x, 1.05, -2.85));
    const ribbon = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 64, 0.035, 10, false),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.25, metalness: 0.4 })
    );
    this.lifeGroup.add(ribbon);

    // Movable "今 (NOW) 3D Slice Frame" sliding along the life path!
    this.nowFrame = new THREE.Group();
    const frameEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.15, 2.55, 1.85)),
      new THREE.LineBasicMaterial({ color: '#0284c7' })
    );
    const frameGlass = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 2.55, 1.85),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.16, depthWrite: false })
    );
    const nowTag = makeBadge('「今」という断面', { w: 0.85, h: 0.18, color: '#0284c7', fontSize: 34 });
    nowTag.position.y = 1.52;
    this.nowFrame.add(frameEdges, frameGlass, nowTag);
    this.nowFrame.position.set(0, 1.32, -3.1);
    this.lifeGroup.add(this.nowFrame);
  }

  // ---- Miracle 3: Tightrope Walker vs Ant — How Extra Dimensions Hide Right in Plain Sight! ----
  _buildTightropeAnt() {
    const assets = this.app.assets;
    this.ropeWorld = new THREE.Group();
    this.group.add(this.ropeWorld);

    // Two tall Street Lamps holding a taut horizontal Rope at y = 1.48, z = -2.4
    for (const sx of [-3.2, 3.2]) {
      const lamp = assets.spawn('lamp');
      lamp.scale.setScalar(0.65);
      lamp.position.set(sx, 0, -2.4);
      this.ropeWorld.add(lamp);
    }

    // The Rope itself (from afar looks like a 1.6cm thin line; zoomed 35x becomes a huge round log!)
    this.ropeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 6.6, 32, 1).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.65 })
    );
    this.ropeMesh.position.set(0, 1.48, -2.4);
    this.ropeWorld.add(this.ropeMesh);

    // Glowing circular "Hidden Dimension" rings wrapped 360° around the rope (invisible when small, huge when zoomed!)
    this.curledRings = [];
    for (let i = -6; i <= 6; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.031, 0.0025, 10, 48).rotateY(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.85 })
      );
      r.position.set(i * 0.18, 1.48, -2.4);
      this.curledRings.push(r);
      this.ropeWorld.add(r);
    }

    // Big Human Acrobat on the rope (can ONLY move Left <-> Right = 1D!)
    this.humanWalker = assets.spawn('adult');
    this.humanWalker.scale.setScalar(0.78);
    this.humanWalker.position.set(-0.9, 1.505, -2.4);
    this.humanWalker.rotation.y = Math.PI / 2;
    this.ropeWorld.add(this.humanWalker);

    // Tiny Ant / Micro-Foxes crawling 360° AROUND the rope's hidden circular dimension!
    this.antPivot = new THREE.Group();
    this.antPivot.position.set(0, 1.48, -2.4);
    for (let c = 0; c < 2; c++) {
      const carrier = new THREE.Group();
      carrier.rotation.x = c * Math.PI;
      const foxAnim = assets.spawnAnimated('fox', 'Walk', c * 0.4);
      foxAnim.root.scale.setScalar(0.032);
      foxAnim.root.position.set(c === 0 ? -0.02 : 0.02, 0.028, 0);
      foxAnim.root.rotation.y = Math.PI;
      if (foxAnim.mixer) this._mixers.push(foxAnim.mixer);
      carrier.add(foxAnim.root);
      this.antPivot.add(carrier);
    }
    this.ropeWorld.add(this.antPivot);
  }

  setMode(m) {
    this.mode = m;
    this.vaultGroup.visible = m === 'vault';
    this.lifeGroup.visible = m === 'lifepath';
    this.ropeWorld.visible = m === 'rope';
    this.targetVal = m === 'lifepath' ? 0.5 : 0.0;
    this.sliderVal = this.targetVal;
    this.app.audio.chime(m === 'vault' ? 587 : m === 'lifepath' ? 659 : 784, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 110, cutoff: 260, shimmer: 0.2, shimmerFreq: 587 });
  }

  exit() {}

  setSlider(v) {
    this.targetVal = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'sub:vault') { this.setMode('vault'); return; }
    if (id === 'sub:lifepath') { this.setMode('lifepath'); return; }
    if (id === 'sub:rope') { this.setMode('rope'); this.targetVal = 0.92; return; }
    if (id === 'act:vault') {
      if (this.mode === 'vault') {
        this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
        this.app.audio.chime(this.targetVal > 0.5 ? 880 : 440, true);
      } else this.setMode('vault');
    } else if (id === 'act:life') this.setMode('lifepath');
    else if (id === 'act:rope') {
      if (this.mode === 'rope') {
        this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
        this.app.audio.chime(this.targetVal > 0.5 ? 880 : 440, true);
      } else {
        this.setMode('rope');
        this.targetVal = 0.92;
      }
    }
  }

  getUIState() {
    const subTabs = [
      { id: 'sub:vault', label: '① 4次元の密室', active: this.mode === 'vault' },
      { id: 'sub:lifepath', label: '② 一生が並ぶ道', active: this.mode === 'lifepath' },
      { id: 'sub:rope', label: '③ 綱の上のアリ', active: this.mode === 'rope' },
    ];
    if (this.mode === 'vault') {
      const out = this.sliderVal > 0.65;
      return {
        headline: out
          ? '壁を1枚も壊さずに、4番目の方向を通って密室の外へ出た！'
          : '2Dの絵から上に持ち上げるのと同じことが、3Dの密室にも4次元からできる',
        subTabs,
        slider: { label: '次元をずらす', value: this.targetVal, readout: out ? '密室の外！' : '密室の中' },
        actions: [
          { id: 'act:vault', label: out ? '🍎 密室の中へもどす' : '🍎 4次元で密室から出す！', hot: true, active: out },
          { id: 'act:life', label: '次へ：一生が並ぶ道 ▶' },
        ],
      };
    }
    if (this.mode === 'lifepath') {
      return {
        headline: '4次元から見れば、「こども時代」も「老後」も消えておらず今ここに並んで存在している',
        subTabs,
        slider: { label: '「今」の場所を歩く', value: this.targetVal, readout: this.targetVal < 0.3 ? '過去側' : this.targetVal > 0.7 ? '未来側' : 'まん中' },
        actions: [
          { id: 'act:rope', label: '次へ：綱の上のアリ ▶', hot: true, active: false },
          { id: 'act:vault', label: '◀ 密室トリックへ' },
        ],
      };
    }
    const antView = this.sliderVal > 0.55;
    return {
      headline: antView
        ? 'アリの大きさになると、ただの線に「ぐるっと回る新しい方向」が現れる！'
        : '遠くからは「前と後ろ」しかない1本の細い綱に見える—アリの目線まで拡大してみよう',
      subTabs,
      slider: { label: '人間 ↔ アリの目', value: this.targetVal, readout: antView ? 'アリの目 (拡大)' : '人間の目' },
      actions: [
        { id: 'act:rope', label: antView ? '🧍 人間の大きさへ戻る' : '🐜 アリの大きさへ縮小！', hot: true, active: antView },
        { id: 'act:vault', label: '最初へ：4次元の密室 ▶' },
      ],
    };
  }

  update(dt, t, input) {
    for (const m of this._mixers) m.update(dt);

    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetVal = THREE.MathUtils.clamp(this.targetVal + stickY * dt * 0.48, 0, 1);

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
        h.haptic(0.45, 30);
      }
    }

    this.sliderVal = THREE.MathUtils.lerp(this.sliderVal, this.targetVal, Math.min(1, dt * 4.5));
    const k = this.sliderVal;

    if (this.mode === 'vault') {
      // 2D Apple lifts UP (into 3D) in an arc from inside closed square (-0.25) to outside (+0.48)!
      const liftArc = Math.sin(k * Math.PI);
      this.apple2D.position.set(THREE.MathUtils.lerp(-0.25, 0.48, k), 0.04 + liftArc * 0.38, -0.1);

      // 3D Apple shifts into 4th Dimension W: its 3D cross-section shrinks cleanly to 0 at W-peak (never touching the glass walls!)
      // and materializes solid outside at x = +1.82!
      const wScale = Math.max(0.02, Math.abs(Math.cos(k * Math.PI))) * 0.52;
      this.apple3D.scale.setScalar(wScale);
      const outX = k < 0.5 ? 1.15 : 1.85;
      this.apple3D.position.set(outX, 0.82 + liftArc * 0.15, -2.35);
      this.apple3D.rotation.y = t * 1.2 + k * Math.PI;
    } else if (this.mode === 'lifepath') {
      // Slide the "NOW" portal frame smoothly from Childhood (-3.0m) to Old Age (+3.0m)
      this.nowFrame.position.x = THREE.MathUtils.lerp(-3.0, 3.0, k);
    } else if (this.mode === 'rope') {
      // Zoom the Rope World up to 15x around the rope axis (0, 1.48, -2.4) so both top & bottom of the 360° loop and climbers are crystal clear!
      const zoom = Math.pow(15, k);
      const pivot = new THREE.Vector3(0, 1.48, -2.4);
      const targetAnchor = new THREE.Vector3(0, 1.36, -2.05);
      this.ropeWorld.scale.setScalar(zoom);
      this.ropeWorld.position.copy(targetAnchor).sub(pivot.clone().multiplyScalar(zoom));

      this.humanWalker.visible = k < 0.45;
      this.antPivot.rotation.x = t * 1.35; // Tiny climbers walk 360° around the hidden circular dimension!
    }
  }
}
