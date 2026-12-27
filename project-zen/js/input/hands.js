// js/input/hands.js — DESIGN §5: one "hand state" per hand whatever drives it (WebXR hand tracking, a controller,
// or the PC stand-in), and the hand you see (a jointed indigo hand; piece by piece along the real joints when hand-tracked).
import * as THREE from 'three';
import { COLORS, CONTROLLER, HANDPOSE, ITEMS } from '../config.js';
import { ShapeTracker, JOINTS } from './hand-pose.js';
import { lit, hdr } from '../gfx/materials.js';
import { fuse } from '../gfx/onedraw.js';
import { loft } from '../gfx/shape.js';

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
  h.pos.set(t.x, t.y, t.z).add(tmpV.set(0, 0, -CONTROLLER.tipFwd).applyQuaternion(h.aimQuat));   // from the middle of the closed fist toward the knuckles
  const b = src.gamepad?.buttons || [];
  const trig = b[0]?.value ?? 0, grip = b[1]?.value ?? 0;
  h.buttons = { trigger: trig, grip, a: !!b[4]?.pressed, b: !!b[5]?.pressed };
  if (grip >= CONTROLLER.grip || (h.shape === 'fist' && grip > CONTROLLER.gripOff)) { h.shape = 'fist'; h.grabStrength = grip; h.strong = trig >= CONTROLLER.trigger; }
  else if (trig >= CONTROLLER.trigger) { h.shape = 'pinch'; h.grabStrength = 0.5; h.strong = false; }
  else { h.shape = 'open'; h.grabStrength = grip; h.strong = false; }
  h.palmNormal.set(h.idx ? -1 : 1, 0, 0).applyQuaternion(h.quat);
  h.edgeDir.set(0, -1, 0).applyQuaternion(h.aimQuat);
  h.fingerDir.set(0, 0, -1).applyQuaternion(h.aimQuat);
}

function lost(h, dt) {
  h.lost += dt;
  if (h.lost > 0.2) h.tracked = false;   // keep the last state 0.2 s, then the hand stops touching anything
}

// ---------- the hand you see ----------
// A jointed hand like the ones it fights, in your own indigo: balls, tapered pieces, a pale ring at the wrist.
// How it holds: `tilt` leans the fist back from upright so that its tunnel runs along the thing held; `index` is the trigger finger.
const HOLD = { gun: { tilt: 0.27, index: 0.42 }, blade: { tilt: 0.58 }, bow: { tilt: 0.12 }, ball: { tilt: 0.3, curl: 0.62 }, flat: { tilt: 0.1, curl: 0.78 } };
const TUNNEL = V().set(0, -0.031, -0.031);   // where a rod runs through the closed fist (hand frame: palm down, fingers toward −Z)
const FINGER = [[-0.0285, 0.043, 0.027, 0.022, 0.0185], [-0.0095, 0.047, 0.031, 0.024, 0.019], [0.0095, 0.044, 0.029, 0.023, 0.0182], [0.028, 0.036, 0.022, 0.019, 0.0162]];   // across, three lengths, width
const piece = (l, w, tip = 0.9) => loft([[0.003, 0.72, 0.7], [-0.16 * l, 1, 0.98], [-0.7 * l, 0.94 * tip + 0.05, 0.92 * tip], [-l + 0.002, 0.74 * tip, 0.7 * tip]].map(([z, a, b]) => ({ at: [0, 0, z], w: w * a, h: w * b, c: w * 0.3 })));
export class HandView {
  constructor(scene, side) {
    this.side = side;
    this.group = new THREE.Group(); scene.add(this.group);
    this.mat = lit(0x2a3b6b, { roughness: 0.42, metalness: 0.15, emissive: 0x000000, facet: true, env: 1.15 });
    this.glow = 0;
    const add = (geo, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, this.mat); m.position.set(x, y, z); parent.add(m); return m; }, ball = (r) => new THREE.IcosahedronGeometry(r, 1);
    const s = side === 'left' ? 1 : -1;   // thumb side
    // the modelled hand (controller / PC): palm down (−Y), fingers toward −Z
    this.model = new THREE.Group(); this.group.add(this.model);
    add(loft([[0.062, 0.046, 0.034, 0], [0.04, 0.058, 0.036, 0], [0.008, 0.077, 0.033, 0], [-0.024, 0.081, 0.027, 0.0005], [-0.036, 0.074, 0.02, 0.0005]].map(([z, w, h, y]) => ({ at: [0, y, z], w, h, c: h * 0.32 }))), this.model);
    add(loft([[0.036, 0.034, 0.006, 0.0165], [0.028, 0.044, 0.009, 0.0165], [-0.012, 0.058, 0.009, 0.0145], [-0.022, 0.05, 0.005, 0.0125]].map(([z, w, h, y]) => ({ at: [0, y, z], w, h, c: 0.003 }))), this.model);   // the back of the hand
    add(loft([[0.05, 0.022, 0.02], [0.03, 0.032, 0.027], [0.006, 0.026, 0.024]].map(([z, w, h]) => ({ at: [0.026 * s, -0.0075, z], w, h, c: h * 0.32 }))), this.model);   // the ball of the thumb
    this.fingers = FINGER.map(([x, l1, l2, l3, w], i) => {
      const root = new THREE.Group(), j2 = new THREE.Group(), j3 = new THREE.Group(); root.position.set(x * -s, 0, -0.036 + 0.004 * Math.abs(i - 1.2)); j2.position.z = -l1; j3.position.z = -l2; this.model.add(root); root.add(j2); j2.add(j3);
      add(ball(w * 0.56), root); add(piece(l1, w), root); add(ball(w * 0.49), j2); add(piece(l2, w * 0.93), j2); add(ball(w * 0.44), j3); add(piece(l3, w * 0.86, 0.78), j3); return { root, j2, j3 };
    });
    this.thumb = new THREE.Group(); this.thumb.position.set(0.038 * s, -0.008, 0.02); this.model.add(this.thumb); this.thumb2 = new THREE.Group(); this.thumb2.position.z = -0.034; this.thumb.add(this.thumb2);
    add(ball(0.0118), this.thumb); add(piece(0.034, 0.0215), this.thumb); add(ball(0.0102), this.thumb2); add(piece(0.029, 0.0192, 0.82), this.thumb2);
    // the wrist (the beads hang here)
    this.wrist = new THREE.Group(); this.wrist.position.set(0, 0, 0.065); this.model.add(this.wrist);
    fuse(this.model, 'hand' + side);
    this.model.add(new THREE.Mesh(CUFF, cuffMat()));
    // joints (hand tracking): a piece from each joint to the next
    this.joints = new THREE.InstancedMesh(piece(1, 1), this.mat, BONES.length);
    this.joints.frustumCulled = false; this.joints.visible = false;
    this.group.add(this.joints);
    this.curl = 0; this.index = 0; this.hold = 0; this.tilt = 0;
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
      const off = V().subVectors(h.disp, h.pos), up = V().copy(h.palmNormal).negate();
      BONES.forEach(([a, b, w, k], i) => {
        const p = V().fromArray(h.joints[a]), q = V().fromArray(h.joints[b]), L = Math.max(0.004, p.distanceTo(q)); tmpQ.setFromRotationMatrix(tmpM.lookAt(p, q, up));
        this.joints.setMatrixAt(i, tmpM.compose(p.add(off), tmpQ, V().set(w, k, L)));
      });
      this.joints.instanceMatrix.needsUpdate = true;
      const w = h.joints.wrist;
      this.trackedWrist.position.set(w[0], w[1], w[2]); this.trackedWrist.quaternion.copy(h.quat);
      return;
    }
    this.model.visible = true; this.joints.visible = false;
    const it = h.holding, spec = it?.spec, H = !it ? null : spec.gun ? HOLD.gun : it.isBlade ? HOLD.blade : spec.bow ? HOLD.bow : ['star', 'fan', 'slug'].includes(it.type) ? HOLD.flat : HOLD.ball, ctl = h.source === 'controller', e = Math.min(1, dt * 25), s = this.side === 'left' ? 1 : -1;
    // it lies along the line you point (WebXR: the grip's own −Z runs out past the thumb, not along the fingers), palm turned in; bare on a PC, half turned in
    this.group.position.copy(h.disp); this.group.quaternion.copy(ctl && h.aimQuat ? h.aimQuat : h.quat);
    this.hold += ((H ? 1 : 0) - this.hold) * e; this.tilt += ((H?.tilt || 0) - this.tilt) * e;
    const roll = ctl || H ? Math.PI / 2 : h.palmUp ? 0 : 1.0; this.roll = this.roll === undefined ? roll : this.roll + (roll - this.roll) * e;
    this.model.rotation.set(-this.tilt, 0, this.roll * s); this.model.position.copy(TUNNEL).applyEuler(this.model.rotation).multiplyScalar(-this.hold);   // what it holds goes through the fist
    const want = H ? H.curl ?? 0.8 : h.shape === 'fist' ? 1 : h.shape === 'pinch' ? 0.45 : h.shape === 'none' ? 0.5 : Math.min(0.3, h.grabStrength * 0.4); this.curl += (want - this.curl) * e;
    const first = H?.index ? H.index + 0.16 * Math.min(1, h.buttons?.trigger || (it.cool > 0 ? 1 : 0)) : !H && h.shape === 'pinch' ? 0.55 : this.curl; this.index += (first - this.index) * e;
    this.fingers.forEach((f, i) => { const c = i ? this.curl : this.index, g = 1 + 0.05 * (i - 1.5) * (1 - c); f.root.rotation.x = -c * 1.42 * g; f.root.rotation.y = (i - 1.4) * 0.07 * s * (1 - c); f.j2.rotation.x = -c * 1.72; f.j3.rotation.x = -c * 1.0; });
    this.thumb.rotation.set(-0.18 - this.curl * 0.62, (-0.62 + this.curl * 0.95) * s, 0); this.thumb2.rotation.set(-0.1 - this.curl * 0.35, this.curl * 0.85 * s, 0);
  }

  // the wrist group to hang things from (beads)
  wristNode(h) { return h.source === 'hand' ? this.trackedWrist : this.wrist; }
}
const CUFF = loft([[0.056, 0.05, 0.038], [0.06, 0.056, 0.043], [0.074, 0.058, 0.045], [0.079, 0.052, 0.04], [0.0785, 0.043, 0.031], [0.07, 0.041, 0.029]].map(([z, w, h]) => ({ at: [0, 0, z], w, h, c: h * 0.32 }))), cuffMat = () => (cuffMat.m ||= lit(0xdbe7f4, { roughness: 0.16, metalness: 0.45, env: 1.4, facet: true }));
// the bones of a tracked hand: from, to, width, thickness
const BONES = [['index', 0.0185], ['middle', 0.019], ['ring', 0.0182], ['pinky', 0.0162]].flatMap(([f, w]) => { const j = (n) => `${f}-finger-${n}`; return [['wrist', j('phalanx-proximal'), 0.027, 0.029], [j('phalanx-proximal'), j('phalanx-intermediate'), w, w], [j('phalanx-intermediate'), j('phalanx-distal'), w * 0.93, w * 0.93], [j('phalanx-distal'), j('tip'), w * 0.86, w * 0.8]]; }).concat([['wrist', 'thumb-phalanx-proximal', 0.03, 0.028], ['thumb-phalanx-proximal', 'thumb-phalanx-distal', 0.0215, 0.021], ['thumb-phalanx-distal', 'thumb-tip', 0.019, 0.0175]]);
