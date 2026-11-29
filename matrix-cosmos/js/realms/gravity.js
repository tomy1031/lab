// js/realms/gravity.js — Realm 03: Space Itself Flows Like a Waterfall (Gullstrand-Painlevé River Model + Einstein Lensing + Time Dilation)
import * as THREE from 'three';
import { makeHoloLabel } from '../hud3d.js';

const WELL_VERT = /* glsl */ `
uniform float uMass;
varying float vDepth;
varying vec2 vUv;
varying float vR;
void main() {
  vUv = uv;
  vec3 p = position;
  float r = length(p.xz);
  float rs = 0.34 + uMass * 0.52;
  float depth = -(uMass * 2.15) / sqrt(r * r + rs * rs * 0.55);
  p.y += max(depth, -3.1);
  vDepth = depth;
  vR = r;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const WELL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uMass;
varying float vDepth;
varying vec2 vUv;
varying float vR;
void main() {
  vec2 g = abs(fract(vUv * 24.0 - 0.5) - 0.5);
  float line = smoothstep(0.43, 0.48, max(g.x, g.y));
  float ring = smoothstep(0.08, 0.0, abs(fract(vR * 0.95 + uTime * (0.28 + uMass * 0.35)) - 0.5));
  float wellGlow = smoothstep(-0.25, -2.4, vDepth);
  vec3 col = mix(vec3(0.24, 0.62, 0.92), vec3(0.96, 0.65, 0.18), wellGlow * 0.75);
  col = mix(col, vec3(0.92, 0.24, 0.24), smoothstep(-1.45, -2.6, vDepth));
  float fade = smoothstep(4.5, 1.4, vR);
  gl_FragColor = vec4(col, clamp((line * 0.55 + ring * 0.24 + wellGlow * 0.18) * fade, 0.0, 0.88));
}
`;

function makeRadialClock(label) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (sec, rate, col) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(10, 16, 30, 0.84)';
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.stroke();

    const ang = ((sec % 10) / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(ang) * 84, 128 + Math.sin(ang) * 84);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.font = '700 22px "Inter", "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 128, 72);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px "JetBrains Mono", monospace';
    ctx.fillText(`${(rate * 100).toFixed(0)}%`, 128, 184);
    tex.needsUpdate = true;
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.46),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  );
  mesh.userData.draw = draw;
  draw(0, 1, '#38bdf8');
  return mesh;
}

export class GravityRealm {
  constructor(app) {
    this.app = app;
    this.id = 'gravity';
    this.shortLabel = '03 落ち続ける空間';
    this.title = 'GRAVITY // 空間そのものが流れ落ちる滝';
    this.group = new THREE.Group();

    this.center = new THREE.Vector3(0, 1.48, -3.1);
    this.massParam = 0.62;
    this.autoLensing = true;
    this._launchTimer = 0;

    this._buildWell();
    this._buildSpaceRiver();
    this._buildBlackHole();
    this._buildClocks();
    this._buildPhotons();
  }

  _buildWell() {
    const g = new THREE.PlaneGeometry(8.8, 8.8, 80, 80);
    g.rotateX(-Math.PI / 2);
    this.wellUniforms = { uMass: { value: this.massParam }, uTime: { value: 0 } };
    this.wellMesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: WELL_VERT,
        fragmentShader: WELL_FRAG,
        uniforms: this.wellUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.wellMesh.position.set(this.center.x, this.center.y - 0.16, this.center.z);
    this.group.add(this.wellMesh);
  }

  // 3D "River of Space" markers flowing radially inward at escape velocity sqrt(2GM/r):
  // Visually communicates why light & matter both fall — space itself is flowing into the dark sphere!
  _buildSpaceRiver() {
    const N = 260;
    const geo = new THREE.SphereGeometry(0.022, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.72 });
    this.riverMesh = new THREE.InstancedMesh(geo, mat, N);
    this.riverMesh.frustumCulled = false;
    this._river = [];
    this._tm = new THREE.Matrix4();
    this._tp = new THREE.Vector3();
    this._ts = new THREE.Vector3();
    this._tq = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      const u = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const dir = new THREE.Vector3(Math.cos(phi) * s, u * 0.75, Math.sin(phi) * s).normalize();
      this._river.push({ dir, r: 0.6 + Math.random() * 3.8 });
    }
    this.group.add(this.riverMesh);
  }

  _buildBlackHole() {
    this.bhGroup = new THREE.Group();
    this.bhGroup.position.copy(this.center);
    this.group.add(this.bhGroup);

    this.horizon = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#000000' })
    );
    this.einsteinRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.02, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.9 })
    );
    this.photonHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.47, 0.016, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.92 })
    );
    this.bhGroup.add(this.horizon, this.einsteinRing, this.photonHalo);

    // Warm golden-amber relativistic accretion ring (Interstellar-inspired clarity)
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 1.55, 64),
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = Math.PI / 2 - 0.28;
    this.accRing = ring;
    this.bhGroup.add(ring);

    const lab = makeHoloLabel('事象の地平線 r_s\n空間の落下速度が光速 c を超える境界', {
      w: 1.15, h: 0.2, color: '#f8fafc', bg: 'rgba(10,16,30,0.82)', border: '#f59e0b', fontSize: 24,
    });
    lab.position.set(0, 1.15, 0);
    this.bhGroup.add(lab);
  }

  _buildClocks() {
    this.gClocks = [
      { label: '遠方 (5 r_s)', offset: new THREE.Vector3(-2.1, 0.35, 0.55), t: 0 },
      { label: '光子球 (1.5 r_s)', offset: new THREE.Vector3(-1.22, 0.14, 0.45), t: 0 },
      { label: '地平線付近', offset: new THREE.Vector3(-0.76, -0.05, 0.35), t: 0 },
    ].map((item) => {
      const mesh = makeRadialClock(item.label);
      mesh.position.copy(this.center).add(item.offset);
      this.group.add(mesh);
      return { ...item, mesh };
    });
  }

  _buildPhotons() {
    this.photons = [];
    const TRAIL = 40;
    for (let i = 0; i < 18; i++) {
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#ffffff' })
      );
      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
      const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.9 }));
      head.visible = trail.visible = false;
      this.group.add(head, trail);
      this.photons.push({
        active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(),
        history: [], age: 0, captured: false, head, trail, TRAIL,
      });
    }
  }

  launchPhoton(origin, dir, impactHint = null) {
    const p = this.photons.find((x) => !x.active) || this.photons[0];
    p.active = true;
    p.age = 0;
    p.captured = false;
    p.history.length = 0;
    if (origin && dir) {
      p.pos.copy(origin);
      p.vel.copy(dir).normalize().multiplyScalar(5.2);
    } else {
      const b = impactHint ?? (0.72 + Math.random() * 1.15);
      const sign = Math.random() < 0.5 ? 1 : -1;
      const yOff = (Math.random() - 0.5) * 0.75;
      p.pos.set(this.center.x + 3.2, this.center.y + yOff, this.center.z + b * sign);
      p.vel.set(-5.2, -yOff * 0.16, 0);
    }
    p.head.visible = p.trail.visible = true;
    p.trail.material.color.set('#fbbf24');
    this.app.audio.photonLaunch(0.85 + Math.random() * 0.35);
  }

  launchBurst() {
    [-1.5, -1.1, -0.78, 0.78, 1.1, 1.5].forEach((b) => {
      const p = this.photons.find((x) => !x.active) || this.photons[Math.floor(Math.random() * this.photons.length)];
      p.active = true;
      p.age = 0;
      p.captured = false;
      p.history.length = 0;
      p.pos.set(this.center.x + 3.1, this.center.y + b * 0.42, this.center.z + b * 0.85);
      p.vel.set(-5.2, 0, 0);
      p.head.visible = p.trail.visible = true;
      p.trail.material.color.set('#38bdf8');
    });
    this.app.audio.photonLaunch(1.05);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.darkTarget = 1.0; // Deep serene obsidian cosmos for Black Hole clarity!
    this.app.env.state.accent.set('#38bdf8');
    this.app.audio.setAtmosphere({ baseFreq: 65.4, cutoff: 180, shimmer: 0.12, shimmerFreq: 392 });
    this.launchBurst();
  }

  exit() {
    this.app.env.state.gravityStrength = 0;
  }

  setSlider(v) {
    this.massParam = THREE.MathUtils.clamp(v, 0.1, 1.0);
  }

  onAction(id) {
    if (id === 'act:burst') this.launchBurst();
    else if (id === 'act:auto') { this.autoLensing = !this.autoLensing; this.app.audio.click(660); }
    else if (id === 'act:maxmass') { this.massParam = this.massParam > 0.9 ? 0.48 : 1.0; this.app.audio.click(340); }
  }

  getUIState() {
    const rs = 0.24 + this.massParam * 0.42;
    const nearRate = Math.sqrt(Math.max(0.01, 1 - rs / Math.max(rs * 1.04, 0.78)));
    return {
      telemetry: `質量 M = ${(this.massParam * 10).toFixed(1)} M☉  |  地平線半径 r_s = ${rs.toFixed(2)}m  |  地平線付近の時間 = ${(nearRate * 100).toFixed(1)}%`,
      insight: '重力とは「引っ張る力」ではなく、空間そのものが質量の中心へ流れ落ちる川。光も川に乗って曲がる。',
      slider: { label: '重力井戸の深さ (質量 M)', value: this.massParam, readout: `${(this.massParam * 10).toFixed(1)} M☉` },
      actions: [
        { id: 'act:burst', label: '✦ 光線バースト (重力レンズ)', hot: true },
        { id: 'act:auto', label: this.autoLensing ? '自動照射 ON' : '自動照射 OFF', active: this.autoLensing },
        { id: 'act:maxmass', label: this.massParam > 0.9 ? '質量 標準' : '超大質量化' },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.massParam = THREE.MathUtils.clamp(this.massParam + stickY * dt * 0.5, 0.1, 1.0);

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.launchPhoton(h.ray.origin, h.ray.direction);
        h.haptic(0.4, 30);
      }
    }

    const M = this.massParam;
    const rs = 0.24 + M * 0.42;
    this.app.env.state.gravityCenter.copy(this.center);
    this.app.env.state.gravityStrength = M * 1.25;
    this.wellUniforms.uMass.value = M;
    this.wellUniforms.uTime.value = t;

    this.horizon.scale.setScalar(rs / 0.42);
    this.photonHalo.scale.setScalar((rs * 1.12) / 0.47);
    this.einsteinRing.scale.setScalar((rs * 1.58) / 0.64);
    this.accRing.scale.setScalar(0.75 + M * 0.55);
    this.einsteinRing.lookAt(input.head);
    this.photonHalo.lookAt(input.head);

    // River of Space droplets accelerating inward as v_flow ~ sqrt(rs / r)
    for (let i = 0; i < this._river.length; i++) {
      const rv = this._river[i];
      const vIn = Math.sqrt(rs / Math.max(0.25, rv.r)) * (1.2 + M * 1.6);
      rv.r -= vIn * dt;
      if (rv.r < rs * 1.02) rv.r = 3.8 + Math.random() * 0.7;
      this._tp.copy(this.center).addScaledVector(rv.dir, rv.r);
      const sc = THREE.MathUtils.clamp((rv.r - rs) * 0.7, 0.2, 1.15);
      this._ts.setScalar(sc);
      this._tm.compose(this._tp, this._tq, this._ts);
      this.riverMesh.setMatrixAt(i, this._tm);
    }
    this.riverMesh.instanceMatrix.needsUpdate = true;

    if (this.autoLensing) {
      this._launchTimer += dt;
      if (this._launchTimer > 1.2) { this._launchTimer = 0; this.launchPhoton(null, null); }
    }

    const GM = 1.65 + M * 4.4;
    const sub = 4;
    const hdt = dt / sub;
    for (const p of this.photons) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age > 5.5) { p.active = false; p.head.visible = p.trail.visible = false; continue; }
      if (!p.captured) {
        for (let s = 0; s < sub; s++) {
          const rel = p.pos.clone().sub(this.center);
          const r = rel.length();
          if (r < rs * 1.02) { p.captured = true; p.trail.material.color.set('#ef4444'); break; }
          const invR = 1 / Math.max(0.2, r);
          const grBoost = 1.0 + (2.4 * rs) * invR;
          p.vel.addScaledVector(rel.multiplyScalar(-GM * grBoost * invR * invR * invR), hdt);
          p.vel.normalize().multiplyScalar(5.2);
          p.pos.addScaledVector(p.vel, hdt);
        }
      }
      p.head.position.copy(p.pos);
      p.head.visible = !p.captured;
      p.history.push(p.pos.clone());
      if (p.history.length > p.TRAIL) p.history.shift();
      const arr = p.trail.geometry.attributes.position.array;
      for (let i = 0; i < p.TRAIL; i++) {
        const pt = p.history[Math.min(i, p.history.length - 1)] || p.pos;
        arr[i * 3] = pt.x; arr[i * 3 + 1] = pt.y; arr[i * 3 + 2] = pt.z;
      }
      p.trail.geometry.attributes.position.needsUpdate = true;
    }

    this._clkAcc = (this._clkAcc || 0) + dt;
    const redraw = this._clkAcc > 0.06;
    if (redraw) this._clkAcc = 0;
    for (const c of this.gClocks) {
      const r = Math.max(rs * 1.03, c.mesh.position.distanceTo(this.center));
      const rate = Math.sqrt(Math.max(0.005, 1 - rs / r));
      c.t += dt * rate;
      if (redraw) c.mesh.userData.draw(c.t, rate, rate < 0.45 ? '#ef4444' : rate < 0.78 ? '#f59e0b' : '#38bdf8');
    }
  }
}
