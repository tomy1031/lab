// world/flora/field.js — draws the plants that matter from where you stand. Every plant type used to be one mesh for
// the whole island; now a type is a PlantSet (all its places) and the field copies only the ones around the view into
// small InstancedMeshes: the full model close by, the lighter redraw (geo.lod) further out, the big shapes far away.
// The copy runs when you have moved a little or turned some degrees, with a margin wider than that, so nothing is
// missing at the edge of the view; the small plants grow in over the last metres (uFade in flora.js), so nothing pops.
//
// To the rest of the game a PlantSet looks like the InstancedMesh it replaces: node.mesh.setMatrixAt(node.index, m).
import * as THREE from 'three';

const MOVE = 1.6, TURN = 0.2, MARGIN = 0.34; // metres / radians between two copies; the extra half angle

class Layer {
  constructor(scene, geo, mat, cap, { name, cast = false, receive = true }) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.name = name; this.mesh.castShadow = cast; this.mesh.receiveShadow = receive;
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.M = this.mesh.instanceMatrix.array; this.C = this.mesh.instanceColor.array;
    this.ids = new Int32Array(cap).fill(-1);
    this.n = 0; this.changed = false;
    scene.add(this.mesh);
  }
  put(id, mats, i, cols, k) {
    const n = this.n++;
    if (this.ids[n] === id && !this.force) return;
    this.ids[n] = id; this.changed = true;
    const M = this.M, C = this.C;
    for (let q = 0, a = n * 16, b = i * 16; q < 16; q++) M[a + q] = mats[b + q];
    C[n * 3] = cols[i * 3] * k[0]; C[n * 3 + 1] = cols[i * 3 + 1] * k[1]; C[n * 3 + 2] = cols[i * 3 + 2] * k[2];
  }
  flush() {
    const m = this.mesh, n = this.n;
    if (this.changed && n) {
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true;
      m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true;
    }
    m.count = n; m.visible = n > 0; this.changed = false;
  }
}

const meanColor = (geo) => { const c = geo.attributes.color.array, o = [0, 0, 0]; for (let i = 0; i < c.length; i++) o[i % 3] += c[i]; return o.map((v) => v / (c.length / 3)); };
const ONE = [1, 1, 1];

export class PlantSet {
  constructor(field, id, n, { d0, d1, far, pad }) {
    this.field = field; this.id = id; this.n = n;
    this.mat = new Float32Array(n * 16); this.col = new Float32Array(n * 3); this.level = new Uint8Array(n); this.off = new Uint8Array(n); // off: under a hut or a camp fire
    this.d0 = d0; this.d1 = d1; this.far = far; this.pad = pad;
    this.layers = [null, null, null]; this.tint = [ONE, ONE, ONE];
    const f = field;
    this.instanceMatrix = { set needsUpdate(v) { f.dirty = true; } };
    this.instanceColor = { set needsUpdate(v) { f.dirty = true; } };
  }
  setMatrixAt(i, m) { m.toArray(this.mat, i * 16); this.field.dirty = true; }
  getMatrixAt(i, m) { return m.fromArray(this.mat, i * 16); }
  setColorAt(i, c) { c.toArray(this.col, i * 3); }
  getColorAt(i, c) { return c.fromArray(this.col, i * 3); }
}

export class PlantField {
  constructor(scene, { reach = 1, shadows = false } = {}) {
    this.fine = 1; // > 1: better models further out (the title's view from the air)
    this.scene = scene; this.reach = reach; this.shadows = shadows;
    this.sets = []; this.layers = []; this.extra = [];
    this.view = { x: 1e9, z: 1e9, fx: 0, fz: -1, cos: -1, yaw: 0, half: 0 };
    this.dirty = true; this.copies = 0;
    this.dir = new THREE.Vector3();
  }

  /**
   * one plant kind: variants [{ geo, n }] → PlantSets. o: { name, mat (near), view: [near until, middle until, gone by]
   * in metres (0 = for ever), mids / fars: how many redrawn variants stand for all, group(v) → far class, cast, pad }
   */
  addKind(vars, o) {
    const [a, b, c] = o.view, k = this.reach, inf = (v) => (v ? v * k : 1e9);
    const sets = vars.map(({ n }) => new PlantSet(this, this.sets.length + this._n(), n, { d0: inf(a), d1: inf(b), far: inf(c), pad: o.pad ?? 1.5 }));
    for (const s of sets) s.solid = !!o.solid;
    const live = vars.map((v, i) => i).filter((i) => vars[i].n);
    for (const i of live) {
      this.sets.push(sets[i]);
      sets[i].layers[0] = this._layer(vars[i].geo, o.mat, vars[i].n, { name: `${o.name}#${i}`, cast: !!o.cast });
    }
    const share = (lv, count) => {
      // the biggest variants of each class are redrawn; the others borrow the nearest colour and tint it
      const cls = new Map();
      for (const i of live) { const g = o.group ? o.group(i) : 0; (cls.get(g) || cls.set(g, []).get(g)).push(i); }
      for (const list of cls.values()) {
        const m = Math.max(1, Math.round((count * list.length) / live.length)), rep = list.slice().sort((p, q) => vars[q].n - vars[p].n).slice(0, count >= live.length ? list.length : m);
        const mean = new Map(list.map((i) => [i, meanColor(vars[i].geo.lod?.(2) || vars[i].geo)])); // of the leaves, without flowers and berries
        const reps = rep.map((i) => ({ i, geo: vars[i].geo.lod?.(lv), cap: 0, col: null })).filter((r) => r.geo);
        if (!reps.length) continue;
        const pick = list.map((i) => { let best = reps[0], bd = 1e9; for (const r of reps) { const p = mean.get(i), q = mean.get(r.i), d = r.i === i ? -1 : Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); if (d < bd) { bd = d; best = r; } } best.cap += vars[i].n; return [i, best]; });
        for (const r of reps) if (r.cap) r.layer = this._layer(r.geo, o.mat, r.cap, { name: `${o.name}~${lv}#${r.i}` });
        for (const [i, r] of pick) { sets[i].layers[lv] = r.layer; if (r.i !== i) { const p = mean.get(i), q = mean.get(r.i); sets[i].tint[lv] = p.map((v, x) => v / Math.max(0.02, q[x])); } }
      }
    };
    if (o.mids && a) share(1, o.mids);
    if (o.fars && b) share(2, o.fars);
    for (const v of vars) if (v.geo.lod) v.geo.lod = null; // the recipe is not needed any more
    return sets;
  }
  _n() { this._id = (this._id || 0) + 1; return this._id * 100; }
  _layer(geo, mat, cap, o) { const l = new Layer(this.scene, geo, mat, cap, o); this.layers.push(l); return l; }

  /** nothing small grows where inside(x, z) says so (bare ground under buildings and fires) */
  clear(inside) {
    for (const s of this.sets) if (!s.solid) for (let i = 0; i < s.n; i++) s.off[i] = inside(s.mat[i * 16 + 12], s.mat[i * 16 + 14]) ? 1 : 0;
    this.dirty = true;
  }

  /** half the width of what the headset / the screen shows, as an angle on the ground plane */
  halfAngle(camera, xr) {
    let th = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect, tv = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    if (xr) for (const c of xr.cameras) { const e = c.projectionMatrix.elements; if (e[0]) { th = Math.max(th, (1 + Math.abs(e[8])) / e[0]); tv = Math.max(tv, (1 + Math.abs(e[9])) / e[5]); } }
    const p = Math.asin(THREE.MathUtils.clamp(Math.abs(this.dir.y), 0, 1));
    return Math.min(Math.PI, Math.atan2(th, Math.cos(p) - tv * Math.sin(p)) + MARGIN);
  }

  /** every frame: copy again if the view has moved on */
  update(pos, camera, renderer) {
    const v = this.view;
    camera.getWorldDirection(this.dir);
    const xr = renderer?.xr?.isPresenting ? renderer.xr.getCamera() : null;
    const flat = Math.hypot(this.dir.x, this.dir.z);
    const yaw = flat > 0.05 ? Math.atan2(this.dir.x, this.dir.z) : v.yaw;
    const half = this.halfAngle(camera, xr);
    let turn = Math.abs(yaw - v.yaw); if (turn > Math.PI) turn = 2 * Math.PI - turn;
    if (!this.dirty && Math.hypot(pos.x - v.x, pos.z - v.z) < MOVE && turn < TURN && Math.abs(half - v.half) < 0.12) return;
    v.x = pos.x; v.z = pos.z; v.yaw = yaw; v.half = half; v.fx = Math.sin(yaw); v.fz = Math.cos(yaw); v.cos = Math.cos(half);
    this.copy();
  }

  copy() {
    const v = this.view, W = this.fine, force = this.dirty; this.dirty = false; this.copies++;
    for (const l of this.layers) { l.n = 0; l.force = force; }
    for (const s of this.sets) {
      const M = s.mat, far2 = s.far * s.far, L = s.layers, keep = s.layers[0].mesh.castShadow && this.shadows ? 34 : 7, keep2 = keep * keep;
      const mid = L[1] || L[0], last = L[2] || mid;
      for (let i = 0; i < s.n; i++) {
        const a = i * 16;
        if (M[a + 5] === 0 || s.off[i]) continue; // gathered / built over
        const dx = M[a + 12] - v.x, dz = M[a + 14] - v.z, d2 = dx * dx + dz * dz;
        if (d2 > far2) continue;
        const d = Math.sqrt(d2);
        if (d2 > keep2 && dx * v.fx + dz * v.fz + s.pad < v.cos * d) continue;
        // stay with the model you have for a while, so that a step back and forth does not flicker
        const was = s.level[i];
        const lv = d < s.d0 * W * (was === 0 ? 1.1 : 1) ? 0 : d < s.d1 * W * (was < 2 ? 1.08 : 1) ? 1 : 2;
        s.level[i] = lv;
        (lv === 0 ? L[0] : lv === 1 ? mid : last).put(s.id * 4096 + i, M, i, s.col, s.tint[lv === 2 && !L[2] ? 1 : lv]);
      }
    }
    for (const l of this.layers) l.flush();
    for (const e of this.extra) e.copy(v, force);
  }
}
