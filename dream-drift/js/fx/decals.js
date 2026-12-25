// fx/decals.js — marks on the ground: skid marks (warm for a moment in the drift's colour, then black, then gone),
// splats, scorch marks, target rings. A ring buffer of instances in one draw call; it only uploads what is new.
//   decals.skid(slot, x, y, z, sx, sy, sz, alpha, glow, dt)   next piece of the mark a wheel (slot) is drawing; skidEnd(slot)
//   decals.mark(frame, pos, normal, size, secs, edge, core, { add, grow, roll }) → index
import * as THREE from 'three';
import { shared, premultiplied } from '../engine/particles.js';

const STRIDE = 24, LIFT = 0.035;
const vert = /* glsl */`
attribute vec4 a0, a1, s0, s1, c0, c1;
uniform vec4 rects[NRECTS];
uniform float t;
uniform vec2 fogRange;
varying vec4 vUv;
varying vec4 vC;
varying vec4 vGlow;
varying vec4 vM;
varying float vFog;
void main() {
  float e = position.y + 0.5, age = t - a0.w, life = a1.w;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 A = a0.xyz, B = a1.xyz, S = mix(s0.xyz, s1.xyz, e);
  float add = 0.0;
  if (c1.w >= 0.0) { // a mark: it spreads out as it lands
    float k = 1.0 + (abs(s1.w) - 1.0) * (1.0 - exp(-age * 9.0)); vec3 M = (A + B) * 0.5; A = M + (A - M) * k; B = M + (B - M) * k; S *= k; add = c0.w;
    vec4 r = rects[int(c1.w + 0.5)]; vUv = vec4(r.xy + (position.xy + 0.5) * r.zw, position.xy);
    vC = vec4(c0.rgb, min(1.0, age * 14.0) * smoothstep(life, life * 0.55, age) * s0.w); vGlow = vec4(c1.rgb, 1.0);
  } else {
    vUv = vec4(position.x * 2.0, mix(c0.w, c0.w + length(B - A), e), 0.0, 0.0);
    vC = vec4(0.012, 0.011, 0.014, mix(s0.w, s1.w, e) * smoothstep(life, life * 0.4, age));
    vGlow = vec4(c1.rgb * exp(-age * 11.0), 0.0);
  }
  vec3 P = mix(A, B, e) + S * position.x;
  vec4 mv = viewMatrix * vec4(P, 1.0);
  gl_Position = projectionMatrix * mv;
  mv.z += min(0.12, -mv.z * 0.01); // a hair nearer than the road it lies on
  vec4 q = projectionMatrix * mv; gl_Position.z = q.z / q.w * gl_Position.w;
  vM = vec4(add, 0.0, 0.0, 0.0);
  vC.a *= smoothstep(160.0, 90.0, -mv.z);
  vFog = smoothstep(fogRange.x, fogRange.y, -mv.z);
}`;
const frag = /* glsl */`
uniform sampler2D map;
uniform vec3 fogTint;
varying vec4 vUv;
varying vec4 vC;
varying vec4 vGlow;
varying vec4 vM;
varying float vFog;
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float a, add = vM.x; vec3 c;
  if (vGlow.a > 0.5) {
    vec4 x = texture2D(map, vUv.xy); a = x.a; if (a < 0.004) discard;
    float hot = min(x.r, a); c = (vC.rgb * (a - hot) + vGlow.rgb * hot) / a; a *= vC.a;
  } else {
    // rubber: worn patches, faint bars of the tread, edges that are a little darker and ragged
    float u = abs(vUv.x), n = vn(vec2(vUv.x * 2.5, vUv.y * 1.1)), n2 = vn(vec2(vUv.x * 9.0 + 4.0, vUv.y * 5.0));
    float w = fwidth(vUv.y), tread = mix(0.5 + 0.5 * sin((vUv.y + u * 0.1) * 30.0), 0.5, smoothstep(0.02, 0.06, w));
    a = smoothstep(1.0, 0.8, u + (n2 - 0.5) * 0.22) * vC.a * (0.62 + 0.14 * smoothstep(0.4, 0.8, u) + 0.1 * tread) * (0.55 + 0.6 * n);
    float g = smoothstep(1.0, 0.7, u) * vC.a, gl = max(max(vGlow.r, vGlow.g), vGlow.b);
    if (a + g * gl < 0.004) discard;
    c = vC.rgb + vGlow.rgb * g / max(a, 0.05); a = max(a, 0.05 * min(1.0, g * gl)); add = 0.0;
  }
  c = mix(c, fogTint * (1.0 - add), vFog);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - add));
}`;

export class Decals {
  constructor(max, { map, rects }) {
    this.max = max; this.next = 0; this.used = 0; this.t = 0;
    this.buf = new Float32Array(max * STRIDE);
    for (let i = 0; i < max; i++) { this.buf[i * STRIDE + 3] = -1e4; this.buf[i * STRIDE + 7] = 1; }
    const g = this.geometry = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const ib = this.ib = new THREE.InstancedInterleavedBuffer(this.buf, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    ['a0', 'a1', 's0', 's1', 'c0', 'c1'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
    g.instanceCount = 0;
    this.time = { value: 0 };
    this.object = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { t: this.time, map: { value: map }, rects: { value: rects }, ...shared }, defines: { NRECTS: rects.length }, vertexShader: vert, fragmentShader: frag,
      side: THREE.DoubleSide, ...premultiplied, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    }));
    this.object.material.userData.linearOut = true;
    this.object.frustumCulled = false; this.object.renderOrder = 1.5;
    this.lo = max; this.hi = -1; // what changed since the last upload (kept until it really happened: frames can be skipped)
    ib.onUpload(() => { this.lo = this.max; this.hi = -1; });
    this.skids = Array.from({ length: 48 }, () => ({ on: false, x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, a: 0, d: 0, seg: -1 }));
    this.lastEnd = 0;
  }

  take(life) {
    const i = this.next; this.next = (i + 1) % this.max; this.used = Math.max(this.used, i + 1);
    this.lastEnd = Math.max(this.lastEnd, this.t + life);
    this.touch(i); return i * STRIDE;
  }
  touch(i) { if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; }

  // (sx, sy, sz): across the tyre, as long as the mark is wide. glow: [r, g, b] while the mark is still hot
  skid(slot, x, y, z, sx, sy, sz, alpha, glow, life = 7) {
    const k = this.skids[slot % this.skids.length], b = this.buf;
    if (!k.on || Math.hypot(x - k.x, z - k.z) > 4) { Object.assign(k, { on: true, x, y, z, sx, sy, sz, a: 0, d: 0, seg: -1 }); return; }
    const len = Math.hypot(x - k.x, y - k.y, z - k.z);
    if (len < 0.02) return;
    // the running piece stretches along with the wheel; past 0.7 m the next one begins
    if (k.seg < 0) {
      const o = k.seg = this.take(life); b[o] = k.x; b[o + 1] = k.y + LIFT; b[o + 2] = k.z; b[o + 3] = this.t; b[o + 7] = life;
      b[o + 8] = k.sx; b[o + 9] = k.sy; b[o + 10] = k.sz; b[o + 11] = k.a; b[o + 16] = b[o + 17] = b[o + 18] = 0; b[o + 19] = k.d; b[o + 23] = -1;
    }
    const o = k.seg; b[o + 3] = this.t; b[o + 4] = x; b[o + 5] = y + LIFT; b[o + 6] = z; b[o + 12] = sx; b[o + 13] = sy; b[o + 14] = sz; b[o + 15] = alpha;
    b[o + 20] = glow ? glow[0] : 0; b[o + 21] = glow ? glow[1] : 0; b[o + 22] = glow ? glow[2] : 0;
    this.touch(o / STRIDE);
    if (len > 0.7) { k.x = x; k.y = y; k.z = z; k.sx = sx; k.sy = sy; k.sz = sz; k.a = alpha; k.d = (k.d + len) % 100; k.seg = -1; }
  }
  skidEnd(slot) {
    const k = this.skids[slot % this.skids.length];
    if (k.on && k.seg >= 0) { this.buf[k.seg + 15] = 0; this.touch(k.seg / STRIDE); }
    k.on = false;
  }

  mark(frame, x, y, z, nx, ny, nz, size, secs, edge, core, { add = 0, grow = 1.25, roll = Math.random() * 6.283, alpha = 1 } = {}) {
    const o = this.take(secs), b = this.buf, h = size / 2, c = Math.cos(roll), s = Math.sin(roll);
    // two directions in the surface
    let ux = c, uy = 0, uz = s; const d = ux * nx + uz * nz; ux -= nx * d; uy -= ny * d; uz -= nz * d;
    const l = 1 / Math.hypot(ux, uy, uz); ux *= l; uy *= l; uz *= l;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    b.set([x - vx * h, y - vy * h + LIFT, z - vz * h, this.t, x + vx * h, y + vy * h + LIFT, z + vz * h, secs, ux * size, uy * size, uz * size, alpha, ux * size, uy * size, uz * size, grow, edge[0], edge[1], edge[2], add, core[0], core[1], core[2], frame], o);
    return o;
  }

  update(dt) {
    this.t += dt; this.time.value = this.t;
    this.geometry.instanceCount = this.used;
    this.object.visible = this.t < this.lastEnd;
    if (this.hi >= this.lo) {
      this.ib.clearUpdateRanges(); this.ib.addUpdateRange(this.lo * STRIDE, (this.hi - this.lo + 1) * STRIDE); this.ib.needsUpdate = true;
    }
  }
}
