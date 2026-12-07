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

console.log('Running もふもふクラフトVR simulation tests...');

test('16 floating islands, 16 residents, resources & landmarks generate cleanly', () => {
  const world = new VoxelWorld();
  const { resources, landmarks } = generateSkyWorld(world);
  assert.equal(ISLANDS.length, 16, 'Expected 16 floating sky islands');
  assert.equal(RESIDENTS_DATA.length, 16, 'Expected 16 original plush residents');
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
    assert.ok(q.titleEn && q.descEn && q.rewardTextEn && q.introEn && q.outroEn, `Episode ${q.id} missing EN text`);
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

test('Crafting system validates materials, crafts blocks/furniture & completes Ep.2', () => {
  const state = new GameState();
  const rec = RECIPES.find((r) => r.id === 'r_cream_plush');
  assert.equal(canCraft(state, rec), true);
  const beforeCotton = state.getCount('cotton');
  const beforePlush = state.getCount('cream_plush');

  const res = craftRecipe(state, 'r_cream_plush');
  assert.equal(res.ok, true);
  assert.equal(state.getCount('cotton'), beforeCotton - 2);
  // Ep.2 reward also adds +6 cream_plush on first craft!
  assert.equal(state.quests.q2_craft.done, true);
  assert.equal(state.getCount('cream_plush'), beforePlush + 4 + 6);
});

test('Farming system plants seed, waters, grows to stage 2, harvests & completes Ep.5', () => {
  const world = new VoxelWorld();
  generateSkyWorld(world);
  const state = new GameState();
  const farming = new FarmingSystem(null, world, state, null, null);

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
  assert.equal(farming.getCropAt(5, 0, 3), null);
});

test('30-episode story campaign, 5 Star Shards & delta world save/load round-trip cleanly', () => {
  const world = new VoxelWorld();
  generateSkyWorld(world);
  const state = new GameState();
  const farming = new FarmingSystem(null, world, state, null, null);

  world.set(-2, 1, -2, 'pink_plush', 2, '#C7BAFA');
  world.set(-2, 2, -2, 'lantern', 0, null);
  state.advanceQuest('q1_meet', 1);
  for (let i = 0; i < 26; i++) state.recordBlockPlaced('pink_plush');
  for (let i = 0; i < 4; i++) state.recordBlockPlaced('lantern');
  for (const isl of ISLANDS) state.recordIslandVisited(isl.id);
  for (let i = 0; i < 3; i++) state.recordHarvest();
  state.recordCrystalMined(6);
  for (let i = 0; i < 10; i++) state.recordCraft();
  for (let i = 0; i < 12; i++) state.addFriendship('mokku', 1);

  assert.equal(state.getCompletedQuestCount(), 30, 'All 30 story episodes completed');
  assert.equal(state.getEarnedStarShards(), 5, 'All 5 chapter Star Shards earned');

  const snap = state.serialize(world, farming);
  assert.equal(snap.deltas.length, 2, 'Only 2 modified voxels stored in compact delta');

  const world2 = new VoxelWorld();
  generateSkyWorld(world2);
  const state2 = new GameState();
  const farming2 = new FarmingSystem(null, world2, state2, null, null);
  assert.equal(state2.applySnapshot(snap, world2, farming2), true);

  assert.equal(world2.get(-2, 1, -2)?.id, 'pink_plush');
  assert.equal(world2.get(-2, 1, -2)?.rot, 2);
  assert.equal(world2.get(-2, 1, -2)?.dye, '#C7BAFA');
  assert.equal(state2.quests.q1_meet.done, true);
  assert.equal(state2.quests.q4_meadow.done, true);
  assert.equal(state2.quests.q6_crystal.done, true);
  assert.equal(state2.quests.q7_star.done, true);
  assert.equal(state2.quests.q8_hills.done, true);
  assert.equal(state2.quests.q9_castle.done, true);
  assert.equal(state2.quests.q5_6_finale.done, true);
  assert.equal(state2.getEarnedStarShards(), 5);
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
