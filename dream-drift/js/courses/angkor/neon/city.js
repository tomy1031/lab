// courses/angkor/neon/city.js — what the year 2099 has put round the old temples, always at a distance from them: a city on the horizon,
// traffic in the sky, a lotus of light over Srah Srang, and the naga of light that circles the moat.
import * as THREE from 'three';
import { makeRng } from '../../../engine/util.js';
import { boardTexture } from '../../khmer.js';
import { geometry } from '../models.js';
import * as P from '../plan.js';
import { edges, tubes } from './edges.js';

const FOGV = '#include <common>\n#include <fog_pars_vertex>\n', FOGF = '#include <common>\n#include <fog_pars_fragment>\n';
/** a shader whose colours are linear light; glow: adds itself to what lies behind it */
export const shader = ({ glow = true, ...o }) => {
  const m = new THREE.ShaderMaterial({ fog: true, ...(glow ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } : {}), ...o, defines: { ...(glow ? { DD_ADDITIVE: '' } : {}), ...o.defines }, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...o.uniforms },
    vertexShader: FOGV + o.vertexShader, fragmentShader: FOGF + o.fragmentShader.replace(/\}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}') });
  m.userData.linearOut = true; return m;
};
const show = (K, g, m, name, order = 3) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; return K.add(o); };
const instanced = (quad, attrs, n) => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; for (const k of ['position', 'normal', 'uv']) if (quad.attributes[k]) g.setAttribute(k, quad.attributes[k]); for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s)); g.instanceCount = n; return g; };
const C0 = [-50, -55];                            // the middle of the course

/** towers with lit windows all round, low behind the temple so that its outline stays alone in front of the moon */
export function skyline(K) {
  const rng = makeRng(2099), R = (a, b) => a + (b - a) * rng.next(), at = [], sz = [], look = [], DOWNTOWN = [[-0.62, 1], [0.66, 0.9], [2.2, 0.75], [3.5, 1], [4.6, 0.7]];
  for (let i = 0; i < 190; i++) {
    const a = (i / 190) * Math.PI * 2 + R(-0.02, 0.02), east = Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI), near = Math.max(...DOWNTOWN.map(([m, k]) => { let d = Math.abs(a - ((m + Math.PI * 2) % (Math.PI * 2))); d = Math.min(d, Math.PI * 2 - d); return k * Math.exp(-(d * d) / 0.05); }));
    if (east < 0.2) continue; const d = R(400, 560), h = (22 + R(0, 26) + 150 * near * R(0.35, 1)) * (d / 470), w = R(16, 34);
    at.push(C0[0] + Math.cos(a) * d, -3, C0[1] + Math.sin(a) * d); sz.push(w, h, R(0.8, 1.25) * w, R(-0.3, 0.3) - a); look.push(rng.next(), rng.next());
  }
  const box = (w, y0, y1) => new THREE.BoxGeometry(w, y1 - y0, w).translate(0, (y0 + y1) / 2, 0), parts = [box(1, 0, 0.62), box(0.74, 0.62, 0.86), box(0.44, 0.86, 1), box(0.05, 1, 1.16)];
  const p = [], n = [], idx = []; for (const g of parts) { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); idx.push(...Array.from(g.index.array, (v) => v + o)); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); q.setIndex(idx);
  show(K, instanced(q, { aAt: [at, 3], aS: [sz, 4], aL: [look, 2] }, at.length / 3), shader({ glow: false, uniforms: { time: K.U.time },
    vertexShader: /* glsl */`attribute vec3 aAt; attribute vec4 aS; attribute vec2 aL; varying vec3 vP, vN, vB; varying vec2 vL;
      void main() { float c = cos(aS.w), s = sin(aS.w); vec3 p = position * aS.xyz; vP = p; vB = aS.xyz; vN = normal; vL = aL; p.xz = mat2(c, -s, s, c) * p.xz; vec4 mvPosition = viewMatrix * vec4(p + aAt, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`uniform float time; varying vec3 vP, vN, vB; varying vec2 vL; float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + vL.x * 40.0) * 43758.5453); }
      vec3 hue(float t) { return t < 0.4 ? vec3(0.05, 0.62, 1.0) : t < 0.75 ? vec3(1.0, 0.08, 0.5) : t < 0.9 ? vec3(0.55, 0.12, 1.0) : vec3(1.0, 0.5, 0.08); }
      void main() {
        bool top = vN.y > 0.5; float u = abs(vN.x) > 0.5 ? vP.z : vP.x, half_ = (abs(vN.x) > 0.5 ? vB.z : vB.x) * (vP.y > vB.y * 0.86 ? 0.22 : vP.y > vB.y * 0.62 ? 0.37 : 0.5); vec2 g = vec2(u / 2.6, vP.y / 3.4), c = floor(g), f = fract(g), w = fwidth(g);
        float lit = step(0.56 + 0.2 * vL.y, h2(c)) * smoothstep(0.12, 0.2, f.x) * smoothstep(0.92, 0.84, f.x) * smoothstep(0.2, 0.3, f.y) * smoothstep(0.85, 0.75, f.y); lit = mix(lit, 0.16, clamp(max(w.x, w.y) * 1.4 - 0.4, 0.0, 1.0)); // far away the windows melt into a sheen
        vec3 a = hue(vL.x), win = mix(vec3(1.0, 0.62, 0.30), a, step(0.5, h2(c.yx + 3.0))); float edge = smoothstep(1.1, 0.4, half_ - abs(u)), crown = max(smoothstep(1.4, 0.5, abs(vP.y - vB.y * 0.62)), smoothstep(1.4, 0.5, abs(vP.y - vB.y * 0.86)));
        float scan = smoothstep(3.0, 0.0, abs(vP.y - fract(time * 0.05 + vL.y) * vB.y * 1.2)); vec3 col = mix(vec3(0.010, 0.010, 0.030), vec3(0.05, 0.02, 0.10), vP.y / vB.y);
        if (!top) col += win * lit * 0.42 + a * (edge * 0.55 + crown * 0.8 + scan * 0.5); if (vP.y > vB.y) col = vec3(1.4, 0.1, 0.1) * step(0.5, fract(time * 0.7 + vL.x)); gl_FragColor = vec4(col, 1.0);
      }` }), 'skyline', 0);
  // boards of light as high as a house, in Khmer
  for (const [km, a, color] of [['angkorwat', -0.42, '#27e6ff'], ['bayon', 3.62, '#ff36a6'], ['welcome', 0.52, '#ffb02e']]) { const x = C0[0] + Math.cos(a) * 392, z = C0[1] + Math.sin(a) * 392; board(K, { km, w: 86, h: 26, x, y: 74, z, ry: Math.atan2(C0[0] - x, C0[1] - z), color }); }
}

/** a board of light that hangs in the air: a word (khmer/words.js) in one colour. x, y, z: its middle; ry: where it looks */
export function board(K, { km, w = 8, h = 2.4, x, y, z, ry = 0, color = '#27e6ff', k = 1, font = 'moul' }) {
  const m = shader({ uniforms: { time: K.U.time, map: { value: boardTexture({ style: 'text', km, en: null, w, h, ppm: 860 / w, ground: '#000000', ink: '#ffffff', font }) }, col: { value: new THREE.Color(color) }, asp: { value: w / h }, k: { value: k }, off: { value: Math.abs(x * 0.13 + z * 0.07) % 9 } }, side: THREE.FrontSide,
    vertexShader: 'varying vec2 vP; void main() { vP = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'uniform sampler2D map; uniform vec3 col; uniform float time, asp, k, off; varying vec2 vP; void main() { float t = texture2D(map, vP).r, l = 0.82 + 0.18 * sin(vP.y * 160.0 - time * 7.0), f = 0.35 + 0.65 * step(0.014, fract(time * 0.19 + off)); vec2 e = min(vP, 1.0 - vP) * vec2(asp, 1.0); float rim = smoothstep(0.03, 0.012, abs(min(e.x, e.y) - 0.05)); gl_FragColor = vec4((col * 1.3 + 0.25) * (t * 1.5 + rim * 0.9 + 0.05) * l * f * k, 1.0); }' });
  const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); b.renderOrder = 3; b.name = 'light-board'; b.position.set(x, y, z); b.rotation.y = ry; return K.add(b);
}

/** cars that fly: streams of light on wide rings high over the trees. Nothing flies over the temple */
export function traffic(K) {
  const rng = makeRng(31), a = [], LANES = [[-250, -120, 175, 62, 1], [-250, -120, 181, 66, -1], [120, -250, 150, 74, 1], [60, 250, 170, 66, -1], [60, 250, 176, 71, 1], [-60, -330, 190, 84, -1]];
  for (const [x, z, r, y, d] of LANES) for (let i = 0; i < 26; i++) a.push([x, z, r, y, rng.next() * 6.283, d * (15 + rng.next() * 3) / r, rng.next()]);
  const cut = (i, n) => a.flatMap((v) => v.slice(i, i + n));
  show(K, instanced(new THREE.PlaneGeometry(1, 1), { aR: [cut(0, 4), 4], aM: [cut(4, 3), 3] }, a.length), shader({ uniforms: { time: K.U.time },
    vertexShader: /* glsl */`attribute vec4 aR; attribute vec3 aM; uniform float time; varying vec2 vP; varying vec3 vC;
      void main() { float t = aM.x + time * aM.y, l = sign(aM.y) * 6.0 / aR.z; vec3 a = vec3(aR.x + cos(t) * aR.z, aR.w, aR.y + sin(t) * aR.z), b = vec3(aR.x + cos(t - l) * aR.z, aR.w, aR.y + sin(t - l) * aR.z);
        vec4 p = viewMatrix * vec4(mix(b, a, uv.y), 1.0); vec3 d = (viewMatrix * vec4(a - b, 0.0)).xyz, s = normalize(cross(d, p.xyz) + 1e-5); vP = vec2(uv.x * 2.0 - 1.0, uv.y); vC = aM.z < 0.5 ? vec3(0.1, 0.75, 1.0) : aM.z < 0.8 ? vec3(1.0, 0.15, 0.55) : vec3(1.0, 0.55, 0.12);
        vec4 mvPosition = vec4(p.xyz + s * position.x * 2.0 * max(0.55, -p.z * 0.0022), 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: 'varying vec2 vP; varying vec3 vC; void main() { float x = 1.0 - vP.x * vP.x, h = exp(-pow((vP.y - 0.93) * 14.0, 2.0)); gl_FragColor = vec4((vC * vP.y * vP.y * 0.9 + vec3(2.4) * h) * x * x, 1.0); }' }), 'sky-traffic', 3);
}

/** a lotus of light over the basin of Srah Srang; it breathes */
export function lotus(K, { x, y, z, r = 12 }) {
  const p = [], q = [], idx = [], U = 6, V = 9;
  for (const [n, tilt, len, turn] of [[9, 0.28, 1, 0], [8, 0.72, 0.92, 0.2], [6, 1.12, 0.8, 0.5]]) for (let i = 0; i < n; i++) { const o = p.length / 3; for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) { p.push((u / U) * 2 - 1, v / V, len); q.push((i / n) * Math.PI * 2 + turn, tilt); } for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const a = o + v * (U + 1) + u; idx.push(a, a + 1, a + U + 1, a + U + 1, a + 1, a + U + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(idx);
  const m = show(K, g, shader({ uniforms: { time: K.U.time, r: { value: r } },
    vertexShader: /* glsl */`attribute vec2 aQ; uniform float time, r; varying vec2 vP; varying float vT;
      void main() { float v = position.y, u = position.x, w = 0.30 * sin(3.1416 * pow(v, 0.72)) * (1.0 - v * v * 0.2), open = aQ.y + 0.10 * sin(time * 0.8), a = aQ.x + time * 0.12, b = open + v * v * 0.55; vec3 p = vec3(u * w, sin(b) * v * position.z, cos(b) * v * position.z + 0.08); p.y += u * u * w * 0.35; float c = cos(a), s = sin(a); p.xz = mat2(c, -s, s, c) * p.xz;
        vP = vec2(u, v); vT = aQ.y; vec4 mvPosition = modelViewMatrix * vec4(p * r, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`uniform float time; varying vec2 vP; varying float vT;
      void main() { float e = smoothstep(0.80, 1.0, abs(vP.x)), vein = smoothstep(0.90, 1.0, abs(sin(vP.x * 9.42))) * 0.35 + smoothstep(0.94, 1.0, abs(sin(vP.y * 28.0 - time * 1.2))) * 0.35; vec3 c = mix(vec3(1.0, 0.10, 0.55), vec3(0.35, 0.65, 1.0), vP.y * 0.8 + vT * 0.1); gl_FragColor = vec4(c * (0.10 + e * 1.1 + vein * 0.55), 1.0); }` }), 'lotus-of-light', 4); m.position.set(x, y, z);
  const beam = show(K, new THREE.CylinderGeometry(0.62, 0.16, 1, 24, 1, true).translate(0, 0.5, 0), shader({ uniforms: { time: K.U.time }, vertexShader: 'varying vec2 vP; void main() { vP = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}', fragmentShader: 'uniform float time; varying vec2 vP; void main() { gl_FragColor = vec4(vec3(0.25, 0.45, 1.0) * (0.20 * (1.0 - vP.y) + 0.06 * step(0.9, fract(vP.y * 9.0 - time * 0.6))), 1.0); }' }), 'lotus-beam', 3);
  beam.position.set(x, P.WATER, z); beam.scale.set(r * 0.9, y - P.WATER + 1, r * 0.9);
}

/** shafts of light that rise from the five towers of the temple, rings that climb round the middle one */
export function crown(K, tops) {
  const at = tops.flatMap((t) => [t.x, t.y, t.z, t.r]), hue = tops.map((_, i) => i), quad = new THREE.PlaneGeometry(1, 1);
  show(K, instanced(quad, { aAt: [at, 4], aH: [hue, 1] }, tops.length), shader({ uniforms: { time: K.U.time },
    vertexShader: /* glsl */`attribute vec4 aAt; attribute float aH; varying vec2 vP; varying float vH;
      void main() { vec3 p = aAt.xyz; vec4 q = viewMatrix * vec4(p.x, p.y + uv.y * 170.0, p.z, 1.0); q.x += position.x * 2.0 * aAt.w * (1.0 + uv.y * 1.6); vP = vec2(position.x * 2.0, uv.y); vH = aH; vec4 mvPosition = q; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: 'uniform float time; varying vec2 vP; varying float vH; void main() { float x = abs(vP.x), c = exp(-x * x * 9.0) * (1.0 - x), k = (1.0 - vP.y) * (1.0 - vP.y) * smoothstep(0.0, 0.02, vP.y); vec3 a = vH < 0.5 ? vec3(1.0, 0.35, 0.75) : vec3(0.15, 0.7, 1.0); gl_FragColor = vec4((a * c + vec3(1.0) * exp(-x * x * 160.0) * 0.5) * k * (0.62 + 0.18 * sin(vP.y * 60.0 - time * 5.0 + vH * 2.0)), 1.0); }' }), 'tower-light', 3);
  const t = tops[0], ring = instanced(new THREE.TorusGeometry(1, 0.018, 6, 72).rotateX(Math.PI / 2), { aI: [[0, 1, 2, 3], 1] }, 4), m = show(K, ring, shader({ uniforms: { time: K.U.time },
    vertexShader: 'attribute float aI; uniform float time; varying float vA; void main() { float t = fract(time * 0.09 + aI * 0.25), r = 14.0 - 9.0 * t; vA = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.75, 1.0, t)); vec3 p = position * vec3(r, r, r); p.y += t * 34.0 - 14.0; vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(vec3(1.0, 0.5, 0.9) * 1.6 * vA, 1.0); }' }), 'tower-rings', 4); m.position.set(t.x, t.y - 12, t.z);
}

/** the naga of light: it swims through the air over the moat, seven heads in front. The way is a square with round corners */
const LEN = 74, SPEED = 13;
const GLSL_WAY = /* glsl */`vec3 way(float s) { float a = s / 78.0, c = cos(a), q = sin(a), k = 78.0 / pow(c * c * c * c + q * q * q * q, 0.25); return vec3(c * k, 17.0 + 5.0 * sin(s * 0.045) + 2.6 * sin(s * 0.13), q * k); }`;
const way = (s, v) => { const a = s / 78, c = Math.cos(a), q = Math.sin(a), k = 78 / (c ** 4 + q ** 4) ** 0.25; return v.set(c * k, 17 + 5 * Math.sin(s * 0.045) + 2.6 * Math.sin(s * 0.13), q * k); };
export function naga(K) {
  const N = 96, S = 10, p = [], idx = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) p.push(i / N, (j / S) * Math.PI * 2, 0); for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j; idx.push(a, a + 1, a + S + 1, a + S + 1, a + 1, a + S + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); const head = { value: 0 };
  show(K, g, shader({ uniforms: { time: K.U.time, head }, vertexShader: /* glsl */`uniform float head; varying vec2 vP; varying float vF; ${GLSL_WAY}
      void main() { float t = position.x, s = head - t * ${LEN.toFixed(1)}, r = 2.0 * smoothstep(1.0, 0.45, t) * (0.72 + 0.28 * smoothstep(0.0, 0.10, t)) + 0.05; vec3 c = way(s), T = normalize(way(s + 0.5) - way(s - 0.5)), R = normalize(cross(T, vec3(0.0, 1.0, 0.0))), U = cross(R, T), n = R * cos(position.y) + U * sin(position.y);
        vP = vec2(t, position.y); vec4 mvPosition = viewMatrix * vec4(c + n * r, 1.0); vF = 1.0 - abs(dot(normalize(mvPosition.xyz), (viewMatrix * vec4(n, 0.0)).xyz)); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`uniform float time; varying vec2 vP; varying float vF;
      void main() { float m = vP.x * ${LEN.toFixed(1)}, b = vP.y * 1.592; vec2 q = vec2(m * 1.1 + b * 0.5, m * 1.1 - b * 0.5); float scale = smoothstep(0.80, 0.98, max(abs(sin(q.x * 3.1416)), abs(sin(q.y * 3.1416)))), wave = pow(0.5 + 0.5 * sin(m * 0.35 + time * 5.0), 4.0); vec3 c = mix(vec3(0.05, 1.0, 0.72), vec3(0.45, 0.25, 1.0), vP.x);
        gl_FragColor = vec4(c * (0.05 + pow(vF, 2.0) * 0.9 + scale * (0.22 + 0.9 * wave)), 1.0); }` }), 'naga-of-light', 4);
  const fan = geometry('courses/angkor/figures.glb', 'fan'), crest = new THREE.Group(), glass = shader({ uniforms: { time: K.U.time }, vertexShader: 'varying float vF, vY; void main() { vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vY = position.y; vF = 1.0 - abs(dot(normalize(mvPosition.xyz), normalize(normalMatrix * normal))); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}', fragmentShader: 'varying float vF, vY; void main() { gl_FragColor = vec4(vec3(0.05, 1.0, 0.72) * (0.05 + 0.75 * pow(vF, 2.0)), 1.0); }' });
  for (const [geo, mat] of [[fan, glass], [edges(fan, { angle: 50, min: 0.22, most: 700 }), tubes(K, { low: '#1cffc0', high: '#5cd8ff', top: 30, w: 0.05, k: 1.1 })]]) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 5; crest.add(m); }
  crest.name = 'naga-heads'; K.add(crest); const a = new THREE.Vector3(), b = new THREE.Vector3();
  K.every((dt, t) => { head.value = (t * SPEED) % (78 * Math.PI * 2 * 100); way(head.value - 1.2, a); way(head.value + 1.5, b); crest.position.copy(a); crest.position.y -= 4.2; crest.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0); crest.scale.setScalar(2.1); });
}

/** the smile of the Bayon (without the flat wall behind it), ninety metres high, made of light: it hangs at the end of the royal road. The relief is that of the stone faces
 *  of the city gates. Returns the face, for the eyes. s: half its width */
export function smile(K, { x, y, z, ry, s }) {
  const src = geometry('courses/angkor/gate.glb', 'half'), p = src.attributes.position, n = src.attributes.normal, I = src.index, m = 2.1, U = (i) => [p.getX(i) / m, (p.getY(i) - 19.9) / m - 1.66, (p.getZ(i) - 2.35) / m], pos = [], nor = [], idx = [], ids = new Map();
  const take = (i) => { if (!ids.has(i)) { ids.set(i, pos.length / 3); pos.push(...U(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } return ids.get(i); };
  for (let t = 0, c = I ? I.count : p.count; t < c; t += 3) { const v = [0, 1, 2].map((k) => (I ? I.getX(t + k) : t + k)); if (v.every((i) => { const [a, b, d] = U(i); return Math.abs(a) < 1.05 && b > -1.7 && b < 1.35 && d > 0.01; }) && Math.max(...v.map((i) => p.getY(i))) - Math.min(...v.map((i) => p.getY(i))) < 1.2) idx.push(...v.map(take)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const o = show(K, g, shader({ uniforms: { time: K.U.time }, side: THREE.FrontSide,
    vertexShader: 'uniform float time; varying vec3 vP, vN; void main() { vP = position; vN = normal; vec3 p = position; float g = step(0.985, fract(time * 0.13)) * step(0.5, fract(position.y * 2.3 + time * 9.0)); p.x += g * 0.09; vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: /* glsl */`uniform float time; varying vec3 vP, vN;
      void main() { // light of two colours from two sides, so that the relief stands out; what lies in shadow is only air
        vec3 n = normalize(vN), a = vec3(0.10, 0.75, 1.0), b = vec3(1.0, 0.12, 0.60); float light = clamp(dot(n, normalize(vec3(-0.50, 0.66, 0.36))), 0.0, 1.0), low = clamp(dot(n, normalize(vec3(0.72, -0.52, 0.36))), 0.0, 1.0), sweep = smoothstep(0.10, 0.0, abs(vP.y - (fract(time * 0.11) * 4.4 - 2.2)));
        float scan = 1.0 - 0.3 * (1.0 - smoothstep(0.012, 0.03, fwidth(vP.y))) * (0.5 + 0.5 * sin(vP.y * 100.0 - time * 3.0)), e = smoothstep(1.03, 0.9, abs(vP.x)) * smoothstep(-1.68, -1.4, vP.y) * smoothstep(1.34, 1.05, vP.y);
        gl_FragColor = vec4((a * (0.02 + 2.4 * pow(light, 2.4)) + b * 2.0 * pow(low, 2.2) + mix(a, b, 0.5) * (0.04 + 0.6 * sweep)) * scan * e, 1.0); }` }), 'smile-of-light', 1);
  o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s);
  return { x: x + Math.sin(ry) * 0.86 * s, y: y - 0.1 * s, z: z + Math.cos(ry) * 0.86 * s, ry, s, holo: true };
}
