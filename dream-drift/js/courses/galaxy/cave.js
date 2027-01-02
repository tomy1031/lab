// courses/galaxy/cave.js — the asteroid you drive through, and the crystals: every prism bends the view through its facets, holds an inner glow
// and is brightest at its edges.
import * as THREE from 'three';
import { put, rockMaterial, few } from './hero.js';
import { SUN } from './plan.js';
import { CRYSTALS, CAVE } from './crystals.js';

export const HUES = [['#4fd0ff', '#1230c0'], ['#9a6cff', '#3010a8'], ['#ff7f98', '#981468']];

function prism() { // apothem 1, foot at y = -0.12, shoulder 0.74, tip at 1
  const p = [], n = [], R = 1 / Math.cos(Math.PI / 6), at = (i, y) => [Math.cos((i + 0.5) * Math.PI / 3) * R, y, Math.sin((i + 0.5) * Math.PI / 3) * R];
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 3, nx = Math.cos(a), nz = Math.sin(a), A = at(i, -0.12), B = at(i + 1, -0.12), C = at(i + 1, 0.74), D = at(i, 0.74), l = Math.hypot(1, 0.26); for (const v of [A, D, C, A, C, B]) { p.push(...v); n.push(nx, 0, nz); } for (const v of [D, [0, 1, 0], C]) { p.push(...v); n.push(nx * 0.26 / l, 1 / l, nz * 0.26 / l); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
function material(K) {
  const m = new THREE.ShaderMaterial({ fog: false, uniforms: { uSun: { value: SUN }, time: K.U.time }, vertexShader: /* glsl */`attribute vec3 cHi, cLo; attribute float seed; varying vec3 vP, vW, vN, vHi, vLo; varying float vSeed; varying mat3 vInv; varying float vLen;
    void main() { mat3 M = mat3(modelMatrix) * mat3(instanceMatrix); vec3 s2 = vec3(dot(M[0], M[0]), dot(M[1], M[1]), dot(M[2], M[2])); mat3 T = transpose(M); vInv = mat3(T[0] / s2, T[1] / s2, T[2] / s2); vLen = sqrt(s2.x);
      vP = position; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(M * (normal / s2)); vHi = cHi; vLo = cLo; vSeed = seed; gl_Position = projectionMatrix * viewMatrix * w; }`,
  defines: { BOUNCE: K.q0.fine ? 2 : 1 }, fragmentShader: /* glsl */`uniform vec3 uSun; uniform float time; varying vec3 vP, vW, vN, vHi, vLo; varying float vSeed, vLen; varying mat3 vInv;
    float h1(float x) { return fract(sin(x * 91.7 + vSeed * 13.1) * 4375.5); }
    float leave(vec3 p, vec3 d, out float id) { // where a ray inside the prism comes out, and through which face
      float t = 1e4; id = 12.0; for (int i = 0; i < 6; i++) { float a = float(i) * 1.0471976; vec2 q = vec2(cos(a), sin(a)); float s = dot(q, p.xz), ds = dot(q, d.xz), dt = ds * 0.26 + d.y;
        if (ds > 1e-4) { float u = (1.0 - s) / ds; if (u > 2e-3 && u < t) { t = u; id = float(i); } } if (dt > 1e-4) { float u = (1.0 - s * 0.26 - p.y) / dt; if (u > 2e-3 && u < t) { t = u; id = float(i) + 6.0; } } }
      if (d.y < -1e-4) { float u = (-0.12 - p.y) / d.y; if (u > 2e-3 && u < t) { t = u; id = 12.0; } } return t; }
    void main() {
      vec3 n = normalize(vN), v = normalize(vW - cameraPosition), d = vInv * refract(v, n, 0.64), p = vP; float e1 = -9.0, e2 = -9.0, id, g = 0.0, k = 0.62, way = 0.0;
      for (int i = 0; i < 6; i++) { float a = float(i) * 1.0471976, s = dot(vec2(cos(a), sin(a)), vP.xz), tip = s * 0.26 + vP.y, o = max(s - 1.0, tip - 1.0); if (vP.y > 0.74) o = (tip - 1.0) * 3.0; if (o > e1) { e2 = e1; e1 = o; } else if (o > e2) e2 = o; }
      for (int b = 0; b < BOUNCE; b++) { float t = leave(p, d, id); p += d * t; way += min(t * length(d.xz), 3.0); g += k * h1(id + float(b) * 17.0) * (0.72 + 0.28 * cos(p.y * 5.0 + h1(id) * 6.0)); k *= 0.62;
        float a = mod(id, 6.0) * 1.0471976; if (id > 11.5) d.y = -d.y; else { vec3 m = vec3(cos(a), id > 5.5 ? 3.8 : 0.0, sin(a)); m.y *= 0.0; d -= 2.0 * dot(d.xz, m.xz) * m; } }
      float f = pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 4.0), root = 1.0 - smoothstep(-0.1, 0.7, vP.y), edge = smoothstep(-0.07, -0.004, e2);
      vec3 c = mix(vLo * 0.8, vHi, smoothstep(0.12, 0.62, g)) * (0.45 + 1.0 * g) + vHi * vHi * pow(g, 3.0) * 2.6 + mix(vHi, vec3(1.0), 0.5) * root * root * (0.42 + 0.10 * sin(time * 0.9 + vSeed * 40.0)); c *= exp(-way * 0.10);
      c += mix(vHi, vec3(1.0), 0.55) * edge * 0.20; vec3 R = reflect(v, n); c += mix(vec3(0.05, 0.06, 0.28), vec3(0.62, 0.70, 1.0), smoothstep(-0.3, 0.9, R.y)) * (0.07 + f * 0.9) + vec3(1.0, 0.88, 0.66) * pow(max(dot(R, uSun), 0.0), 50.0) * 1.6;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  m.userData.linearOut = true; return m;
}
/** bundles of crystals: spots [x, y, z, direction x, y, z, size, colour] */
export function crystals(K, spots) {
  const rng = K.rng, up = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), E = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = [], hi = [], lo = [], seed = [], lite = few(K), c = new THREE.Color();
  for (const [x, y, z, dx, dy, dz, s, col] of spots) {
    const n = Math.round((lite ? 3 : 5) + rng.next() * (lite ? 2 : 5)); D.set(dx, dy + 0.25, dz).normalize();
    for (let i = 0; i < n; i++) {
      const lean = i === 0 ? 0.1 : 0.32 + rng.next() * 0.5, a = i * 2.4 + rng.next(), L = s * (i === 0 ? 1.1 : 0.42 + rng.next() * 0.5), w = L * (i === 0 ? 0.13 : 0.10 + rng.next() * 0.09) + 0.08; E.set(Math.cos(a), 0, Math.sin(a)).applyQuaternion(q.setFromUnitVectors(up, D)); const dir = D.clone().multiplyScalar(Math.cos(lean)).addScaledVector(E, Math.sin(lean));
      q.setFromUnitVectors(up, dir).multiply(q2.setFromAxisAngle(up, rng.next() * 6)); M.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z).addScaledVector(E, i === 0 ? 0 : s * 0.13).addScaledVector(D, -0.3), q, new THREE.Vector3(w, L, w * (0.8 + rng.next() * 0.35))));
      const H = HUES[rng.next() < 0.86 ? col : (col + 1) % 3]; c.set(H[0]).offsetHSL((rng.next() - 0.5) * 0.04, 0, 0); hi.push(c.r, c.g, c.b); c.set(H[1]); lo.push(c.r, c.g, c.b); seed.push(rng.next());
    }
  }
  const g = prism(); g.setAttribute('cHi', new THREE.InstancedBufferAttribute(new Float32Array(hi), 3)); g.setAttribute('cLo', new THREE.InstancedBufferAttribute(new Float32Array(lo), 3)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 1));
  const m = new THREE.InstancedMesh(g, material(K), M.length); M.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere(); m.name = 'crystals'; return K.add(m);
}

export function buildCave(ctx, K, more = []) {
  put(K, 'cave', 'asteroid', [{ x: 0, y: 0, z: 0, s: 1, ry: 0 }], { to: [few(K) ? 90 : 230, Infinity], mat: rockMaterial(K, 0.6), tint: false });
  crystals(K, [...CRYSTALS.map((c) => [...c.slice(0, 6), c[6] * 1.35, c[7]]), ...more]);
  // the sun through the window in the roof
  const h = 34, g = new THREE.CylinderGeometry(8.2, 9.4, h, 28, 1, true); g.translate(0, h / 2 - 11, 0); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ fog: false, transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending, uniforms: { time: K.U.time }, vertexShader: 'varying vec3 vN, vV; varying vec2 vU; void main() { vU = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vV = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float time; varying vec3 vN, vV; varying vec2 vU; void main() { float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.4), s = 0.75 + 0.25 * sin(vU.x * 44.0 + sin(vU.x * 13.0) * 3.0 + time * 0.12); gl_FragColor = vec4(vec3(1.0, 0.80, 0.52) * f * s * smoothstep(0.0, 0.25, vU.y) * smoothstep(1.0, 0.55, vU.y) * 0.34, 1.0); }' }));
  m.position.set(...CAVE.win); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SUN); m.renderOrder = 6; m.name = 'sunbeam'; K.add(m);
}
