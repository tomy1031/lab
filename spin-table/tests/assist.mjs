// tests/assist.mjs — is the first play a rally? People with different errors (tests/human.mjs: the face, the swing's
// direction and speed, the place and the moment of the contact) play the friendly rally at every setting of the help,
// against the real game (72 Hz paddle, 1 kHz ball, the coach warming up). Also: what the assist leaves alone.
//   node tests/assist.mjs [minutes]
import { Sim, mulberry32 } from '../js/sim.js';
import { Coach, HELP } from '../js/coach.js';
import { assistBall, assistServe, lands } from '../js/assist.js';
import { makeBall, copyBall, spinVector, speed, RPS } from '../js/physics.js';
import { Human } from './human.mjs';

const fail = [];
const check = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fail.push(m); };
const PEOPLE = {
  5: { face: 5, lift: 6, yaw: 4, pos: 0.02, time: 0.010, pace: 0.12 },
  10: { face: 10, lift: 12, yaw: 7, pos: 0.03, time: 0.020, pace: 0.20 },
  15: { face: 15, lift: 17, yaw: 10, pos: 0.045, time: 0.030, pace: 0.28 },
};
const minutes = Number(process.argv[2]) || 3;

function play(err, assist, seed) {
  const sim = new Sim({ mode: 'rally', seed, assist }), coach = new Coach();
  const h = new Human({ ...PEOPLE[err], swing: { close: 8, lift: 20, speed: 2.6 } }, mulberry32(seed));
  sim.humanPaddle = h.body;
  sim.start();
  const r = { met: 0, landed: 0, rallies: [], warm: 1 };
  for (let t = 0; t < minutes * 60; t += 1 / 72) {
    h.frame(sim, 1 / 72); sim.update(1 / 72);
    for (const e of sim.takeEvents()) {
      if (e.type === 'hit' && e.who === 'p') r.met++;
      if (e.type === 'good') { if (e.who === 'p') r.landed++; if (coach.good(e.who, e.helped)) { sim.warm(coach.warmth); r.warm = Math.max(r.warm, coach.warmth); } }
      if (e.type === 'point' && !e.let) { r.rallies.push(coach.end(e.why, assist).count); sim.warm(coach.warmth); }
    }
  }
  r.rallies.push(coach.count);                          // the one still going
  r.rallies.sort((a, b) => a - b);
  return r;
}

const T = {};
for (const err of [5, 10, 15]) {
  for (const [a, name] of HELP) {
    const r = play(err, a, 5 + err);
    const med = r.rallies[r.rallies.length >> 1], land = r.landed / r.met;
    T[`${err}/${a}`] = { med, land };
    console.log(`±${String(err).padEnd(2)}°  help ${name}\tlands ${(100 * land).toFixed(0)} %\trally: middle ${med}, longest ${r.rallies.at(-1)}\t(${r.rallies.length} rallies, warmest ${r.warm})`);
  }
}
const t = (err, a) => T[`${err}/${a}`];
check(t(10, 0.25).land > t(10, 0).land + 0.25, 'the weakest help already saves the near misses of a ±10° player');
check(t(10, 0.5).land > 0.8 && t(10, 0.5).med >= 8, `first play (±10°, 中): most balls land and a rally lasts (${t(10, 0.5).med})`);
check(t(5, 0.5).land >= t(5, 0.25).land && t(15, 1).land > t(15, 0.5).land && t(15, 0.5).land > t(15, 0.25).land, 'more help lands more');
check(t(15, 0.25).land < 0.8, 'a wild ball stays a miss at the weakest setting');

// what it leaves alone
{
  const good = makeBall({ x: 0.3, y: 1.0, z: 1.6 }, { x: -0.6, y: 1.4, z: -8 }, spinVector(0, -1, 30 * RPS));
  const b = copyBall(good, makeBall());
  check(lands(good) && assistBall(b, 1) === 'own' && JSON.stringify(b) === JSON.stringify(good), 'a ball that lands is not touched');
  const long = makeBall({ x: 0.3, y: 1.0, z: 1.6 }, { x: 1.2, y: 2.4, z: -9 }, spinVector(0, -1, 20 * RPS));
  const c = copyBall(long, makeBall()), s0 = speed(c.v), w0 = speed(c.w), did = assistBall(c, 0.5);
  check(did === 'helped' && lands(c) && c.v.x > 0 && speed(c.v) > 0.72 * s0 && Math.abs(speed(c.w) - w0) < 1e-6, `a long ball lands, still to the right, at ${(100 * speed(c.v) / s0).toFixed(0)} % of its speed, with all its spin`);
  const wild = makeBall({ x: 0.3, y: 1.0, z: 1.6 }, { x: 5, y: 5, z: -9 });
  check(assistBall(copyBall(wild, makeBall()), 0.25) === 'miss', 'a wild one is left to miss');
  const off = makeBall({ x: 0.3, y: 1.0, z: 1.6 }, { x: 1.2, y: 2.4, z: -9 }), o2 = copyBall(off, makeBall());
  check(assistBall(o2, 0) === 'miss' && JSON.stringify(o2) === JSON.stringify(off), 'help off: pure physics');
  // a serve goes to the own half first
  const serve = makeBall({ x: 0.25, y: 0.95, z: 1.59 }, { x: -0.69, y: -3.08, z: -6.86 }, spinVector(-0.1, -1, 10 * RPS)), s2 = copyBall(serve, makeBall());
  check(assistServe(s2, 0) === 'own' && assistServe(s2, 1) === 'own' && JSON.stringify(s2) === JSON.stringify(serve), 'a legal serve is not touched');
  const bad = makeBall({ x: 0.25, y: 0.95, z: 1.59 }, { x: -0.69, y: 0.2, z: -7.3 }, spinVector(-0.1, -1, 10 * RPS));
  check(assistServe(copyBall(bad, makeBall()), 0) === 'miss' && assistServe(bad, 0.5) === 'helped' && assistServe(bad, 0) === 'own', 'a serve that skips the own half is turned down onto it');
}
if (fail.length) { console.log(`\n${fail.length} failed`); process.exit(1); }
console.log('\nall ok');
