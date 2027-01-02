// js/main.js — MOFUMOFU CRAFT VR (もふもふクラフトVR) entry point.
// Three.js / WebXR, 16 floating sky islands, 16 original plush residents + 14 animals,
// 5-chapter 30-episode story, radiant pastel bloom, bilingual JA/EN UI & offline PWA.
import * as THREE from 'three';
import { VR_EXPOSURE } from './world/look.js';
import { ISLANDS, ITEMS, MAX_REACH, PLACEABLE_KINDS, RESIDENTS_DATA, STORY_CHAPTERS } from './core/constants.js';
import { t, L } from './core/i18n.js';
import { GameState } from './core/state.js';
import { SoundEngine } from './core/audio.js';
import { VoxelWorld } from './world/voxel.js';
import { generateSkyWorld } from './world/islands.js';
import { syncUnlockedBridges, getBridgeForIsland, buildBridgeSteps, placeBridgeStep } from './world/bridges.js';
import {
  DEFAULT_BLUEPRINT_ORIGIN,
  HOUSE_BLUEPRINT_LAYERS,
  canPlaceHouseBlueprint,
  computeBlueprintOriginFromHit,
  evaluateHouseBlueprint,
  evaluateBuild,
  STORY_BUILDS,
} from './world/blueprint.js';
import { GuidanceSystem } from './world/guidance.js';
import { SkyEnvironment } from './world/sky.js';
import { PastelBloomComposer } from './world/bloom.js';
import { WorldRenderer } from './world/renderer.js';
import { ResidentManager } from './entities/residents.js';
import { BuildingSystem } from './systems/building.js';
import { FarmingSystem } from './systems/farming.js';
import { PlayerRig } from './xr/rig.js';
import { VRWristMenu } from './xr/wristMenu.js';
import { StoryPanel } from './xr/storyPanel.js';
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
renderer.toneMapping = THREE.CustomToneMapping; // look.js: bloom.js's grade, for WebXR
renderer.toneMappingExposure = VR_EXPOSURE;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // the world stands still: shadows are drawn again only when something changed
const redrawShadows = () => { renderer.shadowMap.needsUpdate = true; };
redrawShadows();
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

const sky = new SkyEnvironment(scene, { onSunMoved: redrawShadows });
const worldRenderer = new WorldRenderer(scene, voxelWorld, resources, landmarks, { onChange: redrawShadows });
sky.addWaterfalls(landmarks, worldRenderer.puffs);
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
const TITLE_FOCUS = new THREE.Vector3(0, 1, 0);

function scheduleSave() {
  clearTimeout(saveDebounce);
  saveDebounce = setTimeout(() => {
    state.saveToStorage(voxelWorld, farming);
  }, 4000);
}

function getHouseCenter(origin) {
  const o = origin || DEFAULT_BLUEPRINT_ORIGIN;
  return { x: o.x + 1.5, y: o.y, z: o.z + 1.5 };
}

/** What is being built by glowing guide right now: the house once its scroll is down, or a story building on its own spot. */
function activeBuild(q = state.getActiveQuest()) {
  if (q?.id === 'q3_house') return state.houseBlueprintOrigin && { origin: state.houseBlueprintOrigin };
  return (q && STORY_BUILDS[q.id]) || null;
}

function buildCenter(b) {
  return { x: b.origin.x + b.w / 2, y: b.origin.y, z: b.origin.z + b.d / 2 };
}

/** The glowing cell you point at. It wins over blocks a few steps in front of it too, but never through the ground. */
function ghostHit(q, origin, dir, hit) {
  const b = activeBuild(q);
  const g = b && guidance.raycastBlueprint(origin, dir, MAX_REACH);
  if (!g) return null;
  if (!hit || g.dist <= hit.dist + 0.12) return g;
  return hit.y >= b.origin.y && g.dist < hit.dist + 3.5 ? g : null;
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
    const center = getHouseCenter(state.houseBlueprintOrigin);
    if (!state.houseBlueprintOrigin) {
      guidance.setSignpost({ x: center.x, y: center.y + 1.65, z: center.z }, t(lg, vr ? 'signLayBlueprintVr' : 'signLayBlueprintPc'));
    } else {
      const layers = state.stats.ep3LayerStats;
      const activeLayer = Array.isArray(layers) ? layers.find((l) => !l.complete) : null;
      let label = t(lg, vr ? 'signWallLowVr' : 'signWallLowPc', { left: activeLayer ? activeLayer.remaining : 7 });
      let signY = center.y + 2.55;
      if (activeLayer?.id === 'wall_high') {
        label = t(lg, vr ? 'signWallHighVr' : 'signWallHighPc', { left: activeLayer.remaining });
        signY = center.y + 3.25;
      } else if (activeLayer?.id === 'roof') {
        label = t(lg, vr ? 'signRoofVr' : 'signRoofPc', { left: activeLayer.remaining });
        signY = center.y + 4.1;
      } else if (activeLayer?.id === 'lantern') {
        label = t(lg, vr ? 'signHouseLanternVr' : 'signHouseLanternPc');
        signY = center.y + 4.1;
      }
      guidance.setSignpost({ x: center.x, y: signY, z: center.z }, label);
    }
  } else if (STORY_BUILDS[q.id]) {
    const b = STORY_BUILDS[q.id], c = buildCenter(b), l = evaluateBuild(voxelWorld, b.layers, b.origin).activeLayer;
    if (l) guidance.setSignpost({ x: c.x, y: c.y + b.h + 0.9, z: c.z }, t(lg, vr ? 'signSiteVr' : 'signSitePc', { name: L(ITEMS[l.itemId], 'name', lg), left: l.remaining }));
  } else if (q.id === 'q5_farm') {
    guidance.setSignpost({ x: 6.5, y: 2.35, z: 4.0 }, t(lg, vr ? 'signFarmVr' : 'signFarmPc'));
  } else if ((q.action === 'craft_item' || q.action === 'gather_item') && q.guide?.pos) {
    const matId = q.action === 'gather_item' ? q.targetItem : q.gatherItem;
    const matItem = matId ? ITEMS[matId] : null;
    if (q.action === 'craft_item' && state.isCraftQuestReady(q)) {
      guidance.setSignpost(null, '');
    } else if (matItem) {
      const p = q.guide.pos;
      guidance.setSignpost(
        { x: p.x, y: p.y + 2.35, z: p.z },
        t(lg, vr ? 'signGatherBiomeVr' : 'signGatherBiomePc', { name: L(matItem, 'name', lg) }),
      );
    } else {
      guidance.setSignpost(null, '');
    }
  } else {
    guidance.setSignpost(null, '');
  }
}

function syncStoryBuildVisuals(playLayerChime) {
  const b = STORY_BUILDS[state.getActiveQuest().id];
  const evalRes = evaluateBuild(voxelWorld, b.layers, b.origin);
  const res = state.syncStoryBuild(evalRes);
  if (res.completed) return { evalRes, ...res }; // the next episode has taken over
  guidance.setHousePlotVisible(false);
  guidance.setBlueprintPreview(null);
  guidance.setBlueprintMat(b.origin, true, b);
  guidance.setBlueprintCells(evalRes.missingInActiveLayer);
  guidance.setTarget(buildCenter(b), b.h - 0.3);
  updateActiveSignpost(state.getActiveQuest());
  if (playLayerChime && res.layerCompleted) {
    const c = buildCenter(b), y = c.y + b.h * 0.6;
    audio.playCraft();
    worldRenderer.spawnBurst(c.x, y + 0.2, c.z, '#FFE880', 14, 'star');
    worldRenderer.spawnBurst(c.x, y, c.z, '#FFB8DC', 10, 'puff');
    hud?.toast(t(lang(), 'toastSiteLayer', { name: L(ITEMS[evalRes.activeLayer.itemId], 'name', lang()) }), 3000);
  }
  hud?.renderHotbar();
  hud?.renderQuest();
  return { evalRes, ...res };
}

function syncHouseBlueprintVisuals(playLayerChime = false) {
  const q = state.getActiveQuest();
  if (q && STORY_BUILDS[q.id]) return syncStoryBuildVisuals(playLayerChime);
  const isEp3 = q?.id === 'q3_house';
  const evalRes = evaluateHouseBlueprint(voxelWorld, state.houseBlueprintOrigin);
  const res = state.syncHouseBlueprint(evalRes);

  const stillEp3 = state.getActiveQuest()?.id === 'q3_house';
  if (stillEp3) {
    if (!state.houseBlueprintOrigin) {
      guidance.setHousePlotVisible(true);
      guidance.setBlueprintMat(null, false);
      guidance.setBlueprintCells([]);
      guidance.setHoveredBlueprintCell(null);
      guidance.setTarget(getHouseCenter(DEFAULT_BLUEPRINT_ORIGIN));
    } else {
      guidance.setHousePlotVisible(false);
      guidance.setBlueprintPreview(null);
      guidance.setBlueprintMat(state.houseBlueprintOrigin, true);
      guidance.setBlueprintCells(evalRes.missingInActiveLayer);
      guidance.setTarget(getHouseCenter(state.houseBlueprintOrigin), 2.6);
    }
    updateActiveSignpost(state.getActiveQuest());
  } else {
    guidance.setHousePlotVisible(false);
    guidance.setBlueprintPreview(null);
    guidance.setBlueprintMat(null, false);
    guidance.setBlueprintCells([]);
    guidance.setHoveredBlueprintCell(null);
  }

  if (playLayerChime && isEp3 && res.layerCompleted && !res.completed) {
    audio.playCraft();
    const c = getHouseCenter(state.houseBlueprintOrigin);
    worldRenderer.spawnBurst(c.x, c.y + 1.8, c.z, '#FFE880', 14, 'star');
    worldRenderer.spawnBurst(c.x, c.y + 1.6, c.z, '#FFB8DC', 10, 'puff');
    const toastKey = res.layerCompleted === 1 ? 'toastLayerDone1' : res.layerCompleted === 2 ? 'toastLayerDone2' : 'toastLayerDone3';
    hud?.toast(t(lang(), toastKey), 3800);
  }
  hud?.renderHotbar();
  hud?.renderQuest();
  return { evalRes, ...res };
}

function syncStoryProgressionVisuals(skipBridgeSync = false) {
  const unlocked = state.getUnlockedIslands();
  if (!skipBridgeSync) {
    const changed = syncUnlockedBridges(voxelWorld, unlocked);
    if (changed) worldRenderer.syncVoxels(true);
    guidance.syncBridges(unlocked);
  }

  worldRenderer.showBuilt(Object.keys(STORY_BUILDS).filter((id) => state.quests[id]?.done).map((id) => ({ id, ...STORY_BUILDS[id] })));

  const q = state.getActiveQuest();
  if (!q) {
    guidance.setTarget(null);
    guidance.setHousePlotVisible(false);
    guidance.setBlueprintPreview(null);
    guidance.setBlueprintMat(null, false);
    guidance.setBlueprintCells([]);
    guidance.setSignpost(null, '');
    residents.setActiveQuestResident(null, lang());
    return;
  }

  if (q.id === 'q3_house' || STORY_BUILDS[q.id]) {
    syncHouseBlueprintVisuals(false);
  } else {
    guidance.setTarget(q.guide?.pos || null);
    guidance.setHousePlotVisible(false);
    guidance.setBlueprintPreview(null);
    guidance.setBlueprintMat(null, false);
    guidance.setBlueprintCells([]);
    updateActiveSignpost(q);
  }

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
    if (rig.inXR) rig.faceYaw(br.dockView.yaw);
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

/** The same hint for someone holding a trigger instead of a mouse. */
function vrWords(s) {
  if (lang() !== 'ja') return s.replace(/press E\b/gi, 'open the wrist menu').replace(/Open Menu \(E\)/g, 'Open the wrist menu').replace(/\bclick( on)?\b/gi, (m) => (m[0] === 'C' ? 'Trigger' : 'trigger')).replace(/\bclicking\b/gi, 'pulling the trigger');
  return s
    .replace(/Eキー（または作業台）で|Eキー（作業台）で/g, '作業台か手首メニューで')
    .replace(/（Eキーまたは作業台）/g, '（作業台か手首メニューで）')
    .replace(/Eキー→/g, '手首メニューの')
    .replace(/左クリック/g, 'トリガー')
    .replace(/をクリック(する|し|！|$)/g, 'にトリガー$1')
    .replace(/クリック採掘/g, '採掘')
    .replace(/クリック/g, 'トリガー');
}

function tellInHeadset(q, field, who, chapter, line, celebrate) {
  const lg = lang();
  const br = celebrate && q.unlocksIsland ? getBridgeForIsland(q.unlocksIsland) : null;
  const isl = (id) => L(ISLANDS.find((i) => i.id === id), 'name', lg);
  const next = field === 'outro' ? state.getActiveQuest() : q;
  residents.hush(who.id);
  audio.playChirp(who.species);
  storyPanel.show({
    who,
    name: L(who, 'name', lg),
    role: L(who, 'role', lg),
    chapter: q.chapterClear && field === 'outro' ? t(lg, 'storyChapterClear', { chapter: L(chapter, 'title', lg).split(/[：:]/)[0] }) : t(lg, 'stepShort', { ep: q.ep }),
    text: line,
    at: () => residents.headOf(who.id),
    bridge: br && { text: t(lg, 'vrStoryBridge', { from: isl(br.fromIsland), to: isl(br.toIsland) }), visit: () => goToBridgeForIsland(br.toIsland) },
    goal: next ? vrWords(L(next, 'stepHint', lg)) : null,
  }, { replace: true });
}

function showEpisodeStoryLine(questDef, field = 'outro', withBridgeCelebration = false) {
  if (!questDef) return;
  const line = L(questDef, field, lang());
  if (!line) return;
  const sp = RESIDENTS_DATA.find((r) => r.id === questDef.speaker) || RESIDENTS_DATA[0];
  const ch = STORY_CHAPTERS.find((c) => c.id === questDef.chapter);
  if (renderer.xr.isPresenting) {
    tellInHeadset(questDef, field, sp, ch, line, withBridgeCelebration);
    return;
  }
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
const heardIntro = new Set();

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
    const c = getHouseCenter(DEFAULT_BLUEPRINT_ORIGIN);
    guidance.pulseRainbow(4.2);
    worldRenderer.spawnBurst(c.x, c.y + 1.2, c.z, '#FFE47A', 16, 'star');
  }
}

// === 3. VR 3D Wrist Menu & Desktop HUD ===
const wristMenu = new VRWristMenu(state, audio, {
  onUndo: () => {
    if (building.undo()) {
      syncHouseBlueprintVisuals(false);
      hud.toast(t(lang(), 'toastUndo'));
    }
  },
  onTeleportIsland: warpToIsland,
  onToggleTime: cycleTimeOfDay,
  onCraftDone: handleCraftFx,
  onSave: () => {
    state.saveToStorage(voxelWorld, farming);
    hud.toast(t(lang(), 'toastSaved'));
  },
  onReadStory: () => {
    const active = state.getActiveQuest();
    if (active) showEpisodeStoryLine(active, 'intro');
  },
});
scene.add(wristMenu.group);

const storyPanel = new StoryPanel(scene, {
  labels: () => ({ next: t(lang(), 'vrStoryNext'), close: t(lang(), 'vrStoryClose'), goal: t(lang(), 'vrStoryGoal'), visit: t(lang(), 'vrStoryVisit') }),
  onTurn: () => { audio.playUiClick(); rig.pulseHaptic(rig.getDominantController(), 0.18, 18); },
});

const hud = new HudUI(state, audio, {
  onToast: (msg, ms) => {
    // What a friend says already hangs over them as a bubble.
    if (renderer.xr.isPresenting && !msg.startsWith('💬')) storyPanel.say(vrWords(msg), ms / 1000);
  },
  onMenuToggle: () => {},
  onTeleportIsland: warpToIsland,
  onGoToBridge: goToBridgeForIsland,
  onCraftDone: handleCraftFx,
  onFirstCraftRevealHouse: () => {
    // Smoothly pan PC camera from the Workbench directly to the sunny House Plot where player lays their Blueprint!
    const c = getHouseCenter(DEFAULT_BLUEPRINT_ORIGIN);
    focusCameraOn({ x: c.x, y: c.y + 0.65, z: c.z }, 2.2);
    worldRenderer.spawnBurst(c.x, c.y + 1.1, c.z, '#FFE47A', 16, 'star');
    worldRenderer.spawnBurst(c.x, c.y + 0.9, c.z, '#9BE8FF', 12, 'puff');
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
    state.houseBlueprintOrigin = null;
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

  // Guide player's gaze cleanly toward the emerging Rainbow Sky Bridge (if it is near enough to be seen)!
  const p = rig.getPlayerWorldPos();
  if (Math.hypot((br.from.x + br.to.x) / 2 - p.x, (br.from.z + br.to.z) / 2 - p.z) > 34) return;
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
  if (ev === 'questProgress' || ev === 'blueprintPlaced') {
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
    // On Ep.3 clear, let the player admire their own hand-built house first (1.55s), then build the Rainbow Bridge!
    if (payload.quest?.id === 'q3_house' || STORY_BUILDS[payload.quest?.id]) {
      setTimeout(() => startBridgeBuildAnimation(payload.islandId), 1550);
    } else {
      startBridgeBuildAnimation(payload.islandId);
    }
  }
  if (ev === 'questComplete' && payload) {
    audio.playQuestComplete();
    const p = rig.getPlayerWorldPos();
    worldRenderer.spawnBurst(p.x, p.y + 1.8, p.z, '#FFE47A', 14, 'star');
    worldRenderer.spawnBurst(p.x, p.y + 1.6, p.z, '#FF9EC7', 10, 'heart');
    // Ep.3 Real Hand-Built House Celebration: keep ALL 24 player voxels permanently & shower them in golden stars!
    if (payload.id === 'q3_house') {
      const c = getHouseCenter(state.houseBlueprintOrigin);
      worldRenderer.spawnBurst(c.x, c.y + 2.4, c.z, '#FFE47A', 22, 'star');
      worldRenderer.spawnBurst(c.x, c.y + 2.1, c.z, '#FFA4CE', 16, 'heart');
      audio.playCraft();
      focusCameraOn({ x: c.x, y: c.y + 1.6, z: c.z }, 1.45);
    }
    if (STORY_BUILDS[payload.id]) {
      const b = STORY_BUILDS[payload.id], c = buildCenter(b);
      worldRenderer.spawnBurst(c.x, c.y + b.h * 0.8, c.z, '#FFE47A', 24, 'star');
      worldRenderer.spawnBurst(c.x, c.y + b.h * 0.6, c.z, '#FFA4CE', 16, 'heart');
      audio.playCraft();
      focusCameraOn({ x: c.x, y: c.y + b.h * 0.5, z: c.z }, 1.45);
    }
    // Clean commercial celebration: 1 crisp ribbon + 1 concise dialog (top mission pill updates immediately to next step!)
    hud.showEpisodeClearBanner(`✨ ${L(payload, 'title', lang())} — CLEAR!`);
    if (renderer.xr.isPresenting) storyPanel.say(`✨ ${t(lang(), 'stepShort', { ep: payload.ep })} CLEAR!`, 3.2, true);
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

  if (rig.inXR && storyPanel.open) {
    const on = storyPanel.raycast(origin, dir);
    if (on) { storyPanel.press(on); return; }
  }

  // Talk / Pat any of the 16 plush residents (unless a glowing cell is in front of them)
  const cellFirst = allowBlockPlace && activeBuild(activeQ) ? guidance.raycastBlueprint(origin, dir, MAX_REACH)?.dist ?? 99 : 99;
  const near = (h) => (h && h.dist < cellFirst - 0.4 ? h : null);
  const resHit = near(residents.raycast(origin, dir, 7.0));
  if (resHit) {
    const r = resHit.resident;
    const wasEp1 = !state.quests.q1_meet?.done;
    state.addFriendship(r.data.id, 1);
    // Ep.3 lantern/blueprint soft-lock safety net when chatting with Mokku or Mimi!
    const giftedLantern = (r.data.id === 'mokku' || r.data.id === 'mimi') && state.ensureEp3LanternSafety();
    let customLine = null;
    if (r.data.id === 'mokku') {
      if (wasEp1 && state.quests.q1_meet?.done) customLine = t(lang(), 'mokkuQuest1Done');
      else if (state.quests.q3_house?.done) customLine = t(lang(), 'mokkuQuest3Done');
    } else if (r.data.id === 'fuwari' && state.quests.q5_farm?.done) {
      customLine = t(lang(), 'fuwariQuest5Done');
    }
    const info = residents.interact(r, lang(), customLine);
    // The friend an episode belongs to tells it in person, once per visit.
    const own = state.getActiveQuest();
    if (own?.speaker === r.data.id && !heardIntro.has(own.id) && !storyPanel.open && !hud.isStoryDialogOpen()) {
      heardIntro.add(own.id);
      showEpisodeStoryLine(own, 'intro');
    }
    if (storyPanel.cur?.who === r.data) residents.hush(r.data.id);
    audio.playChirp(r.data.species);
    rig.pulseHaptic(fromVRController, 0.25, 30);
    if (giftedLantern) {
      hud.toast(t(lang(), 'toastLanternGift'), 4200);
    } else if (!hud.isStoryDialogOpen()) {
      hud.toast(`💬 ${info.name}: "${info.line}"`, 4200);
    }
    return;
  }

  // Gather Resource Node (Minecraft-style Biome Material Gathering & Recipe Discovery!)
  const nodeHit = near(worldRenderer.raycastResources(origin, dir, 7.0));
  if (nodeHit) {
    const node = nodeHit.resource;
    const isTreeLike = node.kind === 'tree' || node.kind === 'peach_tree' || node.kind === 'book_tree';
    const isRockLike = node.kind === 'stone' || node.kind === 'crystal' || node.kind === 'star_crystal' || node.kind === 'melody_crystal';
    const bonus = (isTreeLike && selItem.id === 'axe') || (isRockLike && selItem.id === 'pickaxe') ? 2 : 1;
    node.hp -= bonus;
    node.wobble = 1.0;

    const pColor = node.kind === 'tree' ? '#FFC7DC'
      : node.kind === 'peach_tree' ? '#FFB49A'
      : node.kind === 'nectar_flower' ? '#FFE478'
      : node.kind === 'breeze_bush' ? '#A2E2FF'
      : node.kind === 'yuzu_tree' ? '#FFE052'
      : node.kind === 'candy_bush' ? '#FF8CC0'
      : node.kind === 'book_tree' ? '#FFF0B8'
      : node.kind === 'melody_crystal' ? '#D6B6FF'
      : node.kind === 'cotton' ? '#FFFFFF'
      : node.kind === 'crystal' ? '#7AE8FF'
      : node.kind === 'star_crystal' ? '#FFE37A'
      : '#D4CFE6';
    worldRenderer.spawnBurst(node.x, node.y + 0.9, node.z, pColor, 10, 'puff');
    audio.playGather(isRockLike ? 'crystal' : (node.kind === 'cotton' || node.kind === 'breeze_bush') ? 'cotton' : 'wood');
    rig.pulseHaptic(fromVRController, 0.4, 40);

    if (node.hp <= 0) {
      node.cooldown = 18;
      const gained = [];
      let newDiscoveryItem = null;
      let becameCraftReady = false;
      const wasCraftReady = state.isCraftQuestReady();
      for (const [k, amt] of Object.entries(node.drops)) {
        state.addItem(k, amt);
        gained.push(`${ITEMS[k]?.icon || ''}${L(ITEMS[k], 'name', lang())}×${amt}`);
        const gRes = state.recordGather(k, amt);
        if (gRes?.isNewMaterial && !newDiscoveryItem) newDiscoveryItem = ITEMS[k];
        if (gRes?.materialsReady) becameCraftReady = true;
      }

      if (newDiscoveryItem) {
        audio.playCraft();
        worldRenderer.spawnBurst(node.x, node.y + 1.4, node.z, '#FFE880', 16, 'star');
        hud.toast(t(lang(), 'toastNewMaterial', { icon: newDiscoveryItem.icon, name: L(newDiscoveryItem, 'name', lang()) }), 4400);
      } else if (becameCraftReady && !wasCraftReady) {
        const aq = state.getActiveQuest();
        const targetDef = aq?.targetItem ? ITEMS[aq.targetItem] : null;
        audio.playCraft();
        hud.toast(t(lang(), 'toastCraftReady', { name: targetDef ? L(targetDef, 'name', lang()) : '' }), 4400);
      } else {
        hud.toast(t(lang(), 'toastGained', { items: gained.join(' / ') }));
      }
      updateActiveSignpost(state.getActiveQuest());
      hud.refresh();
      scheduleSave();
    }
    return;
  }

  // Voxel Block Raycast (needed for occlusion checks & ground/block interactions)
  const hit = voxelWorld.raycast(origin, dir, MAX_REACH);

  // DQB Step 0: Lay down "📜 House Blueprint" scroll onto flat grass!
  if (allowBlockPlace && stage >= 3 && selItem.id === 'house_blueprint' && !state.houseBlueprintOrigin) {
    if (!hit || hit.ny !== 1) {
      hud.toast(t(lang(), 'toastBlueprintBadSpot'), 3200);
      return;
    }
    const cand = computeBlueprintOriginFromHit(hit);
    const check = canPlaceHouseBlueprint(voxelWorld, cand, landmarks, resources);
    if (!check.ok) {
      hud.toast(t(lang(), 'toastBlueprintBadSpot'), 3200);
      return;
    }
    state.placeHouseBlueprint(check.origin);
    audio.playCraft();
    rig.pulseHaptic(fromVRController, 0.4, 45);
    const c = getHouseCenter(check.origin);
    worldRenderer.spawnBurst(c.x, c.y + 0.4, c.z, '#78C8FF', 18, 'star');
    worldRenderer.spawnBurst(c.x, c.y + 0.3, c.z, '#FFE680', 14, 'puff');
    syncHouseBlueprintVisuals(false);
    hud.toast(t(lang(), 'toastBlueprintLaid'), 4200);
    scheduleSave();
    return;
  }

  // DQB Steps 1-4: Direct raycast-snap onto any glowing 3D Blueprint Ghost cell!
  if (allowBlockPlace && activeBuild(activeQ)) {
    const bpHit = ghostHit(activeQ, origin, dir, hit);
    if (bpHit) {
      const cell = bpHit.cell;
      const selIsLamp = !!selItem.isLamp;
      // The house takes any block you fancy; the friends' buildings keep the look they asked for.
      const selMatches = STORY_BUILDS[activeQ.id] ? selItem.id === cell.itemId : cell.kind === 'lantern'
        ? selIsLamp
        : (PLACEABLE_KINDS.has(selItem.kind) && !selIsLamp);
      let placeId = selMatches && state.hasItem(selItem.id, 1) ? selItem.id : cell.itemId;
      if (!state.hasItem(placeId, 1)) {
        state.addItem(cell.itemId, 1);
        placeId = cell.itemId;
      }
      if (state.getSelectedItemId() !== placeId) state.selectItemById(placeId);
      const placed = building.placeAtCell(cell.x, cell.y, cell.z, placeId, rig.getPlayerWorldPos());
      if (placed.ok) {
        rig.pulseHaptic(fromVRController, 0.34, 28);
        syncHouseBlueprintVisuals(true);
        scheduleSave();
      }
      return;
    }
  }

  if (!hit) { storyPanel.advance(); return; } // pulling the trigger at the open sky turns the page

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
      if (activeQ?.id === 'q3_house') {
        const bpRes = syncHouseBlueprintVisuals(true);
        if (!state.houseBlueprintOrigin && !hud.isStoryDialogOpen()) {
          hud.toast(t(lang(), 'toastBlueprintBadSpot'), 3200);
        } else if (placed.outsidePlot && !bpRes.completed && !hud.isStoryDialogOpen()) {
          hud.toast(t(lang(), 'toastOutsidePlot'), 3200);
        }
      }
      scheduleSave();
    } else if (placed.reason === 'no_stock') {
      hud.toast(t(lang(), 'toastNoStock', { name: L(selItem, 'name', lang()) }));
    }
  } else storyPanel.advance();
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
    if (firstEp) { heardIntro.add(firstEp.id); showEpisodeStoryLine(firstEp, 'intro'); }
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
    session.addEventListener('end', () => { wristMenu.toggle(false); storyPanel.clear(); guidance.signCovered = false; });
    hud.closeStoryDialog();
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
      if (!hud.menuOpen && state.isCraftQuestReady()) {
        hud.activeTab = 'craft';
      }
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
    if (building.undo()) {
      syncHouseBlueprintVisuals(false);
      hud.toast(t(lang(), 'toastUndo'));
    }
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
    const activeQ = state.getActiveQuest();
    const sel = state.getSelectedItem();

    if (rig.inXR) {
      const dom = rig.getDominantController();
      const off = rig.getOffController();
      const offPos = new THREE.Vector3();
      off.ctrl.getWorldPosition(offPos);
      wristMenu.followWrist(offPos, rig.getHeadWorldPos());
      if (wristMenu.visible) wristMenu.raycast(origin, dir);
      if (dom.triggerDown) performPrimaryAction(dom);
    }

    const onStory = rig.inXR && storyPanel.raycast(origin, dir);
    const cellFirst = activeBuild(activeQ) ? guidance.raycastBlueprint(origin, dir, MAX_REACH)?.dist ?? 99 : 99;
    const near = (h) => (h && h.dist < cellFirst - 0.4 ? h : null);
    const resHit = onStory ? null : near(residents.raycast(origin, dir, 7.0));
    const nodeHit = !resHit && !onStory ? near(worldRenderer.raycastResources(origin, dir, 7.0)) : null;
    const hit = !resHit && !nodeHit && !onStory ? voxelWorld.raycast(origin, dir, MAX_REACH) : null;

    // Dragon Quest Builders live preview:
    //  1) Holding 📜 House Blueprint -> live 3x3 parchment footprint preview!
    //  2) Building on laid Blueprint -> highlight hovered glowing 3D Blueprint Ghost cell!
    let bpPreviewCheck = null;
    let bpHoverHit = null;
    if (stage >= 3 && sel.id === 'house_blueprint' && !state.houseBlueprintOrigin && hit && hit.ny === 1) {
      const cand = computeBlueprintOriginFromHit(hit);
      bpPreviewCheck = canPlaceHouseBlueprint(voxelWorld, cand, landmarks, resources);
      guidance.setBlueprintPreview(cand, bpPreviewCheck.ok);
      guidance.setHoveredBlueprintCell(null);
      building.updatePreview(null, pPos, dir);
    } else {
      guidance.setBlueprintPreview(null);
      if (!resHit && !nodeHit && !onStory) bpHoverHit = ghostHit(activeQ, origin, dir, hit);
      guidance.setHoveredBlueprintCell(bpHoverHit ? bpHoverHit.cell : null);
      building.updatePreview(stage >= 3 && !bpHoverHit ? hit : null, pPos, dir);
    }

    const holdingRemove = rig.inXR
      ? rig.getDominantController().squeezeHeld && !wristMenu.visible
      : rig.mouseSecondaryHeld && !hud.menuOpen;

    const rem = building.tickHoldRemove(dt, stage >= 3 && holdingRemove, hit);
    hud.setHoldProgress(rem.progress);
    if (rem.removed) {
      syncHouseBlueprintVisuals(false);
      hud.toast(t(lang(), 'toastRemoved', { name: L(ITEMS[rem.removed.id], 'name', lang()) }), 1800);
      scheduleSave();
    }

    if (!rig.inXR && !hud.menuOpen) {
      const lg = lang();
      if (resHit) {
        const rd = resHit.resident.data;
        hud.setContextHint(t(lg, 'hintTalk', { name: L(rd, 'name', lg), role: L(rd, 'role', lg) }));
      } else if (nodeHit) {
        const dropKeys = Object.keys(nodeHit.resource.drops || {});
        const firstDrop = dropKeys.length > 0 ? ITEMS[dropKeys[0]] : null;
        if (firstDrop) {
          hud.setContextHint(t(lg, 'hintGatherBiome', { icon: firstDrop.icon, name: L(firstDrop, 'name', lg) }));
        } else {
          const rk = nodeHit.resource.kind;
          hud.setContextHint(t(lg, rk === 'tree' ? 'hintChop' : rk === 'crystal' || rk === 'star_crystal' ? 'hintMine' : 'hintGather'));
        }
      } else if (bpPreviewCheck) {
        hud.setContextHint(t(lg, bpPreviewCheck.ok ? 'hintLayBlueprintOk' : 'hintLayBlueprintNo'));
      } else if (bpHoverHit) {
        const recItem = ITEMS[bpHoverHit.cell.itemId] || sel;
        hud.setContextHint(t(lg, 'hintSnapBlueprint', { name: L(recItem, 'name', lg) }));
      } else if (hit) {
        const crop = farming.getCropAt(hit.x, hit.y, hit.z);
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
        ? (state.houseBlueprintOrigin ? `🏠${q.progress}/${q.target}` : '📜0/1')
        : `${q.progress}/${q.target}`;
      vrGoal = `★ ${t(lg, 'stepShort', { ep: q.ep })} ${L(q, 'title', lg).replace(/^\d+-\d+\.\s*/, '').slice(0, 18)} (${prog})`;
    }
    const eye = rig.getHeadWorldPos();
    storyPanel.update(dt, eye, camera.getWorldDirection(_camFwd));
    guidance.signCovered = storyPanel.covers(guidance.signSprite.position, eye);
    rig.updateVrOverlays(dt, vrGoal, t(lg, 'vrCueMove'), t(lg, 'vrCueAction'), wristMenu.visible);
  }

  sky.update(dt, curPlayerPos || TITLE_FOCUS, rig.inXR);
  guidance.update(dt, curPlayerPos, rig.inXR);
  farming.update(dt);
  worldRenderer.update(dt, rig.getHeadWorldPos(), rig.inXR);
  residents.talking = rig.inXR ? storyPanel.speaker : null;
  residents.update(dt, rig.getPlayerWorldPos());

  bloom.render(scene, camera);
});

// Optional ?shot=title|ep1|ep2|craftfx|ep3lay|ep3a|ep3roof|myhouse|bridge|ep5|mokku|castle|windmill|panorama
const shotMode = urlParams.get('shot');
if (shotMode) {
  const reqTime = urlParams.get('time') || 'day';
  state.settings.timeOfDay = reqTime;
  sky.setTimeOfDay(reqTime, true);
  hud.renderModeChips();
  const buildLayersUpTo = (layerCount) => {
    const o = DEFAULT_BLUEPRINT_ORIGIN;
    for (let li = 0; li < layerCount; li++) {
      const layer = HOUSE_BLUEPRINT_LAYERS[li];
      for (const off of layer.offsets) {
        voxelWorld.set(o.x + off.dx, o.y + off.dy, o.z + off.dz, layer.itemId, 0, null, false);
      }
    }
    worldRenderer.syncVoxels(true);
  };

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
      hud.showCraftCelebration(ITEMS.cream_plush, 4);
      clearTimeout(hud._craftCelebTimer);
      if (hud.el.craftCeleb) {
        const card = hud.el.craftCeleb.querySelector('.craft-celeb-card');
        const burst = hud.el.craftCeleb.querySelector('.craft-celeb-burst');
        if (card) card.style.animation = 'none';
        if (burst) burst.style.animation = 'none';
      }
    } else if (shotMode === 'ep3lay') {
      // Step 0: Holding 📜 House Blueprint aimed at the glowing sunny plot with live 3x3 preview!
      state.quests.q1_meet.done = true; state.quests.q1_meet.progress = 1;
      state.quests.q2_craft.done = true; state.quests.q2_craft.progress = 1;
      state.addItem('house_blueprint', 1);
      state.houseBlueprintOrigin = null;
      state.selectItemById('house_blueprint');
      rig.root.position.set(1.2, 1.0, 2.2);
      const dx = -1.5 - 1.2;
      const dz = -2.5 - 2.2;
      rig.yaw = Math.atan2(-dx, -dz);
      rig.pitch = -0.27;
    } else if (shotMode === 'ep3a') {
      // Step 1: Blueprint Mat laid down on the ground + 7 glowing cream lower-wall hologram cubes!
      state.quests.q1_meet.done = true; state.quests.q1_meet.progress = 1;
      state.quests.q2_craft.done = true; state.quests.q2_craft.progress = 1;
      state.houseBlueprintOrigin = { ...DEFAULT_BLUEPRINT_ORIGIN };
      state.selectItemById('cream_plush');
      rig.root.position.set(1.3, 1.0, 2.6);
      rig.yaw = 0.48;
      rig.pitch = -0.22;
    } else if (shotMode === 'ep3roof') {
      // Step 3: 14 real cream & sakura wall blocks already built + 9 glowing roof hologram guides!
      state.quests.q1_meet.done = true; state.quests.q1_meet.progress = 1;
      state.quests.q2_craft.done = true; state.quests.q2_craft.progress = 1;
      state.houseBlueprintOrigin = { ...DEFAULT_BLUEPRINT_ORIGIN };
      buildLayersUpTo(2);
      state.selectItemById('roof_block');
      rig.root.position.set(1.6, 1.0, 3.0);
      rig.yaw = 0.50;
      rig.pitch = -0.06;
    } else if (shotMode === 'myhouse') {
      // Finished: ALL 24 real hand-built voxels standing proudly with glowing lantern inside doorway!
      state.houseBlueprintOrigin = { ...DEFAULT_BLUEPRINT_ORIGIN };
      buildLayersUpTo(4);
      for (const id of ['q1_meet', 'q2_craft', 'q3_house']) {
        state.quests[id].done = true;
        state.quests[id].progress = id === 'q3_house' ? 24 : 1;
      }
      rig.root.position.set(1.2, 1.0, 3.2);
      rig.yaw = 0.44;
      rig.pitch = -0.06;
    } else if (shotMode === 'bridge') {
      for (const id of ['q1_meet', 'q2_craft', 'q3_house']) {
        state.quests[id].done = true;
        state.quests[id].progress = 1;
      }
      rig.root.position.set(6.4, 1.0, -0.5);
      rig.yaw = -1.42;
      rig.pitch = -0.06;
    } else if (shotMode === 'meadow') {
      // Ep.4 Flower Meadow Gather -> Craft showcase: giant glowing Nectar Blooms, Piyo, Island Workbench & 2-phase Mission Pill!
      for (const id of ['q1_meet', 'q2_craft', 'q3_house']) {
        state.quests[id].done = true;
        state.quests[id].progress = id === 'q3_house' ? 24 : 1;
      }
      currentIslandId = 'meadow';
      hud.setIslandById('meadow');
      rig.root.position.set(18.5, 1.0, -1.5);
      rig.yaw = -1.42;
      rig.pitch = -0.14;
    } else if (shotMode === 'craftquest') {
      // Ep.4 Craft Ready showcase: after gathering 2 Meadow Nectar, Craft tab pins 🪴 Flower Pot at #1 with ⭐ MISSION!
      for (const id of ['q1_meet', 'q2_craft', 'q3_house']) {
        state.quests[id].done = true;
        state.quests[id].progress = id === 'q3_house' ? 24 : 1;
      }
      state.addItem('meadow_nectar', 2);
      state.addItem('stone', 2);
      currentIslandId = 'meadow';
      hud.setIslandById('meadow');
      rig.root.position.set(18.5, 1.0, -1.5);
      rig.yaw = -1.42;
      rig.pitch = -0.14;
      hud.activeTab = 'craft';
      hud.setMenuOpen(true);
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
      if (shotMode === 'ep3lay') {
        guidance.setBlueprintPreview(DEFAULT_BLUEPRINT_ORIGIN, true);
        building.updatePreview(null, rig.getPlayerWorldPos(), dir);
      } else if (shotMode === 'myhouse') {
        building.updatePreview(null, rig.getPlayerWorldPos(), dir);
      } else {
        const bpHover = state.getActiveQuest()?.id === 'q3_house' && state.houseBlueprintOrigin
          ? guidance.raycastBlueprint(origin, dir, MAX_REACH)
          : null;
        guidance.setHoveredBlueprintCell(bpHover ? bpHover.cell : null);
        building.updatePreview(state.getUnlockStage() >= 3 && !bpHover ? hit : null, rig.getPlayerWorldPos(), dir);
      }
    }
    const pPos = rig.playing ? rig.getPlayerWorldPos() : null;
    sky.update(dt, pPos || new THREE.Vector3(0, 1, 0));
    guidance.update(dt, pPos);
    farming.update(dt);
    worldRenderer.update(dt, rig.getHeadWorldPos(), rig.inXR);
    residents.update(dt, rig.getPlayerWorldPos());
    bloom.render(scene, camera);
    framesLeft -= 1;
    if (framesLeft <= 0) renderer.setAnimationLoop(null);
  });
}

window.__MOFUMOFU__ = { worldRenderer, storyPanel, wristMenu, state, voxelWorld, building, farming, sky, rig, residents, bloom, guidance, warpToIsland, goToBridgeForIsland };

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
