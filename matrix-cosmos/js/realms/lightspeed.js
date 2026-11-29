// js/realms/lightspeed.js — Realm 01: 光の速さと時間 (Zero-Jargon Embodied Relativity)
// A real low-poly town street with your Childhood Friend, a Sapling -> Apple Tree, a Clock Tower, a Flying Owl, a Bus, and a distant Lighthouse.
// 1) Take a 5-second light-speed round trip: the 54m street physically crushes to 1 step so you reach the Lighthouse in 2.5s,
//    and when you stop back home at 5.0s, 50 YEARS have passed in the town (sapling -> giant apple tree, child -> adult -> elder)!
// 2) Slide to 100% "Become Light": the owl freezes mid-flap, time stops, and the entire distant lighthouse flattens to 0m right in front of you.
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

export class LightspeedRealm {
  constructor(app) {
    this.app = app;
    this.id = 'lightspeed';
    this.shortLabel = '01 光の速さ';
    this.title = '01 // 光の速さと時間';
    this.group = new THREE.Group();

    this.u = 0.0;
    this.targetU = 0.0;
    this.tripActive = false;
    this.tripTime = 0; // 0 .. 5.0 seconds of YOUR proper time
    this.youSeconds = 0;
    this.townYears = 0;
    this._mixers = [];
    this._clockHands = [];
    this._busWheels = [];

    this._buildTownWorld();
  }

  _buildTownWorld() {
    const assets = this.app.assets;

    // Road surface stretching 60m ahead (compresses along Z as you approach light speed!)
    this.roadGroup = new THREE.Group();
    this.group.add(this.roadGroup);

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

    // Street lamps & roadside trees every 9m down the avenue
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

    // Distant Red-and-White Lighthouse at the far end of the 54m road!
    this.lighthouse = assets.spawn('lighthouse');
    this.lighthouse.scale.setScalar(0.65);
    this.lighthouse.position.set(0, 0, -54);
    this.lighthouseLamp = this.lighthouse.getObjectByName('lamp');
    this.roadGroup.add(this.lighthouse);

    this.distBadge = makeBadge('遠い灯台（ふつうに歩くと遠い）', {
      w: 1.5, h: 0.28, color: '#0284c7', fontSize: 36,
    });
    this.distBadge.position.set(0, 8.6, -54);
    this.roadGroup.add(this.distBadge);

    // Yellow School Bus driving along the street
    this.bus = assets.spawn('bus');
    this.bus.scale.setScalar(0.42);
    this.bus.position.set(0.7, 0, -14);
    for (const wn of ['wheel-fl', 'wheel-fr', 'wheel-rl', 'wheel-rr']) {
      const w = this.bus.getObjectByName(wn);
      if (w) this._busWheels.push(w);
    }
    this.roadGroup.add(this.bus);
    this._busZ = -18;

    // Snowy Owl flying right near eye level so you can inspect its frozen wings in VR!
    const owlAnim = assets.spawnAnimated('owl', 'Fly', 0.3);
    this.owl = owlAnim.root;
    this.owl.scale.setScalar(1.35);
    this.owl.position.set(1.25, 1.68, -2.1);
    this.owl.rotation.y = -0.35;
    if (owlAnim.mixer) this._mixers.push({ mixer: owlAnim.mixer, external: true });
    this.group.add(this.owl);

    // ---- HOME SQUARE (Beside You: Clock Tower + Growing Tree + Aging Friend!) ----
    this.homeGroup = new THREE.Group();
    this.group.add(this.homeGroup);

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

    // Growing Tree (Sapling -> Full Apple Tree!)
    this.sapling = assets.spawn('sapling');
    this.sapling.position.set(-2.35, 0, -2.2);
    this.appleTree = assets.spawn('apple_tree');
    this.appleTree.position.set(-2.35, 0, -2.2);
    this.homeGroup.add(this.sapling, this.appleTree);

    // Your Friend across 3 stages of life (Child -> Adult -> Elder!)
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

    // Two crystal-clear, zero-jargon floating counters
    this.youBadge = makeBadge('あなた：0.0 秒', {
      w: 0.78, h: 0.19, color: '#0284c7', fontSize: 42,
    });
    this.youBadge.position.set(0.95, 1.25, -1.65);
    this.youBadge.rotation.y = -0.32;
    this.group.add(this.youBadge);

    this.townBadge = makeBadge('街と友達：0 年後', {
      w: 0.96, h: 0.21, color: '#b45309', fontSize: 40,
    });
    this.townBadge.position.set(-1.18, 2.02, -1.68);
    this.townBadge.rotation.y = 0.35;
    this.homeGroup.add(this.townBadge);

    this._syncLifeStage();
  }

  _syncLifeStage() {
    const yrs = this.townYears;
    // Friend morphs Child -> Adult -> Elder!
    this.friendChild.visible = yrs < 12;
    this.friendAdult.visible = yrs >= 12 && yrs < 35;
    this.friendElder.visible = yrs >= 35;

    // Sapling grows into a lush Apple Tree!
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
    this.youSeconds = 0;
    this.townYears = 0;
    this.tripTime = 0;
    this.tripActive = true;
    this.app.audio.chime(660, true);
  }

  resetTown() {
    this.tripActive = false;
    this.targetU = 0;
    this.u = 0;
    this.youSeconds = 0;
    this.townYears = 0;
    this._syncLifeStage();
    this._updateBadges(true);
    this.app.audio.click(520);
  }

  getBeta() {
    if (this.u >= 0.992) return 1.0;
    return Math.min(0.9995, Math.tanh(THREE.MathUtils.clamp(this.u, 0, 0.991) * 3.1));
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 110, cutoff: 260, shimmer: 0 });
    this._syncLifeStage();
    this._updateBadges(true);
  }

  exit() {
    this.tripActive = false;
  }

  setSlider(v) {
    this.tripActive = false;
    this.targetU = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:trip') this.startRoundTrip();
    else if (id === 'act:light') {
      this.tripActive = false;
      this.targetU = this.targetU > 0.98 ? 0.0 : 1.0;
      this.app.audio.chime(this.targetU > 0.98 ? 880 : 440, true);
    } else if (id === 'act:reset') this.resetTown();
  }

  getUIState() {
    const beta = this.getBeta();
    const isLight = beta >= 0.9999;

    let headline = '「5秒で灯台へ往復」を押してみよう';
    if (this.tripActive) {
      headline = '距離が縮んで一瞬で灯台へ！ でも街では何十年も流れていく…';
    } else if (this.townYears >= 35) {
      headline = `あなたはたった ${this.youSeconds.toFixed(0)}秒。でも街では ${Math.round(this.townYears)}年が過ぎた！`;
    } else if (isLight) {
      headline = '光そのものになると、時間は止まり、遠い灯台も「0m目の前」になる';
    } else if (beta > 0.5) {
      headline = '速く動くほど、鳥の羽ばたきが止まり、遠い道が目の前へ縮む';
    }

    return {
      headline,
      slider: {
        label: '自分の速さ',
        value: this.targetU,
        readout: isLight ? '光の速さ 100%' : `光速の ${Math.round(beta * 100)}%`,
      },
      actions: [
        { id: 'act:trip', label: '🚀 5秒で灯台へ往復する', hot: true, active: this.tripActive },
        { id: 'act:light', label: isLight ? '通常の速さへ' : '✦ 光そのものになる', active: isLight },
        { id: 'act:reset', label: '↺ 0年にもどす' },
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
        this.startRoundTrip();
        h.haptic(0.5, 40);
      }
    }

    // ---- 5-SECOND PLAYABLE LIGHTSPEED ROUND-TRIP ----
    if (this.tripActive) {
      this.tripTime += dt;
      this.youSeconds = Math.min(5.0, this.tripTime);
      // Smooth bell curve of speed peaking at 99.6% light speed, turning around at t = 2.5s
      const phase = Math.min(1, this.tripTime / 5.0);
      const speedWave = Math.sin(phase * Math.PI);
      this.u = speedWave * 0.94;
      this.targetU = this.u;

      // Town ages 50 years across the 5-second round trip (especially dramatic as signals catch up on return!)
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
      if (b > 0.05) {
        this.youSeconds += dt;
        // Continuous aging when cruising fast
        if (b < 0.9999) {
          const gamma = 1 / Math.sqrt(Math.max(1e-5, 1 - b * b));
          this.townYears += (dt * (gamma - 1)) * 0.15;
        }
      }
    }

    const beta = this.getBeta();
    const isLight = beta >= 0.9999;
    const extRate = isLight ? 0 : Math.sqrt(Math.max(0, 1 - beta * beta));

    // Lorentz Length Contraction of the 54m Town Avenue & Distant Lighthouse!
    // At beta = 0 -> contract = 1.0 (Lighthouse is 54m away).
    // At beta -> 1.0 -> contract -> 0.045 (Lighthouse is right at 2.4m arm's reach in front of your face!!).
    const contract = Math.max(0.045, extRate);
    this.roadGroup.scale.z = contract;
    this.roadGroup.position.z = -1.6 * (1 - contract);

    // Environment & Sky (subtle twilight flash during decades of time-lapse!)
    const env = this.app.env.state;
    env.timeScale = extRate;
    env.contract = Math.max(0.1, contract);
    env.doppler = Math.pow(beta, 1.6);
    env.darkTarget = this.tripActive
      ? 0.35 + 0.35 * Math.sin(this.townYears * 1.8)
      : isLight ? 0.72 : 0.0;

    // Update animated Owl (freezes mid-wingbeat as extRate -> 0!) & Elder
    for (const m of this._mixers) {
      m.mixer.update(dt * (m.external ? extRate : 1.0));
    }
    this.owl.position.y = 1.68 + Math.sin(t * 2.5 * extRate) * 0.08;

    // Update School Bus rolling down avenue (slows & freezes at lightspeed!)
    this._busZ += dt * 4.2 * extRate;
    if (this._busZ > -4) this._busZ = -46;
    this.bus.position.z = this._busZ;
    for (const w of this._busWheels) w.rotation.x += dt * 6.0 * extRate;

    // Lighthouse rotating lamp
    if (this.lighthouseLamp) this.lighthouseLamp.rotation.y += dt * 2.2 * extRate;

    // Clock Tower hands spin slowly in manual slow-mo, or WHIRL wildly during the 50-year round trip!
    const towerSpin = this.tripActive ? dt * 22.0 : dt * 1.4 * extRate;
    for (const h of this._clockHands) {
      h.mesh.rotation.z -= towerSpin * h.speed;
    }

    this._syncLifeStage();
    this._updateBadges(false);
  }
}
