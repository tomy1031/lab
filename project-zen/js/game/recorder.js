// js/game/recorder.js — remembers the bout in game time (30 Hz) and shows it again two ways:
//   rewind  : life-size, backwards, when you are hit — the world runs back to where the scene began
//   diorama : a miniature on the air in front of you at true speed — what you did in frozen moments, seen as one flow
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { JOINTS } from './figure.js';

const J = Object.fromEntries(JOINTS.map((n, i) => [n, i]));
const BONES = [['chest', 'pelvis', 0.125], ['shL', 'elL', 0.045], ['elL', 'haL', 0.04], ['shR', 'elR', 0.045], ['elR', 'haR', 0.04], ['pelvis', 'knL', 0.06], ['knL', 'ftL', 0.045], ['pelvis', 'knR', 0.06], ['knR', 'ftR', 0.045]];
const N = JOINTS.length * 3, HZ = 30;
const Y = new THREE.Vector3(0, 1, 0);

export class Recorder {
  constructor(scene) {
    this.frames = []; this.acc = 0;
    this.group = new THREE.Group(); scene.add(this.group); this.group.visible = false;
    this.max = 160;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.25, flatShading: true, envMapIntensity: 0.8 });
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 1), mat, this.max);
    this.mesh.frustumCulled = false; this.group.add(this.mesh);
    for (let i = 0; i < this.max; i++) this.mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    this.plate = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.4, 0.18, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, flatShading: true })); this.plate.position.y = -0.1;
    this.group.add(this.plate);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._s = new THREE.Vector3(); this._d = new THREE.Vector3(); this._mid = new THREE.Vector3();
    this.cFoe = new THREE.Color(COLORS.glass); this.cMe = new THREE.Color(COLORS.ai); this.cShu = new THREE.Color(COLORS.shu); this.cBack = new THREE.Color(COLORS.gold);
  }
  clear() { this.frames = []; this.acc = 0; }
  mark() { this.from = this.frames.length; }

  // gdt: game time
  capture(gdt, game) {
    this.acc += gdt; if (this.acc < 1 / HZ) return; this.acc %= 1 / HZ;
    if (this.frames.length > 30 * 150) return;
    const foes = game.foes.filter((f) => f.solid), a = new Float32Array(9 + foes.length * N); let o = 0;
    for (const p of [game.head.pos, game.hands[0].disp, game.hands[1].disp]) { a[o++] = p.x; a[o++] = p.y; a[o++] = p.z; }
    for (const f of foes) o = f.joints(a, o);
    const ns = new Float32Array(game.needles.length * 7); o = 0;
    for (const n of game.needles) { ns.set([n.pos.x, n.pos.y, n.pos.z, n.dir.x, n.dir.y, n.dir.z, n.owner === 'player' ? 1 : 0], o); o += 7; }
    this.frames.push({ a, ns });
  }
  bone(i, a, b, r, c) {
    this._d.subVectors(b, a); const L = this._d.length() || 1e-3; this._q.setFromUnitVectors(Y, this._d.divideScalar(L));
    this._m.compose(this._mid.copy(a).add(b).multiplyScalar(0.5), this._q, this._s.set(r, L * 0.56, r));
    this.mesh.setMatrixAt(i, this._m); this.mesh.setColorAt(i, c); return i + 1;
  }
  draw(frame, me = true) {
    let i = 0; const A = this._a, B = this._b, { a, ns } = frame;
    if (me) {
      A.fromArray(a, 0); i = this.bone(i, B.copy(A).setY(A.y - 0.11), A.clone().setY(A.y + 0.12), 0.1, this.cMe);
      const chest = new THREE.Vector3(A.x, A.y - 0.25, A.z), hip = new THREE.Vector3(A.x * 0.8, 0.85, A.z * 0.8);
      i = this.bone(i, chest, hip, 0.15, this.cMe);
      i = this.bone(i, hip, B.set(A.x - 0.14, 0.05, A.z * 0.6), 0.065, this.cMe); i = this.bone(i, hip, B.set(A.x + 0.14, 0.05, A.z * 0.6), 0.065, this.cMe);
      for (const k of [3, 6]) i = this.bone(i, chest, B.fromArray(a, k), 0.045, this.cMe);
    }
    for (let o = 9; o + N <= a.length && i < this.max - 30; o += N) {
      const p = (n, v) => v.fromArray(a, o + J[n] * 3);
      p('head', A); i = this.bone(i, B.copy(A).setY(A.y - 0.12), A.clone().setY(A.y + 0.12), 0.095, this.cFoe);
      for (const [f, t, r] of BONES) i = this.bone(i, p(f, A), p(t, B), r, this.cFoe);
    }
    for (let o = 0; o < ns.length && i < this.max; o += 7) { A.fromArray(ns, o); B.fromArray(ns, o + 3).multiplyScalar(-0.35).add(A); i = this.bone(i, A, B, 0.025, ns[o + 6] ? this.cBack : this.cShu); }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }

  startRewind() { this.mode = 'rewind'; this.t = 0; this.hi = this.frames.length; this.lo = this.from || 0; this.dur = Math.min(1.5, 0.5 + (this.hi - this.lo) / HZ * 0.12); this.group.position.set(0, 0, 0); this.group.scale.setScalar(1); this.group.rotation.set(0, 0, 0); this.plate.visible = false; this.group.visible = this.hi > this.lo; }
  // returns true when the start is reached
  rewind(dt) {
    this.t += dt; const k = Math.min(1, this.t / this.dur), e = k * k * (3 - 2 * k);
    const f = this.frames[Math.max(this.lo, Math.floor(this.hi - 1 - (this.hi - 1 - this.lo) * e))]; if (f) this.draw(f, false);
    if (k >= 1) { this.frames.length = this.lo; this.group.visible = false; return true; }
    return false;
  }
  startDiorama(at) { this.mode = 'diorama'; this.t = 0; this.group.visible = this.frames.length > 2; this.plate.visible = true; this.group.position.copy(at); this.group.scale.setScalar(0.052); this.group.rotation.set(0.12, 0.5, 0); }
  diorama(dt) { if (!this.frames.length) return; this.t += dt; const i = Math.floor(this.t * HZ) % (this.frames.length + 20); this.draw(this.frames[Math.min(i, this.frames.length - 1)]); this.group.rotation.y += dt * 0.12; }
  hide() { this.group.visible = false; }
  get seconds() { return this.frames.length / HZ; }
}
