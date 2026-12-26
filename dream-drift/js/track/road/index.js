// track/road/index.js — dresses a Track: works out what each stretch of road is made of (looks.js) and builds it.
//   roadAssets(course)            files under assets/ this road needs: put them in the loading list
//   buildRoad(track, def.road, { quality })  → group with setQuality(q)
// Everything repeats exactly once round the lap, whatever its length: distances along the road are stretched a little so that a
// lap is a multiple of 60 m (all patterns divide 60).
import * as THREE from 'three';
import { canvasTexture, clamp, mod, smoothstep } from '../../engine/util.js';
import { SURFACES, EDGES, KERBS, COURSE_LOOKS } from './looks.js';
import { MASK_FILES, surfaceFiles, roadMaterial, edgeMaterial, kerbMaterial, bindMask } from './surface.js';
import { Kit, kitMaterial } from './sweep.js';
import { BARRIERS } from './barriers.js';
import { cornerBoards, findCorners } from './signs.js';
import { buildDeck } from './deck.js';
import { buildMarkings } from './markings.js';
import { LETTER_FILE } from './letters.js';

export { SURFACES, EDGES, KERBS, MARKINGS, COURSE_LOOKS } from './looks.js';
export { findCorners } from './signs.js';
export { gridSlot } from './markings.js';

const LOW = { low: true, vr: true };
const NEW = ['surface', 'edge', 'barrier', 'markings', 'kerb', 'roadTint', 'sections'];

// def.road + the look of the course + defaults → one flat description
function resolve(def, road, over = {}) {
  const base = { ...(COURSE_LOOKS[def.id] || {}) }, own = { ...road, ...over };
  // a course that names its own surface is on its own: the preset's tints no longer belong to it
  if (own.surface && own.surface !== base.surface) for (const k of ['roadTint', 'wet', 'markings']) delete base[k];
  if (own.edge && own.edge !== base.edge) for (const k of ['edgeTint', 'edgeTint2']) delete base[k];
  const r = { ...base, ...own };
  for (const k of ['corners', 'skirt']) if (base[k] && own[k] && typeof own[k] === 'object') r[k] = { ...base[k], ...own[k] };
  const known = NEW.some((k) => k in r);
  r.surface ??= r.paintRoad ? 'paint' : 'asphalt';
  const S = { ...(SURFACES[r.surface] || SURFACES.asphalt) };
  if (r.roadTint) S.tint = r.roadTint; else if (!known && r.roadColor) S.tint = r.roadColor;
  for (const k of ['cracks', 'patches', 'polish', 'skids', 'macro', 'tile', 'normal', 'rough', 'sparkle']) if (typeof r[k] === 'number') S[k] = r[k];
  r.S = S;
  r.edge ??= r.shoulderColor ? 'dirt' : 'grass';
  const E = { ...(EDGES[r.edge] || EDGES.grass) };
  if (r.edgeTint) E.tint = r.edgeTint; else if (!known && r.shoulderColor) E.tint = r.shoulderColor;
  if (r.edgeTint2) E.tint2 = r.edgeTint2;
  if (r.edgeBare) E.bare = r.edgeBare;
  r.E = E;
  const kb = r.kerb === false || r.kerb === 'none' ? null : typeof r.kerb === 'object' ? { ...(KERBS[r.kerb.type] || KERBS.race), ...r.kerb, type: (KERBS[r.kerb.type] || KERBS.race).type } : { ...(KERBS[r.kerb] || KERBS.race) };
  if (kb) { kb.colors ??= r.curbColors || ['#d8322f', '#f4f1ea']; kb.glow ??= kb.type === 'neon' ? Math.max(0.8, r.curbEmissive ?? 1) : 0; if (r.curbLength && !(r.kerb && r.kerb.length)) kb.length = r.curbLength; }
  r.K = kb;
  if (r.markings === undefined) r.markings = r.surface === 'paint' ? { arrows: false } : { side: { color: r.roadLine || '#f2f0ea', width: 0.2, inset: 0.5 }, centre: r.centerDash === false ? null : { color: typeof r.centerDash === 'string' ? r.centerDash : '#f2f0ea', width: 0.14, dash: 3, gap: 4.5 }, wear: 0.6 };
  const wall = r.wall || {};
  let b = r.barrier ?? (wall.none ? 'none' : 'parapet');
  const one = (x) => { const v = typeof x === 'string' ? { type: x } : { ...x }; if (!BARRIERS[v.type]) v.type = 'none'; return v; };
  r.B = { left: one(b.left ?? (b.right ? 'none' : b)), right: one(b.right ?? (b.left ? 'none' : b)) };
  if (wall.none && !road.barrier && !over.barrier) r.B = { left: { type: 'none' }, right: { type: 'none' } };
  return r;
}

export function roadAssets(def) {
  const road = def.road || {}, all = [resolve(def, road), ...(road.sections || []).map((s) => resolve(def, road, s))];
  const tex = new Set(all.flatMap((r) => [r.S.tex, r.E.tex]));
  return [...MASK_FILES, ...[...tex].flatMap(surfaceFiles), LETTER_FILE];
}

export function buildRoad(tr, road, { quality = 'high' } = {}) {
  const def = tr.def, N = tr.N, group = new THREE.Group(), base = resolve(def, road);
  group.name = 'track';
  const lap = Math.max(1, Math.round(tr.length / 60)) * 60, K = lap / N;            // metres along, in the stretched count
  const cb = tr.curb, sh = tr.shoulder, wall = base.wall || {}, wt = wall.thickness ?? 0.5;
  const hw = (k) => tr.HW[k], outer = (k) => tr.HW[k] + cb + sh;
  const lite0 = !!LOW[quality];

  // ---- the lap cut into stretches that look the same
  const cuts = [{ from: 0, to: 1, r: base, id: 0 }];
  const which = new Uint8Array(N);
  (road.sections || []).forEach((s, i) => {
    cuts.push({ r: resolve(def, road, s), id: i + 1 });
    const a = Math.round(s.from * N), n = mod(Math.round((s.to - s.from) * N), N) || N;
    for (let j = 0; j < n; j++) which[mod(a + j, N)] = i + 1;
  });
  const runs = (key) => { // [k0, k1, r] stretches over which key(r) does not change
    const out = []; let a = 0;
    for (let k = 1; k <= N; k++) if (k === N || key(cuts[which[k]].r) !== key(cuts[which[a]].r)) { out.push([a, k, cuts[which[a]].r]); a = k; }
    return out;
  };
  const at = (k) => cuts[which[mod(k, N)]].r;

  // ---- what the road shaders need to know at every sample
  const corners = findCorners(tr), corner = tr.curv.map((c) => smoothstep(1 / 130, 1 / 45, Math.abs(c))), skid = new Array(N);
  for (let k = 0; k < N; k++) { let m = 0; for (let j = 0; j < 14; j++) m = Math.max(m, corner[mod(k + j, N)] * (1 - (j / 14) * 0.6)); skid[k] = Math.max(m, k > N - 20 || k < 14 ? 0.75 : 0.0); }
  const soft = (a) => a.map((_, k) => { let s = 0; for (let o = -4; o <= 4; o++) s += a[mod(k + o, N)]; return s / 9; });
  const cs = soft(corner), sk = soft(skid);

  // a mesh along samples k0…k1; col(k) → [[d, y, rd3, rd4], …] from left to right; rows of vertices share their columns
  const ribbon = (list, col, second = cs) => {
    const pos = [], nor = [], R = [], rd = [], rk = [], idx = [], v = new THREE.Vector3(), e1 = new THREE.Vector3(), n1 = new THREE.Vector3();
    for (const [k0, k1] of list) {
      let w = 0;
      for (let k = k0; k <= k1; k++) {
        const kk = mod(k, N), cc = col(kk, k), o = pos.length / 3, P = tr.P[kk], Rk = tr.R[kk], U = tr.U[kk]; w = cc.length;
        for (let i = 0; i < w; i++) {
          const [d, y, c3, c4] = cc[i]; v.copy(P).addScaledVector(Rk, d); pos.push(v.x, v.y + y, v.z);
          const a = cc[Math.max(0, i - 1)], b = cc[Math.min(w - 1, i + 1)];               // normal from the cross profile
          e1.copy(Rk).multiplyScalar(b[0] - a[0]); e1.y += b[1] - a[1]; n1.crossVectors(e1, tr.T[kk]).normalize(); if (n1.dot(U) < 0) n1.negate();
          nor.push(n1.x, n1.y, n1.z); R.push(Rk.x, Rk.y, Rk.z); rd.push(d, k * K, c3, c4); rk.push(cs[kk], second[kk]);
        }
        if (k > k0) for (let i = 0; i < w - 1; i++) { const a = o - w + i, b = a + 1, c = o + i, e = c + 1; if (cc[i][0] === cc[i + 1][0] && cc[i][1] === cc[i + 1][1]) continue; if (cc[i][4] === 'cut') continue; idx.push(a, b, c, b, e, c); }
      }
    }
    if (!idx.length) return null;
    const G = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    G.setAttribute('position', F(pos, 3)); G.setAttribute('normal', F(nor, 3)); G.setAttribute('aR', F(R, 3)); G.setAttribute('aRd', F(rd, 4)); G.setAttribute('aRk', F(rk, 2)); G.setIndex(idx);
    return G;
  };
  const add = (geo, mat, name, { cast = false } = {}) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = cast; m.name = name; group.add(m); return m; };
  const byKey = (key) => { const map = new Map(); for (const q of runs(key)) { const id = key(q[2]); if (!map.has(id)) map.set(id, []); map.get(id).push(q); } return [...map.values()]; };
  const uid = new Map(), idOf = (o) => { const s = JSON.stringify(o); if (!uid.has(s)) uid.set(s, uid.size); return uid.get(s); };

  // ---- the surface
  const mats = [];
  let paintTex = null;
  const paint = (r) => {
    if (r.surface !== 'paint') return null;
    return paintTex ??= canvasTexture(512, (ctx, s) => (r.paintRoad || defaultPaint)(ctx, s, r));
  };
  const roadMat = (r, lite) => roadMaterial(r.S, r.markings, { dirt: r.E.tint2 || r.E.tint, wet: r.wet || 0, paint: paint(r), paintLength: lap / Math.round(lap / (tr.halfWidth * 2)), emissive: r.roadEmissive && r.surface === 'paint' ? new THREE.Color(r.roadEmissive).multiplyScalar(r.roadEmissiveIntensity ?? 1) : null, opacity: r.roadOpacity || 1, lite });
  for (const list of byKey((r) => idOf([r.surface, r.S, r.markings, r.wet, r.E.tint2]))) {
    const r = list[0][2];
    const G = ribbon(list, (k) => { const w = hw(k), a = tr.racing[k]; return [-1, -0.5, 0, 0.5, 1].map((f) => [f * w, 0, w, a]); }, sk);
    const m = add(G, null, 'road'); mats.push([m, (lite) => roadMat(r, lite)]);
  }

  // ---- kerbs
  for (const list of byKey((r) => idOf(r.K || 0))) {
    const kb = list[0][2].K; if (!kb) continue;
    const h = kb.height, prof = kb.type === 'twist'
      ? [0, 0.12, 0.27, 0.42, 0.58, 0.73, 0.88, 1].map((q) => [q, Math.sin(Math.acos(1 - 2 * q)) * h * 1.0 - 0.015])
      : [[0, -0.01], [0.16, h * 0.42], [0.42, h * 0.9], [0.66, h], [0.86, h * 0.93], [0.955, h * 0.68], [0.985, h * 0.2], [1, -0.03]];
    const on = (k) => (kb.where === 'corners' ? (corner.slice ? Math.max(...[-6, -3, 0, 3, 6].map((o) => corner[mod(k + o, N)])) > 0.12 : 1) : 1) ? 1 : 0;
    const G = ribbon(list, (k) => { const w = hw(k), f = on(k); return [...[...prof].reverse().map(([q, y]) => [-(w + q * cb), y, q, f]), ...prof.map(([q, y]) => [w + q * cb, y, q, f])].map((c, i) => (i === prof.length - 1 ? [...c, 'cut'] : c)); });
    const pairs = Math.max(1, Math.round(lap / kb.length));
    add(G, kerbMaterial(kb, kb.colors, lap / pairs), 'kerb');
  }

  // ---- shoulders, and where there is ground next to the road the slope down to it
  const G0 = road.ground ?? base.ground, groundAt = typeof G0 === 'function' ? G0 : typeof G0 === 'number' ? () => G0 : null;
  const near0 = new Uint8Array(N); // 1 = the road lies on the ground here
  for (let k = 0; k < N; k++) {
    const r = at(k); let g = !r.skirt;
    if (r.skirt && G0 === 'near') g = true;
    if (r.bridge) g = false;
    else if (r.skirt && groundAt) { g = true; for (const d of [-outer(k) - 1, 0, outer(k) + 1]) { const v = tr.pointAt(k, d), y = groundAt(v.x, v.z); if (y === null || y === undefined || v.y - y > 1.3) g = false; } }
    near0[k] = g ? 1 : 0;
  }
  for (const list of byKey((r) => idOf([r.edge, r.E, r.shoulderEmissive]))) {
    const r = list[0][2], slope = r.edgeSlope ?? 2.4, dip = r.edgeDrop ?? 1.15;
    const G = ribbon(list, (k) => {
      const a = hw(k) + cb - 0.02, o = outer(k), b = near0[k], x = [[0, 0], [sh * 0.35, 0], [sh * 0.7, 0], [sh, 0], [sh + (b ? 0.55 : wt + 0.02), b ? -0.02 : -0.004], [sh + (b ? slope * 0.5 : wt + 0.03), b ? -dip * 0.36 : -0.02], [sh + (b ? slope : wt + 0.04), b ? -dip : -0.03]];
      void o;
      const right = x.map(([u, y]) => [a + u, y, u, sh]), left = [...right].reverse().map(([d, y, u, s]) => [-d, y, u, s]);
      left[left.length - 1].push('cut'); return [...left, ...right];
    });
    const m = add(G, null, 'shoulder'); mats.push([m, (lite) => edgeMaterial(r.E, { emissive: r.shoulderEmissive, ruts: r.E.tex === 'glass' || r.E.tex === 'icing' ? 0 : 1, lite })]);
  }

  // ---- everything that stands or runs beside the road, twice: for close by and for the distance
  const gaps = (wall.gaps || []).map(([f, half]) => [f * N, half / tr.step]);
  const gap = gaps.length ? (k) => gaps.some(([c, h]) => { let d = Math.abs(mod(k, N) + 0.5 - c); if (d > N / 2) d = N - d; return d < h; }) : null;
  const special = corners.filter((c) => c.r < 62 && base.corners?.barrier); // sharp bends with their own outside barrier
  const inBend = (k, side) => special.some((c) => side === -c.dir && mod(k - (c.k0 - 2), N) < c.k1 - c.k0 + 4);
  const kits = [new Kit(tr), new Kit(tr)], clear = new Kit(tr);
  kits.forEach((kit, far) => {
    const near = !far;
    for (const side of [-1, 1]) {
      const typeAt = (k) => (inBend(k, side) ? base.corners.barrier : side < 0 ? at(k).B.left : at(k).B.right);
      let a = 0;
      for (let k = 1; k <= N; k++) {
        const x = typeAt(a), y = k < N ? typeAt(k) : null;
        if (x === y || (y && idOf(x) === idOf(y))) continue;
        const o = typeof x === 'string' ? { type: x } : x;
        const colors = { color: o.color, accent: o.accent, glow: o.glow };
        (BARRIERS[o.type] || BARRIERS.none)(kit, { ...o, ...colors, tr, k0: a, k1: k, side, at: outer, gap, near, clear: near ? clear : new Kit(tr) });
        a = k;
      }
    }
    const bo = base.corners?.boards;
    if (bo !== false && base.corners) cornerBoards(kit, tr, corners, { at: outer, near, gap, opts: typeof bo === 'object' ? bo : {} });
    // bridges
    let a = 0;
    for (let k = 1; k <= N; k++) {
      if (k < N && near0[k] === near0[a] && at(k).skirt === at(a).skirt) continue;
      if (!near0[a] && at(a).skirt) buildDeck(kit, tr, at(a).skirt, { k0: a, k1: k, near, outer, wt, ground: groundAt });
      a = k;
    }
  });
  const km = kitMaterial();
  const gNear = kits[0].geometries(), gFar = kits[1].geometries(), lods = [];
  for (const [c, n] of gNear) {
    const lod = new THREE.LOD(); lod.position.copy(n.centre); lod.name = 'roadside';
    const a = new THREE.Mesh(n.geometry, km); a.castShadow = a.receiveShadow = true;
    const f = gFar.get(c); let b = null;
    if (f) { f.geometry.translate(f.centre.x - n.centre.x, f.centre.y - n.centre.y, f.centre.z - n.centre.z); f.geometry.computeBoundingSphere(); b = new THREE.Mesh(f.geometry, km); b.receiveShadow = true; }
    lod.addLevel(a, 0); if (b) lod.addLevel(b, 78, 0.06);
    group.add(lod); lods.push(lod);
  }
  const panes = clear.geometries();
  if (panes.size) {
    const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, emissive: '#5ad8ff', emissiveIntensity: 0.08 });
    for (const { geometry, centre } of panes.values()) { geometry.deleteAttribute('surf'); const m = new THREE.Mesh(geometry, pm); m.position.copy(centre); m.name = 'panes'; group.add(m); }
  }

  // ---- painted things
  const marks = buildMarkings(tr, base.markings ? { ...base.markings, ...(base.surface === 'paint' ? { arrows: false } : {}) } : null, corners);
  if (marks) group.add(marks);

  let lite = null;
  group.userData.setQuality = (q) => {
    const l = !!LOW[q];
    if (l !== lite) { lite = l; for (const [mesh, make] of mats) { const old = mesh.material; mesh.material = make(l); if (old && old.userData.road) old.dispose(); } }
    for (const l2 of lods) if (l2.levels[1]) l2.levels[1].distance = q === 'high' ? 78 : q === 'mid' ? 60 : q === 'low' ? 34 : 40;
  };
  group.userData.setQuality(quality);
  group.userData.triangles = [kits[0].triangles, kits[1].triangles];
  void lite0; void clamp; void bindMask;
  return group;
}

function defaultPaint(ctx, s, style) {
  ctx.fillStyle = style.roadColor || '#5b5f6e'; ctx.fillRect(0, 0, s, s);
}
