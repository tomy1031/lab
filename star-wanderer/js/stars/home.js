// js/stars/home.js — ふたば星 (DESIGN 6.1, 8.3). The beginning: take the lantern, pull the five 星割りの芽,
// ride the volcano's updraft. The end: lift the glass dome, send the lights to the sky, the flower opens.
import * as THREE from 'three';
import { Planet, grabTrack, pcHold, noise3 } from '../planet.js';
import { envState } from '../env.js';
import { starPoints } from '../env.js';
import { paint, glowSprite, sproutMesh, glassDome, NightFlower, volcanoGeometry, Motes, TAU, gearGeometry } from '../fx.js';
import { STAR_INFO } from './index.js';
import * as Save from '../save.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const DUSK = envState({
  top: '#352a6e', horizon: '#ff9ea6', bottom: '#2a1a40', sunDir: V(0.9, 0.07, 0.35), sunColor: '#ffb070', sunSize: 0.06,
  hemiSky: '#ffc4cc', hemiGround: '#4a3a5a', hemi: 1.0, light: '#ffc890', lightInt: 1.5, fog: '#ffb0b0', fogDensity: 0,
});
const NIGHT = envState({
  top: '#050a26', horizon: '#1d2458', bottom: '#05060f', sunDir: V(0.9, 0.07, 0.35), sunColor: '#8090ff', sunSize: 0,
  hemiSky: '#8a9ae0', hemiGround: '#2a2448', hemi: 0.85, light: '#c0ccff', lightInt: 0.7, lightDir: V(-0.3, 0.8, 0.4), fog: '#0a0c24', fogDensity: 0,
});

const SPROUTS = [[3.6, -1.2], [7.5, 6], [2, 14.5], [-7, 11.5], [-5.2, 3.8]];
const ROCK = 3; // the sprout on top of the rock

const LINES_START = ['やあ、星渡り。やっと 火が ついたよ。ぼくは ぽう。', '見て。この星の 芽が、また 大きく なってる。根が 星を 割る まえに、抜いて しまおう。', 'つかんで、まっすぐ 上へ。そう、すぽん。'];
const LINES_DONE = ['きれいに なったね。……でも、花は まだ つぼみの まま。', '空の 星が 暗いんだ。消えたんじゃ ない。みんな、困って 灯りを 出せずに いる。', '火山の 風に 乗って、たずねて みよう。腕を、翼みたいに 広げて。'];

export async function build(app, opts = {}) {
  const save = app.save;
  const p = new Planet(app, { id: 'home', ...STAR_INFO.home, walk: 1.5, grade: { hue: 0.95, pull: 0.12, sat: 1.05, light: 1.02, tint: new THREE.Color('#ffb0a0'), tintAmt: 0.08 } });
  p.hillAmp = 0.22;
  p.groundColor = (c, d) => {
    const n = noise3(d.x * 6, d.y * 6, d.z * 6);
    c.setHSL(0.24 + n * 0.06, 0.52, 0.34 + n * 0.12);
  };
  const all = Save.lightCount(save) === 4;
  const ending = opts.ending || (all && save.home === 1 && !opts.retry);
  const night = save.home === 2 || ending;
  p.env = envState();
  Object.assign(p, { ending: false, endingReady: ending });
  for (const k of Object.keys(DUSK)) p.env[k] = (night ? NIGHT : DUSK)[k].clone ? (night ? NIGHT : DUSK)[k].clone() : (night ? NIGHT : DUSK)[k];

  // the rock under the last sprout (jump onto it)
  const [rx, rz] = SPROUTS[ROCK];
  p.bumps.push({ dir: p.dir(rx, rz), r: 1.15, h: 1.0, flat: true });

  await p.load(['hut', 'chair', 'watering_can', 'well', 'lantern_post', 'picket_fence', 'pine', 'rock_a', 'rock_b', 'boulder', 'wildflower', 'daisy', 'windmill', 'lotus', 'brass_lamp']);
  p.buildGround(36);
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
  // flowers here and there
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, d = 2 + rnd() * 24;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.hypot(x, z + 3) < 2.4 || Math.hypot(x - rx, z - rz) < 1.6) continue;
    const daisy = rnd() > 0.75;
    p.add(daisy ? 'daisy' : 'wildflower', x, z, rnd() * TAU, daisy ? 0.05 + rnd() * 0.03 : 1.2 + rnd() * 0.8);
  }
  // the volcano (takeoff)
  const vx = 0.5, vz = 6.2;
  const vg = paint(volcanoGeometry(), (c, i, g) => { const y = g.attributes.position.getY(i); c.setHSL(0.04, 0.35, 0.22 + y * 0.3); }, { glow: '#000' });
  p.builder.addGeometry(vg.clone(), p.frame(vx, vz, 0, 1.2));
  p.colliders.push({ dir: p.dir(vx, vz), r: 0.5 });
  const crater = glowSprite(0xff8a40, 0.9, 0.8);
  p.placeObj(crater, vx, vz, 0, 1, 0.62);
  const steam = new Motes(26, 0xffe8d8, { spread: 0.25, height: 2.2, speed: 0.5, size: 0.2, additive: false, opacity: 0.35 });
  p.placeObj(steam.points, vx, vz, 0, 1, 0.55);
  p.updaters.push((dt) => { steam.update(dt); crater.material.opacity = 0.7 + Math.sin(p.t * 3) * 0.15; });
  p.takeoff(vx, vz, 0xffc8a0, 1.4);
  p.canTakeoff = () => save.home >= 1 && !p.ending;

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

  p.update = (dt, ctx) => {
    const head = ctx.headWorld;
    // 1. take the lantern off its post
    if (p.lanternOnPost) {
      const lp = app.lantern.group.getWorldPosition(new THREE.Vector3());
      const g = grabTrack(ctx, lp, 0.3, lanternSt);
      const pc = pcHold(ctx, lp, 0.35, lanternSt, 0.3);
      if (!ctx.vr && !ctx.demo) app.hint(app.input.isTouch ? 'ランタンを タップ' : 'ランタンを クリック');
      ctx.app.vrHint = 'ランタンに 手を のばして グリップ';
      if (g.down || pc) {
        p.lanternOnPost = false;
        app.body.attach(app.lantern.group);
        lanternFly = 0;
        app.lantern.setLit(true);
        app.audio.chord();
        app.pou(LINES_START);
        if (g.hand) { ctx.rumble(g.hand, 0.6, 120); lanternSt.hand.held = null; lanternSt.hand = null; }
      }
    }
    if (lanternFly >= 0) {
      lanternFly = Math.min(1, lanternFly + dt * 1.2);
      app.lantern.group.position.lerp(app.lanternHome, Math.min(1, dt * 5));
      app.lantern.group.quaternion.slerp(new THREE.Quaternion(), Math.min(1, dt * 5));
      if (lanternFly >= 1) { app.lantern.group.position.copy(app.lanternHome); app.lantern.group.quaternion.identity(); lanternFly = -1; }
    }
    // 2. the sprouts
    if (save.home === 0 && !p.lanternOnPost) {
      for (const sp of sprouts) {
        if (sp.pulled) continue;
        const tip = sp.m.localToWorld(new THREE.Vector3(0, 0.72, 0));
        const g = grabTrack(ctx, tip, 0.3, sp.st);
        const n = p.toWorld(sp.base.clone().normalize().multiplyScalar(p.R + 1)).sub(p.toWorld(sp.base.clone().normalize().multiplyScalar(p.R))).normalize();
        if (g.down) sp.start = g.hand.pos.clone();
        let rise = 0;
        if (sp.st.hand) {
          rise = Math.max(0, sp.st.hand.pos.clone().sub(sp.start).dot(n));
          if (Math.random() < 0.3) ctx.rumble(sp.st.hand, 0.15 + rise, 30);
        } else if (g.up && sp.rise > 0.05) app.audio.partials(300, [[1, 1], [1.5, 0.4]], { dec: 0.3, vol: 0.12 }); // びよん
        if (pcHold(ctx, tip, 0.35, sp.pc, 0.8)) rise = 1;
        else if (sp.pc.t) rise = (sp.pc.t / 0.8) * 0.2;
        sp.rise = rise;
        sp.m.scale.set(1.05 - rise * 0.6, 1.05 + rise * 1.6, 1.05 - rise * 0.6);
        if (rise > 0.2) {
          sp.pulled = true;
          pulledCount++;
          if (sp.st.hand) { ctx.rumble(sp.st.hand, 1, 180); sp.st.hand.held = null; sp.st.hand = null; }
          app.audio.pop();
          app.audio.note(pulledCount + 1);
          p.burst(sp.m.position.clone().add(sp.base.clone().normalize().multiplyScalar(0.2)), 0xffe9a0, { n: 18, speed: 2.2 });
          sp.fly = 0;
          app.addDust(5);
          if (pulledCount === 5) { save.home = 1; app.saveNow(); app.pou(LINES_DONE); app.audio.chord(); }
          else app.pou([['すぽん。あと 4本。', 'いい 調子。あと 3本。', 'あと 2本。最後の 一本は、岩の 上かな。', 'あと 1本！'][pulledCount - 1]]);
        }
      }
      for (const sp of sprouts) {
        if (sp.fly >= 0 && sp.pulled) {
          sp.fly += dt;
          sp.m.position.addScaledVector(sp.base.clone().normalize(), dt * 4);
          sp.m.rotation.x += dt * 5;
          if (sp.fly > 1) { sp.m.visible = false; sp.fly = -1; }
        }
      }
      if (!ctx.vr && !ctx.demo && pulledCount < 5 && !app.caption) app.hint('紫の 芽を 見つけて 長押しで 抜こう');
    }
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
      ctx.app.vrHint = '覆いを つかんで 持ち上げて';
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
      ctx.app.vrHint = '両手を 頭の 上へ';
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
  // test hooks
  p.debugPullAll = () => { for (const sp of sprouts) if (!sp.pulled) { sp.pc.t = 0.79; } };
  p.finish();
  p.orient(0);
  return p;
}
