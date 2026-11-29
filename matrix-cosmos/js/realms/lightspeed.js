// js/realms/lightspeed.js — Realm 01: 光の速さと時間 (3 Focused Sub-Screens — Zero-Math, Deep Take-Home!)
//   1) ① なぜ時間が遅れる？ : Glass Light-Clock Train! Watch light bounce straight up-down vs ZIG-ZAG diagonal.
//      Because light's speed CANNOT increase, the longer diagonal MUST take more time -> you SEE WHY time slows!
//   2) ② 5秒で50年後の街へ : Playable 5s round-trip to the 54m Lighthouse: street crushes, 50 sunrises flash by,
//      and your childhood friend ages to an elder while the sapling erupts into a huge Apple Tree!
//   3) ③ 光そのものの視点  : Push to 100% light speed -> the entire 3D universe flattens to a 0m luminous wall & freezes!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SUBS = [
  { id: 'clock', tab: '① なぜ時間が遅れる？' },
  { id: 'trip', tab: '② 5秒で50年後の街へ' },
  { id: 'photon', tab: '③ 光そのものの視点' },
];

export class LightspeedRealm {
  constructor(app) {
    this.app = app;
    this.id = 'lightspeed';
    this.shortLabel = '01 光の速さ';
    this.title = '01 // 光の速さと時間';
    this.group = new THREE.Group();

    this.subIdx = 0; // Start on ① WHY time slows down (kills "so what?" immediately!)
    this.u = 0.0;
    this.targetU = 0.0;
    this.tripActive = false;
    this.tripTime = 0;
    this.youSeconds = 0;
    this.townYears = 0;
    this._clockPhaseStationary = 0;
    this._clockPhaseMoving = 0;
    this._ticksStationary = 0;
    this._ticksMoving = 0;
    this._mixers = [];
    this._clockHands = [];
    this._busWheels = [];

    this._buildLightClockWhy();
    this._buildTownWorld();
    this.setSub(0, false);
  }

  // ---- Sub-Screen 0: THE "WHY" OF RELATIVITY (Stationary vs Moving Light-Clock Zig-Zag!) ----
  _buildLightClockWhy() {
    const assets = this.app.assets;
    this.whyGroup = new THREE.Group();
    this.group.add(this.whyGroup);

    // Track platform
    const track = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 0.08, 2.2),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75 })
    );
    track.position.set(0, 0.04, -2.8);
    this.whyGroup.add(track);

    // LEFT: Stationary Platform Clock (Light bounces straight UP <-> DOWN)
    this.statClock = new THREE.Group();
    this.statClock.position.set(-2.3, 0.1, -2.8);
    const mirrorGeo = new THREE.BoxGeometry(0.95, 0.06, 0.75);
    const mirrorMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.25 });
    const sBot = new THREE.Mesh(mirrorGeo, mirrorMat); sBot.position.y = 0.25;
    const sTop = new THREE.Mesh(mirrorGeo, mirrorMat); sTop.position.y = 2.05;
    const sPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.8, 0.75),
      new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.16, depthWrite: false })
    );
    sPillar.position.y = 1.15;
    this.sPhoton = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#0284c7' })
    );
    this.sPhoton.position.y = 0.35;
    const sPath = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.28, 0), new THREE.Vector3(0, 2.02, 0)]),
      new THREE.LineBasicMaterial({ color: '#0284c7' })
    );
    this.sBadge = makeBadge('止まった時計：0 拍', { w: 1.05, h: 0.2, color: '#0284c7', fontSize: 34 });
    this.sBadge.position.set(0, 2.42, 0);
    this.statClock.add(sBot, sTop, sPillar, this.sPhoton, sPath, this.sBadge);
    this.whyGroup.add(this.statClock);

    // RIGHT: Moving Glass Bus Clock (Light MUST travel a LONG ZIG-ZAG diagonal!)
    this.movClock = new THREE.Group();
    this.movClock.position.set(1.1, 0.1, -2.8);
    const mBot = new THREE.Mesh(mirrorGeo, mirrorMat); mBot.position.y = 0.25;
    const mTop = new THREE.Mesh(mirrorGeo, mirrorMat); mTop.position.y = 2.05;
    const mGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.8, 0.75),
      new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.18, depthWrite: false })
    );
    mGlass.position.y = 1.15;
    this.mPhoton = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#dc2626' })
    );
    this.mPhoton.position.y = 0.35;
    this.mBadge = makeBadge('動く時計：0 拍', { w: 1.05, h: 0.2, color: '#dc2626', fontSize: 34 });
    this.mBadge.position.set(0, 2.42, 0);
    this.movClock.add(mBot, mTop, mGlass, this.mPhoton, this.mBadge);
    this.whyGroup.add(this.movClock);

    // Glowing ZIG-ZAG diagonal trail showing the EXTRA distance light must travel!
    const ZN = 64;
    this.ZN = ZN;
    this.zigGeo = new THREE.BufferGeometry();
    this.zigGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ZN * 3), 3));
    this.zigLine = new THREE.Line(this.zigGeo, new THREE.LineBasicMaterial({ color: '#f59e0b' }));
    this.zigLine.position.set(0, 0.1, -2.76);
    this.whyGroup.add(this.zigLine);
    this._zigPts = [];

    // Friendly observer standing by the platform
    const obs = assets.spawn('child');
    obs.scale.setScalar(0.85);
    obs.position.set(-3.45, 0.08, -2.35);
    obs.rotation.y = 0.55;
    this.whyGroup.add(obs);
  }

  // ---- Sub-Screens 1 & 2: Town Street (5s -> 50 Years + 100% Photon View) ----
  _buildTownWorld() {
    const assets = this.app.assets;
    this.townRoot = new THREE.Group();
    this.group.add(this.townRoot);

    this.roadGroup = new THREE.Group();
    this.townRoot.add(this.roadGroup);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 62).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.85 })
    );
    road.position.set(0, 0.01, -29);
    const centerStripe = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 58).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f8fafc' })
    );
    centerStripe.position.set(0, 0.016, -29);
    this.roadGroup.add(road, centerStripe);

    for (let i = 0; i < 6; i++) {
      const z = -6 - i * 8.5;
      for (const sx of [-2.2, 2.2]) {
        const lamp = assets.spawn('lamp');
        lamp.scale.setScalar(0.75);
        lamp.position.set(sx, 0, z);
        this.roadGroup.add(lamp);
      }
      if (i > 0) {
        const house = assets.spawn('house');
        house.scale.setScalar(0.45);
        house.position.set(i % 2 === 0 ? -5.2 : 5.2, 0, z - 2);
        house.rotation.y = i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
        this.roadGroup.add(house);
      }
    }

    this.lighthouse = assets.spawn('lighthouse');
    this.lighthouse.scale.setScalar(0.65);
    this.lighthouse.position.set(0, 0, -54);
    this.lighthouseLamp = this.lighthouse.getObjectByName('lamp');
    this.roadGroup.add(this.lighthouse);

    this.bus = assets.spawn('bus');
    this.bus.scale.setScalar(0.42);
    this.bus.position.set(0.7, 0, -14);
    for (const wn of ['wheel-fl', 'wheel-fr', 'wheel-rl', 'wheel-rr']) {
      const w = this.bus.getObjectByName(wn);
      if (w) this._busWheels.push(w);
    }
    this.roadGroup.add(this.bus);
    this._busZ = -18;

    const owlAnim = assets.spawnAnimated('owl', 'Fly', 0.3);
    this.owl = owlAnim.root;
    this.owl.scale.setScalar(1.35);
    this.owl.position.set(1.25, 1.68, -2.1);
    this.owl.rotation.y = -0.35;
    if (owlAnim.mixer) this._mixers.push({ mixer: owlAnim.mixer, external: true });
    this.townRoot.add(this.owl);

    this.homeGroup = new THREE.Group();
    this.townRoot.add(this.homeGroup);

    this.clockTower = assets.spawn('clock_tower');
    this.clockTower.scale.setScalar(0.42);
    this.clockTower.position.set(-3.4, 0, -4.6);
    this.clockTower.rotation.y = 0.45;
    for (const side of ['front', 'right', 'back', 'left']) {
      const mh = this.clockTower.getObjectByName(`minute-hand-${side}`);
      const hh = this.clockTower.getObjectByName(`hour-hand-${side}`);
      if (mh) this._clockHands.push({ mesh: mh, speed: 12 });
      if (hh) this._clockHands.push({ mesh: hh, speed: 1 });
    }
    this.homeGroup.add(this.clockTower);

    const bench = assets.spawn('bench');
    bench.scale.setScalar(0.72);
    bench.position.set(-2.5, 0, -3.1);
    bench.rotation.y = 0.65;
    this.homeGroup.add(bench);

    this.sapling = assets.spawn('sapling');
    this.sapling.position.set(-2.35, 0, -2.2);
    this.appleTree = assets.spawn('apple_tree');
    this.appleTree.position.set(-2.35, 0, -2.2);
    this.homeGroup.add(this.sapling, this.appleTree);

    const childAnim = assets.spawnAnimated('child', 'Idle', 0.15);
    this.friendChild = childAnim.root;
    if (childAnim.mixer) this._mixers.push({ mixer: childAnim.mixer, external: false });
    const adultAnim = assets.spawnAnimated('adult', 'Idle', 0.45);
    this.friendAdult = adultAnim.root;
    if (adultAnim.mixer) this._mixers.push({ mixer: adultAnim.mixer, external: false });
    const elderAnim = assets.spawnAnimated('elder', 'Idle', 0);
    this.friendElder = elderAnim.root;
    if (elderAnim.mixer) this._mixers.push({ mixer: elderAnim.mixer, external: false });

    for (const f of [this.friendChild, this.friendAdult, this.friendElder]) {
      f.position.set(-1.35, 0, -2.35);
      f.rotation.y = 0.55;
      this.homeGroup.add(f);
    }

    this.youBadge = makeBadge('あなた：0.0 秒', { w: 0.84, h: 0.19, color: '#0284c7', fontSize: 40 });
    this.youBadge.position.set(0.95, 1.25, -1.65);
    this.youBadge.rotation.y = -0.32;
    this.townRoot.add(this.youBadge);

    this.townBadge = makeBadge('街と友達：0 年後', { w: 0.96, h: 0.21, color: '#b45309', fontSize: 38 });
    this.townBadge.position.set(-1.18, 2.02, -1.68);
    this.townBadge.rotation.y = 0.35;
    this.homeGroup.add(this.townBadge);

    this._syncLifeStage();
  }

  setSub(idx, playSound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = SUBS[this.subIdx].id;
    this.tripActive = false;
    this.whyGroup.visible = id === 'clock';
    this.townRoot.visible = id !== 'clock';

    if (id === 'clock') {
      this.targetU = 0.72;
      this.u = 0.72;
      this._ticksStationary = 0;
      this._ticksMoving = 0;
      this._zigPts.length = 0;
    } else if (id === 'trip') {
      this.targetU = 0.0;
      this.u = 0.0;
      this.youSeconds = 0;
      this.townYears = 0;
      this._syncLifeStage();
      this._updateBadges(true);
    } else {
      this.targetU = 1.0;
      this.u = 1.0;
    }
    if (playSound) this.app.audio.chime(500 + this.subIdx * 90, true);
  }

  _syncLifeStage() {
    const yrs = this.townYears;
    this.friendChild.visible = yrs < 12;
    this.friendAdult.visible = yrs >= 12 && yrs < 35;
    this.friendElder.visible = yrs >= 35;

    if (yrs < 10) {
      this.sapling.visible = true;
      this.appleTree.visible = false;
      this.sapling.scale.setScalar(0.32 + (yrs / 10) * 0.45);
    } else {
      this.sapling.visible = false;
      this.appleTree.visible = true;
      const g = Math.min(1, (yrs - 10) / 35);
      this.appleTree.scale.setScalar(0.55 + g * 0.52);
    }
  }

  startRoundTrip() {
    this.setSub(1, false);
    this.youSeconds = 0;
    this.townYears = 0;
    this.tripTime = 0;
    this.tripActive = true;
    this.app.audio.chime(660, true);
  }

  getBeta() {
    if (this.u >= 0.992) return 1.0;
    return Math.min(0.9995, Math.tanh(THREE.MathUtils.clamp(this.u, 0, 0.991) * 3.1));
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 110, cutoff: 260, shimmer: 0 });
    this.setSub(this.subIdx, false);
  }

  exit() {
    this.tripActive = false;
  }

  setSlider(v) {
    this.tripActive = false;
    this.targetU = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = SUBS.findIndex((s) => s.id === id.slice(4));
      if (idx >= 0) this.setSub(idx, true);
      return;
    }
    if (id === 'act:clock_toggle') {
      this.targetU = this.targetU > 0.4 ? 0.0 : 0.78;
      this._ticksStationary = 0;
      this._ticksMoving = 0;
      this.app.audio.chime(this.targetU > 0.4 ? 784 : 440, true);
    } else if (id === 'act:trip') {
      this.startRoundTrip();
    } else if (id === 'act:light') {
      this.tripActive = false;
      this.targetU = this.targetU > 0.98 ? 0.0 : 1.0;
      this.app.audio.chime(this.targetU > 0.98 ? 880 : 440, true);
    } else if (id === 'act:next') {
      this.setSub(this.subIdx + 1, true);
    }
  }

  getUIState() {
    const id = SUBS[this.subIdx].id;
    const beta = this.getBeta();
    const isLight = beta >= 0.9999;
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));

    if (id === 'clock') {
      const moving = beta > 0.25;
      return {
        headline: moving
          ? '動く箱の中の光は「ナナメに長い距離」を走るため、1拍が遅れる！これが時間の遅れの正体'
          : '2つの箱の中で光が上下に1往復＝1拍。右の箱を動かして光の道すじを比べてみよう',
        subTabs,
        slider: { label: '右の箱の速さ', value: this.targetU, readout: `光速の ${Math.round(beta * 100)}%` },
        actions: [
          { id: 'act:clock_toggle', label: moving ? '⏹ 箱を止める（同じ速さ）' : '▶ 右の箱を光速近くで動かす！', hot: true, active: moving },
          { id: 'act:next', label: '次へ：5秒で50年後の街へ ▶' },
        ],
      };
    }

    if (id === 'trip') {
      let headline = '「5秒で灯台へ往復」を押してみよう—あなたの5秒が街の50年になる';
      if (this.tripActive) headline = '距離が縮んで一瞬で灯台へ！ でも街では50回の朝と夜が過ぎている…';
      else if (this.townYears >= 35) headline = `あなたはたった ${this.youSeconds.toFixed(0)}秒。現実でも動くほど自分の時計は遅れている！`;
      return {
        headline,
        subTabs,
        slider: { label: '自分の速さ', value: this.targetU, readout: isLight ? '光速 100%' : `光速の ${Math.round(beta * 100)}%` },
        actions: [
          { id: 'act:trip', label: '🚀 5秒で灯台へ往復する！', hot: true, active: this.tripActive },
          { id: 'act:next', label: '次へ：光そのものの視点 ▶' },
        ],
      };
    }

    return {
      headline: isLight
        ? '光にとっては「出発＝到着」。時間0秒、遠い灯台も「0m目の前」の平らな壁になる！'
        : 'スライダーを右端「100%」まで振り切ると、光そのものが見ている世界が現れる',
      subTabs,
      slider: { label: '光になる', value: this.targetU, readout: isLight ? '光速 100% (0m・0秒)' : `光速の ${Math.round(beta * 100)}%` },
      actions: [
        { id: 'act:light', label: isLight ? '通常の速さへ戻す' : '✦ 光そのものになる (100%)', hot: true, active: isLight },
        { id: 'act:next', label: '最初へ：なぜ時間が遅れる？ ▶' },
      ],
    };
  }

  _updateBadges(force = false) {
    const yKey = `${this.youSeconds.toFixed(1)}|${Math.round(this.townYears)}`;
    if (!force && yKey === this._lastBadgeKey) return;
    this._lastBadgeKey = yKey;
    this.youBadge.userData.updateText(`あなた：${this.youSeconds.toFixed(1)} 秒`, '#0284c7');
    this.townBadge.userData.updateText(
      `街と友達：${Math.round(this.townYears)} 年後`,
      this.townYears >= 30 ? '#dc2626' : '#b45309'
    );
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) {
      this.tripActive = false;
      this.targetU = THREE.MathUtils.clamp(this.targetU + stickY * dt * 0.45, 0, 1);
    }
    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        const id = SUBS[this.subIdx].id;
        this.onAction(id === 'clock' ? 'act:clock_toggle' : id === 'trip' ? 'act:trip' : 'act:light');
        h.haptic(0.5, 35);
      }
    }

    const id = SUBS[this.subIdx].id;

    if (id === 'clock') {
      this.u = THREE.MathUtils.lerp(this.u, this.targetU, Math.min(1, dt * 5));
      const beta = Math.min(0.92, this.getBeta());
      const slow = Math.sqrt(Math.max(0.05, 1 - beta * beta));

      this.app.env.state.timeScale = 1.0;
      this.app.env.state.contract = 1.0;
      this.app.env.state.doppler = 0;
      this.app.env.state.darkTarget = 0.0;

      // Stationary photon bounces at constant vertical speed 1.0
      const prevS = Math.floor(this._clockPhaseStationary);
      this._clockPhaseStationary += dt * 1.15;
      if (Math.floor(this._clockPhaseStationary) > prevS) {
        this._ticksStationary++;
        this.sBadge.userData.updateText(`止まった時計：${this._ticksStationary} 拍`, '#0284c7');
      }
      const fS = this._clockPhaseStationary % 1;
      const yS = 0.28 + (fS < 0.5 ? fS * 2 : (1 - fS) * 2) * 1.72;
      this.sPhoton.position.y = yS;

      // Moving clock oscillates horizontally & its photon ticks slower by sqrt(1 - beta^2)!
      const prevM = Math.floor(this._clockPhaseMoving);
      this._clockPhaseMoving += dt * 1.15 * slow;
      if (Math.floor(this._clockPhaseMoving) > prevM) {
        this._ticksMoving++;
        this.mBadge.userData.updateText(`動く時計：${this._ticksMoving} 拍`, '#dc2626');
      }
      const fM = this._clockPhaseMoving % 1;
      const yM = 0.28 + (fM < 0.5 ? fM * 2 : (1 - fM) * 2) * 1.72;
      const xM = 1.2 + Math.sin(t * (0.4 + beta * 1.9)) * (beta * 1.85);
      this.movClock.position.x = xM;
      this.mPhoton.position.y = yM;

      this._zigPts.push(new THREE.Vector3(xM, yM, 0));
      if (this._zigPts.length > this.ZN) this._zigPts.shift();
      const arr = this.zigGeo.attributes.position.array;
      for (let i = 0; i < this.ZN; i++) {
        const pt = this._zigPts[Math.min(i, this._zigPts.length - 1)] || new THREE.Vector3(xM, yM, 0);
        arr[i * 3] = pt.x;
        arr[i * 3 + 1] = pt.y;
        arr[i * 3 + 2] = 0;
      }
      this.zigGeo.attributes.position.needsUpdate = true;
      return;
    }

    // ---- Sub-Screens 1 & 2: Town Round Trip & 100% Photon View ----
    if (this.tripActive) {
      this.tripTime += dt;
      this.youSeconds = Math.min(5.0, this.tripTime);
      const phase = Math.min(1, this.tripTime / 5.0);
      this.u = Math.sin(phase * Math.PI) * 0.94;
      this.targetU = this.u;
      const ageRate = phase < 0.45 ? 2.5 : 18.0 * Math.sin(((phase - 0.45) / 0.55) * Math.PI);
      this.townYears = Math.min(50, this.townYears + ageRate * dt);
      if (this.tripTime >= 5.0) {
        this.tripActive = false;
        this.townYears = 50;
        this.u = 0;
        this.targetU = 0;
        this.app.audio.chime(523.25, true);
      }
    } else {
      this.u = THREE.MathUtils.lerp(this.u, this.targetU, Math.min(1, dt * 5.5));
      const b = this.getBeta();
      if (b > 0.05 && b < 0.9999) {
        this.youSeconds += dt;
        const gamma = 1 / Math.sqrt(Math.max(1e-5, 1 - b * b));
        this.townYears += dt * (gamma - 1) * 0.15;
      }
    }

    const beta = this.getBeta();
    const isLight = beta >= 0.9999;
    const extRate = isLight ? 0 : Math.sqrt(Math.max(0, 1 - beta * beta));
    const contract = Math.max(0.045, extRate);

    this.roadGroup.scale.z = contract;
    this.roadGroup.position.z = -1.6 * (1 - contract);

    const env = this.app.env.state;
    env.timeScale = extRate;
    env.contract = Math.max(0.1, contract);
    env.doppler = Math.pow(beta, 1.6);
    env.darkTarget = this.tripActive
      ? 0.35 + 0.35 * Math.sin(this.townYears * 1.8)
      : isLight ? 0.72 : 0.0;

    for (const m of this._mixers) m.mixer.update(dt * (m.external ? extRate : 1.0));
    this.owl.position.y = 1.68 + Math.sin(t * 2.5 * extRate) * 0.08;

    this._busZ += dt * 4.2 * extRate;
    if (this._busZ > -4) this._busZ = -46;
    this.bus.position.z = this._busZ;
    for (const w of this._busWheels) w.rotation.x += dt * 6.0 * extRate;
    if (this.lighthouseLamp) this.lighthouseLamp.rotation.y += dt * 2.2 * extRate;

    const towerSpin = this.tripActive ? dt * 22.0 : dt * 1.4 * extRate;
    for (const h of this._clockHands) h.mesh.rotation.z -= towerSpin * h.speed;

    this._syncLifeStage();
    this._updateBadges(false);
  }
}
