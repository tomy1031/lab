// js/ui/combat.js — combat cues (OPUS-B): a warm vignette pulse when you step into a fire's safe zone (a faint
// cool one when you leave it), the first-time hint 「火のそばに、凪は来ない」, and the combo count.
// VR: one head-locked quad, drawn only while it pulses (~1.4 s); the combo goes on the float panel (hud.js).
// PC: CSS overlays.
import * as THREE from 'three';
import { isEn, t as tr } from '../core/i18n.js';

const PULSE = 1.4, WARM = 0xffa04a, COOL = 0x8fb4ff;
const CSS = `
#aw-overlay .awui-zone { position:fixed; inset:0; pointer-events:none; opacity:0; display:none;
  background:radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, var(--zc, rgba(255,160,74,0.5)) 100%); }
/* 技の名前：右側に縦書き。筆を引いたような一本の光を添える */
#aw-overlay .awart { position:fixed; right:15vw; top:17vh; display:flex; flex-direction:row-reverse; gap:12px; pointer-events:none; opacity:0; }
#aw-overlay .awart .n { writing-mode:vertical-rl; font-family:"Shippori Mincho",serif; font-weight:800; font-size:clamp(40px,4.6vw,62px); letter-spacing:.14em; line-height:1; color:#fffaf0;
  text-shadow:0 0 22px var(--ac,rgba(120,230,255,.95)), 0 2px 4px rgba(6,10,20,.9); }
#aw-overlay .awart .n b { font-weight:inherit; display:inline-block; }
#aw-overlay .awart .e { writing-mode:vertical-rl; font-family:"Cinzel","Shippori Mincho",serif; font-size:12px; letter-spacing:.34em; color:var(--al,#c9f6ff); padding-top:8px; }
#aw-overlay .awart::before { content:""; position:absolute; right:-14px; top:-3vh; width:2px; height:calc(100% + 6vh); background:linear-gradient(transparent,var(--al,#c9f6ff) 20%,var(--al,#c9f6ff) 60%,transparent); transform-origin:50% 0; }
#aw-overlay .awart.go { animation:awartl 1.5s both; }
#aw-overlay .awart.go .n b { animation:awartc .34s both cubic-bezier(.15,.9,.2,1); }
#aw-overlay .awart.go::before { animation:awartr .42s both cubic-bezier(.15,.9,.2,1); }
#aw-overlay .awart.gold { --ac:rgba(255,205,110,.98); --al:#ffe9b0; }
@keyframes awartl { 0% { opacity:0; } 6% { opacity:1; } 74% { opacity:1; transform:none; } 100% { opacity:0; transform:translateX(12px); } }
@keyframes awartc { from { opacity:0; transform:translate(26px,-8px) scale(1.7); filter:blur(8px); } }
@keyframes awartr { from { transform:scaleY(0); } }
/* 連撃の数 */
#aw-overlay .awcombo { position:fixed; right:7vw; top:45vh; pointer-events:none; opacity:0; transition:opacity .35s; text-align:right; font-family:"Shippori Mincho",serif; font-weight:800; color:#fffaf0; }
#aw-overlay .awcombo.on { opacity:1; transition:opacity .08s; }
#aw-overlay .awcombo .c { display:inline-block; font-size:clamp(46px,5vw,70px); line-height:1; text-shadow:0 0 18px rgba(255,196,96,.85), 0 2px 4px rgba(6,10,20,.9); }
#aw-overlay .awcombo .u { font-size:20px; letter-spacing:.1em; margin-left:6px; color:#ffe9b0; }
#aw-overlay .awcombo .l { height:2px; margin-top:4px; background:linear-gradient(270deg,#ffe9b0,transparent); transform-origin:100% 50%; }
#aw-overlay .awcombo.hit .c { animation:awhit .2s cubic-bezier(.2,.9,.2,1); }
@keyframes awhit { from { transform:scale(1.55); } }
/* 注目の印・敵の体力 */
#aw-overlay .awlock { position:fixed; left:0; top:0; width:0; height:0; pointer-events:none; display:none; color:#fff3c9; }
#aw-overlay .awlock svg { position:absolute; left:-36px; top:-36px; width:72px; height:72px; overflow:visible; filter:drop-shadow(0 0 6px rgba(255,200,90,.9)); animation:awlk .3s cubic-bezier(.2,.9,.2,1); }
@keyframes awlk { from { transform:scale(2.1) rotate(45deg); opacity:0; } }
#aw-overlay .awfoe { position:fixed; left:0; top:0; pointer-events:none; display:none; width:92px; margin-left:-46px; text-align:center; font-size:12px; font-weight:700; letter-spacing:.06em; }
#aw-overlay .awfoe .b { height:4px; margin-top:3px; background:rgba(8,14,28,.72); box-shadow:0 0 0 1px rgba(236,217,160,.45); position:relative; overflow:hidden; }
#aw-overlay .awfoe .b i { position:absolute; inset:0; transform-origin:0 50%; background:#fff3d4; transition:transform .5s .12s; } #aw-overlay .awfoe .b u { position:absolute; inset:0; transform-origin:0 50%; background:linear-gradient(90deg,#c93b57,#ff7d84); }
#aw-overlay .awseam { position:fixed; left:50%; top:66%; transform:translateX(-50%); pointer-events:none; opacity:0; transition:opacity .16s; font-family:"Shippori Mincho",serif; font-weight:800; font-size:30px; letter-spacing:.18em; text-align:center; color:#ffe9b0; text-shadow:0 0 16px rgba(255,190,80,.95), 0 1px 3px rgba(6,10,20,.9); }
#aw-overlay .awseam small { display:block; margin-top:2px; font-size:13px; font-weight:700; letter-spacing:.1em; color:#fff8e8; }
#aw-overlay .awseam.on { opacity:1; }
`;
const FOES = 5;

export function createCombatCues(ctx, S, ui) {
  // ── VR: a soft ring of colour around the view, 0.3 m in front of the eyes ──
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 40, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: WARM, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), mat);
  quad.name = 'ui:zonecue';
  quad.position.set(0, 0, -0.3);
  quad.renderOrder = 95;
  quad.frustumCulled = false;
  quad.visible = false;
  if (ctx.camera) ctx.camera.add(quad);
  try { const r = ctx.renderer; if (r && r.compile) r.compile(quad, ctx.camera, ctx.scene); } catch (e) { /* compiled on first use */ }

  // ── PC ──
  let zoneEl = null, artEl = null, comboEl = null, comboC = null, comboU = null, comboL = null, lockEl = null, seamEl = null;
  const foes = [];
  const mk = (host, cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; host.appendChild(d); return d; };
  try {
    if (!document.getElementById('awui-combat-style')) { const st = document.createElement('style'); st.id = 'awui-combat-style'; st.textContent = CSS; document.head.appendChild(st); }
    const host = (ui.overlay && ui.overlay.root) || document.getElementById('aw-overlay');
    if (host) {
      zoneEl = mk(host, 'awui-zone');
      const w = mk(host, 'hudpart');
      for (let i = 0; i < FOES; i++) { const d = mk(w, 'awfoe', '<span></span><div class="b"><i></i><u></u></div>'); foes.push({ d, n: d.firstChild, i: d.querySelector('i'), u: d.querySelector('u'), id: null }); }
      lockEl = mk(w, 'awlock');
      seamEl = mk(w, 'awseam');
      artEl = mk(w, 'awart', '<div class="n"></div><div class="e"></div>');
      comboEl = mk(w, 'awcombo', '<span class="c"></span><span class="u"></span><div class="l"></div>');
      [comboC, comboU, comboL] = [comboEl.querySelector('.c'), comboEl.querySelector('.u'), comboEl.querySelector('.l')];
    }
  } catch (e) { zoneEl = null; }

  const _p = new THREE.Vector3();
  /** 世界の点 → 画面の点（うしろなら null） */
  function toScreen(x, y, z) {
    _p.set(x, y, z).project(ctx.camera);
    return _p.z > -1 && _p.z < 1 ? [(_p.x * 0.5 + 0.5) * innerWidth, (0.5 - _p.y * 0.5) * innerHeight] : null;
  }
  const isVR = () => !!ctx.flags?.xr;
  function artName(name, en, gold) {
    if (isVR()) {   // VR：いちばん近い敵の頭の上に、短く
      const P = ctx.player?.pos; let e = null, bd = 9;
      for (const x of ctx.game?.enemies?.list || []) { if (x.state === 'dead' || !P) continue; const d = x.center.distanceTo(P); if (d < bd) { bd = d; e = x; } }
      if (e) ctx.events.emit('ui:float', { text: name, en, ms: 1000, pos: { x: e.center.x, y: e.center.y + (e.def.height || 1) * 0.6 + 0.35, z: e.center.z } });
      return;
    }
    if (!artEl) return;
    const n = artEl.firstChild; n.innerHTML = '';
    [...(isEn(ctx) ? en : name)].forEach((c, i) => { const b = document.createElement('b'); b.textContent = c === ' ' ? '\u00a0' : c; b.style.animationDelay = `${(i * (isEn(ctx) ? 0.02 : 0.055)).toFixed(3)}s`; n.appendChild(b); });
    artEl.lastChild.textContent = isEn(ctx) ? '' : en;
    artEl.classList.remove('go'); artEl.classList.toggle('gold', !!gold); void artEl.offsetWidth; artEl.classList.add('go');
  }
  function comboHit(n, word) {
    S.combo = n; S.comboT = n ? 2.6 : 0;
    if (!comboEl || (n < 2 && !word)) return;
    comboC.textContent = word || String(n); comboU.textContent = word ? '' : isEn(ctx) ? 'HITS' : '連';
    comboC.style.fontSize = word ? '34px' : ''; comboEl.classList.remove('hit'); void comboEl.offsetWidth; comboEl.classList.add('hit');
  }
  const LOCK = '<svg viewBox="-36 -36 72 72" fill="none" stroke="currentColor" stroke-width="2"><path d="M-9 -27L0 -34L9 -27M-9 27L0 34L9 27M-27 -9L-34 0L-27 9M27 -9L34 0L27 9"/><circle r="2.500" fill="currentColor" stroke="none"/></svg>';

  let pulseT = 0, peak = 0;
  function pulse(warm) {
    pulseT = PULSE; peak = warm ? 0.5 : 0.28;
    mat.color.setHex(warm ? WARM : COOL);
    if (zoneEl) zoneEl.style.setProperty('--zc', warm ? 'rgba(255,160,74,0.5)' : 'rgba(143,180,255,0.32)');
  }
  const on = (n, f) => ctx.events && ctx.events.on(n, (p) => { try { f(p || {}); } catch (e) { /* never break the emitter */ } });
  on('safe:enter', (p) => {
    if (p.quiet) return;
    pulse(true);
    const Q = ctx.game && ctx.game.quest;
    if (Q && !Q.flags.safeHint && p.id !== 'interior' && (Q.stage || 0) >= 1) {
      Q.flags.safeHint = true;
      ui.toast('火のそばに、凪は来ない', { sub: 'NO NAGI COMES NEAR A FIRE', kind: 'info', ms: 4500, tag: 'safe' });
    }
  });
  on('safe:leave', (p) => { if (!p.quiet) pulse(false); });
  on('arts:hit', (p) => { if (p.combo) comboHit(p.combo); });
  on('counter', () => { S.counterT = 1.6; if (!ctx.items?.arts) comboHit(S.combo || 1, tr(ctx, '返し', 'RIPOSTE')); });
  on('arts:use', (p) => artName(p.name, p.en, p.id === 'issen' || p.id === 'quake'));
  on('dodge:just', () => comboHit(S.combo || 1, tr(ctx, '見切り', 'PERFECT DODGE')));
  on('block', (p) => { if (p.perfect) comboHit(S.combo || 1, tr(ctx, 'はじき', 'PARRY')); });
  on('arts:lock', (p) => { if (lockEl) lockEl.innerHTML = p.id == null ? '' : LOCK; });
  const seen = new Map();   // 体力の線を出しておく時間（当てた敵・注目した敵）
  on('enemy:damage', (p) => { const e = p.enemy || (ctx.game?.enemies?.list || []).find((x) => x.id === p.id); if (e) seen.set(e, 4); });

  /** 敵の体力・注目の印・斬る向きの案内 */
  function foeTick(dt) {
    const E = ctx.game?.enemies, A = ctx.items?.arts, lock = A?.lock;
    for (const [e, t0] of seen) { if (t0 - dt <= 0 || e.state === 'dead') seen.delete(e); else seen.set(e, t0 - dt); }
    let n = 0;
    const put = (e) => {
      if (n >= foes.length || !e || e.state === 'dead' || !e.pos) return;
      const at = toScreen(e.center.x, e.center.y + (e.def.height || 1) * 0.62 + 0.18, e.center.z); if (!at) return;
      const f = foes[n++];
      if (f.id !== e) { f.id = e; f.n.textContent = isEn(ctx) ? e.def.en : e.def.name; f.i.style.transition = 'none'; }
      const k = Math.max(0, e.hp / e.maxHp), s = `scaleX(${k.toFixed(3)})`;
      if (f.s !== s) { f.s = s; f.u.style.transform = s; f.i.style.transform = s; }
      f.d.style.transform = `translate(${Math.max(60, Math.min(innerWidth - 60, at[0])).toFixed(1)}px,${Math.max(78, at[1] - 22).toFixed(1)}px)`; f.d.style.display = 'block'; f.n.style.display = e === lock || e.def.miniboss ? '' : 'none';
      if (f.i.style.transition === 'none') { void f.i.offsetWidth; f.i.style.transition = ''; }
    };
    if (E && S.hudVisible !== false && !ui.menuOpen) { put(lock); for (const e of seen.keys()) if (e !== lock) put(e); }
    for (let i = n; i < foes.length; i++) if (foes[i].id) { foes[i].id = null; foes[i].d.style.display = 'none'; }
    const at = lock && lock.state !== 'dead' && !ui.menuOpen ? toScreen(lock.center.x, lock.center.y, lock.center.z) : null;
    if (lockEl) { lockEl.style.display = at ? 'block' : 'none'; if (at) lockEl.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`; }
    if (seamEl) { const b = !!A?.seam; if (seamEl._b !== b) { seamEl._b = b; seamEl.classList.toggle('on', b); if (b) seamEl.innerHTML = tr(ctx, 'いま、一閃！<small>左クリック</small>', 'NOW — ISSEN<small>Left click</small>'); } }
  }

  return {
    update(dt, vr) {
      if (pulseT > 0) {
        pulseT = Math.max(0, pulseT - dt);
        const t = PULSE - pulseT, k = t < 0.25 ? t / 0.25 : pulseT / (PULSE - 0.25);
        const a = peak * Math.max(0, Math.min(1, k));
        mat.opacity = a;
        quad.visible = !!vr && a > 0.005 && S.hudVisible !== false;
        if (zoneEl) { zoneEl.style.display = !vr && a > 0.005 ? 'block' : 'none'; zoneEl.style.opacity = String(a / peak); }
      } else if (quad.visible || (zoneEl && zoneEl.style.display === 'block')) {
        quad.visible = false; if (zoneEl) zoneEl.style.display = 'none';
      }
      if (S.counterT > 0) S.counterT -= dt;
      if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) S.combo = 0; if (comboL) comboL.style.transform = `scaleX(${Math.max(0, S.comboT / 2.6).toFixed(2)})`; }
      if (!vr) { foeTick(dt); if (comboEl) comboEl.classList.toggle('on', S.comboT > 0 && S.hudVisible !== false); }
    },
    hideAll() { quad.visible = false; if (zoneEl) zoneEl.style.display = 'none'; if (comboEl) comboEl.classList.remove('on'); },
    artName,
    pulse,
  };
}
