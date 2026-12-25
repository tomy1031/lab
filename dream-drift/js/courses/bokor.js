// courses/bokor.js — CAMBODIA 3 「ボコー山 きりの高原」
// One lap of Bokor, in the order a visitor meets it (docs/cambodia/bokor.md): the old palace hotel on the edge of the table
// mountain, water tower and stone church on the heath, down the cliff road above the gulf, through a cloud to Wat Sampov Pram on
// the cape, the stalls at the foot, Popokvil falls, the forest climb to Lok Yeay Mao and the Black Palace, and a cloud again.
import { KIT_ASSETS } from '../track/kit/index.js';
import { roadAssets } from '../track/road/index.js';
import { places } from './bokor/place.js';
import { weather, sunPatches } from './bokor/air.js';
import { LAND_ASSETS, ground, flanks, lowland, clouds } from './bokor/land.js';
import { landmarks, LANDMARK_ASSETS } from './bokor/landmarks.js';
import { popokvil } from './bokor/falls.js';
import { dressing } from './bokor/dressing.js';
import * as khmer from './khmer.js';

const WHITE = '#f1efe8', YELLOW = '#dba51f';
const side = { color: WHITE, width: 0.2, inset: 0.45 };
const lines = (centre) => ({ side, centre: { color: YELLOW, width: 0.18, dash: 0, ...centre }, wear: 0.35 });
const GRAVEL = '#b9ad98', PARAPET = { type: 'parapet', color: '#cfc6ad', accent: '#b9b098' }, POSTS = { type: 'guardstones', color: '#efece2', accent: '#c23a30' };

const def = {
  id: 'bokor',
  name: 'ボコー山 きりの高原',
  nameEn: 'Bokor Mountain Mist',
  tagline: '雲の 上の 高原を 走ろう。古い ホテル、石の 教会、海が 見える 崖の 道',
  seed: 71,
  points: [[0, 40, -150], [70, 39, -140], [118, 37, -112], [148, 33, -68], [168, 29, -10], [155, 24, 55], [112, 20, 108], [62, 17, 140], [28, 15, 188], [2, 14, 222], [-28, 13, 220], [-42, 12, 185], [-72, 10, 148], [-118, 8, 105], [-150, 9, 45], [-158, 13, -20], [-128, 19, -62], [-118, 25, -105], [-82, 31, -145], [-40, 37, -158]],
  itemRows: [0.14, 0.365, 0.645, 0.835],
  boosts: [{ at: 0.045, d: -0.35 }, { at: 0.232, d: 0 }, { at: 0.44, d: 0.3 }, { at: 0.742, d: 0 }],
  jumps: [{ at: 0.262 }, { at: 0.775 }],
  flight: { from: 0.835, to: 0.965, h: [19, 10], side: [-0.7, 0.5] },
  theme: {
    sky: { top: '#4a86cc', horizon: '#d8eaf6', bottom: '#eef2f4', sunDir: [0.08, 0.62, 0.92], sunColor: '#fff4d8' },
    look: {
      sun: { dir: [0.08, 0.62, 0.92] },
      sky: { zenith: '#2f70c4', mid: '#86bdec', horizon: '#d8e9f5', horizonSun: '#fdf1dc', ground: '#c9dbe8' },
      air: { near: 70, far: 2500, power: 1.22, max: 0.84, mist: { y: -58, fall: 15, density: 0.0016, patches: 0.95, color: ['#eef5fb', 0.95] } },
      light: { key: ['#ffefd4', 3.6], fill: ['#c9defa', '#8a9468', 0.62], bounce: '#8a8d62' },
    },
    dust: '#b8ab94', mapColor: '#5fc08a',
  },
  road: {
    width: 16, curb: 0.9, shoulder: 4.5, bank: 6, bankMax: 0.055, bankLift: true,
    surface: 'asphalt', roadTint: '#7f7c7b', cracks: 0, patches: 0.06, polish: 0.4, wet: 0,
    edge: 'grass', edgeTint: '#8d8b4b', edgeTint2: GRAVEL, edgeBare: [0.95, 0.25, 0.42],
    markings: lines(), kerb: { type: 'stone', length: 2, height: 0.05, colors: ['#c4bdad', '#b0a897'] },
    barrier: 'rail', corners: { barrier: 'rail', boards: { color: '#f0bd18', arrow: '#1c1c1c' } }, skirt: { style: 'beam' }, ground: 'near',
    sections: [
      { from: 0.955, to: 1.045, barrier: { left: { type: 'balustrade', color: '#eceae2' }, right: POSTS } },
      { from: 0.096, to: 0.15, barrier: { left: { type: 'drystone', color: '#8a6d55' }, right: POSTS } },
      { from: 0.15, to: 0.27, roadTint: '#857c74', barrier: { left: 'rail', right: { type: 'drystone', color: '#6f675d' } } },
      { from: 0.27, to: 0.385, roadTint: '#8a847c', barrier: { left: PARAPET, right: 'rail' } },
      { from: 0.408, to: 0.455, wet: 0.45, roadTint: '#7a7877' },
      { from: 0.455, to: 0.548, barrier: { left: { type: 'drystone', color: '#6d655a' }, right: POSTS } },
      { from: 0.56, to: 0.668, markings: lines({ dash: 3, gap: 4.5 }), kerb: { type: 'race', length: 3, height: 0.09, colors: ['#e9b91c', '#24231f'] }, barrier: POSTS, edgeTint: '#6f8a44' },
      { from: 0.668, to: 0.72, wet: 0.5, roadTint: '#6c6e70', markings: lines({ width: 0.13, double: 0.15 }), barrier: { left: 'rail', right: { type: 'drystone', color: '#7b7266' } }, edgeTint: '#5f7a3c' },
      { from: 0.72, to: 0.776, wet: 0.5, roadTint: '#6c6e70', markings: lines({ width: 0.13, double: 0.15 }), barrier: { left: PARAPET, right: 'rail' }, edgeTint: '#627a3e' },
      { from: 0.776, to: 0.862, markings: lines({ width: 0.13, double: 0.15 }), edgeTint: '#74843f' },
      { from: 0.862, to: 0.955, roadTint: '#868079', markings: lines({ width: 0.13, double: 0.15 }), barrier: POSTS },
    ],
  },
  music: {
    bpm: 132, root: 60, scale: 'dorian', progression: [0, 3, 6, 4], seed: 57,
    style: { lead: 'triangle', leadVoice: 'bell', drums: 'soft', bass: 'walk', arpType: 'sine', swing: 0.1, rhythm: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0] },
  },

  build(ctx) {
    const P = places(ctx.track), G = ground(ctx, P);
    ctx.bokor = { P, G, weather: weather(ctx, this) };
    flanks(ctx, P, G); lowland(ctx);
    const M = landmarks(ctx, P), falls = popokvil(ctx, P, M.mat); clouds(ctx, G, [...falls.spray, ...M.smoke]);
    dressing(ctx, P, G, M);
    ctx.add(ctx.props.startGate(ctx.track, { pillar: '#cfc7b4', accent: '#8a5a34', banner: '#f3efe4', lights: '#ffe08a', text: '' }));
    sunPatches(ctx.scene);
    const g = ctx.track.P[0], T = ctx.track.T[0]; khmer.sign(ctx, { style: 'gate', km: 'bokorMountain', en: null, w: 11, h: 2.2, y0: 7.35, thick: 0.6, both: true, x: g.x, y: g.y, z: g.z, ry: Math.atan2(-T.x, -T.z), rx: Math.asin(T.y) }); // the name of the mountain on the board of the gate
  },
};
def.assets = [...KIT_ASSETS, ...roadAssets(def), ...LAND_ASSETS, ...LANDMARK_ASSETS, ...khmer.KHMER_ASSETS];
export default def;
