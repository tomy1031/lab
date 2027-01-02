// js/xr/desktop.js — desktop (windowed) mode for the XR rig: the window is the view from the eye, the mouse is the
// right hand.
//
//   view   eye at (0, 1.6, 0) looking down −Z; right-drag (or Alt + left-drag) looks around (yaw ±100°, pitch ±60°);
//          double-click recentres.
//   hand   the aim ray starts a little to the right of / below / ahead of the eye (where a hand would hold a pointer
//          or a blaster) and points at the cursor's world point at `focus` metres along the eye ray (default 2.5 m,
//          the distance of the VR menus; set rig.desktop.focus = 9 for shooting at the far wall). The grip sits on
//          that ray, 0.45 m from the eye, with its −Z along the ray, so a held weapon points where the cursor is.
//   finger touch works like the mouse, but the cursor only exists while a finger is down (`on`) and jumps to where the
//          next one lands (`jumps`); a sideways swipe turns the view when `swipe` allows it (the menus on a phone).
//   keys   left button = trigger, wheel = stick.y impulses that decay, Esc / B = B button, A = A button,
//          Space = trigger too (keyboard-only play).
import * as THREE from 'three';
import { DEFAULT_EYE_HEIGHT } from '../core/constants.js';

const D2R = Math.PI / 180;
const YAW_MAX = 100 * D2R;
const PITCH_MAX = 60 * D2R;
const LOOK_SPEED = 0.0045;      // rad per CSS pixel of drag

const _ndc = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _off = new THREE.Vector3();
const _tgt = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _up = new THREE.Vector3();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Mouse + keyboard controls for the rig's desktop mode. Used by XRRig; not meant to be made by other modules. */
export class DesktopControls {
  /**
   * @param {{ canvas: HTMLCanvasElement, camera: THREE.PerspectiveCamera }} opts
   */
  constructor({ canvas, camera }) {
    this.canvas = canvas;
    this.camera = camera;
    this.eye = new THREE.Vector3(0, DEFAULT_EYE_HEIGHT, 0);
    this.yaw = 0;       // + = turn left
    this.pitch = 0;     // + = look up
    /** Distance (m along the eye ray) at which the aim ray crosses the cursor. */
    this.focus = 2.5;
    /** Hand offset from the eye in camera space (right, up, forward = −z). */
    this.handOffset = new THREE.Vector3(0.18, -0.16, -0.3);
    /** Grip distance from the eye along the aim (m). */
    this.gripDistance = 0.45;
    /** Cursor in normalised device coordinates (−1..1, y up). Starts at the centre. */
    this.cursor = { x: 0, y: 0 };
    /** Is there a cursor (always for a mouse; for touch while a finger is down)? How often did it jump somewhere new? */
    this.touch = !!globalThis.matchMedia && matchMedia('(pointer: coarse)').matches;
    this.on = !this.touch;
    this.jumps = 0;
    /** The left button / a finger went down (counts up; js/game/pointer.js looks for changes). */
    this.presses = 0;
    /** () => boolean: may a sideways finger swipe turn the view now? Its turns snap to the nearest of `snaps` (rad). */
    this.swipe = null;
    this.snaps = null;
    /** Added to yaw / pitch by the game (the menus lean towards the cursor). */
    this.lean = { yaw: 0, pitch: 0 };
    this._pid = -1;
    this._swipe = null;        // { x, y, yaw, turning } of the finger that is down
    this.attached = false;

    this._trigger = false;     // left button (or Space) is down
    this._latch = false;       // a press happened since the last frame (so a click between frames is not lost)
    this._wheel = 0;           // stick.y impulse, decays
    this._a = false; this._aLatch = false;
    this._b = false; this._bLatch = false;
    this._drag = null;         // { id, x, y } while looking around
    this._h = {
      down: (e) => this._onDown(e), move: (e) => this._onMove(e), up: (e) => this._onUp(e),
      wheel: (e) => this._onWheel(e), menu: (e) => e.preventDefault(), dbl: (e) => this._onDbl(e),
      key: (e) => this._onKey(e, true), keyup: (e) => this._onKey(e, false), blur: () => this._release(),
    };
    this._applyCamera();
  }

  /** Start listening (entering desktop mode). */
  attach() {
    if (this.attached) return;
    this.attached = true;
    const c = this.canvas, h = this._h;
    c.addEventListener('pointerdown', h.down);
    c.addEventListener('pointermove', h.move);
    c.addEventListener('pointerup', h.up);
    c.addEventListener('pointercancel', h.up);
    c.addEventListener('wheel', h.wheel, { passive: false });
    c.addEventListener('contextmenu', h.menu);
    c.addEventListener('dblclick', h.dbl);
    window.addEventListener('keydown', h.key);
    window.addEventListener('keyup', h.keyup);
    window.addEventListener('blur', h.blur);
    this.recenter();
  }

  /** Stop listening (leaving desktop mode). */
  detach() {
    if (!this.attached) return;
    this.attached = false;
    const c = this.canvas, h = this._h;
    c.removeEventListener('pointerdown', h.down);
    c.removeEventListener('pointermove', h.move);
    c.removeEventListener('pointerup', h.up);
    c.removeEventListener('pointercancel', h.up);
    c.removeEventListener('wheel', h.wheel);
    c.removeEventListener('contextmenu', h.menu);
    c.removeEventListener('dblclick', h.dbl);
    window.removeEventListener('keydown', h.key);
    window.removeEventListener('keyup', h.keyup);
    window.removeEventListener('blur', h.blur);
    this._release();
  }

  /** Look straight ahead again. */
  recenter() { this.yaw = 0; this.pitch = 0; this._yawTo = null; this._applyCamera(); }

  /** Turn the view to this yaw (rad), gently. */
  turnTo(yaw) { this._yawTo = yaw; }

  /** Per frame (before writeHand): decay the wheel impulse and place the camera. */
  update(dt) {
    this._wheel *= Math.exp(-dt * 7);
    if (Math.abs(this._wheel) < 0.02) this._wheel = 0;
    if (this._yawTo !== null && this._yawTo !== undefined && !this._swipe) this.yaw += (this._yawTo - this.yaw) * (1 - Math.exp(-dt * 14));
    this._applyCamera();
  }

  /**
   * Write the right hand (HandInput) from the mouse: grip / aim Object3D local poses (the player group is at the
   * origin), button values and edges. The caller syncs the world fields afterwards.
   */
  writeHand(h) {
    const cam = this.camera;
    // world point under the cursor at `focus` along the eye ray
    _ndc.set(this.cursor.x, this.cursor.y, 0.5).unproject(cam);
    _dir.copy(_ndc).sub(cam.position).normalize();
    _tgt.copy(cam.position).addScaledVector(_dir, this.focus);
    // aim origin: the hand, offset in camera space
    _off.copy(this.handOffset).applyQuaternion(cam.quaternion).add(cam.position);
    h.aim.position.copy(_off);
    _dir.copy(_tgt).sub(_off).normalize();
    _up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    _m.lookAt(_off, _tgt, _up);              // Matrix4.lookAt: −Z of the result points from eye to target
    h.aim.quaternion.setFromRotationMatrix(_m);
    // grip on the aim ray, gripDistance from the eye
    // solve |off + dir·t − eye| = gripDistance for t (the point of the ray at that distance from the eye)
    _tgt.copy(_off).sub(cam.position);
    const k = _tgt.dot(_dir);
    const disc = k * k - (_tgt.lengthSq() - this.gripDistance * this.gripDistance);
    const along = Math.max(0.02, disc > 0 ? -k + Math.sqrt(disc) : 0.05);
    h.grip.position.copy(_off).addScaledVector(_dir, along);
    h.grip.quaternion.copy(h.aim.quaternion);
    h.connected = true;

    // trigger with hysteresis (same rule as a controller); a click shorter than a frame still gives one press
    const v = this._trigger || this._latch ? 1 : 0;
    this._latch = false;
    h.trigger = v;
    if (!h.triggerHeld && v >= 0.55) { h.triggerHeld = true; h.triggerDown = true; }
    else if (h.triggerHeld && v < 0.35) { h.triggerHeld = false; h.triggerUp = true; }
    h.squeeze = 0; h.squeezeHeld = false;
    h.stick.x = 0;
    h.stick.y = this._wheel;
    const a = this._a || this._aLatch, b = this._b || this._bLatch;
    this._aLatch = this._bLatch = false;
    if (a && !h.aHeld) h.aDown = true;
    h.aHeld = a;
    if (b && !h.bHeld) h.bDown = true;
    h.bHeld = b;
  }

  _applyCamera() {
    _e.set(this.pitch + this.lean.pitch, this.yaw + this.lean.yaw, 0, 'YXZ');
    this.camera.position.copy(this.eye);
    this.camera.quaternion.setFromEuler(_e);
    this.camera.updateMatrixWorld(true);
  }

  _setCursor(e) {
    const r = this.canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    this.cursor.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.cursor.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
  }

  _onDown(e) {
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    if (e.button === 2 || (e.button === 0 && e.altKey)) {
      this._drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      e.preventDefault();
      return;
    }
    this.touch = e.pointerType === 'touch';
    if (this.touch) {                          // the newest finger leads: two thumbs can take turns
      this._pid = e.pointerId;
      this.on = true;
      this.jumps++;
      this._swipe = { x: e.clientX, y: e.clientY, yaw: this.yaw, turning: false };
    }
    this._setCursor(e);
    if (e.button === 0) { this._trigger = true; this._latch = true; this.presses++; }
  }

  _onMove(e) {
    if (this._drag && e.pointerId === this._drag.id) {
      const dx = e.clientX - this._drag.x, dy = e.clientY - this._drag.y;
      this._drag.x = e.clientX; this._drag.y = e.clientY;
      this.yaw = Math.max(-YAW_MAX, Math.min(YAW_MAX, this.yaw - dx * LOOK_SPEED));
      this.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, this.pitch - dy * LOOK_SPEED));
      return;
    }
    if (e.pointerType === 'touch') {
      if (e.pointerId !== this._pid || !this.on) return;
      if (this._turn(e)) return;
    } else if (this.touch) { this.touch = false; this.on = true; this.jumps++; }
    this._setCursor(e);
  }

  /** A sideways swipe over the menus: the view follows the finger. The cursor leaves the panels, so nothing is clicked. */
  _turn(e) {
    const s = this._swipe;
    if (!s) return false;
    if (!s.turning) {
      const dx = Math.abs(e.clientX - s.x), dy = Math.abs(e.clientY - s.y);
      if (dx < 16 || dx < 1.6 * dy || !this.swipe || !this.swipe()) return false;
      s.turning = true;
    }
    const w = this.canvas.getBoundingClientRect().width || 1;
    this.yaw = Math.max(-YAW_MAX, Math.min(YAW_MAX, s.yaw + (e.clientX - s.x) / w * 0.9));
    this.cursor.y = 9;
    return true;
  }

  /** The finger is up: on to the nearest panel in the direction of the swipe. */
  _endSwipe(e) {
    const s = this._swipe;
    this._swipe = null;
    if (!s || !s.turning || !this.snaps) return;
    const w = this.canvas.getBoundingClientRect().width || 1;
    const aim = s.yaw + Math.sign(e.clientX - s.x) * (Math.abs(e.clientX - s.x) > 0.12 * w ? 0.62 : 0);
    this._yawTo = this.snaps.reduce((a, b) => (Math.abs(b - aim) < Math.abs(a - aim) ? b : a));
  }

  _onUp(e) {
    if (this._drag && e.pointerId === this._drag.id && (e.button === 2 || e.button === 0 || e.type === 'pointercancel')) {
      this._drag = null;
      if (e.button === 0) this._trigger = false;
    } else if (e.pointerType === 'touch') {
      if (e.pointerId === this._pid) { this._endSwipe(e); this._trigger = false; this.on = false; }
    } else if (e.button === 0 || e.type === 'pointercancel') this._trigger = false;
    try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
  }

  _onWheel(e) {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    const d = -e.deltaY * unit;   // wheel up (deltaY < 0) = stick forward = +y
    this._wheel = Math.max(-1, Math.min(1, this._wheel + Math.sign(d) * Math.min(0.6, Math.abs(d) / 160 + 0.25)));
  }

  _onDbl(e) { e.preventDefault(); this.recenter(); }

  _onKey(e, down) {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    const k = e.key;
    if (k === 'Escape' || k === 'b' || k === 'B') {
      if (down && !e.repeat) { this._b = true; this._bLatch = true; } else if (!down) this._b = false;
    } else if (k === 'a' || k === 'A') {
      if (down && !e.repeat) { this._a = true; this._aLatch = true; } else if (!down) this._a = false;
    } else if (k === ' ') {
      if (down && !e.repeat) { this._trigger = true; this._latch = true; e.preventDefault(); } else if (!down) this._trigger = false;
    }
  }

  _release() {
    this._trigger = this._latch = false;
    this._a = this._aLatch = this._b = this._bLatch = false;
    this._drag = null;
    this._swipe = null;
    this._wheel = 0;
  }
}
