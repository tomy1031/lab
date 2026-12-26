// courses/forest/air.js — what floats: motes of light (fireflies, spores, spray), moon shafts, mist, paper lanterns and petals.
// Everything moves in the vertex shader; motes know the wake (wake.js), so they scatter when a kart goes through them.
import * as THREE from 'three';
import { WAKE_GLSL, waking, LAP as LAPS } from './wake.js';
import { Shape } from '../../track/kit/index.js';
import { TREE, LAP, FALLS, POND, within } from './plan.js';

const I = (a, k) => new THREE.InstancedBufferAttribute(new Float32Array(a), k), quad = new THREE.PlaneGeometry(1, 1);
function cloud(K, name, attrs, n, vert, frag, uniforms, blending = THREE.AdditiveBlending, order = 4) { // n camera-facing cards in one draw; quality thins them
  const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, I(a, s)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { time: K.U.time, ...uniforms }, transparent: true, depthWrite: false, blending });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.name = name; K.add(mesh);
  K.ctx.onQuality((q) => { g.instanceCount = Math.round(n * ({ high: 1, mid: 0.7, vr: 0.5, low: 0.4 }[q] ?? 0.7)); }); return mesh;
}

/** list [{ x, y, z, lap, c, size }]; move: GLSL with p (place), a (brightness), s (size), w (light, seconds since a kart), rnd, d (own direction), time */
export function motes(K, wake, name, list, move, { size = 0.16, far = 110 } = {}) {
  const at = [], q = [], col = [], c = new THREE.Color();
  list.forEach((l, i) => { const r = Math.sin(i * 127.1 + 3.7) * 43758.5453; at.push(l.x, l.y, l.z, l.size ?? 1); q.push(l.lap ?? 0, r - Math.floor(r)); c.set(l.c); col.push(c.r, c.g, c.b); });
  return cloud(K, name, { aAt: [at, 4], aQ: [q, 2], aC: [col, 3] }, list.length, /* glsl */`
    uniform float time; ${WAKE_GLSL} attribute vec4 aAt; attribute vec2 aQ; attribute vec3 aC; varying vec2 vU; varying vec3 vC;
    void main() {
      vU = position.xy * 2.0; vec3 p = aAt.xyz; vec2 w = wakeAt(aQ.x); float rnd = aQ.y, h = fract(rnd * 57.3), a = 1.0, s = aAt.w; vec3 d = vec3(sin(rnd * 91.0), h, cos(rnd * 91.0));
      ${move}
      vec4 v = viewMatrix * vec4(p, 1.0); float z = -v.z; a *= smoothstep(${far.toFixed(1)}, ${(far * 0.55).toFixed(1)}, z) * smoothstep(0.6, 2.5, z);
      float r = max(${size.toFixed(3)} * s, z * 0.0011); vC = aC * a; v.xy += position.xy * 2.0 * r; gl_Position = a > 0.003 ? projectionMatrix * v : vec4(0.0, 0.0, 2.0, 1.0);
    }`, /* glsl */`varying vec2 vU; varying vec3 vC; void main() { float d = length(vU); if (d > 1.0) discard; float k = exp(-d * d * 14.0) * 1.6 + pow(1.0 - d, 2.5) * 0.55; gl_FragColor = vec4(vC * k, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { fWake: wake.uniform });
}

/** beams of moonlight: [{ x, y, z, len, w0, w1, a }] from the top down along the light of the moon */
export function shafts(K, list, dir) {
  const gain = { value: 1 }; K.ctx.onQuality((q) => { gain.value = q === 'low' || q === 'vr' ? 0.3 : 1; });                 // (without the high range of the big picture they would be solid bars)
  const at = [], q = []; for (const [i, l] of list.entries()) { at.push(l.x, l.y, l.z, l.len); q.push(l.w0, l.w1, l.a, i * 0.37 % 1); }
  return cloud(K, 'shafts', { aAt: [at, 4], aQ: [q, 4] }, list.length, /* glsl */`
    uniform vec3 dir; attribute vec4 aAt, aQ; varying vec2 vU; varying float vA, vR;
    void main() { float t = 0.5 - position.y; vec3 p = aAt.xyz - dir * aAt.w * t, e = normalize(cameraPosition - p), s = normalize(cross(dir, e)); vU = vec2(position.x * 2.0, t); vR = aQ.w; float z = distance(cameraPosition, p);
      vA = aQ.z * smoothstep(3.0, 14.0, z) * smoothstep(230.0, 120.0, z); p += s * position.x * mix(aQ.x, aQ.y, t); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, /* glsl */`
    uniform float time, gain; uniform vec3 col; varying vec2 vU; varying float vA, vR;
    void main() { float x = vU.x, k = pow(max(0.0, 1.0 - x * x), 2.0); k *= 0.72 + 0.28 * sin(x * 9.0 + vR * 40.0 + time * 0.23) * sin(x * 17.0 - time * 0.17 + vR * 9.0); k *= smoothstep(0.0, 0.08, vU.y) * (1.0 - smoothstep(0.55, 1.0, vU.y)); gl_FragColor = vec4(col * k * vA * gain, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { gain, dir: { value: dir }, col: { value: new THREE.Color('#a8f0f4') } }, THREE.AdditiveBlending, 3);
}

/** soft banks of mist: [{ x, y, z, w, h, a, c }], drifting to and fro */
export function mist(K, list) {
  const at = [], q = [], col = [], c = new THREE.Color(); for (const [i, l] of list.entries()) { at.push(l.x, l.y, l.z, l.a); q.push(l.w, l.h, (i * 0.618) % 1, l.rise || 0); c.set(l.c || '#8fd8dc'); col.push(c.r, c.g, c.b); }
  return cloud(K, 'mist', { aAt: [at, 4], aQ: [q, 4], aC: [col, 3] }, list.length, /* glsl */`
    uniform float time; attribute vec4 aAt, aQ; attribute vec3 aC; varying vec2 vU; varying vec4 vC; varying float vR;
    void main() { float r = aQ.z, t = fract(r + time * 0.035); vec3 p = aAt.xyz + vec3(sin(time * 0.05 + r * 40.0) * 5.0, aQ.w * t, cos(time * 0.04 + r * 60.0) * 4.0); vec4 v = viewMatrix * vec4(p, 1.0); float z = -v.z; vU = position.xy * 2.0; vR = r;
      vC = vec4(aC, aAt.w * smoothstep(14.0, 46.0, z) * smoothstep(330.0, 150.0, z) * (aQ.w > 0.0 ? sin(t * 3.14159) : 1.0)); v.xy += position.xy * aQ.xy; gl_Position = projectionMatrix * v; }`, /* glsl */`
    uniform float time; varying vec2 vU; varying vec4 vC; varying float vR;
    void main() { vec2 p = vU; p.y += 0.16 * sin(p.x * 4.0 + vR * 30.0 + time * 0.12); p.x += 0.12 * sin(p.y * 5.0 + vR * 50.0); float d = 1.0 - smoothstep(0.0, 1.0, length(p)); if (d < 0.004) discard; gl_FragColor = vec4(vC.rgb, vC.a * d * d * (3.0 - 2.0 * d));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, {}, THREE.NormalBlending, 2);
}

/** a few models that fly their own way: one draw, never culled. items [{ x, y, z, s, ry, lap, rnd }] */
export function swarm(K, name, geo, mat, items) {
  const g = geo.clone(), m = new THREE.InstancedMesh(g, mat, items.length), o = new THREE.Object3D(); g.setAttribute('aLap', I(items.flatMap((i) => LAPS.aLap.get(i)), 2));
  items.forEach((i, k) => { o.position.set(i.x, i.y, i.z); o.rotation.y = i.ry || 0; o.scale.setScalar(i.s || 1); o.updateMatrix(); m.setMatrixAt(k, o.matrix); }); m.frustumCulled = false; m.name = name; m.castShadow = false; K.ctx.onQuality((q) => { m.count = Math.round(items.length * ({ low: 0.5, vr: 0.4 }[q] || 1)); }); return K.add(m);
}

export function buildAir(K, wake, { grove = [], holes = [] } = {}) {
  const t = K.ctx.track, R = K.rng, N = t.N, look = K.ctx.look || {}, moon = new THREE.Vector3(0.2, 0.62, -0.75).normalize();
  // fireflies: they like the racing line, and close behind the last kart they are back
  const flies = []; for (let i = 0; i < 950; i++) { const f = R.next(), k = Math.floor(f * N), line = R.next() < 0.62, d = line ? (t.racing[k] || 0) + (R.next() - 0.5) * 7 : R.sign() * (t.wallD(k) + R.next() * 14), p = t.pointAt(f * N, d); flies.push({ x: p.x, y: p.y + (line ? 0.7 + R.next() * 2.6 : 0.4 + R.next() * 5), z: p.z, lap: f, c: R.next() < 0.78 ? '#ffd45a' : '#9affc8', size: 0.7 + R.next() * 0.7 }); }
  motes(K, wake, 'fireflies', flies, /* glsl */`p += vec3(sin(time * 0.7 + rnd * 40.0), 0.6 * sin(time * 0.9 + rnd * 70.0), cos(time * 0.6 + rnd * 55.0)) * 0.9; float b = exp(-w.y * 0.9) * smoothstep(0.0, 0.3, w.y); p += vec3(d.x * 3.4, 1.0 + 2.6 * h, d.z * 3.4) * b; a = 0.30 + 0.9 * pow(0.5 + 0.5 * sin(time * (1.3 + rnd) + rnd * 90.0), 3.0) + 1.4 * w.x;`, { size: 0.15 });
  // spores fall from the caps the moment karts have passed under them
  const spores = []; for (const m of grove) for (let i = 0; i < 26; i++) { const a = R.next() * 6.28, r = Math.sqrt(R.next()) * m.r; spores.push({ x: m.x + Math.sin(a) * r, y: m.y, z: m.z + Math.cos(a) * r, lap: m.lap, c: m.c, size: 0.6 + R.next() }); }
  if (spores.length) motes(K, wake, 'spores', spores, /* glsl */`float q = w.y - rnd * 0.9, k = 1.0 - exp(-max(q, 0.0) * 0.8); p += vec3(d.x * 3.0, -1.0 - 3.6 * h, d.z * 3.0) * k + vec3(sin(time * 0.8 + rnd * 30.0), 0.0, cos(time * 0.7 + rnd * 44.0)) * 0.4; a = smoothstep(0.0, 0.25, q) * (1.0 - smoothstep(2.2, 5.5, q)) * 1.5 + 0.10;`, { size: 0.2, far: 130 });
  shafts(K, [...holes, ...K.beside({ n: 26, min: 1, max: 16, gap: 22, where: (x, z, b) => (within(b.p / N, LAP.pond) || within(b.p / N, LAP.log) ? 0 : 1) }).map((s) => ({ x: s.x + moon.x * 26, y: K.height(s.x, s.z) + 21, z: s.z + moon.z * 26, len: 34, w0: 3 + R.next() * 3, w1: 7 + R.next() * 5, a: 0.13 + R.next() * 0.1 }))], moon);
  // mist in the hollows, over the pond, at the foot of the falls
  const low = []; for (const s of K.around({ n: 46, min: 10, max: 90, gap: 26 })) low.push({ x: s.x, y: K.height(s.x, s.z) + 2.2, z: s.z, w: 34 + R.next() * 22, h: 6 + R.next() * 4, a: 0.16, c: R.next() < 0.5 ? '#86cfd6' : '#a99be8' });
  for (let i = 0; i < 12; i++) { const a = R.next(), p = POND.poly[Math.floor(a * POND.poly.length)]; low.push({ x: 160 + (p[0] - 160) * 0.75, y: POND.level + 1.6, z: -110 + (p[1] + 110) * 0.8, w: 40, h: 4, a: 0.09 }); }
  for (let i = 0; i < 9; i++) low.push({ x: FALLS.x + (i - 4) * 3.4, y: POND.level + 1.5, z: FALLS.z + 9 + (i % 3) * 2.4, w: 17, h: 9, a: 0.34, c: '#c8f6ff', rise: 7 });
  mist(K, low);
  // wishes on paper: lanterns that rise round the great tree, all night long
  const s = new Shape(); s.lathe([[0.30, 0], [0.66, 0.45], [0.66, 1.15], [0.16, 1.62]], { c: (x, y) => ['#ffb24a', '#ff9a4c', '#ff8a6a'][Math.min(2, Math.floor(y / 0.6))], glow: 0.62, seg: 8 }).lathe([[0, 0.12], [0.30, 0]], { c: '#fff0b8', glow: 1, seg: 8 });
  const sky = []; for (let i = 0; i < 90; i++) { const a = R.next() * 6.28, r = i < 50 ? 26 + R.next() * 38 : 60 + R.next() * 70; if (K.offRoad(TREE.x + Math.sin(a) * r, TREE.z + Math.cos(a) * r) < 9) continue; sky.push({ x: TREE.x + Math.sin(a) * r, y: TREE.y, z: TREE.z + Math.cos(a) * r, s: 1.0 + R.next() * 0.9, ry: a, rnd: (i * 0.618) % 1 }); }
  swarm(K, 'wishes', s.geometry(), waking(K, wake, 'wish', { rest: 0.8, gain: 0.1, move: 'float q = fract(aLap.y + kTime * 0.0085); transformed *= smoothstep(0.0, 0.06, q) * (1.0 - smoothstep(0.9, 1.0, q)); transformed += vec3(sin(q * 14.0 + aLap.y * 40.0) * 4.0, q * 74.0, cos(q * 11.0 + aLap.y * 60.0) * 4.0);' }), sky);
  petals(K);
}

/** blossom of the great tree on the air, a box of it that goes with the camera, thinner the farther the tree is */
function petals(K) {
  const n = 260, q = [], R = K.rng; for (let i = 0; i < n; i++) q.push(R.next(), R.next(), R.next(), R.next());
  cloud(K, 'petals', { aQ: [q, 4] }, n, /* glsl */`
    uniform float time; attribute vec4 aQ; varying vec2 vU; varying vec4 vC;
    void main() { vec3 B = vec3(44.0, 20.0, 44.0), p = aQ.xyz * B; p += vec3(time * 1.1 + sin(time * 0.8 + aQ.w * 40.0), -time * (0.9 + aQ.w * 0.5), time * 0.7 + cos(time * 0.7 + aQ.w * 50.0)); p = mod(p - cameraPosition + B * 0.5, B) - B * 0.5 + cameraPosition;
      float a = smoothstep(150.0, 70.0, distance(p.xz, vec2(${TREE.x.toFixed(1)}, ${TREE.z.toFixed(1)}))), r = time * (1.0 + aQ.w) + aQ.x * 60.0; vec4 v = viewMatrix * vec4(p, 1.0); float z = -v.z; a *= smoothstep(1.5, 4.0, z) * smoothstep(22.0, 15.0, z);
      vec2 o = position.xy * vec2(0.20, 0.20 * (0.35 + 0.65 * abs(sin(r * 1.3)))); o = mat2(cos(r), sin(r), -sin(r), cos(r)) * o; vU = position.xy * 2.0; vC = vec4(mix(vec3(1.0, 0.42, 0.68), vec3(1.0, 0.75, 0.88), aQ.x), a); v.xy += o; gl_Position = a > 0.01 ? projectionMatrix * v : vec4(0.0, 0.0, 2.0, 1.0); }`, /* glsl */`
    varying vec2 vU; varying vec4 vC; void main() { float d = length(vU * vec2(1.0 + 0.5 * vU.y, 1.0)); if (d > 0.85) discard; gl_FragColor = vec4(vC.rgb * (0.75 + 0.35 * d), vC.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, {}, THREE.NormalBlending, 5);
}
