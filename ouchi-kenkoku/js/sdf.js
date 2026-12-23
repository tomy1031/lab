// sdf.js — 継ぎ目のない ぬいぐるみの 体を つくる。
// 丸・だ円・先細りの 棒を なめらかに 溶かし合わせた 距離場を、サーフェスネットで 1 枚の メッシュに する。
// 色・骨の 重み・毛の 長さは、近い 部品から なめらかに 混ぜる。
import * as THREE from 'three';

const V = (a) => new THREE.Vector3(...a);

/** だ円  { e:[x,y,z], r:[rx,ry,rz], rot?:[x,y,z] } / 先細りの棒 { a,b, ra,rb }  共通: { c:色, bone, k:溶け具合, fur } */
function compile(parts) {
  return parts.map((p) => {
    const o = { bone: p.bone || 0, c: new THREE.Color(p.c), c2: p.c2 ? new THREE.Color(p.c2) : null, k: p.k ?? 0.05, fur: p.fur ?? 1 };
    if (p.e) {
      const [x, y, z] = p.e, [a, b, c] = p.r, m = Math.min(a, b, c);
      const inv = p.rot ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...p.rot)).transpose().elements : null;
      o.d = (px, py, pz) => {
        let qx = px - x, qy = py - y, qz = pz - z;
        if (inv) { const u = qx, v = qy, w = qz; qx = inv[0] * u + inv[4] * v + inv[8] * w; qy = inv[1] * u + inv[5] * v + inv[9] * w; qz = inv[2] * u + inv[6] * v + inv[10] * w; }
        const k0 = Math.hypot(qx / a, qy / b, qz / c), k1 = Math.hypot(qx / (a * a), qy / (b * b), qz / (c * c));
        return k1 < 1e-6 ? -m : (k0 * (k0 - 1)) / k1;
      };
      o.t = () => 0; o.min = [x - Math.max(a, b, c), y - Math.max(a, b, c), z - Math.max(a, b, c)]; o.max = [x + Math.max(a, b, c), y + Math.max(a, b, c), z + Math.max(a, b, c)];
    } else {
      const A = p.a, B = p.b, ra = p.ra, rb = p.rb ?? p.ra;
      const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], l2 = dx * dx + dy * dy + dz * dz;
      o.t = (x, y, z) => Math.min(1, Math.max(0, ((x - A[0]) * dx + (y - A[1]) * dy + (z - A[2]) * dz) / l2));
      o.d = (x, y, z) => { const t = o.t(x, y, z); return Math.hypot(x - A[0] - dx * t, y - A[1] - dy * t, z - A[2] - dz * t) - (ra + (rb - ra) * t); };
      const R = Math.max(ra, rb);
      o.min = A.map((v, i) => Math.min(v, B[i]) - R); o.max = A.map((v, i) => Math.max(v, B[i]) + R);
    }
    return o;
  });
}

function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }

export function buildSDF(parts, { cell = 0.022, paints = [], skin = true } = {}) {
  const P = compile(parts), field = (x, y, z) => { let d = P[0].d(x, y, z); for (let i = 1; i < P.length; i++) d = smin(d, P[i].d(x, y, z), P[i].k); return d; };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of P) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.min[i]); hi[i] = Math.max(hi[i], p.max[i]); }
  const pad = cell * 3, n = lo.map((v, i) => Math.ceil((hi[i] - v + pad * 2) / cell) + 1), [nx, ny, nz] = n;
  const ox = lo[0] - pad, oy = lo[1] - pad, oz = lo[2] - pad;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; ) {
    const d = field(ox + i * cell, oy + j * cell, oz + k * cell); F[id(i, j, k)] = d;
    // 表面から 遠い 所は とばす（距離場なので 安全）
    let s = Math.max(1, Math.floor((Math.abs(d) * 0.6) / cell)); s = Math.min(s, nx - i);
    for (let q = 1; q < s; q++) F[id(i + q, j, k)] = d; i += s;
  }
  const vid = new Int32Array(F.length).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const g = (a, b, d) => F[id(i + a, j + b, k + d)];
    for (let e = 0; e < 12; e++) {
      const ax = e >> 2, u = e & 1, v = (e >> 1) & 1;
      const a = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0], b = a.slice(); b[ax] = 1;
      const f0 = g(...a), f1 = g(...b); if (f0 < 0 === f1 < 0) continue;
      const t = f0 / (f0 - f1); sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; c++;
    }
    if (c) { vid[id(i, j, k)] = pos.length / 3; pos.push(ox + (i + sx / c) * cell, oy + (j + sy / c) * cell, oz + (k + sz / c) * cell); }
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const f = F[id(i, j, k)] < 0;
    if (f !== F[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !f);
    if (f !== F[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !f);
    if (f !== F[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !f);
  }
  const nV = pos.length / 3, nor = new Float32Array(nV * 3), col = new Float32Array(nV * 3), fur = new Float32Array(nV);
  const si = new Uint16Array(nV * 4), sw = new Float32Array(nV * 4), h = cell * 0.5, c = new THREE.Color();
  const PT = paints.map((q) => ({ ...q, col: q.c ? new THREE.Color(q.c) : null }));
  for (let v = 0; v < nV; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], gx, gy, gz;
    for (let it = 0; it < 2; it++) { // 表面へ 寄せる
      gx = field(x + h, y, z) - field(x - h, y, z); gy = field(x, y + h, z) - field(x, y - h, z); gz = field(x, y, z + h) - field(x, y, z - h);
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      const d = Math.max(-cell * 0.5, Math.min(cell * 0.5, field(x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d;
    }
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor[v * 3] = gx; nor[v * 3 + 1] = gy; nor[v * 3 + 2] = gz;
    let W = 0, r = 0, g = 0, b = 0, fl = 0; const bw = new Map();
    for (const p of P) {
      const d = p.d(x, y, z), w = Math.exp(-Math.max(0, d) * 46), w2 = Math.exp(-Math.max(0, d) * 26); if (w < 1e-4 && w2 < 1e-3) continue;
      c.copy(p.c); if (p.c2) c.lerp(p.c2, p.t(x, y, z)); W += w; r += c.r * w; g += c.g * w; b += c.b * w; fl += p.fur * w;
      if (Array.isArray(p.bone)) { // 棒は 根元の 骨から 先の 骨へ
        const t = p.t(x, y, z), s = t * t * (3 - 2 * t); bw.set(p.bone[0], (bw.get(p.bone[0]) || 0) + w2 * (1 - s)); bw.set(p.bone[1], (bw.get(p.bone[1]) || 0) + w2 * s);
      } else bw.set(p.bone, (bw.get(p.bone) || 0) + w2);
    }
    W = W || 1; r /= W; g /= W; b /= W; fl /= W;
    for (const q of PT) {
      const d = Math.hypot((x - q.p[0]) / q.r[0], (y - q.p[1]) / q.r[1], (z - q.p[2]) / q.r[2]), s = Math.max(0, 1 - d), a = Math.min(1, s * (q.hard ?? 2)) * (q.a ?? 1);
      if (q.col) { r += (q.col.r - r) * a; g += (q.col.g - g) * a; b += (q.col.b - b) * a; }
      if (q.fur != null) fl += (q.fur - fl) * a;
    }
    col[v * 3] = r; col[v * 3 + 1] = g; col[v * 3 + 2] = b; fur[v] = fl;
    const top = [...bw].sort((m, o) => o[1] - m[1]).slice(0, 4), S = top.reduce((s, t) => s + t[1], 0) || 1;
    top.forEach(([bn, w], i) => { si[v * 4 + i] = bn; sw[v * 4 + i] = w / S; });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aFur', new THREE.BufferAttribute(fur, 1));
  if (skin) { geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
  geo.setIndex(idx); geo.computeBoundingSphere();
  /** 正面（+z）から 見た 表面の z */
  const front = (x, y) => { let z = hi[2] + 0.05; for (let i = 0; i < 60; i++) { const d = field(x, y, z); if (d < 0.0006) break; z -= d * 0.8; } return z; };
  return { geo, field, front };
}

/** 同じ 形を n 枚 重ねて、毛の 層を 1 回の 描画に まとめる */
export function shellGeometry(src, n) {
  const g = new THREE.BufferGeometry(), nv = src.attributes.position.count;
  for (const [name, a] of Object.entries(src.attributes)) {
    const arr = new a.array.constructor(a.array.length * n); for (let i = 0; i < n; i++) arr.set(a.array, i * a.array.length);
    g.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  const sh = new Float32Array(nv * n), ix = new Uint32Array(src.index.count * n);
  for (let i = 0; i < n; i++) { sh.fill((i + 1) / n, i * nv, (i + 1) * nv); for (let j = 0; j < src.index.count; j++) ix[i * src.index.count + j] = src.index.array[j] + i * nv; }
  g.setAttribute('aShell', new THREE.BufferAttribute(sh, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = src.boundingSphere.clone();
  return g;
}
export { V };
