// js/enemy/shards.js — how a glass figure breaks. Every piece of the body is cut beforehand into real splinters with closed faces, so
// what flies apart is glass, not the limbs of a doll. The break runs out from where you hit: near pieces go first, far ones a moment
// later. A blade parts the body along the very plane it moved in; the upper part slides off, and only then do both break.
// One broken body is one draw (each splinter a bone); a body that has been cut is two, for half a second.
import * as THREE from 'three';
import { GROUND } from '../config.js';
import { shadowMat, shadowOf } from '../gfx/shadow.js';

const V = () => new THREE.Vector3(), I = new THREE.Matrix4(), DOWN = new THREE.Vector3(0, -1, 0);
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

const fan = (out, p) => { for (let i = 1; i + 1 < p.length; i++) out.push(...p[0], ...p[i], ...p[i + 1]); };
// a closed shell (9 numbers a triangle) and a plane n·x = d → [in front, behind], both closed again
export function split(T, n, d) {
  const F = [], B = [], cut = [], s = [0, 0, 0];
  for (let i = 0; i < T.length; i += 9) {
    for (let k = 0; k < 3; k++) s[k] = n.x * T[i + k * 3] + n.y * T[i + k * 3 + 1] + n.z * T[i + k * 3 + 2] - d;
    if (s[0] >= 0 && s[1] >= 0 && s[2] >= 0) { for (let k = 0; k < 9; k++) F.push(T[i + k]); continue; }
    if (s[0] <= 0 && s[1] <= 0 && s[2] <= 0) { for (let k = 0; k < 9; k++) B.push(T[i + k]); continue; }
    const f = [], b = [], c = [];
    for (let a = 0; a < 3; a++) {
      const e = (a + 1) % 3, A = [T[i + a * 3], T[i + a * 3 + 1], T[i + a * 3 + 2]], E = [T[i + e * 3], T[i + e * 3 + 1], T[i + e * 3 + 2]];
      if (s[a] >= 0) f.push(A); if (s[a] <= 0) b.push(A); if (s[a] === 0) c.push(A);
      if (s[a] * s[e] < 0) { const t = s[a] / (s[a] - s[e]), P = A.map((x, k) => x + (E[k] - x) * t); f.push(P); b.push(P); c.push(P); }
    }
    fan(F, f); fan(B, b); if (c.length > 1) cut.push(c[0], c[1]);
  }
  if (cut.length > 5) {   // the new face
    const m = [0, 1, 2].map((k) => cut.reduce((x, p) => x + p[k], 0) / cut.length);
    for (let i = 0; i < cut.length; i += 2) {
      const p = cut[i], q = cut[i + 1], a = p.map((x, k) => x - m[k]), b = q.map((x, k) => x - m[k]), up = (a[1] * b[2] - a[2] * b[1]) * n.x + (a[2] * b[0] - a[0] * b[2]) * n.y + (a[0] * b[1] - a[1] * b[0]) * n.z > 0;
      B.push(...m, ...(up ? p : q), ...(up ? q : p)); F.push(...m, ...(up ? q : p), ...(up ? p : q));
    }
  }
  return [F, B];
}
const flat = (geo) => Array.from((geo.index ? geo.toNonIndexed() : geo).attributes.position.array);
const middle = (T) => { const c = V(); for (let i = 0; i < T.length; i += 3) { c.x += T[i]; c.y += T[i + 1]; c.z += T[i + 2]; } return c.multiplyScalar(3 / T.length); };
const box = (T) => { const b = new THREE.Box3(), p = V(); for (let i = 0; i < T.length; i += 3) b.expandByPoint(p.set(T[i], T[i + 1], T[i + 2])); return b.getSize(V()); };
function geometry(T, bone = null) {
  const g = new THREE.BufferGeometry(), p = T instanceof Float32Array ? T : new Float32Array(T), m = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 9) {   // every face flat
    const a = p[i + 3] - p[i], b = p[i + 4] - p[i + 1], c = p[i + 5] - p[i + 2], d = p[i + 6] - p[i], e = p[i + 7] - p[i + 1], f = p[i + 8] - p[i + 2], x = b * f - c * e, y = c * d - a * f, z = a * e - b * d, l = Math.sqrt(x * x + y * y + z * z) || 1;
    for (let k = 0; k < 9; k += 3) { m[i + k] = x / l; m[i + k + 1] = y / l; m[i + k + 2] = z / l; }
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3));
  if (bone) { const n = p.length / 3, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bone[i]; sw[i * 4] = 255; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); }
  return g;
}

const CUTS = {};   // by what it is the body of: { shells: [triangles of each piece of the body], bits: [{ of, c }], geo }
export function prepare(meshes, of = 'figure') {
  if (CUTS[of]) return CUTS[of]; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, shells = meshes.map((m) => new Float32Array(flat(m.geometry))), bits = [], all = [], bone = [];
  shells.forEach((T, of) => {
    const L = box(T).length(), want = L > 0.44 ? (L > 0.52 ? 9 : 5) : L > 0.3 ? 6 : L > 0.24 ? 4 : L > 0.16 ? 2 : 1; let list = [T];
    for (let tries = 0; list.length < want && tries < 60; tries++) {
      list.sort((a, b) => box(b).length() - box(a).length()); const P = list[0], s = box(P), c = middle(P), n = new THREE.Vector3(s.x * (rnd() - 0.5), s.y * (rnd() - 0.5) * 1.5, s.z * (rnd() - 0.5)).normalize(), h = split(P, n, n.dot(c) + (rnd() - 0.5) * 0.2 * s.length() * 0.5);
      if (h[0].length > 27 && h[1].length > 27) list = [...h, ...list.slice(1)];
    }
    for (const P of list) { const c = middle(P), k = bits.length; bits.push({ of, c }); for (let i = 0; i < P.length; i += 3) { all.push(P[i] - c.x, P[i + 1] - c.y, P[i + 2] - c.z); bone.push(k); } }
  });
  // for their shadows eight faces a splinter are enough: the six points where it reaches furthest
  const few = [], fewBone = []; for (let k = 0, i = 0; k < bits.length; k++) { const far = Array.from({ length: 6 }, () => [-9, null]); for (; bone[i] === k; i++) { const q = [all[i * 3], all[i * 3 + 1], all[i * 3 + 2]]; for (let c = 0; c < 6; c++) { const d = q[c >> 1] * (c & 1 ? -1 : 1); if (d > far[c][0]) far[c] = [d, q]; } } for (let c = 0; c < 8; c++) for (const q of [far[c & 1], far[2 + (c >> 1 & 1)], far[4 + (c >> 2)]]) { few.push(...q[1]); fewBone.push(k); } }
  return (CUTS[of] = { shells, bits, geo: geometry(all, bone), few: geometry(few, fewBone) });
}

export class Wreck {
  // hit: { at: where, by: 'cut' | …, n: normal of the plane it was cut in, v: how the blade moved, power, done: called when the halves break }
  constructor(scene, mat, meshes, dir, hit = {}, up = 1, end = 0) {
    const C = prepare(meshes, hit.of); this.scene = scene; this.mat = mat; this.meshes = meshes; this.t = 0; this.up = up; this.end = end = end || GROUND.y; this.life = 1.7; this.hit = hit; const at = hit.at || V().setFromMatrixPosition(meshes[1].matrixWorld), pw = hit.power || 1, p = V(), q = new THREE.Quaternion(), s = V();
    this.list = C.bits.map((b) => {
      const o = new THREE.Object3D(); meshes[b.of].matrixWorld.decompose(p, q, s); o.position.copy(b.c).applyMatrix4(meshes[b.of].matrixWorld); o.quaternion.copy(q); o.scale.copy(s); o.matrixAutoUpdate = false;
      const r = V().subVectors(o.position, at), l = r.length(), near = Math.exp(-l * l / 0.16), rnd = () => Math.random() - 0.5;
      const v = V().set(rnd() * 0.9, (0.35 + Math.random() * 0.8) * up, rnd() * 0.9).addScaledVector(dir, (0.55 + 2.3 * near) * pw).addScaledVector(r, (0.5 + 1.5 * near) / Math.max(0.12, l)), w = V().set(rnd(), rnd(), rnd()).multiplyScalar(5 + 9 * near);
      // what broke him can be read from the way he goes: a blast throws him outward from where it was, a weight the height of a house carries all of him along, a falling stalk presses him to the ground
      if (hit.by === 'boom' && hit.from) { const o2 = V().subVectors(o.position, hit.from), m = Math.max(0.2, o2.length()); v.set(rnd(), rnd() + 0.9, rnd()).multiplyScalar(0.9).addScaledVector(o2, (3 + 1.8 / m) * (0.75 + Math.random() * 0.5) / m); w.multiplyScalar(1.5); }
      else if (hit.by === 'pendulum') { v.set(rnd() * 0.8, 0.5 + Math.random() * 1.1, rnd() * 0.8).addScaledVector(dir, 3.3 + Math.random() * 1.1); w.multiplyScalar(0.5); }
      else if (hit.by === 'bamboo') { const a = Math.random() * 6.283, out = 0.8 + Math.random() * 1.5; v.set(Math.cos(a) * out, -1.6 - Math.random(), Math.sin(a) * out).addScaledVector(dir, 0.6); w.multiplyScalar(0.7); }
      return { mesh: o, bit: b, v, w, v0: v.clone(), w0: w.clone(), wait: ['boom', 'pendulum', 'bamboo'].includes(hit.by) ? 0 : Math.max(0, l - 0.16) * 0.16, s: s.x, from: null };
    });
    this.skin = new THREE.SkinnedMesh(C.geo, mat); this.skin.bind(new THREE.Skeleton(this.list.map((d) => d.mesh), this.list.map(() => I)), I); this.skin.frustumCulled = false; scene.add(this.skin);
    this.dark = shadowMat(); { const u = this.dark.userData.u; u.uGround.value = u.uFoot.value = end; u.uUp.value = up; } this.shadow = shadowOf(this.skin, this.dark); this.shadow.geometry = C.few; this.skin.add(this.shadow);   // what lies on the floor and what still flies: you see how high
    if (hit.by === 'cut' && up > 0) this.part(C, at, dir); if (!this.halves) this.update(0.022);   // already open in the very frame it was hit, while the blow is held
    this.write();
  }
  write() { for (const d of this.list) { d.mesh.updateMatrix(); d.mesh.matrixWorld.copy(d.mesh.matrix); } }

  // two halves, each a solid with a clean face
  part(C, at, dir) {
    const n = this.hit.n.clone().normalize(), d = n.dot(at), A = [], B = [], b = V(), c = V();
    C.shells.forEach((T, i) => {   // most pieces lie wholly on one side: they go over as they are
      const e = this.meshes[i].matrixWorld.elements, W = new Float32Array(T.length); let lo = 9, hi = -9;
      for (let k = 0; k < T.length; k += 3) { const x = T[k], y = T[k + 1], z = T[k + 2], X = W[k] = e[0] * x + e[4] * y + e[8] * z + e[12], Y = W[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13], Z = W[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14], s = n.x * X + n.y * Y + n.z * Z - d; if (s < lo) lo = s; if (s > hi) hi = s; }
      if (lo >= 0) A.push(W); else if (hi <= 0) B.push(W); else { const [f, g] = split(W, n, d); A.push(f); B.push(g); }
    });
    const size = (L) => L.reduce((s, x) => s + x.length, 0), join = (L) => { const o = new Float32Array(size(L)); let k = 0; for (const x of L) { o.set(x, k); k += x.length; } return o; }, P = join(A), Q = join(B);
    if (Math.min(P.length, Q.length) < 0.08 * (P.length + Q.length)) return;   // only a finger: it just breaks
    const front = middle(P).y > middle(Q).y, slide = DOWN.clone().addScaledVector(n, n.y).multiplyScalar(0.9).add(V().copy(dir).addScaledVector(n, -dir.dot(n)).multiplyScalar(0.7)).normalize(), axis = b.crossVectors(DOWN, slide).lengthSq() > 1e-4 ? b.clone().normalize().negate() : c.crossVectors(n, slide).clone().normalize();
    const half = (T) => { const m = middle(T); for (let i = 0; i < T.length; i += 3) { T[i] -= m.x; T[i + 1] -= m.y; T[i + 2] -= m.z; } const o = new THREE.Mesh(geometry(T), this.mat); o.position.copy(m); o.frustumCulled = false; o.add(shadowOf(o, this.dark)); this.scene.add(o); return { o, m }; };
    this.halves = { up: half(front ? P : Q), low: half(front ? Q : P), n: front ? n : n.clone().negate(), d: front ? d : -d, slide, axis, t: 0 }; this.skin.visible = false;
  }
  slip(gdt) {
    const h = this.halves, k = Math.min(1, (h.t = Math.max(0, h.t + gdt)) / 0.8), e = Math.pow(k, 1.7);
    h.up.o.position.copy(h.up.m).addScaledVector(h.slide, 0.012 + 0.3 * e).addScaledVector(h.n, 0.006 + 0.02 * k); h.up.o.quaternion.setFromAxisAngle(h.axis, 0.42 * e * k); h.low.o.quaternion.setFromAxisAngle(h.axis, -0.07 * e);
    if (k < 1) return false;
    // both let go; every splinter goes with the half it belongs to
    for (const q of this.list) { const top = q.mesh.position.dot(h.n) > h.d, H = top ? h.up : h.low; q.mesh.position.sub(H.m).applyQuaternion(H.o.quaternion).add(H.o.position); q.mesh.quaternion.premultiply(H.o.quaternion); q.v.multiplyScalar(0.55); if (top) q.v.addScaledVector(h.slide, 0.9); q.wait *= 0.35; }
    this.drop(); this.skin.visible = true; this.hit.done?.(h.up.o.position); return true;
  }
  drop() { const h = this.halves; if (!h) return; for (const x of [h.up, h.low]) { x.o.parent?.remove(x.o); x.o.geometry.dispose(); } this.halves = null; }
  // true when nothing is left. keep: they fall, but do not vanish
  update(gdt, keep = false) {
    if (this.halves) { if (!this.slip(gdt)) return false; } else this.t += gdt;
    const f = keep ? 1 : Math.min(1, Math.max(0, (this.life - this.t) / (this.life * 0.4)));
    for (const d of this.list) {
      if (d.wait > 0) { d.wait -= gdt; continue; } const p = d.mesh.position; d.v.y -= 4.4 * gdt * this.up; p.addScaledVector(d.v, gdt);
      if ((p.y - this.end) * this.up < 0.025) { p.y = this.end + 0.025 * this.up; d.v.y *= -0.28; d.v.x *= 0.62; d.v.z *= 0.62; d.w.multiplyScalar(0.55); }
      d.mesh.rotation.x += d.w.x * gdt; d.mesh.rotation.y += d.w.y * gdt; d.mesh.rotation.z += d.w.z * gdt; d.mesh.scale.setScalar(Math.max(0.001, d.s * smooth(f)));
    }
    this.write(); return this.t >= this.life;
  }
  // the other way round: from where they lie, back into a body. k 0…1
  gather(k, meshes) {
    if (this.halves) { this.drop(); this.skin.visible = true; } const p = V(), q = new THREE.Quaternion(), s = V(), g = V();
    for (const d of this.list) { d.from ||= { p: d.mesh.position.clone(), q: d.mesh.quaternion.clone(), late: Math.random() }; const e = smooth(k * 1.4 - d.from.late * 0.4), M = meshes[d.bit.of].matrixWorld; M.decompose(p, q, s); g.copy(d.bit.c).applyMatrix4(M); d.mesh.position.lerpVectors(d.from.p, g, e); d.mesh.position.y += Math.sin(Math.PI * e) * 0.22; d.mesh.quaternion.slerpQuaternions(d.from.q, q, e); d.mesh.scale.copy(s); }
    this.write();
  }
  // time runs backwards: they draw together again, almost to a body (what is broken stays broken; to 1: until it is whole)
  unwind(gdt, to = 0.8) { if (this.halves) { this.slip(-gdt); return; } this.top ??= Math.max(0.05, this.t); this.t = Math.max(0, this.t - gdt); this.gather(to * (1 - this.t / this.top), this.meshes); }
  // … and forwards once more: they fall again
  rewound() { if (this.top === undefined) return; this.top = undefined; for (const d of this.list) { d.from = null; d.wait = 0; d.v.copy(d.v0); d.w.copy(d.w0); } }
  remove() { this.drop(); this.skin.parent?.remove(this.skin); this.skin.skeleton.dispose(); this.dark.dispose(); }
}
