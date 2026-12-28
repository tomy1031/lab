// js/main.js — ほしわたり — STAR WANDERER. The app: renderer, the rig you stand in, VR controllers / PC / phone
// input, walking on a planet (the planet turns under you), 星のしるべ and taking off, the flight, ぽう's words,
// the menu, saving. Each planet lives in js/stars/*.js, the flight in js/flight.js.
//
// Test entry points (DESIGN 付録 C): ?star=clock  &clear=1  ?fly=wind  ?play  ?ending
// window.__app exposes the state (planet, lights, dust, puzzle progress via planet.status()).
import * as THREE from 'three';
import { Audio } from './audio.js';
import { Sky, SPACE, envState, lerpEnv, copyEnv, bakeGalaxy } from './env.js';
import { loadIndex } from './models.js';
import { Lantern, glowSprite, ringSprite, VIEW, TAU } from './fx.js';
import { Wings, Sparks } from './flightfx.js';
import { Hand } from './hand.js';
import { Board, GuideBoard, signLabel } from './ui.js';
import { Input } from './input.js';
import * as Save from './save.js';
import { Flight } from './flight.js';
import { buildStar, STAR_INFO } from './stars/index.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _col = new THREE.Color();
const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

class App {
  constructor() {
    this.save = Save.load();
    this.settings = this.save.settings;
    this.audio = new Audio();
    this.audio.volume = this.settings.volume;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(innerWidth, innerHeight);
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType('local-floor');
    r.xr.setFoveation?.(1);
    $('stage').appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 3000);
    this.camera.position.set(0, 1.6, 0);
    this.dolly = new THREE.Group();
    this.dolly.add(this.camera);
    this.scene.add(this.dolly);
    this.sky = new Sky(this.scene);
    this.sky.u.uGalaxy.value = bakeGalaxy(r);
    this.env = envState();
    copyEnv(this.env, SPACE);
    this.input = new Input(r.domElement);
    this.feetY = 0; this.vy = 0; this.grounded = true;
    this.state = 'boot';
    this.t = 0;
    this.clock = new THREE.Clock();
    this.captions = [];
    this.cardT = 0;
    this.flight = null;
    this.planet = null;
    this.xrActive = false;
    this.paused = false;
    this.dustRun = 0;
    this.bodyYaw = 0;
    this.makeRigThings();
    this.makeHands();
    this.makeWings();
    this.makeBoards();
    this.bindUI();
    addEventListener('resize', () => this.resize());
    r.setAnimationLoop(() => this.frame());
  }

  // ---------- the rig: lantern, foot ring, vignette ----------
  makeRigThings() {
    this.body = new THREE.Group(); // follows your position, turns only with snap turns (not with the head)
    this.dolly.add(this.body);
    this.lantern = new Lantern();
    this.lanternVR = new THREE.Vector3(-0.32, 1.12, -0.5);
    this.lanternPC = new THREE.Vector3(-0.34, 1.3, -0.62);
    this.lanternHome = this.lanternPC.clone();
    this.lantern.group.position.copy(this.lanternHome);
    this.body.add(this.lantern.group);
    this.lantern.setLit(this.save.home > 0);
    this.refreshLanternLights();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.4, 40), new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.0, depthWrite: false, fog: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.footRing = ring;
    this.body.add(ring);
    // comfort vignette: a ring stuck to the eyes
    const vg = new THREE.PlaneGeometry(2, 2);
    this.vignette = new THREE.Mesh(vg, new THREE.ShaderMaterial({
      uniforms: { uS: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uS; varying vec2 vUv; void main(){ float r = length(vUv) * 3.0; float a = smoothstep(1.0 - uS * 0.75, 1.25 - uS * 0.55, r); gl_FragColor = vec4(0.02, 0.01, 0.05, a); }',
      transparent: true, depthTest: false, depthWrite: false, fog: false,
    }));
    this.vignette.position.z = -0.12;
    this.vignette.scale.setScalar(0.48); // wide enough that its edge is never inside the view
    this.vignette.renderOrder = 100;
    this.vignette.frustumCulled = false;
    this.camera.add(this.vignette);
    this.vignetteS = 0;
  }
  refreshLanternLights() {
    const cols = [];
    for (const k of Save.STAR_IDS) if (this.save.lights[k]) cols.push(STAR_INFO[k].color);
    this.lantern.setLights(cols);
    this.wings?.setColors(cols);
  }

  // ---------- VR controllers ----------
  makeHands() {
    this.hands = [];
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
    for (let i = 0; i < 2; i++) {
      const ray = this.renderer.xr.getController(i);
      const grip = this.renderer.xr.getControllerGrip(i);
      this.dolly.add(ray, grip);
      const hand = new Hand(i === 0 ? 'left' : 'right');
      grip.add(hand.group);
      const laser = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.7, fog: false }));
      laser.scale.z = 3;
      laser.visible = false;
      ray.add(laser);
      const dot = glowSprite(0xffe2b0, 0.05);
      dot.visible = false;
      this.scene.add(dot);
      const h = { i, ray, grip, laser, dot, hand, side: i === 0 ? 'left' : 'right', gp: null, pos: new THREE.Vector3(), prev: new THREE.Vector3(), vel: new THREE.Vector3(), speed: 0,
        btn: { trigger: 0, squeeze: 0, a: 0, b: 0, stick: 0 }, prevBtn: {}, axes: [0, 0], connected: false, held: null };
      ray.addEventListener('connected', (e) => { h.connected = true; h.side = e.data.handedness || h.side; h.gp = e.data.gamepad; hand.setSide(h.side); });
      ray.addEventListener('disconnected', () => { h.connected = false; h.gp = null; });
      this.hands.push(h);
    }
  }
  readHands(dt) {
    for (const h of this.hands) {
      h.prev.copy(h.pos);
      h.grip.getWorldPosition(h.pos);
      // the speed of your arm itself (the flight moves h.pos along with the rig)
      _v.copy(h.pos).sub(h.prev).divideScalar(Math.max(dt, 1e-3));
      h.vel.lerp(_v, 0.5);
      h.speed = h.vel.length();
      Object.assign(h.prevBtn, h.btn);
      const gp = h.gp;
      if (gp) {
        const b = gp.buttons;
        h.btn.trigger = b[0]?.value || 0; h.btn.squeeze = b[1]?.value || 0; h.btn.stick = b[3]?.pressed ? 1 : 0;
        h.btn.a = b[4]?.pressed ? 1 : 0; h.btn.b = b[5]?.pressed ? 1 : 0;
        h.axes = [gp.axes[2] || 0, gp.axes[3] || 0];
      }
      h.grab = h.btn.squeeze > 0.55 || h.btn.trigger > 0.55;
      h.grabDown = h.grab && !(h.prevBtn.squeeze > 0.55 || h.prevBtn.trigger > 0.55);
      h.grabUp = !h.grab && (h.prevBtn.squeeze > 0.55 || h.prevBtn.trigger > 0.55);
      h.trig = h.btn.trigger > 0.55; h.trigDown = h.trig && !(h.prevBtn.trigger > 0.55); h.trigUp = !h.trig && h.prevBtn.trigger > 0.55;
      h.hand.update(dt, Math.max(this.flight ? 0.12 : 0.3, h.btn.squeeze, h.btn.trigger * 0.75));
      h.ray.updateMatrixWorld();
      h.rayOrigin = new THREE.Vector3().setFromMatrixPosition(h.ray.matrixWorld);
      h.rayDir = new THREE.Vector3(0, 0, -1).transformDirection(h.ray.matrixWorld);
    }
  }
  // ---------- the wings of light (they open as you spread your arms to take off, and carry you between stars) ----------
  makeWings() {
    this.wings = new Wings(this.dolly);
    this.sparks = new Sparks(this.dolly);
    this.wingIn = { hands: [new THREE.Vector3(), new THREE.Vector3()], vels: [new THREE.Vector3(), new THREE.Vector3()], head: new THREE.Vector3(), back: new THREE.Vector3(0, 0, 1), side: new THREE.Vector3(1, 0, 0), want: 0, speed: 0, glow: 0, droop: 1 };
    this.beat = 0; this.shedT = 0;
    this.refreshLanternLights();
  }
  wingFrame(dt) {
    const w = this.wingIn, f = this.flight, inv = _q2.copy(this.dolly.quaternion).invert(); // (_q is headForward's)
    const landing = f?.phase === 'land' ? Math.max(0, 1 - f.landT / 5) : 1;
    const opening = this.signGroup.visible && this.chosen ? Math.min(1, (this.spreadT || 0) * 1.1) : 0;
    this.beat = Math.max(0, this.beat - dt * 2.2);
    this.dolly.worldToLocal(this.camera.getWorldPosition(w.head));
    if (f) w.back.copy(f.D).multiplyScalar(-1); else w.back.copy(this.headForward()).multiplyScalar(-1);
    w.back.applyQuaternion(inv);
    w.side.set(w.back.z, 0, -w.back.x);
    w.speed = f ? Math.min(1.5, f.speed / f.cruise) : 0;
    w.glow = f ? Math.min(1, 0.25 * f.air.river + 0.7 * f.boost + 0.8 * f.gust) : opening * 0.6;
    if (this.xrActive) {
      let wide = 0;
      for (let i = 0; i < 2; i++) { const h = this.handBy(i ? 'right' : 'left'); this.dolly.worldToLocal(w.hands[i].copy(h.pos)); w.vels[i].copy(h.vel).applyQuaternion(inv); }
      wide = THREE.MathUtils.smoothstep(Math.hypot(w.hands[0].x - w.hands[1].x, w.hands[0].z - w.hands[1].z), 0.45, 1.15);
      w.want = f ? (0.45 + 0.55 * wide) * landing : opening; w.droop = 1;
    } else {
      // no real arms: they show at both edges of the picture, tilt as you steer and beat when you flap
      const tx = f ? f.tilt.x : 0, ty = f ? f.tilt.y : 0, b = Math.sin(this.beat * Math.PI) * 0.5, br = Math.sin(this.t * 1.1) * 0.02;
      const asp = Math.min(1.9, Math.max(1.2, this.camera.aspect));
      for (let i = 0; i < 2; i++) { const sg = i ? 1 : -1; w.hands[i].copy(w.head).addScaledVector(w.side, sg * 0.46 * asp).addScaledVector(w.back, -0.78); w.hands[i].y += -0.2 - sg * tx * 0.17 + ty * 0.12 - b * 0.6 + br; w.vels[i].set(0, -Math.cos(this.beat * Math.PI) * (this.beat > 0 ? 2.4 : 0), 0); }
      w.want = f ? landing : opening; w.droop = 1.9;
    }
    this.wings.update(dt, w);
    // light comes off the feathers and streams away behind you
    if (this.wings.open > 0.3 && w.speed > 0.2) {
      this.shedT -= dt * (0.6 + w.speed + w.glow * 2);
      if (this.shedT < 0) { this.shedT = 0.055; this.shed(Math.random() < 0.5 ? 0 : 1, 0.35); }
    }
    this.sparks.update(dt);
  }
  shed(i, k) {
    const w = this.wingIn, t = this.wings.tint, r = Math.floor(Math.random() * (t.length / 3)) * 3, u = Math.random();
    _v.copy(w.hands[i]).lerp(this.wings.tips[i], u);
    _col.setRGB(t[r], t[r + 1], t[r + 2]);
    this.sparks.emit(_v, w.back.x * (2 + 3 * w.speed) + (Math.random() - 0.5) * k, (Math.random() - 0.5) * k - 0.1, w.back.z * (2 + 3 * w.speed) + (Math.random() - 0.5) * k, _col, 0.03 + Math.random() * 0.05, 0.6 + Math.random() * 0.7);
  }
  wingBurst(k) { this.beat = 1; for (let i = 0; i < 22 * k; i++) this.shed(i % 2, 2.2); }
  wingTip(i, out) { return this.dolly.localToWorld(out.copy(this.wings.tips[i])); }
  sparkAt(world, color, n) { this.dolly.worldToLocal(_v.copy(world)); this.sparks.burst(_v, color, n, 1.1, 0.07, null); }
  rumble(h, v = 0.5, ms = 60) {
    const a = h?.gp?.hapticActuators?.[0] || h?.gp?.vibrationActuator;
    try { if (a?.pulse) a.pulse(v, ms); else if (a?.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: v, weakMagnitude: v }); } catch { /* no rumble */ }
  }
  handBy(side) { return this.hands.find((h) => h.side === side) || this.hands[side === 'left' ? 0 : 1]; }

  // ---------- boards (VR words) ----------
  makeBoards() {
    this.capBoard = new Board(1024, 300, 0.62);
    this.capBoard.mesh.visible = false;
    this.capBoard.mesh.material.depthTest = false; // never behind a post or a wall
    this.capBoard.mesh.renderOrder = 39;
    this.body.add(this.capBoard.mesh); // rides with you, also at 18 m/s
    this.guideBoard = new GuideBoard();
    this.dolly.add(this.guideBoard.mesh);
    this.tag = new Board(512, 132, 0.25); // the goal, on a slip of paper that hangs from the lantern
    this.tag.mesh.visible = false;
    this.tag.mesh.renderOrder = 29;
    this.body.add(this.tag.mesh);
    this.marker = ringSprite(0xffe2a0);
    this.marker.visible = false;
    this.scene.add(this.marker);
    this.guideIn = { text: '', icon: '', at: null, pos: new THREE.Vector3() };
    this.quiet = 0;
    this.cardBoard = new Board(1024, 360, 2.4);
    this.cardBoard.mesh.visible = false;
    this.scene.add(this.cardBoard.mesh);
    this.menuBoard = new Board(1024, 900, 1.2);
    this.menuBoard.mesh.visible = false;
    this.scene.add(this.menuBoard.mesh);
    this.signs = [];
    this.signGroup = new THREE.Group();
    this.signGroup.visible = false;
    this.scene.add(this.signGroup);
  }

  // ---------- HTML ----------
  bindUI() {
    const s = this.settings;
    $('set-vignette').value = String(s.vignette);
    $('set-snap').value = String(s.snap);
    $('set-fly').value = s.flyMode;
    $('set-seated').checked = !!s.seated;
    $('set-volume').value = String(s.volume);
    const store = () => { this.saveNow(); };
    $('set-vignette').onchange = (e) => { s.vignette = +e.target.value; store(); };
    $('set-snap').onchange = (e) => { s.snap = +e.target.value; store(); };
    $('set-fly').onchange = (e) => { s.flyMode = e.target.value; store(); };
    $('set-seated').onchange = (e) => { s.seated = e.target.checked; store(); };
    $('set-volume').oninput = (e) => { s.volume = +e.target.value; this.audio.setVolume(s.volume); store(); };
    $('btn-play').onclick = () => this.startPC();
    $('btn-vr').onclick = () => this.startVR();
    $('btn-reset').onclick = () => $('confirm').classList.remove('hidden');
    $('r-no').onclick = () => $('confirm').classList.add('hidden');
    $('r-yes').onclick = () => { Save.clear(); location.href = location.pathname; };
    $('btn-credits').onclick = () => this.showCredits();
    $('c-close').onclick = () => $('credits').classList.add('hidden');
    $('p-resume').onclick = () => this.setPaused(false);
    $('p-retry').onclick = () => { this.setPaused(false); this.retryStar(); };
    $('p-home').onclick = () => { this.setPaused(false); this.goHome(); };
    $('p-title').onclick = () => { this.setPaused(false); this.toTitle(); };
    $('t-menu').onclick = () => this.setPaused(true);
    if (navigator.xr) {
      navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
        $('btn-vr').disabled = !ok;
        if (ok) $('vr-note').textContent = 'ヘッドセットを かぶって、コントローラーを 両手に。';
      }).catch(() => {});
    }
    this.progressUI();
  }
  progressUI() {
    const el = $('progress');
    el.innerHTML = '';
    if (this.save.home === 0) { el.textContent = ''; return; }
    for (const k of Save.STAR_IDS) {
      const i = document.createElement('i');
      i.title = STAR_INFO[k].light;
      if (this.save.lights[k]) i.style.background = STAR_INFO[k].color;
      el.appendChild(i);
    }
    const t = document.createElement('span');
    t.textContent = this.save.home === 2 ? `旅を 終えました・星くず ${this.save.dust}` : `ともしび ${Save.lightCount(this.save)} / 4・星くず ${this.save.dust}`;
    el.appendChild(t);
  }
  async showCredits() {
    $('credits').classList.remove('hidden');
    try {
      const md = await (await fetch('models/CREDITS.md')).text();
      const rows = md.split('\n').filter((l) => l.startsWith('| `'));
      const items = rows.map((l) => l.split('|').map((x) => x.trim())[5]).filter(Boolean);
      $('credit-list').innerHTML = '<p>3D モデル: Polyfork（https://polyfork.dev）CC BY 4.0。星ごとに 色味を 調整して 表示しています。</p>' + items.map((x) => `<div>${x.replace(/</g, '&lt;')}</div>`).join('');
    } catch { $('credit-list').textContent = 'models/CREDITS.md を ご覧ください。'; }
  }
  saveNow() { Save.store(this.save); }
  toast(text, action) {
    const old = $('toast'); if (old) old.remove();
    const d = document.createElement('div');
    d.id = 'toast'; d.textContent = text;
    if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { action.run(); d.remove(); }; d.appendChild(b); }
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 8000);
  }
  resize() {
    if (this.xrActive) return;
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  // ---------- boot / start ----------
  async boot() {
    await loadIndex();
    const star = params.get('star') || (params.has('ending') ? 'home' : null);
    if (params.has('ending')) {
      this.save.home = 1;
      for (const k of Save.STAR_IDS) this.save.lights[k] = true;
      this.refreshLanternLights();
      this.lantern.setLit(true);
    }
    if (star && star !== 'home' && this.save.home === 0) { this.save.home = 1; this.lantern.setLit(true); }
    const at = star || (this.save.home ? this.save.at || 'home' : 'home');
    await this.loadPlanet(at, { clear: params.has('clear'), ending: params.has('ending') });
    $('loading').classList.add('hidden');
    this.state = 'title';
    if (params.has('fly')) { this.startPC(); this.takeOff(params.get('fly')); return; }
    if (params.has('play') || star) this.startPC();
    else $('title').classList.remove('hidden');
    this.offlineStatus();
  }
  async loadPlanet(id, opts = {}) {
    $('loading-text') && ($('loading-text').textContent = '星を よういして います…');
    if (this.planet) { this.planet.dispose(); this.planet = null; }
    const p = await buildStar(this, id, opts);
    this.scene.add(p.group);
    p.group.position.set(0, -p.R, 0);
    this.planet = p;
    this.feetY = p.height(p.playerDir()); this.vy = 0;
    this.dolly.position.set(0, this.feetY, 0);
    this.arrived(p, true);
    return p;
  }
  startPC() {
    this.audio.start();
    $('title').classList.add('hidden');
    $('hud').classList.remove('hidden');
    document.body.classList.add('playing');
    this.input.enabled = true;
    if (this.input.isTouch) $('touch').classList.remove('hidden');
    this.state = this.flight ? 'fly' : 'planet';
    this.planet?.onStart?.();
  }
  async startVR() {
    this.audio.start();
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
      await this.renderer.xr.setSession(session);
      this.xrActive = true;
      this.input.enabled = false;
      $('title').classList.add('hidden');
      $('hud').classList.add('hidden');
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);
      try { if (session.updateTargetFrameRate && session.supportedFrameRates?.includes(72)) await session.updateTargetFrameRate(72); } catch { /* default */ }
      session.addEventListener('end', () => {
        this.xrActive = false;
        this.camera.position.set(0, 1.6, 0);
        this.resize();
        this.toTitle();
      });
      this.state = this.flight ? 'fly' : 'planet';
      this.planet?.onStart?.();
    } catch (e) {
      this.toast('VR を 始められませんでした: ' + e.message);
    }
  }
  toTitle() {
    this.input.unlock();
    this.state = 'title';
    this.input.enabled = false;
    $('hud').classList.add('hidden');
    $('touch').classList.add('hidden');
    document.body.classList.remove('playing');
    $('title').classList.remove('hidden');
    this.progressUI();
    if (this.xrActive) this.renderer.xr.getSession()?.end();
  }
  setPaused(on) {
    if (on === this.paused) return;
    this.paused = on;
    if (this.xrActive) { this.menuOpen(on); return; }
    $('pause').classList.toggle('hidden', !on);
    $('p-home').classList.toggle('hidden', !this.planet || this.planet.id === 'home' || !!this.flight);
    $('p-retry').classList.toggle('hidden', !this.planet || !!this.flight || this.planet.id === 'home');
    if (on) this.input.unlock();
  }
  async retryStar() {
    if (!this.planet || this.flight) return;
    await this.loadPlanet(this.planet.id, { retry: true });
  }
  goHome() { if (!this.flight && this.planet && this.planet.id !== 'home') this.takeOff('home'); }

  // ---------- ぽう's words and title cards ----------
  // lines: array of strings; shown one by one (4 s each, trigger / click to go on)
  pou(lines, onDone) {
    if (!Array.isArray(lines)) lines = [lines];
    this.captions = lines.slice();
    this.capT = 0;
    this.capDone = onDone || null;
    this.audio.pou();
  }
  get caption() { return this.captions[0] || ''; }
  hint(text) { this.hintText = text; }
  card(big, small = '', dur = 3.2) {
    this.cardText = [big, small]; this.cardT = dur;
    $('card').firstElementChild.textContent = big;
    $('card').lastElementChild.textContent = small;
    $('card').classList.add('on');
    this.cardBoard.title(big, small);
    this.placeInFront(this.cardBoard.mesh, 3.2, 0.25);
    this.cardBoard.mesh.visible = this.xrActive;
  }
  placeInFront(obj, dist, up = 0) {
    this.camera.getWorldPosition(_v);
    const f = this.headForward();
    obj.position.copy(_v).addScaledVector(f, dist);
    obj.position.y += up;
    obj.lookAt(_v.x, obj.position.y, _v.z);
  }
  headForward() {
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(_q));
    f.y = 0;
    if (f.lengthSq() < 1e-4) f.set(0, 0, -1);
    return f.normalize();
  }
  updateWords(dt, advance) {
    if (this.captions.length) {
      this.capT += dt;
      if (this.capT > 4.3 || (advance && this.capT > 0.25)) {
        this.captions.shift(); this.capT = 0;
        if (this.captions.length) this.audio.tick();
        else if (this.capDone) { const f = this.capDone; this.capDone = null; f(); }
      }
    }
    const text = this.caption;
    // PC
    const cap = $('caption');
    const html = text ? `<b>ぽう</b>　${text}` : '';
    if (cap.innerHTML !== html) cap.innerHTML = html;
    const h = this.hintText || '';
    if ($('hint').textContent !== h) $('hint').textContent = h;
    this.hintText = '';
    if (this.xrActive) {
      // ぽう's words: a board just above the lantern, turned toward you
      const m = this.capBoard.mesh, g = this.guideIn;
      this.capBoard.caption(text, g.text || this.goal || '');
      m.visible = !!text;
      if (text) {
        _v.copy(this.lanternBusy ? this.lantern.group.position : this.lanternHome); _v.x += 0.13; _v.y += 0.25; _v.z -= 0.24;
        m.position.lerp(_v, this.capBoard.placed ? Math.min(1, dt * 4) : 1);
        this.capBoard.placed = true;
        this.camera.getWorldPosition(_v2);
        m.lookAt(_v2);
      } else this.capBoard.placed = false;
    } else this.capBoard.mesh.visible = false;
    this.guideFrame(dt, !!text);
    if (this.cardT > 0) {
      this.cardT -= dt;
      if (this.cardT <= 0) { $('card').classList.remove('on'); this.cardBoard.mesh.visible = false; }
    }
  }

  // ---------- what to do now, close to where you look (VR); the thing itself wears a soft ring (everywhere) ----------
  // called every frame it applies: guide('グリップで つかむ', 'grip', worldPos)
  guide(text, icon = '', at = null) { const g = this.guideIn; g.text = text; g.icon = icon; this.mark(at); }
  mark(at) { const g = this.guideIn; if (at) { g.at = g.pos.copy(at); } }
  // the goal of the place: always readable at the lantern (VR) and in the corner (PC); x, z: where on the map
  setGoal(text, x = null, z = 0, lift = 1.2) { this.goal = text; this.goalAt = x === null ? null : (this.goalXZ ||= [0, 0, 0], this.goalXZ[0] = x, this.goalXZ[1] = z, this.goalXZ[2] = lift, this.goalXZ); }
  guideFrame(dt, talking) {
    const g = this.guideIn, vr = this.xrActive && !this.paused && this.state !== 'title', b = this.guideBoard;
    // nothing to say and nobody speaking for a while: the goal comes up by itself, with the way to go
    this.quiet = vr && !g.text && !talking && this.goal && !this.flight && this.cardT <= 0 ? this.quiet + dt : g.text || talking ? 0 : Math.min(this.quiet, 0);
    let text = g.text, icon = g.icon;
    if (!text && this.quiet > 9) { text = this.goal; icon = 'star'; if (this.goalAt && this.planet) { this.planet.mapToWorld(...this.goalAt, g.pos); g.at = g.pos; } if (this.quiet > 16) this.quiet = -10; }
    let turn = 0;
    if (g.at) {
      this.camera.getWorldPosition(_v2);
      const f = this.headForward(), dx = g.pos.x - _v2.x, dz = g.pos.z - _v2.z, d = Math.hypot(dx, dz);
      const off = Math.atan2(f.x * dz - f.z * dx, f.x * dx + f.z * dz);
      if (d > 0.7 && Math.abs(off) > 0.55) turn = Math.sign(off);
      this.markA = Math.min(1, (this.markA || 0) + dt * 3) * (d < 7 ? 1 : 0);
      this.marker.position.copy(g.pos);
      this.marker.scale.setScalar((g.ring || 0.34) * (1 + 0.1 * Math.sin(this.t * 4)) * Math.max(1, d / 2.4));
    } else this.markA = Math.max(0, (this.markA || 0) - dt * 4);
    this.marker.material.opacity = 0.75 * this.markA;
    this.marker.visible = this.markA > 0.01 && !this.paused && this.state !== 'title';
    b.update(dt, vr && !talking ? text : '', icon, turn);
    if (b.mesh.visible) {
      this.camera.getWorldPosition(_v); this.dolly.worldToLocal(_v);
      const h = _v2.set(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(_q)).applyQuaternion(_q2.copy(this.dolly.quaternion).invert());
      b.follow(dt, _v, Math.atan2(-h.x, -h.z), Math.asin(THREE.MathUtils.clamp(h.y, -1, 1)));
    }
    // the slip of paper on the lantern
    const tag = this.tag, on = vr && !!this.goal && !this.lanternBusy && this.lantern.group.parent === this.body && !this.flight;
    tag.mesh.visible = on;
    if (on) {
      tag.slip(this.goal);
      tag.mesh.position.copy(this.lanternHome); tag.mesh.position.y -= 0.165; tag.mesh.position.z += 0.05;
      this.camera.getWorldPosition(_v2);
      tag.mesh.lookAt(_v2);
    }
    g.text = g.icon = ''; g.at = null; g.ring = 0;
  }

  // ---------- arriving on a planet ----------
  arrived(p, instant = false) {
    this.sky.landGalaxy(p.group.quaternion);
    this.setGoal('');
    this.save.at = p.id;
    if (p.id !== 'home' || this.save.home > 0) this.saveNow();
    this.audio.setMode(p.id, {});
    if (!instant || this.state !== 'boot') this.card(p.name, p.sub);
    p.onArrive?.();
  }

  // ---------- the frame ----------
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta()) * (this.timeScale || 1); // timeScale: tests only
    this.t += dt;
    const xr = this.xrActive;
    VIEW.uH.value = (xr && this.renderer.xr.getCamera().cameras[0]?.viewport?.w) || this.renderer.domElement.height;
    if (xr) this.readHands(dt);
    const inp = this.input.read();
    const vrIn = xr ? this.readVRButtons() : null;
    if ((inp.menu || vrIn?.menu) && this.state !== 'title') this.setPaused(!this.paused);
    if (!xr) {
      this.camera.rotation.set(this.input.pitch, this.input.yaw, 0, 'YXZ');
      this.body.rotation.y = this.input.yaw;
    }
    if (this.state === 'title' || this.state === 'boot') {
      // behind the title: the planet turns slowly
      if (this.planet && !this.flight) { this.planet.roll(dt * 0.35, 0); this.planet.baseUpdate(dt, this.ctxFor(dt, inp, null, true)); this.planet.update(dt, this.ctxFor(dt, inp, null, true)); }
      this.input.yaw += dt * 0.02;
    } else if (this.paused) {
      if (xr) this.menuUpdate();
    } else if (this.flight) {
      this.flight.update(dt, this.ctxFor(dt, inp, vrIn));
    } else if (this.planet) {
      this.planetFrame(dt, inp, vrIn);
    }
    if (!this.lanternBusy) {
      const want = xr ? this.lanternVR : this.lanternPC;
      if (this.lantern.group.parent === this.body && !this.lanternHome.equals(want)) { this.lanternHome.copy(want); this.lantern.group.position.copy(want); }
    }
    if (!this.paused) this.wingFrame(dt);
    this.lantern.update(this.t);
    this.updateEnv(dt);
    this.updateVignette(dt);
    this.audio.update(dt, { air: this.flight?.air, wing: this.wings.open, lights: Save.lightCount(this.save), clear: !!this.planet?.clear, muffled: this.planet?.muffled || 0 });
    this.updateWords(dt, this.advanceEdge);
    this.renderer.render(this.scene, this.camera);
  }
  readVRButtons() {
    const L = this.handBy('left'), R = this.handBy('right');
    const edge = (h, k) => h.btn[k] && !h.prevBtn[k];
    const lx = L.axes[0], ly = L.axes[1], rx = R.axes[0];
    // snap turn on the right stick
    let snap = 0;
    if (Math.abs(rx) > 0.7 && !this.snapLatched) { snap = Math.sign(rx); this.snapLatched = true; }
    if (Math.abs(rx) < 0.3) this.snapLatched = false;
    return {
      mx: Math.abs(lx) > 0.15 ? lx : 0, mz: Math.abs(ly) > 0.15 ? ly : 0, snap,
      jump: edge(R, 'a'), jumpHeld: !!R.btn.a,
      menu: edge(L, 'b'), // Y on the left controller
      reset: R.btn.stick,
    };
  }
  // what a planet / the flight gets each frame
  ctxFor(dt, inp, vrIn, demo = false) {
    const head = this.camera.getWorldPosition(new THREE.Vector3());
    const ctx = {
      dt, vr: this.xrActive, demo, hands: this.xrActive ? this.hands.filter((h) => h.connected || h.gp) : [],
      headWorld: head, headForward: this.headForward(), headDir: new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion())),
      feetY: this.feetY, app: this, input: inp, vrIn,
      pointer: null,
    };
    if (!this.xrActive && inp && inp.pointer.active && !demo) {
      const rc = new THREE.Raycaster();
      rc.setFromCamera(new THREE.Vector2(inp.pointer.x, inp.pointer.y), this.camera);
      ctx.pointer = { origin: rc.ray.origin.clone(), dir: rc.ray.direction.clone(), down: inp.pointer.down, held: inp.pointer.held, up: inp.pointer.up };
    }
    // pick: the nearest target sphere along the pointer (PC / phone) — targets: [{ pos, r }]
    ctx.pick = (targets, maxDist = 9) => {
      if (!ctx.pointer) return -1;
      let best = -1, bd = maxDist;
      targets.forEach((t, i) => {
        if (!t || !t.pos) return;
        _v.copy(t.pos).sub(ctx.pointer.origin);
        const along = _v.dot(ctx.pointer.dir);
        if (along < 0 || along > maxDist) return;
        const off = Math.sqrt(Math.max(0, _v.lengthSq() - along * along));
        if (off < (t.r || 0.4) + along * 0.02 && along < bd) { bd = along; best = i; }
      });
      return best;
    };
    // the hand nearest to a point, within r
    ctx.handNear = (pos, r) => {
      let best = null, bd = r;
      for (const h of ctx.hands) { const d = h.pos.distanceTo(pos); if (d < bd) { bd = d; best = h; } }
      return best;
    };
    // a laser target: the hand whose ray points at pos within `deg`
    ctx.handAim = (pos, deg = 6) => {
      let best = null, bd = deg;
      for (const h of ctx.hands) {
        if (!h.rayDir) continue;
        _v.copy(pos).sub(h.rayOrigin).normalize();
        const a = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(_v.dot(h.rayDir), -1, 1)));
        if (a < bd) { bd = a; best = h; }
      }
      return best;
    };
    ctx.rumble = (h, v, ms) => this.rumble(h, v, ms);
    // a point in front of you to carry things (PC / phone)
    ctx.carryPoint = head.clone().addScaledVector(ctx.headDir, 0.6).add(new THREE.Vector3(0, -0.18, 0));
    return ctx;
  }

  // ---------- walking on a planet ----------
  planetFrame(dt, inp, vrIn) {
    const p = this.planet;
    const ctx = this.ctxFor(dt, inp, vrIn);
    // advancing words: trigger / click (when not aimed at anything else)
    this.advanceEdge = false;
    const talking = p.talking();
    if (this.xrActive) { if (ctx.hands.some((h) => h.trigDown)) this.advanceEdge = true; }
    else if (inp.pointer.down) this.advanceEdge = true;
    ctx.advance = this.advanceEdge;
    ctx.advanceTarget = talking;
    // snap turn
    if (vrIn?.snap) {
      const a = -vrIn.snap * THREE.MathUtils.degToRad(this.settings.snap);
      this.camera.getWorldPosition(_v);
      this.dolly.rotation.y += a;
      this.dolly.updateMatrixWorld(true);
      this.camera.getWorldPosition(_v2);
      this.dolly.position.x += _v.x - _v2.x; this.dolly.position.z += _v.z - _v2.z;
      this.dolly.updateMatrixWorld(true);
      for (const h of this.hands) h.grip.getWorldPosition(h.pos); // turning is not a swing of your arms
    }
    // right stick pressed for 1 s: put yourself back in the middle of the rig (you may have walked off in the room)
    if (vrIn?.reset) {
      this.resetT = (this.resetT || 0) + dt;
      if (this.resetT > 1) {
        this.resetT = -10;
        this.camera.getWorldPosition(_v);
        this.dolly.position.x -= _v.x; this.dolly.position.z -= _v.z;
        this.bodyYaw = 0; this.audio.click();
      }
    } else this.resetT = 0;
    // walk (relative to where you look)
    const mx = vrIn ? vrIn.mx : inp.mx, mz = vrIn ? vrIn.mz : inp.mz;
    const f = this.headForward();
    const rgt = _v2.set(-f.z, 0, f.x);
    let vx = (rgt.x * mx - f.x * mz), vz = (rgt.z * mx - f.z * mz);
    const l = Math.hypot(vx, vz);
    if (l > 1) { vx /= l; vz /= l; }
    const sp = p.walkSpeed * (p.locked ? 0 : 1);
    const head = ctx.headWorld;
    if (l > 0.01 && sp > 0) {
      const q0 = p.group.quaternion.clone();
      p.roll(vx * sp * dt, vz * sp * dt);
      // too high to step onto (a rock): jump instead
      const hNew = p.height(p.playerDir(head.x, head.z));
      if (this.grounded && hNew > this.feetY + 0.45) p.group.quaternion.copy(q0);
      this.walkSpeedNow = l * sp;
    } else this.walkSpeedNow = 0;
    const [ox, oz] = p.collide(head.x, head.z);
    if (ox || oz) p.roll(ox, oz); // walk out of what you bumped into
    // gravity toward the centre, a soft low jump, slow falls
    const h = p.height(p.playerDir(head.x, head.z));
    const jump = vrIn ? vrIn.jump : inp.jump;
    if (jump && this.grounded && !this.signGroup.visible) { this.vy = 4.3; this.grounded = false; this.audio.whoosh(0.08); }
    if (!this.grounded) {
      this.vy -= 6.6 * dt;
      const glide = p.glide?.(ctx) ? -0.8 : -3;
      if (this.vy < glide) this.vy = glide;
      this.feetY += this.vy * dt;
      if (this.feetY <= h) { this.feetY = h; this.vy = 0; this.grounded = true; this.audio.thud(); }
    } else {
      if (h < this.feetY - 0.5) { this.grounded = false; this.vy = 0; } else this.feetY += (h - this.feetY) * Math.min(1, dt * 12);
    }
    this.dolly.position.y = this.feetY + (this.settings.seated && this.xrActive ? 0.4 : 0);
    this.footRing.material.opacity = 0.18;
    this.bodyFollow(dt, head);
    p.group.updateMatrixWorld(true);
    p.baseUpdate(dt, ctx);
    p.update(dt, ctx);
    this.takeoffFrame(dt, ctx, vrIn, inp);
  }
  bodyFollow(dt, head) {
    this.body.position.set(this.xrActive ? head.x - this.dolly.position.x : 0, 0, this.xrActive ? head.z - this.dolly.position.z : 0);
    if (this.xrActive) { this.body.position.applyQuaternion(_q2.copy(this.dolly.quaternion).invert()); this.followBodyYaw(dt); }
  }
  followBodyYaw(dt) {
    // the lantern stays put when you look around; only if you turn your whole body away does it come round
    const f = this.headForward();
    const yaw = Math.atan2(-f.x, -f.z) - this.dolly.rotation.y;
    let d = yaw - this.bodyYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > 1.1) this.bodyYaw += d * Math.min(1, dt * 1.5);
    this.body.rotation.y = this.bodyYaw;
  }

  // ---------- 星のしるべ and taking off ----------
  destinations() {
    const here = this.planet?.id;
    const all = Save.lightCount(this.save) === 4;
    const list = [];
    for (const k of Save.STAR_IDS) if (k !== here) list.push(k);
    if (here !== 'home') list.push('home');
    return list.map((id) => ({ id, ...STAR_INFO[id], gold: id === 'home' && all, done: id !== 'home' && this.save.lights[id] }));
  }
  showSigns() {
    for (const s of this.signs) this.signGroup.remove(s.group);
    this.signs = [];
    const list = this.destinations();
    const f = this.headForward();
    const head = this.camera.getWorldPosition(new THREE.Vector3());
    const yaw = Math.atan2(-f.x, -f.z);
    const n = list.length;
    list.forEach((d, i) => {
      const a = yaw + ((i - (n - 1) / 2) * 0.42);
      const g = new THREE.Group();
      const bright = d.id === 'smoke' ? 0.6 : 1;
      const col = new THREE.Color(d.gold ? '#ffd860' : d.color).multiplyScalar(bright);
      const star = glowSprite(col, 0.5);
      g.add(star);
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), new THREE.MeshBasicMaterial({ color: col, fog: false }));
      g.add(core);
      const label = signLabel(d.name + (d.done ? ' ✓' : ''), d.gold ? '#ffd860' : '#fff4e0');
      label.mesh.position.y = -0.22;
      g.add(label.mesh);
      g.position.set(head.x - Math.sin(a) * 2.1, head.y + 0.15 + Math.cos((i - (n - 1) / 2) * 0.6) * 0.15, head.z - Math.cos(a) * 2.1);
      g.lookAt(head.x, g.position.y, head.z);
      this.signGroup.add(g);
      this.signs.push({ ...d, group: g, star, core });
    });
    this.signGroup.visible = true;
    this.chosen = null;
    this.spreadT = 0;
  }
  hideSigns() { this.signGroup.visible = false; this.chosen = null; for (const h of this.hands) { h.laser.visible = false; h.dot.visible = false; } }
  takeoffFrame(dt, ctx, vrIn, inp) {
    const p = this.planet;
    const at = p.takeoffAt;
    if (!at || p.ending) return;
    const can = p.canTakeoff ? p.canTakeoff() : true;
    const inZone = can && p.distTo(at.dir, null, ctx.headWorld.x, ctx.headWorld.z) < at.r;
    if (inZone && !this.signGroup.visible) { this.showSigns(); this.audio.chord(); }
    if (!inZone && this.signGroup.visible) this.hideSigns();
    if (!this.signGroup.visible) return;
    // choose a sign
    const targets = this.signs.map((s) => ({ pos: s.group.getWorldPosition(new THREE.Vector3()), r: 0.32 }));
    let hover = -1;
    if (this.xrActive) {
      for (const h of ctx.hands) {
        h.laser.visible = true;
        let bi = -1, bd = 9;
        targets.forEach((t, i) => { _v.copy(t.pos).sub(h.rayOrigin).normalize(); const a = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(_v.dot(h.rayDir), -1, 1))); if (a < bd) { bd = a; bi = i; } });
        if (bi >= 0) { hover = bi; if (h.trigDown) this.choose(bi, h); }
      }
    } else {
      hover = ctx.pick(targets, 6);
      if (hover >= 0 && ctx.pointer?.down) this.choose(hover);
    }
    this.signs.forEach((s, i) => {
      const k = (i === hover ? 1.25 : 1) * (this.chosen === s ? 1.5 : 1);
      s.group.scale.setScalar(THREE.MathUtils.lerp(s.group.scale.x, k, Math.min(1, dt * 10)));
      s.star.material.opacity = this.chosen && this.chosen !== s ? 0.35 : 1;
    });
    if (!this.chosen) {
      this.guide('行き先の 星を 指して トリガー', 'trigger');
      this.hint(this.input.isTouch ? '行き先の 星を タップ' : '行き先の 星を クリック');
      return;
    }
    // confirm: arms spread wide for 0.6 s (or A / Space / the button held for 1 s)
    let spread = false, held = false;
    if (this.xrActive) {
      const L = this.handBy('left'), R = this.handBy('right');
      const wide = Math.hypot(L.pos.x - R.pos.x, L.pos.z - R.pos.z) > 1.0;
      const level = Math.abs(L.pos.y - R.pos.y) < 0.45 && L.pos.y > ctx.headWorld.y - 0.85 && R.pos.y > ctx.headWorld.y - 0.85;
      spread = wide && level;
      held = !!vrIn?.jumpHeld;
    } else held = inp.jumpHeld;
    if (spread) this.spreadT += dt / 0.6; else if (held) this.spreadT += dt / 1.0; else this.spreadT = Math.max(0, this.spreadT - dt * 2);
    this.guide('両腕を 横に 広げて、とび立つ', 'spread');
    this.hint(this.input.isTouch ? `${this.chosen.name} へ —「跳ぶ」を 長押し` : `${this.chosen.name} へ — Space 長押しで 飛び立つ`);
    this.holdProgress = this.spreadT;
    if (this.spreadT >= 1) { const id = this.chosen.id; this.hideSigns(); this.takeOff(id); }
  }
  choose(i, hand) {
    this.chosen = this.signs[i];
    this.audio.note(i + 2);
    if (hand) this.rumble(hand, 0.4, 50);
    if (this.chosen.id === 'home' && Save.lightCount(this.save) < 4) {
      this.pou(`まだ 足りないね。あと ${4 - Save.lightCount(this.save)}つ。……でも、帰る ことは できるよ。`);
    }
  }
  takeOff(to) {
    if (this.flight) return;
    this.hideSigns();
    this.planet.onLeave?.();
    if (this.lantern.group.parent !== this.body) { this.body.attach(this.lantern.group); this.lantern.group.position.copy(this.lanternHome); this.lantern.group.quaternion.identity(); }
    this.flight = new Flight(this, this.planet, to);
    this.state = 'fly';
    this.audio.setMode('space');
    this.audio.whoosh(0.3);
    this.audio.wingbeat(1);
    this.wingBurst(1.6);
    for (const h of this.hands) this.rumble(h, 0.8, 160);
  }
  // called by the flight when the next planet is under your feet
  landed(planet) {
    this.flight = null;
    this.planet = planet;
    this.feetY = planet.height(planet.playerDir());
    this.vy = 0; this.grounded = true;
    this.state = 'planet';
    this.arrived(planet);
  }
  // a planet gives you its light
  receiveLight(id) {
    if (this.save.lights[id]) return;
    this.save.lights[id] = true;
    this.refreshLanternLights();
    this.saveNow();
    this.audio.fanfare();
  }
  addDust(n) { this.save.dust += n; }

  // ---------- sky, light, fog ----------
  updateEnv(dt) {
    const p = this.planet;
    const camPos = this.camera.getWorldPosition(_v);
    let q = _q.identity();
    if (this.flight) {
      this.flight.envBlend(this.env);
      q = this.flight.skyQuat || q;
    } else if (p) {
      lerpEnv(this.env, this.env, p.env, Math.min(1, dt * 2));
      q = p.group.quaternion;
    }
    this.sky.apply(this.env, q, camPos, this.flight ? this.flight.spaceStars : (p?.spaceStars ?? 0));
    this.sky.space.material.uniforms.uTime.value = this.t;
  }
  updateVignette(dt) {
    const base = [0, 0.25, 0.5][this.settings.vignette] ?? 0.25;
    let want = 0;
    if (this.settings.vignette > 0) {
      if (this.flight) want = base + (this.flight.vigBoost || 0) * (base + 0.1);
      else if (this.walkSpeedNow > 0.1) want = base * 0.7;
    }
    if (!this.xrActive) want *= 0.6;
    this.vignetteS += (want - this.vignetteS) * Math.min(1, dt * 3);
    this.vignette.material.uniforms.uS.value = this.vignetteS;
    this.vignette.visible = this.vignetteS > 0.01;
    // PC hold ring
    const hp = this.holdProgress || 0;
    const c = $('hold').getContext('2d');
    if (hp !== this.lastHold) {
      c.clearRect(0, 0, 88, 88);
      if (hp > 0.01) { c.strokeStyle = '#ffc870'; c.lineWidth = 7; c.beginPath(); c.arc(44, 44, 34, -Math.PI / 2, -Math.PI / 2 + Math.min(1, hp) * TAU); c.stroke(); }
      this.lastHold = hp;
    }
    this.holdProgress = 0;
    $('crosshair').classList.toggle('on', !!this.crossOn);
    this.crossOn = false;
    // the status line (PC)
    const st = $('status');
    const key = Save.STAR_IDS.map((k) => (this.save.lights[k] ? 1 : 0)).join('') + this.save.dust + (this.goal || '');
    if (st.dataset.k !== key) {
      st.dataset.k = key;
      st.innerHTML = Save.STAR_IDS.map((k) => `<i style="background:${this.save.lights[k] ? STAR_INFO[k].color : 'transparent'}" title="${STAR_INFO[k].light}"></i>`).join('') + `<span>星くず ${this.save.dust}</span>` + (this.goal ? `<b class="goal">${this.goal}</b>` : '');
    }
  }

  // ---------- the VR menu ----------
  menuOpen(on) {
    this.menuBoard.mesh.visible = on;
    for (const h of this.hands) h.laser.visible = on;
    if (on) { this.drawMenu(); this.placeInFront(this.menuBoard.mesh, 1.5, -0.1); }
    else for (const h of this.hands) h.dot.visible = false;
  }
  drawMenu() {
    const s = this.settings;
    const buttons = [
      { id: 'resume', label: 'つづける', primary: true, wide: true },
      { id: 'vig', label: `視野しぼり: ${['なし', '弱', '強'][s.vignette]}` },
      { id: 'snap', label: `向き: ${s.snap}°` },
      { id: 'fly', label: `飛び方: ${s.flyMode === 'arms' ? 'うで' : 'スティック'}` },
      { id: 'seat', label: `座って: ${s.seated ? 'はい' : 'いいえ'}` },
    ];
    if (this.planet && !this.flight && this.planet.id !== 'home') buttons.push({ id: 'retry', label: 'もう 一度 あそぶ' }, { id: 'home', label: 'ふたば星へ' });
    buttons.push({ id: 'title', label: 'VR を 終える', wide: true });
    this.menuBoard.menu({ title: 'ひとやすみ', lines: [`ともしび ${Save.lightCount(this.save)} / 4　星くず ${this.save.dust}`], buttons });
  }
  menuUpdate() {
    const rc = new THREE.Raycaster();
    let hover = null;
    for (const h of this.hands) {
      if (!h.rayDir) continue;
      rc.set(h.rayOrigin, h.rayDir);
      const hit = rc.intersectObject(this.menuBoard.mesh)[0];
      h.dot.visible = !!hit;
      if (hit) {
        h.dot.position.copy(hit.point);
        const b = this.menuBoard.hitButton(hit.uv);
        if (b) { hover = b.id; if (h.trigDown) this.menuPress(b.id); }
      }
    }
    this.menuBoard.setHover(hover);
  }
  menuPress(id) {
    const s = this.settings;
    this.audio.click();
    if (id === 'resume') this.setPaused(false);
    else if (id === 'vig') s.vignette = (s.vignette + 1) % 3;
    else if (id === 'snap') s.snap = s.snap === 30 ? 45 : 30;
    else if (id === 'fly') s.flyMode = s.flyMode === 'arms' ? 'stick' : 'arms';
    else if (id === 'seat') s.seated = !s.seated;
    else if (id === 'retry') { this.setPaused(false); this.retryStar(); return; }
    else if (id === 'home') { this.setPaused(false); this.goHome(); return; }
    else if (id === 'title') { this.setPaused(false); this.renderer.xr.getSession()?.end(); return; }
    this.saveNow();
    if (this.paused) this.drawMenu();
  }

  // ---------- offline status ----------
  offlineStatus() {
    const el = $('offline'), txt = $('offline-text');
    if (!window.SW_BUILD || !('serviceWorker' in navigator)) {
      txt.textContent = window.SW_BUILD ? 'この ブラウザは オフライン保存に 対応していません' : '開発版（オフライン保存は 公開版で 有効）';
      return;
    }
    navigator.serviceWorker.register('sw.js').then((reg) => {
      const ready = () => { el.classList.add('ok'); txt.textContent = `オフラインでも 遊べます（版 ${window.SW_BUILD}）`; };
      navigator.serviceWorker.ready.then(ready);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) this.toast('新しい 版が あります。', { label: '更新する', run: () => w.postMessage('SKIP_WAITING') });
        });
      });
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && this.state === 'title') { reloaded = true; location.reload(); } });
    }).catch(() => { txt.textContent = 'オフライン保存に 失敗しました'; });
  }

  // ---------- for tests ----------
  get test() {
    const app = this;
    return {
      // screen pixel of a world point
      project(v) {
        const p = new THREE.Vector3(...(v.toArray ? v.toArray() : v)).project(app.camera);
        const r = app.renderer.domElement.getBoundingClientRect();
        return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height, p.z < 1];
      },
      // stand on a map point of the current planet, facing another map point
      goTo(x, z, fx, fz) {
        const p = app.planet;
        const d = p.dir(x, z), f = p.dir(fx, fz).sub(d);
        f.addScaledVector(d, -f.dot(d)).normalize();
        const right = new THREE.Vector3().crossVectors(f, d).normalize();
        const m = new THREE.Matrix4().makeBasis(right, d, f.clone().negate());
        p.group.quaternion.setFromRotationMatrix(m).invert();
        p.group.updateMatrixWorld(true);
        app.dolly.position.x = 0; app.dolly.position.z = 0;
        app.feetY = p.height(p.playerDir()); app.vy = 0; app.grounded = true;
        app.dolly.position.y = app.feetY;
        app.input.yaw = 0; app.input.pitch = -0.15;
        app.camera.rotation.set(app.input.pitch, 0, 0, 'YXZ');
        app.dolly.updateMatrixWorld(true);
      },
      // turn the PC camera toward a world point
      look(v) {
        app.camera.updateMatrixWorld(true);
        const c = app.camera.getWorldPosition(new THREE.Vector3());
        const d = new THREE.Vector3(...(v.toArray ? v.toArray() : v)).sub(c).normalize();
        app.input.yaw = Math.atan2(-d.x, -d.z); app.input.pitch = Math.asin(d.y);
        app.camera.rotation.set(app.input.pitch, app.input.yaw, 0, 'YXZ');
        app.camera.updateMatrixWorld(true);
      },
    };
  }
  status() {
    return {
      state: this.state, planet: this.planet?.id, flying: !!this.flight, flightT: this.flight?.t,
      lights: Save.lightCount(this.save), dust: this.save.dust, home: this.save.home,
      puzzle: this.planet?.status?.() || {}, clear: !!this.planet?.clear, caption: this.caption,
    };
  }
}

const app = new App();
window.__app = app;
app.boot().catch((e) => { console.error(e); $('loading-text').textContent = '読み込みに 失敗しました: ' + e.message; });
