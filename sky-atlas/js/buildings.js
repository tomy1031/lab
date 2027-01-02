// js/buildings.js — city blocks from OpenStreetMap. The footprints (and height / number of floors, where
// mappers entered them) come from the Overpass API once, are packed into a small binary file in the tile
// store, and are extruded into simple coloured blocks near you.
import * as THREE from 'three';
import { Frame } from './geo.js';
import { OVERPASS } from './sources.js';
import { tileCache } from './tiles.js';
import { curved } from './terrain.js';

const CHUNK = 400; // m
export const buildingsKey = (area) => `https://sky-atlas.invalid/buildings/${area.id}.bin`;

function hash(n) {
  let h = Math.imul(n | 0, 2654435761) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// kinds → colour family
const KIND = { generic: 0, house: 1, office: 2, industrial: 3, historic: 4, tall: 5 };
const HOUSE = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'residential', 'cabin', 'farm', 'hut', 'static_caravan']);
const SMALL = new Set(['garage', 'garages', 'shed', 'carport', 'roof', 'kiosk', 'toilets', 'service']);
const OFFICE = new Set(['office', 'commercial', 'retail', 'hotel', 'apartments', 'public', 'government', 'hospital', 'university', 'school', 'train_station', 'transportation']);
const INDUS = new Set(['industrial', 'warehouse', 'manufacture', 'hangar', 'storage_tank', 'greenhouse', 'barn', 'farm_auxiliary']);
const HIST = new Set(['church', 'cathedral', 'chapel', 'temple', 'shrine', 'mosque', 'synagogue', 'castle', 'palace', 'monastery']);

function meters(v) {
  if (v == null) return NaN;
  const s = String(v).trim().toLowerCase().replace(',', '.');
  const n = parseFloat(s);
  if (!(n > 0)) return NaN;
  return /ft|'/.test(s) ? n * 0.3048 : n;
}

export function heightOf(t, id) {
  const r = hash(id);
  let h = meters(t.height);
  if (!(h > 0 && h < 900)) {
    const lv = parseFloat(t['building:levels']);
    if (lv > 0 && lv < 200) h = lv * 3.2 + (parseFloat(t['roof:levels']) > 0 ? parseFloat(t['roof:levels']) * 2.2 : 1.2);
  }
  const b = t.building;
  if (!(h > 0)) {
    if (SMALL.has(b)) h = 3 + r;
    else if (HOUSE.has(b)) h = 6.5 + r * 2.5;
    else if (b === 'apartments') h = 14 + r * 12;
    else if (OFFICE.has(b)) h = 12 + r * 10;
    else if (INDUS.has(b)) h = 7 + r * 5;
    else if (HIST.has(b)) h = 14 + r * 10;
    else h = 7 + r * 5;
  }
  const minH = meters(t.min_height);
  return { h, minH: minH > 0 && minH < h ? minH : 0 };
}

export function kindOf(t, h) {
  const b = t.building;
  if (h > 70) return KIND.tall;
  if (HIST.has(b) || t.historic || t.amenity === 'place_of_worship') return KIND.historic;
  if (HOUSE.has(b) || SMALL.has(b)) return KIND.house;
  if (OFFICE.has(b)) return KIND.office;
  if (INDUS.has(b)) return KIND.industrial;
  return KIND.generic;
}

// city walls — the Great Wall, Dubrovnik's walls… — are lines, not footprints: drawn as a stone wall
// following the ground (the Great Wall is only 5–8 m wide: invisible in 10 m satellite photos)
const isWall = (t) => t.barrier === 'city_wall' || t.historic === 'citywalls' || (t.barrier === 'wall' && /长城|長城|Great Wall/i.test(t.name || ''));
const WALL_PIECE = 40; // points per piece (a long wall is cut so each piece sits in one chunk)

// Overpass JSON → packed binary. Layout (little endian):
//   'SKB2' | uint32 count | uint32 points | uint32 walls
//   float32 height[count] | float32 minH[count] | uint16 npts[count] | uint8 kind[count] | pad to 4 | float32 xz[points*2]
//   uint32 wallPoints | uint16 wn[walls] | pad to 4 | float32 wh[walls] | float32 wxz[wallPoints*2]
// ('SKB1' files, from before walls, are the first two lines only.)
export function pack(json, frame) {
  const items = [], walls = [];
  const ring = (geom) => {
    if (!geom || geom.length < 4) return null;
    const a = geom[0], b = geom[geom.length - 1];
    if (a.lat !== b.lat || a.lon !== b.lon) return null; // not closed
    const pts = [];
    for (let i = 0; i < geom.length - 1; i++) {
      const p = frame.toLocal(geom[i].lon, geom[i].lat);
      pts.push(Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10);
    }
    return pts.length >= 6 && pts.length <= 2 * 65000 ? pts : null;
  };
  for (const el of json.elements || []) {
    const t = el.tags || {};
    if (el.type === 'way' && isWall(t) && !t.building && el.geometry && el.geometry.length >= 2) {
      const pts = el.geometry.map((g) => { const p = frame.toLocal(g.lon, g.lat); return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]; });
      const h = meters(t.height) > 0 && meters(t.height) < 40 ? meters(t.height) : 7.5;
      for (let i = 0; i < pts.length - 1; i += WALL_PIECE - 1) walls.push({ pts: pts.slice(i, i + WALL_PIECE).flat(), h });
      continue;
    }
    if (!t.building || t.building === 'no' || t.building === 'construction' && !t.height) continue;
    const { h, minH } = heightOf(t, el.id);
    const kind = kindOf(t, h);
    if (el.type === 'way') {
      const pts = ring(el.geometry);
      if (pts) items.push({ pts, h, minH, kind });
    } else if (el.type === 'relation') {
      for (const m of el.members || []) if (m.role === 'outer') {
        const pts = ring(m.geometry);
        if (pts) items.push({ pts, h, minH, kind });
      }
    }
  }
  const count = items.length, points = items.reduce((s, it) => s + it.pts.length / 2, 0);
  const off = { h: 16, m: 16 + count * 4 };
  off.n = off.m + count * 4;
  off.k = off.n + count * 2;
  off.xz = Math.ceil((off.k + count) / 4) * 4;
  const wc = walls.length, wp = walls.reduce((a, w) => a + w.pts.length / 2, 0);
  off.w = off.xz + points * 8;
  off.wn = off.w + 4;
  off.wh = Math.ceil((off.wn + wc * 2) / 4) * 4;
  off.wxz = off.wh + wc * 4;
  const buf = new ArrayBuffer(off.wxz + wp * 8);
  const dv = new DataView(buf);
  [83, 75, 66, 50].forEach((c, i) => dv.setUint8(i, c));
  dv.setUint32(4, count, true);
  dv.setUint32(8, points, true);
  dv.setUint32(12, wc, true);
  dv.setUint32(off.w, wp, true);
  const WN = new Uint16Array(buf, off.wn, wc), WH = new Float32Array(buf, off.wh, wc), WXZ = new Float32Array(buf, off.wxz, wp * 2);
  let q = 0;
  walls.forEach((w, i) => { WN[i] = w.pts.length / 2; WH[i] = w.h; WXZ.set(w.pts, q); q += w.pts.length; });
  const H = new Float32Array(buf, off.h, count), M = new Float32Array(buf, off.m, count);
  const NP = new Uint16Array(buf, off.n, count), K = new Uint8Array(buf, off.k, count), XZ = new Float32Array(buf, off.xz, points * 2);
  let p = 0;
  items.forEach((it, i) => {
    H[i] = it.h; M[i] = it.minH; NP[i] = it.pts.length / 2; K[i] = it.kind;
    XZ.set(it.pts, p);
    p += it.pts.length;
  });
  return buf;
}

export function unpack(buf) {
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'SKB1' && magic !== 'SKB2') throw new Error('bad buildings file');
  const count = dv.getUint32(4, true), points = dv.getUint32(8, true);
  const off = { h: 16, m: 16 + count * 4 };
  off.n = off.m + count * 4;
  off.k = off.n + count * 2;
  off.xz = Math.ceil((off.k + count) / 4) * 4;
  const out = {
    count,
    h: new Float32Array(buf, off.h, count), minH: new Float32Array(buf, off.m, count),
    n: new Uint16Array(buf, off.n, count), kind: new Uint8Array(buf, off.k, count),
    xz: new Float32Array(buf, off.xz, points * 2),
    walls: 0, wn: new Uint16Array(0), wh: new Float32Array(0), wxz: new Float32Array(0),
  };
  if (magic === 'SKB2') {
    const wc = dv.getUint32(12, true);
    off.w = off.xz + points * 8;
    const wp = dv.getUint32(off.w, true);
    off.wn = off.w + 4;
    off.wh = Math.ceil((off.wn + wc * 2) / 4) * 4;
    off.wxz = off.wh + wc * 4;
    Object.assign(out, { walls: wc, wn: new Uint16Array(buf, off.wn, wc), wh: new Float32Array(buf, off.wh, wc), wxz: new Float32Array(buf, off.wxz, wp * 2) });
  }
  return out;
}

export function overpassQuery(area, radius) {
  const dLat = radius / 111320, dLon = radius / (111320 * Math.cos((area.lat * Math.PI) / 180));
  const bb = [area.lat - dLat, area.lon - dLon, area.lat + dLat, area.lon + dLon].map((v) => v.toFixed(5)).join(',');
  return `[out:json][timeout:180][maxsize:1073741824];(way["building"](${bb});relation["building"]["type"="multipolygon"](${bb});`
    + `way["barrier"="city_wall"](${bb});way["historic"="citywalls"](${bb});way["barrier"="wall"]["name"~"长城|長城|Great Wall"](${bb}););out tags geom qt;`;
}

// fetch the area's buildings (and city walls) from Overpass (trying the mirrors in turn), pack and store
// them → { count, walls }
export async function fetchBuildings(plan, { signal, store = true } = {}) {
  const area = plan.area;
  const q = overpassQuery(area, plan.buildings.radius);
  let last = null;
  // the public Overpass servers are often busy: try every mirror, then once more after a short wait
  for (let round = 0; round < 2; round++) {
    if (round) await new Promise((r) => setTimeout(r, 8000));
    for (const ep of OVERPASS) {
      try {
        const res = await fetch(ep, { method: 'POST', body: new URLSearchParams({ data: q }), signal });
        if (!res.ok) throw new Error(`Overpass ${res.status}`);
        const text = await res.text();
        let json;
        try { json = JSON.parse(text); } catch { throw new Error(`Overpass: not JSON (${text.slice(0, 60).replace(/\s+/g, ' ')})`); }
        // a busy server answers 200 with a "remark" (time out, out of memory) and few or no elements
        if (json.remark && /error|timed out|out of memory/i.test(json.remark)) throw new Error(`Overpass: ${json.remark.slice(0, 60)}`);
        const buf = pack(json, new Frame(area.lat, area.lon));
        if (store) {
          const c = await tileCache();
          if (c) await c.put(buildingsKey(area), new Response(buf, { headers: { 'content-type': 'application/octet-stream' } }));
        }
        const dv = new DataView(buf);
        return { count: dv.getUint32(4, true), walls: dv.getUint32(12, true) };
      } catch (e) {
        if (e.name === 'AbortError') throw e;
        last = e;
      }
    }
  }
  throw last || new Error('Overpass unreachable');
}

export async function loadBuildings(area) {
  const c = await tileCache();
  if (!c) return null;
  const hit = await c.match(buildingsKey(area)).catch(() => null);
  if (!hit) return null;
  try { return unpack(await hit.arrayBuffer()); } catch { return null; }
}

// colours: [wall, roof] per kind
const PALETTE = [
  [[0.84, 0.81, 0.76], [0.72, 0.71, 0.69]],
  [[0.92, 0.88, 0.80], [0.62, 0.42, 0.36]],
  [[0.74, 0.79, 0.84], [0.60, 0.63, 0.66]],
  [[0.80, 0.78, 0.74], [0.66, 0.68, 0.70]],
  [[0.90, 0.83, 0.66], [0.44, 0.52, 0.50]],
  [[0.62, 0.71, 0.80], [0.55, 0.60, 0.66]],
];
const SUN = new THREE.Vector2(0.55, -0.83).normalize(); // light from the south-west-ish (x east, z south)

export class Buildings {
  constructor({ scene, data, heightAt, drawDist = 3500 }) {
    this.data = data;
    this.heightAt = heightAt;
    this.drawDist = drawDist;
    this.group = new THREE.Group();
    this.group.name = 'buildings';
    scene.add(this.group);
    this.mat = curved(new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.chunks = new Map();
    // index buildings by chunk (by their first point)
    const starts = new Uint32Array(data.count);
    let p = 0;
    for (let i = 0; i < data.count; i++) { starts[i] = p; p += data.n[i] * 2; }
    this.starts = starts;
    const chunkAt = (x, z) => {
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), key = `${cx},${cz}`;
      let ch = this.chunks.get(key);
      if (!ch) { ch = { cx, cz, x: (cx + 0.5) * CHUNK, z: (cz + 0.5) * CHUNK, ids: [], walls: [], mesh: null, demZ: -2, used: 0 }; this.chunks.set(key, ch); }
      return ch;
    };
    for (let i = 0; i < data.count; i++) chunkAt(data.xz[starts[i]], data.xz[starts[i] + 1]).ids.push(i);
    // wall pieces, by their first point
    this.wstarts = new Uint32Array(data.walls);
    p = 0;
    for (let i = 0; i < data.walls; i++) {
      this.wstarts[i] = p;
      chunkAt(data.wxz[p], data.wxz[p + 1]).walls.push(i);
      p += data.wn[i] * 2;
    }
    this.stats = { chunks: 0, tris: 0, count: data.count, walls: data.walls };
  }

  buildChunk(ch) {
    const d = this.data;
    const pos = [], col = [];
    const center = this.heightAt(ch.x, ch.z);
    const v2 = new THREE.Vector2();
    for (const i of ch.ids) {
      const s = this.starts[i], n = d.n[i];
      const xs = new Array(n), zs = new Array(n);
      let gx = 0, gz = 0, area = 0;
      for (let k = 0; k < n; k++) { xs[k] = d.xz[s + k * 2]; zs[k] = d.xz[s + k * 2 + 1]; gx += xs[k]; gz += zs[k]; }
      gx /= n; gz /= n;
      for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; area += xs[k] * zs[k2] - xs[k2] * zs[k]; }
      if (area > 0) { xs.reverse(); zs.reverse(); } // make every ring the same way round (area < 0)
      const g = this.heightAt(gx, gz).h;
      const y0 = g - 1.5 + d.minH[i], y1 = g + d.h[i];
      const [wall, roof] = PALETTE[d.kind[i]];
      const tint = 0.9 + hash(i * 7 + 3) * 0.18;
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n;
        const ax = xs[k] - ch.x, az = zs[k] - ch.z, bx = xs[k2] - ch.x, bz = zs[k2] - ch.z;
        const ex = bx - ax, ez = bz - az, len = Math.hypot(ex, ez) || 1;
        // outward normal (area < 0 → left of the edge)
        v2.set(-ez / len, ex / len);
        const shade = (0.66 + 0.34 * Math.max(0, v2.dot(SUN))) * tint;
        const r = wall[0] * shade, gg = wall[1] * shade, b = wall[2] * shade;
        pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az);
        for (let q = 0; q < 6; q++) col.push(r, gg, b);
      }
      // flat roof
      const contour = xs.map((x, k) => new THREE.Vector2(x, zs[k]));
      let tris;
      try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { tris = []; }
      const rr = roof[0] * tint, rg = roof[1] * tint, rb = roof[2] * tint;
      for (const [a, b, c] of tris) {
        const A = contour[a], B = contour[b], C = contour[c];
        // facing up needs (B−A)×(C−A) in x/z to be negative
        const cr = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
        const [P, Q] = cr < 0 ? [B, C] : [C, B];
        pos.push(A.x - ch.x, y1, A.y - ch.z, P.x - ch.x, y1, P.y - ch.z, Q.x - ch.x, y1, Q.y - ch.z);
        for (let q = 0; q < 3; q++) col.push(rr, rg, rb);
      }
    }
    this.buildWalls(ch, pos, col);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    if (ch.mesh) { this.group.remove(ch.mesh); ch.mesh.geometry.dispose(); }
    const mesh = new THREE.Mesh(geo, this.mat);
    mesh.position.set(ch.x, 0, ch.z);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    this.group.add(mesh);
    ch.mesh = mesh;
    ch.tris = pos.length / 9;
    ch.demZ = center.z;
  }

  // a stone wall along each piece: two sides and a walkway on top, rising and falling with the ground
  buildWalls(ch, pos, col) {
    const d = this.data, W = 2.6; // half width (m)
    const side = [0.78, 0.72, 0.62], top = [0.88, 0.84, 0.76];
    const quad = (a, b, c, e, rgb) => { // a-b bottom, c-e top; both faces
      pos.push(...a, ...b, ...c, ...a, ...c, ...e, ...a, ...c, ...b, ...a, ...e, ...c);
      for (let q = 0; q < 12; q++) col.push(...rgb);
    };
    for (const i of ch.walls) {
      const s = this.wstarts[i], n = d.wn[i], h = d.wh[i];
      const P = [];
      for (let k = 0; k < n; k++) {
        const x = d.wxz[s + k * 2], z = d.wxz[s + k * 2 + 1];
        P.push([x - ch.x, this.heightAt(x, z).h, z - ch.z]);
      }
      for (let k = 0; k < n - 1; k++) {
        const [ax, ag, az] = P[k], [bx, bg, bz] = P[k + 1];
        const ex = bx - ax, ez = bz - az, len = Math.hypot(ex, ez) || 1;
        const nx = (-ez / len) * W, nz = (ex / len) * W;
        const shadeL = 0.7 + 0.3 * Math.max(0, (-ez / len) * SUN.x + (ex / len) * SUN.y);
        const shadeR = 0.7 + 0.3 * Math.max(0, (ez / len) * SUN.x + (-ex / len) * SUN.y);
        const L = (x, g, z, y) => [x + nx, g + y, z + nz], R = (x, g, z, y) => [x - nx, g + y, z - nz];
        quad(L(ax, ag, az, -3), L(bx, bg, bz, -3), L(bx, bg, bz, h), L(ax, ag, az, h), side.map((c) => c * shadeL));
        quad(R(ax, ag, az, -3), R(bx, bg, bz, -3), R(bx, bg, bz, h), R(ax, ag, az, h), side.map((c) => c * shadeR));
        quad(L(ax, ag, az, h), L(bx, bg, bz, h), R(bx, bg, bz, h), R(ax, ag, az, h), top);
      }
    }
  }

  // the highest roof within r metres of a point (m above the ground; 0 where there is none)
  roofAt(x, z, r) {
    let top = 0;
    const d = this.data, cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) {
      const ch = this.chunks.get(`${a},${b}`);
      if (!ch || Math.abs(ch.x - x) > CHUNK / 2 + r || Math.abs(ch.z - z) > CHUNK / 2 + r) continue;
      for (const i of ch.ids) if (d.h[i] > top && Math.hypot(d.xz[this.starts[i]] - x, d.xz[this.starts[i] + 1] - z) < r) top = d.h[i];
    }
    return top;
  }

  update(cam, now = performance.now(), budgetMs = 3) {
    const t0 = performance.now();
    let shown = 0, tris = 0;
    const want = [];
    const recheck = (this.frameNo = (this.frameNo || 0) + 1) % 30 === 0;
    for (const ch of this.chunks.values()) {
      const d = Math.hypot(ch.x - cam.x, ch.z - cam.z);
      const near = d < this.drawDist + CHUNK && cam.y - 0 < this.drawDist * 1.5;
      if (near) {
        ch.used = now;
        // (re)build when missing, or when finer terrain has arrived since
        if (!ch.mesh || (recheck && this.heightAt(ch.x, ch.z).z > ch.demZ)) want.push([d, ch]);
      }
      if (ch.mesh) {
        ch.mesh.visible = near;
        if (near) { shown++; tris += ch.tris; }
        else if (now - ch.used > 20000) { this.group.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh = null; ch.demZ = -2; }
      }
    }
    want.sort((a, b) => a[0] - b[0]);
    for (const [, ch] of want) {
      if (performance.now() - t0 > budgetMs) break;
      this.buildChunk(ch);
    }
    this.stats.chunks = shown;
    this.stats.tris = tris;
  }

  dispose() {
    for (const ch of this.chunks.values()) if (ch.mesh) ch.mesh.geometry.dispose();
    this.group.removeFromParent();
    this.mat.dispose();
  }
}
