// js/game/prologue.js — 導入。場面の中身は storyPrologue.js、動かすのは cine.js
import { emit } from './util.js';
import { t } from '../core/i18n.js';
import { PROLOGUE } from './storyPrologue.js';

export function createPrologue(ctx, G) {
  let fromLanding = false, muted = false;
  const mine = () => !!(G.cine?.active && G.cine.scene === PROLOGUE);
  function start({ idx = 0, beat = 0 } = {}) {
    ctx.audio?.resume?.();
    if (mine()) { G.cine.goTo(idx, beat); return true; }
    fromLanding = typeof document !== 'undefined' && document.body.classList.contains('landing');
    ctx.audio?.setBgmDuck?.(false);
    const ok = G.cine.play(PROLOGUE, { act: idx, beat, cut: fromLanding, onEnd: ended });
    ctx.audio?.music?.kick?.();
    return ok;
  }
  function ended(skipped) {
    if (G.quest?.flags) { G.quest.flags.prologueSeen = 1; G.requestSave?.(false); }
    ctx.audio?.music?.kick?.();
    emit(ctx, 'prologue:end', { startGame: true, skipped });
    if (fromLanding && !ctx.flags?.xr && typeof document !== 'undefined') document.getElementById('pc-preview')?.click();
    setTimeout(() => emit(ctx, 'ui:title', { text: t(ctx, '目覚めの丘', 'AWAKENING HILL'), sub: t(ctx, 'ユラ島 · 旅立ちの朝', 'YURA ISLAND · A NEW MORNING'), ms: 3400 }), 700);
  }
  return {
    acts: PROLOGUE.acts, scenes: PROLOGUE.acts,
    get active() { return mine(); }, get actIdx() { return mine() ? G.cine.actIdx : 0; }, get sceneIdx() { return mine() ? G.cine.actIdx : 0; }, get beatIdx() { return mine() ? G.cine.beatIdx : 0; },
    get muted() { return muted; }, get autoPlay() { return G.cine.auto; },
    start, stop: () => mine() && (G.cine.stop(true), true), goTo: (i) => G.cine.goTo(i), next: () => mine() && G.cine.next(),
    prev: () => { if (mine()) G.cine.goTo(Math.max(0, G.cine.actIdx - (G.cine.beatIdx ? 0 : 1))); },
    toggleMute() { muted = !muted; ctx.audio?.music?.kick?.(); return muted; }, toggleAuto() { const a = !G.cine.auto; G.cine.auto = a; return a; },
    update() { /* cine.js が動かす */ },
  };
}
