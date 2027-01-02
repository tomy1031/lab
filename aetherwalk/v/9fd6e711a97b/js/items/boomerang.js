// js/items/boomerang.js — Azure Boomerang (蒼風のブーメラン):
// Curves outward on a sweeping wind arc, spins rapidly with an azure wind aura, damages & stuns enemies,
// rings sleepbells / spins pinwheels, magnetically sweeps nearby collectibles, and returns right back to your hand!
import * as THREE from 'three';

const HANDS = ['left', 'right'];
const _o = new THREE.Vector3(), _dir = new THREE.Vector3(), _right = new THREE.Vector3();
const _pos = new THREE.Vector3(), _prev = new THREE.Vector3(), _to = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _hits = [];

export function createBoomerang(ctx, I) {
  const input = ctx.input;
  const active = { left: null, right: null };
  const lastSwingT = { left: -10, right: -10 };

  function makeFlyingVisual() {
    const g = new THREE.Group();
    g.name = 'fx:boomerang-flight';
    const body = I.models.makeModel('boomerang');
    body.position.set(0.03, 0, 0.22);
    g.add(body);
    // Luminous azure spin halo
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.34, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x5ceeff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, fog: false })
    );
    g.add(ring);
    ctx.scene.add(g);
    return g;
  }

  function aimDir(hand, out) {
    if (!ctx.flags.xr && ctx.camera) {
      ctx.camera.getWorldDirection(out);
      return out.normalize();
    }
    const inst = I.held[hand];
    if (inst) return out.set(0, 0, -1).applyQuaternion(inst.quat).normalize();
    return out.set(0, 0, -1).applyQuaternion(input.hands[hand].quat).normalize();
  }

  function throwBoomerang(hand = 'right') {
    const inst = I.held[hand];
    if (!inst || inst.id !== 'boomerang' || active[hand]) return false;
    const B = inst.def.boomerang || { range: 19, speed: 24, damage: 7, stun: 2.2, pickupR: 2.6 };
    const start = (!ctx.flags.xr && ctx.camera)
      ? input.head.pos.clone().addScaledVector(aimDir(hand, _dir), 0.75)
      : inst.pos.clone();
    const dir = aimDir(hand, new THREE.Vector3());
    const side = new THREE.Vector3().crossVectors(dir, _up).normalize();
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);
    const curveSign = hand === 'left' ? -1 : 1;

    const visual = makeFlyingVisual();
    visual.position.copy(start);
    inst.object3D.visible = false;

    const flight = {
      hand, inst, visual, B,
      start: start.clone(),
      pos: start.clone(),
      dir, side, curveSign,
      t: 0,
      phase: 'out',        // 'out' | 'hover' | 'return'
      outDur: B.range / B.speed,
      hoverDur: 0.16,
      hitIds: new Set(),
      carried: [],
      fxT: 0,
      zone: null,
    };
    active[hand] = flight;
    ctx.events.emit('item:use', { itemId: 'boomerang', action: 'boomerang', hand, pos: start.clone() });
    ctx.events.emit('swing', { hand, speed: 7, itemId: 'boomerang' });
    I.fx('gust', start, { count: 10, dir, speed: 5, spread: 0.35 });
    input.haptic(hand, 0.45, 55);
    return true;
  }

  function finish(hand) {
    const f = active[hand];
    if (!f) return;
    if (f.zone) { try { ctx.zones.remove(f.zone); } catch { /* ignore */ } f.zone = null; }
    // Collect any items carried back by the boomerang!
    for (const item of f.carried) {
      if (item && !item.dead && !item.heldBy) {
        try { I.collect(item); } catch { /* ignore */ }
      }
    }
    if (f.visual) f.visual.removeFromParent();
    if (f.inst && f.inst.object3D) f.inst.object3D.visible = true;
    active[hand] = null;
    input.haptic(hand, 0.35, 40);
    ctx.events.emit('item:use', { itemId: 'boomerang', action: 'boomerang_catch', hand });
  }

  function update(dt) {
    if (dt <= 0) return;
    const now = ctx.clock.time;

    // Trigger / fast throw detection in VR (and PC virtual trigger)
    for (const hand of HANDS) {
      const inst = I.held[hand];
      if (!inst || inst.id !== 'boomerang') {
        if (active[hand]) finish(hand);
        continue;
      }
      if (!active[hand]) {
        const trig = hand === 'left' ? 'triggerL' : 'triggerR';
        if (input.justPressed(trig)) {
          throwBoomerang(hand);
          continue;
        }
        // VR brisk horizontal flick with boomerang while holding trigger or fast swing
        if (ctx.flags.xr && input.hands[hand].speed > 4.2 && now - lastSwingT[hand] > 0.6) {
          lastSwingT[hand] = now;
          throwBoomerang(hand);
        }
      }
    }

    // Update active flights
    for (const hand of HANDS) {
      const f = active[hand];
      if (!f) continue;
      if (I.held[hand] !== f.inst) { finish(hand); continue; }
      f.inst.object3D.visible = false;
      _prev.copy(f.pos);
      f.t += dt;

      if (f.phase === 'out') {
        const k = Math.min(1, f.t / f.outDur);
        const ease = 1 - (1 - k) * (1 - k);
        const fwdDist = ease * f.B.range;
        const arc = Math.sin(k * Math.PI) * 2.4 * f.curveSign;
        f.pos.copy(f.start).addScaledVector(f.dir, fwdDist).addScaledVector(f.side, arc);
        // Keep safely above ground
        try {
          const gy = ctx.world.heightAt(f.pos.x, f.pos.z);
          if (f.pos.y < gy + 0.55) f.pos.y = gy + 0.55;
        } catch { /* stub */ }
        // Bounce early if it strikes a solid structure
        try {
          if (ctx.world.resolveCircle && ctx.world.resolveCircle(f.pos.x, f.pos.z, 0.28, { x: f.pos.x, z: f.pos.z })) {
            f.phase = 'return'; f.t = 0; f.hitIds.clear();
            I.fx('spark', f.pos, { count: 8, speed: 3 });
          }
        } catch { /* stub */ }
        if (k >= 1) { f.phase = 'hover'; f.t = 0; f.hitIds.clear(); }
      } else if (f.phase === 'hover') {
        if (f.t >= f.hoverDur) { f.phase = 'return'; f.t = 0; }
      } else {
        // Return smoothly straight to the throwing hand!
        const target = (!ctx.flags.xr)
          ? _o.copy(input.head.pos).addScaledVector(_up, -0.25)
          : _o.copy(input.hands[hand].pos);
        _to.copy(target).sub(f.pos);
        const dist = _to.length();
        const step = (f.B.speed * 1.15) * dt;
        if (dist <= Math.max(0.85, step + 0.3) || f.t > 2.2) {
          finish(hand);
          continue;
        }
        _to.divideScalar(dist);
        // Slight return curve that narrows as it nears the hand
        const lat = Math.min(1, dist / 10) * 0.22 * -f.curveSign;
        f.pos.addScaledVector(_to, step).addScaledVector(f.side, lat * step);
        try {
          const gy = ctx.world.heightAt(f.pos.x, f.pos.z);
          if (f.pos.y < gy + 0.45) f.pos.y = gy + 0.45;
        } catch { /* stub */ }
      }

      // Spin visual fast around Y
      f.visual.position.copy(f.pos);
      f.visual.rotation.y += dt * 26;
      f.visual.rotation.z = 0.14 * f.curveSign;

      // Temporary moving wind zone (spins pinwheels, flares fires)
      if (f.zone) { try { ctx.zones.remove(f.zone); } catch { /* ignore */ } }
      f.zone = ctx.zones.add({ kind: 'wind', pos: f.pos.clone(), r: 1.8, owner: f.inst, data: { dir: f.dir.clone(), strength: 0.9, itemId: 'boomerang' } });

      // Wind trail particles
      f.fxT -= dt;
      if (f.fxT <= 0) {
        f.fxT = 0.05;
        I.fx('gust', f.pos, { count: 2, dir: f.dir, speed: 2, spread: 0.4 });
      }

      // Hit enemies, bells, targets!
      const hits = ctx.targets.overlap(f.pos, 1.05, _hits);
      for (let i = 0; i < hits.length; i++) {
        const h = hits[i];
        if (!h.target || h.target.owner === 'player' || f.hitIds.has(h.target)) continue;
        f.hitIds.add(h.target);
        _to.copy(f.pos).sub(_prev).normalize();
        I.hitTarget(h.target, {
          source: 'player', itemId: 'boomerang', type: 'slash', element: 'wind',
          damage: f.B.damage, stun: f.B.stun, point: h.sphere.c, dir: _to, speed: f.B.speed, hand, part: h.sphere.part || 'body',
        });
        I.fx('spark', h.sphere.c, { count: 10, speed: 4 });
        input.haptic(hand, 0.5, 45);
      }

      // Sweep up nearby world collectibles along the boomerang's flight!
      const worldItems = I.world;
      for (let i = 0; i < worldItems.length; i++) {
        const it = worldItems[i];
        if (!it || it.dead || it.heldBy || it.placed || f.carried.includes(it)) continue;
        const canFetch = it.def.autoCollect || it.def.stack > 1;
        if (!canFetch) continue;
        if (it.pos.distanceToSquared(f.pos) < f.B.pickupR * f.B.pickupR) {
          f.carried.push(it);
          it.sleeping = false;
        }
      }
      for (const it of f.carried) {
        if (!it || it.dead) continue;
        it.pos.lerp(f.pos, Math.min(1, dt * 16));
      }
    }
  }

  return {
    update,
    throwBoomerang,
    isFlying: (hand) => !!(hand ? active[hand] : (active.left || active.right)),
    drawCalls: () => (active.left ? 2 : 0) + (active.right ? 2 : 0),
  };
}
