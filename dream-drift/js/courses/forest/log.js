// courses/forest/log.js — the fallen giant: the road runs through its hollow trunk. Bark and moss outside, crystals and shining fungi
// inside, holes where the moon looks in, and at the end the mouth opens on the air and the thousand-year tree.
import * as THREE from 'three';
import { fbm2 } from '../../track/kit/land.js';
import { Shape, leafMaterial } from '../../track/kit/index.js';
import { crownGeometry } from './crown.js';
import { hero, beside, wood, lanterns } from './hero.js';
import { waking, LAP as LAPS } from './wake.js';
import { LAP, PAL, smooth, mix } from './plan.js';

const HOLES = [{ u: 0.22, a: 0.60, r: 7.5 }, { u: 0.50, a: 0.42, r: 9 }, { u: 0.78, a: 0.60, r: 8 }], ROWS = 124, COLS = 44;
const CRYSTALS = [[0.10, 1], [0.17, -1], [0.33, 1], [0.38, -1], [0.62, -1], [0.66, 1], [0.88, -1], [0.93, 1]];                      // how far along, which side

export function buildLog(K, wake) {
  const t = K.ctx.track, p0 = LAP.log[0] * t.N, p1 = LAP.log[1] * t.N, len = (p1 - p0) * t.step, V = (v) => v.toArray();
  const place = (u, a, out) => { // u along 0…1, a round 0 (left floor) … 1 (right floor)
    const th = Math.PI * (-0.10 + a * 1.20), jag = (fbm2(a * 9 + (u > 0.5 ? 7 : 1), 2.2, 2) - 0.35) * 8 + (fbm2(a * 30, u > 0.5 ? 3 : 8, 1) - 0.4) * 1.4, ends = (1 - smooth(0, 0.07, u)) * -jag + smooth(0.93, 1, u) * jag;
    const n = fbm2(u * 13 + (out ? 40 : 0), a * 6, 3) - 0.5, g = Math.sin(a * (out ? 64 : 58) + n * 9 + u * 6); const k = 1 + n * (out ? 0.16 : 0.10) + g * (out ? 0.024 : 0.020);
    const rx = (out ? 18.4 : 15.3) * (n < 0 && !out ? 1 + n * 0.02 : k), ry = (out ? 15.8 : 12.9) * k, p = p0 + u * (p1 - p0) + ends / t.step, q = t.pointAt(p, -Math.cos(th) * rx); q.y = t.P[Math.round(p) % t.N].y + Math.sin(th) * ry; return q;
  };
  const grid = (out) => Array.from({ length: ROWS + 1 }, (_, i) => Array.from({ length: COLS + 1 }, (_, j) => place(i / ROWS, j / COLS, out))), A = grid(false), B = grid(true);
  const hole = (u, a) => { let d = 9; for (const h of HOLES) d = Math.min(d, Math.hypot(((u - h.u) * len) / h.r, ((a - h.a) * 46) / (h.r * 0.8)) + (fbm2(u * 40, a * 14, 2) - 0.5) * 0.5); return d; };
  // corners of the mesh next to a hole are drawn onto its edge
  const near = (u, a) => HOLES.reduce((b, h) => (Math.abs(u - h.u) < Math.abs(u - b.u) ? h : b));
  for (const [G, out] of [[A, false], [B, true]]) for (let i = 1; i < ROWS; i++) for (let j = 1; j < COLS; j++) { const u = i / ROWS, a = j / COLS, q = hole(u, a); if (q > 0.72 && q < 1.28) { const h = near(u, a); G[i][j] = place(h.u + (u - h.u) / q, h.a + (a - h.a) / q, out); } }
  const gone = (i, j) => i < 0 || i >= ROWS || hole((i + 0.5) / ROWS, (j + 0.5) / COLS) < 1;
  const pos = [], nor = [], col = [], srf = [], idx = [], c = new THREE.Color(), d = new THREE.Color(), n = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3(), BARK = 1;
  const cry = CRYSTALS.map(([u, s]) => place(u, s > 0 ? 0.90 : 0.10, false)), paint = (h, glow) => { col.push(h.r, h.g, h.b); srf.push(BARK, 0, 0, 255 - glow * 255); };
  const vert = (P, N) => { pos.push(...V(P)); nor.push(N.x, N.y, N.z); return pos.length / 3 - 1; };
  for (const [G, sign] of [[A, -1], [B, 1]]) { // two skins; normals from the neighbours
    const base = pos.length / 3;
    for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLS; j++) {
      const P = G[i][j], u = i / ROWS, a = j / COLS; e.subVectors(G[Math.min(ROWS, i + 1)][j], G[Math.max(0, i - 1)][j]); f.subVectors(G[i][Math.min(COLS, j + 1)], G[i][Math.max(0, j - 1)]); n.crossVectors(e, f).normalize(); const mid = t.P[Math.round(p0 + u * (p1 - p0)) % t.N]; const outw = (P.x - mid.x) * n.x + (P.y - mid.y - 3) * n.y + (P.z - mid.z) * n.z; if (outw * sign < 0) n.negate(); vert(P, n);
      const w = fbm2(u * 30, a * 16, 2), g = 0.5 + 0.5 * Math.sin(a * (sign > 0 ? 64 : 58) + (fbm2(u * 13 + (sign > 0 ? 40 : 0), a * 6, 3) - 0.5) * 9 + u * 6);
      if (sign > 0) { c.set('#66527a').lerp(d.set('#a08aa2'), g * 0.8); const m = smooth(0.35, 0.8, n.y + (w - 0.5) * 0.9); c.lerp(d.set('#4f9a5c').lerp(new THREE.Color('#8ccc70'), w), m); paint(c, 0); }
      else { // inside: warm heartwood in the grooves, moss at the foot, light round the holes and the crystals
        c.set('#4a3850').lerp(d.set('#b98c78'), 0.12 + g * 0.75).multiplyScalar(0.62 + 0.30 * w); const foot = smooth(0.16, 0.05, Math.min(a, 1 - a) + (w - 0.5) * 0.12); c.lerp(d.set('#3f8a58'), foot * 0.85);
        let k = 0; for (const q of cry) k = Math.max(k, Math.exp(-q.distanceToSquared(P) / 20)); const h = Math.max(0, 1 - (hole(u, a) - 1) * 0.75); c.lerp(d.set('#58d8d8'), Math.min(0.7, k * 0.65 + h * 0.16)); paint(c, Math.min(0.24, k * 0.24 + h * 0.05));
      }
    }
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) { if (gone(i, j)) continue; const a = base + i * (COLS + 1) + j, b = a + COLS + 1; for (const [x, y, z] of [[a, b, a + 1], [a + 1, b, b + 1]]) { const q = (i2) => new THREE.Vector3().fromArray(pos, i2 * 3); e.subVectors(q(y), q(x)); f.subVectors(q(z), q(x)); n.crossVectors(e, f); const m = new THREE.Vector3().fromArray(nor, x * 3); if (n.dot(m) >= 0) idx.push(x, y, z); else idx.push(x, z, y); } }
  }
  // the broken edge between the skins: pale wood
  const edge = (i0, j0, i1, j1, to) => { const q = [A[i0][j0], A[i1][j1], B[i1][j1], B[i0][j0]]; e.subVectors(q[1], q[0]); f.subVectors(q[3], q[0]); n.crossVectors(e, f).normalize(); const fl = n.dot(to) < 0; if (fl) n.negate(); const v = q.map((P, k) => { const i = vert(P, n); c.set(k < 2 ? '#a8806e' : '#5f4d68'); paint(c, 0); return i; }); if (fl) idx.push(v[0], v[2], v[1], v[0], v[3], v[2]); else idx.push(v[0], v[1], v[2], v[0], v[2], v[3]); };
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) if (!gone(i, j)) for (const [di, dj, a, b, x, y] of [[-1, 0, i, j, i, j + 1], [1, 0, i + 1, j, i + 1, j + 1], [0, -1, i, j, i + 1, j], [0, 1, i, j + 1, i + 1, j + 1]]) { if (j + dj < 0 || j + dj >= COLS || !gone(i + di, j + dj)) continue; const me = A[i][j].clone().add(A[i + 1][j + 1]).multiplyScalar(0.5); edge(a, b, x, y, A[a][b].clone().add(A[x][y]).multiplyScalar(0.5).sub(me)); }
  // cut along its length: pieces that are behind you or a long way off are not drawn
  const T0 = t.P[Math.round(p0) % t.N], T1 = t.P[Math.round(p1) % t.N], cut = [[], [], [], []], ax = new THREE.Vector3().subVectors(T1, T0), L2 = ax.lengthSq(), parts = [];
  for (let i = 0; i < idx.length; i += 3) { const k = idx[i] * 3, w = ((pos[k] - T0.x) * ax.x + (pos[k + 1] - T0.y) * ax.y + (pos[k + 2] - T0.z) * ax.z) / L2; cut[Math.max(0, Math.min(3, Math.floor(w * 4)))].push(idx[i], idx[i + 1], idx[i + 2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(new Uint8Array(srf), 4, true)); 
  for (const l of cut) { const q = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); q.setIndex(l); for (const i of l) box.expandByPoint(v.fromArray(pos, i * 3)); q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(q, wood(K)); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'hollow-trunk'; parts.push(K.add(mesh)); }
  K.every((dt, time, cam) => { for (const m of parts) { const s = m.geometry.boundingSphere; m.visible = cam.position.distanceTo(s.center) - s.radius < 210 * K.q.dist; } });

  // the root plate at the way in, stubs of branches on the back
  const s = new Shape(), at = (u, a, o) => { const q = place(u, a, true), m = t.P[Math.round(p0 + u * (p1 - p0)) % t.N]; const v = new THREE.Vector3(q.x - m.x, q.y - m.y - 2, q.z - m.z).normalize(); return q.addScaledVector(v, o); }, T = t.T[Math.round(p0) % t.N];
  for (let i = 0; i < 11; i++) { const a = 0.08 + (i / 10) * 0.84, L = 7 + ((i * 5) % 4) * 2.2, w = (i % 2 ? 1 : -1) * 0.04; s.tube([V(at(0.05, a, -1.6)), V(at(0.02, a, 0.6)), V(at(0.0, a + w, L * 0.55).addScaledVector(T, -1.5)), V(at(0.0, a + w * 2.4, L).addScaledVector(T, -3.5 + (i % 3) * 2))], [2.0, 1.7, 0.9, 0.18], { c: (x, y, z, nx, ny) => (ny > 0.45 ? '#5aa05c' : i % 2 ? '#8f7a94' : '#7a6688'), surf: 'bark', seg: 9 }); }
  for (const [u, a, L] of [[0.36, 0.3, 6], [0.64, 0.68, 7], [0.9, 0.36, 5]]) { const q = at(u, a, -1), r = at(u + 0.02, a, L); s.tube([V(q), V(q.clone().lerp(r, 0.5)), V(r)], [1.3, 1.0, 0.7], { c: '#8f7a94', surf: 'bark', seg: 9 }).lathe([[0, 0.02], [0.68, 0]], { at: V(r), c: '#e8b48c', surf: 'wood' }); }
  K.merge(s, { name: 'log-roots', mat: wood(K) });

  // life inside: crystals, fungi, lamps
  const spots = CRYSTALS.map(([u, side], i) => ({ ...beside(K, mix(LAP.log[0], LAP.log[1], u), side * 0.2), s: 1.0 + (i % 3) * 0.25, c: GEMS[i % 3] })), road = (o) => t.P[Math.round(o.lap * t.N) % t.N].y;
  const crystals = spots.map((o) => ({ ...o, y: road(o) - 0.3 }));                                                       // (drawn together with those along the climb and the small mushrooms of the lap)
  const fungi = []; for (let i = 0; i < 34; i++) { const o = beside(K, LAP.log[0] + (LAP.log[1] - LAP.log[0]) * (i + 0.5) / 34, (i % 2 ? 1 : -1) * (0.1 + (i % 3) * 0.25)); fungi.push({ ...o, y: road(o) - 0.15, s: 1 + (i % 4) * 0.35 }); }
  lanterns(K, [0.12, 0.30, 0.40, 0.58, 0.69, 0.88].map((u) => [V(place(u, 0.2, false)), V(place(u + 0.01, 0.8, false))]), { gap: 3.4, sag: 1.4, size: 1.2, name: 'log-lamp' });
  // shelves of shining fungus climb the walls
  const shelf = new Shape(); shelf.lathe([[0, -0.42], [0.55, -0.2], [1.0, 0.04]], { c: '#58e8d8', glow: 0.42, seg: 12 }).lathe([[1.0, 0.04], [1.05, 0.14], [0.8, 0.36], [0, 0.55]], { c: (x, y) => (y < 0.2 ? '#9ff0e8' : '#7a5cc0'), glow: 0.05, seg: 12 });
  const shelves = []; for (let q = 0; q < 15; q++) { const u0 = 0.05 + q * 0.064, s0 = q % 2 ? 1 : -1; for (let i = 0; i < 6; i++) { const u = u0 + (i % 3) * 0.008, a = 0.15 + i * 0.026, p = place(u, s0 > 0 ? 1 - a : a, false); if (hole(u, s0 > 0 ? 1 - a : a) > 1.2) shelves.push({ x: p.x, y: p.y, z: p.z, s: 1.25 - i * 0.12, ry: i, lap: mix(LAP.log[0], LAP.log[1], u), c: q % 3 ? '#ffffff' : '#ffc890' }); } }
  K.place(shelf, shelves, { name: 'log-shelf', far: 120, mat: waking(K, wake, 'shelf', { rest: 0.7, gain: 0.9 }), attrs: LAPS, cast: false });
  // ivy hangs over both mouths and the holes
  const ivy = (list, seed) => { const m = new THREE.Mesh(crownGeometry(PAL.wood, list, { per: 40, size: 0.46, seed, core: 1, hang: 0.6 }), leafMaterial(K, { glow: 1, through: 1.1, rough: 0.75 })); m.castShadow = false; m.name = 'log-ivy'; m.geometry.computeBoundingSphere(); parts.push(K.add(m)); }, rim = (u, a, r) => { const q = place(u, a, true); return [q.x, q.y, q.z, r, 0.55]; };
  for (const u of [0.006, 0.994]) ivy(Array.from({ length: 17 }, (_, i) => rim(u, 0.13 + i * 0.046 + (K.rng.next() - 0.5) * 0.02, 1.5 + K.rng.next() * 1.3)), u > 0.5 ? 3 : 4);
  for (const [i, h] of HOLES.entries()) ivy(Array.from({ length: 7 }, (_, k) => { const w = k * 0.9 + i, q = 1.22; return rim(h.u + (Math.cos(w) * h.r * q) / len, h.a + (Math.sin(w) * h.r * 0.8 * q) / 46, 1.1 + K.rng.next() * 0.9); }), 7 + i);
  // what has grown on its back
  const back = (n, r) => Array.from({ length: n }, (_, i) => { let u, a, q = 0; do { u = 0.03 + r.next() * 0.94; a = 0.3 + r.next() * 0.4; } while (hole(u, a) < 1.25 && q++ < 9); const p = place(u, a, true); return { x: p.x, y: p.y - 0.25, z: p.z, ry: i * 2.4 }; });
  K.trees('fern', back(70, K.rng), { height: [1.2, 2.4], palette: PAL.fern, variants: 1, cast: false }); K.trees('broadleaf', back(9, K.rng), { height: [5, 8], palette: PAL.wood, variants: 1, seed: 31 });
  return { crystals, fungi, holes: HOLES.map((h) => { const q = place(h.u, h.a, true); return { x: q.x, y: q.y + 1.5, z: q.z, len: 24, w0: h.r * 0.95, w1: h.r * 1.25, a: 0.5 }; }) };
}
export const CRYSTAL = { rest: 0.36, gain: 0.8 }, GEMS = ['#8fc4ff', '#b49aff', '#86f0e2'];
export const SMALL = { rest: 0.7, gain: 1.2, move: 'transformed.y *= 1.0 - 0.16 * exp(-w.y * 5.0) + 0.10 * exp(-w.y * 2.2) * sin(w.y * 16.0);' };
/** keep the wood off the trunk: called before anything is planted */
export function keepLog(K) { const t = K.ctx.track; for (let f = LAP.log[0] - 0.008; f < LAP.log[1] + 0.006; f += 0.007) { const p = t.P[Math.round(f * t.N) % t.N]; K.keep({ circle: [p.x, p.z, 20.5] }); } }
