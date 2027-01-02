// js/world/voxel.js — Voxel world data store, base+delta tracking, fast 3D DDA raycast & collision helpers.
import { DYE_COLORS, ITEMS } from '../core/constants.js';

// A dense copy of the world for everything that asks every frame: item number | quarter turns << 7 | dye << 9.
const GX = 224;
const GY = 88;
const GZ = 224;
const OX = 112;
const OY = 24;
const OZ = 112;
export const ITEM_IDS = [null, ...Object.keys(ITEMS)];
const ITEM_NO = new Map(ITEM_IDS.map((id, i) => [id, i]));
const DYE_NO = new Map(DYE_COLORS.map((d, i) => [d.hex, i + 1]));
const SOLID = Uint8Array.from(ITEM_IDS, (id) => (id && ITEMS[id].kind === 'block' ? 1 : 0));

export function cellIndex(x, y, z) {
  const ix = x + OX, iy = y + OY, iz = z + OZ;
  return ix >= 0 && iy >= 0 && iz >= 0 && ix < GX && iy < GY && iz < GZ ? (iy * GZ + iz) * GX + ix : -1;
}

export function voxelKey(x, y, z) {
  return `${x},${y},${z}`;
}

export function parseKey(key) {
  const p = key.split(',');
  return { x: Number(p[0]), y: Number(p[1]), z: Number(p[2]) };
}

export class VoxelWorld {
  constructor() {
    this.blocks = new Map();       // key -> { id, rot, dye, locked? }
    this.baseBlocks = new Map();   // snapshot of generated terrain for compact delta saves
    this.cells = new Uint16Array(GX * GY * GZ);
    this.edits = [];      // [x, y, z, prevId, nextId] since the renderer last looked
    this.reloaded = true; // everything may have changed
    this.dirty = true;
    this.version = 0;
  }

  _touch(x, y, z, prev, next) {
    const i = cellIndex(x, y, z);
    if (i >= 0) this.cells[i] = next ? (ITEM_NO.get(next.id) || 0) | ((next.rot & 3) << 7) | ((DYE_NO.get(next.dye) || 0) << 9) : 0;
    if (!this.reloaded) {
      this.edits.push([x, y, z, prev?.id || null, next?.id || null]);
      if (this.edits.length > 400) this.reloaded = true;
    }
    this.dirty = true;
    this.version += 1;
  }

  /** 0 = air (or a prop), 1 = a full block. */
  solid(x, y, z) {
    const i = cellIndex(x, y, z);
    return i < 0 ? 0 : SOLID[this.cells[i] & 127];
  }

  /** Lock current blocks as the procedural base terrain (call once after island generation). */
  commitBase() {
    this.baseBlocks.clear();
    for (const [k, v] of this.blocks.entries()) {
      this.baseBlocks.set(k, { ...v });
    }
  }

  get(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    const i = cellIndex(x, y, z);
    if (i >= 0 && this.cells[i] === 0) return null;
    return this.blocks.get(voxelKey(x, y, z)) || null;
  }

  has(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    const i = cellIndex(x, y, z);
    return i >= 0 ? this.cells[i] !== 0 : this.blocks.has(voxelKey(x, y, z));
  }

  set(x, y, z, id, rot = 0, dye = null, locked = false) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const k = voxelKey(ix, iy, iz);
    const prev = this.blocks.get(k);
    if (!id) {
      if (this.blocks.delete(k)) this._touch(ix, iy, iz, prev, null);
      return null;
    }
    const entry = { id, rot: rot & 3, dye: dye || null, locked: !!locked };
    this.blocks.set(k, entry);
    this._touch(ix, iy, iz, prev, entry);
    return entry;
  }

  remove(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const k = voxelKey(ix, iy, iz);
    const prev = this.blocks.get(k);
    if (!prev) return null;
    this.blocks.delete(k);
    this._touch(ix, iy, iz, prev, null);
    return prev;
  }

  dye(x, y, z, dyeHex) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const k = voxelKey(ix, iy, iz);
    const cur = this.blocks.get(k);
    if (!cur) return null;
    const prev = { ...cur };
    cur.dye = dyeHex;
    this._touch(ix, iy, iz, cur, cur);
    return { prev, next: { ...cur } };
  }

  /** Export only player modifications relative to generated base islands. */
  exportDeltas() {
    const deltas = [];
    // Additions / changes
    for (const [k, v] of this.blocks.entries()) {
      const b = this.baseBlocks.get(k);
      if (!b || b.id !== v.id || b.rot !== v.rot || b.dye !== v.dye) {
        const { x, y, z } = parseKey(k);
        deltas.push([x, y, z, v.id, v.rot, v.dye || null]);
      }
    }
    // Removals from base
    for (const k of this.baseBlocks.keys()) {
      if (!this.blocks.has(k)) {
        const { x, y, z } = parseKey(k);
        deltas.push([x, y, z, null, 0, null]);
      }
    }
    return deltas;
  }

  /** Reset to generated base islands and apply saved deltas. */
  importDeltas(deltas) {
    this.blocks.clear();
    this.cells.fill(0);
    this.reloaded = true;
    for (const [k, v] of this.baseBlocks.entries()) {
      const { x, y, z } = parseKey(k);
      this.set(x, y, z, v.id, v.rot, v.dye, v.locked);
    }
    for (const d of deltas) {
      const [x, y, z, id, rot, dye] = d;
      if (!id) this.remove(x, y, z);
      else this.set(x, y, z, id, rot || 0, dye || null, false);
    }
    this.dirty = true;
    this.version += 1;
  }

  /**
   * Fast 3D Amanatides-Woo DDA voxel raycast.
   * Blocks occupy [x, x+1] x [y, y+1] x [z, z+1].
   * Returns { x, y, z, nx, ny, nz, block, dist, hitPoint } or null.
   */
  raycast(origin, dir, maxDist = 9.0) {
    const dx = dir.x;
    const dy = dir.y;
    const dz = dir.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return null;
    const ndx = dx / len;
    const ndy = dy / len;
    const ndz = dz / len;

    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = ndx >= 0 ? 1 : -1;
    const stepY = ndy >= 0 ? 1 : -1;
    const stepZ = ndz >= 0 ? 1 : -1;

    const tDeltaX = ndx !== 0 ? Math.abs(1 / ndx) : Infinity;
    const tDeltaY = ndy !== 0 ? Math.abs(1 / ndy) : Infinity;
    const tDeltaZ = ndz !== 0 ? Math.abs(1 / ndz) : Infinity;

    let tMaxX = ndx !== 0 ? ((ndx > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX) : Infinity;
    let tMaxY = ndy !== 0 ? ((ndy > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY) : Infinity;
    let tMaxZ = ndz !== 0 ? ((ndz > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ) : Infinity;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let dist = 0;

    for (let i = 0; i < 64; i++) {
      if (dist > maxDist) return null;
      const b = this.get(x, y, z);
      if (b && dist > 0.05) {
        return {
          x, y, z,
          nx, ny, nz,
          placeX: x + nx,
          placeY: y + ny,
          placeZ: z + nz,
          block: b,
          dist,
          hitPoint: {
            x: origin.x + ndx * dist,
            y: origin.y + ndy * dist,
            z: origin.z + ndz * dist,
          },
        };
      }

      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          x += stepX;
          tMaxX += tDeltaX;
          nx = -stepX; ny = 0; nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          y += stepY;
          tMaxY += tDeltaY;
          nx = 0; ny = -stepY; nz = 0;
        } else {
          dist = tMaxZ;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      }
    }
    return null;
  }

  /** Find walkable floor surface Y at world (wx, wz) near refY (for player walking & teleport landing). */
  findSurfaceY(wx, wz, refY = 10) {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const topSearch = Math.min(20, Math.floor(refY) + 3);
    for (let y = topSearch; y >= -8; y--) {
      if (this.has(ix, y, iz) && !this.has(ix, y + 1, iz)) {
        return y + 1;
      }
    }
    return null;
  }
}
