// js/realms/noos.js — SECRET REALM S1: ヌース理論（ヌーソロジー）を、手と目でたどる
// The ideas are Kohsen Handa's (半田広宣). Each scene keeps apart what is certain mathematics and what is his way of thinking.
// Sources, and how sure each point is: docs/SCIENCE.md
//   ① ψ1・ψ2 ふくらむ球       : 空間を拡げる・縮める。どこまで拡げても「ものの中」
//   ② 奥行きの一点             : 1m から 30m までの玉が、見ている本人には1つに見える
//   ③ ψ3・ψ4 裏返し           : 玉の外と中が入れかわる（4次元の回転を、そのまま計算）
//   ④ ψ5・ψ6 前と後ろ         : 自分の前を回してできる球。後ろは、相手の前の中にある
//   ⑤ ψ7・ψ8 みんなの前       : 一人ずつの前を重ねて、はじめて1つの塔になる
//   ⑥ α・Ω・Φ                 : 前の版の図（本人の文では確かめていない）
import * as THREE from 'three';
import { Label, Grabber, bake, bakeModels, groundGeometry, insideOutMaterial, standAt, clamp, lerp } from '../kit.js';
import { turnInsideOut } from '../physics.js';
import { Overview } from './noosOverview.js';

const SUBS = [
  { id: 'swell', tab: '① ふくらむ球' },
  { id: 'line', tab: '② 奥行きの一点' },
  { id: 'flip', tab: '③ 裏返し' },
  { id: 'front', tab: '④ 前と後ろ' },
  { id: 'all', tab: '⑤ みんなの前' },
  { id: 'old', tab: '⑥ α・Ω・Φ' },
];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SC = V(0, 1.32, -0.75), S0 = 0.075, S1 = 45, D0 = 0.09, D1 = 0.8;   // ① centre, smallest and largest radius, hand travel
const NB = 14;                                                              // ② balls from 1 m to 30 m
const FC = V(0, 1.38, -0.82), FR = 0.42, FYAW = 0.6;                       // ③ the glass ball; the turn goes away from you and a little to the side
const PLATES = 420, PR = 5.5, PARTNER = V(0, 0, -3.4);                      // ④
const TOWER = V(0, 0, -5.4), NP = 8, ORDER = [0, 2, 4, 6, 1, 3, 5, 7];       // ⑤

export class NoosRealm {
  constructor(app) {
    this.app = app;
    this.id = 'noos';
    this.secret = true;
    this.shortLabel = 'S1 ヌース理論';
    this.title = 'SECRET S1 // ヌース理論：見ている自分は、どこにいる？';
    this.group = new THREE.Group();
    this.grab = new Grabber(app);
    this.subIdx = 0;
    this._buildTown();
    this._buildSwell();
    this._buildLine();
    this._buildFlip();
    this._buildFront();
    this._buildAll();
    this.old = new Overview(app);
    this.group.add(this.old.group);
    this.setSub(0, false);
  }

  get sub() { return SUBS[this.subIdx].id; }
  get dockSide() { return this.sub === 'flip'; }

  _apple(size) {
    const g = new THREE.Group(), src = this.app.assets.spawn('apple').getObjectByName('apple');
    if (src) {
      src.position.set(0, 0, 0);
      const b = new THREE.Box3().setFromObject(src), c = b.getCenter(V(0, 0, 0)), s = size / b.getSize(V(0, 0, 0)).x;
      src.scale.multiplyScalar(s); src.position.copy(c).multiplyScalar(-s); g.add(src);
    }
    return g;
  }

  // one town, used by ① and ③
  _buildTown() {
    const a = this.app.assets;
    this.townGeo = bakeModels(a, [
      ['house', -4.2, -5.2, 0.62, 0.5], ['clock_tower', 2.6, -6.4, 0.5, -0.3], ['apple_tree', -1.5, -4.2, 0.8, 0], ['lamp', 1.35, -3.1, 0.75, 0], ['bench', -1.4, -2.6, 0.7, 0.4],
      ['windmill', 8.5, -11, 0.75, -0.6], ['lighthouse', -7, -17, 0.75, 0], ['apple_tree', 4.4, -3.2, 0.9, 1], ['house', 5.6, 3.6, 0.6, -2.2], ['apple_tree', -3.6, 2.6, 0.9, 2], ['lamp', -1.5, 2.4, 0.75, 0], ['house', -7.5, 6.5, 0.62, 2.4], ['apple_tree', 1.6, 4.4, 0.9, 0], ['bench', 2.4, 1.6, 0.7, -1.4],
    ], 1.1);
    const paint = (x, z, c) => {
      const r = Math.hypot(x, z + 0.8);
      if (r < 1.7) return c.set('#cbd5e1'); // the paved ring you stand on
      const path = Math.abs(x) < 0.7 || Math.abs(z + 0.8) < 0.7;
      return c.set(path ? '#b9c2ce' : (Math.floor(x / 1.5) + Math.floor(z / 1.5)) % 2 ? '#5f8f3e' : '#568438');
    };
    this.nearGround = groundGeometry(13, -7, 6, 0.42, paint).translate(0.11, 0, 0.07);
    this.farGround = groundGeometry(72, -36, 36, 2.4, paint).translate(0.37, -0.025, 0.29); // no corner exactly under your eyes
  }

  // ---- ① the ball that swells ----
  _buildSwell() {
    this.swell = new THREE.Group();
    this.group.add(this.swell);
    this.su = { uC: { value: SC.clone() }, uR: { value: S0 } };
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.su);
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vL;\nvoid main() {\n vL = position;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uC; uniform float uR; varying vec3 vL;\nvoid main() {')
        .replace('#include <opaque_fragment>', /* glsl */ `#include <opaque_fragment>
          float dist = length(vL - uC), edge = max(0.012, uR * 0.02);
          float outside = smoothstep(uR - edge * 0.2, uR + edge * 0.2, dist);
          vec3 grey = vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.5, 0.2))) * 0.55 + vec3(0.30, 0.33, 0.38);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, grey, outside * 0.92);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.72, 0.1), 1.0 - smoothstep(0.0, edge, abs(dist - uR)));`);
    };
    for (const g of [this.townGeo, this.nearGround, this.farGround]) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.swell.add(m); }
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        vec3 c = gl_FrontFacing ? vec3(1.0,0.72,0.15) : vec3(1.0,0.86,0.45); gl_FragColor = vec4(c, gl_FrontFacing ? 0.10 + 0.75 * f * f * f : 0.05 + 0.14 * f); }`,
    }));
    this.shell.position.copy(SC); this.shell.renderOrder = 4; this.shell.frustumCulled = false;
    const apple = this._apple(0.085); apple.position.copy(SC);
    this.pull = new THREE.Mesh(new THREE.SphereGeometry(0.035, 24, 16), new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.35 }));
    this.pull.position.copy(SC).add(V(D0 + 0.05, 0, 0));
    this.string = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 8).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#f97316' }));
    this.string.position.copy(SC);
    this.swellLab = new Label('', { cm: 5, color: '#fde68a', bg: 'rgba(8,14,28,0.9)' });
    this.swell.add(this.shell, apple, this.pull, this.string, this.swellLab.mesh);
    this.pullItem = this.grab.add({ obj: this.pull, r: 0.06, on: () => this.sub === 'swell', move: (p) => {
      const d = p.sub(SC), l = clamp(d.length(), D0, D1);
      this.reach = this.reachTo = l; this.pullDir.copy(d.lengthSq() > 1e-6 ? d.normalize() : V(1, 0, 0));
    } });
    this.pullDir = V(1, 0, 0);
  }

  _resetSwell() { this.reach = this.reachTo = D0 + 0.05; this.pullDir.set(1, 0, 0); this.wasIn = false; this.sawIn = false; this.sawTown = false; }
  get ballR() { return S0 * Math.pow(S1 / S0, (this.reach - D0) / (D1 - D0)); }

  _updateSwell(dt, t, input) {
    const s = this._stick(input);
    if (Math.abs(s) > 0.15) this.reachTo = clamp(this.reachTo + s * dt * 0.28, D0, D1);
    this.reach += clamp(this.reachTo - this.reach, -dt * 0.34, dt * 0.34);
    const R = this.ballR;
    this.su.uR.value = R; this.shell.scale.setScalar(R);
    this.pull.position.copy(SC).addScaledVector(this.pullDir, this.reach);
    this.string.scale.y = this.reach; this.string.quaternion.setFromUnitVectors(V(0, 1, 0), this.pullDir);
    const head = this.swell.worldToLocal(input.head.clone()), inside = head.distanceTo(SC) < R;
    if (inside !== this.wasIn) { // the surface goes through you
      this.wasIn = inside; if (inside) this.sawIn = true;
      this.app.audio.realmShift(); input.L.haptic?.(0.8, 120); input.R.haptic?.(0.8, 120);
    }
    if (R > 22) this.sawTown = true;
    this.swellLab.set(R < 1 ? `半径 ${(R * 100).toFixed(0)}cm` : `半径 ${R.toFixed(1)}m`).at(this.pull.position.x, this.pull.position.y + 0.1, this.pull.position.z).face(input.head);
  }

  // ---- ② the point of depth ----
  _buildLine() {
    this.line = new THREE.Group();
    this.group.add(this.line);
    const floor = new THREE.GridHelper(80, 80, '#33507a', '#1c2c47'); floor.position.y = 0.01;
    this.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 22), new THREE.MeshStandardMaterial({ roughness: 0.4 }), NB);
    this.balls.frustumCulled = false;
    this.dist = Array.from({ length: NB }, (_, i) => Math.pow(30, i / (NB - 1)));
    const c = new THREE.Color();
    this.dist.forEach((d, i) => this.balls.setColorAt(i, c.setHSL(0.09 + 0.5 * (i / (NB - 1)), 0.85, 0.55)));
    this.distLab = [0, 5, 9, NB - 1].map((i) => { const l = new Label(`${this.dist[i].toFixed(0)}m`, { cm: 4.5 * this.dist[i], color: '#e2e8f0', bg: 'rgba(8,14,28,0.85)' }); l.i = i; this.line.add(l.mesh); return l; });
    this.you = this.app.assets.spawn('adult'); this.you.rotation.y = Math.PI; // models look towards +z
    this.ruler = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#f97316' }));
    this.rulerLab = new Label('横から見ると 29m', { cm: 90, color: '#fdba74', bg: 'rgba(8,14,28,0.9)' });
    this.youLab = new Label('あなた', { cm: 60, color: '#fde047', bg: 'rgba(8,14,28,0.9)' });
    this.line.add(floor, this.balls, this.you, this.ruler, this.rulerLab.mesh, this.youLab.mesh);
    this.eye = V(0, 1.56, 0);
  }

  _align() { // put every ball on one straight line from the eye, each bigger exactly as it is farther
    this.eye.copy(this.line.worldToLocal(this.app.input.head.clone()));
    const m = new THREE.Matrix4();
    this.dist.forEach((d, i) => { m.makeScale(d * 0.045, d * 0.045, d * 0.045).setPosition(this.eye.x, this.eye.y, this.eye.z - d); this.balls.setMatrixAt(i, m); });
    this.balls.instanceMatrix.needsUpdate = true;
    this.distLab.forEach((l) => l.at(this.eye.x, this.eye.y + this.dist[l.i] * (0.085 + (l.i % 2) * 0.05), this.eye.z - this.dist[l.i]));
    this.ruler.position.set(this.eye.x, this.eye.y - 1.35, this.eye.z - 1); this.ruler.scale.z = 29;
    this.rulerLab.at(this.eye.x, this.eye.y + 3.6, this.eye.z - 15); this.youLab.at(this.eye.x, 2.5, this.eye.z);
    this.you.position.set(this.eye.x, 0, this.eye.z);
  }

  _resetLine() { this.side = false; this.stepped = false; this.sawSide = false; this.settle = 0.35; this.spread = 0; standAt(this.app, this.line, V(0, 0, this.app.xrActive ? 0 : 0.55)); }

  _updateLine(dt, t, input) {
    if (this.settle > 0) { this.settle -= dt; if (this.settle <= 0 || !this.stepped) this._align(); }
    const p = this.line.worldToLocal(input.head.clone());
    const a = Math.atan2(Math.hypot(p.x - this.eye.x, p.y - this.eye.y), Math.max(0.05, 1 + p.z - this.eye.z)); // between the first ball and the last
    this.spread = this.side ? Math.PI / 3 : a;
    if (this.settle <= 0 && !this.side && a > 0.12) this.stepped = true;
    const show = this.side || a > 0.07;
    this.distLab.forEach((l) => { l.mesh.visible = show; l.face(input.head); });
    this.you.visible = this.ruler.visible = this.rulerLab.mesh.visible = this.youLab.mesh.visible = this.side;
    if (this.side) { this.rulerLab.face(input.head); this.youLab.face(input.head); }
  }

  // ---- ③ inside out ----
  _buildFlip() {
    this.flip = new THREE.Group();
    this.group.add(this.flip);
    const uni = (tone) => ({ uC: { value: FC.clone() }, uR: { value: FR }, uTurn: { value: 0 }, uYaw: { value: FYAW }, uTone: { value: new THREE.Color(...tone) } });
    this.uOut = uni([0.8, 0.95, 1.25]); this.uIn = uni([1.5, 1.12, 0.5]);
    this.copies = [this.uOut, this.uIn].map((u) => {
      const g = new THREE.Group(), mat = insideOutMaterial(u, { basic: false });
      for (const geo of [this.townGeo, this.nearGround, this.farGround]) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; g.add(m); }
      this.flip.add(g);
      return g;
    });
    const sg = new THREE.SphereGeometry(FR * 1.003, 96, 64).toNonIndexed(), n = sg.attributes.position.count, c = new Float32Array(n * 3).fill(1);
    sg.translate(FC.x, FC.y, FC.z); sg.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.uSkin = { ...uni([0.55, 0.8, 1]), uTurn: this.uOut.uTurn };
    this.skin = new THREE.Mesh(sg, insideOutMaterial(this.uSkin, { basic: true, opacity: 0.14, grid: true }));
    this.skin.frustumCulled = false; this.skin.renderOrder = 6;
    this.backdrop = new THREE.Mesh(new THREE.SphereGeometry(FR * 0.97, 64, 40), new THREE.MeshBasicMaterial({ color: '#0b1a33', side: THREE.BackSide, fog: false }));
    this.backdrop.position.copy(FC);
    this.flip.add(this.skin, this.backdrop);
    // a ball to hold, and its other self; your head, and its other self
    const ball = (r, col) => new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, emissive: col, emissiveIntensity: 0.35 }));
    this.orb = ball(0.045, '#f97316'); this.orbTwin = ball(0.045, '#f97316');
    this.selfTwin = new THREE.Group();
    const hd = ball(0.11, '#fde047'); this.selfTwin.add(hd);
    for (const x of [-0.04, 0.04]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: '#0f172a' })); e.position.set(x, 0.02, -0.1); this.selfTwin.add(e); }
    this.twinLab = new Label('あなた', { cm: 2.2, color: '#fde047', bg: 'rgba(8,14,28,0.85)' });
    this.flip.add(this.orb, this.orbTwin, this.selfTwin, this.twinLab.mesh);
    this.orbItem = this.grab.add({ obj: this.orb, r: 0.07, on: () => this.sub === 'flip', move: (p) => {
      const d = p.clone().sub(FC), l = d.length();
      if (l < FR + 0.05) d.setLength(FR + 0.05);
      this.orb.position.copy(FC).add(d); this.orbMoved = true;
    } });
  }

  _resetFlip() { this.turn = this.turnTo = 0; this.orb.position.set(0.52, 1.3, -0.52); this.orbMoved = false; this.turned = false; this.sawWall = false; }

  _twin(obj, p, size = 1) { // the same place on the other side of the surface
    const up = V(0, 1, 0), d = p.clone().sub(FC).applyAxisAngle(up, -FYAW), q = turnInsideOut([d.x, d.y, d.z], FR, Math.PI);
    obj.position.set(...q).applyAxisAngle(up, FYAW).add(FC);
    obj.scale.setScalar(clamp((FR * FR) / d.lengthSq(), 0.02, 1) * size);
  }

  _updateFlip(dt, t, input) {
    const s = this._stick(input);
    if (Math.abs(s) > 0.15) this.turnTo = clamp(this.turnTo + s * dt * 0.22, 0, 1);
    const was = this.turn;
    this.turn += clamp(this.turnTo - this.turn, -dt * 0.16, dt * 0.16);
    const k = this.turn, th = k * Math.PI;
    this.uOut.uTurn.value = th; this.uIn.uTurn.value = th + Math.PI;
    if ((was - 0.5) * (k - 0.5) <= 0 && was !== k) { this.sawWall = true; this.app.audio.chime(392, true); input.L.haptic?.(0.6, 90); input.R.haptic?.(0.6, 90); }
    if (k === 1 && was < 1) { this.turned = true; this.app.audio.chime(660, true); }
    this.app.audio.wind?.(Math.abs(this.turn - was) > 1e-5 ? 0.35 : 0);
    const rest = k < 0.004 || k > 0.996;
    this.backdrop.visible = rest;
    this.app.env.state.floorVisible = !rest; // something level to hold on to while everything turns
    this.orbTwin.visible = this.selfTwin.visible = this.twinLab.mesh.visible = rest;
    this._twin(this.orbTwin, this.orb.position);
    const head = this.flip.worldToLocal(input.head.clone());
    this._twin(this.selfTwin, head, 1.6);
    this.twinLab.at(this.selfTwin.position.x, this.selfTwin.position.y + 0.035, this.selfTwin.position.z).face(input.head);
  }

  // ---- ④ front and behind ----
  _buildFront() {
    const a = this.app.assets;
    this.front = new THREE.Group();
    this.group.add(this.front);
    this.plate = [];
    for (let i = 0; i < PLATES * 2.4; i++) {
      const y = 1 - (2 * (i + 0.5)) / (PLATES * 2.4), r = Math.sqrt(1 - y * y), an = i * 2.399963;
      if (y > -0.2 && y < 0.56) this.plate.push({ d: V(Math.cos(an) * r, y, Math.sin(an) * r), mine: 0, theirs: 0, k: -1 });
    }
    this.plates = new THREE.InstancedMesh(new THREE.CircleGeometry(0.2, 6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, transparent: true, opacity: 0.88 }), this.plate.length);
    this.plates.frustumCulled = false;
    this.front.add(this.plates);
    const o = new THREE.Object3D(), c = new THREE.Color('#334155');
    this.plate.forEach((p, i) => { o.position.copy(p.d).multiplyScalar(PR).add(V(0, 1.5, 0)); o.lookAt(0, 1.5, 0); o.scale.setScalar(0.35); o.updateMatrix(); p.m = o.matrix.clone(); this.plates.setMatrixAt(i, o.matrix); this.plates.setColorAt(i, c); });
    this.partner = a.spawnAnimated('elder', 'Idle', 0.3); this.partner.root.position.copy(PARTNER);
    this.self = a.spawnAnimated('adult', 'Idle', 0); this.self.root.rotation.y = Math.PI;
    this.fox = a.spawnAnimated('fox', 'Idle', 0);
    this.partnerLab = new Label('相手', { cm: 13, color: '#7dd3fc', bg: 'rgba(8,14,28,0.9)' }).at(PARTNER.x, 1.95, PARTNER.z);
    this.selfLab = new Label('さっきのあなた', { cm: 12, color: '#fde047', bg: 'rgba(8,14,28,0.9)' }).at(0, 2.05, 0);
    this.foxLab = new Label('ずっと、うしろにいた', { cm: 13, color: '#fdba74', bg: 'rgba(8,14,28,0.9)' });
    this.front.add(this.partner.root, this.self.root, this.fox.root, this.partnerLab.mesh, this.selfLab.mesh, this.foxLab.mesh);
  }

  _resetFront() {
    this.swapped = false; this.sawSwap = false; this.foxYaw = null;
    for (const p of this.plate) { p.mine = p.theirs = 0; p.k = -1; }
    this.cover = 0; this.coverTheirs = 0;
    standAt(this.app, this.front, V(0, 0, 0));
  }

  _swap(on) {
    this.swapped = on; if (on) this.sawSwap = true;
    this.app.faceFront(); if (!this.app.xrActive) this.app.input.pitch = -0.04;
    standAt(this.app, this.front, on ? PARTNER : V(0, 0, 0), on ? Math.PI : 0);
    this.app.env.triggerTransition(); this.app.audio.realmShift();
  }

  _updateFront(dt, t, input) {
    const q = this.front.getWorldQuaternion(new THREE.Quaternion()).invert();
    const gaze = V(0, 0, -1).applyQuaternion(input.headQuat).applyQuaternion(q), head = this.front.worldToLocal(input.head.clone());
    const cos = Math.cos(this.app.xrActive ? 0.5 : 0.62), c = new THREE.Color(), m = new THREE.Matrix4(), sc = V(0, 0, 0), dir = V(0, 0, 0);
    let mine = 0, theirs = 0, fresh = 0;
    this.plate.forEach((p, i) => {
      dir.copy(p.d).multiplyScalar(PR); dir.y += 1.5; dir.sub(head).normalize();
      if (dir.dot(gaze) > cos) { if (this.swapped) p.theirs = Math.min(1, p.theirs + dt * 2.5); else { if (p.mine === 0) fresh++; p.mine = Math.min(1, p.mine + dt * 2.5); } }
      if (p.mine > 0.5) mine++; if (p.theirs > 0.5) theirs++;
      const k = p.mine + p.theirs * 2;
      if (Math.abs(k - p.k) < 0.004) return;
      p.k = k;
      c.set('#334155').lerp(_gold, p.mine); if (p.theirs > 0) c.lerp(p.mine > 0.5 ? _both : _blue, p.theirs);
      this.plates.setColorAt(i, c);
      this.plates.setMatrixAt(i, m.copy(p.m).scale(sc.setScalar(1 + Math.max(p.mine, p.theirs) * 1.5)));
      this.plates.instanceMatrix.needsUpdate = true; this.plates.instanceColor.needsUpdate = true;
    });
    const was = this.cover;
    this.cover = mine / this.plate.length; this.coverTheirs = theirs / this.plate.length;
    if (fresh) this.app.audio.clockTick(0.25);
    if (was < 0.85 && this.cover >= 0.85) this.app.audio.chime(660, true);

    // the fox: always behind you, and gone if you turn on it
    const F = this.fox, back = Math.atan2(gaze.x, gaze.z); // yaw of "behind"
    this.partner.root.visible = this.partnerLab.mesh.visible = !this.swapped;
    this.self.root.visible = this.selfLab.mesh.visible = this.foxLab.mesh.visible = this.swapped;
    this.partner.mixer?.update(dt); this.self.mixer?.update(dt); F.mixer?.update(dt);
    if (this.swapped) {
      F.root.visible = true; F.root.position.set(-0.75, 0, 0.75); F.root.rotation.y = Math.PI + 0.5; F.play('Idle');
      this.foxLab.at(-1.35, 1.25, 0.75).face(input.head); this.selfLab.face(input.head);
      return;
    }
    this.partnerLab.face(input.head);
    this.foxYaw ??= back - Math.PI;
    const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
    const want = back + Math.PI, diff = wrap(want - this.foxYaw); // direction from you to the fox
    let step = clamp(diff, -dt * 5, dt * 5);
    if (Math.abs(diff) > 1.35) step = diff; // about to be seen: already gone
    this.foxYaw += step;
    F.root.position.set(head.x - Math.sin(this.foxYaw) * -1.7, 0, head.z - Math.cos(this.foxYaw) * -1.7);
    F.root.rotation.y = this.foxYaw + Math.PI;
    F.play(Math.abs(diff) > 0.12 ? 'Run' : 'Idle');
    if (Math.abs(diff) > 0.12) { this.steps = (this.steps || 0) - dt; if (this.steps <= 0) { this.steps = 0.16; this.app.audio.click(140 + Math.random() * 40); } }
  }

  // ---- ⑤ everyone's front ----
  _buildAll() {
    const a = this.app.assets;
    this.all = new THREE.Group();
    this.group.add(this.all);
    const src = a.spawn('clock_tower'), root = new THREE.Group(); src.scale.setScalar(0.36); root.add(src);
    const geo = bake(root, 60), n = geo.attributes.position.count, p = geo.attributes.position, nn = geo.attributes.normal, col = geo.attributes.color;
    this.base = col.array.slice();
    const c4 = new Float32Array(n * 4);
    geo.setAttribute('color', new THREE.BufferAttribute(c4, 4));
    this.tower = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, flatShading: true, side: THREE.DoubleSide }));
    this.tower.position.copy(TOWER); this.tower.frustumCulled = false;
    this.all.add(this.tower);
    this.ghost = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: '#64748b', transparent: true, opacity: 0.55 }));
    this.ghost.position.copy(TOWER); this.all.add(this.ghost);
    this.people = []; this.NT = n / 3; this.shown = new Float32Array(this.NT);
    const kinds = ['adult', 'child', 'elder', 'adult', 'elder', 'child', 'adult', 'elder'];
    for (let i = 0; i < NP; i++) {
      const an = (i / NP) * Math.PI * 2, pos = V(Math.sin(an) * 5.4, 0, Math.cos(an) * 5.4).add(TOWER);
      const m = a.spawnAnimated(kinds[i], 'Idle', i * 0.37); m.root.position.copy(pos); m.root.rotation.y = an + Math.PI;
      const eye = kinds[i] === 'child' ? 1.05 : 1.58, tint = new THREE.Color().setHSL(i / NP, 0.75, 0.6);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 4.7, 28, 1, true).translate(0, -2.35, 0).rotateX(Math.PI / 2 * 1), new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      cone.position.set(pos.x, eye, pos.z); cone.rotation.y = an; cone.renderOrder = 3; // opens from the eyes towards the tower
      const sees = []; // which faces of the tower are in front of this person
      const e = V(pos.x - TOWER.x, eye + 0.4, pos.z - TOWER.z), v = V(0, 0, 0), nv = V(0, 0, 0);
      for (let k = 0; k < this.NT; k++) {
        v.set((p.getX(k * 3) + p.getX(k * 3 + 1) + p.getX(k * 3 + 2)) / 3, (p.getY(k * 3) + p.getY(k * 3 + 1) + p.getY(k * 3 + 2)) / 3, (p.getZ(k * 3) + p.getZ(k * 3 + 1) + p.getZ(k * 3 + 2)) / 3);
        nv.set(nn.getX(k * 3), nn.getY(k * 3), nn.getZ(k * 3));
        if (nv.dot(v.sub(e).normalize()) < -0.62) sees.push(k);
      }
      this.all.add(m.root, cone);
      const P = { i, pos, yaw: an, m, cone, sees, seen: false };
      const mark = new THREE.Object3D(); mark.position.set(pos.x, 1.1, pos.z); this.all.add(mark);
      this.grab.add({ obj: mark, r: 0.42, hint: false, on: () => this.sub === 'all' && this.at !== i, start: () => { this.hopNext = i; }, move() {} });
      this.people.push(P);
    }
    const reach = new Set(this.people.flatMap((q) => q.sees)); this.reachable = reach.size;
    this.allLab = new Label('', { cm: 5.2, color: '#fde047', bg: 'rgba(8,14,28,0.9)' });
    // a small copy to look at from every side: this is what everyone has built so far
    this.mini = new THREE.Group();
    const m1 = new THREE.Mesh(geo, this.tower.material), m2 = new THREE.LineSegments(this.ghost.geometry, this.ghost.material);
    m1.frustumCulled = m2.frustumCulled = false; this.mini.add(m1, m2); this.mini.scale.setScalar(0.11);
    this.group.add(this.mini, this.allLab.mesh);
  }

  _resetAll() { this.people.forEach((p) => { p.seen = false; }); this.shown.fill(0); this.faces = new Set(); this.hopNext = null; this.hops = 0; this.sawCentre = false; this._hop(0, false); }

  _hop(i, sound = true) {
    this.at = i;
    if (i < 0) { standAt(this.app, this.all, V(TOWER.x, 0.35, TOWER.z), 0); this.sawCentre = true; }
    else { const p = this.people[i]; if (!p.seen) { p.seen = true; p.sees.forEach((k) => this.faces.add(k)); } standAt(this.app, this.all, p.pos, p.yaw); this.hops++; }
    this.done = this.faces.size / this.reachable;
    if (!this.app.xrActive) this.app.input.pitch = i < 0 ? -0.05 : 0.1;
    if (sound) { this.app.faceFront(); this.app.env.triggerTransition(); this.app.audio.chime(i < 0 ? 784 : 392 + this.hops * 40, true); }
  }

  _updateAll(dt, t, input) {
    if (this.hopNext != null) { this._hop(this.hopNext); this.hopNext = null; }
    const c = this.tower.geometry.attributes.color, b = this.base;
    let dirty = !this.painted; this.painted = true;
    for (let k = 0; k < this.NT; k++) {
      const goal = this.faces.has(k) ? 1 : 0;
      if (this.shown[k] === goal && !dirty) continue;
      this.shown[k] += clamp(goal - this.shown[k], -dt * 2, dt * 0.8);
      const s = this.shown[k];
      for (let j = 0; j < 3; j++) { const q = k * 3 + j; c.setXYZW(q, lerp(0.35, b[q * 3], s), lerp(0.42, b[q * 3 + 1], s), lerp(0.55, b[q * 3 + 2], s), lerp(0.06, 1, s)); }
      c.needsUpdate = true;
    }
    this.tower.visible = this.ghost.visible = this.at >= 0;
    this.people.forEach((p) => { p.m.mixer?.update(dt); p.m.root.visible = p.i !== this.at; p.cone.visible = p.seen && p.i !== this.at; });
    const tall = !this.app.xrActive && this.app.camera.aspect < 1;
    this.mini.position.set(tall ? 0.3 : 0.72, 1.2, -1.05); this.mini.rotation.y = t * 0.7;
    this.allLab.set(`みんなで作った塔\n${Math.round(this.done * 100)}%`).at(this.mini.position.x, 1.84, -1.05).face(input.head);
  }

  // ---- common ----
  setSub(idx, sound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = this.sub, st = this.app.env.state;
    this.app.faceFront();
    this.swell.visible = id === 'swell'; this.line.visible = id === 'line'; this.flip.visible = id === 'flip';
    this.front.visible = id === 'front'; this.all.visible = id === 'all'; this.old.group.visible = id === 'old';
    this.mini.visible = this.allLab.mesh.visible = id === 'all';
    st.floorVisible = id === 'front' || id === 'all' || id === 'old';
    st.darkTarget = { swell: 0, line: 0.93, flip: 0.72, front: 0.8, all: 0.62, old: 0.9 }[id];
    this.app.audio.wind?.(0);
    if (!this.app.xrActive) { this.app.camPos.set(0, 1.56, 0.55); this.app.input.pitch = { swell: -0.06, line: 0, flip: -0.1, front: -0.02, all: 0.16, old: 0 }[id]; }
    if (id === 'swell') this._resetSwell(); else if (id === 'line') this._resetLine(); else if (id === 'flip') this._resetFlip();
    else if (id === 'front') this._resetFront(); else if (id === 'all') { this.painted = false; this._resetAll(); } else { this.k = this.kTo = 0; }
    if (sound) this.app.audio.chime(440 + this.subIdx * 55, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 108, cutoff: 260, shimmer: 0.25, shimmerFreq: 528 });
    this.setSub(this.subIdx, false);
  }

  exit() { const s = this.app.env.state; s.darkTarget = 0; s.floorVisible = true; this.app.audio.wind?.(0); }

  setSlider(v) {
    v = clamp(v, 0, 1);
    if (this.sub === 'swell') this.reachTo = lerp(D0, D1, v);
    else if (this.sub === 'line') { if (!this.app.xrActive) this.app.camPos.x = lerp(-1.4, 1.4, v); }
    else if (this.sub === 'flip') this.turnTo = v;
    else if (this.sub === 'old') this.kTo = v;
  }

  onAction(id) {
    if (id.startsWith('sub:')) { const i = SUBS.findIndex((s) => s.id === id.slice(4)); if (i >= 0) this.setSub(i); return; }
    const au = this.app.audio;
    if (id === 'act:next') this.setSub(this.subIdx + 1);
    else if (id === 'act:grow') { this.reachTo = this.reachTo > 0.6 ? D0 : D1; au.click(560); }
    else if (id === 'act:align') { if (!this.app.xrActive) this.app.camPos.set(0, 1.56, 0.55); this.side = false; standAt(this.app, this.line, V(0, 0, this.app.xrActive ? 0 : 0.55)); this.settle = 0.1; this.stepped = false; au.chime(520, true); }
    else if (id === 'act:step') { this.app.camPos.x = this.app.camPos.x > 0.4 ? 0 : 0.9; au.click(520); }
    else if (id === 'act:side') { this.side = !this.side; if (this.side) this.sawSide = true; standAt(this.app, this.line, this.side ? V(-19, 0, -14.5) : V(0, 0, this.app.xrActive ? 0 : 0.55), this.side ? -Math.PI / 2 : 0); if (!this.app.xrActive) this.app.camPos.x = 0; this.app.env.triggerTransition(); au.realmShift(); }
    else if (id === 'act:turn') { this.turnTo = this.turnTo > 0.5 ? 0 : 1; au.chime(440, true); }
    else if (id === 'act:swap') this._swap(!this.swapped);
    else if (id === 'act:hop') { const i = ORDER.find((k) => !this.people[k].seen) ?? (Math.max(0, this.at) + 1) % NP; this._hop(i); }
    else if (id === 'act:centre') this._hop(this.at < 0 ? 0 : -1);
    else if (id.startsWith('act:old:')) { this.old.show(id.slice(8)); this.k = 0; this.kTo = 1; au.chime(500, true); }
  }

  getUIState() {
    const id = this.sub, vr = this.app.xrActive;
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));
    const next = (label) => ({ id: 'act:next', label });

    if (id === 'swell') {
      const R = this.ballR;
      return {
        task: !this.sawIn ? (vr ? 'オレンジの玉をにぎって、りんごから離すように引く' : 'オレンジの玉を、りんごから離すようにドラッグする') : !this.sawTown ? 'もっと引いて、街をまるごと包む' : '玉をりんごに近づけて、もとの大きさまで縮める',
        headline: R > 22 ? '街をまるごと包みました。でも、大きくなっただけ。どこまで拡げても、見ている自分は出てきません。'
          : this.wasIn ? '球の表面が、あなたの体を通りぬけました。今はあなたも、りんごと同じ球の中です。'
          : '光る球は、りんごを包む空間です。手で引くと拡がり、近づけると縮みます。',
        detail: { mark: 'noos', text: 'ヌース理論では、空間を拡げる意識をψ1、縮める意識をψ2とよび、合わせて「点球」といいます。りんごから街、宇宙まで、大きさの目もりの上を行き来する見方です。\n半田広宣さんは、これを「ものの内部」の意識だと説明しています。宇宙の果てまで拡げても、りんごの中を大きくしたのと同じ、というわけです。では、見ている自分はどこにいるのか。それが次の②です。\n（球の大きさは、手を同じだけ動かすと同じ倍率で変わります）' },
        subTabs, slider: { label: '縮める ↔ 拡げる', value: clamp((this.reach - D0) / (D1 - D0), 0, 1), readout: R < 1 ? `${(R * 100).toFixed(0)}cm` : `${R.toFixed(1)}m` },
        actions: [{ id: 'act:grow', label: this.reachTo > 0.6 ? '縮める' : '拡げる', hot: !this.sawTown }, next('次へ：奥行き ▶')],
      };
    }

    if (id === 'line') {
      return {
        task: this.side ? '「自分の目に戻る」を押して、見くらべる' : !this.stepped ? (vr ? 'まず片目をつぶって見る。それから、横へ1歩動く' : '横へ動く（つまみ、または A・D キー）') : !this.sawSide ? '「横にいる人の目で見る」を押す' : 'もう一度、玉が1つに重なる場所をさがす',
        headline: this.side ? '横にいる人の目です。同じ奥行きが、29mの「幅」に見えます。長さとして測れるのは、いつも横から見た奥行きです。'
          : this.spread > 0.07 ? '1つだと思った玉は、1mから30mまで14個。横へずれた分だけ、奥行きが幅に変わって見えてきます。'
          : '玉は1つに見えます。でも、ここには14個ならんでいます。見ている本人には、奥行きは一点につぶれています。',
        detail: { mark: 'noos', text: '遠い玉ほど、距離に比例して大きくしてあります。まっすぐ重なると1つに見えるのは、確かな数学です。\n半田さんは、奥行きは一点につぶれているのに、私たちは横から見た「幅」と同じものだと思いこんでいる、と書いています。だれかの奥行きは、横の人には幅に見える。でも本人の奥行きには、長さがありません。\nヌース理論は、この長さのない奥行きの側に「見ている自分」がいると考えます。ここからψ3が始まります。' },
        subTabs, slider: vr || this.side ? null : { label: '左 ↔ 右へ動く', value: clamp((this.app.camPos.x + 1.4) / 2.8, 0, 1), readout: `玉のずれ ${(this.spread * 57.3).toFixed(0)}°` },
        actions: [
          ...(this.side ? [] : vr ? [{ id: 'act:align', label: 'ここから一列にする' }] : [{ id: 'act:step', label: this.app.camPos.x > 0.4 ? 'もとの場所へ' : '横へ1歩', hot: !this.stepped }]),
          { id: 'act:side', label: this.side ? '自分の目に戻る' : '横にいる人の目で見る', hot: this.stepped && !this.sawSide, active: this.side }, next('次へ：裏返し ▶'),
        ],
      };
    }

    if (id === 'flip') {
      const k = this.turn, mid = k > 0.42 && k < 0.58;
      return {
        task: !this.orbMoved ? (vr ? 'オレンジの玉を持って、ガラス玉の向こう側へ手をまわす' : 'オレンジの玉をドラッグして、近づけたり離したりする') : !this.turned ? '「裏返す」を押す（途中で止めるなら、つまみ）' : 'つまみを真ん中にして、表面がまっ平らになる所をさがす',
        headline: mid ? 'ちょうど半分。玉の表面が、まっ平らな壁になりました。青い街は壁の向こう、金色の街はあなたの側です。'
          : k > 0.996 ? '裏返りました。玉の中にあった金色の街が、あなたを包んでいます。青い街は、玉の中です。'
          : k > 0.004 ? '玉の外が中へ、中が外へ。切ったり破いたりせずに、空間ごと入れかわっていきます。'
          : 'ガラス玉の中の金色の街は、外の青い街と同じものです。遠い所ほど小さく、無限の遠くは玉の中心の一点です。',
        detail: { mark: 'noos', text: '半田さんは、ψ3とψ4を「対象の背後と手前を、それぞれ半径に持つ、互いに反転した2つの球空間」と書いています。ものの背後の空間は、手前の空間の中に、小さく縮められて入りこんでいる、とも。見ている自分は、体の側ではなく、ものの向こう側の空間にいると考えます。\nここの裏返し方は、確かな数学です。空間を4次元の球の表面に写し、半回転させて戻しています（中心からの距離 × 玉の中での距離 ＝ いつも半径の2乗）。\nこの計算とψ3・ψ4を重ねて見せたのは、この作品の工夫です。' },
        subTabs, slider: { label: 'もと ↔ 裏返し', value: this.turnTo, readout: `${Math.round(k * 180)}°` },
        actions: [{ id: 'act:turn', label: this.turnTo > 0.5 ? 'もとに戻す' : '裏返す', hot: !this.turned }, next('次へ：前と後ろ ▶')],
      };
    }

    if (id === 'front') {
      const pc = Math.round(this.cover * 100);
      return {
        task: this.swapped ? '「自分の目に戻る」を押して、うしろを気にしながら回ってみる' : this.cover < 0.85 ? (vr ? 'その場でぐるりと一周して、まわりを全部見る' : '画面をドラッグ（または ← →）して、一周見まわす') : '「相手の目で見る」を押す',
        headline: this.swapped ? '相手の目です。あなたのうしろには、ずっときつねがいました。あなたの「うしろ」は、相手の「前」の中にあります。'
          : this.cover < 0.85 ? '目の前に来た板が、金色に光ります。あなたの「前」が通った跡です。'
          : '一周しました。「前」だけで、球が1つできています。でも、今うしろにあるものは、いつも見えません。足音がしませんか。',
        detail: { mark: 'noos', text: 'ヌース理論の学習記録では、「前」の方向をぐるりと回してできる球空間がψ5（自己）、「うしろ」の方向のほうがψ6（他者）と整理されています。\n半田さんは、前は「見えている世界」、うしろは「見えない世界」で、自分と相手では、この2つがたがいに入れかわっていると書いています。鏡や写真で見る自分のうしろも、だれかの前から見た姿です。\nきつねは、あなたが向きを変えるたびに、見えない側へ走っています。' },
        subTabs, slider: null,
        actions: [{ id: 'act:swap', label: this.swapped ? '自分の目に戻る' : '相手の目で見る', hot: this.cover >= 0.85 && !this.sawSwap, active: this.swapped }, { id: 'noop', label: `できた球 ${pc}%` }, next('次へ：みんなの前 ▶')],
      };
    }

    if (id === 'all') {
      const left = this.people.filter((p) => !p.seen).length;
      return {
        task: this.at < 0 ? 'その場で一周見まわす' : this.done < 0.995 ? (vr ? '「次の人の目へ」を押す（人を指してトリガーでも移れます）' : '「次の人の目へ」を押す（人をクリックしても移れます）') : '「塔の場所に立つ」を押す',
        headline: this.at < 0 ? '8人の「前」が、ここに集まっています。だれの前でもあり、だれか一人の前ではない場所です。'
          : this.done < 0.995 ? `見えた面だけが、本物の塔になります。今 ${Math.round(this.done * 100)}%。一人の前だけでは、塔は完成しません。`
          : '全部の面がそろいました。私たちが「1つの塔がある」と思う時、見えていない面は、ほかの人の前から借りています。',
        detail: { mark: 'noos', text: 'ψ7・ψ8は、ヌース理論の学習記録では「人間無数の外部に広がる空間」と書かれています。自分と相手の2人だけでなく、数えきれない人の前とうしろが重なってできる、みんなの空間です。\nこの場面は、その考えを8人と1つの塔で形にした、この作品の工夫です。半田さん本人の図ではありません。\n1つの面が見えるかどうかは、面の向きと目の位置から計算しています。' },
        subTabs, slider: null,
        actions: [{ id: 'act:hop', label: left ? `次の人の目へ（あと${left}人）` : '次の人の目へ', hot: this.done < 0.995 }, { id: 'act:centre', label: this.at < 0 ? '輪の中へ戻る' : '塔の場所に立つ', hot: this.done >= 0.995 && !this.sawCentre, active: this.at < 0 }, next('次へ：α・Ω・Φ ▶')],
      };
    }

    const o = this.old.id;
    return {
      task: '3つの図を、つまみで開いて見る',
      headline: { alpha: 'α：空間が生まれる前の動き。2つの向きがつり合い、まわり、ふくらんだり縮んだりします。', omega: 'Ω：街、地球、太陽系、銀河。小さなものが、大きなものの中に入れ子になっています。', phi: 'Φ：全体が、息をするように、開いては閉じます。' }[o],
      detail: { mark: 'model', text: 'この3枚は、前の版からある図です。名前はヌース理論のものですが、形や動きは自由に描いたもので、半田さん本人の文では確かめられていません。雰囲気をつかむための絵として見てください。' },
      subTabs, slider: { label: '閉じる ↔ 開く', value: this.kTo, readout: `${Math.round(this.k * 100)}%` },
      actions: [{ id: 'act:old:alpha', label: 'α', active: o === 'alpha' }, { id: 'act:old:omega', label: 'Ω', active: o === 'omega' }, { id: 'act:old:phi', label: 'Φ', active: o === 'phi' }, next('最初へ ▶')],
    };
  }

  _stick(input) { return (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0); }

  update(dt, t, input) {
    this.grab.update(dt, t, input);
    const id = this.sub;
    if (id === 'swell') this._updateSwell(dt, t, input);
    else if (id === 'line') this._updateLine(dt, t, input);
    else if (id === 'flip') this._updateFlip(dt, t, input);
    else if (id === 'front') this._updateFront(dt, t, input);
    else if (id === 'all') this._updateAll(dt, t, input);
    else {
      const s = this._stick(input);
      if (Math.abs(s) > 0.15) this.kTo = clamp(this.kTo + s * dt * 0.5, 0, 1);
      this.k = lerp(this.k, this.kTo, Math.min(1, dt * 1.6));
      this.old.update(dt, t, this.k);
    }
  }
}
const _gold = new THREE.Color('#fbbf24'), _blue = new THREE.Color('#38bdf8'), _both = new THREE.Color('#f0fdf4');
