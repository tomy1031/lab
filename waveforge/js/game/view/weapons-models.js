// js/game/view/weapons-models.js — the six weapon models, generated in code (three.js maths only).
//
// Every builder returns { geo, glow, tris }: `geo` is one Kit BufferGeometry (forge material: one draw call), `glow`
// one GlowKit BufferGeometry (additive glow cards: one draw call). Models are in the space they hang in:
//   blade, hammer, gauntlet, shield  → the RIGHT hand's grip space (the left hand mirrors them with scale.x = −1)
//   blaster                          → aim space (barrel along −Z, muzzle at geom.muzzle)
//   staff                            → its own space: centre at the origin, +Z = kinematics.staff.axis (right side)
// The numbers that the collision logic uses come from WEAPONS[id].geom; everything else is decoration that stays
// inside those colliders.
import { WEAPONS } from '../../core/weapons.js';
import { Kit, GlowKit, ngon } from './weapons-geom.js';

const OBSIDIAN = 0x17191f;
const GUNMETAL = 0x454c57;
const DARKSTEEL = 0x2b3038;
const STEEL = 0x9aa3ae;
const BRONZE = 0x6e5b49;
const PI = Math.PI;

const lerp = (a, b, t) => a + (b - a) * t;

/** A glowing band (a short lathe ring) around the local Z axis at z, radius r. */
function band(k, z, r, h = 0.003, n = 8, em = 1) {
  k.lathe([
    [z + h * 1.6, r * 0.93, (kk) => kk.metal(STEEL, 0.9)],
    [z + h, r, (kk) => kk.light(em, 0.2, 0)],
    [z - h, r, (kk) => kk.metal(STEEL, 0.9)],
    [z - h * 1.6, r * 0.93],
  ], n, { phase: PI / n });
}

// ---------------------------------------------------------------------------------------------------------------
// 光刃 blade: tsuka, tsuba, habaki and a single-edged crystal blade (spine +Y, luminous edge −Y)
// ---------------------------------------------------------------------------------------------------------------
/** @returns {{geo: THREE.BufferGeometry, glow: THREE.BufferGeometry, tris: number}} */
export function buildBlade(g = WEAPONS.blade.geom) {
  const k = new Kit(), gk = new GlowKit();
  const z0 = -g.start, L = g.length;
  // handle: wrapped octagonal grip with a pommel
  k.metal(GUNMETAL, 0.85).lathe([[0.104, 0], [0.1, 0.012], [0.092, 0.02], [0.08, 0.021], [0.074, 0.017]], 8, { phase: PI / 8, capA: true });
  k.metal(OBSIDIAN, 0.35).lathe([[0.075, 0.0165], [-0.09, 0.0175]], 8, { phase: PI / 8 });
  for (const z of [0.05, 0.012, -0.026, -0.064]) {
    k.metal(DARKSTEEL, 0.5).push().translate(0, 0, z).rotateZ(PI / 4);
    k.box(0, 0, 0, 0.026, 0.026, 0.02, 0.004);
    k.pop();
  }
  band(k, 0.072, 0.0215, 0.002);
  // guard (tsuba): a forged elongated octagon with a glowing seam
  k.metal(GUNMETAL, 0.9).box(0, 0.002, -0.103, 0.048, 0.088, 0.016, 0.005, { lit: 0.0022, litMat: (kk) => kk.light(1, 0.3, 0) });
  k.metal(BRONZE, 0.8).box(0, 0.002, -0.093, 0.034, 0.064, 0.006, 0.002);
  // habaki (collar)
  k.metal(STEEL, 0.95).box(0, 0.003, z0 + 0.015, 0.017, 0.058, 0.02, 0.0025, { lit: 0.0018 });
  // the blade
  const ss = [0, 0.04, 0.15, 0.3, 0.45, 0.6, 0.75, 0.86, 0.92, 0.955, 0.98, 1];
  const rings = [];
  const curve = (s) => 0.012 * s * s;
  for (const s of ss) {
    const z = z0 - s * L;
    let w = 0.05 - 0.013 * s, t = 0.0095 - 0.0035 * s;
    const yo = curve(s);
    let topY = w / 2, botY = -w / 2;
    const kis = Math.max(0, (s - 0.9) / 0.1);           // kissaki: the edge sweeps up into the point
    if (kis > 0) {
      const f = Math.sqrt(Math.max(0, 1 - kis * kis));
      botY = lerp(w * 0.1, -w / 2, f);
      topY = lerp(w * 0.1, w / 2, Math.pow(1 - kis, 0.6));
      t *= Math.max(0.0, f * 0.9 + 0.1 * (1 - kis));
      w = topY - botY;
    }
    const emS = 0.7 + 0.3 * s;
    const mid = (topY + botY) / 2;
    rings.push([
      [t / 2, topY + yo, z, 0],
      [t * 0.13, topY + yo, z, 0.75 * emS],
      [-t * 0.13, topY + yo, z, 0.75 * emS],
      [-t / 2, topY + yo, z, 0],
      [-t * 0.48, mid + w * 0.2 + yo, z, 0],
      [-t * 0.4, mid - w * 0.04 + yo, z, 0.22 * emS],
      [0, botY + yo, z, 1],
      [t * 0.4, mid - w * 0.04 + yo, z, 0.22 * emS],
      [t * 0.48, mid + w * 0.2 + yo, z, 0],
    ]);
  }
  k.metal(OBSIDIAN, 0.95).light(1, 1, 0).side(0);
  k.loft(rings, { capA: true, rails: (j) => j === 0 || j === 3 || j === 4 || j === 8, hoops: (i) => i === 0 });
  // glow: along the edge, at the tip and at the collar
  const edgeAt = (s) => [0, -(0.05 - 0.013 * s) / 2 + curve(s) + 0.004, z0 - s * L];
  const segs = [0.03, 0.3, 0.6, 0.88];
  for (let i = 0; i < segs.length - 1; i++) gk.beam(edgeAt(segs[i]), edgeAt(segs[i + 1]), 0.03, 0.42, { bias: 0.012, white: 0.12 });
  gk.beam(edgeAt(0.88), [0, 0.012 * 0.97 + 0.005, z0 - 0.985 * L], 0.03, 0.5, { bias: 0.012, white: 0.2 });
  gk.sprite([0, 0.006, z0 - L], 0.045, 0.55, { bias: 0.02, white: 0.6 });
  gk.sprite([0, 0.003, -0.103], 0.035, 0.3, { bias: 0.02, white: 0.1 });
  return { geo: k.build(), glow: gk.build(), tris: k.triangles + gk.triangles };
}

// ---------------------------------------------------------------------------------------------------------------
// 戦槌 hammer: a long shaft and a massive octagonal drum head (axis grip Y) with a caged core and glowing faces
// ---------------------------------------------------------------------------------------------------------------
/** @returns {{geo: THREE.BufferGeometry, glow: THREE.BufferGeometry, tris: number}} */
export function buildHammer(g = WEAPONS.hammer.geom) {
  const k = new Kit(), gk = new GlowKit();
  const zc = -g.headCenter, hl = g.headLength / 2;
  // pommel and shaft
  k.metal(GUNMETAL, 0.85).lathe([[0.125, 0], [0.118, 0.016], [0.1, 0.024], [0.088, 0.024], [0.082, 0.018]], 8, { phase: PI / 8, capA: true });
  k.metal(OBSIDIAN, 0.4).lathe([[0.084, 0.0175], [-0.11, 0.0185]], 8, { phase: PI / 8 });
  k.metal(DARKSTEEL, 0.8).lathe([[-0.11, 0.0195], [-0.125, 0.023], [-0.14, 0.017], [zc + 0.08, 0.016]], 8, { phase: PI / 8 });
  for (const z of [0.06, 0.02, -0.02, -0.06, -0.1]) band(k, z, 0.0195, 0.0016, 8, 0.6);
  for (const z of [-0.2, -0.27, -0.34]) band(k, z, 0.018, 0.002);
  // socket collar
  k.metal(GUNMETAL, 0.9).lathe([[zc + 0.12, 0.016], [zc + 0.105, 0.03], [zc + 0.085, 0.036], [zc + 0.06, 0.04]], 8, { phase: PI / 8 });
  // top spike past the head (grip −Z)
  k.metal(STEEL, 0.9).push().translate(0, 0, zc - 0.06);
  k.lathe([[0.0, 0.038], [-0.03, 0.034], [-0.085, 0]], 4, { phase: PI / 4 });
  k.pop();
  // the head: an octagonal drum along grip Y (local Z after rotateX(π/2) = grip −Y)
  k.push().translate(0, 0, zc).rotateX(PI / 2);
  const face = (kk) => kk.light(0.85, 0.3, 1);
  const metalA = (kk) => kk.metal(GUNMETAL, 0.9);
  const metalB = (kk) => kk.metal(DARKSTEEL, 0.7);
  const core = (kk) => kk.light(1, 0.55, 1);
  const prof = [
    [-hl - 0.002, 0.044, metalA], [-hl, 0.064, metalA], [-hl + 0.008, 0.08], [-hl + 0.02, 0.098], [-hl + 0.045, 0.098, metalB],
    [-hl + 0.052, 0.084], [-0.034, 0.084, metalA], [-0.028, 0.072, core], [0.028, 0.072, metalA], [0.034, 0.084, metalB],
    [hl - 0.052, 0.084, metalA], [hl - 0.045, 0.098], [hl - 0.02, 0.098], [hl - 0.008, 0.08], [hl, 0.064], [hl + 0.002, 0.044],
  ];
  k.lathe(prof, 8, { phase: PI / 8, capA: face, capB: face });
  // cage bars over the core and side lugs
  for (let i = 0; i < 4; i++) {
    k.push().rotateZ(PI / 8 + i * PI / 2).metal(STEEL, 0.95);
    k.box(0.08, 0, 0, 0.014, 0.022, 0.09, 0.004);
    k.pop();
  }
  for (const sx of [-1, 1]) {
    k.metal(GUNMETAL, 0.85).box(sx * 0.098, 0, hl - 0.03, 0.022, 0.06, 0.028, 0.006, { lit: 0.002 });
    k.box(sx * 0.098, 0, -hl + 0.03, 0.022, 0.06, 0.028, 0.006, { lit: 0.002 });
  }
  k.pop();
  // glow: both striking faces, the core
  gk.sprite([0, -hl - 0.012, zc], 0.085, 0.6, { pulse: 1, bias: 0.03, white: 0.3 });
  gk.sprite([0, hl + 0.012, zc], 0.085, 0.6, { pulse: 1, bias: 0.03, white: 0.3 });
  gk.beam([0, -0.02, zc], [0, 0.02, zc], 0.1, 0.35, { pulse: 1, bias: 0.06, white: 0.15 });
  return { geo: k.build(), glow: gk.build(), tris: k.triangles + gk.triangles };
}

// ---------------------------------------------------------------------------------------------------------------
// 拳甲 gauntlet: an armoured fist (right hand; back of the hand +X, knuckles −Y, cuff +Y)
// ---------------------------------------------------------------------------------------------------------------
/** @returns {{geo: THREE.BufferGeometry, glow: THREE.BufferGeometry, tris: number}} */
export function buildGauntlet(g = WEAPONS.gauntlet.geom) {
  const k = new Kit(), gk = new GlowKit();
  const [cx, cy, cz] = g.center;
  // cuff around the wrist (+Y)
  k.push().translate(cx, cy + 0.075, cz).rotateX(-PI / 2);
  k.metal(GUNMETAL, 0.85).lathe([[0, 0.05], [0.012, 0.056], [0.07, 0.06, (kk) => kk.metal(DARKSTEEL, 0.6)], [0.1, 0.064], [0.11, 0.058]], 8, { phase: PI / 8, sx: 1.0, sy: 1.25, capB: true });
  k.metal(STEEL, 0.9);
  k.lathe([[0.03, 0.06, (kk) => kk.metal(STEEL, 0.9)], [0.034, 0.064, (kk) => kk.light(1, 0.2, 0)], [0.04, 0.064, (kk) => kk.metal(STEEL, 0.9)], [0.044, 0.06]], 8, { phase: PI / 8, sy: 1.25 });
  k.pop();
  // the fist body with a glowing seam
  k.metal(DARKSTEEL, 0.7).box(cx, cy - 0.01, cz, 0.1, 0.11, 0.165, 0.014, { lit: 0.0025, litMat: (kk) => kk.light(0.8, 0.2, 0) });
  // back-of-hand lames (+X), layered
  for (let i = 0; i < 3; i++) {
    k.metal(i === 1 ? STEEL : GUNMETAL, 0.9).push().translate(cx + 0.055 + i * 0.002, cy + 0.03 - i * 0.04, cz).rotateZ(-0.12);
    k.box(0, 0, 0, 0.016, 0.046, 0.15 - i * 0.008, 0.005, i === 1 ? { lit: 0.002 } : {});
    k.pop();
  }
  // thumb guard (−X)
  k.metal(GUNMETAL, 0.85).push().translate(cx - 0.052, cy - 0.025, cz - 0.05).rotateY(0.35);
  k.box(0, 0, 0, 0.022, 0.07, 0.06, 0.008);
  k.pop();
  // knuckle studs (−Y), four fingers stacked along Z
  for (let i = 0; i < 4; i++) {
    const z = cz - 0.06 + i * 0.04;
    k.metal(STEEL, 0.95).box(cx + 0.004, cy - 0.083, z, 0.082, 0.03, 0.034, 0.009);
    k.metal(GUNMETAL, 0.9).push().translate(cx + 0.004, cy - 0.1, z).rotateX(PI / 2);
    k.lathe([[0, 0.013], [0.006, 0.01, (kk) => kk.light(1, 0.6, 1)], [0.007, 0]], 6, { phase: PI / 6 });
    k.pop();
  }
  // the knuckle ring: a glowing band around the fist just behind the knuckles
  k.push().translate(cx + 0.002, cy - 0.066, cz).rotateX(-PI / 2);
  k.lathe([
    [-0.009, 0.94, (kk) => kk.metal(STEEL, 0.95)], [-0.0055, 1.0, (kk) => kk.light(1, 0.5, 1)],
    [0.0055, 1.0, (kk) => kk.metal(STEEL, 0.95)], [0.009, 0.94],
  ], 8, { phase: PI / 8, sx: 0.064, sy: 0.098 });
  k.pop();
  // glow
  gk.sprite([cx, cy - 0.11, cz], 0.1, 0.4, { pulse: 1, bias: 0.04, white: 0.25 });
  gk.beam([cx, cy - 0.066, cz - 0.09], [cx, cy - 0.066, cz + 0.09], 0.04, 0.3, { pulse: 1, bias: 0.05, white: 0.1 });
  return { geo: k.build(), glow: gk.build(), tris: k.triangles + gk.triangles };
}

// ---------------------------------------------------------------------------------------------------------------
// 光盾 shield: a forged rim, six clasps, three thin struts, a boss with a gem. The energy face is a separate mesh
// (makeShieldFace in weapons.js) because it is translucent.
// ---------------------------------------------------------------------------------------------------------------
/** Local frame of the shield disc in grip space: { position, rotationX } — local +Z = the outward normal. */
export function shieldFrame(g = WEAPONS.shield.geom) {
  return { position: g.center, rotationX: PI / 2 };   // rotateX(π/2) turns +Z into −Y (geom.normal)
}

/** @returns {{geo: THREE.BufferGeometry, glow: THREE.BufferGeometry, tris: number}} */
export function buildShield(g = WEAPONS.shield.geom) {
  const k = new Kit(), gk = new GlowKit();
  const R = g.radius;
  const fr = shieldFrame(g);
  k.push().translate(fr.position[0], fr.position[1], fr.position[2]).rotateX(fr.rotationX);
  const lip = (kk) => kk.light(1, 0.3, 0);
  const m1 = (kk) => kk.metal(GUNMETAL, 0.9);
  const m2 = (kk) => kk.metal(DARKSTEEL, 0.65);
  k.lathe([
    [-0.01, R - 0.03, lip], [0.012, R - 0.028, m1], [0.02, R - 0.012], [0.014, R + 0.002, m2],
    [-0.012, R + 0.002, m1], [-0.019, R - 0.012], [-0.01, R - 0.03],
  ], 16, { phase: PI / 16 });
  for (let i = 0; i < 6; i++) {
    k.push().rotateZ(i * PI / 3).metal(STEEL, 0.9);
    k.box(R - 0.012, 0, 0.002, 0.04, 0.055, 0.05, 0.007, { lit: 0.0025 });
    k.pop();
  }
  for (let i = 0; i < 3; i++) {
    k.push().rotateZ(PI / 6 + i * 2 * PI / 3).metal(DARKSTEEL, 0.8);
    k.box(0.165, 0, -0.004, R - 0.09, 0.011, 0.012, 0.003);
    k.pop();
  }
  k.lathe([
    [-0.022, 0.066, m1], [0.0, 0.07], [0.014, 0.062, m2], [0.026, 0.046, (kk) => kk.metal(STEEL, 0.95)],
    [0.032, 0.03, (kk) => kk.light(1, 0.9, 1)], [0.045, 0],
  ], 8, { phase: PI / 8, capA: (kk) => kk.metal(DARKSTEEL, 0.6) });
  band(k, 0.003, 0.0705, 0.0025, 8, 0.8);
  // bracket back to the hand
  k.metal(GUNMETAL, 0.85).box(0, 0, -0.05, 0.034, 0.05, 0.06, 0.008, { lit: 0.002 });
  k.pop();
  // glow: the boss gem and a halo along the inner lip
  const toGrip = (x, y, z) => [fr.position[0] + x, fr.position[1] - z, fr.position[2] + y];
  gk.sprite(toGrip(0, 0, 0.045), 0.06, 0.6, { pulse: 1, bias: 0.03, white: 0.5 });
  const n = 12, rr = R - 0.03;
  for (let i = 0; i < n; i++) {
    const a0 = i * 2 * PI / n, a1 = (i + 1) * 2 * PI / n;
    gk.beam(toGrip(Math.cos(a0) * rr, Math.sin(a0) * rr, 0), toGrip(Math.cos(a1) * rr, Math.sin(a1) * rr, 0), 0.022, 0.22, { bias: 0.01, white: 0.05 });
  }
  return { geo: k.build(), glow: gk.build(), tris: k.triangles + gk.triangles };
}

// ---------------------------------------------------------------------------------------------------------------
// 光銃 blaster (aim space): slide, shroud, barrel with a glowing muzzle, a hexagonal chamber through the body
// ---------------------------------------------------------------------------------------------------------------
/** @returns {{geo: THREE.BufferGeometry, glow: THREE.BufferGeometry, tris: number}} */
export function buildBlaster(g = WEAPONS.blaster.geom) {
  const k = new Kit(), gk = new GlowKit();
  const [mx, my, mz] = g.muzzle;
  // barrel
  k.push().translate(mx, my, 0);
  k.metal(DARKSTEEL, 0.9).lathe([
    [-0.07, 0.013], [mz + 0.04, 0.013, (kk) => kk.metal(GUNMETAL, 0.95)], [mz + 0.037, 0.0175], [mz + 0.006, 0.0175],
    [mz + 0.002, 0.014, (kk) => kk.light(1, 0.5, 0)], [mz, 0.009],
  ], 8, { phase: PI / 8, capB: (kk) => kk.light(1, 0.9, 1) });
  for (const z of [mz + 0.014, mz + 0.026]) {
    k.metal(OBSIDIAN, 0.5).box(0, 0, z, 0.04, 0.008, 0.006, 0.002);
  }
  k.pop();
  // slide / body
  k.metal(GUNMETAL, 0.9).box(mx, my + 0.014, -0.005, 0.04, 0.046, 0.17, 0.007, { lit: 0.0025, litMat: (kk) => kk.light(1, 0.3, 0) });
  k.metal(OBSIDIAN, 0.6).box(mx, my + 0.041, -0.005, 0.02, 0.009, 0.14, 0.003);
  k.light(1, 0.4, 0).box(mx, my + 0.0457, -0.01, 0.005, 0.0016, 0.11, 0);
  // shroud over the barrel
  k.metal(DARKSTEEL, 0.75).box(mx, my + 0.006, -0.11, 0.034, 0.036, 0.06, 0.009, { lit: 0.002 });
  // chamber: a hexagonal glowing cell through the body, showing on both sides
  k.push().translate(mx, my + 0.014, 0.022).rotateY(PI / 2).metal(OBSIDIAN, 0.9).light(0.9, 0.35, 1);
  k.slab(ngon(6, 0.016, PI / 6), -0.025, 0.025, 0.003);
  k.pop();
  // energy cell under the barrel
  k.push().translate(mx, my - 0.016, 0);
  k.metal(OBSIDIAN, 0.7).lathe([[-0.03, 0.006], [-0.034, 0.009], [-0.05, 0.009, (kk) => kk.light(0.9, 0.6, 1)], [-0.09, 0.009, (kk) => kk.metal(OBSIDIAN, 0.7)], [-0.1, 0.009], [-0.104, 0.006]], 6, { phase: PI / 6, capA: true, capB: true });
  k.pop();
  // handle, raked back, with a glowing line on each side
  k.push().translate(mx, my - 0.008, 0.05).rotateX(-0.38);
  k.metal(OBSIDIAN, 0.45).box(0, -0.05, 0, 0.03, 0.1, 0.036, 0.008, { lit: 0.002, litMat: (kk) => kk.light(0.8, 0.2, 0) });
  k.metal(GUNMETAL, 0.85).box(0, -0.103, 0.002, 0.034, 0.01, 0.042, 0.004);
  k.pop();
  // trigger guard
  k.metal(DARKSTEEL, 0.8).box(mx, my - 0.03, 0.005, 0.008, 0.006, 0.05, 0.002);
  k.box(mx, my - 0.02, -0.018, 0.008, 0.024, 0.006, 0.002);
  // glow
  gk.sprite([mx, my, mz - 0.004], 0.035, 0.6, { bias: 0.015, white: 0.5 });
  gk.sprite([mx + 0.026, my + 0.014, 0.022], 0.028, 0.35, { pulse: 1, bias: 0.01, white: 0.2 });
  gk.sprite([mx - 0.026, my + 0.014, 0.022], 0.028, 0.35, { pulse: 1, bias: 0.01, white: 0.2 });
  return { geo: k.build(), glow: gk.build(), tris: k.triangles + gk.triangles };
}

// ---------------------------------------------------------------------------------------------------------------
// 双刃杖 staff: a central handle and two leaf-shaped double-edged crystal blades (+Z = right = colour B)
// ---------------------------------------------------------------------------------------------------------------
/** @returns {{geo: THREE.BufferGeometry, glow: THREE.BufferGeometry, tris: number}} */
export function buildStaff(g = WEAPONS.staff.geom) {
  const k = new Kit(), gk = new GlowKit();
  const H = g.handle, HL = g.halfLength;
  k.metal(OBSIDIAN, 0.4).lathe([[-H + 0.03, 0.0165], [H - 0.03, 0.0165]], 8, { phase: PI / 8 });
  // grip wraps and a centre hub
  k.metal(GUNMETAL, 0.9).lathe([[-0.045, 0.0165], [-0.035, 0.024], [0.035, 0.024], [0.045, 0.0165]], 8, { phase: PI / 8 });
  k.side(0.5); band(k, 0, 0.025, 0.004);
  for (const sgn of [-1, 1]) {
    k.side(sgn > 0 ? 1 : 0);
    for (let i = 0; i < 5; i++) band(k, sgn * (0.1 + i * 0.035), 0.0185, 0.0015, 8, 0.55);
    // socket guard where the blade starts
    const z1 = sgn * (H - 0.04), z2 = sgn * (H + 0.02);
    k.metal(GUNMETAL, 0.9).lathe([[z1, 0.0165], [z1 + sgn * 0.012, 0.026], [z2 - sgn * 0.02, 0.03], [z2, 0.02]], 8, { phase: PI / 8 });
    k.side(sgn > 0 ? 1 : 0);
    k.metal(STEEL, 0.9).box(0, 0, sgn * (H - 0.005), 0.016, 0.085, 0.02, 0.005, { lit: 0.002 });
    // blade: rhombic section, edges ±Y, leaf profile
    const rings = [];
    const N = 11;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const z = sgn * lerp(H, HL, s);
      let w = 0.036 + 0.03 * Math.sin(PI * Math.min(1, s * 1.35) * 0.85) * (1 - s * 0.4);
      let t = 0.0105 - 0.004 * s;
      if (s > 0.8) { const f = (1 - s) / 0.2; w *= Math.sqrt(f); t *= f; }
      const emS = 0.75 + 0.25 * s;
      rings.push([
        [0, w / 2, z, 1], [t / 2, w * 0.17, z, 0.3 * emS], [t / 2, -w * 0.17, z, 0.3 * emS],
        [0, -w / 2, z, 1], [-t / 2, -w * 0.17, z, 0.3 * emS], [-t / 2, w * 0.17, z, 0.3 * emS],
      ]);
    }
    k.metal(OBSIDIAN, 0.95).light(1, 1, 0).side(sgn > 0 ? 1 : 0);
    k.loft(rings, { capA: true, rails: (j) => j !== 0 && j !== 3, hoops: (i) => i === 0 });
    const side = sgn > 0 ? 1 : 0;
    for (const e of [-1, 1]) {
      const pts = [0.03, 0.35, 0.7, 0.97].map((s) => {
        const w = 0.036 + 0.03 * Math.sin(PI * Math.min(1, s * 1.35) * 0.85) * (1 - s * 0.4) * (s > 0.8 ? Math.sqrt((1 - s) / 0.2) : 1);
        return [0, e * w / 2 * 0.85, sgn * lerp(H, HL, s)];
      });
      for (let i = 0; i < pts.length - 1; i++) gk.beam(pts[i], pts[i + 1], 0.026, 0.36, { side, bias: 0.01, white: 0.1 });
    }
    gk.sprite([0, 0, sgn * HL], 0.04, 0.5, { side, bias: 0.02, white: 0.6 });
  }
  gk.sprite([0, 0, 0], 0.04, 0.3, { side: 0.5, pulse: 1, bias: 0.03, white: 0.2 });
  return { geo: k.build(), glow: gk.build(), tris: k.triangles + gk.triangles };
}

/** Builders by weapon id. */
export const BUILDERS = { blade: buildBlade, hammer: buildHammer, gauntlet: buildGauntlet, shield: buildShield, blaster: buildBlaster, staff: buildStaff };

