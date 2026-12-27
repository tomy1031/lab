// js/gfx/worlds.js — ten worlds, one rule of light: bright, almost textureless, with one hue each; what matters
// (jade figures, vermilion needles, your indigo hands) is always the most saturated thing in view.
// Whatever moves in a world — rain, a train, gears, falling leaves — moves in GAME time, so stopping is visible everywhere.
import * as THREE from 'three';
import { COLORS, GROUND } from '../config.js';
import { tinted, lit, basic, shared } from './materials.js';
import { SUN } from './shadow.js';
import { Grove } from './bamboo.js';
import { Hanging, Gong } from './setpieces.js';
import { Wave, Ripples } from './wave.js';
import { Lanterns, Echoes } from './night.js';
import { Tiles, heights } from './sky.js';
import { Gates } from './gates.js';
import { Daruma } from './daruma.js';
import { pave, paved } from './paving.js';
import { geometry } from './models.js';
import { makeRng } from '../rng.js';

const C = (h) => new THREE.Color(h);
// dark / light: the two quiet colours everything in a world is made of (js/gfx/models.js); zenith: the sky overhead; sun: where the light comes from
export const WORLDS = {
  blank:   { name: '白',       sky: 0xf1f2f3, still: 0xe6ebf4, zenith: 0xc9d3e0, floor: 0xf2f2f0, dark: 0xa3abb8, light: 0xf5f5f3, fog: 0.013, pave: ['sand', 0.17, 3.2, 0.42], drop: 'mote', sun: [-14, 16, -9] },
  bamboo:  { name: '竹',       sky: 0xe4ece5, still: 0xd9e7e2, zenith: 0xa9c3b8, floor: 0xe3e8df, dark: 0x7d9789, light: 0xe2eae1, fog: 0.017, pave: ['path', 1.1, 0.8, 0.26], drop: 'leaf', sun: [12, 20, -12] },
  station: { name: '駅',       sky: 0xefebe4, still: 0xe2e7ef, zenith: 0xb0c0d2, floor: 0xe2e0db, dark: 0x7b8694, light: 0xeeece8, fog: 0.009, pave: ['slabs', 1.2, 1.2, 0.3, -4.1], drop: 'mote', sun: [-16, 18, 10] },
  roof:    { name: '雨',       sky: 0xd5dde6, still: 0xc9d5e5, zenith: 0x8ea2ba, floor: 0xd3d9e0, dark: 0x64748a, light: 0xd2dae3, fog: 0.0075, pave: ['slabs', 2.8, 2.8, 0.32], drop: 'rain', sun: [-10, 20, 8] },
  clock:   { name: '時計',     sky: 0xefe8da, still: 0xe2e3e9, zenith: 0xc2b8a6, floor: 0xe6dfd1, dark: 0x877f72, light: 0xebe5d8, fog: 0.013, pave: ['dial', 1.7, 0, 0.27], drop: 'mote', sun: [12, 18, -8] },
  sea:     { name: '海',       sky: 0xe3eef2, still: 0xd3e4ef, zenith: 0x7fb2d2, floor: 0x2f7f9e, dark: 0x124a78, light: 0xeaf2f2, fog: 0.0065, drop: 'foam', sun: [16, 12, -10] },
  upside:  { name: '折れる街', sky: 0xe9e5ee, still: 0xdee1f0, zenith: 0xa9a7c6, floor: 0xe8e5ee, dark: 0x77748c, light: 0xe7e4ee, fog: 0.0065, pave: ['slabs', 2.3, 2.3, 0.3], drop: 'mote', sun: [-12, 20, 12] },
  // dark: what no light reaches is not to be seen (materials.js). dawn: what it turns into at the end
  night:   { name: '夜',       sky: 0x1d2850, still: 0x1a2656, zenith: 0x080d24, floor: 0x97a2c0, dark: 0x5d6988, light: 0xd3daea, fog: 0.017, pave: ['path', 1.3, 0.95, 0.1], drop: 'spark', sun: [10, 16, -14], dark1: 1, dawn: { sky: 0xf3ddd0, zenith: 0x9db7dc } },
  // open: nothing under you but what you stand on
  sky:     { name: '空',       sky: 0xf3dfd6, still: 0xdfe0f2, zenith: 0x2f6cbd, floor: 0xf1efea, dark: 0x46598a, light: 0xf6efe6, fog: 0.0054, drop: 'mote', sun: [-12, 16, -12], open: true },
  snow:    { name: '雪',       sky: 0xeaf0f8, still: 0xdfe8f5, zenith: 0x9fb4cf, floor: 0xf6f9fd, dark: 0x6f7e95, light: 0xf2f6fb, fog: 0.013, pave: ['drift', 2.6, 0, 0.28], drop: 'snow', sun: [14, 14, -10] },
};

function bakeEnvironment(renderer) {
  const env = new THREE.Scene(); env.background = C(0xdfe3ea);
  const box = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), new THREE.MeshBasicMaterial({ color: C(0xffffff).multiplyScalar(1.5), side: THREE.BackSide })); box.position.y = 3; env.add(box);
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 4.4), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x6f7f9c : C(0xffffff).multiplyScalar(4), side: THREE.DoubleSide })); const a = i / 6 * Math.PI * 2; m.position.set(Math.cos(a) * 5, 2.4, Math.sin(a) * 5); m.lookAt(0, 2, 0); env.add(m); }
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0xc9ccd4 })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.01; env.add(fl);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(env, 0.02, 0.1, 30, { position: new THREE.Vector3(0, 1.4, 0) }); pm.dispose(); return rt.texture;
}

const pale = (hex, o = {}) => lit(hex, { roughness: 0.9, env: 0.35, facet: true, ...o });
function many(geo, mat, n, fn) {
  const im = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const o = fn(i); M.compose(P.set(...o.p), Q.setFromEuler(E.set(...(o.r || [0, 0, 0]))), S.set(...(o.s || [1, 1, 1]))); im.setMatrixAt(i, M); }
  im.frustumCulled = false; return im;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function gearGeo(r, teeth, depth) {
  const s = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, q = i % 4 < 2 ? r : r * 0.86; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  for (let k = 0; k < 5; k++) { const h = new THREE.Path(), a = k / 5 * Math.PI * 2; h.absarc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.2, 0, Math.PI * 2, true); s.holes.push(h); }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -depth / 2);
}

// each builder fills a group; group.userData.tick(t) moves it in game time. put(): instances of a baked model, painted in the
// world's two colours: [x, y, z, yaw°, scale, scaleY]. Scale is the point: these places are far bigger than a room.
const D2R = Math.PI / 180, mono = () => pale(0xffffff, { vertexColors: true, roughness: 0.95, env: 0.3 });
const put = (g, w, name, list, cast = true) => { const im = many(geometry(name, w.dark, w.light), w.mat ||= mono(), list.length, (i) => { const [x, y, z, yaw = 0, s = 1, sy = s] = list[i]; return { p: [x, y, z], r: [0, yaw * D2R, 0], s: [s, sy, s] }; }); im.castShadow = cast; g.add(im); return im; };
const ringOf = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i / n * Math.PI * 2));
const TOWERS = ['office', 'condo', 'tower'];
// a block of city standing on y = 0, streets between the towers. area: [x0, x1, z0, z1]
function city(g, w, r, [x0, x1, z0, z1], step, h, keep = () => true) {
  const by = [[], [], []], low = [];
  for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) { if (!keep(x, z)) continue; const q = r(); if (q < 0.62) by[Math.floor(r() * 3)].push([x + (r() - 0.5) * step * 0.2, 0, z + (r() - 0.5) * step * 0.2, Math.floor(r() * 4) * 90, 0.8 + r() * 0.35, h * (0.55 + r() * 0.8)]); else low.push([x, z, step * (0.5 + r() * 0.25), 6 + r() * 14]); }
  TOWERS.forEach((n, i) => by[i].length && put(g, w, n, by[i], false)); if (low.length) g.add(many(box(1, 1, 1), pale(w.light), low.length, (i) => ({ p: [low[i][0], low[i][3] / 2, low[i][1]], s: [low[i][2], low[i][3], low[i][2]] })));
}
// someone is sitting at the end of the hall, in front of a circle drawn in one stroke. (docs/DESIGN.md §6: it is you)
function sitter(g, x, y, z, k) {
  const m = pale(0x8f9dba), add = (q, p, s, r = [0, 0, 0]) => { const o = new THREE.Mesh(q, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; h.add(o); }, h = new THREE.Group(), ball = new THREE.IcosahedronGeometry(1, 1), rod = new THREE.CylinderGeometry(0.72, 1, 1, 9);
  add(ball, [0, 1.3, 1], [6.4, 1.35, 3.5]); add(ball, [-4, 1.5, 1.6], [2.5, 1.3, 2.2]); add(ball, [4, 1.5, 1.6], [2.5, 1.3, 2.2]); add(rod, [0, 5, -0.4], [2.9, 6.4, 1.9]); add(ball, [0, 7.9, -0.4], [3.1, 1.25, 1.6]); add(rod, [0, 9.1, -0.4], [0.75, 1.5, 0.75]); add(ball, [0, 10.9, -0.2], [1.35, 1.75, 1.5]);
  for (const s of [-1, 1]) { add(rod, [s * 3.15, 5.9, 0], [0.75, 4.2, 0.8], [0, 0, s * 0.2]); add(rod, [s * 2.1, 3.5, 1.7], [0.6, 3.6, 0.65], [1.25, 0, s * -0.85]); } add(ball, [0, 2.9, 2.9], [1.4, 0.55, 0.8]);
  const e = new THREE.RingGeometry(9.2, 10.5, 150, 1, Math.PI * 0.62, -Math.PI * 1.93), p = e.attributes.position; for (let i = 0; i < p.count; i++) { const a = (i % 151) / 150, out = i < 151 ? 1 + 0.075 * a + 0.012 * Math.sin(a * 31) : 1 - 0.02 * Math.sin(a * 5) - 0.012 * Math.sin(a * 23); p.setXY(i, p.getX(i) * out, p.getY(i) * out); }
  const c = new THREE.Mesh(e, new THREE.MeshBasicMaterial({ color: 0x1c2b57, side: THREE.DoubleSide })); c.position.set(0, 8.6, -4); h.add(c); h.position.set(x, y, z); h.scale.setScalar(k); g.add(h);
}
// a bolt over the city, gone in a third of a second — of YOUR time. Stand still and it hangs there
function lightning() {
  const N = 44, m = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, fog: false, toneMapped: false, depthWrite: false }), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), D = new THREE.Vector3(); m.frustumCulled = false; m.visible = false; let shape = -1, rung = -1;
  const draw = (n) => { const r = makeRng(77 + n * 13), a = n === 0 ? 0.57 : n % 3 === 2 ? (r() - 0.5) * 2.4 : (r() - 0.5) * 0.36, d = 105, P = new THREE.Vector3(Math.sin(a) * d, 92, -Math.cos(a) * d), side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); let i = 0;
    const run = (p, steps, drift, w) => { p = p.clone(); for (let k = 0; k < steps && i < N; k++) { const q = p.clone().addScaledVector(side, (r() - 0.5) * 11 + drift); q.y -= 5 + r() * 4.5; D.subVectors(q, p); const L = D.length(); m.setMatrixAt(i++, M.compose(p.clone().add(q).multiplyScalar(0.5), Q.setFromUnitVectors(U, D.normalize()), S.set(w * (1 - k / steps * 0.5), L * 1.04, w * 0.6))); if (w > 0.5 && k > 1 && r() < 0.34) run(q, 5, (r() < 0.5 ? -1 : 1) * 4.5, 0.3); p = q; } };
    run(P, 17, 0, 0.75); m.count = i; m.instanceMatrix.needsUpdate = true; };
  // a strike every 7 s; the thunder arrives half a second later. → how much light it gives now, 0…1
  return { m, at(t, ev) { const n = Math.floor((t + 5.45) / 7), u = t + 5.45 - n * 7, k = n < 1 ? 0 : u < 0.05 ? u / 0.05 : Math.max(0, 1 - (u - 0.05) / 0.32); if (n !== shape && n > 0) { shape = n; draw(n - 1); } m.visible = k > 0.01; m.material.opacity = Math.min(1, k * 1.6); if (n > 0 && u > 0.5 && rung !== n) { rung = n; if (t > 0) ev.push({ type: 'thunder', p: new THREE.Vector3(0, 30, -60) }); } return k; } };
}
// the near track: a train of 100 m passes 5 m in front of you, every 13 s of YOUR time. It is a wall to whatever is thrown or
// shot through it, and whoever stands on the track is gone. The front runs toward −x; the k-th one passes you at first + 13k
const TRAIN = { v: 18, len: 101, every: 13, z: -6.7, half: 1.78, top: 4.2 };
class Rail {
  constructor() { this.first = 4; this.t0 = 0; this.x = [1e3, 1e3]; this.u = 0; this.joint = 0; }
  start(t, first = 4) { this.t0 = t; this.first = first; this.joint = -1; this.at(t, []); }
  at(t, ev) {
    const u = this.u = t - this.t0; for (const j of [0, 1]) { let k = Math.max(j, Math.ceil((u - this.first) / TRAIN.every - 1)); if ((k - j) % 2) k++; const x = TRAIN.v * (this.first + k * TRAIN.every - u); if (x > 0 && x < TRAIN.v * 1.5 && this.x[j] >= TRAIN.v * 1.5 && t > 0) ev.push({ type: 'horn', p: new THREE.Vector3(14, 2, TRAIN.z) }); this.x[j] = x; }
    // the wheels over the joint in front of you: da-dum, as fast as you move
    const on = this.x.find((x) => x < 2 && x > -TRAIN.len), n = on === undefined ? -1 : Math.floor((2 - on) / 12.55); if (n >= 0 && n !== this.joint && t > 0) ev.push({ type: 'joint', p: new THREE.Vector3(0, 0.3, TRAIN.z + TRAIN.half) }); this.joint = n;
  }
  near() { return Math.max(...this.x.map((x) => Math.max(0, 1 - Math.max(0, x - 3, -(x + TRAIN.len)) / 26))); }
  // is there a train over x now, or within s seconds?
  over(x, s = 0) { return this.x.some((f) => f - TRAIN.v * s <= x && f + TRAIN.len >= x); }
  band(z, m = 0) { return Math.abs(z - TRAIN.z) < TRAIN.half + m; }
  hits(p, m = 0, s = 0) { return this.band(p.z, m) && p.y < TRAIN.top + m && this.over(p.x, s); }
  // does a train stand between a and b (now)?
  blocks(a, b) { const z = TRAIN.z + TRAIN.half, k = (z - b.z) / (a.z - b.z); return a.z < z && b.z > z && this.over(b.x + (a.x - b.x) * k); }
  // someone who walks waits at the line while a train is there or coming, and does not stop on the track unless he belongs there
  gate(p, v) { if (!this.band(p.z, 0.75) || this.band(p.z, 0.1)) return false; const to = Math.sign(TRAIN.z - p.z); return v.z * to > 0 && this.over(p.x, 1.9); }
  keep(p, home) { if (this.band(home.z, 0.1)) p.z = Math.min(TRAIN.z + 0.9, Math.max(TRAIN.z - 0.9, p.z)); else if (home.z < TRAIN.z) p.z = Math.min(-9.4, Math.max(-11.8, p.z)); else p.z = Math.max(-4.2, p.z); return p; }
}
const BUILD = {
  blank(g, r, w) {   // a hall without walls: arches as high as houses, and someone standing at the end of it
    put(g, w, 'arch', ringOf(20, (i) => [(i % 2 ? 1 : -1) * 10.5, 0, 24 - Math.floor(i / 2) * 11.6, 90, 3.9]));
    sitter(g, 0, 6, -74, 1.75); g.add(many(box(1, 1, 1), pale(w.light), 3, (i) => ({ p: [0, 1 + i * 2, -74], s: [34 - i * 7, 2, 24 - i * 5] })));
    put(g, w, 'obelisk', [[-30, 0, -50, 0, 2.6], [30, 0, -50, 0, 2.6], [-34, 0, 8, 0, 2.6], [34, 0, 8, 0, 2.6]]);
    // the flags of the first koan: tall cloths between the arches. Is it the wind that moves? The flag? They hang still until you do
    const cloth = [0, 1.9].map((ph) => { const q = new THREE.PlaneGeometry(2.3, 9.5, 3, 14).translate(0, -4.75, 0); q.userData = { ph, o: q.attributes.position.array.slice() }; return q; }), mat = pale(0x55699a, { roughness: 0.8 }); mat.side = THREE.DoubleSide;
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(cloth[i % 2], mat); m.position.set((i % 2 ? 1 : -1) * 7.4, 12.6, 6 - Math.floor(i / 2) * 11.6); m.frustumCulled = false; g.add(m); }
    g.userData.tick = (t) => { for (const q of cloth) { const { ph, o } = q.userData, a = q.attributes.position; for (let i = 0; i < a.count; i++) { const v = -o[i * 3 + 1] / 9.5, k = Math.pow(v, 1.3), w = t * 1.9 - v * 3.4 + ph; a.setXYZ(i, o[i * 3] + Math.sin(w * 0.7) * 0.35 * k, o[i * 3 + 1] + 0.5 * k * Math.sin(w) ** 2, (Math.sin(w) * 0.85 + 0.5 * Math.sin(w * 0.53 + 1)) * k); } a.needsUpdate = true; q.computeVertexNormals(); } };
  },
  bamboo(g, r, w) {   // gates in a line, up to a hall; bamboo four storeys high
    const spots = []; while (spots.length < 84) { const a = r() * Math.PI * 2, d = 5.6 + r() * 26, x = Math.cos(a) * d, z = Math.sin(a) * d; if (z < 0 && Math.abs(x) < 5.2 + -z * 0.08) continue; spots.push([x, 0, z, r() * 360, 1.5 + r() * 0.9, 4.2 + r() * 2.2]); }
    put(g, w, 'stalk', spots); g.userData.stalks = spots; g.userData.grove = new Grove(g, [[-37, 1.5], [41, 1.42], [-88, 1.35], [92, 1.45]]);   // these four are within reach of a blade
    put(g, w, 'torii', ringOf(8, (i) => [0, 0, -9.5 - i * 5.6, 0, 2.5 - i * 0.02])); put(g, w, 'torii', [[0, 0, 11, 0, 2.5]]);
    g.add(many(box(1, 1, 1), pale(w.light), 9, (i) => ({ p: [0, i * 0.45 + 0.2, -56 - i * 1.1], s: [26 - i * 0.6, 0.45, 2] }))); put(g, w, 'hall', [[0, 4, -76, 0, 1.7]]);
    put(g, w, 'belltower', [[-15, 0, -17, 30, 2], [17, 0, -25, -30, 2.2]]);
  },
  station(g, r, w) {  // a platform at the bottom of a city; trains slide past, exactly as fast as you move
    put(g, w, 'bridge', [[58, -4, -40, 62, 1.25]], false);
    city(g, w, r, [-120, 120, -130, -34], 27, 1.05, (x, z) => !(x > 25 && x < 100 && z > -70)); city(g, w, r, [-120, 120, 30, 110], 28, 1.05);
    g.add(many(box(1, 1, 1), pale(w.light), 20, (i) => { const k = Math.floor(i / 2); return { p: [-27 + k * 6, i % 2 ? 6.1 : 3, 0], s: i % 2 ? [0.35, 0.35, 13] : [0.35, 6, 0.35], r: [0, 0, 0] }; }).translateZ(4.7));
    g.add(many(box(90, 0.014, 0.3), pale(0xd9b65a), 3, (i) => ({ p: [0, 0.008, [8.6, -4.35, -9.1][i]] })));
    g.add(many(box(180, 0.05, 0.12), pale(w.dark), 4, (i) => ({ p: [0, 0.025, [-5.95, -7.45, -13.3, -14.8][i]] }))); g.add(many(box(0.34, 0.03, 2.7), pale(w.dark), 120, (i) => ({ p: [(i - 60) * 1.1, 0.012, -6.7] })));
    /* cars stand nose out, back to back, in coupled pairs */ const mk = (n, z, yaw, paint = w) => { const m = new THREE.Group(); put(m, paint, 'train', ringOf(n, (i) => [13.1 + i * 25.1, 0.06, z, i % 2 ? -yaw : yaw, 1.05]), false); g.add(m); return m; }, dark = { dark: 0x4f5f7a, light: 0xc3ccda }, near = [mk(4, -6.7, -90, dark), mk(4, -6.7, -90, dark)], B = mk(7, -14.1, 90), rail = g.userData.rail = new Rail();
    g.userData.wind = 0; g.userData.tick = (t, ev) => { const span = 7 * 25.1 + 150; B.position.x = -248 + ((t * 8 + 120) % span); rail.at(t, ev); near.forEach((m, i) => { m.position.x = rail.x[i]; m.visible = Math.abs(rail.x[i] + 50) < 210; }); g.userData.loud = Math.max(rail.near(), 0.35 * Math.max(0, 1 - Math.max(0, B.position.x - 6, -(B.position.x + 180)) / 26)); g.userData.wind = -rail.near() * 5; };
  },
  roof(g, r, w) {   // the top of a tower, in the rain; an airliner crosses, low
    g.add(many(box(1, 1, 1), pale(w.light), 5, (i) => i === 4 ? { p: [0, -45.02, 0], s: [23, 90, 23] } : { p: [i === 0 ? -11.4 : i === 1 ? 11.4 : 0, 0.45, i === 2 ? -11.4 : i === 3 ? 11.4 : 0], s: i < 2 ? [0.4, 0.9, 23.2] : [23.2, 0.9, 0.4] }));
    put(g, w, 'tank', [[-7.6, 0, -8, 20, 1.5]]); g.userData.front = [put(g, w, 'billboard', [[7.2, 0, -9.4, -22, 1.25]])]; put(g, w, 'crane', [[62, -62, -58, 40, 3.2]], false); put(g, w, 'mast', [[-74, -90, -150, 20, 0.9]], false);
    const c = new THREE.Group(); c.position.y = -88; g.add(c); city(c, w, r, [-150, 150, -160, 120], 31, 1.55, (x, z) => Math.hypot(x, z) > 36 && Math.hypot(x + 74, z + 150) > 45);
    const jet = new THREE.Group(); put(jet, w, 'airliner', [[0, 0, 0, 0, 1]], false); g.add(jet); const bolt = lightning(); g.add(bolt.m); g.userData.tick = (t, ev) => { g.userData.flash = bolt.at(t, ev); const k = ((t * 9 + 60) % 420) - 210; jet.position.set(k * 0.82, 46, -34 - k * 0.42); jet.rotation.set(0, Math.atan2(0.82, -0.42), 0); };
  },
  clock(g, r, w) {  // inside a clock the size of a cathedral: the wheels turn exactly as much as you do
    const wheels = [[-13, 7, -15, 8, 30, 1], [3, 15, -21, 9.5, 34, -0.84], [16, 5.5, -14, 6.6, 24, 1.2], [-19, 11, 6, 8.6, 30, 0.9], [19, 12, 8, 9, 32, -0.86], [0, 9, 21, 9, 32, 0.88], [0, 25, 0, 11, 38, 0.3]];
    for (const [x, y, z, rad, n, sp] of wheels) { const m = new THREE.Mesh(gearGeo(rad, n, 0.9), pale(sp > 0 ? 0xc9bfa9 : 0xb0a48c, { roughness: 0.55, metalness: 0.2, env: 0.6 })); m.position.set(x, y, z); m.lookAt(0, y > 20 ? 0 : y, 0); m.castShadow = true; m.userData = { q: m.quaternion.clone(), sp }; g.add(m); (g.userData.ms ||= []).push(m); }
    put(g, w, 'nave', ringOf(14, (i, a) => [Math.cos(a) * 27, 0, Math.sin(a) * 27, 90 - a / D2R, 4.2])); put(g, w, 'column', ringOf(7, (i, a) => [Math.cos(a + 0.5) * 12.5, 0, Math.sin(a + 0.5) * 12.5, i * 70, 1.7]));
    put(g, w, 'clocktower', [[0, 0, -40, 0, 3.4], [-38, 0, -24, 50, 2.6], [38, 0, -24, -50, 2.6]]);
    const pend = new THREE.Group(); pend.position.set(0, 19, -5.3); const rod = new THREE.Mesh(box(0.2, 30, 0.2), pale(w.dark)); rod.position.y = -2; const bob = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.4, 18), pale(0xd9c79c, { metalness: 0.35, roughness: 0.35, env: 1 })); bob.rotation.x = Math.PI / 2; bob.position.y = -17.45; pend.add(rod, bob); g.add(pend);
    const q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1);
    // it sweeps the floor in front of you, 5.3 m away: whoever stands in its way is gone. You decide when it comes, by moving
    let side = 0, beat = 0; const hz = g.userData.hazard = { p: new THREE.Vector3(), was: new THREE.Vector3(), r: 1.15 };
    g.userData.tick = (t, ev) => { for (const m of g.userData.ms) m.quaternion.copy(m.userData.q).multiply(q.setFromAxisAngle(z, t * 0.3 * m.userData.sp)); const a = pend.rotation.z = Math.sin(t * 0.9 + 1.2) * 0.44; hz.was.copy(hz.p); hz.p.set(Math.sin(a) * 17.45, 19 - Math.cos(a) * 17.45, -5.3); if (t === 0) hz.was.copy(hz.p); const s = Math.sign(a), b = Math.floor(t * 1.5); if (t > 0 && s !== side) ev.push({ type: 'swing', p: hz.p.clone() }); if (t > 0 && b !== beat) ev.push({ type: 'tick', p: new THREE.Vector3(b % 2 ? 5 : -5, 6, -9) }); side = s; beat = b; };
  },
  upside(g, r, w) {  // the city folds: as you move, the streets rise ahead and on the right, and end up over your head
    const slabs = [[-2.1, -6.05, 1.4, 2.6], [2.1, -6.05, 1.4, 2.6], [-3.7, -5.3, 1.4, 1.6], [3.7, -5.3, 1.4, 1.6]]; g.add(many(box(1, 1, 1), pale(w.light), slabs.length, (i) => ({ p: [slabs[i][0], slabs[i][2] - 0.2, slabs[i][1]], s: [slabs[i][3], 0.4, 2] })));
    g.add(many(new THREE.CylinderGeometry(9.3, 5, 9, 9), pale(w.dark), 1, () => ({ p: [0.013, -4.53, 0.017] })));   // not exactly under you: seen dead level, the middle of its lid would lie in the plane of the eye (0 / 0), and the floor came out black
    const leaf = (x, z, yaw) => { const h = new THREE.Group(), f = new THREE.Group(); h.position.set(x, -34, z); h.rotation.y = yaw; h.add(f); g.add(h); const plate = new THREE.Mesh(box(190, 2, 210), pale(w.light)); plate.position.set(95, -1, 0); f.add(plate); city(f, w, r, [16, 170, -90, 90], 30, 0.62); return f; };
    const right = leaf(62, -10, 0), front = leaf(0, -70, Math.PI / 2), left = leaf(-62, 0, Math.PI); put(g, w, 'suspension', [[-30, -34, 30, 25, 1]], false);
    const ez = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
    const hang = g.userData.hang = new Hanging(g, w);
    g.userData.tick = (t, ev) => { g.userData.loud = hang.at(t, ev); right.rotation.z = (14 + 112 * ez(t / 26)) * D2R; front.rotation.z = (30 + 84 * ez((t - 2) / 24)) * D2R; left.rotation.z = (4 + 58 * ez((t - 5) / 26)) * D2R; };
  },
  sea(g, r, w) {   // you stand on a flat stone in the open sea; what comes is as high as a house and as wide as the world
    const u = g.userData, wave = u.wave = new Wave(g, w), rip = u.ripples = new Ripples(g); g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.3, 0.5, 11).translate(0, -0.246, 0), pale(w.light)));
    // the water: flat where you stand, long swells further out. It moves on your time as well
    const geo = new THREE.RingGeometry(1, 150, 56, 22).toNonIndexed(), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), d = Math.hypot(x, y), k = d < 1.01 ? 0.2 : 1.1 * Math.pow(150 / 1.1, (d - 1) / 149), a = Math.atan2(y, x) + (d < 1.01 ? 0 : 0.03 * Math.sin(d * 7)); p.setXYZ(i, Math.cos(a) * k, 0, -Math.sin(a) * k); } const at0 = p.array.slice(); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(0.577), 3));
    const water = new THREE.Mesh(geo, lit(w.floor, { roughness: 0.3, env: 0.7, facet: true })); water.frustumCulled = false; water.renderOrder = -2; g.add(water); u.floorless = true;
    const flow = (t) => { for (let i = 0; i < p.count; i++) { const x = at0[i * 3], z = at0[i * 3 + 2], d = Math.hypot(x, z), h = 0.012 + 0.55 * Math.min(1, Math.max(0, (d - 7) / 40)); p.array[i * 3 + 1] = -0.02 - h + h * (Math.sin(x * 0.55 + t * 0.9) * 0.5 + Math.sin(z * 0.7 - t * 0.7 + x * 0.21) * 0.5); } p.needsUpdate = true; };
    // gates standing in the water, islands, and a mountain a day's walk away, in the trough of the wave
    put(g, w, 'torii', [[0, -0.6, 17, 0, 3.4], [-15, -0.8, -23, 24, 4.2], [30, -0.8, -52, -30, 5]]); g.add(many(new THREE.ConeGeometry(1, 1, 7), pale(w.dark), 9, (i) => { const a = i / 9 * 6.283 + 0.5, d = 90 + r() * 45, s = 10 + r() * 16; return { p: [Math.sin(a) * d, s * 0.2, -Math.cos(a) * d], r: [0, r() * 3, 0], s: [s * 1.5, s * 0.8, s] }; }));
    const M = [50, -128]; g.add(many(new THREE.CylinderGeometry(0.09, 1, 1, 9), pale(0x6f8fb0), 1, () => ({ p: [M[0], 17, M[1]], s: [62, 36, 62] })), many(new THREE.CylinderGeometry(0.2, 0.98, 1, 9), pale(0xffffff), 1, () => ({ p: [M[0], 30.5, M[1]], s: [24, 10.4, 24] })));
    let was = null; u.tick = (t, ev) => { wave.at(t, ev); if (t !== was) flow(t); rip.update(was === null ? 0 : t - was); was = t; u.loud = wave.time ? 0.25 + 0.75 * wave.k : 0.12; };
  },
  night(g, r, w) {   // a street of low houses without a moon; paper lanterns hang along it
    const u = g.userData, row = [], roof = [], post = []; for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const z = 14 - i * 6.4, d = 8.2 + r() * 1.4, h = 3.1 + r() * 1.5, l = 5.7; row.push([s * (d + 2.6), h / 2, z, 5.2, h, l]); roof.push([s * (d + 2.2), h + 0.2, z, 7.0, 0.22, l + 0.5, s * 0.36]); for (let k = 0; k < 4; k++) post.push([s * (d - 0.03), h * 0.46, z - l / 2 + 0.6 + k * 1.5, 0.08, h * 0.92, 0.1]); }
    const bx = (m, L) => g.add(many(box(1, 1, 1), pale(m), L.length, (i) => ({ p: L[i].slice(0, 3), s: L[i].slice(3, 6), r: [0, 0, L[i][6] || 0] }))); bx(w.light, row); bx(w.dark, [...roof, ...post]);
    put(g, w, 'torii', [[0, 0, -13, 0, 2.6], [0, 0, 10, 0, 2.6]]); put(g, w, 'belltower', [[0, 0, -44, 0, 2.6]]); city(g, w, r, [-120, 120, -130, -70], 30, 0.7);
    const spots = []; for (const s of [-1, 1]) for (let i = 0; i < 13; i++) spots.push([s * (6.6 + (i % 2) * 0.7), 2.5 + (i % 3) * 0.22, 9 - i * 3.6, 1.35]); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) spots.push([s * (2.2 + i * 0.75), 5.2 + i * 0.12, -13, 1.5]); for (const [x, z] of [[-3.1, -8.6], [3.1, -8.6], [-4.4, -2.6], [4.4, -2.6], [-3.6, 4], [3.6, 4]]) spots.push([x, 0.42, z, 1.7]);
    const L = u.lanterns = new Lanterns(g, spots), E = u.echoes = new Echoes(); g.add(many(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xbfd0ff, fog: false }), 220, () => { const a = r() * 6.283, y = 0.16 + r() * 0.84, c = Math.sqrt(1 - y * y), d = 280; return { p: [Math.cos(a) * c * d, y * d, Math.sin(a) * c * d], s: Array(3).fill(0.12 + r() ** 3 * 0.55) }; }));
    u.stars = g.children.at(-1); L.start(0, 1); u.tick = (t) => { L.at(t); E.at(t); u.share = L.share; };
  },
  sky(g, r, w) {   // the top of a hundred-foot pole: nine stones to stand on, and the clouds a long way down
    const u = g.userData; Object.assign(u, heights(g, w, r)); u.tiles = new Tiles(g, w); u.gates = new Gates(g, w); u.floorless = true; const c = u.clouds; u.tiles.start(0); u.tick = (t, ev) => { c.position.x = Math.sin(t * 0.05) * 9; c.position.y = Math.sin(t * 0.21) * 0.7; u.tiles.at(t, ev); u.gates.at(t, ev); u.wind = 0; };
  },
  snow(g, r, w) {   // the last gate; two dragons watch, and a bell hangs where a stone can reach it
    const bell = new THREE.Group(); g.add(bell); const gong = g.userData.gong = new Gong(bell, w), dar = g.userData.daruma = new Daruma(g, 0, 0, -15.5, 2.5); g.userData.show = (d) => { bell.visible = !d; g.userData.gong = d ? null : gong; dar.on(!!d); }; g.userData.tick = (t) => gong.at(t);
    put(g, w, 'gate', [[0, 0, -30, 0, 2.5]]); g.add(many(new THREE.CylinderGeometry(1, 0.86, 1, 14), pale(w.light), 1, () => ({ p: [0, 9.2, -29.4], s: [2.75, 5.6, 2.75] }))); put(g, w, 'dragon', [[-8.2, 1.4, -13, 32, 2.7], [8.2, 1.4, -13, -32, 2.7]]); g.add(many(box(4.4, 1.4, 9), pale(w.light), 2, (i) => ({ p: [i ? 8.2 : -8.2, 0.7, -13], r: [0, (i ? -32 : 32) * D2R, 0] })));
    put(g, w, 'torii', [[0, 0, 13, 0, 2.8], [0, 0, 21, 0, 2.8], [0, 0, 29, 0, 2.8]]); put(g, w, 'obelisk', [[-19, 0, -24, 0, 1.5], [19, 0, -24, 0, 1.5]]); put(g, w, 'belltower', [[-26, 0, -8, 40, 2.4], [27, 0, -4, -40, 2.4]]);
    g.add(many(new THREE.CylinderGeometry(0.1, 0.3, 13, 5), pale(w.dark), 60, () => { let x, z; do { const a = r() * Math.PI * 2, d = 12 + r() * 30; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (Math.abs(x) < 9); return { p: [x, 6, z], r: [(r() - 0.5) * 0.14, r() * 3, (r() - 0.5) * 0.14] }; }));
    g.add(many(new THREE.ConeGeometry(60, 62, 6), pale(0xdbe4ef), 11, (i) => { const a = i / 11 * Math.PI * 2 + 0.3; return { p: [Math.cos(a) * 150, 14, Math.sin(a) * 150], r: [0, r() * 3, 0], s: [1.1, 0.9 + r() * 0.9, 1.1] }; }));
  },
};

const STORM = new THREE.Color(0x3d5180);   // at a strike the sky goes dark behind the bolt (never a white flash in the headset)
export function buildWorlds(scene, renderer) {
  scene.background = C(WORLDS.blank.sky); scene.fog = new THREE.FogExp2(WORLDS.blank.sky, 0.04); scene.environment = bakeEnvironment(renderer);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd9dae2, 1.6); scene.add(hemi);
  const key = new THREE.DirectionalLight(COLORS.dawn, 2.1); scene.add(key, key.target);
  // the shadows of what is built are drawn once per world, onto the floor only (cheap on the headset)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.002; const sc = key.shadow.camera; sc.left = sc.bottom = -42; sc.right = sc.top = 42; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
  // the sky: from the haze at the horizon to a deeper colour overhead, and a pale sun
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uA: { value: C(0xffffff) }, uB: { value: C(0xffffff) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uHalo: { value: 1 } }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uA, uB, uSun; uniform float uHalo; varying vec3 vD; void main() { vec3 d = normalize(vD); float s = dot(d, uSun); vec3 c = mix(uA, uB, smoothstep(0.02, 0.85, d.y)); c = mix(c, vec3(1.0), smoothstep(0.93, 1.0, s) * 0.35 * uHalo + smoothstep(0.9965, 0.9972, s) * 0.6); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}' })); dome.renderOrder = -20; dome.frustumCulled = false; scene.add(dome);
  const floor = new THREE.Mesh(new THREE.RingGeometry(0.01, 150, 64, 16), tinted(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, envMapIntensity: 0.25 }), paved(SUN.uSunDir))); floor.receiveShadow = true; floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // where you stand: a thin ring (stay inside it: 1 m)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 64), basic(COLORS.shade, { transparent: true, opacity: 0.6 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.008; scene.add(ring);

  // things that fall or hang: instanced slivers, moved in game time
  const N = 900, NEAR = 480, r0 = makeRng(5), P = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const a = r0() * Math.PI * 2, d = i < NEAR ? 0.24 + Math.sqrt(r0()) * 1.1 : 0.6 + Math.sqrt(r0()) * 7.5; P.set([Math.cos(a) * d, r0() * 6, Math.sin(a) * d, r0()], i * 4); }
  // what comes down has a shape: a bamboo leaf folded along its rib, a crystal with six arms (vertex colours: the light side and the other)
  const white = (g) => { g = g.index ? g.toNonIndexed() : g; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }, bit = white(new THREE.OctahedronGeometry(1, 0));
  const thin = (tris) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flatMap(([, ...t]) => t.flat())), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tris.flatMap(([k]) => Array(9).fill(k))), 3)); return g; };
  const LEAF = [[-1, 0.012], [-0.82, 0.02], [-0.45, 0.135], [-0.05, 0.16], [0.45, 0.1], [1, 0]], leaf = thin([-1, 1].flatMap((s) => LEAF.slice(1).flatMap(([x, w], i) => { const [a, v] = LEAF[i], rib = (t) => [t, 0.1 * t * t, 0], rim = (t, h) => [t, 0.1 * t * t + h * 0.55, s * h], k = s > 0 ? 1 : 0.74; return [[k, rib(a), rim(a, v), rim(x, w)], [k, rib(a), rim(x, w), rib(x)]]; })));
  const flake = thin(Array.from({ length: 6 }, (_, i) => { const c = Math.cos(i * Math.PI / 3), s = Math.sin(i * Math.PI / 3), p = (r, o) => [c * r - s * o, s * r + c * o, 0], arm = [[0, 0], [0.42, 0.085], [1, 0], [0.42, -0.085]].map((q) => p(...q)); return [[1, arm[0], arm[1], arm[2]], [1, arm[0], arm[2], arm[3]], [0.9, p(0.5, 0), p(0.68, 0), p(0.82, 0.26)], [0.9, p(0.5, 0), p(0.82, -0.26), p(0.68, 0)]]; }).flat());
  const DROP = {
    mote: { s: 0.006, v: 0.05, c: 0x7a86a4, geo: bit }, leaf: { s: 0.056, v: 0.45, c: 0x86b47e, geo: leaf },
    rain: { s: 1, v: 6.5, c: 0x6f86a6, geo: white(new THREE.OctahedronGeometry(1, 0).scale(0.004, 0.17, 0.004)) }, snow: { s: 0.021, v: 0.55, c: 0x9db3d8, geo: flake }, foam: { s: 0.0085, v: 0.32, c: 0xffffff, geo: bit },
    spark: { s: 0.0075, v: 0.03, c: 0xd9ee8e, geo: bit, n: 150 },   // at night few of them, and they shine by themselves
  };
  const drops = new THREE.InstancedMesh(bit, new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }), N); drops.frustumCulled = false; scene.add(drops); for (let i = 0; i < N; i++) drops.setColorAt(i, new THREE.Color().setScalar(0.82 + 0.3 * P[i * 4 + 3]));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  let kind = DROP.mote, t = 0, cur = null, def = WORLDS.blank;
  const built = {}, sky = C(def.sky), still = C(def.still);
  // what hangs in the air can be touched: a hand pushes leaves, motes and snow aside (they stay where they were pushed),
  // and breaks raindrops, so the way you moved remains as a tunnel in the rain until time runs again
  const O = new Float32Array(N * 6), cell = new THREE.Vector3(), ab = new THREE.Vector3(); let touched = [];
  const touch = (dt, hands) => {
    touched = []; const rain = kind === DROP.rain, damp = Math.exp(-2.6 * dt);
    for (let i = 0; i < N; i++) { const o = i * 6; if (O[o + 3] || O[o + 4] || O[o + 5]) for (let c = 0; c < 3; c++) { O[o + c] += O[o + 3 + c] * dt; O[o + 3 + c] *= damp; } }
    for (const h of hands) { if (!h.tracked) continue; const a = h.dispPrev, b = h.disp, L2 = ab.subVectors(b, a).lengthSq(), sp = Math.sqrt(L2) / dt; if (sp < 0.12 || sp > 14) continue; const reach = !rain ? 0.12 : h.holding?.type === 'drop' ? 0.34 : sp > 1.5 ? 0.24 : 0.13;   // a blow takes the drops around it along
      for (let i = 0; i < N; i++) { const k = i * 4, o = i * 6; cell.set(P[k] + O[o], P[k + 1] + O[o + 1], P[k + 2] + O[o + 2]).sub(a); const u = L2 > 1e-9 ? Math.min(1, Math.max(0, cell.dot(ab) / L2)) : 0; cell.addScaledVector(ab, -u); const d = cell.length(); if (d > reach) continue; const p = new THREE.Vector3(P[k] + O[o], P[k + 1] + O[o + 1], P[k + 2] + O[o + 2]); touched.push({ hand: h.idx, p, v: sp, dir: ab.clone().divideScalar(Math.sqrt(L2) || 1) });
        if (rain) { P[k + 1] += 3 + 3 * P[k + 3]; if (P[k + 1] > 6) P[k + 1] = 6; } else { cell.multiplyScalar(0.5 / (d + 0.02)); O[o + 3] = cell.x + ab.x / dt * 0.45; O[o + 4] = cell.y + ab.y / dt * 0.45; O[o + 5] = cell.z + ab.z / dt * 0.45; } } }
    return touched;
  };
  const moveDrops = (gdt) => {
    const go = built[cur]?.userData.gong, wave = go && !go.ready ? go : null;   // the sound of the bell blows the snow outwards as it passes
    const wind = built[cur]?.userData.wind || 0;   // a passing train drags the dust along; it hangs where it was when you stop
    for (let i = 0; i < N; i++) {
      const k = i * 4, w = P[k + 3]; P[k + 1] -= kind.v * (0.7 + 0.6 * w) * gdt; if (P[k + 1] + O[i * 6 + 1] < 0) { P[k + 1] = 6; O.fill(0, i * 6, i * 6 + 6); }
      if (wind) { const near = Math.min(1, Math.max(0, (-1.5 - P[k + 2] - O[i * 6 + 2]) / 4)); if (near) { O[i * 6] += wind * near * gdt; if (P[k] + O[i * 6] < -9) O[i * 6] += 18; } }
      if (wave) { V.set(P[k] + O[i * 6], P[k + 1] + O[i * 6 + 1], P[k + 2] + O[i * 6 + 2]).sub(wave.p); const d = V.length(), b = (wave.R - d) / 2.4; if (b > 0 && b < 1) { V.multiplyScalar(gdt * 4.2 * (1 - b) / d); O[i * 6] += V.x; O[i * 6 + 1] += V.y + gdt * 1.4 * (1 - b); O[i * 6 + 2] += V.z; } }
      const sw = kind === DROP.rain ? 0 : Math.sin(t * (0.6 + w) + w * 40) * 0.12;
      if (kind === DROP.rain) Q.identity(); else Q.setFromEuler(E.set(t * w * 2 + w * 9, w * 7 + t * w, t * (1 - w)));
      drops.setMatrixAt(i, M.compose(V.set(P[k] + sw + O[i * 6], P[k + 1] + O[i * 6 + 1], P[k + 2] + sw * 0.6 + O[i * 6 + 2]), Q, S.setScalar(kind.s * (kind === DROP.rain ? 1 : 0.62 + 0.76 * ((w * 7.3) % 1)))));
    }
    drops.instanceMatrix.needsUpdate = true;
  };
  const events = []; let dawn = 0; const DA = new THREE.Color(), DB = new THREE.Color();
  const api = {
    // cut a stalk of bamboo within reach; things the world does to whoever stands in the way; sounds it made since last asked
    get grove() { return built[cur]?.userData.grove; }, get hazard() { return built[cur]?.userData.hazard; }, get loud() { return built[cur]?.userData.loud || 0; }, get flash() { return built[cur]?.userData.flash || 0; }, get rail() { return built[cur]?.userData.rail; }, get hang() { return built[cur]?.userData.hang; }, get gong() { return built[cur]?.userData.gong; }, get wave() { return built[cur]?.userData.wave; }, get lanterns() { return built[cur]?.userData.lanterns; }, get tiles() { return built[cur]?.userData.tiles; }, get gates() { return built[cur]?.userData.gates; }, get daruma() { return built[cur]?.userData.daruma; },
    // the clock of this place; a sound that shows what it passes (at night); a ring on the water (on the sea); how far the day has broken
    get now() { return t; }, echo(p, k = 1) { built[cur]?.userData.echoes?.add(t, p, k); }, ripple(p, r) { built[cur]?.userData.ripples?.add(p, r); }, set dawn(k) { dawn = k; }, get dawn() { return dawn; }, strike(side) { built[cur].userData.gong.strike(t, side); },
    reset(def = {}, eye = 1.6) { const u = built[cur]?.userData || {}; dawn = 0; u.wave?.start(t, def.wave); u.ripples?.clear(); u.echoes?.clear(); u.lanterns?.start(t, def.lit ?? 0); u.tiles?.start(t, def.tiles); u.gates?.start(t, def.gates, eye); u.near?.(!def.gates); u.show?.(def.daruma); u.grove?.reset(); u.rail?.start(t, def.train); u.hang?.start(t, def.tower); u.gong?.start(); }, take: () => events.splice(0),
    get name() { return cur; }, touch,
    // the drops that hang around a hand that closes: how many, and they are gone from there
    pluck(p, r) { let n = 0; if (kind !== DROP.rain) return 0; for (let i = 0; i < N; i++) { const k = i * 4, o = i * 6; if (Math.hypot(P[k] + O[o] - p.x, P[k + 1] + O[o + 1] - p.y, P[k + 2] + O[o + 2] - p.z) < r) { n++; P[k + 1] = Math.min(6, P[k + 1] + 3 + 3 * P[k + 3]); } } return n; }, clear(on) { for (const m of built[cur]?.userData.front || []) m.visible = !on; }, stalk: (p) => (built[cur]?.userData.stalks || []).some(([x, , z]) => Math.hypot(p.x - x, p.z - z) < 0.36), isRain: () => kind === DROP.rain, def: () => def, floor,
    set(name) {
      if (cur === name) return; if (cur) built[cur].visible = false; cur = name; def = WORLDS[name];
      if (!built[name]) { const g = built[name] = new THREE.Group(); BUILD[name](g, makeRng(404), def); scene.add(g); }
      built[name].visible = true; for (const m of built[name].userData.front || []) m.visible = true; sky.set(def.sky); still.set(def.still); floor.material.color.set(def.floor); pave(def.pave); scene.fog.density = def.fog;
      // the rooftop and the hanging city end where the building ends
      floor.scale.setScalar(name === 'roof' ? 0.075 : name === 'upside' ? 0.062 : 1); O.fill(0); dome.material.uniforms.uB.value.set(def.zenith); const su = new THREE.Vector3(...def.sun); dome.material.uniforms.uSun.value.copy(su).normalize(); SUN.uSunDir.value.copy(su).normalize(); SUN.uEdge.value = 150 * floor.scale.x; SUN.uShade.value.set(def.floor).multiply(E._t ||= C(0xa9b6dc)); key.position.copy(su.normalize().multiplyScalar(80)); dome.material.uniforms.uHalo.value = def.dark1 ? 0.07 : 1; dawn = 0; const bu = built[name].userData; floor.visible = !bu.floorless; GROUND.y = def.open ? -16 : 0; if (def.open) SUN.uEdge.value = 0.86; ring.visible = !def.open; if (name !== 'night') shared.uDark.value = 0; bu.lanterns?.start(0, 1); bu.echoes?.clear(); bu.wave?.start(0); bu.tiles?.start(0); bu.gates?.start(0); bu.near?.(true); bu.show?.(false); bu.tick?.(0, []); events.length = 0; renderer.shadowMap.needsUpdate = true;
      kind = DROP[def.drop]; drops.count = kind.n || N; drops.geometry = kind.geo; drops.material.color.set(kind.c); t = 0; api.update(0, 0);
    },
    // k: 0 running … 1 still; w: 1 while time runs backwards (the sky sinks into indigo)
    update(gdt, k, w = 0) {
      t += gdt; built[cur]?.userData.tick?.(t, events); moveDrops(gdt);
      scene.fog.color.copy(sky).lerp(still, k); if (dawn > 0 && def.dawn) scene.fog.color.lerp(DA.set(def.dawn.sky), dawn); if (def.dark1) { shared.uDark.value = (1 - dawn) * (1 - 0.5 * (built[cur].userData.share || 0)); built[cur].userData.stars.visible = dawn < 0.6; } if (w > 0.01) scene.fog.color.lerp(STORM, 0.24 * w); scene.background.copy(scene.fog.color); dome.material.uniforms.uA.value.copy(scene.fog.color);
      key.color.set(COLORS.dawn).lerp(E._c ||= C(COLORS.aiLight), k); const fl = built[cur]?.userData.flash || 0; key.intensity = 2.1 - 0.4 * k + 0.5 * fl; dome.material.uniforms.uB.value.set(def.zenith).lerp(DB.set(def.dawn?.zenith ?? 0), def.dawn ? dawn : 0).lerp(STORM, Math.max(0.8 * fl, 0.62 * w)); if (fl) dome.material.uniforms.uA.value.lerp(STORM, 0.34 * fl); shared.uStill.value = k; shared.uBack.value = w;
    },
  };
  return api;
}
