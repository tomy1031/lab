// js/rider.js — the board under your feet, and the riders seen from outside: chunky low-poly figures with big
// mittens, a woolly hat, goggles and a scarf that streams behind them. You on a PC or phone, your rival, and
// the ghost of your best run. All original characters.
import * as THREE from 'three';
import { boardGeometry, merge, M } from './geo.js';

const UP = new THREE.Vector3(0, 1, 0);

// a six-sided limb between two points (r0 at the start, r1 at the end)
function boneMesh(r0, r1, mat, n = 6) {
  const g = new THREE.CylinderGeometry(r1, r0, 1, n);
  g.translate(0, 0.5, 0);
  return new THREE.Mesh(g, mat);
}
const _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
function placeBone(m, a, b) {
  _d.subVectors(b, a);
  const len = _d.length();
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(UP, _d.normalize());
  m.scale.set(1, Math.max(0.001, len), 1);
}

export class Board {
  constructor(colors = {}) {
    this.group = new THREE.Group();
    this.mesh = new THREE.Mesh(boardGeometry(colors.top, colors.base), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: !!colors.ghost, opacity: colors.ghost ? 0.4 : 1 }));
    this.group.add(this.mesh);
    this.n = new THREE.Vector3(0, 1, 0);
  }
  paint(top, base) { this.mesh.geometry.dispose(); this.mesh.geometry = boardGeometry(top, base); }
  // put the board on the snow at the rider: yaw, tilted with the slope, rolled onto its edge
  place(rider, edgeVisual = 1) {
    const p = rider.pos, q = this.group.quaternion;
    this.group.position.set(p.x, p.y + 0.015, p.z);
    if (!rider.air) this.n.set(rider.normal.x, rider.normal.y, rider.normal.z);
    else this.n.lerp(UP, 0.03).normalize();
    q.setFromUnitVectors(UP, this.n);
    q.multiply(_q.setFromAxisAngle(UP, rider.boardYaw));
    // roll about the board's long axis: lean right → right edge down; riding switch flips it
    q.multiply(_q.setFromAxisAngle(_z, -rider.edge * 0.55 * edgeVisual * (rider.switch ? -1 : 1)));
    // flips in the air, and rolling down the slope after a fall: about the middle of the body
    const tumbling = rider.crash > 0 && rider.tumble, turn = tumbling ? rider.roll : rider.air ? rider.flip || 0 : 0;
    if (turn) {
      const h = rider.heading, mid = tumbling ? 0.45 : 0.85;
      _a.set(-Math.cos(h), 0, Math.sin(h)); // turning the head towards the way you travel
      _q.setFromAxisAngle(_a, turn);
      if (tumbling) _q.multiply(_q2.setFromAxisAngle(UP, turn * 0.35));
      q.premultiply(_q);
      _b.set(0, mid, 0).applyQuaternion(_q);
      this.group.position.x -= _b.x; this.group.position.y += mid - _b.y; this.group.position.z -= _b.z;
    }
  }
}

export const LOOKS = {
  you: { jacket: '#ff6a2e', panel: '#fff3e0', pants: '#27407e', hat: '#1fb8ac', pom: '#ffffff', mitt: '#1fb8ac', boot: '#3a2f3f', hair: '#5a3424', scarf: '#ffd23f', skin: '#f3cfae', lens: '#8ff6ff' },
  rival: { jacket: '#5a3fd6', panel: '#c9baff', pants: '#e9ecf7', hat: '#ffffff', pom: '#ff4f9a', mitt: '#ff4f9a', boot: '#2a2342', hair: '#c9d2ee', scarf: '#ff4f9a', skin: '#eec4a4', lens: '#ffb1e0' },
};

// the rider stands sideways on the board, facing its +x side (toes), feet on the bindings at z = ±0.27
export class Avatar {
  constructor({ ghost = false, look = 'you' } = {}) {
    const L = LOOKS[look];
    this.group = new THREE.Group();
    this.isGhost = ghost;
    const op = ghost ? { transparent: true, opacity: 0.32, depthWrite: false } : {};
    const mat = (c) => new THREE.MeshLambertMaterial({ color: ghost ? '#7fe6ff' : c, flatShading: true, ...op });
    this.board = new Board(ghost ? { top: '#7fe6ff', base: '#7fe6ff', ghost: true } : {});
    this.group.add(this.board.group);
    this.body = new THREE.Group(); // in the board's frame
    this.board.group.add(this.body);
    const jacket = mat(L.jacket), pants = mat(L.pants), mitt = mat(L.mitt), boot = mat(L.boot);
    this.m = {
      thighL: boneMesh(0.125, 0.1, pants), shinL: boneMesh(0.1, 0.125, pants), thighR: boneMesh(0.125, 0.1, pants), shinR: boneMesh(0.1, 0.125, pants),
      upperL: boneMesh(0.085, 0.07, jacket), foreL: boneMesh(0.07, 0.105, jacket), upperR: boneMesh(0.085, 0.07, jacket), foreR: boneMesh(0.07, 0.105, jacket),
    };
    for (const k in this.m) this.body.add(this.m[k]);
    const paint = (c) => (ghost ? '#7fe6ff' : c);
    const vc = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...op });
    // the jacket: a wide-shouldered block with a light panel and a collar (y from hip to neck, 0…0.56)
    this.torso = new THREE.Mesh(merge([
      [new THREE.CylinderGeometry(0.235, 0.18, 0.42, 6), paint(L.jacket), M(0, 0.33, 0, 0, Math.PI / 6)],
      [new THREE.CylinderGeometry(0.185, 0.215, 0.16, 6), paint(L.jacket), M(0, 0.06, 0, 0, Math.PI / 6)],
      [new THREE.BoxGeometry(0.1, 0.1, 0.4), paint(L.panel), M(0.16, 0.36, 0)],
      [new THREE.BoxGeometry(0.1, 0.1, 0.4), paint(L.panel), M(-0.16, 0.36, 0)],
      [new THREE.CylinderGeometry(0.11, 0.15, 0.1, 6), paint(L.panel), M(0, 0.57, 0)],
    ]), vc());
    this.torso.scale.z = 1.12;
    // the head looks along +x
    this.head = new THREE.Mesh(merge([
      [new THREE.IcosahedronGeometry(0.165, 1), paint(L.skin), M(0, 0, 0)],
      [new THREE.SphereGeometry(0.19, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5), paint(L.hat), M(-0.01, 0.035, 0)],
      [new THREE.CylinderGeometry(0.2, 0.2, 0.07, 8), paint(L.pom), M(-0.01, 0.05, 0)],
      [new THREE.IcosahedronGeometry(0.075, 0), paint(L.pom), M(-0.02, 0.27, 0)],
      [new THREE.BoxGeometry(0.1, 0.1, 0.27), paint('#1c2334'), M(0.12, -0.01, 0)], [new THREE.BoxGeometry(0.04, 0.075, 0.23), paint(L.lens), M(0.16, -0.01, 0)],
      [new THREE.ConeGeometry(0.07, 0.17, 4), paint(L.hair), M(-0.13, -0.06, 0.08, 0, 0, 2.5)], [new THREE.ConeGeometry(0.07, 0.17, 4), paint(L.hair), M(-0.13, -0.06, -0.08, 0, 0, 2.5)], [new THREE.ConeGeometry(0.07, 0.19, 4), paint(L.hair), M(-0.16, -0.05, 0, 0, 0, 2.3)],
    ]), vc());
    this.head.rotation.order = 'YXZ';
    this.body.add(this.torso, this.head);
    const mg = merge([[new THREE.IcosahedronGeometry(0.095, 0), '#ffffff', M(0, 0, 0)], [new THREE.IcosahedronGeometry(0.045, 0), '#ffffff', M(0.08, 0.03, 0)]]);
    this.handL = new THREE.Mesh(mg, mitt); this.handR = new THREE.Mesh(mg, mitt);
    const bg = merge([[new THREE.BoxGeometry(0.32, 0.13, 0.19), '#ffffff', M(0.03, 0, 0)], [new THREE.BoxGeometry(0.2, 0.16, 0.2), '#ffffff', M(-0.03, 0.1, 0)]]);
    this.bootL = new THREE.Mesh(bg, boot); this.bootR = new THREE.Mesh(bg, boot);
    this.body.add(this.handL, this.handR, this.bootL, this.bootR);
    this.v = {};
    for (const k of ['hip', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankL', 'ankR', 'neck', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'tL', 'tR']) this.v[k] = new THREE.Vector3();
    this.crouch = 0; this.k = { grab: 0, air: 0, lean: 0, tumble: 0 }; this.time = 0; this.grabKind = 'インディ';
    if (!ghost) this.makeScarf(L.scarf);
  }

  makeScarf(color) {
    const n = (this.sn = 9);
    this.sp = Array.from({ length: n }, () => new THREE.Vector3()); this.sv = Array.from({ length: n }, () => new THREE.Vector3());
    const g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.scarf = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, flatShading: true, emissive: color, emissiveIntensity: 0.15 }));
    this.scarf.frustumCulled = false;
    this.group.add(this.scarf);
    this.fresh = true;
  }
  // a chain pulled back by the wind of your own speed
  updateScarf(dt, vel) {
    const P = this.sp, L = 0.115;
    this.torso.updateWorldMatrix(true, false);
    const root = _a.set(-0.12, 0.55, 0).applyMatrix4(this.torso.matrixWorld);
    if (this.fresh || P[0].distanceToSquared(root) > 25) { P.forEach((p, i) => p.copy(root).add(_b.set(0, -i * L * 0.4, i * L * 0.9))); this.fresh = false; }
    P[0].copy(root);
    const sp = Math.hypot(vel.x, vel.y, vel.z);
    for (let i = 1; i < P.length; i++) {
      const w = Math.sin(this.time * (9 + sp * 0.35) - i * 1.1) * (0.35 + sp * 0.055) * (i / P.length);
      // carried along with you, blown back, dropping, flapping
      P[i].x += (vel.x * 0.93 + w * Math.cos(this.hd || 0)) * dt; P[i].y += (vel.y * 0.93 - 1.5 + Math.cos(this.time * 11 - i) * 0.5) * dt; P[i].z += (vel.z * 0.93 - w * Math.sin(this.hd || 0)) * dt;
      _d.subVectors(P[i], P[i - 1]);
      const l = _d.length() || 1e-3;
      P[i].copy(P[i - 1]).addScaledVector(_d, L / l);
    }
    const a = this.scarf.geometry.attributes.position.array;
    for (let i = 0; i < P.length; i++) {
      const w = 0.075 + i * 0.006, p = P[i], tw = Math.sin(this.time * 7 - i * 0.7) * 0.5;
      a[i * 6] = p.x - tw * w; a[i * 6 + 1] = p.y + w; a[i * 6 + 2] = p.z; a[i * 6 + 3] = p.x + tw * w; a[i * 6 + 4] = p.y - w; a[i * 6 + 5] = p.z;
    }
    this.scarf.geometry.attributes.position.needsUpdate = true;
    this.scarf.geometry.computeVertexNormals();
  }

  // pose from the rider state and the intent (crouch, grab)
  pose(rider, it, dt = 1 / 60) {
    this.board.place(rider);
    this.time += dt;
    this.hd = rider.heading;
    const v = this.v, k = this.k, ease = (key, to, rate) => (k[key] += (to - k[key]) * Math.min(1, dt * rate));
    const down = rider.crash > 0 && rider.tumble, sw = rider.switch ? -1 : 1;
    if (it.grab) this.grabKind = it.grab;
    this.crouch += (Math.max(down ? 0.9 : 0, it.crouch || 0, rider.air ? 0.25 : 0.18) - this.crouch) * Math.min(1, dt * 11);
    ease('grab', rider.air && it.grab ? 1 : 0, 13); ease('air', rider.air ? 1 : 0, 7); ease('lean', rider.edge * sw, 11); ease('tumble', down ? 1 : 0, 10);
    // knees take the bumps: sink on landing
    if (!rider.air && this.wasAir) this.sink = 1;
    this.wasAir = rider.air;
    this.sink = Math.max(0, (this.sink || 0) - dt * 3.2);
    const hard = Math.min(1, Math.abs(k.lean) / 0.9);
    const c = Math.min(1, Math.max(this.crouch, k.grab * 0.95, this.sink * 0.9, hard * 0.6, rider.air && Math.abs(rider.flip || 0) > 0.3 ? 0.9 : 0));
    // the body leans into the turn with the board (it rolls with the board's group already) plus a little more
    this.body.rotation.z = -k.lean * 0.42;
    const hipH = 0.92 - 0.36 * c;
    v.ankL.set(0, 0.16, -0.29); v.ankR.set(0, 0.16, 0.29);
    v.hip.set(-0.07 * c, hipH, 0.02);
    v.hipL.set(v.hip.x, hipH, -0.1); v.hipR.set(v.hip.x, hipH, 0.12);
    knee(v.hipL, v.ankL, 0.43, v.kneeL); knee(v.hipR, v.ankR, 0.43, v.kneeR);
    placeBone(this.m.thighL, v.hipL, v.kneeL); placeBone(this.m.shinL, v.kneeL, v.ankL);
    placeBone(this.m.thighR, v.hipR, v.kneeR); placeBone(this.m.shinR, v.kneeR, v.ankR);
    this.bootL.position.set(0.02, 0.11, -0.29); this.bootR.position.set(0.02, 0.11, 0.29); this.bootL.rotation.y = 0.26; this.bootR.rotation.y = -0.26;
    // the torso folds toward the toes as you crouch, and twists to look down the hill
    const bend = 0.12 + c * 0.62, twist = 0.35 * sw * (1 - k.grab);
    this.torso.position.copy(v.hip);
    this.torso.rotation.set(0, twist, -bend, 'YXZ');
    const at = (out, x, y, z) => out.set(x, y, z).applyQuaternion(this.torso.quaternion).add(v.hip);
    at(v.neck, 0, 0.57, 0);
    this.head.position.set(v.neck.x + 0.03, v.neck.y + 0.17, v.neck.z);
    this.head.rotation.set(0, sw * 1.25 + (rider.air ? Math.max(-0.7, Math.min(0.7, (rider.spin || 0) * 0.3)) : -rider.edge * 0.35), -0.08); // over the front shoulder, into the turn
    at(v.shL, 0, 0.47, -0.24); at(v.shR, 0, 0.47, 0.24);
    // arms: out for balance; low and back in a tuck; the inside hand brushes the snow in a carve; up in the air
    const t = this.time, tuck = (1 - k.air) * Math.min(1, (it.crouch || 0)) * (1 - hard), sway = Math.sin(t * 2.2) * 0.03;
    v.haL.set(v.shL.x + 0.12, v.shL.y - 0.3 + sway, v.shL.z - 0.36); v.haR.set(v.shR.x + 0.08, v.shR.y - 0.33 - sway, v.shR.z + 0.34);
    v.haL.lerp(v.tL.set(v.hip.x + 0.26, hipH + 0.16, -0.28), tuck); v.haR.lerp(v.tR.set(v.hip.x - 0.12, hipH + 0.22, 0.42), tuck);
    if (k.lean > 0) { v.haL.lerp(v.tL.set(0.5, 0.25, -0.3), hard * 0.8); v.haR.lerp(v.tR.set(v.shR.x - 0.1, v.shR.y + 0.28, 0.5), hard * 0.7); } // toe side
    else { v.haR.lerp(v.tR.set(-0.52, 0.3, 0.22), hard * 0.8); v.haL.lerp(v.tL.set(v.shL.x + 0.2, v.shL.y + 0.22, -0.5), hard * 0.7); }
    v.haL.lerp(v.tL.set(v.shL.x + 0.1, v.shL.y + 0.2 + Math.sin(t * 9) * 0.05, v.shL.z - 0.38), k.air * (1 - k.grab)); v.haR.lerp(v.tR.set(v.shR.x + 0.05, v.shR.y + 0.24 + Math.cos(t * 9) * 0.05, v.shR.z + 0.38), k.air * (1 - k.grab));
    if (k.grab > 0.01) {
      const g = this.grabKind, both = g === 'ダブルグラブ', front = both || g === 'ミュート' || g === 'メロン', x = g === 'メロン' || g === 'ステイル' ? -0.17 : 0.17;
      if (front) v.haL.lerp(v.tL.set(x, 0.08, -0.1), k.grab); else v.haL.lerp(v.tL.set(v.shL.x, v.shL.y + 0.38, v.shL.z - 0.3), k.grab);
      if (both || !front) v.haR.lerp(v.tR.set(x, 0.08, 0.1), k.grab); else v.haR.lerp(v.tR.set(v.shR.x, v.shR.y + 0.38, v.shR.z + 0.3), k.grab);
    }
    if (k.tumble > 0.01) { v.haL.lerp(v.tL.set(v.shL.x + Math.sin(t * 17) * 0.2, v.shL.y + 0.3, v.shL.z - 0.35), k.tumble); v.haR.lerp(v.tR.set(v.shR.x + Math.cos(t * 15) * 0.2, v.shR.y + 0.3, v.shR.z + 0.35), k.tumble); }
    reach(v.shL, v.haL, 0.62); reach(v.shR, v.haR, 0.62);
    elbow(v.shL, v.haL, v.elL, -1); elbow(v.shR, v.haR, v.elR, 1);
    placeBone(this.m.upperL, v.shL, v.elL); placeBone(this.m.foreL, v.elL, v.haL);
    placeBone(this.m.upperR, v.shR, v.elR); placeBone(this.m.foreR, v.elR, v.haR);
    this.handL.position.copy(v.haL); this.handR.position.copy(v.haR);
    if (this.scarf) this.updateScarf(dt, rider.vel || { x: 0, y: 0, z: 0 });
  }

  // the ghost: a recorded sample
  poseGhost(sample, course) {
    const [, x, y, z, yaw, edge, crouch] = sample;
    const n = course.normal(x, z);
    this.pose({ pos: { x, y, z }, normal: n, air: y - course.height(x, z) > 0.2, boardYaw: yaw, edge, switch: false, heading: yaw, crash: 0 }, { crouch }, 1 / 60);
  }
}

// the knee: bends forward (+x, toward the toes) between hip and ankle
function knee(hip, ank, a, out) {
  const d = hip.distanceTo(ank);
  out.addVectors(hip, ank).multiplyScalar(0.5);
  out.x += Math.sqrt(Math.max(0, a * a - (d / 2) * (d / 2)));
  return out;
}
function reach(sh, ha, max) { _d.subVectors(ha, sh); const l = _d.length(); if (l > max) ha.copy(sh).addScaledVector(_d, max / l); }
function elbow(sh, ha, out, side) {
  const d = sh.distanceTo(ha), b = Math.sqrt(Math.max(0, 0.33 * 0.33 - (d / 2) * (d / 2)));
  out.addVectors(sh, ha).multiplyScalar(0.5);
  out.x -= b * 0.75; out.z += side * b * 0.5; out.y -= b * 0.3;
  return out;
}
