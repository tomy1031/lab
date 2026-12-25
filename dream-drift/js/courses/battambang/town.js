// courses/battambang/town.js — the old town on the river: residence, station, Street 1, Phsar Nat, the old bridge, the promenade,
// Ta Dambong on his painted circle, the start gate.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as khmer from '../khmer.js';
import { Shape, SURF } from '../../track/kit/index.js';
import { SURF_SIZE } from '../../track/kit/core.js';
import { canvasTexture } from '../../engine/util.js';
import { hero } from './hero.js';
import { SPOTS, LEVEL } from './map.js';

const y = LEVEL.town;

/** 8:02, as it has said for years */
function clockFace() {
  return canvasTexture(256, (c, s) => {
    const r = s / 2; c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, s, s); c.translate(r, r); c.fillStyle = c.strokeStyle = '#1c1c1c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${s * 0.13}px "Arial", sans-serif`;
    for (let i = 0; i < 60; i++) { c.save(); c.rotate((i / 60) * Math.PI * 2); c.fillRect(-(i % 5 ? 1 : 2.5), -r * 0.95, i % 5 ? 2 : 5, i % 5 ? r * 0.05 : r * 0.09); c.restore(); }
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; c.fillText(String(i), Math.sin(a) * r * 0.72, -Math.cos(a) * r * 0.72 + s * 0.008); }
    const hand = (a, l, w) => { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-w, r * 0.12); c.lineTo(-w * 0.45, -l); c.lineTo(w * 0.45, -l); c.lineTo(w, r * 0.12); c.fill(); c.restore(); };
    hand(((8 + 2 / 60) / 12) * Math.PI * 2, r * 0.5, s * 0.026); hand((2 / 60) * Math.PI * 2, r * 0.78, s * 0.018); c.beginPath(); c.arc(0, 0, s * 0.03, 0, 7); c.fill();
  }, { repeat: false });
}

/** paving that follows the road: bands [{ d0, d1 (metres outside the wall), c, surf }] from one lap fraction to another */
export function strip(K, { from, to, side, bands, lift = 0.05, every = 4 }) {
  const t = K.ctx.track, span = (to > from ? to - from : 1 - from + to) * t.N, n = Math.ceil((span * t.step) / every), pos = [], nor = [], col = [], uv = [], surf = [], idx = [], c = new THREE.Color();
  for (const b of bands) {
    const id = SURF[b.surf || 'blocks'], k = 1 / SURF_SIZE[id]; c.set(b.c); const o = pos.length / 3; let run = 0, px = null, pz = null;
    for (let i = 0; i <= n; i++) {
      const p = from * t.N + (span * i) / n, q = ((Math.round(p) % t.N) + t.N) % t.N;
      for (const d of [b.d0, b.d1]) { const a = t.pointAt(p, side * (t.wallD(q) + d)); if (d === b.d0) { if (px !== null) run += Math.hypot(a.x - px, a.z - pz); px = a.x; pz = a.z; } pos.push(a.x, Math.max(K.height(a.x, a.z), LEVEL.town - 0.05) + lift, a.z); nor.push(0, 1, 0); col.push(c.r, c.g, c.b); uv.push(run * k, d * k); surf.push(id, 30, 0, 255); }
      if (i < n) { const v = o + i * 2; if (side > 0) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); else idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
    }
  }
  const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('color', F(col, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('aSurf', new THREE.Uint8BufferAttribute(surf, 4, true)); g.setIndex(idx);
  { const N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), P = g.attributes.position; if (idx.length) { a.fromBufferAttribute(P, idx[1]).sub(b.fromBufferAttribute(P, idx[0])); const e = new THREE.Vector3().fromBufferAttribute(P, idx[2]).sub(b); if (a.cross(e).y < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); } void N; }
  const m = new THREE.Mesh(g, K.solid()); m.receiveShadow = true; m.name = 'paving'; return K.add(m);
}
const flat = (F, shape, c, surf, lift = 0.04) => shape(F, { c, surf, gloss: 0.08 }, y + lift); // all floors are one mesh

/** a board seen from both sides */
const both = (g) => mergeGeometries([g, g.clone().rotateY(Math.PI)]);
// the gate over the start line: two slim posts and a flat board, as at the entrance of a Cambodian town
function startGate(ctx) {
  const { track } = ctx, G = new THREE.Group(), W = track.wallD(0) + 1.1, H = 8.2, w = 15, s = new Shape(), BLUE = '#17357c', GOLD = '#e0a92e', WHITE = '#efece2';
  for (const q of [-1, 1]) { s.box(1.1, 0.7, 1.1, { at: [q * W, 0.35, 0], c: '#b7ae9f', surf: 'concrete', bevel: 0.06 }).box(0.62, H + 1.9, 0.62, { at: [q * W, (H + 1.9) / 2, 0], c: WHITE, surf: 'plaster', bevel: 0.05 }).box(0.8, 0.24, 0.8, { at: [q * W, 1.9, 0], c: GOLD, gloss: 0.5, metal: 0.3 }).box(0.8, 0.24, 0.8, { at: [q * W, H + 1.7, 0], c: GOLD, gloss: 0.5, metal: 0.3 }); s.lathe([[0.3, 0], [0.4, 0.2], [0.22, 0.5], [0.26, 0.62], [0.08, 1.0], [0.02, 1.5]], { at: [q * W, H + 1.86, 0], c: GOLD, gloss: 0.55, metal: 0.35, seg: 12 }); s.box(0.5, 3.0, 0.1, { at: [q * W, 4.0, 0.34], c: BLUE, gloss: 0.3 }).box(0.5, 3.0, 0.1, { at: [q * W, 4.0, -0.34], c: BLUE, gloss: 0.3 }); }
  for (const [yy, h] of [[H - 1.75, 0.18], [H + 1.55, 0.18]]) s.box(W * 2, h, 0.34, { at: [0, yy, 0], c: WHITE, metal: 0.2, gloss: 0.4 });
  for (let i = -9; i <= 9; i++) if (Math.abs(i) > 5) s.tube([[i * W / 9.5, H - 1.7, 0], [(i + (i > 0 ? 1 : -1) * 0.8) * W / 9.5, H + 1.5, 0]], 0.05, { c: WHITE });
  s.box(w + 0.5, 3.0, 0.3, { at: [0, H - 0.1, 0], c: GOLD, gloss: 0.5, metal: 0.3, bevel: 0.05 }).box(6.6, 1.25, 0.26, { at: [0, H + 2.1, 0], c: GOLD, gloss: 0.5, metal: 0.3, bevel: 0.05 });
  s.box(6.4, 1.3, 0.5, { at: [0, H - 2.75, 0], c: '#20242e', gloss: 0.4, bevel: 0.12 }); for (const q of [-2.4, 2.4]) s.box(0.14, 0.8, 0.14, { at: [q, H - 1.9, 0], c: '#20242e' });
  const K = ctx.kit.open(ctx), body = new THREE.Mesh(s.geometry(), K.solid()); body.castShadow = body.receiveShadow = true; G.add(body);
  const face = (o, bw, bh, yy) => { const m = new THREE.MeshStandardMaterial({ map: khmer.boardTexture({ style: 'gate', ground: BLUE, w: bw, h: bh, ppm: 110, ...o }), roughness: 0.45 }), g = new THREE.PlaneGeometry(bw, bh).translate(0, yy, 0.17); G.add(new THREE.Mesh(both(g), m)); };
  face({ km: 'battambang' }, w, 2.6, H - 0.1); face({ km: 'welcome', en: null }, 6.2, 0.95, H + 2.1);
  const lamps = []; for (let i = 0; i < 3; i++) { const m = new THREE.MeshStandardMaterial({ color: '#2b1512', roughness: 0.2, emissive: '#000000' }); lamps.push(m); G.add(new THREE.Mesh(mergeGeometries([new THREE.CircleGeometry(0.46, 24).translate((i - 1) * 2, H - 2.75, 0.27), new THREE.CircleGeometry(0.46, 24).rotateY(Math.PI).translate((i - 1) * 2, H - 2.75, -0.27)]), m)); }
  G.userData.setLights = (n) => lamps.forEach((m, i) => { const go = n >= 4, on = go || i < n; m.emissive.set(on ? (go ? '#20ff70' : '#ff2a14') : '#000000'); m.emissiveIntensity = on ? 3 : 0; m.color.set(on ? (go ? '#7dffb0' : '#ff8a70') : '#2b1512'); });
  G.userData.update = () => {}; G.name = 'gate'; track.placeOn(G, 0, 0, 0); return G;
}

export function buildTown(ctx, K) {
  const S = SPOTS, one = (node, at, o, file = 'town') => hero(K, file, node, [{ y, ...at }], o), HALF = Math.PI / 2;
  one('station', S.station, { near: 110 });
  { const m = new THREE.Mesh(new THREE.CircleGeometry(0.74, 32), new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.5 })); m.position.set(S.station.x, y + 5.35, S.station.z + 6.64); K.add(m); }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.22), new THREE.MeshStandardMaterial({ map: khmer.boardTexture({ style: 'station', km: 'battambang', en: null, w: 3.5, h: 1.22, ppm: 160 }), roughness: 0.5 })); m.position.set(S.station.x, y + 7.62 + 0.65, S.station.z + 6.5); K.add(m); K.stationBoard = m; }
  one('market', S.market, { near: 90 }); one('residence', S.residence, { near: 90 }); one('gate', { x: -27, z: -15.6 }, { near: 50 }); one('bridge', { ...S.bridge, y: LEVEL.river - 0.2 }, { near: 60 });
  const kinds = [[], [], [], [], []]; [0, 1, 0, 4, 2, 0, 3, 0, 4, 1, 0, 2, 4, 0, 1, 3].forEach((k, i) => kinds[k].push({ x: S.shops.x0 + 2.14 + i * 4.28, z: S.shops.z, y }));
  [2, 0, 3, 1, 0, 4, 1].forEach((k, i) => kinds[k].push({ x: 62 + i * 4.28, z: -58, y }));   // the next street, seen through the gaps
  kinds.forEach((l, k) => hero(K, 'town', 'bay' + k, l, { near: 60 }));
  one('statue', { x: S.statue.x, z: S.statue.z, ry: -HALF }, { near: 60 }, 'statue'); one('plaza', { x: S.statue.x, z: S.statue.z, ry: -HALF }, { near: 60 }, 'statue');
  one('sampov', { ...S.sampov, y: -2, ry: 1.13 }, { near: 900 }, 'rails');
  ctx.add(startGate(ctx));

  // ground: the promenade of patterned tiles along the river, the worn forecourt of the station, the pavement of Street 1
  strip(K, { from: 0.945, to: 0.128, side: 1, bands: [{ d0: 0.4, d1: 1.3, c: '#8A6670', surf: 'blocks' }, { d0: 1.3, d1: 5.4, c: '#c3a072', surf: 'blocks' }, { d0: 5.4, d1: 6.3, c: '#8A6670', surf: 'blocks' }, { d0: 6.3, d1: 6.7, c: '#b9b2a2', surf: 'concrete' }] });
  const F = new Shape();
  flat(F, (s, o, h) => s.box(56, 0.06, 50, { at: [22, h, -46], bevel: 0, ...o }), '#a2978a', 'concrete');
  flat(F, (s, o, h) => { for (let i = 0; i < 28; i++) s.box(1.95, 0.24, 0.3, { at: [-5 + i * 2, h, -21.3], bevel: 0.03, ...o, c: i % 2 ? '#f0ece2' : '#c23a30' }); }, '#fff', 'concrete');
  flat(F, (s, o, h) => s.box(62, 0.12, 2.6, { at: [54, h, -15.7], bevel: 0.02, ...o }), '#b3a596', 'blocks', 0);
  flat(F, (s, o, h) => s.box(30, 0.06, 66, { at: [118, h, -52], bevel: 0, ...o }), '#8f8a80', 'concrete');
  K.place(F, [{ x: 0, y: 0, z: 0 }], { cast: false, name: 'floor' });
}
