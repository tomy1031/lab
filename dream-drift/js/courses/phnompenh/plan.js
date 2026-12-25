// courses/phnompenh/plan.js — where everything stands. x = east, −z = north, 1 unit = 1 m. The order of places is the real one
// (docs/cambodia/phnompenh.md §3): palace, National Museum, Wat Ounalom and the quay fronts look east over the promenade to the
// river; the two bridges lie north; Wat Phnom, Norodom Boulevard, the Independence Monument and the park close the lap.
export const POINTS = [
  [45.6, 0, 60], [46, 0, 10], [47, 0, -45], [52, 0, -100], [74, 1.5, -141], [112, 5.0, -159], [152, 7.2, -162], [192, 5.4, -159], // quay, bridge out
  [224, 2.5, -150], [246, 0.5, -142], [270, 0, -139], [296, 0, -151], [308, 0, -180], [296, 0, -209], [270, 0, -221], [246, 0.5, -217], [224, 2.5, -210], // round the garden on the peninsula
  [192, 5.4, -199], [152, 7.2, -196], [112, 5.2, -196], [72, 1.8, -198], [34, 0, -210], [8, 0, -246], [-32, 0, -275], [-74, 0, -264], [-94, 0, -220], // bridge back, Wat Phnom
  [-93, 0, -160], [-84, 0, -90], [-75, 0, -20], [-73, 0, 24], [-87, 0, 58], [-99, 0, 98], [-88, 0, 134], [-54, 0, 149], [-10, 0, 149], [26, 0, 133], [43, 0, 98], // Norodom, the monument, the park
];
export const CITY = -0.35, WATER = -3.1, BED = -7;           // heights: pavement, river, river bed
export const QUAY_X = 74.4;                                  // the parapet at the river's edge
export const AT = {
  chanchhaya: [0, -22], gate: [13, 18], throne: [-20, 18], silver: [-22, 54], shrine: [67.2, -38], museum: [-30, -66], ounalom: [14, -104],
  hotel: [238, -44], watphnom: [-40, -226], clock: [-61.5, -203], yeaypenh: [-121, -188], post: [30, -300], market: [-139, -62], monument: [-60, 106], memorial: [-4, 116], garden: [268, -180],
};
export const PALACE_ROAD = { x: 19.7, w: 7, z0: -84, z1: 90 }; // Sothearos Boulevard: middle, width, from, to
export const HILL = { r: 31, h: 14 };
/** the clock on the south-west slope: a direction, r from the middle of the hill, R its radius, y its middle over the street, tilt */
export const CLOCK = { a: 2.36, r: 27.5, R: 7.2, y: 4.0, tilt: 0.6 };
/** height of the hill of Wat Phnom over the city at x, z from its middle: a flat top, a steady slope, a soft foot; cut where the
 *  stair climbs from the east, built up under the clock */
export function hill(x, z) {
  const r = Math.hypot(x, z), t = Math.min(1, Math.max(0, (HILL.r - r) / (HILL.r - 9))); let h = HILL.h * t * t * (3 - 2 * t);
  if (x > 8 && Math.abs(z) < 3.6) h = Math.min(h, Math.max(0, ((HILL.r - x) / 20.6) * 13.5) - 0.35);
  const c = Math.cos(CLOCK.a), s = Math.sin(CLOCK.a), u = x * c + z * s - CLOCK.r, v = -x * s + z * c; if (Math.hypot(u / Math.cos(CLOCK.tilt), v) < CLOCK.R + 2) h = Math.max(h, CLOCK.y - u * Math.tan(CLOCK.tilt) - 0.9 - Math.max(0, Math.hypot(u / Math.cos(CLOCK.tilt), v) - CLOCK.R) * 2); return Math.max(h, 0);
}
// the shore: land lies inside these outlines
export const WEST = [[-1600, -1600], [75, -1600], [75, 190], [84, 226], [120, 250], [190, 262], [232, 300], [236, 380], [190, 440], [80, 480], [60, 1600], [-1600, 1600]];
export const PENINSULA = [[196, -1600], [195, -260], [195, -110], [199, -72], [208, -40], [224, -16], [246, -8], [270, -18], [292, -46], [318, -92], [356, -150], [420, -260], [520, -480], [640, -900], [700, -1600]];
