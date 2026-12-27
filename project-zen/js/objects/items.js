// js/objects/items.js — DESIGN §7: everything you can take (what it looks like: weapon-mesh.js). A home-made physics: a point mass with
// gravity in GAME time (a thrown cup hangs in the air when you stop), a floor bounce, and walls.
// Held things follow the hand on a spring whose lag grows with mass (§6.2): heavy things need a real swing.
import * as THREE from 'three';
import { ITEMS, GROUND } from '../config.js';
import { weld, solid } from '../gfx/onedraw.js';
import { shadowMat, shadowOf } from '../gfx/shadow.js';
import { makeRng } from '../rng.js';
import { WEAPONS, SPEC } from './weapon-mesh.js';

const V = () => new THREE.Vector3(), rng = makeRng(3);

export const makeMesh = (type) => weld(build(type), type);   // one draw per material, however many pieces it was built from
function build(type) {
  const g = new THREE.Group(); WEAPONS[type](g); return g;
}

let nextId = 1, dark = null;   // the shadows of all things on the floor are made of one material
export class Item {
  constructor(scene, type, home, rot = 0) {
    this.id = nextId++; this.type = type;
    this.spec = ITEMS[type] || SPEC[type]; this.ammo = this.spec.ammo ?? 0; this.maxAmmo = this.ammo; this.cool = 0;
    this.mass = this.spec.mass; this.r = this.spec.r;
    this.mesh = makeMesh(type); this.mesh.add(this.shade = shadowOf(new THREE.Mesh(solid(this.mesh, 'solid' + type)), dark ||= shadowMat())); scene.add(this.mesh);
    this.home = home.clone(); this.homeRot = rot;
    this.pos = home.clone(); this.vel = V(); this.spin = V();
    this.quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0));
    this.state = 'rest';   // rest | held | flying | ground | gone
    this.hands = [];       // HandStates holding it
    this.owner = 'player'; // a pebble from an enemy: 'enemy'
    this.age = 0; this.outside = 0; this.thrownAt = -99; this.caughtAt = -99;
    this.hitSet = new Set();
    this.prevTip = V(); this.tip = V(); this.prevPos = V();
    this.sync();
  }
  get alive() { return this.state !== 'gone'; }

  get isBlade() { return this.type === 'bokken' || this.type === 'katana'; }
  useAmmo() { this.ammo--; this.showAmmo(); }
  showAmmo() { const p = this.mesh.userData.pips; if (p) p.count = Math.ceil(this.ammo / this.maxAmmo * p.instanceMatrix.count); }
  forward(out = V()) { return out.set(0, 0, -1).applyQuaternion(this.quat); }

  // grip points (world): bokken has two along the hilt; the rest one at the centre
  gripPoints() {
    if (this.isBlade) return [V().set(0, 0, 0.12).applyQuaternion(this.quat).add(this.pos), V().set(0, 0, 0.0).applyQuaternion(this.quat).add(this.pos)];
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
    this.spin.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(this.isBlade ? 10 : 6);
  }

  // held: follow the (main) hand on a spring (real time)
  follow(dt, main) {
    const two = this.hands.length >= 2 && this.isBlade;
    let tau = Math.min(0.2, 0.012 + 0.028 * this.mass);
    if (two) tau *= 0.5;
    const k = 1 - Math.exp(-dt / tau), kr = 1 - Math.exp(-dt / (tau * (this.isBlade ? 1.5 : 1)));
    // target pose
    const tq = (this.spec.aim && main.aimQuat ? main.aimQuat : main.quat).clone();
    if (this.spec.aim && main.source === 'hand') tq.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), main.fingerDir, V().copy(main.edgeDir).negate()));
    if (this.isBlade) {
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
    this.prevPos.copy(this.pos);
    this.pos.lerp(tp, k);
    this.quat.slerp(tq, kr);
    this.prevTip.copy(this.tip);
    this.tip.copy(this.isBlade ? this.blade()[1] : this.pos);
    return null;
  }

  // free flight / lying (game time)
  physics(gdt, now) {
    if (this.state !== 'flying' && this.state !== 'ground') return;
    this.age += gdt;
    this.prevPos.copy(this.pos); this.prevTip.copy(this.tip);
    if (this.state === 'flying') {
      this.vel.y -= (this.spec.g ?? ITEMS.gravity) * gdt;
      this.pos.addScaledVector(this.vel, gdt);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.spin.x * gdt, this.spin.y * gdt, this.spin.z * gdt));
      if (this.type === 'star' || this.type === 'fan') this.quat.premultiply(new THREE.Quaternion().setFromAxisAngle(V().set(0, 1, 0), 22 * gdt)); else this.quat.premultiply(q);
      const floorY = (this.isBlade ? 0.03 : this.r) + GROUND.y;
      if (this.pos.y < floorY) {
        this.pos.y = floorY;
        if (this.type === 'teacup') return 'shatter';
        if (Math.abs(this.vel.y) > 1.2) { this.vel.y *= -0.3; this.vel.x *= 0.6; this.vel.z *= 0.6; this.spin.multiplyScalar(0.5); this.bounced = true; }
        else { this.vel.set(0, 0, 0); this.state = 'ground'; this.landedAt = now; this.layFlat(); return 'land'; }
      }
      for (const ax of ['x', 'z']) if (Math.abs(this.pos[ax]) > 14) { this.pos[ax] = Math.sign(this.pos[ax]) * 14; this.vel[ax] *= -0.4; if (this.type === 'teacup') return 'shatter'; }
      if (this.pos.y > 9) { this.pos.y = 9; this.vel.y = -Math.abs(this.vel.y) * 0.3; }
    }
    this.tip.copy(this.isBlade ? this.blade()[1] : this.pos);
    return null;
  }
  layFlat() {
    const e = new THREE.Euler().setFromQuaternion(this.quat, 'YXZ');
    if (this.isBlade) this.quat.setFromEuler(new THREE.Euler(0, e.y, 0, 'YXZ'));
    else this.quat.setFromEuler(new THREE.Euler(0, e.y, 0, 'YXZ'));
  }
  goHome() {
    this.pos.copy(this.home); this.vel.set(0, 0, 0); this.state = 'rest'; this.owner = 'player';
    this.quat.setFromEuler(new THREE.Euler(0, this.homeRot, 0));
    this.tip.copy(this.pos); this.prevTip.copy(this.pos); this.mesh.visible = true; this.outside = 0;
  }
  sync() { this.mesh.position.copy(this.pos); this.mesh.quaternion.copy(this.quat); this.shade.visible = this.state !== 'rest'; }   // what still hangs before you waiting to be taken casts none (each would be one more draw)
  remove() { this.state = 'gone'; this.mesh.parent?.remove(this.mesh); }
}

