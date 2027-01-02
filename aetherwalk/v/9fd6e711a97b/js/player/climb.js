// js/player/climb.js — grab and climb (DESIGN_V2 §2.2–2.6), OPUS-A.
// Surfaces come from world.climb (world package W2: { list, byId, grabAt(handPos, out), near }) when the world has
// it, plus temporary ones made with AW.debug.addClimb({ x, z, yaw, width, y0, y1, kind }). A hand that grips within
// 0.25 m of a surface is LOCKED where it is; while locked, the rig moves opposite to that hand's motion (1:1), so
// pulling the arm down lifts the body. With two hands locked the one gripped last leads; climbing is hand over hand.
// The head is kept ≥ 0.25 m off the face. Over the top (head above the top edge − 0.3 m and a hand lets go, or
// pulled 0.2 m above it) the body is carried to the top exit in 0.25 s. Both hands open → fall (no damage), unless
// ground is within 0.6 m. Tailwind (§2.3): with ≥ 1, gripping costs 3/s and every pull of ≥ 0.25 m gives +2; at 0 a
// grip holds only 1.5 s and slides down at 0.8 m/s (climb:slip) — quick regrips still get you up. climbAssist (or
// seated) rises 0.8 m/s while gripping. A (Space) on the wall jumps away from it. PC: E at a wall grips with both
// hands, W climbs, S climbs down, E lets go.
import * as THREE from 'three';
import { ema } from '../core/util.js';
import { getSprites } from '../core/gems.js';
const HANDS = ['left', 'right'];
const DEG = Math.PI / 180;

const _hw = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
const GLOW = new THREE.Color(0x7fe9ff).multiplyScalar(0.7);

/** a temporary surface (same shape as world.climb's): face plane through (x, z) facing out along yaw */
function makeSurface(o, id) {
  const yaw = (o.yaw || 0) * DEG;
  const s = {
    id, kind: o.kind || 'vine', x: +o.x, z: +o.z, yaw: o.yaw || 0, width: o.width || 4, y0: +o.y0, y1: +o.y1,
    pegs: [], ledges: (o.ledges || []).map((v) => ({ v, depth: 0.9 })),
    n: { x: Math.sin(yaw), z: -Math.cos(yaw) }, r: { x: -Math.cos(yaw), z: -Math.sin(yaw) },
    temp: true,
  };
  s.topExit = { x: s.x - s.n.x * 1.6, y: s.y1, z: s.z - s.n.z * 1.6 };
  return s;
}

export function createClimb(ctx, P, body) {
  const input = ctx.input;
  const sprites = getSprites(ctx);
  const temp = [];                                  // AW.debug.addClimb surfaces
  const tempById = {};
  const hold = {
    left: { on: false, at: new THREE.Vector3(), t: 0, s: null, since: 0, pullFrom: 0, glowAt: new THREE.Vector3() },
    right: { on: false, at: new THREE.Vector3(), t: 0, s: null, since: 0, pullFrom: 0, glowAt: new THREE.Vector3() },
  };
  let seq = 0, lead = null, surf = null, mantle = null, pcGrip = false;
  const C = { surfaceId: null, hands: { left: false, right: false } };
  const grabOut = { id: null, point: new THREE.Vector3(), normal: new THREE.Vector3(), u: 0, v: 0, surface: null };

  const worldClimb = () => { const c = ctx.world?.climb; return c && typeof c.grabAt === 'function' ? c : null; };
  function byId(id) { return tempById[id] || worldClimb()?.byId?.[id] || null; }
  function local(s, p, o) {
    const dx = p.x - s.x, dz = p.z - s.z;
    o.x = dx * s.r.x + dz * s.r.z;              // u (across)
    o.y = p.y - s.y0;                           // v (up)
    o.z = dx * s.n.x + dz * s.n.z;              // d (out of the face)
    return o;
  }
  const _tn = new THREE.Vector3();
  /** Probe whether a steep natural cliff face is within reach of point p (BotW-style free climbing!) */
  function probeTerrainCliff(p, searchDir = null) {
    const w = ctx.world;
    if (!w || typeof w.heightAt !== 'function' || typeof w.normalAt !== 'function') return null;
    try {
      const dirs = [];
      if (searchDir) {
        const fx = searchDir.x, fz = searchDir.z, fl = Math.hypot(fx, fz);
        if (fl > 1e-4) dirs.push([fx / fl, fz / fl]);
      }
      // Also probe radial directions around hand (for VR hands reaching into rock face)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        dirs.push([Math.sin(a), -Math.cos(a)]);
      }
      let best = null, bestScore = 1e9;
      for (const [dx, dz] of dirs) {
        for (const dist of [0.35, 0.75, 1.2]) {
          const sx = p.x + dx * dist, sz = p.z + dz * dist;
          if (Math.abs(sx) > 775 || Math.abs(sz) > 775) continue;
          if (w.waterDepthAt && w.waterDepthAt(sx, sz) >= 0.8) continue;
          const hy = w.heightAt(sx, sz);
          if (!Number.isFinite(hy)) continue;
          w.normalAt(sx, sz, _tn);
          const slopeDeg = Math.acos(Math.max(-1, Math.min(1, _tn.y))) / DEG;
          // Either steep slope (>= 28°) or sudden cliff rise right in front of the player
          const hHere = w.heightAt(p.x, p.z);
          const rise = hy - Math.min(p.y, hHere);
          if (slopeDeg < 28 && rise < 0.75) continue;
          if (Math.abs(hy - p.y) > 2.8 && rise < 0.75) continue;
          const nx = _tn.x, nz = _tn.z, nl = Math.hypot(nx, nz) || 1;
          const score = dist + Math.abs(hy - p.y) * 0.2;
          if (score < bestScore) {
            bestScore = score;
            const outNx = nx / nl, outNz = nz / nl;
            // Find top of this cliff by marching slightly uphill
            let topX = sx, topZ = sz, topY = hy;
            for (let k = 1; k <= 12; k++) {
              const tx = sx - outNx * k * 1.1, tz = sz - outNz * k * 1.1;
              const ty = w.heightAt(tx, tz);
              w.normalAt(tx, tz, _tn);
              const ts = Math.acos(Math.max(-1, Math.min(1, _tn.y))) / DEG;
              topX = tx; topZ = tz; topY = Math.max(topY, ty);
              if (ts < 25) break;
            }
            best = {
              id: 'cliff_free', kind: 'cliff', freeCliff: true,
              x: sx, z: sz, y0: Math.min(hHere, p.y - 2), y1: Math.max(topY, p.y + 1.5),
              width: 999,
              n: { x: outNx, z: outNz },
              r: { x: -outNz, z: outNx },
              topExit: { x: topX, y: topY, z: topZ },
              point: new THREE.Vector3(sx, Math.max(p.y, Math.min(topY, hy)), sz),
            };
          }
        }
      }
      return best;
    } catch { return null; }
  }

  const _nearCol = [];
  /** Probe whether a climbable tree trunk is within reach of hand point p (BotW-style tree climbing!) */
  function probeTreeTrunk(p) {
    const w = ctx.world;
    if (!w || typeof w.collidersNear !== 'function') return null;
    try {
      const list = w.collidersNear(p.x, p.z, 0.95, _nearCol);
      let best = null, bestD = Infinity;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (!c || c.kind !== 'tree' || c.y1 - c.y0 < 2.2) continue;
        if (p.y < c.y0 - 0.3 || p.y > c.y1 + 0.5) continue;
        const dx = p.x - c.x, dz = p.z - c.z;
        const dist = Math.hypot(dx, dz);
        const surfDist = Math.abs(dist - c.r);
        if (surfDist > 0.75) continue;
        if (surfDist < bestD) {
          bestD = surfDist;
          const nx = dist > 1e-4 ? dx / dist : 0;
          const nz = dist > 1e-4 ? dz / dist : 1;
          best = {
            id: 'tree_climb', kind: 'tree', freeTree: true,
            cx: c.x, cz: c.z, radius: c.r,
            x: c.x + nx * c.r, z: c.z + nz * c.r,
            y0: c.y0, y1: c.y1,
            width: 999,
            n: { x: nx, z: nz },
            r: { x: -nz, z: nx },
            topExit: { x: c.x + nx * (c.r * 0.4), y: c.y1 + 0.15, z: c.z + nz * (c.r * 0.4) },
            point: new THREE.Vector3(c.x + nx * c.r, Math.max(c.y0 + 0.2, Math.min(c.y1, p.y)), c.z + nz * c.r),
          };
        }
      }
      return best;
    } catch { return null; }
  }

  /** can a hand at p grip something? → fills grabOut, true */
  function grabAt(p, allowFreeCliff = true, dirHint = null) {
    const w = worldClimb();
    if (w && w.grabAt(p, grabOut)) { grabOut.surface = grabOut.surface || w.byId?.[grabOut.id] || null; return !!grabOut.surface; }
    let best = null, bd = 1e9;
    for (const s of temp) {
      local(s, p, _d);
      const H = s.y1 - s.y0;
      if (_d.z > 0.37 || _d.z < -0.15 || Math.abs(_d.x) > s.width / 2 || _d.y < -0.3 || _d.y > H + 0.1) continue;
      const dd = Math.abs(_d.z - 0.12);
      if (dd < bd) { bd = dd; best = s; }
    }
    if (best) {
      local(best, p, _d);
      grabOut.id = best.id; grabOut.surface = best; grabOut.u = _d.x; grabOut.v = Math.max(0, Math.min(best.y1 - best.y0, _d.y));
      grabOut.point.set(best.x + best.r.x * _d.x + best.n.x * 0.12, best.y0 + grabOut.v, best.z + best.r.z * _d.x + best.n.z * 0.12);
      grabOut.normal.set(best.n.x, 0, best.n.z);
      return true;
    }
    // Any tree trunk in the world is climbable!
    const tree = probeTreeTrunk(p);
    if (tree) {
      grabOut.id = tree.id; grabOut.surface = tree; grabOut.u = 0; grabOut.v = p.y - tree.y0;
      grabOut.point.copy(tree.point);
      grabOut.normal.set(tree.n.x, 0, tree.n.z);
      return true;
    }
    if (allowFreeCliff) {
      const cliff = probeTerrainCliff(p, dirHint);
      if (cliff) {
        grabOut.id = cliff.id; grabOut.surface = cliff; grabOut.u = 0; grabOut.v = p.y - cliff.y0;
        grabOut.point.copy(cliff.point);
        grabOut.normal.set(cliff.n.x, 0, cliff.n.z);
        return true;
      }
    }
    return false;
  }

  function handWorld(hand, out) { return out.copy(input.hands[hand].localPos).applyMatrix4(ctx.rig.matrixWorld); }
  const stamina = () => { const v = ctx.game?.vitals; return v && !ctx.game.isStub && Number.isFinite(v.stamina) ? v : null; };

  function setClimbing(on, s) {
    if (P.climbing === on) return;
    P.climbing = on;
    P.climb = on ? C : null;
    C.surfaceId = on && s ? s.id : null;
    if (on) {
      P.grounded = false;
      body.B.jumped = false; body.B.vy = 0;
    } else {
      // let go: fall from here (body.js takes over), or stand if the ground is right below
      body.B.vy = 0; body.B.fallStartY = P.pos.y; body.B.coyoteT = 9;
      let g = -1e9;
      try { g = ctx.world.groundAt(P.pos.x, P.pos.z, P.pos.y); } catch { /* stub */ }
      P.grounded = P.pos.y - g < 0.6 && P.pos.y >= g - 0.05;
    }
    ctx.events.emit('player:climb', { on, surfaceId: s ? s.id : null });
  }

  /** a hand closes: grip the wall if it can (called by grab.js before items) → true if it gripped */
  function tryGrip(hand) {
    if (!P.enabled || mantle || ctx.items?.held?.[hand]) return false;
    const p = handWorld(hand, _p);
    const lookDir = _d.set(0, 0, -1).applyQuaternion(input.head.quat).setY(0);
    if (!grabAt(p, true, lookDir)) return false;
    const s = grabOut.surface;
    if (surf && s !== surf && !s.freeCliff && !s.freeTree && P.climbing) return false;
    const h = hold[hand];
    h.on = true; h.s = s; h.t = ctx.clock.time; h.since = 0; h.seq = ++seq;
    h.at.copy(p);                                                // locked where the hand is (no snap: 1:1)
    h.glowAt.copy(grabOut.point);
    h.pullFrom = ctx.rig.position.y;
    lead = hand; surf = s;
    C.hands[hand] = true;
    input.haptic(hand, 0.26, 22);
    ctx.events.emit('climb:grab', { hand, surfaceId: s.id, point: grabOut.point });
    setClimbing(true, s);
    return true;
  }
  /** a hand opens: true if it was holding the wall */
  function release(hand, why = 'open') {
    const h = hold[hand];
    if (!h.on) return false;
    h.on = false; C.hands[hand] = false;
    const other = hand === 'left' ? 'right' : 'left';
    lead = hold[other].on ? other : null;
    if (!lead) {
      // over the top edge → mantle; otherwise fall
      if (surf && headY() > surf.y1 - 0.3 && why !== 'slip') { startMantle(); return true; }
      const s = surf;
      surf = null;
      setClimbing(false, s);
    }
    return true;
  }
  const headY = () => input.head.pos.y;

  function startMantle() {
    const s = surf;
    if (!s) return;
    for (const hd of HANDS) { hold[hd].on = false; C.hands[hd] = false; }
    lead = null;
    const ex = s.topExit;
    handWorld('left', _p);                   // (refresh)
    ctx.rig.updateMatrixWorld();
    // feet (under the head) go to the exit: move the rig by (exit − feet)
    const hx = input.head.pos.x, hz = input.head.pos.z;
    mantle = { t: 0, from: ctx.rig.position.clone(), to: ctx.rig.position.clone().add(_d.set(ex.x - hx, ex.y - P.pos.y, ex.z - hz)), s };
    P.mantling = true;
  }
  function finishMantle() {
    const s = mantle.s;
    ctx.rig.position.copy(mantle.to);
    ctx.rig.updateMatrixWorld();
    mantle = null; P.mantling = false;
    surf = null;
    P.pos.y = ctx.rig.position.y;
    P.climbing = false; P.climb = null; C.surfaceId = null;
    P.grounded = true; body.B.vy = 0; body.B.landT = 0; body.B.lastSafe.set(P.pos.x, P.pos.y, P.pos.z);
    ctx.events.emit('climb:top', { surfaceId: s.id });
    ctx.events.emit('player:climb', { on: false, surfaceId: s.id });
  }

  /** keep the head ≥ 0.25 m off the face (push the rig out along the normal) */
  function keepOff(s) {
    ctx.rig.updateMatrixWorld();
    const h = input.head.pos.copy(input.head.localPos).applyMatrix4(ctx.rig.matrixWorld);
    if (s.freeTree) {
      // Hug the cylindrical tree trunk cleanly so the player can climb around & up to the canopy
      const dx = h.x - s.cx, dz = h.z - s.cz;
      const dist = Math.hypot(dx, dz) || 1;
      const nx = dx / dist, nz = dz / dist;
      s.n.x = nx; s.n.z = nz;
      s.r.x = -nz; s.r.z = nx;
      const minD = s.radius + 0.34;
      if (dist < minD) {
        ctx.rig.position.x += nx * (minD - dist);
        ctx.rig.position.z += nz * (minD - dist);
      }
      return;
    }
    if (s.freeCliff) {
      // Dynamically hug the terrain slope while staying ≥ 0.35 m outside rock
      const w = ctx.world;
      if (w && w.heightAt && w.normalAt) {
        const gHere = w.heightAt(h.x, h.z);
        if (ctx.rig.position.y < gHere - 0.15) ctx.rig.position.y = gHere - 0.15;
        w.normalAt(h.x - s.n.x * 0.5, h.z - s.n.z * 0.5, _tn);
        const nl = Math.hypot(_tn.x, _tn.z);
        if (nl > 0.25) {
          s.n.x = _tn.x / nl; s.n.z = _tn.z / nl;
          s.r.x = -s.n.z; s.r.z = s.n.x;
        }
      }
      return;
    }
    const d = (h.x - s.x) * s.n.x + (h.z - s.z) * s.n.z;
    if (d < 0.25) { ctx.rig.position.x += s.n.x * (0.25 - d); ctx.rig.position.z += s.n.z * (0.25 - d); }
  }

  let lastRigY = 0, moveSpeed = 0, slipFrame = -1;
  let pcStrafe = 0;
  function setPcStrafe(v) { pcStrafe = v; }

  function update(dt) {
    if (dt <= 0) return;
    const rig = ctx.rig;
    // the mantle: 0.25 s up and over (vignette strong)
    if (mantle) {
      mantle.t += dt;
      const k = Math.min(1, mantle.t / 0.25), e = k * k * (3 - 2 * k);
      rig.position.lerpVectors(mantle.from, mantle.to, e);
      rig.updateMatrixWorld();
      if (k >= 1) finishMantle();
      moveSpeed = 3; P.climbSpeed = 3;
      return;
    }
    if (!P.climbing) { moveSpeed = 0; P.climbSpeed = 0; return; }
    const s = surf;
    // A / Space on the wall:
    // On a free cliff while facing the cliff: BotW Climbing Leap UP (+1.6m burst)!
    // Looking away from the wall (or on fixed surface): kick off the wall to jump/glide!
    if (input.justPressed('a') && P.enabled) {
      const hy = input.head.yaw;
      const fx = Math.sin(hy), fz = -Math.cos(hy);
      const facingWall = (fx * s.n.x + fz * s.n.z) < 0.15;
      if (s.freeCliff && facingWall) {
        const v = stamina();
        if (v) v.spendStamina(Math.min(v.stamina, 12));
        const boostY = 1.65;
        rig.position.y += boostY;
        rig.position.x -= s.n.x * 0.45;
        rig.position.z -= s.n.z * 0.45;
        for (const hd of HANDS) if (hold[hd].on) { hold[hd].at.y += boostY; hold[hd].at.x -= s.n.x * 0.45; hold[hd].at.z -= s.n.z * 0.45; hold[hd].glowAt.copy(hold[hd].at); }
        input.haptic('left', 0.45, 35); input.haptic('right', 0.45, 35);
        ctx.events.emit('player:jump', { vy: 3.5 });
      } else {
        for (const hd of HANDS) { hold[hd].on = false; C.hands[hd] = false; }
        lead = null; surf = null;
        setClimbing(false, s);
        let jx = fx, jz = fz;
        if (jx * s.n.x + jz * s.n.z < 0.2) { jx = s.n.x; jz = s.n.z; }     // never into the wall
        body.B.air.set(jx * 3.8, 0, jz * 3.8); body.B.vy = 3.2; body.B.jumped = true; P.grounded = false; body.B.landT = 0;
        ctx.events.emit('player:jump', { vy: 3.2 });
        return;
      }
    }
    const v = stamina();
    const empty = v && v.stamina <= 0;
    const assist = ctx.settings.get('climbAssist') || ctx.settings.get('seated') || (!ctx.flags.xr && pcGrip);
    for (const hd of HANDS) {
      const h = hold[hd];
      if (!h.on) continue;
      h.since += dt;
      // an empty tailwind: a grip holds 1.5 s, sliding down 0.8 m/s, then slips
      if (empty) {
        h.at.y -= 0.8 * dt;
        if (h.since > 1.5 && !pcGrip) {
          if (ctx.clock.frame !== slipFrame) { slipFrame = ctx.clock.frame; ctx.events.emit('climb:slip', {}); }
          input.haptic(hd, 0.3, 60); release(hd, 'slip');
          if (!P.climbing) return;
          continue;
        }
      }
      sprites.push(h.glowAt, 0.12, GLOW);
    }
    if (!P.climbing) return;
    if (v && !empty) v.spendStamina(Math.min(v.stamina, 2.4 * dt));
    // the body follows the leading hand (1:1): move the rig so that hand stays where it gripped
    if (lead) {
      const h = hold[lead];
      // assisted: the grip slides up the wall; PC: W / S up/down + A / D lateral traverse
      let rise = assist ? 0.8 : 0;
      let sideMove = 0;
      if (!ctx.flags.xr) {
        const V = input.virtual.state;
        rise = V.cadence > 0 ? (V.stick.left.y < -0.5 ? -2.2 : (s.freeCliff ? 2.6 : 1.4)) : 0;
        sideMove = pcStrafe * 2.0;
      } else {
        const st = input.sticks?.left;
        if (st && Math.abs(st.x) > 0.25) sideMove = st.x * 1.6;
        if (assist && st && Math.abs(st.y) > 0.25) rise = st.y * 1.4;
      }
      if (rise || sideMove) {
        for (const hd of HANDS) if (hold[hd].on) {
          hold[hd].at.y += rise * dt;
          hold[hd].glowAt.y += rise * dt;
          if (s.freeCliff && rise > 0) {
            // Follow natural slope inward as we rise
            const adv = rise * 0.42 * dt;
            hold[hd].at.x -= s.n.x * adv; hold[hd].at.z -= s.n.z * adv;
            hold[hd].glowAt.x -= s.n.x * adv; hold[hd].glowAt.z -= s.n.z * adv;
          }
          if (sideMove) {
            hold[hd].at.x += s.r.x * sideMove * dt; hold[hd].at.z += s.r.z * sideMove * dt;
            hold[hd].glowAt.x += s.r.x * sideMove * dt; hold[hd].glowAt.z += s.r.z * sideMove * dt;
          }
        }
      }
      handWorld(lead, _hw);
      rig.position.x += h.at.x - _hw.x;
      rig.position.y += h.at.y - _hw.y;
      rig.position.z += h.at.z - _hw.z;
      // never below the foot of the wall's ground
      let g = -1e9;
      try { g = ctx.world.groundAt(P.pos.x, P.pos.z, rig.position.y - 0.6); } catch { /* stub */ }
      if (rig.position.y < g) { const dy = g - rig.position.y; rig.position.y = g; for (const hd of HANDS) if (hold[hd].on) hold[hd].at.y += dy; }
    }
    keepOff(s);
    rig.updateMatrixWorld();
    // pulls: each rise of ≥ 0.25 m since the grip is one pull (+2 tailwind)
    for (const hd of HANDS) {
      const h = hold[hd];
      if (h.on && rig.position.y - h.pullFrom >= 0.25) { h.pullFrom = rig.position.y; if (v) v.addStamina(2); }
    }
    moveSpeed = Math.abs(rig.position.y - lastRigY) / dt;
    lastRigY = rig.position.y;
    P.climbSpeed = moveSpeed;

    // Free cliff auto-mantle: check if ground just ahead of our head has levelled out (< 26° slope)
    if (s.freeCliff && ctx.world?.heightAt && ctx.world?.normalAt) {
      const hx = input.head.pos.x - s.n.x * 1.1, hz = input.head.pos.z - s.n.z * 1.1;
      const topH = ctx.world.heightAt(hx, hz);
      ctx.world.normalAt(hx, hz, _tn);
      const slopeAhead = Math.acos(Math.max(-1, Math.min(1, _tn.y))) / DEG;
      if (slopeAhead < 26 && headY() > topH - 0.15) {
        s.topExit = { x: hx - s.n.x * 0.6, y: topH, z: hz - s.n.z * 0.6 };
        startMantle();
        return;
      }
    } else if (headY() > s.y1 + 0.2) {
      startMantle();
    }
  }

  // ── PC: E at a wall or any steep cliff grips with both hands (and E again lets go) ──
  function pcGrab() {
    if (P.climbing) { pcGrip = false; pcStrafe = 0; for (const hd of HANDS) release(hd); return true; }
    // a fixed climb wall OR natural steep cliff in front of the eyes
    const f = _d.set(0, 0, -1).applyQuaternion(input.head.quat).setY(0).normalize();
    for (let k = 0; k < 24; k++) {
      const step = 0.35 + (k % 4) * 0.25, up = [-0.1, 0.15, -0.35, 0.35, -0.6, 0.55][(k / 4) | 0];
      _p.copy(input.head.pos).addScaledVector(f, step); _p.y += up;
      if (!grabAt(_p, k >= 8, f)) continue;
      pcGrip = true;
      const s = grabOut.surface;
      for (const hd of HANDS) {
        const h = hold[hd];
        h.on = true; h.s = s; h.t = ctx.clock.time; h.since = 0; h.seq = ++seq;
        handWorld(hd, h.at);
        h.glowAt.copy(grabOut.point).addScaledVector(_hw.set(s.r.x, 0, s.r.z), hd === 'left' ? 0.25 : -0.25);
        h.pullFrom = ctx.rig.position.y;
        C.hands[hd] = true;
      }
      lead = 'right'; surf = s;
      ctx.events.emit('climb:grab', { hand: 'right', surfaceId: s.id, point: grabOut.point });
      setClimbing(true, s);
      return true;
    }
    return false;
  }

  // ── tests (AW.debug) ──
  function addTemp(o) {
    const id = o.id || 'climb_tmp_' + (temp.length + 1);
    const s = makeSurface(o, id);
    temp.push(s); tempById[id] = s;
    // a stand at the top exit, and a plain panel so it can be seen
    try { ctx.world.addPlatform?.({ x: s.topExit.x, z: s.topExit.z, r: 1.6, y: s.y1, surface: 'rock' }); } catch { /* stub */ }
    try {
      const H = s.y1 - s.y0;
      const g = new THREE.PlaneGeometry(s.width, H, 1, 1);
      const m = new THREE.Mesh(g, ctx.art.material({ color: 0x6f5a3c, side: THREE.DoubleSide }));
      m.position.set(s.x - s.n.x * 0.02, s.y0 + H / 2, s.z - s.n.z * 0.02);
      m.rotation.y = -s.yaw * DEG;
      m.name = 'climb-tmp';
      ctx.scene.add(m);
    } catch { /* no art */ }
    return id;
  }
  /** hang on surface id at height ratio (0..1) with both hands gripped */
  function debugClimb(id, ratio = 0) {
    const s = byId(id);
    if (!s) return false;
    for (const hd of HANDS) release(hd);
    mantle = null;
    const H = s.y1 - s.y0;
    const v = Math.max(0.2, Math.min(H, ratio * H));
    // stand the head 0.35 m off the face with the grip at hand height
    const hx = s.x + s.n.x * 0.35, hz = s.z + s.n.z * 0.35;
    const yawDeg = ((Math.atan2(-s.n.x, s.n.z) / DEG) + 360) % 360;   // facing the wall (−n)
    let g = -1e9;
    try { g = ctx.world.groundAt(hx, hz, s.y0 + v); } catch { /* stub */ }
    P.teleport(hx, hz, yawDeg, Math.max(g, s.y0 + v - P.standHeight + 0.15));   // (feet never below the ground)
    ctx.rig.updateMatrixWorld();
    input.head.pos.copy(input.head.localPos).applyMatrix4(ctx.rig.matrixWorld);
    for (const hd of HANDS) {
      const h = hold[hd];
      h.on = true; h.s = s; h.t = ctx.clock.time; h.since = 0; h.seq = ++seq;
      handWorld(hd, h.at);
      h.glowAt.copy(h.at);
      h.pullFrom = ctx.rig.position.y;
      C.hands[hd] = true;
    }
    lead = 'right'; surf = s;
    pcGrip = false;                     // (as if both real hands gripped: tailwind rules apply)
    setClimbing(true, s);
    return true;
  }
  /** one pull of dy (m): the leading hand pulled down dy, the other hand regrips above (tests) */
  function debugPull(dy = 0.4) {
    if (!P.climbing || !surf) return false;
    const s = surf;
    ctx.rig.position.y += dy;
    for (const hd of HANDS) if (hold[hd].on) { hold[hd].at.y += dy; hold[hd].glowAt.y += dy; }
    ctx.rig.updateMatrixWorld();
    const v = stamina();
    if (v && dy >= 0.25) v.addStamina(2);
    for (const hd of HANDS) hold[hd].pullFrom = ctx.rig.position.y;
    input.head.pos.copy(input.head.localPos).applyMatrix4(ctx.rig.matrixWorld);
    P.pos.y = ctx.rig.position.y;
    if (headY() > s.y1 + 0.2) startMantle();
    return true;
  }

  /** tests / shots: re-anchor the gripping hands where they are now (after moving virtual hands onto the wall) */
  function regrip() {
    if (!P.climbing) return false;
    for (const hd of HANDS) { const h = hold[hd]; if (h.on) { handWorld(hd, h.at); h.glowAt.copy(h.at); } }
    return true;
  }

  function nearCliff() {
    if (P.climbing) return true;
    const f = _d.set(0, 0, -1).applyQuaternion(input.head.quat).setY(0).normalize();
    _p.copy(input.head.pos).addScaledVector(f, 0.7);
    return grabAt(_p, true, f);
  }

  return {
    update, tryGrip, release, pcGrab, regrip, setPcStrafe, nearCliff,
    isHolding: (hand) => hold[hand].on,
    get moveSpeed() { return moveSpeed; },
    addTemp, debugClimb, debugPull, grabAt: (p, out) => { const ok = grabAt(p); if (ok && out) Object.assign(out, { id: grabOut.id, point: grabOut.point.clone(), normal: grabOut.normal.clone() }); return ok; },
    surfaces: () => [...(worldClimb()?.list || []), ...temp],
  };
}
