// js/ui.js — 空中に うかぶ パネル。VR でも 画面でも 同じ ものを つかう（canvas に 描いて、光線の 当たった 所を ボタンに する）
import * as THREE from 'three';
import { G } from './world.js';
const F = '"Zen Maru Gothic","Hiragino Maru Gothic ProN","Noto Sans CJK JP",sans-serif';
const SEG = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
export const INK = '#fdf6e8', SUB = 'rgba(253,246,232,.72)';

export class Panel {
  constructor(w, h, { ppm = 1000, name = '' } = {}) { this.w = w; this.h = h; this.ppm = ppm; this.name = name; this.c = document.createElement('canvas'); this.g = this.c.getContext('2d'); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat); this.mesh.renderOrder = 40; this.mesh.frustumCulled = false; this.mesh.userData.panel = this; this.btns = []; this.a = 0; this.to = 0; this.hover = null; this.size(w, h); this.dirty = true; }
  size(w, h) { if (this.pw === w && this.ph === h) return; this.pw = w; this.ph = h; this.w = w; this.h = h; this.c.width = Math.round(w * this.ppm); this.c.height = Math.round(h * this.ppm); this.tex.dispose(); this.mesh.scale.set(w, h, 1); this.dirty = true; }
  show(on = true) { this.to = on ? 1 : 0; if (on) this.dirty = true; }
  redraw() { this.dirty = true; }
  update(dt) { this.a += (this.to - this.a) * Math.min(1, dt * 4.5); if (this.to === 0 && this.a < .012) this.a = 0; this.mesh.visible = this.a > 0; this.mat.opacity = this.a * (this.soft ?? 1) * G.uFade.value; const d = 1 - .16 * G.n_star.value; this.mat.color.setRGB(d, d, d); if (this.dirty && this.mesh.visible) { this.dirty = false; this.btns = []; this.g.clearRect(0, 0, this.c.width, this.c.height); this.draw?.(this.g, this.c.width, this.c.height, this); this.tex.needsUpdate = true; } }
  hit(uv) { const x = uv.x * this.c.width, y = (1 - uv.y) * this.c.height; return this.btns.find((b) => x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) || null; }
  setHover(id) { if (this.hover !== id) { this.hover = id; this.dirty = true; } }
  // ── 描く 部品
  rr(x, y, w, h, r) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); }
  back(o = .60, r = 46) { const g = this.g, W = this.c.width, H = this.c.height; this.rr(3, 3, W - 6, H - 6, r); const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, `rgba(46,54,86,${o})`); l.addColorStop(1, `rgba(30,36,62,${o + .08})`); g.fillStyle = l; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,240,214,.26)'; g.stroke(); }
  font(px, wt = 400) { this.g.font = `${wt} ${px}px ${F}`; }
  text(s, x, y, px, { a = 'left', c = INK, wt = 400, max, lh = 1.42, base = 'middle' } = {}) { const g = this.g; g.textAlign = a; g.textBaseline = base; g.fillStyle = c; this.font(px, wt); if (!max) { g.fillText(s, x, y); return 1; } const L = this.wrap(s, max, px, wt); L.forEach((l, i) => g.fillText(l, x, y + i * px * lh)); return L.length; }
  fit(s, max, px, wt = 400, min = 14) { this.font(px, wt); while (px > min && this.g.measureText(s).width > max) { px -= 1; this.font(px, wt); } return px; }
  /** 読みやすい 所で 折り返す（句読点 → ことばの 切れ目。助詞や 句読点で 行を はじめない） */
  wrap(s, max, px, wt = 400) {
    const g = this.g; this.font(px, wt); const wd = (x) => g.measureText(x).width; if (wd(s) <= max) return [s]; const en = /^[\x00-\x7f’“”–]+$/.test(s); let U;
    if (en) U = s.split(' ').map((w, i) => (i ? ' ' : '') + w); else { const seg = SEG ? [...SEG.segment(s)].map((x) => x.segment) : [...s]; U = []; for (const w of seg) { if (U.length && (/^[、。」！？ー]/.test(w) || (/^[ぁ-ん]{1,3}$/.test(w) && !/[、。]$/.test(U.at(-1))) || /[「]$/.test(U.at(-1)))) U[U.length - 1] += w; else U.push(w); } }
    const need = Math.ceil(wd(s) / max * .98), N = U.length, best = new Map(); const solve = (i, k) => { if (i >= N) return [0]; if (!k) return null; const key = i * 99 + k; if (best.has(key)) return best.get(key); let r = null, l = ''; for (let j = i; j < N; j++) { l += U[j]; const w = wd(l.trim()); if (w > max && j > i) break; const nx = solve(j + 1, k - 1); if (nx) { const c = ((max - w) / max) ** 2 * (j + 1 < N ? 1 : .55) + (j + 1 < N && !/[、。,.!?]$/.test(l) ? .16 : 0) + nx[0]; if (!r || c < r[0]) r = [c, l.trim(), nx]; } } best.set(key, r); return r; };
    for (let k = Math.max(1, need); k < need + 4; k++) { best.clear(); let r = solve(0, k); if (r) { const L = []; while (r && r[1] !== undefined) { L.push(r[1]); r = r[2]; } return L; } } return [s];
  }
  btn(id, x, y, w, h, label, { on = false, px = 34, r, fill, c, act } = {}) { const g = this.g, hv = this.hover === id; this.btns.push({ id, x, y, w, h, act }); this.rr(x, y, w, h, r ?? h / 2); g.fillStyle = hv ? 'rgba(255,226,178,.34)' : on ? 'rgba(255,226,178,.24)' : fill || 'rgba(255,246,228,.10)'; g.fill(); g.lineWidth = hv ? 4 : 2; g.strokeStyle = hv ? 'rgba(255,228,184,.95)' : on ? 'rgba(255,228,184,.65)' : 'rgba(255,240,214,.22)'; g.stroke(); if (label) this.text(label, x + w / 2, y + h / 2 + 1, this.fit(label, w - 28, px, on ? 500 : 400), { a: 'center', wt: on ? 500 : 400, c: on ? '#fff' : c || INK }); }
  icon(k, x, y, s) { const g = this.g; g.save(); g.translate(x, y); g.strokeStyle = '#ffe3b5'; g.fillStyle = '#ffe3b5'; g.lineWidth = s * .055; g.lineCap = 'round'; g.lineJoin = 'round'; const L = (...p) => { g.beginPath(); p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a * s, b * s)); g.stroke(); }, A = (cx, cy, r, a0, a1, f) => { g.beginPath(); g.arc(cx * s, cy * s, r * s, a0, a1); f ? g.fill() : g.stroke(); };
    if (k === 'moon') { g.beginPath(); g.arc(0, 0, s * .36, .55, 5.05); g.bezierCurveTo(-s * .10, -s * .22, -s * .02, s * .28, s * .31, s * .19); g.fill(); for (const [a, b, r] of [[.30, -.22, .035], [.16, -.02, .024], [.38, .02, .02]]) A(a, b, r, 0, 7, 1); }
    else if (k === 'sun') { A(0, .10, .20, Math.PI, 0); for (let i = 0; i < 5; i++) { const a = Math.PI + (i + .5) / 5 * Math.PI; L([Math.cos(a) * .28, .10 + Math.sin(a) * .28], [Math.cos(a) * .40, .10 + Math.sin(a) * .40]); } L([-.42, .20], [.42, .20]); L([-.26, .31], [.26, .31]); }
    else if (k === 'seat') { A(0, -.27, .095, 0, 7, 1); g.beginPath(); g.moveTo(0, -.13 * s); g.lineTo(0, .10 * s); g.stroke(); L([0, -.09], [-.20, .06], [-.27, .20]); L([0, -.09], [.20, .06], [.27, .20]); g.beginPath(); g.ellipse(0, .25 * s, .34 * s, .085 * s, 0, 0, 7); g.stroke(); }
    else if (k === 'shoulder') { A(0, -.20, .13, 0, 7); g.beginPath(); g.moveTo(-.36 * s, .34 * s); g.bezierCurveTo(-.36 * s, .06 * s, -.20 * s, .04 * s, 0, .04 * s); g.bezierCurveTo(.20 * s, .04 * s, .36 * s, .06 * s, .36 * s, .34 * s); g.stroke(); A(-.20, .19, .035, 0, 7, 1); A(.20, .19, .035, 0, 7, 1); }
    else if (k === 'legs') { A(-.20, -.30, .085, 0, 7, 1); L([-.18, -.16], [-.10, .08], [.16, .02], [.20, .32], [.33, .32]); L([-.10, .08], [-.24, .32], [-.42, .32]); L([-.16, -.08], [.12, -.02]); }
    else if (k === 'eight') { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; A(Math.cos(a) * .30, Math.sin(a) * .30, .075, 0, 7, i % 2); } }
    else if (k === 'taichi') { A(0, 0, .40, 0, 7); g.beginPath(); g.arc(0, -.20 * s, .20 * s, -Math.PI / 2, Math.PI / 2); g.arc(0, .20 * s, .20 * s, -Math.PI / 2, Math.PI / 2, true); g.stroke(); A(0, -.20, .05, 0, 7, 1); A(0, .20, .05, 0, 7, 1); }
    else if (k === 'peak') { L([-.42, .30], [-.16, -.26], [.02, .08], [.16, -.10], [.42, .30]); L([-.42, .38], [.42, .38]); A(.26, -.28, .08, 0, 7, 1); }
    else if (k === 'stand') { A(0, -.32, .09, 0, 7, 1); L([0, -.20], [0, .10]); L([0, .10], [-.12, .40]); L([0, .10], [.12, .40]); A(0, -.04, .20, .5, 2.64); }
    else if (k === 'ball') { A(0, .02, .36, 0, 7); A(-.10, -.10, .14, 3.4, 4.7); L([-.42, .40], [.42, .40]); }
    else if (k === 'core') { A(0, -.32, .08, 0, 7, 1); L([-.20, -.14], [-.13, .10], [-.18, .36]); L([.20, -.14], [.13, .10], [.18, .36]); A(0, .10, .055, 0, 7, 1); }
    else if (k === 'spine') { for (let i = 0; i < 6; i++) L([-.10 + Math.sin(i * .9) * .06, -.36 + i * .145], [.10 + Math.sin(i * .9) * .06, -.36 + i * .145]); }
    else if (k === 'legup') { A(-.34, .20, .08, 0, 7, 1); L([-.24, .24], [.10, .26], [.42, .26]); L([.06, .24], [.36, -.18]); }
    else if (k === 'sprout') { L([0, .40], [0, -.02]); g.beginPath(); g.moveTo(0, .02 * s); g.quadraticCurveTo(-.36 * s, .02 * s, -.34 * s, -.32 * s); g.quadraticCurveTo(-.02 * s, -.30 * s, 0, .02 * s); g.stroke(); g.beginPath(); g.moveTo(0, .12 * s); g.quadraticCurveTo(.32 * s, .12 * s, .32 * s, -.16 * s); g.quadraticCurveTo(.04 * s, -.16 * s, 0, .12 * s); g.stroke(); }
    else if (k === 'body') { A(-.36, .04, .09, 0, 7, 1); L([-.24, .04], [.42, .04]); for (let i = 0; i < 4; i++) A(-.14 + i * .17, -.20, .028, 0, 7, 1); }
    else if (k === 'count') { for (let i = 0; i < 9; i++) A(-.26 + (i % 3) * .26, -.26 + Math.floor(i / 3) * .26, .055, 0, 7, i < 5); }
    else if (k === 'box') { L([-.30, -.30], [.30, -.30], [.30, .30], [-.30, .30], [-.30, -.30]); A(.30, -.30, .06, 0, 7, 1); }
    else if (k === 'heart') { g.beginPath(); g.moveTo(0, .34 * s); g.bezierCurveTo(-.56 * s, -.02 * s, -.30 * s, -.44 * s, 0, -.14 * s); g.bezierCurveTo(.30 * s, -.44 * s, .56 * s, -.02 * s, 0, .34 * s); g.stroke(); }
    else if (k === 'star') { const q = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.283 - 1.571, R = i % 2 ? .13 : .40; q.push([Math.cos(a) * R, Math.sin(a) * R]); } L(...q); A(.30, -.30, .03, 0, 7, 1); A(-.30, .28, .025, 0, 7, 1); }
    else if (k === 'wave') { A(0, 0, .34, 0, 7); A(0, 0, .22, 0, 7); A(0, 0, .09, 0, 7, 1); }
    else if (k === 'lotus') { for (const a of [-1.05, -.55, 0, .55, 1.05]) { g.save(); g.translate(0, s * .22); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * .13, -s * .24, 0, -s * .46); g.quadraticCurveTo(-s * .13, -s * .24, 0, 0); g.stroke(); g.restore(); } }
    g.restore(); }
}

/** 光線（VR の 手・コントローラー、または マウス）と パネルの 当たり */
export class Pointers {
  constructor(renderer, rig, camera, scene) {
    this.r = renderer; this.cam = camera; this.panels = []; this.ray = new THREE.Raycaster(); this.xr = []; this.mouse = null; this.onPick = () => {}; const line = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    for (let i = 0; i < 2; i++) { const c = renderer.xr.getController(i); rig.add(c); const l = new THREE.Line(line, new THREE.LineBasicMaterial({ color: '#ffe6bf', transparent: true, opacity: .0, depthWrite: false })); l.renderOrder = 45; l.frustumCulled = false; c.add(l); const d = new THREE.Mesh(new THREE.CircleGeometry(.009, 20), new THREE.MeshBasicMaterial({ color: '#fff3dc', transparent: true, depthTest: false, depthWrite: false })); d.renderOrder = 46; d.visible = false; scene.add(d); const o = { c, l, d, hov: null, since: 0, conn: false }; c.addEventListener('connected', (e) => { o.conn = e.data.targetRayMode === 'tracked-pointer' || e.data.targetRayMode === 'gaze' || !!e.data.hand; o.src = e.data; }); c.addEventListener('disconnected', () => { o.conn = false; d.visible = false; l.material.opacity = 0; }); c.addEventListener('selectstart', () => this.pick(o)); this.xr.push(o); }
  }
  cast() { const hits = this.ray.intersectObjects(this.panels.filter((p) => p.mesh.visible && p.a > .55 && p.to).map((p) => p.mesh), false); if (!hits.length) return null; const h = hits.sort((a, b) => a.distance - b.distance)[0], P = h.object.userData.panel; return { P, b: P.hit(h.uv), at: h.point, dist: h.distance, n: h.object }; }
  pick(o) { const h = o.last; if (h?.b && (o.since > .12 || !o.src?.hand)) { this.onPick(h.b.id, h.b, h.P); const gp = o.src?.gamepad; gp?.hapticActuators?.[0]?.pulse?.(.25, 40); } }
  update(dt, inXR) {
    const hov = new Map(); if (inXR) for (const o of this.xr) { if (!o.conn || !o.c.visible) { o.d.visible = false; o.l.material.opacity = 0; continue; } const m = o.c.matrixWorld; this.ray.ray.origin.setFromMatrixPosition(m); this.ray.ray.direction.set(0, 0, -1).transformDirection(m); const h = this.cast(); o.last = h; if (h) { const k = h.P.name + (h.b?.id || ''); o.since = o.hov === k ? o.since + dt : 0; o.hov = k; o.d.visible = true; o.d.position.copy(h.at); o.d.quaternion.copy(h.n.getWorldQuaternion(new THREE.Quaternion())); o.d.scale.setScalar(Math.max(.7, h.dist * .62)); o.l.scale.z = h.dist; if (h.b) hov.set(h.P, h.b.id); else if (!hov.has(h.P)) hov.set(h.P, null); } else { o.d.visible = false; o.hov = null; o.since = 0; } o.l.material.opacity += ((h ? .42 : 0) - o.l.material.opacity) * Math.min(1, dt * 8); }
    else if (this.mouse) { this.ray.setFromCamera(this.mouse, this.cam); const h = this.cast(); this.mlast = h; if (h) hov.set(h.P, h.b?.id ?? null); this.r.domElement.style.cursor = h?.b ? 'pointer' : 'default'; }
    for (const P of this.panels) { const id = hov.get(P) ?? null; P.setHover(id); P.pointed = hov.has(P); }
  }
  tap(x, y) { this.mouse = this.mouse || new THREE.Vector2(); this.mouse.set(x, y); this.ray.setFromCamera(this.mouse, this.cam); const h = this.cast(); if (h?.b) { this.onPick(h.b.id, h.b, h.P); return true; } return !!h; }
}
