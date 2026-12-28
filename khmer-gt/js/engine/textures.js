// js/engine/textures.js — High-resolution procedural PBR texture factory (Albedo, Bump, Roughness, Alpha Foliage, Car Livery, Sky)
// Designed for Quest 3S memory & draw-call efficiency while delivering crisp commercial-grade surface detail.
import * as THREE from 'three';

const cache = new Map();

function cached(key, fn) {
  if (cache.has(key)) return cache.get(key);
  const val = fn();
  cache.set(key, val);
  return val;
}

function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return { cv, ctx: cv.getContext('2d') };
}

// Fast deterministic pseudo-random for rich repeatable surface grain
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// 1. Carbon Fiber Weave (Albedo + Roughness/Bump) for splitters, wings, diffusers, cockpit
export function getCarbonTextures() {
  return cached('carbon', () => {
    const { cv, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#14171d';
    ctx.fillRect(0, 0, 256, 256);
    const step = 16;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const alt = ((x / step + y / step) % 2) === 0;
        const g = ctx.createLinearGradient(x, y, x + step, y + step);
        if (alt) {
          g.addColorStop(0, '#2a2f3a');
          g.addColorStop(0.5, '#191d25');
          g.addColorStop(1, '#0e1116');
        } else {
          g.addColorStop(0, '#11141a');
          g.addColorStop(0.5, '#252a34');
          g.addColorStop(1, '#14171f');
        }
        ctx.fillStyle = g;
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
    const map = new THREE.CanvasTexture(cv);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(8, 8);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return { map };
  });
}

// 2. Asphalt (colour + roughness, and what glows on the cyber road). One tile = the road's width x 12 m of road.
export function getAsphaltTextures(course) {
  return cached(`asphalt_${course.id}`, () => {
    const W = 512, H = 512;
    const col = makeCanvas(W, H);
    const rough = makeCanvas(W, H);
    const rc = course.roadColors;

    col.ctx.fillStyle = rc.asphalt;
    col.ctx.fillRect(0, 0, W, H);
    const cImg = col.ctx.getImageData(0, 0, W, H);
    const rImg = rough.ctx.getImageData(0, 0, W, H);
    const cd = cImg.data, rd = rImg.data;
    const TAU = Math.PI * 2;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        // Stones in the tar: fine speckle, a few light ones, soft cloudy wear (tiles along y)
        const fine = hash2(x, y) - 0.5, coarse = hash2(x >> 1, y >> 1) - 0.5;
        const cloud = Math.sin((x / W) * 7 + Math.sin((y / H) * TAU) * 1.4) * 4 + Math.sin((y / H) * TAU * 2 + x * 0.03) * 3;
        const stone = hash2(x >> 1, (y >> 1) + 77) > 0.965 ? 26 : 0;
        const g = fine * 22 + coarse * 18 + cloud + stone;
        cd[i] = Math.max(0, Math.min(255, cd[i] + g));
        cd[i + 1] = Math.max(0, Math.min(255, cd[i + 1] + g));
        cd[i + 2] = Math.max(0, Math.min(255, cd[i + 2] + g));
        let r = 205 + fine * 40;
        if (course.isWet) { // puddles
          const p = Math.sin((x / W) * 9 + Math.cos((y / H) * TAU) * 1.9) * Math.cos((y / H) * TAU * 2 - x * 0.012);
          r = p > 0.2 ? 26 : 96 + g;
        }
        rd[i] = rd[i + 1] = rd[i + 2] = Math.max(16, Math.min(235, r));
        rd[i + 3] = 255;
      }
    }
    col.ctx.putImageData(cImg, 0, 0);
    rough.ctx.putImageData(rImg, 0, 0);

    // Tar seams of old repairs
    if (!course.isCyber) {
      col.ctx.strokeStyle = 'rgba(8, 9, 12, 0.5)';
      col.ctx.lineWidth = 2.5;
      col.ctx.beginPath();
      col.ctx.moveTo(30, 150); col.ctx.bezierCurveTo(120, 162, 190, 138, 262, 154); col.ctx.lineTo(268, 300);
      col.ctx.moveTo(300, 400); col.ctx.bezierCurveTo(360, 388, 430, 410, 484, 398);
      col.ctx.stroke();
    }

    const glow = course.isCyber ? makeCanvas(W, H) : null;
    if (glow) { glow.ctx.fillStyle = '#000'; glow.ctx.fillRect(0, 0, W, H); }
    for (const x of glow ? [col.ctx, glow.ctx] : [col.ctx]) {
      if (course.isCyber) {
        x.fillStyle = 'rgba(0, 240, 255, 0.10)';
        for (let y = 0; y < H; y += 128) x.fillRect(26, y, W - 52, 3);
        x.fillStyle = '#00f0ff';
        x.fillRect(14, 0, 9, H);
        x.fillStyle = '#ff1f7a';
        x.fillRect(W - 23, 0, 9, H);
        x.strokeStyle = 'rgba(0, 240, 255, 0.6)';
        x.lineWidth = 6;
        x.beginPath(); // one arrow per tile, pointing the way you race
        x.moveTo(W / 2 - 26, 300); x.lineTo(W / 2, 216); x.lineTo(W / 2 + 26, 300);
        x.stroke();
      } else {
        x.fillStyle = rc.line;
        x.fillRect(12, 0, 9, H);
        x.fillRect(W - 21, 0, 9, H);
        x.globalAlpha = 0.8;
        x.fillRect(W / 2 - 3, 150, 6, 180); // centre dash: 4 m long, 8 m apart
        x.globalAlpha = 1;
      }
    }
    if (!course.isCyber) { // paint worn down to the stones
      for (let i = 0; i < 900; i++) {
        col.ctx.fillStyle = rc.asphalt;
        const band = i % 3, bx = band === 0 ? 12 : band === 1 ? W - 21 : W / 2 - 4;
        col.ctx.globalAlpha = 0.5;
        col.ctx.fillRect(bx + hash2(i, 1) * 9, hash2(i, 2) * H, 1 + hash2(i, 3) * 2, 1 + hash2(i, 4) * 4);
      }
      col.ctx.globalAlpha = 1;
    }

    const setup = (c, isColor) => {
      const t = new THREE.CanvasTexture(c);
      t.wrapT = THREE.RepeatWrapping;
      if (isColor) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    return { map: setup(col.cv, true), roughnessMap: setup(rough.cv, false), glow: glow && setup(glow.cv, true) };
  });
}

// Verge between road and rail: packed red earth with weeds, concrete slabs in town, dark plating on the neon highway
export function getVergeTexture(course) {
  return cached(`verge_${course.id}`, () => {
    const { cv, ctx } = makeCanvas(128, 256);
    ctx.fillStyle = course.roadColors.shoulder;
    ctx.fillRect(0, 0, 128, 256);
    const slab = course.theme === 'phnompenh' || course.isCyber;
    for (let i = 0; i < 1400; i++) {
      const x = hash2(i, 5) * 128, y = hash2(i, 6) * 256, k = hash2(i, 7);
      ctx.fillStyle = k > 0.5 ? 'rgba(255,240,215,0.10)' : 'rgba(20,10,5,0.14)';
      ctx.fillRect(x, y, 1 + k * 3, 1 + k * 3);
    }
    if (slab) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(0, 0, 128, 3);
      ctx.fillRect(0, 128, 128, 2);
      if (course.isCyber) { ctx.fillStyle = 'rgba(0,240,255,0.5)'; ctx.fillRect(40, 60, 48, 6); }
    } else {
      for (let i = 0; i < 260; i++) { // weeds, thicker towards the rail (u = 0)
        const x = hash2(i, 8) ** 2 * 120, y = hash2(i, 9) * 256;
        ctx.fillStyle = i % 2 ? '#5f7a35' : '#4b6a2c';
        ctx.fillRect(x, y, 2 + hash2(i, 10) * 4, 2);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  });
}

// 3. Angkor Weathered Sandstone & Bas-Relief Carving PBR Texture
export function getAngkorStoneTextures(cyber = false) {
  return cached(`angkor_stone_${cyber ? 'cyber' : 'classic'}`, () => {
    const W = 512, H = 512;
    const col = makeCanvas(W, H);
    const bump = makeCanvas(W, H);

    col.ctx.fillStyle = cyber ? '#0d1526' : '#8a7a62';
    col.ctx.fillRect(0, 0, W, H);
    bump.ctx.fillStyle = '#808080';
    bump.ctx.fillRect(0, 0, W, H);

    // Ashlar stone blocks + Khmer lotus frieze bands
    const rows = 16;
    const rowH = H / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const cols = r % 4 === 0 ? 16 : 6;
      const bw = W / cols;
      const offset = (r % 2) * (bw * 0.5);

      for (let c = -1; c <= cols; c++) {
        const x = c * bw + offset;
        const n = hash2(c + 13, r + 7);
        if (cyber) {
          const lum = 14 + Math.floor(n * 18);
          col.ctx.fillStyle = `rgb(${lum}, ${lum + 10}, ${lum + 26})`;
        } else {
          const baseR = 176 + Math.floor((n - 0.5) * 34);
          const baseG = 158 + Math.floor((n - 0.5) * 30);
          const baseB = 128 + Math.floor((n - 0.5) * 24);
          col.ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        }
        col.ctx.fillRect(x + 2, y + 2, bw - 4, rowH - 4);
        bump.ctx.fillStyle = `rgb(${150 + Math.floor(n * 50)},${150 + Math.floor(n * 50)},${150 + Math.floor(n * 50)})`;
        bump.ctx.fillRect(x + 2, y + 2, bw - 4, rowH - 4);

        // Decorative Khmer lotus petal relief on every 4th row
        if (r % 4 === 0) {
          col.ctx.strokeStyle = cyber ? (r % 8 === 0 ? '#00f0ff' : '#ff1f7a') : 'rgba(54, 43, 30, 0.55)';
          col.ctx.lineWidth = cyber ? 2.5 : 2;
          col.ctx.beginPath();
          col.ctx.arc(x + bw * 0.5, y + rowH * 0.65, rowH * 0.32, Math.PI, 0);
          col.ctx.stroke();
        }
      }

      // Moss / weathering streaks on classic sandstone
      if (!cyber && r % 3 === 1) {
        col.ctx.fillStyle = 'rgba(48, 72, 38, 0.28)';
        col.ctx.fillRect(0, y, W, 6);
      }
    }

    const map = new THREE.CanvasTexture(col.cv);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 2);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(bump.cv);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(2, 2);
    return { map, bumpMap };
  });
}

// One bay of an Angkor gallery: plinth mouldings, balustered windows between pillars, frieze and a ribbed stone roof.
// The lathe towers use it too: their tiers pick up the bands.
export function getGalleryTexture(cyber = false) {
  return cached(`gallery_${cyber ? 'cyber' : 'stone'}`, () => {
    const { cv, ctx } = makeCanvas(256, 256);
    const c = cyber
      ? { wall: '#1b2640', light: '#2f4268', dark: '#060a14', line: '#00d8ff', roof: '#141d33' }
      : { wall: '#b3a184', light: '#d3c3a4', dark: '#3c3226', line: '#8b7a5e', roof: '#8f8570' };
    ctx.fillStyle = c.wall;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = c.roof; // roof
    ctx.fillRect(0, 0, 256, 78);
    ctx.fillStyle = c.light;
    for (let x = 0; x < 256; x += 16) ctx.fillRect(x, 6, 7, 68);
    ctx.fillStyle = c.dark;
    ctx.fillRect(0, 76, 256, 6);
    ctx.fillStyle = c.light; // frieze
    ctx.fillRect(0, 82, 256, 14);
    ctx.fillStyle = c.line;
    for (let x = 4; x < 256; x += 16) { ctx.beginPath(); ctx.arc(x + 4, 95, 6, Math.PI, 0); ctx.fill(); }
    ctx.fillStyle = c.dark; // openings behind the pillars
    ctx.fillRect(0, 98, 256, 92);
    for (let x = 0; x < 256; x += 64) {
      ctx.fillStyle = c.light;
      ctx.fillRect(x + 2, 98, 18, 92);
      ctx.fillStyle = c.wall;
      ctx.fillRect(x + 16, 98, 5, 92);
      if (x % 128) { // window bars
        ctx.fillStyle = cyber ? c.line : c.wall;
        for (let k = 0; k < 4; k++) ctx.fillRect(x + 26 + k * 9, 112, 4, 78);
      }
    }
    ctx.fillStyle = c.light; // plinth steps
    ctx.fillRect(0, 190, 256, 10);
    ctx.fillStyle = c.wall;
    ctx.fillRect(0, 200, 256, 56);
    ctx.fillStyle = c.line;
    for (const y of [204, 218, 236]) ctx.fillRect(0, y, 256, cyber ? 2 : 3);
    if (!cyber) for (let i = 0; i < 900; i++) { // weathering
      ctx.fillStyle = i % 3 === 0 ? 'rgba(52,58,36,0.16)' : i % 3 === 1 ? 'rgba(255,244,214,0.10)' : 'rgba(30,24,18,0.12)';
      ctx.fillRect(hash2(i, 31) * 256, hash2(i, 32) * 256, 2 + hash2(i, 33) * 7, 3 + hash2(i, 34) * 16);
    }
    const map = new THREE.CanvasTexture(cv);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return { map };
  });
}

// 4. Royal Palace Golden Khmer Roof Tile Texture
export function getKhmerRoofTexture() {
  return cached('khmer_roof', () => {
    const { cv, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#c99324';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      for (let x = 0; x < 256; x += 16) {
        const ox = ((y / 16) % 2) * 8;
        ctx.fillStyle = ((x + y) % 32 === 0) ? '#f0c850' : '#d6a02e';
        ctx.beginPath();
        ctx.arc(x + ox, y + 8, 9, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#754d0c';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    // Royal emerald border band
    ctx.fillStyle = '#186a52';
    ctx.fillRect(0, 224, 256, 32);
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(0, 220, 256, 5);
    const map = new THREE.CanvasTexture(cv);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 3);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  });
}

// 5. Modern Skyscraper / Cyber Megastructure Glass Facade Texture
export function getBuildingFacadeTexture(mode = 'twilight') {
  return cached(`facade_${mode}`, () => {
    const W = 256, H = 512;
    const { cv, ctx } = makeCanvas(W, H);
    ctx.fillStyle = mode === 'cyber' ? '#080e1c' : mode === 'colonial' ? '#ebd69e' : mode === 'ruin' ? '#cdb78c' : '#1b2434';
    ctx.fillRect(0, 0, W, H);

    if (mode === 'ruin') {
      // Empty hill-station hotel: arched windows without glass, orange lichen, rain streaks
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = i % 4 === 0 ? 'rgba(186,92,38,0.22)' : i % 4 === 1 ? 'rgba(70,72,58,0.16)' : i % 4 === 2 ? 'rgba(255,244,214,0.16)' : 'rgba(120,96,64,0.18)';
        const r = 5 + hash2(i, 61) * 26;
        ctx.beginPath(); ctx.ellipse(hash2(i, 62) * W, hash2(i, 63) * H, r, r * (0.5 + hash2(i, 64)), 0, 0, 7); ctx.fill();
      }
      for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) {
        const wx = 32 + col * 128, wy = 40 + row * 168;
        ctx.fillStyle = '#e2d3b0';
        ctx.fillRect(wx - 8, wy + 22, 80, 104);
        ctx.beginPath(); ctx.arc(wx + 32, wy + 28, 40, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#1b1d1e';
        ctx.fillRect(wx, wy + 28, 64, 92);
        ctx.beginPath(); ctx.arc(wx + 32, wy + 30, 32, Math.PI, 0); ctx.fill();
        ctx.fillStyle = 'rgba(60,52,38,0.35)';
        ctx.fillRect(wx + 10, wy + 126, 10, 38); ctx.fillRect(wx + 46, wy + 126, 7, 26);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (const y of [2, 170, 338]) ctx.fillRect(0, y, W, 6);
    } else if (mode === 'colonial') {
      // French colonial shophouse with arched shutters & terracotta moldings
      ctx.fillStyle = '#d4bc80';
      ctx.fillRect(0, 0, W, 24);
      ctx.fillRect(0, 248, W, 18);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const wx = 22 + col * 80;
          const wy = 56 + row * 226;
          ctx.fillStyle = '#2d5c4e'; // classic Kampot green shutters
          ctx.fillRect(wx, wy, 52, 130);
          ctx.fillStyle = '#1d3632';
          ctx.fillRect(wx + 8, wy + 10, 36, 110);
          ctx.strokeStyle = '#f5ebd1';
          ctx.lineWidth = 4;
          ctx.strokeRect(wx - 3, wy - 3, 58, 136);
        }
      }
    } else {
      // Glass curtain wall tower with randomized lit office floors
      const cols = 8;
      const rows = 24;
      const cw = W / cols;
      const rh = H / rows;
      for (let r = 0; r < rows; r++) {
        const floorLit = hash2(r, 3) > 0.35;
        for (let c = 0; c < cols; c++) {
          const lit = floorLit && hash2(c * 3, r * 5) > 0.38;
          if (lit) {
            if (mode === 'cyber') {
              const p = hash2(c, r);
              ctx.fillStyle = p > 0.72 ? '#00f0ff' : p > 0.45 ? '#ff2a85' : '#4a88ff';
            } else {
              ctx.fillStyle = hash2(c + 1, r) > 0.5 ? '#ffd68a' : '#ffeed0';
            }
          } else {
            ctx.fillStyle = mode === 'cyber' ? '#0e1930' : '#25324a';
          }
          ctx.fillRect(c * cw + 3, r * rh + 4, cw - 6, rh - 8);
        }
      }
    }
    const map = new THREE.CanvasTexture(cv);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  });
}

// 6. Cut-out leaves: coconut frond, sugar palm fan, broadleaf crown
export function getPalmFrondTexture() {
  return cached('palm_frond', () => {
    const { cv, ctx } = makeCanvas(256, 512);
    for (let i = 0; i < 34; i++) { // leaflets sweep towards the tip; gaps between them let the sky through
      const t = i / 33, y = 500 - t * 470;
      const len = Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI * 0.94) * 118 + 8;
      for (const side of [-1, 1]) {
        ctx.fillStyle = ['#6f9c3c', '#5b8a34', '#7fae48', '#4d7a2e'][(i + (side > 0 ? 1 : 0)) % 4];
        const x1 = 128 + side * len, y1 = y - 34 + hash2(i, side + 3) * 16;
        ctx.beginPath();
        ctx.moveTo(128, y - 12);
        ctx.quadraticCurveTo(128 + side * len * 0.5, y - 34, x1, y1);
        ctx.quadraticCurveTo(128 + side * len * 0.45, y - 4, 128, y + 8);
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#a8b45a';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(128, 512); ctx.lineTo(128, 18); ctx.stroke();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

export function getFanLeafTexture() {
  return cached('fan_leaf', () => {
    const { cv, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#7d9444';
    ctx.fillRect(124, 150, 8, 106);
    for (let i = 0; i < 25; i++) {
      const a = -Math.PI * 1.06 + (i / 24) * Math.PI * 1.12, r = 112 + hash2(i, 60) * 14;
      const w = 0.085;
      ctx.fillStyle = ['#6d9440', '#5c8437', '#7ea54c'][i % 3];
      ctx.beginPath();
      ctx.moveTo(128, 158);
      ctx.lineTo(128 + Math.cos(a - w) * r * 0.72, 158 + Math.sin(a - w) * r * 0.72);
      ctx.lineTo(128 + Math.cos(a) * r, 158 + Math.sin(a) * r);
      ctx.lineTo(128 + Math.cos(a + w) * r * 0.72, 158 + Math.sin(a + w) * r * 0.72);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

export function getFoliageClusterTexture() {
  return cached('foliage_cluster', () => {
    const { cv, ctx } = makeCanvas(512, 512);
    const blobs = [[256, 200, 118], [150, 250, 92], [362, 246, 96], [208, 330, 86], [318, 336, 84], [100, 326, 58], [412, 330, 56], [256, 110, 66]];
    // Back to front: dark hollows first, sunlit leaves on the top of every clump last
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < 620; i++) {
        const [bx, by, br] = blobs[i % blobs.length];
        const a = hash2(i, 1 + pass * 7) * Math.PI * 2, r = Math.sqrt(hash2(i, 2 + pass * 7)) * br;
        const x = bx + Math.cos(a) * r * 1.08, y = by + Math.sin(a) * r * 0.86 - pass * 7;
        const up = (by - y) / br; // -1 underside .. 1 top
        if (pass === 2 && up < 0.05) continue;
        const size = 8 + hash2(i, 3 + pass) * 10;
        const l = (pass === 0 ? 0.42 : pass === 1 ? 0.72 : 1) * (0.86 + up * 0.18 + (hash2(i, 9) - 0.5) * 0.2);
        ctx.fillStyle = `rgb(${Math.round(112 * l)}, ${Math.round(150 * l)}, ${Math.round(62 * l)})`;
        ctx.beginPath();
        ctx.ellipse(x, y, size, size * 0.5, hash2(i, 5 + pass) * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

// 7. Ground: light and dark patches only, the terrain's vertex colours give the colour (tile = 38 m)
export function getGroundTexture(theme) {
  return cached(`ground_${theme === 'cyber' ? 'cyber' : 'soil'}`, () => {
    const { cv, ctx } = makeCanvas(512, 512);
    const cyber = theme === 'cyber';
    ctx.fillStyle = cyber ? '#9aa4b8' : '#d2d2ca';
    ctx.fillRect(0, 0, 512, 512);
    const dab = (x, y, r, style) => { // wraps around the edges
      ctx.fillStyle = style;
      for (const ox of [0, x < r ? 512 : x > 512 - r ? -512 : 0]) for (const oy of [0, y < r ? 512 : y > 512 - r ? -512 : 0]) {
        ctx.beginPath(); ctx.arc(x + ox, y + oy, r, 0, 7); ctx.fill();
      }
    };
    for (let i = 0; i < 90; i++) dab(hash2(i, 51) * 512, hash2(i, 52) * 512, 26 + hash2(i, 53) * 50, i % 2 ? 'rgba(255,250,225,0.05)' : 'rgba(40,46,24,0.05)');
    for (let i = 0; i < 5200; i++) dab(hash2(i, 11) * 512, hash2(i, 17) * 512, 1 + hash2(i, 23) * 3.2, i % 3 ? 'rgba(50,58,30,0.13)' : 'rgba(255,250,214,0.14)');
    if (cyber) {
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.5)';
      ctx.lineWidth = 2;
      for (let g = 0; g < 512; g += 128) {
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 512); ctx.moveTo(0, g); ctx.lineTo(512, g); ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  });
}

// 8. Water Ripple Normal/Bump Texture for Mekong River, Angkor Moat & Kampot River
export function getWaterBumpTexture() {
  return cached('water_bump', () => {
    const { cv, ctx } = makeCanvas(256, 256);
    const img = ctx.createImageData(256, 256);
    const d = img.data;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const w =
          Math.sin(x * 0.14 + Math.cos(y * 0.08) * 1.5) * 0.5 +
          Math.sin(y * 0.22 - x * 0.07) * 0.35 +
          Math.cos((x + y) * 0.18) * 0.15;
        const v = Math.floor(128 + w * 95);
        const i = (y * 256 + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 32);
    return tex;
  });
}

// 9. Soft Radial Contact Shadow Texture (grounds cars firmly on asphalt at near-zero GPU cost!)
export function getContactShadowTexture() {
  return cached('contact_shadow', () => {
    const { cv, ctx } = makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.65)');
    g.addColorStop(0.85, 'rgba(0, 0, 0, 0.20)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(cv);
    return tex;
  });
}

// 10. Soft Additive Glow Halo Sprite (for headlights, tail lights, street lamps, cyber beacons)
export function getGlowTexture(hexColor = '#ffffff') {
  return cached(`glow_${hexColor}`, () => {
    const { cv, ctx } = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, hexColor);
    g.addColorStop(0.6, `${hexColor}44`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

// 11. High-Resolution Procedural HDR-like Equirectangular Sky + Clouds + Atmospheric Sun Scattering (1024x512)
// Used BOTH for the sky dome AND for PMREM environment reflections on car paint!
export function getSkyEquirectTexture(course) {
  return cached(`sky_eq_${course.id}`, () => {
    const W = 1024, H = 512;
    const { cv, ctx } = makeCanvas(W, H);
    const s = course.sky;

    // Rich vertical atmospheric sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0.0, s.top);
    grad.addColorStop(0.30, s.mid);
    grad.addColorStop(0.495, s.horizon);
    grad.addColorStop(0.52, s.ground);
    grad.addColorStop(1.0, '#070a10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Horizon atmospheric haze band
    const haze = ctx.createLinearGradient(0, H * 0.36, 0, H * 0.54);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(0.7, course.isCyber ? 'rgba(0, 229, 255, 0.25)' : 'rgba(255, 225, 180, 0.36)');
    haze.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, H * 0.36, W, H * 0.18);

    // Sun / Mie scattering corona
    if (!course.isCyber) {
      const sunDir = new THREE.Vector3(...s.sunPos).normalize();
      const u = Math.atan2(sunDir.z, sunDir.x) / (Math.PI * 2) + 0.5; // same as three's reflections, so sun, light and shine agree
      const v = 0.5 - Math.asin(Math.max(-1, Math.min(1, sunDir.y))) / Math.PI;
      const sx = u * W;
      const sy = v * H;

      for (const wrap of [-W, 0, W]) {
        const corona = ctx.createRadialGradient(sx + wrap, sy, 4, sx + wrap, sy, 210);
        corona.addColorStop(0.0, '#ffffff');
        corona.addColorStop(0.05, '#fff6e2');
        corona.addColorStop(0.09, `${s.sunColor}cc`);
        corona.addColorStop(0.32, `${s.sunColor}55`);
        corona.addColorStop(1.0, `${s.sunColor}00`);
        ctx.fillStyle = corona;
        ctx.fillRect(0, 0, W, H * 0.55);
      }
    } else {
      // Cyberpunk aurora data ribbons + neon city skyglow
      for (let i = 0; i < 6; i++) {
        const y = 75 + i * 28;
        const g = ctx.createLinearGradient(0, y, W, y + 18);
        g.addColorStop(0, 'rgba(0,240,255,0)');
        g.addColorStop(0.3, i % 2 === 0 ? 'rgba(0,240,255,0.22)' : 'rgba(255,31,122,0.18)');
        g.addColorStop(0.7, i % 2 === 0 ? 'rgba(255,31,122,0.16)' : 'rgba(0,240,255,0.20)');
        g.addColorStop(1, 'rgba(0,240,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, y, W, 14 + (i % 3) * 8);
      }
    }

    // Layered procedural volumetric-feel clouds (lit underside at sunrise/sunset!)
    const cloudCount = course.theme === 'bokor' ? 75 : course.isCyber ? 35 : course.theme === 'kampot' ? 26 : 40;
    for (let i = 0; i < cloudCount; i++) {
      const cx = hash2(i, 31) * W;
      const cy = 62 + hash2(i, 37) * 165;
      const rx = 38 + hash2(i, 41) * 95;
      const ry = 8 + hash2(i, 43) * 20;
      const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
      if (course.isCyber) {
        cg.addColorStop(0, i % 2 === 0 ? 'rgba(0, 195, 255, 0.24)' : 'rgba(180, 30, 120, 0.20)');
        cg.addColorStop(1, 'rgba(10, 16, 36, 0)');
      } else if (course.theme === 'phnompenh' || course.theme === 'angkor') {
        cg.addColorStop(0, 'rgba(255, 224, 178, 0.52)');
        cg.addColorStop(0.55, 'rgba(218, 126, 98, 0.26)');
        cg.addColorStop(1, 'rgba(80, 50, 70, 0)');
      } else {
        cg.addColorStop(0, `rgba(255, 255, 255, ${course.theme === 'kampot' ? 0.5 : 0.4})`);
        cg.addColorStop(0.6, 'rgba(225, 234, 243, 0.16)');
        cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      for (const wrap of [0, cx < rx ? W : cx > W - rx ? -W : null]) { // no seam where the sky closes
        if (wrap === null) continue;
        ctx.save();
        ctx.translate(cx + wrap, cy);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Far hills (or the far city) along the horizon, washed out by the haze in front of them
    const far = new THREE.Color(s.fogColor);
    for (let layer = 0; layer < 2; layer++) {
      const c2 = course.isCyber ? new THREE.Color(layer ? '#070e20' : '#0e1c3a') : far.clone().lerp(new THREE.Color(s.mid), layer ? 0.42 : 0.2).multiplyScalar(layer ? 0.8 : 0.95);
      ctx.fillStyle = `#${c2.getHexString()}`;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.54);
      for (let x = 0; x <= W; x += 4) {
        const u = (x / W) * Math.PI * 2;
        const h = course.isCyber
          ? 8 + Math.floor(hash2(Math.floor(((x % W) + layer * 9) / 14), 99 + layer) * (layer ? 26 : 40))
          : (layer ? 7 : 14) + Math.sin(u * 3 + layer * 2) * 5 + Math.sin(u * 7 + layer) * 3.5 + Math.sin(u * 17 + layer * 4) * 1.6;
        ctx.lineTo(x, H * 0.505 - Math.max(3, h));
      }
      ctx.lineTo(W, H * 0.54);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

// 12. Commercial GT Car Livery + Panel Seams + Racing Number Texture (1024x512)
export function getCarLiveryTexture(carSpec, bodyColor, accentColor, numberStr = '07') {
  const key = `livery_${carSpec.id}_${bodyColor}_${accentColor}_${numberStr}`;
  return cached(key, () => {
    const W = 1024, H = 512;
    const { cv, ctx } = makeCanvas(W, H);
    const isCyber = carSpec.bodyStyle === 'cyber';

    // Base metallic paint
    ctx.fillStyle = bodyColor;
    ctx.fillRect(0, 0, W, H);

    // Subtle metallic flake shimmer
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(hash2(i, 1) * W, hash2(i, 2) * H, 2, 2);
    }

    // Center racing stripe (u around 0.5 corresponds to car centerline top)
    ctx.fillStyle = accentColor;
    ctx.fillRect(W * 0.455, 0, W * 0.09, H);
    ctx.fillStyle = isCyber ? '#ffffff' : 'rgba(255,255,255,0.85)';
    ctx.fillRect(W * 0.445, 0, W * 0.008, H);
    ctx.fillRect(W * 0.547, 0, W * 0.008, H);

    // Side dynamic swoosh livery stripes & correctly oriented door number plates
    // Note: Lofted body UV has U = left(0)->top(0.5)->right(1), V = front(0)->rear(1).
    // Left flank is U ~ 0.14..0.28, Right flank is U ~ 0.72..0.86.
    for (const side of [0, 1]) {
      const sx = side === 0 ? W * 0.16 : W * 0.84;
      const dir = side === 0 ? 1 : -1;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(sx - dir * 24, H * 0.14);
      ctx.lineTo(sx + dir * 68, H * 0.24);
      ctx.lineTo(sx + dir * 52, H * 0.84);
      ctx.lineTo(sx - dir * 32, H * 0.72);
      ctx.closePath();
      ctx.fill();

      // Motorsport door number plate rotated to sit upright along the car's side flank!
      const nx = side === 0 ? W * 0.21 : W * 0.79;
      const ny = H * 0.50;
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(side === 0 ? Math.PI / 2 : -Math.PI / 2);
      ctx.fillStyle = isCyber ? 'rgba(6, 14, 28, 0.94)' : '#f8f9fb';
      ctx.fillRect(-38, -28, 76, 56);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(-38, -28, 76, 56);
      ctx.fillStyle = isCyber ? '#00f0ff' : '#11151d';
      ctx.font = '900 34px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(numberStr, 0, 2);
      // Small sponsor text underneath
      ctx.fillStyle = isCyber ? '#ff2a85' : '#ffffff';
      ctx.font = '800 13px "Orbitron", sans-serif';
      ctx.fillText('KHMER GT', 0, 42);
      ctx.restore();
    }

    // Precision automotive panel lines (hood shut line, door seams, rear deck)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(W * 0.28, H * 0.28); ctx.lineTo(W * 0.72, H * 0.28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W * 0.08, H * 0.36); ctx.lineTo(W * 0.92, H * 0.36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W * 0.08, H * 0.67); ctx.lineTo(W * 0.92, H * 0.67); ctx.stroke();

    // Hood carbon vent grille
    ctx.fillStyle = '#12151c';
    ctx.fillRect(W * 0.41, H * 0.13, W * 0.18, H * 0.08);
    ctx.strokeStyle = isCyber ? '#00f0ff' : 'rgba(255,255,255,0.24)';
    ctx.lineWidth = 2;
    for (let y = H * 0.145; y < H * 0.205; y += 9) {
      ctx.beginPath(); ctx.moveTo(W * 0.42, y); ctx.lineTo(W * 0.58, y); ctx.stroke();
    }

    // Cyber glowing circuit traces on body
    if (isCyber) {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(W * 0.32, H * 0.05); ctx.lineTo(W * 0.32, H * 0.95);
      ctx.moveTo(W * 0.68, H * 0.05); ctx.lineTo(W * 0.68, H * 0.95);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.flipY = false; // the body's V runs nose to tail, like the drawing
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  });
}

// 13. Refined Stadium Grandstand Seating + Distant Crowd Texture (subtle architectural depth, no blocky pixels!)
export function getCrowdTexture() {
  return cached('crowd', () => {
    const { cv, ctx } = makeCanvas(512, 256);
    ctx.fillStyle = '#1b2029';
    ctx.fillRect(0, 0, 512, 256);
    const colors = ['#9c2530', '#c79e46', '#d8dde6', '#2b5294', '#266e5c', '#586273', '#39404d'];
    for (let row = 0; row < 12; row++) {
      const y = row * 21;
      // Concrete tier step shadow
      ctx.fillStyle = '#12161d';
      ctx.fillRect(0, y + 15, 512, 6);
      ctx.fillStyle = '#282f3c';
      ctx.fillRect(0, y, 512, 4);
      for (let x = 4; x < 508; x += 9) {
        if (hash2(x, row) < 0.22) continue;
        ctx.fillStyle = colors[Math.floor(hash2(x + 3, row + 9) * colors.length)];
        ctx.fillRect(x, y + 7, 6, 8);
        ctx.fillStyle = '#cca98e';
        ctx.beginPath();
        ctx.arc(x + 3, y + 5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}
