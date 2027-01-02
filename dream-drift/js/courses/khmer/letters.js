// js/courses/khmer/letters.js — Khmer writing: the fonts, the checked words, and the painter of every kind of board.
// Only strings of words.js (docs/cambodia) are accepted. The browser shapes the script; the fonts are fetched when this file is
// imported, and whatever was painted before they arrived is painted again.
import * as THREE from 'three';
import { WORDS } from './words.js';

export { WORDS };
const url = (n) => new URL(`../../../assets/courses/khmer/${n}.woff2`, import.meta.url).href;
export const FONTS = { moul: 'KH Moul', koulen: 'KH Koulen', road: 'KH Battambang', hand: 'KH Fasthand' };
const LATIN = 'Arial, "Helvetica Neue", Roboto, "Liberation Sans", sans-serif';
const FILES = { moul: 'moul', koulen: 'koulen', road: 'battambang', hand: 'fasthand' };
let ready = false;
const again = new Set();
export const fontsReady = Promise.all(Object.entries(FONTS).map(async ([k, name]) => { const f = new FontFace(name, `url(${url(FILES[k])})`); document.fonts.add(await f.load()); }))
  .catch((e) => console.warn('khmer: fonts missing', e.message)).then(() => { ready = true; for (const f of again) f(); again.clear(); });
/** run fn now, and once more when the fonts are there */
export function whenLettered(fn) { fn(); if (!ready) again.add(fn); return () => again.delete(fn); }

const known = new Set(Object.values(WORDS).map((w) => w[0])), DIGITS = /^[០-៩0-9 .-]+$/;
/** a key of WORDS, or a string that is in it → [Khmer, Latin] */
export function word(k, en) {
  if (!k) return ['', en ?? ''];
  if (WORDS[k]) return [WORDS[k][0], en ?? WORDS[k][1]];
  if (!known.has(k) && !DIGITS.test(k) && /[\u1780-\u17ff]/.test(k)) { console.warn('khmer: not one of the checked strings: ' + k); return ['', en ?? '']; }
  return [k, en ?? ''];
}

// ---- drawing -------------------------------------------------------------------------------------------------
const fontOf = (k, px) => k === 'latin' ? `bold ${px}px ${LATIN}` : `${px}px "${FONTS[k] || k}", "Noto Sans Khmer", "Khmer OS", sans-serif`;
/** text as large as the box allows, centred by its ink (subscripts reach far down). align: left | center | right; squeeze: how narrow it may get */
export function put(c, text, x, y, w, h, { font = 'road', color = '#fff', align = 'center', edge = null, edgeW = 0.08, squeeze = 0.82, max = 1e4, weight = 0, shadow = null } = {}) {
  if (!text) return 0;
  c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.font = fontOf(font, 100);
  let m = c.measureText(text); const inkW = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  let px = Math.min((100 * h) / inkH, max), sx = 1; if ((inkW * px) / 100 > w) { sx = Math.max(squeeze, w / ((inkW * px) / 100)); if ((inkW * px * sx) / 100 > w) px = (100 * w) / inkW / sx; }
  c.font = fontOf(font, px); m = c.measureText(text);
  const W = (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) * sx, H = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  c.translate(align === 'left' ? x : align === 'right' ? x + w - W : x + (w - W) / 2, y + (h - H) / 2 + m.actualBoundingBoxAscent); c.scale(sx, 1); c.translate(m.actualBoundingBoxLeft, 0);
  if (shadow) { c.fillStyle = shadow; c.fillText(text, px * 0.05, px * 0.05); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = px * edgeW * 2; c.strokeText(text, 0, 0); }
  c.fillStyle = color; if (weight) { c.strokeStyle = color; c.lineWidth = px * weight; c.strokeText(text, 0, 0); } c.fillText(text, 0, 0); c.restore(); return px;
}
const latin = (c, t, x, y, w, h, o = {}) => put(c, t, x, y, w, h, { squeeze: 0.72, ...o, font: o.font || 'latin' });
/** Khmer above, Latin below, in a box */
export function pair(c, [km, en], x, y, w, h, o = {}) {
  if (!en) return put(c, km, x, y, w, h, o); if (!km) return latin(c, en, x, y, w, h, o);
  const k = o.split ?? 0.66; put(c, km, x, y, w, h * k, o); latin(c, en, x, y + h * (k + 0.06), w, h * (0.94 - k) * (o.enScale ?? 0.8), { color: o.enColor ?? o.color, align: o.align, font: o.enFont });
}
const round = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const fill = (c, w, h, a, b) => { if (b) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; } else c.fillStyle = a; c.fillRect(0, 0, w, h); };
const seeded = (s) => () => { s = (s * 16807 + 7) % 2147483647; return s / 2147483647; };
/** years of dust, rain streaks and rust at the edges */
function age(c, w, h, k = 0.5, seed = 5) {
  const r = seeded(seed + Math.round(w * 7 + h)); c.save(); c.globalAlpha = 0.05 + 0.1 * k; c.lineCap = 'round';
  for (let i = 0; i < 26 * k + 4; i++) { const x = r() * w, l = h * (0.15 + r() * 0.6); const g = c.createLinearGradient(0, 0, 0, l); g.addColorStop(0, '#5a4630'); g.addColorStop(1, 'rgba(90,70,48,0)'); c.fillStyle = g; c.fillRect(x, 0, 1 + r() * h * 0.03, l); }
  c.globalAlpha = 0.1 * k; const g = c.createLinearGradient(0, h * 0.55, 0, h); g.addColorStop(0, 'rgba(150,100,60,0)'); g.addColorStop(1, '#96643c'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
}
export function arrow(c, dir, x, y, s, color) { // ← → ↑ ↓ as drawn on road signs
  c.save(); c.translate(x, y); c.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir] || 0); c.fillStyle = color; c.beginPath();
  c.moveTo(0, -s / 2); c.lineTo(s * 0.4, -s * 0.05); c.lineTo(s * 0.14, -s * 0.05); c.lineTo(s * 0.14, s / 2); c.lineTo(-s * 0.14, s / 2); c.lineTo(-s * 0.14, -s * 0.05); c.lineTo(-s * 0.4, -s * 0.05); c.closePath(); c.fill(); c.restore();
}
// an S-shaped vine with one curl a wave, thick at the root, sharp at the tip (kbach phni vol), along x
export function vine(c, x, y, w, h, color) {
  const n = Math.max(2, Math.round(w / h / 1.1)), L = w / n; c.save(); c.translate(x, y + h / 2); c.fillStyle = color;
  for (let i = 0; i < n; i++) { c.save(); c.translate(i * L + L / 2, 0); if (i % 2) c.scale(1, -1); const q = Math.min(L, h) / 2; c.beginPath(); c.moveTo(-L / 2, q * 0.1); c.bezierCurveTo(-L * 0.3, -q * 1.0, L * 0.25, -q * 1.15, L * 0.3, -q * 0.1); c.bezierCurveTo(L * 0.3, q * 0.55, -q * 0.35, q * 0.6, -q * 0.25, 0); c.bezierCurveTo(-q * 0.1, q * 0.3, q * 0.42, q * 0.25, q * 0.34, -q * 0.2); c.bezierCurveTo(L * 0.14, -q * 0.8, -L * 0.2, -q * 0.6, -L / 2, q * 0.35); c.fill();
    c.beginPath(); c.moveTo(L * 0.18, -q * 0.5); c.quadraticCurveTo(L * 0.42, -q * 0.95, L * 0.5, -q * 0.3); c.quadraticCurveTo(L * 0.42, -q * 0.55, L * 0.26, -q * 0.2); c.fill(); c.restore(); } c.restore();
}
export function petals(c, x, y, w, h, colors, n = Math.round(w / h / 0.72)) { // a row of upright lotus petals: points up
  const L = w / n; for (let i = 0; i < n; i++) for (const [k, col] of colors.entries()) { const q = 1 - k * 0.3, cx = x + (i + 0.5) * L; c.fillStyle = col; c.beginPath(); c.moveTo(cx - (L / 2) * q, y + h); c.bezierCurveTo(cx - L * 0.56 * q, y + h * 0.45, cx - L * 0.12 * q, y + h * (1 - q) + h * 0.2, cx, y + h * (1 - q)); c.bezierCurveTo(cx + L * 0.12 * q, y + h * (1 - q) + h * 0.2, cx + L * 0.56 * q, y + h * 0.45, cx + (L / 2) * q, y + h); c.fill(); }
}

// ---- the boards ----------------------------------------------------------------------------------------------
// colour pairs of shop boards: [ground, letters, edge of the letters, Latin line, ground of the Latin line]
export const SHOP = {
  red: ['#c3201c', '#ffe04a', null, '#ffffff', null], blue: ['#1c49a6', '#ffe04a', null, '#ffffff', null], white: ['#f6f1e4', '#c3201c', null, '#1c49a6', null], whiteblue: ['#f3f1ea', '#1c49a6', null, '#c3201c', null],
  green: ['#12704a', '#ffffff', null, '#ffe04a', null], yellow: ['#f4c62a', '#c3201c', '#ffffff', '#1c3f8c', null], twotone: ['#f6f1e4', '#c3201c', null, '#ffffff', '#1c49a6'], redwhite: ['#c3201c', '#ffffff', null, '#7a0d10', '#ffe04a'], brown: ['#5b3522', '#f3d489', null, '#ffffff', null], teal: ['#0f7f8c', '#ffffff', null, '#ffe04a', null],
};
const rim = (c, w, h, ground, line, r = 0.09, inset = 0.035) => { const s = Math.min(w, h); c.fillStyle = line; c.fillRect(0, 0, w, h); c.fillStyle = ground; round(c, s * inset, s * inset, w - 2 * s * inset, h - 2 * s * inset, s * r); c.fill(); };
const ROAD = { green: '#0a6b4a', navy: '#14306e', blue: '#2f62c8', brown: '#6b3a22' };
/** every painter: (c, w, h, o) with o = { km, en, … }; km / en already looked up, rows for boards with several lines */
export const PAINT = {
  shop(c, w, h, o) {
    const [g, fg, edge, en, eg] = SHOP[o.color] || SHOP.red; fill(c, w, h, g, null); const p = h * 0.09;
    if (o.frame !== false) { c.strokeStyle = eg || (o.color === 'white' || o.color === 'whiteblue' ? fg : en); c.lineWidth = h * 0.03; c.strokeRect(p * 0.45, p * 0.45, w - p * 0.9, h - p * 0.9); }
    const lh = o.en ? 0.25 : 0; if (eg) { c.fillStyle = eg; c.fillRect(0, h * (1 - lh - 0.05), w, h); }
    put(c, o.km, p * 1.6, p * 1.25, w - p * 3.2, h * (0.82 - lh) - p * 0.7, { font: o.font || 'moul', color: fg, edge, squeeze: 0.75 }); if (o.en) latin(c, o.en, p * 1.6, h * (1 - lh) - (eg ? h * 0.01 : p * 0.35), w - p * 3.2, h * 0.16, { color: en });
    age(c, w, h, o.age ?? 0.35, o.seed);
  },
  road(c, w, h, o) { // direction and place boards: white rim, Khmer above Latin, an arrow
    const g = ROAD[o.color] || o.color || ROAD.green, s = Math.min(w, h); rim(c, w, h, g, '#f4f4ee'); const a = o.arrow, aw = a ? Math.min(h * 0.62, w * 0.24) : 0, L = a === 'right' ? 0 : aw;
    if (a) arrow(c, a, a === 'right' ? w - s * 0.1 - aw / 2 : s * 0.1 + aw / 2, h / 2, aw * 0.78, '#fff'); pair(c, [o.km, o.en], s * 0.12 + L, h * 0.13, w - s * 0.24 - aw, h * 0.74, { font: 'road', color: '#fff', align: a ? (a === 'right' ? 'right' : 'left') : 'center', ...o.text }); age(c, w, h, o.age ?? 0.25, o.seed);
  },
  fork(c, w, h, o) { // advance board with a map of the junction: rows = [{ km, en, dir }]
    rim(c, w, h, ROAD[o.color] || ROAD.green, '#f4f4ee', 0.05, 0.02); c.strokeStyle = '#fff'; c.lineWidth = h * 0.055; c.lineCap = 'butt'; c.beginPath(); c.moveTo(w * 0.52, h * 0.92); c.lineTo(w * 0.52, h * 0.42); c.stroke(); arrow(c, 'up', w * 0.52, h * 0.44, h * 0.16, '#fff');
    for (const r of o.rows) { const left = r.dir === 'left', right = r.dir === 'right'; if (left || right) { c.beginPath(); c.moveTo(w * 0.52, h * 0.78); c.lineTo(w * (left ? 0.42 : 0.62), h * 0.68); c.stroke(); arrow(c, r.dir, w * (left ? 0.4 : 0.64), h * 0.66, h * 0.15, '#fff'); }
      pair(c, [r.km, r.en], left ? w * 0.05 : right ? w * 0.7 : w * 0.2, left || right ? h * 0.44 : h * 0.07, left || right ? w * 0.26 : w * 0.64, left || right ? h * 0.27 : h * 0.29, { font: 'road', color: '#fff' }); } age(c, w, h, 0.2);
  },
  brown(c, w, h, o) { PAINT.road(c, w, h, { ...o, color: o.color || '#6f3524', text: { align: o.arrow === 'right' ? 'left' : 'right' } }); },
  plate(c, w, h, o) { // street name plate
    const g = ROAD[o.color] || ROAD.blue; c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffffff'; c.lineWidth = h * 0.03; if (o.color === 'navy') { round(c, h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1, h * 0.1); c.stroke(); } pair(c, [o.km, o.en], w * 0.06, h * 0.12, w * 0.88, h * 0.78, { font: 'koulen', color: '#fff', split: 0.6, enScale: 0.95 }); age(c, w, h, 0.2);
  },
  entry(c, w, h, o) { // place name at the edge of a town; out: the red slash
    rim(c, w, h, '#f7f5ee', o.out ? '#22242a' : '#c4231f', 0.08, 0.055); pair(c, [o.km, o.en], w * 0.09, h * 0.14, w * 0.82, h * 0.72, { font: 'road', color: '#1b1d22' }); if (o.out) { c.strokeStyle = '#c4231f'; c.lineWidth = h * 0.05; c.beginPath(); c.moveTo(w * 0.05, h * 0.92); c.lineTo(w * 0.95, h * 0.08); c.stroke(); } age(c, w, h, 0.4);
  },
  station(c, w, h, o) { // the blue board of a railway halt: white scalloped edge, Khmer only
    fill(c, w, h, '#f2f0e8'); c.fillStyle = o.ground || '#2a4fb0'; const r = h * 0.055, n = Math.round(w / (r * 2)), m = Math.round(h / (r * 2)); c.fillRect(r * 1.6, r * 1.6, w - r * 3.2, h - r * 3.2);
    for (let i = 0; i < n; i++) for (const y of [r * 1.6, h - r * 1.6]) { c.beginPath(); c.arc(((i + 0.5) * w) / n, y, r * 0.82, 0, 7); c.fill(); } for (let i = 0; i < m; i++) for (const x of [r * 1.6, w - r * 1.6]) { c.beginPath(); c.arc(x, ((i + 0.5) * h) / m, r * 0.82, 0, 7); c.fill(); }
    pair(c, [o.km, o.en], w * 0.1, h * 0.2, w * 0.8, h * 0.6, { font: 'moul', color: '#fff' }); age(c, w, h, 0.5);
  },
  halt(c, w, h, o) { fill(c, w, h, o.ground || '#16205a'); put(c, o.km, w * 0.04, h * 0.1, w * 0.92, h * 0.5, { font: 'moul', color: '#eef0f6' }); if (o.en) latin(c, o.en, w * 0.13, h * 0.66, w * 0.74, h * 0.2, { color: '#eef0f6' }); age(c, w, h, 0.3); }, // the station of Battambang today
  welcome(c, w, h, o) { // round-topped or square blue board, old white paint
    fill(c, w, h, o.ground || '#2b62ac', '#24549a'); const two = o.rows; if (two) two.forEach((r, i) => pair(c, [r.km, r.en], w * 0.1, h * (0.1 + (0.84 * i) / two.length), w * 0.8, (h * 0.76) / two.length, { font: 'moul', color: '#f5f6f2' })); else pair(c, [o.km, o.en], w * 0.1, h * 0.16, w * 0.8, h * 0.68, { font: 'moul', color: '#f5f6f2', split: 0.6 }); age(c, w, h, 0.9);
  },
  paint(c, w, h, o) { // brushed by hand on tin or planks: each letter a little heavy, no frame or a wobbly one
    const [g, fg, , en] = SHOP[o.color] || SHOP.yellow, r = seeded(o.seed || 3); fill(c, w, h, g); c.save(); c.globalAlpha = 0.12; for (let i = 0; i < 40; i++) { c.strokeStyle = i % 2 ? '#fff' : '#000'; c.lineWidth = 1 + r() * h * 0.02; const y = r() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + r() * 6 - 3, w * 0.6, y + r() * 6 - 3, w, y + r() * 6 - 3); c.stroke(); } c.restore();
    c.strokeStyle = fg; c.lineWidth = h * 0.025; c.beginPath(); const e = h * 0.06; for (const [i, [x, y]] of [[e, e], [w * 0.5, e * 0.8], [w - e, e * 1.2], [w - e * 1.1, h - e], [w * 0.4, h - e * 0.8], [e * 1.1, h - e * 1.1]].entries()) i ? c.lineTo(x, y) : c.moveTo(x, y); c.closePath(); c.stroke();
    c.translate(w / 2, h / 2); c.rotate((r() - 0.5) * 0.03); c.translate(-w / 2, -h / 2); const lh = o.en ? 0.26 : 0; put(c, o.km, w * 0.08, h * 0.12, w * 0.84, h * (0.74 - lh), { font: 'hand', color: fg, weight: 0.045 }); if (o.en) latin(c, o.en, w * 0.12, h * 0.7, w * 0.76, h * 0.15, { color: en, font: 'hand', weight: 0.03 }); age(c, w, h, 0.8, o.seed);
  },
  banner(c, w, h, o) { // cloth across a street or on a gate: a vine at both edges
    fill(c, w, h, o.ground || '#b3161c'); const b = h * 0.13, gold = o.gold || '#ffd24a'; vine(c, 0, h * 0.02, w, b, gold); c.save(); c.translate(0, h); c.scale(1, -1); vine(c, 0, h * 0.02, w, b, gold); c.restore(); pair(c, [o.km, o.en], w * 0.05, h * 0.2, w * 0.9, h * 0.6, { font: 'moul', color: o.ink || '#ffe27a', enColor: '#ffffff' });
  },
  gate(c, w, h, o) { fill(c, w, h, o.ground || '#8f1d1a'); c.strokeStyle = '#e3ab36'; c.lineWidth = h * 0.05; c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); pair(c, [o.km, o.en], w * 0.06, h * 0.17, w * 0.88, h * 0.66, { font: 'moul', color: '#f3c65a' }); age(c, w, h, 0.3); }, // name panel over a wat gate
  notice(c, w, h, o) { rim(c, w, h, o.ground || '#f4f3ec', o.edge || '#9aa0a4', 0.03, 0.02); if (o.rows) { const n = o.rows.length; o.rows.forEach((r, i) => put(c, r.km || r.en, w * 0.06, h * (0.1 + (0.8 * i) / n), w * 0.88, (h * 0.8 * 0.74) / n, { font: 'road', color: o.ink || '#1d2024' })); } else pair(c, [o.km, o.en], w * 0.07, h * 0.16, w * 0.86, h * 0.68, { font: 'road', color: o.ink || '#1d2024' }); age(c, w, h, 0.4); },
  helmet(c, w, h, o) { // road safety billboard: two riders with helmets, our own picture
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3f9fdd'); g.addColorStop(0.62, '#cfeaf5'); g.addColorStop(0.63, '#7a7f86'); g.addColorStop(1, '#5a5f66'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffd23f'; c.setLineDash([h * 0.1, h * 0.08]); c.lineWidth = h * 0.02; c.beginPath(); c.moveTo(0, h * 0.86); c.lineTo(w, h * 0.86); c.stroke(); c.setLineDash([]);
    const s = h * 0.17, R = (x, y, col, hel) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y + s * 1.55, s * 0.62, s * 1.0, 0, 0, 7); c.fill(); c.fillStyle = '#d99f72'; c.beginPath(); c.arc(x, y, s * 0.62, 0, 7); c.fill(); c.fillStyle = hel; c.beginPath(); c.arc(x, y - s * 0.06, s * 0.76, Math.PI * 0.96, Math.PI * 0.04); c.lineTo(x + s * 0.62, y + s * 0.02); c.lineTo(x - s * 0.5, y + s * 0.02); c.lineTo(x - s * 0.52, y + s * 0.36); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(x - s * 0.22, y - s * 0.45, s * 0.2, s * 0.1, -0.5, 0, 7); c.fill(); c.strokeStyle = c.fillStyle = '#26282e'; c.lineWidth = s * 0.07; c.lineCap = 'round'; c.beginPath(); c.arc(x + s * 0.08, y + s * 0.18, s * 0.26, 0.25, Math.PI - 0.25); c.stroke(); for (const k of [-0.16, 0.34]) { c.beginPath(); c.arc(x + k * s, y + s * 0.12, s * 0.07, 0, 7); c.fill(); } };
    const wheel = (x) => { c.fillStyle = '#22252b'; c.beginPath(); c.arc(x, h * 0.84, h * 0.1, 0, 7); c.fill(); c.fillStyle = '#c8ccd2'; c.beginPath(); c.arc(x, h * 0.84, h * 0.055, 0, 7); c.fill(); }; wheel(w * 0.08); wheel(w * 0.32); R(w * 0.12, h * 0.34, '#ffffff', '#e8447a'); R(w * 0.215, h * 0.4, '#ffe08a', '#1f6fd0');
    c.fillStyle = '#d3262b'; c.beginPath(); c.moveTo(w * 0.05, h * 0.68); c.lineTo(w * 0.2, h * 0.7); c.quadraticCurveTo(w * 0.235, h * 0.76, w * 0.27, h * 0.56); c.lineTo(w * 0.3, h * 0.54); c.lineTo(w * 0.325, h * 0.78); c.quadraticCurveTo(w * 0.24, h * 0.9, w * 0.1, h * 0.82); c.closePath(); c.fill(); c.strokeStyle = '#22252b'; c.lineWidth = h * 0.022; c.beginPath(); c.moveTo(w * 0.25, h * 0.53); c.lineTo(w * 0.29, h * 0.5); c.stroke(); c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(w * 0.306, h * 0.57, h * 0.03, 0, 7); c.fill();
    const [a, b] = o.km.split(' '), t = { font: 'moul', color: '#c3201c', edge: '#ffffff', edgeW: 0.07 }; put(c, a, w * 0.4, h * 0.1, w * 0.56, h * 0.27, t); put(c, b, w * 0.4, h * 0.42, w * 0.56, h * 0.25, t); latin(c, o.en, w * 0.42, h * 0.88, w * 0.54, h * 0.07, { color: '#fff' });
  },
  stop(c, w, h, o) { fill(c, w, h, '#b81f22'); const s = w * 0.5, e = (k) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; c.lineTo(s + Math.cos(a) * s * k * 1.082, s + Math.sin(a) * s * k * 1.082); } c.closePath(); }; e(0.95); c.strokeStyle = '#fff'; c.lineWidth = w * 0.028; c.stroke(); put(c, o.km, w * 0.13, h * 0.24, w * 0.74, h * 0.36, { font: 'koulen', color: '#fff' }); latin(c, o.en, w * 0.27, h * 0.67, w * 0.46, h * 0.13, { color: '#fff' }); age(c, w, h, 0.2); },
  disc(c, w, h, o) { fill(c, w, h, '#f4f4ee'); c.fillStyle = o.ground || '#1f56b8'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.455, 0, 7); c.fill(); if (o.dir) arrow(c, o.dir, w / 2, h / 2, w * 0.6, '#fff'); else pair(c, [o.km, o.en], w * 0.1, h * 0.3, w * 0.8, h * 0.4, { font: 'koulen', color: '#fff' }); }, // round command sign
  limit(c, w, h, o) { fill(c, w, h, '#c4231f'); c.fillStyle = '#f7f5ee'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.385, 0, 7); c.fill(); put(c, String(o.n ?? 40), w * 0.2, h * 0.3, w * 0.6, h * 0.4, { font: 'latin', color: '#1b1d22' }); },
  warn(c, w, h, o) { // yellow diamond: painted upright here, the board is turned by 45°
    fill(c, w, h, '#ffd500'); c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 4); c.scale(w / 100, w / 100); c.restore(); c.strokeStyle = '#1b1d22'; c.lineWidth = w * 0.03; round(c, w * 0.045, h * 0.045, w * 0.91, h * 0.91, w * 0.05); c.stroke(); c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 4); c.scale(w / 100, w / 100); c.fillStyle = c.strokeStyle = '#1b1d22'; c.lineCap = c.lineJoin = 'round'; (PICTO[o.pic] || PICTO.bend)(c); c.restore(); age(c, w, h, 0.2);
  },
  text(c, w, h, o) { fill(c, w, h, o.ground || '#fff'); pair(c, [o.km, o.en], w * 0.06, h * 0.12, w * 0.88, h * 0.76, { font: o.font || 'koulen', color: o.ink || '#111' }); if (o.age) age(c, w, h, o.age); },
};
// pictures on the yellow diamonds, in a box from -50 to 50
const path = (c, pts, w = 0) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (w) { c.lineWidth = w; c.stroke(); } else { c.closePath(); c.fill(); } };
const PICTO = {
  bend(c) { path(c, [[-10, 28], [-10, 6], [10, -8], [10, -16]], 9); path(c, [[10, -32], [22, -12], [-2, -12]]); },
  twisty(c) { path(c, [[0, 30], [-8, 20], [8, 8], [-8, -4], [6, -14], [4, -18]], 8); path(c, [[2, -34], [14, -16], [-9, -17]]); },
  hill(c) { path(c, [[-34, 16], [30, 16], [30, -8]]); c.save(); c.translate(-6, -8); c.rotate(-0.36); c.fillRect(-14, -8, 26, 9); c.fillRect(-6, -14, 14, 8); c.beginPath(); c.arc(-8, 3, 4, 0, 7); c.arc(8, 3, 4, 0, 7); c.fill(); c.restore(); },
  cow(c) { c.beginPath(); c.ellipse(2, -4, 21, 10, 0, 0, 7); c.fill(); path(c, [[-18, -8], [-32, -14], [-36, -4], [-28, 0], [-18, -1]]); path(c, [[-30, -13], [-34, -22]], 3); path(c, [[8, -12], [14, -18], [20, -8]]); for (const x of [-13, -7, 13, 19]) c.fillRect(x, 0, 4.5, 21); path(c, [[22, -7], [27, 8]], 2.5); },
  children(c) { for (const [x, s] of [[-12, 1], [13, 0.85]]) { c.save(); c.translate(x, 6 - 6 * (1 - s)); c.scale(s, s); c.beginPath(); c.arc(0, -25, 6.5, 0, 7); c.fill(); path(c, [[-6, -16], [6, -16], [8, 4], [-8, 4]]); path(c, [[-3, 3], [-9, 22]], 5); path(c, [[3, 3], [9, 21]], 5); path(c, [[-6, -13], [-14, 0]], 4); path(c, [[6, -13], [14, -2]], 4); c.restore(); } },
  rocks(c) { path(c, [[-32, 24], [-32, -26], [-14, -20], [-6, 0], [4, 24]]); for (const [x, y, r] of [[6, -14, 6], [15, 2, 5], [21, 18, 6]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } },
  slippery(c) { c.fillRect(-12, -28, 24, 14); c.fillRect(-16, -18, 32, 12); path(c, [[-10, -2], [-16, 8], [-4, 16], [-12, 28]], 4); path(c, [[10, -2], [4, 8], [16, 16], [8, 28]], 4); },
  fence(c) { for (const y of [-4, 10]) c.fillRect(-32, y, 64, 5); for (const x of [-26, -13, 0, 13, 26]) path(c, [[x - 3.5, 24], [x - 3.5, -14], [x, -20], [x + 3.5, -14], [x + 3.5, 24]]); },
  bump(c) { path(c, [[-34, 14], [-18, 14], [-9, 2], [0, -2], [9, 2], [18, 14], [34, 14], [34, 20], [-34, 20]]); },
};
export const PICTURES = Object.keys(PICTO);

/** a stand-alone texture of a board, for things built elsewhere (start gate, façade). w, h in metres; ppm: pixels a metre */
export function boardTexture({ style = 'shop', w = 3, h = 1, ppm = 128, ...o }) {
  const cv = document.createElement('canvas'); cv.width = Math.min(2048, Math.round(w * ppm)); cv.height = Math.round((cv.width * h) / w); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const q = resolve(o); whenLettered(() => { const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.save(); PAINT[style](c, cv.width, cv.height, q); c.restore(); t.needsUpdate = true; }); return t;
}
const none = (o) => o.en === null || o.en === false;
export const resolve = (o) => { const [km, en] = word(o.km, o.en); return { ...o, km, en: none(o) ? '' : en, ...(o.rows ? { rows: o.rows.map((r) => { const [a, b] = word(r.km, r.en); return { ...r, km: a, en: none(r) ? '' : b }; }) } : {}) }; };

/** one canvas for every painted surface of a course: region(key, w, h, draw) → { x, y, w, h } in pixels. Grows downwards */
export class Atlas {
  constructor({ width = 2048, scale = 1 } = {}) {
    this.W = width; this.scale = scale; this.H = 256; this.jobs = []; this.map = new Map(); this.y = 0; this.shelves = [];
    this.cv = document.createElement('canvas'); this.cv.width = width; this.cv.height = this.H; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.tex.flipY = false; this.size = new THREE.Vector2(1 / width, 1 / this.H);
    this.white = this.region('white', 24, 24, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); });
  }
  region(key, w, h, draw) {
    if (this.map.has(key)) return this.map.get(key);
    const pad = 6; w = Math.max(8, Math.round(w * this.scale)); h = Math.max(8, Math.round(h * this.scale)); if (w > this.W - 2 * pad) { h = Math.round((h * (this.W - 2 * pad)) / w); w = this.W - 2 * pad; }
    const H = h + 2 * pad, L = w + 2 * pad; let f = this.shelves.filter((q) => q.h >= H && q.h <= H * 1.35 && q.x + L <= this.W).sort((m, n) => m.h - n.h)[0]; // rows of about the same height
    if (!f) { f = { x: 0, y: this.y, h: Math.ceil(H / 16) * 16 }; this.y += f.h; this.shelves.push(f); if (this.y > this.H) this.grow(this.y); } const r = { x: f.x + pad, y: f.y + pad, w, h }; f.x += L;
    this.map.set(key, r); this.jobs.push({ r, draw }); this.paint(r, draw); if (!ready) again.add(this.redo ||= () => { for (const j of this.jobs) this.paint(j.r, j.draw); }); return r;
  }
  grow(need) {
    let H = this.H; while (H < need) H *= 2; if (H > 4096) console.warn('khmer: too many different boards'); const old = this.cv; this.cv = document.createElement('canvas'); this.cv.width = this.W; this.cv.height = this.H = H; this.cv.getContext('2d').drawImage(old, 0, 0);
    this.tex.dispose(); this.tex.image = this.cv; this.tex.source = new THREE.TextureSource(this.cv); this.tex.needsUpdate = true; this.size.set(1 / this.W, 1 / H);
  }
  paint(r, draw) {
    const c = this.cv.getContext('2d'), p = 6; c.save(); c.setTransform(1, 0, 0, 1, r.x, r.y); c.beginPath(); c.rect(0, 0, r.w, r.h); c.clip(); draw(c, r.w, r.h); c.restore();
    c.save(); c.imageSmoothingEnabled = false; const { x, y, w, h } = r, I = (a, b, d, e, q, s, f, g) => c.drawImage(this.cv, a, b, d, e, q, s, f, g); // carry the edge outwards, so small mip levels stay clean
    I(x, y, 1, h, x - p, y, p, h); I(x + w - 1, y, 1, h, x + w, y, p, h); I(x - p, y, w + 2 * p, 1, x - p, y - p, w + 2 * p, p); I(x - p, y + h - 1, w + 2 * p, 1, x - p, y + h, w + 2 * p, p); c.restore(); this.tex.needsUpdate = true;
  }
}
