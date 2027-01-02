// courses/galaxy/gate.js — the star gate where the road crosses itself: a ring like the face of a clock, two thin hoops with planets that turn
// in their own planes, a small armillary sphere on the crown, two stars that run round the rim as its hands.
import { put, Actors } from './hero.js';
import { GATE } from './plan.js';

export function buildGate(ctx, K) {
  const { x, y, z, r } = GATE; put(K, 'gate', 'ring', [{ x, y, z, s: 1, ry: 0 }], { to: [190, Infinity] });
  const names = ['dial', 'orbit', 'globe_a', 'globe_b', 'core', 'hand'], A = new Actors(K, 'gate', names, 7), [dial, orbit, ga, gb, core, h1] = names.map((n) => A.add(n, 110)), h2 = A.add('hand'), top = y + 48;
  K.every((dt, t) => {
    A.set(dial, x, y, z, 0.2, 0.2, t * 0.05); A.set(orbit, x, y, z, -0.26, -0.24, -t * 0.032);
    A.set(ga, x, top, z, t * 0.35, 0.2, 0); A.set(gb, x, top, z, -t * 0.22, Math.sin(t * 0.2) * 0.4, t * 0.3); A.set(core, x, top + Math.sin(t * 0.8) * 0.2, z, t * 0.5, 0, 0, 0.8);
    const a = -t * 0.16 + 1.57, b = -t * 0.9 + 1.57; A.set(h1, x + Math.cos(a) * (r - 2.9), y + Math.sin(a) * (r - 2.9), z, 0, 0, a); A.set(h2, x + Math.cos(b) * (r - 2.6), y + Math.sin(b) * (r - 2.6), z, 0, 0, b * 2, 0.55);
  });
}
