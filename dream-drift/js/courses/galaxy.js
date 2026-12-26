// courses/galaxy.js — COURSE 4 「星海ギャラクシー・ハイウェイ」
// The harbour of the stars. A sea of glowing star mist; out of it rise the piers of a space port, islands of rock and a clock-like star
// gate. The road leaves the port, runs along the ring of a gas giant, crosses under itself at the gate, dives through a crystal cave and
// a garden under glass, climbs through the gate to an outlook over the whole sky, and comes home. (courses/galaxy/plan.js: what is where)
import { KIT_ASSETS } from '../track/kit/index.js';
import { roadAssets } from '../track/road/index.js';
import { follow, MIST, SUN, GATE, groundAt, gardenY, inDome } from './galaxy/plan.js';
import { buildSky, FILES } from './galaxy/space.js';
import { buildRocks, buildRing } from './galaxy/rocks.js';
import { buildPort, TOWER } from './galaxy/port.js';
import { buildGate } from './galaxy/gate.js';
import { buildCave } from './galaxy/cave.js';
import { CAVE } from './galaxy/crystals.js';
import { buildGarden } from './galaxy/garden.js';
import { buildLife, NEST } from './galaxy/life.js';

const neon = (color, k = 2.4) => ({ side: { color, width: 0.17, inset: 0.45, glow: k }, centre: { color: '#ffd36b', width: 0.13, dash: 3.4, gap: 4.1, glow: 1.8 }, wear: 0 });
const port = { surface: 'concrete', roadTint: '#787da0', tile: 6, normal: 1, rough: 1.1, cracks: 0, edge: 'concrete', edgeTint: '#b3b7d6', edgeTint2: '#8d92bb', markings: { ...neon('#ffd36b', 1.6), centre: { color: '#eef0ff', width: 0.16, dash: 3.4, gap: 4.1 } }, kerb: { type: 'race', length: 2.4, colors: ['#ffc65c', '#2b3478'] }, barrier: { type: 'glass', color: '#ffd9a0', glow: '#ffc65c' } };

const def = {
  id: 'galaxy',
  name: '星海 ギャラクシー・ハイウェイ',
  nameEn: 'Starsea Galaxy Highway',
  tagline: '星の 港を 出て、大きな 惑星の 輪を 走ろう。クジラが 起きるかも。',
  seed: 44,
  points: [
    [218, 0, 62], [218, 0, 10], [217, 0, -44], [212, 0, -94],
    [190, 0.6, -138], [146, 1.4, -160, 1.15], [94, 1.8, -150, 1.3], [48, 1.8, -138, 1.3], [8, 1.4, -118, 1.15], [-24, 0.6, -80],
    [-56, 0, -42], [-90, 0, -2],
    [-128, 0.8, 38], [-174, 2.2, 50], [-214, 3.6, 28], [-226, 4.6, -16],
    [-242, 5.2, -58], [-232, 5.7, -104], [-194, 6.2, -130], [-148, 7, -120],
    [-110, 8.8, -88], [-60, 12.6, -40], [-22, 15, -3], [14, 16.4, 32], [50, 16.8, 68],
    [82, 15.9, 98], [118, 13.4, 122], [152, 10, 142], [184, 6.2, 151], [208, 3, 139], [218, 0.9, 112],
  ],
  itemRows: [0.135, 0.38, 0.575, 0.755],
  boosts: [{ at: 0.055, d: -0.42 }, { at: 0.165, d: 0.72 }, { at: 0.222, d: -0.72 }, { at: 0.515, d: 0 }, { at: 0.905, d: 0.35 }],
  jumps: [{ at: 0.805 }],
  flight: { from: 0.685, to: 0.79, h: [17, 7], side: [-0.9, 0.3] }, // up through the star gate, towards the ice planet
  theme: {
    sky: { top: '#04041a', horizon: '#10164a', bottom: '#0a0a34', sunDir: SUN.toArray() },
    fog: { color: '#10164a', near: 240, far: 1500 }, dust: '#a8c4ff', mapColor: '#4fe3ff',
    look: { // one warm sun, deep indigo shade, the giant's glow; the mist takes whatever goes down into it
      sun: { dir: SUN.toArray(), color: ['#ffe2b0', 1], size: 1.8, disc: 12, halo: [0.4, 380] },
      sky: { zenith: '#04051c', mid: '#070b2e', horizon: '#121a56', horizonSun: '#4a2a78', ground: '#0a0c38', rise: 3.2, top: 1, side: 2.4, glow: ['#ff86b0', 0.12], glowPower: 16 },
      clouds: { gain: 1.7 }, stars: 1.6,
      air: { near: 260, far: 1700, power: 1.25, max: 0.72, mist: { y: MIST, fall: 4.2, density: 0.03, patches: 0.5, color: ['#4258ea', 0.7] } },
      light: { key: ['#ffe8c6', 3.9], fill: ['#b9c0ff', '#6a559c', 1.35], env: 1.5, bounce: '#3a3a7a' },
      picture: { exposure: 1.06, saturation: 1.04, vibrance: 0.08, contrast: 1.05, shadows: '#dcdcff', lights: '#fff6e8', bloom: { strength: 0.6, radius: 0.7, threshold: 1.1, sky: 0.2 }, vignette: 0.36, vignetteColor: '#141650', shafts: { color: '#ffc4d4', strength: 0.08 } },
    },
  },
  road: {
    width: 16, curb: 0.9, shoulder: 4.5, bank: 5, bankMax: 0.055, bankLift: true,
    surface: 'glass', roadTint: '#232f70', tile: 20, rough: 1.25, normal: 0.22, edge: 'glass', edgeTint: '#3a4690', edgeTint2: '#2a2468', markings: neon('#7ff0ff'), kerb: { type: 'neon' }, curbColors: ['#4fe3ff', '#ffffff'], curbEmissive: 0.7,
    barrier: { type: 'glass', color: '#5ad8ff', glow: '#7ff0ff' }, corners: { boards: { color: '#1b2260', arrow: '#ffd36b', glow: 1.7 } }, skirt: { style: 'tech', piers: { every: 46 } }, ground: groundAt,
    sections: [
      { from: 0.93, to: 0.1, ...port },
      { from: 0.456, to: 0.556, roadTint: '#2e1f66', edgeTint: '#4a3794', edgeTint2: '#33246e', markings: neon('#d59bff'), curbColors: ['#b98cff', '#ffffff'], barrier: { type: 'glass', color: '#a58aff', glow: '#d59bff' } },
      { from: 0.572, to: 0.644, surface: 'pavement', roadTint: '#b9b4d6', tile: 2.4, normal: 0.9, rough: 1.1, edge: 'grass', edgeTint: '#5fb473', edgeTint2: '#8ccc78', markings: { side: { color: '#ffffff', width: 0.16, inset: 0.45 }, centre: { color: '#ffffff', width: 0.14, dash: 3.4, gap: 4.1 }, wear: 0.1 }, kerb: { type: 'stone', colors: ['#fff4e2', '#e6d8ff'] }, barrier: { type: 'balustrade', color: '#f4efff' } },
    ],
  },
  music: {
    bpm: 160, root: 57, scale: 'harmonicMinor', progression: [0, 5, 3, 4], seed: 9,
    style: { lead: 'sawtooth', drums: 'drive', bass: 'pulse', arpType: 'square', arpRate: 1, rhythm: [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0] },
  },

  build(ctx) {
    const K = ctx.kit.open(ctx), at = follow(ctx); K.setGround((x, z) => (inDome(x, z, 1) ? gardenY(x, z) : MIST)); K.setWind({ dir: [0.6, 0.8], strength: 0.25, gusts: 0.3 });
    K.keep({ circle: [GATE.x, GATE.z, 46] }, { circle: [TOWER[0], TOWER[1], 24] }, { circle: [CAVE.mid[0], CAVE.mid[2], 82] }, { circle: [NEST[0], NEST[1], 38] }, { rect: [218, 4, 150, 220] });
    buildSky(ctx, at);
    buildPort(ctx, K);
    buildRing(ctx, K);
    buildGate(ctx, K);
    buildGarden(ctx, K);
    buildCave(ctx, K, buildRocks(ctx, K));
    buildLife(ctx, K, at);
    ctx.add(ctx.props.startGate(ctx.track, { pillar: '#2b3478', accent: '#4fe3ff', banner: '#120a30', lights: '#ffd36b', glowK: 3 }));
  },
};
def.assets = [...KIT_ASSETS, ...roadAssets(def), ...FILES, ...['rocks', 'port', 'gate', 'cave', 'folk'].map((n) => `courses/galaxy/${n}.glb`)];
export default def;
