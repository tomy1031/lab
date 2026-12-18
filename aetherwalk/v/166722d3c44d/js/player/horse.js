// js/player/horse.js — Immersive VR & PC Horse Riding (騎乗システム):
// - Easy mounting: walk within 4.8 m of a saddled horse (glowing ground ring) and press E (PC) or
//   X / A / grip near saddle (VR).
// - Intentional dismount only: HOLD E (PC, 0.65 s) or HOLD X / BOTH GRIPS (VR, 0.75 s) so you never
//   accidentally dismount mid-gallop!
// - Full horseback immersion: eye height seats naturally in the saddle (above the horse's animated head,
//   ears, mane & custom 3D leather reins), never clipping or hiding the horse mesh!
// - Mounted Sword automatically transforms into the Azure Wind Lance (handled in items/melee.js).
import * as THREE from 'three';
import { DEG, clamp } from '../core/util.js';
import { t } from '../core/i18n.js';

const _out = { x: 0, z: 0 };
const _hw = new THREE.Vector3();
const _dust = new THREE.Vector3();

const DISMOUNT_HOLD_VR = 0.75;
const DISMOUNT_HOLD_PC = 0.65;

export function createHorse(ctx, P, body) {
  const input = ctx.input;
  let horse = null;
  let speed = 0;
  let vy = 0;
  let airborne = false;
  let hoofT = 0;
  let pcSteer = 0;
  let pcThrottle = 0; // -1 back, 0 idle, 1 trot, 2 gallop
  let pcHoldE = false;
  let dismountT = 0;
  let dismountGoal = DISMOUNT_HOLD_VR;
  let ringPhase = 0;

  // ── Glowing mount halo ring shown beneath the nearest mountable horse ──
  const mountRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.42, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x5ceeff, transparent: true, opacity: 0.65,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    })
  );
  mountRing.name = 'horse-mount-ring';
  mountRing.visible = false;
  if (ctx.scene) ctx.scene.add(mountRing);

  // ── 3D Leather Reins + Pommel visual attached to the mounted horse for first-person VR immersion ──
  const reinsGroup = new THREE.Group();
  reinsGroup.name = 'horse-reins';
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0x4b2e1b });
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xd8b15a, emissive: 0x3b2a08 });
  // Saddle pommel right in front of the rider's waist
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.14, 8), leatherMat);
  pommel.position.set(0, 1.38, -0.18);
  pommel.rotation.x = 0.22;
  const pommelCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), goldMat);
  pommelCap.position.set(0, 1.45, -0.20);
  reinsGroup.add(pommel, pommelCap);
  // Left & right leather reins stretching from horse bit/neck back to rider's hands
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.15, 1.66, -1.02),
      new THREE.Vector3(s * 0.21, 1.46, -0.58),
      new THREE.Vector3(s * 0.18, 1.38, -0.18),
    ]);
    const rein = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.011, 5, false), leatherMat);
    rein.frustumCulled = false;
    reinsGroup.add(rein);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 5, 10), goldMat);
    ring.position.set(s * 0.15, 1.66, -1.02);
    ring.rotation.y = Math.PI / 2;
    reinsGroup.add(ring);
  }
  reinsGroup.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  reinsGroup.visible = false;
  if (ctx.scene) ctx.scene.add(reinsGroup);

  const allHorses = () => (ctx.world?.settlements?.animals || []).filter((a) => a.rideable);

  function nearHorse(maxR = 4.8) {
    if (horse) return horse;
    const p = P.pos;
    let best = null, bestD = maxR;
    for (const h of allHorses()) {
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (d < bestD) { bestD = d; best = h; }
    }
    return best;
  }

  function ensureHorseVisible(h) {
    if (!h) return;
    h.group.visible = true;
    h.group.traverse((o) => {
      if (o.isMesh) o.frustumCulled = false;
    });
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
    dismountT = 0;
    mountRing.visible = false;

    ensureHorseVisible(horse);

    // Align horse immediately to the rider's current forward view (PC & VR!)
    const riderYaw = ctx.flags.xr
      ? ((input.head.yaw ?? P.yaw ?? 0) / DEG)
      : (input.virtual.getLook().yawDeg || 0);
    horse.yaw = ((riderYaw % 360) + 360) % 360;
    horse.group.rotation.y = -horse.yaw * DEG;
    syncRigToHorse();
    input.haptic('left', 0.28, 35);
    input.haptic('right', 0.28, 35);
    ctx.events.emit('horse:mount', { id: horse.def.id });
    ctx.events.emit('ui:toast', {
      text: t(ctx, '馬に乗った！（剣は馬上ランスへ変形）', 'Mounted Horse! (Sword → Wind Lance)'),
      sub: t(ctx,
        ctx.flags.xr ? '足踏み/左スティック 走行 · A ジャンプ · X長押し/両グリップ長押し 下馬' : 'W 速歩 · Shift+W 疾走 · Space ジャンプ · E長押し 下馬',
        ctx.flags.xr ? 'Step/Stick Ride · A Jump · Hold X or Both Grips to Dismount' : 'W Trot · Shift+W Gallop · Space Jump · Hold E to Dismount'),
      kind: 'info', ms: 3800, tag: 'horse',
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
    dismountT = 0;
    reinsGroup.visible = false;

    const rad = h.yaw * DEG;
    const lx = -Math.cos(rad) * 1.25;
    const lz = -Math.sin(rad) * 1.25;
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
      ctx.rig.position.x = h.x + lx;
      ctx.rig.position.z = h.z + lz;
      ctx.rig.position.y = gy;
      ctx.rig.updateMatrixWorld();
      P.pos.set(h.x + lx, gy, h.z + lz);
      P.grounded = true;
      if (body && body.B) { body.B.vy = 0; body.B.lastSafe.copy(P.pos); }
    }
    input.haptic('left', 0.22, 25);
    input.haptic('right', 0.22, 25);
    ctx.events.emit('horse:dismount', { id: h.def.id, vaultAir });
    if (!vaultAir) {
      ctx.events.emit('ui:toast', {
        text: t(ctx, '馬から降りた', 'Dismounted Horse'),
        sub: t(ctx, '近くで乗る・Vで口笛呼び寄せ', 'Mount nearby · Press V to call'),
        kind: 'info', ms: 1800, tag: 'horse',
      });
    }
    return true;
  }

  /** Instant mount when on foot; while mounted, requires deliberate hold (see update) so brief presses never dismount! */
  function toggleMount() {
    if (horse) return false;
    const h = nearHorse(4.8);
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
    const tx = p.x + Math.sin(yaw) * 3.5;
    const tz = p.z - Math.cos(yaw) * 3.5;
    if (bestD > 55) {
      best.x = p.x - Math.sin(yaw) * 22;
      best.z = p.z + Math.cos(yaw) * 22;
      try { best.y = ctx.world.heightAt(best.x, best.z); } catch { /* stub */ }
      best.group.position.set(best.x, best.y, best.z);
    }
    ctx.world?.settlements?.loadAnimal?.(best);
    best.callTarget = { x: tx, z: tz };
    input.haptic('left', 0.24, 30);
    ctx.events.emit('horse:call', { id: best.def.id });
    ctx.events.emit('ui:toast', {
      text: t(ctx, '口笛を吹いた — 馬が駆け寄ってくる！', 'Whistled — Your horse is galloping over!'),
      sub: 'HORSE CALLED', kind: 'info', ms: 2600, tag: 'horse',
    });
    return true;
  }

  function jump() {
    if (!horse) return false;
    if (airborne) {
      // Mid-air vault off horseback straight into Paraglider!
      dismount(true);
      P.glide_?.setManualGlide?.(true);
      return true;
    }
    vy = 5.6;
    airborne = true;
    P.grounded = false;
    input.haptic('left', 0.30, 35);
    input.haptic('right', 0.30, 35);
    ctx.events.emit('player:jump', { vy, horse: true });
    return true;
  }

  function syncRigToHorse() {
    if (!horse) return;
    const rad = horse.yaw * DEG;
    // Place rider centered high in the saddle so turning in place pivots smoothly beneath you
    const seatBack = 0.18;
    const seatX = horse.x - Math.sin(rad) * seatBack;
    const seatZ = horse.z + Math.cos(rad) * seatBack;
    const eyeLocal = clamp(input.head.localPos.y || P.standHeight || 1.6, 0.85, 1.9);
    const desiredEyeY = horse.y + 2.58;
    const rigY = desiredEyeY - eyeLocal;
    ctx.rig.updateMatrixWorld();
    _hw.set(input.head.localPos.x, 0, input.head.localPos.z).applyQuaternion(ctx.rig.quaternion);
    ctx.rig.position.set(seatX - _hw.x, rigY, seatZ - _hw.z);
    ctx.rig.updateMatrixWorld();
    P.pos.set(seatX, horse.y + 1.55, seatZ);

    // Sync 3D reins & pommel cleanly onto the taller 1.30x steed
    reinsGroup.visible = true;
    reinsGroup.scale.set(1.12, 1.24, 1.16);
    reinsGroup.position.set(horse.x, horse.y, horse.z);
    reinsGroup.rotation.y = -horse.yaw * DEG;
    ensureHorseVisible(horse);
  }

  /** Called by grab.js when a VR hand grips empty air near a saddled horse -> instant easy mount! */
  function tryGripMount(hand) {
    if (horse || !P.enabled || P.climbing) return false;
    const h = nearHorse(4.4);
    if (!h) return false;
    return mount(h);
  }

  function update(dt) {
    if (dt <= 0) return;
    ringPhase += dt;

    // ── On foot: show glowing ring under nearest horse & allow easy VR mounting ──
    if (!horse) {
      reinsGroup.visible = false;
      dismountT = 0;
      const nh = P.enabled && !P.climbing ? nearHorse(4.8) : null;
      if (nh && nh.group.visible) {
        mountRing.visible = true;
        mountRing.position.set(nh.x, nh.y + 0.08, nh.z);
        const s = 1 + 0.05 * Math.sin(ringPhase * 4.5);
        mountRing.scale.set(s, s, 1);
        mountRing.material.opacity = 0.48 + 0.2 * Math.sin(ringPhase * 4.5);
      } else {
        mountRing.visible = false;
      }

      if (ctx.flags.xr && nh && P.enabled && !P.climbing && !ctx.ui?.menuOpen) {
        // Easy VR mount: X button OR A button (when not holding jump intent while moving fast) near horse
        if (input.justPressed('x') || (input.justPressed('a') && P.speed < 1.2)) {
          mount(nh);
          return;
        }
      }
      return;
    }

    if (!P.enabled) return;

    // ── Deliberate hold-to-dismount (prevents accidental dismounts!) ──
    const vrHold = ctx.flags.xr && (input.pressed('x') || (input.pressed('gripL') && input.pressed('gripR')));
    const holdActive = ctx.flags.xr ? vrHold : pcHoldE;
    dismountGoal = ctx.flags.xr ? DISMOUNT_HOLD_VR : DISMOUNT_HOLD_PC;
    if (holdActive) {
      dismountT += dt;
      if (Math.floor(dismountT * 6) !== Math.floor((dismountT - dt) * 6)) {
        input.haptic('left', 0.12, 12);
        input.haptic('right', 0.12, 12);
      }
      if (dismountT >= dismountGoal) {
        pcHoldE = false;
        dismount(false);
        return;
      }
    } else if (dismountT > 0) {
      dismountT = Math.max(0, dismountT - dt * 2.5);
    }

    // ── Steering & Always-Forward Facing (PC mouse/A-D & Meta Quest VR head/snap/smooth turn) ──
    const stickX = input.stick?.left?.x || 0;
    const steer = pcSteer !== 0 ? pcSteer : (Math.abs(stickX) > 0.18 ? stickX : 0);
    if (steer !== 0) {
      const turnRate = (Math.abs(speed) > 1.5 ? 82 : 102) * steer * dt;
      horse.yaw = (horse.yaw + turnRate + 360) % 360;
      if (!ctx.flags.xr) {
        const cur = input.virtual.getLook();
        input.virtual.setLook(cur.yawDeg + turnRate, cur.pitchDeg);
        P.turnYaw = (cur.yawDeg + turnRate) * DEG;
        ctx.rig.rotation.y = -P.turnYaw;
      } else {
        P.turn(turnRate);
      }
    } else {
      // Always lock horse facing smoothly to the player's exact forward direction (PC mouse & VR head/snap/smooth turn)
      const rawYaw = ctx.flags.xr
        ? ((input.head.yaw ?? P.yaw ?? 0) / DEG)
        : (input.virtual.getLook().yawDeg || 0);
      const targetYaw = ((rawYaw % 360) + 360) % 360;
      const diff = ((targetYaw - horse.yaw + 540) % 360) - 180;
      const alpha = 1 - Math.exp(-dt * 20);
      horse.yaw = (horse.yaw + diff * alpha + 360) % 360;
    }

    // ── Throttle: PC W/Shift+W/S or VR stepping cadence / left stick Y ──
    let wantSpeed = 0;
    const stickY = input.stick?.left?.y || 0;
    if (pcThrottle !== 0) {
      wantSpeed = pcThrottle === 2 ? 12.2 : pcThrottle === 1 ? 6.8 : -2.6;
    } else if (P.cadence >= 130) {
      wantSpeed = 12.2;
    } else if (P.cadence >= 50) {
      wantSpeed = 6.8;
    } else if (Math.abs(stickY) > 0.2) {
      wantSpeed = stickY > 0.72 ? 11.6 : stickY > 0 ? 6.6 : -2.5;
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
        input.haptic('left', 0.34, 40);
        input.haptic('right', 0.34, 40);
        _dust.set(horse.x, horse.y + 0.1, horse.z);
        try { ctx.world?.fx?.emit?.('dust', _dust, { count: 8, speed: 3 }); } catch { /* stub */ }
      }
    } else {
      horse.y += (gy - horse.y) * Math.min(1, dt * 16);
      P.grounded = true;
    }

    // Update 3D horse mesh & rigged animation clip (kept visible & unculled!)
    horse.group.position.set(horse.x, horse.y, horse.z);
    horse.group.rotation.y = -horse.yaw * DEG;
    ensureHorseVisible(horse);
    if (horse.inst) {
      const aSp = Math.abs(speed);
      horse.inst.play(aSp > 8.2 || airborne ? 'Run' : aSp > 0.6 ? 'Walk' : 'Idle');
      horse.inst.update(dt * (aSp > 8.2 ? 1.35 : 1.0));
    }

    // Hoofbeats, subtle haptic hoof pulse, dust & tailwind bonus while galloping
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
        // Subtle tactile hoofbeat rhythm (never overpowering)
        const hAmt = absSp > 8.2 ? 0.11 : 0.06;
        input.haptic('left', hAmt, 14);
        input.haptic('right', hAmt, 14);
        if (absSp > 8.2) {
          ctx.game?.vitals?.addStamina?.(1.6);
          _dust.set(horse.x - fx * 0.8, horse.y + 0.1, horse.z - fz * 0.8);
          try { ctx.world?.fx?.emit?.('dust', _dust, { count: 4, speed: 2.2 }); } catch { /* stub */ }
        }
      }
    }

    // Sync player rig & 3D reins to saddle
    syncRigToHorse();
  }

  return {
    update,
    nearHorse,
    mount,
    dismount,
    toggleMount,
    tryGripMount,
    callHorse,
    jump,
    setPcInput(throttle, steer) { pcThrottle = throttle; pcSteer = steer; },
    setPcDismountHold(down) { pcHoldE = !!down; },
    get dismountProgress() { return dismountGoal > 0 ? clamp(dismountT / dismountGoal, 0, 1) : 0; },
    get riding() { return !!horse; },
    get horse() { return horse; },
    get speed() { return speed; },
  };
}
