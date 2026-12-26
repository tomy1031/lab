// fx/kartfx.js — what one kart gives off while it drives, read from its state every frame: sparks, smoke and marks of a
// drift, flames of a boost, dust and splashes of the ground, wind, stars round a dizzy head… and the one-shot effects of
// its own events (k.events). Things that sit on the kart are drawn anew each frame (quad); things that come off it are
// particles, which keep most of the kart's speed so they trail behind it instead of shooting into the chase camera.
import * as THREE from 'three';
import { FACE, ALONG, FOOT, FLAT, REFX, REFZ, GY, NX, NZ, LIFE, ALPHA } from '../engine/particles.js';
import { S, T, PAL, DRIFT, GROUND, flameOf, hueAt } from './palette.js';

const R = Math.random, TAU = Math.PI * 2;
const hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
const ease = (t) => t * t * (3 - 2 * t), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _m = new THREE.Vector3();
const AURAS = ['shield', 'comet', 'ghost', 'tiny', 'giant', 'express', 'invuln']; // kart fields that are "seconds left" and have a look of their own

export class KartFX {
  constructor(fx, k) {
    this.fx = fx; this.k = k; this.t = R() * 10; this.acc = new Float32Array(32);
    this.wheel = [new THREE.Vector3(), new THREE.Vector3()]; this.pipe = Array.from({ length: Math.min(4, k.rig.exhausts.length) }, () => new THREE.Vector3());
    this.back = new THREE.Vector3(0, 0, -1); // where the exhausts point, body angle included
    this.level = 0; this.levelT = 9; this.driftT = 0; this.power = 0; this.air = false; this.minVy = 0; this.flame = 0; this.flameT = 9; this.kind = 'item';
    this.dizzy = 0; this.scrapeT = 0; this.launchT = 0; this.wind = null; this.windA = 0; this.rib = [null, null]; this.tail = [null, null]; this.gust = [null, null]; this.last = {}; this.bumpWas = 0; this.finished = k.finished; this.stepT = 0; this.spinWas = 0;
    this.lod = 1; this.ground = GROUND.road; this.gy = 0; this.idleT = R();
  }

  // how many of something that comes `perSec` times a second are due now
  due(slot, perSec, dt) { this.acc[slot] += perSec * dt * this.lod * this.fx.density; const n = this.acc[slot] | 0; this.acc[slot] -= n; return n > 12 ? 12 : n; }
  // the height of the road under a point beside the kart
  groundAt(x, z) { const n = this.k.normal, p = this.k.pos; return this.gy - ((x - p.x) * n.x + (z - p.z) * n.z) / Math.max(0.3, n.y); }

  // a particle that comes off this kart: keeps `keep` of its speed
  off(pool, s, x, y, z, vx, vy, vz, keep, scale = 1, edge = s.edge, core = s.core) {
    const k = this.k, o = pool.spawn(s, x, y, z, k.vel.x * keep + vx, vy, k.vel.z * keep + vz, scale, edge, core);
    if (o >= 0) { const D = pool.D; D[o + GY] = this.groundAt(x, z); D[o + REFX] = k.vel.x; D[o + REFZ] = k.vel.z; }
    return o;
  }
  flat(s, x, z, lift, scale, edge, core, keep = 0.9) {
    const k = this.k, A = this.fx.parts.add, o = this.off(A, s, x, this.groundAt(x, z) + lift, z, 0, 0, 0, keep, scale, edge, core);
    if (o >= 0) { A.D[o + NX] = k.normal.x; A.D[o + NZ] = k.normal.z; }
    return o;
  }
  // a pool of coloured light on the road for this frame
  light(x, z, size, col, alpha) {
    const n = this.k.normal, q = this.fx.white2;
    this.fx.parts.add.quad(this.fx.F.glow, x, this.groundAt(x, z) + 0.05, z, size, size, col, q, alpha, 0.7, 0, FLAT, n.x, n.y, n.z, 0.25);
  }

  update(dt) {
    const fx = this.fx, k = this.k, A = fx.parts.add, M = fx.parts.soft, rig = k.rig, F = fx.F;
    this.t += dt; this.levelT += dt; this.flameT += dt;
    if (k.bumpFx > 0) k.bumpFx -= dt; if (k.wallFx > 0) k.wallFx -= dt; // the race sets these, they run out here
    // ---- how much of it anybody can see
    const cam = fx.cam, dx = k.pos.x - cam.x, dy = k.pos.y - cam.y, dz = k.pos.z - cam.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const behind = dx * fx.camDir.x + dy * fx.camDir.y + dz * fx.camDir.z < -6;
    this.lod = !fx.camKnown ? 1 : behind && d > 9 ? 0 : d < 16 ? 1 : d < 34 ? 0.6 : d < 70 ? 0.3 : d < 120 ? 0.12 : 0;
    this.far = d;
    const h = k.heading, fwx = Math.sin(h), fwz = Math.cos(h), lx = fwz, lz = -fwx; // l: the kart's left
    this.gy = k.loc && k.loc.y !== undefined ? k.loc.y : k.pos.y;
    this.ground = fx.groundOf(k);
    this.fwx = fwx; this.fwz = fwz; this.lx = lx; this.lz = lz;

    // ---- where the wheels and pipes are, with the body's drift angle
    rig.visual.updateWorldMatrix(true, false);
    const W = rig.visual.matrixWorld, e = W.elements;
    for (let i = 0; i < 2; i++) { const w = this.wheel[i].copy(rig.rearWheels[i]).applyMatrix4(W); w.y = this.groundAt(w.x, w.z); }
    for (let i = 0; i < this.pipe.length; i++) this.pipe[i].copy(rig.exhausts[i]).applyMatrix4(W);
    const bl = 1 / Math.max(1e-4, Math.hypot(e[8], e[9], e[10])); this.back.set(-e[8] * bl, -e[9] * bl, -e[10] * bl);
    this.size = Math.hypot(e[0], e[1], e[2]); // a giant's flames are giant too

    this.mini = 0; for (const ev of k.events) if (ev.startsWith('miniturbo')) this.mini = +ev.slice(-1);
    for (const ev of k.events) this.event(ev);
    this.landing();
    for (const a of AURAS) if (k[a] > 0 && this.lod > 0 && (a !== 'invuln' || (k.spin <= 0 && !(k.shield > 0) && !(k.comet > 0)))) fx.keepAura(a, k); // drawn from the state, if nobody attached them
    if (this.lod === 0) { this.quiet(); this.power = 0; this.bumpWas = k.bumpFx; return; }

    this.drift(dt); this.flames(dt); this.chimney(dt); this.dust(dt); this.air_(dt); this.contact(dt); this.head(dt); this.windRush(dt);
    if (k.finished && !this.finished) { this.finished = true; if (k.isHuman || k.finishPlace <= 3) fx.burst('confetti', _m.copy(k.pos).setY(k.pos.y + 2.5), { kart: k }); }
  }

  quiet() { for (const key of ['rib', 'tail', 'gust']) for (let i = 0; i < 2; i++) { this[key][i]?.end(); this[key][i] = null; } for (let i = 0; i < 2; i++) this.fx.decals.skidEnd(this.k.index * 2 + i); if (this.wind) { this.fx.shells.close(this.wind); this.wind = null; } this.windA = 0; }

  // the race's names for what just happened to this kart
  event(ev) {
    const { fx, k } = this, p = _m;
    if (ev === 'hop') { fx.burst('hop', p.copy(k.pos), { kart: k }); }
    else if (ev === 'land') { fx.burst('land', p.copy(k.pos), { kart: k, scale: clamp(-this.minVy / 9, 0.6, 1.6) }); this.minVy = 0; this.air = false; }
    else if (ev.startsWith('driftlevel')) fx.burst('drift' + ev.slice(-1), p.copy(k.pos), { kart: k });
    else if (ev.startsWith('miniturbo')) fx.burst('mini' + ev.slice(-1), p.copy(this.pipe[0]), { kart: k });
    else if (ev === 'boost') { this.kind = this.mini ? 'mini' + this.mini : k.boostKind || 'item'; if (!this.mini) fx.burst('boost', p.copy(this.pipe[0]), { kart: k }); }
    else if (ev === 'slipboost') { this.kind = 'slip'; }
    else if (ev === 'trick') fx.burst('trick', p.copy(k.pos), { kart: k });
    else if (ev === 'chargejump') fx.burst('land', p.copy(k.pos), { kart: k, scale: 1.4 });
    else if (ev === 'wall') fx.burst('wall', this.wallPoint(p), { kart: k });
    else if (ev === 'scrape') this.scrapeT = 0.14;
    else if (ev === 'hit') fx.burst('hit', p.copy(k.pos).setY(k.pos.y + 0.9), { kart: k });
    else if (ev === 'shieldpop') fx.burst('shieldpop', p.copy(k.pos).setY(k.pos.y + 1), { kart: k });
    else if (ev === 'respawn') { this.quiet(); fx.burst('respawn', p.copy(k.pos), { kart: k }); }
  }

  // the side of the kart that is against the wall
  wallPoint(out) { const L = this.k.loc, s = Math.sign(L.d || 1); return out.set(this.k.pos.x + (L.rx || 0) * s * 1.0, this.k.pos.y + 0.45, this.k.pos.z + (L.rz || 0) * s * 1.0); }

  landing() {
    const k = this.k;
    if (k.air) { this.air = true; this.minVy = Math.min(this.minVy, k.vy); }
    else if (this.air) { this.air = false; const v = -this.minVy; this.minVy = 0; if (v > 2) this.fx.burst('land', _m.copy(k.pos), { kart: k, scale: clamp(v / 9, 0.6, 1.6) }); }
  }

  // ---------------------------------------------------------------- the drift: a hot star at each rear wheel
  drift(dt) {
    const { fx, k } = this, A = fx.parts.add, M = fx.parts.soft, F = fx.F, n = k.normal;
    const on = k.drift.active && !k.air, lv = k.drift.level;
    if (lv !== this.level) { if (lv > this.level) this.levelT = 0; this.level = lv; }
    this.driftT = on ? this.driftT + dt : 0;
    this.power += ((on ? 1 : 0) - this.power) * (1 - Math.exp(-(on ? 16 : 14) * dt));
    const dir = k.drift.dir || k.driftDir || 1, speed01 = clamp(Math.abs(k.speed) / 20, 0, 1.2);
    const gnd = this.ground, dead = this.power < 0.03 || (!on && this.power < 0.5);
    for (let i = 0; i < 2; i++) {
      const w = this.wheel[i], own = i === 0 ? 1 : -1, outer = own === dir; // turning right, the left wheel is the outer one
      // sideways out of the corner, and a bit to the wheel's own side
      let ox = this.lx * (dir * 0.75 + own * 0.45), oz = this.lz * (dir * 0.75 + own * 0.45);
      const x = w.x - this.fwx * 0.24 + ox * 0.12, z = w.z - this.fwz * 0.24 + oz * 0.12, y = this.groundAt(x, z);
      // ---- the mark on the road
      const spinning = k.spin > 0 && !k.air && k.speed > 3, launch = this.launchT > 0 && !k.air;
      if ((on || spinning || launch) && (gnd.smoke || this.far < 40) && this.far < 60) {
        const c = DRIFT[lv], a = (gnd.smoke ? 0.72 : 0.3) * Math.min(1, launch && !on ? 1 : on ? this.driftT * 5 : 0.8), hw = 0.27 * this.size, vx = this.lx, vz = this.lz, up = -(vx * n.x + vz * n.z) / Math.max(0.3, n.y);
        fx.glowc[0] = c.edge[0] * 0.5; fx.glowc[1] = c.edge[1] * 0.5; fx.glowc[2] = c.edge[2] * 0.5;
        fx.decals.skid(k.index * 2 + i, w.x, y, w.z, vx * hw, up * hw, vz * hw, a, on && lv ? fx.glowc : null);
      } else fx.decals.skidEnd(k.index * 2 + i);
      if (dead) { if (this.rib[i]) { this.rib[i].end(); this.rib[i] = null; } continue; }

      // ---- the star: fine coloured rays, a white thorny heart, a halo, light on the road
      const C = lv === 3 ? PAL.magenta : DRIFT[lv], next = lv === 0 ? 0.7 : lv === 1 ? 1.45 : 2.4, prev = lv === 0 ? 0 : lv === 1 ? 0.7 : 1.45;
      const charge = lv === 3 ? 1 : clamp((k.drift.charge - prev) / (next - prev), 0, 1);
      const pop = 1 + 0.75 * Math.exp(-this.levelT * 8) * (lv ? 1 : 0);
      const base = (lv === 0 ? 0.36 + 0.4 * charge : 1.2 + 0.16 * (lv - 1) + 0.12 * charge) * (outer ? 1 : 0.8) * this.power * pop * this.size;
      const rate = 15 + lv * 2, T0 = this.t * rate + i * 7.3, step = Math.floor(T0), f = ease(T0 - step); // shapes melt into each other, the brightness stays
      const by = y + 0.17 * this.size, strong = lv === 0 ? 0.55 : 1;
      let edge = C.edge, core = C.core;
      if (lv === 3) { const q = hueAt(0.86 + 0.14 * Math.sin(this.t * 9 + i)); edge = q.edge; }
      A.quad(F.glow, x, by, z, base * 1.6, base * 1.35, C.glow, C.edge, 0.42 * strong, 0.6, 0, FACE, 0, 1, 0, 0.7, y, 0.25);
      this.light(x, z, base * 2.9, C.glow, 0.6 * strong);
      // a fan of spikes, thrown outwards and back along the road; each one shoots out, thins and is gone in a tenth of a second
      const bx = -this.fwx, bz = -this.fwz, out = outer ? 1 : 0.6, spikes = Math.round([2, 6, 8, 9][lv] * (0.4 + 0.6 * this.lod));
      for (let j = 0; j < spikes; j++) {
        const T1 = this.t * (7 + 3 * hash(j + i * 9.1)) + hash(j * 3.7 + i) * 7, id = Math.floor(T1), u = T1 - id, h1 = hash(id * 1.7 + j * 11.3 + i * 37.1), h2 = hash(id * 2.3 + j * 5.9 + i * 3.3), h3 = hash(id * 3.1 + j * 17.7);
        const an = -0.5 + 1.75 * h1, el = 0.06 + 0.85 * h2 * h2, ca = Math.cos(an), sa = Math.sin(an), hx = bx * ca + ox * sa, hz = bz * ca + oz * sa, q = 1 / Math.hypot(hx, el, hz);
        const L = base * (0.6 + 1.1 * h3) * (0.4 + 0.6 * (1 - (1 - u) ** 2)), r = base * (0.1 + 0.45 * u) + L, c = lv === 3 ? hueAt(0.8 + 0.5 * h1 + this.t * 0.5) : C;
        A.quad(F.streak, x + hx * q * r, by - 0.05 + el * q * r, z + hz * q * r, base * (0.2 + 0.12 * h2) * (1.1 - 0.6 * u), L * 1.25, c.edge, core, Math.min(1, u * 7) * (1 - u * u) * strong, 0.4, 0, FOOT, -hx * q, -el * q, -hz * q, 0.4, y - 0.05, 0.1);
      }
      if (lv === 2) for (let j = 0; j < 2; j++) { // amber: it burns
        const an = 0.35 + 0.75 * j + 0.2 * Math.sin(this.t * 13 + j * 2), hx = bx * Math.cos(an) + ox * Math.sin(an), hz = bz * Math.cos(an) + oz * Math.sin(an), q = 1 / Math.hypot(hx, 0.42, hz);
        A.quad(F.flame + (this.t * 17 + j * 3.3 + i * 2) % 8, x, by - 0.1, z, base * 0.46, base * (0.98 - 0.22 * j), C.edge, C.core, 0.9, 0.35, 0, FOOT, hx * q, 0.42 * q, hz * q, 0.3, y - 0.05, 0.1, j ? 1 : -1);
      }
      for (let j = 0; j < 2; j++) {
        const id = step + j, a = j ? f : 1 - f, h1 = hash(id + i * 31), s = base * (0.9 + 0.22 * hash(id + 5));
        A.quad(F.fur + (id & 3), x, by, z, s * 1.45, s * 1.3, edge, core, a * strong, 0.2, h1 * TAU, FACE, 0, 1, 0, 0.55, y, 0.12);
        A.quad(F.burst + ((id + 1) & 3), x, by, z, s * (0.92 - 0.16 * fx.day), s * (0.84 - 0.14 * fx.day), edge, core, a * strong, 0.1, h1 * 11, FACE, 0, 1, 0, 0.6, y, 0.05);
      }

      // ---- what flies off it. Backwards along the road, outwards, up; seen from the kart
      for (let m = this.due(i, (lv === 0 ? 10 : lv === 1 ? 34 : lv === 2 ? 46 : 44) * (0.7 + 0.5 * charge) * out, dt); m > 0; m--) {
        const q = lv === 3 ? hueAt(R()) : C, b = 2 + R() * 6, s = (0.4 + R()) * (2.2 + lv), u = 0.8 + R() ** 1.5 * (lv === 2 ? 5.6 : 3.8);
        this.off(A, lv > 1 && R() < 0.5 ? S.sparkBig : S.spark, x, y + 0.12, z, bx * b + ox * s, u, bz * b + oz * s, 0.94, 0.85 + lv * 0.14, q.edge, q.core);
      }
      if (lv === 1 || (lv === 3 && R() < 0.4)) for (let m = this.due(2 + i, 15 * out, dt); m > 0; m--) { // blue: it crackles
        const a = R() * TAU, vx = Math.cos(a), vz = Math.sin(a);
        const o = this.off(A, S.bolt, x + vx * 0.25, y + 0.18 + R() * 0.2, z + vz * 0.25, vx * 2 + ox, 1.6 * R(), vz * 2 + oz, 1, 0.85 + 0.4 * R(), C.edge, C.core);
        if (o < 0) break;
      }
      if (lv === 2) for (let m = this.due(2 + i, 14 * out, dt); m > 0; m--) { // amber: a fan of fire
        const s = 1 + R() * 3; this.off(A, S.fire, x + bx * 0.2, y + 0.16, z + bz * 0.2, bx * (1.5 + 4 * R()) + ox * s, 0.4 + 1.6 * R(), bz * (1.5 + 4 * R()) + oz * s, 0.93, 0.75, C.edge, C.core);
        if (R() < 0.5) this.off(A, S.ember, x, y + 0.1, z, bx * 3 + ox * s * 1.4, 2 + 4 * R(), bz * 3 + oz * s * 1.4, 0.92, 1, C.edge, C.core);
      }
      if (lv === 3) { // magenta to rainbow: small stars circle the wheel, twinkles stay in the air
        for (let j = 0; j < 3; j++) {
          const a = this.t * 7.5 * own + (j / 3) * TAU, q = hueAt(this.t * 0.4 + j / 3), r = 0.62 * this.size * (0.9 + 0.1 * Math.sin(a * 2));
          A.quad(F.star, x + Math.cos(a) * r, y + 0.36 + 0.2 * Math.sin(a + 1), z + Math.sin(a) * r, 0.25 * this.size, 0.25 * this.size, q.edge, q.core, this.power, 0.25, a * 1.3, FACE, 0, 1, 0, 0.35);
        }
        for (let m = this.due(4 + i, 14 * out, dt); m > 0; m--) { const q = hueAt(R()); this.off(A, S.twinkle, x + (R() - 0.5) * 0.7, y + 0.2 + R() * 0.6, z + (R() - 0.5) * 0.7, bx * 4 * R() + ox * 2, 0.6 + 1.5 * R(), bz * 4 * R() + oz * 2, 0.85, 1, q.edge, q.core); }
      }
      // ---- the tyre writes light on the road
      if (lv > 0 && this.lod > 0.5) {
        const want = lv === 3 ? T.rainbow : T.tyre;
        if (this.rib[i] && this.rib[i].s !== want) { this.rib[i].end(); this.rib[i] = null; }
        this.rib[i] ||= fx.ribbons.open(want);
        if (lv < 3) this.rib[i].edge = C.edge;
        this.rib[i].scale = outer ? 1 : 0.75;
        this.rib[i].add(x, y + 0.14, z);
      }
      // ---- tyre smoke, tinted by the light of the sparks
      if (on && gnd.smoke) for (let m = this.due(6 + i, (outer ? 17 : 8) * speed01, dt); m > 0; m--) {
        const L = fx.smokeTint(gnd.col, C.glow, lv ? 0.2 : 0);
        const bk = R() * 0.3; this.off(M, S.puff, x + bx * (0.35 + bk) + ox * 0.25, y + 0.24, z + bz * (0.35 + bk) + oz * 0.25, bx * (1 + 2 * R()) + ox * (1.4 + 2.2 * R()), 0.5 + 0.9 * R(), bz * (1 + 2 * R()) + oz * (1.4 + 2.2 * R()), 0.62, 0.78 + 0.35 * R(), L.shade, L.lit);
      }
    }
    if (dead) return;
  }

  // ---------------------------------------------------------------- a kart with a chimney (a point called smoke in its model) puffs, faster with speed
  chimney(dt) {
    const { fx, k } = this, node = this.smoke === undefined ? (this.smoke = k.rig.car?.part('smoke') || null) : this.smoke;
    if (!node || this.far > 60) return;
    for (let m = this.due(11, 5 + 7 * Math.min(1, Math.abs(k.speed) / 25), dt); m > 0; m--) {
      const p = _m.copy(node.position).applyMatrix4(k.rig.visual.matrixWorld), L = fx.smokeTint(k.boost > 0 ? PAL.white.glow : fx.exhaustGrey, PAL.white.glow, 0);
      this.off(fx.parts.soft, S.puff, p.x, p.y, p.z, (R() - 0.5) * 0.7, 3 + R(), (R() - 0.5) * 0.7, 0.8, 0.5 + 0.35 * R(), L.shade, L.lit); // up and over the camera
    }
  }

  // ---------------------------------------------------------------- the exhausts: idle puffs, and the flames of a boost
  flames(dt) {
    const { fx, k } = this, A = fx.parts.add, M = fx.parts.soft, F = fx.F, on = k.boost > 0 || k.comet > 0 || k.express > 0;
    if (on && this.flame < 0.02) this.flameT = 0;
    this.flame += ((on ? 1 : 0) - this.flame) * (1 - Math.exp(-(on ? 26 : 9) * dt));
    const b = this.back, up = 0.1;
    this.launchT = Math.max(0, this.launchT - dt);
    const race = fx.race;
    if (race && race.phase === 'race' && race.raceTime < 1.4 && k.throttle > 0.2 && Math.abs(k.speed) < 13 && !k.air) this.launchT = 0.1;
    if (this.launchT > 0) for (let i = 0; i < 2; i++) for (let m = this.due(8 + i, 20, dt); m > 0; m--) {
      const w = this.wheel[i], L = fx.smokeTint(this.ground.col, PAL.white.glow, 0);
      this.off(M, S.puff, w.x - this.fwx * 0.3, w.y + 0.22, w.z - this.fwz * 0.3, -this.fwx * (2 + 3 * R()) + (R() - 0.5) * 2, 0.8 + R(), -this.fwz * (2 + 3 * R()) + (R() - 0.5) * 2, 0.25, 0.9, L.shade, L.lit);
    }
    if (this.flame < 0.03) {
      for (let i = 0; i < 2; i++) if (this.tail[i]) { this.tail[i].end(); this.tail[i] = null; }
      // ticking over: a small puff from each pipe in turn
      if (this.far < 22 && Math.abs(k.speed) < 7) for (let m = this.due(10, 7, dt); m > 0; m--) {
        const p = this.pipe[(this.idle = (this.idle | 0) + 1) % this.pipe.length], L = fx.smokeTint(fx.exhaustGrey, PAL.white.glow, 0);
        this.off(M, S.wisp, p.x + b.x * 0.1, p.y, p.z + b.z * 0.1, b.x * 1.4 + (R() - 0.5) * 0.4, 0.5 + 0.5 * R(), b.z * 1.4 + (R() - 0.5) * 0.4, 0.4, 1, L.shade, L.lit);
      }
      return;
    }
    const lvl = this.kind === 'mini3' || this.kind === 'express' ? 3 : this.kind === 'mini2' || this.kind === 'item' || this.kind === 'start' ? 2 : 1;
    const rainbow = k.comet > 0 || this.kind === 'mini3', two = flameOf(this.kind);
    let C = two[0]; const D = two[1], E = two[2];
    const kick = Math.exp(-this.flameT * 7), len = (1.15 + 0.18 * lvl + 0.85 * kick) * this.flame * this.size, wid = (0.42 + 0.04 * lvl + 0.14 * kick) * Math.sqrt(this.flame) * this.size;
    // (a comet runs through all colours, a full charge stays magenta at heart)
    if (rainbow) { const q = hueAt(k.comet > 0 ? this.t * 1.1 : 0.86 + 0.09 * Math.sin(this.t * 7)); fx.rain.edge = q.edge; fx.rain.core = q.core; fx.rain.glow = PAL.magenta.glow; C = fx.rain; }
    for (let i = 0; i < this.pipe.length; i++) {
      const p = this.pipe[i], px = p.x + b.x * 0.05, py = p.y + b.y * 0.05, pz = p.z + b.z * 0.05;
      // blown back and a little up and apart, so from behind you see tongues and not dots
      const side = i % 2 === 0 ? 1 : -1, wob = Math.sin(this.t * 23 + i * 2) * 0.05;
      const ax = b.x + this.lx * side * (0.13 + wob), ay = b.y + up + 0.06 * Math.sin(this.t * 17 + i * 3), az = b.z + this.lz * side * (0.13 + wob), al = 1 / Math.hypot(ax, ay, az);
      const fr = (this.t * 15 + i * 3.4) % 8, fr2 = (this.t * 19 + i * 5.1 + 4) % 8;
      A.quad(F.glow, px + b.x * 0.2, py, pz + b.z * 0.2, wid * 2.6, wid * 2.4, D.glow, D.edge, 0.4 * this.flame, 0.6, 0, FACE, 0, 1, 0, 0.4);
      A.quad(F.flame + fr, px, py, pz, wid * 1.65, len * 1.15, C.edge, C.core, 0.95, 0.25, 0, FOOT, ax * al, ay * al, az * al, 0.15, -1e4, 0, side);
      A.quad(F.flame + fr2, px, py, pz, wid * 1.15, len * 0.6, D.edge, D.core, 0.9, 0.3, 0, FOOT, ax * al, ay * al, az * al, 0.3, -1e4, 0, -side);
      A.quad(F.swirl, px, py, pz, wid * (1.05 + 0.5 * kick), wid * (1.05 + 0.5 * kick), E.edge, E.core, 0.95 * this.flame, 0.35, -this.t * 16 * side, FACE, 0, 1, 0, 0.35);
      for (let m = this.due(12 + i, 20 + 22 * kick, dt); m > 0; m--) {
        const v = 3.5 + 5 * R(), q = k.comet > 0 ? hueAt(R()) : rainbow ? hueAt(0.74 + 0.24 * R()) : C;
        this.off(A, S.fire, px + b.x * len * 0.5, py + b.y * len * 0.5 + 0.06, pz + b.z * len * 0.5, ax * v + (R() - 0.5) * 1.6, 0.3 + 0.9 * R(), az * v + (R() - 0.5) * 1.6, 0.95, 0.8 + 0.5 * R(), q.edge, q.core);
      }
      for (let m = this.due(16 + i, 11 + 30 * kick, dt); m > 0; m--) { const v = 5 + 8 * R(), q = rainbow ? hueAt(R()) : R() < 0.3 ? D : C; this.off(A, S.spark, px, py, pz, ax * v + (R() - 0.5) * 3, 0.5 + 2.5 * R(), az * v + (R() - 0.5) * 3, 0.94, 1, q.edge, q.core); }
    }
    this.light(k.pos.x - this.fwx * 2.0 * this.size, k.pos.z - this.fwz * 2.0 * this.size, 3.6 * this.size, C.glow, 0.62 * this.flame * (1 + kick));
    // two thin lines of light drawn by the rear corners
    if (this.lod > 0.5 && on) for (let i = 0; i < 2; i++) {
      const r = (this.tail[i] ||= fx.ribbons.open(T.boost)); r.edge = C.edge; r.alpha = 0.7;
      const s = i ? -1 : 1; r.add(this.wheel[i].x + this.lx * s * 0.15 - this.fwx * 0.35, this.wheel[i].y + 0.62 * this.size, this.wheel[i].z + this.lz * s * 0.15 - this.fwz * 0.35);
    }
  }

  // ---------------------------------------------------------------- the ground: dust, clippings, splashes
  bit(g) { const r = R(); let b = g.bits[0]; for (const q of g.bits) if (r <= q.upTo) { b = q; break; } return b; }
  dust(dt) {
    const { fx, k } = this, A = fx.parts.add, M = fx.parts.soft, g = this.ground, v = Math.abs(k.speed);
    if (k.air || v < 3 || !(g.dust > 0 || g.water > 0 || g.bits || g.mist > 0)) return;
    const strong = clamp(v / 16, 0.2, 1.2) * (k.drift.active ? 1.7 : 1) * (k.spin > 0 ? 1.5 : 1);
    const film = g.dust < 0.2 && !k.drift.active && !(k.boost > 0) && !(k.spin > 0); // the thin film on asphalt only rises when the tyres tear at it
    for (let i = 0; i < 2; i++) {
      const w = this.wheel[i], own = i ? -1 : 1, bx = -this.fwx, bz = -this.fwz;
      if (g.dust > 0 && !film) for (let m = this.due(20 + i, 17 * g.dust * strong, dt); m > 0; m--) {
        const L = fx.smokeTint(g.air, PAL.white.glow, 0), bk = 0.2 + 0.3 * R();
        const o = this.off(M, S.puff, w.x + bx * bk, w.y + 0.2, w.z + bz * bk, bx * 1.5 + this.lx * own * (0.5 + 1.6 * R()), 0.6 + 1.1 * R(), bz * 1.5 + this.lz * own * (0.5 + 1.6 * R()), 0.55, 0.9 + 0.6 * R(), L.shade, L.lit);
        if (o < 0) break; M.D[o + LIFE] *= g.slow; M.D[o + ALPHA] = 0.34 + 0.34 * Math.min(1, g.dust);
      }
      if (g.mist > 0 && v > 8) for (let m = this.due(22 + i, 11 * g.mist * strong, dt); m > 0; m--) { // wet ground: a pale veil low behind the wheels
        const L = fx.smokeTint(fx.mistCol, PAL.white.glow, 0), o = this.off(M, S.wisp, w.x + bx * 0.4, w.y + 0.22, w.z + bz * 0.4, bx * 1.2 + this.lx * own * (0.3 + R()), 0.5 + 0.8 * R(), bz * 1.2 + this.lz * own * (0.3 + R()), 0.7, 1.7, L.shade, L.lit); if (o < 0) break; M.D[o + ALPHA] = 0.24;
      }
      if (g.water) {
        for (let m = this.due(22 + i, 17 * g.water * strong, dt); m > 0; m--) {
          const L = fx.smokeTint(g.tint || g.col, PAL.white.glow, 0);
          this.off(M, S.splash, w.x + bx * 0.3 + this.lx * own * 0.15, w.y + 0.42, w.z + bz * 0.3 + this.lz * own * 0.15, bx * 1.2 + this.lx * own * (1.6 + 1.8 * R()), 1.4 + 1.6 * R(), bz * 1.2 + this.lz * own * (1.6 + 1.8 * R()), 0.72, 0.65 + 0.5 * strong * R(), L.shade, L.lit);
        }
        for (let m = this.due(24 + i, 22 * g.water * strong, dt); m > 0; m--) { const L = fx.smokeTint(g.tint || g.col, PAL.white.glow, 0); this.off(M, S.drop, w.x, w.y + 0.2, w.z, bx * 2 + this.lx * own * (1 + 4 * R()), 2.5 + 3.5 * R(), bz * 2 + this.lz * own * (1 + 4 * R()), 0.75, 1, L.shade, L.lit); }
      }
      if (g.bits && this.lod > 0.25) for (let m = this.due(26 + i, 15 * g.rate * strong, dt); m > 0; m--) {
        const b = this.bit(g), c = b.cols[(R() * b.cols.length) | 0], up = b.kind === 'bubble' ? 1 : 2 + 3.5 * R(), kind = S[b.kind];
        if (g.glow) { const q = hueAt(0.5 + 0.4 * R()); this.off(A, kind, w.x, w.y + 0.15, w.z, bx * 3 + this.lx * own * 2 * R(), 0.6 + 1.6 * R(), bz * 3 + this.lz * own * 2 * R(), 0.7, 0.8, q.edge, q.core); }
        else { const L = fx.lit(c); this.off(M, kind, w.x + bx * 0.2, w.y + 0.12, w.z + bz * 0.2, bx * (1 + 3 * R()) + this.lx * own * (0.3 + 2.4 * R()), up, bz * (1 + 3 * R()) + this.lz * own * (0.3 + 2.4 * R()), 0.75, 1, L.shade, L.lit); }
      }
    }
  }

  // ---------------------------------------------------------------- in the air after a ramp: thin lines of wind from the wheels
  air_() {
    const { fx, k } = this, on = k.air && (k.padJump || k.vy > 6) && this.lod > 0.5;
    for (let i = 0; i < 2; i++) {
      if (on) (this.gust[i] ||= fx.ribbons.open(T.wind)).add(this.wheel[i].x, k.pos.y + 0.35, this.wheel[i].z);
      else if (this.gust[i]) { this.gust[i].end(); this.gust[i] = null; }
    }
  }

  // ---------------------------------------------------------------- against the wall, against another kart
  contact(dt) {
    const { fx, k } = this, A = fx.parts.add;
    this.scrapeT = Math.max(0, this.scrapeT - dt);
    if (this.scrapeT > 0 || k.wallFx > 0.12) {
      const p = this.wallPoint(_m), L = k.loc, s = Math.sign(L.d || 1), ix = -(L.rx || 0) * s, iz = -(L.rz || 0) * s;
      for (let m = this.due(28, 74, dt); m > 0; m--) {
        const f = (R() < 0.6 ? -0.9 : 0.8) + (R() - 0.5) * 0.4, b = 3 + 7 * R();
        this.off(A, R() < 0.35 ? S.sparkBig : S.spark, p.x + this.fwx * f, p.y - 0.15 + 0.3 * R(), p.z + this.fwz * f, -this.fwx * b + ix * (0.6 + 3 * R()), 0.6 + 4 * R(), -this.fwz * b + iz * (0.6 + 3 * R()), 0.95, 1, PAL.amber.edge, PAL.amber.core);
      }
      const T0 = this.t * 17, st = Math.floor(T0), f = ease(T0 - st), x = p.x - this.fwx * 0.9, z = p.z - this.fwz * 0.9;
      for (let j = 0; j < 2; j++) A.quad(fx.F.fur + ((st + j) & 3), x, p.y, z, 0.85, 0.85, PAL.amber.edge, PAL.amber.core, j ? f : 1 - f, 0.5, hash(st + j) * TAU, FACE, 0, 1, 0, 0.3);
      A.quad(fx.F.glow, x, p.y, z, 1.8, 1.8, PAL.amber.glow, PAL.amber.edge, 0.5, 0.9, 0, FACE, 0, 1, 0, 0.3);
    }
    if (k.bumpFx > 0 && !(this.bumpWas > 0) && k.bumpNx !== undefined) fx.burst('bump', _m.set(k.pos.x + k.bumpNx * 0.95, k.pos.y + 0.6, k.pos.z + k.bumpNz * 0.95), { kart: k, scale: 0.6 + 0.6 * (k.jolt || 0.5) });
    this.bumpWas = k.bumpFx;
  }

  // ---------------------------------------------------------------- round the head: dizzy stars; cream dripping off
  head(dt) {
    const { fx, k } = this, A = fx.parts.add, M = fx.parts.soft, F = fx.F;
    const want = k.spin > 0 ? 1 : 0; this.dizzy += (want - this.dizzy) * (1 - Math.exp(-(want ? 10 : 7) * dt));
    if (this.dizzy > 0.04) {
      const top = k.rig.top, cx = k.pos.x + k.normal.x * top.y, cy = k.pos.y + (top.y + 0.12) * this.size, cz = k.pos.z + k.normal.z * top.y, r = 0.72 * this.dizzy * this.size;
      for (let j = 0; j < 5; j++) {
        const a = this.t * 5.2 + (j / 5) * TAU, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = cy + 0.14 * Math.sin(a + this.t * 1.3), s = (j === 2 ? 0.34 : 0.4) * this.dizzy * this.size;
        A.quad(j === 2 ? F.moon : F.star, x, y, z, s, s, PAL.gold.edge, PAL.gold.core, Math.min(1, this.dizzy * 1.4), 0.12, Math.sin(this.t * 4 + j) * 0.5, FACE, 0, 1, 0, 0.1);
        A.quad(F.glow, x, y, z, s * 1.9, s * 1.9, PAL.gold.glow, PAL.gold.glow, 0.3 * this.dizzy, 1, 0, FACE);
      }
    }
    if (k.spin > 0 && !k.air && k.speed > 3 && this.ground.smoke) for (let m = this.due(29, 16, dt); m > 0; m--) { const w = this.wheel[(R() * 2) | 0], L = fx.smokeTint(this.ground.col, PAL.white.glow, 0); this.off(M, S.puff, w.x, w.y + 0.2, w.z, (R() - 0.5) * 3, 0.8 + R(), (R() - 0.5) * 3, 0.5, 0.85, L.shade, L.lit); }
    if (k.spin > 0 && k.air) for (let m = this.due(30, 18, dt); m > 0; m--) this.off(A, S.starFloat, k.pos.x + (R() - 0.5), k.pos.y + 0.8 + (R() - 0.5), k.pos.z + (R() - 0.5), (R() - 0.5) * 2, 0.5, (R() - 0.5) * 2, 0.4, 1, PAL.gold.edge, PAL.gold.core);
    if (k.cream > 0 && this.lod > 0.25) for (let m = this.due(31, 9, dt); m > 0; m--) { const L = fx.lit(fx.creamCol); this.off(M, S.blob, k.pos.x + (R() - 0.5) * 0.7, k.pos.y + 1.7 + 0.5 * R(), k.pos.z + (R() - 0.5) * 0.7, (R() - 0.5) * 2, 1.2 * R(), (R() - 0.5) * 2, 0.85, 0.8, L.shade, L.lit); }
  }

  // ---------------------------------------------------------------- wind: the slipstream builds up round you, a boost tears through it
  windRush(dt) {
    const { fx, k } = this, want = k.isHuman && !k.vrSeat ? Math.max(clamp(k.slip || 0, 0, 1) * 0.9, k.boost > 0 || k.express > 0 ? 0.7 : 0) : 0;
    this.windA += (want - this.windA) * (1 - Math.exp(-5 * dt));
    if (this.windA > 0.03) {
      if (!this.wind) { this.wind = fx.shells.open('wind', k.rig.root); this.wind.mesh.position.set(0, 0.95, -0.7); }
      const w = this.wind; w.mesh.scale.set(1.75, 1.35, 3.4); w.u.alpha.value = this.windA; w.u.open.value = this.windA; w.u.add.value = 0.55; w.u.t.value += dt * 0.6;
      w.u.cA.value.setRGB(1.5, 1.6, 1.8); w.u.cB.value.setRGB(0.6, 0.85, 1.3);
    } else if (this.wind) { fx.shells.close(this.wind); this.wind = null; }
  }
}
