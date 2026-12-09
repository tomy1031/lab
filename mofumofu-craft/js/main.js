// js/main.js — MOFUMOFU CRAFT VR (もふもふクラフトVR) entry point.
// Three.js / WebXR, 16 floating sky islands, 16 original plush residents + 14 animals,
// 5-chapter 30-episode story, radiant pastel bloom, bilingual JA/EN UI & offline PWA.
import * as THREE from 'three';
import { ISLANDS, ITEMS, MAX_REACH, PLACEABLE_KINDS, RESIDENTS_DATA, STORY_CHAPTERS } from './core/constants.js';
import { t, L } from './core/i18n.js';
import { GameState } from './core/state.js';
import { SoundEngine } from './core/audio.js';
import { VoxelWorld } from './world/voxel.js';
import { generateSkyWorld } from './world/islands.js';
import { syncUnlockedBridges, getBridgeForIsland, buildBridgeSteps, placeBridgeStep } from './world/bridges.js';
import { GuidanceSystem } from './world/guidance.js';
import { SkyEnvironment } from './world/sky.js';
import { PastelBloomComposer } from './world/bloom.js';
import { WorldRenderer } from './world/renderer.js';
import { ResidentManager } from './entities/residents.js';
import { BuildingSystem } from './systems/building.js';
import { FarmingSystem } from './systems/farming.js';
import { PlayerRig } from './xr/rig.js';
import { VRWristMenu } from './xr/wristMenu.js';
import { HudUI } from './ui/hud.js';

// === 1. Renderer, Scene & Camera ===
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
stage.appendChild(renderer.domElement);

const bloom = new PastelBloomComposer(renderer, window.innerWidth, window.innerHeight);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.08, 420);

// === 2. Core State, Audio, World & Systems ===
const state = new GameState();
state.loadSettings();

// Optional URL override ?lang=en|ja
const urlParams = new URLSearchParams(window.location.search);
const urlLang = urlParams.get('lang');
if (urlLang === 'ja' || urlLang === 'en') state.settings.lang = urlLang;

const lang = () => state.settings.lang || 'ja';

const audio = new SoundEngine();
audio.setVolume(state.settings.volume);
audio.setBgm(state.settings.bgm);
audio.setBgmTrack(state.settings.bgmTrack || 'auto');
audio.setTimeOfDay(state.settings.timeOfDay || 'day');

const voxelWorld = new VoxelWorld();
const { resources, landmarks } = generateSkyWorld(voxelWorld);

const sky = new SkyEnvironment(scene, landmarks);
const worldRenderer = new WorldRenderer(scene, voxelWorld, resources, landmarks);
const guidance = new GuidanceSystem(scene);
const residents = new ResidentManager(scene, worldRenderer);
const building = new BuildingSystem(scene, voxelWorld, state, worldRenderer, audio);
const farming = new FarmingSystem(scene, voxelWorld, state, worldRenderer, audio);
const rig = new PlayerRig(renderer, scene, camera, voxelWorld, state, audio);
rig.attachTextures(worldRenderer.textures, worldRenderer.roundedBoxGeo);

const hadSave = state.loadFromStorage(voxelWorld, farming);
sky.setTimeOfDay(state.settings.timeOfDay, true);
audio.setTimeOfDay(state.settings.timeOfDay);
syncUnlockedBridges(voxelWorld, state.getUnlockedIslands());
guidance.syncBridges(state.getUnlockedIslands());
worldRenderer.syncVoxels(true);

let currentIslandId = 'village';
let saveDebounce = null;
let orbitAngle = 0.55;
let lastTime = performance.now();
let vrSupportState = 'checking';
const activeBridgeBuilds = []; // [{ bridge, rows, idx, timer }]
let bridgeCameraPan = null;    // { targetYaw, targetPitch, remaining }
const _camFwd = new THREE.Vector3();

function scheduleSave() {
  clearTimeout(saveDebounce);
  saveDebounce = setTimeout(() => {
    state.saveToStorage(voxelWorld, farming);
  }, 4000);
}

function updateActiveSignpost(q) {
  if (!q) {
    guidance.setSignpost(null, '');
    return;
  }
  const lg = lang();
  const vr = rig.inXR;
  if (q.id === 'q1_meet') {
    guidance.setSignpost({ x: 2.5, y: 2.85, z: -0.5 }, t(lg, vr ? 'signTalkVr' : 'signTalkPc'));
  } else if (q.id === 'q2_craft') {
    guidance.setSignpost({ x: 5.5, y: 2.55, z: 0.5 }, t(lg, vr ? 'signCraftVr' : 'signCraftPc'));
  } else if (q.id === 'q3_house') {
    const blocks = state.stats.ep3Blocks || 0;
    const lamps = state.stats.ep3Lamps || 0;
    guidance.setHousePlotProgress(blocks, lamps);
    const label = blocks < 4
      ? t(lg, vr ? 'signHouseBlocksVr' : 'signHouseBlocksPc', { left: 4 - blocks })
      : t(lg, vr ? 'signHouseLanternVr' : 'signHouseLanternPc');
    guidance.setSignpost({ x: -2.0, y: 2.55, z: -3.0 }, label);
  } else if (q.id === 'q4_meadow') {
    guidance.setSignpost({ x: 12.5, y: 2.45, z: -1.5 }, t(lg, 'signBridgeCross'));
  } else if (q.id === 'q5_farm') {
    guidance.setSignpost({ x: 6.5, y: 2.35, z: 4.0 }, t(lg, vr ? 'signFarmVr' : 'signFarmPc'));
  } else {
    guidance.setSignpost(null, '');
  }
}

function syncStoryProgressionVisuals(skipBridgeSync = false) {
  const unlocked = state.getUnlockedIslands();
  if (!skipBridgeSync) {
    const changed = syncUnlockedBridges(voxelWorld, unlocked);
    if (changed) worldRenderer.syncVoxels(true);
    guidance.syncBridges(unlocked);
  }
  if (worldRenderer._playerCottageAnim === null) {
    worldRenderer.setPlayerCottageVisible(!!state.quests.q3_house?.done, false);
  }

  const q = state.getActiveQuest();
  if (!q) {
    guidance.setTarget(null);
    guidance.setHousePlotVisible(false);
    guidance.setSignpost(null, '');
    residents.setActiveQuestResident(null, lang());
    return;
  }
  const pos = q.guide?.pos || null;
  guidance.setTarget(pos);
  guidance.setHousePlotVisible(q.id === 'q3_house');
  if (q.id === 'q3_house') {
    guidance.setHousePlotProgress(state.stats.ep3Blocks || 0, state.stats.ep3Lamps || 0);
  }
  updateActiveSignpost(q);
  const highlightRes = q.action === 'talk_resident'
    ? q.targetResident
    : q.action === 'talk_any'
      ? q.speaker
      : null;
  residents.setActiveQuestResident(highlightRes, lang());
}

function warpToIsland(islandId) {
  if (!state.isIslandUnlocked(islandId)) return;
  const isl = ISLANDS.find((i) => i.id === islandId);
  if (!isl) return;
  rig.teleportTo(isl.spawn.x + 0.5, isl.spawn.y, isl.spawn.z + 0.5);
  currentIslandId = isl.id;
  state.recordIslandVisited(isl.id);
  hud.setIslandById(isl.id);
  hud.toast(t(lang(), 'toastWarp', { name: L(isl, 'name', lang()) }));
}

function goToBridgeForIsland(islandId) {
  const br = getBridgeForIsland(islandId);
  if (!br || !state.isIslandUnlocked(islandId)) {
    warpToIsland(islandId);
    return;
  }
  if (br.dockView) {
    rig.teleportTo(br.dockView.x, br.dockView.y, br.dockView.z);
    rig.yaw = br.dockView.yaw;
    rig.pitch = -0.06;
  }
  currentIslandId = br.fromIsland;
  hud.setIslandById(br.fromIsland);
  const toIsl = ISLANDS.find((i) => i.id === islandId);
  if (toIsl) hud.toast(t(lang(), 'toastBridgeUnlocked', { name: L(toIsl, 'name', lang()) }), 3800);
}

function cycleTimeOfDay() {
  const order = ['day', 'sunset', 'night'];
  const idx = (order.indexOf(state.settings.timeOfDay) + 1) % order.length;
  const next = order[idx];
  state.updateSetting('timeOfDay', next);
  sky.setTimeOfDay(next);
  audio.setTimeOfDay(next);
  hud.renderModeChips();
  const k = next === 'day' ? 'timeDayFull' : next === 'sunset' ? 'timeSunsetFull' : 'timeNightFull';
  hud.toast(t(lang(), 'toastTime', { label: t(lang(), k) }));
}

function takePhotoSnapshot() {
  bloom.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `mofumofu-island-${Date.now()}.png`;
  a.click();
  audio.playCraft();
  hud.toast(t(lang(), 'toastPhoto'));
}

function showEpisodeStoryLine(questDef, field = 'outro', withBridgeCelebration = false) {
  if (!questDef) return;
  const line = L(questDef, field, lang());
  if (!line) return;
  const sp = RESIDENTS_DATA.find((r) => r.id === questDef.speaker) || RESIDENTS_DATA[0];
  const ch = STORY_CHAPTERS.find((c) => c.id === questDef.chapter);
  const speakerLabel = `${L(sp, 'name', lang())}（${L(sp, 'role', lang())}）`;
  const epLabel = questDef.chapterClear && field === 'outro' && ch
    ? t(lang(), 'storyChapterClear', { chapter: L(ch, 'title', lang()) })
    : L(questDef, 'title', lang());

  let bridgeInfo = null;
  if (withBridgeCelebration && questDef.unlocksIsland) {
    const br = getBridgeForIsland(questDef.unlocksIsland);
    const fromIsl = ISLANDS.find((i) => i.id === (br?.fromIsland || 'village'));
    const toIsl = ISLANDS.find((i) => i.id === questDef.unlocksIsland);
    if (fromIsl && toIsl) {
      bridgeInfo = {
        islandId: toIsl.id,
        fromName: L(fromIsl, 'name', lang()),
        toName: L(toIsl, 'name', lang()),
      };
    }
  }
  hud.showStoryDialog(speakerLabel, epLabel, line, bridgeInfo);
}

function exportIslandFile() {
  const snap = state.serialize(voxelWorld, farming);
  const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mofumofu-craft-island.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  hud.toast(t(lang(), 'toastExport'));
}

let pendingEp2Outro = null;

function focusCameraOn(targetPos, duration = 2.1) {
  if (!targetPos) return;
  if (rig.inXR) {
    // VR comfort rule: NEVER force camera rotation! Pulse rainbow fireflies toward target instead!
    guidance.pulseRainbow(4.0);
    return;
  }
  const p = rig.getPlayerWorldPos();
  const dx = targetPos.x - p.x;
  const dy = targetPos.y - (p.y + 1.55);
  const dz = targetPos.z - p.z;
  const horiz = Math.max(0.1, Math.hypot(dx, dz));
  bridgeCameraPan = {
    targetYaw: Math.atan2(-dx, -dz),
    targetPitch: Math.max(-0.55, Math.min(0.45, Math.atan2(dy, horiz))),
    remaining: duration,
  };
}

function handleCraftFx(item, count, unlockedHouseStep) {
  // Celebrate right over the Workbench in 3D space (works in both PC & VR!)
  worldRenderer.spawnBurst(5.5, 2.2, 0.5, item?.color || '#FFE880', 14, 'star');
  worldRenderer.spawnBurst(5.5, 2.0, 0.5, '#FFB8DC', 10, 'puff');
  worldRenderer.spawnPlacePop?.(5, 1, 0, '#FFE47A');
  if (rig.inXR && unlockedHouseStep) {
    guidance.pulseRainbow(4.2);
    worldRenderer.spawnBurst(-2.0, 2.2, -3.0, '#FFE47A', 16, 'star');
  }
}

// === 3. VR 3D Wrist Menu & Desktop HUD ===
const wristMenu = new VRWristMenu(state, audio, {
  onUndo: () => {
    if (building.undo()) hud.toast(t(lang(), 'toastUndo'));
  },
  onTeleportIsland: warpToIsland,
  onToggleTime: cycleTimeOfDay,
  onCraftDone: handleCraftFx,
  onSave: () => {
    state.saveToStorage(voxelWorld, farming);
    hud.toast(t(lang(), 'toastSaved'));
  },
});
scene.add(wristMenu.group);

const hud = new HudUI(state, audio, {
  onMenuToggle: () => {},
  onTeleportIsland: warpToIsland,
  onGoToBridge: goToBridgeForIsland,
  onCraftDone: handleCraftFx,
  onFirstCraftRevealHouse: () => {
    // Smoothly pan PC camera from the Workbench directly to the glowing House Plot with 3D guides!
    focusCameraOn({ x: -2.0, y: 1.65, z: -3.0 }, 2.2);
    worldRenderer.spawnBurst(-2.0, 2.1, -3.0, '#FFE47A', 16, 'star');
    worldRenderer.spawnBurst(-2.0, 1.9, -3.0, '#9BE8FF', 12, 'puff');
    if (pendingEp2Outro) {
      const q = pendingEp2Outro;
      pendingEp2Outro = null;
      showEpisodeStoryLine(q, 'outro', false);
    }
  },
  onQuestCardClick: () => {
    const active = state.getActiveQuest();
    if (active) showEpisodeStoryLine(active, 'intro');
  },
  onPrologueDone: () => {
    state.stats.prologueSeen = true;
    scheduleSave();
    if (!('ontouchstart' in window)) renderer.domElement.requestPointerLock?.();
    const firstEp = state.getActiveQuest();
    if (firstEp) showEpisodeStoryLine(firstEp, 'intro');
  },
  onSetTime: (mode) => {
    sky.setTimeOfDay(mode);
    audio.setTimeOfDay(mode);
    hud.renderModeChips();
  },
  onSave: () => {
    state.saveToStorage(voxelWorld, farming);
    hud.toast(t(lang(), 'toastSaved'));
  },
  onPhoto: takePhotoSnapshot,
  onExportIsland: exportIslandFile,
  onImportIsland: (data) => {
    if (state.applySnapshot(data, voxelWorld, farming)) {
      sky.setTimeOfDay(state.settings.timeOfDay);
      audio.setTimeOfDay(state.settings.timeOfDay);
      syncStoryProgressionVisuals();
      worldRenderer.syncVoxels(true);
      state.saveToStorage(voxelWorld, farming);
    }
  },
  onResetWorld: () => {
    state.clearSave();
    voxelWorld.importDeltas([]);
    farming.crops.clear();
    farming.seedInitial();
    syncStoryProgressionVisuals();
    worldRenderer.syncVoxels(true);
    hud.toast(t(lang(), 'toastReset'));
  },
});

const titleEl = document.getElementById('title');
const hudEl = document.getElementById('hud');
const btnVR = document.getElementById('btn-vr');
const btnVRHero = document.getElementById('btn-vr-hero');
const btnVRSub = document.getElementById('btn-vr-sub');
const btnPC = document.getElementById('btn-pc');
const touchEl = document.getElementById('touch-controls');

function updateVrSupportLabel() {
  if (!btnVRSub) return;
  const k = vrSupportState === 'ready' ? 'btnVrReady'
    : vrSupportState === 'none' ? 'btnVrNone'
    : vrSupportState === 'unsupported' ? 'btnVrUnsupported'
    : 'btnVrChecking';
  btnVRSub.textContent = t(lang(), k);
}

function startBridgeBuildAnimation(islandId) {
  const br = getBridgeForIsland(islandId);
  if (!br) return;
  const rows = buildBridgeSteps(br);
  if (rows.length === 0) return;
  activeBridgeBuilds.push({ bridge: br, rows, idx: 0, timer: 0.02 });

  // Guide player's gaze cleanly toward the emerging Rainbow Sky Bridge!
  focusCameraOn({
    x: (br.from.x + br.to.x) * 0.5 + 0.5,
    y: (br.from.y + br.to.y) * 0.5 + 1.2,
    z: (br.from.z + br.to.z) * 0.5 + 0.5,
  }, 2.0);
}

syncStoryProgressionVisuals();
rig.setHeldVisible(state.getUnlockStage() >= 3);

state.onChange((ev, payload) => {
  rig.updateHeldVisual(state.getSelectedItemId(), ev === 'dye');
  rig.setHeldVisible(state.getUnlockStage() >= 3);
  if (wristMenu.visible) wristMenu.redraw();
  if (ev === 'questProgress') {
    updateActiveSignpost(state.getActiveQuest());
  }
  if (ev === 'stageUnlock' && payload?.nextStage === 3 && rig.inXR) {
    rig.showSlotSwitchCue(t(lang(), 'vrCueSlot'));
  }
  if (ev === 'setting' && (payload?.key === 'lang' || payload?.key === 'creative')) {
    if (payload?.key === 'lang') {
      updateVrSupportLabel();
      const offBadge = document.getElementById('offline-status');
      if (offBadge) offBadge.textContent = t(lang(), window.MOFUMOFU_BUILD ? 'offlineReady' : 'offlineDefault');
    }
    syncStoryProgressionVisuals();
  }
  if (ev === 'bridgeUnlocked' && payload?.islandId) {
    // On Ep.3 clear, let the player admire their brand-new My Cottage popping up first (1.35s), then build the Rainbow Bridge!
    if (payload.quest?.id === 'q3_house') {
      setTimeout(() => startBridgeBuildAnimation(payload.islandId), 1350);
    } else {
      startBridgeBuildAnimation(payload.islandId);
    }
  }
  if (ev === 'questComplete' && payload) {
    audio.playQuestComplete();
    const p = rig.getPlayerWorldPos();
    worldRenderer.spawnBurst(p.x, p.y + 1.8, p.z, '#FFE47A', 14, 'star');
    worldRenderer.spawnBurst(p.x, p.y + 1.6, p.z, '#FF9EC7', 10, 'heart');
    // Ep.3 Magic House Completion: transform the foundation plot into a real, adorable pastel My Cottage!
    if (payload.id === 'q3_house') {
      for (let x = -4; x <= 0; x++) {
        for (let z = -5; z <= -2; z++) {
          for (let y = 1; y <= 3; y++) {
            const b = voxelWorld.get(x, y, z);
            if (b && !b.locked) voxelWorld.remove(x, y, z);
          }
        }
      }
      worldRenderer.syncVoxels(true);
      worldRenderer.setPlayerCottageVisible(true, true);
      audio.playCraft();
      focusCameraOn({ x: -2.0, y: 2.2, z: -3.4 }, 1.25);
    }
    // Clean commercial celebration: 1 crisp ribbon + 1 concise dialog (top mission pill updates immediately to next step!)
    hud.showEpisodeClearBanner(`✨ ${L(payload, 'title', lang())} — CLEAR!`);
    if (payload.id === 'q2_craft' && !rig.inXR && hud.menuOpen) {
      // Wait 1.18s for the Craft Celebration pop-out animation & camera pan to House Plot before showing Mokku's tip!
      pendingEp2Outro = payload;
    } else {
      showEpisodeStoryLine(payload, 'outro', true);
    }
    // Keep newly unlocked bridge un-synced momentarily so the wave-build animation reveals it smoothly!
    syncStoryProgressionVisuals(!!payload.unlocksIsland);
    scheduleSave();
  }
  if (ev === 'inventory' || ev === 'undoStack') scheduleSave();
});

// === 4. Unified Primary Action ===
function performPrimaryAction(fromVRController = null, allowBlockPlace = true) {
  audio.unlock();
  rig.triggerHandSwing();
  const { origin, dir } = rig.getAimRay();
  const selItem = state.getSelectedItem();
  const stage = state.getUnlockStage();
  const activeQ = state.getActiveQuest();

  if (rig.inXR && wristMenu.visible) {
    const hitUi = wristMenu.raycast(origin, dir);
    if (hitUi && hitUi.zone) {
      wristMenu.click(hitUi.zone);
      rig.pulseHaptic(fromVRController, 0.28, 25);
      return;
    }
  }

  // Talk / Pat any of the 16 plush residents
  const resHit = residents.raycast(origin, dir, 7.0);
  if (resHit) {
    const r = resHit.resident;
    const wasEp1 = !state.quests.q1_meet?.done;
    state.addFriendship(r.data.id, 1);
    // Ep.3 lantern soft-lock safety net when chatting with Mokku or Mimi!
    const giftedLantern = (r.data.id === 'mokku' || r.data.id === 'mimi') && state.ensureEp3LanternSafety();
    let customLine = null;
    if (r.data.id === 'mokku') {
      if (wasEp1 && state.quests.q1_meet?.done) customLine = t(lang(), 'mokkuQuest1Done');
      else if (state.quests.q3_house?.done) customLine = t(lang(), 'mokkuQuest3Done');
    } else if (r.data.id === 'fuwari' && state.quests.q5_farm?.done) {
      customLine = t(lang(), 'fuwariQuest5Done');
    }
    const info = residents.interact(r, lang(), customLine);
    audio.playChirp(r.data.species);
    rig.pulseHaptic(fromVRController, 0.25, 30);
    if (giftedLantern) {
      hud.toast(t(lang(), 'toastLanternGift'), 4200);
    } else if (!hud.isStoryDialogOpen()) {
      hud.toast(`💬 ${info.name}: "${info.line}"`, 4200);
    }
    return;
  }

  // Gather Resource Node
  const nodeHit = worldRenderer.raycastResources(origin, dir, 7.0);
  if (nodeHit) {
    const node = nodeHit.resource;
    const bonus = (node.kind === 'tree' && selItem.id === 'axe') ||
      ((node.kind === 'stone' || node.kind === 'crystal' || node.kind === 'star_crystal') && selItem.id === 'pickaxe')
      ? 2 : 1;
    node.hp -= bonus;
    node.wobble = 1.0;

    const pColor = node.kind === 'tree' ? '#FFC7DC'
      : node.kind === 'cotton' ? '#FFFFFF'
      : node.kind === 'crystal' ? '#7AE8FF'
      : node.kind === 'star_crystal' ? '#FFE37A'
      : '#D4CFE6';
    worldRenderer.spawnBurst(node.x, node.y + 0.9, node.z, pColor, 10, 'puff');
    audio.playGather(node.kind === 'crystal' || node.kind === 'star_crystal' ? 'crystal' : node.kind === 'cotton' ? 'cotton' : 'wood');
    rig.pulseHaptic(fromVRController, 0.4, 40);

    if (node.hp <= 0) {
      node.cooldown = 18;
      const gained = [];
      for (const [k, amt] of Object.entries(node.drops)) {
        state.addItem(k, amt);
        gained.push(`${ITEMS[k]?.icon || ''}${L(ITEMS[k], 'name', lang())}×${amt}`);
        if (k === 'crystal') state.recordCrystalMined(amt);
        if (k === 'star_shard') state.advanceQuest('q7_star', 1);
      }
      hud.toast(t(lang(), 'toastGained', { items: gained.join(' / ') }));
      scheduleSave();
    }
    return;
  }

  // Voxel Block Raycast
  const hit = voxelWorld.raycast(origin, dir, MAX_REACH);
  if (!hit) return;

  // P0-1 Fix: Clicking a Workbench ALWAYS opens Craft regardless of held item!
  if (hit.block.id === 'workbench') {
    if (rig.inXR) {
      wristMenu.tab = 'craft';
      wristMenu.toggle(true);
    } else {
      hud.activeTab = 'craft';
      hud.setMenuOpen(true);
    }
    audio.playUiClick();
    return;
  }

  // P0-2 Fix: Smart-click Farming on farm_soil (Harvest -> Water -> Plant automatically!)
  const crop = farming.getCropAt(hit.x, hit.y, hit.z);
  if (crop && crop.stage >= 2) {
    const h = farming.harvest(hit.x, hit.y, hit.z);
    if (h.ok) {
      rig.pulseHaptic(fromVRController, 0.35, 35);
      hud.toast(t(lang(), h.kind === 'flower' ? 'toastHarvestFlower' : 'toastHarvestCarrot'));
      scheduleSave();
    }
    return;
  }
  if (crop && crop.stage < 2 && (selItem.id === 'watering_can' || hit.block.id === 'farm_soil')) {
    if (stage >= 4) state.selectItemById('watering_can');
    const w = farming.water(hit.x, hit.y, hit.z);
    if (w.ok) {
      rig.pulseHaptic(fromVRController, 0.2, 25);
      hud.toast(t(lang(), w.stage >= 2 ? 'toastWaterReady' : 'toastWatered'));
      scheduleSave();
    }
    return;
  }
  if (!crop && hit.block.id === 'farm_soil' && (selItem.id === 'seed' || activeQ?.id === 'q5_farm' || stage < 5)) {
    if (activeQ?.id === 'q5_farm' && state.getCount('seed') < 1) {
      state.addItem('seed', 1);
    }
    if (stage >= 4) state.selectItemById('seed');
    const p = farming.plant(hit.x, hit.y, hit.z);
    if (p.ok) {
      rig.pulseHaptic(fromVRController, 0.25, 25);
      if (stage >= 4) state.selectItemById('watering_can');
      hud.toast(t(lang(), 'toastPlanted'));
      scheduleSave();
    } else if (p.reason === 'no_seed') {
      hud.toast(t(lang(), 'toastNoSeed'));
    }
    return;
  }

  if (stage >= 3 && selItem.id === 'dye_brush') {
    const d = building.dyeAt(hit);
    if (d.ok) {
      rig.pulseHaptic(fromVRController, 0.3, 30);
      hud.toast(t(lang(), 'toastDyeDone', { name: L(d.dye, 'name', lang()) }));
      scheduleSave();
    } else {
      hud.toast(t(lang(), 'toastDyeCant'));
    }
    return;
  }

  if (allowBlockPlace && stage >= 3 && PLACEABLE_KINDS.has(selItem.kind)) {
    const placed = building.placeAt(hit, rig.getPlayerWorldPos(), dir);
    if (placed.ok) {
      rig.pulseHaptic(fromVRController, 0.32, 28);
      if (placed.outsidePlot && !hud.isStoryDialogOpen()) {
        hud.toast(t(lang(), 'toastOutsidePlot'), 3200);
      }
      scheduleSave();
    } else if (placed.reason === 'no_stock') {
      hud.toast(t(lang(), 'toastNoStock', { name: L(selItem, 'name', lang()) }));
    }
  }
}

// === 5. Landing Title Screen & WebXR Controls ===
function enterPlayMode() {
  audio.unlock();
  hud.closeTitleModal();
  rig.playing = true;
  titleEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  document.body.classList.add('playing');
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    touchEl?.classList.remove('hidden');
  }
  guidance.visible = true;
  syncStoryProgressionVisuals();
  rig.setHeldVisible(state.getUnlockStage() >= 3);
  hud.refresh();

  // P0-3 Fix: Seamless zero-wall entry directly into sunlit Starter Village facing Mokku!
  if (!hadSave && !state.quests.q1_meet?.done) {
    rig.root.position.set(0.5, 1.0, 6.5);
    rig.yaw = -0.27;
    rig.pitch = -0.04;
    state.stats.prologueSeen = true;
    const firstEp = state.getActiveQuest();
    if (firstEp) showEpisodeStoryLine(firstEp, 'intro');
    return;
  }

  hud.toast(t(lang(), hadSave ? 'toastWelcomeBack' : 'toastWelcome'), 4200);
}

btnPC?.addEventListener('click', () => {
  enterPlayMode();
  // Don't trap pointer while the welcoming story dialog is open; Enter/Space or click starts immediately!
  if (!hud.isStoryDialogOpen() && !('ontouchstart' in window)) {
    renderer.domElement.requestPointerLock?.();
  }
});

if (navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
    btnVR.disabled = !supported;
    btnVRHero?.classList.toggle('hidden', !supported);
    vrSupportState = supported ? 'ready' : 'none';
    updateVrSupportLabel();
  }).catch(() => {
    btnVR.disabled = true;
    btnVRHero?.classList.add('hidden');
    vrSupportState = 'unsupported';
    updateVrSupportLabel();
  });
} else {
  btnVR.disabled = true;
  btnVRHero?.classList.add('hidden');
  vrSupportState = 'unsupported';
  updateVrSupportLabel();
}

async function startVrSession() {
  if (!navigator.xr) return;
  try {
    audio.unlock();
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    session.addEventListener('end', () => wristMenu.toggle(false));
    await renderer.xr.setSession(session);
    enterPlayMode();
  } catch (err) {
    hud.toast(t(lang(), 'toastVrErr', { msg: err.message }));
  }
}

btnVR?.addEventListener('click', startVrSession);
btnVRHero?.addEventListener('click', startVrSession);

// === 6. Desktop Keyboard, Mouse & Touch Controls ===
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  bloom.setSize(window.innerWidth, window.innerHeight);
});

document.addEventListener('pointerlockchange', () => {
  rig.pointerLocked = document.pointerLockElement === renderer.domElement;
});

renderer.domElement.addEventListener('mousedown', (e) => {
  if (!rig.playing || rig.inXR || hud.menuOpen || hud.prologueOpen) return;
  audio.unlock();
  if (hud.isStoryDialogOpen()) {
    hud.advanceStoryDialog();
    if (!hud.isStoryDialogOpen() && !rig.pointerLocked && !('ontouchstart' in window)) {
      renderer.domElement.requestPointerLock?.();
    }
    return;
  }
  const wasLocked = rig.pointerLocked || ('ontouchstart' in window);
  if (!rig.pointerLocked && !('ontouchstart' in window)) {
    renderer.domElement.requestPointerLock?.();
  }
  // Never accidentally drop a stray block on the click that just reacquires camera pointer lock!
  if (e.button === 0) performPrimaryAction(null, wasLocked);
  if (e.button === 2) rig.mouseSecondaryHeld = true;
});

window.addEventListener('mouseup', (e) => { if (e.button === 2) rig.mouseSecondaryHeld = false; });
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousemove', (e) => {
  if (!rig.playing || rig.inXR || hud.menuOpen || hud.prologueOpen) return;
  if (rig.pointerLocked) {
    if (bridgeCameraPan && (Math.abs(e.movementX) > 3 || Math.abs(e.movementY) > 3)) {
      bridgeCameraPan = null;
    }
    rig.addLookDelta(e.movementX, e.movementY);
  }
});

window.addEventListener('wheel', (e) => {
  if (!rig.playing || hud.menuOpen || hud.prologueOpen) return;
  if (state.getVisibleHotbar().length === 0) return;
  state.selectHotbar(state.hotbarIndex + (e.deltaY > 0 ? 1 : -1));
  audio.playUiClick();
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (!rig.playing || hud.prologueOpen) return;

  // P0-3 Fix: Enter or Space smoothly dismisses/advances Story Dialogue even while pointer-locked!
  if (hud.isStoryDialogOpen() && (e.code === 'Enter' || e.code === 'Space')) {
    e.preventDefault();
    hud.advanceStoryDialog();
    if (!hud.isStoryDialogOpen() && !rig.pointerLocked && !('ontouchstart' in window)) {
      renderer.domElement.requestPointerLock?.();
    }
    return;
  }

  rig.keys.add(e.code);

  if (e.code === 'KeyE' || e.code === 'Tab') {
    e.preventDefault();
    if (state.getUnlockStage() >= 2) {
      hud.setMenuOpen(!hud.menuOpen);
      audio.playUiClick();
    }
    return;
  }
  if (e.code === 'Escape' && hud.menuOpen) {
    hud.setMenuOpen(false);
    return;
  }
  if (hud.menuOpen) return;

  const visLen = state.getVisibleHotbar().length;
  if (e.code.startsWith('Digit') && visLen > 0) {
    const n = Number(e.code.slice(5));
    if (n >= 1 && n <= visLen) { state.selectHotbar(n - 1); audio.playUiClick(); }
  } else if (e.code === 'KeyR' && state.getUnlockStage() >= 3) {
    state.rotate90();
    audio.playUiClick();
    hud.toast(t(lang(), 'toastRotate', { deg: state.rotation * 90 }));
  } else if (e.code === 'KeyL' && state.getUnlockStage() >= 5) {
    const on = state.toggleLineMode();
    audio.playUiClick();
    hud.toast(t(lang(), on ? 'toastLineOn' : 'toastLineOff'));
  } else if (e.code === 'KeyC' && state.getUnlockStage() >= 5) {
    const dye = state.cycleDye();
    audio.playUiClick();
    hud.toast(t(lang(), 'toastDyePick', { name: L(dye, 'name', lang()) }));
  } else if (e.code === 'KeyZ' && state.getUnlockStage() >= 3) {
    if (building.undo()) hud.toast(t(lang(), 'toastUndo'));
  } else if (e.code === 'KeyT') {
    cycleTimeOfDay();
  } else if (e.code === 'KeyM') {
    const next = !state.settings.bgm;
    state.updateSetting('bgm', next);
    audio.unlock();
    audio.setBgm(next);
    hud.renderModeChips();
    const tr = audio.getCurrentTrackMeta();
    hud.toast(next ? t(lang(), 'toastBgmOn', { title: L(tr, 'title', lang()) }) : t(lang(), 'toastBgmOff'));
  } else if (e.code === 'KeyP') {
    takePhotoSnapshot();
  }
});

window.addEventListener('keyup', (e) => rig.keys.delete(e.code));

(() => {
  const stick = document.getElementById('touch-stick');
  const knob = stick?.querySelector('i');
  let stickId = null;
  let lookId = null;
  let lookLastX = 0;
  let lookLastY = 0;

  stick?.addEventListener('pointerdown', (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); });
  stick?.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    const rect = stick.getBoundingClientRect();
    const dx = Math.max(-44, Math.min(44, e.clientX - (rect.left + rect.width / 2)));
    const dy = Math.max(-44, Math.min(44, e.clientY - (rect.top + rect.height / 2)));
    rig.touchMove.x = dx / 44;
    rig.touchMove.y = -dy / 44;
    if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const endStick = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    rig.touchMove.x = 0; rig.touchMove.y = 0;
    if (knob) knob.style.transform = '';
  };
  stick?.addEventListener('pointerup', endStick);
  stick?.addEventListener('pointercancel', endStick);

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !rig.playing || hud.menuOpen) return;
    lookId = e.pointerId; lookLastX = e.clientX; lookLastY = e.clientY;
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    rig.addLookDelta((e.clientX - lookLastX) * 1.6, (e.clientY - lookLastY) * 1.6);
    lookLastX = e.clientX; lookLastY = e.clientY;
  });
  renderer.domElement.addEventListener('pointerup', (e) => { if (e.pointerId === lookId) lookId = null; });

  document.getElementById('t-place')?.addEventListener('click', () => performPrimaryAction(null));
  const tRem = document.getElementById('t-remove');
  tRem?.addEventListener('pointerdown', () => { rig.mouseSecondaryHeld = true; });
  tRem?.addEventListener('pointerup', () => { rig.mouseSecondaryHeld = false; });
  tRem?.addEventListener('pointercancel', () => { rig.mouseSecondaryHeld = false; });
  document.getElementById('t-jump')?.addEventListener('click', () => {
    if (rig.onGround) { rig.velY = 6.4; rig.onGround = false; }
  });
})();

// === 7. Island Proximity Tracker ===
function detectCurrentIsland(pos) {
  let nearest = ISLANDS[0];
  let bestD = Infinity;
  for (const isl of ISLANDS) {
    const d = Math.hypot(pos.x - isl.center.x, pos.z - isl.center.z);
    if (d < bestD) { bestD = d; nearest = isl; }
  }
  if (bestD <= nearest.radius + 3 && nearest.id !== currentIslandId) {
    currentIslandId = nearest.id;
    hud.setIslandById(nearest.id);
    state.recordIslandVisited(nearest.id);
    hud.toast(t(lang(), 'toastArrive', { name: L(nearest, 'name', lang()) }));
  }
}

// Frame the LIVE 3D title camera just like bg.jpg: lush sunlit Starter Village, cottages, sakura & sheep
// in the lower half, with cerulean sky, rainbow, hot-air balloons, Star Tree, Cloud Castle & sunbeams above!
function setTitleCameraPose(angle) {
  const sx = Math.sin(angle) * 4.2 + 0.8;
  const sy = 6.2 + Math.sin(angle * 0.7) * 0.45;
  const sz = 17.6 + Math.cos(angle) * 1.8;
  rig.root.position.set(sx, sy, sz);
  rig.headPivot.rotation.set(0, 0, 0);
  camera.rotation.set(0, 0, 0);
  camera.lookAt(0.2, 5.2, -12.0);
}

// === 8. Main Animation Loop ===
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (!rig.playing && !renderer.xr.isPresenting) {
    orbitAngle += dt * 0.16;
    setTitleCameraPose(orbitAngle);
  } else {
    rig.update(dt, {
      onToggleWristMenu: () => wristMenu.toggle(),
      onToast: () => hud.toast(t(lang(), 'toastRescue')),
    });

    const pPos = rig.getPlayerWorldPos();
    detectCurrentIsland(pPos);
    if (!state.stats.hasMoved && Math.hypot(pPos.x - 0.5, pPos.z - 6.5) > 2.0) {
      state.stats.hasMoved = true;
      hud.applyUnlockStage();
    }
    const { origin, dir } = rig.getAimRay();
    const stage = state.getUnlockStage();

    if (rig.inXR) {
      const dom = rig.getDominantController();
      const off = rig.getOffController();
      const offPos = new THREE.Vector3();
      off.ctrl.getWorldPosition(offPos);
      wristMenu.followWrist(offPos, rig.getHeadWorldPos());
      if (wristMenu.visible) wristMenu.raycast(origin, dir);
      if (dom.triggerDown) performPrimaryAction(dom);
    }

    const resHit = residents.raycast(origin, dir, 7.0);
    const nodeHit = !resHit ? worldRenderer.raycastResources(origin, dir, 7.0) : null;
    const hit = !resHit && !nodeHit ? voxelWorld.raycast(origin, dir, MAX_REACH) : null;

    building.updatePreview(stage >= 3 ? hit : null, pPos, dir);

    const holdingRemove = rig.inXR
      ? rig.getDominantController().squeezeHeld && !wristMenu.visible
      : rig.mouseSecondaryHeld && !hud.menuOpen;

    const rem = building.tickHoldRemove(dt, stage >= 3 && holdingRemove, hit);
    hud.setHoldProgress(rem.progress);
    if (rem.removed) {
      hud.toast(t(lang(), 'toastRemoved', { name: L(ITEMS[rem.removed.id], 'name', lang()) }), 1800);
      scheduleSave();
    }

    if (!rig.inXR && !hud.menuOpen) {
      const lg = lang();
      const activeQ = state.getActiveQuest();
      if (resHit) {
        const rd = resHit.resident.data;
        hud.setContextHint(t(lg, 'hintTalk', { name: L(rd, 'name', lg), role: L(rd, 'role', lg) }));
      } else if (nodeHit) {
        const rk = nodeHit.resource.kind;
        hud.setContextHint(t(lg, rk === 'tree' ? 'hintChop' : rk === 'crystal' || rk === 'star_crystal' ? 'hintMine' : 'hintGather'));
      } else if (hit) {
        const crop = farming.getCropAt(hit.x, hit.y, hit.z);
        const sel = state.getSelectedItem();
        if (hit.block.id === 'workbench') hud.setContextHint(t(lg, 'hintWorkbench'));
        else if (crop && crop.stage >= 2) hud.setContextHint(t(lg, 'hintHarvest'));
        else if (crop && crop.stage < 2 && (sel.id === 'watering_can' || hit.block.id === 'farm_soil')) hud.setContextHint(t(lg, 'hintWater'));
        else if (!crop && hit.block.id === 'farm_soil' && (sel.id === 'seed' || activeQ?.id === 'q5_farm' || stage < 5)) hud.setContextHint(t(lg, 'hintPlant'));
        else if (stage >= 3 && sel.id === 'dye_brush') hud.setContextHint(t(lg, 'hintDye', { name: L(state.getCurrentDye(), 'name', lg) }));
        else if (stage >= 3 && PLACEABLE_KINDS.has(sel.kind)) hud.setContextHint(t(lg, 'hintPlace', { name: L(sel, 'name', lg) }));
        else if (stage >= 3) hud.setContextHint(t(lg, 'hintRemove'));
        else hud.setContextHint('');
      } else {
        hud.setContextHint('');
      }
    }
  }

  // Tick wave-by-wave Rainbow Sky Bridge construction with ascending musical scale!
  for (let i = activeBridgeBuilds.length - 1; i >= 0; i--) {
    const job = activeBridgeBuilds[i];
    job.timer -= dt;
    if (job.timer <= 0) {
      const row = job.rows[job.idx];
      if (row) {
        const added = placeBridgeStep(voxelWorld, row);
        if (added > 0) worldRenderer.syncVoxels(true);
        audio.playBridgeStep(job.idx);
        const c0 = row[0];
        if (c0) {
          worldRenderer.spawnBurst(c0.x + 0.5, c0.y + 1.25, c0.z + 0.5, job.bridge.color || '#FFE880', 6, 'star');
          worldRenderer.spawnPlacePop?.(c0.x, c0.y, c0.z, job.bridge.color || '#FFE880');
        }
      }
      job.idx += 1;
      job.timer = 0.13;
      if (job.idx >= job.rows.length) {
        guidance.playBridgeArchReveal(job.bridge.toIsland);
        activeBridgeBuilds.splice(i, 1);
      }
    }
  }

  // Smooth PC-only camera pan toward a newly revealed Rainbow Sky Bridge (never rotates VR!)
  if (bridgeCameraPan && rig.playing && !rig.inXR) {
    bridgeCameraPan.remaining -= dt;
    const ease = Math.min(1, dt * 3.2);
    let dyaw = bridgeCameraPan.targetYaw - rig.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    rig.yaw += dyaw * ease;
    rig.pitch += (bridgeCameraPan.targetPitch - rig.pitch) * ease;
    if (bridgeCameraPan.remaining <= 0 || (Math.abs(dyaw) < 0.025 && Math.abs(bridgeCameraPan.targetPitch - rig.pitch) < 0.025)) {
      bridgeCameraPan = null;
    }
  }

  const curPlayerPos = rig.playing ? rig.getPlayerWorldPos() : null;
  guidance.visible = rig.playing;
  if (!rig.playing) {
    guidance.beaconGroup.visible = false;
  } else if (guidance.targetPos) {
    guidance.beaconGroup.visible = true;
    camera.getWorldDirection(_camFwd);
    hud.updateCompass(guidance.getCompassInfo(curPlayerPos, _camFwd));
  }

  if (rig.playing && rig._lastSignInXR !== rig.inXR) {
    rig._lastSignInXR = rig.inXR;
    updateActiveSignpost(state.getActiveQuest());
  }

  if (rig.inXR && rig.playing) {
    const q = state.getActiveQuest();
    const lg = lang();
    let vrGoal = '';
    if (q) {
      const prog = q.id === 'q3_house'
        ? `🧱${state.stats.ep3Blocks || 0}/4 🏮${state.stats.ep3Lamps || 0}/1`
        : `${q.progress}/${q.target}`;
      vrGoal = `★ ${t(lg, 'stepShort', { ep: q.ep })} ${L(q, 'title', lg).slice(0, 14)} (${prog})`;
    }
    rig.updateVrOverlays(dt, vrGoal, t(lg, 'vrCueMove'), t(lg, 'vrCueAction'), wristMenu.visible);
  }

  sky.update(dt, curPlayerPos || new THREE.Vector3(0, 1, 0));
  guidance.update(dt, curPlayerPos);
  farming.update(dt);
  worldRenderer.update(dt);
  residents.update(dt, rig.getPlayerWorldPos());

  bloom.render(scene, camera);
});

// Optional ?shot=title|ep1|ep2|ep3|bridge|ep5|village|mokku|castle|windmill|panorama static-frame verification mode
const shotMode = urlParams.get('shot');
if (shotMode) {
  const reqTime = urlParams.get('time') || 'day';
  state.settings.timeOfDay = reqTime;
  sky.setTimeOfDay(reqTime, true);
  hud.renderModeChips();
  if (shotMode === 'title') {
    orbitAngle = 0.16;
  } else {
    rig.playing = true;
    titleEl.classList.add('hidden');
    hudEl.classList.remove('hidden');
    if (shotMode === 'ep1' || shotMode === 'village') {
      rig.root.position.set(0.5, 1.0, 6.5);
      rig.yaw = -0.27;
      rig.pitch = -0.04;
      const firstEp = state.getActiveQuest();
      if (shotMode === 'ep1' && firstEp) showEpisodeStoryLine(firstEp, 'intro');
    } else if (shotMode === 'ep2') {
      state.quests.q1_meet.done = true;
      state.quests.q1_meet.progress = 1;
      rig.root.position.set(3.2, 1.0, 4.4);
      rig.yaw = -0.52;
      rig.pitch = -0.14;
      hud.activeTab = 'craft';
      hud.setMenuOpen(true);
    } else if (shotMode === 'craftfx') {
      state.quests.q1_meet.done = true;
      state.quests.q1_meet.progress = 1;
      rig.root.position.set(3.2, 1.0, 4.4);
      rig.yaw = -0.52;
      rig.pitch = -0.14;
      hud.activeTab = 'craft';
      hud.setMenuOpen(true);
      // Freeze the celebration card cleanly in-frame for visual QA!
      hud.showCraftCelebration(ITEMS.cream_plush, 4);
      clearTimeout(hud._craftCelebTimer);
      if (hud.el.craftCeleb) {
        const card = hud.el.craftCeleb.querySelector('.craft-celeb-card');
        const burst = hud.el.craftCeleb.querySelector('.craft-celeb-burst');
        if (card) card.style.animation = 'none';
        if (burst) burst.style.animation = 'none';
      }
    } else if (shotMode === 'ep3a') {
      state.quests.q1_meet.done = true; state.quests.q1_meet.progress = 1;
      state.quests.q2_craft.done = true; state.quests.q2_craft.progress = 1;
      state.stats.ep3Blocks = 0;
      state.stats.ep3Lamps = 0;
      state.quests.q3_house.progress = 0;
      state.selectItemById('cream_plush');
      rig.root.position.set(4.0, 1.0, 1.6);
      // Exact camera angle produced by focusCameraOn({ x: -2.0, y: 1.65, z: -3.0 }) from Workbench!
      const dx = -2.0 - 4.0;
      const dz = -3.0 - 1.6;
      rig.yaw = Math.atan2(-dx, -dz);
      rig.pitch = -0.14;
    } else if (shotMode === 'ep3') {
      state.quests.q1_meet.done = true; state.quests.q1_meet.progress = 1;
      state.quests.q2_craft.done = true; state.quests.q2_craft.progress = 1;
      state.stats.ep3Blocks = 4;
      state.stats.ep3Lamps = 0;
      state.quests.q3_house.progress = 4;
      state.selectItemById('lantern');
      rig.root.position.set(1.5, 1.0, 4.2);
      rig.yaw = 0.42;
      rig.pitch = -0.12;
    } else if (shotMode === 'myhouse') {
      for (const id of ['q1_meet', 'q2_craft', 'q3_house']) {
        state.quests[id].done = true;
        state.quests[id].progress = 1;
      }
      rig.root.position.set(1.2, 1.0, 4.0);
      rig.yaw = 0.44;
      rig.pitch = -0.02;
    } else if (shotMode === 'bridge') {
      for (const id of ['q1_meet', 'q2_craft', 'q3_house']) {
        state.quests[id].done = true;
        state.quests[id].progress = 1;
      }
      rig.root.position.set(6.4, 1.0, -0.5);
      rig.yaw = -1.42;
      rig.pitch = -0.06;
    } else if (shotMode === 'ep5') {
      for (const id of ['q1_meet', 'q2_craft', 'q3_house', 'q4_meadow']) {
        state.quests[id].done = true;
        state.quests[id].progress = 1;
      }
      state.selectItemById('seed');
      rig.root.position.set(2.4, 1.0, 5.4);
      rig.yaw = -1.22;
      rig.pitch = -0.24;
    } else if (shotMode === 'mokku') {
      // Close-up right in front of Mokku to inspect clean velvety plush shading!
      rig.root.position.set(2.45, 1.0, 1.15);
      rig.yaw = 0.0;
      rig.pitch = -0.24;
    } else if (shotMode === 'castle') {
      state.settings.creative = true;
      rig.root.position.set(-14.0, 7.0, -21.2);
      rig.yaw = 0.0;
      rig.pitch = 0.06;
      hud.setIslandById('castle');
      state.selectHotbar(1);
    } else if (shotMode === 'windmill') {
      state.settings.creative = true;
      rig.root.position.set(-13.8, 3.0, 14.5);
      rig.yaw = 0.72;
      rig.pitch = -0.05;
      hud.setIslandById('windmill');
    } else if (shotMode === 'panorama') {
      titleEl.classList.add('hidden');
      hudEl.classList.add('hidden');
      rig.playing = false;
      orbitAngle = 0.16;
    }
  }
  rig.setHeldVisible(state.getUnlockStage() >= 3);
  rig.updateHeldVisual(state.getSelectedItemId(), true);
  hud.refresh();
  syncStoryProgressionVisuals();
  let framesLeft = 4;
  renderer.setAnimationLoop(() => {
    const dt = 0.016;
    if (!rig.playing) {
      guidance.visible = false;
      guidance.beaconGroup.visible = false;
      setTitleCameraPose(orbitAngle);
    } else {
      guidance.visible = shotMode !== 'mokku';
      guidance.beaconGroup.visible = guidance.visible && !!guidance.targetPos;
      rig.update(dt, {});
      camera.getWorldDirection(_camFwd);
      hud.updateCompass(guidance.getCompassInfo(rig.getPlayerWorldPos(), _camFwd));
      const { origin, dir } = rig.getAimRay();
      const hit = voxelWorld.raycast(origin, dir, MAX_REACH);
      building.updatePreview(state.getUnlockStage() >= 3 ? hit : null, rig.getPlayerWorldPos(), dir);
    }
    const pPos = rig.playing ? rig.getPlayerWorldPos() : null;
    sky.update(dt, pPos || new THREE.Vector3(0, 1, 0));
    guidance.update(dt, pPos);
    farming.update(dt);
    worldRenderer.update(dt);
    residents.update(dt, rig.getPlayerWorldPos());
    bloom.render(scene, camera);
    framesLeft -= 1;
    if (framesLeft <= 0) renderer.setAnimationLoop(null);
  });
}

window.__MOFUMOFU__ = { state, voxelWorld, building, farming, sky, rig, residents, bloom, guidance, warpToIsland, goToBridgeForIsland };

if ('serviceWorker' in navigator && window.MOFUMOFU_BUILD) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const badge = document.getElementById('offline-status');
    if (badge) badge.textContent = t(lang(), 'offlineReady');
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          nw.postMessage('SKIP_WAITING');
        }
      });
    });
  }).catch(() => {});
}
