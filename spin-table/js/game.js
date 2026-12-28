// js/game.js — the game in the browser: your paddle on the controller (swept against the ball 1000 times a second),
// the toss from your free hand, the opponent and what it thinks of the last ball, the friendly rally that grows
// with you (coach.js), the hall, and the feedback of every contact — the vibration in your hand, the sound from
// where the ball is, the flash and the paddle's buzz, the read-out of speed and spin.
import * as THREE from 'three';
import { World } from './world.js';
import { BallView } from './ballview.js';
import { Sound } from './audio.js';
import { Hud, spinLabel } from './hud.js';
import { VrMenu } from './vrmenu.js';
import { Avatar } from './avatar.js';
import { buildPaddle } from './paddlemesh.js';
import { PaddleBody } from './paddle.js';
import { Sim } from './sim.js';
import { Planner } from './ai.js';
import { hitPattern } from './input.js';
import { TABLE, G, RPS } from './physics.js';
import { strokeName } from './shot.js';
import { LEVELS } from './planner.js';
import { Coach, helpName, helpMeans, lessHelp, moreHelp } from './coach.js';
import { Hand, paddleHand, ON_PALM } from './hands.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const D2R = Math.PI / 180;
const SKIN = 0xe2b896, CUFF = 0x1f55a8, MINT = '#7fffd4', ROSE = '#ffb4a8', GOLD = '#ffd23f';
const RALLY_KEY = 'spin-table:rally';
const BALL_UP = 0.062;              // the ball rests this far above the grip of the free hand (m)

export class Game {
  constructor({ renderer, scene, camera, rig, settings, input, demo = false, seed, lite = false }) {
    Object.assign(this, { renderer, scene, camera, rig, settings, input, demo, seed, lite });
    this.errors = [];
    this.log = [];
    const S = settings;
    this.world = new World(scene, renderer, { shadows: S.get('shadows') && !lite, lite });
    renderer.shadowMap.enabled = S.get('shadows') && !lite;
    this.ballView = new BallView(scene, { color: S.get('ballColor'), trail: S.get('trail'), marks: S.get('marks') });
    this.sound = new Sound(S);
    this.hud = new Hud(scene);
    this.planner = new Planner(true);
    this.body = new PaddleBody({ fh: S.get('fhRubber'), bh: S.get('bhRubber'), blade: S.get('blade') });
    this.buildMyPaddle();
    this.cpu = new Avatar(scene, { side: -1, fhColor: 'black', bhColor: 'red', lite });
    this.me = new Avatar(scene, { side: 1, model: true, fhColor: S.get('fhColor'), bhColor: S.get('bhColor'), lite });
    this.buildHand();
    this.machine = this.buildMachine();
    scene.add(this.machine);
    this.aim = new THREE.Mesh(new THREE.RingGeometry(0.035, 0.05, 32), new THREE.MeshBasicMaterial({ color: 0x7fffd4, transparent: true, opacity: 0.85, depthWrite: false }));
    this.aim.rotation.x = -Math.PI / 2; this.aim.visible = false;
    scene.add(this.aim);
    this.vrmenu = new VrMenu(scene, S, {
      resume: () => this.showVrMenu(false),
      restart: () => { this.showVrMenu(false); this.start(); },
      exit: () => { const s = renderer.xr.getSession(); if (s) s.end(); },
      recenter: () => { this.showVrMenu(false); this.recenter(); },
    });
    this.sim = null;
    this.paused = false;
    this.holding = false;
    this.pcShot = null;
    this.stickHeld = 0;
    this.adjusting = 0;
    this.time = 0;
    this.needRecenter = 0;
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.lastHitText = '';
    this.ask = null;             // a question on the screen: { kind, secs }
    this.later = [];             // [secs, fn]: what follows a point
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(RALLY_KEY) || '{}') || {}; } catch { /* private mode */ }
    this.coach = new Coach(saved);
    S.onChange((k, v) => this.onSetting(k, v));
  }

  get xr() { return this.renderer.xr.isPresenting; }
  get paddleSide() { return this.settings.get('hand') === 'left' ? 'left' : 'right'; }
  get offSide() { return this.paddleSide === 'left' ? 'right' : 'left'; }
  /** the names on the screen and in the messages */
  name(who) { return who === 'c' ? 'ハル' : this.demo ? 'ナギ' : 'あなた'; }
  /** words on the hall's screen */
  say(title, sub = '', secs = 2.2, color = '#ffffff') { this.said = { title, sub }; this.world.screen.say(title, sub, secs, color); }

  buildMyPaddle() {
    const S = this.settings;
    if (this.myPaddle) this.scene.remove(this.myPaddle);
    this.myPaddle = buildPaddle({ fhColor: S.get('fhColor'), bhColor: S.get('bhColor'), fh: S.get('fhRubber'), bh: S.get('bhRubber'), lite: this.lite });
    this.myPaddle.add(paddleHand(this.paddleSide === 'left' ? 'L' : 'R', SKIN, CUFF));
    this.myPaddle.visible = false;
    this.scene.add(this.myPaddle);
  }
  buildHand() {
    if (this.offHand) this.scene.remove(this.offHand.mesh);
    const L = this.offSide === 'left';
    this.offHand = new Hand(L ? 'L' : 'R', SKIN, CUFF);
    this.offHand.mesh.visible = false;
    this.scene.add(this.offHand.mesh);
    // the palm up, the fingers forward; the ball's place on it
    this.palmUp = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, L ? 1 : -1, 0), V(0, 0, 1), V(L ? 1 : -1, 0, 0)));
    this.palmBall = V(L ? -ON_PALM.x : ON_PALM.x, ON_PALM.y, ON_PALM.z);
    this.palmK = 0;
  }
  /** the free hand: as you hold it, or open under the ball. ball: where the ball rests, or null */
  poseHand(oh, ball, dt) {
    const h = this.offHand, m = h.mesh, T = this._hand || (this._hand = { q: new THREE.Quaternion(), f: V(), p: V() });
    m.visible = oh.tracked;
    if (!oh.tracked) return;
    this.palmHold = ball ? 0.5 : Math.max(0, (this.palmHold || 0) - dt);
    const to = this.palmHold > 0 ? 1 : 0;
    this.palmK += (to - this.palmK) * (1 - Math.exp(-dt * 14));
    if (Math.abs(to - this.palmK) < 0.01) this.palmK = to;
    T.f.set(0, -1, -1).applyQuaternion(oh.grip.quaternion);      // forward: between the thumb's side and the forearm's line
    T.q.setFromAxisAngle(UP, Math.atan2(-T.f.x, -T.f.z)).multiply(this.palmUp);
    // under the ball: the ball stays where it is, the hand comes to it
    T.p.copy(oh.grip.position); T.p.y += BALL_UP; T.p.sub(T.f.copy(this.palmBall).applyQuaternion(T.q));
    m.position.copy(oh.grip.position).lerp(T.p, this.palmK);
    m.quaternion.copy(oh.grip.quaternion).slerp(T.q, this.palmK);
    h.open(this.palmK);
  }
  buildMachine() {
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.4, metalness: 0.4 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.5 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.16), body); base.position.y = 0.025; g.add(base);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.14, 12), body); neck.position.y = 0.12; g.add(neck);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 18), accent); head.rotation.x = Math.PI / 2; head.position.set(0, 0.22, 0.01); g.add(head);
    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 12), body); mouth.rotation.x = Math.PI / 2; mouth.position.set(0, 0.22, 0.07); g.add(mouth);
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.06, 0.18, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    hopper.position.set(0, 0.36, -0.06); g.add(hopper);
    g.position.set(0, TABLE.h, -TABLE.halfL + 0.02);
    g.visible = false;
    return g;
  }

  onSetting(k, v) {
    if (['gripTilt', 'gripYaw', 'gripRoll', 'hand'].includes(k)) this._calib = null;
    if (k === 'hand') { this.buildMyPaddle(); this.buildHand(); }
    if (['fhColor', 'bhColor', 'fhRubber', 'bhRubber'].includes(k)) {
      this.buildMyPaddle();
      this.body.fh = this.settings.get('fhRubber'); this.body.bh = this.settings.get('bhRubber');
    }
    if (k === 'blade') this.body.blade = v;
    if (k === 'ballColor') this.ballView.setColor(v);
    if (k === 'trail') this.ballView.trailOn = v;
    if (k === 'marks') this.ballView.marksOn = v;
    if (k === 'assist' && this.sim) this.sim.o.assist = v;
    if (k === 'serveRule' && this.sim) this.sim.o.serveRule = v;
    if (k === 'floorAdjust') this.rig.position.y = -v;
    if (k === 'shadows') {
      this.renderer.shadowMap.enabled = v && !this.lite;
      this.world.key.castShadow = v && !this.lite;
      this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    }
    if (this.sim && ['machSpin', 'machSpeed', 'machPlace', 'machInterval'].includes(k)) this.sim.o.machine = this.machineOpts();
  }
  machineOpts() {
    const S = this.settings;
    return { spin: S.get('machSpin'), speed: S.get('machSpeed'), place: S.get('machPlace'), interval: S.get('machInterval') };
  }

  /** a new session with the current settings */
  start() {
    const S = this.settings;
    const mode = this.demo ? 'demo' : S.get('mode');
    const pcAuto = this.demo || !this.xr;
    const level = this.demo && S.isDefault('level') ? 4 : S.get('level');
    this.level = level;
    this.sim = new Sim({
      mode, level, bestOf: S.get('bestOf'), seed: this.seed, hand: S.get('hand'), firstServer: S.get('firstServe'),
      planner: this.planner, autoP: pcAuto, autoLevel: this.demo ? level : 5, machine: this.machineOpts(), warmth: this.coach.warmth,
      serveRule: S.get('serveRule'), assist: S.get('assist'), fh: S.get('fhRubber'), bh: S.get('bhRubber'), blade: S.get('blade'),
    });
    if (!pcAuto) { this.sim.humanPaddle = this.body; this.body.valid = false; }
    const met = mode === 'rally' || mode === 'match' || mode === 'demo';
    this.sim.start(met ? 2.3 : 0.8);
    this.coach.reset();
    this.started = true;
    this.paused = false;
    this.holding = false;
    this.ask = null; this.later.length = 0;
    this.cpu.setVisible(mode !== 'machine');
    this.machine.visible = mode === 'machine';
    this.cpu.base = mode === 'rally' ? 'calm' : 'keen';
    this.me.base = 'keen';
    this.drawScore();
    const T = {
      match: ['ハルと試合', `おねがいします！　強さは「${LEVELS[level].name}」`], rally: ['ハルとラリー', this.coach.best ? `さいこう ${this.coach.best} 回。今日はどこまで？` : !pcAuto ? '来た球を、かるく返してみよう' : `ねらう所を、${this.touch ? 'タップ' : 'マウス'}で決めよう`],
      machine: ['球出しマシン', '同じ球が、つぎつぎ来ます'], serve: ['サーブ練習', 'ボールは反対の手の上。トリガーを押して、離す'], demo: ['ハル 対 ナギ', ''],
    }[mode];
    this.say(T[0], T[1], 4.2, MINT);
    // a bow to begin with
    if (met) { this.act(this.cpu, 'bow', 'bow', 1.7, 0.25); if (pcAuto) this.act(this.me, 'bow', 'bow', 1.7, 0.3); }
    if (mode === 'match' || mode === 'demo') this.later.push([2.2, () => this.sound.say('Love all')]);
    if (this.onStart) this.onStart();
  }
  /** a gesture and a face for one of the players, after `wait` seconds */
  act(who, gesture, face, secs = 1.4, wait = 0) {
    const go = () => { if (gesture) who.play(gesture); if (face) who.show(face, secs); };
    if (wait) this.later.push([wait, go]); else go();
  }

  calibQuat() {
    if (this._calib) return this._calib;
    const S = this.settings, left = S.get('hand') === 'left';
    // in the controller's pointing frame: the paddle's tip forward (−Z), the forehand face to the palm side
    const X = left ? V(0, -1, 0) : V(0, 1, 0), Y = V(0, 0, -1), Z = left ? V(1, 0, 0) : V(-1, 0, 0);
    const base = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const tilt = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), S.get('gripTilt') * D2R);
    const yaw = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (left ? -1 : 1) * S.get('gripYaw') * D2R);
    const roll = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (left ? -1 : 1) * S.get('gripRoll') * D2R);
    this._calib = tilt.multiply(yaw).multiply(base).multiply(roll);
    return this._calib;
  }

  /** stand behind your end of the table, facing the net */
  recenter() {
    const cam = this.camera;
    const f = V(0, 0, -1).applyQuaternion(cam.quaternion); f.y = 0;
    if (f.lengthSq() < 1e-6) f.set(0, 0, -1);
    f.normalize();
    const theta = Math.atan2(-f.x, -f.z);
    this.rig.rotation.set(0, -theta, 0);
    const head = V(cam.position.x, 0, cam.position.z).applyAxisAngle(UP, -theta);
    const tx = this.settings.get('hand') === 'left' ? 0.12 : -0.12;
    this.rig.position.set(tx - head.x, -this.settings.get('floorAdjust'), TABLE.halfL + 0.5 - head.z);
    this.rig.updateMatrixWorld(true);
    this.body.valid = false;
  }

  showVrMenu(on) {
    this.vrmenu.show(on, this.camera);
    if (this.onVrMenu) this.onVrMenu(on);
  }

  frame(dt) {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const input = this.input, xr = this.xr;
    input.update(dt);
    if (xr && (input.hands.left.pressed.b || input.hands.right.pressed.b)) this.showVrMenu(!this.vrmenu.open);
    if (this.vrmenu.update(input)) { this.visuals(0); input.endFrame(); return; }
    if (!this.sim) { input.endFrame(); return; }
    if (!xr && !this.demo && (input.keyHit('KeyM') || input.keyHit('Escape')) && this.onPcMenu) this.onPcMenu(true);
    if (xr && !this.demo) this.vrControls(dt); else this.pcControls(dt);
    if (!this.paused) { this.sim.update(dt); this.tickLater(dt); }
    this.events();
    this.visuals(this.paused ? 0 : dt);
    input.endFrame();
  }

  tickLater(dt) {
    const L = this.later;
    for (let i = L.length - 1; i >= 0; i--) if ((L[i][0] -= dt) <= 0) L.splice(i, 1)[0][1]();
    if (this.ask && (this.ask.secs -= dt) <= 0) this.ask = null;
  }
  /** a question: A / X (VR), Enter or the button (PC) says yes; the next ball says no */
  question(kind, secs) { this.ask = { kind, secs }; if (secs < 60) this.sim.hold(secs); }
  answer() {
    const k = this.ask && this.ask.kind, S = this.settings;
    if (!k) return;
    this.ask = null;
    this.sound.chime([784, 1175]);
    if (k === 'match') { S.set('mode', 'match'); this.start(); return; }
    if (k === 'up') { S.set('level', S.get('level') + 1); this.start(); return; }
    if (k === 'again') { this.start(); return; }
    S.set('assist', k === 'less' ? lessHelp(S.get('assist')) : moreHelp(S.get('assist')));
    this.say(`手助け：${helpName(S.get('assist'))}`, helpMeans(S.get('assist')), 2.2, MINT);
    this.act(this.cpu, 'nod', 'happy', 1.4);
    this.sim.hold(0);
    this.sim.hold(1.4);
  }

  vrControls(dt) {
    const S = this.settings, input = this.input;
    const ph = input.hands[this.paddleSide], oh = input.hands[this.offSide];
    if (this.ask && (ph.pressed.a || oh.pressed.a)) { ph.pressed.a = oh.pressed.a = false; this.answer(); }
    // recenter: hold a stick pressed for a second
    if (ph.stickPress || oh.stickPress) { this.stickHeld += dt; if (this.stickHeld > 1 && this.stickHeld - dt <= 1) { this.recenter(); this.say('位置をなおしました', '', 1.5); } }
    else this.stickHeld = 0;
    // move along the table with the free hand's stick
    if (S.get('moveStick') && oh.tracked && Math.hypot(oh.stick.x, oh.stick.y) > 0.2) {
      const sp = 1.7 * dt;
      this.rig.position.x += oh.stick.x * sp;
      this.rig.position.z += oh.stick.y * sp;
      const head = this.camera.getWorldPosition(V());
      if (head.z < TABLE.halfL + 0.12 && Math.abs(head.x) < TABLE.halfW + 0.25) this.rig.position.z += TABLE.halfL + 0.12 - head.z;
      if (head.z > 5) this.rig.position.z -= head.z - 5;
      if (Math.abs(head.x) > 3) this.rig.position.x -= Math.sign(head.x) * (Math.abs(head.x) - 3);
      this.rig.updateMatrixWorld(true);
    }
    // the paddle angle, live, with the paddle hand's stick
    if (ph.tracked && (Math.abs(ph.stick.y) > 0.5 || Math.abs(ph.stick.x) > 0.5)) {
      this.adjusting += dt;
      if (this.adjusting > 0.12) {
        this.adjusting = 0;
        if (Math.abs(ph.stick.y) > 0.5) S.set('gripTilt', S.get('gripTilt') - Math.sign(ph.stick.y));
        else S.set('gripRoll', S.get('gripRoll') + Math.sign(ph.stick.x));
        this.adjustShow = 2;
      }
    } else this.adjusting = 0.12;
    // the paddle follows the controller
    if (ph.tracked) {
      const q = ph.ray.quaternion.clone().multiply(this.calibQuat());
      const p = ph.grip.position.clone().add(V(0, S.get('gripOffset'), 0).applyQuaternion(q));
      this.body.setPose(p, q, dt);
      this.body.enabled = true;
      this.myPaddle.position.copy(p); this.myPaddle.quaternion.copy(q);
      this.myPaddle.visible = true;
    } else { this.body.enabled = false; this.myPaddle.visible = false; }
    this.toss(oh, dt);
  }

  /** your serve: the ball rests on the free hand; press and release the trigger (or A / X) to toss */
  toss(oh, dt) {
    const sim = this.sim, S = this.settings, input = this.input;
    const mine = oh.tracked && sim.holder === 'p' && !sim.bots.p && (sim.phase === 'serveWait' || sim.phase === 'wait');
    const palm = mine ? oh.grip.position.clone().add(V(0, BALL_UP, 0)) : null;
    this.poseHand(oh, palm, dt);
    if (!mine) { this.holding = false; return; }
    sim.setHeld(palm);
    if (sim.phase !== 'serveWait') return;
    if (oh.pressed.trigger || oh.pressed.squeeze) { this.holding = true; input.pulse(this.offSide, 0.12, 12); }
    const release = this.holding && (oh.released.trigger || oh.released.squeeze);
    const auto = oh.pressed.a;
    if (!release && !auto) return;
    let v;
    if (S.get('tossAssist') || auto) v = { x: 0, y: Math.sqrt(2 * G * S.get('tossHeight')) * 1.05, z: 0 };
    else {
      const hv = oh.vel.clone();
      if (hv.length() > 6) hv.setLength(6);
      v = { x: hv.x, y: hv.y, z: hv.z };
    }
    if (sim.tossBall(palm, v)) input.pulse(this.offSide, 0.2, 15);
    this.holding = false;
  }

  pcControls() {
    const sim = this.sim, input = this.input, bp = sim.bots.p;
    if (this.ask && input.keyHit('Enter')) this.answer();
    if (!bp || this.demo) { this.aim.visible = false; return; }
    if (input.mouse.clicked[0] || input.keyHit('KeyJ')) this.pcShot = 'drive';
    if (input.mouse.clicked[2] || input.keyHit('KeyK')) this.pcShot = 'push';
    if (input.keyHit('KeyL')) this.pcShot = 'loop';
    if (input.keyHit('Space')) this.pcShot = 'smash';
    if (input.keyHit('KeyB')) this.pcShot = 'block';
    if (input.keyHit('KeyA')) this.pcShot = null;
    const tx = Math.max(-0.66, Math.min(0.66, input.mouse.x * 0.72));
    const tz = -(0.35 + Math.max(0, Math.min(1, (input.mouse.y + 1) / 2)) * 0.95);
    bp.forced = { shot: this.pcShot, target: { x: tx, z: tz } };
    this.aim.position.set(tx, TABLE.h + 0.002, tz);
    this.aim.visible = true;
  }

  events() {
    const S = this.settings, sim = this.sim, xr = this.xr;
    for (const e of sim.takeEvents()) {
      try { this.event(e, S, sim, xr); } catch (err) { this.errors.push(String(err && err.stack || err)); }
    }
  }

  event(e, S, sim, xr) {
    this.log.push({ type: e.type, who: e.who, winner: e.winner, reason: e.reason, let: e.let, speed: e.speed, total: e.total, serve: e.serve, face: e.info && e.info.face, t: e.t });
    if (this.log.length > 600) this.log.splice(0, 100);
    {
      switch (e.type) {
        case 'hit': {
          const info = e.info;
          const k = Math.min(1, info.un / 14);
          this.sound.paddle(e.x, e.y, e.z, k, info.sweet, info.face, info.rubber || 'inverted');
          const n = info.normal ? V(info.normal.x, info.normal.y, info.normal.z) : V(0, 0, e.who === 'p' ? -1 : 1);
          this.ballView.flash(V(e.x, e.y, e.z).addScaledVector(n, -0.02), n, k, info.sweet > 0.6);
          this.ballView.resetTrail();
          if (e.who === 'p' && xr && !this.demo) {
            this.input.pattern(this.paddleSide, hitPattern(info), S.get('haptics'));
            this.myPaddle.userData.vibrate((info.face === 'edge' ? 0.9 : 0.15 + 0.85 * (1 - info.sweet)) * Math.min(1, 0.3 + info.un / 12));
          } else if (e.who === 'p' && this.me.paddle.userData.vibrate) this.me.paddle.userData.vibrate(0.25 * k);
          else if (this.cpu.paddle.userData.vibrate) this.cpu.paddle.userData.vibrate(0.25 * k);
          const stroke = e.serve ? 'サーブ' : strokeName(e.speed, e.top, e.y);
          const d = { speed: e.speed, top: e.top, side: e.side, total: e.total, stroke, sweet: info.sweet, face: info.face, who: e.who, own: !!info.own, name: `${this.name(e.who)}の打球` };
          // the other one hops into the ready stance; a hard ball makes ハル's eyes grow
          (e.who === 'p' ? this.cpu : this.me).split();
          if (e.who === 'p' && e.speed > 15 && this.cpu.visible) this.cpu.show('oh', 0.7);
          if (S.get('hitInfo') && (e.who === 'p' || this.demo || !xr)) this.hud.hit(d);
          if (e.who === 'p') this.lastHitText = `${Math.round(e.speed * 3.6)} km/h · ${Math.round(e.total).toLocaleString()} rpm ${spinLabel(e.top, e.side)} · ${stroke}${info.face === 'edge' ? ' · エッジ' : ''}`;
          else this.lastCpuText = `${Math.round(e.speed * 3.6)} km/h · ${Math.round(e.total).toLocaleString()} rpm ${spinLabel(e.top, e.side)} · ${stroke}`;
          if (e.warn) this.say('サーブの反則', e.warn, 3, GOLD);
          break;
        }
        case 'table':
          this.sound.table(e.x, TABLE.h, e.z, e.vn);
          this.ballView.mark(e.x, e.z, e.side > 0 ? 0x7fffd4 : 0xffd23f);
          break;
        case 'good': if (sim.mode === 'rally') this.onGood(e); break;
        case 'net': this.sound.net(e.x, e.y, e.z, Math.hypot(sim.ball.v.x, sim.ball.v.y, sim.ball.v.z), e.cord); break;
        case 'floor': this.sound.floor(e.x, 0, e.z, e.vn); break;
        case 'barrier': case 'wall': case 'side': this.sound.thud(e.x, e.y ?? 0.5, e.z, e.vn || 2); break;
        case 'toss': this.sound.ui(); break;
        case 'machine': this.sound.thud(0, TABLE.h + 0.2, -TABLE.halfL, 1.5); break;
        case 'point': this.onPoint(e); break;
        case 'score': this.onScore(e); break;
        case 'match': {
          const won = e.winner === 'p', up = won && !this.demo && S.get('level') < 5;
          const yes = xr ? 'A ボタン' : 'Enter';
          this.say(this.demo ? `${this.name(e.winner)}の勝ち！` : won ? 'あなたの勝ち！' : 'ハルの勝ち', this.demo ? 'ありがとうございました' : up ? `もっと強いハルと、もう一戦？　${yes}` : `もう一戦する？　${yes}`, 600, won ? GOLD : ROSE);
          if (!this.demo) this.question(up ? 'up' : 'again', 600);
          this.sound.say(`Game and match, ${won ? 'player' : 'computer'}`);
          this.sound.applause(30); this.sound.cheer(1); this.cheer(1, 3.5);
          this.act(this.cpu, won ? 'clap' : 'joy', won ? 'happy' : 'joy', 1.8, 0.2); this.act(this.me, won ? 'joy' : 'clap', won ? 'joy' : 'happy', 1.6, 0.2);
          this.act(this.cpu, 'bow', 'bow', 1.7, 2.6); this.act(this.me, 'bow', 'bow', 1.7, 2.7);
          break;
        }
        case 'ready':
          // your first serves: how the toss works
          if (e.server === 'p' && xr && sim.mode === 'match' && sim.time > 1 && (this.taught = (this.taught || 0) + 1) <= 2) this.later.push([0.7, () => this.say('あなたのサーブ', 'トリガーを押して離すと、ボールが上がる', 4, MINT)]);
          break;
        default: break;
      }
    }
  }

  /** people on the stands get up */
  cheer(k, secs = 1.6) { if (this.settings.get('crowd') && this.world.crowd) this.world.crowd.up(k, secs); }

  /** the friendly rally: a ball came down on the other half */
  onGood(e) {
    const n = e.n, auto = !!this.sim.bots.p;
    const warmer = this.coach.good(e.who, e.helped);
    this.drawScore();
    this.world.screen.pop(n % 10 === 0 || n === this.coach.best + 1 ? 1 : 0.45);
    this.sound.count(n, e.who === 'p');
    if (e.who === 'p' && !auto) this.input.pulse(this.paddleSide, 0.10 * this.settings.get('haptics'), 10);
    if (warmer) { this.sim.warm(this.coach.warmth); this.say('いい感じ！', this.coach.warmth === 3 ? 'つぎは、左右に出すよ' : 'すこし速くするね', 2.2, MINT); this.cpu.show('happy', 1.6); }
    if (n % 10 === 0) { this.sound.cheer(Math.min(1, n / 40)); this.sound.applause(Math.min(24, 6 + n / 3)); this.cheer(Math.min(1, 0.25 + n / 50), 1.8); this.cpu.show('happy', 1.6); }
    if (n === this.coach.best + 1 && this.coach.best >= 4) { this.sound.chime([988, 1318, 1568, 1976]); this.say('新記録！', 'まだ、つづくよ', 2.2, GOLD); this.cpu.show('joy', 1.0); }
  }
  /** … and it broke off */
  onRallyEnd(e) {
    const S = this.settings, auto = !!this.sim.bots.p, assist = auto ? 0 : S.get('assist');
    const r = this.coach.end(e.why, assist), n = r.count;
    try { localStorage.setItem(RALLY_KEY, JSON.stringify(this.coach.saved)); } catch { /* private mode */ }
    this.sim.warm(this.coach.warmth);
    const yes = this.xr ? 'A ボタン' : 'Enter', ask = auto && r.ask !== 'match' ? null : r.ask;
    let sub = n < 3 ? r.tip || 'ゆっくりで大丈夫' : r.record ? '新記録！' : r.left >= 0 && r.left < 6 && n >= 4 ? `あと ${r.left + 1} 回で新記録` : assist > 0 && r.own >= 4 ? `${r.own} 本は、自分の力だけで入ったよ` : r.tip || 'もう一本！';
    if (e.winner === 'p' && !r.record) sub = 'ハルが返せなかった。ナイスボール！';
    if (r.cooled) sub = 'すこし、ゆっくりにするね';
    if (ask) sub = { less: `手助けをへらしてみる？　${yes}`, more: `手助けをふやす？　${yes}`, match: `つぎは試合にする？　${yes}` }[ask];
    this.say(n < 3 ? 'もう一本！' : `${n} 回！`, sub, ask ? 5 : 2.6, r.record ? GOLD : MINT);
    if (ask) this.question(ask, 5);
    const big = n >= 12 || r.record;
    if (e.winner === 'p') this.act(this.cpu, 'oops', 'sad', 1.5, 0.1);
    else if (big) this.act(this.cpu, 'clap', r.record ? 'joy' : 'happy', 2.0, 0.15);
    else this.act(this.cpu, 'nod', n >= 4 ? 'happy' : 'kind', 1.6, 0.25);
    if (big) {
      const k = Math.min(1, n / 40);
      this.sound.applause(10 + n / 2); this.sound.cheer(k); this.cheer(0.35 + 0.65 * k, 2.2);
      if (r.record) this.sound.chime([784, 988, 1175, 1568]);
    }
    this.drawScore(n);
  }

  onPoint(e) {
    const sim = this.sim, mode = e.mode;
    if (e.let) { this.say('レット', e.reason, 1.6, GOLD); this.sound.say('Let'); return; }
    if (mode === 'rally') { this.onRallyEnd(e); return; }
    if (mode === 'machine' || mode === 'serve') this.drawScore();
    if (mode === 'machine') {
      const st = sim.stats;
      this.say(e.winner === 'p' ? 'イン' : 'ミス', `入った ${st.in} / ${st.in + st.faults}　連続 ${st.streak}（最高 ${st.bestStreak}）`, 1.2, e.winner === 'p' ? '#7fffd4' : '#ffb4a8');
      return;
    }
    if (mode === 'serve') {
      const st = sim.stats;
      const h = sim.lastHuman;
      this.say(e.winner === 'p' ? 'サーブ成功' : 'フォルト', `${e.winner === 'p' ? '' : e.reason + '　'}入った ${st.servesIn} / ${st.servesIn + st.faults}${h ? `　${Math.round(h.speed * 3.6)} km/h ${Math.round(h.total)} rpm` : ''}`, 2, e.winner === 'p' ? '#7fffd4' : '#ffb4a8');
      return;
    }
    const mine = e.winner === 'p', long = e.hits >= 7;
    this.say(`${this.name(e.winner)}の得点`, e.reason, 1.8, mine ? MINT : ROSE);
    // who won it is glad when it was hard work, the other one is annoyed — or claps
    const [won, lost] = mine ? [this.me, this.cpu] : [this.cpu, this.me];
    if (long) this.act(won, 'joy', 'joy', 1.3, 0.1); else this.act(won, mine ? null : 'nod', 'happy', 1.1, 0.15);
    this.act(lost, long && Math.random() < 0.5 ? 'clap' : 'oops', long ? 'happy' : 'sad', 1.4, 0.1);
    if (long || (mine && Math.random() < 0.5)) { this.sound.applause(mine ? 14 : 6); this.cheer(long ? 0.7 : 0.3, 1.4); if (long) this.sound.cheer(0.6); }
  }

  onScore(e) {
    this.drawScore();
    const sc = this.sim.score;
    if (e.game) {
      const won = e.game === 'p';
      if (!e.match) {
        this.say(`${this.name(e.game)}が1ゲームとった`, `ゲームカウント ${sc.games.p}-${sc.games.c}`, 3, GOLD);
        this.sound.say(`Game, ${won ? 'player' : 'computer'}. ${sc.games.p > sc.games.c ? `${sc.games.p} games to ${sc.games.c}` : sc.games.p === sc.games.c ? `${sc.games.p} games all` : `${sc.games.c} games to ${sc.games.p}`}`);
      }
      return;
    }
    const pf = sc.pointFor;
    this.sound.say(e.call.replace('–', ', ').replace(/\b0\b/g, 'love') + (pf ? (pf.match ? ', match point' : ', game point') : ''));
  }

  /** n: the rally that just ended (it stays on the screen until the next ball) */
  drawScore(n = null) {
    const sim = this.sim, sc = sim.score, mode = sim.mode, st = sim.stats, scr = this.world.screen;
    const match = mode === 'match' || mode === 'demo';
    if (mode === 'rally') scr.show({ kind: 'rally', n: n ?? this.coach.count, best: this.coach.best });
    else if (mode === 'match' || mode === 'demo') {
      scr.show({
        kind: 'score', title: sc.over ? 'SPIN TABLE OPEN · FINAL' : `SPIN TABLE OPEN · GAME ${sc.gameNo}`, p: this.demo ? 'NAGI' : 'YOU', c: this.demo ? 'HARU' : `HARU  Lv ${this.level}`,
        points: sc.over ? sc.history[sc.history.length - 1] : sc.points, games: sc.games, server: sc.over ? null : sc.server, note: sc.history.map((g) => `${g.p}-${g.c}`).join('   '),
      });
    } else {
      const ok = mode === 'machine' ? st.in : st.servesIn;
      scr.show({ kind: 'score', title: mode === 'machine' ? 'BALL MACHINE' : 'SERVE PRACTICE', p: 'IN', c: 'MISS', points: { p: ok, c: st.faults }, games: { p: '', c: '' }, server: null, note: '' });
    }
    this.world.flip.set(match ? sc.points : { p: 0, c: 0 }, match ? sc.games : { p: 0, c: 0 });
  }

  visuals(dt) {
    const sim = this.sim, xr = this.xr;
    if (!sim) return;
    const b = sim.ball;
    // before a toss the ball rests on a hand
    const inHand = !sim.live && (sim.phase === 'wait' || sim.phase === 'botServe') ? sim.holder : null;
    const showBall = sim.live || sim.holder === 'p' || inHand === 'c' || (sim.holder === 'machine' && sim.live);
    this.ballView.update(b, dt, showBall && b.p.y > -1);
    this.cpu.update(sim.bots.c, sim.time, dt, b.p, inHand === 'c' ? b.p : null, this.gaze(this.cpu));
    const pcOrDemo = !!sim.bots.p;
    this.me.setVisible(pcOrDemo);
    if (pcOrDemo) this.me.update(sim.bots.p, sim.time, dt, b.p, inHand === 'p' ? b.p : null, this.gaze(this.me));
    if (this.myPaddle.userData.tick) this.myPaddle.userData.tick(dt);
    if (!xr || this.demo) this.myPaddle.visible = false;
    this.hud.tick(dt);
    this.world.tick(dt);
    // the wrist panel (VR)
    if (xr && !this.demo) {
      const oh = this.input.hands[this.offSide];
      const S = this.settings, sc = sim.score;
      const lines = [];
      if (sim.mode === 'match') lines.push(`${sc.points.p} - ${sc.points.c}　ゲーム ${sc.games.p}-${sc.games.c}　${sc.server === 'p' ? 'サーブ：あなた'  : 'サーブ：ハル'}`);
      else lines.push({ rally: `ラリー ${this.coach.count} 回（さいこう ${this.coach.best}）　手助け ${helpName(S.get('assist'))}`, machine: `入った ${sim.stats.in} / ${sim.stats.in + sim.stats.faults}`, serve: `サーブ ${sim.stats.servesIn} / ${sim.stats.servesIn + sim.stats.faults}` }[sim.mode]);
      if (this.adjustShow > 0) { this.adjustShow -= dt; lines.push(`ラケット角度 上下 ${S.get('gripTilt')}°・ひねり ${S.get('gripRoll')}°`); }
      else lines.push(this.lastHitText || '打球の速さ・回転がここに出ます');
      if (sim.holder === 'p' && sim.phase === 'serveWait') lines.push('トリガーを押して離す → トス（A/X：自動）');
      else lines.push('B/Y：メニュー　スティック押し込み1秒：位置リセット');
      this.hud.setWrist(lines, oh.tracked ? oh.grip : null, this.camera.getWorldPosition(V()));
    } else this.hud.setWrist([], null);
    this.sound.setListener(this.camera);
    if (this.onHud && !xr) this.onHud(this.pcLines());
    if (this.onAsk) this.onAsk(!xr && this.ask ? this.ask.kind : null);
  }

  /** what a player looks at: the ball while it is in play, the other one's eyes between the points */
  gaze(a) {
    const g = a.gazeAt || (a.gazeAt = { at: V(), onBall: false }), o = a === this.cpu ? this.me : this.cpu;
    if (o.visible) g.at.copy(o.B.head.position); else this.camera.getWorldPosition(g.at);
    g.onBall = this.sim.live && this.sim.phase === 'play' || this.sim.phase === 'machine';
    return g;
  }

  pcLines() {
    const sim = this.sim, sc = sim.score;
    const head = sim.mode === 'match' || sim.mode === 'demo'
      ? `${this.name('p')} ${sc.points.p} - ${sc.points.c} ハル　（ゲーム ${sc.games.p}-${sc.games.c}・サーブ：${this.name(sc.server)}）`
      : { rally: `ラリー：${this.coach.count} 回（さいこう ${this.coach.best}）`, machine: `球出し：入った ${sim.stats.in} / ${sim.stats.in + sim.stats.faults}`, serve: `サーブ練習：${sim.stats.servesIn} / ${sim.stats.servesIn + sim.stats.faults}` }[sim.mode];
    const lines = [head];
    if (this.lastHitText) lines.push(`${this.name('p')}：${this.lastHitText}`);
    if (this.lastCpuText) lines.push(`ハル：${this.lastCpuText}`);
    if (!this.demo) {
      const shot = { drive: 'ドライブ', push: 'ツッツキ', loop: 'ループ', smash: 'スマッシュ', block: 'ブロック' }[this.pcShot] || 'おまかせ';
      lines.push(this.touch ? 'タップした所へ、体の動きは自動で打ちます' : `次の打ち方：${shot}　（クリック ドライブ・右クリック ツッツキ・L ループ・Space スマッシュ・B ブロック・A おまかせ。マウスの位置が狙う所）`);
    } else lines.push('デモ：ハルとナギの試合（クリックで音が出ます）');
    return lines;
  }

  /** the PC / demo camera: behind and above your side */
  pcCamera(dt) {
    const sim = this.sim;
    if (!sim || this.xr) return;
    const body = sim.bots.p ? sim.bots.p.body : { x: 0, z: TABLE.halfL + 0.6 };
    const k = Math.min(1, dt * 3);
    if (this.tvCamera) {
      // a broadcast view from the stands' corner
      this.camera.position.lerp(V(2.15, 1.95, 3.35), k);
      this.camTarget = (this.camTarget || V(0, 0.8, 0)).lerp(V(-0.30, 1.14, -0.7), k);
    } else {
      // over your left shoulder: the table and your paddle side stay in view
      this.camera.position.lerp(V(body.x - 0.8 * Math.min(1, this.camera.aspect), 2.4, body.z + 1.8), k);
      this.camTarget = (this.camTarget || V(0, 1.2, -0.9)).lerp(V(body.x * 0.2 + 0.05, 1.24, -0.9), k);
    }
    this.camera.lookAt(this.camTarget);
  }
}

export { RPS };
