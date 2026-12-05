// js/game/view/notes-geom.js — the shapes of the 音晶 (sound crystals) and their effects, built once in code.
// All crystals are authored at "radius 1" (object units) and scaled by the collider radius (cube: CUBE.half) per instance.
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

/** Outline of the 刃晶 face (object units, radius ≈ 1): a bevelled shield pointing +Y (the cut direction). */
export const SHARD_OUTLINE = Object.freeze([[0, 1.36], [0.96, 0.28], [0.86, -0.6], [0.46, -0.96], [-0.46, -0.96], [-0.86, -0.6], [-0.96, 0.28]]);
/** Height (object z) of the flat table that faces the player; the shaders draw the direction mark on it. */
export const FACE_TABLE_Z = 0.3;

/**
 * 刃晶 edge shard: a faceted gem whose large flat table (z = FACE_TABLE_Z, in the XY plane) faces the player.
 * `pointed` = the shield outline above (tip at +Y, flat entry edge at −Y; the note is rolled so +Y = cut direction);
 * otherwise a regular octagon (dir ANY). Table → bevel crown → girdle (z = 0) → pavilion point behind (z = −0.62).
 * 4 n triangles (28 / 32). The table is inset 0.76 so the coloured bevel frames the dark field and its mark.
 */
export function faceGeometry(pointed = true) {
  const G = pointed ? SHARD_OUTLINE : Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * Math.PI * 2; return [Math.cos(a) * 1.02, Math.sin(a) * 1.02]; });
  const n = G.length, cy = pointed ? 0.04 : 0, k = 0.76;
  const gir = G.map(([x, y]) => [x, y, 0]);
  const tab = G.map(([x, y]) => [x * k, cy + (y - cy) * k, FACE_TABLE_Z]);
  const top = [0, cy, FACE_TABLE_Z], cul = [0, cy, -0.62];
  const tris = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tris.push([top, tab[i], tab[j]]);            // table (flat, faces +Z)
    tris.push([tab[i], gir[i], gir[j]]);         // crown bevel
    tris.push([tab[i], gir[j], tab[j]]);
    tris.push([cul, gir[j], gir[i]]);            // pavilion
  }
  // every triangle must face away from the body's centre (0, cy, 0)
  return fromTris(tris.map((t) => orientOut(t.map((v) => [v[0], v[1] - cy, v[2]])).map((v) => [v[0], v[1] + cy, v[2]])));
}

/** Width of the bevel band of the 刃晶 cube (object units; the cube is ±1 and is scaled by CUBE.half). */
export const CUBE_BEVEL = 0.1;

/**
 * 刃晶 cube (settings.noteShape 'cube'): half edge 1 with chamfered edges and corners — 6 faces, 12 edge bands,
 * 8 corner facets (44 triangles). The +Z face looks at the player and carries the mark; +Y = the cut direction.
 */
export function cubeGeometry(b = CUBE_BEVEL) {
  const k = 1 - b, tris = [];
  const P = (i, vi, j, vj, l, vl) => { const p = [0, 0, 0]; p[i] = vi; p[j] = vj; p[l] = vl; return p; };
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, l = (i + 2) % 3;
    for (const si of [1, -1]) {
      // the face (axis i, side si)
      const f = [P(i, si, j, k, l, k), P(i, si, j, -k, l, k), P(i, si, j, -k, l, -k), P(i, si, j, k, l, -k)];
      tris.push([f[0], f[1], f[2]], [f[0], f[2], f[3]]);
      // the edge band between this face and the face (axis j, side sj), running along axis l
      for (const sj of [1, -1]) {
        const a0 = P(i, si, j, sj * k, l, k), a1 = P(i, si, j, sj * k, l, -k), b0 = P(i, si * k, j, sj, l, k), b1 = P(i, si * k, j, sj, l, -k);
        tris.push([a0, a1, b1], [a0, b1, b0]);
      }
    }
  }
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    tris.push([[sx, sy * k, sz * k], [sx * k, sy, sz * k], [sx * k, sy * k, sz]]);   // corner facet
  }
  return fromTris(tris.map((t) => orientOut(t)));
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
