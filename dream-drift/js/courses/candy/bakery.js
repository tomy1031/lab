// courses/candy/bakery.js — the great bakery: a loaf cut into five slices over the road, ovens and racks along its walls, tarts riding
// over the karts on a belt, the flour mill on its back turning whisks, and two chimneys that puff cream.
import { AT, SPOTS } from './plan.js';
import { geo, mesh, put, sweet } from './stuff.js';
import * as THREE from 'three';

const PITCH = 9, BELT = 11.4;
export function buildBakery(ctx, K) {
  const { x: X, z: Z } = SPOTS.bakery, y = K.height(X + 16, Z) - 0.4, at = (i) => Z + (2 - i) * PITCH; K.keep({ rect: [X, Z, 62, 50] });
  put(K, 'bakery', 'loaf', [0, 1, 2, 3, 4].map((i) => ({ x: X, z: at(i), y, ry: i % 2 ? Math.PI : 0, s: [1, 1 + (i % 2) * 0.012, 1] })), { near: 130 });
  put(K, 'bakery', 'front', [{ x: X, z: at(0) + 3.6, y }, { x: X, z: at(4) - 3.6, y, ry: Math.PI }], { near: 110 });
  const ovens = [], racks = []; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) (((i + (s > 0 ? 1 : 0)) % 2) ? racks : ovens).push(...(((i + (s > 0 ? 1 : 0)) % 2) ? [-1.7, 1.7].map((d) => ({ x: X + s * 17.4, z: at(i) + d * 1.25, y, ry: -s * Math.PI / 2 })) : [{ x: X + s * 17.7, z: at(i), y, ry: -s * Math.PI / 2, s: 1.12 }]));
  put(K, 'bakery', 'oven', ovens, { near: 60, far: 200 }); put(K, 'bakery', 'rack', racks, { near: 45, far: 160 });
  put(K, 'bakery', 'mill', [{ x: X, z: at(1), y: y + 26 }], { near: 190 }); put(K, 'bakery', 'chimney', [{ x: X - 15, z: at(2), y: y + 23 }, { x: X + 16, z: at(3), y: y + 22.5, s: 0.9 }], { near: 200 });
  put(K, 'bakery', 'silo', [[-34, -30, 1], [-36, -44, 1.15], [35, -34, 1.05], [-33, -58, 0.9]].map(([x, z, s]) => ({ x: X + x, z, s, ry: x < 0 ? 0.9 : -0.9, y: K.height(X + x, z) - 0.2 })), { near: 110 });

  const wheel = new THREE.Group(), near = mesh(K, 'bakery', 'whisks'), far = mesh(K, 'bakery', 'whisks_far'); wheel.add(near, far); wheel.position.set(X, y + 26 + 14, at(1) + 6.4); K.add(wheel);
  K.every((dt, t, cam) => { wheel.rotation.z = -t * 0.55; const c = cam?.position, d = c ? wheel.position.distanceTo(c) : 0; near.visible = d < 170; far.visible = !near.visible; });

  // the belt: out of the hall, over the road through a gap between two slices, down to the pudding mountain
  const bz = at(1) - PITCH / 2, x0 = X - 23, n = 11, by = y + BELT; put(K, 'bakery', 'belt', Array.from({ length: n }, (_, i) => ({ x: x0 + 3 + i * 6, z: bz, y: by, ry: 0 })), { near: 60 });
  put(K, 'bakery', 'trestle', [0.75, 6.95, 8.8, 10.7].map((i) => ({ x: x0 + i * 6, z: bz, y: by - 0.5, ry: 0, s: [1, 1.05, 0.9] })), { near: 60 });
  const T = 12, L = n * 6, tarts = new THREE.InstancedMesh(geo('bakery', 'tart'), sweet(K), T), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  tarts.castShadow = tarts.receiveShadow = true; tarts.frustumCulled = false; K.add(tarts);
  K.every((dt, t) => { for (let i = 0; i < T; i++) { const u = (i / T + (t * 1.7) / L) % 1, k = Math.min(1, u * 26, (1 - u) * 26); M.compose(p.set(x0 + u * L, by + 0.02 + Math.abs(Math.sin(t * 5 + i)) * 0.04, bz), q.setFromAxisAngle(UP, i * 1.3), s.setScalar(1.12 * k + 0.001)); tarts.setMatrixAt(i, M); } tarts.instanceMatrix.needsUpdate = true; });

  // a doughnut to jump through: it has rolled into the chocolate river right behind the ramp
  const t = ctx.track, k = Math.round(AT.jump * t.N) + 7, o = t.P[k], T0 = t.T[k]; put(K, 'bakery', 'donut', [{ x: o.x, z: o.z, y: o.y + 6.2, ry: Math.atan2(-T0.x, -T0.z), s: 1.13 }], { near: 150 });
}
