// courses/forest.js — DREAM 2 「ほたる灯りの森」
// A night forest that glows: a village in the roots of gigantic trees, a pond of light, a fallen hollow trunk, a grove of tall
// mushrooms, and in the middle of it all the thousand-year tree in blossom, the moon behind it. What passes wakes the light:
// mushrooms, lotus lamps, spirits and fireflies answer the karts (forest/wake.js).
import { KIT_ASSETS, groundAssets } from '../track/kit/index.js';
import { roadAssets } from '../track/road/index.js';
import { POINTS, LAP } from './forest/plan.js';
import { buildLand } from './forest/land.js';
import { buildPlants } from './forest/plants.js';
import { buildVillage } from './forest/village.js';
import { buildPond } from './forest/pond.js';
import { buildLog, keepLog } from './forest/log.js';
import { buildGrove, keepBed } from './forest/grove.js';
import { buildFolk } from './forest/folk.js';
import { buildAir } from './forest/air.js';
import { makeWake } from './forest/wake.js';

const S = ([from, to], o) => ({ from, to, ...o });
const def = {
  id: 'forest',
  name: 'ほたる灯りの森',
  nameEn: 'Firefly Lantern Forest',
  tagline: '月の 夜、大きな 木の 村へ。ほたると キノコが、走る 道を てらして くれる。',
  seed: 23,
  points: POINTS,
  itemRows: [0.075, 0.262, 0.42, 0.70, 0.885],
  boosts: [{ at: 0.03, d: 0.3 }, { at: 0.235, d: 0.62 }, { at: 0.555, d: 0 }, { at: 0.655, d: 0.72 }, { at: 0.795, d: -0.3 }],
  jumps: [{ at: LAP.jump }],
  theme: {
    sky: { top: '#1c1a5c', horizon: '#3a8f9c', bottom: '#1d4a5a', sunDir: [0.2, 0.4, -0.9] }, fog: { color: '#3c7f92', near: 30, far: 520 },
    dust: '#6fae8a', mapColor: '#ffb347',
    look: { // full moon low behind the great tree; teal haze towards it, violet away from it: every layer of trees stands out against the next
      sun: { dir: [0.2, 0.39, -0.9], color: ['#eefcff', 1], size: 3.1, disc: 3.4, halo: [0.7, 60], moon: 1 },
      sky: { zenith: '#1d1a5e', mid: '#35499a', horizon: '#5f529f', horizonSun: '#3f8f98', ground: '#2f5a5c', rise: 2.6, top: 0.7, side: 1.5, glow: ['#a4e4e0', 0.22], glowPower: 6 },
      stars: 1.1, aurora: { amount: 0.8, low: '#4dffc0', high: '#b07cff' },
      air: { near: 34, far: 560, power: 1.0, max: 0.84, mist: { y: 0.5, fall: 5, density: 0.0065, patches: 0.8, color: ['#7cc4c4', 0.7] } },
      light: { key: ['#e8f4e4', 3.6], fill: ['#a9aede', '#8a8f62', 1.7], env: 0.95, bounce: '#5a6a4c', minElevation: 34 },
      picture: { exposure: 1.32, saturation: 1.14, vibrance: 0.12, contrast: 1.05, shadows: '#dcd6f8', lights: '#fffaf0', bloom: { strength: 0.62, radius: 0.72, threshold: 1.0, sky: 0.2 }, vignette: 0.34, vignetteColor: '#2a2a70', shafts: { color: '#a8f0ff', strength: 0.4 } },
    },
  },
  road: {
    width: 17, curb: 0.9, shoulder: 4.5, bank: 5, bankMax: 0.055, bankLift: true, ground: 'near',
    surface: 'cobbles', roadTint: '#958ea2', edge: 'grass', edgeTint: '#3f8a62', edgeTint2: '#6b5f78', wet: 0.1,
    markings: { side: { color: '#a8fff0', width: 0.12, inset: 0.45, glow: 0.8 }, centre: { color: '#c9b8ff', width: 0.10, dash: 1.8, gap: 5.2, glow: 0.5 }, wear: 0 },
    kerb: { type: 'neon', length: 4, glow: 0.35 }, curbColors: ['#5fb8a8', '#8a72c8'],
    barrier: { type: 'logs', color: '#9a7a66', glow: '#ffb347' }, corners: { boards: { color: '#5a3d4a', arrow: '#ffd27a', glow: 1.2 } }, skirt: { style: 'slab', color: '#8a93b8' },
    sections: [
      S(LAP.village, { roadTint: '#a4959c', edge: 'cobbles', edgeTint: '#8d82a0', edgeTint2: '#4f8a62' }),
      S(LAP.pond, { surface: 'slabs', roadTint: '#7f8298', edge: 'stone', edgeTint: '#7f93b0', edgeTint2: '#4f9a86', bridge: true, barrier: { type: 'rope', color: '#a98a78', accent: '#ffe0a8' } }),
      S(LAP.log, { surface: 'planks', roadTint: '#a08078', edge: 'dirt', edgeTint: '#7a6474', edgeTint2: '#4f9a62', barrier: 'none' }),
      S([LAP.log[1], LAP.grove[1]], { surface: 'dirt', roadTint: '#a48d98', edgeTint: '#46906c' }),
    ],
  },
  flight: { from: 0.86, to: 0.965, h: [16, 9], side: [0.4, -0.3] },
  music: {
    bpm: 120, root: 62, scale: 'dorian', progression: [0, 6, 3, 4], seed: 17,
    style: { lead: 'triangle', leadVoice: 'bell', drums: 'soft', bass: 'walk', swing: 0.15, arpType: 'sine', rhythm: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0] },
  },

  build(ctx) {
    const K = ctx.kit.open(ctx); K.setWind({ dir: [0.5, 0.85], strength: 0.55, gusts: 0.7 });
    const wake = makeWake(ctx); buildLand(K); keepLog(K); const bed = keepBed(K);
    buildVillage(K);
    const { pads } = buildPond(K, wake), { holes, crystals, fungi } = buildLog(K, wake), { caps } = buildGrove(K, wake, bed, fungi);
    buildPlants(K, wake, crystals);
    buildFolk(K, wake, { pads, bed });
    buildAir(K, wake, { grove: caps, holes });
  },
};
def.assets = [...KIT_ASSETS, ...groundAssets('grass', 'dirt', 'rock', 'litter'), ...roadAssets(def), ...['tree', 'giants', 'grove', 'folk', 'pond'].map((n) => `courses/forest/${n}.glb`)];
export default def;
