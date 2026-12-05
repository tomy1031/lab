// js/player/glide.js — Azure Paraglider (蒼風のパラセール) & BotW-style gliding.
// Unlocked from the very start!
// Triggers:
//   - VR: spread arms wide, OR hold `glider` item above shoulders, OR press A while airborne
//   - PC: press Space while airborne (BotW-style!) OR press G to toggle glider
// Features a visible 3D Azure Paraglider canopy overhead + thermal updraft lift over campfires & towers!
import * as THREE from 'three';
import { ema } from '../core/util.js';
const HANDS = ['left', 'right'];
const _gd = new THREE.Vector3();

function buildParagliderCanopy() {
  const g = new THREE.Group();
  g.name = 'item-paraglider-canopy';

  // Swept azure-and-cream BotW-inspired wing canopy
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x38c8e8,
    emissive: 0x104058,
    emissiveIntensity: 0.45,
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecd8,
    roughness: 0.72,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6f4d30,
    roughness: 0.8,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe8c670,
    emissive: 0x4a3610,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.7,
  });

  // Left & Right arched wing panels
  for (const s of [-1, 1]) {
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.72, 2, 1), creamMat);
    inner.position.set(s * 0.34, 0.54, -0.18);
    inner.rotation.set(-Math.PI / 2 + 0.14, 0, -s * 0.12);
    g.add(inner);

    const outer = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.64, 2, 1), wingMat);
    outer.position.set(s * 1.0, 0.44, -0.14);
    outer.rotation.set(-Math.PI / 2 + 0.16, s * 0.08, -s * 0.26);
    g.add(outer);

    // Wing wooden spars
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 1.38, 6), woodMat);
    spar.position.set(s * 0.66, 0.48, -0.16);
    spar.rotation.set(0, 0, Math.PI / 2 - s * 0.18);
    g.add(spar);

    // Strut connecting canopy to grip bar
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.46, 5), woodMat);
    strut.position.set(s * 0.34, 0.3, -0.2);
    strut.rotation.set(0, 0, s * 0.26);
    g.add(strut);
  }

  // Central gold wind crest & grip crossbar
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), goldMat);
  crest.scale.set(1.2, 0.45, 2.2);
  crest.position.set(0, 0.56, -0.22);
  g.add(crest);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.58, 8), woodMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.1, -0.26);
  g.add(bar);

  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), goldMat);
    cap.position.set(s * 0.29, 0.1, -0.26);
    g.add(cap);
  }

  g.visible = false;
  return g;
}

export function createGlide(ctx, P) {
  const input = ctx.input;
  const canopy = buildParagliderCanopy();
  ctx.scene.add(canopy);
  let spreadTime = 0, unspreadTime = 0, gustT = 0;
  let manualGlide = false;
  let airTime = 0;

  function holdingGliderRaised() {
    const held = ctx.items?.held;
    if (!held) return false;
    const headY = input.head.localPos.y;
    for (const h of HANDS) {
      if (held[h]?.id === 'glider' && input.hands[h].tracked && input.hands[h].localPos.y > headY - 0.35) return true;
    }
    return false;
  }

  function checkUpdraft() {
    // Thermal updrafts near lit campfires / towers / canyon wind arch
    const pos = P.pos;
    try {
      const camps = ctx.game?.checkpoints?.lights;
      if (camps) {
        for (const c of camps) {
          if (c.lit && Math.hypot(pos.x - c.x, pos.z - c.z) < 7.5 && pos.y < (c.y || pos.y) + 26) return true;
        }
      }
      const lm = ctx.world?.landmarks;
      if (lm) {
        if (lm.great_arch && Math.hypot(pos.x - lm.great_arch.x, pos.z - lm.great_arch.z) < 22) return true;
        for (const id of ['tower_meadow', 'tower_forest', 'tower_canyon', 'tower_peaks']) {
          const t = lm[id];
          if (t && Math.hypot(pos.x - t.x, pos.z - t.z) < 12) return true;
        }
      }
    } catch { /* stub */ }
    return false;
  }

  function toggleMidair() {
    if (P.grounded || P.climbing || !P.enabled) return false;
    let above = 0;
    try { above = P.pos.y - ctx.world.groundAt(P.pos.x, P.pos.z, P.pos.y - 0.7); } catch { above = 2; }
    // Only guard the very first 0.10s of a fresh ground-jump rise so double-tap Space / cliff drops open instantly
    if (!P.gliding && airTime < 0.10 && above < 1.2 && (P.bodySim?.B?.vy ?? 0) > 1.5) return false;
    manualGlide = !manualGlide;
    return true;
  }

  function update(dt) {
    const l = input.hands.left, r = input.hands.right, head = input.head;
    const shoulderY = head.localPos.y - 0.25 * (P.headHeight / Math.max(1, P.standHeight)) - 0.02;
    let spread = false;
    if (l.tracked && r.tracked) {
      const sep = Math.hypot(l.localPos.x - r.localPos.x, l.localPos.z - r.localPos.z);
      spread = Math.abs(l.localPos.y - shoulderY) <= 0.28 && Math.abs(r.localPos.y - shoulderY) <= 0.28 && sep >= 0.75 * P.armSpan;
      if (sep + 0.16 > P.armSpanSeen) P.armSpanSeen = sep + 0.16;
    }
    if (spread) { spreadTime += dt; unspreadTime = 0; } else { unspreadTime += dt; spreadTime = 0; }
    if (!P.armsSpread && spreadTime > 0.08) P.armsSpread = true;
    else if (P.armsSpread && unspreadTime > 0.18) P.armsSpread = false;

    if (P.grounded || P.climbing) {
      airTime = 0;
      manualGlide = false;
    } else {
      airTime += dt;
    }

    let above = 0;
    try { above = P.pos.y - ctx.world.groundAt(P.pos.x, P.pos.z, P.pos.y - 0.7); } catch { above = 0; }
    const canGlide = P.abilities.glide !== false;
    const triggerActive = P.armsSpread || manualGlide || holdingGliderRaised();
    const want = !P.grounded && !P.climbing && canGlide && triggerActive && (P.gliding || above > 0.65 || P.jumping || manualGlide) && P.enabled;
    if (want !== P.gliding) {
      P.gliding = want;
      if (!want) { P.glideTired = false; P.inUpdraft = false; }
      ctx.events.emit('player:glide', { on: want });
    }
    if (P.gliding) {
      const v = ctx.game?.vitals;
      P.glideTired = !!v && !ctx.game.isStub && Number.isFinite(v.stamina) && v.stamina <= 0;
      P.inUpdraft = checkUpdraft();
      if (P.inUpdraft && v) v.addStamina(12 * dt); // updrafts refresh wind!
    } else {
      P.inUpdraft = false;
    }

    // Wind streaks off wingtips while gliding
    if (P.gliding && dt > 0) {
      gustT -= dt;
      if (gustT <= 0) {
        gustT = 0.09;
        _gd.set(-Math.sin(P.yaw), P.inUpdraft ? 0.55 : 0.15, Math.cos(P.yaw));
        for (const s of [-1, 1]) {
          const wp = new THREE.Vector3(s * 1.15, 0.42, -0.15).applyQuaternion(canopy.quaternion).add(canopy.position);
          try { ctx.world?.fx?.emit?.('gust', wp, { count: 1, dir: _gd, speed: 5 }); } catch { /* stub */ }
        }
      }
    }

    P.glideBlend = (P.glideBlend || 0) + ((P.gliding ? 1 : 0) - (P.glideBlend || 0)) * ema(0.18, dt || 0.016);

    // Position the visible 3D Azure Paraglider canopy slightly ahead & above so the wing frame & crossbar are visible!
    const showCanopy = P.glideBlend > 0.03;
    canopy.visible = showCanopy;
    if (showCanopy) {
      const b = P.glideBlend;
      const yaw = P.yaw || 0;
      canopy.position.copy(input.head.pos);
      canopy.position.x += Math.sin(yaw) * 0.42;
      canopy.position.z -= Math.cos(yaw) * 0.42;
      canopy.position.y += 0.24 + (1 - b) * 0.14;
      canopy.rotation.set(0.08 * b, -yaw, 0, 'YXZ');
      canopy.scale.set(0.2 + 0.8 * b, 0.2 + 0.8 * b, 0.2 + 0.8 * b);
    }
  }
  return { update, toggleMidair, get manualGlide() { return manualGlide; }, setManualGlide(b) { manualGlide = !!b; } };
}
