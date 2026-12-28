// tools/play.mjs — plays the app from start to end without a browser and checks what happens.
//   node tools/play.mjs [folder for pictures]
// 1) a wide screen with a mouse  2) a headset, by feeding poses for the head and both hands
// What it cannot tell: how it feels in a real headset, the frame rate on a real device, and the real page layout.
import path from 'node:path';
import { openStage } from './stage.mjs';

const out = process.argv[2];
const s = await openStage({ width: 960, height: 540, query: '?debug' });
const { app } = s, input = app.input;
let bad = 0, n = 0;
const check = (ok, what, got = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'ok ' : 'BAD'} ${what}${got === '' ? '' : `: ${got}`}`); };
const shot = (name) => out && s.shot(path.join(out, `${String(n).padStart(3, '0')}-${name}.png`));
const at = (o) => o.getWorldPosition(app.camera.position.clone());
const V = (x, y, z) => app.camera.position.clone().set(x, y, z);

// drag with the mouse from one place in the world to another
async function drag(from, to, sec = 1) {
  const ndc = (p) => p.clone().project(app.camera);
  let q = ndc(from); input.mouseNDC.set(q.x, q.y);
  await s.run(1 / 60);
  input.mouseDown = input.mouseJustDown = true;
  await s.run(sec, (t) => { q = ndc(from.clone().lerp(to, Math.min(1, t / (sec * 0.9)))); input.mouseNDC.set(q.x, q.y); });
  input.mouseDown = false;
  await s.run(0.1);
}

// ---- every realm opens, has words and buttons, and can be left again ----
for (let i = 0; i < app.realms.length; i++) {
  app.switchRealm(i, false);
  const r = app.current;
  for (const tab of s.ui().subTabs) {
    s.act(tab.id); await s.run(0.4);
    const u = s.ui();
    check(u.task && u.headline && u.detail?.text && u.actions.length, `${r.id} ${tab.label} has a task, a line, details and buttons`);
    check(u.headline.length <= 88 && u.task.length <= 60, `${r.id} ${tab.label} is short`, `${u.task.length} / ${u.headline.length}`);
    const bits = u.actions.map((a) => a.id).filter((a) => a.startsWith('act:') && !/next|prev/.test(a));
    for (const a of bits) { if (s.ui().actions.some((q) => q.id === a)) s.act(a); await s.run(0.25); }
    shot(`${r.id}-${tab.id.slice(4)}`);
  }
}

// ---- 01 light speed ----
app.switchRealm(0, false);
let r = app.current;
s.act('sub:chase'); s.act('act:guessA'); await s.run(3); s.act('act:fire'); await s.run(1.5);
check(Math.abs(r.shot.light / 1.5 - 1) < 0.06, 'light leaves the runner at the full speed of light although the runner moves at 90%', (r.shot.light / 1.5).toFixed(2));
s.act('sub:clock'); await s.run(0.5);
await drag(at(r.handle), at(r.handle).add(V(0.6, 0, 0)), 2);
check(r.B.path > 0 && r.B.ticks <= r.A.ticks, 'dragging the clock: it never ticks more often', `${r.A.ticks} / ${r.B.ticks}`);
s.act('sub:trip'); await s.run(0.4); s.act('act:run'); await s.run(7.5); s.act('act:turn'); await s.run(11);
check(r.phase === 'home', 'the runner came home', r.phase);
check(r.st.T > 48 && r.st.T < 56 && r.st.T - r.st.tau > 34, 'the town is about 50 years older, the runner is not', `${r.st.T.toFixed(1)} / ${r.st.tau.toFixed(1)} years`);
shot('home');

// ---- 03 gravity ----
app.switchRealm(2, false); r = app.current;
s.act('sub:box'); await s.run(0.4);
const apple = r.loose[0].obj;
await drag(at(apple), at(apple).add(V(0.3, 0.3, 0)), 0.8); await s.run(1.5);
check(Math.abs(apple.position.y - 0.066) < 0.03, 'a dropped apple lands on the floor', apple.position.y.toFixed(2));
s.act('act:floor'); await s.run(1.5);
check(r.gEff === 0 && r.loose.every((i) => Math.abs(i.v.y) < 0.6), 'without the floor nothing falls');
s.act('sub:well'); await s.run(0.5); const t0 = r.skyT, m0 = r.myT; s.act('act:down'); await s.run(3);
check((r.skyT - t0) / (r.myT - m0) > 2.5, 'crouching: the sky runs faster', ((r.skyT - t0) / (r.myT - m0)).toFixed(2));
s.act('act:drop'); await s.run(6);
check(r.mine.g.position.y > 0 && r.mine.falling.rate < 0.02, 'the dropped clock stops above the floor', r.mine.falling.rate.toFixed(4));
s.act('sub:river'); await s.run(1);
await drag(at(r.lamp), at(r.river).add(V(0.12, 0.03, 0.05)), 1.4);
check(r.wasIn, 'the lamp can be pulled past the red line');
s.act('sub:lens'); await s.run(3); s.act('act:line'); await s.run(4);
check(r.wasRing, 'the hole lined up with the lighthouse makes a ring'); shot('ring');

// ---- S1 noos ----
app.switchRealm(5, false); r = app.current;
s.act('sub:swell'); await s.run(0.5);
await drag(at(r.pull), at(r.pull).add(V(0.6, 0, 0)), 1.5);
check(r.wasIn && r.ballR > 10, 'pulling swells the ball past the player', `${r.ballR.toFixed(1)} m`);
s.act('sub:line'); await s.run(1); check(r.spread < 0.02, 'from the right place 14 balls are one', r.spread.toFixed(3));
s.act('act:step'); await s.run(0.5); check(r.spread > 0.3, 'one step aside opens the depth', r.spread.toFixed(2));
s.act('sub:flip'); await s.run(0.5); s.act('act:turn'); await s.run(7); check(r.turn === 1, 'the town turns inside out');
s.act('sub:front'); await s.run(4.8, () => { input.yaw += 1.4 / 60; });
{
  const f = at(r.fox.root).sub(input.head).setY(0).normalize(), g = V(0, 0, -1).applyQuaternion(input.headQuat);
  check(f.dot(g) < -0.5, 'the fox stays behind', f.dot(g).toFixed(2));
}
check(r.cover > 0.85, 'one turn round paints the front', r.cover.toFixed(2));
s.act('sub:all'); for (let i = 0; i < 7; i++) { await s.run(0.3); s.act('act:hop'); }
check(r.done === 1, 'eight people complete the tower', r.done.toFixed(2));

// ---- the same in a headset ----
app.switchRealm(0, false);
s.enterVR();
app.camera.fov = 92; app.camera.updateProjectionMatrix();
const rest = () => { s.hands.L = { x: -0.25, y: 1.05, z: -0.25 }; s.hands.R = { x: 0.25, y: 1.05, z: -0.25 }; };
const take = async (o) => { const p = at(o); s.hands.R = { x: p.x, y: p.y, z: p.z }; await s.run(0.1); s.hands.R.grip = true; await s.run(0.1); return p; };
const drop = async () => { s.hands.R.grip = false; await s.run(0.1); rest(); };
rest(); await s.run(0.3); r = app.current;
s.act('sub:chase'); await s.run(3, (t) => { const a = Math.sin(t * 9) * 0.22; s.hands.L.z = -0.25 + a; s.hands.R.z = -0.25 - a; });
check(r.beta > 0.5, 'VR: swinging the arms runs', r.beta.toFixed(2)); rest();
s.act('sub:clock'); await s.run(0.3); const h0 = await take(r.handle); await s.run(3, (t) => { s.hands.R.x = h0.x + Math.sin(t * 1.4) * 0.45; });
check(r.B.ticks < r.A.ticks || r.B.path > 0, 'VR: the clock follows the hand', `${r.A.ticks} / ${r.B.ticks}`); await drop();
app.switchRealm(2, false); r = app.current; s.act('sub:box'); await s.run(0.3); await take(r.loose[0].obj);
check(r.loose[0].held, 'VR: the apple can be held'); await drop(); await s.run(1.2);
s.act('sub:well'); await s.run(0.5); s.head.y = 0.8; await s.run(0.5); check(r.crouched || r._eye() < 0.9, 'VR: crouching is seen', r._eye().toFixed(2)); s.head.y = 1.6;
s.act('sub:lens'); await s.run(2.5); const b0 = await take(r.bh); const goal = V(0, 1.6 + (5.02 * 0.6) / 27, -0.6);
await s.run(1.5, () => { for (const k of ['x', 'y', 'z']) s.hands.R[k] += (goal[k] - s.hands.R[k]) * 0.08; });
check(r.wasRing, 'VR: held in front of the lighthouse the hole makes a ring', b0 && ''); shot('vr-ring'); await drop();
app.switchRealm(5, false); r = app.current; s.act('sub:swell'); await s.run(0.3); const p0 = await take(r.pull); await s.run(1.2, (t) => { s.hands.R.x = p0.x + t * 0.5; });
check(r.wasIn, 'VR: the ball goes through the player', `${r.ballR.toFixed(1)} m`); await drop();
s.act('sub:flip'); await s.run(0.3); const q0 = await take(r.orb); await s.run(1, (t) => { s.hands.R.z = q0.z - t; });
check(r.orbTwin.position.distanceTo(r.backdrop.position) < 0.42, 'VR: the twin stays inside the glass ball'); await drop();
s.head.yaw = Math.PI; await s.run(0.1); app.switchRealm(0, false); await s.run(0.1);
check(Math.abs(Math.abs(app.world.rotation.y) - Math.PI) < 1e-6, 'VR: a new scene opens in front, even after turning round');

// ---- a tall phone: the scene fits between the words and the buttons ----
{
  const w = 390, h = 780; app.xrActive = false; s.vr = false;
  globalThis.innerWidth = w; globalThis.innerHeight = h; app._viewKey = null; app._view = null;
  app._fitView(); const p = V(0, 0, -4).add(app.camera.position).project(app.camera);
  check(app.camera.aspect < 1 && app.camera.fov > 80 && Number.isFinite(p.y), 'a tall phone gets a taller view', app.camera.fov.toFixed(0));
}

check(s.errors.length === 0, 'no errors', s.errors[0] || '');
console.log(bad ? `${bad} of ${n} FAILED` : `ALL ${n} OK`);
process.exit(bad ? 1 : 0);
