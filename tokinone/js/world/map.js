// 島の かたち：高さ・道・川。もとは 一つの 島で、時代ごとに 地形が かわる（shapeEra）
import { clamp, lerp, smooth, fbm, noise, segDist } from '../core/util.js';
export const HALF = 448, STEP = 2, N = HALF * 2 / STEP + 1;
export const P = { village: [-150, 165], home: [-172, 186], hill: [-62, 82], castle: [178, -52], town: [150, 0], tower: [6, -268], cottage: [6, -240], forest: [-205, -90], bridge: [31, 44], pier: [128, 262], cave: [-118, -232], lake: [36, -92], gateC: [120, 36], gateT: [-22, -196], bell: [-60, 87], tree: [-71, 73], ring: [-50, 74], port: [128, 246], light: [206, 284], rock: [262, 378], fort: [146, -214], hollow: [-258, -150] };
export const CASTLE_RY = Math.atan2(-28, 60);
export const RIVER = [[46, -172, 30], [42, -140, 19], [36, -96, 13], [16, -46, 9.5], [30, 14, 6.4], [32, 60, 4.2], [6, 122, 2.2], [26, 190, .8], [54, 262, -.4], [40, 330, -1]];
export const ROADS = [
  [[-172, 178], [-150, 165], [-128, 150], [-104, 128], [-92, 108], [-74, 96], [-62, 86]],            // 村 → 鐘の丘
  [[-104, 128], [-60, 126], [-18, 92], [6, 56], [31, 44], [58, 40], [92, 38], [120, 30], [150, 8], [163, -19], [176, -47]],  // 丘の下 → 橋 → 城
  [[92, 38], [88, 0], [76, -52], [84, -110], [78, -170], [40, -206], [6, -232]],                      // 城下 → 時の塔
  [[-60, 126], [-110, 60], [-150, 0], [-190, -60], [-170, -130], [-118, -180], [-60, -196], [-22, -200], [6, -232]],  // 森まわり
  [[120, 30], [136, 90], [140, 160], [130, 226], [128, 258]],                                        // 港
  [[130, 226], [160, 238], [186, 258], [203, 279]],                                                   // 港 → 灯台
  [[84, -110], [108, -150], [132, -186], [146, -206]],                                                // 北の 砦
  [[-190, -60], [-222, -92], [-246, -126], [-255, -143]],                                             // 深い 森
  [[-62, 82], [-72, 40], [-66, -10], [-48, -70], [-40, -130], [-22, -198], [6, -232]],                         // 丘 → 時の塔（まっすぐ）
];
// [x, z, 平らにする半径, ぼかし, 高さ]
/** 六十年前の 鐘守の 小屋（丘の 西の 中ほど） */
export const HUT = [-93, 76];
const FLAT = [[...P.village, 54, 24, 9.5], [...P.hill, 15, 34, 33], [...HUT, 8.5, 9, 28.2], [150, 8, 30, 26, 17], [...P.castle, 58, 30, 22], [6, -262, 34, 50, 66], [...P.forest, 20, 30, 17], [...P.port, 24, 22, 2.2], [...P.light, 10, 20, 8.5], [...P.fort, 21, 30, 46], [...P.hollow, 14, 20, 21], [120, 36, 12, 16, 12.5], [-22, -198, 12, 26, 51], [-118, -228, 14, 22, 33]];
const near = (pts, x, z) => { let d = 1e9, h = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], [q, t] = segDist(x, z, a[0], a[1], b[0], b[1]); if (q < d) { d = q; h = lerp(a[2] ?? 0, b[2] ?? 0, t); } } return [d, h]; };
export const riverAt = (x, z) => { const r = near(RIVER, x, z), l = Math.hypot(x - 36, z + 92) - 22; return l < r[0] ? [l, 13] : r; }; const rawRiver = (x, z) => near(RIVER, x, z);
export const roadDist = (x, z) => { let d = 1e9; for (const r of ROADS) d = Math.min(d, near(r, x, z)[0]); return d; };
function raw(x, z) {
  const r = Math.hypot(x * 1.0, z * .98), a = Math.atan2(z, x), edge = 372 + 34 * Math.sin(a * 3 + 1) + 22 * Math.sin(a * 5 + 2.3) + 26 * (fbm(x * .012 + 9, z * .012, 3) - .5) * 2; const isl = smooth(edge + 26, edge - 70, r);
  let h = 4 + 13 * fbm(x * .008, z * .008, 4, 3) + 5 * (fbm(x * .03, z * .03, 3, 8) - .5);
  const g = (cx, cz, s, k) => k * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
  h += g(-62, 82, 40, 20) + g(178, -52, 74, 10); const m = g(6, -290, 84, 62) + g(-96, -300, 56, 44) + g(110, -286, 58, 50) + g(210, -200, 50, 26) + g(-250, -190, 60, 24) + g(262, 120, 44, 16) + g(-270, 60, 46, 14); h += m; h += m * .55 * (Math.abs(noise(x * .035, z * .035, 5) * 2 - 1) * -.8 + .4) + Math.min(1, m / 30) * 6 * (fbm(x * .06, z * .06, 3, 2) - .5);
  h = lerp(-9 - 6 * smooth(edge, edge + 90, r), h, isl); return h;
}
const H = new Float32Array(N * N), S = new Float32Array(N * N * 3); let H0 = null, S0 = null; // S: 道, 川べり, 村の 広場
export function buildHeight() {
  const roadH = []; for (const r of ROADS) roadH.push(r.map(([x, z]) => { let h = Math.max(1.2, raw(x, z)); for (const [fx, fz, fr, fb, fh] of FLAT) h = lerp(h, fh, 1 - smooth(fr, fr + fb, Math.hypot(x - fx, z - fz))); return [x, z, h]; }));
  roadH.forEach((r) => { for (let k = 0; k < 2; k++) for (let i = 1; i < r.length - 1; i++) r[i][2] = r[i][2] * .5 + (r[i - 1][2] + r[i + 1][2]) * .25; });
  const jn = new Map(); for (const r of roadH) for (const p of r) { const k = p[0] + ',' + p[1]; if (!jn.has(k)) jn.set(k, []); jn.get(k).push(p); } for (const l of jn.values()) { const h = l.reduce((a, p) => a + p[2], 0) / l.length; l.forEach((p) => { p[2] = h; }); }
  for (const r of roadH) for (const p of r) if (Math.hypot(p[0] - 31, p[1] - 44) < 2) p[2] = 8.6; for (const r of roadH) for (const p of r) { if (Math.hypot(p[0] - 6, p[1] - 56) < 1) p[2] = 8.4; if (Math.hypot(p[0] - 58, p[1] - 40) < 1) p[2] = 8.8; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * STEP - HALF, z = j * STEP - HALF; let h = raw(x, z), rd = 1e9, rh = 0; if (h > -3) for (const r of roadH) { const [d, q] = near(r, x, z); if (d < rd) { rd = d; rh = q; } }
    let fl = 0; for (const [fx, fz, fr, fb, fh] of FLAT) { const w = 1 - smooth(fr, fr + fb, Math.hypot(x - fx, z - fz)); h = lerp(h, fh, w); fl = Math.max(fl, w); }
    if (rd < 22) h = lerp(h, rh, (1 - smooth(3.5, 20, rd)) * (1 - fl * .9));
    const [vd, vh] = rawRiver(x, z), lake = Math.hypot(x - 36, z + 92); const w = 5.5 + 1.2 * Math.sin(z * .06); if (lake < 60) { h = lerp(h, 14.4, 1 - smooth(27, 56, lake)); h = lerp(h, 9.6, 1 - smooth(16, 28, lake)); } if (vd < 40) { h = lerp(h, vh + 1.4 + vd * .06, 1 - smooth(w + 1, w + 24, vd)); h = lerp(h, vh - 1.7, 1 - smooth(w - 2.5, w + 1.6, vd)); }
    { const b = Math.hypot((x - 142) / 56, (z - 328) / 56); if (b < 1.2) h = lerp(h, -5, 1 - smooth(.84, 1.10, b)); const q = Math.hypot(x - P.rock[0], z - P.rock[1]); if (q < 38) h = lerp(h, 4.6 + 1.0 * (noise(x * .2, z * .2, 4) - .5), 1 - smooth(8, 37, q)); } // 入り江と、沖の 岩の 島
    { const [c, t] = segDist(x, z, -68.5, 95.5, -112, 133); if (c < 40) h = Math.min(h, lerp(h, lerp(32.7, 12.6, t), 1 - smooth(9, 36, c))); } // 丘の 見はらし：町が よく 見える ように、町の ほうを なだらかに 下げる
    H[j * N + i] = h; S[(j * N + i) * 3] = 1 - smooth(1.7, 3.3, rd + (fbm(x * .2, z * .2, 2) - .5) * 2); S[(j * N + i) * 3 + 1] = 1 - smooth(w, w + 5, vd); S[(j * N + i) * 3 + 2] = fl;
  }
}
/** 時代ごとの 地形。もとの 島（H0）に、その 時代だけの ちがいを 足す。
 *  はじまり＝町の 所は 海（入り江）。道は まだ ない ／ 止まった未来＝町は 灰の 砂丘に うまって いる */
const LAG = P.village, MOUTH = [-262, 292];
const ERA_H = {
  dawn: (x, z, h) => { const d = Math.hypot(x - LAG[0], z - LAG[1]) + 9 * (noise(x * .05, z * .05, 21) - .5), [c] = segDist(x, z, LAG[0], LAG[1], MOUTH[0], MOUTH[1]); const w = Math.max(1 - smooth(44, 92, d), 1 - smooth(20, 62, c + 8 * (noise(x * .06, z * .06, 22) - .5))); if (w <= 0) return h; const bed = -2.6 + 2.0 * noise(x * .04, z * .04, 23) + 5.2 * smooth(.74, .92, noise(x * .055 + 3, z * .055, 24)); return lerp(h, bed, w); },
  gray: (x, z, h) => { const d = Math.hypot(x - LAG[0], z - LAG[1]), w = 1 - smooth(40, 96, d); if (w <= 0) return h; return h + w * (2.6 + 3.4 * noise(x * .045, z * .03, 31) + .5 * Math.sin(x * .32 + z * .18 + 3 * noise(x * .05, z * .05, 32))); },
};
export function shapeEra(id) {
  if (!H0) { H0 = H.slice(); S0 = S.slice(); } const f = ERA_H[id], road = { dawn: .0, gray: .35, war: .8 }[id] ?? 1; if (shapeEra.id === id) return false; shapeEra.id = id;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = i * STEP - HALF, z = j * STEP - HALF; H[k] = f && H0[k] > -4 ? f(x, z, H0[k]) : H0[k]; S[k * 3] = S0[k * 3] * (id === 'dawn' ? (z < -60 && Math.abs(x) < 90 ? .55 : 0) : road); S[k * 3 + 2] = S0[k * 3 + 2]; } return true;
}
export function height(x, z) { const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i; const a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1]; return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g); }
export const gridH = (i, j) => H[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)]; export const gridS = (i, j, k) => S[(clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)) * 3 + k];
export const maskAt = (x, z, k) => gridS(Math.round((x + HALF) / STEP), Math.round((z + HALF) / STEP), k);
export const slope = (x, z) => { const e = 1.5; return Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e); };
