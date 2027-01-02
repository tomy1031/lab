// track/road/markings.js — single painted things on the road: the chequered line, the grid boxes, arrows before sharp bends,
// zebra crossings. One mesh, one texture (an atlas drawn here), laid on the surface with a depth offset and worn like the lines.
// (Lines that run along the whole road are drawn in the road shader: surface.js.)
import * as THREE from 'three';
import { canvasTexture, clamp, mod } from '../../engine/util.js';
import { bindMask, patchable } from './surface.js';

// atlas cells of 256 px in a 1024 px square: name → [column, row, width, height]
const CELL = { solid: [3, 3, 1, 1], right: [0, 0, 1, 2], left: [1, 0, 1, 2], ahead: [2, 0, 1, 2], star: [3, 0, 1, 1], soft: [3, 1, 1, 1], n1: [0, 2, 1, 1], n2: [1, 2, 1, 1], n3: [2, 2, 1, 1], n4: [3, 2, 1, 1], n5: [0, 3, 1, 1], n6: [1, 3, 1, 1], n7: [2, 3, 0.5, 1], n8: [2.5, 3, 0.5, 1] };
let atlas = null;
function atlasTexture() {
  if (atlas) return atlas;
  atlas = canvasTexture(1024, (c, s) => {
    c.clearRect(0, 0, s, s); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.lineCap = 'butt';
    const at = (n, f) => { const [x, y, w, h] = CELL[n]; c.save(); c.beginPath(); c.rect(x * 256 + 2, y * 256 + 2, w * 256 - 4, h * 256 - 4); c.clip(); c.translate(x * 256, y * 256); f(w * 256, h * 256); c.restore(); };
    at('solid', (w, h) => c.fillRect(0, 0, w, h));
    const bent = (w, h, m) => { c.save(); if (m) { c.translate(w, 0); c.scale(-1, 1); } c.lineWidth = 46; c.beginPath(); c.moveTo(78, h - 20); c.lineTo(78, 236); c.quadraticCurveTo(78, 148, 150, 148); c.stroke(); c.beginPath(); c.moveTo(140, 62); c.lineTo(240, 148); c.lineTo(140, 234); c.fill(); c.restore(); };
    at('right', (w, h) => bent(w, h, false)); at('left', (w, h) => bent(w, h, true));
    at('ahead', (w, h) => { c.fillRect(w / 2 - 23, 190, 46, h - 210); c.beginPath(); c.moveTo(w / 2, 24); c.lineTo(w / 2 + 88, 214); c.lineTo(w / 2 - 88, 214); c.fill(); });
    at('star', (w) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? w * 0.2 : w * 0.44; c.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); } c.closePath(); c.lineWidth = 18; c.stroke(); c.fill(); });
    at('soft', (w) => { const q = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); });
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 1; i <= 8; i++) at('n' + i, (w, h) => { c.save(); c.translate(w / 2, h / 2 + 12); c.scale(i > 6 ? 0.8 : 1.25, 1); c.font = '900 230px "M PLUS Rounded 1c", "Arial Black", sans-serif'; c.fillText(String(i), 0, 0); c.restore(); });
  }, { repeat: false });
  atlas.userData.shared = true;
  return atlas;
}

class Decals {
  constructor(tr) { this.tr = tr; this.pos = []; this.nor = []; this.uv = []; this.col = []; this.rd = []; this.idx = []; this.c = new THREE.Color(); this.v = new THREE.Vector3(); }
  // a rectangle w across × l along, its middle at road position (p, d), turned by yaw, following the road's bends and slopes
  add(cell, p, d, w, l, color, { yaw = 0, glow = 0, wear = 1, nx = 0 } = {}) {
    const tr = this.tr, [cx, cy, cw, ch] = CELL[cell], ny = Math.max(1, Math.ceil(l / 1.4)), mx = nx || Math.max(1, Math.ceil(w / 4)), o = this.pos.length / 3, c = Math.cos(yaw), s = Math.sin(yaw), q = this.c.set(color);
    const m = 3 / 1024;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= mx; i++) {
      const x = (i / mx - 0.5) * w, z = (j / ny - 0.5) * l, D = d + x * c + z * s, S = p + (z * c - x * s) / tr.step;
      tr.pointAt(S, D, this.v); const U = tr.U[mod(Math.round(S), tr.N)];
      this.pos.push(this.v.x + U.x * 0.012, this.v.y + U.y * 0.012, this.v.z + U.z * 0.012); this.nor.push(U.x, U.y, U.z);
      this.uv.push((cx + (i / mx) * cw) / 4 * (1 - 2 * m) + m, 1 - ((cy + (1 - j / ny) * ch) / 4 * (1 - 2 * m) + m));
      this.col.push(q.r, q.g, q.b); this.rd.push(D, S * tr.step, glow, wear);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < mx; i++) { const a = o + j * (mx + 1) + i, b = a + 1, e = a + mx + 1, f = e + 1; this.idx.push(a, b, e, b, f, e); }
  }
  mesh() {
    if (!this.idx.length) return null;
    const G = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    G.setAttribute('position', F(this.pos, 3)); G.setAttribute('normal', F(this.nor, 3)); G.setAttribute('uv', F(this.uv, 2)); G.setAttribute('color', F(this.col, 3)); G.setAttribute('aRd', F(this.rd, 4)); G.setIndex(this.idx);
    const u = { tWear: { value: null } }; bindMask(u.tWear, 'wear');
    const m = new THREE.MeshStandardMaterial({ map: atlasTexture(), vertexColors: true, roughness: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    patchable(m, (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRd; varying vec4 vRd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRd = aRd;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tWear; varying vec4 vRd;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec3 w1 = texture2D(tWear, vRd.xy / 12.0).rgb; float w2 = texture2D(tWear, vRd.yx / 4.0).b;
            diffuseColor.a *= 1.0 - vRd.w * clamp(smoothstep(0.45, 0.85, w2) * 0.85 + w1.r * 0.9, 0.0, 1.0); diffuseColor.rgb *= 0.84 + 0.16 * w1.b; }`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vRd.z;');
    }, () => 'roaddecal');
    const mesh = new THREE.Mesh(G, m); mesh.receiveShadow = true; mesh.name = 'road-markings'; mesh.renderOrder = -5;
    return mesh;
  }
}

// where a race puts its karts: slot i stands 3.5 + 3.3 i metres behind the line, left and right in turn (race/race.js)
export const gridSlot = (tr, i) => ({ back: 3.5 + i * 3.3, d: (i % 2 === 0 ? -1 : 1) * tr.HW[0] * 0.38 });

export function buildMarkings(tr, m, corners) {
  if (!m) return null;
  const D = new Decals(tr), s = 1 / tr.step, side = m.side || {}, white = m.paint || '#f4f2ec', glow = m.paintGlow ?? (side.glow ? 0.25 : 0), wear = m.wear ?? 0.6;
  // chequered line: three rows of squares
  if (m.start !== false) {
    const W = tr.HW[0] * 2, n = Math.max(12, Math.round(W / 0.85) & ~1), q = W / n;
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) D.add('solid', (r - 1) * q * s, (i + 0.5) * q - W / 2, q, q, (i + r) % 2 ? '#15161a' : '#f7f6f2', { wear: wear * 0.55, glow: (i + r) % 2 ? 0 : glow });
    for (const z of [-1.5 * q - 0.22, 1.5 * q + 0.22]) D.add('solid', z * s, 0, W, 0.13, white, { wear: wear * 0.7, nx: 6, glow });
  }
  // grid boxes: an open bracket in front of each kart, its number behind
  if (m.grid !== false) for (let i = 0; i < 8; i++) {
    const g = gridSlot(tr, i), f = -(g.back - 1.75) * s, c = i === 0 ? (m.gridFirst || '#ffc93a') : white, o = { wear: wear * 0.8, glow };
    D.add('solid', f, g.d, 2.5, 0.16, c, o);
    for (const e of [-1, 1]) D.add('solid', f - 0.62 * s, g.d + e * 1.17, 0.16, 1.1, c, o);
    D.add('n' + (i + 1), -(g.back + 2.35) * s, g.d - 0.0, 0.75 * (i > 5 ? 1 : 1), 0.95, c, o);
  }
  // arrows before the sharp bends, one in each lane
  if (m.arrows !== false) for (const c of corners) {
    if (c.r > 60) continue;
    for (let j = 0; j < 3; j++) {
      const p = c.k0 - (12 + j * 11) * s, k = mod(Math.round(p), tr.N); if (Math.abs(tr.curv[k]) > 1 / 70 || Math.min(k, tr.N - k) < 24 * s) continue;
      for (const l of [-0.5, 0.5]) D.add(c.dir > 0 ? 'right' : 'left', p, l * tr.HW[k], 1.55, 3.9, m.arrowColor || white, { wear, glow });
    }
  }
  for (const f of m.zebra || []) {
    const p = f * tr.N, w = tr.HW[mod(Math.round(p), tr.N)], n = Math.round((w * 2 - 1.4) / 1.1) | 1, q = (w * 2 - 1.4) / n;
    for (let i = 0; i < n; i += 2) D.add('solid', p, (i + 0.5) * q - w + 0.7, q, 3.4, white, { wear });
    for (const z of [-3.2, 3.2]) D.add('solid', p + z * s, clamp(0, 0, 0), w * 2 - 1.4, 0.3, white, { wear, nx: 6 });
  }
  return D.mesh();
}
