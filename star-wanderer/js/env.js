// js/env.js — sky, light and fog. One sky dome always sits around the camera; its colours, sun and the
// broken ring 「天環」 are a blend between the current planet's look and deep space (during a flight).
// The sun, the ring and a planet's own stars are fixed to the planet: walk around a tiny planet and the
// sunset comes round again (the sky turns with the planet, the camera never turns on its own).
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const C = (h) => new THREE.Color(h);
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _e = new THREE.Euler();

// an "environment" is plain data so it can be blended
export function envState(o = {}) {
  return {
    top: C(o.top ?? '#0a0d26'), horizon: C(o.horizon ?? '#26204a'), bottom: C(o.bottom ?? '#05060f'),
    sunDir: (o.sunDir ?? V(0.3, 0.4, -1)).clone().normalize(), sunColor: C(o.sunColor ?? '#ffffff'), sunSize: o.sunSize ?? 0,
    ring: o.ring ?? 0, ringGlow: o.ringGlow ?? 0, nebula: o.nebula ?? 0, glow: o.glow ?? 0.25,
    hemiSky: C(o.hemiSky ?? '#8899cc'), hemiGround: C(o.hemiGround ?? '#332a40'), hemi: o.hemi ?? 0.9,
    light: C(o.light ?? '#ffffff'), lightInt: o.lightInt ?? 1.2, lightDir: (o.lightDir ?? o.sunDir ?? V(0.3, 0.6, -0.5)).clone().normalize(),
    fog: C(o.fog ?? '#000000'), fogDensity: o.fogDensity ?? 0,
  };
}
export function copyEnv(dst, src) {
  for (const k of Object.keys(src)) {
    if (src[k] && src[k].copy) dst[k].copy(src[k]); else dst[k] = src[k];
  }
  return dst;
}
export function lerpEnv(dst, a, b, t) {
  for (const k of Object.keys(a)) {
    const x = a[k], y = b[k];
    if (x && x.isColor) dst[k].copy(x).lerp(y, t);
    else if (x && x.isVector3) dst[k].copy(x).lerp(y, t).normalize();
    else dst[k] = x + (y - x) * t;
  }
  return dst;
}

export const SPACE = envState({
  top: '#0a0e2c', horizon: '#141338', bottom: '#080a20', nebula: 1, sunSize: 0,
  hemiSky: '#8c9ad8', hemiGround: '#2a2448', hemi: 1.1, light: '#fff3e0', lightInt: 1.0, lightDir: V(0.4, 0.7, 0.3), fog: '#070a22', fogDensity: 0,
});

const vert = `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
// the sky's colour in a world direction: also what the lake of みずかがみ星 mirrors
export const SKY_GLSL = `
uniform vec3 uTop, uHorizon, uBottom, uSunColor;
uniform vec3 uSunDir;      // world space
uniform float uSunSize, uGlow;
vec3 skyBase(vec3 d) {
  float y = d.y;
  vec3 col = mix(uBottom, uHorizon, smoothstep(-0.55, 0.02, y));
  col = mix(col, uTop, smoothstep(0.0, 0.75, y + 0.04));
  // sun: a wide glow toward it, and a disc that is always the brightest thing in the sky
  float s = max(dot(d, uSunDir), 0.0), on = smoothstep(0.0, 0.025, uSunSize);
  col += uSunColor * (pow(s, 4.0) * uGlow * 0.5 + pow(s, 12.0) * uGlow + pow(s, 64.0) * 0.4 + pow(s, 420.0) * 0.6) * on;
  vec3 disc = max(col, pow(uSunColor, vec3(0.2)) * 1.06);
  return mix(col, disc, smoothstep(cos(uSunSize * 0.8), cos(uSunSize * 0.62), s) * on);
}`;
const NOISE_GLSL = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`;
const frag = `
uniform float uRing, uRingGlow, uNebula;
uniform mat3 uPlanetRot;   // world -> planet
uniform mat3 uGalaxyRot;   // world -> galaxy
uniform samplerCube uGalaxy;
varying vec3 vDir;
${SKY_GLSL}
${NOISE_GLSL}
float n1(float x) { float i = floor(x), f = fract(x); return mix(hash(vec2(i, 1.7)), hash(vec2(i + 1.0, 1.7)), f * f * (3.0 - 2.0 * f)); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(vDir);
  vec3 col = skyBase(d);
  if (uNebula > 0.0) { // the river of stars across deep space (baked once, see bakeGalaxy)
    vec3 g = textureCube(uGalaxy, uGalaxyRot * d).rgb;
    col += uNebula * (g * g * 1.5 + (hash(gl_FragCoord.xy) - 0.5) * 0.006);
  }
  // 天環: what is left of the ring that went round ユラ — thin bands of ice dust, worn through in places.
  // (the larger pieces are real things: see the shards in stars/wind.js.) uRingGlow mends it with blue light.
  if (uRing > 0.0) {
    vec3 ld = uPlanetRot * d;
    float b = dot(ld, RING_AX) / 0.085;
    if (abs(b) < 1.6) {
      float a = atan(dot(ld, RING_V), dot(ld, RING_U)) * 6.0;
      float worn = n2(vec2(a * 1.1 + b * 0.5, b * 0.7)) * 0.5 + n2(vec2(a * 3.7 + 9.0, b * 1.9 + a)) * 0.3 + n2(vec2(a * 11.0, b * 5.0)) * 0.2;
      float edge = 0.34 + 0.12 * abs(b);
      float here = mix(smoothstep(edge, edge + 0.3, worn), 1.0, uRingGlow * 0.85);
      float w = b + (n1(a * 2.2 + 30.0) - 0.5) * 0.12;
      float body = smoothstep(1.0, 0.82, abs(w));
      float bands = 0.45 + 0.35 * n1(w * 9.0 + 50.0) + 0.3 * n1(w * 31.0);
      bands *= 1.0 - 0.75 * smoothstep(0.05, 0.0, abs(w - 0.22)) - 0.5 * smoothstep(0.04, 0.0, abs(w + 0.45));
      vec2 gq = vec2(a * 62.0, w * 32.0); float grain = step(0.988, hash(floor(gq))) * smoothstep(0.5, 0.1, length(fract(gq) - 0.5)) * here;
      float halo = exp(-w * w * 3.0) * 0.16;
      vec3 rc = mix(vec3(0.86, 0.86, 0.95), vec3(0.42, 0.78, 1.0), uRingGlow);
      col = mix(col, rc * (0.9 + uRingGlow * 0.35), uRing * here * body * bands * 0.62);
      col += rc * uRing * (halo * here + grain * body * 0.7);
    }
  }
  gl_FragColor = vec4(col, 1.0);
}`
  .replace('RING_AX', 'vec3(0.2297, 0.3215, 0.9186)').replace('RING_U', 'vec3(0.9701, 0.0, -0.2425)').replace('RING_V', 'vec3(-0.0780, 0.9468, -0.3119)');
export const RING_AXIS = new THREE.Vector3(0.25, 0.35, 1).normalize(); // the ring's axis in the planet's frame

// ---------- the galaxy of deep space: painted once into a cube map, so each frame only looks it up ----------
// In its own frame the band lies along y = 0 and its bright heart is toward -z.
const galaxyFrag = `
varying vec3 vDir;
${NOISE_GLSL}
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vn(p); p = p * 2.03 + 11.3; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float warp = fbm(d * 2.2 + 4.0) - 0.5;
  float lat = d.y + warp * 0.34;
  float heart = pow(max(0.0, dot(d, vec3(0.0, 0.0, -1.0))), 5.0);
  float width = 0.17 + heart * 0.13;
  float band = exp(-lat * lat / (width * width));
  float cloud = fbm(d * 4.2 + warp * 2.0);
  float lane = smoothstep(0.42, 0.66, fbm(d * vec3(5.0, 9.0, 5.0) + 20.0)) * exp(-pow(lat / (width * 0.62), 2.0));
  float dens = band * (0.25 + 1.25 * smoothstep(0.25, 0.75, cloud));
  vec3 col = mix(vec3(0.10, 0.17, 0.42), vec3(0.42, 0.34, 0.62), smoothstep(0.3, 0.7, fbm(d * 3.0 + 40.0)));
  col = mix(col, vec3(0.92, 0.62, 0.42), heart * 0.8);
  col *= dens * (0.5 + heart * 0.35);
  // rose and teal clouds a little off the band
  float rose = smoothstep(0.56, 0.8, fbm(d * 3.4 + 70.0)) * exp(-pow(lat / 0.42, 2.0));
  float teal = smoothstep(0.55, 0.8, fbm(d * 2.6 + 90.0)) * exp(-pow(lat / 0.6, 2.0));
  col += rose * vec3(0.42, 0.10, 0.26) * 0.75 + teal * vec3(0.03, 0.20, 0.28) * 0.7;
  col *= 1.0 - lane * 0.82;
  col += vec3(0.020, 0.022, 0.060) * (0.4 + fbm(d * 1.7 + 7.0));
  // star grain: far too many to count, thickest in the band
  vec3 q = d * 210.0; vec3 id = floor(q);
  float h = hash3(id); float r = length(fract(q) - 0.5);
  col += step(1.0 - 0.02 - dens * 0.09, h) * smoothstep(0.5, 0.05, r) * mix(vec3(0.6, 0.75, 1.0), vec3(1.0, 0.85, 0.7), hash3(id + 5.0)) * (0.25 + 0.5 * hash3(id + 9.0)) * (1.0 - lane * 0.7);
  gl_FragColor = vec4(sqrt(clamp(col, 0.0, 1.0)), 1.0); // sqrt: finer steps in the dark (the sky squares it)
}`;
export function bakeGalaxy(renderer, size = 512) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const scene = new THREE.Scene(), cam = new THREE.CubeCamera(0.1, 10, rt);
  const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: galaxyFrag, side: THREE.BackSide, depthTest: false, depthWrite: false }));
  scene.add(m);
  cam.update(renderer, scene);
  m.geometry.dispose(); m.material.dispose();
  return rt.texture;
}

export class Sky {
  constructor(scene) {
    this.u = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunSize: { value: 0 },
      uRing: { value: 0 }, uRingGlow: { value: 0 }, uNebula: { value: 0 }, uGlow: { value: 0.25 }, uPlanetRot: { value: new THREE.Matrix3() },
      uGalaxy: { value: null }, uGalaxyRot: { value: new THREE.Matrix3() },
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);
    // far stars of deep space (fixed to the world, follow the camera)
    this.space = starPoints(1500, 880, 1.15, 11, null, (rnd) => (rnd() < 0.05 ? 2.2 + rnd() * 1.6 : 1));
    scene.add(this.space);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    scene.add(this.hemi, this.sun, this.sun.target);
    this.fog = new THREE.FogExp2(0x000000, 0);
    scene.fog = this.fog;
    this.state = envState();
    this.galaxyBase = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.5, 0.35, 0.95));
    this.galaxyTurns = true;
  }
  // the galaxy turns so that its heart glows ahead, a little above the way you fly (dir: horizontal, unit;
  // look: [up, sideways, lean] — a different sky on the way to each star)
  aimGalaxy(dir, look = [0.24, -0.2, 0.62]) {
    const m = _m.makeRotationY(Math.atan2(-dir.x, -dir.z)).multiply(_m2.makeRotationFromEuler(_e.set(...look)));
    this.u.uGalaxyRot.value.setFromMatrix4(m.invert());
    this.galaxyTurns = false;
  }
  // over a planet at night the band turns with the planet like everything else up there; after a flight it stays
  // where it was (q: the planet's quaternion)
  landGalaxy(q) {
    if (!this.galaxyTurns) this.galaxyBase.setFromMatrix3(this.u.uGalaxyRot.value).multiply(_m.makeRotationFromQuaternion(q));
    this.galaxyTurns = true;
  }
  // q: the planet's world quaternion (or identity in space)
  apply(env, q, camPos, spaceStars = 0) {
    const u = this.u;
    u.uTop.value.copy(env.top); u.uHorizon.value.copy(env.horizon); u.uBottom.value.copy(env.bottom);
    u.uSunColor.value.copy(env.sunColor); u.uSunSize.value = env.sunSize;
    u.uSunDir.value.copy(env.sunDir).applyQuaternion(q);
    u.uRing.value = env.ring; u.uRingGlow.value = env.ringGlow; u.uNebula.value = env.nebula; u.uGlow.value = env.glow;
    u.uPlanetRot.value.setFromMatrix4(_m.makeRotationFromQuaternion(q).transpose());
    if (this.galaxyTurns && env.nebula > 0) u.uGalaxyRot.value.setFromMatrix4(_m2.copy(this.galaxyBase).multiply(_m.makeRotationFromQuaternion(q).transpose()));
    this.dome.position.copy(camPos);
    this.space.position.copy(camPos);
    this.space.material.uniforms.uAlpha.value = spaceStars;
    this.space.visible = spaceStars > 0.01;
    this.hemi.color.copy(env.hemiSky); this.hemi.groundColor.copy(env.hemiGround); this.hemi.intensity = env.hemi;
    this.sun.color.copy(env.light); this.sun.intensity = env.lightInt;
    this.sun.position.copy(env.lightDir).applyQuaternion(q).multiplyScalar(50).add(camPos);
    this.sun.target.position.copy(camPos);
    this.fog.color.copy(env.fog); this.fog.density = env.fogDensity;
  }
}

// a cloud of star points on a sphere; `order` lets a planet reveal them one by one (uCount)
export function starPoints(n, radius, size, seed = 1, colorFn = null, sizeFn = null) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ord = new Float32Array(n), sz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    pos[i * 3] = Math.cos(a) * r * radius; pos[i * 3 + 1] = z * radius; pos[i * 3 + 2] = Math.sin(a) * r * radius;
    const c = colorFn ? colorFn(rnd, i) : new THREE.Color().setHSL(0.55 + rnd() * 0.15, 0.4 * rnd(), 0.75 + rnd() * 0.25);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    ord[i] = i; sz[i] = size * (0.6 + rnd() * rnd() * 2.2) * (sizeFn ? sizeFn(rnd) : 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('order', new THREE.BufferAttribute(ord, 1));
  g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: 1 }, uCount: { value: n + 1 }, uTime: { value: 0 }, uPx: { value: 1 } },
    vertexShader: `attribute float order; attribute float size; attribute vec3 color; uniform float uCount, uTime, uPx; varying vec3 vC; varying float vA;
      void main() { vC = color; float on = clamp(uCount - order, 0.0, 1.0); vA = on * (0.75 + 0.25 * sin(uTime * 2.0 + order * 1.7));
        vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_Position.z = gl_Position.w * 0.99999; gl_PointSize = size * uPx * (0.6 + on * 0.4) * 2.0; }`,
    fragmentShader: `uniform float uAlpha; varying vec3 vC; varying float vA;
      void main() { vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = smoothstep(0.5, 0.0, d); a = a * a; gl_FragColor = vec4(vC * (1.0 + a), a * vA * uAlpha); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = -9;
  return p;
}
