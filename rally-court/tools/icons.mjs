// tools/icons.mjs — draws the app icons (img/icon-*.png) in code: a blue hard court seen from above, its white
// lines, the net, and a yellow-green tennis ball with its seam.
//   node tools/icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../tests/browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
fs.mkdirSync(path.join(root, 'img'), { recursive: true });
const b = await launch();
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
    x.fillStyle = '#0b1220';
    if (full) x.fillRect(0, 0, size, size);
    else { x.beginPath(); x.roundRect(8 * s, 8 * s, 496 * s, 496 * s, 110 * s); x.fill(); }
    // the court (blue) and its lines
    x.fillStyle = '#2f5f9e';
    x.beginPath(); x.moveTo(...P(150, 70)); x.lineTo(...P(362, 70)); x.lineTo(...P(440, 450)); x.lineTo(...P(72, 450)); x.closePath(); x.fill();
    x.strokeStyle = '#eef4ff'; x.lineWidth = R(9); x.lineJoin = 'round';
    x.beginPath(); x.moveTo(...P(150, 70)); x.lineTo(...P(362, 70)); x.lineTo(...P(440, 450)); x.lineTo(...P(72, 450)); x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(...P(256, 160)); x.lineTo(...P(256, 380)); x.moveTo(...P(124, 160)); x.lineTo(...P(388, 160)); x.moveTo(...P(104, 380)); x.lineTo(...P(408, 380)); x.stroke();
    // the net
    x.strokeStyle = '#7fffd4'; x.lineWidth = R(12);
    x.beginPath(); x.moveTo(...P(110, 262)); x.lineTo(...P(402, 262)); x.stroke();
    // the ball
    const g = x.createRadialGradient(...P(330, 330), R(10), ...P(350, 350), R(90));
    g.addColorStop(0, '#f4ff7a'); g.addColorStop(1, '#b7d41e');
    x.fillStyle = g; x.beginPath(); x.arc(...P(350, 350), R(84), 0, 7); x.fill();
    x.strokeStyle = '#ffffff'; x.lineWidth = R(8);
    x.beginPath(); x.arc(...P(270, 350), R(62), -1.0, 1.0); x.stroke();
    x.beginPath(); x.arc(...P(430, 350), R(62), Math.PI - 1.0, Math.PI + 1.0); x.stroke();
    return c.toDataURL('image/png');
  }, [size, full]);
  fs.writeFileSync(path.join(root, 'img', name), Buffer.from(data.split(',')[1], 'base64'));
  console.log('wrote img/' + name);
}
await b.close();
