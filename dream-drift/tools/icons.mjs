#!/usr/bin/env node
// tools/icons.mjs — draws the app icons for the manifest (img/icon-192.png, icon-512.png, icon-maskable-512.png) from
// the existing img/icon.svg with a canvas in headless Chromium. The maskable one fills the square with the icon's
// purple and keeps the emblem inside the central safe zone.
//   node tools/icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = fs.readFileSync(path.join(root, 'img', 'icon.svg'), 'utf8');
// [file, size, scale of the svg within the square]
const JOBS = [['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, 0.72]];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, scale] of JOBS) {
  const url = await page.evaluate(async ({ svg, size, scale }) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    if (scale < 1) { g.fillStyle = '#2a1b5e'; g.fillRect(0, 0, size, size); }
    const s = size * scale, o = (size - s) / 2;
    g.drawImage(img, o, o, s, s);
    return c.toDataURL('image/png');
  }, { svg, size, scale });
  fs.writeFileSync(path.join(root, 'img', file), Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote img/' + file);
}
await browser.close();
