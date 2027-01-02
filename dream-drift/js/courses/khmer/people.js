// js/courses/khmer/people.js — one friendly figure in any pose: hands and feet are told where to go, elbows and knees follow.
// Same proportions as the spectators of ctx.kit.crowd (big round head), about 1.55 m tall. Also the cloth patterns people wear.
import * as THREE from 'three';

import { beast } from './sculpted.js';
const _k = new THREE.Color(), tinted = (c, k) => { _k.set(c).multiplyScalar(k); return '#' + _k.getHexString(); };
export const SKIN = ['#c98e62', '#b57a50', '#d6a076', '#a86c46'];
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();
/** middle joint of a two-part limb from s to e, bending towards hint */
function joint(s, e, a, b, hint) {
  A.set(...s); B.set(...e).sub(A); let d = B.length(); const max = (a + b) * 0.995; if (d > max) { B.multiplyScalar(max / d); d = max; } const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)); D.copy(B).normalize(); C.set(...hint).addScaledVector(D, -C.dot(D)).normalize();
  const m = A.clone().addScaledVector(D, x).addScaledVector(C, h), z = A.clone().add(B); return [m.toArray(), z.toArray()];
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---- cloth: painted once into the atlas ------------------------------------------------------------------------
const rnd = (s) => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
const CLOTH = {
  krama(c, w, h, [a, b]) { // yarn stripes both ways: dark on dark full, crossing white half, white on white clear
    c.fillStyle = b; c.fillRect(0, 0, w, h); const s = 8; c.fillStyle = a; c.globalAlpha = 0.55; for (let x = 0; x < w; x += s * 2) c.fillRect(x, 0, s, h); for (let y = 0; y < h; y += s * 2) c.fillRect(0, y, w, s); c.globalAlpha = 1;
  },
  floral(c, w, h, [a, b, d]) { c.fillStyle = a; c.fillRect(0, 0, w, h); const r = rnd(9); for (let i = 0; i < 0.36 * w; i++) { const x = r() * w, y = r() * h, q = 4 + r() * 5; c.fillStyle = i % 3 ? b : d; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.257) * q * 0.7, y + Math.sin(k * 1.257) * q * 0.7, q * 0.5, 0, 7); c.fill(); } c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(x, y, q * 0.35, 0, 7); c.fill(); } },
  stripe(c, w, h, [a, b]) { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 5, h); },
  plaid(c, w, h, [a, b, d]) { c.fillStyle = a; c.fillRect(0, 0, w, h); c.globalAlpha = 0.5; for (let i = 0; i < w; i += 26) { c.fillStyle = b; c.fillRect(i, 0, 9, h); c.fillRect(0, i, w, 9); c.fillStyle = d; c.fillRect(i + 15, 0, 3, h); c.fillRect(0, i + 15, w, 3); } c.globalAlpha = 1; },
};
/** wide: twice as wide as high, for once round a body */
export const cloth = (b, kind, colors, px = 128, wide = 1) => b.paint(`cloth|${kind}|${colors}|${wide}`, px * wide, px, (c, w, h) => CLOTH[kind](c, w, h, colors));
export const KRAMA = [['#9c1b34', '#f3ece4'], ['#2546a0', '#f3f0e8'], ['#25262c', '#efe9dc'], ['#1f7a4d', '#f3efe0'], ['#6b2a86', '#f3ecee']];
const wrapAt = (r, y0, y1, reps = 1) => (x, y, z) => { let u = (Math.abs(Math.atan2(x, z)) / Math.PI) * reps, v = ((y - y0) / (y1 - y0)) * reps; u -= Math.floor(u * 0.9999); v -= Math.floor(v * 0.9999); return [u, v]; };

/** one person into a Form. o: { hip: [x, y, z], lean (rad, forwards), hands: { l, r }, feet: { l, r } (world points of the form), elbows, knees (hints),
 *  shirt, pants, sleeves: 'short' | 'long', print: [kind, colors], skin, hair, hat, look: [turn, nod], wrap: 'skirt' | null, krama: index worn round the neck, s, q: 0 near 1 far } */
export function figure(b, o = {}) {
  const q = o.q || 0, seg = q ? 5 : 8, S = o.s ?? 1, hip = o.hip || [0, 0.70, 0], lean = o.lean || 0, sl = Math.sin(lean), cl = Math.cos(lean), skin = o.skin || SKIN[0], shirt = o.shirt || '#f4f4f0', pants = o.pants || '#2a3040', hair = o.hair || '#1d1715';
  const up = (x, y, z = 0) => [hip[0] + x * S, hip[1] + (y * cl - z * sl) * S, hip[2] + (y * sl + z * cl) * S], P = o.print && b.stage ? cloth(b, o.print[0], o.print[1], 128, 2) : null, cS = P ? '#ffffff' : shirt;
  const turnY = o.face || 0; // whole figure turned: the caller uses b.at
  // hips and torso
  b.at(hip, [lean, turnY, 0], S, () => {
    if (o.wrap !== 'none') b.lathe([[0.02, -0.12], [0.15, -0.09], [0.158, 0.02], [0.14, 0.1]], { seg: seg + 2, scale: [1.12, 1, 0.86], c: pants, surf: 'cloth' });
    b.lathe([[0.12, -0.05], [0.178, -0.055], [0.174, 0.0], [0.156, 0.1], [0.158, 0.3], [0.15, 0.4], [0.105, 0.465], [0.055, 0.49]], { seg: seg + 3, scale: [1.14, 1, 0.8], c: cS, surf: 'cloth', tex: P, rot: [0, Math.PI, 0], texAt: (x, y, z) => [Math.atan2(x, -z) / 6.2832 + 0.5, Math.max(0, Math.min(1, (y + 0.06) / 0.56))], tint: o.tint === 'shirt' ? 1 : 0 });
    if (o.krama !== undefined) { const K = cloth(b, 'krama', KRAMA[o.krama]); b.add(new THREE.TorusGeometry(0.105, 0.042, q ? 4 : 6, q ? 8 : 14), { at: [0, 0.475, 0.01], rot: [Math.PI / 2 - 0.15, 0, 0], c: '#ffffff', tex: K, surf: 'cloth' }); if (!q) b.box(0.1, 0.26, 0.022, { at: [0.07, 0.33, 0.135], rot: [-0.06, 0, 0.08], c: KRAMA[o.krama][0], surf: 'cloth', bevel: 0.006 }); }
  });
  if (o.pack) b.at(up(0, 0.24, -0.2), [lean, turnY, 0], S, () => { b.box(0.3, 0.36, 0.15, { c: o.pack, surf: 'cloth', bevel: 0.04 }); if (!q) b.box(0.22, 0.17, 0.05, { at: [0, -0.06, -0.085], c: o.pack, surf: 'cloth', bevel: 0.02 }); for (const k of [-1, 1]) b.box(0.045, 0.36, 0.02, { at: [k * 0.1, 0.02, 0.345], c: o.pack, bevel: 0.004 }); });
  // arms and legs
  for (const [k, n] of [[1, 'l'], [-1, 'r']]) {
    const sh = up(k * 0.175, 0.415), H = o.hands?.[n] || up(k * 0.24, 0.0, 0.06), [el, hd] = joint(sh, H, 0.255 * S, 0.245 * S, o.elbows?.[n] || [k * 0.55, -0.6, -0.55]), long = o.sleeves !== 'short';
    const swing = (at, amp, ph, fn) => (o.walk ? b.turning({ at, amp: amp * (o.stride ?? 1), rate: o.walk, phase: ph }, fn) : fn());
    swing(sh, o.pedal ? 0 : 0.32, k > 0 ? 0 : 2, () => {
    b.limb([sh, mix(sh, el, 0.8), ...(long ? [mix(el, hd, 0.12), mix(el, hd, 0.8)] : [mix(sh, el, 0.95)])], long ? [0.06 * S, 0.053 * S, 0.05 * S, 0.044 * S] : [0.064 * S, 0.062 * S, 0.062 * S], { c: cS, seg: seg - 1, surf: 'cloth', tint: o.tint === 'shirt' ? 1 : 0, ...(P ? { c: o.print[1][0] } : {}) });
    b.limb(long ? [mix(el, hd, 0.75), hd] : [mix(sh, el, 0.8), el, mix(el, hd, 0.2), hd], long ? 0.036 * S : [0.042 * S, 0.042 * S, 0.04 * S, 0.033 * S], { c: skin, seg: seg - 1 }); b.ball(0.05 * S, { at: hd, c: skin, seg: q ? 5 : 8 }); }); if (o.legs === false) continue;
    const hp = [hip[0] + k * 0.08 * S, hip[1] - 0.02 * S, hip[2]], F = o.feet?.[n] || [hp[0] + k * 0.02, 0.05, hip[2]], [kn, ft] = joint(hp, F, 0.37 * S, 0.36 * S, o.knees?.[n] || [k * 0.12, 0, 1]), bare = o.shorts;
    swing(hp, 0.42, k > 0 ? 2 : 0, () => {
    b.limb([hp, mix(hp, kn, 0.85), ...(bare ? [kn] : [mix(kn, ft, 0.15), mix(kn, ft, 0.86)])], bare ? [0.088 * S, 0.078 * S, 0.074 * S] : [0.085 * S, 0.072 * S, 0.068 * S, 0.056 * S], { c: pants, seg, surf: 'cloth' });
    b.limb([mix(kn, ft, bare ? 0 : 0.7), ft], [(bare ? 0.05 : 0.038) * S, 0.034 * S], { c: skin, seg: seg - 1 }); const down = o.toes || 0; b.ball([0.048 * S, 0.036 * S, 0.098 * S], { at: [ft[0], ft[1] - 0.018 * S, ft[2] + 0.045 * S], rot: [down, 0, 0], c: o.shoes || skin, seg: q ? 6 : 8, rows: 5 }); if (!q) b.box(0.098 * S, 0.018 * S, 0.21 * S, { at: [ft[0], ft[1] - 0.05 * S, ft[2] + 0.045 * S], rot: [down, 0, 0], c: '#2b2a2c', bevel: 0.006 }); });
  }
  if (o.wrap === 'skirt') b.lathe([[0.2, -0.62], [0.205, -0.6], [0.18, -0.25], [0.165, -0.04], [0.14, 0.06]], { at: hip, scale: [1.05 * S, S, 0.78 * S], seg: seg + 3, c: pants, surf: 'cloth' });
  // head
  const hc = up(0, 0.69, 0.02), [ty, tx] = o.look || [0, 0]; b.limb([up(0, 0.45), up(0, 0.56, 0.01)], 0.05 * S, { c: skin, seg: 6 });
  b.at(hc, [lean * 0.35 + tx, turnY + ty, o.tilt || 0], S * 0.98, () => head(b, { ...o, skin, hair, q })); return b;
}
/** the head alone, centre at the origin, looking along +z */
export function head(b, { skin, hair, hat, q = 0, hatColor, sleep = false, bun = false, long = false, shaved = false, kramaHat = 0 }) {
  const n = q ? 8 : 14; beast(b, 'head', q, [tinted(skin, 1.06), tinted(skin, 0.62), '#d8705c'], { gloss: 0.18 });
  if (!q) for (const k of [-1, 1]) {
    if (sleep) b.tube([[k * 0.1, 0.004, 0.15], [k * 0.068, -0.01, 0.165], [k * 0.036, 0.002, 0.17]], 0.006, { c: '#2a1e1c', seg: 4 });
    else { b.ball([0.026, 0.026, 0.012], { at: [k * 0.068, 0.004, 0.156], rot: [0, k * 0.32, 0], c: '#f6f1ea', gloss: 0.7, seg: 8, rows: 6 }); b.ball([0.0165, 0.022, 0.009], { at: [k * 0.066, 0.004, 0.1625], rot: [0, k * 0.3, 0], c: '#2a1a14', gloss: 0.85, seg: 8, rows: 5 }); b.ball([0.005, 0.006, 0.004], { at: [k * 0.06, 0.013, 0.171], c: '#ffffff', seg: 5, rows: 4 }); b.tube([[k * 0.1, 0.012, 0.144], [k * 0.082, 0.028, 0.158], [k * 0.056, 0.03, 0.168], [k * 0.04, 0.018, 0.169]], 0.006, { c: '#1d1412', seg: 4 }); }
    b.tube([[k * 0.108, 0.058, 0.138], [k * 0.076, 0.07, 0.156], [k * 0.04, 0.062, 0.166]], [0.004, 0.008, 0.006], { c: hair, seg: 4 });
  }
  if (!q) b.tube([[-0.042, -0.083, 0.153], [-0.018, -0.096, 0.163], [0.018, -0.096, 0.163], [0.042, -0.083, 0.153]], [0.004, 0.0085, 0.0085, 0.004], { c: '#a8483f', seg: 4 });
  const cap = (r, c, o = {}) => b.add(new THREE.SphereGeometry(1, n, q ? 4 : 6, 0, Math.PI * 2, 0, Math.PI * (o.cut || 0.5)), { scale: r, c, ...o });
  if (hat === 'helmet') { cap([0.222, 0.222, 0.225], hatColor || '#c4232a', { at: [0, 0.012, -0.012], rot: [-0.28, 0, 0], cut: 0.62, gloss: 0.85 }); b.tube([[-0.2, 0.05, 0.09], [-0.12, 0.075, 0.185], [0, 0.082, 0.212], [0.12, 0.075, 0.185], [0.2, 0.05, 0.09]], 0.014, { c: '#23252b', seg: 5, gloss: 0.5 }); if (!q) { b.tube([[-0.19, -0.03, 0.04], [-0.12, -0.16, 0.07], [0, -0.198, 0.075], [0.12, -0.16, 0.07], [0.19, -0.03, 0.04]], 0.011, { c: '#23252b', seg: 4 }); b.box(0.03, 0.02, 0.2, { at: [0, 0.232, -0.03], rot: [0.05, 0, 0], c: '#ffffff', gloss: 0.7, bevel: 0.008 }); } return b; }
  if (!shaved) beast(b, bun ? 'hairTail' : long ? 'hairLong' : 'hairShort', q, [tinted(hair, 1.5), tinted(hair, 0.55), tinted(hair, 3)], { gloss: 0.4, flat: hat ? 0.035 : 0 }); // pressed flat under a hat else cap([0.188, 0.196, 0.184], '#' + new THREE.Color(skin).multiplyScalar(0.74).getHexString(), { at: [0, 0.012, -0.008], rot: [-0.4, 0, 0] });
  const h = hatColor || '#3868b0';
  if (hat === 'cap') { cap([0.206, 0.18, 0.206], h, { at: [0, 0.052, -0.004], surf: 'cloth' }); b.ball([0.125, 0.018, 0.12], { at: [0, 0.06, 0.2], rot: [0.12, 0, 0], c: h, seg: 9, rows: 4 }); }
  if (hat === 'sun') { const C = b.stage && cloth(b, 'floral', ['#f3f0ea', '#4a5c8c', '#c05a78']); b.lathe([[0.31, -0.03], [0.3, -0.012], [0.21, 0.05], [0.2, 0.12], [0.15, 0.2], [0, 0.215]], { at: [0, 0.03, 0], seg: n, rot: [-0.05, 0, 0], c: '#ffffff', tex: C, texAt: wrapAt(0.3, -0.05, 0.22), surf: 'cloth' }); b.lathe([[0, 0.0], [0.3, -0.035]], { at: [0, 0.05, 0], seg: n, rot: [-0.05, 0, 0], c: '#a89f90', surf: 'cloth', scale: [1, -1, 1] }); }
  if (hat === 'straw') { b.lathe([[0.3, -0.01], [0.305, 0.008], [0.2, 0.05], [0.18, 0.17], [0.13, 0.22], [0, 0.225]], { at: [0, 0.05, 0], seg: n, rot: [-0.08, 0, 0], c: '#dcbf80', surf: 'thatch' }); b.lathe([[0.204, 0.05], [0.192, 0.095]], { at: [0, 0.052, 0], seg: n, rot: [-0.08, 0, 0], c: '#8d2a34' }); }
  if (hat === 'krama') { const K = b.stage && cloth(b, 'krama', KRAMA[kramaHat]); cap([0.212, 0.2, 0.212], '#ffffff', { at: [0, 0.03, -0.01], rot: [-0.25, 0, 0], cut: 0.56, tex: K, texAt: (x, y, z) => { const u = Math.abs(Math.atan2(x, z)) / Math.PI * 2, v = y * 0.99; return [u - Math.floor(u * 0.9999), Math.max(0, Math.min(1, v))]; }, surf: 'cloth' }); b.ball([0.075, 0.055, 0.05], { at: [0.08, 0.02, -0.205], c: KRAMA[kramaHat][0], seg: 7, surf: 'cloth' }); if (!q) b.box(0.07, 0.15, 0.02, { at: [0.12, -0.08, -0.19], rot: [0.1, 0, 0.2], c: KRAMA[kramaHat][0], bevel: 0.006, surf: 'cloth' }); }
  return b;
}
/** sitting on something h high, at the origin, facing +z */
export const sitting = (b, h, o = {}) => figure(b, { hip: [0, h + 0.1, 0], lean: 0.08, hands: { l: [0.14, h + 0.22, 0.3], r: [-0.14, h + 0.22, 0.3] }, feet: { l: [0.13, 0.05, 0.36], r: [-0.13, 0.05, 0.36] }, knees: { l: [0.3, 1, 0.8], r: [-0.3, 1, 0.8] }, ...o });
/** standing; arms down unless told otherwise */
export const standing = (b, o = {}) => { const S = o.s ?? 1; return figure(b, { hip: [0, 0.795 * S, 0], hands: { l: [0.25 * S, 0.74 * S, 0.06], r: [-0.25 * S, 0.74 * S, 0.06] }, feet: { l: [0.1 * S, 0.055 * S, 0], r: [-0.1 * S, 0.055 * S, 0] }, ...o }); };
/** walking on the spot; let khmer.drive() carry it: about 1.1 m/s goes with rate 5.2 */
export const walking = (b, o = {}) => standing(b, { walk: 5.2, elbows: { l: [0.4, 0, -1], r: [-0.4, 0, -1] }, ...o });
/** a monk: deep-folded robe to mid-calf, one shoulder bare or both covered, cloth bag, sandals; calm */
export function monk(b, { color = '#e0561a', walk = 0, umbrella = null, bare = false, q = 0, skin = SKIN[1], s = 1, bowl = false, look } = {}) {
  const n = q ? 9 : 22, rows = [[0.19, 0.30], [0.21, 0.235], [0.5, 0.2], [0.78, 0.185], [0.95, 0.18], [1.1, 0.175], [1.19, 0.12], [1.235, 0.062]], p = [], idx = [];
  figure(b, { hip: [0, 0.795 * s, 0], s, skin, shirt: color, pants: color, sleeves: 'short', shaved: true, wrap: 'none', q, walk, stride: 0.55, look, hands: umbrella ? { l: [0.2 * s, 1.02 * s, 0.2 * s], r: [-0.23 * s, 0.76 * s, 0.05] } : bowl ? { l: [0.07, 0.95 * s, 0.24 * s], r: [-0.07, 0.95 * s, 0.24 * s] } : { l: [0.23 * s, 0.76 * s, 0.05], r: [-0.23 * s, 0.76 * s, 0.05] }, feet: { l: [0.09 * s, 0.055 * s, 0], r: [-0.09 * s, 0.055 * s, 0] }, shoes: '#5a3a28' });
  rows.forEach(([y, r], i) => { for (let j = 0; j <= n; j++) { const a = (j / n) * Math.PI * 2, f = (1 - i / rows.length) * 0.055 + 0.02, w = r * (1 + f * Math.sin(a * 9 + i * 0.5) + f * 0.5 * Math.sin(a * 5 + 1)); p.push([Math.sin(a) * w * s * 1.08, y * s, Math.cos(a) * w * s * 0.86]); } });
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, d = a + n + 1; idx.push(a, a + 1, d + 1, a, d + 1, d); } b.mesh(p, idx, { c: (x, y, z, nx, ny, nz) => shadeOf(color, 0.82 + 0.2 * Math.abs(nz) + 0.06 * Math.sin(Math.atan2(x, z) * 9)), surf: 'cloth', sway: (x, y) => (y < 0.4 ? 0.06 : 0) });
  // the end of the robe thrown over the left shoulder; the bag on the right
  b.loft([[1.24, -0.02, 0.05, 0.12], [1.05, 0, 0.062, 0.17], [0.75, 0, 0.066, 0.175], [0.52, 0, 0.07, 0.15]].map(([y, z, w, h]) => ({ z: -y * s, y: z, w: w * s, h: h * s })), { rot: [Math.PI / 2, 0, 0], at: [0.13 * s, 0, 0], c: shadeOf(color, 0.86), surf: 'cloth', seg: q ? 6 : 10 }); if (!q) { b.tube([[0.1 * s, 1.23 * s, 0.06 * s], [-0.05 * s, 1.0 * s, 0.17 * s], [-0.2 * s, 0.72 * s, 0.05 * s]], 0.014 * s, { c: '#d9a03a', seg: 4 }); b.box(0.07 * s, 0.22 * s, 0.2 * s, { at: [-0.24 * s, 0.62 * s, 0.02], c: '#d98a1f', surf: 'cloth' }); }
  if (bowl) b.lathe([[0, 0], [0.09, 0.015], [0.115, 0.07], [0.1, 0.13], [0.085, 0.135], [0, 0.12]], { at: [0, 0.94 * s, 0.25 * s], c: '#2c2826', metal: 0.5, gloss: 0.5, seg: q ? 7 : 12 }); return umbrella ? b.at([0.2 * s, 1.0 * s, 0.2 * s], [-0.06, 0, 0], 1, () => umbrella(b)) : b;
}
const shadeOf = (c, k) => '#' + _k.set(c).multiplyScalar(k).getHexString();
/** clothes by who it is: figure(b, { ...outfit('vendor', i), … }) */
const FLORAL = [['#e9f0df', '#6f9a5c', '#b07aa8'], ['#d84a6a', '#ffd9a8', '#ffffff'], ['#3d6fb4', '#f2d06a', '#ffffff'], ['#f0c8d2', '#c2416a', '#6a9a5a'], ['#5b3a86', '#f2a0c0', '#ffe49a']];
export function outfit(who, i = 0) {
  const at = (a) => a[i % a.length], skin = SKIN[(i * 3 + 1) % SKIN.length];
  switch (who) {
    case 'driver': return { skin, shirt: at(['#e8772a', '#dfe3e0', '#5f86b8', '#b9a77c']), pants: at(['#a08a68', '#3a3f4a', '#6b6048']), hat: 'helmet', hatColor: at(['#2b2f38', '#c4232a', '#e9e7df', '#1f58a8']), shoes: '#4a3a30' };
    case 'man': return { skin, shirt: at(['#f1efe6', '#7fa6c8', '#c9b98a', '#8a5a4a']), print: at([null, ['plaid', ['#e7e3d6', '#7d93a8', '#8a3b3b']], null, ['stripe', ['#eceff2', '#7f94b4']]]), pants: at(['#4a4f58', '#6b5a42', '#2c3648']), sleeves: at(['short', 'long']), hat: at([null, 'cap', null, 'krama']), hatColor: at(['#2f5fa8', '#b3262b', '#4a5a3a']), kramaHat: i % 5 };
    case 'woman': return { skin, print: ['floral', at(FLORAL)], shirt: at(FLORAL)[0], pants: at(['#3f4a34', '#5a3a5c', '#7a2f3c', '#2f4a68']), sleeves: at(['short', 'long']), hat: at(['sun', null, 'krama', null]), kramaHat: (i + 1) % 5, long: i % 2 === 0, bun: i % 2 === 1 };
    case 'pupil': return { skin, shirt: '#fbfbf8', pants: '#1c2742', sleeves: 'short', shorts: i % 2 === 0, long: i % 2 === 1, wrap: null, s: 0.82 };
    case 'visitor': return { skin: at(['#e8b896', '#d6a076', '#8a5a3c']), shirt: at(['#e8c23a', '#58a8c8', '#e06a5a', '#f2f0ea']), pants: at(['#c9b48c', '#5a6a86']), sleeves: 'short', hat: at(['sun', 'cap', null]), hair: at(['#7a5230', '#1d1715', '#b08a50']) };
    default: return { skin };
  }
}
export { FLORAL, wrapAt };
