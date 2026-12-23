// js/input/hands.js — DESIGN §5: one "hand state" per hand whatever drives it (WebXR hand tracking, a controller,
// or the PC stand-in), and the hand you see (a washi-white hand with an ink outline; joints when hand-tracked).
import * as THREE from 'three';
import { COLORS, CONTROLLER, HANDPOSE, ITEMS } from '../config.js';
import { ShapeTracker, JOINTS } from './hand-pose.js';
import { lit, hdr } from '../gfx/materials.js';
import { fuse } from '../gfx/onedraw.js';

const V = () => new THREE.Vector3();

export class HandState {
  constructor(side) {
    this.side = side; this.idx = side === 'left' ? 0 : 1;
    this.pos = V(); this.prev = V(); this.vel = V(); this.quat = new THREE.Quaternion();
    this.disp = V();               // where the hand is drawn (held at the contact point during hitstop)
    this.dispPrev = V();
    this.shape = 'open'; this.prevShape = 'open';
    this.palmNormal = V().set(this.idx ? -1 : 1, 0, 0); this.edgeDir = V().set(0, -1, 0); this.fingerDir = V().set(0, 0, -1);
    this.grabStrength = 0; this.prevGrab = 0;
    this.tracked = false; this.source = 'none'; this.prevSource = 'none';
    this.disabled = 0;             // seconds the hand's contacts are off (after switching source)
    this.lost = 0;
    this.history = [];             // [{t, p}] for throws
    this.holding = null;           // item
    this.grip = false;             // grabbing now (edge-detected)
    this.gripStart = -99;          // real time when the grab began
    this.releaseAt = -99;
    this.strong = false;           // controller: grip + trigger = hold tight
    this.joints = null;            // hand tracking joint positions
    this.tracker = new ShapeTracker(side);
    this.cooldown = 0;
    this.speed = 0;
    this.buttons = {};
    this.actuator = null;
    this.stuck = null;             // hitstop: a contact point to hold the drawn hand at
  }
  get pa() { return [this.pos.x, this.pos.y, this.pos.z]; }
  // plain object for the pure combat code
  plain() {
    const h = this;
    return {
      tracked: h.tracked && h.disabled <= 0, disabled: h.disabled > 0,
      prev: [h.dispPrev.x, h.dispPrev.y, h.dispPrev.z], pos: [h.disp.x, h.disp.y, h.disp.z], vel: [h.vel.x, h.vel.y, h.vel.z],
      shape: h.shape, holding: h.holding ? h.holding.type : null,
      palmNormal: [h.palmNormal.x, h.palmNormal.y, h.palmNormal.z], edgeDir: [h.edgeDir.x, h.edgeDir.y, h.edgeDir.z], fingerDir: [h.fingerDir.x, h.fingerDir.y, h.fingerDir.z],
    };
  }

  // after the source wrote pos / shape: velocity, history, grab edges
  finish(dt, now) {
    if (this.source !== this.prevSource) { if (this.prevSource !== 'none') this.disabled = 0.3; this.prevSource = this.source; this.history.length = 0; this.prev.copy(this.pos); this.disp.copy(this.pos); }
    this.disabled = Math.max(0, this.disabled - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.tracked) {
      const raw = V().subVectors(this.pos, this.prev).divideScalar(Math.max(dt, 1e-4));
      if (raw.length() > 25) raw.set(0, 0, 0);                    // a tracking jump
      this.vel.lerp(raw, 1 - Math.exp(-dt / 0.02));
      this.history.push({ t: now, p: this.pos.clone(), dt });
      while (this.history.length && now - this.history[0].t > 0.3) this.history.shift();
    } else this.vel.multiplyScalar(0.5);
    this.speed = this.vel.length();
    this.prev.copy(this.pos);
    // the drawn hand
    this.dispPrev.copy(this.disp);
    if (this.stuck) {
      if (this.pos.distanceTo(this.stuck) > 0.12) this.disp.lerp(this.pos, 1 - Math.exp(-dt / 0.05));
      else this.disp.copy(this.stuck);
    } else this.disp.lerp(this.pos, this.disp.distanceTo(this.pos) > 0.3 ? 1 : 1 - Math.exp(-dt / 0.02));
    // grab edges
    const was = this.grip;
    const on = this.source === 'hand' ? ITEMS.grabOn : CONTROLLER.grip;
    const off = this.source === 'hand' ? ITEMS.grabOff : CONTROLLER.gripOff;
    if (!was && (this.grabStrength >= on || this.shape === 'pinch')) { this.grip = true; this.gripStart = now; }
    else if (was && this.grabStrength <= off && this.shape !== 'pinch' && this.shape !== 'fist') { this.grip = false; this.releaseAt = now; }
    this.gripChanged = was !== this.grip;
    this.shapeChanged = this.shape !== this.prevShape;
    this.prevShape = this.shape;
    this.prevGrab = this.grabStrength;
  }

  // the release velocity: the fastest 3 frames of the last 0.10 s (hands) / mean of 0.07 s (controllers)
  throwVelocity(now) {
    const win = this.source === 'hand' ? ITEMS.throwWindowHand : ITEMS.throwWindowCtl;
    const h = this.history.filter((e) => now - e.t <= win + 1e-6);
    if (h.length < 2) return this.vel.clone();
    const vs = [];
    for (let i = 1; i < h.length; i++) vs.push(V().subVectors(h[i].p, h[i - 1].p).divideScalar(Math.max(1e-4, h[i].t - h[i - 1].t)));
    if (this.source === 'hand') {
      vs.sort((a, b) => b.length() - a.length());
      const top = vs.slice(0, 3); const v = V(); top.forEach((x) => v.add(x)); return v.divideScalar(top.length).multiplyScalar(ITEMS.throwBoostHand);
    }
    const v = V(); vs.forEach((x) => v.add(x)); return v.divideScalar(vs.length);
  }
}

const JOINT_POSE_NAMES = JOINTS;
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = V();

// read one WebXR input source into a HandState
export function readXRSource(h, src, frame, ref, dt, { otherHandPos } = {}) {
  h.actuator = src.gamepad?.hapticActuators?.[0] || null;
  if (src.hand && frame.getJointPose) {
    const j = {};
    let ok = true;
    for (const name of JOINT_POSE_NAMES) {
      const space = src.hand.get(name);
      const p = space && frame.getJointPose(space, ref);
      if (!p) { ok = false; break; }
      const t = p.transform.position; j[name] = [t.x, t.y, t.z];
      if (name === 'wrist') { const o = p.transform.orientation; h.quat.set(o.x, o.y, o.z, o.w); }
    }
    h.source = 'hand'; h.aimQuat = null;
    if (!ok) { lost(h, dt); return; }
    h.lost = 0; h.tracked = true; h.joints = j;
    const mid = j['middle-finger-phalanx-proximal'];
    h.pos.set(mid[0], mid[1], mid[2]);
    const overlap = otherHandPos && h.pos.distanceTo(otherHandPos) < HANDPOSE.overlap;
    h.shape = h.tracker.update(dt, j, { overlap });
    const f = h.tracker.feat;
    h.palmNormal.fromArray(f.palmNormal); h.edgeDir.fromArray(f.edgeDir); h.fingerDir.fromArray(f.fingerDir);
    h.grabStrength = f.curlAvg;
    h.strong = h.grabStrength >= 0.8;
    h.buttons = {};
    return;
  }
  h.joints = null;
  h.source = 'controller';
  const space = src.gripSpace || src.targetRaySpace;
  const pose = space && frame.getPose(space, ref);
  if (!pose) { lost(h, dt); return; }
  h.lost = 0; h.tracked = true;
  const t = pose.transform.position, o = pose.transform.orientation;
  h.quat.set(o.x, o.y, o.z, o.w);
  const ray = src.targetRaySpace && frame.getPose(src.targetRaySpace, ref); h.aimQuat ||= new THREE.Quaternion(); if (ray) { const r = ray.transform.orientation; h.aimQuat.set(r.x, r.y, r.z, r.w); } else h.aimQuat.copy(h.quat);
  h.pos.set(t.x, t.y, t.z).add(tmpV.set(0, 0, -CONTROLLER.tipFwd).applyQuaternion(h.quat));
  const b = src.gamepad?.buttons || [];
  const trig = b[0]?.value ?? 0, grip = b[1]?.value ?? 0;
  h.buttons = { trigger: trig, grip, a: !!b[4]?.pressed, b: !!b[5]?.pressed };
  if (grip >= CONTROLLER.grip || (h.shape === 'fist' && grip > CONTROLLER.gripOff)) { h.shape = 'fist'; h.grabStrength = grip; h.strong = trig >= CONTROLLER.trigger; }
  else if (trig >= CONTROLLER.trigger) { h.shape = 'pinch'; h.grabStrength = 0.5; h.strong = false; }
  else { h.shape = 'open'; h.grabStrength = grip; h.strong = false; }
  h.palmNormal.set(h.idx ? -1 : 1, 0, 0).applyQuaternion(h.quat);
  h.edgeDir.set(0, -1, 0).applyQuaternion(h.quat);
  h.fingerDir.set(0, 0, -1).applyQuaternion(h.quat);
}

function lost(h, dt) {
  h.lost += dt;
  if (h.lost > 0.2) h.tracked = false;   // keep the last state 0.2 s, then the hand stops touching anything
}

// ---------- the hand you see ----------
export class HandView {
  constructor(scene, side) {
    this.side = side;
    this.group = new THREE.Group(); scene.add(this.group);
    this.mat = lit(COLORS.ai, { roughness: 0.6, emissive: 0x000000, facet: true, env: 0.8 });
    this.glow = 0;
    const add = (geo, parent) => { const m = new THREE.Mesh(geo, this.mat); parent.add(m); return m; };
    // the modelled hand (controller / PC): palm down (−Y), fingers toward −Z
    this.model = new THREE.Group(); this.group.add(this.model);
    this.palm = add(new THREE.IcosahedronGeometry(1, 1), this.model); this.palm.scale.set(0.04, 0.015, 0.047);
    this.palm.position.set(0, 0, 0.01);
    this.fingers = [];
    const s = side === 'left' ? 1 : -1;   // thumb side
    [-0.027, -0.009, 0.009, 0.026].forEach((x, i) => {
      const root = new THREE.Group(); root.position.set(x * -s, 0, -0.035); this.model.add(root);
      const l1 = [0.042, 0.047, 0.044, 0.036][i];
      const seg1 = add(new THREE.CapsuleGeometry(0.0088, l1 - 0.017, 1, 5), root); seg1.rotation.x = Math.PI / 2; seg1.position.z = -l1 / 2;
      const j2 = new THREE.Group(); j2.position.z = -l1; root.add(j2);
      const l2 = l1 * 0.8;
      const seg2 = add(new THREE.CapsuleGeometry(0.0078, l2 - 0.016, 1, 5), j2); seg2.rotation.x = Math.PI / 2; seg2.position.z = -l2 / 2;
      this.fingers.push({ root, j2 });
    });
    this.thumb = new THREE.Group(); this.thumb.position.set(0.04 * s, -0.005, 0.0); this.model.add(this.thumb);
    const th = add(new THREE.CapsuleGeometry(0.0105, 0.035, 1, 5), this.thumb); th.rotation.x = Math.PI / 2; th.position.z = -0.025;
    this.thumb.rotation.y = 0.5 * s;
    // the wrist (the beads hang here)
    this.wrist = new THREE.Group(); this.wrist.position.set(0, 0, 0.065); this.model.add(this.wrist);
    fuse(this.model, 'hand' + side);
    // joints (hand tracking)
    this.joints = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.25, 0), this.mat, 25);
    this.joints.frustumCulled = false; this.joints.visible = false;
    this.group.add(this.joints);
    this.curl = 0; this.pinch = 0;
    this.trackedWrist = new THREE.Group(); this.group.add(this.trackedWrist);
  }

  update(h, dt) {
    const tracked = h.tracked;
    this.group.visible = tracked || h.lost < 0.2;
    this.glow = Math.max(0, this.glow - dt * 8);
    this.mat.emissive.copy(hdr(COLORS.gold, 1.2 * this.glow));
    if (h.source === 'hand' && h.joints) {
      this.model.visible = false; this.joints.visible = true;
      this.group.position.set(0, 0, 0); this.group.quaternion.identity();
      let i = 0;
      for (const name of JOINTS) {
        const p = h.joints[name];
        const r = name === 'wrist' ? 0.016 : name.endsWith('tip') ? 0.0075 : 0.0095;
        tmpM.compose(tmpV.set(p[0], p[1], p[2]).add(V().subVectors(h.disp, h.pos)), tmpQ.identity(), V().setScalar(r));
        this.joints.setMatrixAt(i++, tmpM);
      }
      this.joints.instanceMatrix.needsUpdate = true;
      const w = h.joints.wrist;
      this.trackedWrist.position.set(w[0], w[1], w[2]); this.trackedWrist.quaternion.copy(h.quat);
      return;
    }
    this.model.visible = true; this.joints.visible = false;
    this.group.position.copy(h.disp);
    this.group.quaternion.copy(h.quat);
    // controllers hold the hand palm-inward
    if (h.source === 'controller') this.model.rotation.set(0, 0, this.side === 'left' ? Math.PI / 2 : -Math.PI / 2);
    else this.model.rotation.set(0, 0, 0);
    const wantCurl = h.shape === 'fist' ? 1 : h.shape === 'pinch' ? 0.45 : h.shape === 'none' ? 0.5 : Math.min(0.3, h.grabStrength * 0.4);
    this.curl += (wantCurl - this.curl) * Math.min(1, dt * 25);
    this.fingers.forEach((f, i) => {
      const c = i === 0 && h.shape === 'pinch' ? 0.55 : this.curl;
      f.root.rotation.x = -c * 1.5; f.j2.rotation.x = -c * 1.7;
    });
    this.thumb.rotation.x = -this.curl * 0.8;
  }

  // the wrist group to hang things from (beads)
  wristNode(h) { return h.source === 'hand' ? this.trackedWrist : this.wrist; }
}
