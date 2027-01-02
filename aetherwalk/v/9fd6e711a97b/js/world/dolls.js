// js/world/dolls.js — 島の人びとの体と顔（ぜんぶコードで作る）。
// 1 人 = 骨つきの体 1 枚（頂点の色で塗る）＋ 顔 1 枚（絵を貼る）。体・髪・服はなめらかな輪をつないで作り、
// 髪と すそ は小さなばねの骨でゆれる。顔は 512×512 の絵に、目・まゆ・口を描き、表情・まばたき・口の動きで描き直す。
// 向き：前は −Z、右手は +X。原点は足もと。単位は m（おとなの女性で 1.6 m）。
import * as THREE from 'three';
import { LOOKS } from './dollLooks.js';

const TAU = Math.PI * 2, S = Math.sin, C = Math.cos;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const _c = new THREE.Color(), _c2 = new THREE.Color();
const mix = (a, b, k) => _c.set(a).lerp(_c2.set(b), k).getHex();

// ── 骨（親, 位置）。体つき D で高さが変わる ──
const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'foL', 'thR', 'shR', 'foR', 'skF', 'skB', 'skL', 'skR', 'hb1', 'hb2', 'hb3', 'hl1', 'hl2', 'hr1', 'hr2', 'cp1', 'cp2'];
const BI = Object.fromEntries(BONES.map((n, i) => [n, i]));
const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', uaL: 'chest', faL: 'uaL', haL: 'faL', uaR: 'chest', faR: 'uaR', haR: 'faR', thL: 'hips', shL: 'thL', foL: 'shL', thR: 'hips', shR: 'thR', foR: 'shR', skF: 'hips', skB: 'hips', skL: 'hips', skR: 'hips', hb1: 'head', hb2: 'hb1', hb3: 'hb2', hl1: 'head', hl2: 'hl1', hr1: 'head', hr2: 'hr1', cp1: 'chest', cp2: 'cp1' };
const BUILD = {
  f: { hip: 0.83, waist: 0.975, chest: 1.095, sho: 1.245, neck: 1.282, chin: 1.31, shX: 0.128, arm: 0.245, fore: 0.225, hipX: 0.075, bust: 1, wide: 1, headK: 1.19, limb: 1 },
  m: { hip: 0.88, waist: 1.03, chest: 1.17, sho: 1.355, neck: 1.395, chin: 1.422, shX: 0.166, arm: 0.275, fore: 0.25, hipX: 0.085, bust: 0, wide: 1.2, headK: 1.12, limb: 1.22 },
  big: { hip: 0.8, waist: 0.95, chest: 1.11, sho: 1.305, neck: 1.335, chin: 1.355, shX: 0.212, arm: 0.28, fore: 0.255, hipX: 0.1, bust: 0, wide: 1.52, headK: 1.2, limb: 1.55 },
  elder: { hip: 0.74, waist: 0.88, chest: 1.01, sho: 1.18, neck: 1.21, chin: 1.232, shX: 0.155, arm: 0.26, fore: 0.235, hipX: 0.085, bust: 0, wide: 1.2, headK: 1.18, limb: 1.1 },
  child: { hip: 0.46, waist: 0.56, chest: 0.65, sho: 0.752, neck: 0.774, chin: 0.79, shX: 0.092, arm: 0.155, fore: 0.14, hipX: 0.055, bust: 0, wide: 0.82, headK: 1.17, limb: 0.86 },
  teen: { hip: 0.76, waist: 0.89, chest: 1.0, sho: 1.135, neck: 1.168, chin: 1.192, shX: 0.116, arm: 0.225, fore: 0.205, hipX: 0.068, bust: 0.45, wide: 0.92, headK: 1.2, limb: 0.92 },
};
const HEAD_H = 0.25;
function restBones(D) {
  const ax = D.shX, hc = D.chin + HEAD_H * D.headK * 0.4;
  const p = {
    hips: [0, D.hip + 0.05, 0], spine: [0, D.waist, 0], chest: [0, D.chest, 0], neck: [0, D.neck, 0.006], head: [0, D.chin + 0.02, 0.012],
    cp1: [0, D.sho, 0.07], cp2: [0, (D.sho + D.hip) / 2, 0.11],
    skF: [0, D.hip + 0.06, -0.06], skB: [0, D.hip + 0.06, 0.06], skL: [-0.08, D.hip + 0.06, 0], skR: [0.08, D.hip + 0.06, 0],
    hb1: [0, hc + 0.03, 0.09], hb2: [0, hc - 0.16, 0.12], hb3: [0, hc - 0.36, 0.12],
    hl1: [-0.1, hc + 0.02, 0], hl2: [-0.115, hc - 0.14, 0], hr1: [0.1, hc + 0.02, 0], hr2: [0.115, hc - 0.14, 0],
  };
  for (const [s, k] of [['L', -1], ['R', 1]]) {
    p['ua' + s] = [ax * k, D.sho - 0.015, 0.004]; p['fa' + s] = [(ax + 0.028) * k, D.sho - 0.015 - D.arm, 0.008]; p['ha' + s] = [(ax + 0.045) * k, D.sho - 0.015 - D.arm - D.fore, 0];
    p['th' + s] = [D.hipX * k, D.hip, 0]; p['sh' + s] = [(D.hipX + 0.004) * k, D.hip * 0.535, -0.004]; p['fo' + s] = [(D.hipX + 0.006) * k, 0.075, 0.012];
  }
  return p;
}

// ── 形づくり：輪をつなぐ ──
class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.si = []; this.sw = []; this.ix = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, hex, w, u = 0, v = 0) {
    this.p.push(x, y, z); this.n.push(0, 0, 0); this.uv.push(u, v);
    if (typeof hex === 'number') { _c.set(hex); this.c.push(_c.r, _c.g, _c.b); } else this.c.push(...hex);
    let t = 0; const W = w.filter((e) => e[1] > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4); for (const e of W) t += e[1];
    for (let i = 0; i < 4; i++) { this.si.push(W[i] ? BI[W[i][0]] : 0); this.sw.push(W[i] ? W[i][1] / t : 0); }
    return this.count - 1;
  }
  /** 三角形の範囲 [a, b) の法線をなめらかに。flip：外を向くように（中心 c から見て） */
  smooth(i0, v0, out = true, ctr = null) {
    const { p, n, ix } = this;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
    let sum = 0;
    const face = (i) => {
      const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
      A.set(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]); B.set(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]); return A.cross(B);
    };
    if (out && ctr) {
      for (let i = i0; i < ix.length; i += 3) { const N = face(i), a = ix[i] * 3, q = ctr(ix[i]); D.set(p[a] - q[0], p[a + 1] - q[1], p[a + 2] - q[2]); sum += Math.sign(N.dot(D)); }
      if (sum < 0) for (let i = i0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    }
    for (let i = i0; i < ix.length; i += 3) { const N = face(i); for (let k = 0; k < 3; k++) { const a = ix[i + k] * 3; n[a] += N.x; n[a + 1] += N.y; n[a + 2] += N.z; } }
    for (let i = v0 * 3; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  }
  /** 輪の列をつなぐ。ring: { c:[x,y,z], rx, rz, u, v, col, w, f(θ, i) → 半径の倍率 } capA / capB：端をふさぐ */
  loft(rings, { seg = 12, capA = false, capB = false, arc = null } = {}) {
    if (DETAIL < 1) seg = Math.max(Math.min(seg, 4), Math.round(seg * DETAIL));
    const v0 = this.count, i0 = this.ix.length, ctrs = [], full = !arc, m = full ? seg : seg + 1;
    rings.forEach((r) => {
      const u = r.u || [1, 0, 0], v = r.v || [0, 0, 1];
      for (let j = 0; j < m; j++) {
        const th = full ? (j / seg) * TAU : lerp(arc[0], arc[1], j / seg);
        const k = r.f ? r.f(th, j) : 1, a = C(th) * r.rx * k, b = S(th) * r.rz * k;
        const y = r.dy ? r.dy(th) : 0;
        this.vert(r.c[0] + u[0] * a + v[0] * b, r.c[1] + u[1] * a + v[1] * b + y, r.c[2] + u[2] * a + v[2] * b, typeof r.col === 'function' ? r.col(th, j) : r.col, typeof r.w === 'function' ? r.w(th) : r.w);
        ctrs.push(r.c);
      }
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) {
      const a = v0 + i * m + j, b = v0 + i * m + (full ? (j + 1) % seg : j + 1), c = a + m, d = b + m;
      this.ix.push(a, c, b, b, c, d);
    }
    const cap = (ri) => {
      const r = rings[ri], k = this.vert(r.c[0], r.c[1], r.c[2], typeof r.col === 'function' ? r.col(0, 0) : r.col, typeof r.w === 'function' ? r.w(0) : r.w); ctrs.push(rings[ri ? ri - 1 : 1].c);
      for (let j = 0; j < seg; j++) { const a = v0 + ri * m + j, b = v0 + ri * m + (j + 1) % seg; if (ri) this.ix.push(a, k, b); else this.ix.push(a, b, k); }
    };
    if (capA) cap(0); if (capB) cap(rings.length - 1);
    this.smooth(i0, v0, true, (vi) => ctrs[vi - v0]);
    return this;
  }
  /** 毛束・リボン・指：曲線にそった、先の細い束。pts は点の列、col(t) は根もと→先の色 */
  lock(pts, { w = 0.02, t = 0.012, col, weight, seg = 6, n = 7, taper = (k) => Math.pow(1 - k, 0.75) * (0.55 + 0.45 * Math.min(1, k * 5)), side = null, curl = 0 } = {}) {
    if (DETAIL < 1) n = Math.max(3, Math.round(n * DETAIL)); const cur = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), false, 'centripetal'), rings = [];
    const T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), P = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const k = i / n; cur.getPoint(k, P); cur.getTangent(k, T);
      if (side) U.set(...side); else U.set(-P.z, 0, P.x);           // 幅の向き：頭のまわりにそわせる
      U.addScaledVector(T, -U.dot(T)); if (U.lengthSq() < 1e-6) U.set(1, 0, 0); U.normalize(); V.crossVectors(T, U).normalize();
      if (curl) { const a = curl * k; const u2 = U.clone().multiplyScalar(C(a)).addScaledVector(V, S(a)); V.crossVectors(T, u2).normalize(); U.copy(u2); }
      const r = Math.max(0.0006, taper(k));
      rings.push({ c: [P.x, P.y, P.z], u: U.toArray(), v: V.toArray(), rx: w * r, rz: t * r, col: typeof col === 'function' ? (th) => col(k, th) : col, w: typeof weight === 'function' ? weight(k, P) : weight });
    }
    return this.loft(rings, { seg, capA: true, capB: true });
  }
  ball(c, r, col, w, { seg = 8, n = 6, sx = 1, sy = 1, sz = 1 } = {}) {
    const rings = [];
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI, q = Math.max(0.0005, C(a) * r); rings.push({ c: [c[0], c[1] + S(a) * r * sy, c[2]], rx: q * sx, rz: q * sz, col, w }); }
    return this.loft(rings, { seg });
  }
  /** 布の板（両面）：点の格子 P(u, v) */
  sheet(nu, nv, P, col, weight) {
    const v0 = this.count, i0 = this.ix.length;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = P(i / nu, j / nv); this.vert(q[0], q[1], q[2], col(i / nu, j / nv), weight(i / nu, j / nv)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.ix.push(a, c, b, b, c, d); }
    this.smooth(i0, v0, false); return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.ix); g.computeBoundingSphere(); return g;
  }
}

// ── 頭：あごから頭のてっぺんまでの輪（m、頭の高さ 0.25）。[t, 半幅, 前, 後] ──
const HEAD = [
  [0.0, 0.009, -0.083, -0.058], [0.025, 0.0255, -0.0895, -0.036], [0.06, 0.044, -0.0935, -0.014], [0.11, 0.063, -0.095, 0.014], [0.165, 0.077, -0.0955, 0.036], [0.23, 0.0875, -0.0955, 0.058],
  [0.31, 0.0935, -0.095, 0.076], [0.4, 0.097, -0.0945, 0.09], [0.5, 0.0995, -0.0975, 0.1], [0.62, 0.0995, -0.099, 0.106], [0.72, 0.096, -0.095, 0.105], [0.81, 0.0875, -0.086, 0.096], [0.88, 0.0755, -0.0715, 0.082], [0.94, 0.056, -0.05, 0.06], [0.98, 0.033, -0.027, 0.036], [1.0, 0.002, 0.003, 0.007],
];
const headAt = (t, jaw = 0) => {
  let i = 0; while (i < HEAD.length - 2 && HEAD[i + 1][0] < t) i++;
  const a = HEAD[i], b = HEAD[i + 1], k = clamp((t - a[0]) / (b[0] - a[0]));
  const w = lerp(a[1], b[1], k), j = 1 + jaw * (1 - smooth(0.05, 0.5, t));
  return [w * j, lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
};
/** 頭の表面の点（θ：0 = 前、+ = 右まわり）。out：表面から浮かせる量 */
function headPoint(th, t, out = 0, jaw = 0) {
  const [w, f, b] = headAt(t, jaw), cz = (f + b) / 2, rz = (b - f) / 2, s = S(th), c = -C(th), e = 0.9;
  const x = Math.sign(s) * Math.pow(Math.abs(s), e), z = Math.sign(c) * Math.pow(Math.abs(c), e);
  const yo = t > 0.75 ? (t - 0.75) * 4 * out : 0;
  return [x * (w + out), t * HEAD_H + yo, cz + z * (rz + out)];
}

function buildHead(M, L, D, y0) {
  const seg = 30, ts = [0, 0.025, 0.05, 0.08, 0.12, 0.16, 0.2, 0.24, 0.28, 0.32, 0.36, 0.4, 0.44, 0.48, 0.53, 0.58, 0.64, 0.7, 0.76, 0.82, 0.88, 0.93, 0.97, 1.0], K = D.headK, jaw = L.jaw || 0;
  const v0 = M.count, i0 = M.ix.length;
  for (const t of ts) for (let j = 0; j < seg; j++) {
    // 前（−Z）の点を細かく
    let a = (j / seg) * TAU - Math.PI; a -= 0.42 * S(a);
    const q = headPoint(a, t, 0, jaw), fr = Math.max(0, C(a));
    // 鼻・目のくぼみ・ほほ・くちびる
    const nx = Math.exp(-Math.pow(q[0] / 0.0085, 2)), ny = Math.exp(-Math.pow((t - 0.285) / 0.045, 2));
    q[2] -= nx * ny * 0.0095 * (L.nose ?? 1) + nx * Math.exp(-Math.pow((t - 0.37) / 0.07, 2)) * 0.003 * (L.nose ?? 1);
    q[2] += Math.exp(-Math.pow((Math.abs(q[0]) - 0.04) / 0.022, 2) - Math.pow((t - 0.41) / 0.08, 2)) * 0.005 * (fr > 0 ? 1 : 0);
    q[2] -= Math.exp(-Math.pow(q[0] / 0.018, 2) - Math.pow((t - 0.165) / 0.035, 2)) * 0.0028 * (fr > 0 ? 1 : 0);
    M.vert(q[0] * K, y0 + q[1] * K, q[2] * K, 0xffffff, [['head', 1]], 0.5 + q[0] / 0.22, t * HEAD_H / 0.26);
  }
  for (let i = 0; i < ts.length - 1; i++) for (let j = 0; j < seg; j++) { const a = v0 + i * seg + j, b = v0 + i * seg + (j + 1) % seg; M.ix.push(a, a + seg, b, b, a + seg, b + seg); }
  M.smooth(i0, v0, true, () => [0, y0 + 0.12, 0]);
  // 顔の法線を丸くそろえる：影が鼻やほほでちぎれず、絵のように見える
  for (let i = v0; i < M.count; i++) {
    const x = M.p[i * 3], y = M.p[i * 3 + 1] - y0 - 0.115, z = M.p[i * 3 + 2] - 0.012, l = Math.hypot(x, y * 0.8, z), k = 0.72;
    let a = lerp(M.n[i * 3], x / l, k), b = lerp(M.n[i * 3 + 1], y * 0.8 / l, k), c = lerp(M.n[i * 3 + 2], z / l, k); const q = Math.hypot(a, b, c); M.n[i * 3] = a / q; M.n[i * 3 + 1] = b / q; M.n[i * 3 + 2] = c / q;
  }
}

// ── 髪 ──
function buildHair(M, L, D, y0) {
  const H = L.hair; if (!H) return;
  const K = D.headK, base = H.color, tip = H.tip ?? mix(base, 0xffffff, 0.16), dark = H.dark ?? mix(base, 0x1a1028, 0.38), lite = H.lite ?? mix(base, 0xffffff, 0.38);
  const P = (th, t, o = 0.012) => { const q = headPoint(th, t, o); return [q[0] * K, y0 + q[1] * K, q[2] * K]; };
  const ring = (t) => Math.exp(-Math.pow((t - 0.76) / 0.045, 2)) * 0.8;     // 天使の輪
  const colAt = (t) => { const k = ring(t); return mix(mix(dark, base, smooth(0.3, 0.7, t)), lite, k); };
  const colLock = (k, th) => mix(mix(mix(base, dark, 0.18 * (1 - S(th || 0))), lite, Math.exp(-Math.pow((k - 0.26) / 0.1, 2)) * 0.62), tip, smooth(0.5, 1, k));
  // 頭をおおう髪：後ろは首すじまで、前は生えぎわまで
  if (H.style !== 'bald') {
    const line = H.line ?? 0.79, low = H.low ?? 0.2, o = H.vol ?? 0.016;
    const rows = 9, seg = 26, v0 = M.count, i0 = M.ix.length;
    for (let i = 0; i <= rows; i++) for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU - Math.PI, f = smooth(-0.15, 0.75, C(a)), side = Math.abs(S(a)), lo = lerp(low, line, f) - 0.12 * side * f * (1 - f) * 4;
      const t = lerp(lo + (1 - f) * (H.back ? 0 : 0.035) * S(a * 9 + 1), 1.0, Math.pow(i / rows, 0.82)), strand = 1 + 0.16 * S(a * 13 + 1) * (1 - i / rows * 0.7);
      const q = P(a, Math.min(0.998, t), o * strand * (i ? 1 : 0.55)); M.vert(q[0], q[1], q[2], colAt(t), [['head', 1]]);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = v0 + i * seg + j, b = v0 + i * seg + (j + 1) % seg; M.ix.push(a, a + seg, b, b, a + seg, b + seg); }
    M.smooth(i0, v0, true, () => [0, y0 + 0.13, 0.01]);
  }
  const W1 = [['head', 1]];
  // 前髪：つむじの前から額へ。形は bangs の列 [θ（度）, 下の高さ t, 幅, 流す向き]
  const bangTip = H.bangTip ?? mix(base, dark, 0.12), colBang = (k, th) => mix(mix(mix(base, dark, 0.2 * (1 - S(th || 0))), lite, Math.exp(-Math.pow((k - 0.36) / 0.13, 2)) * 0.6), bangTip, smooth(0.5, 1, k)), drop = L.face?.male ? 0.035 : 0.06;
  for (const [deg, t0, w0, flow = 0] of H.bangs || []) {
    const t1 = t0 - drop, w = w0 * 1.28;
    const a = deg * Math.PI / 180, a0 = a * 0.55, e = a + flow;
    M.lock([P(a0, 0.95, 0.006), P(lerp(a0, a, 0.55), 0.84, 0.021), P(lerp(a, e, 0.45), lerp(0.76, t1, 0.45), 0.025), P(e, t1, 0.0145)], { w, t: 0.0095, col: colBang, weight: W1, n: 10, taper: (k) => (k < 0.5 ? lerp(0.74, 1, S(k * Math.PI)) : Math.pow(1 - (k - 0.5) / 0.5, 0.8)) });
  }
  // 横の髪：耳の前を通って垂れる
  for (const s of [-1, 1]) for (const [deg, len, w, dx = 0] of H.side || []) {
    const a = deg * s * Math.PI / 180, b1 = s < 0 ? 'hl1' : 'hr1', b2 = s < 0 ? 'hl2' : 'hr2', A = P(a * 0.7, 0.9, 0.012), B = P(a, 0.6, 0.02), y1 = y0 + 0.4 * HEAD_H - len;
    M.lock([A, B, [B[0] + (0.004 + dx * 0.4) * s, y0 + 0.3 * HEAD_H, B[2] + 0.002], [B[0] + (dx - 0.004) * s, lerp(y0, y1, 0.55), B[2] - 0.006], [B[0] + (dx * 0.6 - 0.016) * s, y1, B[2] - 0.012]],
      { w, t: w * 0.55, col: colLock, n: 11, weight: (k) => { const q = smooth(0.35, 0.95, k), r = smooth(0.7, 1, k); return [['head', 1 - q], [b1, q * (1 - r)], [b2, q * r]]; }, taper: (k) => (0.7 + 0.45 * S(clamp(k * 1.2) * Math.PI)) * Math.pow(1 - Math.pow(k, 3.2), 0.8) });
  }
  // 後ろ髪：長さ len の束をならべる。巻き wave
  const back = H.back;
  if (back) {
    const n = back.n || 9, hw = (k) => { const a = smooth(0.18, 0.5, k), b = smooth(0.5, 0.78, k), c = smooth(0.78, 1, k); return [['head', 1 - a], ['hb1', a * (1 - b)], ['hb2', b * (1 - c)], ['hb3', c]]; };
    for (let layer = 0; layer < (back.layers || 2); layer++) for (let i = 0; i < n; i++) {
      const u = (i + (layer ? 0.5 : 0)) / (n - 1) * 2 - 1; if (u > 1.02) continue;
      const a = Math.PI + u * (back.spread || 1.35), A = P(a, 0.86, 0.012), B = P(a, 0.5, 0.022 + layer * 0.006), len = back.len * (1 - 0.13 * u * u) * (layer ? 0.9 : 1), x = B[0] * (back.flare ?? 1.05), wv = back.wave || 0, ph = i * 1.9 + layer;
      const pt = (k) => [lerp(B[0], x * (1 + 0.25 * k), k) + wv * S(k * 9 + ph) * k, lerp(y0 + 0.36 * HEAD_H, y0 + 0.5 * HEAD_H - len, k), lerp(Math.max(B[2], 0.075 * (1 - u * u * 0.8)), (back.z ?? 0.1) * (1 - 0.35 * u * u), Math.min(1, k * 2)) + 0.012 * layer + wv * 0.7 * C(k * 9 + ph) * k];
      M.lock([A, B, pt(0.12), pt(0.4), pt(0.7), pt(1)], { w: (back.w || 0.034), t: 0.016, col: colLock, n: 13, weight: hw, taper: (k) => (0.75 + 0.35 * S(clamp(k * 1.15) * Math.PI)) * Math.pow(1 - Math.pow(k, 4), 0.85) });
    }
  }
  // 結んだ髪：tails [{ at:[θ,t], len, w, out, side: 'l'|'r'|'b', braid, tie }]
  for (const T of H.tails || []) {
    const A = P(T.at[0] * Math.PI / 180, T.at[1], 0.02), ch = T.side === 'l' ? ['hl1', 'hl2', 'hl2'] : T.side === 'r' ? ['hr1', 'hr2', 'hr2'] : ['hb1', 'hb2', 'hb3'];
    const ox = T.out?.[0] ?? 0, oz = T.out?.[1] ?? 0.08, ww = (k) => { const a = smooth(0.05, 0.4, k), b = smooth(0.4, 0.95, k); return [['head', 1 - a], [ch[0], a * (1 - b)], [ch[1], b * 0.6], [ch[2], b * 0.4]]; };
    const pt = (k, dx = 0, dz = 0) => [A[0] + ox * S(Math.min(1, k * 1.5) * Math.PI / 2) + dx, A[1] + (T.lift ?? 0.02) * S(Math.min(1, k * 4) * Math.PI) - T.len * Math.pow(k, 1.15), A[2] + oz * S(Math.min(1, k * 1.8) * Math.PI / 2) + dz];
    if (T.braid) {
      const N = Math.round(T.len / (T.w * 1.05));
      for (let i = 0; i < N; i++) { const k = i / N, q = pt(k, (i % 2 ? 1 : -1) * T.w * 0.34), r = T.w * 1.12 * (1 - 0.4 * k); M.ball(q, r, (th) => mix(base, i % 2 ? lite : dark, 0.16 + 0.1 * S(th * 3)), ww(k), { seg: 7, n: 4, sy: 0.82, sz: 0.8 }); }
      const e = pt(1); M.lock([e, [e[0], e[1] - 0.03, e[2]], [e[0], e[1] - 0.075, e[2] - 0.004]], { w: T.w * 0.7, t: T.w * 0.5, col: tip, weight: ww(1), n: 4 });
      M.ball(e, T.w * 0.5, T.tie ?? 0xffffff, ww(1), { seg: 6, n: 4, sy: 0.6 });
    } else {
      const n = T.n || 6;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = T.w * (T.fan ?? 0.9), sp = (k) => r * S(Math.min(1, k * 1.6 + 0.12) * Math.PI * 0.62) * (i % 2 ? 1 : 0.8); M.lock([0, 0.12, 0.35, 0.65, 0.88, 1].map((k) => pt(k * (0.86 + 0.14 * S(i * 2.3)), C(a) * sp(k), S(a) * sp(k))), { w: T.w * 0.95, t: T.w * 0.6, col: colLock, n: 11, weight: ww, taper: (k) => (0.45 + 0.7 * S(clamp(k * 1.25 + 0.05) * Math.PI)) * Math.pow(1 - Math.pow(k, 3), 0.8) }); }
      if (T.tie != null) M.ball([A[0] + ox * 0.12, A[1] + 0.004, A[2] + oz * 0.12], T.w * 0.62, T.tie, W1, { seg: 8, n: 4, sy: 0.7 });
    }
  }
  if (H.bun) { const A = P(H.bun[0] * Math.PI / 180, H.bun[1], 0.03); M.ball(A, H.bun[2], (th) => mix(base, lite, 0.25 + 0.22 * S(th * 5)), W1, { seg: 14, n: 9 }); M.ball([A[0], A[1] - H.bun[2] * 0.2, A[2] - H.bun[2] * 0.5], H.bun[2] * 0.62, H.bun[3] ?? 0xffffff, W1, { seg: 10, n: 4, sy: 0.3, sx: 1.3, sz: 1.3 }); }
  if (H.ahoge) { const A = P(0.2, 0.985, 0.01); M.lock([A, [A[0] + 0.012, A[1] + 0.028, A[2] - 0.012], [A[0] + 0.042, A[1] + 0.034, A[2] - 0.03], [A[0] + 0.066, A[1] + 0.012, A[2] - 0.042]], { w: 0.0095, t: 0.005, col: colBang, weight: W1, n: 7 }); }
  // 短くはねた髪
  for (const [deg, t, len, up = 0.4, w = 0.024] of H.spikes || []) { const a = deg * Math.PI / 180, A = P(a, t, 0.002), B = P(a, t, 0.02), Q = [S(a), up, -C(a)]; const l = Math.hypot(...Q); M.lock([A, B, [B[0] + Q[0] / l * len * 0.6, B[1] + Q[1] / l * len * 0.6, B[2] + Q[2] / l * len * 0.6], [B[0] + Q[0] / l * len, B[1] + Q[1] / l * len - len * 0.18, B[2] + Q[2] / l * len]], { w, t: w * 0.55, col: colLock, weight: W1, n: 6, taper: (k) => Math.pow(1 - k, 0.7) }); }
}

// ── 体と服 ──
function buildBody(M, L, D, y0) {
  const O = L.outfit, skin = L.skin, f = D.bust, wd = D.wide, lm = D.limb;
  const cloth = (hex, k = 0.12) => (th) => mix(hex, 0x201c38, k * (0.5 + 0.5 * S(th * 5 + 1)));
  // 首
  M.loft([[D.sho, 0.036], [D.neck, 0.0295], [D.chin + 0.045, 0.028]].map(([y, r], i) => ({ c: [0, y, 0.012 - i * 0.004], rx: r * lerp(1, 1.42, clamp((lm - 1) / 0.6)), rz: r * 1.05, col: i > 1 ? mix(skin, 0xc06a50, 0.22) : skin, w: [['neck', i ? 0.8 : 0.3], [i > 1 ? 'head' : 'chest', i ? 0.2 : 0.7]] })), { seg: 12 });
  // 胴：[高さ, 半幅, 半奥行き, 前へのずれ, 骨]
  const y = D, H1 = D.hip, bl = O.belly || 0;
  const neckY = O.neckline ?? 0.012, top = O.top, coat = O.thick || 0.006, yn = y.sho + neckY;   // yn より上は肌
  const keys = [
    [H1 - 0.05, 0.088, 0.078, 0, 'hips'], [H1 + 0.02, 0.105 + bl * 0.06, 0.086 + bl * 0.08, -bl * 0.03, 'hips'], [H1 + 0.07, 0.1 + bl * 0.08, 0.08 + bl * 0.1, -bl * 0.045, 'hips'], [y.waist - 0.02, 0.076 + bl * 0.09, 0.064 + bl * 0.1, -bl * 0.045, 'spine'], [y.waist + 0.03, 0.074 + bl * 0.08, 0.06 + bl * 0.09, -bl * 0.035, 'spine'],
    [y.chest - 0.03, 0.086 + bl * 0.03, 0.068 + f * 0.01 + bl * 0.03, -f * 0.008, 'spine'], [y.chest + 0.03, 0.097, 0.072 + f * 0.014, -f * 0.011, 'chest'], [y.chest + 0.07, 0.104, 0.07 + f * 0.008, -f * 0.006, 'chest'], [y.sho - 0.04, 0.112, 0.062, 0.002, 'chest'], [y.sho - 0.008, 0.106, 0.054, 0.006, 'chest'], [y.sho + 0.012, 0.074, 0.046, 0.01, 'chest'], [y.sho + 0.026, 0.05, 0.041, 0.011, 'chest'], [y.neck + 0.006, 0.034, 0.035, 0.01, 'neck'],
  ];
  const T = []; for (let i = 0; i < keys.length; i++) { T.push(keys[i]); const A = keys[i], Bk = keys[i + 1]; if (Bk) for (const e of [yn - 0.0085, yn - 0.0075, yn - 0.0006, yn + 0.0006, y.waist - 0.0185, y.waist - 0.0175]) if (e > A[0] + 1e-4 && e < Bk[0] - 1e-4) { const k = (e - A[0]) / (Bk[0] - A[0]); T.push([e, lerp(A[1], Bk[1], k), lerp(A[2], Bk[2], k), lerp(A[3], Bk[3], k), A[4]]); } }
  const colT = (yy) => (th) => { const front = -S(th); if (yy > yn) return skin; if (O.vneck && front > 0.2 && yy > yn - O.vneck * (1 - Math.abs(C(th)) * 1.9)) return skin; if (yy > yn - 0.008 && O.edge !== false) return O.trim; if (!O.skirts && yy < y.waist - 0.018) return O.legs ?? top; if (O.placket != null && front > 0.93 && Math.abs(C(th)) < 0.2) return O.placket; return mix(top, 0x1c1834, 0.05 + 0.05 * S(th * 3 + yy * 30)); };
  M.loft(T.map(([yy, rx, rz, z, b]) => { const hi = smooth(y.sho - 0.03, y.neck, yy), sk2 = yy > yn ? 0.002 : coat; return { c: [0, yy, z], rx: (rx + sk2) * lerp(wd, lerp(1, wd, 0.5), hi), rz: (rz + sk2) * lerp(1, wd, 0.7), col: colT(yy), w: [[b, 0.7], [yy < y.waist + 0.04 ? 'hips' : 'chest', 0.3]] }; }), { seg: 24, capA: true });
  // 腰ひも・帯
  if (O.belt != null) {
    const by = y.waist - 0.005, r0 = 0.078 + bl * 0.09 + coat + 0.006, r1 = 0.064 + bl * 0.1 + coat + 0.006, bh = O.beltH || 0.022;
    M.loft([-1, -0.92, 0.92, 1].map((k) => ({ c: [0, by + k * bh, -bl * 0.045], rx: (r0 + (Math.abs(k) < 1 ? 0.003 : 0)) * wd, rz: (r1 + (Math.abs(k) < 1 ? 0.003 : 0)) * lerp(1, wd, 0.7), col: Math.abs(k) < 1 ? O.belt : mix(O.belt, 0xffffff, 0.3), w: [['spine', 0.6], ['hips', 0.4]] })), { seg: 22 });
    if (O.buckle != null) M.ball([0, by, -(r1 * lerp(1, wd, 0.7)) - bl * 0.045 - 0.003], 0.02, O.buckle, [['spine', 0.6], ['hips', 0.4]], { seg: 8, n: 5, sz: 0.4 });
  }
  // 腕：袖の形 sleeve：'puff'（ふくらんだ半袖）'long' 'wide'（広い袖）'short' 'none'
  for (const s of [-1, 1]) {
    const N = s < 0 ? 'L' : 'R', B = restBones(D), a = B['ua' + N], e = B['fa' + N], h = B['ha' + N], sl = O.sleeve || 'long', sc = O.sleeveCol ?? top, r = lm;
    const at = (k) => (k < 0.5 ? [lerp(a[0], e[0], k * 2) + Math.min(0, k) * 0.16 * s, lerp(a[1], e[1], k * 2), lerp(a[2], e[2], k * 2)] : [lerp(e[0], h[0], k * 2 - 1), lerp(e[1], h[1], k * 2 - 1), lerp(e[2], h[2], k * 2 - 1)]);
    const wt = (k) => { const q = smooth(0.42, 0.58, k), sh = 1 - smooth(-0.02, 0.09, k); return [['chest', sh * 0.6], ['ua' + N, (1 - q) * (1 - sh * 0.6)], ['fa' + N, q]]; };
    const rad = (k) => (0.0375 - 0.0055 * smooth(0, 0.3, k) - 0.0125 * smooth(0.45, 1, k) + 0.003 * Math.exp(-Math.pow((k - 0.62) / 0.1, 2))) * r;
    const bare = sl === 'none' ? 0 : sl === 'puff' || sl === 'short' ? 0.3 : 1.01;
    if (bare < 1) M.loft([0, 0.06, 0.2, 0.35, 0.46, 0.5, 0.54, 0.65, 0.8, 0.92, 1, ...(O.glove != null ? [(O.gloveTo ?? 0.62) - 0.001, (O.gloveTo ?? 0.62) + 0.001] : [])].sort((p, q) => p - q).map((k) => ({ c: at(k), rx: rad(k), rz: rad(k), col: O.glove != null && k > (O.gloveTo ?? 0.62) ? O.glove : skin, w: wt(k) })), { seg: 11 });
    const arm = (ks, rr, col, seg = 14) => M.loft(ks.map((k, i) => ({ c: at(k), rx: rr(k, i), rz: rr(k, i), col: typeof col === 'function' ? col(k) : col, w: wt(k), f: (th) => 1 + 0.05 * S(th * 4 + k * 20) })), { seg, capA: true });
    const cap = [-0.075, -0.062, -0.035];
    if (sl === 'puff') { arm([...cap, 0.02, 0.09, 0.17, 0.24, 0.279, 0.281, 0.306, 0.308, 0.33, 0.332], (k, i) => [0.012, 0.031, 0.048, 0.0585, 0.063, 0.061, 0.05, 0.037, 0.0375, 0.0375, 0.037, 0.041, 0.034][i] * r, (k) => (k > 0.28 && k < 0.307 ? O.trim : sc)); }
    else if (sl === 'short') arm([...cap, 0.02, 0.12, 0.24, 0.299, 0.301, 0.335, 0.337], (k, i) => [0.012, 0.03, 0.042, 0.046, 0.046, 0.048, 0.051, 0.0525, 0.0535, 0.036][i] * r, (k) => (k > 0.3 ? O.trim : sc));
    else if (sl === 'long') arm([...cap, 0.02, 0.12, 0.3, 0.45, 0.5, 0.55, 0.7, 0.869, 0.871, 0.96, 0.965], (k, i) => rad(clamp(k)) + [-0.026, -0.008, 0.004, 0.0075, 0.007, 0.006, 0.007, 0.008, 0.008, 0.008, 0.009, 0.012, 0.013, 0.002][i] * r, (k) => (k > 0.87 ? O.trim : sc));
    else if (sl === 'wide') arm([...cap, 0.02, 0.12, 0.3, 0.45, 0.55, 0.7, 0.85, 0.969, 0.971, 1.03, 1.032], (k, i) => [0.012, 0.03, 0.042, 0.046, 0.046, 0.045, 0.048, 0.054, 0.066, 0.08, 0.091, 0.0925, 0.097, 0.03][i] * lerp(1, r, 0.6), (k) => (k > 1.031 ? mix(sc, 0x20243c, 0.45) : k > 0.97 ? O.trim : sc));
    if (O.pauldron != null) M.ball([a[0] + 0.012 * s, a[1] + 0.018, a[2]], 0.07 * r, (th) => mix(O.pauldron, O.trim, 0.5 + 0.5 * S(th * 4) > 0.94 ? 0.8 : 0), [['chest', 0.35], ['ua' + N, 0.65]], { seg: 12, n: 6, sy: 0.72 });
    // 手：てのひらと 5 本の指
    const hc = O.glove ?? skin, hk = Math.sqrt(r) * (D === BUILD.child ? 0.86 : 1), hw = [['ha' + N, 1]], hx = h[0], hy = h[1], hz = h[2];
    M.loft([[0.006, 0.0175, 0.0175], [-0.012, 0.0165, 0.021], [-0.035, 0.0135, 0.027], [-0.06, 0.012, 0.0275], [-0.072, 0.0095, 0.024]].map(([dy, rx, rz], i) => ({ c: [hx + 0.002 * s, hy + dy * hk, hz - 0.002], rx: rx * hk, rz: rz * hk, col: hc, w: i ? hw : [['fa' + N, 0.6], ['ha' + N, 0.4]] })), { seg: 10, capB: true });
    [[-0.02, 0.05], [-0.0068, 0.057], [0.0064, 0.054], [0.0185, 0.043]].forEach(([dz, ln], i) => M.lock([[hx + 0.001 * s, hy - 0.062 * hk, hz + (dz - 0.002) * hk], [hx - 0.001 * s, hy - (0.062 + ln * 0.45) * hk, hz + (dz * 1.05 - 0.002) * hk], [hx - 0.009 * s, hy - (0.062 + ln * 0.8) * hk, hz + (dz * 1.02 - 0.002) * hk], [hx - 0.016 * s, hy - (0.062 + ln) * hk, hz + (dz - 0.002) * hk]], { w: 0.0068 * hk, t: 0.0066 * hk, col: hc, weight: hw, n: 5, seg: 6, side: [0, 0, 1], taper: (k) => 1 - 0.38 * k * k }));
    M.lock([[hx, hy - 0.016 * hk, hz - 0.02 * hk], [hx - 0.004 * s, hy - 0.036 * hk, hz - 0.036 * hk], [hx - 0.01 * s, hy - 0.062 * hk, hz - 0.042 * hk]], { w: 0.009 * hk, t: 0.0085 * hk, col: hc, weight: hw, n: 4, seg: 6, side: [0, 0, 1], taper: (k) => 1 - 0.35 * k * k });
  }
  // 脚と靴
  for (const s of [-1, 1]) {
    const N = s < 0 ? 'L' : 'R', B = restBones(D), a = B['th' + N], k1 = B['sh' + N], f1 = B['fo' + N], leg = O.legs ?? skin, bt = O.boot, bh = O.bootH ?? 0.62, r = lerp(1, lm, 0.8);
    const at = (k) => (k < 0.5 ? [lerp(a[0], k1[0], k * 2), lerp(a[1], k1[1], k * 2), lerp(a[2], k1[2], k * 2)] : [lerp(k1[0], f1[0], k * 2 - 1), lerp(k1[1], f1[1], k * 2 - 1), lerp(k1[2], f1[2], k * 2 - 1)]);
    const wt = (k) => { const q = smooth(0.42, 0.58, k), hh = 1 - smooth(-0.02, 0.14, k); return [['hips', hh * 0.55], ['th' + N, (1 - q) * (1 - hh * 0.55)], ['sh' + N, q * (1 - smooth(0.93, 1.02, k))], ['fo' + N, smooth(0.93, 1.02, k)]]; };
    const rad = (k) => (0.068 - 0.02 * smooth(0, 0.42, k) - 0.002 * smooth(0.4, 0.5, k) + 0.0045 * Math.exp(-Math.pow((k - 0.66) / 0.11, 2)) - 0.019 * smooth(0.62, 0.95, k)) * r;
    const loose = O.loose || 0, hipK = (k) => lerp(0.6, 1, smooth(-0.1, 0.13, k));
    M.loft([-0.09, -0.05, 0, 0.1, 0.22, 0.35, 0.45, 0.5, 0.56, 0.65, 0.76, 0.88, 0.97, ...(O.sock != null ? [(O.sockTo ?? 0.38) - 0.001, (O.sockTo ?? 0.38) + 0.001] : [])].sort((p, q) => p - q).map((k) => ({ c: at(k), rx: (rad(k) + loose) * hipK(k), rz: (rad(k) + loose) * hipK(k), col: O.sock != null && k > (O.sockTo ?? 0.38) ? O.sock : leg, w: wt(k) })), { seg: 13 });
    if (bt != null) {
      const ks = [bh, bh + 0.003, bh + 0.05, bh + 0.053, bh + 0.055, 0.72, 0.8, 0.9, 0.98].filter((k, i, A) => !i || k > A[i - 1]);
      M.loft(ks.map((k, i) => ({ c: at(k), rx: rad(k) + (i === 0 ? 0.002 : i < 4 ? 0.015 : 0.0085), rz: rad(k) + (i === 0 ? 0.002 : i < 4 ? 0.015 : 0.0085), col: i < 4 ? O.bootTrim ?? O.trim : bt, w: wt(k) })), { seg: 13 });
    }
    const fc = bt ?? (O.shoe ?? 0x6b4a30), fw = [['fo' + N, 1]], X = f1[0];
    // 足：かかと → つま先
    M.loft([[0.052, 0.03, 0.018, 0.04], [0.038, 0.04, 0.03, 0.05], [0.0, 0.05, 0.034, 0.055], [-0.045, 0.036, 0.037, 0.038], [-0.085, 0.026, 0.037, 0.028], [-0.118, 0.022, 0.028, 0.022], [-0.135, 0.018, 0.01, 0.012]].map(([z, yy, rx, ry]) => ({ c: [X, yy * r, f1[2] + z * r], u: [1, 0, 0], v: [0, 1, 0], rx: rx * r, rz: ry * r, f: (th) => (S(th) < 0 ? Math.min(1, (yy + 0.0) / ry / Math.max(0.2, -S(th))) : 1), col: (th) => (S(th) < -0.55 ? mix(fc, 0x120c10, 0.5) : fc), w: fw })), { seg: 14, capA: true, capB: true });
  }
  // スカート・すそ：ひだのある輪。skirts [{ from, to(高さの割合), r（すその半径）, col, trim, folds, amp, open（前の開き）, side }]
  const K = O.skirts || [];
  K.forEach((q, qi) => {
    const yT = lerp(D.waist, D.hip, q.from ?? 0.05), yB = D.hip * (q.to ?? 0.35), n = q.rows || 9, fold = q.folds || 11, amp = q.amp ?? 0.1, out = (q.out ?? 0) + qi * -0.002;
    const w = (k, th) => { const lo = smooth(0.08, 0.75, k), c = C(th), s2 = S(th), F = Math.max(0, -s2) ** 2, Bk = Math.max(0, s2) ** 2, R = Math.max(0, c) ** 2, Lf = Math.max(0, -c) ** 2; return [['hips', 1 - lo], ['skF', F * lo], ['skB', Bk * lo], ['skR', R * lo], ['skL', Lf * lo]]; };
    const rings = [], ks = []; for (let i = 0; i <= n; i++) ks.push(i / n);
    if (q.trim != null) { const e = q.edge ?? 0.945; ks.push(e - 0.001, e + 0.001); if (q.band) ks.push(0.84, 0.842, 0.888, 0.89); } ks.sort((p, r2) => p - r2);
    for (const k of ks) {
      const kk = Math.pow(k, q.pow ?? 0.8), rx = lerp((0.08 + bl * 0.09) * wd + coat + 0.008 + out, q.r, kk), rz = lerp((0.067 + bl * 0.1) * lerp(1, wd, 0.7) + coat + 0.008 + out, q.r * (q.flat ?? 0.94), kk);
      const tr = q.trim != null && (k > (q.edge ?? 0.945) || (q.band && k > 0.841 && k < 0.889));
      rings.push({ c: [0, lerp(yT, yB, k), -bl * 0.045 * (1 - k)], rx, rz, f: (th) => 1 + amp * kk * (0.6 * C(th * fold + qi) + 0.4 * C(th * (fold * 0.5 | 0) + 2)), dy: q.wave ? (th) => q.wave * k * C(th * fold + qi) : q.tail ? (th) => -q.tail * k * Math.max(0, S(th)) : null, col: (th) => (tr ? q.trim : mix(q.fade != null ? mix(q.col, q.fade, smooth(0.25, 1, k)) : q.col, 0x1a1840, 0.13 * (0.5 - 0.5 * C(th * fold + qi)) * kk)), w: (th) => w(k, th) });
    }
    const o = q.open || 0;
    M.loft(rings, { seg: q.seg || (o ? 30 : 34), arc: o ? [-Math.PI / 2 + o, TAU - Math.PI / 2 - o] : null });
  });
  // 前掛け
  if (O.apron != null) {
    const yT = D.waist, yB = D.hip * (O.apronTo ?? 0.45), q = K[K.length - 1] || { to: O.apronTo ?? 0.45, r: O.apronR ?? 0.2, amp: 0.04 }, vs = [0, 0.1, 0.2, 0.32, 0.45, 0.58, 0.7, 0.82, 0.915, 0.917, 1];
    M.sheet(14, 10, (u, vi) => {
      const v = vs[Math.round(vi * 10)], a = (u - 0.5) * lerp(1.75, 1.3, v), yy = lerp(yT, yB, v), sT = lerp(D.waist, D.hip, q.from ?? 0.05), k = clamp((yy - sT) / (D.hip * q.to - sT)), kk = Math.pow(k, q.pow ?? 0.8);
      const rx = lerp((0.08 + bl * 0.09) * wd + coat + 0.008, q.r, kk), rz = lerp((0.067 + bl * 0.1) * lerp(1, wd, 0.7) + coat + 0.008, q.r * (q.flat ?? 0.94), kk), th = a - Math.PI / 2, amp = q.amp ?? 0.1, fo = q.folds || 11, fm = 1 + amp * kk * (0.6 * C(th * fo) + 0.4 * C(th * (fo * 0.5 | 0) + 2)), g2 = 1 + amp * kk * 0.35, r = Math.max(fm, g2 * 0.97);
      return [C(th) * (rx * r + 0.009), yy, S(th) * (rz * r + 0.009) - bl * 0.045 * (1 - k)];
    }, (u, vi) => (vs[Math.round(vi * 10)] > 0.916 ? O.trim : mix(O.apron, 0x223050, 0.07 * (0.5 + 0.5 * S(u * 26)))), (u, v) => [['hips', 1 - smooth(0.08, 0.75, v)], ['skF', smooth(0.08, 0.75, v)]]);
    if (O.bib) M.sheet(5, 4, (u, v) => { const a = (u - 0.5) * 1.15, yy = lerp(D.sho - 0.05, D.waist, v), r = lerp(0.078 + f * 0.02, 0.07 + bl * 0.1, v) * lerp(1, wd, 0.7) + 0.02 + f * 0.012 * S(v * Math.PI); return [S(a) * 0.1 * wd, yy, -r - f * 0.01 - bl * 0.05 * v]; }, () => O.apron, (u, v) => [['chest', 1 - v], ['spine', v]]);
  }
  // 肩かけ・外套
  if (O.cape) {
    const Q = O.cape, yT = D.sho + 0.024, yB = Q.to != null ? D.hip * Q.to : D.sho - (Q.short ?? 0.2), n = Q.n || 9, op = Q.open ?? 0.5, seg = 26;
    const rings = [];
    for (const i of [...Array(n + 1).keys(), n - 0.46, n - 0.45].sort((p, q) => p - q)) {
      const k = i / n, r = i < 3 ? [0.045, 0.082, 0.125][i] * lerp(1, wd, 0.75) + 0.012 : lerp((0.15 * lerp(1, wd, 0.9)) + 0.022, Q.r ?? 0.24, Math.pow((i - 3) / (n - 3), 0.9)), yy = i < 3 ? yT - [-0.004, 0.012, 0.035][i] : lerp(yT - 0.07, yB, (i - 3) / (n - 3));
      rings.push({ c: [0, yy, 0.012 + 0.02 * k], rx: r, rz: r * (i < 3 ? 0.82 : 0.78), f: (th) => 1 + 0.07 * k * C(th * 9), dy: Q.point ? (th) => -Q.point * k * Math.max(0, S(th)) : null, col: (th) => (i > n - 0.455 ? Q.trim ?? O.trim : mix(Q.fade != null ? mix(Q.col, Q.fade, smooth(0.3, 1, k)) : Q.col, 0x1a1840, 0.14 * (0.5 - 0.5 * C(th * 9)) * k)), w: (th) => { const b = Math.max(0, S(th)), lo = smooth(0.25, 0.8, k) * (0.25 + 0.75 * b), l2 = smooth(0.55, 1, k); return [['chest', 1 - lo], ['cp1', lo * (1 - l2)], ['cp2', lo * l2]]; } });
    }
    M.loft(rings, { seg, arc: [-Math.PI / 2 + op, TAU - Math.PI / 2 - op] });
  }
  // えり巻き
  if (O.scarf != null) {
    const yy = D.neck - 0.012, sc = O.scarf, st = O.scarfTrim ?? mix(sc, 0xffffff, 0.35);
    for (const [dy, r, t] of [[0, 0.058, 0.021], [0.021, 0.05, 0.018]]) { const N = 18, rings = []; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU; rings.push({ c: [C(a) * r * lerp(1, wd, 0.6), yy + dy + 0.007 * S(a * 2 + dy * 90), 0.004 + S(a) * r], u: [C(a), 0, S(a)], v: [0, 1, 0], rx: t * (1 + 0.14 * S(a * 5)), rz: t * 0.92, col: (th) => mix(sc, 0x101828, 0.16 * (0.5 - 0.5 * S(th))), w: [['chest', 0.7], ['neck', 0.3]] }); } M.loft(rings, { seg: 8 }); }
    const len = O.scarfLen ?? 0.42;
    for (const [s, l, ph] of [[-1, len, 0], [1, len * 0.8, 1.7]]) M.sheet(3, 9, (u, v) => [(0.028 * s + (u - 0.5) * 0.06 * (1 + 0.5 * v)) + 0.02 * s * v, yy - v * l, 0.062 + 0.07 * S(Math.min(1, v * 2.2) * Math.PI / 2) + 0.012 * S(v * 7 + ph + u * 2)], (u, v) => (v > 0.88 ? st : mix(sc, 0x101828, 0.12 * u)), (u, v) => { const a = smooth(0, 0.3, v), b = smooth(0.4, 1, v); return [['chest', 1 - a], ['cp1', a * (1 - b)], ['cp2', a * b]]; });
  }
  // 腰のうしろのリボン
  if (O.bow != null) {
    const yy = D.waist - 0.005, z = 0.075 * lerp(1, wd, 0.7) + coat + 0.014, w0 = [['hips', 0.5], ['spine', 0.5]], bw = O.bowSize ?? 1;
    for (const s of [-1, 1]) {
      M.lock([[0, yy, z], [0.05 * s * bw, yy + 0.035 * bw, z + 0.02], [0.105 * s * bw, yy + 0.012 * bw, z + 0.012], [0.055 * s * bw, yy - 0.022 * bw, z + 0.014], [0, yy, z]], { w: 0.022 * bw, t: 0.004, col: O.bow, weight: w0, n: 10, seg: 6, side: [0, 0.3, 1], taper: (k) => 0.55 + 0.65 * S(k * Math.PI) });
      M.sheet(2, 7, (u, v) => [(0.012 + 0.05 * v) * s * bw + (u - 0.5) * 0.045 * bw * (0.7 + 0.6 * v), yy - v * (O.bowLen ?? 0.34), z + 0.005 + 0.05 * v + 0.008 * S(v * 8 + s)], (u, v) => mix(O.bow, O.bowTip ?? O.bow, smooth(0.3, 1, v)), (u, v) => [['hips', 1 - smooth(0.05, 0.6, v)], ['skB', smooth(0.05, 0.6, v)]]);
    }
    M.ball([0, yy, z + 0.006], 0.017 * bw, mix(O.bow, 0xffffff, 0.15), w0, { seg: 8, n: 5 });
  }
  if (O.collar != null) M.loft([[0.0, 0.05], [0.012, 0.056], [0.034, 0.05], [0.036, 0.044]].map(([dy, r]) => ({ c: [0, D.neck - 0.014 + dy, 0.008], rx: r * lerp(1, wd, 0.5), rz: r * 0.98, col: dy > 0.03 ? O.trim : O.collar, w: [['chest', 0.6], ['neck', 0.4]] })), { seg: 16 });
  if (O.fur != null) { const N = 13; for (let i = 0; i < N; i++) { const a = (i / N) * TAU; M.ball([C(a) * 0.085 * lerp(1, wd, 0.7), D.sho + 0.018 + 0.008 * S(a * 3), 0.006 + S(a) * 0.075], 0.038, (th) => mix(O.fur, 0x8090b0, 0.1 * (1 + S(th * 3))), [['chest', 1]], { seg: 8, n: 5 }); } }
  if (O.pendant != null) { const z = -(0.072 + f * 0.017 + f * 0.013 + coat) * lerp(1, wd, 0.7) - 0.008, yy = D.chest + 0.045; for (const s of [-1, 1]) M.lock([[0.036 * s, D.neck - 0.004, -0.026], [0.03 * s, D.sho - 0.01, z * 0.7], [0, yy + 0.012, z]], { w: 0.0016, t: 0.0016, col: 0xe8c878, weight: [['chest', 1]], n: 6, seg: 4, taper: () => 1 }); M.ball([0, yy, z - 0.002], 0.0125, O.pendant, [['chest', 1]], { seg: 8, n: 6, sy: 1.5 }); }
}

// ── かぶりもの・持ちもの ──
function buildExtras(M, L, D, y0) {
  const K = D.headK, W = [['head', 1]], P = (deg, t, o = 0.02) => { const q = headPoint(deg * Math.PI / 180, t, o); return [q[0] * K, y0 + q[1] * K, q[2] * K]; };
  if (L.ears !== false) for (const s of [-1, 1]) { const e = P(97 * s, 0.38, -0.002); M.ball([e[0] + 0.004 * s, e[1], e[2]], 0.017, L.skin, W, { seg: 8, n: 5, sx: 0.42, sy: 1.35, sz: 0.85 }); }
  const X = L.extra || {};
  if (X.flowers) {     // 花かざり：[角度, 高さ, 大きさ, 色]
    for (const [deg, t, r, col, core = 0xffe08a] of X.flowers) {
      const c = P(deg, t, 0.026), a = deg * Math.PI / 180, N = [S(a), 0.45, -C(a)], l = Math.hypot(...N); N[0] /= l; N[1] /= l; N[2] /= l;
      const U = new THREE.Vector3(-N[2], 0, N[0]).normalize(), V = new THREE.Vector3(...N).cross(U);
      for (let i = 0; i < 5; i++) { const b = (i / 5) * TAU + deg, ux = U.x * C(b) + V.x * S(b), uy = U.y * C(b) + V.y * S(b), uz = U.z * C(b) + V.z * S(b); M.lock([[c[0], c[1], c[2]], [c[0] + ux * r * 0.6 + N[0] * r * 0.25, c[1] + uy * r * 0.6 + N[1] * r * 0.25, c[2] + uz * r * 0.6 + N[2] * r * 0.25], [c[0] + ux * r * 1.15 + N[0] * r * 0.2, c[1] + uy * r * 1.15 + N[1] * r * 0.2, c[2] + uz * r * 1.15 + N[2] * r * 0.2]], { w: r * 0.5, t: r * 0.12, col: (k) => mix(mix(col, 0xffffff, 0.4), col, k), weight: W, n: 4, seg: 5, side: [-S(b) * U.x + C(b) * V.x, -S(b) * U.y + C(b) * V.y, -S(b) * U.z + C(b) * V.z], taper: (k) => S((0.14 + 0.8 * k) * Math.PI) }); }
      M.ball([c[0] + N[0] * r * 0.25, c[1] + N[1] * r * 0.25, c[2] + N[2] * r * 0.25], r * 0.27, core, W, { seg: 6, n: 4 });
    }
  }
  if (X.leaves) for (const [deg, t, r, col] of X.leaves) { const c = P(deg, t, 0.022), a = deg * Math.PI / 180; M.lock([c, [c[0] + C(a) * r * 0.6, c[1] + r * 0.18, c[2] + S(a) * r * 0.6], [c[0] + C(a) * r * 1.2, c[1] - r * 0.05, c[2] + S(a) * r * 1.2]], { w: r * 0.34, t: r * 0.07, col, weight: W, n: 5, seg: 5, taper: (k) => S((0.08 + 0.92 * k) * Math.PI) + 0.02 }); }
  if (X.ribbon) for (const [deg, t, sz, col, side = 'b', len = 0.16] of X.ribbon) {
    const c = P(deg, t, 0.028), a = deg * Math.PI / 180, T = [C(a), 0, S(a)], N = [S(a), 0.1, -C(a)], b = side === 'l' ? 'hl1' : side === 'r' ? 'hr1' : 'hb1';
    for (const s of [-1, 1]) {
      M.lock([[c[0], c[1], c[2]], [c[0] + T[0] * sz * 0.5 * s + N[0] * sz * 0.2, c[1] + sz * 0.3, c[2] + T[2] * sz * 0.5 * s + N[2] * sz * 0.2], [c[0] + T[0] * sz * s, c[1] + sz * 0.12, c[2] + T[2] * sz * s], [c[0] + T[0] * sz * 0.5 * s, c[1] - sz * 0.2, c[2] + T[2] * sz * 0.5 * s], [c[0], c[1], c[2]]], { w: sz * 0.24, t: 0.003, col, weight: W, n: 10, seg: 6, side: N, taper: (k) => 0.5 + 0.7 * S(k * Math.PI) });
      M.sheet(2, 6, (u, v) => [c[0] + T[0] * (s * sz * (0.1 + 0.3 * v) + (u - 0.5) * sz * 0.36) + N[0] * 0.012, c[1] - v * len, c[2] + T[2] * (s * sz * (0.1 + 0.3 * v) + (u - 0.5) * sz * 0.36) + N[2] * 0.012 + 0.01 * S(v * 7 + s)], () => col, (u, v) => [['head', 1 - v], [b, v]]);
    }
    M.ball(c, sz * 0.17, mix(col, 0xffffff, 0.18), W, { seg: 8, n: 5 });
  }
  if (X.band != null) { const N = 22, rings = []; for (let i = 0; i <= N; i++) { const a = (i / N) * 360 - 180, q = P(a, X.bandT ?? 0.7, 0.024), b = a * Math.PI / 180; rings.push({ c: q, u: [S(b), 0, -C(b)], v: [0, 1, 0], rx: 0.0045, rz: X.bandW ?? 0.014, col: X.band, w: W }); } M.loft(rings, { seg: 6 }); }
  if (X.goggles) for (const s of [-1, 1]) { const q = P(22 * s, 0.76, 0.03), a = 22 * s * Math.PI / 180; M.lock([q, [q[0] + S(a) * 0.022, q[1] + 0.006, q[2] - C(a) * 0.022]], { w: 0.026, t: 0.026, col: (k) => (k > 0.6 ? 0x9fe8ff : 0xb98a4a), weight: W, n: 4, seg: 12, side: [C(a), 0, S(a)], taper: (k) => (k > 0.99 ? 0.8 : 1) }); }
  if (X.brim) {   // つばのある帽子 [つばの半径, 山の高さ, 色, 帯の色]
    const [r, h, col, band] = X.brim, yy = y0 + 0.76 * HEAD_H * K, w0 = 0.121 * K;
    M.loft([[-0.012, r], [-0.004, r * 1.01], [0.006, r * 0.75], [0.012, w0 * 1.04], [0.016, w0], [0.04, w0 * 0.985], [0.042, w0 * 0.96], [h * 0.7, w0 * 0.86], [h * 0.93, w0 * 0.68], [h, w0 * 0.2]].map(([dy, q], i) => ({ c: [0, yy + dy, 0.008], rx: q, rz: q * (i < 4 ? 0.96 : 1.06), dy: i < 3 ? (th) => 0.014 * C(th * 2) : null, col: i > 3 && i < 6 ? band : (th) => mix(col, 0x3a2a18, 0.1 * (1 + S(th * 9))), w: W })), { seg: 26, capB: true });
    M.loft([[-0.013, r], [0.0, w0]].map(([dy, q]) => ({ c: [0, yy + dy, 0.008], rx: q, rz: q * 0.98, col: mix(col, 0x201810, 0.4), w: W })), { seg: 26 });
  }
  if (X.hood) {   // ずきん [色, うら, 耳つきか]
    const [col, inner, ears] = X.hood, rows = 11, seg = 24, v0 = M.count, i0 = M.ix.length;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) { const a = lerp(-1, 1, j / seg) * (Math.PI - 0.0), f = Math.max(0, C(a)); const open = smooth(0.12, 0.5, f), t = lerp(lerp(-0.12, 0.86, open), 1, Math.pow(i / rows, 0.8)); const q = P(a * 180 / Math.PI, clamp(t, 0, 0.998), 0.034 + 0.012 * f); if (t < 0) q[1] += t * HEAD_H * K; M.vert(q[0] * (t < 0 ? 0.92 : 1), q[1], q[2], i === 0 ? inner : mix(col, 0x182038, 0.08 * (1 + S(a * 6))), W); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = v0 + i * (seg + 1) + j; M.ix.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); }
    M.smooth(i0, v0, true, () => [0, y0 + 0.12, 0]);
    if (ears) for (const s of [-1, 1]) { const e = P(52 * s, 0.93, 0.035); M.lock([e, [e[0] + 0.014 * s, e[1] + 0.05, e[2]], [e[0] + 0.02 * s, e[1] + 0.09, e[2] + 0.006]], { w: 0.034, t: 0.016, col: (k, th) => (S(th) < -0.4 ? inner : col), weight: W, n: 6, seg: 8, side: [1, 0, 0], taper: (k) => Math.pow(1 - k * k, 0.6) }); }
  }
  if (X.kerchief != null) { const rows = 7, seg = 22, v0 = M.count, i0 = M.ix.length; for (let i = 0; i <= rows; i++) for (let j = 0; j < seg; j++) { const a = (j / seg) * TAU - Math.PI, t = lerp(lerp(0.5, 0.83, smooth(-0.3, 0.8, C(a))), 1, Math.pow(i / rows, 0.8)), q = P(a * 180 / Math.PI, Math.min(t, 0.998), 0.024); M.vert(q[0], q[1], q[2], i === 0 ? L.outfit.trim : mix(X.kerchief, 0xffffff, 0.06 * (1 + S(a * 7 + i))), W); } for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = v0 + i * seg + j, b = v0 + i * seg + (j + 1) % seg; M.ix.push(a, a + seg, b, b, a + seg, b + seg); } M.smooth(i0, v0, true, () => [0, y0 + 0.13, 0]); }
  if (X.helm) { const [col, tr] = X.helm; M.loft([[0.52, 0.02], [0.56, 0.026], [0.6, 0.026], [0.605, 0.021], [0.72, 0.021], [0.84, 0.021], [0.92, 0.022], [0.97, 0.024]].map(([t, o], i) => { const [w, f, b] = headAt(t); return { c: [0, y0 + (t * HEAD_H + (i > 4 ? (t - 0.6) * 0.05 : 0)) * K, (f + b) / 2 * K], rx: (w + o) * K, rz: ((b - f) / 2 + o) * K, dy: i < 3 ? (th) => 0.03 * Math.max(0, -S(th)) : null, col: i < 3 ? tr : col, w: W }; }), { seg: 22, capB: true }); const c = P(0, 0.99, 0.03); M.lock([[c[0], c[1], -0.05], [0, c[1] + 0.05, 0.02], [0, c[1] + 0.03, 0.11], [0, c[1] - 0.09, 0.17]], { w: 0.022, t: 0.03, col: X.helm[2] ?? tr, weight: W, n: 9, side: [1, 0, 0], taper: (k) => S((0.15 + 0.8 * k) * Math.PI) }); }
  // 角：額の横から、風に吹かれたように後ろへ流れる
  if (X.horns != null) for (const s of [-1, 1]) for (const [a, t0, l, up, bk, w] of [[58, 0.84, 0.2, 0.2, 0.1, 0.026], [82, 0.74, 0.13, 0.1, 0.13, 0.02], [34, 0.94, 0.12, 0.16, 0.06, 0.018]]) { const A = P(a * s, t0, 0.018); M.lock([A, [A[0] + l * 0.45 * s, A[1] + up * 0.25, A[2] + bk * 0.2], [A[0] + l * 0.62 * s, A[1] + up * 0.75, A[2] + bk * 0.7], [A[0] + l * 0.4 * s, A[1] + up * 1.35, A[2] + bk * 1.5]], { w, t: w * 0.8, col: (k) => mix(X.horns, 0xffffff, 0.25 * k), weight: W, n: 12, seg: 7, side: [0, 0, 1], taper: (k) => Math.pow(1 - k, 0.75) }); }
  // 仮面と、光る目
  if (X.mask != null) { M.loft([[0.02, 0.016], [0.12, 0.02], [0.3, 0.018], [0.46, 0.017], [0.6, 0.02]].map(([t, o]) => { const [w, f, b] = headAt(t); return { c: [0, y0 + t * HEAD_H * K, (f + b) / 2 * K], rx: (w + o) * K, rz: ((b - f) / 2 + o) * K, col: X.mask, w: W }; }), { seg: 22, capA: true }); for (const s of [-1, 1]) M.lock([P(13 * s, 0.4, 0.028), P(27 * s, 0.425, 0.027), P(42 * s, 0.47, 0.024)], { w: 0.0085, t: 0.004, col: () => X.eyes || [3, 0.4, 0.5], weight: W, n: 7, side: [0, 1, 0], taper: (k) => S((0.12 + 0.76 * k) * Math.PI) }); }
  if (X.beard) {   // ひげ [色, 長さ, 幅, 口ひげ]
    const [col, len, wd = 1, mus = 1] = X.beard, lo = mix(col, 0x2a2238, 0.25);
    if (len > 0.04) for (let layer = 0; layer < 2; layer++) for (let i = -5; i <= 5; i++) { const u = i / 5, a = u * 62 * wd, A = P(a, lerp(0.1, 0.42, Math.abs(u)), 0.004), l = len * (1 - 0.55 * u * u) * (layer ? 0.75 : 1); M.lock([A, [A[0] * 0.96, A[1] - l * 0.35, A[2] - 0.014 + layer * 0.01], [A[0] * 0.6, A[1] - l, A[2] - 0.004 + layer * 0.012]], { w: 0.0265, t: 0.017, col: (k) => mix(layer ? lo : col, 0xffffff, 0.18 * k), weight: (k) => [['head', 1 - 0.35 * k], ['neck', 0.35 * k]], n: 6 }); }
    if (mus) for (const s of [-1, 1]) { const A = P(3 * s, 0.215, 0.006); M.lock([A, [A[0] + 0.02 * s, A[1] - 0.004, A[2] - 0.003], [A[0] + 0.045 * s, A[1] - 0.02 * mus, A[2] + 0.008]], { w: 0.0095, t: 0.008, col, weight: W, n: 6, side: [0, 1, 0], taper: (k) => Math.pow(1 - k, 0.6) }); }
  }
  if (X.glasses != null) { for (const s of [-1, 1]) { const N = 14, c = P(25 * s, 0.405, 0.006), rings = []; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU; rings.push({ c: [c[0] + C(a) * 0.024, c[1] + S(a) * 0.021, c[2] - 0.012 + Math.abs(C(a) * s > 0 ? C(a) : 0) * 0.007], u: [C(a), S(a), 0], v: [0, 0, 1], rx: 0.0016, rz: 0.0016, col: X.glasses, w: W }); } M.loft(rings, { seg: 5 }); M.lock([[c[0] + 0.024 * s, c[1] + 0.004, c[2] - 0.004], P(90 * s, 0.46, 0.006)], { w: 0.0016, t: 0.0016, col: X.glasses, weight: W, n: 2, seg: 4, taper: () => 1 }); } }
  if (X.pack != null) { const z = 0.075 * lerp(1, D.wide, 0.7) + 0.085; M.loft([[D.waist - 0.03, 0.07], [D.waist, 0.105], [D.chest + 0.06, 0.112], [D.sho - 0.02, 0.1], [D.sho + 0.01, 0.04]].map(([yy, r]) => ({ c: [0, yy, z], rx: r, rz: r * 0.72, f: (th) => 1 + 0.06 * C(th * 4), col: X.pack, w: [['chest', 0.6], ['spine', 0.4]] })), { seg: 14, capA: true, capB: true }); M.lock([[-0.13, D.sho + 0.01, z], [0, D.sho + 0.012, z], [0.13, D.sho + 0.01, z]], { w: 0.04, t: 0.04, col: X.roll ?? 0xc8b088, weight: [['chest', 1]], n: 5, seg: 10, side: [0, 1, 0], taper: () => 1 }); }
  // 持ちもの（右手）
  const h = restBones(D).haR, hw = [['haR', 1]], g = [h[0] - 0.006, h[1] - 0.05, h[2] - 0.01];
  const stick = (y1, y2, r, col, w = hw) => M.lock([[g[0], g[1] + y1, g[2]], [g[0], g[1] + y2, g[2]]], { w: r, t: r, col, weight: w, n: 3, seg: 8, side: [1, 0, 0], taper: () => 1 });
  if (X.staff) { const [col, head, gem] = X.staff; stick(-h[1] + 0.06, 0.78, 0.011, col); if (head === 'ring') { const N = 16, rings = []; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU; rings.push({ c: [g[0] + C(a) * 0.06, g[1] + 0.85 + S(a) * 0.075, g[2]], u: [C(a), S(a), 0], v: [0, 0, 1], rx: 0.008, rz: 0.008, col: 0xe8c878, w: hw }); } M.loft(rings, { seg: 6 }); } else M.lock([[g[0], g[1] + 0.76, g[2]], [g[0] + 0.03, g[1] + 0.84, g[2]], [g[0] - 0.01, g[1] + 0.92, g[2]], [g[0] - 0.05, g[1] + 0.87, g[2]]], { w: 0.014, t: 0.014, col, weight: hw, n: 8, side: [0, 0, 1], taper: (k) => 1 - 0.7 * k }); M.ball([g[0], g[1] + 0.85, g[2]], 0.026, gem, hw, { seg: 8, n: 6, sy: 1.4 }); }
  if (X.rod) stick(-0.25, 1.35, 0.007, 0xa07a48);
  if (X.hammer) { stick(-0.16, 0.14, 0.012, 0x7a5a3a); M.lock([[g[0], g[1] - 0.17, g[2] - 0.075], [g[0], g[1] - 0.17, g[2] + 0.075]], { w: 0.034, t: 0.034, col: 0x8a93a0, weight: hw, n: 3, seg: 8, side: [1, 0, 0], taper: () => 1 }); }
  if (X.basket) { const hl = restBones(D).haL, c = [hl[0] - 0.01, hl[1] - 0.2, hl[2]], bw = [['haL', 1]]; M.loft([[0, 0.05], [0.0, 0.085], [0.05, 0.1], [0.1, 0.112], [0.112, 0.117], [0.112, 0.1], [0.085, 0.09], [0.085, 0.01]].map(([dy, r], i) => ({ c: [c[0], c[1] + dy, c[2]], rx: r * 0.8, rz: r, f: (th) => 1 + 0.03 * S(th * 12 + i * 3), col: i > 5 ? X.basket : (th) => mix(0xc89a5a, 0x7a5228, 0.35 * (1 + S(th * 12 + i * 3)) * 0.5), w: bw })), { seg: 18 }); for (let i = 0; i < 7; i++) M.ball([c[0] + 0.04 * C(i * 2.4), c[1] + 0.1, c[2] + 0.06 * S(i * 2.4)], 0.026, [0x7cc46a, 0xff8a7a, 0xffd36a, 0x9adf8a][i % 4], bw, { seg: 7, n: 5 }); const N = 10, rings = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI; rings.push({ c: [c[0], c[1] + 0.1 + S(a) * 0.12, c[2] + C(a) * 0.112], u: [1, 0, 0], v: [0, S(a), C(a)], rx: 0.008, rz: 0.006, col: 0xa8783c, w: bw }); } M.loft(rings, { seg: 6 }); }
  if (X.quiver) { const z = 0.1; M.lock([[0.1, D.waist - 0.05, z], [-0.02, D.sho + 0.02, z + 0.02]], { w: 0.038, t: 0.032, col: 0x7a5232, weight: [['chest', 1]], n: 4, seg: 10, side: [1, 0, 0], taper: () => 1 }); for (let i = 0; i < 4; i++) M.lock([[-0.02 + 0.014 * (i - 1.5), D.sho, z + 0.02], [-0.055 + 0.014 * (i - 1.5), D.sho + 0.13, z + 0.026 + 0.01 * (i % 2)]], { w: 0.011, t: 0.005, col: (k) => (k > 0.55 ? 0xf6efe0 : 0x8a6a45), weight: [['chest', 1]], n: 5, seg: 5, side: [1, 0, 0], taper: (k) => (k > 0.5 ? 1 : 0.35) }); }
}

// ── 顔の絵 ──（mm。あごの先が原点、上が +）
export const FACES = {
  neutral: {}, smile: { mouth: 'smile', brow: 0.06, cheek: 1.2 }, joy: { arc: 1, mouth: 'open', mo: 0.7, brow: 0.12, browY: 2, cheek: 1.7 }, laugh: { arc: 1, mouth: 'open', mo: 1, browY: 3, cheek: 1.7 },
  sad: { open: 0.78, brow: 0.34, browY: -1, mouth: 'frown', gy: -2 }, cry: { open: 0.62, brow: 0.42, mouth: 'wobble', tear: 1, cheek: 1.7 }, tears: { open: 0.86, brow: 0.3, mouth: 'smile', tear: 1, cheek: 1.8 },
  surprised: { open: 1.16, brow: 0.08, browY: 6, mouth: 'o', mo: 0.6, iris: 0.86 }, serious: { open: 0.86, brow: -0.2, browY: -3, mouth: 'flat' }, angry: { open: 0.88, brow: -0.42, browY: -4, mouth: 'frown' },
  shy: { open: 0.8, brow: 0.24, mouth: 'small', cheek: 2.6, gx: 3, gy: -2 }, gentle: { open: 0.72, brow: 0.12, mouth: 'smile', cheek: 1.4 }, sleep: { open: 0, mouth: 'small' }, pain: { open: 0.3, brow: -0.3, mouth: 'wobble' }, worry: { brow: 0.3, mouth: 'flat', open: 0.95 },
};
function drawFace(g, L, E, blink, talk) {
  const F = L.face || {}, sk = '#' + (L.skin >>> 0).toString(16).padStart(6, '0'), css = (h) => '#' + (h >>> 0).toString(16).padStart(6, '0'), male = !!F.male;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = sk; g.fillRect(0, 0, 512, 512);
  g.setTransform(512 / 220, 0, 0, -512 / 260, 256, 512); g.translate(0, -9);
  const rad = (x, y, r, col, a, sy = 1) => { g.save(); g.translate(x, y); g.scale(1, sy); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.globalAlpha = a; g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); };
  // 前髪とあごの影、ほほの赤み
  const top = g.createLinearGradient(0, 215, 0, 140); top.addColorStop(0, 'rgba(120,56,72,.42)'); top.addColorStop(1, 'rgba(150,80,80,0)'); g.fillStyle = top; g.fillRect(-110, 135, 220, 130);
  const ck = (F.blush ?? 1) * (E.cheek ?? 1); for (const s of [-1, 1]) rad(56 * s, 80, 24, 'rgba(255,96,96,1)', 0.2 * ck, 0.68);
  rad(0, 6, 40, 'rgba(170,84,72,1)', 0.12, 0.5);
  if (ck > 2) { g.strokeStyle = 'rgba(230,80,90,.55)'; g.lineWidth = 1.2; g.lineCap = 'round'; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo((48 + i * 5) * s, 84); g.lineTo((45 + i * 5) * s, 76); g.stroke(); } }
  if (F.freckles) { g.fillStyle = 'rgba(170,90,50,.4)'; for (const s of [-1, 1]) for (const [x, y] of [[38, 90], [46, 87], [54, 91], [42, 82], [51, 81]]) { g.beginPath(); g.arc(x * s, y, 1.1, 0, TAU); g.fill(); } }
  if (F.wrinkle) { g.strokeStyle = 'rgba(120,64,50,.4)'; g.lineWidth = 1.2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(24 * s, 82); g.quadraticCurveTo(33 * s, 70, 32 * s, 56); g.stroke(); g.beginPath(); g.moveTo(66 * s, 116); g.lineTo(74 * s, 121); g.moveTo(66 * s, 112); g.lineTo(75 * s, 112); g.stroke(); } for (const y of [168, 176]) { g.beginPath(); g.moveTo(-28, y); g.quadraticCurveTo(0, y + 3, 28, y); g.stroke(); } }
  const bd = L.extra?.beard; if (bd && bd[1] <= 0.04 && bd[1] > 0) {   // 短いひげ
    g.save(); g.globalAlpha = 0.62; g.fillStyle = css(bd[0]); g.beginPath(); g.moveTo(-96, 96); g.quadraticCurveTo(-78, 40, -34, 58); g.quadraticCurveTo(-18, 74, 0, 68); g.quadraticCurveTo(18, 74, 34, 58); g.quadraticCurveTo(78, 40, 96, 96); g.lineTo(96, -10); g.lineTo(-96, -10); g.closePath(); g.moveTo(-17, 57); g.quadraticCurveTo(0, 63, 17, 57); g.quadraticCurveTo(12, 41, 0, 41); g.quadraticCurveTo(-12, 41, -17, 57); g.fill('evenodd');
    g.globalAlpha = 0.3; g.strokeStyle = css(mix(bd[0], 0x1a1018, 0.5)); g.lineWidth = 1; for (let i = 0; i < 90; i++) { const x = ((i * 37) % 160) - 80, y0 = 6 + ((i * 53) % 44) + Math.abs(x) * 0.3; if (Math.abs(x) < 18 && y0 > 36) continue; g.beginPath(); g.moveTo(x, y0); g.lineTo(x * 1.02, y0 - 5); g.stroke(); } g.restore();
  }
  if (F.scar) { g.strokeStyle = 'rgba(190,90,80,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(30, 150); g.lineTo(52, 86); g.stroke(); }
  if (F.mark) { g.fillStyle = css(F.mark); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(52 * s, 92); g.lineTo(60 * s, 74); g.lineTo(56 * s, 92); g.fill(); } g.beginPath(); g.moveTo(0, 178); g.lineTo(4, 168); g.lineTo(0, 154); g.lineTo(-4, 168); g.fill(); }

  const line = F.line ?? mix(L.hair?.color ?? 0x3a2a28, 0x1c0f18, 0.72), ex = F.ex ?? 42, ey = F.ey ?? (male ? 114 : 111), W = (F.w ?? (male ? 17.5 : 20.5)) * 1.07, H = (F.h ?? (male ? 12.5 : 19.5)) * 1.06, tilt = F.tilt ?? 0.06;
  const op = clamp((E.open ?? 1) * (1 - blink), 0, 1.2), iris = F.iris ?? 0x4a90c8;
  for (const s of [-1, 1]) {
    g.save(); g.translate(ex * s, ey); g.scale(s, 1); g.rotate(tilt);
    const up = H * op, lo = H * 0.86 * (0.35 + 0.65 * Math.min(1, op));
    if (E.arc || op < 0.12) {
      // 閉じた目：笑うと上向きの弧、まばたきは下向きの弧
      const a = E.arc && blink < 0.5 ? 1 : -1, y = a > 0 ? -4 : -H * 0.42;
      g.strokeStyle = css(line); g.lineCap = 'round'; g.lineWidth = male ? 3.4 : 3.8; g.beginPath(); g.moveTo(-W, y); g.quadraticCurveTo(0, y + a * (a > 0 ? 17 : 9), W + 1, y + (a > 0 ? 0 : 2)); g.stroke();
      if (!male) { g.lineWidth = 2; g.beginPath(); g.moveTo(W - 1, y + (a > 0 ? 2 : 0)); g.lineTo(W + 6, y + (a > 0 ? -2 : -4)); g.moveTo(W - 5, y + (a > 0 ? 5 : -3)); g.lineTo(W + 1, y + (a > 0 ? 3 : -8)); g.stroke(); }
    } else {
      const lid = () => { g.moveTo(-W, -H * 0.16); g.bezierCurveTo(-W * 0.72, up * 0.94, W * 0.34, up * 1.28, W, up * 0.34 - 1); };
      g.save(); g.beginPath(); lid(); g.bezierCurveTo(W * 0.82, -lo * 0.82, W * 0.1, -lo * 1.12, -W * 0.52, -lo * 0.86); g.quadraticCurveTo(-W * 0.9, -lo * 0.5, -W, -H * 0.16); g.closePath(); g.clip();
      g.fillStyle = '#fffdf8'; g.fillRect(-40, -40, 80, 80);
      // 目の黒いところ
      const ix = (E.gx || 0) * s - 1.2, iy = (E.gy || 0) + (male ? 0 : 0.6), ik = E.iris ?? 1, ir = (F.ir ?? (male ? 10.6 : 15.8)) * ik, ih = (F.ih ?? (male ? 12.4 : 20.8)) * ik;
      const q = g.createLinearGradient(0, iy + ih, 0, iy - ih); q.addColorStop(0, css(mix(iris, 0x120a24, 0.72))); q.addColorStop(0.45, css(iris)); q.addColorStop(1, css(mix(iris, 0xffffff, 0.52)));
      g.fillStyle = css(mix(iris, 0x0c0618, 0.8)); g.beginPath(); g.ellipse(ix, iy, ir, ih, 0, 0, TAU); g.fill();
      g.fillStyle = q; g.beginPath(); g.ellipse(ix, iy, ir - 1.3, ih - 1.4, 0, 0, TAU); g.fill();
      g.globalAlpha = 0.55; g.fillStyle = css(mix(F.iris2 ?? iris, 0xffffff, 0.45)); g.beginPath(); g.ellipse(ix, iy - ih * 0.46, ir * 0.66, ih * 0.34, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
      g.fillStyle = css(mix(iris, 0x080410, 0.86)); g.beginPath(); g.ellipse(ix, iy + ih * 0.06, ir * 0.4, ih * 0.42, 0, 0, TAU); g.fill();
      // まぶたの影
      const sh = g.createLinearGradient(0, up, 0, up - 13); sh.addColorStop(0, 'rgba(58,34,78,.66)'); sh.addColorStop(1, 'rgba(58,34,78,0)'); g.fillStyle = sh; g.fillRect(-40, -40, 80, 80);
      // 光（両目とも同じ側）
      const lx = ix - 4.6 * s; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(lx, iy + ih * 0.36, ir * 0.34, ih * 0.25, 0, 0, TAU); g.fill(); g.globalAlpha = 0.92; g.beginPath(); g.arc(ix + 4.6 * s, iy - ih * 0.42, ir * 0.17, 0, TAU); g.fill(); g.globalAlpha = 1;
      if (E.tear) { const w = g.createLinearGradient(0, -lo - 2, 0, -lo + 9); w.addColorStop(0, 'rgba(214,244,255,.95)'); w.addColorStop(1, 'rgba(214,244,255,0)'); g.fillStyle = w; g.fillRect(-40, -40, 80, 80); }
      g.restore();
      // 上のまつげ（外へいくほど太い）
      g.fillStyle = css(line); g.beginPath(); lid(); g.lineTo(W + (male ? 2 : 6.5), up * 0.34 + (male ? 0 : 3.4)); g.bezierCurveTo(W * 0.42, up * 1.28 + (male ? 3.4 : 5.6), -W * 0.72, up * 0.98 + (male ? 2.4 : 3.6), -W - 0.8, -H * 0.12); g.closePath(); g.fill();
      if (!male) { g.beginPath(); g.moveTo(W - 5, up * 0.62); g.lineTo(W + 4.5, up * 0.62 + 7); g.lineTo(W + 0.5, up * 0.36); g.fill(); }
      // 下のまつげ・ふたえ
      g.strokeStyle = css(mix(line, L.skin, 0.38)); g.lineWidth = 1.3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-W * 0.25, -lo * 1.0); g.quadraticCurveTo(W * 0.62, -lo * 1.02, W * 0.95, -lo * 0.05); g.stroke();
      g.strokeStyle = css(mix(line, L.skin, 0.52)); g.lineWidth = 1.2; g.beginPath(); g.moveTo(-W * 0.62, up * 0.92 + 5.5); g.quadraticCurveTo(W * 0.15, up * 1.12 + 9.5, W * 0.9, up * 0.66 + 6.5); g.stroke();
    }
    g.restore();
    // まゆ
    const by = (F.by ?? (male ? 137 : 144)) + (E.browY || 0) - (1 - Math.min(1, op)) * 2, ba = (E.brow || 0), bt = F.bt ?? (male ? 5.2 : 3.1), bw = F.bw ?? (male ? 23 : 19);
    g.save(); g.translate(ex * s, by); g.scale(s, 1); g.rotate(-ba - 0.04 + (F.ba || 0)); g.fillStyle = css(F.brow ?? mix(L.hair?.color ?? 0x3a2a28, 0x2a1420, 0.42));
    g.beginPath(); g.moveTo(-bw, -1); g.quadraticCurveTo(-bw * 0.2, 5.4, bw, 1.4); g.quadraticCurveTo(-bw * 0.1, 5 - bt * 1.35, -bw, -1 - bt); g.closePath(); g.fill(); g.restore();
    if (E.tear) { g.fillStyle = 'rgba(196,236,255,.92)'; g.beginPath(); g.ellipse((ex + 4) * s, ey - H - 11, 2.5, 5.2, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc((ex + 3.4) * s, ey - H - 9, 1, 0, TAU); g.fill(); }
  }
  // 鼻と口
  g.fillStyle = 'rgba(176,84,68,.42)'; g.beginPath(); g.ellipse(1.4, 76.5, male ? 4.4 : 2.7, 1.3, 0, 0, TAU); g.fill();
  if (male) { g.strokeStyle = 'rgba(150,80,64,.3)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(4.4, 96); g.lineTo(6, 81); g.stroke(); }
  const my = F.my ?? 51, mw = (F.mw ?? (male ? 13 : 10.5)), lip = 'rgba(' + (male ? '134,62,54' : '196,70,74') + ',.92)';
  const mo = Math.max(talk, E.mouth === 'open' || E.mouth === 'o' ? E.mo ?? 0.5 : 0);
  g.strokeStyle = lip; g.lineWidth = 1.9; g.lineCap = 'round';
  if (mo > 0.08) {
    const o = E.mouth === 'o', w = o ? mw * 0.55 : mw * (0.86 + 0.2 * mo), d = (o ? 10 : 13) * mo;
    g.save(); g.beginPath(); if (o) g.ellipse(0, my - 1, w, d * 0.9, 0, 0, TAU); else { g.moveTo(-w, my + 2); g.quadraticCurveTo(0, my + 0.4, w, my + 2); g.quadraticCurveTo(w * 0.62, my - d, 0, my - d); g.quadraticCurveTo(-w * 0.62, my - d, -w, my + 2); } g.closePath(); g.fillStyle = '#8a2f3c'; g.fill(); g.clip();
    g.fillStyle = '#e8808a'; g.beginPath(); g.ellipse(0, my - d * 1.02, w * 0.62, d * 0.5, 0, 0, TAU); g.fill(); if (!o) { g.fillStyle = '#fffaf4'; g.fillRect(-w, my - 1.4, w * 2, 5); } g.restore(); g.lineWidth = 1.4; g.stroke();
  } else {
    g.beginPath();
    if (E.mouth === 'frown') { g.moveTo(-mw * 0.7, my - 2.5); g.quadraticCurveTo(0, my + 3.6, mw * 0.7, my - 2.5); } else if (E.mouth === 'wobble') { g.moveTo(-mw * 0.8, my - 1); g.quadraticCurveTo(-mw * 0.4, my + 4, 0, my); g.quadraticCurveTo(mw * 0.4, my - 3.4, mw * 0.8, my + 0.6); }
    else if (E.mouth === 'flat') { g.moveTo(-mw * 0.7, my); g.lineTo(mw * 0.7, my + 0.3); } else if (E.mouth === 'small') { g.moveTo(-mw * 0.45, my + 0.6); g.quadraticCurveTo(0, my - 1.6, mw * 0.45, my + 0.6); }
    else { const c = E.mouth === 'smile' ? 6.6 : 3.2, w = mw * (E.mouth === 'smile' ? 1.12 : 0.86); g.moveTo(-w, my + 2.2); g.quadraticCurveTo(0, my + 2.2 - c * 1.5, w, my + 2.2); }
    g.stroke();
    if (!male) { g.strokeStyle = 'rgba(214,110,104,.4)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-3.6, my - 8); g.quadraticCurveTo(0, my - 9.2, 3.6, my - 8); g.stroke(); }
  }
}

// ── 動き：骨ごとの角度（rad）。t 時刻、g 足の位相、T 話す強さ ──
const Z3 = () => { const o = {}; for (const b of BONES) o[b] = [0, 0, 0]; o.y = 0; o.z = 0; return o; };
const both = (j, a, x, y, z) => { j[a + 'L'][0] += x; j[a + 'L'][1] -= y; j[a + 'L'][2] -= z; j[a + 'R'][0] += x; j[a + 'R'][1] += y; j[a + 'R'][2] += z; };
const breathe = (j, t, k = 1) => { const b = S(t * 1.7); j.chest[0] += -0.018 * b * k; j.head[0] += 0.012 * b * k; j.y += 0.0024 * b * k; both(j, 'ua', 0, 0, 0.014 * b * k); };
/** 足を前後にひらく（a 前の足、b 後ろの足） */
const step = (j, a, b) => { j.thL[0] = a; j.shL[0] = -Math.abs(a) * 1.05; j.thR[0] = b; j.shR[0] = -Math.abs(b) * 0.75; j.thL[2] = -0.06; j.thR[2] = 0.08; j.foR[0] = -0.2; };
export const DOLL_POSES = {
  plain(j, t) { breathe(j, t); both(j, 'ua', 0.05, 0, 0.1); both(j, 'fa', 0.24, 0, -0.02); j.hips[2] = 0.018 * S(t * 0.6); j.spine[2] = -0.018 * S(t * 0.6); j.head[1] = 0.06 * S(t * 0.43); },
  clasp(j, t) { breathe(j, t); both(j, 'ua', 0.3, 0, 0.07); both(j, 'fa', 0.5, 0, -0.68); j.uaL[0] += 0.05; j.haL = [-0.1, 0.9, -0.5]; j.haR = [-0.1, -0.9, 0.42]; j.head[2] = 0.05 * S(t * 0.5); j.hips[2] = 0.02 * S(t * 0.55); j.spine[2] = -0.02 * S(t * 0.55); },
  hips(j, t) { breathe(j, t); j.uaL[0] = -0.28; j.uaL[2] = -0.72; j.faL[0] = 0.55; j.faL[2] = 1.5; j.uaR[2] = 0.12; j.faR[0] = 0.25; j.hips[2] = 0.045; j.spine[2] = -0.05; j.head[2] = 0.05 + 0.03 * S(t * 0.6); j.thR[2] = 0.05; },
  fists(j, t) { breathe(j, t); both(j, 'ua', -0.25, 0, 0.7); both(j, 'fa', 0.55, 0, -1.5); },
  folded(j, t) { breathe(j, t); j.uaL = [0.5, 0, -0.14]; j.uaR = [0.66, 0, 0.14]; j.faL = [0.35, 0, 1.62]; j.faR = [0.42, 0, -1.62]; j.haL = [0.5, 0, 0]; j.haR = [0.35, 0, 0]; j.head[0] += 0.04; j.hips[2] = 0.03; j.spine[2] = -0.03; },
  hold(j, t) { breathe(j, t); j.uaR = [0.36, 0, 0.36]; j.faR = [1.12, 0, 0.1]; j.haR = [-1.5, 0, -0.42]; j.uaL[2] = -0.1; j.faL[0] = 0.25; j.hips[2] = 0.02 * S(t * 0.6); },
  carry(j, t) { breathe(j, t); j.uaL[0] = 0.32; j.uaL[2] = -0.12; j.faL[0] = 1.2; j.haL[0] = -1.45; j.uaR[2] = 0.1; j.faR[0] = 0.3; j.hips[2] = 0.03 * S(t * 0.6); j.head[2] = 0.04 * S(t * 0.7); },
  talk(j, t, g, T, L) { (DOLL_POSES[L.idle] || DOLL_POSES.plain)(j, t); const k = 0.45 + 0.55 * T, a = S(t * 2.1), b = S(t * 1.3 + 1); if (!L.extra?.staff && !L.extra?.rod) { j.uaR[0] = lerp(j.uaR[0], 0.62 + 0.14 * a, k); j.uaR[2] = lerp(j.uaR[2], 0.2, k); j.uaR[1] = 0; j.faR[0] = lerp(j.faR[0], 1.32 + 0.24 * b, k); j.faR[2] = lerp(j.faR[2], 0.16 * a, k); j.haR[0] = 0.24 * a; j.haR[2] = 0.35; } j.head[0] += 0.05 * S(t * 3.1) * T; j.head[2] += 0.05 * S(t * 1.1); j.chest[1] += 0.05 * S(t * 0.9); },
  wave(j, t) { DOLL_POSES.plain(j, t); j.uaR = [0.2, 0, 2.35]; j.faR = [0.2, 0, 0.32 + 0.42 * S(t * 9)]; j.haR = [0, 0, 0.2 * S(t * 9 - 0.6)]; j.head[2] = -0.09; j.spine[2] = -0.05; },
  nod(j, t, g, T, L) { (DOLL_POSES[L.idle] || DOLL_POSES.plain)(j, t); j.head[0] += -0.16 + 0.18 * S(t * 7); },
  cheer(j, t) { both(j, 'ua', 0.35, 0, 2.6 + 0.12 * S(t * 9)); both(j, 'fa', 0.25, 0, 0.1); j.head[0] = 0.16; j.y = 0.035 * Math.abs(S(t * 6)); both(j, 'sh', -0.12, 0, 0); both(j, 'th', 0.1, 0, 0); },
  cower(j, t) { both(j, 'th', 1.35, 0, 0.12); both(j, 'sh', -2.0, 0, 0); both(j, 'fo', 0.6, 0, 0); j.y = -0.34; j.spine[0] = -0.4; j.head[0] = -0.4; both(j, 'ua', 1.5, 0, 0.1); both(j, 'fa', 1.9, 0, -0.3); j.chest[2] = 0.02 * S(t * 22); },
  sit(j, t) { breathe(j, t); both(j, 'th', 1.5, 0, 0.1); both(j, 'sh', -1.45, 0, 0); j.y = -0.4; both(j, 'ua', 0.42, 0, 0.04); both(j, 'fa', 0.85, 0, -0.4); },
  work(j, t) { DOLL_POSES.plain(j, t); const a = S(t * 4.4), k = a > 0 ? a : a * 0.5; j.uaR = [1.35 + 0.72 * k, 0, 0.12]; j.faR = [1.0 + 0.5 * k, 0, 0]; j.uaL = [0.62, 0, -0.05]; j.faL = [0.9, 0, 0.3]; j.spine[0] = -0.16 + 0.05 * a; j.head[0] = -0.24; },
  // ── 剣のかまえと太刀すじ（影の王）──
  kata_ready(j, t) { breathe(j, t, 1.4); step(j, 0.42, -0.3); j.uaR = [0.62, 0, 0.02]; j.faR = [0.95, 0, -0.42]; j.haR = [-0.85, 0, 0.1]; j.uaL = [0.18, 0, -0.3]; j.faL = [0.7, 0, 0.35]; j.chest[1] = 0.22; j.spine[0] = -0.1; },
  kata_walk(j, t, g, T, L) { DOLL_POSES.walk(j, t, g, T, L); j.uaR = [0.62, 0, 0.02]; j.faR = [0.95, 0, -0.42]; j.haR = [-0.85, 0, 0.1]; j.spine[0] -= 0.1; },
  kata_high(j, t) { step(j, 0.5, -0.35); j.uaR = [2.75, 0, 0.12]; j.faR = [0.85, 0, -0.3]; j.haR = [-0.35, 0, 0]; j.uaL = [2.1, 0, 0.35]; j.faL = [1.5, 0, 0.6]; j.spine[0] = 0.16; j.head[0] = -0.08; j.y = 0.02 + 0.004 * S(t * 40); },
  kata_cut(j) { step(j, 0.95, -0.6); j.uaR = [0.72, 0, -0.3]; j.faR = [0.25, 0, -0.1]; j.haR = [-1.15, 0, 0]; j.uaL = [0.5, 0, 0.35]; j.faL = [0.7, 0, 0.6]; j.spine[0] = -0.44; j.chest[1] = 0.3; j.head[0] = 0.34; j.y = -0.17; },
  kata_right(j, t) { step(j, 0.6, -0.4); j.hips[1] = -0.3; j.chest[1] = -0.75; j.head[1] = 0.8; j.uaR = [0.35, 0, 1.25]; j.faR = [0.9, 0, 0.1]; j.haR = [-0.5, 0, 0.3]; j.uaL = [0.9, 0, 0.55]; j.faL = [0.9, 0, 0.7]; j.y = -0.07 + 0.004 * S(t * 40); },
  kata_left(j, t) { step(j, 0.8, -0.5); j.hips[1] = 0.35; j.chest[1] = 0.85; j.head[1] = -0.9; j.uaR = [1.15, 0, -0.55]; j.faR = [0.5, 0, -0.75]; j.haR = [-1.0, 0, -0.4]; j.uaL = [-0.5, 0, -0.5]; j.faL = [0.7, 0, 0]; j.spine[0] = -0.16; j.y = -0.11 + 0.003 * S(t * 40); },
  kata_draw(j, t) { step(j, 0.75, -0.75); j.hips[1] = -0.35; j.chest[1] = -0.6; j.head[1] = 0.8; j.uaR = [-0.55, 0, 0.35]; j.faR = [1.95, 0, 0]; j.haR = [-1.35, 0, 0]; j.uaL = [1.35, 0, 0.1]; j.faL = [0.15, 0, 0]; j.spine[0] = -0.2; j.y = -0.2 + 0.004 * S(t * 44); },
  kata_lunge(j) { step(j, 1.25, -0.85); j.hips[1] = 0.25; j.chest[1] = 0.45; j.head[1] = -0.4; j.uaR = [1.55, 0, -0.1]; j.faR = [0.06, 0, 0]; j.haR = [-1.5, 0, 0]; j.uaL = [-0.7, 0, -0.35]; j.faL = [0.2, 0, 0]; j.spine[0] = -0.4; j.head[0] = 0.4; j.y = -0.26; },
  kata_guard(j, t) { breathe(j, t); step(j, 0.35, -0.45); j.chest[1] = 0.35; j.uaR = [1.05, 0, -0.1]; j.faR = [1.0, 0, -0.95]; j.haR = [0, 0, -0.6]; j.uaL = [0.9, 0, -0.1]; j.faL = [1.3, 0, 0.7]; j.spine[0] = -0.12; j.y = -0.08; },
  kata_hit(j) { step(j, -0.2, -0.5); j.spine[0] = 0.32; j.head[0] = 0.3; j.uaR = [-0.2, 0, 0.9]; j.faR = [0.6, 0, 0]; j.uaL = [0.2, 0, -0.9]; j.faL = [0.6, 0, 0]; j.y = -0.05; },
  kata_kneel(j, t) { breathe(j, t, 2.4); j.thL = [1.5, 0, -0.06]; j.shL = [-1.5, 0, 0]; j.thR = [-0.1, 0, 0.06]; j.shR = [-1.5, 0, 0]; j.foR = [-0.6, 0, 0]; j.y = -0.4; j.spine[0] = -0.34; j.head[0] = -0.3; j.uaR = [1.0, 0, 0.1]; j.faR = [0.55, 0, -0.2]; j.haR = [1.5, 0, 0]; j.uaL = [0.75, 0, 0]; j.faL = [0.6, 0, 0.3]; },
  climb(j, t) { const a = S(t * 3.2); j.uaL = [2.6 + 0.35 * a, 0, -0.2]; j.uaR = [2.6 - 0.35 * a, 0, 0.2]; j.faL = [0.5 - 0.3 * a, 0, 0]; j.faR = [0.5 + 0.3 * a, 0, 0]; j.thL = [0.7 - 0.4 * a, 0, -0.25]; j.thR = [0.7 + 0.4 * a, 0, 0.25]; j.shL = [-1.0, 0, 0]; j.shR = [-1.0, 0, 0]; j.head[0] = 0.4; },
  sleep(j, t) { DOLL_POSES.sit(j, t); j.head[0] = -0.42 + 0.03 * S(t); j.spine[0] = -0.12; },
  dance(j, t) { const a = S(t * 3.2), b = C(t * 3.2); both(j, 'ua', 0.3, 0, 1.5 + 0.3 * a); both(j, 'fa', 0.5, 0, 0.4 * b); j.hips[1] = 0.5 * a; j.spine[2] = 0.12 * b; j.head[2] = -0.12 * b; j.y = 0.03 * Math.abs(b); j.thL[0] = 0.35 * Math.max(0, a); j.shL[0] = -0.6 * Math.max(0, a); j.thR[0] = 0.35 * Math.max(0, -a); j.shR[0] = -0.6 * Math.max(0, -a); },
  reach(j, t) { breathe(j, t); j.uaR = [1.28 + 0.03 * S(t * 1.4), 0, -0.04]; j.faR = [0.2, 0, 0]; j.haR = [0.12, 1.2, 0]; j.uaL = [0.5, 0.3, 0.12]; j.faL = [1.5, 0, 0.9]; j.chest[0] -= 0.07; j.head[0] += 0.03; j.head[2] = 0.05; },
  pray(j, t) { breathe(j, t); both(j, 'ua', 0.62, 0.3, -0.05); both(j, 'fa', 1.72, 0, -0.5); both(j, 'ha', 0.3, 0, 0); j.head[0] -= 0.22; },
  heart(j, t) { breathe(j, t); j.uaR = [0.55, 0.3, -0.05]; j.faR = [1.72, 0, -0.75]; j.uaL = [0.42, -0.25, 0.06]; j.faL = [0.62, 0, 0.6]; j.head[2] = 0.06; j.head[0] -= 0.05; },
  flute(j, t) { breathe(j, t, 1.6); j.uaR = [0.72, 0, 0.5]; j.faR = [2.0, 0, -0.75]; j.uaL = [0.95, 0, -0.2]; j.faL = [1.78, 0, 0.95]; j.head[2] = 0.08 + 0.05 * S(t * 0.9); j.spine[2] = 0.05 * S(t * 0.9); j.head[0] = -0.05; },
  back(j, t) { breathe(j, t); both(j, 'ua', -0.52, 0, 0.18); both(j, 'fa', 0.42, 0, -0.9); j.spine[0] = -0.08; j.head[2] = 0.12 + 0.03 * S(t); j.head[0] = 0.05; j.hips[2] = 0.03 * S(t * 1.2); },
  float(j, t) { const a = S(t * 1.25), b = S(t * 0.9 + 1); both(j, 'ua', -0.12, 0, 0.52 + 0.09 * a); both(j, 'fa', 0.42 + 0.1 * b, 0, -0.2); both(j, 'ha', 0, 0, 0.3); j.thL = [0.34 + 0.05 * a, 0, -0.02]; j.shL = [-0.92, 0, 0]; j.thR = [-0.02, 0, 0.02]; j.shR = [-0.36 - 0.06 * b, 0, 0]; both(j, 'fo', -0.7, 0, 0); j.y = 0.09 + 0.035 * a; j.spine[0] = 0.05; j.chest[0] = 0.04; j.head[0] = -0.09; j.hips[2] = 0.04 * b; },
  hover(j, t) { DOLL_POSES.float(j, t); j.hips[0] = -0.42; j.head[0] = 0.36; both(j, 'ua', -0.35, 0, 0.12); j.thL[0] -= 0.4; j.thR[0] -= 0.1; },
  walk(j, t, g) { const a = S(g), c = C(g); j.thL[0] = 0.5 * a; j.thR[0] = -0.5 * a; j.shL[0] = -0.12 - 0.75 * Math.max(0, c); j.shR[0] = -0.12 - 0.75 * Math.max(0, -c); j.foL[0] = 0.2 * a; j.foR[0] = -0.2 * a; j.uaL = [-0.42 * a, 0, -0.1]; j.uaR = [0.42 * a, 0, 0.1]; j.faL[0] = 0.3 + 0.18 * Math.max(0, -a); j.faR[0] = 0.3 + 0.18 * Math.max(0, a); j.hips[1] = 0.09 * a; j.chest[1] = -0.14 * a; j.hips[2] = 0.03 * c; j.y = -0.012 + 0.018 * Math.abs(c); j.spine[0] = -0.04; },
  run(j, t, g) { const a = S(g), c = C(g); j.thL[0] = 0.15 + 0.85 * a; j.thR[0] = 0.15 - 0.85 * a; j.shL[0] = -0.35 - 1.15 * Math.max(0, c); j.shR[0] = -0.35 - 1.15 * Math.max(0, -c); j.uaL = [-0.8 * a, 0, -0.16]; j.uaR = [0.8 * a, 0, 0.16]; both(j, 'fa', 1.3, 0, 0); j.hips[1] = 0.14 * a; j.chest[1] = -0.24 * a; j.spine[0] = -0.2; j.head[0] = 0.14; j.y = 0.045 * Math.abs(c); },
};

// ── 組み立て ──
let DETAIL = 1;
/** 輪の細かさ（VR 端末では小さくする） */
export function setDollDetail(k) { DETAIL = k; }
const TPL = new Map();       // 見た目の名前 → { body, head, D, bones }
function template(key, L) {
  const id = `${key}@${DETAIL}`; let T = TPL.get(id); if (T) return T;
  const D = Object.assign({}, BUILD[L.build || 'f']), y0 = D.chin, body = new Mesh(), head = new Mesh();
  buildHead(head, L, D, y0); buildBody(body, L, D, y0); buildHair(body, L, D, y0); buildExtras(body, L, D, y0);
  T = { D, body: body.geometry(), head: head.geometry(), rest: restBones(D) };
  TPL.set(id, T); return T;
}
let MAT = null, art = null; const FLUTE = {};
export function setDollArt(a) { art = a; }

/** 人を 1 人作る。{ root, model, play, setPose, face, talk, lookAt, update, headPos, ghost } */
export function createDoll(name, { scale = 1, clip = 'Idle', timeOffset = 0 } = {}) {
  const L = LOOKS[name] || LOOKS.villager, T = template(LOOKS[name] ? name : 'villager', L), { D, rest } = T;
  if (!MAT) MAT = art.figure({ vertexColors: true, side: THREE.DoubleSide, rim: 0.7, name: 'doll' });
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d', { willReadFrequently: false });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const faceMat = art.figure({ map: tex, rim: 0.45, name: 'doll-face' });
  const bones = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }), B = Object.fromEntries(BONES.map((n, i) => [n, bones[i]]));
  for (const n of BONES) { const p = PARENT[n]; if (p) { B[p].add(B[n]); B[n].position.set(rest[n][0] - rest[p][0], rest[n][1] - rest[p][1], rest[n][2] - rest[p][2]); } else B[n].position.set(...rest[n]); }
  const model = new THREE.Group(); model.add(B.hips); model.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones), meshes = [new THREE.SkinnedMesh(T.body, MAT), new THREE.SkinnedMesh(T.head, faceMat)];
  for (const m of meshes) { m.frustumCulled = false; m.castShadow = true; model.add(m); m.bind(skel, new THREE.Matrix4()); }
  const root = new THREE.Group(); root.name = `doll-${name}`; const size = scale * (L.scale || 1); model.scale.setScalar(size); root.add(model);

  const X = { t: timeOffset + Math.random() * 6, gait: Math.random() * 6, from: null, to: 'plain', k: 1, dur: 0.3, ja: Z3(), jb: Z3(), j: Z3(), blinkT: 1 + Math.random() * 3, blink: 0, talk: 0, talkS: 0, faceN: 'neutral', sig: '', look: null, hy: 0, hp: 0, lx: 0, ly: 0, lz: 0, vx: 0, vz: 0, vy: 0, wind: 1, near: true, cur: '' };
  const idle = L.idle || 'plain', springs = {};
  for (const n of ['hb1', 'hb2', 'hb3', 'hl1', 'hl2', 'hr1', 'hr2', 'cp1', 'cp2', 'skF', 'skB', 'skL', 'skR']) springs[n] = { x: 0, z: 0, vx: 0, vz: 0 };
  const wp = new THREE.Vector3(), lp = new THREE.Vector3(), iq = new THREE.Quaternion(), headPos = new THREE.Vector3(); let first = true;

  function setPose(n, dur = 0.3) { if (n === 'idle' || !DOLL_POSES[n]) n = idle; if (n === X.to) return api; X.from = X.to; X.to = n; X.k = 0; X.dur = Math.max(0.01, dur); return api; }
  function paint(force) {
    const E = Object.assign({}, FACES[X.faceN] || FACES.neutral, X.faceOver || {}), tk = Math.round(X.talkS * 4) / 4, bl = X.blink > 0.75 ? 1 : X.blink > 0.25 ? 0.5 : 0, sig = `${X.faceN}|${tk}|${bl}|${X.faceOver ? JSON.stringify(X.faceOver) : ''}`;
    if (sig === X.sig && !force) return; X.sig = sig; drawFace(g, L, E, E.open === 0 ? 0 : bl, tk); tex.needsUpdate = true;
  }
  const api = {
    root, model, mixer: null, look: L, name, bones: B, headPos, meshes,
    play(n) { if (n === X.cur) return; X.cur = n; setPose(n === 'Walk' ? 'walk' : n === 'Run' ? 'run' : 'idle', 0.25); },
    setPose, face(n, over = null) { X.faceN = FACES[n] ? n : 'neutral'; X.faceOver = over; return api; },
    talk(v) { X.talk = clamp(v); return api; },
    /** 世界の点を見る（null = 前を向く） */
    lookAt(v) { X.look = v ? (X.look || new THREE.Vector3()).copy(v) : null; return api; },
    set wind(v) { X.wind = v; }, get pose() { return X.to; },
    /** 光の姿：k = 0 はうすい風、1 はふつうの体 */
    ghost(color = 0x8ff0ff, opacity = 0.7, dark = 0) {
      if (!api._gm) api._gm = [meshes[0].material, meshes[1].material].map((m, i) => { const n = ghostMat(i ? tex : null); meshes[i].material = n; meshes[i].castShadow = false; meshes[i].renderOrder = 6 + i;
        // 先に奥行きだけ描き、体の内がわが透けて重ならないようにする
        const dm = n.clone(); dm.uniforms = n.uniforms; dm.colorWrite = false; const pre = new THREE.SkinnedMesh(meshes[i].geometry, dm); pre.frustumCulled = false; pre.castShadow = false; pre.renderOrder = 5; pre.name = 'glow-depth'; model.add(pre); pre.bind(skel, meshes[i].bindMatrix); n.userData.pre = pre; return n; });
      for (const m of api._gm) { m.uniforms.uTint.value.set(color); m.uniforms.uA.value = opacity; m.uniforms.uDark.value = dark || 0; }
      api.ghostMat = { set opacity(v) { for (const m of api._gm || []) m.uniforms.uA.value = v; }, get opacity() { return api._gm ? api._gm[0].uniforms.uA.value : 1; } }; return api;
    },
    solid() { if (api._gm) { meshes[0].material = MAT; meshes[1].material = faceMat; for (const m of meshes) { m.castShadow = true; m.renderOrder = 0; } for (const m of api._gm) { m.userData.pre.removeFromParent(); m.userData.pre.material.dispose(); m.dispose(); } api._gm = null; api.ghostMat = null; } return api; },
    dispose() { root.removeFromParent(); tex.dispose(); faceMat.dispose(); skel.dispose(); if (api._gm) for (const m of api._gm) m.dispose(); },
    update(dt) {
      if (!(dt > 0)) { if (first) { first = false; paint(true); } return; }
      dt = Math.min(dt, 0.1); X.t += dt; const t = X.t;
      // 動いた速さ（髪・すその遅れに使う）
      root.getWorldPosition(wp); const inv = 1 / dt;
      if (first) { X.lx = wp.x; X.ly = wp.y; X.lz = wp.z; }
      root.getWorldQuaternion(iq).invert(); lp.set((wp.x - X.lx) * inv, (wp.y - X.ly) * inv, (wp.z - X.lz) * inv); X.lx = wp.x; X.ly = wp.y; X.lz = wp.z;
      if (lp.lengthSq() > 400) lp.set(0, 0, 0); lp.applyQuaternion(iq); const q = Math.min(1, dt * 8); X.vx += (lp.x - X.vx) * q; X.vy += (lp.y - X.vy) * q; X.vz += (lp.z - X.vz) * q;
      const sp = Math.hypot(X.vx, X.vz); X.gait += dt * Math.max(X.to === 'run' ? 9 : X.to === 'walk' ? 5 : 0, sp > 0.15 ? sp / (D.hip * (X.to === 'run' ? 1.25 : 0.8)) * 1.6 : 0);
      X.k = Math.min(1, X.k + dt / X.dur); api.flute.visible = X.to === 'flute' && X.k > 0.6;
      // 姿勢をまぜる
      const zero = (j) => { for (const b of BONES) { const a = j[b]; a[0] = a[1] = a[2] = 0; } j.y = j.z = 0; return j; };
      const tk = X.talk > 0.02 ? X.talk * (0.35 + 0.65 * Math.abs(S(t * 11) * S(t * 6.3 + 1))) : 0; X.talkS += (tk - X.talkS) * Math.min(1, dt * 22);
      const jb = zero(X.jb); DOLL_POSES[X.to](jb, t, X.gait, X.talk, L); let j = jb;
      if (X.k < 1 && X.from) { const ja = zero(X.ja), k = X.k * X.k * (3 - 2 * X.k); DOLL_POSES[X.from](ja, t, X.gait, X.talk, L); j = X.j; for (const b of BONES) for (let i = 0; i < 3; i++) j[b][i] = lerp(ja[b][i], jb[b][i], k); j.y = lerp(ja.y, jb.y, k); }
      if (L.hunch) { j.spine[0] -= L.hunch; j.head[0] += L.hunch * 0.8; }
      // 見る
      let ty = 0, tp = 0;
      if (X.look) { lp.copy(X.look); model.worldToLocal(lp); lp.x -= rest.head[0]; lp.y -= rest.head[1] + 0.1; const a = Math.atan2(lp.x, -lp.z); if (Math.abs(a) < 1.9) { ty = clamp(a, -1.05, 1.05); tp = clamp(Math.atan2(lp.y, Math.hypot(lp.x, lp.z)), -0.5, 0.5); } }
      X.hy += (ty - X.hy) * Math.min(1, dt * 5); X.hp += (tp - X.hp) * Math.min(1, dt * 5);
      j.head[1] -= X.hy * 0.62; j.neck[1] -= X.hy * 0.2; j.chest[1] -= X.hy * 0.18; j.head[0] += X.hp * 0.8;
      // 髪・すそ・外套のばね
      const w = X.wind, wx = (S(t * 1.35 + 0.4) * 0.5 + S(t * 2.9) * 0.24) * w, wz = (0.5 + 0.5 * S(t * 0.8 + 2)) * w;
      const spr = (n, tx, tz, k = 42, d = 5.2) => { const s = springs[n]; s.vx += ((tx - s.x) * k - s.vx * d) * dt; s.vz += ((tz - s.z) * k - s.vz * d) * dt; s.x = clamp(s.x + s.vx * dt, -1.3, 1.3); s.z = clamp(s.z + s.vz * dt, -1, 1); j[n][0] += s.x; j[n][2] += s.z; };
      const back = clamp(-X.vz * 0.11, -0.25, 0.85), rise = clamp(-X.vy * 0.07, -0.2, 0.7), sideV = clamp(-X.vx * 0.09, -0.5, 0.5), nod = -j.head[0] * 0.7 - j.spine[0] * 0.6;
      spr('hb1', -back * 0.75 - rise + nod - 0.035 * wz, sideV + 0.05 * wx - j.head[2] * 0.6, 46); spr('hb2', -back * 0.4 - rise * 0.6 - 0.05 * wz, sideV * 0.6 + 0.07 * wx, 34, 4.2); spr('hb3', -back * 0.3 - rise * 0.5 - 0.08 * wz, sideV * 0.5 + 0.12 * wx, 26, 3.4);
      for (const s of ['l', 'r']) { spr(`h${s}1`, -back * 0.7 - rise * 0.6 + nod - 0.03 * wz, sideV + 0.05 * wx - j.head[2] * 0.7, 48); spr(`h${s}2`, -back * 0.4 - 0.05 * wz, sideV * 0.5 + 0.1 * wx, 32, 4); }
      spr('cp1', Math.max(-0.05, -back * 0.9 - rise - j.spine[0] * 0.8 - 0.05 * wz) * 1, 0.05 * wx, 30, 4.4); spr('cp2', -back * 0.5 - rise * 0.6 - 0.1 * wz, 0.1 * wx, 24, 3.4);
      const tl = j.thL[0], tr = j.thR[0], hiT = Math.max(tl, tr, 0), loT = Math.min(tl, tr, 0);
      spr('skF', hiT * 0.86 - back * 0.25 + 0.02 * wx, 0.03 * wx, 70, 9); spr('skB', loT * 0.8 - back * 0.55 - rise * 0.6 + hiT * 0.18 - 0.045 * wz, 0.04 * wx, 40, 5.5);
      spr('skL', (tl * 0.4 - back * 0.4), -0.03 - rise * 0.25 + 0.035 * wx - Math.abs(tl) * 0.08, 48, 6.5); spr('skR', (tr * 0.4 - back * 0.4), 0.03 + rise * 0.25 + 0.035 * wx + Math.abs(tr) * 0.08, 48, 6.5);
      for (const n of BONES) { const a = j[n]; B[n].rotation.set(a[0], a[1], a[2], n === 'head' || n === 'neck' ? 'YXZ' : 'ZYX'); }
      B.hips.position.y = rest.hips[1] + j.y * (D.hip / 0.83);
      // まばたき・口
      if (X.near) { X.blinkT -= dt; if (X.blinkT < 0) X.blinkT = 2.2 + Math.random() * 3.6; X.blink = X.blinkT < 0.17 ? 1 - Math.abs(X.blinkT - 0.085) / 0.085 : 0; }
      paint(first); first = false;
      headPos.set(0, rest.head[1] + 0.1, 0).multiplyScalar(size).add(wp);
    },
    set near(v) { X.near = v; },
  };
  // 風の笛（吹く姿勢のときだけ口もとに出す）
  const fl = new THREE.Mesh(FLUTE.g || (FLUTE.g = new THREE.CylinderGeometry(0.0085, 0.0085, 0.34, 8).rotateZ(Math.PI / 2)), FLUTE.m || (FLUTE.m = art.figure({ color: 0xbfeaf0, rim: 1 }))); fl.position.set(0.1, 0.035 * D.headK, -0.112 * D.headK); fl.rotation.z = -0.12; fl.visible = false; B.head.add(fl); api.flute = fl;
  setPose(clip === 'Walk' ? 'walk' : clip === 'Run' ? 'run' : 'idle', 0.01); X.k = 1;
  api.update(0.016);
  return api;
}

// 光の姿（記憶の中の人・風になったミナ）：すける体、ふちの光、下へいくほど風にほどける
function ghostMat(map) {
  const U = art.uniforms;
  return new THREE.ShaderMaterial({
    uniforms: { uTint: { value: new THREE.Color(0x8ff0ff) }, uA: { value: 0.7 }, uTime: U.uTime, uMap: { value: map }, uSkyCol: U.uSkyCol, uSunCol: U.uSunCol, uSunDir: U.uSunDir, uFeet: { value: 0.35 }, uDark: { value: 0 } },
    vertexColors: true, transparent: true, depthWrite: true, side: THREE.DoubleSide, defines: map ? { AW_MAP: 1 } : {},
    vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN, vW, vC; varying vec2 vU; varying float vY;\nvoid main(){\n#include <skinbase_vertex>\nvec3 objectNormal = normal;\n#include <skinnormal_vertex>\nvec3 transformed = position;\n#include <skinning_vertex>\nvY = position.y; vU = uv; vC = color; vec4 w = modelMatrix * vec4(transformed, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * objectNormal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uTint, uSkyCol, uSunCol, uSunDir; uniform float uA, uTime, uFeet, uDark; uniform sampler2D uMap; varying vec3 vN, vW, vC; varying vec2 vU; varying float vY;
      void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 v = normalize(cameraPosition - vW); float f = 1.0 - abs(dot(n, v));
      vec3 a = vC;
      #ifdef AW_MAP
        a = texture2D(uMap, vU).rgb;
      #endif
      float l = smoothstep(-0.2, 0.6, dot(n, uSunDir)); vec3 c = a * (uSkyCol * 0.75 + uSunCol * l * 0.45 + 0.12);
      c = mix(c, c * 0.45 + uTint * 0.62, 0.62 * (1.0 - uA * 0.75));
      float wave = sin(vW.y * 26.0 - uTime * 2.2 + sin(vW.x * 9.0 + uTime) * 1.4);
      c += uTint * (pow(f, 2.2) * 1.15 + 0.05 * smoothstep(0.86, 1.0, wave));
      if (uDark > 0.5) { vec3 e = max(a - 1.0, 0.0); c = a * vec3(0.05, 0.04, 0.075) + uTint * (pow(f, 2.6) * 1.1 + 0.10 * smoothstep(0.8, 1.0, wave) * f) + e * 3.0; }
      float d = smoothstep(0.0, uFeet, vY + 0.05 * sin(vW.x * 40.0 + uTime * 3.0) + 0.05 * sin(vW.z * 33.0 - uTime * 2.4));
      float al = (uA + (1.0 - uA) * pow(f, 1.6) * 0.8) * mix(1.0, d, step(uA, 0.97)); if (al < 0.02) discard;
      gl_FragColor = vec4(c, al);
      #include <colorspace_fragment>
      }`,
  });
}
