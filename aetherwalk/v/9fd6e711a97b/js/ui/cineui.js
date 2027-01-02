// js/ui/cineui.js — 物語の場面の字幕。PC：上下の黒帯・題・一文字ずつの字幕・暗転・エンドロール。VR：目の少し下に浮く板。
import { makePanel, card, text, wrap, C } from './text.js';
import * as THREE from 'three';
import { isEn, t } from '../core/i18n.js';

const CSS = `
#aw-cine { position:fixed; inset:0; z-index:60; display:none; pointer-events:none; color:#fdf8ea; font-family:"Shippori Mincho","Hiragino Mincho ProN",serif; }
body.aw-cine-open #aw-cine, #aw-cine.fading { display:block; }
body.xr #aw-cine { display:none !important; }
body.aw-cine-open #aw-landing, body.aw-cine-open #aw-overlay, body.aw-cine-open #aw-hint, body.aw-cine-open #aw-resume, body.aw-cine-open #aw-back, body.aw-cine-open #aw-lang-top, body.aw-cine-open #aw-reticle { display:none !important; }
#aw-cine .bar { position:absolute; left:0; right:0; height:9.5vh; background:#030509; transition:transform .8s cubic-bezier(.2,.7,.2,1); } #aw-cine .bar.t { top:0; } #aw-cine .bar.b { bottom:0; }
body:not(.aw-cine-open) #aw-cine .bar.t { transform:translateY(-100%); } body:not(.aw-cine-open) #aw-cine .bar.b { transform:translateY(100%); }
#aw-cine .veil { position:absolute; inset:0; opacity:0; }
#aw-cine .sub { position:absolute; left:50%; bottom:calc(9.5vh + 26px); transform:translateX(-50%); width:min(1040px,86vw); text-align:center; opacity:0; transition:opacity .3s; text-shadow:0 0 3px rgba(3,6,14,.95), 0 1px 3px rgba(3,6,14,.95), 0 0 20px rgba(3,6,14,.8); }
#aw-cine .sub.on { opacity:1; }
#aw-cine .sub .n { display:block; font-weight:800; font-size:clamp(15px,1.3vw,19px); letter-spacing:.24em; margin:0 0 7px .24em; }
#aw-cine .sub .l { font-weight:700; font-size:clamp(20px,2.05vw,31px); line-height:1.7; letter-spacing:.055em; line-break:strict; word-break:keep-all; overflow-wrap:anywhere; text-wrap:balance; }
#aw-cine .sub .l i { font-style:normal; opacity:0; } #aw-cine .sub .l i.v { opacity:1; transition:opacity .22s; }
#aw-cine .sub.nar .l { font-weight:600; letter-spacing:.09em; }
#aw-cine .card { position:absolute; left:5vw; top:calc(9.5vh + 5vh); opacity:0; transform:translateY(8px); transition:opacity 1.1s, transform 1.4s; text-shadow:0 1px 4px rgba(3,6,14,.8), 0 0 26px rgba(3,6,14,.6); }
#aw-cine .card.on { opacity:1; transform:none; } #aw-cine .card small { display:block; font:700 13px "Shippori Mincho",serif; letter-spacing:.3em; color:#ffe9b0; margin-bottom:9px; } #aw-cine .card b { display:block; font-weight:800; font-size:clamp(26px,3vw,44px); letter-spacing:.14em; padding-bottom:12px; background:linear-gradient(90deg,#ffe9b0,rgba(255,233,176,.3) 60%,transparent) 0 100%/100% 1px no-repeat; }
#aw-cine .key { position:absolute; right:26px; bottom:3.1vh; font:600 13px "Zen Kaku Gothic New",system-ui,sans-serif; color:rgba(253,248,234,.62); letter-spacing:.05em; pointer-events:auto; }
#aw-cine .key button { all:unset; cursor:pointer; margin-left:18px; } #aw-cine .key button:hover { color:#ffe9b0; } #aw-cine kbd { font:700 11px "Zen Kaku Gothic New",system-ui; border:1px solid rgba(253,248,234,.42); border-radius:4px; padding:2px 7px; margin-right:6px; }
#aw-cine .ask { position:absolute; left:50%; bottom:calc(9.5vh + 30px); transform:translateX(-50%); pointer-events:auto; cursor:pointer; padding:13px 38px; font:800 clamp(18px,1.6vw,23px) "Shippori Mincho",serif; letter-spacing:.16em; color:#fff6dc; background:radial-gradient(closest-side,rgba(10,16,34,.86),rgba(10,16,34,0)); display:none; animation:awask 1.5s ease-in-out infinite alternate; text-shadow:0 0 16px rgba(255,220,140,.7); }
#aw-bark { position:fixed; left:50%; bottom:148px; transform:translate(-50%,6px); z-index:22; max-width:min(720px,78vw); text-align:center; opacity:0; transition:opacity .35s, transform .35s; pointer-events:none; text-shadow:0 0 3px rgba(3,6,14,.95), 0 1px 3px rgba(3,6,14,.95), 0 0 18px rgba(3,6,14,.75); color:#fdf8ea; font-family:"Shippori Mincho","Hiragino Mincho ProN",serif; }
body.aw-indoor #aw-bark { bottom:44px; } #aw-bark.on { opacity:1; transform:translate(-50%,0); } #aw-bark b { display:block; font-weight:800; font-size:14px; letter-spacing:.2em; margin:0 0 3px .2em; color:#a9f3ff; } #aw-bark.dark b { color:#ff9db0; } #aw-bark span { font-weight:700; font-size:clamp(17px,1.5vw,22px); line-height:1.6; letter-spacing:.05em; line-break:strict; word-break:keep-all; overflow-wrap:anywhere; text-wrap:balance; }
body.aw-cine-open #aw-bark, body.awui-talk-open #aw-bark, body.awui-menu-open #aw-bark, body.xr #aw-bark, body.aw-nohud #aw-bark { opacity:0 !important; }
@keyframes awask { to { text-shadow:0 0 30px rgba(255,226,150,1); transform:translate(-50%,-4px); } }
#aw-cine .roll { position:absolute; inset:0; overflow:hidden; display:none; text-align:center; } #aw-cine .roll > div { position:absolute; left:0; right:0; top:100%; text-shadow:0 0 14px rgba(3,6,14,.9); }
#aw-cine .roll h2 { font-weight:800; font-size:clamp(34px,4.6vw,66px); letter-spacing:.18em; margin:0 0 6px; } #aw-cine .roll h3 { font:700 14px "Shippori Mincho",serif; letter-spacing:.34em; color:#ffe9b0; margin:64px 0 12px; } #aw-cine .roll p { font-weight:600; font-size:clamp(17px,1.5vw,22px); line-height:2; letter-spacing:.1em; margin:0; }
`;

export function createCineUi(ctx, S, ui) {
  let bark = null, barkT = 0, barkNow = null, dom = null, $ = null, chars = [], shown = 0, typeT = 0, cur = null, cardT = 0, roll = null;
  try {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    dom = document.createElement('div'); dom.id = 'aw-cine';
    dom.innerHTML = '<div class="veil"></div><div class="roll"><div></div></div><div class="bar t"></div><div class="bar b"></div><div class="card"><small></small><b></b></div><div class="sub"><span class="n"></span><div class="l"></div></div><div class="ask"></div><div class="key"><button data-a="next"></button><button data-a="skip"></button></div>';
    document.body.appendChild(dom); $ = (q) => dom.querySelector(q);
    dom.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); const Cn = ctx.game?.cine; if (b) { e.stopPropagation(); if (b.dataset.a === 'skip') Cn?.skip(); else Cn?.press(); } else if (e.target.closest('.ask')) Cn?.press(); });
    bark = document.createElement('div'); bark.id = 'aw-bark'; bark.innerHTML = '<b></b><span></span>'; document.body.appendChild(bark);
  } catch { dom = null; }

  const panel = makePanel(ctx, 1080, 300, 1.62, { mipmaps: false, renderOrder: 95, depthTest: false });
  panel.mesh.name = 'ui:cine-board'; panel.mesh.visible = false; ctx.scene?.add(panel.mesh);
  const _h = new THREE.Vector3(), _t = new THREE.Vector3();

  function setLine(p) {
    cur = p;
    if (dom) {
      const sub = $('.sub'), l = $('.sub .l'); sub.classList.toggle('on', !!p.line); sub.classList.toggle('nar', !!p.narrator);
      const n = $('.sub .n'); n.textContent = p.name || ''; n.style.color = p.color || ''; n.style.display = p.name ? '' : 'none';
      l.innerHTML = ''; chars = [...(p.line || '')].map((c) => { const i = document.createElement('i'); i.textContent = c; l.appendChild(i); return i; }); shown = 0; typeT = 0.12;
      const a = $('.ask'); a.style.display = p.wait ? 'block' : 'none'; if (p.wait) { a.innerHTML = `<kbd>E</kbd> ${p.wait}`; }
      sub.style.bottom = p.wait ? 'calc(9.5vh + 92px)' : '';
    }
    drawVr();
  }
  function drawVr() {
    const g = panel.g, W = panel.w, H = panel.h; g.clearRect(0, 0, W, H); if (!cur) return;
    if (!cur.line && !cur.wait) { panel.flush(); return; }
    card(g, 8, 8, W - 16, H - 16, 14, 'rgba(6,10,18,0.8)', C.goldLine, false);
    const rows = wrap(g, cur.line || '', W - 80, 41, 600).slice(0, 3), gap = 53, foot = cur.bark ? 0 : 34, top = cur.name ? 44 : 0;
    let y = (H - foot - top - rows.length * gap) / 2 + (cur.name ? 30 : 0);
    if (cur.name) { text(g, cur.name, W / 2, y, { size: 30, weight: 800, color: cur.color || C.goldBright, align: 'center', serif: true }); y += 18; }
    rows.forEach((r, i) => text(g, r, W / 2, y + 40 + i * gap, { size: 41, weight: 600, color: '#fffbf2', align: 'center', serif: true }));
    if (!cur.bark) text(g, cur.wait ? `${t(ctx, 'トリガー', 'Trigger')}：${cur.wait}` : t(ctx, 'トリガー：つぎへ　　B：とばす', 'Trigger: Next     B: Skip'), W / 2, H - 24, { size: 22, weight: 700, color: cur.wait ? C.goldBright : 'rgba(200,220,240,.7)', align: 'center' });
    panel.flush();
  }

  const on = (n, f) => ctx.events?.on?.(n, (p) => { try { f(p || {}); } catch (e) { /* 字幕の失敗で場面を止めない */ } });
  on('cine:start', () => { cur = null; S.cine = true; if (dom) { $('.sub').classList.remove('on'); $('.key [data-a=next]').innerHTML = `<kbd>E</kbd>${t(ctx, 'つぎへ', 'Next')}`; $('.key [data-a=skip]').innerHTML = `<kbd>Esc</kbd>${t(ctx, 'とばす', 'Skip')}`; } });
  on('cine:act', (p) => { if (!dom) return; const c = $('.card'); const L = isEn(ctx) ? 1 : 0; if (p.title) { $('.card b').textContent = p.title[L]; $('.card small').textContent = p.era ? p.era[L] : ''; c.classList.add('on'); cardT = 4.6; } else { c.classList.remove('on'); cardT = 0; } });
  on('cine:line', setLine);
  // 歩きながらのひとこと（ミナ・影の王）：操作は止めない
  on('ui:bark', (p) => { barkNow = p; barkT = p.sec || 3.5; if (bark) { bark.firstChild.textContent = p.name || ''; bark.lastChild.textContent = p.line || ''; bark.classList.toggle('dark', p.tone === 'dark'); bark.classList.add('on'); } if (!ctx.game?.cine?.active) { const keep = cur; cur = { name: p.name, line: p.line, color: p.tone === 'dark' ? '#ff9db0' : '#a9f3ff', bark: true }; drawVr(); cur = keep; } });
  on('cine:end', () => { cur = null; S.cine = false; if (dom) { $('.sub').classList.remove('on'); $('.card').classList.remove('on'); $('.ask').style.display = 'none'; stopRoll(); } panel.mesh.visible = false; });
  on('cine:roll', (p) => startRoll(p.html, p.sec || 40));

  function startRoll(html, sec) { if (!dom) return; const r = $('.roll'), d = r.firstElementChild; d.innerHTML = html; r.style.display = 'block'; const h = d.offsetHeight; roll = { d, t: 0, T: sec, h }; }
  function stopRoll() { roll = null; if (dom) $('.roll').style.display = 'none'; }

  return {
    get typing() { return !!cur && !!cur.line && shown < chars.length; },
    finishTyping() { for (const c of chars) c.classList.add('v'); shown = chars.length; },
    update(dt, vr) {
      const Cn = ctx.game?.cine; if (!Cn) return;
      if (barkT > 0) { barkT -= dt; if (barkT <= 0 || Cn.active) { barkT = 0; barkNow = null; bark?.classList.remove('on'); } }
      const f = Cn.fade;
      if (dom) {
        const v = $('.veil'); v.style.opacity = f.k; v.style.background = f.color; dom.classList.toggle('fading', f.k > 0.001);
        if (cardT > 0) { cardT -= dt; if (cardT <= 0) $('.card').classList.remove('on'); }
        if (shown < chars.length && cur) {
          typeT += dt; const V = ctx.audio?.voices, sp = isEn(ctx) ? 0.022 : 0.05;
          while (shown < chars.length && typeT > 0) { const c = chars[shown].textContent; chars[shown++].classList.add('v'); typeT -= sp; if ('。！？…―'.includes(c)) typeT -= 0.16; else if (c === '、') typeT -= 0.1; }
        }
        if (roll) { roll.t += dt; const H = innerHeight, k = Math.min(1, roll.t / roll.T); roll.d.style.transform = `translateY(${-k * (H + roll.h)}px)`; }
      }
      const show = vr && ((Cn.active && cur && (cur.line || cur.wait)) || (!Cn.active && barkNow && barkT > 0 && !ctx.ui?.menuOpen && !ctx.game?.npcs?.talking));
      S.bark = !!show && !Cn.active;
      if (!show) { panel.mesh.visible = false; return; }
      _h.copy(ctx.input.head.pos); const yaw = ctx.input.head.yaw || 0; _t.set(_h.x + Math.sin(yaw) * 1.9, _h.y - (Cn.active ? 0.56 : 0.74), _h.z - Math.cos(yaw) * 1.9);
      if (!panel.mesh.visible || panel.mesh.position.distanceToSquared(_t) > 9) panel.mesh.position.copy(_t); else panel.mesh.position.add(S.carry);
      panel.mesh.position.lerp(_t, 1 - Math.exp(-dt / 0.24)); panel.mesh.lookAt(_h); panel.mesh.visible = true;
    },
    panel,
  };
}
