// js/game.js — the session in the browser: your racket and free hand, serving tosses, movement, the CPU's
// avatar, the boards and the sounds, around the rendering-free Sim.
import * as THREE from 'three';
import { Sim } from './sim.js';
import { World } from './world.js';
import { BallView } from './ballview.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';
import { Avatar } from './avatar.js';
import { RacketBody, buildRacketMesh } from './racket.js';
import { Player } from './player.js';
import { DesktopSwing } from './desktop.js';
import { VrMenu } from './vrmenu.js';
import { assistShot, helpShot } from './solver.js';
import { COURT, speed as vlen } from './physics.js';
import { SERVE_CONTACT, SERVE_FRONT } from './ai.js';
import { FirstPersonArms } from './fparms.js';
import { racketMount } from './arm.js';
import { HitFx } from './hitfx.js';
import { Guide, Learned, MOVE_HINT } from './guide.js';

const SERVE_LEAD = 0.08;                // s: the serve's right moment to click lies a little before the swing must start (room to be late)
const THROAT = 0.26, HANDLE = 0.095;    // m along the shaft from the racket hand: the throat, the second grip

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q1 = new THREE.Quaternion();
const _guide = { off: '左', move: '', key: 'step' };

const MODE_JA = { match: '試合', rally: 'ラリー練習', machine: '球出し', serve: 'サーブ練習' };
const MOVE_JA = { step: '足踏み・腕振り', auto: '自動', dpad: '十字キー' };

export class Game {
  constructor({ renderer, scene, camera, rig, settings, input, demo, seed }) {
    Object.assign(this, { renderer, scene, camera, rig, settings, input });
    this.demo = !!demo;
    this.world = new World(scene);
    this.ballView = new BallView(scene);
    this.fx = new HitFx(scene);
    this.guide = new Guide(scene);
    this.learned = new Learned();
    this.hud = new Hud(scene);
    this.sound = new Sound(settings);
    this.sim = new Sim({ get: (k) => settings.get(k), seed, bot: this.demo });
    this.player = new Player(rig, camera, settings);
    this.desktop = new DesktopSwing();
    // the CPU and (on PC / demo) you, seen from behind
    this.cpuAvatar = new Avatar({ shirt: 0xc0392b, racket: 0x8e1b1b });
    scene.add(this.cpuAvatar.root);
    this.meAvatar = new Avatar({ shirt: 0x1f4e8c, shorts: 0xf4f6f8, cap: 0xf4f6f8, racket: 0x1e2a44, skin: 0xd7a07a });
    scene.add(this.meAvatar.root);
    // your racket in VR + collision body
    this.racketMesh = buildRacketMesh();
    scene.add(this.racketMesh);
    this.racket = new RacketBody();
    // your arms in VR, and the wrist panel on the free arm
    this.fpArms = new FirstPersonArms(scene);
    scene.add(this.hud.wrist.mesh);
    this.hud.wrist.mesh.visible = false;
    this.openUntil = 0;
    this.lookT = 0;            // how long you have been looking at your wrist
    this.holdT = 0;            // how long you have been standing with the ball
    this.armUp = -1;           // PC: the tossing arm on its way up (0 … 1)
    // ball machine
    this.machine = this.buildMachine();
    scene.add(this.machine);
    // aim marker (PC)
    this.aimMark = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.32, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
    this.aimMark.rotation.x = -Math.PI / 2; this.aimMark.position.y = 0.01;
    scene.add(this.aimMark);
    // when to click / tap (PC, phone): a ring closing on the place where you will meet the ball
    this.cue = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0x7fffd4, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    this.cueDot = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.15, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false, toneMapped: false }));
    this.cue.renderOrder = this.cueDot.renderOrder = 13;
    this.cue.visible = this.cueDot.visible = false;
    scene.add(this.cue, this.cueDot);
    // comfort: vignette and fade (on the camera)
    this.vignette = this.buildVignette();
    camera.add(this.vignette);
    this.fade = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false }));
    this.fade.renderOrder = 100;
    camera.add(this.fade);
    this.fadeT = 0;
    this.menu = new VrMenu(scene, settings, {
      resume: () => this.closeMenu(),
      restart: () => { this.menu.hide(); this.paused = false; this.start(); },
      recenter: () => this.player.recenter(),
    });
    this.paused = false;
    this.time = 0;
    this.toss = { holding: false, hist: [] };
    this.tip = '';
    this.lastInfo = '';
    this.excite = 0;
    this.stickHold = 0;
    this.started = false;
    this.errors = [];
    settings.onChange((k) => {
      if (k === 'surface') this.world.setSurface(settings.get('surface'));
      if (k === 'racketAngle' || k === 'racketRoll' || k === 'hand') this.calib = null;
    });
    this.world.setSurface(settings.get('surface'));
    this.events = [];       // for tests: everything the sim said
    this.titlePose();
  }

  /** behind the start page: you about to serve, the CPU waiting */
  titlePose() {
    this.cpuAvatar.update(0, { x: -1.4, z: -12.6, yaw: 0, vx: 0, vz: 0, swing: { kind: 'ready', u: 0 } });
    this.meAvatar.update(0, { x: 1.5, z: 8.6, yaw: Math.PI, vx: 0, vz: 0, swing: { kind: 'serve', u: -1, toss: 1 }, look: { x: 1.75, y: 3.1, z: 8.2 } });
    Object.assign(this.sim.ball.p, { x: 1.62, y: 2.75, z: 8.25 });
    this.ballView.update(this.sim.ball, 0, false);
    this.racketMesh.visible = false;
  }

  buildMachine() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.75), new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5 }));
    body.position.y = 0.5; g.add(body);
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.25, 0.35, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.4, side: THREE.DoubleSide }));
    hopper.position.y = 1.0; g.add(hopper);
    const balls = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd7ec3a, roughness: 0.9 }));
    balls.position.y = 0.95; balls.scale.y = 0.35; g.add(balls);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12), body.material);
    nozzle.rotation.x = Math.PI / 2; nozzle.position.set(0, 1.0, 0.35); g.add(nozzle);
    for (const x of [-0.25, 0.25]) for (const z of [-0.3, 0.3]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12), body.material); w.rotation.z = Math.PI / 2; w.position.set(x, 0.08, z); g.add(w); }
    g.position.set(0, 0, -(COURT.halfLen + 0.55));
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.visible = false;
    return g;
  }
  buildVignette() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 40, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    m.position.z = -0.2;
    m.renderOrder = 99;
    return m;
  }

  get xr() { return this.renderer.xr.isPresenting; }
  get touch() { return this.input.touch && !this.xr; }
  /** still in the first serves and rallies? (PC and phone: the big line of help) */
  get newcomer() { return !this.demo && this.started && !this.paused && this.sim.phase !== 'between' && (this.sim.holder === 'p' || this.sim.judge.phase === 'toss' ? this.learned.get('serve') < 3 : this.sim.phase === 'play' && this.learned.get('move') < 4); }

  start() {
    this.started = true;
    this.paused = false;
    const mode = this.settings.get('mode');
    this.mode = mode;
    this.ballView.clearMarks();
    this.cpuAvatar.root.visible = mode === 'match' || mode === 'rally';
    this.machine.visible = mode === 'machine';
    this.player.touch = this.touch;
    // the first time in VR, wait with the first ball until the board in front of you is read
    const wait = this.xr && !this.demo && (mode === 'rally' || mode === 'machine') && this.learned.get('move') < 1;
    this.sim.start(mode, wait ? 4 : 0.6);
    this.holdT = 0; this.miss = null;
    this.hud.showCall(MODE_JA[mode], MOVE_JA[this.player.moveMode] + 'で移動', '#7fffd4', 2.4);
    this.player.reactUntil = 0;
  }

  openMenu() {
    if (this.xr) { this.menu.show(this.camera); this.paused = true; }
    else if (this.onPcMenu) this.onPcMenu(true);
  }
  closeMenu() {
    const restart = this.menu.hide();
    this.paused = false;
    if (restart || this.sim.phase === 'over') this.start();
  }

  /**
   * the racket's rotation in the racket hand's grip frame (the controller's grip space = the hand): the shaft at
   * `racketAngle` from the forearm line, the strings' normal through the palm, turned by `racketRoll`
   */
  calibQuat() {
    if (this.calib) return this.calib;
    const left = this.settings.get('hand') === 'left';
    this.calib = racketMount(left ? 'L' : 'R', this.settings.get('racketAngle'), this.settings.get('racketRoll'));
    // the free hand taking the racket (two-handed backhand / the throat): its palm on the other face
    this.calibOff = racketMount(left ? 'R' : 'L', this.settings.get('racketAngle'), 180);
    return this.calib;
  }

  frame(dt) {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.lastDt = dt;
    const input = this.input, S = this.settings, sim = this.sim, xr = this.xr;
    input.update();
    const handKey = S.get('hand') === 'left' ? 'left' : 'right';
    const offKey = handKey === 'left' ? 'right' : 'left';
    const rh = input.hands[handKey], oh = input.hands[offKey];
    // menu (B / Y), recenter (hold a stick 1 s)
    if (xr && (input.hands.left.pressed.b || input.hands.right.pressed.b)) { if (this.menu.open) this.closeMenu(); else this.openMenu(); }
    if (!xr && (input.keyHit('Escape') || input.keyHit('KeyM'))) this.openMenu();
    if (xr && (input.hands.left.stickPress || input.hands.right.stickPress)) { this.stickHold += dt; if (this.stickHold > 1 && this.stickHold - dt <= 1) { this.player.recenter(); this.hud.showCall('向きをリセット', '', '#7fffd4', 1.2); } } else this.stickHold = 0;
    if (this.menu.open) this.menu.update(input);
    if (!this.started) { input.endFrame(); return; }
    const paused = this.paused || this.menu.open;

    // ── movement ──
    if (!paused) {
      if (this.demo) {
        const b = sim.bot.s;
        this.rig.position.set(b.x, 0, b.z);
        Object.assign(this.player.body, b);
        this.rig.updateMatrixWorld(true);
      } else {
        this.player.update(dt, sim, input, xr);
        Object.assign(sim.body, this.player.body);
      }
    }

    // ── your racket ──
    const plan = sim.playerPlan;
    const serving = sim.holder === 'p' || (sim.judge.phase === 'toss' && sim.judge.server === 'p');
    const hs = S.get('hand') === 'left' ? -1 : 1;
    let racketVisible = true;
    if (xr && !this.demo) {
      this.racket.enabled = rh.tracked;
      racketVisible = rh.tracked;
      if (rh.tracked) {
        const q = rh.grip.quaternion.clone().multiply(this.calibQuat());
        this.racket.setPose(rh.grip.position, q, dt);
        this.racketMesh.position.copy(rh.grip.position); this.racketMesh.quaternion.copy(q);
      }
      this.meAvatar.root.visible = false;
    } else {
      // PC / demo: a scripted stroke along the real path; the demo bot's strokes are drawn only
      if (!this.demo && !paused) {
        const aim = this.desktop.aimFrom(input.mouse.x, (input.mouse.y + 1) / 2, serving ? sim.serveCourt : null);
        this.aimMark.position.x = aim.x; this.aimMark.position.z = aim.z;
        const slice = input.mouse.clicked[2] || input.keyHit('KeyK');
        const click = input.mouse.clicked[0] || slice || input.keyHit('KeyJ');
        if (sim.holder === 'p') {
          // the arm goes up first, then the ball leaves the hand
          if ((click || input.keyHit('Space')) && sim.phase === 'serve-p' && this.armUp < 0) this.armUp = 0;
          if (this.armUp >= 0 && (this.armUp += dt / 0.3) >= 1) { this.armUp = -1; this.pcToss(); }
        } else { this.armUp = -1; if (click) this.pcSwing(plan, serving, slice); }
        if (plan) this.desktop.follow(plan, plan.tAbs - sim.time);
        if (this.autoSwing) this.autoStroke(plan, serving);
      }
      this.aimMark.visible = !this.demo && !xr;
      this.updateCue(plan, serving);
      const body = this.player.body;
      // the take-back starts about a second before the contact
      const prep = plan ? Math.min(1, Math.max(0, (1.0 - (plan.tAbs - sim.time)) / 0.55)) : 0;
      const pose = this.desktop.update(paused ? 0 : dt, body, plan, hs, serving && !this.desktop.busy, prep);
      this.racket.enabled = !this.demo;
      this.racket.setPose(pose.p, pose.q, Math.max(dt, 1e-3));
      this.racketMesh.position.copy(pose.p); this.racketMesh.quaternion.copy(pose.q);
      racketVisible = false;
      // you, seen from behind
      this.meAvatar.root.visible = true;
      this.meAvatar.root.scale.x = hs;
      let sw;
      if (this.demo) sw = sim.bot.swingState();
      else if (this.desktop.state) {
        const st = this.desktop.state, u = this.desktop.u();
        sw = st.kind === 'serve' ? { kind: 'serve', u, toss: 1 } : { kind: st.kind, u, cH: st.cH, slice: st.slice };
      } else if (serving) sw = { kind: 'serve', u: -1, toss: sim.holder !== 'p' ? 1 : Math.max(0, this.armUp) };
      else if (plan) sw = { kind: plan.wing, u: -1, cH: plan.c.y, volley: plan.volley, prep };
      else sw = { kind: 'ready', u: 0 };
      this.meAvatar.update(paused ? 0 : dt, { x: body.x, z: body.z, yaw: Math.PI, vx: body.vx, vz: body.vz, swing: sw, look: sim.live ? sim.ball.p : null });
    }
    if (xr) this.cue.visible = this.cueDot.visible = this.aimMark.visible = false;
    this.racketMesh.visible = racketVisible;
    if (!paused) this.racket.cooldown = Math.max(0, this.racket.cooldown - dt);

    // ── your arms, the free hand & the serve toss (VR) ──
    if (xr && !this.demo) this.updateArms(rh, oh, handKey, offKey, paused);
    else { this.fpArms.hide(); this.hud.wrist.mesh.visible = false; }
    if (sim.holder === 'p') {
      // the ball sits in your free hand (VR) or in front of you (PC)
      if (xr && oh.tracked && this.fpArms.arms[offKey].group.visible) {
        const p = this.fpArms.arms[offKey].ballPoint(new THREE.Vector3());
        Object.assign(sim.ball.p, { x: p.x, y: p.y, z: p.z });
      } else {
        const b = this.player.body, av = this.meAvatar;
        if (av.root.visible) { const p = av.root.localToWorld(av.armL.ballPoint(_v1)); Object.assign(sim.ball.p, { x: p.x, y: p.y, z: p.z }); }
        else Object.assign(sim.ball.p, { x: b.x - hs * 0.25, y: 1.0, z: b.z - 0.3 });
      }
      sim.ball.v.x = sim.ball.v.y = sim.ball.v.z = 0;
    }
    // demo bot / PC: tips
    this.tip = this.makeTip(serving);

    // ── the sim ──
    if (!paused) {
      const hooks = this.racket.enabled ? {
        racket: (b0, b1, a0, a1) => this.racket.sweep(new THREE.Vector3(b0.x, b0.y, b0.z), new THREE.Vector3(b1.x, b1.y, b1.z), a0, a1),
        impact: (ball, hit) => this.impact(ball, hit, rh),
      } : {};
      this.racket.power = S.get('swingPower');
      this.racket.forgive = xr ? S.get('assist') * 0.045 : 0;
      try { sim.update(dt, hooks); } catch (e) { this.errors.push(String(e && e.stack || e)); console.error(e); }
    }
    for (const e of sim.events) this.onEvent(e);
    sim.events.length = 0;

    // ── visuals ──
    const ballShown = sim.live || sim.holder === 'p';
    this.ballView.setVisible(ballShown);
    if (ballShown) this.ballView.update(sim.ball, paused ? 0 : dt, S.get('trail') && sim.live);
    this.ballView.tickMarks(dt);
    const cpu = sim.cpu;
    if (this.cpuAvatar.root.visible) {
      this.cpuAvatar.update(paused ? 0 : dt, { x: cpu.s.x, z: cpu.s.z, yaw: 0, vx: cpu.s.vx, vz: cpu.s.vz, swing: cpu.swingState(), look: sim.live ? sim.ball.p : null });
      if (sim.holder === 'c') {
        // the CPU holds the ball for its serve until it tosses it
        const p = this.cpuAvatar.root.localToWorld(this.cpuAvatar.armL.ballPoint(new THREE.Vector3()));
        Object.assign(sim.ball.p, { x: p.x, y: p.y, z: p.z });
        this.ballView.setVisible(true);
        this.ballView.update(sim.ball, 0, false);
      }
    }
    const tg = this.player.target;
    const dpad = this.player.moveMode === 'dpad';
    const showT = S.get('showTarget') && tg && !dpad && !this.demo && sim.phase === 'play';
    this.ballView.showTarget(tg ? tg.x : 0, tg ? tg.z : 0, !!(showT || (S.get('showTarget') && dpad && plan && sim.phase === 'play')), this.time, !plan || plan.reachable);
    if (plan && dpad && S.get('showTarget')) this.ballView.target.position.set(plan.stance.x, 0.01, plan.stance.z);
    const bounce = plan && plan.bounce;
    this.ballView.showBounce(bounce ? bounce.x : 0, bounce ? bounce.z : 0, !!(S.get('showBounce') && bounce && sim.phase === 'play'));
    this.hud.tick(dt);
    this.fx.update(paused ? 0 : dt, this.renderer.domElement.height * (xr ? 0.9 : 1.1));
    if (!this.demo) this.updateGuide(paused ? 0 : dt, xr && !this.menu.open);
    this.updateBoards();
    // vignette while moved artificially; fade for repositioning
    const vig = xr ? S.get('vignette') * Math.min(1, this.player.speed / 2.2) : 0;
    this.vignette.material.opacity += (vig - this.vignette.material.opacity) * Math.min(1, dt * 10);
    this.vignette.visible = this.vignette.material.opacity > 0.01;
    if (this.fadeT > 0) { this.fadeT -= dt; this.fade.material.opacity = Math.min(1, this.fadeT / 0.25); }
    this.fade.visible = this.fade.material.opacity > 0.01 && this.fadeT > 0;
    this.excite *= Math.exp(-dt / 1.5);
    this.world.update(this.time, this.excite);
    this.sound.setListener(this.camera);
    // PC camera: behind you
    if (!xr) this.pcCamera(dt);
    input.stickArea = dpad && this.touch;
    input.endFrame();
  }

  /**
   * VR: both arms on the controllers. The racket hand grips; the free hand holds the ball for the serve (press
   * and release its trigger to toss — it opens), takes the handle when you bring it there (two-handed backhand)
   * or cradles the throat (ready position), and otherwise relaxes; a fist while its trigger is held.
   */
  updateArms(rh, oh, handKey, offKey, paused) {
    const sim = this.sim;
    if (oh.tracked) {
      const hist = this.toss.hist;
      hist.push({ t: this.time, p: oh.grip.position.clone() });
      while (hist.length > 8) hist.shift();
      if (sim.holder === 'p' && !paused) {
        if (oh.pressed.trigger || oh.pressed.squeeze) this.toss.holding = true;
        if (this.toss.holding && (oh.released.trigger || oh.released.squeeze)) { this.toss.holding = false; this.vrToss(oh); this.openUntil = this.time + 0.7; }
      }
    }
    const hands = { left: null, right: null };
    if (rh.tracked) hands[handKey] = { pos: rh.grip.position, quat: rh.grip.quaternion, pose: 'grip' };
    if (oh.tracked) {
      let pos = oh.grip.position, quat = oh.grip.quaternion, pose;
      if (sim.holder === 'p') pose = 'ball';
      else if (this.time < this.openUntil) pose = 'open';
      else {
        pose = oh.trigger > 0.6 || oh.squeeze > 0.6 ? 'grip' : 'relaxed';
        // near the racket: take the handle above the racket hand, or cradle the throat
        if (rh.tracked && this.racketMesh.visible) {
          this.calibQuat();
          const shaft = new THREE.Vector3(0, 1, 0).applyQuaternion(this.racketMesh.quaternion);
          const handle = this.racketMesh.position.clone().addScaledVector(shaft, HANDLE);
          const throat = this.racketMesh.position.clone().addScaledVector(shaft, THROAT);
          const qOff = this.racketMesh.quaternion.clone().multiply(this.calibOff.clone().invert());
          if (oh.grip.position.distanceTo(handle) < 0.09) { pos = handle; quat = qOff; pose = 'grip'; }
          else if (oh.grip.position.distanceTo(throat) < 0.1) { pos = throat; quat = qOff; pose = 'throat'; }
        }
      }
      hands[offKey] = { pos, quat, pose };
    }
    this.fpArms.update(paused ? 0.016 : this.lastDt || 0.016, this.camera, hands);
    // the panel on the free wrist comes up like a watch: when you look at it for a moment
    const arm = this.fpArms.arms[offKey];
    const w = this.hud.wrist.mesh;
    let look = false;
    if (hands[offKey] && hands[offKey].pos === oh.grip.position) {
      const eye = this.camera.getWorldPosition(_v1), to = _v2.copy(arm.W).sub(eye), d = to.length();
      this.camera.getWorldDirection(_v3);
      look = d < 0.75 && to.dot(_v3) / d > (this.lookT > 0.2 ? 0.9 : 0.955) && !sim.live;
      w.position.copy(arm.W).addScaledVector(_v3.copy(eye).sub(arm.W).normalize(), 0.07);
      w.position.y += 0.05;
      w.lookAt(eye);
    }
    this.lookT = Math.max(0, Math.min(0.5, this.lookT + (look ? 1 : -2.5) * (this.lastDt || 0)));
    w.material.opacity = Math.min(1, Math.max(0, (this.lookT - 0.25) / 0.2));
    w.visible = w.material.opacity > 0.01;
  }

  /** VR: the board with the pictures, for the first serves and the first balls */
  updateGuide(dt, on) {
    const sim = this.sim, L = this.learned;
    const holding = sim.holder === 'p' && sim.phase === 'serve-p';
    this.holdT = holding ? this.holdT + dt : 0;
    let kind = null;
    if (on) {
      if (holding && (L.get('serve') < 3 || this.holdT > 9)) kind = 'toss';
      else if (sim.judge.phase === 'toss' && sim.judge.server === 'p' && sim.live && L.get('serve') < 3) kind = 'hit';
      else if (!sim.live && L.get('move') < 2 && (sim.phase === 'serve-c' || (sim.phase === 'between' && (sim.mode === 'rally' || sim.mode === 'machine') && !sim.stats.shots))) kind = 'move';
    }
    const m = this.player.moveMode;
    _guide.off = this.settings.get('hand') === 'left' ? '右' : '左'; _guide.move = MOVE_HINT[m]; _guide.key = m;
    this.guide.update(dt, kind, this.camera, this.player.body, _guide);
  }

  /** PC / phone: a click during a rally or a serve. It takes the ball if the moment is about right */
  pcSwing(plan, serving, slice) {
    const sim = this.sim, d = this.desktop;
    if (d.state && this.time > 0 && d.time - d.state.t0 < d.state.cfg.back + 0.12) return;      // already swinging
    if (serving) {
      const tIn = this.serveIn();
      const late = d.backswing('serve') + SERVE_LEAD - tIn;
      const ok = tIn > 0.02;
      d.start('drive', 'fh', SERVE_CONTACT, true, ok ? tIn : null, false, ok ? late : 0);
      return;
    }
    const kind = slice ? 'slice' : 'drive';
    const tIn = plan && sim.phase === 'play' ? plan.tAbs - sim.time : -1;
    const late = d.backswing(kind) - tIn;
    if (tIn > 0.05 && late > -0.45) d.start(kind, plan.wing, plan.c.y, false, tIn, !!plan.volley, late, plan.flight);
    else d.start(kind, plan ? plan.wing : 'fh', plan ? plan.c.y : 0.95, false, null, !!(plan && plan.volley));
  }
  /** seconds until the tossed ball has come down to the contact height (< 0: too late) */
  serveIn() {
    const b = this.sim.ball, h = b.p.y - SERVE_CONTACT, q = b.v.y * b.v.y + 2 * 9.81 * h;
    return q <= 0 ? -1 : (b.v.y + Math.sqrt(q)) / 9.81;
  }
  /** the closing ring: full size half a second early, on the dot at the right moment */
  updateCue(plan, serving) {
    const sim = this.sim, d = this.desktop;
    let on = false, tTap = 0;
    if (!this.demo && !this.autoSwing && !d.state) {
      const b = this.player.body, hs = this.settings.get('hand') === 'left' ? -1 : 1;
      if (serving && sim.live && sim.holder !== 'p') {
        tTap = this.serveIn() - d.backswing('serve') - SERVE_LEAD; on = tTap > -0.16 && tTap < 0.6;
        this.cue.position.set(b.x + hs * 0.2, SERVE_CONTACT, b.z - SERVE_FRONT);
      } else if (plan && sim.phase === 'play' && sim.lastFrom === 'c') {
        tTap = plan.tAbs - sim.time - d.backswing('drive'); on = tTap > -0.16 && tTap < 0.6;
        this.cue.position.set(plan.c.x, plan.c.y, plan.c.z);
      }
    }
    this.cue.visible = this.cueDot.visible = on;
    if (!on) return;
    const near = Math.abs(tTap) < 0.07;
    this.cueDot.position.copy(this.cue.position);
    this.cue.quaternion.copy(this.camera.getWorldQuaternion(_q1)); this.cueDot.quaternion.copy(_q1);
    this.cue.scale.setScalar(0.15 + Math.max(0, tTap) * 1.5);
    this.cue.material.color.setHex(near ? 0xffe27a : tTap < 0 ? 0xffa070 : 0x7fffd4);
    this.cue.material.opacity = Math.min(1, (0.6 - tTap) / 0.15);
  }

  pcCamera(dt) {
    const b = this.player.body;
    const cam = this.camera;
    if (this.camOverride) {
      // tests / screenshots: a fixed world camera
      const o = this.camOverride;
      cam.position.copy(this.rig.worldToLocal(new THREE.Vector3(...o.pos)));
      cam.lookAt(new THREE.Vector3(...o.look));
      return;
    }
    // the camera sits in the rig at the body; offset behind and above, looking down the court
    const want = new THREE.Vector3(b.x * 0.75, 2.55, b.z + 3.6);
    const local = this.rig.worldToLocal(want.clone());
    if (!this.camInit) { cam.position.copy(local); this.camInit = true; }
    cam.position.lerp(local, 1 - Math.exp(-dt / 0.12));
    const look = new THREE.Vector3(b.x * 0.4, 0.9, b.z - 9);
    cam.lookAt(look);
  }

  /** PC helper (and the tests): toss and swing by themselves at the right moment */
  autoStroke(plan, serving) {
    const sim = this.sim, d = this.desktop;
    if (d.state) return;
    if (sim.holder === 'p' && (sim.phase === 'serve-p')) { if (!this._autoTossT || this.time - this._autoTossT > 1.2) { this._autoTossT = this.time; this.pcToss(); } return; }
    if (serving && sim.live && sim.holder !== 'p') {
      const b = sim.ball;
      if (b.v.y < 0) {
        const tIn = (b.p.y - SERVE_CONTACT) / -b.v.y;
        if (tIn <= d.backswing('serve')) d.start('drive', 'fh', SERVE_CONTACT, true, tIn);
      }
      return;
    }
    if (plan && sim.phase === 'play') {
      const tIn = plan.tAbs - sim.time;
      if (tIn <= d.backswing('drive') && tIn > -0.05) d.start('drive', plan.wing, plan.c.y, false, tIn, plan.volley);
    }
  }

  pcToss() {
    const b = this.player.body;
    const hs = this.settings.get('hand') === 'left' ? -1 : 1;
    const rel = 1.95, peak = SERVE_CONTACT + 0.3;
    const p = { x: b.x + hs * 0.2, y: rel, z: b.z - SERVE_FRONT };
    this.sim.toss(p, { x: 0, y: Math.sqrt(2 * 9.81 * (peak - rel)), z: 0 });
  }
  vrToss(oh) {
    const S = this.settings;
    const p = new THREE.Vector3(this.sim.ball.p.x, this.sim.ball.p.y, this.sim.ball.p.z);   // from the hand that held it
    let v;
    if (S.get('tossAssist')) {
      v = { x: 0, y: Math.sqrt(2 * 9.81 * S.get('tossHeight')), z: -0.15 };
    } else {
      const h = this.toss.hist;
      const a = h[Math.max(0, h.length - 4)], b = h[h.length - 1];
      const dtt = Math.max(1e-3, b.t - a.t);
      v = { x: (b.p.x - a.p.x) / dtt, y: (b.p.y - a.p.y) / dtt, z: (b.p.z - a.p.z) / dtt };
    }
    this.sim.toss({ x: p.x, y: p.y, z: p.z }, v);
  }

  /** your strings met the ball: physics, then the assist, what you see and what you feel */
  impact(ball, hit, rh) {
    const info = this.racket.impact(ball, hit);
    const S = this.settings, sim = this.sim, surf = sim.surf;
    const pc = !this.xr;
    const serving = sim.judge.phase === 'toss';
    const hs = S.get('hand') === 'left' ? -1 : 1;
    this.miss = null;
    if (pc) {
      // the mouse aims (it can't tilt the face); the moment of the click decides how well it goes there: early pulls
      // the ball across, late leaves it behind, and both cost pace
      const st = this.desktop.state, late = st ? st.late : 0;
      const e = Math.min(1, Math.max(0, (Math.abs(late) - 0.06) / 0.32));
      const wing = st && st.kind === 'bh' ? -1 : 1;
      const T = { x: this.desktop.aim.x + Math.sign(late) * hs * wing * e * (serving ? 1.5 : 2.6), z: this.desktop.aim.z };
      if (serving) T.z += late < 0 ? -1.4 * e : 0.8 * e; else T.z += 2.2 * e;
      const pace = 1.04 - 0.24 * e;
      ball.v.x *= pace; ball.v.y *= pace; ball.v.z *= pace;
      if (vlen(ball.v) > 4) assistShot(ball, T, serving ? 1 : 0.95, surf, true);
      info.sweet = Math.min(info.sweet, 1 - 0.85 * e);
      if (e > 0.25) this.miss = late < 0 ? '少し早かった' : '少し遅かった';
    } else {
      const n = this.racket.normal;       // the face at the hit, out toward the net
      const r = helpShot(ball, S.get('assist'), surf, serving ? sim.serveCourt : null);
      // what to try next time, said only if the ball does go out
      if (info.frame) this.miss = 'フレームに当たった';
      else if (r.why === 'long') this.miss = n.y > 0.12 ? '面が上を向いてた' : 'もう少し やさしく';
      else if (r.why === 'net') this.miss = n.y < -0.2 ? '面が下を向いてた' : info.racketSpeed < 7 ? 'もう少し 強く' : '下から上へ 振ってみて';
      else if (r.why === 'wide' && !serving) {
        const fh = (ball.p.x - this.player.body.x) * hs > 0;
        this.miss = (ball.v.x * hs < 0) === fh ? '振るのが 少し早い' : '振るのが 少し遅い';
      }
    }
    const k = Math.min(1, vlen(ball.v) / 38);
    this.fx.hit(0, ball.p, ball.v, k, info.sweet, info.frame, pc);
    this.ballView.squeeze(this.racket.normal, k);
    this.ballView.flight(info.frame ? 0 : info.sweet * k);
    // haptics: stronger and longer off the sweet spot and on the frame
    const hap = S.get('haptics');
    if (hap > 0 && this.xr) {
      const strength = Math.min(1, 0.3 + info.impulse / 45);
      this.input.haptic(S.get('hand') === 'left' ? 'left' : 'right', hap * (info.frame ? 1 : strength * (0.75 + 0.25 * (1 - info.sweet))), info.frame ? 90 : 35 + (1 - info.sweet) * 40);
    }
    return info;
  }

  onEvent(e) {
    this.events.push(e);
    if (this.events.length > 400) this.events.splice(0, 200);
    const S = this.settings, snd = this.sound;
    switch (e.type) {
      case 'place':
        if (!this.demo) { this.player.place(e.x, e.z); this.fadeT = this.xr ? 0.45 : 0; this.racket.valid = false; }
        else { this.rig.position.set(e.x, 0, e.z); this.player.body.x = e.x; this.player.body.z = e.z; }
        this.camInit = false;
        break;
      case 'clear': if (S.get('surface') !== 'clay') this.ballView.clearMarks(); this.ballView.resetTrail(); break;
      case 'hit': {
        snd.hit(e.x, e.y, e.z, Math.min(1, (e.kmh || 60) / 160), e.sweet ?? 1, e.frame);
        if (e.who === 'p' || (this.demo && e.who === 'p')) {
          if (!this.demo) this.learned.add(e.serve ? 'serve' : 'move');
          this.hud.speed(Math.round(e.kmh), Math.round((e.rpm || 0) / 100) * 100, e.frame ? 'フレームに当たった' : e.sweet != null && e.sweet < 0.35 ? '芯を外した' : '');
          this.lastInfo = `${Math.round(e.kmh)} km/h${e.rpm ? `　${Math.round(e.rpm / 100) * 100} rpm` : ''}${e.frame ? '　フレーム' : e.sweet != null && e.sweet < 0.35 ? '　芯を外した' : ''}`;
        }
        this.ballView.resetTrail();
        if (e.who === 'c' || this.demo) {
          const b = this.sim.ball, k = Math.min(1, (e.kmh || 80) / 150);
          this.fx.hit(e.who === 'c' ? 1 : 0, e, b.v, k, 0.75, false, true);
          this.ballView.flight(0);
        }
        break;
      }
      case 'machine': snd.hit(e.x, e.y, e.z, 0.3, 0.2, true); this.ballView.resetTrail(); break;
      case 'bounce': {
        snd.bounce(e.x, e.z, e.vy, S.get('surface'));
        const out = e.res && (e.res.type === 'fault' || (e.res.type === 'point' && e.res.reason === 'out') || e.res.type === 'out');
        if (e.res || S.get('surface') === 'clay') this.ballView.mark(e.x, e.z, S.get('surface'), out);
        break;
      }
      case 'net': snd.net(e.x, e.y, e.cord); if (e.cord) snd.ooh(); break;
      case 'call': this.hud.showCall(e.ja, /アウト|ネット|フォルト/.test(e.ja) && this.sim.lastFrom === 'p' && this.miss || '', e.ja === 'IN' ? '#7fffd4' : '#ffffff', e.quiet ? 0.9 : 1.8); if (!e.quiet) snd.say(e.en); break;
      case 'point': {
        const color = e.winner === 'p' ? '#7fffd4' : '#ff9a7a';
        const mine = e.winner === 'c' && /^(out|net|double-fault)$/.test(e.reason) && this.miss;
        const sub = (e.reasonJa ? e.reasonJa + '　' : '') + (mine || (e.winner === 'p' ? 'あなたのポイント' : 'CPU のポイント'));
        this.hud.showCall(e.ja, sub, color, e.game ? 3 : 2.3);
        snd.say(e.en);
        if (e.winner === 'p' || this.sim.stats.rally > 6) { snd.applause(e.game ? 0.9 : 0.55); this.excite = e.game ? 1 : 0.6; }
        if (e.pressure && !e.match) setTimeout(() => this.hud.showCall(e.pressure.kind === 'match' ? 'マッチポイント' : 'セットポイント', e.pressure.who === 'p' ? 'あなた' : 'CPU', '#ffd23f', 1.8), 2300);
        break;
      }
      case 'match-over':
        snd.applause(1); this.excite = 1;
        this.hud.showCall(e.winner === 'p' ? '勝利！' : '敗北', `${e.snap.sets.map((s) => `${s.p}-${s.c}`).join('  ')}　メニューから もう一度`, e.winner === 'p' ? '#ffd23f' : '#ffffff', 8);
        setTimeout(() => { if (this.sim.phase === 'over') this.openMenu(); }, 5000);
        break;
      case 'serve-ready':
        if (e.who === 'p') this.hud.showCall(e.second ? 'セカンドサーブ' : 'あなたのサーブ', e.court === 'deuce' ? 'デュースサイド（右）から' : 'アドサイド（左）から', '#ffffff', 1.4);
        break;
      case 'rehold': break;
      default: break;
    }
  }

  makeTip(serving) {
    const sim = this.sim, S = this.settings, xr = this.xr;
    if (this.demo) return 'デモ：CPU どうしの試合';
    const off = S.get('hand') === 'left' ? '右' : '左', touch = this.touch;
    if (sim.holder === 'p') return xr ? `${off}手のトリガーを にぎって はなすとトス` : touch ? 'タップでトス' : 'クリック（Space）でトス';
    if (serving) return xr ? '落ちてきた球を 高いところで打つ' : touch ? '輪が閉じたらタップ' : '輪が閉じたらクリック';
    const m = this.player.moveMode;
    if (sim.phase === 'play' && sim.playerPlan) {
      if (touch && m === 'dpad') return '左下で走って、輪が閉じたらタップ';
      if (!xr && (touch || m === 'auto')) return touch ? '輪が閉じたらタップ。さわった方へ飛ぶ' : '輪が閉じたらクリック';
      if (m === 'step') return xr ? (this.player.effort > 0 ? '走ってる！' : '足踏みで 緑の輪へ走る') : this.player.effort > 0 ? '輪が閉じたらクリック' : 'F を押しているあいだ走る';
      if (m === 'dpad') return xr ? 'スティックで移動' : '矢印キー / WASD で移動';
      return '自動で移動中';
    }
    return xr ? 'B / Y でメニュー' : touch ? 'タップで打つ' : 'クリック：ドライブ　右クリック：スライス　M：メニュー';
  }

  updateBoards() {
    const sim = this.sim;
    const snap = sim.score ? sim.score.snapshot() : null;
    this.hud.scoreboard(sim.mode, snap, sim.stats);
    const S = this.settings;
    const st = this.player.steps;
    const step = this.player.moveMode === 'step';
    const lines = [
      `${MODE_JA[sim.mode] || ''}　${MOVE_JA[this.player.moveMode]}`,
      `速さ ${this.player.speed.toFixed(1)} / ${S.get('maxSpeed').toFixed(1)} m/s`,
      step ? `足踏み ${Math.round(st.cadence)} 歩/分　腕 ${Math.round(st.armCadence)}` : (this.lastInfo || '—'),
      step ? (this.lastInfo || '—') : '',
      this.tip,
    ].filter((l, i) => l !== '' || i === 4);
    this.hud.wristInfo(lines);
    if (this.onHud) this.onHud(this.touch ? [lines[0], ...(this.lastInfo ? [this.lastInfo] : []), this.tip] : lines, snap);
  }
}
