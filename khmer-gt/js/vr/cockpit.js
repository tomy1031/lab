// js/vr/cockpit.js — The car from the driver's seat: tub, seat, doors, roof and roll cage, the car's own painted bonnet
// through the windscreen, dashboard with live display, wheel with shift lights and gloved hands, tracked hands in VR.
// Origin = the driver's eyes, -z = forward. Everything that never moves is merged by material (about 11 draw calls).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getCarbonTextures } from '../engine/textures.js';
import { getLoftedBodyGeometry, getPaintMaterial } from '../car/model.js';

const JOINT_NAMES = [
  'wrist',
  'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
  'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip',
  'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip',
  'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip',
  'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip',
];

const EYE = 1.12; // eyes above the car's floor plane (m)
const LED_OFF = new THREE.Color('#1a1f28');
const LED_ON = ['#27f56b', '#ffd43b', '#ff2233'].map((c) => new THREE.Color(c));
const LED_BRAKE = new THREE.Color('#ff1020');
const SPOT_OFF = new THREE.Color('#2a2216');
const SPOT_ON = new THREE.Color('#ffb020');

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _Y = new THREE.Vector3(0, 1, 0);

// Colour a part; low places in the cabin get less light
function tint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex), p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const l = 0.42 + 0.58 * THREE.MathUtils.smoothstep(p.getY(i), -0.95, -0.25);
    col[i * 3] = c.r * l; col[i * 3 + 1] = c.g * l; col[i * 3 + 2] = c.b * l;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Box with softened long edges, sitting where you say
function block(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, r = 0.018) {
  const sh = new THREE.Shape();
  const hw = w / 2 - r, hh = h / 2 - r;
  sh.moveTo(-hw, -h / 2); sh.lineTo(hw, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh);
  sh.lineTo(w / 2, hh); sh.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
  sh.lineTo(-hw, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh);
  sh.lineTo(-w / 2, -hh); sh.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 3 });
  g.translate(0, 0, -d / 2);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  return g.translate(x, y, z);
}

// Bar between two points
function bar(a, b, r, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_Y, d.clone().normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}

// Smooth shape pulled across the car: profile = [[y, z], ...], narrower or wider towards the far end via halfW(z)
function sweep(profile, halfW, bulge = 0) {
  const X = 14, pos = [], uv = [], idx = [];
  profile.forEach(([y, z], i) => {
    for (let k = 0; k <= X; k++) {
      const t = k / X * 2 - 1;
      pos.push(t * halfW(z), y - bulge * t * t, z + 0.10 * t * t * (z < -0.7 ? 1 : 0.4));
      uv.push(k / X * 2, i * 0.25);
    }
  });
  for (let i = 0; i < profile.length - 1; i++) for (let k = 0; k < X; k++) {
    const a = i * (X + 1) + k;
    idx.push(a, a + X + 1, a + 1, a + 1, a + X + 1, a + X + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildCabin(group) {
  const matte = [], metal = [];
  const M = (hex, g) => matte.push(tint(g, hex));
  const S = (hex, g) => metal.push(tint(g, hex));

  // Tub: floor, foot well, tail bulkhead
  M('#3a3d44', block(1.66, 0.05, 2.35, 0, -0.98, -0.27));
  M('#26282e', block(1.66, 0.6, 0.05, 0, -0.72, -1.02, 0.35));
  M('#2b2e35', block(1.5, 0.78, 0.05, 0, -0.62, 0.86));
  for (const x of [-0.09, 0.09]) S('#c9ced6', block(0.075, 0.13, 0.02, x, -0.8, -0.86, -0.4)); // pedals

  M('#15161a', block(1.62, 0.03, 0.75, 0, -0.42, -1.42)); // under the bonnet: no daylight through the gaps

  // Bucket seat: thigh bolsters, back, shoulder wings, belts
  M('#23252c', block(0.5, 0.12, 0.62, 0, -0.76, 0.12, 0.12, 0, 0, 0.05));
  for (const x of [-1, 1]) {
    M('#1b1c21', block(0.09, 0.2, 0.6, x * 0.27, -0.68, 0.1, 0.1, 0, x * -0.12, 0.04));
    M('#1b1c21', block(0.09, 0.56, 0.16, x * 0.27, -0.3, 0.42, -0.22, 0, x * 0.05, 0.04));
    M('#1b1c21', block(0.07, 0.24, 0.24, x * 0.2, 0.0, 0.42, 0, x * -0.3, 0, 0.03));
    M('#c4212e', block(0.055, 0.02, 0.42, x * 0.12, -0.67, 0.1, 0.14));
  }
  M('#23252c', block(0.5, 0.86, 0.1, 0, -0.28, 0.52, -0.2, 0, 0, 0.05));
  M('#c4212e', block(0.055, 0.02, 0.3, 0, -0.69, -0.02, 0.14));
  S('#d8dde4', block(0.09, 0.03, 0.09, 0, -0.665, 0.16, 0.1));

  // Doors: sill, panel, coloured insert, arm rest, pull strap
  for (const x of [-1, 1]) {
    M('#2c2f37', block(0.07, 0.7, 1.95, x * 0.765, -0.63, -0.22, 0, 0, x * -0.05, 0.03));
    M('#1d1f25', block(0.12, 0.05, 1.56, x * 0.755, -0.29, -0.12, 0, 0, 0, 0.022));
    M('#43474f', block(0.03, 0.26, 0.95, x * 0.715, -0.52, -0.1, 0, 0, x * -0.05, 0.012));
    M('#17181c', block(0.09, 0.05, 0.46, x * 0.69, -0.45, 0.0, 0, 0, 0, 0.02));
    M('#c4212e', block(0.02, 0.045, 0.2, x * 0.7, -0.36, -0.36, 0.25, 0, 0, 0.008));
    S('#aeb4bd', bar([x * 0.7, -0.9, 0.5], [x * 0.7, -0.42, -0.78], 0.02)); // door bar of the cage
    // Windscreen pillar, roof edge, cage along it
    M('#1b1d23', block(0.075, 0.075, 0.93, x * 0.735, 0.06, -0.66, -0.86, x * 0.1, 0, 0.025));
    M('#1b1d23', block(0.08, 0.06, 1.25, x * 0.66, 0.4, 0.28, 0, 0, 0, 0.022));
    S('#aeb4bd', bar([x * 0.63, -0.9, 0.62], [x * 0.6, 0.35, 0.6], 0.021));
    S('#aeb4bd', bar([x * 0.6, 0.35, 0.6], [x * 0.6, 0.35, -0.3], 0.019));
    S('#aeb4bd', bar([x * 0.6, 0.35, -0.3], [x * 0.71, -0.3, -0.92], 0.019));
    S('#aeb4bd', bar([x * 0.6, 0.35, 0.6], [x * -0.62, -0.6, 0.62], 0.019));
  }
  S('#aeb4bd', bar([-0.6, 0.35, 0.6], [0.6, 0.35, 0.6], 0.021));
  // Roof, screen header
  M('#22242b', block(1.3, 0.04, 1.2, 0, 0.44, 0.3));
  M('#17191e', block(1.3, 0.075, 0.09, 0, 0.405, -0.33, 0.3, 0, 0, 0.03));

  // Instrument hood, side pods with switches
  M('#1c1e24', block(0.39, 0.02, 0.15, 0, -0.1, -0.69, 0.1, 0, 0, 0.011));
  for (const x of [-1, 1]) {
    M('#1c1e24', block(0.024, 0.17, 0.15, x * 0.184, -0.185, -0.69, 0.1, 0, 0, 0.011));
    M('#24262d', block(0.24, 0.13, 0.05, x * 0.45, -0.405, -0.6, 0.35, x * -0.18, 0, 0.02));
    const row = x < 0 ? ['#d8262f', '#f0b429', '#e8ecf2'] : ['#2bb673', '#2f7fe0', '#e8ecf2'];
    row.forEach((c, k) => {
      S(c, block(0.026, 0.026, 0.022, x * (0.385 + k * 0.062), -0.385, -0.558 - k * 0.011, 0.35, 0, 0, 0.006));
      S('#cfd4dc', bar([x * (0.385 + k * 0.062), -0.432, -0.58 - k * 0.011], [x * (0.385 + k * 0.062), -0.422, -0.55 - k * 0.011], 0.0055, 6));
    });
    for (let k = 0; k < 4; k++) M('#0c0d10', block(0.17, 0.009, 0.02, x * 0.55, -0.296 - k * 0.016, -0.662 + k * 0.006, 0.3)); // vents
  }
  S('#4a4f58', bar([0, -0.26, -0.72], [0, -0.215, -0.5], 0.03, 12)); // steering column

  const cabin = new THREE.Mesh(mergeGeometries(matte.map(strip)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05, envMapIntensity: 0.55 }));
  const shiny = new THREE.Mesh(mergeGeometries(metal.map(strip)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.65, envMapIntensity: 0.8 }));
  // Dashboard in one sweep from the windscreen to the knees
  const tex = getCarbonTextures().map;
  const dash = new THREE.Mesh(
    sweep([[-0.33, -1.16], [-0.308, -1.04], [-0.298, -0.86], [-0.298, -0.72], [-0.32, -0.645], [-0.38, -0.612], [-0.47, -0.63], [-0.545, -0.7], [-0.585, -0.86]], (z) => 0.77, 0.03),
    new THREE.MeshStandardMaterial({ map: tex, color: '#8d95a3', roughness: 0.55, metalness: 0.15, envMapIntensity: 0.6, side: THREE.DoubleSide })
  );
  group.add(cabin, shiny, dash);
  return [cabin.material, dash.material];
}

function strip(g) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(a)) n.deleteAttribute(a);
  return n;
}

// Racing gloves closed round the rim at a quarter to three, sleeves running down to the lap
function buildGloves() {
  const parts = [];
  const P = (hex, g) => {
    const n = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex);
    const col = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) c.toArray(col, i);
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(strip(n));
  };
  for (const s of [-1, 1]) {
    const cx = s * 0.156;
    for (let f = 0; f < 4; f++) { // fingers wrap the rim from outside to behind
      const g = new THREE.TorusGeometry(0.032, 0.0112, 7, 12, Math.PI * 1.35);
      g.rotateX(Math.PI / 2);
      g.rotateY(s > 0 ? -0.5 : Math.PI * 0.5 + 0.35);
      const a = (f - 1.5) * 0.15;
      g.translate(cx * Math.cos(a) , 0.156 * Math.sin(a) + 0.004, 0.002);
      P(f % 2 ? '#c4212e' : '#b01c28', g);
    }
    const back = new THREE.SphereGeometry(0.046, 14, 10);
    back.scale(0.62, 1.05, 0.62);
    back.translate(s * 0.19, -0.012, 0.026);
    P('#c4212e', back);
    const thumb = new THREE.CapsuleGeometry(0.0125, 0.05, 4, 8);
    thumb.rotateZ(s * 0.45);
    thumb.translate(s * 0.147, 0.026, 0.034);
    P('#e9e4d8', thumb);
    P('#e9e4d8', bar([s * 0.197, -0.045, 0.04], [s * 0.207, -0.075, 0.062], 0.034, 12));
    P('#24262e', bar([s * 0.206, -0.072, 0.06], [s * 0.27, -0.33, 0.36], 0.042, 12));
  }
  return new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, envMapIntensity: 0.6 }));
}

export class GTCockpit {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'GTCockpit';
    this.group.visible = false;
    this._cabinMats = buildCabin(this.group);
    this._night = false;
    this.shell = null;
    this.shellKey = '';

    // Name strip across the top of the windscreen
    const sunCv = document.createElement('canvas');
    sunCv.width = 640; sunCv.height = 32;
    const sc = sunCv.getContext('2d');
    sc.fillStyle = '#0c1018';
    sc.fillRect(0, 0, 640, 32);
    sc.fillStyle = '#d4a84b';
    sc.fillRect(0, 29, 640, 3);
    sc.fillStyle = '#ffffff';
    sc.font = '900 20px "Orbitron", sans-serif';
    sc.textAlign = 'center';
    sc.textBaseline = 'middle';
    sc.fillText('KHMER GT', 320, 15);
    const sunTex = new THREE.CanvasTexture(sunCv);
    sunTex.colorSpace = THREE.SRGBColorSpace;
    const sunStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.058), new THREE.MeshBasicMaterial({ map: sunTex }));
    sunStrip.position.set(0, 0.375, -0.39);
    sunStrip.rotation.x = 0.6;
    this.group.add(sunStrip);

    // Steering wheel
    this.wheelGroup = new THREE.Group();
    this.wheelGroup.position.set(0, -0.235, -0.47);
    this.wheelGroup.rotation.x = -0.2; // leans back towards the driver
    this.group.add(this.wheelGroup);

    const parts = [];
    const W = (hex, g) => parts.push(strip(tintFlat(g, hex)));
    const rim = new THREE.TorusGeometry(0.156, 0.0165, 12, 48);
    const rp = rim.attributes.position;
    for (let i = 0; i < rp.count; i++) { const y = rp.getY(i); if (y < -0.1) rp.setY(i, -0.1 + (y + 0.1) * 0.55); } // flat bottom
    rim.computeVertexNormals();
    W('#26282f', rim);
    W('#ff2436', block(0.02, 0.04, 0.038, 0, 0.152, 0, 0, 0, 0, 0.004));
    W('#1a1c22', block(0.25, 0.078, 0.03, 0, -0.012, 0, 0, 0, 0, 0.02));
    W('#c2cad6', block(0.05, 0.1, 0.014, 0, -0.07, -0.006, 0, 0, 0, 0.012));
    for (const s of [-1, 1]) {
      W('#8f97a3', block(0.05, 0.03, 0.014, s * 0.132, 0.0, -0.004, 0, 0, 0, 0.008));
      W('#c2cad6', block(0.042, 0.1, 0.006, s * 0.108, 0.008, -0.034, 0, 0, s * 0.1, 0.012)); // paddles
      W(s < 0 ? '#ff2b3a' : '#00c8e0', bar([s * 0.097, 0.006, 0.014], [s * 0.097, 0.006, 0.024], 0.0095, 14));
      W(s < 0 ? '#f0b429' : '#2bb673', bar([s * 0.092, -0.03, 0.014], [s * 0.092, -0.03, 0.022], 0.0085, 14));
    }
    W('#e8b954', bar([0, -0.02, 0.014], [0, -0.02, 0.019], 0.019, 20));
    this.wheelGroup.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, envMapIntensity: 0.7 })));

    this.gloves = buildGloves();
    this.wheelGroup.add(this.gloves);

    // 9 shift lights along the top of the wheel's face
    this.leds = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0062, 10), new THREE.MeshBasicMaterial(), 9);
    for (let i = 0; i < 9; i++) {
      this.leds.setMatrixAt(i, _m.makeTranslation((i - 4) * 0.0165, 0.017, 0.0165));
      this.leds.setColorAt(i, LED_OFF);
    }
    this.leds.frustumCulled = false;
    this.wheelGroup.add(this.leds);
    this._ledKey = -1;

    // Lamps at the foot of the windscreen pillars: someone is beside you on that side
    this.spots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.017, 10, 8), new THREE.MeshBasicMaterial(), 2);
    [-1, 1].forEach((x, i) => {
      this.spots.setMatrixAt(i, _m.makeTranslation(x * 0.66, -0.245, -0.87));
      this.spots.setColorAt(i, SPOT_OFF);
    });
    this.spots.frustumCulled = false;
    this.group.add(this.spots);
    this._spotKey = 0;

    // Display
    this.dashCanvas = document.createElement('canvas');
    this.dashCanvas.width = 512;
    this.dashCanvas.height = 224;
    this.dashCtx = this.dashCanvas.getContext('2d');
    this.dashTex = new THREE.CanvasTexture(this.dashCanvas);
    this.dashTex.colorSpace = THREE.SRGBColorSpace;
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.144), new THREE.MeshBasicMaterial({ map: this.dashTex }));
    this.screen.position.set(0, -0.182, -0.655);
    this.screen.rotation.x = -0.14;
    this.group.add(this.screen);

    // Tracked hands: one instanced set of joints per hand
    const jointGeo = new THREE.SphereGeometry(0.011, 8, 8);
    this.handMeshes = [['#00f0ff', '#00a8c7'], ['#ffd05c', '#c98816']].map(([color, emissive]) => {
      const m = new THREE.InstancedMesh(jointGeo, new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 1, roughness: 0.2 }), JOINT_NAMES.length);
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    });

    this._lastDashUpdate = 0;
    this._note = null;
  }

  attachTo(parent) {
    parent.add(this.group);
  }

  // Bonnet, wings and tail of the car you picked, cut out of its real body
  setCar(spec) {
    if (this.shellKey === spec.id) return;
    this.shellKey = spec.id;
    if (this.shell) {
      this.group.remove(this.shell);
      this.shell.geometry.dispose();
      this.shell.material.dispose();
    }
    const src = getLoftedBodyGeometry(spec.bodyStyle).toNonIndexed();
    const p = src.attributes.position, n = src.attributes.normal, uv = src.attributes.uv;
    const pos = [], nor = [], tex = [];
    for (let i = 0; i < p.count; i += 3) {
      const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      if (z > -0.92 && z < 0.98) continue; // the cabin is here
      for (let k = i; k < i + 3; k++) {
        pos.push(p.getX(k), p.getY(k) - EYE, p.getZ(k) - 0.12);
        nor.push(n.getX(k), n.getY(k), n.getZ(k));
        tex.push(uv.getX(k), uv.getY(k));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    const mat = getPaintMaterial(spec);
    mat.envMapIntensity = 0.45; // seen this flat, full reflections would bleach the paint
    mat.clearcoat = 0.25;
    this.shell = new THREE.Mesh(g, mat);
    this.group.add(this.shell);
  }

  // A short message over the display (lap time, best lap, last lap)
  note(title, sub = '', secs = 2.6) {
    this._note = { title, sub, until: performance.now() + secs * 1000 };
  }

  update({ visible, car, steer = 0, totalLaps = 3, vrHands = null, isCyber = false, shake = 0, brakeNow = false, beside = 0 }) {
    this.group.visible = visible;
    if (!visible) return;

    // Kerbs and grass rattle the wheel and the display, never the view
    const jx = shake ? (Math.random() - 0.5) * 0.007 * shake : 0, jy = shake ? (Math.random() - 0.5) * 0.007 * shake : 0;
    this.wheelGroup.position.set(jx, -0.235 + jy, -0.47);
    this.wheelGroup.rotation.z = -steer * 1.15 + jx * 6;
    this.screen.position.set(jx * 0.5, -0.182 + jy * 0.5, -0.655);

    let tracked = false;
    for (let h = 0; h < 2; h++) {
      const xrHand = vrHands && vrHands[h];
      const mesh = this.handMeshes[h];
      const active = !!(xrHand && xrHand.userData.source?.hand && xrHand.joints);
      mesh.visible = active;
      if (!active) continue;
      tracked = true;
      for (let i = 0; i < JOINT_NAMES.length; i++) {
        const j = xrHand.joints[JOINT_NAMES[i]];
        _s.setScalar(j ? (JOINT_NAMES[i].endsWith('-tip') ? 1.28 : 1) : 0.0001);
        mesh.setMatrixAt(i, _m.compose(j ? j.position : _v.set(0, 0, 0), _q, _s));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.gloves.visible = !tracked;

    if (isCyber !== this._night) { // glow of the instruments, or you would sit in the dark
      this._night = isCyber;
      for (const m of this._cabinMats) m.emissive.set(isCyber ? '#0a1826' : '#000000');
      this.gloves.material.emissive.set(isCyber ? '#1d1619' : '#000000');
    }

    if (!car) return;
    const now = performance.now();
    const blink = Math.floor(now / 90) % 2 === 0;

    const lit = brakeNow ? (blink ? 100 : 0) : Math.max(0, Math.min(9, Math.floor((car.rpmNorm - 0.44) / 0.058) + 1));
    if (lit !== this._ledKey) {
      this._ledKey = lit;
      for (let i = 0; i < 9; i++) this.leds.setColorAt(i, lit === 100 ? LED_BRAKE : i < lit ? LED_ON[Math.floor(i / 3)] : LED_OFF);
      this.leds.instanceColor.needsUpdate = true;
    }
    if (beside !== this._spotKey) {
      this._spotKey = beside;
      this.spots.setColorAt(0, beside & 1 ? SPOT_ON : SPOT_OFF);
      this.spots.setColorAt(1, beside & 2 ? SPOT_ON : SPOT_OFF);
      this.spots.instanceColor.needsUpdate = true;
    }

    if (now - this._lastDashUpdate < 50) return;
    this._lastDashUpdate = now;
    this.drawDash(car, totalLaps, isCyber, brakeNow, blink, now);
  }

  drawDash(car, totalLaps, isCyber, brakeNow, blink, now) {
    const c = this.dashCtx;
    const W = 512, H = 224;
    c.textBaseline = 'middle';

    if (this._note && now < this._note.until) {
      c.fillStyle = '#0a0e16';
      c.fillRect(0, 0, W, H);
      c.strokeStyle = '#d4a84b';
      c.lineWidth = 6;
      c.strokeRect(5, 5, W - 10, H - 10);
      c.textAlign = 'center';
      c.fillStyle = '#ffd56a';
      c.font = '900 54px "Orbitron", "Noto Sans JP", sans-serif';
      c.fillText(this._note.title, W / 2, this._note.sub ? 84 : 114, W - 40);
      if (this._note.sub) {
        c.fillStyle = '#ffffff';
        c.font = '800 44px "Orbitron", "Noto Sans JP", sans-serif';
        c.fillText(this._note.sub, W / 2, 156, W - 40);
      }
      this.dashTex.needsUpdate = true;
      return;
    }

    const alarm = brakeNow && blink;
    c.fillStyle = alarm ? '#7c0a14' : isCyber ? '#040c18' : '#090d14';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = brakeNow ? '#ff2638' : isCyber ? '#00f0ff' : '#d4a84b';
    c.lineWidth = brakeNow ? 10 : 4;
    c.strokeRect(4, 4, W - 8, H - 8);

    // RPM Bar
    const barW = W - 40;
    c.fillStyle = '#19202e';
    c.fillRect(20, 18, barW, 20);
    const g = c.createLinearGradient(20, 0, 20 + barW, 0);
    g.addColorStop(0, '#27f56b');
    g.addColorStop(0.7, '#ffd43b');
    g.addColorStop(1, '#ff2638');
    c.fillStyle = g;
    c.fillRect(20, 18, Math.min(1, car.rpmNorm) * barW, 20);

    // Everything sits a little to the right: from the seat the wheel hides the left edge
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.font = '900 72px "Orbitron", sans-serif';
    c.fillText(String(car.kmh), 288, 108, 176);
    c.font = '700 18px sans-serif';
    c.fillStyle = '#8b99ad';
    c.fillText('KM/H', 288, 154);

    // Gear Indicator
    c.fillStyle = '#141c2a';
    c.fillRect(388, 58, 100, 104);
    c.strokeStyle = isCyber ? '#ff1f7a' : '#d92b3a';
    c.lineWidth = 3;
    c.strokeRect(388, 58, 100, 104);
    c.fillStyle = car.boosting ? '#00f0ff' : '#ffd447';
    c.font = '900 72px "Orbitron", sans-serif';
    c.fillText(car.gear === 0 ? 'R' : String(car.gear), 438, 112);

    // Position, lap, ERS charge
    c.fillStyle = '#ffd56a';
    c.font = '900 54px "Orbitron", sans-serif';
    c.fillText(`P${car.position}`, 146, 86, 92);
    c.fillStyle = '#d8e0ec';
    c.font = '700 20px "Orbitron", sans-serif';
    c.fillText(`LAP ${car.lap}/${totalLaps}`, 146, 128, 100);
    c.fillStyle = '#152436';
    c.fillRect(98, 148, 96, 14);
    c.fillStyle = car.boosting ? '#ff2a85' : '#00e5ff';
    c.fillRect(98, 148, 96 * car.ers, 14);

    if (brakeNow) {
      c.textAlign = 'center';
      c.fillStyle = '#ffffff';
      c.font = '900 34px "Noto Sans JP", sans-serif';
      c.fillText('ブレーキ！', 288, 192);
    }
    this.dashTex.needsUpdate = true;
  }
}

function tintFlat(g, hex) {
  const n = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex);
  const col = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) c.toArray(col, i);
  n.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return n;
}
