// track/kit/life.js — spectators, birds, butterflies, fish. All of it moves in the vertex shader: a crowd of hundreds is one draw
// call per distance and costs no script time.
import * as THREE from 'three';
import { makeRng } from '../../engine/util.js';
import { patch, Pool } from './core.js';

// ---- people --------------------------------------------------------------------------------------------------
const SLOT = { fixed: 0, skin: 1, shirt: 2, pants: 3, hair: 4, extra: 5, krama: 6 }, PART = { body: 0, armL: 1, armR: 2, head: 3, legL: 4, legR: 5 };
/** things a person can wear or hold: bits */
const HAS = { short: 1, long: 2, bun: 3, skirt: 4, cap: 5, straw: 6, krama: 7, flag: 8, phone: 9, balloon: 10, headkrama: 11, sticks: 12 };
class Body {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; }
  add(geo, at, scale, { slot = 'fixed', part = 'body', has = 0, low = 0, c = '#ffffff', rot = null } = {}) { // low: 0..1 how far down the arm (for the elbow)
    const g = geo.index ? geo : geo, P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3, m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...(Array.isArray(scale) ? scale : [scale, scale, scale]))), nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), col = new THREE.Color(c);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); const lowV = typeof low === 'function' ? low(v) : low; v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); this.a.push(SLOT[slot], PART[part], HAS[has] || 0, lowV * 255); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(g.index.getX(i) + b); else for (let i = 0; i < P.count; i++) this.i.push(b + i); return this;
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aP', new THREE.Uint8BufferAttribute(this.a, 4)); g.setIndex(this.i); return g; }
}
const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function person(lod) {
  const B = new Body(), s = [10, 7, 4][lod], ball = (w, h) => new THREE.SphereGeometry(1, w, h), cyl = (a, b, n) => new THREE.CylinderGeometry(a, b, 1, n, 1, true);
  // torso and hips
  B.add(lathe(lod === 2 ? [[0.13, 0.50], [0.15, 0.94], [0, 1.02]] : [[0.02, 0.50], [0.135, 0.52], [0.130, 0.66], [0.150, 0.86], [0.120, 0.955], [0.05, 0.985], [0.045, 1.03]], s), [0, 0, 0], [1.12, 1, 0.80], { slot: 'shirt' });
  if (lod < 2) B.add(lathe([[0.137, 0.505], [0.142, 0.60]], s), [0, 0, 0], [1.13, 1, 0.82], { slot: 'pants' });
  B.add(lathe([[0.135, 0.66], [0.20, 0.30], [0.19, 0.28]], s), [0, 0, 0], [1.08, 1, 0.92], { slot: 'pants', has: 'skirt' });
  for (const k of [-1, 1]) {
    const L = k < 0 ? 'legL' : 'legR', A = k < 0 ? 'armL' : 'armR';
    B.add(cyl(0.072, 0.052, Math.max(4, s - 3)), [k * 0.075, 0.30, 0], [1, 0.50, 1], { slot: 'pants', part: L });
    if (lod < 2) { B.add(ball(7, 4), [k * 0.078, 0.035, 0.035], [0.055, 0.042, 0.095], { c: '#3a3436', part: L }); }
    // arm hangs along -y from the shoulder; sleeve, forearm, hand
    const x = k * 0.185; B.add(cyl(0.052, 0.045, Math.max(4, s - 4)), [x, 0.835, 0], [1, 0.20, 1], { slot: 'shirt', part: A, low: (v) => Math.max(0, (0.93 - v.y) / 0.42) });
    B.add(cyl(0.038, 0.030, Math.max(4, s - 4)), [x, 0.645, 0], [1, 0.22, 1], { slot: 'skin', part: A, low: (v) => (0.93 - v.y) / 0.42 });
    if (lod < 2) { B.add(ball(6, 5), [x, 0.52, 0], 0.045, { slot: 'skin', part: A, low: 1 }); B.add(ball(6, 4), [x * 0.95, 0.925, 0], [0.058, 0.045, 0.055], { slot: 'shirt', part: A, low: 0 }); }
  }
  // head: big and round, so faces read from the road
  const hy = 1.215, H = { part: 'head' }; B.add(ball([14, 9, 6][lod], [10, 7, 4][lod]), [0, hy, 0], [0.190, 0.200, 0.185], { slot: 'skin', ...H });
  if (lod < 2) {
    for (const k of [-1, 1]) { B.add(ball(7, 5), [k * 0.072, hy + 0.012, 0.166], [0.021, 0.032, 0.014], { c: '#2a1e1c', ...H }); if (!lod) { B.add(ball(5, 4), [k * 0.066, hy + 0.024, 0.179], [0.007, 0.009, 0.005], { c: '#ffffff', ...H }); B.add(ball(6, 4), [k * 0.186, hy - 0.005, 0], [0.022, 0.04, 0.03], { slot: 'skin', ...H }); } }
    B.add(new THREE.CircleGeometry(1, lod ? 5 : 8, Math.PI, Math.PI), [0, hy - 0.052, 0.183], [0.050, 0.048, 1], { c: '#8a2f35', rot: [-0.32, 0, 0], ...H });
  }
  // hair: a cap that leaves the face free; long hair and a bun come on top
  const cap = new THREE.SphereGeometry(1, [12, 8, 5][lod], [6, 4, 2][lod], Math.PI * 0.0, Math.PI * 2, 0, Math.PI * 0.5);
  B.add(cap, [0, hy + 0.030, -0.018], [0.207, 0.192, 0.205], { slot: 'hair', rot: [-0.34, 0, 0], ...H });
  B.add(ball([10, 7, 4][lod], [6, 4, 3][lod]), [0, hy - 0.07, -0.075], [0.185, 0.21, 0.135], { slot: 'hair', has: 'long', ...H }); B.add(ball(7, 5), [0, hy + 0.20, -0.09], [0.075, 0.07, 0.075], { slot: 'hair', has: 'bun', ...H });
  const hat = lod === 2 ? 6 : 12; B.add(new THREE.SphereGeometry(1, hat, 4, 0, Math.PI * 2, 0, Math.PI / 2), [0, hy + 0.055, 0], [0.213, 0.18, 0.213], { slot: 'extra', has: 'cap', ...H }); B.add(new THREE.CylinderGeometry(1, 1, 0.18, hat, 1, false), [0, hy + 0.068, 0.17], [0.12, 0.08, 0.13], { slot: 'extra', has: 'cap', ...H });
  B.add(lathe([[0.34, 0.0], [0.345, 0.012], [0.21, 0.055], [0.19, 0.15], [0.14, 0.185], [0, 0.19]], hat), [0, hy + 0.075, -0.01], 1, { c: '#e6c98a', has: 'straw', rot: [-0.08, 0, 0], ...H }); if (lod < 2) B.add(lathe([[0.213, 0.055], [0.197, 0.10]], hat), [0, hy + 0.075, -0.01], 1, { slot: 'extra', has: 'straw', rot: [-0.08, 0, 0], ...H });
  B.add(new THREE.TorusGeometry(0.115, 0.042, lod ? 4 : 6, lod ? 7 : 12), [0, 0.985, 0.012], [1.05, 0.95, 1.05], { slot: 'krama', has: 'krama', rot: [Math.PI / 2 - 0.12, 0, 0] }); if (lod < 2) B.add(new THREE.BoxGeometry(0.085, 0.27, 0.022), [0.075, 0.83, 0.135], 1, { slot: 'krama', has: 'krama', rot: [-0.05, 0, 0.08] });
  B.add(new THREE.SphereGeometry(1, hat, 5, 0, Math.PI * 2, 0, Math.PI * 0.52), [0, hy + 0.045, -0.01], [0.216, 0.188, 0.212], { slot: 'krama', has: 'headkrama', rot: [-0.22, 0, 0], ...H }); if (lod < 2) B.add(ball(6, 4), [0.06, hy + 0.02, -0.215], [0.07, 0.05, 0.045], { slot: 'krama', has: 'headkrama', ...H });
  // in the right hand: a flag on a stick, a phone, a balloon on a string, light sticks in both
  const hold = { part: 'armR', low: 1 }; B.add(cyl(0.009, 0.009, 4), [0.185, 0.27, 0.04], [1, 0.66, 1], { c: '#e8dcc0', has: 'flag', ...hold }); const F = new THREE.PlaneGeometry(0.44, 0.29, lod ? 2 : 5, 1); B.add(F, [0.185 + 0.225, 0.10, 0.04], 1, { slot: 'extra', has: 'flag', ...hold }); B.add(F, [0.185 + 0.225, 0.10, 0.039], [-1, 1, -1], { slot: 'extra', has: 'flag', ...hold });
  if (lod < 2) { B.add(new THREE.BoxGeometry(0.075, 0.012, 0.14), [0.17, 0.48, 0.02], 1, { c: '#22262e', has: 'phone', ...hold }); for (const [k, A] of [[1, 'armR'], [-1, 'armL']]) B.add(cyl(0.018, 0.018, 5), [k * 0.185, 0.36, 0.0], [1, 0.30, 1], { slot: 'extra', has: 'sticks', part: A, low: 1 }); }
  B.add(ball(lod ? 7 : 10, lod ? 5 : 8), [0.185, -0.62, 0.05], [0.18, 0.225, 0.18], { slot: 'extra', has: 'balloon', ...hold }); B.add(cyl(0.004, 0.004, 3), [0.185, 0.03, 0.05], [1, 0.86, 1], { c: '#ffffff', has: 'balloon', ...hold });
  return B.geometry();
}
const PEOPLE_V = /* glsl */`
attribute vec4 aP; attribute vec4 iCol; attribute vec4 iAct; uniform float kTime; varying vec4 vPe;
vec3 kUnpack(float f) { vec3 c = mod(floor(f / vec3(65536.0, 256.0, 1.0) + 0.0001), 256.0) / 255.0; return c * c * (c * 0.305306011 + 0.682171111) + c * 0.012522878; }
bool kHas(float bits, float b) { return b < 0.5 || mod(floor(bits / exp2(b) + 0.0001), 2.0) > 0.5; }
mat3 kRx(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 kRz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
// what everybody does: 0 jump with both arms up, 1 wave, 2 clap, 3 wave a flag / balloon, 4 watch, 5 film
void kPerson(inout vec3 p, inout vec3 n) {
  float act = iAct.x, ph = iAct.y * 6.2832, t = kTime * (0.85 + iAct.y * 0.35), part = aP.y, low = aP.w / 255.0;
  if (!kHas(iAct.z, aP.z)) { p = vec3(0.0, 0.6, 0.0); return; }
  float beat = t * 7.0 + ph, hop = act < 0.5 ? pow(abs(sin(beat * 0.5)), 1.5) : act < 3.5 ? 0.18 * abs(sin(beat * 0.5)) : 0.0, side = part == 1.0 ? -1.0 : 1.0;
  if (part == 1.0 || part == 2.0) {
    float rx = 0.0, rz = 0.0, el = 0.25;
    if (act < 0.5) { rz = 2.55 + 0.35 * sin(beat + side); rx = 0.1; el = 0.25 + 0.2 * sin(beat); }
    else if (act < 1.5) { if (side > 0.0) { rz = 2.35 + 0.15 * sin(beat); el = 0.55 * sin(beat); } else { rz = 0.22; rx = 0.15; } }
    else if (act < 2.5) { rx = 1.15; rz = 0.05; el = 0.55 + 0.35 * sin(beat * 1.7); }
    else if (act < 3.5) { if (side > 0.0) { rz = 2.55 + 0.45 * sin(beat * 0.6); rx = 0.25; el = 0.1; } else { rz = 0.5 + 0.2 * sin(beat); el = 0.4; } }
    else if (act < 4.5) { rz = 0.16 + 0.03 * sin(t * 1.3 + ph); rx = 0.12 + 0.05 * sin(t + ph); }
    else { rx = 1.65; rz = -0.10; el = -0.10; }
    vec3 sh = vec3(side * 0.165, 0.915, 0.0), eb = vec3(side * 0.185, 0.72, 0.0);
    float b = smoothstep(0.42, 0.56, low); vec3 q = p - eb; mat3 e = act > 1.5 && act < 2.5 ? kRz(-side * el * b) : kRz(side * el * b); q = e * q; n = e * n; p = q + eb;
    mat3 r = kRx(-rx) * kRz(side * rz); p = r * (p - sh) + sh; n = r * n;
    if (aP.z == 8.0) { float f = clamp((position.x - 0.185) / 0.45, 0.0, 1.0); p.z += sin(t * 9.0 - f * 6.0 + ph) * 0.06 * f; }
  } else if (part == 4.0 || part == 5.0) { float k = hop * 0.55 * (part == 4.0 ? 1.0 : 0.8) * (act < 0.5 ? 1.0 : 0.0), w = smoothstep(0.55, 0.0, p.y); p.z -= w * k * 0.22; p.y += w * k * 0.10; }
  if (part == 3.0) { float nod = 0.06 * sin(beat * 0.5) + (act > 3.5 ? 0.05 * sin(t * 0.7 + ph) : 0.0); p.yz = mat2(cos(nod), sin(nod), -sin(nod), cos(nod)) * (p.yz - vec2(1.02, 0.0)) + vec2(1.02, 0.0); }
  float lean = act > 3.5 ? 0.02 * sin(t * 0.9 + ph) : 0.06 * sin(beat * 0.5); p.x += lean * p.y; p.y += hop * 0.24; p.xz *= mix(1.0, iAct.w, step(p.y, 1.05) * (1.0 - step(0.5, part) * step(part, 2.5)));
}`;
/** palettes of clothes. has: chance of each extra; girls: share with long hair */
export const CROWDS = {
  summer: { shirt: ['#ff5a5a', '#ffd23f', '#2f9be0', '#ffffff', '#4fc27a', '#ff8fbf', '#7a5cd6', '#ff9d3c'], pants: ['#3a5a94', '#2c3350', '#d8c8a4', '#6a5a4a', '#ffffff'], hair: ['#2a1c18', '#4a2e20', '#7a4c2a', '#c08a48', '#1a1518'], skin: ['#ffd8b8', '#f2bd94', '#d89a6c', '#a8683e', '#7a4a2c'], extra: ['#ffffff', '#ff5a5a', '#ffd23f', '#2f9be0'], has: { cap: 0.18, straw: 0.08, flag: 0.22, balloon: 0.05, phone: 0.1 } },
  khmer: { shirt: ['#ffffff', '#f4f0e4', '#d8443a', '#2f7fc0', '#f0b83c', '#e87aa4', '#4f9e6a', '#8a5cb0', '#f08a4a'], pants: ['#22305c', '#2a2a34', '#7a2f4a', '#2f5a4a', '#8a6a34', '#3f3f58'], hair: ['#17120f', '#1f1814', '#2a1e18'], skin: ['#d8a276', '#c68a5c', '#b0764a', '#e0b088', '#9a623c'], extra: ['#e03c3c', '#2f55b0', '#ffffff', '#f2c43c'], has: { krama: 0.34, headkrama: 0.12, straw: 0.16, cap: 0.12, flag: 0.18, phone: 0.12, balloon: 0.03 } },
  pupils: { shirt: ['#ffffff'], pants: ['#1f2f66', '#1a2850'], hair: ['#17120f', '#1f1814'], skin: ['#d8a276', '#c68a5c', '#b0764a', '#e0b088'], extra: ['#e03c3c', '#2f55b0'], has: { flag: 0.35, cap: 0.05 } },
  candy: { shirt: ['#ff9ccb', '#aef0dc', '#fff0a8', '#c8b4ff', '#ffffff'], pants: ['#ff7fb0', '#8fd8f0', '#fff6e8', '#b48ae8'], hair: ['#ff8ac0', '#8fdcf0', '#f8d878', '#5a3a30', '#c8a0f0'], skin: ['#ffe0c8', '#f4c4a0', '#d89a6c', '#a8683e'], extra: ['#ffffff', '#ff6fa8', '#8fe8d0', '#ffe070'], has: { balloon: 0.22, flag: 0.2, cap: 0.1, bun: 0.2 } },
  night: { shirt: ['#3a4a8a', '#7a4aa8', '#2f8a9a', '#e85a8a', '#f0c040', '#e8e8ff'], pants: ['#1f2440', '#2c2348', '#28343f'], hair: ['#1a1518', '#2a1c18', '#5a3a8a'], skin: ['#ffd8b8', '#f2bd94', '#d89a6c', '#a8683e'], extra: ['#7df2ff', '#ff7ae0', '#fff07a', '#8aff9a'], has: { sticks: 0.55, cap: 0.1, phone: 0.1 } },
};
const pack = (c) => { _pc.set(c); return _pc.getHex(THREE.SRGBColorSpace); }, _pc = new THREE.Color();

/** spectators at spots { x, y?, z, ry } (kit.along({ face: 'road' }) gives them). palette: name in CROWDS or your own set; excited 0..1;
 *  kids: share of children; height in m; act: force one of 0..5 (jump, wave, clap, flag, watch, film); far: metres */
export function crowd(K, spots, { palette = 'summer', excited = 0.7, kids = 0.22, height = 1.62, act = null, girls = 0.5, far = 150, seed = 11, glow = 0, lift = 0 } = {}) {
  const P = { ...CROWDS.summer, ...(typeof palette === 'string' ? CROWDS[palette] : palette) }, rng = makeRng(seed + spots.length), bit = (b) => 2 ** HAS[b], one = (l) => l[Math.floor(rng.next() * l.length)];
  const items = spots.map((s) => {
    const girl = rng.next() < girls, kid = rng.next() < kids, h = (kid ? rng.range(0.66, 0.8) : rng.range(0.92, 1.08) * (girl ? 0.96 : 1)) * (height / 1.42); let bits = 1, a = act ?? (rng.next() < excited ? Math.floor(rng.next() * 3) : 4);
    const chance = (k) => rng.next() < (P.has?.[k] || 0); if (girl) { bits += bit(rng.next() < (P.has?.bun ? 0.4 : 0.15) ? 'bun' : 'long'); if (rng.next() < 0.45) bits += bit('skirt'); }
    if (chance('straw')) bits += bit('straw'); else if (chance('headkrama')) bits += bit('headkrama'); else if (chance('cap')) bits += bit('cap'); if (chance('krama')) bits += bit('krama');
    if (s.act !== undefined) a = s.act; else if (act === null) { if (chance('flag')) { bits += bit('flag'); a = 3; } else if (chance('balloon')) { bits += bit('balloon'); a = 3; } else if (chance('sticks')) { bits += bit('sticks'); a = rng.next() < 0.5 ? 0 : 3; } else if (chance('phone')) { bits += bit('phone'); a = 5; } }
    return { x: s.x, y: (s.y ?? K.height(s.x, s.z)) + lift, z: s.z, ry: (s.ry ?? 0) + (rng.next() - 0.5) * 0.5, s: h, col: [pack(s.shirt || one(P.shirt)), pack(one(P.pants)), pack(one(P.hair)), pack(one(P.skin))], act: [a, rng.next(), bits, rng.range(0.9, 1.22)], ex: s.extra || one(P.extra) };
  });
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }); const vert = [['#include <common>', PEOPLE_V], ['#include <begin_vertex>', 'vec3 kN = vec3(0.0); kPerson(transformed, kN);']];
  patch(m, 'kit-people', { uniforms: { kTime: K.U.time, kGl: { value: glow } },
    vertex: [['#include <common>', PEOPLE_V], ['#include <beginnormal_vertex>', 'vec3 kPos = position, objectNormal = normal; kPerson(kPos, objectNormal);', true], ['#include <begin_vertex>', 'vec3 transformed = kPos;', true],
      ['#include <color_vertex>', /* glsl */`{ float s = aP.x; vec3 own = color, ex = vColor.rgb / max(color, vec3(1e-3)); vColor.rgb = s < 0.5 ? own : s < 1.5 ? kUnpack(iCol.w) : s < 2.5 ? kUnpack(iCol.x) : s < 3.5 ? kUnpack(iCol.y) : s < 4.5 ? kUnpack(iCol.z) : instanceColor; vPe = vec4(position, s); vColor.rgb *= 0.72 + 0.28 * smoothstep(0.0, 0.5, position.y); }`]],
    fragment: [['#include <common>', 'varying vec4 vPe; uniform float kGl;'],
      ['#include <color_fragment>', /* glsl */`if (vPe.w > 5.5) { vec2 q = vec2(atan(vPe.x, vPe.z) * 1.6, vPe.y * 8.0) * 3.0; vec2 f = step(0.5, fract(q)); float w = f.x * 0.5 + f.y * 0.5; float far = clamp(fwidth(q.x) + fwidth(q.y), 0.0, 1.0); diffuseColor.rgb = mix(vec3(0.93, 0.90, 0.86), diffuseColor.rgb, mix(w, 0.55, far)); }`],
      ['#include <emissivemap_fragment>', 'if (vPe.w > 4.5 && vPe.w < 5.5) totalEmissiveRadiance += diffuseColor.rgb * kGl;']] });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(depth, 'kit-people-depth', { uniforms: { kTime: K.U.time }, vertex: vert });
  const g = [0, 1, 2].map((l) => personGeo(l));
  return new Pool(K, { name: 'crowd', radius: 1.2, height: 1.6, thin: 'people', keep: 12, items: items.map((i) => ({ ...i, c: i.ex })), attrs: { iCol: { size: 4, get: (i) => i.col }, iAct: { size: 4, get: (i) => i.act } },
    lods: [{ to: 17, cast: true, parts: [{ geo: g[0], mat: m, depth }] }, { to: 48, cast: false, parts: [{ geo: g[1], mat: m }] }, { to: far, cast: false, parts: [{ geo: g[2], mat: m, receive: false }] }] });
}
const persons = []; const personGeo = (l) => (persons[l] ||= person(l));

// ---- things that fly and swim ----------------------------------------------------------------------------------
const wing = (pts, col, c2) => { const p = [], c = [], w = [], idx = [], A = new THREE.Color(col), B = new THREE.Color(c2 || col); for (const k of [-1, 1]) { const b = p.length / 3; for (const [x, z, y = 0, t = 0] of pts) { p.push(x * k, y, z); const q = A.clone().lerp(B, t); c.push(q.r, q.g, q.b); w.push(k * x); } for (let i = 1; i + 1 < pts.length; i++) { if (k > 0) idx.push(b, b + i + 1, b + i); else idx.push(b, b + i, b + i + 1); } } return { p, c, w, idx }; };
function creature(kind, [c1, c2 = c1, c3 = '#f0a030']) { // length about 1, looking to +z
  const p = [], c = [], w = [], idx = [], put = (q) => { const b = p.length / 3; p.push(...q.p); c.push(...q.c); w.push(...q.w); idx.push(...q.idx.map((i) => i + b)); }, body = (rings, col) => { const b = p.length / 3, n = 6; rings.forEach(([z, r, y = 0, C = col, flat = 1]) => { const q = new THREE.Color(C); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, s = 0.8 + 0.2 * Math.sin(a); p.push(Math.cos(a) * r * flat, y + Math.sin(a) * r, z); c.push(q.r * s, q.g * s, q.b * s); w.push(0); } }); for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const A = b + j * n + i, B = b + j * n + ((i + 1) % n); idx.push(A, B, A + n, B, B + n, A + n); } };
  if (kind === 'fish') { body([[-0.42, 0.02], [-0.28, 0.06], [0, 0.17], [0.25, 0.14], [0.48, 0.015]].map(([z, r]) => [z, r, 0, z > -0.1 ? c1 : c2, 0.42]), c1); const t = new THREE.Color(c2), b = p.length / 3; p.push(0, 0, -0.38, 0, 0.17, -0.62, 0, -0.17, -0.62, 0, 0.13, 0.12, 0, 0.27, -0.12, 0, 0.09, -0.2); for (let i = 0; i < 6; i++) { c.push(t.r, t.g, t.b); w.push(0); } idx.push(b, b + 1, b + 2, b + 3, b + 4, b + 5); }
  else if (kind === 'butterfly') { body([[-0.3, 0.012], [0, 0.035], [0.3, 0.02]], '#2a2020'); put(wing([[0.02, 0.10], [0.42, 0.52, 0, 1], [0.62, 0.32, 0, 1], [0.44, -0.02, 0, 0.3], [0.02, -0.04]], c1, c2)); put(wing([[0.02, -0.02], [0.40, -0.06, 0, 0.2], [0.44, -0.34, 0, 1], [0.20, -0.46, 0, 1], [0.02, -0.14]], c2, c1)); }
  else if (kind === 'dragonfly') { body([[-0.55, 0.012], [0.05, 0.02], [0.2, 0.05], [0.38, 0.045], [0.44, 0.01]], c1); put(wing([[0.02, 0.24], [0.55, 0.34], [0.60, 0.24], [0.02, 0.16]], '#dff0ff')); put(wing([[0.02, 0.12], [0.52, 0.10], [0.54, -0.02], [0.02, 0.04]], '#dff0ff')); }
  else { const egret = kind === 'egret', sw = kind === 'swallow'; body(egret ? [[-0.42, 0.015], [-0.25, 0.05], [0, 0.085], [0.22, 0.06], [0.32, 0.035, 0.05], [0.44, 0.045, 0.08], [0.47, 0.018, 0.08, c3], [0.62, 0.004, 0.07, c3]] : [[-0.40, 0.012], [-0.22, 0.05], [0, 0.10], [0.20, 0.09, 0.02], [0.32, 0.07, 0.04], [0.38, 0.022, 0.04, c3], [0.47, 0.003, 0.03, c3]], c1);
    put(wing(sw ? [[0.04, 0.16], [0.30, 0.20, 0.02, 0.5], [0.74, -0.18, 0, 1], [0.30, 0.02, 0.01, 0.6], [0.04, -0.12]] : [[0.05, 0.16], [0.36, 0.20, 0.03, 0.3], [0.80, 0.06, 0.02, 1], [0.92, -0.10, 0, 1], [0.60, -0.10, 0.01, 0.8], [0.32, -0.12, 0.01, 0.4], [0.05, -0.14]], c1, c2)); const t = new THREE.Color(sw ? c2 : c1), b = p.length / 3; p.push(0, 0, -0.3, -0.11, 0, sw ? -0.72 : -0.56, 0, 0.005, -0.5, 0.11, 0, sw ? -0.72 : -0.56); for (let i = 0; i < 4; i++) { c.push(t.r, t.g, t.b); w.push(0); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); if (egret) { const l = new THREE.Color('#2a2a2a'); const e = p.length / 3; p.push(-0.02, -0.03, -0.3, 0.02, -0.03, -0.3, 0, -0.03, -0.85); for (let i = 0; i < 3; i++) { c.push(l.r, l.g, l.b); w.push(0); } idx.push(e, e + 1, e + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const FLOCK = { bird: { size: 0.7, speed: 9, flap: 9, amp: 0.7, glide: 0.4, colors: ['#5a5048', '#2c2826'] }, egret: { size: 1.0, speed: 7, flap: 5, amp: 0.65, glide: 0.25, colors: ['#ffffff', '#f2f4f6', '#f0b030'] }, gull: { size: 1.0, speed: 8, flap: 5, amp: 0.55, glide: 0.6, colors: ['#ffffff', '#8f9aa6', '#f0a030'] }, swallow: { size: 0.36, speed: 13, flap: 14, amp: 0.6, glide: 0.5, colors: ['#2c3a5a', '#1c2438', '#1c2438'] },
  butterfly: { size: 0.24, speed: 1.6, flap: 16, amp: 1.15, glide: 0.1, colors: ['#ffb43c', '#ff7a2a'], jitter: 1 }, dragonfly: { size: 0.24, speed: 4, flap: 60, amp: 0.3, glide: 0, colors: ['#e0482c'], jitter: 0.6 }, fish: { size: 0.6, speed: 2.4, flap: 7, amp: 0, glide: 0, colors: ['#ffb040', '#ff7a30'], swim: 1 } };
/** animals that move by themselves. at: [{ x, y, z }] centres of flocks; n: animals per flock; radius: of their circles; height: they
 *  spread over; size: m; colors: [body, wing/tail, beak]; school: 0 each its own way … 1 all together */
export function flock(K, kind, at, { n = 12, radius = 22, height = 5, size = null, speed = null, colors = null, school = 0.75, seed = 3, glow = 0 } = {}) {
  const F = FLOCK[kind], sz = size ?? F.size, sp = speed ?? F.speed, rng = makeRng(seed), N = at.length * n, A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N * 4); let i = 0;
  for (const p of at) { const ph = rng.next() * 6.28, dir = rng.sign(), R = p.radius ?? radius; for (let k = 0; k < n; k++, i++) { const own = rng.next() * 6.28, r = R * (1 + (rng.next() - 0.5) * (school > 0.5 ? 0.35 : 1.1)); A.set([p.x, (p.y ?? K.height(p.x, p.z)) + (rng.next() - 0.5) * height, p.z, r], i * 4); B.set([school * (ph + (rng.next() - 0.5) * (sz * 9) / Math.max(1, R) * Math.sqrt(n) * 0.6) + (1 - school) * own, dir * (sp / R) * (1 + (school > 0.5 ? 0 : (rng.next() - 0.5) * 0.5)), rng.next(), sz * rng.range(0.8, 1.2)], i * 4); C.set([rng.next() * 6.28, rng.next(), 0.7 + rng.next() * 0.5, 0], i * 4); } }
  const src = creature(kind, colors || F.colors), g = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4)); g.instanceCount = N;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  patch(m, 'kit-flock', { uniforms: { kTime: K.U.time, fF: { value: new THREE.Vector4(F.flap, F.amp, F.glide, F.swim || 0) }, fJ: { value: new THREE.Vector2(F.jitter || 0, radius) }, fG: { value: glow } },
    vertex: [['#include <common>', /* glsl */`attribute float aW; attribute vec4 iA, iB, iC; uniform float kTime; uniform vec4 fF; uniform vec2 fJ;
        vec3 flPath(float t) { float a = iB.x + t * iB.y; vec3 c = iA.xyz; float r = iA.w * (1.0 + 0.25 * sin(a * 2.0 + iC.x)); vec3 p = c + vec3(cos(a) * r, sin(a * 1.7 + iC.x) * r * 0.05, sin(a) * r * iC.z);
          if (fJ.x > 0.0) p += fJ.x * vec3(sin(t * 2.3 + iC.x), 0.7 * sin(t * 3.1 + iC.x * 2.0), cos(t * 2.7 + iC.x * 3.0)) * 0.8; return p; }`],
      ['#include <beginnormal_vertex>', /* glsl */`
        vec3 fp = flPath(kTime), fd = flPath(kTime + 0.08) - fp; vec3 fz = normalize(fd + vec3(1e-5)), fx = normalize(cross(vec3(0.0, 1.0, 0.0), fz)), fy = cross(fz, fx); fx = normalize(fx - fy * sign(iB.y) * -0.35 * (1.0 - fF.w)); fy = cross(fz, fx);
        vec3 fq = position; float fl = kTime * fF.x * (0.85 + 0.3 * iB.z) + iC.x; float on = smoothstep(fF.z - 0.15, fF.z + 0.15, 0.5 + 0.5 * sin(kTime * 0.7 + iC.x * 3.0)); float wa = (sin(fl) * on + 0.18) * fF.y * step(0.001, abs(aW)); { float c = cos(wa), s = sin(wa), x = abs(fq.x); fq.y += x * s; fq.x = sign(fq.x) * x * c; }
        if (fF.w > 0.0) fq.x += sin(fl - fq.z * 4.0) * 0.12 * (0.45 - fq.z);
        mat3 fm = mat3(fx, fy, fz); vec3 objectNormal = normalize(fm * normal);`, true], ['#include <begin_vertex>', 'vec3 transformed = fp + fm * (fq * iB.w);', true]],
    fragment: [['#include <common>', 'uniform float fG;'], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * fG;']] });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'kit-' + kind; K.add(mesh);
  const set = (q) => { g.instanceCount = Math.max(1, Math.ceil(N * Math.max(0.4, q.people))); }; const h = () => {}; h.quality = set; K.every(h); set(K.q); return mesh;
}
