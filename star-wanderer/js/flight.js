// js/flight.js — 星くずの 川 (DESIGN 5): about 45 seconds between two planets, on wings of light.
// Comfort first (DESIGN 4.6): the path is ONE straight line chosen at takeoff; the camera is never turned or
// rolled — your arms only slide you sideways / up / down inside a 14 m tube. Speeds change slowly
// (rise 2 s → cruise 18 m/s in 3 s; a comet's tail +10 m/s; a beat of your wings +6 m/s that fades; land in 7 s).
// Speed is felt from what is close: star dust streaming past, crystals that make way, a river under you.
// The destination planet is built in the background while you fly; the one you left is let go once it is far.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPACE, envState, lerpEnv, copyEnv } from './env.js';
import { glowSprite, glowTexture, VIEW, POINT_PX } from './fx.js';
import { Streaks, River, CometTail, Crystals } from './flightfx.js';
import { buildStar, STAR_INFO } from './stars/index.js';
import { ready, starMaterial, MergeBuilder } from './models.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _b = new THREE.Vector2(), _body = new THREE.Vector3();
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const clamp = THREE.MathUtils.clamp;
const LAND = 7; // seconds
const DUST_COLORS = { wind: ['#7fc4ff', '#a8d8ff', '#5f9cff'], lake: ['#bfe8ff', '#8fd0ff', '#e8f4ff'], clock: ['#ffc05a', '#ffdc9a', '#ff9a4a'], smoke: ['#ff9346', '#ffb878', '#ff6a5a'], home: ['#7fc4ff', '#bfeaff', '#ffc05a', '#ff9346'] };

export class Flight {
  constructor(app, from, toId) {
    this.app = app;
    this.from = from;
    this.toId = toId;
    this.info = STAR_INFO[toId];
    this.t = 0; this.s = 0; this.speed = 0; this.vUp = 0; this.alt = 0;
    this.cruise = 18;
    this.L = 810;
    this.D = app.headForward().clone();
    this.Rt = new THREE.Vector3(-this.D.z, 0, this.D.x); // right
    this.start = new THREE.Vector3(app.dolly.position.x, app.feetY, app.dolly.position.z);
    this.off = new THREE.Vector2(); this.offVel = new THREE.Vector2();
    this.steer = new THREE.Vector2(); this.tilt = new THREE.Vector2();
    this.collected = 0; this.run = 0; this.runT = 0;
    this.boost = 0; this.boostT = 0; this.gust = 0; this.flapT = 1; this.flaps = 0; this.steered = 0;
    this.air = { speed: 0, river: 0, bank: 0, ride: 0, gust: 0, pass: 0 };
    this.group = new THREE.Group();
    app.scene.add(this.group);
    this.envFrom = envState(); copyEnv(this.envFrom, app.env);
    this.skyQuat = from.group.quaternion.clone();
    if (app.env.nebula < 0.05) this.aimSky(); else this.dip = 1; // leaving a starry night: let the band fade before it moves
    this.spaceStars = 0;
    this.phase = 'rise';
    this.colors = (DUST_COLORS[toId] || ['#ffe8b0']).map((c) => new THREE.Color(c));
    this.streaks = new Streaks(this.group, this.D, this.Rt, this.info.color);
    this.makeRiver();
    this.makeComets();
    this.makeDecor();
    this.makeCrystals();
    this.makeDestination();
    this.loadAsteroids();
    // build the next planet while flying
    this.dest = null;
    this.destPromise = buildStar(app, toId, {}).then((p) => { this.dest = p; this.placeDest(p); return p; }).catch((e) => { console.error(e); });
    this.prevPos = app.dolly.position.clone();
    this.vel = new THREE.Vector3();
    app.lantern.setLit(true);
  }
  aimSky() { this.dip = 0; this.app.sky.aimGalaxy(this.D, { wind: [0.24, -0.2, 0.62], lake: [0.3, 0.35, -0.5], clock: [0.2, -0.42, 0.95], smoke: [0.34, 0.3, -1.05], home: [0.3, 0, 0.16] }[this.toId]); }
  path(s, out = new THREE.Vector3()) { return out.copy(this.start).addScaledVector(this.D, s); }
  get end() { return this.path(this.L); }
  placeDest(p) {
    const e = this.end;
    p.group.position.set(e.x, e.y - p.R - p.height(p.dir(0, 0)), e.z);
    p.orient(Math.atan2(-this.D.x, -this.D.z));
    p.group.updateMatrixWorld(true);
    // grass, people, small lights, reflections: only drawn once you are near enough to see them
    this.small = [];
    const people = new Set(p.actors.map((a) => a.root)), _s = new THREE.Vector3();
    p.group.traverse((o) => { if (o.visible && (o.isInstancedMesh || o.userData.twin || people.has(o) || (o.isSprite && o.getWorldScale(_s).x < 3.5))) { o.visible = false; this.small.push(o); } });
    this.app.scene.add(p.group);
    if (this.impostor) { this.group.remove(this.impostor); this.impostor.geometry.dispose(); this.impostor.material.dispose(); this.impostor = null; }
  }
  // where you are going: a small planet, and a light around it that you can see from the very start
  makeDestination() {
    const R = this.info.R, e = this.end, c = new THREE.Color(this.info.color);
    const m = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), new THREE.MeshLambertMaterial({ color: c.clone().multiplyScalar(0.6), fog: false }));
    m.position.set(e.x, e.y - R, e.z);
    this.impostor = m;
    this.halo = glowSprite(c, R * 7, 0.8); this.halo.position.copy(m.position);
    this.star = glowSprite(new THREE.Color('#fff6e0'), R * 2.6, 1); this.star.position.copy(m.position);
    this.group.add(m, this.halo, this.star);
  }
  // ---------- the river of stars, and the grains on it that you can catch ----------
  makeRiver() {
    const from = 34, to = this.L - 46;
    this.river = new River(this.group, { start: this.start, D: this.D, Rt: this.Rt, height: 11, from, to, colors: this.colors, braid: this.toId === 'home' ? [this.L * 0.3, this.L * 0.45] : null });
    const list = [];
    let i = 0;
    for (let s = from + 14; s < to - 24; s += 1.75, i++) {
      this.river.at(s, _b);
      if (this.toId === 'home') this.river.braidAt(i % 4, s, _b);
      list.push([s, _b.x + Math.sin(s * 0.31) * 0.35, _b.y + Math.sin(s * 0.23) * 0.3]);
    }
    this.dust = this.points(list, 0.42);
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
      uniforms: { uTex: { value: glowTexture() }, uSize: { value: size }, uH: VIEW.uH, uT: { value: 0 }, uIn: { value: 1 } },
      vertexShader: `attribute vec3 color; attribute float alive; uniform float uSize, uT; varying vec3 vC; varying float vA, vR; uniform float uIn; ${POINT_PX}
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(0.8, length(mv.xyz));
        float tw = 0.85 + 0.15 * sin(uT * 4.0 + position.x * 3.0 + position.z); vR = uT * 0.7 + position.x + position.z;
        vA = uIn * alive * smoothstep(230.0, 60.0, d); gl_PointSize = vA > 0.0 ? clamp(pointPx(uSize, d) * tw, 2.5, 150.0) : 0.0; }`,
      // a small bright grain with four soft rays, slowly turning
      fragmentShader: `uniform sampler2D uTex; varying vec3 vC; varying float vA, vR;
        void main(){ float a = texture2D(uTex, gl_PointCoord).a; vec2 p = gl_PointCoord * 2.0 - 1.0; float c = cos(vR), s = sin(vR); p = abs(mat2(c, -s, s, c) * p);
          float ray = max(0.0, 1.0 - (p.x * 14.0 + p.y)) + max(0.0, 1.0 - (p.y * 14.0 + p.x)); float core = smoothstep(0.30, 0.10, length(p));
          gl_FragColor = vec4(mix(vC, vec3(1.0), core * 0.75 + ray * 0.3) * 1.35, (a * a * 0.55 + ray * 0.7 + core) * vA); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    this.group.add(p);
    return { points: p, n, pos, alive: g.attributes.alive, list };
  }
  // ---------- crystals beside the way (never closer than an arm: they slide aside) ----------
  makeCrystals() {
    const list = [], base = new THREE.Color(this.info.color), c2 = new THREE.Color('#b79cff');
    for (let s = 46; s < this.L - 90; s += 3.4 + Math.random() * 6) {
      const side = Math.random() < 0.5 ? -1 : 1, x = side * (3.6 + Math.pow(Math.random(), 1.6) * 12), y = (Math.random() - 0.5) * 13;
      this.river.at(s, _b);
      list.push({ s, x: _b.x + x, y: _b.y + y, p: this.path(s, new THREE.Vector3()).addScaledVector(this.Rt, _b.x + x).addScaledVector(UP, 11 + _b.y + y), size: 0.16 + Math.pow(Math.random(), 3) * 0.95, color: base.clone().lerp(c2, Math.random() * 0.8) });
    }
    this.crystals = new Crystals(this.group, list);
    this.crystals.u.uD.value.copy(this.D);
    this.passing = list; this.nextPass = 0;
  }
  // ---------- comets ----------
  makeComets() {
    this.comets = [];
    this.tail = new CometTail(); // one tail, used by both comets in turn
    this.tail.points.visible = false;
    const head = glowSprite(0xcfeeff, 7, 0.9), core = glowSprite(0xffffff, 2.4, 1);
    this.tail.points.add(head, core);
    this.group.add(this.tail.points);
    const side = Math.random() < 0.5 ? -1 : 1;
    for (const [i, s0] of [[0, 190], [1, 560]]) this.comets.push({ s0, age: -1, side: i === 0 ? side : -side, x: 0, y: 0, rode: false, dust: null, base: null });
  }
  // ---------- what you meet on the way to each place ----------
  makeDecor() {
    this.decor = [];
    const id = this.toId;
    const s0 = 300;
    if (id === 'wind') {
      // seven birds of light come alongside: for a while you are the eighth of the flock
      const P = [], W = [], quad = (a, b, c, d) => { for (const v of [a, b, c, c, b, d]) { P.push(v[0], v[1], v[2]); W.push(v[3]); } };
      quad([-0.07, 0, 0.1, 0], [0.07, 0, 0.1, 0], [0, 0, -0.62, 0], [0, 0, -0.62, 0]);
      quad([-0.07, 0, 0.1, 0], [0.07, 0, 0.1, 0], [-0.13, 0, 0.62, 0], [0.13, 0, 0.62, 0]);
      for (const k of [-1, 1]) { quad([k * 0.05, 0, -0.26, 0.05], [k * 0.05, 0, 0.16, 0.05], [k * 0.62, 0, -0.34, 0.5], [k * 0.58, 0, 0.06, 0.5]); quad([k * 0.62, 0, -0.34, 0.5], [k * 0.58, 0, 0.06, 0.5], [k * 1.35, 0, 0.12, 1], [k * 1.35, 0, 0.12, 1]); }
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('wing', new THREE.Float32BufferAttribute(W, 1));
      const at = [];
      for (let i = 0; i < 7; i++) { const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1); at.push(k * 1.75, Math.abs(k) * 0.12, Math.abs(k) * 1.7, i); }
      g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
      g.instanceCount = 7;
      const u = { uT: { value: 0 }, uA: { value: 0 } };
      const flock = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        vertexShader: 'attribute float wing; attribute vec4 at; uniform float uT; varying float vW; void main(){ vW = wing; vec3 p = position; float f = uT * (3.6 + 0.3 * sin(at.w * 7.0)) + at.w * 0.9; float glide = 0.45 + 0.55 * smoothstep(-0.3, 0.5, sin(uT * 0.5 + at.w)); p.y += sin(f - wing * 1.1) * 0.62 * pow(wing, 1.25) * glide + 0.12 * wing; p.x *= 1.0 - 0.12 * wing * abs(sin(f)); p += at.xyz + vec3(sin(uT * 0.6 + at.w * 2.0) * 0.25, sin(f + 1.6) * 0.06 + sin(uT * 0.8 + at.w) * 0.2, 0.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
        fragmentShader: 'uniform float uA; varying float vW; void main(){ gl_FragColor = vec4(mix(vec3(1.0, 0.98, 0.94), vec3(0.45, 0.75, 1.0), smoothstep(0.1, 1.0, vW)), uA * mix(0.7, 0.28, vW)); }',
      }));
      flock.frustumCulled = false; flock.visible = false;
      this.group.add(flock);
      this.decor.push({ kind: 'birds', flock, u, x: 7, y: 3 });
    } else if (id === 'lake') {
      for (let i = 0; i < 9; i++) {
        const l = new THREE.Group();
        const box = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.85, fog: false }));
        l.add(box, glowSprite(0xffc070, 1.9, 0.8));
        const s = s0 + i * 20;
        this.river.at(s, _b);
        this.path(s, l.position).addScaledVector(this.Rt, _b.x + (i % 2 ? 1.5 : -1.5)).addScaledVector(UP, _b.y + Math.cos(i * 1.7) * 0.8 + 11);
        this.group.add(l);
        this.decor.push({ kind: 'lantern', obj: l, i, hit: false, spin: 0, drift: new THREE.Vector3() });
      }
    } else if (id === 'clock') {
      // rings like clock faces, one after the other
      const parts = [new THREE.TorusGeometry(2.5, 0.06, 6, 56), new THREE.TorusGeometry(2.95, 0.025, 5, 56)];
      for (let k = 0; k < 12; k++) { const t = new THREE.BoxGeometry(k % 3 ? 0.05 : 0.09, k % 3 ? 0.22 : 0.36, 0.05); t.translate(0, 2.72, 0); t.rotateZ((k / 12) * Math.PI * 2); parts.push(t); }
      const face = mergeGeometries(parts.map((q) => { q.deleteAttribute('uv'); return q; }));
      for (let i = 0; i < 5; i++) {
        const r = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ color: 0xffc05a, transparent: true, opacity: 0.9, fog: false }));
        const s = s0 + 10 + i * 36;
        this.river.at(s, _b);
        const x = _b.x, y = _b.y;
        this.path(s, r.position).addScaledVector(this.Rt, x).addScaledVector(UP, y + 11);
        r.lookAt(_v.copy(r.position).add(this.D));
        const halo = glowSprite(0xffb040, 9, 0.18);
        r.add(halo);
        this.group.add(r);
        this.decor.push({ kind: 'ring', obj: r, halo, i, s, x, y, passed: false, t: 0 });
      }
      this.ringsPassed = 0;
    } else if (id === 'smoke') {
      for (let i = 0; i < 3; i++) {
        const c = new THREE.Group();
        for (let k = 0; k < 12; k++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: k % 4 === 0 ? 0x6a3420 : 0x2a221c, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
          sp.scale.setScalar(11 + Math.random() * 10);
          sp.position.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 13, (Math.random() - 0.5) * 30);
          c.add(sp);
        }
        const s = s0 + 20 + i * 60;
        this.path(s, c.position).addScaledVector(UP, 11);
        this.group.add(c);
        this.decor.push({ kind: 'soot', obj: c, s });
      }
    }
  }
  async loadAsteroids() {
    const names = ['asteroid_s', 'asteroid_m', 'asteroid_l', 'crystal_cluster'];
    await ready(names);
    const mat = starMaterial();
    const b = new MergeBuilder(mat);
    let s = 11;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      const along = 120 + rnd() * (this.L - 240);
      const side = rnd() < 0.5 ? -1 : 1;
      const p = this.path(along, new THREE.Vector3()).addScaledVector(this.Rt, side * (21 + rnd() * rnd() * 44)).addScaledVector(UP, 11 + (rnd() - 0.5) * 44);
      const name = names[Math.floor(rnd() * 4)];
      const sc = (0.8 + rnd() * 1.5) * (name === 'crystal_cluster' ? 9 : 1); // drifting crystals among the rocks
      const m = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), new THREE.Vector3().setScalar(sc));
      b.add(name, m, { grade: { hue: 0.72, pull: 0.3, sat: 0.9, light: 0.9 }, extraGlow: (c) => (c.b > 0.5 && c.b > c.r * 1.3 ? new THREE.Color(0.2, 0.4, 0.6) : null) });
    }
    if (this.done) return;
    this.rocks = b.build();
    this.rocks.visible = false;
    this.group.add(this.rocks);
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
      if (this.dip) { if (this.t > 1) { this.aimSky(); this.dipT = this.t; } else env.nebula *= 1 - this.t; }
      if (this.dipT) env.nebula *= smooth((this.t - this.dipT) / 2);
      if (this.sootFog) env.fogDensity = this.sootFog * 0.06, env.fog.setRGB(0.08, 0.06, 0.05);
    }
  }

  // ---------- per frame ----------
  update(dt, ctx) {
    const app = this.app, air = this.air;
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
    const left = this.L - this.s;
    if (this.phase === 'cruise') {
      if (left < 170) this.boostT = 0; // arrive at an easy speed
      if (this.boostT > 0) this.boostT -= dt;
      this.boost += clamp((this.boostT > 0 ? 1 : 0) - this.boost, -dt / 2, dt / 1.2);
      this.gust = Math.max(0, this.gust - dt * 0.42) * (left < 130 ? Math.max(0, 1 - dt * 3) : 1);
      const want = this.cruise + 10 * smooth(this.boost) + 6 * Math.min(1, this.gust * 1.35);
      this.speed += clamp(want - this.speed, -6 * dt, 9 * dt);
      // begin landing where a cosine ease from this speed ends exactly on the planet
      if (left <= (this.speed * LAND) / 2) { this.phase = 'land'; this.landT = 0; this.landS = this.s; this.landV = (left * 2) / LAND; this.landAlt = this.alt; this.landOff = this.off.clone(); }
    }
    if (this.phase === 'land') {
      if (!this.dest) { // not built yet: hold position gently until it is
        this.speed = Math.max(0, this.speed - dt * 6);
        this.s += this.speed * dt * 0.2;
        this.landS = this.s; this.landV = ((this.L - this.s) * 2) / LAND;
      } else {
        this.landT = Math.min(LAND, this.landT + dt);
        const τ = this.landT / LAND;
        this.s = this.landS + this.landV * LAND * (τ / 2 + Math.sin(Math.PI * τ) / (2 * Math.PI));
        this.speed = this.landV * (1 + Math.cos(Math.PI * τ)) / 2;
        const k = smooth(τ);
        this.alt = this.landAlt * (1 - k);
        this.off.copy(this.landOff).multiplyScalar(1 - k);
        this.offVel.multiplyScalar(Math.max(0, 1 - dt * 3));
        if (τ >= 1) { this.finish(); return; }
      }
    } else {
      this.s += this.speed * dt;
      this.alt += this.vUp * dt;
    }
    // steering: slide in the tube (never turn)
    if (this.phase !== 'land' && t > 3) this.steerUpdate(dt, ctx);
    // where you are
    const P = this.path(this.s, _u).addScaledVector(this.Rt, this.off.x).addScaledVector(UP, this.off.y + this.alt);
    app.dolly.position.copy(P);
    if (app.settings.seated && app.xrActive) app.dolly.position.y += 0.4;
    this.vel.copy(P).sub(this.prevPos);
    for (const h of app.hands) h.pos.add(this.vel); // your hands came along (their speed stays that of your arms alone)
    this.vel.divideScalar(Math.max(dt, 1e-3));
    this.prevPos.copy(P);
    app.dolly.updateMatrixWorld(true);
    app.footRing.material.opacity = 0.32;
    app.bodyFollow(dt, app.camera.getWorldPosition(_v));
    // collecting: with your body, your hands and the whole length of your wings
    const body = app.camera.getWorldPosition(_body);
    const headY = body.y;
    body.y -= 0.45;
    this.collect(this.dust, body, ctx);
    for (const c of this.comets) if (c.dust) this.collect(c.dust, body, ctx);
    this.runT -= dt;
    if (this.runT < 0) this.run = 0;
    this.dust.points.material.uniforms.uT.value = t;
    // the air around you
    const k = this.speed / this.cruise, st = this.streaks.u;
    // everything out here comes up softly as the sky turns dark
    const come = smooth((t - 1.2) / 3.2);
    this.river.u.uA.value = this.dust.points.material.uniforms.uIn.value = come;
    this.crystals.u.uIn.value = smooth((t - 1.8) / 2.5);
    if (this.rocks) this.rocks.visible = t > 2.2;
    this.river.update(this.s, t);
    this.river.at(this.s, _b);
    const near = 1 - THREE.MathUtils.smoothstep(Math.hypot(this.off.x - _b.x, this.off.y - _b.y), 1.6, 4.2);
    st.uC.value.set(body.x, headY - 0.2, body.z);
    st.uGo.value.set(this.off.x, this.off.y + this.alt, this.s);
    if (this.vel.lengthSq() > 0.2) st.uVel.value.lerp(_v.copy(this.vel).normalize(), Math.min(1, dt * 6)).normalize();
    st.uLen.value = 0.12 + this.vel.length() * 0.05 * (1 + 0.5 * this.boost);
    st.uA.value = 0.75 * smooth(t / 1.2) * (this.phase === 'land' ? 1 - smooth(this.landT / 5) : 1) * (0.75 + 0.45 * this.boost + 0.3 * this.gust);
    this.crystals.u.uT.value = t; this.crystals.u.uHead.value.copy(body);
    while (this.nextPass < this.passing.length && this.passing[this.nextPass].s < this.s) {
      const c = this.passing[this.nextPass++], dx = c.x - this.off.x, d = Math.max(3, Math.hypot(dx, c.y - this.off.y));
      if (d < 9 && this.phase !== 'land') app.audio.pass(clamp(dx / 5, -1, 1), (0.05 + 0.1 * c.size) * (3 / d) * k);
    }
    this.updateComets(dt, ctx);
    this.updateDecor(dt, ctx, body);
    const far = smooth((this.L - this.s - 60) / 260);
    this.halo.material.opacity = 0.85 * far * come; this.star.material.opacity = far * far * come;
    air.speed = this.speed; air.river = near * smooth((this.s - 40) / 40) * (this.phase === 'land' ? 0 : 1); air.ride = this.boost; air.gust = this.gust;
    air.bank += (clamp(this.offVel.x / 6, -1, 1) - air.bank) * Math.min(1, dt * 5);
    // the meadow of the planet you left is too small to see after a few seconds: stop drawing it
    if (this.from && this.s > 40 && !this.hidMeadow) { this.hidMeadow = true; this.from.group.traverse((o) => { if (o.isInstancedMesh) o.visible = false; }); }
    if (this.small?.length && this.L - this.s < 190) { for (const o of this.small) o.visible = true; this.small.length = 0; }
    // let go of the planet you left once it is far behind
    if (this.from && this.dest && this.s > 300) { this.from.dispose(); this.from = null; }
    // the name of where you're going
    if (!this.named && this.L - this.s < 190) { this.named = true; app.pou(`${this.info.name}が 見えて きた。`); }
    this.vigBoost = Math.min(1, Math.hypot(this.offVel.x, this.offVel.y) / 6 + (this.phase === 'accel' || (this.boost > 0 && this.boost < 1) ? 0.6 : 0) + this.gust * 0.4);
    if (this.toId && this.dest) this.dest.baseUpdate(dt * 0.5, { headWorld: body, hands: [], dt });
    this.teach(ctx);
  }
  // the first flight: a word about the wings, gone as soon as you have used them
  teach(ctx) {
    const app = this.app, t = this.t;
    if (this.phase !== 'cruise' || app.save.flew > 1) return;
    if (this.steered < 1.6 && t < 17) {
      if (ctx.vr) app.settings.flyMode === 'arms' ? app.guide('腕を かたむけた ほうへ すべる', 'tilt') : app.guide('左の スティックで すべる', 'stick');
      else app.hint(app.input.isTouch ? 'スティックで すべる' : 'マウスか W A S D で すべる');
    } else if (!this.flaps && (this.flapHint = (this.flapHint || 0) + ctx.dt) < 11 && !(this.boostT > 0)) {
      if (ctx.vr) app.guide('羽ばたくと、ぐんと 進む', 'flap');
      else app.hint(app.input.isTouch ? '「跳ぶ」で 羽ばたく' : 'Space で 羽ばたく');
    }
  }
  steerUpdate(dt, ctx) {
    const app = this.app;
    let tx = 0, ty = 0, flap = 0;
    if (ctx.vr) {
      const L = app.handBy('left'), R = app.handBy('right');
      if (app.settings.flyMode === 'arms' && ctx.hands.length >= 2) {
        const dz = (v, d) => (Math.abs(v) < d ? 0 : v - Math.sign(v) * d);
        const tilt = dz(R.pos.y - L.pos.y, 0.05) / 0.3; // right hand up → slide left
        const lift = dz((L.pos.y + R.pos.y) / 2 - (ctx.headWorld.y - 0.22), 0.05) / 0.25;
        // hands resting at your sides: just glide straight on
        const rest = L.pos.y < ctx.headWorld.y - 0.55 && R.pos.y < ctx.headWorld.y - 0.55;
        tx = rest ? 0 : -tilt; ty = rest ? 0 : lift;
      }
      if (Math.abs(tx) < 0.02 && Math.abs(ty) < 0.02 || app.settings.flyMode !== 'arms') { tx = tx || ctx.vrIn?.mx || 0; ty = ty || -(ctx.vrIn?.mz || 0); }
      // both arms swept down together: a wing beat
      const down = -(L.vel.y + R.vel.y) / 2;
      if (down < 0.3) this.wingUp = true; // one beat per stroke
      if (this.wingUp && ctx.hands.length >= 2 && L.vel.y < -0.8 && R.vel.y < -0.8 && down > 1.15) { flap = clamp((down - 0.6) / 1.6, 0.35, 1); this.wingUp = false; }
    } else {
      const inp = ctx.input;
      this.steer.x = (this.steer.x + (inp.mouseDx || 0) * 0.01) * Math.exp(-dt * 1.5);
      this.steer.y = (this.steer.y - (inp.mouseDy || 0) * 0.01) * Math.exp(-dt * 1.5);
      this.steer.clampScalar(-1, 1);
      tx = clamp(this.steer.x + inp.mx, -1, 1);
      ty = clamp(this.steer.y - inp.mz, -1, 1);
      if (inp.jump) flap = 0.7;
    }
    tx = clamp(tx, -1, 1); ty = clamp(ty, -1, 1);
    this.tilt.x += (tx - this.tilt.x) * Math.min(1, dt * 6); this.tilt.y += (ty - this.tilt.y) * Math.min(1, dt * 6);
    if (Math.hypot(tx, ty) > 0.25) this.steered += dt;
    this.flapT += dt;
    if (flap && this.flapT > 0.45 && this.phase === 'cruise') {
      this.flapT = 0; this.flaps++;
      this.gust = Math.min(1, this.gust + 0.8 * flap);
      this.offVel.y += 1.6 * flap;
      app.audio.wingbeat(flap);
      app.wingBurst(flap);
      for (const h of ctx.hands) ctx.rumble(h, 0.35 + 0.4 * flap, 90);
    }
    // 0.4 s to change, max 6 m/s; soft walls at 14 m
    const k = 1 - Math.exp((-dt / 0.4) * 2.5);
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
  // a grain is caught by your body, a hand, or anywhere along a wing
  collect(d, body, ctx) {
    const { pos, alive, list } = d, s = this.s, app = this.app, arr = alive.array;
    let changed = false;
    for (let i = 0; i < d.n; i++) {
      if (arr[i] === 0) continue;
      const ds = list[i][0] - s;
      if (ds < -3 || ds > 4) continue;
      _w.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      let got = _w.distanceTo(body) < 1.5, hand = null;
      for (let j = 0; j < 2 && !got; j++) {
        const h = ctx.vr ? app.handBy(j ? 'right' : 'left') : null;
        if (ctx.vr && !(h.connected || h.gp)) continue;
        const a = h ? h.pos : null, tip = app.wingTip(j, _v);
        if (a && _w.distanceTo(a) < 0.7) { got = true; hand = h; break; }
        // the closest point between the shoulder and the wing's tip
        const abx = tip.x - body.x, aby = tip.y - body.y, abz = tip.z - body.z, l2 = abx * abx + aby * aby + abz * abz || 1;
        const q = clamp(((_w.x - body.x) * abx + (_w.y - body.y) * aby + (_w.z - body.z) * abz) / l2, 0, 1);
        if (Math.hypot(_w.x - body.x - abx * q, _w.y - body.y - aby * q, _w.z - body.z - abz * q) < 0.7) { got = true; hand = h; }
      }
      if (got) {
        arr[i] = 0; changed = true;
        this.collected++;
        this.run++; this.runT = 1.6;
        app.audio.dust(this.run, this.toId);
        app.sparkAt(_w, this.colors[i % this.colors.length], this.run % 8 === 0 ? 12 : 5);
        if (this.run % 8 === 0) this.run = 0;
        if (hand) ctx.rumble(hand, 0.25, 25);
      }
    }
    if (changed) alive.needsUpdate = true;
  }
  updateComets(dt, ctx) {
    const app = this.app, tail = this.tail;
    let shown = null;
    for (const c of this.comets) {
      if (c.age < 0) { if (this.s < c.s0 || this.phase === 'land') continue; c.age = 0; }
      if (c.age > 10) continue;
      c.age += dt;
      if (!c.dust) {
        c.x = this.off.x + c.side * 8; c.y = this.off.y + 1.5;
        if (c === this.comets[0]) app.pou('彗星だ。尾に 入って ごらん。');
        app.audio.pass(c.side, 0.3);
        // grains to catch inside the tail, laid along where it will be
        const dl = [];
        for (let k = 0; k < 44; k++) dl.push([this.s + 20 + k * 4.2, c.x, c.y]);
        c.dust = this.points(dl, 0.36);
        c.base = dl.map((x) => x[0]);
      }
      const fade = Math.min(1, c.age / 1.6) * clamp((10 - c.age) / 1.8, 0, 1) * (this.phase === 'land' ? 0 : 1);
      shown = c;
      // the tail drifts toward you at 1 m/s
      const dx = this.off.x - c.x, dy = this.off.y + 0.2 - c.y, dl = Math.hypot(dx, dy);
      if (dl > 0.01) { const m = Math.min(dl, dt * 1.2); c.x += (dx / dl) * m; c.y += (dy / dl) * m; }
      // the head flies a little ahead of you and slowly draws away
      const p = tail.points;
      p.visible = fade > 0.01;
      this.path(this.s + 24 + c.age * 1.4, p.position).addScaledVector(this.Rt, c.x).addScaledVector(UP, c.y + this.alt + 1.1);
      p.lookAt(_v.copy(p.position).sub(this.D)); // its +z points back at you
      tail.u.uA.value = fade; tail.u.uT.value = this.t; tail.u.uRide.value = this.boost;
      p.children[0].material.opacity = 0.9 * fade; p.children[1].material.opacity = fade;
      p.children[0].scale.setScalar(7 + Math.sin(this.t * 9) * 0.5);
      // keep its grains inside the tail
      const pos = c.dust.pos;
      for (let i = 0; i < c.base.length; i++) {
        this.path(c.base[i], _w).addScaledVector(this.Rt, c.x + Math.sin(i * 0.7) * 0.9).addScaledVector(UP, c.y + this.alt + 1.1 + Math.cos(i * 0.7) * 0.7);
        pos[i * 3] = _w.x; pos[i * 3 + 1] = _w.y; pos[i * 3 + 2] = _w.z;
      }
      c.dust.points.geometry.attributes.position.needsUpdate = true;
      c.dust.points.material.uniforms.uT.value = this.t;
      // inside the tail?
      const inTail = dl < 2.4 && fade > 0.5;
      if (inTail && !c.rode && this.L - this.s > 200) {
        c.rode = true; this.boostT = 5;
        app.audio.whoosh(0.35);
        app.audio.chord();
      }
      if (inTail && this.boostT > 0) { c.buzz = (c.buzz || 0) - dt; if (c.buzz < 0) { c.buzz = 0.09; for (const h of ctx.hands) ctx.rumble(h, 0.08 + 0.1 * Math.random(), 45); } }
    }
    if (!shown) tail.points.visible = false;
    for (const c of this.comets) if (c.dust && c.age > 10) c.dust.points.visible = false;
  }
  updateDecor(dt, ctx, body) {
    const app = this.app;
    this.sootFog = 0;
    for (const d of this.decor) {
      if (d.kind === 'birds') {
        // they join from the side, keep you company, and turn away again
        const k = smooth((this.s - 290) / 60) * (1 - smooth((this.s - 500) / 70));
        d.flock.visible = k > 0.01;
        if (d.flock.visible) {
          const f = Math.min(1, dt * 1.6);
          d.x += (this.off.x + 3.4 + (1 - k) * 12 - d.x) * f; d.y += (this.off.y + 1.15 + (1 - k) * 5 - d.y) * f;
          this.path(this.s + 8.5 + (1 - k) * 8, d.flock.position).addScaledVector(this.Rt, d.x).addScaledVector(UP, d.y + this.alt + 1.2);
          d.flock.lookAt(_v.copy(d.flock.position).sub(this.D));
          d.flock.rotateZ(clamp(this.offVel.x / 6, -1, 1) * 0.35);
          d.u.uT.value = this.t; d.u.uA.value = k;
          if (Math.random() < dt * 0.7) app.audio.flute(880 * Math.pow(2, [0, 2, 4, 7][Math.floor(Math.random() * 4)] / 12), { dur: 0.4, vol: 0.05 });
        }
      } else if (d.kind === 'lantern') {
        if (!d.hit) {
          const near = d.obj.position.distanceTo(body) < 1.9 || ctx.hands.some((h) => h.pos.distanceTo(d.obj.position) < 0.9);
          if (near) {
            d.hit = true;
            app.audio.glass(587 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19][d.i] / 12), { vol: 0.12 });
            app.sparkAt(d.obj.position, d.obj.children[1].material.color, 12);
            d.drift.copy(d.obj.position).sub(body).setLength(2.4).addScaledVector(this.D, 9);
          }
        } else { d.obj.position.addScaledVector(d.drift, dt); d.obj.rotation.y += dt * 2; }
      } else if (d.kind === 'ring') {
        if (!d.passed) d.obj.rotateZ(dt * 0.12);
        if (!d.passed && this.s > d.s) {
          d.passed = true;
          if (Math.hypot(this.off.x - d.x, this.off.y - d.y) < 2.7) {
            this.ringsPassed++;
            app.audio.celesta(523 * Math.pow(2, [0, 4, 7, 12, 16][this.ringsPassed - 1] / 12), { vol: 0.16 });
            this.gust = Math.min(1, this.gust + 0.25);
            d.obj.material.color.set(0xffffff);
            for (const h of ctx.hands) ctx.rumble(h, 0.3, 50);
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
    for (const o of this.small || []) o.visible = true;
    // rebase: you at the origin, the planet centre straight below
    const dx = app.dolly.position.x, dz = app.dolly.position.z;
    const top = p.height(p.playerDir(dx - p.group.position.x, dz - p.group.position.z));
    p.group.position.set(p.group.position.x - dx, -p.R, p.group.position.z - dz);
    // the landing point should now be right under you
    p.group.position.x = 0; p.group.position.z = 0;
    app.dolly.position.set(0, top, 0);
    app.feetY = top;
    this.group.removeFromParent();
    app.save.flew = (app.save.flew || 0) + 1;
    this.group.traverse((o) => { o.geometry?.dispose?.(); if (o.material && !o.material.map) o.material.dispose?.(); });
    if (this.from) { this.from.dispose(); this.from = null; }
    app.addDust(this.collected);
    if (this.collected > 0) app.pou(`星くず ${this.collected}こ、ランタンに しまったよ。`);
    app.audio.chord();
    for (const h of app.hands) app.rumble(h, 0.3, 80);
    app.landed(p);
  }
  status() { return { t: this.t, s: this.s, L: this.L, speed: this.speed, phase: this.phase, collected: this.collected, off: [this.off.x, this.off.y], boost: this.boost, flaps: this.flaps, built: !!this.dest }; }
}
