// js/objects/items.js — DESIGN §7: 木刀 / 湯呑み / 鉄瓶 / 座布団 / 礫. A home-made physics: a point mass with
// gravity in GAME time (a thrown cup hangs in the air when you stop), a floor bounce, and walls.
// Held things follow the hand on a spring whose lag grows with mass (§6.2): heavy things need a real swing.
import * as THREE from 'three';
import { COLORS, ITEMS } from '../config.js';
import { toon, outlineMaterial } from '../gfx/materials.js';
import { makeRng } from '../rng.js';

const V = () => new THREE.Vector3();
const rng = makeRng(3);

function makeMesh(type) {
  const g = new THREE.Group();
  const ink = outlineMaterial(COLORS.washi, 0.004);
  const add = (geo, mat, parent = g) => { const m = new THREE.Mesh(geo, mat); m.add(new THREE.Mesh(geo, ink)); parent.add(m); return m; };
  switch (type) {
    case 'bokken': {
      // along −Z from the grip (local origin = the main grip point); a slight curve
      const blade = add(new THREE.CylinderGeometry(0.014, 0.017, 0.74, 8), toon(0x7a5532));
      blade.rotation.x = Math.PI / 2; blade.position.z = -0.42; blade.rotation.y = 0.02;
      const tsuba = add(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 12), toon(0x1a1410)); tsuba.rotation.x = Math.PI / 2; tsuba.position.z = -0.05;
      const tsuka = add(new THREE.CylinderGeometry(0.017, 0.017, 0.24, 8), toon(0x2a1c12)); tsuka.rotation.x = Math.PI / 2; tsuka.position.z = 0.07;
      break;
    }
    case 'teacup': {
      const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.025 + 0.012 * Math.sin(t * 2.2) + t * 0.006, t * 0.09)); }
      pts.push(new THREE.Vector2(0.029, 0.09)); pts.push(new THREE.Vector2(0.026, 0.012));
      const m = add(new THREE.LatheGeometry(pts, 16), toon(0x5d6b62, { side: THREE.DoubleSide })); m.position.y = -0.045;
      break;
    }
    case 'kettle': {
      const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.03 + 0.08 * Math.sin(t * Math.PI * 0.95), t * 0.16)); }
      const body = add(new THREE.LatheGeometry(pts, 18), toon(0x26282b)); body.position.y = -0.08;
      const lid = add(new THREE.CylinderGeometry(0.035, 0.04, 0.02, 12), toon(0x1c1d1f)); lid.position.y = 0.085;
      const spout = add(new THREE.CylinderGeometry(0.012, 0.02, 0.09, 8), toon(0x26282b)); spout.position.set(0, 0, 0.1); spout.rotation.x = 1.0;
      const handle = add(new THREE.TorusGeometry(0.07, 0.007, 6, 16, Math.PI), toon(0x111214)); handle.position.y = 0.09;
      break;
    }
    case 'zabuton': {
      const m = add(new THREE.BoxGeometry(0.5, 0.08, 0.5, 2, 1, 2), toon(0x6a2a2a));
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, pos.getY(i) * (1 - 0.35 * (Math.abs(x) + Math.abs(z)) / 0.5)); }
      m.geometry.computeVertexNormals();
      const tuft = add(new THREE.SphereGeometry(0.015, 6, 4), toon(0xe8b84a)); tuft.position.y = 0.04;
      break;
    }
    case 'pebble': {
      const geo = new THREE.IcosahedronGeometry(0.03, 1);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); v.multiplyScalar(0.8 + rng() * 0.4); p.setXYZ(i, v.x, v.y, v.z); }
      geo.computeVertexNormals();
      add(geo, toon(0x4a4640));
      break;
    }
  }
  return g;
}

let nextId = 1;
export class Item {
  constructor(scene, type, home, rot = 0) {
    this.id = nextId++; this.type = type;
    this.spec = ITEMS[type];
    this.mass = this.spec.mass; this.r = this.spec.r;
    this.mesh = makeMesh(type); scene.add(this.mesh);
    this.home = home.clone(); this.homeRot = rot;
    this.pos = home.clone(); this.vel = V(); this.spin = V();
    this.quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, type === 'bokken' ? 0 : 0));
    this.state = 'rest';   // rest | held | flying | ground | gone
    this.hands = [];       // HandStates holding it
    this.owner = 'player'; // a pebble from an enemy: 'enemy'
    this.age = 0; this.outside = 0; this.thrownAt = -99; this.caughtAt = -99;
    this.hitSet = new Set();
    this.blocks = 0;       // zabuton: two sword blows tear it
    this.prevTip = V(); this.tip = V(); this.prevPos = V();
    this.sync();
  }
  get alive() { return this.state !== 'gone'; }

  // grip points (world): bokken has two along the hilt; the rest one at the centre
  gripPoints() {
    if (this.type === 'bokken') return [V().set(0, 0, 0.12).applyQuaternion(this.quat).add(this.pos), V().set(0, 0, 0.0).applyQuaternion(this.quat).add(this.pos)];
    if (this.type === 'kettle') return [V().set(0, 0.14, 0).add(this.pos), this.pos.clone()];
    return [this.pos.clone()];
  }
  // the blade as a capsule (world), and the tip
  blade(out = [V(), V()]) {
    out[0].set(0, 0, -0.05).applyQuaternion(this.quat).add(this.pos);
    out[1].set(0, 0, -0.8).applyQuaternion(this.quat).add(this.pos);
    return out;
  }

  grab(hand, now) {
    if (this.state === 'gone') return false;
    if (!this.hands.includes(hand)) this.hands.push(hand);
    hand.holding = this;
    this.state = 'held'; this.owner = 'player'; this.vel.set(0, 0, 0);
    this.caughtAt = now;
    this.offset = null;
    return true;
  }
  release(hand) {
    this.hands = this.hands.filter((h) => h !== hand);
    hand.holding = null;
    return this.hands.length === 0;
  }
  throwFrom(vel, now) {
    this.state = 'flying'; this.vel.copy(vel); this.thrownAt = now; this.hitSet.clear(); this.age = 0;
    this.spin.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(this.type === 'bokken' ? 10 : 6);
  }

  // held: follow the (main) hand on a spring (real time)
  follow(dt, main) {
    const two = this.hands.length >= 2 && this.type === 'bokken';
    let tau = Math.min(0.2, 0.012 + 0.028 * this.mass);
    if (two) tau *= 0.5;
    const k = 1 - Math.exp(-dt / tau), kr = 1 - Math.exp(-dt / (tau * (this.type === 'bokken' ? 1.5 : 1)));
    // target pose
    const tq = main.quat.clone();
    if (this.type === 'bokken') {
      // the sword points along the fingers… unless two hands: then from the back hand through the front hand
      if (two) {
        const a = this.hands[0].pos, b = this.hands[1].pos;
        const back = a.distanceTo(main.pos) < 0.01 ? b : a;
        const dir = V().subVectors(main.pos, back);
        if (dir.length() > 0.05) tq.setFromUnitVectors(V().set(0, 0, -1), dir.normalize());
      } else {
        const up = main.source === 'controller' ? V().set(0, 0, -1) : V().set(0, 0, -1);
        const fdir = main.source === 'hand' ? main.fingerDir.clone() : up.applyQuaternion(main.quat);
        // a sword held in a fist points out of the thumb side, roughly forward-up
        if (main.source === 'hand') fdir.copy(main.palmNormal).cross(main.edgeDir).normalize().multiplyScalar(main.side === 'left' ? -1 : 1);
        if (main.source === 'desktop') fdir.set(0, 0, -1).applyQuaternion(main.quat).add(V().set(0, 0.8, 0)).normalize();
        tq.setFromUnitVectors(V().set(0, 0, -1), fdir);
      }
    }
    const tp = main.pos.clone();
    if (this.type === 'kettle') tp.add(V().set(0, -0.14, 0));
    if (this.type === 'zabuton') tp.add(V().set(0, 0, -0.08).applyQuaternion(main.quat));
    this.prevPos.copy(this.pos);
    this.pos.lerp(tp, k);
    this.quat.slerp(tq, kr);
    if (this.type === 'zabuton') this.quat.copy(main.quat).multiply(new THREE.Quaternion().setFromAxisAngle(V().set(1, 0, 0), Math.PI / 2));
    this.prevTip.copy(this.tip);
    this.tip.copy(this.type === 'bokken' ? this.blade()[1] : this.pos);
    return null;
  }

  // free flight / lying (game time)
  physics(gdt, now) {
    if (this.state !== 'flying' && this.state !== 'ground') return;
    this.age += gdt;
    this.prevPos.copy(this.pos); this.prevTip.copy(this.tip);
    if (this.state === 'flying') {
      this.vel.y -= ITEMS.gravity * gdt;
      this.pos.addScaledVector(this.vel, gdt);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.spin.x * gdt, this.spin.y * gdt, this.spin.z * gdt));
      this.quat.premultiply(q);
      const floorY = this.type === 'zabuton' ? 0.04 : this.type === 'bokken' ? 0.03 : this.r;
      if (this.pos.y < floorY) {
        this.pos.y = floorY;
        if (this.type === 'teacup') return 'shatter';
        if (Math.abs(this.vel.y) > 1.2 && this.type !== 'zabuton') { this.vel.y *= -0.3; this.vel.x *= 0.6; this.vel.z *= 0.6; this.spin.multiplyScalar(0.5); this.bounced = true; }
        else { this.vel.set(0, 0, 0); this.state = 'ground'; this.landedAt = now; this.layFlat(); return 'land'; }
      }
      for (const ax of ['x', 'z']) if (Math.abs(this.pos[ax]) > 3.9) { this.pos[ax] = Math.sign(this.pos[ax]) * 3.9; this.vel[ax] *= -0.4; if (this.type === 'teacup') return 'shatter'; }
      if (this.pos.y > 3.5) { this.pos.y = 3.5; this.vel.y = -Math.abs(this.vel.y) * 0.3; }
    }
    this.tip.copy(this.type === 'bokken' ? this.blade()[1] : this.pos);
    return null;
  }
  layFlat() {
    const e = new THREE.Euler().setFromQuaternion(this.quat, 'YXZ');
    if (this.type === 'bokken') this.quat.setFromEuler(new THREE.Euler(0, e.y, 0, 'YXZ'));
    else this.quat.setFromEuler(new THREE.Euler(0, e.y, 0, 'YXZ'));
  }
  goHome() {
    this.pos.copy(this.home); this.vel.set(0, 0, 0); this.state = 'rest'; this.owner = 'player';
    this.quat.setFromEuler(new THREE.Euler(0, this.homeRot, 0));
    this.tip.copy(this.pos); this.prevTip.copy(this.pos); this.mesh.visible = true; this.outside = 0;
  }
  sync() { this.mesh.position.copy(this.pos); this.mesh.quaternion.copy(this.quat); }
  remove() { this.state = 'gone'; this.mesh.parent?.remove(this.mesh); }
}

// where each kind lies at the start
export function layout(types, anchors, seatedDrop = 0) {
  const out = [];
  let cups = 0, cushions = 0;
  for (const t of types) {
    const d = new THREE.Vector3(0, -seatedDrop, 0);
    if (t === 'bokken') out.push({ type: t, home: anchors.rack.clone().add(new THREE.Vector3(0, 0.03, 0)).add(d), rot: Math.PI / 2 });
    else if (t === 'teacup') { out.push({ type: t, home: anchors.tray.clone().add(new THREE.Vector3(-0.12 + cups * 0.12, 0.05, 0)).add(d), rot: 0 }); cups++; }
    else if (t === 'kettle') out.push({ type: t, home: anchors.stand.clone().add(new THREE.Vector3(0, 0.1, 0)).add(d), rot: 0 });
    else if (t === 'zabuton') { out.push({ type: t, home: new THREE.Vector3(cushions ? 0.55 : -0.55, 0.04, 0.35), rot: 0 }); cushions++; }
  }
  return out;
}
