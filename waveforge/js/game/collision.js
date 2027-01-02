// js/game/collision.js — swept contact tests between weapon colliders and the things on the track (pure).
// Scalar math only, no allocation: results are written into a caller-owned `out` object
// ({ s, x, y, z, h, radial, nz, f, cz, df } — make one with makeContactOut()).
//
// A weapon collider is a WeaponState of js/game/kinematics.js. Its shape depends on `kind`:
//   slash  capsule around the segment base → tip          smash / punch  sphere at tip
//   guard  thin disc at tip with unit `normal`            shot           no body (the beam is tested separately)
// Every state also holds the pose of the previous frame; `f` (0..1) interpolates previous → current.
// Targets are spheres (sweepWeaponSphere) or, for slash notes drawn as cubes, boxes turned about Z (sweepWeaponBox).

/** Largest relative movement (m) between a weapon and a note per sub-step of a sweep. */
export const SUBSTEP = 0.04;
/** Upper limit of sub-steps per weapon / note / frame. */
export const MAX_SUBSTEPS = 24;
/** Half thickness (m) of the shield disc. */
export const DISC_HALF_THICKNESS = 0.015;

/** A fresh result object for the functions of this file. */
export function makeContactOut() {
  return { s: 0, x: 0, y: 0, z: 0, h: 0, radial: 0, nz: 0, f: 0, cz: 0, df: 0 };
}

/**
 * Closest point on the segment A → B to the point P. Writes out.s (0..1 along the segment) and out.x / y / z.
 * @returns {number} the distance
 */
export function closestOnSegment(ax, ay, az, bx, by, bz, px, py, pz, out) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const l2 = dx * dx + dy * dy + dz * dz;
  let s = l2 > 1e-12 ? ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2 : 0;
  s = s < 0 ? 0 : s > 1 ? 1 : s;
  const x = ax + dx * s, y = ay + dy * s, z = az + dz * s;
  out.s = s; out.x = x; out.y = y; out.z = z;
  const ex = px - x, ey = py - y, ez = pz - z;
  return Math.sqrt(ex * ex + ey * ey + ez * ez);
}

/**
 * Distance from the point P to a flat disc (centre C, unit normal N, radius r). Writes the closest point (out.x / y / z),
 * out.h (signed height of P above the face) and out.radial (distance of P from the disc's axis).
 * @returns {number} the distance
 */
export function distToDisc(cx, cy, cz, nx, ny, nz, r, px, py, pz, out) {
  const ex = px - cx, ey = py - cy, ez = pz - cz;
  const h = ex * nx + ey * ny + ez * nz;
  const rx = ex - h * nx, ry = ey - h * ny, rz = ez - h * nz;
  const rad = Math.sqrt(rx * rx + ry * ry + rz * rz);
  out.h = h; out.radial = rad;
  if (rad <= r) { out.x = cx + rx; out.y = cy + ry; out.z = cz + rz; return Math.abs(h); }
  const k = r / rad;
  out.x = cx + rx * k; out.y = cy + ry * k; out.z = cz + rz * k;
  const e = rad - r;
  return Math.sqrt(h * h + e * e);
}

/**
 * Gap (m) between the point P and the surface of a weapon collider at fraction f of the frame (0 = previous pose,
 * 1 = current pose). Negative inside. Writes the closest point of the collider's core (blade axis / sphere centre /
 * disc) to out.x / y / z, out.s (blade parameter), and for discs out.h, out.radial, out.nz (z of the unit normal).
 * @param {object} w WeaponState
 * @param {number} f 0..1
 * @returns {number}
 */
export function weaponGap(w, f, px, py, pz, out) {
  const g = 1 - f;
  const t = w.tip, pt = w.prevTip;
  const tx = pt.x * g + t.x * f, ty = pt.y * g + t.y * f, tz = pt.z * g + t.z * f;
  switch (w.kind) {
    case 'slash': {
      const b = w.base, pb = w.prevBase;
      return closestOnSegment(pb.x * g + b.x * f, pb.y * g + b.y * f, pb.z * g + b.z * f, tx, ty, tz, px, py, pz, out) - w.radius;
    }
    case 'smash':
    case 'punch': {
      const ex = px - tx, ey = py - ty, ez = pz - tz;
      out.s = 1; out.x = tx; out.y = ty; out.z = tz;
      return Math.sqrt(ex * ex + ey * ey + ez * ez) - w.radius;
    }
    case 'guard': {
      const n = w.normal, pn = w.prevNormal;
      let nx = pn.x * g + n.x * f, ny = pn.y * g + n.y * f, nz = pn.z * g + n.z * f;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (l > 1e-9) { nx /= l; ny /= l; nz /= l; } else { nx = n.x; ny = n.y; nz = n.z; }
      out.s = 1; out.nz = nz;
      return distToDisc(tx, ty, tz, nx, ny, nz, w.radius, px, py, pz, out) - DISC_HALF_THICKNESS;
    }
    default:
      return Infinity;
  }
}

/**
 * Signed distance (m) from the point P (in the frame of a box centred at the origin) to the box of half extent H
 * (negative inside: minus the depth below the nearest face). H = 0: the distance to the origin.
 */
export function sdBox(px, py, pz, H) {
  const qx = (px < 0 ? -px : px) - H, qy = (py < 0 ? -py : py) - H, qz = (pz < 0 ? -pz : pz) - H;
  const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, oz = qz > 0 ? qz : 0;
  const m = qx > qy ? (qx > qz ? qx : qz) : (qy > qz ? qy : qz);
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + (m < 0 ? m : 0);
}

/** Golden-section steps over a blade (convex distance along it): 0.618^26 ≈ 4e-6 of its length. */
const GOLDEN_STEPS = 26;
const GOLD = (Math.sqrt(5) - 1) / 2;

/**
 * Gap (m) between the surface of a weapon collider at fraction f of the frame and a box of half extent H centred at
 * (cx, cy, cz) and turned about Z by the angle whose cosine / sine are ca / sa. Negative when they overlap (for the
 * blade: minus the deepest penetration of its axis). Writes the point of the collider's core closest to the box
 * (out.x / y / z, out.s along the blade) like weaponGap(); for discs out.h, out.radial, out.nz.
 * @returns {number}
 */
export function weaponBoxGap(w, f, cx, cy, cz, H, ca, sa, out) {
  const g = 1 - f;
  const t = w.tip, pt = w.prevTip;
  const tx = pt.x * g + t.x * f, ty = pt.y * g + t.y * f, tz = pt.z * g + t.z * f;
  switch (w.kind) {
    case 'slash': {
      const b = w.base, pb = w.prevBase;
      const bx = pb.x * g + b.x * f, by = pb.y * g + b.y * f, bz = pb.z * g + b.z * f;
      // the blade axis in the frame of the box: a(s) = A + D s
      let dx = bx - cx, dy = by - cy;
      const ax = ca * dx + sa * dy, ay = ca * dy - sa * dx, az = bz - cz;
      dx = tx - cx; dy = ty - cy;
      const Dx = ca * dx + sa * dy - ax, Dy = ca * dy - sa * dx - ay, Dz = tz - cz - az;
      // the signed distance to a convex set is convex along a line: golden-section search for its minimum
      let lo = 0, hi = 1;
      let s1 = hi - GOLD, s2 = lo + GOLD;
      let d1 = sdBox(ax + Dx * s1, ay + Dy * s1, az + Dz * s1, H), d2 = sdBox(ax + Dx * s2, ay + Dy * s2, az + Dz * s2, H);
      for (let k = 0; k < GOLDEN_STEPS; k++) {
        if (d1 <= d2) { hi = s2; s2 = s1; d2 = d1; s1 = hi - GOLD * (hi - lo); d1 = sdBox(ax + Dx * s1, ay + Dy * s1, az + Dz * s1, H); }
        else { lo = s1; s1 = s2; d1 = d2; s2 = lo + GOLD * (hi - lo); d2 = sdBox(ax + Dx * s2, ay + Dy * s2, az + Dz * s2, H); }
      }
      let s = d1 <= d2 ? s1 : s2, d = d1 <= d2 ? d1 : d2;
      const e0 = sdBox(ax, ay, az, H), e1 = sdBox(ax + Dx, ay + Dy, az + Dz, H);  // the ends themselves
      if (e0 < d) { s = 0; d = e0; }
      if (e1 < d) { s = 1; d = e1; }
      out.s = s; out.x = bx + (tx - bx) * s; out.y = by + (ty - by) * s; out.z = bz + (tz - bz) * s;
      return d - w.radius;
    }
    case 'smash':
    case 'punch': {
      const dx = tx - cx, dy = ty - cy;
      out.s = 1; out.x = tx; out.y = ty; out.z = tz;
      return sdBox(ca * dx + sa * dy, ca * dy - sa * dx, tz - cz, H) - w.radius;
    }
    case 'guard': {
      const n = w.normal, pn = w.prevNormal;
      let nx = pn.x * g + n.x * f, ny = pn.y * g + n.y * f, nz = pn.z * g + n.z * f;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (l > 1e-9) { nx /= l; ny /= l; nz /= l; } else { nx = n.x; ny = n.y; nz = n.z; }
      out.s = 1; out.nz = nz;
      // closest points of two convex sets by alternating projections, starting from the box centre
      let qx = cx, qy = cy, qz = cz, d = 0;
      for (let k = 0; k < 4; k++) {
        distToDisc(tx, ty, tz, nx, ny, nz, w.radius, qx, qy, qz, out);
        const dx = out.x - cx, dy = out.y - cy;
        const lx = ca * dx + sa * dy, ly = ca * dy - sa * dx, lz = out.z - cz;
        d = sdBox(lx, ly, lz, H);
        const bx = lx < -H ? -H : lx > H ? H : lx, by = ly < -H ? -H : ly > H ? H : ly;
        qx = cx + ca * bx - sa * by; qy = cy + sa * bx + ca * by; qz = cz + (lz < -H ? -H : lz > H ? H : lz);
      }
      return d - DISC_HALF_THICKNESS;
    }
    default:
      return Infinity;
  }
}

/**
 * First contact, within one frame, of a weapon collider with a sphere that flies along +Z at fixed x / y.
 * The weapon is interpolated between its previous and current pose and the sphere between z0 and z1 while the frame
 * fraction runs from f0 to f1; both move at most SUBSTEP relative to each other per sub-step (at most MAX_SUBSTEPS).
 * On a contact: out.f (frame fraction, linearly refined between the last free and the first touching sub-step),
 * out.cz (z of the sphere centre then), out.df (size of a sub-step as a frame fraction) and the fields of weaponGap().
 * @param {object} w WeaponState (kind slash / smash / punch / guard)
 * @param {number} R radius of the sphere
 * @returns {boolean}
 */
export function sweepWeaponSphere(w, x, y, z0, z1, R, f0, f1, out) {
  return sweep(w, x, y, z0, z1, R, -1, 1, 0, f0, f1, out);
}

/**
 * The same for a box of half extent H turned about Z by `angle` (rad) that flies along +Z at fixed x / y — a slash
 * note drawn as a cube (constants CUBE, cubeAngle()). Sub-steps, refinement and out fields as sweepWeaponSphere().
 * @returns {boolean}
 */
export function sweepWeaponBox(w, x, y, z0, z1, H, angle, f0, f1, out) {
  return sweep(w, x, y, z0, z1, 0, H, Math.cos(angle), Math.sin(angle), f0, f1, out);
}

/** Shared sweep: a sphere of radius R when H < 0, else a box (half extent H, turned by ca / sa about Z). */
function sweep(w, x, y, z0, z1, R, H, ca, sa, f0, f1, out) {
  const b = w.base, t = w.tip, pb = w.prevBase, pt = w.prevTip;
  // broad phase: the note never leaves its lane line
  const pad = (H < 0 ? R : H * 1.4143) + w.radius + 0.03;
  let lo = b.x, hi = b.x;
  if (t.x < lo) lo = t.x; else if (t.x > hi) hi = t.x;
  if (pb.x < lo) lo = pb.x; else if (pb.x > hi) hi = pb.x;
  if (pt.x < lo) lo = pt.x; else if (pt.x > hi) hi = pt.x;
  if (x < lo - pad || x > hi + pad) return false;
  lo = b.y; hi = b.y;
  if (t.y < lo) lo = t.y; else if (t.y > hi) hi = t.y;
  if (pb.y < lo) lo = pb.y; else if (pb.y > hi) hi = pb.y;
  if (pt.y < lo) lo = pt.y; else if (pt.y > hi) hi = pt.y;
  if (y < lo - pad || y > hi + pad) return false;
  lo = b.z; hi = b.z;
  if (t.z < lo) lo = t.z; else if (t.z > hi) hi = t.z;
  if (pb.z < lo) lo = pb.z; else if (pb.z > hi) hi = pb.z;
  if (pt.z < lo) lo = pt.z; else if (pt.z > hi) hi = pt.z;
  if ((z0 > z1 ? z0 : z1) < lo - pad || (z0 < z1 ? z0 : z1) > hi + pad) return false;

  const span = f1 - f0;
  let ex = t.x - pt.x, ey = t.y - pt.y, ez = t.z - pt.z;
  let wm = Math.sqrt(ex * ex + ey * ey + ez * ez);
  ex = b.x - pb.x; ey = b.y - pb.y; ez = b.z - pb.z;
  const wb = Math.sqrt(ex * ex + ey * ey + ez * ez);
  if (wb > wm) wm = wb;
  let n = Math.ceil((Math.abs(z1 - z0) + wm * span) / SUBSTEP);
  n = n < 1 ? 1 : n > MAX_SUBSTEPS ? MAX_SUBSTEPS : n;
  let prevGap = Infinity, prevF = f0;
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    const f = f0 + span * u;
    const z = z0 + (z1 - z0) * u;
    const gap = H < 0 ? weaponGap(w, f, x, y, z, out) - R : weaponBoxGap(w, f, x, y, z, H, ca, sa, out);
    if (gap <= 0) {
      let fc = f, zc = z;
      if (k > 0 && prevGap > 0 && prevGap < Infinity) {
        fc = prevF + (f - prevF) * (prevGap / (prevGap - gap));
        zc = z0 + (z1 - z0) * (span > 0 ? (fc - f0) / span : 1);
        if (H < 0) weaponGap(w, fc, x, y, zc, out); else weaponBoxGap(w, fc, x, y, zc, H, ca, sa, out);
      }
      out.f = fc; out.cz = zc; out.df = span / n;
      return true;
    }
    prevGap = gap; prevF = f;
  }
  return false;
}

/**
 * Angle (rad) between a ray (origin O, unit direction D) and the direction from O to the point P. π when P is at O.
 * @returns {number}
 */
export function rayAngle(ox, oy, oz, dx, dy, dz, px, py, pz) {
  const ex = px - ox, ey = py - oy, ez = pz - oz;
  const l = Math.sqrt(ex * ex + ey * ey + ez * ez);
  if (l < 1e-9) return Math.PI;
  let c = (ex * dx + ey * dy + ez * dz) / l;
  c = c < -1 ? -1 : c > 1 ? 1 : c;
  return Math.acos(c);
}

/**
 * Does a sphere overlap an axis-aligned box?
 * @param {{x:number,y:number,z:number}} c centre
 * @param {number} r radius
 * @param {{min:{x:number,y:number,z:number}, max:{x:number,y:number,z:number}}} box
 * @returns {boolean}
 */
export function sphereInBox(c, r, box) {
  const a = box.min, b = box.max;
  const dx = c.x < a.x ? a.x - c.x : c.x > b.x ? c.x - b.x : 0;
  const dy = c.y < a.y ? a.y - c.y : c.y > b.y ? c.y - b.y : 0;
  const dz = c.z < a.z ? a.z - c.z : c.z > b.z ? c.z - b.z : 0;
  return dx * dx + dy * dy + dz * dz <= r * r;
}
