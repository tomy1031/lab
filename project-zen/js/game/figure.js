// js/game/figure.js — one glass figure. Everything it does is a continuous, human-speed motion in GAME time:
// it walks on its feet, its hands are carried by a speed- and acceleration-limited follower (config FOE.handMax /
// handAcc), and every attack starts in the body long before it arrives. Nothing it does depends on a clock of yours:
// stop, and it stops.
//   walk  : comes to you and punches            throw : aims, then throws a needle (fan: three)
//   guard : a walker behind a pane of glass     master: has your palm (holds up to three shots and pushes them back; it tires as yours
//           does), falls apart and gathers, and then stands before you as your mirror
//   gun / smg / shotgun : shoulder, aim, fire, then move to another spot (walking or rolling)      star : a throw that curves
//   blade : cuts across (duck) or down (step aside)      dash : runs at you in a zigzag      leap : crouches and springs
// They arrive by growing out of the ground, dropping from above, or running in from afar (enter: 'grow' | 'drop' | 'run').
import * as THREE from 'three';
import { FOE } from '../config.js';
import { Vessel } from '../enemy/rig.js';
import { glassPane } from '../gfx/materials.js';
import { makeMesh } from '../objects/items.js';
import { PalmRing } from './parts.js';

const V = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const RANGED = { throw: {}, fan: {}, master: {}, star: { arm: 'star' }, gun: { arm: 'pistol', shots: 1, aim: 0.95 }, smg: { arm: 'smg', shots: 5, gap: 0.16, aim: 1.05 }, shotgun: { arm: 'shotgun', shots: 1, aim: 1.15 } };
const DROP = { gun: 'pistol', smg: 'smg', shotgun: 'shotgun', blade: 'katana', star: 'star' };
const JOINTS = ['head', 'chest', 'pelvis', 'elL', 'haL', 'elR', 'haR', 'knL', 'ftL', 'knR', 'ftR', 'shL', 'shR'];
export { JOINTS };
let nextId = 1;

// a hand that can only move like a hand
class Follower {
  constructor(p) { this.p = p.clone(); this.v = V(); }
  to(goal, dt) {
    if (dt <= 0) return;
    const d = V().subVectors(goal, this.p), L = d.length();
    // the fastest speed from which it can still stop at the goal
    const want = Math.min(FOE.handMax, Math.sqrt(2 * FOE.handAcc * 0.7 * L), L / dt);
    const wv = L > 1e-6 ? d.multiplyScalar(want / L) : V();
    const dv = wv.sub(this.v), a = dv.length(), max = FOE.handAcc * dt;
    if (a > max) dv.multiplyScalar(max / a);
    this.v.add(dv); this.p.addScaledVector(this.v, dt);
  }
}

// everything about him that changes from one moment to the next
const STAYS = new Set(['id', 'kind', 'hp', 'dead', 'gone', 'spec', 'ranged', 'rig', 'hands', 'past', 'later', 'isGun', 'flip', 'tint', 'lastEdge', 'lastFist']), plain = (v) => v && Object.getPrototypeOf(v) === Object.prototype;
const keep = (v) => v?.isVector3 ? v.clone() : plain(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, keep(x)])) : v, keeps = (v) => v === null || ['number', 'string', 'boolean'].includes(typeof v) || v.isVector3 || plain(v);
const between = (a, b, k) => a?.isVector3 && b?.isVector3 ? a.clone().lerp(b, k) : typeof a === 'number' && typeof b === 'number' && Math.abs(b - a) < 1 ? a + (b - a) * k : plain(a) && plain(b) ? Object.fromEntries(Object.keys(a).map((n) => [n, between(a[n], b[n], k)])) : keep(a);

export class Figure {
  constructor(scene, spec, rng) {
    this.bladeDir = new THREE.Vector3(0, 1, 0); this.bladeGoal = new THREE.Vector3(0.1, 0.75, 0.6);
    this.id = nextId++; this.kind = spec.k; this.rng = rng; this.spec = spec;
    this.rig = new Vessel(scene, { seed: this.id });
    const a = (spec.a || 0) * Math.PI / 180, d = spec.d || 4;
    this.pos = new THREE.Vector3(Math.sin(a) * d, spec.y || 0, -Math.cos(a) * d);
    this.yaw = Math.atan2(-this.pos.x, -this.pos.z);
    this.state = 'grow'; this.t = 0; this.wait = spec.first ?? 0.3;
    this.hp = spec.hp || (this.kind === 'master' ? 4 : 1); if (this.kind === 'master') { this.power = 1; this.held = []; this.ring = new PalmRing(scene, 0.24); this.tint = 0x2c4a9c; this.rig.mat.userData.uniforms.uGlass.value.set(this.tint); }   // the last one is made of the same stuff as your own hands
    this.side = spec.side || (rng() < 0.5 ? -1 : 1);
    this.hands = { L: new Follower(new THREE.Vector3(-0.17, 1.12, 0.22)), R: new Follower(new THREE.Vector3(0.17, 1.12, 0.22)) };
    this.gait = rng() * 6; this.speed = 0; this.aim = V(); this.threat = null; this.palmCool = 0.2;
    this.push = V();
    this.ranged = RANGED[this.kind] || null; this.isGun = !!this.ranged?.shots; this.home = this.pos.clone(); this.goal = null;
    const arm = this.ranged?.arm || (this.kind === 'blade' ? 'katana' : null); if (arm) { this.weapon = makeMesh(arm); this.rig.carries(this.weapon, arm); scene.add(this.weapon); }
    if (spec.perch) { this.spot = this.pos.clone(); this.path = (spec.path || []).map((p) => new THREE.Vector3(...p)); }   // stands on a pole over the clouds (gfx/sky.js); path: the poles between him and you
    this.flip = !!spec.ceil;   // stands on what hangs above: the wrong way up, or you are
    this.enter = spec.enter || 'grow'; this.fall = 0;
    if (this.enter === 'drop') { this.state = 'drop'; this.fall = 4.2; } else if (this.enter === 'run') { const o = this.pos.clone().setY(0).normalize().multiplyScalar(5.5); this.pos.add(o); this.state = 'runin'; }
    if (this.kind === 'guard') { this.pane = glassPane(0.52, 0.86); scene.add(this.pane); }
    this.dead = false; this.gone = false;
    this.place(0);
  }
  get alive() { return !this.dead; }
  get solid() { return this.alive && this.state !== 'grow' && this.state !== 'gather' && this.state !== 'mirror' && this.state !== 'plunge' && !(this.state === 'drop' && this.fall > 2.6); }
  get melee() { return !this.ranged; }
  get loot() { return DROP[this.kind] || (this.kind === 'master' ? null : 'shard'); }
  world(name, out = V()) { return this.rig.toWorld(this.rig.j[name], out); }

  // what is swinging at you (world): a fist, or the length of a blade as [hand, tip]. Nobody strikes once he is broken
  fist() { return this.alive && this.state === 'strike' && this.kind !== 'blade' ? this.world('ha' + this.arm) : null; }
  edge() { if (this.dead || this.kind !== 'blade' || this.state !== 'cut') return null; const a = this.world('haR'); return [a, a.clone().addScaledVector(this.bladeDir, 0.78)]; }

  whole() { this.wreck?.remove(); this.wreck = null; this.rig.skin.visible = true; }
  gassho() { if (this.dead) return; this.whole(); if (this.ring) this.ring.g.visible = false; this.state = 'gassho'; this.t = 0; this.threat = null; if (this.weapon) { this.weapon.parent?.remove(this.weapon); this.weapon.scale.setScalar(1e-4); this.weapon.updateMatrixWorld(true); } this.pane?.parent?.remove(this.pane); this.weapon = this.pane = null; }
  stagger(dir, dist = 0.5) {
    if (this.dead || this.state === 'plunge') return;
    this.state = 'stagger'; this.t = 0; this.threat = null; this.roll = 0;
    this.push.copy(dir).setY(0); if (this.push.lengthSq() > 1e-6) this.push.normalize().multiplyScalar(dist * 2 / FOE.stagger);
  }

  // returns 'pane' | 'kill' | 'reform'. hit: where and how (enemy/shards.js)
  struck(dir, hit = {}) {
    if (this.pane) { const p = this.pane; this.pane = null; p.parent?.remove(p); this.stagger(dir, 0.55); this.brokePane = p.position.clone(); return 'pane'; }
    if (this.held) { for (const q of this.held) if (!q.gone) q.fire(new THREE.Vector3(0, -1, 0), 1.2, 'player'); this.held = []; this.ring.g.visible = false; }
    if (--this.hp > 0) { this.wreck?.remove(); this.wreck = this.rig.scatter(dir.clone().normalize(), hit); this.rig.skin.visible = false; return 'reform'; }
    this.dead = true; this.t = 0; this.threat = null; this.weapon?.parent?.remove(this.weapon); this.rig.shatter(dir.clone().normalize(), 1, 0, hit);   // whoever stood overhead falls to your side once he is broken (Game.pour)
    return 'kill';
  }
  // two who are one (Game.shatterFoe): broken alone he lies there for a moment, and gathers again where he stood …
  lie(now, open) { this.state = 'gather'; this.t = 0; this.open = open; this.brokeAt = now; this.wait = 0.8; this.threat = null; }
  // … unless the other one breaks while he lies there
  finish() { const w = this.wreck; this.wreck = null; this.dead = true; this.t = 0; this.threat = null; this.weapon?.parent?.remove(this.weapon); this.rig.alive = false; this.rig.wreck = w; this.rig.group.visible = false; if (w) w.life = w.t + 1.5; }
  // the last of him: whatever you do, he does, on the other side of a plane between you. g: { p, n (toward you) }, k: how much of him is there
  mirror(dt, me, g, k) {
    const rig = this.rig, over = (v) => v.addScaledVector(g.n, -2 * v.dot(g.n)), at = (p) => over(p.clone().sub(g.p)).add(g.p), h = at(me.pos), far = -V().subVectors(h, g.p).dot(g.n); if (far < 0.32) h.addScaledVector(g.n, far - 0.32);
    this.state = 'mirror'; this.threat = null; this.roll = this.fall = 0; const s = Math.min(1.2, Math.max(0.72, me.eye / 1.62)), was = this.pos.clone(); this.pos.set(h.x, 0, h.z).addScaledVector(g.n, -0.03 * s);
    const f = over(new THREE.Vector3(0, 0, -1).applyQuaternion(me.quat)), u = over(new THREE.Vector3(0, 1, 0).applyQuaternion(me.quat)), base = Math.atan2(g.n.x, g.n.z); let a = Math.atan2(f.x, f.z) - base; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw = base + Math.max(-0.7, Math.min(0.7, a * 0.45));
    this.vel ||= V(); if (dt > 0) this.vel.lerp(V().subVectors(this.pos, was).divideScalar(dt).clampLength(0, 1.6), 1 - Math.exp(-dt * 10)); this.speed = this.vel.length() < 0.06 ? 0 : this.vel.length();
    rig.twist = 0; rig.lean = 0.04; rig.crouch = Math.max(0, Math.min(2.7, (1.62 - h.y / s) / 0.2375)); rig.group.scale.setScalar(s);
    rig.group.position.copy(this.pos); rig.group.rotation.set(0, this.yaw, 0); rig.body.rotation.z = 0; rig.body.position.set(0, 0, 0); rig.group.updateMatrixWorld(true);
    me.hands.forEach((q, i) => { const o = this.hands[i ? 'R' : 'L'], to = q ? rig.toLocal(at(q)) : new THREE.Vector3(i ? 0.2 : -0.2, 0.85, 0.08); o.v.set(0, 0, 0); o.p.lerp(to, k < 1 ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 60)); });
    this.place(dt);
    // his head turns and tilts as yours does
    const Q = new THREE.Quaternion().setFromAxisAngle(UP, -this.yaw), z = f.applyQuaternion(Q).normalize(), x = V().crossVectors(u.applyQuaternion(Q), z).normalize(); rig.parts.head.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, V().crossVectors(z, x), z)); rig.updateWorld();
    if (this.wreck) { if (k < 0.3) this.wreck.update(Math.max(0, k - (this.gk || 0)) * 1.6, true); else this.wreck.gather((k - 0.3) / 0.7, rig.bits); this.gk = k; if (k >= 1) this.whole(); }
  }
  // no pieces fall: he goes up as snow
  rise(at) { this.hp = 1; this.struck(new THREE.Vector3(0, 1e-3, 0), { at }); Object.assign(this.rig.wreck, { up: -1, end: 60, life: 3 }); for (const d of this.rig.debris) { d.wait *= 1.6; d.v.set((Math.random() - 0.5) * 0.7, 0.1 + Math.random() * 0.7, (Math.random() - 0.5) * 0.7); d.w.multiplyScalar(0.35); } }
  // the master falls apart and gathers himself somewhere else
  reformAt(angle, dist) {
    this.pos.set(Math.sin(angle) * dist, 0, -Math.cos(angle) * dist); this.state = 'gather'; this.t = 0; this.wait = 0.5; this.threat = null; this.palmCool = 0.6; this.power = 1; this.spec = { ...this.spec, rest: (this.spec.rest || FOE.rest).map((x) => x * 0.72) };   // and he is quicker to come at you
    this.yaw = Math.atan2(-this.pos.x, -this.pos.z);
  }

  update(gdt, ctx) {
    if (this.state === 'mirror' && !this.dead) return;   // Game.face moves him
    if (this.dead) { if (this.rig.updateDebris(gdt, null)) this.gone = true; return; }
    this.t += gdt; this.palmCool -= gdt; if (this.flip && ctx.hang) this.pos.y = ctx.hang.y;
    const rig = this.rig, head = ctx.head;
    const to = V().subVectors(head, this.pos).setY(0), dist = to.length(), dir = to.clone().divideScalar(dist || 1);
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    let L = new THREE.Vector3(-0.17, 1.14 + Math.sin(this.gait * 2) * 0.01, 0.24), R = new THREE.Vector3(0.17, 1.14 + Math.cos(this.gait * 2) * 0.01, 0.24);
    let lean = 0.05, crouch = 0.1, vel = V(), twist = 0;
    const melee = this.melee, fast = this.kind === 'dash';
    rig.group.scale.setScalar(1); if (this.held && this.state !== 'stop') this.power = Math.min(1, this.power + gdt * 0.22);

    switch (this.state) {
      case 'grow': {
        const k = smooth(this.t / FOE.grow); rig.group.scale.setScalar(Math.max(0.02, k));
        if (this.t >= FOE.grow) { this.state = 'move'; this.t = 0; }
        break;
      }
      case 'gather': {   // his splinters lie where he broke; then they come together where he is going to stand
        if (this.t < 0.5) this.wreck?.update(gdt, true); else this.wreck?.gather((this.t - 0.5) / 0.95, rig.bits); if (this.t >= 1.5) { this.whole(); this.state = 'move'; this.t = 0; } break;
      }
      case 'gassho': {   // you have sat down: it puts its palms together, bows, and is gone
        const k = smooth(this.t / 0.9), e = smooth((this.t - 1.7) / 0.9); L.lerp(new THREE.Vector3(-0.022, 1.3, 0.27), k); R.lerp(new THREE.Vector3(0.022, 1.3, 0.27), k); lean = 0.55 * smooth((this.t - 0.8) / 0.7); this.threat = null; this.roll = 0; this.fall = Math.max(0, this.fall - 2 * gdt); rig.group.scale.setScalar(Math.max(0.01, 1 - e)); if (this.t > 2.6) this.gone = true; break;
      }
      case 'drop': {   // from above: the shadow is there first
        this.fallV = Math.min(3.4, (this.fallV || 0) + 6.5 * gdt); this.fall = Math.max(0, this.fall - this.fallV * gdt); L.set(-0.45, 1.6, 0.05); R.set(0.45, 1.6, 0.05); crouch = 0.4;
        if (this.fall <= 0) { this.state = 'land'; this.t = 0; ctx.event('land', this); }
        break;
      }
      case 'land': { const k = smooth(this.t / 0.7); crouch = 1.7 * (1 - k); lean = 0.6 * (1 - k); L.set(-0.3, 0.75, 0.3).lerp(new THREE.Vector3(-0.17, 1.14, 0.24), k); if (this.t >= 0.7) { this.state = 'move'; this.t = 0; } break; }
      case 'runin': {
        const h = V().subVectors(this.home, this.pos).setY(0), l = h.length(); vel.copy(h).multiplyScalar(Math.min(2.4, l * 2.5) / (l || 1)); lean = 0.5; const sw = Math.sin(this.gait) * 0.28; L.set(-0.2, 1.2, 0.2 + sw); R.set(0.2, 1.2, 0.2 - sw);
        if (l < 0.35) { this.state = 'move'; this.t = 0; } break;
      }
      case 'crouch': {   // leap: a long, clear crouch
        const k = smooth(this.t / 0.7); crouch = 1.6 * k; lean = 0.35 * k; L.set(-0.3, 0.95, -0.25); R.set(0.3, 0.95, -0.25);
        if (this.t >= 0.7) { this.state = 'leap'; this.t = 0; this.from = this.pos.clone(); this.to = head.clone().setY(this.pos.y).addScaledVector(dir, -1.0); ctx.event('leap', this); } break;
      }
      case 'leap': {
        const k = Math.min(1, this.t / 1.0); this.pos.lerpVectors(this.from, this.to, k); this.fall = Math.sin(Math.PI * k) * 1.05; crouch = 0.5 + 0.9 * k * k; lean = 0.3; L.set(-0.4, 1.7, 0.15); R.set(0.4, 1.7, 0.15);
        if (k >= 1) { this.fall = 0; this.state = 'land'; this.t = 0.15; this.wait = 0.15; this.leapt = true; ctx.event('land', this); } break;
      }
      case 'hop': {
        const k = Math.min(1, this.t / (fast ? 0.8 : 1.0)); this.pos.lerpVectors(this.from, this.to, k); this.fall = Math.sin(Math.PI * k) * 0.62 + 1e-6; crouch = 0.5 + 0.7 * k * k; lean = 0.25; L.set(-0.5, 1.45, 0.05); R.set(0.5, 1.45, 0.05);
        if (k >= 1) { this.fall = 0; this.state = 'move'; this.t = 0; this.wait = fast ? 0.15 : 0.45; ctx.event('perched', this); } break;
      }
      case 'plunge': {   // nothing under him
        this.fallV = (this.fallV || 0) + 5.5 * gdt; this.fall -= this.fallV * gdt; vel.copy(this.push).multiplyScalar(0.45); const w = Math.sin(this.t * 9) * 0.25; L.set(-0.5, 1.75 + w, 0.1); R.set(0.5, 1.75 - w, 0.1); lean = -0.5; if (this.t >= 0.95) ctx.event('fallen', this); break;
      }
      case 'cutup': {   // blade: raised high (down-cut) or drawn out to the side (cross-cut)
        const k = smooth(this.t / 0.85); this.track(head, gdt, 1.2); if (this.cross) { R.lerp(new THREE.Vector3(0.52, 1.42, -0.12), k); this.bladeGoal.set(0.95, 0.25, -0.35); twist = -0.7 * k; } else { R.lerp(new THREE.Vector3(0.12, 1.85, 0.02), k); this.bladeGoal.set(0.05, 0.8, -0.65); lean = -0.3 * k; } L.set(-0.12, 1.25, 0.3); crouch = 0.1 + 0.3 * k;
        this.threat = { from: this.world('haR'), to: this.aim.clone(), k, kind: 'fist' }; if (this.t >= 0.85) { this.state = 'cut'; this.t = 0; ctx.event('strike', this); } break;
      }
      case 'cut': {
        const k = smooth(this.t / 0.62), y = Math.min(1.75, Math.max(0.9, rig.toLocal(this.aim, V()).y)); crouch = 0.4; lean = 0.55 * k;
        if (this.cross) { R.set(0.52, 1.42, -0.12).lerp(new THREE.Vector3(-0.34, y - 0.06, 0.42), k); const a = 1.35 - 2.5 * k; this.bladeGoal.set(Math.sin(a), 0.05, Math.cos(a)); twist = -0.7 + 1.5 * k; } else { R.set(0.12, 1.85, 0.02).lerp(new THREE.Vector3(0.04, 0.95, 0.5), k); const a = 1.9 - 2.5 * k; this.bladeGoal.set(0, Math.sin(a), Math.cos(a)); }
        L.copy(R).add(new THREE.Vector3(-0.08, -0.08, -0.06)); if (dist > 0.95) vel.copy(dir).multiplyScalar(0.8 * Math.sin(Math.PI * Math.min(1, this.t / 0.62)));
        this.threat = { from: this.world('haR'), to: this.aim.clone(), k: 1, kind: 'fist' }; if (this.t >= 0.62) { this.state = 'recover'; this.t = 0; this.threat = null; ctx.event('miss', this); } break;
      }
      case 'shoulder': {   // a gun comes up, follows you, and stops following just before it fires
        const D = this.ranged.aim, k = smooth(this.t / (D * 0.6)); if (this.t < D - 0.22) this.track(head, gdt, 2.4); const g = rig.toLocal(this.aim, V()), y = 1.38 + Math.max(-0.3, Math.min(0.3, (g.y - 1.38) * 0.35));
        R.lerp(new THREE.Vector3(0.08, y, 0.5), k); L.lerp(new THREE.Vector3(0.02, y - 0.05, 0.46), k); crouch = 0.1 + 0.25 * k; lean = 0.1;
        this.threat = { from: this.muzzle(), to: this.aim.clone(), k: Math.min(1, this.t / D), kind: 'needle' };
        if (this.t >= D) { this.state = 'fire'; this.t = 0; this.fired = 0; } break;
      }
      case 'fire': {
        const n = this.ranged.shots, gap = this.ranged.gap || 0.2, kick = Math.max(0, 1 - (this.t - (this.fired - 1) * gap) / 0.18), g = rig.toLocal(this.aim, V()), y = 1.38 + Math.max(-0.3, Math.min(0.3, (g.y - 1.38) * 0.35)); R.set(0.08, y + 0.05 * kick, 0.5 - 0.07 * kick); L.set(0.02, y - 0.05, 0.46 - 0.05 * kick); crouch = 0.35; lean = -0.12 * kick;
        this.threat = this.fired < n ? { from: this.muzzle(), to: this.aim.clone(), k: 1, kind: 'needle' } : null;
        if (this.fired < n && this.t >= this.fired * gap) { const side2 = this.fired - (n - 1) / 2, a = this.aim.clone().addScaledVector(side, n > 1 ? side2 * 0.17 : 0); ctx.shoot(this, this.muzzle(), a); this.fired++; }
        if (this.t >= n * gap + 0.25) { this.threat = null; this.state = 'move'; this.t = 0; const [a, b] = this.spec.rest || FOE.rest; this.wait = this.rng.range(a, b); this.newSpot(ctx); } break;
      }
      case 'roll': {   // aside, over the shoulder
        const k = Math.min(1, this.t / 1.05); this.roll = smooth(k); crouch = 1.5 * Math.sin(Math.PI * k); lean = 0.9 * Math.sin(Math.PI * k); L.set(-0.1, 0.9, 0.3); R.set(0.1, 0.9, 0.3); vel.copy(side).multiplyScalar(this.rollDir * 1.7 * Math.sin(Math.PI * k)); if (k >= 1) { this.roll = 0; this.state = 'move'; this.t = 0; } break;
      }
      case 'move': {
        this.wait -= gdt; if (this.path?.length) {   // from pole to pole; whoever pushes him now pushes him off
          const n = this.path[0]; this.poise = this.wait > 0 || ctx.foes.some((f) => f !== this && f.alive && (f.spot || f.pos).distanceTo(n) < 0.5) ? 0 : (this.poise || 0) + gdt; crouch = 0.1 + 1.1 * smooth(this.poise / 0.5); lean = 0.3 * smooth(this.poise / 0.5);
          if (this.poise > 0.5) { this.path.shift(); this.poise = 0; this.from = this.pos.clone(); this.to = n.clone(); this.spot = n.clone(); this.state = 'hop'; this.t = 0; ctx.event('hop', this); } break; }
        if (melee) {
          const crowd = ctx.foes.some((f) => f !== this && f.alive && f.kind !== 'throw' && f.pos.distanceTo(head.clone().setY(f.pos.y)) < dist - 0.05 && f.pos.distanceTo(this.pos) < 0.85);
          const stop = crowd ? 1.9 : this.kind === 'blade' ? (ctx.cat ? 1.04 : 1.25) : FOE.reach, pace = fast ? 2.2 : FOE.walk;
          if (this.kind === 'leap' && !this.leapt && dist < 3.6 && dist > 2 && ctx.mayAttack(this)) { this.state = 'crouch'; this.t = 0; ctx.event('windup', this); break; }
          if (Math.abs(dist - stop) < 0.35 && this.wait > 0.12) vel.copy(side).multiplyScalar(this.pace(0.7));
          if (dist > stop + 0.04) { vel.addScaledVector(dir, Math.min(pace, (dist - stop) * 3)); if (fast && dist > 1.5) vel.addScaledVector(side, Math.sin(this.t * 2.6 + this.id) * 1.5); if (fast) lean = 0.45; }
          else if (dist < stop - 0.15) vel.addScaledVector(dir, this.spot ? 0 : -0.5);
          else if (!crowd && this.wait <= 0 && ctx.mayAttack(this)) { this.state = this.kind === 'blade' ? 'cutup' : 'windup'; this.t = 0; this.cross = this.kind === 'blade' && (this.cuts = (this.cuts || 0) + 1) % 2 === 1; this.arm = this.kind === 'blade' ? 'R' : this.side > 0 ? 'R' : 'L'; this.side *= -1; this.aim.copy(head); ctx.event('windup', this); }
          // walking arms
          const sw = Math.sin(this.gait) * (fast ? 0.26 : 0.12) * Math.min(1, this.speed); L.z += sw; R.z -= sw;
        } else {
          if (this.goal) { const h = V().subVectors(this.goal, this.pos).setY(0), l = h.length(); if (l < 0.12) this.goal = null; else vel.copy(h).multiplyScalar(Math.min(FOE.walk * 1.15, l * 3) / l); }
          else vel.copy(side).multiplyScalar(this.pace(this.pos.y > 0.1 ? 0.45 : 0.95));
          if (this.wait <= 0 && ctx.mayAttack(this)) { this.state = this.isGun ? 'shoulder' : 'aim'; this.t = 0; this.arm = 'R'; this.aim.copy(head); ctx.event('aim', this); }
          else if (this.isGun && !this.flip && !this.spot && this.wait > 0.6) { const n = ctx.dodge(this); if (n && !this.rolls && !this.spec.steady) { this.rolls = 1; this.state = 'roll'; this.t = 0; this.rollDir = n; this.goal = null; } }
        }
        // the master raises a palm at what you send back
        if (this.kind === 'master' && this.palmCool <= 0 && this.power > 0.3 && ctx.incoming(this, 1.5).length) { this.state = 'stop'; this.t = 0; this.still = 0; }
        break;
      }
      case 'windup': {
        const k = smooth(this.t / FOE.windup), s = this.arm === 'R' ? 1 : -1;
        this.track(head, gdt, 1.2);
        const h = new THREE.Vector3(0.3 * s, 1.36, -0.2); (s > 0 ? R : L).lerp(h, k);
        lean = -0.35 * k; crouch = 0.1 + 0.25 * k; twist = -0.55 * s * k;
        this.threat = { from: this.world('ha' + this.arm), to: this.aim.clone(), k, kind: 'fist' };
        if (this.t >= FOE.windup) { this.state = 'strike'; this.t = 0; ctx.event('strike', this); }
        break;
      }
      case 'strike': {
        const k = smooth(this.t / FOE.strike), s = this.arm === 'R' ? 1 : -1;
        const goal = rig.toLocal(this.aim, V()); goal.z += 0.12;
        const start = new THREE.Vector3(0.3 * s, 1.36, -0.2);
        (s > 0 ? R : L).copy(start.lerp(goal, k));
        lean = -0.35 + 1.15 * k; crouch = 0.35; twist = s * (-0.55 + 1.1 * k);
        if (dist > 0.52) vel.copy(dir).multiplyScalar(0.75 * Math.sin(Math.PI * Math.min(1, this.t / FOE.strike)));
        this.threat = { from: this.world('ha' + this.arm), to: this.aim.clone(), k: 1, kind: 'fist' };
        if (this.t >= FOE.strike) { this.state = 'recover'; this.t = 0; this.threat = null; ctx.event('miss', this); }
        break;
      }
      case 'recover': {
        const k = smooth(this.t / FOE.recover); lean = 0.6 * (1 - k); crouch = 0.35 - 0.2 * k;
        if (this.t > 0.25 && dist < FOE.reach) vel.copy(dir).multiplyScalar(-0.35);
        if (this.t >= FOE.recover) { this.state = 'move'; this.t = 0; this.wait = this.rng.range(0.3, 0.9); }
        break;
      }
      case 'aim': {
        const k = smooth(this.t / (FOE.aim * 0.75));
        if (this.t < FOE.aim - 0.25) this.track(head, gdt, 2.2);
        R.lerp(new THREE.Vector3(0.3, 1.72, -0.18), k); L.lerp(new THREE.Vector3(-0.12, 1.42, 0.42), k);
        lean = -0.3 * k; twist = -0.5 * k;
        this.threat = { from: this.world('haR'), to: this.aim.clone(), k: Math.min(1, this.t / FOE.aim), kind: 'needle' };
        if (this.t >= FOE.aim) { this.state = 'swing'; this.t = 0; this.shot = false; }
        break;
      }
      case 'swing': {
        const k = smooth(this.t / FOE.swing);
        R.set(0.3, 1.72, -0.18).lerp(new THREE.Vector3(0.1, 1.42, 0.52), k); L.set(-0.2, 1.1, 0.1);
        lean = -0.3 + 0.8 * k; twist = -0.5 + 0.9 * k;
        this.threat = { from: this.world('haR'), to: this.aim.clone(), k: 1, kind: 'needle' };
        if (!this.shot && k >= 0.8) { this.shot = true; ctx.shoot(this, this.world('haR'), this.aim.clone()); }
        if (this.t >= FOE.swing) { this.state = 'move'; this.t = 0; this.threat = null; const [a, b] = this.spec.rest || FOE.rest; this.wait = this.rng.range(a, b); if (this.kind !== 'master') this.newSpot(ctx); }
        break;
      }
      case 'stop': {   // his palm: what flies into it hangs there, as before yours; then it all comes back
        L.set(-0.04, 1.42, 0.54); lean = 0.12; crouch = 0.3; R.set(0.2, 1.05, 0.05); this.still += gdt; const p = this.world('haL'), n = V().subVectors(head, p).normalize(); p.addScaledVector(n, 0.16);
        for (const q of ctx.incoming(this, 1.0)) { if (this.power <= 0.3 || this.held.length >= 3) break; this.power -= 0.3 + 0.12 * (q.rally || 0); this.still = 0; if (this.ring) this.ring.pulse = 1; if (q.type) ctx.smash(q); else { q.hold(this); this.held.push(q); } ctx.event('mstop', this); }
        this.held = this.held.filter((q) => !q.gone); this.held.forEach((q, i) => { const g = p.clone().add(new THREE.Vector3([0, -0.1, 0.1][i], [0.05, -0.04, -0.06][i], 0)); q.pos.lerp(g, 1 - Math.exp(-gdt * 12)); q.prev.copy(q.pos); q.dir.lerp(n, 1 - Math.exp(-gdt * 5)).normalize(); q.sync(); });
        this.threat = this.held.length ? { from: p, to: head.clone(), k: Math.min(1, this.still / 1.0), kind: 'needle' } : null;
        if (this.still > (this.held.length ? 1.0 : 0.45)) { if (this.held.length) { ctx.sendBack(this, this.held); this.held = []; this.state = 'shove'; } else this.state = 'move'; this.t = 0; this.threat = null; this.palmCool = 0.35; this.wait = Math.max(this.wait, 1.3); }
        break;
      }
      case 'shove': { const k = smooth(this.t / 0.3); L.set(-0.04, 1.42, 0.54 + 0.1 * k); R.set(0.2, 1.05, 0.05); lean = 0.12 + 0.3 * k; crouch = 0.3; if (this.t > 0.45) { this.state = 'move'; this.t = 0; } break; }
      case 'stagger': {
        const k = smooth(this.t / FOE.stagger); lean = -0.75 * (1 - k); crouch = 0.35 * (1 - k); vel.copy(this.push).multiplyScalar(1 - k);
        L.set(-0.4, 1.25, 0.05).lerp(new THREE.Vector3(-0.17, 1.14, 0.24), k); R.set(0.4, 1.25, 0.05).lerp(new THREE.Vector3(0.17, 1.14, 0.24), k);
        if (this.spot && this.t > 0.28) { this.state = 'plunge'; this.t = 0; this.fallV = 0; this.fall = 0; ctx.event('plunge', this); break; }
        if (this.t >= FOE.stagger) { this.state = 'move'; this.t = 0; this.wait = 0.5; }
        break;
      }
    }
    if (this.pane) L.set(-0.02, 1.16, 0.42);
    if (this.ring) { const p = this.world('haL'), n = V().subVectors(head, p).normalize(); this.ring.update(gdt, this.state === 'stop' || this.state === 'shove', p.addScaledVector(n, 0.1), n, this.power); }
    // keep apart
    for (const f of ctx.foes) if (f !== this && f.alive && f.flip === this.flip) { const d = V().subVectors(this.pos, f.pos).setY(0), l = d.length(); if (l < 0.7 && l > 1e-3) vel.addScaledVector(d.divideScalar(l), (0.7 - l) * 2); }
    if (ctx.rail && this.state !== 'stagger' && ctx.rail.gate(this.pos, vel)) { vel.z = 0; if (this.vel) this.vel.z *= Math.exp(-12 * gdt); }
    // on a pole nobody walks about. Who has come to the last one may step onto your stones, straight at you
    if (this.spot && !['stagger', 'plunge', 'hop', 'leap'].includes(this.state)) { if (this.ranged || this.path.length) vel.subVectors(this.spot, this.pos).setY(0).multiplyScalar(3); else { const k = vel.dot(dir); vel.copy(dir).multiplyScalar(dist > 1.16 && k < 0 ? 0 : k); } }
    // the body cannot change speed at once either
    this.vel ||= V(); const dv = V().subVectors(vel, this.vel), lim = (fast ? 9 : 5) * gdt; if (dv.length() > lim) dv.setLength(lim); this.vel.add(dv);
    this.pos.addScaledVector(this.vel, gdt); this.speed = this.vel.length();
    let dy = Math.atan2(dir.x, dir.z) - this.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    this.yaw += Math.max(-FOE.turn * gdt, Math.min(FOE.turn * gdt, dy));
    this.hands.L.to(L, gdt); this.hands.R.to(R, gdt);
    const e = 1 - Math.exp(-7 * gdt);
    rig.lean += (lean - rig.lean) * e; rig.crouch += (crouch - rig.crouch) * e; rig.twist = (rig.twist || 0) + (twist - (rig.twist || 0)) * e;
    this.place(gdt);
  }
  // side to side around where it belongs; turns round at the end of its beat
  pace(v) { this.beat ||= this.side; const a = Math.atan2(this.pos.x, -this.pos.z), h = Math.atan2(this.home.x, -this.home.z), w = (this.pos.y > 0.1 ? 0.3 : this.melee ? 0.5 : 0.95) / Math.max(1, Math.hypot(this.pos.x, this.pos.z)); const off = Math.atan2(Math.sin(a - h), Math.cos(a - h)); if (off > w) this.beat = -1; else if (off < -w) this.beat = 1; return this.beat * v; }
  // after an attack: somewhere else, a step or two to the side, never closer than 3 m
  newSpot(ctx) { if (this.pos.y > 0.1 || this.spot) return; const a = Math.atan2(this.home.x, -this.home.z) + this.rng.range(-0.26, 0.26), d = Math.max(3.2, this.home.length() * this.rng.range(0.82, 1.05)); this.goal = new THREE.Vector3(Math.sin(a) * d, 0, -Math.cos(a) * d); ctx.rail?.keep(this.goal, this.home); }
  muzzle() { const h = this.world('haR'); return h.addScaledVector(V().subVectors(this.aim, h).normalize(), 0.24).add(new THREE.Vector3(0, this.flip ? -0.05 : 0.05, 0)); }
  track(head, gdt, rate) { this.aim.lerp(head, 1 - Math.exp(-rate * gdt)); }

  // feet: a gait driven by the distance walked, so the soles do not slide
  place(gdt) {
    const rig = this.rig, sp = this.speed;
    const f = V().copy(this.vel || V()).applyAxisAngle(UP, -this.yaw);
    if (this.flip) f.x *= -1;
    this.gait += sp * gdt * (1 / 0.3);
    const w = Math.min(1, sp / 0.5), fx = sp > 1e-3 ? f.x / sp : 0, fz = sp > 1e-3 ? f.z / sp : 1;
    for (const [s, ph, sx, z0] of [['L', 0, -0.12, -0.12], ['R', Math.PI, 0.12, 0.13]]) {
      const c = Math.cos(this.gait + ph) * 0.3 * w, lift = Math.max(0, -Math.sin(this.gait + ph)) * 0.13 * w;
      // a foot moves like a foot too
      const q = V().set(sx + c * fx, 0.06 + lift, z0 * (1 - w) + c * fz), was = (this.sole ||= {})[s] ||= q.clone(), d = q.sub(was), m = 2.7 * gdt; if (d.length() > m) d.setLength(m); was.add(d); rig.foot[s].copy(was);
    }
    rig.bob = -Math.abs(Math.cos(this.gait)) * 0.025 * w;
    rig.handTarget.L.copy(this.hands.L.p); rig.handTarget.R.copy(this.hands.R.p);
    const ro = (this.roll || 0) * Math.PI * 2 * (this.rollDir || 1) * -1, c = 0.5; rig.body.rotation.z = ro; rig.body.position.set(-Math.sin(ro) * -c, c - Math.cos(ro) * c, 0);
    if (this.fall) { const k = Math.min(1, this.fall / 0.4); rig.foot.L.y += 0.12 * k; rig.foot.R.y += 0.05 * k; }
    rig.group.position.copy(this.pos); rig.group.position.y += this.fall || 0; { const u = rig.shadow.material.userData.u; u.uGround.value = this.pos.y; u.uFoot.value = this.pos.y + (this.fall || 0); u.uUp.value = this.flip ? -1 : 1; } rig.group.rotation.set(0, this.yaw + (rig.twist || 0) * (this.flip ? -0.35 : 0.35), this.flip ? Math.PI : 0);
    rig.pose(gdt); rig.updateWorld();
    if (this.weapon) {
      const h = this.world('haR'); this.weapon.position.copy(h); this.weapon.visible = !['grow', 'gather'].includes(this.state) && !(this.kind === 'star' && this.state === 'move' && this.wait > 0.5); this.weapon.scale.setScalar(this.weapon.visible ? 1 : 1e-4);   // not shown: not in his shadow either
      if (this.kind === 'blade') { this.bladeGoal ||= new THREE.Vector3(0.1, 0.75, 0.6); if (!['cutup', 'cut'].includes(this.state)) this.bladeGoal.set(0.1, 0.75, 0.6); this.bl ||= this.bladeGoal.clone(); this.bl.lerp(this.bladeGoal.clone().normalize(), 1 - Math.exp(-(this.state === 'cut' ? 16 : 6) * gdt)).normalize(); this.bladeDir = this.bl.clone().transformDirection(rig.body.matrixWorld); }
      const d = this.kind === 'blade' ? this.bladeDir : ['shoulder', 'fire'].includes(this.state) ? V().subVectors(this.aim, h).normalize() : new THREE.Vector3(0, -0.35, 1).transformDirection(rig.body.matrixWorld);
      this.weapon.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), d, Math.abs(d.y) > 0.97 ? new THREE.Vector3(1, 0, 0) : this.flip ? DOWN : UP));
    }
    if (this.pane) { const h = this.world('haL'); this.pane.position.copy(h).addScaledVector(new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 0.06); this.pane.rotation.y = this.yaw; }
  }
  // remember this moment (only while there is a watch that could ask for it), and go back to an earlier one, to the very step
  remember(at) {
    const past = (this.past ||= []), r = this.rig; if (past.length && at - past.at(-1).at < 1 / 80) return; /* every frame at 72 a second: a foot in mid-step moves 3 m/s */ const o = {}; for (const k of Object.keys(this)) if (!STAYS.has(k) && this[k] !== undefined && keeps(this[k])) o[k] = keep(this[k]);
    past.push({ at, o, h: keep({ L: this.hands.L.p, R: this.hands.R.p, l: this.hands.L.v, r: this.hands.R.v }), r: keep({ lean: r.lean, crouch: r.crouch, twist: r.twist || 0, sway: r.sway, look: r.headLook, s: r.group.scale.x }) }); if (past.length > 340) past.shift();
  }
  unwind(at) {
    const past = this.past; if (!past?.length || this.wreck) return; let b = null; while (past.length > 1 && past.at(-1).at > at) b = this.later = past.pop(); b ||= this.later; const a = past.at(-1), k = b && b.at > a.at ? Math.min(1, Math.max(0, (at - a.at) / (b.at - a.at))) : 0, mix = (n) => between(a[n], b ? b[n] : a[n], k);
    Object.assign(this, mix('o')); const h = mix('h'), r = mix('r'), g = this.rig; this.hands.L.p.copy(h.L); this.hands.R.p.copy(h.R); this.hands.L.v.copy(h.l); this.hands.R.v.copy(h.r); g.lean = r.lean; g.crouch = r.crouch; g.twist = r.twist; g.sway = r.sway; g.headLook.copy(r.look); g.group.scale.setScalar(r.s); this.lastEdge = this.lastFist = null; this.place(0);
  }
  // 明月に鷺を蔵す: while the world runs he goes into the snow; stand still and he is there. still: 0 … 1. What he carries is always seen,
  // and there is a trace of him while he strikes
  veil(still, dt) {
    const seen = this.dead || ['grow', 'stagger'].includes(this.state), to = seen ? 0 : (1 - still) * (this.threat ? 0.78 : 1), was = this.hid || 0; this.hid = seen ? Math.max(0, was - dt * 9) : was + (to - was) * (1 - Math.exp(-dt * (to > was ? 5 : 8))); if (this.hid > 0.985) this.hid = 1; if (this.hid < 0.015) this.hid = 0;
    const m = this.rig.mat; m.userData.uniforms.uVeil.value = this.dead ? 0 : this.hid; m.depthWrite = this.dead || this.hid < 0.5; this.rig.skin.visible = this.hid < 1 && !this.wreck; this.rig.shadow.material.userData.u.uGone.value = this.hid; this.rig.shadow.visible = this.rig.skin.visible;
  }
  // what he stands on has moved: he moves with it
  ride(y) { const d = y - this.pos.y; if (!d) return; this.pos.y = y; this.rig.group.position.y += d; if (this.weapon) this.weapon.position.y += d; if (this.pane) this.pane.position.y += d; this.rig.updateWorld(); }
  joints(out, o) { for (const n of JOINTS) { const p = this.world(n); out[o++] = p.x; out[o++] = p.y; out[o++] = p.z; } return o; }
  remove() { this.wreck?.remove(); this.wreck = null; this.rig.remove(); if (this.ring) this.ring.g.parent?.remove(this.ring.g); this.pane?.parent?.remove(this.pane); this.weapon?.parent?.remove(this.weapon); }
}
