// js/config.js — every number of docs/DESIGN.md in one place (tune on the headset), plus the URL switches.
// Pure data: no three.js, so the node tests can import it.

// docs/LOOK.md §7: a bright, high-key room; the dark things are what matter. Saturation belongs to 朱 and 金 only.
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

export const TIME = {
  Tmin: 0.04,
  Tmax: 1.0,
  exponent: 1.0,         // linear: the world moves exactly as much as you do (0.7 made small motions jump it forward)
  tauVel: 0.05,          // velocity smoothing (s)
  tauUp: 0.09,           // T rising (s)
  tauDown: 0.12,         // T falling (s): the world stops when you stop
  jump: 0.5,             // a tracking jump larger than this per frame is ignored (m)
  lostHold: 0.2,         // a lost hand keeps its last speed this long (s)
  head: [0.03, 0.90],    // m/s: full speed only when you really move
  rot: [15, 120],        // deg/s
  rotWeight: 0.25,       // looking around barely moves time
  hand: [0.06, 2.20],    // m/s (controllers): a slow reach = a slow world, a real punch = full speed
  handTracked: 0.09,     // dead zone for hand tracking
  stillAfter: 0.25,      // m == 0 this long (real time) → 止水
  stillWiden: 1.3,
  stillExit: 0.03,       // exceed the widened zone this long to leave 止水
  intentHold: 0,         // (off) a grip no longer nudges time: only motion does
  intentT: 0.04,
  exhaleT: 0.4,
  exhaleHold: 0.6,       // hands down & open this long → exhale
  brokenTmin: 0.04,      // (off) a broken stance no longer makes the world run by itself
  calib: 1.5,            // 礼 (s)
  calibLo: 0.7, calibHi: 2.0,
  dtMax: 1 / 30,
  testDt: 1 / 72,
};

export const AUDIO = {
  cutLo: 420, cutHi: 16000, cutTau: 0.03,
  detuneMax: -1400,
  droneHi: 0.30, droneLo: 0.06,
  heartBpm: 54, heartVol: 0.25,
  hitOpen: 0.08,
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
};

export const PLAYER = {
  headR: 0.12,
  torso: [0.15, 0.65], torsoR: 0.17,
  ki: 5,
  posture: 100,
  postureRegenDelay: 2.0, postureRegen: 15,
  brokenTime: 2.0, brokenBack: 50,
  blockCost: { fist: 12, palm: 8, open: 8, none: 10, bokken: 4, zabuton: 2, kettle: 6, teacup: 10, pebble: 10 },
  blockDist: 0.14, blockMaxV: 0.8,
  parryV: [0.8, 3.5], parryAngle: 45,
  grazeDist: 0.25, grazeCap: 0.5, grazeCapTime: 0.3,
  handR: 0.06,
};

export const ENEMY_KINDS = {
  montei:    { name: '門弟',   hp: 3, posture: 100, regen: 12, windup: 0.90, recover: 0.60, wait: [1.6, 2.4], guard: 0.20, block: 0.20 },
  shihandai: { name: '師範代', hp: 5, posture: 100, regen: 16, windup: 0.70, recover: 0.45, wait: [1.0, 1.6], guard: 0.45, block: 0.50 },
  shihan:    { name: '師範',   hp: 8, posture: 120, regen: 20, windup: 0.55, recover: 0.35, wait: [0.6, 1.2], guard: 0.70, block: 0.80 },
  thrower:   { name: '投げ手', hp: 2, posture: 100, regen: 12, windup: 1.40, recover: 0.80, wait: [2.2, 3.0], guard: 0.0, block: 0.0 },
};

export const ENEMY = {
  regenDelay: 1.5,
  brokenTime: 1.6, brokenBack: 0.6, brokenMult: 2,
  throwHp: 2, throwDist: 2, getUp: 1.2, throwSplash: 40, throwV: 1.2,
  lastHpSlow: 0.85,
  strikeTime: 0.18,
  tipR: 0.07,
  prefDist: 1.25, prefDistArmed: 1.7, bokkenExtra: 0.3, bokkenSlow: 1.3,
  walk: 1.1, circle: 15,   // m/s, deg/s (game time)
  think: 0.2,
  seenAngle: 35, sightAngle: 60,
  tokenUnseen: 0.6,
  lookAwayTrigger: 1e9,   // (off) enemies never act on a timer of yours
  idleTrigger: 1e9, idleCloser: 0.3,
  handsDownFaster: 1,
  parryRecoverPlus: 0.4,
  noGuardAfterParry: 0.6,
  feintAt: 0.6, feintSwitch: 0.25,
  grabHold: 1.2, grabEscapeV: 1.5,
  shatter: 1.2,
  sword: 0.8,
};

export const STRIKE = {
  vMin: 1.2, vMax: 4.0,
  cooldown: 0.25,
  kinds: {
    fist:   { hp: 1.0,  posture: 15 },
    palm:   { hp: 0.5,  posture: 35, push: 0.4 },
    knife:  { hp: 0.75, posture: 20 },
    weak:   { hp: 0.5 * 0.7, posture: 35 * 0.7 },
    bokken: { hp: 1.5,  posture: 30 },
    bokken2:{ hp: 2.0,  posture: 30 },
    kettle: { hp: 1.5,  posture: 40 },
  },
  parts: { head: [1.5, 1.2], torso: [1.0, 1.0], limb: [0.5, 1.5], vital: [2.0, 1.0] },
  dirDot: 0.6,
  edgeAlign: 30, edgeMult: 1.3,
};

export const THROWN = {   // damage when thrown and hitting
  teacup: { hp: 0.5, posture: 20, blind: 1.0 },
  kettle: { hp: 2.0, posture: 60 },
  zabuton: { hp: 0, posture: 15, blind: 0.5 },
  pebble: { hp: 1.0, posture: 25, fresh: 1.5, freshHp: 1.5 },
  bokken: { hp: 1.0, posture: 25 },
};

export const HITSTOP = {   // [stop, ease] real seconds
  weak: [0.05, 0.05], strong: [0.09, 0.08], heavy: [0.14, 0.12], parry: [0.07, 0.10], hurt: [0.12, 0.15],
};

export const ITEMS = {
  bokken:  { mass: 0.9, r: 0.03, len: 1.0 },
  teacup:  { mass: 0.25, r: 0.045 },
  kettle:  { mass: 2.5, r: 0.11 },
  zabuton: { mass: 0.6, r: 0.25 },
  pebble:  { mass: 0.15, r: 0.03, speed: 9 },
  grabDist: 0.16, grabOn: 0.60, grabOff: 0.35,
  throwBoostHand: 1.15, throwWindowHand: 0.10, throwWindowCtl: 0.07,
  aimAssist: 12, aimMax: 6,
  catchScale: 2.5, catchWindow: 0.15,
  gravity: 9.8,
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

export const CONTROLLER = { grip: 0.6, gripOff: 0.3, trigger: 0.5, tipFwd: 0.05 };

export const MENU = { hitV: 0.5 };

// The 5 stages (DESIGN §8). enemies: kind, armed, z (start distance). maxAt: max enemies in the fight at once.
export const STAGES = [
  { id: 1, place: 'dojo', name: '礼', sub: '一 礼 — 手引き', tutorial: true, noDamage: true,
    enemies: [{ kind: 'montei' }], maxAt: 1, items: [],
    windup: 1.2, wait: [3.0, 3.0], tokens: 1, moves: ['jodan', 'chudan'], read: 1, feint: 0, guard: [0], parry: 0.45, par: 20 },
  { id: 2, place: 'bamboo', name: '組手', sub: '二 組手 — 師範代', enemies: [{ kind: 'shihandai' }], maxAt: 1, items: ['teacup', 'teacup', 'teacup'],
    windup: 0.70, wait: [1.0, 1.6], tokens: 1, moves: ['jodan', 'chudan', 'yokonagi', 'oroshi', 'tsukami'], read: 3, feint: 0, guard: [0.45], parry: 0.38, par: 30 },
  { id: 3, place: 'lake', name: '乱取り', sub: '三 乱取り — 門弟三人と投げ手', enemies: [{ kind: 'montei' }, { kind: 'montei' }, { kind: 'montei' }, { kind: 'thrower', z: 4.0 }], maxAt: 2,
    items: ['teacup', 'teacup', 'teacup', 'zabuton', 'zabuton', 'bokken'],
    windup: 0.90, wait: [1.6, 2.4], tokens: 1, moves: ['jodan', 'chudan', 'yokonagi'], read: 2, feint: 0, guard: [0.20], parry: 0.38, par: 60 },
  { id: 4, place: 'cloister', name: '得物', sub: '四 得物 — 木刀の師範代', enemies: [{ kind: 'shihandai', armed: true }, { kind: 'montei' }, { kind: 'shihandai', armed: true }, { kind: 'montei' }], maxAt: 3,
    items: ['bokken', 'kettle', 'zabuton', 'zabuton'],
    windup: 0.70, wait: [1.0, 1.6], tokens: 2, moves: ['jodan', 'chudan', 'yokonagi', 'oroshi', 'tsukami'], read: 3, feint: 0.20, guard: [0.45, 0.20], parry: 0.38, par: 75 },
  { id: 5, place: 'snow', name: '師範', sub: '五 師範 — 総仕上げ', enemies: [{ kind: 'shihan' }], maxAt: 1, items: ['bokken', 'teacup', 'teacup', 'teacup', 'kettle'],
    windup: 0.55, windupLast: 0.40, wait: [0.6, 1.2], tokens: 1, moves: ['jodan', 'chudan', 'yokonagi', 'oroshi', 'tsukami'], read: 4, feint: 0.35, guard: [0.70], parry: 0.30, par: 60 },
];

export const RESCUE = { losses: 3, windup: 1.15, parry: 0.08 };

export function readParams(search = (typeof location !== 'undefined' ? location.search : '')) {
  const q = new URLSearchParams(search);
  const num = (k) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : null);
  return { test: q.get('test') === '1', seed: num('seed'), stage: num('stage') };
}
