// track/road/deck.js — what carries the road where it leaves the ground: edge beams with their light line, girders and cross
// beams underneath, piers down to the ground.
import { mod } from '../../engine/util.js';
import { stuff, shade, facets, curve, piece, model, block, lathe } from './sweep.js';

const STYLES = {
  // steel and concrete road bridge
  beam: (c) => ({ body: stuff(c || '#a7a59d', { rough: 0.85, grain: 'stone' }), under: stuff('#6f7178', { rough: 0.6, metal: 0.35, grain: 'metal' }), girders: 2, cross: 6 }),
  // massive stone or concrete slab
  slab: (c) => ({ body: stuff(c || '#8a8290', { rough: 0.9, grain: 'stone' }), under: stuff('#55505c', { rough: 0.95, grain: 'stone' }), girders: 0, cross: 5 }),
  // wafer and cream in layers
  wafer: (c) => ({ body: stuff(c || '#c98a4b', { rough: 0.75, grain: 'stone' }), under: stuff('#a8652f', { rough: 0.8, grain: 'stone' }), cream: stuff('#fff1f6', { rough: 0.4 }), girders: 0, cross: 4 }),
  // a ship's hull with light lines
  tech: (c) => ({ body: stuff(c || '#2a2f6b', { rough: 0.35, metal: 0.6, grain: 'metal', k: 0.6 }), under: stuff('#171b40', { rough: 0.4, metal: 0.6, grain: 'metal' }), girders: 1, cross: 6, lit: true }),
  timber: (c) => ({ body: stuff(c || '#7d5b3c', { rough: 0.9, grain: 'wood' }), under: stuff('#5d4128', { rough: 0.95, grain: 'wood' }), girders: 2, cross: 2 }),
};

export function buildDeck(kit, tr, sk, { k0, k1, near, outer, wt, ground = null }) {
  const S = (STYLES[sk.style] || STYLES.beam)(sk.style && sk.color === undefined ? null : sk.color), D = sk.depth ?? 2.2, e = wt + 0.12;
  const trim = sk.trim ? stuff(sk.trim, { glow: (sk.trimIntensity ?? 2) * 1.1, rough: 0.4 }) : S.lit ? stuff('#7ff0ff', { glow: 2.2 }) : null;
  const h = Math.min(1.1, D * 0.45), q = near ? 1 : 2;
  for (const side of [-1, 1]) {
    const o = { at: outer, every: q };
    // the lip the barrier stands on, the face of the edge beam, its underside
    const face = S.cream
      ? [...facets([[wt - 0.1, 0.0], [e, -0.02]], S.body), ...facets([[e, -0.02], [e, -0.3]], S.body), ...curve([[e, -0.3], [e + 0.07, -0.36], [e + 0.08, -0.46], [e, -0.52]], S.cream), ...facets([[e, -0.52], [e, -0.95]], shade(S.body, 0.85)), ...curve([[e, -0.95], [e + 0.07, -1.01], [e + 0.08, -1.11], [e, -1.17]], S.cream), ...facets([[e, -1.17], [e - 0.1, -1.7], [e - 2.2, -D * 0.72]], shade(S.body, 0.7))]
      : [...facets([[wt - 0.1, 0.0], [e, -0.02], [e + 0.02, -h], [e - 0.35, -h - 0.12], [e - 1.7, -h - 0.3]], [S.body, S.body, S.under])];
    kit.sweep(face, k0, k1, side, o);
    if (trim) kit.sweep(facets([[e + 0.025, -h * 0.42], [e + 0.032, -h * 0.42 - 0.09]], trim), k0, k1, side, { ...o, caps: false });
    // the soffit, from under the edge to the middle
    const y = S.cream ? -D * 0.72 : -h - 0.3;
    kit.sweep(facets([[1, y], [0, y]], S.under), k0, k1, side, { at: () => 0, every: q, scaleAt: (k) => outer(k) + e - 1.65, caps: false });
    if (S.girders === 2) kit.sweep([...facets([[0.42, y], [0.42, -D], [0.36, -D], [0.36, y]], S.under)], k0, k1, side, { at: () => 0, every: q, scaleAt: (k) => outer(k), caps: false });
  }
  if (S.girders === 1) kit.sweep(facets([[1, S.lit ? -h - 0.3 : -h], [0.45, -D], [-0.45, -D], [-1, -h - 0.3]], S.body), k0, k1, 1, { at: () => 0, every: q, scaleAt: (k) => outer(k) * 0.4, caps: false });
  if (near && S.cross) {
    const y = -h - 0.3, X = model(piece(block(2, 0.42, 0.34, 0.04), S.under, [0, y - 0.2, 0]));
    const step = S.cross / tr.step; for (let p = k0 + step / 2; p < k1; p += step) kit.put(X, p, 1, 0, { scale: [outer(mod(Math.round(p), tr.N)) - 0.6, 1, 1] });
  }
  // piers
  const P = sk.piers;
  if (P && ground) {
    const s = stuff(P.color || (S.cream ? '#fff1f6' : '#b6b1a6'), { rough: 0.85, grain: 'stone' }), every = (P.every || 24) / tr.step, n = near ? 14 : 7;
    const shaft = model(piece(lathe([[0.95, 0], [0.8, 0.02], [0.72, 0.5], [0.8, 0.94], [1.05, 1]], n), s, [0, 0, 0]));
    const head = model(piece(block(2, 0.9, 1.5, 0.12), s, [0, 0, 0]));
    for (let p = k0 + every / 2; p < k1; p += every) {
      const k = mod(Math.round(p), tr.N), W = outer(k), top = -h - 1.15;
      let any = false;
      for (const s2 of [-1, 1]) {
        const v = tr.pointAt(p, s2 * W * 0.5), gy = ground(v.x, v.z); if (gy === null || gy === undefined) continue;
        const H = v.y + top - gy; if (H < 0.6 || H > 70) continue; any = true;
        kit.put(shaft, p, s2, W * 0.5, { lift: top - H - 0.4, scale: [1.05, H + 0.4, 1.05] });
      }
      if (any) kit.put(head, p, 1, 0, { lift: top + 0.35, scale: [W * 0.62, 1, 1] });
    }
  }
}
