// js/ui/vrui.js — the in-VR panel kit (browser only).
//
// Panels are flat meshes whose texture is a canvas (≈ 1024 px per metre). A panel is drawn by its `build(panel, ctx)`
// function, which paints the static content and registers widgets with `panel.add(widget)`. The canvas is redrawn
// ONLY when something changed: `panel.invalidate()` rebuilds the whole panel, `panel.refresh(idOrWidget)` repaints
// one widget's rectangle. Hover never repaints a canvas: it is a small SDF-outline quad that glides between widgets.
// Scrolling lists have their own canvas holding about two screens of rows and scroll by moving the texture window,
// so scrolling costs no redraw until the window runs out.
//
// Input: two laser pointers from rig.hands[i] (aimPosition, −Z of aimQuaternion). A beam shows only while that hand
// points at a panel. The last hand that pressed the trigger owns hover when both point. Click = triggerDown and
// triggerUp on the same widget (and the same sub-item). Sliders follow the ray while the trigger is held; lists
// scroll with the thumbstick y or by dragging.
//
// Widget = plain object { id, x, y, w, h (canvas px), r?, draw(ctx, wd)?, onClick?(key, target)?,
//   pick?(px, py, out) → bool (sub-items: fills out.key / rect / disabled / onClick), drag?(px, py, phase, hand),
//   scroll?(dy), list?, disabled?: bool | () => bool, sound?, accent?: 'amber' | 'cyan' }.
import * as THREE from 'three';
import { glowTexture, OUTPUT_GLSL } from '../gfx/common.js';
import { THEME, rr, card, drawText, drawLabel, drawParagraph, drawIcon, withAlpha, textWidth } from './vrui-draw.js';

/** Canvas pixels per metre of panel. */
export const PPM = 1024;
const RO_PANEL = 50;
const RO_POINTER = 60;
const HAND_COLORS = [0xffb347, 0x4fd6ff];

const FWD = new THREE.Vector3(0, 0, -1);
const UP = new THREE.Vector3(0, 1, 0);
const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _m = new THREE.Matrix4();

/** true when a widget (or a picked sub-item) is disabled. */
export function isDisabled(x) { return typeof x.disabled === 'function' ? !!x.disabled() : !!x.disabled; }
function interactive(wd) { return !!(wd.onClick || wd.pick || wd.drag || wd.scroll); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/**
 * Dark glass with a thin luminous edge (cyan → amber) and a short amber highlight on the top edge.
 * @param {{r?: number, accent?: string}} [o]
 */
export function drawGlass(ctx, w, h, o = {}) {
  const m = 14, r = o.r || 40;
  ctx.save();
  rr(ctx, m, m, w - 2 * m, h - 2 * m, r);
  ctx.shadowColor = 'rgba(79,214,255,0.28)';
  ctx.shadowBlur = 12;
  const g = ctx.createLinearGradient(0, m, 0, h - m);
  g.addColorStop(0, THEME.glassTop);
  g.addColorStop(1, THEME.glassBottom);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.clip();
  const s = ctx.createLinearGradient(0, m, 0, m + Math.min(360, h * 0.4));
  s.addColorStop(0, 'rgba(150,190,255,0.09)');
  s.addColorStop(1, 'rgba(150,190,255,0)');
  ctx.fillStyle = s;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  rr(ctx, m + 1, m + 1, w - 2 * m - 2, h - 2 * m - 2, r - 1);
  const e = ctx.createLinearGradient(0, 0, w, h);
  e.addColorStop(0, withAlpha(THEME.cyan, 0.7));
  e.addColorStop(0.5, 'rgba(170,200,255,0.22)');
  e.addColorStop(1, withAlpha(THEME.amber, 0.6));
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = e;
  ctx.stroke();
  const acc = o.accent || THEME.amber;
  const t = ctx.createLinearGradient(w * 0.25, 0, w * 0.75, 0);
  t.addColorStop(0, withAlpha(acc, 0));
  t.addColorStop(0.5, withAlpha(acc, 0.95));
  t.addColorStop(1, withAlpha(acc, 0));
  ctx.fillStyle = t;
  ctx.fillRect(w * 0.25, m - 1, w * 0.5, 4);
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------------------------------------------

/** One canvas-textured quad. Size in canvas px (PPM px = 1 m). */
export class Panel {
  /** @param {Kit} kit @param {{width: number, height: number, glass?: boolean, name?: string, glassOpts?: object}} o */
  constructor(kit, o) {
    this.kit = kit;
    this.name = o.name || '';
    this.w = Math.round(o.width);
    this.h = Math.round(o.height);
    this.glass = o.glass !== false;
    this.glassOpts = o.glassOpts || {};
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.w / PPM, this.h / PPM), this.material);
    this.mesh.renderOrder = RO_PANEL;
    this.mesh.name = `panel:${this.name}`;
    this.mesh.userData.panel = this;
    this.inv = new THREE.Matrix4();
    /** @type {object[]} */ this.widgets = [];
    /** @type {ListView[]} */ this.lists = [];
    /** @type {((panel: Panel, ctx: CanvasRenderingContext2D) => void) | null} */ this.build = null;
    this._full = true;
    this._dirty = new Set();
    this._bg = null;
    /** number of full / partial redraws (diagnostics) */
    this.redraws = { full: 0, partial: 0 };
  }

  get mw() { return this.w / PPM; }
  get mh() { return this.h / PPM; }
  get visible() { return this.mesh.visible; }
  set visible(v) { this.mesh.visible = !!v; }

  /** Set the build function and redraw. */
  setBuild(fn) { this.build = fn; this._full = true; }
  /** Redraw everything at the next update. */
  invalidate() { this._full = true; }
  /** Repaint one widget (object or id) at the next update. */
  refresh(w) {
    const wd = typeof w === 'string' ? this.widget(w) : w;
    if (wd) this._dirty.add(wd);
  }
  /** Widget by id. */
  widget(id) { return this.widgets.find((w) => w.id === id) || null; }

  /** Register (and draw) a widget. Called from build(). Returns it. */
  add(wd) {
    wd.panel = this;
    this.widgets.push(wd);
    if (wd.draw) { this.ctx.save(); wd.draw(this.ctx, wd); this.ctx.restore(); }
    return wd;
  }

  /** Attach a scrolling list (its widget is registered again on every rebuild). */
  addList(list) {
    if (!this.lists.includes(list)) this.lists.push(list);
    return this.add(list.widget);
  }

  /** Place on the arc around the player: yaw in degrees (+ = to the right), distance (m), centre height (m). */
  placeArc(yawDeg, dist, y, lookY = 1.55) {
    const a = (yawDeg * Math.PI) / 180;
    this.mesh.position.set(Math.sin(a) * dist, y, -Math.cos(a) * dist);
    this.mesh.lookAt(0, lookY, 0);
    return this;
  }

  /** Canvas px → panel-local metres (into v). */
  local(px, py, v = new THREE.Vector3(), z = 0) {
    return v.set(px / PPM - this.mw / 2, this.mh / 2 - py / PPM, z);
  }

  flush() {
    if (!this.mesh.visible) return;
    const ctx = this.ctx;
    if (this._full) {
      this._full = false;
      this._dirty.clear();
      ctx.clearRect(0, 0, this.w, this.h);
      if (this.glass) {
        if (!this._bg) {
          this._bg = document.createElement('canvas');
          this._bg.width = this.w;
          this._bg.height = this.h;
          drawGlass(this._bg.getContext('2d'), this.w, this.h, this.glassOpts);
        }
        ctx.drawImage(this._bg, 0, 0);
      }
      this.widgets.length = 0;
      if (this.build) { ctx.save(); this.build(this, ctx); ctx.restore(); }
      this.texture.needsUpdate = true;
      this.redraws.full++;
    } else if (this._dirty.size) {
      for (const wd of this._dirty) {
        if (!this.widgets.includes(wd) || !wd.draw) continue;
        const p = wd.pad === undefined ? 4 : wd.pad;
        const x = Math.max(0, Math.floor(wd.x - p)), y = Math.max(0, Math.floor(wd.y - p));
        const w = Math.min(this.w - x, Math.ceil(wd.w + 2 * p)), h = Math.min(this.h - y, Math.ceil(wd.h + 2 * p));
        ctx.save();
        ctx.clearRect(x, y, w, h);
        if (this._bg) ctx.drawImage(this._bg, x, y, w, h, x, y, w, h);
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        wd.draw(ctx, wd);
        ctx.restore();
      }
      this._dirty.clear();
      this.texture.needsUpdate = true;
      this.redraws.partial++;
    }
    for (const l of this.lists) l.flush();
  }

  dispose() {
    for (const l of this.lists) l.dispose();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
    this._bg = null;
    this.canvas.width = this.canvas.height = 1;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// ListView — a scrolling list with its own canvas window
// ---------------------------------------------------------------------------------------------------------------

const LIST_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LIST_FRAG = /* glsl */ `
uniform sampler2D map; uniform float uOff; uniform float uScale; uniform float uFadeTop; uniform float uFadeBot;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(map, vec2(vUv.x, uOff + vUv.y * uScale));
  float f = mix(1.0, smoothstep(0.0, 0.045, 1.0 - vUv.y), uFadeTop) * mix(1.0, smoothstep(0.0, 0.045, vUv.y), uFadeBot);
  gl_FragColor = vec4(c.rgb, c.a * f);
  ${OUTPUT_GLSL}
}`;

/**
 * Items: { key, h (px), draw(ctx, x, y, w, h, item), onClick?(key), disabled?, selectable? }. Items without onClick
 * are not hoverable (headers, hints).
 */
export class ListView {
  /** @param {Panel} panel @param {{id: string, x: number, y: number, w: number, h: number}} o */
  constructor(panel, o) {
    this.panel = panel;
    Object.assign(this, { id: o.id, x: o.x, y: o.y, w: Math.round(o.w), h: Math.round(o.h) });
    this.H = Math.min(2048, Math.round(this.h * 2));
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w;
    this.canvas.height = this.H;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.uniforms = { map: { value: this.texture }, uOff: { value: 0.5 }, uScale: { value: 0.5 }, uFadeTop: { value: 0 }, uFadeBot: { value: 0 } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: LIST_VERT, fragmentShader: LIST_FRAG, transparent: true, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.w / PPM, this.h / PPM), this.material);
    this.mesh.renderOrder = RO_PANEL + 1;
    panel.local(this.x + this.w / 2, this.y + this.h / 2, this.mesh.position, 0.001);
    panel.mesh.add(this.mesh);
    this.thumb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x4fd6ff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
    this.thumb.renderOrder = RO_PANEL + 1;
    panel.mesh.add(this.thumb);
    this.items = [];
    this.tops = [];
    this.total = 0;
    this.scroll = 0;
    this.vel = 0;
    this.base = 0;
    this.dirty = true;
    const self = this;
    this.widget = {
      id: o.id, x: this.x, y: this.y, w: this.w, h: this.h, r: 16, list: this,
      pick: (px, py, out) => self.pick(px, py, out),
      scroll: (dy) => self.scrollBy(dy),
      rectOf: (key) => self.rectOf(key),
    };
  }

  get maxScroll() { return Math.max(0, this.total - this.h); }

  /** Replace the rows (keeps the scroll position when possible). */
  setItems(items) {
    this.items = items;
    this.tops.length = 0;
    let y = 0;
    for (const it of items) { this.tops.push(y); y += it.h; }
    this.total = y;
    this.scroll = clamp(this.scroll, 0, this.maxScroll);
    this.dirty = true;
  }

  /** Repaint the rows at the next update. */
  refresh() { this.dirty = true; }

  scrollBy(dy) { this.setScroll(this.scroll + dy); }
  setScroll(s) {
    this.scroll = clamp(s, 0, this.maxScroll);
    this._window();
  }

  /** Scroll so that the item with this key is visible. */
  reveal(key) {
    const i = this.items.findIndex((it) => it.key === key);
    if (i < 0) return;
    const t = this.tops[i], h = this.items[i].h;
    if (t < this.scroll) this.setScroll(t - 8);
    else if (t + h > this.scroll + this.h) this.setScroll(t + h - this.h + 8);
  }

  rectOf(key) {
    const i = this.items.findIndex((it) => it.key === key);
    if (i < 0) return null;
    this.reveal(key);
    return { x: this.x, y: this.y + this.tops[i] - this.scroll, w: this.w, h: this.items[i].h };
  }

  pick(px, py, out) {
    const cy = py - this.y + this.scroll;
    let i = -1;
    for (let k = 0; k < this.items.length; k++) if (cy >= this.tops[k] && cy < this.tops[k] + this.items[k].h) { i = k; break; }
    if (i < 0) return false;
    const it = this.items[i];
    if (!it.onClick) return false;
    const top = this.y + this.tops[i] - this.scroll;
    const y0 = Math.max(this.y, top), y1 = Math.min(this.y + this.h, top + it.h);
    out.key = it.key;
    out.x = this.x; out.y = y0; out.w = this.w; out.h = y1 - y0;
    out.r = 16;
    out.disabled = !!it.disabled;
    out.onClick = it.onClick;
    return true;
  }

  update(dt) {
    if (Math.abs(this.vel) > 1) {
      this.setScroll(this.scroll + this.vel * dt);
      this.vel *= Math.exp(-dt * 5);
      if (this.scroll <= 0 || this.scroll >= this.maxScroll) this.vel = 0;
    } else this.vel = 0;
  }

  _window() {
    const t = this.scroll - this.base;
    if (t < 0 || t + this.h > this.H) this.dirty = true;
    else this._uv();
  }

  _uv() {
    const t = this.scroll - this.base;
    this.uniforms.uScale.value = this.h / this.H;
    this.uniforms.uOff.value = 1 - (t + this.h) / this.H;
    this.uniforms.uFadeTop.value = this.scroll > 1 ? 1 : 0;
    this.uniforms.uFadeBot.value = this.scroll < this.maxScroll - 1 ? 1 : 0;
    const show = this.total > this.h + 1;
    this.thumb.visible = show;
    if (show) {
      const th = Math.max(60, (this.h * this.h) / this.total);
      const ty = this.y + (this.scroll / this.maxScroll) * (this.h - th);
      this.thumb.scale.set(7 / PPM, th / PPM, 1);
      this.panel.local(this.x + this.w + 14, ty + th / 2, this.thumb.position, 0.001);
    }
  }

  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    const t = this.scroll - this.base;
    if (t < 0 || t + this.h > this.H || this.total <= this.H) {
      this.base = this.total <= this.H ? 0 : clamp(Math.round(this.scroll - (this.H - this.h) / 2), 0, this.total - this.H);
    }
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.H);
    for (let i = 0; i < this.items.length; i++) {
      const top = this.tops[i] - this.base, it = this.items[i];
      if (top + it.h < 0) continue;
      if (top > this.H) break;
      ctx.save();
      it.draw(ctx, 0, top, this.w, it.h, it);
      ctx.restore();
    }
    this.texture.needsUpdate = true;
    this._uv();
  }

  dispose() {
    this.mesh.removeFromParent();
    this.thumb.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
    this.thumb.geometry.dispose();
    this.thumb.material.dispose();
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Pointer visuals and the hover outline
// ---------------------------------------------------------------------------------------------------------------

const HOVER_FRAG = /* glsl */ `
uniform vec2 uSize; uniform vec2 uHalf; uniform float uR; uniform vec3 uColor; uniform float uAlpha; uniform float uPress;
varying vec2 vUv;
float sdBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  vec2 p = (vUv - 0.5) * uSize;
  float d = sdBox(p, uHalf, uR);
  float px = 1.0 / 1024.0;
  float line = 1.0 - smoothstep(1.5 * px, 4.0 * px, abs(d));
  float glow = d > 0.0 ? exp(-d / (9.0 * px)) * 0.38 : 0.0;
  float fill = (1.0 - smoothstep(-px, px, d)) * (0.07 + 0.16 * uPress);
  gl_FragColor = vec4(uColor, (line * 0.95 + glow + fill) * uAlpha);
  ${OUTPUT_GLSL}
}`;
const BEAM_FRAG = /* glsl */ `
uniform vec3 uColor; varying vec2 vUv;
void main() {
  float a = (0.22 + 0.6 * vUv.y) * smoothstep(0.0, 0.06, vUv.y);
  gl_FragColor = vec4(uColor, a);
  ${OUTPUT_GLSL}
}`;

function newHit() {
  return { panel: null, wd: null, key: null, px: 0, py: 0, dist: 0, point: new THREE.Vector3(), x: 0, y: 0, w: 0, h: 0, r: 16, disabled: false, onClick: null };
}

// ---------------------------------------------------------------------------------------------------------------
// Kit
// ---------------------------------------------------------------------------------------------------------------

/** The panel kit: owns the panels, the two pointers and the hover outline. */
export class Kit {
  /** @param {{rig: {hands: object[]}, audio?: {sfx: Function}}} o */
  constructor(o) {
    this.rig = o.rig;
    this.audio = o.audio || null;
    this.group = new THREE.Group();
    this.group.name = 'vrui';
    /** @type {Panel[]} */ this.panels = [];
    this.owner = 1;
    this.capture = null;
    this.hoverHand = -1;
    this._hov = { wd: null, key: null, panel: null };
    this.ptr = [0, 1].map((i) => this._makePointer(i));
    // hover outline
    this.hoverUniforms = {
      uSize: { value: new THREE.Vector2(1, 1) }, uHalf: { value: new THREE.Vector2(0.4, 0.4) }, uR: { value: 0.016 },
      uColor: { value: new THREE.Color(0x4fd6ff) }, uAlpha: { value: 0 }, uPress: { value: 0 },
    };
    this.hover = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.hoverUniforms, vertexShader: LIST_VERT, fragmentShader: HOVER_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.hover.renderOrder = RO_PANEL + 2;
    this.hover.visible = false;
    this._hr = { x: 0, y: 0, w: 0, h: 0, alpha: 0 };
    this._colAmber = new THREE.Color(0xfff1d0);
    this._colCyan = new THREE.Color(0xbfefff);
  }

  _makePointer(i) {
    const geo = new THREE.CylinderGeometry(0.0013, 0.0042, 1, 8, 1, true).translate(0, 0.5, 0);
    const beam = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(HAND_COLORS[i]) } }, vertexShader: LIST_VERT, fragmentShader: BEAM_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    beam.renderOrder = RO_POINTER;
    beam.frustumCulled = false;
    beam.visible = false;
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: HAND_COLORS[i], blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    dot.renderOrder = RO_POINTER;
    dot.visible = false;
    this.group.add(beam, dot);
    return { beam, dot, hit: newHit(), has: false, press: null, vy: 0, lastPy: 0 };
  }

  /** New panel (added to the group). @param {{width: number, height: number, glass?: boolean, name?: string}} o */
  addPanel(o) {
    const p = new Panel(this, o);
    this.panels.push(p);
    this.group.add(p.mesh);
    return p;
  }

  /** Remove and free a panel. */
  removePanel(p) {
    if (!p) return;
    const i = this.panels.indexOf(p);
    if (i >= 0) this.panels.splice(i, 1);
    if (this.hover.parent === p.mesh) { this.group.add(this.hover); this.hover.visible = false; }
    if (this._hov.panel === p) this._hov.wd = this._hov.panel = null;
    if (this.capture && this.capture.panel === p) this.capture = null;
    for (const q of this.ptr) if (q.press && q.press.panel === p) q.press = null;
    p.dispose();
  }

  sfx(name) { if (this.audio && this.audio.sfx) this.audio.sfx(name); }

  /** Intersect a world ray with a panel plane. Returns the distance or −1; fills local px/py into out. */
  _ray(p, origin, dir, out, bounded) {
    _o.copy(origin).applyMatrix4(p.inv);
    _d.copy(dir).transformDirection(p.inv);
    if (_d.z > -1e-4) return -1;
    const t = -_o.z / _d.z;
    if (t <= 0 || t > 10) return -1;
    const x = _o.x + _d.x * t, y = _o.y + _d.y * t;
    if (bounded && (Math.abs(x) > p.mw / 2 || Math.abs(y) > p.mh / 2)) return -1;
    out.px = (x / p.mw + 0.5) * p.w;
    out.py = (0.5 - y / p.mh) * p.h;
    return t;
  }

  _visiblePanel(p) {
    if (!p.mesh.visible) return false;
    for (let o = p.mesh.parent; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  _pickWidget(hit) {
    const p = hit.panel;
    hit.wd = null; hit.key = null; hit.onClick = null; hit.disabled = false;
    for (let i = p.widgets.length - 1; i >= 0; i--) {
      const wd = p.widgets[i];
      if (hit.px < wd.x || hit.py < wd.y || hit.px > wd.x + wd.w || hit.py > wd.y + wd.h) continue;
      if (!interactive(wd)) continue;
      if (wd.pick) {
        if (!wd.pick(hit.px, hit.py, hit)) { if (wd.scroll) { hit.wd = wd; hit.key = '__bg'; hit.disabled = true; } return; }
        hit.wd = wd;
        if (!hit.r) hit.r = wd.r || 18;
      } else {
        hit.wd = wd;
        hit.x = wd.x; hit.y = wd.y; hit.w = wd.w; hit.h = wd.h; hit.r = wd.r || 18;
        hit.disabled = isDisabled(wd);
      }
      if (isDisabled(wd)) hit.disabled = true;
      return;
    }
  }

  /** Per frame: panels, pointers, hover, clicks, drags, scrolling. */
  update(dt) {
    this.group.updateMatrixWorld(true);
    const groupShown = this._visiblePanelGroup();
    for (const p of this.panels) {
      if (!p.mesh.visible) continue;
      p.inv.copy(p.mesh.matrixWorld).invert();
      p.flush();
      for (const l of p.lists) l.update(dt);
    }
    const hands = (this.rig && this.rig.hands) || [];
    for (let i = 0; i < 2; i++) {
      const q = this.ptr[i], hand = hands[i];
      q.has = false;
      if (!hand || !hand.connected || !groupShown) {
        if (this.capture && this.capture.hand === i) this.capture = null;
        q.press = null;
        continue;
      }
      _a.copy(FWD).applyQuaternion(hand.aimQuaternion);
      const origin = hand.aimPosition;
      const hit = q.hit;
      if (this.capture && this.capture.hand === i) {
        const t = this._ray(this.capture.panel, origin, _a, hit, false);
        if (t > 0) {
          q.has = true;
          hit.panel = this.capture.panel; hit.dist = t;
          hit.point.copy(origin).addScaledVector(_a, t);
          this.capture.wd.drag(hit.px, hit.py, 'move', hand);
          hit.wd = this.capture.wd; hit.key = null;
          hit.x = hit.wd.x; hit.y = hit.wd.y; hit.w = hit.wd.w; hit.h = hit.wd.h; hit.r = hit.wd.r || 18; hit.disabled = false;
        }
      } else {
        let best = Infinity, bp = null, bx = 0, by = 0;
        for (const p of this.panels) {
          if (!this._visiblePanel(p)) continue;
          const t = this._ray(p, origin, _a, hit, true);
          if (t > 0 && t < best) { best = t; bp = p; bx = hit.px; by = hit.py; }
        }
        if (bp) {
          q.has = true;
          hit.panel = bp; hit.dist = best; hit.px = bx; hit.py = by;
          hit.point.copy(origin).addScaledVector(_a, best);
          hit.r = 0;
          this._pickWidget(hit);
        }
      }
      if (hand.triggerDown) this._down(i, hand);
      if (q.press && q.press.list && hand.triggerHeld && q.has && hit.panel === q.press.panel) {
        const dy = hit.py - q.press.py0;
        if (!q.press.dragging && Math.abs(dy) > 18) q.press.dragging = true;
        if (q.press.dragging) {
          const l = q.press.list;
          const before = l.scroll;
          l.setScroll(q.press.scroll0 - dy);
          q.vy = dt > 0 ? 0.7 * q.vy + 0.3 * ((l.scroll - before) / dt) : q.vy;
        }
      }
      if (hand.triggerUp) this._up(i, hand);
      // thumbstick scrolling of whatever this hand points at
      const sy = hand.stick ? hand.stick.y : 0;
      if (q.has && hit.wd && hit.wd.scroll && Math.abs(sy) > 0.15) hit.wd.scroll(-sy * 1500 * dt);
    }
    // hover owner: the last hand that pressed, else the other one if it points at something
    let h = -1;
    if (this.ptr[this.owner].has) h = this.owner;
    else if (this.ptr[1 - this.owner].has) h = 1 - this.owner;
    this.hoverHand = h;
    this._updateHover(h, hands, dt);
    this._updateBeams(hands);
  }

  _visiblePanelGroup() {
    for (let o = this.group; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  _down(i, hand) {
    this.owner = i;
    const q = this.ptr[i], hit = q.hit;
    q.press = null;
    if (!q.has || !hit.wd) return;
    const wd = hit.wd;
    if (wd.list) {
      wd.list.vel = 0;
      q.vy = 0;
      q.press = { panel: hit.panel, wd, key: hit.key, list: wd.list, py0: hit.py, scroll0: wd.list.scroll, dragging: false };
      return;
    }
    if (hit.disabled) return;
    q.press = { panel: hit.panel, wd, key: hit.key, list: null, py0: hit.py, scroll0: 0, dragging: false };
    if (wd.drag) {
      this.capture = { hand: i, wd, panel: hit.panel };
      wd.drag(hit.px, hit.py, 'start', hand);
      hand.pulse && hand.pulse(0.3, 12);
    }
  }

  _up(i, hand) {
    const q = this.ptr[i], hit = q.hit, pr = q.press;
    q.press = null;
    if (this.capture && this.capture.hand === i) {
      this.capture.wd.drag(hit.px, hit.py, 'end', hand);
      this.capture = null;
      this.sfx('ui_toggle');
      return;
    }
    if (!pr) return;
    if (pr.dragging) { pr.list.vel = clamp(q.vy, -4000, 4000); return; }
    if (!q.has || hit.wd !== pr.wd || hit.key !== pr.key || hit.disabled || hit.key === '__bg') return;
    const fn = hit.onClick || pr.wd.onClick;
    if (!fn) return;
    this.sfx(pr.wd.sound || 'ui_click');
    hand.pulse && hand.pulse(0.5, 20);
    fn(hit.key, hit);
  }

  _updateHover(h, hands, dt) {
    const hv = this._hov;
    const hit = h >= 0 ? this.ptr[h].hit : null;
    const valid = hit && hit.wd && !hit.disabled && hit.key !== '__bg';
    const wd = valid ? hit.wd : null, key = valid ? hit.key : null;
    if (wd !== hv.wd || key !== hv.key) {
      const jump = !hv.wd || hv.panel !== (hit && hit.panel);
      hv.wd = wd; hv.key = key; hv.panel = wd ? hit.panel : null;
      if (wd) {
        if (!(this.capture)) { this.sfx('ui_hover'); const hand = hands[h]; hand && hand.pulse && hand.pulse(0.2, 10); }
        if (this.hover.parent !== hit.panel.mesh) hit.panel.mesh.add(this.hover);
        if (jump) Object.assign(this._hr, { x: hit.x, y: hit.y, w: hit.w, h: hit.h });
        this.hoverUniforms.uColor.value.copy(wd.accent === 'amber' ? this._colAmber : this._colCyan);
      }
    }
    const r = this._hr;
    const target = wd ? 1 : 0;
    r.alpha += (target - r.alpha) * Math.min(1, dt * 18);
    if (wd) {
      const k = Math.min(1, dt * 22);
      r.x += (hit.x - r.x) * k; r.y += (hit.y - r.y) * k; r.w += (hit.w - r.w) * k; r.h += (hit.h - r.h) * k;
      this.hoverUniforms.uR.value = (hit.r || 18) / PPM;
      const pressed = this.ptr[h].press && this.ptr[h].press.wd === wd && this.ptr[h].press.key === key && hands[h] && hands[h].triggerHeld;
      this.hoverUniforms.uPress.value = pressed || (this.capture && this.capture.wd === wd) ? 1 : 0;
    }
    this.hover.visible = r.alpha > 0.02 && !!this.hover.parent && this.hover.parent !== this.group;
    if (this.hover.visible) {
      const p = this.hover.parent.userData.panel || this.panels.find((q) => q.mesh === this.hover.parent);
      const m = 24;
      if (p) p.local(r.x + r.w / 2, r.y + r.h / 2, this.hover.position, 0.003);
      this.hover.scale.set((r.w + 2 * m) / PPM, (r.h + 2 * m) / PPM, 1);
      this.hoverUniforms.uSize.value.set((r.w + 2 * m) / PPM, (r.h + 2 * m) / PPM);
      this.hoverUniforms.uHalf.value.set(r.w / 2 / PPM, r.h / 2 / PPM);
      this.hoverUniforms.uAlpha.value = r.alpha;
    }
  }

  _updateBeams(hands) {
    _m.copy(this.group.matrixWorld).invert();
    for (let i = 0; i < 2; i++) {
      const q = this.ptr[i], hand = hands[i];
      if (!q.has || !hand) { q.beam.visible = q.dot.visible = false; continue; }
      _a.copy(hand.aimPosition).applyMatrix4(_m);
      _b.copy(q.hit.point).applyMatrix4(_m);
      _o.subVectors(_b, _a);
      const len = _o.length();
      if (len < 1e-3) { q.beam.visible = q.dot.visible = false; continue; }
      _o.multiplyScalar(1 / len);
      q.beam.position.copy(_a);
      q.beam.quaternion.setFromUnitVectors(UP, _o);
      q.beam.scale.set(1, len - 0.01, 1);
      q.beam.visible = true;
      q.dot.position.copy(_b).addScaledVector(_o, -0.008);
      const s = i === this.hoverHand ? 0.05 : 0.035;
      q.dot.scale.set(s, s, 1);
      q.dot.visible = true;
    }
  }

  /** Release any press / drag (e.g. when the menu is hidden). */
  reset() {
    this.capture = null;
    for (const q of this.ptr) { q.press = null; q.has = false; q.beam.visible = q.dot.visible = false; }
    this._hov.wd = this._hov.panel = null;
    this._hr.alpha = 0;
    this.hover.visible = false;
  }

  /** World centre of a widget (id, or 'id#key' for a sub-item) on a visible panel — for tests and dev pages. */
  locate(ref) {
    const [id, key] = String(ref).split('#');
    for (const p of this.panels) {
      if (!this._visiblePanel(p)) continue;
      p.flush();
      const wd = p.widget(id);
      if (!wd) continue;
      let r = wd;
      if (key !== undefined && wd.rectOf) r = wd.rectOf(key) || wd;
      if (wd.list) wd.list.flush();
      p.mesh.updateMatrixWorld(true);
      return p.local(r.x + r.w / 2, r.y + r.h / 2, new THREE.Vector3(), 0).applyMatrix4(p.mesh.matrixWorld);
    }
    return null;
  }

  dispose() {
    for (const p of [...this.panels]) this.removePanel(p);
    this.hover.removeFromParent();
    this.hover.geometry.dispose();
    this.hover.material.dispose();
    for (const q of this.ptr) {
      q.beam.geometry.dispose(); q.beam.material.dispose(); q.dot.material.dispose();
      q.beam.removeFromParent(); q.dot.removeFromParent();
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Widget factories
// ---------------------------------------------------------------------------------------------------------------

/**
 * A button. style: 'primary' (amber, the main action) | 'secondary' (cyan line) | 'quiet'.
 * @param {{id: string, x: number, y: number, w: number, h: number, label: string, en?: string, icon?: string,
 *   style?: string, size?: number, onClick: Function, sound?: string, disabled?: boolean | (() => boolean), sub?: string}} o
 */
export function button(o) {
  return { r: 24, accent: o.style === 'primary' ? 'amber' : 'cyan', ...o, draw: drawButton };
}

function drawButton(ctx, b) {
  const { x, y, w, h } = b;
  const dis = isDisabled(b);
  const primary = b.style === 'primary';
  ctx.globalAlpha = dis ? 0.4 : 1;
  if (primary) {
    rr(ctx, x, y, w, h, b.r);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#ffd08a');
    g.addColorStop(0.45, THEME.amber);
    g.addColorStop(1, THEME.amberDeep);
    ctx.shadowColor = withAlpha(THEME.amber, 0.55);
    ctx.shadowBlur = 18;
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    rr(ctx, x + 3, y + 3, w - 6, h - 6, b.r - 3);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,245,220,0.7)';
    ctx.stroke();
  } else if (b.style === 'quiet') {
    card(ctx, x, y, w, h, { r: b.r });
  } else {
    card(ctx, x, y, w, h, { r: b.r, fill: 'rgba(79,214,255,0.09)', stroke: withAlpha(THEME.cyan, 0.55), lw: 2.5 });
  }
  const col = primary ? THEME.ink : THEME.text;
  const enCol = primary ? 'rgba(40,22,4,0.78)' : THEME.dim;
  const size = b.size || Math.round(Math.min(48, h * 0.34));
  const enSize = b.enSize || 24;
  const lw = textWidth(ctx, b.label, { size, weight: 700 });
  const subText = b.sub || b.en;
  const ew = subText ? textWidth(ctx, subText, { size: enSize, weight: 600, ls: b.sub ? 0 : 2.5 }) : 0;
  const isz = b.icon ? Math.round(size * 0.95) : 0;
  const gap = b.icon ? Math.round(size * 0.45) : 0;
  const bw = isz + gap + Math.max(lw, ew);
  const left = x + (w - Math.min(bw, w - 40)) / 2;
  const blockH = size + (subText ? 10 + enSize : 0);
  const top = y + (h - blockH) / 2;
  if (b.icon) drawIcon(ctx, b.icon, left + isz / 2, y + h / 2, isz, col);
  const tx = left + isz + gap;
  const maxW = x + w - 20 - tx;
  drawText(ctx, b.label, tx, top + size * 0.86, { size, weight: 700, color: col, maxW });
  if (subText) drawText(ctx, subText, tx, top + size + 10 + enSize * 0.86, { size: enSize, weight: 600, color: enCol, ls: b.sub ? 0 : 2.5, maxW });
  ctx.globalAlpha = 1;
}

/**
 * An on / off switch row with a label, an English label and a one-line description.
 * @param {{id: string, x: number, y: number, w: number, h: number, label: string, en?: string, desc?: string,
 *   get: () => boolean, set: (v: boolean) => void}} o
 */
export function toggle(o) {
  const wd = {
    r: 20, sound: 'ui_toggle', ...o,
    draw: drawToggle,
    onClick: () => { o.set(!o.get()); wd.panel.refresh(wd); },
  };
  return wd;
}

function drawToggle(ctx, t) {
  const { x, y, w, h } = t;
  const on = !!t.get();
  card(ctx, x, y, w, h, { r: t.r });
  const ly = t.desc ? y + 50 : y + h / 2 + 12;
  drawLabel(ctx, t.label, t.en, x + 28, ly, { size: 34, enSize: 24 });
  if (t.desc) drawText(ctx, t.desc, x + 28, y + 94, { size: 28, color: THEME.dim, maxW: w - 220 });
  const sw = 108, sh = 56, sx = x + w - 28 - sw, sy = y + (h - sh) / 2;
  rr(ctx, sx, sy, sw, sh, sh / 2);
  ctx.fillStyle = on ? THEME.amber : THEME.well;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = on ? THEME.amberHot : THEME.cardLine;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(on ? sx + sw - sh / 2 : sx + sh / 2, sy + sh / 2, sh / 2 - 7, 0, Math.PI * 2);
  ctx.fillStyle = on ? '#fffaf0' : '#8d99b0';
  ctx.fill();
  drawText(ctx, on ? 'ON' : 'OFF', sx - 16, sy + sh / 2 + 9, { size: 24, weight: 700, color: on ? THEME.amber : THEME.faint, align: 'right', ls: 2 });
}

/**
 * A segmented control / tab bar: one widget, one hover target per item.
 * @param {{id: string, x: number, y: number, w: number, h: number, items: {id: string, label: string, en?: string}[],
 *   get: () => string, set: (id: string) => void, gap?: number, style?: 'seg'|'tab', size?: number,
 *   drawItem?: (ctx, item, rect, selected) => void, disabled?: boolean | (() => boolean)}} o
 */
export function segmented(o) {
  const gap = o.gap === undefined ? 12 : o.gap;
  const n = o.items.length;
  const iw = (o.w - gap * (n - 1)) / n;
  const rectAt = (i) => ({ x: o.x + i * (iw + gap), y: o.y, w: iw, h: o.h });
  const wd = {
    r: 18, sound: 'ui_click', ...o,
    draw: (ctx) => {
      const dis = isDisabled(wd);
      ctx.globalAlpha = dis ? 0.4 : 1;
      o.items.forEach((it, i) => {
        const rc = rectAt(i), sel = o.get() === it.id;
        if (o.drawItem) { ctx.save(); o.drawItem(ctx, it, rc, sel); ctx.restore(); return; }
        if (o.style === 'tab') drawTab(ctx, it, rc, sel, o.size);
        else drawSeg(ctx, it, rc, sel, o.size);
      });
      ctx.globalAlpha = 1;
    },
    pick: (px, py, out) => {
      const i = Math.floor((px - o.x) / (iw + gap));
      if (i < 0 || i >= n || px > o.x + i * (iw + gap) + iw) return false;
      const rc = rectAt(i);
      out.key = o.items[i].id;
      out.x = rc.x; out.y = rc.y; out.w = rc.w; out.h = rc.h; out.r = wd.r;
      out.disabled = isDisabled(wd) || !!o.items[i].disabled;
      out.onClick = null;
      return true;
    },
    rectOf: (key) => { const i = o.items.findIndex((it) => it.id === key); return i < 0 ? null : rectAt(i); },
    onClick: (key) => { if (o.get() !== key) { o.set(key); wd.panel.refresh(wd); } },
  };
  return wd;
}

function drawSeg(ctx, it, rc, sel, size = 34) {
  card(ctx, rc.x, rc.y, rc.w, rc.h, { r: 18, selected: sel, color: THEME.cyan });
  const cx = rc.x + rc.w / 2;
  if (it.en) {
    drawText(ctx, it.label, cx, rc.y + rc.h / 2 - 2, { size, weight: 700, align: 'center', color: sel ? THEME.text : THEME.dim, maxW: rc.w - 16 });
    drawText(ctx, it.en, cx, rc.y + rc.h / 2 + 30, { size: 24, weight: 600, align: 'center', color: sel ? THEME.cyanHot : THEME.faint, ls: 2, maxW: rc.w - 16 });
  } else {
    drawText(ctx, it.label, cx, rc.y + rc.h / 2 + size * 0.36, { size, weight: 700, align: 'center', color: sel ? THEME.text : THEME.dim, maxW: rc.w - 16 });
  }
}

function drawTab(ctx, it, rc, sel, size = 34) {
  if (sel) {
    rr(ctx, rc.x, rc.y, rc.w, rc.h, 18);
    ctx.fillStyle = 'rgba(255,179,71,0.12)';
    ctx.fill();
    ctx.fillStyle = THEME.amber;
    rr(ctx, rc.x + 24, rc.y + rc.h - 7, rc.w - 48, 6, 3);
    ctx.fill();
  }
  const cx = rc.x + rc.w / 2;
  drawText(ctx, it.label, cx, rc.y + rc.h / 2 - 2, { size, weight: 700, align: 'center', color: sel ? THEME.amberHot : THEME.dim, maxW: rc.w - 12 });
  if (it.en) drawText(ctx, it.en, cx, rc.y + rc.h / 2 + 30, { size: 24, weight: 600, align: 'center', color: sel ? THEME.amber : THEME.faint, ls: 2, maxW: rc.w - 12 });
}

/**
 * A grid of cards, one hover target per card.
 * @param {{id: string, x: number, y: number, w: number, items: any[], cols: number, rowH: number, gap?: number,
 *   drawItem: (ctx, item, rect, selected) => void, isSelected?: (item) => boolean, onPick: (item) => void,
 *   keyOf?: (item) => string, accent?: string}} o
 */
export function cardGrid(o) {
  const gap = o.gap === undefined ? 14 : o.gap;
  const rows = Math.ceil(o.items.length / o.cols);
  const cw = (o.w - gap * (o.cols - 1)) / o.cols;
  const keyOf = o.keyOf || ((it) => it.id);
  const rectAt = (i) => ({ x: o.x + (i % o.cols) * (cw + gap), y: o.y + Math.floor(i / o.cols) * (o.rowH + gap), w: cw, h: o.rowH });
  const wd = {
    r: 18, sound: 'ui_click', ...o, h: rows * o.rowH + Math.max(0, rows - 1) * gap,
    draw: (ctx) => {
      o.items.forEach((it, i) => { ctx.save(); o.drawItem(ctx, it, rectAt(i), o.isSelected ? o.isSelected(it) : false); ctx.restore(); });
    },
    pick: (px, py, out) => {
      const c = Math.floor((px - o.x) / (cw + gap)), r = Math.floor((py - o.y) / (o.rowH + gap));
      const i = r * o.cols + c;
      if (c < 0 || c >= o.cols || r < 0 || i >= o.items.length) return false;
      const rc = rectAt(i);
      if (px > rc.x + rc.w || py > rc.y + rc.h) return false;
      out.key = keyOf(o.items[i]);
      out.x = rc.x; out.y = rc.y; out.w = rc.w; out.h = rc.h; out.r = wd.r;
      out.disabled = !!o.items[i].disabled;
      out.onClick = null;
      return true;
    },
    rectOf: (key) => { const i = o.items.findIndex((it) => keyOf(it) === key); return i < 0 ? null : rectAt(i); },
    onClick: (key) => {
      const it = o.items.find((q) => keyOf(q) === key);
      if (it) { o.onPick(it); wd.panel.refresh(wd); }
    },
  };
  return wd;
}

/**
 * A slider row: label + value on top, optional description, a track with a knob. Drag with the ray while the
 * trigger is held (the value follows even when the ray leaves the row).
 * @param {{id: string, x: number, y: number, w: number, h: number, label: string, en?: string, desc?: string,
 *   min: number, max: number, step: number, get: () => number, set: (v: number) => void, fmt?: (v: number) => string,
 *   mark?: number, disabled?: boolean | (() => boolean)}} o
 */
export function slider(o) {
  const x0 = o.x + 40, x1 = o.x + o.w - 40;
  const wd = {
    r: 20, accent: 'amber', ...o,
    draw: drawSlider,
    drag: (px, py, phase, hand) => {
      if (isDisabled(wd)) return;
      const k = clamp((px - x0) / (x1 - x0), 0, 1);
      let v = o.min + k * (o.max - o.min);
      v = Math.round(v / o.step) * o.step;
      v = clamp(Number(v.toFixed(6)), o.min, o.max);
      if (Math.abs(v - o.get()) > 1e-9) {
        o.set(v);
        wd.panel.refresh(wd);
        if (hand && hand.pulse && phase === 'move') hand.pulse(0.12, 6);
      }
    },
    _x0: x0, _x1: x1,
  };
  return wd;
}

function drawSlider(ctx, s) {
  const { x, y, w, h } = s;
  const dis = isDisabled(s);
  card(ctx, x, y, w, h, { r: s.r });
  ctx.globalAlpha = dis ? 0.42 : 1;
  const v = s.get();
  drawLabel(ctx, s.label, s.en, x + 28, y + 52, { size: 32, enSize: 24 });
  drawText(ctx, s.fmt ? s.fmt(v) : String(v), x + w - 28, y + 52, { size: 36, weight: 700, color: THEME.amber, align: 'right' });
  if (s.desc) drawText(ctx, s.desc, x + 28, y + 94, { size: 28, color: THEME.dim, maxW: w - 56 });
  const ty = y + h - 40, x0 = s._x0, x1 = s._x1;
  const k = clamp((v - s.min) / (s.max - s.min), 0, 1);
  rr(ctx, x0, ty - 7, x1 - x0, 14, 7);
  ctx.fillStyle = THEME.well;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = THEME.cardLine;
  ctx.stroke();
  const from = s.mark !== undefined ? clamp((s.mark - s.min) / (s.max - s.min), 0, 1) : 0;
  const a = x0 + (x1 - x0) * Math.min(from, k), b = x0 + (x1 - x0) * Math.max(from, k);
  rr(ctx, a, ty - 7, Math.max(0, b - a), 14, 7);
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, THEME.amberDeep);
  g.addColorStop(1, THEME.amber);
  ctx.fillStyle = g;
  ctx.fill();
  if (s.mark !== undefined) {
    const mx = x0 + (x1 - x0) * from;
    ctx.fillStyle = THEME.dim;
    ctx.fillRect(mx - 1.5, ty - 18, 3, 36);
  }
  const kx = x0 + (x1 - x0) * k;
  ctx.beginPath();
  ctx.arc(kx, ty, 20, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6e6';
  ctx.shadowColor = withAlpha(THEME.amber, 0.8);
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 4;
  ctx.strokeStyle = THEME.amber;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * A progress bar (not interactive). get() → { p: 0..1, label?: string }.
 * @param {{id: string, x: number, y: number, w: number, h: number, get: () => {p: number, label?: string}}} o
 */
export function progressBar(o) {
  return { ...o, draw: drawProgress };
}

function drawProgress(ctx, b) {
  const { x, y, w } = b;
  const { p, label } = b.get();
  const k = clamp(Number(p) || 0, 0, 1);
  const bh = 22, by = y + 8;
  rr(ctx, x, by, w, bh, bh / 2);
  ctx.fillStyle = THEME.well;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = THEME.cardLine;
  ctx.stroke();
  if (k > 0) {
    rr(ctx, x, by, Math.max(bh, w * k), bh, bh / 2);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, THEME.cyan);
    g.addColorStop(1, THEME.amber);
    ctx.fillStyle = g;
    ctx.shadowColor = withAlpha(THEME.amber, 0.6);
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
  }
  drawText(ctx, label || '', x, by + bh + 50, { size: 30, color: THEME.dim, maxW: w - 140 });
  drawText(ctx, `${Math.round(k * 100)}%`, x + w, by + bh + 50, { size: 34, weight: 700, color: THEME.amber, align: 'right' });
}

/** A paragraph widget-less helper: draws wrapped text (re-export for builders). */
export { drawText, drawLabel, drawParagraph, drawIcon };
