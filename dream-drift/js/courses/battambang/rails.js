// courses/battambang/rails.js — the railway with its two level crossings (a race hazard: track/rail.js), the yard, and the bamboo
// train: two of them meet on the single line, one is taken to pieces, lifted off, and put back when the other has passed.
import * as THREE from 'three';
import { Shape } from '../../track/kit/index.js';
import { RailLine } from '../../track/rail.js';
import { hero, heroMesh, Actors } from './hero.js';
import { RAIL, NORRY, LEVEL } from './map.js';

function car(K, node, len, turn = false) {
  const g = new THREE.Group(), m = heroMesh(K, 'rails', node); if (turn) m.rotation.y = Math.PI; g.add(m); g.userData = { len, width: 2.8, height: 3.7 }; return g;
}

export function buildRails(ctx, K) {
  const { track, add, addHazard } = ctx;
  const rail = new RailLine(track, {
    points: RAIL.map(([x, z]) => [x, LEVEL.rail, z]), closed: false, solid: true,
    trains: [{ cars: [car(K, 'railcar', 17.6), car(K, 'coach', 17.2), car(K, 'railcar', 17.6, true)], speed: 18, mode: 'shuttle', dwell: 8, ease: 3.5, phase: 0 }],
    colors: { ballast: '#958c80', sleeper: '#8b857b' }, // concrete sleepers on grey stone
  });
  add(rail.group); addHazard(rail);
  // posts, lamps and arms of a crossing are thirty small parts: nobody sees them from the other end of the course
  const crossings = rail.group.children.filter((c) => c.isGroup && !c.userData.len && c.children.length > 1); K.every((dt, t, cam, v) => { for (const c of crossings) c.visible = (c.position.x - v.x) ** 2 + (c.position.z - v.z) ** 2 < 170 ** 2; });
  const at = (x) => { let k = 0; while (k < rail.S && rail.P[k].x < x) k++; const a = rail.P[Math.max(0, k - 1)], b = rail.P[Math.min(rail.S, k + 1)]; return { x: rail.P[k].x, z: rail.P[k].z, ry: Math.atan2(-(b.z - a.z), b.x - a.x) }; };

  // the line over the canal: a short girder bridge
  { const s = new Shape(), p = at(-81); for (const q of [-1.35, 1.35]) s.box(19, 0.95, 0.26, { at: [0, -0.75, q], c: '#6d5a4c', surf: 'smooth', metal: 0.2, gloss: 0.2, bevel: 0.03 }); for (let i = -4; i <= 4; i++) s.box(0.2, 0.3, 2.6, { at: [i * 2.1, -0.95, 0], c: '#5a4a40' }); for (const q of [-9.4, 9.4]) s.box(1.8, 3.4, 5, { at: [q, -1.9, 0], c: '#a49c8e', surf: 'concrete', bevel: 0.06 }); K.place(s, [{ x: p.x, y: LEVEL.rail, z: p.z, ry: p.ry }], { name: 'girder' }); }
  // a siding behind the platform with the old yellow engine asleep on it
  { const p = at(88), s = new Shape(), L = 46; s.box(L, 0.34, 3.4, { at: [0, -0.12, 0], c: '#8d8375', surf: 'rock', bevel: 0.1 }); for (let x = -L / 2 + 0.5; x < L / 2; x += 0.8) s.box(0.26, 0.12, 2.3, { at: [x, 0.08, 0], c: '#6b5443', surf: 'wood' }); for (const q of [-0.5, 0.5]) s.box(L, 0.15, 0.07, { at: [0, 0.2, q], c: '#7a5f50', metal: 0.5, gloss: 0.3 });
    const dz = 6.2, x = p.x + Math.sin(p.ry) * dz, z = p.z + Math.cos(p.ry) * dz; K.place(s, [{ x, y: LEVEL.rail, z, ry: p.ry }], { name: 'siding' }); hero(K, 'rails', 'loco', [{ x: x + 3, y: LEVEL.rail + 0.27, z, ry: p.ry + Math.PI / 2 }], { near: 80 }); }

  bambooTrain(ctx, K);
  return { rail };
}

// ---- the bamboo train ----------------------------------------------------------------------------------------------------------
const LOOP = 34, SC = 1.32, ease = (t) => t * t * (3 - 2 * t), sat = (t) => Math.min(1, Math.max(0, t));
const key = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[k.length - 1][1]; };

function bambooTrain(ctx, K) {
  const { track, add, onUpdate } = ctx, top = -0.45;
  const line = new RailLine(track, { points: NORRY.map(([x, z]) => [x, -0.5, z]), closed: false, solid: false, gauge: SC * 1.02, bedWidth: 2.6, trains: [], colors: { ballast: '#8f7a52', sleeper: '#6a4a2a', rail: '#97796a' } });
  add(line.group);
  const [ax, az] = NORRY[0], [bx, bz] = NORRY[1], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, yaw = Math.atan2(ux, uz), RT = 0.24 + 0.05;
  const P = (s, w) => [ax + ux * s - uz * w, az + uz * s + ux * w]; // s: metres along the line, w: across it, + towards the road
  const A = new Actors(K, 'rails', ['deck_a', 'deck_b', 'axle', 'engine_a', 'engine_b', 'sit_a', 'sit_b', 'legs_a', 'legs_b', 'driver', 'lift_a', 'lift_b'], 40);
  const put = (id, s, w, u, ry = 0, rx = 0, rz = 0, k = SC) => { const p = P(s, w); A.set(id, p[0], top + RT + u, p[1], yaw + ry, rx, rz, k); };
  const M = 47, W = 3.3; // the meeting: right beside the road at 48 % of the lap; W: where the pieces are laid down
  const a = { deck: A.add('deck_a'), ax: [A.add('axle'), A.add('axle')], eng: A.add('engine_a'), who: [['sit_b', -0.30, 0.55, 0], ['legs_b', 0.34, 0.35, 0.2], ['sit_a', -0.32, -0.3, 0.3]].map(([n, x, z, r]) => [A.add(n), x, z, r]), drv: A.add('driver') };
  const b = { deck: A.add('deck_b'), ax: [A.add('axle'), A.add('axle')], eng: A.add('engine_b'), who: [['sit_a', 0.32, 0.5, 0], ['legs_a', -0.32, 0.15, 0], ['sit_b', 0.34, -0.35, -0.2]].map(([n, x, z, r]) => [A.add(n), x, z, r]), men: [A.add('lift_a'), A.add('lift_b')], drv: A.add('driver') };
  // a halt with mats airing: more of them stand beside the line
  for (const [s, w, n, tilt] of [[86, -3.6, 'deck_b', 0], [89.5, -3.4, 'deck_a', 0.02], [97, 3.6, 'deck_b', 1.25]]) { const id = A.add(n); put(id, s, w, tilt > 1 ? 1.1 : -0.35, 0, 0, tilt > 1 ? 1.2 : 0); }
  for (const [s, w] of [[92.5, -3.2], [93.2, -3.4], [94, -3.1]]) put(A.add('axle'), s, w, -0.35, 0.2 * w);

  const bob = (t, v) => Math.sin(t * 23) * 0.012 * v + Math.sin(t * 9.1) * 0.01 * v;
  onUpdate((dt, time) => {
    const t = ((time % LOOP) + LOOP) % LOOP;
    // the green one comes from the far end, waits at the nose of the red one, and goes through
    const sa = key(t, [[0, 146], [2, 120], [6.5, M + 2.3 * SC + 0.4], [18, M + 2.3 * SC + 0.4], [20.5, M - 6], [24.5, -2], [LOOP, -30]]), va = t < 6.5 || (t > 18 && t < 24.5) ? 1 : 0.25, ya = bob(time, va);
    const showA = t > 0.4 && t < 24.6; for (const id of [a.deck, ...a.ax, a.eng, a.drv, ...a.who.map((w) => w[0])]) A.show(id, showA);
    if (showA) { const f = Math.PI; put(a.deck, sa, 0, ya, f); a.ax.forEach((id, i) => put(id, sa + (i ? -0.95 : 0.95) * SC, 0, 0, f, sa * 4.6)); put(a.eng, sa + 1.02 * SC, 0.1, 0.42 * SC + ya, f); put(a.drv, sa + 0.72 * SC, -0.42, 0.42 * SC + ya, f, 0, 0, 1.2); for (const [id, x, z, r] of a.who) put(id, sa - z * SC, -x * SC, 0.45 * SC + ya, f + r, 0, Math.sin(time * 1.7 + id) * 0.03, 1.2); }
    // the red one: in from the near end, off with everybody, engine, deck, axles; and back again
    const sb = key(t, [[0, -2], [6, M], [27, M], [31, 88], [LOOP, 146]]), vb = t < 6 || t > 27 ? 1 : 0.2, yb = bob(time + 3, vb), off = (t0, t1, d) => sat(Math.min((t - t0) / d, (t1 - t) / d)); // 1 while it lies in the grass
    const eng = off(8.2, 24.8, 1.3), deck = off(10.6, 23.2, 1.9), axl = [off(13.2, 20.9, 1.2), off(14.6, 21.9, 1.2)], arc = (k, h) => Math.sin(k * Math.PI) * h, gr = -0.32;
    put(b.eng, sb - 1.02 * SC - ease(eng) * 1.3, -0.1 + ease(eng) * (W + 0.4), 0.42 * SC * (1 - eng) + gr * eng + arc(eng, 0.55) + yb, 0);
    put(b.deck, sb, ease(deck) * W, yb * (1 - deck) + arc(deck, 0.6) + gr * 0.9 * deck, 0, 0, -arc(deck, 0.22));
    b.ax.forEach((id, i) => put(id, sb + (i ? -0.95 : 0.95) * SC - ease(axl[i]) * (i ? 2.6 : 3.4), ease(axl[i]) * (W - 1.0 + i * 0.4), arc(axl[i], 0.4) + gr * axl[i], axl[i] * 0.5, sb * 4.6));
    const down = (i) => off(6.4 + i * 0.45, 26.6 - i * 0.4, 0.8); // the guests hop off and sit down in the shade
    b.who.forEach(([id, x, z, r], i) => { const k = ease(down(i)); put(id, sb + z * SC * (1 - k) + (2.8 + i * 0.85) * k, x * SC * (1 - k) + (-2.6 - (i % 2) * 0.35) * k, (0.45 * SC + yb) * (1 - k) + (gr + 0.05) * k + arc(down(i), 0.7), r + k * 1.6, 0, Math.sin(time * 1.4 + id) * 0.03, 1.2); });
    const ride = t < 7 || t > 26; A.show(b.drv, ride); if (ride) put(b.drv, sb - 0.72 * SC, 0.42, 0.42 * SC + yb, 0, 0, 0, 1.2);
    b.men.forEach((id, i) => { // they carry: engine together, one end of the deck each, an axle each
      A.show(id, !ride); if (ride) return;
      const sg = i ? 1 : -1, d = ease(deck), e = ease(eng), s = key(t, [[7, sb - 1.9 * SC + (i ? 1.1 : 0)], [8.2, sb - 1.2 * SC + sg * 0.55], [9.5, sb - 2.2 * SC + sg * 0.55], [10.6, sb + sg * 2.35], [12.5, sb + sg * 2.35], [13.4, sb + sg * 1.2], [16.2, sb - 1.6 + sg * 1.1], [20.2, sb - 1.6 + sg * 1.1], [21.6, sb + sg * 2.35], [23.2, sb + sg * 2.35], [24.6, sb - 1.6 * SC + sg * 0.55], [26, sb - 1.2 * SC + sg * 0.55]]);
      const w = t < 10.2 ? e * (W - 0.4) - 0.9 * (1 - e) : t < 13.2 ? d * W : t < 21 ? W - 0.3 - Math.max(...axl.map((q) => Math.sin(q * Math.PI))) * 1.2 : t < 23.4 ? d * W : e * (W - 0.4) - 0.9 * (1 - e), step = Math.abs(Math.sin(time * 7 + i * 2)) * 0.05 * (deck * (1 - deck) > 0.001 || eng * (1 - eng) > 0.001 ? 1 : 0);
      put(id, s, w, gr + step, i ? Math.PI : 0, 0, 0, 1.2);
    });
  });
}
