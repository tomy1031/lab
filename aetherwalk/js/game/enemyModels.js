// js/game/enemyModels.js — Nagi creatures made in code: white masks, torn cloth that moves in the wind, a violet core (OPUS-B).
// Each model: ≤ 4 draw calls (shell body — arms posed on the CPU inside it —, glowing core/eyes, a core glow) and < 6500 triangles.
// Readability at 15 m (ART_REVIEW B-P2-6): sky-coloured rim 0.6, lighter ash, bigger glowing cores.
// Model forward is local −Z (yaw 0 = north). Blob shadows are drawn by enemies.js as one InstancedMesh.
import * as THREE from 'three';
import { mergeGeos, paint, paintY, xform } from './util.js';

export const COLORS = {
  ash: 0x6b6770, ashLight: 0xa39eae, ashDark: 0x45414c, core: 0xc23bff, danger: 0xff3b5c,
  ice: 0x9fe3f5, iceDeep: 0x5d6a82, sand: 0xb59a7e,
};

export function createModelKit(ctx) {
  const art = ctx.art || (ctx.world && ctx.world.art) || null;
  const mat = (opts) => {
    try { if (art && typeof art.material === 'function') return art.material(opts); } catch (e) { /* fall through */ }
    return new THREE.MeshLambertMaterial({ color: opts.color ?? 0xffffff, vertexColors: !!opts.vertexColors, flatShading: opts.flat !== false });
  };
  const basic = (opts) => {
    try { if (art && typeof art.basic === 'function') return art.basic(opts); } catch (e) { /* fall through */ }
    return new THREE.MeshBasicMaterial({ color: opts.color ?? 0xffffff, transparent: !!opts.transparent,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: opts.depthWrite ?? !opts.transparent });
  };
  const mats = {
    shell: mat({ vertexColors: true, rim: 0.75, spec: 0.35, gloss: 28, side: THREE.DoubleSide }),
    plate: mat({ vertexColors: true, flat: true, rim: 0.6 }),
    melt: mat({ vertexColors: true, rim: 0.45, color: 0x9a8f99, side: THREE.DoubleSide }),
    core: basic({ color: COLORS.core }),
    danger: basic({ color: COLORS.danger }),       // ONLY for telegraphs (§5.2)
    hurt: basic({ color: 0xfffbe8 }),              // brief white flash when hit
  };
  const cloths = {};
  /** 風でゆれる布。y0 から y1 へ下がるほど大きくゆれる */
  const clothMat = (type, g) => cloths[type] || (cloths[type] = mat({ vertexColors: true, rim: 0.8, translucency: 0.35, side: THREE.DoubleSide, cloth: [g.clothY[0], g.clothY[1], g.clothAmp] }));
  const geos = {};

  // ── 形をつくる道具 ──
  /** 布やころも：高さ v（0 = 上, 1 = すそ）と向き a から半径と高さを返す fn で、ひだと破れたすそを作る */
  function sheet(segA, segV, fn, colTop, colMid, colHem, a0 = 0, a1 = Math.PI * 2) {
    const pos = [], col = [], idx = [], c0 = new THREE.Color(colTop), c1 = new THREE.Color(colMid), c2 = new THREE.Color(colHem), c = new THREE.Color();
    for (let j = 0; j <= segV; j++) for (let i = 0; i <= segA; i++) {
      const v = j / segV, a = a0 + (a1 - a0) * i / segA, o = fn(a, v, i, j);
      pos.push(o[0], o[1], o[2]);
      if (v < 0.5) c.copy(c0).lerp(c1, v * 2); else c.copy(c1).lerp(c2, (v - 0.5) * 2);
      const k = 1 + (o[3] || 0); col.push(c.r * k, c.g * k, c.b * k);
      if (i < segA && j < segV) { const q = j * (segA + 1) + i, r = q + segA + 1; idx.push(q, q + 1, r, q + 1, r + 1, r); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  /** 曲がった角・とげ：点を通る、先の細い管 */
  function horn(pts, r0, r1, lo, hi, sides = 7, seg = 10) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, seg, 1, sides, false), P = g.attributes.position, c = new THREE.Vector3(), col = [], A = new THREE.Color(lo), B = new THREE.Color(hi), C = new THREE.Color();
    for (let i = 0; i <= seg; i++) {
      const f = i / seg, r = r0 + (r1 - r0) * f; curve.getPointAt(f, c); C.copy(A).lerp(B, f);
      for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; P.setXYZ(k, c.x + (P.getX(k) - c.x) * r, c.y + (P.getY(k) - c.y) * r, c.z + (P.getZ(k) - c.z) * r); col.push(C.r, C.g, C.b); }
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals();
    return g;
  }
  /** 平たい刃：先のとがった菱形断面 */
  function blade(len, w, th, lo, edge) {
    const g = new THREE.CylinderGeometry(0.55, 1, len * 0.82, 4, 1), t = new THREE.ConeGeometry(0.55, len * 0.18, 4, 1);
    g.translate(0, len * 0.41, 0); t.translate(0, len * 0.91, 0);
    const out = [g, t].map((q) => { q.rotateY(0); q.scale(w, 1, th); q.computeVertexNormals(); const n = q.toNonIndexed(); n.computeVertexNormals(); const P = n.attributes.position, c = [], A = new THREE.Color(lo), B = new THREE.Color(edge), C = new THREE.Color(); for (let i = 0; i < P.count; i++) { const e = Math.min(1, Math.abs(P.getX(i)) / (w * 0.5)); C.copy(A).lerp(B, e > 0.6 ? 1 : 0); c.push(C.r, C.g, C.b); } n.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return n; });
    return out;
  }
  const rag = (a, k = 0) => 0.5 + 0.5 * Math.sin(a * 5 + k) * Math.cos(a * 11 + k * 2.3) + 0.22 * Math.sin(a * 23 + k);
  const sph = (o, lo, hi, y0, y1, d = [18, 12]) => paintY(xform(new THREE.SphereGeometry(1, d[0], d[1]), o), lo, hi, y0, y1);
  const BONE = 0xe9e2d2, BONE_LO = 0xa79a92, INK = 0x232030, CLOTH = 0x3a3550, CLOTH_HI = 0x6a6388, HEM = 0x7a4fb8, BRASS = 0xc39a55, BRASS_LO = 0x6e5230;
  /** 白い仮面：ひび割れと切れ長の目。中は空っぽで、光だけがある */
  function mask(y, z, k = 1, long = 1) {
    const g = sheet(22, 14, (a, v) => {
      const lat = v * Math.PI, r = Math.sin(lat), cy = Math.cos(lat);
      const chin = cy < 0 ? 1 - 0.45 * cy * cy : 1 - 0.12 * cy, x = Math.cos(a) * r * 0.125 * chin, zz = -Math.sin(a) * r * 0.105 * (0.9 + 0.1 * chin);
      const nose = Math.exp(-(x * x) / 0.0007) * Math.exp(-Math.pow((cy + 0.1) / 0.32, 2)) * 0.02;
      const socket = Math.exp(-Math.pow((Math.abs(x) - 0.05) / 0.028, 2) - Math.pow((cy - 0.16) / 0.13, 2)) * 0.022;
      const crack = Math.abs(x - 0.03 - 0.02 * Math.sin(cy * 14)) < 0.006 && cy > 0.1 ? -0.7 : 0;
      return [x * k, y + cy * 0.185 * long * k, z + (zz - nose + socket) * k, crack - socket * 26];
    }, BONE, BONE, BONE_LO, 0, Math.PI);
    return g;
  }
  const eyes = (y, z, k = 1) => [-1, 1].map((s) => xform(new THREE.SphereGeometry(1, 8, 6), { x: s * 0.05 * k, y, z, sx: 0.034 * k, sy: 0.0105 * k, sz: 0.012 * k, rz: s * 0.28 }));

  // ── 凪の者たち（型ごとに 1 回だけ作る）──
  // 風を失った島の記憶が、灰と布をまとって立ち上がったもの。白い仮面と、胸の奥でくすぶる紫の芯が目じるし
  function thornling() {
    const parts = [paintY(new THREE.IcosahedronGeometry(0.15, 3), INK, CLOTH_HI, -0.16, 0.16)], tips = [];
    const N = 22, up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963;
      d.set(Math.cos(a) * r, y, Math.sin(a) * r); q.setFromUnitVectors(up, d);
      const long = i % 3 === 0 ? 1.25 : 0.85;
      const h = horn([[0, 0.1, 0], [0.0, 0.17 * long, 0.012], [0.03, 0.235 * long, 0.04]], 0.036, 0.004, CLOTH, BONE_LO, 5, 5); h.applyQuaternion(q); parts.push(h);
      if (i % 3 === 0) { const t = new THREE.SphereGeometry(0.016, 6, 5); t.translate(0.03, 0.235 * long, 0.04); t.applyQuaternion(q); tips.push(t); }
    }
    // 殻のすき間からもれる光
    for (let i = 0; i < 3; i++) { const t = new THREE.TorusGeometry(0.149, 0.007, 4, 26, Math.PI * 1.1); t.rotateX(i * 1.3 + 0.3); t.rotateY(i * 2.1); tips.push(t); }
    const body = mergeGeos(parts); body.scale(1.5, 1.5, 1.5);
    const core = mergeGeos(tips); core.scale(1.5, 1.5, 1.5);
    return { body, core };
  }

  function husk() {
    // ころも（腰から下と、背のマント）
    const robe = sheet(44, 12, (a, v) => {
      const f = Math.cos(a * 8 + 0.6) * 0.5 + Math.cos(a * 13) * 0.3, y = 1.12 - v * (1.02 + 0.18 * rag(a)) ;
      const r = 0.2 + 0.24 * Math.pow(v, 0.75) + f * 0.045 * v;
      return [Math.cos(a) * r, Math.max(0.02, y), Math.sin(a) * r * 0.86, f * 0.28 * v];
    }, CLOTH, INK, HEM);
    const cape = sheet(30, 14, (a, v) => {
      const f = Math.cos(a * 9) * 0.6 + Math.cos(a * 17 + 1) * 0.3, y = 1.5 - v * (1.22 + 0.3 * rag(a, 2));
      const r = 0.25 + 0.3 * Math.pow(v, 1.2) + f * 0.05 * v;
      return [Math.cos(a) * r * 1.12, Math.max(0.03, y), 0.03 + Math.sin(a) * r * (0.72 + 0.3 * v), f * 0.3 * v];
    }, CLOTH_HI, CLOTH, HEM, -0.25, Math.PI + 0.25);
    const hood = sheet(22, 12, (a, v) => {
      const lat = v * 2.25, r = Math.sin(Math.min(lat, 1.75)) * 0.175 + Math.max(0, lat - 1.75) * 0.17, y = 1.93 - (1 - Math.cos(Math.min(lat, 1.9))) * 0.165 - Math.max(0, lat - 1.9) * 0.24;
      return [Math.cos(a) * r, y + (1 - v) * 0.03, 0.03 + Math.sin(a) * r * 1.05 + (1 - v) * 0.06, Math.cos(a * 6) * 0.12 * v];
    }, CLOTH_HI, CLOTH_HI, CLOTH, -0.42, Math.PI + 0.42);
    const cloth = mergeGeos([robe, cape, hood]);
    // 胸よろい：左右に割れていて、奥に芯がのぞく
    const chest = sheet(24, 9, (a, v) => {
      const y = 1.47 - v * 0.42, r = 0.23 + 0.05 * Math.sin(v * Math.PI) - 0.05 * v, front = Math.max(0, -Math.sin(a)), gap = Math.pow(front, 14) * Math.sin(Math.min(1, v * 1.25) * Math.PI);
      return [Math.cos(a) * r * 1.12, y, Math.sin(a) * r * 0.86 + gap * 0.17, -gap * 0.7 + (v < 0.12 || v > 0.9 ? 0.5 : 0)];
    }, 0x8b86a2, 0x5a5570, 0x3b374b);
    const inner = paint(xform(new THREE.SphereGeometry(0.17, 12, 8), { y: 1.25, z: 0.0 }), 0x100d18);
    const P = [chest, inner, mask(1.76, 0.0), sph({ y: 1.74, z: 0.045, sx: 0.115, sy: 0.17, sz: 0.09 }, 0x100d18, 0x100d18, 0, 1, [12, 8])];
    for (const s of [-1, 1]) {
      P.push(sph({ x: s * 0.33, y: 1.44, sx: 0.17, sy: 0.12, sz: 0.17, rz: -s * 0.4 }, 0x4a4560, 0xa49fba, 1.34, 1.56));
      P.push(xform(paint(new THREE.TorusGeometry(0.148, 0.014, 5, 18), BRASS), { x: s * 0.36, y: 1.405, rx: Math.PI / 2, ry: s * 0.4 }));
      P.push(horn([[s * 0.38, 1.5, 0.02], [s * 0.5, 1.62, 0.05], [s * 0.5, 1.8, 0.0]], 0.035, 0.004, 0x6b6680, BONE, 6, 8));
      // 額から後ろへのびる二本の角。左は折れている
      P.push(s > 0 ? horn([[0.06, 1.89, -0.03], [0.17, 2.02, 0.0], [0.24, 2.2, 0.1], [0.17, 2.4, 0.16]], 0.03, 0.004, BONE_LO, BONE, 7, 12) : horn([[-0.06, 1.89, -0.03], [-0.17, 2.02, 0.0], [-0.225, 2.13, 0.05]], 0.03, 0.02, BONE_LO, BONE, 7, 8));
    }
    P.push(xform(paint(new THREE.TorusGeometry(0.205, 0.022, 6, 28), BRASS), { y: 1.08, rx: Math.PI / 2, sy: 0.88 }));
    const arm = (s) => {
      const w = horn([[s * 0.36, 0, 0], [s * 0.41, -0.28, 0.02], [s * 0.42, -0.52, -0.01]], 0.062, 0.046, CLOTH_HI, CLOTH, 8, 8);
      const g = horn([[s * 0.42, -0.48, -0.01], [s * 0.435, -0.72, -0.02], [s * 0.44, -0.95, -0.03]], 0.066, 0.05, 0x8b86a2, 0x4a4560, 9, 6);
      const cuff = xform(paint(new THREE.TorusGeometry(0.066, 0.012, 5, 14), BRASS), { x: s * 0.42, y: -0.52, rx: Math.PI / 2 });
      const palm = sph({ x: s * 0.44, y: -1.0, z: -0.03, sx: 0.045, sy: 0.07, sz: 0.055 }, INK, 0x4a4560, -1.06, -0.94, [10, 8]);
      return [w, g, cuff, palm];
    };
    const sw = blade(1.0, 0.075, 0.018, 0x3a3550, 0xd9ccff).concat([xform(paint(new THREE.SphereGeometry(1, 10, 6), BRASS), { y: 0.0, sx: 0.12, sy: 0.022, sz: 0.03 }), paint(xform(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 7), { y: -0.1 }), INK)]);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -0.52, -0.85).normalize());
    for (const g of sw) { g.applyQuaternion(q); g.translate(0.44, -1.06, -0.1); }
    const claws = [0, 1, 2].map((i) => horn([[-0.44 + (i - 1) * 0.028, -1.04, -0.05], [-0.44 + (i - 1) * 0.04, -1.13, -0.07], [-0.44 + (i - 1) * 0.045, -1.2, -0.03]], 0.014, 0.002, 0x4a4560, BONE, 5, 5));
    const coreG = xform(new THREE.IcosahedronGeometry(0.085, 1), { y: 1.25, z: -0.1, sy: 1.35 });
    return { body: mergeGeos(P), arms: mergeGeos([...arm(-1), ...arm(1), ...sw, ...claws]), armsPivot: [0, 1.42, 0], cloth, clothY: [1.35, 0.05], clothAmp: 0.13,
      core: mergeGeos([coreG, ...eyes(1.79, -0.088)]), glowAt: [0, 1.25, -0.2], glowSize: 0.36, glowOpacity: 0.42 };
  }

  function wisp() {
    // 宙にうく魔道士：深い頭巾と白い仮面、足もとは風にほどける布だけ
    const core = mergeGeos([xform(new THREE.IcosahedronGeometry(0.13, 2), { y: -0.16, z: -0.16 }), ...eyes(0.2, -0.13, 1.15)]);
    const shards = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, t = new THREE.OctahedronGeometry(0.05, 0);
      shards.push(paintY(xform(t, { x: Math.cos(a) * 0.52, y: -0.14 + Math.sin(a * 2) * 0.09, z: Math.sin(a) * 0.52, sy: 2.4, sx: 0.8, sz: 0.5, ry: -a, rz: 0.3 }), CLOTH, 0xd9ccff, -0.25, 0.02));
    }
    const hood = sheet(26, 14, (a, v) => {
      const top = v < 0.16 ? v / 0.16 : 1, r = 0.02 + 0.19 * Math.sin(Math.min(1, v * 2.6) * Math.PI / 2) + 0.12 * Math.max(0, v - 0.35), y = 0.5 - v * 0.62;
      return [Math.cos(a) * r * top, y - 0.04 * Math.cos(a * 2) * v, 0.03 + Math.sin(a) * r + (1 - v) * (1 - v) * 0.16, Math.cos(a * 7) * 0.15 * v];
    }, CLOTH_HI, CLOTH_HI, CLOTH, -0.5, Math.PI + 0.5);
    const robe = sheet(40, 14, (a, v) => {
      const f = Math.cos(a * 7) * 0.55 + Math.cos(a * 12 + 1) * 0.35, y = 0.02 - v * (0.82 + 0.4 * rag(a, 1));
      const r = 0.17 + 0.15 * Math.sin(Math.min(1, v * 1.7) * Math.PI / 2) - 0.13 * v * v + f * 0.05 * v;
      return [Math.cos(a) * r, y, 0.04 + Math.sin(a) * r * 0.9 + v * v * 0.24, f * 0.3 * v];
    }, CLOTH_HI, CLOTH, HEM);
    const sleeves = [-1, 1].map((s) => sheet(16, 8, (a, v) => { const r = 0.05 + 0.075 * v; return [s * (0.17 + v * 0.13) + Math.cos(a) * r * 0.8, 0.0 - v * 0.16 + Math.sin(a) * r - 0.1 * v * v * (Math.sin(a) < 0 ? 1 : 0), -0.02 - v * 0.24, 0]; }, CLOTH_HI, CLOTH, HEM));
    const body = mergeGeos([mask(0.17, -0.03, 1.15, 1.12), sph({ y: 0.17, z: 0.03, sx: 0.13, sy: 0.19, sz: 0.1 }, 0x100d18, 0x100d18, 0, 1, [12, 8]), xform(paint(new THREE.TorusGeometry(0.165, 0.014, 5, 24), BRASS), { y: -0.02, z: 0.03, rx: Math.PI / 2 }),
      horn([[0, 0.33, -0.09], [0, 0.42, -0.13], [0, 0.55, -0.08]], 0.022, 0.003, BRASS_LO, BRASS, 6, 7), horn([[0.05, 0.31, -0.09], [0.1, 0.38, -0.12], [0.13, 0.48, -0.08]], 0.016, 0.003, BRASS_LO, BRASS, 6, 6), horn([[-0.05, 0.31, -0.09], [-0.1, 0.38, -0.12], [-0.13, 0.48, -0.08]], 0.016, 0.003, BRASS_LO, BRASS, 6, 6)]);
    return { core, body, arms: mergeGeos(shards), cloth: mergeGeos([hood, robe, ...sleeves]), clothY: [0.0, -1.0], clothAmp: 0.2 };
  }

  function lurker() {
    // 地をもぐる獣：重なった石の甲ら、ねじれた角、すき間の光
    const P = [], G_ = [];
    const RZ = [[-0.62, 0.40, 0.36], [-0.3, 0.52, 0.47], [0.05, 0.58, 0.52], [0.4, 0.52, 0.45], [0.72, 0.38, 0.32]];
    RZ.forEach(([z, rx, ry], i) => {
      const plate = sheet(22, 8, (a, v) => {
        const lift = 1 + 0.06 * (1 - v), ridge = Math.pow(Math.max(0, Math.sin(a)), 24) * 0.12 * (1 - v * 0.6);
        return [Math.cos(a) * rx * lift * (0.86 + 0.14 * v), 0.3 + Math.max(-0.12, Math.sin(a)) * (ry * lift + ridge), z - 0.26 + v * 0.46, (v > 0.86 ? 0.45 : 0) + 0.12 * Math.sin(a * 9 + i)];
      }, 0xb8a486, 0x8a7a68, 0x4f4650, -0.28, Math.PI + 0.28);
      P.push(plate);
      G_.push(xform(new THREE.TorusGeometry(1, 0.02, 4, 22, Math.PI), { y: 0.3, z: z - 0.24, sx: rx * 0.96, sy: ry * 0.98, sz: 1 }));
      if (i < 4) P.push(horn([[0, 0.3 + ry * 1.08, z], [0, 0.44 + ry * 1.15, z + 0.08], [0, 0.55 + ry * 1.15, z + 0.24]], 0.05, 0.005, 0x8a7a68, BONE, 6, 6));
    });
    P.push(sph({ y: 0.3, z: 0.05, sx: 0.44, sy: 0.24, sz: 0.85 }, INK, 0x4f4650, 0.05, 0.5));
    P.push(sph({ y: 0.38, z: -0.88, sx: 0.24, sy: 0.2, sz: 0.32 }, 0x4f4650, 0xa08e76, 0.2, 0.6));
    P.push(sph({ y: 0.31, z: -1.12, sx: 0.15, sy: 0.12, sz: 0.17 }, 0x3b3440, 0x8a7a68, 0.18, 0.45, [14, 9]));
    for (const s of [-1, 1]) {
      P.push(horn([[s * 0.17, 0.5, -0.86], [s * 0.42, 0.62, -0.84], [s * 0.5, 0.6, -1.16], [s * 0.34, 0.66, -1.44]], 0.07, 0.006, 0x8a7a68, BONE, 8, 14));
      P.push(horn([[s * 0.1, 0.24, -1.16], [s * 0.17, 0.2, -1.32], [s * 0.15, 0.34, -1.42]], 0.028, 0.004, BONE_LO, BONE, 6, 7));
      for (const z of [-0.42, 0.48]) { P.push(horn([[s * 0.36, 0.32, z], [s * 0.6, 0.3, z - 0.03], [s * 0.62, 0.02, z - 0.1]], 0.1, 0.055, 0x4f4650, 0x3b3440, 7, 7)); for (const k of [-1, 0, 1]) P.push(horn([[s * 0.62 + k * 0.04, 0.05, z - 0.12], [s * 0.62 + k * 0.055, 0.04, z - 0.2], [s * 0.62 + k * 0.06, 0.0, z - 0.25]], 0.022, 0.003, BONE_LO, BONE, 5, 4)); }
    }
    P.push(horn([[0, 0.34, 0.85], [0, 0.36, 1.15], [0.08, 0.5, 1.4]], 0.15, 0.02, 0x4f4650, 0x8a7a68, 8, 9));
    const belly = xform(new THREE.SphereGeometry(0.28, 14, 10), { y: 0.14, sy: 0.3, sz: 1.5 });
    const eye = [-1, 1].map((s) => xform(new THREE.SphereGeometry(1, 8, 6), { x: s * 0.13, y: 0.45, z: -1.1, sx: 0.022, sy: 0.022, sz: 0.045, ry: s * 0.4 }));
    return { body: mergeGeos(P), core: mergeGeos([belly, ...eye, ...G_]) };
  }

  function rimeguard() {
    // 氷鎧の騎士：古い鎧のすき間から氷が育ち、背中の芯をおおっている
    const P = [], A = 0x4b5876, B = 0x8fa9c9, I0 = 0x6fb4dc, I1 = 0xeafcff;
    const crystal = (x, y, z, h, r, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r * 0.72, r, h * 0.7, 6, 1), t = new THREE.ConeGeometry(r * 0.72, h * 0.3, 6, 1); g.translate(0, h * 0.35, 0); t.translate(0, h * 0.85, 0); for (const q of [g, t]) { const n = q.toNonIndexed(); n.computeVertexNormals(); P.push(xform(paintY(n, I0, I1, 0, h), { x, y, z, rx, rz })); } };
    for (const s of [-1, 1]) {
      P.push(horn([[s * 0.34, 1.2, 0], [s * 0.4, 0.75, -0.04], [s * 0.4, 0.2, 0.02]], 0.23, 0.19, B, A, 12, 8));
      P.push(sph({ x: s * 0.4, y: 0.68, z: -0.12, sx: 0.2, sy: 0.17, sz: 0.17 }, A, 0xb8cde4, 0.5, 0.85));
      P.push(sph({ x: s * 0.4, y: 0.12, z: -0.12, sx: 0.24, sy: 0.17, sz: 0.38 }, 0x353f58, B, 0, 0.3));
      P.push(xform(paint(new THREE.TorusGeometry(0.22, 0.022, 5, 20), BRASS), { x: s * 0.4, y: 0.42, rx: Math.PI / 2 }));
      P.push(sph({ x: s * 0.82, y: 2.42, sx: 0.4, sy: 0.3, sz: 0.38, rz: -s * 0.35 }, A, 0xc8dcf0, 2.15, 2.7, [20, 12]));
      P.push(xform(paint(new THREE.TorusGeometry(0.35, 0.025, 5, 24), BRASS), { x: s * 0.89, y: 2.32, rx: Math.PI / 2, ry: s * 0.35 }));
      crystal(s * 0.78, 2.58, 0.06, 0.85, 0.12, 0.2, -s * 0.45); crystal(s * 1.0, 2.5, 0.02, 0.55, 0.09, -0.1, -s * 0.85); crystal(s * 0.62, 2.62, 0.18, 0.5, 0.08, 0.5, -s * 0.1);
    }
    // 胴：胸で張り、腰でしまる。胸板は中央で合わさり、腹は三段の板
    const TR = [[0, 0.3], [0.08, 0.46], [0.22, 0.56], [0.4, 0.54], [0.5, 0.47], [0.52, 0.42], [0.66, 0.42], [0.68, 0.385], [0.82, 0.39], [0.84, 0.36], [1, 0.4]];
    P.push(sheet(36, 26, (a, v) => {
      let k = 0; while (k < TR.length - 2 && TR[k + 1][0] < v) k++;
      const f = (v - TR[k][0]) / (TR[k + 1][0] - TR[k][0]), r = TR[k][1] + (TR[k + 1][1] - TR[k][1]) * f, fr = Math.max(0, -Math.sin(a)), up = v < 0.5 ? 1 : 0;
      const pec = up * Math.pow(fr, 2) * Math.pow(Math.abs(Math.cos(a)) * 1.8, 0.8) * 0.13 * Math.sin(Math.min(1, v * 2) * Math.PI), keel = Math.pow(fr, 30) * 0.06 * up;
      return [Math.cos(a) * r * 1.22, 2.56 - v * 1.32, Math.sin(a) * r * 0.8 - (pec + keel) * 0.9, (keel ? keel * 9 : 0) + (v > 0.46 && v < 0.53 ? -0.45 : 0) + (Math.abs(v - 0.67) < 0.02 || Math.abs(v - 0.83) < 0.02 ? -0.4 : 0)];
    }, 0xc4d8ec, B, A));
    P.push(sph({ y: 2.12, z: -0.47, sx: 0.09, sy: 0.12, sz: 0.05 }, BRASS_LO, BRASS, 2.0, 2.24, [10, 8]));
    P.push(sheet(30, 6, (a, v) => { const y = 1.3 - v * 0.42 - 0.06 * Math.abs(Math.sin(a * 4)), r = 0.44 + 0.16 * v; return [Math.cos(a) * r * 1.1, y, Math.sin(a) * r * 0.9, 0.2 * Math.cos(a * 8)]; }, BRASS_LO, A, B));
    // かぶと：縦のすじと細い目の穴
    P.push(sph({ y: 2.84, z: -0.02, sx: 0.24, sy: 0.3, sz: 0.27 }, A, 0xd6e8f8, 2.6, 3.1, [20, 14]));
    P.push(xform(paint(new THREE.SphereGeometry(1, 16, 8), 0x0f1420), { y: 2.85, z: -0.2, sx: 0.17, sy: 0.034, sz: 0.09 }));
    P.push(horn([[0, 3.05, -0.27], [0, 3.17, -0.12], [0, 3.13, 0.2]], 0.045, 0.02, BRASS, BRASS_LO, 6, 8));
    for (let i = -2; i <= 2; i++) crystal(i * 0.1, 3.02 - Math.abs(i) * 0.03, 0.04, 0.52 - Math.abs(i) * 0.11, 0.05, 0.12, -i * 0.24);
    P.push(paint(xform(new THREE.SphereGeometry(0.26, 14, 10), { y: 2.05, z: 0.5, sz: 0.5 }), 0x0f1420));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; crystal(Math.cos(a) * 0.3, 2.05 + Math.sin(a) * 0.3, 0.5, 0.34, 0.06, 0.95 * Math.abs(Math.sin(a)) * Math.sign(-Math.sin(a) || 1) + 0.9, -Math.cos(a) * 0.9); }
    const arm = (s) => [horn([[s * 0.9, 0.02, 0], [s * 0.99, -0.42, 0.02], [s * 0.98, -0.8, -0.04]], 0.18, 0.15, B, A, 12, 8), sph({ x: s * 0.98, y: -0.84, z: -0.04, sx: 0.22, sy: 0.26, sz: 0.23 }, A, 0xb8cde4, -1.1, -0.6), sph({ x: s * 0.98, y: -1.16, z: -0.05, sx: 0.23, sy: 0.23, sz: 0.25 }, 0x353f58, B, -1.4, -1.0, [14, 10]), xform(paint(new THREE.TorusGeometry(0.21, 0.025, 5, 20), BRASS), { x: s * 0.98, y: -0.98, rx: Math.PI / 2 }),
      ...[0, 1, 2, 3].map((i) => { const n = new THREE.ConeGeometry(0.05, 0.3, 5).toNonIndexed(); n.computeVertexNormals(); return xform(paintY(n, I0, I1, -0.15, 0.15), { x: s * (0.98 + (i - 1.5) * 0.1), y: -1.24, z: -0.28, rx: -1.7 }); })];
    const cloth = sheet(28, 12, (a, v) => { const f = Math.cos(a * 9) * 0.6 + Math.cos(a * 15) * 0.3, y = 2.5 - v * (1.95 + 0.35 * rag(a, 3)), r = 0.62 + 0.3 * v + f * 0.06 * v; return [Math.cos(a) * r, Math.max(0.05, y), 0.12 + Math.sin(a) * r * 0.8 + (v < 0.5 && Math.abs(Math.cos(a)) < 0.42 ? 0 : 0), f * 0.25 * v]; }, 0x7f9cc4, 0x44527a, 0xbfe6ff, 0.12, Math.PI * 0.36);
    const cloth2 = sheet(28, 12, (a, v) => { const f = Math.cos(a * 9) * 0.6 + Math.cos(a * 15) * 0.3, y = 2.5 - v * (1.95 + 0.35 * rag(a, 5)), r = 0.62 + 0.3 * v + f * 0.06 * v; return [Math.cos(a) * r, Math.max(0.05, y), 0.12 + Math.sin(a) * r * 0.8, f * 0.25 * v]; }, 0x7f9cc4, 0x44527a, 0xbfe6ff, Math.PI * 0.64, Math.PI - 0.12);
    const coreG = xform(new THREE.IcosahedronGeometry(0.2, 1), { y: 2.05, z: 0.68 });
    const eye = [-1, 1].map((s) => xform(new THREE.SphereGeometry(1, 8, 6), { x: s * 0.08, y: 2.85, z: -0.285, sx: 0.045, sy: 0.016, sz: 0.012 }));
    return { body: mergeGeos(P), arms: mergeGeos([...arm(-1), ...arm(1)]), armsPivot: [0, 2.3, 0], cloth: mergeGeos([cloth, cloth2]), clothY: [2.3, 0.2], clothAmp: 0.16, core: mergeGeos([coreG, ...eye]), glowAt: [0, 2.05, 0.82], glowSize: 0.6, glowOpacity: 0.6 };
  }

  function stillheart() {
    const core = new THREE.IcosahedronGeometry(1.15, 1);
    // one shell plate (a thick pentagon) drawn 12× as instances around the core
    const shape = new THREE.Shape();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * 0.95, y = Math.sin(a) * 0.95;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.closePath();
    const plate = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
    plate.translate(0, 0, -0.11);
    const plateC = paintY(plate, COLORS.ashDark, COLORS.ashLight, -0.9, 0.9);
    const stone = paintY(new THREE.OctahedronGeometry(0.55, 0), COLORS.ashDark, COLORS.ashLight, -0.5, 0.5);
    const vein = paint(xform(new THREE.OctahedronGeometry(0.2, 0), { sx: 0.4, sy: 1.6, sz: 0.4 }), COLORS.core);
    const stones = mergeGeos([stone, vein]);
    return { core, plate: mergeGeos([plateC]), stones };
  }

  const BUILD = { thornling, husk, wisp, lurker, rimeguard, stillheart };
  function geo(type) {
    if (!geos[type]) {
      const g = (BUILD[type] || husk)();
      if (g.arms && g.armsPivot && type !== 'wisp') {
        // arms live inside the body mesh (one draw call); each instance poses them on the CPU (flat shading needs no normals)
        const pv = g.armsPivot;
        const local = g.arms.attributes.position.array.slice();
        const placed = g.arms.clone();
        placed.translate(pv[0], pv[1], pv[2]);
        const merged = mergeGeos([g.body, placed]);
        const start = g.body.attributes.position.count;
        merged.computeBoundingSphere();
        merged.boundingSphere.radius += 1.2;
        g.skin = { geo: merged, start, count: local.length / 3, local, normals: g.arms.attributes.normal.array.slice(), pivot: pv };
      }
      geos[type] = g;
    }
    return geos[type];
  }

  /** a fresh model of `type`: { root, spin (rolling/rotating group), body, arms, armsPivot, core, glow, setDanger(b), setHurt(b), setMelt(b) } */
  function build(type) {
    const g = geo(type);
    const root = new THREE.Group();
    root.name = 'enemy:' + type;
    const spin = new THREE.Group();
    root.add(spin);
    const m = { type, root, spin, body: null, arms: null, armsPivot: null, core: null, glow: null, plates: null, stones: null,
      _danger: false, _hurt: false };
    m.setArms = () => {};
    if (g.skin) {
      const K = g.skin;
      const geom = new THREE.BufferGeometry();
      const pa = new THREE.BufferAttribute(K.geo.attributes.position.array.slice(), 3);
      pa.setUsage(THREE.DynamicDrawUsage);
      geom.setAttribute('position', pa);
      const na = new THREE.BufferAttribute(K.geo.attributes.normal.array.slice(), 3); na.setUsage(THREE.DynamicDrawUsage);
      geom.setAttribute('normal', na);
      geom.setAttribute('color', K.geo.attributes.color);
      geom.boundingSphere = K.geo.boundingSphere;
      m.body = new THREE.Mesh(geom, mats.shell);
      spin.add(m.body);
      let lastA = 0;
      // swing both arms about the shoulder line (local X), like the old pivot group did
      m.setArms = (ax) => {
        if (Math.abs(ax - lastA) < 0.002) return;
        lastA = ax;
        const c = Math.cos(ax), sn = Math.sin(ax), L = K.local, P = pa.array, Q = K.normals, R = na.array, o = K.start * 3, px = K.pivot[0], py = K.pivot[1], pz = K.pivot[2];
        for (let i = 0; i < K.count; i++) {
          const x = L[i * 3], y = L[i * 3 + 1], z = L[i * 3 + 2];
          P[o + i * 3] = px + x;
          P[o + i * 3 + 1] = py + y * c - z * sn;
          P[o + i * 3 + 2] = pz + y * sn + z * c;
          R[o + i * 3 + 1] = Q[i * 3 + 1] * c - Q[i * 3 + 2] * sn; R[o + i * 3 + 2] = Q[i * 3 + 1] * sn + Q[i * 3 + 2] * c;
        }
        pa.needsUpdate = true; na.needsUpdate = true;
      };
    } else if (g.body) { m.body = new THREE.Mesh(g.body, mats.shell); spin.add(m.body); }
    if (g.arms && !g.skin) {
      // the wisp's orbiting shards: a separate spinning mesh
      m.armsPivot = new THREE.Group();
      if (g.armsPivot) m.armsPivot.position.fromArray(g.armsPivot);
      m.arms = new THREE.Mesh(g.arms, mats.shell);
      m.armsPivot.add(m.arms);
      spin.add(m.armsPivot);
    }
    if (g.cloth) { m.cloth = new THREE.Mesh(g.cloth, clothMat(type, g)); spin.add(m.cloth); }
    if (g.core) { m.core = new THREE.Mesh(g.core, mats.core); spin.add(m.core); }
    if (g.glowAt) {
      try {
        if (art && typeof art.glow === 'function') {
          m.glow = art.glow({ color: COLORS.core, size: g.glowSize, opacity: g.glowOpacity });
          m.glow.position.fromArray(g.glowAt);
          m.glowSize = g.glowSize;
          spin.add(m.glow);
        }
      } catch (e) { m.glow = null; }
    }
    if (type === 'wisp' || type === 'thornling') {
      try {
        if (art && typeof art.glow === 'function') {
          m.glowSize = type === 'wisp' ? 0.9 : 0.6;
          m.glow = type === 'wisp' ? art.glow({ color: COLORS.core, size: 0.9, opacity: 0.5 }) : art.glow({ color: COLORS.core, size: 0.6, opacity: 0.4 });
          (type === 'thornling' ? root : spin).add(m.glow);
          if (type === 'thornling') m.glow.position.set(0, 0.24, 0); else m.glow.position.set(0, -0.16, -0.2);
        }
      } catch (e) { m.glow = null; }
    }
    if (type === 'stillheart') {
      m.plates = new THREE.InstancedMesh(g.plate, mats.plate, 12);
      m.plates.frustumCulled = false;
      m.stones = new THREE.InstancedMesh(g.stones, mats.plate, 3);
      m.stones.frustumCulled = false;
      spin.add(m.plates);
      root.add(m.stones);
      try {
        if (art && typeof art.glow === 'function') { m.glow = art.glow({ color: COLORS.core, size: 5, opacity: 0.7 }); spin.add(m.glow); }
      } catch (e) { m.glow = null; }
    }
    const glowColor = (hex) => {
      const u = m.glow && m.glow.material && m.glow.material.uniforms && m.glow.material.uniforms.uColor;
      if (u && u.value && u.value.setHex) u.value.setHex(hex);
    };
    m.setDanger = (b) => {
      if (m._danger === b) return;
      m._danger = b;
      if (m.core && !m._hurt) m.core.material = b ? mats.danger : mats.core;
      if (type !== 'stillheart') glowColor(b ? COLORS.danger : COLORS.core);   // the windup glows #ff3b5c too
    };
    m.setHurt = (b) => {
      if (m._hurt === b) return;
      m._hurt = b;
      if (m.core) m.core.material = b ? mats.hurt : (m._danger ? mats.danger : mats.core);
    };
    m.setMelt = (b) => {
      const mm = b ? mats.melt : mats.shell;
      if (m.body) m.body.material = mm;
    };
    root.traverse((o) => { o.castShadow = false; o.receiveShadow = false; if (o.isMesh) o.frustumCulled = o.frustumCulled && !m.cloth; });
    return m;
  }

  return { build, mats, geo };
}
