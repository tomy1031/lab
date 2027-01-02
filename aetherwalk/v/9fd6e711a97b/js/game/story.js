// js/game/story.js — 物語の進行役：塔・桟橋・影の王・結末の場面を、しかるべき時に流す
import { emit, playerPos } from './util.js';
import { t } from '../core/i18n.js';
import { towerScene, fireScene, PIER, KING_MEET, KING_RISE, endingScene } from './storyScenes.js';
import * as THREE from 'three';

export function createStory(ctx, G) {
  const _p = new THREE.Vector3(); let wait = null, checkT = 0;
  const F = () => G.quest.flags;
  /** 自動で遊ぶデモと、確認用の道具から進めたときは、場面をはさまない */
  const off = () => !!(ctx.flags?.autoplay || ctx.flags?.nostory);
  const free = () => !G.cine.active && !G.vitals.dead && !G.interiors?.active && !ctx.paused;
  /** すぐそばで戦っているか（塔の下で追ってくるだけの敵は数えない） */
  const BUSY = new Set(['chase', 'windup', 'attack', 'recover', 'break', 'stagger']);
  const threatened = () => { playerPos(ctx, _p); return G.enemies.list.some((e) => BUSY.has(e.state) && e.pos.distanceTo(_p) < 11); };
  /** いま流せるようになったら流す */
  function later(sec, fn) { wait = { t: sec, fn }; }

  const ST = {
    get off() { return off(); },
    /** 塔が目をさました（鐘を打って） */
    tower(count) {
      if (off() || F()['st_tower_' + count]) return;
      later(2.6, () => { F()['st_tower_' + count] = 1; G.cine.play(towerScene(Math.max(1, Math.min(4, count))), { onEnd: () => { emit(ctx, 'mina:grow', { n: count }); G.requestSave?.(true); gift(count); } }); });
    },
    /** 焚き火で休んだ：その段階でまだ聞いていない話があれば、流してから then */
    rest(then) {
      const n = G.quest.stage >= 6 ? 6 : Math.min(4, Object.values(G.quest.towers).filter(Boolean).length), k = 'st_fire_' + n;
      if (off() || F()[k] || G.quest.stage < 2 || !free()) { then(); return false; }
      F()[k] = 1; G.cine.play(fireScene(n), { onEnd: () => { then(); G.requestSave?.(true); } }); return true;
    },
    /** 影の王との対面。流したら true（終わったら then） */
    meetKing(then) { if (off() || F().st_king) return false; F().st_king = 1; G.cine.play(KING_MEET, { onEnd: then }); return true; },
    kingRises(then) { if (off()) { then(); return; } G.cine.play(KING_RISE, { onEnd: then }); },
    ending(then) { if (off()) { then(); return; } G.cine.play(endingScene(ctx, G), { onEnd: then }); },
    playScene(id) { const S = { pier: PIER, king_meet: KING_MEET, king_rise: KING_RISE, ending: endingScene(ctx, G) }[id] || (/^tower_\d$/.test(id) ? towerScene(+id.slice(6)) : /^fire_\d$/.test(id) ? fireScene(+id.slice(5)) : null); return S ? G.cine.play(S) : false; },
    update(dt) {
      if (!(dt > 0)) return;
      if (wait) { wait.t -= dt; if (wait.t <= 0 && free() && !threatened()) { const f = wait.fn; wait = null; f(); } return; }
      if ((checkT -= dt) > 0 || off()) return; checkT = 0.4;
      if (!free()) return;
      const q = G.quest; playerPos(ctx, _p);
      if (q.stage === 4 && !F().bread && Math.hypot(_p.x, _p.z - 146) < 7 && !G.enemies.inCombat() && !ctx.player.gliding && !ctx.player.riding) {
        F().bread = 1; G.cine.play(PIER, { onEnd: () => { emit(ctx, 'ui:toast', { text: t(ctx, '「こげたハーブパン」を、うけとった', 'Received: Burnt Herb Bread'), sub: t(ctx, 'ミナに、とどけよう', 'Bring it to Mina'), kind: 'item', ms: 5000 }); G.requestSave?.(true); } });
      }
    },
  };
  function gift(n) {
    const K = ctx.flags?.xr ? t(ctx, 'A を押しつづける', 'Hold A') : t(ctx, 'Space を押しつづける', 'Hold Space');
    const g = { 1: [t(ctx, 'ミナの力「のぼり風」', "Mina's gift: Rising Wind"), t(ctx, `${K} と、どこからでも空へ`, `${K} to rise into the sky from anywhere`)], 2: [t(ctx, 'ミナの力「風の手当て」', "Mina's gift: Healing Breeze"), t(ctx, '見切り・受け流しが決まると、体力がもどる', 'Perfect dodges and parries restore health')],
      3: [t(ctx, 'ミナの力「追い風」', "Mina's gift: Following Wind"), t(ctx, '連撃の締めに、ミナの旋風がつづく', "Mina's whirlwind follows your combo finishers")], 4: [t(ctx, 'ミナの力「ふたりの蒼嵐」', "Mina's gift: Twin Azure Storm"), t(ctx, '必殺「蒼嵐の舞」が、ふたりの技になった', 'Your ultimate is now a dance for two')] }[n];
    if (g) setTimeout(() => emit(ctx, 'ui:toast', { text: g[0], sub: g[1], kind: 'item', ms: 8000 }), 900);
  }
  return ST;
}
