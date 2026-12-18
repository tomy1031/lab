// js/env.js — sky, light and fog. One sky dome always sits around the camera; its colours, sun and the
// broken ring 「天環」 are a blend between the current planet's look and deep space (during a flight).
// The sun, the ring and a planet's own stars are fixed to the planet: walk around a tiny planet and the
// sunset comes round again (the sky turns with the planet, the camera never turns on its own).
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const C = (h) => new THREE.Color(h);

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
  top: '#070a22', horizon: '#1a1440', bottom: '#04050f', nebula: 1, sunSize: 0,
  hemiSky: '#8c9ad8', hemiGround: '#2a2448', hemi: 1.1, light: '#fff3e0', lightInt: 1.0, lightDir: V(0.4, 0.7, 0.3), fog: '#070a22', fogDensity: 0,
});

const vert = `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const frag = `
uniform vec3 uTop, uHorizon, uBottom, uSunColor;
uniform vec3 uSunDir;      // world space
uniform float uSunSize, uRing, uRingGlow, uNebula, uTime, uGlow;
uniform mat3 uPlanetRot;   // world -> planet
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 col = mix(uBottom, uHorizon, smoothstep(-0.55, 0.02, y));
  col = mix(col, uTop, smoothstep(0.0, 0.75, y + 0.04));
  // sun: a soft disc and a wide glow toward it
  float s = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(s, 4.0) * uGlow * 0.5 + pow(s, 12.0) * uGlow + pow(s, 64.0) * 0.4) * step(0.001, uSunSize);
  col = mix(col, uSunColor * 1.25, smoothstep(cos(uSunSize * 0.75), cos(uSunSize * 0.55), s) * step(0.001, uSunSize));
  // nebula band (space)
  if (uNebula > 0.0) {
    float b = exp(-pow(dot(d, normalize(vec3(0.3, 0.8, -0.5))) * 3.0, 2.0));
    float n = 0.5 + 0.5 * sin(d.x * 7.0 + sin(d.z * 5.0) * 2.0) * sin(d.y * 6.0 + d.x * 3.0);
    col += uNebula * b * mix(vec3(0.2, 0.1, 0.3), vec3(0.1, 0.16, 0.32), n);
  }
  // 天環: a broken white ring across the planet's sky
  if (uRing > 0.0) {
    vec3 ld = uPlanetRot * d;
    vec3 ax = normalize(vec3(0.25, 0.35, 1.0));
    float band = abs(dot(ld, ax));
    float a = atan(ld.y, ld.x - 0.2);
    float seg = fract(a * 7.0);
    float frag = step(0.18, seg) * step(seg, 0.86) * step(0.25, hash(vec2(floor(a * 7.0), 3.0)));
    float r = (1.0 - smoothstep(0.012, 0.03, band)) * frag;
    float halo = (1.0 - smoothstep(0.0, 0.09, band)) * 0.18;
    vec3 rc = mix(vec3(1.0, 0.98, 0.95), vec3(0.45, 0.8, 1.0), uRingGlow);
    col = mix(col, rc * (1.0 + uRingGlow * 0.6), uRing * (r * 0.85 + halo * frag));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export class Sky {
  constructor(scene) {
    this.u = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunSize: { value: 0 },
      uRing: { value: 0 }, uRingGlow: { value: 0 }, uNebula: { value: 0 }, uGlow: { value: 0.25 }, uTime: { value: 0 }, uPlanetRot: { value: new THREE.Matrix3() },
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);
    // far stars of deep space (fixed to the world, follow the camera)
    this.space = starPoints(1600, 880, 0.9, 11);
    scene.add(this.space);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    scene.add(this.hemi, this.sun, this.sun.target);
    this.fog = new THREE.FogExp2(0x000000, 0);
    scene.fog = this.fog;
    this.state = envState();
    this.spaceAmt = 1;
  }
  // q: the planet's world quaternion (or identity in space)
  apply(env, q, camPos, spaceStars = 0) {
    const u = this.u;
    u.uTop.value.copy(env.top); u.uHorizon.value.copy(env.horizon); u.uBottom.value.copy(env.bottom);
    u.uSunColor.value.copy(env.sunColor); u.uSunSize.value = env.sunSize;
    u.uSunDir.value.copy(env.sunDir).applyQuaternion(q);
    u.uRing.value = env.ring; u.uRingGlow.value = env.ringGlow; u.uNebula.value = env.nebula; u.uGlow.value = env.glow;
    u.uPlanetRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q.clone().invert()));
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
export function starPoints(n, radius, size, seed = 1, colorFn) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ord = new Float32Array(n), sz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    pos[i * 3] = Math.cos(a) * r * radius; pos[i * 3 + 1] = z * radius; pos[i * 3 + 2] = Math.sin(a) * r * radius;
    const c = colorFn ? colorFn(rnd, i) : new THREE.Color().setHSL(0.55 + rnd() * 0.15, 0.4 * rnd(), 0.75 + rnd() * 0.25);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    ord[i] = i; sz[i] = size * (0.6 + rnd() * rnd() * 2.2);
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
