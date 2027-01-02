// js/track/spline.js — Closed 3D centre line built from the course's corner polygon: arc-length lookup, banking, width,
// kerbs, curvature, racing line and how fast each point of it can be driven
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
export const KERB_W = 1.35;
const STEP = 1; // m between the raw points of the centre line

// Rounds each polygon vertex with its radius, then eases the joints (box filter) so steering builds up like on a real road.
// Returns points about STEP apart, starting at the last vertex (the start line).
function roundCorners(corners) {
  const n = corners.length;
  const raw = [];
  const line = (x0, z0, y0, w0, x1, z1, y1, w1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const k = Math.max(1, Math.round(len / STEP));
    for (let i = 0; i < k; i++) {
      const t = i / k;
      raw.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, w0 + (w1 - w0) * t]);
    }
  };
  let last = corners[n - 1];
  let [px, pz] = last;
  let py = last[3], pw = last[4];
  for (let i = 0; i < n; i++) {
    const [x, z, r, y, w] = corners[i];
    const a = corners[(i - 1 + n) % n], b = corners[(i + 1) % n];
    const la = Math.hypot(a[0] - x, a[1] - z), lb = Math.hypot(b[0] - x, b[1] - z);
    const ax = (a[0] - x) / la, az = (a[1] - z) / la, bx = (b[0] - x) / lb, bz = (b[1] - z) / lb;
    const turn = Math.PI - Math.acos(Math.max(-1, Math.min(1, ax * bx + az * bz)));
    const t = r * Math.tan(turn / 2);
    const sx = x + ax * t, sz = z + az * t;
    line(px, pz, py, pw, sx, sz, y, w);
    if (r > 0 && turn > 0.01) {
      const mx = ax + bx, mz = az + bz, ml = Math.hypot(mx, mz);
      const cd = r / Math.cos(turn / 2);
      const cx = x + (mx / ml) * cd, cz = z + (mz / ml) * cd;
      const a0 = Math.atan2(sz - cz, sx - cx);
      const dir = Math.sign((bx * -az) - (bz * -ax)) || 1;
      const k = Math.max(2, Math.round((r * turn) / STEP));
      for (let q = 0; q < k; q++) {
        const an = a0 - dir * turn * (q / k);
        raw.push([cx + Math.cos(an) * r, y, cz + Math.sin(an) * r, w]);
      }
    }
    px = x + bx * t; pz = z + bz * t; py = y; pw = w;
  }

  const N = raw.length;
  const smooth = (axis, half, passes) => {
    let src = raw.map((p) => p[axis]);
    for (let pass = 0; pass < passes; pass++) {
      const out = new Array(N);
      let sum = 0;
      for (let k = -half; k <= half; k++) sum += src[(k + N * 2) % N];
      for (let i = 0; i < N; i++) {
        out[i] = sum / (half * 2 + 1);
        sum += src[(i + half + 1) % N] - src[(i - half + N) % N];
      }
      src = out;
    }
    raw.forEach((p, i) => { p[axis] = src[i]; });
  };
  smooth(0, 5, 2); smooth(2, 5, 2);
  smooth(1, 22, 2); smooth(3, 18, 2);
  return raw;
}

export class TrackSpline {
  constructor(course, sampleCount = 600) {
    this.course = course;
    this.N = sampleCount;
    const N = this.N;

    // Even arc-length samples along the rounded polygon
    const raw = roundCorners(course.corners);
    const cum = [0];
    for (let i = 1; i <= raw.length; i++) {
      const a = raw[i - 1], b = raw[i % raw.length];
      cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    this.length = cum[raw.length];
    const rawPts = [], widths = [];
    for (let i = 0, k = 0; i < N; i++) {
      const s = (i / N) * this.length;
      while (cum[k + 1] < s) k++;
      const t = (s - cum[k]) / (cum[k + 1] - cum[k]);
      const a = raw[k], b = raw[(k + 1) % raw.length];
      rawPts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t));
      widths.push((a[3] + (b[3] - a[3]) * t) * course.roadWidth);
    }

    // Signed horizontal curvature (rad/m): + right turn, - left turn
    const curv = rawPts.map((_, i) => {
      const a = rawPts[(i - 2 + N) % N], b = rawPts[i], c = rawPts[(i + 2) % N];
      const x1 = b.x - a.x, z1 = b.z - a.z, x2 = c.x - b.x, z2 = c.z - b.z;
      return Math.atan2(x1 * z2 - z1 * x2, x1 * x2 + z1 * z2) / Math.max(0.5, (Math.hypot(x1, z1) + Math.hypot(x2, z2)) / 2);
    });
    const near = (i, half, f) => { let m = 0; for (let k = -half; k <= half; k++) m += f(curv[(i + k + N) % N]); return m / (half * 2 + 1); };

    this.samples = [];
    for (let i = 0; i < N; i++) {
      const pos = rawPts[i];
      const tangent = new THREE.Vector3().subVectors(rawPts[(i + 1) % N], rawPts[(i - 1 + N) % N]).normalize();
      const flatRight = new THREE.Vector3().crossVectors(tangent, UP).normalize();
      // Corners lean into the turn: the inside edge is the lower one
      const bank = near(i, 7, (c) => Math.max(-1, Math.min(1, c / 0.017))) * course.maxBank;
      const right = flatRight.applyAxisAngle(tangent, bank).normalize();
      const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();
      // Kerbs only where cars use them: wide at the apex, and on the outside where the corner opens
      const inR = near(i, 5, (c) => Math.max(0, c)), inL = near(i, 5, (c) => Math.max(0, -c));
      const kerb = (inside, outside) => Math.min(1, Math.max(0, inside * 130 - 0.35, outside * 90 - 0.45)) * KERB_W;
      this.samples.push({
        index: i,
        s: (i / N) * this.length,
        pos, tangent, right, normal, bank,
        width: widths[i],
        curvature: curv[i],
        kerbR: kerb(inR, inL),
        kerbL: kerb(inL, inR),
      });
    }

    this.widths = this.samples.map((s) => s.width);
    this.line = this.computeRacingLine();

    // Bounding box for minimap
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const smp of this.samples) {
      if (smp.pos.x < minX) minX = smp.pos.x;
      if (smp.pos.x > maxX) maxX = smp.pos.x;
      if (smp.pos.z < minZ) minZ = smp.pos.z;
      if (smp.pos.z > maxZ) maxZ = smp.pos.z;
    }
    this.bounds = { minX, maxX, minZ, maxZ, w: maxX - minX, h: maxZ - minZ };
  }

  // Racing line: lateral offsets that bend as little as the road's width allows (out - in - out).
  // Each entry: d = offset from the centre (m), k = curvature of the line itself (rad/m, + right).
  computeRacingLine() {
    const N = this.N, S = this.samples;
    const d = new Float32Array(N), lim = S.map((s) => s.width * 0.5 - 1.25);
    const x = new Float32Array(N), z = new Float32Array(N);
    const put = (i) => { x[i] = S[i].pos.x + S[i].right.x * d[i]; z[i] = S[i].pos.z + S[i].right.z * d[i]; };
    for (let i = 0; i < N; i++) put(i);
    for (const [k, rounds] of [[16, 60], [8, 80], [4, 120], [2, 160], [1, 60]]) {
      for (let r = 0; r < rounds; r++) {
        for (let i = 0; i < N; i++) {
          const a = (i - k + N) % N, b = (i + k) % N, aa = (i - 2 * k + N) % N, bb = (i + 2 * k) % N;
          const tx = (4 * (x[a] + x[b]) - x[aa] - x[bb]) / 6 - S[i].pos.x;
          const tz = (4 * (z[a] + z[b]) - z[aa] - z[bb]) / 6 - S[i].pos.z;
          d[i] = Math.max(-lim[i], Math.min(lim[i], tx * S[i].right.x + tz * S[i].right.z));
          put(i);
        }
      }
    }
    return S.map((_, i) => {
      const a = (i - 3 + N) % N, b = (i + 3) % N;
      const x1 = x[i] - x[a], z1 = z[i] - z[a], x2 = x[b] - x[i], z2 = z[b] - z[i];
      return { d: d[i], k: Math.atan2(x1 * z2 - z1 * x2, x1 * x2 + z1 * z2) / ((Math.hypot(x1, z1) + Math.hypot(x2, z2)) / 2) };
    });
  }

  // Fastest speed (m/s) at every sample of the racing line for a car with these limits, braking zones included.
  // grip(v, bank) = sideways m/s² the tyres hold; brake = m/s² it slows down with.
  speedProfile(topSpeed, grip, brake) {
    const N = this.N, ds = this.length / N;
    const v = this.line.map((p, i) => {
      let q = 40;
      for (let r = 0; r < 4; r++) q = Math.min(topSpeed, Math.sqrt(grip(q, Math.abs(this.samples[i].bank)) / Math.max(1e-4, Math.abs(p.k))));
      return q;
    });
    for (let i = N * 2 - 1; i >= 0; i--) {
      const j = i % N, next = v[(j + 1) % N];
      v[j] = Math.min(v[j], Math.sqrt(next * next + 2 * brake * ds));
    }
    return v;
  }

  // Linear lookup in a per-sample array at arc length s
  lookup(arr, s) {
    const f = (this.wrapS(s) / this.length) * this.N;
    const i = Math.floor(f) % this.N, t = f - Math.floor(f);
    return arr[i] + (arr[(i + 1) % this.N] - arr[i]) * t;
  }

  wrapS(s) {
    let r = s % this.length;
    if (r < 0) r += this.length;
    return r;
  }

  // Sample interpolated frame at arc-length distance s
  sampleAt(s, out = null) {
    const ws = this.wrapS(s);
    const fIdx = (ws / this.length) * this.N;
    const i0 = Math.floor(fIdx) % this.N;
    const i1 = (i0 + 1) % this.N;
    const t = fIdx - Math.floor(fIdx);
    const a = this.samples[i0];
    const b = this.samples[i1];

    const res = out || {
      pos: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      width: 16,
      bank: 0,
      curvature: 0,
      kerbL: 0,
      kerbR: 0,
      s: ws,
    };
    res.pos.lerpVectors(a.pos, b.pos, t);
    res.tangent.lerpVectors(a.tangent, b.tangent, t).normalize();
    res.right.lerpVectors(a.right, b.right, t).normalize();
    res.normal.lerpVectors(a.normal, b.normal, t).normalize();
    res.width = a.width + (b.width - a.width) * t;
    res.bank = a.bank + (b.bank - a.bank) * t;
    res.curvature = a.curvature + (b.curvature - a.curvature) * t;
    res.kerbL = a.kerbL + (b.kerbL - a.kerbL) * t;
    res.kerbR = a.kerbR + (b.kerbR - a.kerbR) * t;
    res.s = ws;
    return res;
  }

  // World position at (s, lateralOffset d, heightOffset h)
  worldPos(s, d = 0, h = 0, out = new THREE.Vector3()) {
    const f = this.sampleAt(s);
    out.copy(f.pos).addScaledVector(f.right, d).addScaledVector(f.normal, h);
    return out;
  }

  // Project arbitrary 3D point onto closest spline sample (uses optional hintS for O(1) tracking)
  project(pos, hintS = null) {
    let bestI = 0;
    let bestD2 = Infinity;

    if (hintS !== null) {
      const center = Math.floor((this.wrapS(hintS) / this.length) * this.N);
      const windowSize = 26;
      for (let k = -windowSize; k <= windowSize; k++) {
        const i = (center + k + this.N) % this.N;
        const p = this.samples[i].pos;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const dy = (pos.y - p.y) * 0.4;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestI = i;
        }
      }
    }

    // Fallback global search if far from hint
    if (bestD2 > 1400) {
      for (let i = 0; i < this.N; i++) {
        const p = this.samples[i].pos;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestI = i;
        }
      }
    }

    const smp = this.samples[bestI];
    const diff = new THREE.Vector3().subVectors(pos, smp.pos);
    const along = diff.dot(smp.tangent);
    const s = this.wrapS(smp.s + along);
    const frame = this.sampleAt(s);
    const rel = new THREE.Vector3().subVectors(pos, frame.pos);
    const lateral = rel.dot(frame.right);
    const height = rel.dot(frame.normal);

    return { s, lateral, height, frame };
  }
}
