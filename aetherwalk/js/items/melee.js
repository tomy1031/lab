// js/items/melee.js — weapon hits (§5.1), OPUS-A.
// Each frame a held weapon's blade is sampled base→tip (≤ 15 cm apart) in rig space; the surface the blade
// swept since the last frame (two triangles per blade segment, inflated by melee.radius) is tested against
// every ctx.targets sphere, so a fast swing can't tunnel through a target between frames. Only *entering*
// contact counts (resting the blade inside a target never re-hits), once per target per cooldown.
// Speed = tip velocity relative to the body (rig space, so walking or snap-turning is not a swing), EMA 60 ms.
// Also: 'swing' events, haptics, the swing trail (brighter with tailwind), sparks on rock, and the wind blade.
import * as THREE from 'three';
import { HAPTIC } from '../core/config.js';
import { ema, clamp } from '../core/util.js';
import { MOVES } from './moves.js';
const HANDS = ['left', 'right'];

const MAXP = 12;
const _tri = new THREE.Triangle();
const _cp = new THREE.Vector3(), _bp = new THREE.Vector3(), _v = new THREE.Vector3(), _d = new THREE.Vector3(), _ax = new THREE.Vector3();
const _rq = new THREE.Quaternion(), _hitDir = new THREE.Vector3(), _hitPt = new THREE.Vector3();
const _ray = {}, _rayDir = new THREE.Vector3();

function makeHandState() {
  const arr = () => Array.from({ length: MAXP }, () => new THREE.Vector3());
  return {
    inst: null, has: false, n: 0, spacing: 0.15,
    prevL: arr(), curL: arr(), prevW: arr(), curW: arr(),
    vel: new THREE.Vector3(), speed: 0, raw: 0,
    armed: true, swingStart: 0, swingHit: false,
    lastHit: new Map(),
    galeT: -10, sparkT: -10,
    hits: Array.from({ length: 8 }, () => ({ target: null, sphere: null, d: 0, point: new THREE.Vector3() })), nh: 0,
    strip: null, _pt: new THREE.Vector3(),
  };
}

export function createMelee(ctx, I) {
  const input = ctx.input;
  const H = { left: makeHandState(), right: makeHandState() };

  /** grip-space sample points of a weapon (base → tip), returns count */
  function samples(inst, out) {
    const m = inst.def.melee;
    if (m.bash) {
      out[0].set(0.07, 0.02, 0).applyQuaternion(inst.holdQuat).add(inst.holdPos);
      return 1;
    }
    const from = m.from || 0.05, to = m.reach;
    const n = clamp(Math.ceil((to - from) / 0.15) + 1, 2, MAXP);
    for (let i = 0; i < n; i++) out[i].set(0, 0, -(from + ((to - from) * i) / (n - 1))).applyQuaternion(inst.holdQuat).add(inst.holdPos);
    return n;
  }

  function polylineDist(pts, n, c) {
    if (n === 1) return pts[0].distanceTo(c);
    let best = Infinity;
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      _d.copy(b).sub(a);
      const L = _d.lengthSq();
      const t = L > 1e-12 ? clamp(_v.copy(c).sub(a).dot(_d) / L, 0, 1) : 0;
      _v.copy(a).addScaledVector(_d, t);
      const dd = _v.distanceTo(c);
      if (dd < best) best = dd;
    }
    return best;
  }

  /** targets entered by the swept blade this frame → st.hits[0..nh) */
  function sweptHits(st, rad) {
    st.nh = 0;
    const n = st.n;
    const list = ctx.targets.list;
    // bounds of the swept area
    _bp.set(0, 0, 0);
    for (let i = 0; i < n; i++) _bp.add(st.prevW[i]).add(st.curW[i]);
    _bp.multiplyScalar(1 / (2 * n));
    let br = 0;
    for (let i = 0; i < n; i++) br = Math.max(br, _bp.distanceTo(st.prevW[i]), _bp.distanceTo(st.curW[i]));
    for (let ti = 0; ti < list.length; ti++) {
      const tg = list[ti];
      if (tg.enabled === false || !tg.spheres || tg.owner === 'player') continue;
      let best = Infinity, bestS = null;
      for (let si = 0; si < tg.spheres.length; si++) {
        const s = tg.spheres[si];
        if (!s || !s.c) continue;
        const R = s.r + rad;
        if (s.c.distanceToSquared(_bp) > (br + R) * (br + R)) continue;
        let d = Infinity;
        if (n === 1) {
          // a moving sphere (shield bash): segment prev→cur
          const a = st.prevW[0], b = st.curW[0];
          _d.copy(b).sub(a);
          const L = _d.lengthSq();
          const t = L > 1e-12 ? clamp(_v.copy(s.c).sub(a).dot(_d) / L, 0, 1) : 0;
          _cp.copy(a).addScaledVector(_d, t);
          d = _cp.distanceTo(s.c);
          _hitPt.copy(_cp);
        } else {
          for (let i = 0; i < n - 1; i++) {
            _tri.set(st.prevW[i], st.curW[i], st.curW[i + 1]);
            _tri.closestPointToPoint(s.c, _cp);
            let dd = _cp.distanceTo(s.c);
            if (dd < d) { d = dd; _hitPt.copy(_cp); }
            _tri.set(st.prevW[i], st.curW[i + 1], st.prevW[i + 1]);
            _tri.closestPointToPoint(s.c, _cp);
            dd = _cp.distanceTo(s.c);
            if (dd < d) { d = dd; _hitPt.copy(_cp); }
          }
        }
        if (d > R) continue;
        // entering only: not already touching at the previous pose
        if (polylineDist(st.prevW, n, s.c) <= R) continue;
        if (d - s.r < best) { best = d - s.r; bestS = s; st._pt.copy(_hitPt); }
      }
      if (bestS && st.nh < st.hits.length) {
        const h = st.hits[st.nh++];
        h.target = tg; h.sphere = bestS; h.d = best;
        // contact point on the sphere surface toward the blade
        h.point.copy(st._pt).sub(bestS.c);
        const L = h.point.length();
        if (L > 1e-6) h.point.multiplyScalar(Math.min(1, bestS.r / L)).add(bestS.c); else h.point.copy(bestS.c);
      }
    }
    return st.nh;
  }

  function haptic(hand, k) { input.haptic(hand, HAPTIC[k][0], HAPTIC[k][1]); }
  /** ctx.game.inventory.temper[itemId] (0–3); 0 when the game is a stub or has none */
  function temperOf(id) {
    const g = ctx.game;
    if (!g || g.isStub) return 0;
    const t = Number(g.inventory?.temper?.[id]);
    return Number.isFinite(t) ? clamp(Math.floor(t), 0, 3) : 0;
  }

  function strike(hand, st, inst, h, now) {
    const m = inst.def.melee;
    const last = st.lastHit.get(h.target);
    if (last != null && now - last < m.cooldown) return;
    const A = I.arts, active = A?.activeMove?.(hand) || null;
    if (A && A.recently(h.target, active ? 0.2 : 0.08)) return;           // 前の扇や一閃で、もう当てた
    st.lastHit.set(h.target, now);
    // the EMA (§5.1) lags the first frames of a swing: never rate a hit below this frame's own tip speed
    const speed = Math.max(st.speed, st.raw * 0.9);
    // direction of the hit: the blade's motion (world), fallback the blade axis
    _hitDir.copy(st.vel);
    if (_hitDir.lengthSq() < 1e-6) _hitDir.copy(st.curW[st.n - 1]).sub(st.curW[0]);
    _hitDir.normalize();
    // thrust: motion within 30° of the blade axis
    let type = m.type, damage = 0;
    if (st.n > 1) {
      _ax.copy(st.curW[st.n - 1]).sub(st.curW[0]).normalize();
      const cos = _ax.dot(_hitDir);
      const along = st.vel.dot(_ax);
      if (cos >= Math.cos(Math.PI / 6) && along >= (m.thrustSpeed || m.minSpeed)) type = 'thrust';
      else if (m.type === 'thrust') type = 'slash';     // a spear's sweep (払い)
    }
    const strong = speed >= m.strongSpeed;
    if (A && A.trySeam(h.target, _hitDir, speed)) { haptic(hand, 'strong'); return; }     // 光の筋にそって斬った → 一閃
    if (speed >= m.minSpeed || active) {
      // §10.19: tempering at a waylight (0–3) adds to the base and the thrust alike
      damage = (type === 'thrust' ? m.thrust : m.base) + temperOf(inst.id);
      if (strong && type !== 'thrust') damage *= m.strongMul;
      else if (strong) damage *= Math.max(1, m.strongMul * 0.9);
      let element = inst.state.lit ? 'fire' : (inst.def.element === 'wind' ? 'wind' : 'none');
      if (inst.state.lit && m.fireBonus) damage += m.fireBonus;
      damage *= I.damageMul();
      // PC で型を出しているときは、型の威力と効き目。VR は、つないだ強い斬りが締めの一撃になる
      const foe = h.target.kind === 'enemy' || h.target.kind === 'dummy';
      const ex = active ? active.m : (foe && A ? A.onBlade(inst, hand, h.target, _hitDir, speed, strong) : null) || {};
      if (active) { damage = A.power(inst, active.m); if (active.m.thrust) type = 'thrust'; } else if (ex.mul) damage *= ex.mul;
      const heavy = !!(ex.heavy || ex.finish);
      const hit = { source: 'player', itemId: inst.id, type: type === 'slash' && m.type === 'blunt' ? 'blunt' : type, damage, element,
        point: h.point, dir: _hitDir, speed: active ? (heavy ? 6.5 : 4.6) : speed, hand, part: h.sphere.part || 'body', art: ex.id || ex.k || type, finish: !!ex.finish, stun: ex.stun, launch: ex.launch, push: ex.push, bypassGuard: heavy };
      A?.markHit(h.target);
      const res = I.hitTarget(h.target, hit);
      st.swingHit = true;
      if (hit.part === 'armor' && !res.blocked) { haptic(hand, 'armor'); setTimeout(() => haptic(hand, 'armor'), 60); }
      else haptic(hand, strong ? 'strong' : 'weak');
      if (A && foe) A.landed(h.target, hit, res, inst, { ...ex, id: hit.art, heavy: heavy || (strong && !active), finish: !!ex.finish });
      else if (I.radiance?.RADIANT.has(inst.id)) {
        // the enchanted blade: a crisp flash at the impact (gold on a strong hit), the trail turns gold
        I.radiance.hit(inst, h.point, strong);
        if (strong) st.goldSwing = true;
      } else I.fx('spark', h.point, { count: strong ? 16 : 8, color: inst.state.lit ? 0xffb347 : hit.part === 'armor' ? 0xfff1d6 : 0xffd76a, dir: _hitDir, speed: 3 });
      if (strong && !foe) I.fx('ring', h.point, { color: 0xfffbe8, size: 0.6 });
    } else {
      // a touch: no damage, just "tok"
      const hit = { source: 'player', itemId: inst.id, type: m.type, damage: 0, element: 'none', point: h.point, dir: _hitDir, speed, hand, part: h.sphere.part || 'body' };
      I.hitTarget(h.target, hit);
      input.haptic(hand, 0.15, 12);
    }
  }

  // ── 斬撃の帯：刃が通った道を slash.js に渡す ──
  function updateTrail(hand, st, inst, tier) {
    const S = I.slash; if (!S) return;
    const vr = !!ctx.flags.xr, mv = inst && MOVES[inst.id];
    // PC は振りぬいている間だけ、VR は速く振っている間だけ
    const show = !!inst && st.n > 1 && (vr ? st.speed >= (st.strip ? 2.2 : 3.1) : input.virtual.swingPhase(hand) === 'strike' || (st.speed > 4 && !input.virtual.isSwinging(hand)));
    if (!show) { if (st.strip) { S.end(st.strip); st.strip = null; } return; }
    const A = I.arts;
    if (!st.strip) {
      const fire = inst.state.lit, gold = (A && A.flurryT > 0) || tier >= 2 || st.goldSwing;
      const fin = !vr && A?.current?.m.finish, big = inst.id === 'greatsword' ? 1.15 : 1;
      st.strip = S.begin({ style: fire ? 'fire' : gold ? 'gold' : mv ? mv.style : 'steel', gain: (vr ? 0.7 : 0.85) * (fin ? 1.5 : 1) * big, life: fin ? 0.36 : inst.id === 'twinblade' ? 0.22 : 0.28,
        inner: vr ? 0.4 : inst.id === 'spear' ? 0.62 : 0.3, ext: vr ? 1.12 : inst.id === 'spear' ? 1.08 : fin ? 1.7 : 1.42 });
      // はじまりの角も帯に入れる
      S.add(st.strip, st.prevW[0], st.prevW[st.n - 1]);
    }
    S.add(st.strip, st.curW[0], st.curW[st.n - 1]);
  }

  function makeHandStateExtra(st) {
    st.chargeT = 0;
    st.chargeReady = false;
    st.chargeFxT = 0;
    return st;
  }
  makeHandStateExtra(H.left);
  makeHandStateExtra(H.right);

  const CHARGE_TIME = 0.65;
  const _beamDir = new THREE.Vector3();

  /** Morph held sword ↔ mounted Azure Wind Lance seamlessly when mounting/dismounting a horse! */
  function syncLanceMorph(inst, hand) {
    if (!inst || inst.id !== 'sword') return false;
    const wantLance = !!(ctx.player && ctx.player.riding);
    if (!!inst.state.lanceMode !== wantLance) {
      inst.state.lanceMode = wantLance;
      inst.mesh.geometry = I.models.geometry(wantLance ? 'lance' : 'sword');
      inst.mesh.name = wantLance ? 'item-lance' : 'item-sword';
      I.fx('spark', inst.pos, { count: 14, color: wantLance ? 0x5ceeff : 0xffd76a, speed: 3.5 });
      I.flash(inst.pos, { color: 0x5ceeff, size: 1.8, life: 0.25 });
      input.haptic(hand, 0.30, 35);
      ctx.events.emit('weapon:morph', { hand, form: wantLance ? 'lance' : 'sword' });
    }
    return wantLance;
  }

  function isFullHp() {
    const v = ctx.game?.vitals;
    if (!v || ctx.game.isStub) return true;
    return v.hp >= v.maxHp;
  }

  function update(dt) {
    const now = ctx.clock.time;
    const rdt = clamp(input.rawDt || dt, 1e-3, 0.1);
    const rig = ctx.rig;
    rig.updateMatrixWorld();
    _rq.copy(rig.quaternion);
    const tier = ctx.game?.vitals?.tier | 0;
    const riding = !!(ctx.player && ctx.player.riding);
    const horseSpd = riding ? Math.abs(ctx.player.horse_?.speed || ctx.player.speed || 0) : 0;

    for (const hand of HANDS) {
      const st = H[hand];
      const inst = I.held[hand];
      if (!inst || !inst.def.melee) {
        st.inst = null; st.has = false; st.speed = 0; st.vel.set(0, 0, 0); st.armed = true;
        st.chargeT = 0; st.chargeReady = false;
        updateTrail(hand, st, null, tier);
        continue;
      }
      // Automatically morph Sword ↔ Mounted Azure Wind Lance!
      const isLance = syncLanceMorph(inst, hand);

      const hd = input.hands[hand];
      if (st.inst !== inst) { st.inst = inst; st.has = false; st.lastHit.clear(); st.chargeT = 0; st.chargeReady = false; }

      // Blade sample points (extended to 2.15 m when morphed into Mounted Lance!)
      const m = inst.def.melee;
      let n;
      if (isLance) {
        const from = 0.22, to = 2.15;
        n = clamp(Math.ceil((to - from) / 0.2) + 1, 2, MAXP);
        for (let i = 0; i < n; i++) st.curL[i].set(0, 0, -(from + ((to - from) * i) / (n - 1))).applyQuaternion(inst.holdQuat).add(inst.holdPos);
      } else {
        n = samples(inst, st.curL);
      }
      st.n = n;
      for (let i = 0; i < n; i++) st.curL[i].applyQuaternion(hd.localQuat).add(hd.localPos);
      if (!st.has) {
        for (let i = 0; i < n; i++) st.prevL[i].copy(st.curL[i]);
        st.has = true;
      }
      for (let i = 0; i < n; i++) {
        st.prevW[i].copy(st.prevL[i]).applyMatrix4(rig.matrixWorld);
        st.curW[i].copy(st.curL[i]).applyMatrix4(rig.matrixWorld);
      }
      _v.copy(st.curL[n - 1]).sub(st.prevL[n - 1]).divideScalar(rdt).applyQuaternion(_rq);
      st.raw = _v.length();
      st.vel.lerp(_v, ema(0.06, rdt));
      // Mounted Lance couched charge adds horseback gallop velocity so couching the lance strikes hard!
      st.speed = st.vel.length() + (isLance && horseSpd > 3.5 ? horseSpd * 0.75 : 0);

      if (dt > 0) {
        // swing start / end
        if (st.armed && st.speed > 3) {
          st.armed = false; st.swingStart = now; st.swingHit = false; st.goldSwing = false;
          ctx.events.emit('swing', { hand, itemId: isLance ? 'lance' : inst.id, speed: st.speed, type: isLance ? 'thrust' : m.type });
          haptic(hand, 'whiff');
        } else if (!st.armed && st.speed < 2) st.armed = true;

        // hits (lance gets extra reach radius & mounted gallop charge multiplier)
        const rad = isLance ? 0.11 : m.radius;
        if (sweptHits(st, rad)) {
          for (let k = 0; k < st.nh; k++) {
            const h = st.hits[k];
            if (isLance && horseSpd > 4.5) {
              // Mounted Lance Charge Strike!
              const last = st.lastHit.get(h.target);
              if (last != null && now - last < m.cooldown) continue;
              st.lastHit.set(h.target, now);
              const mul = clamp(1.25 + horseSpd * 0.08, 1.35, 2.2);
              const dmg = (m.base + 3 + temperOf(inst.id)) * mul * I.damageMul();
              _hitDir.copy(st.curW[n - 1]).sub(st.curW[0]).normalize();
              I.hitTarget(h.target, {
                source: 'player', itemId: 'lance', type: 'thrust', damage: dmg, element: 'wind', stun: 1.1,
                point: h.point, dir: _hitDir, speed: st.speed + horseSpd, hand, part: h.sphere.part || 'body',
              });
              st.swingHit = true; st.goldSwing = true;
              input.haptic(hand, 0.58, 60);
              I.fx('spark', h.point, { count: 18, color: 0x5ceeff, dir: _hitDir, speed: 5 });
              I.fx('ring', h.point, { color: 0xffe394, size: 0.9 });
            } else {
              strike(hand, st, inst, h, now);
            }
          }
        }

        // sparks on rock / walls
        if (st.speed >= m.strongSpeed && now - st.sparkT > 0.25 && ctx.world?.raycastSolid) {
          _rayDir.copy(st.curW[n - 1]).sub(st.prevW[n - 1]);
          const len = _rayDir.length();
          if (len > 1e-3) {
            _rayDir.multiplyScalar(1 / len);
            const r = ctx.world.raycastSolid(st.prevW[n - 1], _rayDir, len, _ray);
            if (r && (r.kind === 'rock' || r.kind === 'structure' || r.kind === 'ground')) {
              st.sparkT = now;
              if (r.kind === 'ground') I.arts?.onGround(inst, hand, st.speed);
              I.fx('spark', r.point, { count: 10, color: 0xfff1d6 });
              input.haptic(hand, 0.35, 20);
            }
          }
        }

        // ── Zelda-Style Full-HP Charge Attack (hold Trigger on Sword / Lance when HP is FULL!) ──
        // VR：刃の近くの草を刈る
        if (ctx.flags.xr && st.speed > 3 && m.type !== 'thrust') for (const k of [n >> 1, n - 1]) { const p = st.curW[k]; try { if (p.y - ctx.world.heightAt(p.x, p.z) < 0.75) I.arts?.mow(p.x, p.z, 0.45); } catch { /* stub */ } }
        const trigKey = hand === 'left' ? 'triggerL' : 'triggerR';
        const trigHeld = input.pressed(trigKey) && !ctx.ui?.menuOpen;
        const beamOk = inst.id === 'sword' && isFullHp();
        // 技のための溜め：VR はどの武器でもトリガー長押し（PC の徒歩は arts.js が受けもつ）
        if ((ctx.flags.xr && MOVES[inst.id] && !inst.state.companion) || (isLance && isFullHp())) {
          if (trigHeld) {
            const prevReady = st.chargeReady;
            st.chargeT = Math.min(CHARGE_TIME, st.chargeT + dt);
            st.chargeReady = st.chargeT >= CHARGE_TIME;
            st.chargeFxT -= dt;
            if (st.chargeFxT <= 0) {
              st.chargeFxT = st.chargeReady ? 0.14 : 0.12;
              const k = st.chargeT / CHARGE_TIME;
              I.fx('shard', st.curW[n - 1], { count: st.chargeReady ? 4 : 2, color: st.chargeReady ? 0xffe394 : 0x5ceeff, speed: 1.5 });
              input.haptic(hand, 0.08 + k * 0.14, 14);
            }
            if (!prevReady && st.chargeReady) {
              // Charge complete flash + tactile pop!
              I.flash(st.curW[n - 1], { color: 0x7fe9ff, size: 1.6, life: 0.22 });
              I.fx('ring', st.curW[n - 1], { color: 0xffe394, size: 0.45 });
              input.haptic(hand, 0.40, 35);
              ctx.events.emit('sword:chargeReady', { hand, pos: st.curW[n - 1].clone() });
            }
            // In VR, swinging strongly while fully charged also fires the Sword Beam immediately!
            if (st.chargeReady && st.raw > 4.2 && now - st.galeT > 0.45) {
              st.galeT = now;
              st.chargeT = 0; st.chargeReady = false;
              if (isLance || !I.arts) {
                _beamDir.set(0, 0, -1).applyQuaternion(ctx.flags.xr ? inst.quat : ctx.camera.quaternion).normalize();
                I.proj.fireSwordBeam(st.curW[n - 1], _beamDir, hand, 13);
              } else {
                // 溜めてから強く振る → 武器ごとの大技（体力が満ちた剣は、斬撃も飛ぶ）
                const c = MOVES[inst.id].charge;
                ctx.events.emit('arts:use', { id: c.id, name: c.name, en: c.en }); I.arts.name = { id: c.id, name: c.name, en: c.en, t: now };
                I.arts.doArt(c.id, hand, inst);
              }
              input.haptic(hand, 0.50, 50);
            }
          } else {
            if (st.chargeReady && beamOk && now - st.galeT > 0.35) {
              // Trigger released while fully charged -> unleash Zelda Sword Beam!
              st.galeT = now;
              if (!ctx.flags.xr && ctx.camera) ctx.camera.getWorldDirection(_beamDir);
              else _beamDir.set(0, 0, -1).applyQuaternion(inst.quat).normalize();
              I.proj.fireSwordBeam(st.curW[n - 1], _beamDir, hand, isLance ? 13 : 11);
              input.haptic(hand, 0.50, 50);
            }
            st.chargeT = 0;
            st.chargeReady = false;
          }
        } else {
          st.chargeT = 0;
          st.chargeReady = false;
        }
        if (!beamOk && !st.chargeReady) {
          // Standard tailwind wind blade when HP is not full
          if (inst.def.use === 'gale' && st.speed >= 5 && now - st.galeT > 0.6 && trigHeld) {
            const v = ctx.game?.vitals;
            if (v && !ctx.game.isStub && (v.stamina ?? 0) >= 50 && v.spendStamina?.(30) !== false) {
              st.galeT = now;
              _d.copy(st.vel).normalize();
              I.proj.fireGale(st.curW[n - 1], _d, hand);
            }
          }
        }
      }
      if (dt > 0) updateTrail(hand, st, inst, tier);
      for (let i = 0; i < n; i++) st.prevL[i].copy(st.curL[i]);
    }
  }

  return {
    update,
    tipSpeed: (hand) => H[hand]?.speed || 0,
    get chargeRatio() {
      return Math.max(H.left.chargeT / CHARGE_TIME, H.right.chargeT / CHARGE_TIME, I.arts?.charge || 0);
    },
    get chargeReady() {
      return !!(H.left.chargeReady || H.right.chargeReady || (I.arts?.charge || 0) >= 1);
    },
    /** blade capsule (world) of a hand for blocking projectiles: { a, b, radius, speed } or null */
    blade(hand) {
      const st = H[hand];
      if (!st.inst || !st.has) return null;
      const reachRad = st.inst.state?.lanceMode ? 0.11 : st.inst.def.melee.radius;
      return { a: st.curW[0], b: st.curW[st.n - 1], radius: reachRad, speed: st.speed, inst: st.inst };
    },
    drawCalls: () => (I.slash?.active ? 1 : 0),
    H,
  };
}
