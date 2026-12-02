// js/game/view/notes-geom.js — the shapes of the 音晶 (sound crystals) and their effects, built once in code.
// All crystals are authored at "radius 1" (object units) and scaled by the collider radius per instance.
// Faceted shapes are non-indexed so every triangle carries its own flat normal.
import * as THREE from 'three';

/** Build a flat-shaded non-indexed BufferGeometry from a list of triangles [[x,y,z]×3]. */
function fromTris(tris) {
  const pos = new Float32Array(tris.length * 9);
  let k = 0;
  for (const t of tris) for (const v of t) { pos[k++] = v[0]; pos[k++] = v[1]; pos[k++] = v[2]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Deterministic pseudo random in 0..1 from an integer. */
function rnd(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/**
 * 刃晶 edge shard: a flattened kite / arrowhead, tip at +Y, long tail to −Y, a ridge on both faces (±Z),
 * plus two small chevrons trailing behind the tail. About 2.9 units long, 1.15 wide, 0.6 deep.
 */
export function shardGeometry() {
  const T = [0, 1.08, 0], SR = [0.56, 0.18, 0], WR = [0.25, -0.32, 0], TR = [0.11, -0.98, 0], TE = [0, -1.22, 0];
  const TL = [-0.11, -0.98, 0], WL = [-0.25, -0.32, 0], SL = [-0.56, 0.18, 0];
  const tris = [];
  const face = (zs) => {
    const F1 = [0, 0.22, 0.3 * zs], F2 = [0, -0.6, 0.15 * zs];
    const add = (a, b, c) => tris.push(zs > 0 ? [a, b, c] : [a, c, b]);
    add(T, F1, SR); add(SR, F1, WR); add(WR, F1, F2); add(WR, F2, TR); add(TR, F2, TE);
    add(TE, F2, TL); add(TL, F2, WL); add(WL, F2, F1); add(WL, F1, SL); add(SL, F1, T);
  };
  face(1); face(-1);
  // chevrons ("^" pointing the same way as the tip), each a thin flat prism
  const chevron = (y, s) => {
    const w = 0.5 * s, h = 0.26 * s, th = 0.13 * s, d = 0.07;
    const outer = [[-w, y - h], [0, y], [w, y - h]], inner = [[-w + th * 0.9, y - h - th * 0.25], [0, y - th], [w - th * 0.9, y - h - th * 0.25]];
    for (const zs of [1, -1]) {
      for (let i = 0; i < 2; i++) {
        const a = [outer[i][0], outer[i][1], d * zs], b = [outer[i + 1][0], outer[i + 1][1], d * zs];
        const c = [inner[i + 1][0], inner[i + 1][1], d * zs], e = [inner[i][0], inner[i][1], d * zs];
        if (zs > 0) { tris.push([a, e, b], [b, e, c]); } else { tris.push([a, b, e], [b, c, e]); }
      }
    }
    // outer rim (gives a lit edge in silhouette)
    for (let i = 0; i < 2; i++) {
      const a = [outer[i][0], outer[i][1], d], b = [outer[i + 1][0], outer[i + 1][1], d];
      const a2 = [outer[i][0], outer[i][1], -d], b2 = [outer[i + 1][0], outer[i + 1][1], -d];
      tris.push([a, b, b2], [a, b2, a2]);
    }
  };
  chevron(-1.3, 1.0); chevron(-1.62, 0.78);
  return fromTris(tris);
}

/** Round brilliant-cut gem (dir ANY / shot core): table faces +Z (the player), pavilion point at −Z. */
export function gemGeometry(n = 8) {
  const tris = [];
  const ring = (r, z, off) => Array.from({ length: n }, (_, i) => { const a = (i + off) / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
  const girdle = ring(1.0, 0, 0), crown = ring(0.68, 0.32, 0.5), table = [0, 0, 0.42], pav = ring(0.55, -0.42, 0.5), cul = [0, 0, -0.95];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tris.push([table, crown[i], crown[j]]);                       // table (slightly domed)
    tris.push([girdle[i], girdle[j], crown[i]]);                   // crown facets
    tris.push([girdle[j], crown[j], crown[i]]);
    tris.push([girdle[j], girdle[i], pav[i]]);                     // pavilion
    tris.push([girdle[j], pav[i], pav[j]]);
    tris.push([cul, pav[j], pav[i]]);
  }
  // fix the crown winding: girdle i, girdle j, crown i must face outward (+z side)
  return fromTris(tris.map((t) => orientOut(t)));
}

/** Flip a triangle so that its normal points away from the origin. */
function orientOut(t) {
  const [a, b, c] = t;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
  const cx = (a[0] + b[0] + c[0]), cy = (a[1] + b[1] + c[1]), cz = (a[2] + b[2] + c[2]);
  return nx * cx + ny * cy + nz * cz < 0 ? [a, c, b] : t;
}

/** 鉱核 ore core: a lumpy icosahedron (80 facets), deterministic. */
export function oreGeometry() {
  const ico = new THREE.IcosahedronGeometry(1, 1);
  const p = ico.attributes.position;
  // merge equal vertices by key so the displacement is consistent
  const key = (x, y, z) => `${Math.round(x * 1e3)},${Math.round(y * 1e3)},${Math.round(z * 1e3)}`;
  const ids = new Map();
  const tris = [];
  for (let i = 0; i < p.count; i += 3) {
    const t = [];
    for (let k = 0; k < 3; k++) {
      const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k);
      const id = key(x, y, z);
      if (!ids.has(id)) ids.set(id, ids.size);
      const s = 0.8 + 0.3 * rnd(ids.get(id) + 3) ;
      t.push([x * s * 1.05, y * s * 0.95, z * s]);
    }
    tris.push(orientOut(t));
  }
  ico.dispose();
  return fromTris(tris);
}

/** A smooth sphere (indexed, smooth normals) for the punch orb and the pearls. */
export function sphereGeometry(detail = 2) { return new THREE.IcosahedronGeometry(1, detail); }

/** 不協和 mine: a stellated icosahedron — a dark spiked star (60 triangles). */
export function spikeGeometry() {
  const ico = new THREE.IcosahedronGeometry(0.62, 0);
  const p = ico.attributes.position;
  const tris = [];
  for (let i = 0; i < p.count; i += 3) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)], b = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)], c = [p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)];
    const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    const l = Math.hypot(m[0], m[1], m[2]), s = 1.25 / l;
    const apex = [m[0] * s, m[1] * s, m[2] * s];
    tris.push(orientOut([a, b, apex]), orientOut([b, c, apex]), orientOut([c, a, apex]));
  }
  ico.dispose();
  return fromTris(tris);
}

/** A torus band in the XY plane (radius 1). `flat` = faceted (non-indexed). */
export function ringGeometry(tube, radial, tubular, flat) {
  const g = new THREE.TorusGeometry(1, tube, radial, tubular);
  if (!flat) return g;
  const n = g.toNonIndexed(); g.dispose(); n.computeVertexNormals();
  return n;
}

/** A small irregular chunk / shard for debris (8 facets). */
export function chunkGeometry() {
  const t = [0.1, 1, 0.15], b = [-0.1, -0.9, -0.1];
  const m = [[1, 0.1, 0.2], [0.1, -0.05, 0.75], [-0.9, 0.15, 0.05], [0.05, 0.05, -0.6]];
  const tris = [];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tris.push(orientOut([t, m[i], m[j]]), orientOut([b, m[j], m[i]])); }
  return fromTris(tris);
}

/** A unit quad (−0.5..0.5) in XY, used by billboards, streaks and decals. */
export function quadGeometry() { return new THREE.PlaneGeometry(1, 1); }
