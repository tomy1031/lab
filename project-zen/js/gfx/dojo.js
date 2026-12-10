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

  // floor
  const ftex = new THREE.CanvasTexture(floorCanvas());
  ftex.wrapS = ftex.wrapT = THREE.RepeatWrapping; ftex.repeat.set(4, 4); ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), lit(0xf4f1ea, { map: ftex, roughness: 0.6, env: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.name = 'floor';
  g.add(floor);
  const occ = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), new THREE.MeshBasicMaterial({ map: occlusionTexture(), transparent: true, depthWrite: false }));
  occ.rotation.x = -Math.PI / 2; occ.position.y = 0.002; g.add(occ);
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
    g.add(wall);
  }
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), barMat, bars.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pv = new THREE.Vector3();
  bars.forEach((b, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -b.side * Math.PI / 2);
    pv.set(b.x, b.y, FRONT + 0.03).applyQuaternion(q);
    s.set(b.w, b.h, 0.03);
    m4.compose(pv, q, s); inst.setMatrixAt(i, m4);
  });
  g.add(inst);

  // ceiling, beams, pillars: the same pale family
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), lit(0xf3f0ea, { roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  const beamMat = lit(COLORS.wood, { roughness: 0.8, env: 0.5 });
  for (let i = -1; i <= 1; i++) { const beam = new THREE.Mesh(new THREE.BoxGeometry(ROOM, 0.18, 0.2), beamMat); beam.position.set(0, H - 0.1, i * 2.6); g.add(beam); }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, 0.2), beamMat);
    pil.position.set(x * (ROOM / 2 - 0.1), H / 2, z * (ROOM / 2 - 0.1)); g.add(pil);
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
  const updateDust = (gdt) => {
    gt += gdt;
    for (let i = 0; i < N; i++) {
      const k = i * 3, sp = seed[k + 1];
      pos[k] += Math.sin(gt * 0.31 * sp + seed[k]) * 0.035 * gdt;
      pos[k + 1] += (Math.sin(gt * 0.23 + seed[k] * 1.7) * 0.03 - 0.012 * sp) * gdt;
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
    scene.fog.color.copy(RUN.fog).lerp(STILL.fog, k);
    scene.background.copy(RUN.bg).lerp(STILL.bg, k);
  };
  grade(0);

  return {
    group: g, floor, dust, updateDust, stir, furniture, grade,
    anchors: { rack: new THREE.Vector3(0.6, 0.9, -0.6), tray: new THREE.Vector3(-0.6, 0.75, -0.55), stand: new THREE.Vector3(0.85, 0.7, 0.05) },
    update(clock) { shared.uClock.value = clock; },
  };
}
