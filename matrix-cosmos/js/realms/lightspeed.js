// js/realms/lightspeed.js — Realm 01: 光の速さと時間 (Physically Honest, Perspective-Driven!)
//   1) ① なぜ時間が遅れる？ : Ball thrown from moving bus speeds up (bus + ball), but LIGHT NEVER speeds up (cosmic speed cap)!
//      Because light cannot speed up yet must travel a longer diagonal inside the moving bus, 1 tick MUST take longer!
//   2) ② 25光年先の星「ベガ」往復 : Switch perspectives live!
//      - Earth Friend's Perspective: 25 light-years away -> 50 years round-trip, ship clock runs 10x slower.
//      - Your Ship's Perspective   : Your clock runs normal 1x, but space ahead contracts 25 ly -> 2.5 ly (5 years round-trip)!
//   3) ③ 光そのものの視点 : At 100% light speed, 25 light-years flattens to 0m right in front of your face & 0.000s passes!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SUBS = [
  { id: 'why', tab: '① なぜ光だけ遅れる？' },
  { id: 'vega', tab: '② 25光年先の星(視点切替)' },
  { id: 'photon', tab: '③ 光そのものの視点' },
];

export class LightspeedRealm {
  constructor(app) {
    this.app = app;
    this.id = 'lightspeed';
    this.shortLabel = '01 光の速さ';
    this.title = '01 // 光の速さと時間';
    this.group = new THREE.Group();

    this.subIdx = 0;
    this.u = 0.72;
    this.targetU = 0.72;
    this.shipPerspective = true; // true = Ship view (space contracts 25ly -> 2.5ly), false = Earth view (50 yrs, ship clock slow)
    this._ballX = -2.2;
    this._lightX = -2.2;
    this._clockS = 0;
    this._clockM = 0;
    this._ticksS = 0;
    this._ticksM = 0;
    this._zigPts = [];

    this._buildWhyBallVsLight();
    this._buildVegaStarTrip();
    this.setSub(0, false);
  }

  // ---- Sub-Screen 0: BALL SPEEDS UP vs LIGHT NEVER SPEEDS UP -> Diagonal Clock MUST Slow! ----
  _buildWhyBallVsLight() {
    const assets = this.app.assets;
    this.whyGroup = new THREE.Group();
    this.group.add(this.whyGroup);

    // UPPER TRACK: Moving Bus throwing a Ball (adds speed!) vs firing Light (NEVER adds speed!)
    const upperTrack = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.06, 0.9),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75 })
    );
    upperTrack.position.set(0, 1.95, -3.2);
    this.whyGroup.add(upperTrack);

    this.raceBus = assets.spawn('bus');
    this.raceBus.scale.setScalar(0.22);
    this.raceBus.rotation.y = Math.PI / 2;
    this.raceBus.position.set(-2.6, 1.98, -3.2);
    this.whyGroup.add(this.raceBus);

    // Ball (Green — speeds up WITH the bus!) vs Light Pulse (Gold — LOCKED at universal max speed!)
    this.raceBall = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
    this.raceBall.position.set(-2.2, 2.22, -3.0);
    this.raceLight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: '#fbbf24' }));
    this.raceLight.position.set(-2.2, 2.22, -3.4);
    this.whyGroup.add(this.raceBall, this.raceLight);

    this.raceBadge = makeBadge('緑ボール＝バスの速さが足される ／ 金の光＝絶対に速さが足されない！', {
      w: 2.25, h: 0.22, color: '#0f172a', fontSize: 28,
    });
    this.raceBadge.position.set(0, 2.75, -3.2);
    this.whyGroup.add(this.raceBadge);

    // LOWER STAGE: Stationary Light Clock vs Moving Light Clock (Now you KNOW why light can't speed up!)
    const mirrorGeo = new THREE.BoxGeometry(0.85, 0.05, 0.65);
    const mirrorMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.25 });

    this.statClock = new THREE.Group();
    this.statClock.position.set(-2.2, 0.25, -2.9);
    const sBot = new THREE.Mesh(mirrorGeo, mirrorMat); sBot.position.y = 0.05;
    const sTop = new THREE.Mesh(mirrorGeo, mirrorMat); sTop.position.y = 1.25;
    this.sPhoton = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: '#0284c7' }));
    const sLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.08, 0), new THREE.Vector3(0, 1.22, 0)]),
      new THREE.LineBasicMaterial({ color: '#0284c7' })
    );
    this.sBadge = makeBadge('静止時計：0 拍', { w: 0.92, h: 0.18, color: '#0284c7', fontSize: 32 });
    this.sBadge.position.set(0, 1.52, 0);
    this.statClock.add(sBot, sTop, this.sPhoton, sLine, this.sBadge);

    this.movClock = new THREE.Group();
    this.movClock.position.set(1.2, 0.25, -2.9);
    const mBot = new THREE.Mesh(mirrorGeo, mirrorMat); mBot.position.y = 0.05;
    const mTop = new THREE.Mesh(mirrorGeo, mirrorMat); mTop.position.y = 1.25;
    this.mPhoton = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), new THREE.MeshBasicMaterial({ color: '#dc2626' }));
    this.mBadge = makeBadge('動く時計：0 拍', { w: 0.92, h: 0.18, color: '#dc2626', fontSize: 32 });
    this.mBadge.position.set(0, 1.52, 0);
    this.movClock.add(mBot, mTop, this.mPhoton, this.mBadge);

    this.ZN = 60;
    this.zigGeo = new THREE.BufferGeometry();
    this.zigGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.ZN * 3), 3));
    this.zigLine = new THREE.Line(this.zigGeo, new THREE.LineBasicMaterial({ color: '#f59e0b' }));
    this.zigLine.position.set(0, 0.25, -2.86);

    this.whyGroup.add(this.statClock, this.movClock, this.zigLine);
  }

  // ---- Sub-Screens 1 & 2: Physically Honest 25-Light-Year Star "Vega" + Perspective Switch! ----
  _buildVegaStarTrip() {
    this.vegaGroup = new THREE.Group();
    this.group.add(this.vegaGroup);

    // Space corridor stretching 25 light-years (mapped to 25m -> contracts down to 2.5m or 0m!)
    this.spaceCorridor = new THREE.Group();
    this.vegaGroup.add(this.spaceCorridor);

    // Light-year distance markers every 5 light-years
    for (let ly = 5; ly <= 25; ly += 5) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.025, 10, 48),
        new THREE.MeshBasicMaterial({ color: ly === 25 ? '#fbbf24' : '#38bdf8', transparent: true, opacity: 0.55 })
      );
      ring.position.set(0, 1.5, -ly);
      this.spaceCorridor.add(ring);
    }

    // Blue Earth at z = -1.5 (Home)
    this.earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 28, 20),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.55 })
    );
    this.earthMesh.position.set(-1.35, 1.15, -2.2);
    this.vegaGroup.add(this.earthMesh);

    // Radiant Star "Vega" 25 light-years ahead!
    this.vegaStar = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 28, 20),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    this.vegaStar.position.set(0, 1.5, -25);
    const vegaGlow = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.25 })
    );
    this.vegaStar.add(vegaGlow);
    this.spaceCorridor.add(this.vegaStar);

    // Sleek Starship traveling between Earth and Vega (visible in Earth perspective!)
    this.shipMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.72, 16).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.6, roughness: 0.2 })
    );
    this.shipMesh.position.set(0.35, 1.4, -4.0);
    this.vegaGroup.add(this.shipMesh);

    this.earthBadge = makeBadge('地球の時計：50年（25光年先）', {
      w: 1.45, h: 0.21, color: '#38bdf8', bg: 'rgba(10,16,30,0.9)', border: '#38bdf8', fontSize: 28,
    });
    this.earthBadge.position.set(-1.35, 2.05, -2.2);

    this.shipBadge = makeBadge('宇宙船：5年（距離が2.5光年へ縮んだ！）', {
      w: 1.65, h: 0.21, color: '#fbbf24', bg: 'rgba(10,16,30,0.9)', border: '#fbbf24', fontSize: 27,
    });
    this.shipBadge.position.set(1.15, 2.05, -2.2);

    this.vegaGroup.add(this.earthBadge, this.shipBadge);
  }

  setSub(idx, playSound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = SUBS[this.subIdx].id;
    this.whyGroup.visible = id === 'why';
    this.vegaGroup.visible = id !== 'why';

    if (id === 'why') {
      this.targetU = 0.76; this.u = 0.76;
      this._ticksS = 0; this._ticksM = 0; this._zigPts.length = 0;
    } else if (id === 'vega') {
      this.targetU = 0.92; this.u = 0.92;
      this.shipPerspective = true;
    } else {
      this.targetU = 1.0; this.u = 1.0;
      this.shipPerspective = true;
    }
    if (playSound) this.app.audio.chime(500 + this.subIdx * 90, true);
  }

  getBeta() {
    if (this.u >= 0.992) return 1.0;
    return Math.min(0.995, Math.tanh(THREE.MathUtils.clamp(this.u, 0, 0.991) * 3.1));
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 110, cutoff: 260, shimmer: 0 });
    this.setSub(this.subIdx, false);
  }

  exit() {
    this.app.env.state.darkTarget = 0;
  }

  setSlider(v) {
    this.targetU = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = SUBS.findIndex((s) => s.id === id.slice(4));
      if (idx >= 0) this.setSub(idx, true);
      return;
    }
    if (id === 'act:toggle_bus') {
      this.targetU = this.targetU > 0.4 ? 0.0 : 0.78;
      this._ticksS = 0; this._ticksM = 0;
      this.app.audio.chime(this.targetU > 0.4 ? 784 : 440, true);
    } else if (id === 'act:persp') {
      this.shipPerspective = !this.shipPerspective;
      this.app.audio.chime(this.shipPerspective ? 740 : 480, true);
    } else if (id === 'act:light') {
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

    if (id === 'why') {
      return {
        headline: 'ボールは走るバスから投げると速くなる。でも「光」だけは絶対に速くならない→だからナナメを走る分だけ1拍が遅れる！',
        subTabs,
        slider: { label: 'バスの速さ', value: this.targetU, readout: `光速の ${Math.round(beta * 100)}%` },
        actions: [
          { id: 'act:toggle_bus', label: beta > 0.25 ? '⏹ バスを止める' : '▶ バスを光速近くで走らせる！', hot: true, active: beta > 0.25 },
          { id: 'act:next', label: '次へ：25光年先の星（視点切替） ▶' },
        ],
      };
    }

    if (id === 'vega') {
      const gamma = 1 / Math.sqrt(Math.max(0.01, 1 - beta * beta));
      const shipLy = (25 / gamma).toFixed(1);
      const shipYrs = (50 / gamma).toFixed(1);
      return {
        headline: this.shipPerspective
          ? `【宇宙船の視点】25光年先の星が「${shipLy}光年」へ縮み、自分はたった ${shipYrs}年で往復できる！`
          : `【地球の視点】星は25光年のまま50年かかるが、宇宙船の中の時計が ${gamma.toFixed(1)}分の1 に遅れている！`,
        subTabs,
        slider: { label: '宇宙船の速さ', value: this.targetU, readout: `光速の ${Math.round(beta * 100)}%` },
        actions: [
          { id: 'act:persp', label: this.shipPerspective ? '🌍 地球の友達の視点へ切替！' : '🚀 宇宙船のあなたの視点へ切替！', hot: true, active: this.shipPerspective },
          { id: 'act:next', label: '次へ：光そのものの視点 ▶' },
        ],
      };
    }

    return {
      headline: isLight
        ? '【光速100%】25光年先の星が「0m目の前」に折り畳まれ、出発した瞬間に0.000秒で到着している！'
        : 'スライダーを100%へ振り切ると、25光年の宇宙が1枚の0mの壁へ折り畳まれる',
      subTabs,
      slider: { label: '光になる', value: this.targetU, readout: isLight ? '光速 100% (0m・0秒)' : `光速の ${Math.round(beta * 100)}%` },
      actions: [
        { id: 'act:light', label: isLight ? '通常の速さへ戻す' : '✦ 光そのものになる (100%)', hot: true, active: isLight },
        { id: 'act:next', label: '最初へ：なぜ光だけ遅れる？ ▶' },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetU = THREE.MathUtils.clamp(this.targetU + stickY * dt * 0.45, 0, 1);

    const id = SUBS[this.subIdx].id;
    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.onAction(id === 'why' ? 'act:toggle_bus' : id === 'vega' ? 'act:persp' : 'act:light');
        h.haptic(0.45, 30);
      }
    }

    this.u = THREE.MathUtils.lerp(this.u, this.targetU, Math.min(1, dt * 5));
    const beta = this.getBeta();

    if (id === 'why') {
      this.app.env.state.darkTarget = 0.0;
      const b = Math.min(0.92, beta);
      const slow = Math.sqrt(Math.max(0.05, 1 - b * b));

      // Upper race: Moving Bus physically drives forward! Ball moves at (bus + ball) speed, Light is LOCKED at constant c!
      const busSpd = b * 1.45;
      this._busX = (this._busX ?? -3.2) + dt * busSpd;
      if (this._busX > -0.8) {
        this._busX = -3.2;
        this._ballX = this._busX + 0.72;
        this._lightX = this._busX + 0.72;
      }
      this.raceBus.position.x = this._busX;
      this._ballX += dt * (2.2 + busSpd * 1.65);
      this._lightX += dt * 3.0; // NEVER increases with bus speed!
      if (this._ballX > 3.8) this._ballX = this._busX + 0.72;
      if (this._lightX > 3.8) this._lightX = this._busX + 0.72;
      this.raceBall.position.x = this._ballX;
      this.raceLight.position.x = this._lightX;

      const prevS = Math.floor(this._clockS);
      this._clockS += dt * 1.1;
      if (Math.floor(this._clockS) > prevS) {
        this._ticksS++;
        this.sBadge.userData.updateText(`静止時計：${this._ticksS} 拍`, '#0284c7');
      }
      const fS = this._clockS % 1;
      this.sPhoton.position.y = 0.08 + (fS < 0.5 ? fS * 2 : (1 - fS) * 2) * 1.14;

      const prevM = Math.floor(this._clockM);
      this._clockM += dt * 1.1 * slow;
      if (Math.floor(this._clockM) > prevM) {
        this._ticksM++;
        this.mBadge.userData.updateText(`動く時計：${this._ticksM} 拍`, '#dc2626');
      }
      const fM = this._clockM % 1;
      const yM = 0.08 + (fM < 0.5 ? fM * 2 : (1 - fM) * 2) * 1.14;
      const xM = 1.2 + Math.sin(t * (0.4 + b * 1.9)) * (b * 1.85);
      this.movClock.position.x = xM;
      this.mPhoton.position.y = yM;

      this._zigPts.push(new THREE.Vector3(xM, yM, 0));
      if (this._zigPts.length > this.ZN) this._zigPts.shift();
      const arr = this.zigGeo.attributes.position.array;
      for (let i = 0; i < this.ZN; i++) {
        const pt = this._zigPts[Math.min(i, this._zigPts.length - 1)] || new THREE.Vector3(xM, yM, 0);
        arr[i * 3] = pt.x; arr[i * 3 + 1] = pt.y; arr[i * 3 + 2] = 0;
      }
      this.zigGeo.attributes.position.needsUpdate = true;
      return;
    }

    // Sub-Screens 1 & 2: 25-Light-Year Vega Trip (Earth View vs Ship View) & 100% Photon View
    this.app.env.state.darkTarget = 0.94;
    const isLight = beta >= 0.9999;
    const gamma = isLight ? 50 : 1 / Math.sqrt(Math.max(0.005, 1 - beta * beta));
    const contract = (id === 'photon' || this.shipPerspective) ? Math.max(0.06, 1 / gamma) : 1.0;

    this.spaceCorridor.scale.z = contract;
    this.earthMesh.rotation.y = t * 0.4;
    this.shipMesh.visible = id === 'vega' && !this.shipPerspective;
    if (this.shipMesh.visible) {
      const trip = 0.5 - 0.5 * Math.cos(t * 0.55);
      this.shipMesh.position.z = THREE.MathUtils.lerp(-2.5, -23.5, trip);
    }

    const bKey = `${id}|${this.shipPerspective}|${Math.round(beta * 100)}`;
    if (bKey !== this._lastVegaKey) {
      this._lastVegaKey = bKey;
      const ly = isLight ? '0.0' : (25 / gamma).toFixed(1);
      const yrs = isLight ? '0.0' : (50 / gamma).toFixed(1);
      this.earthBadge.userData.updateText('地球側：25光年先・往復50年', '#38bdf8', 'rgba(10,16,30,0.9)', '#38bdf8');
      this.shipBadge.userData.updateText(
        isLight ? '光の視点：0m・0.000秒で即着！' : `宇宙船側：距離 ${ly}光年・往復 ${yrs}年`,
        '#fbbf24', 'rgba(10,16,30,0.9)', '#fbbf24'
      );
    }
  }
}
