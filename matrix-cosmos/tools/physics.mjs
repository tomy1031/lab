// tools/physics.mjs — checks js/physics.js against known results
import * as P from '../js/physics.js';

let ok = true;
const near = (a, b, tol, msg) => { const good = Math.abs(a - b) <= tol; ok &&= good; console.log(`${good ? 'ok ' : 'BAD'} ${msg}: ${a.toPrecision(6)} (expected ${b.toPrecision(6)})`); };
const yes = (c, msg) => { ok &&= !!c; console.log(`${c ? 'ok ' : 'BAD'} ${msg}`); };

near(P.gammaOf(0.6), 1.25, 1e-12, 'gamma at 0.6c');
near(P.relativeSpeed(1, 0.9), 1, 1e-12, 'light leaves a runner at 0.9c still at c');
near(P.relativeSpeed(0.6, 0.6), 0, 1e-12, 'a ball at your own speed stands still beside you');
yes(P.betaOf(5) < 1 && P.betaOf(5) > 0.999, 'pushing five times harder still stays under c');
// a round trip of 25 light-years at 0.98c
const st = { T: 0, s: 0, tau: 0 };
while (st.s < 25) P.runStep(st, 0.98, 1e-3);
while (st.s > 0) P.runStep(st, -0.98, 1e-3);
near(st.T, 50 / 0.98, 0.05, 'street years for the round trip');
near(st.tau, 50 / 0.98 / P.gammaOf(0.98), 0.02, 'runner years for the round trip');
near(P.dopplerOf(0.98, 1) * P.dopplerOf(0.98, -1), 1, 1e-9, 'seen rate going out x seen rate coming back = 1');
// what is seen adds up to the same total: going out at rate 1/D for half the trip, coming back at D
near((st.tau / 2) * P.dopplerOf(0.98, -1) + (st.tau / 2) * P.dopplerOf(0.98, 1), st.T, 0.05, 'the years you SEE pass add up to the years that passed');
// apparent position: a point ahead looks further away by the Doppler factor, light-like distance kept
{
  const p = [1, 0.5, 8], q = P.apparent(p, 0.8), r = Math.hypot(...p);
  near(Math.hypot(...q), P.gammaOf(0.8) * (r + 0.8 * 8), 1e-9, 'apparent distance = gamma (r + beta z)');
  near(q[2] / Math.hypot(...q), (8 / r + 0.8) / (1 + (0.8 * 8) / r), 1e-9, 'aberration formula cos\' = (cos+b)/(1+b cos)');
}
near(P.tickRate(0.3, 0.5), 0.8, 1e-12, 'light clock at 0.6c ticks at 0.8');
near(P.tickRate(0.3, 0.5), 1 / P.gammaOf(0.6), 1e-12, 'light clock = 1/gamma');
// gravity: weak field, 1.6 m near the Earth: g h / c^2
{
  const rs = 8.870e-3, R = 6.371e6, h = 1.6;
  const d = 0.5 * rs * (1 / R - 1 / (R + h));
  near(d * 3.156e7 * 1e9, 5.5, 0.1, 'head to foot on the Earth, nanoseconds in a year');
}
near(P.seenRate(6.1, 7.6, 6), Math.sqrt((1 - 6 / 6.1) / (1 - 6 / 7.6)), 1e-12, 'a clock near the floor, seen from standing height');
{ // the falling clock never crosses, and its own time stops adding up
  let r = 7.2, tau = 0, last = 0;
  for (let i = 0; i < 60000; i++) { const s = P.fallStep(r, 7.2, 6, 6, 0.001); r += s.dr; tau += s.dtau; if (i === 30000) last = tau; }
  yes(r > 6 && r < 6.001, `a dropped clock hangs just above the horizon (${(r - 6).toExponential(1)} m)`);
  yes(tau - last < 1e-3, 'and its hands stop');
}
near(P.riverSpeed(0.6, 0.6), 1, 1e-12, 'the river runs at c exactly at the horizon');
{ // outward ray from just outside escapes, from just inside does not
  const a = [0.66, 0, 1, 0], b = [0.55, 0, 1, 0];
  for (let i = 0; i < 6000; i++) { P.riverRay(a, 0.6, 0.5, 0.002); if (Math.hypot(b[0], b[1]) > 0.05) P.riverRay(b, 0.6, 0.5, 0.002); }
  yes(a[0] > 0.9, `light sent outward from 1.1 rs escapes (${a[0].toFixed(2)})`);
  yes(b[0] < 0.1, 'light sent outward from 0.92 rs is carried in');
  // circular photon orbit at 1.5 rs: start tangentially (in the river frame the ray leans outward against the flow)
  const v = P.riverSpeed(0.9, 0.6), q = [0.9, 0, v, Math.sqrt(1 - v * v)];
  let rmin = 9, rmax = 0;
  for (let i = 0; i < 4000; i++) { P.riverRay(q, 0.6, 0.5, 0.002); const r = Math.hypot(q[0], q[1]); rmin = Math.min(rmin, r); rmax = Math.max(rmax, r); if (i > 1500) break; }
  yes(rmin > 0.88 && rmax < 0.92, `light circles the hole at 1.5 rs (${rmin.toFixed(3)}–${rmax.toFixed(3)})`);
}
// lens: weak bending 2 rs / b, shadow 2.6 rs
{
  const rs = 1, ro = 1e4, psi = 0.02, b = ro * Math.sin(psi);
  near(psi - P.lensAngle(psi, ro, rs), (2 * rs) / b, 0.0008, 'weak bending is 2 rs / b');
  near(P.shadowAngle(20, 1), Math.asin((2.598 * Math.sqrt(0.95)) / 20), 1e-3, 'shadow edge from 20 rs');
  yes(P.lensAngle(P.shadowAngle(20, 1) * 0.99, 20, 1) === null, 'just inside the shadow the ray falls in');
  yes(P.lensAngle(P.shadowAngle(20, 1) * 1.02, 20, 1) !== null, 'just outside it gets away');
  // the ring: the angle where the ray comes from exactly behind the hole
  let lo = P.shadowAngle(20, 1) * 1.05, hi = 1.2;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (P.lensAngle(m, 20, 1) < 0) lo = m; else hi = m; }
  near(lo, Math.sqrt(2 / 20), 0.04, 'Einstein ring radius is close to sqrt(2 rs / D)');
}
{ // inside out
  const p = [0.3, -0.8, 1.9], q = P.invert(p, 0.22), o = P.turnInsideOut(p, 0.22, Math.PI);
  near(Math.hypot(...p) * Math.hypot(...q), 0.22 ** 2, 1e-12, 'distance x mirrored distance = R^2');
  near(Math.hypot(o[0] - q[0], o[1] - q[1], o[2] + q[2]), 0, 1e-9, 'the half turn in 4D is the inversion, near and far swapped');
  const side = (a) => Math.sign(P.turnInsideOut(a, 0.22, Math.PI / 2)[2]);
  near(side([0.3, -0.8, 1.9]) + side([-3, 0.1, 0.2]) + side([0, 9, 0]), -3, 0, 'quarter turn: all of the outside lies beyond the wall');
  near(side([0.03, -0.08, 0.1]) + side([-0.1, 0.1, -0.05]) + side([0, 0, -0.2]), 3, 0, 'quarter turn: all of the inside lies on this side');
  near(Math.hypot(...P.turnInsideOut(p, 0.22, 0).map((v, i) => v - p[i])), 0, 1e-9, 'no turn, no change');
}
console.log(ok ? 'ALL OK' : 'FAILED');
process.exit(ok ? 0 : 1);
