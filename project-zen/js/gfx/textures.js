// js/gfx/textures.js — every texture is drawn here at start: washi paper, the toon ramp, radial glows,
// floor boards, a brush ring. No image files.
import * as THREE from 'three';
import { makeRng } from '../rng.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

let washiCache = null;
// 和紙: fibres and speckle on warm paper (256², shared by the shoji, the scroll and the plaques)
export function washiCanvas() {
  if (washiCache) return washiCache;
  const c = canvas(256, 256), g = c.getContext('2d'), r = makeRng(31);
  g.fillStyle = '#f3e6c8'; g.fillRect(0, 0, 256, 256);
  const img = g.getImageData(0, 0, 256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 14;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n * 0.8;
  }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < 400; i++) {
    const x = r() * 256, y = r() * 256, a = r() * Math.PI * 2, l = 4 + r() * 22;
    g.strokeStyle = `rgba(${150 + r() * 60 | 0},${130 + r() * 50 | 0},${95 + r() * 40 | 0},${0.08 + r() * 0.18})`;
    g.lineWidth = 0.4 + r() * 0.8;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + 0.5) * l * 0.5, y + Math.sin(a + 0.5) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  washiCache = c;
  return c;
}

export function washiTexture(repeat = 1) {
  const t = new THREE.CanvasTexture(washiCanvas());
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// three-step toon ramp
export function toonRamp(steps = [70, 150, 255]) {
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
}

// soft radial glow (sparks, floor contact, dust)
export function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 64) {
  const c = canvas(size, size), g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 濡羽 floor: boards 0.18 m wide with grain, slightly varied
export function floorTexture() {
  const c = canvas(512, 512), g = c.getContext('2d'), r = makeRng(5);
  const boards = 8 / 0.18 / 4;   // the texture repeats 4× across 8 m
  const bw = 512 / boards;
  for (let i = 0; i < boards + 1; i++) {
    const v = 22 + r() * 9;
    g.fillStyle = `rgb(${v},${v + 4},${v + 12})`;
    g.fillRect(i * bw, 0, bw, 512);
    for (let k = 0; k < 14; k++) {
      g.strokeStyle = `rgba(0,0,0,${0.08 + r() * 0.12})`; g.lineWidth = 0.6 + r();
      const x = i * bw + r() * bw;
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + r() * 4 - 2, 170, x + r() * 4 - 2, 340, x + r() * 4 - 2, 512); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(i * bw, 0, 1.5, 512);
    const seam = r() * 512; g.fillRect(i * bw, seam, bw, 1.2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 円相: a brush-drawn ring (alpha in red channel is not needed: we draw white on transparent)
export function ensoTexture() {
  const c = canvas(256, 256), g = c.getContext('2d'), r = makeRng(11);
  g.translate(128, 128);
  for (let k = 0; k < 40; k++) {
    g.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.08})`;
    g.lineWidth = 6 + r() * 14;
    const rad = 96 + (r() - 0.5) * 10;
    g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 9;
  g.beginPath(); g.arc(0, 0, 98, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
