// js/player/index.js — createPlayer(ctx) (§10.8), OPUS-A.
// Per frame: steps → glide (arms) → locomotion (speed, heading, turning) → body (world collision, ground,
// falling) → derived state → comfort → holsters → grab → hands.
import * as THREE from 'three';
import { DEFAULT_STAND_HEIGHT } from '../core/config.js';
import { clamp, ema, wrapPi, DEG, yawOfQuat } from '../core/util.js';
import { createSteps } from './steps.js';
import { createLocomotion } from './locomotion.js';
import { createBody } from './body.js';
import { createGlide } from './glide.js';
import { createClimb } from './climb.js';
import { createHorse } from './horse.js';
import { createGestures } from './gestures.js';
import { createComfort } from './comfort.js';
import { createHolsters } from './holsters.js';
import { createGrab } from './grab.js';
import { createHands } from './hands.js';
import { createDesktop } from './desktop.js';

const _hw = new THREE.Vector3(), _q = new THREE.Quaternion();

export async function createPlayer(ctx) {
  const input = ctx.input;
  const P = {
    rig: ctx.rig,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    wantVel: new THREE.Vector3(),
    yaw: 0, turnYaw: 0,
    speed: 0, cadence: 0, steps: 0, stickSpeed: 0,
    gait: 'idle',
    moving: false, grounded: true, gliding: false, glideTired: false, glideBlend: 0, ducking: false, armsSpread: false,
    airborne: false, jumping: false, climbing: false, climb: null, noJump: false, mantling: false, climbSpeed: 0,
    riding: false, hookshotting: false,
    lean: 0,
    headHeight: DEFAULT_STAND_HEIGHT, standHeight: DEFAULT_STAND_HEIGHT, armSpan: DEFAULT_STAND_HEIGHT, armSpanSeen: 0,
    center: new THREE.Vector3(),               // play-space centre (rig-local, floor)
    enabled: true,
    abilities: { glide: true },
    bodyYawLocal: 0,
    body: { headPos: new THREE.Vector3(), chestPos: new THREE.Vector3(), radius: 0.25, hitTest: null },
    holsters: null,
  };
  const steps = createSteps(ctx, P);
  const loco = createLocomotion(ctx, P, steps);
  const body = createBody(ctx, P);
  const climb = createClimb(ctx, P, body);
  const horse = createHorse(ctx, P, body);
  const glide = createGlide(ctx, P);
  const comfort = createComfort(ctx, P);
  const holsters = createHolsters(ctx, P);
  const grab = createGrab(ctx, P, holsters, climb);
  const hands = createHands(ctx, P);
  const desktop = createDesktop(ctx, P, holsters);
  const gestures = createGestures(ctx, P);

  P.body.hitTest = body.hitTest;
  P.holsters = { slotPos: holsters.slotPos, handIn: holsters.handIn, slotLocal: holsters.slotLocal, contentOf: holsters.contentOf };
  P.steps_ = steps;                     // internals for debugging
  P.loco = loco; P.bodySim = body; P.grab = grab; P.desktop = desktop; P.comfort = comfort; P.hands = hands; P.climbing_ = climb; P.glide_ = glide; P.horse_ = horse;

  P.turn = (deg) => loco.turn((deg || 0) * DEG);
  P.recenter = () => {
    P.center.set(input.head.localPos.x, 0, input.head.localPos.z);
    if (!ctx.flags.xr) input.virtual.state.center.set(0, 0, 0);
    ctx.events.emit('player:recenter', {});
  };

  P.teleport = (x, z, yawDeg = 0, y) => {
    if (horse.riding) horse.dismount(false);
    if (P.hookshotting) ctx.items?.hookshot?.cancel?.(false);
    const rig = ctx.rig;
    const w = ctx.world;
    const yaw = (Number(yawDeg) || 0) * DEG;
    let gy = y;
    if (!Number.isFinite(gy)) { try { gy = w.heightAt(x, z); } catch { gy = 0; } }
    if (!ctx.flags.xr) {
      // desktop: the body faces the new yaw and the virtual head looks straight along it
      P.turnYaw = yaw;
      input.virtual.setLook(yawDeg, input.virtual.getLook().pitchDeg);
    } else {
      P.turnYaw = wrapPi(yaw - yawOfQuat(input.head.localQuat));
    }
    rig.rotation.y = -P.turnYaw;
    rig.position.set(0, gy, 0);
    rig.updateMatrixWorld();
    _hw.set(input.head.localPos.x, 0, input.head.localPos.z).applyQuaternion(rig.quaternion);
    rig.position.set(x - _hw.x, gy, z - _hw.z);
    rig.updateMatrixWorld();
    P.pos.set(x, gy, z);
    P.vel.set(0, 0, 0); P.speed = 0;
    P.grounded = true;
    body.B.vy = 0; body.B.imp.set(0, 0, 0); body.B.lastSafe.set(x, gy, z);
    loco.L.dirYaw = yaw; loco.L.dirInit = true;
    P.yaw = yaw;
    // refresh the head's world pose right away (callers often read state() immediately)
    input.head.pos.copy(input.head.localPos).applyMatrix4(rig.matrixWorld);
    P.body.headPos.copy(input.head.pos);
    ctx.events.emit('player:teleport', { x, z, yaw: Number(yawDeg) || 0 });
  };
  P.addImpulse = (vx, vz) => body.addImpulse(vx, vz);
  /** jump now → true; false when it can't (in the air it is remembered for 0.1 s, so it fires on landing) */
  P.jump = () => (horse.riding ? horse.jump() : body.jump());
  P.setEnabled = (b) => { P.enabled = !!b; };
  P.simulateSteps = (spm, seconds) => steps.simulate(spm, seconds);

  let regionT = 0, lastRegion = null, prevDuck = false;
  P.update = (dt) => {
    // integrate real time (sub-stepped) so speed follows real cadence even at a low frame rate
    const edt = dt > 0 ? Math.max(dt, ctx.clock.real || dt) : 0;
    // A (right controller) / Space: jump on horse/ground; while airborne toggle the Azure Paraglider (BotW-style!)
    if (edt > 0 && P.enabled && !P.climbing && !P.hookshotting && input.justPressed('a')) {
      if (horse.riding) horse.jump();
      else if (body.canJump()) body.jump();
      else if (!P.grounded) glide.toggleMidair();
      else body.jump();
    }
    steps.update(edt);
    glide.update(edt);
    loco.update(edt);
    climb.update(edt);                                  // a gripped wall moves the rig (before the body)
    horse.update(edt);                                  // mounted horse moves the rig & horse together
    if (edt <= 0) body.update(0);
    else { const n = Math.ceil(edt / 0.05 - 1e-6); for (let i = 0; i < n; i++) body.update(edt / n); }
    dt = edt;

    // derived
    const head = input.head;
    P.headHeight = head.localPos.y;
    const learnt = steps.S.init ? steps.S.stand + 0.1 : DEFAULT_STAND_HEIGHT;
    P.standHeight = ctx.flags.xr ? clamp(learnt, 1.0, 2.1) : input.virtual.state.standHeight;
    P.armSpan = clamp(Math.max(P.standHeight, P.armSpanSeen * 0.98), 1.2, 2.3);
    const duckK = ctx.settings.get('duckDepth') === 'shallow' ? 0.86 : 0.78;
    P.ducking = P.headHeight < P.standHeight * duckK;
    if (P.ducking !== prevDuck) { prevDuck = P.ducking; ctx.events.emit('player:duck', { down: P.ducking }); }
    P.body.headPos.copy(head.pos);
    P.body.headPos.y += body.B.viewDrop;               // (jumpView 'soft' only lowers what the eyes see)
    P.airborne = !P.grounded && !P.climbing;
    P.jumping = body.B.jumped && !P.grounded;
    // chest: 0.3 m under the eyes, a little behind (scaled when ducking)
    _q.setFromAxisAngle(_hw.set(0, 1, 0), -(P.bodyYawLocal + P.turnYaw));
    P.body.chestPos.set(0, -0.32 * (P.headHeight / Math.max(1, P.standHeight)), 0.06).applyQuaternion(_q).add(head.pos);
    const yawB = P.bodyYawLocal;
    const off = (head.localPos.x - P.center.x) * Math.cos(yawB) + (head.localPos.z - P.center.z) * Math.sin(yawB);
    P.lean = clamp(off / 0.35, -1, 1);

    comfort.update(dt);
    holsters.update(dt);
    grab.update(dt);
    hands.update(dt);
    gestures.update(dt);

    // region changes (checked 4× a second)
    regionT -= dt;
    if (regionT <= 0) {
      regionT = 0.25;
      let r = null;
      try { r = ctx.world.regionAt(P.pos.x, P.pos.z); } catch { r = null; }
      if (r && r !== lastRegion) {
        const from = lastRegion;
        lastRegion = r;
        if (from !== null) ctx.events.emit('region:enter', { region: r, from });
      }
    }
  };

  P.start = () => {
    // the first region of the session is announced once everyone listens
    try { lastRegion = ctx.world.regionAt(P.pos.x, P.pos.z); } catch { lastRegion = 'meadow'; }
  };
  // B button (VR) pauses / resumes (§3.1); runs after input even while paused.
  // Pausing needs B held for PAUSE_HOLD s: a thumb resting on B while gripping a sword must not freeze the game
  // (playtest: 「剣を取ったらうごけなくなりました」). Resuming is a single press.
  const PAUSE_HOLD = 0.9;
  let bHeld = 0, bLatched = false;
  ctx.loop?.addHook?.('pause-button', (dt) => {
    if (!ctx.flags.xr) { bHeld = 0; bLatched = false; return; }
    if (ctx.paused && ctx.pauseReason === 'user') {
      if (input.justPressed('b') && !bLatched) ctx.setPaused(false, 'user');
      if (!input.pressed('b')) bLatched = false;
      bHeld = 0;
      return;
    }
    // 場面の B は「とばす」。押したまま場面が終わっても、止まった画面にならないようにする
    if (ctx.game?.cine?.active) { bHeld = 0; bLatched = input.pressed('b'); return; }
    if (input.pressed('b') && !bLatched) {
      bHeld += dt;
      if (bHeld >= PAUSE_HOLD) { bLatched = true; bHeld = 0; ctx.setPaused(true, 'user'); }
    } else {
      bHeld = 0;
      if (!input.pressed('b')) bLatched = false;
    }
  });
  // xr start: learn the real standing height again and recentre on the headset
  ctx.events.on('xr:start', () => { steps.reset(); P.center.set(0, 0, 0); P.turnYaw = -ctx.rig.rotation.y; });
  ctx.events.on('settings:change', ({ key, value }) => { if (key === 'seated' && value && !ctx.settings.get('armOnlyWalk')) ctx.settings.set('armOnlyWalk', true); });
  return P;
}
