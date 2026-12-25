// fx/ribbons.js — trails: a band that is left behind by something that moves (a boost, a drifting tyre, a shot) and
// always turns its flat side to the camera. All ribbons of a race are one draw call.
//   const r = ribbons.open(STYLE)      STYLE: { look, w0, w1, life, edge, core, add, alpha, gap }
//   r.add(x, y, z)                     once per frame: the head follows, points are kept every `gap` metres
//   r.end()                            let go: the rest fades out by itself
import * as THREE from 'three';
import { shared, premultiplied } from '../engine/particles.js';

const PTS = 26, STRIDE = 28;
export const LOOK = { light: 0, rainbow: 1, wind: 2, stars: 3, smoke: 4 };

const vert = /* glsl */`
attribute vec4 a0, a1, t0, t1, c0, c1, m0;
uniform vec2 fogRange;
varying vec4 vC;
varying vec4 vS;
varying float vFog;
varying vec3 vMisc;
void main() {
  float e = position.x + 0.5;
  vec4 a = mix(a0, a1, e), t = mix(t0, t1, e);
  vec3 toCam = normalize(cameraPosition - a.xyz);
  vec3 side = normalize(cross(normalize(t.xyz + vec3(0.0, 1e-5, 0.0)), toCam) + vec3(1e-5, 0.0, 0.0));
  vec3 P = a.xyz + side * position.y * a.w;
  vec4 mv = viewMatrix * vec4(P, 1.0);
  gl_Position = projectionMatrix * mv;
  float z = -mv.z;
  vC = mix(c0, c1, e); vC.a *= smoothstep(1.5, 4.5, z);
  vS = vec4(t.w, position.y * 2.0, m0.x, m0.w); // how far along (0 head … 1 end), across -1…1, look, seed
  vMisc = vec3(m0.y, m0.z, z);
  vFog = smoothstep(fogRange.x, fogRange.y, z);
}`;
const frag = /* glsl */`
uniform float t, day;
uniform vec3 fogTint;
varying vec4 vC;
varying vec4 vS;
varying float vFog;
varying vec3 vMisc;
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
float h1(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float v = abs(vS.y), a = 1.0 - v * v, hot = smoothstep(0.62, 0.0, v);
  vec3 c = vC.rgb;
  float look = vS.z;
  if (look < 0.5) { c = mix(c, vec3(max(max(c.r, c.g), c.b)) * 1.15, hot * vMisc.y * (1.0 - vS.x)); a *= a; }
  else if (look < 1.5) { vec3 r = hue(vS.y * 0.36 + 0.42 + vS.w); r = r * r; c = (r * 1.1 + 0.06) * max(max(vC.r, vC.g), vC.b); a = smoothstep(1.0, 0.86, v) * (0.8 + 0.2 * sin(vS.y * 18.8)); }
  else if (look < 2.5) { a = pow(1.0 - v, 1.6); }
  else if (look < 3.5) { float k = vS.x * 7.0 - t * 2.0 + vS.w; float d = abs(fract(k) - 0.5) * 2.0; a = a * a * (0.45 + 0.55 * smoothstep(0.75, 0.1, d)); c = mix(c, vec3(1.6), smoothstep(0.5, 0.0, d) * hot); }
  else { float n = sin(vS.x * 23.0 + vS.w * 9.0) * 0.5 + sin(vS.x * 51.0 + vS.y * 4.0) * 0.3; a = smoothstep(1.0, 0.3, v + n * 0.35 * (0.3 + vS.x)); c *= 0.8 + 0.2 * vS.y; }
  a *= vC.a;
  if (a < 0.003) discard;
  float add = vMisc.x * (1.0 - 0.72 * day);
  c = mix(c, fogTint * (1.0 - add), vFog);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - add));
}`;

class Ribbon {
  constructor() { this.p = new Float32Array(PTS * 4); this.live = false; }
  open(s) {
    this.s = s; this.live = true; this.open_ = true; this.n = 0; this.head = 0; this.t = 0; this.seed = Math.random();
    this.edge = s.edge; this.alpha = s.alpha ?? 1; this.scale = 1;
    return this;
  }
  add(x, y, z) {
    if (!this.open_) return;
    const p = this.p, h = this.head * 4;
    if (this.n === 1 && Math.hypot(x - p[h], y - p[h + 1], z - p[h + 2]) > 14) this.n = 0;
    // the newest point rides along until it is `gap` away from the one before
    if (this.n > 1) {
      const q = ((this.head + PTS - 1) % PTS) * 4, d = Math.hypot(x - p[q], y - p[q + 1], z - p[q + 2]);
      if (d > 14) this.n = 0; // jumped (a respawn): start again
      else if (d < (this.s.gap ?? 0.5)) { p[h] = x; p[h + 1] = y; p[h + 2] = z; p[h + 3] = this.t; return; }
    }
    if (this.n) this.head = (this.head + 1) % PTS;
    const o = this.head * 4; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = this.t; this.n = Math.min(PTS, this.n + 1);
  }
  end() { this.open_ = false; }
}
const NONE = { add() {}, end() {}, live: false, scale: 1 };

export class Ribbons {
  constructor(max = 56) {
    this.list = Array.from({ length: max }, () => new Ribbon());
    this.cap = max * 14;
    this.buf = new Float32Array(this.cap * STRIDE);
    const g = this.geometry = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const ib = this.ib = new THREE.InstancedInterleavedBuffer(this.buf, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    ['a0', 'a1', 't0', 't1', 'c0', 'c1', 'm0'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
    g.instanceCount = 0;
    this.time = { value: 0 };
    const m = new THREE.ShaderMaterial({ uniforms: { t: this.time, ...shared }, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, ...premultiplied });
    m.userData.linearOut = true;
    this.object = new THREE.Mesh(g, m); this.object.frustumCulled = false; this.object.renderOrder = 4.5;
  }

  open(style) { for (const r of this.list) if (!r.live) return r.open(style); return NONE; }

  update(dt) {
    this.time.value += dt;
    const b = this.buf; let w = 0;
    for (const r of this.list) {
      if (!r.live) continue;
      r.t += dt;
      const p = r.p, s = r.s, life = s.life;
      // points that are too old go
      while (r.n && r.t - p[((r.head + PTS - r.n + 1) % PTS) * 4 + 3] > life) r.n--;
      if (!r.n) { if (!r.open_) r.live = false; continue; }
      const n = r.n;
      for (let i = 0; i < n - 1; i++) {
        if (w >= this.buf.length) break;
        const i0 = ((r.head + PTS - i) % PTS) * 4, i1 = ((r.head + PTS - i - 1) % PTS) * 4;
        const ip = i > 0 ? ((r.head + PTS - i + 1) % PTS) * 4 : i0, iq = i < n - 2 ? ((r.head + PTS - i - 2) % PTS) * 4 : i1;
        const u0 = Math.min(1, (r.t - p[i0 + 3]) / life), u1 = Math.min(1, (r.t - p[i1 + 3]) / life);
        for (let k = 0; k < 3; k++) { b[w + k] = p[i0 + k]; b[w + 4 + k] = p[i1 + k]; b[w + 8 + k] = p[i1 + k] - p[ip + k] || 1e-4; b[w + 12 + k] = p[iq + k] - p[i0 + k] || 1e-4; }
        b[w + 3] = (s.w0 + (s.w1 - s.w0) * u0) * r.scale; b[w + 7] = (s.w0 + (s.w1 - s.w0) * u1) * r.scale; b[w + 11] = u0; b[w + 15] = u1;
        const e = r.edge, a0 = r.alpha * (1 - u0) * (s.soft ? Math.min(1, u0 / s.soft) : 1), a1 = i === n - 2 ? 0 : r.alpha * (1 - u1) * (s.soft ? Math.min(1, u1 / s.soft) : 1);
        b[w + 16] = b[w + 20] = e[0]; b[w + 17] = b[w + 21] = e[1]; b[w + 18] = b[w + 22] = e[2]; b[w + 19] = a0; b[w + 23] = a1;
        b[w + 24] = s.look ?? 0; b[w + 25] = s.add ?? 1; b[w + 26] = s.hot ?? 1; b[w + 27] = r.seed;
        w += STRIDE;
      }
    }
    this.geometry.instanceCount = w / STRIDE; this.object.visible = w > 0;
    this.ib.clearUpdateRanges();
    if (w) { this.ib.addUpdateRange(0, w); this.ib.needsUpdate = true; }
  }
}
