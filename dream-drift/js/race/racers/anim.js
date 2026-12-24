// race/racers/anim.js — the drivers' life: they lean, brace, look into the corner, cheer, flail and sulk, each in
// their own way. Everything is computed from the kart's state every frame; no recorded animation.
//
//   animate(D, k, dt)       D from driver.js, k the kart (docs/DESIGN.md section 6) or a stand-in with some of its fields
//   play(D, event, { dir }) make a racer react now: 'throwF' 'throwB' 'pass' 'gotcha' 'pick' 'cheer' … (see STYLES)
//
// How it works: the kart's state and the running clip set TARGETS for a few channels (lean, twist, nod, …); each channel
// is a spring whose stiffness is part of the racer's style, so the same event looks nervous on one and lazy on another.
// Hands stay on the turning wheel by two-bone IK; a clip can take them off. Hair, scarves and aerials are chains of springs
// pushed by the kart's real acceleration and the wind.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../../engine/util.js';
import { EXPR } from './face.js';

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

// ---------------------------------------------------------------------------------------------------------------------
// clips: { t: seconds, loop, keys: { channel: [[time, value], …] }, L / R: [[time, out, up, fwd, weight = 1], …] arms, in arm lengths from the
// shoulder; wave: [side(s) with an open hand], face: mood, feet: [[time, x, y, z, weight], …] from the hips }.
// Written for a right-hander turning right; play(…, { dir: -1 }) mirrors it.
const CLIPS = {
  // ---- hits
  spinout: { t: 1.15, face: 'dizzy', keys: { lean: [[0, 0], [0.12, -0.35], [0.4, 0.3], [0.7, -0.24], [1, 0.1], [1.15, 0]], nod: [[0, 0], [0.1, 0.3], [0.5, -0.1], [1.15, 0]], hy: [[0, 0], [0.2, 0.6], [0.45, -0.6], [0.7, 0.5], [0.95, -0.3], [1.15, 0]], hr: [[0, 0], [0.2, 0.4], [0.5, -0.4], [0.8, 0.3], [1.15, 0]] } },
  tumble: { t: 1.4, face: 'hurt', keys: { nod: [[0, 0], [0.12, -0.25], [0.35, 0.65], [1, 0.6], [1.4, 0]], py: [[0, 0], [0.3, 0.05], [1.2, 0]], hp: [[0, 0], [0.3, 0.4], [1.1, 0.35], [1.4, 0]] }, L: [[0, 0.3, 0.2, 0.9, 0], [0.2, 0.05, 0.85, 0.5], [1.05, 0.05, 0.85, 0.5], [1.4, 0.3, 0.2, 0.9, 0]], R: [[0, 0.3, 0.2, 0.9, 0], [0.2, 0.05, 0.85, 0.5], [1.05, 0.05, 0.85, 0.5], [1.4, 0.3, 0.2, 0.9, 0]] },
  flail: { t: 1.7, face: 'surprised', wave: 'LR', keys: { py: [[0, 0], [0.2, 0.18], [1.1, 0.16], [1.5, 0]], nod: [[0, 0], [0.2, -0.35], [0.6, 0.1], [1, -0.2], [1.6, 0]], lean: [[0, 0], [0.3, 0.25], [0.6, -0.25], [0.9, 0.25], [1.2, -0.15], [1.7, 0]], hp: [[0, 0], [0.2, -0.35], [1.2, -0.2], [1.7, 0]] },
    L: [[0, 0.4, 0.2, 0.8, 0], [0.12, 0.8, 0.7, 0.1], [0.3, 0.5, 1, -0.2], [0.45, 0.95, 0.3, 0.2], [0.6, 0.5, 0.95, 0.3], [0.75, 0.95, 0.4, -0.2], [0.9, 0.5, 1, 0.1], [1.05, 0.95, 0.3, 0.2], [1.25, 0.6, 0.8, 0.4], [1.7, 0.3, 0.2, 0.9, 0]],
    R: [[0, 0.4, 0.2, 0.8, 0], [0.15, 0.7, 0.8, 0.2], [0.32, 0.95, 0.35, -0.1], [0.5, 0.5, 1, 0.2], [0.65, 0.95, 0.4, 0], [0.8, 0.5, 0.95, -0.2], [0.95, 0.95, 0.3, 0.2], [1.1, 0.5, 0.95, 0.1], [1.3, 0.7, 0.6, 0.4], [1.7, 0.3, 0.2, 0.9, 0]], feet: [[0, 0.17, -0.1, 0.74, 0], [0.2, 0.2, 0.16, 0.62], [1.1, 0.2, 0.12, 0.62], [1.5, 0.17, -0.1, 0.74, 0]] },
  squashed: { t: 1.2, face: 'dizzy', keys: { nod: [[0, 0], [0.1, 0.35], [0.9, 0.2], [1.2, 0]], hr: [[0, 0], [0.3, 0.35], [0.7, -0.35], [1.2, 0]], hy: [[0, 0], [0.4, 0.4], [0.8, -0.4], [1.2, 0]] } },
  // ---- in the air (a trick lasts until the wheels touch the road)
  spread: { t: 0.75, face: 'laugh', wave: 'LR', keys: { py: [[0, 0], [0.18, 0.24], [0.6, 0.22], [0.75, 0]], nod: [[0, 0], [0.2, -0.30], [0.6, -0.2], [0.75, 0.1]], hp: [[0, 0], [0.2, -0.3], [0.7, 0]] }, L: [[0, 0.4, 0.2, 0.8, 0], [0.18, 1, 0.45, 0.1], [0.55, 1, 0.55, 0], [0.75, 0.4, 0.2, 0.8, 0]], R: [[0, 0.4, 0.2, 0.8, 0], [0.18, 1, 0.45, 0.1], [0.55, 1, 0.55, 0], [0.75, 0.4, 0.2, 0.8, 0]], feet: [[0, 0.17, -0.1, 0.74, 0], [0.2, 0.34, -0.02, 0.62], [0.55, 0.34, 0, 0.6], [0.75, 0.17, -0.1, 0.74, 0]] },
  twirl: { t: 0.72, face: 'grin', wave: 'R', keys: { py: [[0, 0], [0.15, 0.26], [0.55, 0.26], [0.72, 0]], spin: [[0, 0], [0.08, 0.25], [0.6, -6.283], [0.72, -6.283]], hp: [[0, 0], [0.2, -0.25], [0.7, 0]] }, R: [[0, 0.4, 0.2, 0.8, 0], [0.15, 0.12, 1.02, 0], [0.56, 0.12, 1.02, 0], [0.72, 0.4, 0.2, 0.8, 0]], L: [[0, 0.4, 0.2, 0.8, 0], [0.15, 0.35, -0.55, 0.1], [0.56, 0.35, -0.55, 0.1], [0.72, 0.4, 0.2, 0.8, 0]], feet: [[0, 0.17, -0.1, 0.74, 0], [0.15, 0.08, -0.34, 0.12], [0.56, 0.08, -0.34, 0.12], [0.72, 0.17, -0.1, 0.74, 0]] },
  surf: { t: 0.78, face: 'smug', wave: 'LR', keys: { py: [[0, 0], [0.18, 0.42], [0.58, 0.42], [0.78, 0]], twist: [[0, 0], [0.18, -0.9], [0.58, -0.9], [0.78, 0]], lean: [[0, 0], [0.2, 0.2], [0.4, -0.05], [0.6, 0.15], [0.78, 0]], hy: [[0, 0], [0.18, 0.85], [0.6, 0.85], [0.78, 0]] }, L: [[0, 0.4, 0.2, 0.8, 0], [0.18, 1, 0.12, 0], [0.58, 1, 0.2, 0], [0.78, 0.4, 0.2, 0.8, 0]], R: [[0, 0.4, 0.2, 0.8, 0], [0.18, 1, 0.25, -0.1], [0.58, 1, 0.1, 0], [0.78, 0.4, 0.2, 0.8, 0]], feet: [[0, 0.17, -0.1, 0.74, 0], [0.18, 0.18, -0.5, 0.26], [0.58, 0.18, -0.5, 0.26], [0.78, 0.17, -0.1, 0.74, 0]] },
  // ---- items
  throwF: { t: 0.62, face: 'grin', keys: { twist: [[0, 0], [0.16, -0.5], [0.34, 0.4], [0.62, 0]], nod: [[0, 0], [0.16, -0.14], [0.34, 0.22], [0.62, 0]], lean: [[0, 0], [0.16, 0.12], [0.34, -0.1], [0.62, 0]] }, R: [[0, 0.4, 0.2, 0.8, 0], [0.13, 0.65, 0.65, -0.55], [0.2, 0.45, 0.9, -0.2], [0.32, 0.1, 0.5, 1], [0.42, 0, -0.1, 0.95], [0.62, 0.4, 0.2, 0.8, 0]] },
  throwB: { t: 0.66, face: 'smug', keys: { twist: [[0, 0], [0.14, 0.22], [0.36, -0.7], [0.66, 0]], hy: [[0, 0], [0.36, -0.7], [0.66, 0]], nod: [[0, 0], [0.3, -0.12], [0.66, 0]] }, R: [[0, 0.4, 0.2, 0.8, 0], [0.13, 0.1, 0.35, 0.8], [0.34, 0.75, 0.5, -0.85], [0.42, 0.7, 0.3, -0.95], [0.66, 0.4, 0.2, 0.8, 0]] },
  // ---- moods
  pump: { t: 1.0, face: 'laugh', keys: { py: [[0, 0], [0.16, -0.03], [0.34, 0.06], [0.7, 0.04], [1, 0]], nod: [[0, 0], [0.16, 0.16], [0.34, -0.2], [1, 0]], twist: [[0, 0], [0.16, -0.3], [0.34, 0.3], [1, 0]], hp: [[0, 0], [0.34, -0.25], [1, 0]] }, R: [[0, 0.4, 0.2, 0.8, 0], [0.16, 0.45, -0.35, 0.25], [0.34, 0.18, 1.02, 0.18], [0.5, 0.2, 0.85, 0.22], [0.64, 0.16, 1.02, 0.16], [0.8, 0.2, 0.8, 0.3], [1, 0.4, 0.2, 0.8, 0]] },
  wave: { t: 1.1, face: 'happy', wave: 'R', keys: { hr: [[0, 0], [0.2, 0.2], [0.9, 0.2], [1.1, 0]], lean: [[0, 0], [0.3, 0.1], [0.9, 0.1], [1.1, 0]] }, R: [[0, 0.4, 0.2, 0.8, 0], [0.2, 0.75, 0.75, 0.2], [0.35, 0.45, 0.9, 0.2], [0.5, 0.8, 0.75, 0.2], [0.65, 0.45, 0.9, 0.2], [0.8, 0.8, 0.75, 0.2], [1.1, 0.4, 0.2, 0.8, 0]] },
  shake: { t: 1.2, face: 'angry', keys: { nod: [[0, 0], [0.2, 0.15], [1.2, 0]], hy: [[0, 0], [0.2, -0.3], [1, -0.3], [1.2, 0]] }, R: [[0, 0.4, 0.2, 0.8, 0], [0.2, 0.4, 0.8, 0.45], [0.3, 0.35, 0.6, 0.5], [0.42, 0.4, 0.82, 0.45], [0.54, 0.35, 0.6, 0.5], [0.66, 0.4, 0.82, 0.45], [0.78, 0.35, 0.6, 0.5], [0.9, 0.4, 0.8, 0.45], [1.2, 0.4, 0.2, 0.8, 0]] },
  cheer: { t: 1.0, loop: true, face: 'laugh', wave: 'LR', keys: { py: [[0, 0], [0.25, 0.10], [0.5, 0], [0.75, 0.10], [1, 0]], lean: [[0, -0.1], [0.5, 0.1], [1, -0.1]], hp: [[0, -0.15], [1, -0.15]], hr: [[0, -0.12], [0.5, 0.12], [1, -0.12]], nod: [[0, -0.12], [0.25, -0.2], [0.5, -0.12], [0.75, -0.2], [1, -0.12]] }, L: [[0, 0.45, 0.9, 0.1], [0.25, 0.3, 1.02, 0], [0.5, 0.6, 0.85, 0.1], [0.75, 0.3, 1.02, 0], [1, 0.45, 0.9, 0.1]], R: [[0, 0.45, 0.9, 0.1], [0.25, 0.3, 1.02, 0], [0.5, 0.6, 0.85, 0.1], [0.75, 0.3, 1.02, 0], [1, 0.45, 0.9, 0.1]] },
  nodAlong: { t: 1.6, loop: true, face: 'smug', keys: { hp: [[0, 0], [0.4, 0.1], [0.8, 0], [1.2, 0.1], [1.6, 0]] } },
  sulk: { t: 3.2, loop: true, face: 'sad', keys: { nod: [[0, 0.30], [1.6, 0.36], [3.2, 0.30]], hp: [[0, 0.38], [1.6, 0.46], [3.2, 0.38]], hy: [[0, 0], [0.8, 0.12], [1.6, 0], [2.4, -0.12], [3.2, 0]], py: [[0, -0.03], [3.2, -0.03]] } },
};

// ---------------------------------------------------------------------------------------------------------------------
// styles: how a racer does all that. A model script may add or change entries (m.extras['motion'] = {…}).
//   body, head  [stiffness, damping ratio] of the springs (damping 1 = no overshoot, 0.3 = wobbly)
//   lean twist look  how far they go in corners (1 = normal)   push  how far a boost throws them back   bounce  how much bumps shake them
//   crouch  leaning over the wheel at speed   hold  'LR' both hands on the wheel, 'R' only the right (rest = where the other arm lies)
//   steer  how far the hands turn the wheel (radians)   breathe [height, seconds]   face  moods used instead of the usual ones
//   base  how they always sit: offsets of the channels   on  which clip an event plays: hit.spin hit.tumble hit.launch hit.squash trick (a list) throwF throwB boost pass gotcha pick win lose mid idle (a list)
//   step  frames per second of the pose (robots move in steps)   snap  chance per second that a spring pops
const COMMON = { body: [90, 0.55], head: [120, 0.6], lean: 1, twist: 1, look: 1, push: 1, bounce: 1, crouch: 1, hold: 'LR', steer: 1.0, breathe: [0.006, 3], blink: [1.6, 4.5], face: {}, base: {}, on: {
  'hit.spin': 'spinout', 'hit.tumble': 'tumble', 'hit.launch': 'flail', 'hit.squash': 'squashed', trick: ['spread', 'twirl', 'surf'], throwF: 'throwF', throwB: 'throwB', pass: 'pump', gotcha: 'pump', pick: 'pump', win: 'cheer', lose: 'sulk', idle: ['wave'] } };
const STYLES = {
  // fearless: hangs out of the kart, whips back, punches the air
  luna: { base: { nod: 0.10, hp: -0.06, lean: 0.05, hr: -0.05 }, body: [130, 0.42], head: [150, 0.5], lean: 1.75, twist: 1.25, look: 1.2, push: 1.2, bounce: 1.2, crouch: 1.25, steer: 1.15, face: { normal: 'grin' }, on: { pass: 'pump', gotcha: 'pump', trick: ['surf', 'spread', 'twirl'], idle: ['pump', 'wave'] } },
  // stiff and exact, moves in steps; now and then a spring pops
  bolt: { base: { nod: -0.03 }, body: [320, 0.8], head: [420, 0.55], lean: 0.45, twist: 0.35, look: 1.5, push: 0.5, bounce: 0.6, crouch: 0.2, steer: 0.9, breathe: [0, 3], step: 14, snap: 0.05, on: { pass: 'calc', gotcha: 'calc', pick: 'springUp', trick: ['springUp', 'twirl', 'spread'], win: 'robo', lose: 'powerDown', 'hit.spin': 'malfunction', 'hit.tumble': 'malfunction', idle: ['calc', 'springUp'] } },
  // seventy-eight and completely relaxed: one hand on the wheel, tiny movements, shakes her fist
  chili: { base: { lean: -0.13, hr: 0.10, twist: 0.10, hy: -0.08 }, body: [70, 0.95], head: [90, 0.9], lean: 0.5, twist: 0.5, look: 0.8, push: 0.45, bounce: 0.7, crouch: 0.3, hold: 'R', rest: { L: [0.55, -0.45, 0.45] }, steer: 1.3, face: { focus: 'smug', normal: 'smug' }, on: { 'hit.spin': 'spinout', after: 'shake', pass: 'nodAlong', gotcha: 'wave', pick: 'wave', trick: ['twirl', 'spread'] } },
  // hunched and shy: winces, covers his head, waves small
  garu: { base: { nod: 0.17, hp: -0.02, hr: 0.05 }, body: [60, 0.6], head: [80, 0.7], lean: 0.8, twist: 0.7, look: 0.8, push: 0.9, bounce: 1.4, crouch: 1.5, breathe: [0.016, 3.4], on: { 'hit.spin': 'tumble', pass: 'wave', gotcha: 'wave', idle: ['wave'] } },
  // a heavy suit under water: everything half a beat late
  abuku: { base: { nod: -0.10, hp: -0.04 }, body: [22, 0.5], head: [30, 0.45], lean: 1.0, twist: 0.9, look: 0.9, push: 0.9, bounce: 1.3, crouch: 0.2, breathe: [0.012, 4], on: { pass: 'pump' } },
  // lives for applause
  doron: { base: { nod: -0.05, hr: 0.10, twist: 0.10, lean: 0.03 }, body: [80, 0.5], head: [100, 0.5], lean: 1.15, twist: 1.5, look: 1.3, push: 1, bounce: 1, crouch: 0.4, on: { pass: 'wave', gotcha: 'bow', pick: 'bow', win: 'bowLoop', trick: ['twirl', 'surf', 'spread'], idle: ['bow', 'wave'] } },
  // nods off, jerks awake
  popo: { base: { hr: 0.12, hp: 0.08 }, body: [50, 0.3], head: [40, 0.25], lean: 1.2, twist: 0.8, look: 0.7, push: 1.6, bounce: 1.8, crouch: 0, breathe: [0.014, 2.6], doze: true, face: { normal: 'sleepy' }, on: { pass: 'wave' } },
  // stone: slow, heavy, deadpan
  goro: { base: { nod: 0.05 }, body: [34, 0.85], head: [40, 0.85], lean: 0.55, twist: 0.5, look: 0.7, push: 0.35, bounce: 0.5, crouch: 0.5, steer: 0.8, breathe: [0.004, 5], on: { win: 'lift', pass: 'nodAlong', trick: ['spread'] } },
};
Object.assign(CLIPS, {
  // the robot's own
  calc: { t: 1.3, face: 'smug', keys: { hr: [[0, 0], [0.1, 0.35], [0.9, 0.35], [1, 0]], hy: [[0, 0], [0.3, 0.3], [0.31, -0.3], [0.7, -0.3], [0.71, 0.2], [1.1, 0]] }, R: [[0, 0.4, 0.2, 0.8, 0], [0.18, 0.5, 0.75, 0.35], [1, 0.5, 0.75, 0.35], [1.2, 0.4, 0.2, 0.8, 0]] },
  springUp: { t: 0.95, face: 'surprised', keys: { ny: [[0, 0], [0.08, 0.34], [0.2, 0.16], [0.32, 0.30], [0.44, 0.18], [0.6, 0.24], [0.8, 0.02], [0.95, 0]], hr: [[0, 0], [0.2, 0.3], [0.4, -0.3], [0.6, 0.2], [0.8, 0]], hp: [[0, 0], [0.1, -0.3], [0.9, 0]] } },
  malfunction: { t: 1.2, face: 'hurt', keys: { ny: [[0, 0], [0.1, 0.22], [0.3, 0.05], [0.5, 0.2], [0.8, 0.03], [1.2, 0]], hy: [[0, 0], [0.8, -6.283], [1.2, -6.283]], hr: [[0, 0], [0.1, 0.4], [0.3, -0.4], [0.5, 0.4], [0.7, -0.3], [1.2, 0]], lean: [[0, 0], [0.1, 0.2], [0.2, -0.2], [0.3, 0.2], [0.4, -0.2], [0.6, 0.1], [1.2, 0]] }, L: [[0, 0.4, 0.2, 0.8, 0], [0.1, 1, 0.3, 0], [0.9, 1, 0.3, 0], [1.2, 0.4, 0.2, 0.8, 0]], R: [[0, 0.4, 0.2, 0.8, 0], [0.1, 0.5, -0.8, 0.1], [0.9, 0.5, -0.8, 0.1], [1.2, 0.4, 0.2, 0.8, 0]] },
  robo: { t: 1.6, loop: true, face: 'laugh', keys: { twist: [[0, 0.35], [0.39, 0.35], [0.41, -0.35], [0.79, -0.35], [0.81, 0.35], [1.19, 0.35], [1.21, -0.35], [1.6, -0.35]], hy: [[0, -0.35], [0.4, -0.35], [0.42, 0.35], [0.8, 0.35], [0.82, -0.35], [1.2, -0.35], [1.22, 0.35], [1.6, 0.35]], ny: [[0, 0], [0.1, 0.10], [0.4, 0], [0.5, 0.10], [0.8, 0], [0.9, 0.10], [1.2, 0], [1.3, 0.10], [1.6, 0]] }, L: [[0, 0.75, 0.65, 0.1], [0.39, 0.75, 0.65, 0.1], [0.41, 0.7, -0.6, 0.2], [0.79, 0.7, -0.6, 0.2], [0.81, 0.75, 0.65, 0.1], [1.19, 0.75, 0.65, 0.1], [1.21, 0.7, -0.6, 0.2], [1.6, 0.7, -0.6, 0.2]], R: [[0, 0.7, -0.6, 0.2], [0.39, 0.7, -0.6, 0.2], [0.41, 0.75, 0.65, 0.1], [0.79, 0.75, 0.65, 0.1], [0.81, 0.7, -0.6, 0.2], [1.19, 0.7, -0.6, 0.2], [1.21, 0.75, 0.65, 0.1], [1.6, 0.75, 0.65, 0.1]] },
  powerDown: { t: 4, loop: true, face: 'sad', keys: { hp: [[0, 0.1], [0.5, 0.5], [2.6, 0.55], [2.7, 0.2], [2.9, 0.5], [4, 0.1]], nod: [[0, 0.2], [0.5, 0.35], [4, 0.2]], ny: [[0, 0], [2.65, 0], [2.7, 0.08], [2.9, 0], [4, 0]] } },
  // the magician's
  bow: { t: 1.5, face: 'happy', wave: 'R', keys: { nod: [[0, 0], [0.25, -0.15], [0.6, 0.7], [1, 0.7], [1.5, 0]], hp: [[0, 0], [0.6, 0.3], [1, 0.3], [1.5, 0]] }, R: [[0, 0.4, 0.2, 0.8, 0], [0.25, 0.8, 0.7, 0.1], [0.6, -0.25, -0.25, 0.55], [1, -0.25, -0.25, 0.55], [1.5, 0.4, 0.2, 0.8, 0]], L: [[0, 0.4, 0.2, 0.8, 0], [0.3, 0.9, 0.3, -0.2], [1, 0.95, 0.35, -0.3], [1.5, 0.4, 0.2, 0.8, 0]] },
  lift: { t: 2.4, loop: true, face: 'happy', keys: { py: [[0, 0], [0.6, 0.12], [1.6, 0.12], [2.4, 0]], nod: [[0, 0.1], [0.6, -0.2], [1.6, -0.2], [2.4, 0.1]] }, L: [[0, 0.5, 0.2, 0.6], [0.6, 0.4, 0.95, 0.1], [1.6, 0.4, 0.95, 0.1], [2.4, 0.5, 0.2, 0.6]], R: [[0, 0.5, 0.2, 0.6], [0.6, 0.4, 0.95, 0.1], [1.6, 0.4, 0.95, 0.1], [2.4, 0.5, 0.2, 0.6]] },
});
CLIPS.bowLoop = { ...CLIPS.bow, t: 2.2, loop: true };

function styleOf(D) {
  const id = D.data.style || D.c.id, s = STYLES[id] || {}, m = D.data.motion || {};
  return { ...COMMON, ...s, ...m, face: { ...COMMON.face, ...s.face, ...m.face }, on: { ...COMMON.on, ...s.on, ...m.on }, clips: { ...CLIPS, ...(m.clips || {}) } };
}

// a value on a key track: eased between keys, held at the ends
function track(keys, t) {
  const n = keys.length; if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while (keys[i][0] < t) i++; const a = keys[i - 1], b = keys[i], u = (t - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u);
}
const _arm = { x: 0, y: 0, z: 0, w: 0 };
function armTrack(keys, t, out = _arm) {
  const n = keys.length; let a = keys[0], b = a, u = 0;
  if (t >= keys[n - 1][0]) a = b = keys[n - 1]; else if (t > keys[0][0]) { let i = 1; while (keys[i][0] < t) i++; a = keys[i - 1]; b = keys[i]; u = (t - a[0]) / (b[0] - a[0] || 1); u = u * u * (3 - 2 * u); }
  out.x = lerp(a[1], b[1], u); out.y = lerp(a[2], b[2], u); out.z = lerp(a[3], b[3], u); out.w = lerp(a[4] ?? 1, b[4] ?? 1, u); return out;
}

function init(D) {
  const S = styleOf(D), x = {}, v = {}; for (const n of NAMES) x[n] = v[n] = 0;
  const seat = D.data.seat || {}, A = {};
  const st = D.state = {
    S, x, v, tgt: { ...x }, t: Math.random() * 20, clip: null, ct: 0, cdir: 1, cname: '', quick: 0, steer: 0, drift: 0, spd: 0,
    lastPos: V(), lastVel: V(), acc: V(), accS: V(), have: false, bump: 0, bumpV: 0, blinkT: 1 + Math.random() * 3, shut: 0, sac: 0, sx: 0, sy: 0, happyT: 0, hold: -1, holdT: 0, idleT: 2.5 + Math.random() * 3,
    prev: { boost: 0, hurt: '', trick: 0, air: false, place: 0, item: null, count: 0, squash: 0, finished: false }, passT: 3, trickN: 0, stepAcc: 0, dozeT: 6 + Math.random() * 8, doze: 0, react: null, open: { L: 0, R: 0 }, popped: 0,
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
  const st = D.state || init(D), S = st.S; let ev = S.on[name] ?? name; if (Array.isArray(ev)) ev = ev[(st.trickN++) % ev.length];
  const cl = S.clips[ev]; if (!cl) return false;
  if (st.clip && !force && st.cname.startsWith('hit') && st.ct < st.clip.t) return false; // being hit is not interrupted
  st.clip = cl; st.ct = 0; st.cdir = dir; st.cname = name; return true;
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
  const hurt = k.hitKind || (spin > 0 ? 'spin' : '');
  if (hurt && !P.hurt) play(D, 'hit.' + (S.on['hit.' + hurt] ? hurt : 'spin'), { force: true, dir: k.hitSide || 1 });
  if (!hurt && P.hurt) { if (S.on.after) play(D, 'after'); else if (st.cname.startsWith('hit')) st.clip = null; }
  if (k.trick && k.air && !P.trick) { const l = S.on.trick; play(D, Array.isArray(l) ? l[(k.trick - 1) % l.length] : l, { dir: k.trickDir || (s < -0.1 ? -1 : 1) }); st.cname = 'trick'; }
  if (!k.air && P.air && st.cname === 'trick') st.clip = null;
  if (k.finished && !P.finished) { st.clip = null; play(D, k.place <= 3 ? 'win' : k.place >= 6 ? 'lose' : 'mid', { force: true }); }
  if (!k.finished && P.finished) st.clip = null;
  if (boost > 0 && P.boost <= 0) { st.happyT = 0.9; if (S.on.boost) play(D, 'boost'); }
  if (!k.finished && k.place && P.place && k.place < P.place && st.passT < 0 && spin <= 0 && !k.drift?.active && speed > 8) { st.passT = 6; if (!st.clip) play(D, 'pass'); st.happyT = 1.2; }
  const throwing = { pudding: 1, bubble: 1, triplebubble: 1, homing: 1, firework: 1 };
  if (P.item && throwing[P.item] && spin <= 0 && (k.item !== P.item || (k.itemCount || 0) < P.count) && !st.clip) play(D, 'throwF');
  P.boost = boost; P.hurt = hurt; P.trick = k.trick || 0; P.air = !!k.air; P.place = k.place || 0; P.item = k.item || null; P.count = k.itemCount || 0; P.finished = !!k.finished;
  if (k.idle) { st.idleT -= dt; if (st.idleT < 0 && !st.clip) { st.idleT = 3.5 + Math.random() * 3.5; play(D, 'idle', { dir: 1 }); } }

  // ---------------------------------------------------------------- targets from driving
  for (const n of NAMES) T[n] = S.base[n] || 0;
  const go = clamp(speed / 9, 0, 1), rl = (s * 0.17 * go + dr * 0.20) * S.lean;
  T.lean = rl; T.px = -(s * 0.022 * go + dr * 0.050) * S.lean; T.twist = -(s * 0.12 + dr * 0.24) * S.twist;
  T.hy = -(s * 0.32 + dr * 0.42) * S.look - T.twist * 0.6; T.hr = -rl * 0.45 + s * 0.05;
  T.nod = (-az * 0.10 + sn * 0.07) * S.crouch; T.pz = -az * 0.02;
  if (boost > 0) { const f = ease(0, 0.25, boost); T.nod -= 0.20 * S.push * f; T.hp += 0.12 * S.push * f; T.pz -= 0.035 * S.push * f; }
  if (k.air) { T.py += 0.045 * S.bounce; T.nod -= 0.05; }
  T.py += Math.sin((t * 6.283) / S.breathe[1]) * S.breathe[0]; T.hp += Math.sin((t * 6.283) / S.breathe[1] + 0.6) * S.breathe[0] * 1.2;
  const jt = k.joltT ?? 9; if ((k.jolt || 0) > 0.05 && jt < 0.6) { const w = k.jolt * Math.exp(-6 * jt) * (k.joltSide || 1); T.lean += w * 0.4; T.hr += w * 0.5; }
  if (st.popped > 0) { st.popped -= dt; T.ny += 0.05 * Math.abs(Math.sin(st.popped * 24)) * Math.min(1, st.popped * 2); T.hr += Math.sin(st.popped * 31) * 0.12 * st.popped; }
  else if (S.snap && go > 0.5 && Math.random() < S.snap * dt) st.popped = 0.7;
  if (S.doze && !st.clip && spin <= 0) { // nodding off, then a start
    st.dozeT -= dt; if (st.dozeT < 0) { st.doze += dt; T.nod += ease(0, 2.2, st.doze) * 0.35; T.hp += ease(0, 2.2, st.doze) * 0.5; T.hr += ease(0, 2.2, st.doze) * 0.25; if (st.doze > 2.4 || Math.abs(ax) > 0.5) { st.doze = 0; st.dozeT = 6 + Math.random() * 9; st.v.nod -= 5; st.v.hp -= 8; st.hold = EXPR.surprised; st.holdT = 0.7; } } }
  // gaze: into the corner, at what the race points out (k.watch: a world position), otherwise small quick glances
  let gx = clamp(-(s * 0.55 + dr * 0.75), -1, 1), gy = 0; const watch = k.watch || D.watch;
  if (watch && spin <= 0 && root) { _a.copy(watch).sub(root.position).applyQuaternion(_q.copy(root.quaternion).invert()); _a.y -= 1.5; const yaw = Math.atan2(_a.x, _a.z); if (Math.abs(yaw) < 2.1) { T.hy += clamp(yaw, -1, 1) * 0.65; gx = clamp(yaw * 1.3, -1, 1); gy = clamp(Math.atan2(_a.y, Math.hypot(_a.x, _a.z)) * 1.5, -1, 1); } }
  st.sac -= dt; if (st.sac < 0) { st.sac = 0.5 + Math.random() * 1.9; const w = Math.random() < 0.45 ? 0 : 1; st.sx = (Math.random() - 0.5) * 0.9 * w; st.sy = (Math.random() - 0.5) * 0.5 * w; } gx = clamp(gx + st.sx * (1 - Math.abs(gx)), -1, 1); gy = clamp(gy + st.sy, -1, 1);
  if (k.lookYaw) T.hy += k.lookYaw;

  // ---------------------------------------------------------------- the running clip on top
  let cl = st.clip, wantL = 0, wantR = 0, feet = null;
  if (cl) {
    st.ct += dt; if (st.ct >= cl.t) { if (cl.loop) st.ct %= cl.t; else if (k.trick && k.air && st.cname === 'trick') st.ct = cl.t * 0.62; else { if (cl.keys.spin) { st.x.spin = wrap(st.x.spin); } if (cl.keys.hy) st.x.hy = wrap(st.x.hy); cl = st.clip = null; } }
  }
  if (cl) {
    const m = st.cdir, c = st.ct;
    for (const n in cl.keys) { const v = track(cl.keys[n], c); T[n] += n === 'lean' || n === 'twist' || n === 'hy' || n === 'hr' || n === 'spin' || n === 'px' ? v * m : v; }
    if (cl.wave) { if (cl.wave.includes('L')) m > 0 ? (wantL = 1) : (wantR = 1); if (cl.wave.includes('R')) m > 0 ? (wantR = 1) : (wantL = 1); }
    if (cl.feet) feet = armTrack(cl.feet, c, { x: 0, y: 0, z: 0, w: 0 });
  }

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

  // where the chest is now, seen from the seat (place space)
  const Qc = st.Qc || (st.Qc = Qn()), Pc = st.Pc || (st.Pc = V());
  Pc.copy(B.spine.position).applyQuaternion(B.hips.quaternion).add(B.hips.position); Qc.copy(B.hips.quaternion).multiply(B.spine.quaternion); _a.copy(B.chest.position).applyQuaternion(Qc); Pc.add(_a); Qc.multiply(B.chest.quaternion);

  // ---------------------------------------------------------------- arms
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
    const S0 = (A.S || (A.S = V())).copy(A.arm.position).applyQuaternion(Qc).add(Pc), reach = A.l1 + A.l2;
    if (w > 0.001) { _c.set(fx * A.m, fy, fz).multiplyScalar(reach).applyQuaternion(Qc).add(S0); _t.lerp(_c, w); }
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
  else if (cl && cl.face) want = spin > 0 && cl.face === 'dizzy' && st.ct < 0.3 ? EXPR.hurt : EXPR[cl.face];
  else if (spin > 0) want = EXPR.hurt;
  else if (st.happyT > 0 || boost > 0.5) want = EXPR.happy;
  else if ((k.jolt || 0) > 0.3 && jt < 0.45) want = EXPR.surprised;
  else if (k.drift?.active || Math.abs(dr) > 0.5) want = EXPR.focus;
  const nm = MOOD[want], sub = S.face[nm]; if (sub && !(st.holdT > 0)) want = EXPR[sub];
  st.blinkT -= dt; if (st.blinkT < 0) { st.blinkT = Math.random() < 0.18 ? 0.22 : S.blink[0] + Math.random() * (S.blink[1] - S.blink[0]); st.shut = 1; st.shutT = 0; }
  if (st.shut > 0) { st.shutT += dt; const u = st.shutT / 0.17; st.shut = u >= 1 ? 0 : 1; st.lid = u < 0.35 ? u / 0.35 : Math.max(0, 1 - (u - 0.35) / 0.65); } else st.lid = 0;
  st.want = want; D.expr = st.lid > 0.5 ? EXPR.blink : want; // (what the face shows now: read by the tests)
  if (D.face) { D.face.set(want); D.face.update(dt, { gx, gy, shut: want === EXPR.hurt || want === EXPR.dizzy ? 0 : st.lid, quick: now, arrow: Math.abs(dr) > 0.3 || Math.abs(s) > 0.75 ? Math.sign(dr || s) : 0, boost: boost > 0, win: !!k.finished && k.place <= 3, talk: st.cname === 'calc' && !!cl, text: st.cname === 'calc' && cl ? '120%' : '' }); }
}
const MOOD = Object.keys(EXPR);
const wrap = (a) => a - Math.round(a / 6.283185) * 6.283185;
