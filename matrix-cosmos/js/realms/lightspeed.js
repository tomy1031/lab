// js/realms/lightspeed.js — Realm 01: Living as Light
// Serene White Construct with everyday tangible objects: suspended water droplets, swinging brass pendulum,
// gliding origami bird, architectural gallery arches, and a polished Light Clock.
// As v -> c: Bullet-time freeze, exact Relativistic Aberration (world folds forward!), Doppler starbow, and 2D flat-distance collapse!
import * as THREE from 'three';
import { makeHoloLabel } from '../hud3d.js';

function createCleanClock(title, accent = '#0284c7') {
  const canvas = document.createElement('canvas');
  canvas.width = 440;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (sec, rate, col = accent) => {
    ctx.clearRect(0, 0, 440, 440);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.beginPath();
    ctx.arc(220, 220, 200, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    ctx.stroke();

    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      ctx.beginPath();
      ctx.moveTo(220 + Math.cos(a) * (major ? 168 : 180), 220 + Math.sin(a) * (major ? 168 : 180));
      ctx.lineTo(220 + Math.cos(a) * 192, 220 + Math.sin(a) * 192);
      ctx.strokeStyle = major ? col : 'rgba(15,23,42,0.18)';
      ctx.lineWidth = major ? 4 : 1.5;
      ctx.stroke();
    }

    const ang = ((sec % 60) / 60) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(220, 220);
    ctx.lineTo(220 + Math.cos(ang) * 155, 220 + Math.sin(ang) * 155);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();

    const msAng = (sec % 1) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(220, 220, 130, -Math.PI / 2, msAng);
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = '700 26px "Inter", "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 220, 114);

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 50px "JetBrains Mono", monospace';
    ctx.fillText(`${sec.toFixed(2)}s`, 220, 300);

    ctx.fillStyle = rate < 0.01 ? '#dc2626' : col;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(rate < 0.005 ? '静止 (0.00x)' : `進み ${(rate * 100).toFixed(1)}%`, 220, 344);
    tex.needsUpdate = true;
  };

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.76),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  );
  mesh.userData.draw = draw;
  draw(0, 1);
  return mesh;
}

export class LightspeedRealm {
  constructor(app) {
    this.app = app;
    this.id = 'lightspeed';
    this.shortLabel = '01 光として生きる';
    this.title = 'LIGHTSPEED // 光の速度を生きる体感';
    this.group = new THREE.Group();

    this.u = 0.0;
    this.targetU = 0.0;
    this.photonFreeze = false;
    this.properTime = 0;
    this.externalTime = 0;
    this._lastProperTick = 0;
    this._lastExtTick = 0;

    this._buildDropletCascade();
    this._buildEverydayObjects();
    this._buildAberrationStars();
    this._buildLightClock();
    this._buildClocks();
  }

  getBeta() {
    if (this.photonFreeze || this.u >= 0.995) return 1.0;
    return Math.min(0.9998, Math.tanh(THREE.MathUtils.clamp(this.u, 0, 0.994) * 3.1));
  }

  getGamma(beta) {
    if (beta >= 0.9999) return Infinity;
    return 1 / Math.sqrt(Math.max(1e-9, 1 - beta * beta));
  }

  // Everyday familiar phenomenon: suspended crystal water droplets falling around you (Bullet Time -> complete crystal stillness!)
  _buildDropletCascade() {
    const COUNT = 180;
    const geo = new THREE.SphereGeometry(0.032, 14, 12);
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#e0f2fe',
      roughness: 0.06,
      metalness: 0.1,
      transmission: 0.65,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
    });
    this.droplets = new THREE.InstancedMesh(geo, mat, COUNT);
    this.droplets.frustumCulled = false;
    this._dropData = [];
    this._tmpMat = new THREE.Matrix4();
    this._tmpCol = new THREE.Color();
    this._tmpPos = new THREE.Vector3();
    this._tmpScale = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();

    for (let i = 0; i < COUNT; i++) {
      const angle = (i / COUNT) * Math.PI * 2 + (i % 7) * 0.43;
      const radius = 1.85 + Math.pow((i * 0.6180339) % 1, 0.7) * 5.2;
      this._dropData.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius - 1.2,
        y0: ((i * 0.37) % 1) * 5.2,
        speed: 1.5 + (i % 5) * 0.32,
        size: 0.55 + (i % 4) * 0.3,
      });
    }
    this.group.add(this.droplets);
  }

  // Minimalist everyday sculptural objects in the White Construct:
  // 1) A gracefully swinging brass pendulum, 2) A gliding origami bird, 3) Clean architectural perspective arches
  _buildEverydayObjects() {
    // Brass Pendulum right-of-center
    this.pendGroup = new THREE.Group();
    this.pendGroup.position.set(-1.35, 2.55, -2.5);
    const pivot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.36, 12).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6, roughness: 0.3 })
    );
    this.pendArm = new THREE.Group();
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 1.35, 8),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.7, roughness: 0.25 })
    );
    rod.position.y = -0.675;
    const bob = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 24, 18),
      new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.75, roughness: 0.22 })
    );
    bob.position.y = -1.35;
    this.pendArm.add(rod, bob);
    this.pendGroup.add(pivot, this.pendArm);
    this.group.add(this.pendGroup);

    // Sculptural Origami Bird gliding in a wide circle around you (freezes mid-wingbeat at lightspeed!)
    this.birdGroup = new THREE.Group();
    const birdMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.35,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 4).rotateX(-Math.PI / 2), birdMat);
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.1, 0.32, 0, -0.04, 0, 0, -0.14], 3));
    wingGeo.computeVertexNormals();
    this.wingL = new THREE.Mesh(wingGeo, birdMat);
    this.wingR = new THREE.Mesh(wingGeo, birdMat);
    this.wingR.scale.x = -1;
    this.birdGroup.add(body, this.wingL, this.wingR);
    this.group.add(this.birdGroup);

    // Minimalist architectural arches receding into -Z (visually showing Lorentz length contraction!)
    this.arches = [];
    const archGeo = new THREE.TorusGeometry(3.2, 0.025, 10, 56, Math.PI);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.35,
        metalness: 0.3,
        transparent: true,
        opacity: 0.72,
      });
      const m = new THREE.Mesh(archGeo, mat);
      m.position.set(0, 0.02, -2.5 - i * 3.4);
      m.userData = { baseZ: -2.5 - i * 3.4, mat };
      this.arches.push(m);
      this.group.add(m);
    }
  }

  // Exact Einstein Relativistic Aberration sphere of luminous landmarks:
  // As v -> c, landmarks originally BEHIND you visibly fold forward into a bright ring directly ahead of you!
  _buildAberrationStars() {
    const N = 220;
    const geo = new THREE.SphereGeometry(0.075, 10, 8);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.starMesh = new THREE.InstancedMesh(geo, mat, N);
    this.starMesh.frustumCulled = false;
    this._starDirs = [];
    for (let i = 0; i < N; i++) {
      // Fibonacci sphere distribution in full 360°
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const phi = i * 2.3999632;
      const dir = new THREE.Vector3(Math.cos(phi) * r, y, Math.sin(phi) * r).normalize();
      this._starDirs.push({ dir, dist: 14 + (i % 7) * 2.2 });
    }
    this.group.add(this.starMesh);
  }

  // Clean silver-and-gold Light Clock floating on your right
  _buildLightClock() {
    this.lcGroup = new THREE.Group();
    this.lcGroup.position.set(1.42, 1.48, -2.15);
    this.lcGroup.rotation.y = -0.45;
    this.group.add(this.lcGroup);

    const mMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.85, roughness: 0.15 });
    const topM = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.026, 0.24), mMat);
    topM.position.y = 0.48;
    const botM = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.026, 0.24), mMat);
    botM.position.y = -0.48;
    this.lcGroup.add(topM, botM);

    this.lcPhoton = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );
    this.lcGroup.add(this.lcPhoton);

    const trailPts = new Float32Array(64 * 3);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(trailPts, 3));
    this.lcTrail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: '#0284c7' }));
    this.lcGroup.add(this.lcTrail);
    this.lcHistory = [];

    const lab = makeHoloLabel('光時計 — 光速は一定\n斜めに進むほど1往復が延びる', { w: 0.92, h: 0.2, fontSize: 28 });
    lab.position.set(0, 0.68, 0);
    this.lcGroup.add(lab);
  }

  _buildClocks() {
    this.properClock = createCleanClock('あなたの時間 (固有時 τ)', '#0284c7');
    this.properClock.position.set(-1.35, 1.48, -1.95);
    this.properClock.rotation.y = 0.45;
    this.group.add(this.properClock);

    this.extClock = createCleanClock('外の世界の時間', '#d97706');
    this.extClock.position.set(0, 2.35, -3.2);
    this.group.add(this.extClock);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.darkTarget = 0.0;
    this.app.audio.setAtmosphere({ baseFreq: 110, cutoff: 260, shimmer: 0 });
  }

  exit() {}

  setSlider(v) {
    this.photonFreeze = v >= 0.995;
    this.targetU = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:bullet') {
      this.photonFreeze = false;
      this.targetU = 0.46; // ~0.89c Bullet-Time sweet spot
      this.app.audio.click(660);
    } else if (id === 'act:aberration') {
      this.photonFreeze = false;
      this.targetU = 0.86; // ~0.991c dramatic forward sky fold!
      this.app.audio.click(880);
    } else if (id === 'act:photon') {
      this.photonFreeze = !this.photonFreeze;
      this.targetU = this.photonFreeze ? 1.0 : 0.0;
      this.app.audio.chime(this.photonFreeze ? 784 : 440, this.photonFreeze);
    }
  }

  getUIState() {
    const beta = this.getBeta();
    const gamma = this.getGamma(beta);
    const extRate = isFinite(gamma) ? 1 / gamma : 0;
    const isFrozen = beta >= 0.9999;

    const telemetry = isFrozen
      ? `v = 1.0000 c  |  外の時間の流れ: 完全静止  |  宇宙の進行距離 L → 0 m`
      : `v = ${beta.toFixed(4)} c  |  γ = ${gamma.toFixed(2)}  |  外の世界の進み: ${(extRate * 100).toFixed(1)}%`;

    let insight = '水滴・振り子・鳥が浮かぶ白い空間。速度を上げて、日常の時間がほどける感覚を味わおう。';
    if (isFrozen) {
      insight = '【光として生きる】外の時間は止まり、138億光年の距離さえ「0メートルの平面」に折り畳まれる。';
    } else if (beta > 0.88) {
      insight = '【光行差の知覚】背後にあった星や空間まで前方の視野へ回り込み、青い光の輪に集まる！';
    } else if (beta > 0.45) {
      insight = '【バレットタイム】空中に止まりかけた水滴や鳥の周りを、自分の頭を動かして覗き込める。';
    }

    return {
      telemetry,
      insight,
      slider: {
        label: 'あなたの速度 (v / c)',
        value: this.targetU,
        readout: isFrozen ? '1.000 c (光)' : `${beta.toFixed(3)} c`,
      },
      actions: [
        { id: 'act:bullet', label: '💧 バレットタイム (0.89c)', active: !isFrozen && beta > 0.75 && beta < 0.95 },
        { id: 'act:aberration', label: '🌌 視野の前方収束 (0.99c)', active: !isFrozen && beta >= 0.95 },
        { id: 'act:photon', label: isFrozen ? '通常時間へ戻る' : '✦ 光になる (1.00c)', hot: true, active: isFrozen },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) {
      this.photonFreeze = false;
      this.targetU = THREE.MathUtils.clamp(this.targetU + stickY * dt * 0.42, 0, 1);
      if (this.targetU >= 0.995) this.photonFreeze = true;
    }
    if (!this.app.xrActive) {
      if (input.keys.has('ArrowUp')) { this.photonFreeze = false; this.targetU = Math.min(1, this.targetU + dt * 0.4); }
      if (input.keys.has('ArrowDown')) { this.photonFreeze = false; this.targetU = Math.max(0, this.targetU - dt * 0.4); }
    }
    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) this.onAction('act:photon');
    }

    this.u = THREE.MathUtils.lerp(this.u, this.targetU, Math.min(1, dt * 5.5));
    const beta = this.getBeta();
    const gamma = this.getGamma(beta);
    const extRate = isFinite(gamma) ? 1 / gamma : 0;

    // Smoothly darken sky slightly only at ultra-relativistic speeds (>0.92c) so forward sapphire starbow shines!
    const env = this.app.env.state;
    env.timeScale = extRate;
    env.darkTarget = THREE.MathUtils.smoothstep(beta, 0.85, 0.995) * 0.82;
    env.doppler = Math.pow(beta, 1.7);
    env.contract = Math.max(0.08, extRate);

    this.properTime += dt;
    this.externalTime += dt * extRate;

    if (Math.floor(this.properTime) !== this._lastProperTick) {
      this._lastProperTick = Math.floor(this.properTime);
      if (beta > 0.3) this.app.audio.clockTick(1, true);
    }
    if (extRate > 0.01 && Math.floor(this.externalTime) !== this._lastExtTick) {
      this._lastExtTick = Math.floor(this.externalTime);
      this.app.audio.clockTick(extRate, false);
    }
    this.app.audio.setAtmosphere({
      baseFreq: 110 + beta * 35,
      cutoff: 240 + beta * 360,
      shimmer: Math.pow(beta, 2.8),
      shimmerFreq: 528 + beta * 264,
    });

    // Update suspended crystal water droplets (slow to complete crystalline suspension!)
    const contractZ = Math.max(0.09, extRate);
    for (let i = 0; i < this._dropData.length; i++) {
      const d = this._dropData[i];
      const y = ((d.y0 - this.externalTime * d.speed) % 5.2 + 5.2) % 5.2;
      const z = d.z * contractZ - 1.5 * (1 - contractZ);
      this._tmpPos.set(d.x, y, z);
      // Slight vertical tear-drop stretch when falling, spherical pearl when frozen!
      const stretch = 1.0 + extRate * 0.45;
      this._tmpScale.set(d.size, d.size * stretch, d.size);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.droplets.setMatrixAt(i, this._tmpMat);
    }
    this.droplets.instanceMatrix.needsUpdate = true;

    // Everyday swinging pendulum & gliding origami bird — both freeze in external time!
    this.pendArm.rotation.z = Math.sin(this.externalTime * 2.3) * 0.58;
    const bAng = this.externalTime * 0.52;
    this.birdGroup.position.set(Math.cos(bAng) * 2.15, 2.0 + Math.sin(this.externalTime * 1.1) * 0.18, -2.0 + Math.sin(bAng) * 1.45 * contractZ);
    this.birdGroup.rotation.y = -bAng;
    const flap = Math.sin(this.externalTime * 6.5) * 0.52;
    this.wingL.rotation.z = flap;
    this.wingR.rotation.z = -flap;

    // Lorentz-contracted architectural arches rushing smoothly inward
    const flow = beta * 12.0;
    for (const a of this.arches) {
      a.userData.baseZ += flow * dt;
      if (a.userData.baseZ > 3) a.userData.baseZ -= 12 * 3.4;
      a.position.z = a.userData.baseZ * contractZ - 1.4 * (1 - contractZ);
      a.userData.mat.color.set('#cbd5e1').lerp(new THREE.Color('#38bdf8'), Math.pow(beta, 1.5));
    }

    // Exact Relativistic Aberration on 360° star-nodes: cos(theta') = (cos(theta) + beta) / (1 + beta * cos(theta))
    // Forward direction is -Z, so cos(theta) = -dir.z
    const cBlue = new THREE.Color('#38bdf8');
    const cWhite = new THREE.Color('#ffffff');
    const cRed = new THREE.Color('#ef4444');
    const cNeutral = new THREE.Color('#64748b');
    const effBeta = Math.min(0.985, beta);
    for (let i = 0; i < this._starDirs.length; i++) {
      const s = this._starDirs[i];
      const cosT = -s.dir.z;
      const cosTp = (cosT + effBeta) / (1 + effBeta * cosT);
      const sinTp = Math.sqrt(Math.max(0, 1 - cosTp * cosTp));
      const xyLen = Math.hypot(s.dir.x, s.dir.y) || 1;
      const nx = (s.dir.x / xyLen) * sinTp;
      const ny = (s.dir.y / xyLen) * sinTp;
      const nz = -cosTp;

      this._tmpPos.set(nx * s.dist, 1.5 + ny * s.dist, nz * s.dist);
      const sz = 0.5 + beta * (0.6 + Math.max(0, cosTp) * 1.1);
      this._tmpScale.setScalar(sz);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this.starMesh.setMatrixAt(i, this._tmpMat);

      // Relativistic Doppler color shift
      if (beta < 0.05) this._tmpCol.copy(cNeutral);
      else if (cosTp > 0.5) this._tmpCol.copy(cBlue).lerp(cWhite, (cosTp - 0.5) * 1.8 * beta);
      else if (cosTp < 0) this._tmpCol.copy(cNeutral).lerp(cRed, -cosTp * beta);
      else this._tmpCol.copy(cNeutral).lerp(cBlue, cosTp * 2 * beta);
      this.starMesh.setColorAt(i, this._tmpCol);
    }
    this.starMesh.instanceMatrix.needsUpdate = true;
    if (this.starMesh.instanceColor) this.starMesh.instanceColor.needsUpdate = true;

    // Light clock photon & diagonal trail
    const lcCycle = (this.externalTime * 1.15) % 2.0;
    const tri = lcCycle < 1 ? lcCycle : 2 - lcCycle;
    const py = -0.44 + tri * 0.88;
    const px = Math.sin(this.properTime * 1.35) * 0.34 * beta;
    this.lcPhoton.position.set(px, py, 0);
    this.lcHistory.push(new THREE.Vector3(px, py, 0));
    if (this.lcHistory.length > 64) this.lcHistory.shift();
    const arr = this.lcTrail.geometry.attributes.position.array;
    for (let i = 0; i < 64; i++) {
      const p = this.lcHistory[Math.min(i, this.lcHistory.length - 1)] || new THREE.Vector3();
      const age = (this.lcHistory.length - 1 - i) * 0.011 * beta;
      arr[i * 3] = THREE.MathUtils.clamp(p.x - age, -0.4, 0.4);
      arr[i * 3 + 1] = p.y;
      arr[i * 3 + 2] = 0.01;
    }
    this.lcTrail.geometry.attributes.position.needsUpdate = true;

    // Clock redraws ~18Hz
    this._clkAcc = (this._clkAcc || 0) + dt;
    if (this._clkAcc > 0.055) {
      this._clkAcc = 0;
      this.properClock.userData.draw(this.properTime, 1.0, '#0284c7');
      this.extClock.userData.draw(this.externalTime, extRate, extRate < 0.01 ? '#dc2626' : '#d97706');
    }
  }
}
