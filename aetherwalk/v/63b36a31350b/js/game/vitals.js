// js/game/vitals.js — HP, Tailwind Stamina, MP (Magic), Leveling (Lv 1..20, EXP), Gold & Shop Upgrades.
import { clamp, emit, setting, toast } from './util.js';
import { t } from '../core/i18n.js';

export const BASE_HP = 12, MAX_HP_CAP = 52, BASE_STAMINA = 100, BASE_MP = 100, MAX_LEVEL = 20;

export function expForLevel(lv) {
  return Math.round(55 * Math.pow(1.26, Math.max(0, lv - 1)));
}

export function createVitals(ctx, G) {
  let sHp = -1, sMax = -1, sSt = -1, sStMax = -1, sTier = -1, sMp = -1, sMpMax = -1, sLv = -1, sExp = -1, sGold = -1;
  let regenT = 0, stillT = 0;

  const v = {
    hp: BASE_HP, maxHp: BASE_HP,
    mp: BASE_MP, maxMp: BASE_MP,
    stamina: 0, maxStamina: BASE_STAMINA,
    level: 1, exp: 0, expNext: expForLevel(1),
    gold: 60,
    upgrades: { weapon: 0, shield: 0, ring: 0, boots: 0 },
    tier: 0, speedMul: 1, damageMul: 1, spellMul: 1,
    invulnerable: false, invulnT: 0, god: false, frostT: 0, blessT: 0, dead: false,

    damage(amount, info = {}) {
      if (v.dead || !(amount > 0)) return 0;
      if (v.god || v.invulnT > 0) return 0;
      const defMul = Math.max(0.55, 1 - (v.upgrades.shield || 0) * 0.14);
      let a = Math.max(1, Math.round(amount * defMul));
      if (v.blessT > 0) a = Math.max(1, Math.ceil(a / 2));
      a = Math.min(a, v.hp);
      v.hp -= a;
      v.invulnT = 1.0;
      v.invulnerable = true;
      const dir = info.dir || null;
      emit(ctx, 'player:damage', { amount: a, hp: v.hp, source: info.source || 'enemy', type: info.type || 'hit', dir, enemyId: info.enemyId ?? null });
      if (dir && setting(ctx, 'knockback', true) && ctx.player && typeof ctx.player.addImpulse === 'function') {
        const k = info.knock ?? 2.2;
        const l = Math.hypot(dir.x, dir.z) || 1;
        try { ctx.player.addImpulse(dir.x / l * k, dir.z / l * k); } catch (e) { /* ignore */ }
      }
      if (v.hp <= 0) { v.hp = 0; G.die && G.die(info); }
      sig();
      return a;
    },
    heal(n) {
      if (v.dead) return 0;
      const before = v.hp;
      v.hp = clamp(v.hp + (n === 'full' ? v.maxHp : n), 0, v.maxHp);
      const d = v.hp - before;
      if (d > 0) emit(ctx, 'player:heal', { amount: d, hp: v.hp });
      sig();
      return d;
    },
    addMp(n) {
      if (n === 'full') v.mp = v.maxMp;
      else v.mp = clamp(v.mp + n, 0, v.maxMp);
      sig();
    },
    spendMp(n) {
      if (v.mp + 1e-6 < n) return false;
      v.mp = Math.max(0, v.mp - n);
      sig();
      return true;
    },
    addGold(n) {
      if (!(n > 0)) return 0;
      v.gold = Math.min(99999, Math.round(v.gold + n));
      emit(ctx, 'player:gold', { amount: n, gold: v.gold });
      sig();
      return n;
    },
    spendGold(n) {
      if (!(n >= 0) || v.gold < n) return false;
      v.gold -= Math.round(n);
      emit(ctx, 'player:gold', { amount: -n, gold: v.gold });
      sig();
      return true;
    },
    gainExp(amount) {
      if (!(amount > 0)) return false;
      if (v.level >= MAX_LEVEL) {
        v.exp = v.expNext;
        sig();
        return false;
      }
      v.exp += Math.round(amount);
      let leveled = false;
      while (v.level < MAX_LEVEL && v.exp >= v.expNext) {
        v.exp -= v.expNext;
        v.level += 1;
        v.expNext = expForLevel(v.level);
        leveled = true;
      }
      if (v.level >= MAX_LEVEL) v.exp = v.expNext;
      if (leveled) {
        v.refreshCaps();
        v.hp = v.maxHp;
        v.mp = v.maxMp;
        emit(ctx, 'player:levelup', { level: v.level, maxHp: v.maxHp, maxMp: v.maxMp });
        toast(ctx,
          t(ctx, `LEVEL UP! Lv.${v.level} になった！`, `LEVEL UP! Reached Lv.${v.level}!`),
          t(ctx, `最大HP ${v.maxHp} · 最大MP ${v.maxMp} · 攻撃＆魔法パワー上昇！`, `Max HP ${v.maxHp} · Max MP ${v.maxMp} · Attack & Magic Up!`),
          'quest', 4200, 'levelup');
      }
      sig();
      return leveled;
    },
    addStamina(n) {
      if (n === 'full') v.stamina = v.maxStamina;
      else v.stamina = clamp(v.stamina + n, 0, v.maxStamina);
      tier();
    },
    spendStamina(n) {
      if (v.stamina + 1e-6 < n) return false;
      v.stamina = Math.max(0, v.stamina - n);
      tier();
      return true;
    },
    /** Recompute max HP, max MP, max Stamina, and combat multipliers from Level + Pearls + Seeds + Upgrades. */
    refreshCaps() {
      const inv = G.inventory;
      const pearls = inv ? inv.count('pearl') : 0;
      const seeds = G.quest ? G.quest.seeds.length : 0;
      const lvHp = Math.max(0, v.level - 1) * 2;
      const newMax = clamp(BASE_HP + 4 * pearls + lvHp, BASE_HP, MAX_HP_CAP);
      if (newMax > v.maxHp) v.hp += newMax - v.maxHp;
      v.maxHp = newMax;
      v.hp = Math.min(v.hp, v.maxHp);

      const newMaxMp = BASE_MP + Math.max(0, v.level - 1) * 10 + (v.upgrades.ring || 0) * 20;
      if (newMaxMp > v.maxMp) v.mp += newMaxMp - v.maxMp;
      v.maxMp = newMaxMp;
      v.mp = Math.min(v.mp, v.maxMp);

      v.maxStamina = BASE_STAMINA + 10 * Math.min(6, Math.floor(seeds / 4));
      v.stamina = Math.min(v.stamina, v.maxStamina);
      v.expNext = expForLevel(v.level);
      tier();
      sig();
    },
    reviveFull() { v.dead = false; v.hp = v.maxHp; v.mp = v.maxMp; v.invulnT = 2.0; sig(); },
    update(dt) {
      if (dt <= 0) { sig(); return; }
      if (v.invulnT > 0) { v.invulnT -= dt; v.invulnerable = v.invulnT > 0 || v.god; } else v.invulnerable = v.god;
      if (v.frostT > 0) v.frostT -= dt;
      if (v.blessT > 0) v.blessT -= dt;
      const pl = ctx.player;
      if (pl && pl.gliding) v.stamina = Math.max(0, v.stamina - 4 * dt);
      const moving = !!(pl && (pl.moving || pl.speed > 0.3));
      stillT = moving ? 0 : stillT + dt;
      if (stillT > 4 && v.frostT <= 0 && !(pl && pl.gliding)) v.stamina = Math.max(0, v.stamina - 2 * dt);

      // Smooth MP regeneration (faster inside safe towns!)
      const inTown = !!(G.safe && G.safe.playerZone);
      const mpRegen = (inTown ? 14 : 6.0) * (1 + (v.upgrades.ring || 0) * 0.25);
      if (!v.dead && v.mp < v.maxMp) v.mp = Math.min(v.maxMp, v.mp + mpRegen * dt);

      tier();
      if (v.tier >= 2 && !v.dead) {
        regenT += dt;
        if (regenT >= 10) { regenT = 0; if (v.hp < v.maxHp) v.heal(1); }
      } else regenT = 0;
      sig();
    },
  };

  function tier() {
    const tr = v.stamina >= 100 - 1e-6 ? 2 : v.stamina >= 50 ? 1 : 0;
    v.tier = tr;
    const bootMul = 1 + (v.upgrades.boots || 0) * 0.10;
    v.speedMul = (tr === 2 ? 1.15 : tr === 1 ? 1.08 : 1.0) * bootMul;
    if (G.towers && G.towers.liftLock) v.speedMul = 0.001;
    if (G.boss && G.boss.active && G.boss.phase === 2) v.speedMul = 0.001;

    const lvAtk = 1 + Math.max(0, v.level - 1) * 0.12;
    const wepMul = 1 + (v.upgrades.weapon || 0) * 0.22;
    v.damageMul = (tr === 2 ? 1.2 : 1.0) * lvAtk * wepMul;

    const lvMag = 1 + Math.max(0, v.level - 1) * 0.10;
    const ringMul = 1 + (v.upgrades.ring || 0) * 0.25;
    v.spellMul = lvMag * ringMul;
  }

  function sig() {
    const st = Math.round(v.stamina);
    const mp = Math.round(v.mp);
    if (v.hp === sHp && v.maxHp === sMax && st === sSt && v.maxStamina === sStMax && v.tier === sTier
      && mp === sMp && v.maxMp === sMpMax && v.level === sLv && v.exp === sExp && v.gold === sGold) return;
    sHp = v.hp; sMax = v.maxHp; sSt = st; sStMax = v.maxStamina; sTier = v.tier;
    sMp = mp; sMpMax = v.maxMp; sLv = v.level; sExp = v.exp; sGold = v.gold;
    emit(ctx, 'vitals', {
      hp: v.hp, maxHp: v.maxHp, mp: v.mp, maxMp: v.maxMp,
      stamina: v.stamina, maxStamina: v.maxStamina, tier: v.tier,
      level: v.level, exp: v.exp, expNext: v.expNext, gold: v.gold,
    });
  }

  ctx.events?.on?.('step', (e) => {
    if (v.dead) return;
    const c = (e && e.cadence) || (ctx.player && ctx.player.cadence) || 0;
    const g = ctx.player && ctx.player.gait;
    const add = (g === 'sprint' || c >= 160) ? 1.5 : (g === 'jog' || c >= 110) ? 1.0 : 0.4;
    v.addStamina(add);
  });
  ctx.events?.on?.('player:dodge', () => v.addStamina(8));
  ctx.events?.on?.('block', (e) => { if (e && e.parry) v.addStamina(10); });

  tier();
  return v;
}
