// js/world/voxel.js — Voxel world data store, base+delta tracking, fast 3D DDA raycast & collision helpers.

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
    this.dirty = true;
    this.version = 0;
  }

  /** Lock current blocks as the procedural base terrain (call once after island generation). */
  commitBase() {
    this.baseBlocks.clear();
    for (const [k, v] of this.blocks.entries()) {
      this.baseBlocks.set(k, { ...v });
    }
  }

  get(x, y, z) {
    return this.blocks.get(voxelKey(Math.floor(x), Math.floor(y), Math.floor(z))) || null;
  }

  has(x, y, z) {
    return this.blocks.has(voxelKey(Math.floor(x), Math.floor(y), Math.floor(z)));
  }

  set(x, y, z, id, rot = 0, dye = null, locked = false) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const k = voxelKey(ix, iy, iz);
    if (!id) {
      if (this.blocks.delete(k)) {
        this.dirty = true;
        this.version += 1;
      }
      return null;
    }
    const entry = { id, rot: rot & 3, dye: dye || null, locked: !!locked };
    this.blocks.set(k, entry);
    this.dirty = true;
    this.version += 1;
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
    this.dirty = true;
    this.version += 1;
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
    this.dirty = true;
    this.version += 1;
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
    for (const [k, v] of this.baseBlocks.entries()) {
      this.blocks.set(k, { ...v });
    }
    for (const d of deltas) {
      const [x, y, z, id, rot, dye] = d;
      if (!id) this.blocks.delete(voxelKey(x, y, z));
      else this.blocks.set(voxelKey(x, y, z), { id, rot: rot || 0, dye: dye || null, locked: false });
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
