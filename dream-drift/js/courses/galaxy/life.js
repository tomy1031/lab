// courses/galaxy/life.js — the inhabitants: lantern travellers who hop and wave as a kart comes by, pips on the ice of the ring, the star whale
// that sleeps in the middle of the sea and once a lap leaps over the road; satellites, mail rockets, harbour lights.
import * as THREE from 'three';
import { geo, put, mesh, moving, Actors, few } from './hero.js';
import { streak } from './space.js';
import { iceMaterial } from './rocks.js';
import { MIST, LAP, DOME, inDome, smooth } from './plan.js';
import { HALL_X } from './port.js';

const NEAR = 'vec3 wAt = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float nr = 1.0 - smoothstep(14.0, 44.0, distance(wAt, cameraPosition)), T = kTime * (1.5 + aAct.x * 0.7) + aAct.x * 40.0;';
const kinds = ['folk_a', 'folk_b', 'folk_c', 'folk_d'], ARM = [1, 0, -1, 1];
/** travellers at spots { x, y, z, ry, e } — e: how lively they are when nobody is near */
export function folk(K, spots) {
  const mat = moving(K, 'folk', { kTime: K.U.time }, [['#include <common>', 'attribute vec4 aAct; uniform float kTime;'], ['#include <begin_vertex>', /* glsl */`{ ${NEAR} float e = clamp(aAct.y + nr * 0.9, 0.0, 1.0), s = sign(position.x), arm = smoothstep(0.29, 0.35, abs(position.x)) * step(0.36, position.y) * step(position.y, 0.80) * step(-0.5, aAct.z * s);
    float up = arm * e * (2.15 + 0.45 * sin(T * 5.2 + s)), cs = cos(up), sn = sin(up) * s; vec2 q = transformed.xy - vec2(s * 0.24, 0.70); transformed.xy = vec2(s * 0.24, 0.70) + vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
    float hop = abs(sin(T * 2.7)); hop = hop * hop * e; transformed.y = transformed.y * (1.0 - 0.07 * (1.0 - hop) * e) + hop * 0.26 * step(0.35, fract(aAct.x * 7.3)); float sway = 0.05 * sin(T * 1.3) + 0.05 * e * sin(T * 2.7); transformed.x += sway * position.y; }`]]);
  const by = kinds.map(() => []), rng = K.rng; for (const p of spots) { const i = Math.floor(rng.next() * 4); by[i].push({ ...p, s: (p.s || 1) * (0.86 + rng.next() * 0.3) * (i === 2 ? 0.78 : 1), act: [rng.next(), p.e ?? 0.1, ARM[i], 0], c: new THREE.Color().setHSL(rng.next(), 0.35, 0.86) }); }
  kinds.forEach((n, i) => by[i].length && put(K, 'folk', n, by[i], { to: [15, 150], mat, attrs: { aAct: { size: 4, get: (o) => o.act } } }));
}

export function buildLife(ctx, K, at) {
  const tr = ctx.track, rng = K.rng, N = tr.N, spots = [], some = few(K) ? 0.5 : 1, h = Math.PI / 2, crowd = (n, fn) => { for (let i = 0; i < n * some; i++) { const p = fn(i); if (p) spots.push(p); } };
  // the harbour: behind the glass, at the rail, on the right pier
  crowd(130, () => ({ x: HALL_X - 2.6 + rng.next() * 3.1, y: 4.72, z: 74 - rng.next() * 140, ry: h + (rng.next() - 0.5) * 0.9, s: 1.15 }));
  crowd(64, (i) => { const z = 84 - Math.floor(i / 4) * 9.4 - rng.next() * 5.5; return Math.abs(z - 20) < 6.5 ? null : { x: 203.7 - (i % 2) * 1.0 - rng.next() * 0.3, y: -0.4, z, ry: h + (rng.next() - 0.5) * 0.5, s: 1.2, e: 0.35 }; });
  crowd(16, () => ({ x: 196.6 + rng.next() * 1.6, y: -0.4, z: 74 - rng.next() * 136, ry: rng.next() * 6.28, s: 1.2 }));
  crowd(26, (i) => { const z = 80 - Math.floor(i / 3) * 17 - rng.next() * 4; return Math.abs(z - 20) < 6.5 ? null : { x: 232.7 + rng.next() * 1.4, y: -0.4, z, ry: -h + (rng.next() - 0.5) * 0.5, s: 1.2, e: 0.35 }; });
  // under the glass of the garden, by the road
  crowd(26, (i) => { const k = Math.round((0.577 + (Math.floor(i / 3) / 9) * 0.062) * N), s = Math.floor(i / 3) % 2 ? 1 : -1, d = s * (tr.wallD(k) + 1.4 + rng.next() * 1.6), v = tr.pointAt(k + rng.next() * 3, d), f = tr.T[k]; return { x: v.x, y: K.height(v.x, v.z), z: v.z, ry: Math.atan2(-tr.R[k].x * s, -tr.R[k].z * s) + (rng.next() - 0.5) * 0.4, s: 1.2, e: 0.4, f }; });
  // the outlook: half of them wave at the race, half look at the sky
  crowd(54, (i) => { const k = Math.round((0.792 + rng.next() * 0.074) * N), s = i % 2 ? 1 : -1, look = i % 3 === 0, d = s * (tr.wallD(k) + (look ? 4 + rng.next() * 3 : 0.8 + rng.next() * 1.3)), v = tr.pointAt(k, d); return { x: v.x, y: tr.P[k].y - 0.4, z: v.z, ry: look ? 0.9 + rng.next() * 0.5 : Math.atan2(-tr.R[k].x * s, -tr.R[k].z * s) + (rng.next() - 0.5) * 0.5, s: 1.2, e: look ? 0.05 : 0.4 }; });
  folk(K, spots);

  // pips on floes at the edge of the road along the ring
  const PIP = ['#ffa58c', '#ffd27a', '#ff9fc0', '#c9a6ff'].map((c) => new THREE.Color(c)), floes = [], pips = [], pm = moving(K, 'pip', { kTime: K.U.time }, [['#include <common>', 'attribute vec4 aAct; uniform float kTime;'], ['#include <begin_vertex>', /* glsl */`{ ${NEAR} float hop = abs(sin(T * 2.4)); hop *= hop * nr; transformed.y += hop * 0.55; float ear = smoothstep(0.80, 1.1, position.y); transformed.z -= ear * (0.10 * sin(T * 2.4 + 1.0) * (0.3 + nr)); transformed.xz *= 1.0 + 0.06 * (1.0 - hop) * nr; transformed.y *= 1.0 - 0.05 * sin(T * 1.2) * step(position.y, 0.9); }`]]);
  for (let f = LAP.ring[0] + 0.004; f < LAP.ring[1] + 0.02; f += 0.0098) { const k = Math.round(f * N), s = rng.next() < 0.62 ? 1 : -1, w = 1.5 + rng.next() * 0.9, v = tr.pointAt(k, s * (tr.wallD(k) + 0.9 + w)), y = tr.P[k].y - 0.1 - w * 0.62; floes.push({ x: v.x, y, z: v.z, s: [w * 1.15, w * 0.62, w * 1.15], ry: rng.next() * 6.28, spin: [0, 1, 0, 0.02] }); const n = 2 + Math.floor(rng.next() * 3); for (let j = 0; j < n; j++) { const a = j * 2.2 + rng.next(), q = w * 0.62; pips.push({ x: v.x + Math.cos(a) * q, y: y + w * 0.50, z: v.z + Math.sin(a) * q, s: 1.25 + rng.next() * 0.7, ry: Math.atan2(-tr.R[k].x * s, -tr.R[k].z * s) + (rng.next() - 0.5) * 0.8, act: [rng.next(), 0, 0, 0], c: PIP[Math.floor(rng.next() * PIP.length)] }); } }
  K.place([geo('rocks', 'ice_a'), geo('rocks', 'ice_a_mid')], floes, { to: [60, 260], mat: iceMaterial(K), attrs: { aSpin: { size: 4, get: (o) => o.spin } }, name: 'floe' });
  put(K, 'folk', 'pip', pips, { to: [22, 170], mat: pm, attrs: { aAct: { size: 4, get: (o) => o.act } } });

  // harbour lights on the mist
  const buoys = []; for (const p of K.along({ every: 62, off: 19, jitter: 30 })) if (K.offRoad(p.x, p.z) > 5 && !inDome(p.x, p.z, -9) && !K.rocks.some(([x, z, r]) => Math.hypot(x - p.x, z - p.z) < r + 5) && !K.keeps.some((q) => ctx.kit.shapeDist(q, p.x, p.z) < 4)) buoys.push({ x: p.x, y: MIST + 0.6, z: p.z, s: 1.5, ry: rng.next() * 6 });
  put(K, 'folk', 'buoy', buoys, { to: [60, 380], cast: false });

  // satellites and the mail
  const A = new Actors(K, 'folk', ['sat'], 5, false), S = [[150, 34, -118, 1.1], [-20, 30, -150, 1.2], [-150, 26, 95, 1.3], [60, 46, 150, 1.2], [250, 40, 170, 1.6]].map(([x, y, z, s]) => ({ id: A.add('sat'), x, y, z, s, w: rng.next() * 6 }));
  const B = new Actors(K, 'port', ['mail'], 3, false), loop = (L) => new THREE.CatmullRomCurve3(L.map((p) => new THREE.Vector3(...p)), true, 'centripetal');
  const R = [loop([[270, 26, 60], [225, 24, -70], [120, 26, -120], [-20, 24, -100], [-120, 36, -10], [-60, 44, 90], [90, 38, 130], [230, 34, 140]]), loop([[290, 18, -40], [215, 40, -160], [60, 34, -220], [-120, 40, -190], [-250, 60, -110], [-270, 40, 40], [-80, 60, 90], [140, 44, 20]]), loop([[250, 60, 0], [120, 30, 60], [10, 44, 0], [-120, 26, 20], [-110, 40, -90], [40, 48, -60], [180, 36, -80]])].slice(0, few(K) ? 1 : 3).map((c, i) => ({ c, id: B.add('mail'), T: [34, 46, 30][i], tail: streak(ctx, { w: 1.5, len: 26, head: ['#ffe2a8', 1.6], tail: ['#ff8a6a', 0.9], order: 8 }) })), p = new THREE.Vector3(), d = new THREE.Vector3();
  K.every((dt, t) => {
    for (const q of S) A.set(q.id, q.x + Math.sin(t * 0.07 + q.w) * 6, q.y + Math.sin(t * 0.3 + q.w) * 1.5, q.z, t * 0.10 + q.w, 0.35, Math.sin(t * 0.2 + q.w) * 0.3, q.s);
    for (const r of R) { const u = (t / r.T) % 1; r.c.getPointAt(u, p); r.c.getTangentAt(u, d); B.set(r.id, p.x, p.y, p.z, Math.atan2(d.x, d.z), -Math.asin(d.y), t * 0.6, 0.95); r.tail.m.position.copy(p).addScaledVector(d, -2.6); r.tail.u.uAxis.value.copy(d).negate(); r.tail.show(0.9); }
  });
  whale(ctx, K, at);
}

export const NEST = [104, -44];
/** the whale: asleep in the middle of the sea, breathing star dust; when the camera is on the climb it dives, and rises over the outlook */
function whale(ctx, K, at) {
  const tr = ctx.track, u = { uSwim: { value: 0.35 }, uPhase: { value: 0 } }, mat = moving(K, 'whale', u, [['#include <common>', 'uniform float uSwim, uPhase;'], ['#include <begin_vertex>', '{ float z = position.z, b = clamp((8.0 - z) / 34.0, 0.0, 1.0); transformed.y += sin(uPhase + z * 0.07) * b * b * 7.0 * uSwim; float fin = smoothstep(7.5, 16.0, abs(position.x)) * smoothstep(-6.0, 0.0, z) * step(position.y, 1.0); transformed.y += fin * sin(uPhase * 0.8 + 1.0) * 5.0 * uSwim; }']],
    [['#include <emissivemap_fragment>', '{ float f = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.2); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.22, 0.24, 0.34) + vec3(0.25, 0.62, 1.0) * f * 0.75; }']]);
  const m = mesh(K, 'folk', 'whale', mat); m.rotation.order = 'YXZ'; m.scale.setScalar(1.25); K.add(m); m.frustumCulled = false; const fine = m.geometry, coarse = geo('folk', 'whale_far'), size = few(K) ? 60 : 130;
  const k = Math.round(0.838 * tr.N), A = tr.pointAt(k, 88), B = tr.pointAt(k + 6, -92), top = tr.P[k].y + 25, dust = burst(ctx, K), LEN = 6.4, WAIT = 0.7; let t0 = -99, ph = 0, breath = 3, armed = true, low = 0; A.y = B.y = MIST - 15;
  const pos = (s, o) => o.set(A.x + (B.x - A.x) * s, A.y + 4 * (top - A.y) * s * (1 - s), A.z + (B.z - A.z) * s), v = new THREE.Vector3(), w = new THREE.Vector3(); let up = false, down = false;
  K.every((dt, t, cam) => {
    if (at.f < 0.5) armed = true; if (armed && at.f > 0.695 && at.f < 0.8) { armed = false; t0 = t + WAIT; up = down = false; }
    m.geometry = m.position.distanceToSquared(cam.position) < size * size ? fine : coarse; const s = (t - t0) / LEN; ph += dt * (s > 0 && s < 1 ? 3.4 : 1.1); u.uPhase.value = ph;
    if (s > 0 && s < 1) { // the leap
      pos(s, m.position); pos(Math.min(1, s + 0.02), v); pos(Math.max(0, s - 0.02), w); v.sub(w); m.rotation.set(-Math.atan2(v.y, Math.hypot(v.x, v.z)), Math.atan2(v.x, v.z), Math.sin(s * 3.14) * 0.22); u.uSwim.value = 0.6; m.visible = true;
      if (!up && m.position.y > MIST + 1) { up = true; dust(A.x + (B.x - A.x) * s, A.z + (B.z - A.z) * s, 1.6); } if (!down && s > 0.5 && m.position.y < MIST + 4) { down = true; dust(m.position.x, m.position.z, 1.9); } low = 26; return;
    }
    const away = at.f > 0.655 && at.f < 0.90; low += ((away ? 26 : 0) - low) * Math.min(1, dt * 0.9); m.visible = low < 25; u.uSwim.value = 0.12; if (!m.visible) return;
    m.position.set(NEST[0] + Math.sin(t * 0.05) * 5, MIST - 1.6 + Math.sin(t * 0.7) * 0.7 - low, NEST[1] + Math.cos(t * 0.04) * 5); m.rotation.set(-0.05 + Math.sin(t * 0.7 + 0.6) * 0.02 + low * 0.012, 2.35 + Math.sin(t * 0.06) * 0.15, Math.sin(t * 0.5) * 0.03);
    if ((breath -= dt) < 0 && low < 1) { breath = 8; dust(m.position.x + Math.sin(m.rotation.y) * 12, m.position.z + Math.cos(m.rotation.y) * 12, 0.6, 9); }
  });
}
/** star dust that is thrown up out of the mist and sinks back */
function burst(ctx, K) {
  const n = K.q0.name === 'low' ? 90 : 220, POOL = 3, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), q = new Float32Array(n * 3), rng = K.rng; for (let i = 0; i < n; i++) a.set([rng.next() * 6.283, Math.sqrt(rng.next()), rng.next()], i * 3); g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 3));
  const L = Array.from({ length: POOL }, () => { const u = { t: { value: 9 }, k: { value: 1 }, h: { value: 400 } }, m = new THREE.Points(g, new THREE.ShaderMaterial({ fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec3 aR; uniform float t, k, h; varying float vA; varying vec3 vC; void main() { float v = 10.0 + 13.0 * aR.z, r = aR.y * (3.0 + t * 8.0); vec3 p = vec3(cos(aR.x) * r, (v * t - 7.0 * t * t) * (1.1 - aR.y * 0.6), sin(aR.x) * r) * k; vC = mix(vec3(0.55, 0.85, 1.0), vec3(1.0, 0.82, 0.5), step(0.6, aR.z)); vA = smoothstep(0.0, 0.08, t) * smoothstep(3.0, 1.2, t); vec4 e = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * e; gl_PointSize = clamp(h * (0.5 + aR.z) * k / -e.z, 1.5, 26.0); }', fragmentShader: 'varying float vA; varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * vA * exp(-d * d * 5.0) * 0.9, 1.0); }' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 55; m.name = 'dust'; K.add(m); return { m, u }; });
  let i = 0; K.every((dt) => { for (const b of L) if (b.m.visible) { b.u.t.value += dt; if (b.u.t.value > 3) b.m.visible = false; } });
  return (x, z, k, lift = 0) => { const b = L[i++ % POOL]; b.m.position.set(x, MIST + 1 + lift, z); b.u.k.value = k; b.u.t.value = 0; b.m.visible = true; };
}
