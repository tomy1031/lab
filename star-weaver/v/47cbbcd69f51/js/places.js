// places.js — what makes each stage a place of its own, beyond its colours: the sun coming up over a sea of
// clouds, a whale of stars leaping from the lake, the river of meteors across the sky, stars that fall on the
// beat and stay where they land, the ring of aurora, and at the end the constellation of someone stretching.
// Everything stays far away and drawn in a few instanced calls; nothing here ever moves the ground.
import * as THREE from 'three';
import { clamp, lerp, makeRng, smoothstep, TAU } from './util.js';

const CS = '\n#include <colorspace_fragment>\n';
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

// a drawing made of stars: points [x, y, z?, size?] and the lines between them, in a 1-wide box facing the player
function starFigure(points, edges, scale, line) {
  const g = new THREE.BufferGeometry(), pos = [], uv = [], ord = [], idx = [];
  const quad = (c, k) => { const n = pos.length / 3; for (const [p, u, v] of c) { pos.push(...p); uv.push(u, v); ord.push(k); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const P = points.map(([x, y, z = 0, s = 1]) => ({ p: [x * scale, y * scale, z * scale], s }));
  edges.forEach(([i, j], e) => {
    const [x0, y0, z0] = P[i].p, [x1, y1, z1] = P[j].p, l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * line, ny = (x1 - x0) / l * line, k = e / edges.length;
    quad([[[x0 + nx, y0 + ny, z0], 0, 2], [[x0 - nx, y0 - ny, z0], 0, 3], [[x1 - nx, y1 - ny, z1], 1, 3], [[x1 + nx, y1 + ny, z1], 1, 2]], k);
  });
  P.forEach(({ p: [x, y, z], s }, i) => { const r = line * 9 * s; quad([[[x - r, y - r, z], 0, 0], [[x + r, y - r, z], 1, 0], [[x + r, y + r, z], 1, 1], [[x - r, y + r, z], 0, 1]], i / P.length); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aOrd', new THREE.Float32BufferAttribute(ord, 1));
  g.setIndex(idx);
  return g;
}
const figureMaterial = (uniforms) => new THREE.ShaderMaterial({
  uniforms, ...add, depthTest: false,
  vertexShader: `attribute float aOrd; uniform float time, wag, len, mirror; varying vec2 vUv; varying float vO; varying float vY;
    void main(){ vUv = uv; vO = aOrd; vec3 p = position;
      float t = clamp(0.35 - p.x / len, 0.0, 1.0);           // the tail swings, the head stays
      p.y += sin(time * 3.2 - t * 2.5) * wag * t * t; p.z += cos(time * 3.2 - t * 2.5) * wag * 0.4 * t;
      vec4 w = modelMatrix * vec4(p, 1.0); vY = w.y * mirror; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 col; uniform float on, drawn, water; varying vec2 vUv; varying float vO; varying float vY;
    void main(){ float a; float k = smoothstep(vO, vO + 0.08, drawn * 1.08);
      if (vUv.y > 1.5) { float d = abs(vUv.y - 2.5) * 2.0; a = (1.0 - d * d) * 0.55; }
      else { vec2 q = vUv * 2.0 - 1.0; float d = dot(q, q); a = exp(-d * 16.0) * 1.5 + exp(-d * 4.0) * 0.3; }
      a *= k * on * mix(1.0, smoothstep(-0.1, 0.9, vY), water);
      gl_FragColor = vec4(mix(col, vec3(1.0), 0.45) * a, a);${CS}}`,
});

const WHALE = [[0.5, 0.0], [0.43, 0.075], [0.28, 0.125], [0.1, 0.14], [-0.05, 0.125], [-0.11, 0.165], [-0.16, 0.1], [-0.3, 0.045], [-0.43, 0.02], [-0.55, 0.1, -0.12, 1.3], [-0.49, 0.03], [-0.57, -0.03, 0.12, 1.3], [-0.3, -0.015], [-0.1, -0.075], [0.12, -0.11], [0.32, -0.1], [0.46, -0.05], [0.16, -0.1], [0.0, -0.26, 0.1, 1.2], [0.06, -0.09], [0.35, 0.02, 0, 1.6], [0.2, -0.045]];
const WHALE_LINES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 8], [8, 12], [12, 13], [13, 14], [14, 15], [15, 16], [16, 0], [17, 18], [18, 19], [16, 21], [21, 13]];
const PERSON = [[0, 0.44, 0, 1.5], [0, 0.31], [-0.12, 0.28], [0.12, 0.28], [-0.25, 0.42], [0.25, 0.42], [-0.28, 0.63, 0, 1.8], [0.28, 0.63, 0, 1.8], [-0.07, 0.0], [0.07, 0.0], [-0.1, -0.25], [0.12, -0.25], [-0.13, -0.5], [0.17, -0.5], [-0.17, 0.79], [0, 0.85, 0, 1.2], [0.17, 0.79]];
const PERSON_LINES = [[6, 4], [4, 2], [2, 1], [1, 0], [1, 3], [3, 5], [5, 7], [2, 8], [3, 9], [8, 9], [8, 10], [10, 12], [9, 11], [11, 13], [6, 14], [14, 15], [15, 16], [16, 7]];

export class Places {
  constructor(parent, pal, glow) {
    this.pal = pal; this.glow = glow; this.parent = parent;
    this.t = 0; this.now = 'lake';
    this.w = { dawn: 0, lake: 0, river: 0, meteor: 0, aurora: 0, cool: 0 };
    this.g = {};
    for (const k in this.w) { const g = this.g[k] = new THREE.Group(); g.visible = false; parent.add(g); }
    this._sun(); this._whale(); this._stream(); this._starfall(); this._corona(); this._stargaze();
  }
  go(name, seconds) { this.now = name; this.rate = seconds > 0 ? 1 / seconds : 1e9; if (name === 'meteor') this.resetFall(); }

  // ---------- FIRST LIGHT: the sun, a little higher with every bar ----------
  _sun() {
    this.sunU = { on: { value: 0 }, col: { value: new THREE.Color('#fff3d0') }, edge: { value: new THREE.Color('#ffab6b') } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShaderMaterial({
      uniforms: this.sunU, ...add,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float on; uniform vec3 col, edge; varying vec2 vUv;
        void main(){ float r = length(vUv); float disc = smoothstep(0.205, 0.195, r); float g = exp(-r * 5.5) * 0.9 + exp(-r * 2.2) * 0.22 * smoothstep(1.0, 0.6, r);
          vec3 c = mix(edge, col, disc) * (disc * 0.9 + g) * on; gl_FragColor = vec4(c, 1.0);${CS}}`,
    }));
    m.position.set(49, 0, -58); m.lookAt(0, 0, 0); m.renderOrder = -8;
    this.sun = m; this.g.dawn.add(m);
  }

  // ---------- STARLIT LAKE: a whale of stars ----------
  _whale() {
    const geo = starFigure(WHALE, WHALE_LINES, 23, 0.075), u = (mirror) => ({ time: { value: 0 }, wag: { value: 1.3 }, len: { value: 23 }, mirror: { value: mirror }, on: { value: 0 }, drawn: { value: 1 }, water: { value: 1 }, col: { value: this.pal.acc } });
    this.whale = [1, -1].map((s) => { const m = new THREE.Mesh(geo, figureMaterial(u(s))); m.frustumCulled = false; m.renderOrder = s < 0 ? -3 : 1; m.rotation.order = 'YZX'; this.g.lake.add(m); return m; });
    // spray where it leaves the water and where it comes back
    const N = 220, seed = new Float32Array(N * 3), rng = makeRng(21);
    for (let i = 0; i < N * 3; i++) seed[i] = rng();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    this.sprayU = { age: { value: 9 }, at: { value: new THREE.Vector3() }, col: { value: this.pal.acc }, px: { value: 1000 } };
    const p = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.sprayU, ...add,
      vertexShader: `uniform float age, px; uniform vec3 at; varying float vA;
        void main(){ float th = position.x * 6.2831, up = 5.0 + 9.0 * position.y, r = 0.6 + (1.2 + 2.4 * position.z) * age;
          vec3 p = at + vec3(cos(th) * r, up * age - 4.9 * age * age, sin(th) * r * 0.6);
          vA = step(0.0, p.y) * smoothstep(2.4, 0.3, age); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.24 * px / max(-mv.z, 1.0), 1.0, 20.0); }`,
      fragmentShader: `uniform vec3 col; varying float vA; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float a = exp(-dot(q, q) * 4.0) * vA; gl_FragColor = vec4(mix(col, vec3(1.0), 0.4) * a, a);${CS}}`,
    }));
    p.frustumCulled = false; this.spray = p; this.g.lake.add(p);
    this.leap = null;
  }
  // on a monitor the camera looks down from behind the player: keep the sights lower so they stay in the picture
  setFlat(on) { this.flat = on; this.person.position.y = on ? 24 : 35; this.person.scale.setScalar(on ? 0.62 : 1); }
  // one leap from left to right in `dur` seconds
  whaleLeap(dur = 6, z = -40, x0 = -21, x1 = 13) { this.leap = { t: 0, dur, z, x0, x1, out: false, back: false }; }
  _splash(x, z) { this.sprayU.at.value.set(x, 0, z); this.sprayU.age.value = 0; this.onRing && this.onRing(x, z); }

  // ---------- METEOR STREAM: a river of rocks and light across the sky ----------
  _stream() {
    const N = 230, rng = makeRng(5), a = new Float32Array(N * 4), b = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const big = Math.pow(rng(), 4);
      a.set([rng(), (rng() + rng() + rng()) / 1.5 - 1, rng.range(-1, 1), 0.16 + big * 1.15], i * 4);
      b.set([rng.range(0.75, 1.3), rng() * TAU, rng(), rng()], i * 4);
    }
    this.streamU = { flow: { value: 0 }, on: { value: 0 }, time: { value: 0 }, heat: { value: 0 }, hor: { value: this.pal.hor }, acc: { value: this.pal.acc } };
    // the course of the river: out from behind the left ridge, over the front, down behind the right one
    const COURSE = `attribute vec4 aA, aB; uniform float flow, on, time; varying float vEnd;
      vec3 course(float u, vec4 A){ float az = (u - 0.5) * 3.3; float el = 0.05 + 0.34 * sin(3.14159 * clamp(u * 1.02, 0.0, 1.0)) + A.y * 0.075 * (0.6 + u); float r = 50.0 + A.z * 7.0;
        return vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)) * r; }
      float where(){ return fract(aA.x + flow * aB.x); }`;
    const rock = new THREE.IcosahedronGeometry(1, 1), rp = rock.attributes.position, seen = new Map();
    for (let i = 0; i < rp.count; i++) { const k = [rp.getX(i), rp.getY(i), rp.getZ(i)].map((v) => v.toFixed(3)).join(); if (!seen.has(k)) seen.set(k, 0.72 + rng() * 0.5); const s = seen.get(k); rp.setXYZ(i, rp.getX(i) * s, rp.getY(i) * s, rp.getZ(i) * s); }
    rock.computeVertexNormals();
    const inst = (geo) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = N; return g; };
    const rocks = new THREE.Mesh(inst(rock), new THREE.ShaderMaterial({
      uniforms: this.streamU,
      vertexShader: `${COURSE} varying vec3 vN;
        void main(){ float u = where(); vEnd = smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.95, u); float s = aB.y + time * (0.3 + aB.z), c0 = cos(s), s0 = sin(s);
          mat3 R = mat3(c0, 0.0, -s0, 0.0, 1.0, 0.0, s0, 0.0, c0) * mat3(1.0, 0.0, 0.0, 0.0, cos(aB.y), sin(aB.y), 0.0, -sin(aB.y), cos(aB.y));
          vN = R * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(course(u, aA) + R * position * aA.w * vEnd * on, 1.0); }`,
      fragmentShader: `uniform vec3 hor, acc; uniform float heat; varying vec3 vN; varying float vEnd;
        void main(){ vec3 n = normalize(vN); float l = max(dot(n, normalize(vec3(-0.4, 0.75, 0.5))), 0.0); float front = max(n.x, 0.0);
          gl_FragColor = vec4(hor * (0.05 + 0.3 * l) + vec3(0.35, 0.3, 0.42) * l * 0.55 + acc * front * front * (0.5 + 0.8 * heat), 1.0);${CS}}`,
    }));
    const quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, 1, 0, 1, -1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const tails = new THREE.Mesh(inst(quad), new THREE.ShaderMaterial({
      uniforms: this.streamU, ...add,
      vertexShader: `${COURSE} varying vec2 vQ; varying float vK;
        void main(){ float u = where(); vEnd = smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.95, u); vQ = position.xy; vK = aB.w;
          vec3 h = course(u, aA), t = course(max(0.0, u - (0.02 + 0.055 * aB.z) * (0.7 + aA.w)), aA);
          vec3 side = normalize(cross(t - h, h)); vec3 p = mix(h, t, position.x) + side * position.y * (aA.w * 0.7 + 0.08) * (1.0 - 0.75 * position.x);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform vec3 hor, acc; uniform float on, heat; varying vec2 vQ; varying float vK; varying float vEnd;
        void main(){ float a = pow(1.0 - vQ.x, 1.8) * (1.0 - vQ.y * vQ.y) * vEnd * on * (0.4 + 0.75 * heat); vec3 c = mix(mix(acc, hor, vK * 0.7), vec3(1.0), 0.35 * (1.0 - vQ.x)); gl_FragColor = vec4(c * a, a);${CS}}`,
    }));
    for (const m of [rocks, tails]) { m.frustumCulled = false; this.g.river.add(m); }
    tails.renderOrder = -4;
    this.flowSpeed = 0.035;
    // a big one that crosses in front when the chorus opens
    const g = new THREE.Group(), body = new THREE.Mesh(rock, new THREE.ShaderMaterial({
      uniforms: this.streamU, vertexShader: 'varying vec3 vN; varying float vEnd; void main(){ vEnd = 1.0; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: rocks.material.fragmentShader }));
    body.scale.setScalar(1.5);
    const tail = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: { hor: { value: this.pal.hor }, acc: { value: this.pal.acc }, on: { value: 1 } }, ...add,
      vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 hor, acc; uniform float on; varying vec2 vQ; void main(){ float w = 1.0 - vQ.y * vQ.y; float a = (pow(1.0 - vQ.x, 2.2) * w * 0.8 + pow(1.0 - vQ.x, 5.0) * pow(w, 4.0)) * on; gl_FragColor = vec4(mix(mix(hor, acc, 1.0 - vQ.x), vec3(1.0), 0.5 * pow(1.0 - vQ.x, 4.0)) * a, a);${CS}}` }));
    tail.scale.set(-26, 1.9, 1);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: this.pal.acc, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(8);
    g.add(tail, body, halo); g.visible = false; this.g.river.add(g);
    this.giant = { g, body, tail, halo, t: 9, dur: 4 };
  }

  // ---------- STARFALL: stars come down on the beat, and the plain fills with light ----------
  _starfall() {
    const N = this.fallN = 96, rng = makeRng(17), site = new Float32Array(N * 4);
    // spread over the ground ahead and to the sides, never nearer than 6 m, the middle kept low so the stars you touch stay clear
    for (let i = 0, n = 0; i < N && n < 4000; n++) {
      const az = rng.range(-1.9, 1.9), r = 6.5 + 40 * Math.pow(rng(), 0.8), x = Math.sin(az) * r, z = -Math.cos(az) * r;
      let ok = true;
      for (let j = 0; j < i; j++) if (Math.hypot(site[j * 4] - x, site[j * 4 + 1] - z) < 0.9 + r * 0.045) { ok = false; break; }
      if (!ok) continue;
      const mid = smoothstep(0.1, 0.55, Math.abs(az));
      site.set([x, z, (0.35 + 0.75 * rng()) * lerp(0.55, 1, mid) * (0.7 + r * 0.03), rng()], i * 4); i++;
    }
    const at = this.fallAt = new THREE.InstancedBufferAttribute(new Float32Array(N).fill(1e6), 1); at.setUsage(THREE.DynamicDrawUsage);
    const sites = new THREE.InstancedBufferAttribute(site, 4);
    const inst = (geo) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('aS', sites); g.setAttribute('aT', at); g.instanceCount = N; return g; };
    this.fallU = { time: { value: 0 }, on: { value: 0 }, beat: { value: 0 }, acc: { value: this.pal.acc }, hor: { value: this.pal.hor } };
    const HEAD = 'attribute vec4 aS; attribute float aT; uniform float time, on, beat;';
    // a small cluster of crystals, one per star
    const cry = new THREE.BufferGeometry(), cp = [], cn = [];
    const v = (a) => new THREE.Vector3(...a);
    for (const [ox, oz, h, r, tx, tz] of [[0, 0, 1, 0.17, 0.04, 0], [0.2, 0.06, 0.62, 0.12, 0.2, 0.04], [-0.17, 0.09, 0.52, 0.11, -0.2, 0.08], [0.03, -0.17, 0.42, 0.1, 0.05, -0.16]]) for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * TAU, a1 = ((i + 1) / 5) * TAU, p = (a, y, k) => [ox + tx * y + Math.cos(a) * r * k, y * h, oz + tz * y + Math.sin(a) * r * k], top = [ox + tx, h, oz + tz];
      const tri = (A, B, C) => { const n = v(B).sub(v(A)).cross(v(C).sub(v(A))).normalize(); cp.push(...A, ...B, ...C); for (let q = 0; q < 3; q++) cn.push(n.x, n.y, n.z); };
      tri(p(a0, 0, 0.75), top, p(a1, 0, 0.75)); tri(p(a0, 0, 0.75), p(a0, 0.62, 1), p(a1, 0.62, 1)); tri(p(a0, 0.62, 1), top, p(a1, 0.62, 1));
    }
    cry.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cry.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3));
    const crystals = new THREE.Mesh(inst(cry), new THREE.ShaderMaterial({
      uniforms: this.fallU, side: THREE.DoubleSide,
      vertexShader: `${HEAD} varying vec3 vN; varying vec3 vV; varying float vY, vHot;
        void main(){ float a = time - aT, k = clamp(a / 0.45, 0.0, 1.0); float grow = a < 0.0 ? 0.0 : 1.0 - pow(1.0 - k, 3.0) + 0.18 * sin(k * 3.14159);
          float c0 = cos(aS.w * 6.2831), s0 = sin(aS.w * 6.2831); vec3 q = position * aS.z * 1.7 * grow * on; q = vec3(c0 * q.x + s0 * q.z, q.y, -s0 * q.x + c0 * q.z); vN = vec3(c0 * normal.x + s0 * normal.z, normal.y, -s0 * normal.x + c0 * normal.z);
          vY = position.y; vHot = exp(-max(a, 0.0) * 1.1) + 0.16 * beat * step(0.0, a); vec4 mv = modelViewMatrix * vec4(q.x + aS.x, q.y, q.z + aS.y, 1.0); vV = normalize(mat3(transpose(modelViewMatrix)) * -mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 acc, hor; varying vec3 vN; varying vec3 vV; varying float vY, vHot;
        void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); vec3 c = mix(hor * 0.5, acc, 0.25 + 0.75 * vY) * (0.2 + 0.75 * f * f + 0.35 * (1.0 - vY)) + (acc * 0.7 + vec3(0.5)) * vHot; gl_FragColor = vec4(c, 1.0);${CS}}`,
    }));
    const quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const streaks = new THREE.Mesh(inst(quad), new THREE.ShaderMaterial({
      uniforms: this.fallU, ...add,
      vertexShader: `${HEAD} varying vec2 vQ; varying float vF;
        void main(){ float a = time - aT; vQ = position.xy; float r = length(aS.xy); float H = 26.0 + r * 0.5; float head = max(0.0, -a) * H / 0.95; vF = step(-0.95, a) * smoothstep(0.35, 0.0, a) * on;
          float y = head + position.y * (5.0 + r * 0.16) * smoothstep(0.35, 0.0, a); vec2 side = normalize(vec2(aS.y, -aS.x)); float w = (0.05 + r * 0.004) * vF; vec3 p = vec3(aS.x + side.x * position.x * w + y * 0.16, y, aS.y + side.y * position.x * w);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform vec3 acc; varying vec2 vQ; varying float vF; void main(){ float a = pow(1.0 - vQ.y, 1.6) * (1.0 - vQ.x * vQ.x) * vF; gl_FragColor = vec4(mix(acc, vec3(1.0), 0.6 * (1.0 - vQ.y)) * a * 1.3, a);${CS}}`,
    }));
    // the light it throws on the ground: a ring that runs out, then a pool that stays
    const flat = new THREE.PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2);
    const pools = new THREE.Mesh(inst(flat), new THREE.ShaderMaterial({
      uniforms: this.fallU, ...add, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `${HEAD} varying vec2 vQ; varying float vA; void main(){ vQ = position.xz; vA = time - aT; float s = vA < 0.0 ? 0.0 : (2.2 + length(aS.xy) * 0.09) * (0.7 + aS.z) * on; gl_Position = projectionMatrix * modelViewMatrix * vec4(aS.x + position.x * s, 0.012, aS.y + position.z * s, 1.0); }`,
      fragmentShader: `uniform vec3 acc; uniform float beat; varying vec2 vQ; varying float vA; void main(){ float r = length(vQ), k = clamp(vA / 0.9, 0.0, 1.0); float ring = exp(-pow((r - k) * 9.0, 2.0)) * (1.0 - k) * 1.2; float pool = exp(-r * r * 5.0) * smoothstep(1.0, 0.7, r) * (0.30 + 0.12 * beat + 0.9 * exp(-vA * 2.0)); float a = (ring + pool) * smoothstep(1.0, 0.85, r); gl_FragColor = vec4(acc * a, a);${CS}}`,
    }));
    for (const m of [crystals, streaks, pools]) { m.frustumCulled = false; this.g.meteor.add(m); }
    pools.renderOrder = -6; streaks.renderOrder = -3;
    this.fallNext = 0;
  }
  resetFall() { this.fallAt.array.fill(1e6); this.fallAt.needsUpdate = true; this.fallNext = 0; }
  // n stars that touch the ground `lead` seconds from now
  starsFall(n, lead) {
    const A = this.fallAt.array, N = this.fallN;
    for (let i = 0; i < n; i++) A[(this.fallNext * 37 + 11) % N] = this.t + lead + i * 0.03, this.fallNext++;
    this.fallAt.needsUpdate = true;
  }

  // ---------- AURORA RUSH: curtains all the way round, up to the top of the sky ----------
  _corona() {
    this.corU = { time: { value: 0 }, on: { value: 0 }, amp: { value: 0.5 }, burst: { value: 9 }, c1: { value: this.pal.aur1 }, c2: { value: this.pal.aur2 }, c3: { value: this.pal.acc } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.corU, ...add,
      vertexShader: `attribute float aK; uniform float time; varying vec2 vUv; varying float vK;
        void main(){ vUv = uv; vK = aK; float a = uv.x * 6.2831; vec3 p = position; float f = sin(a * 5.0 + time * 0.16 + aK * 2.0) * 3.4 + sin(a * 11.0 - time * 0.23) * 1.3; float lean = 1.0 - 0.42 * uv.y;
          p.xz *= (1.0 + f / 48.0) * lean; p.y += sin(a * 3.0 + time * 0.2 + aK) * 1.6; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float time, on, amp, burst; uniform vec3 c1, c2, c3; varying vec2 vUv; varying float vK;
        void main(){ float a = vUv.x * 6.2831, y = vUv.y;
          float fold = 0.55 + 0.45 * sin(a * 5.0 + time * 0.16 + vK * 2.0 + 1.2), ray = 0.62 + 0.38 * sin(a * 64.0 + sin(a * 9.0 + time * 0.5) * 3.5), n = 0.5 + 0.5 * sin(a * 7.0 - time * 0.31 + vK * 2.4) ;
          float v = smoothstep(0.0, 0.07, y) * (exp(-y * 3.4) + 0.28 * exp(-pow((y - 0.55) * 4.0, 2.0))) * smoothstep(1.0, 0.8, y);
          float wave = exp(-pow((y - burst * 0.55) * 6.0, 2.0)) * smoothstep(2.4, 0.2, burst);
          vec3 c = mix(mix(c3, c1, smoothstep(0.0, 0.14, y)), c2, smoothstep(0.22, 0.75, y));
          float k = (v * n * fold * ray * amp * 0.72 + wave * ray * n * 0.42) * on; gl_FragColor = vec4(c * k, 1.0);${CS}}`,
    });
    const seg = 200, rows = 6, pos = [], uv = [], ks = [], idx = [];
    for (const [k, R, y0, H] of [[0, 47, 3.5, 42], [1, 57, 6, 50]]) {
      const base = pos.length / 3;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const th = (i / seg) * TAU; pos.push(Math.sin(th) * R, y0 + (H * j) / rows, -Math.cos(th) * R); uv.push(i / seg, j / rows); ks.push(k); }
      for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const q = base + j * (seg + 1) + i; idx.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(ks, 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -7; this.g.aurora.add(m);
  }

  // ---------- STARGAZE: someone up there is stretching too ----------
  _stargaze() {
    const u = { time: { value: 0 }, wag: { value: 0 }, len: { value: 1 }, mirror: { value: 1 }, on: { value: 0 }, drawn: { value: 0 }, water: { value: 0 }, col: { value: this.pal.acc } };
    const m = new THREE.Mesh(starFigure(PERSON, PERSON_LINES, 24, 0.085), figureMaterial(u));
    m.position.set(0, 35, -66); m.lookAt(0, 1.6, 0); m.frustumCulled = false; m.renderOrder = -6;
    this.person = m; this.g.cool.add(m);
    // the thousand small stars of the Milky Way (its glow is in the sky shader, on the same band)
    const N = 1500, rng = makeRng(29), pos = new Float32Array(N * 3), size = new Float32Array(N), n = new THREE.Vector3(0.75, -0.62, -0.23).normalize(), a = new THREE.Vector3(0, 0.35, -0.94).normalize(), b = new THREE.Vector3().crossVectors(n, a), v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const th = rng.range(-1.6, 1.6), off = (rng() + rng() + rng() - 1.5) * 0.24;
      v.copy(a).multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th)).addScaledVector(n, off).normalize().multiplyScalar(79);
      if (v.y < 6) v.y = -20;
      pos.set([v.x, v.y, v.z], i * 3); size[i] = 0.12 + 0.3 * Math.pow(rng(), 5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.milkU = { on: { value: 0 }, time: { value: 0 }, px: { value: 1000 }, col: { value: this.pal.acc } };
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.milkU, ...add,
      vertexShader: 'attribute float aSize; uniform float px, time; varying float vA; void main(){ vA = 0.65 + 0.35 * sin(time * (0.5 + aSize * 4.0) + position.x); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.6, aSize * px / 79.0); }',
      fragmentShader: `uniform vec3 col; uniform float on; varying float vA; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float a = exp(-dot(q, q) * 3.0) * vA * on * 0.8; gl_FragColor = vec4(mix(col, vec3(1.0), 0.6) * a, a);${CS}}`,
    }));
    pts.frustumCulled = false; pts.renderOrder = -9; this.g.cool.add(pts);
  }

  // section: the song has moved on to a new part (I V B C K O)
  section(type) {
    this.type = type;
    if (type !== 'C') return;
    if (this.now === 'lake') this.whaleLeap(6.4, -42, -25, 15);
    if (this.now === 'river') this.giant.t = -0.4;
    if (this.now === 'aurora') this.corU.burst.value = 0;
    if (this.now === 'meteor') this.starsFall(9, 0.02);
  }
  // once a beat (n = beat in the bar, bar = bar in the section, beatSec); the stars that fall now land on the next beats
  beat(n, bar, beatSec) {
    const c = this.type === 'C';
    if (this.now === 'meteor') {
      const lead = beatSec * Math.ceil(0.95 / beatSec);
      if (c) this.starsFall(n % 2 ? 2 : 3, lead); else if (this.type === 'B' ? n % 2 === 0 : n === 0) this.starsFall(this.type === 'B' ? 1 : 2, lead);
    }
    if (this.now === 'lake' && c && n === 0 && bar % 8 === 4) this.whaleLeap(6, -38, 26, -12);
    if (this.now === 'river' && c && n === 0 && bar % 8 === 4) this.giant.t = -0.2;
    if (this.now === 'aurora' && c && n === 0 && bar % 4 === 0) this.corU.burst.value = 0;
  }

  // progress 0..1 through the stage, energy 0..1 of the music, beat 1 → 0
  update(dt, { progress = 0, energy = 0.4, pulse = 0, fever = 0, px = 1000 }) {
    this.t += dt;
    for (const k in this.w) {
      const to = k === this.now ? 1 : 0;
      this.w[k] = to ? Math.min(1, this.w[k] + dt * this.rate) : Math.max(0, this.w[k] - dt * this.rate);
      this.g[k].visible = this.w[k] > 0.004;
    }
    const W = this.w, t = this.t;
    if (W.dawn > 0) { const k = clamp(progress, 0, 1); this.sun.position.y += (lerp(1, 17, k) - this.sun.position.y) * Math.min(1, dt * 0.8); this.sunU.on.value = W.dawn; }
    if (W.lake > 0) {
      this.sprayU.age.value += dt; this.sprayU.px.value = px;
      this.spray.visible = this.sprayU.age.value < 2.4;
      const l = this.leap;
      for (const m of this.whale) m.visible = !!l;
      if (l) {
        l.t += dt;
        const H = this.flat ? 23 : 32, u = l.t / l.dur, dir = Math.sign(l.x1 - l.x0), x = lerp(l.x0, l.x1, u), y = -10 + H * Math.sin(Math.PI * clamp(u, 0, 1)), slope = H * Math.PI * Math.cos(Math.PI * u) / Math.abs(l.x1 - l.x0);
        this.whale.forEach((m, i) => {
          const s = i ? -1 : 1;
          m.position.set(x, y * s, l.z); m.scale.set(dir, s, 1); m.rotation.set(0, 0, Math.atan(slope) * 0.6 * dir * s);
          const U = m.material.uniforms; U.time.value = t; U.on.value = W.lake * (i ? 0.4 : 1.15);
        });
        if (!l.out && y > -1.5) { l.out = true; this._splash(x + dir * 4, l.z); }
        if (!l.back && u > 0.5 && y < 4) { l.back = true; this._splash(x + dir * 6, l.z); }
        if (u >= 1) this.leap = null;
      }
    }
    if (W.river > 0) {
      const U = this.streamU;
      this.flowSpeed += ((0.024 + 0.034 * energy + 0.02 * fever) - this.flowSpeed) * Math.min(1, dt * 1.2);
      U.flow.value = (U.flow.value + this.flowSpeed * dt) % 1e4; U.on.value = W.river; U.time.value = t;
      U.heat.value += (clamp(energy + fever * 0.4, 0, 1.2) * (0.8 + 0.3 * pulse) - U.heat.value) * Math.min(1, dt * 6);
      const G = this.giant;
      G.t += dt;
      G.g.visible = G.t > 0 && G.t < G.dur;
      if (G.g.visible) {
        const u = G.t / G.dur, az = lerp(-1.5, 1.5, u), r = 27;
        G.g.position.set(Math.sin(az) * r, 11 + 6 * Math.sin(Math.PI * u), -Math.cos(az) * r);
        G.g.rotation.set(0, -az, Math.cos(Math.PI * u) * 0.35);
        G.body.rotation.set(t * 0.9, t * 0.6, 0);
        const f = smoothstep(0, 0.12, u) * smoothstep(1, 0.85, u) * W.river;
        G.tail.material.uniforms.on.value = f; G.halo.material.opacity = 0.6 * f;
      }
    }
    if (W.meteor > 0) { const U = this.fallU; U.time.value = t; U.on.value = W.meteor; U.beat.value = pulse; }
    if (W.aurora > 0) { const U = this.corU; U.time.value = t * (1 + 0.6 * energy); U.on.value = W.aurora; U.amp.value += (0.3 + 0.85 * energy + 0.35 * fever + 0.12 * pulse * energy - U.amp.value) * Math.min(1, dt * 4); U.burst.value = Math.min(9, U.burst.value + dt); }
    if (W.cool > 0) { this.milkU.on.value = W.cool; this.milkU.time.value = t; this.milkU.px.value = px; const U = this.person.material.uniforms; U.on.value = W.cool * (0.85 + 0.15 * Math.sin(t * 0.8)); U.drawn.value = clamp(progress * 2.2 - 0.05, 0, 1); }
  }
}
