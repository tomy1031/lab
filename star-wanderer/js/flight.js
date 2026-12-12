// js/flight.js — 星くずの 川 (DESIGN 5): about 70 seconds between two planets.
// Comfort first (DESIGN 4.6): the path is ONE straight line chosen at takeoff; the camera is never turned or
// rolled — your arms only slide you sideways / up / down inside a 14 m tube. Speeds change slowly
// (rise 2 s → cruise 14 m/s in 3 s; a comet's tail 14 → 22 m/s in 1.2 s and back in 2 s; land in the last 6 s).
// The destination planet is built in the background while you fly; the one you left is let go once it is far.
import * as THREE from 'three';
import { SPACE, envState, lerpEnv, copyEnv } from './env.js';
import { glowSprite, glowTexture, TAU } from './fx.js';
import { buildStar, STAR_INFO } from './stars/index.js';
import { ready, starMaterial, MergeBuilder } from './models.js';
import * as Save from './save.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const DUST_COLORS = { wind: ['#7fc4ff'], lake: ['#e8f4ff', '#9fe0ff'], clock: ['#ffc05a'], smoke: ['#ff9346'], home: ['#7fc4ff', '#bfeaff', '#ffc05a', '#ff9346'] };

export class Flight {
  constructor(app, from, toId) {
    this.app = app;
    this.from = from;
    this.toId = toId;
    this.info = STAR_INFO[toId];
    this.t = 0; this.s = 0; this.speed = 0; this.vUp = 0; this.alt = 0;
    this.cruise = 14;
    this.L = 950;
    this.D = app.headForward().clone();
    this.Rt = new THREE.Vector3(-this.D.z, 0, this.D.x); // right
    this.start = new THREE.Vector3(app.dolly.position.x, app.feetY, app.dolly.position.z);
    this.off = new THREE.Vector2(); this.offVel = new THREE.Vector2();
    this.steer = new THREE.Vector2();
    this.collected = 0; this.run = 0; this.runT = 0;
    this.boost = 0; this.boostT = 0;
    this.group = new THREE.Group();
    app.scene.add(this.group);
    this.envFrom = envState(); copyEnv(this.envFrom, app.env);
    this.skyQuat = from.group.quaternion.clone();
    this.spaceStars = 0;
    this.phase = 'rise';
    this.colors = (DUST_COLORS[toId] || ['#ffe8b0']).map((c) => new THREE.Color(c));
    this.makeDust();
    this.makeComets();
    this.makeDecor();
    this.makeImpostor();
    this.loadAsteroids();
    // build the next planet while flying
    this.dest = null;
    this.destPromise = buildStar(app, toId, {}).then((p) => { this.dest = p; this.placeDest(p); return p; }).catch((e) => { console.error(e); });
    this.prevPos = app.dolly.position.clone();
    app.lantern.setLit(true);
  }
  path(s, out = new THREE.Vector3()) { return out.copy(this.start).addScaledVector(this.D, s); }
  get end() { return this.path(this.L); }
  placeDest(p) {
    const e = this.end;
    p.group.position.set(e.x, e.y - p.R - p.height(p.dir(0, 0)), e.z);
    p.orient(Math.atan2(-this.D.x, -this.D.z));
    p.group.updateMatrixWorld(true);
    this.app.scene.add(p.group);
    if (this.impostor) { this.group.remove(this.impostor); this.impostor = null; }
  }
  makeImpostor() {
    const R = this.info.R;
    const m = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), new THREE.MeshLambertMaterial({ color: new THREE.Color(this.info.color).multiplyScalar(0.6) }));
    const e = this.end;
    m.position.set(e.x, e.y - R, e.z);
    this.impostor = m;
    this.group.add(m);
  }
  // ---------- the star dust river ----------
  makeDust() {
    const pts = [], cols = [];
    const lateral = (s) => 5 * Math.sin(s / 38) + 2 * Math.sin(s / 13);
    const vertical = (s) => 4 * Math.sin(s / 30);
    for (let s = 40; s < this.L - 60; s += 1.7) {
      const second = s > this.L * 0.58;
      const x = second ? 1.5 * Math.sin(s / 50) : lateral(s), y = second ? vertical(s) : 0.6 * Math.sin(s / 20);
      pts.push([s, x, y]);
    }
    this.dust = this.points(pts, 0.55);
  }
  points(list, size) {
    const n = list.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), alive = new Float32Array(n).fill(1);
    list.forEach(([s, x, y], i) => {
      const p = this.path(s, _v).addScaledVector(this.Rt, x).addScaledVector(UP, y + 11);
      pos.set([p.x, p.y, p.z], i * 3);
      const c = this.colors[i % this.colors.length];
      col.set([c.r, c.g, c.b], i * 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('alive', new THREE.BufferAttribute(alive, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: glowTexture() }, uSize: { value: size }, uScale: { value: 600 }, uT: { value: 0 } },
      vertexShader: `attribute vec3 color; attribute float alive; uniform float uSize, uScale, uT; varying vec3 vC; varying float vA;
        void main(){ vC = color; vA = alive; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = alive > 0.0 ? uSize * uScale / max(1.0, -mv.z) * (0.85 + 0.15 * sin(uT * 4.0 + position.x)) : 0.0; }`,
      fragmentShader: `uniform sampler2D uTex; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC * 1.6, t.a * vA); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    this.group.add(p);
    return { points: p, n, pos, alive: g.attributes.alive, list };
  }
  // ---------- comets ----------
  makeComets() {
    this.comets = [];
    const side = Math.random() < 0.5 ? -1 : 1;
    for (const [i, t0] of [[0, 22], [1, 44]]) {
      const g = new THREE.Group();
      const head = glowSprite(0xffffff, 5, 1);
      const core = glowSprite(0xbfe8ff, 2.2, 1);
      const len = 60, rad = 2;
      const tg = new THREE.CylinderGeometry(rad * 0.4, rad, len, 20, 8, true);
      tg.rotateX(Math.PI / 2);
      tg.translate(0, 0, len / 2); // from the head backwards (+z = behind, in the group's frame)
      const tm = new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uA: { value: 0 } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float uT, uA; varying vec3 vP; void main(){ float k = 1.0 - vP.z / 60.0; float s = 0.7 + 0.3 * sin(vP.z * 0.6 - uT * 12.0 + atan(vP.y, vP.x) * 3.0); gl_FragColor = vec4(vec3(0.75, 0.9, 1.0) * s, k * k * 0.32 * uA); }',
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      });
      const tail = new THREE.Mesh(tg, tm);
      g.add(tail, head, core);
      g.visible = false;
      this.group.add(g);
      // dense dust inside the tail
      const dl = [];
      this.comets.push({ g, tail, tm, t0, side: i === 0 ? side : -side, x: 0, y: 0, rode: false, dust: null, dl });
    }
  }
  // ---------- what you meet on the way to each place ----------
  makeDecor() {
    this.decor = [];
    const id = this.toId;
    const s0 = 330;
    if (id === 'wind') {
      // a V of seven birds flying with you; star dust follows where they pass
      const bird = new THREE.BufferGeometry();
      bird.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.4, -1, 0, 0.2, 0, 0, 0.1, 0, 0, -0.4, 0, 0, 0.1, 1, 0, 0.2], 3));
      bird.computeVertexNormals();
      const bm = new THREE.MeshBasicMaterial({ color: 0xe8f4ff, side: THREE.DoubleSide, fog: false });
      const flock = new THREE.Group();
      for (let i = 0; i < 7; i++) {
        const b = new THREE.Mesh(bird, bm);
        const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
        b.position.set(k * 1.6, 0, Math.abs(k) * 1.4);
        flock.add(b);
      }
      flock.visible = false;
      this.group.add(flock);
      this.decor.push({ kind: 'birds', flock, x: 3, y: 2 });
      // a trail of dust behind the flock
      const dl = [];
      for (let s = s0; s < s0 + 190; s += 1.5) dl.push([s, 3 + Math.sin(s / 25) * 1.5, 2]);
      this.birdDust = this.points(dl, 0.5);
    } else if (id === 'lake') {
      for (let i = 0; i < 8; i++) {
        const l = new THREE.Group();
        const box = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.85, fog: false }));
        l.add(box, glowSprite(0xffc070, 1.6, 0.8));
        const s = s0 + i * 22, x = Math.sin(i * 2.3) * 4, y = Math.cos(i * 1.7) * 2.5;
        this.path(s, l.position).addScaledVector(this.Rt, x).addScaledVector(UP, y + 11);
        this.group.add(l);
        this.decor.push({ kind: 'lantern', obj: l, i, hit: false, spin: 0, drift: new THREE.Vector3() });
      }
    } else if (id === 'clock') {
      for (let i = 0; i < 5; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffc05a, transparent: true, opacity: 0.9, fog: false }));
        const s = s0 + 20 + i * 34, x = Math.sin(i * 1.9) * 3.5, y = Math.cos(i * 1.3) * 2;
        this.path(s, r.position).addScaledVector(this.Rt, x).addScaledVector(UP, y + 11);
        r.lookAt(r.position.clone().add(this.D));
        this.group.add(r);
        this.decor.push({ kind: 'ring', obj: r, i, s, x, y, passed: false });
      }
      this.ringsPassed = 0;
    } else if (id === 'smoke') {
      for (let i = 0; i < 3; i++) {
        const c = new THREE.Group();
        for (let k = 0; k < 14; k++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x2a221c, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
          sp.scale.setScalar(12 + Math.random() * 10);
          sp.position.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 30);
          c.add(sp);
        }
        const s = s0 + 30 + i * 55;
        this.path(s, c.position).addScaledVector(UP, 11);
        this.group.add(c);
        this.decor.push({ kind: 'soot', obj: c, s });
      }
    } else if (id === 'home') {
      // the four rivers of colour flowing together
      const lists = [[], [], [], []];
      for (let s = s0 - 120; s < s0 + 260; s += 2.2) {
        const k = Math.max(0, 1 - (s - (s0 - 120)) / 380);
        for (let j = 0; j < 4; j++) {
          const a = (j * TAU) / 4 + s / 40;
          lists[j].push([s, Math.cos(a) * 8 * k, Math.sin(a) * 6 * k]);
        }
      }
      const save = this.colors;
      this.rivers = lists.map((l, j) => { this.colors = [save[j]]; return this.points(l, 0.5); });
      this.colors = save;
    }
  }
  async loadAsteroids() {
    const names = ['asteroid_s', 'asteroid_m', 'asteroid_l', 'crystal_cluster'];
    await ready(names);
    const mat = starMaterial();
    const b = new MergeBuilder(mat);
    let s = 11;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 22; i++) {
      const along = 60 + rnd() * (this.L - 160);
      const side = rnd() < 0.5 ? -1 : 1;
      const p = this.path(along, new THREE.Vector3()).addScaledVector(this.Rt, side * (24 + rnd() * 50)).addScaledVector(UP, 11 + (rnd() - 0.5) * 60);
      const name = names[Math.floor(rnd() * 4)];
      const sc = (0.8 + rnd() * 1.5) * (name === 'crystal_cluster' ? 9 : 1); // drifting crystals among the rocks
      const m = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), new THREE.Vector3().setScalar(sc));
      b.add(name, m, { grade: { hue: 0.72, pull: 0.3, sat: 0.9, light: 0.9 }, extraGlow: (c) => (c.b > 0.5 && c.b > c.r * 1.3 ? new THREE.Color(0.2, 0.4, 0.6) : null) });
    }
    if (this.done) return;
    const mesh = b.build();
    this.group.add(mesh);
  }

  // ---------- the sky in flight ----------
  envBlend(env) {
    const out = this.t < 7 ? smooth(this.t / 6) : 1;
    if (this.phase === 'land' && this.dest) {
      lerpEnv(env, SPACE, this.dest.env, smooth(this.landT / 5));
      this.skyQuat = this.dest.group.quaternion;
      this.spaceStars = 1 - smooth(this.landT / 5) * (1 - (this.dest.spaceStars ?? 0));
    } else {
      lerpEnv(env, this.envFrom, SPACE, out);
      this.spaceStars = out;
      if (this.sootFog) env.fogDensity = this.sootFog * 0.06, env.fog.setRGB(0.08, 0.06, 0.05);
    }
  }

  // ---------- per frame ----------
  update(dt, ctx) {
    const app = this.app;
    this.t += dt;
    const t = this.t;
    // forward speed and altitude
    if (this.phase === 'rise') {
      this.vUp = 4 * smooth(t / 2);
      if (t >= 2) this.phase = 'accel';
    } else if (this.phase === 'accel') {
      const k = smooth((t - 2) / 3);
      this.speed = this.cruise * k;
      this.vUp = 4 * (1 - k);
      if (t >= 5) { this.phase = 'cruise'; this.vUp = 0; }
    }
    if (this.phase === 'cruise') {
      // comet tails
      if (this.boostT > 0) { this.boostT -= dt; this.boost = Math.min(1, this.boost + dt / 1.2); } else this.boost = Math.max(0, this.boost - dt / 2);
      this.speed = this.cruise + 8 * smooth(this.boost);
      // begin landing when the cosine ease from this speed ends exactly on the planet
      if (this.L - this.s <= this.speed * 3 && this.boostT <= 0 && this.boost <= 0.001) { this.phase = 'land'; this.landT = 0; this.landS = this.s; this.landV = this.speed; this.landAlt = this.alt; this.landOff = this.off.clone(); }
      if (this.L - this.s < 40 && this.phase === 'cruise') { this.boostT = 0; this.boost = Math.max(0, this.boost - dt * 2); }
    }
    if (this.phase === 'land') {
      if (!this.dest) { // not built yet: hold position gently until it is
        this.speed = Math.max(0, this.speed - dt * 6);
        this.s += this.speed * dt * 0.2;
      } else {
        this.landT = Math.min(6, this.landT + dt);
        const τ = this.landT;
        this.s = this.landS + this.landV * (τ / 2 + (3 / Math.PI) * Math.sin((Math.PI * τ) / 6));
        this.speed = this.landV * (1 + Math.cos((Math.PI * τ) / 6)) / 2;
        const k = smooth(τ / 6);
        this.alt = this.landAlt * (1 - k);
        this.off.copy(this.landOff).multiplyScalar(1 - k);
        if (τ >= 6) { this.finish(); return; }
      }
    } else {
      this.s += this.speed * dt;
      this.alt += this.vUp * dt;
    }
    // steering: slide in the tube (never turn)
    if (this.phase !== 'land' && t > 3) this.steerUpdate(dt, ctx);
    // where you are
    const P = this.path(this.s, _v).addScaledVector(this.Rt, this.off.x).addScaledVector(UP, this.off.y + this.alt);
    app.dolly.position.copy(P);
    if (app.settings.seated && app.xrActive) app.dolly.position.y += 0.4;
    app.rigVel = P.clone().sub(this.prevPos).divideScalar(Math.max(dt, 1e-3));
    this.prevPos.copy(P);
    app.dolly.updateMatrixWorld(true);
    app.footRing.material.opacity = 0.32;
    app.vrHint = '';
    // collecting
    const body = app.camera.getWorldPosition(new THREE.Vector3());
    body.y -= 0.45;
    const handsPos = ctx.hands.map((h) => h.pos);
    this.collect(this.dust, body, handsPos, ctx);
    if (this.birdDust) this.collect(this.birdDust, body, handsPos, ctx);
    if (this.rivers) for (const r of this.rivers) this.collect(r, body, handsPos, ctx);
    for (const c of this.comets) if (c.dust) this.collect(c.dust, body, handsPos, ctx);
    this.runT -= dt;
    if (this.runT < 0) this.run = 0;
    for (const p of [this.dust, this.birdDust, ...(this.rivers || []), ...this.comets.map((c) => c.dust)]) if (p) p.points.material.uniforms.uT.value = t;
    this.updateComets(dt, ctx, P);
    this.updateDecor(dt, ctx, P, body);
    // the meadow of the planet you left is too small to see after a few seconds: stop drawing it
    if (this.from && this.s > 40 && !this.hidMeadow) { this.hidMeadow = true; this.from.group.traverse((o) => { if (o.isInstancedMesh) o.visible = false; }); }
    // let go of the planet you left once it is far behind
    if (this.from && this.dest && this.s > 300) { this.from.dispose(); this.from = null; }
    // the name of where you're going
    if (!this.named && this.L - this.s < 150) { this.named = true; app.pou(`${this.info.name}が 見えて きた。`); }
    this.vigBoost = Math.min(1, Math.hypot(this.offVel.x, this.offVel.y) / 6 + (this.phase === 'accel' || (this.boost > 0 && this.boost < 1) ? 0.6 : 0));
    if (this.toId && this.dest) this.dest.baseUpdate(dt * 0.5, { headWorld: body, hands: [], dt });
  }
  steerUpdate(dt, ctx) {
    const app = this.app;
    let tx = 0, ty = 0;
    if (ctx.vr && app.settings.flyMode === 'arms' && ctx.hands.length >= 2) {
      const L = app.handBy('left'), R = app.handBy('right');
      const dz = (v, d) => (Math.abs(v) < d ? 0 : v - Math.sign(v) * d);
      const tilt = dz(R.pos.y - L.pos.y, 0.05) / 0.3; // right hand up → slide left
      const lift = dz((L.pos.y + R.pos.y) / 2 - (ctx.headWorld.y - 0.22), 0.05) / 0.25;
      tx = -tilt; ty = lift;
    } else if (ctx.vr) {
      tx = ctx.vrIn?.mx || 0; ty = -(ctx.vrIn?.mz || 0);
    } else {
      const inp = ctx.input;
      this.steer.x = (this.steer.x + (inp.mouseDx || 0) * 0.01) * Math.exp(-dt * 1.5);
      this.steer.y = (this.steer.y - (inp.mouseDy || 0) * 0.01) * Math.exp(-dt * 1.5);
      this.steer.clampScalar(-1, 1);
      tx = THREE.MathUtils.clamp(this.steer.x + inp.mx, -1, 1);
      ty = THREE.MathUtils.clamp(this.steer.y - inp.mz, -1, 1);
    }
    tx = THREE.MathUtils.clamp(tx, -1, 1); ty = THREE.MathUtils.clamp(ty, -1, 1);
    // 0.4 s to change, max 6 m/s; soft walls at 14 m
    const k = 1 - Math.exp(-dt / 0.4 * 2.5);
    this.offVel.x += (tx * 6 - this.offVel.x) * k;
    this.offVel.y += (ty * 6 - this.offVel.y) * k;
    const r = this.off.length();
    if (r > 11) { const push = (r - 11) * 1.5; this.offVel.x -= (this.off.x / r) * push * dt * 10; this.offVel.y -= (this.off.y / r) * push * dt * 10; }
    this.off.addScaledVector(this.offVel, dt);
    // never below the cruise line's floor by more than the tube (keeps clear of the planets)
    if (this.off.y < -8) this.off.y = -8;
    if (this.off.length() > 14) this.off.setLength(14);
    this.steerAmt = Math.hypot(tx, ty);
  }
  collect(d, body, hands, ctx) {
    const pos = d.pos, alive = d.alive;
    // only the points near you along the path
    const s = this.s;
    let changed = false;
    for (let i = 0; i < d.n; i++) {
      if (alive.array[i] === 0) continue;
      const ds = d.list[i][0] - s;
      if (ds < -3 || ds > 4) continue;
      _w.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      let got = _w.distanceTo(body) < 1.5 ? 'body' : null;
      for (const h of hands) if (!got && _w.distanceTo(h) < 0.7) got = h;
      if (got) {
        alive.array[i] = 0; changed = true;
        this.collected++;
        this.run++; this.runT = 1.6;
        this.app.audio.dust(this.run, this.toId);
        if (this.run % 8 === 0) this.run = 0;
        if (got !== 'body') { const h = ctx.hands.find((x) => x.pos === got); if (h) ctx.rumble(h, 0.25, 25); }
      }
    }
    if (changed) alive.needsUpdate = true;
  }
  updateComets(dt, ctx, P) {
    const app = this.app;
    for (const c of this.comets) {
      const age = this.t - c.t0;
      if (age < 0 || age > 9 || this.phase === 'land') { if (c.g.visible && (age > 9 || this.phase === 'land')) { c.g.visible = false; c.tm.uniforms.uA.value = 0; } continue; }
      if (!c.g.visible) {
        c.g.visible = true; c.x = this.off.x + c.side * 8; c.y = this.off.y + 2;
        if (c === this.comets[0]) app.pou('彗星だ。尾に 入って ごらん。');
        // dense dust inside the tail, laid along where it will be
        const dl = [];
        for (let k = 0; k < 40; k++) dl.push([this.s + 20 + k * 3.2, c.x, c.y]);
        c.dust = this.points(dl, 0.5);
        c.dustBase = dl.map((x) => x.slice());
      }
      const fade = Math.min(1, age / 1.5) * Math.min(1, (9 - age) / 1.5);
      c.tm.uniforms.uA.value = fade;
      c.tm.uniforms.uT.value = this.t;
      // the tail drifts toward you at 1 m/s
      const dx = this.off.x - c.x, dy = this.off.y - c.y, dl = Math.hypot(dx, dy);
      if (dl > 0.01) { const m = Math.min(dl, dt * 1.0); c.x += (dx / dl) * m; c.y += (dy / dl) * m; }
      // the head flies a little ahead of you
      const head = this.path(this.s + 30, new THREE.Vector3()).addScaledVector(this.Rt, c.x).addScaledVector(UP, c.y + this.alt);
      c.g.position.copy(head);
      c.g.lookAt(head.clone().sub(this.D));
      // keep its dust inside the tail
      const pos = c.dust.pos;
      c.dustBase.forEach(([s], i) => {
        const p = this.path(s, _w).addScaledVector(this.Rt, c.x + Math.sin(i * 2.1) * 0.8).addScaledVector(UP, c.y + this.alt + Math.cos(i * 1.7) * 0.8);
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      });
      c.dust.points.geometry.attributes.position.needsUpdate = true;
      // inside the tail?
      const inTail = Math.hypot(this.off.x - c.x, this.off.y - c.y) < 2.2 && fade > 0.5;
      if (inTail && !c.rode) {
        c.rode = true; this.boostT = 5;
        app.audio.whoosh(0.35);
        app.audio.chord();
      }
      if (inTail && this.boostT > 0) for (const h of ctx.hands) if (Math.random() < 0.3) ctx.rumble(h, 0.12, 20);
    }
  }
  updateDecor(dt, ctx, P, body) {
    const app = this.app;
    this.sootFog = 0;
    for (const d of this.decor) {
      if (d.kind === 'birds') {
        const near = this.s > 300 && this.s < 540;
        d.flock.visible = near;
        if (near) {
          this.path(this.s + 14, d.flock.position).addScaledVector(this.Rt, 3 + Math.sin(this.s / 25) * 1.5).addScaledVector(UP, 2 + this.alt);
          d.flock.lookAt(d.flock.position.clone().sub(this.D));
          d.flock.children.forEach((b, i) => { b.rotation.z = Math.sin(this.t * 6 + i) * 0.4; });
          if (Math.random() < dt * 0.6) app.audio.flute(880 * Math.pow(2, [0, 2, 4, 7][Math.floor(Math.random() * 4)] / 12), { dur: 0.4, vol: 0.05 });
        }
      } else if (d.kind === 'lantern') {
        if (!d.hit) {
          const near = d.obj.position.distanceTo(body) < 1.8 || ctx.hands.some((h) => h.pos.distanceTo(d.obj.position) < 0.8);
          if (near) {
            d.hit = true;
            app.audio.glass(587 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][d.i] / 12), { vol: 0.12 });
            d.drift.copy(d.obj.position).sub(body).setLength(2);
          }
        } else { d.obj.position.addScaledVector(d.drift, dt); d.obj.rotation.y += dt * 2; }
      } else if (d.kind === 'ring') {
        if (!d.passed && this.s > d.s) {
          d.passed = true;
          if (Math.hypot(this.off.x - d.x, this.off.y - d.y) < 2.6) {
            this.ringsPassed++;
            app.audio.celesta(523 * Math.pow(2, [0, 4, 7, 12, 16][this.ringsPassed - 1] / 12), { vol: 0.16 });
            d.obj.material.color.set(0xffffff);
            if (this.ringsPassed === 5) [0, 4, 7, 12, 7, 12, 16].forEach((k, i) => app.audio.celesta(523 * Math.pow(2, k / 12), { t: app.audio.t + 0.3 + i * 0.16, vol: 0.12 }));
          }
        }
      } else if (d.kind === 'soot') {
        const dd = d.obj.position.distanceTo(body);
        if (dd < 18) this.sootFog = Math.max(this.sootFog, 1 - dd / 18);
        if (dd < 30 && !d.horn) { d.horn = true; app.audio.flute(110, { dur: 2, vol: 0.06 }); }
      }
    }
  }
  // ---------- touchdown ----------
  finish() {
    const app = this.app, p = this.dest;
    this.done = true;
    // rebase: you at the origin, the planet centre straight below
    const dx = app.dolly.position.x, dz = app.dolly.position.z;
    const top = p.height(p.playerDir(dx - p.group.position.x, dz - p.group.position.z));
    const dy = -(p.group.position.y + p.R);
    p.group.position.set(p.group.position.x - dx, -p.R, p.group.position.z - dz);
    // the landing point should now be right under you
    p.group.position.x = 0; p.group.position.z = 0;
    app.dolly.position.set(0, top, 0);
    app.feetY = top;
    this.group.removeFromParent();
    this.group.traverse((o) => { o.geometry?.dispose?.(); if (o.material && !o.material.map) o.material.dispose?.(); });
    if (this.from) { this.from.dispose(); this.from = null; }
    app.addDust(this.collected);
    if (this.collected > 0) app.pou(`星くず ${this.collected}こ、ランタンに しまったよ。`);
    app.audio.chord();
    for (const h of app.hands) app.rumble(h, 0.3, 80);
    app.rigVel = null;
    void dy;
    app.landed(p);
  }
  status() { return { t: this.t, s: this.s, L: this.L, speed: this.speed, phase: this.phase, collected: this.collected, off: [this.off.x, this.off.y], boost: this.boost, built: !!this.dest }; }
}
