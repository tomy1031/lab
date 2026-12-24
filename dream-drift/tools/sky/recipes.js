// tools/sky/recipes.js — what is in the sky of each course. Kilometres; azimuth in degrees from +x towards +z.
//
// sunDir, sun (light on the clouds; default: the course's own), ambient (light from the sky), below (shadow side, light from the ground)
// eye: height of the viewer · haze: distance at which clouds have mostly melted into the air (hazeLow: extra near the horizon)
// sigma: how solid the clouds are · silver: how bright edges get in front of the sun
// fields: many heaped clouds — base, height, cell (spacing), share (0..1 how many), width (of a cell), lumps, sharp, seed, near / far
// towers: single big clouds — az, dist, base, height, radius, lumps, lean, seed
// sheets: thin high layers — height, scale, stretch, turn, cover, soft, strength, cells (0 = threads, 1 = little lumps),
//         light (towards the sun), away (on the other side), relief (lumps lit from the side)
// clear: [half width in degrees, strength] a gap in the clouds in front of the sun · crease: how dark the folds are
// space: a painted universe instead of clouds — a, b, c, hot (colours of the gas), band (normal and width of the milky way)

// one mass made of several towers: the big one in the middle, smaller ones round its foot
const massif = (az, dist, height, radius, seed, o = {}) => [
  { az, dist, height, radius, seed, ...o },
  { az: az - (57 * radius * 1.05) / dist, dist: dist + 0.6, height: height * 0.62, radius: radius * 0.8, seed: seed + 11, ...o },
  { az: az + (57 * radius * 1.2) / dist, dist: dist - 0.8, height: height * 0.44, radius: radius * 0.78, seed: seed + 23, ...o },
];

export const RECIPES = {
  battambang: {
    ambient: ['#a9cdf5', 0.62], below: ['#86a2c2', 0.38], haze: 66, hazeLow: 1.5, sigma: 24, silver: 0.8,
    fields: [{ base: 1.0, height: 0.75, cell: 2.9, share: 0.34, width: 0.46, lumps: 1.05, sharp: 3.2, seed: 3, near: 2.2, far: 60 }],
    towers: [
      ...massif(-16, 21, 8.4, 3.1, 1.3), ...massif(24, 30, 12.2, 4.6, 2.1), ...massif(74, 24, 7.6, 3.2, 3.7),
      ...massif(128, 23, 9.8, 3.6, 4.4), ...massif(-168, 27, 9.4, 3.9, 5.2), ...massif(-98, 26, 10.4, 3.9, 7.7),
    ],
    sheets: [{ height: 9, scale: 9, stretch: 0.3, turn: 25, cover: 0.42, soft: 0.5, strength: 0.35, light: ['#ffffff', 0.85] }],
  },
  candy: {
    sun: ['#fff1e2', 1.0], ambient: ['#ffdcf0', 0.66], below: ['#dcb0ea', 0.52], haze: 46, hazeLow: 1.5, sigma: 17, silver: 0.8,
    fields: [{ base: 0.9, height: 0.95, cell: 3.1, share: 0.24, width: 0.42, lumps: 0.95, sharp: 2.8, seed: 9, near: 2.0, far: 55 }],
    towers: [
      ...massif(-104, 22, 7.8, 3.5, 2.6, { lumps: 0.85 }), ...massif(-60, 27, 9.8, 4.4, 8.1, { lumps: 0.85 }), ...massif(-8, 22, 6.4, 3.1, 4.9, { lumps: 0.85 }),
      ...massif(58, 26, 8.6, 3.9, 6.2, { lumps: 0.85 }), ...massif(122, 23, 7.0, 3.4, 3.1, { lumps: 0.85 }), ...massif(-168, 25, 9.0, 3.9, 5.5, { lumps: 0.85 }),
    ],
    sheets: [{ height: 8, scale: 8, stretch: 0.34, turn: -35, cover: 0.45, soft: 0.5, strength: 0.4, light: ['#fff2f6', 0.9], away: ['#ffd8ec', 0.85] }],
  },
  forest: {
    sun: ['#b9d0ff', 0.36], ambient: ['#4a6fb4', 0.12], below: ['#1c2c62', 0.16], haze: 34, hazeLow: 1.4, sigma: 13, silver: 2.2,
    fields: [{ base: 1.1, height: 0.7, cell: 3.6, share: 0.3, width: 0.52, lumps: 1.1, sharp: 1.8, seed: 5, near: 2.5, far: 45 }],
    towers: [...massif(-128, 26, 5.2, 3.4, 2.2), ...massif(-52, 25, 4.6, 3.2, 6.7), ...massif(90, 25, 5.4, 3.4, 4.1)],
    sheets: [{ height: 5, scale: 4.2, stretch: 0.6, turn: 15, cover: 0.4, soft: 0.42, strength: 0.42, cells: 0.75, light: ['#b9d2ff', 0.36], away: ['#5f80c4', 0.2], relief: 0.4, haze: 40 }],
  },
  angkor: {
    // clouds are lit by a sun on the very horizon: gold below it, pink on the far side
    sunDir: [0.975, 0.06, -0.19], sun: ['#ffb070', 1.0], ambient: ['#a3a9c8', 0.46], below: ['#7a7294', 0.36], haze: 62, hazeLow: 1.3, sigma: 15, silver: 1.2, clear: [20, 1.4],
    fields: [{ base: 1.3, height: 0.5, cell: 3.6, share: 0.2, width: 0.52, lumps: 1.15, sharp: 2.4, seed: 14, near: 4, far: 55 }],
    towers: [...massif(170, 30, 8.2, 4.0, 2.2), ...massif(110, 30, 5.8, 3.4, 3.3), ...massif(-118, 30, 7.0, 3.6, 5.1), ...massif(44, 34, 5.2, 3.4, 6.1), ...massif(-56, 36, 5.6, 3.6, 7.9)],
    sheets: [
      { height: 3.6, scale: 3.3, stretch: 0.42, turn: 68, cover: 0.485, soft: 0.34, strength: 0.86, cells: 0.72, light: ['#ffa65a', 1.12], away: ['#eeb09c', 0.72], relief: 0.75, haze: 60 },
      { height: 9, scale: 9, stretch: 0.26, turn: 82, cover: 0.47, soft: 0.45, strength: 0.6, light: ['#ffc890', 1.0], away: ['#f6c2ae', 0.8], haze: 130 },
    ],
  },
  phnompenh: {
    sunDir: [-0.94, 0.15, 0.29], sun: ['#ffc284', 1.0], ambient: ['#a8b6de', 0.5], below: ['#80789c', 0.38], haze: 60, hazeLow: 1.5, sigma: 19, silver: 1.2, clear: [14, 1.2],
    fields: [{ base: 1.1, height: 0.75, cell: 3.3, share: 0.32, width: 0.5, lumps: 1.1, sharp: 2.8, seed: 21, near: 2.4, far: 55 }],
    towers: [
      ...massif(-88, 26, 9.4, 3.9, 1.9), ...massif(-30, 28, 8.4, 3.8, 3.4), ...massif(20, 25, 7.0, 3.4, 4.2),
      ...massif(84, 27, 9.8, 4.1, 5.6), ...massif(136, 30, 7.0, 3.8, 6.6), ...massif(-146, 30, 7.4, 3.8, 8.3),
    ],
    sheets: [
      { height: 5, scale: 4.4, stretch: 0.36, turn: 30, cover: 0.44, soft: 0.36, strength: 0.7, cells: 0.55, light: ['#ffb25e', 1.05], away: ['#f0b4a8', 0.7], relief: 0.6, haze: 70 },
      { height: 9, scale: 10, stretch: 0.26, turn: 12, cover: 0.45, soft: 0.5, strength: 0.5, light: ['#ffd49c', 0.95], away: ['#f6cfc4', 0.8] },
    ],
  },
  bokor: {
    eye: 1.08, sun: ['#fff0d6', 0.82], ambient: ['#9cc2ee', 0.4], below: ['#7f9fc8', 0.42], haze: 40, hazeLow: 1.2, sigma: 26, silver: 0.7, maxDist: 110, crease: 0.6,
    fields: [
      { base: 0.26, height: 0.5, cell: 1.7, share: 0.95, width: 0.66, lumps: 1.25, sharp: 2.6, seed: 4, near: 0.2, far: 110 }, // the sea of clouds
      { base: 2.3, height: 0.5, cell: 3.8, share: 0.2, width: 0.46, lumps: 1.1, sharp: 2.8, seed: 17, near: 3, far: 60 },
    ],
    towers: [...massif(96, 30, 5.8, 3.4, 2.4, { base: 0.5 }), ...massif(38, 34, 7.4, 4.0, 3.9, { base: 0.5 }), ...massif(150, 34, 5.4, 3.6, 5.8, { base: 0.5 }), ...massif(-70, 32, 5.2, 3.4, 7.1, { base: 0.5 })],
    sheets: [{ height: 9.5, scale: 9, stretch: 0.28, turn: -20, cover: 0.46, soft: 0.5, strength: 0.45, light: ['#ffffff', 0.9] }],
  },
  galaxy: {
    ambient: '#000000', below: '#000000',
    space: { a: ['#4a35d0', 0.62], b: ['#118fd0', 0.62], c: ['#e8407c', 0.95], hot: ['#ffc98a', 1.3], band: [0.32, 0.86, 0.4, 0.26] },
  },
};
