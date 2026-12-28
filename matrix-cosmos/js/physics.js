// js/physics.js — the formulas behind the relativity scenes, with no 3D in them, so tools/physics.mjs can check them.
// Units are written at each function. "c" is a scene's own slow speed of light where it is a parameter.

export const gammaOf = (b) => 1 / Math.sqrt(Math.max(1e-12, 1 - b * b));
// push (rapidity) -> speed as a fraction of c. Pushes add up without limit; the speed never reaches 1.
export const betaOf = (eta) => Math.tanh(eta);
// how fast something with speed u (fraction of c, seen from the street) moves away from a runner with speed b
export const relativeSpeed = (u, b) => (u - b) / (1 - u * b);
// light from a source at angle th to the direction of motion (street frame): received / emitted frequency
export const dopplerOf = (b, cosTh) => gammaOf(b) * (1 + b * cosTh);
// where a point of the street appears to a runner: Lorentz transform of the event on the past light cone.
// rel = [across, up, along] from the eye, along = direction of motion. This is exact (delay + contraction + aberration).
export function apparent([x, y, z], b) {
  const r = Math.hypot(x, y, z);
  return [x, y, gammaOf(b) * (z + b * r)];
}

// one step of a run along a road. s: position on the road (light-years), T: street years, tau: runner's years, dtau in years
export function runStep(st, b, dtau) {
  const g = gammaOf(b);
  st.T += g * dtau;
  st.s += g * b * dtau;
  st.tau += dtau;
  return st;
}

// a light clock pushed sideways at speed v: how much of the light's speed is left for going up and down
export const tickRate = (v, c) => Math.sqrt(Math.max(0, 1 - (v * v) / (c * c)));

// ---- gravity (Schwarzschild), rs = horizon radius, same unit as r ----
export const stillClock = (r, rs) => Math.sqrt(Math.max(0, 1 - rs / r)); // rate of a clock held still at r
export const seenRate = (rClock, rEye, rs) => stillClock(rClock, rs) / Math.max(1e-6, stillClock(rEye, rs));
// a clock let go at r0: change of r and of its own time, per unit of far-away time
export function fallStep(r, r0, rs, c, dt) {
  const f = 1 - rs / r, f0 = 1 - rs / r0;
  const v = Math.sqrt(Math.max(0, (rs / r - rs / r0) / f0));
  return { dr: -c * f * Math.max(v, 1e-3) * dt, dtau: (f / Math.sqrt(f0)) * dt };
}

// river of space (Gullstrand–Painlevé): inflow speed as a fraction of c
export const riverSpeed = (r, rs) => Math.sqrt(rs / Math.max(1e-6, r));
// a ray of light on the river, in a plane: x,z position from the centre; px,pz direction (length free). Hamiltonian c|p| + v·p.
export function riverRay(q, rs, c, dt) {
  const step = (s) => {
    const r2 = Math.max(1e-4, s[0] * s[0] + s[1] * s[1]), r = Math.sqrt(r2);
    const p = Math.hypot(s[2], s[3]) || 1e-9;
    const k = c * Math.sqrt(rs) * Math.pow(r, -1.5), xp = s[0] * s[2] + s[1] * s[3];
    return [(c * s[2]) / p - k * s[0], (c * s[3]) / p - k * s[1], k * (s[2] - (1.5 * xp * s[0]) / r2), k * (s[3] - (1.5 * xp * s[1]) / r2)];
  };
  const a = step(q);
  const b = step(q.map((v, i) => v + a[i] * dt * 0.5));
  for (let i = 0; i < 4; i++) q[i] += b[i] * dt;
  return q;
}

// light passing a black hole: the ray leaves the eye at angle psi from the hole's centre, eye at distance ro.
// returns the direction it comes from far away, as an angle from the hole's centre (psi with no hole), or null if it fell in.
export function lensAngle(psi, ro, rs) {
  const b = (ro * Math.sin(psi)) / Math.sqrt(1 - rs / ro);
  let u = 1 / ro;
  const w2 = 1 / (b * b) - u * u * (1 - rs * u);
  let du = Math.sqrt(Math.max(0, w2)) * (psi < Math.PI / 2 ? 1 : -1);
  let phi = 0;
  const h = 0.02, acc = (x) => -x + 1.5 * rs * x * x;
  for (let i = 0; i < 2000; i++) {
    const k1u = du, k1v = acc(u), k2u = du + 0.5 * h * k1v, k2v = acc(u + 0.5 * h * k1u);
    const k3u = du + 0.5 * h * k2v, k3v = acc(u + 0.5 * h * k2u), k4u = du + h * k3v, k4v = acc(u + h * k3u);
    const nu = u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
    const nd = du + (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    if (nu <= 0) { phi += h * (u / (u - nu)); return Math.PI - phi; }
    if (nu * rs > 1) return null;
    u = nu; du = nd; phi += h;
  }
  return null;
}
// the edge of the hole's shadow, as an angle seen from ro
export function shadowAngle(ro, rs) {
  const bc = (Math.sqrt(27) / 2) * rs;
  const s = Math.min(1, (bc * Math.sqrt(1 - rs / ro)) / ro);
  return ro < 1.5 * rs ? Math.PI - Math.asin(s) : Math.asin(s);
}

// ---- turning space inside out ----
// inversion in a sphere (centre 0, radius R): far away <-> the centre
export const invert = (p, R) => { const k = (R * R) / (p[0] * p[0] + p[1] * p[1] + p[2] * p[2]); return p.map((v) => v * k); };
// the same thing reached smoothly: lift to a sphere in 4D, turn it by th in the (z, w) plane, project back.
// th = 0: nothing; th = PI: inversion (with near and far swapped)
export function turnInsideOut([x, y, z], R, th) {
  const X = x / R, Y = y / R, Z = z / R, n = X * X + Y * Y + Z * Z, k = 1 / (n + 1);
  const a = 2 * Z * k, w = (n - 1) * k, c = Math.cos(th), s = Math.sin(th);
  const a2 = c * a - s * w, w2 = s * a + c * w, d = 1 / Math.max(1e-9, 1 - w2);
  return [2 * X * k * d * R, 2 * Y * k * d * R, a2 * d * R];
}
