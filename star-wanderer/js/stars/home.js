// js/stars/home.js — ふたば星 (DESIGN 6.1, 8.3). The beginning: take the lantern, pull the five 星割りの芽,
// ride the volcano's updraft. The end: lift the glass dome, send the lights to the sky, the flower opens.
import * as THREE from 'three';
import { Planet, grabTrack, pcHold, pcClick, noise3 } from '../planet.js';
import { envState } from '../env.js';
import { starPoints } from '../env.js';
import { paint, glowSprite, starSprite, sproutMesh, glassDome, NightFlower, volcanoGeometry, Motes, Sparkles, TAU } from '../fx.js';
import { STAR_INFO } from './index.js';
import * as Save from '../save.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
// golden hour: a deep violet zenith, a peach horizon, a pink haze below; the low sun lights the grass gold
const DUSK = envState({
  top: '#25236e', horizon: '#ffc48e', bottom: '#ff9fbd', sunDir: V(0.9, 0.09, 0.35), sunColor: '#ffd290', sunSize: 0.08, glow: 1.0,
  hemiSky: '#d8caff', hemiGround: '#6f9a5a', hemi: 1.3, light: '#ffd6a6', lightInt: 1.7, lightDir: V(0.75, 0.5, 0.3), fog: '#ffc6c4', fogDensity: 0.008,
});
const NIGHT = envState({
  top: '#081040', horizon: '#2a3a80', bottom: '#161c48', sunDir: V(0.9, 0.09, 0.35), sunColor: '#8090ff', sunSize: 0, glow: 0, nebula: 0.75,
  hemiSky: '#9aa8f0', hemiGround: '#2a3a40', hemi: 1.0, light: '#c8d4ff', lightInt: 0.9, lightDir: V(-0.3, 0.8, 0.4), fog: '#101638', fogDensity: 0.006,
});

const SPROUTS = [[3.6, -1.2], [7.5, 6], [2, 14.5], [-7, 11.5], [-5.2, 3.8]];
const ROCK = 3; // the sprout on top of the rock
const SHY = 2;  // the shy sprout: runs away twice when it hears you walk up
const SHY_HOPS = [[-1.5, 17.5], [5.5, 12.5]];

const LINES_START = ['やあ、星渡り。やっと 火が ついたよ。ぼくは ぽう。', '見て。この星の 芽が、また 大きく なってる。根が 星を 割る まえに、抜いて しまおう。', 'つかんで、まっすぐ 上へ。そう、すぽん。'];
const LINES_DONE = ['きれいに なったね。……でも、花は まだ つぼみの まま。', '空の 星が 暗いんだ。消えたんじゃ ない。みんな、困って 灯りを 出せずに いる。', '火山の 風に 乗って、たずねて みよう。腕を、翼みたいに 広げて。'];

export async function build(app, opts = {}) {
  const save = app.save;
  const p = new Planet(app, { id: 'home', ...STAR_INFO.home, walk: 1.5, grade: { hue: 0.95, pull: 0.12, sat: 1.05, light: 1.02, tint: new THREE.Color('#ffb0a0'), tintAmt: 0.08 } });
  p.hillAmp = 0.22;
  // a winding sandy path round the planet: from the house, past where you land, to the volcano and on round the back
  const pathAt = (d) => Math.abs(d.x + 0.07 * Math.sin(Math.atan2(d.y, d.z) * 3)) < 0.055;
  p.groundColor = (c, d) => {
    const n = noise3(d.x * 6, d.y * 6, d.z * 6), m = noise3(d.x * 17 + 4, d.y * 17, d.z * 17);
    c.setHSL(0.26 + n * 0.06, 0.55, 0.4 + n * 0.12 + m * 0.05);
    const pd = Math.abs(d.x + 0.07 * Math.sin(Math.atan2(d.y, d.z) * 3));
    if (pd < 0.07) c.lerp(new THREE.Color('#e2c38e'), (1 - pd / 0.07) * 0.85);
  };
  const all = Save.lightCount(save) === 4;
  const ending = opts.ending || (all && save.home === 1 && !opts.retry);
  const night = save.home === 2 || ending;
  p.env = envState();
  Object.assign(p, { ending: false, endingReady: ending });
  const dark = ending && save.home !== 2; // before the lights go up the night has no stars yet
  for (const k of Object.keys(DUSK)) p.env[k] = (night ? NIGHT : DUSK)[k].clone ? (night ? NIGHT : DUSK)[k].clone() : (night ? NIGHT : DUSK)[k];

  if (dark) p.env.nebula = 0;

  // the rock under the last sprout (jump onto it)
  const [rx, rz] = SPROUTS[ROCK];
  p.bumps.push({ dir: p.dir(rx, rz), r: 1.15, h: 1.0, flat: true });

  await p.load(['hut', 'chair', 'watering_can', 'well', 'lantern_post', 'picket_fence', 'pine', 'rock_a', 'rock_b', 'boulder', 'wildflower', 'windmill', 'lotus', 'brass_lamp']);
  p.buildGround(48);
  p.add('hut', 0, -3.3, 0, 1.9, { collide: 1.3 });
  p.add('picket_fence', -2.7, -4.0, 0.3, 0.55);
  p.add('picket_fence', 2.7, -4.0, -0.3, 0.55);
  p.add('chair', -2.3, -1.4, 0.9, 1.0, { collide: 0.4 });
  p.add('well', -3.2, 4.4, 2.2, 1.0, { collide: 0.6 });
  p.add('pine', 4.6, -4.2, 0, 1.2, { collide: 0.5 });
  p.add('pine', -9, -6, 1, 0.9, { collide: 0.5 });
  p.add('rock_a', 5.5, 1.5, 1, 1, { collide: 0.5 });
  p.add('rock_b', -1.5, 9, 2, 1.2);
  p.add('rock_a', 10, -10, 0.4, 1.3, { collide: 0.6 });
  p.add('boulder', rx, rz, 0.4, 1.45);
  const postKept = p.add('lantern_post', 1.05, -1.7, -0.6, 0.72, { keep: ['lantern'], collide: 0.25 });
  // a few tall wildflowers by the house
  for (const [x, z, sc] of [[-1.6, -4.4, 1.6], [1.7, -4.5, 1.4], [-3.8, -2.6, 1.8], [3.3, -2.9, 1.5], [-4.2, 3.2, 1.7]]) p.add('wildflower', x, z, x * 3, sc);
  // the meadow: swaying grass and little flowers everywhere (two instanced draws), off the path and the house
  const avoid = [{ dir: p.dir(0, -3.3), r: 1.6 }, { dir: p.dir(0.5, 6.2), r: 1.1 }, { dir: p.dir(rx, rz), r: 1.3 }, { dir: p.dir(-1.3, -1.9), r: 0.5 }];
  p.grass(2400, (c, d, r) => c.setHSL(0.25 + r() * 0.07, 0.55 + r() * 0.15, 0.36 + r() * 0.18), { height: 0.24, widen: 2.4, avoid, where: (d) => !pathAt(d) });
  const petals = ['#ffffff', '#ffe36e', '#ffb6d0', '#c9b4ff', '#ffd0a0', '#9ad8ff'];
  p.flowers(520, (c, d, r) => c.set(petals[Math.floor(r() * petals.length)]), { height: 1.1, avoid, where: (d, r) => !pathAt(d) && noise3(d.x * 5 + 9, d.y * 5, d.z * 5) > 0.42 });
  p.u.uWind.value = 0.35;
  // the air glows at the horizon; soft clouds float all around; a ringed planet and a pale moon hang in the sky
  p.atmosphere('#ffc0d0', { height: 3.5, strength: 0.75 });
  p.cloudSea(48, { inner: 30, outer: 80, colors: ['#ffc9c2', '#ffe2c6', '#e6c8ff', '#ffd4e8'], size: [16, 34], opacity: night ? 0.25 : 0.8 });
  {
    const pl = new THREE.Mesh(new THREE.SphereGeometry(26, 40, 24), new THREE.MeshLambertMaterial({ color: 0xb7c8ff, emissive: 0x1a1838, fog: false }));
    pl.position.copy(V(-0.7, 0.55, -0.6)).multiplyScalar(380); pl.scale.setScalar(0.8);
    const ringTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 4; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(255,220,240,0)'); g.addColorStop(0.3, 'rgba(255,214,236,0.7)'); g.addColorStop(0.55, 'rgba(210,200,255,0.25)'); g.addColorStop(0.75, 'rgba(255,236,214,0.6)'); g.addColorStop(1, 'rgba(255,240,220,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const rg = new THREE.RingGeometry(44, 78, 64, 1);
    const uv = rg.attributes.uv, pos = rg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - 44) / 34, 0.5);
    const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    ring.rotation.set(1.25, 0.3, 0.2);
    pl.add(ring);
    p.group.add(pl);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshLambertMaterial({ color: 0xfff0dc, emissive: 0x2a2018, fog: false }));
    moon.position.copy(V(-0.45, 0.6, 0.65)).multiplyScalar(300);
    p.group.add(moon);
  }
  // fireflies drifting over the meadow
  {
    const pts = [];
    let fs = 17;
    const fr = () => ((fs = (fs * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 80; i++) {
      const z = fr() * 2 - 1, a = fr() * TAU, r = Math.sqrt(1 - z * z);
      const d = new THREE.Vector3(Math.cos(a) * r, z, Math.sin(a) * r);
      pts.push({ p: d.multiplyScalar(p.R + p.height(d) + 0.4 + fr() * 1.8), c: new THREE.Color().setHSL(0.13 + fr() * 0.06, 0.9, 0.7), s: 0.05 + fr() * 0.04 });
    }
    const ff = new Sparkles(pts, { wobble: 0.45, speed: 0.6 });
    p.group.add(ff.points);
    p.updaters.push((dt) => ff.update(dt));
  }
  // the volcano (takeoff)
  const vx = 0.5, vz = 6.2;
  const vg = paint(volcanoGeometry(), (c, i, g) => { const y = g.attributes.position.getY(i); c.setHSL(0.04, 0.35, 0.22 + y * 0.3); }, { glow: '#000' });
  p.builder.addGeometry(vg.clone(), p.frame(vx, vz, 0, 1.2));
  p.colliders.push({ dir: p.dir(vx, vz), r: 0.5 });
  const crater = glowSprite(0xff9a40, 1.4, 0.9);
  p.placeObj(crater, vx, vz, 0, 1, 0.62);
  const steam = new Motes(26, 0xffe8d8, { spread: 0.25, height: 2.2, speed: 0.5, size: 0.2, additive: false, opacity: 0.35 });
  p.placeObj(steam.points, vx, vz, 0, 1, 0.55);
  p.updaters.push((dt) => { steam.update(dt); crater.material.opacity = 0.7 + Math.sin(p.t * 3) * 0.15; });
  p.takeoff(vx, vz, 0xffc8a0, 1.4);
  p.canTakeoff = () => save.home >= 1 && !p.ending;
  // the updraft only shows once the journey can begin
  p.takeoffBeam.visible = p.takeoffMotes.visible = save.home >= 1;
  p.u.uLamps.value[0] = night ? 1 : 0.75; // the house's windows are lit at dusk

  // the glass dome and the flower
  const dx = -1.3, dz = -1.9;
  p.add('rock_b', dx, dz, 0, 0.6);
  const flower = new NightFlower();
  const dome = glassDome();
  const flowerBase = new THREE.Group();
  p.placeObj(flowerBase, dx, dz, 0, 1, 0.28);
  flowerBase.add(flower.group);
  const domeHome = new THREE.Vector3(0, 0, 0);
  flowerBase.add(dome);
  p.colliders.push({ dir: p.dir(dx, dz), r: 0.45 });
  if (night && save.home === 2) { flower.setOpen(1); dome.position.set(0.55, -0.2, 0.1); dome.rotation.z = 1.4; }

  // the sky: a few faint stars at dusk, all of them at the end; the four planets you visited
  const stars = starPoints(1300, 280, 1.6, 21);
  stars.material.uniforms.uCount.value = night && save.home === 2 ? Math.min(1300, 200 + save.dust) : 24;
  stars.material.uniforms.uAlpha.value = night ? 1 : 0.5;
  stars.renderOrder = -8;
  p.group.add(stars);
  const big = {};
  const bigDirs = { wind: V(0.5, 0.75, -0.4), lake: V(-0.6, 0.7, -0.3), clock: V(0.2, 0.8, 0.55), smoke: V(-0.4, 0.6, 0.65) };
  for (const k of Save.STAR_IDS) {
    const sp = glowSprite(STAR_INFO[k].color, 14, night && save.home === 2 ? 1 : 0.18);
    sp.position.copy(bigDirs[k]).multiplyScalar(260);
    p.group.add(sp);
    big[k] = sp;
  }
  p.updaters.push(() => { stars.material.uniforms.uTime.value = p.t; });

  // souvenirs of the four planets (after the journey)
  if (night) {
    const ws = p.standalone('windmill'); p.placeObj(ws, -2.4, -2.7, 0.6, 0.12);
    const ls = p.standalone('lotus'); p.placeObj(ls, -0.2, -1.1, 0, 0.25);
    const lamp = p.standalone('brass_lamp', { glowIdx: 0 }); p.placeObj(lamp, -2.0, -0.6, 0.5, 0.35);
    const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), new THREE.MeshLambertMaterial({ color: 0xe0b050, emissive: 0x442200 }));
    watch.rotation.x = Math.PI / 2;
    const wg = new THREE.Group(); wg.add(watch);
    p.placeObj(wg, 1.05, -1.62, 0, 1, 1.05);
    p.u.uLamps.value[0] = 1;
  }

  // the lantern on its post at the very start
  const hook = postKept.lantern;
  if (hook) hook.visible = false;
  const lanternSt = {};
  let lanternFly = -1;
  if (save.home === 0 && !opts.ending) {
    app.lantern.setLit(false);
    const holder = new THREE.Group();
    holder.position.copy(hook ? hook.position : p.surface(p.dir(1.05, -1.7), 1.2));
    holder.quaternion.copy(hook ? hook.quaternion : new THREE.Quaternion());
    p.group.add(holder);
    holder.add(app.lantern.group);
    app.lantern.group.position.set(0, 0.05, 0);
    p.lanternOnPost = true;
    const beacon = glowSprite(0xffd890, 0.7, 0.6);
    holder.add(beacon);
    p.updaters.push(() => { beacon.visible = !!p.lanternOnPost; beacon.material.opacity = 0.35 + Math.sin(p.t * 3) * 0.25; });
  }

  // the five sprouts
  const sprouts = [];
  if (save.home === 0) {
    SPROUTS.forEach(([x, z], i) => {
      const m = sproutMesh();
      m.scale.setScalar(1.05);
      p.placeObj(m, x, z, i, 1, 0); // (the rock sprout stands on the rock: the ground there is the rock's top)
      sprouts.push({ m, x, z, st: {}, pc: {}, rise: 0, pulled: false, base: m.position.clone() });
    });
  }
  let pulledCount = 0;
  const sproutStarDir = (x, z) => { const up = p.dir(x, z); return up.add(new THREE.Vector3(Math.sin(x), 0.25, Math.cos(z)).multiplyScalar(0.15)).normalize(); };
  for (const [i, sp] of sprouts.entries()) { sp.dir = p.dir(sp.x, sp.z); sp.shy = i === SHY ? 2 : 0; sp.dive = -1; sp.popT = -1; }
  const newStars = [];
  let reached = false, trail = null, run = 0, runT = 0, idleT = 0, rockSaid = false;
  if (save.home >= 1) for (const [i, [x, z]] of SPROUTS.entries()) { const st = starSprite(0xffe8ff, 22, 1); st.position.copy(sproutStarDir(x, z)).multiplyScalar(250); p.group.add(st); newStars.push({ s: st, t: 2, i }); }
  const nearest = (from) => sprouts.filter((x) => !x.pulled).sort((a, b) => a.dir.angleTo(from) - b.dir.angleTo(from))[0];
  // a trail of glittering star dust from a point on the planet to the nearest sprout left
  const layTrail = (from) => {
    if (trail) { trail.sp.dispose(); trail = null; }
    const t = nearest(from);
    if (!t) return;
    const ang = from.angleTo(t.dir), len = ang * p.R;
    const axis = new THREE.Vector3().crossVectors(from, t.dir).normalize();
    const dirs = [], pts = [];
    for (let k = 1; ; k++) {
      const dist = k * 0.8;
      if (dist > len - 1.0) break;
      const d = from.clone().applyAxisAngle(axis, dist / p.R).normalize();
      dirs.push(d);
      pts.push({ p: d.clone().multiplyScalar(p.R + p.height(d) + 0.45 + Math.sin(k * 1.7) * 0.08), c: new THREE.Color().setHSL(0.12 + (k % 3) * 0.03, 0.9, 0.75), s: 0.11 });
    }
    if (!dirs.length) return;
    const sp = new Sparkles(pts, { wobble: 0.05, speed: 1.5 });
    p.group.add(sp.points);
    trail = { sp, dirs, got: dirs.map(() => false) };
  };

  // watering can: grab it and tilt it — water falls and little flowers open (up to 10)
  const can = p.standalone('watering_can');
  p.placeObj(can, 1.9, -2.5, 0.4, 1.4);
  const canHome = { pos: can.position.clone(), q: can.quaternion.clone() };
  const canSt = {}, canPc = {};
  let pourT = 0, bloomed = 0;
  const water = new Motes(20, 0x9fd8ff, { spread: 0.05, height: -0.9, speed: -1.6, size: 0.05, opacity: 0.8 });
  water.points.visible = false;
  p.group.add(water.points);
  const blooms = [];
  const bloomAt = (local) => {
    if (bloomed >= 10) return;
    bloomed++;
    const f = new THREE.Group();
    const col = new THREE.Color().setHSL(Math.random(), 0.6, 0.75);
    for (let i = 0; i < 5; i++) {
      const pe = new THREE.Mesh(new THREE.CircleGeometry(0.04, 6), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide }));
      pe.position.set(Math.cos((i * TAU) / 5) * 0.035, 0.12, Math.sin((i * TAU) / 5) * 0.035);
      pe.rotation.x = -Math.PI / 2;
      f.add(pe);
    }
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 4), new THREE.MeshLambertMaterial({ color: 0x4f8a3c }));
    st.position.y = 0.06; f.add(st);
    const d = local.clone().normalize();
    f.position.copy(d).multiplyScalar(p.R + p.height(d));
    f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    f.scale.setScalar(0.01);
    p.group.add(f);
    blooms.push(f);
    app.audio.note(2 + bloomed % 5);
    if (bloomed >= 10 && !save.extras.home) { save.extras.home = true; app.saveNow(); }
  };

  // a line by the chair, the star in the well (once each)
  let chairSaid = false;
  const wellStar = glowSprite(0xfff4c0, 0.25, 0.9);
  p.placeObj(wellStar, -3.2, 4.4, 0, 1, 0.15);

  // ---------- the ending (DESIGN 8.3) ----------
  const end = { step: 0, t: 0, domeSt: {}, domePc: {}, lift0: null, raiseT: 0, count: 24 };
  const finale = ['消えた 星は、ひとつも なかった。', 'みんな、すこし 困って いた だけ。', 'この 花が 咲く 夜は、もう ひとりの 夜じゃ ない。'];
  const motes = new Motes(30, 0xfff0c0, { spread: 0.25, height: 2.5, speed: 0.35, size: 0.08 });
  motes.points.visible = save.home === 2;
  flowerBase.add(motes.points);
  const rising = [];

  p.onStart = () => {
    if (p.endingReady && !p.ending) { p.ending = true; end.step = 1; end.t = 0; app.pou(['ただいま。……さあ、覆いを 外して あげよう。']); }
  };
  p.onArrive = () => {
    if (save.home === 0) return;
    if (p.endingReady) return;
    const n = Save.lightCount(save);
    if (n < 4) app.pou([`まだ 足りないね。あと ${4 - n}つ。`]);
    else if (save.home === 2) app.pou(['おかえり。花が、ちゃんと 咲いてる。']);
  };

  // pulled sprouts rocket up, trailing sparks, and become new stars in the sky (also after the fifth)
  const flyAndStars = (dt) => {
    for (const sp of sprouts) {
      if (!(sp.fly >= 0 && sp.pulled)) continue;
      sp.fly += dt;
      const up = sp.base.clone().normalize();
      sp.m.position.addScaledVector(up, dt * (2 + sp.fly * 14));
      sp.m.rotation.y += dt * 9;
      sp.m.scale.multiplyScalar(1 - dt * 0.5);
      sp.sparkT = (sp.sparkT || 0) - dt;
      if (sp.sparkT < 0) { sp.sparkT = 0.07; p.burst(sp.m.position.clone(), 0xe8b8ff, { n: 3, speed: 0.6, life: 0.7, size: 0.1 }); }
      if (sp.fly > 1.3) {
        sp.m.visible = false; sp.fly = -1;
        const star = starSprite(0xffe8ff, 22, 0);
        star.position.copy(sproutStarDir(sp.x, sp.z)).multiplyScalar(250);
        p.group.add(star);
        newStars.push({ s: star, t: 0, i: newStars.length });
        app.audio.glass(1568, { vol: 0.12 });
      }
    }
    for (const ns of newStars) { ns.t += dt; ns.s.material.opacity = Math.min(1, ns.t / 1.2) * (0.75 + 0.25 * Math.sin(p.t * 2.5 + ns.i)); ns.s.material.rotation = Math.sin(p.t * 0.7 + ns.i) * 0.2; }
  };

  p.update = (dt, ctx) => {
    const head = ctx.headWorld;
    // 1. take the lantern off its post
    if (p.lanternOnPost) {
      const lp = app.lantern.group.getWorldPosition(new THREE.Vector3());
      const g = grabTrack(ctx, lp, 0.3, lanternSt);
      const pc = pcClick(ctx, lp, 0.35);
      if (!ctx.vr && !ctx.demo) app.hint(app.input.isTouch ? 'ランタンを タップ' : 'ランタンを クリック');
      if (Math.hypot(lp.x - head.x, lp.z - head.z) > 0.85) app.guide('左の スティックで、ランタンの そばへ', 'stick', lp);
      else app.guide('手を のばして、グリップで つかむ', 'grip', lp);
      if (g.down || pc) {
        p.lanternOnPost = false;
        app.body.attach(app.lantern.group);
        lanternFly = 0;
        app.lantern.setLit(true);
        app.audio.chord();
        app.pou(LINES_START);
        layTrail(p.playerDir(head.x, head.z));
        if (g.hand) { ctx.rumble(g.hand, 0.6, 120); lanternSt.hand.held = null; lanternSt.hand = null; }
      }
    }
    if (lanternFly >= 0) {
      lanternFly = Math.min(1, lanternFly + dt * 1.2);
      app.lantern.group.position.lerp(app.lanternHome, Math.min(1, dt * 5));
      app.lantern.group.quaternion.slerp(new THREE.Quaternion(), Math.min(1, dt * 5));
      if (lanternFly >= 1) { app.lantern.group.position.copy(app.lanternHome); app.lantern.group.quaternion.identity(); lanternFly = -1; }
    }
    // 2. the sprouts: they sway and breathe, shiver when you come close; pull one and it flies up to be a star
    if (save.home === 0 && !p.lanternOnPost) {
      const pd = p.playerDir(head.x, head.z);
      let near1 = false;
      for (const [i, sp] of sprouts.entries()) {
        const u = sp.m.userData;
        if (!sp.pulled) {
          const near = pd.angleTo(sp.dir) * p.R;
          const shiver = near < 3.2 ? Math.sin(p.t * 26 + i) * 0.07 : 0;
          u.body.rotation.z = Math.sin(p.t * 1.7 + i * 1.3) * 0.12 + shiver;
          u.body.rotation.x = Math.sin(p.t * 1.3 + i) * 0.06;
          u.bud.scale.setScalar(1 + Math.sin(p.t * 3 + i) * 0.18);
          u.aura.material.opacity = 0.55 + Math.sin(p.t * 3 + i) * 0.3;
          // the shy one: hear your footsteps and it ducks into the ground, popping up somewhere else (twice)
          if (sp.shy > 0 && near < 2.3 && app.walkSpeedNow > 0.3 && sp.dive < 0) { sp.dive = 0; app.audio.partials(900, [[1, 1], [0.5, 0.5]], { dec: 0.2, vol: 0.1 }); }
          if (sp.dive >= 0) {
            sp.dive += dt;
            u.body.position.y = -Math.min(1, sp.dive * 3) * 1.1;
            if (sp.dive > 0.45) {
              sp.dive = -1; sp.shy--;
              const hop = SHY_HOPS[2 - sp.shy - 1] || [sp.x + 4, sp.z];
              sp.x = hop[0]; sp.z = hop[1]; sp.dir = p.dir(sp.x, sp.z);
              p.placeObj(sp.m, sp.x, sp.z, i, 1, 0);
              sp.base = sp.m.position.clone();
              sp.popT = 0;
              p.burst(sp.m.position.clone().add(sp.dir.clone().multiplyScalar(0.3)), 0xd8a0ff, { n: 14, speed: 1.6 });
              app.audio.partials(1046, [[1, 1], [1.5, 0.4]], { dec: 0.15, vol: 0.1 });
              app.pou([sp.shy === 1 ? 'あっ、逃げた！ あの 芽、こわがりだね。光の つぶを 追って。' : 'また 逃げた！ ……そっと 近づいて みよう。']);
              layTrail(pd);
            }
          } else if (sp.popT >= 0) { sp.popT += dt; u.body.position.y = -Math.max(0, 1 - sp.popT * 3) * 1.1; if (sp.popT > 0.4) sp.popT = -1; }
          if (near < 3.2 && !sp.giggled) { sp.giggled = true; app.audio.partials(1320, [[1, 1], [1.5, 0.5]], { dec: 0.12, vol: 0.06 }); app.audio.partials(1568, [[1, 1]], { t: app.audio.t + 0.09, dec: 0.12, vol: 0.05 }); }
          if (near > 5) sp.giggled = false;
          if (i === ROCK && near < 2.6 && app.feetY < 0.6) app.guide('A ボタンで 跳んで、岩の 上へ', 'a');
          if (i === ROCK && near < 2.4 && !rockSaid && app.feetY < 0.6) { rockSaid = true; app.pou(['この 芽は 岩の 上。跳んで 登ろう（A ／ Space）。']); }
        }
        if (sp.pulled) continue;
        const tip = sp.m.localToWorld(new THREE.Vector3(0, 0.88, 0));
        const g = grabTrack(ctx, tip, 0.3, sp.st);
        const n = p.toWorld(sp.base.clone().normalize().multiplyScalar(p.R + 1)).sub(p.toWorld(sp.base.clone().normalize().multiplyScalar(p.R))).normalize();
        if (g.down) sp.start = g.hand.pos.clone();
        let rise = 0;
        if (sp.st.hand) {
          near1 = true;
          if (pulledCount < 2) app.guide('そのまま、まっすぐ 上へ', 'pull');
          rise = Math.max(0, sp.st.hand.pos.clone().sub(sp.start).dot(n));
          if (Math.random() < 0.3) ctx.rumble(sp.st.hand, 0.15 + rise, 30);
          if (Math.random() < dt * 8) app.audio.partials(180 + rise * 900, [[1, 1]], { dec: 0.06, vol: 0.05, type: 'triangle' }); // the root creaks, higher as it gives
        } else if (g.up && sp.rise > 0.05) app.audio.partials(300, [[1, 1], [1.5, 0.4]], { dec: 0.3, vol: 0.12 }); // びよん
        else if (sp.dive < 0 && Math.hypot(tip.x - head.x, tip.z - head.z) < 1.5 && Math.abs(tip.y - head.y) < 1.6) { near1 = reached = true; if (pulledCount < 2) app.guide('芽を つかんで、上へ 引く', 'grip', tip); }
        if (pcHold(ctx, tip, 0.4, sp.pc, 0.8)) rise = 1;
        else if (sp.pc.t) rise = (sp.pc.t / 0.8) * 0.2;
        sp.rise = rise;
        sp.m.scale.set(1.05 - rise * 0.6, 1.05 + rise * 1.6, 1.05 - rise * 0.6);
        if (rise > 0.2) {
          sp.pulled = true;
          pulledCount++;
          idleT = 0;
          if (sp.st.hand) { ctx.rumble(sp.st.hand, 1, 180); sp.st.hand.held = null; sp.st.hand = null; }
          app.audio.pop();
          app.audio.note(pulledCount + 1);
          p.burst(sp.m.position.clone().add(sp.base.clone().normalize().multiplyScalar(0.2)), 0xffe9a0, { n: 22, speed: 2.6 });
          sp.fly = 0;
          app.addDust(5);
          if (pulledCount === 5) {
            save.home = 1; app.saveNow(); app.pou(LINES_DONE); app.audio.chord();
            p.takeoffBeam.visible = p.takeoffMotes.visible = true;
            p.burst(p.surface(p.dir(vx, vz), 1), 0xffd8a0, { n: 30, speed: 3, life: 1.8 });
            if (trail) { trail.sp.dispose(); trail = null; }
          } else {
            app.pou([['すぽん！ 見て、芽が 星に なった。あと 4本。', 'いい 調子。あと 3本。光の つぶを たどって。', 'あと 2本。', 'あと 1本！'][pulledCount - 1]]);
            layTrail(sp.dir);
          }
        }
      }
      // the trail of star dust: walk through it (each one rings a note, eight in a row make a chord)
      if (trail) {
        for (let k = 0; k < trail.dirs.length; k++) {
          if (trail.got[k]) continue;
          if (trail.dirs[k].angleTo(pd) * p.R < 0.85) {
            trail.got[k] = true; trail.sp.hide(k);
            run = (runT > 0 ? run : 0) + 1; runT = 1.8;
            app.audio.dust(run, 'home');
            app.addDust(1);
          }
        }
        trail.sp.update(dt);
        if (trail.got.every(Boolean)) { trail.sp.dispose(); trail = null; }
      }
      runT -= dt;
      // stuck for a while: ぽう tells you which way, and lays a fresh trail
      idleT += dt;
      if (near1) idleT = 0;
      if (idleT > 22 && pulledCount < 5 && !app.caption) {
        idleT = 0;
        layTrail(pd);
        const t = nearest(pd);
        if (t) {
          const tw = p.mapToWorld(t.x, t.z, 0.5).sub(head); tw.y = 0;
          const f = ctx.headForward;
          const ang = Math.atan2(f.x * tw.z - f.z * tw.x, f.x * tw.x + f.z * tw.z);
          const where = Math.abs(ang) < 0.6 ? '前の ほう' : Math.abs(ang) > 2.4 ? 'うしろの ほう' : ang > 0 ? '右の ほう' : '左の ほう';
          app.pou([`${where}に 芽の 気配が する。光の つぶを たどって みて。`]);
        }
      }
      const nx = nearest(pd);
      if (nx) app.setGoal(`紫の 芽　${pulledCount} / 5`, nx.x, nx.z, 0.9);
      // until you have found your feet
      if (!reached && !app.caption && !app.guideIn.text && lanternFly < 0) app.guide('左の スティックで、光の つぶを たどる', 'stick', nx && p.mapToWorld(nx.x, nx.z, 0.9));
      if (!ctx.vr && !ctx.demo && pulledCount < 5 && !app.caption) app.hint('光の つぶを たどって、紫の 芽を 長押しで 抜こう');
    } else if (save.home >= 1 && !p.ending) {
      if (save.home === 1 && Save.lightCount(save) < 4) app.setGoal('火山の 光の 柱へ', vx, vz, 1.4); else app.setGoal('');
    }
    flyAndStars(dt);
    // 3. the watering can
    const cw = can.getWorldPosition(new THREE.Vector3());
    const cg = grabTrack(ctx, cw, 0.35, canSt);
    let pouring = false;
    if (canSt.hand) {
      const h = canSt.hand;
      const lp = p.toLocal(h.pos);
      can.position.copy(lp);
      const gq = h.grip.getWorldQuaternion(new THREE.Quaternion());
      can.quaternion.copy(p.group.quaternion.clone().invert().multiply(gq)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)));
      can.scale.setScalar(1.4);
      // the spout points down?
      const spout = new THREE.Vector3(0, 0, 1).applyQuaternion(gq.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0))));
      pouring = spout.y < -0.35;
    } else if (cg.up) {
      can.position.copy(canHome.pos); can.quaternion.copy(canHome.q);
    }
    if (pcHold(ctx, cw, 0.35, canPc, 0.01) || (canPc.t > 0)) pouring = true;
    if (pouring) {
      pourT += dt;
      water.points.visible = true;
      water.points.position.copy(can.position).add(can.position.clone().normalize().multiplyScalar(0.2));
      water.points.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), can.position.clone().normalize());
      water.update(dt);
      if (pourT > 0.7) { pourT = 0; bloomAt(can.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6))); }
    } else water.points.visible = false;
    for (const f of blooms) if (f.scale.x < 1) f.scale.setScalar(Math.min(1, f.scale.x + dt * 1.5));
    // 4. the chair: a line
    if (!chairSaid && save.home >= 1 && p.distTo(-2.3, -1.4, head.x, head.z) < 1.4) { chairSaid = true; app.pou(['歩けば、何度でも 夕暮れ。']); }
    wellStar.material.opacity = 0.7 + Math.sin(p.t * 2) * 0.2;
    if (save.home === 2) wellStar.scale.setScalar(0.5);

    // 5. the ending
    if (p.ending) endingUpdate(dt, ctx);
    motes.update(dt);
  };

  function endingUpdate(dt, ctx) {
    end.t += dt;
    const dw = dome.getWorldPosition(new THREE.Vector3());
    if (end.step === 1) {
      // lift the dome 30 cm and put it aside
      const g = grabTrack(ctx, dw.clone().add(new THREE.Vector3(0, 0.4, 0)), 0.4, end.domeSt);
      if (g.down) end.lift0 = g.hand.pos.clone();
      if (!end.domeSt.hand) app.guide('覆いを つかんで、持ち上げる', 'grip', dw.clone().add(new THREE.Vector3(0, 0.35, 0))); else app.guide('そのまま、上へ', 'pull');
      if (!ctx.vr) app.hint(app.input.isTouch ? '覆いを 長押し' : '覆いを 長押し');
      let lift = 0;
      if (end.domeSt.hand) {
        lift = end.domeSt.hand.pos.y - end.lift0.y;
        dome.position.set(0, Math.max(0, lift), 0);
      }
      const pc = pcHold(ctx, dw.clone().add(new THREE.Vector3(0, 0.3, 0)), 0.4, end.domePc, 1.0);
      if (lift > 0.3 || pc) {
        if (end.domeSt.hand) { end.domeSt.hand.held = null; end.domeSt.hand = null; }
        end.step = 2; end.t = 0;
        app.audio.glass(880);
      }
    } else if (end.step === 2) {
      // the dome floats aside
      const k = Math.min(1, end.t / 1.5);
      dome.position.set(0.55 * k, 0.3 * Math.sin(k * Math.PI) - 0.2 * k, 0.1 * k);
      dome.rotation.z = 1.4 * k;
      if (k >= 1) { end.step = 3; end.t = 0; app.pou(['ともしびを、空へ。両手を 高く。']); }
    } else if (end.step === 3) {
      // both hands above your head for 1 s (PC: look up and click)
      let up = false;
      if (ctx.vr) up = ctx.hands.length >= 2 && ctx.hands.every((h) => h.pos.y > ctx.headWorld.y - 0.02);
      app.guide('両手を 頭の 上へ', 'raise');
      if (!ctx.vr) { app.hint(app.input.isTouch ? '空を 見上げて タップ' : '空を 見上げて クリック'); if (ctx.pointer?.down && ctx.headDir.y > 0.25) end.raiseT = 1; }
      if (up) end.raiseT += dt; else if (ctx.vr) end.raiseT = Math.max(0, end.raiseT - dt);
      if (end.raiseT >= 1) {
        end.step = 4; end.t = 0;
        app.audio.fanfare();
        const cols = ['#ffd890', ...Save.STAR_IDS.map((k) => STAR_INFO[k].color)];
        const from = app.lantern.group.getWorldPosition(new THREE.Vector3());
        for (const [i, c] of cols.entries()) {
          const sp = glowSprite(c, 0.4);
          app.scene.add(sp);
          rising.push({ sp, i, from: from.clone() });
        }
        app.lantern.setLights([]);
      }
    } else if (end.step === 4) {
      // the five lights spiral up; the stars come back, one by one, then all at once
      for (const r of rising) {
        const a = end.t * 2.2 + (r.i * TAU) / 5, rad = 0.4 + end.t * 0.6;
        r.sp.position.copy(r.from).add(new THREE.Vector3(Math.cos(a) * rad, end.t * 4, Math.sin(a) * rad));
        r.sp.material.opacity = Math.max(0, 1 - end.t / 6);
      }
      const target = Math.min(1200, 200 + save.dust);
      const k = Math.min(1, end.t / 9);
      end.count = 24 + (target - 24) * (k < 0.4 ? k * 0.15 : 0.06 + Math.pow((k - 0.4) / 0.6, 2) * 0.94);
      stars.material.uniforms.uCount.value = end.count;
      p.env.nebula = 0.75 * k * k; // and behind them, the river you came along
      stars.material.uniforms.uAlpha.value = 0.5 + k * 0.5;
      if (Math.random() < dt * 6) app.audio.note(Math.floor(Math.random() * 8), { vol: 0.06 });
      for (const kk of Save.STAR_IDS) big[kk].material.opacity = 0.18 + k * 0.82 * (0.8 + 0.2 * Math.sin(p.t * 3 + kk.length));
      if (end.t > 9) { for (const r of rising) app.scene.remove(r.sp); rising.length = 0; end.step = 5; end.t = 0; motes.points.visible = true; }
    } else if (end.step === 5) {
      // the flower opens (8 s), light rises from its petals; all five sounds become one tune
      flower.setOpen(Math.min(1, end.t / 8));
      if (Math.random() < dt * 3) app.audio.bell(220 * Math.pow(2, [0, 2, 4, 7, 9][Math.floor(Math.random() * 5)] / 12), { vol: 0.05 });
      if (end.t > 8.5) { end.step = 6; end.t = 0; end.line = -1; }
    } else if (end.step === 6) {
      const li = Math.floor(end.t / 4.5);
      if (li !== end.line && li < finale.length) { end.line = li; app.card(finale[li], '', 4.2); }
      if (li >= finale.length) { end.step = 7; end.t = 0; end.line = -1; }
    } else if (end.step === 7) {
      const credits = [['ほしわたり', 'STAR WANDERER'], ['3D モデル', 'Polyfork（polyfork.dev）CC BY 4.0'], ['音', 'Web Audio で 合成 ／ three.js'], ['また 旅に 出る', '星のしるべは 火山の 風の 中に']];
      const li = Math.floor(end.t / 4);
      if (li !== end.line && li < credits.length) { end.line = li; app.card(credits[li][0], credits[li][1], 3.8); }
      if (li >= credits.length) {
        end.step = 8;
        save.home = 2; app.saveNow();
        p.ending = false; p.endingReady = false;
        app.refreshLanternLights();
        app.pou(['また 旅に 出よう。どの 星も、きっと 待ってる。']);
      }
    }
  }
  p.status = () => ({ sprouts: pulledCount, lanternOnPost: !!p.lanternOnPost, ending: p.ending ? end.step : 0, stars: Math.round(stars.material.uniforms.uCount.value), flower: flower.open, blooms: bloomed });
  p.debug = { sprouts, SPROUTS, dome, flower, volcano: [vx, vz], trail: () => trail, newStars };
  p.finish();
  p.orient(0);
  return p;
}
