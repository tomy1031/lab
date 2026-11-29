// js/player/horse.js — BotW-style Horse Riding (騎乗システム):
// Mount any saddled horse across Yura Island (E on PC / grip or A beside horse in VR).
// Trot (W / walk steps), Gallop (Shift+W / jog steps, 11.8 m/s with hoofbeats, dust & tailwind gain),
// Jump over slopes/obstacles (Space / A), mid-air Paraglider vault from horseback, or Whistle (V) to call your horse!
import * as THREE from 'three';
import { DEG, clamp } from '../core/util.js';

const _out = { x: 0, z: 0 };
const _hw = new THREE.Vector3();
const _dust = new THREE.Vector3();

export function createHorse(ctx, P, body) {
  const input = ctx.input;
  let horse = null;
  let speed = 0;
  let vy = 0;
  let airborne = false;
  let hoofT = 0;
  let pcSteer = 0;
  let pcThrottle = 0; // -1 back, 0 idle, 1 trot, 2 gallop

  const allHorses = () => (ctx.world?.settlements?.animals || []).filter((a) => a.rideable);

  function nearHorse(maxR = 3.6) {
    if (horse) return horse;
    const p = P.pos;
    let best = null, bestD = maxR;
    for (const h of allHorses()) {
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (d < bestD) { bestD = d; best = h; }
    }
    return best;
  }

  function mount(target) {
    if (horse || !target || !target.rideable) return false;
    if (P.climbing) P.climbing_?.pcGrab?.(false);
    if (P.gliding) P.glide_?.setManualGlide?.(false);
    if (P.hookshotting) ctx.items?.hookshot?.cancel?.(false);
    ctx.world?.settlements?.loadAnimal?.(target);

    horse = target;
    horse.mounted = true;
    horse.callTarget = null;
    P.riding = true;
    P.grounded = true;
    speed = 0;
    vy = 0;
    airborne = false;
    hoofT = 0;

    // Align player gently to horse heading
    const yawRad = horse.yaw * DEG;
    if (!ctx.flags.xr) {
      P.turnYaw = yawRad;
      ctx.rig.rotation.y = -P.turnYaw;
      input.virtual.setLook(horse.yaw, 0);
    }
    syncRigToHorse();
    ctx.events.emit('horse:mount', { id: horse.def.id });
    ctx.events.emit('ui:toast', {
      text: '馬に乗った！',
      sub: 'W 速歩 · Shift+W 駆け足 · Space ジャンプ · E 降りる',
      kind: 'info', ms: 3400, tag: 'horse',
    });
    return true;
  }

  function dismount(vaultAir = false) {
    if (!horse) return false;
    const h = horse;
    h.mounted = false;
    h.homeX = h.x;
    h.homeZ = h.z;
    if (h.inst) h.inst.play('Idle');
    horse = null;
    P.riding = false;
    speed = 0;

    const rad = h.yaw * DEG;
    const lx = -Math.cos(rad) * 1.15;
    const lz = -Math.sin(rad) * 1.15;
    let gy = h.y;
    try { gy = ctx.world.heightAt(h.x + lx, h.z + lz); } catch { /* stub */ }
    if (vaultAir) {
      ctx.rig.position.y = Math.max(ctx.rig.position.y + 0.6, gy + 1.9);
      P.pos.y = ctx.rig.position.y;
      P.grounded = false;
      if (body && body.B) {
        body.B.vy = 4.6;
        body.B.fallStartY = P.pos.y;
        body.B.jumped = true;
      }
    } else {
      ctx.rig.position.x += lx;
      ctx.rig.position.z += lz;
      ctx.rig.position.y = gy;
      ctx.rig.updateMatrixWorld();
      P.pos.set(h.x + lx, gy, h.z + lz);
      P.grounded = true;
      if (body && body.B) { body.B.vy = 0; body.B.lastSafe.copy(P.pos); }
    }
    ctx.events.emit('horse:dismount', { id: h.def.id, vaultAir });
    return true;
  }

  function toggleMount() {
    if (horse) return dismount(false);
    const h = nearHorse(3.6);
    return h ? mount(h) : false;
  }

  function callHorse() {
    if (horse) return false;
    const list = allHorses();
    if (!list.length) return false;
    const p = P.pos;
    let best = null, bestD = Infinity;
    for (const h of list) {
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (d < bestD) { bestD = d; best = h; }
    }
    if (!best) return false;
    const yaw = input.head.yaw ?? P.yaw ?? 0;
    const tx = p.x + Math.sin(yaw) * 3.8;
    const tz = p.z - Math.cos(yaw) * 3.8;
    // If horse is very far (> 55 m), spawn it smoothly 26 m behind so it gallops right up!
    if (bestD > 55) {
      best.x = p.x - Math.sin(yaw) * 24;
      best.z = p.z + Math.cos(yaw) * 24;
      try { best.y = ctx.world.heightAt(best.x, best.z); } catch { /* stub */ }
      best.group.position.set(best.x, best.y, best.z);
    }
    ctx.world?.settlements?.loadAnimal?.(best);
    best.callTarget = { x: tx, z: tz };
    ctx.events.emit('horse:call', { id: best.def.id });
    ctx.events.emit('ui:toast', { text: '口笛を吹いた — 馬が駆け寄ってくる！', sub: 'HORSE CALLED', kind: 'info', ms: 2600, tag: 'horse' });
    return true;
  }

  function jump() {
    if (!horse) return false;
    if (airborne) {
      // Iconic BotW mid-air vault off horseback straight into Paraglider!
      dismount(true);
      P.glide_?.setManualGlide?.(true);
      return true;
    }
    vy = 5.4;
    airborne = true;
    P.grounded = false;
    ctx.events.emit('player:jump', { vy, horse: true });
    return true;
  }

  function syncRigToHorse() {
    if (!horse) return;
    const rad = horse.yaw * DEG;
    // Seat player naturally in the saddle so the horse's animated head, ears & mane are clearly visible ahead!
    const seatX = horse.x - Math.sin(rad) * 0.36;
    const seatZ = horse.z + Math.cos(rad) * 0.36;
    const seatY = horse.y + 0.88;
    ctx.rig.updateMatrixWorld();
    _hw.set(input.head.localPos.x, 0, input.head.localPos.z).applyQuaternion(ctx.rig.quaternion);
    ctx.rig.position.set(seatX - _hw.x, seatY, seatZ - _hw.z);
    ctx.rig.updateMatrixWorld();
    P.pos.set(seatX, seatY, seatZ);
  }

  function update(dt) {
    if (dt <= 0) return;
    // VR quick-mount: pressing A when standing right next to a horse and facing it
    if (ctx.flags.xr && !horse && P.enabled && !P.climbing && input.justPressed('x')) {
      const h = nearHorse(2.8);
      if (h) { mount(h); return; }
    }
    if (!horse) return;
    if (!P.enabled) return;

    // Steering: PC A/D keys or VR left stick X
    const stickX = input.axes?.leftX || 0;
    const steer = pcSteer !== 0 ? pcSteer : (Math.abs(stickX) > 0.15 ? stickX : 0);
    if (steer !== 0) {
      const turnRate = (Math.abs(speed) > 1.5 ? 78 : 95) * steer * dt;
      horse.yaw = (horse.yaw + turnRate + 360) % 360;
      if (!ctx.flags.xr) {
        const cur = input.virtual.getLook();
        input.virtual.setLook(cur.yawDeg + turnRate, cur.pitchDeg);
        P.turnYaw = (cur.yawDeg + turnRate) * DEG;
        ctx.rig.rotation.y = -P.turnYaw;
      } else {
        P.turn(turnRate);
      }
    } else if (!ctx.flags.xr && Math.abs(speed) > 0.5) {
      // Gently steer horse toward where PC player is looking while moving!
      const lookYaw = (input.virtual.getLook().yawDeg % 360 + 360) % 360;
      let diff = ((lookYaw - horse.yaw + 540) % 360) - 180;
      horse.yaw = (horse.yaw + clamp(diff, -95 * dt, 95 * dt) + 360) % 360;
    }

    // Throttle: PC W/Shift+W/S or VR cadence / left stick Y
    let wantSpeed = 0;
    const stickY = input.axes?.leftY || 0;
    if (pcThrottle !== 0) {
      wantSpeed = pcThrottle === 2 ? 11.8 : pcThrottle === 1 ? 6.8 : -2.6;
    } else if (P.cadence >= 130) {
      wantSpeed = 11.8;
    } else if (P.cadence >= 50) {
      wantSpeed = 6.8;
    } else if (Math.abs(stickY) > 0.2) {
      wantSpeed = stickY > 0.75 ? 11.2 : stickY > 0 ? 6.4 : -2.5;
    }

    const accel = Math.abs(wantSpeed) > Math.abs(speed) ? 14 : 18;
    speed += clamp(wantSpeed - speed, -accel * dt, accel * dt);

    const rad = horse.yaw * DEG;
    const fx = Math.sin(rad), fz = -Math.cos(rad);
    let nx = horse.x + fx * speed * dt;
    let nz = horse.z + fz * speed * dt;

    // World bounds, water, steep cliffs, and building colliders
    const w = ctx.world;
    let blocked = false;
    if (Math.abs(nx) > 760 || Math.abs(nz) > 760) blocked = true;
    try {
      if (!blocked && w.waterDepthAt && w.waterDepthAt(nx, nz) >= 0.85) blocked = true;
      if (!blocked && w.heightAt && !airborne) {
        const h0 = w.heightAt(horse.x, horse.z);
        const h1 = w.heightAt(nx, nz);
        const ang = Math.atan2(h1 - h0, Math.max(0.25, Math.abs(speed) * dt)) / DEG;
        if (ang > 38) blocked = true;
      }
      if (!blocked && w.resolveCircle && w.resolveCircle(nx, nz, 0.75, _out)) {
        nx = _out.x; nz = _out.z;
      }
    } catch { /* stub */ }
    if (blocked) { nx = horse.x; nz = horse.z; speed *= 0.25; }

    horse.x = nx;
    horse.z = nz;

    // Vertical height & jump arc
    let gy = horse.y;
    try { gy = w.heightAt ? w.heightAt(horse.x, horse.z) : 0; } catch { /* stub */ }
    if (airborne) {
      vy -= 14.5 * dt;
      horse.y += vy * dt;
      if (horse.y <= gy) {
        horse.y = gy; vy = 0; airborne = false; P.grounded = true;
        _dust.set(horse.x, horse.y + 0.1, horse.z);
        try { ctx.world?.fx?.emit?.('dust', _dust, { count: 8, speed: 3 }); } catch { /* stub */ }
      }
    } else {
      horse.y += (gy - horse.y) * Math.min(1, dt * 16);
      P.grounded = true;
    }

    // Update 3D horse mesh & rigged animation clip
    horse.group.position.set(horse.x, horse.y, horse.z);
    horse.group.rotation.y = -horse.yaw * DEG;
    if (horse.inst) {
      const aSp = Math.abs(speed);
      horse.inst.play(aSp > 8.2 || airborne ? 'Run' : aSp > 0.6 ? 'Walk' : 'Idle');
      horse.inst.update(dt * (aSp > 8.2 ? 1.35 : 1.0));
    }

    // Hoofbeats, dust & tailwind bonus while galloping!
    const absSp = Math.abs(speed);
    P.speed = absSp;
    P.vel.set(fx * speed, vy, fz * speed);
    P.yaw = rad;
    if (absSp > 1.0 && !airborne) {
      hoofT -= dt;
      const interval = absSp > 8.2 ? 0.24 : 0.42;
      if (hoofT <= 0) {
        hoofT = interval;
        ctx.events.emit('step', { foot: 'H', cadence: absSp > 8.2 ? 165 : 110, speed: absSp, strength: absSp > 8.2 ? 0.95 : 0.55, surface: 'dirt', source: 'horse' });
        if (absSp > 8.2) {
          ctx.game?.vitals?.addStamina?.(1.6);
          _dust.set(horse.x - fx * 0.8, horse.y + 0.1, horse.z - fz * 0.8);
          try { ctx.world?.fx?.emit?.('dust', _dust, { count: 4, speed: 2.2 }); } catch { /* stub */ }
        }
      }
    }

    // Sync player rig to saddle
    syncRigToHorse();
  }

  return {
    update,
    nearHorse,
    mount,
    dismount,
    toggleMount,
    callHorse,
    jump,
    setPcInput(throttle, steer) { pcThrottle = throttle; pcSteer = steer; },
    get riding() { return !!horse; },
    get horse() { return horse; },
    get speed() { return speed; },
  };
}
