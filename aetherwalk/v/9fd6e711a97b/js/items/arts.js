// js/items/arts.js — 戦いの技。どの武器でも「つなぐ・よける・受ける・決める」の輪が回るようにする。
//  連撃      武器ごとの型（moves.js）。PC は左クリックで順に出る。VR は強い斬りを向きを変えてつなぐと締めの一撃になる
//  見切り    ぎりぎりでよけると世界がゆっくりになり、そのあいだは「乱れ斬り」
//  一閃      崩れた敵・弱った敵に光の筋が走る。その向きに斬ると両断（PC は近くでクリック）
//  溜め      武器ごとの大技（旋風斬り・風穿ち・地裂き・羽つむじ）
//  兜割り    空中で斬ると、まっすぐ落ちて地面ごと割る
//  蒼嵐の舞  技をつなぐと「風の舞」がたまり、満ちたら R（VR は剣を天に掲げてトリガー）で放つ
import * as THREE from 'three';
import { clamp, DEG, wrapPi } from '../core/util.js';
import { U } from '../world/art.js';
import { MOVES, CYCLE, ARTS } from './moves.js';
import { SLASH } from './slash.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _d = new THREE.Vector3(), _o = new THREE.Vector3(), _h = new THREE.Vector3();
const GAUGE_MAX = 100, FLURRY_T = 1.9, SEAM_ANG = [0, 50, 90, 130];
const FIGHT = new Set(['enemy', 'dummy']);

export function createArts(ctx, I) {
  const input = ctx.input, V = input.virtual;
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const A = {
    gauge: 0, max: GAUGE_MAX, combo: 0, comboT: 0, flurryT: 0, lock: null, seam: null, name: null, charge: 0, storm: 0, plunging: false,
    unlocked: { spin: true, pierce: true, quake: true, dance: true, plunge: true, issen: true, flurry: true, storm: true },
    MOVES, CYCLE, ARTS, moveOf: (id) => MOVES[id] || null, isWeapon: (id) => !!MOVES[id],
  };
  let lastFlash = -9, offShield = false, cur = null, queued = false, idx = 0, lastEnd = -10, lastMove = '', lastHitT = -10, busyUntil = -10, gaugeIdle = 0, swapReady = -10, chargeT = 0, pressAt = -1, down = false, chargeFx = 0;
  const now = () => ctx.clock.time;
  const xr = () => !!ctx.flags.xr;
  const G = () => (ctx.game && !ctx.game.isStub ? ctx.game : null);
  const E = () => G()?.enemies || null;
  const P = () => ctx.player;
  const emit = (n, p) => ctx.events.emit(n, p);

  // ── カメラの手応え（PC だけ。VR では視界を動かさない）──
  const cam = { shake: 0, roll: 0, pitch: 0, yaw: 0, fov: 0, fovT: 0, base: 0, seed: 0 };
  function kick(power, roll = 0, pitch = 0) {
    if (xr() || reduced) return;
    cam.shake = Math.min(1, cam.shake + power); cam.roll += roll; cam.pitch += pitch;
  }
  ctx.loop?.addHook?.('arts-camera', (dt) => {
    const c = ctx.camera;
    if (xr() || !c) { if (cam.base && c) { c.fov = cam.base; cam.base = 0; } return; }
    if (!cam.base) cam.base = c.fov;
    const run = P()?.bodySim?.B?.dash?.t > 0 ? 6 : 0;
    cam.fov += (cam.fovT + run - cam.fov) * Math.min(1, dt * 9);
    cam.fovT *= Math.exp(-dt * 5);
    const fov = cam.base + cam.fov;
    if (Math.abs(fov - c.fov) > 0.02) { c.fov = fov; c.updateProjectionMatrix(); }
    if (cam.shake > 0.002 || Math.abs(cam.roll) > 1e-4 || Math.abs(cam.pitch) > 1e-4) {
      cam.seed += dt * 34;
      const s = cam.shake * cam.shake * 0.05;
      c.rotateX(cam.pitch + s * Math.sin(cam.seed * 1.7)); c.rotateY(s * Math.sin(cam.seed * 2.3 + 1)); c.rotateZ(cam.roll + s * 0.6 * Math.sin(cam.seed * 1.1 + 2));
      c.updateMatrixWorld();
      cam.shake *= Math.exp(-dt * 9); cam.roll *= Math.exp(-dt * 11); cam.pitch *= Math.exp(-dt * 11);
    }
  });
  A.kick = kick; A.punch = (d) => { if (!reduced) cam.fovT = d; };

  /** 当たりの間：世界と、PC の仮想の腕を止める */
  function hitStop(sec, k = 0.04) {
    if (xr()) sec *= 0.6;
    if (sec < 0.012) return;
    ctx.slowmo?.(k, sec);
    if (!xr()) V.freeze?.(sec);
  }
  A.hitStop = hitStop;

  function addGauge(n, why) {
    if (A.storm > 0) return;
    const was = A.gauge;
    A.gauge = clamp(A.gauge + n, 0, GAUGE_MAX); gaugeIdle = 0;
    if (was < GAUGE_MAX && A.gauge >= GAUGE_MAX && A.unlocked.storm) emit('arts:full', {});
    emit('arts:gauge', { gauge: A.gauge, why });
  }
  A.addGauge = addGauge;
  function announce(id, extra = {}) {
    const a = ARTS[id] || extra;
    A.name = { id, name: extra.name || a.name, en: extra.en || a.en || '', t: now() };
    emit('arts:use', { id, name: A.name.name, en: A.name.en, ...extra });
  }

  // ── 手ごたえの光：切り口・火花・輪 ──
  /** @param power 0 弱 … 1 締め  @param dir 斬った向き（世界） */
  function impact(point, dir, power, style = 'wind', o = {}) {
    const S = I.slash, st = SLASH[style] || SLASH.wind;
    if (S) {
      const L = 0.55 + power * 1.0;
      _d.copy(dir);
      _v.setFromMatrixPosition(ctx.camera.matrixWorld).sub(point).normalize();
      _d.addScaledVector(_v, -_d.dot(_v));
      if (_d.lengthSq() < 0.02) _d.crossVectors(_v, UP);
      _d.normalize();
      _p.copy(point).addScaledVector(_v, 0.22);
      S.line(_v2.copy(_p).addScaledVector(_d, -L), _o.copy(_p).addScaledVector(_d, L), 0.022 + power * 0.05, { style, life: 0.13 + power * 0.12, gain: 1.6 + power });
      if (power > 0.75) {
        _r.crossVectors(_d, _v).normalize();
        S.line(_v2.copy(_p).addScaledVector(_r, -L * 0.45), _o.copy(_p).addScaledVector(_r, L * 0.45), 0.03, { style, life: 0.16, gain: 1.8 });
      }
    }
    I.fx('spark', point, { count: Math.round(8 + power * 22), color: st.tint, dir, speed: 3 + power * 4, size: 0.05 + power * 0.03 });
    I.fx('spark', point, { count: Math.round(4 + power * 8), color: st.core, speed: 2 + power * 3, size: 0.035 });
    // 続けて当たるときは光をおさえる（白く飛んで敵が見えなくならないように）
    const fk = now() - lastFlash < 0.22 ? 0.3 : 1; lastFlash = now();
    I.flash(point, { color: st.core, size: (0.3 + power * 0.42) * (0.6 + 0.4 * fk), intensity: (0.45 + power * 0.45) * fk, life: 0.11 + power * 0.06 });
    if (power > 0.6 && !o.noRing) I.fx('ring', point, { color: st.tint, size: 0.6 + power * 0.7 });
  }
  A.impact = impact;

  function shock(center, radius, style = 'gold') {
    // 地面を走る輪：弧の帯を寝かせて広げる
    const S = I.slash;
    _v.set(1, 0, 0);
    if (S) { S.arc(center, _v, UP, Math.PI * 2.02, radius * 0.45, radius, { style, life: 0.5, sweep: 0.1, gain: 1.2 }); S.arc(center, _v.set(-1, 0, 0), UP, -Math.PI * 2.02, radius * 0.2, radius * 0.62, { style, life: 0.4, sweep: 0.08, gain: 0.8, delay: 0.05 }); }
    I.fx('ring', center, { color: (SLASH[style] || SLASH.gold).tint, size: radius });
    I.fx('dust', center, { count: 26, speed: 3.2 + radius * 0.5, size: 0.5 });
    ctx.world?.trail?.cut?.(center.x, center.z, radius * 0.6);
  }

  // ── 標的 ──
  function eyeDir(out) { ctx.camera.getWorldDirection(out); return out; }
  function flatDir(out) { if (xr()) out.set(0, 0, -1).applyQuaternion(input.head.quat); else out.set(Math.sin(V.state.lookYaw), 0, -Math.cos(V.state.lookYaw)); out.y = 0; if (out.lengthSq() < 1e-6) out.set(0, 0, -1); return out.normalize(); }
  const alive = (e) => e && e.state !== 'dead' && !(e.dyingT > 0) && !e.gone;
  function nearestEnemy(maxDist, cone = Math.PI) {
    const list = E()?.list; if (!list) return null;
    flatDir(_f);
    let best = null, bs = Infinity;
    for (const e of list) {
      if (!alive(e) || e.burrowed && e.rise < 0.3) continue;
      const dx = e.center.x - P().pos.x, dz = e.center.z - P().pos.z, d = Math.hypot(dx, dz);
      if (d > maxDist) continue;
      const a = Math.acos(clamp((dx * _f.x + dz * _f.z) / (d || 1), -1, 1));
      if (a > cone) continue;
      const s = d + a * 3.2;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }
  A.nearestEnemy = nearestEnemy;
  function toggleLock() {
    if (A.lock) { A.lock = null; emit('arts:lock', { id: null }); return false; }
    const e = nearestEnemy(22, 1.2) || nearestEnemy(9);
    if (e) { A.lock = e; emit('arts:lock', { id: e.id }); return true; }
    return false;
  }
  A.toggleLock = toggleLock;
  A.nextLock = (sgn) => {
    const list = E()?.list; if (!list || !A.lock) return;
    const c = list.filter((e) => alive(e) && e.pos.distanceTo(P().pos) < 24);
    if (c.length < 2) return;
    const bear = (e) => Math.atan2(e.pos.x - P().pos.x, -(e.pos.z - P().pos.z)), b0 = bear(A.lock);
    let best = null, bd = 9;
    for (const e of c) { if (e === A.lock) continue; let d = wrapPi(bear(e) - b0) * sgn; if (d < 0) d += Math.PI * 2; if (d < bd) { bd = d; best = e; } }
    if (best) { A.lock = best; emit('arts:lock', { id: best.id }); }
  };

  // ── 当てる ──
  const recent = new Map();                         // target → 最後に当てた時刻（刃と扇の二重当たりを防ぐ）
  A.markHit = (t) => recent.set(t, now());
  A.recently = (t, gap = 0.12) => now() - (recent.get(t) ?? -10) < gap;
  function temperOf(id) { return clamp(Math.floor(Number(G()?.inventory?.temper?.[id]) || 0), 0, 3); }
  function power(inst, m) {
    const w = inst.def.melee;
    let d = (m.thrust ? w.thrust : w.base) + temperOf(inst.id);
    if (inst.state.lit && w.fireBonus) d += w.fireBonus;
    return d * (m.mul ?? 1) * I.damageMul() * (A.flurryT > 0 ? 1.25 : 1);
  }
  const elementOf = (inst) => (inst.state.lit ? 'fire' : inst.def.element === 'wind' ? 'wind' : 'none');
  /** 斬った向き（世界）：カメラの面の中で、型の傾き tilt と、右から左（sgn） */
  function swingDir(m, sgn, out) {
    const c = ctx.camera, t = (m.tilt || 0) * DEG;
    if (m.thrust) return eyeDir(out);
    _r.set(1, 0, 0).applyQuaternion(c.getWorldQuaternion(_q)); _u.set(0, 1, 0).applyQuaternion(_q);
    return out.copy(_r).multiplyScalar(-sgn * Math.cos(t)).addScaledVector(_u, -Math.sin(Math.abs(t)) * (m.launch || t < 0 ? -1 : 1)).normalize();
  }
  function hitOne(t, s, inst, m, hand, dir, o = {}) {
    if (o.seen) { if (o.seen.has(t)) return false; o.seen.add(t); }
    A.markHit(t);
    _h.copy(s.c).sub(ctx.camera.position.clone().applyMatrix4(ctx.rig.matrixWorld)).normalize();
    const point = s.c.clone().addScaledVector(_h, -s.r * 0.8);
    const finish = !!m.finish, heavy = !!(m.heavy || finish);
    const hit = { source: 'player', itemId: inst.id, type: m.thrust ? 'thrust' : inst.def.melee.type === 'blunt' ? 'blunt' : 'slash', damage: o.damage ?? power(inst, m), element: o.element || elementOf(inst),
      point, dir: dir.clone(), speed: heavy ? 6.5 : 4.6, hand, part: s.part || 'body', art: m.id || m.k, finish, stun: m.stun, launch: m.launch, push: m.push, bypassGuard: heavy || !!o.bypass };
    const res = I.hitTarget(t, hit);
    landed(t, hit, res, inst, m, o);
    return res;
  }
  /** 当たったあとの手応え（刃で直接当てたときも、ここを通る） */
  function landed(t, hit, res, inst, m, o = {}) {
    const st = MOVES[inst.id] || MOVES.sword, foe = FIGHT.has(t.kind);
    const pw = res?.killed ? 1 : m.finish ? 1 : m.heavy ? 0.7 : 0.32;
    const style = inst.state.lit ? 'fire' : A.flurryT > 0 ? 'gold' : st.style;
    if (res?.blocked) { I.fx('spark', hit.point, { count: 14, color: 0xfff1d6, speed: 4 }); kick(0.25, 0, 0.01); hitStop(0.04, 0.1); return; }
    impact(hit.point, hit.dir, pw, style, o);
    if (!foe) return;
    if (!o.quiet) { hitStop(res?.killed ? st.stop * 2.2 : m.finish ? st.stop * 1.9 : st.stop); kick(0.18 + pw * 0.5, 0, 0); }
    lastHitT = now(); A.combo++; A.comboT = 2.2;
    const key = m.id || m.k || hit.type;
    addGauge((key !== lastMove ? 5.5 : 2.5) + (m.finish ? 5 : 0) + (res?.killed ? 6 : 0), 'hit');
    lastMove = key;
    emit('arts:hit', { combo: A.combo, killed: !!res?.killed, finish: !!m.finish, pos: hit.point });
  }
  A.landed = landed;

  function sector(inst, m, hand, sgn, o = {}) {
    const pl = P(); if (!pl) return 0;
    _o.copy(pl.body?.chestPos || pl.pos);
    const fwd = flatDir(new THREE.Vector3()), dir = o.dir || swingDir(m, sgn, new THREE.Vector3());
    const cosH = Math.cos((m.half || 60) * DEG), range = o.range ?? m.range ?? 2.4;
    let n = 0;
    for (const t of ctx.targets.list.slice()) {
      if (t.enabled === false || !t.spheres || !FIGHT.has(t.kind) || (!o.seen && A.recently(t, o.gap ?? 0.2))) continue;
      let best = null, bd = Infinity;
      for (const s of t.spheres) {
        if (!s?.c) continue;
        const dx = s.c.x - _o.x, dz = s.c.z - _o.z, dy = s.c.y - _o.y, d = Math.hypot(dx, dz) - s.r;
        if (d > range || Math.abs(dy) > 1.9 + s.r) continue;
        const c = (dx * fwd.x + dz * fwd.z) / (Math.hypot(dx, dz) || 1);
        if (!o.around && c < cosH && !(d < 0.7 && c > -0.2)) continue;
        const pri = d - (s.part === 'weak' ? 0.4 : 0) + (s.part === 'armor' ? 0.5 : 0);
        if (pri < bd) { bd = pri; best = s; }
      }
      if (best && hitOne(t, best, inst, m, hand, dir, o)) n++;
    }
    // 前の草を刈る
    if (!m.thrust) {
      const h = (m.half || 60) * DEG;
      for (let a = -h; a <= h; a += 0.42) for (const r of [0.9, 1.6, 2.3]) if (r < range) {
        const ca = Math.cos(a), sa = Math.sin(a);
        A.mow(pl.pos.x + (fwd.x * ca - fwd.z * sa) * r, pl.pos.z + (fwd.z * ca + fwd.x * sa) * r, 0.42);
      }
    }
    return n;
  }

  // ── 草を刈る（刈った葉が舞い、たまに小さな拾いものが出る）──
  let mowed = 0, mowFx = 0;
  A.mow = (x, z, r) => {
    const T = ctx.world?.trail; if (!T?.cut) return;
    const pl = P(), y = ctx.world.heightAt(x, z);
    if (Math.abs(y - pl.pos.y) > 1.6) return;
    const m2 = T.cut(x, z, r);
    if (m2 <= 0) return;
    mowed += m2;
    if (now() - mowFx > 0.035) {
      mowFx = now();
      _v.set(x, y + 0.35, z);
      I.fx('leaf', _v, { count: 5, speed: 2.4, color: 0x8fc65a, size: 0.09, life: 1.3 });
      emit('grass:cut', { pos: _v.clone(), area: m2 });
    }
    if (mowed > 9 + Math.random() * 16) {
      mowed = 0;
      const pk = G()?.pickups; _v.set(x, y, z);
      if (pk) { if (Math.random() < 0.2) pk.dropItem?.(Math.random() < 0.5 ? 'apple' : 'arrow', _v, 1); else pk.dropShards?.(_v, 1 + (Math.random() * 3 | 0)); }
    }
  };

  // ── PC：型を出す ──
  const weaponHand = () => (MOVES[I.held.right?.id] ? 'right' : MOVES[I.held.left?.id] ? 'left' : null);
  function stepIn(target, want, stopAt = 1.35) {
    const b = P()?.bodySim; if (!b?.dash || P().riding || !P().grounded) return;
    if (target) {
      const dx = target.center.x - P().pos.x, dz = target.center.z - P().pos.z, d = Math.hypot(dx, dz), go = clamp(d - stopAt - (target.def?.radius || 0.3), 0, Math.max(want, 0.9) * (d < 5 ? 1.7 : 1));
      if (go > 0.05) b.dash(dx / d * go, dz / d * go, 0.16);
    } else if (want > 0.8) { flatDir(_f); b.dash(_f.x * want * 0.75, _f.z * want * 0.75, 0.18); }
  }
  function start(m, o = {}) {
    const hand = weaponHand(); if (!hand) return false;
    const inst = I.held[hand], mv = MOVES[inst.id];
    const rate = o.rate ?? 1, sw = m.off ? I.otherHand(hand) : hand;
    const A0 = input.SWINGS[m.k];
    V.swing(sw, m.k, rate);
    if (m.both) V.swing(I.otherHand(hand), m.k, rate);
    const target = (alive(A.lock) && A.lock) || nearestEnemy(6, 0.95);
    stepIn(target, o.step ?? m.step ?? 0.5, m.thrust ? 1.9 : 1.25);
    if (target && !A.lock) {
      // ほんの少しだけ、狙っている敵へ向き直る
      const yaw = Math.atan2(target.center.x - P().pos.x, -(target.center.z - P().pos.z));
      V.addLook(clamp(wrapPi(yaw - V.state.lookYaw) / DEG * 0.5, -14, 14), 0);
    }
    const sgn = m.k === 'cutL' || m.k === 'heavyL' || m.off ? -1 : 1;
    cur = { m, inst, hand: sw, t0: now(), rate, wind: A0.wind / rate, strike: A0.strike / rate, struck: false, sgn, seen: o.seen || null, o, style: mv.style };
    busyUntil = now() + (A0.wind + A0.strike + (m.finish ? 0.14 : 0.03)) / rate;
    A.current = cur;
    return true;
  }
  /** いま PC で出している型（刃で直接当たったときの威力に使う） */
  A.activeMove = (hand) => (cur && !xr() && now() - cur.t0 < cur.wind + cur.strike + 0.08 && (cur.hand === hand || cur.m.both) ? cur : null);
  A.power = power;

  function nextLight() {
    const inst = I.held[weaponHand()], mv = MOVES[inst.id];
    if (now() - lastEnd > 0.6) idx = 0;
    const m = mv.light[idx % mv.light.length];
    idx = (idx + 1) % mv.light.length;
    return m;
  }
  function attack() {
    const hand = weaponHand(); if (!hand) return false;
    const pl = P(), inst = I.held[hand], mv = MOVES[inst.id];
    if (pl.riding || pl.climbing || pl.gliding || pl.hookshotting || A.storm > 0 || A.plunging) return false;
    if (!pl.grounded && A.unlocked.plunge && heightAbove() > 0.55) return plunge();
    if (A.seam && A.unlocked.issen && A.seam.e.center.distanceTo(pl.pos) < 4.6) return issen(A.seam.e, null);
    if (A.flurryT > 0) { const l = mv.light, m = l[(Math.random() * (l.length - 1)) | 0]; return start({ ...m, mul: 0.75, range: m.range + 0.8, id: 'flurry' + (A.combo % 3), stun: 0.6 }, { rate: 1.9, step: 1.2 }); }
    if (mv.dash && pl.speed > 3.7 && now() - lastEnd > 0.6) { announce('dash', { name: mv.dash.name, en: 'RUSH' }); idx = 1; return start({ ...mv.dash, id: 'dash' }); }
    return start(nextLight());
  }
  const heightAbove = () => { try { return P().pos.y - ctx.world.groundAt(P().pos.x, P().pos.z, P().pos.y); } catch { return 0; } };

  /** 左ボタンを押した */
  A.press = () => {
    down = true; pressAt = now(); chargeT = 0;
    if (now() < busyUntil) { queued = true; return true; }
    return attack();
  };
  A.release = () => {
    down = false;
    const r = A.charge >= 1;
    A.charge = 0; chargeT = 0;
    if (r) chargeArt();
  };

  // ── 溜め技 ──
  function chargeArt() {
    const hand = weaponHand(); if (!hand || A.storm > 0) return;
    const inst = I.held[hand], mv = MOVES[inst.id], c = mv.charge;
    announce(c.id, c);
    A.doArt(c.id, hand, inst, mv);
  }
  A.doArt = (id, hand, inst, mv = MOVES[inst.id] || MOVES.sword) => {
    const pl = P(), S = I.slash, style = inst.state.lit ? 'fire' : mv.style;
    const c0 = new THREE.Vector3().copy(pl.body?.chestPos || pl.pos); c0.y -= 0.15;
    const f = flatDir(new THREE.Vector3());
    if (id === 'spin' || id === 'dance') {
      const turns = id === 'dance' ? 4 : 1, R = id === 'dance' ? 3.0 : 3.6;
      if (!xr()) { V.swing(hand, 'spinCut', 1); if (id === 'dance') V.swing(I.otherHand(hand), 'spinCut', 1.1); }
      const sg = hand === 'left' ? -1 : 1;
      for (let i = 0; i < turns; i++) {
        const tilt = turns > 1 ? (i % 2 ? 0.24 : -0.2) : 0.05, ax = new THREE.Vector3(tilt * sg, 1, tilt * 0.6).normalize();
        const from = f.clone().applyAxisAngle(ax, -sg * Math.PI * 0.75);
        S?.arc(c0.clone().setY(c0.y + (i - turns / 2) * 0.12), from, ax, sg * Math.PI * 2.0, R * 0.38, R * (0.92 + 0.06 * i), { style, life: 0.42, sweep: 0.2, delay: 0.07 + i * 0.13, gain: 1.25 });
        later(0.12 + i * 0.13, () => sector(inst, { id: id + i, mul: turns > 1 ? 0.85 : 1.9, range: R, half: 180, stun: 1.0, push: turns > 1 ? 1.5 : 6, heavy: turns === 1, finish: i === turns - 1, launch: turns > 1 ? 0 : 2.6, tilt: 0 }, hand, sg, { around: true, seen: new Set() }));
      }
      for (let a = 0; a < 6.28; a += 0.5) for (const r of [1.2, 2.2, 3.1]) later(0.1 + a * 0.03, () => A.mow(pl.pos.x + Math.cos(a) * r, pl.pos.z + Math.sin(a) * r, 0.62));
      A.punch(9); kick(0.3, -0.05 * sg);
      // 体力が満ちているときは、斬撃が前へ飛ぶ
      const v = G()?.vitals;
      if (id === 'spin' && inst.id === 'sword' && (!v || v.hp >= v.maxHp)) { eyeDir(_d); I.proj.fireSwordBeam(_p.copy(c0).addScaledVector(_d, 0.8), _d, hand, 11); }
    } else if (id === 'pierce') {
      if (!xr()) V.swing(hand, 'lunge', 1);
      const d = eyeDir(new THREE.Vector3()), L = 9;
      const from = c0.clone().addScaledVector(d, 0.5);
      stepIn(null, 4.2);
      later(0.14, () => {
        const to = from.clone().addScaledVector(d, L);
        S?.line(from, to, 0.34, { style, life: 0.34, gain: 1.4, sweep: 0.05 }); S?.line(from, to, 0.1, { style: 'steel', life: 0.24, gain: 2 });
        for (let i = 1; i <= 3; i++) S?.arc(from.clone().addScaledVector(d, i * 2.3), perp(d, new THREE.Vector3()), d, Math.PI * 1.9, 0.25 + i * 0.12, 0.6 + i * 0.2, { style, life: 0.4, delay: 0.03 * i, gain: 0.9 });
        const seen = new Set(), hits = ctx.targets.sweep(from, to, 0.75, []);
        for (const h of hits.slice()) if (h.target.owner !== 'player' && h.target.enabled !== false) hitOne(h.target, h.sphere, inst, { id: 'pierce', mul: 2.4, thrust: true, finish: true, stun: 1.1, push: 6 }, hand, d, { seen, bypass: true });
        kick(0.45, 0, 0.02);
      });
      A.punch(12);
    } else if (id === 'quake') {
      if (!xr()) V.swing(hand, 'slam', 1);
      later(xr() ? 0 : 0.5, () => quake(inst, hand, 5.2, 2.2, f));
      A.punch(-5);
    }
  };
  const perp = (d, out) => { out.crossVectors(d, UP); if (out.lengthSq() < 1e-4) out.set(1, 0, 0); return out.normalize(); };

  /** 地面を割る：前へ走る光の柱と、丸い衝撃 */
  function quake(inst, hand, R, mul, f = null, first = true) {
    const pl = P(), c = new THREE.Vector3(pl.pos.x, pl.pos.y + 0.12, pl.pos.z);
    f = f || flatDir(new THREE.Vector3());
    c.addScaledVector(f, 1.3); try { c.y = ctx.world.groundAt(c.x, c.z, pl.pos.y + 0.6) + 0.12; } catch { /* stub */ }
    shock(c, R * 0.8, inst.state.lit ? 'fire' : 'gold');
    const seen = new Set(), base = new THREE.Vector3(0, 1, 0);
    for (const t of ctx.targets.list.slice()) {
      if (!FIGHT.has(t.kind) || t.enabled === false) continue;
      const s = t.spheres?.[0]; if (!s?.c) continue;
      const d = Math.hypot(s.c.x - c.x, s.c.z - c.z) - s.r;
      if (d < R * 0.8 && Math.abs(s.c.y - c.y) < 3.2) hitOne(t, s, inst, { id: 'quake', mul: mul * (1 - 0.35 * clamp(d / R, 0, 1)), heavy: true, finish: true, stun: 1.6, launch: 4.4, push: 2 }, hand, base, { seen, bypass: true });
    }
    if (first) for (let i = 1; i <= 4; i++) later(0.05 * i, () => {
      const p = c.clone().addScaledVector(f, i * 1.25); try { p.y = ctx.world.groundAt(p.x, p.z, p.y + 1) + 0.05; } catch { /* stub */ }
      I.slash?.line(p, p.clone().add(_v.set(f.x * 0.3, 1.5 + 0.25 * i, f.z * 0.3)), 0.2 + 0.04 * i, { style: 'gold', life: 0.32, gain: 1.3 });
      I.fx('dust', p, { count: 8, speed: 2.6, size: 0.42 }); I.fx('ember', p, { count: 6, speed: 2.2 });
      ctx.world?.trail?.cut?.(p.x, p.z, 0.7);
      for (const t of ctx.targets.list.slice()) { if (!FIGHT.has(t.kind)) continue; const s = t.spheres?.[0]; if (s?.c && Math.hypot(s.c.x - p.x, s.c.z - p.z) < s.r + 0.9) hitOne(t, s, inst, { id: 'rend', mul: 1.2, heavy: true, stun: 1.2, launch: 3 }, hand, base, { seen, bypass: true }); }
    });
    emit('explosion:soft', { pos: c });
    emit('arts:quake', { pos: c, r: R });
    kick(0.9, 0, 0.05); input.haptic('left', 0.8, 90); input.haptic('right', 0.9, 110);
  }
  A.quake = quake;

  // ── 兜割り ──
  function plunge() {
    const b = P().bodySim?.B; if (!b) return false;
    A.plunging = true; plungeFrom = P().pos.y; plungeT = 0;
    b.vy = 1.6; plungeDrop = 0.13;
    V.setHandPose(weaponHand(), 'plunge');
    announce('plunge');
    A.punch(7);
    return true;
  }
  let plungeFrom = 0, plungeT = 0, plungeDrop = 0;
  function plungeTick(dt) {
    const pl = P(), b = pl.bodySim?.B, hand = weaponHand();
    plungeT += dt;
    if (!hand || !b || pl.gliding || pl.climbing || plungeT > 3) { A.plunging = false; for (const h of ['left', 'right']) V.setHandPose(h, 'rest'); return; }
    if (plungeT > plungeDrop && !pl.grounded) { b.vy = Math.min(b.vy, -15); b.air.multiplyScalar(0.2); }
    if (pl.grounded && plungeT > 0.05) {
      A.plunging = false;
      V.setHandPose(hand, 'rest');
      const drop = Math.max(0, plungeFrom - pl.pos.y), inst = I.held[hand];
      const k = clamp(drop / 6, 0, 1);
      quake(inst, hand, 3.4 + k * 2, 1.9 + k * 1.6, null, inst.id === 'greatsword');
      busyUntil = now() + 0.32; lastEnd = now();
    }
  }

  // ── 見切り → 乱れ斬り ──
  function onJustDodge(p) {
    addGauge(18, 'dodge');
    if (!A.unlocked.flurry) return;
    A.flurryT = FLURRY_T;
    ctx.slowmo?.(0.16, FLURRY_T);
    const fx = ctx.post?.fx; if (fx) fx.focus = 0.4;
    announce('flurry');
    A.punch(-8);
    const e = E()?.list.find((x) => x.id === p?.enemyId);
    if (e && !xr()) A.flurryE = e;
  }
  ctx.events.on('dodge:just', onJustDodge);
  ctx.events.on('parry:perfect', () => { addGauge(20, 'parry'); A.punch(6); kick(0.5); });
  ctx.events.on('counter', () => { addGauge(12, 'counter'); announce('counter'); });
  ctx.events.on('player:damage', () => { A.gauge = Math.max(0, A.gauge - 14); A.combo = 0; A.comboT = 0; idx = 0; A.plunging = false; kick(0.7, 0.05); });
  ctx.events.on('player:teleport', () => { A.lock = null; A.plunging = false; });
  ctx.events.on('player:death', () => { A.lock = null; A.flurryT = 0; });

  // ── 一閃：崩れた敵・弱った敵の光の筋 ──
  const seamMat = new THREE.SpriteMaterial({ map: seamTexture(), color: 0xffe39a, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const seamS = new THREE.Sprite(seamMat); seamS.name = 'item-seam'; seamS.renderOrder = 60; seamS.visible = false; ctx.scene.add(seamS);
  function seamTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 32;
    const g = c.getContext('2d'), im = g.createImageData(256, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 256; x++) {
      const w = Math.sin((x / 255) * Math.PI), d = Math.abs(y - 15.5) / 15.5, a = Math.max(0, 1 - d / Math.max(0.02, w * 0.9)), k = Math.pow(a, 1.6), core = Math.max(0, 1 - d / Math.max(0.01, w * 0.2));
      const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * Math.min(1, k * 0.5 + core);
    }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const weakened = (e) => !e.ctrl && !e.def.boss && (e.state === 'break' || (e.hp / e.maxHp <= 0.26 && e.maxHp > 12 && (e.state === 'stagger' || e.freezeT > 0)) || (e.type === 'lurker' && e.flipT > 0.2));
  function seamTick(dt) {
    let e = A.seam?.e;
    if (e && (!alive(e) || !weakened(e))) { A.seam = null; e = null; }
    if (!e && A.unlocked.issen && (weaponHand() || heldAny())) {
      let bd = 7;
      for (const x of E()?.list || []) if (alive(x) && weakened(x)) { const d = x.center.distanceTo(P().pos); if (d < bd) { bd = d; e = x; } }
      if (e) { A.seam = { e, ang: SEAM_ANG[(Math.random() * 4) | 0], t: 0 }; emit('arts:seam', { id: e.id, angle: A.seam.ang }); }
    }
    seamS.visible = !!A.seam;
    if (!A.seam) return;
    A.seam.t += dt;
    const k = Math.min(1, A.seam.t / 0.16), pulse = 0.85 + 0.15 * Math.sin(A.seam.t * 13);
    _v.setFromMatrixPosition(ctx.camera.matrixWorld).sub(e.center).normalize();
    seamS.position.copy(e.coreWorld || e.center).lerp(e.center, 0.5).addScaledVector(_v, 0.5);
    const L = Math.max(1.5, (e.def.height || 1) * 1.35);
    seamS.scale.set(L * (0.3 + 0.7 * k), 0.3 * pulse, 1);
    seamMat.rotation = A.seam.ang * DEG; seamMat.opacity = 0.95 * k;
  }
  const heldAny = () => I.held.left?.def?.melee || I.held.right?.def?.melee;
  /** VR：斬った向き dir が、光の筋とそろっているか */
  A.trySeam = (target, dir, speed) => {
    if (!A.seam || A.seam.e.target !== target || speed < 3 || !A.unlocked.issen) return false;
    ctx.camera.getWorldQuaternion(_q);
    const x = _r.set(1, 0, 0).applyQuaternion(_q).dot(dir), y = _u.set(0, 1, 0).applyQuaternion(_q).dot(dir);
    if (x * x + y * y < 0.2) return false;
    let d = Math.abs(Math.atan2(y, x) / DEG - A.seam.ang) % 180; if (d > 90) d = 180 - d;
    if (d > 36) return false;
    issen(A.seam.e, dir);
    return true;
  };
  function issen(e, dir) {
    const hand = weaponHand() || (I.held.right ? 'right' : 'left'), inst = I.held[hand], ang = A.seam ? A.seam.ang : 0, pl = P();
    A.seam = null; seamS.visible = false;
    if (!inst) return false;
    announce('issen');
    ctx.camera.getWorldQuaternion(_q);
    const a = ang * DEG, sgn = ang > 60 && ang < 120 ? -1 : -1;
    const cut = new THREE.Vector3(Math.cos(a) * sgn, Math.sin(a) * sgn, 0).applyQuaternion(_q).normalize();
    if (dir) cut.copy(dir).normalize();
    if (!xr()) {
      V.swing(hand, ang === 90 ? 'cleave' : ang === 0 ? 'cutR' : ang === 50 ? 'cross' : 'rise', 1.5);
      stepIn(e, 3.2, 1.0);
      busyUntil = now() + 0.42;
    }
    const strike = () => {
      if (!alive(e)) return;
      const c = e.center.clone(), S = I.slash, L = 2.6 + (e.def.height || 1) * 0.6;
      _v.setFromMatrixPosition(ctx.camera.matrixWorld).sub(c).normalize(); const front = c.clone().addScaledVector(_v, 0.45);
      S?.line(front.clone().addScaledVector(cut, -L), front.clone().addScaledVector(cut, L), 0.16, { style: 'gold', life: 0.5, gain: 2.4 });
      S?.line(front.clone().addScaledVector(cut, -L * 1.3), front.clone().addScaledVector(cut, L * 1.3), 0.05, { style: 'steel', life: 0.62, gain: 3 });
      const fx = ctx.post?.fx; if (fx) fx.flash = 0.55;
      ctx.slowmo?.(0.03, 0.16); ctx.slowmo?.(0.2, 0.5); if (!xr()) V.freeze?.(0.12);
      kick(1, 0.07 * (cut.x > 0 ? 1 : -1)); A.punch(14);
      input.haptic(hand, 1, 140);
      const m = { id: 'issen', mul: 4.5, finish: true, heavy: true, stun: 1.4, push: 6 };
      const s = e.spheres[0];
      const hit = { source: 'player', itemId: inst.id, type: 'slash', damage: e.def.miniboss ? Math.max(18, e.maxHp * 0.42) : e.maxHp * 2, element: elementOf(inst), point: s.c.clone(), dir: cut.clone(), speed: 9, hand, part: 'body', art: 'issen', finish: true, stun: 1.4, push: 6, bypassGuard: true, slice: cut.clone() };
      A.markHit(e.target);
      const res = I.hitTarget(e.target, hit);
      impact(front, cut, 1, 'gold');
      I.fx('petal', c, { count: 18, speed: 3.4, color: 0xffe9b0, life: 2.4 });
      lastHitT = now(); A.combo += 3; A.comboT = 2.6; addGauge(22, 'issen');
      emit('arts:issen', { id: e.id, killed: !!res?.killed, pos: c });
      emit('arts:hit', { combo: A.combo, killed: !!res?.killed, finish: true, pos: hit.point });
    };
    if (xr()) strike(); else later(0.12, strike);
    return true;
  }
  A.issen = issen;

  // ── 必殺：蒼嵐の舞 ──
  A.tryStorm = () => {
    if (A.gauge < GAUGE_MAX || A.storm > 0 || !A.unlocked.storm) return false;
    const hand = weaponHand() || (I.held.right?.def?.melee ? 'right' : I.held.left?.def?.melee ? 'left' : null); if (!hand) return false;
    const inst = I.held[hand], pl = P(), S = I.slash, mv = MOVES[inst.id] || MOVES.sword, style = inst.state.lit ? 'fire' : mv.style;
    A.gauge = 0; A.storm = 1.9; emit('arts:gauge', { gauge: 0, why: 'storm' });
    announce('storm');
    const v = G()?.vitals; if (v) { v.invulnT = Math.max(v.invulnT, 2.4); v.invulnerable = true; }
    ctx.slowmo?.(0.1, 1.6);
    A.punch(18);
    const fx = ctx.post?.fx; if (fx) { fx.flash = 0.35; fx.wind = 1; }
    const c = new THREE.Vector3().copy(pl.body?.chestPos || pl.pos);
    const kinds = ['cutR', 'cutL', 'rise', 'cross', 'cutR', 'cutL', 'rise'];
    for (let i = 0; i < 8; i++) later(0.12 + i * 0.15, () => {
      const last = i === 7;
      c.copy(pl.body?.chestPos || pl.pos);
      if (!xr()) { V.swing(i % 2 && inst.id === 'twinblade' ? I.otherHand(hand) : hand, last ? 'cleave' : kinds[i % 7], 1.9); kick(0.3, (i % 2 ? 1 : -1) * 0.035); }
      const R = 3 + i * 0.75;
      for (let j = 0; j < 2; j++) {
        const ax = new THREE.Vector3((Math.random() - 0.5) * 1.1, 1, (Math.random() - 0.5) * 1.1).normalize(), from = perp(ax, new THREE.Vector3()).applyAxisAngle(ax, Math.random() * 6.28);
        S?.arc(c.clone(), from, ax, (j ? -1 : 1) * Math.PI * (1.2 + Math.random() * 0.5), R * 0.5, R, { style: j ? 'gold' : style, life: 0.09, sweep: 0.012, gain: 1.35 });
      }
      I.fx('gust', c, { count: 18, speed: 8 + i }); I.fx('petal', c, { count: 8, speed: 5 + i * 0.6, color: j2(i), life: 2.6 });
      const seen = new Set();
      for (const t of ctx.targets.list.slice()) {
        if (!FIGHT.has(t.kind) || t.enabled === false) continue;
        const s = t.spheres?.[0]; if (!s?.c) continue;
        if (s.c.distanceTo(c) < (last ? 11 : 9)) hitOne(t, s, inst, { id: 'storm' + (i % 3), mul: last ? 3 : 0.7, heavy: true, finish: last, stun: 1.6, launch: last ? 5 : 1.5, push: last ? 7 : 0 }, hand, _d.copy(s.c).sub(c).normalize().clone(), { seen, bypass: true, quiet: true, noRing: !last });
      }
      input.haptic('left', 0.6, 40); input.haptic('right', 0.6, 40);
      if (last) {
        const g = c.clone(); try { g.y = ctx.world.groundAt(c.x, c.z, pl.pos.y + 0.5) + 0.15; } catch { /* stub */ }
        shock(g, 10, 'wind'); if (fx) { fx.flash = 0.5; } kick(1); emit('explosion:soft', { pos: g });
        I.fx('petal', c, { count: 60, speed: 8, life: 4 });
        emit('arts:stormEnd', { pos: g });
      }
    });
    return true;
  };
  const j2 = (i) => (i % 2 ? 0xffd6ea : 0xd8f6ff);

  // ── 武器の持ち替え ──
  A.cycle = (sgn) => {
    const inv = G()?.inventory, own = CYCLE.filter((id) => I.defs[id] && (inv ? inv.has(id) : id === 'sword'));
    if (!own.length) return null;
    const hand = 'right', at = own.indexOf(I.held.right?.id), id = own[(at + sgn + own.length * 2) % own.length];
    if (id === I.held.right?.id) return id;
    if (now() < busyUntil - 0.05) return null;
    I.items.equip(id, hand);
    emit('weapon:switch', { itemId: id });
    I.fx('spark', input.hands.right.pos, { count: 8, color: (SLASH[MOVES[id]?.style] || SLASH.wind).tint, speed: 2 });
    if (MOVES[id] && now() - lastHitT < 1.1) { idx = 1; announce('swap'); start({ ...MOVES[id].light[0], mul: 1.7, stun: 0.8, id: 'swap', heavy: true, step: 2.2 }, { rate: 1.25 }); }
    return id;
  };

  /** 両手で使う武器のあいだは盾を背にしまい、片手の武器に戻したら構え直す（PC） */
  function fitOffhand() {
    const r = I.held.right?.id, l = I.held.left, both = r === 'greatsword' || r === 'twinblade';
    if (both && l?.id === 'shield') { offShield = true; I.items.stow('left', null); }
    else if (!both && offShield && r && !l) { offShield = false; if (G()?.inventory?.has('shield')) I.items.equip('shield', 'left'); }
  }

  // ── 予定表（実時間）──
  const jobs = [];
  function later(sec, fn) { if (sec <= 0) { fn(); return; } jobs.push({ t: now() + sec, fn }); }
  A.later = later;

  // ── VR：強い斬りの連なりを数える ──
  const vr = { n: 0, t: -10, dir: new THREE.Vector3(), up: 0 };
  /** 刃が直接当たったとき（melee.js から）。→ この一撃に足す効き目 */
  A.onBlade = (inst, hand, target, dir, speed, strong) => {
    if (!xr()) return null;
    if (now() - vr.t > 1.5) vr.n = 0;
    const turned = vr.dir.lengthSq() < 0.1 || vr.dir.dot(dir) < 0.6;
    if (strong && turned) vr.n++;
    vr.t = now(); vr.dir.copy(dir);
    if (A.flurryT > 0) return { id: 'flurry', mul: 1.35, stun: 0.6 };
    if (!P().grounded && dir.y < -0.6 && strong) { later(0.02, () => { if (!A.vrPlunge) { A.vrPlunge = true; } }); return { id: 'plunge', mul: 1.8, finish: true, heavy: true, stun: 1.2, push: 3 }; }
    const need = (MOVES[inst.id] || MOVES.sword).light.length;
    if (vr.n >= need) { vr.n = 0; return { id: 'finish', mul: 1.7, finish: true, heavy: true, stun: 0.9, push: 5 }; }
    return strong ? { id: 'cut' + (vr.n % 3), mul: 1, heavy: inst.id === 'greatsword', stun: inst.id === 'greatsword' ? 0.45 : 0 } : null;
  };
  ctx.events.on('player:land', () => { if (A.vrPlunge) { A.vrPlunge = false; const h = weaponHand(); if (h && xr()) quake(I.held[h], h, 3.4, 1.6, null, false); } });
  /** 大剣などが地面を強く打ったとき */
  let slamT = -10;
  A.onGround = (inst, hand, speed) => { if (xr() && inst.id === 'greatsword' && speed > 5 && now() - slamT > 1.2) { slamT = now(); quake(inst, hand, 3.4, 1.4); } };
  let raiseT = 0;
  function vrStorm(dt) {
    if (A.gauge < GAUGE_MAX) { raiseT = 0; return; }
    for (const h of ['right', 'left']) {
      const inst = I.held[h]; if (!inst?.def.melee || inst.def.melee.bash) continue;
      const hd = input.hands[h], up = _v.set(0, 0, -1).applyQuaternion(hd.quat).y;
      if (up > 0.8 && hd.pos.y > input.head.pos.y + 0.02 && input.pressed(h === 'left' ? 'triggerL' : 'triggerR')) {
        raiseT += dt; I.fx('gust', hd.pos, { count: 2, speed: 2 }); input.haptic(h, 0.2 + raiseT * 0.6, 20);
        if (raiseT > 0.45) { raiseT = 0; A.tryStorm(); }
        return;
      }
    }
    raiseT = 0;
  }

  // ── よける（PC）──
  /** x: 右 +1 / 左 −1、z: 後ろ +1 / 前 −1（見ている向きから） */
  A.dodge = (x, z) => {
    const pl = P(), b = pl?.bodySim; if (!b?.dash || !pl.grounded || pl.riding || now() - dodgeT < 0.42) return false;
    dodgeT = now();
    flatDir(_f); const L = Math.hypot(x, z) || 1, D = 2.5;
    const dx = (-_f.z * x - _f.x * z) / L * D, dz = (_f.x * x - _f.z * z) / L * D;
    b.dash(dx, dz, 0.24); b.hop?.(1.5);
    pl.dodgeAt = performance.now() / 1000; (pl.dodgeFrom || (pl.dodgeFrom = new THREE.Vector3())).copy(pl.pos);
    cur = null; queued = false; busyUntil = now() + 0.12;
    if (!reduced) cam.roll -= 0.045 * (x / L);
    I.fx('dust', _p.copy(pl.pos).setY(pl.pos.y + 0.1), { count: 8, speed: 1.8 });
    emit('arts:dodge', { x, z });
    return true;
  };
  let dodgeT = -10;

  // ── 注目しているあいだ、視線を敵へ寄せる ──
  function lockTick(dt) {
    const e = A.lock; if (!e) return;
    if (!alive(e) || e.pos.distanceTo(P().pos) > 30) {
      A.lock = alive(e) ? null : nearestEnemy(12, 1.6);
      emit('arts:lock', { id: A.lock ? A.lock.id : null });
      if (!A.lock) return;
    }
    if (xr()) return;
    const h = input.head.pos, dx = A.lock.center.x - h.x, dy = A.lock.center.y + 0.1 - h.y, dz = A.lock.center.z - h.z;
    const yaw = Math.atan2(dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz)) - 0.03;
    const k = 1 - Math.exp(-dt * 9);
    V.addLook(wrapPi(yaw - V.state.lookYaw) / DEG * k, (pitch - V.state.lookPitch) / DEG * k * 0.8);
  }

  A.update = (dt) => {
    for (let i = jobs.length - 1; i >= 0; i--) if (now() >= jobs[i].t) { const j = jobs[i]; jobs.splice(i, 1); try { j.fn(); } catch (e) { ctx.report?.('arts: ' + e.message); } }
    if (A.comboT > 0) { A.comboT -= dt; if (A.comboT <= 0) { A.combo = 0; emit('arts:hit', { combo: 0 }); } }
    if (A.storm > 0) { A.storm -= dt; if (A.storm <= 0 && ctx.post?.fx) ctx.post.fx.wind = 0; }
    if (A.flurryT > 0) { A.flurryT -= dt; if (A.flurryT <= 0) { A.flurryT = 0; if (ctx.post?.fx && !ctx.talking) ctx.post.fx.focus = 0; } }
    const inFight = !!E()?.inCombat?.();
    gaugeIdle += dt;
    if (gaugeIdle > 12 && !inFight && A.gauge < GAUGE_MAX) A.gauge = Math.max(0, A.gauge - dt * 4);
    if (ctx.post?.fx?.flash > 0) ctx.post.fx.flash = Math.max(0, ctx.post.fx.flash - dt * 3.2);
    seamTick(dt); lockTick(dt);
    if (xr()) { vrStorm(dt); return; }
    if (A.plunging) plungeTick(dt);
    // 型の進み：振りぬく途中で、前の扇の中へ当てる
    if (cur) {
      const t = now() - cur.t0;
      if (!cur.struck && t >= cur.wind + cur.strike * 0.38) {
        cur.struck = true;
        const { m, inst } = cur;
        if (I.held[weaponHand()] === inst) {
          sector(inst, m, cur.hand, cur.sgn, {});
          if (m.quake) quake(inst, cur.hand, m.quake, 0.9, null, false);
          if (m.thrust) { eyeDir(_d); _p.copy(input.hands[cur.hand].pos); I.slash?.line(_p.addScaledVector(_d, 0.4), _o.copy(_p).addScaledVector(_d, (m.range || 3) * 0.95), 0.085, { style: inst.state.lit ? 'fire' : cur.style, life: 0.16, gain: 1.2 }); }
          if (!reduced) { const k = (m.finish ? 0.03 : 0.012) * cur.sgn; cam.roll += Math.abs(m.tilt || 0) > 70 ? 0 : k; cam.pitch -= Math.abs(m.tilt || 0) > 70 ? 0.022 : 0; }
        }
      }
      if (now() >= busyUntil) { lastEnd = now(); cur = null; A.current = null; }
    }
    if (queued && now() >= busyUntil) { queued = false; attack(); }
    fitOffhand();
    // 押し続けると溜まる
    if (down && weaponHand() && !A.plunging && A.storm <= 0) {
      if (now() - pressAt > 0.24 && (!cur || now() - cur.t0 > cur.wind + cur.strike + 0.04)) {
        chargeT += dt; const was = A.charge; A.charge = clamp(chargeT / 0.5, 0, 1);
        const hand = weaponHand(); chargeFx -= dt;
        if (chargeFx <= 0) { chargeFx = 0.05; const bl = I.melee.blade(hand); if (bl) I.fx('shard', _v.copy(bl.a).lerp(bl.b, Math.random()), { count: 1, color: A.charge >= 1 ? 0xffe394 : (SLASH[MOVES[I.held[hand].id].style]).tint, speed: 0.8, size: 0.06, life: 0.5 }); }
        if (was < 1 && A.charge >= 1) { const bl = I.melee.blade(hand); if (bl) { I.flash(bl.b, { color: 0xfff1c0, size: 1.2, life: 0.22 }); I.fx('ring', bl.b, { color: 0xffe394, size: 0.4 }); } emit('sword:chargeReady', { hand, pos: input.hands[hand].pos.clone() }); }
      }
    } else if (!down) A.charge = 0;
  };
  void U;
  return A;
}
