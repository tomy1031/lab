// js/input.js — keyboard + mouse (pointer lock) on a PC, and on a phone a stick at the bottom left, drag to
// look on the right, tap to touch things, a round button to jump / take off. VR controllers live in main.js.
export class Input {
  constructor(el) {
    this.el = el;
    this.keys = new Set();
    this.pressed = new Set();   // went down this frame
    this.yaw = 0; this.pitch = 0;
    this.mouse = { dx: 0, dy: 0, down: false, downEdge: false, upEdge: false };
    this.locked = false;
    this.touch = { stick: null, sx: 0, sy: 0, look: null, tap: null, jump: false, jumpEdge: false };
    this.pointer = { x: 0, y: 0, active: false, down: false, held: false, up: false }; // screen coords -1..1
    this.enabled = false;
    this.wantLock = true;
    this.cursor = { x: 0, y: 0 };
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && this.enabled) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    el.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.isTouch) return;
      if (!this.locked && this.wantLock) { try { el.requestPointerLock?.(); } catch { /* not allowed here */ } }
      this.setPointer(e.clientX, e.clientY);
      this.cursor = { x: this.pointer.x, y: this.pointer.y };
      if (e.button === 0) { this.mouse.down = true; this.mouse.downEdge = true; }
    });
    addEventListener('mouseup', (e) => { if (e.button === 0 && this.mouse.down) { this.mouse.down = false; this.mouse.upEdge = true; } });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; });
    addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouse.dx += e.movementX; this.mouse.dy += e.movementY;
    });
    // touch
    const stick = document.getElementById('stick');
    stick.addEventListener("pointerdown", (e) => { this.touch.stick = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } this.moveStick(e); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === this.touch.stick) this.moveStick(e); });
    const endStick = (e) => { if (e.pointerId === this.touch.stick) { this.touch.stick = null; this.touch.sx = this.touch.sy = 0; stick.firstElementChild.style.transform = ''; } };
    stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
    const jb = document.getElementById('t-jump');
    jb.addEventListener('pointerdown', (e) => { e.preventDefault(); this.touch.jump = true; this.touch.jumpEdge = true; });
    const ej = () => { this.touch.jump = false; };
    jb.addEventListener('pointerup', ej); jb.addEventListener('pointercancel', ej); jb.addEventListener('pointerleave', ej);
    el.addEventListener('pointerdown', (e) => {
      if (!this.enabled || e.pointerType === 'mouse') return;
      this.touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: false };
      this.setPointer(e.clientX, e.clientY);
      this.pointer.down = true; this.pointer.held = true; this.pointer.active = true;
    });
    el.addEventListener('pointermove', (e) => {
      const l = this.touch.look;
      if (!l || l.id !== e.pointerId) return;
      const dx = e.clientX - l.x, dy = e.clientY - l.y;
      l.x = e.clientX; l.y = e.clientY;
      if (Math.hypot(e.clientX - l.x0, e.clientY - l.y0) > 14) { l.moved = true; this.pointer.held = false; }
      if (l.moved) { this.yaw -= dx * 0.005; this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch - dy * 0.005)); }
    });
    const endLook = (e) => {
      const l = this.touch.look;
      if (!l || l.id !== e.pointerId) return;
      if (this.pointer.held) this.pointer.up = true;
      this.pointer.held = false;
      this.touch.look = null;
    };
    el.addEventListener('pointerup', endLook); el.addEventListener('pointercancel', endLook);
  }
  setPointer(cx, cy) {
    const r = this.el.getBoundingClientRect();
    this.pointer.x = ((cx - r.left) / r.width) * 2 - 1;
    this.pointer.y = -((cy - r.top) / r.height) * 2 + 1;
  }
  moveStick(e) {
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    this.touch.sx = x; this.touch.sy = y;
    e.currentTarget.firstElementChild.style.transform = `translate(${x * 38}px, ${y * 38}px)`;
  }
  // per frame: what the player wants
  read() {
    const k = this.keys;
    let mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let mz = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    if (this.touch.stick != null) { mx = this.touch.sx; mz = this.touch.sy; }
    if (this.locked) {
      this.yaw -= this.mouse.dx * 0.0022;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - this.mouse.dy * 0.0022));
    }
    // PC: the pointer is the screen centre (or the mouse cursor when not locked)
    const p = this.pointer;
    if (!this.isTouch) {
      p.x = this.locked ? 0 : this.cursor.x; p.y = this.locked ? 0 : this.cursor.y; p.active = true;
      p.down = this.mouse.downEdge; p.held = this.mouse.down; p.up = this.mouse.upEdge;
    }
    const out = {
      mx, mz,
      jump: this.pressed.has('Space') || this.touch.jumpEdge,
      jumpHeld: k.has('Space') || this.touch.jump,
      menu: this.pressed.has('Escape') || this.pressed.has('KeyP'),
      pointer: { ...p },
      mouseDx: this.mouse.dx, mouseDy: this.mouse.dy,
    };
    this.mouse.dx = this.mouse.dy = 0;
    this.mouse.downEdge = this.mouse.upEdge = false;
    this.pressed.clear();
    this.touch.jumpEdge = false;
    if (this.isTouch) { p.down = false; p.up = false; if (!p.held) p.active = false; }
    return out;
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
}
