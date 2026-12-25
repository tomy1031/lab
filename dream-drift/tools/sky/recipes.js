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
  battambang: { // the first cool, dry morning of the year: a wide clear sky, a few small flat clouds low down, thin high threads
    ambient: ['#b4d2f2', 0.66], below: ['#9db0c4', 0.42], haze: 40, hazeLow: 1.7, sigma: 16, silver: 0.9, clear: [16, 1.2],
    fields: [{ base: 1.35, height: 0.34, cell: 3.7, share: 0.17, width: 0.44, lumps: 1.1, sharp: 2.6, seed: 8, near: 5.5, far: 44 }],
    towers: [],
    sheets: [{ height: 9, scale: 8, stretch: 0.24, turn: 32, cover: 0.40, soft: 0.5, strength: 0.42, light: ['#fffaf0', 0.9], away: ['#eef4fa', 0.8], haze: 110 }],
  },
  candy: { // half past four, late in the year: the sun low over the harbour, cream on its side of the clouds, rose and lilac behind
    sun: ['#fff1e4', 1.14], ambient: ['#ffd2e0', 0.62], below: ['#cda2e0', 0.6], haze: 40, hazeLow: 1.4, sigma: 17, silver: 1.0,
    fields: [{ base: 0.9, height: 0.95, cell: 3.1, share: 0.2, width: 0.42, lumps: 0.95, sharp: 2.8, seed: 9, near: 2.0, far: 55 }],
    towers: [
      ...massif(-104, 22, 8.2, 3.6, 2.6, { lumps: 0.85 }), ...massif(-60, 27, 9.8, 4.4, 8.1, { lumps: 0.85 }), ...massif(-8, 22, 6.4, 3.1, 4.9, { lumps: 0.85 }),
      ...massif(58, 26, 8.6, 3.9, 6.2, { lumps: 0.85 }), ...massif(122, 23, 7.0, 3.4, 3.1, { lumps: 0.85 }), ...massif(-168, 25, 9.0, 3.9, 5.5, { lumps: 0.85 }),
    ],
    sheets: [{ height: 8, scale: 8, stretch: 0.34, turn: -35, cover: 0.45, soft: 0.5, strength: 0.4, light: ['#ffe9d8', 0.95], away: ['#ffd2dc', 0.85] }],
  },
  forest: {
    sun: ['#b9d0ff', 0.36], ambient: ['#4a6fb4', 0.12], below: ['#1c2c62', 0.16], haze: 34, hazeLow: 1.4, sigma: 13, silver: 2.2,
    fields: [{ base: 1.1, height: 0.7, cell: 3.6, share: 0.3, width: 0.52, lumps: 1.1, sharp: 1.8, seed: 5, near: 2.5, far: 45 }],
    towers: [...massif(-128, 26, 5.2, 3.4, 2.2), ...massif(-52, 25, 4.6, 3.2, 6.7), ...massif(90, 25, 5.4, 3.4, 4.1)],
    sheets: [{ height: 5, scale: 4.2, stretch: 0.6, turn: 15, cover: 0.4, soft: 0.42, strength: 0.42, cells: 0.75, light: ['#b9d2ff', 0.36], away: ['#5f80c4', 0.2], relief: 0.4, haze: 40 }],
  },
  angkor: {
    // half an hour after sunrise: the wide sky is already blue-grey and cool, thin combed ice catches cream and rose only on the sun's side,
    // flat morning banks with a lit rim low down, two far rain towers
    sunDir: [0.985, 0.13, 0.02], sun: ['#ffd2a0', 1.0], ambient: ['#a9bcdc', 0.55], below: ['#8492b2', 0.42], haze: 60, hazeLow: 1.3, sigma: 15, silver: 1.25, clear: [22, 1.6],
    fields: [{ base: 1.3, height: 0.42, cell: 3.4, share: 0.16, width: 0.5, lumps: 1.15, sharp: 2.4, seed: 14, near: 5, far: 55 }],
    towers: [...massif(170, 32, 7.0, 3.6, 2.2), ...massif(110, 32, 5.0, 3.2, 3.3), ...massif(-118, 32, 6.4, 3.4, 5.1), ...massif(-56, 38, 4.8, 3.4, 7.9)],
    sheets: [
      { height: 5, scale: 3.6, stretch: 0.34, turn: 68, cover: 0.40, soft: 0.42, strength: 0.62, cells: 0.8, light: ['#ffd9ae', 1.05], away: ['#cbc6dc', 0.66], relief: 0.7, haze: 60 },
      { height: 9, scale: 9, stretch: 0.22, turn: 82, cover: 0.38, soft: 0.5, strength: 0.42, light: ['#ffe2bd', 0.95], away: ['#d5d2e6', 0.7], haze: 130 },
    ],
  },
  phnompenh: { // a dry cool-season evening: few flat broken clouds, cream on the sun side, grey-blue below, thin combed ice high up
    sunDir: [-0.915, 0.215, 0.34], sun: ['#ffe6c0', 1.0], ambient: ['#b8cfe8', 0.55], below: ['#93a3bd', 0.44], haze: 55, hazeLow: 1.4, sigma: 17, silver: 1.0, clear: [16, 1.2],
    fields: [
      { base: 1.25, height: 0.5, cell: 2.9, share: 0.3, width: 0.52, lumps: 1.15, sharp: 2.6, seed: 29, near: 3.6, far: 60 },
      { base: 1.6, height: 0.3, cell: 1.5, share: 0.16, width: 0.5, lumps: 1.2, sharp: 2.4, seed: 71, near: 3, far: 45 },
    ],
    towers: [...massif(100, 26, 4.6, 3.0, 2.2), ...massif(52, 30, 3.8, 2.8, 6.1)],
    sheets: [
      { height: 9, scale: 8, stretch: 0.22, turn: 24, cover: 0.42, soft: 0.5, strength: 0.42, light: ['#fff0d2', 0.95], away: ['#eef0f2', 0.85] },
    ],
  },
  bokor: {
    sunDir: [0.08, 0.62, 0.92], eye: 1.08, sun: ['#fff0d6', 0.82], ambient: ['#9cc2ee', 0.4], below: ['#7f9fc8', 0.42], haze: 40, hazeLow: 1.2, sigma: 26, silver: 0.7, maxDist: 110, crease: 0.6,
    fields: [
      { base: 0.26, height: 0.5, cell: 1.7, share: 0.95, width: 0.66, lumps: 1.25, sharp: 2.6, seed: 4, near: 0.2, far: 110 }, // the sea of clouds
      { base: 2.3, height: 0.5, cell: 3.8, share: 0.2, width: 0.46, lumps: 1.1, sharp: 2.8, seed: 17, near: 3, far: 60 },
    ],
    towers: [...massif(96, 30, 5.8, 3.4, 2.4, { base: 0.5 }), ...massif(38, 34, 7.4, 4.0, 3.9, { base: 0.5 }), ...massif(150, 34, 5.4, 3.6, 5.8, { base: 0.5 }), ...massif(-70, 32, 5.2, 3.4, 7.1, { base: 0.5 })],
    sheets: [{ height: 9.5, scale: 9, stretch: 0.28, turn: -20, cover: 0.42, soft: 0.5, strength: 0.24, light: ['#ffffff', 0.9] }],
  },
  galaxy: {
    ambient: '#000000', below: '#000000',
    space: { a: ['#4a35d0', 0.62], b: ['#118fd0', 0.62], c: ['#e8407c', 0.95], hot: ['#ffc98a', 1.3], band: [0.32, 0.86, 0.4, 0.26] },
  },
};
