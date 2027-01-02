// js/items/hookshot.js — Gale Hookshot (風のフックショット):
// Fires a barbed gold grapple claw + taut metallic-aqua chain up to 44 m.
// Hooks onto ANY solid non-person 3D world object (buildings, trees, towers, cliffs, rocks, ruins, terrain slopes,
// props) and zips the player cleanly through the air — naturally excluding people/NPCs, friendly animals/horses,
// water, sky, UI panels, and memory spirits! Hitting an enemy deals pierce damage + brief stun.
import * as THREE from 'three';

const HANDS = ['left', 'right'];
const _o = new THREE.Vector3(), _dir = new THREE.Vector3(), _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _to = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _hits = [];

const EXCLUDE_NAME_RE = /(?:^ui:|^fx:|^folk|^pf-anim-char|^wild-|^game:memories|^item-shadows|^hookshot-|sky|water|ocean|lake|cloud|star|aurora|aura|glow|beam|ring|halo|reticle|vignette|shadow|fade)/i;

function isExcludedNode(obj) {
  let cur = obj;
  while (cur) {
    if (cur.visible === false) return true;
    const n = cur.name || '';
    if (n && EXCLUDE_NAME_RE.test(n)) return true;
    if (cur.userData && (cur.userData.noHook || cur.userData.isNpc || cur.userData.isAnimal)) return true;
    cur = cur.parent;
  }
  return false;
}

function isLivingNode(obj) {
  let cur = obj;
  while (cur) {
    const n = cur.name || '';
    if (/^(?:folk|pf-anim-char|wild-)/i.test(n)) return true;
    cur = cur.parent;
  }
  return false;
}

export function createHookshot(ctx, I) {
  const input = ctx.input;
  const P = () => ctx.player;

  // 3D Chain + Barbed Gold Claw + Aim Dot
  const chainGeo = new THREE.CylinderGeometry(0.014, 0.014, 1, 6, 1, true);
  const chainMat = new THREE.MeshBasicMaterial({ color: 0x8beeff, transparent: true, opacity: 0.92, fog: false });
  const chain = new THREE.Mesh(chainGeo, chainMat);
  chain.name = 'hookshot-chain';
  chain.frustumCulled = false;
  chain.visible = false;

  const clawGroup = new THREE.Group();
  clawGroup.name = 'hookshot-claw';
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xf2cd6d, emissive: 0x5c4410 });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6).rotateX(Math.PI / 2), goldMat);
  clawGroup.add(tip);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.13), goldMat);
    prong.position.set(Math.cos(a) * 0.065, Math.sin(a) * 0.065, -0.04);
    prong.rotation.set(Math.sin(a) * 0.55, -Math.cos(a) * 0.55, 0);
    clawGroup.add(prong);
  }
  clawGroup.visible = false;

  // Subtle aqua aim diamond when aiming Hookshot at a valid hookable surface
  const aimDot = new THREE.Mesh(
    new THREE.RingGeometry(0.11, 0.17, 4),
    new THREE.MeshBasicMaterial({ color: 0x5ceeff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false, fog: false })
  );
  aimDot.name = 'hookshot-aim-dot';
  aimDot.renderOrder = 65;
  aimDot.visible = false;

  ctx.scene.add(chain, clawGroup, aimDot);

  let state = null; // { phase: 'extend'|'pull'|'retract', hand, inst, tipPos, targetPos, targetNormal, speed, hitKind, t }
  let aimCheckT = 0;
  let lastAimHit = null;

  function muzzlePos(hand, out) {
    const inst = I.held[hand];
    if (inst) return I.toWorld(inst, 0, 0.025, -0.26, out);
    return out.copy(input.hands[hand].pos);
  }

  function aimRay(hand, originOut, dirOut) {
    if (!ctx.flags.xr && ctx.camera) {
      ctx.camera.getWorldPosition(originOut);
      ctx.camera.getWorldDirection(dirOut);
      dirOut.normalize();
      return;
    }
    muzzlePos(hand, originOut);
    const inst = I.held[hand];
    if (inst) dirOut.set(0, 0, -1).applyQuaternion(inst.quat).normalize();
    else dirOut.set(0, 0, -1).applyQuaternion(input.hands[hand].quat).normalize();
  }

  /** Collect hookable meshes (solid world objects; excludes player rig, people, animals, sky, water, UI, FX). */
  function collectHookables() {
    const list = [];
    const rig = ctx.rig;
    const visit = (o) => {
      if (!o || o === rig || o.visible === false) return;
      const n = o.name || '';
      if (n && EXCLUDE_NAME_RE.test(n)) return;
      if (o.isMesh && !o.isSkinnedMesh && o.geometry && o.material) {
        // Skip transparent additive beams/particles/water sheets
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        if (mat && mat.transparent && (mat.opacity < 0.45 || mat.blending === THREE.AdditiveBlending || mat.userData.glow)) return;
        list.push(o);
      }
      if (o.children && o.children.length) {
        for (let i = 0; i < o.children.length; i++) visit(o.children[i]);
      }
    };
    visit(ctx.scene);
    return list;
  }

  /** Raycast along (origin, dir) up to maxDist. Hooks onto ALL solid non-person objects including instanced trees (trunks & canopies), rocks, cliffs, buildings, towers, ruins, and props! */
  const _solidRay = { point: new THREE.Vector3(), normal: new THREE.Vector3() };
  function castHook(origin, dir, maxDist = 54) {
    _ray.set(origin, dir);
    _ray.near = 1.1;
    _ray.far = maxDist;

    // 1. Check enemies via ctx.targets (closest hit sphere along ray)
    let enemyHit = null;
    try {
      const mid = _mid.copy(origin).addScaledVector(dir, maxDist * 0.5);
      const ov = ctx.targets.overlap(mid, maxDist * 0.55, _hits);
      for (let i = 0; i < ov.length; i++) {
        const h = ov[i];
        if (!h.target || h.target.owner === 'player') continue;
        _to.copy(h.sphere.c).sub(origin);
        const proj = _to.dot(dir);
        if (proj < 1.2 || proj > maxDist) continue;
        const perp2 = _to.lengthSq() - proj * proj;
        const r = (h.sphere.r || 0.5) + 0.35;
        if (perp2 <= r * r && (!enemyHit || proj < enemyHit.dist)) {
          enemyHit = { kind: 'enemy', dist: proj, point: origin.clone().addScaledVector(dir, proj), target: h.target, sphere: h.sphere };
        }
      }
    } catch { /* stub */ }

    // 2. Check NPCs & friendly animals using vertical capsule segments so aiming at head/torso/legs NEVER hooks them!
    let livingHit = null;
    const testCapsule = (cx, y0, y1, cz, radius, kind) => {
      for (let t = 0; t <= 2; t++) {
        const cy = y0 + (y1 - y0) * (t * 0.5);
        _to.set(cx, cy, cz).sub(origin);
        const proj = _to.dot(dir);
        if (proj < 0.8 || proj > maxDist) continue;
        const perp2 = _to.lengthSq() - proj * proj;
        if (perp2 <= radius * radius && (!livingHit || proj < livingHit.dist)) {
          livingHit = { kind, dist: proj, point: origin.clone().addScaledVector(dir, proj) };
        }
      }
    };
    try {
      const folkList = ctx.world?.folk?.list;
      if (folkList) {
        for (const f of folkList) {
          if (!f.visible) continue;
          testCapsule(f.pos.x, f.pos.y + 0.35, f.pos.y + 1.65, f.pos.z, 0.72, 'person');
        }
      }
      const animals = ctx.world?.settlements?.animals;
      if (animals) {
        for (const a of animals) {
          if (!a.group?.visible || a.mounted) continue;
          testCapsule(a.x, a.y + 0.4, a.y + 1.45, a.z, 0.95, 'animal');
        }
      }
    } catch { /* stub */ }

    // 3. Raycast against all non-person solid 3D world meshes (Polyfork buildings, landmarks, towers, bridges, terrain)
    let worldHit = null;
    const meshes = collectHookables();
    const hits = _ray.intersectObjects(meshes, false);
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i];
      if (!hit || !hit.object || isExcludedNode(hit.object) || isLivingNode(hit.object)) continue;
      if (hit.distance < 1.8) continue;
      try {
        if (ctx.world?.waterDepthAt && ctx.world.waterDepthAt(hit.point.x, hit.point.z) > 0.8 && hit.point.y < (ctx.world.lakeLevel || 0) + 0.2) continue;
      } catch { /* stub */ }
      const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize() : dir.clone().negate();
      worldHit = { kind: 'world', sub: 'mesh', dist: hit.distance, point: hit.point.clone(), normal: n, object: hit.object };
      break;
    }

    // 4. Raycast against ALL instanced trees, rocks, pillars, lamps & structures via world.raycastSolid()!
    // (flora.js uses custom shader InstancedBufferGeometry which Three.js Raycaster cannot see directly!)
    try {
      if (ctx.world && typeof ctx.world.raycastSolid === 'function') {
        const sr = ctx.world.raycastSolid(origin, dir, maxDist, _solidRay);
        if (sr && sr.kind !== 'water' && sr.distance >= 1.8 && (!worldHit || sr.distance < worldHit.dist)) {
          worldHit = {
            kind: 'world',
            sub: sr.kind || 'solid',
            dist: sr.distance,
            point: new THREE.Vector3(sr.point.x, sr.point.y, sr.point.z),
            normal: new THREE.Vector3(sr.normal.x, sr.normal.y, sr.normal.z).normalize(),
          };
        }
      }
    } catch { /* stub */ }

    // 5. Raycast against instanced tree canopies & upper boughs so players can grapple high into any tree!
    try {
      const trees = ctx.world?.trees;
      if (trees && trees.length) {
        const lim = worldHit ? worldHit.dist : maxDist;
        for (let i = 0; i < trees.length; i++) {
          const tr = trees[i];
          // Quick bounding reject along horizontal XZ
          const dx = tr.x - origin.x, dz = tr.z - origin.z;
          if (dx * dx + dz * dz > (lim + tr.canopyR + 2) * (lim + tr.canopyR + 2)) continue;
          // Test canopy sphere
          _to.set(tr.x, tr.canopyY, tr.z).sub(origin);
          const proj = _to.dot(dir);
          if (proj < 2.0 || proj > lim) continue;
          const r = tr.canopyR * 0.85;
          const perp2 = _to.lengthSq() - proj * proj;
          if (perp2 <= r * r) {
            const hitD = Math.max(2.0, proj - Math.sqrt(Math.max(0, r * r - perp2)));
            if (!worldHit || hitD < worldHit.dist) {
              const pt = origin.clone().addScaledVector(dir, hitD);
              const n = pt.clone().sub(new THREE.Vector3(tr.x, tr.canopyY, tr.z)).normalize();
              worldHit = { kind: 'world', sub: 'tree', dist: hitD, point: pt, normal: n };
            }
          }
        }
      }
    } catch { /* stub */ }

    // 6. Fallback-sample terrain heightfield along ray
    if (!worldHit && ctx.world && ctx.world.heightAt && !ctx.world.isStub) {
      for (let d = 3.0; d <= maxDist; d += 1.2) {
        const px = origin.x + dir.x * d, py = origin.y + dir.y * d, pz = origin.z + dir.z * d;
        const gy = ctx.world.heightAt(px, pz);
        if (py <= gy + 0.15) {
          if (ctx.world.waterDepthAt && ctx.world.waterDepthAt(px, pz) > 0.8) break;
          const n = ctx.world.normalAt ? ctx.world.normalAt(px, pz) : new THREE.Vector3(0, 1, 0);
          worldHit = { kind: 'world', sub: 'ground', dist: d, point: new THREE.Vector3(px, Math.max(py, gy + 0.1), pz), normal: n };
          break;
        }
      }
    }

    // Pick closest hit among living / enemy / world
    let best = worldHit;
    if (enemyHit && (!best || enemyHit.dist < best.dist)) best = enemyHit;
    if (livingHit && (!best || livingHit.dist < best.dist)) best = livingHit;
    return best;
  }

  function fire(hand = 'right') {
    const inst = I.held[hand];
    if (!inst || inst.id !== 'hookshot') return false;
    if (state) { cancel(); return false; }
    const H = inst.def.hookshot || { range: 54, extendSpeed: 98, pullSpeed: 28, enemyDamage: 4, enemyStun: 1.8 };
    const range = Math.max(54, H.range || 54);
    aimRay(hand, _o, _dir);
    const hit = castHook(_o, _dir, range);
    const start = muzzlePos(hand, new THREE.Vector3());

    let targetPos, targetNormal, hitKind;
    if (hit) {
      targetPos = hit.point.clone();
      targetNormal = hit.normal ? hit.normal.clone() : _dir.clone().negate();
      hitKind = hit.kind;
    } else {
      targetPos = _o.clone().addScaledVector(_dir, Math.min(30, range));
      targetNormal = _dir.clone().negate();
      hitKind = 'miss';
    }

    state = {
      phase: 'extend',
      hand, inst, H: { ...H, range },
      tipPos: start.clone(),
      targetPos,
      targetNormal,
      hitKind,
      hit,
      t: 0,
    };
    ctx.events.emit('item:use', { itemId: 'hookshot', action: 'hookshot_fire', hand, pos: start.clone() });
    input.haptic(hand, 0.28, 32);
    return true;
  }

  function cancel(withHop = false) {
    if (!state) return;
    const p = P();
    if (p) {
      p.hookshotting = false;
      if (withHop && p.bodySim) {
        p.bodySim.B.vy = Math.max(p.bodySim.B.vy, 3.6);
        p.bodySim.B.fallStartY = p.pos.y;
        p.grounded = false;
      }
    }
    state = null;
    chain.visible = false;
    clawGroup.visible = false;
  }

  function updateVisuals(start, tipPos) {
    _to.copy(tipPos).sub(start);
    const len = _to.length();
    if (len < 0.05) {
      chain.visible = false;
      clawGroup.visible = false;
      return;
    }
    chain.visible = true;
    clawGroup.visible = true;
    chain.position.copy(start).addScaledVector(_to, 0.5);
    chain.scale.set(1, len, 1);
    _q.setFromUnitVectors(_up, _to.clone().divideScalar(len));
    chain.quaternion.copy(_q);

    clawGroup.position.copy(tipPos);
    clawGroup.lookAt(tipPos.x + _to.x, tipPos.y + _to.y, tipPos.z + _to.z);
  }

  function update(dt) {
    const p = P();
    let holdingHand = null;
    for (const hand of HANDS) {
      const inst = I.held[hand];
      if (!inst || inst.id !== 'hookshot') continue;
      holdingHand = hand;
      const trig = hand === 'left' ? 'triggerL' : 'triggerR';
      if (dt > 0 && input.justPressed(trig)) fire(hand);
    }

    // Update aim reticle when holding Hookshot & not currently firing
    if (holdingHand && !state && !ctx.ui?.menuOpen && dt > 0) {
      aimCheckT -= dt;
      if (aimCheckT <= 0) {
        aimCheckT = 0.08;
        aimRay(holdingHand, _o, _dir);
        lastAimHit = castHook(_o, _dir, 54);
      }
      if (lastAimHit && (lastAimHit.kind === 'world' || lastAimHit.kind === 'enemy')) {
        aimDot.visible = true;
        aimDot.position.copy(lastAimHit.point);
        if (ctx.camera) aimDot.lookAt(ctx.camera.getWorldPosition(_mid));
        aimDot.material.color.setHex(
          lastAimHit.kind === 'enemy' ? 0xffa64d : lastAimHit.sub === 'tree' ? 0x5effb0 : 0x5ceeff
        );
        const sc = Math.max(0.65, Math.min(3.0, lastAimHit.dist * 0.08));
        aimDot.scale.setScalar(sc);
      } else {
        aimDot.visible = false;
      }
    } else {
      aimDot.visible = false;
      lastAimHit = null;
    }

    if (!state || dt <= 0) return;
    if (I.held[state.hand] !== state.inst) { cancel(); return; }

    state.t += dt;
    const start = muzzlePos(state.hand, _o);

    if (state.phase === 'extend') {
      _to.copy(state.targetPos).sub(state.tipPos);
      const dist = _to.length();
      const step = state.H.extendSpeed * dt;
      if (dist <= step + 0.15) {
        state.tipPos.copy(state.targetPos);
        if (state.hitKind === 'world') {
          // Latched onto solid non-person object!
          state.phase = 'pull';
          state.t = 0;
          // Dismount horse or stop climbing/gliding cleanly before zipping
          if (p) {
            if (p.horse_?.riding) p.horse_.dismount();
            if (p.climbing) p.climbing_?.pcGrab?.(false);
            if (p.gliding) p.glide_?.setManualGlide?.(false);
            p.hookshotting = true;
            p.grounded = false;
          }
          I.fx('spark', state.targetPos, { count: 14, speed: 5 });
          ctx.events.emit('item:use', { itemId: 'hookshot', action: 'hookshot_latch', hand: state.hand, pos: state.targetPos.clone() });
          input.haptic(state.hand, 0.44, 48);
        } else if (state.hitKind === 'enemy' && state.hit?.target) {
          // Pierce & stun enemy, then retract!
          I.hitTarget(state.hit.target, {
            source: 'player', itemId: 'hookshot', type: 'thrust', element: 'wind',
            damage: state.H.enemyDamage, stun: state.H.enemyStun, point: state.targetPos, dir: _to.normalize(), speed: 25, hand: state.hand, part: state.hit.sphere?.part || 'body',
          });
          I.fx('spark', state.targetPos, { count: 12, speed: 4 });
          ctx.events.emit('item:use', { itemId: 'hookshot', action: 'hookshot_latch', hand: state.hand, pos: state.targetPos.clone() });
          input.haptic(state.hand, 0.36, 40);
          state.phase = 'retract';
          state.t = 0;
        } else if (state.hitKind === 'person' || state.hitKind === 'animal') {
          // Naturally bounce off people & friendly animals!
          I.fx('dust', state.targetPos, { count: 6, speed: 2 });
          const isEn = ctx.settings?.get?.('lang') === 'en';
          ctx.events.emit('ui:toast', {
            text: isEn ? 'Cannot hook people or friendly animals' : '人や動物には引っ掛けられない',
            sub: 'CANNOT HOOK PEOPLE OR ANIMALS', kind: 'info', ms: 1800, tag: 'hook',
          });
          state.phase = 'retract';
          state.t = 0;
        } else {
          state.phase = 'retract';
          state.t = 0;
        }
      } else {
        state.tipPos.addScaledVector(_to.divideScalar(dist), step);
      }
      updateVisuals(start, state.tipPos);
      return;
    }

    if (state.phase === 'pull') {
      // Pressing A / Space mid-zip cancels cleanly with an upward hop (great for opening Paraglider!)
      if (input.justPressed('a')) { cancel(true); return; }

      // Compute safe arrival position offset slightly outward from the surface normal
      const dest = _mid.copy(state.targetPos).addScaledVector(state.targetNormal, 0.9);
      if (state.hit?.sub === 'tree') dest.y += 0.45; // slight lift onto upper tree branch / canopy!
      try {
        const gy = ctx.world.heightAt(dest.x, dest.z);
        if (dest.y < gy + 0.15) dest.y = gy + 0.15;
      } catch { /* stub */ }

      const head = input.head.pos;
      const dx = dest.x - head.x;
      const dy = dest.y - (p.pos.y + 0.9);
      const dz = dest.z - head.z;
      const dist = Math.hypot(dx, dy, dz);
      const step = state.H.pullSpeed * dt;

      if (dist <= Math.max(1.25, step) || state.t > 2.4) {
        if (p) {
          p.hookshotting = false;
          if (p.bodySim) {
            p.bodySim.B.vy = state.hit?.sub === 'tree' ? 3.4 : 2.6;
            p.bodySim.B.fallStartY = p.pos.y;
            p.bodySim.B.lastSafe.copy(p.pos);
          }
          p.grounded = false;
        }
        I.fx('gust', p ? p.pos : state.targetPos, { count: 10, speed: 4 });
        ctx.events.emit('item:use', { itemId: 'hookshot', action: 'hookshot_arrive', hand: state.hand, pos: state.targetPos.clone() });
        input.haptic(state.hand, 0.24, 30);
        cancel(false);
        return;
      }

      const k = step / dist;
      ctx.rig.position.x += dx * k;
      ctx.rig.position.y += dy * k;
      ctx.rig.position.z += dz * k;
      ctx.rig.updateMatrixWorld();
      if (p) {
        p.pos.set(head.x + dx * k, ctx.rig.position.y, head.z + dz * k);
        p.vel.set((dx / dist) * state.H.pullSpeed, (dy / dist) * state.H.pullSpeed, (dz / dist) * state.H.pullSpeed);
        if (p.bodySim) { p.bodySim.B.vy = 0; p.bodySim.B.fallStartY = p.pos.y; }
      }
      updateVisuals(muzzlePos(state.hand, _o), state.tipPos);
      return;
    }

    if (state.phase === 'retract') {
      _to.copy(start).sub(state.tipPos);
      const dist = _to.length();
      const step = state.H.extendSpeed * 1.1 * dt;
      if (dist <= step + 0.25 || state.t > 0.6) {
        cancel(false);
        return;
      }
      state.tipPos.addScaledVector(_to.divideScalar(dist), step);
      updateVisuals(start, state.tipPos);
    }
  }

  return {
    update,
    fire,
    cancel,
    castHook,
    get active() { return !!state; },
    get pulling() { return !!(state && state.phase === 'pull'); },
    get aimTarget() { return lastAimHit; },
    drawCalls: () => (chain.visible ? 2 : 0) + (aimDot.visible ? 1 : 0),
  };
}
