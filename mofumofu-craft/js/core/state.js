// js/core/state.js — Persistent game state, inventory, hotbar, quests, undo/redo, settings & world export.
import { DEFAULT_HOTBAR, INITIAL_INVENTORY, ITEMS, RECIPES, QUESTS, ISLANDS, DYE_COLORS } from './constants.js';
import { detectDefaultLang } from './i18n.js';

const SAVE_KEY = 'mofumofu_craft_vr_save_v3';
const SETTINGS_KEY = 'mofumofu_craft_vr_settings_v1';

const STAGE3_LAY_HOTBAR = ['house_blueprint', 'cream_plush', 'pink_plush', 'roof_block', 'lantern'];
const STAGE3_HOTBAR = ['cream_plush', 'pink_plush', 'roof_block', 'lantern'];
const STAGE4_HOTBAR = ['cream_plush', 'pink_plush', 'roof_block', 'lantern', 'seed', 'watering_can'];

export const BIOME_DISCOVERY_MATERIALS = new Set([
  'meadow_nectar',
  'peach_fruit',
  'wind_feather',
  'yuzu_drop',
  'crystal',
  'melody_gem',
  'sugar_berry',
  'cloud_scroll',
  'star_shard',
]);

export const DEFAULT_SETTINGS = {
  lang: detectDefaultLang(), // 'ja' | 'en'
  locomotion: 'teleport',    // 'teleport' | 'smooth'
  snapTurn: 45,              // 30 | 45 | 0 (smooth)
  seated: false,
  handedness: 'right',       // 'right' | 'left'
  volume: 0.7,
  bgm: true,
  bgmTrack: 'auto',          // 'auto' | 'pokapoka' | 'sweetcandy' | 'nightglow'
  textSize: 'normal',        // 'normal' | 'large'
  creative: false,           // true = infinite blocks, crafting & all 16 islands unlocked
  timeOfDay: 'day',          // 'day' | 'sunset' | 'night'
};

export class GameState {
  constructor() {
    this.inventory = { ...INITIAL_INVENTORY };
    this.hotbar = [...DEFAULT_HOTBAR];
    this.hotbarIndex = 0;
    this.rotation = 0;
    this.dyeIndex = 0;
    this.lineMode = false;

    this.settings = { ...DEFAULT_SETTINGS };
    this.quests = {};
    this.houseBlueprintOrigin = null; // { x, y, z } once player lays down the DQB House Blueprint!
    this.friendship = {
      mokku: 0, fuwari: 0, piyo: 0, mimi: 0,
      konta: 0, moko: 0, popo: 0, chai: 0, luna: 0,
      momo: 0, yuzu: 0, riri: 0, sora: 0, miruku: 0, haku: 0, toto: 0,
    };
    this.stats = {
      blocksPlaced: 0,
      lampsPlaced: 0,
      ep3Layer: 0,
      ep3LayerStats: null,
      crafted: 0,
      harvested: 0,
      crystalsMined: 0,
      totalTalks: 0,
      hasMoved: false,
      visitedIslands: ['village'],
      discoveredMaterials: [],
    };

    this.undoStack = []; // { type: 'set', x,y,z, prev, next } or batch { type: 'batch', edits: [...] }
    this.redoStack = [];
    this.maxUndo = 60;

    this.listeners = new Set();
    this._initQuests();
  }

  _initQuests() {
    for (const q of QUESTS) {
      if (!this.quests[q.id]) this.quests[q.id] = { progress: 0, done: false };
    }
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event = 'state', payload = null) {
    for (const fn of this.listeners) fn(event, payload);
  }

  /**
   * Progressive Disclosure Stage (1..5):
   * 1: Ep.1 Meet Mokku (0 hotbar, minimal 1-line HUD)
   * 2: Ep.2 First Craft at Workbench (0 hotbar, 3 starter recipes)
   * 3: Ep.3-4 Lay Blueprint, Hand-Build Cozy House & Cross First Rainbow Bridge
   * 4: Ep.5 Grow & Harvest Farm + Peach Orchard (6 slots incl. Seed & Watering Can)
   * 5: Chapter 1 Clear+ / Creative Mode (full 9 slots, all 37 recipes, mode chips & 16-island map)
   */
  getUnlockStage() {
    if (this.settings.creative || this.quests.q1_6_orchard?.done) return 5;
    if (this.quests.q4_meadow?.done) return 4;
    if (this.quests.q2_craft?.done) return 3;
    if (this.quests.q1_meet?.done) return 2;
    return 1;
  }

  getVisibleHotbar() {
    const stage = this.getUnlockStage();
    if (stage <= 2) return [];
    if (stage === 3) {
      if (!this.quests.q3_house?.done && !this.houseBlueprintOrigin) return STAGE3_LAY_HOTBAR;
      return STAGE3_HOTBAR;
    }
    if (stage === 4) return STAGE4_HOTBAR;
    return this.hotbar;
  }

  getSelectedItemId() {
    const vis = this.getVisibleHotbar();
    if (vis.length === 0) return this.hotbar[this.hotbarIndex] || 'cream_plush';
    const idx = Math.min(this.hotbarIndex, vis.length - 1);
    return vis[Math.max(0, idx)] || vis[0];
  }

  getSelectedItem() {
    return ITEMS[this.getSelectedItemId()] || ITEMS.cream_plush;
  }

  selectHotbar(index) {
    const vis = this.getVisibleHotbar();
    const len = vis.length > 0 ? vis.length : this.hotbar.length;
    this.hotbarIndex = ((index % len) + len) % len;
    this.emit('hotbar', this.hotbarIndex);
  }

  selectItemById(itemId) {
    const vis = this.getVisibleHotbar();
    const list = vis.length > 0 ? vis : this.hotbar;
    const idx = list.indexOf(itemId);
    if (idx !== -1) {
      this.hotbarIndex = idx;
      this.emit('hotbar', this.hotbarIndex);
      return true;
    }
    return false;
  }

  assignHotbar(slotIndex, itemId) {
    if (!ITEMS[itemId]) return;
    if (slotIndex < 0 || slotIndex >= this.hotbar.length) return;
    const existing = this.hotbar.indexOf(itemId);
    if (existing !== -1) {
      this.hotbarIndex = existing;
    } else {
      this.hotbar[slotIndex] = itemId;
      this.hotbarIndex = slotIndex;
    }
    this.emit('hotbar', this.hotbarIndex);
  }

  rotate90() {
    this.rotation = (this.rotation + 1) & 3;
    this.emit('rotate', this.rotation);
  }

  cycleDye() {
    this.dyeIndex = (this.dyeIndex + 1) % DYE_COLORS.length;
    this.emit('dye', DYE_COLORS[this.dyeIndex]);
    return DYE_COLORS[this.dyeIndex];
  }

  getCurrentDye() {
    return DYE_COLORS[this.dyeIndex] || DYE_COLORS[0];
  }

  toggleLineMode() {
    this.lineMode = !this.lineMode;
    this.emit('lineMode', this.lineMode);
    return this.lineMode;
  }

  getCount(itemId) {
    if (this.settings.creative) return 99;
    return this.inventory[itemId] || 0;
  }

  hasItem(itemId, amount = 1) {
    if (this.settings.creative) return true;
    return (this.inventory[itemId] || 0) >= amount;
  }

  addItem(itemId, amount = 1) {
    if (!ITEMS[itemId] || amount <= 0) return;
    this.inventory[itemId] = (this.inventory[itemId] || 0) + amount;
    this.emit('inventory', { itemId, delta: amount });
  }

  consumeItem(itemId, amount = 1) {
    if (this.settings.creative) return true;
    const have = this.inventory[itemId] || 0;
    if (have < amount) return false;
    this.inventory[itemId] = have - amount;
    if (this.inventory[itemId] <= 0) delete this.inventory[itemId];
    this.emit('inventory', { itemId, delta: -amount });
    return true;
  }

  pushUndo(entry) {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.maxUndo) this.undoStack.shift();
    this.redoStack.length = 0;
    this.emit('undoStack');
  }

  // === Strictly Sequential Story Progression (30 episodes / 5 Star Shards / 15 Sky Bridges) ===
  getActiveQuest() {
    for (const q of QUESTS) {
      if (!this.quests[q.id]?.done) return { ...q, ...(this.quests[q.id] || { progress: 0, done: false }) };
    }
    return null;
  }

  getUnlockedIslands() {
    if (this.settings.creative) return ISLANDS.map((i) => i.id);
    const unlocked = ['village'];
    for (const q of QUESTS) {
      if (q.unlocksIsland && this.quests[q.id]?.done && !unlocked.includes(q.unlocksIsland)) {
        unlocked.push(q.unlocksIsland);
      }
    }
    return unlocked;
  }

  isIslandUnlocked(islandId) {
    return this.getUnlockedIslands().includes(islandId);
  }

  getIslandUnlockEpisode(islandId) {
    return QUESTS.find((q) => q.unlocksIsland === islandId) || null;
  }

  getNextBridgeQuest() {
    const active = this.getActiveQuest();
    if (!active) return null;
    const idx = QUESTS.findIndex((q) => q.id === active.id);
    for (let i = Math.max(0, idx); i < QUESTS.length; i++) {
      if (QUESTS[i].unlocksIsland) return QUESTS[i];
    }
    return null;
  }

  getEarnedStarShards() {
    let count = 0;
    for (const q of QUESTS) {
      if (q.chapterClear && this.quests[q.id]?.done) count += 1;
    }
    return count;
  }

  getCompletedQuestCount() {
    let count = 0;
    for (const q of QUESTS) {
      if (this.quests[q.id]?.done) count += 1;
    }
    return count;
  }

  /**
   * Advances ONLY the currently active sequential episode!
   * Prevents confusing out-of-order completions (e.g. clearing Ep.3 while still on Ep.1).
   */
  advanceQuest(questId, progressValue = null, delta = 0) {
    const active = this.getActiveQuest();
    if (!active || active.id !== questId) return false;

    const def = QUESTS.find((q) => q.id === questId);
    if (!def) return false;
    const st = this.quests[questId] || (this.quests[questId] = { progress: 0, done: false });
    if (st.done) return false;

    if (progressValue !== null) st.progress = Math.max(st.progress, progressValue);
    else st.progress += delta;

    if (st.progress >= def.target) {
      const prevStage = this.getUnlockStage();
      st.progress = def.target;
      st.done = true;
      for (const [id, cnt] of Object.entries(def.reward || {})) {
        this.addItem(id, cnt);
      }
      // Stage transitions: auto-select the exact tool/block needed for the next tutorial step!
      const nextStage = this.getUnlockStage();
      if (nextStage === 3 && prevStage < 3) {
        if (this.getCount('house_blueprint') < 1 && !this.houseBlueprintOrigin) {
          this.addItem('house_blueprint', 1);
        }
        if (this.getCount('cream_plush') < 10) this.addItem('cream_plush', 10);
        if (this.getCount('pink_plush') < 10) this.addItem('pink_plush', 10);
        if (this.getCount('roof_block') < 10) this.addItem('roof_block', 10);
        if (this.getCount('lantern') < 2) this.addItem('lantern', 2);
        this.hotbarIndex = 0; // 📜 house_blueprint ready to lay down!
      } else if (nextStage === 4 && prevStage < 4) {
        if (this.getCount('seed') < 3) this.addItem('seed', 3);
        this.selectItemById('seed'); // seed ready for Ep.5 farm!
      } else if (nextStage === 5 && prevStage < 5) {
        this.hotbarIndex = 0;
      }
      if (nextStage > prevStage) {
        this.emit('stageUnlock', { prevStage, nextStage });
      }
      if (def.unlocksIsland) {
        this.emit('bridgeUnlocked', { islandId: def.unlocksIsland, quest: def });
      }
      this.emit('questComplete', def);
      return true;
    }
    this.emit('questProgress', { def, st });
    return false;
  }

  /** Lay down the Dragon Quest Builders House Blueprint at a validated ground origin `{ x, y, z }`. */
  placeHouseBlueprint(origin) {
    if (!origin) return false;
    this.houseBlueprintOrigin = {
      x: Math.floor(origin.x),
      y: Math.floor(origin.y),
      z: Math.floor(origin.z),
    };
    this.consumeItem('house_blueprint', 1);
    this.stats.ep3Layer = 0;
    this.hotbarIndex = 0; // Automatically switch from blueprint scroll to cream_plush (Step 1)!
    this.emit('blueprintPlaced', this.houseBlueprintOrigin);
    return true;
  }

  /**
   * Synchronize Ep.3 ("q3_house") directly from live VoxelWorld blueprint evaluation!
   * Guarantees honest 24-voxel hand-built completion, auto-selects each layer's block on transition,
   * and protects against material soft-locks.
   */
  syncHouseBlueprint(evalResult) {
    if (!evalResult) return { layerCompleted: null, completed: false };
    this.stats.ep3LayerStats = evalResult.layerStats;
    const active = this.getActiveQuest();
    if (!active || active.id !== 'q3_house') {
      return { layerCompleted: null, completed: false };
    }

    const st = this.quests.q3_house || (this.quests.q3_house = { progress: 0, done: false });
    if (st.done) return { layerCompleted: null, completed: false };

    const prevLayer = this.stats.ep3Layer ?? 0;
    const prevProgress = st.progress || 0;
    st.progress = evalResult.doneCount;

    let layerCompleted = null;
    if (evalResult.placed) {
      const nextLayer = evalResult.complete ? evalResult.layerStats.length : evalResult.activeLayerIndex;
      if (nextLayer > prevLayer && prevLayer >= 0) {
        layerCompleted = prevLayer + 1; // 1, 2, or 3
        if (!evalResult.complete && evalResult.activeLayer) {
          this.selectItemById(evalResult.activeLayer.itemId);
        }
      }
      this.stats.ep3Layer = Math.max(0, nextLayer);

      // Material safety net so a player can NEVER soft-lock mid-blueprint!
      if (!evalResult.complete && evalResult.activeLayer) {
        const needId = evalResult.activeLayer.itemId;
        if (this.getCount(needId) < 1) {
          this.addItem(needId, Math.max(1, Math.min(4, evalResult.activeLayer.remaining)));
          this.selectItemById(needId);
        }
      }
    }

    if (evalResult.complete) {
      const completed = this.advanceQuest('q3_house', evalResult.totalCount);
      return { layerCompleted, completed };
    }

    if (st.progress !== prevProgress || layerCompleted) {
      this.emit('questProgress', { def: active, st });
    }
    return { layerCompleted, completed: false };
  }

  /** The same for the story's other buildings: they have their own spot, and whatever runs out is handed to you. */
  syncStoryBuild(ev) {
    const q = this.getActiveQuest();
    if (q?.action !== 'build_site' || !ev) return { layerCompleted: null, completed: false };
    const st = this.quests[q.id];
    const before = this.siteLayer?.id === q.id ? this.siteLayer.n : 0;
    const n = ev.complete ? ev.layerStats.length : ev.activeLayerIndex;
    this.siteLayer = { id: q.id, n, stats: ev.layerStats };
    const layerCompleted = n > before ? n : null;
    if (ev.activeLayer) {
      const need = ev.activeLayer.itemId;
      if (this.getCount(need) < ev.activeLayer.remaining) this.addItem(need, ev.activeLayer.remaining - this.getCount(need));
    }
    const moved = st.progress !== ev.doneCount;
    st.progress = ev.doneCount;
    if (ev.complete) return { layerCompleted, completed: this.advanceQuest(q.id, ev.totalCount) };
    if (moved) this.emit('questProgress', { def: q, st });
    return { layerCompleted, completed: false };
  }

  recordBlockPlaced(itemId, x = undefined, y = undefined, z = undefined) {
    this.stats.blocksPlaced += 1;
    const isLamp = !!ITEMS[itemId]?.isLamp;
    if (isLamp) this.stats.lampsPlaced += 1;

    const active = this.getActiveQuest();
    if (!active) return { counted: false, outsidePlot: false };

    if (active.action === 'build_house') {
      // Ep.3 is evaluated directly from live VoxelWorld cells via syncHouseBlueprint()!
      if (this.houseBlueprintOrigin && x !== undefined && z !== undefined) {
        const ox = this.houseBlueprintOrigin.x;
        const oz = this.houseBlueprintOrigin.z;
        const inFootprint = x >= ox && x <= ox + 2 && z >= oz && z <= oz + 2;
        return { counted: inFootprint, outsidePlot: !inFootprint };
      }
      return { counted: false, outsidePlot: true };
    } else if (active.action === 'place_block') {
      this.advanceQuest(active.id, null, 1);
    } else if (active.action === 'place_lamp' && isLamp) {
      this.advanceQuest(active.id, null, 1);
    }
    return { counted: true, outsidePlot: false };
  }

  /** Safety net: if player is on Ep.3 and runs out of lantern (or blueprint scroll), gift 1! */
  ensureEp3LanternSafety() {
    const active = this.getActiveQuest();
    if (active?.id !== 'q3_house') return false;
    if (!this.houseBlueprintOrigin && this.getCount('house_blueprint') < 1) {
      this.addItem('house_blueprint', 1);
      this.selectItemById('house_blueprint');
      return true;
    }
    if (this.getCount('lantern') < 1) {
      this.addItem('lantern', 1);
      this.selectItemById('lantern');
      return true;
    }
    return false;
  }

  /** Return the target Recipe object for a `craft_item` quest (or null). */
  getQuestTargetRecipe(q = this.getActiveQuest()) {
    if (!q || q.action !== 'craft_item' || !q.targetItem) return null;
    return RECIPES.find((r) => r.out === q.targetItem) || null;
  }

  /** Return true when the player has gathered all ingredients needed for the active `craft_item` quest! */
  isCraftQuestReady(q = this.getActiveQuest()) {
    const rec = this.getQuestTargetRecipe(q);
    if (!rec) return false;
    if (this.settings.creative) return true;
    for (const [matId, need] of Object.entries(rec.in)) {
      if (!this.hasItem(matId, need)) return false;
    }
    return true;
  }

  /**
   * Record gathering a material from a 3D resource node!
   * Tracks first-time biome material discovery, advances `gather_item` quests,
   * and detects the exact moment a `craft_item` quest becomes ready to craft!
   */
  recordGather(itemId, amount = 1) {
    if (!Array.isArray(this.stats.discoveredMaterials)) this.stats.discoveredMaterials = [];
    let isNewMaterial = false;
    if (BIOME_DISCOVERY_MATERIALS.has(itemId) && !this.stats.discoveredMaterials.includes(itemId)) {
      this.stats.discoveredMaterials.push(itemId);
      isNewMaterial = true;
      this.emit('materialDiscovered', { itemId });
    }
    if (itemId === 'crystal') this.stats.crystalsMined += amount;

    const active = this.getActiveQuest();
    let materialsReady = false;
    if (active) {
      if (active.action === 'gather_item' && active.targetItem === itemId) {
        this.advanceQuest(active.id, null, amount);
      } else if (active.action === 'mine_crystal' && itemId === 'crystal') {
        this.advanceQuest(active.id, null, amount);
      } else if (active.action === 'craft_item') {
        materialsReady = this.isCraftQuestReady(active);
      }
    }
    return { isNewMaterial, materialsReady };
  }

  recordCraft(itemId = null) {
    this.stats.crafted += 1;
    const active = this.getActiveQuest();
    if (!active) return;
    if (active.action === 'craft') {
      this.advanceQuest(active.id, null, 1);
    } else if (active.action === 'craft_item' && active.targetItem && active.targetItem === itemId) {
      this.advanceQuest(active.id, null, 1);
    }
  }

  recordHarvest() {
    this.stats.harvested += 1;
    const active = this.getActiveQuest();
    if (active && active.action === 'harvest') {
      this.advanceQuest(active.id, null, 1);
    }
  }

  recordCrystalMined(amount = 1) {
    return this.recordGather('crystal', amount);
  }

  recordIslandVisited(islandId) {
    if (!this.stats.visitedIslands.includes(islandId)) {
      this.stats.visitedIslands.push(islandId);
      this.emit('islandDiscovered', islandId);
    }
    const active = this.getActiveQuest();
    if (active && active.action === 'visit_island' && active.targetIsland === islandId) {
      this.advanceQuest(active.id, 1);
    }
  }

  getTotalFriendshipHearts() {
    const sum = Object.values(this.friendship).reduce((a, b) => a + (b || 0), 0);
    return Math.max(1, Math.min(5, 1 + Math.floor(sum / 3)));
  }

  addFriendship(residentId, amount = 1) {
    this.friendship[residentId] = Math.min(5, (this.friendship[residentId] || 0) + amount);
    this.stats.totalTalks = (this.stats.totalTalks || 0) + 1;
    const active = this.getActiveQuest();
    if (active) {
      if (active.action === 'talk_resident' && active.targetResident === residentId) {
        this.advanceQuest(active.id, 1);
      } else if (active.action === 'talk_any') {
        this.advanceQuest(active.id, null, 1);
      }
    }
    this.emit('friendship', { residentId, level: this.friendship[residentId] });
  }

  updateSetting(key, value) {
    this.settings[key] = value;
    this.saveSettings();
    this.emit('setting', { key, value });
  }

  saveSettings() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
      }
    } catch { /* ignore private browsing quota */ }
  }

  loadSettings() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (raw) Object.assign(this.settings, JSON.parse(raw));
      }
    } catch { /* ignore */ }
  }

  serialize(voxelWorld, farmSystem) {
    return {
      version: 1,
      savedAt: Date.now(),
      inventory: this.inventory,
      hotbar: this.hotbar,
      hotbarIndex: this.hotbarIndex,
      quests: this.quests,
      houseBlueprintOrigin: this.houseBlueprintOrigin,
      friendship: this.friendship,
      stats: this.stats,
      timeOfDay: this.settings.timeOfDay,
      deltas: voxelWorld ? voxelWorld.exportDeltas() : [],
      crops: farmSystem ? farmSystem.serialize() : [],
    };
  }

  applySnapshot(data, voxelWorld, farmSystem) {
    if (!data || typeof data !== 'object') return false;
    if (data.inventory) this.inventory = { ...data.inventory };
    if (Array.isArray(data.hotbar) && data.hotbar.length > 0) this.hotbar = [...data.hotbar];
    if (typeof data.hotbarIndex === 'number') this.hotbarIndex = data.hotbarIndex;
    if (data.quests) this.quests = { ...data.quests };
    this.houseBlueprintOrigin = data.houseBlueprintOrigin ? { ...data.houseBlueprintOrigin } : null;
    this._initQuests();
    if (data.friendship) this.friendship = { ...this.friendship, ...data.friendship };
    if (data.stats) this.stats = { ...this.stats, ...data.stats };
    if (data.timeOfDay) this.settings.timeOfDay = data.timeOfDay;
    if (voxelWorld && Array.isArray(data.deltas)) voxelWorld.importDeltas(data.deltas);
    if (farmSystem && Array.isArray(data.crops)) farmSystem.deserialize(data.crops);
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.emit('loaded');
    return true;
  }

  saveToStorage(voxelWorld, farmSystem) {
    try {
      if (typeof localStorage === 'undefined') return false;
      const snap = this.serialize(voxelWorld, farmSystem);
      localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
      this.emit('saved', snap.savedAt);
      return true;
    } catch {
      return false;
    }
  }

  loadFromStorage(voxelWorld, farmSystem) {
    try {
      if (typeof localStorage === 'undefined') return false;
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      return this.applySnapshot(JSON.parse(raw), voxelWorld, farmSystem);
    } catch {
      return false;
    }
  }

  clearSave() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(SAVE_KEY);
    } catch { /* ignore */ }
  }
}
