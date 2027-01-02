// courses/forest/hero.js — our own models (tools/blender/courses/forest/*.py) as geometry for the kit's solid material: colour with
// baked shade in _COL (sRGB), surface / gloss / metal / glow in _SURF. One material for all of them; surfaces are laid on from three sides.
import * as THREE from 'three';
import { modelParts, solidMaterial, Shape } from '../../track/kit/index.js';
import { mod } from '../../engine/util.js';

const cache = new Map(), c = new THREE.Color();
export function heroGeo(file, node) {
  const key = file + '|' + node; if (cache.has(key)) return cache.get(key);
  const src = modelParts(`courses/forest/${file}.glb`, { node })[0].geo, C = src.attributes._col, n = C.count, g = new THREE.BufferGeometry(), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.setRGB(C.getX(i), C.getY(i), C.getZ(i), THREE.SRGBColorSpace).toArray(col, i * 3);
  g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSurf', src.attributes._surf); g.setIndex(src.index);
  cache.set(key, g); return g;
}
export const wood = (K) => solidMaterial(K, { tri: true, glow: 1.25, detail: 1.5 });
/** a model with its far version at some places */
export function hero(K, file, node, spots, { near = 80, far = Infinity, mat = wood(K), ...o } = {}) { return K.place([heroGeo(file, node), heroGeo(file, node + '_far')], spots, { to: [near, far], name: node, mat, ...o }); }

/** paper lanterns on lines: spans [[[x, y, z], [x, y, z]] …]; near ones round, far ones a few faces */
export function lanterns(K, spans, { gap = 2.9, sag = 1.5, size = 1, colors = ['#ff9c3e', '#ff8238', '#ffa648', '#ff7fb0'], name = 'lanterns' } = {}) {
  const spots = [], lines = [], make = (seg, P) => { const s = new Shape(); s.lathe(P, { c: '#ffffff', glow: 0.62, seg }); if (seg > 8) s.lathe([[0.11, 0], [0.12, 0.06]], { c: '#5a3a34', seg: 8 }).lathe([[0.13, 0.76], [0.1, 0.84], [0, 0.86]], { c: '#5a3a34', seg: 8 }).lathe([[0, -0.34], [0.05, -0.28], [0.02, 0]], { c: '#ffd45a', glow: 0.3, seg: 5 }); return s; };
  for (const [a, b] of spans) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], n = Math.max(2, Math.floor(L / gap)); lines.push(Array.from({ length: 9 }, (_, i) => new THREE.Vector3(...at(i / 8))));
    for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n); spots.push({ x: p[0], y: p[1] - 0.95 * size, z: p[2], s: size, ry: i, c: colors[spots.length % colors.length] }); }
  }
  K.cables(lines, { points: true, color: '#caa07a', r: 0.02 });
  return K.place([make(12, [[0.12, 0], [0.30, 0.1], [0.40, 0.3], [0.40, 0.46], [0.30, 0.68], [0.13, 0.78]]), make(8, [[0.12, 0], [0.37, 0.18], [0.39, 0.50], [0.13, 0.78]])], spots, { to: [34, 230], name, glow: 0.95, cast: false });
}

/** push a spot away from the road until something that reaches so far round it stays behind the fence (bends come closer than you think) */
export function clear(K, s, reach) { for (let i = 0; i < 40 && K.offRoad(s.x, s.z) < reach * (s.s ?? 1); i++) { const e = 1.5, gx = K.offRoad(s.x + e, s.z) - K.offRoad(s.x - e, s.z), gz = K.offRoad(s.x, s.z + e) - K.offRoad(s.x, s.z - e), l = Math.hypot(gx, gz) || 1; s.x += (gx / l) * 0.6; s.z += (gz / l) * 0.6; } return s; }

/** a place beside the road: lap fraction, metres outside the wall (off < 0: left, > 0: right). ry looks at the road; lap: for the wake */
export function beside(K, f, off, o = {}) {
  const t = K.ctx.track, p = mod(f, 1) * t.N, k = Math.round(p) % t.N, s = Math.sign(off), v = t.pointAt(p, s * t.wallD(k) + off), R = t.R[k];
  return { x: v.x, z: v.z, ry: Math.atan2(-s * R.x, -s * R.z) + (o.turn || 0), lap: mod(f, 1), s: o.s ?? 1, side: s, ...(o.y !== undefined ? { y: o.y } : {}) };
}
