// courses/coral.js — COURSE 3 「さんご礁の 海底神殿」
// Clear shallow water at noon: a garden of corals, a kelp forest like a cathedral, the wreck of a giant's ship with the road running
// right through it, a bridge over the trench where whales pass, and a temple of shells whose dome lets the sun fall in.
import { KIT_ASSETS, groundAssets } from '../track/kit/index.js';
import { roadAssets } from '../track/road/index.js';
import { POINTS, ZONES, buildFloor, by, zoneOf } from './coral/place.js';
import { bubbles, lightNet, motes, shafts, surface } from './coral/water.js';
import { FILES, watchKart } from './coral/reef.js';
import { buildGarden } from './coral/garden.js';
import { buildLife } from './coral/life.js';
import { buildTemple, buildWreck } from './coral/places.js';

const Z = (z, o) => ({ from: ZONES[z][0], to: ZONES[z][1], ...o });
const glowLine = (color, glow) => ({ side: { color, width: 0.2, inset: 0.5, glow }, centre: null, wear: 0.2 });
const def = {
  id: 'coral',
  name: 'さんご礁の 海底神殿',
  nameEn: 'Coral Abyss Temple',
  tagline: 'こんぶの 森、しずんだ 船、貝の 神殿。クジラの 親子に 会える 海。',
  seed: 33,
  points: POINTS,
  itemRows: [0.12, 0.4, 0.66, 0.88],
  boosts: [{ at: 0.165, d: 0.6 }, { at: 0.5, d: -0.3 }, { at: 0.655, d: 0.6 }, { at: 0.93, d: 0 }],
  jumps: [{ at: 0.727 }],
  theme: {
    sky: { top: '#a6f6ff', horizon: '#1f9fc0', bottom: '#0c5f86', sunDir: [0.46, 0.80, 0.38] },
    fog: { color: '#1f9fc0', near: 14, far: 300 }, dust: '#e8dcc0', mapColor: '#22c7c0',
    look: {
      sun: { dir: [0.46, 0.80, 0.38], color: ['#f2fff4', 1], size: 5, disc: 0, halo: [0.7, 26] },
      sky: { zenith: '#8ceef2', mid: '#35b8d6', horizon: '#1785b6', horizonSun: '#2fa8ca', ground: '#0c5788', rise: 2.6, top: 1.2, side: 1.6, glow: ['#b8fff4', 0.4], glowPower: 7 },
      water: 0, clouds: { gain: 1, drift: 0 },
      air: { near: 14, far: 330, power: 1.25, max: 0.94 },
      light: { key: ['#fff0dc', 3.5], fill: ['#bfe4ee', '#b8a89c', 1.15], env: 0.7, bounce: '#c0a890' },
      picture: { exposure: 0.98, white: '#fff4ec', saturation: 1.14, vibrance: 0.14, contrast: 1.1, shadows: '#d2ecf8', lights: '#fffbea', bloom: { strength: 0.45, radius: 0.7, threshold: 1.15, sky: 0.12 }, vignette: 0.32, vignetteColor: '#0f5f86' },
    },
  },
  road: {
    width: 17, curb: 0.9, shoulder: 4.6, bank: 5, bankMax: 0.055, bankLift: true, ground: 'near',
    surface: 'seastone', roadTint: '#959da6', edge: 'sand', edgeTint: '#e6cbb2', edgeTint2: '#d8aca4',
    markings: glowLine('#5ff0e0', 0.5), kerb: { type: 'painted', length: 3, where: 'corners' }, curbColors: ['#ff8f86', '#fff4e4'],
    barrier: { type: 'balustrade', color: '#f0e4d0', accent: '#ff9a8a' }, corners: { boards: { color: '#0f7f9e', arrow: '#d8fff6', glow: 0.7 } }, skirt: { style: 'slab', color: '#a8b0b8', piers: false },
    sections: [
      Z('kelp', { surface: 'cobbles', roadTint: '#8fa394', edgeTint: '#c4b494', edgeTint2: '#8f9a6a', markings: glowLine('#d8f07a', 0.6), barrier: { type: 'logs', color: '#8d7f5a', glow: '#eaff8a' } }),
      Z('wreck', { surface: 'planks', roadTint: '#a08a72', edge: 'planks', edgeTint: '#8a7660', edgeTint2: '#6a7a62', markings: false, kerb: 'none', barrier: { type: 'rope', color: '#a58a62', accent: '#ffd27a' } }),
      Z('trench', { surface: 'slabs', roadTint: '#7f94b0', edge: 'stone', edgeTint: '#7f94b4', edgeTint2: '#6f7fae', markings: glowLine('#7ff0ff', 1.8), kerb: { type: 'neon' }, curbColors: ['#5fd8ff', '#c89aff'], bridge: true, barrier: { type: 'balustrade', color: '#a8bcd4', accent: '#7ff0ff' }, skirt: { style: 'slab', color: '#7f90b0', piers: false, trim: '#7ff0ff' } }),
      { from: ZONES.trench[1], to: ZONES.arcade[1], surface: 'pavement', roadTint: '#868ea2', edge: 'stone', edgeTint: '#d0c8d4', edgeTint2: '#a8c4c0', markings: glowLine('#ffe2a0', 0.7), kerb: { type: 'stone', length: 2, colors: ['#f4ecf0', '#cfe4e4'] } },
    ],
  },
  flight: { from: 0.86, to: 0.985, h: [7, 13], side: [-0.3, 0.4] },
  music: {
    bpm: 112, root: 65, scale: 'lydian', progression: [0, 1, 4, 3], seed: 9,
    style: { leadVoice: 'bell', lead: 'triangle', drums: 'soft', arpType: 'sine', bass: 'pulse', rhythm: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0] },
  },

  build(ctx) {
    const K = ctx.kit.open(ctx), { rng } = K; K.setWind({ dir: [0.75, 0.66], strength: 0.5, gusts: 0.4 }); lightNet(1);
    buildFloor(K); surface(K); watchKart(K);
    buildWreck(K); buildTemple(K); buildGarden(K); buildLife(K);
    const N = ctx.track.N;
    shafts(K, K.beside({ n: 110, min: -6, max: 60, margin: -30, gap: 7 }).map((p) => ({ x: p.x, z: p.z, w: rng.range(3, 11), k: rng.range(0.4, 1) * (zoneOf(p.p / N) === 'kelp' ? 1.5 : 1) })));
    motes(K);
    const vents = K.beside({ n: 34, min: 1.5, max: 16, gap: 16 }).map((p) => ({ x: p.x, y: p.y, z: p.z, n: 12, r: 0.4 }));
    for (const [f, side] of [[0.734, -1], [0.734, 1], [0.75, -1], [0.75, 1], [0.766, -1], [0.766, 1]]) { const p = by(K, f, side, 3); vents.push({ x: p.x, y: -30, z: p.z, n: 46, r: 2.4, s: 0.42, v: 6 }); } // the vents of the trench
    bubbles(K, vents);
    ctx.props.startGate && ctx.add(ctx.props.startGate(ctx.track, { text: 'CORAL TEMPLE' }));
  },
};
def.assets = [...KIT_ASSETS, ...groundAssets('sand', 'litter', 'rock', 'grass'), ...roadAssets(def), ...FILES];
export default def;
