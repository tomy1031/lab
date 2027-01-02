// js/ui/overlay.js — PC の画面表示。景色を隠さないために、ふだんは ハート・方位・小さな地図・武器だけを出し、
// 魔法・風力・お金・経験は「いま使う時」だけ浮かび上がる。目的は変わった時と、立ち止まった時に読める。
import { hearts, staminaWheel } from './text.js';
import { drawIcon } from './icons.js';
import { glyph } from './glyphs.js';
import { isEn, t } from '../core/i18n.js';

const CSS = `
body.awui-menu-open #aw-hint, body.awui-menu-open #aw-resume { display:none !important; }
#aw-overlay .awui {
  --gold:#ecd9a0; --gold2:#ffe9b0; --aqua:#8ff0ff; --ink:#fbf6e9; --rub:#ff6b74; --night:rgba(9,14,26,.62);
  --min:"Shippori Mincho","Yu Mincho","Hiragino Mincho ProN",serif; --got:"Zen Kaku Gothic New","Noto Sans JP","Hiragino Sans",system-ui,sans-serif;
  position:absolute; inset:0; width:100vw; height:100vh; overflow:hidden; font-family:var(--got); color:var(--ink); pointer-events:none;
  text-shadow:0 1px 2px rgba(6,10,20,.85), 0 0 10px rgba(6,10,20,.45);
}
#aw-overlay .awui kbd { font:700 .78em/1.5 var(--got); display:inline-block; min-width:1.5em; padding:0 .45em; margin:0 .15em; text-align:center; color:#20242e; text-shadow:none;
  background:linear-gradient(#fffaf0,#e6dcc2); border-radius:4px; box-shadow:0 1px 0 #8f845f, 0 2px 6px rgba(0,0,0,.4); }
#aw-overlay .awui .gl { vertical-align:-.25em; filter:drop-shadow(0 1px 2px rgba(6,10,20,.8)); }
#aw-overlay .awui .fx { opacity:0; visibility:hidden; transition:opacity .45s ease, transform .45s ease, visibility 0s .45s; }
#aw-overlay .awui .fx.on { opacity:1; visibility:visible; transition:opacity .25s ease, transform .35s cubic-bezier(.2,.8,.2,1), visibility 0s; }
/* 会話・記憶・メニューのあいだは、ほかの表示を消して場面だけにする */
body.awui-talk-open #aw-overlay .hudpart, body.awui-memory-open #aw-overlay .hudpart, body.awui-menu-open #aw-overlay .hudpart { opacity:0 !important; visibility:hidden !important; transition:opacity .3s; }
body.awui-label-on #aw-overlay .feed { transform:translateY(-122px); }
body.aw-indoor #aw-overlay .strip, body.aw-indoor #aw-overlay .radar, body.aw-indoor #aw-overlay .goal, body.aw-indoor #aw-overlay .bl, body.aw-indoor #aw-overlay .spells, body.aw-indoor #aw-overlay .awui-label { opacity:0 !important; pointer-events:none; }

/* 左上：ハート・魔力・持ち物の変化 */
#aw-overlay .tl { position:fixed; left:26px; top:22px; display:flex; flex-direction:column; gap:7px; }
#aw-overlay .tl canvas { display:block; filter:drop-shadow(0 2px 5px rgba(6,10,20,.6)); }
#aw-overlay .mpbar { width:190px; height:5px; margin-left:3px; background:rgba(8,14,28,.55); border-radius:3px; box-shadow:0 0 0 1px rgba(236,217,160,.35), 0 2px 8px rgba(0,0,0,.35); overflow:hidden; }
#aw-overlay .mpbar i { display:block; height:100%; width:100%; background:linear-gradient(90deg,#49b8ff,#9df6ff); box-shadow:0 0 10px #6fe6ff; transition:width .25s; }
#aw-overlay .gain { display:flex; align-items:center; gap:14px; margin-left:3px; font-size:14px; font-weight:700; letter-spacing:.04em; }
#aw-overlay .gain .g { color:var(--gold2); }
#aw-overlay .gain .lv { display:flex; align-items:center; gap:7px; font-family:var(--min); }
#aw-overlay .gain .lv span { display:block; width:74px; height:3px; background:rgba(8,14,28,.6); border-radius:2px; overflow:hidden; }
#aw-overlay .gain .lv i { display:block; height:100%; background:linear-gradient(90deg,#c8a85c,#ffe9b0); }

/* 上：方位の帯と、いまの目的 */
#aw-overlay .strip { position:fixed; left:50%; top:20px; width:min(440px,44vw); height:26px; transform:translateX(-50%); -webkit-mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent); mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent); }
#aw-overlay .strip canvas { width:100%; height:100%; display:block; }
#aw-overlay .goal { position:fixed; left:50%; top:52px; transform:translate(-50%,-8px); text-align:center; max-width:min(640px,60vw); }
#aw-overlay .goal.on { transform:translate(-50%,0); }
#aw-overlay .goal .t { font-family:var(--min); font-weight:600; font-size:18px; letter-spacing:.08em; line-height:1.5; }
#aw-overlay .goal .k { font-size:11px; letter-spacing:.34em; color:var(--gold); margin-bottom:2px; }
#aw-overlay .goal .d { font-size:12.5px; color:var(--aqua); letter-spacing:.08em; margin-top:1px; }

/* 中ほど：風力の輪・その場の案内 */
#aw-overlay .wheel { position:fixed; left:calc(50% + 74px); top:calc(50% - 34px); text-align:center; }
#aw-overlay .wheel div { font-size:11px; letter-spacing:.1em; margin-top:-2px; color:var(--gold2); }
#aw-overlay .act { position:fixed; left:50%; bottom:23vh; transform:translate(-50%,6px); white-space:nowrap; font-size:16px; font-weight:700; letter-spacing:.05em; padding:7px 46px;
  background:linear-gradient(90deg,transparent,rgba(9,14,26,.6) 18%,rgba(9,14,26,.6) 82%,transparent); }
#aw-overlay .act.on { transform:translate(-50%,0); }

/* 左下：武器（まわりの輪が「風の舞」）・ひろった物 */
#aw-overlay .bl { position:fixed; left:26px; bottom:24px; display:flex; align-items:flex-end; gap:12px; }
#aw-overlay .wpn { position:relative; width:92px; height:92px; pointer-events:auto; cursor:pointer; }
#aw-overlay .wpn canvas { position:absolute; inset:0; width:92px; height:92px; }
#aw-overlay .wpn .off { left:66px; top:auto; bottom:-2px; right:auto; width:46px; height:46px; }
#aw-overlay .wpn .full { position:absolute; left:50%; top:-34px; transform:translateX(-22px); white-space:nowrap; font-family:var(--min); font-weight:800; font-size:16px; letter-spacing:.1em; color:var(--gold2); text-shadow:0 0 12px rgba(120,235,255,.9), 0 1px 3px rgba(6,10,20,.9); animation:awpulse 1.3s ease-in-out infinite alternate; }
@keyframes awpulse { from { opacity:.72; } to { opacity:1; } }
#aw-overlay .wname { padding:0 0 18px 26px; }
#aw-overlay .wname b { display:block; font-family:var(--min); font-weight:800; font-size:20px; letter-spacing:.1em; }
#aw-overlay .wname span { font-size:12px; color:var(--gold); letter-spacing:.06em; }
#aw-overlay .feed { position:fixed; left:30px; bottom:134px; display:flex; flex-direction:column; gap:3px; font-size:14.5px; font-weight:700; }
#aw-overlay .feed div { padding:3px 30px 3px 12px; background:linear-gradient(90deg,rgba(9,14,26,.6),transparent); border-left:2px solid var(--gold); animation:awin .3s ease-out; }
@keyframes awin { from { opacity:0; transform:translateX(-14px); } }

/* 下：魔法 */
#aw-overlay .spells { position:fixed; left:50%; bottom:26px; transform:translate(-50%,10px); display:flex; align-items:flex-start; gap:16px; }
#aw-overlay .spells.on { transform:translate(-50%,0); }
#aw-overlay .spells button { appearance:none; border:0; background:none; color:var(--ink); font-family:var(--got); padding:0; width:58px; cursor:pointer; pointer-events:auto; position:relative; text-shadow:inherit; }
#aw-overlay .spells .ic { position:relative; width:42px; height:42px; margin:0 auto 9px; transform:rotate(45deg); background:rgba(9,14,26,.55); border:1px solid rgba(236,217,160,.5); display:grid; place-items:center; overflow:hidden; transition:border-color .2s, box-shadow .2s; }
#aw-overlay .spells .ic .gl { transform:rotate(-45deg); color:var(--sc); position:relative; }
#aw-overlay .spells .ic i { position:absolute; inset:0; transform-origin:50% 100%; background:rgba(9,14,26,.82); transform:scaleY(0); }
#aw-overlay .spells .sel .ic { border-color:var(--gold2); box-shadow:0 0 14px color-mix(in srgb, var(--sc) 60%, transparent), inset 0 0 12px color-mix(in srgb, var(--sc) 35%, transparent); }
#aw-overlay .spells .low { opacity:.42; }
#aw-overlay .spells .nm { font-size:11.5px; font-weight:700; letter-spacing:.02em; white-space:nowrap; }
#aw-overlay .spells .key { position:absolute; left:50%; top:-10px; transform:translateX(-50%); font-size:10.5px; color:var(--gold); }
#aw-overlay .spells .live .ic { border-color:var(--rub); box-shadow:0 0 16px rgba(255,107,116,.8); }

/* 右下：小さな地図 */
#aw-overlay .radar { position:fixed; right:26px; bottom:24px; width:138px; height:138px; pointer-events:auto; cursor:pointer; opacity:.94; }
#aw-overlay .radar canvas { width:138px; height:138px; border-radius:50%; display:block; box-shadow:0 3px 16px rgba(6,10,20,.5); }
#aw-overlay .radar .tm { position:absolute; left:50%; bottom:-7px; transform:translateX(-50%); display:flex; align-items:center; gap:4px; font-size:11.5px; font-weight:700; letter-spacing:.06em; padding:1px 10px; background:var(--night); border-radius:10px; color:var(--gold2); }
#aw-overlay .pills { position:fixed; right:176px; bottom:24px; display:flex; flex-direction:column; gap:7px; }
#aw-overlay .pills button { display:flex; align-items:center; gap:8px; justify-content:flex-end; appearance:none; border:0; background:none; color:var(--ink); font:700 12.5px var(--got); letter-spacing:.05em; cursor:pointer; pointer-events:auto; text-shadow:inherit; padding:2px 0; }
#aw-overlay .pills button:hover { color:var(--gold2); }

/* 知らせ・題字 */
#aw-overlay .toast { position:fixed; right:26px; top:26px; max-width:min(400px,36vw); padding:10px 18px 11px 40px; text-align:right; background:linear-gradient(270deg,rgba(9,14,26,.72),rgba(9,14,26,.5) 60%,transparent); border-right:2px solid var(--kc,var(--gold)); transform:translateX(18px); }
#aw-overlay .toast.on { transform:none; }
#aw-overlay .toast .m { font-size:15.5px; font-weight:700; line-height:1.55; }
body.desktop:not(.locked):not(.aw-nohud) #aw-overlay .toast { top:64px; }
#aw-overlay .toast .s { font-size:11.5px; color:var(--gold); letter-spacing:.06em; margin-top:1px; }
#aw-overlay .title { position:fixed; left:7vw; top:24vh; text-align:left; pointer-events:none; }
#aw-overlay .title .m { font-family:var(--min); font-weight:800; font-size:clamp(34px,4.6vw,66px); letter-spacing:.16em; line-height:1.25; white-space:nowrap; text-shadow:0 2px 24px rgba(6,10,20,.7), 0 1px 3px rgba(6,10,20,.8); }
#aw-overlay .title .rule { height:1px; width:100%; margin:10px 0 9px; background:linear-gradient(90deg,var(--gold2),rgba(255,233,176,.5) 45%,transparent); transform-origin:0 50%; animation:awrule 1s cubic-bezier(.2,.8,.2,1); }
@keyframes awrule { from { transform:scaleX(0); } }
#aw-overlay .title .s { font-family:"Cinzel",var(--min); font-size:14px; letter-spacing:.3em; color:var(--gold2); }
#aw-overlay .title .m b { display:inline-block; font-weight:inherit; animation:awch .7s both cubic-bezier(.2,.8,.2,1); }
@keyframes awch { from { opacity:0; filter:blur(9px); transform:translateY(12px); } }

/* 試しの進み具合・ボス */
#aw-overlay .kingbar { position:fixed; left:50%; top:74px; transform:translateX(-50%); width:min(620px,54vw); text-align:center; }
#aw-overlay .kingbar b { font:800 23px "Shippori Mincho",serif; letter-spacing:.26em; margin-left:.26em; text-shadow:0 0 16px rgba(120,10,40,.9), 0 1px 4px rgba(0,0,0,.9); } #aw-overlay .kingbar small { display:block; font:600 12px "Shippori Mincho",serif; letter-spacing:.24em; color:#ffe3ea; margin:1px 0 8px; text-shadow:0 1px 3px rgba(0,0,0,.9); }
#aw-overlay .kingbar .g { position:relative; height:7px; background:rgba(12,8,14,.62); clip-path:polygon(6px 0,calc(100% - 6px) 0,100% 50%,calc(100% - 6px) 100%,6px 100%,0 50%); } #aw-overlay .kingbar .g > * { position:absolute; left:50%; top:0; bottom:0; transform:translateX(-50%); } #aw-overlay .kingbar em { background:#ffe6c0; opacity:.8; } #aw-overlay .kingbar i { background:linear-gradient(90deg,#b81f45,#ff6f7f 50%,#b81f45); }
#aw-overlay .trial { position:fixed; left:50%; top:128px; transform:translateX(-50%); width:min(420px,46vw); text-align:center; }
#aw-overlay .trial .row { display:flex; justify-content:space-between; font-size:14px; font-weight:700; margin-bottom:5px; }
#aw-overlay .trial .row b { color:var(--aqua); }
#aw-overlay .bar { height:5px; background:rgba(8,14,28,.6); box-shadow:0 0 0 1px rgba(236,217,160,.4); overflow:hidden; }
#aw-overlay .bar i { display:block; height:100%; width:0; background:linear-gradient(90deg,#c8a85c,#fff0c4); transition:width .2s; }

/* 記憶の場面：上下の黒い帯と字幕 */
#aw-overlay .bars::before, #aw-overlay .bars::after { content:""; position:fixed; left:0; right:0; height:11vh; background:#05070d; transition:transform .7s cubic-bezier(.3,.7,.2,1); }
#aw-overlay .bars::before { top:0; transform:translateY(-100%); } #aw-overlay .bars::after { bottom:0; transform:translateY(100%); }
body.awui-memory-open #aw-overlay .bars::before, body.awui-memory-open #aw-overlay .bars::after, body.awui-talk-open #aw-overlay .bars::before, body.awui-talk-open #aw-overlay .bars::after { transform:none; }
body.awui-talk-open:not(.awui-memory-open) #aw-overlay .bars::before { height:7vh; } body.awui-talk-open:not(.awui-memory-open) #aw-overlay .bars::after { height:7vh; }

/* そのほか */
#aw-overlay .help { position:fixed; right:26px; bottom:190px; width:min(560px,60vw); padding:20px 26px; background:rgba(9,14,26,.86); border-top:1px solid var(--gold); border-bottom:1px solid var(--gold); font-size:13.5px; line-height:1.5; }
#aw-overlay .help h4 { margin:0 0 10px; font:800 18px var(--min); letter-spacing:.14em; color:var(--gold2); }
#aw-overlay .help dl { display:grid; grid-template-columns:auto 1fr; gap:6px 16px; margin:0; } #aw-overlay .help dt { white-space:nowrap; } #aw-overlay .help dd { margin:0; color:rgba(251,246,233,.88); }
#aw-overlay .backdrop { position:fixed; inset:0; background:radial-gradient(ellipse at center, rgba(9,14,26,.5), rgba(5,8,16,.82)); backdrop-filter:blur(5px) saturate(.8); pointer-events:auto; }
#aw-overlay .menu { position:fixed; left:50%; top:50%; transform:translate(-50%,-48%); pointer-events:auto; }
#aw-overlay .menu.on { transform:translate(-50%,-50%); }
#aw-overlay .menu canvas { display:block; width:min(960px,92vw,112vh); height:auto; cursor:pointer; filter:drop-shadow(0 24px 60px rgba(0,0,0,.6)); }
#aw-overlay .still { position:fixed; inset:0; background:rgba(107,103,112,.28); mix-blend-mode:saturation; }
#aw-overlay .hurt { position:fixed; inset:0; background:radial-gradient(ellipse at center, transparent 52%, rgba(214,24,44,.42) 100%); }
#aw-overlay .warnm { position:fixed; width:30px; height:30px; color:#ff3b5c; filter:drop-shadow(0 0 7px rgba(255,59,92,.95)); display:none; }
#aw-overlay .fadew { position:fixed; inset:0; background:#fffbf0; }
#aw-overlay .fadew.fx { transition-duration:.7s; }
#aw-overlay .mid { position:fixed; left:50%; top:44%; transform:translate(-50%,-50%); font-family:var(--min); font-weight:800; font-size:26px; letter-spacing:.2em; }
#aw-overlay .cool { position:fixed; left:50%; bottom:30vh; transform:translateX(-50%); font-size:15px; font-weight:700; }
@media (max-width:760px) { #aw-overlay .goal { top:48px; max-width:86vw; } #aw-overlay .pills span { display:none; } #aw-overlay .spells { gap:8px; bottom:130px; } #aw-overlay .act { white-space:normal; width:90vw; padding:7px 12px; text-align:center; } }
`;

const SP = [['heal', '#6ff2ae'], ['fire', '#ff9a5e'], ['ice', '#8fecff'], ['thunder', '#ffe57a']];
const HELP = [
  ['<kbd>W</kbd> <kbd>Shift</kbd>', '歩く・走る', 'Walk / run'],
  ['<kbd>A</kbd> <kbd>D</kbd>', '横に歩く（敵を見たまま回りこむ）', 'Strafe around a foe'],
  ['左クリック', '斬る。続けて押すと連撃になる', 'Attack; keep clicking for a combo', 'Left click'],
  ['左クリック長押し', 'ためて、武器ごとの大技', 'Hold to charge the weapon\'s art', 'Hold left'],
  ['右クリック', '受ける。当たる直前なら、はじき返す', 'Guard; just in time = parry', 'Right click'],
  ['<kbd>X</kbd>', 'よける。ぎりぎりでよけると時がゆっくりになる', 'Dodge; at the last moment time slows'],
  ['<kbd>Z</kbd>', '敵を注目する', 'Lock on'],
  ['ホイール', '武器を持ちかえる（連撃の途中でもできる）', 'Swap weapons, even mid-combo', 'Wheel'],
  ['<kbd>R</kbd>', '武器の輪が満ちたら「蒼嵐の舞」', 'Azure Storm when the ring is full'],
  ['<kbd>1</kbd>〜<kbd>4</kbd>', '魔法', 'Magic'],
  ['<kbd>Space</kbd>', '跳ぶ。空でもう一度押すとパラセール。空で斬ると落下斬り', 'Jump → paraglider / plunge attack'],
  ['<kbd>E</kbd>', '話す・調べる・乗る・登る', 'Talk / look / ride / climb'],
  ['<kbd>V</kbd>', '口笛で馬を呼ぶ', 'Whistle for your horse'],
  ['<kbd>Tab</kbd> <kbd>M</kbd> <kbd>J</kbd>', '持ち物・地図・物語', 'Bag / map / story'],
];
const KIND = { warn: '#ff9f43', quest: '#8ff0ff', item: '#ffe9b0', info: '#ecd9a0' };

export function createOverlay(ctx, S, ui) {
  const host = document.getElementById('aw-overlay');
  if (!host) return { update() {}, flash() {}, fade() {}, warn() {}, pushFeed() {}, setVisible() {} };
  if (!document.getElementById('awui-style')) {
    const st = document.createElement('style'); st.id = 'awui-style'; st.textContent = CSS; document.head.appendChild(st);
  }
  const root = document.createElement('div');
  root.className = 'awui';
  root.innerHTML = `
    <div class="still fx"></div><div class="hurt fx"></div><div class="bars"></div>
    <div class="hudpart tl"><canvas class="hearts" width="640" height="72"></canvas>
      <div class="mpbar fx"><i></i></div>
      <div class="gain"><span class="g fx">${glyph('coin', 17)} <b></b></span><span class="lv fx"><b></b><span><i></i></span></span></div></div>
    <div class="hudpart strip"><canvas width="880" height="52"></canvas></div>
    <div class="hudpart"><div class="goal fx"><div class="k"></div><div class="t"></div><div class="d"></div></div></div>
    <div class="hudpart"><div class="wheel fx"><canvas width="136" height="136" style="width:68px;height:68px"></canvas><div></div></div></div>
    <div class="hudpart"><div class="hudpart kingbar fx"><b></b><small></small><div class="g"><em></em><i></i></div></div><div class="trial fx"><div class="row"><span></span><b></b></div><div class="bar"><i></i></div></div></div>
    <div class="hudpart feed"></div>
    <div class="hudpart bl"><div class="wpn"><canvas width="184" height="184"></canvas><canvas class="off" width="92" height="92"></canvas><div class="full fx"></div></div><div class="wname fx"><b></b><span></span></div></div>
    <div class="hudpart"><div class="spells fx">${SP.map(([id, c], i) => `<button type="button" data-spell="${id}" style="--sc:${c}"><span class="key">${i + 1}</span><span class="ic"><i></i>${glyph(id, 24)}</span><span class="nm"></span></button>`).join('')}<button type="button" class="voice" style="--sc:#fff"><span class="key">T</span><span class="ic">${glyph('mic', 22)}</span><span class="nm"></span></button></div></div>
    <div class="hudpart radar"><canvas width="276" height="276"></canvas><div class="tm"></div></div>
    <div class="hudpart"><div class="pills fx">${[['guild', 'ギルド', 'Guild'], ['shop', 'お店', 'Shop'], ['bag', '持ち物', 'Bag'], ['map', '地図', 'Map'], ['story', '物語', 'Story'], ['help', '操作', 'Controls']].map(([id, ja, en]) => `<button type="button" data-p="${id}" data-ja="${ja}" data-en="${en}"><span>${ja}</span>${glyph(id, 20)}</button>`).join('')}</div></div>
    <div class="hudpart"><div class="act fx"></div></div>
    <div class="hudpart"><div class="toast fx"><div class="m"></div><div class="s"></div></div></div>
    <div class="title fx"><div class="m"></div><div class="rule"></div><div class="s"></div></div>
    <div class="cool fx"></div><div class="mid fx"></div>
    
    <div class="help fx"></div>
    <div class="backdrop fx"></div><div class="menu fx"><canvas width="800" height="640"></canvas></div>
    <div class="warnm"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 2l9 18-9-5-9 5z" fill="currentColor"/></svg></div>
    <div class="fadew fx"></div>`;
  host.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const el = {
    hearts: $('.hearts'), mp: $('.mpbar'), mpf: $('.mpbar i'), gold: $('.gain .g'), goldB: $('.gain .g b'), lv: $('.gain .lv'), lvB: $('.gain .lv b'), lvF: $('.gain .lv i'),
    strip: $('.strip canvas'), goal: $('.goal'), goalK: $('.goal .k'), goalT: $('.goal .t'), goalD: $('.goal .d'), wheel: $('.wheel'), wheelC: $('.wheel canvas'), wheelL: $('.wheel div'),
    king: $('.kingbar'), kingN: $('.kingbar b'), kingS: $('.kingbar small'), kingF: $('.kingbar i'), kingL: $('.kingbar em'), trial: $('.trial'), trialN: $('.trial span'), trialV: $('.trial b'), trialF: $('.trial i'), feed: $('.feed'), wpn: $('.wpn'), wpnC: $('.wpn canvas'), offC: $('.wpn .off'), full: $('.wpn .full'), wname: $('.wname'), wnameB: $('.wname b'), wnameS: $('.wname span'),
    spells: $('.spells'), voice: $('.voice'), radar: $('.radar canvas'), tm: $('.radar .tm'), pills: $('.pills'), act: $('.act'), toast: $('.toast'), toastM: $('.toast .m'), toastS: $('.toast .s'),
    title: $('.title'), titleM: $('.title .m'), titleS: $('.title .s'), cool: $('.cool'), mid: $('.mid'),
    help: $('.help'), back: $('.backdrop'), menu: $('.menu'), menuC: $('.menu canvas'), warn: $('.warnm'), fade: $('.fadew'), hurt: $('.hurt'), still: $('.still'),
  };
  const spellB = SP.map(([id]) => { const b = root.querySelector(`[data-spell="${id}"]`); return { id, b, cd: b.querySelector('.ic i'), nm: b.querySelector('.nm'), max: 1 }; });
  const G2 = (c) => c.getContext('2d');
  const hg = G2(el.hearts), sg = G2(el.strip), wg = G2(el.wheelC), pg = G2(el.wpnC), og = G2(el.offC), rg = G2(el.radar), mg = G2(el.menuC);
  const click = (n, f) => { n.addEventListener('click', (e) => { e.stopPropagation(); f(e); }); n.addEventListener('mousedown', (e) => e.stopPropagation()); };
  let helpOn = false;
  click(el.wpn, () => ui.openMenu('bag'));
  click($('.radar'), () => ui.openMenu('map'));
  root.querySelectorAll('.pills button').forEach((b) => click(b, () => { if (b.dataset.p === 'help') helpOn = !helpOn; else ui.openMenu(b.dataset.p); }));
  spellB.forEach((s) => click(s.b, () => ctx.game?.magic?.cast?.(s.id)));
  click(el.voice, () => ctx.game?.magic?.toggleVoice?.());
  click(el.back, () => ui.closeMenu());
  click(el.menuC, (e) => { const r = el.menuC.getBoundingClientRect(); ui.wrist.click((e.clientX - r.left) / r.width * 800, (e.clientY - r.top) / r.height * 640); });
  S.domMenu = { dirty: true };

  const set = (n, v) => { if (n._v !== v) { n._v = v; n.textContent = v; } };
  const html = (n, v) => { if (n._h !== v) { n._h = v; n.innerHTML = v; } };
  const on = (n, b) => { b = !!b; if (n._on !== b) { n._on = b; n.classList.toggle('on', b); } };
  const css = (n, k, v) => { const key = '_s' + k; if (n[key] !== v) { n[key] = v; n.style[k] = v; } };
  const clamp = (k) => Math.max(0, Math.min(1, k));
  const pct = (k) => Math.round(100 * clamp(k)) + '%';
  const itemName = (id) => { const d = ctx.game?.itemInfo?.(id) || ctx.items?.defs?.[id]; return d ? (isEn(ctx) ? d.en || d.name : d.name) : id; };

  // ひろった物
  const feed = [];
  function pushFeed(text) { feed.push({ text, left: 3 }); while (feed.length > 5) feed.shift(); drawFeed(); }
  function drawFeed() { el.feed.innerHTML = feed.map((f) => `<div>${f.text}</div>`).join(''); }

  // 方位の帯：北東南西と、目的・塔の印が流れる
  const TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function drawStrip(yaw) {
    const W = 880, H = 52, span = 2.1, X = (a) => W / 2 + (a / span) * W;
    sg.clearRect(0, 0, W, H);
    sg.shadowColor = 'rgba(6,10,20,.8)'; sg.shadowBlur = 6; sg.textAlign = 'center';
    sg.fillStyle = 'rgba(251,246,233,.55)'; sg.fillRect(0, 38, W, 1.5);
    const N = isEn(ctx) ? ['N', 'E', 'S', 'W'] : ['北', '東', '南', '西'];
    for (let i = 0; i < 24; i++) {
      const a = wrap(i / 24 * TAU - yaw); if (Math.abs(a) > span * 0.5) continue;
      const x = X(a);
      if (i % 6 === 0) { sg.font = '800 25px "Shippori Mincho",serif'; sg.fillStyle = i === 0 ? '#ffe9b0' : '#fbf6e9'; sg.fillText(N[i / 6], x, 30); }
      sg.fillStyle = 'rgba(251,246,233,.7)'; sg.fillRect(x - 1, i % 6 === 0 ? 35 : 34, 2, i % 6 === 0 ? 8 : 5);
    }
    const p = ctx.player?.pos; if (!p) { sg.shadowBlur = 0; return; }
    const dia = (x, r, c) => { sg.fillStyle = c; sg.beginPath(); sg.moveTo(x, 39 - r); sg.lineTo(x + r * 0.72, 39); sg.lineTo(x, 39 + r); sg.lineTo(x - r * 0.72, 39); sg.fill(); };
    const tw = ctx.game?.quest?.towers || {};
    for (const k of ctx.world?.towers || []) { const a = wrap(Math.atan2(k.x - p.x, -(k.z - p.z)) - yaw); if (Math.abs(a) < span * 0.5) dia(X(a), 6, tw[k.id] ? '#8ff0ff' : 'rgba(251,246,233,.8)'); }
    if (S.objective && S.objDist != null) dia(X(Math.max(-0.86, Math.min(0.86, S.objBearing || 0))), 12, '#ffd76a');
    sg.shadowBlur = 0;
  }

  // 武器の輪：風の舞がたまる
  function drawWeapon(id, off, k, full, tt) {
    pg.clearRect(0, 0, 184, 184);
    const gr = pg.createRadialGradient(92, 92, 20, 92, 92, 84); gr.addColorStop(0, 'rgba(9,14,26,.62)'); gr.addColorStop(0.8, 'rgba(9,14,26,.42)'); gr.addColorStop(1, 'rgba(9,14,26,0)');
    pg.fillStyle = gr; pg.beginPath(); pg.arc(92, 92, 84, 0, TAU); pg.fill();
    pg.lineCap = 'round'; pg.lineWidth = 3; pg.strokeStyle = 'rgba(251,246,233,.28)'; pg.beginPath(); pg.arc(92, 92, 76, 0, TAU); pg.stroke();
    if (k > 0.01) {
      pg.save(); pg.lineWidth = full ? 8 : 6; pg.strokeStyle = full ? '#fff0c4' : '#8ff0ff'; pg.shadowColor = full ? '#ffd76a' : '#4fd8ff'; pg.shadowBlur = full ? 16 + 8 * Math.sin(tt * 5) : 9;
      pg.beginPath(); pg.arc(92, 92, 76, -Math.PI / 2, -Math.PI / 2 + TAU * k); pg.stroke(); pg.restore();
    }
    if (id) drawIcon(pg, id, 92, 92, 104);
    og.clearRect(0, 0, 92, 92);
    if (off) { og.fillStyle = 'rgba(9,14,26,.6)'; og.beginPath(); og.arc(46, 46, 42, 0, TAU); og.fill(); og.strokeStyle = 'rgba(251,246,233,.35)'; og.lineWidth = 2; og.stroke(); drawIcon(og, off, 46, 46, 52); }
  }

  let stamP = -1, stamT = 0;
  let sigH = '', sigW = '', sigP = '', radarT = 0, stripT = 0, ctxT = 0, hurtT = 0, warnT = 0, clock = 0;
  let kLag = 1, mpT = 0, goldT = 0, lvT = 0, spellT = 0, nameT = 0, goalT = 9, stillT = 0, lastMp = -1, lastGold = -1, lastExp = -1, lastSel = '', lastGoal = '', lastWpn = null, lastToast = null, lastTitle = null, gaugeSig = '';

  /** その場の案内（いちばん大事な1つだけ） */
  function prompt() {
    const pl = ctx.player, en = isEn(ctx), G = ctx.game;
    const hk = ctx.items?.hookshot?.aimTarget, dis = pl?.horse_?.dismountProgress || 0;
    if (dis > 0.02) return `${glyph('horse')} ${t(ctx, '馬をおりる', 'Dismounting')} ${Math.round(dis * 100)}%`;
    if (S.nearMemory) return `<kbd>E</kbd> ${t(ctx, `記憶にふれる 「${S.nearMemory.title}」`, `Touch the memory — ${S.nearMemory.en || S.nearMemory.title}`)}`;
    const act = G?.interiors?.nearAction; if (act) return `<kbd>E</kbd> ${en ? act.enLabel : act.label}`;
    if (pl?.hookshotting) return `<kbd>Space</kbd> ${t(ctx, '鎖をはなして飛ぶ', 'Let go and glide')}`;
    if (pl?.climbing) return `<kbd>W</kbd><kbd>S</kbd> ${t(ctx, '登る・下りる', 'Climb')}　<kbd>Space</kbd> ${t(ctx, '跳びのぼる', 'Leap')}　<kbd>E</kbd> ${t(ctx, 'はなす', 'Let go')}`;
    if (pl?.gliding) return pl.inUpdraft ? `${glyph('wind')} ${t(ctx, '上昇の風', 'Updraft')}` : '';
    if (pl?.riding) return '';
    if (pl?.airborne && (pl.vel?.y ?? 0) < -1) return `<kbd>Space</kbd> ${t(ctx, 'パラセール', 'Paraglider')}`;
    if (S.fighting) return '';
    if (pl?.horse_?.nearHorse?.(4.8)) return `<kbd>E</kbd> ${t(ctx, '馬に乗る', 'Ride')}`;
    if (hk && hk.kind === 'world') return `<kbd>F</kbd> ${hk.sub === 'tree' ? t(ctx, '木へ飛びうつる', 'Hook the tree') : t(ctx, '鎖で飛びうつる', 'Hookshot')}　${Math.round(hk.dist)} m`;
    if (pl?.climbing_?.nearCliff?.()) return `<kbd>E</kbd> ${t(ctx, 'つかまって登る', 'Climb')}`;
    return '';
  }

  return {
    root, pushFeed,
    flash() { hurtT = 0.35; on(el.hurt, true); },
    fade(b) { on(el.fade, b); },
    toggleHelp() { helpOn = !helpOn; },
    warn(angle, tm) {
      warnT = tm;
      const r = 0.42 * Math.min(window.innerWidth, window.innerHeight);
      el.warn.style.left = `${window.innerWidth / 2 + Math.sin(angle) * r - 15}px`; el.warn.style.top = `${window.innerHeight / 2 - Math.cos(angle) * r - 15}px`;
      el.warn.style.transform = `rotate(${angle}rad)`; el.warn.style.display = 'block';
    },
    update(dt, vr) {
      css(root, 'display', vr ? 'none' : ''); if (vr) return;
      clock += dt;
      const v = S.vitals, pl = ctx.player, G = ctx.game, en = isEn(ctx), I = ctx.items;
      const free = document.body.classList.contains('unlocked') || document.body.classList.contains('relock');
      S.fighting = !!G?.enemies?.inCombat?.();

      if (feed.length) { let ch = false; for (let i = feed.length - 1; i >= 0; i--) if ((feed[i].left -= dt) <= 0) { feed.splice(i, 1); ch = true; } if (ch) drawFeed(); }

      // ハート・魔力・お金・経験（変わった時だけ）
      const sh = `${v.hp}|${v.maxHp}`;
      if (sh !== sigH) {
        sigH = sh; const rows = Math.ceil(v.maxHp / 4) > 10 ? 2 : 1;
        el.hearts.width = 640; el.hearts.height = rows * 60 + 8; el.hearts.style.width = '320px'; el.hearts.style.height = `${rows * 30 + 4}px`;
        hg.scale(2, 2); hearts(hg, 2, 2, 27, v.hp, v.maxHp, 10);
      }
      const mp = Math.round(v.mp ?? 100), maxMp = Math.max(1, Math.round(v.maxMp ?? 100));
      if (lastMp >= 0 && mp < lastMp) { mpT = 5; spellT = 5; } lastMp = mp;
      if (lastGold >= 0 && v.gold !== lastGold) goldT = 4.5; lastGold = v.gold;
      if (lastExp >= 0 && v.exp !== lastExp) lvT = 4; lastExp = v.exp;
      mpT -= dt; goldT -= dt; lvT -= dt; spellT -= dt; nameT -= dt;
      on(el.mp, mpT > 0 || mp < maxMp - 1 || free); css(el.mpf, 'width', pct(mp / maxMp));
      on(el.gold, goldT > 0 || free); set(el.goldB, String(v.gold ?? 0));
      on(el.lv, lvT > 0 || free); set(el.lvB, `Lv ${v.level ?? 1}`); css(el.lvF, 'width', pct((v.exp ?? 0) / Math.max(1, v.expNext ?? 100)));

      // 魔法
      const M = G?.magic;
      if (M) {
        if (M.selected !== lastSel) { if (lastSel) spellT = 4; lastSel = M.selected; }
        const open = spellT > 0 || S.fighting || free || !!M.voiceActive;
        on(el.spells, open);
        if (open) {
          for (const s of spellB) {
            const sp = M.byId?.[s.id]; if (!sp) continue;
            const cd = M.cooldown ? M.cooldown(s.id) : 0; if (cd > s.max || cd <= 0) s.max = Math.max(0.1, cd || sp.cd || 1);
            s.b.classList.toggle('sel', M.selected === s.id); s.b.classList.toggle('low', mp < sp.mp);
            css(s.cd, 'transform', `scaleY(${clamp(cd / s.max).toFixed(2)})`); set(s.nm, en ? sp.en : sp.name);
          }
          el.voice.classList.toggle('live', !!M.voiceActive); set(el.voice.querySelector('.nm'), M.voiceActive ? t(ctx, '聞いています', 'Listening') : t(ctx, '声で唱える', 'Voice'));
          css(el.voice, 'display', free || M.voiceActive ? '' : 'none');
        }
      }

      // 風力の輪
      if (Math.abs(v.stamina - stamP) > 0.4) { if (v.stamina < stamP) stamT = 1.6; stamP = v.stamina; } stamT -= dt;
      const stam = !!(pl && (pl.climbing || pl.gliding || v.tier > 0 || stamT > 0));
      on(el.wheel, stam);
      const sw = `${Math.round(v.stamina)}|${v.maxStamina}|${v.tier}`;
      if (stam && sw !== sigW) {
        sigW = sw; wg.clearRect(0, 0, 136, 136); staminaWheel(wg, 68, 68, 46, v.stamina, v.maxStamina, v.tier);
        set(el.wheelL, v.tier >= 2 ? t(ctx, '追い風 II', 'TAILWIND II') : v.tier >= 1 ? t(ctx, '追い風', 'TAILWIND') : '');
      }

      // 方位と目的
      stripT -= dt;
      if (stripT <= 0 && !ui.menuOpen) { stripT = 0.05; const y = ctx.input?.head?.yaw; drawStrip(Number.isFinite(y) ? y : (pl?.yaw || 0)); }
      const o = S.objective, gt = o?.text || '';
      if (gt !== lastGoal) { lastGoal = gt; goalT = 10; stillT = 0; }
      goalT -= dt; stillT = pl && !pl.moving && !S.fighting && !pl.gliding && !pl.climbing ? stillT + dt : 0;
      on(el.goal, gt && !S.trial && !(S.boss) && !S.fighting && !S.currentTitle && (goalT > 0 || stillT > 3.5 || free));
      if (gt) { set(el.goalK, goalT > 0 ? t(ctx, 'つぎの目的', 'NEXT') : ''); set(el.goalT, gt); set(el.goalD, S.objDist == null ? '' : S.objDist >= 1000 ? `${(S.objDist / 1000).toFixed(1)} km` : `${Math.round(S.objDist)} m`); }

      // 試し・ボス
      const still = !!(S.boss && S.boss.phase === 2);
      if (S.trial) { on(el.trial, true); set(el.trialN, S.trial.name); set(el.trialV, S.trial.label); css(el.trialF, 'width', pct(S.trial.k)); }
      else if (still) { on(el.trial, true); set(el.trialN, t(ctx, '走って、闇の殻をはがせ', 'Run to tear off the shell')); set(el.trialV, pct(S.boss.k)); css(el.trialF, 'width', pct(S.boss.k)); }
      else on(el.trial, false);
      const kg = S.king; on(el.king, !!kg && !ui.menuOpen); if (kg) { set(el.kingN, kg.name); set(el.kingS, kg.sub); css(el.kingF, 'width', pct(kg.k)); kLag = kLag < kg.k ? kg.k : kLag + (kg.k - kLag) * Math.min(1, dt * 2.2); css(el.kingL, 'width', `${(kLag * 100).toFixed(1)}%`); } else kLag = 1;
      on(el.still, still);

      // 武器（馬の上ではランス）
      const A = I?.arts, hR = I?.held?.right?.id || '', hL = I?.held?.left?.id || '';
      const isW = (id) => id && !!A?.isWeapon?.(id), main = isW(hR) ? hR : isW(hL) ? hL : hR || hL, off = main === hR ? (hL !== hR ? hL : '') : (hR !== hL ? hR : '');
      const k = A ? clamp(A.gauge / A.max) : 0, full = k >= 1, sp = `${main}|${off}|${Math.round(k * 60)}`;
      if (sp !== sigP || full) { sigP = sp; drawWeapon(main, off, k, full, clock); }
      const wk = `${main}|${pl?.riding ? 1 : 0}|${en}`;
      if (wk !== lastWpn) {
        if (lastWpn != null && main) nameT = 2.6; lastWpn = wk;
        if (main) { set(el.wnameB, pl?.riding && main === 'sword' ? t(ctx, '蒼風のランス', 'Wind Lance') : itemName(main)); const ar = A?.MOVES?.[main]?.charge; set(el.wnameS, ar ? t(ctx, `長押し：${ar.name}`, `Hold: ${ar.en}`) : ''); }
      }
      on(el.wname, nameT > 0);
      on(el.full, full && !S.menuOpen); if (full) html(el.full, `<kbd>R</kbd> ${t(ctx, '蒼嵐の舞', 'Azure Storm')}`);

      // 小さな地図・時刻
      radarT -= dt;
      if (radarT <= 0 && !ui.menuOpen) {
        radarT = 0.12;
        try { rg.save(); rg.scale(2, 2); ui.wrist.map?.drawMini(rg, 138); rg.restore(); } catch { /* stub */ }
        const h = ctx.world ? ctx.world.time : 7, hh = Math.floor(h), mm = Math.floor((h - hh) * 6) * 10;
        html(el.tm, `${glyph(h >= 5.5 && h < 18.5 ? 'sun' : 'moon', 13)}${hh}:${String(mm).padStart(2, '0')}`);
      }
      on(el.pills, free && !ui.menuOpen);
      if (el.pills._l !== en) { el.pills._l = en; el.pills.querySelectorAll('button').forEach((b) => { b.firstChild.textContent = en ? b.dataset.en : b.dataset.ja; }); el.help.innerHTML = `<h4>${en ? 'Controls' : '操作'}</h4><dl>${HELP.map(([key, ja, e, ke]) => `<dt>${en && ke ? ke : key}</dt><dd>${en ? e : ja}</dd>`).join('')}</dl>`; }
      on(el.help, helpOn && !ui.menuOpen);

      ctxT -= dt;
      if (ctxT <= 0) { ctxT = 0.1; const p = !ui.menuOpen ? prompt() : ''; if (p) html(el.act, p); on(el.act, !!p); }


      // 知らせ・題字
      const ts = S.currentToast;
      if (ts !== lastToast) { lastToast = ts; if (ts) { el.toastM.textContent = ts.text || ''; el.toastS.textContent = ts.sub || ''; el.toast.style.setProperty('--kc', KIND[ts.kind] || KIND.info); } }
      on(el.toast, ts && ts.left > 250);
      const ti = S.currentTitle;
      if (ti !== lastTitle) {
        lastTitle = ti;
        if (ti) { el.titleM.innerHTML = ''; [...(ti.text || '')].forEach((c, i) => { const b = document.createElement('b'); b.textContent = c === ' ' ? '\u00a0' : c; b.style.animationDelay = `${i * 0.05}s`; el.titleM.appendChild(b); }); el.titleS.textContent = ti.sub || ''; const r = $('.title .rule'); r.style.animation = 'none'; void r.offsetWidth; r.style.animation = ''; }
      }
      on(el.title, ti && ti.left > 450);

      // メニュー・一時停止・そのほか
      const open = ui.menuOpen;
      on(el.back, open); on(el.menu, open);
      if (open && S.domMenu.dirty) { S.domMenu.dirty = false; const src = ui.wrist.panel.canvas; if (el.menuC.width !== src.width) { el.menuC.width = src.width; el.menuC.height = src.height; } mg.clearRect(0, 0, src.width, src.height); mg.drawImage(src, 0, 0); }
      const pa = !!ctx.paused && !open && ctx.pauseReason !== 'hidden' && ctx.pauseReason !== 'title'; on(el.mid, pa); if (pa) set(el.mid, t(ctx, '一時停止', 'PAUSED'));
      on(el.cool, !!S.cooldown); if (S.cooldown) set(el.cool, t(ctx, `ゆっくり歩いて、息をととのえよう　${Math.ceil(S.cooldown.left)} 秒`, `Cool down — ${Math.ceil(S.cooldown.left)} s`));
      if (hurtT > 0) { hurtT -= dt; if (hurtT <= 0) on(el.hurt, false); }
      if (warnT > 0) { warnT -= dt; if (warnT <= 0) el.warn.style.display = 'none'; }
      const pf = ctx.post?.fx; if (pf) { pf.hurt = hurtT > 0 ? hurtT / 0.35 : 0; pf.low = v.hp > 0 && v.hp / v.maxHp <= 0.26 ? 0.55 + 0.45 * Math.sin(clock * 5.2) : 0; }
    },
  };
}
