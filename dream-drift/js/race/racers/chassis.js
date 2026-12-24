// race/racers/chassis.js — the karts: body, wheels, steering wheel, lamps, springs and everything on them that moves by itself.
//   buildChassis(c, { noWheel }) → { group, wheels[FL, FR, RL, RR], pivots[2], wheelR[4], exhausts[], rearWheels[], frontWheels[], steer, seat, … }
// Kart space: +z forward, +y up, +x to the kart's left. The model, assets/racers/karts/<id>.glb, comes from tools/blender/karts (all
// measurements are in it) and must be loaded first: racerAssets(c) in roster.js.
//   seat    where the driver sits and holds on: { hips (bottom of the pelvis), back (angle of the seat back, negative leans back), width,
//           wheel: { center, radius, tilt (rotation.x of the wheel's plane; positive = the top leans away from the driver) }, pedals: { left, right } }
//   steer   the turning steering wheel (null when VR draws its own): an object at the wheel's centre as the driver
//           sees it, x = right, y = top, z = towards the driver. steer.rotation.z > 0 turns left. Hands can be put into it.
//   exhausts[], exhaustR[]    pipe mouths and their radii
//   carriers[4]              what carries each wheel: move carriers[i].position.y and wishbones and springs follow
//   setSuspension([fl, fr, rl, rr])  the same in metres from rest, up = positive
//   tick(k, dt)              every frame: lamps from the brake and the boost, and the moving parts (duck, cards, leaves, boxing glove …)
//   setLamps(brake, boost)   0…1: brake lamps light up, exhausts, tail lamps and light lines glow in a boost (tick() does it)
//   setLook({ rainbow, ghost, flash, time }) = look(…)  star-power colours, see-through, white flash
//   setLod(level)            0 near, 1 far
//   part(name)               a moving part of this kart (Kart.bone() in the model script) or a marked point (Kart.empty()), or null
import * as THREE from 'three';
import { cloneModel } from '../../engine/assets.js';
import { clamp, damp } from '../../engine/util.js';
import { kartMaterial, glassMaterial, paintUniforms, LAMP } from './paint.js';

export const kartFile = (id) => `racers/karts/${id}.glb`;
const CORNERS = ['FL', 'FR', 'RL', 'RR'];

// ---------------------------------------------------------------------------------------------
// parts with a life of their own, as the model script wishes: info.live = { part: [kind, …numbers] }
//   sway     [Hz, damping, nod, rock]      stands on a spring and lags behind the kart (a duck, flowers); nod and rock below 0: it hangs (a curtain)
//   flap     [side, amount]                a wing: trembles at speed, beats in the air
//   steer    [axis, amount]                looks where the front wheels point
//   punch    [spring part, its length]     shoots out behind when the kart gets a boost or uses an item, and wobbles back
const LIVE = {
  sway(s, m, dt) {
    const [f, z, nod, rock] = s.p, w = f * 6.283;
    s.vx += (-w * w * (s.x + m.long * nod) - 2 * z * w * s.vx) * dt; s.x = clamp(s.x + s.vx * dt, -0.5, 0.5);
    s.vz += (-w * w * (s.z - m.lat * rock) - 2 * z * w * s.vz) * dt; s.z = clamp(s.z + s.vz * dt, -0.5, 0.5);
    s.vx += m.jolt * nod * w * 12;
    s.o.rotation.x = s.r.x + s.x; s.o.rotation.z = s.r.z + s.z;
  },
  flap(s, m, dt) {
    const [side, k] = s.p; s.x = damp(s.x, m.air, m.air ? 14 : 5, dt);
    s.o.rotation.z = s.r.z + side * k * (s.x * (0.35 + 0.9 * Math.sin(m.t * 21)) + (1 - s.x) * (0.10 * m.wind * Math.sin(m.t * 31 + side) + 0.05 * Math.sin(m.t * 2.2) - 0.12 * m.wind));
  },
  steer(s, m, dt) { const [axis, k] = s.p; s.o.rotation[axis] = s.r[axis] + (s.x = damp(s.x, m.steer, 7, dt)) * k; },
  punch(s, m, dt, node) {
    const [spring, len] = s.p; if (m.fire) s.vx += 9;
    s.vx += (-420 * s.x - 9 * s.vx) * dt; s.x = clamp(s.x + s.vx * dt, -len * 0.55, 0.5);
    s.o.position.z = s.r0.z - s.x; if (node[spring]) node[spring].scale.z = 1 + s.x / len;
    s.vz += (-260 * (s.z - m.lat * 0.012) - 5 * s.vz) * dt; s.z = clamp(s.z + s.vz * dt, -0.3, 0.3); s.o.rotation.y = s.r.y + s.z;
  },
};
function liveParts(info, node, front) {
  const list = Object.entries(info.live || {}).map(([n, [kind, ...p]]) => ({ o: node[n], fn: LIVE[kind], p, x: 0, z: 0, vx: 0, vz: 0 })).filter((s) => s.o && s.fn);
  for (const s of list) { s.r = s.o.rotation.clone(); s.r0 = s.o.position.clone(); }
  const m = { t: Math.random() * 9, long: 0, lat: 0, jolt: 0, wind: 0, air: 0, steer: 0, fire: false }, was = { speed: 0, heading: 0, air: false, boost: 0, count: 0 };
  return (k, dt) => {
    // what the parts feel, in kart directions (m/s², clamped: a respawn or a hit must not tear them off)
    const v = k.speed || 0, h = k.heading ?? was.heading, turn = Math.atan2(Math.sin(h - was.heading), Math.cos(h - was.heading)) / dt, air = !!k.air, count = (k.itemCount || 0) + (k.item ? 1 : 0);
    m.t += dt; m.long = damp(m.long, clamp((v - was.speed) / dt, -25, 25), 12, dt); m.lat = damp(m.lat, clamp(v * turn, -25, 25), 12, dt);
    m.jolt = was.air && !air ? 1 : 0; m.wind = clamp(Math.abs(v) / 26, 0, 1.3); m.air = air ? 1 : 0; m.steer = front.rotation.y;
    m.fire = (k.boost || 0) > was.boost + 0.2 || count < was.count;
    was.speed = v; was.heading = h; was.air = air; was.boost = k.boost || 0; was.count = count;
    for (const s of list) s.fn(s, m, dt, node);
  };
}

export function buildChassis(c, { noWheel = false } = {}) {
  const group = cloneModel(kartFile(c.id)).getObjectByName('kart'), info = group.userData;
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
  const lamps = u.lamps.value, live = liveParts(info, node, carriers[0]);
  let level = 0, brake = 0, boost = 0, clock = 0;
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
    tick(k, dt) {
      if (dt <= 0) return; dt = Math.min(dt, 0.05);
      brake = damp(brake, (k.brake || 0) > 0.1 && Math.abs(k.speed || 0) > 0.5 ? 1 : 0, 18, dt);
      boost = damp(boost, k.boost > 0 || k.comet > 0 || k.express > 0 ? 1 : 0, k.boost > 0 ? 20 : 6, dt);
      car.setLamps(brake, boost);
      clock = (clock + dt * (boost > 0.3 ? 8 : 2)) % 1; lamps[LAMP.blink] = clock < 0.5 ? 3.6 : 0.3;
      if (!level) live(k, dt);
    },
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
