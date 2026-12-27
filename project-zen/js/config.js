// js/config.js — every number to tune on the headset (docs/DESIGN.md), plus the URL switches. Pure data.

// a bright, high-key room; the dark things are what matter. Saturation belongs to 朱 and 金 only.
export const COLORS = {
  paper: 0xfbf8f1,     // the room: washi white
  shade: 0x8ea0c4,     // shadows and occlusion are a pale indigo, never grey
  ai: 0x1c2a4c,        // 藍 the player's hands, ink
  aiLight: 0xcfe0ff,   // the light when time stops
  dawn: 0xfff4e4,      // the light when time runs (a warm white)
  shoji: 0xffffff,
  floor: 0xe9e4d9,
  wood: 0xe4e1da,      // pale wood of the room
  washi: 0xe8dccb,
  glass: 0x009b72,     // 翡翠 the vessels: faceted jade-green glass
  koku: 0x0a0a0c,
  gold: 0xffb627,      // 金 glow
  goldMetal: 0xe6a73a, // 金 metal
  shu: 0xff2a12,       // 朱 danger only
  geppaku: 0x9fb4c8,
};

// where things that fall come to rest (0: the floor). In the sky there is none for a long way (js/gfx/worlds.js)
export const GROUND = { y: 0 };

export const TIME = {
  Tmin: 0.02,
  Tmax: 1.0,
  exponent: 1.0,         // linear: the world moves exactly as much as you do (0.7 made small motions jump it forward)
  tauVel: 0.05,          // velocity smoothing (s)
  tauUp: 0.045,           // T rising (s)
  tauDown: 0.07,         // T falling (s): the world stops when you stop
  jump: 0.5,             // a tracking jump larger than this per frame is ignored (m)
  lostHold: 0.2,         // a lost hand keeps its last speed this long (s)
  head: [0.03, 0.60],    // m/s: full speed only when you really move
  rot: [15, 120],        // deg/s
  rotWeight: 0.25,       // looking around barely moves time
  hand: [0.06, 1.30],    // m/s (controllers): a slow reach = a slow world, a real punch = full speed
  handTracked: 0.09,     // dead zone for hand tracking
  stillAfter: 0.25,      // m == 0 this long (real time) → 止水
  stillWiden: 1.3,
  stillExit: 0.03,       // exceed the widened zone this long to leave 止水
  intentHold: 0,         // (off) a grip no longer nudges time: only motion does
  intentT: 0.02,
  exhaleT: 0.6,
  exhaleHold: 0.6,       // hands down & open this long → exhale
  brokenTmin: 0.02,      // (off) a broken stance no longer makes the world run by itself
  calib: 1.5,            // 礼 (s)
  calibLo: 0.7, calibHi: 2.0,
  dtMax: 1 / 30,
  testDt: 1 / 72,
};

export const AUDIO = {
  cutLo: 420, cutHi: 16000, cutTau: 0.03,
  detuneMax: -1400,
  droneHi: 0.14, droneLo: 0.03, droneRest: 0.022,   // the drone swells as the world stops, then sinks until only your heart is left
  heartBpm: 54, heartVol: 0.25,
  hitOpen: 0.08, room: 0.3,
};

export const HAPTIC = { grainEvery: 0.10, grain: [0.12, 8], stillPulse: [0.25, 30], quietAfterStrike: 0.2 };

// haptic patterns: [strength, ms, gapAfter] ...
export const PATTERNS = {
  fist: [[1.0, 25]],
  palm: [[0.7, 60]],
  knife: [[0.9, 12, 15], [0.4, 12]],
  block: [[0.8, 40], [0.3, 80]],
  parry: [[0.3, 10, 12], [0.3, 10, 12], [0.3, 10, 12], [0.3, 10, 12], [0.3, 10]],
  graze: [[0.2, 90]],
  grab: [[0.35, 15]],
  clash: [[1.0, 18, 10], [0.6, 40]],
  catch: [[0.6, 30]],
  hurt: [[1.0, 120]],
  grain: [[0.12, 8]],
  still: [[0.25, 30]],
  select: [[0.5, 20]],
  stop: [[0.45, 25, 10], [0.2, 60]],
  push: [[1.0, 40, 8], [0.5, 60]],
  near: [[0.3, 30]],
  drop: [[0.22, 10, 0]],
  rail: [[0.4, 22, 70], [0.25, 22]],
};

export const HITSTOP = {   // [stop, ease] real seconds
  weak: [0.05, 0.05], strong: [0.09, 0.08], heavy: [0.14, 0.12], parry: [0.07, 0.10], hurt: [0.12, 0.15],
};

export const ITEMS = {
  bokken:  { mass: 0.9, r: 0.03, len: 1.0 },
  teacup:  { mass: 0.25, r: 0.045 },
  pebble:  { mass: 0.15, r: 0.03, speed: 9 },
  grabDist: 0.18, grabOn: 0.60, grabOff: 0.35,
  throwBoostHand: 1.15, throwWindowHand: 0.10, throwWindowCtl: 0.07,
  aimAssist: 20, aimMax: 16,
  catchScale: 2.5, catchWindow: 0.15,
  gravity: 3.2,
  restore: 5, reach: 0.9, life: 30,
};

export const HANDPOSE = {
  curlR: [0.55, 0.92],
  thumbR: [0.3, 1.0],
  fistIn: 0.70, fistOut: 0.50,
  openIn: 0.30, openOut: 0.45,
  pinchIn: 0.020, pinchOut: 0.040,
  confirm: 0.06,
  overlap: 0.06,
  lenAvg: 0.5,
};

export const CONTROLLER = { grip: 0.6, gripOff: 0.3, trigger: 0.5, tipFwd: 0.03 };

// speeds are in GAME time (m/s when you move at full speed). Nothing a figure does is faster than a person.
export const FOE = {
  walk: 1.2, turn: 2.6,             // m/s, rad/s
  handMax: 3.6, handAcc: 38,         // the hand's top speed and acceleration
  reach: 0.86,                       // where a fighter stops in front of you
  windup: 0.75, strike: 0.46, recover: 0.95, stagger: 0.9, grow: 0.9,
  aim: 1.0, swing: 0.34, rest: [1.5, 2.4],
  needle: 3.2, needleBack: 8.5, fistR: 0.075,
};
export const PALM = { radius: 0.27, ahead: 0.13, cap: 6, drain: 2.4, refill: 1.8, push: 1.25, cone: 38 };
export const BODY = { headR: 0.105, torso: [0.2, 0.62], torsoR: 0.14, near: 0.32 };
export const HIT = { v: 0.95, r: 0.075, cool: 0.2, throwBoost: 1.7 };

export function readParams(search = (typeof location !== 'undefined' ? location.search : '')) {
  const q = new URLSearchParams(search);
  const num = (k) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : null);
  return { test: q.get('test') === '1', seed: num('seed'), scene: num('scene') };
}
