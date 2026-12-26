// js/game/enemies.data.js — the Nagi creatures (§5.2). All original. (OPUS-B)
// attack.kind is the AttackShape kind (§5.3). windup = telegraph length (0.6–1.4 s). No attack without a telegraph.
// LINE_HALF: the hit band is ±0.32 m so a 0.35 m side step always clears it (§2.5).
// heavy: blocking it without pushing the shield out breaks your guard (DESIGN_V2 §4.1). chain: after this blow
// lands, the next attack's windup starts chainGap s later (the husk's sweep → slam invites duck, then parry).
export const LINE_HALF = 0.32;

export const ENEMY_DEFS = {
  thornling: {
    name: 'トゲスライム', en: 'Thorn Slime', hp: 7, radius: 0.27, height: 0.4, speed: 3.2, turn: 7,
    light: true, keep: 2.3, center: 0.24, exp: 18, gold: 12,
    attacks: [
      { id: 'pounce', kind: 'sphere', windup: 0.6, damage: 2, range: [1.0, 3.3], cooldown: 1.7, leapTime: 0.36, hitR: 0.16 },
    ],
    drops: [{ itemId: 'shard', min: 1, max: 2 }],
  },
  husk: {
    name: '闇の剣士', en: 'Shadow Swordsman', hp: 26, radius: 0.42, height: 1.95, speed: 2.1, turn: 4.5,
    keep: 1.75, center: 1.0, exp: 38, gold: 24, canGuard: true, nimble: true,
    attacks: [
      { id: 'feint', kind: 'high', windup: 0.72, damage: 3, range: [0, 2.3], arc: 75, cooldown: 1.4 },
      { id: 'sweep', kind: 'high', windup: 0.88, damage: 4, range: [0, 2.4], arc: 85, cooldown: 1.6 },
      { id: 'slam', kind: 'line', windup: 1.05, damage: 6, range: [0, 2.8], length: 3.2, cooldown: 1.8, heavy: true },
      { id: 'sweep2', kind: 'high', windup: 0.85, damage: 4, range: [0, 2.4], arc: 85, cooldown: 2.3, chain: 'slam', chainGap: 0.48 },
    ],
    drops: [{ itemId: 'shard', min: 2, max: 4 }, { itemId: 'apple', min: 1, max: 1, chance: 0.5 }],
  },
  wisp: {
    name: '闇の魔道士', en: 'Shadow Mage', hp: 13, radius: 0.32, height: 0.6, speed: 2.6, turn: 5.5,
    light: true, float: 1.7, keep: 8.5, center: 0, exp: 30, gold: 20, nimble: true,
    attacks: [
      { id: 'bolt', kind: 'sphere', windup: 0.95, damage: 3, range: [3, 15], cooldown: 2.3, boltSpeed: 5.6, hitR: 0.2 },
    ],
    drops: [{ itemId: 'shard', min: 2, max: 3 }, { itemId: 'mushroom', min: 1, max: 1, chance: 0.45 }],
  },
  lurker: {
    name: '岩甲の突撃獣', en: 'Armored Charger', hp: 32, radius: 0.7, height: 0.9, speed: 2.8, turn: 3.2,
    keep: 9, center: 0.45, burrows: true, exp: 58, gold: 40,
    attacks: [
      { id: 'charge', kind: 'line', windup: 1.15, damage: 6, range: [4, 14], extra: 4.5, chargeSpeed: 10.5, cooldown: 2.4, heavy: true },
    ],
    drops: [{ itemId: 'shard', min: 3, max: 6 }, { itemId: 'bomb', min: 1, max: 1, chance: 0.55 }],
  },
  rimeguard: {
    name: '氷鎧の重装騎士', en: 'Frost Knight', hp: 78, radius: 0.9, height: 3.0, speed: 1.5, turn: 2.0,
    keep: 2.7, center: 1.6, heavy: true, miniboss: true, canGuard: true, exp: 135, gold: 100,
    attacks: [
      { id: 'beam', kind: 'high', windup: 1.35, damage: 8, range: [0, 9], arc: 72, cooldown: 2.5, heavy: true },
      { id: 'quake', kind: 'line', windup: 1.15, damage: 6, range: [0, 8], length: 10, cooldown: 2.3, heavy: true },
    ],
    drops: [{ itemId: 'shard', min: 10, max: 14 }, { itemId: 'frostberry', min: 1, max: 1 }],
  },
  stillheart: {
    name: '凪の心臓', en: 'Heart of Stillness', hp: 110, radius: 1.8, height: 3.6, speed: 0, turn: 0,
    boss: true, center: 3.2, exp: 500, gold: 500,
    attacks: [
      { id: 'beam', kind: 'high', windup: 1.35, damage: 5, cooldown: 3.2 },
      { id: 'quake', kind: 'line', windup: 1.15, damage: 7, length: 16, cooldown: 3.8 },
    ],
    drops: [],
  },
};

export const ENEMY_TYPES = Object.keys(ENEMY_DEFS);
// the counter flow (DESIGN_V2 §4.1; the perfect window itself is items' blockTest, A2): break lengths, the counter
// multiplier (with tailwind II at most ×3 in all) and its least swing speed, 見切り, the fallback slow moment
export const BREAK_T = 2.5, BREAK_T_LURKER = 3.5, COUNTER_MUL = 2.5, COUNTER_CAP = 3, COUNTER_SPEED = 3,
  JUST_DODGE = 0.2, JUST_STAGGER = 1.2, SLOW_SCALE = 0.3, SLOW_T = 0.3;
export const NOTICE_DAY = 18, NOTICE_NIGHT = 24, LEASH = 40, ACTIVE_R = 60, DESPAWN_R = 80, MAX_ACTIVE = 6, MAX_ATTACKERS = 2;
