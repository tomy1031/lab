// js/input/desktop.js — DESIGN §9.4: the PC stand-in for a body. The mouse looks (its speed turns time like a
// head turn), WASD leans the upper body, C / Ctrl crouches, left click punches with the right hand (1 fist /
// 2 palm / 3 knife hand), the right button raises the left hand to guard and a sideways flick parries,
// E grabs / throws (hold to charge), F catches, Space exhales, Esc pauses.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export class Desktop {
  constructor(dom) {
    this.dom = dom;
    this.enabled = false;
    this.yaw = 0; this.pitch = -0.05;
    this.lean = new THREE.Vector2(); this.crouch = 0;
    this.keys = new Set();
    this.events = [];
    this.punchT = -1; this.punchDur = 0.36;
    this.guard = false; this.guardX = 0; this.guardY = 0;
    this.shapeR = 'fist'; this.modeR = 'fist';
    this.charge = -1;
    this.head = new THREE.Vector3(0, 1.6, 0);
    this.quat = new THREE.Quaternion();
    this.standH = 1.6;
    this.lookSens = 0.0022;
    this.allowUnlockedLook = false;
    const onKey = (down) => (e) => {
      if (!this.enabled) return;
      const c = e.code;
      if (down) {
        if (this.keys.has(c)) return;
        this.keys.add(c);
        if (c === 'Digit1') this.modeR = 'fist';
        if (c === 'Digit2') this.modeR = 'palm';
        if (c === 'Digit3') this.modeR = 'knife';
        if (c === 'KeyE') { this.charge = 0; this.events.push({ type: 'grab' }); }
        if (c === 'KeyF') this.events.push({ type: 'catch' });
        if (c === 'Enter') this.events.push({ type: 'select' });
        if (c === 'Escape' || c === 'KeyP') this.events.push({ type: 'pause' });
        if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'ControlLeft'].includes(c)) e.preventDefault?.();
      } else {
        this.keys.delete(c);
        if (c === 'KeyE' && this.charge >= 0) { this.events.push({ type: 'throw', charge: this.charge }); this.charge = -1; }
      }
    };
    window.addEventListener('keydown', onKey(true));
    window.addEventListener('keyup', onKey(false));
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (!document.pointerLockElement && !this.allowUnlockedLook) return;
      this.mouse(e.movementX || 0, e.movementY || 0);
    });
    dom.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0) { this.events.push({ type: 'click' }); this.punch(); }
      if (e.button === 2) this.guard = true;
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 2) this.guard = false; });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  mouse(dx, dy) {
    if (this.guard) { this.guardX = Math.max(-0.28, Math.min(0.28, this.guardX + dx * 0.0025)); this.guardY = Math.max(-0.45, Math.min(0.25, this.guardY - dy * 0.0025)); return; }
    this.yaw -= dx * this.lookSens;
    this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - dy * this.lookSens));
  }
  punch() { if (this.punchT < 0 || this.punchT > this.punchDur * 0.7) this.punchT = 0; }
  key(code, down) { // for tests
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
  }

  // writes head pose and the two HandStates
  update(dt, hands) {
    const k = this.keys;
    const want = new THREE.Vector2((k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), (k.has('KeyS') ? 1 : 0) - (k.has('KeyW') ? 1 : 0));
    if (want.lengthSq() > 1) want.normalize();
    want.multiplyScalar(0.35);
    const step = 1.2 * dt;
    const d = want.clone().sub(this.lean); if (d.length() > step) d.setLength(step); this.lean.add(d);
    const crouchWant = k.has('KeyC') || k.has('ControlLeft') ? 1 : 0;
    this.crouch += Math.max(-dt * 3, Math.min(dt * 3, crouchWant - this.crouch));
    const yawQ = new THREE.Quaternion().setFromAxisAngle(UP, this.yaw);
    const leanW = new THREE.Vector3(this.lean.x, 0, this.lean.y).applyQuaternion(yawQ);
    this.head.set(leanW.x, this.standH - 0.45 * this.crouch, leanW.z);
    this.quat.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.quat);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(yawQ);
    if (this.charge >= 0) this.charge += dt;

    // right hand: rest by the chest, punch toward the centre of view
    const R = hands[1];
    const rest = this.head.clone().addScaledVector(right, 0.2).add(new THREE.Vector3(0, -0.32, 0)).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(yawQ), 0.28);
    let pr = rest;
    if (this.punchT >= 0) {
      this.punchT += dt;
      const half = this.punchDur / 2;
      const out = this.head.clone().addScaledVector(fwd, 0.62).addScaledVector(right, 0.04).add(new THREE.Vector3(0, -0.06, 0));
      const u = this.punchT < half ? this.punchT / half : Math.max(0, 1 - (this.punchT - half) / half);
      const e = u * u * (3 - 2 * u);
      pr = rest.clone().lerp(out, e);
      if (this.punchT >= this.punchDur) this.punchT = -1;
    }
    R.source = 'desktop'; R.tracked = true; R.pos.copy(pr); R.quat.copy(this.quat);
    const holdR = !!R.holding;
    R.shape = holdR ? (R.holding.type === 'teacup' || R.holding.type === 'pebble' ? 'pinch' : 'fist') : this.modeR === 'fist' ? 'fist' : 'open';
    R.grabStrength = holdR ? 1 : this.modeR === 'fist' ? 1 : 0;
    R.strong = holdR;
    // the open hand's faces: palm mode leads with the palm, knife mode with the edge
    if (this.modeR === 'palm') { R.palmNormal.copy(fwd); R.edgeDir.copy(right); R.fingerDir.set(0, 1, 0); }
    else if (this.modeR === 'knife') { R.edgeDir.copy(fwd); R.palmNormal.copy(right).negate(); R.fingerDir.set(0, 1, 0); }
    else { R.palmNormal.set(0, -1, 0); R.edgeDir.copy(right); R.fingerDir.copy(fwd); }

    // left hand: down by the side, or up in front of the face as a guard (moved by the mouse while held)
    const L = hands[0];
    if (!this.guard) { this.guardX *= Math.exp(-dt * 4); this.guardY *= Math.exp(-dt * 4); }
    const restL = this.head.clone().addScaledVector(right, -0.22).add(new THREE.Vector3(0, -0.38, 0)).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(yawQ), 0.22);
    const guardP = this.head.clone().addScaledVector(fwd, 0.36).addScaledVector(right, this.guardX - 0.02).add(new THREE.Vector3(0, this.guardY - 0.04, 0));
    const tgt = this.guard ? guardP : restL;
    if (!L.desk) L.desk = tgt.clone();
    L.desk.lerp(tgt, this.guard && L.desk.distanceTo(tgt) < 0.1 ? 1 : 1 - Math.exp(-dt / 0.05));
    L.source = 'desktop'; L.tracked = true; L.pos.copy(L.desk); L.quat.copy(this.quat);
    L.shape = L.holding ? 'fist' : 'open'; L.grabStrength = L.holding ? 1 : 0;
    L.palmNormal.copy(fwd); L.edgeDir.copy(right); L.fingerDir.set(0, 1, 0);
  }

  // Space held: exhale
  get exhale() { return this.keys.has('Space'); }
  takeEvents() { const e = this.events; this.events = []; return e; }
}
