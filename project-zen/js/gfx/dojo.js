// js/gfx/dojo.js — 暁の間 (docs/LOOK.md §7). A bright, high-key dojo: washi-white shoji glowing on every side, pale
// boards, almost no texture, shadows only as a faint indigo occlusion in the corners and under things.
// Against that white, the black vessels, the indigo hands, the vermilion lines and the gold read at a glance.
// When time stops the light cools (warm white → pale blue) but stays bright; nothing is greyed.
// 600 motes of dust (dark, tiny) move in GAME time.
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { lit, basic, shared } from './materials.js';
import { radialTexture } from './textures.js';
import { makeRng } from '../rng.js';

const ROOM = 8, H = 3.6, FRONT = -ROOM / 2;
const C = (h) => new THREE.Color(h);

const RUN = { key: C(COLORS.dawn), keyI: 1.5, hemiSky: C(0xffffff), hemiGround: C(0xe6e6e8), hemiI: 1.7, paper: C(0xffffff), fog: C(0xf6f3ec), bg: C(0xf6f3ec) };
const STILL = { key: C(COLORS.aiLight), keyI: 1.25, hemiSky: C(0xeef3ff), hemiGround: C(0xd3dbec), hemiI: 1.55, paper: C(0xf1f5ff), fog: C(0xecf0f8), bg: C(0xecf0f8) };

// the places: one for the menu and stage 一, a different world for every other stage
export const PLACES = {
  dojo:     { set: 'dojo', name: '道場', bg: C(0xf6f3ec), bgStill: C(0xecf0f8), floor: 0xf4f1ea, dust: 0x55668e, fall: 0, fog: 0.03 },
  bamboo:   { set: 'bamboo', name: '竹林', bg: C(0xf1f6ee), bgStill: C(0xe6efee), floor: 0xeef0e6, dust: 0x6f8a72, fall: 0.02, fog: 0.05 },
  lake:     { set: 'lake', name: '水上の舞台', bg: C(0xf3f6fa), bgStill: C(0xe4ecf7), floor: 0xefe9de, dust: 0x6a7c9c, fall: 0, fog: 0.012, gloss: true },
  cloister: { set: 'cloister', name: '回廊', bg: C(0xf7f4ee), bgStill: C(0xeceff6), floor: 0xeeebe4, dust: 0x7a7468, fall: 0, fog: 0.04 },
  snow:     { set: 'snow', name: '雪の庭', bg: C(0xf7f9fc), bgStill: C(0xe7edf7), floor: 0xfbfcfe, dust: 0x9fb0d0, fall: 0.45, fog: 0.045 },
};

// pale boards: the faintest seams, no grain noise
function floorCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), r = makeRng(5);
  const boards = Math.round(ROOM / 0.18 / 4), bw = 512 / boards;
  for (let i = 0; i < boards; i++) {
    const v = 244 + r() * 10;
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * bw, 0, bw, 512);
    g.fillStyle = 'rgba(120,135,170,0.35)'; g.fillRect(i * bw, 0, 1, 512);
    g.fillRect(i * bw, r() * 512, bw, 1);
  }
  return c;
}

// faint indigo occlusion: darker toward the walls
function occlusionTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  for (const [x0, y0, x1, y1] of [[0, 0, 60, 0], [256, 0, 196, 0], [0, 0, 0, 60], [0, 256, 0, 196]]) {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(120,138,180,0.3)'); gr.addColorStop(1, 'rgba(120,138,180,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// reflections: a bright box with slightly brighter walls, baked once
function bakeEnvironment(renderer) {
  const env = new THREE.Scene();
  env.background = C(0xdfe3ea);
  const box = new THREE.Mesh(new THREE.BoxGeometry(ROOM, H, ROOM), new THREE.MeshBasicMaterial({ color: C(0xffffff).multiplyScalar(1.6), side: THREE.BackSide }));
  box.position.y = H / 2; env.add(box);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), new THREE.MeshBasicMaterial({ color: C(0xffffff).multiplyScalar(2.2) }));
  top.rotation.x = Math.PI / 2; top.position.y = H - 0.01; env.add(top);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), new THREE.MeshBasicMaterial({ color: 0xdedcd8 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; env.add(floor);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.03, 0.1, 20, { position: new THREE.Vector3(0, 1.4, 0) });
  pm.dispose();
  return rt.texture;
}

export function buildDojo(scene, renderer) {
  const g = new THREE.Group(); g.name = 'dojo';
  scene.add(g);
  scene.background = RUN.bg.clone();
  scene.fog = new THREE.FogExp2(RUN.fog.getHex(), 0.03);
  if (renderer) scene.environment = bakeEnvironment(renderer);

  const hemi = new THREE.HemisphereLight(RUN.hemiSky, RUN.hemiGround, RUN.hemiI); scene.add(hemi);
  const key = new THREE.DirectionalLight(RUN.key, RUN.keyI);
  key.position.set(-1.5, 4, 2.5); key.target.position.set(0.3, 1.0, -1.5);
  scene.add(key, key.target);

  // everything that belongs to the dojo room only (other places hide it)
  const room = new THREE.Group(); room.name = 'room'; g.add(room);

  // floor
  const ftex = new THREE.CanvasTexture(floorCanvas());
  ftex.wrapS = ftex.wrapT = THREE.RepeatWrapping; ftex.repeat.set(4, 4); ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), lit(0xf4f1ea, { map: ftex, roughness: 0.6, env: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.name = 'floor';
  g.add(floor);
  const occ = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), new THREE.MeshBasicMaterial({ map: occlusionTexture(), transparent: true, depthWrite: false }));
  occ.rotation.x = -Math.PI / 2; occ.position.y = 0.002; room.add(occ);
  // the play area: a thin indigo square
  const sq = new THREE.Mesh(new THREE.RingGeometry(0.988, 1.0, 4, 1, Math.PI / 4), basic(COLORS.shade, { transparent: true, opacity: 0.5 }));
  sq.rotation.x = -Math.PI / 2; sq.position.y = 0.004; sq.scale.set(1.414, 1.414, 1);
  g.add(sq);

  // shoji on all four sides: evenly glowing paper, a pale indigo-grey lattice
  const papers = [];
  const barMat = lit(0xc9cdd6, { roughness: 0.9, env: 0.3 });
  const bars = [];
  for (let side = 0; side < 4; side++) {
    const wall = new THREE.Group();
    wall.rotation.y = -side * Math.PI / 2;
    const pg = new THREE.PlaneGeometry(ROOM, 2.6, 8, 6);
    const col = new Float32Array(pg.attributes.position.count * 3);
    for (let i = 0; i < pg.attributes.position.count; i++) {
      const y = pg.attributes.position.getY(i), x = pg.attributes.position.getX(i);
      const v = (y + 1.3) / 2.6;
      const edge = Math.min(1, (ROOM / 2 - Math.abs(x)) / 0.9);          // corners fall off a little (occlusion)
      const k = (0.9 + 0.1 * v) * (0.86 + 0.14 * edge);
      col[i * 3] = k * 0.985; col[i * 3 + 1] = k * 0.99; col[i * 3 + 2] = k;
    }
    pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pm = basic(0xffffff, { vertexColors: true });
    const p = new THREE.Mesh(pg, pm); p.position.set(0, 1.45, FRONT + 0.01);
    wall.add(p); papers.push(pm);
    const low = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, 0.16), lit(COLORS.wood, { roughness: 0.8 })); low.position.set(0, 0.08, FRONT + 0.02); wall.add(low);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, H - 2.75), lit(0xeeebe4, { roughness: 0.95 })); top.position.set(0, 2.75 + (H - 2.75) / 2, FRONT + 0.02); wall.add(top);
    for (let i = 0; i <= 16; i++) bars.push({ side, x: -ROOM / 2 + i * (ROOM / 16), y: 1.45, w: i % 4 === 0 ? 0.06 : 0.018, h: 2.6 });
    for (let k = 0; k <= 6; k++) bars.push({ side, x: 0, y: 0.15 + k * (2.6 / 6), w: ROOM, h: k === 0 || k === 6 ? 0.06 : 0.018 });
    room.add(wall);
  }
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), barMat, bars.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pv = new THREE.Vector3();
  bars.forEach((b, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -b.side * Math.PI / 2);
    pv.set(b.x, b.y, FRONT + 0.03).applyQuaternion(q);
    s.set(b.w, b.h, 0.03);
    m4.compose(pv, q, s); inst.setMatrixAt(i, m4);
  });
  room.add(inst);

  // ceiling, beams, pillars: the same pale family
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), lit(0xf3f0ea, { roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; room.add(ceil);
  const beamMat = lit(COLORS.wood, { roughness: 0.8, env: 0.5 });
  for (let i = -1; i <= 1; i++) { const beam = new THREE.Mesh(new THREE.BoxGeometry(ROOM, 0.18, 0.2), beamMat); beam.position.set(0, H - 0.1, i * 2.6); room.add(beam); }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, 0.2), beamMat);
    pil.position.set(x * (ROOM / 2 - 0.1), H / 2, z * (ROOM / 2 - 0.1)); room.add(pil);
  }

  // furniture belongs to the room (pale): rack, tray, brazier stand; each with a soft contact shadow
  const furniture = new THREE.Group(); furniture.name = 'furniture'; g.add(furniture);
  const wood = lit(0xdcd6ca, { roughness: 0.7, env: 0.6, facet: true });
  const blobTex = radialTexture('rgba(100,120,170,0.55)', 'rgba(100,120,170,0)');
  const blob = (x, z, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r, r), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.005, z); furniture.add(m); };
  const rack = new THREE.Group(); rack.position.set(0.6, 0, -0.6);
  for (const dx of [-0.25, 0.25]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.12), wood); leg.position.set(dx, 0.45, 0); rack.add(leg); }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.2), wood); foot.position.y = 0.02; rack.add(foot);
  furniture.add(rack); blob(0.6, -0.6, 0.9);
  const tray = new THREE.Group(); tray.position.set(-0.6, 0, -0.55);
  const top2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.3), wood); top2.position.y = 0.735; tray.add(top2);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.72, 6), wood); stem.position.y = 0.36; tray.add(stem);
  furniture.add(tray); blob(-0.6, -0.55, 0.7);
  const stand = new THREE.Group(); stand.position.set(0.85, 0, 0.05);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.25, 8), wood); bowl.position.y = 0.565; stand.add(bowl);
  const sleg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.45, 6), wood); sleg.position.y = 0.225; stand.add(sleg);
  furniture.add(stand); blob(0.85, 0.05, 0.7);

  // dust: tiny dark motes in game time
  const N = 600, rng = makeRng(77);
  const pos = new Float32Array(N * 3), seed = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rng() - 0.5) * 6.5; pos[i * 3 + 1] = 0.1 + rng() * 3.0; pos[i * 3 + 2] = (rng() - 0.5) * 6.5;
    seed[i * 3] = rng() * 100; seed[i * 3 + 1] = 0.3 + rng() * 0.7; seed[i * 3 + 2] = rng();
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dMat = new THREE.PointsMaterial({ size: 0.007, transparent: true, opacity: 0.45, depthWrite: false, sizeAttenuation: true, color: 0x55668e });
  const dust = new THREE.Points(dGeo, dMat); dust.frustumCulled = false;
  g.add(dust);
  let gt = 0;
  let place = PLACES.dojo;
  const updateDust = (gdt) => {
    gt += gdt;
    for (let i = 0; i < N; i++) {
      const k = i * 3, sp = seed[k + 1];
      pos[k] += Math.sin(gt * 0.31 * sp + seed[k]) * 0.035 * gdt;
      pos[k + 1] += (Math.sin(gt * 0.23 + seed[k] * 1.7) * 0.03 - (0.012 + place.fall) * sp) * gdt;
      pos[k + 2] += Math.cos(gt * 0.27 * sp + seed[k] * 0.6) * 0.035 * gdt;
      if (pos[k + 1] < 0.05) pos[k + 1] = 3.1;
    }
    dGeo.attributes.position.needsUpdate = true;
  };
  const stir = (p, v, gdt) => {
    const vx = v.x * gdt, vy = v.y * gdt, vz = v.z * gdt;
    for (let i = 0; i < N; i++) {
      const k = i * 3, dx = pos[k] - p.x, dy = pos[k + 1] - p.y, dz = pos[k + 2] - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 0.04) { const w = (1 - d2 / 0.04) * 0.6; pos[k] += vx * w; pos[k + 1] += vy * w; pos[k + 2] += vz * w; }
    }
  };

  // the light follows time: k = 0 running (warm white) … 1 still (pale blue)
  const grade = (k) => {
    const L = (a, b) => a + (b - a) * k;
    key.color.copy(RUN.key).lerp(STILL.key, k); key.intensity = L(RUN.keyI, STILL.keyI);
    hemi.color.copy(RUN.hemiSky).lerp(STILL.hemiSky, k); hemi.groundColor.copy(RUN.hemiGround).lerp(STILL.hemiGround, k); hemi.intensity = L(RUN.hemiI, STILL.hemiI);
    for (const pm of papers) pm.color.copy(RUN.paper).lerp(STILL.paper, k);
    scene.fog.color.copy(place.bg).lerp(place.bgStill, k);
    scene.background.copy(scene.fog.color);
  };
  // ---------- the other places (docs/LOOK.md §9): same light, same rules of colour, a different world each time ----------
  const sets = { dojo: room };
  const pale = (hex, o = {}) => lit(hex, { roughness: 0.9, env: 0.4, facet: true, ...o });
  const scatter = (geo, mat, n, fn) => {
    const im = new THREE.InstancedMesh(geo, mat, n); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const o = fn(i); P.set(...o.p); Q.setFromEuler(E.set(...(o.r || [0, 0, 0]))); S.set(...(o.s || [1, 1, 1])); M.compose(P, Q, S); im.setMatrixAt(i, M); }
    im.frustumCulled = false; return im;
  };
  const rp = makeRng(404);
  // 竹林: tall pale stalks all around, leaves high up
  {
    const G = sets.bamboo = new THREE.Group();
    const spot = () => { const a = rp() * Math.PI * 2, r = 4.3 + rp() * 9; return [Math.cos(a) * r, Math.sin(a) * r]; };
    G.add(scatter(new THREE.CylinderGeometry(0.05, 0.065, 9, 6), pale(0x9fc0a4), 150, () => { const [x, z] = spot(); return { p: [x, 4.5, z], r: [(rp() - 0.5) * 0.08, rp() * 3, (rp() - 0.5) * 0.08], s: [0.7 + rp() * 0.8, 1, 0.7 + rp() * 0.8] }; }));
    G.add(scatter(new THREE.ConeGeometry(0.9, 2.2, 5), pale(0xb9d6bb), 70, () => { const [x, z] = spot(); return { p: [x, 6.5 + rp() * 2.5, z], r: [rp() * 0.6, rp() * 3, rp() * 0.6], s: [1 + rp(), 0.5 + rp() * 0.5, 1 + rp()] }; }));
  }
  // 水上の舞台: a wooden stage on still water, posts along the edge, far pale mountains
  {
    const G = sets.lake = new THREE.Group();
    const water = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), lit(0xbfd3ea, { roughness: 0.1, env: 1.2 })); water.rotation.x = -Math.PI / 2; water.position.y = -0.35; G.add(water);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(ROOM + 0.3, 0.34, ROOM + 0.3), pale(0xd9d5cb)); skirt.position.y = -0.175; G.add(skirt);
    G.add(scatter(new THREE.BoxGeometry(0.12, 0.9, 0.12), pale(0xcdc7ba), 36, (i) => { const side = i % 4, t = (Math.floor(i / 4) / 8) * ROOM - ROOM / 2; const e = ROOM / 2 + 0.05; return { p: side === 0 ? [t, 0.45, -e] : side === 1 ? [t, 0.45, e] : side === 2 ? [-e, 0.45, t] : [e, 0.45, t] }; }));
    G.add(scatter(new THREE.BoxGeometry(ROOM + 0.2, 0.07, 0.07), pale(0xcdc7ba), 4, (i) => { const e = ROOM / 2 + 0.05; return { p: i < 2 ? [0, 0.85, i ? e : -e] : [i === 2 ? -e : e, 0.85, 0], r: [0, i < 2 ? 0 : Math.PI / 2, 0] }; }));
    G.add(scatter(new THREE.ConeGeometry(14, 9, 5), pale(0xc3d0e2), 9, (i) => { const a = (i / 9) * Math.PI * 2 + 0.3; const r = 46 + rp() * 14; return { p: [Math.cos(a) * r, 3.6 + rp() * 2, Math.sin(a) * r], r: [0, rp() * 3, 0], s: [1 + rp(), 0.8 + rp() * 0.9, 1 + rp()] }; }));
  }
  // 回廊: two long rows of great round pillars under a slatted roof, open at both ends
  {
    const G = sets.cloister = new THREE.Group();
    G.add(scatter(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 8), pale(0xd8d4ca), 28, (i) => ({ p: [(i % 2 ? 1 : -1) * 4.3, 2.6, -19.5 + Math.floor(i / 2) * 3] })));
    G.add(scatter(new THREE.BoxGeometry(0.9, 0.5, 0.9), pale(0xdad6cd), 28, (i) => ({ p: [(i % 2 ? 1 : -1) * 4.3, 0.25, -19.5 + Math.floor(i / 2) * 3] })));
    G.add(scatter(new THREE.BoxGeometry(0.5, 0.4, 42), pale(0xdad6cd), 2, (i) => ({ p: [(i ? 1 : -1) * 4.3, 5.3, 0] })));
    G.add(scatter(new THREE.BoxGeometry(9.4, 0.14, 0.3), pale(0xe9e6df), 34, (i) => ({ p: [0, 5.6, -20 + i * 1.22] })));
    const far = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), lit(0xf1eee7, { roughness: 1 })); far.rotation.x = -Math.PI / 2; far.position.y = -0.01; G.add(far);
  }
  // 雪の庭: standing stones and bare trunks in snow; the dust falls as snow (and hangs when you stop)
  {
    const G = sets.snow = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), lit(0xfbfcfe, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.008; G.add(ground);
    G.add(scatter(new THREE.IcosahedronGeometry(1, 0), pale(0xaab3c4), 16, () => { const a = rp() * Math.PI * 2, r = 4.6 + rp() * 7; const h = 0.5 + rp() * 1.4; return { p: [Math.cos(a) * r, h * 0.55, Math.sin(a) * r], r: [rp(), rp() * 3, rp()], s: [0.5 + rp() * 0.7, h, 0.5 + rp() * 0.6] }; }));
    G.add(scatter(new THREE.CylinderGeometry(0.07, 0.16, 6, 5), pale(0x9aa5ba), 26, () => { const a = rp() * Math.PI * 2, r = 6 + rp() * 12; return { p: [Math.cos(a) * r, 3, Math.sin(a) * r], r: [(rp() - 0.5) * 0.25, rp() * 3, (rp() - 0.5) * 0.25] }; }));
    G.add(scatter(new THREE.ConeGeometry(1.5, 1.1, 6), pale(0xf2f5fa), 26, () => { const a = rp() * Math.PI * 2, r = 6 + rp() * 12; return { p: [Math.cos(a) * r, 4.5 + rp() * 1.6, Math.sin(a) * r], r: [0, rp() * 3, 0], s: [1 + rp() * 0.6, 0.6, 1 + rp() * 0.6] }; }));
  }
  for (const k in sets) if (k !== 'dojo') { sets[k].visible = false; g.add(sets[k]); }
  const setPlace = (name) => {
    place = PLACES[name] || PLACES.dojo;
    for (const k in sets) sets[k].visible = sets[k] === sets[place.set];
    floor.material.color.set(place.floor);
    floor.material.roughness = place.gloss ? 0.3 : 0.6;
    dMat.color.set(place.dust); dMat.size = place.fall ? 0.016 : 0.007; dMat.opacity = place.fall ? 0.9 : 0.45;
    scene.fog.density = place.fog;
    grade(shared.uStill.value);
    return place;
  };
  grade(0);

  return {
    group: g, floor, dust, updateDust, stir, furniture, grade, setPlace, get place() { return place; },
    anchors: { rack: new THREE.Vector3(0.6, 0.9, -0.6), tray: new THREE.Vector3(-0.6, 0.75, -0.55), stand: new THREE.Vector3(0.85, 0.7, 0.05) },
    update(clock) { shared.uClock.value = clock; },
  };
}
