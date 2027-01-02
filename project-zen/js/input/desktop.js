// js/input/desktop.js — a mouse and keyboard as a body. The left button does the one thing that makes sense now
// (strike what is near, take what you look at, throw what you hold, push what you have stopped); the right button
// raises the palm; WASD moves your body, C crouches. Space lets time run while you stand still.
import * as THREE from 'three';
const UP = new THREE.Vector3(0, 1, 0);
export class Desktop {
  constructor(dom) {
    this.enabled = false; this.free = false; this.yaw = 0; this.pitch = -0.04; this.keys = new Set(); this.events = [];
    this.off = new THREE.Vector3(); this.duck = 0; this.head = new THREE.Vector3(0, 1.6, 0); this.quat = new THREE.Quaternion();
    this.punchT = -1; this.arm = 1; this.palm = false; this.target = null; this.lunge = new THREE.Vector3(); this.thrust = 0; this.rest = [null, null];
    window.addEventListener('keydown', (e) => { if (!this.enabled || e.repeat) return; this.keys.add(e.code); if (e.code === 'Enter') this.events.push('act'); if (e.code === 'Escape' || e.code === 'KeyP') this.events.push('pause'); if (e.code === 'KeyE') this.events.push('drop'); if (e.code === 'KeyR') this.events.push('retry'); if (e.code === 'Space') e.preventDefault(); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('mousemove', (e) => { if (this.enabled && (document.pointerLockElement || this.free)) this.look(e.movementX || 0, e.movementY || 0); });
    dom.addEventListener('mousedown', (e) => { if (!this.enabled) return; if (e.button === 0) { this.events.push('act'); this.fire = true; } if (e.button === 2) this.palm = true; });
    window.addEventListener('mouseup', (e) => { if (e.button === 2) this.palm = false; if (e.button === 0) this.fire = false; });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  look(dx, dy) { this.yaw -= dx * 0.0021; this.pitch = Math.max(-1.3, Math.min(1.3, this.pitch - dy * 0.0021)); }
  punch(target) { if (this.punchT >= 0 && this.punchT < 0.24) return; this.punchT = 0; this.arm = 1 - this.arm; this.target = target ? target.clone() : null; }
  push() { this.thrust = 0.2; }
  reset() { this.yaw = 0; this.pitch = -0.04; this.off.set(0, 0, 0); this.duck = 0; this.punchT = -1; }
  get exhale() { return this.keys.has('Space'); }
  take() { const e = this.events; this.events = []; return e; }
  update(dt, hands) {
    const k = this.keys, yq = new THREE.Quaternion().setFromAxisAngle(UP, this.yaw);
    const w = new THREE.Vector3((k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), 0, (k.has('KeyS') ? 1 : 0) - (k.has('KeyW') ? 1 : 0));
    if (w.lengthSq()) { w.normalize().applyQuaternion(yq).multiplyScalar(1.3 * dt); this.off.add(w); if (this.off.length() > 0.85) this.off.setLength(0.85); }
    this.duck += Math.max(-3.2 * dt, Math.min(3.2 * dt, ((k.has('KeyC') || k.has('ControlLeft')) ? 1 : 0) - this.duck));
    this.quat.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.quat), flat = new THREE.Vector3(0, 0, -1).applyQuaternion(yq), right = new THREE.Vector3(1, 0, 0).applyQuaternion(yq);
    let u = 0; if (this.punchT >= 0) { this.punchT += dt; u = Math.sin(Math.min(1, this.punchT / 0.3) * Math.PI); if (this.punchT >= 0.3) this.punchT = -1; }
    this.lunge.lerp(flat.clone().multiplyScalar(u * 0.28), 1 - Math.exp(-20 * dt));
    this.head.set(this.off.x + this.lunge.x, 1.6 - 0.5 * this.duck, this.off.z + this.lunge.z);
    this.thrust = Math.max(0, this.thrust - dt);
    hands.forEach((h, i) => {
      const s = i ? 1 : -1;
      let p = this.head.clone().addScaledVector(right, 0.2 * s).addScaledVector(flat, 0.34); p.y -= this.low ? 0.8 : 0.3;
      if (i === 0 && this.palm) { p = this.head.clone().addScaledVector(fwd, 0.44 + (this.thrust > 0 ? 0.26 : 0)).addScaledVector(right, -0.05); p.y -= 0.05; }
      if (this.punchT >= 0 && i === this.arm && u > 0) { const goal = this.target ? this.head.clone().lerp(this.target, Math.min(1, 0.85 / Math.max(0.2, this.head.distanceTo(this.target)))) : this.head.clone().addScaledVector(fwd, 0.72); p.lerp(goal, u); }
      const r = this.rest[i] ||= p.clone(); r.lerp(p, this.punchT >= 0 || this.thrust > 0 ? 1 - Math.exp(-dt / 0.018) : 1 - Math.exp(-dt / 0.06));
      h.source = 'desktop'; h.tracked = true; h.pos.copy(r); h.quat.copy(this.quat); if (i === 0 && this.palm) h.quat.multiply(this.up ||= new THREE.Quaternion().setFromEuler(new THREE.Euler(1.25, 0, 0)));
      const palmUp = i === 0 && this.palm; h.shape = palmUp ? 'open' : 'fist'; h.grabStrength = palmUp ? 0 : 1; h.palmUp = palmUp;
      h.palmNormal.copy(fwd); h.edgeDir.copy(right); h.fingerDir.set(0, 1, 0);
    });
  }
}
