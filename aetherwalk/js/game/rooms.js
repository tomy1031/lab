// js/game/rooms.js — 部屋の中のつくり：木組みと漆喰、格子窓と差しこむ光、暖炉、棚、寝台、かけ布。頂点の色に陰を焼きこむ
import * as THREE from 'three';
import { part, merge, G } from '../world/geo.js';
import { makeFlame } from '../world/landmarks/common.js';

const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

export const ROOM_LIGHT = {
  morning: { sun: 0xffe2ae, k: 1.75, dir: [0.5, 0.75, -0.62], sky: 0xdfe4ee, gnd: 0xa87a50, amb: 1.0 },
  day: { sun: 0xffe9c6, k: 1.3, dir: [-0.6, 0.8, 0.25], sky: 0xe0d6c8, gnd: 0x9c7048, amb: 1.0 },
  night: { sun: 0xffb871, k: 1.05, dir: [-0.35, 0.8, 0.5], sky: 0xb98f68, gnd: 0x7c4c2c, amb: 0.92 },
  forge: { sun: 0xff9a4c, k: 1.45, dir: [0.1, 0.45, -0.9], sky: 0x9c8070, gnd: 0x9a4a22, amb: 0.9 },
};

/** 部屋を1つ作る。o = { W, D, H, type:'inn'|'guild'|'shop'|'smithy'|'bedroom', night } → { group, tick(dt), glows } */
export function buildRoom(ctx, o = {}) {
  const art = ctx.world.art, W = o.W || 8, D = o.D || 7, H = o.H || 3.4, type = o.type || 'inn', night = !!o.night;
  const g = new THREE.Group(); g.name = 'room';
  const P = [], F = [];                       // P：影のつく物  F：光る物
  const TH = { inn: { wood: 0x6a4224, dark: 0x452a16, wall: 0xe6d6b4, floor: 0x8a5c34, rug: 0x3c7a5e, rug2: 0xe8c878 }, bedroom: { wood: 0x74492a, dark: 0x4a2e1a, wall: 0xeadcc0, floor: 0x93643a, rug: 0x3f6f9a, rug2: 0xf0dca8 }, guild: { wood: 0x5c3a20, dark: 0x3a2414, wall: 0xcfb98f, floor: 0x75492a, rug: 0x284f78, rug2: 0xe2b858 }, shop: { wood: 0x70472a, dark: 0x482c18, wall: 0xdcc8a0, floor: 0x80542f, rug: 0x9a3440, rug2: 0xecca7c }, smithy: { wood: 0x4a3526, dark: 0x2e2119, wall: 0x857a70, floor: 0x5e5a58, rug: 0x6e3a24, rug2: 0xe09a4c } }[type] || {};
  const wood = col(TH.wood), dark = col(TH.dark), wall = col(TH.wall), floor = col(TH.floor);
  const wx = W / 2, wz = D / 2;
  // すみほど暗くする
  const occ = (p) => { const e = Math.min(wx - Math.abs(p.x), wz - Math.abs(p.z)), c = Math.min(p.y, H - p.y); return (0.62 + 0.38 * Math.min(1, Math.max(0, e) / 1.1)) * (0.7 + 0.3 * Math.min(1, Math.max(0, c) / 0.9)); };
  const box = (w, h, d, x, y, z, c, r, j) => P.push(part(G.box(w, h, d), { pos: [x, y, z], rot: r, jitter: j, color: (p, n) => { const k = (0.86 + 0.14 * hash(x * 3.1 + z * 7.7 + y)) * (0.85 + 0.15 * n.y); return [c[0] * k, c[1] * k, c[2] * k]; } }));
  const cyl = (rt, rb, h, s, x, y, z, c, r, extra) => P.push(part(G.cyl(rt, rb, h, s), Object.assign({ pos: [x, y, z], rot: r, color: c }, extra)));
  // 床：板を1まいずつ
  const n = Math.round(W / 0.34);
  for (let i = 0; i < n; i++) { const x = -wx + (i + 0.5) * (W / n); let z = -wz; let k = 0; while (z < wz) { const L = 1.3 + hash(i * 9.1 + k) * 1.5, zz = Math.min(wz, z + L), tint = 0.78 + 0.34 * hash(i * 3.3 + k * 1.7); P.push(part(new THREE.BoxGeometry(W / n - 0.012, 0.04, zz - z - 0.012, 1, 1, 3), { pos: [x, -0.02, (z + zz) / 2], color: (p) => { const q = occ(new THREE.Vector3(p.x, 0.6, p.z)) * tint; return [floor[0] * q, floor[1] * q, floor[2] * q]; } })); z = zz; k++; } }
  P.push(part(G.box(W, 0.02, D), { pos: [0, -0.05, 0], color: [dark[0] * 0.4, dark[1] * 0.4, dark[2] * 0.4] }));
  // 壁：漆喰（細かく分けて、陰をなめらかに）＋ 腰板 ＋ 柱
  const windows = o.windows || (type === 'smithy' ? [['e', 0.4]] : [['n', type === 'bedroom' ? -0.9 : 2.6], ['w', -0.6], ['e', 0.8]]);
  const holes = { n: [], s: [], e: [], w: [] }; for (const [s, c] of windows) holes[s].push(c);
  const wallPlane = (side) => {
    const L = side === 'n' || side === 's' ? W : D, sx = Math.round(L * 3), sy = Math.round(H * 3), geo = new THREE.PlaneGeometry(L, H, sx, sy);
    const m = new THREE.Matrix4(); const r = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 }[side], pos = { n: [0, H / 2, -wz], s: [0, H / 2, wz], e: [wx, H / 2, 0], w: [-wx, H / 2, 0] }[side];
    m.makeRotationY(r).setPosition(...pos);
    P.push(part(geo, { matrix: m, color: (p) => { const q = occ(new THREE.Vector3(side === 'e' || side === 'w' ? 0 : p.x, p.y, side === 'e' || side === 'w' ? p.z : 0)), k = q * (0.94 + 0.06 * hash(Math.round(p.x * 5) + Math.round(p.y * 5) * 3 + Math.round(p.z * 5) * 7)); return [wall[0] * k, wall[1] * k, wall[2] * k]; } }));
    const along = side === 'n' || side === 's', put = (u, y, w, h, d, c, off = 0.05) => { const s = side === 'n' || side === 'w' ? 1 : -1; if (along) box(w, h, d, u, y, (side === 'n' ? -wz : wz) + s * off, c); else box(d, h, w, (side === 'w' ? -wx : wx) + s * off, y, u, c); };
    put(0, 0.42, L, 0.84, 0.05, mixc(wood, dark, 0.25)); put(0, 0.87, L, 0.07, 0.1, wood, 0.06); for (let u = -L / 2 + 0.25; u < L / 2; u += 0.42) put(u, 0.42, 0.03, 0.8, 0.07, dark);
    const posts = Math.max(2, Math.round(L / 2.3)); for (let i = 0; i <= posts; i++) { const u = -L / 2 + (i / posts) * L; if (holes[side].some((h) => Math.abs(h - u) < 0.85)) continue; put(u, H / 2, 0.19, H, 0.13, dark, 0.05); }
    put(0, H - 0.1, L, 0.2, 0.15, dark, 0.06);
    for (const u of holes[side]) {      // 格子窓
      const pane = new THREE.PlaneGeometry(1.24, 1.18), mm = new THREE.Matrix4().makeRotationY(r), s = side === 'n' || side === 'w' ? 1 : -1; mm.setPosition(...(along ? [u, 1.78, (side === 'n' ? -wz : wz) + s * 0.012] : [(side === 'w' ? -wx : wx) + s * 0.012, 1.78, u]));
      F.push(part(pane, { matrix: mm, color: (p) => (night ? mixc([0.04, 0.07, 0.17], [0.09, 0.15, 0.3], (p.y - 1.2) / 1.2) : mixc([1.0, 0.86, 0.6], [1.15, 1.12, 1.05], (p.y - 1.2) / 1.2)) }));
      put(u - 0.67, 1.78, 0.1, 1.36, 0.13, wood); put(u + 0.67, 1.78, 0.1, 1.36, 0.13, wood); put(u, 2.42, 1.5, 0.1, 0.16, wood); put(u, 1.14, 1.6, 0.09, 0.24, wood, 0.11); for (const v of [-0.22, 0.22]) put(u + v, 1.78, 0.032, 1.2, 0.06, dark); for (const v of [-0.2, 0.2]) put(u, 1.78 + v, 1.24, 0.032, 0.06, dark);
      const cc = type === 'bedroom' ? [0.93, 0.95, 1] : col(TH.rug2); for (const q of [-1, 1]) for (let k = 0; k < 5; k++) put(u + q * (0.6 + k * 0.066), 1.8, 0.07, 1.3, 0.04 + 0.035 * (k % 2), cc.map((v) => v * (k % 2 ? 0.92 : 0.74)), 0.13 + (k % 2) * 0.02); put(u, 2.5, 1.8, 0.05, 0.05, dark, 0.15);
      if (along ? side === 'n' : true) { const px = along ? u : (side === 'w' ? -wx + 0.16 : wx - 0.16), pz = along ? -wz + 0.16 : u; cyl(0.075, 0.055, 0.12, 8, px + (along ? 0.42 : 0), 1.25, pz + (along ? 0 : 0.42), [0.62, 0.3, 0.17]); for (let k = 0; k < 7; k++) { const a = k * 2.4; P.push(part(G.ico(0.045, 0), { pos: [px + (along ? 0.42 : 0) + Math.cos(a) * 0.05, 1.36 + (k % 3) * 0.045, pz + (along ? 0 : 0.42) + Math.sin(a) * 0.05], color: k % 3 === 2 ? [0.95, 0.62, 0.7] : [0.24, 0.46, 0.17] })); } }
    }
  };
  wallPlane('n'); wallPlane('w'); wallPlane('e'); wallPlane('s');
  // 天井：板と梁
  P.push(part(new THREE.PlaneGeometry(W, D, 10, 8).rotateX(Math.PI / 2), { pos: [0, H, 0], color: (p) => { const q = 0.5 * occ(new THREE.Vector3(p.x, 1.4, p.z)); return [wood[0] * q, wood[1] * q, wood[2] * q]; } }));
  for (let z = -wz + 0.9; z < wz; z += 1.5) box(W, 0.2, 0.17, 0, H - 0.1, z, dark); box(0.24, 0.26, D, 0, H - 0.3, 0, dark);
  // しき物
  const rugW = o.rug?.[2] || W * 0.42, rugD = o.rug?.[3] || D * 0.45, rx = o.rug?.[0] || 0, rz = o.rug?.[1] || 0.1, r1 = col(TH.rug), r2 = col(TH.rug2);
  P.push(part(new THREE.PlaneGeometry(rugW, rugD, 48, 48).rotateX(-Math.PI / 2), { pos: [rx, 0.012, rz], color: (p) => { const u = Math.abs(p.x - rx) / (rugW / 2), v = Math.abs(p.z - rz) / (rugD / 2), m = Math.max(u, v); const d = Math.abs(m - 0.62) < 0.035 ? 0 : 1; return m > 0.93 ? r2 : m > 0.8 ? r1.map((c) => c * 0.62) : d < 0.12 ? r2.map((c) => c * 0.8) : r1; } }));
  for (const [q, c, y] of [[0.44, r2, 0.014], [0.37, r1.map((v) => v * 0.62), 0.016], [0.2, r2, 0.018]]) P.push(part(new THREE.CircleGeometry(q, 4).rotateX(-Math.PI / 2), { pos: [rx, y, rz], scale: [rugW / 2.6, 1, rugD / 2.6], color: c }));
  // 吊りランプ
  const lamps = o.lamps || [[-W * 0.27, -D * 0.12], [W * 0.27, -D * 0.12]], glows = [];
  for (const [x, z] of lamps) { cyl(0.012, 0.012, 0.7, 5, x, H - 0.55, z, dark); cyl(0.05, 0.14, 0.08, 8, x, H - 0.92, z, [0.75, 0.5, 0.2]); F.push(part(G.cyl(0.095, 0.075, 0.18, 8), { pos: [x, H - 1.05, z], color: night ? [1.5, 0.95, 0.42] : [1.15, 0.86, 0.5] })); cyl(0.09, 0.05, 0.05, 8, x, H - 1.17, z, [0.75, 0.5, 0.2]); glows.push([x, H - 1.05, z, night ? 0.95 : 0.4]); }
  const hearth = (x, z, rot = 0, s = 1) => {
    const M = new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z), st = (w, h, d, a, b, c, k = 0.5) => { const q = part(G.box(w * s, h * s, d * s), { pos: [a * s, b * s, c * s], color: [k * 0.96, k * 0.9, k * 0.88], jitter: 0.012 }); q.applyMatrix4(M); P.push(q); };
    for (let r = 0; r < 6; r++) for (const q of [-1, 1]) st(0.42, 0.22, 0.55, q * 0.72, 0.11 + r * 0.225, 0.06, 0.3 + 0.16 * hash(r * 3 + q)); for (let i = 0; i < 6; i++) st(0.34, 0.26, 0.58, -0.85 + i * 0.34, 1.45, 0.06, 0.32 + 0.14 * hash(i * 5.1)); st(2.1, 0.09, 0.72, 0, 1.63, 0.1, 0.2); st(1.3, H - 1.6, 0.4, 0, (H + 1.6) / 2 / s, -0.05, 0.34); st(1.06, 1.3, 0.05, 0, 0.7, -0.16, 0.05); st(1.9, 0.07, 0.9, 0, 0.035, 0.25, 0.28);
    for (let i = 0; i < 4; i++) { const l = part(G.cyl(0.06 * s, 0.065 * s, 0.7 * s, 7), { pos: [(i - 1.5) * 0.1 * s, (0.12 + (i % 2) * 0.09) * s, 0.06 * s], rot: [0, 0.4 * (i - 1.5), Math.PI / 2], color: [0.2, 0.1, 0.05] }); l.applyMatrix4(M); P.push(l); }
    const f = makeFlame(0.62 * s); f.visible = true; f.position.set(0, 0.16 * s, 0.16 * s).applyMatrix4(M); g.add(f);
    const c = new THREE.Vector3(0, 0.5 * s, 0.35 * s).applyMatrix4(M); glows.push([c.x, c.y, c.z, 2.2, 0xff8a3a]);
  };
  const shelf = (x, z, rot, w = 1.7, rows = 4, kind = 'books') => {
    const M = new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z), add = (geo, o2) => { const q = part(geo, o2); q.applyMatrix4(M); P.push(q); }, h = rows * 0.5 + 0.12;
    add(G.box(w, h, 0.04), { pos: [0, h / 2, -0.16], color: dark.map((v) => v * 0.6) }); for (const s of [-1, 1]) add(G.box(0.06, h, 0.36), { pos: [s * w / 2, h / 2, 0], color: wood }); for (let r = 0; r <= rows; r++) add(G.box(w, 0.045, 0.36), { pos: [0, 0.06 + r * 0.5, 0], color: wood });
    for (let r = 0; r < rows; r++) { let u = -w / 2 + 0.1; const y = 0.085 + r * 0.5; let k = 0; while (u < w / 2 - 0.12) { const q = hash(x * 3 + r * 11 + k * 1.3 + z); if (kind === 'books') { const bw = 0.035 + q * 0.04, bh = 0.22 + hash(k + r * 7) * 0.13, C = [[0.5, 0.12, 0.1], [0.1, 0.2, 0.42], [0.12, 0.32, 0.18], [0.62, 0.42, 0.14], [0.3, 0.14, 0.34], [0.72, 0.64, 0.5]][Math.floor(q * 6)]; add(G.box(bw, bh, 0.2), { pos: [u + bw / 2, y + bh / 2, 0.02], rot: [0, 0, k % 9 === 8 ? 0.2 : 0], color: C }); u += bw + 0.006 + (k % 9 === 8 ? 0.1 : 0); } else if (kind === 'jars') { const R = 0.055 + q * 0.03, hh = 0.13 + hash(k * 2 + r) * 0.14, C = [[0.75, 0.2, 0.16], [0.16, 0.5, 0.62], [0.82, 0.6, 0.16], [0.28, 0.55, 0.24], [0.52, 0.26, 0.6]][Math.floor(q * 5)]; add(G.cyl(R * 0.72, R, hh, 9), { pos: [u + R, y + hh / 2, 0.02], color: C }); add(G.cyl(R * 0.4, R * 0.5, 0.05, 8), { pos: [u + R, y + hh + 0.02, 0.02], color: [0.5, 0.36, 0.2] }); u += R * 2 + 0.035; } else { const R = 0.07 + q * 0.03; add(G.cyl(R, R * 0.7, 0.09 + q * 0.08, 10), { pos: [u + R, y + 0.07, 0.02], color: [[0.78, 0.5, 0.3], [0.85, 0.82, 0.74], [0.3, 0.42, 0.55]][Math.floor(q * 3)] }); u += R * 2 + 0.05; } k++; } }
  };
  const table = (x, z, w = 1.5, d = 0.85, stools = 3) => { box(w, 0.07, d, x, 0.75, z, wood); for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.08, 0.72, 0.08, x + a * (w / 2 - 0.1), 0.36, z + b * (d / 2 - 0.1), dark); for (let i = 0; i < stools; i++) { const a = i / stools * 6.28 + 0.6, sx = x + Math.cos(a) * (w / 2 + 0.25), sz = z + Math.sin(a) * (d / 2 + 0.35); cyl(0.19, 0.18, 0.05, 10, sx, 0.46, sz, wood); for (let k = 0; k < 3; k++) cyl(0.022, 0.026, 0.46, 5, sx + Math.cos(k * 2.1) * 0.12, 0.22, sz + Math.sin(k * 2.1) * 0.12, dark); } cyl(0.05, 0.045, 0.12, 9, x - w * 0.22, 0.85, z + 0.1, [0.62, 0.42, 0.22]); cyl(0.05, 0.045, 0.12, 9, x + w * 0.2, 0.85, z - 0.14, [0.62, 0.42, 0.22]); cyl(0.14, 0.11, 0.05, 12, x + 0.05, 0.815, z + 0.06, [0.86, 0.82, 0.74]); for (let k = 0; k < 4; k++) P.push(part(G.ico(0.055, 1), { pos: [x + 0.05 + Math.cos(k * 1.6) * 0.055, 0.87, z + 0.06 + Math.sin(k * 1.6) * 0.055], color: [[0.85, 0.2, 0.12], [0.92, 0.6, 0.16], [0.62, 0.72, 0.2], [0.85, 0.25, 0.14]][k], smooth: true })); };
  const barrel = (x, z, s = 1) => { cyl(0.24 * s, 0.24 * s, 0.24 * s, 12, x, 0.62 * s, z, wood); cyl(0.29 * s, 0.29 * s, 0.34 * s, 12, x, 0.38 * s, z, wood); cyl(0.29 * s, 0.24 * s, 0.24 * s, 12, x, 0.12 * s, z, wood); for (const y of [0.2, 0.56]) cyl(0.3 * s, 0.3 * s, 0.04, 12, x, y * s, z, [0.24, 0.23, 0.25]); };
  const bed = (x, z, rot, c) => { const M = new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z), add = (geo, o2) => { const q = part(geo, o2); q.applyMatrix4(M); P.push(q); }; add(G.box(1.2, 0.3, 2.05), { pos: [0, 0.27, 0], color: wood }); add(G.box(1.28, 1.05, 0.09), { pos: [0, 0.55, -1.04], color: wood }); add(G.box(1.28, 0.62, 0.09), { pos: [0, 0.33, 1.04], color: wood }); for (const s of [-1, 1]) add(G.octa(0.045), { pos: [s * 0.6, 1.1, -1.04], color: [0.8, 0.55, 0.22] }); add(new THREE.BoxGeometry(1.14, 0.16, 1.96, 6, 2, 8), { pos: [0, 0.48, 0], color: [0.94, 0.92, 0.88], jitter: 0.012 }); add(new THREE.BoxGeometry(1.24, 0.13, 1.36, 10, 2, 12), { pos: [0, 0.58, 0.3], jitter: 0.02, color: (p) => { const q = (Math.floor((p.x + 5) * 4.2) + Math.floor((p.z + 50) * 4.2)) % 2; return q ? c : c.map((v) => Math.min(1, v * 1.35 + 0.06)); } }); add(new THREE.SphereGeometry(0.3, 12, 8), { pos: [0, 0.62, -0.72], scale: [1.4, 0.34, 0.75], color: [0.98, 0.97, 0.94], smooth: true }); };
  const counter = (w, z) => { box(w, 0.92, 0.6, 0, 0.46, z, wood); for (let u = -w / 2 + 0.3; u < w / 2; u += 0.62) box(0.5, 0.62, 0.05, u, 0.48, z + 0.31, mixc(wood, dark, 0.45)); box(w + 0.24, 0.08, 0.8, 0, 0.96, z, mixc(wood, [0.8, 0.5, 0.25], 0.25)); };
  const K = { box, cyl, hearth, shelf, table, barrel, bed, counter, P, F, part, G, wood, dark, wall, W, D, H, col };
  if (o.furnish) o.furnish(K); else FURNISH[type]?.(K);
  o.extra?.(K);

  const lit = new THREE.Mesh(merge(P), art.figure({ vertexColors: true, side: THREE.DoubleSide, rim: 0.12, toon: 0.35, name: 'room' })); lit.name = 'room-solid'; lit.userData.own = false; lit.userData.geo = true; g.add(lit);
  const glowM = new THREE.Mesh(merge(F), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); glowM.name = 'glow-room'; g.add(glowM);
  // 窓からの光の筋とほこり
  const shafts = [];
  if (!night) for (const [s, u] of windows) { const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: type === 'bedroom' ? 0.2 : 0.12 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float a; varying vec2 u; void main(){ float e=smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x); gl_FragColor=vec4(vec3(1.,.88,.62)*a*e*u.y*u.y,1.); }' });
    for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 3.3).translate(0, -1.65, 0), mat); const tilt = 0.86; m.rotation.order = 'YXZ'; m.rotation.y = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 }[s]; m.rotation.x = -tilt; const inn = 0.05, y = 2.3 - k * 0.36; m.position.set(...(s === 'n' ? [u, y, -wz + inn] : s === 's' ? [u, y, wz - inn] : s === 'w' ? [-wx + inn, y, u] : [wx - inn, y, u])); m.name = 'glow-shaft'; m.renderOrder = 4; m.userData.own = true; g.add(m); shafts.push(m); } }
  const N = 70, dp = new Float32Array(N * 3), seed = new Float32Array(N); for (let i = 0; i < N; i++) { dp[i * 3] = (hash(i) - 0.5) * W * 0.9; dp[i * 3 + 1] = 0.3 + hash(i + 50) * (H - 0.8); dp[i * 3 + 2] = (hash(i + 99) - 0.5) * D * 0.9; seed[i] = hash(i + 7) * 6.28; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('s', new THREE.BufferAttribute(seed, 1));
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'uniform float t; attribute float s; varying float v; void main(){ vec3 p=position+vec3(sin(t*.3+s)*.2,sin(t*.21+s*2.)*.15,cos(t*.26+s)*.2); v=.35+.65*abs(sin(t*.7+s*3.)); vec4 q=modelViewMatrix*vec4(p,1.); gl_PointSize=min(5.,9./-q.z); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying float v; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.86,.6)*smoothstep(.5,.1,d)*v*.42,1.); }' })); dust.name = 'glow-dust'; g.add(dust);
  // 灯りのにじみ
  for (const [x, y, z, s, c] of glows) { const m = art.glow ? null : null; void m; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: c || 0xffc070, transparent: true, opacity: night || c ? 0.5 : 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.position.set(x, y, z); sp.scale.setScalar(s * 1.6); sp.name = 'glow-halo'; g.add(sp); }
  let t = 0;
  return { group: g, light: ROOM_LIGHT[type === 'smithy' ? 'forge' : night ? 'night' : type === 'bedroom' ? 'morning' : 'day'], W, D, H,
    tick(dt) { t += dt; dust.material.uniforms.t.value = t;},
    dispose() { g.traverse((o2) => { if (o2.geometry) o2.geometry.dispose(); }); g.removeFromParent(); } };
}
let HALO = null;
function haloTex() { if (HALO) return HALO; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.25, 'rgba(255,255,255,.34)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); HALO = new THREE.CanvasTexture(c); return HALO; }

const FURNISH = {
  bedroom(K) { K.bed(0.1, 0.5, Math.PI, [0.2, 0.36, 0.56]); K.shelf(-2.6, -K.D / 2 + 0.24, 0, 1.3, 4); K.box(0.6, 0.6, 0.5, 1.15, 0.3, 1.2, K.wood); K.cyl(0.05, 0.065, 0.16, 9, 1.15, 0.68, 1.2, [0.26, 0.5, 0.66]); for (let i = 0; i < 8; i++) K.P.push(K.part(K.G.ico(0.05, 0), { pos: [1.15 + Math.cos(i * 2.4) * 0.07, 0.83 + (i % 3) * 0.05, 1.2 + Math.sin(i * 2.4) * 0.07], color: i % 2 ? [0.98, 0.86, 0.5] : [0.3, 0.52, 0.24] })); K.cyl(0.2, 0.19, 0.05, 12, -1.55, 0.46, -0.6, K.wood); for (let k = 0; k < 3; k++) K.cyl(0.024, 0.028, 0.45, 5, -1.55 + Math.cos(k * 2.1) * 0.13, 0.22, -0.6 + Math.sin(k * 2.1) * 0.13, K.dark); K.box(1.0, 2.1, 0.1, 2.3, 1.05, -K.D / 2 + 0.09, K.wood); K.box(0.8, 1.9, 0.12, 2.3, 1.0, -K.D / 2 + 0.1, K.dark); K.box(1.1, 0.75, 0.55, 2.9, 0.38, 0.6, K.wood); K.box(1.0, 0.04, 0.4, 2.9, 0.78, 0.6, [0.9, 0.88, 0.8]); },
  inn(K) { K.counter(3.6, -2.5); K.hearth(-K.W / 2 + 0.5, 1.2, Math.PI / 2); K.table(2.9, 1.1); K.table(-1.9, 2.4, 1.3, 0.8, 2); K.bed(K.W / 2 - 1.0, -3.4, 0, [0.5, 0.14, 0.18]); K.shelf(-3.6, -K.D / 2 + 0.24, 0, 1.6, 4, 'cups'); K.shelf(0, -K.D / 2 + 0.24, 0, 2.0, 4, 'jars'); K.barrel(-K.W / 2 + 0.5, -2.6); K.barrel(-K.W / 2 + 1.1, -3.2, 0.85); },
  guild(K) { K.counter(4.0, -2.5); K.hearth(-K.W / 2 + 0.5, 1.4, Math.PI / 2); K.table(3.0, 1.2, 2.0, 0.95, 5); K.shelf(K.W / 2 - 0.26, -2.4, -Math.PI / 2, 1.8, 4); K.shelf(-3.9, -K.D / 2 + 0.24, 0, 1.6, 4); K.barrel(K.W / 2 - 0.6, 3.4); K.barrel(-K.W / 2 + 0.6, -3.4); K.box(3.2, 1.6, 0.07, 0, 2.2, -K.D / 2 + 0.12, K.wood); K.box(2.95, 1.38, 0.08, 0, 2.2, -K.D / 2 + 0.13, [0.5, 0.33, 0.17]); for (let i = 0; i < 11; i++) { const q = hash(i * 7.7); K.box(0.32 + q * 0.12, 0.4, 0.09, -1.25 + (i % 6) * 0.5, 2.5 - Math.floor(i / 6) * 0.55 + q * 0.06, -K.D / 2 + 0.14, [0.93 - q * 0.1, 0.87 - q * 0.12, 0.7 - q * 0.14], [0, 0, (q - 0.5) * 0.2]); } for (const s of [-1, 1]) { K.box(0.7, 1.9, 0.03, s * 2.6, 2.2, -K.D / 2 + 0.1, [0.1, 0.22, 0.42]); K.box(0.5, 0.05, 0.05, s * 2.6, 1.6, -K.D / 2 + 0.11, [0.8, 0.6, 0.22]); K.P.push(K.part(K.G.octa(0.17), { pos: [s * 2.6, 2.3, -K.D / 2 + 0.12], scale: [1, 1.3, 0.2], color: [0.86, 0.66, 0.26] })); } },
  shop(K) { K.counter(3.8, -2.5); for (const s of [-1, 1]) { K.shelf(s * (K.W / 2 - 0.26), 1.6, -s * Math.PI / 2, 2.6, 4, 'jars'); K.shelf(s * (K.W / 2 - 0.26), -2.4, -s * Math.PI / 2, 1.5, 4, s > 0 ? 'cups' : 'books'); } for (let i = -1; i <= 1; i++) { K.box(0.07, 1.1, 0.03, i * 0.95, 2.15, -K.D / 2 + 0.14, [0.72, 0.86, 0.94], [0, 0, 0.3]); K.box(0.32, 0.05, 0.05, i * 0.95 + 0.13, 1.72, -K.D / 2 + 0.15, [0.82, 0.6, 0.22], [0, 0, 0.3]); } K.box(3.4, 1.7, 0.05, 0, 2.15, -K.D / 2 + 0.09, K.wood); K.barrel(-2.9, -3.3); K.barrel(-3.5, -2.9, 0.85); K.box(0.8, 0.6, 0.8, 3.0, 0.3, -3.4, K.wood); K.box(0.6, 0.5, 0.6, 3.1, 0.85, -3.4, K.wood, [0, 0.4, 0]); K.table(2.0, 2.9, 1.4, 0.8, 0); },
  smithy(K) { K.hearth(0, -K.D / 2 + 0.5, 0, 1.25); K.box(0.6, 0.5, 0.5, -0.5, 0.25, -1.1, K.wood); K.box(0.95, 0.2, 0.34, -0.5, 0.62, -1.1, [0.2, 0.21, 0.24]); K.box(0.5, 0.14, 0.26, -0.5, 0.5, -1.1, [0.15, 0.16, 0.18]); K.P.push(K.part(K.G.cone(0.13, 0.4, 7), { pos: [0.13, 0.64, -1.1], rot: [0, 0, -Math.PI / 2], color: [0.2, 0.21, 0.24] })); K.F.push(K.part(K.G.box(0.5, 0.03, 0.06), { pos: [-0.55, 0.74, -1.1], color: [2.0, 0.72, 0.2] })); K.barrel(1.4, -1.3, 0.95); K.P.push(K.part(K.G.disc(0.21, 12), { pos: [1.4, 0.72, -1.3], color: [0.12, 0.3, 0.42] })); K.box(0.8, 0.78, 2.6, K.W / 2 - 0.6, 0.39, 0.8, K.wood); K.box(3.0, 1.2, 0.06, K.W / 2 - 0.12, 1.9, 1.0, K.wood, [0, Math.PI / 2, 0]); for (let i = 0; i < 5; i++) { K.box(0.04, 0.9, 0.06, K.W / 2 - 0.2, 1.85, -0.2 + i * 0.55, [0.6, 0.66, 0.72], [0.16 * (i % 2 ? 1 : -1), 0, 0]); K.box(0.05, 0.05, 0.22, K.W / 2 - 0.2, 1.46, -0.2 + i * 0.55, [0.62, 0.44, 0.18]); } K.barrel(-K.W / 2 + 0.6, -3.2); K.barrel(-K.W / 2 + 0.6, -2.5, 0.8); K.shelf(-K.W / 2 + 0.26, 1.6, Math.PI / 2, 2.2, 3, 'cups'); },
};
