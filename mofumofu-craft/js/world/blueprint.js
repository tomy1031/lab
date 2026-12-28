// js/world/blueprint.js — Dragon Quest Builders-style Real 3x3x3 Voxel House Blueprint (+ the story's later buildings, at the end)!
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
 * How far a build has come, read straight from the blocks that stand at `origin`.
 * Returns `placed: false` if there is no origin yet (the House Blueprint scroll is still in the bag).
 */
export function evaluateBuild(voxelWorld, layers, origin = null) {
  const totalCount = layers.reduce((sum, l) => sum + l.offsets.length, 0);
  if (!origin) {
    return {
      placed: false,
      origin: null,
      doneCount: 0,
      totalCount,
      complete: false,
      activeLayerIndex: -1,
      activeLayer: null,
      missingInActiveLayer: [],
      layerStats: layers.map((l) => ({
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

  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const missing = [];
    for (const o of layer.offsets) {
      const x = ox + o.dx, y = oy + o.dy, z = oz + o.dz;
      if (cellSatisfied(voxelWorld, layer, x, y, z)) doneCount += 1;
      else missing.push({ x, y, z, itemId: layer.itemId, color: layer.color, kind: layer.kind });
    }
    layerStats.push({
      ...layer,
      placed: layer.offsets.length - missing.length,
      total: layer.offsets.length,
      remaining: missing.length,
      complete: missing.length === 0,
    });
    if (activeLayerIndex === -1 && missing.length > 0) {
      activeLayerIndex = i;
      missingInActiveLayer = missing;
    }
  }

  return {
    placed: true,
    origin: { x: ox, y: oy, z: oz },
    doneCount,
    totalCount,
    complete: doneCount >= totalCount,
    activeLayerIndex,
    activeLayer: activeLayerIndex >= 0 ? layerStats[activeLayerIndex] : null,
    missingInActiveLayer,
    layerStats,
  };
}

export function evaluateHouseBlueprint(voxelWorld, origin = null) {
  return evaluateBuild(voxelWorld, HOUSE_BLUEPRINT_LAYERS, origin);
}

// ---- The story's other buildings: a fixed spot on the friend's island, ghosts already there, blocks handed to you. ----

/** 'x' marks a block; rows run along z, letters along x. */
function plan(dy, rows) {
  const out = [];
  rows.forEach((row, dz) => { for (let dx = 0; dx < row.length; dx++) if (row[dx] === 'x') out.push({ dx, dy, dz }); });
  return out;
}
const layer = (id, itemId, ...plans) => ({ id, itemId, color: ITEMS[itemId].color, kind: ITEMS[itemId].isLamp ? 'lantern' : 'wall', offsets: plans.flat() });

export const STORY_BUILDS = {
  // Yuzu's foot bath: a stone rim round warm tiles, a cloud roof at the back.
  q2_4_hotspring: {
    origin: { x: -48, y: 3, z: -2 }, w: 4, h: 4, d: 3,
    layers: [
      layer('rim', 'soft_stone', plan(0, ['xxxx', 'x..x', 'xxxx'])),
      layer('bath', 'spring_tile', plan(0, ['....', '.xx.', '....'])),
      layer('posts', 'wood_plank', plan(1, ['x...', '....', 'x...']), plan(2, ['x...', '....', 'x...'])),
      layer('roof', 'cloud_block', plan(3, ['xx..', 'xx..', 'xx..'])),
      layer('lamps', 'lantern', plan(1, ['...x', '....', '...x'])),
    ],
  },
  // Miruku's giant cake: mint, cream, strawberry, one candle.
  q3_2_bakery: {
    origin: { x: -42, y: 5, z: -24 }, w: 3, h: 4, d: 3,
    layers: [
      layer('sponge', 'mint_plush', plan(0, ['xxx', 'x.x', 'xxx'])),
      layer('cream', 'cream_plush', plan(1, ['xxx', 'x.x', 'xxx'])),
      layer('berry', 'pink_plush', plan(2, ['.x.', 'xxx', '.x.'])),
      layer('candle', 'lantern', plan(3, ['...', '.x.', '...'])),
    ],
  },
  // Popo's star lighthouse: its light turns over the northern sky afterwards.
  q4_2_aurora: {
    origin: { x: 24, y: 8, z: -50 }, w: 3, h: 6, d: 3,
    layers: [
      layer('base', 'soft_stone', plan(0, ['xxx', 'x.x', 'xxx'])),
      layer('tower', 'lavender_plush', plan(1, ['.x.', 'xxx', '.x.']), plan(2, ['...', '.x.', '...'])),
      layer('deck', 'cream_plush', plan(3, ['.x.', 'xxx', '.x.'])),
      layer('light', 'lantern', plan(4, ['...', '.x.', '...'])),
      layer('star', 'star_block', plan(5, ['...', '.x.', '...'])),
    ],
  },
};
