// courses/angkorneon.js — CAMBODIA, the finale 「アンコール ネオンナイト」
// The Small Circuit of Angkor once more, on a night in the year 2099. The stones are as old as ever; light runs along their edges, a
// city glows on the horizon, a naga of light circles the moat, and the great faces have opened their eyes: beams sweep the road.
// The lap, the ground and the monuments are those of courses/angkor.js. What only the night has: angkor/neon.
import dawn from './angkor.js';
import { roadAssets } from '../track/road/index.js';
import { worldAssets } from '../track/world.js';
import { land } from './angkor/land.js';
import { landmarks } from './angkor/landmarks.js';
import { planting } from './angkor/planting.js';
import * as P from './angkor/plan.js';
import { gaze } from './angkor/neon/gaze.js';
import { skyline, traffic, lotus, crown, naga, smile } from './angkor/neon/city.js';
import { night } from './angkor/neon/night.js';

const MOON = [0.9720, 0.2350, 0.0];
const lines = (side, centre) => ({ side: { color: side, width: 0.2, inset: 0.45, glow: 2.3 }, centre: { color: centre, width: 0.13, dash: 3, gap: 3.4, glow: 1.7 }, wear: 0 });
const GLASS = (color, glow) => ({ type: 'glass', color, glow }), NAGA = { type: 'naga', color: '#6d6488', glow: '#39f0ff' }, NONE = { type: 'none' };

const course = {
  id: 'angkorneon',
  name: 'アンコール ネオンナイト',
  nameEn: 'Angkor Neon Night',
  tagline: '未来の 夜の アンコール。石の 顔が 目を ひらいたら、ビームを よけて 走ろう',
  seed: 51,
  points: dawn.points, itemRows: dawn.itemRows, flight: dawn.flight, jumps: dawn.jumps,
  boosts: [{ at: 0.035, d: 0 }, { at: 0.165, d: 0.35 }, { at: 0.495, d: -0.3 }, { at: 0.778, d: -0.35 }, { at: 0.88, d: 0 }],
  theme: {
    dust: '#8a7bd8', mapColor: '#ff4fc0',
    look: {
      sun: { dir: MOON, color: ['#ff9ad8', 1], size: 8.2, disc: 1.35, halo: [0.4, 70], moon: 1 },
      sky: { zenith: '#08062a', mid: '#150e4c', horizon: '#3d1f80', horizonSun: '#a62c86', ground: '#1a1244', rise: 4.4, top: 0.8, side: 2.6, glow: ['#ff4fb0', 0.2], glowPower: 12 },
      stars: 1.3, aurora: { amount: 0.55, low: '#19d8ff', high: '#c03cff' },
      air: { near: 60, far: 1100, power: 1.1, max: 0.8, mist: { y: -1.4, fall: 3, density: 0.004, patches: 0.8, color: ['#5a3cc0', 0.8] } },
      light: { key: ['#c9b4ff', 2.7], fill: ['#7a78ff', '#5a2a78', 1.5], env: 1.25, bounce: '#3a2a6a', minElevation: 30 },
      picture: { exposure: 1.14, saturation: 1.12, vibrance: 0.1, contrast: 1.08, shadows: '#cfc8ff', lights: '#fff2fb', bloom: { strength: 0.7, radius: 0.72, threshold: 1.0, sky: 0.2 }, vignette: 0.42, vignetteColor: '#1a0f4a', shafts: { color: '#ff7ac8', strength: 0.16 } },
    },
  },
  road: {
    ...dawn.road, surface: 'asphalt_new', roadTint: '#3c3a58', wet: 0.55, patches: 0, cracks: 0,
    edge: 'stone', edgeTint: '#5a5478', edgeTint2: '#4a4468', edgeBare: undefined, markings: lines('#39f0ff', '#ff3cc8'), kerb: { type: 'neon' }, curbColors: ['#ff3cc8', '#39f0ff'],
    barrier: NAGA, corners: { boards: { color: '#1c1040', arrow: '#ff4fc0', glow: 1.8 } }, skirt: { style: 'tech' },
    sections: [
      { from: 0.24, to: 0.455, barrier: GLASS('#3a7ad8', '#39f0ff') },
      { from: 0.455, to: 0.578, surface: 'glass', roadTint: '#2a2470', tile: 20, edge: 'glass', edgeTint: '#4a3794', edgeTint2: '#33246e', markings: lines('#d59bff', '#39f0ff'), barrier: GLASS('#a58aff', '#d59bff') },
      { from: 0.578, to: 0.61, barrier: GLASS('#ff5ac0', '#ff5ac0'), markings: lines('#ff5ac0', '#ffd36b') }, { from: 0.61, to: 0.641, barrier: NONE, markings: lines('#ff5ac0', '#ffd36b') },
      { from: 0.641, to: 0.75, barrier: GLASS('#8a5aff', '#b46bff'), markings: lines('#b46bff', '#ffd36b') }, { from: 0.75, to: 0.834, wet: 0.7, barrier: GLASS('#3a7ad8', '#39f0ff') },
      { from: 0.834, to: 0.907, barrier: NONE },
    ],
  },
  music: { bpm: 144, root: 57, scale: 'minor', progression: [0, 5, 3, 4], seed: 99, style: { lead: 'sawtooth', drums: 'drive', bass: 'pulse', arpType: 'square', arpRate: 1, rhythm: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1] } },

  build(ctx) {
    const K = ctx.kit.open(ctx); K.neon = {};
    K.setWind({ dir: [0.6, 0.8], strength: 0.45, gusts: 0.6 });
    const waters = land(K, ctx), L = landmarks(K, ctx, waters);
    planting(K, ctx, L); night(K, ctx, waters, MOON);
    skyline(K); traffic(K); naga(K); lotus(K, { x: 192, y: 13, z: 40, r: 13 });
    const T = P.TEMPLE, top = (x, z, y, r) => ({ x: T.x + x, y, z, r }); crown(K, [top(0, 0, 47, 3.2), top(-13, -13, 34, 1.6), top(-13, 13, 34, 1.6), top(13, -13, 34, 1.6), top(13, 13, 34, 1.6)]);
    const near = (o, m) => (f) => Math.hypot(f.x - o.x, f.z - o.z) < m, bayon = near(P.BAYON, 45); // whose eyes: Ta Prohm's gate, the two city gates, the Bayon, the great smile of light
    const great = smile(K, { x: -268, y: 74, z: -236, ry: Math.PI / 2, s: 35 });
    gaze(K, ctx, [...L.faces, great], [{ f: 0.389, len: 7, want: near({ x: 132, z: -25 }, 5) }, { f: 0.604, len: 7, want: near(L.V, 12) }, { f: 0.657, len: 11, want: bayon }, { f: 0.695, len: 10, want: (f) => f.holo }, { f: 0.733, len: 9, want: bayon }, { f: 0.826, len: 7, want: near(L.S, 12) }]);
    ctx.add(ctx.props.startGate(ctx.track, { theme: 'race', pillar: '#241a52', accent: '#ff3cc8', banner: '#160c3a', lights: '#39f0ff', text: 'NEON ANGKOR', height: 12.5, glowK: 2.6 }));
  },
};
course.assets = [...dawn.assets.filter((f) => f !== 'tex/road/laterite_c.webp'), ...roadAssets(course), ...worldAssets(course)].filter((f, i, l) => l.indexOf(f) === i);
export default course;
