// js/ui/vrui-draw.js — canvas drawing helpers of the VR menu kit (browser only): the theme, text fitting and wrapping,
// rounded shapes, and the vector drawings (the six weapons, sound-crystal chips, world swatches, small glyphs).
// Everything here draws into a CanvasRenderingContext2D that the caller owns; nothing keeps state between calls
// except a small cache of fitted strings.
import { FONT_STACK } from '../core/constants.js';

/** Colours of the menus (CSS strings). Amber = the action / the left hand, cyan = selection / the right hand. */
export const THEME = Object.freeze({
  text: '#eef3fb',
  dim: '#aab7cc',
  faint: '#76839c',
  amber: '#ffb347',
  amberHot: '#ffe2ad',
  amberDeep: '#ff8f1f',
  cyan: '#4fd6ff',
  cyanHot: '#c8f4ff',
  mint: '#7dffc0',
  danger: '#ff6b84',
  ink: '#1d1203',
  glassTop: 'rgba(16, 22, 38, 0.90)',
  glassBottom: 'rgba(7, 10, 20, 0.93)',
  card: 'rgba(150, 185, 255, 0.075)',
  cardLine: 'rgba(170, 200, 255, 0.24)',
  line: 'rgba(170, 200, 255, 0.15)',
  well: 'rgba(4, 6, 13, 0.86)',
  metal: '#242d42',
  metalLine: 'rgba(216, 229, 255, 0.82)',
});

/** Colour of each rank letter. */
export const RANK_COLORS = Object.freeze({ SS: '#fff0c2', S: '#ffc54d', A: '#5fdcff', B: '#7dffc0', C: '#b7c3de', D: '#8d99b0', F: '#ff6b84' });

/** CSS font shorthand with the game's font stack. */
export function font(size, weight = 400) { return `${weight} ${size}px ${FONT_STACK}`; }

/** 0xrrggbb → CSS colour. */
export function css(n, a = 1) {
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
}

/** '#rrggbb' → 'rgba(r,g,b,a)'. */
export function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return css(n, a);
}

export function hsl(h, s, l, a = 1) { return `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`; }

/** m:ss of a number of seconds ('–:––' when unknown). */
export function fmtTime(sec) {
  if (!(sec > 0)) return '–:––';
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 1234567 → '1,234,567'. */
export function fmtInt(n) {
  const s = String(Math.max(0, Math.round(Number(n) || 0)));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ---------------------------------------------------------------------------------------------------------------
// shapes
// ---------------------------------------------------------------------------------------------------------------

/** Begin a rounded-rectangle path. */
export function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * A card: rounded rectangle with a faint fill and a thin line. `selected` tints it with `color` and thickens the line.
 * @param {{r?: number, selected?: boolean, color?: string, fill?: string, stroke?: string, lw?: number, dim?: boolean}} [o]
 */
export function card(ctx, x, y, w, h, o = {}) {
  const r = o.r === undefined ? 18 : o.r;
  const color = o.color || THEME.cyan;
  if (o.selected) {
    rr(ctx, x, y, w, h, r);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, withAlpha(color, 0.26));
    g.addColorStop(1, withAlpha(color, 0.12));
    ctx.fillStyle = g;
    ctx.fill();
    rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, Math.max(0, r - 1.5));
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
  } else {
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = o.fill || THEME.card;
    ctx.fill();
    rr(ctx, x + 1, y + 1, w - 2, h - 2, Math.max(0, r - 1));
    ctx.lineWidth = o.lw || 2;
    ctx.strokeStyle = o.stroke || THEME.cardLine;
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------------------------------------------
// text
// ---------------------------------------------------------------------------------------------------------------

const _fit = new Map();

/** `text` shortened with an ellipsis so that it fits maxW with the context's current font. Cached. */
export function fitText(ctx, text, maxW) {
  text = String(text === undefined || text === null ? '' : text);
  if (!(maxW > 0)) return text;
  const key = `${ctx.font}|${ctx.letterSpacing || ''}|${maxW}|${text}`;
  let r = _fit.get(key);
  if (r !== undefined) return r;
  if (ctx.measureText(text).width <= maxW) r = text;
  else {
    const chars = Array.from(text);
    let lo = 0, hi = chars.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(chars.slice(0, mid).join('') + '…').width <= maxW) lo = mid; else hi = mid - 1;
    }
    r = chars.slice(0, lo).join('').replace(/\s+$/, '') + '…';
  }
  if (_fit.size > 1200) _fit.clear();
  _fit.set(key, r);
  return r;
}

const NO_START = '、。，．,.!?！？)）」』】〉》〕］｝ゝゞ々ー・：；…‥ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ';
const NO_END = '(（「『【〈《〔［｛';

/**
 * Break text into lines of at most maxW (current font). Japanese breaks anywhere except before closing punctuation /
 * small kana and after opening brackets; Latin words stay whole. '\n' forces a break. More than maxLines → the last
 * line ends with an ellipsis.
 * @returns {string[]}
 */
export function wrapText(ctx, text, maxW, maxLines = 99) {
  const out = [];
  for (const para of String(text === undefined || text === null ? '' : text).split('\n')) {
    const tokens = para.match(/[A-Za-z0-9_'’%+\-&#@/]+|[^\S\n]+|[\s\S]/gu) || [];
    let line = '';
    for (const tok of tokens) {
      if (ctx.measureText(line + tok).width <= maxW) { line += tok; continue; }
      if (tok.length === 1 && NO_START.includes(tok) && line) { line += tok; continue; }       // let it hang
      if (/^\s+$/.test(tok)) { if (line) { out.push(line); line = ''; } continue; }
      if (!line) {                                                                            // one long word: split it
        let part = '';
        for (const ch of Array.from(tok)) {
          if (part && ctx.measureText(part + ch).width > maxW) { out.push(part); part = ''; }
          part += ch;
        }
        line = part;
        continue;
      }
      let carry = '';
      while (line && NO_END.includes(line[line.length - 1])) { carry = line[line.length - 1] + carry; line = line.slice(0, -1); }
      if (line) out.push(line.replace(/\s+$/, ''));
      line = carry + tok;
    }
    out.push(line);
  }
  if (out.length > maxLines) {
    const rest = out.slice(maxLines - 1).join('');
    out.length = maxLines;
    out[maxLines - 1] = fitText(ctx, rest, maxW);
    if (!out[maxLines - 1].endsWith('…')) out[maxLines - 1] = fitText(ctx, rest + '…', maxW);
  }
  return out;
}

/**
 * Draw one line of text.
 * @param {{size?: number, weight?: number, color?: string, align?: CanvasTextAlign, maxW?: number, ls?: number,
 *          glow?: string, glowBlur?: number, baseline?: CanvasTextBaseline}} [o]   ls = letter spacing in px
 */
export function drawText(ctx, text, x, y, o = {}) {
  const size = o.size || 32;
  ctx.font = font(size, o.weight || 400);
  const ls = o.ls || 0;
  const hasLs = 'letterSpacing' in ctx;
  if (hasLs) ctx.letterSpacing = `${ls}px`;
  const align = o.align || 'left';
  ctx.textAlign = align;
  ctx.textBaseline = o.baseline || 'alphabetic';
  ctx.fillStyle = o.color || THEME.text;
  let s = String(text === undefined || text === null ? '' : text);
  if (o.maxW) s = fitText(ctx, s, o.maxW);
  const dx = ls && hasLs ? (align === 'center' ? ls / 2 : align === 'right' ? ls : 0) : 0;
  if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = o.glowBlur || size * 0.5; }
  ctx.fillText(s, x + dx, y);
  if (o.glow) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; }
  if (hasLs) ctx.letterSpacing = '0px';
}

/** Width of a line of text with the same options as drawText. */
export function textWidth(ctx, text, o = {}) {
  ctx.font = font(o.size || 32, o.weight || 400);
  const hasLs = 'letterSpacing' in ctx;
  if (hasLs) ctx.letterSpacing = `${o.ls || 0}px`;
  const w = ctx.measureText(String(text)).width - (hasLs ? (o.ls || 0) : 0);
  if (hasLs) ctx.letterSpacing = '0px';
  return w;
}

/** Draw wrapped text; returns the y of the baseline after the last line. */
export function drawParagraph(ctx, text, x, y, maxW, o = {}) {
  const size = o.size || 32;
  const lh = o.lineHeight || Math.round(size * 1.45);
  ctx.font = font(size, o.weight || 400);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  const lines = wrapText(ctx, text, maxW, o.maxLines || 99);
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = o.color || THEME.text;
  const ax = ctx.textAlign === 'center' ? x + maxW / 2 : ctx.textAlign === 'right' ? x + maxW : x;
  for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], ax, y + i * lh);
  return y + lines.length * lh;
}

/**
 * A Japanese label followed by its short English caps label ("難易度  DIFFICULTY"). Returns the total width.
 * @param {{size?: number, enSize?: number, color?: string, enColor?: string, weight?: number, gap?: number}} [o]
 */
export function drawLabel(ctx, jp, en, x, y, o = {}) {
  const size = o.size || 34;
  const enSize = o.enSize || 24;
  drawText(ctx, jp, x, y, { size, weight: o.weight || 600, color: o.color || THEME.text });
  const w = textWidth(ctx, jp, { size, weight: o.weight || 600 });
  if (!en) return w;
  const gap = o.gap === undefined ? 16 : o.gap;
  drawText(ctx, en, x + w + gap, y - 1, { size: enSize, weight: 600, color: o.enColor || THEME.faint, ls: enSize * 0.09 });
  return w + gap + textWidth(ctx, en, { size: enSize, weight: 600, ls: enSize * 0.09 });
}

/** A small rounded tag with text ("128 BPM"). Returns its width. */
export function pill(ctx, text, x, y, h, o = {}) {
  const size = o.size || Math.round(h * 0.56);
  const padX = o.padX === undefined ? Math.round(h * 0.42) : o.padX;
  const tw = textWidth(ctx, text, { size, weight: o.weight || 500, ls: o.ls || 0 });
  const w = Math.round(tw + padX * 2);
  rr(ctx, x, y, w, h, h / 2);
  if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); }
  if (o.stroke !== null) { ctx.lineWidth = 2; ctx.strokeStyle = o.stroke || THEME.cardLine; ctx.stroke(); }
  drawText(ctx, text, x + padX, y + h / 2 + size * 0.36, { size, weight: o.weight || 500, color: o.color || THEME.dim, ls: o.ls || 0 });
  return w;
}

/** A rank letter ('SS' … 'F') centred on (cx, cy); '—' style dash when rank is empty. */
export function drawRank(ctx, rank, cx, cy, size, o = {}) {
  if (!rank) {
    ctx.fillStyle = THEME.faint;
    ctx.fillRect(cx - size * 0.22, cy - 2, size * 0.44, 4);
    return;
  }
  const color = RANK_COLORS[rank] || THEME.text;
  drawText(ctx, rank, cx, cy + size * 0.36, {
    size: rank.length > 1 ? size * 0.86 : size, weight: 800, color, align: 'center',
    glow: o.glow ? withAlpha(color, 0.75) : undefined, glowBlur: size * 0.45, ls: rank.length > 1 ? -size * 0.03 : 0,
  });
}

// ---------------------------------------------------------------------------------------------------------------
// drawings
// ---------------------------------------------------------------------------------------------------------------

/** A sound crystal (音晶) seen from the front, in the song's hue: a faceted, tall hexagonal gem. r = half height. */
export function drawGem(ctx, cx, cy, r, hue, o = {}) {
  const P = [[0, -1], [0.8, -0.46], [0.8, 0.46], [0, 1], [-0.8, 0.46], [-0.8, -0.46]];
  const L = [74, 56, 40, 32, 46, 66];      // lightness of each facet (light from the upper left)
  const sat = o.sat === undefined ? 88 : o.sat;
  const k = 0.5;                            // table size
  ctx.save();
  ctx.translate(cx, cy);
  if (o.glow) { ctx.shadowColor = hsl(hue, 95, 60, 0.9); ctx.shadowBlur = r * 0.7; }
  ctx.beginPath();
  for (let i = 0; i < 6; i++) ctx[i ? 'lineTo' : 'moveTo'](P[i][0] * r, P[i][1] * r);
  ctx.closePath();
  ctx.fillStyle = hsl(hue, sat, 50);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  for (let i = 0; i < 6; i++) {
    const a = P[i], b = P[(i + 1) % 6];
    ctx.beginPath();
    ctx.moveTo(a[0] * r, a[1] * r);
    ctx.lineTo(b[0] * r, b[1] * r);
    ctx.lineTo(b[0] * r * k, b[1] * r * k);
    ctx.lineTo(a[0] * r * k, a[1] * r * k);
    ctx.closePath();
    ctx.fillStyle = hsl(hue + (i < 3 ? 8 : -6), sat, L[i]);
    ctx.fill();
  }
  ctx.beginPath();
  for (let i = 0; i < 6; i++) ctx[i ? 'lineTo' : 'moveTo'](P[i][0] * r * k, P[i][1] * r * k);
  ctx.closePath();
  const g = ctx.createRadialGradient(-r * 0.1, -r * 0.14, 0, 0, 0, r * 0.62);
  g.addColorStop(0, 'rgba(255,255,255,0.98)');
  g.addColorStop(0.45, hsl(hue, 95, 82));
  g.addColorStop(1, hsl(hue, sat, 62));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < 6; i++) ctx[i ? 'lineTo' : 'moveTo'](P[i][0] * r, P[i][1] * r);
  ctx.closePath();
  ctx.lineWidth = Math.max(1.5, r * 0.045);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.stroke();
  ctx.restore();
}

function rnd(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A small painting of a world from its three swatch colours (far, mid, glow), clipped to a rounded rectangle.
 * @param {{id: string, swatch: string[]}} env
 */
export function drawSwatch(ctx, env, x, y, w, h, r = 14) {
  const [far, mid, glow] = env.swatch;
  const R = rnd(env.id.length * 7919 + env.id.charCodeAt(0) * 131);
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.clip();
  let g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, far);
  g.addColorStop(1, mid);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  const blob = (bx, by, br, a) => {
    const q = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    q.addColorStop(0, withAlpha(glow, a));
    q.addColorStop(1, withAlpha(glow, 0));
    ctx.fillStyle = q;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  };
  const stars = (n, a) => {
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    for (let i = 0; i < n; i++) { const s = 1 + R() * 1.6; ctx.fillRect(x + R() * w, y + R() * h * 0.7, s, s); }
  };
  switch (env.id) {
    case 'aurora': {
      stars(10, 0.7);
      for (let k = 0; k < 3; k++) {
        const top = y + h * (0.08 + k * 0.1), bot = y + h * (0.62 + k * 0.08), ph = k * 1.9;
        ctx.beginPath();
        ctx.moveTo(x, bot);
        for (let i = 0; i <= 12; i++) ctx.lineTo(x + (w * i) / 12, top + Math.sin(i * 0.9 + ph) * h * 0.09 + (i / 12) * h * 0.12 * (k - 1));
        ctx.lineTo(x + w, bot);
        ctx.closePath();
        g = ctx.createLinearGradient(0, top - h * 0.1, 0, bot);
        g.addColorStop(0, withAlpha(glow, 0));
        g.addColorStop(0.3, withAlpha(glow, 0.5 - k * 0.1));
        g.addColorStop(1, withAlpha(glow, 0));
        ctx.fillStyle = g;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      const m = [0.78, 0.6, 0.74, 0.52, 0.7, 0.58, 0.8];
      for (let i = 0; i < m.length; i++) ctx.lineTo(x + (w * i) / (m.length - 1), y + h * m[i]);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(4,10,22,0.92)';
      ctx.fill();
      break;
    }
    case 'abyss': {
      blob(x + w * 0.5, y - h * 0.1, w * 0.7, 0.45);
      for (let k = 0; k < 4; k++) {
        const sx = x + w * (0.18 + k * 0.2), wd = w * 0.05;
        ctx.beginPath();
        ctx.moveTo(sx - wd * 0.3, y);
        ctx.lineTo(sx + wd * 0.3, y);
        ctx.lineTo(sx + wd * 2.2 - w * 0.12, y + h);
        ctx.lineTo(sx - wd * 2.2 - w * 0.12, y + h);
        ctx.closePath();
        ctx.fillStyle = withAlpha(glow, 0.13);
        ctx.fill();
      }
      for (let k = 0; k < 3; k++) {
        const jx = x + w * (0.22 + k * 0.28), jy = y + h * (0.5 + (k % 2) * 0.16), jr = h * 0.085;
        ctx.beginPath();
        ctx.arc(jx, jy, jr, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = withAlpha(glow, 0.9);
        ctx.fill();
        ctx.strokeStyle = withAlpha(glow, 0.6);
        ctx.lineWidth = 1.5;
        for (let t = -1; t <= 1; t++) { ctx.beginPath(); ctx.moveTo(jx + t * jr * 0.55, jy); ctx.lineTo(jx + t * jr * 0.7, jy + jr * 1.5); ctx.stroke(); }
      }
      break;
    }
    case 'nebula': {
      blob(x + w * 0.24, y + h * 0.4, w * 0.5, 0.5);
      stars(16, 0.85);
      const px = x + w * 0.68, py = y + h * 0.5, pr = h * 0.2;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 2.1, pr * 0.55, -0.35, Math.PI, Math.PI * 2);
      ctx.strokeStyle = withAlpha(glow, 0.55);
      ctx.lineWidth = 3;
      ctx.stroke();
      g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, 0, px, py, pr);
      g.addColorStop(0, '#f2c7a2');
      g.addColorStop(1, '#5a2b63');
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 2.1, pr * 0.55, -0.35, 0, Math.PI);
      ctx.strokeStyle = withAlpha(glow, 0.95);
      ctx.stroke();
      break;
    }
    case 'crystal': {
      blob(x + w * 0.5, y + h * 1.05, w * 0.75, 0.5);
      const C = [[0.12, 0.42, 0.07], [0.3, 0.62, 0.09], [0.5, 0.26, 0.1], [0.68, 0.56, 0.08], [0.86, 0.38, 0.07]];
      for (const [cx, top, half] of C) {
        const bx = x + w * cx, ty = y + h * top, hw = w * half;
        g = ctx.createLinearGradient(bx - hw, 0, bx + hw, 0);
        g.addColorStop(0, withAlpha(glow, 0.95));
        g.addColorStop(0.5, withAlpha(glow, 0.5));
        g.addColorStop(1, mid);
        ctx.beginPath();
        ctx.moveTo(bx - hw, y + h);
        ctx.lineTo(bx - hw * 0.8, ty + h * 0.14);
        ctx.lineTo(bx, ty);
        ctx.lineTo(bx + hw * 0.8, ty + h * 0.14);
        ctx.lineTo(bx + hw, y + h);
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx, ty);
        ctx.lineTo(bx, y + h);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      break;
    }
    case 'lantern': {
      blob(x + w * 0.5, y + h * 1.0, w * 0.8, 0.55);
      stars(6, 0.6);
      for (let i = 0; i < 11; i++) {
        const lx = x + w * (0.08 + R() * 0.84), ly = y + h * (0.1 + R() * 0.66), s = h * (0.035 + R() * 0.045);
        blob(lx, ly, s * 3.2, 0.5);
        rr(ctx, lx - s * 0.7, ly - s, s * 1.4, s * 2, s * 0.4);
        ctx.fillStyle = withAlpha(glow, 0.98);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(40,24,60,0.75)';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(x + w * (i / 5), y + h * 1.0, w * 0.2, h * 0.13, 0, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'forge': {
      stars(10, 0.6);
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.62, h * 0.3, 0, Math.PI * 2);
      ctx.lineWidth = h * 0.09;
      ctx.strokeStyle = withAlpha(glow, 0.95);
      ctx.shadowColor = glow;
      ctx.shadowBlur = h * 0.2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
      break;
    }
    default:
      blob(x + w * 0.5, y + h * 0.9, w * 0.7, 0.6);
  }
  ctx.restore();
}

/**
 * One of the six weapons as a small vector drawing inside a size × size box centred on (cx, cy).
 * Dark forged metal with a light element in `color`. The staff takes `color2` for its second (right-hand) blade.
 * @param {'blade'|'hammer'|'gauntlet'|'blaster'|'shield'|'staff'} id
 * @param {{color2?: string, glow?: boolean, dim?: boolean}} [o]
 */
export function drawWeapon(ctx, id, cx, cy, size, color, o = {}) {
  const glow = o.glow !== false;
  const metal = THEME.metal, line = THEME.metalLine;
  const lw = Math.max(0.022, 1.6 / size);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size, size);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (o.dim) ctx.globalAlpha *= 0.45;
  const lit = (on) => {
    if (on && glow) { ctx.shadowColor = color; ctx.shadowBlur = size * 0.16; } else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; }
  };
  const metalShape = () => { ctx.fillStyle = metal; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.stroke(); };
  const bladeShape = (x0, x1, c, dir) => {
    // a single-edged blade from x0 (base) to x1 (tip) along the x axis; dir = +1 → tip to the right
    const len = (x1 - x0) * dir;
    const X = (t) => x0 + dir * len * t;
    ctx.beginPath();
    ctx.moveTo(X(0), -0.05);
    ctx.lineTo(X(0.74), -0.05);
    ctx.quadraticCurveTo(X(0.93), -0.04, X(1), 0.04);
    ctx.lineTo(X(0.8), 0.07);
    ctx.lineTo(X(0), 0.07);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -0.05, 0, 0.07);
    g.addColorStop(0, c);
    g.addColorStop(0.45, c);
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    if (glow) { ctx.shadowColor = c; ctx.shadowBlur = size * 0.16; }
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.beginPath();                      // the spine: a dark fuller along the back
    ctx.moveTo(X(0.04), -0.012);
    ctx.lineTo(X(0.7), -0.012);
    ctx.lineWidth = 0.022;
    ctx.strokeStyle = 'rgba(10,16,30,0.55)';
    ctx.stroke();
  };
  switch (id) {
    case 'blade': {
      ctx.rotate(-Math.PI / 4);
      bladeShape(-0.24, 0.68, color, 1);
      rr(ctx, -0.64, -0.045, 0.36, 0.09, 0.04);          // hilt
      metalShape();
      rr(ctx, -0.31, -0.16, 0.08, 0.32, 0.035);          // guard
      metalShape();
      ctx.beginPath();
      ctx.moveTo(-0.56, 0);
      ctx.lineTo(-0.38, 0);
      ctx.lineWidth = 0.024;
      ctx.strokeStyle = color;
      ctx.stroke();
      break;
    }
    case 'staff': {
      ctx.rotate(-Math.PI / 4);
      bladeShape(-0.27, -0.69, color, -1);
      bladeShape(0.27, 0.69, o.color2 || color, 1);
      rr(ctx, -0.28, -0.045, 0.56, 0.09, 0.04);          // handle
      metalShape();
      for (const sx of [-0.28, 0.2]) { rr(ctx, sx, -0.085, 0.08, 0.17, 0.03); metalShape(); }
      break;
    }
    case 'hammer': {
      ctx.rotate(-Math.PI / 4);
      rr(ctx, -0.66, -0.04, 0.9, 0.08, 0.035);           // shaft
      metalShape();
      rr(ctx, 0.16, -0.34, 0.36, 0.68, 0.07);            // head
      metalShape();
      rr(ctx, 0.2, -0.12, 0.28, 0.24, 0.03);             // glowing core
      const g = ctx.createLinearGradient(0, -0.12, 0, 0.12);
      g.addColorStop(0, color);
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(1, color);
      ctx.fillStyle = g;
      lit(true);
      ctx.fill();
      lit(false);
      ctx.beginPath();
      ctx.moveTo(-0.58, 0);
      ctx.lineTo(-0.36, 0);
      ctx.lineWidth = 0.024;
      ctx.strokeStyle = color;
      ctx.stroke();
      break;
    }
    case 'gauntlet': {
      ctx.beginPath();                                   // cuff
      ctx.moveTo(-0.24, 0.14);
      ctx.lineTo(0.24, 0.14);
      ctx.lineTo(0.31, 0.46);
      ctx.lineTo(-0.31, 0.46);
      ctx.closePath();
      metalShape();
      rr(ctx, -0.33, -0.3, 0.66, 0.5, 0.15);             // fist
      metalShape();
      for (let i = 0; i < 4; i++) {                      // knuckle plates
        rr(ctx, -0.29 + i * 0.15, -0.4, 0.13, 0.17, 0.045);
        ctx.fillStyle = color;
        lit(true);
        ctx.fill();
        lit(false);
      }
      ctx.lineWidth = lw;
      ctx.strokeStyle = line;
      for (const fx of [-0.15, 0, 0.15]) { ctx.beginPath(); ctx.moveTo(fx, -0.2); ctx.lineTo(fx, -0.04); ctx.stroke(); }
      rr(ctx, -0.4, -0.04, 0.36, 0.2, 0.09);             // thumb
      metalShape();
      ctx.beginPath();
      ctx.moveTo(-0.22, 0.31);
      ctx.lineTo(0.22, 0.31);
      ctx.lineWidth = 0.03;
      ctx.strokeStyle = color;
      ctx.stroke();
      break;
    }
    case 'blaster': {
      ctx.beginPath();                                   // grip
      ctx.moveTo(-0.34, -0.08);
      ctx.lineTo(-0.08, -0.08);
      ctx.lineTo(-0.2, 0.42);
      ctx.lineTo(-0.46, 0.42);
      ctx.closePath();
      metalShape();
      ctx.beginPath();                                   // trigger guard
      ctx.moveTo(-0.14, 0.14);
      ctx.quadraticCurveTo(0.12, 0.16, 0.1, -0.08);
      ctx.lineWidth = lw * 1.4;
      ctx.strokeStyle = line;
      ctx.stroke();
      rr(ctx, -0.46, -0.3, 0.86, 0.24, 0.07);            // body / barrel
      metalShape();
      rr(ctx, -0.46, -0.38, 0.2, 0.1, 0.03);             // rear sight
      metalShape();
      ctx.beginPath();                                   // energy rail
      ctx.moveTo(-0.3, -0.18);
      ctx.lineTo(0.24, -0.18);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = color;
      lit(true);
      ctx.stroke();
      ctx.beginPath();                                   // muzzle
      ctx.arc(0.44, -0.18, 0.085, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 0.04;
      ctx.stroke();
      lit(false);
      break;
    }
    case 'shield': {
      const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 0.46);
      g.addColorStop(0, withAlpha(color.startsWith('#') ? color : '#ffffff', 0.55));
      g.addColorStop(1, withAlpha(color.startsWith('#') ? color : '#ffffff', 0.12));
      ctx.beginPath();
      ctx.arc(0, 0, 0.44, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 0.065;
      ctx.strokeStyle = color;
      lit(true);
      ctx.stroke();
      lit(false);
      ctx.beginPath();
      ctx.arc(0, 0, 0.28, 0, Math.PI * 2);
      ctx.lineWidth = lw;
      ctx.strokeStyle = line;
      ctx.stroke();
      for (let i = 0; i < 4; i++) {                      // rim clamps
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        ctx.save();
        ctx.rotate(a);
        rr(ctx, 0.37, -0.06, 0.13, 0.12, 0.03);
        metalShape();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 0.1, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      lit(true);
      ctx.fill();
      lit(false);
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/**
 * Small glyphs. name: 'play' | 'retry' | 'list' | 'check' | 'minus' | 'plus' | 'warn' | 'auto' | 'x' | 'spinner' |
 * 'add' | 'crown' | 'arrow'. (cx, cy) = centre, size = box edge. `phase` 0..1 turns the spinner.
 */
export function drawIcon(ctx, name, cx, cy, size, color, phase = 0) {
  const s = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.11);
  switch (name) {
    case 'play':
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.8);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(-s * 0.55, s * 0.8);
      ctx.closePath();
      ctx.fill();
      break;
    case 'retry':
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.68, -Math.PI * 0.35, Math.PI * 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.02, -s * 0.98);
      ctx.lineTo(s * 0.5, -s * 0.58);
      ctx.lineTo(s * 0.0, -s * 0.2);
      ctx.stroke();
      break;
    case 'list':
      for (const y of [-0.55, 0, 0.55]) {
        ctx.beginPath();
        ctx.arc(-s * 0.72, s * y, size * 0.055, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-s * 0.36, s * y);
        ctx.lineTo(s * 0.8, s * y);
        ctx.stroke();
      }
      break;
    case 'check':
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, s * 0.05);
      ctx.lineTo(-s * 0.2, s * 0.55);
      ctx.lineTo(s * 0.75, -s * 0.55);
      ctx.stroke();
      break;
    case 'minus':
      ctx.beginPath();
      ctx.moveTo(-s * 0.6, 0);
      ctx.lineTo(s * 0.6, 0);
      ctx.stroke();
      break;
    case 'plus':
    case 'add':
      ctx.beginPath();
      ctx.moveTo(-s * 0.6, 0);
      ctx.lineTo(s * 0.6, 0);
      ctx.moveTo(0, -s * 0.6);
      ctx.lineTo(0, s * 0.6);
      ctx.stroke();
      break;
    case 'x':
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.55);
      ctx.lineTo(s * 0.55, s * 0.55);
      ctx.moveTo(s * 0.55, -s * 0.55);
      ctx.lineTo(-s * 0.55, s * 0.55);
      ctx.stroke();
      break;
    case 'warn':
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(s * 0.88, s * 0.7);
      ctx.lineTo(-s * 0.88, s * 0.7);
      ctx.closePath();
      ctx.lineWidth = Math.max(2, size * 0.09);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.28);
      ctx.lineTo(0, s * 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, s * 0.44, size * 0.045, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'auto':                                         // a four-point sparkle
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2, r = i % 2 ? s * 0.26 : s * 0.95;
        ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'crown':
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, s * 0.55);
      ctx.lineTo(-s * 0.9, -s * 0.4);
      ctx.lineTo(-s * 0.38, s * 0.02);
      ctx.lineTo(0, -s * 0.7);
      ctx.lineTo(s * 0.38, s * 0.02);
      ctx.lineTo(s * 0.9, -s * 0.4);
      ctx.lineTo(s * 0.8, s * 0.55);
      ctx.closePath();
      ctx.fill();
      break;
    case 'arrow':
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, 0);
      ctx.lineTo(s * 0.7, 0);
      ctx.moveTo(s * 0.2, -s * 0.5);
      ctx.lineTo(s * 0.7, 0);
      ctx.lineTo(s * 0.2, s * 0.5);
      ctx.stroke();
      break;
    case 'spinner': {
      const a0 = phase * Math.PI * 2;
      ctx.globalAlpha *= 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha /= 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.72, a0, a0 + Math.PI * 0.7);
      ctx.stroke();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}
