// js/ui/index.js — createUI(ctx) (§10.11, OPUS-B): VR HUD (wrist band + lazy float panel), toasts and
// titles 2 m ahead, the left-wrist menu, and the PC overlay. Listens to events; others call toast/title only.
import * as THREE from 'three';
import { t } from '../core/i18n.js';
import { createHud, createToasts } from './hud.js';
import { createTutorial } from './tutorial.js';
import { createLabels } from './labels.js';
import { createCombatCues } from './combat.js';
import { createTalk } from './talk.js';
import { createCineUi } from './cineui.js';
import { createWrist } from './wrist.js';
import { createOverlay } from './overlay.js';
import { createFirstSteps } from './firststeps.js';

const REGION_NAMES = {
  meadow: ['ミドリノ草原', 'GREENFIELD PLAINS'], forest: ['キノハの森', 'WOODLEAF FOREST'], lake: ['ユラの湖', 'YURA LAKE'],
  canyon: ['アカネの渓谷', 'REDROCK CANYON'], peaks: ['シロユキの雪山', 'SNOWPEAK MOUNTAINS'], coast: ['ミナトの海辺', 'HARBOR COAST'], sea: ['海', 'THE SEA'],
};

export async function createUI(ctx) {
  const S = {
    vitals: { hp: 12, maxHp: 12, mp: 100, maxMp: 100, stamina: 0, maxStamina: 100, tier: 0, level: 1, exp: 0, expNext: 100, gold: 60 },
    cadence: 0, gait: 'idle', stepsToday: 0, kcalToday: 0, kmToday: 0, activeToday: 0,
    objective: null, objDist: null, objBearing: 0,
    trial: null, trialT: 0, boss: null, cooldown: null,
    nearMemory: null, king: null,
    toastQueue: [], titleQueue: [], currentToast: null, currentTitle: null, combo: 0, comboT: 0, counterT: 0,
    hudVisible: true, domMenu: null,
    carry: new THREE.Vector3(), bark: false,
  };
  const forceVR = !!(ctx.params && ctx.params.has && ctx.params.has('vrhud'));
  let ui = null;
  const hud = createHud(ctx, S);
  const toasts = createToasts(ctx, S);
  const _h = new THREE.Vector3();

  // white "return to the wind" fade for VR: a small inside-out sphere on the camera
  const fadeMat = new THREE.MeshBasicMaterial({ color: 0xfffbe8, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false });
  const fadeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), fadeMat);
  fadeMesh.renderOrder = 100; fadeMesh.visible = false; fadeMesh.frustumCulled = false;
  if (ctx.camera) ctx.camera.add(fadeMesh);
  let fade = 0, fadeTarget = 0, activeRun = 0, nudged = false, lastRegionT = -99, teleportT = -99, pendingRegion = null, lastTownId = null;

  // 歩いた・乗った・落ちた分は、うく板もいっしょに運ぶ（板が遅れてついてくるのは、首を回したときだけ）。
  // こうしないと、走ると板が顔の前までせまり、体力の板はうしろへ取り残される
  const _was = new THREE.Vector3(); let wasOk = false;
  function carry() {
    const p = ctx.player?.pos, r = ctx.rig?.position; if (!p || !r) return;
    if (wasOk) S.carry.set(p.x - _was.x, r.y - _was.y, p.z - _was.z); else S.carry.set(0, 0, 0);
    if (S.carry.lengthSq() > 4) S.carry.set(0, 0, 0);      // 場面や道しるべで飛んだとき
    _was.set(p.x, r.y, p.z); wasOk = true;
  }

  function toast(text, opts = {}) {
    if (!text) return;
    const t = typeof opts === 'string' ? { sub: opts } : opts;
    if (S.toastQueue.some((q) => q.text === text) || (S.currentToast && S.currentToast.text === text)) return;
    if (t.tag && t.tag !== 'tut') {
      for (let i = S.toastQueue.length - 1; i >= 0; i--) if (S.toastQueue[i].tag === t.tag) S.toastQueue.splice(i, 1);
      if (S.currentToast && S.currentToast.tag === t.tag) S.currentToast.left = Math.min(S.currentToast.left, 300);
    }
    S.toastQueue.push({ text, sub: t.sub || '', kind: t.kind || 'info', ms: t.ms || 3000, tag: t.tag || null });
    while (S.toastQueue.length > 4) S.toastQueue.shift();
  }
  function title(text, sub = '', ms = 2600, tag = null) {
    if (!text) return;
    S.titleQueue.push({ text, sub, ms: ms || 2600, tag });
    while (S.titleQueue.length > 2) S.titleQueue.shift();
  }
  function dropRegionTitles() {
    for (let i = S.titleQueue.length - 1; i >= 0; i--) if (S.titleQueue[i].tag === 'region') S.titleQueue.splice(i, 1);
    if (S.currentTitle && S.currentTitle.tag === 'region') S.currentTitle.left = Math.min(S.currentTitle.left, 1);
  }

  ui = {
    S,
    get menuOpen() { return ui.wrist.open; },
    setHudVisible(b) {
      S.hudVisible = !!b;
      document.body.classList.toggle('aw-nohud', !b);
      if (!b) { hud.hideAll(); toasts.hideAll(); ui.tutorial.hideAll(); ui.labels.hideAll(); ui.combat.hideAll(); ui.talk.hideAll(); ui.firstSteps.hideAll(); if (ui.wrist.open) ui.closeMenu(); }
    },
    toast, title,
    openMenu(page = 'bag') {
      const ok = ui.wrist.openMenu(page);
      if (ok && !isVR()) { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* ignore */ } }
      return ok;
    },
    closeMenu() { ui.wrist.closeMenu(); },
    guide() {
      const ok = ctx.game && ctx.game.quest && ctx.game.quest.guide ? ctx.game.quest.guide() : false;
      if (!ok) toast('いまは道しるべがない', { sub: 'NO DESTINATION', kind: 'info', ms: 1800 });
    },
    startCooldown() {
      ui.closeMenu();
      if (S.cooldown) return;
      S.cooldown = { left: 60 };
      toast('今日はここまで — 60 秒、ゆっくり足踏みしよう', { sub: 'COOL DOWN', kind: 'quest', ms: 4000 });
    },
    update,
  };
  ui.wrist = createWrist(ctx, S, ui);
  ui.overlay = createOverlay(ctx, S, ui);
  ui.tutorial = createTutorial(ctx, S, ui);
  ui.labels = createLabels(ctx, S, ui);
  ui.combat = createCombatCues(ctx, S, ui);
  ui.talk = createTalk(ctx, S, ui);
  ui.cine = createCineUi(ctx, S, ui);
  ui.firstSteps = createFirstSteps(ctx, S);
  ui.hud = hud;

  function isVR() { return !!(ctx.renderer && ctx.renderer.xr && ctx.renderer.xr.isPresenting) || !!(ctx.flags && ctx.flags.xr); }

  // ── events ──
  const on = (n, f) => ctx.events && ctx.events.on(n, (p) => { try { f(p || {}); } catch (e) { /* never break the emitter */ } });
  on('ui:toast', (p) => toast(p.text, p));
  on('ui:title', (p) => title(p.text, p.sub, p.ms));
  on('vitals', (p) => { Object.assign(S.vitals, p); });
  on('quest:objective', (p) => { S.objective = p && p.text ? p : null; });
  on('memory:near', (p) => { S.nearMemory = p && p.id ? p : null; });
  on('quest:stage', (p) => {
    if (p && p.stage === 0 && p.text) { toast('その場で足踏みして歩こう', { sub: 'STEP IN PLACE TO WALK', kind: 'quest', ms: 5000, tag: 'tut' }); return; }
    for (let i = S.toastQueue.length - 1; i >= 0; i--) if (S.toastQueue[i].tag === 'tut') S.toastQueue.splice(i, 1);
    if (S.currentToast && S.currentToast.tag === 'tut') S.currentToast.left = Math.min(S.currentToast.left, 200);
  });
  on('region:enter', (p) => {
    const n = REGION_NAMES[p.region];
    if (!n || p.region === 'sea') { pendingRegion = null; return; }
    const now = ctx.clock ? ctx.clock.time : 0;
    if (now - teleportT < 1.2) return;
    pendingRegion = { region: p.region, t: 0 };
  });
  on('player:teleport', () => {
    teleportT = ctx.clock ? ctx.clock.time : 0;
    pendingRegion = null;
    dropRegionTitles();
  });
  on('shrine:start', (p) => { S.trial = { id: p.id, name: trialName(p.id), label: '', k: 0 }; S.trialT = 4; });
  on('shrine:progress', (p) => {
    const name = trialName(p.id);
    const tl = Number.isFinite(p.timeLeft) ? p.timeLeft : 0;
    const isRace = String(p.id).startsWith('seed_');
    let label;
    if (isRace) label = `${p.value}/${p.goal}  ·  ${Math.ceil(tl)} 秒`;
    else if (String(p.id) === 'shrine_canyon') label = `${p.value} よけた · 残り ${tl}`;
    else if (String(p.id) === 'shrine_coast') label = `${p.value}/${p.goal} · 矢 ${tl}`;
    else if (String(p.id) === 'shrine_meadow') label = `${Math.floor(p.value)}/${p.goal} 秒 · ${Math.ceil(tl)}`;
    else label = `${Math.floor(p.value)}/${p.goal} · ${Math.ceil(tl)} 秒`;
    S.trial = { id: p.id, name, label, k: Math.max(0, Math.min(1, p.value / Math.max(1, p.goal))) };
    S.trialT = 3;
  });
  on('shrine:complete', () => { S.trial = null; });
  on('shrine:fail', () => { S.trial = null; });
  on('race:start', (p) => { S.trial = { id: p.id, name: '走り輪 RACE', label: `0/${p.rings}`, k: 0 }; S.trialT = 3; });
  on('player:damage', () => {
    ui.overlay.flash();
    try { ctx.input && ctx.input.haptic && (ctx.input.haptic('left', 0.6, 90), ctx.input.haptic('right', 0.6, 90)); } catch (e) { /* ignore */ }
  });
  on('player:death', () => {
    fadeTarget = 1;
    ui.overlay.fade(true);
    if (ui.wrist.open) ui.closeMenu();
    title('風に還る', 'RETURNING TO THE WIND', 2000);
  });
  on('player:respawn', () => { fadeTarget = 0; ui.overlay.fade(false); toast('目を覚ました — 何も失っていない', { sub: 'NOTHING IS LOST · HP 全回復', kind: 'info', ms: 3500 }); });
  on('enemy:telegraph', (p) => {
    if (isVR() || !p.pos || !ctx.player || !ctx.player.pos) return;
    const pl = ctx.player.pos;
    const dx = p.pos.x - pl.x, dz = p.pos.z - pl.z;
    if (Math.hypot(dx, dz) > 18) return;
    const look = ctx.input && ctx.input.head ? ctx.input.head.yaw : (ctx.player.yaw || 0);
    let a = Math.atan2(dx, -dz) - look;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(a) > 0.6) ui.overlay.warn(a, p.duration || 1);
  });
  let mkSteps = -1, mkActive = -1;
  on('stats:tick', () => {
    const st = ctx.game && ctx.game.stats;
    if (!st || !st.today) return;
    const d = st.today();
    const ks = Math.floor(d.steps / 1000), ka = Math.floor(d.activeSec / 600);
    if (mkSteps < 0) { mkSteps = ks; mkActive = ka; return; }
    if (ks > mkSteps) { mkSteps = ks; toast(`今日 ${(ks * 1000).toLocaleString()} 歩！`, { sub: `${ks * 1000} STEPS TODAY · ${d.distance.toFixed(2)} km`, kind: 'item', ms: 3500 }); }
    if (ka > mkActive) { mkActive = ka; toast(`アクティブ ${ka * 10} 分`, { sub: `${ka * 10} ACTIVE MINUTES TODAY`, kind: 'item', ms: 3500 }); }
  });
  on('xr:start', () => { hud.forceDraw(); ui.wrist.redraw(); });
  on('settings:change', () => { if (ui.wrist.open) ui.wrist.redraw(); });
  on('inventory:change', () => { if (ui.wrist.open) ui.wrist.redraw(); });
  on('item:pickup', (p) => {
    if (ui.wrist.open) ui.wrist.redraw();
    if (p && p.itemId && ui.overlay && ui.overlay.pushFeed) {
      const d = ctx.game?.itemInfo?.(p.itemId) || ctx.items?.defs?.[p.itemId];
      const nm = d ? d.name : p.itemId;
      ui.overlay.pushFeed(`${nm}${p.count > 1 ? ' ×' + p.count : ''}`);
    }
  });
  on('tower:awake', () => ui.wrist.redraw());
  on('map:reveal', () => ui.wrist.redraw());
  on('magic:select', () => { if (ui.wrist.open) ui.wrist.redraw(); });
  on('magic:voice', () => { if (ui.wrist.open) ui.wrist.redraw(); });
  on('guild:complete', () => { if (ui.wrist.open) ui.wrist.redraw(); });
  on('shop:buy', () => { if (ui.wrist.open) ui.wrist.redraw(); });
  on('player:levelup', () => { if (ui.wrist.open) ui.wrist.redraw(); });

  function trialName(id) {
    const sh = ctx.game && ctx.game.shrines && ctx.game.shrines.byId && ctx.game.shrines.byId(id);
    if (sh && sh.info) return sh.info.name;
    if (String(id).startsWith('seed_')) return '走り輪 RACE';
    return '試し TRIAL';
  }

  // ── per frame (real time; runs while paused) ──
  function update(dt) {
    const vr = isVR() || forceVR;
    const pl = ctx.player, game = ctx.game;
    if (pl) { S.cadence = Math.round(pl.cadence || 0); S.gait = pl.gait || 'idle'; }
    if (game && game.vitals) {
      const v = game.vitals;
      S.vitals.hp = v.hp; S.vitals.maxHp = v.maxHp;
      S.vitals.mp = v.mp ?? 100; S.vitals.maxMp = v.maxMp ?? 100;
      S.vitals.stamina = v.stamina; S.vitals.maxStamina = v.maxStamina; S.vitals.tier = v.tier;
      S.vitals.level = v.level ?? 1; S.vitals.exp = v.exp ?? 0; S.vitals.expNext = v.expNext ?? 100;
      S.vitals.gold = v.gold ?? 0;
    }
    if (game && game.stats && game.stats.today) {
      const d = game.stats.today();
      S.stepsToday = d.steps; S.kcalToday = d.kcal; S.kmToday = d.distance || 0; S.activeToday = d.activeSec;
      // a gentle nudge after 20 minutes of continuous movement (never forced)
      if (game.stats.activeNow && dt > 0) activeRun += dt; else activeRun = Math.max(0, activeRun - dt * 4);
      if (!nudged && activeRun > 20 * 60) { nudged = true; toast('20 分動き続けました — ひと休みしませんか', { sub: 'TAKE A BREATHER? 景色を眺めて休もう', kind: 'info', ms: 6000 }); }
    }
    if (game && game.quest) {
      S.objective = game.quest.objective && game.quest.objective.text ? game.quest.objective : null;
      if (game.quest.stage > 0) {
        for (let i = S.toastQueue.length - 1; i >= 0; i--) if (S.toastQueue[i].tag === 'tut') S.toastQueue.splice(i, 1);
        if (S.currentToast && S.currentToast.tag === 'tut' && S.currentToast.left > 200) S.currentToast.left = 200;
      }
    }
    if (S.objective && pl && pl.pos) {
      const dx = S.objective.x - pl.pos.x, dz = S.objective.z - pl.pos.z;
      S.objDist = Math.hypot(dx, dz);
      if (S.objDist < 4) S.objDist = null;          // you are there: no distance or arrow
      const look = ctx.input && ctx.input.head && Number.isFinite(ctx.input.head.yaw) ? ctx.input.head.yaw : (pl.yaw || 0);
      const a = Math.atan2(dx, -dz) - look;
      S.objBearing = Math.atan2(Math.sin(a), Math.cos(a));
    } else S.objDist = null;
    if (pendingRegion && pl && pl.pos) {
      pendingRegion.t += dt;
      if (pendingRegion.t >= 1.5) {
        const w = ctx.world;
        let here = pendingRegion.region;
        try { if (w && w.regionAt) here = w.regionAt(pl.pos.x, pl.pos.z); } catch (e) { /* stub */ }
        const now = ctx.clock ? ctx.clock.time : 0;
        if (here === pendingRegion.region && now - lastRegionT > 6) {
          lastRegionT = now;
          const n = REGION_NAMES[here];
          title(n[0], n[1], 2400, 'region');
        }
        pendingRegion = null;
      }
    }
    // settlement arrival banner (BotW village discovery feel)
    const towns = ctx.world && ctx.world.towns;
    if (towns && pl && pl.pos) {
      let inTown = null;
      for (const tw of towns) {
        const rr = (tw.r || 36) + 4;
        const d = Math.hypot(pl.pos.x - tw.x, pl.pos.z - tw.z);
        if (d < rr) { inTown = tw; break; }
      }
      if (inTown && inTown.id !== lastTownId) {
        lastTownId = inTown.id;
        const now = ctx.clock ? ctx.clock.time : 0;
        if (now - teleportT > 1.2) {
          title(inTown.name, inTown.en, 2800, 'town');
          try { ctx.audio?.play?.('sting:region', { gain: 0.7 }); } catch (e) { /* ignore */ }
        }
      } else if (!inTown && lastTownId) {
        const prev = towns.find((tw) => tw.id === lastTownId);
        if (!prev || Math.hypot(pl.pos.x - prev.x, pl.pos.z - prev.z) > (prev.r || 36) + 22) lastTownId = null;
      }
    }
    if (S.trial && dt > 0) { S.trialT -= dt; if (S.trialT <= 0 && !(game && game.shrines && game.shrines.active) && !(game && game.seeds && game.seeds.race)) S.trial = null; }
    const B = game && game.boss;
    S.boss = B && B.active ? (S.boss && S.boss.phase === B.phase ? Object.assign(S.boss, { k: B.gauge / B.goal }) : { phase: B.phase, k: B.gauge / B.goal }) : null;
    const Kg = game && game.king && game.king.active ? game.king.e : null;
    S.king = Kg ? { name: t(ctx, '影の王', 'The Shadow King'), sub: t(ctx, '最初の風渡りの騎士', 'The First Windwalker'), k: Kg.downed ? 0 : Kg.hp / Kg.maxHp, dark: true } : B && B.active ? { name: t(ctx, '凪の心臓', 'Heart of Stillness'), sub: B.phase === 1 ? t(ctx, `守りの石　のこり ${B.stones.filter((s) => s.alive).length}`, `Guard stones left: ${B.stones.filter((s) => s.alive).length}`) : B.phase === 3 ? t(ctx, '芯が出ている', 'Core exposed') : t(ctx, '凪の領域', 'The still field'), k: B.hp / B.maxHp } : null;
    // cool-down walk
    if (S.cooldown && dt > 0 && !ctx.paused) {
      S.cooldown.left -= dt;
      if (S.cooldown.left <= 0) {
        S.cooldown = null;
        const st = game && game.stats;
        if (st) {
          const s = st.session;
          title('おつかれさま', 'WELL WALKED', 4500);
          toast(`今回：${s.steps.toLocaleString()} 歩・${s.distance.toFixed(2)} km・${Math.round(s.kcal)} kcal（目安）・${Math.floor(s.activeSec / 60)} 分`, { sub: `最高ケイデンス ${s.bestCadence} spm · 倒した凪 ${s.kills}`, kind: 'quest', ms: 9000 });
        }
        game && game.save && game.save();
      }
    }
    S.menuOpen = ui.wrist.open;
    carry();
    hud.update(dt, vr);
    toasts.update(dt, vr);
    ui.tutorial.update(dt, vr);
    ui.labels.update(dt, vr);
    ui.combat.update(dt, vr);
    ui.talk.update(dt, vr);
    if (vr && S.cine) { hud.hideAll(); toasts.hideAll(); ui.tutorial.hideAll(); ui.labels.hideAll(); ui.combat.hideAll(); }      // 場面のあいだは、字幕の板だけ
    ui.cine.update(dt, vr);
    ui.firstSteps.update(dt, vr);
    ui.wrist.update(dt, vr);
    if (vr && ui.cine.panel.mesh.visible) hud.hideFloat();      // ひとことの板と重ねない
    ui.overlay.update(dt, isVR() || forceVR);   // ?vrhud shows what the headset shows (no PC overlay)
    // fade
    fade += (fadeTarget - fade) * Math.min(1, dt * (fadeTarget > fade ? 2.5 : 1.5));
    fadeMat.opacity = fade;
    fadeMesh.visible = vr && fade > 0.01;
  }
  return ui;
}
