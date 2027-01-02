// courses/coral/water.js — everything that makes it water: the net of light on all things, the surface overhead, shafts of
// sunlight, floating motes and rising bubbles.
import * as THREE from 'three';
import { makeRng } from '../../engine/util.js';
import { SURFACE } from './place.js';

// The net of light (caustics): two layers of crossing waves that bend each other; light gathers where they cancel out. Mean 1.
const NET = /* glsl */`
float seaNet(vec2 p, float t) {
  vec2 q = p * 0.55; float c1 = 9.0, c2 = 9.0;
  q = vec2(0.8 * q.x - 0.6 * q.y, 0.6 * q.x + 0.8 * q.y) * 1.18 + vec2(1.7, -2.3);
  vec2 w = q + 0.75 * sin(q.yx * vec2(0.9, 1.0) + t * vec2(0.8, -0.7)) + 0.35 * sin(q.yx * vec2(2.1, 1.9) + t * vec2(-0.6, 0.5));
  c1 = abs(sin(w.x) + sin(w.y));
  q = vec2(0.8 * q.x - 0.6 * q.y, 0.6 * q.x + 0.8 * q.y) * 1.18 + vec2(1.7, -2.3);
  w = q + 0.75 * sin(q.yx * vec2(0.9, 1.0) + t * vec2(0.8, -0.7) + vec2(1.0, 2.0)) + 0.35 * sin(q.yx * vec2(2.1, 1.9) + t * vec2(-0.6, 0.5));
  c2 = abs(sin(w.x) + sin(w.y));
  return exp(-min(c1, c2 * 1.15) * 4.2) * 1.8 + exp(-max(c1, c2) * 2.4) * 2.5;
}`;
// It falls on everything the sun reaches, racers included, so it sits in three's own lighting code: the colour of the sun is
// multiplied by the net where it arrives. The strength travels in a spare number of the shared air uniform (track/sky.js writes 0
// there for every other course), so other courses only pay for one comparison.
{
  const S = THREE.ShaderChunk, at = 'light.color = directionalLight.color;';
  if (S.lights_pars_begin.includes(at)) S.lights_pars_begin = `#if defined( USE_FOG ) && NUM_DIR_LIGHTS > 0\n${NET}\n#endif\n` + S.lights_pars_begin.replace(at, `${at}
		#ifdef USE_FOG
		if ( ddAir[5].w > 0.0 ) { // follow the sunbeam up to the surface: the net slides over upright things as it should
			vec3 wp = vFogRay + cameraPosition; float D = length( vFogRay );
			vec2 at = wp.xz - ddAir[4].xz / ddAir[4].y * ( wp.y - ddAir[6].w );
			light.color *= mix( 1.0, 0.42 + 0.58 * seaNet( at, ddAir[9].w ), ddAir[5].w * ( 1.0 - smoothstep( 60.0, 150.0, D ) ) );
		}
		#endif`);
}
export function lightNet(strength = 1) { const a = THREE.ShaderLib.standard.uniforms.ddAir.value; a[23] = strength; a[27] = SURFACE; }

const head = { vert: '#include <common>\n#include <fog_pars_vertex>\n', frag: '#include <common>\n#include <fog_pars_fragment>\n' }, tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n';
function glass(K, uniforms, vertexShader, fragmentShader, o = {}) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms, uT: K.U.time }, vertexShader: head.vert + vertexShader, fragmentShader: head.frag + fragmentShader, transparent: true, depthWrite: false, fog: true, ...o });
  m.userData.linearOut = true; return m;
}

/** the surface seen from below: a sheet that goes with the camera, its waves stay where they are */
export function surface(K) {
  const g = new THREE.CircleGeometry(300, 48); g.rotateX(Math.PI / 2);
  const m = glass(K, { uSun: { value: K.ctx.sunDir } }, /* glsl */`varying vec3 vW;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`varying vec3 vW; uniform vec3 uSun; uniform float uT; ${NET}
    void main() {
      vec3 v = vW - cameraPosition; float D = length(v); vec3 d = v / D;
      float n = seaNet(vW.xz * 0.22, uT * 0.8), big = 0.5 + 0.5 * sin(vW.x * 0.05 + sin(vW.z * 0.07 + uT * 0.3) * 2.0 + uT * 0.4);
      float up = smoothstep(0.12, 0.9, d.y), sun = pow(max(dot(d, uSun), 0.0), 10.0);     // a bright window overhead, dark blue mirror at a flat angle
      vec3 c = mix(vec3(0.01, 0.22, 0.42), vec3(0.10, 0.62, 0.80), up) + vec3(0.35, 0.75, 0.80) * n * (0.12 + 0.36 * up) * (0.6 + 0.6 * big) + vec3(1.0, 1.0, 0.9) * sun * (0.5 + 0.7 * n);
      gl_FragColor = vec4(c, 1.0 - smoothstep(110.0, 280.0, D));` + tail + '}');
  const s = new THREE.Mesh(g, m); s.name = 'coral-surface'; s.frustumCulled = false; s.renderOrder = 60; s.position.y = SURFACE; K.add(s);
  K.every((dt, t, cam) => { s.position.x = cam.position.x; s.position.z = cam.position.z; });
}

/** shafts of light standing in the water. spots { x, z, w (width), k (strength) } */
export function shafts(K, spots, { color = [0.55, 0.95, 0.9], strength = 0.32 } = {}) {
  const q = new THREE.PlaneGeometry(1, 1, 1, 6), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', q.attributes.position); g.setIndex(q.index);
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s, i) => [s.x, s.z, s.w ?? 5, s.k ?? 1])), 4));
  const m = glass(K, { uSun: { value: K.ctx.sunDir }, uC: { value: new THREE.Vector3(...color).multiplyScalar(strength) } }, /* glsl */`attribute vec4 iA; uniform vec3 uSun; uniform float uT; varying vec2 vQ; varying float vK;
    void main() {
      vec3 top = vec3(iA.x, ${SURFACE.toFixed(1)}, iA.y), ax = normalize(uSun), at = top - ax * (0.5 - position.y) * 58.0;
      vec3 side = normalize(cross(ax, cameraPosition - at)); at += side * position.x * iA.z * (1.0 + (0.5 - position.y) * 0.5);
      vQ = vec2(position.x * 2.0, 0.5 - position.y); float D = distance(cameraPosition.xz, at.xz); vK = iA.w * smoothstep(5.0, 22.0, D) * (1.0 - smoothstep(110.0, 190.0, D)) * (0.55 + 0.45 * sin(uT * 0.5 + iA.x * 0.7 + iA.y));
      vec4 mvPosition = viewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`varying vec2 vQ; varying float vK; uniform vec3 uC; uniform float uT;
    void main() { float x = vQ.x, e = 1.0 - x * x; float s = e * e * (0.6 + 0.4 * sin(x * 9.0 + uT * 0.35) * sin(x * 17.0 - uT * 0.23)); gl_FragColor = vec4(uC * s * vK * smoothstep(0.0, 0.1, vQ.y) * smoothstep(1.0, 0.25, vQ.y), 1.0);` + tail + '}', { blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const s = new THREE.Mesh(g, m); s.name = 'coral-shafts'; s.frustumCulled = false; s.renderOrder = 62; K.add(s);
  const h = () => {}; h.quality = (L) => { g.instanceCount = Math.ceil(spots.length * (L.fine ? 1 : 0.35)); s.visible = L.name !== 'vr'; }; K.every(h); h.quality(K.q);
}

/** specks that hang in the water round the camera: they show the speed */
export function motes(K, n = 420) {
  const rng = makeRng(8), g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = rng.next();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
  const m = glass(K, {}, /* glsl */`attribute vec4 iA; uniform float uT; varying vec3 vQ;
    void main() {
      vec3 box = vec3(56.0, 26.0, 56.0), p = iA.xyz * box + vec3(sin(uT * 0.3 + iA.w * 40.0), 0.35 * uT * (0.3 + iA.w), cos(uT * 0.26 + iA.w * 60.0)) * vec3(1.2, 1.0, 1.2);
      p = mod(p - cameraPosition, box) - box * 0.5; float D = length(p), r = 0.022 + 0.05 * iA.w * iA.w;
      vec4 mvPosition = viewMatrix * vec4(p + cameraPosition, 1.0); mvPosition.xy += position.xy * r; vQ = vec3(position.xy, smoothstep(2.5, 6.0, D) * smoothstep(28.0, 14.0, D));
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`varying vec3 vQ; void main() { float r = dot(vQ.xy, vQ.xy); if (r > 1.0) discard; gl_FragColor = vec4(vec3(0.75, 1.0, 0.95), (1.0 - r) * 0.55 * vQ.z);` + tail + '}');
  const s = new THREE.Mesh(g, m); s.name = 'coral-motes'; s.frustumCulled = false; s.renderOrder = 64; K.add(s);
  const h = () => {}; h.quality = (L) => { g.instanceCount = Math.ceil(n * L.soft); }; K.every(h); h.quality(K.q);
}

/** columns of bubbles. spots { x, y, z, n: how many at once, r: width of the column, h: height, s: size, v: speed } */
export function bubbles(K, spots) {
  const rng = makeRng(4), A = [], B = [];
  for (const s of spots) for (let i = 0; i < (s.n ?? 14); i++) { A.push(s.x, s.y, s.z, rng.next()); B.push(s.r ?? 0.5, s.h ?? SURFACE - s.y, (s.s ?? 0.16) * (0.4 + rng.next() * rng.next() * 1.8), (s.v ?? 2.4) * (0.8 + rng.next() * 0.5)); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
  const m = glass(K, {}, /* glsl */`attribute vec4 iA, iB; uniform float uT; varying vec3 vQ;
    void main() {
      float u = fract(iA.w * 7.31 + uT * iB.w / iB.y), a = iA.w * 91.0, w = iB.x * (0.35 + u * 1.4), r = iB.z * (0.5 + 0.9 * u) * smoothstep(0.0, 0.02, u) * smoothstep(1.0, 0.985, u);
      vec3 p = iA.xyz + vec3(cos(a) * w * fract(iA.w * 13.7) + 0.22 * sin(uT * 2.6 + a), u * iB.y, sin(a) * w * fract(iA.w * 13.7) + 0.22 * cos(uT * 2.2 + a));
      vec4 mvPosition = viewMatrix * vec4(p, 1.0); mvPosition.xy += position.xy * r * vec2(1.0 + 0.10 * sin(uT * 7.0 + a), 1.0 - 0.10 * sin(uT * 7.0 + a)); vQ = vec3(position.xy, smoothstep(1.2, 4.0, -mvPosition.z) * smoothstep(170.0, 90.0, -mvPosition.z));
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`varying vec3 vQ;
    void main() { float r = length(vQ.xy); if (r > 1.0) discard; vec3 n = vec3(vQ.xy, sqrt(1.0 - r * r)); float rim = pow(r, 3.5) * smoothstep(1.0, 0.93, r), hi = smoothstep(0.93, 0.985, dot(n, normalize(vec3(-0.4, 0.65, 0.65)))), lo = smoothstep(0.90, 1.0, dot(n, normalize(vec3(0.45, -0.6, 0.66)))) * 0.4;
      gl_FragColor = vec4(vec3(0.62, 0.95, 1.0) * (0.55 + 0.5 * rim) + hi * 1.4 + lo * 0.5, (0.10 + 0.75 * rim + hi + lo) * vQ.z);` + tail + '}');
  const s = new THREE.Mesh(g, m); s.name = 'coral-bubbles'; s.frustumCulled = false; s.renderOrder = 63; K.add(s);
  const n = A.length / 4, h = () => {}; h.quality = (L) => { g.instanceCount = Math.ceil(n * (L.fine ? 1 : 0.5)); }; K.every(h); h.quality(K.q);
}

/** soft light round lamps and pearls. spots { x, y, z, r, c, k } */
export function halos(K, spots) {
  const col = new THREE.Color(), A = [], C = []; for (const s of spots) { A.push(s.x, s.y, s.z, s.r); col.set(s.c); C.push(col.r * (s.k ?? 0.5), col.g * (s.k ?? 0.5), col.b * (s.k ?? 0.5)); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(C), 3));
  const m = glass(K, {}, /* glsl */`attribute vec4 iA; attribute vec3 iC; varying vec2 vQ; varying vec3 vC;
    void main() { vec4 mvPosition = viewMatrix * vec4(iA.xyz, 1.0); float D = -mvPosition.z; mvPosition.xyz *= 1.0 - min(iA.w * 0.35, D * 0.3) / max(D, 0.5); mvPosition.xy += position.xy * iA.w; vQ = position.xy; vC = iC * smoothstep(iA.w * 0.5, iA.w * 2.0, D) * (1.0 - smoothstep(120.0, 220.0, D)); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`varying vec2 vQ; varying vec3 vC; void main() { float r = 1.0 - min(1.0, length(vQ)); gl_FragColor = vec4(vC * (r * r * 0.55 + pow(r, 6.0) * 0.8), 1.0);` + tail + '}', { blending: THREE.AdditiveBlending });
  const s = new THREE.Mesh(g, m); s.name = 'coral-halos'; s.frustumCulled = false; s.renderOrder = 61; K.add(s); return s;
}
