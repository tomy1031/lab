// fx/palette.js — the colours and the kinds of particles the effects are made of. Colours are linear light, [r, g, b];
// above 1 they bloom. `edge` is a sprite's rim (the hue you remember), `core` its hot middle.
import { ALONG, FLAT, FOOT, FACE, spec, useAtlas } from '../engine/particles.js';
import { ATLAS, ATLAS_W, ATLAS_H } from './atlas.js';
useAtlas(ATLAS, ATLAS_W, ATLAS_H);

export const hue = (h, k = 1.65, base = 0.02) => {
  const c = (o) => Math.min(1, Math.max(0, Math.abs(((((h + o) % 1) + 1) % 1) * 6 - 3) - 1));
  return [base + k * c(0) ** 1.8, base + k * 0.8 * c(0.667) ** 1.8, base + k * c(0.333) ** 1.8];
};
// a wheel of 24 ready colours, so nothing is allocated while racing
const lift = (e, k) => e.map((v) => v * 0.6 + k);
export const HUES = Array.from({ length: 24 }, (_, i) => { const edge = hue(i / 24); return { edge, core: lift(edge, 2.0) }; });
export const hueAt = (h) => HUES[(((h % 1) + 1) % 1 * 24) | 0];

const P = (edge, core, glow = edge.map((v) => v * 0.5)) => ({ edge, core, glow });
// rims stay under 2 so the tone curve keeps their hue; the hearts go to 3 and above and bloom
export const PAL = {
  white: P([0.8, 0.95, 1.3], [2.8, 3.0, 3.4]),
  blue: P([0.0, 0.42, 1.8], [2.2, 3.4, 3.8], [0.0, 0.27, 1.15]),
  amber: P([1.75, 0.46, 0.0], [3.7, 2.8, 0.8], [1.1, 0.34, 0.0]),
  magenta: P([1.65, 0.02, 1.05], [3.6, 2.2, 3.4], [1.0, 0.02, 0.68]),
  gold: P([1.9, 0.78, 0.01], [3.7, 3.1, 1.3], [1.1, 0.5, 0.02]),
  coral: P([1.9, 0.17, 0.03], [3.9, 2.9, 1.1], [1.15, 0.2, 0.03]),
  mint: P([0.02, 1.25, 0.66], [2.1, 3.5, 2.8], [0.02, 0.72, 0.4]),
  cyan: P([0.0, 0.78, 1.6], [1.9, 3.3, 3.8], [0.0, 0.46, 0.95]),
  sky: P([0.22, 0.66, 1.45], [2.5, 3.1, 3.7], [0.14, 0.36, 0.8]),
  violet: P([0.72, 0.1, 1.8], [2.9, 2.0, 3.8], [0.42, 0.06, 1.05]),
  lime: P([0.6, 1.35, 0.02], [3.0, 3.6, 1.3], [0.34, 0.8, 0.02]),
  red: P([1.7, 0.03, 0.05], [3.6, 1.6, 1.0], [1.0, 0.03, 0.04]),
};
export const DRIFT = [PAL.white, PAL.blue, PAL.amber, PAL.magenta];
// the flames of a boost by what gave it: the tongues, the colour licking round their foot, the whirl in the pipe's mouth
export const FLAME = {
  item: [PAL.coral, PAL.violet, PAL.cyan], start: [PAL.coral, PAL.gold, PAL.cyan], pad: [PAL.amber, PAL.coral, PAL.violet], mini1: [PAL.blue, PAL.cyan, PAL.sky], mini2: [PAL.amber, PAL.coral, PAL.gold], mini3: [PAL.magenta, PAL.violet, PAL.cyan],
  slip: [PAL.sky, PAL.blue, PAL.cyan], trick: [PAL.mint, PAL.cyan, PAL.gold], express: [PAL.gold, PAL.magenta, PAL.cyan], jump: [PAL.mint, PAL.gold, PAL.cyan],
};
export const flameOf = (kind) => FLAME[kind] || FLAME.item;

// what the wheels throw up, by the ground they are on. col: its colour in daylight (albedo); dust: how much of it, slow: how
// long it hangs in the air; bits: what flies about in it, [kind, colours, weight]…; water: it splashes; smoke: tyres
// smoke on it; mist: fine wet spray
const srgb = (hex) => { const n = parseInt(hex.slice(1), 16), f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
const paint = (h) => { const c = srgb(h); return { edge: c.map((v) => v * 0.45), core: c.map((v) => Math.min(1.4, v * 1.25 + 0.02)) }; };
const G = (hex, dust, bits = [], o = {}) => { const all = bits.reduce((n, b) => n + (b[2] ?? 1), 0); let at = 0; return { col: srgb(hex), air: srgb(hex).map((v) => v + (1 - v) * 0.34), dust, /* air: in the air it is paler than on the ground */ bits: bits.length ? bits.map(([kind, cols, w = 1]) => ({ kind, cols: cols.map(paint), upTo: (at += w / all) })) : null, rate: 1, slow: 1, water: 0, mist: 0, smoke: false, ...o }; };
const RED = ['#9c4522', '#b5562c', '#7f3a20'], LEAF = ['#a8763a', '#8a5a2c', '#c79a4e', '#6f7f3a'], GRASS = ['#6fae3a', '#4f9a35', '#8cc04c'];
export const GROUND = {
  road: G('#f4f4f8', 0, [], { smoke: true }),
  curb: G('#f0f0f6', 0.12, [], { smoke: true }),
  grass: G('#a8a074', 0.45, [['blade', GRASS]]),
  leaves: G('#9a8464', 0.45, [['leaf', ['#d98a2e', '#b9562a', '#7f9a3c']]]),
  moss: G('#7f8f6a', 0.4, [['leaf', ['#4f9a4a', '#3f7f5a', '#86b04a'], 2], ['blade', GRASS]]),
  dirt: G('#a87a52', 0.95, [['chip', ['#7a5236', '#8f6646']]]),
  sand: G('#e2cc9c', 1.0, [['chip', ['#cdb184', '#e0c89a']]]),
  snow: G('#f4f8ff', 0.9, [['snow', ['#ffffff']]]),
  mud: G('#6b5238', 0.25, [['chip', ['#4f3a26', '#644a32']]], { water: 0.4, tint: [0.35, 0.24, 0.14] }),
  water: G('#dff4ff', 0, [], { water: 1 }),
  candy: G('#ffe3f0', 0.75, [['sprinkle', ['#ff5f9c', '#5fc8ff', '#ffd84a', '#7fe08a', '#ffffff']]]),
  coral: G('#ead9b0', 0.9, [['bubble', ['#bff2ff']]]),
  star: G('#8fb8ff', 0.5, [['twinkle', ['#9fd8ff']]], { glow: true, rate: 0.6 }),
  gravel: G('#b9b2a6', 0.7, [['chip', ['#8f887c', '#a8a196']]]),
  tiles: G('#d2c6b2', 0.35, [], { smoke: true }), stone: G('#c4b8a4', 0.4, [['chip', ['#a0917c']]], { smoke: true }), wood: G('#c8ac84', 0.2, [], { smoke: true }), metal: G('#d0d6e0', 0, [], { smoke: true }),
  // Cambodia as it is. Laterite: the iron-red earth of the countryside; fine as flour when it is dry, it hangs in the air
  laterite: G('#e0a27a', 0.9, [['chip', RED, 3], ['blade', ['#b8a24a', '#93a040'], 1]], { slow: 1.2 }),
  // the ground between the temples of Angkor: pale orange sand over laterite, trodden leaves of the big trees
  temple: G('#cfa57c', 0.8, [['leaf', LEAF, 3], ['chip', ['#8f6240', '#a87650'], 1]], { slow: 1.1 }),
  // the pavements of Phnom Penh: grey-beige dust, fallen frangipani (the white and yellow champei flowers)
  city: G('#cfc0a6', 0.6, [['petal', ['#fffaf0', '#fff0c8', '#ffd65a'], 2], ['leaf', ['#8a9a4a', '#a8894a'], 1]], { rate: 0.4, smoke: true }),
  // the plateau of Bokor lives in the clouds: long wet grass, drops, a breath of mist instead of dust
  wetgrass: G('#e4ebee', 0.35, [['blade', ['#5f8f45', '#4b7a3c', '#8fa35a'], 3], ['drop', ['#d8ecf4'], 2]], { mist: 1, slow: 1.2 }),
  // rice fields: brown water over mud, green shoots
  paddy: G('#c6b48a', 0, [['blade', ['#7fb83f', '#a8c850'], 1]], { water: 0.7, tint: [0.6, 0.5, 0.34] }),
  // what lies on the asphalt there: a film of red dust, of sand, of city dust; wet tarmac
  roadRed: G('#f0e7df', 0.08, [], { smoke: true }), roadSand: G('#e8dccb', 0.1, [], { smoke: true }), roadCity: G('#ece6da', 0.08, [], { smoke: true }), roadWet: G('#eef4f8', 0, [], { smoke: true, mist: 0.35 }),
};
GROUND.sugar = GROUND.sprinkles = GROUND.cream = GROUND.candy; GROUND.stardust = GROUND.space = GROUND.crystal = GROUND.star; GROUND.seabed = GROUND.coral; GROUND.puddle = GROUND.water; GROUND.rice = GROUND.paddy;
GROUND.earth = GROUND.dirt; GROUND.dust = GROUND.dirt; GROUND.concrete = GROUND.pavement = GROUND.sidewalk = GROUND.tiles; GROUND.forest = GROUND.moss; GROUND.ice = GROUND.snow; GROUND.rock = GROUND.stone; GROUND.redsoil = GROUND.laterite;
// each course: its road, the ground beside it, and what a general name means there
export const COURSE_GROUND = {
  candy: { off: 'candy' }, forest: { off: 'moss', grass: 'moss' }, coral: { off: 'coral', sand: 'coral' }, galaxy: { off: 'star' },
  angkorneon: { road: 'roadCity', off: 'temple', dirt: 'temple', sand: 'temple', leaves: 'temple' },
  angkor: { road: 'roadSand', off: 'temple', dirt: 'temple', sand: 'temple', leaves: 'temple' }, phnompenh: { road: 'roadCity', off: 'city', tiles: 'city', dust: 'city', dirt: 'city', concrete: 'city', pavement: 'city' },
  bokor: { road: 'roadWet', off: 'wetgrass', grass: 'wetgrass', moss: 'wetgrass' }, battambang: { road: 'roadRed', off: 'laterite', dirt: 'laterite', dust: 'laterite', earth: 'laterite' },
};

// ---------------------------------------------------------------- kinds of particles
export const S = {
  // light
  spark: spec({ sprite: 'streak', size: [0.055, 0.1], aspect: 3, stretch: 0.055, life: [0.2, 0.46], gravity: 15, drag: 1.4, bounce: 0.42, add: 0.7, cool: 0.7, fout: 0.45 }),
  sparkBig: spec({ sprite: 'streak', size: [0.1, 0.17], aspect: 3.4, stretch: 0.06, life: [0.24, 0.5], gravity: 11, drag: 2.2, bounce: 0.4, add: 0.65, cool: 0.5, fout: 0.45 }),
  comet: spec({ sprite: 'streak', size: [0.24, 0.34], aspect: 3.2, stretch: 0.075, life: [0.6, 0.95], gravity: 6, drag: 2.5, add: 0.25, cool: 0.35, fout: 0.55 }),
  ember: spec({ sprite: 'flare', size: [0.05, 0.11], grow: 0.4, life: [0.35, 0.8], gravity: 9, drag: 1.6, bounce: 0.5, add: 0.75, cool: 1, fout: 0.5 }),
  bolt: spec({ sprite: 'bolt', size: [0.4, 0.75], grow: 1.15, aspect: 1.15, life: [0.07, 0.13], add: 0.7, mode: ALONG, stretch: 0.0001, fout: 0.35, bias: 0.3 }),
  twinkle: spec({ sprite: 'twinkle', size: [0.2, 0.46], grow: 0.5, life: [0.25, 0.55], add: 0.85, drag: 2, fin: 0.2, fout: 0.4, roll: [-0.25, 0.25], rvel: [0, 1.2] }),
  flash: spec({ sprite: 'burst', size: 1, grow: 1.5, life: [0.14, 0.2], add: 0.55, fout: 0.15, bias: 0.6, roll: [0, 6.28] }),
  fur: spec({ sprite: 'fur', size: 1, grow: 1.6, life: [0.2, 0.28], add: 0.6, fout: 0.1, bias: 0.5 }),
  glow: spec({ sprite: 'glow', size: 1, grow: 1.3, life: 0.26, alpha: 0.6, add: 0.65, fout: 0.05, bias: 0.5 }),
  ring: spec({ sprite: 'ring', size: 1, grow: 2.4, life: 0.24, alpha: 0.75, add: 0.5, fout: 0.25, bias: 0.4 }),
  // flat on the road: a flash ring, a shock wave, a pool of light
  wave: spec({ sprite: 'ring', size: 1, grow: 2.6, life: 0.28, alpha: 0.65, add: 0.5, fout: 0.2, mode: FLAT, bias: 0.35 }),
  shock: spec({ sprite: 'shock', size: 1, grow: 5, life: 0.45, add: 0.6, fout: 0.25, mode: FLAT, bias: 0.4 }),
  pool: spec({ sprite: 'glow', size: 1, grow: 1.15, life: 0.3, alpha: 0.6, add: 0.7, fout: 0.05, mode: FLAT, bias: 0.3 }),
  star: spec({ sprite: 'star', size: [0.2, 0.34], grow: 0.75, life: [0.5, 0.9], gravity: 9, drag: 0.8, add: 0.12, roll: [0, 6.28], rvel: [2, 7], fout: 0.75, bounce: 0.55 }),
  starFloat: spec({ sprite: 'star', size: [0.14, 0.26], grow: 0.4, life: [0.4, 0.8], drag: 1.8, add: 0.2, rvel: [2, 6], fout: 0.6 }),
  moon: spec({ sprite: 'moon', size: [0.2, 0.3], grow: 0.7, life: [0.5, 0.9], gravity: 3, drag: 1.2, add: 0.15, roll: [-0.6, 0.6], rvel: [1, 3], fout: 0.7 }),
  beam: spec({ sprite: 'beam', size: 1, grow: 0.7, life: 0.7, add: 0.85, mode: FOOT, fin: 0.12, fout: 0.45 }),
  // fire and smoke
  // a shred torn off a flame: its tip points where it flies
  fire: spec({ sprite: 'flame', play: 'once', size: [0.26, 0.44], aspect: 1.7, grow: 0.75, life: [0.16, 0.28], drag: 1.2, add: 0.35, cool: 0.35, fout: 0.55, mode: ALONG, stretch: 0.0001, bias: 0.2 }),
  puff: spec({ sprite: 'puff', play: 'once', size: [0.42, 0.66], grow: 3.0, life: [0.45, 0.85], drag: 2.4, lift: 0.7, alpha: 0.4, add: -1, roll: [-0.35, 0.35], rvel: [0.1, 0.6], fin: 0.1, fout: 0.2, range: 0.35, flip: 1 }),
  wisp: spec({ sprite: 'wisp', play: 'once', size: [0.2, 0.32], grow: 2.8, life: [0.5, 0.95], drag: 1.6, lift: 1.1, alpha: 0.45, add: -1, roll: [-0.4, 0.4], rvel: [0.2, 0.9], fin: 0.15, fout: 0.3, range: 0.2, flip: 1 }),
  // things
  chip: spec({ sprite: 'clod', size: [0.06, 0.16], life: [0.4, 0.8], gravity: 17, drag: 0.4, add: 0, rvel: [3, 12], fout: 0.8, bounce: 0.35 }),
  blade: spec({ sprite: 'blade', size: [0.2, 0.36], life: [0.45, 0.85], gravity: 11, drag: 1.3, add: 0, rvel: [3, 10], fout: 0.75 }),
  leaf: spec({ sprite: 'leaf', size: [0.16, 0.28], life: [0.8, 1.5], gravity: 4.5, drag: 1.7, sway: 1.4, add: 0, rvel: [2, 7], fout: 0.75 }),
  petal: spec({ sprite: 'petal', size: [0.13, 0.22], life: [0.9, 1.6], gravity: 3, drag: 1.7, sway: 1.5, add: 0, rvel: [2, 6], fout: 0.75 }),
  confetti: spec({ sprite: 'confetti', size: [0.12, 0.2], life: [1.2, 2.4], gravity: 5, drag: 1.9, sway: 1.6, add: 0.05, rvel: [4, 12], fout: 0.8 }),
  snow: spec({ sprite: 'snow', size: [0.12, 0.24], life: [0.5, 1.0], gravity: 5, drag: 1.4, sway: 0.8, add: 0.2, rvel: [1, 4], fout: 0.6 }),
  drop: spec({ sprite: 'drop', size: [0.07, 0.15], aspect: 1.5, stretch: 0.02, life: [0.35, 0.65], gravity: 15, drag: 0.4, add: 0.1, fout: 0.75, alpha: 0.9, mode: ALONG }),
  drops: spec({ sprite: 'drops', size: [0.5, 0.9], grow: 1.8, life: [0.3, 0.55], gravity: 11, drag: 0.8, add: 0, fout: 0.55 }),
  splash: spec({ sprite: 'splash', play: 'once', size: [1.0, 1.5], grow: 1.6, life: [0.38, 0.6], gravity: 3, drag: 1.4, add: 0, roll: [-0.25, 0.25], fout: 0.85 }),
  bubble: spec({ sprite: 'bubble', size: [0.1, 0.26], grow: 1.2, life: [0.6, 1.3], lift: 2.2, drag: 1.6, sway: 0.8, add: 0.35, roll: [-0.2, 0.2], fout: 0.85 }),
  sprinkle: spec({ sprite: 'sprinkle', size: [0.06, 0.1], aspect: 1.6, life: [0.5, 0.9], gravity: 15, drag: 0.5, add: 0, rvel: [5, 14], fout: 0.85, bounce: 0.4 }),
  shard: spec({ sprite: 'shard', size: [0.16, 0.36], grow: 0.6, life: [0.45, 0.85], gravity: 11, drag: 1.0, add: 0.3, rvel: [4, 12], fout: 0.6, bounce: 0.4 }),
  hex: spec({ sprite: 'hex', size: [0.24, 0.44], grow: 0.55, life: [0.35, 0.7], gravity: 4, drag: 2.2, add: 0.6, rvel: [2, 7], fout: 0.45 }),
  blob: spec({ sprite: 'blob', size: [0.12, 0.34], grow: 0.8, life: [0.45, 0.85], gravity: 15, drag: 0.5, add: 0, rvel: [1, 5], fout: 0.85 }),
  note: spec({ sprite: 'note', size: [0.34, 0.5], grow: 1.1, life: [0.7, 1.2], lift: 1.5, drag: 1.5, sway: 1.4, add: 0.3, roll: [-0.3, 0.3], rvel: [0, 1], fin: 0.12, fout: 0.6 }),
  notes: spec({ sprite: 'notes', size: [0.4, 0.6], grow: 1.1, life: [0.7, 1.2], lift: 1.5, drag: 1.5, sway: 1.4, add: 0.3, roll: [-0.3, 0.3], rvel: [0, 1], fin: 0.12, fout: 0.6 }),
};

// ---------------------------------------------------------------- trails
export const T = {
  tyre: { look: 0, w0: 0.13, w1: 0.02, life: 0.17, add: 0.5, alpha: 0.9, gap: 0.4, hot: 1, edge: PAL.blue.edge },
  rainbow: { look: 1, w0: 0.34, w1: 0.22, life: 0.3, add: 0.45, alpha: 0.75, gap: 0.45, edge: [1.25, 1.25, 1.25] },
  boost: { look: 0, w0: 0.15, w1: 0.05, life: 0.3, add: 0.7, alpha: 0.75, gap: 0.6, hot: 0.8, edge: PAL.coral.edge },
  wind: { look: 2, w0: 0.1, w1: 0.05, life: 0.3, add: 0.6, alpha: 0.5, gap: 0.6, soft: 0.25, edge: [1.2, 1.35, 1.5] },
  comet: { look: 1, w0: 0.95, w1: 0.4, life: 0.5, add: 0.4, alpha: 0.75, gap: 0.6, edge: [1.3, 1.3, 1.3] },
  bubble: { look: 0, w0: 0.5, w1: 0.05, life: 0.32, add: 0.65, alpha: 0.65, gap: 0.6, hot: 0.4, edge: [0.05, 0.75, 1.7] },
  homing: { look: 0, w0: 0.34, w1: 0.04, life: 0.6, add: 0.7, alpha: 0.95, gap: 0.5, hot: 1, edge: PAL.lime.edge },
  firework: { look: 0, w0: 0.24, w1: 0.05, life: 0.45, add: 0.7, alpha: 0.9, gap: 0.35, hot: 1, edge: PAL.gold.edge },
  meteor: { look: 0, w0: 2.0, w1: 0.1, life: 0.75, add: 0.6, alpha: 1, gap: 1.2, hot: 1, edge: PAL.coral.edge },
  express: { look: 3, w0: 0.34, w1: 0.26, life: 0.9, add: 0.6, alpha: 0.95, gap: 0.8, edge: PAL.gold.edge },
  ghost: { look: 4, w0: 0.6, w1: 1.1, life: 0.6, add: 0.5, alpha: 0.35, gap: 0.6, soft: 0.2, edge: [0.7, 0.75, 1.5] },
  pudding: { look: 0, w0: 0.3, w1: 0.06, life: 0.3, add: 0.35, alpha: 0.8, gap: 0.5, hot: 0.6, edge: [1.5, 0.72, 0.1] },
  cream: { look: 0, w0: 0.34, w1: 0.08, life: 0.3, add: 0.3, alpha: 0.8, gap: 0.5, hot: 0.3, edge: [1.15, 1.02, 0.85] },
  smoke: { look: 4, w0: 0.3, w1: 1.2, life: 0.9, add: 0, alpha: 0.4, gap: 0.5, edge: [0.7, 0.7, 0.75] },
  star: { look: 3, w0: 0.26, w1: 0.05, life: 0.5, add: 0.7, alpha: 0.9, gap: 0.5, edge: PAL.gold.edge },
};
