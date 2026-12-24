// race/racers/chassis.js — the karts: body, wheels, steering wheel, lamps, springs.
//   buildChassis(c, { noWheel }) → { group, wheels[FL, FR, RL, RR], pivots[2], wheelR[4], exhausts[], rearWheels[], frontWheels[], steer, seat, … }
// Kart space: +z forward, +y up, +x to the kart's left. The model, assets/racers/karts/<id>.glb, comes from tools/blender/karts
// (all measurements are in it); a racer whose file is not loaded gets the plain kart further down.
//   seat    where the driver sits and holds on: { hips (bottom of the pelvis), back (angle of the seat back, negative leans back), width,
//           wheel: { center, radius, tilt (rotation.x of the wheel's plane; positive = the top leans away from the driver) }, pedals: { left, right } }
//   steer   the turning steering wheel (null for the plain kart and when VR draws its own): an object at the wheel's centre as the driver
//           sees it, x = right, y = top, z = towards the driver. steer.rotation.z > 0 turns left. Hands can be put into it.
//   exhausts[], exhaustR[]    pipe mouths and their radii
//   carriers[4]              what carries each wheel: move carriers[i].position.y and wishbones and springs follow
//   setSuspension([fl, fr, rl, rr])  the same in metres from rest, up = positive
//   setLamps(brake, boost)   0…1: brake lamps light up, exhausts, tail lamps and light lines glow in a boost
//   setLook({ rainbow, ghost, flash, time }) = look(…)  star-power colours, see-through, white flash
//   setLod(level)            0 near, 1 far
//   part(name)               an extra moving part of this kart (Kart.bone() in the model script), or null
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { part, merge, paint } from '../../engine/util.js';
import { has, cloneModel } from '../../engine/assets.js';
import { CHARACTERS } from './roster.js';
import { kartMaterial, glassMaterial, paintUniforms, LAMP } from './paint.js';

const G = {
  hi: new THREE.SphereGeometry(1, 28, 20),
  sphere: new THREE.SphereGeometry(1, 18, 12),
  lo: new THREE.SphereGeometry(1, 10, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  rbox: new RoundedBoxGeometry(1, 1, 1, 3, 0.2),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 22),
  cone: new THREE.ConeGeometry(1, 1, 18),
  torus: new THREE.TorusGeometry(1, 0.18, 10, 32),
};

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(1, 1, 1);
const Z = new THREE.Vector3(0, 0, 1), YUP = new THREE.Vector3(0, 1, 0);
// a capsule limb from a to b
function limb(a, b, r, color) {
  _a.set(...a); _b.set(...b);
  const len = _a.distanceTo(_b);
  const g = new THREE.CapsuleGeometry(r, Math.max(0.01, len), 5, 12);
  _q.setFromUnitVectors(YUP, _b.clone().sub(_a).normalize());
  _m.compose(_a.clone().add(_b).multiplyScalar(0.5), _q, _s.set(1, 1, 1));
  g.applyMatrix4(_m);
  return paint(g, color);
}
const E = (color, c, r, rot = [0, 0, 0]) => part(G.hi, color, c, rot, r); // a smooth ellipsoid
const glowCol = (hex, k = 3) => new THREE.Color(hex).multiplyScalar(k);

// materials: the toy look plus a soft rim light, so the characters read clearly against any course
const RIM = { color: new THREE.Color('#fff4ff'), k: 0.38 };
function addRim(m, k = RIM.k) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = { value: RIM.color };
    sh.uniforms.rimK = { value: k };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor; uniform float rimK;')
      .replace('#include <opaque_fragment>', `{ float rimF = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight += rimColor * rimK * rimF * rimF * rimF; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dd-rim';
  return m;
}
const matCache = new Map();
function charMaterial(opts = {}) {
  const key = JSON.stringify(opts);
  if (!matCache.has(key)) {
    const m = addRim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05, ...opts }));
    m.userData.shared = true;
    matCache.set(key, m);
  }
  return matCache.get(key);
}
let glowMat = null;
function glowMaterial() {
  if (!glowMat) { glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); glowMat.userData.shared = true; }
  return glowMat;
}

function starPath(ctx, x, y, r, pts = 5, inner = 0.46, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = rot + Math.PI / 2 + (i * Math.PI) / pts, rr = i % 2 ? r * inner : r;
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------------------------------------
// kart
const WHEEL_R = 0.4;
function wheelGeometry(c, rear) {
  const r = rear ? WHEEL_R * 1.08 : WHEEL_R, w = rear ? 0.42 : 0.34;
  const parts = [
    part(G.cyl, '#26262e', [0, 0, 0], [0, 0, Math.PI / 2], [r * 0.98, w, r * 0.98]),
    part(G.torus, '#33333d', [0, 0, 0], [0, Math.PI / 2, 0], [r * 0.86, r * 0.86, w * 2.5]),
    part(G.cyl, '#3a3d4c', [0, 0, 0], [0, 0, Math.PI / 2], [r * 0.6, w + 0.02, r * 0.6]),
    part(G.torus, c.kart2, [0, 0, 0], [0, Math.PI / 2, 0], [r * 0.58, r * 0.58, w * 3.2]),
    part(G.cyl, '#e8ebf5', [0, 0, 0], [0, 0, Math.PI / 2], [r * 0.18, w + 0.07, r * 0.18]),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(part(G.box, c.kart2, [0, Math.cos(a) * r * 0.33, Math.sin(a) * r * 0.33], [a, 0, 0], [w + 0.05, r * 0.5, r * 0.12]));
  }
  return merge(parts);
}

function chassisParts(c, noWheel = false) {
  const k = c.kart, k2 = c.kart2, dark = '#2a2d3a', metal = '#c4cad8', chrome = '#e8ecf5';
  return [
    part(G.rbox, dark, [0, 0.42, 0.05], [0, 0, 0], [1.3, 0.16, 2.35]),
    E(k, [0, 0.62, 0.0], [0.84, 0.37, 1.3]),
    E(k, [0, 0.58, 0.95], [0.62, 0.3, 0.64], [0.12, 0, 0]),
    E(k2, [0, 0.79, 0.62], [0.3, 0.1, 0.42], [0.2, 0, 0]),                 // a stripe over the nose
    limb([0.72, 0.42, 1.4], [-0.72, 0.42, 1.4], 0.17, k2),                   // front bumper
    E(k2, [0.8, 0.52, 0.05], [0.3, 0.24, 0.86]), E(k2, [-0.8, 0.52, 0.05], [0.3, 0.24, 0.86]),
    E(c.accent, [0.82, 0.7, 0.05], [0.24, 0.07, 0.66]), E(c.accent, [-0.82, 0.7, 0.05], [0.24, 0.07, 0.66]),
    // seat with a headrest
    part(G.rbox, dark, [0, 0.95, -0.62], [-0.22, 0, 0], [0.9, 0.75, 0.18]),
    part(G.rbox, dark, [0, 0.72, -0.35], [0, 0, 0], [0.8, 0.14, 0.6]),
    part(G.rbox, k2, [0, 1.36, -0.66], [-0.22, 0, 0], [0.5, 0.18, 0.14]),
    // steering wheel (left out when VR draws its own, turning wheel)
    ...(noWheel ? [] : [
      part(G.torus, '#1d1f29', [0, 1.1, 0.44], [-1.0, 0, 0], [0.24, 0.24, 0.24]),
      part(G.cyl, '#1d1f29', [0, 0.9, 0.55], [-1.0, 0, 0], [0.04, 0.45, 0.04]),
      part(G.cyl, k, [0, 1.1, 0.44], [Math.PI / 2 - 1.0, 0, 0], [0.07, 0.05, 0.07]),
    ]),
    // engine, intake and exhausts
    part(G.rbox, metal, [0, 0.74, -1.02], [0, 0, 0], [0.84, 0.44, 0.44]),
    part(G.rbox, dark, [0, 1.0, -1.02], [0, 0, 0], [0.62, 0.12, 0.32]),
    part(G.cyl, chrome, [0, 1.1, -0.98], [0, 0, 0], [0.12, 0.12, 0.12]),
    part(G.cyl, chrome, [0.24, 0.75, -1.3], [Math.PI / 2 - 0.35, 0, 0], [0.095, 0.44, 0.095]),
    part(G.cyl, chrome, [-0.24, 0.75, -1.3], [Math.PI / 2 - 0.35, 0, 0], [0.095, 0.44, 0.095]),
    part(G.cyl, '#1a1a22', [0.24, 0.82, -1.5], [Math.PI / 2 - 0.35, 0, 0], [0.07, 0.04, 0.07]),
    part(G.cyl, '#1a1a22', [-0.24, 0.82, -1.5], [Math.PI / 2 - 0.35, 0, 0], [0.07, 0.04, 0.07]),
    // spoiler
    part(G.rbox, k2, [0, 1.28, -1.22], [0.08, 0, 0], [1.5, 0.08, 0.4]),
    part(G.rbox, k, [0.66, 1.26, -1.22], [0, 0, 0], [0.07, 0.26, 0.46]),
    part(G.rbox, k, [-0.66, 1.26, -1.22], [0, 0, 0], [0.07, 0.26, 0.46]),
    part(G.box, dark, [0.3, 1.08, -1.2], [0, 0, 0], [0.06, 0.32, 0.12]),
    part(G.box, dark, [-0.3, 1.08, -1.2], [0, 0, 0], [0.06, 0.32, 0.12]),
    // fenders
    E(k, [0.72, 0.72, 0.82], [0.27, 0.12, 0.43]), E(k, [-0.72, 0.72, 0.82], [0.27, 0.12, 0.43]),
    E(k, [0.74, 0.8, -0.82], [0.28, 0.1, 0.42]), E(k, [-0.74, 0.8, -0.82], [0.28, 0.1, 0.42]),
  ];
}
function kartGlowParts() {
  return [
    E(glowCol('#fff6d0', 2.2), [0.36, 0.66, 1.32], [0.1, 0.07, 0.05], [0.3, 0, 0]),
    E(glowCol('#fff6d0', 2.2), [-0.36, 0.66, 1.32], [0.1, 0.07, 0.05], [0.3, 0, 0]),
    part(G.box, glowCol('#ff3b5c', 2.4), [0.3, 0.82, -1.245], [0, 0, 0], [0.14, 0.06, 0.02]),
    part(G.box, glowCol('#ff3b5c', 2.4), [-0.3, 0.82, -1.245], [0, 0, 0], [0.14, 0.06, 0.02]),
  ];
}

// the character's emblem: one shared atlas, placed on the nose, both sides and the top of the wing
const EMBLEM_IDS = CHARACTERS.map((c) => c.id);
let emblemMat = null;
function emblemMaterial() {
  if (emblemMat) return emblemMat;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const ctx = cv.getContext('2d');
  CHARACTERS.forEach((c, i) => {
    const ox = (i % 4) * 128 + 64, oy = Math.floor(i / 4) * 128 + 64;
    ctx.save(); ctx.translate(ox, oy);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(0, -54, 0, 54); g.addColorStop(0, c.accent); g.addColorStop(1, c.kart);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 53, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    emblemGlyph(ctx, c.id);
    ctx.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  emblemMat = addRim(new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0.2);
  emblemMat.userData.shared = true;
  return emblemMat;
}
function emblemGlyph(ctx, id) {
  const fill = (...fns) => { for (const f of fns) { ctx.beginPath(); f(); ctx.fill(); } };
  const disc = (x, y, r) => () => ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.beginPath();
  if (id === 'luna') { // a crescent with a star in its arms
    ctx.arc(0, 0, 38, 0.5, Math.PI * 2 - 1.1); ctx.quadraticCurveTo(-14, -6, 33, 18); ctx.fill();
    starPath(ctx, 17, -6, 15, 5, 0.45, Math.PI); ctx.fill();
  } else if (id === 'bolt') { ctx.moveTo(8, -38); ctx.lineTo(-20, 6); ctx.lineTo(-2, 6); ctx.lineTo(-10, 38); ctx.lineTo(20, -8); ctx.lineTo(2, -8); ctx.closePath(); ctx.fill(); }
  else if (id === 'chili') { // a chilli pepper
    ctx.moveTo(18, -22); ctx.bezierCurveTo(36, 4, 12, 34, -34, 34); ctx.bezierCurveTo(-8, 22, -10, 0, -6, -16); ctx.quadraticCurveTo(6, -30, 18, -22); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -24); ctx.quadraticCurveTo(8, -38, 22, -38); ctx.stroke();
  } else if (id === 'garu') { // two horns, one broken, and a flower between them
    ctx.moveTo(-10, 28); ctx.bezierCurveTo(-44, 20, -40, -14, -28, -34); ctx.bezierCurveTo(-28, -8, -18, 4, -6, 8); ctx.closePath(); ctx.fill();
    fill(() => { ctx.moveTo(10, 28); ctx.bezierCurveTo(34, 24, 38, 6, 36, -8); ctx.lineTo(28, -2); ctx.lineTo(22, -10); ctx.bezierCurveTo(22, 2, 16, 6, 6, 8); ctx.closePath(); });
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; fill(disc(Math.cos(a) * 9, -22 + Math.sin(a) * 9, 6.5)); }
  } else if (id === 'abuku') { // a goldfish blowing bubbles
    ctx.ellipse(6, 8, 22, 15, 0, 0, Math.PI * 2); ctx.fill();
    fill(() => { ctx.moveTo(-12, 8); ctx.quadraticCurveTo(-24, -12, -38, -8); ctx.quadraticCurveTo(-28, 8, -38, 24); ctx.quadraticCurveTo(-24, 28, -12, 8); }, disc(24, -20, 7), disc(33, -34, 4.5));
  } else if (id === 'doron') { // a bent top hat over a smile
    ctx.moveTo(-32, 0); ctx.lineTo(32, 0); ctx.lineTo(32, 7); ctx.lineTo(-32, 7); ctx.closePath(); ctx.fill();
    fill(() => { ctx.moveTo(-19, 0); ctx.quadraticCurveTo(-16, -22, -24, -38); ctx.lineTo(16, -40); ctx.quadraticCurveTo(14, -20, 19, 0); ctx.closePath(); });
    ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 12, 18, 0.35, Math.PI - 0.35); ctx.stroke();
  } else if (id === 'popo') { // a dandelion clock
    for (let i = 0; i < 9; i++) { const a = Math.PI * 0.72 + (i / 8) * Math.PI * 1.56, x = Math.cos(a), y = Math.sin(a); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x * 6, -8 + y * 6); ctx.lineTo(x * 25, -8 + y * 25); ctx.stroke(); fill(disc(x * 27, -8 + y * 27, 5)); }
    fill(disc(0, -8, 8)); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, 20, 0, 40); ctx.stroke();
  } else { // goro: a stone face, two eyes and a moss cap
    ctx.roundRect ? ctx.roundRect(-30, -30, 60, 62, 16) : ctx.rect(-30, -30, 60, 62); ctx.fill();
    ctx.fillStyle = CHARACTERS.find((c) => c.id === id)?.kart || '#c8342b'; fill(disc(-13, -2, 7), disc(13, -2, 7), () => ctx.rect(-14, 16, 28, 6));
  }
}
function emblemGeometry(c) {
  const i = EMBLEM_IDS.indexOf(c.id), col = i % 4, row = Math.floor(i / 4);
  // [position, facing, radius, turned upside down (the wing's top is read from behind)]
  const at = [
    [[0, 0.74, 1.36], [0, 0.56, 0.83], 0.19, false],
    [[0.0, 1.335, -1.2], [0, 1, -0.08], 0.17, true],
    [[1.105, 0.52, 0.05], [1, 0, 0], 0.17, false],
    [[-1.105, 0.52, 0.05], [-1, 0, 0], 0.17, false],
  ];
  const geos = at.map(([p, n, r, flip]) => {
    const g = new THREE.CircleGeometry(r, 28);
    if (flip) g.rotateZ(Math.PI);
    _q.setFromUnitVectors(Z, _b.set(...n).normalize());
    _m.compose(_a.set(...p), _q, _s.set(1, 1, 1)); g.applyMatrix4(_m);
    const uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, (col + uv.getX(j)) / 4, 1 - (row + 1 - uv.getY(j)) / 2);
    return g;
  });
  for (const g of geos) paint(g, '#ffffff');
  return merge(geos);
}

// ---------------------------------------------------------------------------------------------
// a kart from its model
export const kartFile = (id) => `racers/karts/${id}.glb`;
const CORNERS = ['FL', 'FR', 'RL', 'RR'];

function modelChassis(path, { noWheel }) {
  const group = cloneModel(path).getObjectByName('kart'), info = group.userData;
  group.removeFromParent(); group.name = 'chassis';
  const node = {}; // names lose their dots on the way in (GLTFLoader): exhaust.L → exhaustL
  group.traverse((o) => { node[o.name] = o; });
  const at = (n, dflt) => (node[n] ? node[n].position.clone() : dflt ? new THREE.Vector3(...dflt) : null);

  // one material for the near and the far mesh, with this kart's own lamps and looks
  const u = paintUniforms(), src = node.near.material, body = kartMaterial(src.map, src.normalMap, u);
  const meshes = { near: node.near, glass: node.glass, far: node.far };
  for (const [name, m] of Object.entries(meshes)) {
    if (!m) continue;
    m.material = name === 'glass' ? glassMaterial(u) : body;
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 2.3); // measured once, by hand: three.js would skin every vertex for it
    m.castShadow = name !== 'glass'; m.receiveShadow = name !== 'glass';
  }
  if (meshes.glass) meshes.glass.renderOrder = 2;

  const carriers = CORNERS.map((q) => node['pivot' + q]), wheels = CORNERS.map((q) => node['wheel' + q]);
  const rest = carriers.map((p) => p.position.y), arms = CORNERS.map((q) => node['arm' + q]), springs = CORNERS.map((q) => node['spring' + q]);
  const armL = CORNERS.map((q) => info.arm?.[q[0]] || 0), spr = CORNERS.map((q) => info.spring?.[q[0]] || [1, 0]);
  const spins = Object.entries(info.spin || {}).map(([n, [axis, ratio]]) => ({ o: node[n.replace(/\W/g, '')], axis, ratio })).filter((s) => s.o);
  // wishbones and springs hang on to their wheels, fans turn with the back wheels, whoever moves those
  const follow = () => {
    for (let i = 0; i < 4; i++) {
      const dy = carriers[i].position.y - rest[i];
      if (arms[i]) arms[i].rotation.z = (i % 2 ? -1 : 1) * Math.asin(Math.max(-0.7, Math.min(0.7, dy / armL[i])));
      if (springs[i]) springs[i].scale.y = Math.max(0.45, 1 - (dy * spr[i][1]) / spr[i][0]);
    }
    for (const s of spins) s.o.rotation[s.axis] = wheels[2].rotation.x * s.ratio;
  };
  group.updateMatrixWorld = function (force) { follow(); THREE.Object3D.prototype.updateMatrixWorld.call(this, force); };

  const W = CORNERS.map((q) => info.wheels[q]), contact = (i) => new THREE.Vector3(carriers[i].position.x, 0.1, carriers[i].position.z);
  if (noWheel) node.steer.scale.setScalar(1e-4);
  const pipes = Object.keys(node).filter((n) => n.startsWith('exhaust')).sort(), exhausts = pipes.map((n) => at(n));
  const hips = node.seathips, w = info.wheel;
  const lamps = u.lamps.value;
  let level = 0;
  const car = {
    group, wheels, pivots: carriers.slice(0, 2), carriers, wheelR: W.map((q) => q.R), wheelW: W.map((q) => q.W), exhausts, exhaustR: pipes.map((n) => node[n].userData.r || 0.12),
    frontWheels: [contact(0), contact(1)], rearWheels: [contact(2), contact(3)],
    steer: noWheel ? null : node.steer,
    seat: {
      hips: at('seathips'), back: hips.userData.back, width: hips.userData.width,
      wheel: { center: new THREE.Vector3(...w.center), radius: w.radius, tilt: w.tilt }, pedals: { left: at('seatpedalL'), right: at('seatpedalR') },
    },
    box: info.box, uniforms: u, material: body,
    part: (n) => node[n.replace(/\W/g, '')] || null,
    setSuspension(dy) { for (let i = 0; i < 4; i++) carriers[i].position.y = rest[i] + dy[i]; },
    setLamps(brake = 0, boost = 0) {
      lamps[LAMP.tail] = 0.9 + brake * 3.4 + boost * 1.2;
      lamps[LAMP.pipe] = 0.05 + boost * 7;
      lamps[LAMP.accent] = 1.6 + boost * 3;
      lamps[LAMP.soft] = 0.16 + boost * 0.7;
    },
    setLook({ rainbow = 0, ghost = 0, flash = 0, time = performance.now() / 1000 } = {}) { u.look.value.set(rainbow, ghost, flash, time % 1000); },
    look(o) { car.setLook(o); },
    setLod(l) {
      if (l === level) return;
      level = l;
      const far = l > 0 && !!meshes.far;
      meshes.near.visible = !far; if (meshes.far) meshes.far.visible = far; if (meshes.glass) meshes.glass.visible = !far;
    },
  };
  if (meshes.far) meshes.far.visible = false;
  return car;
}

export function buildChassis(c, { noWheel = false } = {}) {
  if (has(kartFile(c.id))) return modelChassis(kartFile(c.id), { noWheel });
  const group = new THREE.Group(); group.name = 'chassis';
  const body = new THREE.Mesh(merge(chassisParts(c, noWheel)), charMaterial({ roughness: 0.26, metalness: 0.15 }));
  body.castShadow = true;
  group.add(body, new THREE.Mesh(merge(kartGlowParts()), glowMaterial()), new THREE.Mesh(emblemGeometry(c), emblemMaterial()));
  const wheels = [], pivots = [];
  const front = wheelGeometry(c, false), rear = wheelGeometry(c, true), wmat = charMaterial({ roughness: 0.7 });
  for (const [x, z, isRear] of [[0.86, 0.85, false], [-0.86, 0.85, false], [0.9, -0.82, true], [-0.9, -0.82, true]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, isRear ? WHEEL_R * 1.08 : WHEEL_R, z);
    const w = new THREE.Mesh(isRear ? rear : front, wmat);
    w.castShadow = true;
    pivot.add(w); group.add(pivot);
    wheels.push(w);
    if (!isRear) pivots.push(pivot);
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z), none = () => {}, carriers = wheels.map((w) => w.parent), rest = carriers.map((p) => p.position.y);
  return {
    carriers, exhaustR: [0.08, 0.08], part: () => null, setLamps: none, setLook: none, look: none, setLod: none,
    setSuspension(dy) { for (let i = 0; i < 4; i++) carriers[i].position.y = rest[i] + dy[i]; },
    group, wheels, pivots, wheelR: [WHEEL_R, WHEEL_R, WHEEL_R * 1.08, WHEEL_R * 1.08],
    exhausts: [V(0.24, 0.82, -1.5), V(-0.24, 0.82, -1.5)],
    rearWheels: [V(0.9, 0.1, -0.82), V(-0.9, 0.1, -0.82)], frontWheels: [V(0.86, 0.1, 0.85), V(-0.86, 0.1, 0.85)],
    steer: null,
    seat: { hips: V(0, 0.86, -0.32), back: -0.22, wheel: { center: V(0, 1.1, 0.44), radius: 0.24, tilt: -1.0 }, pedals: { left: V(0.22, 0.62, 0.85), right: V(-0.22, 0.62, 0.85) } },
  };
}
