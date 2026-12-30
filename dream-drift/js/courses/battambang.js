// courses/battambang.js — CAMBODIA 4 「バッタンバン」
// Eight o'clock in the morning, late November: the old town along the Sangker with its yellow shophouses, Phsar Nat and the
// station in its new navy paint, ripe rice down to the railway, the bamboo train, the red road between the sugar palms, and
// Ta Dambong with his black stick. The town turns with the true plan (battambang/map.js); everything stands where it stands there.
import { KIT_ASSETS, groundAssets } from '../track/kit/index.js';
import { roadAssets } from '../track/road/index.js';
import * as khmer from './khmer.js';
import { RAIL, buildLand, buildRice } from './battambang/map.js';
import { mendSolid, gather } from './battambang/hero.js';
import { buildTown } from './battambang/town.js';
import { buildRails } from './battambang/rails.js';
import { buildWork } from './battambang/work.js';
import { buildCountry } from './battambang/country.js';

export { RAIL };

const post = { type: 'guardstones', color: '#f3f1ea', accent: '#1f1f22' };        // white marker posts with a black band, as on every national road
const town = { surface: 'asphalt_worn', roadTint: '#b8ad9c', edge: 'pavement', edgeTint: '#a88f86', edgeTint2: '#8c7f72', markings: { side: null, centre: null, wear: 0.8 }, kerb: { type: 'stone', length: 2, where: 'all', colors: ['#cfc8ba', '#b9b2a4'] }, barrier: { type: 'guardstones', color: '#f0e6c8', accent: '#e2b93f' }, edgeDrop: 0.12, edgeSlope: 1.2 };
const red = { surface: 'laterite', roadTint: '#c67c52', polish: 0.1, normal: 0.7, macro: 0.85, skids: 0.8, edge: 'grass', edgeTint: '#9a9a4e', edgeTint2: '#b97f55', edgeBare: [0.75, 0.2, 0.5], markings: false, kerb: 'none' }; // a village road: beaten earth between verges of dry grass

const def = {
  id: 'battambang',
  name: 'バッタンバン 田んぼと 鉄道',
  nameEn: 'Battambang Rails',
  tagline: '8時2分の 時計、金色の 田んぼ、竹の 電車。黒い 棒を 持った 大きな 像が 見える。',
  seed: 81,
  points: [[0, 0, 0], [80, 0, 0], [150, 0, -15], [198, 0, -60], [205, 0, -130], [172, 0, -185], [100, 0, -200], [30, 0, -188], [-15, 0, -158], [-52, 0.8, -162], [-80, 3.5, -153], [-108, 0.5, -142], [-150, 0, -92], [-152, 0, -25], [-120, 0, 25], [-62, 0, 32]],
  itemRows: [0.18, 0.47, 0.82],
  boosts: [{ at: 0.05, d: 0.3 }, { at: 0.42, d: -0.3 }, { at: 0.87, d: 0 }],
  jumps: [{ at: 0.628 }],
  theme: {
    sky: { top: '#3F86CC', horizon: '#D9E3E0', bottom: '#cfdad9', sunDir: [-0.46, 0.4, 0.79] },
    fog: { color: '#CFDAD9', near: 180, far: 900 }, dust: '#c89a6a', mapColor: '#ffb42a',
    look: { // late November, 8 in the morning: low warm sun over the river, thin haze on the rice
      sun: { dir: [-0.46, 0.4, 0.79], color: ['#fff0d2', 1], size: 1.5, disc: 11, halo: [0.7, 220] },
      sky: { zenith: '#2f74c0', mid: '#7fb2e2', horizon: '#dbe5e2', horizonSun: '#fbe9c6', ground: '#c9cfae', rise: 4.2, top: 0.85, side: 1.9, glow: ['#ffe9c0', 0.45], glowPower: 6 },
      air: { near: 140, far: 1500, power: 1.1, max: 0.84 },
      light: { key: ['#ffe4b8', 4.0], fill: ['#b4cdea', '#b98f62', 0.62], env: 0.95, bounce: '#b99160' },
      picture: { exposure: 0.95, saturation: 1.12, contrast: 1.08, shadows: '#e4e8f6', lights: '#fff6e2', vignetteColor: '#5a6a80' },
    },
  },
  road: {
    width: 17, curb: 0.9, shoulder: 5, bank: 5, bankMax: 0.055, bankLift: true, ground: 'near',
    surface: 'asphalt_worn', roadTint: '#a89f91', edge: 'laterite', edgeTint: '#C98A62', edgeTint2: '#9a8f56', barrier: post,
    markings: { side: null, centre: { color: '#f2f0ea', width: 0.15, dash: 3, gap: 4.5 }, wear: 0.95 },
    kerb: { type: 'painted', length: 2, where: 'corners' }, curbColors: ['#f4f1ea', '#c8392f'],
    corners: { boards: { color: '#f2c51c', arrow: '#1c1c1c' } }, skirt: { style: 'slab', color: '#b9b3a6' },
    wall: { gaps: [[0.271, 9.5], [0.7405, 9.5]] }, // the level crossings
    sections: [
      { from: 0.925, to: 0.172, ...town },
      { from: 0.172, to: 0.245, edge: 'dirt', edgeTint: '#b99a72', edgeTint2: '#a08a66', edgeDrop: 0.4 },
      { from: 0.568, to: 0.606, ...red, barrier: { type: 'bamboo', color: '#b7955c' } },
      { from: 0.606, to: 0.652, surface: 'concrete', edge: 'concrete', markings: false, kerb: 'none', bridge: true, barrier: { type: 'guardstones', color: '#e9e6dc', accent: '#c8392f' } },
      { from: 0.652, to: 0.832, ...red, barrier: { type: 'bamboo', color: '#b7955c' } },
      { from: 0.832, to: 0.925, surface: 'asphalt_new', roadTint: '#66676c', markings: { side: { color: '#f2f0ea', width: 0.16 }, centre: { color: '#e9b93a', width: 0.15, dash: 3, gap: 4.5 }, wear: 0.35 } }, // the national road, built anew: smooth, dark, freshly lined
    ],
  },
  flight: { from: 0.835, to: 0.945, h: [6.5, 13], side: [-0.35, -0.5] }, // past Ta Dambong, up over the residence, towards the station
  music: {
    bpm: 152, root: 65, scale: 'major', progression: [0, 3, 4, 4], seed: 13,
    style: { lead: 'square', drums: 'pop', bass: 'octave', arpType: 'triangle', swing: 0.05, rhythm: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0] },
  },
  planShapes: () => [],

  build(ctx) {
    const K = ctx.kit.open(ctx); mendSolid(K); const plant = gather(K); K.setWind({ dir: [-0.5, -0.85], strength: 0.7, gusts: 0.8 });
    K.group.userData.kit = K; // for the picture scripts: they sow the grass before they look
    K.waterSheets = buildLand(K);
    buildRails(ctx, K);
    buildRice(K);
    buildTown(ctx, K);
    buildWork(ctx, K);
    buildCountry(ctx, K);
    plant();
  },
};
def.assets = [...KIT_ASSETS, ...groundAssets('grass', 'gravel', 'meadow', 'dirt'), ...roadAssets(def), ...khmer.KHMER_ASSETS, ...['town', 'statue', 'rails', 'country'].map((n) => `courses/battambang/${n}.glb`)];
export default def;
