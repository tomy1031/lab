// js/xr/rig.js — the renderer, the WebXR session (VR / passthrough AR / desktop window) and the player's hands.
//
// Every frame, BEFORE the game loop callback runs, the rig writes the head pose and both hands (grip / aim poses
// in world space, button values and per-frame edges) from the SAME XRFrame, so that other modules can
// differentiate the hand positions to get weapon velocities. Then it calls loop(dt, time) and renders.
//
// Frame order (see XRRig#_frame):
//   1. dt = clamp(now − last, 0, 0.05) s (0 on the first frame, after a blur / focus, and after a mode change)
//   2. head: XR → the eye cameras of this XRFrame (also updates rig.camera via renderer.xr.updateCamera);
//            desktop → DesktopControls moves the camera (look-around); none → the camera stays at the default eye
//   3. hands: XR → inputSources of this XRFrame (gripSpace / targetRaySpace poses, gamepad buttons);
//            desktop → the mouse is the right hand; overrides (setOverride) win over both
//   4. loop(dt, time)
//      displayLead (s): how long from "now" (when loop runs) until the picture being built is seen — XR: the XRFrame's
//      predictedDisplayTime − performance.now() (0…60 ms; controller poses are predicted for that time too);
//      otherwise / desktop: 1.5 × the smoothed frame interval (8…40 ms). Low-passed (τ ≈ 0.5 s) so it never jitters.
//   5. renderer.render(scene, camera)
import * as THREE from 'three';
import { Emitter } from '../core/events.js';
import { DEFAULT_EYE_HEIGHT } from '../core/constants.js';
import { DesktopControls } from './desktop.js';

const TRIGGER_ON = 0.55;     // value crossing this upwards = triggerDown / squeezeDown
const TRIGGER_OFF = 0.35;    // value falling below this = triggerUp (hysteresis)
const STICK_DEAD = 0.12;     // thumbstick dead zone (rescaled outside it)
const MAX_DT = 0.05;
const LEAD_TAU = 0.5;        // s, low-pass of displayLead
const LEAD_XR_MAX = 0.06;
const LEAD_MIN = 0.008, LEAD_MAX = 0.04;

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** Dead zone with rescaling so the output still reaches ±1. */
function dead(v) {
  if (!(v > STICK_DEAD || v < -STICK_DEAD)) return 0;
  const s = v > 0 ? 1 : -1;
  return Math.min(1, (Math.abs(v) - STICK_DEAD) / (1 - STICK_DEAD)) * s;
}

/**
 * Make one HandInput (types.js). `grip` and `aim` are Object3D children of the player group.
 * @param {0|1} index
 * @param {XRRig} rig
 */
function makeHand(index, rig) {
  const grip = new THREE.Object3D();
  grip.name = index === 0 ? 'grip-left' : 'grip-right';
  const aim = new THREE.Object3D();
  aim.name = index === 0 ? 'aim-left' : 'aim-right';
  const x = index === 0 ? -0.2 : 0.2;
  grip.position.set(x, 1.1, -0.35);
  aim.position.copy(grip.position);
  const hand = {
    index,
    connected: false,
    grip,
    aim,
    position: grip.position.clone(),
    quaternion: new THREE.Quaternion(),
    aimPosition: aim.position.clone(),
    aimQuaternion: new THREE.Quaternion(),
    trigger: 0, triggerDown: false, triggerUp: false, triggerHeld: false,
    squeeze: 0, squeezeDown: false, squeezeHeld: false,
    stick: { x: 0, y: 0 },
    stickDown: false, aDown: false, aHeld: false, bDown: false, bHeld: false,
    /** The XRInputSource driving this hand right now (null when none). */
    source: null,
    pulse: null,
    // private state
    _stickHeld: false,
    _hapticUntil: 0,
    _hapticLevel: 0,
  };
  hand.pulse = (intensity, ms) => rig._pulse(hand, intensity, ms);
  return hand;
}

/** Clear the one-frame edges of a hand. */
function clearEdges(h) {
  h.triggerDown = h.triggerUp = h.squeezeDown = false;
  h.stickDown = h.aDown = h.bDown = false;
}

/** Release every button of a hand without producing edges (controller lost, blur). */
function releaseAll(h) {
  clearEdges(h);
  h.trigger = h.squeeze = 0;
  h.triggerHeld = h.squeezeHeld = false;
  h.stick.x = h.stick.y = 0;
  h._stickHeld = h.aHeld = h.bHeld = false;
}

/** Feed the analog trigger value and compute its edges with hysteresis. */
function setTrigger(h, v) {
  h.trigger = v;
  if (!h.triggerHeld && v >= TRIGGER_ON) { h.triggerHeld = true; h.triggerDown = true; }
  else if (h.triggerHeld && v < TRIGGER_OFF) { h.triggerHeld = false; h.triggerUp = true; }
}

function setSqueeze(h, v) {
  h.squeeze = v;
  if (!h.squeezeHeld && v >= TRIGGER_ON) { h.squeezeHeld = true; h.squeezeDown = true; }
  else if (h.squeezeHeld && v < TRIGGER_OFF) h.squeezeHeld = false;
}

/** Digital buttons: stick click, A / X, B / Y. */
function setDigital(h, stick, a, b) {
  if (stick && !h._stickHeld) h.stickDown = true;
  h._stickHeld = stick;
  if (a && !h.aHeld) h.aDown = true;
  h.aHeld = a;
  if (b && !h.bHeld) h.bDown = true;
  h.bHeld = b;
}

/** Copy the grip / aim Object3D world poses into the world-space fields of a hand. */
function syncWorld(h) {
  h.grip.updateMatrixWorld(true);
  h.aim.updateMatrixWorld(true);
  h.grip.matrixWorld.decompose(h.position, h.quaternion, _s);
  h.aim.matrixWorld.decompose(h.aimPosition, h.aimQuaternion, _s);
}

/**
 * The XR rig: renderer, scene, camera, player group, session handling and both hands. See DESIGN §5.8.
 * Events: 'enter' { mode } · 'exit' {} · 'blur' {} · 'focus' {}.
 */
export class XRRig extends Emitter {
  /**
   * @param {{ container: HTMLElement, settings?: import('../core/settings.js').Settings, quality?: 'high'|'low' }} opts
   */
  constructor({ container, settings = null, quality = 'high' } = {}) {
    super();
    this.container = container || document.body;
    this.settings = settings;
    this.quality = quality;

    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.setClearColor(0x000000, 1);
    r.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType('local-floor');
    r.xr.setFoveation(1);
    r.xr.setFramebufferScaleFactor(quality === 'low' ? 0.9 : 1.0);
    r.domElement.style.display = 'block';
    r.domElement.style.width = '100%';
    r.domElement.style.height = '100%';
    r.domElement.style.touchAction = 'none';
    this.renderer = r;
    this.container.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(80, 1, 0.05, 4000);
    this.camera.position.set(0, DEFAULT_EYE_HEIGHT, 0);
    this.player = new THREE.Group();
    this.player.name = 'player';
    this.player.add(this.camera);
    /** @type {[any, any]} HandInput × 2 */
    this.hands = [makeHand(0, this), makeHand(1, this)];
    for (const h of this.hands) this.player.add(h.grip, h.aim);
    this.scene.add(this.player);
    for (const h of this.hands) syncWorld(h);

    this.head = { position: new THREE.Vector3(0, DEFAULT_EYE_HEIGHT, 0), quaternion: new THREE.Quaternion() };
    /** @type {'none'|'vr'|'ar'|'desktop'} */
    this.mode = 'none';
    this.frames = 0;
    this.fps = 0;
    /** Smoothed frame interval (s). */
    this.frameInterval = 1 / 60;
    /** Seconds from the game loop's "now" until this frame is on the display (smoothed; see the header). */
    this.displayLead = 1.5 / 60;
    /** 'xr' when displayLead follows predictedDisplayTime, 'frames' when it is estimated from the frame interval. */
    this.leadSource = 'frames';
    this._leadInit = false;
    /** Desktop mode: the mouse as the right hand (created on first use). */
    this.desktop = null;
    /** Vertical field of view (degrees) of the window. Set it with setFov(). */
    this.fov = 80;

    this._loop = null;
    this._last = -1;          // ms of the previous frame; −1 = next dt is 0
    this._session = null;
    this._blurred = false;
    this._busy = false;
    this._overrides = [null, null];
    this._sessionEnd = () => this._onSessionEnd();
    this._sessionVis = () => this._onSessionVisibility();
    this._docVis = () => this._onDocVisibility();
    this._frameCb = (t, f) => this._frame(t, f);
    document.addEventListener('visibilitychange', this._docVis);

    this._resize = () => this._onResize();
    if (globalThis.ResizeObserver) { this._ro = new ResizeObserver(this._resize); this._ro.observe(this.container); }
    globalThis.addEventListener('resize', this._resize);
    this._onResize();
  }

  /** Eye height above the floor (m) right now. */
  get eyeHeight() { return this.head.position.y; }

  /** Which immersive modes the browser offers. Never throws. */
  async support() {
    const xr = globalThis.navigator && navigator.xr;
    if (!xr || !xr.isSessionSupported) return { vr: false, ar: false };
    const ask = (m) => Promise.resolve().then(() => xr.isSessionSupported(m)).then((v) => !!v, () => false);
    const [vr, ar] = await Promise.all([ask('immersive-vr'), ask('immersive-ar')]);
    return { vr, ar };
  }

  /**
   * Enter a mode. 'vr' / 'ar' must be called from a user gesture (the caller's click handler).
   * Rejects with a readable Error when the session cannot start.
   * @param {'vr'|'ar'|'desktop'} mode
   */
  async enter(mode) {
    if (mode !== 'vr' && mode !== 'ar' && mode !== 'desktop') throw new Error(`unknown mode: ${mode}`);
    if (mode === this.mode) return;
    if (this._busy) throw new Error('別のモードへ切り替え中です (busy)');
    this._busy = true;
    try {
      if (mode === 'desktop') {
        if (this._session) await this._endSession();
        this._enterDesktop();
        this.mode = 'desktop';
        this._last = -1;
        this.emit('enter', { mode });
        return;
      }
      const xr = globalThis.navigator && navigator.xr;
      if (!xr) throw new Error('この端末・ブラウザは WebXR に対応していません (navigator.xr がありません)');
      if (this._session) await this._endSession();
      const type = mode === 'vr' ? 'immersive-vr' : 'immersive-ar';
      this.renderer.xr.setFramebufferScaleFactor(this.quality === 'low' ? 0.9 : 1.0);
      let session;
      try {
        session = await xr.requestSession(type, { requiredFeatures: ['local-floor'], optionalFeatures: ['bounded-floor'] });
      } catch (e) {
        throw new Error(`${mode === 'vr' ? 'VR' : 'MR'} を開始できませんでした: ${(e && e.message) || e}`);
      }
      this._leaveDesktop();
      session.addEventListener('end', this._sessionEnd);
      session.addEventListener('visibilitychange', this._sessionVis);
      this._session = session;
      this._blurred = false;
      this.renderer.setClearColor(0x000000, mode === 'ar' ? 0 : 1);
      try {
        await this.renderer.xr.setSession(session);
      } catch (e) {
        this._detachSession();
        try { await session.end(); } catch { /* already ended */ }
        throw new Error(`XR セッションを開始できませんでした: ${(e && e.message) || e}`);
      }
      if (this._session !== session) throw new Error('XR セッションがすぐに終了しました');
      this.mode = mode;
      this._last = -1;
      this.emit('enter', { mode });
    } finally {
      this._busy = false;
    }
  }

  /** Leave VR / AR (ends the session) or desktop mode. Emits 'exit'. */
  async exit() {
    if (this._session) { await this._endSession(); return; }
    if (this.mode === 'desktop') {
      this._leaveDesktop();
      this._toNone();
    }
  }

  /**
   * Run loop(dt, time) every frame (XR or window), after the rig has updated the head and hands; then render.
   * dt in seconds (clamped to 0.05; 0 on the first frame and after a blur); time = frame timestamp in seconds.
   * @param {(dt:number, time:number) => void} loop
   */
  start(loop) {
    this._loop = loop;
    this._last = -1;
    this.renderer.setAnimationLoop(this._frameCb);
  }

  /** Stop the animation loop. */
  stop() { this.renderer.setAnimationLoop(null); this._loop = null; }

  /**
   * Drive a hand from code (demo bot, tests). World-space pose; null gives the hand back to its controller.
   * The pose object is kept and re-read every frame (it may be mutated in place or replaced by a new call).
   * @param {0|1} hand
   * @param {{position, quaternion, aimPosition?, aimQuaternion?, trigger?: number} | null} pose
   */
  setOverride(hand, pose) {
    const h = this.hands[hand];
    if (!h) return;
    const had = this._overrides[hand];
    this._overrides[hand] = pose || null;
    if (pose) this._applyOverridePose(h, pose);
    else if (had) { releaseAll(h); h.connected = false; }
  }

  /** Free the renderer and listeners. */
  dispose() {
    this.stop();
    if (this._session) { const s = this._session; this._detachSession(); s.end().catch(() => {}); }
    this._leaveDesktop();
    document.removeEventListener('visibilitychange', this._docVis);
    globalThis.removeEventListener('resize', this._resize);
    if (this._ro) this._ro.disconnect();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.removeAllListeners();
  }

  // ------------------------------------------------------------------------------------------------- frame

  _frame(timeMs, frame) {
    const now = timeMs;
    let dt = 0;
    if (this._last >= 0) dt = Math.min(MAX_DT, Math.max(0, (now - this._last) / 1000));
    if (this._last >= 0 && now > this._last) {
      const inst = 1000 / (now - this._last);
      this.fps = this.fps ? this.fps + (inst - this.fps) * 0.1 : inst;
      const iv = Math.min(0.1, (now - this._last) / 1000);
      this.frameInterval += (iv - this.frameInterval) * 0.1;
    }
    this._last = now;
    this.frames++;

    this.player.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) clearEdges(this.hands[i]);

    const xr = this.renderer.xr;
    if (frame && xr.isPresenting) {
      this._updateXR(frame);
    } else {
      if (this.mode === 'desktop' && this.desktop) {
        this.desktop.update(dt);
      } else {
        this.camera.updateMatrixWorld(true);
      }
      this.camera.matrixWorld.decompose(this.head.position, this.head.quaternion, _s);
      for (let i = 0; i < 2; i++) {
        const h = this.hands[i];
        if (this._overrides[i]) continue;
        if (i === 1 && this.mode === 'desktop' && this.desktop) {
          this.desktop.writeHand(h);
          syncWorld(h);
        } else if (h.connected || h.triggerHeld || h.aHeld || h.bHeld) {
          releaseAll(h);
          h.connected = false;
          h.source = null;
        }
      }
    }
    for (let i = 0; i < 2; i++) {
      const o = this._overrides[i];
      if (o) this._applyOverride(this.hands[i], o);
    }

    this._updateLead(frame && xr.isPresenting ? frame : null, dt);
    if (this._loop) {
      try { this._loop(dt, now / 1000); } catch (e) { console.error('[rig loop]', e); }
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** displayLead for this frame (see the header). */
  _updateLead(frame, dt) {
    let raw = NaN;
    const pdt = frame && frame.predictedDisplayTime;
    if (typeof pdt === 'number' && pdt > 0) {
      const l = (pdt - performance.now()) / 1000;
      if (l > -0.05 && l < 0.2) raw = Math.min(LEAD_XR_MAX, Math.max(0, l));
    }
    const src = raw === raw ? 'xr' : 'frames';
    if (raw !== raw) raw = Math.min(LEAD_MAX, Math.max(LEAD_MIN, 1.5 * this.frameInterval));
    if (!this._leadInit || src !== this.leadSource) { this.displayLead = raw; this._leadInit = true; this.leadSource = src; return; }
    this.displayLead += (raw - this.displayLead) * (1 - Math.exp(-Math.max(0, dt) / LEAD_TAU));
  }

  _updateXR(frame) {
    const xr = this.renderer.xr;
    const ref = xr.getReferenceSpace();
    // head: the eye cameras three.js set from this frame's viewer pose; also bring rig.camera up to date
    xr.updateCamera(this.camera);
    const cams = xr.getCamera().cameras;
    const pm = this.player.matrixWorld;
    if (cams.length >= 2) {
      _v.copy(cams[0].position).add(cams[1].position).multiplyScalar(0.5);
    } else if (cams.length === 1) {
      _v.copy(cams[0].position);
    }
    if (cams.length) {
      _m.compose(_v, cams[0].quaternion, _s.set(1, 1, 1)).premultiply(pm);
      _m.decompose(this.head.position, this.head.quaternion, _s);
    }

    const seen0 = this._readSources(frame, ref, 0);
    const seen1 = this._readSources(frame, ref, 1);
    if (!seen0) this._lose(0);
    if (!seen1) this._lose(1);
  }

  /** Read the input source of one handedness from this frame. Returns true if the hand was tracked. */
  _readSources(frame, ref, index) {
    const h = this.hands[index];
    const want = index === 0 ? 'left' : 'right';
    const sources = frame.session.inputSources;
    let src = null;
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i];
      if (s && s.handedness === want && !s.hand) { src = s; break; }
    }
    if (!src) { h.source = null; return false; }
    if (h.source !== src) {
      // a new / swapped controller: forget held buttons so stale state cannot produce edges
      releaseAll(h);
    }
    h.source = src;
    if (this._blurred || !ref) return false;

    const override = this._overrides[index];
    let tracked = false;
    if (!override) {
      let aimPose = null;
      let gripPose = null;
      try {
        aimPose = src.targetRaySpace ? frame.getPose(src.targetRaySpace, ref) : null;
        gripPose = src.gripSpace ? frame.getPose(src.gripSpace, ref) : null;
      } catch { /* the frame is no longer active */ }
      if (!gripPose) gripPose = aimPose;
      if (!aimPose) aimPose = gripPose;
      if (gripPose) {
        tracked = true;
        _m.fromArray(gripPose.transform.matrix);
        _m.decompose(h.grip.position, h.grip.quaternion, _s);
        _m.fromArray(aimPose.transform.matrix);
        _m.decompose(h.aim.position, h.aim.quaternion, _s);
        syncWorld(h);
      }
    } else tracked = true;

    if (!tracked) return false;
    h.connected = true;
    if (override) return true;   // buttons come from the override
    const gp = src.gamepad;
    if (gp) {
      const b = gp.buttons;
      const ax = gp.axes;
      setTrigger(h, b[0] ? b[0].value || (b[0].pressed ? 1 : 0) : 0);
      setSqueeze(h, b[1] ? b[1].value || (b[1].pressed ? 1 : 0) : 0);
      setDigital(h, !!(b[3] && b[3].pressed), !!(b[4] && b[4].pressed), !!(b[5] && b[5].pressed));
      if (ax.length >= 4) { h.stick.x = dead(ax[2] || 0); h.stick.y = -dead(ax[3] || 0); }
      else if (ax.length >= 2) { h.stick.x = dead(ax[0] || 0); h.stick.y = -dead(ax[1] || 0); }
      else h.stick.x = h.stick.y = 0;
      if (h.stick.y === 0) h.stick.y = 0;   // no −0
    } else {
      setTrigger(h, 0); setSqueeze(h, 0); setDigital(h, false, false, false);
      h.stick.x = h.stick.y = 0;
    }
    return true;
  }

  /** A hand that is not tracked this frame: keep the pose, release the buttons. */
  _lose(index) {
    if (this._overrides[index]) return;
    const h = this.hands[index];
    if (h.connected || h.triggerHeld || h.squeezeHeld || h.aHeld || h.bHeld) releaseAll(h);
    h.connected = false;
  }

  _applyOverridePose(h, o) {
    h.grip.position.copy(o.position);
    h.grip.quaternion.copy(o.quaternion);
    h.aim.position.copy(o.aimPosition || o.position);
    h.aim.quaternion.copy(o.aimQuaternion || o.quaternion);
    // poses are world space: undo the player transform (identity in practice)
    const pm = this.player.matrixWorld;
    if (!isIdentity(pm)) {
      _m.copy(pm).invert();
      h.grip.applyMatrix4(_m);
      h.aim.applyMatrix4(_m);
    }
    h.connected = true;
    syncWorld(h);
  }

  _applyOverride(h, o) {
    this._applyOverridePose(h, o);
    const t = typeof o.trigger === 'number' ? o.trigger : 0;
    setTrigger(h, t);
  }

  // ------------------------------------------------------------------------------------------------- haptics

  _pulse(h, intensity, ms) {
    try {
      const scale = this.settings ? Number(this.settings.get('haptics')) : 1;
      const v = Math.max(0, Math.min(1, (Number(intensity) || 0) * (Number.isFinite(scale) ? scale : 1)));
      const d = Math.max(1, Math.min(5000, Number(ms) || 0));
      if (v <= 0.001) return;
      const gp = h.source && h.source.gamepad;
      if (!gp) return;
      const now = performance.now();
      // rate limit: while a pulse is running, only a stronger one replaces it
      if (now < h._hapticUntil && v <= h._hapticLevel + 1e-3) return;
      h._hapticUntil = now + d;
      h._hapticLevel = v;
      const act = gp.hapticActuators && gp.hapticActuators[0];
      let p = null;
      if (act && typeof act.pulse === 'function') p = act.pulse(v, d);
      else if (gp.vibrationActuator && typeof gp.vibrationActuator.playEffect === 'function') {
        p = gp.vibrationActuator.playEffect('dual-rumble', { startDelay: 0, duration: d, strongMagnitude: v, weakMagnitude: v });
      }
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch { /* haptics are optional */ }
  }

  // ------------------------------------------------------------------------------------------------- session

  async _endSession() {
    const s = this._session;
    if (!s) return;
    const ended = new Promise((resolve) => {
      if (this._session !== s) { resolve(); return; }
      const t = setTimeout(resolve, 3000);
      this.once('exit', () => { clearTimeout(t); resolve(); });
    });
    try { await s.end(); } catch { /* already ending */ }
    if (this._session === s) {
      // some runtimes resolve end() before dispatching 'end'; give it a moment, then clean up ourselves
      await Promise.race([ended, new Promise((r) => setTimeout(r, 500))]);
      if (this._session === s) this._onSessionEnd();
    } else await ended;
  }

  _detachSession() {
    const s = this._session;
    if (!s) return;
    s.removeEventListener('end', this._sessionEnd);
    s.removeEventListener('visibilitychange', this._sessionVis);
    this._session = null;
  }

  _onSessionEnd() {
    if (!this._session) return;
    this._detachSession();
    const wasBlurred = this._blurred;
    this._blurred = false;
    this.renderer.setClearColor(0x000000, 1);
    if (wasBlurred) this.emit('focus', {});
    this._toNone();
  }

  _toNone() {
    this.mode = 'none';
    for (let i = 0; i < 2; i++) {
      const h = this.hands[i];
      h.source = null;
      if (!this._overrides[i]) { releaseAll(h); h.connected = false; }
    }
    this.camera.position.set(0, DEFAULT_EYE_HEIGHT, 0);
    this.camera.quaternion.identity();
    this.camera.updateMatrixWorld(true);
    this._onResize();
    this._last = -1;
    this.emit('exit', {});
  }

  _onSessionVisibility() {
    const s = this._session;
    if (!s) return;
    const vis = s.visibilityState;
    if (vis === 'visible') {
      if (this._blurred) { this._blurred = false; this._last = -1; this.emit('focus', {}); }
    } else if (!this._blurred) {
      this._blurred = true;
      this._last = -1;
      for (let i = 0; i < 2; i++) this._lose(i);
      this.emit('blur', {});
    }
  }

  _onDocVisibility() {
    if (this.mode !== 'desktop') return;
    if (document.visibilityState === 'hidden') {
      if (!this._blurred) { this._blurred = true; this._last = -1; this.emit('blur', {}); }
    } else if (this._blurred) { this._blurred = false; this._last = -1; this.emit('focus', {}); }
  }

  // ------------------------------------------------------------------------------------------------- desktop

  _enterDesktop() {
    if (!this.desktop) this.desktop = new DesktopControls({ canvas: this.renderer.domElement, camera: this.camera });
    this.desktop.attach();
    this._blurred = document.visibilityState === 'hidden';
    this.renderer.setClearColor(0x000000, 1);
  }

  _leaveDesktop() {
    if (this.desktop) this.desktop.detach();
    if (this.mode === 'desktop') {
      const h = this.hands[1];
      if (!this._overrides[1]) { releaseAll(h); h.connected = false; }
      if (this._blurred) { this._blurred = false; this.emit('focus', {}); }
    }
  }

  _onResize() {
    if (this.renderer.xr.isPresenting) return;
    const el = this.container;
    const w = Math.max(1, (el && el.clientWidth) || globalThis.innerWidth || 1);
    const h = Math.max(1, (el && el.clientHeight) || globalThis.innerHeight || 1);
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.emit('resize', { aspect: w / h });
  }

  /** The window's vertical field of view in degrees (a headset has its own). */
  setFov(deg) {
    this.fov = deg;
    if (this.renderer.xr.isPresenting) return;
    this.camera.fov = deg;
    this.camera.updateProjectionMatrix();
  }
}

function isIdentity(m) {
  const e = m.elements;
  return e[0] === 1 && e[5] === 1 && e[10] === 1 && e[15] === 1 && e[12] === 0 && e[13] === 0 && e[14] === 0 &&
    e[1] === 0 && e[2] === 0 && e[4] === 0 && e[6] === 0 && e[8] === 0 && e[9] === 0;
}
