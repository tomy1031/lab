// js/realms/dimensions.js — Realm 04: Beyond Everyday Dimensions & Scale
// 3 perceptual revolutions:
// A) Cosmic-to-Planck Seamless Scale Journey (10^26m Cosmic Web -> Milky Way -> Earth -> Room -> Empty Atom -> 10^-35m 6D Calabi-Yau)
// B) Block Universe "Sculpture of Time" (4D Spacetime Light Cone + Frozen 4D trajectory + tilting Slice of NOW)
// C) Inside a 4D Tesseract / 5D Penteract turning inside-out in pure Construct space
import * as THREE from 'three';
import { makeHoloLabel } from '../hud3d.js';

function buildHypercubeData(dim) {
  const nVerts = 1 << dim;
  const verts = [];
  for (let i = 0; i < nVerts; i++) {
    const v = [];
    for (let d = 0; d < dim; d++) v.push((i & (1 << d)) ? 1 : -1);
    verts.push(v);
  }
  const edges = [];
  for (let i = 0; i < nVerts; i++) {
    for (let d = 0; d < dim; d++) {
      const j = i ^ (1 << d);
      if (j > i) edges.push([i, j, d]);
    }
  }
  return { verts, edges };
}

function rotPlane(v, a, b, theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const va = v[a], vb = v[b];
  v[a] = va * c - vb * s;
  v[b] = va * s + vb * c;
}

function buildCalabiYauGeometry(n = 5) {
  const segU = 14, segV = 10;
  const positions = [], colors = [], indices = [];
  let off = 0;
  const cA = new THREE.Color('#0284c7');
  const cB = new THREE.Color('#f59e0b');
  const cC = new THREE.Color('#0ea5e9');
  for (let k1 = 0; k1 < n; k1++) {
    for (let k2 = 0; k2 < 2; k2++) {
      if (k1 * 2 + k2 >= 8) continue;
      const base = off;
      for (let iu = 0; iu <= segU; iu++) {
        const u = (iu / segU) * 1.4 - 0.7;
        for (let iv = 0; iv <= segV; iv++) {
          const v = (iv / segV) * (Math.PI / 2);
          const cosR = Math.cos(u) * Math.cosh(v), cosI = -Math.sin(u) * Math.sinh(v);
          const sinR = Math.sin(u) * Math.cosh(v), sinI = Math.cos(u) * Math.sinh(v);
          const r1 = Math.pow(Math.hypot(cosR, cosI) + 1e-4, 2 / n);
          const a1 = (Math.atan2(cosI, cosR) * 2 + 2 * Math.PI * k1) / n;
          const r2 = Math.pow(Math.hypot(sinR, sinI) + 1e-4, 2 / n);
          const a2 = (Math.atan2(sinI, sinR) * 2 + 2 * Math.PI * k2) / n;
          const x1 = r1 * Math.cos(a1), y1 = r1 * Math.sin(a1);
          const x2 = r2 * Math.cos(a2), y2 = r2 * Math.sin(a2);
          const px = x1, py = x2, pz = y1 * 0.8 + y2 * 0.6, w = -y1 * 0.6 + y2 * 0.8;
          positions.push(px * 0.3, py * 0.3, pz * 0.3);
          const col = cA.clone().lerp(w >= 0 ? cB : cC, Math.min(1, Math.abs(w)));
          colors.push(col.r, col.g, col.b);
          off++;
        }
      }
      for (let iu = 0; iu < segU; iu++) {
        for (let iv = 0; iv < segV; iv++) {
          const a = base + iu * (segV + 1) + iv;
          const b = a + (segV + 1);
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

const SCALE_STOPS = [
  { exp: 26, name: '観測可能な宇宙 (10²⁶ m)', note: '数千億の銀河が神経網のように連なる宇宙の大規模構造。' },
  { exp: 21, name: '天の川銀河 (10²¹ m)', note: '直径10万光年。光でさえ端から端まで10万年かかる渦巻き。' },
  { exp: 7, name: '地球 (10⁷ m)', note: '私たちが「巨大な世界」と感じる星も、宇宙では光の1/20秒の粒。' },
  { exp: 0, name: '人間の日常スケール (10⁰ m)', note: 'テーブルと椅子。五感はこの狭い1メートル幅だけを切り取っている。' },
  { exp: -10, name: '原子の空洞 (10⁻¹⁰ m)', note: '硬い物質の中身は99.9999999%が空っぽ。電子の雲が広がるだけ。' },
  { exp: -35, name: 'プランク長・6次元余剰空間 (10⁻³⁵ m)', note: '空間の1点を開くと、丸まった6次元のカラビ・ヤウ多様体が現れる。' },
];

export class DimensionsRealm {
  constructor(app) {
    this.app = app;
    this.id = 'dimensions';
    this.shortLabel = '04 高次元と宇宙規模';
    this.title = 'DIMENSIONS // 宇宙スケールと高次元時空';
    this.group = new THREE.Group();

    this.mode = 'scale'; // 'scale' | 'block' | 'hyper'
    this.sliderVal = 0.52;
    this.dimN = 4;
    this.angle4 = { xw: 0, yw: 0, zw: 0, xv: 0 };

    this._buildCosmicScaleJourney();
    this._buildBlockUniverse();
    this._buildHypercube();
    this.setMode('scale');
  }

  // ---- Mode A: Continuous Powers-of-Ten Cosmic-to-Planck Scale Journey ----
  _buildCosmicScaleJourney() {
    this.scaleGroup = new THREE.Group();
    this.scaleGroup.position.set(0, 1.5, -2.5);
    this.group.add(this.scaleGroup);

    // 1. Cosmic Web filaments (10^26m)
    const webPts = [];
    const nodes = Array.from({ length: 48 }, () =>
      new THREE.Vector3((Math.random() - 0.5) * 3.8, (Math.random() - 0.5) * 2.6, (Math.random() - 0.5) * 3.4)
    );
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        if (nodes[i].distanceTo(nodes[j]) < 1.25) webPts.push(nodes[i], nodes[j]);
      }
    }
    this.layerWeb = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(webPts),
      new THREE.LineBasicMaterial({ color: '#60a5fa', transparent: true, opacity: 0.75 })
    );

    // 2. Spiral Galaxy (10^21m)
    const galN = 700;
    const gPos = new Float32Array(galN * 3);
    const gCol = new Float32Array(galN * 3);
    for (let i = 0; i < galN; i++) {
      const arm = i % 3;
      const r = Math.pow(Math.random(), 0.75) * 1.9;
      const a = r * 2.8 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.45;
      gPos[i * 3] = Math.cos(a) * r;
      gPos[i * 3 + 1] = (Math.random() - 0.5) * 0.16 * (1 - r / 2.2);
      gPos[i * 3 + 2] = Math.sin(a) * r;
      const c = new THREE.Color('#fef08a').lerp(new THREE.Color('#38bdf8'), r / 1.9);
      gCol[i * 3] = c.r; gCol[i * 3 + 1] = c.g; gCol[i * 3 + 2] = c.b;
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    gg.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
    this.layerGalaxy = new THREE.Points(gg, new THREE.PointsMaterial({ size: 0.04, vertexColors: true, transparent: true }));
    this.layerGalaxy.rotation.x = 0.48;

    // 3. Earth (10^7m)
    this.layerEarth = new THREE.Group();
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 32, 24),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.45, metalness: 0.1 })
    );
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(0.98, 24, 18),
      new THREE.MeshBasicMaterial({ color: '#bae6fd', wireframe: true, transparent: true, opacity: 0.3 })
    );
    this.layerEarth.add(earth, atmo);

    // 4. Human Everyday Room Object (10^0m) — Minimalist Chair & Cup
    this.layerHuman = new THREE.Group();
    const tblMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.1 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.7), tblMat);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, 0.14, 18),
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.25 })
    );
    cup.position.set(0.15, 0.1, 0);
    const ringRef = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.01, 8, 48).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.45 })
    );
    this.layerHuman.add(top, cup, ringRef);

    // 5. Atom's Vast Empty Space (10^-10m)
    this.layerAtom = new THREE.Group();
    const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: '#dc2626' }));
    this.layerAtom.add(nuc);
    for (let i = 0; i < 3; i++) {
      const orb = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.008, 8, 64),
        new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.55 })
      );
      orb.rotation.set(i * 1.05, i * 0.8, 0);
      this.layerAtom.add(orb);
    }

    // 6. Planck-Scale 6D Calabi-Yau Manifold (10^-35m)
    const cyGeo = buildCalabiYauGeometry(5);
    this.layerPlanck = new THREE.Group();
    const cyWire = new THREE.Mesh(cyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, wireframe: true, transparent: true, opacity: 0.72 }));
    const cySkin = new THREE.Mesh(cyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
    cyWire.scale.setScalar(2.4);
    cySkin.scale.setScalar(2.4);
    this.layerPlanck.add(cyWire, cySkin);

    this.scaleLayers = [this.layerWeb, this.layerGalaxy, this.layerEarth, this.layerHuman, this.layerAtom, this.layerPlanck];
    this.scaleLayers.forEach((l) => this.scaleGroup.add(l));

    this.scaleLabel = makeHoloLabel('人間の日常スケール (10⁰ m)', { w: 1.35, h: 0.19, fontSize: 28 });
    this.scaleLabel.position.set(0, 1.32, 0);
    this.scaleGroup.add(this.scaleLabel);
  }

  // ---- Mode B: 4D Block Universe ("Sculpture of Time" + Tilting Slice of NOW) ----
  _buildBlockUniverse() {
    this.blockGroup = new THREE.Group();
    this.blockGroup.position.set(0, 1.48, -2.55);
    this.group.add(this.blockGroup);

    // 45° Light Cones (invariant causality boundary)
    const coneMat = new THREE.MeshBasicMaterial({ color: '#64748b', wireframe: true, transparent: true, opacity: 0.26 });
    const fCone = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.38, 28, 6, true), coneMat);
    fCone.position.y = 0.69; fCone.rotation.x = Math.PI;
    const pCone = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.38, 28, 6, true), coneMat);
    pCone.position.y = -0.69;
    this.blockGroup.add(fCone, pCone);

    // Frozen 4D Helix Worldline Sculpture (an orbiting planet seen across ALL of time at once!)
    const hPts = [];
    for (let i = 0; i <= 90; i++) {
      const u = i / 90;
      const y = (u - 0.5) * 2.5;
      const a = u * Math.PI * 6;
      hPts.push(new THREE.Vector3(Math.cos(a) * 0.42, y, Math.sin(a) * 0.42));
    }
    const curve = new THREE.CatmullRomCurve3(hPts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 96, 0.024, 10, false),
      new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.25, metalness: 0.5 })
    );
    this.blockGroup.add(tube);

    // Tilting Slice of "NOW" (simultaneity hyperplane)
    this.simPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 3.1, 12, 12).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#0284c7', wireframe: true, transparent: true, opacity: 0.45 })
    );
    const simGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 3.1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    this.simPlane.add(simGlass);
    this.blockGroup.add(this.simPlane);

    // Worldline axis
    this.worldAxis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 2.75, 10),
      new THREE.MeshBasicMaterial({ color: '#dc2626' })
    );
    this.blockGroup.add(this.worldAxis);

    const lab = makeHoloLabel('4次元ブロック宇宙：過去・現在・未来が彫刻のように同時存在\n速度を変えると「現在」の断面が傾く', {
      w: 1.55, h: 0.22, fontSize: 24,
    });
    lab.position.set(0, 1.48, 0);
    this.blockGroup.add(lab);
  }

  // ---- Mode C: Sculptural 4D/5D Hypercube ----
  _buildHypercube() {
    this.hyperGroup = new THREE.Group();
    this.hyperGroup.position.set(0, 1.54, -2.35);
    this.group.add(this.hyperGroup);

    this.cube4 = buildHypercubeData(4);
    this.cube5 = buildHypercubeData(5);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(80 * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(80 * 6), 3));
    this.hyperLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true }));
    this.hyperGroup.add(this.hyperLines);

    this.hyperDots = Array.from({ length: 32 }, () => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 12, 10),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, metalness: 0.3 })
      );
      this.hyperGroup.add(m);
      return m;
    });

    this.hyperLabel = makeHoloLabel('4次元超立方体 (TESSERACT)\n壁を破らずに「内と外」が裏返る空間', {
      w: 1.25, h: 0.2, fontSize: 24,
    });
    this.hyperLabel.position.set(0, 1.32, 0);
    this.hyperGroup.add(this.hyperLabel);
  }

  setMode(m) {
    this.mode = m;
    this.scaleGroup.visible = m === 'scale';
    this.blockGroup.visible = m === 'block';
    this.hyperGroup.visible = m === 'hyper';
    if (m === 'scale') this.sliderVal = 0.6;
    else if (m === 'block') this.sliderVal = 0.5;
    else this.sliderVal = 0.45;
    this.app.audio.click(m === 'scale' ? 587 : m === 'block' ? 660 : 784);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 98, cutoff: 250, shimmer: 0.2, shimmerFreq: 587 });
  }

  exit() {}

  setSlider(v) {
    this.sliderVal = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:scale') this.setMode('scale');
    else if (id === 'act:block') this.setMode('block');
    else if (id === 'act:hyper') {
      if (this.mode === 'hyper') {
        this.dimN = this.dimN === 4 ? 5 : 4;
        this.hyperLabel.userData.updateText(
          this.dimN === 5 ? '5次元超立方体 (PENTERACT / 32頂点・80辺)' : '4次元超立方体 (TESSERACT / 16頂点・32辺)',
          '#0f172a'
        );
        this.app.audio.click(880);
      } else this.setMode('hyper');
    }
  }

  getUIState() {
    if (this.mode === 'scale') {
      const idx = Math.min(SCALE_STOPS.length - 1, Math.round(this.sliderVal * (SCALE_STOPS.length - 1)));
      const stop = SCALE_STOPS[idx];
      return {
        telemetry: `宇宙スケール旅  |  ${stop.name}  |  (10²⁶ m 宇宙の果て ↔ 10⁻³⁵ m プランク長)`,
        insight: stop.note,
        slider: { label: '宇宙 ↔ 極小ズーム', value: this.sliderVal, readout: `10^(${stop.exp}) m` },
        actions: [
          { id: 'act:scale', label: '🌌 宇宙→極小ズーム', active: true, hot: true },
          { id: 'act:block', label: '⏳ 4D時間の彫刻' },
          { id: 'act:hyper', label: `◇ ${this.dimN}D超立体` },
        ],
      };
    }
    if (this.mode === 'block') {
      const beta = (this.sliderVal - 0.5) * 1.65;
      return {
        telemetry: `4Dブロック宇宙  |  ローレンツ変換 v = ${beta >= 0 ? '+' : ''}${beta.toFixed(2)} c`,
        insight: '「時間の流れ」を俯瞰すると、過去も未来も1本の螺旋彫刻として同時に存在し、「現在」はその斜めの切り口。',
        slider: { label: '現在断面の傾き (v/c)', value: this.sliderVal, readout: `${beta >= 0 ? '+' : ''}${beta.toFixed(2)} c` },
        actions: [
          { id: 'act:scale', label: '🌌 宇宙→極小ズーム' },
          { id: 'act:block', label: '⏳ 4D時間の彫刻', active: true, hot: true },
          { id: 'act:hyper', label: `◇ ${this.dimN}D超立体` },
        ],
      };
    }
    return {
      telemetry: `${this.dimN}次元超立方体  |  頂点: ${1 << this.dimN}  |  辺: ${this.dimN === 4 ? 32 : 80}`,
      insight: '4次元軸に沿って回転させると、3次元では不可能な「内側と外側の滑らかな入れ替わり」が目の前で起きる。',
      slider: { label: '高次元回転速度', value: this.sliderVal, readout: `${(this.sliderVal * 2).toFixed(1)}x` },
      actions: [
        { id: 'act:scale', label: '🌌 宇宙→極小ズーム' },
        { id: 'act:block', label: '⏳ 4D時間の彫刻' },
        { id: 'act:hyper', label: this.dimN === 4 ? '◇ 5Dへ切替' : '◇ 4Dへ切替', active: true, hot: true },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.sliderVal = THREE.MathUtils.clamp(this.sliderVal + stickY * dt * 0.42, 0, 1);

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.setMode(this.mode === 'scale' ? 'block' : this.mode === 'block' ? 'hyper' : 'scale');
        h.haptic(0.35, 25);
      }
    }

    if (this.mode === 'scale') {
      const pos = this.sliderVal * (SCALE_STOPS.length - 1); // 0..5
      // Smoothly transition Construct to Deep Space Dark for Cosmic Web & Galaxy (pos < 2.1), bright Construct for Human/Atom/Planck!
      this.app.env.state.darkTarget = pos < 2.2 ? 1.0 - THREE.MathUtils.smoothstep(pos, 1.4, 2.3) : 0.0;

      this.scaleLayers.forEach((layer, idx) => {
        const d = pos - idx; // 0 when active; positive means we zoomed past it (grows huge); negative means it's still tiny inside
        const vis = Math.abs(d) < 1.15;
        layer.visible = vis;
        if (vis) {
          const sc = Math.pow(3.6, d);
          layer.scale.setScalar(sc);
          layer.rotation.y = t * (0.18 + idx * 0.05);
        }
      });
      const activeIdx = Math.min(SCALE_STOPS.length - 1, Math.round(pos));
      if (this._lastScaleIdx !== activeIdx) {
        this._lastScaleIdx = activeIdx;
        const dark = activeIdx <= 1;
        this.scaleLabel.userData.updateText(
          SCALE_STOPS[activeIdx].name,
          dark ? '#f8fafc' : '#0f172a',
          dark ? 'rgba(10,16,30,0.82)' : 'rgba(255,255,255,0.86)'
        );
      }
    } else if (this.mode === 'block') {
      this.app.env.state.darkTarget = 0.0;
      const beta = (this.sliderVal - 0.5) * 1.65;
      const tilt = Math.atan(beta);
      this.simPlane.rotation.z = tilt;
      this.worldAxis.rotation.z = -tilt;
      this.blockGroup.rotation.y = Math.sin(t * 0.25) * 0.25;
    } else {
      this.app.env.state.darkTarget = 0.0;
      const speed = 0.15 + this.sliderVal * 1.3;
      this.angle4.xw += dt * speed * 0.7;
      this.angle4.yw += dt * speed * 0.42;
      this.angle4.zw += dt * speed * 0.28;
      this.angle4.xv += dt * speed * 0.52;

      const data = this.dimN === 5 ? this.cube5 : this.cube4;
      const proj = [], wVals = [];
      for (let i = 0; i < data.verts.length; i++) {
        const v = data.verts[i].slice();
        rotPlane(v, 0, 3, this.angle4.xw);
        rotPlane(v, 1, 3, this.angle4.yw);
        rotPlane(v, 2, 3, this.angle4.zw);
        if (this.dimN === 5) { rotPlane(v, 0, 4, this.angle4.xv); rotPlane(v, 3, 4, this.angle4.yw * 0.7); }
        let sc = 1.0;
        if (this.dimN === 5) sc *= 2.4 / (3.4 - v[4]);
        const w = v[3];
        sc *= 2.15 / (3.1 - w);
        proj.push(new THREE.Vector3(v[0] * sc * 0.62, v[1] * sc * 0.62, v[2] * sc * 0.62));
        wVals.push(w);
      }

      const posArr = this.hyperLines.geometry.attributes.position.array;
      const colArr = this.hyperLines.geometry.attributes.color.array;
      const cA = new THREE.Color('#0284c7');
      const cB = new THREE.Color('#d97706');
      const cC = new THREE.Color('#dc2626');
      for (let i = 0; i < 80; i++) {
        if (i < data.edges.length) {
          const [a, b, axis] = data.edges[i];
          const pa = proj[a], pb = proj[b];
          posArr[i * 6] = pa.x; posArr[i * 6 + 1] = pa.y; posArr[i * 6 + 2] = pa.z;
          posArr[i * 6 + 3] = pb.x; posArr[i * 6 + 4] = pb.y; posArr[i * 6 + 5] = pb.z;
          const ca = axis === 4 ? cC : cA.clone().lerp(cB, THREE.MathUtils.clamp((wVals[a] + 1.2) / 2.4, 0, 1));
          const cb = axis === 4 ? cC : cA.clone().lerp(cB, THREE.MathUtils.clamp((wVals[b] + 1.2) / 2.4, 0, 1));
          colArr[i * 6] = ca.r; colArr[i * 6 + 1] = ca.g; colArr[i * 6 + 2] = ca.b;
          colArr[i * 6 + 3] = cb.r; colArr[i * 6 + 4] = cb.g; colArr[i * 6 + 5] = cb.b;
        } else {
          posArr[i * 6] = posArr[i * 6 + 1] = posArr[i * 6 + 2] = posArr[i * 6 + 3] = posArr[i * 6 + 4] = posArr[i * 6 + 5] = 0;
        }
      }
      this.hyperLines.geometry.attributes.position.needsUpdate = true;
      this.hyperLines.geometry.attributes.color.needsUpdate = true;

      for (let i = 0; i < 32; i++) {
        const dot = this.hyperDots[i];
        dot.visible = i < proj.length;
        if (dot.visible) {
          dot.position.copy(proj[i]);
          dot.scale.setScalar(0.65 + THREE.MathUtils.clamp((wVals[i] + 1.2) / 2.4, 0, 1) * 0.65);
        }
      }
    }
  }
}
