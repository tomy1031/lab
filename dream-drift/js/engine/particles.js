// engine/particles.js — a pool of drawn sprites: sparks, flames, puffs, stars… Every particle is a quad with a picture
// from the effects atlas (tools/fx/atlas.py), and one pool is one draw call.
//
//   const P = new Particles(1200, { map, atlas })
//   const SPARK = spec({ sprite: 'streak', size: [0.05, 0.08], life: [0.2, 0.4], … })     what a kind of particle does
//   P.spawn(SPARK, x, y, z, vx, vy, vz, scale, edge, core)      one simulated particle → its slot (see D below) or -1
//   P.quad(frame, x, y, z, w, h, …)                             one sprite for this frame only (things fixed to a kart)
//   P.emit(x, y, z, vx, vy, vz, colour, size, life, opts)       the simple form: a round glowing dot
//   P.update(dt, camera)                                        moves everything and fills the buffer
//
// Colours are linear light and may go above 1 (they bloom). A sprite is painted with two of them: `edge` for its rim or
// shadow side, `core` for its hot middle or lit side. `add` 0…1 says how much of it is light (added to what is behind)
// rather than matter (covering it): premultiplied blending does both in the same draw call.
import * as THREE from 'three';

// how a quad stands: facing the camera; along an axis (centred / growing from its foot); flat on a surface
export const FACE = 0, ALONG = 1, FOOT = 2, FLAT = 3;

const STRIDE = 24; // floats per sprite in the instance buffer: pos roll | axis mode | w h add ground | edge alpha | core frame | erode range bias flip
// slots of a simulated particle in D
export const VX = 0, VY = 1, VZ = 2, REFX = 3, REFZ = 4, GRAV = 5, DRAG = 6, S0 = 7, S1 = 8, ASPECT = 9, STRETCH = 10, ROLL = 11, RVEL = 12,
  ALPHA = 13, ADD = 14, FIN = 15, FOUT = 16, FRAME = 17, FRAMES = 18, FPS = 19, COOL = 20, MODE = 21, GY = 22, BOUNCE = 23, RANGE = 24, BIAS = 25,
  ER = 26, EG = 27, EB = 28, CR = 29, CG = 30, CB = 31, LIFE = 32, AGE = 33, NX = 34, NZ = 35, FLIP = 36, LIFT = 37, SWAY = 38, SPARE = 39, SLOTS = 40;

const pair = (v, d) => (v === undefined ? [d, d] : Array.isArray(v) ? v : [v, v]);
const rnd = (p) => p[0] + (p[1] - p[0]) * Math.random();
let ATLAS = {}, RECTS = [], FIRST = {};

/** the table of pictures: { name: [frames, x, y, w, h] } → numbers the shader looks up */
export function useAtlas(atlas, W, H) {
  ATLAS = atlas; RECTS = []; FIRST = {};
  for (const [name, [n, x, y, w, h]] of Object.entries(atlas)) {
    FIRST[name] = RECTS.length;
    // half a texel in, so the neighbours stay out; one more entry closes the loop of a flipbook
    for (let i = 0; i <= n; i++) RECTS.push(new THREE.Vector4((x + (i % n) * w + 0.5) / W, 1 - (y + h - 0.5) / H, (w - 1) / W, (h - 1) / H));
  }
}
export const frameOf = (name, i = 0) => FIRST[name] + (i % ATLAS[name][0]);
export const framesOf = (name) => ATLAS[name][0];

/** one kind of particle. Ranges are [min, max]. Defaults: a round glow that fades out where it is */
export function spec(o) {
  const n = ATLAS[o.sprite]?.[0] ?? 1;
  return {
    first: FIRST[o.sprite] ?? 0, frames: n, aspect: o.aspect ?? (ATLAS[o.sprite] ? ATLAS[o.sprite][4] / ATLAS[o.sprite][3] : 1),
    play: o.play ?? '',                    // '' = one random frame, 'once' = the flipbook over its life, 'loop' = at fps
    fps: o.fps ?? 14,
    size: pair(o.size, 0.5), grow: o.grow ?? 1,  // width in metres; × grow at the end of its life
    life: pair(o.life, 0.5), stretch: o.stretch ?? 0, // stretch: seconds of its own motion added to its length
    roll: pair(o.roll ?? [0, 6.283]), rvel: pair(o.rvel, 0),
    gravity: o.gravity ?? 0, drag: o.drag ?? 0, lift: o.lift ?? 0, sway: o.sway ?? 0,
    alpha: o.alpha ?? 1, add: o.add ?? 1, fin: o.fin ?? 0, fout: o.fout ?? 0.3,
    cool: o.cool ?? 0,                     // the core takes on the edge colour while it ages
    mode: o.mode ?? (o.stretch ? ALONG : FACE), bounce: o.bounce ?? 0, range: o.range ?? 0, bias: o.bias ?? 0, flip: o.flip ?? 0,
    edge: o.edge ?? [1, 1, 1], core: o.core ?? [1, 1, 1],
  };
}

const vert = /* glsl */`
attribute vec4 iPos, iAxis, iSize, iEdge, iCore, iMisc;
uniform vec4 rects[NRECTS];
uniform float pxScale, day;
uniform vec2 fogRange;
varying vec4 vUv, vEdge;
varying vec3 vCore, vMix;
varying vec2 vGround;
varying vec3 vSoft;
varying float vFog;
void main() {
  vec2 c = position.xy;
  vec3 P = iPos.xyz, toCam = cameraPosition - P;
  vec3 N = toCam / max(length(toCam), 0.001);
  float mode = iAxis.w, w = iSize.x, h = iSize.y, cr = cos(iPos.w), sr = sin(iPos.w);
  vec3 X, Y;
  if (mode < 0.5) {
    X = normalize(vec3(N.z + 1e-4, 0.0, -N.x)); Y = cross(N, X);
    vec3 X2 = X * cr + Y * sr; Y = Y * cr - X * sr; X = X2;
  } else if (mode < 2.5) {
    // seen from its end a flat flame would be a line: its axis leans a little out of the line of sight
    float d = dot(iAxis.xyz, N);
    Y = normalize(iAxis.xyz - N * d * (mode > 1.5 ? 0.62 : 0.3) + vec3(0.0, 1e-4, 0.0));
    X = normalize(cross(Y, N) + vec3(1e-4, 0.0, 0.0));
    if (mode > 1.5) P += Y * h * 0.5;
  } else {
    vec3 n = normalize(iAxis.xyz);
    X = normalize(cross(vec3(sr, 0.0, cr), n)); Y = cross(n, X);
  }
  float z = -(viewMatrix * vec4(P, 1.0)).z;
  // sparks, flames and smoke stream backwards past the chase camera: they fade out before they reach the lens, big ones
  // earlier; what is thinner than a pixel is drawn a pixel wide and paler, so it doesn't twinkle
  float lens = smoothstep(1.5, 4.5, z) * smoothstep(0.55, 1.5, z / max(0.001, mode < 2.5 ? max(w, min(h, w * 2.0)) : 0.0));
  float px = w * pxScale / max(0.1, z), fat = max(1.0, 1.4 / max(px, 1e-3));
  float a = iEdge.a * lens / (mode < 0.5 ? fat * fat : fat);
  w *= fat; if (mode < 0.5) h *= fat;
  if (a < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 world = P + X * c.x * w * iMisc.w + Y * c.y * h;
  vec4 mv = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mv;
  // a glow sits a little nearer than it is, so the ground and the bodywork don't cut it with a hard line
  mv.z += min(iMisc.z, z * 0.5);
  vec4 q = projectionMatrix * mv;
  gl_Position.z = q.z / q.w * gl_Position.w;
  int f = int(floor(iCore.a + 0.001));
  vec4 r0 = rects[f], r1 = rects[f + 1];
  vec2 u = position.xy + 0.5;
  float blend = iCore.a - float(f);
  vUv = vec4(r0.xy + u * r0.zw, blend > 0.01 ? r1.xy + u * r1.zw : r0.xy + u * r0.zw);
  float peak = max(iCore.r, max(iCore.g, iCore.b)), sunny = day * smoothstep(1.2, 2.2, peak); // in sunshine a hot heart keeps some colour
  vEdge = vec4(iEdge.rgb, a); vCore = mix(iCore.rgb, mix(iCore.rgb * 1.7 / max(peak, 0.01), iEdge.rgb, 0.22), sunny);
  vMix = vec3(max(0.0, blend), iMisc.x, max(0.0, iSize.z) * (1.0 - 0.72 * day)); // on a bright course added light only turns white: it paints instead
  vGround = vec2(world.y - iSize.w, iMisc.y);
  vSoft = vec3(position.xy * 2.0, iSize.z < 0.0 ? 1.0 : 0.0); // add below 0: smoke, thinner towards its rim
  vFog = smoothstep(fogRange.x, fogRange.y, z);
}`;
const frag = /* glsl */`
uniform sampler2D map;
uniform vec3 fogTint;
varying vec4 vUv, vEdge;
varying vec3 vCore, vMix;
varying vec2 vGround;
varying vec3 vSoft;
varying float vFog;
void main() {
  vec4 t = texture2D(map, vUv.xy);
  if (vMix.x > 0.01) t = mix(t, texture2D(map, vUv.zw), vMix.x);
  float a = t.a, hot = min(t.r, a);
  if (a < 0.004) discard;
  vec3 c = (vEdge.rgb * (a - hot) + vCore * hot) / a;
  if (vMix.y > 0.0) a *= smoothstep(vMix.y * 0.8, vMix.y * 0.8 + 0.25, a);
  if (vSoft.z > 0.5) { float d = 1.0 - min(1.0, dot(vSoft.xy, vSoft.xy) * 1.25); a *= d * (0.4 + 0.6 * d); }
  a *= vEdge.a;
  if (vGround.y > 0.0) a *= smoothstep(-0.02, vGround.y, vGround.x);
  c = mix(c, fogTint * (1.0 - vMix.z), vFog);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vMix.z));
}`;

// uniforms every pool shares (the fog and the size of a pixel are the same for all)
// day: 0 at night … 1 on a course in full sunshine
export const shared = { pxScale: { value: 500 }, day: { value: 0 }, fogRange: { value: new THREE.Vector2(1e5, 2e5) }, fogTint: { value: new THREE.Color(0, 0, 0) } };
export const premultiplied = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

export class Particles {
  constructor(max = 1000, { map = null, sort = false, order = 5, extra = 256 } = {}) {
    this.max = max; this.extra = extra; this.limit = max; // limit: how many may live at once at this quality
    this.pos = new Float32Array(max * 3);
    this.D = new Float32Array(max * SLOTS);
    this.first = new Float32Array(max);
    this.alive = 0;
    this.sort = sort;
    if (sort) { this.key = new Uint8Array(max); this.bins = new Uint32Array(257); this.order = new Uint32Array(max); }
    this.now = new Float32Array(extra * STRIDE); this.nowN = 0; // the quads of this frame
    this.buf = new Float32Array((max + extra) * STRIDE);
    const g = this.geometry = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const ib = this.ib = new THREE.InstancedInterleavedBuffer(this.buf, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    ['iPos', 'iAxis', 'iSize', 'iEdge', 'iCore', 'iMisc'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
    g.instanceCount = 0;
    this.material = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, rects: { value: RECTS }, ...shared }, defines: { NRECTS: RECTS.length },
      vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, ...premultiplied,
    });
    this.material.userData.linearOut = true; // colours are linear already (see linearOut in engine/util.js)
    this.object = this.points = new THREE.Mesh(g, this.material);
    this.object.frustumCulled = false; this.object.renderOrder = order;
    this.legacy = spec({ sprite: 'flare', fout: 0.1 });
    this.flipX = 1; // which side the light comes from on screen: puffs are drawn lit from the left
  }

  spawn(s, x, y, z, vx, vy, vz, scale = 1, edge = s.edge, core = s.core) {
    if (this.alive >= this.limit) return -1;
    const i = this.alive++, o = i * SLOTS, D = this.D, p = i * 3;
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z;
    D[o + VX] = vx; D[o + VY] = vy; D[o + VZ] = vz; D[o + REFX] = 0; D[o + REFZ] = 0;
    D[o + GRAV] = s.gravity; D[o + DRAG] = s.drag;
    const w = rnd(s.size) * scale; D[o + S0] = w; D[o + S1] = w * s.grow;
    D[o + ASPECT] = s.aspect; D[o + STRETCH] = s.stretch; D[o + ROLL] = rnd(s.roll); D[o + RVEL] = rnd(s.rvel) * (Math.random() < 0.5 ? -1 : 1);
    D[o + ALPHA] = s.alpha; D[o + ADD] = s.add; D[o + FIN] = s.fin; D[o + FOUT] = s.fout;
    this.first[i] = s.first;
    D[o + FRAME] = s.play === '' && s.frames > 1 ? (Math.random() * s.frames) | 0 : s.play === 'loop' ? Math.random() * s.frames : 0;
    D[o + FRAMES] = s.frames; D[o + FPS] = s.play === 'once' ? -1 : s.play === 'loop' ? s.fps : 0;
    D[o + COOL] = s.cool; D[o + MODE] = s.mode; D[o + GY] = -1e4; D[o + BOUNCE] = s.bounce; D[o + RANGE] = s.range; D[o + BIAS] = s.bias;
    D[o + ER] = edge[0]; D[o + EG] = edge[1]; D[o + EB] = edge[2]; D[o + CR] = core[0]; D[o + CG] = core[1]; D[o + CB] = core[2];
    D[o + LIFE] = rnd(s.life); D[o + AGE] = 0; D[o + NX] = 0; D[o + NZ] = 0;
    D[o + FLIP] = s.flip ? this.flipX : Math.random() < 0.5 ? -1 : 1;
    D[o + LIFT] = s.lift; D[o + SWAY] = s.sway; D[o + SPARE] = Math.random() * 6.283;
    return o;
  }

  // the plain form older code uses: a round spark. c = THREE.Color or [r,g,b], as you would pick it for the screen
  emit(x, y, z, vx, vy, vz, c, size = 0.5, life = 0.6, { gravity = 0, drag = 0, grow = 0, alpha = 1 } = {}) {
    const o = this.spawn(this.legacy, x, y, z, vx, vy, vz);
    if (o < 0) return;
    const D = this.D, r = (c.r ?? c[0]) ** 2.2, g = (c.g ?? c[1]) ** 2.2, b = (c.b ?? c[2]) ** 2.2;
    D[o + S0] = size * 0.8; D[o + S1] = size * 0.8 * (1 + grow); D[o + LIFE] = life; D[o + GRAV] = gravity; D[o + DRAG] = drag; D[o + ALPHA] = alpha; D[o + ADD] = this.sort ? 0.1 : 0.9;
    D[o + ER] = r; D[o + EG] = g; D[o + EB] = b;
    const m = this.sort ? 0 : 0.35 * Math.max(r, g, b); D[o + CR] = r + m; D[o + CG] = g + m; D[o + CB] = b + m;
  }

  // a sprite that exists for this frame only. Everything but the first six is optional; the axis is a direction (ALONG,
  // FOOT) or the surface normal (FLAT). gy / range: fades into the ground at height gy over `range` metres
  quad(frame, x, y, z, w, h, edge, core, alpha = 1, add = 1, roll = 0, mode = FACE, ax = 0, ay = 1, az = 0, bias = 0, gy = -1e4, range = 0, flip = 1) {
    if (this.nowN >= this.extra) return;
    const b = this.now, o = this.nowN++ * STRIDE;
    b[o] = x; b[o + 1] = y; b[o + 2] = z; b[o + 3] = roll; b[o + 4] = ax; b[o + 5] = ay; b[o + 6] = az; b[o + 7] = mode;
    b[o + 8] = w; b[o + 9] = h; b[o + 10] = add; b[o + 11] = gy; b[o + 12] = edge[0]; b[o + 13] = edge[1]; b[o + 14] = edge[2]; b[o + 15] = alpha;
    b[o + 16] = core[0]; b[o + 17] = core[1]; b[o + 18] = core[2]; b[o + 19] = frame; b[o + 20] = 0; b[o + 21] = range; b[o + 22] = bias; b[o + 23] = flip;
  }

  update(dt, cam = null) {
    const D = this.D, pos = this.pos;
    let n = this.alive;
    for (let i = 0; i < n; i++) {
      const o = i * SLOTS;
      if ((D[o + AGE] += dt) >= D[o + LIFE]) { n--; if (i !== n) this.copy(n, i); i--; continue; }
      const p = i * 3, k = Math.exp(-D[o + DRAG] * dt);
      D[o + VX] *= k; D[o + VZ] *= k; D[o + VY] = D[o + VY] * k + (D[o + LIFT] - D[o + GRAV]) * dt;
      pos[p] += D[o + VX] * dt; pos[p + 1] += D[o + VY] * dt; pos[p + 2] += D[o + VZ] * dt;
      if (D[o + SWAY] > 0) { const a = D[o + SPARE] + D[o + AGE] * 5; pos[p] += Math.sin(a) * D[o + SWAY] * dt; pos[p + 2] += Math.cos(a * 0.8) * D[o + SWAY] * dt; }
      if (D[o + BOUNCE] > 0 && pos[p + 1] < D[o + GY] + 0.03 && D[o + VY] < 0) { pos[p + 1] = D[o + GY] + 0.03; D[o + VY] *= -D[o + BOUNCE]; D[o + VX] = D[o + REFX] + (D[o + VX] - D[o + REFX]) * 0.8; D[o + VZ] = D[o + REFZ] + (D[o + VZ] - D[o + REFZ]) * 0.8; }
      D[o + ROLL] += D[o + RVEL] * dt;
    }
    this.alive = n;
    // back to front, for the pool that covers what is behind it (256 bins are sorted enough)
    if (this.sort && cam && n > 1) {
      const key = this.key, bins = this.bins; bins.fill(0);
      for (let i = 0; i < n; i++) { const p = i * 3, d = Math.sqrt((pos[p] - cam.x) ** 2 + (pos[p + 1] - cam.y) ** 2 + (pos[p + 2] - cam.z) ** 2); const q = key[i] = 255 - Math.min(255, (d * (d < 32 ? 5 : 1) + (d < 32 ? 0 : 128)) | 0); bins[q + 1]++; }
      for (let i = 0; i < 256; i++) bins[i + 1] += bins[i];
      for (let i = 0; i < n; i++) this.order[bins[key[i]]++] = i;
    }
    const b = this.buf; let w = 0;
    for (let j = 0; j < n; j++) {
      const i = this.sort && cam && n > 1 ? this.order[j] : j, o = i * SLOTS, p = i * 3, t = D[o + AGE] / D[o + LIFE], mode = D[o + MODE];
      const fi = D[o + FIN], fo = D[o + FOUT];
      const a = D[o + ALPHA] * (t < fi ? t / fi : 1) * (t > fo ? 1 - (t - fo) / (1 - fo) : 1);
      const g = 1 - (1 - t) * (1 - t), size = D[o + S0] + (D[o + S1] - D[o + S0]) * g; // grows fast, then settles
      b[w] = pos[p]; b[w + 1] = pos[p + 1]; b[w + 2] = pos[p + 2]; b[w + 3] = D[o + ROLL];
      let h = size * D[o + ASPECT];
      if (mode === ALONG || mode === FOOT) {
        // stretched along its motion as the kart it came from sees it
        const vx = D[o + VX] - D[o + REFX], vy = D[o + VY], vz = D[o + VZ] - D[o + REFZ], v = Math.hypot(vx, vy, vz);
        h += v * D[o + STRETCH];
        const q = v > 0.01 ? 1 / v : 0; b[w + 4] = vx * q; b[w + 5] = vy * q + (q ? 0 : 1); b[w + 6] = vz * q;
      } else { b[w + 4] = D[o + NX]; b[w + 5] = 1; b[w + 6] = D[o + NZ]; }
      b[w + 7] = mode; b[w + 8] = size; b[w + 9] = h; b[w + 10] = D[o + ADD]; b[w + 11] = D[o + GY];
      const c = D[o + COOL] * t, c1 = 1 - c;
      b[w + 12] = D[o + ER]; b[w + 13] = D[o + EG]; b[w + 14] = D[o + EB]; b[w + 15] = a;
      b[w + 16] = D[o + CR] * c1 + D[o + ER] * c; b[w + 17] = D[o + CG] * c1 + D[o + EG] * c; b[w + 18] = D[o + CB] * c1 + D[o + EB] * c;
      const fps = D[o + FPS], fr = D[o + FRAMES];
      b[w + 19] = this.first[i] + (fps < 0 ? t * (fr - 1) : fps > 0 ? (D[o + FRAME] + D[o + AGE] * fps) % fr : D[o + FRAME]);
      b[w + 20] = 0; b[w + 21] = D[o + RANGE]; b[w + 22] = D[o + BIAS]; b[w + 23] = D[o + FLIP];
      w += STRIDE;
    }
    if (this.nowN) { const m = this.nowN * STRIDE; for (let i = 0; i < m; i++) b[w + i] = this.now[i]; w += m; this.nowN = 0; }
    this.geometry.instanceCount = w / STRIDE;
    this.object.visible = w > 0;
    this.ib.clearUpdateRanges();
    if (w) { this.ib.addUpdateRange(0, w); this.ib.needsUpdate = true; }
  }

  copy(from, to) {
    this.D.copyWithin(to * SLOTS, from * SLOTS, from * SLOTS + SLOTS);
    this.pos.copyWithin(to * 3, from * 3, from * 3 + 3);
    this.first[to] = this.first[from];
  }

  setScale(heightPx, fovDeg) { shared.pxScale.value = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360)); }
  clear() { this.alive = 0; this.nowN = 0; this.geometry.instanceCount = 0; }
}
