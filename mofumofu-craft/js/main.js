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
const residents = new ResidentManager(scene, worldRenderer);
const building = new BuildingSystem(scene, voxelWorld, state, worldRenderer, audio);
const farming = new FarmingSystem(scene, voxelWorld, state, worldRenderer, audio);
const rig = new PlayerRig(renderer, scene, camera, voxelWorld, state, audio);
rig.attachTextures(worldRenderer.textures, worldRenderer.roundedBoxGeo);

const hadSave = state.loadFromStorage(voxelWorld, farming);
sky.setTimeOfDay(state.settings.timeOfDay, true);
audio.setTimeOfDay(state.settings.timeOfDay);
worldRenderer.syncVoxels(true);

let currentIslandId = 'village';
let saveDebounce = null;
let orbitAngle = 0.55;
let lastTime = performance.now();
let vrSupportState = 'checking';

function scheduleSave() {
  clearTimeout(saveDebounce);
  saveDebounce = setTimeout(() => {
    state.saveToStorage(voxelWorld, farming);
  }, 4000);
}

function warpToIsland(islandId) {
  const isl = ISLANDS.find((i) => i.id === islandId);
  if (!isl) return;
  rig.teleportTo(isl.spawn.x + 0.5, isl.spawn.y, isl.spawn.z + 0.5);
  currentIslandId = isl.id;
  state.recordIslandVisited(isl.id);
  hud.setIslandById(isl.id);
  hud.toast(t(lang(), 'toastWarp', { name: L(isl, 'name', lang()) }));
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

function showEpisodeStoryLine(questDef, field = 'outro') {
  if (!questDef) return;
  const line = L(questDef, field, lang());
  if (!line) return;
  const sp = RESIDENTS_DATA.find((r) => r.id === questDef.speaker) || RESIDENTS_DATA[0];
  const ch = STORY_CHAPTERS.find((c) => c.id === questDef.chapter);
  const speakerLabel = `${L(sp, 'name', lang())}（${L(sp, 'role', lang())}）`;
  const epLabel = questDef.chapterClear && field === 'outro' && ch
    ? t(lang(), 'storyChapterClear', { chapter: L(ch, 'title', lang()) })
    : L(questDef, 'title', lang());
  hud.showStoryDialog(speakerLabel, epLabel, line);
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

// === 3. VR 3D Wrist Menu & Desktop HUD ===
const wristMenu = new VRWristMenu(state, audio, {
  onUndo: () => {
    if (building.undo()) hud.toast(t(lang(), 'toastUndo'));
  },
  onTeleportIsland: warpToIsland,
  onToggleTime: cycleTimeOfDay,
  onSave: () => {
    state.saveToStorage(voxelWorld, farming);
    hud.toast(t(lang(), 'toastSaved'));
  },
});
scene.add(wristMenu.group);

const hud = new HudUI(state, audio, {
  onMenuToggle: () => {},
  onTeleportIsland: warpToIsland,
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
      worldRenderer.syncVoxels(true);
      state.saveToStorage(voxelWorld, farming);
    }
  },
  onResetWorld: () => {
    state.clearSave();
    voxelWorld.importDeltas([]);
    farming.crops.clear();
    farming.seedInitial();
    worldRenderer.syncVoxels(true);
    hud.toast(t(lang(), 'toastReset'));
  },
});

const titleEl = document.getElementById('title');
const hudEl = document.getElementById('hud');
const btnVR = document.getElementById('btn-vr');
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

state.onChange((ev, payload) => {
  rig.updateHeldVisual(state.getSelectedItemId());
  if (wristMenu.visible) wristMenu.redraw();
  if (ev === 'setting' && payload?.key === 'lang') {
    updateVrSupportLabel();
    const offBadge = document.getElementById('offline-status');
    if (offBadge) offBadge.textContent = t(lang(), window.MOFUMOFU_BUILD ? 'offlineReady' : 'offlineDefault');
  }
  if (ev === 'questComplete' && payload) {
    audio.playQuestComplete();
    hud.toast(t(lang(), 'toastQuestDone', {
      title: L(payload, 'title', lang()),
      reward: L(payload, 'rewardText', lang()),
    }), 4800);
    showEpisodeStoryLine(payload, 'outro');
    const nextQ = state.getActiveQuest();
    if (nextQ) showEpisodeStoryLine(nextQ, 'intro');
    scheduleSave();
  }
  if (ev === 'inventory' || ev === 'undoStack') scheduleSave();
});

// === 4. Unified Primary Action ===
function performPrimaryAction(fromVRController = null) {
  audio.unlock();
  rig.triggerHandSwing();
  const { origin, dir } = rig.getAimRay();
  const selItem = state.getSelectedItem();

  if (rig.inXR && wristMenu.visible) {
    const hitUi = wristMenu.raycast(origin, dir);
    if (hitUi && hitUi.zone) {
      wristMenu.click(hitUi.zone);
      rig.pulseHaptic(fromVRController, 0.28, 25);
      return;
    }
  }

  // Talk / Pat any of the 9 residents
  const resHit = residents.raycast(origin, dir, 7.0);
  if (resHit) {
    const r = resHit.resident;
    let customLine = null;
    if (r.data.id === 'mokku') {
      const done1 = state.advanceQuest('q1_meet', 1);
      if (done1) customLine = t(lang(), 'mokkuQuest1Done');
      else if (state.quests.q3_house?.done) customLine = t(lang(), 'mokkuQuest3Done');
    } else if (r.data.id === 'fuwari' && state.quests.q5_farm?.done) {
      customLine = t(lang(), 'fuwariQuest5Done');
    }
    const info = residents.interact(r, lang(), customLine);
    state.addFriendship(r.data.id, 1);
    audio.playChirp(r.data.species);
    rig.pulseHaptic(fromVRController, 0.25, 30);
    hud.toast(`💬 ${info.name}: "${info.line}"`, 4600);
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
  if (selItem.id === 'seed' && hit.block.id === 'farm_soil') {
    const p = farming.plant(hit.x, hit.y, hit.z);
    if (p.ok) {
      rig.pulseHaptic(fromVRController, 0.25, 25);
      hud.toast(t(lang(), 'toastPlanted'));
      scheduleSave();
    } else if (p.reason === 'no_seed') {
      hud.toast(t(lang(), 'toastNoSeed'));
    }
    return;
  }
  if (selItem.id === 'watering_can' && crop) {
    const w = farming.water(hit.x, hit.y, hit.z);
    if (w.ok) {
      rig.pulseHaptic(fromVRController, 0.2, 25);
      hud.toast(t(lang(), w.stage >= 2 ? 'toastWaterReady' : 'toastWatered'));
      scheduleSave();
    }
    return;
  }

  if (hit.block.id === 'workbench' && !PLACEABLE_KINDS.has(selItem.kind)) {
    if (rig.inXR) {
      wristMenu.tab = 'craft';
      wristMenu.toggle(true);
    } else {
      hud.activeTab = 'craft';
      hud.el.menuTabs.forEach((b) => b.classList.toggle('active', b.dataset.tab === 'craft'));
      hud.setMenuOpen(true);
    }
    audio.playUiClick();
    return;
  }

  if (selItem.id === 'dye_brush') {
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

  if (PLACEABLE_KINDS.has(selItem.kind)) {
    const placed = building.placeAt(hit, rig.getPlayerWorldPos(), dir);
    if (placed.ok) {
      rig.pulseHaptic(fromVRController, 0.32, 28);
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
  hud.toast(t(lang(), hadSave ? 'toastWelcomeBack' : 'toastWelcome'), 4800);
  if (!hadSave && !state.quests.q1_meet?.done) {
    const firstEp = state.getActiveQuest();
    if (firstEp) showEpisodeStoryLine(firstEp, 'intro');
  }
}

btnPC?.addEventListener('click', () => {
  enterPlayMode();
  if (!('ontouchstart' in window)) renderer.domElement.requestPointerLock?.();
});

if (navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
    btnVR.disabled = !supported;
    vrSupportState = supported ? 'ready' : 'none';
    updateVrSupportLabel();
  }).catch(() => {
    btnVR.disabled = true;
    vrSupportState = 'unsupported';
    updateVrSupportLabel();
  });
} else {
  btnVR.disabled = true;
  vrSupportState = 'unsupported';
  updateVrSupportLabel();
}

btnVR?.addEventListener('click', async () => {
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
});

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
  if (!rig.playing || rig.inXR || hud.menuOpen) return;
  audio.unlock();
  if (!rig.pointerLocked && !('ontouchstart' in window)) {
    renderer.domElement.requestPointerLock?.();
  }
  if (e.button === 0) performPrimaryAction(null);
  if (e.button === 2) rig.mouseSecondaryHeld = true;
});

window.addEventListener('mouseup', (e) => { if (e.button === 2) rig.mouseSecondaryHeld = false; });
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousemove', (e) => {
  if (!rig.playing || rig.inXR || hud.menuOpen) return;
  if (rig.pointerLocked) rig.addLookDelta(e.movementX, e.movementY);
});

window.addEventListener('wheel', (e) => {
  if (!rig.playing || hud.menuOpen) return;
  state.selectHotbar(state.hotbarIndex + (e.deltaY > 0 ? 1 : -1));
  audio.playUiClick();
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (!rig.playing) return;
  rig.keys.add(e.code);

  if (e.code === 'KeyE' || e.code === 'Tab') {
    e.preventDefault();
    hud.setMenuOpen(!hud.menuOpen);
    audio.playUiClick();
    return;
  }
  if (e.code === 'Escape' && hud.menuOpen) {
    hud.setMenuOpen(false);
    return;
  }
  if (hud.menuOpen) return;

  if (e.code.startsWith('Digit')) {
    const n = Number(e.code.slice(5));
    if (n >= 1 && n <= 9) { state.selectHotbar(n - 1); audio.playUiClick(); }
  } else if (e.code === 'KeyR') {
    state.rotate90();
    audio.playUiClick();
    hud.toast(t(lang(), 'toastRotate', { deg: state.rotation * 90 }));
  } else if (e.code === 'KeyL') {
    const on = state.toggleLineMode();
    audio.playUiClick();
    hud.toast(t(lang(), on ? 'toastLineOn' : 'toastLineOff'));
  } else if (e.code === 'KeyC') {
    const dye = state.cycleDye();
    audio.playUiClick();
    hud.toast(t(lang(), 'toastDyePick', { name: L(dye, 'name', lang()) }));
  } else if (e.code === 'KeyZ') {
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
    const { origin, dir } = rig.getAimRay();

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

    building.updatePreview(hit, pPos, dir);

    const holdingRemove = rig.inXR
      ? rig.getDominantController().squeezeHeld && !wristMenu.visible
      : rig.mouseSecondaryHeld && !hud.menuOpen;

    const rem = building.tickHoldRemove(dt, holdingRemove, hit);
    hud.setHoldProgress(rem.progress);
    if (rem.removed) {
      hud.toast(t(lang(), 'toastRemoved', { name: L(ITEMS[rem.removed.id], 'name', lang()) }), 1800);
      scheduleSave();
    }

    if (!rig.inXR && !hud.menuOpen) {
      const lg = lang();
      if (resHit) {
        const rd = resHit.resident.data;
        hud.setContextHint(t(lg, 'hintTalk', { name: L(rd, 'name', lg), role: L(rd, 'role', lg) }));
      } else if (nodeHit) {
        const rk = nodeHit.resource.kind;
        hud.setContextHint(t(lg, rk === 'tree' ? 'hintChop' : rk === 'crystal' || rk === 'star_crystal' ? 'hintMine' : 'hintGather'));
      } else if (hit) {
        const crop = farming.getCropAt(hit.x, hit.y, hit.z);
        const sel = state.getSelectedItem();
        if (crop && crop.stage >= 2) hud.setContextHint(t(lg, 'hintHarvest'));
        else if (sel.id === 'seed' && hit.block.id === 'farm_soil') hud.setContextHint(t(lg, 'hintPlant'));
        else if (sel.id === 'watering_can' && crop) hud.setContextHint(t(lg, 'hintWater'));
        else if (hit.block.id === 'workbench' && !PLACEABLE_KINDS.has(sel.kind)) hud.setContextHint(t(lg, 'hintWorkbench'));
        else if (sel.id === 'dye_brush') hud.setContextHint(t(lg, 'hintDye', { name: L(state.getCurrentDye(), 'name', lg) }));
        else if (PLACEABLE_KINDS.has(sel.kind)) hud.setContextHint(t(lg, 'hintPlace', { name: L(sel, 'name', lg) }));
        else hud.setContextHint(t(lg, 'hintRemove'));
      } else {
        hud.setContextHint('');
      }
    }
  }

  sky.update(dt, rig.playing ? rig.getPlayerWorldPos() : new THREE.Vector3(0, 1, 0));
  farming.update(dt);
  worldRenderer.update(dt);
  residents.update(dt, rig.getPlayerWorldPos());

  bloom.render(scene, camera);
});

// Optional ?shot=title|village|castle|windmill|panorama static-frame verification mode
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
    if (shotMode === 'village') {
      rig.root.position.set(1.4, 1.0, 4.9);
      rig.yaw = 0.08;
      rig.pitch = -0.14;
      state.selectHotbar(1); // pink_plush two-tone with 3D fur shells!
    } else if (shotMode === 'castle') {
      rig.root.position.set(-14.0, 7.0, -21.2);
      rig.yaw = 0.0;
      rig.pitch = 0.06;
      hud.setIslandById('castle');
      state.selectHotbar(1);
    } else if (shotMode === 'windmill') {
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
  let framesLeft = 4;
  renderer.setAnimationLoop(() => {
    const dt = 0.016;
    if (!rig.playing) {
      setTitleCameraPose(orbitAngle);
    } else {
      rig.update(dt, {});
      const { origin, dir } = rig.getAimRay();
      const hit = voxelWorld.raycast(origin, dir, MAX_REACH);
      building.updatePreview(hit, rig.getPlayerWorldPos(), dir);
    }
    sky.update(dt, rig.playing ? rig.getPlayerWorldPos() : new THREE.Vector3(0, 1, 0));
    farming.update(dt);
    worldRenderer.update(dt);
    residents.update(dt, rig.getPlayerWorldPos());
    bloom.render(scene, camera);
    framesLeft -= 1;
    if (framesLeft <= 0) renderer.setAnimationLoop(null);
  });
}

window.__MOFUMOFU__ = { state, voxelWorld, building, farming, sky, rig, residents, bloom, warpToIsland };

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
