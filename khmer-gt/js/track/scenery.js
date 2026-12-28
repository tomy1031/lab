// js/track/scenery.js — Commercial-grade Cambodian 3D Landmarks, Instanced Tropical Vegetation, Animated Water & Cyberpunk Angkor 2099
// Engineered for Meta Quest 3S (72fps) using InstancedMesh batching and procedural PBR textures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  getAngkorStoneTextures,
  getBuildingFacadeTexture,
  getFanLeafTexture,
  getFoliageClusterTexture,
  getGalleryTexture,
  getGlowTexture,
  getKhmerRoofTexture,
  getPalmFrondTexture,
  getSkyEquirectTexture,
  getWaterBumpTexture,
} from '../engine/textures.js';
import { buildTerrain } from './terrain.js';

function isClearOfTrack(spline, x, z, minClearance = 23) {
  const minD2 = minClearance * minClearance;
  for (let i = 0; i < spline.N; i += 4) {
    const p = spline.samples[i].pos;
    const dx = x - p.x;
    const dz = z - p.z;
    if (dx * dx + dz * dz < minD2) return false;
  }
  return true;
}

// Khmer lotus-bud tower: tiers that step in, each with a lip that catches the light
function createLotusPrasatGeometry(scale = 1) {
  const pts = [];
  const tiers = 9;
  for (let k = 0; k < tiers; k++) {
    const t = k / tiers, u = (k + 1) / tiers;
    const env = (q) => 8.2 * Math.pow(1 - q * 0.97, 0.62) * (0.9 + 0.12 * Math.sin(q * Math.PI));
    const y = t * 33, h = (u - t) * 33;
    pts.push([env(t) * 0.97, y], [env(t), y + h * 0.18], [env(t) * 1.0, y + h * 0.3], [env(t) * 0.9, y + h * 0.42], [env(u) * 0.98, y + h * 0.98]);
  }
  pts.push([0.95, 33.2], [0.7, 34.6], [0.95, 35.2], [0.3, 36.4], [0.02, 39]);
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.02, r) * scale, y * scale)), 16);
}

// Box whose texture keeps its size in metres: one gallery bay per `bay` metres
function galleryBox(w, h, d, x, y, z, bay = 11) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) {
    const span = f < 2 ? d : w, flat = f === 2 || f === 3;
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(span / bay)), flat ? 0.02 : uv.getY(i));
    }
  }
  g.translate(x, y, z);
  return g;
}

// Angkor Wat: three stepped galleries with gate pavilions, corner towers on the second, five lotus towers on top
function buildAngkorComplex(scale = 1.0, cyber = false) {
  const g = new THREE.Group();
  const stone = getGalleryTexture(cyber);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stone.map,
    emissiveMap: cyber ? stone.map : null,
    emissive: cyber ? '#ffffff' : '#000000',
    emissiveIntensity: cyber ? 0.55 : 0,
    color: cyber ? '#4a6499' : '#ffffff',
    roughness: cyber ? 0.35 : 0.92,
    metalness: cyber ? 0.6 : 0,
  });
  const walls = [], glowA = [], glowB = [];
  const tiers = [
    [104, 9, 68, 0],
    [74, 9.5, 48, 8],
    [50, 9.5, 34, 17],
  ];
  tiers.forEach(([w, h, d, y], idx) => {
    walls.push(galleryBox(w, h, d, 0, y + h / 2, 0));
    // Gate pavilions in the middle of each side, with a stair block in front
    for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const px = sx * w * 0.5, pz = sz * d * 0.5, gw = sz ? 13 : 9, gd = sz ? 9 : 13;
      walls.push(galleryBox(gw, h * 1.35, gd, px, y + h * 0.675, pz, 6));
      const t = createLotusPrasatGeometry(0.2 + idx * 0.03);
      t.translate(px, y + h * 1.3, pz);
      walls.push(t);
      walls.push(galleryBox(sz ? 6 : 8, h * 0.6, sz ? 8 : 6, px + sx * 8, y + h * 0.3, pz + sz * 8, 6));
    }
    if (idx === 1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const t = createLotusPrasatGeometry(0.42);
      t.translate(sx * w * 0.47, y + h * 0.9, sz * d * 0.46);
      walls.push(t);
    }
    if (cyber) {
      const trim = new THREE.BoxGeometry(w + 1.2, 0.75, d + 1.2);
      trim.translate(0, y + h * 0.98, 0);
      (idx % 2 ? glowB : glowA).push(trim);
    }
  });
  const spire = (r, x, y, z) => { const t = createLotusPrasatGeometry(r); t.translate(x, y, z); walls.push(t); };
  spire(1.3, 0, 25, 0);
  for (const [cx, cz] of [[-20, -12], [20, -12], [-20, 12], [20, 12]]) {
    spire(0.86, cx, 24, cz);
    if (cyber) {
      const ring = new THREE.TorusGeometry(7.6, 0.28, 6, 20);
      ring.rotateX(Math.PI / 2);
      ring.translate(cx, 31, cz);
      glowB.push(ring);
    }
  }
  if (cyber) for (let k = 0; k < 5; k++) {
    const ring = new THREE.TorusGeometry(11.4 - k * 1.7, 0.35, 6, 24);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, 31 + k * 7.6, 0);
    (k % 2 ? glowB : glowA).push(ring);
  }
  const add = (list, mat) => {
    if (!list.length) return;
    const m = new THREE.Mesh(mergeGeometries(list.map((q) => { const n = q.index ? q.toNonIndexed() : q; n.deleteAttribute('uv1'); return n; })), mat);
    m.scale.setScalar(scale);
    g.add(m);
    return m;
  };
  add(walls, stoneMat).castShadow = true;
  add(glowA, new THREE.MeshBasicMaterial({ color: '#00f0ff' }));
  add(glowB, new THREE.MeshBasicMaterial({ color: '#ff1f7a' }));
  return g;
}

// Leaves are lit as if they all faced the sky: soft crowns instead of dark card backs
function foliageMaterial(map) {
  const mat = new THREE.MeshLambertMaterial({ map, alphaTest: 0.3, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  return mat;
}

function setNormals(geo, fn) {
  const n = geo.attributes.normal, p = geo.attributes.position;
  for (let i = 0; i < n.count; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i)); n.setXYZ(i, v[0], v[1], v[2]); }
  return geo;
}

// Palms, 2 draw calls. sugar = the round-headed palm of the Cambodian rice fields, otherwise coconut palms
function addInstancedPalms(group, placements, sugar = false) {
  if (!placements.length) return;
  const trunkGeo = new THREE.CylinderGeometry(sugar ? 0.24 : 0.15, sugar ? 0.34 : 0.3, 1, 7);
  trunkGeo.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: sugar ? '#6b5b4c' : '#8a7258' }), placements.length);

  let leaf, per;
  if (sugar) {
    leaf = new THREE.PlaneGeometry(2.5, 2.3);
    leaf.translate(0, 1.75, 0);
    per = 20;
  } else {
    // One frond: out and up from the crown, then hanging down under its own weight, folded along the rib
    leaf = new THREE.PlaneGeometry(2, 1, 2, 6);
    const p = leaf.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + 0.5, side = p.getX(i);
      p.setXYZ(i, side * 0.95 * (1 - 0.25 * t), 1.9 * t - 3.7 * t * t - Math.abs(side) * 0.35 * t, 4.7 * t * (1 - 0.14 * t));
    }
    per = 12;
  }
  setNormals(leaf, () => [0, 0.92, 0.38]);
  const fronds = new THREE.InstancedMesh(leaf, foliageMaterial(sugar ? getFanLeafTexture() : getPalmFrondTexture()), placements.length * per);
  const tint = new THREE.Color();
  const dummy = new THREE.Object3D();
  let fi = 0;
  placements.forEach((p, i) => {
    const leanX = ((i * 37) % 10 - 5) * (sugar ? 0.006 : 0.024);
    const leanZ = ((i * 53) % 10 - 5) * (sugar ? 0.006 : 0.024);
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(leanX, 0, leanZ, 'XYZ');
    dummy.scale.set(1, p.h, 1);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    const top = new THREE.Vector3(0, 1, 0).applyMatrix4(dummy.matrix);
    for (let k = 0; k < per; k++) {
      dummy.position.copy(top);
      if (sugar) { // leaves all round a ball, tilted from hanging to upright
        const lift = Math.acos(1 - 1.62 * (k + 0.5) / per);
        dummy.rotation.set(lift, k * 2.4 + i, 0, 'YXZ');
        dummy.scale.setScalar(0.95 + (i % 3) * 0.08);
      } else {
        dummy.rotation.set((k % 3) * 0.28 - 0.3, (k / per) * Math.PI * 2 + i, 0, 'YXZ');
        dummy.scale.setScalar(0.9 + ((i + k) % 4) * 0.06);
      }
      dummy.updateMatrix();
      fronds.setMatrixAt(fi, dummy.matrix);
      const l = 0.82 + ((k * 7 + i) % 5) * 0.07;
      fronds.setColorAt(fi++, tint.setRGB(l, l, l * 0.94));
    }
  });
  trunks.castShadow = fronds.castShadow = true;
  group.add(trunks, fronds);
}

// Broadleaf trees, 2 draw calls: crossed cards per crown, each tree its own green
function addInstancedForest(group, placements) {
  if (!placements.length) return;
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.75, 1, 7);
  trunkGeo.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: '#7a6450' }), placements.length);
  const card = setNormals(new THREE.PlaneGeometry(1, 1, 2, 2), (x, y) => {
    const l = Math.hypot(x * 0.9, 0.55 + y, 0.5);
    return [(x * 0.9) / l, (0.55 + y) / l, 0.5 / l];
  });
  const per = 4;
  const crowns = new THREE.InstancedMesh(card, foliageMaterial(getFoliageClusterTexture()), placements.length * per);
  const tint = new THREE.Color();
  const dummy = new THREE.Object3D();
  let ci = 0;
  placements.forEach((p, i) => {
    dummy.position.set(p.x, p.y - 0.8, p.z);
    dummy.rotation.set(0, (i * 1.7) % 6.28, 0);
    dummy.scale.set(p.scale * 0.72, p.h, p.scale * 0.72);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const size = p.scale * 11.5, cy = p.y + p.h * 0.86;
    const l = 0.8 + ((i * 29) % 10) * 0.04;
    for (let k = 0; k < per; k++) {
      dummy.position.set(p.x + Math.cos(k * 1.9 + i) * size * 0.1, cy + (k % 2) * size * 0.1, p.z + Math.sin(k * 1.9 + i) * size * 0.1);
      dummy.rotation.set(0, (k / per) * Math.PI + i * 0.5, ((k + i) % 3 - 1) * 0.12);
      dummy.scale.set(size * (k % 2 ? 0.88 : 1), size * (0.78 + (i % 3) * 0.06), 1);
      dummy.updateMatrix();
      crowns.setMatrixAt(ci, dummy.matrix);
      crowns.setColorAt(ci++, tint.setRGB(l * (0.92 + (i % 4) * 0.05), l, l * 0.86));
    }
  });
  trunks.castShadow = crowns.castShadow = true;
  group.add(trunks, crowns);
}

// Lamp glows that always face you, all in one draw call
function addGlows(group, points, texture, size, opacity) {
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      mvPosition.xy += position.xy;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size), mat, points.length);
  const m = new THREE.Matrix4();
  points.forEach((p, i) => inst.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
  inst.frustumCulled = false;
  group.add(inst);
}

// Steep Khmer gable roof along x, eaves at y = 0, slightly hollow slopes that sweep out at the bottom
function gableRoof(len, depth, h) {
  const prof = [[0.5, 0], [0.4, 0.1], [0.24, 0.42], [0.1, 0.76], [0, 1]];
  const pos = [], uv = [];
  const quad = (a, b, c, d, ua, ub, va, vb) => {
    for (const [p, u, v] of [[a, ua, va], [b, ub, va], [c, ub, vb], [a, ua, va], [c, ub, vb], [d, ua, vb]]) { pos.push(...p); uv.push(u, v); }
  };
  const X = len / 2;
  for (const s of [1, -1]) for (let i = 0; i < prof.length - 1; i++) {
    const [z0, y0] = prof[i], [z1, y1] = prof[i + 1];
    quad([-X * s, y0 * h, s * z0 * depth], [X * s, y0 * h, s * z0 * depth], [X * s, y1 * h, s * z1 * depth], [-X * s, y1 * h, s * z1 * depth], 0, len / 12, i / 4 / 3, (i + 1) / 4 / 3);
    for (const e of [1, -1]) { // gable ends
      const ex = e * X * 0.985, zz0 = e * s * z0 * depth * 0.94, zz1 = e * s * z1 * depth * 0.94;
      quad([ex, y0 * h, 0], [ex, y0 * h, -zz0], [ex, y1 * h, -zz1], [ex, y1 * h, 0], 0.1, 0.5, 0.3, 0.32);
      if (s * e > 0) continue;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function merged(list, mat) {
  return new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), mat);
}

const placed = (g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); return g.translate(x, y, z); };

function makeNeonSign(text, subtext, colorA = '#00f0ff', colorB = '#ff1f7a') {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = 'rgba(4, 10, 22, 0.88)';
  ctx.fillRect(8, 8, 496, 240);
  ctx.strokeStyle = colorA;
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.strokeStyle = colorB;
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 464, 208);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = colorA;
  ctx.shadowBlur = 20;
  ctx.fillStyle = colorA;
  ctx.font = '900 58px "Orbitron", "Noto Sans JP", sans-serif';
  ctx.fillText(text, 256, 106);

  ctx.shadowColor = colorB;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px "Noto Sans JP", sans-serif';
  ctx.fillText(subtext, 256, 178);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
}

export function buildScenery(scene, spline, course) {
  const group = new THREE.Group();
  group.name = `Scenery_${course.id}`;
  const animators = [];
  const s = course.sky;

  // 1. Atmospheric Distance Fog + High-Resolution Procedural Sky/Cloud Dome
  scene.fog = new THREE.FogExp2(s.fogColor, course.theme === 'bokor' ? 0.0024 : course.isCyber ? 0.00145 : 0.00095);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1450, 36, 20),
    new THREE.MeshBasicMaterial({
      map: getSkyEquirectTexture(course),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  skyDome.scale.z = -1; // reads the picture the way reflections do
  group.add(skyDome);

  // 2. Physically-Balanced Lighting (Hemisphere + Shadow-Casting Sun + Rim Fill)
  const hemi = new THREE.HemisphereLight(s.ambientColor, s.bounce || s.ground, s.ambientInt);
  group.add(hemi);

  // The sun's shadows cover the road around the player (follows in update), so trees and rails throw theirs across it
  const sun = new THREE.DirectionalLight(s.sunColor, s.sunInt);
  const sunDir = new THREE.Vector3(...s.sunPos).normalize();
  const SHADOW = 85;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.12;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 520;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -SHADOW;
  sun.shadow.camera.right = sun.shadow.camera.top = SHADOW;
  group.add(sun, sun.target);
  const lightView = new THREE.Matrix4().lookAt(sunDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  const lightViewInv = lightView.clone().invert();
  const texel = (SHADOW * 2) / 1024;
  const aim = new THREE.Vector3();
  const followSun = (focus, forward) => {
    aim.copy(focus);
    if (forward) aim.addScaledVector(forward, SHADOW * 0.62);
    aim.applyMatrix4(lightViewInv); // in whole shadow pixels, or edges would crawl
    aim.x = Math.round(aim.x / texel) * texel;
    aim.y = Math.round(aim.y / texel) * texel;
    aim.applyMatrix4(lightView);
    sun.target.position.copy(aim);
    sun.position.copy(aim).addScaledVector(sunDir, 300);
  };
  followSun(spline.samples[0].pos, null);

  // Twinkling Stars for Twilight & Cyber
  if (s.stars > 0) {
    const count = Math.round(650 * s.stars);
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.44;
      const r = 1250;
      pos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      pos[i * 3 + 1] = Math.cos(ph) * r;
      pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    group.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: course.isCyber ? '#8ef6ff' : '#fff7e0', size: 3.4, fog: false })));
  }

  // 3. Sculpted Continuous 3D Terrain Mesh (replaces flat ground plane!)
  const terrain = buildTerrain(spline, course);
  group.add(terrain);
  const groundY = terrain.geometry.userData.heightAt;

  // Shared animated water bump texture
  const waterBump = getWaterBumpTexture();

  // =========================================================================
  // COURSE-SPECIFIC COMMERCIAL-GRADE CAMBODIAN LANDMARKS
  // =========================================================================
  if (course.theme === 'phnompenh') {
    // 1. Shimmering Animated Mekong & Tonle Sap River
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#183d5e',
      bumpMap: waterBump,
      bumpScale: 0.45,
      roughness: 0.14,
      metalness: 0.78,
      emissive: '#1e1622',
      emissiveIntensity: 0.22,
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(580, 1900), waterMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(-325, -0.7, -40);
    group.add(river);
    animators.push((t) => {
      waterBump.offset.set(t * 0.015, t * 0.04);
    });

    // 2. Royal Palace of Cambodia (Tiered Khmer Golden Tile Roofs + White Colonnades + Golden Prasat Spire)
    const palace = new THREE.Group();
    palace.position.set(148, -0.5, -155);
    const wallMat = new THREE.MeshStandardMaterial({ color: '#fbf0d8', roughness: 0.75, emissive: '#7a5a34', emissiveIntensity: 0.35 }); // lit up for the evening
    const roofTex = getKhmerRoofTexture();
    const goldRoof = new THREE.MeshStandardMaterial({
      map: roofTex,
      side: THREE.DoubleSide,
      roughness: 0.5,
      metalness: 0.1,
    });
    const goldSpireMat = new THREE.MeshStandardMaterial({ color: '#f5c74c', roughness: 0.2, metalness: 0.85, emissive: '#664308', emissiveIntensity: 0.35 });

    // Throne hall on a terrace: white columns, three stacked gable roofs crossed by a second set, a golden spire where they meet
    const white = [], roofs = [], gold = [];
    const hall = (x, z, w, d, h, roofH, steps, ry = 0) => {
      white.push(placed(new THREE.BoxGeometry(w * 0.9, h, d * 0.72), x, h / 2 + 2, z, 0));
      for (let k = 0; k < steps; k++) {
        roofs.push(placed(gableRoof(w * (1.1 - k * 0.2), d * (1.12 - k * 0.1), roofH), x, h + 2 + k * roofH * 0.3, z, ry));
        for (const e of [-1, 1]) { // horn at each ridge end
          const horn = new THREE.ConeGeometry(0.32, 4.2, 5);
          horn.rotateZ(-e * 0.5);
          horn.translate(e * w * (0.55 - k * 0.1), roofH + 1.4, 0);
          gold.push(placed(horn, x, h + 2 + k * roofH * 0.3, z, ry));
        }
      }
    };
    white.push(placed(new THREE.BoxGeometry(108, 2.4, 40), 0, 1, 0));
    hall(0, 0, 58, 25, 10, 11, 3);
    hall(0, 0, 34, 22, 10, 11, 3, Math.PI / 2);
    for (const sx of [-41, 41]) hall(sx, 3, 24, 19, 7, 8, 2);
    for (let x = -24; x <= 24; x += 4.8) for (const z of [-11.4, 11.4]) white.push(placed(new THREE.CylinderGeometry(0.55, 0.65, 10.5, 8), x, 7, z));
    gold.push(placed(createLotusPrasatGeometry(0.62), 0, 24, 0));
    for (const [list, mat] of [[white, wallMat], [roofs, goldRoof], [gold, goldSpireMat]]) {
      const m = merged(list, mat);
      m.castShadow = true;
      palace.add(m);
    }
    group.add(palace);

    // 3. Independence Monument (Vimean Ekareach — Crimson Sculpted Lotus Stupa)
    const indep = new THREE.Group();
    indep.position.set(140, -0.5, 130);
    const lotusMat = new THREE.MeshStandardMaterial({
      map: getAngkorStoneTextures(false).map,
      color: '#a82c32',
      roughness: 0.55,
      metalness: 0.18,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(18, 21, 3.2, 20), wallMat);
    plinth.position.y = 1.6;
    const stupa = new THREE.Mesh(createLotusPrasatGeometry(0.95), lotusMat);
    stupa.position.y = 3.0;
    indep.add(plinth, stupa);
    group.add(indep);

    // 4. Phnom Penh / Koh Pich Glass Curtain-Wall Skyline
    const glassFacade = getBuildingFacadeTexture('twilight');
    const bldMat = new THREE.MeshStandardMaterial({
      map: glassFacade,
      roughness: 0.25,
      metalness: 0.72,
      emissiveMap: glassFacade,
      emissive: '#ffcf86',
      emissiveIntensity: 0.45,
    });
    const skyline = [
      [440, -290, 28, 105, 28], [468, -175, 24, 148, 24], [435, -45, 30, 88, 26],
      [422, 125, 26, 124, 26], [365, 285, 28, 82, 24], [195, -525, 32, 134, 28],
      [88, -515, 26, 94, 24], [322, -495, 28, 114, 26], [-560, -180, 32, 92, 30],
    ];
    group.add(merged(skyline.map(([bx, bz, bw, bh, bd]) => new THREE.BoxGeometry(bw, bh, bd).translate(bx, bh * 0.5 - 1, bz)), bldMat));

    // 5. Riverfront palms and street lamps that throw a pool of light on the road
    const palms = [], poles = [], glows = [], arms = [];
    for (let i = 0; i < spline.N; i += 13) {
      const smp = spline.samples[i];
      const side = (i % 26 === 0) ? -1 : 1;
      const at = (d, h) => smp.pos.clone().addScaledVector(smp.right, side * (smp.width * 0.5 + d)).setY(smp.pos.y + h);
      poles.push(at(4.3, -0.3));
      arms.push({ s: smp, side });
      glows.push(at(1.5, 8.1));
      const palmPos = smp.pos.clone().addScaledVector(smp.right, -side * (smp.width * 0.5 + 9.5));
      if (isClearOfTrack(spline, palmPos.x, palmPos.z, 16)) {
        palms.push({ x: palmPos.x, y: palmPos.y - 0.6, z: palmPos.z, h: 9 + (i % 5), rot: i * 0.7 });
      }
    }
    const pole = new THREE.CylinderGeometry(0.09, 0.15, 8.6, 6);
    pole.translate(0, 4.3, 0);
    const poleInst = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({ color: '#30343c', metalness: 0.5, roughness: 0.5 }), poles.length * 2);
    const pool = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: getGlowTexture('#ffa64d'), transparent: true, opacity: 0.17, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      poles.length
    );
    const po = new THREE.Object3D(), basis = new THREE.Matrix4();
    poles.forEach((p, i) => {
      const { s: smp, side } = arms[i];
      po.position.copy(p); po.rotation.set(0, 0, 0); po.scale.set(1, 1, 1);
      po.updateMatrix();
      poleInst.setMatrixAt(i * 2, po.matrix);
      po.quaternion.setFromRotationMatrix(basis.makeBasis(smp.normal, smp.right.clone().multiplyScalar(-side), smp.tangent.clone().multiplyScalar(-side)));
      po.position.copy(p).y += 8.4;
      po.scale.set(0.6, 0.34, 0.6);
      po.updateMatrix();
      poleInst.setMatrixAt(i * 2 + 1, po.matrix);
      po.quaternion.setFromRotationMatrix(basis.makeBasis(smp.right, smp.tangent, smp.normal));
      po.position.copy(smp.pos).addScaledVector(smp.right, side * smp.width * 0.24).addScaledVector(smp.normal, 0.045);
      po.scale.set(15, 21, 1);
      po.updateMatrix();
      pool.setMatrixAt(i, po.matrix);
    });
    pool.renderOrder = 2;
    group.add(poleInst, pool);
    addGlows(group, glows, getGlowTexture('#ffbe66'), 3.6, 0.85);
    addInstancedPalms(group, palms);

  } else if (course.theme === 'angkor') {
    // 1. Grand Sculpted 5-Tower Angkor Wat Temple Complex
    const angkor = buildAngkorComplex(1.9, false);
    angkor.position.set(175, -0.5, -175);
    angkor.rotation.y = -0.35;
    group.add(angkor);

    // 2. Reflective Animated Angkor Moat surrounding the Temple
    const moatMat = new THREE.MeshStandardMaterial({
      color: '#254a54',
      bumpMap: waterBump,
      bumpScale: 0.35,
      roughness: 0.12,
      metalness: 0.72,
    });
    const moat = new THREE.Mesh(new THREE.PlaneGeometry(290, 235), moatMat);
    moat.rotation.x = -Math.PI / 2;
    moat.position.set(175, -0.6, -175);
    group.add(moat);
    animators.push((t) => { waterBump.offset.set(t * 0.01, t * 0.02); });

    // 3. Authentic Sandstone Bayon Stone Arches spanning the circuit
    const stoneTex = getAngkorStoneTextures(false);
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex.map,
      bumpMap: stoneTex.bumpMap,
      bumpScale: 0.2,
      color: '#ffffff',
      roughness: 0.92,
    });
    for (const idx of [66, 158, 268]) {
      const smp = spline.samples[idx % spline.N];
      const gate = new THREE.Group();
      gate.position.copy(smp.pos);
      gate.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(smp.right, smp.normal, smp.tangent.clone().negate())
      );
      const hw = smp.width * 0.5 + 4.2;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(3.6, 12.5, 4.4), stoneMat); pL.position.set(-hw, 6.2, 0);
      const pR = new THREE.Mesh(new THREE.BoxGeometry(3.6, 12.5, 4.4), stoneMat); pR.position.set(hw, 6.2, 0);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 4.8, 3.6, 4.8), stoneMat); lintel.position.set(0, 12.4, 0);
      const crown = new THREE.Mesh(createLotusPrasatGeometry(0.32), stoneMat); crown.position.set(0, 13.8, 0);
      gate.add(pL, pR, lintel, crown);
      group.add(gate);
    }

    // 4. Lush Instanced Ta Prohm Tropical Jungle Forest + Palms (NO blocky spheres!)
    const trees = [];
    const palms = [];
    for (let i = 0; i < 120; i++) {
      const ang = (i / 120) * Math.PI * 2;
      const rad = 225 + (i % 7) * 52;
      const tx = 180 + Math.cos(ang) * rad;
      const tz = -40 + Math.sin(ang) * rad;
      if (!isClearOfTrack(spline, tx, tz, 25)) continue;
      if (i % 3 === 0) palms.push({ x: tx, y: groundY(tx, tz) - 0.3, z: tz, h: 11 + (i % 5) * 1.6, rot: i });
      else trees.push({ x: tx, y: groundY(tx, tz), z: tz, h: 13 + (i % 5) * 3, scale: 1.0 + (i % 4) * 0.3 });
    }
    // Add roadside jungle canopy framing the track
    for (let i = 0; i < spline.N; i += 14) {
      const smp = spline.samples[i];
      for (const side of [-1, 1]) {
        const p = smp.pos.clone().addScaledVector(smp.right, side * (smp.width * 0.5 + 15 + (i % 3) * 5));
        if (!isClearOfTrack(spline, p.x, p.z, 21)) continue;
        // Open view over the moat to the temple; sugar palms line its bank here and there
        if (Math.abs(p.x - 175) < 172 && Math.abs(p.z + 175) < 165) {
          if (i % 42 === 0) palms.push({ x: p.x, y: p.y - 0.6, z: p.z, h: 9 + (i % 4), rot: i });
          continue;
        }
        trees.push({ x: p.x, y: p.y - 0.6, z: p.z, h: 11 + (i % 4) * 2.5, scale: 0.9 + (i % 3) * 0.25 });
      }
    }
    addInstancedForest(group, trees);
    addInstancedPalms(group, palms, true);

  } else if (course.theme === 'cyber') {
    // =========================================================================
    // URA-ANGKOR WAT 2099 — COMMERCIAL CYBERPUNK MASTERPIECE
    // =========================================================================
    // 1. Colossal Sculpted Cyber-Angkor 5-Spire Megastructure
    const cyberAngkor = buildAngkorComplex(2.35, true);
    cyberAngkor.position.set(195, -2.5, -155);
    cyberAngkor.rotation.y = -0.35;
    group.add(cyberAngkor);

    // Sky-piercing Quantum Plasma Beam + Triple Rotating Holographic Mandala Rings
    const laserMat = new THREE.MeshBasicMaterial({
      color: '#00f0ff',
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const laser = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 5.2, 540, 14, 1, true), laserMat);
    laser.position.set(195, 310, -155);
    group.add(laser);

    const halo1 = new THREE.Mesh(
      new THREE.TorusGeometry(102, 1.4, 8, 64),
      new THREE.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0.78 })
    );
    halo1.position.set(195, 98, -155); halo1.rotation.x = Math.PI * 0.44;
    const halo2 = new THREE.Mesh(
      new THREE.TorusGeometry(78, 1.1, 8, 64),
      new THREE.MeshBasicMaterial({ color: '#ff1f7a', transparent: true, opacity: 0.72 })
    );
    halo2.position.set(195, 134, -155); halo2.rotation.x = Math.PI * 0.56;
    const halo3 = new THREE.Mesh(
      new THREE.TorusGeometry(54, 0.9, 8, 48),
      new THREE.MeshBasicMaterial({ color: '#ffd000', transparent: true, opacity: 0.65 })
    );
    halo3.position.set(195, 168, -155); halo3.rotation.x = Math.PI * 0.48;
    group.add(halo1, halo2, halo3);

    // 2. Animated Futuristic Neon Skytrain soaring through the city skyline!
    const trainGroup = new THREE.Group();
    const trainBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 3.2, 46),
      new THREE.MeshStandardMaterial({ color: '#0d172a', metalness: 0.9, roughness: 0.15 })
    );
    const trainGlow = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 0.55, 45),
      new THREE.MeshBasicMaterial({ color: '#00f0ff' })
    );
    trainGroup.add(trainBody, trainGlow);
    group.add(trainGroup);

    animators.push((t) => {
      halo1.rotation.z = t * 0.34;
      halo2.rotation.z = -t * 0.52;
      halo3.rotation.z = t * 0.75;
      laserMat.opacity = 0.44 + Math.sin(t * 3.8) * 0.16;
      const a = t * 0.22;
      trainGroup.position.set(195 + Math.cos(a) * 265, 58, -155 + Math.sin(a) * 265);
      trainGroup.rotation.y = -a;
    });

    // 3. Instanced Cyber-Naga Highway Portal Arches (3 draw calls total instead of 150!)
    const archSamples = [];
    for (let i = 18; i < spline.N; i += 22) archSamples.push(spline.samples[i]);
    const archDark = new THREE.MeshStandardMaterial({ color: '#0a1222', metalness: 0.88, roughness: 0.18 });
    const archCyan = new THREE.MeshBasicMaterial({ color: '#00f0ff' });
    const archPink = new THREE.MeshBasicMaterial({ color: '#ff1f7a' });

    const pInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 10.6, 1.5), archDark, archSamples.length * 2);
    const tInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.2, 1.5), archDark, archSamples.length);
    const nCInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.36, 0.36), archCyan, Math.ceil(archSamples.length / 2));
    const nPInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.36, 0.36), archPink, Math.floor(archSamples.length / 2));
    const ao = new THREE.Object3D();
    const qBase = new THREE.Quaternion();
    let pi = 0, ci = 0, pki = 0;

    archSamples.forEach((smp, idx) => {
      qBase.setFromRotationMatrix(new THREE.Matrix4().makeBasis(smp.right, smp.normal, smp.tangent.clone().negate()));
      const hw = smp.width * 0.5 + 3.9;
      for (const side of [-1, 1]) {
        ao.position.copy(smp.pos).addScaledVector(smp.right, side * hw).addScaledVector(smp.normal, 5.3);
        ao.quaternion.copy(qBase);
        ao.scale.set(1, 1, 1);
        ao.updateMatrix();
        pInst.setMatrixAt(pi++, ao.matrix);
      }
      ao.position.copy(smp.pos).addScaledVector(smp.normal, 10.5);
      ao.quaternion.copy(qBase);
      ao.scale.set(hw * 2 + 2.4, 1, 1);
      ao.updateMatrix();
      tInst.setMatrixAt(idx, ao.matrix);

      ao.position.copy(smp.pos).addScaledVector(smp.normal, 9.8).addScaledVector(smp.tangent, -0.78);
      ao.scale.set(hw * 2, 1, 1);
      ao.updateMatrix();
      if (idx % 2 === 0 && ci < nCInst.count) nCInst.setMatrixAt(ci++, ao.matrix);
      else if (pki < nPInst.count) nPInst.setMatrixAt(pki++, ao.matrix);
    });
    for (const im of [pInst, tInst, nCInst, nPInst]) { im.instanceMatrix.needsUpdate = true; group.add(im); }

    // 4. Floating Khmer-Cyberpunk Neon Hologram Billboards
    const billboards = [
      { idx: 44, side: -1, t: 'អង្គរ 2099', s: 'URA-ANGKOR SECTOR 09', ca: '#00f0ff', cb: '#ff1f7a' },
      { idx: 150, side: 1, t: 'NEO KHMER', s: 'HYPERDRIVE CIRCUIT', ca: '#ff1f7a', cb: '#ffd000' },
      { idx: 262, side: -1, t: 'ភ្នំពេញ GT', s: 'PLASMA TURBO LAB', ca: '#00f0ff', cb: '#a6ff00' },
      { idx: 386, side: 1, t: 'GARUDA-X', s: 'QUANTUM OVERDRIVE', ca: '#ffd000', cb: '#00f0ff' },
      { idx: 500, side: -1, t: 'CYBER NAGA', s: 'APEX TERMINAL', ca: '#ff1f7a', cb: '#00f0ff' },
    ];
    for (const b of billboards) {
      const smp = spline.samples[b.idx % spline.N];
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(25, 12.5), makeNeonSign(b.t, b.s, b.ca, b.cb));
      sign.position.copy(smp.pos)
        .addScaledVector(smp.right, b.side * (smp.width * 0.5 + 18))
        .addScaledVector(smp.normal, 13);
      sign.lookAt(smp.pos.x, smp.pos.y + 8, smp.pos.z);
      group.add(sign);
      const baseY = sign.position.y;
      animators.push((t) => { sign.position.y = baseY + Math.sin(t * 2.0 + b.idx) * 0.9; });
    }

    // 5. Instanced High-Density Cyber Megastructure City (1 draw call for 48 neon skyscrapers!)
    const cyberFacade = getBuildingFacadeTexture('cyber');
    const megaMat = new THREE.MeshStandardMaterial({
      map: cyberFacade,
      emissiveMap: cyberFacade,
      emissive: '#ffffff',
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.85,
    });
    const megaList = [];
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      const rad = 295 + (i % 5) * 65;
      const mx = 200 + Math.cos(ang) * rad;
      const mz = -50 + Math.sin(ang) * rad;
      if (!isClearOfTrack(spline, mx, mz, 46)) continue;
      megaList.push({ x: mx, z: mz, w: 22 + (i % 4) * 8, h: 85 + (i % 7) * 32 });
    }
    if (megaList.length) {
      const mInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), megaMat, megaList.length);
      const mo = new THREE.Object3D();
      megaList.forEach((b, idx) => {
        mo.position.set(b.x, b.h * 0.5 - 6, b.z);
        mo.scale.set(b.w, b.h, b.w);
        mo.updateMatrix();
        mInst.setMatrixAt(idx, mo.matrix);
      });
      mInst.instanceMatrix.needsUpdate = true;
      group.add(mInst);
    }

  } else if (course.theme === 'bokor') {
    // 1. Multi-layered Drifting Sea of Clouds below the mountain pass
    const cloudMat1 = new THREE.MeshBasicMaterial({ color: '#e6eef3', transparent: true, opacity: 0.8 });
    const cloud1 = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), cloudMat1);
    cloud1.rotation.x = -Math.PI / 2;
    cloud1.position.y = -3.5; // fills the valleys, never lies over the road
    group.add(cloud1);

    // 2. Old Bokor Palace Hotel & Casino (French Colonial Historic Ruin with Arches & Weathered Stone)
    const palace = new THREE.Group();
    palace.position.set(362, groundY(362, -190) - 0.4, -190);
    palace.rotation.y = -Math.PI / 2;
    const oldWall = new THREE.MeshStandardMaterial({ map: getBuildingFacadeTexture('ruin'), roughness: 0.95 });
    const oldRoof = new THREE.MeshStandardMaterial({ color: '#8a4a35', roughness: 0.9 });
    // Long main house with a taller middle, two wings, parapets on flat roofs
    const p1 = merged([
      galleryBox(50, 13, 16, 0, 6.5, 0, 6), galleryBox(15, 18.5, 19, 0, 9.25, 0, 5),
      galleryBox(13, 10, 27, -27, 5, 3, 6), galleryBox(13, 10, 27, 27, 5, 3, 6),
      galleryBox(8, 22.5, 8, 0, 11.2, -4, 4), galleryBox(70, 1.6, 34, 0, -0.2, 3, 12),
    ], oldWall);
    const p2 = merged([
      new THREE.BoxGeometry(51, 0.9, 17).translate(0, 13.2, 0), new THREE.BoxGeometry(16, 0.9, 20).translate(0, 18.7, 0),
      new THREE.BoxGeometry(14, 0.9, 28).translate(-27, 10.2, 3), new THREE.BoxGeometry(14, 0.9, 28).translate(27, 10.2, 3),
      new THREE.BoxGeometry(9, 0.9, 9).translate(0, 22.7, -4), new THREE.BoxGeometry(11, 0.7, 6).translate(0, 5.6, 11.5),
      ...[-4.4, 4.4].map((x) => new THREE.BoxGeometry(0.8, 5.6, 0.8).translate(x, 2.8, 13.8)),
    ], new THREE.MeshStandardMaterial({ color: '#c8b48e', roughness: 0.95 }));
    p1.castShadow = p2.castShadow = true;
    palace.add(p1, p2);
    group.add(palace);

    // 3. Old Bokor Catholic Church & Lok Yeay Mao Highland Monument
    const church = new THREE.Group();
    church.position.set(118, groundY(118, -134) - 0.4, -134);
    const chBody = new THREE.Mesh(galleryBox(13, 11, 24, 0, 5.5, 0, 6), oldWall);
    const chRoof = new THREE.Mesh(gableRoof(25, 14.5, 6.5), oldRoof); chRoof.rotation.y = Math.PI / 2; chRoof.position.y = 11;
    const chTower = new THREE.Mesh(galleryBox(6.5, 24, 6.5, 0, 12, -12, 6.5), oldWall);
    const chSpire = new THREE.Mesh(new THREE.ConeGeometry(4.5, 10, 4), oldRoof); chSpire.position.set(0, 29, -12);
    chSpire.rotation.y = Math.PI / 4;
    church.add(chBody, chRoof, chTower, chSpire);
    group.add(church);

    // 4. Misty Highland Cloud-Forest Trees + Warm Amber Mountain Fog Lamps
    const trees = [];
    const lamps = [];
    const glowAmber = getGlowTexture('#ffaa44');
    for (let i = 0; i < spline.N; i += 14) {
      const smp = spline.samples[i];
      const side = i % 28 === 0 ? 1 : -1;
      const p = smp.pos.clone().addScaledVector(smp.right, side * (smp.width * 0.5 + 14 + (i % 3) * 5));
      if (isClearOfTrack(spline, p.x, p.z, 19)) {
        trees.push({ x: p.x, y: p.y - 1.0, z: p.z, h: 10 + (i % 5) * 2.5, scale: 0.95 + (i % 3) * 0.25 });
      }
      if (i % 28 === 0) lamps.push(smp.pos.clone().addScaledVector(smp.right, -side * (smp.width * 0.5 + 4.4)).setY(smp.pos.y + 6.5));
    }
    // A thicker wood climbs the slopes away from the road
    for (let i = 0; i < 150; i++) {
      const x = -90 + ((i * 73) % 150) * 3.6, z = -400 + ((i * 41) % 150) * 4.8;
      if (!isClearOfTrack(spline, x, z, 26) || Math.hypot(x - 362, z + 190) < 48 || Math.hypot(x - 118, z + 134) < 26) continue;
      trees.push({ x, y: groundY(x, z) - 0.6, z, h: 8 + (i % 6) * 1.6, scale: 0.85 + (i % 4) * 0.16 });
    }
    addGlows(group, lamps, glowAmber, 4.6, 0.75);
    addInstancedForest(group, trees);

  } else if (course.theme === 'kampot') {
    // 1. Animated Sparkling Praek Tuek Chhu River + Steel Truss Old French Bridge
    const riverMat = new THREE.MeshStandardMaterial({
      color: '#1888ab',
      bumpMap: waterBump,
      bumpScale: 0.32,
      roughness: 0.12,
      metalness: 0.62,
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(175, 1800), riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(-142, -0.55, -20);
    group.add(river);
    animators.push((t) => { waterBump.offset.set(t * 0.01, t * 0.03); });

    // Steel Truss Bridge Landmark spanning river near start straight
    const bridge = new THREE.Group();
    bridge.position.set(-142, 4.5, -180);
    const steelMat = new THREE.MeshStandardMaterial({ color: '#45505c', metalness: 0.78, roughness: 0.35 });
    const steel = [new THREE.BoxGeometry(178, 1.4, 11)];
    for (let x = -72; x <= 72; x += 24) for (const z of [-5.2, 5.2]) {
      steel.push(new THREE.TorusGeometry(11.5, 0.55, 6, 12, Math.PI).translate(x, 0.5, z));
      for (const h of [-7, 0, 7]) steel.push(new THREE.BoxGeometry(0.3, 10, 0.3).translate(x + h, 5.2, z));
    }
    bridge.add(merged(steel, steelMat));
    group.add(bridge);

    // 2. Gleaming Kampot Salt Fields (Reflective Salt Pans + White Sea Salt Pyramids)
    const saltWater = new THREE.MeshStandardMaterial({ color: '#d4f0fa', roughness: 0.08, metalness: 0.55 });
    const saltPileMat = new THREE.MeshStandardMaterial({ color: '#f8f8f4', roughness: 0.82 });
    const pans = [], piles = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const sx = 120 + c * 62;
        const sz = -260 + r * 58;
        if (!isClearOfTrack(spline, sx, sz, 28)) continue;
        pans.push(new THREE.PlaneGeometry(48, 42).rotateX(-Math.PI / 2).translate(sx, -0.65, sz));
        for (const [px, pz, k] of [[10, 8, 1], [-12, -9, 0.7], [-3, 13, 0.55]]) piles.push(new THREE.ConeGeometry(5.8 * k, 4.5 * k, 10).translate(sx + px, 2.2 * k - 0.6, sz + pz));
      }
    }

    group.add(merged(pans, saltWater), merged(piles, saltPileMat));

    // 3. Iconic Kampot Giant Durian Roundabout Monument
    const durianGroup = new THREE.Group();
    durianGroup.position.set(175, -0.6, 145);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(13, 15, 3.2, 20), new THREE.MeshStandardMaterial({ color: '#ece5d8', roughness: 0.65 }));
    ped.position.y = 1.6;
    // The king of fruits, spikes and all
    const flesh = [new THREE.SphereGeometry(7, 20, 14)];
    for (let k = 0; k < 230; k++) {
      const y = 1 - (2 * (k + 0.5)) / 230, r = Math.sqrt(1 - y * y), a = k * 2.39996;
      const spike = new THREE.ConeGeometry(0.72, 1.9, 5, 1, true);
      spike.translate(0, 0.8, 0);
      spike.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)));
      flesh.push(spike.translate(Math.cos(a) * r * 7, y * 7, Math.sin(a) * r * 7));
    }
    const durian = merged(flesh, new THREE.MeshStandardMaterial({ color: '#b3bb45', roughness: 0.75, flatShading: true }));
    durian.scale.set(0.86, 1.18, 0.86);
    durian.position.y = 12.6;
    durian.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 4.5, 8), new THREE.MeshStandardMaterial({ color: '#7a6a3a', roughness: 0.9 }));
    stem.position.y = 22.5;
    stem.rotation.z = 0.16;
    durianGroup.add(ped, durian, stem);
    group.add(durianGroup);

    // 4. Pastel French Colonial Shophouses with Green Shutters Texture
    const colonialTex = getBuildingFacadeTexture('colonial');
    const colMat = new THREE.MeshStandardMaterial({ map: colonialTex, roughness: 0.72 });
    const terracotta = new THREE.MeshStandardMaterial({ color: '#a8462c', roughness: 0.82 });
    const palms = [], walls = [], tiles = [];
    for (let i = 0; i < spline.N; i += 24) {
      const smp = spline.samples[i];
      const pos = smp.pos.clone().addScaledVector(smp.right, -(smp.width * 0.5 + 15.5));
      if (isClearOfTrack(spline, pos.x, pos.z, 20)) {
        const ry = Math.atan2(smp.pos.x - pos.x, smp.pos.z - pos.z);
        walls.push(new THREE.BoxGeometry(13, 10, 11).translate(0, 5, 0).rotateY(ry).translate(pos.x, pos.y - 0.6, pos.z));
        tiles.push(new THREE.ConeGeometry(10.6, 4.6, 4).rotateY(Math.PI / 4).translate(0, 12.2, 0).rotateY(ry).translate(pos.x, pos.y - 0.6, pos.z));
      }
      const pp = smp.pos.clone().addScaledVector(smp.right, smp.width * 0.5 + 13);
      if (isClearOfTrack(spline, pp.x, pp.z, 19)) {
        palms.push({ x: pp.x, y: pp.y - 0.5, z: pp.z, h: 11 + (i % 4) * 2, rot: i });
      }
    }
    const houses = merged(walls, colMat);
    houses.castShadow = true;
    group.add(houses, merged(tiles, terracotta));
    addInstancedPalms(group, palms);
  }

  scene.add(group);
  return {
    group,
    update(t, focus = null, forward = null) {
      for (const fn of animators) fn(t);
      if (focus) followSun(focus, forward);
    },
    dispose() {
      group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      scene.remove(group);
    },
  };
}
