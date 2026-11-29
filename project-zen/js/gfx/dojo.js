// js/gfx/dojo.js — 暁の間: an 8 × 8 m dojo in the indigo dark before dawn. Floor boards, glowing shoji on
// four sides, beams, a sword rack, a tray and a brazier stand, and 600 motes of dust that move in GAME time
// (when the world stops, the dust hangs in the air).
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { toon, basic, shared } from './materials.js';
import { washiTexture, floorTexture, radialTexture } from './textures.js';
import { makeRng } from '../rng.js';

const ROOM = 8, H = 3.6;

export function buildDojo(scene) {
  const g = new THREE.Group(); g.name = 'dojo';
  scene.add(g);
  scene.background = new THREE.Color(COLORS.ai);
  scene.fog = new THREE.FogExp2(COLORS.ai, 0.09);

  scene.add(new THREE.HemisphereLight(0x8fa3c8, 0x0b0e14, 0.9));
  const sun = new THREE.DirectionalLight(0xf3e6c8, 1.5);
  sun.position.set(1.5, 3, 2); scene.add(sun);

  // floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), toon(0x5a5e68, { map: floorTexture() }));
  floor.rotation.x = -Math.PI / 2; floor.name = 'floor';
  g.add(floor);
  // a pale square where the player stands (2 × 2 m, the play area)
  const mat = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.0, 4, 1, Math.PI / 4), basic(COLORS.washi, { transparent: true, opacity: 0.12 }));
  mat.rotation.x = -Math.PI / 2; mat.position.y = 0.003; mat.scale.set(1.414, 1.414, 1);
  g.add(mat);

  // shoji: glowing paper + a lattice (one InstancedMesh for all the bars)
  const paper = basic(COLORS.washi, { map: washiTexture(2), color: 0xb9ab8c });
  const bars = [];
  const barGeo = new THREE.BoxGeometry(1, 1, 1);
  const barMat = toon(0x2a2520);
  for (let side = 0; side < 4; side++) {
    const wall = new THREE.Group();
    wall.rotation.y = side * Math.PI / 2;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, 2.6), paper);
    p.position.set(0, 1.45, -ROOM / 2 + 0.01);
    wall.add(p);
    // lower wainscot and the lintel above
    const low = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, 0.16), toon(0x241f1a)); low.position.set(0, 0.08, -ROOM / 2 + 0.02); wall.add(low);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, H - 2.75), toon(0x14161c)); top.position.set(0, 2.75 + (H - 2.75) / 2, -ROOM / 2 + 0.02); wall.add(top);
    for (let i = 0; i <= 16; i++) bars.push({ wall: side, x: -ROOM / 2 + i * (ROOM / 16), y: 1.45, w: i % 4 === 0 ? 0.06 : 0.025, h: 2.6 });
    for (let k = 0; k <= 6; k++) bars.push({ wall: side, x: 0, y: 0.15 + k * (2.6 / 6), w: ROOM, h: k === 0 || k === 6 ? 0.06 : 0.022 });
    g.add(wall);
  }
  const inst = new THREE.InstancedMesh(barGeo, barMat, bars.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pv = new THREE.Vector3();
  bars.forEach((b, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.wall * Math.PI / 2);
    pv.set(b.x, b.y, -ROOM / 2 + 0.03).applyQuaternion(q);
    s.set(b.w, b.h, 0.03);
    m4.compose(pv, q, s); inst.setMatrixAt(i, m4);
  });
  g.add(inst);

  // ceiling and beams
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), toon(0x0d1017));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  for (let i = -1; i <= 1; i++) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROOM, 0.18, 0.2), toon(0x1d1a17));
    beam.position.set(0, H - 0.1, i * 2.6); g.add(beam);
  }
  // pillars in the corners
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, 0.2), toon(0x231e19));
    pil.position.set(x * (ROOM / 2 - 0.1), H / 2, z * (ROOM / 2 - 0.1)); g.add(pil);
  }

  // furniture: sword rack (right front), tray (left front), brazier stand (right)
  const furniture = new THREE.Group(); furniture.name = 'furniture'; g.add(furniture);
  const wood = toon(0x3a2c20);
  const rack = new THREE.Group(); rack.position.set(0.6, 0, -0.6);
  for (const dx of [-0.25, 0.25]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.12), wood); leg.position.set(dx, 0.45, 0); rack.add(leg);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.2), wood); foot.position.y = 0.02; rack.add(foot);
  g.add(rack);
  const tray = new THREE.Group(); tray.position.set(-0.6, 0, -0.55);
  const top2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.3), toon(0x3d1f18)); top2.position.y = 0.735; tray.add(top2);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.72, 10), toon(0x2b1712)); stem.position.y = 0.36; tray.add(stem);
  furniture.add(tray);
  const stand = new THREE.Group(); stand.position.set(0.85, 0, 0.05);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.25, 16), toon(0x2a2a2a)); bowl.position.y = 0.565; stand.add(bowl);
  const sleg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.45, 10), wood); sleg.position.y = 0.225; stand.add(sleg);
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), basic(0x8a3a1c)); ember.rotation.x = -Math.PI / 2; ember.position.y = 0.69; stand.add(ember);
  g.add(stand);

  // 600 motes of dust in game time
  const N = 600, rng = makeRng(77);
  const pos = new Float32Array(N * 3), seed = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rng() - 0.5) * 6.5; pos[i * 3 + 1] = 0.1 + rng() * 3.0; pos[i * 3 + 2] = (rng() - 0.5) * 6.5;
    seed[i * 3] = rng() * 100; seed[i * 3 + 1] = 0.3 + rng() * 0.7; seed[i * 3 + 2] = rng();
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dMat = new THREE.PointsMaterial({ size: 0.012, map: radialTexture('rgba(243,230,200,1)', 'rgba(243,230,200,0)'), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, color: 0xe9dcc0 });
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
  // stirred air: a fast hand pushes nearby motes (game time again)
  const stir = (p, v, gdt) => {
    const vx = v.x * gdt, vy = v.y * gdt, vz = v.z * gdt;
    for (let i = 0; i < N; i++) {
      const k = i * 3, dx = pos[k] - p.x, dy = pos[k + 1] - p.y, dz = pos[k + 2] - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 0.04) { const w = (1 - d2 / 0.04) * 0.6; pos[k] += vx * w; pos[k + 1] += vy * w; pos[k + 2] += vz * w; }
    }
  };

  return {
    group: g, floor, dust, updateDust, stir, furniture,
    anchors: { rack: new THREE.Vector3(0.6, 0.9, -0.6), tray: new THREE.Vector3(-0.6, 0.75, -0.55), stand: new THREE.Vector3(0.85, 0.7, 0.05) },
    update(clock) { shared.uClock.value = clock; },
  };
}
