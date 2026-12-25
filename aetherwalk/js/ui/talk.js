// js/ui/talk.js — 会話の画面。PC：上下の黒い帯・相手に寄る視線・一文字ずつの字幕。VR：目の前の読みやすい板。
import * as THREE from 'three';
import { makePanel, card, text, wrap, C } from './text.js';
import { isEn, t } from '../core/i18n.js';

const CSS = `
#aw-overlay .awtalk { position:fixed; left:0; right:0; bottom:0; display:none; pointer-events:auto; cursor:pointer; z-index:40; padding:52px 0 calc(7vh + 20px);
  background:linear-gradient(transparent, rgba(5,8,18,.62) 34%, rgba(5,8,18,.8)); color:#fbf6e9; text-shadow:0 1px 2px rgba(5,8,18,.95), 0 0 14px rgba(5,8,18,.8); }
#aw-overlay .awtalk .in { width:min(860px,84vw); margin:0 auto; position:relative; min-height:132px; }
#aw-overlay .awtalk .nm { display:inline-flex; align-items:baseline; gap:14px; padding:0 34px 7px 4px; margin-bottom:12px; font-family:"Shippori Mincho",serif; font-weight:800; font-size:23px; letter-spacing:.14em; color:#ffe9b0;
  background:linear-gradient(90deg,#ffe9b0,rgba(255,233,176,.35) 55%,transparent) 0 100%/100% 1px no-repeat; }
#aw-overlay .awtalk .nm small { font:600 11px "Cinzel","Shippori Mincho",serif; letter-spacing:.22em; color:rgba(251,246,233,.66); }
#aw-overlay .awtalk .ln { font-family:"Shippori Mincho",serif; font-weight:600; font-size:clamp(20px,1.95vw,26px); line-height:1.8; letter-spacing:.045em; padding-left:4px; line-break:strict; }
#aw-overlay .awtalk .ln i { font-style:normal; opacity:0; } #aw-overlay .awtalk .ln i.v { opacity:1; transition:opacity .16s; }
#aw-overlay .awtalk .ln .p { color:#a5efff; } #aw-overlay .awtalk .ln .g { color:#ffd98a; }
#aw-overlay .awtalk .nx { position:absolute; right:2px; bottom:0; width:16px; height:16px; opacity:0; } #aw-overlay .awtalk.done .nx { opacity:1; animation:awnx .75s ease-in-out infinite alternate; }
@keyframes awnx { to { transform:translateY(6px); } }
#aw-overlay .awtalk .ch { position:absolute; right:0; top:-126px; display:flex; flex-direction:column; gap:9px; }
#aw-overlay .awtalk .ch button { appearance:none; border:0; cursor:pointer; min-width:260px; padding:10px 26px; text-align:left; color:#fbf6e9; font:800 18px "Shippori Mincho",serif; letter-spacing:.1em;
  background:linear-gradient(90deg,rgba(9,14,30,.86),rgba(9,14,30,.62) 70%,transparent); border-left:3px solid rgba(255,233,176,.5); transition:padding .15s, border-color .15s; text-shadow:inherit; }
#aw-overlay .awtalk .ch button:hover { padding-left:36px; border-color:#ffe9b0; color:#ffe9b0; }
/* 話せる人の頭の上 */
#aw-overlay .awname { position:fixed; left:0; top:0; display:none; pointer-events:none; text-align:center; white-space:nowrap; }
#aw-overlay .awname > div { transform:translate(-50%,-100%); }
#aw-overlay .awname b { font-family:"Shippori Mincho",serif; font-weight:800; font-size:18px; letter-spacing:.14em; display:block; }
#aw-overlay .awname span { display:inline-block; margin-top:4px; font-size:13.5px; font-weight:700; }
`;
// 大事な言葉に色をつける：人と場所は水色、物とすることは金
const PEOPLE = /ミナ|トワ|リナ|ガンド|ザジ|アリア|影の王|風の子|風の巫女|風渡り|ご神木|天環|四つの塔|巫女アリア|約束の丘|(?:ミドリノ|キノハ|ユラ|アカネ|シロユキ|ミナト)の?(?:草原|森|湖|渓谷|雪山|海辺|町|村|里|城)?|湖の城|Mina|Towa|Aria|Shadow King|Yura Island|Barrier Towers?/g;
const THINGS = /蒼風の剣|約束の剣|大剣|双剣|双つ羽|槍|パラセール|フックショット|ハーブパン|陽りんご|思い出の光|記憶の光|風の舞|蒼嵐の舞|風の笛|Azure Blade|Paraglider|Hookshot|herb bread/g;
function marked(s) {
  const cls = new Array(s.length).fill('');
  for (const [re, c] of [[PEOPLE, 'p'], [THINGS, 'g']]) for (const m of s.matchAll(re)) for (let i = 0; i < m[0].length; i++) cls[m.index + i] = c;
  return cls;
}

export function wrapLine(s, max = 24) {
  if (!s) return [''];
  if (s.length <= max) return [s];
  const out = [];
  let rest = s;
  while (rest.length > max && out.length < 4) {
    let cut = max;
    for (let i = max; i >= Math.floor(max * 0.55); i--) {
      if ('、。？！… ,.'.includes(rest[i])) { cut = i + 1; break; }
    }
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

export function createTalk(ctx, S, ui) {
  // Generous high-resolution VR dialogue card (always sharp & never clips into world geometry!)
  const panel = makePanel(ctx, 960, 380, 1.05, { depthTest: false, renderOrder: 85 });
  panel.mesh.name = 'ui:talk';
  panel.mesh.visible = false;
  ctx.scene.add(panel.mesh);
  try { const r = ctx.renderer; if (r && r.compile) r.compile(panel.mesh, ctx.camera, ctx.scene); } catch (e) { /* compiled on first use */ }
  const _h = new THREE.Vector3(), _dir = new THREE.Vector3();
  let near = null;
  let line = null;
  let shown = '';

  let dom = null, tag = null, chars = [], shownN = 0, typeT = 0, camOn = false, camT = 0, fovBase = 0;
  try {
    if (!document.getElementById('awui-talk-style')) {
      const st = document.createElement('style');
      st.id = 'awui-talk-style';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    const host = (ui.overlay && ui.overlay.root) || document.getElementById('aw-overlay');
    if (host) {
      dom = document.createElement('div');
      dom.className = 'awtalk';
      dom.innerHTML = '<div class="in"><div class="ch"></div><div class="nm"><span></span><small></small></div><div class="ln"></div><svg class="nx" viewBox="0 0 16 16"><path d="M8 14L1 4h14z" fill="#ffe9b0"/></svg></div>';
      host.appendChild(dom);
      dom.addEventListener('mousedown', (e) => e.stopPropagation());
      dom.addEventListener('click', (e) => { e.stopPropagation(); advance(); });
      tag = document.createElement('div'); tag.className = 'awname hudpart'; tag.innerHTML = '<div><b></b><span></span></div>'; host.appendChild(tag);
    }
  } catch (e) { dom = null; }

  const vrNow = () => !!(ctx.flags && ctx.flags.xr) || !!(ctx.renderer && ctx.renderer.xr && ctx.renderer.xr.isPresenting);

  function hint(ask) {
    if (ask) {
      return vrNow()
        ? t(ctx, 'A：はい ／ B：いいえ', 'A: Yes  /  B: No')
        : t(ctx, 'Y：はい ／ N：いいえ', 'Y: Yes  /  N: No');
    }
    if (line) {
      return vrNow()
        ? t(ctx, 'トリガー：つぎへ', 'Trigger: Next')
        : t(ctx, 'E キー または クリックでつぎへ', 'Press E or Click to continue');
    }
    return vrNow()
      ? t(ctx, '指してトリガー・近くで見つめる：話しかける', 'Point & Trigger to Talk')
      : t(ctx, 'E キーで話しかける', 'Press E to Talk');
  }

  function draw() {
    const g = panel.g, W = panel.w, H = panel.h;
    g.clearRect(0, 0, W, H);
    const talking = !!line;
    const name = talking ? line.name : near ? near.name : '';
    const en = talking ? line.en : near ? near.en : '';
    const h = talking ? 356 : 136;

    card(g, 8, 8, W - 16, h, 14, 'rgba(9, 13, 21, 0.95)', C.goldLine, true);
    g.fillStyle = C.gold;
    g.fillRect(8, 20, 7, h - 24);

    if (!talking) {
      text(g, name, 38, 66, { size: 40, weight: 700, color: C.goldBright, serif: true });
      text(g, en, W - 36, 62, { size: 22, weight: 600, color: C.dim, align: 'right', maxW: 360 });
      text(g, hint(false), 38, 114, { size: 24, weight: 600, color: C.cyan, maxW: W - 76 });
    } else {
      text(g, `${name}  ·  ${en}`, 38, 50, { size: 25, weight: 700, color: C.goldBright, maxW: W - 180 });
      if (line.of > 1) {
        text(g, `${line.i + 1} / ${line.of}`, W - 36, 50, { size: 22, weight: 700, color: C.dim, align: 'right' });
      }
      g.fillStyle = 'rgba(232, 208, 142, 0.24)';
      g.fillRect(34, 68, W - 68, 2);

      // Clean multi-line wrap (up to 4 lines, never squished!)
      const rows = wrap(g, line.text || '', W - 78, 34, 600).slice(0, 4);
      rows.forEach((r, idx) => {
        text(g, r, 38, 120 + idx * 50, { size: 34, weight: 600, color: line.ask ? C.goldBright : '#ffffff' });
      });
      text(g, hint(!!line.ask), 38, h - 18, { size: 24, weight: 700, color: C.cyan, maxW: W - 76 });
    }
    panel.flush();

    if (dom && talking) {
      dom.querySelector('.nm span').textContent = name;
      dom.querySelector('.nm small').textContent = isEn(ctx) || !en ? '' : en;
      const ln = dom.querySelector('.ln'), str = line.text || '', cl = marked(str);
      ln.innerHTML = '';
      chars = [...str].map((c, i) => { const e = document.createElement('i'); e.textContent = c; if (cl[i]) e.className = cl[i]; ln.appendChild(e); return e; });
      shownN = 0; typeT = 0; dom.classList.remove('done');
      const ch = dom.querySelector('.ch'); ch.innerHTML = '';
      if (line.ask) for (const [yes, ja, e] of [[true, 'はい', 'Yes'], [false, 'いいえ', 'No']]) {
        const b = document.createElement('button'); b.innerHTML = `<kbd>${yes ? 'Y' : 'N'}</kbd> ${t(ctx, ja, e)}`;
        b.onclick = (ev) => { ev.stopPropagation(); ctx.game?.npcs?.answer?.(yes); }; ch.appendChild(b);
      }
    }
    if (tag && !talking && near) { tag.querySelector('b').textContent = isEn(ctx) ? (en || name).split('·')[0] : name; tag.querySelector('span').innerHTML = `<kbd>E</kbd> ${t(ctx, '話す', 'Talk')}`; }
  }
  /** 文字を1つずつ出す（句読点でひと呼吸おく） */
  function type(dt) {
    if (shownN >= chars.length) return;
    typeT += dt;
    while (shownN < chars.length && typeT > 0) {
      const c = chars[shownN].textContent; chars[shownN++].classList.add('v');
      typeT -= isEn(ctx) ? 0.018 : 0.034; if ('。？！…―'.includes(c)) typeT -= 0.17; else if (c === '、') typeT -= 0.09;
    }
    if (shownN >= chars.length) dom.classList.add('done');
  }
  /** E・クリック：出ている途中なら全部出す。出おわっていれば次へ */
  function advance() {
    const N = ctx.game && ctx.game.npcs; if (!N) return false;
    if (line && shownN < chars.length && !vrNow()) { for (const c of chars) c.classList.add('v'); shownN = chars.length; dom.classList.add('done'); return true; }
    if (line && line.ask) return false;
    return N.pressTalk();
  }

  // PC：話しているあいだ、視線を相手に寄せて、うしろをぼかす
  const _c = new THREE.Vector3();
  function talkCam(dt, npc) {
    const V = ctx.input?.virtual, cam = ctx.camera, fx = ctx.post?.fx, want = !!npc;
    if (!want && !camOn) return;
    if (want && !camOn) { camOn = true; camT = 0; fovBase = cam.fov; }
    if (V && !ctx.game?.cine?.active) V.lowered = want;
    camT = Math.max(0, Math.min(1, camT + (want ? dt / 0.7 : -dt / 0.4)));
    const k = camT * camT * (3 - 2 * camT);
    if (want) {
      _c.setFromMatrixPosition(cam.matrixWorld); _dir.copy(npc.folk.headPos).sub(_c);
      const d = Math.hypot(_dir.x, _dir.z) || 1, right = 0.1 * d;    // 顔を、画面の少し右に置く
      const yaw = Math.atan2(_dir.x, -_dir.z) * 57.2958 - Math.atan2(right, d) * 57.2958, pitch = Math.atan2(_dir.y - 0.1, d) * 57.2958;
      const h = ctx.input.head, cy = h.yaw * 57.2958; let dy = yaw - cy; dy = ((dy + 540) % 360) - 180;
      const cp = Number.isFinite(h.pitch) ? h.pitch * 57.2958 : Math.asin(Math.max(-1, Math.min(1, _f.set(0, 0, -1).applyQuaternion(h.quat).y))) * 57.2958;
      const s = Math.min(1, dt * 4.2); V?.addLook?.(dy * s, (pitch - cp) * s);
      if (fx) fx.focusDist = _dir.length();
    }
    cam.fov = fovBase + (Math.min(37, fovBase * 0.58) - fovBase) * k; cam.updateProjectionMatrix();
    if (fx) fx.focus = k * 0.9;
    if (!want && camT <= 0) { camOn = false; cam.fov = fovBase; cam.updateProjectionMatrix(); if (fx) fx.focus = 0; }
  }
  const _f = new THREE.Vector3();

  const on = (n, f) => ctx.events && ctx.events.on(n, (p) => { try { f(p || {}); } catch (e) { /* never break the emitter */ } });
  on('npc:near', (p) => { near = p.id ? { id: p.id, name: p.name, en: p.en } : null; });
  on('npc:talk', (p) => { line = { id: p.id, name: p.name, en: p.en, text: p.line, ask: !!p.ask, i: p.i, of: p.of }; });
  on('npc:end', () => { line = null; });
  on('npc:menu', (p) => { if (p.page && ui.openMenu) ui.openMenu(p.page); });

  try {
    window.addEventListener('keydown', (ev) => {
      if (vrNow() || ev.repeat) return;
      const N = ctx.game && ctx.game.npcs;
      if (!N) return;
      if (ev.code === 'KeyE') {
        if (!line && ctx.game?.interiors?.nearAction) return;
        advance();
      }
      else if (ev.code === 'KeyY') N.answer(true);
      else if (ev.code === 'KeyN') N.answer(false);
    });
  } catch (e) { /* no window */ }

  return {
    update(dt, vr) {
      const N = ctx.game && ctx.game.npcs;
      const who = line ? line.id : near ? near.id : null;
      const npc = who && N && N.byId[who];
      const show = !!npc && npc.visible && S.hudVisible !== false && !ui.menuOpen;
      const key = show ? `${who}|${line ? line.i + '|' + line.text + '|' + line.ask : 'near'}` : '';
      if (key !== shown) { shown = key; if (show) draw(); }
      const talkingPc = show && !vr && !!line;
      ctx.talking = !!line;
      if (dom) { dom.style.display = talkingPc ? 'block' : 'none'; if (talkingPc) type(dt); }
      if (tag) {
        let at = null;
        if (show && !vr && !line && !S.fighting) { _c.copy(npc.folk.headPos); _c.y += 0.34; _c.project(ctx.camera); if (_c.z < 1 && _c.z > -1) at = [(_c.x * 0.5 + 0.5) * innerWidth, (0.5 - _c.y * 0.5) * innerHeight]; }
        tag.style.display = at ? 'block' : 'none'; if (at) tag.style.transform = `translate(${at[0].toFixed(1)}px,${Math.max(70, at[1]).toFixed(1)}px)`;
      }
      document.body.classList.toggle('awui-talk-open', talkingPc);
      if (!vr) talkCam(dt, talkingPc ? npc : null);
      if (!show || !vr) { panel.mesh.visible = false; return; }
      // Place VR dialogue cleanly 1.35 m toward the NPC at comfortable lower-eye height so it's effortless to read!
      _h.copy(ctx.input.head.pos);
      const hp = npc.folk.headPos;
      _dir.subVectors(hp, _h).setY(0);
      const dist = _dir.length() || 1;
      _dir.divideScalar(dist);
      const placeD = Math.min(1.45, Math.max(0.95, dist * 0.65));
      panel.mesh.position.set(_h.x + _dir.x * placeD, _h.y - 0.14, _h.z + _dir.z * placeD);
      panel.mesh.lookAt(_h);
      panel.mesh.visible = true;
    },
    advance,
    hideAll() { panel.mesh.visible = false; if (dom) dom.style.display = 'none'; if (tag) tag.style.display = 'none'; document.body.classList.remove('awui-talk-open'); },
    panel,
  };
}
