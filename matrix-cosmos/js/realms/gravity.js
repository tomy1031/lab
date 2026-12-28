// js/realms/gravity.js — Realm 03: 重力の正体。手とからだの高さで確かめる
//   ① 落ちる箱          : 床の支えが消えると重さも消える。中からは、地球の上かロケットの中か見分けられない（等価原理）
//   ② しゃがむと空が速い : 足の下がブラックホール。頭を下げるほど、空の村の時間が早送りになる
//   ③ 光も流される川    : 空間が川のように流れこむ。流れが光の速さをこえる線が、事象の地平面
//   ④ 手の中のブラックホール : 手に持って灯台に重ねると、1本の灯台が2本になり、輪になる
// Rates, falls, rays and bending all come from js/physics.js (checked by tools/physics.mjs).
import * as THREE from 'three';
import { Label, Panel, placePanel, Grabber, Dots, bakeModels, text, clamp, lerp } from '../kit.js';
import { seenRate, fallStep, riverSpeed, riverRay, lensAngle, shadowAngle } from '../physics.js';

const SUBS = [
  { id: 'box', tab: '① 落ちる箱' },
  { id: 'well', tab: '② しゃがむと空が速い' },
  { id: 'river', tab: '③ 光も流される川' },
  { id: 'lens', tab: '④ 手の中のブラックホール' },
];
const G = 9.8;
const ROOM = { w: 3.4, h: 2.75, d: 3.4, z: -0.55 };
const BEAM_C = 9;                                 // the box's beam of light moves at 9 m/s, so its fall can be seen
const WELL = 6;                                   // horizon radius in ②, m. The horizon lies just under the floor
const POOL = { y: 0.92, z: -1.3, r: 1.12, c: 0.2 }; // ③ a table-sized river; light moves at 20 cm/s
const LAMP = new THREE.Vector3(0, 6.62, -27);      // ④ the lighthouse lamp
const ROWS = 20, COLS = 192, RO0 = 3, RO1 = 140;  // ④ table of bent rays

const shiftColor = (rate, out = new THREE.Color()) =>
  rate >= 1 ? out.setRGB(1, 0.93, 0.72).lerp(_blue, clamp((rate - 1) / 3, 0, 1)) : out.setRGB(1, 0.93, 0.72).lerp(_red, clamp((1 - rate) * 1.35, 0, 1));
const _blue = new THREE.Color(0.45, 0.7, 1), _red = new THREE.Color(0.75, 0.04, 0.02);

export class GravityRealm {
  constructor(app) {
    this.app = app;
    this.id = 'gravity';
    this.shortLabel = '03 重力の正体';
    this.title = '03 // なぜ物は落ち、時間がずれるのか';
    this.group = new THREE.Group();
    this.grab = new Grabber(app);
    this.subIdx = 0;
    this._buildBox();
    this._buildWell();
    this._buildRiver();
    this._buildLens();
    this.setSub(0, false);
  }

  get sub() { return SUBS[this.subIdx].id; }
  get dockSide() { return this.sub === 'river' ? 'far' : this.sub === 'box'; }
  get minEye() { return 0.12; }

  // ---- ① the box ----
  _buildBox() {
    const a = this.app.assets;
    this.box = new THREE.Group();
    this.box.position.z = ROOM.z;
    this.group.add(this.box);
    const wall = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.9, side: THREE.DoubleSide });
    const trim = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 });
    const add = (w, h, d, x, y, z, m = wall) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); this.box.add(b); return b; };
    const { w, h, d } = ROOM;
    add(w, 0.05, d, 0, -0.025, 0, new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.9 })); add(w, 0.05, d, 0, h, 0);
    add(0.05, h, d, -w / 2, h / 2, 0); add(0.05, h, d, w / 2, h / 2, 0); add(w, h, 0.05, 0, h / 2, d / 2);
    const ww = 2.2, wh = 1.15, wy = 1.62; // the window in front
    add(w, wy - wh / 2, 0.05, 0, (wy - wh / 2) / 2, -d / 2); add(w, h - wy - wh / 2, 0.05, 0, (h + wy + wh / 2) / 2, -d / 2);
    add((w - ww) / 2, wh, 0.05, -(w + ww) / 4, wy, -d / 2); add((w - ww) / 2, wh, 0.05, (w + ww) / 4, wy, -d / 2);
    add(ww + 0.1, 0.05, 0.12, 0, wy - wh / 2, -d / 2 + 0.04, trim); add(ww + 0.1, 0.05, 0.12, 0, wy + wh / 2, -d / 2 + 0.04, trim);
    this.shutter = add(ww, wh, 0.03, 0, wy, -d / 2 + 0.03, new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.6 }));
    this.shutterY = wy; this.shutterH = wh;

    // outside: a building with floors, or stars. The picture slides as you move past it
    const paint = (draw) => {
      const c = document.createElement('canvas'); c.width = c.height = 512; draw(c.getContext('2d'));
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6);
      return t;
    };
    this.viewEarth = paint((c) => {
      c.fillStyle = '#d6b48c'; c.fillRect(0, 0, 512, 512);
      for (let f = 0; f < 4; f++) {
        c.fillStyle = '#8a5a3c'; c.fillRect(0, f * 128, 512, 16);
        for (let i = 0; i < 4; i++) { c.fillStyle = '#e8f1f8'; c.fillRect(26 + i * 128, f * 128 + 36, 76, 72); c.fillStyle = (i + f) % 3 ? '#5b87a8' : '#f4c95d'; c.fillRect(33 + i * 128, f * 128 + 43, 62, 58); }
      }
    });
    this.viewSpace = paint((c) => {
      c.fillStyle = '#050a18'; c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(255,${230 + (i % 25)},${200 + (i % 55)},${0.4 + (i % 7) / 10})`; const s = 1 + (i % 5) * 0.9; c.fillRect((i * 197) % 512, (i * 331 + (i * i) % 97) % 512, s, s); }
    });
    this.view = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: this.viewEarth, fog: false }));
    this.view.position.set(0, 1.6, -8);
    this.box.add(this.view);
    this.flame = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.5), new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.7, depthWrite: false, fog: false }));
    this.flame.position.set(0, wy - wh / 2 + 0.1, -d / 2 - 0.4);
    this.box.add(this.flame);

    // loose things
    const apple = new THREE.Group();
    const src = a.spawn('apple').getObjectByName('apple');
    if (src) { src.position.set(0, 0, 0); const bb = new THREE.Box3().setFromObject(src), c = bb.getCenter(new THREE.Vector3()), s = 0.13 / bb.getSize(new THREE.Vector3()).x; src.scale.multiplyScalar(s); src.position.copy(c).multiplyScalar(-s); apple.add(src); }
    const ball = (r, col) => new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
    this.loose = [[apple, 0.066, -0.02, 1.2, -0.12], [ball(0.075, '#2563eb'), 0.075, -0.62, 0.075, -0.5], [ball(0.055, '#16a34a'), 0.055, 0.55, 0.055, -0.62], [ball(0.1, '#eab308'), 0.1, 0.95, 0.1, -0.95]].map(([obj, r, x, y, z]) => {
      obj.position.set(x, y, z);
      this.box.add(obj);
      const it = { obj, r, home: obj.position.clone(), v: new THREE.Vector3(), held: false, spin: new THREE.Vector3() };
      it.item = this.grab.add({ obj, r: r + 0.02, hint: it.r === 0.066 ? undefined : false, on: () => this.sub === 'box', start: () => { it.held = true; }, end: (v) => { it.held = false; it.v.copy(v).clampLength(0, 5); it.spin.set(v.z, 0, -v.x); this.dropped = true; } });
      return it;
    });
    this.stand = add(0.2, 1.13, 0.2, -0.02, 0.565, -0.12, trim);
    this.loose[0].obj.position.y = 1.2;

    // a beam of light across the box
    const src2 = add(0.1, 0.1, 0.1, -w / 2 + 0.07, 2.05, -1.1, trim);
    this.beamFrom = src2.position.clone();
    this.beam = new Dots(64, 0.012, '#f59e0b', { seg: 6 });
    this.box.add(this.beam.mesh);
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.065, 32).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f59e0b', side: THREE.DoubleSide }));
    mark.position.set(w / 2 - 0.04, 2.05, -1.1);
    this.box.add(mark, new Label('まっすぐなら ここ', { cm: 5 }).at(w / 2 - 0.42, 2.2, -1.12).mesh);
    this.scale = new Label('あなたの重さ 100%', { cm: 8.5, color: '#f8fafc', bg: 'rgba(15,23,42,0.92)' }).at(0, 2.47, -d / 2 + 0.06);
    this.box.add(this.scale.mesh);
  }

  _resetBox() {
    this.place = 'earth'; this.held = true; this.open = false; this.gEff = G; this.vOut = 0; this.dropped = false; this.floated = false; this.quiz = null; this.tries = 0;
    for (const it of this.loose) { it.obj.position.copy(it.home); it.v.set(0, 0, 0); }
    this.loose[0].rest = true;
  }

  // ---- ② the well ----
  _buildWell() {
    const a = this.app.assets;
    this.well = new THREE.Group();
    this.group.add(this.well);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000' }));
    floor.position.y = 0.004;
    this.well.add(floor);
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(4.2 - i * 0.16, 4.27 - i * 0.16, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.8 - i * 0.16, depthWrite: false }));
      r.position.y = 0.008; this.well.add(r);
    }
    // the village far above, where time is not slowed
    this.village = new THREE.Group();
    this.village.position.set(0, 2.15, -7.4);
    const land = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 1.2, 0.8, 14), new THREE.MeshStandardMaterial({ color: '#6b8f47', flatShading: true }));
    land.position.y = -0.4;
    this.village.add(land);
    const wm = a.spawn('windmill'); wm.scale.setScalar(0.36); wm.position.set(-1.05, 0, 0); wm.rotation.y = 0.2;
    const ct = a.spawn('clock_tower'); ct.scale.setScalar(0.27); ct.position.set(1.15, 0, -0.2);
    this.sails = wm.getObjectByName('sails');
    this.hands = ['front', 'right', 'back', 'left'].map((s) => ct.getObjectByName(`minute-hand-${s}`)).filter(Boolean);
    const kid = a.spawnAnimated('child', 'Walk', 0); kid.root.scale.setScalar(0.62);
    this.kid = kid; this.village.add(wm, ct, kid.root);
    this.villageLab = new Label('空の村', { cm: 26, color: '#38bdf8', bg: 'rgba(8,14,28,0.9)', border: '#38bdf8' }).at(0, 4.35, 0.2);
    this.village.add(this.villageLab.mesh);
    this.well.add(this.village);

    // a pole of clocks at different heights
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.9, 12), new THREE.MeshStandardMaterial({ color: '#94a3b8' }));
    pole.position.set(0.95, 0.95, -1.25);
    this.well.add(pole);
    this.wall = [1.8, 1.2, 0.6, 0.2].map((y) => this._makeClock(this.well, 0.1, 0.95, y, -1.2));
    // the clock you hold
    this.mine = this._makeClock(this.well, 0.085, -0.28, 1.3, -0.62);
    this.mine.falling = null;
    this.mineItem = this.grab.add({ obj: this.mine.g, r: 0.1, on: () => this.sub === 'well' && !this.mine.falling, move: (p) => { this.mine.g.position.set(clamp(p.x, -1.6, 1.6), clamp(p.y, 0.05, 2.3), clamp(p.z, -2.2, 0.3)); }, end: () => { if (this.dropMode) this._letGo(); } });
    this.sink = 0;
    this.wellBoard = new Panel(760, 430, 0.82, (c, W, H) => this._drawWell(c, W, H), 12);
    this.group.add(this.wellBoard.mesh);
  }

  _makeClock(parent, r, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff4c9', toneMapped: false }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.09, 10, 48), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4 }));
    const hand = new THREE.Mesh(new THREE.BoxGeometry(r * 0.09, r * 0.82, 0.006).translate(0, r * 0.36, 0.014), new THREE.MeshBasicMaterial({ color: '#0f172a' }));
    g.add(face, rim, hand);
    for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(r * 0.04, r * 0.14, 0.004).translate(0, r * 0.84, 0.012), hand.material); t.rotation.z = (i * Math.PI) / 6; g.add(t); }
    const lab = new Label('×1.00', { cm: 4.6, color: '#f8fafc', bg: 'rgba(8,14,28,0.88)' }).at(x + r + 0.14, y, z);
    parent.add(g, lab.mesh);
    return { g, face, hand, lab, r, t: 0 };
  }

  _letGo() {
    const m = this.mine;
    m.falling = { r: WELL + m.g.position.y, r0: WELL + m.g.position.y + 0.002 };
    this.didDrop = true;
    this.app.audio.photonLaunch(0.7);
  }

  _resetWell() {
    this.sink = 0; this.sinkTo = this.eyeTo = null; this.mine.falling = null; this.mine.g.position.set(-0.28, 1.3, -0.62); this.dropMode = false; this.didDrop = false; this.crouched = false;
    this.skyT = 0; this.myT = 0; this.mine.t = 0;
  }

  // ---- ③ the river ----
  _buildRiver() {
    this.river = new THREE.Group();
    this.river.position.set(0, POOL.y, POOL.z);
    this.group.add(this.river);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(POOL.r + 0.05, POOL.r + 0.02, 0.05, 72), new THREE.MeshStandardMaterial({ color: '#0b1e3f', roughness: 0.35 }));
    top.position.y = -0.03;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(POOL.r + 0.05, 0.022, 12, 96).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#64748b' }));
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.4, POOL.y - 0.06, 24), new THREE.MeshStandardMaterial({ color: '#475569' }));
    leg.position.y = -POOL.y / 2 - 0.02;
    this.hole = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000' }));
    this.hole.position.y = 0.002;
    this.edge = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 10, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ef4444', toneMapped: false }));
    this.edge.position.y = 0.006;
    this.edgeLab = new Label('流れ＝光の速さ', { cm: 3.6, color: '#fecaca', bg: 'rgba(8,14,28,0.88)' });
    this.river.add(top, rim, leg, this.hole, this.edge, this.edgeLab.mesh);
    this.NF = 420;
    this.flow = new Dots(this.NF, 0.0055, '#38bdf8', { seg: 5 });
    this.fr = new Float32Array(this.NF); this.fa = new Float32Array(this.NF);
    for (let i = 0; i < this.NF; i++) { this.fr[i] = Math.sqrt((i + 0.5) / this.NF) * POOL.r; this.fa[i] = i * 2.39996; }
    this.rays = []; this.NR = 44;
    this.wave = new Dots(this.NR * 7, 0.0085, '#fde047', { seg: 6 });
    this.river.add(this.flow.mesh, this.wave.mesh);
    this.lamp = new THREE.Group();
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 14), new THREE.MeshBasicMaterial({ color: '#fef08a', toneMapped: false }));
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 10), new THREE.MeshStandardMaterial({ color: '#f97316' }));
    stem.position.y = 0.08;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), stem.material); knob.position.y = 0.15;
    this.lamp.add(bulb, stem, knob);
    this.river.add(this.lamp);
    this.lampLab = new Label('', { cm: 4.4, color: '#fde047', bg: 'rgba(8,14,28,0.9)' });
    this.river.add(this.lampLab.mesh);
    this.lampItem = this.grab.add({ obj: this.lamp, r: 0.08, flat: true, on: () => this.sub === 'river' && !this.swept, move: (p) => {
      const r = Math.hypot(p.x, p.z), k = Math.min(1, (POOL.r - 0.05) / Math.max(r, 1e-4));
      this.lamp.position.set(p.x * k, 0.03, p.z * k); this.lampMoved = true;
    } });
    this.rs = 0.27;
  }

  _resetRiver() { this.lampTo = null; this.sweepT = 0; this.rays.length = 0; this.wave.clear(); this.lamp.position.set(0.62, 0.03, 0.3); this.swept = 0; this.lampMoved = false; this.wasIn = false; this.pulse = 0; }

  // ---- ④ the lens ----
  _buildLens() {
    const a = this.app.assets;
    this.lens = new THREE.Group();
    this.group.add(this.lens);
    this.far = new THREE.Group(); // everything seen through the hole
    const list = [['lighthouse', 0, -27, 0.72, 0], ['clock_tower', -11, -25, 0.62, 0.4], ['house', 9.5, -24, 0.7, -0.6], ['house', -19, -19, 0.7, 0.8], ['apple_tree', 5.2, -21, 1.2, 0], ['apple_tree', -5.6, -22, 1.3, 1], ['windmill', 19, -20, 0.7, -0.8],
      ['house', 14, 14, 0.7, 2.4], ['house', -13, 15, 0.7, -2.4], ['apple_tree', 0, 20, 1.3, 0], ['lamp', 2.6, -20, 1.2, 0], ['lamp', -2.6, -20, 1.2, 0], ['apple_tree', 21, 2, 1.3, 0], ['apple_tree', -21, 0, 1.3, 0]];
    const town = new THREE.Mesh(bakeModels(a, list, 60), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false }));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#1c3b34', fog: false }));
    ground.position.y = -0.02;
    this.lampStar = new THREE.Mesh(new THREE.SphereGeometry(0.86, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffd95e', toneMapped: false, fog: false }));
    this.lampStar.position.copy(LAMP);
    const N = 1500, p = new Float32Array(N * 3), c = new Float32Array(N * 3), v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const band = i % 3 !== 0, u = (i * 0.61803) % 1, w = (i * 0.754877) % 1;
      if (band) v.set(Math.cos(u * 6.283), (w - 0.5) * 0.32 * (0.4 + ((i * 7) % 10) / 10), Math.sin(u * 6.283)).applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.95);
      else { const y = 1 - 2 * w, r = Math.sqrt(1 - y * y); v.set(Math.cos(u * 6.283) * r, y, Math.sin(u * 6.283) * r); }
      v.normalize().multiplyScalar(76).toArray(p, i * 3);
      const b = 0.35 + ((i * 13) % 20) / 24; c.set([b, b * (0.86 + (i % 5) * 0.03), b * (0.8 + (i % 4) * 0.08)], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); sg.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.42, vertexColors: true, fog: false, toneMapped: false }));
    const dome = new THREE.SphereGeometry(80, 32, 24), dp = dome.attributes.position, dc = new Float32Array(dp.count * 3);
    for (let i = 0; i < dp.count; i++) { _c.set('#24406e').lerp(_night, clamp(dp.getY(i) / 34, 0, 1)); _c.toArray(dc, i * 3); }
    dome.setAttribute('color', new THREE.BufferAttribute(dc, 3));
    const sky = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
    sky.renderOrder = -5;
    for (const o of [town, ground, stars, sky]) o.frustumCulled = false;
    this.far.add(sky, town, ground, this.lampStar, stars);
    this.lens.add(this.far);

    this.bh = new THREE.Group();
    this.lens.add(this.bh);
    this.lu = { uSky: { value: null }, uTab: { value: null }, uC: { value: new THREE.Vector3() }, uRow: { value: 0 }, uSh: { value: 0.1 }, uMax: { value: 1 } };
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.lu, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `
        uniform samplerCube uSky; uniform sampler2D uTab; uniform vec3 uC; uniform float uRow, uSh, uMax;
        varying vec3 vW;
        void main() {
          vec3 n = normalize(uC - cameraPosition), d = normalize(vW - cameraPosition);
          float co = dot(n, d); vec3 e = d - n * co; float si = length(e);
          float psi = atan(si, co);
          if (psi > uMax) discard;
          if (psi < uSh) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
          e /= max(si, 1e-5);
          float s = pow(clamp((psi - uSh) / (uMax - uSh), 0.0, 1.0), 1.0 / 3.0);
          float th = texture2D(uTab, vec2((s * ${(COLS - 1).toFixed(1)} + 0.5) / ${COLS.toFixed(1)}, uRow)).r;
          th = mix(th, psi, smoothstep(0.78, 1.0, psi / uMax)); // join the unbent view at the edge
          gl_FragColor = vec4(textureCube(uSky, n * cos(th) + e * sin(th)).rgb, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.disc.frustumCulled = false;
    this.disc.renderOrder = 5;
    this.bh.add(this.disc);
    this.bhItem = this.grab.add({ obj: this.bh, r: 0.11, hintSize: 0.1, on: () => this.sub === 'lens', move: (q) => { this.bh.position.set(clamp(q.x, -1.6, 1.6), clamp(q.y, 0.5, 2.6), clamp(q.z, -2.2, 0.1)); this.lensMoved = true; } });
    this.rsLens = 0.034;
  }

  // bent directions for many distances, worked out once
  _makeTable() {
    const data = new Uint16Array(ROWS * COLS);
    for (let j = 0; j < ROWS; j++) {
      const ro = RO0 * Math.pow(RO1 / RO0, j / (ROWS - 1)), sh = shadowAngle(ro, 1), mx = this._psiMax(ro);
      let last = -9;
      for (let i = COLS - 1; i >= 0; i--) {
        const s = i / (COLS - 1), psi = sh + (mx - sh) * s * s * s + 1e-4;
        const th = lensAngle(psi, ro, 1);
        last = th ?? last;
        data[j * COLS + i] = THREE.DataUtils.toHalfFloat(last);
      }
    }
    const t = new THREE.DataTexture(data, COLS, ROWS, THREE.RedFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.lu.uTab.value = t;
  }
  _psiMax(ro) { return Math.min(1.25, 3.1 * Math.sqrt(2 / ro)); }

  // take a picture of the far town in all directions; the hole bends this picture
  _shootSky() {
    const r = this.app.renderer, env = this.app.env;
    if (!this.cube) {
      this.cubeRT = new THREE.WebGLCubeRenderTarget(1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType });
      this.cube = new THREE.CubeCamera(0.5, 120, this.cubeRT);
      this.lu.uSky.value = this.cubeRT.texture;
    }
    const show = (o) => o.traverse((x) => x.layers.enable(2));
    show(this.far);
    for (const l of [env.hemi, env.keyLight, env.rimLight]) l.layers.enable(2);
    this.cube.traverse((x) => x.layers.set(2));
    this.cube.position.copy(this.app.input.head);
    this.app.scene.add(this.cube);
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
    this.cube.update(r, this.app.scene);
    r.toneMapping = tm;
    this.app.scene.remove(this.cube);
    this.shotAt = this.app.input.head.clone();
  }

  _resetLens() { this.alignTo = null; this.bh.position.set(0.32, 1.5, -0.55); this.lensMoved = false; this.ringed = false; this.wasRing = false; this.shotAt = null; if (!this.lu.uTab.value) this._makeTable(); }

  // ---- common ----
  setSub(idx, sound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = this.sub, st = this.app.env.state;
    this.app.faceFront();
    this.box.visible = id === 'box';
    this.well.visible = this.wellBoard.mesh.visible = id === 'well';
    this.river.visible = id === 'river';
    this.lens.visible = id === 'lens';
    this.group.position.y = 0;
    st.gravityStrength = 0;
    st.floorVisible = id === 'river';
    st.darkTarget = { box: 0, well: 0.96, river: 0.55, lens: 0.93 }[id];
    if (id === 'box') this._resetBox(); else if (id === 'well') this._resetWell(); else if (id === 'river') this._resetRiver(); else this._resetLens();
    if (!this.app.xrActive) { this.app.camPos.set(0, 1.56, 0.55); this.lastEye = null; } // stand up again
    if (!this.app.xrActive) this.app.input.pitch = { box: 0, well: 0.02, river: -0.33, lens: 0.06 }[id];
    if (sound) this.app.audio.chime(460 + this.subIdx * 85, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 73.4, cutoff: 190, shimmer: 0.15, shimmerFreq: 392 });
    this.setSub(this.subIdx, false);
  }

  exit() {
    const s = this.app.env.state;
    s.gravityStrength = 0; s.darkTarget = 0; s.floorVisible = true;
    this.group.position.y = 0;
    this.app.audio.wind?.(0);
  }

  setSlider(v) {
    v = clamp(v, 0, 1);
    if (this.sub === 'well') { if (this.app.xrActive) this.sink = v; else this.app.camPos.y = lerp(1.7, 0.14, v); }
    else if (this.sub === 'river') this.rs = lerp(0.03, 0.42, v);
    else if (this.sub === 'lens') this.rsLens = lerp(0.008, 0.07, v);
  }

  onAction(id) {
    if (id.startsWith('sub:')) { const i = SUBS.findIndex((s) => s.id === id.slice(4)); if (i >= 0) this.setSub(i); return; }
    const au = this.app.audio;
    if (id === 'act:next') this.setSub(this.subIdx + 1);
    else if (id === 'act:floor') this._setHeld(!this.held);
    else if (id === 'act:window') { this.open = !this.open; au.click(500); }
    else if (id === 'act:hide') { // close the window and move the box in secret
      this.open = false; this.quiz = 'ask'; this._setHeld(true, false); this.place = Math.random() < 0.5 ? 'earth' : 'space'; this.vOut = 0; au.realmShift();
    } else if (id === 'act:earth' || id === 'act:rocket') { this.quiz = (id === 'act:earth') === (this.place === 'earth') ? 'hit' : 'miss'; this.tries++; this.open = true; au.chime(this.quiz === 'hit' ? 784 : 392, true); }
    else if (id === 'act:drop') { if (!this.mine.falling) this._letGo(); else { this.mine.falling = null; this.mine.g.position.set(-0.28, 1.3, -0.62); au.click(620); } }
    else if (id === 'act:down') { const low = this._eye() > 0.7; if (this.app.xrActive) this.sinkTo = low ? 1 : 0; else this.eyeTo = low ? 0.22 : 1.56; au.chime(low ? 330 : 620, true); }
    else if (id === 'act:in') { this.lampTo = Math.hypot(this.lamp.position.x, this.lamp.position.z) > this.rs * 1.2 ? this.rs * 0.8 : 0.7; au.click(560); }
    else if (id === 'act:line') { this.alignTo = !this.wasRing; au.click(560); }
  }

  _setHeld(on, sound = true) {
    this.held = on;
    if (!on) { this.floated = true; this.loose.forEach((it, i) => { if (!it.held) { it.rest = false; it.v.add(new THREE.Vector3((i - 1.5) * 0.05, 0.16 + i * 0.05, 0.03 * i)); it.spin.set(0.4 + i * 0.2, 0.5, 0.2); } }); }
    if (sound) this.app.audio.chime(on ? 392 : 660, !on);
  }

  _eye() { return Math.max(0.1, this.app.input.head.y - this.app.world.position.y - this.group.position.y); }

  getUIState() {
    const id = this.sub, vr = this.app.xrActive;
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));
    const next = (label) => ({ id: 'act:next', label });

    if (id === 'box') {
      const ask = this.quiz === 'ask';
      return {
        task: ask ? 'りんごを落としたり、光を見たりして当てる：ここは地球の上？ 宇宙のロケットの中？'
          : !this.dropped ? (vr ? 'りんごをにぎって、はなす' : 'りんごをドラッグして、はなす')
          : !this.floated ? '「床の支えを外す」を押す' : !this.held ? (vr ? '浮いている物を、指で軽くつついてみる' : '浮いている物をドラッグして、そっと投げてみる') : 'こっそり場所を変えて、当ててみる',
        headline: this.quiz === 'hit' || this.quiz === 'miss'
          ? `${this.quiz === 'hit' ? '当たり。でも、' : 'はずれ。'}中でできるどんな実験でも見分けられません。りんごも光も同じように落ちます。「重力」と「床に加速されること」は、同じものです。`
          : ask ? '窓は閉めました。床はあなたを押しています。'
          : !this.held ? '重さが消えました。箱もあなたもりんごも、いっしょに落ちているだけ。引っぱる力は、もともとどこにも感じられません。'
          : this.floated ? '重さは、床があなたを押し上げている力でした。光の線も、床が押している時だけ曲がって落ちます。'
          : 'ふつうの部屋です。りんごは落ち、床があなたを支えています。',
        detail: { mark: 'sci', text: '「屋根から落ちている人は、自分の重さを感じない」。1907年にアインシュタインが気づき、のちに「生涯でいちばん幸せな考え」と呼びました。等価原理といいます。\nここから、光も重力で曲がるはずだと分かります。1919年の日食で、太陽のそばを通る星の光が実際に曲がっているのが確かめられました。\nこの箱の光は秒速9mです。本物の光なら、部屋を横切るあいだに落ちるのは原子1個より小さい長さです。' },
        subTabs, slider: null,
        actions: ask
          ? [{ id: 'act:earth', label: '地球の上', hot: true }, { id: 'act:rocket', label: '加速するロケット', hot: true }]
          : [{ id: 'act:floor', label: this.held ? '床の支えを外す' : '床に押してもらう', hot: !this.quiz, active: !this.held }, { id: 'act:window', label: this.open ? '窓を閉める' : '窓を開ける', active: this.open }, { id: 'act:hide', label: 'こっそり場所を変える', hot: this.floated && this.held }, next('次へ：時間 ▶')],
      };
    }

    if (id === 'well') {
      const eye = this._eye(), sky = 1 / Math.max(0.01, seenRate(WELL + eye, 1e9, WELL));
      return {
        task: !this.crouched ? (vr ? 'しゃがんで、空の村を見上げる（座ったままならスティック下）' : 'つまみを右へ動かして、しゃがむ') : !this.didDrop ? (vr ? '時計を持って、床に近づけてみる。それから「時計を落とす」' : '時計を下へドラッグする。それから「時計を落とす」') : '落ちた時計の針と色を見る',
        headline: this.mine.falling
          ? '落ちた時計は、床の手前で赤くなり、針が止まっていきます。何時間待っても、床を通りぬける所は見えません。'
          : `いま頭の高さは ${eye.toFixed(1)}m。空の村は ${sky.toFixed(1)}倍の速さで動いています。低いほど、時間はゆっくり進みます。`,
        detail: { mark: 'sci', text: '足のすぐ下に、半径6mのブラックホールの表面がある場所です。高さ h の時計の進みは √(1−6/(6+h))。どの時計も、あなたの目の高さとの比で見えます。\n地球でも起きています。立っている人の頭は、足より1年に約5.5ナノ秒だけ早く年をとります。GPS衛星の時計は、高い所にある分で1日に約46マイクロ秒進み、直さないと位置が何kmもずれます。\n本当にこの場所に立ったら、体は支えきれません。時間のずれだけを取り出した場面です。' },
        subTabs,
        slider: { label: vr ? '沈む深さ（座って遊ぶ時）' : 'しゃがむ', value: vr ? this.sink : clamp((1.7 - this.app.camPos.y) / 1.56, 0, 1), readout: `空は ${sky.toFixed(1)}倍` },
        actions: [{ id: 'act:down', label: eye > 0.7 ? 'しゃがむ' : '立ち上がる', hot: !this.crouched, active: eye <= 0.7 }, { id: 'act:drop', label: this.mine.falling ? '時計を手元に戻す' : '時計を落とす', hot: this.crouched && !this.didDrop }, next('次へ：空間の川 ▶')],
      };
    }

    if (id === 'river') {
      const r = Math.hypot(this.lamp.position.x, this.lamp.position.z), v = riverSpeed(r, this.rs);
      return {
        task: this.wasIn ? 'つまみで重さを変えて、赤い線の大きさを見る' : vr ? 'オレンジの明かりを持って、黒い穴へ近づける' : 'オレンジの明かりを、黒い穴の方へドラッグする',
        headline: v > 1
          ? '赤い線の内側です。流れが光より速いので、外へ向けて出した光まで、みんな中へ流されます。だから黒い。'
          : v > 0.72
            ? '光の輪の、穴から遠い側だけが、なかなか進めません。光は流れに逆らって泳いでいます。'
            : '青い点は、穴へ流れこむ空間です。黄色い輪は、明かりから出た光。遠くでは、ほぼ丸く広がります。',
        detail: { mark: 'math', text: '空間の流れる速さは √(rs/r)×光の速さ。ふつうの重力での「脱出速度」と同じ式です。光はその流れの上を、いつも光の速さで進みます。この場面の光の点は、この決まりどおりに計算しています。\n一般相対性理論の答えの正しい書き方の1つ（ハミルトンとライル、2008年「川モデル」）です。ただし、流れる「水」が本当に見えるわけではありません。\nこの川では、光は秒速20cmです。' },
        subTabs, slider: { label: '星の重さ', value: clamp((this.rs - 0.03) / 0.39, 0, 1), readout: `流れ：光の ${v.toFixed(2)}倍` },
        actions: [{ id: 'act:in', label: r > this.rs * 1.2 ? '明かりを穴の中へ' : '明かりを外へ', hot: !this.wasIn }, next('次へ：手の中のブラックホール ▶')],
      };
    }

    return {
      task: vr ? '黒い玉を持って、灯台の明かりの前に重ねる' : '黒い玉をドラッグして、灯台の明かりに重ねる',
      headline: this.wasRing
        ? '輪になりました。真うしろの明かりから出た光が、上からも下からも横からも、同じだけ曲がって目に届いています。'
        : this.lensMoved
          ? '黒い玉の両側に、同じ灯台が見えます。近くを通る光ほど大きく曲がり、反対側の景色まで回りこんで届きます。'
          : '光のほうが曲がるので、景色がずれて見えます。黒い玉も、あなたの頭も、動かすと見え方が変わります。',
      detail: { mark: 'sci', text: '光の通り道は、ブラックホールのまわりの正確な式（シュワルツシルト解）を解いて曲げています。黒い丸は光が帰ってこない範囲で、穴の半径の約2.6倍に見えます。\n輪は「アインシュタインリング」といい、本物の写真が望遠鏡でたくさん撮られています。\n手に持てる大きさ（この玉で半径およそ3cm）でも、本物なら地球の約4倍の重さです。景色は十分遠くにあるとして計算しています。' },
      subTabs, slider: { label: '玉の重さ', value: clamp((this.rsLens - 0.008) / 0.062, 0, 1), readout: `半径 ${(this.rsLens * 100).toFixed(1)}cm` },
      actions: [{ id: 'act:line', label: this.wasRing ? '横へずらす' : '灯台の真正面へ', hot: !this.ringed }, next('最初へ：落ちる箱 ▶')],
    };
  }

  update(dt, t, input) {
    this.grab.update(dt, t, input);
    const id = this.sub;
    if (id === 'box') this._updateBox(dt, t, input);
    else if (id === 'well') this._updateWell(dt, t, input);
    else if (id === 'river') this._updateRiver(dt, t, input);
    else this._updateLens(dt, t, input);
  }

  _stick(input) { return (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0); }

  _updateBox(dt, t, input) {
    this.gEff += clamp((this.held ? G : 0) - this.gEff, -dt * 30, dt * 30);
    const g = this.gEff, { w, h, d } = ROOM;
    this.scale.set(`あなたの重さ ${Math.round((g / G) * 100)}%`, { color: g < 1 ? '#fde047' : '#f8fafc' });
    this.shutter.position.y += ((this.open ? this.shutterY + this.shutterH * 0.98 : this.shutterY) - this.shutter.position.y) * Math.min(1, dt * 6);
    this.shutter.scale.y = this.open ? Math.max(0.03, 1 - (this.shutter.position.y - this.shutterY) / this.shutterH) : 1;
    // outside: falling past floors, or stars rushing by while the engine burns
    const map = this.place === 'earth' ? this.viewEarth : this.viewSpace;
    if (this.view.material.map !== map) this.view.material.map = map;
    if (this.place === 'earth') this.vOut = this.held ? Math.max(0, this.vOut - dt * 30) : Math.min(16, this.vOut + G * dt);
    else if (this.held) this.vOut = Math.min(22, this.vOut + G * dt);
    map.offset.y += (this.place === 'earth' ? -1 : 1) * (this.vOut * dt * 1.6) / 16;
    this.flame.visible = this.place === 'space' && this.held && this.open;
    this.flame.material.opacity = 0.45 + 0.3 * Math.abs(Math.sin(t * 23) * Math.sin(t * 17));
    this.stand.visible = this.held;

    const hands = [input.L, input.R].filter((q) => q.valid).map((q) => ({ p: this.box.worldToLocal(q.pos.clone()), v: q.vel }));
    for (const it of this.loose) {
      const o = it.obj;
      if (it.held) { it.rest = false; continue; }
      if (it.rest) continue; // the apple on its stand
      it.v.y -= g * dt;
      o.position.addScaledVector(it.v, dt);
      o.rotation.x += it.spin.x * dt; o.rotation.y += it.spin.y * dt; o.rotation.z += it.spin.z * dt;
      for (const q of hands) { // poke
        const n = o.position.clone().sub(q.p), dist = n.length();
        if (dist < it.r + 0.05 && dist > 1e-3) { n.divideScalar(dist); const push = Math.max(0, q.v.dot(n) - it.v.dot(n)); if (push > 0) it.v.addScaledVector(n, push * 1.1); }
      }
      const bounce = (ax, lim, s) => { if (o.position[ax] * s > lim * s) { o.position[ax] = lim; if (it.v[ax] * s > 0) { if (Math.abs(it.v[ax]) > 0.6) this.app.audio.click(180 + 900 * it.r); it.v[ax] *= -0.45; if (ax === 'y' && g > 1) { it.v.x *= 0.86; it.v.z *= 0.86; it.spin.multiplyScalar(0.8); } } } };
      bounce('x', w / 2 - it.r - 0.03, 1); bounce('x', -w / 2 + it.r + 0.03, -1);
      bounce('z', d / 2 - it.r - 0.03, 1); bounce('z', -d / 2 + it.r + 0.05, -1);
      bounce('y', h - it.r - 0.03, 1); bounce('y', it.r, -1);
    }
    for (let i = 0; i < 64; i++) { // the beam, dot by dot: y = y0 - g (x/c)^2 / 2
      const x = ((i + (t * 9) % 1) / 64) * (w - 0.14), s = x / BEAM_C;
      this.beam.put(i, this.beamFrom.x + x, this.beamFrom.y - 0.5 * g * s * s, this.beamFrom.z);
    }
  }

  _updateWell(dt, t, input) {
    if (!this.app.xrActive) {
      if (this.eyeTo != null) { this.app.camPos.y += (this.eyeTo - this.app.camPos.y) * Math.min(1, dt * 3); if (Math.abs(this.eyeTo - this.app.camPos.y) < 0.02 || input.keys.size) this.eyeTo = null; }
    } else {
      const s = this._stick(input);
      if (Math.abs(s) > 0.15) { this.sink = clamp(this.sink - s * dt * 0.7, 0, 1); this.sinkTo = null; }
      if (this.sinkTo != null) { this.sink += clamp(this.sinkTo - this.sink, -dt * 0.9, dt * 0.9); if (Math.abs(this.sink - this.sinkTo) < 0.01) this.sinkTo = null; }
      const top = input.head.y - this.app.world.position.y - 0.12; // raise the floor instead of lowering your head
      this.group.position.y = this.sink * Math.max(0, top);
    }
    const eye = this._eye(), re = WELL + eye, sky = seenRate(1e9, re, WELL);
    if (!this.app.xrActive) { input.pitch += clamp((this.lastEye ?? eye) - eye, -0.2, 0.2) * 0.2; this.lastEye = eye; } // keep the village in view while you crouch
    if (eye < 0.75) this.crouched = true;
    this.skyT += dt * sky; this.myT += dt;
    if (this.sails) this.sails.rotation.z -= dt * 0.8 * sky;
    for (const h of this.hands) h.rotation.z -= dt * 0.9 * sky;
    this.kid.mixer?.update(dt * sky);
    const a = this.skyT * 0.35;
    this.kid.root.position.set(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.1 + 0.7); this.kid.root.rotation.y = -a;
    this.villageLab.set(`空の村 ×${sky.toFixed(1)}`, { color: '#' + shiftColor(sky, _c).getHexString() });

    const show = (k, rate) => {
      k.t += dt * rate;
      k.hand.rotation.z = -k.t * 1.6;
      shiftColor(rate, k.face.material.color).multiplyScalar(0.35 + 0.65 * Math.min(1, rate)); // light climbing up loses energy: redder and dimmer
      k.lab.set(`×${rate.toFixed(2)}`).face(input.head);
      k.lab.mesh.position.set(k.g.position.x + k.r + 0.13, k.g.position.y, k.g.position.z);
      k.g.rotation.y = Math.atan2(input.head.x - k.g.position.x, input.head.z - k.g.position.z) * 0.6;
    };
    for (const k of this.wall) show(k, seenRate(WELL + k.g.position.y, re, WELL));
    const m = this.mine;
    if (m.falling) { // far-away time runs `sky` times faster than yours
      const f = m.falling;
      for (let i = 0; i < 4; i++) { const s = fallStep(f.r, f.r0, WELL, 3.2, (dt * sky) / 4); f.r = Math.max(WELL + 1e-5, f.r + s.dr); f.rate = (s.dtau / ((dt * sky) / 4)) * sky; }
      m.g.position.y = f.r - WELL + 0.012;
      show(m, f.rate);
    } else {
      const rate = seenRate(WELL + m.g.position.y, re, WELL);
      const n = Math.floor(m.t);
      show(m, rate);
      if (Math.floor(m.t) !== n) { this.app.audio.clockTick(clamp(rate, 0.1, 1.4)); this.grab.buzz(this.mineItem, 0.35, 18); }
    }
    this.wellBoard.mesh.visible = this.app.xrActive || this.app.camera.aspect >= 1; // on a tall phone it would cover the village
    placePanel(this.app, this.wellBoard.mesh, -1);
    this.wellBoard.update(dt);
  }

  _drawWell(c, W) {
    const eye = this._eye(), rows = [['空の村', this.skyT, 1 / seenRate(WELL + eye, 1e9, WELL), '#38bdf8'], ['あなた（目の高さ）', this.myT, 1, '#fde047'], ['手の時計', this.mine.t, this.mine.falling ? this.mine.falling.rate || 0 : seenRate(WELL + this.mine.g.position.y, WELL + eye, WELL), '#f87171']];
    text(c, `目の高さ ${eye.toFixed(2)}m`, 30, 46, 36, '#f8fafc');
    rows.forEach(([n, s, rate, col], i) => {
      const y = 122 + i * 104;
      text(c, n, 30, y, 30, col); text(c, `${s.toFixed(1)}秒`, W - 30, y, 36, '#f8fafc', 'right');
      c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(30, y + 26, W - 60, 20);
      c.fillStyle = col; c.fillRect(30, y + 26, (W - 60) * clamp(rate / 7, 0.004, 1), 20);
    });
  }

  _updateRiver(dt, t, input) {
    const s = this._stick(input);
    if (Math.abs(s) > 0.15) this.rs = clamp(this.rs + s * dt * 0.12, 0.03, 0.42);
    const rs = this.rs, c = POOL.c;
    this.hole.scale.setScalar(rs); this.edge.scale.set(rs, 1, rs);
    this.edgeLab.at(0, 0.1, -rs - 0.02).face(input.head);
    for (let i = 0; i < this.NF; i++) {
      this.fr[i] -= c * riverSpeed(this.fr[i], rs) * dt;
      if (this.fr[i] < 0.02) { this.fr[i] = POOL.r; this.fa[i] += 1.7; }
      const r = this.fr[i];
      this.flow.put(i, Math.cos(this.fa[i]) * r, 0.006, Math.sin(this.fa[i]) * r, r < rs ? 0.7 : 1);
    }
    const L = this.lamp.position, r = Math.hypot(L.x, L.z), v = riverSpeed(r, rs), held = this.grab.isHeld(this.lampItem);
    if (this.lampTo != null) {
      if (held) this.lampTo = null;
      else { const k = r + clamp(this.lampTo - r, -dt * 0.35, dt * 0.35); L.multiplyScalar(k / Math.max(r, 1e-3)); L.y = 0.03; if (Math.abs(k - this.lampTo) < 0.004) this.lampTo = null; }
    }
    if (r < rs) this.wasIn = true;
    if (r < rs * 0.97 && !this.swept && this.lampTo == null) { this.sweepT = (this.sweepT || 0) + dt; if (held) this.grab.buzz(this.lampItem, 0.8, 20); if (this.sweepT > 2.4) this.swept = 1e-3; } // nothing can stay still in here
    if (this.swept) {
      this.swept += dt; this.sweepT = 0;
      L.multiplyScalar(Math.max(0, 1 - (dt * c * v) / Math.max(r, 0.02))); L.y = 0.03;
      if (this.swept > 2.6) { this.swept = 0; L.set(0.62, 0.03, 0.3); }
    } else if (r >= rs) this.sweepT = 0;
    this.pulse -= dt;
    if (this.pulse <= 0 && r > 0.03) {
      this.pulse = 1.15;
      const ring = [];
      for (let i = 0; i < this.NR; i++) { const a = (i / this.NR) * Math.PI * 2; ring.push([L.x, L.z, Math.cos(a), Math.sin(a)]); }
      this.rays.push(ring);
      if (this.rays.length > 7) this.rays.shift();
      this.app.audio.clockTick(clamp(1.1 - v * 0.6, 0.15, 1));
    }
    this.rays.forEach((ring, j) => ring.forEach((q, i) => {
      const k = j * this.NR + i, rr = Math.hypot(q[0], q[1]);
      if (rr < 0.03 || rr > POOL.r) { this.wave.put(k, 0, -99, 0, 0.001); if (rr > POOL.r) q[2] = q[3] = 0; return; }
      riverRay(q, rs, c, dt);
      this.wave.put(k, q[0], 0.018, q[1]);
    }));
    for (let k = this.rays.length * this.NR; k < this.wave.n; k++) this.wave.put(k, 0, -99, 0, 0.001);
    this.lampLab.at(L.x, 0.25, L.z).set(`ここの流れは\n光の ${v.toFixed(2)}倍`, { color: v > 1 ? '#fca5a5' : '#fde047' }).face(input.head);
  }

  _updateLens(dt, t, input) {
    const s = this._stick(input), B = this.bh;
    if (Math.abs(s) > 0.15) this.rsLens = clamp(this.rsLens + s * dt * 0.03, 0.008, 0.07);
    const head = this.lens.worldToLocal(input.head.clone()), held = this.grab.isHeld(this.bhItem);
    if (this.alignTo != null) {
      if (held) this.alignTo = null;
      else {
        const dist = 0.95, goal = this.alignTo ? LAMP.clone().sub(head).setLength(dist).add(head) : head.clone().add(new THREE.Vector3(0.42, -0.1, -0.95));
        B.position.lerp(goal, Math.min(1, dt * 2.6)); this.lensMoved = true;
        if (B.position.distanceTo(goal) < 0.002) this.alignTo = null;
      }
    }
    if (this.lensMoved) this.bhItem.hint = false; // its ring would be mistaken for the real one
    const dark = this.app.env.state;
    if (Math.abs(dark.dark - dark.darkTarget) < 0.03 && (!this.shotAt || this.shotAt.distanceTo(input.head) > 1.2)) this._shootSky();
    const D = Math.max(0.16, B.position.distanceTo(head)), ro = clamp(D / this.rsLens, RO0, RO1);
    this.lu.uRow.value = ((Math.log(ro / RO0) / Math.log(RO1 / RO0)) * (ROWS - 1) + 0.5) / ROWS;
    this.lu.uSh.value = shadowAngle(ro, 1); this.lu.uMax.value = this._psiMax(ro);
    B.getWorldPosition(this.lu.uC.value);
    const near = Math.min(0.07, D * 0.3); // drawn just in front of the hand that holds it
    this.disc.position.copy(head).sub(B.position).setLength(near);
    this.disc.lookAt(input.head);
    this.disc.scale.setScalar((D - near) * Math.tan(Math.min(1.25, this.lu.uMax.value)) * 1.04);
    this.disc.visible = !!this.shotAt;
    const off = LAMP.clone().sub(head).angleTo(B.position.clone().sub(head)), ring = off < 0.022;
    if (ring && !this.wasRing) { this.app.audio.chime(784, true); this.grab.buzz(this.bhItem, 0.7, 60); this.ringed = true; }
    if (ring || off > 0.035) this.wasRing = ring;
  }
}
const _c = new THREE.Color(), _night = new THREE.Color('#050a18');
