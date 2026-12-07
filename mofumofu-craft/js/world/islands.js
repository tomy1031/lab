// js/world/islands.js — Generates all 7 playable floating sky islands:
// 1. Starter Village, 2. Flower Meadow, 3. Crystal Cave, 4. Star Sky Island,
// 5. Windmill Hill (NEW!), 6. Rainbow Falls Island (NEW!), 7. Cloud Castle Island (NEW!)

function hash2(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function generateSkyWorld(world) {
  const resources = [];
  const landmarks = [];

  const addResource = (id, kind, x, y, z, drops) => {
    resources.push({
      id,
      kind,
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
  // 1. はじまりの村 / Starter Village (0, 0, 0)
  // =========================================================================
  buildIsland({ cx: 0, cy: 0, cz: 0, rx: 11, rz: 10, topBlock: 'grass', underBlock: 'soft_stone', maxDepth: 5 });

  for (let z = -6; z <= 7; z++) {
    world.set(1, 0, z, z % 2 === 0 ? 'cream_plush' : 'wood_plank', 0, null, true);
    world.set(2, 0, z, z % 2 === 0 ? 'wood_plank' : 'cream_plush', 0, null, true);
  }
  for (let x = -6; x <= 10; x++) {
    world.set(x, 0, 1, x % 2 === 0 ? 'cream_plush' : 'pink_plush', 0, null, true);
    world.set(x, 0, 2, 'cream_plush', 0, null, true);
  }

  // My House Plot
  world.set(-5, 0, -6, 'flower_block', 0, null, false);
  world.set(0, 0, -6, 'flower_block', 0, null, false);
  world.set(-5, 0, -1, 'flower_block', 0, null, false);
  world.set(0, 0, -1, 'flower_block', 0, null, false);
  world.set(0, 1, -1, 'lantern', 0, null, false);
  world.set(-5, 1, -1, 'flowerpot', 0, null, false);

  world.set(3, 1, -1, 'workbench', 0, null, false);
  world.set(4, 1, -1, 'chest', 0, null, false);
  world.set(3, 1, 0, 'lantern', 0, null, false);

  for (let x = 5; x <= 8; x++) {
    for (let z = -6; z <= -3; z++) {
      world.set(x, 0, z, 'wood_plank', 0, null, true);
    }
  }
  landmarks.push({ kind: 'cottage', x: 6.8, y: 1, z: -4.5, roofColor: '#9ED6FF', rotY: -0.25 });
  landmarks.push({ kind: 'cottage', x: -7.2, y: 1, z: -1.8, roofColor: '#FFB8D2', rotY: 1.25 });
  landmarks.push({ kind: 'market_stall', x: -3.2, y: 1, z: 4.5, rotY: 0.4 });
  landmarks.push({ kind: 'bunting', x1: -4.5, y1: 4.2, z1: 2.5, x2: 4.5, y2: 4.2, z2: 2.5 });
  landmarks.push({ kind: 'bunting', x1: 2.0, y1: 4.0, z1: -2.0, x2: 7.5, y2: 4.0, z2: 2.2 });

  // Starter Farm Plot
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

  // East Bridge Dock (toward Flower Meadow)
  for (let x = 9; x <= 12; x++) {
    world.set(x, 0, -2, 'bridge_plank', 0, null, false);
    world.set(x, 0, -1, 'bridge_plank', 0, null, false);
  }
  world.set(11, 1, -3, 'lantern', 0, null, false);
  landmarks.push({ kind: 'bridge_arch', x: 14.0, y: 0, z: -1.0, span: 6 });

  // West Bridge Dock (toward Crystal Cave)
  for (let x = -11; x <= -9; x++) {
    world.set(x, 0, -4, 'bridge_plank', 0, null, false);
    world.set(x, 0, -3, 'bridge_plank', 0, null, false);
  }
  world.set(-11, 1, -5, 'lantern', 0, null, false);

  landmarks.push({ kind: 'windmill', x: -7.8, y: 1, z: 4.5 });
  landmarks.push({ kind: 'waterfall', x: -1.5, y: 0.4, z: 9.8, height: 14 });
  landmarks.push({ kind: 'arch', x: 1.5, y: 1, z: 7.5 });

  addResource('v_tree1', 'tree', -6.8, 1, -6.5, { wood: 3, cotton: 1 });
  addResource('v_tree2', 'tree', -1.8, 1, -8.2, { wood: 3, flower: 1 });
  addResource('v_tree3', 'tree', 8.5, 1, -6.8, { wood: 3, cotton: 1 });
  addResource('v_cotton1', 'cotton', -4.2, 1, 6.2, { cotton: 3 });
  addResource('v_cotton2', 'cotton', 3.8, 1, -7.2, { cotton: 3 });
  addResource('v_flower1', 'flower', 3.5, 1, 6.8, { flower: 2, seed: 2 });
  addResource('v_flower2', 'flower', -3.0, 1, 7.6, { flower: 2, seed: 1 });
  addResource('v_stone1', 'stone', -9.2, 1, 0.8, { stone: 3 });

  // =========================================================================
  // 2. 花の草原 / Flower Meadow (24, 0, -2)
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
  // 3. 水晶の洞窟 / Crystal Cave (-24, 1, -8)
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
  // 4. 星の空島 / Star Sky Island (8, 4, -26)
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

  // =========================================================================
  // 5. 風車の丘 / Windmill Hill (-18, 2, 18) — NEW!
  // =========================================================================
  buildIsland({ cx: -18, cy: 2, cz: 18, rx: 8, rz: 7, topBlock: 'grass', underBlock: 'soft_stone', maxDepth: 4 });
  // Stepping cloud path from Village south-west toward Windmill Hill
  world.set(-9, 1, 9, 'bridge_plank', 0, null, false);
  world.set(-10, 1, 10, 'bridge_plank', 0, null, false);
  world.set(-11, 2, 11, 'bridge_plank', 0, null, false);
  world.set(-12, 2, 12, 'bridge_plank', 0, null, false);
  world.set(-13, 2, 13, 'bridge_plank', 0, null, false);

  // Terraced golden farm plots & grand pastel windmill
  for (let x = -18; x <= -14; x++) {
    for (let z = 18; z <= 20; z++) {
      world.set(x, 2, z, 'farm_soil', 0, null, false);
    }
  }
  for (let x = -19; x <= -13; x++) world.set(x, 3, 21, 'fence', 0, null, false);
  world.set(-14, 3, 15, 'lantern', 0, null, false);
  world.set(-19, 3, 15, 'lantern', 0, null, false);
  landmarks.push({ kind: 'grand_windmill', x: -21.5, y: 3, z: 18.0 });
  landmarks.push({ kind: 'cottage', x: -16.5, y: 3, z: 13.8, roofColor: '#FFE29E', rotY: 0.45 });
  landmarks.push({ kind: 'bunting', x1: -20.5, y1: 6.2, z1: 16.5, x2: -14.5, y2: 5.8, z2: 17.5 });

  addResource('w_tree1', 'tree', -23.0, 3, 14.5, { wood: 4, cotton: 2 });
  addResource('w_tree2', 'tree', -12.5, 3, 20.0, { wood: 4, flower: 2 });
  addResource('w_cotton1', 'cotton', -22.0, 3, 22.0, { cotton: 4 });
  addResource('w_flower1', 'flower', -14.0, 3, 17.2, { flower: 3, seed: 3 });

  // =========================================================================
  // 6. 虹の滝の島 / Rainbow Falls Island (20, 2, 18) — NEW!
  // =========================================================================
  buildIsland({ cx: 20, cy: 2, cz: 18, rx: 8, rz: 7, topBlock: 'grass', underBlock: 'soft_stone', maxDepth: 5 });
  // Elevated upper waterfall terrace
  for (let x = 20; x <= 25; x++) {
    for (let z = 15; z <= 20; z++) {
      if ((x - 22.5) ** 2 + (z - 17.5) ** 2 < 8.5) {
        world.set(x, 3, z, (x + z) % 2 === 0 ? 'flower_block' : 'grass', 0, null, false);
      }
    }
  }
  // Stepping cloud path from Village south-east toward Rainbow Falls
  world.set(9, 1, 9, 'bridge_plank', 0, null, false);
  world.set(10, 1, 10, 'bridge_plank', 0, null, false);
  world.set(12, 2, 12, 'bridge_plank', 0, null, false);
  world.set(14, 2, 13, 'bridge_plank', 0, null, false);

  world.set(17, 3, 16, 'lantern', 0, null, false);
  world.set(22, 4, 17, 'lantern', 0, null, false);
  world.set(18, 2, 18, 'crystal_block', 0, null, false);
  world.set(19, 2, 18, 'crystal_block', 0, null, false);

  landmarks.push({ kind: 'pavilion', x: 17.5, y: 3, z: 20.5 });
  landmarks.push({ kind: 'waterfall', x: 24.5, y: 3.4, z: 21.8, height: 15 });
  landmarks.push({ kind: 'waterfall', x: 16.5, y: 2.4, z: 24.5, height: 14 });

  addResource('r_tree1', 'tree', 23.0, 4, 16.5, { wood: 4, flower: 3 });
  addResource('r_tree2', 'tree', 14.5, 3, 19.5, { wood: 4, cotton: 2 });
  addResource('r_crys1', 'crystal', 21.0, 3, 22.0, { crystal: 3, flower: 1 });
  addResource('r_flower1', 'flower', 16.0, 3, 15.0, { flower: 4, seed: 3 });

  // =========================================================================
  // 7. 雲のお城の島 / Cloud Castle Island (-14, 6, -28) — NEW!
  // =========================================================================
  buildIsland({ cx: -14, cy: 6, cz: -28, rx: 9, rz: 8, topBlock: 'cream_plush', underBlock: 'cloud_block', maxDepth: 5 });

  // Pastel pink & sky-blue royal plaza carpet
  for (let x = -16; x <= -12; x++) {
    for (let z = -26; z <= -21; z++) {
      world.set(x, 6, z, (x + z) % 2 === 0 ? 'pink_plush' : 'sky_plush', 0, null, false);
    }
  }
  // Stepping cloud stairs from Star Sky Island (x=0 -> -5) to Cloud Castle Island
  world.set(-2, 5, -26, 'cloud_block', 0, null, false);
  world.set(-3, 5, -26, 'cloud_block', 0, null, false);
  world.set(-4, 6, -26, 'star_block', 0, null, false);
  world.set(-5, 6, -26, 'star_block', 0, null, false);

  world.set(-16, 7, -22, 'lantern', 0, null, false);
  world.set(-12, 7, -22, 'lantern', 0, null, false);
  world.set(-18, 7, -25, 'lantern', 0, null, false);
  world.set(-10, 7, -25, 'lantern', 0, null, false);

  landmarks.push({ kind: 'grand_castle', x: -14.0, y: 7, z: -31.5 });
  landmarks.push({ kind: 'arch', x: -14.0, y: 7, z: -22.5 });
  landmarks.push({ kind: 'waterfall', x: -8.0, y: 6.4, z: -22.0, height: 18 });

  addResource('k_star1', 'star_crystal', -19.5, 7, -27.0, { star_shard: 3, crystal: 2 });
  addResource('k_star2', 'star_crystal', -8.5, 7, -27.5, { star_shard: 3, crystal: 2 });
  addResource('k_tree1', 'tree', -19.5, 7, -23.5, { wood: 4, flower: 3 });
  addResource('k_tree2', 'tree', -9.0, 7, -24.5, { wood: 4, cotton: 3 });

  // =========================================================================
  // 8. もも色果樹園 / Peach Blossom Orchard (44, 1, -8)
  // =========================================================================
  buildIsland({ cx: 44, cy: 1, cz: -8, rx: 7, rz: 7, topBlock: 'grass', underBlock: 'soft_stone', maxDepth: 4 });
  for (let i = 0; i < 5; i++) {
    world.set(33 + i, 1, -5 - Math.floor(i * 0.4), 'bridge_plank', 0, null, false);
  }
  for (let x = 42; x <= 46; x++) world.set(x, 1, -8, 'peach_plush', 0, null, false);
  world.set(41, 2, -6, 'lantern', 0, null, false);
  world.set(46, 2, -9, 'table', 0, null, false);
  world.set(45, 2, -9, 'flowerpot', 0, null, false);
  landmarks.push({ kind: 'cottage', x: 46.2, y: 2, z: -11.0, roofColor: '#FFBFA8', rotY: -0.7 });
  landmarks.push({ kind: 'bunting', x1: 41.0, y1: 4.8, z1: -6.0, x2: 47.0, y2: 4.8, z2: -9.5 });

  addResource('o_tree1', 'tree', 41.0, 2, -11.5, { wood: 4, flower: 3 });
  addResource('o_tree2', 'tree', 47.8, 2, -5.5, { wood: 4, cotton: 2 });
  addResource('o_tree3', 'tree', 42.5, 2, -3.5, { wood: 4, flower: 3 });
  addResource('o_flower1', 'flower', 45.0, 2, -5.0, { flower: 4, seed: 3 });
  addResource('o_cotton1', 'cotton', 40.5, 2, -9.0, { cotton: 4 });

  // =========================================================================
  // 9. ふわふわ温泉島 / Fluffy Cloud Springs (-46, 2, -6)
  // =========================================================================
  buildIsland({ cx: -46, cy: 2, cz: -6, rx: 7, rz: 7, topBlock: 'grass', underBlock: 'soft_stone', maxDepth: 4 });
  for (let x = -38; x <= -33; x++) world.set(x, 2, -7, 'bridge_plank', 0, null, false);
  for (let x = -48; x <= -44; x++) {
    for (let z = -8; z <= -4; z++) {
      world.set(x, 2, z, 'spring_tile', 0, null, false);
    }
  }
  world.set(-43, 3, -5, 'lantern', 0, null, false);
  world.set(-49, 3, -8, 'lantern', 0, null, false);
  landmarks.push({ kind: 'hotspring_pool', x: -46.0, y: 3.05, z: -6.0 });
  landmarks.push({ kind: 'waterfall', x: -50.8, y: 2.4, z: -2.0, height: 14 });

  addResource('h_tree1', 'tree', -49.5, 3, -9.5, { wood: 4, flower: 2 });
  addResource('h_stone1', 'stone', -42.0, 3, -9.5, { stone: 4 });
  addResource('h_crys1', 'crystal', -49.0, 3, -3.0, { crystal: 3, stone: 1 });
  addResource('h_cotton1', 'cotton', -42.5, 3, -2.5, { cotton: 4 });

  // =========================================================================
  // 10. オルゴール音楽島 / Music Box Isle (0, 3, 34)
  // =========================================================================
  buildIsland({ cx: 0, cy: 3, cz: 34, rx: 7, rz: 7, topBlock: 'cream_plush', underBlock: 'cloud_block', maxDepth: 4 });
  for (let x = -3; x <= 3; x++) {
    for (let z = 31; z <= 37; z++) {
      if ((x + z) % 2 === 0) world.set(x, 3, z, 'mint_plush', 0, null, false);
    }
  }
  world.set(-3, 4, 30, 'lantern', 0, null, false);
  world.set(3, 4, 30, 'lantern', 0, null, false);
  world.set(-2, 4, 34, 'music_box', 0, null, false);
  world.set(2, 4, 34, 'music_box', 0, null, false);
  landmarks.push({ kind: 'music_gazebo', x: 0, y: 4, z: 34.5 });
  landmarks.push({ kind: 'bunting', x1: -4.5, y1: 7.2, z1: 31.5, x2: 4.5, y2: 7.2, z2: 31.5 });

  addResource('mu_tree1', 'tree', -4.8, 4, 36.5, { wood: 4, flower: 3 });
  addResource('mu_tree2', 'tree', 4.8, 4, 36.5, { wood: 4, cotton: 3 });
  addResource('mu_flower1', 'flower', -4.2, 4, 32.0, { flower: 4, seed: 3 });
  addResource('mu_crys1', 'crystal', 4.2, 4, 32.0, { crystal: 3 });

  // =========================================================================
  // 11. 気球の空港 / Sky Balloon Harbor (32, 4, -28)
  // =========================================================================
  buildIsland({ cx: 32, cy: 4, cz: -28, rx: 8, rz: 7, topBlock: 'sky_plush', underBlock: 'cloud_block', maxDepth: 5 });
  for (let x = 26; x <= 38; x++) {
    world.set(x, 4, -28, 'wood_plank', 0, null, false);
    world.set(x, 4, -27, 'wood_plank', 0, null, false);
  }
  for (let x = 18; x <= 23; x++) world.set(x, 4, -27, 'bridge_plank', 0, null, false);
  world.set(27, 5, -26, 'lantern', 0, null, false);
  world.set(36, 5, -26, 'lantern', 0, null, false);
  world.set(34, 5, -29, 'chest', 0, null, false);
  landmarks.push({ kind: 'balloon_dock', x: 34.5, y: 5, z: -30.0 });
  landmarks.push({ kind: 'cottage', x: 28.5, y: 5, z: -31.5, roofColor: '#8ED0F9', rotY: 0.35 });

  addResource('hb_tree1', 'tree', 37.0, 5, -24.5, { wood: 4, cotton: 3 });
  addResource('hb_cotton1', 'cotton', 27.5, 5, -24.0, { cotton: 5 });
  addResource('hb_stone1', 'stone', 36.5, 5, -31.0, { stone: 4 });

  // =========================================================================
  // 12. スイーツお菓子の島 / Sweet Pastry Isle (-38, 4, -28)
  // =========================================================================
  buildIsland({ cx: -38, cy: 4, cz: -28, rx: 7, rz: 7, topBlock: 'macaron_block', underBlock: 'pink_plush', maxDepth: 4 });
  for (let x = -40; x <= -36; x++) {
    for (let z = -30; z <= -26; z++) {
      world.set(x, 4, z, (x + z) % 2 === 0 ? 'cream_plush' : 'pink_plush', 0, null, false);
    }
  }
  for (let x = -30; x <= -25; x++) world.set(x, 5, -28, 'bridge_plank', 0, null, false);
  world.set(-36, 5, -25, 'table', 0, null, false);
  world.set(-39, 5, -25, 'plush_sofa', 0, null, false);
  world.set(-35, 5, -26, 'lantern', 0, null, false);
  landmarks.push({ kind: 'cottage', x: -39.5, y: 5, z: -31.2, roofColor: '#FFA6CE', rotY: 0.28 });
  landmarks.push({ kind: 'market_stall', x: -35.2, y: 5, z: -29.8, rotY: -0.45 });
  landmarks.push({ kind: 'bunting', x1: -42.0, y1: 8.2, z1: -27.0, x2: -34.0, y2: 8.2, z2: -27.0 });

  addResource('bk_tree1', 'tree', -42.5, 5, -25.0, { wood: 4, flower: 3 });
  addResource('bk_cotton1', 'cotton', -33.5, 5, -24.5, { cotton: 5 });
  addResource('bk_flower1', 'flower', -41.5, 5, -30.5, { flower: 4, seed: 3 });

  // =========================================================================
  // 13. 雲のとしょかん島 / Cloud Library Isle (42, 3, 22)
  // =========================================================================
  buildIsland({ cx: 42, cy: 3, cz: 22, rx: 7, rz: 7, topBlock: 'cream_plush', underBlock: 'soft_stone', maxDepth: 4 });
  for (let x = 29; x <= 34; x++) world.set(x, 3, 20, 'bridge_plank', 0, null, false);
  world.set(39, 4, 20, 'lantern', 0, null, false);
  world.set(44, 4, 20, 'lantern', 0, null, false);
  world.set(40, 4, 23, 'bookshelf', 0, null, false);
  world.set(44, 4, 23, 'bookshelf', 0, null, false);
  landmarks.push({ kind: 'library_dome', x: 42.0, y: 4, z: 24.5 });

  addResource('lb_tree1', 'tree', 38.0, 4, 25.5, { wood: 4, flower: 2 });
  addResource('lb_tree2', 'tree', 46.5, 4, 24.5, { wood: 4, cotton: 2 });
  addResource('lb_flower1', 'flower', 45.0, 4, 18.5, { flower: 4, seed: 3 });

  // =========================================================================
  // 14. おもちゃ時計島 / Toy Clockwork Isle (-40, 3, 24)
  // =========================================================================
  buildIsland({ cx: -40, cy: 3, cz: 24, rx: 7, rz: 7, topBlock: 'grass', underBlock: 'soft_stone', maxDepth: 4 });
  for (let x = -32; x <= -27; x++) world.set(x, 3, 21, 'bridge_plank', 0, null, false);
  for (let x = -42; x <= -38; x++) world.set(x, 3, 24, 'wood_plank', 0, null, false);
  world.set(-37, 4, 22, 'lantern', 0, null, false);
  world.set(-42, 4, 22, 'toy_clock', 0, null, false);
  landmarks.push({ kind: 'clock_tower', x: -41.5, y: 4, z: 26.5 });
  landmarks.push({ kind: 'bunting', x1: -44.0, y1: 7.4, z1: 23.0, x2: -36.5, y2: 7.0, z2: 24.5 });

  addResource('ck_tree1', 'tree', -36.5, 4, 27.0, { wood: 4, cotton: 2 });
  addResource('ck_stone1', 'stone', -44.0, 4, 21.0, { stone: 4 });
  addResource('ck_crys1', 'crystal', -36.0, 4, 20.5, { crystal: 3 });

  // =========================================================================
  // 15. オーロラ水晶島 / Aurora Crystal Isle (20, 7, -50)
  // =========================================================================
  buildIsland({ cx: 20, cy: 7, cz: -50, rx: 7, rz: 7, topBlock: 'lavender_plush', underBlock: 'cloud_block', maxDepth: 5 });
  for (let i = 0; i < 4; i++) world.set(14 + i, 6 + Math.floor(i / 2), -38 - i * 2, 'star_block', 0, null, false);
  world.set(17, 8, -47, 'lantern', 0, null, false);
  world.set(23, 8, -47, 'lantern', 0, null, false);
  world.set(20, 8, -46, 'star_arch', 0, null, false);
  landmarks.push({ kind: 'aurora_ring', x: 20.0, y: 8.5, z: -51.0 });

  addResource('au_star1', 'star_crystal', 16.5, 8, -51.5, { star_shard: 3, crystal: 3 });
  addResource('au_star2', 'star_crystal', 23.5, 8, -51.5, { star_shard: 3, crystal: 3 });
  addResource('au_crys1', 'crystal', 20.0, 8, -54.0, { crystal: 4 });

  // =========================================================================
  // 16. ひつじ雲の聖域 / Sheep Cloud Sanctuary (-4, 9, -54)
  // =========================================================================
  buildIsland({ cx: -4, cy: 9, cz: -54, rx: 8, rz: 8, topBlock: 'cloud_block', underBlock: 'cloud_block', maxDepth: 6 });
  for (let x = -7; x <= -1; x++) {
    for (let z = -52; z <= -48; z++) {
      world.set(x, 9, z, (x + z) % 2 === 0 ? 'star_block' : 'cream_plush', 0, null, false);
    }
  }
  world.set(-7, 10, -49, 'lantern', 0, null, false);
  world.set(-1, 10, -49, 'lantern', 0, null, false);
  world.set(-4, 10, -47, 'star_arch', 0, null, false);
  landmarks.push({ kind: 'sheep_monument', x: -4.0, y: 10, z: -56.0 });
  landmarks.push({ kind: 'waterfall', x: 2.5, y: 9.4, z: -50.0, height: 22 });

  addResource('sn_star1', 'star_crystal', -9.0, 10, -54.0, { star_shard: 4, crystal: 3 });
  addResource('sn_star2', 'star_crystal', 1.0, 10, -54.0, { star_shard: 4, crystal: 3 });
  addResource('sn_cotton1', 'cotton', -8.0, 10, -50.0, { cotton: 5, flower: 3 });

  world.commitBase();
  return { resources, landmarks };
}

