// fx/fx.js — every effect of a race. The parts: engine/particles.js (sprites), ribbons.js (trails), decals.js (marks on the
// ground), shells.js (bubbles, auras, wind); what they are made to do: palette.js (colours, kinds of particles, grounds),
// kartfx.js (what a kart gives off), bursts.js (one-shots), auras.js (things that last).
//   kart(k, dt)                       once per frame and kart, before its events are cleared: reads its state and k.events
//   burst(kind, pos, opts)            a one-shot. opts: { kart (it moves on with it), dir, color, scale, vx, vz, normal }
//   attach(kind, kart|object, opts)   lasts until .stop(): shield comet ghost tiny giant express · glow bubble homing firework meteor
//   trail(kind)                       → { add(pos), end() }: boost rainbow comet bubble homing firework meteor express ghost smoke wind star
//   decal(kind, pos, normal, size, secs, { color })   splat cream scorch ring target
//   update(dt, camera)                once per frame, after everything else
import * as THREE from 'three';
import { Particles, frameOf, shared } from '../engine/particles.js';
import { texture } from '../engine/assets.js';
import { PAL, GROUND, COURSE_GROUND, T } from './palette.js';
import { KartFX } from './kartfx.js';
import { BURST } from './bursts.js';
import { Aura, AURA_KINDS } from './auras.js';
import { Ribbons } from './ribbons.js';
import { Decals } from './decals.js';
import { Shells } from './shells.js';

export const FX_ASSETS = ['fx/fx.webp']; // files under assets/ the effects need before a race is built (tools/fx/atlas.py draws it)

// how much of everything: how many come out, how many may live
const LEVEL = { high: { density: 1, add: 1500, soft: 420 }, mid: { density: 0.75, add: 1000, soft: 280 }, low: { density: 0.5, add: 560, soft: 150 }, vr: { density: 0.55, add: 640, soft: 170 } };
const _v = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const ease01 = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
const ONCE = new Set(['hop', 'land', 'boost', 'wall', 'hit', 'trick', 'shieldpop', 'respawn', 'mini1', 'mini2', 'mini3', 'drift1', 'drift2', 'drift3', 'comet', 'ghost', 'tiny', 'grow', 'express', 'shield']);

export class RaceFX {
  constructor({ race, group, track, dust, quality = 'high' }) {
    this.race = race; this.track = track; this.dust = dust; this.t = 0;
    this.group = new THREE.Group(); this.group.name = 'fx';
    group.add(this.group);
    const map = texture('fx/fx.webp', { srgb: false, repeat: false, aniso: 2 });
    this.parts = { add: new Particles(1500, { map, order: 5, extra: 640 }), soft: new Particles(420, { map, order: 4, sort: true, extra: 32 }) };
    this.ribbons = new Ribbons(56);
    this.decals = new Decals(640, { map, rects: this.parts.add.material.uniforms.rects.value });
    this.sun = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
    this.shells = new Shells(this.group, this.sun);
    this.group.add(this.decals.object, this.ribbons.object, this.parts.soft.object, this.parts.add.object);
    // where the camera was in the last picture (update() may also be told), and the shaders are compiled in the first ones
    this.cam = new THREE.Vector3(); this.camDir = new THREE.Vector3(0, 0, 1); this.camKnown = false; this.drawn = 0;
    this.parts.add.object.onBeforeRender = (r, scene, camera) => { this.look(camera); this.drawn++; };
    this.F = {}; for (const n of ['glow', 'fur', 'burst', 'streak', 'star', 'moon', 'flame', 'swirl', 'twinkle', 'beam', 'ring']) this.F[n] = frameOf(n);
    this.karts = new Map(); this.auras = []; this.domes = [];
    this.glowc = [0, 0, 0]; this.white2 = [2, 2, 2]; this.rain = { edge: PAL.magenta.edge, core: PAL.magenta.core, glow: PAL.magenta.glow };
    this.exhaustGrey = [0.5, 0.5, 0.54]; this.mistCol = [0.95, 0.97, 1.0]; this.creamCol = { edge: [0.5, 0.46, 0.4], core: [1, 0.94, 0.82] };
    this.o = { x: 0, y: 0, z: 0, vx: 0, vz: 0, gy: 0, nx: 0, ny: 1, nz: 0, scale: 1, kart: null, dir: null, pal: null };
    this.tint = { shade: [0, 0, 0], lit: [0, 0, 0] }; this.amb = null;
    // the course's grounds: general names mean something of their own there (dirt in Battambang is red laterite)
    const own = race?.course?.road?.ground, here = COURSE_GROUND[race?.course?.id] || {};
    this.grounds = { ...GROUND }; for (const n in here) if (GROUND[here[n]]) this.grounds[n] = GROUND[here[n]];
    this.fallback = this.grounds[own] || this.grounds.off || GROUND.dirt;
    this.setQuality(quality);
  }

  setQuality(q) { this.shells.near.value = q === 'vr' ? 1.6 : 4; /* (in the headset you sit inside your own) */ this.quality = q; const L = LEVEL[q] || LEVEL.high; this.density = L.density; this.parts.add.limit = Math.min(L.add, this.parts.add.max); this.parts.soft.limit = Math.min(L.soft, this.parts.soft.max); }
  setView(px, fov) { this.parts.add.setScale(px, fov); }
  look(camera) { const e = camera.matrixWorld.elements; this.cam.set(e[12], e[13], e[14]); this.camDir.set(-e[8], -e[9], -e[10]); this.camKnown = true; }

  // ---------------------------------------------------------------- the course's light, for smoke and dust
  readLight() {
    let scene = this.group; while (scene.parent) scene = scene.parent;
    const sun = [0, 0, 0], amb = [0, 0, 0], add = (to, c, k) => { to[0] += c.r * k; to[1] += c.g * k; to[2] += c.b * k; };
    scene.traverse((o) => {
      if (o.isDirectionalLight && o.intensity > 0) { add(sun, o.color, o.intensity * 0.3); this.sun.copy(o.position).sub(o.target.position); if (this.sun.lengthSq() > 0.01) this.sun.normalize(); else this.sun.set(0.4, 0.8, 0.4); }
      else if (o.isHemisphereLight) { add(amb, o.color, o.intensity * 0.3); add(amb, o.groundColor, o.intensity * 0.1); } else if (o.isAmbientLight) add(amb, o.color, o.intensity * 0.32);
    });
    const env = scene.environmentIntensity ?? 0.5; for (let i = 0; i < 3; i++) amb[i] = amb[i] * (0.8 + 0.7 * env) + 0.02;
    // bright enough to read at night, never brighter than white paper in the sun
    const lit = sun.map((v, i) => v * 0.95 + amb[i]), m = Math.max(...lit), k = m > 1.08 ? 1.08 / m : m < 0.32 ? 0.32 / m : 1;
    this.lightC = lit.map((v) => v * k); this.amb = amb.map((v, i) => Math.min(this.lightC[i] * 0.62, v * k * 0.85));
    // how bright it is behind the effects: the light on the road, and the haze at the end of it (stars at night: next to nothing)
    const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b, c = scene.fog?.color;
    shared.day.value = this.day = ease01((lum(...this.lightC) - 0.45) / 0.35) * (c ? 0.35 + 0.65 * ease01(lum(c.r, c.g, c.b) / 0.1) : 1);
    this.fog = scene.fog; this.scene = scene;
  }
  // the lit and the shaded colour of a puff of this albedo; glow: coloured light on it from sparks or flames
  // smoke scatters the light: its shaded side is never dark, and it takes on only half of the light's colour
  smokeTint(col, glow, k) {
    const { shade, lit } = this.tint, L = this.lightC, m = 0.5 * (0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2]);
    for (let i = 0; i < 3; i++) { const l = L[i] * 0.5 + m; lit[i] = col[i] * l + glow[i] * k * 0.3; shade[i] = col[i] * (this.amb[i] * 0.55 + l * 0.42) + glow[i] * k; }
    return this.tint;
  }
  lit(c) { const { shade, lit } = this.tint; for (let i = 0; i < 3; i++) { shade[i] = c.edge[i] * (this.lightC[i] * 0.7 + 0.1); lit[i] = c.core[i] * (this.lightC[i] + 0.12); } return this.tint; }
  gloss(col) { const { shade, lit } = this.tint; for (let i = 0; i < 3; i++) { const l = this.lightC[i]; shade[i] = col[i] * (l * 0.42 + 0.05); lit[i] = col[i] * (l + 0.1) + 0.08 * l; } return this.tint; }

  // ---------------------------------------------------------------- the ground under a kart
  groundOf(k) {
    const g = this.grounds; if (!k) return g.road;
    const s = k.surface;
    if (s === 'road' || s === 'curb') return g[s];
    if (!k.offroad) return s && g[s] && !k.air ? g[s] : g.road;
    return (this.track?.surfaceAt && g[s]) || this.fallback; // until the courses name their grounds, k.surface is only a guess
  }
  near(x, z) { let b = null, m = 1e9; for (const k of this.karts.keys()) { const d = (k.pos.x - x) ** 2 + (k.pos.z - z) ** 2; if (d < m) { m = d; b = k; } } return b && m < 900 ? this.groundOf(b) : this.fallback; }
  of(k) { let f = this.karts.get(k); if (!f) this.karts.set(k, f = new KartFX(this, k)); return f; }

  // ---------------------------------------------------------------- the interface
  kart(k, dt) { if (!this.amb) this.readLight(); if (dt > 0) this.of(k).update(Math.min(dt, 0.05)); }

  burst(kind, pos, opts = {}) {
    if (!this.amb) this.readLight();
    const o = this.o, k = opts.kart || null;
    // the same thing told twice (an event of the kart, and the race calling us for it) is shown once
    if (k && ONCE.has(kind)) { const f = this.of(k); if (this.t - (f.last[kind] ?? -9) < 0.12) return; f.last[kind] = this.t; }
    o.kart = k; o.x = pos.x; o.y = pos.y; o.z = pos.z; o.scale = opts.scale ?? 1; o.dir = opts.dir || null; o.pal = opts.color ? this.palOf(opts.color) : null; o.vx = opts.vx ?? 0; o.vz = opts.vz ?? 0; o.nx = 0; o.ny = 1; o.nz = 0; o.gy = pos.y - 0.7;
    // it moves on with the kart it happened to: the one named, or whoever is right there
    let at = k; if (!at && opts.vx === undefined) { let m = 9; for (const q of this.karts.keys()) { const d = (q.pos.x - pos.x) ** 2 + (q.pos.y - pos.y) ** 2 + (q.pos.z - pos.z) ** 2; if (d < m) { m = d; at = q; } } }
    if (at) { if (opts.vx === undefined) { o.vx = at.vel.x * 0.92; o.vz = at.vel.z * 0.92; } const n = at.normal; o.nx = n.x; o.ny = Math.max(0.3, n.y); o.nz = n.z; const y0 = at.loc?.y ?? at.pos.y; o.gy = y0 - ((pos.x - at.pos.x) * n.x + (pos.z - at.pos.z) * n.z) / o.ny; }
    else if (this.track?.locate) { const L = this.track.locate(pos, -1, this.loc ||= {}); if (Math.abs(L.y - pos.y) < 8) { o.gy = L.y; o.nx = L.ux; o.ny = L.uy; o.nz = L.uz; } }
    if (opts.normal) { o.nx = opts.normal.x; o.ny = Math.max(0.3, opts.normal.y); o.nz = opts.normal.z; }
    if (this.camKnown && (o.x - this.cam.x) ** 2 + (o.z - this.cam.z) ** 2 > 190 ** 2) return; // nobody would see it
    (BURST[kind] || BURST.puff)(this, pos.x, pos.y, pos.z, o);
  }

  attach(kind, target, opts = {}) {
    if (!this.amb) this.readLight();
    if (!AURA_KINDS.includes(kind)) kind = 'glow';
    const had = target.rig && this.auras.find((a) => a.kart === target && a.kind === kind && !a.ending);
    if (had) { had.auto = false; return had; }
    const a = new Aura(this, kind, target, opts.auto || false); if (opts.color) a.pal = this.palOf(opts.color);
    this.auras.push(a); return a;
  }
  keepAura(kind, k) { for (const a of this.auras) if (a.kart === k && a.kind === kind && !a.ending) return; this.attach(kind, k, { auto: true }); }

  trail(kind, opts = {}) {
    const s = T[kind] || T.boost, r = this.ribbons.open(s); if (opts.color) r.edge = this.palOf(opts.color).edge; if (opts.scale) r.scale = opts.scale;
    return { add: (p) => r.add(p.x, p.y, p.z), end: () => r.end() };
  }

  decal(kind, pos, normal = UP, size = 3, secs = 6, opts = {}) {
    if (!this.amb) this.readLight();
    const C = opts.color ? this.palOf(opts.color) : PAL.coral, n = normal, D = this.decals;
    if (kind === 'ring' || kind === 'target') return D.mark(frameOf('ring'), pos.x, pos.y, pos.z, n.x, n.y, n.z, size, secs, C.edge, C.core, { add: 0.6, grow: 1 });
    if (kind === 'scorch') return D.mark(frameOf('scorch'), pos.x, pos.y, pos.z, n.x, n.y, n.z, size, secs, [0.02, 0.016, 0.02], [0.08, 0.05, 0.04], { grow: 1.05, alpha: 0.8 });
    const L = this.gloss(kind === 'cream' ? [1, 0.93, 0.78] : opts.color ? _c.set(opts.color).toArray() : [1, 0.68, 0.18]);
    return D.mark(frameOf('splat', (Math.random() * 2) | 0), pos.x, pos.y, pos.z, n.x, n.y, n.z, size, secs, L.shade, L.lit, { grow: 1.3 });
  }

  // ---------------------------------------------------------------- used by the bursts
  palOf(color) { const key = String(color.getHex ? color.getHex() : color); let p = (this.pals ||= new Map()).get(key); if (!p) { _c.set(color); const e = [_c.r, _c.g, _c.b], m = Math.max(...e, 0.05), edge = e.map((v) => (v / m) ** 1.25 * 2.6); this.pals.set(key, p = { edge, core: edge.map((v) => v * 0.6 + 2.6), glow: edge.map((v) => v * 0.5) }); } return p; }
  splat(x, z, o, size, secs, edge, core) { this.decals.mark(frameOf('splat', (Math.random() * 2) | 0), x, o.gy - ((x - o.x) * o.nx + (z - o.z) * o.nz) / o.ny, z, o.nx, o.ny, o.nz, size, secs, edge, core, { grow: 1.35, alpha: 0.96 }); }
  scorch(x, z, o, size, secs, C) {
    this.decals.mark(frameOf('scorch'), x, o.gy, z, o.nx, o.ny, o.nz, size, secs, [0.02, 0.016, 0.02], [0.05, 0.03, 0.03], { grow: 1.05, alpha: 0.82 });
    this.decals.mark(frameOf('fur'), x, o.gy + 0.01, z, o.nx, o.ny, o.nz, size * 0.9, 1.6, C.edge, C.core, { grow: 1.1, add: 0.8, alpha: 0.7 }); // embers that go out
  }
  // a half ball of light that swells and thins
  dome(x, y, z, r0, r1, secs, C, o) {
    const s = this.shells.open('dome'); s.mesh.position.set(x, y, z); s.u.cA.value.setRGB(C.edge[0], C.edge[1], C.edge[2]); s.u.cB.value.setRGB(C.core[0], C.core[1], C.core[2]); s.u.add.value = 0.75;
    this.domes.push({ s, t: 0, secs, r0, r1, vx: o ? o.vx : 0, vz: o ? o.vz : 0 }); this.dome1(this.domes[this.domes.length - 1], 0);
  }
  dome1(d, dt) { d.t += dt; const u = Math.min(1, d.t / d.secs), e = 1 - (1 - u) ** 3; d.s.mesh.scale.setScalar(d.r0 + (d.r1 - d.r0) * e); d.s.mesh.position.x += d.vx * dt; d.s.mesh.position.z += d.vz * dt; d.s.u.open.value = u; d.s.u.alpha.value = (1 - u) ** 1.3 * 0.85; return u < 1; }

  update(dt, camera = null) {
    this.t += dt;
    if (!this.amb) this.readLight();
    if (camera?.matrixWorld) this.look(camera);
    if (this.fog?.isFog) { shared.fogRange.value.set(this.fog.near, this.fog.far); shared.fogTint.value.copy(this.fog.color); } else shared.fogRange.value.set(1e5, 2e5);
    for (let i = this.auras.length - 1; i >= 0; i--) if (!this.auras[i].update(dt)) this.auras.splice(i, 1);
    for (let i = this.domes.length - 1; i >= 0; i--) if (!this.dome1(this.domes[i], dt)) { this.shells.close(this.domes[i].s); this.domes.splice(i, 1); }
    // puffs are drawn lit from the left: mirror them where the sun stands on the right
    this.parts.soft.flipX = this.sun.x * -this.camDir.z + this.sun.z * this.camDir.x > 0 ? -1 : 1;
    this.shells.update(dt); this.ribbons.update(dt); this.decals.update(dt);
    this.parts.soft.update(dt, this.camKnown ? this.cam : null); this.parts.add.update(dt);
    if (this.drawn < 3) for (const o of [this.decals.object, this.ribbons.object, this.parts.soft.object, this.parts.add.object]) o.visible = true; // (see above: compiled before they are needed)
  }
}
