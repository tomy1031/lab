// ui.js — ことばと 選択。画面では HTML、MR では 空中の 札に、同じ 中身を 出す。
import * as THREE from 'three';
const FONT = '"Kenkoku Maru","Hiragino Maru Gothic ProN","Noto Sans JP",sans-serif', W = 1024, H = 620;
export class Cancel extends Error {}
const rr = (x, a, b, c, d, r) => { x.beginPath(); x.roundRect(a, b, c, d, r); };

export class UI {
  constructor(scene) {
    this.cur = null; this.t = 0; this.n = 0; this.mr = false; this.onTick = null; this.onTap = null; this.hover = -1;
    this.dom = document.getElementById('talk'); this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.x = this.cv.getContext('2d'); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(.44, .44 * H / W), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.panel.renderOrder = 900; this.panel.visible = false; scene.add(this.panel); this.goal = new THREE.Vector3(); this.pop = 0; this.fade = 1;
    this.dom.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) this.pick(+b.dataset.i); else if (this.cur && !this.cur.opts) this.advance(); });
    addEventListener('keydown', (e) => { if (!this.cur || /INPUT|TEXTAREA|BUTTON/.test(document.activeElement?.tagName)) return; if (!this.cur.opts && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); this.advance(); } const n = +e.key; if (this.cur.opts && n >= 1 && n <= this.cur.opts.length) this.pick(n - 1); });
  }
  _open(c) { this.cancel(); this.n = 0; this.rects = []; this.pop = 0; return new Promise((resolve, reject) => { this.cur = { ...c, resolve, reject }; this.draw(true); this.tabFocus = false; }); }
  /** 話す。タップで つぎへ */
  say(name, text, o = {}) { return this._open({ name, text, ...o }); }
  /** えらぶ。opts: [{ id, label, sub? }] → id */
  choose(text, opts, o = {}) { return this._open({ text, opts, ...o }); }
  /** 札を 出した まま、ほかの 出来事を 待つ */
  hold(text, opts, o = {}) { return this._open({ text, opts, quiet: true, ...o }); }
  close(v) { const c = this.cur; if (!c) return; this.cur = null; this.draw(true); c.resolve(v); }
  cancel() { const c = this.cur; if (!c) return; this.cur = null; this.draw(true); c.reject(new Cancel('cancel')); }
  pick(i) { const o = this.cur?.opts?.[i]; if (!o || o.off || this.t - (this.tOpen || 0) < .18) return; this.onTap?.(); this.close(o.id); }
  advance() { const c = this.cur; if (!c || c.opts) return; if (this.n < c.text.length) { this.n = c.text.length; this.draw(true); return; } this.onTap?.(); this.close(true); }
  update(dt) {
    this.t += dt; const c = this.cur; if (c) { if (!this._was || this._was !== c) { this._was = c; this.tOpen = this.t; } if (this.n < c.text.length) { const a = this.n | 0; this.n = c.opts || c.quiet ? c.text.length : Math.min(c.text.length, this.n + dt * 26); if ((this.n | 0) !== a || this.n >= c.text.length) { const ch = c.text[this.n | 0 ? (this.n | 0) - 1 : 0]; if (!c.opts) this.onTick?.(c.name, ch); this.draw(); } } else if (!c.opts && (this.t * 2.5 | 0) !== this._bl) { this._bl = this.t * 2.5 | 0; this.mr && this.draw(); } }
    this.panel.visible = this.mr && !!c && this.fade > .02; this.pop = Math.min(1, this.pop + dt * 5); const e = 1 - Math.pow(1 - this.pop, 3); this.panel.scale.setScalar(.7 + .3 * e); this.panel.material.opacity = e * this.fade;
  }
  /** 札を 目の 前の 見やすい 所へ ゆっくり 動かす */
  place(head, target, dt, snap, aside) { if (!this.panel.visible && !this.cur) { this._pl = false; return; } const d = target.clone().sub(head.pos), l = Math.min(.95, Math.max(.52, d.length())); d.normalize(); if (d.dot(head.dir) < .5) d.copy(head.dir); d.y = Math.max(-.62, d.y + .1); d.normalize(); const s = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize(); this.goal.copy(head.pos).addScaledVector(d, l).addScaledVector(s, .0); this.goal.y = Math.max(this.goal.y + .13, .35); if (aside) { const f = head.dir.clone().setY(0); if (f.lengthSq() < .01) f.set(0, 0, -1); f.normalize(); this.goal.copy(head.pos).addScaledVector(f, .82); this.goal.y = head.pos.y + .1 + Math.max(-.3, Math.min(.1, head.dir.y * .5 + .16)); } const p = this.panel.position; if (snap || !this._pl) { p.copy(this.goal); this._pl = true; } else if (p.distanceTo(this.goal) > .16 || this._mv) { p.lerp(this.goal, 1 - Math.exp(-3.5 * dt)); this._mv = p.distanceTo(this.goal) > .02; } this.panel.lookAt(head.pos); }
  /** MR の 光線・指。戻り値 true = 札に 触れて いる */
  pointer(p) {
    if (!this.cur || !this.panel.visible) return false; this.panel.updateMatrixWorld(); const inv = this.panel.matrixWorld.clone().invert(), o = p.o.clone().applyMatrix4(inv), d = p.d.clone().transformDirection(inv), w = .44, h = w * H / W; let x, y, on = false, dist = 0;
    const f = p.pos.clone().applyMatrix4(inv), near = Math.abs(f.x) < w / 2 && Math.abs(f.y) < h / 2 && f.z < .05 && f.z > -.06; if (near) { x = f.x; y = f.y; on = true; dist = 0; } else if (d.z < -.01) { const t = -o.z / d.z; x = o.x + d.x * t; y = o.y + d.y * t; on = t > 0 && Math.abs(x) < w / 2 && Math.abs(y) < h / 2; dist = t * this.panel.scale.x; }
    let i = -1; if (on) { const u = (x / w + .5) * W, v = (.5 - y / h) * H; i = this.rects.findIndex((r) => r && u > r[0] && u < r[0] + r[2] && v > r[1] && v < r[1] + r[3]); if (p.line) p.line.scale.z = Math.max(.02, dist); }
    const poke = near && f.z < .004 && (p._fz ?? 1) >= .004; p._fz = near ? f.z : 1; if (i !== this.hover && (on || p._h)) { this.hover = i; this.draw(); } p._h = on; if (on && (p.justDown || poke)) { if (this.cur.opts) this.pick(i); else this.advance(); } return on;
  }
  draw(full) {
    const c = this.cur; if (!this.mr) { this._dom(full); return; } const x = this.x; x.clearRect(0, 0, W, H); if (!c) { this.tex.needsUpdate = true; return; } this.rects = [];
    x.textBaseline = 'alphabetic'; const opts = c.opts || [], fs = c.img ? 34 : 42, cols = opts.length > 4 ? 3 : opts.length > 1 ? 2 : 1, rows = Math.ceil(opts.length / cols), bh = opts.some((o) => o.sub) ? 104 : 84, oh = rows * (bh + 14), tw = c.img ? W - 480 : W - 116; x.font = `700 ${fs}px ${FONT}`; const lines = this._wrap(c.text, tw), textH = Math.max(lines.length * fs * 1.45, c.img ? 270 : 0), hgt = Math.min(H - 16, 62 + textH + oh + (c.name ? 30 : 4) + 34), top = H - hgt - 8;
    x.fillStyle = 'rgba(74,53,80,.18)'; rr(x, 14, top + 8, W - 28, hgt - 4, 46); x.fill(); x.fillStyle = '#fffaf3'; rr(x, 10, top, W - 20, hgt - 6, 46); x.fill(); x.lineWidth = 6; x.strokeStyle = '#f7c9b4'; x.stroke(); let y = top + 58; if (c.name) { x.font = `800 30px ${FONT}`; const nw = x.measureText(c.name).width; x.fillStyle = '#a9ddcb'; rr(x, 44, top - 2, nw + 52, 50, 25); x.fill(); x.fillStyle = '#35564b'; x.fillText(c.name, 70, top + 33); y += 34; }
    if (c.img) { const w = 370, h = Math.min(270, w * c.img.height / c.img.width); x.save(); rr(x, 46, top + 36, w, h, 22); x.clip(); x.drawImage(c.img, 46, top + 36, w, h); x.restore(); y = top + 70; } x.font = `700 ${fs}px ${FONT}`; x.fillStyle = '#4a3540'; let left = this.n | 0; for (const l of lines) { x.fillText(l.slice(0, Math.max(0, left)), c.img ? 440 : 56, y); left -= l.length; y += fs * 1.45; }
    if (!opts.length && this.n >= c.text.length) { x.fillStyle = `rgba(233,143,125,${(this._bl || 0) % 2 ? 1 : .45})`; x.beginPath(); x.moveTo(W - 84, H - 62); x.lineTo(W - 52, H - 62); x.lineTo(W - 68, H - 42); x.fill(); }
    opts.forEach((o, i) => { const w = (W - 92 - (cols - 1) * 16) / cols, bx = 46 + (i % cols) * (w + 16), by = H - 34 - oh + ((i / cols) | 0) * (bh + 14); this.rects[i] = [bx, by, w, bh]; const hov = this.hover === i && !o.off; x.fillStyle = o.off ? '#eee5de' : hov ? '#ffb99e' : o.main ? '#ffcfb8' : '#fdeadb'; rr(x, bx, by, w, bh, 30); x.fill(); if (hov) { x.lineWidth = 5; x.strokeStyle = '#e98f7d'; x.stroke(); } x.textAlign = 'center'; x.fillStyle = o.off ? '#b3a59f' : '#5a3a38'; let f = 36; x.font = `800 ${f}px ${FONT}`; while (x.measureText(o.label).width > w - 28 && f > 20) x.font = `800 ${--f}px ${FONT}`; x.fillText(o.label, bx + w / 2, by + (o.sub ? 46 : bh / 2 + 13)); if (o.sub) { f = 24; x.font = `600 ${f}px ${FONT}`; while (x.measureText(o.sub).width > w - 24 && f > 14) x.font = `600 ${--f}px ${FONT}`; x.fillStyle = '#8a6a64'; x.fillText(o.sub, bx + w / 2, by + 80); } x.textAlign = 'left'; });
    this.tex.needsUpdate = true;
  }
  _wrap(t, w) { const x = this.x, out = []; let l = ''; for (const ch of t) { if (ch === '\n') { out.push(l); l = ''; continue; } if (x.measureText(l + ch).width > w && !'、。！？」…ー'.includes(ch)) { out.push(l); l = ch; } else l += ch; } out.push(l); return out; }
  _dom(full) {
    const c = this.cur, d = this.dom; if (!c) { d.hidden = true; d.replaceChildren(); return; } if (full || !d.firstChild || d.hidden) { d.hidden = false; d.className = c.opts ? 'opts' : ''; d.replaceChildren(); if (c.name) { const n = document.createElement('b'); n.className = 'who'; n.textContent = c.name; d.append(n); } if (c.img) { const i = document.createElement('img'); i.src = c.img.src; i.alt = 'うつした しゃしん'; d.append(i); } const p = document.createElement('p'); p.setAttribute('aria-live', 'polite'); d.append(p); this._p = p; if (c.opts) { const b = document.createElement('div'); b.className = 'btns' + (c.opts.length > 4 ? ' many' : ''); c.opts.forEach((o, i) => { const e = document.createElement('button'); e.dataset.i = i; e.disabled = !!o.off; if (o.main) e.className = 'main'; e.textContent = o.label; if (o.sub) { const s = document.createElement('small'); s.textContent = o.sub; e.append(s); } b.append(e); }); d.append(b); } else { const k = document.createElement('i'); k.className = 'nx'; k.textContent = '▼'; d.append(k); } }
    this._p.textContent = c.text.slice(0, Math.max(1, this.n | 0)); d.classList.toggle('full', this.n >= c.text.length);
  }
  toast(text, ms = 2600) { this.onToast?.(text, ms); const t = document.getElementById('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), ms); }
}
