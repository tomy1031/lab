// js/stars/smoke.js — えんとつ星 (DESIGN 6.5; the mood of a chimney town under a lid of smoke, lamps and
// junk, believing in the stars beyond). Light three street lamps with your hand, carry the three missing
// parts of the 風おこし up the hill, then crank it twelve times: the smoke opens, the sound opens.
import * as THREE from 'three';
import { Planet, grabTrack, pcHold, pcClick, noise3 } from '../planet.js';
import { envState, starPoints } from '../env.js';
import { glowSprite, glowTexture, gearGeometry, Motes, TAU } from '../fx.js';
import { STAR_INFO } from './index.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const SMOKY = envState({
  top: '#2a1f18', horizon: '#3a2a20', bottom: '#1a120c', sunSize: 0,
  hemiSky: '#c8946a', hemiGround: '#3a281a', hemi: 0.95, light: '#ffb070', lightInt: 0.55, lightDir: V(0.2, 1, 0.3), fog: '#2e231b', fogDensity: 0.045,
});
const CLEARSKY = envState({
  top: '#08102e', horizon: '#2a3a70', bottom: '#0a0f24', sunSize: 0, nebula: 0.8,
  hemiSky: '#8a9ad8', hemiGround: '#2a2030', hemi: 0.9, light: '#c0ccff', lightInt: 0.7, lightDir: V(0.2, 1, 0.3), fog: '#141c3a', fogDensity: 0.01,
});
const HILL = [0, -19];
const MAIN_LAMPS = [[-2.2, -5], [2.4, -10], [-1.8, -14.6]];
const EXTRA_LAMPS = [[6, 2], [-7, 3], [10, -6], [-11, -8], [4, 12], [-5, 14], [14, 9]];
const CEIL = 12;

export async function build(app, opts = {}) {
  const save = app.save;
  const p = new Planet(app, { id: 'smoke', ...STAR_INFO.smoke, grade: { hue: 0.07, pull: 0.25, sat: 0.7, light: 0.85, tint: new THREE.Color('#6a4a30'), tintAmt: 0.1 } });
  const cleared = opts.clear || (save.lights.smoke && !opts.retry);
  p.hillAmp = 0.6;
  p.bumps.push({ dir: p.dir(...HILL), r: 7, h: 2.4 });
  p.env = envState();
  const setEnv = (k) => { for (const key of Object.keys(SMOKY)) { const x = SMOKY[key], y = CLEARSKY[key]; if (x.isColor) p.env[key].copy(x).lerp(y, k); else if (x.isVector3) p.env[key].copy(x).lerp(y, k).normalize(); else p.env[key] = x + (y - x) * k; } };
  setEnv(cleared ? 1 : 0);
  p.muffled = cleared ? 0 : 1;
  p.groundColor = (c, d) => { const n = noise3(d.x * 9, d.y * 9, d.z * 9); c.setHSL(0.07, 0.25, 0.14 + n * 0.08); };
  await p.load(['chimney_stack', 'steam_stack', 'boiler_hall', 'plate_cottage', 'dome_dwelling', 'gantry_loft', 'water_tower', 'silo', 'pipe_run', 'salvage_crate', 'oil_drum', 'tire', 'tyre_stack', 'mine_cart', 'ladder', 'spiral_stair', 'brass_lamp', 'airship', 'char_lampkeeper', 'char_kid_a', 'char_kid_b', 'char_kid_c', 'dog']);
  p.buildGround(52);
  // buildings (house lamps glow with index 0: dim until the sky opens)
  const blds = [['boiler_hall', 9, -15, 0.9], ['plate_cottage', -7, -2, 0.85], ['plate_cottage', 8, 1, 0.85], ['dome_dwelling', -10, -13, 0.7], ['gantry_loft', 12, -5, 0.8], ['water_tower', -15, 3, 0.7], ['silo', 15, 6, 0.75],
    ['plate_cottage', -4, 12, 0.85], ['gantry_loft', 7, 14, 0.8], ['plate_cottage', -14, 15, 0.85], ['boiler_hall', 18, 18, 0.9], ['dome_dwelling', -20, -2, 0.7], ['plate_cottage', 0, 26, 0.9], ['silo', -22, 20, 0.75], ['water_tower', 22, -14, 0.7]];
  for (const [n, x, z, s] of blds) p.add(n, x, z, p.faceYaw(x, z, 0, 0), s, { collide: n === 'water_tower' || n === 'silo' ? 1.7 : 2.6 });
  for (const [x, z, y] of [[4, -3, 0.3], [-5, -9, 1.2], [6, 7, 2.1], [-9, 8, -0.7]]) p.add('pipe_run', x, z, y, 1);
  // chimneys everywhere, smoke rising from each
  const chimneys = [];
  let s = 13;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU, d = 5 + rnd() * 60;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.hypot(x, z) < 4 || Math.hypot(x - HILL[0], z - HILL[1]) < 5 || MAIN_LAMPS.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 3)) continue;
    const big = rnd() < 0.5;
    const sc = big ? 0.8 + rnd() * 0.9 : 1 + rnd() * 1.2;
    p.add(big ? 'chimney_stack' : 'steam_stack', x, z, rnd() * 6, sc, { collide: 0.6 });
    chimneys.push({ x, z, h: (big ? 3.98 : 3) * sc });
  }
  // junk
  for (let i = 0; i < 22; i++) {
    const a = i * 2.2 + 0.4, d = 3 + ((i * 29) % 50);
    p.add(['salvage_crate', 'oil_drum', 'tire', 'tyre_stack', 'oil_drum', 'salvage_crate'][i % 6], Math.cos(a) * d, Math.sin(a) * d, a, 1, { collide: 0.4 });
  }
  p.add('mine_cart', 5.5, -7, 1.2, 1.1, { collide: 0.7 });
  p.add('ladder', 9, -12.6, 0, 1);
  p.add('spiral_stair', -8, -10, 0, 1, { collide: 0.7 });
  // an airship tied up under the smoke
  const ship = p.standalone('airship', { glowIdx: 0 });
  p.placeObj(ship, 12, -20, 1, 2.2, 6);

  // smoke from all the chimneys (one points cloud) — rising to the lid
  const smokeN = chimneys.length * 6;
  const sp = new Float32Array(smokeN * 3), seeds = new Float32Array(smokeN);
  for (let i = 0; i < smokeN; i++) seeds[i] = Math.random();
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const smokePts = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ color: 0x4a3c30, size: 3.2, map: null, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true }));
  smokePts.material.map = glowTexture();
  smokePts.frustumCulled = false;
  p.group.add(smokePts);
  const chimDirs = chimneys.map((c) => p.dir(c.x, c.z));

  // the lid of smoke: a shell with a hole that opens over the 風おこし
  const lidU = { uHole: { value: cleared ? 4 : 0 }, uFade: { value: cleared ? 0 : 1 }, uDir: { value: p.dir(...HILL) }, uT: { value: 0 } };
  const lid = new THREE.Mesh(new THREE.SphereGeometry(p.R + CEIL, 64, 32), new THREE.ShaderMaterial({
    uniforms: lidU,
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uHole, uFade, uT; uniform vec3 uDir; varying vec3 vN;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); float a = mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); return a; }
      void main(){
        float a = acos(clamp(dot(vN, uDir), -1.0, 1.0));
        float w = n(vN * 9.0 + vec3(uT * 0.05, 0.0, uT * 0.03)) * 0.5 + n(vN * 23.0 - uT * 0.04) * 0.5;
        float hole = smoothstep(uHole * 0.9, uHole * 0.9 + 0.12 + w * 0.15, a);
        vec3 c = mix(vec3(0.13, 0.1, 0.08), vec3(0.24, 0.19, 0.15), w);
        c += vec3(0.35, 0.18, 0.05) * smoothstep(0.25, 0.0, abs(a - uHole * 0.9)) * step(0.001, uHole);
        gl_FragColor = vec4(c, hole * uFade * (0.93 + w * 0.07));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  }));
  lid.renderOrder = 4;
  p.group.add(lid);
  // the stars beyond
  const stars = starPoints(800, 200, 1.5, 33);
  stars.renderOrder = -8;
  stars.material.uniforms.uAlpha.value = cleared ? 1 : 0;
  p.group.add(stars);
  const firstStar = glowSprite(0xfff4d0, 7, 0);
  firstStar.position.copy(p.dir(...HILL)).multiplyScalar(p.R + 160);
  p.group.add(firstStar);

  // ---------- lamps ----------
  const lamps = [...MAIN_LAMPS, ...EXTRA_LAMPS].map(([x, z], i) => {
    p.add('brass_lamp', x, z, p.faceYaw(x, z, 0, 0), 0.72, { glowIdx: 1 + i, collide: 0.3 });
    const head = p.surface(p.dir(x, z), 1.68);
    const glow = glowSprite(0xffa040, 2.2, 0);
    glow.position.copy(head);
    p.group.add(glow);
    return { x, z, i, head, glow, lit: cleared, st: {}, hold: 0, main: i < 3 };
  });
  p.u.uLamps.value[0] = cleared ? 1 : 0.25;
  let extrasLit = 0;

  // ---------- the three parts and the 風おこし ----------
  const metal = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.12) });
  const mkBlade = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.42), metal(0xb0a080)); b.position.z = 0.21; b.rotation.z = 0.25; g.add(b); return g; };
  const mkGear = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(gearGeometry(0.18, 12, 0.04, 0.03), metal(0x9a7a4a))); return g; };
  const mkHandle = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), metal(0x7a5a3a)); b.rotation.z = Math.PI / 2; g.add(b); const k = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), metal(0x5a3a2a)); k.position.x = 0.18; g.add(k); return g; };
  const machine = new THREE.Group();
  p.placeObj(machine, HILL[0], HILL[1], p.faceYaw(...HILL, 0, 0));
  p.colliders.push({ dir: p.dir(...HILL), r: 1.3 });
  const frameMat = metal(0x5a4636);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.2), frameMat); base.position.y = 0.45; machine.add(base);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.4, 8), frameMat); mast.position.y = 2.0; machine.add(mast);
  const rotor = new THREE.Group(); rotor.position.y = 3.25; machine.add(rotor);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10), metal(0x8a6a4a)); rotor.add(hub);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 1.3), metal(0xb0a080)); b.position.set(Math.sin((i * TAU) / 4) * 0.7, 0, Math.cos((i * TAU) / 4) * 0.7); b.rotation.y = (i * TAU) / 4; b.rotation.z = 0.25; rotor.add(b); }
  const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.5), metal(0x6a3a2a)); bellows.position.set(-0.55, 1.08, 0.1); machine.add(bellows);
  const wheel = new THREE.Group(); wheel.position.set(0.82, 0.95, 0.2); machine.add(wheel); // crank on the right side, facing out
  wheel.rotation.y = Math.PI / 2;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 16), metal(0x6a5040)); disc.rotation.x = Math.PI / 2; wheel.add(disc);
  const crankArm = new THREE.Group(); wheel.add(crankArm);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), metal(0xd8b070)); knob.rotation.x = Math.PI / 2; knob.position.set(0, 0.25, 0.1); crankArm.add(knob);
  // where each part goes (a glowing outline until it is in)
  const slots = [
    { name: 'プロペラの 羽根', make: mkBlade, at: new THREE.Vector3(0, 3.25, 0), rot: new THREE.Euler(0, (3 * TAU) / 4, 0), parent: rotor, local: new THREE.Vector3(-0.7, 0, 0) },
    { name: '大きな 歯車', make: mkGear, at: new THREE.Vector3(0.82, 0.55, -0.35), rot: new THREE.Euler(0, Math.PI / 2, 0) },
    { name: 'ふいごの 取っ手', make: mkHandle, at: new THREE.Vector3(-0.55, 1.32, 0.1), rot: new THREE.Euler(0, 0, 0) },
  ];
  const parts = slots.map((sl, i) => {
    const ghost = sl.make();
    ghost.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ color: 0xffc070, wireframe: true, transparent: true, opacity: 0.6, fog: false }); });
    if (sl.parent) { ghost.position.copy(sl.local); ghost.rotation.set(0, (3 * TAU) / 4, 0.25); sl.parent.add(ghost); } else { ghost.position.copy(sl.at); ghost.rotation.copy(sl.rot); machine.add(ghost); }
    const obj = sl.make();
    obj.scale.setScalar(1);
    const [lx, lz] = MAIN_LAMPS[i];
    const hx = lx + (i % 2 ? 1.4 : -1.6), hz = lz + 0.6;
    p.add('salvage_crate', hx + 0.2, hz - 0.5, i, 0.8);
    p.add('tire', hx - 0.4, hz + 0.4, i + 1, 1);
    const home = p.surface(p.dir(hx, hz), 0.35);
    obj.position.copy(home);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), home.clone().normalize());
    p.group.add(obj);
    const glint = glowSprite(0xffe0a0, 0.5, 0);
    obj.add(glint);
    return { i, map: [hx, hz], sl, ghost, obj, home: home.clone(), homeQ: obj.quaternion.clone(), st: {}, placed: cleared, dropT: -1, glint };
  });
  for (const pt of parts) if (pt.placed) { pt.ghost.visible = false; pt.obj.visible = false; const done = pt.sl.make(); if (pt.sl.parent) { done.position.copy(pt.sl.local); done.rotation.set(0, (3 * TAU) / 4, 0.25); pt.sl.parent.add(done); } else { done.position.copy(pt.sl.at); done.rotation.copy(pt.sl.rot); machine.add(done); } }
  let pcCarry = null;

  // the takeoff: a column of steam by the machine
  p.takeoff(HILL[0] + 3.2, HILL[1] + 1.5, 0xffd0a0, 1.3);
  const steamCol = new Motes(30, 0xd8c8b8, { spread: 0.4, height: 9, speed: 1.4, size: 0.5, additive: false, opacity: 0.25 });
  p.placeObj(steamCol.points, HILL[0] + 3.2, HILL[1] + 1.5);

  // ---------- people ----------
  const keeper = p.person('char_lampkeeper', 0.4, -3.2, p.faceYaw(0.4, -3.2, 0, 0), { title: 'ランプ屋', talk: 3.4, lines: [
    'おや、上から 来たのかい。……上、か。上には 何が あった？',
    'この 町じゃ、空を 見た 者は いない。煙の 向こうは、煙だと みんな 言う。',
    'わしは 若い ころ、いちどだけ 煙の 切れ間に 光を 見た。それから ずっと、あれを 直して いる。',
    '風おこし だよ。部品が 3 つ 足りん。暗くて、年寄りの 目じゃ 探せんのだ。'] });
  const kidA = p.person('char_kid_a', 3.4, -5.2, p.faceYaw(3.4, -5.2, 0, 0), { title: '子ども', lines: ['空なんて ないよ。じいちゃんの うそだよ。'] });
  const kidB = p.person('char_kid_b', 4.6, -4.4, p.faceYaw(4.6, -4.4, 0, 0), { title: '子ども', lines: ['……でも、あったら いいな。'] });
  const kidC = p.person('char_kid_c', -3.6, -5.6, p.faceYaw(-3.6, -5.6, 0, 0), { title: '子ども', lines: ['……。'] });
  const dog = p.person('dog', 1.6, -2.4, 0.5, { scale: 1.1 });
  // a stall at the landing
  p.add('salvage_crate', -0.8, -3.8, 0.3, 1.1, { collide: 0.6 });

  // ---------- state ----------
  p.clear = cleared;
  const crank = { turns: cleared ? 12 : 0, acc: 0, last: null, st: {}, spin: cleared ? 3 : 0 };
  let clearT = -1;
  const placedN = () => parts.filter((x) => x.placed).length;
  if (cleared) { p.say(keeper, ['見たか。あれが 星だ。うそじゃ なかったろう。']); p.say(kidA, ['……ほんとに、あった。']); }
  p.onArrive = () => { if (!cleared) app.pou(['けむたい……。空が ぜんぜん 見えないね。']); };

  const placePart = (pt) => {
    pt.placed = true; pt.obj.visible = false; pt.ghost.visible = false;
    const done = pt.sl.make();
    if (pt.sl.parent) { done.position.copy(pt.sl.local); done.rotation.set(0, (3 * TAU) / 4, 0.25); pt.sl.parent.add(done); } else { done.position.copy(pt.sl.at); done.rotation.copy(pt.sl.rot); machine.add(done); }
    app.audio.clank(392, { vol: 0.2 }); app.audio.note(3);
    if (placedN() === 3) { p.say(keeper, ['そろった……！ さあ、回して おくれ。思いきり。']); app.pou(['ハンドルを つかんで、ぐるぐる 回そう。']); }
    else app.pou([`${pt.sl.name}が はまった。あと ${3 - placedN()}つ。`]);
  };
  const turn = () => {
    crank.turns++;
    app.audio.clank(196 * Math.pow(2, [0, 2, 4, 7, 9][crank.turns % 5] / 12), { vol: 0.12 });
    if (crank.turns === 4) app.pou(['見て、上！ 星が ひとつ。']);
    if (crank.turns === 8) { p.say(kidB, ['あれ、なに……？']); for (const k of [kidA, kidB, kidC]) if (k) k.actor.play('Run'); }
    if (crank.turns >= 12 && clearT < 0) { clearT = 0; p.clear = true; app.audio.fanfare(); }
  };

  p.update = (dt, ctx) => {
    const t = p.t;
    const head = ctx.headWorld;
    lidU.uT.value = t;
    // chimney smoke
    const pos = smokeGeo.attributes.position;
    for (let i = 0; i < smokeN; i++) {
      const c = i % chimneys.length, ch = chimneys[c], d = chimDirs[c];
      const ph = (seeds[i] + t * 0.08) % 1;
      const r = p.R + p.height(d) + ch.h + ph * (CEIL - ch.h + 1);
      pos.setXYZ(i, d.x * r + Math.sin(seeds[i] * 40 + t * 0.3) * ph, d.y * r, d.z * r + Math.cos(seeds[i] * 30) * ph);
    }
    pos.needsUpdate = true;
    smokePts.material.opacity = 0.5 * (p.clear ? Math.max(0.25, 1 - Math.max(0, clearT) / 4) : 1);
    // 1. light the lamps with your hand (0.8 s within 20 cm) — PC: hold
    for (const L of lamps) {
      const hw = p.toWorld(L.head);
      if (!L.lit) {
        const near = ctx.hands.some((h) => h.pos.distanceTo(hw) < 0.28);
        if (near) { L.hold += dt; for (const h of ctx.hands) if (h.pos.distanceTo(hw) < 0.28 && Math.random() < 0.3) ctx.rumble(h, 0.2, 20); } else L.hold = 0;
        const pc = pcHold(ctx, hw, 0.4, L.st, 0.8);
        if (L.hold > 0.8 || pc) {
          L.lit = true;
          app.audio.note(L.i % 5 + 2);
          app.audio.partials(330, [[1, 1], [2, 0.3]], { dec: 0.8, vol: 0.12 });
          p.burst(L.head.clone(), 0xffb050, { n: 10, speed: 1.2, size: 0.1 });
          if (!L.main) { extrasLit++; if (extrasLit === 7) { p.say(keeper, ['全部 ついたのは 何十年ぶりか。']); app.addDust(30); if (!save.extras.smoke) { save.extras.smoke = true; app.saveNow(); } } }
        }
        if (!ctx.demo && ctx.pointer && p.distTo(L.x, L.z, head.x, head.z) < 3) app.hint('ランプを 長押しで 灯す');
      }
      L.glow.material.opacity += ((L.lit ? 0.75 + Math.sin(t * 7 + L.i) * 0.06 : 0) - L.glow.material.opacity) * Math.min(1, dt * 3);
      p.u.uLamps.value[1 + L.i] = L.glow.material.opacity > 0.3 ? 1.2 : 0;
    }
    // what is next: the dark lamps, then the parts, then the crank
    const byNear = (a, b) => p.distTo(a[0], a[1], head.x, head.z) - p.distTo(b[0], b[1], head.x, head.z);
    const dark = lamps.filter((L) => L.main && !L.lit).map((L) => [L.x, L.z, L]).sort(byNear)[0];
    const carried = parts.find((x) => x.st.hand) || pcCarry, loose = parts.filter((x) => !x.placed).map((x) => [x.map[0], x.map[1], x]).sort(byNear)[0];
    if (carried) app.setGoal('風おこしへ 運ぶ', ...HILL, 1.6);
    else if (dark) app.setGoal(`消えた ランプ　${3 - lamps.filter((L) => L.main && !L.lit).length} / 3`, dark[0], dark[1], 1.68);
    else if (loose) app.setGoal(`足りない 部品　${placedN()} / 3`, loose[0], loose[1], 0.4);
    else if (crank.turns < 12) app.setGoal(`ハンドルを 回す　${crank.turns} / 12`, ...HILL, 1.2);
    else if (save.lights.smoke) app.setGoal('光の 柱から、つぎの 星へ', HILL[0] + 3.2, HILL[1] + 1.5, 1.4);
    else if (p.gave) app.setGoal('ランプ屋さんに 会う', keeper.x, keeper.z, 1.5);
    else app.setGoal('');
    if (carried) { if (carried.st.hand) app.guide('光る 輪の ところへ はめる', 'star', p.distTo(...HILL, head.x, head.z) < 5 ? carried.ghost.getWorldPosition(new THREE.Vector3()) : p.mapToWorld(...HILL, 1.6)); }
    else if (dark && p.distTo(dark[0], dark[1], head.x, head.z) < 2.5) app.guide('消えた ランプに 手を かざす', 'hand', p.toWorld(dark[2].head));
    else if (loose && lamps[loose[2].i].lit && p.distTo(loose[0], loose[1], head.x, head.z) < 2) app.guide('光る 部品を つかむ', 'grip', loose[2].obj.getWorldPosition(new THREE.Vector3()));
    // 2. the parts glint once their lamp is lit; carry them up the hill
    for (const pt of parts) {
      if (pt.placed) continue;
      const lit = lamps[pt.i].lit;
      pt.glint.material.opacity = lit ? 0.4 + Math.sin(t * 5 + pt.i) * 0.35 : 0;
      const ow = pt.obj.getWorldPosition(new THREE.Vector3());
      const ev = grabTrack(ctx, ow, 0.3, pt.st);
      if (ev.down) pt.dropT = -1;
      if (pt.st.hand) {
        pt.obj.position.copy(p.toLocal(pt.st.hand.pos));
        pt.obj.quaternion.copy(p.group.quaternion.clone().invert().multiply(pt.st.hand.grip.getWorldQuaternion(new THREE.Quaternion())));
      }
      // near its slot → it snaps in
      const slotW = pt.ghost.getWorldPosition(new THREE.Vector3());
      if ((pt.st.hand || pcCarry === pt) && ow.distanceTo(slotW) < 0.45) {
        if (pt.st.hand) { ctx.rumble(pt.st.hand, 0.8, 100); pt.st.hand.held = null; pt.st.hand = null; }
        if (pcCarry === pt) pcCarry = null;
        placePart(pt);
        continue;
      }
      if (ev.up) { // dropped: lies where it fell, goes home after 10 s
        const d = pt.obj.position.clone().normalize();
        pt.obj.position.copy(d).multiplyScalar(p.R + p.height(d) + 0.15);
        pt.dropT = 0;
      }
      if (pt.dropT >= 0) { pt.dropT += dt; if (pt.dropT > 10) { pt.dropT = -1; pt.obj.position.copy(pt.home); pt.obj.quaternion.copy(pt.homeQ); } }
      if (pcCarry === pt) { pt.obj.position.copy(p.toLocal(ctx.carryPoint)); }
      else if (!pcCarry && pcClick(ctx, ow, 0.35)) { pcCarry = pt; pt.dropT = -1; app.audio.click(); }
    }
    if (pcCarry && ctx.pointer) {
      const slotW = pcCarry.ghost.getWorldPosition(new THREE.Vector3());
      if (!ctx.demo) app.hint(`${pcCarry.sl.name}を 運んでいる — 風おこしを クリックで はめる`);
      const onMachine = ctx.pick([{ pos: slotW, r: 1.2 }, { pos: machine.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1, 0)), r: 1.5 }], 6) >= 0;
      if (onMachine) app.crossOn = true;
      if (ctx.pointer.down && onMachine && p.distTo(...HILL, head.x, head.z) < 5) { const pt = pcCarry; pcCarry = null; placePart(pt); }
    }
    // 3. turn the crank twelve times
    if (placedN() === 3 && crank.turns < 12) {
      const kw = knob.getWorldPosition(new THREE.Vector3());
      const cw = wheel.getWorldPosition(new THREE.Vector3());
      const axis = new THREE.Vector3(0, 0, 1).transformDirection(wheel.matrixWorld).normalize(); // the disc's axis
      const ev = grabTrack(ctx, kw, 0.3, crank.st);
      if (ev.down) crank.last = null;
      if (crank.st.hand) {
        const v = crank.st.hand.pos.clone().sub(cw); v.addScaledVector(axis, -v.dot(axis));
        const ref = new THREE.Vector3(0, 1, 0).transformDirection(wheel.matrixWorld).normalize();
        const ref2 = new THREE.Vector3().crossVectors(axis, ref);
        const a = Math.atan2(v.dot(ref2), v.dot(ref));
        if (crank.last != null) {
          let d = a - crank.last; d = Math.atan2(Math.sin(d), Math.cos(d));
          crank.acc += Math.abs(d);
          crankArm.rotation.z -= d;
          if (Math.random() < 0.5) ctx.rumble(crank.st.hand, 0.15 + crank.turns * 0.05, 25);
        }
        crank.last = a;
      }
      // PC: hold → it turns by itself (12 turns in 8 s)
      if (ctx.pointer && ctx.pick([{ pos: kw, r: 0.45 }, { pos: cw, r: 0.45 }]) >= 0) { app.crossOn = true; if (ctx.pointer.held) { crank.acc += dt * TAU * 1.5; crankArm.rotation.z += dt * TAU * 1.5; } if (!ctx.demo) app.hint('ハンドルを 長押しで 回す'); }
      while (crank.acc >= TAU) { crank.acc -= TAU; turn(); }
      if (crank.turns < 2 && p.distTo(...HILL, head.x, head.z) < 3.5) app.guide('ハンドルを つかんで、ぐるぐる 回す', 'turn', crank.st.hand ? null : kw);
    }
    // the propeller and the hole in the smoke
    crank.spin += ((placedN() === 3 ? crank.turns * 0.4 : 0) - crank.spin) * Math.min(1, dt);
    rotor.rotation.y += dt * crank.spin * 2;
    const holeWant = clearT >= 0 ? 4 : crank.turns >= 8 ? 0.55 : crank.turns >= 4 ? 0.3 : crank.turns > 0 ? 0.08 * crank.turns : 0;
    lidU.uHole.value += (holeWant - lidU.uHole.value) * Math.min(1, dt * (clearT >= 0 ? 0.5 : 1.2));
    firstStar.material.opacity += ((crank.turns >= 4 ? 1 : 0) - firstStar.material.opacity) * Math.min(1, dt);
    // 4. clear: the smoke goes, the stars, the sound opens, every lamp answers
    if (clearT >= 0) {
      clearT += dt;
      const k = Math.min(1, clearT / 4);
      lidU.uFade.value = 1 - k;
      p.muffled = Math.max(0, 1 - clearT / 1.2);
      stars.material.uniforms.uAlpha.value = k;
      setEnv(k);
      p.u.uLamps.value[0] = 0.25 + 0.75 * k;
      lamps.forEach((L, i) => { if (!L.lit && clearT > 2 + i * 0.4) { L.lit = true; app.audio.note(i % 5 + 3, { vol: 0.06 }); } });
      if (clearT > 2.5 && clearT - dt <= 2.5) app.audio.partials(520, [[1, 1], [1.5, 0.4]], { dec: 0.3, vol: 0.12 }); // the dog
      if (clearT > 6 && !p.gave) {
        p.gave = true;
        p.say(kidA, ['……ほんとに、あった。']);
        p.say(keeper, ['見たか。あれが 星だ。うそじゃ なかったろう。', '信じて 待つ のにも、火が いる。この 残り火を 持って お行き。消えにくい 火だよ。']);
        keeper.onDone = () => { app.receiveLight('smoke'); app.pou(['ぽかぽか する。消えにくい 火だね。']); keeper.onDone = null; };
        if (p.distTo(keeper.x, keeper.z, head.x, head.z) > 3.4) app.pou(['ランプ屋さんの ところへ 戻ろう。']);
      }
    }
    stars.material.uniforms.uTime.value = t;
    steamCol.update(dt);
    void dog;
  };
  p.spaceStars = 0;
  p.status = () => ({ carrying: pcCarry ? pcCarry.i : -1, lamps: lamps.filter((L) => L.lit).length, main: lamps.filter((L) => L.main && L.lit).length, parts: placedN(), turns: crank.turns, cleared: p.clear, muffled: +p.muffled.toFixed(2) });
  p.debug = { lamps, parts, placePart, turn, crank, knob, hill: HILL, keeper: [keeper.x, keeper.z] };
  p.finish();
  p.orient(0);
  return p;
}
