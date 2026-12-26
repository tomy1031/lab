// courses/angkor/plan.js — where everything stands. x = east, z = south; the start straight looks due east at the temple.
// Order and sides of the places are those of the real Small Circuit (docs/cambodia/angkor.md, section 3), distances about 1:10.

export const POINTS = [[-176, 0, 0], [-140, 0, 0], [-117, 0, 8], [-107, 0, 30], [-106, 0, 64], [-94, 0, 94], [-64, 0, 107], [-20, 0, 110], [22, 0, 105], [64, 0, 106], [94, 0, 94],
  [106, 0, 64], [108, 0, 0], [106, 0.4, -60], [98, 3.4, -108, 0.9], [76, 6.3, -154, 0.86], [40, 5.5, -192, 0.9], [13, 2.7, -208, 1], [-7, 0.9, -216, 0.33], [-24, 0.2, -221, 0.33], [-46, 0, -226, 1.05], [-78, 0, -229, 1.1], [-140, 0, -222, 1.05],
  [-190, 1.6, -202], [-217, 1, -170, 0.95], [-226.5, 0, -147, 0.33], [-229.5, 0, -128, 0.33], [-233, 0, -108, 0.95], [-236, 0, -84], [-236, 0, -44], [-227, 0, -18], [-206, 0, -1.5]];

export const WATER = -1.5;                       // level of the temple moat and of Srah Srang
export const MOAT = { out: 91, in: 66 };         // half sides of the square of water; the land inside is the temple island
export const TEMPLE = { x: 12, z: 0, s: 1.25 };           // the middle tower
export const GOPURA = { x: -58, z: 0 };          // the western entrance on the island's edge
export const SOUTH_GATE = 0.8495, VICTORY_GATE = 0.6255;  // lap fractions of the two city gates
export const SEH = { rect: [-179, -43, 66, 42] };          // Trapeang Seh, the pond north of the start straight
export const SRAH_SRANG = { rect: [214, 40, 150, 106] };   // the great basin in the east
export const CITY_MOAT = { rect: [-262, -110, 150, 40] };  // moat of Angkor Thom south of its South Gate
export const BAYON = { x: -138, z: -150, s: 1.06 }, BAYON_POOL = { rect: [-126, -195, 62, 15] };
export const RIVER = { path: [[150, -330], [104, -262], [84, -222], [57, -180], [34, -163], [-6, -156], [-50, -142]], width: 13 };
export const TA_KEO = { x: 36, z: -126 }, TA_PROHM = { x: 136, z: -40 };
export const KRAVAN = { f: 0.262, off: 15 };       // beside the road, where the moat turns north
export const BAKHENG = { x: -345, z: -64, r: 95, h: 27 };

/** distance to the edge of a square round the origin: negative inside */
export const square = (half) => (x, z) => Math.max(Math.abs(x), Math.abs(z)) - half;
/** false where the road runs on its timber deck, high over the ground */
export const offDeck = (x, z) => !(x > 34 && x < 112 && z > -200 && z < -96);

export const TERRACE = { z: -252 }, STAIRS = [-54, -84, -114];   // the Elephant Terrace: its wall along x, its three jutting stairs
export const GIANTS = 20;                        // a side
/** the banks of the temple moat. The straight ones lie on the lattice of the terrain mesh (3 m), or its edge would be a saw;
 *  the outer corners are rounded where the road passes. ring: [x, z] all round, west side first */
export function banks(track) {
  const b = track.bounds(), mod = (v) => ((v % 3) + 3) % 3, ox = mod((b.min.x + b.max.x) / 2), oz = mod((b.min.z + b.max.z) / 2), f = (v, o) => o + Math.round((v - o) / 3) * 3;
  const box = (h) => [f(-h, ox), f(h, ox), f(-h, oz), f(h, oz)], out = box(MOAT.out), inn = box(MOAT.in), corner = [[0, 3], [1, 3], [1, 2], [0, 2]];
  const ring = corner.flatMap(([i, j]) => {
    const pts = []; for (let k = 0; k < track.N; k++) { const d = -(track.wallD(k) + GAP), x = track.P[k].x + track.R[k].x * d, z = track.P[k].z + track.R[k].z * d; if (x > out[0] && x < out[1] && z > out[2] && z < out[3] && x > 0 === !!i && z > 0 === (j === 3) && track.P[k].y < 1) pts.push([x, z]); }
    return pts.length ? pts : [[out[i], out[j]]];
  });
  return { out, inn, ring, inner: corner.map(([i, j]) => [inn[i], inn[j]]) };
}
export const GAP = 1.3;                          // grass between the road's edge and the top step
/** distance to the edge of a box [x0, x1, z0, z1]: negative inside */
export const inBox = (b, x, z) => Math.max(b[0] - x, x - b[1], b[2] - z, z - b[3]);
