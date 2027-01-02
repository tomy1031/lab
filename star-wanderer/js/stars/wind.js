// js/stars/wind.js — 凪の 星 ユラ (DESIGN 6.2; the mood of WINDWALKER: the broken ring 天環 in the sky,
// the bell tower, windmills, the still 凪). Swing your arms to send waves of wind into the three 凪;
// each windmill that turns brings colour and moving grass back around it; then pull the bell rope three times.
import * as THREE from 'three';
import { Planet, grabTrack, pcClick, noise3 } from '../planet.js';
import { envState, RING_AXIS } from '../env.js';
import { glowSprite, glowTexture, windWave, lightPillar, Motes, TAU } from '../fx.js';
import { actor } from '../models.js';
import { STAR_INFO } from './index.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const STILL = envState({
  top: '#6d7c9c', horizon: '#d4d2e2', bottom: '#8a8aa8', sunDir: V(0.3, 0.9, -0.3), sunColor: '#ffffff', sunSize: 0.03, ring: 0.8, ringGlow: 0,
  hemiSky: '#d8d8ee', hemiGround: '#6a6478', hemi: 1.0, light: '#ffffff', lightInt: 1.3, fog: '#a8a2bc', fogDensity: 0.012,
});
const WINDY = envState({
  top: '#2f6fd0', horizon: '#d6ecff', bottom: '#7aa6d6', sunDir: V(0.3, 0.9, -0.3), sunColor: '#ffffff', sunSize: 0.03, ring: 1, ringGlow: 1,
  hemiSky: '#dcecff', hemiGround: '#5a7a4a', hemi: 1.1, light: '#fffaf0', lightInt: 1.5, fog: '#cfe4ff', fogDensity: 0.008,
});
const MILLS = [[-13, 7], [14, 9], [1, 23]];

export async function build(app, opts = {}) {
  const save = app.save;
  const p = new Planet(app, { id: 'wind', ...STAR_INFO.wind, grade: { hue: 0.6, pull: 0.12, sat: 1.0, light: 1.04 } });
  p.hillAmp = 0.9;
  const cleared = opts.clear || (save.lights.wind && !opts.retry);
  p.env = envState();
  const setEnv = (e) => { for (const k of Object.keys(e)) p.env[k] = e[k].clone ? e[k].clone() : e[k]; };
  setEnv(cleared ? WINDY : STILL);
  p.groundColor = (c, d) => { const n = noise3(d.x * 5, d.y * 5, d.z * 5); c.setHSL(0.27 - n * 0.05, 0.42, 0.33 + n * 0.1); };
  // a hill for the blue memory
  p.bumps.push({ dir: p.dir(-7, -21), r: 7, h: 2.2 });
  await p.load(['bell_tower', 'windmill', 'thatched_cottage', 'stone_house', 'cottage', 'stone_wall', 'rail_fence', 'hay_bale', 'weathervane', 'flag_pole', 'kite', 'cloud', 'olive_tree', 'laurel_tree', 'grass_tuft', 'dandelion', 'char_windkeeper', 'char_kite_kid_a', 'char_kite_kid_b', 'sheep']);
  p.buildGround(56);
  // the bell tower, the houses
  p.add('bell_tower', 0, -10, 0, 1.2, { collide: 2.6 });
  p.add('thatched_cottage', -9, -6, 0.9, 0.9, { collide: 2.6 });
  p.add('stone_house', 11, -8, -0.8, 0.62, { collide: 2.6 });
  p.add('cottage', -14, 17, 2.2, 0.7, { collide: 2.8 });
  p.add('thatched_cottage', 17, 20, -2.3, 0.85, { collide: 2.6 });
  for (const [x, z, y] of [[-5, -2, 0.2], [-3, -1.5, 0.1], [6, 2, -0.4], [8, 3, -0.5], [-18, 0, 1.4], [-18, 2, 1.5]]) p.add('stone_wall', x, z, y, 1.2);
  for (const [x, z, y] of [[4, 8, 0.4], [6, 9, 0.5], [8, 10, 0.6], [-8, 11, -0.3], [-10, 12, -0.2]]) p.add('rail_fence', x, z, y, 1.1);
  for (const [x, z] of [[5, 12], [6.5, 13], [-6, -12], [20, 2]]) p.add('hay_bale', x, z, Math.random() * 3, 1.3);
  p.add('weathervane', -9, -4, 0, 1.2);
  p.add('flag_pole', -5, -9, 0.4, 0.6);
  for (const [x, z, n, s] of [[-6, 4, 'olive_tree', 0.8], [9, -14, 'laurel_tree', 1.1], [-20, -10, 'olive_tree', 1], [22, -6, 'laurel_tree', 0.9], [-2, 30, 'olive_tree', 1.1], [25, 30, 'laurel_tree', 1], [-30, 25, 'olive_tree', 0.9]]) p.add(n, x, z, x, s, { collide: 0.6 });
  for (let i = 0; i < 14; i++) { const a = i * 2.39, d = 6 + (i * 37) % 40; p.add('dandelion', Math.cos(a) * d, Math.sin(a) * d, a, 0.03); }
  for (let i = 0; i < 26; i++) { const a = i * 1.71, d = 4 + (i * 53) % 60; p.add('grass_tuft', Math.cos(a) * d, Math.sin(a) * d, a, 2.2); }
  // windmills (their sails turn when the 凪 around them is cleared)
  const mills = MILLS.map(([x, z], i) => {
    const kept = p.add('windmill', x, z, p.faceYaw(x, z, 0, 0), 0.95, { keep: ['sails'], collide: 2.2 });
    return { x, z, dir: p.dir(x, z), sails: kept.sails, spin: cleared ? 1 : 0, still: cleared ? 0 : 1, hits: cleared ? 4 : 0, revive: cleared ? 14 : 0 };
  });
  // the bell rope
  const ropeX = 0, ropeZ = -7.2;
  const rope = new THREE.Group();
  const ropeLine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 4.6, 5), new THREE.MeshLambertMaterial({ color: 0xc8a878 }));
  ropeLine.position.y = 1.6 + 2.3;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshLambertMaterial({ color: 0xe0c090, emissive: 0x302010 }));
  knot.position.y = 1.55;
  rope.add(ropeLine, knot);
  p.placeObj(rope, ropeX, ropeZ);
  // the takeoff at the tower's foot
  p.takeoff(3.5, -6.5, 0xd8f0ff, 1.5);
  // the people
  const keeper = p.person('char_windkeeper', -1.6, -5, p.faceYaw(-1.6, -5, 0, 0), { title: '風車番', lines: ['旅の 人かね。ここは ユラ。見てのとおり、風の ない 星だ。', '鐘が 鳴らなく なって から、風は 止まり、淀みに 凪が 溜まった。', '凪は 重くてな。年寄りの 腕じゃ 払えん。あんた、ひとつ 腕を 振って みて くれんか。'], talk: 3.5 });
  const kidA = p.person('char_kite_kid_a', 4, 2.5, p.faceYaw(4, 2.5, 0, 0), { title: '子ども', lines: ['凧、いちども あがった こと ないんだ。'] });
  const kidB = p.person('char_kite_kid_b', 5.5, 3.6, p.faceYaw(5.5, 3.6, 0, 0), { title: '子ども', lines: ['風って、どんな 音が するの？'] });
  for (const [x, z] of [[-4, 9], [-6, 10.5], [-3, 12], [12, 15]]) p.person('sheep', x, z, Math.random() * 6, { scale: 1 });
  // a kite on a string, high above the kids (rises after the wind comes back)
  const kite = p.standalone('kite');
  p.placeObj(kite, 6, 1, 0, 1.3, cleared ? 9 : 0.3);
  // clouds (still until the wind returns)
  const clouds = new THREE.Group();
  p.group.add(clouds);
  for (let i = 0; i < 6; i++) {
    const c = p.standalone('cloud');
    const d = V(Math.cos(i * 1.1) * 0.8, 0.6 + (i % 3) * 0.2, Math.sin(i * 1.1) * 0.8);
    c.position.copy(d).multiplyScalar(p.R + 28 + (i % 2) * 8);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    c.scale.setScalar(0.5 + (i % 3) * 0.2);
    clouds.add(c);
  }
  // 天環: the pieces of the broken ring, tumbling slowly along the band of dust in the sky (one instanced draw).
  // When the bell has rung three times they swing back into line and light up, piece by piece.
  const RING_R = 150, ringT0 = new THREE.Vector3().crossVectors(RING_AXIS, new THREE.Vector3(0, 1, 0)).normalize(), ringT1 = new THREE.Vector3().crossVectors(RING_AXIS, ringT0).normalize();
  const ringU = { uT: { value: 0 }, uMend: { value: cleared ? 1 : 0 }, uAx: { value: RING_AXIS }, uA: { value: ringT0 }, uB: { value: ringT1 }, uSun: { value: V(0.3, 0.9, -0.3) }, uSky: { value: p.env.horizon }, uOff: { value: new THREE.Vector3() } };
  {
    const g = new THREE.InstancedBufferGeometry(), src = new THREE.DodecahedronGeometry(1, 0), sp = src.attributes.position, n = 300, at = new Float32Array(n * 4), sz = new Float32Array(n * 4);
    for (let i = 0; i < sp.count; i++) { const k = 0.72 + 0.5 * Math.abs(Math.sin(sp.getX(i) * 7.1 + sp.getY(i) * 3.3 + sp.getZ(i) * 5.7)); sp.setXYZ(i, sp.getX(i) * k, sp.getY(i) * k, sp.getZ(i) * k); }
    g.setAttribute('position', sp);
    for (let i = 0; i < n; i++) {
      // clumps and gaps: a ring that burst in a few places and drifted
      let a = Math.random() * TAU; if (Math.random() < 0.7) a = Math.floor(Math.random() * 9) * (TAU / 9) + (Math.random() + Math.random() - 1) * 0.3;
      const big = Math.pow(Math.random(), 3.2);
      at.set([a, (Math.random() + Math.random() - 1) * (big > 0.3 ? 5 : 11), (Math.random() + Math.random() - 1) * 13, Math.random()], i * 4);
      const s = 0.5 + big * 6.5; sz.set([s * (0.55 + Math.random() * 0.4), s * (0.35 + Math.random() * 0.3), s * (0.9 + Math.random() * 0.7), i / n], i * 4);
    }
    g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('sz', new THREE.InstancedBufferAttribute(sz, 4));
    g.instanceCount = n;
    const shards = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: ringU, fog: false,
      vertexShader: `attribute vec4 at, sz; uniform float uT, uMend; uniform vec3 uAx, uA, uB, uOff; varying vec3 vP; varying float vM, vS;
        mat3 rot(vec3 a, float t) { a = normalize(a); float s = sin(t), c = cos(t), o = 1.0 - c; return mat3(o*a.x*a.x+c, o*a.x*a.y-a.z*s, o*a.z*a.x+a.y*s, o*a.x*a.y+a.z*s, o*a.y*a.y+c, o*a.y*a.z-a.x*s, o*a.z*a.x-a.y*s, o*a.y*a.z+a.x*s, o*a.z*a.z+c); }
        void main(){ float m = smoothstep(sz.w * 0.6, sz.w * 0.6 + 0.4, uMend), a = at.x + uT * 0.004; vec3 rad = uA * cos(a) + uB * sin(a), tg = uB * cos(a) - uA * sin(a);
          vec3 q = rot(vec3(at.w - 0.4, 0.7, at.x - 3.0), (uT * (0.05 + at.w * 0.12) + at.w * 40.0) * (1.0 - m)) * (position * sz.xyz);
          vec3 c = rad * (${RING_R}.0 + at.z * (1.0 - 0.75 * m)) + uAx * at.y * (1.0 - 0.7 * m);
          vec3 local = uOff + c + mix(q, rad * q.x + uAx * q.y + tg * q.z, m);
          vec4 w = modelMatrix * vec4(local, 1.0); vP = w.xyz; vM = m; vS = at.w; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uSun, uSky; uniform float uT; varying vec3 vP; varying float vM, vS;
        void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); vec3 v = normalize(cameraPosition - vP); if (dot(n, v) < 0.0) n = -n;
          float l = max(0.0, dot(n, uSun)), rim = pow(1.0 - max(0.0, dot(n, v)), 2.5);
          vec3 c = mix(vec3(0.42, 0.43, 0.52), vec3(1.0, 0.98, 0.95), l * 0.8 + 0.12) * (0.75 + 0.3 * vS) + rim * 0.22;
          c = mix(c, mix(vec3(0.5, 0.82, 1.0), vec3(0.95, 1.0, 1.0), l * 0.7 + rim * 0.6) * (1.12 + 0.12 * sin(uT * 1.5 + vS * 30.0)), vM * 0.85);
          gl_FragColor = vec4(mix(c, uSky, 0.16), 1.0); }`,
    }));
    shards.frustumCulled = false; shards.renderOrder = -8;
    p.group.add(shards);
    p.updaters.push((dt) => { ringU.uT.value += dt; ringU.uMend.value += Math.max(-dt, Math.min(dt * 0.22, p.env.ringGlow - ringU.uMend.value));
      // from space it goes round the planet; standing here it is so far away that it goes with you, like the sky
      const o = p.toLocal(app.camera.getWorldPosition(ringU.uOff.value), ringU.uOff.value);
      o.multiplyScalar(1 - THREE.MathUtils.smoothstep(o.length(), p.R + 12, p.R + 130)); });
  }
  // grass everywhere, swaying when the wind comes back
  p.grass(2600, (c, d, rnd) => c.setHSL(0.25 + rnd() * 0.06, 0.5, 0.36 + rnd() * 0.14), { height: 0.42, avoid: [{ dir: p.dir(0, -10), r: 3 }, ...MILLS.map(([x, z]) => ({ dir: p.dir(x, z), r: 2.5 }))] });

  // 凪: three still, swirling purple-grey mists
  const nagi = mills.map((m) => {
    const g = new THREE.Group();
    const parts = [];
    for (let k = 0; k < 12; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x8a7a9e, transparent: true, opacity: 0.55, depthWrite: false }));
      sp.scale.setScalar(4 + Math.random() * 3);
      sp.userData = { a: (k / 12) * TAU, r: 1.5 + Math.random() * 2.5, y: 1 + Math.random() * 5 };
      g.add(sp);
      parts.push(sp);
    }
    p.placeObj(g, m.x, m.z);
    return { g, parts, m, strength: m.hits >= 4 ? 0 : 1 };
  });

  // the desaturated look until the wind returns (DESIGN 6.2: before = still, dull; after = vivid)
  p.u.uDesat.value = cleared ? 0 : 0.5;
  p.u.uDesatTint.value.set(0.82, 0.78, 0.95);
  p.u.uWind.value = cleared ? 1 : 0;
  mills.forEach((m, i) => { const l = p.surface(m.dir); p.u.uRevive.value[i].set(l.x, l.y, l.z, m.revive); });

  // wind streams toward the tower after all three windmills turn
  const streams = new THREE.Group();
  p.group.add(streams);
  const streamMat = new THREE.MeshBasicMaterial({ color: 0xdff2ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  for (const m of mills) {
    const pts = [];
    for (let k = 0; k <= 30; k++) {
      const t = k / 30;
      const d = m.dir.clone().lerp(p.dir(0, -10), t).normalize();
      pts.push(d.multiplyScalar(p.R + p.height(d) + 3 + Math.sin(t * Math.PI) * 4));
    }
    streams.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.12, 5, false), streamMat));
  }
  // the ring of wind that goes round the planet when the bell rings the third time
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const windRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 96), ringMat);
  const ringPivot = new THREE.Group();
  ringPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.dir(0, -10));
  ringPivot.add(windRing);
  p.group.add(ringPivot);

  // the blue memory: a pillar on the hill; touch it and three blue children fly kites for 10 seconds
  const mx = -7, mz = -21;
  const pillar = lightPillar(0x6fb8ff, 0.5, 8);
  p.placeObj(pillar, mx, mz);
  const ghosts = new THREE.Group();
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  for (const [i, n] of ['char_kite_kid_a', 'char_kite_kid_b', 'char_kite_kid_a'].entries()) {
    const a = actor(n, { material: ghostMat, key: 'ghost' });
    if (!a) continue;
    a.play('Run');
    const gx = mx + Math.cos(i * 2.1) * 2.2, gz = mz + Math.sin(i * 2.1) * 2.2;
    p.frame(gx, gz, i * 2, 1).decompose(a.root.position, a.root.quaternion, a.root.scale);
    ghosts.add(a.root);
    p.actors.push(a);
  }
  ghosts.visible = false;
  p.group.add(ghosts);
  let memT = -1;

  // ---------- state ----------
  const waves = [];
  let rings = cleared ? 3 : 0, ringT = -1, endT = -1;
  const ropeSt = {};
  let pullStart = null, pullArmed = true;
  const lastSwing = new Map();
  p.clear = cleared;
  if (cleared) { p.say(keeper, ['この 音だ。この 風だ。……ありがとう、風渡りの ような 人。']); p.say(kidA, ['あがった！ 見て、あんなに 高い！']); kidA.actor.play('Run'); }

  let sent = 0, lastSent = 0;
  const sendWave = (from, dirW) => {
    const w = windWave();
    w.position.copy(p.toLocal(from));
    const dl = p.toLocal(from.clone().add(dirW)).sub(w.position).normalize();
    w.userData = { v: dl.multiplyScalar(9), life: 1.6 };
    w.lookAt(w.position.clone().add(w.userData.v));
    p.group.add(w);
    waves.push(w);
    sent++; lastSent = p.t;
    app.audio.whoosh(0.18);
  };
  const nagiNear = (local, maxD) => {
    let best = null, bd = maxD;
    for (const n of nagi) { if (n.strength <= 0) continue; const d = local.distanceTo(p.surface(n.m.dir, 2.5)); if (d < bd) { bd = d; best = n; } }
    return best;
  };
  const clearNagi = (n) => {
    n.m.hits = 4; n.strength = 0;
    app.audio.chord();
    app.audio.bell(440, { vol: 0.08 });
    const done = nagi.filter((x) => x.strength <= 0).length;
    if (done === 3) {
      p.say(keeper, ['風車が 回った……！ さあ、鐘だ。綱を 引いて おくれ。']);
      app.pou('鐘塔の 綱を、下へ 引こう。');
    } else app.pou(['ひとつ 晴れた。あと ' + (3 - done) + 'つ。']);
  };
  const ringBell = () => {
    rings++;
    app.audio.bell(220, { vol: 0.12 + rings * 0.08, dec: 6 });
    app.audio.bell(330, { vol: 0.05 + rings * 0.04, dec: 5 });
    if (rings === 3) {
      ringT = 0;
      app.audio.fanfare();
      p.clear = true;
    }
  };

  p.glide = (ctx) => p.clear && (ctx.vr ? ctx.hands.length >= 2 && ctx.hands[0].pos.distanceTo(ctx.hands[1].pos) > 1.0 : app.input.keys.has('Space') || app.input.touch.jump);
  p.onArrive = () => { if (!cleared) app.pou(['風が ない……。草も、雲も、止まってる。']); };

  p.update = (dt, ctx) => {
    const t = p.t;
    // mills and their revive circles
    mills.forEach((m, i) => {
      if (m.hits >= 4) { m.spin = Math.min(1, m.spin + dt * 0.3); m.revive = Math.min(14, m.revive + dt * 5); }
      if (m.sails) m.sails.rotateZ(dt * 2.2 * m.spin);
      const l = p.surface(m.dir);
      p.u.uRevive.value[i].set(l.x, l.y, l.z, m.revive);
    });
    const done = nagi.filter((x) => x.strength <= 0).length;
    // 凪 swirl, fade with hits
    for (const n of nagi) {
      const target = n.m.hits >= 4 ? 0 : 1 - n.m.hits * 0.25;
      n.strength += (target - n.strength) * Math.min(1, dt * 2);
      n.g.visible = n.strength > 0.02;
      for (const sp of n.parts) {
        const u = sp.userData;
        u.a += dt * 0.15;
        sp.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r);
        sp.material.opacity = 0.5 * n.strength;
      }
    }
    // swing an arm: a wave of wind flies the way your hand moved
    if (!p.clear && done < 3) {
      for (const h of ctx.hands) {
        const hv = h.vel.clone(); hv.y *= 0.3;
        const last = lastSwing.get(h) || 0;
        if (hv.length() > 1.25 && t - last > 0.35) {
          lastSwing.set(h, t);
          const dir = hv.clone().setY(0).normalize();
          // aim assist: toward a 凪 within 50° and 14 m
          const loc = p.toLocal(h.pos);
          const n = nagiNear(loc, 16);
          if (n) {
            const to = p.toWorld(p.surface(n.m.dir, 2.5)).sub(h.pos).setY(0).normalize();
            if (to.angleTo(dir) < 0.9) dir.copy(to);
          }
          sendWave(h.pos.clone(), dir);
          ctx.rumble(h, 0.5, 60);
        }
      }
      // PC / phone: click a 凪
      if (ctx.pointer) {
        const ts = nagi.map((n) => (n.strength > 0 ? { pos: p.toWorld(p.surface(n.m.dir, 2.5)), r: 3.5 } : null));
        const i = ctx.pick(ts, 30);
        if (i >= 0) app.crossOn = true;
        if (i >= 0 && ctx.pointer.down) sendWave(ctx.headWorld.clone().add(new THREE.Vector3(0, -0.3, 0)), ts[i].pos.clone().sub(ctx.headWorld).setY(0).normalize());
        if (!ctx.demo) app.hint(i >= 0 ? 'クリックで 風を 送る' : '');
      }
      const left = nagi.filter((n) => n.strength > 0).sort((a, b) => p.distTo(a.m.dir) - p.distTo(b.m.dir))[0];
      if (left) {
        app.setGoal(`凪を はらう　${done} / 3`, left.m.x, left.m.z, 2.4);
        app.guideIn.ring = 1.1;
        if (sent < 3 || t - lastSent > 14) app.guide('むらさきの 凪へ、腕を 大きく ふる', 'swing', p.mapToWorld(left.m.x, left.m.z, 2.4));
      }
    }
    // waves fly, hit
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i], u = w.userData;
      u.life -= dt;
      // keep them low over the curved ground
      w.position.addScaledVector(u.v, dt);
      const d = w.position.clone().normalize();
      const want = p.R + p.height(d) + 1.6;
      w.position.setLength(THREE.MathUtils.lerp(w.position.length(), want, Math.min(1, dt * 3)));
      w.scale.setScalar(1 + (1.6 - u.life) * 0.8);
      w.material.opacity = Math.min(0.85, u.life);
      const n = nagiNear(w.position, 5);
      if (n) {
        n.m.hits++;
        app.audio.flute(660 * Math.pow(2, [0, 2, 4, 7][Math.min(3, n.m.hits - 1)] / 12), { dur: 0.4, vol: 0.08 });
        p.burst(w.position.clone(), 0xffffff, { n: 10, speed: 3 });
        if (n.m.hits >= 4) clearNagi(n);
        u.life = 0;
      }
      if (u.life <= 0) { p.group.remove(w); w.geometry.dispose(); w.material.dispose(); waves.splice(i, 1); }
    }
    // streams to the tower
    streamMat.opacity += ((done === 3 && rings < 3 ? 0.35 + Math.sin(t * 3) * 0.1 : 0) - streamMat.opacity) * Math.min(1, dt * 2);
    // the bell rope (after the three windmills)
    const knotW = knot.getWorldPosition(new THREE.Vector3());
    if (done === 3 && rings < 3) {
      const g = grabTrack(ctx, knotW, 0.3, ropeSt);
      if (g.down) { pullStart = g.hand.pos.y; pullArmed = true; }
      if (ropeSt.hand) {
        const drop = pullStart - ropeSt.hand.pos.y;
        rope.position.copy(p.surface(p.dir(ropeX, ropeZ)).add(p.dir(ropeX, ropeZ).multiplyScalar(-Math.max(0, Math.min(0.45, drop)))));
        if (pullArmed && drop > 0.25) { pullArmed = false; ringBell(); ctx.rumble(ropeSt.hand, 0.9, 150); }
        if (!pullArmed && drop < 0.1) pullArmed = true;
        if (drop < -0.05) pullStart = ropeSt.hand.pos.y;
      } else rope.position.lerp(p.surface(p.dir(ropeX, ropeZ)), Math.min(1, dt * 6));
      if (pcClick(ctx, knotW, 0.35)) { ringBell(); rope.position.copy(p.surface(p.dir(ropeX, ropeZ)).multiplyScalar(0.985)); }
      if (!ctx.vr && !ctx.demo && p.distTo(ropeX, ropeZ, ctx.headWorld.x, ctx.headWorld.z) < 4) app.hint('綱を クリックして 鐘を 鳴らす');
      app.setGoal(`鐘の 綱を 引く　${rings} / 3`, ropeX, ropeZ, 1.55);
      if (rings < 2 && p.distTo(ropeX, ropeZ, ctx.headWorld.x, ctx.headWorld.z) < 3) app.guide('綱を つかんで、下へ 引く', 'down', ropeSt.hand ? null : knotW);
    } else rope.position.lerp(p.surface(p.dir(ropeX, ropeZ)), Math.min(1, dt * 6));
    // the third bell: a ring of wind goes round the planet, the grass waves, 天環 glows blue
    if (ringT >= 0) {
      ringT += dt;
      const k = Math.min(1, ringT / 4.5);
      const th = k * Math.PI;
      windRing.position.set(0, 0, Math.cos(th) * (p.R + 2));
      windRing.scale.setScalar(Math.max(0.01, Math.sin(th) * (p.R + 2)));
      ringMat.opacity = Math.sin(k * Math.PI) * 0.9;
      p.u.uDesat.value = 0.5 * (1 - k);
      p.u.uWind.value = k;
      for (const key of Object.keys(WINDY)) {
        const a = STILL[key], b = WINDY[key];
        if (a.isColor) p.env[key].copy(a).lerp(b, k); else if (!a.isVector3) p.env[key] = a + (b - a) * k;
      }
      if (ringT > 4.6 && endT < 0) {
        ringT = -1; endT = 0;
        p.say(keeper, ['この 音だ。この 風だ。……ありがとう、風渡りの ような 人。', '風は 分けても 減らん。ともしびを ひとつ、持って お行き。']);
        keeper.onDone = () => { app.receiveLight('wind'); app.pou(['あったかい。風の においが するよ。']); keeper.onDone = null; };
        p.say(kidA, ['あがった！ 見て、あんなに 高い！']);
        kidA.actor.play('Run');
        if (p.distTo(keeper.x, keeper.z, ctx.headWorld.x, ctx.headWorld.z) > 3.5) app.pou(['風車番の ところへ 行って みよう。']);
      }
    }
    if (endT >= 0) endT += dt;
    if (p.clear && ringT < 0) { if (save.lights.wind) app.setGoal('光の 柱から、つぎの 星へ', 3.5, -6.5, 1.4); else app.setGoal('風車番に 会う', keeper.x, keeper.z, 1.5); } else if (p.clear) app.setGoal('');
    // wind on: clouds drift, the kite rises
    if (p.clear) {
      clouds.rotation.y += dt * 0.01;
      const kd = p.dir(6, 1);
      kite.position.lerp(kd.clone().multiplyScalar(p.R + p.height(kd) + 9 + Math.sin(t) * 0.6), Math.min(1, dt * 0.5));
      kite.rotation.z = Math.sin(t * 1.3) * 0.3;
    }
    // the blue memory
    const pw = p.mapToWorld(mx, mz, 1.3);
    const touch = ctx.hands.some((h) => h.pos.distanceTo(pw) < 0.6) || pcClick(ctx, pw, 0.7) || (ctx.pointer && ctx.pick([{ pos: pw, r: 0.7 }]) === 0 && ctx.pointer.down);
    if (touch && memT < 0) {
      memT = 0;
      ghosts.visible = true;
      app.pou(['風が あった ころの、だれかの 午後。']);
      if (!save.extras.wind) { save.extras.wind = true; app.saveNow(); }
    }
    if (memT >= 0) {
      memT += dt;
      ghostMat.opacity = Math.min(1, memT, 10 - memT) * 0.55;
      if (Math.random() < dt * 1.2) app.audio.flute(880 * Math.pow(2, [0, 2, 4, 7, 9][Math.floor(Math.random() * 5)] / 12), { dur: 0.6, vol: 0.05 });
      if (memT > 10) { memT = -1; ghosts.visible = false; }
    }
    pillar.material.uniforms.uTime.value = t;
  };
  p.status = () => ({ nagi: nagi.map((n) => n.m.hits), rings, cleared: p.clear, waves: waves.length });
  p.debug = { mills, nagi, ringBell, clearNagi, sendWave, knot, rope: [ropeX, ropeZ], keeper: [keeper.x, keeper.z] };
  p.finish();
  p.orient(0);
  return p;
}
