// js/ui/talk.js — Ultra-Readable RPG Dialogue Window (VR + PC).
// Clean multi-line wrapping (up to 4 lines, zero text squishing), high-contrast obsidian/gold framing,
// clickable Next / Yes / No buttons on PC, and comfortable non-clipping eye-level panel in VR.
import * as THREE from 'three';
import { makePanel, card, text, wrap, C } from './text.js';
import { t } from '../core/i18n.js';

const CSS = `
#aw-overlay .awui-talk {
  position: fixed; left: 50%; bottom: 102px; transform: translateX(-50%);
  display: none; pointer-events: auto; z-index: 40;
  width: min(720px, 88vw);
  padding: 18px 26px 16px;
  background: rgba(9, 13, 21, 0.94);
  backdrop-filter: blur(14px);
  border: 1.5px solid rgba(232, 208, 142, 0.52);
  border-left: 5px solid #e8d08e;
  border-radius: 10px;
  color: #f8f4ea;
  text-align: left;
  box-shadow: 0 18px 46px rgba(0, 0, 0, 0.68);
}
#aw-overlay .awui-talk .top {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding-bottom: 8px; margin-bottom: 10px;
  border-bottom: 1px solid rgba(232, 208, 142, 0.18);
}
#aw-overlay .awui-talk .nm {
  font-family: "Shippori Mincho","Noto Sans JP",serif;
  font-size: 16px; color: #ffe394; letter-spacing: .08em; font-weight: 700;
}
#aw-overlay .awui-talk .pg {
  font-size: 12px; color: #9ab0c7; font-weight: 600; letter-spacing: .08em;
}
#aw-overlay .awui-talk .ln {
  font-family: "Noto Sans JP","Shippori Mincho",sans-serif;
  font-size: 19px; font-weight: 500; line-height: 1.72; color: #ffffff;
  min-height: 54px;
}
#aw-overlay .awui-talk .foot {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  margin-top: 12px;
}
#aw-overlay .awui-talk .ht {
  font-size: 12.5px; color: #67e3ff; letter-spacing: .05em; font-weight: 600;
}
#aw-overlay .awui-talk .btns { display: flex; gap: 8px; }
#aw-overlay .awui-talk button {
  appearance: none; cursor: pointer;
  background: rgba(232, 208, 142, 0.14);
  border: 1px solid rgba(232, 208, 142, 0.55);
  color: #fff6dc; font-weight: 700; font-size: 13px;
  padding: 6px 16px; border-radius: 6px;
  transition: background .15s ease;
}
#aw-overlay .awui-talk button:hover { background: rgba(232, 208, 142, 0.30); }
#aw-overlay .awui-talk button.no {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.25);
  color: #cdd8e6;
}
`;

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

  let dom = null;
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
      dom.className = 'awui-talk';
      dom.innerHTML =
        '<div class="top"><div class="nm"></div><div class="pg"></div></div>' +
        '<div class="ln"></div>' +
        '<div class="foot"><div class="ht"></div><div class="btns"></div></div>';
      host.appendChild(dom);
    }
  } catch (e) { dom = null; }

  const vrNow = () => !!(ctx.flags && ctx.flags.xr) || !!(ctx.renderer && ctx.renderer.xr && ctx.renderer.xr.isPresenting);

  function hint(ask) {
    if (ask) {
      return vrNow()
        ? t(ctx, 'A：はい ／ B：いいえ', 'A: Yes  /  B: No')
        : t(ctx, 'Y：はい ／ N：いいえ（ボタンクリック可）', 'Y: Yes  /  N: No (or click)');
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

    if (dom) {
      dom.querySelector('.nm').textContent = en ? `${name}  —  ${en}` : name;
      dom.querySelector('.pg').textContent = talking && line.of > 1 ? `${line.i + 1} / ${line.of}` : '';
      dom.querySelector('.ln').textContent = talking ? line.text : t(ctx, `${name} に話しかけますか？`, `Talk to ${name}?`);
      dom.querySelector('.ht').textContent = hint(!!(talking && line.ask));
      const btns = dom.querySelector('.btns');
      btns.innerHTML = '';
      if (talking && line.ask) {
        const yBtn = document.createElement('button');
        yBtn.textContent = t(ctx, 'はい (Y)', 'Yes (Y)');
        yBtn.onclick = () => ctx.game?.npcs?.answer?.(true);
        const nBtn = document.createElement('button');
        nBtn.className = 'no';
        nBtn.textContent = t(ctx, 'いいえ (N)', 'No (N)');
        nBtn.onclick = () => ctx.game?.npcs?.answer?.(false);
        btns.append(yBtn, nBtn);
      } else {
        const nextBtn = document.createElement('button');
        nextBtn.textContent = talking
          ? (line.i + 1 < line.of ? t(ctx, 'つぎへ (E)', 'Next (E)') : t(ctx, 'とじる (E)', 'Close (E)'))
          : t(ctx, '話す (E)', 'Talk (E)');
        nextBtn.onclick = () => ctx.game?.npcs?.pressTalk?.();
        btns.append(nextBtn);
      }
    }
  }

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
        N.pressTalk();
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
      if (dom) dom.style.display = show && !vr ? 'block' : 'none';
      document.body.classList.toggle('awui-talk-open', show && !vr);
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
    hideAll() { panel.mesh.visible = false; if (dom) dom.style.display = 'none'; document.body.classList.remove('awui-talk-open'); },
    panel,
  };
}
