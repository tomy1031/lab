// track/kit/trees.js — trees, palms, bushes, hedges and jungle plants. A plant is a skeleton (trunk, limbs, puffs of leaves or
// fronds) grown from a seed and dressed three times: near, middle, far. Leaves are cut-out cards whose normals follow the
// crown, so a tree is lit as one soft volume. One draw call per variant and distance.
import * as THREE from 'three';
import { makeRng } from '../../engine/util.js';
import { Pool, leafMaterial } from './core.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const rect = (x, y, w, h, pad = 5) => [(x + pad) / 1024, 1 - (y + h - pad) / 1024, (w - pad * 2) / 1024, (h - pad * 2) / 1024]; // u, v (from below), du, dv
export const TILE = {
  broad: rect(0, 0, 512, 512), fine: rect(512, 0, 512, 512), blossom: rect(0, 512, 512, 512), needle: rect(512, 512, 512, 256), bark: rect(512, 768, 256, 256, 3), heart: rect(768, 768, 256, 256),
  coco: rect(0, 0, 1024, 256), banana: rect(0, 256, 1024, 256), fan: rect(0, 512, 512, 512), fern: rect(512, 512, 512, 256), lotus: rect(512, 768, 256, 256), palm: rect(768, 768, 256, 256, 3),
};

/** ready colours: leaf = [in the shade, body, in the sun]; bark; blossom; glow = how much the light parts shine (night worlds) */
export const PALETTES = {
  spring: { leaf: ['#2c6a34', '#5c9f38', '#b4d85a'], bark: '#7d6450' },
  summer: { leaf: ['#1f5a30', '#43892f', '#9cc548'], bark: '#6e5746' },
  jungle: { leaf: ['#174a2c', '#2f7434', '#7fb344'], bark: '#94897a' },
  dry: { leaf: ['#5d6a2c', '#8f9a42', '#d0cd70'], bark: '#857260' },
  autumn: { leaf: ['#7c2d1c', '#cf5a26', '#ffb347'], bark: '#5d4638' },
  sakura: { leaf: ['#b8608c', '#f29ac0', '#ffe0ec'], bark: '#54403c', blossom: '#ffc4dc' },
  flame: { leaf: ['#2a5c2c', '#4e8c34', '#94bf4a'], bark: '#8b7a68', blossom: '#ff4a1e' },
  rain: { leaf: ['#24562c', '#4a8636', '#a3c457'], bark: '#5c4c40' },
  sugar: { leaf: ['#2f4f2c', '#5d7e3c', '#a9bd62'], bark: '#5b544d', dead: '#8d6c44' },
  coco: { leaf: ['#2d5f2a', '#5b9434', '#bfd45c'], bark: '#93867a', dead: '#9a7442' },
  banana: { leaf: ['#2f6d2a', '#62a636', '#c0dc5e'], bark: '#7f8f4c' },
  pine: { leaf: ['#163f35', '#2f6b48', '#74a866'], bark: '#6b4a38' },
  snow: { leaf: ['#3f6a72', '#a9cbd6', '#ffffff'], bark: '#5a4a48' },
  candy: { leaf: ['#d95f9c', '#ff9ccb', '#fff0f6'], bark: '#fff2e4', blossom: '#fff6b8' },
  mint: { leaf: ['#3fae9c', '#8fe6cf', '#eafff6'], bark: '#fff2e4', blossom: '#ffd1e6' },
  lemon: { leaf: ['#e0a23a', '#ffdc6e', '#fffbd2'], bark: '#fff2e4', blossom: '#ffb3d4' },
  night: { leaf: ['#0f2c3c', '#1f5a5c', '#4fc0a0'], bark: '#4b4460', glow: 0.35 },
  glow: { leaf: ['#1a2c6a', '#3a6cd0', '#7df2ff'], bark: '#3d3a66', blossom: '#ff8ae0', glow: 0.9 },
  violet: { leaf: ['#3a1f6a', '#7a48c8', '#e0a4ff'], bark: '#443660', blossom: '#ffb8f4', glow: 0.7 },
  coral: { leaf: ['#b8324a', '#ff6f6a', '#ffd0b0'], bark: '#e8a08a', blossom: '#ffe28a', glow: 0.15 },
};
const colours = (pal, base) => { const p = { ...PALETTES[base], ...(typeof pal === 'string' ? PALETTES[pal] : pal || {}) }; return { ...p, L: p.leaf.map((c) => new THREE.Color(c)), B: new THREE.Color(p.bark), F: new THREE.Color(p.blossom || '#ffffff'), D: new THREE.Color(p.dead || '#8d6c44') }; };

// ---- mesh collector ------------------------------------------------------------------------------------------
const _c = new THREE.Color(), _d = V();
export class Leafy {
  constructor(pal, H) { this.pal = pal; this.H = H; this.p = []; this.n = []; this.u = []; this.c = []; this.k = []; this.i = []; }
  vert(p, n, u, v, col, sway, leaf, flutter = 0, glow = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(col.r, col.g, col.b); this.k.push(clamp01(sway) * 255, leaf * 255, flutter * 255, glow * 255); return this.p.length / 3 - 1; }
  /** 0 shade … 1 sun out of the three leaf colours */
  shade(t, k = 1, out = _c) { const L = this.pal.L; t = clamp01(t); if (t < 0.5) out.copy(L[0]).lerp(L[1], t * 2); else out.copy(L[1]).lerp(L[2], t * 2 - 1); return out.multiplyScalar(k); }
  bend(y) { const t = Math.max(0, y / this.H); return 0.02 * t + 0.13 * t * t; } // how far the wind moves a point this high (share of a metre)

  /** a flat card. r, u: half sides; nor(vertexPos) → normal */
  card(at, r, u, tile, nor, col, { leaf = 1, sway = this.bend(at.y) + 0.03, flutter = 0.6, glow = 0 } = {}) {
    const T = TILE[tile], ix = [];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      _d.copy(at).addScaledVector(r, a).addScaledVector(u, b);
      ix.push(this.vert(_d, nor(_d), T[0] + T[2] * (a * 0.5 + 0.5), T[1] + T[3] * (b * 0.5 + 0.5), col, sway, leaf, flutter * (b > 0 ? 1 : 0.4), glow));
    }
    this.i.push(ix[0], ix[1], ix[2], ix[0], ix[2], ix[3]);
  }
  /** a solid tube with bark */
  tube(pts, rad, seg, { tile = 'bark', col = this.pal.B, shade = () => 1, sway = null, rough = 0, v = 1 } = {}) {
    const T = TILE[tile], n = pts.length, t = V(), a = V(), b = V(), nn = V(), pp = V(); let base = -1, first = true;
    for (let i = 0; i < n; i++) {
      t.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      if (first) { a.set(Math.abs(t.x) > 0.9 ? 0 : 1, 0, Math.abs(t.x) > 0.9 ? 1 : 0); first = false; }
      a.addScaledVector(t, -a.dot(t)).normalize(); b.crossVectors(t, a);
      const row = this.p.length / 3, R = typeof rad === 'function' ? null : rad[i];
      for (let j = 0; j <= seg; j++) {
        const w = (j / seg) * TAU, r = R ?? rad(i, w); nn.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w));
        pp.copy(pts[i]).addScaledVector(nn, r); const k = shade(pp, i / (n - 1), w);
        const vv = (i * v) % 2, vm = vv > 1 ? 2 - vv : vv;
        _c.copy(typeof col === 'function' ? col(pp, i / (n - 1)) : col).multiplyScalar(k);
        this.vert(pp, nn, T[0] + (T[2] * j) / seg, T[1] + T[3] * vm, _c, sway ?? this.bend(pts[i].y), 0);
      }
      if (base >= 0) for (let j = 0; j < seg; j++) { const p0 = base + j, p1 = row + j; this.i.push(p0, p0 + 1, p1, p0 + 1, p1 + 1, p1); }
      base = row;
    }
  }
  /** a long leaf that rises at `el`, arches over and hangs: cross-section of three points folded at the rib */
  frond({ base, az, el, len, wid, droop, seg, tile, tone = 0.5, k = 1, fold = 0.5, centre = null, round = 0.5, twist = 0, col = null, leaf = 1, sway = 0.12, flutter = 0.6, glow = 0 }) {
    const T = TILE[tile], d0 = V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)), p = V(), t = V(), s = V(), up = V(), n = V(), q = V(); let prev = -1;
    const s0 = V(Math.cos(az), 0, -Math.sin(az));
    for (let i = 0; i <= seg; i++) {
      const f = i / seg; p.copy(base).addScaledVector(d0, len * f); p.y -= droop * len * f * f;
      t.copy(d0); t.y -= 2 * droop * f; t.normalize(); s.copy(s0); if (twist) s.applyAxisAngle(t, twist * (0.4 + f)); up.crossVectors(t, s).normalize(); if (up.y < 0 && !twist) up.negate();
      const row = this.p.length / 3; const flat = i === seg ? 0.5 : 1;
      for (const a of [-1, 0, 1]) {
        q.copy(p).addScaledVector(s, a * wid * Math.cos(fold)).addScaledVector(up, a ? -wid * Math.sin(fold) : 0);
        n.copy(up).addScaledVector(s, a * 0.55); if (centre) n.lerp(_d.subVectors(q, centre).normalize(), round); n.normalize();
        if (col) _c.copy(col).multiplyScalar(k * (0.85 + 0.25 * f)); else this.shade(tone + 0.28 * f + (a ? 0 : 0.12), k * flat ** 0.1);
        this.vert(q, n, T[0] + T[2] * f, T[1] + T[3] * (0.5 + 0.5 * a), _c, this.bend(base.y) + sway * f * f, leaf, flutter * f, glow * f);
      }
      if (prev >= 0) { for (const j of [0, 1]) this.i.push(prev + j, row + j, prev + j + 1, prev + j + 1, row + j, row + j + 1); } prev = row;
    }
  }
  /** a pleated fan leaf on its stalk (sugar palm) */
  fan({ base, az, el, stalk, R, sectors, rings = 2, tone, k = 1, centre, sag = 0.12, cup = 0.24, col = null, round = 0.45, stalkSeg = 3, twist = 0, nod = 0 }) {
    const d = V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)), hub = base.clone().addScaledVector(d, stalk); hub.y -= sag * stalk * 0.5;
    const s = V(Math.cos(az), 0, -Math.sin(az)), stem = d.clone(); d.applyAxisAngle(s, nod); s.applyAxisAngle(stem, twist); d.addScaledVector(s, -d.dot(s)).normalize(); // the blade nods at the end of its stalk and turns round it
    const up = V().crossVectors(d, s).normalize(); if (up.y < 0) up.negate();
    const sway = this.bend(base.y) + 0.05, T = TILE.fan, q = V(), n = V();
    if (stalkSeg) this.tube([base, base.clone().lerp(hub, 0.5).add(V(0, sag * 0.2, 0)), hub], [0.05, 0.036, 0.024].map((r) => r * R), stalkSeg, { tile: 'palm', col: col || _c.copy(this.pal.L[2]).lerp(new THREE.Color('#d8c060'), 0.35).clone(), sway, shade: (p, t) => k * (0.55 + 0.45 * t) });
    const span = 2.68, row = [];
    const put = (r, th) => {
      const x = Math.sin(th) * r, y = Math.cos(th) * r; q.copy(hub).addScaledVector(d, y * R).addScaledVector(s, x * R).addScaledVector(up, Math.abs(x) * cup * R + (r > 0.7 ? 0 : 0.03 * R)); q.y -= sag * R * r * r * 1.4;
      n.copy(up).addScaledVector(s, -Math.sign(x) * cup * 1.6 * Math.min(1, Math.abs(x) * 3)).lerp(_d.subVectors(q, centre).normalize(), round).normalize();
      if (col) _c.copy(col).multiplyScalar(k * (0.7 + 0.5 * r)); else this.shade(tone + 0.34 * r - 0.1, k * (0.72 + 0.36 * r));
      return this.vert(q, n, T[0] + T[2] * (0.5 + 0.485 * x), T[1] + T[3] * (0.5 + 0.485 * y), _c, sway + 0.03 * r, 0.8, 0.5 * r);
    };
    const c0 = put(0.02, 0);
    for (let j = 0; j <= sectors; j++) { const th = lerp(-span, span, j / sectors); row.push(rings > 1 ? [put(0.56, th), put(1, th)] : [put(1, th)]); }
    for (let j = 0; j < sectors; j++) { const a = row[j], b = row[j + 1]; this.i.push(c0, a[0], b[0]); if (rings > 1) this.i.push(a[0], a[1], b[1], a[0], b[1], b[0]); }
  }
  blob(at, r, detail, { col, tile = null, leaf = 0, sway = this.bend(at.y), shadeY = 0.4, glow = 0, flat = null }) { // a small lumpy ball: fruit, or the dark inside of a crown
    const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, T = TILE[tile || 'bark'], n = V(), q = V(), b = this.p.length / 3, R = r.isVector3 ? r : V(r, r, r);
    for (let i = 0; i < P.count; i++) { n.set(P.getX(i), P.getY(i), P.getZ(i)); q.copy(n).multiply(R).add(at); const k = 1 - shadeY + shadeY * (n.y * 0.5 + 0.5) * 1.6; _c.copy(col).multiplyScalar(k); this.vert(q, flat || n, T[0] + T[2] * (0.5 + n.x * 0.12), T[1] + T[3] * (0.5 + n.z * 0.12), _c, sway, leaf, 0, glow); this.i.push(b + i); }
    g.dispose();
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aKit', new THREE.Uint8BufferAttribute(this.k, 4, true)); g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}

// ---- building blocks -----------------------------------------------------------------------------------------
const wobble = (rng, a, b, n, amt) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, m = amt * Math.sin(t * Math.PI); return a.clone().lerp(b, t).add(V((rng.next() - 0.5) * m, 0, (rng.next() - 0.5) * m)); });

/** clothe puffs { c, r: Vector3 } with leaf cards: only where they can be seen, light on top, dark inside and below */
function clothe(L, rng, puffs, { centre, lod, tile = 'broad', per = 34, size = 1, core = true, blossom = 0, tiltUp = 0.25, coreTone = 0.10, topTone = 0.62 }) {
  const N = [per, Math.round(per * 0.42), 6][lod], S = [0.60, 0.86, 1.18][lod] * size, d = V(), at = V(), nor = V(), r = V(), u = V(), big = V(); let lo = 1e9, hi = -1e9;
  for (const p of puffs) { lo = Math.min(lo, p.c.y - p.r.y); hi = Math.max(hi, p.c.y + p.r.y); }
  for (const [pi, p] of puffs.entries()) {
    const mean = (p.r.x + p.r.y + p.r.z) / 3;
    if (core) L.blob(p.c, big.copy(p.r).multiplyScalar(lod === 2 ? 0.74 : 0.72).clone(), lod === 0 ? 1 : 0, { col: L.shade(coreTone + 0.16 * clamp01((p.c.y - lo) / (hi - lo)), 0.62).clone(), tile: tile === 'needle' ? 'fine' : tile, leaf: 0, shadeY: 0.55 });
    const off = rng.next() * TAU;
    for (let i = 0; i < N; i++) {
      const y = 1 - ((i + 0.5) / N) * 1.72, a = off + i * 2.39996 + rng.next() * 0.3, rr = Math.sqrt(Math.max(0, 1 - y * y)); d.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
      at.copy(d).multiply(p.r).multiplyScalar(0.80 + rng.next() * 0.14).add(p.c);
      if (puffs.some((o, oi) => oi !== pi && ((at.x - o.c.x) / o.r.x) ** 2 + ((at.y - o.c.y) / o.r.y) ** 2 + ((at.z - o.c.z) / o.r.z) ** 2 < 0.55)) continue;
      nor.copy(d).add(_d.set(rng.next() - 0.5, rng.next() - 0.5 + tiltUp, rng.next() - 0.5).multiplyScalar(1.05)).normalize();
      r.crossVectors(Math.abs(nor.y) > 0.95 ? V(1, 0, 0) : UP, nor).normalize(); u.crossVectors(nor, r); const w = rng.next() * TAU, c = Math.cos(w), s = Math.sin(w), z = S * mean * (0.85 + rng.next() * 0.35);
      const R1 = r.clone().multiplyScalar(c * z).addScaledVector(u, s * z), U1 = u.clone().multiplyScalar(c * z).addScaledVector(r, -s * z);
      const h = clamp01((at.y - lo) / (hi - lo)), out = clamp01(d.y * 0.5 + 0.5), flower = blossom && rng.next() < blossom * (0.35 + 0.9 * out);
      const tone = topTone * (0.40 * h + 0.60 * out) + 0.16 + (rng.next() - 0.5) * 0.20, ao = 0.60 + 0.40 * clamp01(0.45 * out + 0.55 * h + 0.10);
      const col = flower ? _c.copy(L.pal.F).multiplyScalar(ao * (0.9 + rng.next() * 0.2)) : L.shade(tone, ao);
      const ft = tile === 'blossom' ? tile : i % 3 ? 'fine' : 'blossom', fk = flower && tile !== 'blossom' && lod < 2 ? 0.62 : 1; if (flower && i % 2) col.multiplyScalar(0.8); if (fk < 1) { R1.multiplyScalar(fk); U1.multiplyScalar(fk); }
      if (fk < 1 && lod === 0) { const c2 = col.clone().multiplyScalar(0.86); for (let e = 0; e < 2; e++) { const o = _d.copy(R1).multiplyScalar(e ? -1.5 : 0.7).addScaledVector(U1, e ? 0.5 : 1.45).addScaledVector(nor, 0.1).add(at).clone(); L.card(o, U1.clone().addScaledVector(nor, 0.25 * z * fk), R1.clone().negate(), 'fine', (q) => nor2.copy(q).sub(p.c).divide(p.r).normalize().addScaledVector(UP, 0.2).normalize(), c2, { leaf: 0.7 }); } }
      L.card(at, R1, U1, flower ? ft : tile, (q) => nor2.copy(q).sub(p.c).divide(p.r).normalize().multiplyScalar(0.85).add(_n2.copy(q).sub(centre).normalize().multiplyScalar(0.55)).addScaledVector(UP, 0.18).normalize(), col.clone(), { glow: L.pal.glow ? clamp01(tone * L.pal.glow) : 0, leaf: flower ? 0.7 : 1 });
    }
  }
}
const nor2 = V(), _n2 = V();

const trunkShade = (H, top = 1) => (p) => 0.62 + 0.38 * clamp01(p.y / (H * 0.12)) - 0.25 * clamp01((p.y / H - 0.55) * 2.4) * top;

function broadleaf(seed, lod, pal, o = {}) {
  const H = 8, rng = makeRng(seed), L = new Leafy(pal, H), wide = o.wide ?? 1, puffs = [], tip = V((rng.next() - 0.5) * 0.9, 3.5, (rng.next() - 0.5) * 0.9), n = 5 + Math.floor(rng.next() * 2);
  const a0 = rng.next() * TAU;
  puffs.push({ c: V(tip.x * 1.2, 6.55, tip.z * 1.2), r: V(1.9 * wide, 1.55, 1.9 * wide) });
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU + (rng.next() - 0.5) * 0.5, d = (1.75 + rng.next() * 0.55) * wide, r = 1.35 + rng.next() * 0.5; puffs.push({ c: V(tip.x + Math.cos(a) * d, 4.55 + rng.next() * 1.0, tip.z + Math.sin(a) * d), r: V(r * 1.12, r * 0.86, r * 1.12) }); }
  for (let i = 0; i < 2; i++) { const a = rng.next() * TAU, d = 1.1 * wide; puffs.push({ c: V(tip.x + Math.cos(a) * d, 5.9 + rng.next() * 0.4, tip.z + Math.sin(a) * d), r: V(1.35, 1.1, 1.35) }); }
  const seg = [8, 5, 3][lod], fork = V(tip.x * 0.55, 2.35, tip.z * 0.55), sh = trunkShade(H);
  L.tube(lod === 2 ? [V(), tip.clone().setY(4.6)] : [V(0, -0.3, 0), V(0, 0.25, 0), ...wobble(rng, V(0, 0.9, 0), fork, 2, 0.2), tip.clone().setY(4.8)], lod === 2 ? [0.32, 0.18] : [0.62, 0.42, 0.32, 0.28, 0.27, 0.12], seg, { shade: sh });
  if (lod < 2) for (const p of puffs.slice(1, lod ? 4 : 99)) L.tube(wobble(rng, fork.clone().add(V(0, rng.next() * 0.5, 0)), p.c.clone().lerp(fork, 0.18), 2, 0.25), [0.17, 0.12, 0.05], lod ? 3 : 5, { shade: () => 0.7 });
  clothe(L, makeRng(seed + 9), puffs, { centre: V(tip.x, 4.3, tip.z), lod, per: o.per || 40, size: o.size || 0.95, tile: o.tile || 'broad', blossom: o.blossom || 0, topTone: o.topTone ?? 0.62 });
  return L;
}
const blossomTree = (s, lod, pal) => broadleaf(s, lod, pal, { wide: 1.15, tile: 'blossom', topTone: 0.75, per: 62, size: 0.70 });

// rain tree, flame tree: a short trunk that splits early and an umbrella wider than the tree is high
function umbrella(seed, lod, pal, { blossom = 0 } = {}) {
  const H = 9, rng = makeRng(seed), L = new Leafy(pal, H), puffs = [], n = 8 + Math.floor(rng.next() * 2), a0 = rng.next() * TAU, fork = V((rng.next() - 0.5) * 0.6, 2.4, (rng.next() - 0.5) * 0.6);
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU + (rng.next() - 0.5) * 0.35, d = 4.1 + rng.next() * 1.0; puffs.push({ c: V(Math.cos(a) * d, 6.0 + rng.next() * 0.7, Math.sin(a) * d), r: V(2.0, 0.92, 2.0) }); }
  for (let i = 0; i < 4; i++) { const a = a0 + (i / 4) * TAU + 0.4, d = 1.7 + rng.next() * 0.5; puffs.push({ c: V(Math.cos(a) * d, 7.1 + rng.next() * 0.35, Math.sin(a) * d), r: V(2.1, 1.0, 2.1) }); }
  const seg = [9, 5, 3][lod]; L.tube(lod === 2 ? [V(), V(0, 3.4, 0)] : [V(0, -0.3, 0), V(0, 0.3, 0), V(0, 1.2, 0), fork], lod === 2 ? [0.5, 0.36] : [1.0, 0.66, 0.5, 0.48], seg, { shade: trunkShade(H) });
  for (const [i, p] of puffs.entries()) { if (lod && i % (lod === 1 ? 2 : 3)) continue; const e = p.c.clone().lerp(fork, 0.2), m = fork.clone().lerp(e, 0.5); m.y -= 0.35; L.tube([fork, m, e], [0.27, 0.16, 0.06], [5, 3, 3][lod], { shade: (q, t) => 0.8 - 0.3 * t }); }
  clothe(L, makeRng(seed + 9), puffs, { centre: V(0, 2.2, 0), lod, per: 30, size: 0.92, tile: 'fine', blossom, tiltUp: 0.55 });
  return L;
}

// a giant of the wet forest (Tetrameles, kapok): pale trunk on plank-like buttress roots, a high crown, lianas
function jungle(seed, lod, pal) {
  const H = 26, rng = makeRng(seed), L = new Leafy(pal, H), puffs = [], top = V((rng.next() - 0.5) * 2, 17, (rng.next() - 0.5) * 2), a0 = rng.next() * TAU, n = 6 + Math.floor(rng.next() * 2);
  puffs.push({ c: V(top.x, 23.4, top.z), r: V(3.4, 2.3, 3.4) });
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU + (rng.next() - 0.5) * 0.5, d = 4.0 + rng.next() * 1.8, r = 2.4 + rng.next() * 0.8; puffs.push({ c: V(top.x + Math.cos(a) * d, 19.0 + rng.next() * 3.2, top.z + Math.sin(a) * d), r: V(r * 1.15, r * 0.72, r * 1.15) }); }
  const ribs = 5 + Math.floor(rng.next() * 2), ph = rng.next() * TAU, ys = lod === 2 ? [-0.4, 1.6, 5, 20] : lod === 1 ? [-0.4, 0.6, 2, 4, 7, 20] : [-0.5, 0.2, 0.9, 1.8, 3, 4.6, 7, 12, 20.5], pts = ys.map((y) => V(top.x * (Math.max(0, y) / 20) ** 1.5, y, top.z * (Math.max(0, y) / 20) ** 1.5));
  const seg = [ribs * 6, ribs * 4, ribs * 2][lod];
  const flare = (y, w) => { const f = Math.exp(-Math.max(0, y) / 2.6), rib = Math.pow(Math.abs(Math.cos(((w + ph) * ribs) / 2)), 3.6); return (0.86 - 0.40 * clamp01(y / 21)) * (1 + f * (0.10 + 3.5 * rib) - 0.12 * f * (1 - rib)); };
  L.tube(pts, (i, w) => flare(ys[i], w), seg, { shade: (p, t, w) => { const y = p.y, rib = Math.pow(Math.abs(Math.cos(((w + ph) * ribs) / 2)), 2), f = Math.exp(-Math.max(0, y) / 2.4); return (0.45 + 0.55 * clamp01((y + 0.4) / 2.2)) * (1 - 0.5 * f * (1 - rib)) - 0.28 * clamp01((y - 14) / 6); }, v: 1, col: (p) => _c.copy(pal.B).lerp(pal.L[1], 0.38 * Math.exp(-Math.max(0, p.y) / 2.2)) });
  fixTubeNormals(L);
  for (const [i, p] of puffs.entries()) { if (lod === 2 && i % 3) continue; const f = pts[pts.length - 1].clone(); f.y = 15.5 + rng.next() * 3; const e = p.c.clone().lerp(f, 0.2), m = f.clone().lerp(e, 0.55); m.y -= 0.5; L.tube([f, m, e], [0.34, 0.22, 0.08], [6, 4, 3][lod], { shade: () => 0.72 }); }
  clothe(L, makeRng(seed + 9), puffs, { centre: V(top.x, 16.5, top.z), lod, per: 38, size: 0.92, tile: seed % 2 ? 'broad' : 'fine' });
  if (lod < 2) { // lianas: ropes from the limbs to the ground, with leaves on the lower part, and ferns sitting on the trunk
    const r2 = makeRng(seed + 31);
    for (let i = 0; i < (lod ? 3 : 6); i++) {
      const p = puffs[1 + (i % (puffs.length - 1))], a = V(p.c.x * 0.8, p.c.y - 0.6, p.c.z * 0.8), b = V(a.x + (r2.next() - 0.5) * 3, r2.next() * 7, a.z + (r2.next() - 0.5) * 3), m = a.clone().lerp(b, 0.5).add(V((r2.next() - 0.5) * 1.6, -1.0, (r2.next() - 0.5) * 1.6));
      L.tube([a, a.clone().lerp(m, 0.6), m, m.clone().lerp(b, 0.5).add(V(0.15, 0, -0.1)), b], [0.05, 0.045, 0.05, 0.045, 0.03], 3, { shade: () => 0.55, col: _c.copy(pal.B).lerp(pal.L[0], 0.45).clone(), sway: 0.16 });
      for (let j = 0; j < (lod ? 5 : 16); j++) { const t = r2.next() * 1.7, q = t < 0.7 ? a.clone().lerp(m, 0.3 + t) : m.clone().lerp(b, t - 0.7), s = (0.20 + r2.next() * 0.2) * (lod ? 1.7 : 1), w = r2.next() * TAU; L.card(q, V(Math.cos(w) * s, 0, Math.sin(w) * s), V(0, s, 0), 'fine', (z) => _n2.copy(z).sub(V(top.x, z.y - 0.5, top.z)).normalize(), L.shade(0.3 + r2.next() * 0.4, 0.9).clone(), { sway: 0.2 }); }
    }
  }
  return L;
}
/** the ribs of a buttress need real normals, not those of a round tube: take them from the mesh (seams stitched) */
function fixTubeNormals(L) {
  const n = new Float32Array(L.p.length), a = V(), b = V(), c = V(), P = (i) => V(L.p[i * 3], L.p[i * 3 + 1], L.p[i * 3 + 2]), at = new Map();
  for (let i = 0; i < L.i.length; i += 3) { a.copy(P(L.i[i])); b.copy(P(L.i[i + 1])).sub(a); c.copy(P(L.i[i + 2])).sub(a); b.cross(c); for (let q = 0; q < 3; q++) { const k = L.i[i + q] * 3; n[k] += b.x; n[k + 1] += b.y; n[k + 2] += b.z; } }
  for (let i = 0; i < L.p.length / 3; i++) { const key = `${L.p[i * 3].toFixed(3)}|${L.p[i * 3 + 1].toFixed(3)}|${L.p[i * 3 + 2].toFixed(3)}`; if (at.has(key)) { const j = at.get(key); for (let q = 0; q < 3; q++) n[i * 3 + q] = n[j * 3 + q] = n[i * 3 + q] + n[j * 3 + q]; } else at.set(key, i); }
  for (let i = 0; i < L.p.length / 3; i++) { a.set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]).normalize(); L.n[i * 3] = a.x; L.n[i * 3 + 1] = a.y; L.n[i * 3 + 2] = a.z; }
}

// sugar palm, the national tree of Cambodia (Borassus flabellifer): a straight, dark, rather thick trunk, a full ball of stiff
// fans on stout stalks, dry brown ones hanging under it, and clusters of round dark fruit
function sugarPalm(seed, lod, pal) {
  const H = 15, rng = makeRng(seed), L = new Leafy(pal, H), lean = V((rng.next() - 0.5) * 0.7, 0, (rng.next() - 0.5) * 0.7), top = V(lean.x, 12.4, lean.z), fruit = seed % 3 !== 0;
  const ys = lod === 2 ? [0, 12.2] : lod === 1 ? [-0.3, 0.6, 5, 10.6, 12.5] : [-0.4, 0.15, 0.8, 2.6, 4.6, 6.6, 8.6, 10.4, 11.3, 12.0, 12.6];
  const R = (y) => 0.235 + 0.17 * Math.exp(-Math.max(0, y) / 0.65) + 0.05 * Math.sin(clamp01((y - 5) / 7) * Math.PI) + 0.10 * clamp01((y - 11.0) / 1.2);
  L.tube(ys.map((y) => V(lean.x * (y / 12.5) ** 2, y, lean.z * (y / 12.5) ** 2)), ys.map(R), [10, 6, 3][lod], { tile: 'palm', shade: (p) => (0.7 + 0.3 * clamp01(p.y / 1.4)) * (1 - 0.38 * clamp01((p.y - 9.6) / 2.4)), v: 1 });
  const c = V(top.x, 13.0, top.z), base = (az, el) => V(top.x + Math.sin(az) * 0.2 * Math.cos(el), 12.35 + 0.45 * Math.max(0, Math.sin(el)), top.z + Math.cos(az) * 0.2 * Math.cos(el));
  if (lod === 0) for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 11.2 + (i / 16) * 1.0, d = V(Math.sin(a), 0.75, Math.cos(a)).normalize(), b = V(top.x * 0.9 + Math.sin(a) * 0.25, y, top.z * 0.9 + Math.cos(a) * 0.25); L.tube([b, b.clone().addScaledVector(d, 0.34)], [0.085, 0.03], 3, { tile: 'palm', shade: (p, t) => 0.55 + 0.35 * t, col: pal.D }); } // stubs of cut leaf stalks
  const live = [38, 30, 15][lod], lim = [1.38, -0.70];
  for (let i = 0; i < live; i++) {
    const f = (i + 0.5) / live, el = lerp(lim[0], lim[1], f ** 0.80) + (rng.next() - 0.5) * 0.18, az = i * 2.39996 + (rng.next() - 0.5) * 0.3, tone = 0.56 - 0.36 * f + (rng.next() - 0.5) * 0.16, k = 1.0 - 0.30 * f;
    const s = 1.22 + rng.next() * 0.34, r = (lod === 2 ? 1.55 : 1.10 + rng.next() * 0.16) * (el > 1.0 ? 0.92 : 1), tw = (rng.next() - 0.5) * 2.3;
    L.fan({ base: base(az, el), az, el, stalk: lod === 2 ? s * 0.8 : s, R: r, sectors: [9, 5, 3][lod], rings: lod === 0 ? 2 : 1, tone, k, centre: c, sag: 0.10 + 0.10 * f, cup: 0.26, stalkSeg: [3, 3, 0][lod], twist: tw, nod: lerp(0.05, 0.55, f) + rng.next() * 0.2 });
  }
  const dead = [11, 7, 4][lod];
  for (let i = 0; i < dead; i++) { const az = i * 2.39996 + 0.8, el = -0.95 - rng.next() * 0.45; L.fan({ base: V(top.x + Math.sin(az) * 0.24, 12.0 - rng.next() * 0.5, top.z + Math.cos(az) * 0.24), az, el, stalk: 0.95 + rng.next() * 0.35, R: 0.86, sectors: [6, 4, 2][lod], rings: 1, tone: 0, k: 0.75 + rng.next() * 0.4, centre: c, sag: 0.25, cup: 0.55, col: pal.D, round: 0.2, stalkSeg: lod ? 0 : 3, twist: (rng.next() - 0.5) * 1.6, nod: 0.3 }); }
  if (fruit && lod < 2) { const col = new THREE.Color('#4a3a2c'), col2 = new THREE.Color('#76803a'); for (let g = 0; g < (lod ? 2 : 4); g++) { const a = g * 1.7 + 0.5, b = V(top.x + Math.sin(a) * 0.52, 11.75, top.z + Math.cos(a) * 0.52); for (let j = 0; j < (lod ? 3 : 7); j++) L.blob(b.clone().add(V((rng.next() - 0.5) * 0.42, -(j * 0.09) + rng.next() * 0.1, (rng.next() - 0.5) * 0.42)), 0.115 * (lod ? 1.5 : 1), lod ? 0 : 1, { col: j % 3 ? col : col2 }); } }
  return L;
}

// coconut palm: slender, curved, ring-marked trunk leaning to the light, long feathers that arch over and hang
function coconut(seed, lod, pal) {
  const H = 12, rng = makeRng(seed), L = new Leafy(pal, H), az0 = rng.next() * TAU, lean = 1.1 + rng.next() * 2.2, top = V(Math.sin(az0) * lean, 10.4 - lean * 0.22, Math.cos(az0) * lean);
  const at = (t) => V(top.x * t ** 1.9 * 0.9 + top.x * 0.1 * t, top.y * t, top.z * t ** 1.9 * 0.9 + top.z * 0.1 * t), n = [11, 5, 2][lod], pts = Array.from({ length: n + 1 }, (_, i) => at(i / n)); pts[0].y = -0.3;
  L.tube(pts, pts.map((p, i) => 0.115 + 0.055 * (1 - i / n) + 0.16 * Math.exp((-p.y - 0.1) / 0.45) + (i === n ? 0.02 : 0)), [8, 5, 3][lod], { tile: 'palm', shade: (p) => (0.68 + 0.32 * clamp01(p.y / 1.0)) * (1 - 0.35 * clamp01((p.y - top.y + 1.4) / 1.4)), v: 1 });
  const c = V(top.x, top.y - 0.8, top.z), m = [25, 19, 11][lod];
  for (let i = 0; i < m; i++) {
    const f = (i + 0.5) / m, el = lerp(1.36, -0.42, f ** 0.86) + (rng.next() - 0.5) * 0.14, az = i * 2.39996 + (rng.next() - 0.5) * 0.3, len = (4.1 + rng.next() * 0.7) * (0.70 + 0.30 * Math.sin(Math.min(1, f * 2.4) * Math.PI / 2));
    L.frond({ base: V(top.x + Math.sin(az) * 0.1, top.y + 0.15 * (1 - f), top.z + Math.cos(az) * 0.1), az, el, len, wid: lod === 2 ? 0.66 : 0.60, droop: 0.36 + 0.20 * Math.cos(el) + rng.next() * 0.08, seg: [7, 4, 2][lod], tile: 'coco', tone: 0.50 - 0.30 * f, k: 0.98 - 0.26 * f, fold: lod === 2 ? 0.2 : 0.62, centre: c, round: 0.42, sway: 0.20, glow: 0 });
  }
  if (lod < 2) { for (let i = 0; i < (lod ? 2 : 4); i++) { const az = i * 1.9 + 0.7; L.frond({ base: V(top.x, top.y - 0.1, top.z), az, el: -1.15, len: 2.7, wid: 0.42, droop: 0.06, seg: 3, tile: 'coco', fold: 0.9, centre: c, round: 0.1, col: pal.D, k: 0.9 }); }
    const col = new THREE.Color('#7f9a3c'), col2 = new THREE.Color('#b98a3a'); for (let i = 0; i < (lod ? 4 : 9); i++) { const a = i * 2.2, r = 0.26 + 0.10 * (i % 3); L.blob(V(top.x + Math.sin(a) * r, top.y - 0.28 - 0.11 * (i % 3), top.z + Math.cos(a) * r), V(0.135, 0.165, 0.135), lod ? 0 : 1, { col: i % 4 ? col : col2 }); } }
  return L;
}

function banana(seed, lod, pal) {
  const H = 4.2, rng = makeRng(seed), L = new Leafy(pal, H), stems = lod === 2 ? 1 : 2 + (seed % 2);
  for (let s = 0; s < stems; s++) {
    const a = s * 2.4 + rng.next(), d = s ? 0.7 + rng.next() * 0.4 : 0, h = s ? 1.2 + rng.next() * 0.9 : 2.3, x = Math.cos(a) * d, z = Math.sin(a) * d, top = V(x * 1.15, h, z * 1.15), c = V(top.x, h - 0.6, top.z);
    L.tube([V(x, -0.2, z), V(x, h * 0.5, z), top], [0.17, 0.13, 0.085].map((r) => r * (s ? 0.8 : 1)), [7, 5, 3][lod], { tile: 'palm', shade: (p) => 0.6 + 0.4 * clamp01(p.y / 0.8), col: (p) => _c.copy(pal.B).lerp(new THREE.Color('#8a6a48'), 0.4 * (Math.sin(p.y * 9 + s) * 0.5 + 0.5)) });
    const n = [s ? 6 : 9, s ? 5 : 7, 6][lod];
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, el = lerp(1.32, 0.15, f), az = i * 2.39996 + s + rng.next() * 0.3; L.frond({ base: top, az, el, len: (s ? 1.9 : 2.6) * (0.85 + rng.next() * 0.25), wid: s ? 0.42 : 0.56, droop: 0.30 + 0.42 * f, seg: [6, 3, 2][lod], tile: 'banana', tone: 0.62 - 0.38 * f, k: 1 - 0.2 * f, fold: -0.22, centre: c, round: 0.35, twist: (rng.next() - 0.5) * 0.7, sway: 0.14 }); }
    if (!s && lod === 0 && seed % 2) { // a bunch with its purple flower
      const b = V(top.x + 0.35, h - 0.05, top.z); L.tube([top, b, b.clone().add(V(0.22, -0.6, 0)), b.clone().add(V(0.24, -1.15, 0))], [0.05, 0.04, 0.035, 0.025], 5, { tile: 'palm', col: pal.L[1] });
      const col = new THREE.Color('#9fb43c'); for (let j = 0; j < 22; j++) { const q = b.clone().add(V(0.12 + 0.012 * j, -0.12 - (j >> 2) * 0.095, 0)), w = j * 1.65; L.blob(q.add(V(Math.cos(w) * 0.11, 0, Math.sin(w) * 0.11)), V(0.05, 0.085, 0.05), 0, { col }); }
      L.blob(b.clone().add(V(0.24, -1.28, 0)), V(0.085, 0.17, 0.085), 1, { col: new THREE.Color('#7a2648') });
    }
  }
  return L;
}

function pine(seed, lod, pal) {
  const H = 10, rng = makeRng(seed), L = new Leafy(pal, H), rows = [15, 10, 6][lod], per = [8, 6, 4][lod], c = V(0, 3, 0);
  L.tube(lod === 2 ? [V(0, 0, 0), V(0, 9, 0)] : [V(0, -0.3, 0), V(0, 0.3, 0), V(0, 3, 0), V(0, 9.4, 0)], lod === 2 ? [0.22, 0.05] : [0.42, 0.25, 0.19, 0.04], [7, 4, 3][lod], { shade: trunkShade(H, 0.8) });
  for (let r = 0; r < rows; r++) {
    const f = r / (rows - 1), y = lerp(1.5, 9.35, f ** 0.92), len = lerp(2.75, 0.55, f ** 0.9) * (1 + (rng.next() - 0.5) * 0.14);
    for (let i = 0; i < per; i++) { const az = (i / per) * TAU + r * 0.7 + rng.next() * 0.3; L.frond({ base: V(0, y, 0), az, el: lerp(0.10, 0.75, f), len: len * (0.9 + rng.next() * 0.2), wid: len * (lod === 2 ? 0.62 : 0.48), droop: lerp(0.36, 0.08, f), seg: lod === 2 ? 1 : 2, tile: 'needle', tone: 0.16 + 0.34 * f + rng.next() * 0.12, k: 0.80 + 0.22 * f, fold: 0.38, centre: V(0, y - 1.4, 0), round: 0.55, sway: 0.06, flutter: 0.3, glow: L.pal.glow || 0 }); }
  }
  const tip = lod === 2 ? 1 : 3; for (let i = 0; i < tip; i++) L.frond({ base: V(0, 9.0, 0), az: i * 2.1, el: 1.35, len: 1.25, wid: 0.3, droop: 0.02, seg: 1, tile: 'needle', tone: 0.6, centre: c, round: 0.5 });
  return L;
}

function bush(seed, lod, pal, { blossom = 0, tile = null } = {}) {
  const H = 1.5, rng = makeRng(seed), L = new Leafy(pal, H * 3), puffs = [{ c: V(0, 0.62, 0), r: V(0.85, 0.72, 0.85) }];
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + rng.next(), d = 0.62 + rng.next() * 0.25, r = 0.5 + rng.next() * 0.18; puffs.push({ c: V(Math.cos(a) * d, r * 0.62, Math.sin(a) * d), r: V(r * 1.1, r * 0.92, r * 1.1) }); }
  clothe(L, makeRng(seed + 9), puffs, { centre: V(0, 0, 0), lod, per: 20, size: 1.12, tile: tile || (seed % 2 ? 'broad' : 'fine'), blossom, topTone: 0.75, coreTone: 0.05 });
  return L;
}
const flowerBush = (s, lod, pal) => bush(s, lod, pal, { blossom: 0.55 });

// 2 m of clipped hedge, 1.2 m high: laid along a path by kit.hedge
function hedge(seed, lod, pal) {
  const rng = makeRng(seed), L = new Leafy(pal, 6), n = [84, 34, 12][lod], S = [0.33, 0.48, 0.74][lod], X = 1.05, Y = 1.12, Z = 0.36, up = V();
  for (const x of [-0.62, 0, 0.62]) L.blob(V(x, Y * 0.46, 0), V(0.50, Y * 0.50, Z * 0.72), lod ? 0 : 1, { col: L.shade(0.10, 0.6).clone(), tile: 'broad' });
  for (let i = 0; i < n; i++) {
    const f = rng.next(), side = f < 0.36 ? 1 : f < 0.72 ? -1 : 0, end = f > 0.94, p = end ? V((rng.next() < 0.5 ? -1 : 1) * X, 0.15 + rng.next() * (Y - 0.15), (rng.next() * 2 - 1) * Z) : side ? V((rng.next() * 2 - 1) * X, 0.12 + rng.next() * (Y - 0.12), side * Z) : V((rng.next() * 2 - 1) * X, Y, (rng.next() * 2 - 1) * Z), nrm = side ? V(0, 0.25, side) : V(0, 1, 0);
    nrm.add(V(rng.next() - 0.5, rng.next() - 0.5, rng.next() - 0.5).multiplyScalar(0.55)).normalize(); const r = V().crossVectors(Math.abs(nrm.y) > 0.9 ? V(1, 0, 0) : UP, nrm).normalize(); up.crossVectors(nrm, r); const w = rng.next() * TAU, a = r.clone().multiplyScalar(Math.cos(w) * S).addScaledVector(up, Math.sin(w) * S), b = up.clone().multiplyScalar(Math.cos(w) * S).addScaledVector(r, -Math.sin(w) * S);
    const h = p.y / Y; L.card(p, a, b, i % 2 ? 'fine' : 'broad', (q) => _n2.set(0, side ? 0.35 : 1, side * 1).addScaledVector(nrm, 0.35).normalize(), L.shade(0.15 + 0.5 * h * h + rng.next() * 0.2, 0.55 + 0.45 * h).clone(), { sway: 0.02 * h, flutter: 0.35 });
  }
  return L;
}

function fern(seed, lod, pal) {
  const rng = makeRng(seed), L = new Leafy(pal, 4), n = [13, 8, 5][lod];
  for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; L.frond({ base: V(0, 0.02, 0), az: i * 2.39996 + rng.next() * 0.4, el: lerp(1.25, 0.45, f), len: 1.0 + rng.next() * 0.35, wid: 0.24, droop: 0.55, seg: [4, 2, 1][lod], tile: 'fern', tone: 0.55 - 0.25 * f, k: 0.95, fold: 0.18, centre: V(0, -0.4, 0), round: 0.45, sway: 0.10 }); }
  return L;
}

// big heart-shaped leaves on stalks (taro, philodendron): the floor of a jungle, the edge of a pond
function taro(seed, lod, pal) {
  const rng = makeRng(seed), L = new Leafy(pal, 4), n = [9, 6, 4][lod], T = TILE.heart;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, az = i * 2.39996 + rng.next() * 0.4, h = lerp(1.35, 0.4, f) * (0.85 + rng.next() * 0.3), out = lerp(0.15, 0.85, f), hub = V(Math.sin(az) * out, h, Math.cos(az) * out), S = lerp(0.46, 0.36, f) * (0.9 + rng.next() * 0.3);
    if (lod < 2) L.tube([V(0, 0, 0), V(hub.x * 0.35, h * 0.62, hub.z * 0.35), hub], [0.035, 0.028, 0.018], 3, { col: L.shade(0.7).clone(), shade: (p, t) => 0.5 + 0.5 * t });
    const d = V(Math.sin(az), -0.55, Math.cos(az)).normalize(), s = V(Math.cos(az), 0, -Math.sin(az)), up = V().crossVectors(d, s).normalize(); if (up.y < 0) up.negate();
    const row = []; for (const y of [-1, 0, 1]) for (const x of [-1, 0, 1]) { const q = hub.clone().addScaledVector(d, S * (y * 1.1 + 0.55)).addScaledVector(s, x * S).addScaledVector(up, Math.abs(x) * S * 0.32 - (y + 1) ** 2 * S * 0.08); const nn = up.clone().addScaledVector(s, -x * 0.35).add(V(0, 0.35, 0)).normalize(); row.push(L.vert(q, nn, T[0] + T[2] * (0.5 + 0.5 * y), T[1] + T[3] * (0.5 + 0.5 * x), L.shade(0.62 - 0.35 * f + 0.15 * (y + 1) * 0.5, 0.95 - 0.2 * f), 0.08, 1, 0.4)); }
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = b * 3 + a; L.i.push(row[o], row[o + 1], row[o + 4], row[o], row[o + 4], row[o + 3]); }
  }
  return L;
}

/** what K.trees can plant: nominal height (m), atlas, palette, crown radius, viewing distances of the near and the middle mesh */
export const SPECIES = {
  broadleaf: { f: broadleaf, H: 8, r: 5, pal: 'summer', near: 46, mid: 130 }, blossom: { f: blossomTree, H: 8, r: 5, pal: 'sakura', near: 46, mid: 130 },
  rain: { f: umbrella, H: 8.2, r: 7.5, pal: 'rain', near: 52, mid: 150 }, flame: { f: (s, l, p) => umbrella(s, l, p, { blossom: 0.75 }), H: 8.2, r: 7.5, pal: 'flame', near: 52, mid: 150 },
  jungle: { f: jungle, H: 25, r: 14, pal: 'jungle', near: 75, mid: 190 }, pine: { f: pine, H: 10, r: 5.5, pal: 'pine', near: 42, mid: 120 },
  sugarPalm: { f: sugarPalm, H: 15, r: 8, pal: 'sugar', atlas: 'fronds', near: 48, mid: 130 }, coconut: { f: coconut, H: 11.5, r: 8, pal: 'coco', atlas: 'fronds', near: 48, mid: 130 },
  banana: { f: banana, H: 4.2, r: 3.2, pal: 'banana', atlas: 'fronds', near: 34, mid: 85, to: 260 }, bush: { f: bush, H: 1.3, r: 1.5, pal: 'summer', near: 22, mid: 60, to: 190 }, flowerBush: { f: flowerBush, H: 1.3, r: 1.5, pal: 'flame', near: 22, mid: 60, to: 190 },
  hedge: { f: hedge, H: 1.15, r: 1.5, pal: 'summer', near: 24, mid: 60, to: 240 }, fern: { f: fern, H: 0.9, r: 1.3, pal: 'jungle', atlas: 'fronds', near: 20, mid: 48, to: 110 }, taro: { f: taro, H: 1.4, r: 1.3, pal: 'jungle', near: 20, mid: 50, to: 130 },
};
const cache = new Map();
/** the bare geometry of a plant (lod 0 near, 1 middle, 2 far), for things of your own */
export function plantGeometry(kind, { seed = 1, lod = 0, palette = null } = {}) {
  const S = SPECIES[kind], key = `${kind}|${seed}|${lod}|${JSON.stringify(palette)}`;
  if (!cache.has(key)) { if (cache.size > 160) cache.clear(); cache.set(key, S.f(seed, lod, colours(palette, S.pal)).geometry()); }
  return cache.get(key).clone();
}

/** plant a species at spots { x, y?, z, s?, ry?, c? }.
 *  height: [from, to] in m; palette: name in PALETTES or { leaf: [3], bark, blossom, glow }; variants; tint: how different the single
 *  trees are (0..1); near: factor on the viewing distances; lean: up to this many radians; cast: shadows; sink: metres into the ground */
export function trees(K, kind, spots, { height = null, palette = null, variants = 2, seed = 1, tint = 0.14, near = 1, lean = 0.05, cast = true, sink = 0.05, glow = 2.2, through = null, thin = false } = {}) {
  const S = SPECIES[kind]; if (!S) throw new Error('kit.trees: unknown kind ' + kind);
  const rng = makeRng(seed * 977 + spots.length), pal = colours(palette, S.pal), mat = leafMaterial(K, { atlas: S.atlas || 'leaves', glow: pal.glow ? glow : 0, through: through ?? (S.atlas ? 0.6 : 0.9), rough: S.atlas ? 0.72 : 0.68 });
  const out = [];
  for (let v = 0; v < variants; v++) {
    const items = spots.filter((_, i) => i % variants === v).map((p) => {
      const h = p.h ?? (height ? rng.range(height[0], height[1]) : S.H * rng.range(0.85, 1.15)), s = (p.s ?? 1) * (h / S.H), w = s * rng.range(0.92, 1.08);
      const c = p.c ? new THREE.Color(p.c) : new THREE.Color().setHSL(0, 0, 1).offsetHSL(0, 0, 0); if (!p.c) { const t = (rng.next() - 0.5) * tint, b = 1 + (rng.next() - 0.5) * tint * 1.6; c.setRGB(b * (1 + t), b, b * (1 - t * 1.2)); }
      return { x: p.x, y: (p.y ?? K.height(p.x, p.z)) - sink * s, z: p.z, s: [w, s, w], ry: p.ry ?? rng.next() * TAU, rx: (rng.next() - 0.5) * 2 * lean, rz: (rng.next() - 0.5) * 2 * lean, c };
    });
    if (!items.length) continue;
    const g = [0, 1, 2].map((lod) => S.f(seed * 31 + v * 7 + 1, lod, pal).geometry());
    out.push(new Pool(K, { name: kind, items, radius: S.r, height: S.H, thin, lods: [
      { to: S.near * near, parts: [{ geo: g[0], mat }], cast }, { to: S.mid * near, parts: [{ geo: g[1], mat }], cast }, { to: S.to ? S.to * near : Infinity, parts: [{ geo: g[2], mat, receive: false }], cast: false }] }));
  }
  return out;
}

/** a clipped hedge along points [[x, z] …] */
export function hedgeAlong(K, path, { height = 1.15, palette = null, closed = false, ...o } = {}) {
  const spots = []; const P = closed ? [...path, path[0]] : path;
  for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.9)); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; spots.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, ry: -Math.atan2(bz - az, bx - ax) + (j % 2 ? Math.PI : 0) }); } }
  return trees(K, 'hedge', spots, { height: [height * 0.97, height * 1.03], palette, lean: 0, ...o });
}
