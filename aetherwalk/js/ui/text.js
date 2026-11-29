// js/ui/text.js — Breath of the Wild–inspired refined canvas-texture UI primitives (obsidian slate,
// champagne gold hairlines, luminous aqua focus, ruby faceted hearts, and circular stamina wheel).
import * as THREE from 'three';

export const FONT = '"Zen Kaku Gothic New", "Noto Sans JP", "Hiragino Sans", system-ui, sans-serif';
export const SERIF = '"Shippori Mincho", "Cinzel", "Yu Mincho", Georgia, serif';

export const C = {
  bg: 'rgba(11, 15, 22, 0.84)',
  bgSolid: '#0e131b',
  bgDeep: '#080b11',
  ink: '#f2ece0',
  dim: 'rgba(232, 224, 204, 0.62)',
  gold: '#e8d08e',
  goldBright: '#ffe394',
  cyan: '#5ceeff',
  white: '#fcf9f0',
  core: '#c23bff',
  line: 'rgba(232, 208, 142, 0.34)',
  lineDim: 'rgba(232, 208, 142, 0.16)',
  fireA: '#ffba5a',
  fireB: '#ff6a2b',
  heart: '#ef3b4a',
  heartHi: '#ff969f',
  heartEmpty: 'rgba(20, 24, 32, 0.55)',
  green: '#38e69a',
};

export function font(px, weight = 600, serif = false) {
  return `${weight} ${px}px ${serif ? SERIF : FONT}`;
}

/** a canvas + texture + plane mesh that faces +Z (toward the viewer) */
export function makePanel(ctx, wPx, hPx, wM, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = wPx; canvas.height = hPx;
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = opts.mipmaps !== false;
  tex.minFilter = tex.generateMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  const hM = wM * hPx / wPx;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: opts.depthTest !== false, fog: false, side: THREE.FrontSide, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), mat);
  mesh.renderOrder = opts.renderOrder ?? 20;
  mesh.frustumCulled = false;
  return { canvas, g, tex, mat, mesh, w: wPx, h: hPx, wM, hM, dirty: true,
    flush() { tex.needsUpdate = true; this.dirty = false; } };
}

export function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

/** BotW-style sleek dark obsidian plate with subtle corner tick brackets */
export function card(g, x, y, w, h, r = 6, fill = C.bg, stroke = C.line, corners = false) {
  roundRect(g, x, y, w, h, Math.min(r, 8));
  g.fillStyle = fill; g.fill();
  if (stroke) { g.lineWidth = 1.5; g.strokeStyle = stroke; g.stroke(); }
  if (corners) {
    const L = Math.min(12, w * 0.14, h * 0.2);
    g.strokeStyle = C.gold;
    g.lineWidth = 2.2;
    g.beginPath();
    // top-left
    g.moveTo(x, y + L); g.lineTo(x, y); g.lineTo(x + L, y);
    // top-right
    g.moveTo(x + w - L, y); g.lineTo(x + w, y); g.lineTo(x + w, y + L);
    // bottom-left
    g.moveTo(x, y + h - L); g.lineTo(x, y + h); g.lineTo(x + L, y + h);
    // bottom-right
    g.moveTo(x + w - L, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w, y + h - L);
    g.stroke();
  }
}

/** text with a clean dark shadow so it reads effortlessly on any sky */
export function text(g, str, x, y, { size = 28, weight = 600, color = C.ink, align = 'left', base = 'alphabetic', shadow = true, maxW = 0, serif = false } = {}) {
  g.font = font(size, weight, serif);
  g.textAlign = align;
  g.textBaseline = base;
  if (maxW > 0) {
    let s = String(str);
    while (s.length > 1 && g.measureText(s).width > maxW) s = s.slice(0, -1);
    if (s !== String(str)) s = s.slice(0, -1) + '…';
    str = s;
  }
  if (shadow) {
    g.lineJoin = 'round';
    g.lineWidth = Math.max(2.5, size * 0.13);
    g.strokeStyle = 'rgba(6, 9, 14, 0.85)';
    g.strokeText(str, x, y);
  }
  g.fillStyle = color;
  g.fillText(str, x, y);
  return g.measureText(str).width;
}

/** wrap into lines (CJK-friendly) */
export function wrap(g, str, maxW, size, weight = 600) {
  g.font = font(size, weight);
  const out = [];
  let line = '';
  for (const ch of String(str)) {
    const t = line + ch;
    if (g.measureText(t).width > maxW && line) { out.push(line); line = ch.trim() ? ch : ''; }
    else line = t;
  }
  if (line) out.push(line);
  return out;
}

/** sleek linear bar gauge */
export function gauge(g, x, y, w, h, k, color, back = 'rgba(242, 236, 224, 0.14)', marks = null) {
  roundRect(g, x, y, w, h, h / 2);
  g.fillStyle = back; g.fill();
  const kk = Math.max(0, Math.min(1, k));
  if (kk > 0) {
    roundRect(g, x, y, Math.max(h, w * kk), h, h / 2);
    g.fillStyle = color; g.fill();
  }
  if (marks) {
    g.fillStyle = 'rgba(8, 11, 17, 0.78)';
    for (const m of marks) g.fillRect(x + w * m - 1, y, 2, h);
  }
}

/** BotW-inspired circular Stamina / Tailwind Wheel! */
export function staminaWheel(g, cx, cy, r, val, maxVal, tier = 0) {
  const k = Math.max(0, Math.min(1, val / Math.max(1, maxVal)));
  const start = -Math.PI / 2;
  const end = start + Math.PI * 2 * k;
  const thick = Math.max(5, r * 0.28);

  // Subtle obsidian backing ring
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(8, 11, 17, 0.78)';
  g.lineWidth = thick + 4;
  g.stroke();

  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(232, 224, 204, 0.15)';
  g.lineWidth = thick;
  g.stroke();

  // Active arc: emerald-green -> cyan -> radiant gold at Tailwind II
  if (k > 0.005) {
    g.beginPath();
    g.arc(cx, cy, r, start, end);
    g.strokeStyle = tier >= 2 ? C.goldBright : (k < 0.22 ? '#ff6a4a' : (tier >= 1 ? C.cyan : C.green));
    g.lineWidth = thick;
    g.lineCap = 'butt';
    g.stroke();
  }
  // Outer golden overcharge halo at Tailwind II
  if (tier >= 2) {
    g.beginPath();
    g.arc(cx, cy, r + thick * 0.65, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255, 227, 148, 0.85)';
    g.lineWidth = 2.5;
    g.stroke();
  }
  // Center diamond glyph
  g.save();
  g.translate(cx, cy);
  g.rotate(Math.PI / 4);
  const ds = r * 0.26;
  g.fillStyle = tier >= 2 ? C.goldBright : (tier >= 1 ? C.cyan : C.green);
  g.fillRect(-ds / 2, -ds / 2, ds, ds);
  g.restore();
}

/** BotW-style ruby faceted heart (1 heart = 4 HP); fill 0..1 in quarters */
export function heart(g, cx, cy, s, fill) {
  const path = () => {
    g.beginPath();
    g.moveTo(cx, cy + s * 0.39);
    g.bezierCurveTo(cx - s * 0.6, cy - s * 0.02, cx - s * 0.34, cy - s * 0.56, cx, cy - s * 0.2);
    g.bezierCurveTo(cx + s * 0.34, cy - s * 0.56, cx + s * 0.6, cy - s * 0.02, cx, cy + s * 0.39);
    g.closePath();
  };
  path();
  g.fillStyle = C.heartEmpty; g.fill();
  if (fill > 0) {
    g.save();
    path(); g.clip();
    g.fillStyle = C.heart;
    const top = cy - s * 0.56, bot = cy + s * 0.41;
    const yy = bot - (bot - top) * Math.min(1, fill);
    g.fillRect(cx - s, yy, s * 2, bot - yy + 2);
    // Crisp ruby specular shine
    g.fillStyle = C.heartHi;
    g.beginPath();
    g.ellipse(cx - s * 0.18, cy - s * 0.18, s * 0.11, s * 0.07, -0.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  path();
  g.lineWidth = Math.max(1.8, s * 0.065);
  g.strokeStyle = 'rgba(10, 13, 18, 0.85)';
  g.stroke();
}

export function hearts(g, x, y, s, hp, maxHp, perRow = 10) {
  const n = Math.ceil(maxHp / 4);
  for (let i = 0; i < n; i++) {
    const f = Math.max(0, Math.min(4, hp - i * 4)) / 4;
    const col = i % perRow, row = Math.floor(i / perRow);
    heart(g, x + col * s * 1.06 + s / 2, y + row * s * 0.96 + s / 2, s, f);
  }
}
