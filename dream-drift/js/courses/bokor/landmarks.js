// courses/bokor/landmarks.js — the buildings and the statue, in the order of the lap
import * as THREE from 'three';
import { open, modelParts } from '../../track/kit/index.js';
import { stoneAssets, stoneMaterial, landmark } from './stone.js';

// The palace has two looks: 'A' as it stands today (restored 2018), 'C' the lichen-red ruin it was until 2011.
export const PALACE_LOOK = 'A';
const PALACE = PALACE_LOOK === 'C' ? 'palace_ruin' : 'palace';
export const LANDMARK_ASSETS = stoneAssets(PALACE, 'church', 'tower', 'hotel', 'wat', 'yeaymao', 'base', 'black', 'bits', 'rocks', 'falls');

export function landmarks(ctx, P) {
  const K = open(ctx), mat = stoneMaterial(K), M = { mat };
  landmark(K, mat, PALACE, P.palace, { reach: 170 });
  landmark(K, mat, 'tower', P.tower, { reach: 190 });
  landmark(K, mat, 'church', P.church, { reach: 130 });
  landmark(K, mat, 'hotel', { ...P.hotel, s: 0.42 }, { near: null, cast: false });
  const w = P.wat, c = Math.cos(w.ry), s = Math.sin(w.ry), by = (p, x, z, o = {}) => { const cc = Math.cos(p.ry), ss = Math.sin(p.ry); return { x: p.x + x * cc + z * ss, z: p.z - x * ss + z * cc, y: p.y, ry: p.ry, ...o }; }; void c; void s;
  landmark(K, mat, 'wat', w, { near: 'hall', far: 'hall_far', reach: 120, name: 'wat-hall' }); landmark(K, mat, 'wat', by(w, -14.5, 0.5), { near: 'stupa', far: 'stupa_far', reach: 90, name: 'wat-stupa' }); landmark(K, mat, 'wat', w, { near: 'court', far: null, name: 'wat-court' });
  // Lok Yeay Mao: H is the height of the seated figure; with the blue base she is 29 m high, as the sign-boards and guide books say
  const H = 18.8, y = P.yeay; M.yeay = landmark(K, null, 'yeaymao', { ...y, y: y.y + 0.585 * H, s: H }, { reach: 175 }); landmark(K, mat, 'base', { ...y, y: y.y + 0.585 * H, s: H }, { reach: 175, name: 'yeay-base' });
  landmark(K, mat, 'black', P.black, { reach: 130 });
  // rows of small things around them
  const bits = (node, list, o = {}) => K.place(modelParts('courses/bokor/bits.glb', { node })[0].geo, list, { mat, name: 'bokor-' + node, far: 110, ...o });
  bits('gazebo', [[-30, -30], [-17, -40], [17, -40], [30, -30]].map(([x, z]) => by(P.palace, x, z)));
  const f = 0.627 * H; // (6 m before) the altar wall in front of her base
  bits('urn', [-14.5, -10.4, -6, 6, 10.4, 14.5].map((x) => by(y, x, f + 5.2)).concat([-16, 16].map((x) => by(y, x, f + 11))));
  const row = Array.from({ length: 16 }, (_, i) => by(y, -9.4 + i * 1.25, f + 6.1, { ry: y.ry + (i % 3 - 1) * 0.25, c: ['#ffffff', '#2a2624', '#8a5a34', '#ffffff', '#d8cfc0'][(i * 7) % 5] }));
  bits('horse', row.filter((_, i) => i % 5 !== 3), { tint: true }); bits('ox', row.filter((_, i) => i % 5 === 3), { tint: true });
  bits('deer', [[14, 9.5, 0.6], [16.5, 11, 2.2], [-19, 11, 1]].map(([x, z, r]) => by(w, x, z, { ry: w.ry + r })));
  M.smoke = [-3.5, 0.6, 4.2].map((x, i) => { const q = by(y, x, f + 5.6); return { x: q.x, y: y.y + 2.6 + i * 0.3, z: q.z, w: 2.6, h: 4.2, cell: 6 + (i & 1), a: 0.3, way: [1.6, 0.9], period: 5 + i, cross: 1 }; }); // incense
  return M;
}
