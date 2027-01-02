// js/car/model.js — Commercial-grade sculpted parametric lofted 3D GT Supercar models
// Engineered for Meta Quest 3S (72fps): merged & cached geometries cut draw calls by ~75% (~14 draw calls/car).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  getCarbonTextures,
  getCarLiveryTexture,
  getContactShadowTexture,
  getGlowTexture,
} from '../engine/textures.js';

const geoCache = new Map();
function cachedGeo(key, fn) {
  if (geoCache.has(key)) return geoCache.get(key);
  const g = fn();
  geoCache.set(key, g);
  return g;
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Convert geometry to clean non-indexed pos+normal+uv before merging
function normGeo(g) {
  const ni = g.index ? g.toNonIndexed() : g.clone();
  if (!ni.attributes.normal) ni.computeVertexNormals();
  if (!ni.attributes.uv) {
    const cnt = ni.attributes.position.count;
    ni.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
  }
  // Keep only position, normal, uv so mergeGeometries never fails
  for (const attr of Object.keys(ni.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') ni.deleteAttribute(attr);
  }
  return ni;
}

// 1. Sculpted Smooth Lofted GT Body Shell (solid front & rear caps, correct outward winding!)
export function getLoftedBodyGeometry(style) {
  return cachedGeo(`body_${style}`, () => {
    const isHyper = style === 'hyper' || style === 'cyber';
    const isRally = style === 'rally';
    const isRoadster = style === 'roadster';

    const L = isHyper ? 4.72 : 4.52;
    const baseHalfW = isHyper ? 1.04 : 0.99;
    const zSteps = 26;
    const ringProfile = [
      [-0.90, 0.00],
      [-1.00, 0.24],
      [-1.02, 0.56],
      [-0.95, 0.84],
      [-0.78, 0.97],
      [-0.42, 0.95],
      [ 0.00, 0.98],
      [ 0.42, 0.95],
      [ 0.78, 0.97],
      [ 0.95, 0.84],
      [ 1.02, 0.56],
      [ 1.00, 0.24],
      [ 0.90, 0.00],
    ];
    const R = ringProfile.length;

    const positions = [];
    const uvs = [];
    const indices = [];

    for (let iz = 0; iz <= zSteps; iz++) {
      const t = iz / zSteps;
      const z = (t - 0.5) * L;

      const frontTaper = 0.74 + 0.26 * smoothstep(0.0, 0.16, t);
      const rearTaper = 1.0 - 0.09 * smoothstep(0.88, 1.0, t);
      const frontHaunch = Math.exp(-Math.pow((t - 0.22) / 0.11, 2)) * 0.055;
      const waistPinch = -Math.exp(-Math.pow((t - 0.50) / 0.13, 2)) * (isHyper ? 0.085 : 0.045);
      const rearHaunch = Math.exp(-Math.pow((t - 0.78) / 0.12, 2)) * (isHyper ? 0.085 : 0.06);
      const halfW = baseHalfW * frontTaper * rearTaper * (1 + frontHaunch + waistPinch + rearHaunch);

      const y0 = 0.21 + 0.04 * smoothstep(0.85, 1.0, t) - 0.02 * (1 - smoothstep(0, 0.1, t));
      const deckH = isHyper ? 0.56 : isRally ? 0.68 : 0.61;
      const noseDrop = (1 - smoothstep(0.0, 0.24, t)) * (isHyper ? 0.30 : 0.24);
      const archF = Math.exp(-Math.pow((t - 0.22) / 0.10, 2)) * 0.085;
      const archR = Math.exp(-Math.pow((t - 0.78) / 0.12, 2)) * (isHyper ? 0.12 : 0.09);
      const tailRise = smoothstep(0.70, 0.96, t) * (isRoadster ? 0.05 : 0.11);
      const yTop = y0 + Math.max(0.14, deckH - noseDrop + archF + archR + tailRise);

      for (let ir = 0; ir < R; ir++) {
        const [px, py] = ringProfile[ir];
        const cornerCurve = (1 - Math.abs(px)) < 0.35 && t < 0.08 ? (0.08 - t) * 1.15 * Math.pow(Math.abs(px), 2) : 0;
        const rearCornerCurve = (1 - Math.abs(px)) < 0.35 && t > 0.92 ? -(t - 0.92) * 0.95 * Math.pow(Math.abs(px), 2) : 0;
        const x = px * halfW;

        let localLift = 0;
        if (ir >= 5 && ir <= 7 && t > 0.06 && t < 0.36) {
          localLift = -0.045 * Math.sin(((t - 0.06) / 0.30) * Math.PI);
        }
        if ((ir === 3 || ir === 4 || ir === 8 || ir === 9) && (Math.abs(t - 0.22) < 0.13 || Math.abs(t - 0.78) < 0.14)) {
          localLift += 0.032;
        }

        const y = y0 + py * (yTop - y0) + localLift;
        positions.push(x, y, z + cornerCurve + rearCornerCurve);
        uvs.push(ir / (R - 1), t);
      }

      if (iz < zSteps) {
        for (let ir = 0; ir < R - 1; ir++) {
          const a = iz * R + ir;
          const b = a + 1;
          const c = a + R;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    // Properly wound outward-facing front (-Z) and rear (+Z) end caps
    const addCap = (ringStart, isRear) => {
      let cx = 0, cy = 0, cz = 0;
      for (let ir = 0; ir < R; ir++) {
        cx += positions[(ringStart + ir) * 3];
        cy += positions[(ringStart + ir) * 3 + 1];
        cz += positions[(ringStart + ir) * 3 + 2];
      }
      const centerIdx = positions.length / 3;
      positions.push(cx / R, cy / R, cz / R);
      uvs.push(0.5, isRear ? 0.99 : 0.01);
      for (let ir = 0; ir < R - 1; ir++) {
        const a = ringStart + ir;
        const b = ringStart + ir + 1;
        // Ring goes clockwise looking from +Z (rear): left-bottom -> top -> right-bottom.
        // So outward normal for +Z (rear) needs CCW: (center, b, a); for -Z (front): (center, a, b).
        if (isRear) indices.push(centerIdx, b, a);
        else indices.push(centerIdx, a, b);
      }
      // Close bottom sill edge between last and first point
      const first = ringStart;
      const last = ringStart + R - 1;
      if (isRear) indices.push(centerIdx, first, last);
      else indices.push(centerIdx, last, first);
    };
    addCap(0, false);
    addCap(zSteps * R, true);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
}

// 2. Sculpted Teardrop Glass Canopy
function getCanopyGeometry(style) {
  return cachedGeo(`canopy_${style}`, () => {
    const isHyper = style === 'hyper' || style === 'cyber';
    const isRally = style === 'rally';
    const isRoadster = style === 'roadster';

    const zStart = isHyper ? -1.08 : isRoadster ? -0.92 : -0.98;
    const zEnd = isRoadster ? -0.05 : isHyper ? 1.55 : isRally ? 1.48 : 1.62;
    const peakH = isHyper ? 1.12 : isRally ? 1.32 : isRoadster ? 1.09 : 1.21;
    const baseH = isHyper ? 0.72 : 0.78;
    const maxW = isHyper ? 0.74 : isRally ? 0.80 : 0.78;

    const zSteps = 14;
    const rSteps = 10;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let iz = 0; iz <= zSteps; iz++) {
      const t = iz / zSteps;
      const z = zStart + t * (zEnd - zStart);
      const wProfile = isRoadster
        ? 0.85 + 0.15 * Math.sin(t * Math.PI)
        : Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.14);
      const hw = maxW * Math.max(0.32, wProfile);

      let hNorm;
      if (isRoadster) hNorm = Math.sin(t * Math.PI * 0.85);
      else if (isRally) hNorm = smoothstep(0, 0.25, t) * (1 - 0.85 * smoothstep(0.68, 1.0, t));
      else hNorm = Math.pow(Math.sin(Math.pow(t, 0.78) * Math.PI), 0.72);
      const yArch = (peakH - baseH) * hNorm;

      for (let ir = 0; ir <= rSteps; ir++) {
        const s = ir / rSteps;
        const ang = (s - 0.5) * Math.PI;
        const x = Math.sin(ang) * hw;
        const y = baseH + Math.pow(Math.cos(ang), 0.65) * yArch;
        positions.push(x, y, z);
        uvs.push(s, t);
      }
      if (iz < zSteps) {
        const stride = rSteps + 1;
        for (let ir = 0; ir < rSteps; ir++) {
          const a = iz * stride + ir, b = a + 1, c = a + stride, d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
}

function tinted(g, hex, dim = 1) {
  const n = normGeo(g), c = new THREE.Color(hex).multiplyScalar(dim), cnt = n.attributes.position.count;
  const col = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) c.toArray(col, i * 3);
  n.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return n;
}

// 3. One mesh per wheel (tyre, rim, brake disc by vertex colour) and one for the four calipers
function getWheelGeometry(side, rimColor) {
  return cachedGeo(`wheel_${side}_${rimColor}`, () => {
    const tire = new THREE.LatheGeometry([
      [0.245, -0.155], [0.338, -0.155], [0.366, -0.128], [0.372, -0.1], [0.372, 0.1], [0.366, 0.128], [0.338, 0.155], [0.245, 0.155],
    ].map(([x, y]) => new THREE.Vector2(x, y)), 26);
    tire.rotateZ(Math.PI / 2);
    const parts = [tinted(tire, '#1a1b1f')];
    const barrel = new THREE.CylinderGeometry(0.25, 0.25, 0.25, 20, 1, true);
    barrel.rotateZ(Math.PI / 2);
    parts.push(tinted(barrel, rimColor, 0.35));
    const lip = new THREE.TorusGeometry(0.243, 0.014, 6, 26);
    lip.rotateY(Math.PI / 2);
    lip.translate(side * 0.142, 0, 0);
    parts.push(tinted(lip, rimColor));
    const hub = new THREE.CylinderGeometry(0.05, 0.06, 0.12, 12);
    hub.rotateZ(Math.PI / 2);
    hub.translate(side * 0.06, 0, 0);
    parts.push(tinted(hub, rimColor, 0.8));
    for (let i = 0; i < 5; i++) for (const sgn of [-0.14, 0.14]) {
      const a = (i / 5) * Math.PI * 2 + sgn;
      const spk = new THREE.BoxGeometry(0.032, 0.23, 0.026);
      spk.rotateX(a);
      spk.translate(side * 0.095, Math.cos(a) * 0.135, Math.sin(a) * 0.135);
      parts.push(tinted(spk, rimColor));
    }
    const rotor = new THREE.CylinderGeometry(0.195, 0.195, 0.024, 18);
    rotor.rotateZ(Math.PI / 2);
    rotor.translate(side * 0.015, 0, 0);
    parts.push(tinted(rotor, '#8b9098', 0.8));
    return mergeGeometries(parts, false);
  });
}

// 4. Cached Merged Static Carbon Aero Kit per style (1 draw call for splitter, diffuser, rear grille, canards, skirts, wheel arches!)
function getCarbonAeroGeometry(style) {
  return cachedGeo(`carbon_aero_${style}`, () => {
    const isHyper = style === 'hyper' || style === 'cyber';
    const bodyW = isHyper ? 2.08 : 1.98;
    const bodyL = isHyper ? 4.72 : 4.52;
    const parts = [];
    const addBox = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      parts.push(normGeo(g));
    };

    // Front splitter & intake grille
    addBox(bodyW * 1.04, 0.05, 0.54, 0, 0.18, -bodyL * 0.48);
    addBox(bodyW * 0.62, 0.22, 0.16, 0, 0.31, -bodyL * 0.485);

    // Solid sculpted rear carbon fascia panel (between taillights + diffuser)
    addBox(bodyW * 0.88, 0.36, 0.18, 0, 0.52, bodyL * 0.475);
    addBox(bodyW * 0.90, 0.24, 0.26, 0, 0.29, bodyL * 0.485);

    // Side skirts, front dive canards, inner wheel arch wells
    for (const sx of [-1, 1]) {
      addBox(0.16, 0.06, 2.26, sx * (bodyW * 0.49), 0.20, 0.02);
      addBox(0.16, 0.025, 0.34, sx * (bodyW * 0.48), 0.34, -bodyL * 0.43, 0, 0, sx * 0.26);
      // Dark inner wheel well liners (eliminates bright gaps around wheels)
      for (const wz of [-1.36, 1.34]) {
        const well = new THREE.CylinderGeometry(0.41, 0.41, 0.36, 14, 1, false, 0, Math.PI);
        well.rotateZ(Math.PI / 2);
        well.rotateX(Math.PI / 2);
        well.translate(sx * (bodyW * 0.44), 0.38, wz);
        parts.push(normGeo(well));
      }
    }

    // Quad exhaust pipes
    for (const sx of [-0.42, -0.28, 0.28, 0.42]) {
      const pipe = new THREE.CylinderGeometry(0.048, 0.052, 0.24, 10);
      pipe.rotateX(Math.PI / 2);
      pipe.translate(sx, 0.30, bodyL * 0.50);
      parts.push(normGeo(pipe));
    }

    return mergeGeometries(parts, false);
  });
}

// Rear license plate badge texture ("KHMER GT")
function getPlateTexture() {
  return cachedGeo('plate_tex', () => {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const c = cv.getContext('2d');
    c.fillStyle = '#0e131d';
    c.fillRect(0, 0, 256, 64);
    c.strokeStyle = '#d4a84b';
    c.lineWidth = 5;
    c.strokeRect(3, 3, 250, 58);
    c.fillStyle = '#ffffff';
    c.font = '900 32px "Orbitron", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('KHMER GT', 128, 34);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

export function getPaintMaterial(carSpec, overrideColors = null, raceNumber = '07') {
  const isCyber = carSpec.bodyStyle === 'cyber';
  return new THREE.MeshPhysicalMaterial({
    map: getCarLiveryTexture(carSpec, overrideColors?.color || carSpec.color, overrideColors?.accent || carSpec.accent, raceNumber),
    metalness: isCyber ? 0.7 : 0.35,
    roughness: isCyber ? 0.18 : 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
    shadowSide: THREE.DoubleSide, // the shell has no floor: without this its shadow has a hole
  });
}

// Drawn for its shadow only, while you sit inside the car
const ghostMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });

// 13 draw calls near, 11 from afar: everything that shares a material is one mesh per body style
export function buildCarModel(carSpec, overrideColors = null, raceNumber = '07') {
  const root = new THREE.Group();
  const accentColor = overrideColors?.accent || carSpec.accent;
  const style = carSpec.bodyStyle || 'coupe';
  const isCyber = style === 'cyber';
  const isHyper = style === 'hyper' || isCyber;
  const bodyW = isHyper ? 2.08 : 1.98;
  const bodyL = isHyper ? 4.72 : 4.52;

  const paintMat = getPaintMaterial(carSpec, overrideColors, raceNumber);
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.35,
    roughness: 0.25,
    emissive: isCyber ? accentColor : '#000000',
    emissiveIntensity: isCyber ? 1.8 : 0,
  });
  const carbonMat = new THREE.MeshStandardMaterial({ map: getCarbonTextures().map, color: '#5a6270', metalness: 0.3, roughness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0a1220', metalness: 0.4, roughness: 0.05, envMapIntensity: 1.7 });
  const headLightMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: isCyber ? '#00f0ff' : '#eef7ff', emissiveIntensity: isCyber ? 2.4 : 0.9, roughness: 0.06 });
  const brakeLightMat = new THREE.MeshStandardMaterial({ color: '#5a050c', emissive: '#ff1626', emissiveIntensity: 1.1, roughness: 0.15 });

  // Grounded AO Contact Shadow
  const shadowPlane = new THREE.Mesh(
    cachedGeo('ao_shadow_plane', () => new THREE.PlaneGeometry(2.65, 5.35)),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.85,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  shadowPlane.renderOrder = 3;
  root.add(shadowPlane);

  const chassis = new THREE.Group();
  root.add(chassis);

  // Paint: body shell and roof
  const paint = new THREE.Mesh(cachedGeo(`paint_${style}`, () => {
    const parts = [normGeo(getLoftedBodyGeometry(style))];
    if (style !== 'roadster') {
      const g = new THREE.SphereGeometry(0.68, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
      g.scale(0.92, 0.36, isHyper ? 1.38 : 1.48);
      const uv = g.attributes.uv, gp = g.attributes.position; // straight down onto the livery: the centre stripe runs over the roof
      for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + gp.getX(i) * 0.24, 0.5 + gp.getZ(i) / bodyL);
      g.translate(0, isHyper ? 0.90 : style === 'rally' ? 1.09 : 0.99, isHyper ? 0.08 : 0.14);
      parts.push(normGeo(g));
    }
    return mergeGeometries(parts, false);
  }), paintMat);
  paint.castShadow = true;
  chassis.add(paint);

  chassis.add(new THREE.Mesh(getCanopyGeometry(style), glassMat));

  // Wing
  const wingH = isHyper || style === 'gt3' ? 0.36 : style === 'rally' ? 0.28 : 0.18;
  const wingW = bodyW * (style === 'gt3' || isHyper ? 1.06 : 0.94);
  const wingY = 0.84 + wingH;
  const wingZ = bodyL * 0.44;
  const wingParts = () => {
    const parts = [];
    const blade = new THREE.BoxGeometry(wingW, 0.045, 0.34);
    blade.rotateX(0.11);
    blade.translate(0, wingY, wingZ);
    parts.push(normGeo(blade));
    for (const sx of [-0.44, 0.44]) {
      const py = new THREE.BoxGeometry(0.045, wingH + 0.06, 0.22);
      py.rotateX(-0.18);
      py.translate(sx, 0.82 + wingH * 0.5, wingZ - 0.04);
      parts.push(normGeo(py));
    }
    if (style === 'gt3' || isHyper) {
      const sc = new THREE.BoxGeometry(0.24, 0.11, 0.58);
      sc.translate(0, isHyper ? 1.14 : 1.24, 0.12);
      parts.push(normGeo(sc));
    }
    return parts;
  };

  // Carbon: splitter, diffuser, skirts, arches, wing, roll hoops
  chassis.add(new THREE.Mesh(cachedGeo(`carbon_${style}`, () => {
    const parts = [getCarbonAeroGeometry(style)];
    if (!isCyber) parts.push(...wingParts());
    if (style === 'roadster') for (const x of [-0.36, 0.36]) {
      const hoop = new THREE.TorusGeometry(0.15, 0.032, 10, 18, Math.PI);
      hoop.translate(x, 0.86, 0.42);
      parts.push(normGeo(hoop));
    }
    return mergeGeometries(parts, false);
  }), carbonMat));

  // Accent colour: front lip, diffuser strakes, mirrors, wing endplates, shark fin
  chassis.add(new THREE.Mesh(cachedGeo(`accent_trim_${style}`, () => {
    const parts = isCyber ? wingParts() : [];
    const lip = new THREE.BoxGeometry(bodyW * 1.05, 0.022, 0.06);
    lip.translate(0, 0.19, -bodyL * 0.535);
    parts.push(normGeo(lip));
    for (const dx of [-0.55, -0.22, 0.22, 0.55]) {
      const st = new THREE.BoxGeometry(0.03, 0.19, 0.30);
      st.translate(dx, 0.28, bodyL * 0.495);
      parts.push(normGeo(st));
    }
    for (const sx of [-1, 1]) {
      const ep = new THREE.BoxGeometry(0.04, 0.24, 0.44);
      ep.translate(sx * wingW * 0.5, wingY - 0.02, wingZ);
      parts.push(normGeo(ep));
      const mir = new THREE.SphereGeometry(0.082, 8, 6);
      mir.scale(1.35, 0.72, 1.1);
      mir.translate(sx * 0.98, 0.87, -0.52);
      parts.push(normGeo(mir));
    }
    if (style === 'gt3' || isHyper) {
      const fin = new THREE.BoxGeometry(0.03, 0.24, 1.10);
      fin.rotateX(-0.18);
      fin.translate(0, isHyper ? 1.04 : 1.12, 0.98);
      parts.push(normGeo(fin));
    }
    return mergeGeometries(parts, false);
  }), accentMat));

  // Lights
  chassis.add(new THREE.Mesh(cachedGeo(`hl_${style}`, () => mergeGeometries([-0.66, 0.66].map((sx) => {
    const g = new THREE.BoxGeometry(0.4, 0.05, 0.11);
    g.rotateY(sx * 0.24);
    g.rotateZ(-sx * 0.10);
    g.translate(sx, 0.54, -bodyL * 0.455);
    return normGeo(g);
  }), false)), headLightMat));
  chassis.add(new THREE.Mesh(cachedGeo(`tl_${style}`, () => {
    const parts = [-0.60, 0.60].map((sx) => normGeo(new THREE.BoxGeometry(0.52, 0.078, 0.09).translate(sx, 0.68, bodyL * 0.485)));
    parts.push(normGeo(new THREE.BoxGeometry(bodyW * 0.72, 0.036, 0.06).translate(0, 0.68, bodyL * 0.492)));
    return mergeGeometries(parts, false);
  }), brakeLightMat));
  const haloMat = new THREE.MeshBasicMaterial({ map: getGlowTexture('#ff1828'), transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
  chassis.add(new THREE.Mesh(cachedGeo(`halo_${style}`, () => mergeGeometries([-0.60, 0.60].map((sx) =>
    normGeo(new THREE.PlaneGeometry(1.25, 0.62).translate(sx, 0.68, bodyL * 0.52))), false)), haloMat));

  const plate = new THREE.Mesh(
    cachedGeo('plate_geo', () => new THREE.PlaneGeometry(0.52, 0.13)),
    new THREE.MeshBasicMaterial({ map: getPlateTexture() })
  );
  plate.position.set(0, 0.49, bodyL * 0.498 + 0.005);
  chassis.add(plate);

  // ERS Boost Flames
  const flameMat = new THREE.MeshBasicMaterial({
    color: isCyber ? '#00f0ff' : '#4ecbff', transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const flameMesh = new THREE.Mesh(cachedGeo('flame_twin', () => mergeGeometries([-0.35, 0.35].map((x) => {
    const a = new THREE.ConeGeometry(0.13, 1.05, 8);
    a.rotateX(Math.PI / 2);
    a.translate(x, 0.30, bodyL * 0.51 + 0.52);
    return normGeo(a);
  }), false)), flameMat);
  flameMesh.visible = false;
  chassis.add(flameMesh);

  if (isCyber) {
    const underglow = new THREE.Mesh(
      cachedGeo('cyber_glow_plane', () => new THREE.PlaneGeometry(2.55, 5.2)),
      new THREE.MeshBasicMaterial({
        map: getGlowTexture(accentColor), transparent: true, opacity: 0.62, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.055;
    chassis.add(underglow);
  }

  // Wheels
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.42 });
  const wheels = [];
  const frontPivots = [];
  const wheelCoords = [
    { x: -bodyW * 0.465, z: -1.36, front: true },
    { x: bodyW * 0.465, z: -1.36, front: true },
    { x: -bodyW * 0.475, z: 1.34, front: false },
    { x: bodyW * 0.475, z: 1.34, front: false },
  ];
  for (const wc of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wc.x, 0.37, wc.z);
    root.add(pivot);
    if (wc.front) frontPivots.push(pivot);
    const wheel = new THREE.Mesh(getWheelGeometry(Math.sign(wc.x), carSpec.wheelColor || '#cfd4dc'), wheelMat);
    pivot.add(wheel);
    wheels.push(wheel);
  }
  const calipers = new THREE.Mesh(
    cachedGeo(`calipers_${isHyper}`, () => mergeGeometries(wheelCoords.map((wc) =>
      normGeo(new THREE.BoxGeometry(0.085, 0.155, 0.095).translate(wc.x + Math.sign(wc.x) * 0.03, 0.41, wc.z + 0.145))), false)),
    new THREE.MeshStandardMaterial({ color: carSpec.caliperColor || '#d92b3a', metalness: 0.35, roughness: 0.3 })
  );
  root.add(calipers);

  let inside = false;
  return {
    root,
    chassis,
    wheels,
    frontPivots,
    brakeLightMat,
    flameMat,
    // Sitting inside: the cockpit draws its own bonnet and tail, this model only keeps throwing its shadow
    setInteriorMode(on) {
      if (on === inside) return;
      inside = on;
      for (const o of [...root.children, ...chassis.children]) if (o !== chassis && o !== paint) o.visible = !on;
      paint.material = on ? ghostMat : paintMat;
      flameMesh.visible = false;
    },
    // Small parts nobody can see from far away
    setNear(near) {
      if (inside) return;
      plate.visible = calipers.visible = near;
    },
    setVisualState({ steer = 0, wheelSpin = 0, brake = 0, roll = 0, pitch = 0, boost = false }) {
      for (const p of frontPivots) p.rotation.y = -steer * 0.42;
      for (const w of wheels) w.rotation.x -= wheelSpin;
      chassis.rotation.z = roll;
      chassis.rotation.x = pitch;
      const braking = brake > 0.15;
      brakeLightMat.emissiveIntensity = braking ? 4.2 : 1.0;
      haloMat.opacity = braking ? 0.95 : 0.28;
      flameMesh.visible = boost && !inside;
      if (boost) flameMesh.scale.set(1, 1, 0.85 + Math.random() * 0.55);
    },
  };
}
