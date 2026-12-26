// js/ui.js — words in the world. Canvas boards: speech bubbles over the people, ぽう's caption by the lantern,
// the name of a planet when you land, the menu you point at in VR, and the labels of 星のしるべ.
import * as THREE from 'three';

export const FONT = '"Noto Sans JP", "Noto Sans CJK JP", "Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Meiryo", sans-serif';

// wrap text that has spaces between phrases (this repository's style), falling back to characters
export function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(' ');
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW || !line) {
        if (ctx.measureText(t).width > maxW) {
          // a single long word: break by characters
          let cur = line ? line + ' ' : '';
          for (const ch of w) { if (ctx.measureText(cur + ch).width > maxW && cur) { out.push(cur); cur = ''; } cur += ch; }
          line = cur;
        } else line = t;
      } else { out.push(line); line = w; }
    }
    out.push(line);
  }
  return out;
}

export class Board {
  constructor(w = 1024, h = 512, wm = 1) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w; this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.w = w; this.h = h; this.wm = wm; this.hm = (wm * h) / w;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.wm, this.hm), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.mesh.renderOrder = 30;
    this.buttons = [];
    this.key = '';
  }
  clear() { this.ctx.clearRect(0, 0, this.w, this.h); }
  panel(r = 36, fill = 'rgba(16,14,36,0.88)', stroke = 'rgba(255,230,180,0.45)') {
    const c = this.ctx;
    c.fillStyle = fill;
    c.beginPath(); c.roundRect(6, 6, this.w - 12, this.h - 12, r); c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 4; c.stroke(); }
  }
  // a speech bubble: name + up to 3 lines; returns false when nothing changed
  bubble(name, text, color = '#ffe7b8') {
    const key = name + '|' + text;
    if (key === this.key) return false;
    this.key = key;
    const c = this.ctx, W = this.w, H = this.h;
    this.clear();
    c.fillStyle = 'rgba(255,251,242,0.95)';
    c.beginPath(); c.roundRect(8, 8, W - 16, H - 60, 44); c.fill();
    c.beginPath(); c.moveTo(W / 2 - 26, H - 54); c.lineTo(W / 2, H - 10); c.lineTo(W / 2 + 26, H - 54); c.fill();
    c.textBaseline = 'alphabetic';
    let y = 70;
    if (name) { c.fillStyle = '#9a5b22'; c.font = `800 38px ${FONT}`; c.fillText(name, 44, y); y += 8; }
    c.fillStyle = '#2b2238'; c.font = `600 46px ${FONT}`;
    for (const l of wrap(c, text, W - 88).slice(0, 4)) { y += 60; c.fillText(l, 44, y); }
    this.tex.needsUpdate = true;
    return true;
  }
  // a caption (ぽう / hints)
  caption(text, sub = '') {
    const key = text + '|' + sub;
    if (key === this.key) return;
    this.key = key;
    const c = this.ctx, W = this.w;
    this.clear();
    if (!text) { this.tex.needsUpdate = true; return; }
    c.font = `700 44px ${FONT}`;
    const lines = wrap(c, text, W - 80).slice(0, 3);
    const h = 40 + lines.length * 58 + (sub ? 46 : 0);
    c.fillStyle = 'rgba(20,14,34,0.82)';
    c.beginPath(); c.roundRect(10, 10, W - 20, h, 30); c.fill();
    c.fillStyle = '#fff1d6';
    lines.forEach((l, i) => c.fillText(l, 40, 66 + i * 58));
    if (sub) { c.fillStyle = '#ffc870'; c.font = `600 32px ${FONT}`; c.fillText(sub, 40, 66 + lines.length * 58 + 2); }
    this.tex.needsUpdate = true;
  }
  // a big title card
  title(big, small = '', color = '#fff4dc') {
    const key = big + '|' + small;
    if (key === this.key) return;
    this.key = key;
    const c = this.ctx, W = this.w, H = this.h;
    this.clear();
    c.textAlign = 'center';
    c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 18;
    c.fillStyle = color; c.font = `800 ${Math.round(H * 0.3)}px ${FONT}`;
    c.fillText(big, W / 2, H * 0.5);
    if (small) { c.font = `600 ${Math.round(H * 0.12)}px ${FONT}`; c.fillStyle = '#ffe2b0'; c.fillText(small, W / 2, H * 0.78); }
    c.shadowBlur = 0; c.textAlign = 'left';
    this.tex.needsUpdate = true;
  }
  // a menu: { title, lines, buttons: [{id, label, on}] }
  menu(spec) {
    this.spec = spec;
    const c = this.ctx, W = this.w, H = this.h;
    this.clear();
    this.panel();
    let y = 86;
    c.textAlign = 'left';
    if (spec.title) { c.fillStyle = '#ffd98a'; c.font = `800 60px ${FONT}`; c.fillText(spec.title, 48, y); y += 12; }
    c.fillStyle = '#f3ecff'; c.font = `500 34px ${FONT}`;
    for (const t of spec.lines || []) for (const l of wrap(c, t, W - 100)) { y += 48; c.fillText(l, 50, y); }
    y += 34;
    this.buttons = [];
    const bw = (W - 120) / 2, bh = 86;
    let col = 0;
    for (const b of spec.buttons || []) {
      if (b.wide && col === 1) { col = 0; y += bh + 16; }
      const x = 48 + (b.wide ? 0 : col * (bw + 24)), w = b.wide ? W - 96 : bw;
      this.buttons.push({ ...b, x, y, w, h: bh });
      if (b.wide || col === 1) { col = 0; y += bh + 16; } else col = 1;
    }
    this.paintButtons();
  }
  paintButtons() {
    const c = this.ctx;
    for (const b of this.buttons) {
      c.fillStyle = b.id === this.hover ? 'rgba(255,215,140,0.95)' : b.primary ? 'rgba(255,200,110,0.85)' : b.on ? 'rgba(160,140,255,0.55)' : 'rgba(255,255,255,0.1)';
      c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 22); c.fill();
      c.fillStyle = b.id === this.hover || b.primary ? '#2a1a08' : '#fff6e8';
      c.font = `700 36px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 2);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    }
    this.tex.needsUpdate = true;
  }
  setHover(id) { if (id !== this.hover) { this.hover = id; if (this.spec) this.menu(this.spec); } }
  hitButton(uv) {
    const x = uv.x * this.w, y = (1 - uv.y) * this.h;
    return this.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
  }
}

// a label for a star sign (星のしるべ)
export function signLabel(text, color) {
  const b = new Board(512, 128, 0.62);
  const c = b.ctx;
  c.textAlign = 'center';
  c.font = `800 52px ${FONT}`;
  c.fillStyle = 'rgba(10,8,24,0.65)';
  c.beginPath(); c.roundRect(20, 20, 472, 88, 40); c.fill();
  c.fillStyle = color;
  c.fillText(text, 256, 82);
  b.tex.needsUpdate = true;
  return b;
}
