// courses/angkor.js — CAMBODIA 1 「アンコールの 夜明け」
// Equinox morning on the Small Circuit (វង់តូច): the start looks due east at Angkor Wat with the sun on its middle tower. Round
// the outside of the moat with the temple always on the left, past Srah Srang, Ta Prohm and Ta Keo, over a timber deck among the
// tree tops, through the Victory Gate to the Terrace of the Elephants and the Bayon, down the forest road and out of the narrow
// South Gate between the two rows of giants. Nobody drives over anything holy. What stands where: angkor/plan.js.
import { KIT_ASSETS, groundAssets } from '../track/kit/index.js';
import { roadAssets } from '../track/road/index.js';
import { worldAssets } from '../track/world.js';
import * as plan from './angkor/plan.js';
import { land, dust, LAYERS } from './angkor/land.js';
import { landmarks, FILES } from './angkor/landmarks.js';
import { planting } from './angkor/planting.js';
import { life } from './angkor/life.js';
import { KHMER_ASSETS } from './khmer.js';

const EARTH = '#c9875c', ROPE = { type: 'rope', color: '#4a3527', accent: '#b9a27c' }, NONE = { type: 'none' };

const course = {
  id: 'angkor',
  name: 'アンコールの 夜明け',
  nameEn: 'Angkor at Dawn',
  tagline: '夜明けの アンコールワットを スタート。森の 道と せまい 石の 門を ぬけて 遺跡を ひとまわり',
  seed: 51,
  points: plan.POINTS,
  itemRows: [0.2, 0.44, 0.67, 0.925],
  boosts: [{ at: 0.035, d: 0 }, { at: 0.495, d: -0.3 }, { at: 0.88, d: 0 }],
  jumps: [{ at: 0.548 }],
  flight: { from: 0.835, to: 0.905, h: [9, 5], side: [0.1, 0.35] },
  theme: {
    dust: EARTH, mapColor: '#ffb469',
    look: {
      sun: { dir: [0.9868, 0.162, 0.0], color: ['#ffcf8c', 1], size: 1.55, disc: 9, halo: [1.0, 110] },
      sky: { zenith: '#6f93bd', mid: '#b9bccb', horizon: '#dcb9a4', horizonSun: '#ffc987', ground: '#a8947c', rise: 3.0, top: 0.85, side: 2.4, glow: ['#ffb066', 0.5], glowPower: 8 },
      air: { near: 70, far: 1500, power: 1.15, max: 0.9, mist: { y: -1.8, fall: 2.2, density: 0.0022, patches: 0.8, color: ['#f6d9b8', 0.9] } },
      light: { key: ['#ffc78e', 4.6], fill: ['#b4bfd6', '#8f8a62', 1.05], env: 1.15, bounce: '#8a7a55', minElevation: 17 },
      picture: { exposure: 1.02, saturation: 1.08, vibrance: 0.08, contrast: 1.07, shadows: '#dfe2ec', lights: '#fff1da', bloom: { strength: 0.42, radius: 0.7, threshold: 1.25, sky: 0.2 }, vignette: 0.32, vignetteColor: '#5a4a4a', shafts: { color: '#ffc27c', strength: 0.45 } },
    },
  },
  road: {
    width: 21, curb: 0.25, shoulder: 1.6, bank: 5, bankMax: 0.055, bankLift: true,
    surface: 'asphalt_worn', roadTint: '#8a857d', wet: 0.42, patches: 0.6, cracks: 0.7,
    edge: 'laterite', edgeTint: '#c28a62', edgeTint2: '#7d8a48', edgeBare: [0.25, 0.75, 0.5], edgeSlope: 2.2, edgeDrop: 0.9,
    markings: { side: null, centre: null, wear: 0.85, arrowColor: '#e9e2d2' }, kerb: false, curbLength: 3,
    barrier: ROPE, corners: { boards: { color: '#64322b', arrow: '#fff3df' } }, skirt: { style: 'timber', depth: 1.5 }, ground: (x, z) => (plan.offDeck(x, z) ? -0.3 : null),
    sections: [
      { from: 0.3, to: 0.455, markings: { side: null, centre: { color: '#d9a23a', width: 0.13, dash: 2.4, gap: 5 }, wear: 0.95 } },
      { from: 0.455, to: 0.578, surface: 'planks', roadTint: '#8f6f50', wet: 0, edge: 'planks', edgeTint: '#7d5f43', edgeTint2: '#5d4532', markings: false, barrier: { type: 'logs', color: '#7a5a3c' } },
      { from: 0.61, to: 0.641, barrier: NONE },
      { from: 0.77, to: 0.83, wet: 0.6 },
      { from: 0.834, to: 0.907, barrier: NONE },
    ],
  },
  music: {
    bpm: 132, root: 57, scale: 'major', progression: [0, 3, 4, 0], seed: 77,
    style: { lead: 'triangle', leadVoice: 'bell', drums: 'drive', bass: 'pulse', arpType: 'triangle', arpRate: 1, rhythm: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1] },
  },

  build(ctx) {
    const K = ctx.kit.open(ctx);
    { // three.js already declares `uv` in every shader: a second declaration in the kit's solid material does not compile
      const set = K.mats.set.bind(K.mats);
      K.mats.set = (key, m) => { if (key.startsWith('solid|')) { const f = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('attribute vec4 aSurf; attribute vec2 uv;', 'attribute vec4 aSurf;'); }; } return set(key, m); };
    }
    K.setWind({ dir: [0.6, 0.8], strength: 0.55, gusts: 0.8 });
    const waters = land(K, ctx);
    dust(K, ctx, [[-0.115, 0.452], [0.582, 0.86], [0.858, 0.886]]);
    const L = landmarks(K, ctx, waters);
    planting(K, ctx, L);
    life(K, ctx, waters, course.theme.look.sun.dir);
    ctx.add(ctx.props.startGate(ctx.track, { theme: 'race', pillar: '#f3efe4', accent: '#c8392f', banner: '#264f9c', lights: '#ffffff', text: 'ANGKOR', height: 12.5 }));
  },
};
course.assets = [...KIT_ASSETS, ...groundAssets(...LAYERS.map((l) => l.tex)), ...roadAssets(course), ...worldAssets(course), 'tex/road/laterite_c.webp', ...KHMER_ASSETS, ...FILES];
export default course;
