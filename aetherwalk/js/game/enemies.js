// js/game/enemies.js — Nagi creatures: spawning, AI (§5.4), telegraphed attacks and the player's defenses (§5.3) (OPUS-B)
// Budget: ≤ 6 active, each ≤ 3 draw calls; shadows = 1 InstancedMesh, bolts = 1 InstancedMesh, ≤ 3 telegraph meshes visible.
import * as THREE from 'three';
import { createDeaths } from './deaths.js';
import { ENEMY_DEFS, LINE_HALF, NOTICE_DAY, NOTICE_NIGHT, LEASH, ACTIVE_R, DESPAWN_R, MAX_ACTIVE, MAX_ATTACKERS,
  BREAK_T, BREAK_T_LURKER, COUNTER_MUL, COUNTER_CAP, COUNTER_SPEED, JUST_DODGE, JUST_STAGGER, SLOW_SCALE, SLOW_T } from './enemies.data.js';
import { createModelKit, COLORS } from './enemyModels.js';
import { createTelegraphs } from './telegraph.js';
import { clamp, damp, yawTo, angDiff, heightAt, fx, flash, emit, spawnList, isNight, landmark, setting, DEG } from './util.js';

const MAX_BOLTS = 8, TELE_SLOTS = 3, MAX_SHADOWS = 10;
// option objects for effects emitted often (no per-frame allocation)
const FX_DUST3 = { count: 3, color: 0xe8b27a, speed: 1 }, FX_DUST2 = { count: 2, color: 0xe8c79a }, FX_EMBER = { count: 6 };
const FX_POOF = { count: 22 }, FX_SHARD = { count: 6, color: 0xffd76a }, FX_FLASH = { color: 0xc23bff, size: 1.2, life: 0.3 };
const DIE_T = 0.35;
const FX_RECOIL = { count: 10, color: 0xd9d4e6, speed: 1.4 };
const STRONG_SPEED = 4.5, HIT_STOP = 0.045;     // a strong swing (m/s, as items/melee) freezes the enemy ~45 ms
const FX_RING = { color: 0xd9d4e6, size: 1.0 }, FX_RING_BIG = { color: 0xd9d4e6, size: 1.6 };   // 'ring' size = radius (m)

export function createEnemies(ctx, G) {
  const kit = createModelKit(ctx);
  const root = new THREE.Group();
  root.name = 'game:enemies';
  ctx.scene && ctx.scene.add(root);
  const rng = (ctx.rng && typeof ctx.rng.fork === 'function') ? ctx.rng.fork('enemies') : { next: Math.random, range: (a, b) => a + Math.random() * (b - a) };
  const rnd = () => (typeof rng.next === 'function' ? rng.next() : Math.random());

  const list = [];                // public: [{ id, type, pos, hp, state }] (the enemy objects)
  const groups = [];
  const attackers = new Set();
  let nextId = 1, groupCheckT = 0, frame = 0;
  const pendingBlasts = [];

  // ── the counter flow (DESIGN_V2 §4): items' blockTest says perfect / guardBreak (A2, DESIGN §10.20); here: the
  //    duck and the player's recent path for 見切り, one shared gold glow (break target / "now" cue) ──
  const rt = () => performance.now() / 1000;          // real time: input windows ignore the slow moment
  const HIST = 48, hist = [];
  for (let i = 0; i < HIST; i++) hist.push({ t: -10, x: 0, z: 0 });
  let histI = 0, duckRT = -10, slowT = 0;
  const lastBlock = { result: '', perfect: false, pushAge: 99, heavy: false };
  let gold = null;
  try {
    const art = ctx.art || (ctx.world && ctx.world.art);
    if (art && typeof art.glow === 'function') { gold = art.glow({ color: 0xffd76a, size: 0.5, opacity: 0.8 }); gold.visible = false; gold.renderOrder = 12; root.add(gold); }
  } catch (e) { gold = null; }
  ctx.events?.on?.('player:duck', (p) => { if (p && p.down && rt() - duckRT > 0.6) duckRT = rt(); });

  // ── scratch (no per-frame allocation) ──
  const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _pp = new THREE.Vector3(), _head = new THREE.Vector3();
  const _from = new THREE.Vector3(), _dir = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion();
  const _s = new THREE.Vector3(), _res = { x: 0, z: 0 }, _zones = [], _up = new THREE.Vector3(0, 1, 0);

  // ── shared blob shadows (1 draw call). art.blobShadow's shader has no instancing, so the same soft
  //    disc is made as a Basic material with a radial-alpha canvas texture ──
  let shadows = null;
  try {
    const art = ctx.art || (ctx.world && ctx.world.art);
    const draw = (g) => {
      const S = 64, gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      for (let i = 0; i <= 8; i++) { const r = i / 8, a = 0.42 * Math.pow(1 - r * r, 2); gr.addColorStop(r, `rgba(5,8,20,${a.toFixed(3)})`); }
      g.clearRect(0, 0, S, S); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    };
    let tex = null;
    if (art && typeof art.canvasTexture === 'function') tex = art.canvasTexture(64, 64, draw);
    else { const cv = document.createElement('canvas'); cv.width = cv.height = 64; draw(cv.getContext('2d')); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; }
    const smat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const sgeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    shadows = new THREE.InstancedMesh(sgeo, smat, MAX_SHADOWS);
    shadows.frustumCulled = false;
    shadows.count = 0;
    shadows.renderOrder = 2;
    root.add(shadows);
  } catch (e) { shadows = null; }

  const deaths = createDeaths(ctx, root);                // 斬られて割れる・灰が光にほどける

  // ── telegraphs (#ff3b5c, the warning colour is used ONLY here): edge + fill + motion, see telegraph.js ──
  const tg = createTelegraphs(ctx, root, (x, z) => heightAt(ctx, x, z), TELE_SLOTS);

  // ── enemy bolts (wisp light balls) ──
  let boltMat = null;
  try { const art = ctx.art || (ctx.world && ctx.world.art); if (art && typeof art.basic === 'function') boltMat = art.basic({ color: COLORS.danger, transparent: true, additive: true }); } catch (e) { boltMat = null; }
  if (!boltMat) boltMat = new THREE.MeshBasicMaterial({ color: COLORS.danger, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const boltMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), boltMat, MAX_BOLTS);
  boltMesh.frustumCulled = false;
  boltMesh.count = 0;
  root.add(boltMesh);
  const bolts = [];
  for (let i = 0; i < MAX_BOLTS; i++) {
    const b = { i, active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), r: 0.2, owner: null, reflected: false,
      life: 0, dodged: false, charging: false, scale: 0, target: null, shape: { kind: 'sphere', center: null, radius: 0.2 } };
    b.shape.center = b.pos;
    b.sphere = { c: b.pos, r: 0.32, part: 'body' };
    bolts.push(b);
  }

  // ── public API object ──
  const api = {
    list, groups, attackers, bolts, kit, root, deaths,
    get count() { let n = 0; for (const e of list) if (e.state !== 'dead') n++; return n; },
    spawn(type, x, z, opts = {}) { return spawnEnemy(type, x, z, opts); },
    clear() { deaths.clear(); for (const e of list.slice()) removeEnemy(e); for (const g of groups) { g.active = false; g.members.length = 0; } clearBolts(); },
    resetNear() { resetAll(); },
    inCombat() { for (const e of list) if (e.state === 'chase' || e.state === 'windup' || e.state === 'attack' || e.state === 'recover' || e.state === 'notice' || e.state === 'break' || e.state === 'stagger') return true; return false; },
    nearestThreat(x, z, maxD = 10) {
      let best = null, bd = maxD;
      for (const e of list) {
        if (e.state === 'dead' || e.state === 'idle' || e.state === 'wander' || e.state === 'sleep' || e.state === 'return') continue;
        const d = Math.hypot(e.pos.x - x, e.pos.z - z);
        if (d < bd) { bd = d; best = e; }
      }
      return best;
    },
    resolveAttack,      // used by boss / shrines
    remove: (e) => removeEnemy(e),
    damage: (e, n, by, hit) => damageEnemy(e, n, by, hit),
    stagger: (e, sec) => stagger(e, sec),
    hitTestPlayer,
    telegraphShow, telegraphHide,
    /** the slow moment after a perfect parry is running (game-local until ctx.slowmo exists) */
    get slowNow() { return slowT > 0 || (ctx.clock && ctx.clock.slow < 1); },
    /** how the last blocked blow went (the shield drill reads it): { result, perfect, pushAge, heavy } */
    lastBlock,
    breakEnemy: (e, sec) => breakEnemy(e, sec),
    freezeEnemy: (e, sec = 4.5) => freezeEnemy(e, sec),
    /** tests: the next blow on the player meets a shield push — 'perfect' | 'normal' | 'late' | 'guard' (held, no push) */
    armParry(kind) { debugParry = kind || 'perfect'; return debugParry; },
    now: () => rt(),
    /** the drill borrows the gold glow: a target at pos (null = give it back) */
    goldAt(pos) { goldOverride = pos ? (goldOverride || new THREE.Vector3()).copy(pos) : null; },
    /** living, non-boss enemies (the encounter director only starts one when this is 0) */
    get alive() { return aliveCount(); },
    MAX_ACTIVE,
    spawnBolt,
    update,
    loadGroups,
    onDawn() { for (const g of groups) if (g.cleared && !g.forever) g.cleared = false; },
    killedForever: {},  // groupId → true (saved in quest.flags)
  };

  // ── groups from the world layout ──
  function loadGroups() {
    groups.length = 0;
    for (const sp of spawnList(ctx, 'enemies')) {
      if (!sp || !ENEMY_DEFS[sp.type]) continue;
      if (sp.type === 'stillheart') continue;   // boss.js owns the heart
      const def = ENEMY_DEFS[sp.type];
      const forever = !!(sp.boss || def.miniboss || def.boss);
      groups.push({ sp, id: sp.id ?? `g${groups.length}`, active: false, members: [], cleared: !!api.killedForever[sp.id], forever });
    }
  }

  function aliveCount() { let n = 0; for (const e of list) if (e.state !== 'dead' && !e.ctrl) n++; return n; }

  function groupsTick(px, pz) {
    const night = isNight(ctx);
    const start = landmark(ctx, 'start');
    const stage = G.quest ? G.quest.stage : 9;
    for (const g of groups) {
      const sp = g.sp;
      const d = Math.hypot(sp.x - px, sp.z - pz);
      if (g.active) {
        const allDead = g.members.length > 0 && g.members.every((e) => e.state === 'dead');
        if (allDead) {
          g.active = false; g.members.length = 0; g.cleared = true;
          if (g.forever) api.killedForever[g.id] = true;
          continue;
        }
        const busy = g.members.some((e) => e.state === 'chase' || e.state === 'windup' || e.state === 'attack');
        if (d > DESPAWN_R || (sp.night && !night && !busy && d > 30)) {
          for (const e of g.members) if (e.state !== 'dead') removeEnemy(e);
          g.members.length = 0; g.active = false;
        }
        continue;
      }
      if (g.cleared || d > ACTIVE_R) continue;
      if (sp.night && !night) continue;
      if (G.safe && G.safe.at(sp.x, sp.z, (sp.radius || 4) + 3)) continue;     // the Nagi keep away from fire
      if (stage >= 6 && !sp.night) continue;      // after the ending, the Nagi only walk at night (§8.1)
      // the warm-up walk from the stone stage to the camp has no enemies (§2.6)
      if (stage <= 1 && start && Math.hypot(sp.x - start.x, sp.z - start.z) < 140) continue;
      const room = MAX_ACTIVE - aliveCount();
      if (room <= 0) continue;
      const n = Math.min(room, Math.max(1, sp.count || 1));
      g.active = true;
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, r = (sp.radius || 4) * Math.sqrt(rnd()) * 0.8;
        const drops = i === 0 && G.quest && G.quest.extraDropsFor ? G.quest.extraDropsFor(sp) : null;
        const e = spawnEnemy(sp.type, sp.x + Math.cos(a) * r, sp.z + Math.sin(a) * r, { group: g, home: sp, drops });
        if (e) g.members.push(e);
      }
    }
  }

  function regionTierAt(x, z) {
    let reg = 'meadow';
    try { reg = ctx.world?.regionAt?.(x, z) || 'meadow'; } catch {}
    if (reg === 'forest') return { lv: 4, hpMul: 1.35, dmgMul: 1.2, expMul: 1.35, goldMul: 1.35 };
    if (reg === 'canyon') return { lv: 7, hpMul: 1.75, dmgMul: 1.38, expMul: 1.75, goldMul: 1.7 };
    if (reg === 'peaks')  return { lv: 10, hpMul: 2.1, dmgMul: 1.55, expMul: 2.2, goldMul: 2.1 };
    if (reg === 'lake')   return { lv: 12, hpMul: 2.3, dmgMul: 1.65, expMul: 2.5, goldMul: 2.4 };
    return { lv: 1, hpMul: 1.0, dmgMul: 1.0, expMul: 1.0, goldMul: 1.0 };
  }

  // ── creating an enemy ──
  function spawnEnemy(type, x, z, opts = {}) {
    const def = opts.def || ENEMY_DEFS[type];      // 影の王は king.js が型を持って来る
    if (!def) return null;
    if (!opts.force && !opts.ctrl && !def.boss && G.safe && G.safe.at(x, z, 6)) return null;
    if (!opts.force && !opts.ctrl && aliveCount() >= MAX_ACTIVE) {
      // keep the Quest 2 budget: retire the farthest idle one
      let far = null, fd = -1;
      for (const o of list) {
        if (o.state === 'dead' || o.ctrl) continue;
        const d = Math.hypot(o.pos.x - x, o.pos.z - z);
        if (d > fd) { fd = d; far = o; }
      }
      if (far) removeEnemy(far);
    }
    const model = opts.model ? opts.model : kit.build(type);
    const id = `${type}-${nextId++}`;
    const y = heightAt(ctx, x, z);
    const tier = regionTierAt(x, z);
    const scaledHp = opts.hp ?? Math.max(4, Math.round(def.hp * (def.boss ? 1 : tier.hpMul)));
    const e = {
      id, type, def, model, ctrl: opts.ctrl || null,
      level: opts.level ?? Math.min(15, tier.lv + (def.miniboss ? 2 : def.light ? 0 : 1)),
      dmgMul: def.boss ? 1 : tier.dmgMul,
      exp: Math.round((def.exp || 20) * (def.boss ? 1 : tier.expMul)),
      gold: Math.round((def.gold || 15) * (def.boss ? 1 : tier.goldMul)),
      pos: new THREE.Vector3(x, y, z), center: new THREE.Vector3(x, y + def.center, z),
      yaw: opts.yaw ?? (opts.group || !ctx.player || !ctx.player.pos ? rnd() * Math.PI * 2 : yawTo(ctx.player.pos.x - x, ctx.player.pos.z - z)),
      hp: scaledHp, maxHp: scaledHp,
      state: 'idle', t: 0, home: { x: opts.home ? opts.home.x : x, z: opts.home ? opts.home.z : z, r: (opts.home && opts.home.radius) || 6 },
      onDown: opts.onDown || null, group: opts.group || null, extraDrops: opts.drops || null, tag: opts.tag || null, noDrops: !!opts.noDrops,
      atk: null, atkCd: 0.6 + rnd() * 0.8, token: false, teleSlot: null,
      burnT: 0, burnTick: 0, fireZone: null, firePos: new THREE.Vector3(), meltT: 0, staggerT: 0, flipT: 0, hurtT: 0,
      freezeT: 0, guardT: 0, guardCd: 0, hitsChain: 0, chainResetT: 0,
      recoilT: 0, hitStopT: 0, zoneWaitT: 0, enc: opts.enc || null,     // safe zones / hit-stop / encounter kind ('first' | 'amb')
      airY: 0, vy: 0, tumble: 0,                                    // 打ち上げ
      burrowed: !!def.burrows, rise: def.burrows ? 0 : 1, speedNow: 0, side: rnd() < 0.5 ? -1 : 1, wanderT: 0, wx: x, wz: z,
      stuckT: 0, lastX: x, lastZ: z, leap: null, charge: null, blastFrame: -10, dyingT: 0, vel: new THREE.Vector3(),
      aimX: 0, aimZ: 0, alerted: false, boltIdx: -1, anim: 0,
      shapeHigh: { kind: 'high', y: 0 },
      shapeLine: { kind: 'line', x0: 0, z0: 0, x1: 0, z1: 0, halfWidth: LINE_HALF },
      shapeSphere: { kind: 'sphere', center: new THREE.Vector3(), radius: 0.2 },
      spheres: [],
    };
    e.state = opts.state || 'idle';
    if (opts.spheres) e.spheres = opts.spheres; else buildSpheres(e);
    if (!e.ctrl) { root.add(model.root); placeModel(e, 0); }
    e.target = opts.noTarget ? null : addTarget(e);
    list.push(e);
    emit(ctx, 'enemy:spawn', { id, type, level: e.level, pos: e.pos });
    return e;
  }

  function buildSpheres(e) {
    const S = (r, part, ox = 0, oy = 0, oz = 0) => ({ c: new THREE.Vector3(), r, part, ox, oy, oz });
    switch (e.type) {
      case 'thornling': e.spheres = [S(0.32, 'body', 0, 0.24, 0)]; break;
      case 'husk': e.spheres = [S(0.42, 'body', 0, 0.75, 0), S(0.34, 'body', 0, 1.45, 0), S(0.17, 'weak', 0, 1.12, -0.3), S(0.22, 'body', 0, 1.78, 0)]; break;
      case 'wisp': e.spheres = [S(0.38, 'body', 0, 0, 0)]; break;
      case 'lurker': e.spheres = [S(0.75, 'body', 0, 0.5, 0), S(0.45, 'body', 0, 0.45, -0.85), S(0.4, 'weak', 0, 0.2, 0)]; break;
      case 'rimeguard': e.spheres = [S(0.95, 'armor', 0, 1.95, 0), S(0.5, 'armor', 0, 0.7, 0), S(0.32, 'armor', 0, 2.8, 0), S(0.36, 'weak', 0, 2.05, 0.78)]; break;
      case 'shade': e.spheres = [S(0.44, 'body', 0, 0.8, 0), S(0.4, 'body', 0, 1.45, 0), S(0.25, 'body', 0, 2.0, 0)]; break;
      default: e.spheres = [S(e.def.radius || 0.5, 'body', 0, e.def.center || 0.5, 0)];
    }
    const weak = (e.type === 'husk' || e.type === 'rimeguard') ? e.spheres.find((q) => q.part === 'weak') : null;
    e.coreWorld = weak ? weak.c : e.center;
  }

  function addTarget(e) {
    const t = ctx.targets;
    if (!t || typeof t.add !== 'function') return null;
    try {
      return t.add({ id: e.id, kind: 'enemy', spheres: e.spheres, owner: e, onHit: (hit) => onHit(e, hit) });
    } catch (err) { return null; }
  }
  function removeTarget(e) {
    if (e.target && ctx.targets && typeof ctx.targets.remove === 'function') { try { ctx.targets.remove(e.target); } catch (err) { /* ignore */ } }
    e.target = null;
  }

  function removeEnemy(e) {
    releaseToken(e);
    clearTelegraph(e);
    removeTarget(e);
    setFire(e, false);
    if (e.model && e.model.root && e.model.root.parent) e.model.root.parent.remove(e.model.root);
    const i = list.indexOf(e);
    if (i >= 0) list.splice(i, 1);
    if (e.group) { const j = e.group.members.indexOf(e); if (j >= 0) e.group.members.splice(j, 1); }
  }

  // ── damage to enemies (target.onHit) ──
  function onHit(e, hit) {
    if (!hit || e.state === 'dead' || e.dyingT > 0) return { applied: 0, killed: false };
    if (e.ctrl && typeof e.ctrl.onHit === 'function') return e.ctrl.onHit(e, hit);
    let part = hit.part || 'body';
    if (part === 'weak' && e.type === 'lurker' && e.flipT <= 0) part = 'body';        // belly only when flipped
    if (part === 'armor' && e.meltT > 0) part = 'body';
    const fire = hit.element === 'fire' || hit.type === 'fire';
    if (hit.type === 'blast') e.blastFrame = frame;
    if (hit.type === 'gust') { gustPush(e, hit.dir, 1); return { applied: 0, killed: false }; }
    let dmg = Math.max(0, +hit.damage || 0);
    // Active Guard Stance (防御構え): frontal light melee clangs off; break with Heavy Swing, Magic, Sword Beam, or Flanking!
    let guarded = false;
    if (e.guardT > 0 && e.freezeT <= 0 && !hit.bypassGuard && hit.type !== 'magic' && hit.type !== 'blast' && hit.itemId !== 'lance' && hit.itemId !== 'swordbeam') {
      const toPlayerYaw = yawTo(_pp.x - e.pos.x, _pp.z - e.pos.z);
      const frontal = Math.abs(angDiff(e.yaw, toPlayerYaw)) < 70 * DEG;
      const heavyHit = (hit.speed != null && hit.speed >= STRONG_SPEED + 0.6) || dmg >= 11;
      if (frontal && !heavyHit) {
        guarded = true;
        dmg = Math.max(1, Math.round(dmg * 0.28));
        fx(ctx, 'spark', hit.point || e.center, { count: 14, color: 0x7fe9ff, speed: 3.5 });
        emit(ctx, 'block', { itemId: 'enemy_guard', parry: false, enemyId: e.id });
      } else if (frontal && heavyHit) {
        // Heavy hit shatters enemy guard!
        e.guardT = 0;
        e.guardCd = 5.5;
        fx(ctx, 'ring', hit.point || e.center, { color: 0xffe394, size: 1.0 });
        emit(ctx, 'guard:break', { enemyId: e.id });
      }
    }
    dmg *= part === 'weak' ? 2 : part === 'armor' ? 0.25 : 1;
    if (fire) {
      if (e.type === 'thornling') dmg = Math.max(dmg, e.hp);          // thorn balls burn up at once
      if (e.type === 'rimeguard') { e.meltT = 8; e.model.setMelt(true); }
      e.freezeT = 0;
      igniteEnemy(e);
    }
    // 返し斬り: the first solid blow on a broken enemy
    let counter = false;
    if (e.state === 'break' && !e.countered && dmg > 0 && (hit.speed == null || hit.speed >= COUNTER_SPEED) && hit.type !== 'fire') {
      const tail = G.vitals && G.vitals.damageMul > 1 ? G.vitals.damageMul : 1;
      dmg *= Math.min(COUNTER_MUL, COUNTER_CAP / tail);
      e.countered = true; counter = true;
    }
    const point = hit.point || e.center;
    if (part === 'armor' || guarded) fx(ctx, 'spark', point, { count: 10, color: 0xdff6ff, speed: 3 });
    else fx(ctx, 'spark', point, { count: 6, color: 0xfffbe8, speed: 2 });
    const killed = damageEnemy(e, dmg, hit.itemId || hit.type || 'player', hit);
    if (!killed && dmg > 0 && !guarded) react(e, hit);
    if (!killed && dmg > 0 && hit.speed != null && hit.speed >= STRONG_SPEED && !e.def.boss) e.hitStopT = HIT_STOP;
    if (counter) {
      fx(ctx, 'spark', point, { count: 26, color: 0xffd76a, speed: 4.5 });
      fx(ctx, 'ring', point, { color: 0xffd76a, size: 0.8 });
      fx(ctx, 'poof', e.center, FX_POOF);
      try { if (hit.hand && ctx.input && ctx.input.haptic) ctx.input.haptic(hit.hand, 0.72, 75); } catch (err) { /* ignore */ }
      if (!killed) {
        e.hitStopT = HIT_STOP + 0.04;
        const dx = hit.dir ? hit.dir.x : e.pos.x - _pp.x, dz = hit.dir ? hit.dir.z : e.pos.z - _pp.z, L = Math.hypot(dx, dz) || 1;
        if (e.type !== 'lurker') { e.vel.x += dx / L * 5; e.vel.z += dz / L * 5; }
        e.flipT = 0; e.staggerT = 0.8; setState(e, 'stagger');
      }
      emit(ctx, 'counter', { id: e.id, type: e.type, damage: dmg, killed });
    }
    return { applied: dmg, killed, blocked: part === 'armor' || guarded };
  }

  /** 技の効き目：よろけ（stun 秒）・吹き飛び（push）・打ち上げ（launch） */
  function react(e, hit) {
    if (!hit.art || e.def.boss || e.ctrl) return;
    const heavy = !!e.def.heavy, dx = e.pos.x - _pp.x, dz = e.pos.z - _pp.z, L = Math.hypot(dx, dz) || 1;
    const stun = (hit.stun || 0.42) * (heavy ? (hit.finish ? 0.55 : 0) : 1);
    if (stun > 0.05 && e.state !== 'break' && !(e.type === 'lurker' && e.flipT > 0)) {
      // 溜め中の重い攻撃は、締め・重い武器でないと止まらない
      const armored = (e.state === 'windup' || e.state === 'attack') && e.atk?.heavy && !hit.finish && !(hit.stun >= 0.45);
      if (!armored) { if (e.type === 'lurker' && hit.finish) flip(e); else stagger(e, stun); }
    }
    if (hit.push) { const k = hit.push * (heavy ? 0.2 : e.def.light ? 1.15 : 0.8); e.vel.x += dx / L * k; e.vel.z += dz / L * k; }
    if (heavy || e.type === 'lurker' || e.type === 'wisp') return;
    if (hit.launch) { e.vy = Math.max(e.vy, hit.launch); if (e.airY <= 0) e.airY = 0.01; stagger(e, 0.9); fx(ctx, 'gust', e.pos, { count: 10, speed: 4, dir: _up, spread: 0.3 }); }
    else if (e.airY > 0.05) { e.vy = Math.max(e.vy, 2.3); e.staggerT = Math.max(e.staggerT, 0.6); }           // 浮いた敵は、当て続けるかぎり落ちない
  }
  function airTick(e, dt) {
    if (e.airY <= 0) { if (e.tumble) e.tumble = Math.abs(e.tumble) < 0.05 ? 0 : e.tumble * Math.exp(-dt * 9); return; }
    e.vy -= 9.8 * dt; e.airY += e.vy * dt; e.tumble = Math.max(-0.9, e.tumble - dt * 2.6);
    e.staggerT = Math.max(e.staggerT, 0.25);
    if (e.airY <= 0) { e.airY = 0; e.vy = 0; fx(ctx, 'dust', e.pos, { count: 12, speed: 2 }); e.staggerT = Math.max(e.staggerT, 0.55); }
  }

  function damageEnemy(e, dmg, by, hit) {
    if (dmg <= 0 || e.state === 'dead') return false;
    e.hp = Math.max(0, e.hp - dmg);
    e.hurtT = 0.08;
    emit(ctx, 'enemy:damage', { enemy: e, id: e.id, amount: dmg });
    e.model.setHurt(true);
    if (e.state === 'idle' || e.state === 'wander' || e.state === 'sleep' || e.state === 'return') setState(e, 'chase');
    if (e.hp <= 0 && e.onDown) {          // 影の王：倒れず、ひざをつく（つづきは king.js）
      if (!e.downed) { e.downed = true; cancelAttack(e); releaseToken(e); removeTarget(e); setFire(e, false); e.guardT = 0; e.breakT = e.breakDur = 99; e.countered = true; setState(e, 'break'); e.onDown(by, hit); }
      return true;
    }
    if (e.hp <= 0) { kill(e, by, hit); return true; }
    // Tactical footwork: nimble swordsmen evade / backstep & raise guard after taking 2 rapid hits!
    e.hitsChain = (e.hitsChain || 0) + 1;
    e.chainResetT = 2.0;
    if (e.def.nimble && e.freezeT <= 0 && e.state !== 'break' && e.airY <= 0 && !(hit && (hit.finish || hit.stun)) && e.hitsChain >= (hit && hit.art ? 5 : 2)) {
      e.hitsChain = 0;
      const bx = e.pos.x - _pp.x, bz = e.pos.z - _pp.z, L = Math.hypot(bx, bz) || 1;
      e.side = -e.side;
      e.vel.x += (bx / L) * 4.4 + (-bz / L) * e.side * 2.2;
      e.vel.z += (bz / L) * 4.4 + (bx / L) * e.side * 2.2;
      if (e.def.canGuard && e.guardCd <= 0) { e.guardT = 2.2; e.guardCd = 4.5; }
      fx(ctx, 'dust', e.pos, FX_DUST3);
    }
    // flinch: light ones on any solid hit, others on strong hits; heavy ones only on parry
    const strong = dmg >= 6;
    if (!e.def.heavy && (e.def.light || strong)) {
      if (e.state === 'windup' && (e.def.light || dmg >= 8)) cancelAttack(e);
      const hard = !!(hit && hit.speed != null && hit.speed >= STRONG_SPEED);
      const kb = (e.def.light ? 3 : 1.5) * (hard ? 1.6 : 1);
      if (hit && hit.dir && e.type !== 'lurker') { e.vel.x += hit.dir.x * kb; e.vel.z += hit.dir.z * kb; }
      if (e.state !== 'windup' && e.state !== 'attack' && e.state !== 'break') stagger(e, (e.def.light ? 0.5 : 0.3) * (hard ? 1.4 : 1));
    }
    return false;
  }

  function kill(e, by, hit) {
    releaseToken(e);
    clearTelegraph(e);
    removeTarget(e);
    setFire(e, false);
    e.state = 'dead';
    e.dyingT = DIE_T;
    e.dieY = e.model.root.position.y;
    e.deathFx = 0.25;
    const core = e.coreWorld || e.center;
    e.corePos = (e.corePos || new THREE.Vector3()).copy(core);
    fx(ctx, 'poof', e.corePos, FX_POOF);
    const blade = hit && hit.dir && hit.source === 'player' && hit.type === 'slash' && (hit.finish || hit.speed >= STRONG_SPEED || hit.art);
    if (blade && !e.ctrl && e.type !== 'wisp') {
      // 斬った向きに二つに割れる
      ctx.camera.getWorldPosition(_v2); _v2.sub(e.center).normalize();
      try { deaths.slice(e.model, _v.copy(e.center), hit.slice || hit.dir, _v2.clone(), hit.finish ? 1.3 : 0.9); e.model.root.visible = false; } catch (err) { reportOnce(err); }
      flash(ctx, e.center, { color: 0xffe6b0, size: 1.6, life: 0.25 });
    } else deaths.release(e.corePos, 1);
    // Award RPG EXP & Gold directly on monster defeat!
    if (!e.ctrl && G.vitals) {
      if (e.gold > 0) G.vitals.addGold(e.gold);
      if (e.exp > 0) G.vitals.gainExp(e.exp);
    }
    emit(ctx, 'enemy:death', { id: e.id, type: e.type, level: e.level, exp: e.exp, gold: e.gold, pos: e.center.clone(), by: by || 'player' });
    e.shardsDropped = e.noDrops ? 0 : dropLoot(e);
    e.model.setHurt(false);
  }

  function freezeEnemy(e, sec = 4.5) {
    if (!e || e.state === 'dead') return;
    cancelAttack(e);
    e.freezeT = Math.max(e.freezeT || 0, sec);
    e.guardT = 0;
    e.burnT = 0;
    setFire(e, false);
    fx(ctx, 'shard', e.center, { count: 14, color: 0x7ef2ff, speed: 2.2 });
    emit(ctx, 'enemy:stagger', { id: e.id, type: e.type, attack: 'freeze' });
  }

  /** returns how many light shards fell */
  function dropLoot(e) {
    const P = G.pickups;
    if (!P) return 0;
    let shards = 0;
    const drops = (e.extraDrops || []).concat(e.def.drops || []);
    for (const d of drops) {
      if (d.chance != null && rnd() > d.chance) continue;
      const n = d.min + Math.floor(rnd() * (d.max - d.min + 1));
      if (n <= 0) continue;
      if (d.itemId === 'shard') { P.dropShards(e.pos, n); shards += n; }
      else P.dropItem(d.itemId, e.pos, n);
    }
    return shards;
  }

  function stagger(e, sec) {
    if (e.state === 'dead') return;
    cancelAttack(e);
    e.staggerT = Math.max(e.staggerT, sec);
    setState(e, 'stagger');
    emit(ctx, 'enemy:stagger', { id: e.id, type: e.type, attack: null });
  }

  function cancelAttack(e) {
    clearTelegraph(e);
    releaseToken(e);
    if (e.boltIdx >= 0) { const b = bolts[e.boltIdx]; if (b && b.charging) deactivateBolt(b); e.boltIdx = -1; }
    e.model.setDanger(false);
    e.atk = null; e.leap = null; e.charge = null; e.chainNext = null; e.chainPlan = null; e.cued = true;
    e.atkCd = Math.max(e.atkCd, 1.0);
  }

  function igniteEnemy(e) {
    if (e.type === 'wisp') return;     // made of cold fire
    e.burnT = 3; e.burnTick = 0;
    setFire(e, true);
  }
  function setFire(e, on) {
    const Z = ctx.zones;
    if (on && !e.fireZone && Z && typeof Z.add === 'function') {
      try { e.fireZone = Z.add({ kind: 'fire', pos: e.firePos.copy(e.center), r: Math.max(0.4, e.def.radius), owner: 'enemy:' + e.id, data: { enemy: e.id } }); } catch (err) { e.fireZone = null; }
    } else if (!on && e.fireZone) {
      try { Z && Z.remove(e.fireZone); } catch (err) { /* ignore */ }
      e.fireZone = null;
    }
  }

  function gustPush(e, dir, strength = 1) {
    if (!dir || e.state === 'dead') return;
    const k = e.def.heavy ? 0.3 : e.def.light ? 6 : 2.5;
    e.vel.x += dir.x * k * strength; e.vel.z += dir.z * k * strength;
    if (e.def.light) stagger(e, 0.8);
  }

  function setState(e, s) {
    if (e.state === s) return;
    e.state = s; e.t = 0;
    if (s === 'chase' && !e.alerted) {
      e.alerted = true;
      emit(ctx, 'enemy:alert', { id: e.id, type: e.type, pos: e.pos });
    }
    if (s === 'idle' || s === 'wander' || s === 'return') e.alerted = false;
  }
  function takeToken(e) {
    if (e.token) return true;
    if (attackers.size >= MAX_ATTACKERS) return false;
    attackers.add(e.id); e.token = true; return true;
  }
  function releaseToken(e) { if (e.token) { attackers.delete(e.id); e.token = false; } }

  // ── telegraphs ──
  function telegraphShow(owner, kind, opts) { return tg.show(owner, kind, opts); }
  function telegraphHide(owner) { tg.hide(owner); }
  function clearTelegraph(e) { tg.hide(e); }
  function teleTick(dt) { tg.tick(dt); }

  // ── attack resolution (§5.3): dodge → block/parry → damage ──
  function hitTestPlayer(shape) {
    const body = ctx.player && ctx.player.body;
    if (body && typeof body.hitTest === 'function') {
      try { return !!body.hitTest(shape); } catch (err) { /* fall back */ }
    }
    const pl = ctx.player;
    if (!pl || !pl.pos) return false;
    if (shape.kind === 'high') {
      const hy = (body && body.headPos) ? body.headPos.y : pl.pos.y + (pl.headHeight || 1.6);
      return hy >= shape.y;
    }
    if (shape.kind === 'line') {
      const px = pl.pos.x, pz = pl.pos.z;
      const dx = shape.x1 - shape.x0, dz = shape.z1 - shape.z0, L2 = dx * dx + dz * dz || 1;
      const t = clamp(((px - shape.x0) * dx + (pz - shape.z0) * dz) / L2, 0, 1);
      return Math.hypot(px - (shape.x0 + dx * t), pz - (shape.z0 + dz * t)) <= shape.halfWidth;
    }
    if (shape.kind === 'sphere') {
      const c = shape.center, x = pl.pos.x, z = pl.pos.z;
      const y0 = pl.pos.y + 0.2, y1 = pl.pos.y + (pl.headHeight || 1.6);
      const cy = clamp(c.y, y0, y1);
      return Math.hypot(c.x - x, c.y - cy, c.z - z) <= shape.radius + 0.25;
    }
    return false;
  }

  /** returns 'dodge' | 'block' | 'parry' | 'guardbreak' | 'hit' | 'none' ('parry' also for a perfect one: see lastBlock) */
  function resolveAttack(src, shape, atk, fromPos, opts = {}) {
    const pl = ctx.player;
    if (!pl || !pl.pos || (G.vitals && G.vitals.dead)) return 'none';
    const inReach = opts.inReach !== false;
    lastBlock.result = ''; lastBlock.perfect = false; lastBlock.pushAge = 99; lastBlock.heavy = !!atk.heavy;
    // よけの踏みこみ（X キーなど）のあいだは当たらない。相手の間合いの中で、ぎりぎりによければ見切り
    const slip = rt() - (pl.dodgeAt || -9) < 0.32;
    const slipNear = slip && src && src.pos && pl.dodgeFrom && Math.hypot(src.pos.x - pl.dodgeFrom.x, src.pos.z - pl.dodgeFrom.z) < ((atk.range && atk.range[1]) || atk.length || 3) + 0.7;
    if (slip || !inReach || (shape.kind === 'high' && pl.ducking) || !hitTestPlayer(shape)) {
      emit(ctx, 'player:dodge', { kind: shape.kind === 'high' ? 'duck' : 'side', enemyId: src.id, attack: atk.id });
      // 見切り: the duck / the step began within the last 0.2 s
      if (src && src.def && !src.ctrl && (slipNear || (!slip && inReach && justDodged(shape)))) justDodge(src, atk);
      lastBlock.result = 'dodge';
      return 'dodge';
    }
    shape.heavy = !!atk.heavy;                         // (items' blockTest decides guard breaks from this, A2)
    let b = null;
    const items = ctx.items;
    if (debugParry) b = synthBlock(debugParry);         // tests: a shield push timed to this blow
    else if (items && typeof items.blockTest === 'function') {
      try { b = items.blockTest(shape, fromPos); } catch (err) { b = null; }
    }
    debugParry = null;
    if (b && b.blocked) {
      const perfect = !!b.parry && !!b.perfect;
      const guardBreak = !b.parry && (typeof b.guardBreak === 'boolean' ? b.guardBreak : !!atk.heavy);
      lastBlock.result = perfect ? 'perfect' : b.parry ? 'parry' : guardBreak ? 'guardbreak' : 'block';
      lastBlock.perfect = perfect;
      lastBlock.pushAge = Number.isFinite(b.pushAgo) && b.pushAgo >= 0 ? b.pushAgo : 99;
      emit(ctx, 'block', { itemId: b.itemId || 'shield', parry: !!b.parry, perfect, enemyId: src.id, attack: atk.id });
      if (b.point) fx(ctx, 'spark', b.point, { count: b.parry ? 18 : 8, color: 0xffd76a, speed: 3 });
      if (perfect) { perfectParry(src, atk, b, opts); return 'parry'; }
      if (b.parry && src.def && !src.ctrl) {
        if (src.type === 'lurker') flip(src); else stagger(src, 2.0);
      }
      if (guardBreak) { guardBreakNow(src, atk, b, fromPos); return 'guardbreak'; }
      return b.parry ? 'parry' : 'block';
    }
    lastBlock.result = 'hit';
    _dir.set(pl.pos.x - fromPos.x, 0, pl.pos.z - fromPos.z);
    if (_dir.lengthSq() < 1e-6) _dir.set(0, 0, 1);
    _dir.normalize();
    if (G.vitals && !opts.noDamage) G.vitals.damage(atk.damage, { source: 'enemy', type: atk.id, dir: _dir, enemyId: src.id });
    return 'hit';
  }

  // ── tests (game.debug.parry): the next blow meets a synthetic shield push ──
  let debugParry = null;
  function synthBlock(kind) {
    if (kind === 'late') return null;                 // pushed after the blow: it lands
    const held = ctx.items && ctx.items.held;
    const hand = held && held.right && held.right.def && held.right.def.block ? 'right' : 'left';
    const pl = ctx.player, ch = (pl.body && pl.body.chestPos) || pl.pos;
    const point = new THREE.Vector3().copy(ch);
    if (ctx.camera) { ctx.camera.getWorldDirection(_v); _v.y = 0; if (_v.lengthSq() > 1e-6) point.addScaledVector(_v.normalize(), 0.35); }
    return { blocked: true, parry: kind !== 'guard', perfect: kind === 'perfect', guardBreak: kind === 'guard' ? undefined : false, pushAgo: kind === 'perfect' ? 0.05 : kind === 'normal' ? 0.2 : -1, itemId: 'shield', hand, point };
  }

  // ── perfect parry → break → counter (DESIGN_V2 §4.1) ──
  function perfectParry(src, atk, b, opts) {
    // (items draws the gold ring, the cross light and the sparks, rings the shield hand and calls ctx.slowmo — A2)
    const pos = (b.point || src.center || _pp).clone();
    emit(ctx, 'parry:perfect', { enemyId: src.id, attack: atk.id, pos, hand: b.hand });
    if (G.vitals) G.vitals.addStamina(5);              // +10 from the parry itself → +15
    if (typeof ctx.slowmo !== 'function') startSlow();  // (older core: a game-local slow moment)
    // a shot comes back fast and breaks whoever it hits (boltsTick); anything else breaks now
    if (!opts.bolt && src.def && !src.ctrl && src.state !== 'dead') breakEnemy(src, src.type === 'lurker' ? BREAK_T_LURKER : src.type === 'rimeguard' ? 3 : BREAK_T);
  }
  function startSlow() { slowT = SLOW_T; }
  function breakEnemy(e, dur) {
    if (!e || e.state === 'dead' || e.ctrl) return;
    cancelAttack(e);
    e.hop = 0;
    if (e.type === 'lurker') { flip(e); e.flipT = dur; }   // belly up: the weak spot shows
    e.breakT = dur; e.breakDur = dur; e.countered = false;
    setState(e, 'break');
    emit(ctx, 'enemy:break', { id: e.id, type: e.type, duration: dur });
  }
  function guardBreakNow(src, atk, b) {
    // (items knocks the shield aside for 0.8 s — items.shieldBroken(hand) — and rings the hand, A2)
    emit(ctx, 'guard:break', { enemyId: src.id, attack: atk.id, hand: b.hand });
    const pl = ctx.player;
    _dir.set(pl.pos.x - (src.pos ? src.pos.x : pl.pos.x), 0, pl.pos.z - (src.pos ? src.pos.z : pl.pos.z));
    if (_dir.lengthSq() < 1e-6) _dir.set(0, 0, 1);
    _dir.normalize();
    if (G.vitals) G.vitals.damage(atk.damage * 0.5, { source: 'enemy', type: atk.id, dir: _dir, enemyId: src.id, guardBreak: true });
  }
  // ── 見切り: where the player was 0.2 s ago (a ring buffer of the last ~0.6 s, real time) ──
  let headWasUp = true;
  function histTick() {
    const pl = ctx.player;
    if (!pl || !pl.pos) return;
    // the duck starts when the head begins to drop (player:duck only fires past the full threshold)
    const stand = pl.standHeight || 1.6, hh = Number.isFinite(pl.headHeight) ? pl.headHeight : stand;
    const up = hh >= stand * 0.93;
    if (headWasUp && !up) duckRT = rt();
    headWasUp = up;
    const h = hist[histI]; h.t = rt(); h.x = pl.pos.x; h.z = pl.pos.z;
    histI = (histI + 1) % HIST;
  }
  function histAt(t) {
    let best = null, bd = 0.08;
    for (const h of hist) { const d = Math.abs(h.t - t); if (d < bd) { bd = d; best = h; } }
    return best;
  }
  function justDodged(shape) {
    const now = rt();
    if (shape.kind === 'high') return now - duckRT <= JUST_DODGE;
    const h = histAt(now - JUST_DODGE);
    if (!h) return false;
    if (shape.kind === 'line') {
      const dx = shape.x1 - shape.x0, dz = shape.z1 - shape.z0, L2 = dx * dx + dz * dz || 1;
      const t = clamp(((h.x - shape.x0) * dx + (h.z - shape.z0) * dz) / L2, 0, 1);
      return Math.hypot(h.x - (shape.x0 + dx * t), h.z - (shape.z0 + dz * t)) <= shape.halfWidth + 0.03;
    }
    if (shape.kind === 'sphere' && shape.center) return Math.hypot(shape.center.x - h.x, shape.center.z - h.z) <= (shape.radius || 0.2) + 0.25;
    return false;
  }
  function justDodge(src, atk) {
    emit(ctx, 'dodge:just', { enemyId: src.id, attack: atk.id });
    if (G.vitals) G.vitals.addStamina(4);              // +8 from the dodge itself → +12
    const pl = ctx.player, ch = (pl.body && pl.body.chestPos) || pl.pos;
    fx(ctx, 'gust', ch, { count: 6, speed: 3 });
    if (src.state !== 'dead' && !src.def.boss) { src.hop = 0; stagger(src, JUST_STAGGER); }
  }

  function flip(e) {
    cancelAttack(e);
    e.flipT = 3;
    e.staggerT = 3;
    setState(e, 'stagger');
    fx(ctx, 'dust', e.pos, { count: 16, color: 0xe8b27a, speed: 2 });
    emit(ctx, 'enemy:stagger', { id: e.id, type: e.type, attack: 'flip' });
  }

  // ── bolts ──
  function spawnBolt(owner, pos, r = 0.2) {
    for (const b of bolts) {
      if (b.active) continue;
      b.active = true; b.owner = owner; b.reflected = false; b.perfect = false; b.dodged = false; b.charging = true; b.life = 0;
      b.pos.copy(pos); b.vel.set(0, 0, 0); b.r = r; b.scale = 0.02; b.shape.radius = r;
      b.sphere.r = Math.max(0.3, r + 0.12);
      if (ctx.targets && typeof ctx.targets.add === 'function' && !b.target) {
        try { b.target = ctx.targets.add({ id: 'bolt-' + b.i, kind: 'projectile', spheres: [b.sphere], owner: b, onHit: (hit) => deflectBolt(b, hit) }); } catch (err) { b.target = null; }
      }
      return b;
    }
    return null;
  }
  function launchBolt(b, speed) {
    const pl = ctx.player;
    if (!pl) { deactivateBolt(b); return; }
    _head.copy((pl.body && pl.body.chestPos) || pl.pos);
    if (!(pl.body && pl.body.chestPos)) _head.y += 1.3;
    _head.y += 0.12;
    b.vel.subVectors(_head, b.pos).normalize().multiplyScalar(speed);
    b.charging = false;
    emit(ctx, 'projectile:fire', { kind: 'bolt', pos: b.pos, dir: _v2.copy(b.vel).normalize(), speed, by: b.owner ? b.owner.id : 'enemy' });
  }
  function deflectBolt(b, hit) {
    if (!b.active || b.reflected) return { applied: 0, killed: false };
    if (hit && (hit.speed == null || hit.speed >= 2 || hit.type === 'gust' || hit.type === 'arrow' || hit.type === 'thrown')) {
      reflectBolt(b);
      return { applied: 0, killed: true, blocked: true };
    }
    return { applied: 0, killed: false };
  }
  function reflectBolt(b, announce = true) {
    b.reflected = true; b.charging = false;
    const o = b.owner;
    const sp = Math.max(8, b.vel.length() * 1.6);
    if (o && o.state !== 'dead') b.vel.subVectors(o.center, b.pos).normalize().multiplyScalar(sp);
    else b.vel.multiplyScalar(-1.6);
    fx(ctx, 'spark', b.pos, { count: 12, color: 0xfffbe8, speed: 3 });
    if (announce) emit(ctx, 'block', { itemId: 'deflect', parry: true, enemyId: o ? o.id : null, attack: 'bolt' });
  }
  function deactivateBolt(b) {
    b.active = false; b.charging = false;
    if (b.target && ctx.targets) { try { ctx.targets.remove(b.target); } catch (err) { /* ignore */ } }
    b.target = null;
    if (b.owner && b.owner.boltIdx === b.i) b.owner.boltIdx = -1;
  }
  function clearBolts() { for (const b of bolts) if (b.active) deactivateBolt(b); }

  function boltsTick(dt) {
    const pl = ctx.player;
    let n = 0;
    for (const b of bolts) {
      if (!b.active) continue;
      if (b.charging) {
        b.scale = Math.min(b.r, b.scale + dt * b.r * 1.1);
        if (b.owner && b.owner.state !== 'dead') { b.pos.copy(b.owner.center); _v.set(Math.sin(b.owner.yaw), 0, -Math.cos(b.owner.yaw)); b.pos.addScaledVector(_v, 0.45); }
        else { deactivateBolt(b); continue; }
      } else {
        b.life += dt;
        b.scale = b.r;
        b.pos.addScaledVector(b.vel, dt);
        if (b.life > 5 || b.pos.y < heightAt(ctx, b.pos.x, b.pos.z) - 0.1) {
          fx(ctx, 'spark', b.pos, { count: 6, color: 0xc23bff, speed: 1 });
          deactivateBolt(b); continue;
        }
        // the fan's gust / the gale blade throw it back
        const Z = ctx.zones;
        if (!b.reflected && Z && typeof Z.any === 'function') {
          try { if (Z.any('wind', b.pos, b.r)) reflectBolt(b); } catch (err) { /* ignore */ }
        }
        if (b.reflected) {
          for (const e of list) {
            if (e.state === 'dead' || e.ctrl) continue;
            if (e.center.distanceTo(b.pos) < (e.def.radius || 0.4) + b.r + 0.1) {
              damageEnemy(e, 6, 'deflect', null);
              if (b.perfect && e.state !== 'dead') breakEnemy(e, BREAK_T);     // a perfect return breaks it at once
              fx(ctx, 'spark', b.pos, { count: 14, color: 0xfffbe8, speed: 3 });
              deactivateBolt(b); break;
            }
          }
          if (!b.active) continue;
        } else if (pl && pl.pos) {
          const ch = (pl.body && pl.body.chestPos) || pl.pos;
          const d = ch.distanceTo(b.pos);
          if (d < 1.4) {
            const res = hitTestPlayer(b.shape);
            if (res) {
              // where it came from (a point back along its flight), so a raised shield faces it
              _from.copy(b.vel).normalize().multiplyScalar(-3).add(b.pos);
              const r = resolveAttack(b.owner || { id: 'bolt' }, b.shape, ATK_BOLT, _from, { bolt: true });
              if (r === 'block' || r === 'parry') {
                reflectBolt(b, false);   // resolveAttack already sent 'block'
                if (lastBlock.perfect) { b.vel.multiplyScalar(2); b.perfect = true; }
              }
              else { fx(ctx, 'spark', b.pos, { count: 8, color: 0xc23bff, speed: 2 }); deactivateBolt(b); }
              if (!b.active) continue;
            }
          }
          // passed the player without touching → a dodge
          if (!b.dodged && b.active && !b.reflected) {
            _v.subVectors(ch, b.pos);
            if (_v.dot(b.vel) < 0 && d < 2.0) {
              b.dodged = true;
              emit(ctx, 'player:dodge', { kind: 'side', enemyId: b.owner ? b.owner.id : null, attack: 'bolt' });
            }
          }
        }
      }
      _s.setScalar(Math.max(0.01, b.scale));
      _m4.compose(b.pos, _q.identity(), _s);
      boltMesh.setMatrixAt(n++, _m4);
    }
    boltMesh.count = n;
    if (n) boltMesh.instanceMatrix.needsUpdate = true;
  }
  const ATK_BOLT = ENEMY_DEFS.wisp.attacks[0];

  // ── per-enemy AI ──
  function update(dt) {
    frame++;
    if (dt <= 0) return;
    histTick();
    // an older core without ctx.slowmo: the perfect parry's slow moment for enemies and bolts only
    if (slowT > 0) { slowT -= (ctx.clock && ctx.clock.real > 0) ? Math.min(ctx.clock.real, 0.1) : dt; dt *= SLOW_SCALE; }
    const pl = ctx.player;
    playerPosInto(_pp);
    const px = _pp.x, pz = _pp.z;
    groupCheckT -= dt;
    if (groupCheckT <= 0) { groupCheckT = 0.5; groupsTick(px, pz); }

    // explosions announced by items: damage what onHit did not already cover
    if (pendingBlasts.length) {
      for (const bl of pendingBlasts) blastNow(bl);
      pendingBlasts.length = 0;
    }
    const night = isNight(ctx);
    const notice = night ? NOTICE_NIGHT : NOTICE_DAY;
    SZ = G.safe || null;
    playerSafe = !!(SZ && SZ.at(px, pz));

    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (e.ctrl) { try { e.ctrl.update(e, dt); } catch (err) { reportOnce(err); } continue; }
      if (e.state === 'dead') {
        e.dyingT -= dt;
        // the shell shrinks over 0.35 s while sinking 0.2 m
        const k = clamp(e.dyingT / DIE_T, 0, 1);
        // 殻が一度ふくらみ、細く上へのびて光にほどける
        const w = k > 0.75 ? 1 + (1 - k) * 0.6 : 1.15 * k / 0.75;
        e.model.root.scale.set(Math.max(0.01, w), Math.max(0.01, 1 + (1 - k) * 0.5), Math.max(0.01, w));
        e.model.root.position.y = e.dieY + 0.35 * (1 - k) * (1 - k);
        if (e.deathFx > 0) {
          e.deathFx -= dt;
          if (e.deathFx <= 0) {
            FX_SHARD.count = 6 + (e.shardsDropped || 0);
            fx(ctx, 'shard', e.corePos, FX_SHARD);
            flash(ctx, e.corePos, FX_FLASH);
          }
        }
        if (e.dyingT <= 0 && e.deathFx <= 0) removeEnemy(e);
        continue;
      }
      // far from the player → retire (the group remembers its spawn)
      const dx = px - e.pos.x, dz = pz - e.pos.z, d = Math.hypot(dx, dz);
      if (d > DESPAWN_R && !e.group && !e.tag) { removeEnemy(e); continue; }
      tickStatus(e, dt);
      if (e.state === 'dead') continue;
      // caught inside a fire's reach (a camp was lit next to it): the fire drives it off
      if (SZ && safeAware(e) && SZ.at(e.pos.x, e.pos.z, -1.5)) { banish(e); continue; }
      // a strong blow freezes it for a moment (hit-stop: no extra draw calls)
      if (e.hitStopT > 0) { e.hitStopT -= dt; continue; }
      airTick(e, dt);
      think(e, dt, d, dx, dz, notice);
      moveEnemy(e, dt);
      placeModel(e, dt);
    }
    deaths.update(dt);
    separate();
    boltsTick(dt);
    teleTick(dt);
    shadowsTick();
    goldTick();
  }

  // ── fire safe zones (safezones.js): world groups and encounters keep out; the boss and its wisps do not ──
  let SZ = null, playerSafe = false;
  function safeAware(e) { return !e.ctrl && !e.def.boss && !e.def.king; }
  /** may not start a chase now (the player stands in a town/fire safe zone, or it just recoiled) */
  function noChase(e) { return safeAware(e) && (playerSafe || e.recoilT > 0); }
  /** reached a fire's edge: a hiss and a puff, a hop back, and home */
  function recoil(e, z) {
    cancelAttack(e);
    e.recoilT = 5;
    const ux = e.pos.x - z.x, uz = e.pos.z - z.z, L = Math.hypot(ux, uz) || 1;
    e.vel.x = ux / L * 3.5; e.vel.z = uz / L * 3.5;
    e.yaw = yawTo(ux, uz);
    fx(ctx, 'smoke', e.center, FX_RECOIL);
    fx(ctx, 'ember', e.center, FX_EMBER);
    emit(ctx, 'enemy:recoil', { id: e.id, type: e.type, pos: e.center, zone: z.id });
    setState(e, 'return');
  }
  function banish(e) {
    fx(ctx, 'poof', e.center, FX_POOF);
    emit(ctx, 'enemy:recoil', { id: e.id, type: e.type, pos: e.center, banished: true });
    removeEnemy(e);
  }

  function tickStatus(e, dt) {
    if (e.recoilT > 0) e.recoilT -= dt;
    if (e.hurtT > 0) { e.hurtT -= dt; if (e.hurtT <= 0) e.model.setHurt(false); }
    if (e.meltT > 0) { e.meltT -= dt; if (e.meltT <= 0) e.model.setMelt(false); }
    if (e.flipT > 0) e.flipT -= dt;
    if (e.atkCd > 0) e.atkCd -= dt;
    if (e.guardT > 0) e.guardT = Math.max(0, e.guardT - dt);
    if (e.guardCd > 0) e.guardCd = Math.max(0, e.guardCd - dt);
    if (e.chainResetT > 0) { e.chainResetT -= dt; if (e.chainResetT <= 0) e.hitsChain = 0; }
    if (e.freezeT > 0) {
      e.freezeT = Math.max(0, e.freezeT - dt);
      if (frame % 18 === 0) fx(ctx, 'shard', e.center, { count: 2, color: 0x7ef2ff, speed: 0.8 });
    }
    // fire: 2/s for 3 s; water puts it out; touching fire zones ignites
    if (e.burnT > 0) {
      e.burnT -= dt; e.burnTick += dt;
      e.firePos.copy(e.center);
      if (e.burnTick >= 1) { e.burnTick -= 1; damageEnemy(e, 2, 'fire', null); fx(ctx, 'ember', e.center, FX_EMBER); }
      const w = ctx.world;
      if (w && typeof w.waterDepthAt === 'function' && w.waterDepthAt(e.pos.x, e.pos.z) > 0.25) e.burnT = 0;
      if (e.burnT <= 0) setFire(e, false);
    } else if (e.type !== 'wisp' && (frame + e.spheres.length) % 6 === 0) {
      const Z = ctx.zones;
      if (Z && typeof Z.query === 'function') {
        _zones.length = 0;
        try { Z.query('fire', e.center, e.def.radius || 0.4, _zones); } catch (err) { _zones.length = 0; }
        for (const z of _zones) {
          if (z.owner === 'enemy:' + e.id) continue;
          if (e.type === 'thornling') { damageEnemy(e, e.hp, 'fire', null); break; }
          if (e.type === 'rimeguard') { e.meltT = 8; e.model.setMelt(true); }
          igniteEnemy(e); break;
        }
      }
    }
    // knockback velocity decays
    if (e.vel.x || e.vel.z) {
      e.vel.multiplyScalar(Math.exp(-dt * 6));
      if (Math.abs(e.vel.x) + Math.abs(e.vel.z) < 0.02) e.vel.set(0, 0, 0);
    }
  }

  function think(e, dt, d, dx, dz, notice) {
    if (e.freezeT > 0) {
      e.speedNow = 0;
      e.strafe = 0;
      return;
    }
    e.t += dt;
    const def = e.def;
    const yawToP = yawTo(dx, dz);
    e.speedNow = 0;
    const leashD = Math.hypot(e.pos.x - e.home.x, e.pos.z - e.home.z);
    switch (e.state) {
      case 'sleep':
        if (d < notice * 0.5 && !noChase(e)) setState(e, 'notice');
        break;
      case 'idle':
      case 'wander': {
        if (d < notice && !(G.vitals && G.vitals.dead) && !noChase(e)) { setState(e, 'notice'); break; }
        e.wanderT -= dt;
        if (e.wanderT <= 0) {
          e.wanderT = 3 + rnd() * 4;
          const a = rnd() * Math.PI * 2, r = Math.min(8, e.home.r || 6) * rnd();
          e.wx = e.home.x + Math.cos(a) * r; e.wz = e.home.z + Math.sin(a) * r;
          e.state = rnd() < 0.6 ? 'wander' : 'idle';
        }
        if (e.state === 'wander') {
          const wx = e.wx - e.pos.x, wz = e.wz - e.pos.z;
          if (Math.hypot(wx, wz) > 0.6) { turnTo(e, yawTo(wx, wz), dt); e.speedNow = def.speed * 0.35; }
        }
        break;
      }
      case 'notice':
        if (noChase(e)) { setState(e, 'return'); break; }
        turnTo(e, yawToP, dt * 1.5);
        if (e.t > (def.light ? 0.25 : 0.45)) setState(e, 'chase');
        break;
      case 'return': {
        const hx = e.home.x - e.pos.x, hz = e.home.z - e.pos.z;
        if (Math.hypot(hx, hz) < 1.5) { e.hp = e.maxHp; setState(e, 'idle'); break; }
        turnTo(e, yawTo(hx, hz), dt);
        e.speedNow = def.speed * 0.8;
        if (d < notice * 0.5 && leashD < LEASH * 0.6 && !noChase(e)) setState(e, 'chase');
        break;
      }
      case 'chase': {
        if (G.vitals && G.vitals.dead) { setState(e, 'return'); break; }
        if (!def.king && (leashD > LEASH || d > notice * 2.2)) { releaseToken(e); setState(e, 'return'); break; }
        if (e.burrowed === false && def.burrows && e.t > 0.2 && d > def.keep + 3) e.burrowed = true;
        const dyP = (ctx.player && ctx.player.pos ? ctx.player.pos.y : e.pos.y) - e.pos.y;
        const reachY = e.type === 'wisp' ? 12 : e.type === 'rimeguard' ? 3.2 : 2.2;
        const atk = Math.abs(dyP) <= reachY ? pickAttack(e, d) : null;
        const canToken = e.token || attackers.size < MAX_ATTACKERS;
        if (canToken && d < (def.attacks[0].range ? def.attacks[0].range[1] : 3) + 3) takeToken(e);
        else if (e.token && d > def.keep + 6) releaseToken(e);
        const want = canToken ? def.keep : Math.max(def.keep, 4.4);
        turnTo(e, yawToP, dt);
        // Active dueling footwork: circle & raise shield guard between attacks!
        if (def.canGuard && e.guardT <= 0 && e.guardCd <= 0 && d < 4.5 && e.atkCd > 0.4) {
          e.guardT = 1.9;
          e.guardCd = 5.2;
        }
        if (d > want + 0.3) {
          e.speedNow = def.speed * (d > want + 4 ? 1.05 : 0.78);
          if (def.nimble && d < 6.5) e.strafe = 0.55 * e.side;
        } else if (d < want - 0.7 && !def.boss) {
          e.speedNow = -def.speed * 0.45;
          if (def.nimble) e.strafe = 0.75 * e.side;
        } else {
          e.speedNow = 0;
          e.strafe = (canToken ? 0.65 : 0.85) * e.side;
        }
        if (atk && e.token && e.atkCd <= 0 && Math.abs(angDiff(e.yaw, yawToP)) < 35 * DEG && !(safeAware(e) && playerSafe)) {
          e.guardT = 0;
          startWindup(e, atk, d, dx, dz);
        }
        if (safeAware(e) && playerSafe && e.speedNow < def.speed * 0.3) {
          e.zoneWaitT += dt;
          if (e.zoneWaitT > 2.0) { e.zoneWaitT = 0; e.recoilT = 4; releaseToken(e); setState(e, 'return'); }
        } else e.zoneWaitT = 0;
        break;
      }
      case 'windup':
        windupTick(e, dt, d, dx, dz);
        break;
      case 'attack':
        attackTick(e, dt, d);
        break;
      case 'recover':
        if (e.type === 'wisp' || e.type === 'lurker') turnTo(e, yawToP, dt * 0.6);
        // a chained blow (husk: sweep → 0.5 s → slam) follows if you are still in reach
        if (e.chainNext && e.t >= e.chainGap) {
          const nx = e.chainNext; e.chainNext = null;
          if (d >= (nx.range ? nx.range[0] : 0) && d <= (nx.range ? nx.range[1] : 2) + 0.5 && !(safeAware(e) && playerSafe)) {
            turnTo(e, yawToP, 1); startWindup(e, nx, d, dx, dz); break;
          }
        }
        if (e.t > (e.atk && e.atk.recover ? e.atk.recover : 0.8)) {
          releaseToken(e);
          e.model.setDanger(false);
          e.atk = null;
          setState(e, 'chase');
        }
        break;
      case 'stagger':
        e.staggerT -= dt;
        if (e.staggerT <= 0) { e.flipT = 0; setState(e, 'chase'); }
        break;
      case 'break':                                  // 崩れ: kneeling, open to a counter
        e.breakT -= dt;
        // off balance it lurches up to 0.5 m toward you as it goes down (keeps the counter in reach)
        if (e.breakDur - e.breakT < 0.3 && d > 1.35 && e.type !== 'lurker' && e.type !== 'wisp') { turnTo(e, yawToP, dt); e.speedNow = Math.min(1.8, (d - 1.3) / 0.3); }
        if (e.breakT <= 0) { e.flipT = 0; emit(ctx, 'enemy:break', { id: e.id, type: e.type, duration: 0 }); setState(e, 'chase'); }
        break;
    }
  }

  const _ok = [];
  function pickAttack(e, d) {
    const atks = e.def.attacks;
    if (!atks || !atks.length) return null;
    const ok = _ok;
    ok.length = 0;
    for (const a of atks) if (d >= (a.range ? a.range[0] : 0) && d <= (a.range ? a.range[1] : 2)) ok.push(a);
    if (!ok.length) return null;
    if (ok.length === 1) return ok[0];
    if (!e.nextAtk || !ok.includes(e.nextAtk)) e.nextAtk = ok[Math.floor(rnd() * ok.length)];
    return e.nextAtk;
  }

  function startWindup(e, atk, d, dx, dz) {
    const pl = ctx.player;
    e.atk = atk;
    e.nextAtk = null;
    setState(e, 'windup');
    e.wu = atk.windup;
    e.cued = false;
    // DESIGN_V2 §4.6: the first husk you meet after taking up the shield gives its first two blows 1.4 s
    if (e.type === 'husk' && !e.ctrl) {
      const F = G.quest ? G.quest.flags : null;
      if (F && !F.mercyHusk && G.inventory && G.inventory.has('shield')) { F.mercyHusk = e.id; e.mercy = 2; }
      if (e.mercy > 0) { e.wu = Math.max(e.wu, 1.4); e.mercy--; if (!e.mercy && F) F.mercyHusk = 'done'; e.mercyCue = true; } else e.mercyCue = false;
    }
    const chainDef = atk.chain ? e.def.attacks.find((a) => a.id === atk.chain) : null;
    e.chainPlan = chainDef || null; e.chainGapPlan = atk.chainGap || 0.5;
    e.model.setDanger(true);
    const seated = !!setting(ctx, 'seated', false);
    const stand = (pl && pl.standHeight) || 1.6;
    const gy = pl && pl.pos ? pl.pos.y : heightAt(ctx, e.pos.x, e.pos.z);
    e.aimYaw = yawTo(dx, dz);
    let kind = atk.kind;
    if (kind === 'high' && seated) kind = 'sphere';     // seated play: ducks become shield-able hits (§2.5)
    e.atkKind = kind;
    if (kind === 'high') {
      // the hit line sits just above the player's own duck threshold (0.78, or 0.86 for the shallow setting)
      const duckK = setting(ctx, 'duckDepth', 'normal') === 'shallow' ? 0.86 : 0.78;
      e.shapeHigh.y = gy + stand * (duckK + 0.02);
      telegraphShow(e, 'high', { x: e.pos.x, y: e.shapeHigh.y, z: e.pos.z, yaw: e.aimYaw, reach: (atk.range ? atk.range[1] : 2.3) + 0.2, arc: (atk.arc || 80) + 24, dur: e.wu });
    } else if (kind === 'line') {
      const len = atk.length || (d + (atk.extra || 2));
      const ux = Math.sin(e.aimYaw), uz = -Math.cos(e.aimYaw);
      const sx = e.pos.x + ux * (e.def.radius * 0.6), sz = e.pos.z + uz * (e.def.radius * 0.6);
      Object.assign(e.shapeLine, { x0: sx, z0: sz, x1: sx + ux * len, z1: sz + uz * len, halfWidth: LINE_HALF });
      telegraphShow(e, 'line', { ...e.shapeLine, dur: e.wu });
      if (e.type === 'lurker') { e.burrowed = false; fx(ctx, 'dust', e.pos, { count: 18, color: 0xe8b27a, speed: 1.6 }); }
    } else if (kind === 'sphere') {
      const c = e.shapeSphere.center;
      if (e.type === 'thornling') {
        c.set(pl.pos.x, gy + 0.45, pl.pos.z);
        e.shapeSphere.radius = atk.hitR || 0.16;
        telegraphShow(e, 'sphere', { x: c.x, z: c.z, radius: 0.55, dur: e.wu });
      } else if (e.type === 'wisp') {
        const b = spawnBolt(e, e.center, atk.hitR || 0.2);
        e.boltIdx = b ? b.i : -1;
      } else {
        // seated replacement of a high attack: a chest-height blow you block or lean away from
        if (pl.body && pl.body.chestPos) c.copy(pl.body.chestPos); else c.set(pl.pos.x, gy + stand * 0.7, pl.pos.z);
        e.shapeSphere.radius = 0.2;
        telegraphShow(e, 'sphere', { x: c.x, z: c.z, radius: 0.5, dur: e.wu });
      }
    }
    emit(ctx, 'enemy:telegraph', { id: e.id, type: e.type, attack: atk.id, kind, duration: e.wu, pos: e.pos, heavy: !!atk.heavy });
  }

  function windupTick(e, dt, d, dx, dz) {
    const atk = e.atk;
    if (!atk) { setState(e, 'chase'); return; }
    if (safeAware(e) && playerSafe) { cancelAttack(e); setState(e, 'chase'); return; }   // no blows (or bolts) into a fire's reach
    // thornlings and wisps keep tracking a little; heavy blows are locked (fair dodges)
    if (e.type === 'wisp') turnTo(e, yawTo(dx, dz), dt);
    // the last 0.25 s: a small gold light at the striking arm and a high note — "push now"
    if (!e.cued && e.t >= e.wu - 0.25) {
      e.cued = true;
      emit(ctx, 'enemy:cue', { id: e.id, type: e.type, attack: atk.id, pos: cuePos(e, _v), mercy: !!e.mercyCue });
    }
    if (e.t >= e.wu) {
      setState(e, 'attack');
      emit(ctx, 'enemy:attack', { id: e.id, type: e.type, attack: atk.id });
      beginAttack(e, d);
    }
  }

  function beginAttack(e, d) {
    const atk = e.atk;
    const kind = e.atkKind;
    if (e.type === 'thornling') {
      e.leap = { x0: e.pos.x, z0: e.pos.z, x1: e.shapeSphere.center.x, z1: e.shapeSphere.center.z, t: 0, T: atk.leapTime || 0.38, resolved: false };
      return;
    }
    if (e.type === 'wisp') {
      const b = e.boltIdx >= 0 ? bolts[e.boltIdx] : null;
      if (b && b.active) launchBolt(b, atk.boltSpeed || 5);
      e.boltIdx = -1;
      clearTelegraph(e);
      return;
    }
    if (e.type === 'lurker' || atk.dash) {
      e.charge = { t: 0, dist: 0, max: Math.hypot(e.shapeLine.x1 - e.shapeLine.x0, e.shapeLine.z1 - e.shapeLine.z0), resolved: false };
      return;
    }
    // instant blows: husk sweep / slam, rimeguard beam / quake
    const pl = ctx.player;
    let inReach = Math.abs(pl.pos.y - e.pos.y) <= (e.type === 'rimeguard' ? 3.2 : 2.2);
    if (kind === 'high') {
      const reach = (atk.range ? atk.range[1] : 2.3) + 0.35;
      const pdx = pl.pos.x - e.pos.x, pdz = pl.pos.z - e.pos.z;
      const off = Math.abs(angDiff(e.aimYaw, yawTo(pdx, pdz)));
      inReach = inReach && Math.hypot(pdx, pdz) <= reach && off <= ((atk.arc || 80) / 2 + 12) * DEG;
    }
    _from.copy(e.center);
    const shape = kind === 'high' ? e.shapeHigh : kind === 'line' ? e.shapeLine : e.shapeSphere;
    resolveAttack(e, shape, atk, _from, { inReach });
    if (kind === 'line') {
      fx(ctx, 'ring', _v.set((e.shapeLine.x0 + e.shapeLine.x1) / 2, e.pos.y, (e.shapeLine.z0 + e.shapeLine.z1) / 2), e.type === 'rimeguard' ? FX_RING_BIG : FX_RING);
      fx(ctx, 'dust', _v.set(e.shapeLine.x0 + (e.shapeLine.x1 - e.shapeLine.x0) * 0.4, e.pos.y, e.shapeLine.z0 + (e.shapeLine.z1 - e.shapeLine.z0) * 0.4), { count: 14, speed: 2 });
    } else if (kind === 'high') {
      fx(ctx, 'gust', _v.copy(e.center), { count: 8, dir: _v2.set(Math.sin(e.aimYaw), 0, -Math.cos(e.aimYaw)), speed: 4 });
    }
    clearTelegraph(e);
  }

  function attackTick(e, dt, d) {
    const atk = e.atk;
    if (!atk) { setState(e, 'chase'); return; }
    if (e.leap) {
      const L = e.leap;
      L.t += dt;
      const k = clamp(L.t / L.T, 0, 1);
      e.pos.x = L.x0 + (L.x1 - L.x0) * k;
      e.pos.z = L.z0 + (L.z1 - L.z0) * k;
      e.hop = Math.sin(k * Math.PI) * 0.55;
      if (!L.resolved && k >= 0.8) {
        L.resolved = true;
        _from.copy(e.center);
        resolveAttack(e, e.shapeSphere, atk, _from, { inReach: Math.abs(ctx.player.pos.y - e.pos.y) <= 2.2 });
        clearTelegraph(e);
      }
      if (k >= 1) { e.hop = 0; e.leap = null; e.atkCd = atk.cooldown; setState(e, 'recover'); }
      return;
    }
    if (e.charge) {
      const C = e.charge, sp = atk.chargeSpeed || 10;
      const ux = Math.sin(e.aimYaw), uz = -Math.cos(e.aimYaw);
      const step = sp * dt;
      const nx = e.pos.x + ux * step, nz = e.pos.z + uz * step;
      const w = ctx.world;
      const blocked = w && typeof w.isBlocked === 'function' && w.isBlocked(nx, nz, 0.5);
      if (blocked && atk.dash) { e.charge = null; e.atkCd = atk.cooldown; clearTelegraph(e); setState(e, 'recover'); return; }
      if (blocked) {   // slams into a rock: flips over, belly exposed
        fx(ctx, 'spark', e.center, { count: 14, color: 0xfffbe8 });
        clearTelegraph(e);
        flip(e);
        return;
      }
      e.pos.x = nx; e.pos.z = nz;
      C.dist += step;
      if ((C.t += dt) > 0.05 && (frame & 1)) fx(ctx, 'dust', e.pos, FX_DUST3);
      // resolve when the charge passes the player's position along the line
      if (!C.resolved) {
        const pl = ctx.player;
        const along = (pl.pos.x - e.shapeLine.x0) * ux + (pl.pos.z - e.shapeLine.z0) * uz;
        if (C.dist + e.def.radius * 0.6 >= along - 0.3) {
          C.resolved = true;
          _from.copy(e.center);
          const r = resolveAttack(e, e.shapeLine, atk, _from, { inReach: Math.abs(pl.pos.y - e.pos.y) <= 2.2 });
          if (r === 'parry' || e.state !== 'attack') return;      // flipped already
        }
      }
      if (C.dist >= C.max) {
        e.charge = null; e.atkCd = atk.cooldown; clearTelegraph(e);
        if (!atk.dash) e.burrowed = true;
        setState(e, 'recover');
        if (atk.dash && e.chainPlan) { e.chainNext = e.chainPlan; e.chainGap = e.chainGapPlan; e.chainPlan = null; }
      }
      return;
    }
    if (e.t > 0.25) {
      e.atkCd = atk.cooldown;
      setState(e, 'recover');
      if (e.chainPlan) { e.chainNext = e.chainPlan; e.chainGap = e.chainGapPlan; e.chainPlan = null; e.atkCd = Math.max(e.atkCd, 0); }
    }
  }

  function turnTo(e, target, dt) {
    const turn = (e.def.turn || 4) * dt;
    const dd = angDiff(e.yaw, target);
    e.yaw += clamp(dd, -turn, turn);
  }

  function moveEnemy(e, dt) {
    let sp = e.speedNow;
    const strafe = e.strafe || 0;
    e.strafe = 0;
    let mx = 0, mz = 0;
    if (sp !== 0) { mx += Math.sin(e.yaw) * sp; mz += -Math.cos(e.yaw) * sp; }
    if (strafe) { mx += Math.cos(e.yaw) * strafe; mz += Math.sin(e.yaw) * strafe; }
    mx += e.vel.x; mz += e.vel.z;
    if (mx === 0 && mz === 0) return;
    let nx = e.pos.x + mx * dt, nz = e.pos.z + mz * dt;
    const w = ctx.world;
    if (w && typeof w.resolveCircle === 'function' && !e.def.float) {
      try { if (w.resolveCircle(nx, nz, e.def.radius, _res)) { nx = _res.x; nz = _res.z; } } catch (err) { /* ignore */ }
    }
    if (w && typeof w.waterDepthAt === 'function' && !e.def.float && w.waterDepthAt(nx, nz) > 0.9) { nx = e.pos.x; nz = e.pos.z; }
    if (SZ && safeAware(e)) {
      const z = SZ.at(nx, nz, e.def.radius);
      if (z && !SZ.at(e.pos.x, e.pos.z, e.def.radius - 0.05)) {
        nx = e.pos.x; nz = e.pos.z;
        if (e.state === 'chase' || e.state === 'notice' || e.state === 'recover') { recoil(e, z); return; }
        if (e.state === 'return') { e.home.x = e.pos.x; e.home.z = e.pos.z; }   // home within the fire's reach: wait here
        else e.wanderT = 0;
        e.vel.set(0, 0, 0);
        return;
      }
    }
    // stuck → slide sideways around the obstacle (no path finding, §5.4)
    const moved = Math.hypot(nx - e.pos.x, nz - e.pos.z);
    if (Math.abs(sp) > 0.2 && moved < Math.abs(sp) * dt * 0.3) {
      e.stuckT += dt;
      if (e.stuckT > 0.35) {
        const sx = Math.cos(e.yaw) * e.side * Math.abs(sp), sz = Math.sin(e.yaw) * e.side * Math.abs(sp);
        nx = e.pos.x + sx * dt; nz = e.pos.z + sz * dt;
        if (w && typeof w.resolveCircle === 'function') { try { if (w.resolveCircle(nx, nz, e.def.radius, _res)) { nx = _res.x; nz = _res.z; } } catch (err) { /* ignore */ } }
        if (e.stuckT > 2.5) { e.side = -e.side; e.stuckT = 0; }
      }
    } else e.stuckT = Math.max(0, e.stuckT - dt);
    e.pos.x = nx; e.pos.z = nz;
  }

  function separate() {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.state === 'dead' || a.ctrl) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.state === 'dead' || b.ctrl) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const min = (a.def.radius + b.def.radius) * 1.1;
        const d2 = dx * dx + dz * dz;
        if (d2 > 1e-6 && d2 < min * min) {
          const d = Math.sqrt(d2), push = (min - d) * 0.5;
          const ux = dx / d, uz = dz / d;
          if (!a.leap && !a.charge) { a.pos.x -= ux * push; a.pos.z -= uz * push; }
          if (!b.leap && !b.charge) { b.pos.x += ux * push; b.pos.z += uz * push; }
        }
      }
    }
  }

  // ── placing and animating the model ──
  function placeModel(e, dt) {
    const m = e.model, def = e.def;
    e.anim += dt;
    const ground = heightAt(ctx, e.pos.x, e.pos.z);
    e.pos.y = ground;
    let y = ground + (e.airY || 0);
    const r = m.root, spin = m.spin;
    const windK = e.state === 'windup' && e.atk ? clamp(e.t / (e.wu || e.atk.windup), 0, 1) : 0;
    switch (e.type) {
      case 'thornling': {
        // a springy bounce while rolling keeps it above the grass
        y += (e.hop || 0) + (Math.abs(e.speedNow) > 0.2 ? Math.abs(Math.sin(e.anim * 9)) * 0.12 : 0);
        const roll = (e.speedNow + (e.leap ? 6 : 0)) * dt / 0.2;
        spin.rotation.x -= roll;
        const sq = e.state === 'windup' ? 1 - 0.4 * windK : 1;
        spin.scale.set(1 + (1 - sq) * 0.6, sq, 1 + (1 - sq) * 0.6);
        if (e.state === 'windup') { spin.position.x = Math.sin(e.anim * 60) * 0.015; } else spin.position.x = 0;
        spin.position.y = 0.29 + (1 - sq) * -0.08;   // the ball rolls around its own center
        break;
      }
      case 'husk': {
        const walk = Math.abs(e.speedNow) > 0.1 ? 1 : 0;
        spin.rotation.z = Math.sin(e.anim * 4) * 0.05 * walk;
        y += Math.abs(Math.sin(e.anim * 4)) * 0.04 * walk;
        let ax = Math.sin(e.anim * 4) * 0.25 * walk + 0.05, ay = 0;
        if (e.atk && (e.state === 'windup' || e.state === 'attack' || e.state === 'recover')) {
          const at = e.state === 'attack' ? clamp(e.t / 0.2, 0, 1) : e.state === 'recover' ? 1 : 0;
          const back = e.state === 'recover' ? 1 - clamp(e.t / 0.6, 0, 1) : 1;
          if (e.atk.kind === 'high') {
            ax = 1.5 * Math.min(1, windK * 2) * back + (e.state !== 'windup' ? 1.5 * back : 0);
            ax = Math.min(ax, 1.5);
            ay = e.state === 'windup' ? 0.9 * windK : (0.9 - 2.0 * at) * back;
          } else {
            ax = e.state === 'windup' ? 3.0 * windK : (3.0 - 2.0 * at) * back + 0.05;
            spin.rotation.x = e.state === 'windup' ? 0.15 * windK : 0;
          }
        } else spin.rotation.x = 0;
        m.setArms(ax);
        e.armAx = ax;
        spin.rotation.y = ay;
        if (e.state === 'stagger') spin.rotation.x = -0.25 * Math.sin(Math.min(1, e.t * 4) * Math.PI);
        if (m.glow) m.glow.scale.setScalar(m.glowSize * (1 + 0.15 * Math.sin(e.anim * Math.PI * 1.6)));
        break;
      }
      case 'shade': m.animate(e, dt); break;
      case 'wisp': {
        y += def.float + Math.sin(e.anim * 2.1 + e.yaw) * 0.15;
        if (m.armsPivot) m.armsPivot.rotation.y += dt * 2.2;
        const s = 1 + (e.state === 'windup' ? 0.35 * windK : 0) + Math.sin(e.anim * 9) * 0.04;
        if (m.core) m.core.scale.setScalar(s);
        if (m.glow) m.glow.scale.setScalar(0.9 + 0.2 * Math.sin(e.anim * 5));
        break;
      }
      case 'lurker': {
        const wantRise = e.burrowed && e.flipT <= 0 ? 0 : 1;
        e.rise = damp(e.rise, wantRise, 0.18, dt);
        y += -0.72 * (1 - e.rise);
        // a sand trail every 0.15 s while it swims under the sand
        if (e.burrowed && Math.abs(e.speedNow) > 0.3) { e.dustT = (e.dustT || 0) - dt; if (e.dustT <= 0) { e.dustT = 0.15; fx(ctx, 'dust', e.pos, FX_DUST2); } }
        if (e.flipT > 0) {
          spin.rotation.z = damp(spin.rotation.z, Math.PI, 0.1, dt);
          y += 0.75;
        } else spin.rotation.z = damp(spin.rotation.z, 0, 0.1, dt);
        if (e.state === 'windup') spin.position.x = Math.sin(e.anim * 50) * 0.03; else spin.position.x = 0;
        break;
      }
      case 'rimeguard': {
        const walk = Math.abs(e.speedNow) > 0.1 ? 1 : 0;
        y += Math.abs(Math.sin(e.anim * 2.4)) * 0.06 * walk;
        let ax = Math.sin(e.anim * 2.4) * 0.15 * walk;
        spin.rotation.x = 0;
        if (e.atk && e.atk.id === 'quake' && (e.state === 'windup' || e.state === 'attack' || e.state === 'recover')) {
          ax = e.state === 'windup' ? 3.0 * windK : e.state === 'attack' ? 0.6 : 0.6 * (1 - clamp(e.t / 0.6, 0, 1));
        } else if (e.atk && e.atk.id === 'beam' && e.state === 'windup') {
          spin.rotation.x = -0.12 * windK;
        }
        m.setArms(ax);
        if (e.state === 'stagger') spin.rotation.x = -0.15 * Math.sin(Math.min(1, e.t * 3) * Math.PI);
        break;
      }
    }
    if (e.state === 'break' && e.type !== 'lurker') {
      // 崩れ: sinks to its knees and leans forward; arms hang
      const k = clamp((e.breakDur - e.breakT) / 0.25, 0, 1);
      if (e.type === 'wisp') y -= 0.9 * k;
      else if (e.type === 'thornling') { spin.scale.set(1.25, 0.7, 1.25); }
      else { y -= (e.type === 'rimeguard' ? 0.7 : 0.38) * k; spin.rotation.x = 0.32 * k; if (m.setArms) m.setArms(0.15); }
    }
    if (e.tumble) { spin.rotation.x = e.tumble * -1.1; y += Math.abs(e.tumble) * 0.35; }
    // 当たった直後は、体がびくっと縮んでのびる
    const hk = e.hurtT > 0 ? e.hurtT / 0.08 : 0;
    r.position.set(e.pos.x, y, e.pos.z);
    r.rotation.y = -e.yaw;
    r.scale.set(1 + 0.12 * hk, 1 - 0.1 * hk, 1 + 0.12 * hk);
    // hit spheres follow the model (local offsets rotated by yaw)
    const cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
    for (const s of e.spheres) {
      let oy = s.oy, oz = s.oz;
      if (e.type === 'lurker' && e.flipT > 0) { oy = 0.9 - oy + 0.75; }
      s.c.set(e.pos.x + s.ox * cy - oz * sy, y + oy - (e.type === 'wisp' ? 0 : 0), e.pos.z + s.ox * sy + oz * cy);
      if (e.type === 'wisp') s.c.y = y;
    }
    e.center.set(e.pos.x, y + (e.type === 'wisp' ? 0 : def.center), e.pos.z);
  }

  /** the tip of the striking arm / horn (for the "now" light) */
  function cuePos(e, out) {
    const fx_ = Math.sin(e.yaw), fz = -Math.cos(e.yaw);
    switch (e.type) {
      case 'husk': {
        // the right claw: (0.44, -1.04, 0) below the shoulder pivot (0, 1.42, 0), swung by the arm angle
        const ax = e.armAx || 0, sp = e.model && e.model.spin;
        if (sp) { sp.updateWorldMatrix(true, false); return sp.localToWorld(out.set(0.44, 1.42 - 1.04 * Math.cos(ax), -1.04 * Math.sin(ax))); }
        return out.set(e.pos.x + fx_ * 0.6, e.pos.y + 1.5, e.pos.z + fz * 0.6);
      }
      case 'shade': if (e.model.sw) return e.model.sw.localToWorld(out.set(0, 0.95, 0)); return out.copy(e.center);
      case 'rimeguard': return out.set(e.pos.x + fx_ * 1.1, e.pos.y + 2.5, e.pos.z + fz * 1.1);
      case 'lurker': return out.set(e.pos.x + fx_ * 1.0, e.pos.y + 0.5, e.pos.z + fz * 1.0);
      case 'wisp': { const b = e.boltIdx >= 0 ? bolts[e.boltIdx] : null; return b && b.active ? out.copy(b.pos) : out.copy(e.center); }
      default: return out.set(e.center.x + fx_ * 0.3, e.center.y + 0.2, e.center.z + fz * 0.3);
    }
  }
  /** one gold glow: the target on a broken Nagi's core (pulsing faster as the break runs out), else the "now" light */
  let goldOverride = null;
  function goldTick() {
    if (!gold) return;
    if (goldOverride) { gold.position.copy(goldOverride); gold.scale.setScalar(0.5 * (1 + 0.2 * Math.sin(performance.now() / 1000 * 10))); gold.visible = true; return; }
    let best = null, cue = null;
    for (const e of list) {
      if (e.state === 'break' && !e.countered && (!best || e.breakT > best.breakT)) best = e;
      else if (!cue && e.state === 'windup' && e.cued) cue = e;
    }
    if (best) {
      const k = clamp(best.breakT / (best.breakDur || BREAK_T), 0, 1);
      const hz = 1.6 + (1 - k) * 4;
      gold.position.copy(best.coreWorld || best.center);
      if (best.type === 'lurker') gold.position.y += 0.35;
      gold.scale.setScalar(0.42 * (1 + 0.25 * Math.sin(performance.now() / 1000 * Math.PI * 2 * hz)));
      gold.visible = true;
    } else if (cue) {
      cuePos(cue, gold.position);
      gold.scale.setScalar(0.6);
      gold.visible = true;
    } else gold.visible = false;
  }

  function shadowsTick() {
    if (!shadows) return;
    let n = 0;
    for (const e of list) {
      if (n >= MAX_SHADOWS) break;
      if (e.ctrl || (e.state === 'dead' && e.dyingT < 0.3)) continue;
      if (e.type === 'lurker' && e.rise < 0.3) continue;
      const r = (e.def.radius || 0.4) * (e.type === 'wisp' ? 1.2 : 1.6);
      _s.set(r, 1, r);
      _v.set(e.pos.x, e.pos.y + 0.04, e.pos.z);
      _m4.compose(_v, _q.identity(), _s);
      shadows.setMatrixAt(n++, _m4);
    }
    shadows.count = n;
    if (n) shadows.instanceMatrix.needsUpdate = true;
  }

  function playerPosInto(out) {
    const pl = ctx.player;
    if (pl && pl.pos) return out.copy(pl.pos);
    if (ctx.camera) { ctx.camera.getWorldPosition(out); return out; }
    return out.set(0, 0, 0);
  }

  function blastNow(bl) {
    for (const e of list) {
      if (e.state === 'dead') continue;
      if (Math.abs(e.blastFrame - bl.frame) <= 2) continue;   // items already hit it through onHit
      const d = e.center.distanceTo(bl.pos);
      if (d > bl.radius + (e.def.radius || 0.4)) continue;
      const k = clamp(1 - d / bl.radius, 0, 1);
      const dmg = Math.round(4 + (bl.damage - 4) * k);
      _dir.subVectors(e.center, bl.pos).setY(0).normalize();
      if (e.ctrl && e.ctrl.onHit) e.ctrl.onHit(e, { source: 'player', itemId: 'bomb', type: 'blast', damage: dmg, element: 'none', point: e.center, dir: _dir, part: 'body' });
      else { damageEnemy(e, dmg, 'bomb', { dir: _dir }); gustPush(e, _dir, 1.5); }
    }
  }

  function resetAll() {
    clearBolts();
    for (const e of list.slice()) {
      if (e.ctrl) { if (e.ctrl.reset) e.ctrl.reset(e); continue; }
      if (e.state === 'dead') continue;
      cancelAttack(e);
      e.pos.set(e.home.x, heightAt(ctx, e.home.x, e.home.z), e.home.z);
      e.hp = e.maxHp; e.burnT = 0; setFire(e, false); e.staggerT = 0; e.flipT = 0;
      e.state = 'idle'; e.t = 0; e.alerted = false; e.vel.set(0, 0, 0);
      e.atkCd = 2.5;
      placeModel(e, 0);
    }
    attackers.clear();
    tg.hideAll();
  }

  let reported = false;
  function reportOnce(err) {
    if (reported) return;
    reported = true;
    try { (window.AW && window.AW.errors || []).push('game.enemies: ' + (err && err.message)); } catch (e2) { /* ignore */ }
  }

  // ── events from other modules ──
  ctx.events?.on?.('explosion', (e) => {
    if (!e || !e.pos) return;
    pendingBlasts.push({ pos: e.pos.clone ? e.pos.clone() : new THREE.Vector3(e.pos.x, e.pos.y, e.pos.z), radius: e.radius || 4, damage: e.damage || 14, frame });
  });
  ctx.events?.on?.('gust', (g) => {
    if (!g || !g.pos || !g.dir) return;
    const R = g.radius || 6;
    for (const e of list) {
      if (e.state === 'dead' || e.ctrl) continue;
      _v.subVectors(e.center, g.pos);
      const d = _v.length();
      if (d > R) continue;
      _v.normalize();
      if (_v.dot(g.dir) < Math.cos(35 * DEG) && d > 1) continue;
      gustPush(e, g.dir, g.strength ?? 1);
    }
    for (const b of bolts) {
      if (!b.active || b.reflected) continue;
      _v.subVectors(b.pos, g.pos);
      if (_v.length() < R && _v.normalize().dot(g.dir) > Math.cos(35 * DEG)) reflectBolt(b);
    }
  });
  ctx.events?.on?.('time:phase', (p) => { if (p && p.phase === 'dawn') api.onDawn(); });

  return api;
}
