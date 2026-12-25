// courses/candy/folk.js — who lives here: marshmallows, butter biscuits, macaron children and the bakers. They sway, wave and look round;
// when karts come past they jump, and some only dare to look out of a heap of cream until then.
import { AT, SPOTS } from './plan.js';
import { LEDGE } from './cakes.js';
import { DOCK } from './harbour.js';
import { put } from './stuff.js';

const WHITE = ['#ffffff', '#ffd9de', '#fff0c8', '#dff3e4', '#e8ddf8'], KID = ['#f2a3b0', '#a9d9bd', '#f7dc9c', '#c6b2e6', '#e8a878'];
export function buildFolk(ctx, K) {
  const rng = K.rng, all = { mallow: [], butter: [], kid: [], baker: [] }, share = 0.1 + 0.9 * K.q0.people, stand = (list, kinds) => list.forEach((o) => { if (rng.next() > share) return; const k = rng.pick(kinds); all[k].push({ ...o, ry: o.ry + (rng.next() - 0.5) * 0.7, s: 1.05 + rng.next() * 0.35, c: k === 'kid' ? rng.pick(KID) : k === 'butter' ? undefined : rng.pick(WHITE) }); }), M = ['mallow', 'butter', 'kid'];
  stand(K.beside({ n: 150, min: 0.7, max: 3.6, from: 0.93, to: 0.13, face: 'road', gap: 1.1 }), M);                                   // the main street
  stand(K.beside({ n: 90, min: 0.8, max: 4, from: 0.2, to: 0.49, face: 'road', cluster: { n: 5, r: 2.4 }, gap: 1 }), M);
  stand(K.beside({ n: 70, min: 0.8, max: 4, from: 0.77, to: 0.92, face: 'road', cluster: { n: 6, r: 2.6 }, gap: 1 }), M);
  stand(K.beside({ n: 44, min: 0.8, max: 5, from: AT.bridge[0], to: AT.bridge[1], face: 'road', gap: 1.1 }), M);
  stand(DOCK, M); stand(LEDGE, M); stand(K.within(SPOTS.square, { n: 34, gap: 1.6, edge: 2 }), M);
  const { x, z } = SPOTS.bakery, y = K.height(x + 16, z) - 0.4; stand(Array.from({ length: 18 }, (_, i) => { const s = i % 2 ? 1 : -1; return { x: x + s * (15.4 + rng.next()), z: z - 20 + i * 2.3, y, ry: -s * Math.PI / 2 }; }), ['baker']);
  for (const [k, list] of Object.entries(all)) put(K, 'folk', k, list, { near: 20, far: 120, folk: true });
}
