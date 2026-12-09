// js/objects/items.js — DESIGN §7: 木刀 / 湯呑み / 鉄瓶 / 座布団 / 礫. A home-made physics: a point mass with
// gravity in GAME time (a thrown cup hangs in the air when you stop), a floor bounce, and walls.
// Held things follow the hand on a spring whose lag grows with mass (§6.2): heavy things need a real swing.
import * as THREE from 'three';
import { COLORS, ITEMS } from '../config.js';
import { lit } from '../gfx/materials.js';
import { makeRng } from '../rng.js';

const V = () => new THREE.Vector3();
const rng = makeRng(3);

// a lathe from a profile [[radius, y], ...] (y up), smooth normals
const turn = (pts, segs = 9) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs); g.computeVertexNormals(); return g; };

// shared materials (docs/LOOK.md §3.4): low saturation everywhere; colour is for 朱 and 金
const M = {};
const mat = (k) => (M[k] ||= ({
  oak: () => lit(0xa07b52, { facet: true, roughness: 0.45, env: 1.1 }),
  oakEnd: () => lit(0x5c4329, { facet: true, roughness: 0.6 }),
  ito: () => lit(0x2a3042, { facet: true, roughness: 0.9 }),             // the hilt wrap: indigo-black cord
  tsuba: () => lit(0x231f1c, { facet: true, roughness: 0.28, metalness: 0.3, env: 1.4 }),
  glaze: () => lit(0x7f988b, { facet: true, roughness: 0.14, env: 1.5 }),  // a celadon-grey glaze, wet-looking
  glazeIn: () => lit(0xa9b6aa, { facet: true, roughness: 0.18, env: 1.2, side: THREE.BackSide }),
  clay: () => lit(0x8c7258, { facet: true, roughness: 0.95 }),            // the unglazed foot
  iron: () => lit(0x45464a, { facet: true, roughness: 0.62, metalness: 0.6, env: 1.3 }),
  ironDark: () => lit(0x2d2e31, { facet: true, roughness: 0.45, metalness: 0.7, env: 1.3 }),
  cloth: () => lit(0x34406b, { facet: true, roughness: 0.95, env: 0.6 }),   // indigo cotton
  seam: () => lit(0x4a5784, { facet: true, roughness: 0.95, env: 0.5 }),
  tassel: () => lit(0xc9bda6, { facet: true, roughness: 1.0 }),
  stone: () => lit(0x7d786f, { facet: true, roughness: 0.9 }),
})[k]());

function makeMesh(type) {
  const g = new THREE.Group();
  const add = (geo, m, parent = g) => { const o = new THREE.Mesh(geo, m); parent.add(o); return o; };
  switch (type) {
    case 'bokken': {
      // along −Z from the grip (local origin = the main grip point): a gently curved oak blade with an oval
      // section and a rounded tip, a lacquered guard, and a cord-wrapped hilt
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, -0.06), new THREE.Vector3(0, 0.022, -0.45), new THREE.Vector3(0, 0.012, -0.81));
      const blade = new THREE.TubeGeometry(curve, 10, 0.0155, 5, false);
      // flatten the section into an oval (a wooden blade is taller than it is wide)
      const bp = blade.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const z = bp.getZ(i), t = Math.min(1, Math.max(0, (-z - 0.06) / 0.75));
        const yc = 0.022 * 4 * t * (1 - t) * 0.9 + 0.012 * t * t;   // the curve's centre height at t
        const taper = 1 - 0.28 * t;
        bp.setX(i, bp.getX(i) * 0.62 * taper);
        bp.setY(i, yc + (bp.getY(i) - yc) * 1.18 * taper);
      }
      blade.computeVertexNormals();
      add(blade, mat('oak'));
      const tip = add(new THREE.IcosahedronGeometry(0.0155, 0), mat('oak')); tip.scale.set(0.45, 0.85, 0.9); tip.position.set(0, 0.012, -0.81);
      const tsuba = add(turn([[0.0005, -0.004], [0.036, -0.004], [0.038, 0], [0.036, 0.004], [0.0005, 0.004]], 8), mat('tsuba')); tsuba.rotation.x = Math.PI / 2; tsuba.position.z = -0.055; tsuba.scale.set(1, 1, 0.8);
      const tsuka = add(turn([[0.0005, -0.12], [0.017, -0.118], [0.0185, -0.06], [0.018, 0.0], [0.0175, 0.1], [0.016, 0.118], [0.0005, 0.12]], 7), mat('ito')); tsuka.rotation.x = Math.PI / 2; tsuka.position.z = 0.07;
      // the diamond pattern of the wrap: thin raised rings
      for (let i = 0; i < 9; i++) { const r = add(new THREE.TorusGeometry(0.0182, 0.0018, 3, 7), mat('seam')); r.position.z = -0.03 + i * 0.024; }
      const kashira = add(new THREE.IcosahedronGeometry(0.0175, 0), mat('tsuba')); kashira.scale.set(1, 1, 0.5); kashira.position.z = 0.19;
      break;
    }
    case 'teacup': {
      // 湯呑み: a straight, slightly flared cup with a thick lip, glazed outside and in, raw clay at the foot
      const outer = turn([[0.0005, -0.045], [0.022, -0.045], [0.024, -0.041], [0.026, -0.038], [0.027, -0.02], [0.029, 0.01], [0.0315, 0.04], [0.032, 0.044]]);
      add(outer, mat('glaze'));
      const inner = turn([[0.0285, 0.044], [0.0275, 0.03], [0.025, 0.0], [0.023, -0.03], [0.0005, -0.034]]);
      add(inner, mat('glazeIn'));
      const lip = add(new THREE.TorusGeometry(0.0302, 0.0019, 4, 9), mat('glaze')); lip.rotation.x = Math.PI / 2; lip.position.y = 0.044;
      const foot = add(turn([[0.0005, -0.045], [0.021, -0.045], [0.0225, -0.04], [0.0235, -0.036], [0.0005, -0.036]]), mat('clay')); foot.position.y = -0.0005;
      break;
    }
    case 'kettle': {
      // 鉄瓶: a round iron body, a shoulder ridge, a lid with a knob, a curved spout and an arched handle on lugs
      const body = turn([[0.0005, -0.08], [0.05, -0.08], [0.085, -0.06], [0.105, -0.025], [0.108, 0.0], [0.1, 0.03], [0.08, 0.055], [0.05, 0.066], [0.045, 0.07]]);
      add(body, mat('iron'));
      const ridge = add(new THREE.TorusGeometry(0.104, 0.004, 4, 9), mat('ironDark')); ridge.rotation.x = Math.PI / 2; ridge.position.y = 0.012;
      const lid = add(turn([[0.0005, 0.085], [0.02, 0.083], [0.04, 0.075], [0.047, 0.068], [0.047, 0.064], [0.0005, 0.064]]), mat('ironDark'));
      const knob = add(new THREE.IcosahedronGeometry(0.011, 0), mat('ironDark')); knob.position.y = 0.092; knob.scale.set(1, 0.8, 1);
      const sc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -0.01, 0.095), new THREE.Vector3(0, 0.0, 0.15), new THREE.Vector3(0, 0.05, 0.17));
      add(new THREE.TubeGeometry(sc, 5, 0.011, 5, false), mat('iron'));
      for (const x of [-1, 1]) { const lug = add(new THREE.TorusGeometry(0.008, 0.003, 6, 12), mat('ironDark')); lug.position.set(x * 0.052, 0.07, 0); lug.rotation.y = Math.PI / 2; }
      const arc = new THREE.CubicBezierCurve3(new THREE.Vector3(-0.052, 0.07, 0), new THREE.Vector3(-0.06, 0.15, 0), new THREE.Vector3(0.06, 0.15, 0), new THREE.Vector3(0.052, 0.07, 0));
      add(new THREE.TubeGeometry(arc, 10, 0.0045, 4, false), mat('ironDark'));
      break;
    }
    case 'zabuton': {
      // 座布団: a soft square cushion that bulges in the middle, a centre tuft, corner tassels
      const geo = new THREE.BoxGeometry(0.5, 0.08, 0.5, 4, 2, 4);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) / 0.25, z = pos.getZ(i) / 0.25, y = pos.getY(i);
        const puff = (1 - x * x * x * x) * (1 - z * z * z * z);          // flat-ish top, soft edges
        pos.setY(i, y * (0.35 + 0.65 * puff));
        const pinch = 1 - 0.06 * (1 - puff);                               // corners pull in a little
        pos.setX(i, pos.getX(i) * pinch); pos.setZ(i, pos.getZ(i) * pinch);
      }
      geo.computeVertexNormals();
      add(geo, mat('cloth'));
      const tuft = add(new THREE.IcosahedronGeometry(0.012, 0), mat('seam')); tuft.position.y = 0.036; tuft.scale.set(1, 0.6, 1);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const t = add(new THREE.ConeGeometry(0.008, 0.035, 8), mat('tassel')); t.position.set(x * 0.235, -0.005, z * 0.235); t.rotation.set(z * 0.9, 0, -x * 0.9);
      }
      break;
    }
    case 'pebble': {
      const geo = new THREE.IcosahedronGeometry(0.03, 0);
      const p = geo.attributes.position;
      const k = [0.85 + rng() * 0.3, 0.7 + rng() * 0.2, 0.9 + rng() * 0.3];
      for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); const n = 0.93 + 0.07 * Math.sin(v.x * 140 + v.y * 90) * Math.cos(v.z * 120); p.setXYZ(i, v.x * k[0] * n, v.y * k[1] * n, v.z * k[2] * n); }
      geo.computeVertexNormals();
      add(geo, mat('stone'));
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
