// js/world/blocks.js — Draws every pillow block. Only faces that touch the air exist, one instance each, grouped by island:
// near islands use the puffy pillow face, far ones the same face as a flat square with the same shading.
import * as THREE from 'three';
import { DYE_COLORS, ISLANDS, ITEMS } from '../core/constants.js';
import { ITEM_IDS, cellIndex } from './voxel.js';

// Face order: +x, -x, +y, -y, +z, -z. u and v are the directions of the picture on that face.
const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const U = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [-1, 0, 0]];
const V = [[0, 1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [0, 1, 0], [0, 1, 0]];
const EDGE = DIR.map((_, f) => [V[f], U[f].map((a) => -a), V[f].map((a) => -a), U[f]]);
const TINTED = new Set(['cream_plush', 'sky_plush', 'lavender_plush', 'peach_plush', 'mint_plush', 'macaron_block', 'spring_tile']);
const NEAR = 22, NEAR_OUT = 26;

const HALF = 128;
const REGION = new Uint8Array(HALF * 2 * HALF * 2).fill(255);
/** Which island a column of the world belongs to. */
export function regionOf(x, z) {
  const k = (Math.max(0, Math.min(255, Math.floor(z) + HALF)) * HALF * 2) + Math.max(0, Math.min(255, Math.floor(x) + HALF));
  if (REGION[k] !== 255) return REGION[k];
  let best = 0, bd = Infinity;
  for (let i = 0; i < ISLANDS.length; i++) {
    const c = ISLANDS[i].center, d = Math.hypot(x - c.x, z - c.z) - ISLANDS[i].radius;
    if (d < bd) { bd = d; best = i; }
  }
  return (REGION[k] = best);
}

/** The +z face of the pillow cube with a dark seam behind its rim, or one flat square. */
function faceGeometry(pillow, near) {
  const g = new THREE.BufferGeometry();
  const pos = [], uv = [], nrm = [], back = [], index = [];
  if (near) {
    const p = pillow.attributes.position, t = pillow.attributes.uv, grp = pillow.groups[4], ids = new Map();
    for (let i = grp.start; i < grp.start + grp.count; i++) {
      const s = pillow.index.getX(i);
      if (!ids.has(s)) {
        ids.set(s, ids.size);
        pos.push(p.getX(s), p.getY(s), p.getZ(s)); uv.push(t.getX(s), t.getY(s)); nrm.push(0, 0, 1); back.push(0, 0);
      }
      index.push(ids.get(s));
    }
    const o = pos.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x * 0.43, y * 0.43, 0.3); uv.push(0.5, 0.5); nrm.push(0, 0, 1); back.push(x, y); }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  } else {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x * 0.5, y * 0.5, 0.496); uv.push(0.5 + x * 0.5505, 0.5 + y * 0.5505); nrm.push(0, 0, 1); back.push(0, 0); }
    index.push(0, 1, 2, 0, 2, 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aBack', new THREE.Float32BufferAttribute(back, 2));
  g.setIndex(index);
  return g;
}

export class BlockField {
  constructor(world, kit, pillow) {
    this.world = world;
    this.kit = kit;
    this.group = new THREE.Group();
    this.nearGeo = faceGeometry(pillow, true);
    this.farGeo = faceGeometry(pillow, false);
    this.regions = ISLANDS.map((isl) => ({ box: null, near: null, mesh: null, capacity: 0, center: isl.center, radius: isl.radius }));
    this._rot = DIR.map((d, f) => [...U[f], 0, ...V[f], 0, ...d, 0]);
    this._skins = ITEM_IDS.map((id) => (id && ITEMS[id].kind === 'block' ? this._skin(ITEMS[id]) : null));
    this._dyes = [null, ...DYE_COLORS.map((d) => new THREE.Color(d.hex))];
  }

  /** Picture, look and colour of the side, top and bottom of a block. */
  _skin(item) {
    const f = (tex, look = tex, color = null) => ({ layer: this.kit.layerOf(tex), look: this.kit.lookOf(look), color: new THREE.Color(color || '#FFFFFF') });
    if (item.id === 'grass') return [f('grass'), f('grassTop'), f('white', 'white', '#E8C4A0')];
    if (item.id === 'pink_plush') return [f('plush_two_tone'), f('plush_pink_top'), f('plush_cream_bottom')];
    const tint = TINTED.has(item.id) ? item.color : null;
    const s = f(item.texture || 'plush', item.id === 'spring_tile' ? 'spring' : item.texture || 'plush', tint);
    return [s, s, s];
  }

  /** Widen the box that is searched for this island's blocks. */
  grow(x, y, z) {
    const r = this.regions[regionOf(x, z)];
    const b = r.box || (r.box = [x, y, z, x, y, z]);
    if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (z < b[2]) b[2] = z;
    if (x > b[3]) b[3] = x; if (y > b[4]) b[4] = y; if (z > b[5]) b[5] = z;
  }

  rebuild(ri) {
    const r = this.regions[ri], b = r.box, w = this.world;
    if (!b) return;
    const need = r.count ? r.count + 64 : 512;
    let mat = r.matrices?.length >= need * 16 ? r.matrices : new Float32Array(need * 16);
    let col = r.colors?.length >= need * 3 ? r.colors : new Float32Array(need * 3);
    let info = r.infos?.length >= need * 4 ? r.infos : new Uint8Array(need * 4);
    let n = 0;
    for (let x = b[0]; x <= b[3]; x++) {
      for (let z = b[2]; z <= b[5]; z++) {
        if (regionOf(x, z) !== ri) continue;
        for (let y = b[1]; y <= b[4]; y++) {
          const ci = cellIndex(x, y, z);
          const cell = ci < 0 ? 0 : w.cells[ci];
          const skin = this._skins[cell & 127];
          if (!skin) continue;
          const turn = (cell >> 7) & 3, dye = this._dyes[cell >> 9];
          for (let f = 0; f < 6; f++) {
            const d = DIR[f];
            if (w.solid(x + d[0], y + d[1], z + d[2])) continue;
            if (n * 16 >= mat.length) {
              const m2 = new Float32Array(mat.length * 2); m2.set(mat); mat = m2;
              const c2 = new Float32Array(col.length * 2); c2.set(col); col = c2;
              const i2 = new Uint8Array(info.length * 2); i2.set(info); info = i2;
            }
            let seam = 0;
            for (let e = 0; e < 4; e++) {
              const a = EDGE[f][e], nx = x + a[0], ny = y + a[1], nz = z + a[2];
              const s = w.solid(nx + d[0], ny + d[1], nz + d[2]) ? 2 : w.solid(nx, ny, nz) ? 1 : 0;
              seam |= s << (e * 2);
            }
            mat.set(this._rot[f], n * 16);
            mat[n * 16 + 12] = x + 0.5; mat[n * 16 + 13] = y + 0.5; mat[n * 16 + 14] = z + 0.5; mat[n * 16 + 15] = 1;
            const s = skin[f === 2 ? 1 : f === 3 ? 2 : 0], c = dye || s.color;
            col[n * 3] = c.r; col[n * 3 + 1] = c.g; col[n * 3 + 2] = c.b;
            info[n * 4] = s.layer; info[n * 4 + 1] = s.look;
            info[n * 4 + 2] = f === 2 ? (4 - turn) & 3 : f === 3 ? turn : 0;
            info[n * 4 + 3] = seam;
            n++;
          }
        }
      }
    }
    r.count = n;
    if (r.matrices !== mat || !r.mesh) this._mount(r, mat, col, info);
    r.mesh.count = n;
    for (const a of [r.mesh.instanceMatrix, r.mesh.instanceColor, r.info]) {
      a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true;
    }
    const s = r.mesh.boundingSphere || (r.mesh.boundingSphere = new THREE.Sphere());
    s.center.set((b[0] + b[3] + 1) / 2, (b[1] + b[4] + 1) / 2, (b[2] + b[5] + 1) / 2);
    s.radius = Math.hypot(b[3] - b[0] + 1, b[4] - b[1] + 1, b[5] - b[2] + 1) / 2;
  }

  _mount(r, mat, col, info) {
    if (r.mesh) { this.group.remove(r.mesh); r.mesh.dispose(); r.geos.forEach((g) => g.dispose()); }
    r.matrices = mat; r.colors = col; r.infos = info;
    r.info = new THREE.InstancedBufferAttribute(info, 4);
    r.geos = [this.nearGeo, this.farGeo].map((g) => { const c = new THREE.BufferGeometry(); c.index = g.index; Object.assign(c.attributes, g.attributes); c.setAttribute('aFace', r.info); return c; });
    const m = new THREE.InstancedMesh(r.geos[r.near === false ? 1 : 0], this.kit.faceMaterial, 0);
    m.instanceMatrix = new THREE.InstancedBufferAttribute(mat, 16);
    m.instanceColor = new THREE.InstancedBufferAttribute(col, 3);
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = this.kit.faceDepth;
    m.matrixAutoUpdate = false;
    r.mesh = m;
    this.group.add(m);
  }

  /** Puffy faces around the player, flat ones further out. */
  focus(p) {
    for (const r of this.regions) {
      const d = Math.hypot(p.x - r.center.x, (p.y - r.center.y) * 0.7, p.z - r.center.z) - r.radius;
      const near = d < (r.near ? NEAR_OUT : NEAR);
      if (near !== r.near) { r.near = near; if (r.mesh) r.mesh.geometry = r.geos[near ? 0 : 1]; }
    }
  }
}
