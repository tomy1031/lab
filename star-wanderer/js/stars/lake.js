// js/stars/lake.js — みずかがみ星 (DESIGN 6.3; the mood of Starlight Lake: one night from dusk to dawn,
// lanterns on the water, pale wisps, joining constellations, lotus opening). The water mirrors three
// constellations whose stars have fallen in; catch the wisps, raise them over your head and let go, then
// trace the lines that the water shows you.
import * as THREE from 'three';
import { Planet, grabTrack, pcClick, noise3 } from '../planet.js';
import { envState, lerpEnv, starPoints } from '../env.js';
import { glowSprite, TAU } from '../fx.js';
import { Mirror } from '../mirror.js';
import { STAR_INFO } from './index.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const EVENING = envState({
  top: '#2c3c80', horizon: '#ff9f70', bottom: '#a2587e', sunDir: V(-0.9, 0.07, -0.45), sunColor: '#ff9a58', sunSize: 0.05,
  hemiSky: '#ffc0a0', hemiGround: '#2a3a5a', hemi: 0.95, light: '#ffb080', lightInt: 1.2, fog: '#8a7aa8', fogDensity: 0.012,
});
const NIGHT = envState({
  top: '#050c30', horizon: '#26407e', bottom: '#16204a', sunDir: V(-0.9, -0.2, -0.45), sunColor: '#203060', sunSize: 0, nebula: 0.75,
  hemiSky: '#6a7ac0', hemiGround: '#141c3a', hemi: 0.75, light: '#a8b8ff', lightInt: 0.55, lightDir: V(0.2, 0.9, 0.3), fog: '#121c40', fogDensity: 0.012,
});
const DAWN = envState({
  top: '#6a88d0', horizon: '#ffc8c0', bottom: '#a8a8d8', sunDir: V(0.9, 0.08, 0.45), sunColor: '#ffd890', sunSize: 0.05,
  hemiSky: '#ffe0d8', hemiGround: '#5a6a8a', hemi: 1.05, light: '#ffe8c8', lightInt: 1.4, fog: '#d8c8e0', fogDensity: 0.008,
});

// three original constellations (DESIGN 6.3): points in metres on a plane above each island, missing stars, lines
const CONST = [
  { name: 'わたりどり座', island: [-10, -9], pts: [[-5, 1.8], [0, 0], [5, 1.8], [0, -4]], missing: [0, 2], lines: [[0, 1], [1, 2], [1, 3]] },
  { name: 'ランタン座', island: [12, -5], pts: [[-3, -3], [3, -3], [3, 1.6], [0, 4.4], [-3, 1.6]], missing: [1, 3], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] },
  { name: 'ふたば座', island: [1, 13], pts: [[0, -5], [0, -1.6], [0, 1.6], [-3.6, 3.8], [3.6, 3.8], [0, 5]], missing: [0, 3, 5], lines: [[0, 1], [1, 2], [2, 3], [2, 4], [2, 5]] },
];
const HEIGHT = 26;
const AFLOAT = 0.27; // from the lake bed up to the water
const _p = new THREE.Vector3(), _q = new THREE.Vector3();

export async function build(app, opts = {}) {
  const save = app.save;
  const p = new Planet(app, { id: 'lake', ...STAR_INFO.lake, grade: { hue: 0.64, pull: 0.18, sat: 0.9, light: 0.98, tint: new THREE.Color('#a0b0ff'), tintAmt: 0.06 } });
  const cleared = opts.clear || (save.lights.lake && !opts.retry);
  p.hillAmp = 0.05;
  p.baseHeight = () => -0.28; // ankle-deep water everywhere
  for (const c of CONST) p.bumps.push({ dir: p.dir(...c.island), r: 4.2, h: 0.95 });
  p.bumps.push({ dir: p.dir(-16, 14), r: 5, h: 0.9 });
  p.env = envState();
  const tod = { v: cleared ? 2 : 0, target: cleared ? 2 : 0 }; // 0 evening, 1 night, 2 dawn
  const applyTod = () => { const v = tod.v; if (v <= 1) lerpEnv(p.env, EVENING, NIGHT, v); else lerpEnv(p.env, NIGHT, DAWN, v - 1); };
  applyTod();
  p.groundColor = (c, d, h) => { const n = noise3(d.x * 7, d.y * 7, d.z * 7); if (h > 0.05) c.setHSL(0.3, 0.35, 0.28 + n * 0.1); else c.setHSL(0.6, 0.3, 0.16 + n * 0.08); };
  await p.load(['dock', 'skiff', 'lighthouse', 'stone_lantern', 'andon', 'paper_lantern', 'lotus', 'lily_pads', 'cattail', 'reeds', 'willow', 'stepping_stone', 'pavilion', 'char_boatkeeper', 'deer', 'duck']);
  // the ground on its own (the water hides all of it below the surface: see mirror.js)
  {
    const b = p.builder;
    p.buildGround(52);
    const bed = b.build();
    // only the islands are ever seen: leave out what lies under water
    const ix = bed.geometry.index.array, at = bed.geometry.attributes.position, dry = [], up = (i) => Math.hypot(at.getX(i), at.getY(i), at.getZ(i)) > p.R - 0.02;
    for (let i = 0; i < ix.length; i += 3) if (up(ix[i]) || up(ix[i + 1]) || up(ix[i + 2])) dry.push(ix[i], ix[i + 1], ix[i + 2]);
    bed.geometry.setIndex(dry);
    bed.renderOrder = -5;
    p.group.add(bed);
    p.bed = bed;
  }
  // the water: a mirror
  const mirror = new Mirror(p, p.R, 42);
  // things on the water and the islands
  p.add('dock', 5.2, -1.2, Math.PI / 2, 1.1, { lift: -0.1, collide: 1.2 });
  p.add('skiff', 2.8, -2.6, 0.5, 1, { lift: 0.09, collide: 1.1 });
  p.add('lighthouse', -18, 17, 0.8, 0.9, { lift: 0.6, collide: 2.2 });
  p.add('pavilion', 16, 12, -1, 0.9, { collide: 2 });
  p.add('willow', -12, -11, 1, 0.8, { lift: 0.6, collide: 0.8 });
  p.add('willow', 14, 15, 2, 0.7, { collide: 0.8 });
  CONST.forEach((c, i) => { const [x, z] = c.island; p.add('stone_lantern', x + 1.6, z + 1.2, i, 1.1, { collide: 0.4 }); p.add('andon', x - 1.8, z + 0.6, i, 1, { collide: 0.3 }); });
  for (let i = 0; i < 30; i++) {
    const a = i * 2.39996, d = 3 + ((i * 31) % 44);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.hypot(x, z) < 2.5) continue;
    p.add(['lily_pads', 'reeds', 'cattail', 'lily_pads', 'stepping_stone'][i % 5], x, z, a, i % 5 === 1 ? 1.2 : 1.1);
  }
  for (const [x, z] of [[-6, -14], [-14, -4], [15, -10], [7, -1], [5, 16], [-4, 15]]) p.add('reeds', x, z, x, 1.3);
  // the people and animals
  const keeper = p.person('char_boatkeeper', 2.8, -2.6, p.faceYaw(2.8, -2.6, 0, 0), { title: '舟守り', scale: 1.05, talk: 3.5, lines: [
    'おや、お客さん。ここは みずかがみ星。静かな ところさ。',
    '水を ごらん。星座は ちゃんと 映って いるのに、空には 穴が あいて いるだろう。',
    '星が 湖に 落ちて、帰り道を 忘れて しまったのさ。ほら、あの 淡い 光が そうだよ。',
    'つかまえて、高く 掲げて おやり。あとは 自分で 帰って いくから。'] });
  if (keeper) keeper.actor.root.position.addScaledVector(keeper.actor.root.position.clone().normalize(), 0.29);
  const deer = [p.person('deer', 15, -2, 2, { scale: 1 }), p.person('deer', 14, 0.5, 2.6, { scale: 0.9 })];
  const ducks = [p.person('duck', -4, 5, 0, { scale: 1.4, clip: 'Walk' }), p.person('duck', -5, 6, 1, { scale: 1.3, clip: 'Walk' })];
  p.takeoff(7.6, -1.6, 0xbfeaff, 1.4);

  // ---------- the sky: stars, constellations, their mirror ----------
  const skyStars = starPoints(900, 220, 1.4, 9);
  skyStars.renderOrder = -8;
  skyStars.material.uniforms.uAlpha.value = 0;
  p.group.add(skyStars);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.9, fog: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const cons = CONST.map((c, ci) => {
    const di = p.dir(...c.island);
    const S = di.clone().multiplyScalar(p.R);
    const center = di.clone().multiplyScalar(p.R + HEIGHT);
    // plane axes: tilt the plane a little toward the landing point so it reads from the dock too
    const ex = new THREE.Vector3().crossVectors(di, new THREE.Vector3(0, 1, 0.0001)).normalize();
    if (ex.lengthSq() < 0.5) ex.set(1, 0, 0);
    const ey = new THREE.Vector3().crossVectors(ex, di).normalize();
    const world = c.pts.map(([x, y]) => center.clone().addScaledVector(ex, x * 1.4).addScaledVector(ey, y * 1.4));
    const filled = c.pts.map((_, i) => cleared || !c.missing.includes(i));
    const sprites = world.map((P, i) => {
      const sp = glowSprite(0xffffff, 3.2, filled[i] ? 1 : 0);
      sp.position.copy(P);
      p.group.add(sp);
      return sp;
    });
    // a dark ring where a star is missing
    const holes = world.map((P, i) => {
      if (!c.missing.includes(i)) return null;
      const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 24), new THREE.MeshBasicMaterial({ color: 0x5a6a9a, transparent: true, opacity: filled[i] ? 0 : 0.55, side: THREE.DoubleSide, fog: false, depthWrite: false }));
      r.position.copy(P); r.lookAt(S);
      p.group.add(r);
      return r;
    });
    // the mirror in the water (always shows every star: the water remembers)
    // and, once the stars are back, the lines between them as strings of small lights
    const rp = world.map((P) => ({ p: P, c: new THREE.Color(0xdfefff), s: 4.2 }));
    for (const [a, b] of c.lines) { const n = Math.round(world[a].distanceTo(world[b]) / 0.62); for (let k = 2; k < n - 1; k++) rp.push({ p: world[a].clone().lerp(world[b], k / n), c: new THREE.Color(0x9fd8ff), s: 0.75, k: 2 }); }
    const refl = mirror.points(rp);
    const drawn = c.lines.map(() => cleared);
    const lines = c.lines.map(([a, b]) => {
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([world[a], world[b]]), lineMat);
      l.visible = cleared;
      p.group.add(l);
      return l;
    });
    // the island's lotus (opens when the constellation is joined)
    const lotus = p.standalone('lotus');
    p.placeObj(lotus, c.island[0], c.island[1], ci, cleared ? 1.1 : 0.35);
    return { ...c, ci, di, world, filled, sprites, holes, refl, drawn, lineMeshes: lines, lotus, done: cleared, open: cleared ? 1 : 0 };
  });
  // more lotus over the whole lake for the dawn
  const lotusField = [];
  for (let i = 0; i < 14; i++) {
    const a = i * 1.9, d = 4 + ((i * 41) % 34);
    const l = p.standalone('lotus');
    p.placeObj(l, Math.cos(a) * d, Math.sin(a) * d, a, cleared ? 0.8 : 0.01, AFLOAT);
    lotusField.push(l);
  }

  // ---------- wisps ----------
  const wisps = [];
  CONST.forEach((c, ci) => {
    const n = c.missing.length + 1;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + ci;
      const hx = c.island[0] + Math.cos(a) * 4.5, hz = c.island[1] + Math.sin(a) * 4.5;
      const sp = glowSprite(0xbfe8ff, 0.55, 0.95);
      const core = glowSprite(0xffffff, 0.18, 1);
      const g = new THREE.Group();
      g.add(sp, core);
      p.group.add(g);
      wisps.push({ g, home: [hx, hz], x: hx, z: hz, y: 1.3 + (k % 2) * 0.3, ph: Math.random() * TAU, st: {}, held: null, flying: null, used: false, ci });
    }
  });
  if (cleared) for (const w of wisps) w.g.visible = false;
  let pcHeld = null;

  // ---------- floating paper lanterns (flick them: each has its own note) ----------
  const floaters = [];
  for (let i = 0; i < 10; i++) {
    const m = p.standalone('paper_lantern', { glowIdx: 0 });
    const a = i * 0.9 + 0.5, d = 5 + (i % 4) * 4;
    const f = { m, x: Math.cos(a) * d, z: Math.sin(a) * d, vx: 0, vz: 0, i, cool: 0 };
    p.placeObj(m, f.x, f.z, 0, 1.6, AFLOAT - 0.05);
    floaters.push(f);
  }

  // ---------- shooting stars at night ----------
  const meteor = glowSprite(0xffffff, 1.6, 0);
  const meteorTail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.4, 14, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xdfefff, transparent: true, opacity: 0, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
  meteorTail.geometry.rotateX(Math.PI / 2); meteorTail.geometry.translate(0, 0, 7);
  p.group.add(meteor, meteorTail);
  const met = { t: -1, wait: 6, from: new THREE.Vector3(), to: new THREE.Vector3(), seen: 0, got: false };

  // ---------- on the water: every star of the night, and the small lights near you ----------
  const skyRefl = mirror.points(Array.from({ length: 900 }, (_, i) => ({ p: new THREE.Vector3().fromBufferAttribute(skyStars.geometry.attributes.position, i), c: new THREE.Color().fromBufferAttribute(skyStars.geometry.attributes.color, i), s: 1.5 + 2.4 * Math.pow(Math.random(), 4) })));
  skyRefl.visible = false;
  const lights = mirror.points([...wisps.map(() => ({ p: new THREE.Vector3(0, p.R, 0), c: new THREE.Color(0xbfe8ff), s: 0, k: 1 })), ...floaters.map(() => ({ p: new THREE.Vector3(0, p.R, 0), c: new THREE.Color(0xffb060), s: 0, k: 1 })), { p: new THREE.Vector3(0, p.R, 0), c: new THREE.Color(0xffa540), s: 0, k: 1 },
    ...CONST.flatMap(({ island: [x, z] }) => [[x + 1.6, z + 1.2, 1.3], [x - 1.8, z + 0.6, 0.7]]).map(([x, z, h]) => ({ p: p.surface(p.dir(x, z), h), c: new THREE.Color(0xffb870), s: 1.4, k: 1 }))]);
  let rippleT = 0, drip = 2;

  // ---------- story ----------
  p.clear = cleared;
  let dawnT = -1;
  if (cleared) { p.say(keeper, ['夜が 明ける。何年ぶり だろう、蓮が 咲くのを 見るのは。']); p.u.uLamps.value[0] = 0; }
  const doneCount = () => cons.filter((c) => c.done).length;
  p.onArrive = () => { if (!cleared) app.pou(['水の 中に 星座が ある。でも 空には、穴が あいてる。']); };

  const missingAll = () => { const out = []; for (const c of cons) c.missing.forEach((i) => { if (!c.filled[i]) out.push([c, i]); }); return out; };
  const release = (w) => {
    const miss = missingAll().filter(([c, i]) => !wisps.some((x) => x.flying && x.flying[0] === c && x.flying[1] === i));
    if (!miss.length) { w.held = null; return; }
    const wl = w.g.position;
    miss.sort((a, b) => a[0].world[a[1]].distanceTo(wl) - b[0].world[b[1]].distanceTo(wl));
    w.flying = miss[0]; w.held = null; w.ft = 0; w.from = wl.clone();
    app.audio.glass(1046, { vol: 0.12 });
    if (tod.target < 1) tod.target = 1;
  };
  // drawing lines
  const draw = { from: null, c: null, hand: null, line: null };
  const dragLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), lineMat);
  dragLine.visible = false;
  p.group.add(dragLine);
  let pcPick = null;
  const starTargets = () => {
    const out = [];
    for (const c of cons) if (!c.done && c.filled.every(Boolean)) c.world.forEach((P, i) => out.push({ c, i, pos: p.toWorld(P), r: 2.2 }));
    return out;
  };
  const tryLine = (c, a, b) => {
    if (a === b) return;
    const k = c.lines.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));
    if (k < 0 || c.drawn[k]) { app.audio.wrong(); return; }
    c.drawn[k] = true; c.lineMeshes[k].visible = true;
    app.audio.glass(784 * Math.pow(2, [0, 2, 4, 7, 9][c.drawn.filter(Boolean).length % 5] / 12), { vol: 0.14 });
    if (c.drawn.every(Boolean)) {
      c.done = true;
      app.card(c.name, '', 3);
      app.audio.chord();
      const n = doneCount();
      if (n === 1) p.say(keeper, [`${c.name}。なつかしい 形だねえ。`]);
      if (n === 3) { dawnT = 0; tod.target = 2; p.clear = true; }
    }
  };

  p.update = (dt, ctx) => {
    const t = p.t;
    // the time of day
    tod.v += Math.sign(tod.target - tod.v) * Math.min(Math.abs(tod.target - tod.v), dt / 6);
    applyTod();
    const night = tod.v <= 1 ? tod.v : 2 - tod.v;
    skyStars.material.uniforms.uAlpha.value = night;
    skyStars.material.uniforms.uTime.value = t;
    p.u.uLamps.value[0] = Math.max(0.15, night);
    // constellations
    for (const c of cons) {
      c.sprites.forEach((s, i) => { s.material.opacity = c.filled[i] ? 0.7 + 0.3 * Math.sin(t * 2 + i) : 0; });
      c.holes.forEach((h, i) => { if (h) h.material.opacity = c.filled[i] ? 0 : 0.5 * (0.4 + night * 0.6); });
      const complete = c.filled.every(Boolean), ru = c.refl.material.uniforms;
      ru.uG.value += ((complete && !c.done ? 0.95 : c.done ? 0.4 : 0) - ru.uG.value) * Math.min(1, dt * 2);
      ru.uA.value = 0.5 + night * 0.5;
      if (c.done) { c.open = Math.min(1, c.open + dt * 0.4); c.lotus.scale.setScalar(0.35 + c.open * 0.75); }
    }
    // wisps: drift, flee your hands a little, can be caught
    for (const w of wisps) {
      if (w.used) continue;
      if (w.flying) {
        w.ft += dt / 1.6;
        const [c, i] = w.flying, to = c.world[i];
        const k = Math.min(1, w.ft);
        w.g.position.lerpVectors(w.from, to, k * k).addScaledVector(w.from.clone().normalize(), Math.sin(k * Math.PI) * 4);
        if (k >= 1) {
          w.used = true; w.g.visible = false;
          c.filled[i] = true;
          app.audio.glass(1318, { vol: 0.14 });
          app.audio.note(4);
          if (c.filled.every(Boolean)) app.pou(c.ci === 0 && doneCount() === 0 ? ['水の 中の 線を まねして、星と 星を なぞって ごらん。'] : ['星が そろった。線を なぞろう。']);
        }
        continue;
      }
      if (w.held) {
        const h = w.held;
        if (h === 'pc') w.g.position.copy(p.toLocal(ctx.carryPoint));
        else w.g.position.copy(p.toLocal(h.pos));
        continue;
      }
      // flee slowly from a hand that comes close
      for (const h of ctx.hands) {
        const wl = p.toWorld(w.g.position);
        const d = wl.distanceTo(h.pos);
        if (d < 1.0 && d > 0.25) {
          const away = p.toLocal(wl.clone().add(wl.clone().sub(h.pos).setY(0).normalize().multiplyScalar(0.6 * dt)));
          const dd = away.clone().normalize();
          const m = Math.hypot(w.x - w.home[0], w.z - w.home[1]);
          if (m < 3) { w.x += (away.x - w.g.position.x) * 0.9; w.z += (away.z - w.g.position.z) * 0.9; void dd; }
        }
      }
      const bob = Math.sin(t * 1.3 + w.ph) * 0.15;
      const dx = Math.cos(t * 0.3 + w.ph) * 0.6, dz = Math.sin(t * 0.27 + w.ph) * 0.6;
      const d = p.dir(w.x + dx, w.z + dz);
      w.g.position.copy(d).multiplyScalar(p.R + Math.max(0, p.height(d)) + w.y + bob);
    }
    // catching and releasing
    const free = wisps.filter((w) => !w.used && !w.flying);
    for (const w of free) {
      const wl = p.toWorld(w.g.position);
      w.wd = Math.hypot(wl.x - ctx.headWorld.x, wl.z - ctx.headWorld.z);
      if (!w.held) {
        const g = grabTrack(ctx, wl, 0.32, w.st);
        if (g.down) { w.held = g.hand; app.audio.glass(1568, { vol: 0.06 }); }
      } else if (w.held !== 'pc') {
        const h = w.held;
        if (Math.random() < 0.2) ctx.rumble(h, 0.08, 20);
        if (!h.grab) {
          w.st.hand = null; h.held = null;
          if (h.pos.y > ctx.headWorld.y - 0.12) release(w);
          else w.held = null;
        }
      }
    }
    if (ctx.pointer) {
      if (pcHeld) {
        if (ctx.pointer.down) { release(pcHeld); pcHeld = null; }
        if (!ctx.demo) app.hint('クリックで 空へ 放つ');
      } else {
        const ts = free.map((w) => ({ pos: p.toWorld(w.g.position), r: 0.6 }));
        const i = ctx.pick(ts, 10);
        if (i >= 0) { app.crossOn = true; if (!ctx.demo) app.hint('クリックで つかまえる'); }
        if (i >= 0 && ctx.pointer.down) { pcHeld = free[i]; pcHeld.held = 'pc'; app.audio.glass(1568, { vol: 0.06 }); }
      }
    }
    const near = free.filter((w) => !w.held).sort((a, b) => a.wd - b.wd)[0], lost = missingAll();
    if (free.some((w) => w.held) && lost.length > 3) app.guide('手を 高く 上げて、はなす', 'raise1');
    else if (lost.length > 5 && near && near.wd < 1.8) app.guide('あわい 光を、そっと つかむ', 'grip', p.toWorld(near.g.position));
    if (lost.length) near ? app.setGoal(`星を 空へ 返す　${7 - lost.length} / 7`, near.x, near.z, near.y) : app.setGoal(`星を 空へ 返す　${7 - lost.length} / 7`);
    else if (!p.clear) { const c = cons.find((q) => !q.done); app.setGoal(`星座を なぞる　${doneCount()} / 3`, c.island[0], c.island[1], 3); }
    else if (save.lights.lake) app.setGoal('光の 柱から、つぎの 星へ', 7.6, -1.6, 1.4);
    else if (p.gave) app.setGoal('舟守りに 会う', keeper.x, keeper.z, 1.5);
    else app.setGoal('');
    // drawing the lines (VR: point + trigger held, drag to the next star; PC: click one star, then the next)
    const ts = starTargets();
    if (ctx.vr) {
      if (!draw.from) {
        for (const h of ctx.hands) {
          if (!h.trigDown) continue;
          let best = null, bd = 7;
          for (const s of ts) { const a = THREE.MathUtils.radToDeg(s.pos.clone().sub(h.rayOrigin).normalize().angleTo(h.rayDir)); if (a < bd) { bd = a; best = s; } }
          if (best) { draw.from = best; draw.hand = h; app.audio.tick(); }
        }
      } else {
        const h = draw.hand;
        const tip = h.rayOrigin.clone().addScaledVector(h.rayDir, draw.from.pos.distanceTo(h.rayOrigin));
        dragLine.geometry.setFromPoints([draw.from.c.world[draw.from.i], p.toLocal(tip)]);
        dragLine.visible = true;
        if (!h.trig) {
          let best = null, bd = 7;
          for (const s of ts) { if (s.c !== draw.from.c) continue; const a = THREE.MathUtils.radToDeg(s.pos.clone().sub(h.rayOrigin).normalize().angleTo(h.rayDir)); if (a < bd) { bd = a; best = s; } }
          if (best) tryLine(draw.from.c, draw.from.i, best.i);
          draw.from = null; dragLine.visible = false;
        }
      }
      for (const h of ctx.hands) h.laser.visible = ts.length > 0 || !!draw.from;
      if (ts.length && !app.guideIn.text && cons.every((c) => c.drawn.filter(Boolean).length < 2)) app.guide('トリガーを 押したまま、星を なぞる', 'line');
    } else if (ctx.pointer && !pcHeld) {
      const i = ctx.pick(ts, 60);
      if (i >= 0) app.crossOn = true;
      if (i >= 0 && ctx.pointer.down) {
        const s = ts[i];
        if (pcPick && pcPick.c === s.c) { tryLine(s.c, pcPick.i, s.i); pcPick = null; dragLine.visible = false; }
        else { pcPick = s; app.audio.tick(); }
      }
      if (pcPick) {
        dragLine.geometry.setFromPoints([pcPick.c.world[pcPick.i], p.toLocal(ctx.pointer.origin.clone().addScaledVector(ctx.pointer.dir, 30))]);
        dragLine.visible = true;
      }
      if (ts.length && !ctx.demo) app.hint(pcPick ? 'となりの 星を クリック' : '星を クリックして 線を 結ぶ');
    }
    // flick the floating lanterns
    for (const f of floaters) {
      f.cool -= dt;
      const fw = p.toWorld(f.m.position);
      const hit = f.cool <= 0 && (ctx.hands.some((h) => h.pos.distanceTo(fw) < 0.4) || fw.distanceTo(ctx.headWorld.clone().setY(fw.y)) < 0.6 || pcClick(ctx, fw, 0.5));
      if (hit) {
        f.cool = 1;
        app.audio.glass(523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][f.i] / 12), { vol: 0.12 });
        const away = fw.clone().sub(ctx.headWorld).setY(0).normalize();
        const a = p.toLocal(fw.clone().add(away)).sub(f.m.position);
        f.vx = a.x * 1.4; f.vz = a.z * 1.4; f.spin = 3;
        if (!save.extras.lake && floaters.filter((x) => x.cool > -30).length >= 5) { save.extras.lake = true; app.saveNow(); }
      }
      // slide on the water
      if (Math.abs(f.vx) + Math.abs(f.vz) > 0.01) {
        const pos = f.m.position.clone().add(new THREE.Vector3(f.vx, 0, f.vz).multiplyScalar(dt));
        const d = pos.normalize();
        f.m.position.copy(d).multiplyScalar(p.R + Math.max(0, p.height(d)));
        f.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
        f.vx *= 1 - dt * 0.6; f.vz *= 1 - dt * 0.6;
      }
      f.spin = (f.spin || 0) * (1 - dt);
      f.m.rotateY(dt * (0.2 + f.spin));
    }
    // lamps, wisps and your own ぽう on the water
    {
      const a = lights.geometry.attributes, put = (i, v, on) => { a.position.setXYZ(i, v.x, v.y, v.z); a.dat.setX(i, on); };
      let k = 0;
      for (const w of wisps) put(k++, w.g.position, w.used ? 0 : 1.5);
      for (const f of floaters) put(k++, _p.copy(f.m.position).setLength(f.m.position.length() + 0.35), 0.8 + 0.8 * night);
      put(k++, p.toLocal(app.lantern.group.getWorldPosition(_p), _p), 0.9);
      a.position.needsUpdate = a.dat.needsUpdate = true;
      skyRefl.material.uniforms.uA.value = night;
      skyRefl.visible = night > 0.02;
      // touch the water with a hand: a ring, a drop of sound
      for (const h of ctx.hands) {
        p.toLocal(h.pos, _p);
        const wet = _p.length() < p.R + 0.05 && p.height(_q.copy(_p).normalize()) < 0;
        h.wetT = (h.wetT || 0) - dt;
        if (wet && h.wetT < 0) { h.wetT = 0.22; mirror.ring(_p); ctx.rumble(h, 0.2, 30); app.audio.glass(784 * Math.pow(2, [0, 2, 4, 7, 9][Math.floor(Math.random() * 5)] / 12), { vol: 0.04, dec: 1.4 }); }
      }
      // now and then a fish, or a leaf, or nothing you can see
      drip -= dt;
      if (drip < 0) { drip = 1.2 + Math.random() * 2.5; const pd = p.playerDir(ctx.headWorld.x, ctx.headWorld.z); _p.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.36).add(pd).normalize(); if (p.height(_p) < 0) mirror.ring(_p.multiplyScalar(p.R)); }
    }
    // rings around your feet while you walk in the water
    rippleT -= dt;
    if (app.walkSpeedNow > 0.3 && rippleT < 0 && p.height(p.playerDir(ctx.headWorld.x, ctx.headWorld.z)) < 0) {
      rippleT = 0.35;
      mirror.ring(p.playerDir(ctx.headWorld.x, ctx.headWorld.z).multiplyScalar(p.R));
      if (Math.random() < 0.5) app.audio.noise(0.25, { freq: 700, vol: 0.03 });
    }
    // shooting stars (night): look at one while it falls → 5 star dust
    if (night > 0.6 || dawnT >= 0) {
      if (met.t < 0) {
        met.wait -= dt;
        if (met.wait < 0) {
          met.t = 0; met.got = false; met.seen = 0;
          const pd = p.playerDir(ctx.headWorld.x, ctx.headWorld.z);
          const side = new THREE.Vector3().crossVectors(pd, V(Math.random() - 0.5, 0.2, Math.random() - 0.5)).normalize();
          met.from.copy(pd).multiplyScalar(p.R + 120).addScaledVector(side, 60).addScaledVector(new THREE.Vector3().crossVectors(side, pd), 40);
          met.to.copy(met.from).addScaledVector(side, -90).addScaledVector(pd, -30);
        }
      } else {
        met.t += dt / (dawnT >= 0 ? 1.1 : 1.6);
        meteor.position.lerpVectors(met.from, met.to, met.t);
        meteorTail.position.copy(meteor.position);
        meteorTail.lookAt(met.from.clone().applyQuaternion(p.group.quaternion).add(p.group.position));
        const a = Math.sin(met.t * Math.PI);
        meteor.material.opacity = a; meteorTail.material.opacity = a * 0.5;
        const dirTo = p.toWorld(meteor.position.clone()).sub(ctx.headWorld).normalize();
        if (THREE.MathUtils.radToDeg(dirTo.angleTo(ctx.headDir)) < 12) met.seen += dt;
        if (!met.got && met.seen > 0.5) { met.got = true; app.addDust(5); app.audio.chord(); app.pou(['流れ星だ。……星くずが 5つ。']); }
        if (met.t >= 1) { met.t = -1; met.wait = dawnT >= 0 ? 1.5 + Math.random() * 2 : 8 + Math.random() * 10; meteor.material.opacity = 0; meteorTail.material.opacity = 0; }
      }
    }
    // dawn: lotus everywhere, then the light
    if (dawnT >= 0) {
      dawnT += dt;
      lotusField.forEach((l, i) => { const k = THREE.MathUtils.clamp((dawnT - i * 0.4) / 2, 0, 1); l.scale.setScalar(0.01 + k * 0.8); });
      if (dawnT > 1 && dawnT - dt <= 1) for (let k = 0; k < 6; k++) app.audio.glass(523 * Math.pow(2, [0, 4, 7, 12, 16, 19][k] / 12), { t: app.audio.t + k * 0.5, vol: 0.08, dec: 5 });
      if (dawnT > 9 && !p.gave) {
        p.gave = true;
        p.say(keeper, ['夜が 明ける。何年ぶり だろう、蓮が 咲くのを 見るのは。', '水は なんでも 映す。あんたの 灯りも、ちゃんと 映って いたよ。これを お持ち。']);
        keeper.onDone = () => { app.receiveLight('lake'); app.pou(['ひんやり して、きれいな 火。水の においが するよ。']); keeper.onDone = null; };
        if (p.distTo(keeper.x, keeper.z, ctx.headWorld.x, ctx.headWorld.z) > 3.5) app.pou(['舟守りさんの ところへ 帰ろう。']);
      }
    }
    // the deer lifts its head if you come slowly
    for (const d of deer) if (d && d.root) { /* idle */ }
    for (const [i, d] of ducks.entries()) {
      if (!d || !d.root) continue;
      const a = t * 0.12 + i * 0.6;
      p.frame(-4.5 + Math.cos(a) * 3, 5 + Math.sin(a) * 3, -a + Math.PI, 1.4, 0.17).decompose(d.root.position, d.root.quaternion, d.root.scale);
    }
  };
  p.status = () => ({ filled: cons.map((c) => c.filled.filter(Boolean).length + '/' + c.filled.length), lines: cons.map((c) => c.drawn.filter(Boolean).length + '/' + c.lines.length), done: doneCount(), tod: +tod.v.toFixed(2), wispsLeft: wisps.filter((w) => !w.used).length });
  p.debug = { cons, wisps, release, tryLine, keeper: [keeper.x, keeper.z] };
  p.spaceStars = 0;
  p.finish();
  for (const o of [p.bed, p.mesh, keeper?.actor.root, ...deer.map((d) => d?.root), ...ducks.map((d) => d?.root), ...floaters.map((f) => f.m)]) if (o) mirror.twin(o);
  p.orient(0);
  return p;
}
