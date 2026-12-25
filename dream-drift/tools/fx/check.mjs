// tools/fx/check.mjs — runs every effect without a browser: node tools/fx/check.mjs
// A kart is taken through every state and ground of every course, every burst, aura, trail and decal is played, at all four
// quality levels. It fails on an exception, on a number that is not a number in what goes to the graphics card, and when
// something does not end. Prints the time a frame takes for eight busy karts.
import { register } from 'node:module';
const root = new URL('../../', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export function resolve(s, c, n) {
  if (s === 'three') return { url: ${JSON.stringify(root)} + 'js/vendor/three/build/three.module.js', shortCircuit: true };
  if (s.startsWith('three/addons/')) return { url: ${JSON.stringify(root)} + 'js/vendor/three/examples/jsm/' + s.slice(13), shortCircuit: true };
  if (/js\\/(engine|fx|race|track|vendor)\\//.test(s) || c.parentURL?.includes('/js/')) return n(s, c);
  return n(s, c); }
export async function load(u, c, n) { return n(u, u.startsWith('file:') && u.endsWith('.js') ? { ...c, format: 'module' } : c); }`));
globalThis.Image = class { set src(v) { this.width = 2048; this.height = 1024; queueMicrotask(() => this.onload?.()); } };
const THREE = await import('three'), { preload } = await import(root + 'js/engine/assets.js'), { RaceFX, FX_ASSETS } = await import(root + 'js/fx/fx.js');
const { BURST } = await import(root + 'js/fx/bursts.js'), { AURA_KINDS } = await import(root + 'js/fx/auras.js'), { GROUND, COURSE_GROUND, T } = await import(root + 'js/fx/palette.js');
await preload(FX_ASSETS);
const errs = [], bad = (what) => { if (errs.length < 20) errs.push(what); };
const UP = new THREE.Vector3(0, 1, 0);
function kart(index) {
  const rootO = new THREE.Group(), visual = new THREE.Group(); rootO.add(visual);
  return { index, isHuman: index === 0, char: { id: 'x' }, rig: { root: rootO, visual, exhausts: [new THREE.Vector3(0.3, 0.6, -1.2), new THREE.Vector3(-0.3, 0.6, -1.2)], rearWheels: [new THREE.Vector3(0.75, 0, -0.8), new THREE.Vector3(-0.75, 0, -0.8)], top: new THREE.Vector3(0, 1.9, 0), wheelR: 0.35 },
    pos: new THREE.Vector3(index * 3, 0, 0), vel: new THREE.Vector3(0, 0, 18), normal: UP.clone(), heading: 0, speed: 18, vy: 0, throttle: 1, air: false, events: [], drift: { active: false, level: 0, dir: 1, charge: 0 }, loc: { d: 1, y: 0, rx: 1, rz: 0, i: 0 },
    boost: 0, comet: 0, shield: 0, ghost: 0, tiny: 0, giant: 0, express: 0, invuln: 0, cream: 0, spin: 0, slip: 0, bumpFx: 0, wallFx: 0, offroad: false, surface: undefined, finished: false };
}
function world(course, quality, surfaceAt) {
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#aabbcc', 30, 300); scene.add(new THREE.DirectionalLight('#fff', 2.4), new THREE.HemisphereLight('#acf', '#864', 1));
  const group = new THREE.Group(); scene.add(group); const race = { course: { id: course }, phase: 'race', raceTime: 5 };
  const fx = new RaceFX({ race, group, track: { locate: (p, h, o) => Object.assign(o || {}, { y: 0, ux: 0, uy: 1, uz: 0, d: p.x, i: 0 }), ...(surfaceAt ? { surfaceAt } : {}) }, dust: new THREE.Color('#fff'), quality });
  const ks = Array.from({ length: 8 }, (_, i) => kart(i)); for (const k of ks) group.add(k.rig.root); const cam = new THREE.PerspectiveCamera(); cam.position.set(0, 3, -7); cam.lookAt(0, 1, 3); fx.setView(720, 68);
  const step = (dt = 1 / 60) => { for (const k of ks) { k.pos.addScaledVector(k.vel, dt); k.rig.root.position.copy(k.pos); fx.kart(k, dt); k.events.length = 0; } cam.position.z = ks[0].pos.z - 7; cam.updateMatrixWorld(); fx.update(dt, cam); };
  return { fx, ks, step, scene, race };
}
const finite = (fx, what) => { for (const [n, P] of [['add', fx.parts.add], ['soft', fx.parts.soft]]) { const m = P.geometry.instanceCount * 24; for (let i = 0; i < m; i++) if (!Number.isFinite(P.buf[i])) return bad(`${what}: ${n}[${i % 24}] = ${P.buf[i]}`); } const R = fx.ribbons; for (let i = 0; i < R.geometry.instanceCount * 28; i++) if (!Number.isFinite(R.buf[i])) return bad(`${what}: ribbon[${i % 28}]`); for (let i = 0; i < fx.decals.used * 24; i++) if (!Number.isFinite(fx.decals.buf[i])) return bad(`${what}: decal[${i % 24}]`); };
const attempt = (what, fn) => { try { fn(); } catch (e) { bad(`${what}: ${e.stack.split('\n').slice(0, 3).join(' ')}`); } };
let played = 0;
for (const q of ['high', 'mid', 'low', 'vr']) for (const course of [...Object.keys(COURSE_GROUND), 'unknown']) attempt(`${course} ${q}`, () => {
  const w = world(course, q), k = w.ks[0]; if (q === 'vr') k.vrSeat = true;
  for (let i = 0; i < 20; i++) w.step(); k.events.push('hop'); w.step(); k.drift.active = true; for (let l = 0; l < 4; l++) { k.drift.level = l; if (l) k.events.push('driftlevel' + l); for (let i = 0; i < 12; i++) w.step(); finite(w.fx, `${course} drift ${l}`); }
  k.drift.active = false; k.drift.level = 0; k.events.push('miniturbo3', 'boost'); k.boost = 1; for (let i = 0; i < 20; i++) w.step(); k.boost = 0; k.offroad = true; for (let i = 0; i < 20; i++) w.step(); finite(w.fx, `${course} offroad`); k.offroad = false;
  k.air = true; k.padJump = true; k.vy = 9; for (let i = 0; i < 10; i++) w.step(); k.vy = -9; w.step(); k.air = false; k.events.push('land', 'trick', 'wall', 'scrape', 'hit', 'shieldpop', 'respawn', 'slipboost'); k.spin = 1; k.bumpFx = 0.2; k.bumpNx = 1; k.bumpNz = 0; k.cream = 1; for (let i = 0; i < 20; i++) w.step(); finite(w.fx, `${course} hit`); played++;
});
attempt('grounds', () => { let s = 'road'; const w = world('battambang', 'high', () => s), k = w.ks[0]; for (const g of Object.keys(GROUND)) { k.surface = g; k.offroad = g !== 'road'; k.drift.active = !k.drift.active; k.events.push('land'); for (let i = 0; i < 12; i++) w.step(); finite(w.fx, 'ground ' + g); played++; } });
for (const kind of Object.keys(BURST)) attempt('burst ' + kind, () => { for (const o of [{}, { scale: 0.6, color: '#ffb84a', dir: new THREE.Vector3(0, 0, -1) }, 'kart']) { const w = world('candy', 'high'); w.step(); w.fx.burst(kind, new THREE.Vector3(1, 0.8, 4), o === 'kart' ? { kart: w.ks[0] } : o); if (!w.fx.parts.add.alive && !w.fx.parts.soft.alive) bad(`burst ${kind}: nothing came out`); for (let i = 0; i < 40; i++) w.step(); finite(w.fx, 'burst ' + kind); for (const q of w.ks) q.vel.set(0, 0, 0); for (let i = 0; i < 260; i++) w.step(); if (w.fx.domes.length) bad(`burst ${kind}: a dome never ends`); } played++; });
for (const kind of AURA_KINDS) attempt('attach ' + kind, () => { const w = world('coral', 'high'), o = new THREE.Object3D(); w.fx.group.add(o); const h = [w.fx.attach(kind, o), w.fx.attach(kind, w.ks[1])]; w.ks[2][kind] = 0.6; for (let i = 0; i < 70; i++) { o.position.set(Math.sin(i / 9) * 3, 1, i * 0.3); w.ks[2][kind] = Math.max(0, w.ks[2][kind] - 1 / 60); w.step(); if (i % 20 === 0) finite(w.fx, 'attach ' + kind); } for (const x of h) x.stop(); for (let i = 0; i < 60; i++) w.step(); if (w.fx.auras.length) bad(`attach ${kind}: ${w.fx.auras.length} still there after stop()`); if (w.fx.shells.live.length) bad(`attach ${kind}: a shell is left`); played++; });
for (const kind of [...Object.keys(T), 'nonsense']) attempt('trail ' + kind, () => { const w = world('galaxy', 'high'), t = w.fx.trail(kind), p = new THREE.Vector3(); for (let i = 0; i < 60; i++) { p.set(Math.sin(i / 8), 1, i * 0.4); t.add(p); w.step(); } finite(w.fx, 'trail ' + kind); if (!w.fx.ribbons.geometry.instanceCount) bad(`trail ${kind}: nothing drawn`); t.end(); for (let i = 0; i < 90; i++) w.step(); if (w.fx.ribbons.list.some((r) => r.live)) bad(`trail ${kind}: never ends`); played++; });
for (const kind of ['splat', 'cream', 'scorch', 'ring', 'target']) attempt('decal ' + kind, () => { const w = world('candy', 'high'); w.fx.decal(kind, new THREE.Vector3(), UP, 3, 2); w.step(); finite(w.fx, 'decal ' + kind); played++; });
// the time of a full field in the thick of it
const w = world('battambang', 'high'); for (const k of w.ks) { k.pos.x *= 0.5; k.drift.active = true; k.drift.level = 3; k.boost = 9; k.comet = 9; k.offroad = k.index % 2 === 0; } for (let i = 0; i < 300; i++) w.step(); const a0 = w.fx.parts.add.geometry.instanceCount, t0 = performance.now(); for (let i = 0; i < 600; i++) { if (i % 60 === 0) w.fx.burst('firework', w.ks[0].pos); w.step(); } const ms = (performance.now() - t0) / 600;
console.log(`${played} effects played; eight karts drifting, boosting and in star power: ${ms.toFixed(2)} ms a frame, ${a0} + ${w.fx.parts.soft.geometry.instanceCount} sprites`);
if (errs.length) { console.error(errs.join('\n')); process.exit(1); } console.log('all effects ok');
