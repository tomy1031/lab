// js/geo.js — small geometry helpers and the low-poly models (trees, rocks, ice, snowmen, hares, huts,
// balloons, the board, canvas textures).
import * as THREE from 'three';

// merge geometries (each with an optional flat colour) into one non-indexed BufferGeometry with vertex colours
export function merge(parts) {
  const geos = parts.map(([g, color, m]) => {
    let x = g.index ? g.toNonIndexed() : g.clone();
    if (m) x.applyMatrix4(m);
    if (!x.attributes.normal) x.computeVertexNormals();
    if (color !== undefined && color !== null) {
      const c = new THREE.Color(color);
      const n = x.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
      x.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }
    return x;
  });
  let n = 0;
  for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + g.attributes.position.count) * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
export { M };

// flat-shade a geometry and colour each face by a function of its centre and normal
export function facet(g, color) {
  const x = g.index ? g.toNonIndexed() : g;
  x.computeVertexNormals();
  const p = x.attributes.position, n = x.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    color(c, { x: cx, y: cy, z: cz }, { x: n.getX(i), y: n.getY(i), z: n.getZ(i) }, i / 3);
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b; }
  }
  x.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return x;
}
const lcg = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

// a snow-laden fir: tiers of drooping boughs, each with a heavy cap of snow
export function treeGeometry(tint = '#2f6a4a', seed = 1, tiers = 4, N = 8) {
  const green = new THREE.Color(tint), r = lcg(seed * 97 + 5);
  const parts = [[new THREE.CylinderGeometry(0.09, 0.17, 1.3, 5), '#4d3526', M(0, 0.65, 0)]];
  for (let i = 0; i < tiers; i++) {
    const k = i / tiers, R = 1.75 * (1 - k * 0.78), h = 1.55 - k * 0.45, y = 0.75 + i * (3.6 / tiers);
    const rot = r() * 3;
    // a bough ring: tips alternate long and short and droop
    const tip = [], inner = [];
    for (let j = 0; j < N * 2; j++) {
      const a = rot + (j / (N * 2)) * Math.PI * 2, q = j % 2 ? 0.66 : 1, jit = 0.9 + r() * 0.2;
      tip.push([Math.cos(a) * R * q * jit, y - (j % 2 ? 0 : 0.22), Math.sin(a) * R * q * jit]);
      inner.push([Math.cos(a) * R * q * 0.56 * jit, y + h * 0.42, Math.sin(a) * R * q * 0.56 * jit]);
    }
    const top = [0, y + h, 0], low = [0, y + 0.28, 0], g = [], sn = [];
    const tri = (arr, a, b, c) => arr.push(...a, ...b, ...c);
    for (let j = 0; j < N * 2; j++) {
      const j2 = (j + 1) % (N * 2);
      tri(g, tip[j], inner[j], inner[j2]); tri(g, tip[j], inner[j2], tip[j2]);
      tri(g, tip[j2], low, tip[j]);
      const up = (v) => [v[0] * 1.04, v[1] + 0.05, v[2] * 1.04];
      tri(sn, up(inner[j]), top, up(inner[j2]));
      if (j % 2 === 0) { const m = [(tip[j][0] + inner[j][0]) / 2, (tip[j][1] + inner[j][1]) / 2 + 0.08, (tip[j][2] + inner[j][2]) / 2]; const pj = (j + N * 2 - 1) % (N * 2); tri(sn, m, up(inner[pj]), up(inner[j])); tri(sn, m, up(inner[j]), up(inner[j2])); }
    }
    const mk = (arr) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3)); return q; };
    const shade = 0.72 + k * 0.4;
    parts.push([facet(mk(g), (c, p, n) => c.copy(green).multiplyScalar(n.y < 0 ? 0.42 : shade * (0.85 + 0.3 * Math.hypot(p.x, p.z) / R))), null]);
    parts.push([facet(mk(sn), (c) => c.set('#ffffff').multiplyScalar(0.97)), null]);
  }
  return merge(parts);
}

// the same fir from far away: three green cones with snow on them (36 triangles)
export function farTreeGeometry(tint = '#2f6a4a') {
  const green = new THREE.Color(tint).multiplyScalar(0.85), parts = [];
  for (let i = 0; i < 3; i++) {
    const R = 1.5 * (1 - i * 0.26), y = 0.75 + i * 1.25;
    parts.push([new THREE.ConeGeometry(R, 2.0, 6, 1, true), green, M(0, y + 0.85, 0, 0, i)], [new THREE.ConeGeometry(R * 0.62, 1.25, 6, 1, true), '#f4f8ff', M(0, y + 1.28, 0, 0, i)]);
  }
  return merge(parts);
}

// three snowballs, a carrot, a scarf, a bucket for a hat
export function snowmanGeometry() {
  const ball = (r) => new THREE.IcosahedronGeometry(r, 1);
  return merge([
    [ball(0.74), '#f7faff', M(0, 0.55, 0)], [ball(0.52), '#fbfdff', M(0, 1.35, 0)], [ball(0.37), '#ffffff', M(0, 1.98, 0)],
    [new THREE.ConeGeometry(0.07, 0.42, 5), '#ff8a2a', M(0, 1.98, 0.5, Math.PI / 2)],
    [new THREE.SphereGeometry(0.05, 5, 4), '#1b2030', M(-0.13, 2.08, 0.33)], [new THREE.SphereGeometry(0.05, 5, 4), '#1b2030', M(0.13, 2.08, 0.33)],
    [new THREE.TorusGeometry(0.36, 0.09, 5, 10), '#e0364f', M(0, 1.68, 0, Math.PI / 2)], [new THREE.BoxGeometry(0.16, 0.5, 0.08), '#e0364f', M(0.18, 1.42, 0.46, -0.15)],
    [new THREE.CylinderGeometry(0.2, 0.28, 0.4, 8), '#3a78d8', M(0, 2.42, 0, 0, 0, 0.12)],
    [new THREE.CylinderGeometry(0.02, 0.03, 0.8, 4), '#5a3c28', M(-0.75, 1.55, 0, 0, 0, 1.0)], [new THREE.CylinderGeometry(0.02, 0.03, 0.8, 4), '#5a3c28', M(0.75, 1.55, 0, 0, 0, -1.0)],
  ]);
}

// a snow hare, sitting (it faces +z)
export function hareGeometry() {
  const b = (r) => new THREE.IcosahedronGeometry(r, 1);
  const body = b(0.3); body.scale(0.85, 0.85, 1.2);
  const ear = new THREE.ConeGeometry(0.06, 0.42, 5);
  return merge([
    [body, '#ffffff', M(0, 0.28, 0)], [b(0.19), '#ffffff', M(0, 0.55, 0.28)], [b(0.1), '#ffffff', M(0, 0.3, -0.38)],
    [ear, '#ffe3e6', M(-0.08, 0.88, 0.2, -0.25, 0, 0.1)], [ear, '#ffe3e6', M(0.08, 0.88, 0.2, -0.25, 0, -0.1)],
    [new THREE.SphereGeometry(0.03, 5, 4), '#22283a', M(-0.12, 0.6, 0.42)], [new THREE.SphereGeometry(0.03, 5, 4), '#22283a', M(0.12, 0.6, 0.42)],
    [new THREE.SphereGeometry(0.03, 5, 4), '#ff8fa3', M(0, 0.54, 0.47)],
  ]);
}

// a mountain hut under a thick roof of snow; windows are listed apart so they can glow
export function cabinGeometry() {
  const W = 6, D = 5, H = 2.9;
  const roof = (w, h, t, y, col) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); s.lineTo(w / 2, -t); s.lineTo(0, h - t); s.lineTo(-w / 2, -t); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: D + 1.2, bevelEnabled: false });
    return [g, col, M(0, y, -(D + 1.2) / 2)];
  };
  const gable = new THREE.Shape(); gable.moveTo(-W / 2, 0); gable.lineTo(0, 2.2); gable.lineTo(W / 2, 0); gable.closePath();
  const parts = [[new THREE.BoxGeometry(W, H + 2, D), '#6e4a33', M(0, H / 2 - 1, 0)], [new THREE.ExtrudeGeometry(gable, { depth: D, bevelEnabled: false }), '#7d563b', M(0, H, -D / 2)],
    roof(W + 1.4, 2.7, 0.25, H - 0.35, '#3d2a22'), roof(W + 1.6, 2.85, 0.5, H + 0.12, '#f8fbff'),
    [new THREE.BoxGeometry(0.8, 2.2, 0.8), '#7a7480', M(1.6, H + 2.1, -1)], [new THREE.BoxGeometry(1, 0.3, 1), '#f8fbff', M(1.6, H + 3.3, -1)],
    [new THREE.BoxGeometry(1.1, 2.1, 0.12), '#3b2519', M(-1.4, 1.05, D / 2 + 0.05)]];
  for (let y = 0.3; y < H; y += 0.45) parts.push([new THREE.BoxGeometry(W + 0.12, 0.09, D + 0.12), '#553726', M(0, y, 0)]);
  const win = [];
  for (const [x, y, z, ry] of [[1.2, 1.5, D / 2 + 0.09, 0], [0, H + 0.75, D / 2 + 0.05, 0], [W / 2 + 0.09, 1.5, 0.9, Math.PI / 2], [-W / 2 - 0.09, 1.5, 0.9, -Math.PI / 2], [W / 2 + 0.09, 1.5, -1.2, Math.PI / 2], [-W / 2 - 0.09, 1.5, -1.2, -Math.PI / 2]]) {
    const k = y > H ? 0.6 : 1;
    parts.push([new THREE.BoxGeometry(1.35 * k, 1.2 * k, 0.06), '#f2ead8', M(x, y, z, 0, ry)]);
    for (const dx of [-0.29, 0.29]) for (const dy of [-0.26, 0.26]) win.push([new THREE.BoxGeometry(0.5 * k, 0.44 * k, 0.1), '#ffd987', M(x + Math.cos(ry) * dx * k, y + dy * k, z - Math.sin(ry) * dx * k, 0, ry)]);
  }
  return { body: merge(parts), windows: merge(win) };
}

// a balloon: drop shape, a knot, a string, and a painted highlight
export function balloonGeometry(r = 0.42) {
  const g = new THREE.SphereGeometry(r, 14, 11);
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = p.getY(i) / r, x = p.getX(i) / r, z = p.getZ(i) / r;
    // brighter up on the left where the light sits, darker below
    const hi = Math.max(0, 1 - Math.hypot(x + 0.42, y - 0.5, z - 0.62) / 0.34), lo = 0.78 + 0.3 * (y * 0.5 + 0.5);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = lo + hi * 2.2;
    const k = y < 0 ? 1 - 0.16 * y * y : 1;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * (y < 0 ? 1.3 : 1.08), p.getZ(i) * k);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return merge([[g, null], [new THREE.ConeGeometry(0.06, 0.09, 6), '#cccccc', M(0, -r * 1.36, 0)], [new THREE.CylinderGeometry(0.007, 0.007, 0.75, 3), '#dfe4f0', M(0, -r * 1.36 - 0.4, 0)]]);
}

export function rockGeometry(seed = 1) {
  let g = new THREE.IcosahedronGeometry(1, 1);
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position;
  const key = (x, y, z) => `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
  const jit = new Map();
  let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < p.count; i++) {
    const k = key(p.getX(i), p.getY(i), p.getZ(i));
    if (!jit.has(k)) jit.set(k, 0.8 + r() * 0.4);
    const f = jit.get(k);
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.72 + 0.25, p.getZ(i) * f);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal, col = new Float32Array(p.count * 3);
  const rock = new THREE.Color('#6d717d'), snow = new THREE.Color('#eef4ff');
  for (let i = 0; i < p.count; i++) {
    const c = n.getY(i) > 0.55 ? snow : rock;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function iceGeometry() {
  const g = new THREE.CylinderGeometry(0.18, 1, 1.45, 6, 3);
  const p = g.attributes.position, r = lcg(11), jit = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
    if (!jit.has(k)) jit.set(k, 0.82 + r() * 0.36);
    p.setXYZ(i, p.getX(i) * jit.get(k), p.getY(i) + 0.72, p.getZ(i) * jit.get(k));
  }
  const lo = new THREE.Color('#5fb8dd'), hi = new THREE.Color('#eafcff');
  return facet(g, (c, q, n) => c.copy(lo).lerp(hi, Math.min(1, Math.max(0, q.y / 1.45 * 0.7 + n.x * 0.25 + 0.1))));
}

export function logGeometry(len) {
  return merge([
    [new THREE.CylinderGeometry(0.2, 0.22, len, 8), '#6b4a32', M(0, 0.2, 0, 0, 0, Math.PI / 2)],
    [new THREE.BoxGeometry(len * 0.98, 0.06, 0.26), '#f4f8ff', M(0, 0.4, 0)],
  ]);
}

// the snowboard: a twin tip with turned-up ends, bindings angled for a duck stance (+15° / −15°)
export function boardGeometry(top = '#ff6a3d', base = '#1d2a4a') {
  const L = 1.56, W = 0.29, r = W / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, -L / 2 + r);
  shape.lineTo(-W / 2, L / 2 - r);
  shape.absarc(0, L / 2 - r, r, Math.PI, 0, true);
  shape.lineTo(W / 2, -L / 2 + r);
  shape.absarc(0, -L / 2 + r, r, 0, Math.PI, true);
  const deck = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false, curveSegments: 10 });
  // lay it flat: shape's y → board's -z (nose toward -z), extrusion → up
  deck.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  const p = deck.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), a = Math.abs(z) - 0.56;
    if (a > 0) p.setY(i, p.getY(i) + a * a * 1.4);
  }
  deck.computeVertexNormals();
  // colour the top by height: the top face gets the graphic colour, edges dark
  const ne = deck.index ? deck.toNonIndexed() : deck;
  const n = ne.attributes.normal, col = new Float32Array(ne.attributes.position.count * 3);
  const ct = new THREE.Color(top), cb = new THREE.Color(base), stripe = new THREE.Color('#ffffff');
  const pp = ne.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const up = n.getY(i) > 0.5;
    const z = pp.getZ(i);
    let c = up ? (Math.abs(z) < 0.08 || Math.abs(Math.abs(z) - 0.45) < 0.035 ? stripe : ct) : cb;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  ne.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const parts = [[ne, null]];
  for (const [z, a] of [[-0.27, 0.26], [0.27, -0.26]]) {
    parts.push([new THREE.BoxGeometry(0.24, 0.03, 0.13), '#20242e', M(0, 0.036, z, 0, a)]);
    parts.push([new THREE.BoxGeometry(0.03, 0.12, 0.14), '#2b303c', M(-0.12, 0.09, z, 0, a)]);
    parts.push([new THREE.BoxGeometry(0.2, 0.02, 0.05), '#ffd166', M(0.01, 0.08, z, 0, a)]);
  }
  return merge(parts);
}

// a soft round dot (glow, snowflake, shadow)
export function dotTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// the snow's surface grain: speckles, faint corduroy and soft drifts, so speed shows in the optic flow
export function snowTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, S, S);
  const r = lcg(7);
  // drifts: long soft shadows across the slope (drawn wrapped so the tile repeats)
  for (let i = 0; i < 34; i++) {
    const px = r() * S, py = r() * S, w = 50 + r() * 130, h = 5 + r() * 14, a = 0.05 + r() * 0.07;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const g = x.createLinearGradient(0, py + oy, 0, py + oy + h);
      g.addColorStop(0, `rgba(120,150,215,${a})`); g.addColorStop(1, 'rgba(120,150,215,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(px + ox, py + oy + h / 2, w, h / 2, 0, 0, 7); x.fill();
    }
  }
  for (let i = 0; i < 5200; i++) {
    const v = 214 + Math.floor(r() * 41);
    x.fillStyle = `rgba(${v - 34},${v - 16},${v},${0.18 + r() * 0.3})`;
    const w = 1 + r() * 2.4;
    x.fillRect(r() * S, r() * S, w, w * 0.8);
  }
  for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(255,255,255,${0.7 + r() * 0.3})`; x.fillRect(r() * S, r() * S, 1.7, 1.7); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// text on a canvas → a texture (signs, banners, HUD)
export function textCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { canvas: c, ctx, tex };
}
export const FONT = '"Noto Sans JP", "Noto Sans CJK JP", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", system-ui, sans-serif';

// wrap Japanese / mixed text to a width
export function wrap(ctx, text, maxW) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    const toks = para.match(/[A-Za-z0-9.,:;%/+\-−×=°()'’!?]+|\s|./gu) || [];
    for (const t of toks) {
      if (ctx.measureText(line + t).width > maxW && line) {
        if (/^[、。）」！？・ー…]/.test(t)) { lines.push(line + t); line = ''; continue; }
        lines.push(line); line = t.trimStart();
      } else line += t;
    }
    lines.push(line);
  }
  return lines;
}
