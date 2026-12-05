// tools/icons.mjs — draws the app icons (img/icon-*.png) in code: an indigo tile with a brushed ensō (the zen circle)
// in washi white, a vermilion sun in its opening and a gold kintsugi crack across it.
//   node tools/icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { browser } from './pw.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
fs.mkdirSync(path.join(root, 'img'), { recursive: true });
const b = await browser();
const page = await b.newPage();
const sizes = [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true], ['apple-touch-icon.png', 180, true]];
for (const [name, size, full] of sizes) {
  const data = await page.evaluate(([size, full]) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    const s = size / 512, k = full ? 0.8 : 1;
    const P = (px, py) => [256 * s + (px - 256) * s * k, 256 * s + (py - 256) * s * k];
    const R = (r) => r * s * k;
    const g = x.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, '#16203a'); g.addColorStop(1, '#0e1420');
    x.fillStyle = g;
    if (full) x.fillRect(0, 0, size, size);
    else { x.beginPath(); x.roundRect(8 * s, 8 * s, 496 * s, 496 * s, 110 * s); x.fill(); }
    // the vermilion sun
    x.fillStyle = '#d8442a'; x.beginPath(); x.arc(...P(292, 102), R(34), 0, 7); x.fill();
    // the ensō: a brush stroke that thins toward its end
    x.fillStyle = '#f3e6c8';
    const a0 = -0.95, a1 = a0 + Math.PI * 1.78, n = 120;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = a0 + (a1 - a0) * t;
      const r = 150 + Math.sin(t * 9) * 3;
      x.beginPath(); x.arc(...P(256 + Math.cos(a) * r, 266 + Math.sin(a) * r), R(26 * (1 - t * 0.75)), 0, 7); x.fill();
    }
    // the gold kintsugi crack
    x.strokeStyle = '#e8b84a'; x.lineWidth = R(9); x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(...P(120, 330)); x.lineTo(...P(190, 300)); x.lineTo(...P(230, 320)); x.lineTo(...P(300, 270)); x.lineTo(...P(340, 290)); x.lineTo(...P(400, 250)); x.stroke();
    return c.toDataURL('image/png');
  }, [size, full]);
  fs.writeFileSync(path.join(root, 'img', name), Buffer.from(data.split(',')[1], 'base64'));
  console.log('wrote img/' + name);
}
await b.close();
