// race/racers/anim.js — the drivers' life: they lean, brace, look into the corner, cheer, flail and sulk, each in
// their own way. Everything is computed from the kart's state every frame; no recorded animation.
//
//   animate(D, k, dt)       D from driver.js, k the kart (docs/DESIGN.md section 6) or a stand-in with some of its fields
//   play(D, event, { dir }) make a racer react now: 'throwF' 'throwB' 'pass' 'gotcha' 'pick' 'grid' … or a clip by its name
//   leave(D)                this racer is gone (the others stop looking at them)
//
// What they can do and who does what is clips.js.
//
// How it works: the kart's state and the running clip set TARGETS for a few channels (lean, twist, nod, …); each channel
// is a spring whose stiffness is part of the racer's style, so the same event looks nervous on one and lazy on another.
// Hands stay on the turning wheel by two-bone IK; a clip can take them off. Hair, scarves and aerials are chains of springs
// pushed by the kart's real acceleration and the wind.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../../engine/util.js';
import { EXPR } from './face.js';
import { CLIPS, COMMON, STYLES } from './clips.js';

const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), _d = V(), _p = V(), _u = V(), _t = V(), _x = V(), _y = V(), _z = V(), _q = Qn(), _q1 = Qn(), _q2 = Qn(), _q3 = Qn(), _inv = Qn();

// the channels. body: k, c of the style's body spring; head: the head spring
const CH = {
  px: 'body', py: 'body', pz: 'body',            // the hips on the seat (metres)
  lean: 'body', twist: 'body', nod: 'body',      // the trunk: + leans right, + turns left, + bends forward (radians)
  bend: 'body',                                  // the upper back alone
  hy: 'head', hp: 'head', hr: 'head', ny: 'head', // the head: + turns left, + looks down, + tilts right; ny lifts it off the neck (metres)
  spin: 'body', flip: 'body',                    // the whole racer about the up axis / the side axis
};
const NAMES = Object.keys(CH);

const BIG = new Set(['lean', 'nod', 'twist', 'py', 'hp']), MIRROR = new Set(['lean', 'twist', 'hy', 'hr', 'spin', 'px']);
const CAST = new Set(); // everybody alive: they look at each other
export function leave(D) { CAST.delete(D); }

function styleOf(D) {
  const id = D.data.style || D.c.id, s = STYLES[id] || {}, m = D.data.motion || {};
  return { ...COMMON, ...s, ...m, face: { ...COMMON.face, ...s.face, ...m.face }, on: { ...COMMON.on, ...s.on, ...m.on }, clips: { ...CLIPS, ...(m.clips || {}) } };
}

// a value on a key track: eased between keys, held at the ends
function track(keys, t) {
  const n = keys.length; if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while (keys[i][0] < t) i++; const a = keys[i - 1], b = keys[i], u = (t - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u);
}
const _arm = { x: 0, y: 0, z: 0, w: 0 }, _feet = { x: 0, y: 0, z: 0, w: 0 };
function armTrack(keys, t, out = _arm) {
  const n = keys.length; let a = keys[0], b = a, u = 0;
  if (t >= keys[n - 1][0]) a = b = keys[n - 1]; else if (t > keys[0][0]) { let i = 1; while (keys[i][0] < t) i++; a = keys[i - 1]; b = keys[i]; u = (t - a[0]) / (b[0] - a[0] || 1); u = u * u * (3 - 2 * u); }
  out.x = lerp(a[1], b[1], u); out.y = lerp(a[2], b[2], u); out.z = lerp(a[3], b[3], u); out.w = lerp(a[4] ?? 1, b[4] ?? 1, u); return out;
}

// how far in front of the head bone the skin between the eyes is (measured once per racer): hands at the face need it
const SKIN = new Map();
function skinZ(D) {
  if (SKIN.has(D.c.id)) return SKIN.get(D.c.id);
  const m = D.meshes.face, e = D.data.face?.eye; let z = 0.22;
  if (m && e) {
    D.group.updateMatrixWorld(true); _m.copy(D.place.matrixWorld).invert().multiply(m.matrixWorld); const n = m.geometry.attributes.position.count, h = D.at.head; let best = -9;
    for (let i = 0; i < n; i++) { m.getVertexPosition(i, _a).applyMatrix4(_m); if (Math.abs(_a.x - h.x) < 0.04 && Math.abs(_a.y - h.y - e.y) < 0.04) best = Math.max(best, _a.z - h.z); } if (best > 0) z = best;
  }
  SKIN.set(D.c.id, z); return z;
}
function init(D) {
  const S = styleOf(D), x = {}, v = {}; for (const n of NAMES) x[n] = v[n] = 0;
  const seat = D.data.seat || {}, A = {};
  const st = D.state = {
    S, x, v, tgt: { ...x }, t: Math.random() * 20, clip: null, ct: 0, cdir: 1, cname: '', quick: 0, steer: 0, drift: 0, spd: 0,
    lastPos: V(), lastVel: V(), acc: V(), have: false, bump: 0, bumpV: 0, blinkT: 1 + Math.random() * 3, shut: 0, sac: 0, sx: 0, sy: 0, happyT: 0, hold: -1, holdT: 0, idleT: 2.5 + Math.random() * 3,
    prev: { boost: 0, hurt: '', trick: 0, air: false, place: 0, item: null, count: 0, end: '' }, passT: 3, trickN: 0, stepAcc: 0, dozeT: 6 + Math.random() * 8, doze: 0, open: { L: 0, R: 0 }, popped: 0,
    rate: 1, turns: {}, rival: null, rivalT: 0, glanceT: 1 + Math.random() * 3, moved: false, gridT: 0, revT: 0, side: 0, drT: 0, fx: 0, fv: 0, flap: 0, eye: V(), seen: 0,
    arms: {}, chains: [], legs: !!D.bones.legL,
  };
  // the wheel the model was built around, and how each hand sits on it
  const ang = seat.angle ?? 1.2, tl = seat.tilt ?? 0.55;
  for (const sd of ['L', 'R']) {
    const m = sd === 'L' ? 1 : -1, arm = D.bones['arm' + sd], fore = D.bones['fore' + sd], hand = D.bones['hand' + sd]; if (!hand) continue;
    const r = D.rest, g = new THREE.Vector3(...(seat.grip || [0.19, 0.32, 0.59])); g.x *= m; const E = new THREE.Vector3(...(seat.elbow || [0.7, -0.6, -0.1])); E.x *= m;
    A[sd] = { m, arm, fore, hand, open: D.bones['open' + sd], l1: r['fore' + sd].length(), l2: r['hand' + sd].length(), dir1: r['fore' + sd].clone().normalize(), dir2: r['hand' + sd].clone().normalize(), pole: E.normalize(),
      wrist: D.at['hand' + sd].clone().sub(g), ang: ang * m, frame0: wheelQuat(tl, new THREE.Quaternion()), p: V(), w: 0, pv: V(), has: false, restBend: null };
  }
  st.arms = A;
  if (st.legs) for (const sd of ['L', 'R']) { const r = D.rest; st.arms['leg' + sd] = { m: sd === 'L' ? 1 : -1, l1: r['shin' + sd].length(), l2: r['foot' + sd].length(), dir1: r['shin' + sd].clone().normalize(), dir2: r['foot' + sd].clone().normalize(), ank: D.at['foot' + sd].clone(), off: D.at['foot' + sd].clone().sub(new THREE.Vector3(...(seat.foot || [0.17, -0.18, 0.84])).multiply(_a.set(sd === 'L' ? 1 : -1, 1, 1))), w: 0, p: V() }; }
  // the face: where hands find it, and where the camera is that sees it
  st.brow = new THREE.Vector3(0, D.data.face?.eye?.y ?? D.data.face?.screen?.y ?? 0.2, skinZ(D)); if (D.bones.head) D.bones.head.scale.setScalar(S.headSize);
  if (D.meshes?.face) D.meshes.face.onBeforeRender = (r, sc, cam) => { st.eye.setFromMatrixPosition(cam.matrixWorld); st.seen = 0.5; };
  CAST.add(D);
  for (const c of D.data.chains || []) {
    const bones = c.bones.map((n) => D.bones[n]).filter(Boolean); if (!bones.length) continue;
    const dirs = c.bones.map((n, i) => (i + 1 < c.bones.length ? D.rest[c.bones[i + 1]].clone() : D.rest[n].clone()).normalize());
    st.chains.push({ c, bones, dirs, a: bones.map(V), v: bones.map(V), ph: Math.random() * 9 });
  }
  return st;
}
// the frame of a steering wheel leaning back by `tilt`: x left, y up along the wheel, z = away from the driver
function wheelQuat(tilt, q) { return q.setFromAxisAngle(_a.set(1, 0, 0), Math.abs(tilt)); }

export function play(D, name, { dir = 1, force = false } = {}) {
  const st = D.state || init(D), S = st.S; let ev = S.on[name] ?? name; if (Array.isArray(ev)) ev = ev[(st.turns[name] = (st.turns[name] ?? -1) + 1) % ev.length];
  if (EXPR[ev] !== undefined && !S.clips[ev]) { hold(D, EXPR[ev], 1.1); return true; } // (a look says enough)
  const cl = S.clips[ev]; if (!cl) return false;
  if (name === 'gotcha' && (st.clip || Math.abs(st.drift) > 0.4 || st.passT > 3)) return false; // (busy)
  if (st.clip && !force && st.cname.startsWith('hit') && st.ct < st.clip.t) return false; // being hit is not interrupted
  stop(st); st.clip = cl; st.ct = 0; st.cdir = dir; st.cname = name; st.rate = /^(trick|throw|hit|boost|pass$)/.test(name) ? 1 : S.tempo; return true;
}
// the end of a clip: whole turns are forgotten, or the springs would wind them back
function stop(st) { st.clip = null; st.x.spin = wrap(st.x.spin); st.x.hy = wrap(st.x.hy); st.x.flip = wrap(st.x.flip); }
// the nearest other racer within dx to the side and dz along the road; st.side: on which side (1 = left)
function neighbour(D, dx, dz) {
  const st = D.state, home = D.root.parent; let best = null, bd = 1e9; _q.copy(D.root.quaternion).invert();
  for (const o of CAST) { if (o === D || !o.root || o.root.parent !== home) continue; _a.subVectors(o.root.position, D.root.position).applyQuaternion(_q); const d = Math.abs(_a.x) + Math.abs(_a.z); if (Math.abs(_a.x) < dx && Math.abs(_a.z) < dz && Math.abs(_a.y) < 3 && d < bd) { bd = d; best = o; st.side = Math.sign(_a.x) || 1; } }
  return best;
}
/** a mood for a while */
export function hold(D, e, secs) { const st = D.state || init(D); st.hold = e; st.holdT = secs; }

// two bones reach for p; everything in the frame of the first bone's parent chain (root space). qp: world rotation of that parent
function solve(limb, b1, b2, S, target, pole, qParent, stretch) {
  _d.subVectors(target, S); let L = _d.length(); const max = (limb.l1 + limb.l2) * 0.998, k = L > max ? Math.min(L / max, stretch) : 1, l1 = limb.l1 * k, l2 = limb.l2 * k;
  _u.copy(_d).divideScalar(L || 1); L = Math.min(L, (l1 + l2) * 0.999); L = Math.max(L, Math.abs(l1 - l2) + 0.02);
  _p.copy(pole).addScaledVector(_u, -pole.dot(_u)); if (_p.lengthSq() < 1e-5) _p.set(0, -1, 0).addScaledVector(_u, _u.y); _p.normalize();
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _a.copy(_u).multiplyScalar(x).addScaledVector(_p, h); _b.copy(_u).multiplyScalar(L).sub(_a); // upper and lower bone
  // turn the rest directions onto them; the pole keeps the elbow from rolling
  basis(limb.dir1, limb.bendN0 || (limb.bendN0 = bendNormal(limb)), _q1); _x.crossVectors(_a, _b); if (_x.lengthSq() < 1e-8) _x.crossVectors(_u, _p); basis(_c.copy(_a).normalize(), _x.normalize(), _q2); _q1.invert(); _q2.multiply(_q1); // world rotation of bone 1
  basis(limb.dir2, limb.bendN0, _q1); basis(_c.copy(_b).normalize(), _x, _q3); _q1.invert(); _q3.multiply(_q1); // … of bone 2
  _inv.copy(qParent).invert(); b1.quaternion.copy(_inv).multiply(_q2); _inv.copy(_q2).invert(); b2.quaternion.copy(_inv).multiply(_q3);
  limb.k = k; limb.qEnd = (limb.qEnd || Qn()).copy(_q3);
}
const bendNormal = (l) => { const n = V().crossVectors(l.dir1, l.dir2); return n.lengthSq() < 1e-6 ? n.set(1, 0, 0) : n.normalize(); };
// a rotation whose x axis is along d and whose z axis is as close to n as possible
function basis(d, n, q) { _z.copy(n).addScaledVector(d, -n.dot(d)).normalize(); _y.crossVectors(_z, d); _m.makeBasis(d, _y, _z); return q.setFromRotationMatrix(_m); }

const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function animate(D, k, dt, now = false) {
  const st = D.state || init(D), S = st.S, B = D.bones, P = st.prev, T = st.tgt;
  if (dt > 0.05) dt = 0.05; st.t += dt; const t = st.t;
  // ---------------------------------------------------------------- what the kart is doing
  const speed = k.speed || 0, top = k.maxSpeed || 25, sn = clamp(speed / top, 0, 1.4), boost = k.boost || 0, spin = k.spin || 0;
  st.steer = damp(st.steer, clamp(k.steer || 0, -1, 1), 11, dt); const s = st.steer;
  const dr0 = k.drift?.active ? k.drift.dir : (k.driftBlend || 0) * (k.driftDir || 0); st.drift = damp(st.drift, dr0 || 0, 8, dt); const dr = st.drift;
  // real acceleration of the kart in its own axes, from where it stands
  const root = D.root, pos = root ? root.position : null;
  if (pos && dt > 0) {
    _a.copy(pos); _a.y += D.hop || 0; if (!st.have) { st.lastPos.copy(_a); st.lastVel.set(0, 0, 0); st.have = true; }
    _b.subVectors(_a, st.lastPos).divideScalar(dt); if (_b.lengthSq() > 3600) _b.copy(st.lastVel);
    _c.subVectors(_b, st.lastVel).divideScalar(dt); st.lastPos.copy(_a); st.lastVel.copy(_b); _c.applyQuaternion(_q.copy(root.quaternion).invert()); _c.clampLength(0, 60); st.acc.lerp(_c, 1 - Math.exp(-14 * dt));
  }
  const ax = clamp(st.acc.x / 30, -1, 1), ay = clamp(st.acc.y / 40, -1, 1), az = clamp(st.acc.z / 25, -1, 1);
  // the body bobs on the seat: pushed down by a landing, lifted over a crest
  st.bumpV += ((-ay * 0.09 * S.bounce - st.bump) * 260 - st.bumpV * 14) * dt; st.bump = clamp(st.bump + st.bumpV * dt, -0.09, 0.12);
  if (k.air) st.bump = damp(st.bump, 0.05 * S.bounce, 6, dt);

  // ---------------------------------------------------------------- events
  st.passT -= dt; st.happyT -= dt; st.holdT -= dt;
  const hurt = k.hitKind || (spin > 0 ? 'spin' : ''), real = !!(k.loc && root), drifting = !!k.drift?.active;
  if (hurt && !P.hurt) { play(D, 'hit.' + (S.on['hit.' + hurt] ? hurt : 'spin'), { force: true, dir: k.hitSide || 1 }); st.rivalT = 0; }
  if (!hurt && P.hurt) { if (S.on.after) play(D, 'after', { force: true }); else if (st.cname.startsWith('hit')) stop(st); }
  if (k.trick && k.air && !P.trick) { const l = S.on.trick; play(D, Array.isArray(l) ? l[(k.trick - 1) % l.length] : l, { dir: k.trickDir || (s < -0.1 ? -1 : 1) }); st.cname = 'trick'; st.rate = 1; }
  if (!k.air && P.air && st.cname === 'trick') stop(st);
  const end = !k.finished ? '' : k.place <= 3 ? 'win' : k.place >= 6 ? 'lose' : 'mid'; // (the place on the podium can be another one)
  if (end !== P.end) { stop(st); if (end) play(D, end, { force: true }); }
  if (boost > 0 && P.boost <= 0) { st.happyT = 0.9; if (S.on.boost && boost > 0.6 && !st.clip && !drifting && speed > 5) play(D, 'boost'); }
  // overtaking and being overtaken: a look at the other one, and what one thinks of it
  if (!end && k.place && P.place && k.place !== P.place && st.passT < 0 && spin <= 0 && !k.air && speed > 8 && (st.rival = root ? neighbour(D, 6, 8) : null)) {
    const won = k.place < P.place; st.passT = won ? 5 : 7; st.rivalT = 1.25; if (won) st.happyT = 1.3;
    if (!st.clip && !drifting && (won || S.on.passed)) play(D, won ? 'pass' : 'passed', { dir: -st.side });
  }
  // side by side: a glance now and then
  st.rivalT -= dt; if (real && !end && (st.glanceT -= dt) < 0) { st.glanceT = 0.5; if (st.rivalT < 0 && speed > 8 && !hurt && !drifting && Math.random() < 0.4 && (st.rival = neighbour(D, 4.6, 3.2))) { st.rivalT = 0.5 + Math.random() * 0.5; st.glanceT = 2.5 + Math.random() * 3; } }
  const throwing = { pudding: 1, bubble: 1, triplebubble: 1, homing: 1, firework: 1 };
  if (P.item && throwing[P.item] && spin <= 0 && (k.item !== P.item || (k.itemCount || 0) < P.count) && !st.cname.startsWith('hit')) play(D, P.item === 'pudding' || (k.brake || 0) > 0.5 ? 'throwB' : 'throwF', { force: true });
  P.boost = boost; P.hurt = hurt; P.trick = k.trick || 0; P.air = !!k.air; P.place = k.place || 0; P.item = k.item || null; P.count = k.itemCount || 0; P.end = end;
  if (k.idle) { st.idleT -= dt; if (st.idleT < 0 && !st.clip) { st.idleT = 3.5 + Math.random() * 3.5; play(D, 'idle'); } }
  // on the grid everybody has a ritual, one after the other; when the engines rev for the start they sit ready
  if (speed > 1.5) st.moved = true;
  const grid = real && !st.moved && !end && !hurt; st.revT = grid && (k.rev || 0) > 0.75 ? st.revT + dt : 0;
  if (grid && !st.clip && st.revT <= 0) { st.gridT -= dt; if (st.gridT < -0.4 - ((k.gridSlot || 0) % 5) * 0.55) { st.gridT = 2.2 + Math.random() * 1.5; play(D, 'grid'); } }
  if (st.cname === 'grid' && st.clip && (st.moved || st.revT > 0.35)) stop(st);

  // ---------------------------------------------------------------- targets from driving
  for (const n of NAMES) T[n] = S.base[n] || 0;
  const go = clamp(speed / 9, 0, 1), rl = (s * 0.17 * go + dr * 0.20) * S.lean;
  T.lean = rl; T.px = -(s * 0.022 * go + dr * 0.050) * S.lean; T.twist = -(s * 0.12 + dr * 0.24) * S.twist;
  T.hy = -(s * 0.32 + dr * 0.42) * S.look - T.twist * 0.6; T.hr = -rl * 0.45 + s * 0.05;
  T.nod = (-az * 0.10 + sn * 0.07) * S.crouch; T.pz = -az * 0.02;
  if (boost > 0) { const f = ease(0, 0.25, boost); T.nod -= 0.20 * S.push * f; T.hp += 0.12 * S.push * f; T.pz -= 0.035 * S.push * f; }
  if (k.air) { T.py += 0.045 * S.bounce; T.nod -= 0.05; }
  if (st.revT > 0) { T.nod += 0.11; T.hp -= 0.06; T.pz += 0.02; }
  T.py += Math.sin((t * 6.283) / S.breathe[1]) * S.breathe[0]; T.hp += Math.sin((t * 6.283) / S.breathe[1] + 0.6) * S.breathe[0] * 1.2;
  const jt = k.joltT ?? 9; if ((k.jolt || 0) > 0.05 && jt < 0.6) { const w = k.jolt * Math.exp(-6 * jt) * (k.joltSide || 1); T.lean += w * 0.4; T.hr += w * 0.5; }
  if (st.popped > 0) { st.popped -= dt; T.ny += 0.05 * Math.abs(Math.sin(st.popped * 24)) * Math.min(1, st.popped * 2); T.hr += Math.sin(st.popped * 31) * 0.12 * st.popped; }
  else if (S.snap && go > 0.5 && Math.random() < S.snap * dt) st.popped = 0.7;
  if (S.doze && !st.clip && spin <= 0 && !grid && st.rivalT < 0) { // nodding off, then a start
    st.dozeT -= dt; if (st.dozeT < 0) { st.doze += dt; T.nod += ease(0, 2.2, st.doze) * 0.12; T.hp += ease(0, 2.2, st.doze) * 0.16; T.hr += ease(0, 2.2, st.doze) * 0.5; if (st.doze > 2.4 || Math.abs(ax) > 0.5) { st.doze = 0; st.dozeT = 6 + Math.random() * 9; st.v.nod -= 5; st.v.hp -= 8; st.hold = EXPR.surprised; st.holdT = 0.7; } } }
  // gaze: into the corner, at what the race points out (k.watch: a world position), otherwise small quick glances
  let gx = clamp(-(s * 0.55 + dr * 0.75), -1, 1), gy = 0; st.seen -= dt;
  const other = st.rivalT > 0 && !hurt && st.rival?.root?.parent ? st.rival.root.position : null, watch = other || k.watch || D.watch || (end && end !== 'lose' && st.seen > 0 ? st.eye : null); // (at the finish they look into the camera)
  if (watch && spin <= 0 && root) {
    _a.copy(watch).sub(root.position).applyQuaternion(_q.copy(root.quaternion).invert()); _a.y -= other ? 0 : 1.5; const yaw = Math.atan2(_a.x, _a.z), far = other ? 2.9 : 2.1;
    if (Math.abs(yaw) < far) { const y = clamp(yaw, -1.25, 1.25); T.hy = y * (other ? 0.85 : 0.65) - T.twist * 0.6; if (other) T.twist += y * 0.22; gx = clamp(yaw * 1.3, -1, 1); gy = clamp(Math.atan2(_a.y, Math.hypot(_a.x, _a.z)) * 1.5, -1, 1); }
  }
  st.sac -= dt; if (st.sac < 0) { st.sac = 0.5 + Math.random() * 1.9; const w = Math.random() < 0.45 ? 0 : 1; st.sx = (Math.random() - 0.5) * 0.9 * w; st.sy = (Math.random() - 0.5) * 0.5 * w; } gx = clamp(gx + st.sx * (1 - Math.abs(gx)), -1, 1); gy = clamp(gy + st.sy, -1, 1);
  if (k.lookYaw) T.hy += k.lookYaw;

  // ---------------------------------------------------------------- the running clip on top
  let cl = st.clip, wantL = 0, wantR = 0, feet = null;
  if (cl) {
    const c1 = st.ct; st.ct += dt * st.rate;
    if (st.cname === 'trick' && k.air) { const hold = cl.hold ?? (cl.R || cl.hR || cl.L || cl.keys.nod).at(-2)[0]; if (st.ct > hold) st.ct = Math.max(hold, Math.min(c1, st.ct)); } // the pose is held until they land
    else if (st.ct >= cl.t) { if (st.cname === end && Array.isArray(S.on[end])) { const over = st.ct - cl.t; play(D, end, { force: true, dir: -st.cdir }); cl = st.clip; st.ct = over; } else if (cl.loop || st.cname === end) { st.ct %= cl.t; st.x.hy = wrap(st.x.hy); } else { stop(st); cl = null; } }
  }
  if (cl) {
    const m = st.cdir, c = st.ct;
    for (const n in cl.keys) { let v = track(cl.keys[n], c); if (BIG.has(n)) v *= S.big; T[n] += MIRROR.has(n) ? v * m : v; }
    if (cl.wave) { if (cl.wave.includes('L')) m > 0 ? (wantL = 1) : (wantR = 1); if (cl.wave.includes('R')) m > 0 ? (wantR = 1) : (wantL = 1); }
    if (cl.feet) feet = armTrack(cl.feet, c, _feet);
  }
  const lift = cl?.lift;

  // ---------------------------------------------------------------- springs (robots: the pose is taken over in steps)
  let sdt = dt, run = true; if (S.step && !now) { st.stepAcc += dt; run = st.stepAcc >= 1 / S.step; if (run) { sdt = st.stepAcc; st.stepAcc = 0; } }
  const bk = S.body[0], bc = 2 * Math.sqrt(bk) * S.body[1], hk = S.head[0], hc = 2 * Math.sqrt(hk) * S.head[1], X = st.x, Vv = st.v;
  if (now) for (const n of NAMES) { X[n] = T[n]; Vv[n] = 0; }
  else if (run) { const n2 = Math.max(1, Math.ceil(sdt / 0.012)), h = sdt / n2; for (const n of NAMES) { const head = CH[n] === 'head', kk = n === 'spin' || n === 'flip' ? 900 : head ? hk : bk, cc = n === 'spin' || n === 'flip' ? 60 : head ? hc : bc; for (let i = 0; i < n2; i++) { Vv[n] += ((T[n] - X[n]) * kk - Vv[n] * cc) * h; X[n] += Vv[n] * h; } } }

  // ---------------------------------------------------------------- the trunk
  const lean = clamp(X.lean, -0.95, 0.95), nod = X.nod;
  B.hips.position.set(D.rest.hips.x + X.px, D.rest.hips.y + X.py + st.bump, D.rest.hips.z + X.pz);
  B.hips.quaternion.setFromEuler(_e.set(nod * 0.30 + X.flip, X.twist * 0.25 + X.spin, lean * 0.35));
  B.spine.quaternion.setFromEuler(_e.set(nod * 0.35, X.twist * 0.35, lean * 0.35));
  B.chest.quaternion.setFromEuler(_e.set(nod * 0.35 + X.bend, X.twist * 0.40, lean * 0.30));
  const hp = clamp(X.hp - nod * 0.55, -0.9, 0.9);
  B.neck.quaternion.setFromEuler(_e.set(hp * 0.4, X.hy * 0.4, X.hr * 0.4)); B.neck.position.copy(D.rest.neck); B.neck.position.y += Math.max(0, X.ny);
  B.head.quaternion.setFromEuler(_e.set(hp * 0.6, X.hy * 0.6, X.hr * 0.6)); B.head.position.copy(D.rest.head); B.head.position.y += Math.max(0, X.ny) * 0.5 + st.bump * 0.18;
  if (S.swim) { // the fish drifts to the outside of the bowl, and wanders when nothing happens
    const to = clamp((dr * 0.8 + s * go * 0.35 - ax * 0.7) * S.swim, -S.swim, S.swim); st.fv += ((to - st.fx) * 70 - st.fv * 7) * dt; st.fx += st.fv * dt;
    B.head.position.x += clamp(st.fx, -S.swim, S.swim) + Math.sin(t * 0.8) * 0.010; B.head.position.y += Math.sin(t * 1.25) * 0.010; B.head.position.z += Math.sin(t * 0.6) * 0.010;
  }
  if (st.up) for (const n of st.up) if (!lift?.[n] && n !== 'head') B[n].position.copy(D.rest[n]); st.up = lift ? Object.keys(lift) : null;
  if (lift) for (const n in lift) if (B[n]) { const v = track(lift[n], st.ct); if (n === 'head') B.head.position.y += v; else { B[n].position.copy(D.rest[n]); B[n].position.y += v; } }
  st.flap = damp(st.flap, (lift?.bird && B.bird.position.y - D.rest.bird.y > 0.04) || k.air || (boost > 0.3 && B.bird) ? 1 : 0, 12, dt);

  // where the chest is now, seen from the seat (place space)
  const Qc = st.Qc || (st.Qc = Qn()), Pc = st.Pc || (st.Pc = V());
  Pc.copy(B.spine.position).applyQuaternion(B.hips.quaternion).add(B.hips.position); Qc.copy(B.hips.quaternion).multiply(B.spine.quaternion); _a.copy(B.chest.position).applyQuaternion(Qc); Pc.add(_a); Qc.multiply(B.chest.quaternion);

  const Qh = (st.Qh || (st.Qh = Qn())).copy(Qc).multiply(B.neck.quaternion), Ph = (st.Ph || (st.Ph = V())).copy(B.neck.position).applyQuaternion(Qc).add(Pc); _a.copy(B.head.position).applyQuaternion(Qh); Ph.add(_a); Qh.multiply(B.head.quaternion); // … and the head

  // ---------------------------------------------------------------- arms
  st.drT = damp(st.drT, drifting && !cl ? 1 : 0, 7, dt); // a hand off the wheel in a drift (inner, outer)
  const W = D.seat.wheel, turn = D.wheelObj && k.loc ? D.wheelObj.rotation.z : -s * S.steer * (0.55 + 0.45 * Math.min(1, Math.abs(s) + Math.abs(dr))) + dr * 0.35, wq = wheelQuat(W.tilt, st.wq || (st.wq = Qn()));
  const spinQ = _q.setFromAxisAngle(_a.set(0, 0, -1), turn); const wqt = (st.wqt || (st.wqt = Qn())).copy(wq).multiply(spinQ); // (z points away from the driver: a right turn is clockwise)
  const wheel = D.wheelObj, driven = wheel && k.loc; // on the road kartvisual.js turns the wheel, in the menus the driver does
  if (wheel && !driven) { if (!D.wheelRest) D.wheelRest = wheel.rotation.z; wheel.rotation.z = D.wheelRest + turn; }
  for (const sd of ['L', 'R']) {
    const A = st.arms[sd]; if (!A) continue;
    // on the wheel
    const a = A.ang; _t.set(Math.sin(a) * W.radius, Math.cos(a) * W.radius, 0).applyQuaternion(wqt).add(W.center).sub(D.place.position);
    const qh = (A.qh || (A.qh = Qn())).copy(wqt).multiply(_q1.copy(A.frame0).invert()); _b.copy(A.wrist).applyQuaternion(qh); _t.add(_b);
    // … or free, as the clip (or the racer's lazy arm) wants
    let w = 0, fx = 0, fy = 0, fz = 0; const src = cl && (st.cdir > 0 ? cl[sd] : cl[sd === 'L' ? 'R' : 'L']);
    if (src) { const r = armTrack(src, st.ct); w = r.w; fx = r.x; fy = r.y; fz = r.z; }
    const lazy = !S.hold.includes(sd) && S.rest?.[sd];
    if (lazy && w < 1) { fx = lerp(lazy[0], fx, w); fy = lerp(lazy[1], fy, w); fz = lerp(lazy[2], fz, w); w = 1; }
    const free = st.drT > 0.01 && (A.m * dr < 0 ? S.inner : S.outer); if (free && w < 0.01) { fx = free[0]; fy = free[1]; fz = free[2]; w = st.drT * Math.min(1, Math.abs(dr) * 1.4); if (w > 0.35 && S.outer) sd === 'L' ? (wantL = 1) : (wantR = 1); }
    const S0 = (A.S || (A.S = V())).copy(A.arm.position).applyQuaternion(Qc).add(Pc), reach = A.l1 + A.l2;
    if (w > 0.001) { _c.set(fx * A.m, fy, fz).multiplyScalar(reach).applyQuaternion(Qc).add(S0); _t.lerp(_c, w); }
    const hAt = cl && (st.cdir > 0 ? cl['h' + sd] : cl[sd === 'L' ? 'hR' : 'hL']); // … or at the face
    if (hAt) { const r = armTrack(hAt, st.ct); if (r.w > 0.001) { const z = S.headSize; _c.set((st.brow.x + r.x * A.m) * z, (st.brow.y + r.y) * z, (st.brow.z + r.z) * z).applyQuaternion(Qh).add(Ph); _t.lerp(_c, r.w); w = Math.max(w, r.w); } }
    if (!A.has || now) { A.p.copy(_t); A.has = true; } else if (run) { // free hands swing with the body's spring, hands on the wheel hold tight
      const kf = lerp(1, 1 - Math.exp(-(6 + bk * 0.16) * sdt), Math.max(w, A.w)); A.p.lerp(_t, kf); }
    A.w = damp(A.w, w, 14, dt);
    _c.copy(A.pole); if (w > 0) _c.lerp(_p.set(A.m * 0.8, -0.5, -0.35), w); solve(A, A.arm, A.fore, S0, A.p, _c.applyQuaternion(Qc), Qc, 1.35);
    A.fore.position.copy(D.rest['fore' + sd]).multiplyScalar(A.k); A.hand.position.copy(D.rest['hand' + sd]).multiplyScalar(A.k);
    // the hand itself: gripping the rim, or loose at the end of the forearm
    _q2.copy(A.qEnd).invert().multiply(qh); A.hand.quaternion.copy(_q2).slerp(_q1.identity(), Math.min(1, A.w));
    if (A.open) { const wv = sd === 'L' ? wantL : wantR, o = st.open[sd] = wv && w > 0.35 ? 1 : 0; A.open.scale.setScalar(o ? 1 : 0.0001); }
  }
  // the fists hide while the open hands wave (a bone each, so nothing is drawn twice)
  for (const sd of ['L', 'R']) { const f = B['fist' + sd]; if (f) f.scale.setScalar(st.open[sd] ? 0.0001 : 1); }

  // ---------------------------------------------------------------- legs: boots on the pedals
  if (st.legs) for (const sd of ['L', 'R']) {
    const A = st.arms['leg' + sd], pd = sd === 'L' ? D.seat.pedals.left : D.seat.pedals.right; const press = (sd === 'R' ? (k.throttle ?? 0.5) : 0) * 0.03;
    _t.copy(pd).sub(D.place.position).add(A.off); _t.z += press; if (feet) { _c.set(feet.x * A.m, feet.y, feet.z).applyQuaternion(B.hips.quaternion).add(B.hips.position); _t.lerp(_c, feet.w); }
    if (!A.has || now) { A.p.copy(_t); A.has = true; } else A.p.lerp(_t, 1 - Math.exp(-22 * dt));
    const S0 = (A.S || (A.S = V())).copy(B['leg' + sd].position).applyQuaternion(B.hips.quaternion).add(B.hips.position);
    solve(A, B['leg' + sd], B['shin' + sd], S0, A.p, _c.set(A.m * 0.28, 1, 0.15).applyQuaternion(B.hips.quaternion), B.hips.quaternion, 1.3);
    B['shin' + sd].position.copy(D.rest['shin' + sd]).multiplyScalar(A.k); B['foot' + sd].position.copy(D.rest['foot' + sd]).multiplyScalar(A.k); B['foot' + sd].quaternion.copy(A.qEnd).invert();
  }

  // ---------------------------------------------------------------- hair, scarf, aerials: rotations driven by inertia and wind
  if (dt > 0) for (const ch of st.chains) {
    const c = ch.c, kk = c.k ?? 60, cc = c.c ?? 5, wind = (c.wind ?? 0.1) * sn * sn * (1 + 0.6 * (boost > 0 ? 1 : 0)), fl = sn * (c.flutter ?? 0.05);
    _u.set(-ax * (c.inertia ?? 0.35), -ay * (c.inertia ?? 0.35) * 0.8 + (k.air ? 0.10 : 0), -az * (c.inertia ?? 0.35) - wind); // the push, in the kart's axes
    _u.x += Math.sin(t * 9.1 + ch.ph) * fl; _u.y += Math.sin(t * 7.3 + ch.ph * 2) * fl; const sw = c.sway ?? 0.04; _u.x += Math.sin(t * 1.7 + ch.ph) * sw; _u.z += Math.sin(t * 1.3 + ch.ph * 3) * sw * 0.6;
    _u.addScaledVector(_a.set(-Vv.lean * 0.02 - Vv.hr * 0.03 - Vv.hy * 0.03, 0, -Vv.hp * 0.03 - Vv.nod * 0.02), 1);
    if (st.flap > 0.02 && /^wing/.test(c.bones[0])) _u.y += Math.sin(t * 42) * st.flap * 1.6;
    for (let i = 0; i < ch.bones.length; i++) {
      const A = ch.a[i], v = ch.v[i], g = (0.55 + 0.45 * i) * (c.gain ?? 1); _t.crossVectors(ch.dirs[i], _u).multiplyScalar(g);
      if (i > 0) _t.addScaledVector(ch.v[i - 1], -0.02); // the end whips after the root
      const n2 = Math.ceil(dt / 0.012), h = dt / n2; for (let j = 0; j < n2; j++) { v.x += ((_t.x - A.x) * kk - v.x * cc) * h; v.y += ((_t.y - A.y) * kk - v.y * cc) * h; v.z += ((_t.z - A.z) * kk - v.z * cc) * h; A.addScaledVector(v, h); }
      const mx = c.max ?? 0.7, L = A.length(); if (L > mx) A.multiplyScalar(mx / L); if (L > 1e-5) ch.bones[i].quaternion.setFromAxisAngle(_p.copy(A).divideScalar(A.length()), A.length()); else ch.bones[i].quaternion.identity();
    }
  }

  // ---------------------------------------------------------------- fluff: lies down in the wind, flies off when hit, grows back
  const fl = D.M.fluff?.userData.fluff;
  if (fl) {
    fl.w = t % 1000; fl.x = damp(fl.x, clamp(sn + (boost > 0 ? 0.35 : 0), 0, 1.3), 5, dt);
    if (hurt && !st.bald) st.bald = 1; if (now) st.bald = 0;
    if (st.bald) { st.bald += dt; fl.y = clamp((st.bald - 1) / 0.75, 0, 1); fl.z = 1; if (st.bald > 2.1 && !hurt) { st.bald = 0; fl.y = 0; fl.z = 0; } }
    else { fl.y = 0; fl.z = now ? 1 : Math.min(1, fl.z + dt * 1.1); }
  }

  // ---------------------------------------------------------------- the face
  let want = EXPR.normal;
  if (st.holdT > 0 && st.hold >= 0) want = st.hold;
  else if (cl && cl.face) { const m = at(cl.face, st.ct); want = spin > 0 && m === 'dizzy' && st.ct < 0.3 ? EXPR.hurt : EXPR[m]; }
  else if (spin > 0) want = EXPR.hurt;
  else if (st.happyT > 0 || boost > 0.5) want = EXPR.happy;
  else if ((k.jolt || 0) > 0.3 && jt < 0.45) want = EXPR.surprised;
  else if (drifting || Math.abs(dr) > 0.5 || st.revT > 0) want = EXPR.focus;
  const nm = MOOD[want], sub = S.face[nm]; if (sub && !(st.holdT > 0)) want = EXPR[sub];
  st.blinkT -= dt; if (st.blinkT < 0) { st.blinkT = Math.random() < 0.18 ? 0.22 : S.blink[0] + Math.random() * (S.blink[1] - S.blink[0]); st.shut = 1; st.shutT = 0; }
  if (st.shut > 0) { st.shutT += dt; const u = st.shutT / 0.17; st.shut = u >= 1 ? 0 : 1; st.lid = u < 0.35 ? u / 0.35 : Math.max(0, 1 - (u - 0.35) / 0.65); } else st.lid = 0;
  st.want = want; D.expr = st.lid > 0.5 ? EXPR.blink : want; // (what the face shows now: read by the tests)
  if (D.face) { D.face.set(want); D.face.update(dt, { gx, gy, shut: want === EXPR.hurt || want === EXPR.dizzy ? 0 : st.lid, quick: now, arrow: Math.abs(dr) > 0.3 || Math.abs(s) > 0.75 ? Math.sign(dr || s) : 0, boost: boost > 0, win: !!k.finished && k.place <= 3, talk: !!cl?.text, text: cl?.text ? at(cl.text, st.ct) : '' }); }
}
const at = (v, t) => { if (!Array.isArray(v)) return v; let r = v[0][1]; for (const [t0, x] of v) if (t >= t0) r = x; return r; }; // a word or a list of words with their times
const MOOD = Object.keys(EXPR);
const wrap = (a) => a - Math.round(a / 6.283185) * 6.283185;
