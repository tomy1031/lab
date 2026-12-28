// js/world.js — the hall: an ITTF table (2.74 × 1.525 m, 76 cm high, a matt blue top with 2 cm white edge lines
// and the 3 mm centre line, a 25 mm top on a steel roll-away undercarriage with castors), the net assembly (15.25 cm,
// posts and clamps 15.25 cm outside the side lines), the red competition floor inside 75 cm barriers (14 × 7 m),
// the umpire's table with a flip score, a towel box, an LED screen (the score or the length of the rally, and every
// message to you), spectators who get up and cheer, and overhead lights — a brightly lit court in an evening hall. Textures are painted on canvases.
import * as THREE from 'three';
import { TABLE, NET, ROOM } from './physics.js';
import { Parts, ball, loft, geometry } from './rig.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctex = (c, rep = [1, 1]) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  return t;
};

function tableTopTexture() {
  // 1 px = 2.5 mm: 1096 × 610 → the full top
  const W = 1096, Hh = 610, c = canvas(W, Hh), g = c.getContext('2d');
  g.fillStyle = '#18407e'; g.fillRect(0, 0, W, Hh);
  // a faint, even matt finish
  const img = g.getImageData(0, 0, W, Hh);
  for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * 7; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
  g.putImageData(img, 0, 0);
  g.fillStyle = '#f4f6f8';
  const L = 8;                                        // 20 mm lines
  g.fillRect(0, 0, W, L); g.fillRect(0, Hh - L, W, L); g.fillRect(0, 0, L, Hh); g.fillRect(W - L, 0, L, Hh);
  g.fillRect(0, Hh / 2 - 0.6, W, 1.2);                // 3 mm centre line (doubles)
  // a small maker's mark near each end
  g.save(); g.globalAlpha = 0.35; g.fillStyle = '#c9d6ea'; g.font = 'bold 16px Arial'; g.textAlign = 'center';
  g.translate(W - 60, Hh - 22); g.fillText('SPIN TABLE 25', 0, 0); g.restore();
  g.save(); g.globalAlpha = 0.35; g.fillStyle = '#c9d6ea'; g.font = 'bold 16px Arial'; g.textAlign = 'center';
  g.translate(60, 22); g.rotate(Math.PI); g.fillText('SPIN TABLE 25', 0, 0); g.restore();
  const t = ctex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function floorTexture() {
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#7b2026'; g.fillRect(0, 0, 512, 512);
  const img = g.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * 14; img.data[i] += n; img.data[i + 1] += n * 0.5; img.data[i + 2] += n * 0.5; }
  g.putImageData(img, 0, 0);
  return ctex(c, [3.5, 7]);
}
function hallFloorTexture() {
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#2a2622'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    for (let x = (y / 32) % 2 ? -64 : 0; x < 512; x += 128) {
      g.fillStyle = `rgb(${46 + Math.random() * 10},${38 + Math.random() * 8},${30 + Math.random() * 6})`;
      g.fillRect(x + 1, y + 1, 126, 30);
    }
  }
  return ctex(c, [16, 16]);
}
function barrierTexture() {
  const c = canvas(1024, 128), g = c.getContext('2d');
  g.fillStyle = '#0f2347'; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = '#1d3a73'; g.fillRect(0, 104, 1024, 24);
  g.fillStyle = '#ffffff'; g.font = 'italic 900 58px Arial, sans-serif'; g.textBaseline = 'middle';
  g.fillText('SPIN TABLE', 40, 56);
  g.fillStyle = '#ffd23f'; g.font = 'bold 34px Arial, sans-serif';
  g.fillText('OPEN 2026', 440, 58);
  g.fillStyle = '#9fc2ff'; g.font = 'bold 30px Arial, sans-serif';
  g.fillText('● TABLE TENNIS', 700, 58);
  return ctex(c, [1, 1]);
}
function netTexture() {
  const c = canvas(256, 64), g = c.getContext('2d');
  g.clearRect(0, 0, 256, 64);
  g.strokeStyle = 'rgba(10,16,40,0.95)'; g.lineWidth = 1.4;
  for (let x = 0; x <= 256; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
  for (let y = 0; y <= 64; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  const t = ctex(c, [7, 1]);
  return t;
}

/**
 * Merge every static mesh under `root` into one mesh per material (fewer draw calls on Quest). Meshes with
 * several materials are split by their groups. Instanced meshes are left as they are.
 */
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map(), olds = [];
  const nm = new THREE.Matrix3();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep) return;
    olds.push(o);
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    nm.getNormalMatrix(o.matrixWorld);
    for (const gr of groups) {
      const mat = mats[gr.materialIndex];
      if (!mat) continue;
      if (!buckets.has(mat)) buckets.set(mat, { pos: [], nor: [], uv: [], cast: false, recv: false, order: o.renderOrder });
      const B = buckets.get(mat);
      B.cast ||= o.castShadow; B.recv ||= o.receiveShadow;
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      const v = new THREE.Vector3();
      for (let i = gr.start; i < gr.start + gr.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); B.pos.push(v.x, v.y, v.z);
        if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); B.nor.push(v.x, v.y, v.z); } else B.nor.push(0, 1, 0);
        if (U) B.uv.push(U.getX(i), U.getY(i)); else B.uv.push(0, 0);
      }
    }
  });
  for (const o of olds) o.removeFromParent();
  for (const [mat, B] of buckets) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = B.cast; m.receiveShadow = B.recv; m.renderOrder = B.order;
    m.matrixAutoUpdate = false;
    root.add(m);
  }
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);
}

export class World {
  constructor(scene, renderer, opts = {}) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    scene.background = new THREE.Color(0x0a1022);
    scene.fog = new THREE.Fog(0x0a1022, 18, 60);
    this.lights(renderer, opts);
    this.floor();
    this.table();
    this.net();
    this.barriers();
    this.officials();
    this.hall(opts);
    this.screen = new Screen(this.root);
    // everything above is static: one draw call per material
    mergeStatic(this.root);
    if (!opts.lite) this.crowd = new Crowd(this.root);
  }
  tick(dt) { if (this.crowd) this.crowd.tick(dt); this.screen.tick(dt); }

  lights(renderer, opts) {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0xc8d6ff, 0x2a1a18, 0.55));
    const key = new THREE.DirectionalLight(0xfff4e6, 2.6);
    key.position.set(1.2, 8, 2.0);
    key.target.position.set(0, 0.7, 0);
    key.castShadow = opts.shadows !== false;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = -2.6; sc.right = 2.6; sc.top = 3.6; sc.bottom = -3.6; sc.near = 4; sc.far = 12;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01;
    key.shadow.radius = 3;
    s.add(key); s.add(key.target);
    this.key = key;
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.7);
    fill.position.set(-3, 5, -4);
    s.add(fill);
    // a soft environment for reflections (paddle, ball, table varnish)
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x0c0f18);
    const panel = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const [x, z] of [[-2, -3], [2, -3], [-2, 3], [2, 3], [0, 0]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.0), panel);
      m.position.set(x, 6, z); m.rotation.x = Math.PI / 2; env.add(m);
    }
    const red = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x5a1a1e }));
    red.rotation.x = -Math.PI / 2; env.add(red);
    s.environment = pm.fromScene(env, 0.04).texture;
    s.environmentIntensity = 0.45;
    pm.dispose();
  }

  floor() {
    const hall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: hallFloorTexture(), roughness: 0.75 }));
    hall.rotation.x = -Math.PI / 2; hall.position.y = -0.02; hall.receiveShadow = true;
    this.root.add(hall);
    const court = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.halfX * 2, ROOM.halfZ * 2), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.62, metalness: 0 }));
    court.rotation.x = -Math.PI / 2; court.receiveShadow = true;
    this.root.add(court);
  }

  table() {
    const T = TABLE;
    const g = new THREE.Group();
    this.tableGroup = g;
    const blue = new THREE.MeshStandardMaterial({ color: 0x163b74, roughness: 0.6 });
    const top = new THREE.MeshPhysicalMaterial({ map: tableTopTexture(), roughness: 0.58, metalness: 0, clearcoat: 0.08, clearcoatRoughness: 0.6 });
    // the top: one slab, the texture turned so its long side runs along z
    const geo = new THREE.BoxGeometry(T.halfW * 2, T.thick, T.halfL * 2);
    const uv = geo.attributes.uv;
    // remap the +y face's UVs so u runs along z (the texture is 2.74 m wide)
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      if (nor.getY(i) > 0.5) uv.setXY(i, (pos.getZ(i) + T.halfL) / (2 * T.halfL), (pos.getX(i) + T.halfW) / (2 * T.halfW));
    }
    const slab = new THREE.Mesh(geo, [blue, blue, top, blue, blue, blue]);
    slab.position.y = T.h - T.thick / 2;
    slab.receiveShadow = true; slab.castShadow = true;
    g.add(slab);
    // a thin dark gap between the two halves (the net hides most of it)
    const gap = new THREE.Mesh(new THREE.BoxGeometry(T.halfW * 2 + 0.001, 0.002, 0.003), new THREE.MeshBasicMaterial({ color: 0x0b1530 }));
    gap.position.y = T.h - 0.0005;
    g.add(gap);
    // undercarriage: a steel apron under each half, folding legs, a central frame and castors
    const steel = new THREE.MeshStandardMaterial({ color: 0x1c2638, roughness: 0.45, metalness: 0.6 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.7 });
    const add = (geo2, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo2, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
    for (const s of [1, -1]) {
      // apron rails 5 cm in from the edges
      add(new THREE.BoxGeometry(0.03, 0.05, 1.25), steel, T.halfW - 0.07, T.h - T.thick - 0.025, s * 0.68);
      add(new THREE.BoxGeometry(0.03, 0.05, 1.25), steel, -T.halfW + 0.07, T.h - T.thick - 0.025, s * 0.68);
      add(new THREE.BoxGeometry(T.halfW * 2 - 0.14, 0.05, 0.03), steel, 0, T.h - T.thick - 0.025, s * (T.halfL - 0.08));
      // the legs: a square-section frame near each end, slanting in
      for (const sx of [1, -1]) {
        const lx = sx * (T.halfW - 0.13), lz = s * (T.halfL - 0.32);
        const leg = add(new THREE.BoxGeometry(0.05, 0.72, 0.05), steel, lx, 0.36 + 0.02, lz, s * 0.06, 0, 0);
        leg.position.z -= s * 0.02;
        // castor
        add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), dark, lx, 0.035, lz - s * 0.04, 0, 0, Math.PI / 2);
        add(new THREE.BoxGeometry(0.05, 0.04, 0.06), steel, lx, 0.07, lz - s * 0.04);
      }
      add(new THREE.BoxGeometry(T.halfW * 2 - 0.26, 0.04, 0.04), steel, 0, 0.22, s * (T.halfL - 0.34));
      // the central frame: a tube from the leg cross-bar to the middle
      add(new THREE.BoxGeometry(0.05, 0.05, T.halfL - 0.4), steel, 0, 0.22, s * (T.halfL - 0.34) / 2 - s * 0.04);
    }
    // the centre chassis with its wheels
    add(new THREE.BoxGeometry(0.5, 0.06, 0.12), steel, 0, 0.22, 0);
    for (const sx of [1, -1]) add(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 18), dark, sx * 0.22, 0.05, 0, 0, 0, Math.PI / 2);
    for (const sx of [1, -1]) add(new THREE.BoxGeometry(0.04, 0.2, 0.04), steel, sx * 0.22, 0.13, 0);
    this.root.add(g);
  }

  net() {
    const T = TABLE, N = NET;
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(N.halfLen * 2, N.h - 0.012), new THREE.MeshStandardMaterial({ map: netTexture(), transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.9 }));
    mesh.position.set(0, T.h + (N.h - 0.012) / 2, 0);
    mesh.castShadow = true;
    g.add(mesh);
    // the white top band (15 mm) with the cord inside
    const band = new THREE.Mesh(new THREE.BoxGeometry(N.halfLen * 2, 0.015, 0.006), new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.7 }));
    band.position.set(0, T.h + N.h - 0.0075, 0);
    band.castShadow = true;
    g.add(band);
    // the posts and their clamps on the table's side
    const black = new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.35, metalness: 0.5 });
    for (const s of [1, -1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(N.postW, N.h + 0.04, N.postD), black);
      post.position.set(s * (N.halfLen + N.postW / 2), T.h + (N.h + 0.04) / 2 - 0.03, 0);
      post.castShadow = true;
      g.add(post);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(N.halfLen - T.halfW + 0.03, 0.02, 0.05), black);
      arm.position.set(s * (T.halfW + (N.halfLen - T.halfW) / 2), T.h - 0.035, 0);
      g.add(arm);
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 12), black);
      screw.position.set(s * (T.halfW - 0.02), T.h - 0.055, 0);
      g.add(screw);
    }
    this.root.add(g);
  }

  barriers() {
    const R = ROOM;
    const mat = new THREE.MeshStandardMaterial({ map: barrierTexture(), roughness: 0.6 });
    const back = new THREE.MeshStandardMaterial({ color: 0x0a1328, roughness: 0.8 });
    const panelL = 1.4;
    const place = (x, z, ry) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(panelL - 0.02, R.barrierH, 0.03), [back, back, back, back, mat, back]);
      m.position.set(x, R.barrierH / 2, z); m.rotation.y = ry;
      m.receiveShadow = true;
      this.root.add(m);
      // feet
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.4), back);
      f.position.set(x, 0.015, z); f.rotation.y = ry;
      this.root.add(f);
    };
    // the long sides (along z) and the ends (along x); a gap at the umpire's side for the officials
    for (let z = -R.halfZ + panelL / 2; z < R.halfZ; z += panelL) {
      place(-R.halfX, z, Math.PI / 2);
      if (Math.abs(z) > 0.8) place(R.halfX, z, -Math.PI / 2);
    }
    for (let x = -R.halfX + panelL / 2; x < R.halfX; x += panelL) { place(x, -R.halfZ, 0); place(x, R.halfZ, Math.PI); }
  }

  officials() {
    // the umpire's table and chair beside the net, the flip score on it facing the players
    const g = new THREE.Group();
    g.position.set(ROOM.halfX - 0.9, 0, 0);
    const cloth = new THREE.MeshStandardMaterial({ color: 0x14295a, roughness: 0.9 });
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.74, 1.0), cloth);
    desk.position.set(0, 0.37, 0); desk.castShadow = true;
    g.add(desk);
    const chairMat = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.6, metalness: 0.3 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), chairMat);
    seat.position.set(0.45, 0.48, 0); g.add(seat);
    const backr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.42), chairMat);
    backr.position.set(0.66, 0.72, 0); g.add(backr);
    for (const [dx, dz] of [[-0.18, -0.18], [-0.18, 0.18], [0.18, -0.18], [0.18, 0.18]]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8), chairMat);
      l.position.set(0.45 + dx, 0.24, dz); g.add(l);
    }
    this.flip = new FlipScore(g);
    this.root.add(g);
    // the towel box at the net post on the other side
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 0.4), new THREE.MeshStandardMaterial({ color: 0x1d3a73, roughness: 0.5 }));
    box.position.set(-TABLE.halfW - 0.75, 0.275, 0);
    box.castShadow = true;
    this.root.add(box);
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.25), new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 1 }));
    towel.position.set(-TABLE.halfW - 0.75, 0.575, 0.03);
    this.root.add(towel);
  }

  hall(opts) {
    // dark stands left and right with seated spectators (one instanced mesh), lights above the court
    const tier = new THREE.MeshStandardMaterial({ color: 0x151a26, roughness: 0.9 });
    for (const s of [1, -1]) {
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45 + i * 0.45, 26), tier);
        m.position.set(s * (6.2 + i * 1.0), (0.45 + i * 0.45) / 2, 0);
        this.root.add(m);
      }
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(18, 0.45 + i * 0.45, 1.0), tier);
        m.position.set(0, (0.45 + i * 0.45) / 2, s * (9.5 + i * 1.0));
        this.root.add(m);
      }
    }
    // a line of light along the front of every tier
    const line = new THREE.MeshBasicMaterial({ color: 0x3f6fd8 }), line2 = new THREE.MeshBasicMaterial({ color: 0x24407f });
    for (const s of [1, -1]) {
      for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 26), i ? line2 : line); m.position.set(s * (5.69 + i), 0.43 + i * 0.45, 0); this.root.add(m); }
      for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(18, 0.035, 0.02), i ? line2 : line); m.position.set(0, 0.43 + i * 0.45, s * (8.99 + i)); this.root.add(m); }
    }
    // light rigs: glowing panels above the court
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6e8 });
    const rig = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.6, metalness: 0.5 });
    for (const [x, z] of [[-1.6, -2.4], [1.6, -2.4], [-1.6, 2.4], [1.6, 2.4], [-1.6, 0], [1.6, 0]]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.5), rig);
      box.position.set(x, 7.5, z); this.root.add(box);
      const l = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.42), lamp);
      l.rotation.x = Math.PI / 2; l.position.set(x, 7.43, z); this.root.add(l);
    }
    for (const s of [1, -1]) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 9), rig);
      truss.position.set(s * 1.6, 7.62, 0); this.root.add(truss);
    }
    // the walls, washed with light from below, with the tournament's flags; the roof with its rows of lamps
    const end = new THREE.MeshBasicMaterial({ map: wallTexture(true) }), sideW = new THREE.MeshBasicMaterial({ map: wallTexture(false) });
    for (const s of [1, -1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), end);
      w.position.set(0, 5.5, s * 13); w.rotation.y = s > 0 ? Math.PI : 0; this.root.add(w);
      const w2 = new THREE.Mesh(new THREE.PlaneGeometry(27, 11), sideW);
      w2.position.set(s * 12.5, 5.5, 0); w2.rotation.y = -s * Math.PI / 2; this.root.add(w2);
    }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(26, 27), new THREE.MeshBasicMaterial({ map: roofTexture() }));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = 10.4; this.root.add(ceil);
  }
}

/** a wall of the hall: 26 × 11 m; the far one leaves the middle dark for the screen */
function wallTexture(end) {
  const W = 1024, Hh = 432, c = canvas(W, Hh), g = c.getContext('2d'), y = (m) => Hh * (1 - m / 11);
  const bg = g.createLinearGradient(0, 0, 0, Hh);
  bg.addColorStop(0, '#0a1024'); bg.addColorStop(0.45, '#121e42'); bg.addColorStop(0.72, '#1d3468'); bg.addColorStop(1, '#0e1730');
  g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
  // uplights: soft fans of light on the wall
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const x = (i + 0.5) / 9 * W, r = g.createRadialGradient(x, y(1.6), 4, x, y(2.6), 150);
    r.addColorStop(0, i % 2 ? 'rgba(70,115,225,0.38)' : 'rgba(100,185,215,0.32)'); r.addColorStop(0.45, 'rgba(55,90,185,0.12)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.save(); g.translate(0, -y(1.6) * 0.9); g.scale(1, 1.9); g.fillRect(x - 160, 0, 320, Hh); g.restore();
  }
  g.globalCompositeOperation = 'source-over';
  // hanging flags
  const flag = (x, col, a, b) => {
    const w = 62, t = y(9.4), h = y(4.3) - t;
    g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2, t); g.lineTo(x + w / 2, t); g.lineTo(x + w / 2, t + h); g.lineTo(x, t + h - 20); g.lineTo(x - w / 2, t + h); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x - w / 2, t, w * 0.16, h - 6);
    g.save(); g.translate(x + 3, t + h * 0.43); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.font = 'italic 900 27px Arial'; g.fillText(a, 0, -11);
    g.fillStyle = '#ffd23f'; g.font = 'bold 17px Arial'; g.fillText(b, 0, 15); g.restore();
  };
  const xs = end ? [0.07, 0.17, 0.27, 0.73, 0.83, 0.93] : [0.1, 0.26, 0.42, 0.58, 0.74, 0.9];
  xs.forEach((k, i) => flag(k * W, ['#c8323c', '#1f55a8', '#0f8f7c'][i % 3], ['SPIN TABLE', 'TABLE TENNIS', 'OPEN 2026'][i % 3], ['OPEN 2026', '40+', 'SPIN TABLE'][i % 3]));
  const t = ctex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
function roofTexture() {
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#0a1022'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#1b2849'; g.lineWidth = 5;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(512, i * 64); g.stroke(); }
  g.lineWidth = 2;
  for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 512); g.stroke(); }
  for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) {
    const x = 44 + i * 85, y = 32 + j * 64, r = g.createRadialGradient(x, y, 1, x, y, 26);
    r.addColorStop(0, 'rgba(255,244,220,1)'); r.addColorStop(0.18, 'rgba(255,236,200,0.85)'); r.addColorStop(0.35, 'rgba(120,150,230,0.25)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(x - 28, y - 28, 56, 56);
  }
  return ctex(c);
}

/** a four-sided stick from a to b */
function stick(a, b, r0, r1) {
  const d = b.clone().sub(a).normalize(), u = new THREE.Vector3(0, 0, 1).cross(d).normalize(), v = d.clone().cross(u), pos = [], idx = [];
  for (const [c, r] of [[a, r0], [b, r1]]) for (let i = 0; i < 4; i++) { const p = c.clone().addScaledVector(u, Math.cos(i * Math.PI / 2) * r).addScaledVector(v, Math.sin(i * Math.PI / 2) * r); pos.push(p.x, p.y, p.z); }
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(i, j, i + 4, j, j + 4, i + 4); }
  idx.push(4, 5, 6, 4, 6, 7);
  return geometry(pos, idx);
}

/** the spectators: small people on the stands who look at the table, sway, and throw their arms up when they cheer */
class Crowd {
  constructor(parent) {
    this.t = { value: 0 }; this.cheer = { value: 0 }; this.level = 0; this.hold = 0;
    const P = new Parts(), b = P.bone(), hide = P.pos;
    P.add(b, loft([[0.02, 0.155, 0.125], [0.39, 0.172, 0.105], [0.49, 0.07, 0.06]], 8, 2.4), 0xffffff);
    P.add(b, loft([[0, 0.13, 0.08], [0.3, 0.13, 0.075]], 4), 0x22262f, [0, 0.10, 0.08], [Math.PI / 2, 0, 0]);
    const rest = [], n0 = hide.length;
    for (let i = 0; i < n0; i++) rest.push(hide[i]);
    for (const s of [1, -1]) {
      const a = new THREE.Vector3(s * 0.16, 0.42, 0), e = new THREE.Vector3(s * 0.25, 0.62, 0.05), h = new THREE.Vector3(s * 0.20, 0.86, 0.07), n = hide.length;
      P.add(b, stick(a, e, 0.045, 0.038), 0xffffff).add(b, stick(e, h, 0.034, 0.040), 0xd9a47e);
      for (let i = n; i < hide.length; i += 3) rest.push(a.x * 0.8, a.y - 0.05, a.z);       // folded away inside the body
    }
    const Q = new Parts(), c = Q.bone();
    Q.add(c, ball(0.100, 0.114, 0.104, 8), 0xffffff, [0, 0.615, 0]);
    Q.add(c, new THREE.SphereGeometry(0.114, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 1.08, 1.02), 0x3a3230, [0, 0.632, -0.016], [-0.35, 0, 0]);
    for (const s of [1, -1]) Q.add(c, new THREE.CircleGeometry(0.014, 4), 0x141010, [s * 0.036, 0.615, 0.1005]);
    const seats = [[], []];
    const sit = (x, y, z) => seats[z < 2.5 ? 0 : 1].push([x, y, z]);
    for (const s of [1, -1]) for (let i = 0; i < 6; i++) for (let k = -12; k <= 12; k += 0.64) if (Math.random() < 0.55) sit(s * (6.1 + i), 0.45 + i * 0.45, k + Math.random() * 0.1);
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) for (let k = -8.5; k <= 8.5; k += 0.62) if (Math.random() < 0.62) sit(k + Math.random() * 0.1, 0.45 + i * 0.45, s * (9.4 + i));
    const shirts = [0x3d7be0, 0xe25555, 0xf1f1f1, 0x4a4f5c, 0xf4c13c, 0x35b079, 0x8a63d2, 0xff9a62, 0x67c7e6], skins = [0xf3cfae, 0xd9a47e, 0x9c6846, 0xf6dcc3, 0x7a5036];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
    for (const list of seats) for (const [parts, kinds, dim] of [[P, shirts, 0.8], [Q, skins, 0.85]]) {
      const src = parts.build({}).geometry, geo = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'color']) geo.setAttribute(k, src.attributes[k]);
      geo.setIndex(src.index);
      geo.setAttribute('rest', new THREE.Float32BufferAttribute(parts === P ? rest : Q.pos, 3));
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      mat.onBeforeCompile = (s) => {
        s.uniforms.uT = this.t; s.uniforms.uCheer = this.cheer;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; uniform float uT, uCheer;')
          .replace('#include <begin_vertex>', `float ph = fract(sin(dot(instanceMatrix[3].xz, vec2(12.99, 78.23))) * 43758.5);
            float up = smoothstep(ph * 0.7, ph * 0.7 + 0.3, uCheer);
            vec3 transformed = mix(rest, position, up);
            transformed.y += up * abs(sin(uT * (6.0 + ph * 2.0) + ph * 6.28)) * 0.11;
            transformed.x += sin(uT * (0.7 + ph) + ph * 6.28) * 0.018 * position.y;`);
        // the hair (the dark part of the head) in a few natural colours
        if (parts === Q) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
            if (color.r < 0.3) { float hh = fract(instanceMatrix[3].x * 7.31 + instanceMatrix[3].z * 3.17); vColor.rgb = hh < 0.5 ? vec3(0.028, 0.020, 0.018) : hh < 0.75 ? vec3(0.13, 0.06, 0.03) : hh < 0.9 ? vec3(0.42, 0.25, 0.09) : vec3(0.36, 0.36, 0.38); }`);
      };
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, y, z], i) => {
        q.setFromAxisAngle(up, Math.atan2(-x, -z * 0.6));
        inst.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, one));
        inst.setColorAt(i, col.setHex(kinds[(i * 7 + (i >> 3)) % kinds.length]).multiplyScalar(dim * (0.85 + Math.random() * 0.2)));
      });
      parent.add(inst);
    }
  }
  /** k: 0 … 1 how many get up, for secs */
  up(k, secs) { this.level = Math.max(this.level, k); this.hold = Math.max(this.hold, secs); }
  tick(dt) {
    this.t.value += dt;
    if ((this.hold -= dt) <= 0) this.level = 0;
    this.cheer.value += (this.level - this.cheer.value) * (1 - Math.exp(-dt * (this.level ? 7 : 2.5)));
  }
}

/** the umpire's flip score (two pairs of cards: games and points), facing the players along ±z */
class FlipScore {
  constructor(parent) {
    this.c = canvas(512, 256);
    this.tex = ctex(this.c);
    this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping;
    const m = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.5 });
    const geo = new THREE.PlaneGeometry(0.44, 0.22);
    for (const s of [1, -1]) {
      const p = new THREE.Mesh(geo, m);
      p.position.set(0, 0.86, s * 0.08);
      p.rotation.y = s > 0 ? 0 : Math.PI;
      p.rotation.x = -s * 0.0;
      parent.add(p);
    }
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.14), new THREE.MeshStandardMaterial({ color: 0x111111 }));
    stand.position.set(0, 0.86, 0); parent.add(stand);
    this.set({ p: 0, c: 0 }, { p: 0, c: 0 });
  }
  set(points, games) {
    const g = this.c.getContext('2d');
    g.fillStyle = '#111'; g.fillRect(0, 0, 512, 256);
    const card = (x, w, n, col) => {
      g.fillStyle = col; g.fillRect(x, 20, w, 216);
      g.fillStyle = '#fff'; g.font = `bold ${w > 120 ? 170 : 110}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(n), x + w / 2, 132);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, 126, w, 3);
    };
    // from the players' view: the opponent (left), you (right)
    card(14, 90, games.c, '#7a1e24'); card(110, 150, points.c, '#c23b3b');
    card(266, 150, points.p, '#1f4e8c'); card(422, 76, games.p, '#163b74');
    this.tex.needsUpdate = true;
  }
}

/** the LED screen on the far wall: the score, or how long the rally is, over a line of words to you */
class Screen {
  constructor(parent) {
    this.c = canvas(1024, 512);
    this.tex = ctex(this.c);
    this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping;
    this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;      // about one pixel to one from where you stand
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.3), this.mat);
    scr.position.set(0, 4.62, -12.8);
    parent.add(scr);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.9, 4.6, 0.2), new THREE.MeshStandardMaterial({ color: 0x0c1020, roughness: 0.5 }));
    frame.position.set(0, 4.62, -12.92);
    parent.add(frame);
    this.words = null; this.secs = 0; this.glow = 0; this.dirty = false;
    this.show({ kind: 'score', title: 'SPIN TABLE OPEN', p: 'YOU', c: 'HARU', points: { p: 0, c: 0 }, games: { p: 0, c: 0 }, server: null, note: '' });
    this.paint();
  }
  show(d) { this.d = d; this.dirty = true; }
  /** words under the numbers for a while: a big line and a small one */
  say(title, sub = '', secs = 2.2, color = '#ffffff') { this.words = { title, sub, color }; this.secs = secs; this.dirty = true; }
  /** a flash of light: the number just went up */
  pop(k = 1) { this.glow = k; }
  tick(dt) {
    if (this.words && (this.secs -= dt) <= 0) { this.words = null; this.dirty = true; }
    if (this.dirty) { this.dirty = false; this.paint(); }
    if (this.glow > 0) { this.glow = Math.max(0, this.glow - dt * 3); this.mat.color.setScalar(1 + this.glow * 0.9); }
  }
  paint() {
    const g = this.c.getContext('2d'), d = this.d, F = '"Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", Meiryo, Arial, sans-serif';
    g.fillStyle = '#060a16'; g.fillRect(0, 0, 1024, 512);
    g.textBaseline = 'middle'; g.textAlign = 'center';
    if (d.kind === 'rally') {
      // the number, as big as the screen allows; the bar fills toward the record
      const hot = d.best > 0 && d.n > d.best, k = d.best > 0 ? Math.min(1, d.n / d.best) : 0;
      g.fillStyle = hot ? '#3a2c06' : '#0c1c3c'; g.fillRect(24, 24, 976, 306);
      if (!hot && k > 0) { g.fillStyle = '#17386f'; g.fillRect(24, 24, 976 * k, 306); }
      g.fillStyle = hot ? '#ffd23f' : '#ffffff'; g.font = '900 300px Arial'; g.fillText(String(d.n), 512, 190);
      const w = g.measureText(String(d.n)).width / 2;
      g.textAlign = 'left'; g.font = `bold 60px ${F}`; g.fillStyle = hot ? '#ffd23f' : '#9fc2ff'; g.fillText('回', 512 + w + 18, 258);
      g.textAlign = 'left'; g.font = `bold 48px ${F}`; g.fillStyle = '#9fc2ff'; g.fillText('ラリー', 50, 70);
      g.textAlign = 'right'; g.fillStyle = hot ? '#ffd23f' : '#9fc2ff'; g.fillText(d.best > 0 ? (hot ? '新記録！' : `さいこう ${d.best}`) : '', 976, 70);
    } else {
      g.fillStyle = '#ffd23f'; g.font = 'bold 36px Arial'; g.fillText(d.title, 512, 36);
      const row = (y, name, games, pts, serving, col) => {
        g.fillStyle = col; g.fillRect(24, y - 58, 976, 116);
        g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = 'bold 66px Arial'; g.fillText(name, 56, y + 3);
        if (serving) { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(500, y, 17, 0, Math.PI * 2); g.fill(); }
        g.textAlign = 'center'; g.fillStyle = '#9fc2ff'; g.font = 'bold 74px Arial'; g.fillText(String(games), 650, y + 4);
        g.fillStyle = '#fff'; g.font = '900 104px Arial'; g.fillText(String(pts), 880, y + 6);
      };
      row(122, d.c, d.games.c, d.points.c, d.server === 'c', '#5a1520');
      row(258, d.p, d.games.p, d.points.p, d.server === 'p', '#123a7a');
    }
    const m = this.words;
    g.textAlign = 'center';
    if (m) {
      g.fillStyle = m.color; g.font = `bold 72px ${F}`; g.fillText(m.title, 512, m.sub ? 388 : 420, 984);
      if (m.sub) { g.fillStyle = '#ffffff'; g.font = `bold 50px ${F}`; g.fillText(m.sub, 512, 466, 992); }
    } else if (d.note) { g.fillStyle = '#9fc2ff'; g.font = `bold 44px ${F}`; g.fillText(d.note, 512, 424, 984); }
    this.tex.needsUpdate = true;
  }
}
