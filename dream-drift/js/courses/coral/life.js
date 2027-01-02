// courses/coral/life.js — who lives here: a whale and her calf who swim over the bridge once a lap, schools of fish that part for
// karts, turtles, rays, sea horses, glowing jellyfish, garden eels that duck, an octopus moving house, and the hermit crabs who came
// to watch, each in the house it found. How they move is done in the vertex shader (ACTS); only whale, turtles and rays are led by hand.
import * as THREE from 'three';
import { LOW, SURFACE, by } from './place.js';
import { geo, grow, reefMaterial } from './reef.js';
import { halos } from './water.js';

const seed = 'float kSeed = fract(sin(dot(floor(kAt.xz * 2.0), vec2(12.99, 78.23))) * 437.5) * 6.28;';
const ACTS = {
  fish: {
    decl: /* glsl */`attribute vec4 aPath; attribute vec3 aOff; mat3 kR; vec3 kP; // path: radius, how flat the ring is, speed, phase
      vec3 fishAt(float t) {
        float a = aPath.w + t * aPath.z, w = t * (0.7 + 0.5 * fract(aOff.x * 7.3)) + aOff.z * 5.0;
        vec3 p = instanceMatrix[3].xyz + vec3(cos(a) * aPath.x, sin(a * 2.0 + aPath.w) * 1.1, sin(a) * aPath.x * aPath.y) + aOff * (1.0 + 0.16 * sin(w)) + 0.25 * vec3(sin(w * 1.3), sin(w * 1.7 + 1.0), cos(w));
        vec2 d = p.xz - uKart.xz; float l = length(d), k = (1.0 - smoothstep(2.0, 13.0, l)) * (0.35 + 0.65 * uKart.w); // they part for karts
        p.xz += d / max(l, 0.4) * k * 7.5; p.y += k * 2.4; return p;
      }`,
    normal: 'kP = fishAt(kTime); { vec3 f = normalize(fishAt(kTime + 0.06) - kP + 1e-4), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)); kR = mat3(r, cross(f, r), f); } objectNormal = kR * objectNormal;',
    pos: 'float kS = length(instanceMatrix[0].xyz); transformed.x += sin(kTime * 9.0 + aOff.x * 9.0 - position.z * 7.0) * 0.055 * (0.35 - position.z); transformed = (kP - instanceMatrix[3].xyz) / kS + kR * transformed;',
  },
  whale: { pos: 'float kT = kTime * (0.8 + 0.5 * aSeed), kF = max(abs(position.x) - 3.4, 0.0) * smoothstep(-7.0, -2.0, position.z); transformed.y += sin(kT + position.z * 0.13) * (0.12 + 2.3 * aKit.x) + sin(kT + 0.8 - abs(position.x) * 0.16) * kF * 0.42; transformed.z -= cos(kT + 0.8) * kF * 0.12;', decl: 'attribute float aSeed;' },
  turtle: { pos: 'float kF = max(abs(position.x) - 0.6, 0.0), kT = kTime * 2.0 + aSeed; transformed.y += sin(kT - abs(position.x) * 0.8) * kF * 0.75 + 0.06 * sin(kT - 1.0); transformed.z -= cos(kT) * kF * 0.35;', decl: 'attribute float aSeed;' },
  ray: { pos: 'float kF = abs(position.x) / 2.6, kT = kTime * 1.6 + aSeed; transformed.y += sin(kT - kF * 1.5) * kF * kF * 1.05 - 0.12 * sin(kT);', decl: 'attribute float aSeed;' },
  jelly: { pos: `${seed} float kT = kTime * 1.7 + kSeed, kB = sin(kT) * 0.5 + 0.5; transformed.xz *= 1.0 - 0.17 * kB * smoothstep(0.95, -0.15, position.y); transformed.y += 0.10 * kB * smoothstep(0.2, 1.0, position.y) + 0.9 * sin(kTime * 0.45 + kSeed * 2.0) + 0.16 * sin(kT - 0.7);
    transformed.x += sin(kTime * 1.2 - position.y * 1.2 + kSeed) * aKit.x * 0.6; transformed.z += cos(kTime * 0.9 - position.y * 1.0 + kSeed) * aKit.x * 0.6;` },
  pony: { pos: `${seed} transformed.x += sin(position.y * 3.2 - kTime * 2.2 + kSeed) * 0.05; transformed.y += 0.32 * sin(kTime * 0.8 + kSeed) + 0.05 * sin(kTime * 3.0 + kSeed); transformed.z += 0.25 * sin(kTime * 0.5 + kSeed * 1.7);` },
  octo: { pos: `${seed} float kA = atan(position.x, position.z), kT = kTime * 2.2; transformed.y += max(0.0, sin(kT + kA * 2.0)) * aKit.x * 0.9 + 0.05 * sin(kT * 2.0) * smoothstep(0.4, 1.2, position.y); transformed.x += 2.4 * sin(kTime * 0.33 + kSeed) + 0.12 * sin(kT) * smoothstep(0.5, 2.5, position.y);` },
  crab: { pos: `${seed} float kN = 1.0 - smoothstep(16.0, 34.0, distance(kAt.xz, uKart.xz)), kT = kTime * (3.4 + 0.25 * kSeed) + kSeed; transformed.y += (0.30 * kN + 0.05) * abs(sin(kT)) + aKit.x * (0.10 + 0.22 * kN) * sin(kT * 1.7 + position.x * 2.0); transformed.x += aKit.x * 0.13 * sin(kT * 1.7 + 1.0) + 0.05 * sin(kT) * position.y;` },
  eel: { pos: `${seed} float kD = distance(kAt.xz, uKart.xz); transformed.x += (sin(kTime * 1.3 + kSeed * 0.5) * 0.16 + 0.10) * aKit.x * aKit.x; transformed.z += cos(kTime * 1.1 + kSeed * 0.6) * 0.12 * aKit.x * aKit.x; transformed.y -= 1.55 * (1.0 - smoothstep(9.0 + kSeed * 0.5, 15.0 + kSeed * 0.5, kD));` }, // they duck into the sand
};
for (const k in ACTS) ACTS[k].name = k;

/** creatures led by hand: n copies whose places are set every frame through put(i, position, direction, bank, size) */
function led(K, node, n, colors, { cast = true, far = 230, mat = {} } = {}) {
  const g = geo('life', node).clone(); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (node === 'whale' ? i : i * 2.4)), 1));
  const s = new THREE.InstancedMesh(g, reefMaterial(K, { act: ACTS[node], ...mat }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3();
  s.name = 'coral-' + node; s.castShadow = cast; s.receiveShadow = true; s.frustumCulled = false; s.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) s.setColorAt(i, new THREE.Color(colors[i % colors.length])); K.add(s);
  s.userData.put = (i, p, d, bank, size) => { e.set(-Math.asin(Math.max(-1, Math.min(1, d.y))), Math.atan2(d.x, d.z), bank); s.setMatrixAt(i, m.compose(p, q.setFromEuler(e), S.setScalar(size))); };
  return s;
}

export function buildLife(K) {
  const { rng } = K, low = LOW.includes(K.q0.name), track = K.ctx.track, N = track.N, pick = (a) => a[Math.floor(rng.next() * a.length)];
  // ---- the whale and her calf: up out of the trench and over the bridge just ahead of the racer, then away into the blue
  {
    const path = new THREE.CatmullRomCurve3([[96, -34, 96], [112, -26, 142], [128, -9, 190], [140, 7.6, 232], [148, 13, 276], [128, 17, 326], [56, 18, 340], [-60, 16, 300], [-118, 14, 200], [-108, 12, 80], [-80, 12, -30]].map((p) => new THREE.Vector3(...p)));
    path.arcLengthDivisions = 400; const len = path.getLength(); let cross = 0; { const v = new THREE.Vector3(); while (cross < len && path.getPointAt(cross / len, v).z < 231) cross += 1; }
    const w = led(K, 'whale', 2, ['#ffffff', '#ffe4f0'], { far: 300 }), p = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), old = new THREE.Vector3(1e6, 0, 0), at = { i: -1 }; let s = 10, f = 0, tick = 0;
    K.every((dt, t, cam) => {
      if (tick++ % 3 === 0) { f = track.locate(cam.position, old.distanceToSquared(cam.position) > 400 ? -1 : at.i, at).prog / N; old.copy(cam.position); }
      if (s < cross * 0.96) { if (f > 0.6 && f < 0.8) s += Math.min(30, Math.max(0, (cross * Math.min(1, (f - 0.605) / 0.119) - s) * 2.6)) * dt; } // she keeps time with the racer
      else if (s < len - 2) s += 10 * dt;
      if (f > 0.2 && f < 0.5 && s > cross * 1.5) s = 10;
      for (let i = 0; i < 2; i++) {
        const u = Math.max(0.001, Math.min(0.998, (s - i * 17) / len)); path.getPointAt(u, p); path.getTangentAt(u, d); side.set(-d.z, 0, d.x).normalize();
        if (i) { p.addScaledVector(side, 8.5 + Math.sin(t * 0.7)); p.y += 2.4 + 0.8 * Math.sin(t * 0.9); }
        p.y = Math.min(p.y, SURFACE - 6); w.userData.put(i, p, d, Math.sin(t * 0.4 + i) * 0.10, i ? 0.42 : 1);
      }
      w.instanceMatrix.needsUpdate = true;
    });
  }
  // ---- turtles and rays circle over the road
  const rings = (node, list, colors, size, bank, o) => {
    const m = led(K, node, list.length, colors, o), p = new THREE.Vector3(), d = new THREE.Vector3(), R = list.map(([f, dd, h, r, v]) => { const q = by(K, f, 1, 0, { d: dd, road: true }); return { x: q.x, y: q.y + h, z: q.z, r, v, a: rng.next() * 6.28 }; });
    K.every((dt, t) => { R.forEach((q, i) => { const a = q.a + (t * q.v) / q.r, up = Math.cos(t * 0.3 + i) * 0.10; p.set(q.x + Math.cos(a) * q.r, q.y + Math.sin(t * 0.3 + i) * 0.9, q.z + Math.sin(a) * q.r); d.set(-Math.sin(a) * Math.sign(q.v), up, Math.cos(a) * Math.sign(q.v)).normalize(); m.userData.put(i, p, d, -bank * Math.sign(q.v), size * (0.85 + 0.3 * ((i * 0.37) % 1))); }); m.instanceMatrix.needsUpdate = true; });
  };
  rings('turtle', [[0.035, 8, 7.5, 13, 2.6], [0.14, -10, 8, 14, -2.4], [0.44, 0, 8, 12, 2.5], [0.645, 6, 7, 15, 2.6], [0.695, -8, 9, 13, -2.4], [0.985, -9, 9, 14, 2.5]], ['#ffffff', '#fff0d0', '#e8fff0'], 1.35, 0.25);
  rings('ray', [[0.07, 0, 16, 34, 4.5], [0.09, 10, 19, 30, 4.2], [0.62, -6, 13, 26, -4.6], [0.665, 0, 17, 34, -4.2], [0.815, 40, 20, 44, 4.4], [0.94, 0, 25, 26, 4.2], [0.96, 6, 22, 30, 4.5]], ['#ffffff', '#ffe8f4', '#e0f0ff'], 1.25, 0.35);
  // ---- schools of fish
  const school = (node, f, dd, h, n, R, colors, size) => {
    const c = by(K, f, 1, 0, { d: dd, road: true }), k = low ? Math.ceil(n * 0.5) : n, g = geo('life', node).clone(), A = new Float32Array(k * 4), O = new Float32Array(k * 3), s = new THREE.InstancedMesh(g, reefMaterial(K, { act: ACTS.fish, side: THREE.DoubleSide }), k), m = new THREE.Matrix4(), col = new THREE.Color(), ph = rng.next() * 6.28, v = (rng.next() < 0.5 ? -1 : 1) * rng.range(2.4, 3.4) / R;
    for (let i = 0; i < k; i++) { const z = size * rng.range(0.75, 1.25), r = Math.cbrt(rng.next()), a = rng.next() * 6.28, b = rng.range(-1, 1); A.set([R, 0.75, v, ph], i * 4); O.set([Math.cos(a) * r * 3.4, b * r * 1.6, Math.sin(a) * r * 3.4], i * 3); s.setMatrixAt(i, m.makeScale(z, z, z).setPosition(c.x, c.y + h, c.z)); s.setColorAt(i, col.set(pick(colors))); }
    g.setAttribute('aPath', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aOff', new THREE.InstancedBufferAttribute(O, 3)); s.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, c.y + h, c.z), R + 9); s.name = 'coral-fish'; K.add(s);
    K.every((dt, t, cam) => { const x = cam.position.x - c.x, z = cam.position.z - c.z; s.visible = x * x + z * z < 125 * 125; });
  };
  const YEL = ['#ffd84a', '#ffc02a', '#ffe88a'], RED = ['#ff7a5a', '#ff5a6e', '#ffa04a'], BLU = ['#5ab0ff', '#7a8aff', '#4fe0e0'], MIX = ['#ff9ab8', '#ffd84a', '#8ad8ff', '#c8a0ff'];
  for (const a of [['fishA', 0.025, -6, 4.6, 46, 6, YEL, 1.5], ['fishC', 0.065, 13, 3.6, 40, 5, MIX, 1.5], ['fishA', 0.105, 0, 3.4, 60, 7, BLU, 1.4], ['fishB', 0.15, 6, 4.4, 70, 7, RED, 1.4], ['fishC', 0.195, -9, 4, 40, 6, MIX, 1.6], ['fishB', 0.27, 0, 4.2, 70, 8, YEL, 1.5], ['fishA', 0.335, 5, 3.8, 50, 6, RED, 1.5], ['fishB', 0.41, -4, 4.6, 70, 8, BLU, 1.5], ['fishC', 0.475, 12, 4, 40, 5, MIX, 1.6], ['fishA', 0.53, 0, 5.4, 46, 5, YEL, 1.4], ['fishB', 0.585, -3, 5, 60, 6, RED, 1.4], ['fishC', 0.65, 0, 3.6, 46, 7, MIX, 1.7], ['fishB', 0.745, 0, 3.6, 80, 9, BLU, 1.6], ['fishA', 0.845, 0, 6, 60, 9, YEL, 1.6], ['fishC', 0.905, -4, 4.4, 44, 6, MIX, 1.6], ['fishB', 0.95, 4, 5, 60, 7, RED, 1.4]]) school(...a);
  // ---- jellyfish: lamps over the trench, a few among the kelp
  const jam = [], JC = ['#ff9ae0', '#9ab8ff', '#8affe8', '#c8a0ff', '#ffd0a0'];
  for (let i = 0; i < (low ? 22 : 54); i++) { const f = rng.range(0.70, 0.805), s = rng.next() < 0.5 ? -1 : 1, p = by(K, f, s, 3 + 44 * rng.next() ** 1.4, { road: true }); jam.push({ ...p, y: p.y + rng.range(-16, 17), s: rng.range(0.9, 2.3), ry: rng.next() * 6, c: JC[i % 5] }); }
  for (const p of K.beside({ n: 12, min: 3, max: 22, from: 0.26, to: 0.47, gap: 10, margin: 1 })) jam.push({ ...p, y: p.y + rng.range(7, 16), s: rng.range(0.8, 1.5), c: JC[Math.floor(rng.next() * 5)] });
  grow(K, 'jelly', jam, { file: 'life', at: 45, far: 200, cast: false, mat: { act: ACTS.jelly, glow: 1.5, side: THREE.DoubleSide } }); halos(K, jam.map((p) => ({ x: p.x, y: p.y, z: p.z, r: p.s * 2.6, c: p.c, k: 0.26 })));
  // ---- sea horses, eels, the octopus
  grow(K, 'pony', K.beside({ n: low ? 14 : 34, min: 0.6, max: 7, from: 0.25, to: 0.49, gap: 5, margin: 0.8 }).map((p) => ({ ...p, y: p.y + rng.range(2.6, 6.5), s: rng.range(1.2, 2.1), ry: p.ry + rng.range(-0.8, 0.8), c: pick(['#ff8a5a', '#ffd23f', '#ff7ab0', '#8ad0ff', '#b8f07a', '#c89aff']) })), { file: 'life', at: 36, far: 120, mat: { act: ACTS.pony } });
  const eels = []; for (const [f, s] of [[0.045, -1], [0.125, 1], [0.18, -1], [0.487, 1], [0.63, 1], [0.68, -1], [0.992, 1]]) { const c = by(K, f, s, 5); for (let i = 0; i < (low ? 10 : 22); i++) { const a = rng.next() * 6.28, r = Math.sqrt(rng.next()) * 4.2, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (K.offRoad(x, z) > 0.8) eels.push({ x, z, y: K.height(x, z), s: rng.range(0.9, 1.5), ry: rng.next() * 6.28 }); } }
  K.place(geo('life', 'eel'), eels, { far: 75, mat: reefMaterial(K, { act: ACTS.eel }), cast: false, name: 'coral-eel' });
  grow(K, 'octo', [[0.478, 1, 4.5, 1.5], [0.66, -1, 4, 1.7], [0.112, -1, 5, 1.6], [0.888, -1, 7, 1.5]].map(([f, s, o, z]) => ({ ...by(K, f, s, o), s: z })), { file: 'life', at: 60, far: 170, mat: { act: ACTS.octo } });
  // ---- hermit crabs: a crowd at the start and in the arcade, a town of them behind the wreck
  const kinds = ['teapot', 'cup', 'tin', 'boot', 'clock', 'shell'], crabs = kinds.map(() => []), put = (p, s) => crabs[Math.floor(rng.next() * 6)].push({ ...p, s, ry: p.ry + rng.range(-0.35, 0.35), c: pick(['#ffffff', '#fff0e8', '#f0f4ff']) }), thin = low ? 2.2 : 1;
  for (const p of [...K.along({ every: 2.7 * thin, off: 1.25, from: 0.975, to: 1.0, jitter: 0.7, margin: 0.5 }), ...K.along({ every: 2.7 * thin, off: 1.25, from: 0, to: 0.04, jitter: 0.7, margin: 0.5 }), ...K.along({ every: 5 * thin, off: 1.1, from: 0.045, to: 0.115, jitter: 2, margin: 0.5 }), ...K.along({ every: 3.4 * thin, off: 1.3, from: 0.615, to: 0.705, jitter: 1.2, margin: 0.5 })]) put(p, rng.range(1.5, 2.2));
  for (const p of K.beside({ n: low ? 24 : 70, min: 2.5, max: 24, from: 0.61, to: 0.71, gap: 2.4, margin: 1 })) put(p, rng.next() < 0.22 ? rng.range(5, 8) : rng.range(1.6, 3));
  for (const p of K.beside({ n: low ? 10 : 26, min: 3, max: 9, from: 0.972, to: 1.0, gap: 2.4 })) put(p, rng.range(1.8, 3.2));
  for (const p of K.beside({ n: low ? 8 : 24, min: 2, max: 9, from: 0.81, to: 0.90, gap: 2.4 })) put(p, rng.range(1.6, 2.6));
  kinds.forEach((k, i) => grow(K, 'crab_' + k, crabs[i], { file: 'life', at: 22, far: 130, mat: { act: ACTS.crab } }));
}
