// js/input.js — keys, gamepads and touch on a PC or phone, and the Quest controllers in VR (poses,
// buttons, thumbsticks, the laser for menus, vibration).
import * as THREE from 'three';
import { clamp } from './course.js';

// how fast keys turn you in the air, and how fast the board squares itself up once you let go (rad/s)
const AIR = { spin: 7.6, flip: 6.4, settle: 7.5 };
const TAU = Math.PI * 2;
const settle = (a, unit, step) => { const to = Math.round(a / unit) * unit; return a + clamp(to - a, -step, step); };

export class Keys {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.steer = 0;
    this.spin = 0;
    this.flip = 0;
    this.charge = 0;
    this.jumpHeld = false;
    this.wasAir = false;
    this.touchY = 0;
    this.touch = null; // −1…1 while a finger is on the steering pad
    this.touchUI = false; // a phone has no key for the tuck: it tucks by itself when you go straight
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
  }
  has(...codes) { return codes.some((c) => this.down.has(c)); }
  took(code) { const h = this.pressed.has(code); this.pressed.delete(code); return h; }
  endFrame() { this.pressed.clear(); }

  // the same kind of intent the body gives, from keys / a gamepad / a finger.
  //   snow: ← → turn, with Shift (or Q / E, the shoulder buttons) the edge digs in; ↑ tuck, ↓ brake,
  //         Space hold and let go = jump, X = boost
  //   air:  ← → spin, ↑ ↓ flips, Z / X grabs. Let go and the board squares up by itself
  intent(dt, rider) {
    const air = rider.air;
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((g) => g && g.connected);
    const ax = gp ? (Math.abs(gp.axes[0]) > 0.15 ? gp.axes[0] : 0) : 0;
    const ay = gp ? (Math.abs(gp.axes[1]) > 0.2 ? gp.axes[1] : 0) : 0;
    const b = (i) => !!(gp && gp.buttons[i] && gp.buttons[i].pressed);
    const sL = this.has('KeyQ') || b(4), sR = this.has('KeyE') || b(5);
    const L = this.has('ArrowLeft', 'KeyA') || b(14) || sL ? 1 : 0, R = this.has('ArrowRight', 'KeyD') || b(15) || sR ? 1 : 0;
    const U = this.has('ArrowUp', 'KeyW') || ay < -0.5 || b(12) || b(7), D = this.has('ArrowDown', 'KeyS') || ay > 0.5 || b(13) || b(1);
    const J = this.has('Space') || b(0), ty = air ? this.touchY || 0 : 0; // a finger pushed up or down in the air: flips
    const want = clamp(R - L + ax + (this.touch || 0), -1, 1);
    const edge = this.has('ShiftLeft', 'ShiftRight') || sL || sR || b(6) || Math.abs(this.touch || 0) > 0.86 ? 1 : 0;
    // in the air: new presses count at once; a key still held from the snow only after a moment
    if (air && !this.wasAir) { this.spin = this.flip = 0; this.held = { x: want !== 0, u: U || ty < -0.7, d: D || ty > 0.7 }; }
    this.wasAir = air;
    if (air) {
      const h = this.held || (this.held = {}), late = rider.airTime > 0.22;
      const up = U || ty < -0.7, dn = D || ty > 0.7;
      if (!want) h.x = false; if (!up) h.u = false; if (!dn) h.d = false;
      if (want && (!h.x || late)) this.spin -= want * AIR.spin * dt; else this.spin = settle(this.spin, Math.PI, AIR.settle * dt);
      const f = (up && !h.u ? 1 : 0) - (dn && !h.d ? 1 : 0);
      if (f) this.flip += f * AIR.flip * dt; else this.flip = settle(this.flip, TAU, AIR.settle * dt);
    }
    this.steer += ((air ? 0 : want) - this.steer) * Math.min(1, dt * (want ? 11 : 14));
    let pop = 0;
    if (J) { this.jumpHeld = true; this.charge = Math.min(1, this.charge + dt / 0.35); }
    else if (this.jumpHeld) { this.jumpHeld = false; if (!air || rider.airTime < 0.16) pop = 0.35 + 0.65 * this.charge; this.charge = 0; }
    // soft landing: Space pressed just now (within 0.3 s), not simply held all the way down
    if (J && !this.wasPress) this.absorbT = 0.3;
    this.wasPress = J;
    this.absorbT = Math.max(0, (this.absorbT || 0) - dt);
    const gL = this.has('KeyZ', 'KeyJ') || b(3), gR = this.has('KeyX', 'KeyK') || b(2);
    const tuck = U || (this.touchUI && Math.abs(want) < 0.3 && !D);
    return {
      lean: this.steer * 0.26, steer: this.steer, edge: air ? 0 : edge,
      crouch: Math.max(tuck && !air ? 0.9 : 0, this.jumpHeld ? 0.4 + this.charge * 0.6 : 0),
      brake: D && !air ? 1 : 0,
      pop, spin: this.spin, flip: this.flip, grab: air ? (gL && gR ? 'ダブルグラブ' : gL ? 'ミュート' : gR ? 'インディ' : null) : null,
      absorb: this.absorbT > 0 ? 1 : 0,
      boost: gR || this.has('KeyC'),
    };
  }
}

// one Quest controller (or a tracked hand)
class Hand {
  constructor(app, i) {
    const xr = app.renderer.xr;
    this.i = i;
    this.ray = xr.getController(i);
    this.grip = xr.getControllerGrip(i);
    this.source = null;
    this.side = i === 0 ? 'L' : 'R';
    this.btn = { trigger: 0, grip: 0, a: 0, b: 0, stick: 0 };
    this.prev = { ...this.btn };
    this.axes = [0, 0];
    this.connected = false;
    const onC = (e) => { this.source = e.data; this.connected = true; this.side = e.data.handedness === 'left' ? 'L' : 'R'; };
    const onD = () => { this.source = null; this.connected = false; };
    this.ray.addEventListener('connected', onC);
    this.ray.addEventListener('disconnected', onD);
    // laser
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
    this.laser = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#9fe6ff', transparent: true, opacity: 0.85 }));
    this.laser.visible = false;
    this.ray.add(this.laser);
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    this.dot.visible = false;
    app.dolly.add(this.ray, this.grip);
    app.scene.add(this.dot);
    // a mitten on the controller, so you see your hands
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshLambertMaterial({ color: '#1f2533' }));
    mitten.scale.set(1, 0.8, 1.35);
    mitten.position.set(0, -0.01, 0.03);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 10), new THREE.MeshLambertMaterial({ color: '#ff6a3d' }));
    cuff.rotation.x = Math.PI / 2; cuff.position.set(0, -0.01, 0.1);
    this.grip.add(mitten, cuff);
    this.mitten = mitten;
    this.wp = new THREE.Vector3();
  }

  read() {
    this.prev = { ...this.btn };
    const gp = this.source && this.source.gamepad;
    const hand = this.source && this.source.hand;
    this.isHand = !!hand;
    this.mitten.visible = !hand;
    if (!gp) { this.btn = { trigger: 0, grip: 0, a: 0, b: 0, stick: 0 }; this.axes = [0, 0]; return; }
    const v = (i) => (gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0);
    this.btn = { trigger: v(0), grip: v(1), a: v(4), b: v(5), stick: v(3) };
    this.axes = [gp.axes[2] || 0, gp.axes[3] || 0];
  }
  pressedNow(k) { return this.btn[k] > 0.5 && !(this.prev[k] > 0.5); }
  pulse(intensity, ms) {
    const gp = this.source && this.source.gamepad;
    const h = gp && gp.hapticActuators && gp.hapticActuators[0];
    if (h && h.pulse) try { h.pulse(clamp(intensity, 0, 1), ms); } catch { /* not supported */ }
  }
  // world position of the hand
  world() { this.grip.getWorldPosition(this.wp); return this.wp; }
}

export class XRInput {
  constructor(app) {
    this.app = app;
    this.hands = [new Hand(app, 0), new Hand(app, 1)];
    this.raycaster = new THREE.Raycaster();
  }
  get L() { return this.hands.find((h) => h.side === 'L') || this.hands[0]; }
  get R() { return this.hands.find((h) => h.side === 'R') || this.hands[1]; }
  read() { for (const h of this.hands) h.read(); }
  pulse(side, intensity, ms) { for (const h of this.hands) if (!side || h.side === side) h.pulse(intensity, ms); }
  // point the lasers at a list of meshes; returns hits per hand
  point(targets, show) {
    const out = [];
    for (const h of this.hands) {
      h.laser.visible = show && h.connected;
      h.dot.visible = false;
      if (!show || !h.connected) continue;
      const m = h.ray.matrixWorld;
      const o = new THREE.Vector3().setFromMatrixPosition(m);
      const d = new THREE.Vector3(0, 0, -1).transformDirection(m);
      this.raycaster.set(o, d);
      const hit = this.raycaster.intersectObjects(targets, false)[0];
      h.laser.scale.z = hit ? hit.distance : 2;
      if (hit) { h.dot.visible = true; h.dot.position.copy(hit.point); out.push({ hand: h, hit }); }
    }
    return out;
  }
}
