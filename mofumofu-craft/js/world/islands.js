// js/world/islands.js — Generates the 4 cozy floating sky islands, storybook cottages, windmill,
// market stall, bunting flags, curved bridge arches, crystal grotto, cloud-star tree & gatherable nodes.

function hash2(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Populate a VoxelWorld with the 4 floating islands and return resource nodes + scenic landmarks.
 * Returns { resources: Array, landmarks: Array }
 */
export function generateSkyWorld(world) {
  const resources = [];
  const landmarks = [];

  const addResource = (id, kind, x, y, z, drops) => {
    resources.push({
      id,
      kind, // 'tree' | 'cotton' | 'flower' | 'stone' | 'crystal' | 'star_crystal'
      x, y, z,
      hp: kind === 'tree' || kind === 'crystal' || kind === 'star_crystal' ? 3 : 2,
      maxHp: kind === 'tree' || kind === 'crystal' || kind === 'star_crystal' ? 3 : 2,
      drops,
      cooldown: 0,
      wobble: 0,
    });
  };

  function buildIsland({ cx, cy, cz, rx, rz, topBlock = 'grass', underBlock = 'soft_stone', maxDepth = 4 }) {
    for (let dx = -rx; dx <= rx; dx++) {
      for (let dz = -rz; dz <= rz; dz++) {
        const nx = dx / rx;
        const nz = dz / rz;
        const n = (hash2(cx + dx, cz + dz) - 0.5) * 0.16;
        const d2 = nx * nx + nz * nz + n;
        if (d2 > 1.0) continue;

        const x = cx + dx;
        const z = cz + dz;
        world.set(x, cy, z, topBlock, 0, null, true);

        const depth = Math.max(1, Math.round((1.0 - Math.sqrt(Math.max(0, d2))) * maxDepth + 0.65));
        for (let dy = 1; dy <= depth; dy++) {
          const b = dy === depth && d2 > 0.3 ? 'cloud_block' : underBlock;
          world.set(x, cy - dy, z, b, 0, null, true);
        }
      }
    }
  }

  // =========================================================================
  // 1. はじまりの村 (Starter Village: center 0,0,0)
  // =========================================================================
  buildIsland({ cx: 0, cy: 0, cz: 0, rx: 11, rz: 10, topBlock: 'grass', underBlock: 'soft_stone', maxDepth: 5 });

  // Soft pastel stepping-stone plaza paths
  for (let z = -6; z <= 7; z++) {
    world.set(1, 0, z, z % 2 === 0 ? 'cream_plush' : 'wood_plank', 0, null, true);
    world.set(2, 0, z, z % 2 === 0 ? 'wood_plank' : 'cream_plush', 0, null, true);
  }
  for (let x = -6; x <= 10; x++) {
    world.set(x, 0, 1, x % 2 === 0 ? 'cream_plush' : 'pink_plush', 0, null, true);
    world.set(x, 0, 2, 'cream_plush', 0, null, true);
  }

  // Marked "My House Plot" (おうち建築エリア: x -5..0, z -6..-1) — warm flat meadow framed with flower blocks
  world.set(-5, 0, -6, 'flower_block', 0, null, false);
  world.set(0, 0, -6, 'flower_block', 0, null, false);
  world.set(-5, 0, -1, 'flower_block', 0, null, false);
  world.set(0, 0, -1, 'flower_block', 0, null, false);
  world.set(0, 1, -1, 'lantern', 0, null, false);
  world.set(-5, 1, -1, 'flowerpot', 0, null, false);

  // Village Workbench & Chest near Mokku (Bear Carpenter)
  world.set(3, 1, -1, 'workbench', 0, null, false);
  world.set(4, 1, -1, 'chest', 0, null, false);
  world.set(3, 1, 0, 'lantern', 0, null, false);

  // Cozy Storybook Cottage #1 (North-East: x 5..8, z -6..-3) — sculpted storybook landmark on top of wood deck!
  for (let x = 5; x <= 8; x++) {
    for (let z = -6; z <= -3; z++) {
      world.set(x, 0, z, 'wood_plank', 0, null, true);
    }
  }
  landmarks.push({ kind: 'cottage', x: 6.8, y: 1, z: -4.5, roofColor: '#9ED6FF', rotY: -0.25 });

  // Cozy Storybook Bakery/Shop Cottage #2 (West-North: x -9..-6, z -3..0) with pastel striped awning!
  landmarks.push({ kind: 'cottage', x: -7.2, y: 1, z: -1.8, roofColor: '#FFB8D2', rotY: 1.25 });

  // Pastel Village Market Stall with glowing crystal crate (South-West plaza, matching 07_協力プレイの村.jpg!)
  landmarks.push({ kind: 'market_stall', x: -3.2, y: 1, z: 4.5, rotY: 0.4 });

  // Festive Pastel Bunting Garland over the village plaza
  landmarks.push({ kind: 'bunting', x1: -4.5, y1: 4.2, z1: 2.5, x2: 4.5, y2: 4.2, z2: 2.5 });
  landmarks.push({ kind: 'bunting', x1: 2.0, y1: 4.0, z1: -2.0, x2: 7.5, y2: 4.0, z2: 2.2 });

  // Starter Farm Plot (South-East of Village near Fuwari: x 5..8, z 3..5)
  for (let x = 5; x <= 8; x++) {
    for (let z = 3; z <= 5; z++) {
      world.set(x, 0, z, 'farm_soil', 0, null, false);
    }
  }
  for (let x = 4; x <= 9; x++) world.set(x, 1, 6, 'fence', 0, null, false);
  world.set(9, 1, 4, 'fence', 1, null, false);
  world.set(9, 1, 5, 'fence', 1, null, false);
  world.set(4, 1, 4, 'fence', 1, null, false);
  world.set(4, 1, 5, 'fence', 1, null, false);
  world.set(9, 1, 3, 'lantern', 0, null, false);

  // Bridge Anchor Dock (East edge toward Flower Meadow: x=9..12, z=-2..-1)
  for (let x = 9; x <= 12; x++) {
    world.set(x, 0, -2, 'bridge_plank', 0, null, false);
    world.set(x, 0, -1, 'bridge_plank', 0, null, false);
  }
  world.set(11, 1, -3, 'lantern', 0, null, false);
  landmarks.push({ kind: 'bridge_arch', x: 14.0, y: 0, z: -1.0, span: 6 });

  // Bridge Anchor Dock (West edge toward Crystal Cave: x=-11..-9, z=-4..-3)
  for (let x = -11; x <= -9; x++) {
    world.set(x, 0, -4, 'bridge_plank', 0, null, false);
    world.set(x, 0, -3, 'bridge_plank', 0, null, false);
  }
  world.set(-11, 1, -5, 'lantern', 0, null, false);

  // Landmarks in Starter Village
  landmarks.push({ kind: 'windmill', x: -7.8, y: 1, z: 4.5 });
  landmarks.push({ kind: 'waterfall', x: -1.5, y: 0.4, z: 9.8, height: 14 });
  landmarks.push({ kind: 'arch', x: 1.5, y: 1, z: 7.5 });

  // Starter Village Gatherable Resources
  addResource('v_tree1', 'tree', -6.8, 1, -6.5, { wood: 3, cotton: 1 });
  addResource('v_tree2', 'tree', -1.8, 1, -8.2, { wood: 3, flower: 1 });
  addResource('v_tree3', 'tree', 8.5, 1, -6.8, { wood: 3, cotton: 1 });
  addResource('v_cotton1', 'cotton', -4.2, 1, 6.2, { cotton: 3 });
  addResource('v_cotton2', 'cotton', 3.8, 1, -7.2, { cotton: 3 });
  addResource('v_flower1', 'flower', 3.5, 1, 6.8, { flower: 2, seed: 2 });
  addResource('v_flower2', 'flower', -3.0, 1, 7.6, { flower: 2, seed: 1 });
  addResource('v_stone1', 'stone', -9.2, 1, 0.8, { stone: 3 });

  // =========================================================================
  // 2. 花の草原 (Flower Meadow Island: center 24, 0, -2)
  // =========================================================================
  buildIsland({ cx: 24, cy: 0, cz: -2, rx: 8, rz: 7, topBlock: 'grass', underBlock: 'soft_stone', maxDepth: 4 });
  for (let x = 16; x <= 18; x++) {
    world.set(x, 0, -2, 'bridge_plank', 0, null, false);
    world.set(x, 0, -1, 'bridge_plank', 0, null, false);
  }
  world.set(16, 1, -3, 'lantern', 0, null, false);

  for (let x = 22; x <= 27; x++) {
    for (let z = -5; z <= 0; z++) {
      if ((x - 24.5) ** 2 + (z + 2.5) ** 2 < 6) {
        world.set(x, 1, z, (x + z) % 3 === 0 ? 'flower_block' : 'grass', 0, null, false);
      }
    }
  }
  world.set(24, 2, -2, 'lantern', 0, null, false);
  landmarks.push({ kind: 'cottage', x: 26.8, y: 1, z: -4.8, roofColor: '#FFB8D2', rotY: -1.1 });
  landmarks.push({ kind: 'waterfall', x: 25.5, y: 0.4, z: 4.8, height: 12 });

  addResource('m_tree1', 'tree', 20.5, 1, -5.5, { wood: 4, flower: 2 });
  addResource('m_tree2', 'tree', 27.5, 1, 1.5, { wood: 4, cotton: 2 });
  addResource('m_tree3', 'tree', 21.0, 1, 2.2, { wood: 4, flower: 2 });
  addResource('m_cotton1', 'cotton', 20.0, 1, 0.2, { cotton: 4 });
  addResource('m_cotton2', 'cotton', 24.5, 2, -3.5, { cotton: 4 });
  addResource('m_flower1', 'flower', 21.5, 1, -2.5, { flower: 3, seed: 3 });
  addResource('m_flower2', 'flower', 26.5, 1, -0.5, { flower: 3, seed: 2 });
  addResource('m_flower3', 'flower', 23.0, 1, 2.0, { flower: 3, seed: 2 });

  // =========================================================================
  // 3. 水晶の洞窟 (Crystal Cave Island: center -24, 1, -8)
  // =========================================================================
  buildIsland({ cx: -24, cy: 1, cz: -8, rx: 8, rz: 7, topBlock: 'soft_stone', underBlock: 'soft_stone', maxDepth: 5 });
  world.set(-16, 1, -5, 'bridge_plank', 0, null, false);
  world.set(-16, 1, -4, 'bridge_plank', 0, null, false);
  world.set(-15, 1, -5, 'bridge_plank', 0, null, false);
  world.set(-15, 1, -4, 'bridge_plank', 0, null, false);
  world.set(-16, 2, -6, 'lantern', 0, null, false);

  for (let z = -12; z <= -7; z++) {
    world.set(-28, 2, z, 'soft_stone', 0, null, false);
    world.set(-28, 3, z, 'soft_stone', 0, null, false);
    world.set(-28, 4, z, 'lavender_plush', 0, null, false);
    world.set(-22, 2, z, 'soft_stone', 0, null, false);
    world.set(-22, 3, z, 'soft_stone', 0, null, false);
    world.set(-22, 4, z, 'lavender_plush', 0, null, false);
  }
  for (let x = -27; x <= -23; x++) {
    for (let z = -12; z <= -8; z++) {
      world.set(x, 5, z, (x + z) % 2 === 0 ? 'crystal_block' : 'soft_stone', 0, null, false);
    }
    world.set(x, 2, -12, 'soft_stone', 0, null, false);
    world.set(x, 3, -12, 'crystal_block', 0, null, false);
    world.set(x, 4, -12, 'soft_stone', 0, null, false);
  }
  world.set(-25, 2, -9, 'lantern', 0, null, false);

  addResource('c_crys1', 'crystal', -25.0, 2, -10.5, { crystal: 3, stone: 1 });
  addResource('c_crys2', 'crystal', -23.5, 2, -9.0, { crystal: 3, stone: 1 });
  addResource('c_crys3', 'crystal', -26.5, 2, -8.5, { crystal: 3, stone: 1 });
  addResource('c_crys4', 'crystal', -20.5, 2, -11.0, { crystal: 2, stone: 2 });
  addResource('c_stone1', 'stone', -20.0, 2, -4.5, { stone: 4 });
  addResource('c_stone2', 'stone', -27.5, 2, -4.5, { stone: 4 });

  // =========================================================================
  // 4. 星の空島 (Star Sky Island: center 8, 4, -26)
  // =========================================================================
  buildIsland({ cx: 8, cy: 4, cz: -26, rx: 8, rz: 7, topBlock: 'lavender_plush', underBlock: 'cloud_block', maxDepth: 5 });

  world.set(4, 1, -11, 'cloud_block', 0, null, false);
  world.set(5, 1, -11, 'cloud_block', 0, null, false);
  world.set(5, 2, -13, 'cloud_block', 0, null, false);
  world.set(6, 2, -13, 'cloud_block', 0, null, false);
  world.set(6, 3, -16, 'cloud_block', 0, null, false);
  world.set(7, 3, -16, 'cloud_block', 0, null, false);
  world.set(7, 4, -19, 'star_block', 0, null, false);
  world.set(8, 4, -19, 'star_block', 0, null, false);

  world.set(5, 5, -24, 'lantern', 0, null, false);
  world.set(11, 5, -24, 'lantern', 0, null, false);
  world.set(8, 4, -26, 'star_block', 0, null, true);
  landmarks.push({ kind: 'cloud_star_tree', x: 8.5, y: 5, z: -27.5 });
  landmarks.push({ kind: 'waterfall', x: 14.5, y: 4.4, z: -23.5, height: 16 });

  addResource('s_star1', 'star_crystal', 5.0, 5, -27.0, { star_shard: 2, crystal: 2 });
  addResource('s_star2', 'star_crystal', 11.5, 5, -27.0, { star_shard: 2, crystal: 2 });
  addResource('s_cotton1', 'cotton', 4.5, 5, -22.5, { cotton: 4, flower: 2 });
  addResource('s_flower1', 'flower', 11.5, 5, -22.5, { flower: 4, seed: 2 });

  world.commitBase();
  return { resources, landmarks };
}
