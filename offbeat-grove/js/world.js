// js/world.js — the place: you stand on a small grassy rise with a wooden deck, a beat lane runs ahead
// through the meadow, the valley drops to a lake, and four ranges of mountains stand behind each other
// all the way round, each one paler and bluer than the last (aerial perspective), so the eye reads
// distance at every scale: grass and flowers at your feet (stereo depth), the forest on both hillsides,
// the lake, then the ridges fading into the haze.
//
// It dances: grass, flowers and trees sink on the beat and stretch on the ウラ (js/groove.js), a good hit
// sends a wave of light through the grass to the lake, and the better it goes the more flowers open.
// All of that is moved in the vertex shaders by a few shared uniforms (MEADOW below).
//
// Budget for Quest 3 at 90 Hz: 50-75 draw calls and ~270k triangles per eye with the game running ("low": ~180k),
// no shadows, no post-processing.
// Lambert lighting on trees and rocks, everything else has its light baked into vertex colours.
import * as THREE from 'three';
import { bakeSky, skyDome, SKY_UV } from './sky.js';
import { fbm2, ridged2, noise2, smoothstep, lerp, clamp, rng, colored, mergeGeos, canvasTexture, petalShape } from './util.js';

export const LAKE_Y = -4.2;
const az0 = THREE.MathUtils.degToRad(58), el0 = THREE.MathUtils.degToRad(24); // late afternoon, to the right
export const SUN = new THREE.Vector3(Math.sin(az0) * Math.cos(el0), Math.sin(el0), -Math.cos(az0) * Math.cos(el0));
const HAZE = new THREE.Color('#c6d4e0');
const WAVES = 3, RINGS = 6;

// shared by everything that grows: the sway / sink / bloom of the beat, and the waves your hits send out
const MEADOW = /* glsl */ `
uniform float uTime, uDip, uBloom, uOpen;
uniform vec2 uSway, uFwd;
uniform vec4 uWave[${WAVES}]; // x, z, radius, strength
// xz = which way the passing wave pushes, y = how strong it is here (soft beside you, full ahead of you)
vec3 waveAt(vec2 p) {
  vec3 o = vec3(0.0);
  for (int i = 0; i < ${WAVES}; i++) {
    vec2 d = p - uWave[i].xy;
    float l = length(d) + 0.001;
    float k = max(0.0, 1.0 - abs(l - uWave[i].z) / 3.6);
    k *= k * uWave[i].w * smoothstep(1.2, 4.5, l) * (0.15 + 0.85 * smoothstep(0.1, 0.75, dot(d / l, uFwd)));
    o += vec3(d.x / l, 1.0, d.y / l) * k;
  }
  return o;
}
const vec3 GOLD = vec3(1.0, 0.66, 0.16);
`;
// instanced plants: a shader patch that may move `transformed` (local) and `lean` (metres, world x/z)
const PLANT_END = /* glsl */ `
  vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
  mvPosition.xz += lean;
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;`;
const WARM = new THREE.Color('#ffc896');

const UP = new THREE.Vector3(0, 1, 0);
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

// ground height in metres at (x, z); the player stands at the origin, looking down -z
export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const ax = Math.abs(x);
  let h = (fbm2(x * 0.02 + 3.1, z * 0.02 - 7.7, 4) - 0.5) * lerp(1.8, 6, smoothstep(14, 70, ax));
  h -= smoothstep(6, 55, r) * 3.2; // the rise you stand on
  h += smoothstep(34, 120, ax) * (8 + fbm2(x * 0.011, z * 0.011, 3) * 26); // forested flanks, well to the sides
  h += smoothstep(14, 80, z) * (10 + fbm2(x * 0.012 + 5, z * 0.012, 3) * 16); // the hill behind
  const fwd = smoothstep(-8, -60, z);
  const vw = 26 + -Math.min(0, z) * 0.5;
  h -= fwd * Math.exp(-(x * x) / (vw * vw)) * 8.5; // the valley ahead, down to the lake
  h += smoothstep(165, 240, r) * 30; // the rim, rising toward the first ridge
  // a level clearing and a level lane
  const flat = Math.max(1 - smoothstep(4.5, 10, r), (1 - smoothstep(2.2, 6, ax)) * (1 - smoothstep(-15, -24, z)) * (z < 2 ? 1 : 0));
  return lerp(h, 0, flat);
}

function forestAt(x, z) {
  const r = Math.hypot(x, z);
  if (r < 12 || r > 232) return 0;
  const h = heightAt(x, z);
  if (h < LAKE_Y + 1.0) return 0;
  let d = smoothstep(16, 48, Math.abs(x)) * 0.95 + smoothstep(12, 40, z) * 0.9;
  d *= 0.45 + 1.0 * fbm2(x * 0.028 + 11, z * 0.028 - 4, 3);
  if (z < -16 && Math.abs(x) < 26 + -z * 0.3) d *= 0.1; // keep the valley and the lake open
  if (Math.abs(x) < 6 && z < 0 && z > -40) d = 0;
  return clamp(d, 0, 1);
}

export class World {
  constructor(renderer, scene, quality = 'high') {
    this.scene = scene;
    this.q = quality;
    this.u = {
      uTime: { value: 0 }, uSway: { value: new THREE.Vector2() }, uDip: { value: 0 }, uBloom: { value: 0 }, uOpen: { value: 0.14 },
      uFwd: { value: new THREE.Vector2(0, -1) }, uRise: { value: 0 }, uFlap: { value: 0 },
      uWave: { value: Array.from({ length: WAVES }, () => new THREE.Vector4(0, 0, 999, 0)) },
      uRing: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 99, 0)) }, // on the lake: x, z, age, strength
    };
    this.waves = Array.from({ length: WAVES }, () => ({ age: 9, amp: 0, speed: 1 }));
    this.nextRing = 0;
    const hi = quality !== 'low';
    this.skyRT = bakeSky(renderer, SUN, hi ? 4096 : 2048);
    this.sky = skyDome(this.skyRT.texture, SUN);
    scene.add(this.sky);
    scene.fog = new THREE.Fog(HAZE, 45, 900);
    scene.background = HAZE.clone();
    const hemi = new THREE.HemisphereLight('#d6e8ff', '#6d7a3e', 1.3);
    const sun = new THREE.DirectionalLight('#ffe4bd', 2.6);
    sun.position.copy(SUN).multiplyScalar(100);
    scene.add(hemi, sun);
    this.hemi = hemi;
    this.sun = sun;
    this.R = rng(20261109);
    this.addTerrain();
    this.addMountains();
    this.addLake();
    this.addTrees(hi ? 1 : 0.55);
    this.addGrass(hi ? 10000 : 6000);
    this.addFlowers(hi ? 2300 : 1200);
    this.R = rng(41);
    this.addRocks();
    this.addDeck();
    this.addBirds();
    this.addPollen(hi ? 300 : 180);
    this.addPetals(hi ? 420 : 220);
    this.addButterflies(hi ? 18 : 10);
  }

  // make a built-in material grow with the meadow; `code` runs with vec3 transformed, vec2 lean, vec3 ip (root)
  plant(mat, code) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = MEADOW + sh.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        vec3 ip = instanceMatrix[3].xyz;
        vec2 lean = vec2(0.0);
        vec3 wv = waveAt(ip.xz);
        ${code}`).replace('#include <project_vertex>', PLANT_END);
    };
    return mat;
  }

  // ---- what your hits do to the valley ----
  // a wave of light and wind over the grass, starting at (x, z)
  wave(x, z, amp = 1, speed = 21) {
    let k = 0;
    for (let i = 1; i < WAVES; i++) if (this.waves[i].age * this.waves[i].speed > this.waves[k].age * this.waves[k].speed) k = i;
    const w = this.waves[k];
    w.age = 0; w.amp = amp; w.speed = speed;
    this.u.uWave.value[k].set(x, z, 0, 0);
  }
  // rings on the lake around (x, z)
  ring(x, z, amp = 1) {
    this.u.uRing.value[this.nextRing].set(x, z, 0, amp);
    this.nextRing = (this.nextRing + 1) % RINGS;
  }
  // a flock of white birds takes off from the lake and crosses the valley
  flock() { if (this.flockT > 13) this.flockT = 0; }

  addTerrain() {
    const radii = [0];
    let r = 0;
    while (r < 252) { r += Math.max(0.45, r * 0.052); radii.push(Math.min(r, 252)); }
    const SEG = 200;
    const pos = [0, heightAt(0, 0), 0];
    for (let i = 1; i < radii.length; i++) {
      for (let s = 0; s < SEG; s++) {
        const a = (s / SEG) * Math.PI * 2;
        const x = Math.sin(a) * radii[i], z = -Math.cos(a) * radii[i];
        pos.push(x, heightAt(x, z), z);
      }
    }
    const idx = [];
    for (let s = 0; s < SEG; s++) idx.push(0, 1 + ((s + 1) % SEG), 1 + s);
    for (let i = 1; i < radii.length - 1; i++) {
      const a0 = 1 + (i - 1) * SEG, a1 = 1 + i * SEG;
      for (let s = 0; s < SEG; s++) {
        const s1 = (s + 1) % SEG;
        idx.push(a0 + s, a0 + s1, a1 + s, a0 + s1, a1 + s1, a1 + s);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal;
    const col = new Float32Array(P.count * 3);
    const cA = new THREE.Color('#5f8f32'), cB = new THREE.Color('#9bb64c'), cF = new THREE.Color('#3b6229'), cS = new THREE.Color('#cdbf92'),
      cR = new THREE.Color('#8a8676'), cU = new THREE.Color('#3f5f55'), cY = new THREE.Color('#b9b55a');
    const c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      c.copy(cA).lerp(cB, fbm2(x * 0.05, z * 0.05, 3));
      c.lerp(cY, smoothstep(0.62, 0.8, noise2(x * 0.09 + 40, z * 0.09)) * 0.5);
      c.lerp(cF, forestAt(x, z) * 0.8);
      const slope = 1 - N.getY(i);
      c.lerp(cR, smoothstep(0.25, 0.5, slope) * 0.75);
      c.lerp(cS, 1 - smoothstep(LAKE_Y + 0.15, LAKE_Y + 0.9, y));
      if (y < LAKE_Y - 0.2) c.lerp(cU, 0.8);
      c.toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = MEADOW + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vColor += GOLD * waveAt(position.xz).y * 0.5 * step(${LAKE_Y.toFixed(1)}, position.y);`);
    };
    const m = new THREE.Mesh(g, mat);
    m.name = 'terrain';
    this.scene.add(m);
  }

  addMountains() {
    const layers = [
      { R: 262, hMin: 26, hMax: 62, freq: 2.2, seed: 1, valley: 0.62, base: '#2c5530', top: '#3f6d3a', snow: 9, haze: 0.1, segs: 400, rows: 14 },
      { R: 440, hMin: 48, hMax: 118, freq: 2.8, seed: 2, valley: 0.55, base: '#2f5548', top: '#4a6b5c', snow: 9, haze: 0.24, segs: 400, rows: 12 },
      { R: 780, hMin: 110, hMax: 250, freq: 3.4, seed: 3, valley: 0.25, base: '#3d5066', top: '#5a6b80', snow: 0.84, haze: 0.38, segs: 480, rows: 12 },
      { R: 1320, hMin: 230, hMax: 470, freq: 3.1, seed: 4, valley: 0.0, base: '#5c6d88', top: '#7f8ca3', snow: 0.74, haze: 0.52, segs: 480, rows: 10 },
    ];
    this.ridgeMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const c = new THREE.Color(), cb = new THREE.Color(), ct = new THREE.Color(), snow = new THREE.Color('#f4f6fa');
    for (const L of layers) {
      cb.set(L.base); ct.set(L.top);
      const H = (a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        let n = ridged2(ca * L.freq + L.seed * 13, sa * L.freq - L.seed * 7, 5);
        n = n * 0.8 + fbm2(ca * L.freq * 3 + L.seed, sa * L.freq * 3, 3) * 0.2;
        let h = L.hMin + (L.hMax - L.hMin) * n;
        const w = Math.atan2(Math.sin(a), Math.cos(a)); // 0 = straight ahead
        h *= 1 - L.valley * Math.exp(-((w / 0.42) ** 2));
        return h;
      };
      const pos = [], col = [], idx = [];
      const S = L.segs, Rn = L.rows;
      for (let s = 0; s <= S; s++) {
        const a = (s / S) * Math.PI * 2;
        const top = H(a);
        for (let k = 0; k <= Rn; k++) {
          const f = k / Rn;
          const gully = (noise2(a * 60 + L.seed, f * 5) - 0.5) * 0.12 * (1 - f);
          const y = lerp(-L.R * 0.09, top, Math.pow(f, 1.35)) * (1 + gully);
          const rr = L.R * (1 - 0.14 * (1 - f)) + (noise2(a * 30, f * 3 + L.seed) - 0.5) * L.R * 0.03;
          pos.push(Math.sin(a) * rr, y, -Math.cos(a) * rr);
        }
      }
      for (let s = 0; s < S; s++) for (let k = 0; k < Rn; k++) {
        const i = s * (Rn + 1) + k, j = (s + 1) * (Rn + 1) + k;
        idx.push(i, j, i + 1, i + 1, j, j + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const P = g.attributes.position, N = g.attributes.normal;
      const n3 = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i);
        const s = Math.floor(i / (Rn + 1)), k = i % (Rn + 1);
        const f = k / Rn;
        const a = (s / S) * Math.PI * 2;
        const top = H(a);
        n3.set(N.getX(i), N.getY(i), N.getZ(i));
        const light = 0.5 + 0.75 * Math.max(0, n3.dot(SUN));
        c.copy(cb).lerp(ct, f * 0.8 + (noise2(a * 80, y * 0.05) - 0.5) * 0.3);
        if (L.snow < 1) {
          const sl = L.snow * (L.hMax) + (noise2(a * 40, L.seed) - 0.5) * L.hMax * 0.25;
          c.lerp(snow, smoothstep(sl, sl + L.hMax * 0.08, y) * (0.55 + 0.45 * Math.max(0, n3.dot(SUN))));
        }
        c.multiplyScalar(light);
        c.lerp(WARM, Math.max(0, n3.dot(SUN)) * 0.16 * f); // warm light on the sunlit ridges
        const mist = (1 - f) * 0.4 * (L.haze + 0.2);
        c.lerp(HAZE, clamp(L.haze + mist, 0, 0.95));
        void top;
        c.toArray(col, i * 3);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, this.ridgeMat);
      m.renderOrder = -5;
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }

  addLake() {
    const g = new THREE.PlaneGeometry(300, 232, 1, 1);
    g.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tSky: { value: this.skyRT.texture }, uSun: { value: SUN }, uTime: this.u.uTime, uRing: this.u.uRing, uOpen: this.u.uOpen,
        uDeep: { value: new THREE.Color('#2c5a5e') }, uFog: { value: HAZE }, uFogNear: { value: 45 }, uFogFar: { value: 900 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tSky; uniform vec3 uSun, uDeep, uFog; uniform float uTime, uFogNear, uFogFar, uOpen;
        uniform vec4 uRing[${RINGS}];
        varying vec3 vW;
        ${SKY_UV}
        void main() {
          vec3 v = normalize(vW - cameraPosition);
          float dist = length(vW - cameraPosition);
          vec2 p = vW.xz; float t = uTime;
          vec2 g = vec2(sin(p.x * 0.31 + t * 0.9) + 0.5 * sin(p.x * 0.83 + p.y * 0.57 + t * 1.3) + 0.25 * sin(p.y * 1.7 - t * 1.1),
                        cos(p.y * 0.37 - t * 0.8) + 0.5 * cos(p.y * 1.07 + p.x * 0.49 + t * 1.2) + 0.25 * cos(p.x * 1.9 + t));
          float lit = 0.0;
          for (int i = 0; i < ${RINGS}; i++) {
            vec4 q = uRing[i];
            if (q.w < 0.01 || q.z > 2.6) continue;
            float l = length(p - q.xy), fade = q.w * (1.0 - q.z / 2.6);
            float r1 = 2.0 + q.z * 17.0, wd = 1.6 + q.z * 1.8;
            lit += fade * (max(0.0, 1.0 - abs(l - r1) / wd) + 0.6 * max(0.0, 1.0 - abs(l - r1 * 0.55) / wd) + 1.6 * max(0.0, 1.0 - l / 7.0) * max(0.0, 1.0 - q.z * 2.5));
          }
          vec3 n = normalize(vec3(g.x * 0.022, 1.0, g.y * 0.022));
          vec3 r = reflect(v, n); r.y = abs(r.y) + 0.002;
          vec3 sky = texture2D(tSky, skyUv(normalize(r))).rgb;
          float fres = 0.03 + 0.97 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
          vec3 col = mix(uDeep, sky * vec3(0.66, 0.8, 0.92), clamp(fres * 1.15 + 0.12, 0.0, 1.0));
          col += vec3(1.0, 0.95, 0.85) * pow(max(dot(r, uSun), 0.0), 600.0) * 5.0;
          col = mix(col, vec3(1.5, 0.86, 0.16), min(lit * 1.5, 1.0) * 0.9);
          col = mix(col, col * vec3(1.14, 1.02, 0.86), uOpen * 0.7);
          col = mix(col, uFog, smoothstep(uFogNear, uFogFar, dist));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(g, mat);
    m.position.set(0, LAKE_Y, -138);
    m.name = 'lake';
    this.scene.add(m);
  }

  // pick points on the ground where `density(x, z)` allows; denser near the player when `near`
  scatter(n, rMin, rMax, density, pow = 1.3) {
    const R = this.R, out = [];
    let tries = 0;
    while (out.length < n && tries < n * 40) {
      tries++;
      const r = rMin + (rMax - rMin) * Math.pow(R(), pow);
      const a = R() * Math.PI * 2;
      const x = Math.sin(a) * r, z = -Math.cos(a) * r;
      if (R() > density(x, z)) continue;
      out.push([x, heightAt(x, z), z]);
    }
    return out;
  }

  addTrees(k) {
    const R = this.R;
    // conifer: trunk + four cones, faceted
    const con = mergeGeos([
      colored(new THREE.CylinderGeometry(0.1, 0.16, 1.6, 5, 1, true).translate(0, 0.8, 0), '#5a3d28'),
      colored(new THREE.ConeGeometry(1.5, 2.6, 6).translate(0, 2.1, 0), '#2f5a32'),
      colored(new THREE.ConeGeometry(1.12, 2.3, 6).translate(0, 3.4, 0), '#366838'),
      colored(new THREE.ConeGeometry(0.7, 1.9, 6).translate(0, 4.6, 0), '#40763c'),
    ]);
    // broadleaf: trunk + clustered blobs
    const leaf = (r, x, y, z, c) => colored(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), c);
    const brd = mergeGeos([
      colored(new THREE.CylinderGeometry(0.14, 0.24, 2.6, 6).translate(0, 1.3, 0), '#634330'),
      leaf(1.6, 0, 3.4, 0, '#5d8f37'), leaf(1.2, 0.9, 3.0, 0.4, '#679a3c'), leaf(1.15, -0.8, 3.1, -0.3, '#548532'), leaf(1.0, 0.1, 4.3, 0.2, '#74a643'),
    ]);
    // trees dance from the root: the crown swings and puffs, the trunk's foot stays put
    const mat = this.plant(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), `
      float ts = length(instanceMatrix[1].xyz);
      float own = 0.7 + 0.3 * sin(ip.x * 1.7 + ip.z * 2.3);
      transformed.y *= 1.0 - 0.055 * uDip + 0.05 * uBloom;
      transformed.xz *= 1.0 + smoothstep(1.2, 2.4, position.y) * (0.05 * uDip - 0.02 * uBloom + 0.1 * wv.y);
      float yy = position.y * position.y * ts;
      float pink = step(vColor.g * 1.04, vColor.b); // blossom: lights up as the meadow opens
      vColor *= 1.0 + pink * (0.35 + 0.45 * uOpen + 0.2 * uBloom);
      lean = (uSway * 0.02 * own + vec2(sin(uTime * 0.9 + ip.x), cos(uTime * 0.7 + ip.z)) * 0.0022) * yy;`);
    const place = (geo, pts, sMin, sMax, tint) => {
      const im = new THREE.InstancedMesh(geo, mat, pts.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
      const c = new THREE.Color();
      pts.forEach((pt, i) => {
        const sc = lerp(sMin, sMax, R());
        e.set((R() - 0.5) * 0.08, R() * Math.PI * 2, (R() - 0.5) * 0.08);
        q.setFromEuler(e);
        s.set(sc * (0.85 + R() * 0.3), sc, sc * (0.85 + R() * 0.3));
        p.set(pt[0], pt[1] - 0.2, pt[2]);
        im.setMatrixAt(i, m4.compose(p, q, s));
        c.setHSL(tint[0] + (R() - 0.5) * tint[1], 0.9, 0.5 + (R() - 0.5) * 0.12);
        c.lerp(new THREE.Color(1, 1, 1), tint[2] ?? 0.55);
        im.setColorAt(i, c);
      });
      im.computeBoundingSphere();
      this.scene.add(im);
      return im;
    };
    const conPts = this.scatter(Math.round(1150 * k), 14, 236, (x, z) => forestAt(x, z) * (0.45 + 0.55 * smoothstep(20, 60, Math.abs(x) + Math.max(0, z))), 1.1);
    place(con, conPts, 1.0, 2.6, [0.3, 0.06]);
    const brdPts = this.scatter(Math.round(320 * k), 12, 150, (x, z) => forestAt(x, z) * (1 - smoothstep(40, 120, Math.hypot(x, z)) * 0.7), 1.6);
    // trees that frame the view near the clearing
    brdPts.push([-11, heightAt(-11, -12), -12], [12, heightAt(12, -8.5), -8.5], [-11, heightAt(-11, 4), 4], [10, heightAt(10, 7), 7], [-5.8, heightAt(-5.8, 9), 9]);
    place(brd, brdPts, 0.9, 1.7, [0.26, 0.05]);
    // a few flowering trees for colour, along the meadow's edge
    const bloom = mergeGeos([
      colored(new THREE.CylinderGeometry(0.13, 0.22, 2.4, 6).translate(0, 1.2, 0), '#5d3f30'),
      leaf(1.5, 0, 3.2, 0, '#f4b8cf'), leaf(1.1, 0.9, 2.8, 0.4, '#f7c9d8'), leaf(1.05, -0.8, 2.9, -0.3, '#eeaac4'), leaf(0.95, 0.1, 4.0, 0.2, '#fbd6e2'),
    ]);
    const bloomPts = this.scatter(Math.round(26 * k), 14, 70, (x, z) => (Math.abs(x) > 12 && z > -60 && z < 30 ? 0.6 : 0) * (heightAt(x, z) > LAKE_Y + 1 ? 1 : 0), 1.2);
    bloomPts.push([-14, heightAt(-14, -18), -18], [16, heightAt(16, -20), -20]);
    place(bloom, bloomPts, 0.85, 1.35, [0.95, 0.03, 0.88]);
    // bushes
    const bush = mergeGeos([leaf(0.6, 0, 0.35, 0, '#4f8030'), leaf(0.45, 0.45, 0.3, 0.1, '#5e9139'), leaf(0.42, -0.4, 0.28, -0.1, '#4a782d')]);
    const bushPts = this.scatter(Math.round(160 * k), 6, 60, (x, z) => (Math.abs(x) < 3 && z < 2 && z > -22 ? 0 : 0.25 + forestAt(x, z) * 0.6), 1.2);
    place(bush, bushPts, 0.7, 1.6, [0.27, 0.06]);
  }

  addGrass(n) {
    const w = 0.035;
    const v = [[-w, 0], [w, 0], [-0.7 * w, 0.42], [0.7 * w, 0.42], [-0.32 * w, 0.76], [0.32 * w, 0.76], [0, 1]];
    const pos = [], col = [];
    const base = new THREE.Color('#2e521c'), tip = new THREE.Color('#a8c858'), c = new THREE.Color();
    for (const [x, y] of v) {
      pos.push(x, y, 0.18 * y * y);
      c.copy(base).lerp(tip, Math.pow(y, 0.8));
      col.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
    const mat = this.plant(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), `
      float hh = position.y * position.y, tall = length(instanceMatrix[1].xyz);
      float sw = sin(uTime * 1.5 + ip.x * 0.31 + ip.z * 0.23) * 0.6 + sin(uTime * 2.6 + ip.x * 1.3 - ip.z * 0.7) * 0.3;
      transformed.x += sw * hh * 0.2;
      transformed.z += sw * hh * 0.056;
      transformed.y *= 1.0 - 0.3 * uDip + 0.2 * uBloom;
      lean = (uSway * 0.5 + wv.xz * 0.8) * hh * tall;
      vColor *= mix(vec3(1.0), vec3(1.16, 1.05, 0.8), uOpen * position.y);
      vColor += GOLD * (wv.y * 1.05 + uBloom * 0.05) * position.y;`);
    const pts = this.scatter(n, 1.35, 34, (x, z) => (Math.abs(x) < 0.95 && z < 0.4 && z > -17.5 ? 0.04 : heightAt(x, z) < LAKE_Y + 0.5 ? 0 : 1), 1.7);
    const im = new THREE.InstancedMesh(g, mat, pts.length);
    const R = this.R, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const tint = new THREE.Color();
    pts.forEach((pt, i) => {
      const d = Math.hypot(pt[0], pt[2]);
      const hgt = lerp(0.16, 0.5, R()) * (0.75 + smoothstep(3, 25, d) * 0.6);
      q.setFromAxisAngle(up, R() * Math.PI * 2);
      s.set(1 + R() * 0.6, hgt, 1);
      p.set(pt[0], pt[1] - 0.02, pt[2]);
      im.setMatrixAt(i, m4.compose(p, q, s));
      tint.setRGB(0.85 + R() * 0.3, 0.9 + R() * 0.2, 0.75 + R() * 0.3);
      im.setColorAt(i, tint);
    });
    im.frustumCulled = false;
    this.scene.add(im);
  }

  addFlowers(n) {
    // five petals around a gold heart, each a flat kite; the shader folds them up into a bud or spreads them.
    // position: x, z = direction of the petal times its length; y is made in the shader
    const pos = [], col = [];
    const r = 0.036, heart = new THREE.Color('#ffd45a');
    for (let k = 0; k < 5; k++) {
      const a0 = (k / 5) * Math.PI * 2;
      const P = [[0, 0], [a0 - 0.5, r * 0.62], [a0, r], [0, 0], [a0, r], [a0 + 0.5, r * 0.62]];
      for (const [a, l] of P) {
        pos.push(Math.sin(a) * l, 0, Math.cos(a) * l);
        if (l) col.push(1, 1, 1); else col.push(heart.r, heart.g, heart.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const pts = this.scatter(n, 1.6, 52, (x, z) => (Math.abs(x) < 1.1 && z < 0.4 && z > -17.5 ? 0 : heightAt(x, z) < LAKE_Y + 0.6 ? 0 : (z > 6 ? 0.35 : 1) * (0.12 + smoothstep(0.34, 0.66, noise2(x * 0.12 + 5, z * 0.12)))), 1.35);
    const own = new Float32Array(pts.length * 2); // when it opens (0 first … 1 last), and its height above the ground
    g.setAttribute('own', new THREE.InstancedBufferAttribute(own, 2));
    const mat = this.plant(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), `
      float rho = length(position.xz);
      float opened = smoothstep(own.x, own.x + 0.16, uOpen * 1.16);
      float o = min(1.25, opened + uBloom * 0.3 * opened + wv.y * 0.7);
      float ang = mix(1.3, 0.34, min(o, 1.0));
      float size = mix(0.7, mix(1.5, 2.7, smoothstep(2.0, 14.0, length(ip.xz))), opened) * (1.0 + 0.22 * uBloom * opened + 0.45 * wv.y);
      transformed.xz = position.xz * (cos(ang) * size);
      transformed.y = rho * sin(ang) * size + own.y * (0.2 * uBloom - 0.3 * uDip) + wv.y * 0.05;
      lean = (uSway * 0.4 + wv.xz * 0.6) * own.y;
      vColor += GOLD * (uBloom * 0.16 * opened + wv.y * 0.5);`);
    mat.onBeforeCompile = ((f) => (sh) => { f(sh); sh.vertexShader = 'attribute vec2 own;\n' + sh.vertexShader; })(mat.onBeforeCompile);
    const im = new THREE.InstancedMesh(g, mat, pts.length);
    const palette = ['#ffffff', '#fff2a8', '#ffd84a', '#c9a0ff', '#ff9fc6', '#8fd0ff', '#ffffff'].map((h) => new THREE.Color(h));
    const R = this.R, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    pts.forEach((pt, i) => {
      // the faces lean toward the clearing, so you look into them
      const yaw = Math.atan2(-pt[0], -pt[2]);
      e.set(0.75 + (R() - 0.5) * 0.7, yaw + (R() - 0.5) * 0.9, 0, 'YXZ');
      q.setFromEuler(e);
      const sc = 0.75 + R() * 0.7, h = 0.2 + R() * 0.24;
      s.set(sc, sc, sc);
      p.set(pt[0], pt[1] + h, pt[2]);
      im.setMatrixAt(i, m4.compose(p, q, s));
      im.setColorAt(i, palette[Math.floor(clamp(noise2(pt[0] * 0.09, pt[2] * 0.09) + (R() - 0.5) * 0.3, 0, 0.999) * palette.length)]);
      own[i * 2] = clamp(0.14 + Math.hypot(pt[0], pt[2]) * 0.011 + R() * 0.4, 0, 0.98); // spreading out from you
      own[i * 2 + 1] = h;
    });
    im.frustumCulled = false;
    this.scene.add(im);
  }

  addRocks() {
    const R = this.R;
    const g = colored(new THREE.DodecahedronGeometry(1, 0), '#b4b09c');
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const pts = [];
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.2; if (Math.abs(Math.sin(a)) < 0.3 && Math.cos(a) > 0) continue; pts.push([Math.sin(a) * 1.75, 0, -Math.cos(a) * 1.75, 0.09 + R() * 0.07]); }
    for (const p of this.scatter(60, 8, 120, (x, z) => (z < 1 && z > -46 && Math.abs(x) < 9 - z * 0.45 ? 0 : 0.5 + (heightAt(x, z) < LAKE_Y + 1.5 ? 0.5 : 0)), 1.2)) pts.push([...p, 0.3 + R() * 1.2]);
    const im = new THREE.InstancedMesh(g, mat, pts.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
    pts.forEach((pt, i) => {
      e.set(R() * 3, R() * 3, R() * 3);
      q.setFromEuler(e);
      s.set(pt[3] * (1 + R() * 0.5), pt[3] * (0.55 + R() * 0.3), pt[3] * (1 + R() * 0.5));
      p.set(pt[0], pt[1] + pt[3] * 0.15, pt[2]);
      im.setMatrixAt(i, m4.compose(p, q, s));
      c.setHSL(0.12 + R() * 0.16, 0.18 + R() * 0.12, 0.8 + R() * 0.15);
      im.setColorAt(i, c);
    });
    this.scene.add(im);
  }

  addDeck() {
    const { canvas, ctx, tex } = canvasTexture(512, 512);
    ctx.fillStyle = '#9c7449';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      const y = i * 64;
      ctx.fillStyle = `hsl(30, ${30 + (i % 3) * 6}%, ${38 + ((i * 37) % 9)}%)`;
      ctx.fillRect(0, y + 2, 512, 60);
      ctx.strokeStyle = 'rgba(60,35,15,0.35)';
      for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.moveTo(0, y + 10 + k * 7 + Math.sin(i + k) * 2); ctx.bezierCurveTo(170, y + 6 + k * 7, 340, y + 14 + k * 7, 512, y + 9 + k * 7); ctx.stroke(); }
      ctx.fillStyle = 'rgba(40,25,10,0.6)';
      ctx.fillRect(0, y, 512, 3);
    }
    void canvas;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.3, 0.06, 48), [
      new THREE.MeshLambertMaterial({ color: '#6b4a2c' }),
      new THREE.MeshLambertMaterial({ map: tex }),
      new THREE.MeshLambertMaterial({ color: '#6b4a2c' }),
    ]);
    top.position.y = -0.028;
    this.scene.add(top);
  }

  addBirds() {
    const pos = [0, 0, -0.12, -0.05, 0, 0.1, 0.05, 0, 0.1, 0, 0, -0.06, -0.55, 0.0, 0.05, 0, 0, 0.12, 0, 0, -0.06, 0, 0, 0.12, 0.55, 0.0, 0.05];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const U = this.u;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uFlap = U.uFlap;
      sh.vertexShader = 'uniform float uFlap;\n' + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */ `
        vec3 transformed = vec3(position);
        transformed.y += abs(position.x) * cos(uFlap - float(gl_InstanceID % 9) * 0.22) * 0.65; // wings up on the ウラ
      `);
    };
    // 9 dark ones circling far away, and a white flock that waits on the lake (see flock())
    const N = 9, F = 17;
    this.birds = new THREE.InstancedMesh(g, mat, N + F);
    const dark = new THREE.Color('#2b3038'), white = new THREE.Color('#fbf7ec');
    this.birdData = Array.from({ length: N }, (_, i) => ({ r: 50 + (i % 3) * 25, h: 26 + (i % 4) * 7, cx: (i % 2 ? -30 : 25), cz: -90 - (i % 3) * 30, w: 0.05 + (i % 3) * 0.015, ph: i * 0.8, s: 3 + (i % 3) }));
    this.flockData = Array.from({ length: F }, (_, i) => { const k = Math.ceil(i / 2), sd = i % 2 ? 1 : -1; return { back: k * 2.6 + this.R() * 0.8, side: sd * k * 2.2 + this.R() * 0.8, up: this.R() * 1.6, late: k * 0.07 }; });
    this.flockT = 99;
    for (let i = 0; i < N + F; i++) this.birds.setColorAt(i, i < N ? dark : white);
    this.birds.frustumCulled = false;
    this.scene.add(this.birds);
  }

  updateBirds(t, dt) {
    this.birdData.forEach((b, i) => {
      const a = t * b.w + b.ph;
      _p.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(t * 0.3 + i) * 2, b.cz + Math.sin(a) * b.r * 0.6);
      _q.setFromAxisAngle(UP, -a + Math.PI);
      this.birds.setMatrixAt(i, _m4.compose(_p, _q, _s.setScalar(b.s)));
    });
    this.flockT += dt;
    const n0 = this.birdData.length;
    for (let i = 0; i < this.flockData.length; i++) {
      const b = this.flockData[i], f = (this.flockT - b.late) / 12; // 0..1 along the way
      if (f <= 0 || f >= 1) { this.birds.setMatrixAt(n0 + i, _m4.makeScale(0, 0, 0)); continue; }
      const climb = smoothstep(0, 0.45, f);
      const x = -30 + f * 96, z = -54 - Math.sin(f * 2.4) * 14;
      _p.set(x - b.back, LAKE_Y + 0.6 + climb * (19 + b.up) + Math.sin(this.flockT * 1.3 + i) * 0.3, z + b.side);
      _q.setFromAxisAngle(UP, -Math.PI / 2 + Math.cos(f * 2.4) * 0.35);
      this.birds.setMatrixAt(n0 + i, _m4.compose(_p, _q, _s.setScalar(3.4 * smoothstep(0, 0.05, f) * (1 - smoothstep(0.92, 1, f)))));
    }
    this.birds.instanceMatrix.needsUpdate = true;
  }

  addPollen(n) {
    const R = this.R;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let x = (R() - 0.5) * 26, z = -16 + R() * 24;
      if (Math.abs(x) < 2.2 && z > -4 && z < 2) x += Math.sign(x || 1) * 2.2; // not in your face
      pos[i * 3] = x; pos[i * 3 + 1] = R() * 5; pos[i * 3 + 2] = z;
      seed[i] = R() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    // motes of light: they climb faster the more the meadow swings, and glow up together on the ウラ
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: this.u.uTime, uBloom: this.u.uBloom, uOpen: this.u.uOpen, uRise: this.u.uRise, uScale: { value: 600 } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uTime, uBloom, uOpen, uRise, uScale; varying float vA; varying vec3 vC;
        void main() {
          vec3 p = position + vec3(sin(uTime * 0.21 + seed) * 0.9, 0.0, cos(uTime * 0.17 + seed) * 0.9);
          float up = mod(position.y + uRise * (0.6 + fract(seed) * 0.8), 5.0);
          p.y = 0.15 + up + uBloom * 0.12;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.55 + 0.45 * sin(uTime * 2.0 + seed * 3.0);
          vA = (tw * 0.5 + uBloom * 0.9) * smoothstep(0.0, 0.5, up) * (1.0 - smoothstep(3.6, 5.0, up));
          vC = mix(vec3(1.0, 0.95, 0.75), vec3(1.0, 0.76, 0.3), uOpen);
          gl_PointSize = uScale * 0.5 * projectionMatrix[1][1] * (0.024 + 0.03 * uOpen * fract(seed * 7.0) + 0.02 * uBloom) / -mv.z;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying vec3 vC;
        void main() { vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d)); gl_FragColor = vec4(vC * a * a * vA * 1.3, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.pollen = new THREE.Points(g, mat);
    this.pollen.frustumCulled = false;
    this.scene.add(this.pollen);
  }

  // blossom drifting on the wind: a few at first, a flurry in the chorus; every ウラ tosses it up a little
  addPetals(n) {
    const R = this.R;
    const g = new THREE.InstancedBufferGeometry();
    petalShape(g);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = R();
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
    g.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: this.u.uTime, uBloom: this.u.uBloom, uOpen: this.u.uOpen, uDip: this.u.uDip },
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec4 seed; uniform float uTime, uBloom, uOpen, uDip; varying vec3 vC;
        void main() {
          float fall = 7.0 * fract(seed.y - uTime * (0.045 + 0.035 * seed.x));
          vec3 p = vec3(fract(seed.x * 3.7 + uTime * 0.012 + seed.w) * 34.0 - 17.0, fall, 3.0 - seed.z * 34.0);
          p.x += sin(uTime * 0.8 + seed.x * 40.0) * 0.7; p.z += cos(uTime * 0.6 + seed.y * 30.0) * 0.5;
          p.y += uBloom * (0.16 + 0.22 * seed.x) - 0.06 * uDip;
          float clear = smoothstep(1.6, 3.2, max(abs(p.x), -p.z - 1.5)); // never in your face
          float size = step(seed.w, 0.06 + uOpen * uOpen * 0.95) * smoothstep(7.0, 6.0, fall) * smoothstep(0.0, 0.3, fall) * clear;
          float a = uTime * (1.2 + seed.x * 2.0) + seed.z * 20.0, b = seed.y * 6.28 + sin(uTime * 1.1 + seed.x * 9.0);
          vec3 e1 = vec3(cos(b), 0.0, sin(b)), e2 = vec3(-sin(b) * sin(a), cos(a), cos(b) * sin(a));
          vec3 q = p + (e1 * position.x + e2 * position.y + cross(e1, e2) * position.z) * size * (0.036 + 0.036 * seed.z);
          vC = mix(vec3(1.0, 0.62, 0.76), vec3(1.0, 0.93, 0.95), seed.x) * (0.82 + 0.25 * abs(e2.y));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC;
        void main() { gl_FragColor = vec4(vC, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }

  // butterflies drifting over the meadow (two flapping wings each, one draw call)
  addButterflies(n) {
    const pos = [];
    for (const sx of [-1, 1]) pos.push(0, 0, 0, sx * 0.05, 0.004, -0.03, sx * 0.045, 0.004, 0.03, 0, 0, 0, sx * 0.045, 0.004, 0.03, sx * 0.02, 0.002, 0.05);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const U = this.u;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        float fl = sin(uTime * 22.0 + float(gl_InstanceID) * 2.3);
        transformed.y += abs(position.x) * fl * 1.4;
        transformed.x *= 0.55 + 0.45 * abs(cos(uTime * 22.0 + float(gl_InstanceID) * 2.3));
      `);
    };
    this.flies = new THREE.InstancedMesh(g, mat, n);
    const R = this.R;
    const cols = ['#ffd84a', '#ffffff', '#ff9f43', '#9fd3ff', '#ffb3d9'].map((h) => new THREE.Color(h));
    this.flyData = Array.from({ length: n }, (_, i) => {
      const a = R() * Math.PI * 2, r = 3 + R() * 12;
      this.flies.setColorAt(i, cols[i % cols.length]);
      return { x: Math.sin(a) * r, z: -Math.cos(a) * r * 0.8 - 2, ph: R() * 10, sp: 0.25 + R() * 0.3, rad: 1 + R() * 2.5, h: 0.4 + R() * 0.8 };
    });
    this.flies.frustumCulled = false;
    this.scene.add(this.flies);
  }

  updateButterflies(t) {
    if (!this.flies) return;
    _s.setScalar(1.4);
    this.flyData.forEach((b, i) => {
      const a = t * b.sp + b.ph;
      let x = b.x + Math.cos(a) * b.rad, z = b.z + Math.sin(a * 1.3) * b.rad;
      if (Math.abs(x) < 1.6 && z < 0.5 && z > -14) x = Math.sign(x || 1) * (1.6 + Math.abs(x)); // stay off the lane
      _p.set(x, heightAt(x, z) + b.h + Math.sin(t * 2.1 + b.ph) * 0.15 + this.u.uBloom.value * 0.12, z);
      _q.setFromAxisAngle(UP, -a * 1.3 + Math.PI / 2);
      this.flies.setMatrixAt(i, _m4.compose(_p, _q, _s));
    });
    this.flies.instanceMatrix.needsUpdate = true;
  }

  // per frame: G = js/groove.js, fwd = where the player faces (unit x, z), the head position
  update(t, dt, G, fwd, headPos, viewportH = 1000) {
    const u = this.u;
    u.uTime.value = t;
    u.uDip.value = G.dip;
    u.uBloom.value = G.bloom;
    u.uOpen.value = G.open;
    u.uFwd.value.copy(fwd);
    u.uSway.value.set(-fwd.y * G.sway, fwd.x * G.sway); // sideways as you see it
    u.uRise.value += dt * (0.05 + 0.55 * G.open * G.open);
    u.uFlap.value = G.beat * Math.PI * 2 + Math.PI;
    for (let i = 0; i < WAVES; i++) {
      const w = this.waves[i], q = u.uWave.value[i];
      w.age += dt;
      q.z = w.age * w.speed;
      q.w = w.amp * (1 - smoothstep(24, 58, q.z));
    }
    for (const q of u.uRing.value) q.z += dt;
    this.sun.intensity = 2.45 + 0.75 * G.open;
    this.hemi.intensity = 1.25 + 0.15 * G.open;
    this.sky.material.uniforms.uWarm.value = G.open;
    const warm = G.open * G.open; // the chorus turns the whole valley golden
    this.ridgeMat.color.setRGB(1 + 0.2 * warm, 1 + 0.03 * warm, 1 - 0.14 * warm);
    this.scene.fog.color.copy(HAZE).lerp(WARM, 0.45 * warm);
    this.sky.position.copy(headPos);
    this.pollen.material.uniforms.uScale.value = viewportH;
    this.updateBirds(t, dt);
    this.updateButterflies(t);
  }
}
