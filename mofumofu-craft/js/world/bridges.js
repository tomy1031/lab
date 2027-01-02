// js/world/bridges.js — Pure-JS definition & voxel builder for all 15 Progressive Rainbow Sky Bridges!
// Clearing each milestone episode physically materializes the Rainbow Sky Bridge to the next floating island.

export const SKY_BRIDGES = [
  {
    id: 'bridge_meadow',
    fromIsland: 'village',
    toIsland: 'meadow',
    unlockedBy: 'q3_house',
    from: { x: 12, y: 0, z: -2 },
    to: { x: 16, y: 0, z: -2 },
    blockId: 'bridge_plank',
    color: '#FFB8D9',
    dockView: { x: 10.5, y: 1.0, z: -1.5, yaw: -Math.PI / 2 },
  },
  {
    id: 'bridge_orchard',
    fromIsland: 'meadow',
    toIsland: 'orchard',
    unlockedBy: 'q5_farm',
    from: { x: 31, y: 0, z: -4 },
    to: { x: 38, y: 1, z: -6 },
    blockId: 'bridge_plank',
    color: '#FFC6A8',
    dockView: { x: 29.5, y: 1.0, z: -3.5, yaw: -Math.PI / 2 },
  },
  {
    id: 'bridge_windmill',
    fromIsland: 'village',
    toIsland: 'windmill',
    unlockedBy: 'q1_6_orchard',
    from: { x: -7, y: 0, z: 7 },
    to: { x: -13, y: 2, z: 13 },
    blockId: 'bridge_plank',
    color: '#FFE38E',
    dockView: { x: -6.0, y: 1.0, z: 6.0, yaw: Math.PI * 0.75 },
  },
  {
    id: 'bridge_rainbow',
    fromIsland: 'village',
    toIsland: 'rainbow',
    unlockedBy: 'q8_hills',
    from: { x: 7, y: 0, z: 7 },
    to: { x: 14, y: 2, z: 13 },
    blockId: 'bridge_plank',
    color: '#9BE5FF',
    dockView: { x: 6.0, y: 1.0, z: 6.0, yaw: -Math.PI * 0.75 },
  },
  {
    id: 'bridge_crystal',
    fromIsland: 'village',
    toIsland: 'crystal',
    unlockedBy: 'q2_2_rainbow',
    from: { x: -10, y: 0, z: -4 },
    to: { x: -16, y: 1, z: -5 },
    blockId: 'bridge_plank',
    color: '#C7BAFA',
    dockView: { x: -8.5, y: 1.0, z: -3.5, yaw: Math.PI / 2 },
  },
  {
    id: 'bridge_hotspring',
    fromIsland: 'crystal',
    toIsland: 'hotspring',
    unlockedBy: 'q6_crystal',
    from: { x: -31, y: 1, z: -7 },
    to: { x: -39, y: 2, z: -6 },
    blockId: 'bridge_plank',
    color: '#A8F0D2',
    dockView: { x: -29.5, y: 2.0, z: -6.5, yaw: Math.PI / 2 },
  },
  {
    id: 'bridge_music',
    fromIsland: 'rainbow',
    toIsland: 'music',
    unlockedBy: 'q2_4_hotspring',
    from: { x: 14, y: 2, z: 22 },
    to: { x: 5, y: 3, z: 29 },
    blockId: 'bridge_plank',
    color: '#FFD0E8',
    dockView: { x: 15.0, y: 3.0, z: 21.0, yaw: Math.PI * 0.72 },
  },
  {
    id: 'bridge_harbor',
    fromIsland: 'meadow',
    toIsland: 'harbor',
    unlockedBy: 'q2_6_decor',
    from: { x: 26, y: 0, z: -9 },
    to: { x: 29, y: 4, z: -21 },
    blockId: 'bridge_plank',
    color: '#8CD4FF',
    dockView: { x: 25.5, y: 1.0, z: -7.5, yaw: -0.2 },
  },
  {
    id: 'bridge_bakery',
    fromIsland: 'crystal',
    toIsland: 'bakery',
    unlockedBy: 'q3_1_harbor',
    from: { x: -28, y: 1, z: -13 },
    to: { x: -34, y: 4, z: -22 },
    blockId: 'bridge_plank',
    color: '#FFB4D4',
    dockView: { x: -27.0, y: 2.0, z: -11.5, yaw: 0.55 },
  },
  {
    id: 'bridge_library',
    fromIsland: 'rainbow',
    toIsland: 'library',
    unlockedBy: 'q3_2_bakery',
    from: { x: 27, y: 2, z: 19 },
    to: { x: 35, y: 3, z: 21 },
    blockId: 'bridge_plank',
    color: '#FFF0B4',
    dockView: { x: 25.5, y: 3.0, z: 18.5, yaw: -Math.PI / 2 },
  },
  {
    id: 'bridge_clockwork',
    fromIsland: 'windmill',
    toIsland: 'clockwork',
    unlockedBy: 'q3_3_library',
    from: { x: -25, y: 2, z: 19 },
    to: { x: -33, y: 3, z: 22 },
    blockId: 'bridge_plank',
    color: '#FFD19A',
    dockView: { x: -23.5, y: 3.0, z: 18.5, yaw: Math.PI / 2 },
  },
  {
    id: 'bridge_star',
    fromIsland: 'village',
    toIsland: 'star',
    unlockedBy: 'q3_6_friends',
    from: { x: 3, y: 0, z: -10 },
    to: { x: 7, y: 4, z: -19 },
    blockId: 'star_block',
    color: '#FFE97F',
    dockView: { x: 2.5, y: 1.0, z: -8.2, yaw: -0.35 },
  },
  {
    id: 'bridge_aurora',
    fromIsland: 'star',
    toIsland: 'aurora',
    unlockedBy: 'q7_star',
    from: { x: 11, y: 4, z: -32 },
    to: { x: 17, y: 7, z: -43 },
    blockId: 'star_block',
    color: '#A6F4E8',
    dockView: { x: 10.2, y: 5.0, z: -30.5, yaw: -0.45 },
  },
  {
    id: 'bridge_sanctuary',
    fromIsland: 'aurora',
    toIsland: 'sanctuary',
    unlockedBy: 'q4_6_explore10',
    from: { x: 13, y: 7, z: -50 },
    to: { x: 4, y: 9, z: -52 },
    blockId: 'star_block',
    color: '#FFF4A8',
    dockView: { x: 14.5, y: 8.0, z: -49.5, yaw: Math.PI / 2 },
  },
  {
    id: 'bridge_castle',
    fromIsland: 'star',
    toIsland: 'castle',
    unlockedBy: 'q5_1_sanctuary',
    from: { x: 0, y: 4, z: -26 },
    to: { x: -6, y: 6, z: -26 },
    blockId: 'star_block',
    color: '#C7BAFA',
    dockView: { x: 1.5, y: 5.0, z: -26.0, yaw: Math.PI / 2 },
  },
];

export function getBridgeForIsland(islandId) {
  return SKY_BRIDGES.find((b) => b.toIsland === islandId) || null;
}

/** Generate a smooth, 2-block-wide walkable pastel staircase of voxel coords for a bridge. */
export function buildBridgeVoxels(bridge) {
  const { from, to, blockId } = bridge;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const steps = Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dy) * 2, 1);
  const perpX = Math.abs(dx) >= Math.abs(dz) ? 0 : 1;
  const perpZ = Math.abs(dx) >= Math.abs(dz) ? 1 : 0;

  const seen = new Set();
  const out = [];
  const push = (x, y, z, id) => {
    const k = `${x},${y},${z}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ x, y, z, id });
  };

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(from.x + dx * t);
    const y = Math.round(from.y + dy * t);
    const z = Math.round(from.z + dz * t);
    // Alternate pastel rainbow blocks on star bridges for extra magic!
    const id = blockId === 'star_block'
      ? (i % 3 === 0 ? 'star_block' : 'cloud_block')
      : blockId;
    push(x, y, z, id);
    push(x + perpX, y, z + perpZ, id);
  }
  return out;
}

/**
 * Group a bridge's voxels into ordered sequential rows (from -> to) for animated wave construction!
 */
export function buildBridgeSteps(bridge) {
  const { from, to, blockId } = bridge;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const steps = Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dy) * 2, 1);
  const perpX = Math.abs(dx) >= Math.abs(dz) ? 0 : 1;
  const perpZ = Math.abs(dx) >= Math.abs(dz) ? 1 : 0;

  const seen = new Set();
  const rows = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(from.x + dx * t);
    const y = Math.round(from.y + dy * t);
    const z = Math.round(from.z + dz * t);
    const id = blockId === 'star_block'
      ? (i % 3 === 0 ? 'star_block' : 'cloud_block')
      : blockId;
    const row = [];
    for (const [cx, cz] of [[x, z], [x + perpX, z + perpZ]]) {
      const k = `${cx},${y},${cz}`;
      if (seen.has(k)) continue;
      seen.add(k);
      row.push({ x: cx, y, z: cz, id });
    }
    if (row.length > 0) rows.push(row);
  }
  return rows;
}

/** Place a single animated wave row of bridge blocks into VoxelWorld as protected base blocks. */
export function placeBridgeStep(voxelWorld, rowCells) {
  if (!voxelWorld || !rowCells) return 0;
  let placed = 0;
  for (const c of rowCells) {
    if (!voxelWorld.get(c.x, c.y, c.z)) {
      voxelWorld.set(c.x, c.y, c.z, c.id, 0, null, true);
      voxelWorld.baseBlocks?.set?.(`${c.x},${c.y},${c.z}`, { id: c.id, rot: 0, dye: null });
      placed += 1;
    }
  }
  return placed;
}

/**
 * Synchronizes unlocked sky bridges into VoxelWorld (as system/base blocks so player deltas stay clean!).
 * Returns true if any block changed.
 */
export function syncUnlockedBridges(voxelWorld, unlockedIslandIds) {
  if (!voxelWorld) return false;
  const unlocked = new Set(unlockedIslandIds || ['village']);
  let changed = false;

  for (const bridge of SKY_BRIDGES) {
    const isOpen = unlocked.has(bridge.toIsland);
    const cells = buildBridgeVoxels(bridge);
    for (const c of cells) {
      const existing = voxelWorld.get(c.x, c.y, c.z);
      if (isOpen) {
        if (!existing) {
          voxelWorld.set(c.x, c.y, c.z, c.id, 0, null, true);
          // Also record in baseBlocks so exportDeltas() stays focused strictly on player builds
          voxelWorld.baseBlocks?.set?.(`${c.x},${c.y},${c.z}`, { id: c.id, rot: 0, dye: null });
          changed = true;
        }
      } else {
        // Only remove bridge-generated blocks if a bridge was locked (e.g. world reset)
        if (existing && existing.id === c.id && voxelWorld.baseBlocks?.has?.(`${c.x},${c.y},${c.z}`)) {
          // Preserve Starter Village / Meadow pre-existing dock stubs (x<=12 or x>=16 on bridge_meadow)
          const isMeadowStub = bridge.id === 'bridge_meadow' && (c.x <= 12 || c.x >= 16);
          if (!isMeadowStub) {
            voxelWorld.remove(c.x, c.y, c.z);
            voxelWorld.baseBlocks.delete(`${c.x},${c.y},${c.z}`);
            changed = true;
          }
        }
      }
    }
  }
  return changed;
}
