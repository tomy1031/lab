// tests/sim.mjs — Pure-Node simulation tests for もふもふクラフトVR core systems.
// Verifies: 4-island generation, VoxelWorld DDA raycast & delta saves, Building (single, line,
// rotation, dye, hold-to-remove, undo), Crafting, Farming (plant/water/grow/harvest), Quests, and Bundle.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ISLANDS, ITEMS, RECIPES, QUESTS, STORY_CHAPTERS, RESIDENTS_DATA, REMOVE_HOLD_SEC } from '../js/core/constants.js';
import { STRINGS, t, L } from '../js/core/i18n.js';
import { SoundEngine, BGM_TRACKS } from '../js/core/audio.js';
import { GameState } from '../js/core/state.js';
import { VoxelWorld } from '../js/world/voxel.js';
import { generateSkyWorld } from '../js/world/islands.js';
import { SKY_BRIDGES, syncUnlockedBridges, buildBridgeSteps, placeBridgeStep } from '../js/world/bridges.js';
import {
  DEFAULT_BLUEPRINT_ORIGIN,
  HOUSE_BLUEPRINT_LAYERS,
  HOUSE_BLUEPRINT_TOTAL,
  canPlaceHouseBlueprint,
  evaluateHouseBlueprint,
  evaluateBuild,
  STORY_BUILDS,
} from '../js/world/blueprint.js';
import { BuildingSystem } from '../js/systems/building.js';
import { FarmingSystem } from '../js/systems/farming.js';
import { canCraft, craftRecipe } from '../js/systems/crafting.js';
import { bundle } from '../tools/bundle.mjs';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

function buildCompleteBlueprintHouse(world, state, building, origin = DEFAULT_BLUEPRINT_ORIGIN) {
  state.placeHouseBlueprint(origin);
  for (const layer of HOUSE_BLUEPRINT_LAYERS) {
    for (const off of layer.offsets) {
      const res = building.placeAtCell(origin.x + off.dx, origin.y + off.dy, origin.z + off.dz, layer.itemId);
      assert.equal(res.ok, true, `Expected blueprint cell (${off.dx},${off.dy},${off.dz}) to place cleanly`);
      state.syncHouseBlueprint(evaluateHouseBlueprint(world, state.houseBlueprintOrigin));
    }
  }
}

/** Fill a story building's glowing cells in order, with whatever the friend hands over. */
function buildSite(world, state, building, id) {
  assert.equal(state.getActiveQuest().id, id);
  const b = STORY_BUILDS[id];
  for (let ev = evaluateBuild(world, b.layers, b.origin); ; ev = evaluateBuild(world, b.layers, b.origin)) {
    if (state.syncStoryBuild(ev).completed) return;
    const c = ev.missingInActiveLayer[0];
    assert.equal(building.placeAtCell(c.x, c.y, c.z, c.itemId).ok, true, `${id}: cell ${c.x},${c.y},${c.z} takes ${c.itemId}`);
  }
}

console.log('Running もふもふクラフトVR simulation tests...');

test('16 floating islands, 16 residents, resources & landmarks generate cleanly', () => {
  const world = new VoxelWorld();
  const { resources, landmarks } = generateSkyWorld(world);
  assert.equal(ISLANDS.length, 16, 'Expected 16 floating sky islands');
  assert.equal(RESIDENTS_DATA.length, 16, 'Expected 16 original plush residents');
  assert.equal(SKY_BRIDGES.length, 15, 'Expected 15 progressive Rainbow Sky Bridges');
  assert.ok(world.blocks.size > 4000, `Expected >4000 voxel blocks across 16 islands, got ${world.blocks.size}`);
  assert.ok(resources.length >= 60, `Expected >=60 gatherable resources, got ${resources.length}`);
  for (const kind of ['windmill', 'grand_windmill', 'pavilion', 'grand_castle', 'cloud_star_tree', 'hotspring_pool', 'music_gazebo', 'balloon_dock', 'library_dome', 'clock_tower', 'aurora_ring', 'sheep_monument']) {
    assert.ok(landmarks.some((l) => l.kind === kind), `Landmark ${kind} present`);
  }
  for (const isl of ISLANDS) {
    const surf = world.findSurfaceY(isl.spawn.x + 0.5, isl.spawn.z + 0.5, isl.spawn.y + 4);
    assert.ok(surf !== null, `Island ${isl.id} spawn should have walkable floor`);
  }
  assert.equal(world.exportDeltas().length, 0, 'Fresh world has 0 deltas relative to base');
});

test('JA / EN bilingual i18n covers every key, item, island, resident, chapter, and 30 story episodes', () => {
  for (const k of Object.keys(STRINGS.ja)) {
    assert.ok(STRINGS.en[k], `Missing EN translation for key "${k}"`);
  }
  assert.equal(t('en', 'tabCraft'), '🔨 Craft');
  assert.equal(t('ja', 'tabCraft'), '🔨 クラフト');
  for (const it of Object.values(ITEMS)) {
    assert.ok(L(it, 'name', 'en').length > 0, `Item ${it.id} missing nameEn`);
  }
  for (const isl of ISLANDS) {
    assert.ok(L(isl, 'name', 'en').length > 0, `Island ${isl.id} missing nameEn`);
  }
  for (const r of RESIDENTS_DATA) {
    assert.ok(r.nameEn && r.roleEn && r.greetingsEn?.length >= 2, `Resident ${r.id} missing EN text`);
  }
  assert.equal(STORY_CHAPTERS.length, 5, 'Expected 5 story chapters');
  assert.equal(QUESTS.length, 30, 'Expected 30 story episodes');
  for (const ch of STORY_CHAPTERS) {
    assert.ok(ch.titleEn && ch.subtitleEn && ch.shardNameEn, `Chapter ${ch.id} missing EN text`);
  }
  for (const q of QUESTS) {
    assert.ok(q.titleEn && q.descEn && q.stepHintEn && q.rewardTextEn && q.introEn && q.outroEn, `Episode ${q.id} missing EN text`);
  }
});

test('3D DDA voxel raycast hits exact block face and adjacent placement cell', () => {
  const world = new VoxelWorld();
  world.set(0, 0, -3, 'cream_plush');
  const hit = world.raycast({ x: 0.5, y: 0.5, z: 0.5 }, { x: 0, y: 0, z: -1 }, 9);
  assert.ok(hit, 'Raycast should hit block at (0,0,-3)');
  assert.equal(hit.x, 0);
  assert.equal(hit.y, 0);
  assert.equal(hit.z, -3);
  assert.equal(hit.nz, 1);
  assert.equal(hit.placeZ, -2);
});

test('BuildingSystem: single placement, rotation, dye, hold-to-remove & undo work cleanly', () => {
  const world = new VoxelWorld();
  generateSkyWorld(world);
  const state = new GameState();
  const building = new BuildingSystem(null, world, state, null, null);

  state.selectHotbar(0); // cream_plush (starts with 12)
  const startStock = state.getCount('cream_plush');
  state.rotate90(); // rot = 1

  const hit = { x: -3, y: 0, z: -3, nx: 0, ny: 1, nz: 0, placeX: -3, placeY: 1, placeZ: -3, block: world.get(-3, 0, -3) };
  const placed = building.placeAt(hit, { x: 0.5, y: 1, z: 6.5 }, { x: 0, y: 0, z: -1 });
  assert.equal(placed.ok, true);
  assert.equal(world.get(-3, 1, -3)?.id, 'cream_plush');
  assert.equal(world.get(-3, 1, -3)?.rot, 1);
  assert.equal(state.getCount('cream_plush'), startStock - 1);

  // Dye the placed block
  state.cycleDye(); // pink
  const dyeRes = building.dyeAt({ x: -3, y: 1, z: -3, block: world.get(-3, 1, -3) });
  assert.equal(dyeRes.ok, true);
  assert.equal(world.get(-3, 1, -3)?.dye, state.getCurrentDye().hex);

  // Undo dye -> returns to null dye
  assert.equal(building.undo(), true);
  assert.equal(world.get(-3, 1, -3)?.dye, null);

  // Hold-to-remove requires full REMOVE_HOLD_SEC (anti-accident protection)
  const targetHit = { x: -3, y: 1, z: -3, block: world.get(-3, 1, -3) };
  const partial = building.tickHoldRemove(REMOVE_HOLD_SEC * 0.5, true, targetHit);
  assert.equal(partial.removed, null);
  assert.ok(partial.progress > 0.4 && partial.progress < 0.6);
  const done = building.tickHoldRemove(REMOVE_HOLD_SEC * 0.6, true, targetHit);
  assert.equal(done.removed?.id, 'cream_plush');
  assert.equal(world.has(-3, 1, -3), false);
  assert.equal(state.getCount('cream_plush'), startStock);
});

test('BuildingSystem: continuous line placement lays multiple bridge blocks at once & undoes as batch', () => {
  const world = new VoxelWorld();
  generateSkyWorld(world);
  const state = new GameState();
  const building = new BuildingSystem(null, world, state, null, null);

  state.assignHotbar(0, 'bridge_plank'); // starts with 8
  state.toggleLineMode();
  assert.equal(state.lineMode, true);

  // Extend bridge east from x=12 across sky gap (x=13, 14, 15, 16)
  const hit = { x: 12, y: 0, z: -2, nx: 1, ny: 0, nz: 0, placeX: 13, placeY: 0, placeZ: -2, block: world.get(12, 0, -2) };
  const res = building.placeAt(hit, { x: 11, y: 1, z: -2 }, { x: 1, y: 0, z: 0 });
  assert.equal(res.ok, true);
  assert.equal(res.count, 3); // x=13,14,15 (stops at existing dock x=16!)
  assert.equal(world.get(13, 0, -2)?.id, 'bridge_plank');
  assert.equal(world.get(14, 0, -2)?.id, 'bridge_plank');
  assert.equal(world.get(15, 0, -2)?.id, 'bridge_plank');

  // Batch undo removes all 3 cleanly and refunds stock
  assert.equal(building.undo(), true);
  assert.equal(world.has(13, 0, -2), false);
  assert.equal(world.has(15, 0, -2), false);
  assert.equal(state.getCount('bridge_plank'), 8);
});

test('Crafting system validates materials, crafts blocks/furniture & completes Ep.2 in sequence', () => {
  const state = new GameState();
  // First clear Ep.1 (Meet Mokku) so Ep.2 is the active sequential episode
  state.addFriendship('mokku', 1);
  assert.equal(state.quests.q1_meet.done, true);
  assert.equal(state.getActiveQuest().id, 'q2_craft');

  const rec = RECIPES.find((r) => r.id === 'r_cream_plush');
  assert.equal(canCraft(state, rec), true);
  const beforeCotton = state.getCount('cotton');
  const beforePlush = state.getCount('cream_plush');

  const res = craftRecipe(state, 'r_cream_plush');
  assert.equal(res.ok, true);
  assert.equal(state.getCount('cotton'), beforeCotton - 2);
  // Ep.2 reward adds 📜 House Blueprint + 16 cream_plush (plus 4 crafted)!
  assert.equal(state.quests.q2_craft.done, true);
  assert.equal(state.getCount('house_blueprint'), 1);
  assert.equal(state.getCount('cream_plush'), beforePlush + 4 + 16);
});

test('Farming system plants seed, waters, grows to stage 2, harvests & completes Ep.5 in sequence', () => {
  const world = new VoxelWorld();
  generateSkyWorld(world);
  const state = new GameState();
  const building = new BuildingSystem(null, world, state, null, null);
  const farming = new FarmingSystem(null, world, state, null, null);

  // Advance Ep.1 -> Ep.4 sequentially: house blueprint + Flower Meadow nectar -> flowerpot craft!
  state.addFriendship('mokku', 1);
  state.recordCraft();
  buildCompleteBlueprintHouse(world, state, building);
  assert.equal(state.getActiveQuest().id, 'q4_meadow');
  // Simply stepping on Flower Meadow must NOT clear Ep.4 — must gather Meadow Nectar & craft Flower Pot!
  state.recordIslandVisited('meadow');
  assert.equal(state.quests.q4_meadow.done, false, 'Just visiting Flower Meadow must NOT clear Ep.4!');
  state.addItem('meadow_nectar', 2);
  const gNectar = state.recordGather('meadow_nectar', 2);
  assert.equal(gNectar.isNewMaterial, true, 'First Meadow Nectar triggers new biome material discovery!');
  assert.equal(gNectar.materialsReady, true, '2 Meadow Nectar + stone makes Flower Pot ready to craft!');
  assert.equal(craftRecipe(state, 'r_flowerpot').ok, true);
  assert.equal(state.quests.q4_meadow.done, true);
  assert.equal(state.getActiveQuest().id, 'q5_farm');

  // Plant on empty farm_soil at (5, 0, 3)
  const p = farming.plant(5, 0, 3);
  assert.equal(p.ok, true);
  assert.equal(farming.getCropAt(5, 0, 3).stage, 0);

  // Water and advance simulation time
  const w = farming.water(5, 0, 3);
  assert.equal(w.ok, true);
  farming.update(10);
  farming.update(15);
  assert.equal(farming.getCropAt(5, 0, 3).stage, 2);

  // Harvest mature crop
  const h = farming.harvest(5, 0, 3);
  assert.equal(h.ok, true);
  assert.equal(state.quests.q5_farm.done, true);
  assert.equal(state.isIslandUnlocked('orchard'), true, 'Clearing Ep.5 unlocks Peach Orchard bridge');
  assert.equal(farming.getCropAt(5, 0, 3), null);
});

test('Zero walk-only visit_island quests: all 30 episodes play through Minecraft Gather -> Craft -> Build & save round-trip', () => {
  const world = new VoxelWorld();
  generateSkyWorld(world);
  const state = new GameState();
  const building = new BuildingSystem(null, world, state, null, null);
  const farming = new FarmingSystem(null, world, state, null, null);

  // Structural guarantee: ZERO boring walk-only `visit_island` episodes remain, and every recipe ingredient exists!
  assert.equal(QUESTS.filter((q) => q.action === 'visit_island').length, 0, 'Zero walk-only visit_island quests!');
  for (const r of RECIPES) {
    assert.ok(ITEMS[r.out], `Recipe ${r.id} output ${r.out} exists`);
    for (const matId of Object.keys(r.in)) {
      assert.ok(ITEMS[matId], `Recipe ${r.id} ingredient ${matId} exists`);
    }
  }

  // Helper: simulate gathering an island's materials & crafting the quest's target item!
  const gatherAndCraft = (gatherDrops, recipeId) => {
    for (const [mat, cnt] of Object.entries(gatherDrops)) {
      state.addItem(mat, cnt);
      state.recordGather(mat, cnt);
    }
    const r = craftRecipe(state, recipeId);
    assert.equal(r.ok, true, `Expected recipe ${recipeId} to craft cleanly`);
  };

  // Guard check: placing 10 blocks + lanterns on Ep.1 must NEVER accidentally finish Ep.3!
  for (let i = 0; i < 8; i++) state.recordBlockPlaced('cream_plush');
  state.recordBlockPlaced('lantern');
  assert.equal(state.quests.q3_house.done, false, 'Ep.3 must NOT complete while still on Ep.1!');
  assert.equal(state.getActiveQuest().id, 'q1_meet');
  assert.deepEqual(state.getUnlockedIslands(), ['village'], 'Only Starter Village unlocked initially');
  assert.equal(world.has(14, 0, -2), false, 'Meadow sky gap is open before Ep.3');

  // Play all 30 episodes sequentially through Gather -> Craft -> Build!
  state.addFriendship('mokku', 1); // Ep.1
  state.recordCraft(); // Ep.2
  buildCompleteBlueprintHouse(world, state, building); // Ep.3 -> 24 real voxels -> unlocks meadow bridge!
  assert.equal(state.quests.q3_house.done, true);
  assert.equal(state.isIslandUnlocked('meadow'), true);
  syncUnlockedBridges(world, state.getUnlockedIslands());
  assert.equal(world.has(14, 0, -2), true, 'Rainbow Bridge to Flower Meadow materialized!');

  gatherAndCraft({ meadow_nectar: 2 }, 'r_flowerpot'); // Ep.4 (Flower Meadow)
  state.recordHarvest(); // Ep.5 -> unlocks orchard
  gatherAndCraft({ peach_fruit: 2 }, 'r_peach_plush'); // Ep.6 (Peach Orchard, Ch.1) -> unlocks windmill
  gatherAndCraft({ wind_feather: 2 }, 'r_cloud_block'); // Ep.7 (Windmill Hill) -> unlocks rainbow
  gatherAndCraft({ yuzu_drop: 2 }, 'r_mint_plush'); // Ep.8 (Rainbow Falls) -> unlocks crystal
  state.addItem('crystal', 3); state.recordGather('crystal', 3); // Ep.9 (Crystal Cave) -> unlocks hotspring
  buildSite(world, state, building, 'q2_4_hotspring'); // Ep.10 (Cloud Springs) -> unlocks music
  gatherAndCraft({ melody_gem: 2 }, 'r_music_box'); // Ep.11 (Music Box Isle)
  for (let i = 0; i < 5; i++) state.recordBlockPlaced('music_box'); // Ep.12 (Ch.2) -> unlocks harbor
  gatherAndCraft({ wind_feather: 2 }, 'r_sky_plush'); // Ep.13 (Balloon Harbor) -> unlocks bakery
  buildSite(world, state, building, 'q3_2_bakery'); // Ep.14 (Sweet Pastry Isle) -> unlocks library
  gatherAndCraft({ cloud_scroll: 2 }, 'r_bookshelf'); // Ep.15 (Cloud Library Isle) -> unlocks clockwork
  gatherAndCraft({ melody_gem: 2 }, 'r_toy_clock'); // Ep.16 (Toy Clockwork Isle)
  gatherAndCraft({ sugar_berry: 1 }, 'r_plush_sofa'); // Ep.17 (Home Furniture Craft)
  for (let i = 0; i < 3; i++) state.addFriendship('mokku', 1); // Ep.18 (Ch.3) -> unlocks star
  gatherAndCraft({ star_shard: 2, crystal: 1 }, 'r_star_block'); // Ep.19 (Star Sky Island) -> unlocks aurora
  buildSite(world, state, building, 'q4_2_aurora'); // Ep.20 (Aurora Crystal Isle)
  for (let i = 0; i < 2; i++) state.recordHarvest(); // Ep.21
  for (let i = 0; i < 3; i++) state.recordBlockPlaced('lantern'); // Ep.22
  state.addItem('star_shard', 3); state.recordGather('star_shard', 3); // Ep.23 (Star Crystal Mining)
  state.addFriendship('popo', 1); // Ep.24 (Ch.4) -> unlocks sanctuary
  gatherAndCraft({ star_shard: 2 }, 'r_star_arch'); // Ep.25 (Cloud Sanctuary) -> unlocks castle
  gatherAndCraft({ star_shard: 2 }, 'r_royal_throne'); // Ep.26 (Cloud Castle Throne Craft)
  for (let i = 0; i < 6; i++) state.recordBlockPlaced('star_block'); // Ep.27
  for (let i = 0; i < 3; i++) state.addFriendship('luna', 1); // Ep.28
  state.addFriendship('luna', 1); // Ep.29
  for (let i = 0; i < 2; i++) state.recordCraft(); // Ep.30 (Ch.5 Finale!)

  assert.equal(state.getCompletedQuestCount(), 30, 'All 30 story episodes completed sequentially');
  assert.equal(state.getUnlockedIslands().length, 16, 'All 16 sky islands unlocked via bridges');
  assert.equal(state.getEarnedStarShards(), 5, 'All 5 chapter Star Shards earned');
  assert.ok(state.stats.discoveredMaterials.length >= 8, 'Discovered all biome-exclusive materials across the islands');

  syncUnlockedBridges(world, state.getUnlockedIslands());
  world.set(4, 1, -2, 'pink_plush', 2, '#C7BAFA');
  world.set(4, 2, -2, 'lantern', 0, null);

  const snap = state.serialize(world, farming);
  // The house, the three story buildings and 2 extra blocks (all 15 bridges stay clean in baseBlocks!)
  const siteTotal = Object.keys(STORY_BUILDS).reduce((n, id) => n + QUESTS.find((q) => q.id === id).target, 0);
  assert.equal(snap.deltas.length, HOUSE_BLUEPRINT_TOTAL + siteTotal + 2);
  assert.deepEqual(snap.houseBlueprintOrigin, DEFAULT_BLUEPRINT_ORIGIN);

  const world2 = new VoxelWorld();
  generateSkyWorld(world2);
  const state2 = new GameState();
  const farming2 = new FarmingSystem(null, world2, state2, null, null);
  assert.equal(state2.applySnapshot(snap, world2, farming2), true);

  assert.equal(world2.get(4, 1, -2)?.id, 'pink_plush');
  assert.equal(world2.get(4, 1, -2)?.rot, 2);
  assert.equal(world2.get(4, 1, -2)?.dye, '#C7BAFA');
  assert.deepEqual(state2.houseBlueprintOrigin, DEFAULT_BLUEPRINT_ORIGIN);
  assert.equal(evaluateHouseBlueprint(world2, state2.houseBlueprintOrigin).complete, true, 'All 24 hand-built house voxels restored permanently!');
  assert.equal(state2.quests.q1_meet.done, true);
  assert.equal(state2.quests.q5_6_finale.done, true);
  assert.equal(state2.getUnlockedIslands().length, 16);
  assert.equal(state2.getEarnedStarShards(), 5);
});

test('Progressive Disclosure & Dragon Quest Builders Blueprint: lay scroll -> 4 layers -> 24 real voxels -> unlock', () => {
  const world = new VoxelWorld();
  const { resources, landmarks } = generateSkyWorld(world);
  const state = new GameState();
  const building = new BuildingSystem(null, world, state, null, null);

  // Stage 1 (Ep.1): 0 hotbar slots
  assert.equal(state.getUnlockStage(), 1);
  assert.equal(state.getVisibleHotbar().length, 0);

  // Clear Ep.1 -> Stage 2 (Ep.2): still 0 hotbar slots (focused on Workbench Craft)
  state.addFriendship('mokku', 1);
  assert.equal(state.getUnlockStage(), 2);
  assert.equal(state.getVisibleHotbar().length, 0);

  // Clear Ep.2 -> Stage 3 (Ep.3): starts holding 📜 House Blueprint in slot 1!
  state.recordCraft();
  assert.equal(state.getUnlockStage(), 3);
  assert.deepEqual(state.getVisibleHotbar(), ['house_blueprint', 'cream_plush', 'pink_plush', 'roof_block', 'lantern']);
  assert.equal(state.getSelectedItemId(), 'house_blueprint');

  // Placement validation: sunny default plot passes, uneven cliff / workbench spot fails!
  assert.equal(canPlaceHouseBlueprint(world, DEFAULT_BLUEPRINT_ORIGIN, landmarks, resources).ok, true);
  assert.equal(canPlaceHouseBlueprint(world, { x: 4, y: 1, z: -1 }, landmarks, resources).ok, false, 'Workbench area blocked');
  assert.equal(canPlaceHouseBlueprint(world, { x: 14, y: 1, z: -2 }, landmarks, resources).ok, false, 'Open sky gap blocked');

  // Lay down the House Blueprint -> hotbar switches smoothly to 4 focused build slots & equips cream_plush!
  assert.equal(state.placeHouseBlueprint(DEFAULT_BLUEPRINT_ORIGIN), true);
  assert.deepEqual(state.getVisibleHotbar(), ['cream_plush', 'pink_plush', 'roof_block', 'lantern']);
  assert.equal(state.getSelectedItemId(), 'cream_plush');

  // Stray blocks outside the blueprint must NEVER advance Ep.3!
  building.placeAtCell(4, 1, 2, 'cream_plush');
  let ev = evaluateHouseBlueprint(world, state.houseBlueprintOrigin);
  state.syncHouseBlueprint(ev);
  assert.equal(ev.doneCount, 0, 'Stray block outside blueprint counts 0');
  assert.equal(state.quests.q3_house.done, false);

  // Layer 1 (7 cream_plush walls) -> auto-switches to pink_plush!
  for (const off of HOUSE_BLUEPRINT_LAYERS[0].offsets) {
    building.placeAtCell(DEFAULT_BLUEPRINT_ORIGIN.x + off.dx, DEFAULT_BLUEPRINT_ORIGIN.y + off.dy, DEFAULT_BLUEPRINT_ORIGIN.z + off.dz, 'cream_plush');
  }
  ev = evaluateHouseBlueprint(world, state.houseBlueprintOrigin);
  const resL1 = state.syncHouseBlueprint(ev);
  assert.equal(ev.doneCount, 7);
  assert.equal(resL1.layerCompleted, 1);
  assert.equal(state.getSelectedItemId(), 'pink_plush', 'Layer 1 done -> auto-selects pink_plush!');
  assert.equal(state.quests.q3_house.done, false, '7 blocks is NOT a finished house!');

  // Layer 2 (7 pink_plush upper walls) -> auto-switches to roof_block!
  for (const off of HOUSE_BLUEPRINT_LAYERS[1].offsets) {
    building.placeAtCell(DEFAULT_BLUEPRINT_ORIGIN.x + off.dx, DEFAULT_BLUEPRINT_ORIGIN.y + off.dy, DEFAULT_BLUEPRINT_ORIGIN.z + off.dz, 'pink_plush');
  }
  ev = evaluateHouseBlueprint(world, state.houseBlueprintOrigin);
  const resL2 = state.syncHouseBlueprint(ev);
  assert.equal(ev.doneCount, 14);
  assert.equal(resL2.layerCompleted, 2);
  assert.equal(state.getSelectedItemId(), 'roof_block', 'Layer 2 done -> auto-selects roof_block!');

  // Layer 3 (9 roof_block roof) -> auto-switches to lantern!
  for (const off of HOUSE_BLUEPRINT_LAYERS[2].offsets) {
    building.placeAtCell(DEFAULT_BLUEPRINT_ORIGIN.x + off.dx, DEFAULT_BLUEPRINT_ORIGIN.y + off.dy, DEFAULT_BLUEPRINT_ORIGIN.z + off.dz, 'roof_block');
  }
  ev = evaluateHouseBlueprint(world, state.houseBlueprintOrigin);
  const resL3 = state.syncHouseBlueprint(ev);
  assert.equal(ev.doneCount, 23);
  assert.equal(resL3.layerCompleted, 3);
  assert.equal(state.getSelectedItemId(), 'lantern', 'Layer 3 done -> auto-selects lantern!');
  assert.equal(state.quests.q3_house.done, false, 'Still needs final interior lantern!');

  // Removing 1 wall block accurately drops progress from 23 -> 22!
  building.removeAt(DEFAULT_BLUEPRINT_ORIGIN.x, DEFAULT_BLUEPRINT_ORIGIN.y, DEFAULT_BLUEPRINT_ORIGIN.z);
  ev = evaluateHouseBlueprint(world, state.houseBlueprintOrigin);
  state.syncHouseBlueprint(ev);
  assert.equal(ev.doneCount, 22);
  // Put it back cleanly
  building.placeAtCell(DEFAULT_BLUEPRINT_ORIGIN.x, DEFAULT_BLUEPRINT_ORIGIN.y, DEFAULT_BLUEPRINT_ORIGIN.z, 'cream_plush');

  // Layer 4 (1 interior lantern) -> completes Ep.3, leaves open 2-tall walkable doorway & keeps all 24 voxels!
  const lOff = HOUSE_BLUEPRINT_LAYERS[3].offsets[0];
  building.placeAtCell(DEFAULT_BLUEPRINT_ORIGIN.x + lOff.dx, DEFAULT_BLUEPRINT_ORIGIN.y + lOff.dy, DEFAULT_BLUEPRINT_ORIGIN.z + lOff.dz, 'lantern');
  ev = evaluateHouseBlueprint(world, state.houseBlueprintOrigin);
  const resDone = state.syncHouseBlueprint(ev);
  assert.equal(ev.doneCount, HOUSE_BLUEPRINT_TOTAL);
  assert.equal(resDone.completed, true);
  assert.equal(state.quests.q3_house.done, true);
  // Walkable 2-block-tall front doorway MUST stay open!
  assert.equal(world.has(DEFAULT_BLUEPRINT_ORIGIN.x + 1, DEFAULT_BLUEPRINT_ORIGIN.y, DEFAULT_BLUEPRINT_ORIGIN.z + 2), false);
  assert.equal(world.has(DEFAULT_BLUEPRINT_ORIGIN.x + 1, DEFAULT_BLUEPRINT_ORIGIN.y + 1, DEFAULT_BLUEPRINT_ORIGIN.z + 2), false);

  // Ep.4 Gather Meadow Nectar & Craft Flower Pot -> Stage 4 (Ep.5): 6 slots incl. seed & watering_can, auto-selects seed!
  state.addItem('meadow_nectar', 2);
  state.recordGather('meadow_nectar', 2);
  assert.equal(craftRecipe(state, 'r_flowerpot').ok, true);
  assert.equal(state.getUnlockStage(), 4);
  assert.equal(state.getVisibleHotbar().length, 6);
  assert.ok(state.getVisibleHotbar().includes('seed'));
  assert.ok(state.getVisibleHotbar().includes('watering_can'));
  assert.equal(state.getSelectedItemId(), 'seed');

  // Clear Ep.5 (Farm) + Ep.6 (Peach Orchard Gather -> Peach Plush Craft) -> Stage 5: full 9-slot hotbar!
  state.recordHarvest();
  state.addItem('peach_fruit', 2);
  state.recordGather('peach_fruit', 2);
  assert.equal(craftRecipe(state, 'r_peach_plush').ok, true);
  assert.equal(state.getUnlockStage(), 5);
  assert.equal(state.getVisibleHotbar().length, 9);

  // Essential story blocks (workbench at 5,1,0 & farm_soil at 5,0,3) cannot be accidentally deleted!
  const wbHit = { x: 5, y: 1, z: 0, block: world.get(5, 1, 0) };
  assert.equal(wbHit.block?.id, 'workbench');
  const wbRes = building.tickHoldRemove(REMOVE_HOLD_SEC * 2, true, wbHit);
  assert.equal(wbRes.removed, null, 'Workbench is protected from hold-remove');
  assert.equal(world.get(5, 1, 0)?.id, 'workbench');

  const soilHit = { x: 5, y: 0, z: 3, block: world.get(5, 0, 3) };
  assert.equal(soilHit.block?.id, 'farm_soil');
  const soilRes = building.tickHoldRemove(REMOVE_HOLD_SEC * 2, true, soilHit);
  assert.equal(soilRes.removed, null, 'Farm soil is protected from hold-remove');
});

test('Story buildings: free level ground, targets match the plans, and a save from the craft version of the episode carries on', () => {
  const world = new VoxelWorld();
  const { resources, landmarks } = generateSkyWorld(world);
  for (const [id, b] of Object.entries(STORY_BUILDS)) {
    const q = QUESTS.find((k) => k.id === id), { x, y, z } = b.origin;
    assert.equal(q.action, 'build_site');
    assert.equal(q.target, evaluateBuild(world, b.layers, b.origin).totalCount, `${id} target`);
    assert.deepEqual(q.guide.pos, { x: x + b.w / 2, y, z: z + b.d / 2 });
    assert.ok(q.buildName && q.buildNameEn);
    for (let dx = 0; dx < b.w; dx++) for (let dz = 0; dz < b.d; dz++) {
      assert.ok(world.has(x + dx, y - 1, z + dz), `${id}: ground under ${dx},${dz}`);
      for (let dy = 0; dy < b.h; dy++) assert.equal(world.has(x + dx, y + dy, z + dz), false, `${id}: free at ${dx},${dy},${dz}`);
    }
    for (const r of resources) assert.ok(r.x < x - 0.4 || r.x > x + b.w + 0.4 || r.z < z - 0.4 || r.z > z + b.d + 0.4 || Math.abs(r.y - y) > 2, `${id}: ${r.kind} in the way`);
    for (const l of landmarks) if (l.kind !== 'bunting') assert.ok(Math.hypot(l.x - x - b.w / 2, l.z - z - b.d / 2) > 3 || Math.abs(l.y - y) > 3, `${id}: ${l.kind} in the way`);
  }

  // A player who stood at Ep.10 when it was still "craft a tile".
  const state = new GameState();
  const quests = Object.fromEntries(QUESTS.map((q) => [q.id, { progress: q.ep < 10 ? 1 : 0, done: q.ep < 10 }]));
  state.applySnapshot({ version: 1, inventory: { wood: 3 }, quests, deltas: [] }, world);
  buildSite(world, state, new BuildingSystem(null, world, state, null, null), 'q2_4_hotspring');
  assert.equal(state.quests.q2_4_hotspring.done, true);
  assert.equal(state.isIslandUnlocked('music'), true);
});

test('Rainbow Sky Bridges build step-by-step via buildBridgeSteps/placeBridgeStep & Ep.3 safety net prevents soft-lock', () => {
  const world = new VoxelWorld();
  generateSkyWorld(world);
  const bridge = SKY_BRIDGES.find((b) => b.id === 'bridge_meadow');
  const rows = buildBridgeSteps(bridge);
  assert.ok(rows.length >= 4, `Expected >=4 wave rows for bridge_meadow, got ${rows.length}`);
  assert.equal(world.has(14, 0, -2), false, 'Gap open before wave build');
  for (const row of rows) placeBridgeStep(world, row);
  assert.equal(world.has(14, 0, -2), true, 'Gap filled cleanly after wave build');
  assert.equal(world.exportDeltas().length, 0, 'Wave-built bridge stays in baseBlocks (0 player deltas)');

  // Ep.3 safety net: if player somehow lacks lantern after laying blueprint, ensureEp3LanternSafety gifts 1!
  const state = new GameState();
  state.addFriendship('mokku', 1);
  state.recordCraft();
  assert.equal(state.getActiveQuest().id, 'q3_house');
  state.placeHouseBlueprint(DEFAULT_BLUEPRINT_ORIGIN);
  delete state.inventory.lantern;
  assert.equal(state.getCount('lantern'), 0);
  const gifted = state.ensureEp3LanternSafety();
  assert.equal(gifted, true, 'Safety net gifts a lantern when stock is 0 on Ep.3');
  assert.equal(state.getCount('lantern'), 1);
  assert.equal(state.getSelectedItemId(), 'lantern');
});

test('SoundEngine resolves cute fai-music BGM tracks by time of day & manual selection', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  assert.equal(BGM_TRACKS.length, 3);
  for (const tr of BGM_TRACKS) {
    const abs = path.join(root, tr.file);
    assert.ok(fs.existsSync(abs), `Missing BGM audio file: ${tr.file}`);
    assert.ok(fs.statSync(abs).size > 100000, `BGM file too small: ${tr.file}`);
  }
  const se = new SoundEngine();
  se.setTimeOfDay('day');
  assert.equal(se.getResolvedTrackId(), 'pokapoka');
  se.setTimeOfDay('sunset');
  assert.equal(se.getResolvedTrackId(), 'sweetcandy');
  se.setTimeOfDay('night');
  assert.equal(se.getResolvedTrackId(), 'nightglow');
  se.setBgmTrack('sweetcandy');
  se.setTimeOfDay('day');
  assert.equal(se.getResolvedTrackId(), 'sweetcandy');
});

test('tools/bundle.mjs builds complete offline PWA dist with JA/EN title assets & guide illustrations', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'mofumofu-bundle-'));
  try {
    const r = bundle(root, tmpOut);
    assert.ok(r.files >= 28, `Expected >=28 precached files, got ${r.files}`);
    const swText = fs.readFileSync(path.join(tmpOut, 'sw.js'), 'utf8');
    assert.ok(!swText.includes('__BUILD__'), 'sw.js BUILD placeholder replaced');
    assert.ok(!swText.includes('__PRECACHE__'), 'sw.js PRECACHE placeholder replaced');
    assert.ok(swText.includes('three.module.min.js'), 'Vendored three.js is precached for offline play');
    assert.ok(swText.includes('audio/pokapoka.mp3'), 'Cute BGM pokapoka.mp3 is precached');
    assert.ok(swText.includes('audio/sweetcandy.mp3'), 'Cute BGM sweetcandy.mp3 is precached');
    assert.ok(swText.includes('audio/nightglow.mp3'), 'Cute BGM nightglow.mp3 is precached');
    for (const asset of ['logo.png', 'banner.png', 'btn-start.png', 'btn-howto.png', 'btn-settings.png', 'btn-info.png']) {
      assert.ok(swText.includes(`img/title/${asset}`), `JA title asset img/title/${asset} precached`);
      assert.ok(swText.includes(`img/title/en/${asset}`), `EN title asset img/title/en/${asset} precached`);
    }
    assert.ok(swText.includes('img/guide/howto.jpg'), 'How-to guide illustration precached');
    assert.ok(swText.includes('img/guide/world.jpg'), 'World story illustration precached');
    const html = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
    assert.ok(html.includes('window.MOFUMOFU_BUILD'), 'Build ID injected into index.html');
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

console.log(`\nAll ${passed} tests passed! 🎉`);
