// js/realms/gravity.js — Realm 03: 重力の正体 (3 Focused Sub-Screens — Kills "So What?"!)
//   1) ① 空間が流れ落ちる川 : Huge illuminated 3D funnel of flowing space pouring into a Star;
//      steer a Rowing Boat DEAD STRAIGHT and watch the flowing river of space sweep it into orbit!
//   2) ② 星のそばで超早送り : Step down onto the island beside the Black Hole -> YOUR windmill is normal 1x,
//      while the sky village above whirls at 20x fast-forward!
//   3) ③ 光すら曲がるリング : Slide the Black Hole directly across a distant Lighthouse -> watch 1 tower split
//      into 2 mirrored towers and fuse into a luminous Einstein Ring!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SUBS = [
  { id: 'river', tab: '① 空間が流れ落ちる川' },
  { id: 'time', tab: '② 星のそばで超早送り' },
  { id: 'lens', tab: '③ 光が曲がるリング' },
];

export class GravityRealm {
  constructor(app) {
    this.app = app;
    this.id = 'gravity';
    this.shortLabel = '03 重力の正体';
    this.title = '03 // なぜ物は落ち、時間がずれるのか';
    this.group = new THREE.Group();

    this.subIdx = 0;
    this.sceneRig = new THREE.Group();
    this.group.add(this.sceneRig);

    this.center = new THREE.Vector3(0, 1.35, -4.2);
    this.mass = 0.78;
    this.nearHorizon = false;
    this.camBlend = 0;
    this.lensAlign = 0.72; // 0 = off to side (1 tower), 1 = dead center (Einstein Ring!)
    this._boatTimer = 0;

    this._buildCenterStar();
    this._buildSpaceWaterfall();
    this._buildTwoIslands();
    this._buildLensedLighthouse();
    this._buildBoats();
    this.setSub(0, false);
  }

  _buildCenterStar() {
    this.bhGroup = new THREE.Group();
    this.bhGroup.position.copy(this.center);
    this.sceneRig.add(this.bhGroup);

    this.horizon = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#020617' })
    );
    this.photonRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.026, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.95 })
    );
    this.accDisk = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1.9, 64).rotateX(Math.PI / 2 - 0.22),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
    );
    this.bhGroup.add(this.horizon, this.photonRing, this.accDisk);
  }

  // Unmistakable contracting luminous waterfall rings of space pouring into the heavy star!
  _buildSpaceWaterfall() {
    this.waterfallGroup = new THREE.Group();
    this.waterfallGroup.position.copy(this.center);
    this.sceneRig.add(this.waterfallGroup);

    this.flowRings = [];
    for (let i = 0; i < 10; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(1.0, 0.014, 10, 64).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.65 })
      );
      this.waterfallGroup.add(r);
      this.flowRings.push({ mesh: r, phase: i / 10 });
    }
  }

  _buildTwoIslands() {
    const assets = this.app.assets;
    this.islandsGroup = new THREE.Group();
    this.sceneRig.add(this.islandsGroup);

    const makeIsland = (pos, labelText, labelCol) => {
      const g = new THREE.Group();
      g.position.copy(pos);

      const rock = new THREE.Mesh(
        new THREE.CylinderGeometry(1.25, 0.72, 0.45, 12),
        new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85, flatShading: true })
      );
      rock.position.y = -0.22;
      const grass = new THREE.Mesh(
        new THREE.CylinderGeometry(1.28, 1.25, 0.08, 12),
        new THREE.MeshStandardMaterial({ color: '#84cc16', roughness: 0.8 })
      );
      grass.position.y = 0.02;
      g.add(rock, grass);

      const wm = assets.spawn('windmill');
      wm.scale.setScalar(0.2);
      wm.position.set(-0.32, 0.05, -0.15);
      const sails = wm.getObjectByName('sails');

      const ct = assets.spawn('clock_tower');
      ct.scale.setScalar(0.16);
      ct.position.set(0.45, 0.05, -0.2);
      const hands = [];
      for (const s of ['front', 'right', 'back', 'left']) {
        const mh = ct.getObjectByName(`minute-hand-${s}`);
        if (mh) hands.push(mh);
      }

      const tree = assets.spawn('apple_tree');
      tree.scale.setScalar(0.28);
      tree.position.set(0.15, 0.05, 0.45);
      const person = assets.spawn('adult');
      person.scale.setScalar(0.42);
      person.position.set(-0.05, 0.05, 0.35);

      const badge = makeBadge(labelText, {
        w: 1.25, h: 0.24, color: labelCol, bg: 'rgba(10,16,30,0.9)', border: labelCol, fontSize: 32,
      });
      badge.position.set(0, 2.38, 0);

      g.add(wm, ct, tree, person, badge);
      this.islandsGroup.add(g);
      return { group: g, sails, hands, badge };
    };

    this.highIsland = makeIsland(new THREE.Vector3(-2.35, 2.28, -5.6), '遠い村：ふつうの速さ', '#38bdf8');
    this.lowIsland = makeIsland(new THREE.Vector3(1.55, 0.65, -4.0), '星のそば：ほぼ止まる！', '#f59e0b');
  }

  _buildLensedLighthouse() {
    const assets = this.app.assets;
    this.lensGroup = new THREE.Group();
    this.sceneRig.add(this.lensGroup);

    this.trueLighthouse = assets.spawn('lighthouse');
    this.trueLighthouse.scale.setScalar(0.36);
    this.trueLighthouse.position.set(0, 0.2, -9.8);
    this.lensGroup.add(this.trueLighthouse);

    this.ghostLeft = assets.makeGhost(assets.spawn('lighthouse'), '#bae6fd', 0.68);
    this.ghostLeft.scale.setScalar(0.36);
    this.ghostRight = assets.makeGhost(assets.spawn('lighthouse'), '#bae6fd', 0.68);
    this.ghostRight.scale.setScalar(0.36);
    this.lensGroup.add(this.ghostLeft, this.ghostRight);

    // Complete glowing Einstein Ring when aligned dead-center!
    this.einsteinRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.045, 16, 64),
      new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.0 })
    );
    this.einsteinRing.position.set(0, 1.35, -4.3);
    this.lensGroup.add(this.einsteinRing);

    // Visible curved golden light rays bending around BOTH sides of the Black Hole from the lighthouse behind it!
    const makeRayCurve = (sign) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.35, -9.8),
        new THREE.Vector3(sign * 1.45, 1.35, -7.0),
        new THREE.Vector3(sign * 1.35, 1.35, -4.3),
        new THREE.Vector3(sign * 0.65, 1.42, -2.0),
      ]);
      return new THREE.Mesh(
        new THREE.TubeGeometry(curve, 36, 0.02, 8, false),
        new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.78 })
      );
    };
    this.rayLeft = makeRayCurve(-1);
    this.rayRight = makeRayCurve(1);
    this.lensGroup.add(this.rayLeft, this.rayRight);
  }

  _buildBoats() {
    const assets = this.app.assets;
    this.boatsGroup = new THREE.Group();
    this.sceneRig.add(this.boatsGroup);
    this.boats = [];
    const TRAIL = 56;
    for (let i = 0; i < 6; i++) {
      const boat = assets.spawn('boat');
      boat.scale.setScalar(0.22);
      boat.visible = false;

      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
      const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: '#fbbf24' }));
      trail.visible = false;

      this.boatsGroup.add(boat, trail);
      this.boats.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        history: [],
        age: 0,
        boat,
        trail,
        TRAIL,
      });
    }
  }

  launchBoat(impactZ = null) {
    const b = this.boats.find((x) => !x.active) || this.boats[0];
    b.active = true;
    b.age = 0;
    b.history.length = 0;
    const zOff = impactZ ?? (1.4 + Math.random() * 0.55);
    b.pos.set(this.center.x + 4.2, this.center.y - 0.12, this.center.z + zOff);
    b.vel.set(-2.6, 0, 0);
    b.boat.visible = b.trail.visible = true;
    this.app.audio.photonLaunch(0.95);
  }

  setSub(idx, playSound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = SUBS[this.subIdx].id;

    this.waterfallGroup.visible = id === 'river';
    this.boatsGroup.visible = id === 'river';
    this.islandsGroup.visible = id === 'time';
    this.lensGroup.visible = id === 'lens';

    if (id !== 'time') {
      this.nearHorizon = false;
      this.camBlend = 0;
      this.sceneRig.position.set(0, 0, 0);
    }
    if (id === 'river') this.launchBoat(1.5);
    if (id === 'lens') { this.mass = 0.85; this.lensAlign = 0.72; }
    if (playSound) this.app.audio.chime(460 + this.subIdx * 85, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.darkTarget = 1.0;
    this.app.audio.setAtmosphere({ baseFreq: 73.4, cutoff: 190, shimmer: 0.15, shimmerFreq: 392 });
    this.setSub(this.subIdx, false);
  }

  exit() {
    this.app.env.state.gravityStrength = 0;
    this.app.env.state.darkTarget = 0;
  }

  setSlider(v) {
    if (SUBS[this.subIdx].id === 'lens') this.lensAlign = THREE.MathUtils.clamp(v, 0, 1);
    else this.mass = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = SUBS.findIndex((s) => s.id === id.slice(4));
      if (idx >= 0) this.setSub(idx, true);
      return;
    }
    if (id === 'act:boat') {
      this.launchBoat(1.45);
      setTimeout(() => this.launchBoat(-1.45), 180);
    } else if (id === 'act:zero') {
      this.mass = this.mass > 0.1 ? 0.0 : 0.82;
      this.launchBoat(1.45);
      this.app.audio.click(520);
    } else if (id === 'act:visit') {
      this.nearHorizon = !this.nearHorizon;
      if (this.nearHorizon && this.mass < 0.6) this.mass = 0.85;
      this.app.audio.chime(this.nearHorizon ? 392 : 660, !this.nearHorizon);
    } else if (id === 'act:ring') {
      this.lensAlign = this.lensAlign > 0.85 ? 0.12 : 1.0;
      this.app.audio.chime(this.lensAlign > 0.8 ? 784 : 440, true);
    } else if (id === 'act:next') {
      this.setSub(this.subIdx + 1, true);
    }
  }

  getUIState() {
    const id = SUBS[this.subIdx].id;
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));

    if (id === 'river') {
      return {
        headline: this.mass < 0.06
          ? '重さゼロ：空間の流れが消え、船はどこまでもまっすぐ進む！'
          : '引っ張るヒモはない！「空間の床」が滝のように星へ流れ込むから、まっすぐ進む船が曲がる',
        subTabs,
        slider: { label: '星の重さ', value: this.mass, readout: this.mass < 0.06 ? '重さゼロ' : this.mass < 0.45 ? '地球くらい' : 'ブラックホール' },
        actions: [
          { id: 'act:boat', label: '⛵ まっすぐ船を出す', hot: true, active: false },
          { id: 'act:zero', label: this.mass < 0.06 ? '● 重い星を出す' : '○ 星を消す（直進）', active: this.mass < 0.06 },
          { id: 'act:next', label: '次へ：時間のズレ ▶' },
        ],
      };
    }

    if (id === 'time') {
      return {
        headline: this.nearHorizon
          ? '星のそばに立つと、遠くの村の風車が20倍の超早送りに！現実でも頭より足元の方が時間は遅い'
          : '同じ村が2つ。星のそばへ降りて、遠くの村を見上げてみよう！',
        subTabs,
        slider: { label: '星の重さ', value: this.mass, readout: this.mass < 0.06 ? '重さゼロ' : 'ブラックホール' },
        actions: [
          { id: 'act:visit', label: this.nearHorizon ? '⬆ 遠くの視点へ戻る' : '⬇ 星のそばの島へ降りる！', hot: true, active: this.nearHorizon },
          { id: 'act:next', label: '次へ：光が曲がるリング ▶' },
        ],
      };
    }

    return {
      headline: this.lensAlign > 0.85
        ? '真後ろに重なると、1本の灯台の光がぐるり全方向から回り込んで「光のリング」になる！'
        : '黒い星を灯台の正面へスライドさせてみよう—1本の灯台が2つに分かれ、やがて輪になる',
      subTabs,
      slider: { label: '星の重なり具合', value: this.lensAlign, readout: this.lensAlign > 0.85 ? '光のリング！' : this.lensAlign > 0.35 ? '2つに分裂！' : '1本の灯台' },
      actions: [
        { id: 'act:ring', label: this.lensAlign > 0.85 ? '◀ 横へずらす（1本）' : '◎ 真正面に重ねる（リング）', hot: true, active: this.lensAlign > 0.85 },
        { id: 'act:next', label: '最初へ：空間が流れ落ちる川 ▶' },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) {
      if (SUBS[this.subIdx].id === 'lens') this.lensAlign = THREE.MathUtils.clamp(this.lensAlign + stickY * dt * 0.48, 0, 1);
      else this.mass = THREE.MathUtils.clamp(this.mass + stickY * dt * 0.48, 0, 1);
    }

    const id = SUBS[this.subIdx].id;
    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.onAction(id === 'river' ? 'act:boat' : id === 'time' ? 'act:visit' : 'act:ring');
        h.haptic(0.5, 35);
      }
    }

    const M = id === 'lens' ? 0.85 : this.mass;
    this.bhGroup.visible = M > 0.03;
    const rs = 0.12 + M * 0.58;
    this.horizon.scale.setScalar(rs / 0.55);
    this.photonRing.scale.setScalar((rs * 1.38) / 0.76);
    this.accDisk.scale.setScalar(0.5 + M * 0.75);
    this.photonRing.lookAt(input.head);

    this.app.env.state.gravityCenter.copy(this.center);
    this.app.env.state.gravityStrength = M * 1.3;

    if (id === 'river') {
      // Flowing waterfall rings contracting radially into the star!
      this.waterfallGroup.visible = M > 0.03;
      if (this.waterfallGroup.visible) {
        for (const fr of this.flowRings) {
          fr.phase = (fr.phase + dt * (0.28 + M * 0.65)) % 1;
          const rad = THREE.MathUtils.lerp(4.6, rs * 1.05, Math.pow(fr.phase, 0.8));
          const dropY = -Math.pow(fr.phase, 2.2) * (0.3 + M * 1.15);
          fr.mesh.scale.setScalar(rad);
          fr.mesh.position.y = dropY;
          fr.mesh.material.opacity = Math.sin(fr.phase * Math.PI) * 0.72;
        }
      }

      this._boatTimer += dt;
      if (this._boatTimer > 2.6) {
        this._boatTimer = 0;
        this.launchBoat(1.5);
      }
      const GM = M * 5.2;
      for (const b of this.boats) {
        if (!b.active) continue;
        b.age += dt;
        const rel = b.pos.clone().sub(this.center);
        const r = Math.max(0.42, rel.length());
        if (GM > 0.01) b.vel.addScaledVector(rel.normalize(), (-GM / (r * r)) * dt);
        b.pos.addScaledVector(b.vel, dt);
        b.boat.position.copy(b.pos);
        if (b.vel.lengthSq() > 0.01) b.boat.rotation.y = Math.atan2(b.vel.x, b.vel.z);

        b.history.push(b.pos.clone());
        if (b.history.length > b.TRAIL) b.history.shift();
        const arr = b.trail.geometry.attributes.position.array;
        for (let i = 0; i < b.TRAIL; i++) {
          const p = b.history[Math.min(i, b.history.length - 1)];
          arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z;
        }
        b.trail.geometry.attributes.position.needsUpdate = true;
        if (b.age > 6.0 || r < rs * 0.9 || r > 8.0) {
          b.active = false;
          b.boat.visible = b.trail.visible = false;
        }
      }
    } else if (id === 'time') {
      this.camBlend = THREE.MathUtils.lerp(this.camBlend, this.nearHorizon ? 1 : 0, Math.min(1, dt * 3.5));
      this.sceneRig.position.set(
        THREE.MathUtils.lerp(0, -0.75, this.camBlend),
        THREE.MathUtils.lerp(0, 0.22, this.camBlend),
        THREE.MathUtils.lerp(0, 1.45, this.camBlend)
      );

      const slowFactor = M < 0.04 ? 1.0 : Math.max(0.05, 1.0 - M * 0.94);
      const observerRate = THREE.MathUtils.lerp(1.0, slowFactor, this.camBlend);
      const highSpd = 1.0 / observerRate;
      const lowSpd = slowFactor / observerRate;

      this._highT = (this._highT || 0) + dt * highSpd;
      this._lowT = (this._lowT || 0) + dt * lowSpd;
      if (this.highIsland.sails) this.highIsland.sails.rotation.z -= dt * 1.8 * highSpd;
      for (const h of this.highIsland.hands) h.rotation.z -= dt * 2.2 * highSpd;
      if (this.lowIsland.sails) this.lowIsland.sails.rotation.z -= dt * 1.8 * lowSpd;
      for (const h of this.lowIsland.hands) h.rotation.z -= dt * 2.2 * lowSpd;

      const stateKey = `${this.nearHorizon}|${M < 0.06 ? 0 : 1}|${Math.floor(this._highT)}|${Math.floor(this._lowT)}`;
      if (stateKey !== this._lastKey) {
        this._lastKey = stateKey;
        const hStr = `${this._highT.toFixed(0)}秒`;
        const lStr = `${this._lowT.toFixed(0)}秒`;
        if (M < 0.06) {
          this.highIsland.badge.userData.updateText(`遠い村：${hStr}`, '#38bdf8', 'rgba(10,16,30,0.9)', '#38bdf8');
          this.lowIsland.badge.userData.updateText(`真ん中の島：${lStr}`, '#38bdf8', 'rgba(10,16,30,0.9)', '#38bdf8');
        } else if (this.nearHorizon) {
          this.highIsland.badge.userData.updateText(`遠い村：${hStr}（超早送り！）`, '#ef4444', 'rgba(10,16,30,0.92)', '#ef4444');
          this.lowIsland.badge.userData.updateText(`あなたの隣：${lStr}`, '#38bdf8', 'rgba(10,16,30,0.9)', '#38bdf8');
        } else {
          this.highIsland.badge.userData.updateText(`遠い村：${hStr}`, '#38bdf8', 'rgba(10,16,30,0.9)', '#38bdf8');
          this.lowIsland.badge.userData.updateText(`星のそば：${lStr}（ほぼ停止）`, '#f59e0b', 'rgba(10,16,30,0.9)', '#f59e0b');
        }
      }
    } else {
      // Sub-Screen 2: Gravitational Lensing Alignment -> Twin Lighthouses -> Luminous Einstein Ring!
      const bhX = THREE.MathUtils.lerp(-2.6, 0.0, this.lensAlign);
      this.bhGroup.position.x = bhX;
      this.einsteinRing.position.x = bhX;
      this.trueLighthouse.visible = this.lensAlign < 0.45;
      const splitVis = this.lensAlign >= 0.3 && this.lensAlign < 0.92;
      this.ghostLeft.visible = this.ghostRight.visible = splitVis;
      const split = 0.6 + this.lensAlign * 1.45;
      this.ghostLeft.position.set(bhX - split, 0.2, -8.8);
      this.ghostRight.position.set(bhX + split, 0.2, -8.8);
      this.einsteinRing.material.opacity = THREE.MathUtils.smoothstep(this.lensAlign, 0.72, 0.98) * 0.9;
      this.einsteinRing.scale.setScalar(0.92 + Math.sin(t * 2.5) * 0.03);
      if (this.rayLeft && this.rayRight) {
        const rayVis = THREE.MathUtils.smoothstep(this.lensAlign, 0.28, 0.75) * 0.75;
        this.rayLeft.material.opacity = rayVis;
        this.rayRight.material.opacity = rayVis;
        this.rayLeft.visible = this.rayRight.visible = rayVis > 0.02;
      }
    }
    if (id !== 'lens') this.bhGroup.position.x = 0;
  }
}
