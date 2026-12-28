// js/ui/firststeps.js — VR ではじめて外へ出た人への、ふたつだけの案内。「その場で足ぶみ」→「道にまよったら X」。
// 足あとの絵が片足ずつ光って、動きそのものを見せる。歩いたことのある人（記録が 8 歩以上）には出さない。
import * as THREE from 'three';
import { makePanel, card, text, C } from './text.js';
import { t } from '../core/i18n.js';

const NEED = 8;

export function createFirstSteps(ctx, S) {
  const panel = makePanel(ctx, 640, 220, 0.86, { mipmaps: false, renderOrder: 64, depthTest: false });
  panel.mesh.name = 'ui:first-steps'; panel.mesh.visible = false; ctx.scene.add(panel.mesh);
  const _h = new THREE.Vector3(), _t = new THREE.Vector3();
  let mode = '', n = 0, free = 0, clock = 0, left = 0, k = 0, foot = 0, footT = 0, sig = '', off = false;

  /** 足あと。side -1 左 1 右 */
  function print(g, x, y, side, on) {
    g.save(); g.translate(x, y - (on ? 7 : 0)); g.rotate(side * 0.12); g.fillStyle = on ? C.goldBright : 'rgba(242,236,224,0.26)';
    g.beginPath(); g.ellipse(0, -18, 20, 30, 0, 0, Math.PI * 2); g.ellipse(-side * 2, 34, 14, 17, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function draw() {
    const g = panel.g, W = panel.w, H = panel.h; g.clearRect(0, 0, W, H);
    card(g, 4, 4, W - 8, H - 8, 8, 'rgba(9, 13, 20, 0.8)', C.line, true);
    const arms = !!ctx.settings?.get?.('armOnlyWalk'), hands = !!ctx.flags?.handTracking;
    let big, small;
    if (mode === 'walk') { big = arms ? t(ctx, 'その場で腕をふる', 'Swing your arms') : t(ctx, 'その場で足ぶみ', 'Step in place'); small = t(ctx, 'それだけで、前へすすむよ', "That's all it takes to walk"); }
    else if (mode === 'good') { big = t(ctx, 'そう、その調子！', "That's it!"); small = t(ctx, '腕もふると、もっと速い', 'Swing your arms to go faster'); }
    else { big = hands ? t(ctx, '道にまよったら、鈴をふる', 'Lost? Shake the bell') : t(ctx, '道にまよったら X', 'Lost? Press X'); small = t(ctx, '行き先へ、光がのびる', 'A light shows the way'); }
    if (mode === 'guide') {
      g.strokeStyle = C.goldBright; g.lineWidth = 5; g.beginPath(); g.arc(92, H / 2, 42, 0, Math.PI * 2); g.stroke();
      text(g, hands ? '♪' : 'X', 92, H / 2 + 20, { size: 56, weight: 800, align: 'center', color: C.goldBright });
    } else { print(g, 66, H / 2, -1, foot === 0 || mode === 'good'); print(g, 122, H / 2, 1, foot === 1 || mode === 'good'); }
    text(g, big, 176, mode === 'walk' ? 92 : 102, { size: 50, weight: 800, color: C.white, maxW: W - 200 });
    text(g, small, 178, mode === 'walk' ? 138 : 152, { size: 30, weight: 600, color: C.goldBright, maxW: W - 200 });
    if (mode === 'walk') for (let i = 0; i < NEED; i++) { g.fillStyle = i < n ? C.goldBright : 'rgba(242,236,224,0.2)'; g.beginPath(); g.arc(188 + i * 30, 174, 7.5, 0, Math.PI * 2); g.fill(); }
    panel.flush();
  }
  const go = (m, sec = 0) => { mode = m; left = sec; sig = ''; };

  ctx.events?.on?.('step', (e) => {
    if (mode !== 'walk' || e?.source === 'horse') return;
    foot = 1 - foot; footT = 0.5; n++;
    if (n >= NEED) { go('good', 3.2); try { ctx.audio?.play?.('sting:item', { gain: 0.6 }); ctx.input?.haptic?.('left', 0.3, 60); ctx.input?.haptic?.('right', 0.3, 60); } catch { /* 音が無くても進む */ } }
  });
  ctx.events?.on?.('item:use', (e) => { if (mode === 'guide' && e?.action === 'ring') left = Math.min(left, 0.5); });

  return {
    panel,
    get mode() { return mode; },
    hideAll() { panel.mesh.visible = false; },
    update(dt, vr) {
      if (off && !panel.mesh.visible) return;
      const G = ctx.game, busy = !vr || !G?.stats || S.cine || S.menuOpen || ctx.paused || ctx.talking || S.currentToast || S.hudVisible === false || ctx.player?.riding;
      if (!busy && !mode && !off) { free += dt; if (free > 1.4) { if ((G.stats.steps || 0) >= NEED) { off = true; return; } go('walk'); } }
      if (!busy && left > 0 && (left -= dt) <= 0) { if (mode === 'good') go('guide', 12); else { mode = ''; off = true; } }
      k += ((mode && !busy ? 1 : 0) - k) * (1 - Math.exp(-dt / 0.16));
      if (busy || !mode) { if (k < 0.03 || S.cine || S.menuOpen) { k = 0; panel.mesh.visible = false; return; } }
      clock += dt; footT -= dt; if (mode === 'walk' && footT <= 0) { foot = 1 - foot; footT = 0.55; }
      const s = `${mode}|${foot}|${n}`; if (mode && s !== sig) { sig = s; draw(); }
      _h.copy(ctx.input.head.pos); const yaw = ctx.input.head.yaw || 0;
      _t.set(_h.x + Math.sin(yaw) * 1.8, _h.y - 0.2, _h.z - Math.cos(yaw) * 1.8);
      const m = panel.mesh; if (!m.visible || m.position.distanceToSquared(_t) > 9) m.position.copy(_t); else m.position.add(S.carry).lerp(_t, 1 - Math.exp(-dt / 0.3));
      m.lookAt(_h); m.visible = true; panel.mat.opacity = k;
    },
  };
}
