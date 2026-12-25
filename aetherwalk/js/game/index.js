// js/game/index.js — createGame(ctx) (§10.10, OPUS-B): vitals, inventory, save, stats, quest, enemies, boss,
// towers, shrines, seeds, pickups, checkpoints and the autoplay bot.
import { createVitals } from './vitals.js';
import { createInventory } from './inventory.js';
import { createSaver } from './save.js';
import { createStats } from './stats.js';
import { createQuest } from './quest.js';
import { createEnemies } from './enemies.js';
import { createBoss } from './boss.js';
import { createPickups } from './pickups.js';
import { createCheckpoints } from './checkpoints.js';
import { createTowers } from './towers.js';
import { createProps } from './props.js';
import { createShrines } from './shrines.js';
import { createSeeds } from './seeds.js';
import { createBot } from './bot.js';
import { createSafeZones } from './safezones.js';
import { createEncounters } from './encounters.js';
import { createDrill } from './drill.js';
import { createNpcs } from './npcs.js';
import { createMemories } from './memories.js';
import { createPrologue } from './prologue.js';
import { createCine } from './cine.js';
import { createStory } from './story.js';
import { createKing } from './king.js';
import { createMina } from './mina.js';
import { createInteriors } from './interiors.js';
import { createMagic } from './magic.js';
import { createGuild } from './guild.js';
import { createShop } from './shop.js';
import { ITEM_INFO, ITEM_HINTS, SLOT_NAMES } from './itemInfo.js';
import { emit, toast, setPropState, propsOf, playerPos, todayKey } from './util.js';
import * as THREE from 'three';

const AUTOSAVE = 30;

export async function createGame(ctx) {
  const G = { checkpoint: 'start', ready: false };
  const autoplay = !!(ctx.flags && ctx.flags.autoplay);
  G.saver = createSaver(ctx);
  if (autoplay) G.saver.enabled = false;      // the demo never touches a real save
  G.inventory = createInventory(ctx, G);
  G.quest = createQuest(ctx, G);
  G.vitals = createVitals(ctx, G);
  G.stats = createStats(ctx, G);
  G.enemies = createEnemies(ctx, G);
  G.boss = createBoss(ctx, G);
  G.pickups = createPickups(ctx, G);
  G.checkpoints = createCheckpoints(ctx, G);
  G.towers = createTowers(ctx, G);
  G.props = createProps(ctx, G);
  G.shrines = createShrines(ctx, G);
  G.seeds = createSeeds(ctx, G);
  G.bot = createBot(ctx, G);
  G.safe = createSafeZones(ctx, G);           // fire & town safe zones (zero monsters in towns!)
  G.encounters = createEncounters(ctx, G);    // the first fight + the encounter director
  G.drill = createDrill(ctx, G);              // Gando's shield drill
  G.memories = createMemories(ctx, G);        // 3D Spatial Memory Flashbacks
  G.cine = createCine(ctx, G);                // 物語の場面（導入・記憶・塔・結末）
  G.prologue = createPrologue(ctx, G);        // 導入
  G.story = createStory(ctx, G);              // 塔・桟橋・影の王・結末の場面を流す係
  G.king = createKing(ctx, G);                // 影の王との一騎打ち
  G.mina = createMina(ctx, G);                // いつもとなりにいるミナ（ひとこと・風の力）
  G.interiors = createInteriors(ctx, G);      // Enterable 3D Building Interiors (Guild, Shop, Forge, Inn)
  G.npcs = createNpcs(ctx, G);                // Townsfolk, Guild Master & Shopkeeper
  G.magic = createMagic(ctx, G);              // 4-Spell Action Magic + Web Speech Voice Casting
  G.guild = createGuild(ctx, G);              // Adventurers' Guild Quest Board
  G.shop = createShop(ctx, G);                // Town Item & Gear Shop
  G.itemInfo = (id) => G.inventory.def(id) || ITEM_INFO[id] || null;
  /** [jp, en] one-line usage hint, or null */
  G.itemHint = (id) => ITEM_HINTS[id] || null;
  /** how many times the hand label has taught this item (saved in quest.flags.hints) */
  G.hintSeen = (id, bump = false) => {
    const f = G.quest.flags;
    const h = f.hints || (f.hints = {});
    if (bump) h[id] = (h[id] || 0) + 1;
    return h[id] || 0;
  };

  const _p = new THREE.Vector3();
  let saveT = AUTOSAVE, saveSoon = -1, deathT = 0;
  const deaths = [];          // recent death spots (for the blessing, §5.6)
  let errOnce = new Set();

  // ── gear that comes home (8 s after a drop, or 25 m away): say where it went ──
  // (playtest: a dropped sword looked like it vanished)
  ctx.events?.on?.('item:return', (e) => {
    if (!e || !e.itemId || G.isStub) return;
    const def = G.itemInfo(e.itemId);
    const slot = Object.keys(G.inventory.slots).find((k) => G.inventory.slots[k] === e.itemId);
    const where = slot ? (SLOT_NAMES[slot] || {}).name : null;
    const name = (def && def.name) || '持ちもの';
    const reach = slot === 'backR' || slot === 'backL' ? '肩ごしに手をのばしてグリップで抜こう' : 'その場所に手をのばしてグリップで取り出そう';
    if (where) toast(ctx, `${name}は${where}のホルスターに戻った`, reach, 'item', 4500, 'return');
    else toast(ctx, `${name}は持ちものに戻った`, '手首メニューの「持ちもの」から出せる', 'item', 4500, 'return');
  });
  // the first time a weapon stays in the hand after letting go of the grip, say how to put it away
  let stickTold = false;
  ctx.events?.on?.('item:stick', () => {
    if (stickTold || G.isStub) return;
    stickTold = true;
    toast(ctx, '武器はグリップを離しても手に残る', 'しまうときはホルスターでにぎって離す・捨てる/投げるはにぎり直して離す', 'item', 6000, 'stick');
  });

  // ── food & drink (items emits item:consume; we apply defs.food) ──
  G.eat = function (itemId, how = 'eat') {
    const def = G.itemInfo(itemId);
    const v = G.vitals;
    if (itemId === 'flask' || how === 'drink') {
      v.heal(2);
      emit(ctx, 'player:refresh', { itemId, how });
      return;
    }
    const f = def && def.food;
    if (!f) return;
    const hp = f.hp === 'full' || f.hp >= 99 ? 'full' : (+f.hp || 0);
    if (hp) v.heal(hp);
    const st = f.stamina === 'full' || f.stamina >= 999 || f.stamina === Infinity ? 'full' : (+f.stamina || 0);
    if (st) v.addStamina(st);
    const buff = f.buff;
    if (itemId === 'frostberry' || (buff && String(buff.kind || buff).includes('frost')) || (buff && String(buff).includes('noDrain'))) {
      v.frostT = Math.max(v.frostT, +(f.buffTime || (buff && buff.time) || 60));
      toast(ctx, '霜いちご — 60 秒、追い風が減らない', 'TAILWIND HOLDS', 'item', 2500);
    }
  };
  ctx.events?.on?.('item:consume', (e) => { if (e && e.itemId) G.eat(e.itemId, e.how); });

  // a burstfruit also hurts you a little when you stand in it: at most 4 (§4.1). items already hit the targets.
  const _bp = new THREE.Vector3(), _bd = new THREE.Vector3();
  ctx.events?.on?.('explosion', (e) => {
    const pl = ctx.player;
    if (!e || !e.pos || !pl || !pl.pos || G.vitals.dead) return;
    _bp.copy((pl.body && pl.body.chestPos) || pl.pos);
    const R = e.radius || 4;
    const d = _bp.distanceTo(e.pos);
    if (d >= R) return;
    const dmg = Math.max(1, Math.round(4 * (1 - d / R)));
    _bd.subVectors(_bp, e.pos).setY(0);
    if (_bd.lengthSq() < 1e-6) _bd.set(0, 0, 1);
    G.vitals.damage(dmg, { source: 'world', type: 'blast', dir: _bd.normalize(), enemyId: null, knock: 2.5 });
  });

  // ── falling back to the wind (§5.6): nothing is lost ──
  G.die = function (info) {
    const v = G.vitals;
    if (v.dead) return;
    v.dead = true;
    v.hp = 0;
    playerPos(ctx, _p);
    deaths.push({ x: _p.x, z: _p.z });
    while (deaths.length > 3) deaths.shift();
    emit(ctx, 'player:death', {});
    try { ctx.player && ctx.player.setEnabled && ctx.player.setEnabled(false); } catch (e) { /* ignore */ }
    try { ctx.input && ctx.input.virtual && ctx.input.virtual.setCadence(0); } catch (e) { /* ignore */ }
    deathT = 2.0;
  };
  function respawn() {
    const id = G.checkpoint;
    const sp = G.checkpoints.spawnFor(id);
    try { ctx.player && ctx.player.teleport && ctx.player.teleport(sp.x, sp.z, sp.yaw || 0); } catch (e) { /* ignore */ }
    G.vitals.reviveFull();
    G.enemies.resetNear();
    try { ctx.player && ctx.player.setEnabled && ctx.player.setEnabled(true); } catch (e) { /* ignore */ }
    // three falls in a row at the same place → the tailwind's blessing (half damage for 60 s)
    if (deaths.length >= 3) {
      const a = deaths[0];
      if (deaths.every((d) => Math.hypot(d.x - a.x, d.z - a.z) < 40)) {
        G.vitals.blessT = 60;
        deaths.length = 0;
        toast(ctx, '追い風の加護 — 60 秒のあいだ受けるダメージが半分', "TAILWIND'S BLESSING", 'quest', 5000);
      }
    }
    emit(ctx, 'player:respawn', { checkpoint: id, x: sp.x, z: sp.z });
  }

  // ── save / load ──
  G.serialize = function () {
    const pl = ctx.player;
    const pos = pl && pl.pos ? pl.pos : null;
    return {
      v: 1, seed: (ctx.flags && ctx.flags.seed) || 7, savedAt: Date.now(),
      time: ctx.world && Number.isFinite(ctx.world.time) ? ctx.world.time : 7,
      pos: pos ? { x: +pos.x.toFixed(2), z: +pos.z.toFixed(2), yaw: +(((pl.yaw || 0) * 180 / Math.PI + 360) % 360).toFixed(1) } : { x: 0, z: 540, yaw: 0 },
      checkpoint: G.checkpoint,
      hp: G.vitals.dead ? G.vitals.maxHp : G.vitals.hp, maxHp: G.vitals.maxHp,
      mp: Math.round(G.vitals.mp), maxMp: G.vitals.maxMp,
      level: G.vitals.level, exp: G.vitals.exp, gold: G.vitals.gold,
      upgrades: { ...G.vitals.upgrades },
      stamina: Math.round(G.vitals.stamina), maxStamina: G.vitals.maxStamina,
      abilities: { glide: !!(pl && pl.abilities && pl.abilities.glide) || !!G.quest.flags.glide },
      inventory: G.inventory.serialize(),
      quest: G.quest.serialize(),
      stats: G.stats.serialize(),
      guild: G.guild.serialize(),
    };
  };
  G.save = function () {
    if (!G.saver.enabled || !G.ready) return false;
    const ok = G.saver.write(G.serialize());
    if (ok) emit(ctx, 'save', {});
    saveT = AUTOSAVE;
    return ok;
  };
  G.requestSave = function (soon) { if (soon) saveSoon = 0.3; };
  G.load = function () {
    const d = G.saver.read();
    if (!d) return false;
    try { apply(d); return true; } catch (e) { report('game.load', e); return false; }
  };
  function apply(d) {
    G.inventory.restore(d.inventory);
    G.quest.restore(d.quest);
    G.stats.restore(d.stats);
    if (d.guild && G.guild) G.guild.deserialize(d.guild);
    G.checkpoint = d.checkpoint || 'start';
    G.checkpoints.current = G.checkpoint;
    // world state the quest remembers
    const props = G.quest.props || {};
    G.checkpoints.restoreFrom(props);
    G.props.restoreFrom(props);
    for (const r of Object.keys(G.quest.towers)) if (G.quest.towers[r]) G.towers.awaken(r, true);
    for (const t of G.towers.towers) if (props[t.id] && props[t.id].awake) G.towers.awaken(t.id, true);
    G.seeds.markFound(G.quest.seeds);
    for (const c of G.pickups.chests) if (G.quest.chests.includes(c.id)) setPropState(c.prop, c.pedestal && c.prop && c.prop.kind === 'pedestal' ? 'taken' : 'open', true);
    for (const sh of G.shrines.shrines) if (G.quest.shrines[sh.id] && G.quest.shrines[sh.id].done) setPropState(sh.prop, 'mode', 'done');
    if (G.quest.flags.gather) G.pickups.restoreGather(G.quest.flags.gather);
    if (G.quest.stage >= 4) G.props.setBridge(true);
    // vitals & RPG level/gold/upgrades
    if (Number.isFinite(d.level) && d.level >= 1) G.vitals.level = Math.min(20, Math.floor(d.level));
    if (Number.isFinite(d.exp) && d.exp >= 0) G.vitals.exp = Math.floor(d.exp);
    if (Number.isFinite(d.gold) && d.gold >= 0) G.vitals.gold = Math.floor(d.gold);
    if (d.upgrades && typeof d.upgrades === 'object') Object.assign(G.vitals.upgrades, d.upgrades);
    G.vitals.refreshCaps();
    G.vitals.maxHp = Math.max(G.vitals.maxHp, d.maxHp | 0);
    G.vitals.hp = Math.max(1, Math.min(G.vitals.maxHp, Number.isFinite(d.hp) ? d.hp : G.vitals.maxHp));
    G.vitals.mp = Math.max(0, Math.min(G.vitals.maxMp, Number.isFinite(d.mp) ? d.mp : G.vitals.maxMp));
    G.vitals.stamina = Math.max(0, Math.min(G.vitals.maxStamina, +d.stamina || 0));
    const pl = ctx.player;
    if (pl && pl.abilities) pl.abilities.glide = true;
    ensureStarterKit(false);
    const params = ctx.params;
    if (ctx.world && typeof ctx.world.setTimeOfDay === 'function' && Number.isFinite(d.time) && !(params && params.has('t'))) ctx.world.setTimeOfDay(d.time);
    if (pl && typeof pl.teleport === 'function' && d.pos && Number.isFinite(d.pos.x) && !(params && params.has('pos'))) pl.teleport(d.pos.x, d.pos.z, d.pos.yaw || 0);
  }
  G.reset = function () {
    G.saver.clear();
    G.loaded = false;                     // はじめての旅にもどる（導入の場面から始まる）
    // put the world's mechanisms back the way they were
    for (const l of G.checkpoints.lights) { if (l.lit) { setPropState(l.prop, 'lit', false); try { l.zone && ctx.zones.remove(l.zone); l.cook && ctx.zones.remove(l.cook); } catch (e) { /* ignore */ } l.zone = l.cook = null; l.lit = false; } }
    for (const b of G.checkpoints.braziers) G.checkpoints.douseBrazier(b);
    G.checkpoints.lightFree();
    for (const t of G.towers.towers) { t.awake = false; t.lift = 0; setPropState(t.prop, 'awake', false); }
    for (const c of G.pickups.chests) setPropState(c.prop, c.pedestal && c.prop && c.prop.kind === 'pedestal' ? 'taken' : 'open', false);
    for (const kind of ['crackrock', 'thornvine', 'iceblock', 'sleepbell', 'pinwheel', 'lightbridge', 'pedestal', 'shrine']) {
      for (const p of propsOf(ctx, kind)) {
        const key = { crackrock: 'broken', thornvine: 'burnt', iceblock: 'melted', sleepbell: 'rung', pinwheel: 'bloomed', lightbridge: 'on', pedestal: 'taken', shrine: 'mode' }[kind];
        setPropState(p, key, kind === 'shrine' ? 'idle' : false);
      }
    }
    if (G.shrines.active) G.shrines.cancel();
    if (G.memories && G.memories.active) G.memories.stop(false);
    G.boss.despawn(); G.king.stop();
    G.boss.defeated = false;
    G.enemies.clear();
    G.enemies.killedForever = {};
    G.inventory.clear();
    G.quest.restore(null);
    G.quest.tut = { walk: 0, run: 0, branch: false, apple: false, dummy: false };
    G.stats.restore(null);
    G.guild.deserialize({ kills: 0, heavy: 0, magic: 0, claimed: {} });
    for (const s of G.seeds.seeds) s.found = false;
    G.props.load();
    G.enemies.loadGroups();
    newGame();
    G.vitals.dead = false;
    G.vitals.level = 1; G.vitals.exp = 0; G.vitals.gold = 60;
    G.vitals.upgrades = { weapon: 0, shield: 0, ring: 0, boots: 0 };
    G.vitals.stamina = 35;
    G.vitals.refreshCaps();
    G.vitals.hp = G.vitals.maxHp;
    G.vitals.mp = G.vitals.maxMp;
    G.checkpoint = 'start'; G.checkpoints.current = 'start';
    const pl = ctx.player;
    if (pl && pl.abilities) pl.abilities.glide = true;
    const sp = ctx.world && ctx.world.spawnPoints && ctx.world.spawnPoints.player;
    if (sp && pl && pl.teleport) pl.teleport(sp.x, sp.z, sp.yaw || 0);
    G.quest.setStage(2, { silent: true });
    emit(ctx, 'quest:stage', { stage: 2, text: G.quest.stageText });
    return true;
  };
  function ensureStarterKit(equipHands = false) {
    const starter = [
      ['sword', 1], ['shield', 1], ['hookshot', 1], ['boomerang', 1], ['glider', 1],
      ['bow', 1], ['arrow', 20],
      ['torch', 1], ['flask', 1], ['windfan', 1], ['bomb', 5], ['apple', 5], ['waybell', 1],
    ];
    for (const [id, n] of starter) {
      if (!G.inventory.has(id)) G.inventory.add(id, n, { silent: true });
    }
    // Guarantee right shoulder (backR) holds Sword and left shoulder (backL) holds Shield!
    if (equipHands || !G.inventory.slots.backR || G.inventory.slots.backR === 'glider') G.inventory.setSlot('backR', 'sword');
    if (equipHands || !G.inventory.slots.backL || G.inventory.slots.backL === 'glider' || G.inventory.slots.backL === 'sword') G.inventory.setSlot('backL', 'shield');
    if (!G.inventory.slots.hipR) G.inventory.setSlot('hipR', 'hookshot');
    if (!G.inventory.slots.hipL) G.inventory.setSlot('hipL', 'boomerang');
    const pl = ctx.player;
    if (pl && pl.abilities) pl.abilities.glide = true;
    if (G.quest && G.quest.flags) G.quest.flags.glide = true;
    if (equipHands && ctx.items && !ctx.items.isStub && typeof ctx.items.equip === 'function') {
      try {
        if (!ctx.items.held?.right) ctx.items.equip('sword', 'right');
        if (!ctx.items.held?.left) ctx.items.equip('shield', 'left');
      } catch { /* ignore */ }
    }
  }
  function newGame() {
    ensureStarterKit(true);
    // Light Greenfield Town campfire & start immediately on the main open-world story!
    const camp = G.checkpoints && G.checkpoints.byId('camp_meadow');
    if (camp && !camp.lit) G.checkpoints.light(camp, true);
    G.quest.stage = 2;
    G.vitals.stamina = 40;
  }

  // ── wiring ──
  G.start = function () {
    for (const [name, fn] of [['checkpoints', () => G.checkpoints.load()], ['towers', () => G.towers.load()], ['props', () => G.props.load()],
      ['pickups', () => G.pickups.load()], ['shrines', () => G.shrines.load()], ['braziers', () => G.checkpoints.lightFree()],
      ['seeds', () => G.seeds.load()], ['enemies', () => G.enemies.loadGroups()]]) {
      try { fn(); } catch (e) { report('game.' + name + '.load', e); }
    }
    let loaded = false;
    if (!autoplay) loaded = G.load();
    if (!loaded) newGame();
    G.ready = true;
    G.vitals.refreshCaps();
    G.quest.refreshObjective();
    emit(ctx, 'quest:stage', { stage: G.quest.stage, text: G.quest.stageText });
    emit(ctx, 'vitals', {
      hp: G.vitals.hp, maxHp: G.vitals.maxHp, mp: G.vitals.mp, maxMp: G.vitals.maxMp,
      stamina: G.vitals.stamina, maxStamina: G.vitals.maxStamina, tier: G.vitals.tier,
      level: G.vitals.level, exp: G.vitals.exp, expNext: G.vitals.expNext, gold: G.vitals.gold,
    });
    G.loaded = loaded;
  };

  const order = [
    ['vitals', (dt) => G.vitals.update(dt)],
    ['stats', (dt) => G.stats.update(dt)],
    ['quest', (dt) => G.quest.update(dt)],
    ['checkpoints', (dt) => G.checkpoints.update(dt)],
    ['towers', (dt) => G.towers.update(dt)],
    ['props', (dt) => G.props.update(dt)],
    ['shrines', (dt) => G.shrines.update(dt)],
    ['seeds', (dt) => G.seeds.update(dt)],
    ['safe', (dt) => G.safe.update(dt)],
    ['encounters', (dt) => G.encounters.update(dt)],
    ['enemies', (dt) => G.enemies.update(dt)],
    ['magic', (dt) => G.magic.update(dt)],
    ['drill', (dt) => G.drill.update(dt)],
    ['memories', (dt) => G.memories.update(dt)],
    ['interiors', (dt) => G.interiors.update(dt)],
    ['npcs', (dt) => G.npcs.update(dt)],
    ['boss', (dt) => G.boss.update(dt)],
    ['pickups', (dt) => G.pickups.update(dt)],
    ['story', (dt) => G.story.update(dt)],
    ['mina', (dt) => G.mina.update(dt)],
    ['bot', (dt) => G.bot.update(dt)],
  ];
  const DURING_CINE = new Set(['npcs', 'props']);     // 場面のあいだは、敵も目的も止めておく
  G.update = function (dt) {
    const cine = G.cine && G.cine.active;
    for (const [name, fn] of order) {
      if (cine && !DURING_CINE.has(name)) continue;
      try { fn(dt); } catch (e) { report('game.' + name, e); }
    }
    if (dt > 0 && !cine) {
      // the 2 s white fade follows real time (like the body), even at a low frame rate
      const real = ctx.clock && ctx.clock.real > 0 ? Math.min(ctx.clock.real, 0.25) : 0;
      if (deathT > 0) { deathT -= Math.max(dt, real); if (deathT <= 0) respawn(); }
      if (saveSoon >= 0) { saveSoon -= dt; if (saveSoon < 0) G.save(); }
      saveT -= dt;
      if (saveT <= 0) G.save();
    }
  };

  function report(where, e) {
    const msg = `${where}: ${(e && e.message) || e}`;
    if (errOnce.has(msg)) return;
    errOnce.add(msg);
    if (ctx.report) ctx.report(msg);
    else { try { window.AW && window.AW.errors && window.AW.errors.push(msg); } catch (e2) { /* ignore */ } }
  }

  // save on pause and when the page goes away
  ctx.events?.on?.('pause', (p) => { if (p && p.paused) G.save(); });
  try {
    window.addEventListener('pagehide', () => G.save());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') G.save(); });
  } catch (e) { /* no window */ }

  // contract surface (§10.10) + helpers used by core/debug.js
  G.debug = {
    setStage: (n) => { G.quest.setStage(+n); return G.quest.stage; },
    awakenTower: (id) => G.towers.awaken(id),
    god: (b = true) => { G.vitals.god = !!b; G.vitals.invulnerable = !!b; return G.vitals.god; },
    startShrine: (id) => G.shrines.start(id),
    give: (id, n = 1) => G.inventory.add(id, n),
    today: () => ({ key: todayKey(), ...G.stats.today() }),
    /** DESIGN_V2 §5.3: the next enemy blow meets a shield push ('perfect' | 'normal' | 'late' | 'guard');
     *  attackId (optional) makes the nearest enemy choose that attack next */
    parry: (kind = 'perfect', attackId = null) => {
      if (attackId) {
        const p = ctx.player && ctx.player.pos;
        let best = null, bd = 1e9;
        for (const e of G.enemies.list) { if (e.state === 'dead' || e.ctrl || !p) continue; const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z); if (d < bd) { bd = d; best = e; } }
        const a = best && best.def.attacks.find((x) => x.id === attackId);
        if (a) best.nextAtk = a;
      }
      return G.enemies.armParry(kind);
    },
    slow: () => G.enemies.slowNow,
    drill: (on = true) => (on ? G.drill.start() : (G.drill.stop(false), false)),
    /** DESIGN_V2 §5.3: the people now — [{ id, x, z, visible, pose }] */
    npcs: () => G.npcs.list.map((n) => ({ id: n.id, x: +n.x.toFixed(2), z: +n.z.toFixed(2), visible: n.visible, pose: n.folk.pose })),
    talk: (id) => G.npcs.talk(id),
    scene: (id) => G.story.playScene(id),
    king: () => { const p = ctx.player.pos, y = ctx.input.head.yaw || 0; return G.king.start(p.x + Math.sin(y) * 5, p.z - Math.cos(y) * 5, () => emit(ctx, 'ui:title', { text: '…', sub: '' })); },
    playMemory: (id) => G.memories.play(id, { replay: true }),
    memories: () => G.memories.list.map((m) => ({ id: m.id, title: m.title, found: G.memories.isFound(m.id) })),
  };
  Object.defineProperty(G, 'checkpointId', { get: () => G.checkpoint });
  return G;
}
