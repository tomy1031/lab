// courses/forest/plan.js — where everything lies. -z = north, where the moon stands behind the thousand-year tree.
// One lap: the root village (start) → under a root of the great tree → the pond of light → past the falls and up → through the
// fallen hollow trunk, out of its mouth in the air → down the mushroom grove → home.
export const POINTS = [[0, 2, 150], [0, 2, 90], [2, 2, 40], [22, 1.7, -2], [64, 1, -20], [112, 0.6, -24], [150, 0.6, -52], [161, 0.6, -100], [160, 0.6, -152], [136, 1.4, -198], [88, 4.2, -220], [34, 8, -230], [-26, 11.2, -234], [-86, 13.2, -230], [-130, 13.8, -204], [-138, 13.8, -164], [-114, 10.8, -116], [-108, 8.8, -76, 1.1], [-130, 7, -36, 1.12], [-146, 5.6, 6, 1.1], [-128, 4.4, 48, 1.12], [-102, 3.4, 84], [-104, 2.6, 126], [-122, 2, 164], [-106, 2, 204], [-62, 2, 226], [-20, 2, 214], [-2, 2, 186]];

export const TREE = { x: 0, z: -72, r: 15, y: 3.2 };                       // the thousand-year tree
export const FALLS = { x: 172, z: -232, top: 25, w: 22, s: 1.3 };                  // white water dead ahead at the end of the pond
export const POND = { level: -0.85, poly: [[80, -112], [84, -74], [92, -48], [106, -8], [140, 8], [190, 4], [232, -34], [252, -96], [244, -160], [222, -206], [206, -246], [140, -246], [130, -200], [116, -176], [92, -148]] };
export const LAP = { village: [0.905, 0.112], arch: 0.146, pond: [0.182, 0.327], climb: [0.327, 0.45], log: [0.452, 0.572], jump: 0.5835, grove: [0.6, 0.86] }; // lap fractions

export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const within = (f, [a, b]) => (a < b ? f >= a && f <= b : f >= a || f <= b);
/** nothing tall may stand between the start straight and the great tree */
export const sight = (x, z) => z < 120 && z > TREE.z - 10 && Math.abs(x) < 10 + (190 - z) * 0.17;
/** colours of the night: moon teal, violet, moss, lantern amber, one accent of pink */
export const C = { moon: '#7fe9e2', teal: '#2fb7b8', violet: '#8a62e8', moss: '#4f9a5a', amber: '#ffb347', pink: '#ff8fc4' };
/** leaves under the moon */
export const PAL = {
  wood: { leaf: ['#14404e', '#2b7a70', '#8fdcb0'], bark: '#6a5d78', glow: 0.10 },
  dark: { leaf: ['#1a3560', '#2f5c86', '#7fc4cc'], bark: '#4d4a70', glow: 0.10 },
  violet: { leaf: ['#36286e', '#6a4cba', '#b9a0f4'], bark: '#54467a', glow: 0.14 },
  fern: { leaf: ['#17503f', '#36976a', '#a6f0b0'], bark: '#4b4460', glow: 0.18 },
  glow: { leaf: ['#125a68', '#25a6a4', '#a4fff0'], bark: '#3d3a66', glow: 0.55 },
};
