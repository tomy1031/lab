// js/realms/gravity.js — Realm 03: 重力の正体 (Zero-Jargon Embodied General Relativity)
// Answers "Space bends — SO WHAT?!":
// 1) Launch a Rowing Boat "straight ahead": with 0 mass it goes dead straight; with a Black Hole, flowing space carries it into a curved orbit!
// 2) A real Lighthouse behind the Black Hole splits into TWO mirrored lighthouses as light bends around both sides!
// 3) Step DOWN onto the island beside the Black Hole yourself: your nearby Windmill feels normal, while the distant village above fast-forwards 25x!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

export class GravityRealm {
  constructor(app) {
    this.app = app;
    this.id = 'gravity';
    this.shortLabel = '03 重力の正体';
    this.title = '03 // なぜ物は落ち、時間がずれるのか';
    this.group = new THREE.Group();

    this.sceneRig = new THREE.Group();
    this.group.add(this.sceneRig);

    this.center = new THREE.Vector3(0, 1.35, -4.2);
    this.mass = 0.72; // 0 = empty space, 1 = giant Black Hole
    this.nearHorizon = false; // false = watching from safe distance, true = YOU stand right next to the Black Hole!
    this.camBlend = 0;
    this._boatTimer = 0;

    this._buildCenterStar();
    this._buildSpaceRiver();
    this._buildTwoIslands();
    this._buildLensedLighthouse();
    this._buildBoats();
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
      new THREE.TorusGeometry(0.76, 0.024, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.92 })
    );
    this.accDisk = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1.85, 64).rotateX(Math.PI / 2 - 0.22),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
    );
    this.bhGroup.add(this.horizon, this.photonRing, this.accDisk);
  }

  // Flowing water-like currents of space pouring into the heavy star (why "going straight" curves inward!)
  _buildSpaceRiver() {
    const N = 220;
    const geo = new THREE.BoxGeometry(0.03, 0.03, 0.22);
    const mat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.65 });
    this.river = new THREE.InstancedMesh(geo, mat, N);
    this.river.frustumCulled = false;
    this._streams = [];
    this._tm = new THREE.Matrix4();
    this._tp = new THREE.Vector3();
    this._tq = new THREE.Quaternion();
    this._ts = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + (i % 5) * 0.3;
      const yOff = ((i % 9) - 4) * 0.22;
      const dir = new THREE.Vector3(Math.cos(a), yOff * 0.25, Math.sin(a)).normalize();
      this._streams.push({ dir, r: 0.8 + (i / N) * 4.8 });
    }
    this.sceneRig.add(this.river);
  }

  // Two Identical Low-Poly Village Islands (Far High Island vs Near-Star Low Island)
  _buildTwoIslands() {
    const assets = this.app.assets;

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
        w: 1.15, h: 0.24, color: labelCol, bg: 'rgba(10,16,30,0.86)', border: labelCol, fontSize: 34,
      });
      badge.position.set(0, 2.35, 0);

      g.add(wm, ct, tree, person, badge);
      this.sceneRig.add(g);
      return { group: g, sails, hands, badge };
    };

    this.highIsland = makeIsland(new THREE.Vector3(-2.35, 2.28, -5.6), '遠い村：ふつうの速さ', '#38bdf8');
    this.lowIsland = makeIsland(new THREE.Vector3(1.55, 0.65, -4.0), '星のそば：時間がゆっくり', '#f59e0b');
  }

  // Real Low-Poly Lighthouse BEHIND the Black Hole + Twin Lensed Ghost Lighthouses when light bends around both sides!
  _buildLensedLighthouse() {
    const assets = this.app.assets;
    this.trueLighthouse = assets.spawn('lighthouse');
    this.trueLighthouse.scale.setScalar(0.32);
    this.trueLighthouse.position.set(0, 0.2, -10.5);
    this.sceneRig.add(this.trueLighthouse);

    this.ghostLeft = assets.makeGhost(assets.spawn('lighthouse'), '#bae6fd', 0.55);
    this.ghostLeft.scale.setScalar(0.32);
    this.ghostRight = assets.makeGhost(assets.spawn('lighthouse'), '#bae6fd', 0.55);
    this.ghostRight.scale.setScalar(0.32);
    this.sceneRig.add(this.ghostLeft, this.ghostRight);
  }

  // Rowing Boats steered "straight ahead" that visibly curve with the flowing River of Space!
  _buildBoats() {
    const assets = this.app.assets;
    this.boats = [];
    const TRAIL = 44;
    for (let i = 0; i < 6; i++) {
      const boat = assets.spawn('boat');
      boat.scale.setScalar(0.18);
      boat.visible = false;

      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
      const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: '#fbbf24' }));
      trail.visible = false;

      this.sceneRig.add(boat, trail);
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
    const zOff = impactZ ?? (1.35 + Math.random() * 0.65);
    // Start on the right, steering DEAD STRAIGHT leftward (-X)!
    b.pos.set(this.center.x + 4.2, this.center.y - 0.15, this.center.z + zOff);
    b.vel.set(-2.6, 0, 0);
    b.boat.visible = b.trail.visible = true;
    this.app.audio.photonLaunch(0.95);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.darkTarget = 1.0;
    this.nearHorizon = false;
    this.camBlend = 0;
    this.app.audio.setAtmosphere({ baseFreq: 73.4, cutoff: 190, shimmer: 0.15, shimmerFreq: 392 });
    this.launchBoat(1.55);
  }

  exit() {
    this.app.env.state.gravityStrength = 0;
  }

  setSlider(v) {
    this.mass = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:boat') {
      this.launchBoat(1.45);
      setTimeout(() => this.launchBoat(-1.45), 180);
    } else if (id === 'act:visit') {
      this.nearHorizon = !this.nearHorizon;
      if (this.nearHorizon && this.mass < 0.6) this.mass = 0.85;
      this.app.audio.chime(this.nearHorizon ? 392 : 660, !this.nearHorizon);
    } else if (id === 'act:zero') {
      this.mass = this.mass > 0.1 ? 0.0 : 0.82;
      this.nearHorizon = false;
      this.launchBoat(1.45);
      this.app.audio.click(520);
    }
  }

  getUIState() {
    let headline = 'まっすぐ進む船も光も、「流れ込む空間」に乗って曲がる';
    if (this.mass < 0.06) {
      headline = '重さゼロ：空間の流れが消え、船はどこまでもまっすぐ進む！';
    } else if (this.nearHorizon) {
      headline = '星のそばに立つと、遠くの村の風車と時計が「超早送り」になる！';
    } else if (this.mass > 0.7) {
      headline = '重い星のそばの風車はほぼ止まり、裏の灯台が左右2つに分かれて見える';
    }

    const readout = this.mass < 0.06 ? '重さゼロ' : this.mass < 0.45 ? '地球くらい' : 'ブラックホール';
    return {
      headline,
      slider: { label: '真ん中の星の重さ', value: this.mass, readout },
      actions: [
        { id: 'act:visit', label: this.nearHorizon ? '⬆ 遠くの視点へもどる' : '⬇ 星のそばの島へ降りる！', hot: true, active: this.nearHorizon },
        { id: 'act:boat', label: '⛵ まっすぐ船を出す' },
        { id: 'act:zero', label: this.mass < 0.06 ? '● ブラックホールを出す' : '○ 星を消す（まっすぐ）' },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.mass = THREE.MathUtils.clamp(this.mass + stickY * dt * 0.48, 0, 1);

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.onAction('act:visit');
        h.haptic(0.5, 35);
      }
    }

    const M = this.mass;
    this.bhGroup.visible = M > 0.03;
    const rs = 0.12 + M * 0.58;
    this.horizon.scale.setScalar(rs / 0.55);
    this.photonRing.scale.setScalar((rs * 1.38) / 0.76);
    this.accDisk.scale.setScalar(0.5 + M * 0.75);
    this.photonRing.lookAt(input.head);

    this.app.env.state.gravityCenter.copy(this.center);
    this.app.env.state.gravityStrength = M * 1.3;

    // Smoothly fly sceneRig when stepping down onto the Near-Horizon Island while keeping Upper Village in view!
    this.camBlend = THREE.MathUtils.lerp(this.camBlend, this.nearHorizon ? 1 : 0, Math.min(1, dt * 3.5));
    this.sceneRig.position.set(
      THREE.MathUtils.lerp(0, -0.75, this.camBlend),
      THREE.MathUtils.lerp(0, 0.22, this.camBlend),
      THREE.MathUtils.lerp(0, 1.45, this.camBlend)
    );

    // Time rates: far village = 1.0 in far frame, near-star island = slowFactor (~0.06 near black hole!)
    // When YOU stand on the near-star island, YOUR clock is slowFactor, so local island = 1.0x and FAR VILLAGE = 1/slowFactor (up to 20x FAST-FORWARD!!)!
    const slowFactor = M < 0.04 ? 1.0 : Math.max(0.05, 1.0 - M * 0.94);
    const observerRate = THREE.MathUtils.lerp(1.0, slowFactor, this.camBlend);
    const highVillageSpeed = 1.0 / observerRate; // 1x from afar -> 20x fast-forward when you stand near Black Hole!!
    const lowIslandSpeed = slowFactor / observerRate; // slow from afar -> normal 1x when you stand on it!!

    if (this.highIsland.sails) this.highIsland.sails.rotation.z -= dt * 1.8 * highVillageSpeed;
    for (const h of this.highIsland.hands) h.rotation.z -= dt * 2.2 * highVillageSpeed;

    if (this.lowIsland.sails) this.lowIsland.sails.rotation.z -= dt * 1.8 * lowIslandSpeed;
    for (const h of this.lowIsland.hands) h.rotation.z -= dt * 2.2 * lowIslandSpeed;

    // Update succinct island badges when state changes
    const stateKey = `${this.nearHorizon}|${M < 0.06 ? 0 : M > 0.6 ? 2 : 1}`;
    if (stateKey !== this._lastKey) {
      this._lastKey = stateKey;
      if (M < 0.06) {
        this.highIsland.badge.userData.updateText('遠くの村：同じ速さ', '#38bdf8', 'rgba(10,16,30,0.86)', '#38bdf8');
        this.lowIsland.badge.userData.updateText('真ん中の島：同じ速さ', '#38bdf8', 'rgba(10,16,30,0.86)', '#38bdf8');
      } else if (this.nearHorizon) {
        this.highIsland.badge.userData.updateText('遠くの村：超早送り！！', '#ef4444', 'rgba(10,16,30,0.9)', '#ef4444');
        this.lowIsland.badge.userData.updateText('あなたの隣：ふつうの速さ', '#38bdf8', 'rgba(10,16,30,0.86)', '#38bdf8');
      } else {
        this.highIsland.badge.userData.updateText('遠くの村：ふつうの速さ', '#38bdf8', 'rgba(10,16,30,0.86)', '#38bdf8');
        this.lowIsland.badge.userData.updateText('星のそば：ほぼ止まる！', '#f59e0b', 'rgba(10,16,30,0.86)', '#f59e0b');
      }
    }

    // River of Space streams flowing radially inward into the star
    this.river.visible = M > 0.03;
    if (this.river.visible) {
      const lookMat = new THREE.Matrix4();
      for (let i = 0; i < this._streams.length; i++) {
        const s = this._streams[i];
        const vFlow = Math.sqrt(rs / Math.max(0.25, s.r)) * (0.4 + M * 2.4) * (1 / observerRate * 0.3 + 0.7);
        s.r -= vFlow * dt;
        if (s.r < rs * 1.05) s.r = 5.2;
        this._tp.copy(this.center).addScaledVector(s.dir, s.r);
        lookMat.lookAt(this._tp, this.center, new THREE.Vector3(0, 1, 0));
        this._tq.setFromRotationMatrix(lookMat);
        this._tm.compose(this._tp, this._tq, this._ts);
        this.river.setMatrixAt(i, this._tm);
      }
      this.river.instanceMatrix.needsUpdate = true;
    }

    // Gravitational Lensing of the real Lighthouse behind the Black Hole!
    this.trueLighthouse.visible = M < 0.35;
    this.ghostLeft.visible = this.ghostRight.visible = M >= 0.15;
    const split = M * 1.85;
    this.ghostLeft.position.set(-split, 0.2, -9.2);
    this.ghostRight.position.set(split, 0.2, -9.2);
    this.ghostLeft.userData.ghostMat.opacity = Math.min(0.75, M * 0.9);
    this.ghostRight.userData.ghostMat.opacity = Math.min(0.75, M * 0.9);

    // Periodic automatic boat so user always sees straight -> curved path
    this._boatTimer += dt;
    if (this._boatTimer > 2.8) {
      this._boatTimer = 0;
      this.launchBoat(1.5);
    }

    // Integrate Rowing Boats carried by curved spacetime
    const GM = M * 5.2;
    for (const b of this.boats) {
      if (!b.active) continue;
      b.age += dt;
      if (b.age > 6.5) { b.active = false; b.boat.visible = b.trail.visible = false; continue; }

      const rel = b.pos.clone().sub(this.center);
      const r = rel.length();
      if (M > 0.03 && r < rs * 1.08) {
        b.active = false; b.boat.visible = false; continue;
      }
      if (M > 0.02) {
        const invR = 1 / Math.max(0.35, r);
        b.vel.addScaledVector(rel.multiplyScalar(-GM * invR * invR * invR), dt);
        b.vel.setLength(2.6);
      }
      b.pos.addScaledVector(b.vel, dt);
      b.boat.position.copy(b.pos);
      b.boat.rotation.y = Math.atan2(b.vel.x, b.vel.z);

      b.history.push(b.pos.clone());
      if (b.history.length > b.TRAIL) b.history.shift();
      const arr = b.trail.geometry.attributes.position.array;
      for (let i = 0; i < b.TRAIL; i++) {
        const pt = b.history[Math.min(i, b.history.length - 1)] || b.pos;
        arr[i * 3] = pt.x; arr[i * 3 + 1] = pt.y + 0.05; arr[i * 3 + 2] = pt.z;
      }
      b.trail.geometry.attributes.position.needsUpdate = true;
    }
  }
}
