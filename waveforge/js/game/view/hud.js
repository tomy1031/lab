// js/game/view/hud.js — the numbers and words the player reads while playing: combo + multiplier (left of the
// corridor), score + live rank / percent (right), energy bar and song progress (low centre), judgement popups at
// the hit points, a title banner and a count-in. Canvases are redrawn only when their content changes.
// 6 draw calls. Browser only.
import * as THREE from 'three';
import { DEFAULT_EYE_HEIGHT, FONT_STACK, HAZARD_COLOR, PALETTES } from '../../core/constants.js';
import { disposeObject, OUTPUT_GLSL } from '../../gfx/common.js';

const RO_PANEL = 6;      // after world (0) and track (5), before notes (10): notes always draw over the HUD panels
const RO_POPUP = 40;
const REDRAW_MIN = 1 / 15; // seconds between redraws of a rolling number
const WORDS = ['PERFECT', 'GREAT', 'GOOD', 'BAD', 'MISS'];
const POP_LIFE = 0.45;
/** Judgement words are placed at least this far (m) in front of the player. */
const POP_MIN_DIST = 1.2;
const POP_POOL = 24;
const POP_H = 0.1;      // popup quad height (m): ≈ 7–8 cm tall letters

export const hex = (n, a = 1) => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
export const font = (px, weight = 700) => `${weight} ${px}px ${FONT_STACK}`;

/** Thousands separators: 1234567 → "1,234,567". */
function fmtInt(n) { return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

/** Draw a string with fixed-width digits (tabular numerals) so numbers do not jitter as they change. */
function drawTabular(ctx, str, x, y, align = 'left') {
  const dw = ctx.measureText('0').width;
  const widths = [...str].map((ch) => (ch >= '0' && ch <= '9' ? dw : ctx.measureText(ch).width));
  const total = widths.reduce((a, b) => a + b, 0);
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  const prev = ctx.textAlign;
  ctx.textAlign = 'center';
  [...str].forEach((ch, i) => { ctx.fillText(ch, cx + widths[i] / 2, y); cx += widths[i]; });
  ctx.textAlign = prev;
  return total;
}

/** Shorten text with "…" so it fits maxW at the current font. */
function ellipsize(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  const chars = [...text];
  let lo = 0, hi = chars.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(chars.slice(0, mid).join('') + '…').width <= maxW) lo = mid; else hi = mid - 1;
  }
  return chars.slice(0, lo).join('').trimEnd() + '…';
}

function spaced(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`; }

/** A plane with a canvas texture, facing the player. */
export class CanvasPanel {
  constructor(w, h, widthM, renderOrder = RO_PANEL) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w; this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, widthM * h / w), this.mat);
    this.mesh.renderOrder = renderOrder;
    this.w = w; this.h = h;
    this.lastDraw = -1;
  }
  draw(fn) {
    const { ctx, w, h } = this;
    ctx.save(); ctx.clearRect(0, 0, w, h); fn(ctx, w, h); ctx.restore();
    this.tex.needsUpdate = true;
  }
  place(x, y, z, lookY) { this.mesh.position.set(x, y, z); this.mesh.lookAt(0, lookY, 0); }
}

/** Dark glass panel with a thin luminous edge; `edge` is the corridor side ('left' | 'right'). */
function glass(ctx, w, h, edge, accent) {
  const r = 26, m = 6;
  ctx.beginPath();
  ctx.roundRect(m, m, w - 2 * m, h - 2 * m, r);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(14,17,26,0.62)');
  g.addColorStop(1, 'rgba(6,8,13,0.72)');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(220,230,255,0.16)'; ctx.stroke();
  // luminous inner edge on the corridor side
  const x = edge === 'right' ? w - m - 1 : m + 1;
  const eg = ctx.createLinearGradient(0, m, 0, h - m);
  eg.addColorStop(0, hex(accent, 0)); eg.addColorStop(0.5, hex(accent, 0.9)); eg.addColorStop(1, hex(accent, 0));
  ctx.fillStyle = eg; ctx.fillRect(x - 2, m + r, 4, h - 2 * m - 2 * r);
}

const BAR_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BAR_FS = /* glsl */ `
uniform float uEnergy; uniform float uProgress; uniform float uTime; uniform float uOpacity;
uniform vec3 uAccent; uniform vec3 uMid; uniform vec3 uLow;
uniform vec2 uSize;
varying vec2 vUv;
float capsule(vec2 p, float halfLen, float r) { return length(vec2(max(abs(p.x) - halfLen, 0.0), p.y)) - r; }
void main() {
  vec2 p = (vUv - vec2(0.5, 0.0)) * uSize;          // metres; x centred, y from the bottom
  float aa = fwidth(p.y) * 1.2 + 1e-5;
  float L = uSize.x * 0.5 - 0.04;
  vec4 col = vec4(0.0);
  // energy: a capsule track, filled from the centre outwards
  vec2 q = p - vec2(0.0, 0.15);
  float dTrack = capsule(q, L, 0.045);
  float inTrack = 1.0 - smoothstep(0.0, aa, dTrack);
  col = vec4(vec3(0.015, 0.018, 0.026), 0.78 * inTrack);
  float edge = 1.0 - smoothstep(0.0, aa * 1.5, abs(dTrack) - 0.0015);
  col.rgb += vec3(0.35, 0.38, 0.45) * edge * 0.6; col.a = max(col.a, edge * 0.55);
  float e = clamp(uEnergy, 0.0, 1.0);
  float dFill = capsule(q, max(e * L - 0.03, 0.0), 0.03);
  float fill = (1.0 - smoothstep(0.0, aa, dFill)) * step(0.001, e);
  vec3 fc = mix(uLow, uMid, smoothstep(0.2, 0.32, e));
  fc = mix(fc, uAccent, smoothstep(0.45, 0.65, e));
  float low = 1.0 - step(0.25, e);
  float pulse = 0.5 + 0.5 * sin(uTime * 7.0);
  fc *= 1.0 + low * 0.9 * pulse;
  fc *= 0.62 + 0.3 * smoothstep(0.03, -0.01, abs(q.y));     // a brighter core line
  // tick gaps at 25 / 50 / 75 %
  float t = abs(abs(q.x) / L * 4.0 - floor(abs(q.x) / L * 4.0 + 0.5));
  fill *= mix(1.0, 0.55, (1.0 - smoothstep(0.0, fwidth(q.x / L * 4.0) * 1.5, t)) * step(0.1, abs(q.x) / L));
  col.rgb = mix(col.rgb, fc, fill); col.a = max(col.a, fill);
  // low-energy halo
  float halo = exp(-max(dTrack, 0.0) * 60.0) * (1.0 - inTrack) * low * (0.35 + 0.35 * pulse);
  col.rgb = mix(col.rgb, uLow, halo / max(col.a + halo, 1e-4)); col.a = max(col.a, halo);
  // song progress: a hairline under the bar with a small bright head
  vec2 r2 = p - vec2(0.0, 0.045);
  float dLine = capsule(r2, L, 0.006);
  float inLine = 1.0 - smoothstep(0.0, aa, dLine);
  float px = -L + 2.0 * L * clamp(uProgress, 0.0, 1.0);
  float done = step(r2.x, px);
  vec3 lc = mix(vec3(0.6, 0.65, 0.75) * 0.5, uAccent, done);
  float la = inLine * mix(0.35, 0.85, done);
  float head = exp(-dot(r2 - vec2(px, 0.0), r2 - vec2(px, 0.0)) * 3000.0);
  lc += uAccent * head; la = max(la, head);
  col.rgb = mix(col.rgb, lc, la); col.a = max(col.a, la);
  gl_FragColor = vec4(col.rgb, col.a * uOpacity);
  ${OUTPUT_GLSL}
}`;

const POP_VS = /* glsl */ `
attribute vec3 iPos; attribute vec4 iData; attribute vec3 iColor;  // iData: row (from the bottom), alpha, scale
uniform vec2 uSize; uniform float uRows;
varying vec2 vUv; varying float vA; varying vec3 vC;
void main() {
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  mv.xy += position.xy * uSize * iData.z;          // billboard in view space (correct per eye)
  gl_Position = projectionMatrix * mv;
  vUv = vec2(uv.x, (uv.y + iData.x) / uRows);
  vA = iData.y; vC = iColor;
}`;
const POP_FS = /* glsl */ `
uniform sampler2D uMap; uniform float uOpacity;
varying vec2 vUv; varying float vA; varying vec3 vC;
void main() {
  if (vA <= 0.001) discard;
  vec4 t = texture2D(uMap, vUv);
  gl_FragColor = vec4(t.rgb * vC, t.a * vA * uOpacity);
  ${OUTPUT_GLSL}
}`;

/**
 * The in-game HUD. `group` is added to the stage by main.js.
 * Call `bind(session)` for a run, `update(dt, { songTime, duration, score })` every frame.
 */
export class Hud {
  /** @param {{ palette?: {left:number,right:number,accent:number}, eyeHeight?: number }} opts */
  constructor(opts = {}) {
    this.group = new THREE.Group();
    this.group.name = 'hud';
    this._eye = opts.eyeHeight || DEFAULT_EYE_HEIGHT;
    this._pal = { ...(opts.palette || PALETTES.ember) };
    this._unsubs = [];
    this._clock = 0;
    this.mute = false;
    this._dim = 1; this._dimTarget = 1;
    this._flare = 0; this._drop = 0; this._flareDrawn = false;
    this._c = { combo: 0, mult: 1, prog: 0 };
    this._s = { shown: 0, drawn: -1, rank: '', pct: -1, last: -1 };
    this._tmp = new THREE.Vector3();
    const eye = this._eye;

    // left: combo + multiplier
    this._combo = new CanvasPanel(640, 440, 1.9);
    this._combo.place(-3.4, eye - 0.15, -6.6, eye);
    this._comboBase = this._combo.mesh.position.clone();
    // right: score, rank, percent
    this._score = new CanvasPanel(640, 440, 1.9);
    this._score.place(3.4, eye - 0.15, -6.6, eye);
    this.group.add(this._combo.mesh, this._score.mesh);

    // low centre: energy bar + song progress (a gently curved strip under the corridor)
    const W = 1.7, H = 0.24, R = 6.2;
    const geo = new THREE.PlaneGeometry(W, H, 24, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) / R;
      p.setXYZ(i, Math.sin(a) * R, p.getY(i) + 0.3, -Math.cos(a) * R);
    }
    this._barU = {
      uEnergy: { value: 0.5 }, uProgress: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 1 },
      uAccent: { value: new THREE.Color() }, uMid: { value: new THREE.Color(0xffb347) }, uLow: { value: new THREE.Color(HAZARD_COLOR) },
      uSize: { value: new THREE.Vector2(W, H) },
    };
    this._bar = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this._barU, vertexShader: BAR_VS, fragmentShader: BAR_FS, transparent: true, depthWrite: false,
    }));
    this._bar.renderOrder = RO_PANEL;
    this._bar.frustumCulled = false;
    this.group.add(this._bar);

    // banner and count-in
    this._banner = new CanvasPanel(1280, 320, 3.6, RO_POPUP);
    this._banner.place(0, eye + 0.1, -5.2, eye);
    this._banner.mesh.visible = false;
    this._bn = { a: 0, t: 0, hold: 0, on: false };
    this._count = new CanvasPanel(256, 256, 1.0, RO_POPUP);
    this._count.place(0, eye - 0.05, -6, eye);
    this._count.mesh.visible = false;
    this._cn = { n: null, t: 0, a: 0 };
    this._banner.mat.depthTest = this._count.mat.depthTest = false;   // cards are always readable
    this.group.add(this._banner.mesh, this._count.mesh);

    this._buildPopups();
    this.setPalette(this._pal);
  }

  // ---------------------------------------------------------------------------------------------------------
  _buildPopups() {
    const cw = 256, ch = 64;
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch * WORDS.length;
    const g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = font(42, 800);
    spaced(g, 3);
    WORDS.forEach((w, i) => {
      const y = ch * i + ch / 2 + 2;
      g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 9;
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText(w, cw / 2, y);
      g.shadowBlur = 0;
      g.fillStyle = '#fff'; g.fillText(w, cw / 2, y);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const plane = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = plane.index;
    geo.setAttribute('position', plane.attributes.position);
    geo.setAttribute('uv', plane.attributes.uv);
    this._pPos = new THREE.InstancedBufferAttribute(new Float32Array(POP_POOL * 3), 3);
    this._pData = new THREE.InstancedBufferAttribute(new Float32Array(POP_POOL * 4), 4);
    this._pCol = new THREE.InstancedBufferAttribute(new Float32Array(POP_POOL * 3), 3);
    for (const a of [this._pPos, this._pData, this._pCol]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this._pPos); geo.setAttribute('iData', this._pData); geo.setAttribute('iColor', this._pCol);
    geo.instanceCount = POP_POOL;
    this._popU = { uMap: { value: tex }, uOpacity: { value: 1 }, uSize: { value: new THREE.Vector2(POP_H * cw / ch, POP_H) }, uRows: { value: WORDS.length } };
    this._popups = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this._popU, vertexShader: POP_VS, fragmentShader: POP_FS, transparent: true, depthWrite: false, depthTest: false,
    }));
    this._popups.renderOrder = RO_POPUP;
    this._popups.frustumCulled = false;
    this.group.add(this._popups);
    this._pop = Array.from({ length: POP_POOL }, () => ({ on: false, age: 0, x: 0, y: 0, z: 0, ox: 0, row: 0, big: 1, color: new THREE.Color() }));
    this._popActive = false;
  }

  _spawnPopup(word, point, color) {
    let best = this._pop[0];
    for (const p of this._pop) { if (!p.on) { best = p; break; } if (p.age > best.age) best = p; }
    best.on = true; best.age = 0;
    best.ox = point.x < 0 ? -1 : 1;
    // never closer than POP_MIN_DIST to the eyes: a word in the player's face is huge and hard to read
    best.x = point.x + best.ox * 0.08; best.y = point.y + 0.14; best.z = Math.min(point.z, -POP_MIN_DIST);
    if (word === 'MISS') {
      // a miss is reported once the note has passed: keep the word in front and pulled towards eye level
      best.y = point.y + (this._eye - 0.15 - point.y) * 0.5;
      best.x = point.x * 1.4 + best.ox * 0.1;
    }
    best.row = WORDS.length - 1 - WORDS.indexOf(word);
    best.big = word === 'PERFECT' ? 1.1 : word === 'MISS' ? 0.7 : word === 'BAD' ? 0.9 : 1;
    best.color.setHex(color);
    this._popActive = true;
  }

  _updatePopups(dt) {
    if (!this._popActive) return;
    let any = false;
    const P = this._pPos.array, D = this._pData.array, C = this._pCol.array;
    for (let i = 0; i < POP_POOL; i++) {
      const p = this._pop[i];
      if (p.on) { p.age += dt; if (p.age >= POP_LIFE) p.on = false; }
      if (!p.on) { D[i * 4 + 1] = 0; continue; }
      any = true;
      const k = p.age / POP_LIFE;
      const ease = 1 - (1 - k) * (1 - k);
      P[i * 3] = p.x + p.ox * 0.16 * ease;
      P[i * 3 + 1] = p.y + 0.24 * ease;
      P[i * 3 + 2] = p.z;
      D[i * 4] = p.row;
      D[i * 4 + 1] = k < 0.12 ? k / 0.12 : 1 - Math.max(0, (k - 0.45) / 0.55) ** 1.5;
      D[i * 4 + 2] = p.big * (0.8 + 0.2 * Math.min(1, k * 6));
      C[i * 3] = p.color.r; C[i * 3 + 1] = p.color.g; C[i * 3 + 2] = p.color.b;
    }
    this._pPos.needsUpdate = this._pData.needsUpdate = this._pCol.needsUpdate = true;
    this._popActive = any;
  }

  // ---------------------------------------------------------------------------------------------------------
  /** Subscribe to the session events the HUD needs. @param {import('../../core/events.js').Emitter} session */
  bind(session) {
    this.unbind();
    this._session = session;
    const on = (t, fn) => this._unsubs.push(session.on(t, fn));
    on('hit', (h) => {
      if (this.mute) return;
      const j = h.judgement;
      const col = j === 'perfect' ? 0xfff0c4 : j === 'great' ? (h.hand === 0 ? this._pal.left : this._pal.right) : 0x8d96a3;
      this._spawnPopup(j.toUpperCase(), h.point, col);
    });
    on('bad', (b) => this._spawnPopup('BAD', b.point, 0x9aa0a8));
    on('miss', (m) => {
      const e = m.entity, p = this._tmp.copy(e.pos);
      this._spawnPopup('MISS', p, HAZARD_COLOR);
    });
    on('combo', (c) => {
      if (c.broke) { this._drop = 1; this._flare = 0; return; }
      const n = c.combo;
      if (n === 50 || (n >= 100 && n % 100 === 0)) this._flare = 1.4;
    });
    on('multiplier', (m) => { if (m.up) this._flare = Math.max(this._flare, 1); });
    on('fail', () => { this._dimTarget = 0.4; });
    this._dimTarget = 1;
  }

  /** On again after a fall: the panels light up. */
  revive() { this._dimTarget = 1; }

  /** Undo bind(). */
  unbind() { for (const u of this._unsubs) u(); this._unsubs.length = 0; this._session = null; }

  /**
   * @param {number} dt
   * @param {{ songTime: number, duration: number, score: import('../../core/types.js').ScoreState }} state
   */
  update(dt, state) {
    this._clock += dt;
    const s = state && state.score;
    this._dim += (this._dimTarget - this._dim) * Math.min(1, dt * 2);
    if (s) {
      this._updateCombo(dt, s);
      this._updateScore(dt, s);
      this._barU.uEnergy.value += (s.energy - this._barU.uEnergy.value) * Math.min(1, dt * 8);
    }
    if (state && state.duration > 0) this._barU.uProgress.value = Math.max(0, Math.min(1, state.songTime / state.duration));
    this._barU.uTime.value = this._clock;
    this._barU.uOpacity.value = 0.6 + 0.35 * this._dim;
    this._popU.uOpacity.value = this._dim;
    this._updatePopups(dt);
    this._updateBanner(dt);
    this._updateCount(dt);
  }

  _updateCombo(dt, s) {
    const c = this._c;
    const prog = Math.round((s.multiplier >= 4 ? 1 : s.multiplierProgress) * 60) / 60;
    const flaring = this._flare > 0.3;
    if (s.combo !== c.combo || s.multiplier !== c.mult || prog !== c.prog || flaring !== this._flareDrawn) {
      c.combo = s.combo; c.mult = s.multiplier; c.prog = prog; this._flareDrawn = flaring;
      this._drawCombo(flaring);
    }
    this._flare = Math.max(0, this._flare - dt * 1.6);
    this._drop = Math.max(0, this._drop - dt * 1.4);
    const f = Math.min(1, this._flare), d = this._drop;
    const m = this._combo.mesh;
    m.scale.setScalar(1 + 0.07 * f - 0.03 * d);
    m.position.copy(this._comboBase); m.position.y -= 0.06 * d * d;
    const dimA = 0.55 + 0.45 * this._dim;           // a failed run darkens the panels (rather than fading them)
    this._combo.mat.color.setScalar((1 + 0.5 * f) * (1 - 0.35 * d) * this._dim);
    this._score.mat.color.setScalar(this._dim);
    this._combo.mat.opacity = this._score.mat.opacity = dimA;
  }

  _drawCombo(flare) {
    const { combo, mult, prog } = this._c;
    const pal = this._pal;
    this._combo.draw((g, w, h) => {
      glass(g, w, h, 'right', pal.accent);
      g.textBaseline = 'alphabetic';
      g.textAlign = 'right';
      g.font = font(38, 700); spaced(g, 10);
      g.fillStyle = 'rgba(225,232,245,0.66)';
      g.fillText('COMBO', w - 50, 84);
      spaced(g, 0);
      g.font = font(190, 800);
      if (flare) { g.shadowColor = hex(pal.accent, 0.9); g.shadowBlur = 36; }
      g.fillStyle = combo > 0 ? (flare ? hex(pal.accent) : '#f4f6fb') : 'rgba(244,246,251,0.35)';
      drawTabular(g, String(combo), w - 48, 262, 'right');
      g.shadowBlur = 0;
      // multiplier ring with its progress, and four pips
      const cx = w - 112, cy = 350, R = 58;
      g.lineWidth = 7; g.lineCap = 'round';
      g.strokeStyle = 'rgba(255,255,255,0.13)';
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      if (prog > 0) {
        g.strokeStyle = hex(pal.accent, 0.95);
        g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); g.stroke();
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = mult >= 4 ? hex(pal.accent) : '#f4f6fb';
      g.font = font(54, 800);
      g.fillText(`×${mult}`, cx, cy + 3);
      for (let i = 0; i < 4; i++) {
        g.beginPath(); g.arc(cx - 112 - (3 - i) * 36, cy, 11, 0, Math.PI * 2);
        g.fillStyle = i < mult ? hex(pal.accent, 0.9) : 'rgba(255,255,255,0.14)';
        g.fill();
      }
    });
  }

  _updateScore(dt, s) {
    const st = this._s;
    const diff = s.score - st.shown;
    st.shown = Math.abs(diff) < 1 ? s.score : st.shown + diff * Math.min(1, dt * 10);
    const shown = Math.round(st.shown);
    const pct = Math.round((s.percent || 0) * 1000);
    if ((shown !== st.drawn || pct !== st.pct || s.rank !== st.rank) && this._clock - st.last >= REDRAW_MIN) {
      st.drawn = shown; st.pct = pct; st.rank = s.rank; st.last = this._clock;
      this._drawScore(shown, pct / 10, s.rank);
    }
  }

  _rankColor(rank) {
    const p = this._pal;
    return { SS: 0xfff0c4, S: 0xffd27a, A: p.right, B: 0xe6ebf3, C: 0xa9b1bd, D: 0x8a919c, F: HAZARD_COLOR }[rank] ?? 0xe6ebf3;
  }

  _drawScore(score, pct, rank) {
    const pal = this._pal;
    this._score.draw((g, w, h) => {
      glass(g, w, h, 'left', pal.accent);
      g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      g.font = font(38, 700); spaced(g, 10);
      g.fillStyle = 'rgba(225,232,245,0.66)';
      g.fillText('SCORE', 50, 84);
      spaced(g, 0);
      g.font = font(116, 800);
      g.fillStyle = '#f4f6fb';
      drawTabular(g, fmtInt(score), 46, 218, 'left');
      // rank + percent
      g.font = font(124, 800);
      const rc = this._rankColor(rank || 'D');
      g.shadowColor = hex(rc, 0.6); g.shadowBlur = rank === 'SS' || rank === 'S' ? 22 : 0;
      g.fillStyle = hex(rc);
      g.fillText(rank || '-', 46, 396);
      const rw = g.measureText(rank || '-').width;
      g.shadowBlur = 0;
      g.font = font(54, 700);
      g.fillStyle = 'rgba(235,240,250,0.82)';
      drawTabular(g, `${pct.toFixed(1)}%`, 46 + rw + 28, 392, 'left');
    });
  }

  // ---------------------------------------------------------------------------------------------------------
  /**
   * A centred title card ≈ 5 m ahead at eye height, fading in and out.
   * @param {string} title  '' hides the banner
   * @param {string} [sub]
   * @param {number} [seconds=3] time fully shown; Infinity keeps it until the next call
   */
  showBanner(title, sub = '', seconds = 3) {
    const bn = this._bn;
    if (!title) { bn.on = false; return; }
    const pal = this._pal;
    const up = title.toUpperCase();
    const color = up === 'FAILED' ? HAZARD_COLOR : up === 'FULL COMBO' ? 0xffd27a : pal.accent;
    this._banner.draw((g, w, h) => {
      const band = g.createLinearGradient(0, 0, w, 0);
      band.addColorStop(0, 'rgba(5,7,12,0)'); band.addColorStop(0.2, 'rgba(5,7,12,0.62)');
      band.addColorStop(0.8, 'rgba(5,7,12,0.62)'); band.addColorStop(1, 'rgba(5,7,12,0)');
      g.fillStyle = band; g.fillRect(0, 40, w, h - 80);
      for (const y of [40, h - 41]) {
        const lg = g.createLinearGradient(0, 0, w, 0);
        lg.addColorStop(0, hex(color, 0)); lg.addColorStop(0.5, hex(color, 0.9)); lg.addColorStop(1, hex(color, 0));
        g.fillStyle = lg; g.fillRect(0, y, w, 2);
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const big = sub ? 88 : 104;
      g.font = font(big, 800); spaced(g, title.length < 14 ? 6 : 1);
      g.shadowColor = hex(color, 0.55); g.shadowBlur = 24;
      g.fillStyle = title === up && /^[\x20-\x7e]+$/.test(title) ? hex(color) : '#f6f7fb';
      g.fillText(ellipsize(g, title, w * 0.74), w / 2, sub ? h / 2 - 30 : h / 2 + 4);
      g.shadowBlur = 0;
      if (sub) {
        g.font = font(40, 500); spaced(g, 2);
        g.fillStyle = 'rgba(225,232,245,0.75)';
        g.fillText(ellipsize(g, sub, w * 0.7), w / 2, h / 2 + 58);
      }
    });
    bn.on = true; bn.t = 0; bn.hold = seconds;
    this._banner.mesh.visible = true;
  }

  _updateBanner(dt) {
    const bn = this._bn;
    if (bn.on) { bn.t += dt; if (bn.t > bn.hold + 0.4) bn.on = false; }
    const target = bn.on ? 1 : 0;
    bn.a = target > bn.a ? Math.min(1, bn.a + dt / 0.4) : Math.max(0, bn.a - dt / 0.6);
    const m = this._banner.mesh;
    m.visible = bn.a > 0.001;
    this._banner.mat.opacity = bn.a * bn.a * (3 - 2 * bn.a);
    m.scale.setScalar(0.96 + 0.04 * bn.a);
  }

  /** Big count-in numerals 3 / 2 / 1; null hides. @param {number|null} n */
  showCountdown(n) {
    const cn = this._cn;
    if (n == null) { cn.n = null; return; }
    if (n === cn.n) return;
    cn.n = n; cn.t = 0;
    if (this._bn.on && Number.isFinite(this._bn.hold)) this._bn.on = false;   // the count-in replaces a title card
    const pal = this._pal;
    this._count.draw((g, w, h) => {
      g.lineWidth = 3; g.strokeStyle = hex(pal.accent, 0.45);
      g.beginPath(); g.arc(w / 2, h / 2, 112, 0, Math.PI * 2); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = font(170, 800);
      g.shadowColor = hex(pal.accent, 0.8); g.shadowBlur = 26;
      g.fillStyle = '#fbf8f0';
      g.fillText(String(n), w / 2, h / 2 + 8);
    });
    this._count.mesh.visible = true;
  }

  _updateCount(dt) {
    const cn = this._cn;
    cn.t += dt;
    const target = cn.n != null ? 1 : 0;
    cn.a = target ? Math.min(1, cn.a + dt / 0.08) : Math.max(0, cn.a - dt / 0.25);
    const m = this._count.mesh;
    m.visible = cn.a > 0.001;
    const k = Math.min(1, cn.t / 0.3);
    m.scale.setScalar(1 + 0.25 * (1 - k) * (1 - k));
    this._count.mat.opacity = cn.a * (1 - 0.35 * Math.min(1, cn.t / 0.5));
  }

  // ---------------------------------------------------------------------------------------------------------
  /** @param {{left:number,right:number,accent:number}} p */
  setPalette(p) {
    this._pal = { ...p };
    this._barU.uAccent.value.setHex(p.accent).lerp(new THREE.Color(p.right), 0.6);
    this._drawCombo(false);
    this._c.prog = -1; this._s.drawn = -1; this._s.last = -1;
    this._drawScore(Math.round(this._s.shown), Math.max(0, this._s.pct) / 10 || 100, this._s.rank || 'SS');
  }

  /** The first lesson: no score, no energy, only the words at the hits (`mute`: not even those, the ghost is playing). */
  setBare(v) { this._combo.mesh.visible = this._score.mesh.visible = this._bar.visible = !v; this.mute = false; }

  /** An upright phone: the two panels stand side by side above the track instead of beside it. */
  setNarrow(v) {
    if (v === !!this._narrow) return;
    this._narrow = v;
    const eye = this._eye;
    this._combo.place(v ? -1.02 : -3.4, eye + (v ? 2.35 : -0.15), -6.6, eye);
    this._score.place(v ? 1.02 : 3.4, eye + (v ? 2.35 : -0.15), -6.6, eye);
    this._comboBase.copy(this._combo.mesh.position);
  }

  /** @param {boolean} v */
  setVisible(v) { this.group.visible = !!v; }

  /** Unbind and free everything. */
  dispose() { this.unbind(); disposeObject(this.group); this.group.removeFromParent(); }
}
