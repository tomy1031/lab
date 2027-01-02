// courses/battambang/work.js — people at work who move: the hand tractor with sacks and family on its trailer, the harvester that cuts
// the gold, walkers and monks on the promenade, kites over the cut fields.
import * as THREE from 'three';
import * as khmer from '../khmer.js';
import { Actors } from './hero.js';

/** a closed way through [[x, z] …]: at(s, out) → x, z, heading; no allocation while running */
class Route {
  constructor(K, points, step = 0.5) {
    const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'); this.L = c.getLength(); this.n = Math.round(this.L / step);
    this.P = c.getSpacedPoints(this.n).slice(0, this.n).map((p) => [p.x, K.height(p.x, p.z), p.z]); this.o = { x: 0, y: 0, z: 0, ry: 0, rx: 0 };
  }
  at(s) {
    const q = (((s / this.L) % 1) + 1) % 1 * this.n, i = Math.floor(q), f = q - i, a = this.P[i], b = this.P[(i + 1) % this.n], h = this.P[(i + this.n - 4) % this.n], e = this.P[(i + 5) % this.n], o = this.o;
    o.x = a[0] + (b[0] - a[0]) * f; o.y = a[1] + (b[1] - a[1]) * f; o.z = a[2] + (b[2] - a[2]) * f; o.ry = Math.atan2(e[0] - h[0], e[2] - h[2]); o.rx = -Math.atan2(e[1] - h[1], 4.5); return o;
  }
}
const loop = (ctx, from, to, side, near, far) => [...khmer.roadside(ctx, { from, to, side, off: near }), ...khmer.roadside(ctx, { from, to, side, off: far }).reverse()];

export function buildWork(ctx, K) {
  const crew = new Actors(K, 'rails', ['tractor', 'harvester', 'driver', 'sit_a', 'sit_b', 'legs_b'], 16), S = 1.25;
  const ways = [loop(ctx, 0.292, 0.372, -1, 3.8, 11), loop(ctx, 0.664, 0.716, -1, 3.6, 11)]; ways.forEach((path) => K.keep({ path: [...path, path[0]], width: 4.5 }));
  const riders = [['driver', 0, 0.80, -0.42, 0], ['sit_a', -0.3, 0.78, -1.25, 0.6], ['legs_b', 0.35, 0.78, -1.1, -1.2], ['sit_b', 0, 1.42, -2.45, Math.PI]]; // behind the handles, on the bed, on top of the sacks
  const tractors = ways.map((path, i) => ({ way: new Route(K, path), v: 3.1 + i * 0.4, s: i * 40, id: crew.add('tractor'), on: riders.map(([n, ...p]) => [crew.add(n), ...p]) }));
  // the harvester goes up and down in the ripe field inside the back straight, half a year's work in a morning
  const field = new Route(K, [[128, -168], [96, -169], [66, -167], [60, -163], [66, -158], [96, -160], [128, -159], [134, -163]]), cut = crew.add('harvester'), man = crew.add('driver'); K.keep({ path: [[60, -163], [134, -163]], width: 14 });
  let t = 0;
  K.every((dt) => {
    t += Math.min(dt, 0.1);
    for (const T of tractors) {
      const o = T.way.at(T.s + t * T.v), x = o.x, y = o.y + 0.02 + Math.sin(t * 23 + T.s) * 0.008, z = o.z, ry = o.ry, rx = o.rx, c = Math.cos(ry), s = Math.sin(ry); crew.set(T.id, x, y, z, ry, rx, 0, S);
      for (const [id, lx, ly, lz, turn] of T.on) crew.set(id, x + (lx * c + lz * s) * S, y + (ly - lz * Math.sin(rx)) * S + Math.sin(t * 9 + lz * 3) * 0.012, z + (lz * c - lx * s) * S, ry + turn, 0, 0, S);
    }
    const o = field.at(t * 0.9); crew.set(cut, o.x, o.y, o.z, o.ry, 0, Math.sin(t * 31) * 0.004, S); const c = Math.cos(o.ry), s = Math.sin(o.ry); crew.set(man, o.x + (0.45 * c + 0.85 * s) * S, o.y + 1.12 * S, o.z + (0.85 * c - 0.45 * s) * S, o.ry, 0, 0, S);
  });

  // the promenade: walkers near the wall, two monks with their bowls far down by the water
  khmer.drive(ctx, 'walker', loop(ctx, 0.962, 0.034, 1, 2.0, 3.0), { n: 6, speed: 1.1, closed: true }); khmer.drive(ctx, 'monksWalk', [[-6, 27], [30, 28], [66, 27], [68, 29.5], [30, 30.5], [-8, 29.5]], { n: 1, speed: 0.9, closed: true });
  // kites: the dry wind and the cut fields belong together
  khmer.put(ctx, 'kite', [[88, -262, 26], [40, -272, 21], [226, -166, 24], [-215, 0, 25], [-58, -125, 30]].map(([x, z, y], i) => ({ x, z, y, ry: 0.5, s: 1.5, variant: i % 4 })), { far: 420 });
}
