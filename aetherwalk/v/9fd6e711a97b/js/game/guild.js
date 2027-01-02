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
    title: 'だれか魔法を見せてくれ', en: 'Show Us Some Magic',
    desc: 'ヒール・ファイア・アイス・サンダーのいずれかを3回使おう（音声魔法もOK）。',
    descEn: 'Cast Heal, Fire, Ice, or Thunder 3 times (Voice Casting counts!).',
  },
  {
    id: 'q_tower1', goal: 1, kind: 'towers', exp: 200, gold: 150,
    title: '最初の鐘を、鳴らしてくれ', en: 'Ring the First Bell',
    desc: '南の草原の塔にのぼり、ねむった鐘をたたき起こそう。',
    descEn: 'Climb the tower on the southern meadow and wake its sleeping bell.',
  },
  {
    id: 'q_slay10', goal: 10, kind: 'kills', exp: 320, gold: 240,
    title: '帰り道を、あかるく', en: 'Make the Road Home Safe',
    desc: '道をふさぐ影を10体はらって、みんなの帰り道を取りもどそう。',
    descEn: 'Clear 10 shadows from the roads so everyone can walk home again.',
  },
  {
    id: 'q_heavy1', goal: 1, kind: 'heavy', exp: 340, gold: 260,
    title: '固いやつを、たのむ', en: 'About That Hard One...',
    desc: '守りの固い強敵（岩甲の突撃獣・氷鎧の騎士）を、受け流しや魔法でくずして倒そう。',
    descEn: 'Break the defense of a heavy monster (Lurker or Rime Warden) and defeat it.',
  },
  {
    id: 'q_towers4', goal: 4, kind: 'towers', exp: 650, gold: 500,
    title: '四つの鐘を、ひとつの風に', en: 'Four Bells, One Wind',
    desc: '四つの塔の鐘をすべて鳴らし、ミナのねむる城へ、光の橋をかけよう。',
    descEn: 'Ring all four towers and open the bridge of light to where Mina sleeps.',
  },
];

const RANKS = [
  { need: 0, rank: 'E', title: 'そよ風', en: 'Novice' },
  { need: 1, rank: 'D', title: '野をゆく風', en: 'Scout' },
  { need: 2, rank: 'C', title: '青き風', en: 'Vanguard' },
  { need: 4, rank: 'B', title: '疾き風', en: 'Knight' },
  { need: 5, rank: 'A', title: '嵐の風', en: 'Champion' },
  { need: 6, rank: 'S', title: '風渡り', en: 'Hero of Yura' },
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
