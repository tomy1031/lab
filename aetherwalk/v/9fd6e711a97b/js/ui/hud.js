// js/ui/hud.js — VR HUD (§10.11): ① the left-forearm band ② a small panel that lazily follows, lower-left, 1.2 m ahead.
// Never glued to the head. Redrawn only when what it shows changes (≤ 5 Hz). (OPUS-B)
import * as THREE from 'three';
import { makePanel, card, text, font, gauge, hearts, staminaWheel, wrap, C } from './text.js';

const GAIT = { idle: '休み', walk: 'WALK', jog: 'JOG', sprint: 'SPRINT' };
const TIER = ['', '追い風 I', '追い風 II'];

export function createHud(ctx, S) {
  const root = new THREE.Group();
  root.name = 'ui:hud';
  ctx.scene.add(root);
  // HUD boards always read on top of grass and slopes (no depth test)
  const float = makePanel(ctx, 512, 280, 0.44, { depthTest: false, renderOrder: 60 });
  const band = makePanel(ctx, 256, 112, 0.115, { depthTest: false, renderOrder: 61 });
  root.add(float.mesh);
  float.mesh.visible = false;
  band.mesh.visible = false;
  let bandParent = null;
  const _h = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _f = new THREE.Vector3();
  let sigF = '', sigB = '', drawT = 0, placed = false;

  function drawFloat() {
    const g = float.g, W = float.w, H = float.h;
    g.clearRect(0, 0, W, H);
    card(g, 4, 4, W - 8, H - 8, 8, 'rgba(10, 14, 20, 0.84)', C.line, true);
    const v = S.vitals;
    hearts(g, 20, 18, 32, v.hp, v.maxHp, 8);
    // Circular BotW Stamina / Tailwind Wheel on right side!
    staminaWheel(g, W - 56, 62, 34, v.stamina, v.maxStamina, v.tier);
    if (v.tier) text(g, TIER[v.tier], W - 56, 114, { size: 14, weight: 700, color: C.goldBright, align: 'center' });

    if (S.counterT > 0) text(g, '返し！', W - 114, 48, { size: 30, weight: 800, color: C.goldBright, align: 'right' });
    else if (S.combo >= 2) {
      text(g, `×${S.combo}`, W - 114, 48, { size: 30, weight: 800, color: C.goldBright, align: 'right' });
    }
    let y = 104;
    // cadence + gait + steps
    text(g, `${S.cadence}`, 22, y + 32, { size: 40, weight: 800, color: C.white });
    text(g, 'spm', 22 + g.measureText(`${S.cadence}`).width + 6, y + 32, { size: 16, color: C.dim });
    text(g, GAIT[S.gait] || '', 148, y + 30, { size: 18, color: S.gait === 'idle' ? C.dim : C.cyan });
    text(g, `${S.stepsToday.toLocaleString()} 歩`, W - 22, y + 42, { size: 18, color: C.ink, align: 'right' });
    y += 66;
    // objective / trial / boss / memory
    if (S.king) {
      text(g, S.king.name, 22, y + 22, { size: 19, weight: 800, color: '#ffb3bf', serif: true });
      text(g, S.boss && S.boss.phase === 2 ? 'その場で駆け足 — 殻をはがせ' : S.king.sub, W - 24, y + 22, { size: 14, color: C.white, align: 'right' });
      gauge(g, 22, y + 34, W - 44, 10, S.boss && S.boss.phase === 2 ? S.boss.k : S.king.k, S.boss && S.boss.phase === 2 ? C.cyan : '#ff6f7f');
    } else if (S.trial) {
      const t = S.trial;
      text(g, t.name, 22, y + 22, { size: 19, color: C.goldBright, maxW: 300 });
      text(g, t.label, W - 24, y + 22, { size: 19, color: C.white, align: 'right' });
      gauge(g, 22, y + 34, W - 44, 10, t.k, C.goldBright);
    } else if (S.objective && S.objective.text) {
      text(g, S.objective.text, 22, y + 24, { size: 18, color: C.ink, maxW: W - 130 });
      if (S.objDist != null) text(g, S.objDist >= 1000 ? `${(S.objDist / 1000).toFixed(1)} km` : `${Math.round(S.objDist)} m`, W - 62, y + 24, { size: 17, color: C.goldBright, align: 'right' });
      if (S.objDist != null) {
        g.save();
        g.translate(W - 36, y + 17);
        g.rotate(S.objBearing || 0);
        g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath();
        g.fillStyle = C.goldBright; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#080b11'; g.stroke();
        g.restore();
      }
      text(g, 'Y ボタン：アイテムBOX（時間停止）', 22, y + 54, { size: 14, color: C.dim });
    }
    float.flush();
  }
  function drawBand() {
    const g = band.g, W = band.w, H = band.h;
    g.clearRect(0, 0, W, H);
    card(g, 2, 2, W - 4, H - 4, 8, 'rgba(10, 14, 20, 0.9)', C.line, true);
    const v = S.vitals;
    hearts(g, 10, 10, 24, v.hp, v.maxHp, 8);
    staminaWheel(g, 36, 76, 20, v.stamina, v.maxStamina, v.tier);
    text(g, `${S.cadence}`, W - 14, 86, { size: 32, weight: 800, align: 'right', color: C.white });
    text(g, 'spm', W - 14, 102, { size: 12, align: 'right', color: C.dim });
    text(g, TIER[v.tier] || 'WIND', 66, 86, { size: 14, color: v.tier ? C.goldBright : C.cyan });
    band.flush();
  }

  return {
    float, band,
    update(dt, vr) {
      const showFloat = vr && S.hudVisible && !S.menuOpen && ctx.settings && ctx.settings.get('hudMode') !== 'wrist';
      float.mesh.visible = !!showFloat;
      const left = ctx.input && ctx.input.hands && ctx.input.hands.left;
      const showBand = vr && S.hudVisible && left && left.tracked && left.object3D;
      if (showBand && bandParent !== left.object3D) {
        bandParent = left.object3D;
        bandParent.add(band.mesh);
        band.mesh.position.set(0, 0.035, 0.11);
        band.mesh.rotation.set(-Math.PI / 2 + 0.5, 0, 0);
      }
      band.mesh.visible = !!showBand;
      drawT -= dt;
      if (drawT <= 0 && (showFloat || showBand)) {
        drawT = 0.2;
        const v = S.vitals;
        const sb = `${v.hp}|${v.maxHp}|${Math.round(v.stamina)}|${v.tier}|${S.cadence}`;
        if (showBand && sb !== sigB) { sigB = sb; drawBand(); }
        const sf = `${S.king ? Math.round(S.king.k * 100) + S.king.sub + Math.round((S.boss?.k || 0) * 20) : ''}|${sb}|${S.gait}|${S.stepsToday}|${S.objective ? S.objective.text : ''}|${Math.round((S.objDist || 0) / 5)}|${Math.round((S.objBearing || 0) * 8)}|${S.trial ? S.trial.label + S.trial.k.toFixed(2) : ''}|${S.boss ? S.boss.k.toFixed(2) + S.boss.phase : ''}|${S.combo >= 2 ? S.combo : 0}|${S.counterT > 0 ? 1 : 0}|${S.memoryBeat ? S.memoryBeat.id + S.memoryBeat.i : ''}`;
        if (showFloat && sf !== sigF) { sigF = sf; drawFloat(); }
      }
      if (showFloat) {
        const head = ctx.input.head;
        _h.copy(head.pos);
        const yaw = head.yaw ?? 0;
        const a = yaw - 0.42;
        _t.set(_h.x + Math.sin(a) * 1.2, _h.y - 0.45, _h.z - Math.cos(a) * 1.2);
        if (!placed || float.mesh.position.distanceToSquared(_t) > 9) { float.mesh.position.copy(_t); placed = true; } else float.mesh.position.add(S.carry);
        const k = 1 - Math.exp(-dt / 0.45);
        float.mesh.position.lerp(_t, k);
        float.mesh.lookAt(_h);
      } else placed = false;
    },
    forceDraw() { sigF = sigB = ''; drawT = 0; },
    hideAll() { float.mesh.visible = false; band.mesh.visible = false; },
    hideFloat() { float.mesh.visible = false; },
  };
}

export function createToasts(ctx, S) {
  const root = new THREE.Group();
  root.name = 'ui:toasts';
  ctx.scene.add(root);
  const TOAST_D = 1.4, TITLE_D = 2.2, TOAST_DOWN = 18 * Math.PI / 180, TOAST_OVER = 5 * Math.PI / 180, TITLE_UP = 13 * Math.PI / 180;
  const toast = makePanel(ctx, 1024, 256, 0.5, { renderOrder: 62, depthTest: false });
  const title = makePanel(ctx, 1024, 200, 0.9, { renderOrder: 62, depthTest: false });
  const pause = makePanel(ctx, 1024, 300, 0.7, { renderOrder: 63, depthTest: false });
  root.add(toast.mesh, title.mesh, pause.mesh);
  toast.mesh.visible = title.mesh.visible = pause.mesh.visible = false;
  let pauseDrawn = false;
  const _h = new THREE.Vector3(), _f = new THREE.Vector3();
  let curT = null, curTitle = null, gYaw = 0, gPitch = 0, gInit = false, down = TOAST_DOWN;
  const BG = 'rgba(10, 14, 20, 0.86)';

  function drawToast(t) {
    const g = toast.g, W = toast.w, H = toast.h;
    g.clearRect(0, 0, W, H);
    const accent = t.kind === 'warn' ? '#ff9f43' : t.kind === 'quest' ? C.cyan : C.goldBright;
    card(g, 6, 6, W - 12, H - 12, 10, BG, accent, true);
    g.fillStyle = accent; g.fillRect(26, 30, 8, H - 60);
    let size = 72, ls = wrap(g, String(t.text || ''), W - 104, size, 700);
    if (ls.length > 1) { size = 58; ls = wrap(g, String(t.text || ''), W - 104, size, 700).slice(0, 2); }
    let y = ls.length > 1 ? (t.sub ? 78 : 112) : (t.sub ? 112 : 150);
    for (const L of ls) { text(g, L, 58, y, { size, weight: 700, color: C.white, maxW: W - 92 }); y += size * 1.12; }
    if (t.sub) {
      let ss = 52; g.font = font(ss, 500);      // 長い添え書きは、切らずに小さくする
      ss = Math.max(30, Math.min(ss, Math.floor(ss * (W - 100) / Math.max(1, g.measureText(String(t.sub)).width))));
      text(g, String(t.sub), 58, H - 38, { size: ss, weight: 500, color: C.gold, maxW: W - 92 });
    }
    toast.flush();
  }
  function drawTitle(t) {
    const g = title.g, W = title.w, H = title.h;
    g.clearRect(0, 0, W, H);
    const gr = g.createLinearGradient(80, 0, W - 80, 0);
    gr.addColorStop(0, 'rgba(232,208,142,0)'); gr.addColorStop(0.5, '#e8d08e'); gr.addColorStop(1, 'rgba(232,208,142,0)');
    g.fillStyle = gr; g.fillRect(80, 128, W - 160, 3);
    text(g, String(t.text || ''), W / 2, 106, { size: 88, weight: 700, align: 'center', color: C.white, maxW: W - 60, serif: true });
    if (t.sub) text(g, String(t.sub), W / 2, 176, { size: 44, weight: 600, align: 'center', color: C.gold, maxW: W - 60 });
    title.flush();
  }
  function drawPause() {
    const g = pause.g, W = pause.w, H = pause.h;
    g.clearRect(0, 0, W, H);
    card(g, 6, 6, W - 12, H - 12, 10, 'rgba(10, 14, 20, 0.94)', C.gold, true);
    text(g, '一時停止中', W / 2, 118, { size: 92, weight: 700, align: 'center', color: C.white, maxW: W - 60, serif: true });
    text(g, 'B ボタンで再開', W / 2, 198, { size: 60, weight: 700, align: 'center', color: C.goldBright, maxW: W - 60 });
    text(g, 'PAUSED — PRESS B TO RESUME', W / 2, 260, { size: 38, weight: 500, align: 'center', color: C.dim, maxW: W - 60 });
    pause.flush();
    pauseDrawn = true;
  }
  function place(mesh, dist, dPitch) {
    const p = Math.max(-1.2, Math.min(1.1, gPitch + dPitch));
    _f.set(Math.sin(gYaw) * Math.cos(p), Math.sin(p), -Math.cos(gYaw) * Math.cos(p));
    mesh.position.copy(_h).addScaledVector(_f, dist);
    mesh.lookAt(_h);
  }

  return {
    toast, title,
    hideAll() { toast.mesh.visible = false; title.mesh.visible = false; pause.mesh.visible = false; },
    update(dt, vr) {
      // queues (shared with the PC overlay)
      if (curT) { curT.left -= dt * 1000; if (curT.left <= 0) curT = null; }
      if (!curT && S.toastQueue.length) { curT = S.toastQueue.shift(); curT.left = curT.ms || 3000; if (vr) drawToast(curT); curT.drawn = vr; }
      if (curT && vr && !curT.drawn) { drawToast(curT); curT.drawn = true; }
      if (curTitle) { curTitle.left -= dt * 1000; if (curTitle.left <= 0) curTitle = null; }
      if (!curTitle && S.titleQueue.length) { curTitle = S.titleQueue.shift(); curTitle.left = curTitle.ms || 2400; if (vr) drawTitle(curTitle); curTitle.drawn = vr; }
      if (curTitle && vr && !curTitle.drawn) { drawTitle(curTitle); curTitle.drawn = true; }
      toast.mesh.visible = !!(vr && curT && S.hudVisible);
      title.mesh.visible = !!(vr && curTitle && S.hudVisible);
      S.currentToast = curT; S.currentTitle = curTitle;
      if (!vr) { gInit = false; return; }
      // the gaze, followed ~0.6 s late
      const head = ctx.input.head;
      _h.copy(head.pos);
      _f.set(0, 0, -1).applyQuaternion(head.quat);
      const yaw = Math.atan2(_f.x, -_f.z), pitch = Math.asin(Math.max(-1, Math.min(1, _f.y)));
      if (!gInit) { gYaw = yaw; gPitch = pitch; gInit = true; }
      const k = 1 - Math.exp(-dt / 0.3);
      let dy = yaw - gYaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      gYaw += dy * k; gPitch += (pitch - gPitch) * k;
      down += ((S.bark ? TOAST_OVER : TOAST_DOWN) - down) * k;      // ミナがしゃべっている板があれば、その上に出す
      if (toast.mesh.visible) {
        place(toast.mesh, TOAST_D, -down);
        toast.mat.opacity = Math.max(0, Math.min(1, curT.left / 300, ((curT.ms || 3000) - curT.left) / 200));
      }
      // shown whenever the game is paused by the player in VR, even with the HUD hidden
      const showPause = !!(ctx.paused && ctx.pauseReason === 'user');
      if (showPause && !pauseDrawn) drawPause();
      if (showPause && !pause.mesh.visible) { _f.set(0, 0, -1).applyQuaternion(head.quat); _f.y = 0; if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1); _f.normalize(); pause.mesh.position.copy(_h).addScaledVector(_f, 1.5); pause.mesh.lookAt(_h); }
      pause.mesh.visible = showPause;
      if (title.mesh.visible) {
        place(title.mesh, TITLE_D, TITLE_UP);
        title.mat.opacity = Math.max(0, Math.min(1, ((curTitle.ms || 2400) - curTitle.left) / 300, curTitle.left / 600));
      }
    },
  };
}
