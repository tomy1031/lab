// js/courses/khmer/signs.js — every kind of board that stands or hangs beside a Cambodian road, with real Khmer on it.
//   sign(ctx, { km: 'battambang', style: 'road', x, z, ry, w, h, … })
// km is a key of words.js. All boards of a course share the one canvas and the one draw call of stage.js.
import { stage, Form } from './stage.js';
import { CircleGeometry } from 'three';
import { SHOP, word, put } from './letters.js';

const STEEL = { c: '#8d9499', metal: 0.7, gloss: 0.45 }, GALV = { c: '#a9afb2', metal: 0.6, gloss: 0.35 }, WOOD = { c: '#7a5a3c', surf: 'wood' }, CEM = { c: '#b9b3a6', surf: 'concrete' };
// style → size of the board, height of its lower edge, posts, and what the back looks like
const STYLE = {
  shop: { w: 3.6, h: 1.1, y: 2.9, posts: 0, thick: 0.12, back: '#5b5a58' }, road: { w: 2.8, h: 1.3, y: 2, posts: 2, thick: 0.05 }, fork: { w: 3.4, h: 2.6, y: 2.1, posts: 2, thick: 0.05 }, brown: { w: 2.1, h: 0.5, y: 1.5, posts: 2, thick: 0.05 },
  plate: { w: 1.3, h: 0.72, y: 2.1, posts: 1, thick: 0.03 }, corner: { w: 1.1, h: 0.46, y: 2.35, posts: 1, thick: 0.03 }, entry: { w: 2, h: 0.95, y: 1.9, posts: 2, thick: 0.05 }, station: { w: 3.6, h: 1.3, y: 1.7, posts: 2, thick: 0.08 }, welcome: { w: 2.6, h: 1.9, y: 1.1, posts: 2, thick: 0.1 },
  paint: { w: 1.1, h: 0.62, y: 0.75, posts: 2, thick: 0.03, back: '#7d7468', wood: true }, banner: { w: 8, h: 1, y: 4.6, posts: 2, thick: 0.02 }, gate: { w: 3, h: 0.7, y: 3.4, posts: 0, thick: 0.12, back: '#8f1d1a' }, notice: { w: 1.7, h: 1.05, y: 1.05, posts: 2, thick: 0.05 },
  helmet: { w: 5.6, h: 3.3, y: 3, posts: 1, thick: 0.28, back: '#6d7276' }, stop: { w: 0.8, h: 0.8, y: 1.95, posts: 1, thick: 0.02 }, disc: { w: 0.66, h: 0.66, y: 2, posts: 1, thick: 0.02 }, limit: { w: 0.66, h: 0.66, y: 2, posts: 1, thick: 0.02 }, warn: { w: 0.72, h: 0.72, y: 1.75, posts: 1, thick: 0.02 },
};
export const SIGN_STYLES = Object.keys(STYLE);

// a flat board with n corners (disc, octagon, diamond): the picture's square laid over it
function shaped(b, w, seg, turn, o) { const g = new CircleGeometry(w / 2, seg, turn); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / w + 0.5, P.getY(i) / w + 0.5); b.add(g, o); return b; }

/** build a board into a Form, its front towards +z, its foot at y 0. Returns the Form (use it inside your own models with form.put) */
export function signForm(S, o) {
  const D = STYLE[o.style || 'shop'] || STYLE.shop, st = STYLE[o.style] ? o.style : 'shop', w = o.w ?? D.w, h = o.h ?? D.h, y = o.y0 ?? D.y, posts = o.posts ?? D.posts, th = o.thick ?? D.thick, b = new Form(S), z = th / 2;
  const { x, z: _z, ry, s, y: _y, y0, posts: _p, thick, ...art } = o, ppm = o.ppm ?? Math.min(150, 900 / Math.max(w, h)), pic = (k, W, H, at, rot, extra = {}) => b.picture(W, H, { ...art, ...extra, style: k, ppm, at, rot }), top = y + h;
  const post = (px, r = 0.035, t = top, m = D.wood ? WOOD : GALV) => (D.wood ? b.box(0.06, t, 0.05, { at: [px, t / 2, -z - 0.03], bevel: 0.01, ...m }) : b.cyl(r, r, t, { at: [px, 0, -z - r], seg: 8, ...m })), feet = (px) => b.cyl(0.14, 0.11, 0.1, { at: [px, 0, -z - 0.03], seg: 8, ...CEM });
  if (st === 'disc' || st === 'limit' || st === 'stop' || st === 'warn') {
    const seg = st === 'stop' ? 8 : st === 'warn' ? 4 : 28, turn = st === 'stop' ? Math.PI / 8 : 0, R = st === 'warn' ? w * Math.SQRT2 : st === 'stop' ? w * 1.06 : w, cy = y + R / 2;
    if (st === 'warn') { b.picture(w, w, { ...art, style: 'warn', ppm: 190, at: [0, cy, z + 0.001], rot: [0, 0, -Math.PI / 4] }); b.box(w, w, th, { at: [0, cy, 0], rot: [0, 0, -Math.PI / 4], c: '#8d9499', bevel: 0.005, metal: 0.5, gloss: 0.4 }); }
    else { const tmp = new Form(S); tmp.picture(w, w, { ...art, style: st, ppm: 220 }); const r = S && S.atlas.region(JSON.stringify([st, art.km, art.en, undefined, undefined, art.ground, undefined, art.dir, art.n, undefined, undefined, undefined, undefined, undefined, w, w, 220]), 1, 1, () => {}); shaped(b, R, seg, turn, { at: [0, cy, z + 0.001], c: '#ffffff', tex: r, gloss: 0.4 }); b.at([0, cy, -z], [0, 0, turn], 1, () => b.lathe([[0, 0], [R / 2, 0], [R / 2, th], [0, th]], { seg, rot: [Math.PI / 2, 0, 0], c: '#8d9499', metal: 0.5, gloss: 0.4 })); }
    post(0, 0.032, y + R * 0.8); feet(0); return b;
  }
  if (st === 'corner') { // two name plates in a V on a post
    const two = o.rows || [o, o]; b.cyl(0.06, 0.05, top + 0.2, { seg: 10, ...CEM }); two.forEach((r, i) => b.at([(i ? 0.36 : -0.36) * w, y + h / 2, -0.36 * w + 0.05], [0, i ? Math.PI / 4 : -Math.PI / 4, 0], 1, () => { b.box(w, h, th, { at: [0, 0, 0.075], c: '#14306e', bevel: 0.01, gloss: 0.4 }); b.picture(w, h, { km: r.km, en: r.en, color: o.color || 'navy', style: 'plate', ppm: 200, at: [0, 0, 0.077 + z] }); })); return b;
  }
  if (st === 'brown' || (o.rows && (st === 'road' || st === 'notice') && o.stack !== false && st !== 'notice')) { // planks under each other
    const rows = o.rows || [o], gap = 0.09; rows.forEach((r, i) => { const cy = y + (rows.length - 1 - i) * (h + gap) + h / 2; b.box(w, h, th, { at: [0, cy, 0], c: st === 'brown' ? '#efeee8' : '#e8e8e2', bevel: 0.01 }); b.picture(w, h, { color: o.color, ...r, style: r.style || st, ppm: 150, at: [0, cy, z + 0.001] }); });
    const T = y + rows.length * (h + gap); for (const k of [-1, 1]) { if (st === 'brown') b.box(0.08, T, 0.08, { at: [k * w * 0.34, T / 2, -z - 0.04], c: '#6b3a26', bevel: 0.012, gloss: 0.2 }); else post(k * w * 0.34, 0.045, T); feet(k * w * 0.34); } return b;
  }
  if (st === 'banner') { // cloth between two poles, or on ropes (posts: 0)
    const nx = Math.max(4, Math.round(w)); for (const [side, rot] of [[1, 0], [-1, Math.PI]]) { b.picture(w, h, { ...art, style: 'banner', ppm, at: [0, y + h / 2, side * 0.004], rot: [0, rot, 0], nx, ny: 1, surf: 'cloth', gloss: 0.05, sway: (px, py) => 0.05 * (1 - (2 * px / w) ** 2) * (0.5 - py / h), flutter: 0.35 }); }
    if (posts) for (const k of [-1, 1]) { b.cyl(0.05, 0.04, top + 0.4, { at: [k * (w / 2 + 0.12), 0, 0], seg: 8, c: '#c9b48a', surf: 'wood' }); b.ball(0.07, { at: [k * (w / 2 + 0.12), top + 0.42, 0], c: '#e3ab36', gloss: 0.6, seg: 8 }); for (const q of [y + 0.05, top - 0.05]) b.bar([k * w / 2, q, 0], [k * (w / 2 + 0.12), q, 0], 0.01, { c: '#ddd' }); } return b;
  }
  // everything else: one rectangular board
  const back = D.back || '#8d9499', shop = st === 'shop'; b.box(w, h, th, { at: [0, y + h / 2, 0], c: shop ? (SHOP[o.color] || SHOP.red)[0] : back, bevel: Math.min(0.02, th * 0.3), gloss: shop ? 0.35 : 0.3, metal: shop ? 0 : 0.35 }); pic(st, w - (st === 'helmet' ? 0.1 : 0), h - (st === 'helmet' ? 0.1 : 0), [0, y + h / 2, z + 0.002]);
  if (o.both) pic(st, w, h, [0, y + h / 2, -z - 0.002], [0, Math.PI, 0]);
  if (st === 'welcome' && !posts) b.box(w + 0.5, y, 0.5, { at: [0, y / 2, 0], ...CEM });
  if (st === 'station') { b.box(w + 0.14, 0.08, 0.16, { at: [0, y - 0.02, 0], c: '#e8e6dc' }); b.box(w + 0.14, 0.08, 0.16, { at: [0, top + 0.02, 0], c: '#e8e6dc' }); }
  if (st === 'helmet') { b.cyl(0.26, 0.22, y + 0.4, { at: [0, 0, -z - 0.1], seg: 12, c: '#d98a2c', gloss: 0.4 }); b.cyl(0.5, 0.42, 0.25, { at: [0, 0, -z - 0.1], seg: 12, ...CEM }); for (const k of [-0.3, 0.3]) b.box(w * 0.98, 0.08, 0.1, { at: [0, y + h / 2 + k * h, -z - 0.06], ...STEEL }); return b; }
  if (st === 'notice' && o.roof) { b.box(w + 0.5, 0.05, 0.6, { at: [0, top + 0.2, 0.13], rot: [0.5, 0, 0], c: '#5b2f22', surf: 'tiles' }); b.box(w + 0.5, 0.05, 0.6, { at: [0, top + 0.2, -0.33], rot: [-0.5, 0, 0], c: '#5b2f22', surf: 'tiles' }); }
  if (posts === 1) { post(0, 0.045, top - h * 0.1); feet(0); }
  if (posts === 2) for (const k of [-1, 1]) { post(k * w * (D.wood ? 0.4 : 0.32), st === 'road' || st === 'fork' ? 0.055 : 0.035, st === 'station' ? top + 0.05 : D.wood ? top - 0.04 : top); feet(k * w * (D.wood ? 0.4 : 0.32)); }
  return b;
}
/** set out boards: one or a list of { km, en, style, x, z, y?, ry, w, h, color, arrow, rows, posts, y0 (height of the lower edge) … } → items */
export function sign(ctx, list) {
  const S = stage(ctx); return [].concat(list).map((o) => {
    if (o.km) word(o.km); const { x, z, y, ry, s, rx, rz, ...look } = o, key = 'sign|' + JSON.stringify(look), near = S.geos.get(key + '|0') || S.form(key + '|0', signForm(S, look)); 
    return S.item([near], [look.style === 'helmet' || look.style === 'fork' ? 420 : 260], { x, z, y, ry, s, rx, rz });
  });
}
/** a frame over the road with several boards: { p (lap fraction 0..1) | x, z, ry, span, y, boards: [{ km, en, color, arrow, w }], limit } */
export function gantry(ctx, o) {
  const S = stage(ctx), t = ctx.track; let { x, z, ry, span } = o, y = o.y; if (o.p !== undefined) { const p = o.p * t.N, a = t.pointAt(p, 0), k = Math.round(p) % t.N; x = a.x; z = a.z; y ??= a.y; ry = t.headingAt(p) + Math.PI; span ??= t.wallD(k) * 2 + 1.4; }
  const b = new Form(S), H = o.height ?? 6.4, L = span ?? 20, wh = { c: o.color || '#e9ebe8', gloss: 0.35, metal: 0.2 }; // lattice beam: two chords and the zigzag between them
  for (const k of [-1, 1]) { b.cyl(0.17, 0.13, H + 1.1, { at: [(k * L) / 2, 0, 0], seg: 10, ...wh }); b.cyl(0.36, 0.3, 0.5, { at: [(k * L) / 2, 0, 0], seg: 10, ...CEM }); }
  for (const yy of [H, H + 0.8]) b.box(L, 0.12, 0.12, { at: [0, yy, 0], bevel: 0.02, ...wh }); const n = Math.round(L / 0.9); for (let i = 0; i < n; i++) b.bar([-L / 2 + (i * L) / n, H + (i % 2 ? 0.8 : 0), 0], [-L / 2 + ((i + 1) * L) / n, H + (i % 2 ? 0 : 0.8), 0], 0.03, { ...wh, seg: 4 });
  const B = o.boards || [], total = B.reduce((q, r) => q + (r.w ?? 3.6) + 0.35, -0.35); let at = -total / 2; for (const r of B) { const w = r.w ?? 3.6, h = r.h ?? 1.35; b.box(w, h, 0.08, { at: [at + w / 2, H + 0.15, 0.12], c: '#dfe2e0', bevel: 0.01 }); b.picture(w, h, { style: 'road', color: 'navy', ...r, ppm: 120, at: [at + w / 2, H + 0.15, 0.163] }); at += w + 0.35; }
  return S.item([S.form('gantry|' + JSON.stringify(o), b)], [420], { x, y, z, ry });
}
/** the milestone: { name: 'phnompenh', n: 312 (kilometres, only if checked), road } */
export function milestone(ctx, list) {
  const S = stage(ctx); return [].concat(list).map((o) => {
    const key = `milestone|${o.name}|${o.n}`; if (!S.geos.has(key)) {
      const b = new Form(S), R = 0.24, H = 0.34, D = 0.13, arch = (r0, y0) => { const p = [[-R, y0]]; p.push([R, y0]); for (let i = 0; i <= 12; i++) p.push([Math.cos((i / 12) * Math.PI) * R, H + Math.sin((i / 12) * Math.PI) * R]); return p; };
      b.at([0, 0.16, 0], [0, 0, 0], 1, () => { b.box(R * 2, H, D * 2, { at: [0, H / 2, 0], c: '#e9e2d0', surf: 'plaster', bevel: 0.012 }); b.plate(arch(R, H).slice(0), D * 2, { at: [0, 0, -D], c: '#b3262b', gloss: 0.25, bevel: 0.012 });
        for (const k of [1, -1]) { b.picture(R * 1.92, H * 0.98, { key: key + 'a', ppm: 420, at: [0, H * 0.5, k * (D + 0.002)], rot: [0, k < 0 ? Math.PI : 0, 0], draw: (c, w, h) => milestoneFace(c, w, h, o) }); if (o.n !== undefined) b.picture(R * 1.2, R * 0.56, { key: key + 'n', ppm: 420, at: [0, H + R * 0.4, k * (D + 0.002)], rot: [0, k < 0 ? Math.PI : 0, 0], draw: (c, w, h) => milestoneNumber(c, w, h, o.n) }); } });
      b.lathe([[0.42, 0], [0.4, 0.05], [0.3, 0.18]], { seg: 4, rot: [0, Math.PI / 4, 0], scale: [1.25, 1, 0.9], c: '#b9ad98', surf: 'concrete', sharp: true }); b.shade(0, 0.35, 0.35); S.form(key, b);
    } const { x, z, y, ry } = o; return S.item([S.geos.get(key)], [120], { x, y, z, ry, s: o.s ?? 1.25 }, { blob: [0.9, 0.7] });
  });
}
const milestoneFace = (c, w, h, o) => { const [km, en] = word(o.name); c.fillStyle = '#e9e2d0'; c.fillRect(0, 0, w, h); put(c, km, w * 0.08, h * 0.06, w * 0.84, h * 0.5, { font: 'road', color: '#1a1a1c', weight: 0.02 }); put(c, (o.en || en).replace(/\w\S*/g, (t) => t[0] + t.slice(1).toLowerCase()), w * 0.08, h * 0.6, w * 0.84, h * 0.15, { font: 'koulen', color: '#1a1a1c' }); if (o.n !== undefined) put(c, `${o.n}Km`, w * 0.2, h * 0.79, w * 0.6, h * 0.16, { font: 'koulen', color: '#1a1a1c' }); };
const milestoneNumber = (c, w, h, n) => { c.fillStyle = '#b3262b'; c.fillRect(0, 0, w, h); put(c, String(n), w * 0.05, h * 0.05, w * 0.9, h * 0.9, { font: 'koulen', color: '#f1e9dc' }); };
