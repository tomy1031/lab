// js/ui/overlay.js — Breath of the Wild–inspired minimalist PC HUD, circular Stamina Wheel,
// circular Mini-Map Radar, Left/Right Hand strip, Auto-Pickup feed, Contextual Prompts,
// Immersive 3D Memory Flashback Cinema, and Time-Stopping Item Box overlay.
import { hearts, staminaWheel, C } from './text.js';
import { drawIcon } from './icons.js';
import { isEn, t } from '../core/i18n.js';

const CSS = `
body.awui-menu-open #aw-hint, body.awui-menu-open #aw-resume { display:none !important; }
body.desktop.unlocked #aw-overlay .awui-toast { bottom:calc(22vh + 40px); }
#aw-overlay .awui {
  position:absolute; inset:0; width:100vw; height:100vh; overflow:hidden;
  font-family:"Zen Kaku Gothic New","Noto Sans JP","Hiragino Sans",system-ui,sans-serif;
  color:#f2ece0; pointer-events:none;
}

/* ── Top-Left: Floating Ruby Hearts + MP Bar + RPG Level/Gold ── */
#aw-overlay .awui-tl { position:fixed; left:22px; top:16px; display:flex; flex-direction:column; gap:5px; filter:drop-shadow(0 2px 6px rgba(0,0,0,0.65)); }
#aw-overlay .awui-tl canvas { display:block; }
#aw-overlay .awui-mp-row { display:flex; align-items:center; gap:8px; padding-left:2px; }
#aw-overlay .awui-mp-bar {
  width:154px; height:9px; border-radius:999px; overflow:hidden;
  background:rgba(10,14,22,0.82); border:1px solid rgba(106,232,255,0.45);
}
#aw-overlay .awui-mp-bar > div {
  height:100%; width:100%; background:linear-gradient(90deg, #3294ff, #6ae8ff); transition:width .18s ease-out;
}
#aw-overlay .awui-mp-txt { font-size:11px; font-weight:800; color:#8ceeff; letter-spacing:.06em; font-variant-numeric:tabular-nums; }
#aw-overlay .awui-rpg {
  display:flex; align-items:center; gap:9px; padding-left:2px; font-size:12px; font-weight:700; letter-spacing:.05em;
}
#aw-overlay .awui-lv {
  background:rgba(232,208,142,0.2); border:1px solid rgba(232,208,142,0.65); color:#ffe394;
  border-radius:4px; padding:1px 7px; font-size:11.5px; font-weight:800;
}
#aw-overlay .awui-exp-bar { width:72px; height:5px; border-radius:99px; background:rgba(255,255,255,0.16); overflow:hidden; }
#aw-overlay .awui-exp-bar > div { height:100%; width:0%; background:#5ceeff; transition:width .25s; }
#aw-overlay .awui-gold { color:#ffe394; font-weight:800; font-variant-numeric:tabular-nums; }
#aw-overlay .awui-meta { display:flex; align-items:center; gap:12px; font-size:11.5px; letter-spacing:.08em; color:rgba(242,236,224,0.84); padding-left:2px; }
#aw-overlay .awui-meta b { color:#5ceeff; font-weight:700; }
#aw-overlay .awui-meta i { font-style:normal; color:#e8d08e; font-weight:700; }

/* ── Bottom-Center: Intuitive 1-Tap Magic Dock + Browser Voice Casting Toggle ── */
#aw-overlay .awui-magic-dock {
  position:fixed; left:50%; bottom:16px; transform:translateX(-50%);
  display:flex; align-items:center; gap:5px; pointer-events:auto;
  background:rgba(10,14,22,0.82); border:1px solid rgba(232,208,142,0.34); border-radius:8px;
  padding:4px 6px; backdrop-filter:blur(8px); box-shadow:0 8px 24px rgba(0,0,0,0.45);
}
#aw-overlay .awui-spell {
  position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center;
  min-width:56px; padding:4px 6px 3px; border-radius:6px; cursor:pointer;
  background:rgba(18,26,40,0.86); border:1px solid rgba(255,255,255,0.16); color:#f6f1e4;
  font-family:inherit; transition:transform .12s, border-color .15s, background .15s, opacity .15s;
}
#aw-overlay .awui-spell:hover { transform:translateY(-2px); border-color:var(--sc, #5ceeff); background:rgba(28,40,60,0.95); }
#aw-overlay .awui-spell.is-sel { border-color:var(--sc, #5ceeff); box-shadow:0 0 12px rgba(92,238,255,0.22); }
#aw-overlay .awui-spell.is-low { opacity:0.46; }
#aw-overlay .awui-spell .k {
  position:absolute; left:3px; top:2px; font-size:9px; font-weight:800; color:#080c14;
  background:var(--sc, #5ceeff); border-radius:3px; padding:0 3.5px; line-height:1.3;
}
#aw-overlay .awui-spell .ic { font-size:15px; line-height:1.1; }
#aw-overlay .awui-spell .nm { font-size:10.5px; font-weight:700; white-space:nowrap; margin-top:1px; }
#aw-overlay .awui-spell .mp { font-size:9px; color:rgba(160,224,255,0.85); font-variant-numeric:tabular-nums; }
#aw-overlay .awui-spell .cd {
  position:absolute; inset:0; display:none; align-items:center; justify-content:center;
  background:rgba(6,10,18,0.74); border-radius:6px; font-size:12px; font-weight:800; color:#ffe394;
}
#aw-overlay .awui-spell.on-cd .cd { display:flex; }
#aw-overlay .awui-voice-btn {
  display:flex; flex-direction:column; align-items:center; justify-content:center;
  min-width:62px; padding:5px 7px 4px; border-radius:6px; cursor:pointer;
  background:rgba(22,30,46,0.88); border:1px solid rgba(232,208,142,0.42); color:#f6f1e4;
  font-family:inherit; transition:all .15s;
}
#aw-overlay .awui-voice-btn:hover { border-color:#5ceeff; color:#fff; }
#aw-overlay .awui-voice-btn.is-on {
  background:rgba(92,238,255,0.22); border-color:#5ceeff; color:#ffffff;
  box-shadow:0 0 14px rgba(92,238,255,0.45);
}
#aw-overlay .awui-voice-btn .ic { font-size:14px; line-height:1.1; }
#aw-overlay .awui-voice-btn .nm { font-size:10px; font-weight:700; white-space:nowrap; margin-top:1px; }
#aw-overlay .awui-voice-btn .sub { font-size:8.5px; color:#5ceeff; letter-spacing:.04em; }
@media (max-width: 820px) {
  #aw-overlay .awui-magic-dock { bottom:92px; transform:translateX(-50%) scale(0.9); }
}

/* ── Top-Center: Sleek BotW-inspired Compass & Objective Ribbon ── */
#aw-overlay .awui-compass-wrap {
  position:fixed; left:50%; top:14px; transform:translateX(-50%);
  display:flex; flex-direction:column; align-items:center; gap:4px;
}
#aw-overlay .awui-compass {
  position:relative; width:min(360px, 50vw); height:24px;
  background:linear-gradient(90deg, rgba(10,14,20,0) 0%, rgba(10,14,20,0.68) 18%, rgba(10,14,20,0.68) 82%, rgba(10,14,20,0) 100%);
  border-bottom:1px solid rgba(232,208,142,0.32);
  display:flex; align-items:center; justify-content:center; gap:10px; padding:0 24px;
  font-size:13px; letter-spacing:.08em;
}
#aw-overlay .awui-compass .arr { width:16px; height:16px; transition:transform .16s ease-out; flex:none; }
#aw-overlay .awui-compass .txt { color:#fcf9f0; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:250px; }
#aw-overlay .awui-compass .dist { color:#ffe394; font-weight:700; font-variant-numeric:tabular-nums; white-space:nowrap; }

/* ── Circular BotW Stamina / Tailwind Wheel ── */
#aw-overlay .awui-wheel {
  position:fixed; left:calc(50% + 78px); top:calc(50% - 34px);
  width:68px; height:68px; transition:opacity .3s ease;
  filter:drop-shadow(0 2px 8px rgba(0,0,0,0.6));
}
#aw-overlay .awui-wheel-lbl {
  position:absolute; left:50%; top:100%; transform:translateX(-50%); margin-top:2px;
  font-size:10px; letter-spacing:.14em; color:#ffe394; white-space:nowrap; font-weight:700;
  text-shadow:0 1px 4px rgba(0,0,0,0.85);
}

/* ── Trial / Boss Progress Bar ── */
#aw-overlay .awui-trial {
  position:fixed; left:50%; top:50px; transform:translateX(-50%);
  width:min(380px, 58vw); padding:7px 14px; display:none;
  background:rgba(10,14,20,0.78); border:1px solid rgba(232,208,142,0.38); border-radius:4px;
}
#aw-overlay .awui-trial .row { display:flex; justify-content:space-between; font-size:13px; margin-bottom:5px; }
#aw-overlay .awui-trial .row b { color:#ffe394; }
#aw-overlay .awui-tbar { height:6px; background:rgba(242,236,224,0.14); border-radius:3px; overflow:hidden; }
#aw-overlay .awui-tbar > div { height:100%; width:0; background:linear-gradient(90deg, #5ceeff, #ffe394); transition:width .2s; }

/* ── Bottom-Left: Left/Right Hand Equip Bar + Pickup Feed + Minimal Fitness Telemetry ── */
#aw-overlay .awui-bl-wrap {
  position:fixed; left:16px; bottom:16px; display:flex; flex-direction:column; gap:6px; align-items:flex-start;
}
#aw-overlay .awui-feed { display:flex; flex-direction:column; gap:4px; min-height:22px; }
#aw-overlay .awui-feed-row {
  background:linear-gradient(90deg, rgba(10,14,20,0.82) 0%, rgba(10,14,20,0.15) 100%);
  border-left:2px solid #5ceeff; padding:4px 14px 4px 10px;
  font-size:13px; font-weight:600; color:#fcf9f0; letter-spacing:.04em;
  animation:awuiSlideIn .22s ease-out;
}
@keyframes awuiSlideIn { from { opacity:0; transform:translateX(-10px); } to { opacity:1; transform:translateX(0); } }

#aw-overlay .awui-hands { display:flex; align-items:center; gap:5px; pointer-events:auto; }
#aw-overlay .awui-hand {
  display:flex; align-items:center; gap:6px; padding:4px 8px 4px 6px; min-width:94px; max-width:118px;
  background:rgba(10,14,20,0.78); border:1px solid rgba(232,208,142,0.28); border-radius:4px;
  backdrop-filter:blur(6px); cursor:pointer; transition:border-color .15s, background .15s;
}
#aw-overlay .awui-hand:hover { border-color:#5ceeff; background:rgba(16,24,36,0.88); }
#aw-overlay .awui-hand .tag {
  font-size:9.5px; font-weight:800; letter-spacing:.08em; padding:2px 4px; border-radius:2px;
  color:#080b11; line-height:1;
}
#aw-overlay .awui-hand.l .tag { background:#5ceeff; }
#aw-overlay .awui-hand.r .tag { background:#ffe394; }
#aw-overlay .awui-hand canvas { width:24px; height:24px; flex:none; }
#aw-overlay .awui-hand .nm { font-size:11.5px; font-weight:700; color:#fcf9f0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:64px; }
#aw-overlay .awui-hand .sub { font-size:9px; color:rgba(232,224,204,0.62); letter-spacing:.06em; }
#aw-overlay .awui-boxbtn {
  padding:6px 8px; background:rgba(10,14,20,0.78); border:1px solid rgba(232,208,142,0.38); border-radius:4px;
  color:#e8d08e; font-size:11px; font-weight:700; letter-spacing:.04em; cursor:pointer;
  backdrop-filter:blur(6px); transition:all .15s; white-space:nowrap;
}
#aw-overlay .awui-boxbtn:hover { border-color:#5ceeff; color:#fcf9f0; background:rgba(92,238,255,0.14); }
#aw-overlay .awui-fit {
  display:flex; align-items:baseline; gap:12px; font-size:11.5px; letter-spacing:.05em;
  color:rgba(242,236,224,0.78); text-shadow:0 1px 4px rgba(0,0,0,0.85); padding-left:2px;
}
#aw-overlay .awui-fit b { font-size:14px; font-weight:800; color:#fcf9f0; font-variant-numeric:tabular-nums; }
#aw-overlay .awui-fit em { font-style:normal; color:#5ceeff; font-weight:700; }

/* ── Bottom-Right: BotW Circular Mini-Map Radar + Quick Pills ── */
#aw-overlay .awui-br-wrap {
  position:fixed; right:16px; bottom:16px; display:flex; flex-direction:column; align-items:flex-end; gap:6px;
}
#aw-overlay .awui-radar-box {
  position:relative; width:126px; height:126px; pointer-events:auto; cursor:pointer;
  filter:drop-shadow(0 4px 14px rgba(0,0,0,0.6));
}
#aw-overlay .awui-radar-box canvas { display:block; width:126px; height:126px; }
#aw-overlay .awui-radar-time {
  position:absolute; left:50%; bottom:-6px; transform:translateX(-50%);
  background:rgba(10,14,20,0.88); border:1px solid rgba(232,208,142,0.42); border-radius:999px;
  padding:1px 9px; font-size:10px; font-weight:700; color:#e8d08e; letter-spacing:.08em; white-space:nowrap;
}
#aw-overlay .awui-pills { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:4px; max-width:215px; pointer-events:auto; }
#aw-overlay .awui-pill {
  background:rgba(10,14,20,0.78); border:1px solid rgba(232,208,142,0.3); border-radius:4px;
  padding:3px 7px; font-size:10.5px; font-weight:700; color:#f2ece0; cursor:pointer;
  letter-spacing:.04em; backdrop-filter:blur(4px); transition:border-color .15s;
}
#aw-overlay .awui-pill:hover { border-color:#5ceeff; color:#5ceeff; }

/* ── Contextual Action Prompt (Cliff Climb / Paraglider / Memory Echo) ── */
#aw-overlay .awui-ctx {
  position:fixed; left:50%; bottom:104px; transform:translateX(-50%); display:none;
  background:linear-gradient(90deg, rgba(10,14,20,0) 0%, rgba(10,14,20,0.84) 16%, rgba(10,14,20,0.84) 84%, rgba(10,14,20,0) 100%);
  border-top:1px solid rgba(92,238,255,0.45); border-bottom:1px solid rgba(92,238,255,0.45);
  padding:7px 28px; font-size:14px; font-weight:700; color:#fcf9f0; letter-spacing:.08em; white-space:nowrap;
}
#aw-overlay .awui-ctx kbd {
  display:inline-block; background:rgba(92,238,255,0.18); border:1px solid #5ceeff; color:#5ceeff;
  border-radius:3px; padding:0 6px; margin:0 4px; font-family:inherit; font-size:12px;
}

/* ── Sweeping BotW Area / Quest Banner ── */
#aw-overlay .awui-title {
  position:fixed; left:50%; top:14vh; transform:translateX(-50%);
  width:max-content; max-width:90vw; text-align:center; display:none;
  text-shadow:0 3px 18px rgba(0,0,0,0.85);
}
#aw-overlay .awui-title .m {
  font-family:"Shippori Mincho","Cinzel",Georgia,serif;
  font-size:clamp(28px, 4.2vw, 44px); font-weight:700; letter-spacing:.18em; color:#fcf9f0; line-height:1.2;
}
#aw-overlay .awui-title .rule {
  width:min(360px, 60vw); height:1px; margin:6px auto;
  background:linear-gradient(90deg, transparent, #e8d08e, transparent);
}
#aw-overlay .awui-title .s { font-size:12px; color:#e8d08e; letter-spacing:.34em; font-weight:600; }

/* ── Toast Notification ── */
#aw-overlay .awui-toast {
  position:fixed; left:50%; bottom:154px; transform:translateX(-50%); display:none;
  padding:8px 22px 8px 16px; max-width:min(540px, 86vw);
  background:rgba(10,14,20,0.86); border:1px solid rgba(232,208,142,0.34); border-left:3px solid #ffe394;
  border-radius:4px; backdrop-filter:blur(6px);
}
#aw-overlay .awui-toast .m { font-size:15px; font-weight:700; color:#fcf9f0; }
#aw-overlay .awui-toast .s { font-size:11px; color:rgba(232,224,204,0.7); margin-top:2px; letter-spacing:.08em; }

/* ── Controls Popover ── */
#aw-overlay .awui-help {
  position:fixed; right:22px; bottom:196px; padding:12px 16px; font-size:12px; line-height:1.75;
  background:rgba(10,14,20,0.9); border:1px solid rgba(232,208,142,0.38); border-radius:6px;
  backdrop-filter:blur(8px); max-width:320px; pointer-events:auto; display:none;
}
#aw-overlay .awui-help.open { display:block; }
#aw-overlay .awui-help h4 { margin:0 0 6px; font-size:12px; color:#e8d08e; letter-spacing:.14em; }
#aw-overlay .awui-help ul { margin:0; padding-left:1.1em; }
#aw-overlay .awui-help kbd { font-family:inherit; border:1px solid rgba(232,208,142,0.4); border-radius:3px; padding:0 4px; font-size:11px; color:#ffe394; }

/* ── Time-Stopping BotW Item Box Overlay ── */
#aw-overlay .awui-backdrop {
  position:fixed; inset:0; background:rgba(6,9,14,0.52); backdrop-filter:blur(4px);
  display:none; pointer-events:auto;
}
#aw-overlay .awui-menu {
  position:fixed; left:50%; top:50%; transform:translate(-50%,-50%);
  display:none; pointer-events:auto; z-index:20;
}
#aw-overlay .awui-menu canvas {
  width:min(800px, 94vw, calc(86vh * 1.25));
  height:min(640px, 86vh, calc(94vw * 0.8));
  display:block; cursor:pointer; border-radius:8px;
  box-shadow:0 24px 64px rgba(0,0,0,0.75);
}

/* ── Immersive 3D Spatial Memory Flashback Cinema ── */
#aw-overlay .awui-mem-veil {
  position:fixed; inset:0; display:none; pointer-events:none;
  background:radial-gradient(ellipse at center, rgba(92,238,255,0) 48%, rgba(16,44,64,0.48) 100%);
  transition:opacity .6s;
}
#aw-overlay .awui-mem-bar-top, #aw-overlay .awui-mem-bar-bot {
  position:fixed; left:0; right:0; height:42px; background:rgba(6,9,14,0.86); display:none; pointer-events:none;
}
#aw-overlay .awui-mem-bar-top { top:0; border-bottom:1px solid rgba(92,238,255,0.28); }
#aw-overlay .awui-mem-bar-bot { bottom:0; border-top:1px solid rgba(92,238,255,0.28); }
#aw-overlay .awui-mem-sub {
  position:fixed; left:50%; bottom:58px; transform:translateX(-50%); display:none; pointer-events:none;
  text-align:center; max-width:min(680px, 88vw); padding:10px 28px;
  background:linear-gradient(90deg, rgba(8,12,18,0) 0%, rgba(8,12,18,0.82) 15%, rgba(8,12,18,0.82) 85%, rgba(8,12,18,0) 100%);
}
#aw-overlay .awui-mem-sub .tag { font-size:11px; letter-spacing:.26em; color:#5ceeff; font-weight:700; margin-bottom:4px; }
#aw-overlay .awui-mem-sub .sp { font-size:13px; letter-spacing:.16em; color:#ffe394; font-weight:700; }
#aw-overlay .awui-mem-sub .ln {
  font-family:"Shippori Mincho","Zen Kaku Gothic New",serif;
  font-size:clamp(18px, 2.3vw, 24px); font-weight:700; color:#fcf9f0; margin-top:4px;
  text-shadow:0 2px 10px rgba(0,0,0,0.9); line-height:1.45;
}
#aw-overlay .awui-mem-sub .ht { font-size:11px; color:rgba(232,224,204,0.62); margin-top:6px; letter-spacing:.12em; }

/* ── Screen effects ── */
#aw-overlay .awui-fade { position:fixed; inset:0; background:#fcf9f0; opacity:0; transition:opacity .6s; display:none; }
#aw-overlay .awui-hurt { position:fixed; inset:0; opacity:0; transition:opacity .35s; display:none; background:radial-gradient(ellipse at center, rgba(255,255,255,0) 55%, rgba(239,59,74,0.42) 100%); }
#aw-overlay .awui-still { position:fixed; inset:0; opacity:0; transition:opacity 1s; display:none; background:rgba(107,103,112,0.28); mix-blend-mode:saturation; }
#aw-overlay .awui-warn { position:fixed; width:0; height:0; border-left:14px solid transparent; border-right:14px solid transparent; border-bottom:24px solid #ff3b5c; display:none; filter:drop-shadow(0 0 6px rgba(255,59,92,0.9)); }
#aw-overlay .awui-pause {
  position:fixed; left:50%; top:46%; transform:translate(-50%,-50%);
  padding:14px 36px; font-size:18px; letter-spacing:.2em; display:none;
  background:rgba(10,14,20,0.9); border:1px solid #e8d08e; border-radius:4px; color:#fcf9f0;
}
#aw-overlay .awui-cool {
  position:fixed; left:50%; bottom:54px; transform:translateX(-50%);
  padding:7px 18px; display:none; font-size:14px;
  background:rgba(10,14,20,0.84); border:1px solid rgba(232,208,142,0.38); border-radius:4px;
}
`;

export function createOverlay(ctx, S, ui) {
  const host = document.getElementById('aw-overlay');
  if (!host) return { update() {}, flash() {}, fade() {}, warn() {}, pushFeed() {}, setVisible() {} };
  if (!document.getElementById('awui-style')) {
    const st = document.createElement('style'); st.id = 'awui-style'; st.textContent = CSS; document.head.appendChild(st);
  }
  const root = document.createElement('div');
  root.className = 'awui';
  root.innerHTML = `
    <div class="awui-still"></div><div class="awui-hurt"></div>
    <div class="awui-mem-veil"></div><div class="awui-mem-bar-top"></div><div class="awui-mem-bar-bot"></div>
    <div class="awui-mem-sub"><div class="tag"></div><div class="sp"></div><div class="ln"></div><div class="ht">E / クリック：次へ  ·  Esc：記憶を閉じる</div></div>

    <div class="awui-tl">
      <canvas class="awui-hearts" width="320" height="36"></canvas>
      <div class="awui-mp-row">
        <div class="awui-mp-bar"><div class="mp-fill"></div></div>
        <span class="awui-mp-txt">MP 100/100</span>
      </div>
      <div class="awui-rpg">
        <span class="awui-lv">Lv.1</span>
        <div class="awui-exp-bar" title="EXP"><div class="exp-fill"></div></div>
        <span class="awui-gold">💰 60 G</span>
      </div>
      <div class="awui-meta"><span>✦ 思い出 <b class="m-cnt">0/6</b></span><span>▲ 結界塔 <i class="t-cnt">0/4</i></span></div>
    </div>

    <div class="awui-compass-wrap">
      <div class="awui-compass">
        <svg class="arr" viewBox="-12 -12 24 24"><path d="M0,-10 L7,7 L0,3 L-7,7 Z" fill="#ffe394" stroke="#080b11" stroke-width="1.8"/></svg>
        <span class="txt"></span>
        <span class="dist"></span>
      </div>
    </div>

    <div class="awui-wheel"><canvas width="68" height="68"></canvas><div class="awui-wheel-lbl"></div></div>
    <div class="awui-trial"><div class="row"><span class="n"></span><b class="v"></b></div><div class="awui-tbar"><div></div></div></div>

    <div class="awui-bl-wrap">
      <div class="awui-feed"></div>
      <div class="awui-hands">
        <div class="awui-hand l" title="クリックで装備BOXを開く"><span class="tag">L</span><canvas width="56" height="56"></canvas><div><div class="nm">素手</div><div class="sub">LEFT</div></div></div>
        <div class="awui-hand r" title="クリックで装備BOXを開く"><span class="tag">R</span><canvas width="56" height="56"></canvas><div><div class="nm">素手</div><div class="sub">RIGHT</div></div></div>
        <button class="awui-boxbtn" type="button">Tab BOX</button>
      </div>
      <div class="awui-fit">
        <span><b class="f-cad">0</b> spm <em class="f-gait"></em></span>
        <span><b class="f-steps">0</b> 歩</span>
        <span><b class="f-km">0.00</b> km</span>
      </div>
    </div>

    <div class="awui-magic-dock" aria-label="魔法ドック">
      <button class="awui-spell" type="button" data-spell="heal" style="--sc:#4ef29c" title="[1] ヒール (MP 25) — HP回復"><span class="k">1</span><span class="ic">✦</span><span class="nm">ヒール</span><span class="mp">MP 25</span><span class="cd"></span></button>
      <button class="awui-spell is-sel" type="button" data-spell="fire" style="--sc:#ff6e3a" title="[2] ファイア (MP 22) — 範囲爆発＋炎上"><span class="k">2</span><span class="ic">🔥</span><span class="nm">ファイア</span><span class="mp">MP 22</span><span class="cd"></span></button>
      <button class="awui-spell" type="button" data-spell="ice" style="--sc:#6ae8ff" title="[3] アイス (MP 20) — 敵を4.5秒凍結"><span class="k">3</span><span class="ic">❄</span><span class="nm">アイス</span><span class="mp">MP 20</span><span class="cd"></span></button>
      <button class="awui-spell" type="button" data-spell="thunder" style="--sc:#ffe364" title="[4] サンダー (MP 28) — 即着落雷＋防御破壊＋連鎖"><span class="k">4</span><span class="ic">⚡</span><span class="nm">サンダー</span><span class="mp">MP 28</span><span class="cd"></span></button>
      <button class="awui-voice-btn" type="button" title="[T] ブラウザ音声認識で魔法詠唱 (Web Speech API)"><span class="ic">🎤</span><span class="nm">音声魔法</span><span class="sub">OFF [T]</span></button>
    </div>

    <div class="awui-br-wrap">
      <div class="awui-radar-box" title="クリックで地図を開く (M)">
        <canvas width="138" height="138"></canvas>
        <div class="awui-radar-time">☀ 07:00</div>
      </div>
      <div class="awui-pills">
        <button class="awui-pill p-guild" type="button">⚔ ギルド</button>
        <button class="awui-pill p-shop" type="button">🛒 お店</button>
        <button class="awui-pill p-map" type="button">M 地図</button>
        <button class="awui-pill p-story" type="button">J 物語</button>
        <button class="awui-pill p-help" type="button">? 操作</button>
      </div>
    </div>

    <div class="awui-ctx"></div>
    <div class="awui-toast"><div class="m"></div><div class="s"></div></div>
    <div class="awui-title"><div class="m"></div><div class="rule"></div><div class="s"></div></div>
    <div class="awui-cool"></div>
    <div class="awui-pause">⏸ PAUSED — 一時停止</div>

    <div class="awui-help"><h4>操作ガイド  CONTROLS</h4><ul>
      <li><kbd>W</kbd> 歩く · <kbd>Shift</kbd>+<kbd>W</kbd> 走る · <kbd>A</kbd>/<kbd>D</kbd> 旋回 · マウスで見回す</li>
      <li><kbd>1</kbd> ヒール · <kbd>2</kbd> ファイア · <kbd>3</kbd> アイス · <kbd>4</kbd> サンダー · <kbd>T</kbd> <b>音声魔法 ON/OFF</b></li>
      <li><kbd>Space</kbd> ジャンプ → 空中で <kbd>Space</kbd> / <kbd>G</kbd> <b>パラセール滑空</b></li>
      <li>馬のそばで <kbd>E</kbd> <b>騎乗</b>（降りる時は <kbd>E</kbd> 長押し） · <kbd>V</kbd> <b>口笛で馬を呼ぶ</b></li>
      <li><kbd>Tab</kbd> / <kbd>I</kbd> <b>装備・魔法・ギルド・お店BOX</b>（時間停止してじっくり操作）</li>
      <li><kbd>E</kbd> 話す・思い出に触れる・木/崖登り · 左/右クリック 剣(満タンHP長押しビーム)・盾・弓</li>
      <li><kbd>M</kbd> 地図 · <kbd>J</kbd> 物語 · <kbd>H</kbd> HUD切替 · <kbd>P</kbd> 一時停止</li>
    </ul></div>

    <div class="awui-backdrop"></div>
    <div class="awui-menu"><canvas width="800" height="640"></canvas></div>
    <div class="awui-warn"></div>
    <div class="awui-fade"></div>`;
  host.appendChild(root);

  const $ = (s) => root.querySelector(s);
  const heartsCv = $('.awui-hearts'), hg = heartsCv.getContext('2d');
  const mpFillEl = $('.mp-fill'), mpTxtEl = $('.awui-mp-txt');
  const lvEl = $('.awui-lv'), expFillEl = $('.exp-fill'), goldEl = $('.awui-gold');
  const memCntEl = $('.m-cnt'), towCntEl = $('.t-cnt');
  const compassEl = $('.awui-compass'), objTxt = $('.awui-compass .txt'), objDist = $('.awui-compass .dist'), objArr = $('.awui-compass .arr');
  const wheelEl = $('.awui-wheel'), wheelCv = $('.awui-wheel canvas'), wg = wheelCv.getContext('2d'), wheelLbl = $('.awui-wheel-lbl');
  const trialEl = $('.awui-trial'), trialN = $('.awui-trial .n'), trialV = $('.awui-trial .v'), trialFill = $('.awui-tbar > div');
  const handLEl = $('.awui-hand.l'), handREl = $('.awui-hand.r');
  const handLCv = $('.awui-hand.l canvas'), handLG = handLCv.getContext('2d'), handLNm = $('.awui-hand.l .nm');
  const handRCv = $('.awui-hand.r canvas'), handRG = handRCv.getContext('2d'), handRNm = $('.awui-hand.r .nm');
  const spellBtns = [...root.querySelectorAll('.awui-spell')];
  const voiceBtn = $('.awui-voice-btn'), voiceBtnNm = $('.awui-voice-btn .nm'), voiceBtnSub = $('.awui-voice-btn .sub');
  const feedEl = $('.awui-feed');
  const fCad = $('.f-cad'), fGait = $('.f-gait'), fSteps = $('.f-steps'), fKm = $('.f-km');
  const radarCv = $('.awui-radar-box canvas'), radarG = radarCv.getContext('2d'), radarTime = $('.awui-radar-time');
  const ctxEl = $('.awui-ctx');
  const toastEl = $('.awui-toast'), toastM = $('.awui-toast .m'), toastS = $('.awui-toast .s');
  const titleEl = $('.awui-title'), titleM = $('.awui-title .m'), titleS = $('.awui-title .s');
  const helpEl = $('.awui-help'), backdropEl = $('.awui-backdrop'), menuEl = $('.awui-menu'), menuCv = $('.awui-menu canvas'), menuG = menuCv.getContext('2d');
  const memVeil = $('.awui-mem-veil'), memTop = $('.awui-mem-bar-top'), memBot = $('.awui-mem-bar-bot');
  const memSub = $('.awui-mem-sub'), memTag = $('.awui-mem-sub .tag'), memSp = $('.awui-mem-sub .sp'), memLn = $('.awui-mem-sub .ln');
  const fadeEl = $('.awui-fade'), hurtEl = $('.awui-hurt'), stillEl = $('.awui-still'), warnEl = $('.awui-warn'), pauseEl = $('.awui-pause'), coolEl = $('.awui-cool');

  // Interactive HUD clicks
  handLEl.addEventListener('click', (e) => { e.stopPropagation(); ui.openMenu('bag'); });
  handREl.addEventListener('click', (e) => { e.stopPropagation(); ui.openMenu('bag'); });
  $('.awui-boxbtn').addEventListener('click', (e) => { e.stopPropagation(); ui.openMenu('bag'); });
  $('.awui-radar-box').addEventListener('click', (e) => { e.stopPropagation(); ui.openMenu('map'); });
  $('.p-guild').addEventListener('click', (e) => { e.stopPropagation(); ui.openMenu('guild'); });
  $('.p-shop').addEventListener('click', (e) => { e.stopPropagation(); ui.openMenu('shop'); });
  $('.p-map').addEventListener('click', (e) => { e.stopPropagation(); ui.openMenu('map'); });
  $('.p-story').addEventListener('click', (e) => { e.stopPropagation(); ui.openMenu('story'); });
  $('.p-help').addEventListener('click', (e) => { e.stopPropagation(); helpEl.classList.toggle('open'); });
  spellBtns.forEach((b) => {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = b.dataset.spell;
      ctx.game?.magic?.cast?.(id);
    });
    b.addEventListener('mousedown', (e) => e.stopPropagation());
  });
  voiceBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ctx.game?.magic?.toggleVoice?.();
  });
  voiceBtn.addEventListener('mousedown', (e) => e.stopPropagation());
  backdropEl.addEventListener('click', (e) => { e.stopPropagation(); ui.closeMenu(); });
  menuCv.addEventListener('click', (e) => {
    const r = menuCv.getBoundingClientRect();
    ui.wrist.click((e.clientX - r.left) / r.width * 800, (e.clientY - r.top) / r.height * 640);
  });
  menuCv.addEventListener('mousedown', (e) => e.stopPropagation());
  S.domMenu = { dirty: true };

  // Auto-pickup side feed
  const feedItems = [];
  function pushFeed(text) {
    feedItems.push({ text, left: 2.8 });
    while (feedItems.length > 4) feedItems.shift();
    renderFeed();
  }
  function renderFeed() {
    feedEl.innerHTML = feedItems.map((f) => `<div class="awui-feed-row">+ ${f.text}</div>`).join('');
  }

  const set = (el, v) => { if (el._v !== v) { el._v = v; el.textContent = v; } };
  const css = (el, k, v) => { const key = '_s' + k; if (el[key] !== v) { el[key] = v; el.style[k] = v; } };
  const pct = (k) => Math.round(100 * Math.max(0, Math.min(1, k)));
  compassEl.dataset.disp = 'flex';
  const show = (el, b) => { const d = b ? (el.dataset.disp || 'block') : 'none'; if (el._d !== d) { el._d = d; el.style.display = d; } };
  let sigH = '', sigW = '', sigL = '', sigR = '', radarT = 0, ctxT = 0;
  let hurtT = 0, warnT = 0, fadeOn = false, lastToast = null, lastTitle = null, fadeTimer = 0, stillOn = false;

  function drawHandSlot(cv, g, nmEl, id) {
    g.clearRect(0, 0, cv.width, cv.height);
    if (id) {
      drawIcon(g, id, 28, 28, 44);
      const d = ctx.game?.itemInfo?.(id) || ctx.items?.defs?.[id];
      set(nmEl, d ? d.name : id);
    } else {
      set(nmEl, '素手');
    }
  }

  return {
    root,
    pushFeed,
    flash() {
      hurtT = 0.35;
      hurtEl.style.display = 'block';
      requestAnimationFrame(() => { hurtEl.style.opacity = '1'; });
    },
    fade(on) {
      fadeOn = on;
      clearTimeout(fadeTimer);
      if (on) { fadeEl.style.display = 'block'; requestAnimationFrame(() => { fadeEl.style.opacity = '1'; }); }
      else { fadeEl.style.opacity = '0'; fadeTimer = setTimeout(() => { if (!fadeOn) fadeEl.style.display = 'none'; }, 700); }
    },
    warn(angle, t) {
      warnT = t;
      const r = 0.45 * Math.min(window.innerWidth, window.innerHeight);
      const x = window.innerWidth / 2 + Math.sin(angle) * r, y = window.innerHeight / 2 - Math.cos(angle) * r;
      warnEl.style.left = `${x - 14}px`; warnEl.style.top = `${y - 12}px`;
      warnEl.style.transform = `rotate(${angle}rad)`;
      warnEl.style.display = 'block';
    },
    update(dt, vr) {
      root.style.display = vr ? 'none' : '';
      if (vr) return;

      // Feed expiry
      if (feedItems.length) {
        let changed = false;
        for (let i = feedItems.length - 1; i >= 0; i--) {
          feedItems[i].left -= dt;
          if (feedItems[i].left <= 0) { feedItems.splice(i, 1); changed = true; }
        }
        if (changed) renderFeed();
      }

      // 1. Ruby Hearts, MP Bar, Level/EXP/Gold & Story counters
      const v = S.vitals;
      const sh = `${v.hp}|${v.maxHp}`;
      if (sh !== sigH) {
        sigH = sh;
        const rows = Math.ceil(v.maxHp / 4) > 10 ? 2 : 1;
        heartsCv.height = rows * 32 + 4; heartsCv.width = 320;
        hg.clearRect(0, 0, 320, heartsCv.height);
        hearts(hg, 2, 2, 28, v.hp, v.maxHp, 10);
      }
      const mp = Math.round(v.mp ?? 100), maxMp = Math.max(1, Math.round(v.maxMp ?? 100));
      css(mpFillEl, 'width', `${pct(mp / maxMp)}%`);
      set(mpTxtEl, `MP ${mp}/${maxMp}`);
      set(lvEl, `Lv.${v.level ?? 1}`);
      css(expFillEl, 'width', `${pct((v.exp ?? 0) / Math.max(1, v.expNext ?? 100))}%`);
      set(goldEl, `💰 ${v.gold ?? 0} G`);

      const G = ctx.game;
      const memN = G?.memories ? G.memories.foundCount() : 0;
      const towN = G?.quest ? Object.values(G.quest.towers).filter(Boolean).length : 0;
      set(memCntEl, `${memN}/6`);
      set(towCntEl, `${towN}/4`);

      // 1b. Magic Dock live state (cooldowns, MP availability, Voice Magic active)
      const M = G?.magic;
      const enHud = isEn(ctx);
      if (M) {
        for (const b of spellBtns) {
          const id = b.dataset.spell;
          const sp = M.byId?.[id];
          if (!sp) continue;
          const cd = M.cooldown ? M.cooldown(id) : 0;
          b.classList.toggle('is-sel', M.selected === id);
          b.classList.toggle('is-low', mp < sp.mp);
          b.classList.toggle('on-cd', cd > 0.05);
          const nmNode = b.querySelector('.nm');
          const cdNode = b.querySelector('.cd');
          if (nmNode) set(nmNode, enHud ? sp.en : sp.name);
          if (cdNode && cd > 0.05) set(cdNode, `${cd.toFixed(1)}s`);
        }
        const vOn = !!M.voiceActive;
        voiceBtn.classList.toggle('is-on', vOn);
        set(voiceBtnNm, enHud ? 'Voice' : '音声魔法');
        set(voiceBtnSub, vOn ? (enHud ? 'ON ●' : '聞き取り中') : 'OFF [T]');
      }

      // 2. BotW Circular Stamina / Tailwind Wheel
      const pl = ctx.player;
      const activeStam = !!(pl && (pl.climbing || pl.gliding || pl.moving || v.tier > 0 || v.stamina > 2));
      css(wheelEl, 'opacity', activeStam ? '1' : '0.28');
      const sw = `${Math.round(v.stamina)}|${v.maxStamina}|${v.tier}`;
      if (sw !== sigW) {
        sigW = sw;
        wg.clearRect(0, 0, 68, 68);
        staminaWheel(wg, 34, 34, 24, v.stamina, v.maxStamina, v.tier);
        set(wheelLbl, v.tier >= 2 ? '追い風 II' : v.tier >= 1 ? '追い風 I' : (pl?.gliding ? '滑空' : pl?.climbing ? '登攀' : ''));
      }

      // 3. Compass / Objective Ribbon
      const o = S.objective;
      if (o && o.text) {
        show(compassEl, true);
        set(objTxt, o.text);
        set(objDist, S.objDist == null ? '' : S.objDist >= 1000 ? `${(S.objDist / 1000).toFixed(1)} km` : `${Math.round(S.objDist)} m`);
        const deg = Math.round((S.objBearing || 0) * 57.3 / 2) * 2;
        if (objArr._d !== deg) { objArr._d = deg; objArr.style.transform = 'rotate(' + deg + 'deg)'; }
        css(objArr, 'display', S.objDist == null ? 'none' : '');
      } else show(compassEl, false);

      // 4. Trial / Boss bar
      if (S.trial) {
        show(trialEl, true); set(trialN, S.trial.name); set(trialV, S.trial.label);
        const tp = pct(S.trial.k);
        if (trialFill._p !== tp) { trialFill._p = tp; trialFill.style.width = tp + '%'; }
      } else if (S.boss && S.boss.phase === 2) {
        const bp = pct(S.boss.k);
        show(trialEl, true); set(trialN, '殻をはがせ — その場で駆け足 140+ spm');
        if (trialFill._p !== bp) { trialFill._p = bp; trialFill.style.width = bp + '%'; set(trialV, bp + '%'); }
      } else show(trialEl, false);
      const still = !!(S.boss && S.boss.phase === 2);
      if (still !== stillOn) { stillOn = still; css(stillEl, 'display', still ? 'block' : 'none'); }
      css(stillEl, 'opacity', still ? '1' : '0');

      // 5. Left & Right Hand Equipped Display (shows Lance while riding!)
      const heldL = ctx.items?.held?.left?.id || '';
      const heldR = ctx.items?.held?.right?.id || '';
      const enMode = isEn(ctx);
      const rLance = !!(heldR === 'sword' && pl?.riding);
      const sigLNow = `${heldL}|${enMode ? 'e' : 'j'}`;
      const sigRNow = `${heldR}|${rLance ? 'L' : 'S'}|${enMode ? 'e' : 'j'}`;
      if (sigLNow !== sigL) { sigL = sigLNow; drawHandSlot(handLCv, handLG, handLNm, heldL); if (enMode && heldL) set(handLNm, ctx.items?.defs?.[heldL]?.en || heldL); else if (enMode) set(handLNm, 'Empty'); }
      if (sigRNow !== sigR) {
        sigR = sigRNow;
        drawHandSlot(handRCv, handRG, handRNm, heldR);
        if (rLance) set(handRNm, enMode ? 'Wind Lance' : '蒼風のランス');
        else if (enMode && heldR) set(handRNm, ctx.items?.defs?.[heldR]?.en || heldR);
        else if (enMode) set(handRNm, 'Empty');
      }

      // 6. Subtle Fitness Strip
      if (fCad._n !== S.cadence) { fCad._n = S.cadence; fCad.textContent = String(S.cadence); }
      set(fGait, S.gait === 'idle' ? '' : S.gait === 'walk' ? 'WALK' : S.gait === 'jog' ? 'JOG' : 'SPRINT');
      if (fSteps._n !== S.stepsToday) { fSteps._n = S.stepsToday; fSteps.textContent = S.stepsToday.toLocaleString(); }
      const km = Math.round(S.kmToday * 100);
      if (fKm._n !== km) { fKm._n = km; fKm.textContent = (km / 100).toFixed(2); }

      // 7. Circular BotW Mini-Map Radar (≈ 6 Hz)
      radarT -= dt;
      if (radarT <= 0 && !ui.menuOpen) {
        radarT = 0.16;
        try { ui.wrist.map && ui.wrist.map.drawMini(radarG, 138); } catch { /* stub */ }
        const h = ctx.world ? ctx.world.time : 7;
        const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
        const icon = (h >= 6 && h < 18) ? '☀' : '☾';
        set(radarTime, `${icon} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
      }

      // 8. Contextual Prompt (Charge / Hold Dismount / Memory / Horse / Hookshot / Tree & Cliff Climb / Paraglider)
      ctxT -= dt;
      if (ctxT <= 0) {
        ctxT = 0.10;
        let promptHtml = '';
        if (!ui.menuOpen && !S.memoryBeat) {
          const hkAim = ctx.items?.hookshot?.aimTarget;
          const disProg = pl?.horse_?.dismountProgress || 0;
          const chg = ctx.items?.melee?.chargeRatio || 0;
          const chgReady = !!ctx.items?.melee?.chargeReady;
          if (disProg > 0.02) {
            const pPct = Math.round(disProg * 100);
            promptHtml = t(ctx, `♞ 下馬中（<kbd>E</kbd> 長押し） ${pPct}%`, `♞ Dismounting (Hold <kbd>E</kbd>) ${pPct}%`);
          } else if (chg > 0.05) {
            promptHtml = chgReady
              ? t(ctx, `⚡ チャージ完了！ 離して蒼風の斬撃波を放つ`, `⚡ FULLY CHARGED! Release for Azure Sword Beam`)
              : t(ctx, `⚡ 蒼風チャージ中… ${Math.round(chg * 100)}%`, `⚡ Charging Azure Beam… ${Math.round(chg * 100)}%`);
          } else if (S.nearMemory) {
            promptHtml = t(ctx,
              `◆ <kbd>E</kbd> 光の記憶に触れる — 記憶 ${S.nearMemory.num}「${S.nearMemory.title}」`,
              `◆ <kbd>E</kbd> Touch Memory Pillar — Memory ${S.nearMemory.num}: ${S.nearMemory.en || S.nearMemory.title}`);
          } else if (ctx.game?.interiors?.nearAction) {
            const act = ctx.game.interiors.nearAction;
            promptHtml = `<kbd>E</kbd> ${enMode ? act.enLabel : act.label}`;
          } else if (pl?.riding) {
            promptHtml = t(ctx,
              `♞ 騎乗中（ランス形態） · <kbd>W</kbd> 速歩 · <kbd>Shift</kbd>+<kbd>W</kbd> 疾走 · <kbd>Space</kbd> 跳躍 · <kbd>E</kbd> 長押しで下馬`,
              `♞ Riding (Lance Form) · <kbd>W</kbd> Trot · <kbd>Shift+W</kbd> Gallop · <kbd>Space</kbd> Jump · Hold <kbd>E</kbd> Dismount`);
          } else if (pl?.hookshotting) {
            promptHtml = t(ctx, `⊕ フックショット移動中 · <kbd>Space</kbd> で離脱してパラセール`, `⊕ Grappling · <kbd>Space</kbd> Release to Paraglider`);
          } else if (pl?.climbing) {
            promptHtml = t(ctx, `▲ 登攀中 · <kbd>W/S</kbd> 上下 · <kbd>A/D</kbd> 横移動 · <kbd>Space</kbd> 跳び登り · <kbd>E</kbd> 離す`, `▲ Climbing · <kbd>W/S</kbd> Up/Down · <kbd>A/D</kbd> Strafe · <kbd>Space</kbd> Leap · <kbd>E</kbd> Let go`);
          } else if (pl?.gliding) {
            promptHtml = pl.inUpdraft
              ? t(ctx, `❖ 上昇気流！ 蒼風のパラセールで上昇中`, `❖ Updraft! Rising on the Azure Paraglider`)
              : t(ctx, `❖ パラセール滑空中 · <kbd>Space</kbd> / <kbd>G</kbd> で閉じる`, `❖ Gliding · <kbd>Space</kbd> / <kbd>G</kbd> Close`);
          } else if (pl?.airborne) {
            promptHtml = t(ctx, `❖ <kbd>Space</kbd> 蒼風のパラセールを開く`, `❖ <kbd>Space</kbd> Open Azure Paraglider`);
          } else if (pl?.horse_?.nearHorse?.(4.8)) {
            promptHtml = t(ctx, `♞ <kbd>E</kbd> 馬に乗る — MOUNT HORSE`, `♞ <kbd>E</kbd> Mount Horse`);
          } else if (hkAim && hkAim.kind === 'world') {
            const label = hkAim.sub === 'tree' ? t(ctx, '木に飛び移る', 'Hook Tree') : t(ctx, 'フックショットで飛び移る', 'Hookshot Grapple');
            promptHtml = `⊕ <kbd>${t(ctx, '左クリック', 'LMB')}</kbd> / <kbd>F</kbd> ${label}（${Math.round(hkAim.dist)} m）`;
          } else if (pl?.climbing_?.nearCliff?.()) {
            promptHtml = t(ctx, `▲ <kbd>E</kbd> 木・崖を掴んで登る`, `▲ <kbd>E</kbd> Grab Tree / Cliff to Climb`);
          }
        }
        if (promptHtml) {
          show(ctxEl, true);
          if (ctxEl._h !== promptHtml) { ctxEl._h = promptHtml; ctxEl.innerHTML = promptHtml; }
        } else show(ctxEl, false);
      }

      // 9. 3D Spatial Memory Flashback Cinema Overlay
      const mb = S.memoryBeat;
      document.body.classList.toggle('awui-memory-open', !!mb);
      show(memVeil, !!mb);
      show(memTop, !!mb);
      show(memBot, !!mb);
      show(memSub, !!mb);
      if (mb) {
        const eraTxt = mb.era ? ` — ${mb.era}` : '';
        set(memTag, `MEMORY ${mb.num} · ${mb.title}${eraTxt}  (${mb.i + 1}/${mb.of})`);
        set(memSp, `${mb.speaker}`);
        set(memLn, enMode ? `"${mb.line}"` : `「${mb.line}」`);
      }

      // 10. Toast & Sweeping Area Banner
      const toastItem = S.currentToast;
      if (toastItem !== lastToast) {
        lastToast = toastItem;
        if (toastItem) {
          toastM.textContent = toastItem.text || ''; toastS.textContent = toastItem.sub || '';
          toastEl.style.borderLeftColor = toastItem.kind === 'warn' ? '#ff9f43' : toastItem.kind === 'quest' ? '#5ceeff' : '#ffe394';
        }
        show(toastEl, !!toastItem);
      }
      if (toastItem) toastEl.style.opacity = String(Math.min(1, toastItem.left / 300));
      const ti = S.currentTitle;
      if (ti !== lastTitle) { lastTitle = ti; if (ti) { titleM.textContent = ti.text || ''; titleS.textContent = ti.sub || ''; } show(titleEl, !!ti); }
      if (ti) titleEl.style.opacity = String(Math.max(0, Math.min(1, ((ti.ms || 2400) - ti.left) / 300, ti.left / 600)));

      // 11. Time-Stopping Item Box Overlay
      const open = ui.menuOpen;
      show(backdropEl, open);
      show(menuEl, open);
      if (open && S.domMenu.dirty) { S.domMenu.dirty = false; menuG.clearRect(0, 0, 800, 640); menuG.drawImage(ui.wrist.panel.canvas, 0, 0); }
      show(pauseEl, !!ctx.paused && !open && ctx.pauseReason !== 'hidden' && ctx.pauseReason !== 'title');
      if (S.cooldown) { show(coolEl, true); set(coolEl, `クールダウン — ゆっくり歩こう ${Math.ceil(S.cooldown.left)} 秒`); } else show(coolEl, false);
      if (hurtT > 0) { hurtT -= dt; if (hurtT <= 0) { hurtEl.style.opacity = '0'; setTimeout(() => { if (hurtT <= 0) hurtEl.style.display = 'none'; }, 400); } }
      if (warnT > 0) { warnT -= dt; if (warnT <= 0) warnEl.style.display = 'none'; }
    },
  };
}
