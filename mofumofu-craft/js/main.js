// js/main.js — MOFUMOFU CRAFT VR (もふもふクラフトVR) entry point.
// Connects Three.js / WebXR renderer, 4 floating sky islands, plush residents,
// building, crafting, farming, 3D VR wrist menu, desktop/touch HUD & offline PWA.
import * as THREE from 'three';
import { ISLANDS, ITEMS, MAX_REACH, PLACEABLE_KINDS } from './core/constants.js';
import { GameState } from './core/state.js';
import { SoundEngine } from './core/audio.js';
import { VoxelWorld } from './world/voxel.js';
import { generateSkyWorld } from './world/islands.js';
import { SkyEnvironment } from './world/sky.js';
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
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.08, 280);

// === 2. Core State, Audio, World & Systems ===
const state = new GameState();
state.loadSettings();

const audio = new SoundEngine();
audio.setVolume(state.settings.volume);
audio.setBgm(state.settings.bgm);

const voxelWorld = new VoxelWorld();
const { resources, landmarks } = generateSkyWorld(voxelWorld);

const sky = new SkyEnvironment(scene, landmarks);
const worldRenderer = new WorldRenderer(scene, voxelWorld, resources, landmarks);
const residents = new ResidentManager(scene, worldRenderer);
const building = new BuildingSystem(scene, voxelWorld, state, worldRenderer, audio);
const farming = new FarmingSystem(scene, voxelWorld, state, worldRenderer, audio);
const rig = new PlayerRig(renderer, scene, camera, voxelWorld, state, audio);
rig.attachTextures(worldRenderer.textures, worldRenderer.roundedBoxGeo);

// Restore saved world if present
const hadSave = state.loadFromStorage(voxelWorld, farming);
sky.setTimeOfDay(state.settings.timeOfDay, true);
worldRenderer.syncVoxels(true);

let currentIslandId = 'village';
let saveDebounce = null;
let orbitAngle = 0.55;
let lastTime = performance.now();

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
  state.recordIslandVisited(isl.id);
  hud.setIslandName(isl.name);
  hud.toast(`☁️ 「${isl.name}」へやってきました！`);
}

function cycleTimeOfDay() {
  const order = ['day', 'sunset', 'night'];
  const idx = (order.indexOf(state.settings.timeOfDay) + 1) % order.length;
  const next = order[idx];
  state.updateSetting('timeOfDay', next);
  sky.setTimeOfDay(next);
  const label = next === 'day' ? '☀️ 明るい昼' : next === 'sunset' ? '🌅 ゆめいろ夕方' : '🌙 星の夜';
  hud.toast(`空のじかんを「${label}」にしました`);
}

function takePhotoSnapshot() {
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `mofumofu-island-${Date.now()}.png`;
  a.click();
  audio.playCraft();
  hud.toast('📸 記念写真を保存しました！');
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
  hud.toast('📤 空島ファイルを書き出しました！');
}

// === 3. VR 3D Wrist Menu & Desktop HUD ===
const wristMenu = new VRWristMenu(state, audio, {
  onUndo: () => {
    if (building.undo()) hud.toast('↶ 直前の操作を取り消しました');
  },
  onTeleportIsland: warpToIsland,
  onToggleTime: cycleTimeOfDay,
  onSave: () => {
    state.saveToStorage(voxelWorld, farming);
    hud.toast('💾 空島を保存しました！');
  },
});
scene.add(wristMenu.group);

const hud = new HudUI(state, audio, {
  onMenuToggle: (open) => {
    if (!open && rig.playing && !rig.inXR) {
      // Allow clicking canvas again cleanly
    }
  },
  onTeleportIsland: warpToIsland,
  onSetTime: (mode) => sky.setTimeOfDay(mode),
  onSave: () => {
    state.saveToStorage(voxelWorld, farming);
    hud.toast('💾 空島を保存しました！');
  },
  onPhoto: takePhotoSnapshot,
  onExportIsland: exportIslandFile,
  onImportIsland: (data) => {
    if (state.applySnapshot(data, voxelWorld, farming)) {
      sky.setTimeOfDay(state.settings.timeOfDay);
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
    hud.toast('🔄 島を最初の状態にもどしました');
  },
});

state.onChange((ev, payload) => {
  rig.updateHeldVisual(state.getSelectedItemId());
  if (wristMenu.visible) wristMenu.redraw();
  if (ev === 'questComplete' && payload) {
    audio.playQuestComplete();
    hud.toast(`🎉 クエスト達成！「${payload.title}」ごほうび：${payload.rewardText}`, 4800);
    scheduleSave();
  }
  if (ev === 'inventory' || ev === 'undoStack') scheduleSave();
});

// === 4. Unified Primary Action (Talk/Pat -> Gather -> Farm -> Workbench -> Dye -> Place) ===
function performPrimaryAction(fromVRController = null) {
  audio.unlock();
  rig.triggerHandSwing();
  const { origin, dir } = rig.getAimRay();
  const selItem = state.getSelectedItem();

  // 1. VR Wrist Menu click takes top priority when open
  if (rig.inXR && wristMenu.visible) {
    const hitUi = wristMenu.raycast(origin, dir);
    if (hitUi && hitUi.zone) {
      wristMenu.click(hitUi.zone);
      rig.pulseHaptic(fromVRController, 0.28, 25);
      return;
    }
  }

  // 2. Talk / Pat Resident
  const resHit = residents.raycast(origin, dir, 7.0);
  if (resHit) {
    const r = resHit.resident;
    let customLine = null;
    if (r.data.id === 'mokku') {
      const done1 = state.advanceQuest('q1_meet', 1);
      if (done1) {
        customLine = 'あいさつありがとう！木材と綿をあげたから、ブロックを作って左のエリアにおうちを建ててみてね！';
      } else if (state.quests.q3_house?.done) {
        customLine = 'わぁ、すてきなおうちだね！橋の板を渡したから、東の「花の草原」にも行ってみて！';
      }
    } else if (r.data.id === 'fuwari') {
      customLine = state.quests.q5_farm?.done
        ? 'とっても上手に育てたね♪ 色かえブラシでブロックの色も楽しんでね！'
        : null;
    }
    const info = residents.interact(r, customLine);
    state.addFriendship(r.data.id, 1);
    audio.playChirp(r.data.species);
    rig.pulseHaptic(fromVRController, 0.25, 30);
    hud.toast(`💬 ${info.name}: 「${info.line}」`, 4600);
    return;
  }

  // 3. Gather Resource Node (tree / cotton / flower / stone / crystal / star_crystal)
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
      node.cooldown = 18; // gently regrows so island stays lush!
      const gained = [];
      for (const [k, amt] of Object.entries(node.drops)) {
        state.addItem(k, amt);
        gained.push(`${ITEMS[k]?.icon || ''}${ITEMS[k]?.name || k}×${amt}`);
        if (k === 'crystal') state.recordCrystalMined(amt);
        if (k === 'star_shard') state.advanceQuest('q7_star', 1);
      }
      hud.toast(`✨ ${gained.join('・')} を手に入れました！`);
      scheduleSave();
    }
    return;
  }

  // 4. Voxel Block Raycast
  const hit = voxelWorld.raycast(origin, dir, MAX_REACH);
  if (!hit) return;

  // 4a. Mature Crop Harvest (any tool/hand) or Farm Plant/Water
  const crop = farming.getCropAt(hit.x, hit.y, hit.z);
  if (crop && crop.stage >= 2) {
    const h = farming.harvest(hit.x, hit.y, hit.z);
    if (h.ok) {
      rig.pulseHaptic(fromVRController, 0.35, 35);
      hud.toast(h.kind === 'flower' ? '🌸 お花×2・畑の種×2 を収穫しました！' : '🥕 にんじん×2・畑の種×2 を収穫しました！');
      scheduleSave();
    }
    return;
  }
  if (selItem.id === 'seed' && hit.block.id === 'farm_soil') {
    const p = farming.plant(hit.x, hit.y, hit.z);
    if (p.ok) {
      rig.pulseHaptic(fromVRController, 0.25, 25);
      hud.toast('🌱 畑に種を植えました！ジョウロで水をあげよう');
      scheduleSave();
    } else if (p.reason === 'no_seed') {
      hud.toast('畑の種がたりません（花を摘むかクラフトしよう）');
    }
    return;
  }
  if (selItem.id === 'watering_can' && crop) {
    const w = farming.water(hit.x, hit.y, hit.z);
    if (w.ok) {
      rig.pulseHaptic(fromVRController, 0.2, 25);
      hud.toast(w.stage >= 2 ? '✨ 作物がぐんぐん育って収穫できるよ！' : '💧 水をあげました！すくすく育っています');
      scheduleSave();
    }
    return;
  }

  // 4b. Workbench opens Crafting screen directly!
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

  // 4c. Dye Brush recolors blocks/furniture
  if (selItem.id === 'dye_brush') {
    const d = building.dyeAt(hit);
    if (d.ok) {
      rig.pulseHaptic(fromVRController, 0.3, 30);
      hud.toast(`🖌️ 「${d.dye.name}」色に塗り替えました！`);
      scheduleSave();
    } else {
      hud.toast('このブロックは色かえできません（綿ブロック・屋根・家具に使えます）');
    }
    return;
  }

  // 4d. Place Block / Furniture
  if (PLACEABLE_KINDS.has(selItem.kind)) {
    const placed = building.placeAt(hit, rig.getPlayerWorldPos(), dir);
    if (placed.ok) {
      rig.pulseHaptic(fromVRController, 0.32, 28);
      scheduleSave();
    } else if (placed.reason === 'no_stock') {
      hud.toast(`${selItem.name} がたりません。クラフトで作るか自由建築をONにしよう！`);
    }
  }
}

// === 5. Landing Title Screen & WebXR Session Controls ===
const titleEl = document.getElementById('title');
const hudEl = document.getElementById('hud');
const btnVR = document.getElementById('btn-vr');
const btnVRSub = document.getElementById('btn-vr-sub');
const btnPC = document.getElementById('btn-pc');
const touchEl = document.getElementById('touch-controls');

function enterPlayMode() {
  audio.unlock();
  rig.playing = true;
  titleEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  document.body.classList.add('playing');
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    touchEl?.classList.remove('hidden');
  }
  hud.toast(hadSave ? '☁️ 前回の空島を読み込みました！おかえりなさい♪' : '☁️ もふもふクラフトVRへようこそ！まずはくまのモックに話しかけてみよう♪', 4800);
}

btnPC?.addEventListener('click', () => {
  enterPlayMode();
  if (!('ontouchstart' in window)) {
    renderer.domElement.requestPointerLock?.();
  }
});

// Check WebXR VR support (Meta Quest 3/3S & WebXR browsers)
if (navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
    if (supported) {
      btnVR.disabled = false;
      btnVRSub.textContent = 'Meta Quest 3 / 3S 対応';
    } else {
      btnVR.disabled = true;
      btnVRSub.textContent = 'この端末ではVR未検出（PCで遊べます）';
    }
  }).catch(() => {
    btnVR.disabled = true;
    btnVRSub.textContent = 'VR未対応ブラウザ';
  });
} else {
  btnVR.disabled = true;
  btnVRSub.textContent = 'VR未対応ブラウザ（PCで遊べます）';
}

btnVR?.addEventListener('click', async () => {
  if (!navigator.xr) return;
  try {
    audio.unlock();
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    session.addEventListener('end', () => {
      wristMenu.toggle(false);
    });
    await renderer.xr.setSession(session);
    enterPlayMode();
  } catch (err) {
    hud.toast(`VRを開始できませんでした: ${err.message}`);
  }
});

// === 6. Desktop Keyboard, Mouse & Touch Input Wiring ===
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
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

window.addEventListener('mouseup', (e) => {
  if (e.button === 2) rig.mouseSecondaryHeld = false;
});

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousemove', (e) => {
  if (!rig.playing || rig.inXR || hud.menuOpen) return;
  if (rig.pointerLocked) {
    rig.addLookDelta(e.movementX, e.movementY);
  }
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
    if (n >= 1 && n <= 9) {
      state.selectHotbar(n - 1);
      audio.playUiClick();
    }
  } else if (e.code === 'KeyR') {
    state.rotate90();
    audio.playUiClick();
    hud.toast(`↻ 向きを ${state.rotation * 90}° に回転しました`);
  } else if (e.code === 'KeyL') {
    const on = state.toggleLineMode();
    audio.playUiClick();
    hud.toast(on ? '📏 連続配置モード ON（橋や壁をまとめて置けます！）' : '📏 連続配置モード OFF（1マスずつ配置）');
  } else if (e.code === 'KeyC') {
    const dye = state.cycleDye();
    audio.playUiClick();
    hud.toast(`🖌️ 色かえカラー: 「${dye.name}」`);
  } else if (e.code === 'KeyZ') {
    if (building.undo()) hud.toast('↶ 直前の操作を取り消しました');
  } else if (e.code === 'KeyT') {
    cycleTimeOfDay();
  } else if (e.code === 'KeyP') {
    takePhotoSnapshot();
  }
});

window.addEventListener('keyup', (e) => rig.keys.delete(e.code));

// Touch controls (mobile/tablet support)
(() => {
  const stick = document.getElementById('touch-stick');
  const knob = stick?.querySelector('i');
  let stickId = null;
  let lookId = null;
  let lookLastX = 0;
  let lookLastY = 0;

  stick?.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
  });
  stick?.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = Math.max(-44, Math.min(44, e.clientX - cx));
    const dy = Math.max(-44, Math.min(44, e.clientY - cy));
    rig.touchMove.x = dx / 44;
    rig.touchMove.y = -dy / 44;
    if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const endStick = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    rig.touchMove.x = 0;
    rig.touchMove.y = 0;
    if (knob) knob.style.transform = '';
  };
  stick?.addEventListener('pointerup', endStick);
  stick?.addEventListener('pointercancel', endStick);

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !rig.playing || hud.menuOpen) return;
    lookId = e.pointerId;
    lookLastX = e.clientX;
    lookLastY = e.clientY;
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    rig.addLookDelta((e.clientX - lookLastX) * 1.6, (e.clientY - lookLastY) * 1.6);
    lookLastX = e.clientX;
    lookLastY = e.clientY;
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
    hud.setIslandName(nearest.name);
    state.recordIslandVisited(nearest.id);
    hud.toast(`☁️ 「${nearest.name}」に到着しました！`);
  }
}

// === 8. Main Animation Loop (works seamlessly for both XR & Desktop) ===
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Scenic orbit camera while on Title screen
  if (!rig.playing && !renderer.xr.isPresenting) {
    orbitAngle += dt * 0.14;
    const r = 19;
    rig.root.position.set(Math.cos(orbitAngle) * r, 7.5, Math.sin(orbitAngle) * r - 2);
    rig.headPivot.rotation.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
    camera.lookAt(0, 2.2, -1);
  } else {
    rig.update(dt, {
      onToggleWristMenu: () => wristMenu.toggle(),
      onToast: (msg) => hud.toast(msg),
    });

    const pPos = rig.getPlayerWorldPos();
    detectCurrentIsland(pPos);

    const { origin, dir } = rig.getAimRay();

    // VR Wrist Menu anchor & hover + VR controller actions
    if (rig.inXR) {
      const dom = rig.getDominantController();
      const off = rig.getOffController();
      const offPos = new THREE.Vector3();
      off.ctrl.getWorldPosition(offPos);
      wristMenu.followWrist(offPos, rig.getHeadWorldPos());
      if (wristMenu.visible) wristMenu.raycast(origin, dir);

      if (dom.triggerDown) performPrimaryAction(dom);
    }

    // Raycast for ghost preview, hold-to-remove, and gentle contextual prompt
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
      hud.toast(`📦 ${ITEMS[rem.removed.id]?.name || 'ブロック'} を手元に戻しました`, 1800);
      scheduleSave();
    }

    // Contextual non-intrusive hint below crosshair (Desktop)
    if (!rig.inXR && !hud.menuOpen) {
      if (resHit) {
        hud.setContextHint(`💬 左クリック: ${resHit.resident.data.name}（${resHit.resident.data.role}）と話す・なでる`);
      } else if (nodeHit) {
        const lbl = nodeHit.resource.kind === 'tree' ? '木を切る' : nodeHit.resource.kind === 'crystal' || nodeHit.resource.kind === 'star_crystal' ? '水晶を採掘' : '素材を採集';
        hud.setContextHint(`✨ 左クリック: ${lbl}`);
      } else if (hit) {
        const crop = farming.getCropAt(hit.x, hit.y, hit.z);
        const sel = state.getSelectedItem();
        if (crop && crop.stage >= 2) hud.setContextHint('🥕 左クリック: 作物を収穫する');
        else if (sel.id === 'seed' && hit.block.id === 'farm_soil') hud.setContextHint('🌱 左クリック: 種を植える');
        else if (sel.id === 'watering_can' && crop) hud.setContextHint('💧 左クリック: 水をあげる');
        else if (hit.block.id === 'workbench' && !PLACEABLE_KINDS.has(sel.kind)) hud.setContextHint('🔨 左クリック: 作業台でクラフト');
        else if (sel.id === 'dye_brush') hud.setContextHint(`🖌️ 左クリック: 「${state.getCurrentDye().name}」色に塗り替え`);
        else if (PLACEABLE_KINDS.has(sel.kind)) hud.setContextHint(`🧱 左クリック: ${sel.name}を置く / 右長押し: 取り外す`);
        else hud.setContextHint('右長押し: ブロックを取り外す');
      } else {
        hud.setContextHint('');
      }
    }
  }

  sky.update(dt, rig.playing ? rig.getPlayerWorldPos() : new THREE.Vector3(0, 1, 0));
  farming.update(dt);
  worldRenderer.update(dt);
  residents.update(dt, rig.getPlayerWorldPos());

  renderer.render(scene, camera);
});

// Optional ?shot=title|village|bridge|star|sunset static-frame verification mode (pauses loop after warm-up frames)
const shotMode = new URLSearchParams(window.location.search).get('shot');
if (shotMode) {
  if (shotMode === 'title') {
    orbitAngle = 0.85;
  } else {
    rig.playing = true;
    titleEl.classList.add('hidden');
    hudEl.classList.remove('hidden');
    if (shotMode === 'village') {
      rig.root.position.set(1.4, 1.0, 4.9);
      rig.yaw = 0.08;
      rig.pitch = -0.14;
      state.selectHotbar(1); // pink_plush two-tone!
    } else if (shotMode === 'bridge') {
      rig.root.position.set(10.2, 1.0, -1.3);
      rig.yaw = -Math.PI / 2;
      rig.pitch = -0.22;
      state.selectHotbar(6); // bridge_plank
    } else if (shotMode === 'star') {
      rig.root.position.set(8.5, 5.0, -19.5);
      rig.yaw = 0.0;
      rig.pitch = 0.08;
      sky.setTimeOfDay('night', true);
      hud.setIslandName('星の空島');
    } else if (shotMode === 'panorama') {
      // Clean HUD-free panorama of the floating sky world for preview screenshot!
      hudEl.classList.add('hidden');
      rig.playing = false;
      orbitAngle = 0.72;
    }
  }
  let framesLeft = 4;
  renderer.setAnimationLoop((now) => {
    const dt = 0.016;
    if (!rig.playing) {
      const r = 17.5;
      rig.root.position.set(Math.cos(orbitAngle) * r, 7.2, Math.sin(orbitAngle) * r + 1.5);
      rig.headPivot.rotation.set(0, 0, 0);
      camera.rotation.set(0, 0, 0);
      camera.lookAt(0.5, 2.0, -1.5);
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
    renderer.render(scene, camera);
    framesLeft -= 1;
    if (framesLeft <= 0) renderer.setAnimationLoop(null);
  });
}

// Expose clean debug hook for automated browser inspection & verification
window.__MOFUMOFU__ = { state, voxelWorld, building, farming, sky, rig, residents, warpToIsland };

// === 9. Offline PWA Service Worker Registration (active in published builds) ===
if ('serviceWorker' in navigator && window.MOFUMOFU_BUILD) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const badge = document.getElementById('offline-status');
    if (badge) badge.textContent = 'オフライン対応済み ✓';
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
