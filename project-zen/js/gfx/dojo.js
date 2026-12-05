// js/gfx/dojo.js — 暁の間 (docs/LOOK.md). A dark dojo lit by one thing: the dawn behind the shoji in front of you.
// The vessels stand against it as backlit silhouettes; the floor is dark, glossy wood that carries long
// reflections of the light; the other walls stay low. When time stops the same light turns to moonlit indigo
// (the light changes colour; nothing is greyed). 600 motes of dust move in GAME time.
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { lit, basic, shared } from './materials.js';
import { radialTexture } from './textures.js';
import { makeRng } from '../rng.js';

const ROOM = 8, H = 3.6, FRONT = -ROOM / 2;
const C = (h) => new THREE.Color(h);

// the light by time: moving = dawn, still = moon
const DAWN = { key: C(COLORS.dawn), keyI: 2.6, fill: C(0x7a8ab0), fillI: 1.5, hemiSky: C(0x1d2a4d), hemiI: 0.55, paper: C(COLORS.shoji), paperI: 1.7, fog: C(0x0a0f1d), shaft: 0.11 };
const MOON = { key: C(COLORS.aiLight), keyI: 1.5, fill: C(0x5f74a8), fillI: 1.1, hemiSky: C(0x16244a), hemiI: 0.5, paper: C(0xa3b3d2), paperI: 0.8, fog: C(0x060a16), shaft: 0.045 };

// dark, low-contrast boards: broad tone variation, no speckle
function floorCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), r = makeRng(5);
  const boards = Math.round(ROOM / 0.18 / 4), bw = 512 / boards;
  for (let i = 0; i < boards; i++) {
    const v = 118 + r() * 30;
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * bw, 0, bw, 512);
    // long soft grain
    for (let k = 0; k < 6; k++) {
      const x = i * bw + r() * bw, a = 0.035 + r() * 0.04;
      const gr = g.createLinearGradient(x - 3, 0, x + 3, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - 3, 0, 6, 512);
    }
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(i * bw, 0, 1, 512);
    g.fillRect(i * bw, r() * 512, bw, 1);
  }
  return c;
}

// the reflections: a tiny version of the room with its light, baked once into a PMREM environment map
function bakeEnvironment(renderer) {
  const env = new THREE.Scene();
  env.background = C(0x05070d);
  const box = new THREE.Mesh(new THREE.BoxGeometry(ROOM, H, ROOM), new THREE.MeshBasicMaterial({ color: 0x0b1020, side: THREE.BackSide }));
  box.position.y = H / 2; env.add(box);
  const glowPanel = (w, h, x, y, z, ry, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry; env.add(m);
  };
  glowPanel(ROOM * 0.95, 1.4, 0, 0.9, FRONT + 0.05, 0, C(COLORS.shoji).multiplyScalar(5));      // the dawn, low and bright
  glowPanel(ROOM * 0.95, 1.2, 0, 2.0, FRONT + 0.05, 0, C(COLORS.shoji).multiplyScalar(1.6));
  glowPanel(ROOM * 0.9, 1.8, -ROOM / 2 + 0.05, 1.3, 0, Math.PI / 2, C(0x8aa3d8).multiplyScalar(0.35)); // cool side light
  glowPanel(ROOM * 0.9, 1.8, ROOM / 2 - 0.05, 1.3, 0, -Math.PI / 2, C(0x8aa3d8).multiplyScalar(0.3));
  glowPanel(ROOM * 0.9, 1.6, 0, 1.4, -FRONT - 0.05, Math.PI, C(0x9aa9c8).multiplyScalar(0.55));          // a soft glow behind you: things you hold show their surface
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), new THREE.MeshBasicMaterial({ color: 0x07080b }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; env.add(floor);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.02, 0.1, 20, { position: new THREE.Vector3(0, 1.4, 0) });
  pm.dispose();
  return rt.texture;
}

export function buildDojo(scene, renderer) {
  const g = new THREE.Group(); g.name = 'dojo';
  scene.add(g);
  scene.background = C(0x04060c);
  scene.fog = new THREE.FogExp2(DAWN.fog.getHex(), 0.055);
  if (renderer) scene.environment = bakeEnvironment(renderer);

  // light: a cool sky, the dawn behind the vessels (they are backlit), a faint cool fill from behind you
  const hemi = new THREE.HemisphereLight(DAWN.hemiSky, 0x040303, DAWN.hemiI); scene.add(hemi);
  const key = new THREE.DirectionalLight(DAWN.key, DAWN.keyI);
  key.position.set(-1.2, 1.3, FRONT); key.target.position.set(0.3, 1.1, 1.5);
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(DAWN.fill, DAWN.fillI);
  fill.position.set(0.6, 2.2, 3.5); scene.add(fill);

  // floor: 濡羽 boards, glossy enough to carry the light
  const ftex = new THREE.CanvasTexture(floorCanvas());
  ftex.wrapS = ftex.wrapT = THREE.RepeatWrapping; ftex.repeat.set(4, 4); ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 8;
  const rtex = new THREE.CanvasTexture(floorCanvas()); rtex.wrapS = rtex.wrapT = THREE.RepeatWrapping; rtex.repeat.set(4, 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), lit(COLORS.floor, { map: ftex, roughness: 0.38, roughnessMap: rtex, env: 1.3 }));
  floor.rotation.x = -Math.PI / 2; floor.name = 'floor';
  g.add(floor);
  // the play area: a faint square line
  const sq = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.0, 4, 1, Math.PI / 4), basic(0x6b6455, { transparent: true, opacity: 0.25 }));
  sq.rotation.x = -Math.PI / 2; sq.position.y = 0.003; sq.scale.set(1.414, 1.414, 1);
  g.add(sq);

  // shoji: smooth paper (no grain) that glows brighter low down; dark lattice in front of it
  const papers = [];
  const barGeo = new THREE.BoxGeometry(1, 1, 1);
  const barMat = lit(0x17120e, { roughness: 0.6 });
  const bars = [];
  const strength = [1, 0.07, 0.025, 0.07];  // front, right, back, left: only the dawn side is lit
  for (let side = 0; side < 4; side++) {
    const wall = new THREE.Group();
    wall.rotation.y = -side * Math.PI / 2;
    const pg = new THREE.PlaneGeometry(ROOM, 2.6, 16, 12);
    const col = new Float32Array(pg.attributes.position.count * 3);
    for (let i = 0; i < pg.attributes.position.count; i++) {
      const x = pg.attributes.position.getX(i), y = pg.attributes.position.getY(i);
      const v = (y + 1.3) / 2.6;                                  // 0 bottom … 1 top
      const low = 0.1 + 0.9 * Math.pow(1 - v, 2.2);              // the low sun: bright at the bottom
      const across = 0.75 + 0.25 * Math.cos((x / ROOM) * Math.PI);
      const k = low * across * strength[side];
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
    }
    pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pm = basic(DAWN.paper.clone().multiplyScalar(DAWN.paperI), { vertexColors: true });
    const p = new THREE.Mesh(pg, pm);
    p.position.set(0, 1.45, FRONT + 0.01);
    wall.add(p); papers.push(pm);
    const low = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, 0.16), lit(0x0f0c0a, { roughness: 0.5 })); low.position.set(0, 0.08, FRONT + 0.02); wall.add(low);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, H - 2.75), lit(0x0a0b0f, { roughness: 0.9 })); top.position.set(0, 2.75 + (H - 2.75) / 2, FRONT + 0.02); wall.add(top);
    for (let i = 0; i <= 16; i++) bars.push({ side, x: -ROOM / 2 + i * (ROOM / 16), y: 1.45, w: i % 4 === 0 ? 0.07 : 0.022, h: 2.6 });
    for (let k = 0; k <= 6; k++) bars.push({ side, x: 0, y: 0.15 + k * (2.6 / 6), w: ROOM, h: k === 0 || k === 6 ? 0.07 : 0.02 });
    g.add(wall);
  }
  const inst = new THREE.InstancedMesh(barGeo, barMat, bars.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pv = new THREE.Vector3();
  bars.forEach((b, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -b.side * Math.PI / 2);
    pv.set(b.x, b.y, FRONT + 0.035).applyQuaternion(q);
    s.set(b.w, b.h, 0.035);
    m4.compose(pv, q, s); inst.setMatrixAt(i, m4);
  });
  g.add(inst);

  // ceiling, beams, pillars: dark wood that only catches edges of light
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), lit(0x07080b, { roughness: 0.95 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  const beamMat = lit(COLORS.wood, { roughness: 0.55 });
  for (let i = -1; i <= 1; i++) { const beam = new THREE.Mesh(new THREE.BoxGeometry(ROOM, 0.18, 0.2), beamMat); beam.position.set(0, H - 0.1, i * 2.6); g.add(beam); }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, 0.2), beamMat);
    pil.position.set(x * (ROOM / 2 - 0.1), H / 2, z * (ROOM / 2 - 0.1)); g.add(pil);
  }

  // light shafts from the low dawn: thin additive planes, fading toward the player
  const shaftTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const x = c.getContext('2d');
    const gy = x.createLinearGradient(0, 0, 0, 256); gy.addColorStop(0, 'rgba(255,255,255,1)'); gy.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gy; x.fillRect(0, 0, 64, 256);
    x.globalCompositeOperation = 'destination-in';
    const gx = x.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.5, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gx; x.fillRect(0, 0, 64, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const shaftMat = new THREE.MeshBasicMaterial({ map: shaftTex, color: DAWN.key, transparent: true, opacity: DAWN.shaft, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const shafts = new THREE.Group();
  const rs = makeRng(21);
  for (let i = 0; i < 7; i++) {
    const w = 0.35 + rs() * 0.5, len = 3.4 + rs() * 1.6;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), shaftMat);
    // from a slot in the front shoji at about 1 m, sloping down toward the room centre
    m.position.set(-2.6 + i * 0.85 + rs() * 0.3, 0.55, FRONT + len / 2 * 0.92);
    m.rotation.set(-Math.PI / 2 + 0.38, 0, 0);
    shafts.add(m);
  }
  g.add(shafts);

  // furniture: rack (right front), tray (left front), brazier stand (right) — black lacquer and dark wood
  const furniture = new THREE.Group(); furniture.name = 'furniture'; g.add(furniture);
  const wood = lit(COLORS.wood, { roughness: 0.5 });
  const lacquer = lit(0x1c1714, { roughness: 0.2, env: 1.4 });
  const rack = new THREE.Group(); rack.position.set(0.6, 0, -0.6);
  for (const dx of [-0.25, 0.25]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.12), lacquer); leg.position.set(dx, 0.45, 0); rack.add(leg); }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.2), lacquer); foot.position.y = 0.02; rack.add(foot);
  furniture.add(rack);
  const tray = new THREE.Group(); tray.position.set(-0.6, 0, -0.55);
  const top2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.3), lacquer); top2.position.y = 0.735; tray.add(top2);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.72, 16), lacquer); stem.position.y = 0.36; tray.add(stem);
  furniture.add(tray);
  const stand = new THREE.Group(); stand.position.set(0.85, 0, 0.05);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.25, 24), lit(0x1a1a1b, { roughness: 0.65, metalness: 0.5 })); bowl.position.y = 0.565; stand.add(bowl);
  const sleg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.45, 16), wood); sleg.position.y = 0.225; stand.add(sleg);
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), lit(0x2b2826, { roughness: 1 })); ash.rotation.x = -Math.PI / 2; ash.position.y = 0.69; stand.add(ash);
  furniture.add(stand);

  // 600 motes of dust in game time: warm white, faint
  const N = 600, rng = makeRng(77);
  const pos = new Float32Array(N * 3), seed = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rng() - 0.5) * 6.5; pos[i * 3 + 1] = 0.1 + rng() * 3.0; pos[i * 3 + 2] = (rng() - 0.5) * 6.5;
    seed[i * 3] = rng() * 100; seed[i * 3 + 1] = 0.3 + rng() * 0.7; seed[i * 3 + 2] = rng();
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dMat = new THREE.PointsMaterial({ size: 0.011, map: radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, color: DAWN.key.clone().multiplyScalar(1.2) });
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

  // the light follows time: k = 0 moving (dawn) … 1 still (moon)
  const tmpC = new THREE.Color();
  const grade = (k) => {
    const L = (a, b) => a + (b - a) * k;
    key.color.copy(DAWN.key).lerp(MOON.key, k); key.intensity = L(DAWN.keyI, MOON.keyI);
    fill.color.copy(DAWN.fill).lerp(MOON.fill, k); fill.intensity = L(DAWN.fillI, MOON.fillI);
    hemi.color.copy(DAWN.hemiSky).lerp(MOON.hemiSky, k); hemi.intensity = L(DAWN.hemiI, MOON.hemiI);
    tmpC.copy(DAWN.paper).multiplyScalar(DAWN.paperI).lerp(tmpC.clone().copy(MOON.paper).multiplyScalar(MOON.paperI), k);
    for (const pm of papers) pm.color.copy(tmpC);
    scene.fog.color.copy(DAWN.fog).lerp(MOON.fog, k);
    shaftMat.opacity = L(DAWN.shaft, MOON.shaft); shaftMat.color.copy(key.color);
    dMat.color.copy(key.color).multiplyScalar(1.2);
  };
  grade(0);

  return {
    group: g, floor, dust, updateDust, stir, furniture, grade,
    anchors: { rack: new THREE.Vector3(0.6, 0.9, -0.6), tray: new THREE.Vector3(-0.6, 0.75, -0.55), stand: new THREE.Vector3(0.85, 0.7, 0.05) },
    update(clock) { shared.uClock.value = clock; },
  };
}
