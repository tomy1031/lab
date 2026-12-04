// js/realms/dimensions.js — Realm 04: 四次元と高次元 (Pure Perspective-Dimension Switching!)
//   1) ① 2Dの目 ⇄ 3Dの目 : Drop down to flat 2D eye-level -> the sealed 4-wall room is an impenetrable line hiding the Golden Apple;
//      rise UP into the 3rd dimension -> the entire sealed room opens transparently before your eyes!
//   2) ② 3Dの目 ⇄ 4Dの目 : Watch a 4D Hypersphere pass through our 3D room:
//      - 3D Eye: A sphere magically appears out of thin air (dot -> huge ball -> dot -> vanishes)!
//      - 4D Eye: Step into the 4th axis (W) and see it was ONE continuous solid 4D body slicing straight through our 3D plane!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SUBS = [
  { id: 'flat23', tab: '① 2Dの目 ⇄ 3Dの目' },
  { id: 'slice34', tab: '② 3Dの目 ⇄ 4Dの目' },
];

export class DimensionsRealm {
  constructor(app) {
    this.app = app;
    this.id = 'dimensions';
    this.shortLabel = '04 高次元の視点';
    this.title = '04 // 次元が上がると世界の見え方が変わる';
    this.group = new THREE.Group();

    this.subIdx = 0;
    this.val = 0.0;
    this.targetVal = 0.0;

    this._buildFlatland2D3D();
    this._buildHypersphere3D4D();
    this.setSub(0, false);
  }

  // ---- Sub-Screen 0: Drop to 2D Flat Eye-Level vs Rise into 3D Bird's-Eye! ----
  _buildFlatland2D3D() {
    const assets = this.app.assets;
    this.flatPivot = new THREE.Group();
    this.group.add(this.flatPivot);

    // Closed 4-wall square room centered at (0, 1.55, -2.5)
    // When flatPivot.rotation.x = 0: you look DEAD EDGE-ON (2D resident's eye!) -> front wall completely hides the Golden Apple inside!
    // When flatPivot.rotation.x = 1.12 rad: you rise UP into the 3rd dimension -> the entire sealed room & Golden Apple inside become 100% open!
    this.flatPivot.position.set(0, 1.55, -2.5);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.04, 3.8),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.7 })
    );
    this.flatPivot.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45 });
    for (const [x, z, w, d] of [[0, 0.95, 1.95, 0.12], [0, -0.95, 1.95, 0.12], [-0.95, 0, 0.12, 1.95], [0.95, 0, 0.12, 1.95]]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 0.48, d), wallMat);
      wall.position.set(x, 0.24, z);
      this.flatPivot.add(wall);
    }

    // Golden Apple hidden inside the closed 2D room (COMPLETELY INVISIBLE at 2D edge-on view!)
    this.hiddenApple = assets.spawn('apple');
    this.hiddenApple.scale.setScalar(0.55);
    this.hiddenApple.position.set(0, 0.04, 0);
    // Flat 2D Resident trapped outside the closed room who can ONLY see the dark wall!
    const resident2D = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.06, 20),
      new THREE.MeshBasicMaterial({ color: '#0284c7' })
    );
    resident2D.position.set(0, 0.05, 1.48);
    this.flatPivot.add(this.hiddenApple, resident2D);

    this.flatBadge = makeBadge('2D住人の視点：壁しか見えず、中の宝は存在すら見えない！', {
      w: 1.82, h: 0.22, color: '#0284c7', fontSize: 27,
    });
    this.flatBadge.position.set(0, 2.38, -2.5);
    this.group.add(this.flatBadge);
  }

  // ---- Sub-Screen 1: 4D Hypersphere Slicing Through Our 3D Space (3D Eye vs 4D Eye!) ----
  _buildHypersphere3D4D() {
    this.sliceGroup = new THREE.Group();
    this.group.add(this.sliceGroup);

    // Our 3D "Present Slice" Room Frame
    const roomEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(2.8, 2.2, 2.2)),
      new THREE.LineBasicMaterial({ color: '#38bdf8' })
    );
    roomEdges.position.set(0, 1.45, -2.8);
    this.sliceGroup.add(roomEdges);

    // 3D Cross-section Sphere (pops out of nowhere -> grows -> shrinks -> vanishes in 3D view!)
    this.sliceBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 32, 24),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.28, metalness: 0.35 })
    );
    this.sliceBall.position.set(0, 1.45, -2.8);
    this.sliceGroup.add(this.sliceBall);

    // 4D W-Axis Ghost Sequence (ONLY visible when switching to 4D Eye!) showing the continuous 4D Hypersphere along W!
    this.wAxisGroup = new THREE.Group();
    this.wAxisGroup.position.set(0, 1.45, -2.8);
    for (let i = -4; i <= 4; i++) {
      const r = Math.sqrt(Math.max(0.04, 1 - (i / 4.4) * (i / 4.4))) * 0.85;
      const ghost = new THREE.Mesh(
        new THREE.SphereGeometry(r, 20, 14),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.32 })
      );
      ghost.position.x = i * 0.55;
      this.wAxisGroup.add(ghost);
    }
    this.wAxisGroup.visible = false;
    this.sliceGroup.add(this.wAxisGroup);

    this.sliceBadge = makeBadge('3Dの目：何もない空中に球が生まれて消える（4D物体の断面！）', {
      w: 1.88, h: 0.22, color: '#fbbf24', bg: 'rgba(10,16,30,0.9)', border: '#fbbf24', fontSize: 26,
    });
    this.sliceBadge.position.set(0, 2.75, -2.8);
    this.sliceGroup.add(this.sliceBadge);
  }

  setSub(idx, playSound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = SUBS[this.subIdx].id;
    this.flatPivot.visible = id === 'flat23';
    this.flatBadge.visible = id === 'flat23';
    this.sliceGroup.visible = id === 'slice34';
    this.targetVal = 0.0;
    this.val = 0.0;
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
    if (id === 'act:flip') {
      this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
      this.app.audio.chime(this.targetVal > 0.5 ? 784 : 460, true);
    } else if (id === 'act:next') {
      this.setSub(this.subIdx + 1, true);
    }
  }

  getUIState() {
    const id = SUBS[this.subIdx].id;
    const k = this.val;
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));

    if (id === 'flat23') {
      return {
        headline: k > 0.55
          ? '【3Dの目】1つ上の次元へ上がると密室の中が丸見え！だから4次元からは私たちの体の中も全部見通せる'
          : '【2D住人の目】床スレスレから見ると壁しか見えず、密室の中の宝は存在すら見えない—上へ上がってみて！',
        subTabs,
        slider: { label: '2D住人の目 ↔ 3Dの目（上へ上がる）', value: this.targetVal, readout: k > 0.55 ? '3Dの目（丸見え！）' : '2Dの目（壁だけ）' },
        actions: [
          { id: 'act:flip', label: k > 0.5 ? '⬇ 2D住人の目へ降りる' : '⬆ 3Dの目へ浮かび上がる！', hot: true, active: k > 0.5 },
          { id: 'act:next', label: '次へ：3Dの目 ⇄ 4Dの目 ▶' },
        ],
      };
    }

    return {
      headline: k > 0.55
        ? '【4Dの目】消えてなどいなかった！4番目の軸(W)に沿って1本の連続体が通り抜けていただけだった！'
        : '【3Dの目】空中に突然「点→球→点」と現れて消える不思議な物体—4次元の目へ切り替えて正体を見てみよう',
      subTabs,
      slider: { label: '3Dの目 ↔ 4Dの目（W軸を開く）', value: this.targetVal, readout: k > 0.55 ? '4Dの目（全体が見える）' : '3Dの目（断面だけ）' },
      actions: [
        { id: 'act:flip', label: k > 0.5 ? '◀ 3Dの目（断面だけ）へ戻す' : '✦ 4Dの目（W軸）を開く！', hot: true, active: k > 0.5 },
        { id: 'act:next', label: '最初へ：2Dの目 ⇄ 3Dの目 ▶' },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetVal = THREE.MathUtils.clamp(this.targetVal + stickY * dt * 0.48, 0, 1);

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.onAction('act:flip');
        h.haptic(0.45, 30);
      }
    }

    this.val = THREE.MathUtils.lerp(this.val, this.targetVal, Math.min(1, dt * 4.5));
    const k = this.val;
    const id = SUBS[this.subIdx].id;

    if (id === 'flat23') {
      this.app.env.state.darkTarget = 0.0;
      // Rotate board from dead edge-on (0 rad = 2D flatland eye!) -> tilted 66° (1.15 rad = 3D bird's-eye!)
      this.flatPivot.rotation.x = k * 1.15;
      this.flatPivot.position.y = THREE.MathUtils.lerp(1.42, 1.15, k);
      this.hiddenApple.rotation.y = t * 1.1;
      const is3D = k > 0.55;
      if (is3D !== this._lastIs3D) {
        this._lastIs3D = is3D;
        this.flatBadge.userData.updateText(
          is3D ? '3Dの目：1つ上の次元から見ると、閉じた密室の中が全部丸見え！' : '2D住人の視点：壁しか見えず、中の宝は存在すら見えない！',
          is3D ? '#b45309' : '#0284c7'
        );
      }
    } else {
      this.app.env.state.darkTarget = 0.9;
      // 4D Hypersphere passing smoothly through our 3D room along W!
      const wPos = Math.sin(t * 1.05); // -1 .. +1
      const sliceR = Math.sqrt(Math.max(0, 1 - wPos * wPos));
      this.sliceBall.scale.setScalar(Math.max(0.01, sliceR));
      this.sliceBall.visible = sliceR > 0.04;
      this.sliceBall.position.x = k * wPos * 2.2;

      this.wAxisGroup.visible = k > 0.15;
      this.wAxisGroup.scale.setScalar(THREE.MathUtils.smoothstep(k, 0.15, 0.85));
      const is4D = k > 0.55;
      if (is4D !== this._lastIs4D) {
        this._lastIs4D = is4D;
        this.sliceBadge.userData.updateText(
          is4D ? '4Dの目：消えていた訳ではない—W軸に沿って連続体が存在していた！' : '3Dの目：何もない空中に球が生まれて消える（4D物体の断面！）',
          is4D ? '#38bdf8' : '#fbbf24', 'rgba(10,16,30,0.9)', is4D ? '#38bdf8' : '#fbbf24'
        );
      }
    }
  }
}
