// courses/galaxy/space.js — what is far away and what lies below: the giant with its ring, the ice planet, two moons, the spiral galaxy, the
// sea of star mist everything rises from, the comet, shooting stars.
import * as THREE from 'three';
import { texture } from '../../engine/assets.js';
import { SUN, MIST, RING, GIANT, COL, once } from './plan.js';

export const FILES = ['giant', 'ice', 'moon', 'ring', 'spiral'].map((n) => `courses/galaxy/${n}.webp`);
const tex = (n, o) => texture(`courses/galaxy/${n}.webp`, { aniso: 8, ...o });
const lin = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
/** a shader whose colours are linear light already */
const shader = (o) => { const m = new THREE.ShaderMaterial({ fog: false, ...o, fragmentShader: o.fragmentShader.replace(/\}\s*$/, END) }); m.userData.linearOut = true; return m; };
const time = { value: 0 };

const BODY_V = 'varying vec3 vN, vV, vAx; varying vec2 vU; void main() { vU = uv; vN = mat3(modelMatrix) * normal; vAx = mat3(modelMatrix) * vec3(0.0, 1.0, 0.0); vec4 w = modelMatrix * vec4(position, 1.0); vV = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }';
const RING_AT = `uniform sampler2D ringMap; uniform vec3 uAxis; uniform vec2 uRingR; float ringAt(float r) { float x = (r - uRingR.x) / (uRingR.y - uRingR.x); return x < 0.0 || x > 1.0 ? 0.0 : texture2D(ringMap, vec2(x, 0.5)).a; }`;
const sphere = () => new THREE.SphereGeometry(1, 72, 44);

/** a planet: its picture, lit by our sun with a soft warm edge of night, a rim of air, and the shadow of its ring */
function body(ctx, { map, r, pos, tilt = [0, 0, 0], spin = 0.002, rim = '#ffb27a', rimK = 0.9, dark = 0.035, key = 1.25, relief = 0, wrap = 0.16, ring = null }) {
  const u = { map: { value: tex(map, { srgb: !relief }) }, uSun: { value: SUN }, uRim: { value: lin(rim, rimK) }, uTurn: { value: 0 }, uK: { value: new THREE.Vector4(dark, key, wrap, relief) }, ringMap: { value: ring ? tex('ring', { repeat: false }) : null }, uAxis: { value: new THREE.Vector3(0, 1, 0) }, uRingR: { value: new THREE.Vector2(ring ? ring[0] / r : 0, ring ? ring[1] / r : 0) } };
  const m = new THREE.Mesh(sphere(), shader({ uniforms: u, defines: { ...(relief ? { RELIEF: 1 } : {}), ...(ring ? { RINGED: 1 } : {}) }, vertexShader: BODY_V, fragmentShader: /* glsl */`
    uniform sampler2D map; uniform vec3 uSun, uRim; uniform float uTurn; uniform vec4 uK; varying vec3 vN, vV, vAx; varying vec2 vU;
    ${RING_AT}
    void main() {
      vec3 n = normalize(vN), v = normalize(vV), c = texture2D(map, vU + vec2(uTurn, 0.0)).rgb, n0 = n;
      #ifdef RELIEF
        vec3 e = normalize(cross(normalize(vAx), n)), no = cross(n, e); n = normalize(n + (c.r - 0.5) * uK.w * e - (c.g - 0.5) * uK.w * no); c = mix(vec3(0.40, 0.38, 0.60), vec3(1.0, 0.95, 0.88), c.b) * c.b;
      #endif
      float d = dot(n, uSun), l = smoothstep(-uK.z, 1.0, d) * uK.y;
      #ifdef RINGED
        float t = -dot(n0, uAxis) / (abs(dot(uSun, uAxis)) < 0.02 ? 0.02 : dot(uSun, uAxis)); if (t > 0.0) l *= 1.0 - 0.72 * ringAt(length(n0 + uSun * t));
      #endif
      vec3 light = l * mix(vec3(1.0, 0.42, 0.30), vec3(1.0, 0.95, 0.87), smoothstep(-0.05, 0.5, d));
      float f = pow(1.0 - clamp(dot(-v, n0), 0.0, 1.0), 3.2);
      gl_FragColor = vec4(c * light + c * uK.x * vec3(0.5, 0.6, 1.5) + uRim * f * (0.10 + smoothstep(-0.25, 0.7, dot(n0, uSun))), 1.0);
    }` }));
  m.scale.setScalar(r); m.position.set(...pos); m.rotation.set(...tilt); m.updateMatrixWorld(); u.uAxis.value.set(0, 1, 0).applyQuaternion(m.quaternion); m.name = 'planet'; m.frustumCulled = true; ctx.add(m);
  ctx.onUpdate((dt) => { u.uTurn.value = (u.uTurn.value + spin * dt) % 1; });
  if (rimK > 0) { // the air above the edge
    const k = 1.075, a = new THREE.Mesh(sphere(), shader({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSun: { value: SUN }, uRim: { value: lin(rim, rimK) }, uE: { value: Math.sqrt(1 - 1 / k / k) } }, vertexShader: BODY_V,
      fragmentShader: 'uniform vec3 uSun, uRim; uniform float uE; varying vec3 vN, vV; void main() { vec3 n = normalize(vN); float a = clamp(dot(n, normalize(vV)) / uE, 0.0, 1.0); a = a * a * a; gl_FragColor = vec4(uRim * a * (0.05 + smoothstep(-0.3, 0.6, dot(n, uSun))) * 0.8, 1.0); }' }));
    a.scale.setScalar(r * k); a.position.set(...pos); a.renderOrder = 51; ctx.add(a);
  }
  return m;
}
/** a ring as a picture; near the camera it dissolves (there it is made of pieces) */
function band(ctx, { inner, outer, pos, rot, r, near = 0, gain = 1 }) {
  const g = new THREE.RingGeometry(inner, outer, 180, 6); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, shader({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { ringMap: { value: tex('ring', { repeat: false }) }, uAxis: { value: new THREE.Vector3() }, uRingR: { value: new THREE.Vector2(inner, outer) }, uSun: { value: SUN }, uK: { value: new THREE.Vector4(r, near, gain, 0) }, grain: { value: texture('tex/kit/noise.webp', { srgb: false }) } },
    vertexShader: 'varying vec3 vP, vV; varying vec2 vQ; void main() { vP = mat3(modelMatrix) * position; vQ = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vV = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`uniform vec3 uSun; uniform vec4 uK; uniform sampler2D grain; varying vec3 vP, vV; varying vec2 vQ; ${RING_AT}
    void main() {
      float R = length(vQ), x = (R - uRingR.x) / (uRingR.y - uRingR.x); vec4 c = texture2D(ringMap, vec2(x, 0.5)); float D = length(vV);
      float gr = texture2D(grain, vec2(atan(vQ.y, vQ.x) * 9.0, R * 0.006)).g; c.a *= 0.72 + 0.5 * gr;
      float along = dot(vP, uSun), off = length(vP - uSun * along), sh = along < 0.0 ? smoothstep(uK.x * 0.985, uK.x * 1.03, off) : 1.0;      // the planet's own shadow
      vec3 col = c.rgb * (0.10 + 1.0 * sh) * uK.z * mix(vec3(1.0, 0.8, 0.66), vec3(1.0), sh);
      gl_FragColor = vec4(col, c.a * (uK.y > 0.0 ? smoothstep(uK.y * 0.45, uK.y * 1.7, D) : 1.0));
    }` }));
  m.position.set(...pos); m.rotation.set(...rot); m.renderOrder = 52; m.name = 'ring'; ctx.add(m); return m;
}

export function buildSky(ctx, at) {
  ctx.onUpdate((dt, t) => { time.value = t % 3600; });
  // the giant fills the end of the start straight; its ring comes down to the road
  body(ctx, { map: 'giant', r: GIANT.r, pos: GIANT.pos, tilt: [RING.tilt, 0, 0], spin: 0.0016, rim: '#ffb58a', rimK: 1.0, ring: [RING.inner, RING.outer] });
  band(ctx, { inner: RING.inner, outer: RING.outer, pos: GIANT.pos, rot: [RING.tilt, 0, 0], r: GIANT.r, near: 150, gain: 0.95 });
  // the outlook: ice planet with a thin ring, two moons, the spiral
  body(ctx, { map: 'ice', r: 165, pos: [842, 214, 508], tilt: [0.35, 0, -0.42], spin: 0.003, rim: '#7fe6ff', rimK: 1.15, ring: [236, 330] });
  band(ctx, { inner: 236, outer: 330, pos: [842, 214, 508], rot: [0.35, 0, -0.42], r: 165, gain: 1.25 });
  body(ctx, { map: 'moon', r: 40, pos: [560, 236, 612], tilt: [0.3, 2.0, 0.2], spin: 0.0008, rimK: 0, relief: 5, wrap: 0.03, key: 1.35, dark: 0.05 });
  body(ctx, { map: 'moon', r: 23, pos: [300, 92, 742], tilt: [1.2, 4.0, 0.6], spin: 0.001, rimK: 0, relief: 5, wrap: 0.03, key: 1.2, dark: 0.05 });
  const gal = new THREE.Mesh(new THREE.PlaneGeometry(980, 980), shader({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: tex('spiral', { repeat: false }) } },
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 vU; void main() { vec3 c = texture2D(map, vU).rgb; gl_FragColor = vec4(c * 1.5 + c * c * 1.4, 1.0); }' }));
  gal.position.set(470, 470, 1130); gal.lookAt(-10, 40, 0); gal.rotateX(-0.92); gal.rotateY(0.30); gal.renderOrder = 51; gal.name = 'spiral'; ctx.add(gal); ctx.onUpdate((dt) => gal.rotateZ(dt * 0.004));
  mist(ctx);
  streaks(ctx, at);
}

/** the sea of star mist: slow swells of glowing haze with stars sunk in it, and the warm path of the giant's light */
function mist(ctx) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1150, 96), shader({ transparent: true, depthWrite: false, uniforms: { time, grain: { value: texture('tex/kit/noise.webp', { srgb: false }) }, uSun: { value: SUN }, uGiant: { value: new THREE.Vector3(...GIANT.pos).normalize() },
    cDeep: { value: lin('#0c1150') }, cMid: { value: lin('#3450e0', 0.95) }, cLit: { value: lin('#a9a2ff', 1.1) }, cHot: { value: lin('#ff9d7a', 0.8) }, cIce: { value: lin(COL.ice, 1) }, cFar: { value: lin('#1d2882') } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`uniform float time; uniform sampler2D grain; uniform vec3 uSun, uGiant, cDeep, cMid, cLit, cHot, cIce, cFar; varying vec3 vW;
    float swell(vec2 p) { vec2 w = texture2D(grain, p * 0.0007 + time * 0.0005).rg - 0.5; return texture2D(grain, p * 0.0019 + w * 0.32 + time * vec2(0.0013, 0.0005)).r * 0.66 + texture2D(grain, p * 0.0061 + w * 0.5 - time * vec2(0.0010, 0.0021)).g * 0.34; }
    vec3 h3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
    float stars(vec2 p, float cell, float share, float size, float px) { vec2 c = floor(p / cell); vec3 h = h3(c); if (h.z > share) return 0.0; float r = max(size, px); return exp(-pow(length(p - (c + 0.25 + 0.5 * h.xy) * cell) / r, 2.0) * 2.2) * min(1.0, size * size / (r * r) * 1.6) * (0.4 + h.x); }
    void main() {
      vec3 v = vW - cameraPosition; float D = length(v); v /= D; vec2 p = vW.xz; float e = 5.0 + D * 0.03, h = swell(p), hx = swell(p + vec2(e, 0.0)), hz = swell(p + vec2(0.0, e));
      vec3 n = normalize(vec3((h - hx) * 60.0 / e, 1.0, (h - hz) * 60.0 / e)); float l = clamp(dot(n, normalize(uSun * vec3(1.0, 0.45, 1.0))), 0.0, 1.0);
      float fine = texture2D(grain, p * 0.021 + vec2(hx, hz) * 0.9 + time * vec2(0.0016, -0.0028)).g, near = smoothstep(190.0, 20.0, D), thick = smoothstep(0.33, 0.74, h + (fine - 0.5) * 0.22 * near), vein = 1.0 - smoothstep(0.0, 0.045, abs(h + (fine - 0.5) * 0.05 - 0.52));
      vec3 c = mix(cDeep, mix(cMid, cLit * vec3(0.72, 0.45, 0.95), smoothstep(0.45, 0.62, texture2D(grain, p * 0.0011 + 0.4).g)), thick * 0.78); c += cLit * pow(l, 3.0) * thick * 0.42 + cIce * (pow(thick, 5.0) * 0.16 + vein * (0.10 + 0.22 * fine));
      vec2 q = p + v.xz / max(-v.y, 0.05) * 16.0; float px = D * 0.0016 / max(sqrt(-v.y), 0.2);                       // stars lie deeper than the haze
      c += (vec3(0.8, 0.9, 1.0) * stars(q, 11.0, 0.34, 0.20, px) + vec3(1.0, 0.8, 0.5) * stars(q + 40.0, 23.0, 0.4, 0.34, px)) * (1.0 - thick * 0.75) * 2.4 * exp(-D * 0.004);
      vec3 r = reflect(v, normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.10))); float f = pow(1.0 - clamp(-v.y, 0.0, 1.0), 3.0);
      c += cHot * (pow(clamp(dot(r, uGiant), 0.0, 1.0), 7.0) * 0.42 * f + pow(clamp(dot(r, uSun), 0.0, 1.0), 60.0) * 1.6) * (0.4 + thick);
      c = mix(c, cFar, smoothstep(160.0, 1000.0, D) * 0.6);
      gl_FragColor = vec4(c, 1.0 - smoothstep(560.0, 1120.0, length(p)));
    }` }));
  m.rotation.x = -Math.PI / 2; m.position.y = MIST; m.renderOrder = 53; m.name = 'mist'; ctx.add(m);
}

const TAIL = { // a flat streak that always turns its side to the camera: head at `position`, tail along `axis`
  vertexShader: /* glsl */`uniform vec3 uAxis; uniform vec2 uSize; varying vec2 vQ; void main() { vQ = position.xy; vec3 w0 = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, w = w0 + uAxis * position.y * uSize.y; vec3 s = normalize(cross(uAxis, w - cameraPosition));
    w += s * position.x * uSize.x * (0.30 + 1.25 * pow(max(position.y, 0.0), 0.7)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
  fragmentShader: /* glsl */`uniform float time, uA, uSpark; uniform vec2 uSize; uniform vec3 cHead, cTail; uniform sampler2D grain; varying vec2 vQ;
    void main() {
      float y = vQ.y, x = vQ.x, w = 1.0 - abs(x), back = clamp(y, 0.0, 1.0); vec2 k = vec2(x * uSize.x * (0.30 + 1.25 * pow(max(y, 0.0), 0.7)), y * uSize.y) / uSize.x;
      float strands = texture2D(grain, vec2(x * 0.9 + 0.3, y * 0.45 - time * 0.10)).g, a = pow(1.0 - back, 1.7) * smoothstep(0.0, 1.0, w) * (0.35 + 1.1 * strands * strands) * step(0.0, y);
      float head = exp(-dot(k, k) * 26.0) * 2.6 + exp(-length(k) * 4.0) * 0.55; vec3 c = mix(cHead, cTail, smoothstep(0.0, 0.45, back)) * a + cHead * head;
      vec2 g = vec2(x * 5.0, y * uSize.y / uSize.x * 5.0 - time * 1.4), id = floor(g); float h = fract(sin(dot(id, vec2(12.7, 78.2))) * 43758.5), r = length(fract(g) - 0.5); // glitter that streams back
      c += cHead * smoothstep(0.22, 0.0, r) * step(0.72, h) * a * uSpark;
      gl_FragColor = vec4(c * uA, 1.0); }` };
export function streak(ctx, { w, len, head, tail, spark = 0, order = 54 }) {
  const g = new THREE.PlaneGeometry(2, 1.22, 8, 24); g.translate(0, 0.39, 0); const u = { time, uA: { value: 0 }, uSpark: { value: spark }, uAxis: { value: new THREE.Vector3(0, 0, 1) }, uSize: { value: new THREE.Vector2(w, len) }, cHead: { value: lin(...head) }, cTail: { value: lin(...tail) }, grain: { value: texture('tex/kit/noise.webp', { srgb: false }) } };
  const m = new THREE.Mesh(g, shader({ ...TAIL, uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.visible = false; m.renderOrder = order; m.name = 'streak'; ctx.add(m);
  return { m, u, show(a) { u.uA.value = a; m.visible = a > 0.002; } };
}
function streaks(ctx, at) {
  // the comet: once a lap, behind the star gate while the road runs towards it, from the left rim of the sky to the right
  const co = streak(ctx, { w: 38, len: 430, head: ['#e8fbff', 2.2], tail: ['#6fa8ff', 1.5], spark: 3.2 }), A = new THREE.Vector3(-80, 215, 690), B = new THREE.Vector3(-420, 262, 560), C = new THREE.Vector3(-860, 170, 60), d = new THREE.Vector3();
  once(ctx, at, [0.215, 0.33], 10, (u) => { if (u < 0) return co.show(0); const v = 1 - u; co.m.position.set(0, 0, 0).addScaledVector(A, v * v).addScaledVector(B, 2 * u * v).addScaledVector(C, u * u); d.copy(A).multiplyScalar(-v).addScaledVector(B, v - u).addScaledVector(C, u).normalize().negate(); co.u.uAxis.value.copy(d); co.show(Math.min(1, u * 8, v * 5)); });
  // now and then a shooting star, never two at once in the same corner
  const rnd = ctx.rng, L = [0, 1].map((i) => ({ s: streak(ctx, { w: 3.2, len: 130, head: i ? ['#ffe2a8', 1.4] : ['#dff6ff', 1.4], tail: i ? ['#ff9a6a', 0.8] : ['#7f9dff', 0.8] }), t: -2 - i * 2.4, a: new THREE.Vector3(), d: new THREE.Vector3() }));
  ctx.onUpdate((dt) => { for (const q of L) { q.t += dt; if (q.t < 0) continue; if (q.t - dt < 0) { const a = rnd.next() * 6.283, h = 240 + rnd.next() * 260; q.a.set(at.x + Math.cos(a) * 700, h, at.z + Math.sin(a) * 700); q.d.set(-Math.sin(a), -0.28 - rnd.next() * 0.3, Math.cos(a)).normalize(); if (rnd.next() < 0.5) { q.d.x *= -1; q.d.z *= -1; } q.s.u.uAxis.value.copy(q.d).negate(); }
    const u = q.t / 1.5; if (u >= 1) { q.t = -3 - rnd.next() * 5; q.s.show(0); continue; } q.s.m.position.copy(q.a).addScaledVector(q.d, u * 420); q.s.show(Math.sin(Math.PI * u) * 0.9); } });
}
