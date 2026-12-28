// tests/drive.mjs — The racing itself, without a browser: the road faces up and lies clear of the ground, a driver who
// never brakes loses, one who brakes for the corners has a race, and touching a rival never glues two cars together.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const js = new URL('../js/', import.meta.url);
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'three') return next(new URL('vendor/three/three.module.js', js).href, ctx);
    if (spec.startsWith('three/addons/')) return next(new URL(spec.replace('three/', 'vendor/three/'), js).href, ctx);
    return next(spec, ctx);
  },
});
// Textures are drawn on canvases; here nobody looks at them
const ctx2d = () => new Proxy({}, {
  get: (o, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray((w * h || x * y) * 4) }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : o[k] ?? (() => {})),
  set: (o, k, v) => { o[k] = v; return true; },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: ctx2d }) };
globalThis.window = globalThis;

const { COURSES } = await import('../js/data/courses.js');
const { AI_DRIVERS, getCarById } = await import('../js/data/cars.js');
const { TrackSpline } = await import('../js/track/spline.js');
const { buildTrackMesh } = await import('../js/track/builder.js');
const { buildTerrain } = await import('../js/track/terrain.js');
const { RaceCar, lateralLimit, brakeLimit } = await import('../js/car/physics.js');
const { RacingAI } = await import('../js/car/ai.js');
const { RaceManager } = await import('../js/race/race.js');

let seed = 7;
Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; // the same races every time

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const model = () => new Proxy({}, { get: (_, k) => (k === 'root' ? { position: { copy() {} }, quaternion: { copy() {} } } : () => {}) });

function manager(course, spline, cars, ais) {
  const r = Object.create(RaceManager.prototype);
  return Object.assign(r, {
    spline, course, cars, ais, player: cars.find((c) => c.isPlayer), startLights: [], totalLaps: 3, difficulty: 'pro',
    raceTime: 0, countdownTimer: 9, lightsLit: 5, state: 'racing', profile: new Array(spline.N).fill(99),
  });
}

// Follows the racing line; brakes for corners at `pace` of what the tyres hold, or never (pace 0). Reacts 0.16 s late.
function race(course, spline, pace) {
  const spec = getCarById('naga-gtr');
  const cars = AI_DRIVERS.map((d) => new RaceCar({ id: d.name, name: d.name, carSpec: getCarById(d.carId), visual: model() }));
  for (const c of cars) { c.topSpeed += (spec.topSpeed - c.topSpeed) * 0.65; c.accel += (spec.accel - c.accel) * 0.65; }
  const ais = cars.map((c, i) => new RacingAI(c, AI_DRIVERS[i].skill, 'pro'));
  const me = new RaceCar({ id: 'player', name: 'YOU', carSpec: spec, isPlayer: true, visual: model() });
  const grid = [...cars];
  grid.splice(5, 0, me);
  grid.forEach((c, i) => c.placeOnGrid(spline, spline.length - 12 - Math.floor(i / 2) * 10.5 - (i % 2) * 3.5, i % 2 ? 3.4 : -3.4));
  const r = manager(course, spline, [...cars, me], ais);
  const line = spline.line.map((p) => p.d);
  const prof = spline.speedProfile(100, (v, b) => lateralLimit(spec, course, v, b), brakeLimit(spec, course) * 0.8);
  const late = [];
  while (!me.finished && r.raceTime < 300) {
    const v = Math.max(0, me.speed), look = me.s + 8 + v * 0.4;
    const f = spline.sampleAt(look), off = spline.lookup(line, look);
    const x = f.pos.x + f.right.x * off - me.worldPos.x, z = f.pos.z + f.right.z * off - me.worldPos.z, h = me.forwardDir;
    const bend = (2 * Math.sin(Math.atan2(h.x * z - h.z * x, h.x * x + h.z * z)) * v) / Math.hypot(x, z);
    const over = pace ? v - pace * Math.min(spline.lookup(prof, me.s + v * 0.12), spline.lookup(prof, me.s + v * 0.3)) : -9;
    late.push({ steer: clamp((bend / Math.max(0.2, me.yawPerSteer || 1)) * 1.1, -1, 1), throttle: over > 0.5 ? 0 : 1, brake: over > 1.5 ? 0.8 : 0 });
    r.update(1 / 72, late.length > 12 ? late.shift() : { steer: 0, throttle: 1, brake: 0 });
  }
  return { time: r.raceTime, place: r.getStandings().indexOf(me) + 1 };
}

for (const course of COURSES) {
  const spline = new TrackSpline(course, 600);

  const road = buildTrackMesh(spline, course).group.children.find((m) => m.name === 'Road').geometry;
  const p = road.attributes.position, ix = road.index;
  for (let i = 0; i < ix.count; i += 3) {
    const [a, b, c] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    const up = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
    assert.ok(up > 0, `${course.id}: road triangle ${i / 3} faces down`);
  }

  const ground = buildTerrain(spline, course).geometry.userData.heightAt;
  for (const s of spline.samples) for (const k of [-1, -0.5, 0, 0.5, 1]) {
    const q = s.pos.clone().addScaledVector(s.right, k * (s.width / 2 + 3.2));
    assert.ok(q.y - ground(q.x, q.z) > 0.05, `${course.id}: ground pokes through the road at ${s.index}`);
  }

  const flat = race(course, spline, 0), careful = race(course, spline, 0.9);
  assert.ok(flat.place >= 6, `${course.id}: flat out finished P${flat.place}`);
  assert.ok(careful.place <= 6 && careful.time < flat.time - 4, `${course.id}: braking P${careful.place} ${careful.time.toFixed(1)}s, flat out ${flat.time.toFixed(1)}s`);
  console.log(`✓ ${course.id}: flat out P${flat.place} ${flat.time.toFixed(1)}s, braking for corners P${careful.place} ${careful.time.toFixed(1)}s`);
}

// Door to door and into the back of a rival, at 30 / 72 / 120 fps: both keep rolling, and it feels the same
const course = COURSES[0], spline = new TrackSpline(course, 600);
const after = [30, 72, 120].map((fps) => [[0, 0.25, 55, 2.6], [12, 0, 60, 0.3]].map(([gap, steer, speed, d]) => {
  const [a, b] = [true, false].map((isPlayer) => new RaceCar({ id: String(isPlayer), carSpec: getCarById('naga-gtr'), isPlayer, visual: model() }));
  a.placeOnGrid(spline, 60, 0); b.placeOnGrid(spline, 60 + gap, d);
  a.speed = speed; b.speed = gap ? 35 : 55;
  const hold = b.speed;
  const r = manager(course, spline, [a, b], [{ car: b, computeInput: () => ({ steer: 0, throttle: b.speed < hold ? 1 : 0, brake: 0 }) }]);
  for (let i = 0; i < fps * 1.5; i++) r.update(1 / fps, { steer, throttle: 1, brake: 0 });
  return a.speed;
}));
for (const row of after) for (const v of row) assert.ok(v > 40, `contact slowed the player to ${v.toFixed(0)} m/s`);
assert.ok(Math.abs(after[0][1] - after[2][1]) < 3 && Math.abs(after[0][0] - after[2][0]) < 3, 'contact depends on the frame rate');
console.log('✓ contact: bumps and slides, never glues');
