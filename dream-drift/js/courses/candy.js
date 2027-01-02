// courses/candy.js — DREAM 1 「わたぐも キャンディ・スカイウェイ」
// A confectioners' town on a layer cake above a sea of clouds, late in the golden afternoon: down the main street, right through the
// great bakery, up an avenue of cotton candy, through a canyon cut into a birthday cake and a swiss roll, out over the clouds past the
// lighthouse and the harbour of the macaron balloons, towards the chocolate fall, and back with a jump over its river. Every part of the
// lap has a road of its own: biscuit, strawberry glaze, chocolate, honeycomb, wafer, sugared almonds. Built in candy/*.js from our own models.
import { KIT_ASSETS, groundAssets } from '../track/kit/index.js';
import { roadAssets } from '../track/road/index.js';
import { AT, POINTS } from './candy/plan.js';
import { STUFF_ASSETS, watchKarts } from './candy/stuff.js';
import { buildLand } from './candy/land.js';
import { buildCakes } from './candy/cakes.js';
import { buildClouds } from './candy/clouds.js';
import { buildTown } from './candy/town.js';
import { buildBakery } from './candy/bakery.js';
import { buildHarbour } from './candy/harbour.js';
import { buildGarden } from './candy/garden.js';
import { buildFolk } from './candy/folk.js';
import { buildAir } from './candy/air.js';

const MODELS = ['nature', 'roadside', 'town', 'bakery', 'harbour', 'folk'];
const icing = { side: { color: '#fffaf2', width: 0.34, inset: 0.5, puffy: 1 }, wear: 0 };
const def = {
  id: 'candy',
  name: 'わたぐも キャンディ・スカイウェイ',
  nameEn: 'Candy Cloud Skyway',
  tagline: '雲の 上の おかしの 町。ケーキの 谷を ぬけて、チョコの 川を ジャンプ！',
  seed: 11,
  points: POINTS,
  itemRows: [0.115, 0.4, 0.655, 0.83],
  boosts: [{ at: 0.275, d: 0.35 }, { at: 0.46, d: -0.35 }, { at: 0.585, d: 0.3 }, { at: 0.7, d: 0.3 }, { at: 0.915, d: -0.3 }],
  jumps: [{ at: AT.jump }],
  theme: {
    sky: { top: '#3f86d8', horizon: '#ffdcc0', bottom: '#ffe6d6', sunDir: [0.62, 0.42, 0.55] }, fog: { color: '#ffd8d2', near: 90, far: 1000 },
    dust: '#fff0dc', mapColor: '#ff7fa8',
    look: { // half past four in the afternoon: warm low sun over the harbour, blue above, everything far away melts into peach
      sun: { dir: [0.62, 0.42, 0.55], color: ['#ffdf9e', 1], size: 1.6, disc: 9, halo: [0.7, 180] },
      sky: { zenith: '#3b84d6', mid: '#a4ccf4', horizon: '#ffd6de', horizonSun: '#ffd2bc', ground: '#f3cfcf', rise: 4.6, top: 0.85, side: 2.2, glow: ['#ffc7a0', 0.28], glowPower: 7 },
      air: { near: 130, far: 1400, power: 1.2, max: 0.78 },
      light: { key: ['#ffe1b6', 4.1], fill: ['#b9d2f8', '#e6a98e', 0.62], env: 0.95, bounce: '#d9a27c' },
      picture: { exposure: 0.9, saturation: 1.1, vibrance: 0.1, contrast: 1.09, shadows: '#e4dcf6', lights: '#fff8ec', bloom: { strength: 0.42, radius: 0.6, threshold: 1.25, sky: 0.12 }, vignette: 0.28, vignetteColor: '#8a6aa8', shafts: { color: '#ffd9a0', strength: 0.16 } },
    },
  },
  road: {
    width: 17, curb: 0.9, shoulder: 3.4, bank: 5, bankMax: 0.055, bankLift: true, ground: 'near',
    surface: 'concrete', roadTint: '#e6bf94', cracks: 0, edge: 'icing', edgeTint: '#fbe6cf', edgeTint2: '#f2c6a2', markings: { ...icing, centre: { color: '#ffffff', width: 0.15, dash: 2.4, gap: 3.2, puffy: 1 } },
    kerb: { type: 'candy', colors: ['#e5566f', '#fff6ea'] }, curbColors: ['#e5566f', '#fff6ea'],
    barrier: { type: 'candy', color: '#f0a3b0', accent: '#e5566f' }, corners: { boards: { color: '#e5566f', arrow: '#fff6ea' } }, skirt: { style: 'wafer' },
    sections: [
      { from: AT.street[0], to: AT.street[1], surface: 'pavement', roadTint: '#d9b48a', cracks: 0 },
      { from: AT.hall[0], to: AT.hall[1], surface: 'pavement', roadTint: '#d9c3a6', edge: 'pavement', edgeTint: '#b98a5c' },
      { from: AT.hall[1], to: AT.canyon[0], surface: 'icing', tile: 7, roadTint: '#f0a4b4', rough: 0.8, edge: 'icing', edgeTint: '#fff1e2', edgeTint2: '#ffdcd4', kerb: { type: 'candy', colors: ['#fff6ea', '#d8425f'] }, barrier: { type: 'candy', color: '#a9dcc0', accent: '#e5566f' } },
      { from: AT.canyon[0], to: AT.honey[0], surface: 'pavement', tile: 11, roadTint: '#8c5030', rough: 0.55, normal: 1.5, cracks: 0, edge: 'sand', edgeTint: '#c08a5c', edgeTint2: '#8a5638', kerb: { type: 'candy', colors: ['#fff1dc', '#6d3c26'] }, barrier: { type: 'candy', color: '#7c4a2e', accent: '#f2b23c' } },
      { from: AT.honey[0], to: AT.honey[1], surface: 'glass', tile: 6, roadTint: '#d2933f', sparkle: 0.3, edge: 'icing', edgeTint: '#e4f0d2', edgeTint2: '#f6dfa2', kerb: { type: 'candy', colors: ['#f2a62c', '#fff6ea'] }, barrier: { type: 'candy', color: '#ffd98a', accent: '#f2862c' } },
      { from: AT.sky[0], to: AT.sky[1], surface: 'wafer', roadTint: '#d49d5e', edge: 'icing', edgeTint: '#cfe8ef', edgeTint2: '#ffe3ea', bridge: true, kerb: { type: 'candy', colors: ['#58b7c9', '#fff6ea'] }, barrier: { type: 'candy', color: '#a9dcc0', accent: '#58b7c9' } },
      { from: AT.sky[1], to: AT.back[0], surface: 'planks', tile: 3.6, roadTint: '#a87048', barrier: { type: 'candy', color: '#7c4a2e', accent: '#e5566f' } }, { from: AT.bridge[0] + 0.012, to: AT.bridge[1] - 0.012, surface: 'planks', tile: 3.6, roadTint: '#a87048', bridge: true, barrier: { type: 'candy', color: '#7c4a2e', accent: '#e5566f' } },
      { from: AT.back[0], to: AT.back[1], surface: 'cobbles', tile: 5, roadTint: '#e2c4b2', edge: 'icing', edgeTint: '#e6f1dc', edgeTint2: '#cfe6c6', kerb: { type: 'candy', colors: ['#7cc4a4', '#fff6ea'] }, barrier: { type: 'candy', color: '#a9dcc0', accent: '#e5566f' } },
    ].map((s) => ({ ...s, to: s.to + 0.004 })), // a little overlap: rounding must not leave a metre of bare road between two
  },
  flight: { from: 0.6, to: 0.74, h: [11, 16], side: [0.5, 0.3] }, // over the harbour towards the chocolate fall
  music: {
    bpm: 150, root: 64, scale: 'major', progression: [0, 5, 3, 4], seed: 3,
    style: { lead: 'square', drums: 'pop', bass: 'octave', arpType: 'triangle', rhythm: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0] },
  },
  planShapes: () => [],

  build(ctx) {
    const K = ctx.kit.open(ctx); K.setWind({ dir: [-0.6, -0.4], strength: 0.6, gusts: 0.7 }); watchKarts(ctx, K);
    buildLand(ctx, K); buildCakes(ctx, K);
    buildBakery(ctx, K); buildTown(ctx, K); buildHarbour(ctx, K); buildGarden(ctx, K);
    buildClouds(ctx, K);
    buildFolk(ctx, K); buildAir(ctx, K);
    ctx.add(ctx.props.startGate(ctx.track, { theme: 'candy' }));
  },
};
def.assets = [...KIT_ASSETS, ...groundAssets('meadow', 'sand', 'snow'), ...roadAssets(def), ...STUFF_ASSETS, ...MODELS.map((n) => `courses/candy/${n}.glb`)];
export default def;
