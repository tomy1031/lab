// js/core/state.js — Persistent game state, inventory, hotbar, quests, undo/redo, settings & world export.
import { DEFAULT_HOTBAR, INITIAL_INVENTORY, ITEMS, QUESTS, DYE_COLORS } from './constants.js';
import { detectDefaultLang } from './i18n.js';

const SAVE_KEY = 'mofumofu_craft_vr_save_v1';
const SETTINGS_KEY = 'mofumofu_craft_vr_settings_v1';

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
  creative: false,           // true = infinite blocks & crafting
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
    this.friendship = {
      mokku: 0, fuwari: 0, piyo: 0, mimi: 0,
      konta: 0, moko: 0, popo: 0, chai: 0, luna: 0,
      momo: 0, yuzu: 0, riri: 0, sora: 0, miruku: 0, haku: 0, toto: 0,
    };
    this.stats = {
      blocksPlaced: 0,
      lampsPlaced: 0,
      crafted: 0,
      harvested: 0,
      crystalsMined: 0,
      totalTalks: 0,
      visitedIslands: ['village'],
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

  getSelectedItemId() {
    return this.hotbar[this.hotbarIndex] || 'cream_plush';
  }

  getSelectedItem() {
    return ITEMS[this.getSelectedItemId()] || ITEMS.cream_plush;
  }

  selectHotbar(index) {
    const len = this.hotbar.length;
    this.hotbarIndex = ((index % len) + len) % len;
    this.emit('hotbar', this.hotbarIndex);
  }

  assignHotbar(slotIndex, itemId) {
    if (!ITEMS[itemId]) return;
    if (slotIndex < 0 || slotIndex >= this.hotbar.length) return;
    // If already in hotbar, just focus it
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

  // Quest & Story progression (30 episodes / 5 Star Shards)
  getActiveQuest() {
    for (const q of QUESTS) {
      if (!this.quests[q.id]?.done) return { ...q, ...(this.quests[q.id] || { progress: 0, done: false }) };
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

  advanceQuest(questId, progressValue = null, delta = 0) {
    const def = QUESTS.find((q) => q.id === questId);
    if (!def) return false;
    const st = this.quests[questId] || (this.quests[questId] = { progress: 0, done: false });
    if (st.done) return false;

    if (progressValue !== null) st.progress = Math.max(st.progress, progressValue);
    else st.progress += delta;

    if (st.progress >= def.target) {
      st.progress = def.target;
      st.done = true;
      for (const [id, cnt] of Object.entries(def.reward || {})) {
        this.addItem(id, cnt);
      }
      this.emit('questComplete', def);
      return true;
    }
    this.emit('questProgress', { def, st });
    return false;
  }

  recordBlockPlaced(itemId) {
    this.stats.blocksPlaced += 1;
    if (ITEMS[itemId]?.isLamp) this.stats.lampsPlaced += 1;
    // Ep.3: 5 blocks + 1 lamp = 6
    const bScore = Math.min(5, this.stats.blocksPlaced);
    const lScore = Math.min(1, this.stats.lampsPlaced);
    this.advanceQuest('q3_house', bScore + lScore);
    this.advanceQuest('q2_6_decor', this.stats.blocksPlaced);
    this.advanceQuest('q4_4_lamps', this.stats.lampsPlaced);
    this.advanceQuest('q5_3_build30', this.stats.blocksPlaced);
  }

  recordCraft() {
    this.stats.crafted += 1;
    this.advanceQuest('q2_craft', 1);
    this.advanceQuest('q3_5_craft5', this.stats.crafted);
    this.advanceQuest('q5_6_finale', this.stats.crafted);
  }

  recordHarvest() {
    this.stats.harvested += 1;
    this.advanceQuest('q5_farm', 1);
    this.advanceQuest('q4_3_harvest3', this.stats.harvested);
  }

  recordCrystalMined(amount = 1) {
    this.stats.crystalsMined += amount;
    this.advanceQuest('q6_crystal', this.stats.crystalsMined);
    this.advanceQuest('q4_5_mine6', this.stats.crystalsMined);
  }

  recordIslandVisited(islandId) {
    if (!this.stats.visitedIslands.includes(islandId)) {
      this.stats.visitedIslands.push(islandId);
      this.emit('islandDiscovered', islandId);
    }
    if (islandId === 'meadow') this.advanceQuest('q4_meadow', 1);
    if (islandId === 'orchard') this.advanceQuest('q1_6_orchard', 1);
    if (islandId === 'windmill') this.advanceQuest('q8_hills', 1);
    if (islandId === 'rainbow') this.advanceQuest('q2_2_rainbow', 1);
    if (islandId === 'hotspring') this.advanceQuest('q2_4_hotspring', 1);
    if (islandId === 'music') this.advanceQuest('q2_5_music', 1);
    if (islandId === 'harbor') this.advanceQuest('q3_1_harbor', 1);
    if (islandId === 'bakery') this.advanceQuest('q3_2_bakery', 1);
    if (islandId === 'library') this.advanceQuest('q3_3_library', 1);
    if (islandId === 'clockwork') this.advanceQuest('q3_4_clockwork', 1);
    if (islandId === 'star') this.advanceQuest('q7_star', 1);
    if (islandId === 'aurora') this.advanceQuest('q4_2_aurora', 1);
    if (islandId === 'sanctuary') this.advanceQuest('q5_1_sanctuary', 1);
    if (islandId === 'castle') this.advanceQuest('q9_castle', 1);

    const visitedCount = this.stats.visitedIslands.length;
    this.advanceQuest('q4_6_explore10', visitedCount);
    this.advanceQuest('q5_5_all16', visitedCount);
  }

  getTotalFriendshipHearts() {
    const sum = Object.values(this.friendship).reduce((a, b) => a + (b || 0), 0);
    return Math.max(1, Math.min(5, 1 + Math.floor(sum / 3)));
  }

  addFriendship(residentId, amount = 1) {
    this.friendship[residentId] = Math.min(5, (this.friendship[residentId] || 0) + amount);
    this.stats.totalTalks = (this.stats.totalTalks || 0) + 1;
    this.advanceQuest('q3_6_friends', this.stats.totalTalks);
    this.advanceQuest('q5_4_friends12', this.stats.totalTalks);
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
