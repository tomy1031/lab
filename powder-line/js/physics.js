// js/physics.js — the rider on the snow and the rules of a run. No three.js, so it is tested in Node.
//
// What the body does and what the screen shows are tied together by real physics, not by a turning rate:
//   lean the body by φ  →  the board carves with a sideways (centripetal) acceleration a = g·tan(k·φ).
// A real rider in a carved turn leans so that gravity and the centripetal force add up along the body:
// tan(lean) = a / g. So the same lean always means the same sideways g-force, at any speed: slow → a tight
// turn, fast → a wide one (radius v²/a), exactly what your inner ear expects from that lean. k (gain, 3 by
// default) is there because a living room only lets you lean 10–20°, while riders lean 40–60°.
//   crouch → less air drag (tuck, faster)             lean back (uphill) → skid, brake
//   crouch then extend fast → ollie (pop) along the surface normal, bigger right at a kicker's lip
//   turn the body in the air → the board turns with you, 1:1 → spins (180 … 1080)
//   bend the knees as you touch down → soft landing (no speed lost, bonus)
//
// With keys, a gamepad or a finger there is no body to match, so `steer` (−1…1) drives a snappier arcade
// turn instead (the same turning rate at every speed), and `edge` digs the edge in for a much tighter one.
// Both ways of riding share the rest: hold a deep edge and let go → a push (the carve charge), tricks and
// near misses fill the boost gauge, falls keep you moving.
import { G, clamp } from './course.js';

export const TUNE = {
  gain: 3.0, // body lean → edge (centripetal) lean
  maxEdge: 62 * Math.PI / 180,
  mu: 0.045, // snow friction
  muBrake: 0.42, // skidding sideways
  dragStand: 0.0095, // per metre (drag accel = c·v²): ~15 m/s (54 km/h) on 15°, standing tall
  dragTuck: 0.0065, // tucked: ~18 m/s (65 km/h) on 15°, ~21 m/s on 20°
  dragBrake: 0.004,
  dragAir: 0.0035,
  maxYawRate: 2.6, // rad/s: the tightest a board can pivot
  popBase: 2.6, popExtra: 1.6, // ollie: 2.6–4.2 m/s along the snow's normal (0.35–0.9 m high)
  lipBonus: 1.25, lipWindow: 3.2, // pop within 3.2 m before a lip (or just after leaving it): ×1.25
  airSteer: 0.18,
  vMax: 30, vMaxTurbo: 35,
  pushOff: 6, // m/s at "GO"
  // arcade steering (keys, pad, touch): turning rate in rad/s, flat edge → edge dug in
  steerYaw: 1.15, edgeYaw: 2.15, steerGrip: 17, edgeGrip: 36, steerVis: 0.6, edgeVis: 0.98,
  iceGrip: 0.5, iceMu: 0.012, // blue ice: half the grip, hardly any friction
  carveOn: 0.5, carveOff: 0.3, carveT: [0.55, 1.3], carvePush: [0.45, 0.95], // rad, s of holding, s of push
  turboAcc: 9, turboUse: 0.42, turboMin: 0.12, // m/s², gauge per second, the least you can light
  nearMiss: 1.35, nearV: 10, // m beside a tree at speed
};
// boards: small differences you can feel. `need` = stars to unlock
export const BOARDS = [
  { id: 'all', name: 'オールラウンド', note: 'くせのない 一枚', speed: 1, turn: 1, jump: 1, need: 0, top: '#ff6a3d', base: '#1d2a4a' },
  { id: 'speed', name: 'はやぶさ', note: '速い・曲がりは 大回り', speed: 1.1, turn: 0.88, jump: 0.96, need: 3, top: '#2f8cff', base: '#0d1f4d' },
  { id: 'trick', name: 'つばめ', note: '高く 跳ぶ・よく 曲がる', speed: 0.97, turn: 1.08, jump: 1.16, need: 6, top: '#36d39a', base: '#0e3b33' },
  { id: 'star', name: 'ほしくず', note: 'ぜんぶ 少しずつ 上', speed: 1.07, turn: 1.08, jump: 1.1, need: 11, top: '#b07bff', base: '#2a1656' },
];
// the chain: everything you do in a row (balloons, tricks, near misses …) raises the multiplier
export const CHAIN = { hold: 3.6, steps: [[44, 4], [28, 3], [16, 2], [8, 1.5]] };
export const chainMult = (n) => { for (const [k, m] of CHAIN.steps) if (n >= k) return m; return 1; };
export const STEP_DT = 1 / 120;
export const POINTS = { red: 10, blue: 30, gold: 100, ring: 50, near: 30, smash: 40, hare: 30 };
export const SPIN_POINTS = [0, 100, 250, 400, 600, 800, 1000];
export const FLIP_POINTS = [0, 300, 700, 1200];

const wrapPi = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
export { wrapPi };

export class Rider {
  constructor(course, { board = BOARDS[0], tumble = false } = {}) {
    this.course = course;
    this.board = board;
    this.tumble = tumble; // falls: true = tumble on down the slope and get up (seen from behind), false = fade (VR)
    this.pace = 1; // the rival's rubber band
    this.smashed = new Set();
    this.fuel = 0; // the boost gauge, 0…1
    this._n = { x: 0, y: 1, z: 0 };
    this._m = { x: 0, y: 1, z: 0 };
    this.reset();
  }

  reset(s = -3, x = null, speed = 0) {
    const c = this.course;
    const xx = x ?? c.cx(s);
    this.pos = { x: xx, y: c.heightS(xx, s), z: -s };
    this.vel = { x: 0, y: 0, z: 0 };
    this.heading = 0; // yaw of travel: 0 = straight down the course (-z), + = to the left
    if (speed > 0) this.setSpeedDownhill(speed);
    this.air = false;
    this.airTime = 0;
    this.boardYaw = 0;
    this.switch = false;
    this.edge = 0;
    this.skid = 0;
    this.crash = 0;
    this.invuln = 0;
    this.boost = 0;
    this.turbo = false;
    this.carve = 0; // seconds of deep edge, held
    this.carveSide = 0;
    this.onIce = false;
    this.flip = 0;
    this.roll = 0; // tumbling
    this.slow = 0;
    this.popped = false;
    this.fromLip = false;
    this.takeoffYaw = 0;
    this.spin = 0;
    this.grabTime = 0;
    this.grabKind = null;
    this.s = s;
    this.prevS = s;
    this.speed = speed;
    this.normal = { ...c.normal(this.pos.x, this.pos.z) };
  }

  setSpeedDownhill(speed) {
    const n = this.course.normal(this.pos.x, this.pos.z, this._n);
    // (0,0,-1) projected on the snow
    const vn = -n.z;
    let x = -n.x * vn, y = -n.y * vn, z = -1 - n.z * vn;
    const l = Math.hypot(x, y, z) || 1;
    this.vel.x = (x / l) * speed; this.vel.y = (y / l) * speed; this.vel.z = (z / l) * speed;
    this.heading = 0;
  }

  // the kicker whose lip is just ahead (or just behind, for a pop right after leaving it)
  lipNear() {
    const s = -this.pos.z, c = this.course;
    for (const k of c.kickers) {
      if (s < k.s - TUNE.lipWindow || s > k.s + 1.2) continue;
      if (Math.abs(this.pos.x - (c.cx(k.s) + k.ox)) < k.w / 2 + 1) return k;
    }
    return null;
  }

  step(dt, it, ev) {
    const c = this.course, p = this.pos;
    this.prevS = -p.z;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.crash > 0) return this.crashing(dt, ev);
    if (this.air) this.flight(dt, it, ev);
    else this.ground(dt, it, ev);
    this.collide(ev);
    this.s = -p.z;
    this.speed = Math.hypot(this.vel.x, this.vel.y, this.vel.z);
    // stuck (pushed into a bank, stopped uphill …): put back on the line after a few seconds
    if (!this.air && this.speed < 0.6 && this.s > 5 && this.s < c.length) {
      this.slow += dt;
      if (this.slow > 2.5) this.respawn(ev, 0);
    } else this.slow = 0;
  }

  ground(dt, it, ev) {
    const c = this.course, p = this.pos, v = this.vel;
    const n = c.normal(p.x, p.z, this._n);
    // keep the velocity on the snow
    let vn = v.x * n.x + v.y * n.y + v.z * n.z;
    v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn;
    let sp = Math.hypot(v.x, v.y, v.z);
    let dx, dy, dz;
    if (sp > 0.3) { dx = v.x / sp; dy = v.y / sp; dz = v.z / sp; }
    else {
      dx = -Math.sin(this.heading); dz = -Math.cos(this.heading); dy = 0;
      const k = dx * n.x + dz * n.z; dx -= n.x * k; dy -= n.y * k; dz -= n.z * k;
      const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    }
    // to the right of travel, on the snow: d × n
    const rx = dy * n.z - dz * n.y, ry = dz * n.x - dx * n.z, rz = dx * n.y - dy * n.x;
    // the edge: lean → centripetal acceleration
    const ice = (this.onIce = c.iceAt ? c.iceAt(p.x, -p.z) : false);
    const grip = (ice ? TUNE.iceGrip : 1) * this.board.turn;
    let phi, aLat, dig = 0;
    if (it.steer !== undefined) {
      dig = clamp(it.edge || 0, 0, 1);
      const st = clamp(it.steer, -1, 1);
      phi = st * (TUNE.steerVis + (TUNE.edgeVis - TUNE.steerVis) * dig);
      const top = TUNE.steerGrip + (TUNE.edgeGrip - TUNE.steerGrip) * dig;
      // tucked you are fast but turn wider
      const yaw = (TUNE.steerYaw + (TUNE.edgeYaw - TUNE.steerYaw) * dig) * (1 - 0.25 * clamp(it.crouch || 0, 0, 1));
      aLat = clamp(st * yaw * Math.max(sp, 3), -top, top) * grip;
    } else {
      phi = clamp((it.lean || 0) * TUNE.gain, -TUNE.maxEdge, TUNE.maxEdge);
      aLat = G * Math.tan(phi) * grip;
      dig = clamp((Math.abs(phi) - 0.6) / 0.4, 0, 1);
    }
    const maxA = TUNE.maxYawRate * Math.max(sp, 0.2);
    aLat = clamp(aLat, -maxA, maxA);
    this.edge += (phi - this.edge) * Math.min(1, dt * 18);
    this.charge(dt, sp, ev);
    // gravity along the snow
    const gx = G * n.y * n.x, gy = -G + G * n.y * n.y, gz = G * n.y * n.z;
    const brake = clamp(it.brake || 0, 0, 1);
    const crouch = clamp(it.crouch || 0, 0, 1);
    v.x += (gx + rx * aLat) * dt;
    v.y += (gy + ry * aLat) * dt;
    v.z += (gz + rz * aLat) * dt;
    if (this.boost > 0) { const b = Math.min(this.boost, dt); v.x += dx * 6 * b; v.y += dy * 6 * b; v.z += dz * 6 * b; this.boost -= dt; }
    this.burn(dt, it, ev);
    if (this.turbo) { const b = TUNE.turboAcc * dt; v.x += dx * b; v.y += dy * b; v.z += dz * b; }
    // friction and drag slow you down but never push you backwards
    const N = G * n.y;
    const mu = (ice ? TUNE.iceMu : TUNE.mu) + TUNE.muBrake * brake * (ice ? 0.5 : 1) + (it.steer !== undefined ? 0.05 * dig * Math.abs(it.steer) : 0.02 * Math.abs(Math.tan(phi)));
    const fast = this.board.speed * this.pace;
    const cd = (TUNE.dragStand + (TUNE.dragTuck - TUNE.dragStand) * crouch) / (fast * fast) + TUNE.dragBrake * brake;
    sp = Math.hypot(v.x, v.y, v.z);
    const loss = (mu * N + cd * sp * sp) * dt;
    const k = sp > loss ? (sp - loss) / sp : 0;
    v.x *= k; v.y *= k; v.z *= k;
    sp *= k;
    // the top speed; coming off a boost you ease back down to it
    const top = this.turbo ? TUNE.vMaxTurbo : TUNE.vMax;
    if (sp > top) { const q = Math.max(top, sp - 8 * dt), f = q / sp; v.x *= f; v.y *= f; v.z *= f; sp = q; }
    // at a crawl the board pivots on the spot, so you can always point it downhill again
    if (sp < 2) this.heading -= (it.steer !== undefined ? it.steer * 0.6 : it.lean || 0) * 2.2 * dt;
    // move, then follow the snow — unless it falls away faster than gravity can pull you down (a lip, a crest)
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    const h = c.heightS(p.x, -p.z);
    const gap = p.y - h;
    if (gap > 0.5 * G * n.y * dt * dt + 0.0015 && sp > 4) {
      this.takeOff(this.lipNear() !== null);
      ev.push({ type: 'takeoff', lip: this.fromLip });
    } else {
      p.y = h;
      const m = c.normal(p.x, p.z, this._m);
      vn = v.x * m.x + v.y * m.y + v.z * m.z;
      v.x -= m.x * vn; v.y -= m.y * vn; v.z -= m.z * vn;
      const l = Math.hypot(v.x, v.y, v.z);
      if (l > 1e-6) { const f = sp / l; v.x *= f; v.y *= f; v.z *= f; }
      this.normal.x = m.x; this.normal.y = m.y; this.normal.z = m.z;
    }
    if (sp > 0.5) this.heading = Math.atan2(-v.x, -v.z);
    this.skid += (brake - this.skid) * Math.min(1, dt * 8);
    // braking turns the board across the slope; a dug-in edge points it into the turn
    const slide = it.steer !== undefined ? -dig * it.steer * 0.42 : 0;
    this.drift = (this.drift || 0) + (slide - (this.drift || 0)) * Math.min(1, dt * 9);
    this.boardYaw = this.heading + this.drift + (this.switch ? Math.PI : 0) + this.skid * 1.05 * (this.switch ? -1 : 1);
    // ollie
    if (it.pop > 0 && !this.air) this.pop(it.pop, n, ev);
  }

  // hold a deep edge and it stores a push; ease off (or change edges) and you get it
  charge(dt, sp, ev) {
    const e = Math.abs(this.edge), sd = Math.sign(this.edge);
    if (e > TUNE.carveOn && sp > 8 && (this.carve === 0 || sd === this.carveSide)) {
      const before = this.carveLevel;
      this.carve += dt; this.carveSide = sd;
      if (this.carveLevel > before) ev.push({ type: 'charge', level: this.carveLevel });
    } else if (this.carve > 0 && (e < TUNE.carveOff || sd !== this.carveSide)) {
      const lv = this.carveLevel;
      this.carve = 0;
      if (lv > 0) { this.boost = Math.max(this.boost, TUNE.carvePush[lv - 1]); ev.push({ type: 'carve', level: lv }); }
    }
  }
  get carveLevel() { const [a, b] = TUNE.carveT; return this.carve >= b ? 2 : this.carve >= a ? 1 : 0; }

  // the boost gauge burns while you hold the button
  burn(dt, it, ev) {
    if (it.boost && this.fuel > (this.turbo ? 0 : TUNE.turboMin)) {
      if (!this.turbo) ev.push({ type: 'turbo' });
      this.turbo = true;
      this.fuel = Math.max(0, this.fuel - TUNE.turboUse * dt);
    } else this.turbo = false;
  }
  addFuel(k) { this.fuel = clamp(this.fuel + k, 0, 1); }

  takeOff(fromLip) {
    this.air = true;
    this.airTime = 0;
    this.popped = false;
    this.fromLip = fromLip;
    this.takeoffYaw = this.boardYaw;
    this.spin = 0;
    this.flip = 0;
    this.carve = 0;
    this.drift = 0;
    this.grabTime = 0;
    this.grabKind = null;
    this.peakY = this.pos.y;
  }

  pop(strength, n, ev) {
    const lip = this.lipNear();
    const dv = (TUNE.popBase + TUNE.popExtra * clamp(strength, 0, 1)) * (lip ? TUNE.lipBonus : 1) * this.board.jump;
    const v = this.vel;
    if (!this.air) {
      this.takeOff(!!lip);
      v.x += n.x * dv; v.y += n.y * dv; v.z += n.z * dv;
    } else {
      v.y += dv; // a late pop just after leaving the lip
    }
    this.popped = true;
    ev.push({ type: 'pop', strength, lip: !!lip });
  }

  flight(dt, it, ev) {
    const c = this.course, p = this.pos, v = this.vel;
    // a pop right after leaving the snow still counts (you were a few frames late at the lip)
    if (it.pop > 0 && !this.popped && this.airTime < 0.16) this.pop(it.pop, null, ev);
    v.y -= G * dt;
    const sp = Math.hypot(v.x, v.y, v.z);
    const f = 1 - TUNE.dragAir * sp * dt;
    v.x *= f; v.y *= f; v.z *= f;
    // a little steering in the air (arcade), sideways to the horizontal travel
    const vh = Math.hypot(v.x, v.z);
    if (vh > 1) {
      const a = G * Math.tan(clamp((it.lean || 0) * TUNE.gain, -TUNE.maxEdge, TUNE.maxEdge)) * TUNE.airSteer;
      const ux = -v.z / vh, uz = v.x / vh;
      v.x += ux * a * dt; v.z += uz * a * dt;
    }
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    this.airTime += dt;
    if (p.y > this.peakY) this.peakY = p.y;
    // the board turns with your body (VR: 1:1 with how far you have turned since take-off)
    this.spin = it.spin || 0;
    this.flip = it.flip || 0;
    if (!it.boost) this.turbo = false;
    this.boardYaw = this.takeoffYaw + this.spin;
    this.edge *= 1 - Math.min(1, dt * 4);
    if (it.grab) { this.grabTime += dt; this.grabKind = it.grab; }
    const h = c.heightS(p.x, -p.z);
    // how long until you touch down (the keys use it to square the board up in time)
    const n = c.normal(p.x, p.z, this._n);
    const down = -(v.x * n.x + v.y * n.y + v.z * n.z), up = (p.y - h) * n.y, g = G * n.y;
    this.tLand = (-down + Math.sqrt(Math.max(0, down * down + 2 * g * Math.max(0, up)))) / g;
    if (p.y <= h) this.land(h, it, ev);
  }

  land(h, it, ev) {
    const c = this.course, p = this.pos, v = this.vel;
    p.y = h;
    const n = c.normal(p.x, p.z, this._n);
    this.normal.x = n.x; this.normal.y = n.y; this.normal.z = n.z;
    const vn = v.x * n.x + v.y * n.y + v.z * n.z;
    const impact = Math.max(0, -vn);
    v.x -= n.x * vn; v.y -= n.y * vn; v.z -= n.z * vn;
    let sp = Math.hypot(v.x, v.y, v.z);
    const air = this.airTime;
    this.air = false;
    if (sp > 0.5) this.heading = Math.atan2(-v.x, -v.z);
    // how the board lands relative to the way you were riding (regular or switch)
    const res = wrapPi(this.boardYaw - this.heading - (this.switch ? Math.PI : 0));
    const fakie = Math.abs(res) > Math.PI / 2;
    const off = fakie ? Math.PI - Math.abs(res) : Math.abs(res);
    const turns = Math.floor((Math.abs(this.spin) + 0.75) / Math.PI); // half turns; 180 counts from ~137°
    const flips = Math.round(this.flip / (2 * Math.PI)); // + = forward
    const foff = Math.abs(this.flip - flips * 2 * Math.PI);
    let quality = 'clean';
    if (air < 0.25) quality = 'hop';
    else if (off > 1.1 || foff > 1.0 || impact > 15) quality = 'bail';
    else if (off > 0.6 || foff > 0.55) quality = 'sketchy';
    else if (air > 0.6 && off < 0.16 && foff < 0.16) quality = 'perfect';
    this.flip = 0;
    // a hard landing costs speed unless you bend your knees (the run can refund it: soft landing)
    let lost = 0;
    if (quality === 'sketchy') lost += sp * 0.2;
    if (quality !== 'hop' && quality !== 'bail') lost += Math.max(0, impact - 5) * 0.35;
    lost = Math.min(lost, sp * 0.5);
    if (lost > 0 && sp > 0) { const f = (sp - lost) / sp; v.x *= f; v.y *= f; v.z *= f; sp -= lost; }
    if (quality !== 'hop' && quality !== 'bail' && fakie) this.switch = !this.switch;
    this.boardYaw = this.heading + (this.switch ? Math.PI : 0);
    ev.push({
      type: 'land', quality, air, impact, lost, fakie, turns, spinDir: Math.sign(this.spin), flips,
      grab: this.grabTime > 0.12 ? this.grabKind : null, grabTime: this.grabTime, height: this.peakY - h, absorb: it.absorb || 0,
    });
    if (quality === 'bail') this.doCrash(ev, 'bail');
  }

  collide(ev) {
    const c = this.course, p = this.pos, v = this.vel;
    const s = -p.z;
    for (const o of c.obstaclesNear(s)) {
      const dx = p.x - o.x, ds = s - o.s;
      const rr = o.r + 0.35;
      const d2 = dx * dx + ds * ds;
      if (d2 > rr * rr) {
        // brushed past it at speed: a near miss
        if (this.prevS < o.s && s >= o.s && this.speed > TUNE.nearV && Math.abs(dx) < rr + TUNE.nearMiss && this.invuln <= 0 && o.kind !== 'snowman'
          && p.y < c.heightS(o.x, o.s) + o.h) ev.push({ type: 'near', kind: o.kind, side: dx > 0 ? -1 : 1 });
        continue;
      }
      if (this.smashed.has(o)) continue;
      const top = c.heightS(o.x, o.s) + o.h * (o.kind === 'tree' ? 1 : 0.85);
      if (p.y > top - 0.1) continue; // cleared it
      if (o.kind === 'snowman') { // it bursts; without a boost it slows you down a little
        this.smashed.add(o);
        const f = this.turbo ? 1 : 0.86;
        v.x *= f; v.y *= f; v.z *= f;
        ev.push({ type: 'smash', o, turbo: this.turbo });
        continue;
      }
      const d = Math.sqrt(d2) || 1e-3;
      const nx = dx / d, nz = -ds / d; // world (x, z): away from the obstacle
      const vin = -(v.x * nx + v.z * nz);
      if (vin > 5.5 && this.invuln <= 0 && this.crash <= 0) {
        // bounce off to the side you hit it on, and keep sliding
        if (this.tumble) { const sd = Math.abs(nx) > 0.12 ? Math.sign(nx) : dx >= 0 ? 1 : -1; p.x = o.x + sd * rr; v.x = sd * 4; v.z *= 0.5; v.y = 3; }
        this.doCrash(ev, o.kind); return;
      }
      p.x = o.x + nx * rr; p.z = -(o.s) + nz * rr;
      if (vin > 0) { v.x += nx * vin * 1.2; v.z += nz * vin * 1.2; }
      // head-on: slide off to the side you are on, so you never stay pinned behind it
      if (Math.abs(nx) < 0.5) { const side = dx >= 0 ? 1 : -1; v.x += side * 3; }
      v.x *= 0.92; v.z *= 0.92;
      if (!this.air) p.y = c.heightS(p.x, -p.z);
      ev.push({ type: 'graze', kind: o.kind });
    }
    for (const l of c.logs) {
      if (!(this.prevS < l.s && s >= l.s)) continue;
      if (p.x < l.x0 - 0.3 || p.x > l.x1 + 0.3) continue;
      // jumped it (the board may scrape the top: 12 cm of grace)
      if (p.y - c.heightS(p.x, l.s) > l.h - 0.12) continue;
      if (this.speed > 4 && this.invuln <= 0) { this.crashLog = l; this.doCrash(ev, 'log'); return; }
      // just after a restart, or crawling: bump up and over it, never stop dead in front of it
      // (stopping there would leave you stuck behind the log, as if it followed you)
      p.z = -(l.s + 0.05);
      p.y = c.heightS(p.x, -p.z) + 0.02;
      const f = this.speed > 1 ? 0.75 : 1;
      v.x *= f; v.z *= f;
      if (v.z > -2) v.z = -2;
      v.y = Math.max(v.y, 1.5);
      if (!this.air) this.takeOff(false);
      ev.push({ type: 'graze', kind: 'log' });
    }
    // a hard edge far up the banks
    const cx = c.cx(s), lim = c.hw(s) + 9;
    if (Math.abs(p.x - cx) > lim) {
      const sg = Math.sign(p.x - cx);
      p.x = cx + sg * lim;
      if (v.x * sg > 0) v.x *= -0.3;
      if (!this.air) p.y = c.heightS(p.x, -p.z);
    }
  }

  doCrash(ev, why) {
    this.crash = this.tumble ? 1.05 : 1.5;
    this.crashWhy = why;
    this.air = false;
    this.turbo = false;
    this.boost = 0;
    this.carve = 0;
    this.roll = 0;
    ev.push({ type: 'crash', why });
  }

  crashing(dt, ev) {
    const c = this.course, p = this.pos, v = this.vel;
    if (this.tumble) {
      // roll on down the hill and come up riding: you lose time and your chain, not your flow
      const f = Math.exp(-1.5 * dt);
      v.x *= f; v.z *= f; v.y -= G * dt;
      this.roll += dt * (4 + Math.hypot(v.x, v.z) * 0.7);
      p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
      const h = c.heightS(p.x, -p.z);
      if (p.y <= h) { p.y = h; v.y = Math.max(0, -v.y * 0.35); }
      const cx = c.cx(-p.z), lim = c.hw(-p.z) - 3;
      if (Math.abs(p.x - cx) > lim) { p.x += (cx + Math.sign(p.x - cx) * lim - p.x) * Math.min(1, dt * 5); }
      this.crash -= dt;
      this.s = -p.z;
      this.speed = Math.hypot(v.x, v.z);
      if (this.crash <= 0) this.respawn(ev, 0);
      return;
    }
    const f = Math.exp(-7 * dt);
    v.x *= f; v.y *= f; v.z *= f;
    p.x += v.x * dt; p.z += v.z * dt;
    p.y = Math.max(p.y + v.y * dt - 2 * dt, c.heightS(p.x, -p.z));
    if (p.y < c.heightS(p.x, -p.z)) p.y = c.heightS(p.x, -p.z);
    this.crash -= dt;
    this.s = -p.z;
    this.speed = Math.hypot(v.x, v.y, v.z);
    if (this.crash <= 0) this.respawn(ev, 6);
  }

  respawn(ev, back = 6) {
    const c = this.course;
    let s = clamp(-this.pos.z - back, 1, c.length + 150);
    // fell on a log: start again on the far side of it, not in front of the same log
    if (this.crash <= 0 && this.crashLog) s = Math.max(s, this.crashLog.s + 3);
    this.crashLog = null;
    const x = c.safeSpot(this.pos.x, s);
    const sw = this.switch;
    this.reset(s, x, this.tumble ? clamp(this.speed, 8, 13) : 7);
    this.switch = sw;
    this.invuln = 2;
    ev.push({ type: 'respawn' });
  }
}

// a run: the rider plus the rules (balloons, rings, tricks, the chain, the avalanche, the clock, the finish)
export class Run {
  constructor(course, { stance = 'regular', ghost = null, board = BOARDS[0], tumble = false, rival = false } = {}) {
    this.course = course;
    this.stance = stance;
    this.rider = new Rider(course, { board, tumble });
    this.isRival = rival;
    this.balloons = [...course.balloons].sort((a, b) => a.s - b.s);
    this.rings = [...course.rings].sort((a, b) => a.s - b.s);
    this.got = new Uint8Array(this.balloons.length);
    this.ringsGot = new Uint8Array(this.rings.length);
    this.state = 'ready';
    this.time = 0;
    this.count = 0;
    this.score = 0;
    this.parts = { balloons: 0, rings: 0, tricks: 0, extra: 0, time: 0 };
    this.chain = 0; // things done in a row
    this.chainT = 0;
    this.used = {}; // how often each trick was landed: repeating one is worth less
    this.base = { balloons: 0, tricks: 0 }; // points before / after the chain, for the mark out of 100
    this.hares = new Uint8Array((course.hares || []).length);
    this.av = course.avalanche ? { s: -course.avalanche.gap, v: 0, gap: course.avalanche.gap, on: false } : null;
    this.failed = false;
    this.stats = { near: 0, smash: 0, hares: 0, carves: 0, bestChain: 0, flips: 0, perfect: 0, turbos: 0, balloons: 0, gold: 0, rings: 0, tricks: 0, crashes: 0, bestAir: 0, bestSpin: 0, soft: 0, touches: 0, maxSpeed: 0 };
    this.acc = 0;
    this.track = []; // ghost samples every 0.05 s: t, x, y, z, boardYaw, edge, crouch
    this.trackT = 0;
    this.ghost = ghost;
    this.pending = null; // a landing that can still become soft for a moment
    this.finishedAt = 0;
  }

  countdown(sec = 3) { this.state = 'count'; this.count = sec; }

  go() {
    this.state = 'ride';
    this.rider.setSpeedDownhill(TUNE.pushOff);
  }

  // dt: frame time. it: intent from the body (or keys). pts: where your body and hands are (world), for balloons
  update(dt, it, pts = null) {
    const ev = [];
    dt = Math.min(dt, 0.1);
    if (this.state === 'count') {
      const before = Math.ceil(this.count);
      this.count -= dt;
      if (Math.ceil(this.count) !== before && this.count > 0) ev.push({ type: 'count', n: Math.ceil(this.count) });
      if (this.count <= 0) { this.go(); ev.push({ type: 'go' }); }
      return ev;
    }
    if (this.state === 'ready') return ev;
    const r = this.rider;
    this.acc += dt;
    let popUsed = false;
    while (this.acc >= STEP_DT) {
      this.acc -= STEP_DT;
      const sub = popUsed ? { ...it, pop: 0 } : it;
      const n0 = ev.length;
      r.step(STEP_DT, sub, ev);
      for (let i = n0; i < ev.length; i++) if (ev[i].type === 'pop') popUsed = true;
      if (it.pop > 0 && (r.air || r.crash > 0)) popUsed = true;
      this.rules(ev, it, pts);
    }
    if (this.state === 'ride') this.time += dt;
    // the chain runs out if nothing happens for a while (not while you are in the air)
    if (this.chain > 0 && !r.air && r.crash <= 0) {
      this.chainT -= dt;
      if (this.chainT <= 0) { ev.push({ type: 'chainEnd', n: this.chain }); this.chain = 0; }
    }
    if (this.av) this.avalanche(dt, ev);
    // a landing can be softened by bending the knees just after touch-down
    if (this.pending) {
      this.pending.t -= dt;
      if ((it.absorb || 0) > 0.5) this.softLanding(this.pending, ev);
      else if (this.pending.t <= 0) this.pending = null;
    }
    // ghost track
    this.trackT += dt;
    if (this.trackT >= 0.05 && this.state !== 'done') {
      this.trackT = 0;
      const p = r.pos;
      this.track.push(+this.time.toFixed(3), +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +r.boardYaw.toFixed(3), +r.edge.toFixed(3), +(it.crouch || 0).toFixed(2));
    }
    this.stats.maxSpeed = Math.max(this.stats.maxSpeed, r.speed);
    if (this.failed && this.state === 'finish' && this.time0 > 0) { this.time0 -= dt; if (this.time0 <= 0) { this.state = 'done'; ev.push({ type: 'done' }); } return ev; }
    if (this.state === 'finish') this.time += dt;
    if (this.state === 'finish' && (r.speed < 1.5 || this.time - this.finishedAt > 5)) { this.state = 'done'; ev.push({ type: 'done' }); }
    return ev;
  }

  rules(ev, it, pts) {
    const r = this.rider, p = r.pos, s = -p.z;
    // balloons: your body, or reach out and touch them with a hand (+50%)
    const body = pts?.body || { x: p.x, y: p.y + 1.0, z: p.z };
    const hands = pts?.hands || [];
    let lo = 0, hi = this.balloons.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.balloons[m].s < s - 3) lo = m + 1; else hi = m; }
    for (let i = lo; i < this.balloons.length; i++) {
      const cr = this.balloons[i];
      if (cr.s > s + 3) break;
      if (this.got[i]) continue;
      if (cr.wy === undefined) cr.wy = this.course.heightS(cr.x, cr.s) + cr.y;
      const cz = -cr.s;
      let hand = null;
      for (const h of hands) if (h && (h.x - cr.x) ** 2 + (h.y - cr.wy) ** 2 + (h.z - cz) ** 2 < 0.55 * 0.55) hand = h.side || 'hand';
      const bxz = (body.x - cr.x) ** 2 + (body.z - cz) ** 2;
      const hit = hand || (bxz < 1.15 * 1.15 && Math.abs(body.y - cr.wy) < 1.25);
      if (!hit) continue;
      this.got[i] = 1;
      const pts0 = POINTS[cr.kind] || 10;
      this.link(ev);
      const got = Math.round((hand ? pts0 * 1.5 : pts0) * this.mult);
      this.base.balloons += pts0;
      r.addFuel(cr.kind === 'gold' ? 0.12 : cr.kind === 'blue' ? 0.03 : 0.012);
      this.add('balloons', got);
      this.stats.balloons++;
      if (cr.kind === 'gold') this.stats.gold++;
      if (hand) this.stats.touches++;
      ev.push({ type: 'balloon', i, kind: cr.kind, pts: got, hand, x: cr.x, y: cr.wy, z: cz });
    }
    // rings: pass through the middle → points and a push
    for (let i = 0; i < this.rings.length; i++) {
      const g = this.rings[i];
      if (this.ringsGot[i] || !(r.prevS < g.s && s >= g.s)) continue;
      if (g.wy === undefined) g.wy = this.course.heightS(g.x, g.s) + g.y;
      const by = body.y;
      if (Math.hypot(body.x - g.x, by - g.wy) < g.r) {
        this.ringsGot[i] = 1;
        this.link(ev, 2);
        const got = Math.round(POINTS.ring * this.mult);
        this.add('rings', got);
        this.stats.rings++;
        r.boost = Math.max(r.boost, 0.7);
        r.addFuel(0.08);
        ev.push({ type: 'ring', i, pts: got });
      }
    }
    // snow hares beside the course: they hop away as you ride close by
    const hares = this.course.hares || [];
    for (let i = 0; i < hares.length; i++) {
      const h = hares[i];
      if (this.hares[i] || !(r.prevS < h.s && s >= h.s)) continue;
      this.hares[i] = 1;
      if (Math.abs(p.x - h.x) < 3.4 && r.crash <= 0) this.small('hares', 'hare', POINTS.hare, ev, 0.05);
    }
    for (const e of ev) {
      if (e.done) continue;
      e.done = true;
      if (e.type === 'land') this.scoreLanding(e, ev);
      if (e.type === 'crash') { this.stats.crashes++; if (this.chain > 0) ev.push({ type: 'chainEnd', n: this.chain, done: true }); this.chain = 0; }
      if (e.type === 'near') this.small('near', 'nearMiss', POINTS.near, ev, 0.07, e);
      if (e.type === 'smash') this.small('smash', 'smashed', POINTS.smash * (e.turbo ? 2 : 1), ev, 0.03, e);
      if (e.type === 'carve') { this.stats.carves++; r.addFuel(0.04 * e.level); this.link(ev, 0); }
      if (e.type === 'turbo') this.stats.turbos++;
    }
    if (this.state === 'ride' && s >= this.course.length) {
      this.state = 'finish';
      this.finishedAt = this.time;
      const bonus = Math.max(0, Math.round((this.course.par * 1.25 - this.time) * 30));
      this.add('time', bonus);
      ev.push({ type: 'finish', time: this.time, bonus, done: true });
    }
  }

  trickName(e) {
    const parts = [];
    if (e.turns > 0) {
      const ccw = e.spinDir > 0;
      const fs = this.stance === 'goofy' ? !ccw : ccw;
      parts.push(`${fs ? 'FS' : 'BS'} ${e.turns * 180}`);
    }
    if (e.flips) parts.push(`${Math.abs(e.flips) > 1 ? ['', '', 'ダブル', 'トリプル'][Math.min(3, Math.abs(e.flips))] : ''}${e.flips > 0 ? 'フロントフリップ' : 'バックフリップ'}`);
    if (e.grab) parts.push(e.grab);
    if (!parts.length && e.air >= 0.6) parts.push(e.air >= 1.4 ? 'ビッグエア' : 'エア');
    return parts.join(' ');
  }

  scoreLanding(e, ev) {
    if (e.quality === 'hop') return;
    this.stats.bestAir = Math.max(this.stats.bestAir, e.air);
    if (e.quality === 'bail') { ev.push({ type: 'trick', name: '転倒', pts: 0, quality: 'bail', done: true }); return; }
    let pts = 0;
    if (e.air >= 0.6) pts += Math.round(e.air * 60);
    if (e.turns > 0) { pts += SPIN_POINTS[Math.min(e.turns, 6)] + Math.max(0, e.turns - 6) * 200; this.stats.bestSpin = Math.max(this.stats.bestSpin, e.turns * 180); }
    if (e.grab) pts += Math.round(100 + 120 * Math.min(e.grabTime, 2));
    const nf = Math.abs(e.flips || 0);
    if (nf) { pts += FLIP_POINTS[Math.min(nf, 3)]; this.stats.flips += nf; }
    if ((e.turns > 0) + (e.grab ? 1 : 0) + (nf > 0) > 1) pts = Math.round(pts * 1.2);
    if (e.quality === 'sketchy') pts = Math.round(pts * 0.5);
    if (e.quality === 'perfect') { pts = Math.round(pts * 1.25); this.stats.perfect++; }
    const name = this.trickName(e);
    const real = e.turns > 0 || !!e.grab || nf > 0;
    // the same trick again is worth less: 100 % → 70 % → 50 %
    let again = 0;
    if (real) { again = this.used[name] || 0; this.used[name] = again + 1; if (again) pts = Math.round(pts * (again > 1 ? 0.5 : 0.7)); }
    if (pts > 0) {
      this.link(ev, real ? 3 : 1);
      pts = Math.round(pts * this.mult);
      this.base.tricks += pts;
      this.add('tricks', pts);
      if (real) this.stats.tricks++;
      this.rider.addFuel(Math.min(0.45, pts / 1400));
    }
    const t = { type: 'trick', name, pts, quality: e.quality, air: e.air, again, done: true };
    ev.push(t);
    // soft landing: knees bent as you touch down (now, or within the next 0.25 s)
    const p = { t: 0.25, pts, lost: e.lost, trick: t };
    if ((e.absorb || 0) > 0.5) this.softLanding(p, ev);
    else if (e.air >= 0.45) this.pending = p;
  }

  softLanding(p, ev) {
    this.pending = null;
    const bonus = Math.max(20, Math.round(p.pts * 0.2));
    this.base.tricks += bonus;
    this.add('tricks', bonus);
    this.stats.soft++;
    // give back the speed the hard landing took
    const r = this.rider, v = r.vel, sp = Math.hypot(v.x, v.y, v.z);
    if (p.lost > 0 && sp > 0.1) { const f = (sp + p.lost) / sp; v.x *= f; v.y *= f; v.z *= f; }
    ev.push({ type: 'soft', pts: bonus, done: true });
  }

  add(part, pts) { this.parts[part] += pts; this.score += pts; }

  // ---- the chain ----
  get mult() { return chainMult(this.chain); }
  link(ev, n = 1) {
    const m0 = this.mult;
    this.chain += n;
    this.chainT = CHAIN.hold;
    this.stats.bestChain = Math.max(this.stats.bestChain, this.chain);
    if (this.mult > m0) ev.push({ type: 'mult', mult: this.mult, done: true });
  }
  // a small thing done in passing (a near miss, a smashed snowman, a hare)
  small(stat, type, base, ev, fuel, e = {}) {
    this.link(ev);
    const pts = Math.round(base * this.mult);
    this.stats[stat]++;
    this.base.tricks += pts * 0.5;
    this.add('extra', pts);
    this.rider.addFuel(fuel);
    ev.push({ type, pts, o: e.o, turbo: e.turbo, side: e.side, done: true });
  }

  // ---- the avalanche: slower than a good line, faster than a bad one ----
  avalanche(dt, ev) {
    const a = this.av, r = this.rider, A = this.course.avalanche;
    if (this.state !== 'ride') { if (this.failed) { a.s += a.v * dt; a.gap = r.s - a.s; } else a.v *= 1 - Math.min(1, dt * 0.8); return; }
    const k = clamp(r.s / this.course.length, 0, 1);
    let want = (A.v0 + (A.v1 - A.v0) * k) * clamp(0.35 + this.time * 0.09, 0, 1); // it gathers itself first
    a.gap = r.s - a.s;
    if (a.gap > A.far) want = Math.max(want, r.speed + (a.gap - A.far) * 0.12); // never out of sight
    if (a.gap < 14) want *= 0.93; // and a last chance when it is right behind you
    if (r.crash > 0) want *= 0.55;
    a.v += (want - a.v) * Math.min(1, dt * 1.2);
    a.s += a.v * dt;
    const near = a.gap < 22;
    if (near && !a.near) ev.push({ type: 'avNear', done: true });
    a.near = near;
    if (a.gap <= 0) {
      this.failed = true;
      this.state = 'finish';
      this.time0 = 2.2;
      this.finishedAt = this.time;
      r.doCrash(ev, 'avalanche');
      r.crash = 99;
      ev.push({ type: 'swallowed', done: true });
    }
  }

  // the mark out of 100: time 30, balloons 30, technique 40
  marks() {
    const c = this.course, t = this.finishedAt || this.time;
    const time = this.failed ? 0 : Math.round(30 * clamp((c.par * 1.25 - t) / (c.par * 0.35), 0, 1));
    const balloon = Math.round(30 * clamp(this.base.balloons / c.goalBalloons, 0, 1));
    const tech = Math.round(40 * clamp(this.base.tricks / c.goalTech, 0, 1));
    return { time, balloon, tech, total: time + balloon + tech };
  }
  rank() {
    if (this.failed) return 'C';
    const m = this.marks().total;
    return m >= 90 ? 'S' : m >= 72 ? 'A' : m >= 50 ? 'B' : 'C';
  }
  totals() { return { balloons: this.balloons.length, rings: this.rings.length }; }
}

// how the rival keeps the race close: quicker when behind you, easier when ahead, much easier when far ahead
export function rubberBand(me, rival, level = 1) {
  const d = me.s - rival.s; // + = you are ahead
  const far = Math.sign(d) * Math.max(0, Math.abs(d) - 35) * 0.004;
  rival.pace = clamp(0.985 + 0.015 * (level - 1) + d * 0.005 + far, 0.68, 1.26);
  return d;
}
