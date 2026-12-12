// js/world/blueprint.js — Dragon Quest Builders-style Real 3x3x3 Voxel House Blueprint!
// Step 0: Player lays down the "📜 House Blueprint" scroll on flat ground (default or chosen 3x3 spot!).
// Steps 1-4: Player hand-builds all 24 real voxels directly onto the glowing 3D blueprint hologram:
//   Layer 1 (dy=0): 7 cream_plush lower walls (open front doorway at dx=1, dz=2)
//   Layer 2 (dy=1): 7 pink_plush upper walls (2-block-tall walkable doorway at dx=1, dz=2)
//   Layer 3 (dy=2): 9 roof_block pastel roof blocks (complete 3x3 roof)
//   Layer 4 (dy=0): 1 warm lantern inside at (dx=1, dy=0, dz=1) glowing through the doorway!
import { ITEMS } from '../core/constants.js';

export const DEFAULT_BLUEPRINT_ORIGIN = { x: -3, y: 1, z: -4 };

export const HOUSE_BLUEPRINT_LAYERS = [
  {
    id: 'wall_low',
    stepNum: 1,
    itemId: 'cream_plush',
    color: '#FFF4DA',
    kind: 'wall',
    offsets: [
      { dx: 0, dy: 0, dz: 0 },
      { dx: 1, dy: 0, dz: 0 },
      { dx: 2, dy: 0, dz: 0 },
      { dx: 0, dy: 0, dz: 1 },
      { dx: 2, dy: 0, dz: 1 },
      { dx: 0, dy: 0, dz: 2 },
      { dx: 2, dy: 0, dz: 2 },
    ],
  },
  {
    id: 'wall_high',
    stepNum: 2,
    itemId: 'pink_plush',
    color: '#FFB8D6',
    kind: 'wall',
    offsets: [
      { dx: 0, dy: 1, dz: 0 },
      { dx: 1, dy: 1, dz: 0 },
      { dx: 2, dy: 1, dz: 0 },
      { dx: 0, dy: 1, dz: 1 },
      { dx: 2, dy: 1, dz: 1 },
      { dx: 0, dy: 1, dz: 2 },
      { dx: 2, dy: 1, dz: 2 },
    ],
  },
  {
    id: 'roof',
    stepNum: 3,
    itemId: 'roof_block',
    color: '#FFA8CC',
    kind: 'roof',
    offsets: [
      { dx: 0, dy: 2, dz: 0 },
      { dx: 1, dy: 2, dz: 0 },
      { dx: 2, dy: 2, dz: 0 },
      { dx: 0, dy: 2, dz: 1 },
      { dx: 1, dy: 2, dz: 1 },
      { dx: 2, dy: 2, dz: 1 },
      { dx: 0, dy: 2, dz: 2 },
      { dx: 1, dy: 2, dz: 2 },
      { dx: 2, dy: 2, dz: 2 },
    ],
  },
  {
    id: 'lantern',
    stepNum: 4,
    itemId: 'lantern',
    color: '#FFE068',
    kind: 'lantern',
    offsets: [
      { dx: 1, dy: 0, dz: 1 },
    ],
  },
];

export const HOUSE_BLUEPRINT_TOTAL = HOUSE_BLUEPRINT_LAYERS.reduce((sum, l) => sum + l.offsets.length, 0);

const FORBIDDEN_GROUND = new Set(['farm_soil', 'bridge_plank', 'workbench', 'chest']);

/**
 * Validate whether a 3x3 Dragon Quest Builders blueprint mat can be laid at `origin = { x, y, z }`
 * (footprint spans x..x+2, z..z+2 resting on ground at y-1).
 */
export function canPlaceHouseBlueprint(voxelWorld, origin, landmarks = [], resources = []) {
  if (!voxelWorld || !origin) return { ok: false, reason: 'invalid' };
  const ox = Math.floor(origin.x);
  const oy = Math.floor(origin.y);
  const oz = Math.floor(origin.z);

  // 1. All 9 footprint cells must have solid, level ground underneath (and not farm/bridge/workbench!)
  for (let dx = 0; dx < 3; dx++) {
    for (let dz = 0; dz < 3; dz++) {
      const ground = voxelWorld.get(ox + dx, oy - 1, oz + dz);
      if (!ground || FORBIDDEN_GROUND.has(ground.id)) {
        return { ok: false, reason: 'uneven' };
      }
      // Make sure no locked story block (workbench/chest/etc.) occupies the 3x3x3 build volume
      for (let dy = 0; dy < 3; dy++) {
        const blk = voxelWorld.get(ox + dx, oy + dy, oz + dz);
        if (blk && blk.locked) return { ok: false, reason: 'blocked' };
      }
    }
  }

  // 2. Keep clear of existing cottages, windmills, market stalls & workbench area
  const cx = ox + 1.5;
  const cz = oz + 1.5;
  for (const lm of landmarks || []) {
    if (lm.kind === 'bunting' || lm.kind === 'waterfall') continue;
    const minDist = lm.kind === 'cottage' ? 4.1 : 3.2;
    if (Math.hypot(cx - lm.x, cz - lm.z) < minDist) {
      return { ok: false, reason: 'landmark' };
    }
  }
  for (const res of resources || []) {
    if (Math.hypot(cx - res.x, cz - res.z) < 2.2) {
      return { ok: false, reason: 'resource' };
    }
  }

  return { ok: true, origin: { x: ox, y: oy, z: oz } };
}

/**
 * Snap a ground hit `{ placeX, placeY, placeZ }` into a clean 3x3 blueprint origin.
 * If aiming anywhere inside the Starter Village sunny House Plot, snaps neatly to DEFAULT_BLUEPRINT_ORIGIN!
 */
export function computeBlueprintOriginFromHit(hit) {
  if (!hit) return null;
  const px = hit.placeX;
  const py = hit.placeY;
  const pz = hit.placeZ;
  if (py === DEFAULT_BLUEPRINT_ORIGIN.y && px >= -5 && px <= 0 && pz >= -6 && pz <= -1) {
    return { ...DEFAULT_BLUEPRINT_ORIGIN };
  }
  return { x: px - 1, y: py, z: pz - 1 };
}

function cellSatisfied(voxelWorld, layer, wx, wy, wz) {
  const blk = voxelWorld?.get?.(wx, wy, wz);
  if (!blk) return false;
  if (layer.kind === 'lantern') {
    return !!ITEMS[blk.id]?.isLamp;
  }
  return !ITEMS[blk.id]?.isLamp;
}

/**
 * Evaluate the real 3x3x3 voxel house progress directly from VoxelWorld at `origin`.
 * Returns `placed: false` if the player hasn't laid down their House Blueprint scroll yet!
 */
export function evaluateHouseBlueprint(voxelWorld, origin = null) {
  if (!origin) {
    return {
      placed: false,
      origin: null,
      doneCount: 0,
      totalCount: HOUSE_BLUEPRINT_TOTAL,
      complete: false,
      activeLayerIndex: -1,
      activeLayer: null,
      missingInActiveLayer: [],
      layerStats: HOUSE_BLUEPRINT_LAYERS.map((l) => ({
        ...l,
        placed: 0,
        total: l.offsets.length,
        remaining: l.offsets.length,
        complete: false,
      })),
    };
  }

  const ox = Math.floor(origin.x);
  const oy = Math.floor(origin.y);
  const oz = Math.floor(origin.z);
  let doneCount = 0;
  let activeLayerIndex = -1;
  let missingInActiveLayer = [];
  const layerStats = [];

  for (let i = 0; i < HOUSE_BLUEPRINT_LAYERS.length; i++) {
    const layer = HOUSE_BLUEPRINT_LAYERS[i];
    let placed = 0;
    const missing = [];
    for (const o of layer.offsets) {
      const wx = ox + o.dx;
      const wy = oy + o.dy;
      const wz = oz + o.dz;
      if (cellSatisfied(voxelWorld, layer, wx, wy, wz)) {
        placed += 1;
        doneCount += 1;
      } else {
        missing.push({
          x: wx,
          y: wy,
          z: wz,
          itemId: layer.itemId,
          color: layer.color,
          kind: layer.kind,
        });
      }
    }
    const stat = {
      ...layer,
      placed,
      total: layer.offsets.length,
      remaining: missing.length,
      complete: missing.length === 0,
    };
    layerStats.push(stat);
    if (activeLayerIndex === -1 && missing.length > 0) {
      activeLayerIndex = i;
      missingInActiveLayer = missing;
    }
  }

  return {
    placed: true,
    origin: { x: ox, y: oy, z: oz },
    doneCount,
    totalCount: HOUSE_BLUEPRINT_TOTAL,
    complete: doneCount >= HOUSE_BLUEPRINT_TOTAL,
    activeLayerIndex,
    activeLayer: activeLayerIndex >= 0 ? layerStats[activeLayerIndex] : null,
    missingInActiveLayer,
    layerStats,
  };
}
