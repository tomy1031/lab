// courses/phnompenh.js — CAMBODIA 2 「プノンペン・リバーサイド」
// The capital on a cool-season evening: along the quay past the Royal Palace, over the river on the old bridge of Chroy Changvar,
// round a garden on the peninsula and back on the new bridge, round the hill of Wat Phnom, down Norodom Boulevard and round the
// Independence Monument. docs/cambodia/phnompenh.md is the reference; phnompenh/plan.js holds every place.
import * as THREE from 'three';
import { KIT_ASSETS, groundAssets } from '../track/kit/index.js';
import './phnompenh/barriers.js';
import { CITY, POINTS } from './phnompenh/plan.js';
import { avenue, banks, land, pave, quayEdge, quayGrass, shore, walk } from './phnompenh/land.js';
import { bridges } from './phnompenh/bridges.js';
import { FILES, landmarks } from './phnompenh/landmarks.js';
import { island, museumCourt, ounalomCourt, palaceCourt, postSquare } from './phnompenh/squares.js';
import { palaceLawn, promenade, river, shrine } from './phnompenh/riverside.js';
import { at as beside, clock, garden, hillPark, marketFront, nightMarket, streets } from './phnompenh/streets.js';
import { everyday, signs } from './phnompenh/people.js';
import { birds, halos, pigeons, smoke } from './phnompenh/life.js';
import { lampHeads } from './phnompenh/props.js';
import * as khmer from './khmer.js';

const WHITE = '#efeee8', YELLOW = '#e5a92a';
const street = { side: { color: WHITE, width: 0.16, inset: 0.5 }, centre: { color: YELLOW, width: 0.14, dash: 0, double: 0.16 }, lanes: { color: WHITE, width: 0.13, dash: 2.5, gap: 4, at: 0.5 }, wear: 0.75 };
const bridge = { ...street, centre: { color: WHITE, width: 0.15, dash: 3, gap: 4.5 } };
const PLINTH = { type: 'painted', colors: ['#f0eee6', '#d9d5ca'], length: 2 }, BLACK = { type: 'painted', colors: ['#e3b32c', '#26262a'], length: 1.6 };

export default {
  id: 'phnompenh',
  name: 'プノンペン・リバーサイド',
  nameEn: 'Phnom Penh Riverside',
  tagline: '夕方の 川風の 中を、王宮から 橋を わたり、丘の 寺と 独立記念塔を めぐる 都の コース',
  seed: 61,
  points: POINTS,
  assets: [...khmer.KHMER_ASSETS, ...KIT_ASSETS, ...groundAssets('dirt', 'grass', 'rock', 'litter'), 'tex/road/pavement_c.webp', 'tex/road/pavement_n.webp', 'tex/road/slabs_c.webp', 'tex/road/slabs_n.webp', 'tex/road/asphalt_c.webp', 'tex/road/asphalt_n.webp', 'tex/road/grass_c.webp', 'tex/road/grass_n.webp', ...FILES],
  itemRows: [0.085, 0.3, 0.545, 0.77],
  boosts: [{ at: 0.03, d: -0.3 }, { at: 0.385, d: 0.3 }, { at: 0.71, d: 0 }],
  jumps: [{ at: 0.506 }],
  flight: { from: 0.93, to: 1.1, h: [30, 9], side: [10, -4] },
  theme: { dust: '#c8b49a', mapColor: '#ff9d3a',
    look: { // about 16:50 in the cool season: blue overhead, a thin peach band by the sun, a strong cool sky for the fronts that face east
      sun: { dir: [-0.915, 0.215, 0.34], color: ['#ffe2ac', 1], size: 1.5, disc: 9, halo: [0.8, 150] },
      sky: { zenith: '#4c86c6', mid: '#a9c8de', horizon: '#ead9c0', horizonSun: '#ffcf8c', ground: '#c9b79c', rise: 5.2, top: 0.85, side: 2.6, glow: ['#ffc37a', 0.42], glowPower: 9 },
      clouds: { gain: 1.2, drift: 0.7, tint: '#f4f6e8' },
      air: { near: 80, far: 1250, power: 1.2, max: 0.82 },
      light: { key: ['#ffdcab', 4.0], fill: ['#c4d8f2', '#cdb08c', 1.0], env: 1.15, bounce: '#b39a7a', minElevation: 24 },
      picture: { exposure: 1.0, saturation: 1.08, vibrance: 0.1, contrast: 1.06, shadows: '#e6ebf4', lights: '#fff6e6' },
    } },
  road: {
    width: 17, curb: 0.9, shoulder: 5, bankMax: 0.055, bankLift: true,
    surface: 'asphalt', roadTint: '#6a6c6e', edge: 'pavement', edgeTint: '#a59d92', edgeTint2: '#857b6e', markings: street,
    kerb: PLINTH, barrier: { left: 'pp_kerb', right: 'pp_kerb' }, corners: { barrier: 'pp_plastic', boards: { color: '#c62a2a', arrow: '#ffffff' } },
    skirt: { style: 'beam', color: '#aaa392' }, ground: (x, z) => (shore(x, z) > 1 ? null : CITY),
    sections: [
      { from: 0.955, to: 0.075, barrier: { left: 'pp_posts', right: 'pp_kerb' } },                                      // palace | promenade
      { from: 0.075, to: 0.125, kerb: BLACK },                                                                          // the quay shophouses
      { from: 0.125, to: 0.255, surface: 'asphalt_worn', roadTint: '#74736f', edge: 'concrete', edgeTint: '#a19a8c', markings: bridge, barrier: 'pp_rail', corners: { barrier: null, boards: false } },
      { from: 0.255, to: 0.372, barrier: { left: 'pp_kerb', right: 'pp_kerb' } },                                       // the garden roundabout
      { from: 0.372, to: 0.492, surface: 'asphalt_new', roadTint: '#5f6164', edge: 'concrete', edgeTint: '#b3b4b0', markings: bridge, barrier: 'pp_ring', corners: { barrier: null, boards: false } },
      { from: 0.645, to: 0.83, barrier: 'pp_fence' },                                                                   // Norodom
      { from: 0.83, to: 0.925, kerb: BLACK },                                                                           // round the monument
    ],
  },
  music: {
    bpm: 138, root: 62, scale: 'mixolydian', progression: [0, 4, 6, 3], seed: 31,
    style: { lead: 'square', leadVoice: 'bell', drums: 'pop', bass: 'walk', arpType: 'triangle', swing: 0.08, rhythm: [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0] },
  },

  build(ctx) {
    const { track, props, add } = ctx, K = ctx.kit.open(ctx), at = (f) => Math.round(f * track.N), by = (f, side, off) => beside(K, f, side, off);
    land(K);
    bridges(K, { a: [at(0.128), at(0.25)], b: [at(0.376), at(0.49)] });
    quayEdge(K, -118, 178);
    walk(K, { from: 0.965, to: 0.115, fromX: quayGrass, untilX: 74.4 }); avenue(K); banks(K);
    pave(K, [{ rect: [14.6, 3, 3.2, 174] }], { tint: '#cdb071', gloss: 0.45 }); // the glossy yellow pavers at the foot of the palace wall
    landmarks(K); streets(K); hillPark(K); clock(K); marketFront(K); garden(K); nightMarket(K);
    island(K); museumCourt(K); ounalomCourt(K); postSquare(K, by); palaceCourt(K);
    promenade(K); palaceLawn(K); shrine(K); river(K);
    everyday(K); signs(K); pigeons(K, [26.8, -24], { r: [3.4, 26] }); birds(K);
    smoke(K, [by(0.4905, -1, 7), by(0.4975, -1, 7), by(0.5015, -1, 7.4), by(0.114, -1, 3.2), by(0.683, 1, 2.4), by(0.6, 1, 3.2), by(0.306, 1, 3.6), by(0.743, 1, 5)]);
    halos(K, lampHeads(K));
    if (K.q0.name === 'mid') khmer.stage(ctx).mesh.castShadow = false; // their soft patches on the ground do
    const gate = props.startGate(track, { pillar: '#d9a441', accent: '#d9a441', banner: '#1d5a3b', lights: '#ffe08a', text: 'PHNOM PENH' }), join = gate.add; // the name in Khmer and Latin on the green beam, like the arches of the New Year
    gate.add = function (o) { return o.name === 'letters' ? gate : join.call(gate, o); }; gate.children.filter((o) => o.name === 'letters').forEach((o) => gate.remove(o));
    const name = new THREE.MeshStandardMaterial({ map: khmer.boardTexture({ style: 'ppArch', km: 'phnompenh', w: 15, h: 1.86, ppm: 120 }), roughness: 0.5 });
    for (const f of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.86), name); m.position.set(0, 8.45, f * 0.53); m.rotation.y = f > 0 ? 0 : Math.PI; gate.add(m); }
    gate.traverse((o) => { o.castShadow = false; }); // its many parts would be drawn twice: a few plain blocks throw the same shadow
    const shade = new ctx.kit.Shape(), W = track.wallD(0) + 1.4; for (const k of [-1, 1]) shade.box(1.7, 9.5, 1.7, { at: [k * W, 4.7, 0], bevel: 0 }).box(3.4, 1.6, 2.6, { at: [k * W, 10.2, 0], bevel: 0 }); shade.box(W * 2, 2.3, 1.1, { at: [0, 8.45, 0], bevel: 0 }).box(8, 2, 1.4, { at: [0, 10.4, 0], bevel: 0 });
    const caster = new THREE.Mesh(shade.geometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); caster.castShadow = true; caster.name = 'pp-gate-shade'; gate.add(caster);
    add(gate);
  },
};
