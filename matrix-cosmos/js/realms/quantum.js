// js/realms/quantum.js — Realm 02: Reality Crystallizes Under Observation
// Clean gallery-grade Wave-to-Matter experience:
// Unobserved -> translucent cerulean interference waves & overlapping ghost silhouettes.
// Observed -> crisp solid sculptural matter snaps into place, interference fringes collapse into classical dots!
import * as THREE from 'three';
import { makeHoloLabel } from '../hud3d.js';

const WAVE_VERT = /* glsl */ `
uniform float uTime;
uniform float uObserved;
uniform float uSlitSep;
varying float vAmp;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 p = position;
  float x = p.x;
  float z = p.z + 0.08;
  float r1 = length(vec2(x - uSlitSep, z));
  float r2 = length(vec2(x + uSlitSep, z));
  float k = 18.0;
  float w1 = sin(k * r1 - uTime * 6.8) / sqrt(r1 + 0.28);
  float w2 = sin(k * r2 - uTime * 6.8) / sqrt(r2 + 0.28);

  float waveSum = (w1 + w2) * 0.14;
  float beam1 = exp(-pow((x - uSlitSep) * 4.8, 2.0)) * sin(k * z - uTime * 6.8) * 0.07;
  float beam2 = exp(-pow((x + uSlitSep) * 4.8, 2.0)) * sin(k * z - uTime * 6.8) * 0.07;
  p.y += mix(waveSum, beam1 + beam2, uObserved);

  vAmp = mix(abs(w1 + w2) * 0.55, abs(beam1 + beam2) * 5.2, uObserved);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const WAVE_FRAG = /* glsl */ `
uniform float uObserved;
varying float vAmp;
varying vec2 vUv;

void main() {
  vec3 waveCol = mix(vec3(0.05, 0.42, 0.72), vec3(0.14, 0.78, 0.98), clamp(vAmp, 0.0, 1.0));
  vec3 partCol = mix(vec3(0.65, 0.16, 0.16), vec3(0.92, 0.24, 0.24), clamp(vAmp, 0.0, 1.0));
  vec3 col = mix(waveCol, partCol, uObserved);

  vec2 g = abs(fract(vUv * vec2(26.0, 18.0) - 0.5) - 0.5);
  float grid = smoothstep(0.43, 0.48, max(g.x, g.y));
  float edge = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
  float alpha = (0.16 + clamp(vAmp, 0.0, 1.0) * 0.58 + grid * 0.18) * edge;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
}
`;

export class QuantumRealm {
  constructor(app) {
    this.app = app;
    this.id = 'quantum';
    this.shortLabel = '02 観測で固まる現実';
    this.title = 'QUANTUM // 見ることで世界が実体化する';
    this.group = new THREE.Group();

    this.observed = false;
    this.obsBlend = 0;
    this.dxParam = 0.5;
    this.entangledState = null;
    this.entangleTimer = 0;
    this.hitCount = 0;

    this.chamber = new THREE.Group();
    this.chamber.position.set(0.1, 0, -2.55);
    this.chamber.rotation.y = 0.46;
    this.group.add(this.chamber);

    this._buildDoubleSlit();
    this._buildDetectorWall();
    this._buildParticles();
    this._buildObserverLens();
    this._buildGhostSculpture();
    this._buildEntangledCrystals();
    this._seedHits();
  }

  _buildDoubleSlit() {
    // Minimalist frosted glass & brushed steel emitter
    this.emitter = new THREE.Group();
    this.emitter.position.set(0, 1.18, 1.12);
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 0.3, 20).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.25 })
    );
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#0284c7' })
    );
    core.position.z = -0.15;
    this.emitter.add(housing, core);
    this.chamber.add(this.emitter);

    // Translucent frosted architectural slit wall
    const barrierZ = 0.35;
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const edgeMat = new THREE.MeshBasicMaterial({ color: '#475569', wireframe: true, transparent: true, opacity: 0.32 });

    for (const p of [{ x: -0.9, w: 1.06 }, { x: 0, w: 0.36 }, { x: 0.9, w: 1.06 }]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.82, 0.035), glassMat);
      m.position.set(p.x, 1.18, barrierZ);
      const w = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.82, 0.038), edgeMat);
      w.position.copy(m.position);
      this.chamber.add(m, w);
    }

    this.slitFrames = [-0.28, 0.28].map((sx) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.74, 0.05),
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.28 })
      );
      m.position.set(sx, 1.18, barrierZ);
      this.chamber.add(m);
      return m;
    });

    // Live 3D probability interference wave table
    const wg = new THREE.PlaneGeometry(3.0, 2.05, 76, 52);
    wg.rotateX(-Math.PI / 2);
    wg.translate(0, 0, 1.025);
    this.waveUniforms = {
      uTime: { value: 0 },
      uObserved: { value: 0 },
      uSlitSep: { value: 0.28 },
    };
    this.waveMesh = new THREE.Mesh(
      wg,
      new THREE.ShaderMaterial({
        vertexShader: WAVE_VERT,
        fragmentShader: WAVE_FRAG,
        uniforms: this.waveUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.waveMesh.position.set(0, 1.14, 0.35);
    this.waveMesh.scale.z = -1;
    this.chamber.add(this.waveMesh);
  }

  _buildDetectorWall() {
    this.detCanvas = document.createElement('canvas');
    this.detCanvas.width = 512;
    this.detCanvas.height = 256;
    this.detCtx = this.detCanvas.getContext('2d');
    this.detTex = new THREE.CanvasTexture(this.detCanvas);
    this.detTex.colorSpace = THREE.SRGBColorSpace;
    this.clearDetector();

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 1.44),
      new THREE.MeshBasicMaterial({ map: this.detTex, transparent: true, side: THREE.DoubleSide })
    );
    screen.position.set(0, 1.5, -1.72);
    this.chamber.add(screen);

    this.detLabel = makeHoloLabel('検出壁：波の干渉縞（見ていない間は可能性の波）', {
      w: 1.65, h: 0.2, color: '#0284c7', fontSize: 30,
    });
    this.detLabel.position.set(0, 2.38, -1.7);
    this.chamber.add(this.detLabel);
  }

  clearDetector() {
    const c = this.detCtx;
    c.fillStyle = 'rgba(255, 255, 255, 0.92)';
    c.fillRect(0, 0, 512, 256);
    c.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    c.lineWidth = 4;
    c.strokeRect(2, 2, 508, 252);
    c.strokeStyle = 'rgba(15, 23, 42, 0.07)';
    c.lineWidth = 1;
    for (let x = 64; x < 512; x += 64) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke();
    }
    this.hitCount = 0;
    this.detTex.needsUpdate = true;
  }

  _sampleX(observed) {
    for (let tries = 0; tries < 40; tries++) {
      const x = (Math.random() * 2 - 1) * 0.95;
      const prob = observed
        ? Math.max(Math.exp(-Math.pow((x - 0.19) / 0.11, 2)), Math.exp(-Math.pow((x + 0.19) / 0.11, 2)))
        : Math.exp(-Math.pow(x / 0.62, 2)) * Math.pow(Math.cos(x * 13.5), 2);
      if (Math.random() < prob) return x;
    }
    return 0;
  }

  _recordHit(xNorm, observed) {
    const c = this.detCtx;
    const px = 256 + xNorm * 235;
    const py = 128 + (Math.random() - 0.5) * 185 * (0.4 + Math.random() * 0.6);
    c.fillStyle = observed ? 'rgba(220, 38, 38, 0.22)' : 'rgba(2, 132, 199, 0.22)';
    c.beginPath(); c.arc(px, py, 8, 0, Math.PI * 2); c.fill();
    c.fillStyle = observed ? 'rgba(220, 38, 38, 0.9)' : 'rgba(2, 132, 199, 0.9)';
    c.beginPath(); c.arc(px, py, 3.2, 0, Math.PI * 2); c.fill();
    this.hitCount++;
    this.detTex.needsUpdate = true;
  }

  _seedHits() {
    for (let i = 0; i < 75; i++) this._recordHit(this._sampleX(this.observed), this.observed);
  }

  _buildParticles() {
    this.quanta = [];
    const geo = new THREE.SphereGeometry(0.036, 12, 10);
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#0284c7', transparent: true, opacity: 0.85, roughness: 0.2 }));
      m.userData = { phase: i / 22, slit: i % 2 === 0 ? -0.28 : 0.28, targetX: 0, obs: false };
      this.quanta.push(m);
      this.chamber.add(m);
    }
  }

  // Sculptural Observer Eye / Focus Lens hovering above the slits
  _buildObserverLens() {
    this.eyeGroup = new THREE.Group();
    this.eyeGroup.position.set(0, 2.04, 0.35);
    this.chamber.add(this.eyeGroup);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.018, 12, 36),
      new THREE.MeshBasicMaterial({ color: '#dc2626' })
    );
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#ef4444' })
    );
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.88, 28, 1, true),
      new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = -0.44;
    this.eyeGroup.add(ring, pupil, beam);
    this.eyeRing = ring;
    this.eyeGroup.visible = false;
  }

  // Perceptual Everyday Demonstration on Right:
  // A sculptural alabaster sphere that splits into overlapping ghostly superposed clouds when UNOBSERVED,
  // and SNAPS into ONE hard solid ceramic sphere the instant you OBSERVE!
  _buildGhostSculpture() {
    this.ghostGroup = new THREE.Group();
    this.ghostGroup.position.set(1.75, 1.38, -2.0);
    this.group.add(this.ghostGroup);

    this.solidSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 32, 24),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.0 })
    );
    this.ghostGroup.add(this.solidSphere);

    this.ghosts = [];
    const gGeo = new THREE.SphereGeometry(0.19, 20, 16);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        gGeo,
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.18, wireframe: i % 2 === 1 })
      );
      this.ghosts.push(m);
      this.ghostGroup.add(m);
    }

    this.ghostLabel = makeHoloLabel('未観測：雲のように重なり合う存在\n観測した瞬間に「1つの固体」へ確定', {
      w: 1.05, h: 0.2, color: '#0f172a', fontSize: 24,
    });
    this.ghostLabel.position.set(0, 0.52, 0);
    this.ghostGroup.add(this.ghostLabel);
  }

  // Entangled Twin Crystals on Left
  _buildEntangledCrystals() {
    this.entGroup = new THREE.Group();
    this.entGroup.position.set(-1.75, 1.38, -2.0);
    this.group.add(this.entGroup);

    const makeCrystal = (x) => {
      const g = new THREE.Group();
      g.position.x = x;
      const octa = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.15, metalness: 0.35 })
      );
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.045, 0.18, 12),
        new THREE.MeshBasicMaterial({ color: '#0f172a' })
      );
      arrow.position.y = 0.22;
      g.add(octa, arrow);
      g.userData = { octa, arrow };
      this.entGroup.add(g);
      return g;
    };
    this.cA = makeCrystal(-0.34);
    this.cB = makeCrystal(0.34);

    const lg = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.34, 0, 0),
      new THREE.Vector3(0.34, 0, 0),
    ]);
    this.entLink = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#0284c7' }));
    this.entGroup.add(this.entLink);

    this.entLabel = makeHoloLabel('量子もつれ：2つの結晶は1つの存在\n片方を確定 → 距離ゼロで反対が決定', {
      w: 1.08, h: 0.2, color: '#0f172a', fontSize: 24,
    });
    this.entLabel.position.set(0, 0.52, 0);
    this.entGroup.add(this.entLabel);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.darkTarget = 0.0;
    this.app.audio.setAtmosphere({ baseFreq: 130.8, cutoff: 300, shimmer: 0.2, shimmerFreq: 523 });
  }

  exit() {}

  toggleObserve() {
    this.observed = !this.observed;
    this.clearDetector();
    this._seedHits();
    this.app.audio.quantumCollapse(this.observed);
    this.detLabel.userData.updateText(
      this.observed
        ? '検出壁：2本の粒子帯（観測で波が「物質の粒」に固まった！）'
        : '検出壁：波の干渉縞（見ていない間は可能性の波）',
      this.observed ? '#dc2626' : '#0284c7'
    );
  }

  measureEntangle() {
    this.entangledState = Math.random() < 0.5 ? 1 : -1;
    this.entangleTimer = 4.0;
    this.app.audio.chime(660, true);
    this.entLabel.userData.updateText(
      this.entangledState > 0 ? '瞬間確定！ 左: ↑ UP  /  右: ↓ DOWN' : '瞬間確定！ 左: ↓ DOWN  /  右: ↑ UP',
      '#dc2626'
    );
  }

  setSlider(v) {
    this.dxParam = THREE.MathUtils.clamp(v, 0.06, 1.0);
  }

  onAction(id) {
    if (id === 'act:observe') this.toggleObserve();
    else if (id === 'act:entangle') this.measureEntangle();
    else if (id === 'act:clear') { this.clearDetector(); this.app.audio.click(540); }
  }

  getUIState() {
    const dp = 0.16 / Math.max(0.08, this.dxParam);
    return {
      telemetry: `状態: ${this.observed ? '固体・粒子として確定 (OBSERVED)' : '可能性の重ね合わせ (WAVE)'}  |  検出: ${this.hitCount}点  |  不確定性 Δp=${dp.toFixed(1)}x`,
      insight: this.observed
        ? '【観測による実体化】「見た」瞬間に波の広がりは消え、現実が1つの硬い物質として確定する。'
        : '【未観測の世界】誰も見ていない間、物質は硬い球ではなく、空間に広がる透明な波の重なり。',
      slider: {
        label: '空間の絞り (Δx ↔ Δp)',
        value: this.dxParam,
        readout: `揺らぎ ${dp.toFixed(1)}x`,
      },
      actions: [
        { id: 'act:observe', label: this.observed ? '👁 観測を解く (波へ)' : '👁 観測する (現実が固まる)', hot: true, active: this.observed },
        { id: 'act:entangle', label: '◇ 量子もつれ確定', active: this.entangledState !== null },
        { id: 'act:clear', label: '検出壁をクリア' },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.dxParam = THREE.MathUtils.clamp(this.dxParam + stickY * dt * 0.5, 0.06, 1.0);

    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      if (h.pos.distanceTo(this.entGroup.position) < 0.55 && this.entangledState === null) {
        this.measureEntangle();
        h.haptic(0.6, 40);
      }
      if (h.triggerDown && !this.app.lastHudHit) {
        this.toggleObserve();
        h.haptic(0.45, 35);
      }
    }

    this.obsBlend = THREE.MathUtils.lerp(this.obsBlend, this.observed ? 1 : 0, Math.min(1, dt * 8));
    this.waveUniforms.uTime.value = t;
    this.waveUniforms.uObserved.value = this.obsBlend;
    this.app.env.state.accent.set(this.observed ? '#dc2626' : '#0284c7');

    this.eyeGroup.visible = this.observed;
    if (this.observed) this.eyeRing.rotation.z = t * 2.0;
    this.slitFrames.forEach((m) => m.material.color.set(this.observed ? '#dc2626' : '#0284c7'));

    // Quanta flying emitter -> slits -> wall
    for (const m of this.quanta) {
      const u = m.userData;
      u.phase += dt * 0.7;
      if (u.phase >= 1.0) {
        this._recordHit(u.targetX, u.obs);
        u.phase = 0;
        u.slit = Math.random() < 0.5 ? -0.28 : 0.28;
        u.obs = this.observed;
        u.targetX = this._sampleX(this.observed);
      }
      const p = u.phase;
      if (p < 0.3) {
        const k = p / 0.3;
        m.position.set(THREE.MathUtils.lerp(0, u.obs ? u.slit : 0, k), 1.18, THREE.MathUtils.lerp(1.05, 0.35, k));
      } else {
        const k = (p - 0.3) / 0.7;
        const sx = u.obs ? u.slit : 0;
        const spread = u.obs ? 0 : Math.sin(k * Math.PI) * Math.sin(t * 10 + u.phase * 18) * 0.22;
        m.position.set(THREE.MathUtils.lerp(sx, u.targetX * 1.45, k) + spread, 1.18, THREE.MathUtils.lerp(0.35, -1.7, k));
      }
      m.material.color.set(u.obs ? '#dc2626' : '#0284c7');
      m.material.opacity = u.obs ? 0.96 : 0.45;
    }

    // Ghost-to-Solid Sculpture demonstration (viscerally showing matter solidifying upon observation!)
    const dp = 0.22 / Math.max(0.08, this.dxParam);
    this.solidSphere.material.opacity = this.obsBlend;
    this.solidSphere.scale.setScalar(0.85 + this.obsBlend * 0.15);
    this.ghosts.forEach((g, i) => {
      const spread = (1 - this.obsBlend) * (0.14 + (1 - this.dxParam) * 0.22);
      const a = t * (1.2 + i * 0.35) * dp + i * 1.04;
      g.position.set(Math.cos(a) * spread, Math.sin(a * 1.3) * spread * 0.7, Math.sin(a) * spread);
      g.material.opacity = (1 - this.obsBlend) * 0.24;
      g.visible = this.obsBlend < 0.96;
    });

    // Entangled Twin Crystals
    if (this.entangledState !== null) {
      this.entangleTimer -= dt;
      if (this.entangleTimer <= 0) {
        this.entangledState = null;
        this.entLabel.userData.updateText('量子もつれ：2つの結晶は1つの存在\n片方を確定 → 距離ゼロで反対が決定', '#0f172a');
      }
    }
    for (const [grp, sign] of [[this.cA, 1], [this.cB, -1]]) {
      const { octa, arrow } = grp.userData;
      if (this.entangledState === null) {
        octa.rotation.y = t * 2.2 * sign;
        octa.material.color.set('#0284c7');
        arrow.rotation.z = Math.sin(t * 8) * Math.PI;
        arrow.position.y = Math.cos(t * 8) * 0.22;
      } else {
        const up = this.entangledState * sign > 0;
        octa.rotation.y = t * 0.6;
        octa.material.color.set(up ? '#0284c7' : '#dc2626');
        arrow.rotation.z = up ? 0 : Math.PI;
        arrow.position.y = up ? 0.22 : -0.22;
      }
    }
  }
}
