// js/game/guild.js — Adventurers' Guild (冒険者ギルド): Quest Board, Progress Tracking, Adventurer Rank & Rewards.
import { emit, toast } from './util.js';
import { t } from '../core/i18n.js';

export const GUILD_QUESTS = [
  {
    id: 'q_slay3', goal: 3, kind: 'kills', exp: 110, gold: 80,
    title: '町のまわりの魔物退治', en: 'Clear the Outskirts',
    desc: 'ミドリノ町の外にいる魔物を3体倒して報告しよう。',
    descEn: 'Defeat 3 monsters outside Greenfield Town and report back.',
  },
  {
    id: 'q_magic3', goal: 3, kind: 'magic', exp: 95, gold: 65,
    title: '魔法の実践テスト', en: 'Arcane Field Trial',
    desc: 'ヒール・ファイア・アイス・サンダーのいずれかを3回使おう（音声魔法もOK）。',
    descEn: 'Cast Heal, Fire, Ice, or Thunder 3 times (Voice Casting counts!).',
  },
  {
    id: 'q_tower1', goal: 1, kind: 'towers', exp: 200, gold: 150,
    title: '最初の結界塔を解放せよ', en: 'Break the First Tower',
    desc: '南の草原にそびえる最初の塔を登って結界を解こう。',
    descEn: 'Climb and unlock the first Barrier Tower in Greenfield Plains.',
  },
  {
    id: 'q_slay10', goal: 10, kind: 'kills', exp: 320, gold: 240,
    title: 'ベテラン冒険者への道', en: 'Veteran Hunter',
    desc: '島の各地で魔物を合計10体倒して腕を磨こう。',
    descEn: 'Defeat 10 monsters across Yura Island to earn your Guild stripes.',
  },
  {
    id: 'q_heavy1', goal: 1, kind: 'heavy', exp: 340, gold: 260,
    title: '強敵・重装魔物の討伐', en: 'Defeat a Heavy Guardian',
    desc: '防御を固める強敵（砂潜り・霜の番人など）を魔法やパリィで打ち破ろう。',
    descEn: 'Break the defense of a heavy monster (Lurker or Rime Warden) and defeat it.',
  },
  {
    id: 'q_towers4', goal: 4, kind: 'towers', exp: 650, gold: 500,
    title: '四つの結界塔をすべて解放', en: 'Unlock All Four Towers',
    desc: '4つの塔をすべて解放し、ミナが囚われている湖の城へ光の橋を架けよう。',
    descEn: 'Unlock all 4 Barrier Towers to open the bridge to Lake Castle and save Mina.',
  },
];

const RANKS = [
  { need: 0, rank: 'E', title: '見習い冒険者', en: 'Novice' },
  { need: 1, rank: 'D', title: '駆け出し冒険者', en: 'Scout' },
  { need: 2, rank: 'C', title: '一人前の剣士', en: 'Vanguard' },
  { need: 4, rank: 'B', title: 'ベテラン冒険者', en: 'Knight' },
  { need: 5, rank: 'A', title: 'エリート守護者', en: 'Champion' },
  { need: 6, rank: 'S', title: 'ユラ島の英雄', en: 'Hero of Yura' },
];

export function createGuild(ctx, G) {
  const state = {
    kills: 0,
    heavy: 0,
    magic: 0,
    claimed: {}, // questId -> true
  };

  function towersCount() {
    const tw = G.quest?.towers;
    return tw ? Object.values(tw).filter(Boolean).length : 0;
  }

  function progressOf(q) {
    if (q.kind === 'kills') return Math.min(q.goal, state.kills);
    if (q.kind === 'heavy') return Math.min(q.goal, state.heavy);
    if (q.kind === 'magic') return Math.min(q.goal, state.magic);
    if (q.kind === 'towers') return Math.min(q.goal, towersCount());
    return 0;
  }

  function canClaim(id) {
    const q = GUILD_QUESTS.find((x) => x.id === id);
    if (!q || state.claimed[id]) return false;
    return progressOf(q) >= q.goal;
  }

  function claim(id) {
    const q = GUILD_QUESTS.find((x) => x.id === id);
    if (!q || state.claimed[id] || progressOf(q) < q.goal) return false;
    state.claimed[id] = true;
    G.vitals?.addGold?.(q.gold);
    G.vitals?.gainExp?.(q.exp);
    emit(ctx, 'guild:complete', { id, exp: q.exp, gold: q.gold });
    toast(ctx,
      t(ctx, `ギルド依頼達成！「${q.title}」`, `Guild Quest Complete: ${q.en}`),
      `+ ${q.exp} EXP · + ${q.gold} G`, 'quest', 3800, 'guild');
    return true;
  }

  function rankInfo() {
    const done = Object.values(state.claimed).filter(Boolean).length;
    let cur = RANKS[0];
    for (const r of RANKS) if (done >= r.need) cur = r;
    return { ...cur, done, total: GUILD_QUESTS.length };
  }

  // Track live progress from game events
  ctx.events?.on?.('enemy:death', (p) => {
    state.kills++;
    if (p && (p.type === 'lurker' || p.type === 'rimeguard' || p.type === 'stillheart')) state.heavy++;
  });
  ctx.events?.on?.('magic:cast', () => { state.magic++; });

  return {
    quests: GUILD_QUESTS,
    state,
    progressOf,
    canClaim,
    isClaimed: (id) => !!state.claimed[id],
    claim,
    rankInfo,
    claimableCount: () => GUILD_QUESTS.filter((q) => canClaim(q.id)).length,
    serialize: () => ({ kills: state.kills, heavy: state.heavy, magic: state.magic, claimed: { ...state.claimed } }),
    deserialize(d) {
      if (!d) return;
      state.kills = Number(d.kills) || 0;
      state.heavy = Number(d.heavy) || 0;
      state.magic = Number(d.magic) || 0;
      state.claimed = d.claimed && typeof d.claimed === 'object' ? { ...d.claimed } : {};
    },
  };
}
