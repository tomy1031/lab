// track/track.js — a closed spline road: sampling, the kart-facing queries (where am I, how high is the
// ground, how far from the centre line). What the road looks like is built in track/road/ (buildMeshes).
//
// Frame per sample k (every ~2 m): P position, T tangent, R right (banked on curves), U surface normal.
// A point on the road surface at lateral offset d is P + R*d. Positive d = right of the driving direction.
import * as THREE from 'three';
import { clamp, mod, smoothstep } from '../engine/util.js';
import { buildRoad } from './road/index.js';

const UP = new THREE.Vector3(0, 1, 0);

export class Track {
  constructor(def) {
    this.def = def;
    const road = def.road;
    this.halfWidth = road.width / 2;
    this.curb = road.curb ?? 0.9;
    this.shoulder = road.shoulder ?? 5;
    const pts = def.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    curve.arcLengthDivisions = 6000;
    this.curve = curve;
    const L = curve.getLength();
    const N = Math.max(200, Math.round(L / 2));
    this.N = N; this.length = L; this.step = L / N;
    this.P = []; this.T = []; this.R = []; this.U = []; this.HW = []; this.curv = []; this.bank = [];
    const nCtl = pts.length;
    for (let k = 0; k < N; k++) {
      const u = k / N;
      this.P.push(curve.getPointAt(u));
      // width multiplier from the control points (4th value), smoothly interpolated
      const t = curve.getUtoTmapping(u) * nCtl;
      const j = Math.floor(t) % nCtl, f = t - Math.floor(t);
      const w0 = def.points[j][3] ?? 1, w1 = def.points[(j + 1) % nCtl][3] ?? 1;
      this.HW.push(this.halfWidth * (w0 + (w1 - w0) * smoothstep(0, 1, f)));
    }
    for (let k = 0; k < N; k++) {
      const t = new THREE.Vector3().subVectors(this.P[mod(k + 1, N)], this.P[mod(k - 1, N)]).normalize();
      this.T.push(t);
    }
    // signed horizontal curvature (positive = right turn)
    const raw = [];
    for (let k = 0; k < N; k++) {
      const a = this.T[mod(k - 2, N)], b = this.T[mod(k + 2, N)];
      // (x,z) cross of the tangents: +z turning toward -x (its right side) gives +1
      raw.push((a.x * b.z - a.z * b.x) / (4 * this.step));
    }
    this.curv = smooth(raw, 3);
    const bankF = road.bank ?? 5, bankMax = road.bankMax ?? 0.2;
    this.bank = smooth(this.curv.map((c) => clamp(c * bankF, -bankMax, bankMax)), 8);
    // road.bankLift: on level ground raise the outside of a bend instead of digging its inside into the ground (the course asks for it)
    if (road.bankLift) {
      for (let k = 0; k < N; k++) this.P[k].y += Math.abs(Math.sin(this.bank[k])) * this.wallD(k);
      for (let k = 0; k < N; k++) this.T[k].subVectors(this.P[mod(k + 1, N)], this.P[mod(k - 1, N)]).normalize();
    }
    for (let k = 0; k < N; k++) {
      const T = this.T[k];
      const rh = new THREE.Vector3(-T.z, 0, T.x).normalize();
      const b = this.bank[k];
      const R = rh.multiplyScalar(Math.cos(b)).add(new THREE.Vector3(0, -Math.sin(b), 0)).normalize();
      this.R.push(R);
      this.U.push(new THREE.Vector3().crossVectors(R, T).normalize());
    }
    this.racing = this.buildRacingLine();
    this._v = new THREE.Vector3();
  }

  wallD(k) { return this.HW[k] + this.curb + this.shoulder; }

  // AI racing line: inside of upcoming curves, smoothed
  buildRacingLine() {
    const N = this.N, out = new Array(N);
    const look = smooth(this.curv.map((_, k) => this.curv[mod(k + 6, N)]), 10);
    for (let k = 0; k < N; k++) out[k] = clamp(look[k] * 140, -1, 1) * this.HW[k] * 0.55;
    return smooth(out, 8);
  }

  // locate(pos, hint, out): nearest frame. hint = previous sample index (local search) or -1 (global)
  locate(pos, hint, out = {}) {
    const N = this.N, P = this.P;
    let best = 0, bd = Infinity;
    if (hint == null || hint < 0) {
      for (let i = 0; i < N; i++) {
        const p = P[i];
        const d2 = (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 + ((pos.y - p.y) * 1.5) ** 2;
        if (d2 < bd) { bd = d2; best = i; }
      }
    } else {
      for (let o = -12; o <= 12; o++) {
        const i = mod(hint + o, N), p = P[i];
        const d2 = (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 + ((pos.y - p.y) * 1.5) ** 2;
        if (d2 < bd) { bd = d2; best = i; }
      }
    }
    let i = best;
    let T = this.T[i];
    let s = (pos.x - P[i].x) * T.x + (pos.z - P[i].z) * T.z;
    if (s < 0) { i = mod(i - 1, N); T = this.T[i]; s = (pos.x - P[i].x) * T.x + (pos.z - P[i].z) * T.z; }
    const j = mod(i + 1, N);
    const segH = Math.hypot(P[j].x - P[i].x, P[j].z - P[i].z) || this.step;
    const f = clamp(s / segH, 0, 1);
    const Pi = P[i], Pj = P[j], Ri = this.R[i], Rj = this.R[j];
    const px = Pi.x + (Pj.x - Pi.x) * f, py = Pi.y + (Pj.y - Pi.y) * f, pz = Pi.z + (Pj.z - Pi.z) * f;
    const rx = Ri.x + (Rj.x - Ri.x) * f, ry = Ri.y + (Rj.y - Ri.y) * f, rz = Ri.z + (Rj.z - Ri.z) * f;
    const rl = Math.hypot(rx, ry, rz);
    const rxn = rx / rl, ryn = ry / rl, rzn = rz / rl;
    const rh2 = rxn * rxn + rzn * rzn;
    const d = ((pos.x - px) * rxn + (pos.z - pz) * rzn) / rh2;
    out.i = i; out.f = f; out.prog = i + f; out.d = d;
    out.y = py + ryn * d;
    out.hw = this.HW[i] + (this.HW[j] - this.HW[i]) * f;
    out.wall = out.hw + this.curb + this.shoulder;
    out.rx = rxn / Math.sqrt(rh2); out.rz = rzn / Math.sqrt(rh2); // horizontal unit right
    out.tx = T.x; out.tz = T.z; out.ty = T.y;
    out.ux = this.U[i].x; out.uy = this.U[i].y; out.uz = this.U[i].z;
    out.heading = Math.atan2(T.x, T.z);
    return out;
  }

  // point on the surface at progress p (sample units, fractional) and lateral offset d
  pointAt(p, d = 0, out = new THREE.Vector3()) {
    const N = this.N;
    const i = mod(Math.floor(p), N), j = mod(i + 1, N), f = p - Math.floor(p);
    const Pi = this.P[i], Pj = this.P[j], Ri = this.R[i], Rj = this.R[j];
    out.set(Pi.x + (Pj.x - Pi.x) * f, Pi.y + (Pj.y - Pi.y) * f, Pi.z + (Pj.z - Pi.z) * f);
    out.x += (Ri.x + (Rj.x - Ri.x) * f) * d;
    out.y += (Ri.y + (Rj.y - Ri.y) * f) * d;
    out.z += (Ri.z + (Rj.z - Ri.z) * f) * d;
    return out;
  }

  headingAt(p) { const T = this.T[mod(Math.round(p), this.N)]; return Math.atan2(T.x, T.z); }

  // object placed on the road surface, facing along the track (local +z = forward)
  placeOn(obj, p, d = 0, lift = 0) {
    const k = mod(Math.round(p), this.N);
    this.pointAt(p, d, obj.position);
    const U = this.U[k], T = this.T[k], R = this.R[k];
    obj.position.addScaledVector(U, lift);
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().copy(R).negate(), U, T);
    obj.quaternion.setFromRotationMatrix(m);
    return obj;
  }

  // nearest horizontal distance from (x, z) to the centre line (global scan; for scenery placement)
  distanceToCenter(x, z, yHint = null) {
    let bd = Infinity;
    for (let i = 0; i < this.N; i++) {
      const p = this.P[i];
      if (yHint !== null && Math.abs(p.y - yHint) > 30) continue;
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d2 < bd) bd = d2;
    }
    return Math.sqrt(bd);
  }

  // is (x,z) clear of every road strip by margin (counted from the outer wall)
  clearOfRoad(x, z, margin = 2) {
    const lim = this.halfWidth * 1.3 + this.curb + this.shoulder + margin;
    return this.distanceToCenter(x, z) > lim;
  }

  bounds() {
    const b = new THREE.Box3();
    for (const p of this.P) b.expandByPoint(p);
    return b;
  }

  // ----------------------------------------------------------------------------------------------
  // meshes
  // strip(dA(k), dB(k), hA, hB): a ribbon between two lateral offsets (functions of sample k) at heights
  // above the surface (world up). u runs 0→1 across, v = distance / vScale.
  strip(dA, dB, hA = 0, hB = 0, vScale = 10, { flipNormal = false, skip = null } = {}) {
    const N = this.N;
    const pos = new Float32Array((N + 1) * 2 * 3), uv = new Float32Array((N + 1) * 2 * 2);
    const v = this._v;
    for (let k = 0; k <= N; k++) {
      const kk = k % N;
      const P = this.P[kk], R = this.R[kk];
      const a = dA(kk), b = dB(kk);
      v.copy(P).addScaledVector(R, a).addScaledVector(UP, hA);
      pos.set([v.x, v.y, v.z], k * 6);
      v.copy(P).addScaledVector(R, b).addScaledVector(UP, hB);
      pos.set([v.x, v.y, v.z], k * 6 + 3);
      const vv = (k * this.step) / vScale;
      uv.set([0, vv, 1, vv], k * 4);
    }
    const idx = [];
    for (let k = 0; k < N; k++) {
      if (skip && skip(k)) continue;
      const a = k * 2, b = k * 2 + 1, c = k * 2 + 2, d = k * 2 + 3;
      // (a,b,c): with dA < dB the face points up
      if (!flipNormal) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // builds the road. style comes from the course definition (def.road); what it can say is listed in road/looks.js
  buildMeshes(style, { quality = 'high' } = {}) {
    this.group = buildRoad(this, style, { quality });
    return this.group;
  }

  // thinner shaders and earlier level-of-detail switches when the game lowers its picture quality
  setQuality(q) { this.group?.userData.setQuality(q); }
}

function smooth(arr, r) {
  const N = arr.length, out = new Array(N);
  for (let k = 0; k < N; k++) {
    let s = 0;
    for (let o = -r; o <= r; o++) s += arr[mod(k + o, N)];
    out[k] = s / (2 * r + 1);
  }
  return out;
}
