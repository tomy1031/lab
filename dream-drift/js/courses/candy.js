// courses/candy.js — DREAM 1 「わたぐも キャンディ・スカイウェイ」
// A confectioners' town on a layer cake above a sea of clouds, late in the golden afternoon: down the main street, right through the
// great bakery, up into the cotton-candy orchard and the jelly hills, out over the clouds past the harbour of the macaron balloons, and
// back over the chocolate river, a jump away from where it pours off the edge of the world. Built in candy/*.js from our own models.
import { KIT_ASSETS, groundAssets } from '../track/kit/index.js';
import { roadAssets } from '../track/road/index.js';
import { AT, POINTS } from './candy/plan.js';
import { STUFF_ASSETS, watchKarts } from './candy/stuff.js';
import { buildLand } from './candy/land.js';
import { buildClouds } from './candy/clouds.js';
import { buildGarden } from './candy/garden.js';

const MODELS = ['nature'];
const icing = { side: { color: '#fffaf2', width: 0.34, inset: 0.5, puffy: 1 }, wear: 0 };
const def = {
  id: 'candy',
  name: 'わたぐも キャンディ・スカイウェイ',
  nameEn: 'Candy Cloud Skyway',
  tagline: '雲の 上の おかしの 町。大きな パンこうじょうを ぬけて、チョコの 川を ジャンプ！',
  seed: 11,
  points: POINTS,
  itemRows: [0.115, 0.4, 0.655, 0.83],
  boosts: [{ at: 0.215, d: 0.35 }, { at: 0.46, d: -0.35 }, { at: 0.585, d: 0.3 }, { at: 0.698, d: 0 }, { at: 0.915, d: -0.3 }],
  jumps: [{ at: AT.jump }],
  theme: {
    sky: { top: '#3f86d8', horizon: '#ffdcc0', bottom: '#ffe6d6', sunDir: [0.62, 0.42, 0.55] }, fog: { color: '#ffdcc0', near: 90, far: 1000 },
    dust: '#fff0dc', mapColor: '#ff7fa8',
    look: { // half past four in the afternoon: warm low sun over the harbour, blue above, everything far away melts into peach
      sun: { dir: [0.62, 0.42, 0.55], color: ['#ffdf9e', 1], size: 1.6, disc: 9, halo: [0.7, 180] },
      sky: { zenith: '#3b84d6', mid: '#9ccbf0', horizon: '#ffd9ce', horizonSun: '#ffd8a8', ground: '#f3cfcf', rise: 4.6, top: 0.85, side: 2.2, glow: ['#ffcf8a', 0.42], glowPower: 7 },
      air: { near: 130, far: 1400, power: 1.2, max: 0.78 },
      light: { key: ['#ffdca8', 4.1], fill: ['#b9d2f8', '#e6a98e', 0.62], env: 0.95, bounce: '#d9a27c' },
      picture: { exposure: 0.9, saturation: 1.1, vibrance: 0.1, contrast: 1.09, shadows: '#e4dcf6', lights: '#fff4e2', bloom: { strength: 0.42, radius: 0.6, threshold: 1.25, sky: 0.12 }, vignette: 0.28, vignetteColor: '#8a6aa8', shafts: { color: '#ffd9a0', strength: 0.16 } },
    },
  },
  road: {
    width: 17, curb: 0.9, shoulder: 5, bank: 5, bankMax: 0.055, bankLift: true, ground: 'near',
    surface: 'concrete', roadTint: '#d3a878', cracks: 0, edge: 'icing', edgeTint: '#fbe6cf', edgeTint2: '#f2c6a2', markings: { ...icing, centre: { color: '#ffffff', width: 0.15, dash: 2.4, gap: 3.2, puffy: 1 } },
    kerb: { type: 'candy', colors: ['#e5566f', '#fff6ea'] }, curbColors: ['#e5566f', '#fff6ea'],
    barrier: { type: 'candy', color: '#f0a3b0', accent: '#e5566f' }, corners: { boards: { color: '#e5566f', arrow: '#fff6ea' } }, skirt: { style: 'wafer' },
    sections: [
      { from: AT.street[0], to: AT.street[1], surface: 'pavement', roadTint: '#d9b48a', cracks: 0 },
      { from: AT.hall[0], to: AT.hall[1], surface: 'pavement', roadTint: '#d9c3a6', edge: 'pavement', edgeTint: '#b98a5c' },
      { from: AT.sky[0], to: AT.sky[1], surface: 'wafer', roadTint: '#dcae74', bridge: true, kerb: { type: 'candy', colors: ['#58b7c9', '#fff6ea'] }, barrier: { type: 'candy', color: '#a9dcc0', accent: '#58b7c9' } },
      { from: AT.sky[1], to: 0.765, surface: 'wafer', roadTint: '#dcae74' }, { from: 0.715, to: 0.76, bridge: true },
    ],
  },
  flight: { from: 0.6, to: 0.74, h: [11, 16], side: [0.5, 0.3] }, // over the harbour towards the chocolate fall
  music: {
    bpm: 150, root: 64, scale: 'major', progression: [0, 5, 3, 4], seed: 3,
    style: { lead: 'square', drums: 'pop', bass: 'octave', arpType: 'triangle', rhythm: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0] },
  },
  planShapes: () => [],

  build(ctx) {
    const K = ctx.kit.open(ctx); K.setWind({ dir: [-0.6, -0.4], strength: 0.6, gusts: 0.7 }); watchKarts(ctx, K);
    buildLand(ctx, K);
    buildClouds(ctx, K);
    buildGarden(ctx, K);
    ctx.add(ctx.props.startGate(ctx.track, { theme: 'candy' }));
  },
};
def.assets = [...KIT_ASSETS, ...groundAssets('meadow', 'sand', 'snow'), ...roadAssets(def), ...STUFF_ASSETS, ...MODELS.map((n) => `courses/candy/${n}.glb`)];
export default def;
