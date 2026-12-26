// js/game/shop.js — Town Item & Gear Shop (道具・武器屋): Buy potions, arrows, bombs & permanent gear upgrades with Gold!
import { emit, toast } from './util.js';
import { t } from '../core/i18n.js';

export const SHOP_ITEMS = [
  {
    id: 'buy_potion', cat: 'item', price: 25, icon: 'apple_baked',
    name: '回復ポーション', en: 'Healing Potion',
    desc: 'その場で HP を +8 回復（焼き陽りんご×1もストック）。',
    descEn: 'Heals +8 HP immediately and adds 1 Baked Apple to your bag.',
  },
  {
    id: 'buy_mana', cat: 'item', price: 25, icon: 'flask',
    name: 'マジックポーション', en: 'Mana Potion',
    desc: 'MP を全回復し、追い風も +50 回復する。',
    descEn: 'Restores full MP and +50 Tailwind stamina immediately.',
  },
  {
    id: 'buy_arrows', cat: 'item', price: 20, icon: 'arrow',
    name: '矢 ×10', en: 'Arrows ×10',
    desc: '弓用の矢を10本補充する。',
    descEn: 'Refills 10 arrows for your Wind Bow.',
  },
  {
    id: 'buy_bombs', cat: 'item', price: 30, icon: 'bomb',
    name: '爆ぜ実 ×3', en: 'Bombs ×3',
    desc: '岩や強敵の防御を砕く爆弾を3個補充する。',
    descEn: 'Adds 3 explosive Burstfruits for rocks and armored foes.',
  },
  {
    id: 'buy_honey', cat: 'item', price: 55, icon: 'honeycomb',
    name: 'エリクサー（風蜜）', en: 'Elixir (Windhoney)',
    desc: 'HP を完全回復する秘薬を1個カバンに追加。',
    descEn: 'Adds 1 full-heal Elixir to your Item Box.',
  },
  {
    id: 'up_weapon', cat: 'upgrade', key: 'weapon', maxLv: 3, basePrice: 110, stepPrice: 90, icon: 'sword',
    name: '騎士の剣強化', en: 'Blade Upgrade',
    desc: 'すべての近接武器・ランス攻撃力を永久に +22% 強化！',
    descEn: 'Permanently boosts all sword, lance & melee damage by +22%!',
  },
  {
    id: 'up_shield', cat: 'upgrade', key: 'shield', maxLv: 3, basePrice: 100, stepPrice: 80, icon: 'shield',
    name: '重装の盾強化', en: 'Armor & Shield Upgrade',
    desc: '受けるダメージを永久に -14% 軽減する！',
    descEn: 'Permanently reduces incoming monster damage by 14%!',
  },
  {
    id: 'up_ring', cat: 'upgrade', key: 'ring', maxLv: 2, basePrice: 150, stepPrice: 130, icon: 'pearl',
    name: '魔力の指輪', en: 'Arcane Ring',
    desc: '最大MP +20 ＆ すべての魔法威力・MP回復速度を +25% 強化！',
    descEn: 'Grants +20 Max MP and +25% Spell Power & MP regen!',
  },
  {
    id: 'up_boots', cat: 'upgrade', key: 'boots', maxLv: 2, basePrice: 140, stepPrice: 120, icon: 'glider',
    name: '旅人のブーツ', en: 'Strider Boots',
    desc: '徒歩＆ダッシュの移動速度を永久に +10% 向上！',
    descEn: 'Permanently increases walking & running speed by +10%!',
  },
];

export function createShop(ctx, G) {
  function priceOf(item) {
    if (item.cat !== 'upgrade') return item.price;
    const lv = G.vitals?.upgrades?.[item.key] || 0;
    return item.basePrice + lv * item.stepPrice;
  }

  function isMaxed(item) {
    if (item.cat !== 'upgrade') return false;
    return (G.vitals?.upgrades?.[item.key] || 0) >= item.maxLv;
  }

  function buy(id) {
    const item = SHOP_ITEMS.find((x) => x.id === id);
    if (!item || !G.vitals) return { ok: false, reason: 'missing' };
    if (isMaxed(item)) return { ok: false, reason: 'maxed' };
    const price = priceOf(item);
    if (G.vitals.gold < price) {
      toast(ctx,
        t(ctx, `ゴールドが足りない！（必要 ${price} G）`, `Not enough Gold! (Need ${price} G)`),
        t(ctx, '魔物討伐やギルド依頼で稼ごう', 'Earn Gold from monsters & Guild quests'),
        'warn', 2000, 'shop');
      return { ok: false, reason: 'gold' };
    }
    G.vitals.spendGold(price);
    if (id === 'buy_potion') {
      G.vitals.heal(8);
      G.inventory?.add?.('apple_baked', 1, { silent: true });
    } else if (id === 'buy_mana') {
      G.vitals.addMp('full');
      G.vitals.addStamina(50);
    } else if (id === 'buy_arrows') {
      G.inventory?.add?.('arrow', 10, { silent: true });
    } else if (id === 'buy_bombs') {
      G.inventory?.add?.('bomb', 3, { silent: true });
    } else if (id === 'buy_honey') {
      G.inventory?.add?.('honeycomb', 1, { silent: true });
    } else if (item.cat === 'upgrade') {
      G.vitals.upgrades[item.key] = (G.vitals.upgrades[item.key] || 0) + 1;
      G.vitals.refreshCaps();
    }
    emit(ctx, 'shop:buy', { id, price });
    toast(ctx,
      t(ctx, `${item.name} を購入した！（-${price} G）`, `Purchased ${item.en}! (-${price} G)`),
      t(ctx, `残り ${G.vitals.gold} G`, `Remaining: ${G.vitals.gold} G`),
      'item', 2200, 'shop');
    return { ok: true };
  }

  return {
    items: SHOP_ITEMS,
    priceOf,
    isMaxed,
    levelOf: (item) => (item.cat === 'upgrade' ? (G.vitals?.upgrades?.[item.key] || 0) : 0),
    buy,
  };
}
