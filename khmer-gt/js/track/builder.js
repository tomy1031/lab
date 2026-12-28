// js/track/builder.js — Commercial-grade circuit roadbed: PBR Asphalt (Bump+Roughness wet puddles),
// 3D Curbs, Instanced Guardrail Posts, Grandstands with Crowd, Braking Distance Boards, Start Grid Boxes & 5-Light Gantry
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getAsphaltTextures, getCrowdTexture, getVergeTexture } from '../engine/textures.js';

function canvasTexture(w, h, draw, repeat = true) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createRailTexture() {
  return canvasTexture(64, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 64, 0);
    [[0, '#8a9098'], [0.25, '#f4f6f8'], [0.5, '#7d838c'], [0.75, '#ffffff'], [1, '#9aa0a8']].forEach(([t, k]) => g.addColorStop(t, k));
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 256);
    c.fillStyle = 'rgba(40,44,52,0.55)'; // joints and bolts every 4 m
    for (const y of [0, 128]) {
      c.fillRect(0, y, 64, 4);
      for (const x of [14, 46]) { c.beginPath(); c.arc(x, y + 14, 4, 0, 7); c.fill(); }
    }
  });
}

// One red + one white block, scuffed by tyres
function createCurbTexture(course) {
  return canvasTexture(64, 128, (ctx) => {
    ctx.fillStyle = course.roadColors.curbA;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = course.roadColors.curbB;
    ctx.fillRect(0, 64, 64, 64);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(14, 14, 18, ${0.05 + (i % 5) * 0.025})`;
      ctx.fillRect((i * 23) % 60, 0, 2 + (i % 4), 128);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, 64, 2);
    ctx.fillRect(0, 64, 64, 2);
  });
}

// A strip that follows the road. cols = cross-section from left to right: { off(s, i), y(s, i), u, color(s, i) }.
// tile = metres of road per texture repeat (rounded so the lap closes without a seam).
function createStrip(spline, cols, tile, { color = false, alpha = false } = {}) {
  const N = spline.N, C = cols.length;
  const reps = Math.max(1, Math.round(spline.length / tile));
  const pos = new Float32Array((N + 1) * C * 3), nor = new Float32Array((N + 1) * C * 3), uv = new Float32Array((N + 1) * C * 2);
  const comp = alpha ? 4 : 3;
  const col = color ? new Float32Array((N + 1) * C * comp) : null;
  const idx = [];
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const k = i % N, s = spline.samples[k];
    for (let c = 0; c < C; c++) {
      const v = i * C + c;
      p.copy(s.pos).addScaledVector(s.right, cols[c].off(s, k)).addScaledVector(s.normal, cols[c].y(s, k));
      p.toArray(pos, v * 3);
      uv[v * 2] = cols[c].u;
      uv[v * 2 + 1] = (i / N) * reps;
      if (col) { const q = cols[c].color(s, k); for (let m = 0; m < comp; m++) col[v * comp + m] = q[m]; }
      if (i < N && c < C - 1) idx.push(v, v + 1, v + C, v + 1, v + C + 1, v + C); // counter-clockwise from above: the road faces up
    }
    // Normal of the cross-section, so kerbs and rails catch the light as they are shaped
    for (let c = 0; c < C; c++) {
      const v = i * C + c, l = Math.max(0, c - 1), r = Math.min(C - 1, c + 1);
      a.fromArray(pos, (i * C + l) * 3);
      b.fromArray(pos, (i * C + r) * 3).sub(a);
      if (b.lengthSq() < 1e-6) b.copy(s.normal); else b.normalize().cross(s.tangent);
      b.toArray(nor, v * 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, comp));
  geo.setIndex(idx);
  return geo;
}

function buildGrandstand(course) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: course.isCyber ? '#10182b' : '#242934',
    metalness: 0.65,
    roughness: 0.35,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: course.isCyber ? '#0a1426' : '#e6ebf2',
    metalness: 0.35,
    roughness: 0.4,
  });
  const crowdMat = new THREE.MeshStandardMaterial({
    map: getCrowdTexture(),
    roughness: 0.85,
  });

  // Tiered spectator slope (single textured mesh!)
  const standW = 54;
  const seats = new THREE.Mesh(new THREE.BoxGeometry(standW, 9.5, 11), crowdMat);
  seats.position.set(0, 4.8, 0);
  seats.rotation.x = 0.42;
  g.add(seats);

  // Concrete rear wall & base deck
  const base = new THREE.Mesh(new THREE.BoxGeometry(standW + 2, 3.2, 14), frameMat);
  base.position.set(0, 1.4, 2.2);
  g.add(base);

  // Cantilevered GT Stadium Canopy Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(standW + 4, 0.55, 14.5), roofMat);
  roof.position.set(0, 11.8, -0.5);
  roof.rotation.x = -0.14;
  g.add(roof);

  // Accent light strip along canopy lip
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(standW + 4, 0.28, 0.35),
    new THREE.MeshBasicMaterial({ color: course.accentColor })
  );
  strip.position.set(0, 12.6, -7.5);
  g.add(strip);

  // Rear steel support columns
  for (let x = -24; x <= 24; x += 12) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12.2, 0.6), frameMat);
    col.position.set(x, 6.0, 6.2);
    g.add(col);
  }
  return g;
}

// Every corner worth braking for: { at: slowest sample, entry: sample where it starts to bend, turn: +1 right / -1 left }
function findCorners(spline, v) {
  const N = spline.N, S = spline.samples, list = [];
  for (let i = 0; i < N; i++) {
    if (Math.abs(S[i].curvature) < 0.006) continue;
    let low = true;
    for (let k = -14; k <= 14 && low; k++) if (v[(i + k + N) % N] < v[i] || (k < 0 && v[(i + k + N) % N] === v[i])) low = false;
    if (!low) continue;
    let e = i;
    while (Math.abs(S[(e + N) % N].curvature) > 0.004 && i - e < 60) e--;
    list.push({ at: i, entry: (e + N) % N, turn: Math.sign(S[i].curvature) });
  }
  return list;
}

const SIGNS = { chevron: 0, 150: 1, 100: 2, 50: 3, gt: 4, a: 5, b: 6, c: 7 }; // rows of the sign atlas

function createSignAtlas(course) {
  return canvasTexture(512, 1024, (c) => {
    const H = 128;
    const dark = course.isCyber ? '#071224' : '#14171e', hot = course.isCyber ? '#00f0ff' : '#ffd22e';
    const text = (row, str, fg, bg, size) => {
      c.fillStyle = bg;
      c.fillRect(0, row * H, 512, H);
      c.fillStyle = fg;
      c.font = `900 ${size}px "Orbitron", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(str, 256, row * H + H / 2 + 4);
    };
    c.fillStyle = dark;
    c.fillRect(0, 0, 512, H);
    c.fillStyle = hot;
    for (let x = 20; x < 480; x += 124) {
      c.beginPath();
      c.moveTo(x, 12); c.lineTo(x + 46, 12); c.lineTo(x + 96, 64); c.lineTo(x + 46, 116); c.lineTo(x, 116); c.lineTo(x + 50, 64);
      c.closePath();
      c.fill();
    }
    text(1, '150', '#ffffff', '#1c5a34', 100);
    text(2, '100', '#16181d', '#ffc928', 100);
    text(3, '50', '#ffffff', '#d3222f', 108);
    text(4, 'KHMER GT', course.accentColor, '#10131b', 74);
    text(5, 'KAMPOT PEPPER', '#f4efe2', '#23392c', 50);
    text(6, 'TONLE SAP', '#ffffff', '#1d4f86', 70);
    text(7, 'ANGKOR', '#5a2318', '#f1ddae', 84);
  }, false);
}

// All boards beside the road in one mesh: corner arrows, 150 / 100 / 50 braking boards, sponsor boards on the straights
function buildSigns(spline, course, corners) {
  const pos = [], uv = [], idx = [];
  const p = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Vector3();
  // face = direction the board looks at, across = its left-to-right direction as read
  const board = (s, d, h, w, tall, face, row, flip = false) => {
    p.copy(s.pos).addScaledVector(s.right, d).addScaledVector(s.normal, h);
    u.crossVectors(s.normal, face).normalize();
    const base = pos.length / 3;
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      q.copy(p).addScaledVector(u, x * w * 0.5).addScaledVector(s.normal, y * tall);
      pos.push(q.x, q.y, q.z);
      uv.push((flip ? -x : x) * 0.5 + 0.5, 1 - (row + 1 - y) / 8);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const N = spline.N, S = spline.samples, m = spline.length / N;
  const taken = new Uint8Array(N * 2);
  const mark = (i, side, half) => { for (let k = -half; k <= half; k++) taken[((i + k + N) % N) * 2 + (side > 0 ? 1 : 0)] = 1; };

  for (const co of corners) {
    const out = -co.turn;
    // Arrows along the outside, from the entry until well past the slowest point
    const len = (co.at - co.entry + N) % N;
    for (let k = 2; k <= len * 1.6 + 6; k += 4) {
      const s = S[(co.entry + k) % N];
      if (Math.abs(s.curvature) < 0.006) continue;
      board(s, out * (s.width * 0.5 + 3.75), 1.2, 4.4, 1.15, q.copy(s.right).multiplyScalar(-out).clone(), SIGNS.chevron, co.turn < 0);
      mark(co.entry + k, out, 3);
    }
    for (const dist of [150, 100, 50]) {
      const i = Math.round(co.entry - dist / m + N) % N, s = S[i];
      if (Math.abs(s.curvature) > 0.004 || taken[i * 2 + (out > 0 ? 1 : 0)]) continue;
      board(s, out * (s.width * 0.5 + 4.6), 1.15, 2.7, 1.5, q.copy(s.tangent).negate().clone(), SIGNS[dist]);
      mark(i, out, 4);
    }
  }
  const ads = [SIGNS.gt, SIGNS.a, SIGNS.b, SIGNS.c];
  for (let i = 4, n = 0; i < N; i += 7) {
    for (const side of [-1, 1]) {
      const s = S[i];
      if (taken[i * 2 + (side > 0 ? 1 : 0)] || Math.abs(s.curvature) > 0.004 || (Math.floor(i / 28) + (side > 0 ? 1 : 0)) % 3 === 0) continue;
      board(s, side * (s.width * 0.5 + 3.12), 0.22, 7.2, 0.95, q.copy(s.right).multiplyScalar(-side).clone(), ads[n++ % 4]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    map: createSignAtlas(course), side: THREE.DoubleSide, roughness: 0.6,
    emissive: '#ffffff', emissiveMap: createSignAtlas(course), emissiveIntensity: course.isCyber ? 0.7 : 0.28,
  }));
}

export function buildTrackMesh(spline, course) {
  const group = new THREE.Group();
  group.name = 'TrackMesh';
  const line = spline.line;
  const half = (s) => s.width * 0.5;
  const RAIL = 3.2; // guardrail, metres past the edge of the road

  // Reference lap: where cars brake, how fast corners are
  const refV = spline.speedProfile(76, (v, bank) => 27 * course.gripMul * (1 + 0.23 * (v / 76) ** 2) * (1 + bank * 1.2), 32);
  const corners = findCorners(spline, refV);
  const load = spline.samples.map((s, i) => { // 0..1 rubber on the road: braking zones and corners
    const n = spline.N, slow = refV[i] - refV[(i + 5) % n];
    return Math.min(1, Math.max(0, slow / 7) + Math.min(1, Math.abs(line[i].k) / 0.018) * 0.7);
  });

  // 1. Road: asphalt that is darker where the tyres run
  const asphalt = getAsphaltTextures(course);
  const cols = [];
  for (let c = 0; c <= 12; c++) {
    const t = c / 12;
    cols.push({
      off: (s) => (t - 0.5) * s.width,
      y: () => 0.02,
      u: t,
      color: (s, i) => {
        const away = Math.abs((t - 0.5) * s.width - line[i].d);
        const rubber = Math.exp(-(away * away) / 5) * (0.2 + load[i] * 0.32);
        const patch = 0.95 + 0.06 * Math.sin(i * 0.19 + c * 0.4) + 0.04 * Math.sin(i * 0.53 - c);
        const l = patch * (1 - rubber);
        return [l, l, l];
      },
    });
  }
  const roadMesh = new THREE.Mesh(createStrip(spline, cols, 12, { color: true }), new THREE.MeshStandardMaterial({
    map: asphalt.map,
    roughnessMap: asphalt.roughnessMap,
    vertexColors: true,
    roughness: course.isWet ? 0.9 : 0.95,
    metalness: course.isWet ? 0.45 : 0.0,
    emissiveMap: course.isCyber ? asphalt.glow : null,
    emissive: course.isCyber ? '#ffffff' : '#000000',
    emissiveIntensity: course.isCyber ? 1.1 : 0,
  }));
  roadMesh.receiveShadow = true;
  roadMesh.name = 'Road';
  group.add(roadMesh);

  // Tyre marks into and through the corners
  const streak = (side, o, a) => ({ off: (s, i) => line[i].d + side + o, y: () => 0.032, u: 0, color: (s, i) => [0.014, 0.012, 0.012, a * Math.max(0, load[i] - 0.15) * 0.62] });
  const marks = new THREE.Mesh(
    mergeGeometries([-0.78, 0.78].map((x) => createStrip(spline, [streak(x, -0.2, 0), streak(x, -0.09, 1), streak(x, 0.09, 1), streak(x, 0.2, 0)], 12, { color: true, alpha: true }))),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  );
  marks.renderOrder = 1;
  group.add(marks);

  // 2. Raised kerbs, only at the corners
  const curbMat = new THREE.MeshStandardMaterial({
    map: createCurbTexture(course),
    roughness: 0.6,
    emissive: course.isCyber ? '#ffffff' : '#000000',
    emissiveMap: course.isCyber ? createCurbTexture(course) : null,
    emissiveIntensity: course.isCyber ? 0.55 : 0,
  });
  const rise = (kerb, h) => (kerb < 0.03 ? -0.06 : 0.02 + h * Math.min(1, kerb)); // out of sight where there is none
  const kerbL = createStrip(spline, [
    { off: (s) => -half(s) - s.kerbL, y: (s) => rise(s.kerbL, 0.07), u: 0 },
    { off: (s) => -half(s) - s.kerbL * 0.6, y: (s) => rise(s.kerbL, 0.08), u: 0.4 },
    { off: (s) => -half(s) + 0.02, y: (s) => rise(s.kerbL, 0.004), u: 1 },
  ], 4);
  const kerbR = createStrip(spline, [
    { off: (s) => half(s) - 0.02, y: (s) => rise(s.kerbR, 0.004), u: 0 },
    { off: (s) => half(s) + s.kerbR * 0.6, y: (s) => rise(s.kerbR, 0.08), u: 0.6 },
    { off: (s) => half(s) + s.kerbR, y: (s) => rise(s.kerbR, 0.07), u: 1 },
  ], 4);
  const kerbs = new THREE.Mesh(mergeGeometries([kerbL, kerbR]), curbMat);
  kerbs.receiveShadow = true;
  group.add(kerbs);

  // 3. Verge between the road and the rail (red Cambodian earth, concrete in town)
  const shoulderMat = new THREE.MeshStandardMaterial({ map: getVergeTexture(course), roughness: 0.95, metalness: course.isCyber ? 0.4 : 0 });
  const vergeL = [
    { off: (s) => -half(s) - RAIL - 0.12, y: () => 0.0, u: 0 },
    { off: (s) => -half(s) - s.kerbL + 0.05, y: () => 0.0, u: 1 },
  ];
  const vergeR = [
    { off: (s) => half(s) + s.kerbR - 0.05, y: () => 0.0, u: 1 },
    { off: (s) => half(s) + RAIL + 0.12, y: () => 0.0, u: 0 },
  ];
  const verge = new THREE.Mesh(mergeGeometries([createStrip(spline, vergeL, 7), createStrip(spline, vergeR, 7)]), shoulderMat);
  verge.receiveShadow = true;
  group.add(verge);

  // Concrete side retaining apron under road edges (eliminates any thin floating paper look)
  const skirtMat = new THREE.MeshStandardMaterial({
    color: course.isCyber ? '#0b1322' : '#7a7468',
    roughness: 0.9,
    metalness: course.isCyber ? 0.5 : 0,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(mergeGeometries([-1, 1].map((side) => {
    const o = (s) => side * (half(s) + RAIL + 0.1);
    return createStrip(spline, [{ off: o, y: () => 0, u: 0 }, { off: o, y: () => -2.6, u: 1 }], 12);
  })), skirtMat));

  // Pillars under the neon highway (the other roads lie on the ground)
  if (course.isCyber) {
    const pillars = [];
    for (let i = 0; i < spline.N; i += 14) {
      const s = spline.samples[i];
      if (s.pos.y > 3.2) for (const side of [-1, 1]) pillars.push([s, side]);
    }
    const inst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.9, 1, 1.9),
      new THREE.MeshStandardMaterial({ color: '#0f182a', roughness: 0.62, metalness: 0.65 }),
      pillars.length
    );
    const o = new THREE.Object3D();
    pillars.forEach(([s, side], i) => {
      const h = s.pos.y + 10;
      o.position.copy(s.pos).addScaledVector(s.right, side * s.width * 0.42);
      o.position.y = s.pos.y - h * 0.5 - 2.4;
      o.scale.set(1, h, 1);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    });
    group.add(inst);
  }

  // 4. Guardrails: folded steel, painted red and white where a corner throws cars at them
  const railMat = course.isCyber
    ? new THREE.MeshStandardMaterial({
        color: '#0b182c', emissive: '#00d8ff', emissiveIntensity: 0.72, roughness: 0.18, metalness: 0.75,
        transparent: true, opacity: 0.78, side: THREE.DoubleSide,
      })
    : new THREE.MeshStandardMaterial({ map: createRailTexture(), vertexColors: true, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide });
  const STEEL = [0.86, 0.88, 0.92], RED = [0.8, 0.08, 0.08], WHITE = [1, 1, 1];
  group.add(new THREE.Mesh(mergeGeometries([-1, 1].map((side) => {
    const paint = (s, i) => (s.curvature * side < -0.006 ? (i % 2 ? RED : WHITE) : STEEL);
    const at = (extra) => (s) => side * (half(s) + RAIL + extra);
    const top = course.isCyber ? 1.38 : 1.02;
    const rail = [
      { off: at(0.05), y: () => 0.38, u: 0, color: paint },
      { off: at(-0.07), y: () => 0.52, u: 0.25, color: paint },
      { off: at(0.03), y: () => 0.7, u: 0.5, color: paint },
      { off: at(-0.07), y: () => 0.88, u: 0.75, color: paint },
      { off: at(0.05), y: () => top, u: 1, color: paint },
    ];
    return createStrip(spline, side > 0 ? rail : rail.reverse(), 8, { color: !course.isCyber });
  })), railMat));

  // Instanced Guardrail Steel Posts (1 draw call)
  const postStep = 3;
  const postsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, 1.05, 0.14),
    new THREE.MeshStandardMaterial({
      color: course.isCyber ? '#00f0ff' : '#5a606c',
      emissive: course.isCyber ? '#00aacc' : '#000000',
      emissiveIntensity: course.isCyber ? 0.9 : 0,
      metalness: 0.4,
      roughness: 0.5,
    }),
    Math.floor(spline.N / postStep) * 2
  );
  const pm = new THREE.Matrix4();
  let pi = 0;
  for (let i = 0; i < spline.N; i += postStep) {
    const s = spline.samples[i];
    for (const side of [-1, 1]) {
      const pt = s.pos.clone().addScaledVector(s.right, side * (s.width * 0.5 + RAIL + 0.16)).addScaledVector(s.normal, 0.5);
      pm.makeTranslation(pt.x, pt.y, pt.z);
      postsInst.setMatrixAt(pi++, pm);
    }
  }
  group.add(postsInst);

  group.add(buildSigns(spline, course, corners));

  // 5. Checkered Start/Finish Line + Painted Starting Grid Boxes (instanced 1 draw call)
  const sfFrame = spline.sampleAt(0);
  const sfCv = document.createElement('canvas');
  sfCv.width = 256; sfCv.height = 64;
  const sfc = sfCv.getContext('2d');
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      sfc.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#11141a';
      sfc.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  const sfTex = new THREE.CanvasTexture(sfCv);
  sfTex.colorSpace = THREE.SRGBColorSpace;
  const sfMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(sfFrame.width, 3.6),
    new THREE.MeshStandardMaterial({ map: sfTex, roughness: 0.55 })
  );
  sfMesh.position.copy(sfFrame.pos).addScaledVector(sfFrame.normal, 0.06);
  sfMesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(sfFrame.right, sfFrame.tangent, sfFrame.normal));
  group.add(sfMesh);

  const gridInst = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2.6, 0.25),
    new THREE.MeshBasicMaterial({ color: course.isCyber ? '#00f0ff' : '#eef1f5', transparent: true, opacity: 0.72 }),
    8
  );
  const gObj = new THREE.Object3D();
  for (let idx = 0; idx < 8; idx++) {
    const row = Math.floor(idx / 2);
    const col = idx % 2;
    const gs = spline.wrapS(spline.length - 12 - row * 10.5 - col * 3.5);
    const gd = col === 0 ? -3.4 : 3.4;
    const gf = spline.sampleAt(gs);
    gObj.position.copy(gf.pos).addScaledVector(gf.right, gd).addScaledVector(gf.tangent, 2.5).addScaledVector(gf.normal, 0.06);
    gObj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(gf.right, gf.tangent, gf.normal));
    gObj.updateMatrix();
    gridInst.setMatrixAt(idx, gObj.matrix);
  }
  gridInst.instanceMatrix.needsUpdate = true;
  group.add(gridInst);

  // 6. Grand GT Start/Finish Gantry + 5 Red Start Lights
  const gantry = new THREE.Group();
  gantry.position.copy(sfFrame.pos);
  gantry.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(sfFrame.right, sfFrame.normal, sfFrame.tangent.clone().negate())
  );

  const halfW = sfFrame.width * 0.5 + 3.2;
  const gantryMat = new THREE.MeshStandardMaterial({
    color: course.isCyber ? '#09101f' : '#1b2029',
    metalness: 0.72,
    roughness: 0.28,
  });
  const colGeo = new THREE.BoxGeometry(1.2, 9.6, 1.5);
  const colL = new THREE.Mesh(colGeo, gantryMat); colL.position.set(-halfW, 4.8, 0);
  const colR = new THREE.Mesh(colGeo, gantryMat); colR.position.set(halfW, 4.8, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 1.4, 2.4, 1.7), gantryMat);
  beam.position.set(0, 8.4, 0);
  gantry.add(colL, colR, beam);

  const banCv = document.createElement('canvas');
  banCv.width = 1024; banCv.height = 192;
  const bc = banCv.getContext('2d');
  bc.fillStyle = course.isCyber ? '#051226' : '#121620';
  bc.fillRect(0, 0, 1024, 192);
  bc.fillStyle = course.accentColor;
  bc.fillRect(0, 0, 1024, 14);
  bc.fillRect(0, 178, 1024, 14);
  bc.fillStyle = '#ffffff';
  bc.font = '900 56px "Orbitron", "Noto Sans JP", sans-serif';
  bc.textAlign = 'center';
  bc.textBaseline = 'middle';
  bc.fillText(`KHMER GT  •  ${course.name}`, 512, 98);
  const banTex = new THREE.CanvasTexture(banCv);
  banTex.colorSpace = THREE.SRGBColorSpace;
  const banMat = new THREE.MeshBasicMaterial({ map: banTex });
  const banFront = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 1.9, 2.0), banMat);
  banFront.position.set(0, 8.4, 0.9);
  const banBack = banFront.clone();
  banBack.rotation.y = Math.PI;
  banBack.position.z = -0.9;
  gantry.add(banFront, banBack);

  const startLights = [];
  const podMat = new THREE.MeshStandardMaterial({ color: '#0c1017', roughness: 0.35 });
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 1.55;
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.38, 0.48), podMat);
    pod.position.set(x, 6.4, 0.42);
    gantry.add(pod);

    const lampMat = new THREE.MeshStandardMaterial({
      color: '#22080a',
      emissive: '#ff1e2d',
      emissiveIntensity: 0.0,
      roughness: 0.2,
    });
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), lampMat);
    lamp.position.set(x, 6.4, 0.68);
    gantry.add(lamp);
    startLights.push(lampMat);
  }
  group.add(gantry);

  // 7. Start Straight GT Grandstand (placed on LEFT for Angkor & Cyber so the iconic 5-tower Angkor Wat on the right is 100% unobstructed!)
  if (course.theme !== 'bokor') {
    const standFrame = spline.sampleAt(spline.length - 38);
    const stand = buildGrandstand(course);
    const onLeft = course.theme === 'angkor' || course.theme === 'cyber';
    const side = onLeft ? -1 : 1;
    stand.position.copy(standFrame.pos).addScaledVector(standFrame.right, side * (standFrame.width * 0.5 + 15.5));
    stand.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(
        standFrame.tangent.clone().multiplyScalar(side),
        standFrame.normal,
        standFrame.right.clone().multiplyScalar(side)
      )
    );
    group.add(stand);
  }

  return { group, startLights, corners };
}
