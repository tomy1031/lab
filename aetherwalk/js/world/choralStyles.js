// js/world/choralStyles.js — Distinct Heroine (Mina) & Younger Sister (Towa) variants
// built on Polyfork's CC BY 4.0 Choral Star Girl (char_girl.glb).
// Applies per-instance vertex-color remapping (preserving natural skin & facial features)
// plus lightweight bone-attached 3D outfit silhouettes (capelet, overskirt, headband vs scarf, satchel, side ribbon).
import * as THREE from 'three';

let artRef = null;
/** 髪飾りや衣装も、体と同じ塗りのマテリアルで作る */
export function setStyleArt(art) { artRef = art; }

export const CHORAL_VARIANTS = {
  // Heroine: Mina (older sister, ~1.60m tall — sunlit honey-blonde, ivory & coral-rose dress, shoulder capelet, floral circlet)
  char_mina: { base: 'char_girl', style: 'mina', baseScale: 1.32 },
  // Younger Sister: Towa (~1.45m tall — warm chestnut hair, sky-azure tunic & navy skirt, breeze scarf, satchel, side ribbon bow)
  char_towa: { base: 'char_girl', style: 'towa', baseScale: 1.19 },
};

const PALETTES = {
  mina: {
    hairShadow: 0xb87e2e,
    hairHighlight: 0xf8d986,
    brow: 0x9e6c2c,
    irisLight: 0x2fa884,
    irisDark: 0x1a6852,
    shirtMain: 0xfff5e4,       // Warm sunlit ivory-cream blouse & sleeves
    shirtAccent: 0xd14b62,     // Rose-coral woven bodice vest
    shirtTrim: 0xf4c85d,       // Sunlit gold collar & waist trim
    skirtMain: 0xd44f65,       // Coral-rose blossom skirt
    skirtAccent: 0xffd262,     // Shimmering gold star/waist motif
    skirtHem: 0xfae7bc,        // Warm cream-gold lace hem
    boots: 0x6f4127,           // Warm chestnut adventurer knee-boots
    bootCuff: 0xf5e2be,        // Cream-gold top boot cuffs
    cape: 0xc63f58,
    capeTrim: 0xf7cf68,
    overskirt: 0xfaf0d7,
    sash: 0xe66478,
    gold: 0xffd566,
    blossom: 0xff8fa3,
    gem: 0x4de6b8,
  },
  towa: {
    hairShadow: 0x3d2217,
    hairHighlight: 0x7d4c35,
    brow: 0x4a2a1d,
    irisLight: 0x2f98f0,
    irisDark: 0x1a5cb4,
    shirtMain: 0x45a0dc,       // Fresh cerulean sky-azure tunic
    shirtCuff: 0xf7fbff,       // Crisp snow-white cuffs & sailor collar
    skirtMain: 0x2a457a,       // Deep royal navy-indigo pleated skirt
    skirtAccent: 0x7ceeff,     // Bright mint-aqua star/waist motif
    skirtHem: 0xf2f8ff,        // Crisp white pleated hem stripe
    shoes: 0x2c3754,           // Deep navy short adventurer shoes
    socks: 0xf4f8fc,           // Snow-white knee socks
    sockStripe: 0x55b8ee,      // Sky-blue sock band
    scarf: 0xfff8ec,           // Cream-white breeze scarf
    scarfStripe: 0x59c7f5,     // Sky-cyan scarf tail stripe
    belt: 0x7c4e2a,            // Warm leather adventurer belt
    satchel: 0x8f5931,         // Healer's herb/medicine pouch
    satchelFlap: 0xf4e4c8,
    ribbon: 0x52c8f7,          // Cheerful sky-cyan side ribbon bow
    ribbonInner: 0xe6f8ff,
    gold: 0xffd866,
  },
};

function makeMat(hex, opts = {}) {
  if (artRef) return artRef.figure({ color: hex, emissive: opts.emissive || 0x000000, side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide });
  return new THREE.MeshLambertMaterial({
    color: hex,
    emissive: opts.emissive || 0x000000,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    fog: true,
  });
}

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

const _tmp = new THREE.Color();
const _cA = new THREE.Color();
const _cB = new THREE.Color();

function recolorMeshVertices(mesh, mapFn) {
  if (!mesh || !mesh.geometry) return;
  const oldCol = mesh.geometry.getAttribute('color');
  const pos = mesh.geometry.getAttribute('position');
  if (!oldCol || !pos) return;

  // Clone geometry so the base char_girl.glb asset (used by Mio etc.) stays untouched
  mesh.geometry = mesh.geometry.clone();
  const count = pos.count;
  const out = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    _tmp.fromBufferAttribute(oldCol, i);
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    mapFn(_tmp, x, y, z);
    out[i * 3] = _tmp.r;
    out[i * 3 + 1] = _tmp.g;
    out[i * 3 + 2] = _tmp.b;
  }
  mesh.geometry.setAttribute('color', new THREE.BufferAttribute(out, 3));
}

function setShaded(target, hex, shade) {
  _cA.setHex(hex);
  target.setRGB(
    clamp01(_cA.r * shade),
    clamp01(_cA.g * shade),
    clamp01(_cA.b * shade),
  );
}

function buildStarMesh(radius, depth, hex) {
  const g = new THREE.Group();
  const mat = makeMat(hex, { emissive: 0x332408 });
  const a = new THREE.Mesh(new THREE.OctahedronGeometry(radius, 0), mat);
  a.scale.set(1.0, 1.0, depth / radius);
  const b = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.85, 0), mat);
  b.rotation.z = Math.PI / 4;
  b.scale.set(1.0, 1.0, depth / radius);
  g.add(a, b);
  return g;
}

function buildMinaOutfit(bones, P) {
  // 1. Sleek Heroine Shoulder Mantle + Sunlit Gold Brooch (attached to Spine2 — drapes above elbows with zero arm clip)
  if (bones.Spine2) {
    const capeGroup = new THREE.Group();
    capeGroup.name = 'outfit-mina-capelet';

    // Open-front sculpted shoulder shawl draping gracefully across shoulders & upper back
    const mantle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.106, 0.220, 0.23, 14, 1, true, Math.PI * 0.28, Math.PI * 1.44),
      makeMat(P.cape, { doubleSide: true }),
    );
    mantle.position.set(0, 0.032, -0.032);
    capeGroup.add(mantle);

    // Gold embroidered bottom hem on shoulder mantle
    const capeTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.214, 0.226, 0.026, 14, 1, true, Math.PI * 0.28, Math.PI * 1.44),
      makeMat(P.capeTrim, { doubleSide: true }),
    );
    capeTrim.position.set(0, -0.088, -0.032);
    capeGroup.add(capeTrim);

    // Warm cream collar trim sitting neatly below chin
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.086, 0.015, 6, 16),
      makeMat(P.shirtMain),
    );
    collar.rotation.x = Math.PI / 2 + 0.14;
    collar.position.set(0, 0.128, -0.024);
    capeGroup.add(collar);

    // Golden star brooch + emerald healer gem at front collarbone
    const brooch = buildStarMesh(0.030, 0.013, P.gold);
    brooch.position.set(0, 0.114, 0.074);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 0), makeMat(P.gem, { emissive: 0x104030 }));
    gem.position.set(0, 0.114, 0.088);
    capeGroup.add(brooch, gem);

    bones.Spine2.add(capeGroup);
  }

  // 2. Graceful Long Layered Heroine Over-Skirt + Coral-Gold Waist Sash Bow (attached to Hips)
  if (bones.Hips) {
    const skirtGroup = new THREE.Group();
    skirtGroup.name = 'outfit-mina-overskirt';

    // Split front ivory-cream over-skirt tucked neatly under golden belt, revealing coral-rose inner skirt in front
    const over = new THREE.Mesh(
      new THREE.CylinderGeometry(0.126, 0.228, 0.29, 14, 1, true, Math.PI * 0.18, Math.PI * 1.64),
      makeMat(P.overskirt, { doubleSide: true }),
    );
    over.position.set(0, -0.062, -0.008);
    skirtGroup.add(over);

    // Coral-gold embroidered trim along the long overskirt hem
    const overTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.222, 0.234, 0.028, 14, 1, true, Math.PI * 0.18, Math.PI * 1.64),
      makeMat(P.capeTrim, { doubleSide: true }),
    );
    overTrim.position.set(0, -0.208, -0.008);
    skirtGroup.add(overTrim);

    // Golden waist sash belt
    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(0.120, 0.015, 6, 18),
      makeMat(P.gold),
    );
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.0, 0.92, 1.0);
    belt.position.set(0, 0.085, -0.005);
    skirtGroup.add(belt);

    // Flowing coral-rose ribbon bow & twin tails tucked right onto the back of the belt
    const bowMat = makeMat(P.sash, { doubleSide: true });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 6), bowMat);
    knot.position.set(0, 0.082, -0.118);
    skirtGroup.add(knot);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.042, 0.020), bowMat);
      loop.position.set(side * 0.048, 0.086, -0.126);
      loop.rotation.set(0.12, side * -0.26, side * 0.20);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.20, 0.014), bowMat);
      tail.position.set(side * 0.038, -0.012, -0.155);
      tail.rotation.set(-0.20, side * -0.15, side * -0.16);
      skirtGroup.add(loop, tail);
    }

    bones.Hips.add(skirtGroup);
  }

  // 3. Delicate Gold & Sunlit Blossom Headband Wreath (attached to Head — seated snugly on crown)
  if (bones.Head) {
    const headGroup = new THREE.Group();
    headGroup.name = 'outfit-mina-circlet';

    // Slender gold headband resting naturally across her golden hair
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.132, 0.010, 6, 20, Math.PI * 1.06),
      makeMat(P.gold, { emissive: 0x2a1d06 }),
    );
    band.position.set(0, 0.084, -0.028);
    band.rotation.set(0.18, 0, -Math.PI * 0.03);
    headGroup.add(band);

    // Blossom flower + golden star cluster tucked neatly on her right temple
    const flower = new THREE.Group();
    flower.position.set(-0.106, 0.178, 0.008);
    flower.rotation.set(0.15, -0.4, 0.45);
    const petalMat = makeMat(P.blossom);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), petalMat);
      p.scale.set(1.0, 0.6, 1.0);
      p.position.set(Math.cos(a) * 0.024, 0, Math.sin(a) * 0.024);
      flower.add(p);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 5), makeMat(P.gold, { emissive: 0x332206 }));
    center.position.y = 0.008;
    flower.add(center);
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), makeMat(P.shirtMain));
    bud.position.set(0.038, 0.004, -0.018);
    flower.add(bud);
    headGroup.add(flower);

    bones.Head.add(headGroup);
  }
}

function buildTowaOutfit(bones, P) {
  // 1. Lively Cream-White & Sky-Cyan Knotted Breeze Scarf (attached to Spine2)
  if (bones.Spine2) {
    const scarfGroup = new THREE.Group();
    scarfGroup.name = 'outfit-towa-scarf';

    const scarfMat = makeMat(P.scarf, { doubleSide: true });
    const stripeMat = makeMat(P.scarfStripe, { doubleSide: true });

    // Trim cozy scarf collar sitting neatly below her chin
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.019, 7, 16), scarfMat);
    wrap.rotation.x = Math.PI / 2 + 0.12;
    wrap.scale.set(1.05, 1.0, 0.9);
    wrap.position.set(0, 0.132, -0.018);
    scarfGroup.add(wrap);

    // Cheerful front knot
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.027, 7, 6), scarfMat);
    knot.scale.set(1.15, 0.85, 0.9);
    knot.position.set(0.016, 0.112, 0.084);
    scarfGroup.add(knot);

    // Two lively asymmetric fluttering scarf tails in front
    const tailL = new THREE.Group();
    tailL.position.set(0.042, 0.052, 0.098);
    tailL.rotation.set(-0.16, 0.12, 0.24);
    tailL.add(new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.125, 0.015), scarfMat));
    const stL = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.024, 0.017), stripeMat);
    stL.position.y = -0.040;
    tailL.add(stL);
    scarfGroup.add(tailL);

    const tailR = new THREE.Group();
    tailR.position.set(-0.020, 0.040, 0.096);
    tailR.rotation.set(-0.14, -0.1, -0.32);
    tailR.add(new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.150, 0.015), scarfMat));
    const stR = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.026, 0.017), stripeMat);
    stR.position.y = -0.052;
    tailR.add(stR);
    scarfGroup.add(tailR);

    bones.Spine2.add(scarfGroup);
  }

  // 2. Adventurer's Leather Belt, Mini Front Apron & Healer's Herb Satchel Pouch (attached to Hips)
  if (bones.Hips) {
    const hipGroup = new THREE.Group();
    hipGroup.name = 'outfit-towa-satchel';

    const beltMat = makeMat(P.belt);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.014, 6, 18), beltMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.0, 0.92, 1.0);
    belt.position.set(0, 0.090, -0.005);
    hipGroup.add(belt);

    // Brass belt buckle in front
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.030, 0.018), makeMat(P.gold));
    buckle.position.set(0, 0.090, 0.106);
    hipGroup.add(buckle);

    // Cute crisp white mini-apron front panel with sky-cyan bottom trim (lets starry navy skirt shine on sides!)
    const apron = new THREE.Mesh(
      new THREE.CylinderGeometry(0.116, 0.162, 0.165, 8, 1, true, -Math.PI * 0.18, Math.PI * 0.36),
      makeMat(P.scarf, { doubleSide: true }),
    );
    apron.position.set(0, 0.002, -0.004);
    hipGroup.add(apron);
    const apronTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.160, 0.166, 0.022, 8, 1, true, -Math.PI * 0.18, Math.PI * 0.36),
      makeMat(P.scarfStripe, { doubleSide: true }),
    );
    apronTrim.position.set(0, -0.082, -0.004);
    hipGroup.add(apronTrim);

    // Warm leather healer's satchel pouch on her right hip (she nursed you for a year!)
    const pouch = new THREE.Group();
    pouch.position.set(-0.142, 0.015, 0.022);
    pouch.rotation.set(0.08, -0.25, -0.18);
    pouch.add(new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.094, 0.084), makeMat(P.satchel)));
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.046, 0.090), makeMat(P.satchelFlap));
    flap.position.set(-0.004, 0.025, 0);
    const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), makeMat(P.gold));
    clasp.position.set(-0.038, 0.004, 0);
    pouch.add(flap, clasp);
    hipGroup.add(pouch);

    bones.Hips.add(hipGroup);
  }

  // 3. Cheerful Sky-Cyan Side Ribbon Bow + Golden Star Hairpin (attached to Head — tucked snugly into hair)
  if (bones.Head) {
    const bowGroup = new THREE.Group();
    bowGroup.name = 'outfit-towa-ribbon';
    bowGroup.position.set(0.112, 0.172, -0.022);
    bowGroup.rotation.set(0.18, 0.45, -0.48);
    bowGroup.scale.setScalar(0.88);

    const ribMat = makeMat(P.ribbon, { doubleSide: true });
    const innerMat = makeMat(P.ribbonInner, { doubleSide: true });

    // Double-loop ribbon bow
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.054, 0.026), ribMat);
      loop.position.set(side * 0.052, 0.012, 0);
      loop.rotation.z = side * 0.24;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.030), innerMat);
      trim.position.set(side * 0.052, 0.012, 0.002);
      trim.rotation.z = side * 0.24;
      bowGroup.add(loop, trim);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.115, 0.014), ribMat);
      tail.position.set(side * 0.030, -0.062, -0.008);
      tail.rotation.z = side * -0.26;
      bowGroup.add(tail);
    }

    // Golden star hairpin right at the bow knot
    const star = buildStarMesh(0.028, 0.015, P.gold);
    star.position.set(0, 0.006, 0.020);
    bowGroup.add(star);

    bones.Head.add(bowGroup);
  }
}

/**
 * Apply Mina (heroine) or Towa (younger sister) colors & 3D outfit accessories
 * to a cloned `char_girl.glb` (Choral Star Girl) instance.
 */
export function applyChoralStyle(model, styleName) {
  const P = PALETTES[styleName];
  if (!model || !P) return;

  const bones = {};
  model.traverse((obj) => {
    if (obj.isBone || obj.type === 'Bone' || obj.name === 'Head' || obj.name === 'Spine2' || obj.name === 'Hips' || obj.name === 'Neck') {
      if (obj.name) bones[obj.name] = obj;
    }
    if (!obj.isMesh) return;

    // Give each skinned mesh its own material clone so variants stay independent
    if (obj.material) {
      obj.material = Array.isArray(obj.material) ? obj.material.map((m) => m.clone()) : obj.material.clone();
    }

    const name = obj.name || '';
    if (name === 'garment-hair') {
      _cA.setHex(P.hairShadow);
      _cB.setHex(P.hairHighlight);
      recolorMeshVertices(obj, (c) => {
        const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
        const t = clamp01((lum - 0.36) / 0.30);
        c.copy(_cA).lerp(_cB, t);
      });
    } else if (name === 'garment-shirt') {
      if (styleName === 'mina') {
        recolorMeshVertices(obj, (c, x, y) => {
          const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
          const shade = clamp01(lum / 0.90) * 0.45 + 0.58;
          const inTorso = Math.abs(x) < 0.114;
          if (inTorso && y < 0.692) {
            setShaded(c, P.shirtTrim, shade);
          } else if (inTorso && y >= 0.825 && y < 0.858) {
            setShaded(c, P.shirtTrim, shade);
          } else if (inTorso && y < 0.835) {
            setShaded(c, P.shirtAccent, shade);
          } else {
            setShaded(c, P.shirtMain, shade);
          }
        });
      } else {
        // Towa: sky-azure tunic with crisp white cuffs & sailor collar
        recolorMeshVertices(obj, (c, x, y) => {
          const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
          const shade = clamp01(lum / 0.90) * 0.45 + 0.58;
          const isCuff = Math.abs(x) >= 0.30;
          const isCollar = y >= 0.895 && Math.abs(x) < 0.14;
          setShaded(c, (isCuff || isCollar) ? P.shirtCuff : P.shirtMain, shade);
        });
      }
    } else if (name === 'garment-skirt') {
      recolorMeshVertices(obj, (c, x, y) => {
        const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
        const shade = clamp01(lum / 0.86) * 0.42 + 0.60;
        const isOriginalBlueAccent = (c.b - c.r) > 0.08;
        if (isOriginalBlueAccent) {
          setShaded(c, P.skirtAccent, shade);
        } else if (y < 0.466) {
          setShaded(c, P.skirtHem, shade);
        } else {
          setShaded(c, P.skirtMain, shade);
        }
      });
    } else if (name === 'body') {
      recolorMeshVertices(obj, (c, x, y, z) => {
        // 1. Keep skin tones untouched above calves/ankles; recolor footwear/socks cleanly on lower legs!
        if (y < 0.275) {
          const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
          const shade = clamp01(lum / 0.82) * 0.38 + 0.64;
          if (styleName === 'mina') {
            if (y < 0.215) setShaded(c, P.boots, shade);
            else if (y < 0.252) setShaded(c, P.bootCuff, shade);
          } else {
            if (y < 0.105) setShaded(c, P.shoes, shade);
            else if (y >= 0.252) setShaded(c, P.sockStripe, shade);
            else setShaded(c, P.socks, shade);
          }
          return;
        }
        // 2. Match scalp hair-cap (#8a6733) to new hair shadow color
        if (y > 0.96 && z < 0.04 && c.r > 0.42 && c.r < 0.65 && c.g > 0.28 && c.g < 0.50 && c.b < 0.28) {
          c.setHex(P.hairShadow);
          return;
        }
        // 3. Match eyebrows (#af8055) at y≈1.11..1.125
        if (y >= 1.10 && y <= 1.135 && z > 0.03 && c.r > 0.58 && c.r < 0.78 && c.g > 0.40 && c.g < 0.58 && c.b < 0.42) {
          c.setHex(P.brow);
          return;
        }
        // 4. Eye irises (#3577be & #1d4f93) at y≈1.07..1.11
        if (y >= 1.07 && y <= 1.11 && z > 0.04 && (c.b - c.r) > 0.15) {
          c.setHex(c.b > 0.65 ? P.irisLight : P.irisDark);
        }
      });
    }
  });

  if (styleName === 'mina') buildMinaOutfit(bones, P);
  else if (styleName === 'towa') buildTowaOutfit(bones, P);
}
