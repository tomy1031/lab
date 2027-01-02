// js/track/terrain.js — Continuous 3D sculpted heightfield terrain fitted seamlessly to each Cambodia circuit
// Single draw call with vertex-color biome blending + procedural ground texture (Quest 3S 72fps friendly).
import * as THREE from 'three';
import { getGroundTexture } from '../engine/textures.js';

function fbm(x, z) {
  return (
    Math.sin(x * 0.0055) * Math.cos(z * 0.0055) * 0.55 +
    Math.sin(x * 0.013 + z * 0.009) * 0.28 +
    Math.cos(x * 0.029 - z * 0.023) * 0.12 +
    Math.sin(x * 0.058 + z * 0.047) * 0.05
  );
}

const SEGS = 116;
const SIZE = 2200;

// Grid lines crowd together around the track (about 8 m apart) and thin out towards the mountains
function gridLine(t, lo, hi) {
  const mid = (lo + hi) / 2, core = (hi - lo) / 2 + 45, u = t * 2 - 1, a = Math.abs(u);
  const k = 0.66;
  const d = a < k ? (a / k) * core : core + (SIZE / 2 - core) * ((a - k) / (1 - k)) ** 1.7;
  return mid + Math.sign(u) * d;
}

export function buildTerrain(spline, course) {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGS, SEGS);
  geo.rotateX(-Math.PI / 2);
  const b = spline.bounds;

  // Downsampled track spine points for fast distance queries
  const trackPts = [];
  for (let i = 0; i < spline.N; i += 2) {
    const s = spline.samples[i];
    trackPts.push({ x: s.pos.x, y: s.pos.y, z: s.pos.z, w: s.width * 0.5 + 3.4, rx: s.right.x, ry: s.right.y, rz: s.right.z });
  }

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color();
  const cMid = new THREE.Color();
  const cHigh = new THREE.Color();
  const tmpCol = new THREE.Color();

  // Real ground colours; the texture below only adds light and dark patches to them
  if (course.theme === 'bokor') {
    cLow.set('#4c6b3a'); cMid.set('#5f7a46'); cHigh.set('#7f8568');
  } else if (course.theme === 'cyber') {
    cLow.set('#071022'); cMid.set('#0b1a36'); cHigh.set('#143058');
  } else if (course.theme === 'angkor') {
    cLow.set('#6f8040'); cMid.set('#7d8a48'); cHigh.set('#6d7848');
  } else if (course.theme === 'kampot') {
    cLow.set('#5f8f38'); cMid.set('#6f9540'); cHigh.set('#4a7a52');
  } else {
    // Phnom Penh riverside grass & earth
    cLow.set('#5d6b45'); cMid.set('#6d7450'); cHigh.set('#7d7458');
  }

  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = gridLine((i % (SEGS + 1)) / SEGS, b.minX, b.maxX);
    const z = gridLine(Math.floor(i / (SEGS + 1)) / SEGS, b.minZ, b.maxZ);
    pos.setX(i, x);
    pos.setZ(i, z);
    uv.setXY(i, x / 38, z / 38);

    // Find nearest point on track spine
    let bestD2 = Infinity;
    let nearY = 0;
    let lowY = Infinity;
    let roadHalf = 14;
    for (let k = 0; k < trackPts.length; k++) {
      const p = trackPts[k];
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        const side = Math.max(-p.w, Math.min(p.w, dx * p.rx + dz * p.rz));
        nearY = p.y + side * p.ry; // follows the banking
        roadHalf = p.w;
      }
      if (d2 < (p.w + 9) * (p.w + 9)) lowY = Math.min(lowY, p.y + Math.max(-p.w, Math.min(p.w, dx * p.rx + dz * p.rz)) * p.ry);
    }
    const dist = Math.sqrt(bestD2);

    // Natural biome height far from road
    const n = fbm(x, z);
    let naturalY = -1.2;

    if (course.theme === 'bokor') {
      // Dramatic mountain ridge & deep coastal valley dropping toward sea of clouds
      const ridge = Math.max(0, 1 - dist / 460);
      naturalY = -18 + ridge * 36 + n * 48 + Math.max(0, (dist - 220) * 0.14) * (n > -0.1 ? 1 : -0.7);
    } else if (course.theme === 'kampot') {
      // Flat coastal plain & river basin surrounded by towering Elephant Mountains in the distance
      const mtnRing = Math.min(1.55, Math.max(0, (dist - 210) / 380));
      naturalY = -1.1 + n * 3.5 + Math.pow(mtnRing, 1.8) * (75 + n * 55);
      // Carve Kampot River bed to the west
      if (x < -55 && x > -230) naturalY = Math.min(naturalY, -4.5);
      else { // the hills rise gently from both banks
        const t = Math.min(1, (x <= -230 ? -230 - x : x + 55) / 190);
        naturalY = -1.6 + (naturalY + 1.6) * t * t * (3 - 2 * t);
      }
    } else if (course.theme === 'phnompenh') {
      // Flat urban riverfront with Mekong basin to the west and gentle distant hills across the river
      naturalY = -0.9 + n * 2.2;
      if (x < -45) {
        const riverDepth = Math.sin(Math.min(1, (-45 - x) / 480) * Math.PI) * -6.5;
        naturalY = Math.min(naturalY, riverDepth);
      }
    } else if (course.theme === 'angkor') {
      // Sacred Angkor moat depression around (175, -175) & gentle jungle hills around outer rim
      const mdx = x - 175, mdz = z + 175;
      if (Math.abs(mdx) < 135 && Math.abs(mdz) < 110) {
        naturalY = -3.8; // carved moat basin
      } else {
        const outerHills = Math.max(0, (dist - 190) / 320);
        naturalY = -0.9 + n * 4.5 + Math.pow(outerHills, 1.5) * (32 + n * 26);
      }
    } else if (course.theme === 'cyber') {
      // Deep glowing cyber canyon under elevated neon highway
      naturalY = -6.5 + n * 8.0;
    }

    for (const f of course.flats || []) { // levelled ground for buildings and salt pans: [x, z, half width, half depth, y]
      const out = Math.max(Math.abs(x - f[0]) - f[2], Math.abs(z - f[1]) - f[3], 0);
      if (out < 40) { const t = out / 40, k = t * t * (3 - 2 * t); naturalY = f[4] * (1 - k) + naturalY * k; }
    }

    // Smooth blend from track roadbed to natural terrain so the road NEVER clips into terrain
    let y;
    if (course.theme === 'cyber') {
      // Elevated cyber viaduct floats dramatically above neon canyon
      y = Math.min(naturalY, nearY - 2.2);
    } else {
      const clearDist = roadHalf + 9; // one grid cell past the rail
      const blendDist = course.theme === 'bokor' ? 46 : 40;
      if (dist <= clearDist) {
        y = Math.min(nearY, lowY) - 0.36;
      } else if (dist < clearDist + blendDist) {
        const t = (dist - clearDist) / blendDist;
        const s = t * t * (3 - 2 * t);
        y = (nearY - 0.36) * (1 - s) + naturalY * s;
      } else {
        y = naturalY;
      }
    }

    pos.setY(i, y);

    // Biome vertex coloring based on elevation & noise
    const hNorm = Math.max(0, Math.min(1, (y + 5) / 45));
    if (hNorm < 0.45) tmpCol.lerpColors(cLow, cMid, hNorm / 0.45);
    else tmpCol.lerpColors(cMid, cHigh, (hNorm - 0.45) / 0.55);
    const shade = 0.8 + (n * 0.5 + 0.5) * 0.3 + (Math.sin(x * 0.21 + z * 0.13) * Math.sin(z * 0.17 - x * 0.09)) * 0.07;
    colors[i * 3] = tmpCol.r * shade;
    colors[i * 3 + 1] = tmpCol.g * shade;
    colors[i * 3 + 2] = tmpCol.b * shade;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: getGroundTexture(course.theme),
    vertexColors: true,
    roughness: course.isCyber ? 0.38 : 0.92,
    metalness: course.isCyber ? 0.45 : 0.02,
  });

  // Height of the ground at x, z: buildings are set down on it
  const xs = [], zs = [];
  for (let i = 0; i <= SEGS; i++) { xs.push(pos.getX(i)); zs.push(pos.getZ(i * (SEGS + 1))); }
  geo.userData.heightAt = (x, z) => {
    let i = 0, j = 0;
    while (i < SEGS - 1 && xs[i + 1] < x) i++;
    while (j < SEGS - 1 && zs[j + 1] < z) j++;
    const u = (x - xs[i]) / (xs[i + 1] - xs[i]), v = (z - zs[j]) / (zs[j + 1] - zs[j]);
    const h = (a, b) => pos.getY(b * (SEGS + 1) + a);
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'SculptedTerrain';
  return mesh;
}
