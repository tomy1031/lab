// js/guide.js — ゆっくり案内: a slow ride on the carpet past an area's famous spots. It only ever moves you (your
// view is never turned in VR), it eases into everything, and any press gives you the controls back.
//
// The route passes beside each spot, not over it. Its speed follows how far the nearest spot is — unhurried
// next to one, quicker where there is nothing to see — and never asks for a hard turn or a hard brake.
import * as THREE from 'three';
import { clamp, lerp } from './geo.js';

const STEP = 40; // m between the points of the route
const ACC = 3; // m/s², speeding up and slowing down
const SIDE = 3.2; // m/s², in a bend or over a hump
const STEEP = 0.6; // the steepest climb
const AHEAD = 3200; // m of the way that is checked for ridges and roofs
const SPEED = { slow: 0.7, normal: 1, fast: 1.35 };

// the shortest pleasant order: from where you start, without doubling back; a long climb counts too
export function order(from, dir, list) {
  const high = (s) => (s.spot ? (s.g ?? 0) + above(s.spot) : s.y || 0);
  let best = null, bc = Infinity;
  const go = (p, ax, az, c, out, rest) => {
    if (c >= bc) return;
    if (!rest.length) { best = out; bc = c; return; }
    // the nearest first: a good answer early cuts the search short
    const next = rest.map((s) => {
      const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 1, up = Math.abs(high(s) - high(p));
      // (and one too steep to fly costs the detour)
      return { s, ux: dx / d, uz: dz / d, c: Math.hypot(d, 2.6 * up) + 3 * Math.max(0, (up * 1.3) / STEEP - d) + 700 * (1 - (ax * dx + az * dz) / d) };
    }).sort((q, w) => q.c - w.c);
    for (const n of next.slice(0, rest.length > 7 ? 3 : 6)) go(n.s, n.ux, n.uz, c + n.c, [...out, n.s], rest.filter((q) => q !== n.s));
  };
  go(from, dir.x, dir.z, 0, [], list);
  return best;
}

// how far beside a spot to pass, and how high above its ground
export const beside = (s) => clamp(Math.max(s.see * 0.5, s.top * 0.85), 170, 1000);
export const above = (s) => Math.max(95, beside(s) * 0.55, s.top * 0.62);

// a smooth curve through evenly spaced values
function along(a, i, u) {
  const n = a.length - 1, p1 = a[i], p2 = a[Math.min(n, i + 1)], p0 = i ? a[i - 1] : 2 * p1 - p2, p3 = i + 2 <= n ? a[i + 2] : 2 * p2 - p1;
  return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0)));
}

// even spacing along a line of points
function evenly(X, Z) {
  const x = [X[0]], z = [Z[0]];
  let left = STEP;
  for (let i = 1; i < X.length; i++) {
    let ax = X[i - 1], az = Z[i - 1], d = Math.hypot(X[i] - ax, Z[i] - az);
    while (d >= left) { const k = left / d; ax += (X[i] - ax) * k; az += (Z[i] - az) * k; x.push(ax); z.push(az); d -= left; left = STEP; }
    left -= d;
  }
  return [x, z];
}
// rounds off corners (the ends stay)
function soften(a, passes) {
  for (let p = 0; p < passes; p++) {
    let was = a[0];
    for (let i = 1; i < a.length - 1; i++) { const c = a[i]; a[i] = (was + 2 * c + a[i + 1]) / 4; was = c; }
  }
}

// the way over the map. from: { x, z } where you are; dir: the way you face; items: the spots { x, z, spot }
export function makeRoute(from, dir, items) {
  const list = order(from, dir, items);
  // the points beside the spots
  const P = [new THREE.Vector3(from.x, 0, from.z)];
  list.forEach((it, i) => {
    const a = P[P.length - 1], b = list[i + 1] || { x: it.x * 2 - a.x, z: it.z * 2 - a.z };
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1, d = beside(it.spot);
    const side = [1, -1].map((s) => new THREE.Vector3(it.x - (tz / l) * d * s, 0, it.z + (tx / l) * d * s));
    const len = (q) => Math.hypot(q.x - a.x, q.z - a.z) + Math.hypot(b.x - q.x, b.z - q.z);
    P.push(len(side[0]) <= len(side[1]) ? side[0] : side[1]);
  });
  // go on a little past the last one
  const e = P[P.length - 1], f = P[P.length - 2], el = Math.hypot(e.x - f.x, e.z - f.z) || 1, more = beside(list[list.length - 1].spot) * 0.9;
  P.push(new THREE.Vector3(e.x + ((e.x - f.x) / el) * more, 0, e.z + ((e.z - f.z) / el) * more));
  const raw = new THREE.CatmullRomCurve3(P, false, 'centripetal').getPoints(P.length * 60);
  let [x, z] = evenly(raw.map((p) => p.x), raw.map((p) => p.z));
  soften(x, 36); soften(z, 36);
  [x, z] = evenly(x, z);
  const n = x.length;
  // where along it each spot is closest
  const at = list.map((it) => { let b = 0, bd = Infinity; for (let i = 0; i < n; i++) { const d = Math.hypot(x[i] - it.x, z[i] - it.z); if (d < bd) { bd = d; b = i; } } return b; });
  return { list, x, z, at, n, length: (n - 1) * STEP };
}

// its height and speed, once the ground under it is known: floor(x, z) = ground and roofs
export function shapeRoute(r, y0, floor, speed = 1) {
  const { n, x, z, at, list } = r, y = new Array(n), need = new Float32Array(n), v = new Float32Array(n);
  const level = (k) => (list[k].g ?? 0) + above(list[k].spot);
  // over the ground beside each spot, higher on the long ways between
  let a = 0, ya = y0, k = 0;
  for (let i = 0; i < n; i++) {
    while (k < at.length && i > at[k]) { a = at[k]; ya = level(k); k++; }
    const b = k < at.length ? at[k] : n - 1, yb = k < at.length ? level(k) : ya, u = clamp((i - a) / Math.max(1, b - a), 0, 1);
    need[i] = floor(x[i], z[i]) + 75;
    y[i] = i ? Math.max(need[i], lerp(ya, yb, u * u * (3 - 2 * u)) + Math.min(650, (b - a) * STEP * 0.07) * Math.sin(Math.PI * u) ** 2) : y0;
  }
  // ridges are climbed in good time, and what the smoothing shaved off a ridge is put back
  for (let i = n - 2; i > 0; i--) y[i] = Math.max(y[i], y[i + 1] - STEEP * STEP);
  for (let i = 1; i < n; i++) y[i] = Math.max(y[i], y[i - 1] - STEEP * STEP);
  soften(y, 60);
  for (let again = 0; again < 3; again++) {
    const miss = y.map((q, i) => Math.max(0, need[i] - q)), wide = miss.map((_, i) => { let m = 0; for (let j = Math.max(0, i - 9); j <= Math.min(n - 1, i + 9); j++) m = Math.max(m, miss[j]); return i && i < n - 1 ? m : 0; });
    soften(wide, 24);
    for (let i = 1; i < n; i++) y[i] += wide[i];
  }
  // unhurried beside a spot, quicker where there is nothing to see, slower in bends and on climbs
  for (let i = 0; i < n; i++) {
    let d = Infinity;
    for (const it of list) d = Math.min(d, Math.hypot(x[i] - it.x, z[i] - it.z));
    v[i] = clamp(d * 0.13, 26, 260) * speed;
    if (!i || i === n - 1) continue;
    const bend = Math.hypot(x[i + 1] - 2 * x[i] + x[i - 1], z[i + 1] - 2 * z[i] + z[i - 1]) / STEP ** 2, hump = Math.abs(y[i + 1] - 2 * y[i] + y[i - 1]) / STEP ** 2, slope = Math.abs(y[i + 1] - y[i - 1]) / (2 * STEP);
    v[i] = Math.min(v[i], Math.max(10, Math.sqrt(SIDE / Math.max(bend, hump, 1e-6))), Math.max(16, 34 / Math.max(slope, 1e-3)));
  }
  v[0] = 2; v[n - 1] = 0;
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * ACC * STEP));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * ACC * STEP));
  let time = 0;
  for (let i = 1; i < n; i++) time += STEP / Math.max(1, (v[i] + v[i - 1]) / 2);
  return Object.assign(r, { y, v, time, top: new Float32Array(n).fill(NaN) });
}

export class Guide {
  constructor(app) {
    this.app = app;
    this.on = false;
    this.state = ''; // wait (for the ground to load) | fly | end
    this.route = null;
  }
  get spot() { return this.on && this.route && this.k < this.route.list.length ? this.route.list[this.k] : null; }

  // the ones it visits: this place's own, unless too far for an easy ride
  get list() {
    const own = this.app.sights.own, near = own.filter((it) => Math.hypot(it.x, it.z) < 26000);
    return near.length ? near : own;
  }

  start() {
    const app = this.app;
    if (!app.sights.items.length) return false;
    this.on = true;
    this.state = 'wait';
    this.route = null;
    this.k = 0;
    this.t = 0;
    this.free = 0; this.turn = 0; this.ly = app.sin.yaw; this.lp = app.sin.pitch;
    app.props.set('carpet', app.renderer.xr.isPresenting ? app.xin.head.clone() : new THREE.Vector3(0, 1.6, 0));
    return true;
  }

  // on a screen only: the view drifts toward the next spot, until you look around yourself
  face(dt, sin, base, cam) {
    if (Math.abs(sin.yaw - this.ly) + Math.abs(sin.pitch - this.lp) > 1e-4) { this.free = 5; this.turn = 0; }
    this.free -= dt;
    const it = this.spot;
    if (it && !(this.free > 0)) {
      const want = -it.az - base - sin.yaw, d = Math.atan2(Math.sin(want), Math.cos(want));
      this.turn += (clamp(d * 0.5, -0.3, 0.3) - this.turn) * (1 - Math.exp(-dt * 1.5));
      sin.yaw += this.turn * dt;
      const pitch = clamp(Math.atan2(it.base + it.spot.top * 0.6 - cam.y, it.hd) + 0.06, -0.6, 0.12);
      sin.pitch += (pitch - sin.pitch) * (1 - Math.exp(-dt * 0.45));
    }
    this.ly = sin.yaw; this.lp = sin.pitch;
  }

  // give the controls back
  stop() {
    if (!this.on) return;
    this.on = false;
    this.app.sights.target = null;
    this.app.resetMode();
  }

  // plan the way, load the ground under it, then shape its height. → true when ready to go
  plan() {
    const app = this.app, p = app.rig.position, h = -app.world.spawnAt.head, te = app.world.terrain;
    if (!this.route) {
      this.route = makeRoute(p, { x: -Math.sin(h), z: -Math.cos(h) }, this.list);
      this.tries = 0;
    }
    const r = this.route;
    let coarse = 0;
    for (let i = 0; i < r.n; i += 20) { if (this.tries % 30 === 0) te.keepHeight(r.x[i], r.z[i]); if (te.heightAt(r.x[i], r.z[i]).z < 11) coarse++; }
    if (coarse && this.tries++ < 60) return false;
    shapeRoute(r, p.y, (x, z) => this.floorAt(x, z), SPEED[app.settings.speed] || 1);
    Object.assign(this, { i: 0, d: 0, v: 0, off: 0, offV: 0, k: 0, scan: 0, ray: 0, roof: 0, tell: false, state: 'fly' });
    return true;
  }
  // the ground, or the roofs of the open-data buildings near there
  floorAt(x, z) {
    const w = this.app.world;
    return w.terrain.heightAt(x, z).h + (!w.google && w.buildings ? w.buildings.roofAt(x, z, 70) : 0);
  }

  // what has turned up on the way since it was planned (finer ground, buildings, Google's rooftops): a few points a
  // frame. → how much higher to fly
  look() {
    const r = this.route, w = this.app.world, last = Math.min(r.n - 1, this.i + Math.ceil(AHEAD / STEP));
    for (let q = 0; q < 6; q++) {
      this.scan = this.scan < this.i || this.scan >= last ? this.i : this.scan + 1;
      const was = r.top[this.scan], h = this.floorAt(r.x[this.scan], r.z[this.scan]);
      r.top[this.scan] = w.google && was === was ? Math.max(h, was) : h;
    }
    // Google's rooftops, seen from above: one point every few frames (a ray through the tiles is not cheap)
    if (w.google && (this.ray = (this.ray + 1) % 3) === 0) {
      this.roof = this.roof < this.i || this.roof >= last ? this.i : this.roof + 1;
      const q = this.roof, y = this.app.g3d.surfaceAt(r.x[q], r.z[q], r.y[q] + 1500);
      if (y != null) for (let j = Math.max(0, q - 1); j <= Math.min(r.n - 1, q + 1); j++) r.top[j] = r.top[j] === r.top[j] ? Math.max(r.top[j], y) : y;
    }
    let up = 0;
    for (let q = this.i; q <= last; q++) if (r.top[q] === r.top[q]) up = Math.max(up, r.top[q] + 55 - r.y[q] - 0.25 * Math.max(0, q * STEP - this.d));
    return up;
  }

  update(dt) {
    const app = this.app, f = app.flight, p = app.rig.position, w = app.world;
    this.t += dt;
    if (this.state === 'wait') {
      f.vel.set(0, 0, 0);
      f.move(dt);
      if (!(w.spawned && this.t > 1 && this.list.every((it) => it.g != null) && this.plan())) return;
    }
    const r = this.route, up = this.look();
    if (this.state === 'fly') {
      const j = Math.min(r.n - 1, this.i + 1), v = lerp(r.v[this.i], r.v[j], clamp(this.d / STEP - this.i, 0, 1));
      this.v += clamp(v - this.v, -ACC * 1.6 * dt, ACC * dt);
      this.d = Math.min(r.length, this.d + Math.max(this.v, 0.8) * dt);
      this.i = Math.min(r.n - 2, Math.floor(this.d / STEP));
      while (this.k < r.list.length && this.i > r.at[this.k] + Math.ceil((this.v * 5) / STEP)) { this.k++; this.tell = true; }
      if (this.tell && this.spot && app.guideNext(this.spot)) this.tell = false;
      if (this.d >= r.length - 0.5) { this.state = 'end'; this.v = 0; app.guideEnd(); }
    }
    const u = clamp(this.d / STEP - this.i, 0, 1);
    this.offV += clamp((up - this.off) * 0.2 - this.offV * 0.9, -4, 5) * dt; // a soft spring, never a jolt
    this.off += this.offV * dt;
    f.vel.set(along(r.x, this.i, u) - p.x, along(r.y, this.i, u) + this.off - p.y, along(r.z, this.i, u) - p.z).divideScalar(Math.max(dt, 1e-3));
    f.move(dt);
    app.sights.target = this.state === 'fly' ? this.spot : null;
  }
}
