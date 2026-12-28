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
    let w = Math.max(...lines.map((l) => c.measureText(l).width));
    if (sub) { c.font = `600 32px ${FONT}`; w = Math.max(w, c.measureText(sub).width); c.font = `700 44px ${FONT}`; }
    c.fillStyle = 'rgba(20,14,34,0.78)';
    c.beginPath(); c.roundRect(10, 10, Math.min(W - 20, w + 64), h, 30); c.fill();
    c.fillStyle = '#fff1d6';
    lines.forEach((l, i) => c.fillText(l, 40, 66 + i * 58));
    if (sub) { c.fillStyle = '#ffc870'; c.font = `600 32px ${FONT}`; c.fillText(sub, 40, 66 + lines.length * 58 + 2); }
    this.tex.needsUpdate = true;
  }
  // a slip of paper with the goal on it
  slip(text) {
    if (text === this.key) return;
    this.key = text;
    const c = this.ctx, W = this.w, H = this.h;
    this.clear();
    let f = 46;
    do { c.font = `700 ${f}px ${FONT}`; f -= 2; } while (c.measureText(text).width > W - 64 && f > 20);
    const w = Math.min(W - 16, c.measureText(text).width + 56), x = (W - w) / 2;
    c.fillStyle = 'rgba(80,50,30,0.9)'; c.fillRect(W / 2 - 1.5, 0, 3, 22);
    c.fillStyle = 'rgba(255,248,232,0.95)'; c.beginPath(); c.roundRect(x, 20, w, H - 30, 12); c.fill();
    c.fillStyle = '#3a2636'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, 20 + (H - 30) / 2 + 2);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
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

// ---------- 「いま できる こと」: one short line and a little drawing, a glance below where you look ----------
// It comes softly, waits, dims when it has been read, and is gone when the thing is done.
export class GuideBoard extends Board {
  constructor() {
    super(1024, 190, 0.98);
    this.mesh.material.opacity = 0;
    this.mesh.material.depthTest = false;
    this.mesh.renderOrder = 40;
    this.mesh.visible = false;
    this.a = 0; this.shown = ''; this.age = 0; this.yaw = 0; this.pitch = 0; this.moving = false;
  }
  update(dt, text, icon, turn) {
    const key = text ? text + '|' + icon + '|' + turn : '';
    if (key && key !== this.shown && this.a < 0.05) { this.draw(text, icon, turn); this.shown = key; this.age = 0; this.fresh = true; }
    else if (key && key !== this.shown && text === this.text) { this.draw(text, icon, turn); this.shown = key; } // only the arrow changed
    const same = key && key === this.shown;
    this.age += dt;
    const want = same ? (this.age > 7 ? 0.62 : 1) : 0;
    this.a += Math.max(-dt * 5, Math.min(dt * 2.6, want - this.a));
    this.mesh.visible = this.a > 0.02;
    this.mesh.material.opacity = this.a;
  }
  // stays put while you look around a little, glides after you when you turn away (all in the rig's space)
  follow(dt, head, yaw, pitch) {
    const down = Math.max(-1.15, Math.min(0.55, pitch - 0.33));
    let dy = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)), dp = down - this.pitch;
    if (this.fresh) { this.yaw = yaw; this.pitch = down; this.fresh = false; dy = dp = 0; }
    if (Math.abs(dy) > 0.38 || Math.abs(dp) > 0.26) this.moving = true;
    if (this.moving) { const k = Math.min(1, dt * 3.5); this.yaw += dy * k; this.pitch += dp * k; if (Math.abs(dy) < 0.04 && Math.abs(dp) < 0.04) this.moving = false; }
    const r = 1.3, c = Math.cos(this.pitch);
    this.mesh.position.set(head.x - Math.sin(this.yaw) * r * c, head.y + Math.sin(this.pitch) * r, head.z - Math.cos(this.yaw) * r * c);
    this.mesh.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
  draw(text, icon, turn) {
    this.text = text;
    const c = this.ctx, W = this.w, H = this.h;
    this.clear();
    let f = 50;
    const room = W - 60 - (icon ? 150 : 60) - 100;
    do { c.font = `700 ${f}px ${FONT}`; f -= 2; } while (c.measureText(text).width > room && f > 26);
    const tw = c.measureText(text).width, w = tw + (icon ? 176 : 90), x = (W - w) / 2, y = 24, h = H - 48;
    c.shadowColor = 'rgba(10,6,24,0.5)'; c.shadowBlur = 18;
    c.fillStyle = 'rgba(24,16,42,0.72)'; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(255,226,170,0.35)'; c.lineWidth = 3; c.stroke();
    if (icon) drawIcon(c, icon, x + 78, H / 2, 50);
    c.fillStyle = '#fff3dc'; c.textBaseline = 'middle'; c.font = `700 ${f + 2}px ${FONT}`;
    c.fillText(text, x + (icon ? 136 : 45), H / 2 + 3);
    c.textBaseline = 'alphabetic';
    if (turn) { // the thing is over there
      const ax = turn < 0 ? x - 40 : x + w + 40;
      c.shadowColor = 'rgba(10,6,24,0.7)'; c.shadowBlur = 10;
      c.strokeStyle = '#ffd98a'; c.lineWidth = 13; c.lineCap = c.lineJoin = 'round';
      c.beginPath(); c.moveTo(ax - turn * 11, H / 2 - 27); c.lineTo(ax + turn * 11, H / 2); c.lineTo(ax - turn * 11, H / 2 + 27); c.stroke(); c.shadowBlur = 0;
    }
    this.tex.needsUpdate = true;
  }
}
// small line drawings: a controller with the part to use lit, or a little person showing the movement
function drawIcon(c, name, x, y, r) {
  const ink = '#f6e6c8', lit = '#ffc04a';
  c.save(); c.translate(x, y); c.scale(r / 50, r / 50);
  c.lineCap = c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = ink; c.fillStyle = ink;
  const line = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const dot = (px, py, pr) => { c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill(); };
  const arrow = (x0, y0, x1, y1) => { const a = Math.atan2(y1 - y0, x1 - x0), k = 13; line(x0, y0, x1, y1); line(x1 - Math.cos(a - 0.7) * k, y1 - Math.sin(a - 0.7) * k, x1, y1, x1 - Math.cos(a + 0.7) * k, y1 - Math.sin(a + 0.7) * k); };
  const gold = () => { c.strokeStyle = c.fillStyle = lit; };
  if (['grip', 'trigger', 'stick', 'a'].includes(name)) {
    c.beginPath(); c.ellipse(4, -16, 27, 18, -0.15, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(-8, 2); c.quadraticCurveTo(-4, 24, 4, 44); c.quadraticCurveTo(16, 48, 24, 40); c.quadraticCurveTo(22, 16, 26, -4); c.stroke();
    if (name === 'grip') { gold(); c.lineWidth = 13; line(-12, 10, -7, 26); }
    if (name === 'trigger') { gold(); c.lineWidth = 12; line(-28, -12, -25, 4); }
    if (name === 'stick') { gold(); dot(6, -36, 9); c.lineWidth = 6; line(6, -30, 6, -18); arrow(20, -36, 38, -36); arrow(-8, -36, -26, -36); }
    if (name === 'a') { gold(); dot(8, -17, 9); }
  } else if (['spread', 'tilt', 'flap', 'raise', 'raise1'].includes(name)) {
    dot(0, -28, 11); line(0, -12, 0, 20); line(0, 20, -12, 44); line(0, 20, 12, 44);
    gold();
    if (name === 'spread') { arrow(0, -8, -42, -8); arrow(0, -8, 42, -8); }
    if (name === 'tilt') { line(-40, 12, 0, -7, 40, -26); c.lineWidth = 5; arrow(-30, 26, -44, 26); }
    if (name === 'flap') { line(-40, -24, 0, -7, 40, -24); arrow(-38, -8, -38, 20); arrow(38, -8, 38, 20); }
    if (name === 'raise') { arrow(0, -8, -30, -44); arrow(0, -8, 30, -44); }
    if (name === 'raise1') { arrow(0, -8, 30, -44); c.strokeStyle = ink; line(0, -8, -22, 12); }
  } else if (name === 'pull') { c.lineWidth = 7; c.beginPath(); c.moveTo(0, 42); c.quadraticCurveTo(-14, 22, 0, 4); c.stroke(); line(-26, 42, 26, 42); gold(); arrow(0, -6, 0, -42); }
  else if (name === 'down') { line(0, -44, 0, -6); dot(0, 0, 9); gold(); arrow(0, 14, 0, 44); }
  else if (name === 'swing') { gold(); c.beginPath(); c.arc(-8, 28, 48, -1.7, -0.35); c.stroke(); arrow(33, 4, 40, 18); c.fillStyle = ink; dot(-24, 26, 10); c.strokeStyle = ink; line(-24, 26, -6, 2); }
  else if (name === 'turn') { gold(); c.beginPath(); c.arc(0, 0, 32, -1.1, 3.6); c.stroke(); arrow(-30, 6, -29, -15); c.fillStyle = ink; dot(0, 0, 7); }
  else if (name === 'hand') { gold(); dot(0, -16, 14); c.lineWidth = 5; for (let i = 0; i < 5; i++) { const a = -Math.PI + (i * Math.PI) / 4; line(Math.cos(a) * 24, -16 + Math.sin(a) * 24, Math.cos(a) * 34, -16 + Math.sin(a) * 34); } c.strokeStyle = ink; c.lineWidth = 7; c.beginPath(); c.arc(0, 6, 30, 0.35, 2.8); c.stroke(); }
  else if (name === 'line') { dot(-32, 22, 8); dot(32, -20, 8); gold(); c.setLineDash([2, 13]); line(-20, 14, 20, -13); c.setLineDash([]); }
  else { gold(); c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 15 : 36; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); }
  c.restore();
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
