// courses/galaxy/plan.js — where everything lies, and what the whole course shares: the level of the sea of star mist, the sun, the
// heavenly bodies, how far round the lap the camera is, and things that happen once a lap.
//   0.00 the port · 0.10 along the giant's ring · 0.32 under the star gate · 0.49 the crystal cave · 0.58 the garden dome ·
//   0.70 up through the gate, over the ramp to the outlook · 0.87 down to the port
import * as THREE from 'three';

export const MIST = -15;                                        // the sea of star mist
export const SUN = new THREE.Vector3(-0.66, 0.46, 0.34).normalize();
export const COL = { ink: '#0a0c33', ultra: '#2f46d8', violet: '#8a6cff', gold: '#ffc65c', ice: '#8fefff', coral: '#ff7f6a', hull: '#e9ecff', navy: '#232a66' };
const TILT = 0.245, R_OUT = 690;                                // the ring rises towards the giant like a beach of ice
export const RING = { edge: [62, -2.5, -170], tilt: TILT, inner: 402, outer: R_OUT, y: (z) => -2.5 + (-170 - z) * Math.tan(TILT) };
export const GIANT = { r: 300, pos: [62, -2.5 + Math.sin(TILT) * R_OUT, -170 - Math.cos(TILT) * R_OUT] };
export const GATE = { x: -57, z: -37, y: 5, r: 33 };
export const LAP = { port: [0.93, 0.1], ring: [0.105, 0.3], cave: [0.456, 0.555], dome: [0.57, 0.646], view: [0.76, 0.87] };

/** where the camera is on the lap: { p (samples), f (lap fraction) }, worked out once a frame */
export function follow(ctx) {
  const tr = ctx.track, at = { p: 0, f: 0, x: 0, y: 0, z: 0, d: 0 }, loc = {}; let hint = -1;
  ctx.onUpdate((dt, t, cam) => {
    const c = cam.position; tr.locate(c, hint, loc); const P = tr.P[loc.i];
    if (Math.hypot(P.x - c.x, P.z - c.z) > 40) tr.locate(c, -1, loc);
    hint = loc.i; at.p = loc.prog; at.f = loc.prog / tr.N; at.x = c.x; at.y = c.y; at.z = c.z; at.d = loc.d;
  });
  return at;
}
/** something that begins when the camera comes into [from, to] and takes `secs`: fn(u, dt) with u 0…1, fn(-1) when it is over */
export function once(ctx, at, [from, to], secs, fn, rest = 4) {
  let u = -1, pause = 0;
  ctx.onUpdate((dt) => {
    pause -= dt;
    if (u < 0 && pause <= 0 && at.f > from && at.f < to) u = 0;
    if (u < 0) return;
    u += dt / secs; if (u >= 1) { u = -1; pause = rest; }
    fn(u, dt);
  });
}
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** the garden under glass: middle, radius, height of the dome; its floor follows the road and is a little lower at the rim */
export const DOME = { x: -182, z: -118, r: 52, h: 42, y: 5.6 };
export function gardenY(x, z) {
  const r = Math.hypot(x - DOME.x, z - DOME.z), road = 5.95 + (x + 232) * 0.0163, off = Math.abs(z - (x < -194 ? -104 - (x + 232) * 0.684 : -130 + (x + 194) * 0.3)), hill = smooth(15, 34, off) * (1.6 + 1.4 * Math.sin(x * 0.11 + 1) + 1.1 * Math.sin(z * 0.13));
  return road + hill * (1 - smooth(38, 49, r)) - smooth(42, 50, r) * (road - 6.2);
}
export const inDome = (x, z, m = 0) => Math.hypot(x - DOME.x, z - DOME.z) < DOME.r - m;
/** what the road rests on: the garden's lawn, the floor of the cave; elsewhere it hangs over the mist */
export const groundAt = (x, z) => (inDome(x, z, 1) ? gardenY(x, z) - 0.05 : Math.hypot(x - GATE.x, z - GATE.z) < 50 ? null : MIST - 4);
