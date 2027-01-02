// js/flightfx.js — the light you fly with and through: the wings on your arms, the star dust that streams past
// your ears, the river of stars, the comet's living tail, crystals that make way for you, sparks.
// Everything moves in vertex shaders from one or two numbers per frame (how far you have come, the time), so a
// whole river costs one draw call. Lengths are metres; "s" is the distance along the flight.
import * as THREE from 'three';
import { glowTexture, VIEW, POINT_PX, TAU } from './fx.js';

const UP = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const additive = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
const seeds = (n, k) => { const a = new Float32Array(n * k); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const dummyPositions = (g, n) => g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));

// ---------- the wings: feathers of light that hang on your real arms ----------
const PRIM = 7, SECO = 6, NF = PRIM + SECO, SEG = 8, ROW = SEG + 1;
const PROFILE = Array.from({ length: ROW }, (_, j) => { const u = j / SEG; return 0.02 + 0.088 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * u)), 0.6) * (1 - 0.35 * u); });
const _a = new THREE.Vector3(), _hang = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _dir = new THREE.Vector3(), _root = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Vector3();
export class Wings {
  // parent: the rig (hands and shoulders are given in its space)
  constructor(parent) {
    const nv = 2 * NF * ROW * 2;
    const uv = new Float32Array(nv * 2), id = new Float32Array(nv), ix = [];
    this.pos = new Float32Array(nv * 3);
    this.tint = new Float32Array(nv * 3).fill(1);
    let k = 0;
    for (let f = 0; f < 2 * NF; f++) for (let j = 0; j < ROW; j++) {
      for (const v of [-1, 1]) { uv[k * 2] = j / SEG; uv[k * 2 + 1] = v; id[k] = f % NF; k++; }
      if (j < SEG) { const o = (f * ROW + j) * 2; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('fid', new THREE.BufferAttribute(id, 1));
    g.setAttribute('tint', new THREE.BufferAttribute(this.tint, 3));
    g.setIndex(ix);
    this.u = { uA: { value: 0 }, uGlow: { value: 0 }, uT: { value: 0 } };
    // mostly added light, with a little body so that the wings also show against a bright evening sky
    this.mesh = new THREE.Mesh(g, additive({
      uniforms: this.u, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute float fid; attribute vec3 tint; varying vec2 vUv; varying float vF; varying vec3 vT; void main(){ vUv = uv; vF = fid; vT = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uA, uGlow, uT; varying vec2 vUv; varying float vF; varying vec3 vT;
        void main(){ float u = vUv.x, v = abs(vUv.y);
          float vane = 1.0 - smoothstep(0.5, 1.0, v);
          float barb = 0.74 + 0.26 * sin(u * 74.0 - v * 13.0 + vF * 5.0);
          float quill = exp(-v * v * 46.0) * (1.0 - u * 0.5);
          float run = pow(0.5 + 0.5 * sin(u * 4.6 - uT * 3.4 + vF * 0.9), 7.0); // light running out to the tips
          float a = vane * barb * (0.13 + 0.26 * u) + quill * (0.2 + 0.2 * u) + vane * run * (0.10 + 0.4 * uGlow);
          a *= smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.62, u);
          vec3 c = mix(vec3(1.0, 0.9, 0.72), vT, smoothstep(0.05, 0.75, u)) + quill * 0.25;
          gl_FragColor = vec4(c * (1.0 + uGlow * 0.7) * a * uA, a * uA * 0.55); }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
    parent.add(this.mesh);
    this.open = 0; this.t = 0; this.glow = 0;
    this.lag = [new THREE.Vector3(), new THREE.Vector3()];
    this.tips = [new THREE.Vector3(), new THREE.Vector3()];
    this.setColors([]);
  }
  // each light you carry gives its colour to some of the feathers
  setColors(list, base = '#bfe4ff') {
    const cs = (list.length ? list : [base]).map((c) => new THREE.Color(c));
    for (let f = 0; f < 2 * NF; f++) { const c = cs[(f % NF) % cs.length]; for (let k = f * ROW * 2; k < (f + 1) * ROW * 2; k++) { this.tint[k * 3] = c.r; this.tint[k * 3 + 1] = c.g; this.tint[k * 3 + 2] = c.b; } }
    this.mesh.geometry.attributes.tint.needsUpdate = true;
  }
  // p: { hands: [L, R], vels: [L, R], head, back (unit, where the air goes), side (unit, right), want 0..1, speed 0..1, glow }
  update(dt, p) {
    this.t += dt;
    this.open += (p.want - this.open) * Math.min(1, dt * (p.want > this.open ? 3.2 : 2));
    this.glow += (p.glow - this.glow) * Math.min(1, dt * 4);
    this.mesh.visible = this.open > 0.02;
    if (!this.mesh.visible) return;
    this.u.uA.value = Math.min(1, this.open * 1.3); this.u.uGlow.value = this.glow; this.u.uT.value = this.t;
    let o = 0;
    for (let s = 0; s < 2; s++) {
      const sg = s ? 1 : -1, H = p.hands[s], lag = this.lag[s];
      lag.lerp(_q.copy(p.vels[s]).multiplyScalar(-0.13).clampLength(0, 0.45), Math.min(1, dt * 7));
      // the shoulder, the arm, and the way the feathers hang (back and a little down)
      const sx = p.head.x + p.side.x * 0.17 * sg, sy = p.head.y - 0.24, sz = p.head.z + p.side.z * 0.17 * sg;
      _a.set(H.x - sx, H.y - sy, H.z - sz);
      const len = Math.max(0.12, _a.length());
      _a.divideScalar(len);
      _hang.copy(p.back).multiplyScalar(0.8).addScaledVector(UP, -0.8 * p.droop).normalize();
      _p.copy(_hang).addScaledVector(_a, -_hang.dot(_a));
      if (_p.lengthSq() < 1e-3) _p.copy(UP).multiplyScalar(-1); _p.normalize();
      _n.crossVectors(_a, _p);
      this.tips[s].copy(H).addScaledVector(_a, 0.9 * this.open);
      for (let i = 0; i < NF; i++) {
        let ang, L;
        if (i < PRIM) { const k = i / (PRIM - 1); ang = 0.02 + 1.12 * Math.pow(k, 0.85); L = 1.45 - 0.45 * k; _root.copy(H).addScaledVector(_a, 0.03 - 0.12 * k); } // from the hand: a fan
        else { const k = (i - PRIM) / (SECO - 1); ang = 1.24 + 0.2 * k; L = 0.92 - 0.36 * k; const f = 0.86 - 0.68 * k; _root.set(sx, sy, sz).addScaledVector(_a, len * f); } // along the arm
        L *= 0.25 + 0.75 * this.open;
        _dir.copy(_a).multiplyScalar(Math.cos(ang)).addScaledVector(_p, Math.sin(ang));
        _w.crossVectors(_dir, _n).normalize();
        const fl = 0.016 + 0.03 * p.speed;
        for (let j = 0; j < ROW; j++) {
          const u = j / SEG, u2 = u * u, sway = Math.sin(this.t * (5 + p.speed * 5) + i * 0.8 - u * 3.2) * fl * u;
          const x = _root.x + _dir.x * L * u + lag.x * u2 + p.back.x * u2 * 0.22 * p.speed + _n.x * sway;
          const y = _root.y + _dir.y * L * u + lag.y * u2 + p.back.y * u2 * 0.22 * p.speed + _n.y * sway + 0.05 * u2;
          const z = _root.z + _dir.z * L * u + lag.z * u2 + p.back.z * u2 * 0.22 * p.speed + _n.z * sway;
          const w = PROFILE[j] * (i < PRIM ? 1 : 0.9);
          this.pos[o++] = x - _w.x * w; this.pos[o++] = y - _w.y * w; this.pos[o++] = z - _w.z * w;
          this.pos[o++] = x + _w.x * w; this.pos[o++] = y + _w.y * w; this.pos[o++] = z + _w.z * w;
        }
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}

// ---------- star dust streaming past: thin threads of light in a box that wraps around you ----------
export class Streaks {
  constructor(parent, D, Rt, tint, n = 460) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds(n, 4), 4));
    g.instanceCount = n;
    this.u = { uC: { value: new THREE.Vector3() }, uGo: { value: new THREE.Vector3() }, uVel: { value: UP.clone() }, uLen: { value: 0.2 }, uA: { value: 0 }, uD: { value: D }, uRt: { value: Rt }, uTint: { value: new THREE.Color(tint) } };
    this.mesh = new THREE.Mesh(g, additive({
      uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 seed; uniform vec3 uC, uGo, uVel, uD, uRt, uTint; uniform float uLen; varying vec2 vP; varying vec3 vC; varying float vA;
        const vec3 BOX = vec3(22.0, 16.0, 58.0);
        void main(){
          vec3 q = (fract(seed.xyz - uGo / BOX) - vec3(0.5, 0.5, 0.36)) * BOX;
          vec3 c = uC + uRt * q.x + vec3(0.0, q.y, 0.0) + uD * q.z;
          float d = distance(c, cameraPosition), side = length(q.xy);
          vec3 w = normalize(cross(uVel, c - cameraPosition) + vec3(1e-4));
          vec3 p = c + uVel * (position.y - 0.5) * uLen * (0.7 + seed.w * 0.6) + w * position.x * (0.006 + 0.012 * seed.w);
          vP = vec2(position.x, position.y);
          float pick = fract(seed.w * 7.31);
          vC = pick < 0.4 ? vec3(0.72, 0.86, 1.0) : pick < 0.62 ? vec3(1.0, 0.9, 0.66) : uTint;
          vA = smoothstep(37.0, 14.0, d) * smoothstep(0.5, 1.5, side) * smoothstep(11.0, 6.0, side) * (0.35 + 0.65 * seed.w);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: 'uniform float uA; varying vec2 vP; varying vec3 vC; varying float vA; void main(){ float x = 1.0 - vP.x * vP.x; float y = smoothstep(0.0, 0.75, vP.y) * smoothstep(1.0, 0.9, vP.y); gl_FragColor = vec4(vC * 1.3, x * y * vA * uA); }',
    }));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
}

// ---------- the river of stars: its bends, shared by the shader and the grains you can catch ----------
export class River {
  // o: { start, D, Rt, height, from, to, colors: [Color], braid: null | [s0, length] }
  constructor(parent, o, n = 7000) {
    this.o = o;
    const ph = (this.ph = new THREE.Vector4(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU, Math.random() * TAU));
    const common = {
      uStart: { value: o.start.clone().addScaledVector(UP, o.height) }, uD: { value: o.D }, uRt: { value: o.Rt }, uPh: { value: ph },
      uEnds: { value: new THREE.Vector2(o.from, o.to) }, uBraid: { value: new THREE.Vector2(...(o.braid || [0, 0])) }, uCols: { value: [0, 1, 2, 3].map((i) => o.colors[i % o.colors.length]) },
      uS: { value: 0 }, uT: { value: 0 }, uA: { value: 1 }, uTex: { value: glowTexture() }, uH: VIEW.uH,
    };
    this.u = common;
    const BEND = `uniform vec3 uStart, uD, uRt; uniform vec4 uPh; uniform vec2 uEnds, uBraid; uniform vec3 uCols[4]; uniform float uS, uT, uA;
      vec2 bend(float s) { float e = smoothstep(uEnds.x, uEnds.x + 90.0, s) * smoothstep(uEnds.y + 10.0, uEnds.y - 90.0, s);
        return e * vec2(5.0 * sin(s * 0.0195 + uPh.x) + 1.2 * sin(s * 0.047 + uPh.y), 2.4 * sin(s * 0.0225 + uPh.z) + 0.7 * sin(s * 0.06 + uPh.w)); }
      vec2 braid(float j, float s) { if (uBraid.y < 1.0) return vec2(0.0); float k = 1.0 - smoothstep(uBraid.x, uBraid.x + uBraid.y, s); float a = j * 1.5708 + s / 34.0; return vec2(cos(a) * 9.0, sin(a) * 6.0) * k; }
      float ends(float s) { return smoothstep(uEnds.x - 12.0, uEnds.x + 26.0, s) * smoothstep(uEnds.y, uEnds.y - 46.0, s); }`;
    // the grains
    const g = new THREE.BufferGeometry();
    dummyPositions(g, n);
    const sd = seeds(n, 4), off = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const w = Math.random() < 0.7 ? 1 : 2.1; off[i * 2] = gauss() * 1.9 * w; off[i * 2 + 1] = gauss() * 0.5 * w; }
    g.setAttribute('seed', new THREE.BufferAttribute(sd, 4));
    g.setAttribute('off', new THREE.BufferAttribute(off, 2));
    const grains = new THREE.Points(g, additive({
      uniforms: common,
      vertexShader: `attribute vec4 seed; attribute vec2 off; ${POINT_PX} ${BEND} varying vec4 vC;
        const float W = 210.0;
        void main(){
          float run = uT * (2.2 + seed.y * 3.4);                       // the water runs ahead of you
          float lo = uS - 22.0, s = lo + mod(seed.x * W + run - lo, W);
          float j = floor(seed.z * 4.0), tw = s * 0.05 + seed.z * 6.28;
          vec2 c = bend(s) + braid(j, s), o = off * (uBraid.y > 0.0 ? 0.55 : 1.0);
          c += vec2(o.x * cos(tw * 0.35) - o.y * sin(tw * 0.35), o.y + o.x * sin(tw * 0.35) * 0.35 - 1.0);
          vec3 p = uStart + uD * s + uRt * c.x + vec3(0.0, c.y, 0.0);
          vec4 mv = viewMatrix * vec4(p, 1.0); float d = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
          float big = pow(seed.w, 14.0);
          float px = pointPx(0.05 + 0.09 * seed.w * seed.w + 0.24 * big, max(d, 0.5));
          float tk = 0.62 + 0.38 * sin(uT * (2.0 + 5.0 * seed.y) + seed.z * 40.0);
          gl_PointSize = clamp(px, 1.6, 46.0);
          float a = ends(s) * smoothstep(188.0, 120.0, s - uS) * smoothstep(0.7, 2.6, d) * min(1.0, 0.45 + px * 0.3) * tk;
          vec3 col = uCols[int(j)];
          vC = vec4(mix(col, vec3(1.0, 0.97, 0.9), 0.25 + 0.5 * seed.y * seed.y + big * 0.3) * 1.25, a * uA); }`,
      fragmentShader: 'uniform sampler2D uTex; varying vec4 vC; void main(){ float a = texture2D(uTex, gl_PointCoord).a; gl_FragColor = vec4(vC.rgb * (0.8 + a), a * vC.a); }',
    }));
    grains.frustumCulled = false;
    // the glow of the river itself: seen from far it is what leads to the next star
    const N = 200, rib = new THREE.BufferGeometry(), rs = new Float32Array((N + 1) * 4), ix = [];
    for (let i = 0; i <= N; i++) { rs.set([i / N, -1, i / N, 1], i * 4); if (i < N) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    const strands = o.braid ? 4 : 1, all = new Float32Array(strands * (N + 1) * 2 * 3), idx = [];
    for (let j = 0; j < strands; j++) { for (let i = 0; i < (N + 1) * 2; i++) all.set([rs[i * 2], rs[i * 2 + 1], j], (j * (N + 1) * 2 + i) * 3); for (const k of ix) idx.push(k + j * (N + 1) * 2); }
    rib.setAttribute('position', new THREE.BufferAttribute(all, 3));
    rib.setIndex(idx);
    const glow = new THREE.Mesh(rib, additive({
      uniforms: common, side: THREE.DoubleSide,
      vertexShader: `${BEND} varying vec2 vQ; varying float vA; varying vec3 vC;
        void main(){ float s = mix(uEnds.x, uEnds.y, position.x); vec2 c = bend(s) + braid(position.z, s);
          float wd = (uBraid.y > 0.0 ? 1.8 : 3.4) * (0.8 + 0.2 * sin(s * 0.09)), rl = 0.35 * sin(s * 0.031);
          c += vec2(cos(rl), sin(rl)) * position.y * wd + vec2(0.0, -1.25);
          vec3 p = uStart + uD * s + uRt * c.x + vec3(0.0, c.y, 0.0);
          float d = distance(p, cameraPosition);
          vQ = vec2(s, position.y); vC = mix(uCols[int(position.z)], uCols[int(mod(s * 0.02, 4.0))], uBraid.y > 0.0 ? 0.0 : 0.5);
          vA = ends(s) * smoothstep(2.0, 14.0, d) * (0.5 + 0.5 * smoothstep(20.0, 160.0, d));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uT, uA; varying vec2 vQ; varying float vA; varying vec3 vC;
        void main(){ float x = 1.0 - vQ.y * vQ.y; float w = 0.6 + 0.4 * sin(vQ.x * 0.7 - uT * 3.0 + sin(vQ.y * 5.0 + vQ.x * 0.13) * 1.6);
          float core = exp(-vQ.y * vQ.y * 9.0); gl_FragColor = vec4(mix(vC, vec3(0.9, 0.95, 1.0), core * 0.4), (x * x * 0.34 + core * 0.3) * w * vA * uA); }`,
    }));
    glow.frustumCulled = false;
    this.grains = grains; this.glow = glow;
    parent.add(glow, grains);
  }
  // the middle of the river at s: [sideways, up] from the line you fly along (same sums as bend() above)
  at(s, out) {
    const { from, to } = this.o, p = this.ph;
    const e = THREE.MathUtils.smoothstep(s, from, from + 90) * (1 - THREE.MathUtils.smoothstep(s, to - 90, to + 10));
    out.x = e * (5 * Math.sin(s * 0.0195 + p.x) + 1.2 * Math.sin(s * 0.047 + p.y));
    out.y = e * (2.4 * Math.sin(s * 0.0225 + p.z) + 0.7 * Math.sin(s * 0.06 + p.w));
    return out;
  }
  braidAt(j, s, out) {
    const b = this.o.braid;
    if (!b) return out;
    const k = 1 - THREE.MathUtils.smoothstep(s, b[0], b[0] + b[1]), a = j * 1.5708 + s / 34;
    out.x += Math.cos(a) * 9 * k; out.y += Math.sin(a) * 6 * k;
    return out;
  }
  update(s, t) { this.u.uS.value = s; this.u.uT.value = t; }
}

// ---------- a comet: a burning head and a tail of thousands of grains that swirl, spread and go out ----------
export class CometTail {
  constructor(n = 3400, len = 64) {
    this.len = len;
    const g = new THREE.BufferGeometry();
    dummyPositions(g, n);
    g.setAttribute('seed', new THREE.BufferAttribute(seeds(n, 4), 4));
    this.u = { uT: { value: 0 }, uA: { value: 0 }, uL: { value: len }, uRide: { value: 0 }, uTex: { value: glowTexture() }, uH: VIEW.uH };
    this.points = new THREE.Points(g, additive({
      uniforms: this.u,
      // the head is at the origin, the tail lies along +z
      vertexShader: `attribute vec4 seed; ${POINT_PX} uniform float uT, uL, uRide; varying vec4 vC;
        void main(){
          float haze = step(seed.w, 0.05);                                  // a few big soft puffs between the grains
          float age = fract(seed.x + uT * (0.16 + 0.1 * seed.y) * (1.0 + uRide * 0.7));
          float z = pow(age, 1.25) * uL;
          float wide = 0.22 + 2.7 * pow(age, 0.7);
          float a = seed.z * 6.2832 + uT * (0.9 - age) * 1.4 + z * 0.055;
          float r = wide * sqrt(seed.y) * (0.75 + 0.25 * sin(z * 0.4 - uT * 3.0 + seed.z * 20.0));
          float ion = step(0.8, seed.w);                                     // and a thin straight thread of blue light
          r = mix(r, 0.12 + 0.5 * age, ion);
          vec3 p = vec3(cos(a) * r, sin(a) * r + sin(z * 0.09 - uT * 1.2) * 0.5 * age, z);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
          float px = pointPx(mix(0.07 + 0.17 * seed.y * seed.y, 3.0 * (0.4 + age), haze), max(d, 0.6));
          gl_PointSize = clamp(px, 1.9, 220.0);
          float tk = 0.6 + 0.4 * sin(uT * (5.0 + 9.0 * seed.y) + seed.z * 50.0);
          vec3 hot = vec3(1.0, 0.97, 0.88), mid = vec3(0.45, 0.85, 1.0), end = vec3(0.62, 0.42, 1.0);
          vec3 c = mix(mix(hot, mid, smoothstep(0.0, 0.3, age)), end, smoothstep(0.35, 1.0, age));
          float al = pow(1.0 - age, 0.7) * smoothstep(0.0, 0.02, age) * smoothstep(0.4, 1.6, d);
          vC = vec4(c * 1.3, al * mix(tk, 0.085 * smoothstep(3.0, 9.0, d), haze)) * vec4(vec3(1.15), 1.0); }`,
      fragmentShader: 'uniform sampler2D uTex; uniform float uA; varying vec4 vC; void main(){ float a = texture2D(uTex, gl_PointCoord).a; gl_FragColor = vec4(vC.rgb, a * vC.a * uA); }',
    }));
    this.points.frustumCulled = false;
  }
}

// ---------- drifting crystals close to your way; they slide aside before they could touch you ----------
export class Crystals {
  constructor(parent, list) { // list: [{ p: Vector3, size, color }]
    const g = new THREE.InstancedBufferGeometry();
    const o = new THREE.OctahedronGeometry(1, 0).toNonIndexed();
    o.scale(0.42, 1, 0.42); o.computeVertexNormals();
    g.setAttribute('position', o.attributes.position); g.setAttribute('normal', o.attributes.normal);
    const n = list.length, at = new Float32Array(n * 4), col = new Float32Array(n * 3);
    list.forEach((c, i) => { at.set([c.p.x, c.p.y, c.p.z, c.size], i * 4); col.set([c.color.r, c.color.g, c.color.b], i * 3); });
    g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute('col', new THREE.InstancedBufferAttribute(col, 3));
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds(n, 4), 4));
    g.instanceCount = n;
    this.u = { uIn: { value: 1 }, uT: { value: 0 }, uHead: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(0, 0, -1) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, fog: false,
      vertexShader: `attribute vec4 at, seed; attribute vec3 col; uniform float uT, uIn; uniform vec3 uHead, uD; varying vec3 vN, vC, vV; varying float vF;
        mat3 rot(vec3 a, float t) { a = normalize(a); float s = sin(t), c = cos(t), o = 1.0 - c; return mat3(o*a.x*a.x+c, o*a.x*a.y-a.z*s, o*a.z*a.x+a.y*s, o*a.x*a.y+a.z*s, o*a.y*a.y+c, o*a.y*a.z-a.x*s, o*a.z*a.x-a.y*s, o*a.y*a.z+a.x*s, o*a.z*a.z+c); }
        void main(){ mat3 m = rot(seed.xyz - 0.45, uT * (0.2 + seed.w * 0.5) + seed.x * 6.28);
          vec3 c = at.xyz, h = c - uHead; float al = dot(h, uD); vec3 q = h - uD * al; float l = max(length(q), 0.01);
          c += q / l * max(0.0, 3.2 + at.w - l) * smoothstep(34.0, 6.0, abs(al));  // make way
          vec4 w = vec4(c + m * (position * at.w * uIn), 1.0);
          vN = m * normal; vC = col; vV = normalize(cameraPosition - w.xyz); vF = smoothstep(210.0, 120.0, distance(c, uHead));
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vN, vC, vV; varying float vF;
        void main(){ vec3 n = normalize(vN); float f = pow(1.0 - abs(dot(n, normalize(vV))), 2.0); float l = 0.5 + 0.5 * dot(n, normalize(vec3(0.3, 0.8, 0.5)));
          float g = pow(max(0.0, dot(reflect(-normalize(vV), n), normalize(vec3(0.2, 0.7, 0.6)))), 24.0);
          gl_FragColor = vec4((vC * (0.10 + 0.5 * l * l) + vC * f * 0.8 + g) * vF, 1.0); }`,
    }));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
}

// ---------- a pool of sparks that travel with you (feather dust, a caught grain bursting) ----------
export class Sparks {
  constructor(parent, n = 180) {
    this.n = n; this.i = 0; this.alive = 0;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.col = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.a = new Float32Array(n); this.size = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    for (const [k, v, s] of [['position', this.pos, 3], ['color', this.col, 3], ['alpha', this.a, 1], ['size', this.size, 1]]) g.setAttribute(k, new THREE.BufferAttribute(v, s).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, additive({
      uniforms: { uTex: { value: glowTexture() }, uH: VIEW.uH },
      vertexShader: `attribute vec3 color; attribute float alpha, size; ${POINT_PX} varying vec4 vC; void main(){ vC = vec4(color * 1.3, alpha); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = alpha > 0.0 ? min(60.0, pointPx(size, max(0.2, length(mv.xyz)))) : 0.0; }`,
      fragmentShader: 'uniform sampler2D uTex; varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb, texture2D(uTex, gl_PointCoord).a * vC.a); }',
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
    parent.add(this.points);
  }
  emit(p, vx, vy, vz, c, size = 0.05, life = 1) {
    const i = this.i, k = i * 3;
    this.i = (i + 1) % this.n;
    this.pos[k] = p.x; this.pos[k + 1] = p.y; this.pos[k + 2] = p.z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.col[k] = c.r; this.col[k + 1] = c.g; this.col[k + 2] = c.b;
    this.life[i] = this.max[i] = life; this.size[i] = size;
    this.alive = 2;
  }
  burst(p, c, n, speed, size, back) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z) * speed; this.emit(p, Math.cos(a) * r + (back ? back.x : 0), z * speed + (back ? back.y : 0), Math.sin(a) * r + (back ? back.z : 0), c, size * (0.6 + Math.random() * 0.8), 0.5 + Math.random() * 0.5); } }
  update(dt) {
    if (this.alive <= 0) { this.points.visible = false; return; }
    this.points.visible = true;
    this.alive -= dt;
    const drag = Math.max(0, 1 - dt * 1.2);
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; continue; }
      this.life[i] -= dt;
      const k = i * 3, f = clamp(this.life[i] / this.max[i], 0, 1);
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      this.vel[k] *= drag; this.vel[k + 1] *= drag; this.vel[k + 2] *= drag;
      this.a[i] = f * f;
    }
    const at = this.points.geometry.attributes;
    at.position.needsUpdate = at.color.needsUpdate = at.alpha.needsUpdate = at.size.needsUpdate = true;
  }
}
