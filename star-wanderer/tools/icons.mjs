// tools/icons.mjs — draws the app icons (img/icon-*.png): a night tile, a tiny green planet with a lantern
// glowing on it, and a trail of star dust arcing over it toward a far star.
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
    const s = size / 512;
    const g = x.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, '#2a1f5e'); g.addColorStop(0.65, '#6a3a78'); g.addColorStop(1, '#ff9ea6');
    x.fillStyle = g;
    if (full) x.fillRect(0, 0, size, size);
    else { x.beginPath(); x.roundRect(8 * s, 8 * s, 496 * s, 496 * s, 110 * s); x.fill(); }
    const k = full ? 0.8 : 1;
    const P = (px, py) => [256 * s + (px - 256) * s * k, 256 * s + (py - 256) * s * k];
    const R = (r) => r * s * k;
    // small stars
    x.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [px, py, r] of [[90, 90, 4], [150, 160, 3], [420, 70, 5], [380, 190, 3], [70, 250, 3], [460, 260, 3]]) { x.beginPath(); x.arc(...P(px, py), R(r), 0, 7); x.fill(); }
    // the far star
    const fs = x.createRadialGradient(...P(400, 120), 0, ...P(400, 120), R(60));
    fs.addColorStop(0, 'rgba(255,240,200,1)'); fs.addColorStop(0.2, 'rgba(255,210,140,0.7)'); fs.addColorStop(1, 'rgba(255,200,120,0)');
    x.fillStyle = fs; x.beginPath(); x.arc(...P(400, 120), R(60), 0, 7); x.fill();
    // the dust trail
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      const px = 70 + t * 330, py = 250 - Math.sin(t * Math.PI * 0.85) * 150 - t * 40;
      x.fillStyle = `rgba(${[150, 210, 255].join(',')},${0.35 + t * 0.6})`;
      x.beginPath(); x.arc(...P(px, py), R(3 + t * 5), 0, 7); x.fill();
    }
    // the planet
    const pg = x.createRadialGradient(...P(220, 340), R(20), ...P(250, 380), R(150));
    pg.addColorStop(0, '#b8f08a'); pg.addColorStop(1, '#3f7a3a');
    x.fillStyle = pg; x.beginPath(); x.arc(...P(250, 400), R(130), 0, 7); x.fill();
    // the lantern's glow on top
    const lg = x.createRadialGradient(...P(262, 252), 0, ...P(262, 252), R(45));
    lg.addColorStop(0, 'rgba(255,240,190,1)'); lg.addColorStop(0.35, 'rgba(255,190,90,0.8)'); lg.addColorStop(1, 'rgba(255,160,60,0)');
    x.fillStyle = lg; x.beginPath(); x.arc(...P(262, 252), R(45), 0, 7); x.fill();
    // a little figure with a lantern: a cloak and a head
    x.fillStyle = '#2a1f4e';
    x.beginPath(); x.moveTo(...P(214, 275)); x.lineTo(...P(232, 225)); x.lineTo(...P(250, 275)); x.closePath(); x.fill();
    x.beginPath(); x.arc(...P(232, 216), R(11), 0, 7); x.fill();
    x.fillStyle = '#ffe9b0'; x.beginPath(); x.arc(...P(262, 252), R(8), 0, 7); x.fill();
    return c.toDataURL('image/png');
  }, [size, full]);
  fs.writeFileSync(path.join(root, 'img', name), Buffer.from(data.split(',')[1], 'base64'));
  console.log('wrote img/' + name);
}
await b.close();
