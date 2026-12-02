// tools/icons.mjs — draws the app icons (img/icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png)
// with a canvas in headless Chromium: a sound wave on deep navy whose centre peak is a kite-shaped crystal blade,
// split by a diagonal cut; amber on the left, cyan on the right. No text.
//   node tools/icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../tests/browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
fs.mkdirSync(path.join(root, 'img'), { recursive: true });

// [file, pixel size, background: 'tile' (rounded, transparent corners) | 'full' (fills the square), emblem radius as a fraction of the size]
const JOBS = [
  ['icon-192.png', 192, 'tile', 0.40],
  ['icon-512.png', 512, 'tile', 0.40],
  ['icon-maskable-512.png', 512, 'full', 0.27], // emblem inside the central 60 %: width 2 * 0.27 = 54 %
  ['apple-touch-icon.png', 180, 'full', 0.38],
];

/** Runs in the page: draws one icon, returns a PNG data URL. */
function draw({ size, bg, r }) {
  const AMBER = '#ffa033', CYAN = '#33ccff';
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  // background: deep navy gradient
  const g = x.createLinearGradient(0, 0, size * 0.35, size);
  g.addColorStop(0, '#101a33'); g.addColorStop(1, '#070a14');
  x.fillStyle = g;
  if (bg === 'tile') { x.beginPath(); x.roundRect(0, 0, size, size, size * 0.22); x.fill(); } else x.fillRect(0, 0, size, size);
  // faint two-colour haze behind the emblem
  for (const [px, col] of [[-0.45, 'rgba(255,160,51,0.20)'], [0.45, 'rgba(51,204,255,0.20)']]) {
    const hx = size / 2 + px * r, hy = size / 2;
    const h = x.createRadialGradient(hx, hy, 0, hx, hy, r * 1.3);
    h.addColorStop(0, col); h.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = h; x.fillRect(0, 0, size, size);
  }
  // unit space: emblem spans x -1..1, y -1..1 (r pixels per unit), centred
  x.save();
  x.translate(size / 2, size / 2); x.scale(r, r);
  const lw = Math.max(0.07, 1.6 / (r)); // line width in units: at least ~1.6 px
  const sx = x.createLinearGradient(-1, 0, 1, 0);
  sx.addColorStop(0, AMBER); sx.addColorStop(0.42, '#ffd070'); sx.addColorStop(0.58, '#8fe6ff'); sx.addColorStop(1, CYAN);
  // the wave: spikes that grow toward the centre
  const pts = [[-1, 0], [-0.86, -0.1], [-0.74, 0.16], [-0.62, -0.3], [-0.5, 0.36], [-0.4, -0.12], [-0.3, 0]];
  const wave = [...pts, ...pts.slice(0, -1).reverse().map(([px, py]) => [-px, -py])];
  const path2 = () => { x.beginPath(); wave.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); };
  x.lineJoin = 'round'; x.lineCap = 'round';
  // glow pass then crisp pass
  x.globalCompositeOperation = 'lighter';
  x.shadowBlur = 0.35 * r; x.shadowColor = 'rgba(120,200,255,0.9)';
  x.strokeStyle = 'rgba(255,255,255,0.0)';
  path2(); x.lineWidth = lw * 2.2; x.strokeStyle = sx; x.globalAlpha = 0.45; x.stroke();
  x.globalAlpha = 1; x.shadowBlur = 0; x.globalCompositeOperation = 'source-over';
  path2(); x.lineWidth = lw; x.strokeStyle = sx; x.stroke();
  // the crystal blade: a tall kite
  const T = [0, -1], R = [0.3, -0.12], B = [0, 0.78], L = [-0.3, -0.12];
  const cut = (nx, ny, d) => { // clip to one side of the diagonal cut (the line through the origin with direction (1,-0.6))
    const ux = 1, uy = -0.6, len = Math.hypot(ux, uy), tx = ux / len, ty = uy / len;
    x.beginPath(); x.moveTo(-3 * tx, -3 * ty); x.lineTo(3 * tx, 3 * ty); x.lineTo(3 * tx + nx * 3, 3 * ty + ny * 3); x.lineTo(-3 * tx + nx * 3, -3 * ty + ny * 3); x.closePath();
    x.clip();
    x.translate(nx * d, ny * d);
  };
  const crystal = () => {
    // facets: left darker, right lighter, bright spine
    const fl = x.createLinearGradient(-0.3, -1, 0, 0.8); fl.addColorStop(0, '#ffd27a'); fl.addColorStop(1, '#ff8a1c');
    const fr = x.createLinearGradient(0.3, -1, 0, 0.8); fr.addColorStop(0, '#b8f0ff'); fr.addColorStop(1, '#1fa6e8');
    x.fillStyle = fl; x.beginPath(); x.moveTo(...T); x.lineTo(...L); x.lineTo(...B); x.lineTo(0, -0.12); x.closePath(); x.fill();
    x.fillStyle = fr; x.beginPath(); x.moveTo(...T); x.lineTo(...R); x.lineTo(...B); x.lineTo(0, -0.12); x.closePath(); x.fill();
    // inner bright core
    const core = x.createLinearGradient(0, -1, 0, 0.78); core.addColorStop(0, 'rgba(255,255,255,0.95)'); core.addColorStop(1, 'rgba(255,255,255,0.15)');
    x.fillStyle = core; x.beginPath(); x.moveTo(0, -1); x.lineTo(0.07, -0.12); x.lineTo(0, 0.78); x.lineTo(-0.07, -0.12); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = lw * 0.5; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(...T); x.lineTo(...R); x.lineTo(...B); x.lineTo(...L); x.closePath(); x.stroke();
  };
  // glow under the crystal
  const cg = x.createRadialGradient(0, -0.1, 0, 0, -0.1, 0.9);
  cg.addColorStop(0, 'rgba(255,255,255,0.35)'); cg.addColorStop(0.4, 'rgba(120,200,255,0.18)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = cg; x.fillRect(-1.2, -1.2, 2.4, 2.4);
  // the two halves, pushed apart along the cut's normal
  const nlen = Math.hypot(0.6, 1); const nx = 0.6 / nlen, ny = 1 / nlen; // normal of direction (1,-0.6): points to the lower right
  x.save(); x.shadowBlur = 0.25 * r; x.shadowColor = 'rgba(255,220,160,0.8)'; cut(nx, ny, 0.07); crystal(); x.restore();
  x.save(); x.shadowBlur = 0.25 * r; x.shadowColor = 'rgba(120,220,255,0.8)'; cut(-nx, -ny, 0.07); crystal(); x.restore();
  // the cut itself: a thin bright stroke past the crystal
  const sl = x.createLinearGradient(-0.75, 0.45, 0.75, -0.45);
  sl.addColorStop(0, 'rgba(255,255,255,0)'); sl.addColorStop(0.5, 'rgba(255,255,255,0.95)'); sl.addColorStop(1, 'rgba(255,255,255,0)');
  x.strokeStyle = sl; x.lineWidth = lw * 0.55; x.shadowBlur = 0.2 * r; x.shadowColor = '#fff';
  x.beginPath(); x.moveTo(-0.75, 0.45); x.lineTo(0.75, -0.45); x.stroke();
  x.restore();
  return c.toDataURL('image/png');
}

const b = await launch();
const page = await b.newPage();
for (const [name, size, bg, r] of JOBS) {
  const data = await page.evaluate(`(${draw.toString()})(${JSON.stringify({ size, bg, r: r * size })})`);
  fs.writeFileSync(path.join(root, 'img', name), Buffer.from(data.split(',')[1], 'base64'));
  console.log(`wrote img/${name} (${size}x${size})`);
}
await b.close();
