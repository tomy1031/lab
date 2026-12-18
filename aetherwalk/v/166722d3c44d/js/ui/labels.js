// js/ui/labels.js — "what is in my hand?" (playtest feedback): a small name label above the hand when you
// grab something or take it from a holster (2.5 s; the first 3 times per item also a one-line usage hint),
// and while a hand hovers a world item or a filled holster slot (item:hover from items/player).
// VR: one camera-facing panel 0.12 m above that hand (1 draw call, follows the latest hand).
// PC: a DOM label at the bottom of the screen on that hand's side. (OPUS-B)
import * as THREE from 'three';
import { makePanel, card, text, C } from './text.js';

const SHOW = 2.5, SHOW_HINT = 3.5, HINT_TIMES = 3;
const CSS = `
#aw-overlay .awui-label { position:fixed; bottom:112px; display:none; max-width:min(360px, 38vw); padding:9px 16px 10px 14px;
  background:rgba(8,12,20,0.82); backdrop-filter:blur(8px); border:1px solid rgba(232,208,142,0.34); border-left:3px solid #e8d08e;
  border-radius:4px; color:#f6f1e4; box-shadow:0 8px 24px rgba(0,0,0,0.42); }
#aw-overlay .awui-label.left { left:18px; } #aw-overlay .awui-label.right { left:18px; }
#aw-overlay .awui-label.say { left:50%; right:auto; transform:translateX(-50%); bottom:auto; top:30%; text-align:center; border-left-width:1px; }
#aw-overlay .awui-label.say .n { font-family:"Shippori Mincho","Zen Kaku Gothic New",serif; font-size:28px; color:#e8d08e; } #aw-overlay .awui-label.say .e { display:block; margin:2px 0 0; }
#aw-overlay .awui-label .n { font-family:"Shippori Mincho","Zen Kaku Gothic New",serif; font-size:17px; font-weight:700; letter-spacing:.06em; } #aw-overlay .awui-label .e { font-size:11px; color:#e8d08e; margin-left:8px; letter-spacing:.12em; }
#aw-overlay .awui-label .h { font-size:13px; margin-top:3px; color:#fcfaf4; } #aw-overlay .awui-label .he { font-size:10.5px; color:rgba(246,241,228,0.58); letter-spacing:.06em; }
`;

export function createLabels(ctx, S, ui) {
  const panel = makePanel(ctx, 512, 184, 0.26, { depthTest: false, renderOrder: 70 });
  panel.mesh.visible = false;
  panel.mesh.name = 'ui:label';
  ctx.scene.add(panel.mesh);
  try { const r = ctx.renderer; if (r && typeof r.compile === 'function') r.compile(panel.mesh, ctx.camera, ctx.scene); } catch (e) { /* compiled on first use */ }
  const _h = new THREE.Vector3(), _t = new THREE.Vector3();
  const hover = { left: null, right: null };
  let grab = null;                 // { hand, itemId, hint, left }
  // a short word in the world (the drill's はやい／おそい above the dummy) or at the shield (いま！) — beats the rest
  let say = null;                  // { text, en, pos: Vector3 | null, hand, left, big }
  let lastHover = 'right', shownKey = '', sayN = 0;

  // PC
  let dom = null;
  try {
    if (!document.getElementById('awui-label-style')) { const st = document.createElement('style'); st.id = 'awui-label-style'; st.textContent = CSS; document.head.appendChild(st); }
    const host = (ui.overlay && ui.overlay.root) || document.getElementById('aw-overlay');
    if (host) {
      dom = document.createElement('div');
      dom.className = 'awui-label right';
      dom.innerHTML = '<div><span class="n"></span><span class="e"></span></div><div class="h"></div><div class="he"></div>';
      host.appendChild(dom);
    }
  } catch (e) { dom = null; }

  function info(id) {
    const G = ctx.game;
    const d = G && G.itemInfo ? G.itemInfo(id) : null;
    return { name: (d && d.name) || id, en: (d && d.en) || '' };
  }
  function drawSay(t) {
    const g = panel.g, W = panel.w;
    g.clearRect(0, 0, W, panel.h);
    card(g, 4, 4, W - 8, 120, 8, C.bg, C.goldLine);
    text(g, t.text, W / 2, 74, { size: t.big ? 64 : 50, weight: 700, color: C.gold, align: 'center', maxW: W - 40, serif: true });
    if (t.en) text(g, t.en, W / 2, 110, { size: 22, weight: 600, color: C.ink, align: 'center', maxW: W - 40 });
    panel.flush();
    if (dom) {
      dom.className = 'awui-label say';
      dom.querySelector('.n').textContent = t.text;
      dom.querySelector('.e').textContent = t.en || '';
      dom.querySelector('.h').textContent = ''; dom.querySelector('.he').textContent = '';
    }
  }
  function draw(hand, itemId, hint) {
    const g = panel.g, W = panel.w;
    g.clearRect(0, 0, W, panel.h);
    const { name, en } = info(itemId);
    const h = hint ? 176 : 92;
    card(g, 4, 4, W - 8, h, 8, C.bg, C.goldLine);
    g.fillStyle = C.gold; g.fillRect(6, 12, 5, h - 16);
    const wName = text(g, name, 32, 64, { size: 48, weight: 700, color: C.white, maxW: 300, serif: true });
    if (en) text(g, en.toUpperCase(), 32 + wName + 14, 62, { size: 24, weight: 600, color: C.gold, maxW: W - 64 - wName });
    if (hint) {
      text(g, hint[0], 32, 118, { size: 32, weight: 600, color: C.ink, maxW: W - 52 });
      text(g, hint[1], 32, 156, { size: 22, weight: 500, color: C.dim, maxW: W - 52 });
    }
    panel.flush();
    if (dom) {
      dom.className = 'awui-label ' + (hand === 'left' ? 'left' : 'right');
      dom.querySelector('.n').textContent = name;
      dom.querySelector('.e').textContent = en ? en.toUpperCase() : '';
      dom.querySelector('.h').textContent = hint ? hint[0] : '';
      dom.querySelector('.he').textContent = hint ? hint[1] : '';
    }
  }

  const on = (n, f) => ctx.events && ctx.events.on(n, (p) => { try { f(p || {}); } catch (e) { /* never break the emitter */ } });
  on('item:grab', (p) => {
    if (!p.itemId || !p.hand) return;
    const G = ctx.game;
    let hint = null;
    const h = G && G.itemHint ? G.itemHint(p.itemId) : null;
    if (h && G.hintSeen && G.hintSeen(p.itemId) < HINT_TIMES) { G.hintSeen(p.itemId, true); hint = h; }
    grab = { hand: p.hand, itemId: p.itemId, hint, left: hint ? SHOW_HINT : SHOW };
    hover[p.hand] = null;
  });
  on('item:hover', (p) => {
    const hand = p.hand === 'left' ? 'left' : 'right';
    hover[hand] = p.itemId || null;
    if (p.itemId) lastHover = hand;
  });
  on('item:release', (p) => { if (grab && p.hand === grab.hand) grab.left = Math.min(grab.left, 0.6); });
  on('ui:float', (p) => { if (p.text) say = { text: p.text, en: p.en || '', pos: p.pos ? new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z) : null, hand: null, left: (p.ms || 1300) / 1000, big: false, key: (sayN++) }; });
  // DESIGN_V2 §4.6: the drill and the first husk after the shield mark the last 0.25 s at the shield — いま！
  on('enemy:cue', (p) => {
    if (!p.mercy) return;
    const h = ctx.items && ctx.items.held;
    const hand = h && h.left && h.left.def && h.left.def.block ? 'left' : h && h.right && h.right.def && h.right.def.block ? 'right' : null;
    if (hand) say = { text: 'いま！', en: 'PUSH NOW', pos: null, hand, left: 0.45, big: true, key: (sayN++) };
  });

  return {
    update(dt, vr) {
      if (grab) { grab.left -= dt; if (grab.left <= 0) grab = null; }
      if (say) { say.left -= dt; if (say.left <= 0) say = null; }
      if (S.menuOpen) { panel.mesh.visible = false; if (dom) dom.style.display = 'none'; return; }
      if (say && S.hudVisible !== false) {
        const key = 'say|' + say.key;
        if (key !== shownKey) { shownKey = key; drawSay(say); }
        if (dom) dom.style.display = !vr ? 'block' : 'none';
        let at = null;
        if (say.pos) at = _t.copy(say.pos);
        else if (vr && ctx.input && ctx.input.hands && ctx.input.hands[say.hand] && ctx.input.hands[say.hand].tracked) {
          // in front of the shield, a little above it
          _h.copy(ctx.input.head.pos);
          at = _t.copy(ctx.input.hands[say.hand].pos);
          at.x += (_h.x - at.x) * 0.25; at.z += (_h.z - at.z) * 0.25; at.y += 0.16;
        }
        if (!vr || !at) { panel.mesh.visible = false; return; }
        _h.copy(ctx.input.head.pos);
        panel.mesh.position.copy(at);
        panel.mesh.lookAt(_h);
        panel.mat.opacity = Math.min(1, say.left / 0.2);
        panel.mesh.visible = true;
        return;
      }
      // what to show: a fresh grab beats a hover
      let hand = null, itemId = null, hint = null;
      if (grab) { hand = grab.hand; itemId = grab.itemId; hint = grab.hint; }
      else if (hover[lastHover]) { hand = lastHover; itemId = hover[lastHover]; }
      else if (hover.left || hover.right) { hand = hover.right ? 'right' : 'left'; itemId = hover[hand]; }
      const show = !!itemId && S.hudVisible !== false;
      const key = show ? `${hand}|${itemId}|${hint ? 1 : 0}` : '';
      if (key !== shownKey) { shownKey = key; if (show) draw(hand, itemId, hint); }
      if (dom) dom.style.display = show && !vr ? 'block' : 'none';
      const H = show && vr && ctx.input && ctx.input.hands && ctx.input.hands[hand];
      if (!H || !H.tracked) { panel.mesh.visible = false; return; }
      // 0.12 m above the hand, nudged toward the eyes, facing them
      _h.copy(ctx.input.head.pos);
      _t.copy(H.pos); _t.y += 0.12 + (hint ? 0.02 : 0);
      _t.x += (_h.x - _t.x) * 0.06; _t.z += (_h.z - _t.z) * 0.06;
      panel.mesh.position.copy(_t);
      panel.mesh.lookAt(_h);
      panel.mat.opacity = grab ? Math.min(1, grab.left / 0.4) : 1;
      panel.mesh.visible = true;
    },
    hideAll() { panel.mesh.visible = false; if (dom) dom.style.display = 'none'; },
    panel,
  };
}
