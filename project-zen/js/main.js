// js/main.js — start-up, the WebXR session, and the order of every frame (DESIGN §10.2):
//   1 input → hands and head   2 time → T, 止水   3 hitstop → T_final, gdt   4–7 the bout (AI, rig, things, defence,
//   strikes, gauges, stage flow)   8 sound and haptics follow T   9 the look follows T → render
import * as THREE from 'three';
import { TIME, COLORS, readParams } from './config.js';
import { TimeCtl, sat } from './time.js';
import { makeRng } from './rng.js';
import { buildDojo } from './gfx/dojo.js';
import { shared } from './gfx/materials.js';
import { Sparks, Rings, Trail, makeVignette } from './gfx/fx.js';
import { HandState, HandView, readXRSource } from './input/hands.js';
import { Desktop } from './input/desktop.js';
import { Hitstop } from './feel/hitstop.js';
import { Haptics } from './feel/haptics.js';
import { AudioEngine } from './audio/engine.js';
import { Sfx } from './audio/sfx.js';
import { Fight } from './combat/fight.js';
import { Flow, loadStore } from './stages.js';
import { Scroll, Plaques } from './ui/scroll.js';
import { Beads } from './ui/wrist.js';
import { exposeApp } from './debug.js';

const params = readParams();
const $ = (id) => document.getElementById(id);

class Game {
  constructor() {
    const renderer = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;   // keeps the whites white and the colours true
    renderer.toneMappingExposure = 1.0;
    $('stage').appendChild(renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.03, 40);
    this.camera.position.set(0, 1.6, 0);
    // the camera hangs from a rig: recentring turns and moves the rig, not the WebXR reference space
    this.rig = new THREE.Group(); this.scene.add(this.rig); this.rig.add(this.camera);
    this.rawHead = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    this.dojo = buildDojo(this.scene, renderer);

    this.settings = { seated: false, haptic: 1, volume: 0.9, grains: true, ...(loadStore().settings || {}) };
    this.rng = makeRng(params.seed ?? ((Date.now() & 0xffff) + 1));
    this.time = new TimeCtl();
    this.hitstop = new Hitstop();
    this.haptics = new Haptics();
    this.audio = new AudioEngine();
    this.sfx = new Sfx(this.audio);
    this.log = [];
    this.clock = 0;
    this.idleFor = 0;
    this.vignettePulse = 0;
    this.head = { pos: new THREE.Vector3(0, 1.6, 0), quat: new THREE.Quaternion(), fwd: new THREE.Vector3(0, 0, -1) };
    this.hands = [new HandState('left'), new HandState('right')];
    this.views = [new HandView(this.scene, 'left'), new HandView(this.scene, 'right')];
    this.beads = new Beads();
    this.fx = { sparks: new Sparks(this.scene), rings: new Rings(this.scene), trails: [new Trail(this.scene), new Trail(this.scene)] };
    this.vignette = makeVignette(); this.camera.add(this.vignette);
    this.scroll = new Scroll(this.scene);
    this.plaques = new Plaques(this.scene);
    this.fight = new Fight(this);
    this.flow = new Flow(this);
    this.pg = null;
    this.desktop = new Desktop(renderer.domElement);
    this.desktop.allowUnlockedLook = params.test;
    this.mode = 'none';   // 'xr' | 'pc'
    this.manual = false;
    this.gestures = { palmT: 0, exhaleT: 0, bPrev: [false, false] };
    this.T = TIME.Tmin; this.Tfinal = TIME.Tmin;
    this.raycaster = new THREE.Raycaster();
    this.shapeIcons = this.hands.map(() => makeIcon(this.scene));
    this.haptics.alt = (i, name) => this.altFeel(i, name);
    this.applySettings();
    this.flow.menu();
    this.flow.state = 'title';

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    renderer.setAnimationLoop((t, frame) => this.frame(t, frame));
    this.last = performance.now();
  }

  applySettings() {
    const s = this.settings;
    this.haptics.strength = [0.5, 1, 1.3][s.haptic] ?? 1;
    this.haptics.grains = s.grains;
    this.audio.setVolume(s.volume);
    this.dojo.furniture.position.y = s.seated ? -0.4 : 0;
  }

  // ---------- start / stop ----------
  async enterVR() {
    this.audio.start();
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
    session.addEventListener('end', () => this.toTitle());
    await this.renderer.xr.setSession(session);
    try { this.renderer.xr.setFoveation(1); } catch { /* not supported */ }
    this.mode = 'xr';
    this.needRecenter = 'auto'; this.anchored = false;
    $('start').classList.add('hidden');
    this.flow.menu();
  }
  startPC() {
    this.audio.start();
    this.mode = 'pc';
    this.desktop.enabled = true;
    $('start').classList.add('hidden');
    $('help').classList.remove('hidden'); $('hud').classList.remove('hidden');
    try { this.renderer.domElement.requestPointerLock?.(); } catch { /* headless */ }
    this.flow.menu();
  }
  quit() {
    const s = this.renderer.xr.getSession();
    if (s) s.end(); else this.toTitle();
  }
  toTitle() {
    this.mode = 'none';
    this.rig.position.set(0, 0, 0); this.rig.quaternion.identity();
    this.desktop.enabled = false;
    try { document.exitPointerLock?.(); } catch { /* */ }
    this.flow.menu(); this.flow.state = 'title';
    $('hud-tip').textContent = ''; this.hudKey = null;
    $('start').classList.remove('hidden');
    $('help').classList.add('hidden'); $('hud').classList.add('hidden');
  }
  defeat() { this.flow.defeat(); }
  tutorialEvent(type, e, extra) { this.flow.onEvent(type, e, extra); }

  // no vibration: the hand flashes gold and a ring opens there
  feelAlt(i) {
    const h = this.hands[i];
    if (h.actuator) return;
    this.views[i].glow = 1;
    this.fx.rings.spawn(h.disp, this.head.pos, 0.07, 0.3);
    if (i === 0) this.beads.hit();
  }
  altFeel(i, name) {
    if (name !== 'grain') return;
    const h = this.hands[i];
    if (i === 0) this.beads.grain();
    if (this.mode !== 'none' && this.flow.state !== 'title') this.sfx.bead(h.pos);
  }

  // ---------- the frame ----------
  frame(t, xrFrame) {
    const now = performance.now();
    let dt = Math.min(TIME.dtMax, Math.max(1e-4, (now - this.last) / 1000));
    this.last = now;
    if (this.manual && !xrFrame) { this.render(); return; }
    this.step(dt, xrFrame);
    this.render();
  }

  step(dt, xrFrame = null) {
    this.clock += dt;
    // 1. input
    this.readInput(dt, xrFrame);
    // 2. time
    const paused = this.flow.state === 'paused';
    const exhale = this.detectExhale(dt);
    this.T = this.time.update(dt, {
      head: { pos: [this.head.pos.x, this.head.pos.y, this.head.pos.z], quat: [this.head.quat.x, this.head.quat.y, this.head.quat.z, this.head.quat.w] },
      hands: this.hands.map((h) => ({ pos: h.tracked ? [h.pos.x, h.pos.y, h.pos.z] : null, tracked: h.tracked, source: h.source })),
      exhale, broken: this.pg?.broken > 0,
    });
    if (this.time.events.includes('still') && this.flow.state === 'fight') this.haptics.play('both', 'still');
    this.idleFor = this.time.m === 0 ? this.idleFor + dt : 0;
    // 3. hitstop
    const hs = this.hitstop.update(dt);
    this.Tfinal = paused ? 0 : this.T * hs;
    if (!this.hitstop.active) for (const h of this.hands) h.stuck = null;
    const gdt = dt * this.Tfinal;
    // 4–7. the bout and the flow
    if (this.pg) {
      const r = playerTickSafe(this.pg, dt, gdt, paused);
      if (r === 'recovered') this.fight.log('precovered');
    }
    this.flow.update(dt, gdt);
    this.menuInput();
    // 8. sound, haptics
    const fwd = this.head.fwd, up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.head.quat);
    this.audio.setListener(this.head.pos, fwd, up);
    this.audio.sync(this.Tfinal, { dt, still: this.time.still && this.flow.state === 'fight', hands: this.hands.map((h) => ({ speed: h.tracked ? h.speed : 0, pos: h.pos })), paused });
    this.haptics.update(dt, gdt, { active: this.mode !== 'none' && this.flow.state !== 'paused' && this.flow.state !== 'title' });
    // 9. the look
    shared.uStill.value = 1 - sat(this.Tfinal, TIME.Tmin, 0.5);
    this.dojo.grade(shared.uStill.value);
    this.dojo.updateDust(gdt);
    for (const h of this.hands) if (h.tracked && h.speed > 1.0) this.dojo.stir(h.pos, h.vel, gdt);
    this.fx.sparks.update(gdt);
    this.fx.rings.update(dt);
    this.hands.forEach((h, i) => {
      this.views[i].update(h, dt);
      if (h.tracked) this.fx.trails[i].push(h.disp, h.vel, dt, h.shape, this.head.pos);
      const ic = this.shapeIcons[i];
      ic.visible = h.tracked && this.flow.state === 'fight' && !!this.flow.stage?.tutorial && h.source !== 'desktop';
      if (ic.visible) { ic.position.copy(h.disp).add(new THREE.Vector3(0, 0.07, 0)); setIcon(ic, h.shape); }
    });
    this.beads.attach(this.views[0].wristNode(this.hands[0]));
    this.beads.update(dt, this.pg ? this.pg.ki : 5, this.pg ? this.pg.posture : 100);
    const u = this.vignette.material.uniforms;
    this.vignettePulse = Math.max(0, this.vignettePulse - dt * 4);
    u.uHurt.value = this.vignettePulse;
    const post = this.pg ? this.pg.posture : 100;
    u.uInk.value = this.pg && this.pg.broken > 0 ? 1 : Math.max(0, (50 - post) / 50) * 0.7;
    this.scroll.update(dt);
    this.plaques.update(dt);
    this.dojo.update(this.clock);
    if (this.mode === 'pc') this.hud();
  }

  // PC: what a headset player sees on their wrist and feels in their hands, as a small corner display
  hud() {
    const pg = this.pg, st = this.flow.state;
    const th = this.desktop.assist.threat;
    const shape = { fist: '拳', palm: '掌底', knife: '手刀' }[this.desktop.modeR];
    let tip = '';
    if (st === 'menu' || st === 'result' || st === 'settings' || st === 'paused') tip = st === 'menu' ? '木札を見てクリック（1〜5 でも稽古を選べます）' : '木札を見てクリック';
    else if (st === 'bow') tip = '動かずに待つ';
    else if (st === 'fight') {
      if (th && th.window) tip = '今！ 右クリックで いなし';
      else if (th) tip = th.move === 'yokonagi' ? 'C でしゃがむ ／ 右クリックで受け' : '右クリックで受け ／ A・D で避ける';
      else if (this.desktop.assist.target) tip = '左クリックで打つ';
      else if (this.T < 0.1) tip = '止まっている間、時は止まる（Space で進める）';
    }
    const key = `${pg ? pg.ki : 5}|${pg ? Math.round(pg.posture / 4) : 25}|${shape}|${tip}|${pg && pg.broken > 0}`;
    if (key === this.hudKey) return;
    this.hudKey = key;
    const ki = pg ? pg.ki : 5;
    $('hud-ki').textContent = '●'.repeat(ki) + '○'.repeat(5 - ki);
    $('hud-posture').style.width = `${pg ? pg.posture : 100}%`;
    $('hud-posture').classList.toggle('low', !!pg && (pg.posture < 35 || pg.broken > 0));
    $('hud-shape').textContent = shape;
    const t = $('hud-tip'); t.textContent = tip; t.classList.toggle('now', !!(th && th.window));
  }

  readInput(dt, xrFrame) {
    const hands = this.hands;
    if (xrFrame && this.mode === 'xr') {
      const ref = this.renderer.xr.getReferenceSpace();
      const vp = xrFrame.getViewerPose(ref);
      if (vp) {
        const p = vp.transform.position, o = vp.transform.orientation;
        this.rawHead.pos.set(p.x, p.y, p.z); this.rawHead.quat.set(o.x, o.y, o.z, o.w);
        if (this.needRecenter) this.recenter();
        this.head.pos.copy(this.rawHead.pos).applyQuaternion(this.rig.quaternion).add(this.rig.position);
        this.head.quat.copy(this.rawHead.quat).premultiply(this.rig.quaternion);
      }
      const seen = new Set();
      for (const src of xrFrame.session.inputSources) {
        const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1;
        if (i < 0) continue;
        seen.add(i);
        readXRSource(hands[i], src, xrFrame, ref, dt, { otherHandPos: hands[1 - i].tracked ? hands[1 - i].pos : null });
        this.toRig(hands[i]);
      }
      for (const i of [0, 1]) if (!seen.has(i)) { hands[i].lost += dt; if (hands[i].lost > 0.2) hands[i].tracked = false; }
    } else if (this.mode === 'pc' || this.manual) {
      this.aimHelp();
      this.desktop.update(dt, hands);
      this.head.pos.copy(this.desktop.head); this.head.quat.copy(this.desktop.quat);
      this.camera.position.copy(this.head.pos); this.camera.quaternion.copy(this.head.quat);
    } else {
      // the title page: a slow look around the room
      this.desktop.update(dt, hands);
      this.head.pos.copy(this.desktop.head);
      this.head.quat.setFromEuler(new THREE.Euler(-0.05, Math.sin(this.clock * 0.1) * 0.25, 0, 'YXZ'));
      this.camera.position.copy(this.head.pos); this.camera.quaternion.copy(this.head.quat);
      for (const h of hands) h.tracked = false;
    }
    this.head.fwd.set(0, 0, -1).applyQuaternion(this.head.quat);
    if (this.mode === 'xr' && !this.anchored && this.rawHead.pos.y > 0.3) { this.anchored = true; if (this.flow.state === 'menu') this.flow.menu(); }
    for (const h of hands) {
      if (h.forced) h.shape = h.forced;
      h.finish(dt, this.clock);
      this.haptics.setActuator(h.idx, h.actuator);
      if ((h.shapeChanged || h.gripChanged) && h.source !== 'desktop') this.time.poke();
    }
    // grabbing and letting go (hands and controllers; the PC uses E)
    if (this.flow.state === 'fight') {
      for (const h of hands) {
        if (h.source === 'desktop' || !h.gripChanged) continue;
        if (h.grip) this.fight.handGrab(h, this.clock);
        else if (h.holding) this.fight.handRelease(h, this.clock);
      }
    }
    // pause: B / Y on a controller, or the left palm held to the face for 1 s
    hands.forEach((h, i) => {
      const b = !!h.buttons?.b;
      if (b && !this.gestures.bPrev[i]) this.togglePause();
      this.gestures.bPrev[i] = b;
    });
    const L = hands[0];
    if (L.source === 'hand' && L.tracked) {
      const toFace = new THREE.Vector3().subVectors(this.head.pos, L.pos);
      const facing = toFace.length() < 0.45 && L.palmNormal.dot(toFace.normalize()) > 0.8 && L.shape === 'open';
      this.gestures.palmT = facing ? this.gestures.palmT + dt : 0;
      if (this.gestures.palmT >= 1.0) { this.gestures.palmT = -1.5; this.togglePause(); }
    }
    // PC events
    for (const ev of this.desktop.takeEvents()) {
      if (ev.type === 'pause') this.togglePause();
      else if (ev.type === 'digit') { if (this.flow.state === 'menu') this.flow.choose('stage' + ev.n); }
      else if (ev.type === 'click' || ev.type === 'select') this.deskSelect(ev.type);
      else if (this.flow.state === 'fight') {
        if (ev.type === 'grab') this.fight.deskGrab();
        if (ev.type === 'throw') this.fight.deskThrow(ev.charge);
        if (ev.type === 'catch') this.fight.deskCatch();
      }
    }
  }

  // VR: make "forward" the way you face and the origin where you stand, so the scroll is always in front of you
  recenter() {
    const force = this.needRecenter === 'force';
    this.needRecenter = null;
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.rawHead.quat);
    const yaw = Math.atan2(-f.x, -f.z);
    const off = Math.hypot(this.rawHead.pos.x, this.rawHead.pos.z);
    if (!force && off < 0.25 && Math.abs(yaw) < 0.35) { this.rig.position.set(0, 0, 0); this.rig.quaternion.identity(); return; }
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
    this.rig.quaternion.copy(q);
    this.rig.position.set(-this.rawHead.pos.x, 0, -this.rawHead.pos.z).applyQuaternion(q);
    this.rig.updateMatrixWorld(true);
    for (const h of this.hands) { h.history.length = 0; h.prevSource = 'none'; }
    this.time.reset();
    this.fight.log('recenter', { yaw: +yaw.toFixed(2), off: +off.toFixed(2) });
    this.recentered = true;
  }

  // a hand read in the WebXR space → the room (after recentring)
  toRig(h) {
    const q = this.rig.quaternion, t = this.rig.position;
    if (t.lengthSq() === 0 && q.w === 1) return;
    h.pos.applyQuaternion(q).add(t); h.quat.premultiply(q);
    h.palmNormal.applyQuaternion(q); h.edgeDir.applyQuaternion(q); h.fingerDir.applyQuaternion(q);
    if (h.joints) { const v = new THREE.Vector3(); for (const k in h.joints) { const j = h.joints[k]; v.set(j[0], j[1], j[2]).applyQuaternion(q).add(t); j[0] = v.x; j[1] = v.y; j[2] = v.z; } }
  }

  // PC: what the punch and the guard are helped toward
  aimHelp() {
    const a = this.desktop.assist; a.target = null; a.threat = null;
    if (this.flow.state !== 'fight') return;
    let best = 22, bestThreat = 1e9;
    for (const e of this.fight.enemies) {
      if (!e.alive || e.state === 'thrown') continue;
      for (const name of ['torso', 'head']) {
        const p = e.rig.parts[name]; const c = p.wa.clone().add(p.wb).multiplyScalar(0.5);
        const to = c.clone().sub(this.head.pos); const d = to.length();
        const ang = Math.acos(Math.max(-1, Math.min(1, to.normalize().dot(this.head.fwd)))) * 180 / Math.PI;
        if (d < 1.7 && ang < best) { best = ang; a.target = c; }
      }
      const b = e.blow();
      if (b && !e.move.done) {
        const d = e.pos.distanceTo(this.head.pos) - (b.striking ? 5 : 0);
        if (d < bestThreat) { bestThreat = d; a.threat = { a: b.lineA.clone(), b: b.lineB.clone(), tip: b.cur.clone(), striking: b.striking, window: b.inParryWindow, move: e.move.id }; }
      }
    }
  }

  togglePause() {
    if (this.flow.state === 'paused') this.flow.resume();
    else this.flow.pause();
  }

  detectExhale(dt) {
    if (this.mode === 'pc' || this.manual) return this.desktop.exhale;
    const [L, R] = this.hands;
    if (L.source === 'controller' && R.source === 'controller') return L.buttons.trigger >= 0.5 && R.buttons.trigger >= 0.5 && !L.holding && !R.holding;
    const low = (h) => h.tracked && h.pos.y < this.head.pos.y - 0.55 && h.shape === 'open' && !h.holding;
    this.gestures.exhaleT = low(L) && low(R) ? this.gestures.exhaleT + dt : 0;
    return this.gestures.exhaleT >= TIME.exhaleHold;
  }

  // choosing a plaque: strike it (VR), or look and click / Enter (PC)
  menuInput() {
    const st = this.flow.state;
    if (!['menu', 'settings', 'result', 'paused'].includes(st) || !this.plaques.items.length) return;
    if (this.mode === 'pc' || this.manual) {
      this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
      this.plaques.hover(this.raycaster);
    }
    const hit = this.plaques.test(this.hands.filter((h) => h.source !== 'desktop'));
    if (hit) { if (hit.hand) this.haptics.play(hit.hand.idx, 'select'); this.flow.choose(hit.id); }
  }
  deskSelect() {
    const st = this.flow.state;
    if (!['menu', 'settings', 'result', 'paused'].includes(st)) return;
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const p = this.plaques.pick(this.raycaster);
    if (p) this.flow.choose(p.id);
  }

  render() { this.renderer.render(this.scene, this.camera); }
}

import { playerTick } from './combat/gauges.js';
function playerTickSafe(pg, dt, gdt, paused) { return paused ? null : playerTick(pg, dt, gdt); }

// the little shape mark on the back of the hand (stage 一 only)
function makeIcon(scene) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const tex = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.setScalar(0.035); s.renderOrder = 998; s.visible = false; s.userData = { c, tex, shape: null };
  scene.add(s);
  return s;
}
function setIcon(s, shape) {
  if (s.userData.shape === shape) return;
  s.userData.shape = shape;
  const g = s.userData.c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(14,20,32,0.7)'; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
  g.strokeStyle = g.fillStyle = '#e8b84a'; g.lineWidth = 6;
  if (shape === 'fist') { g.beginPath(); g.arc(32, 32, 13, 0, Math.PI * 2); g.fill(); }
  else if (shape === 'open') { g.fillRect(28, 12, 8, 40); }
  else if (shape === 'pinch') { g.beginPath(); g.arc(32, 32, 13, 0, Math.PI * 2); g.stroke(); }
  else { g.fillRect(18, 29, 28, 6); }
  s.userData.tex.needsUpdate = true;
}

// ---------- boot ----------
const game = new Game();
window.__game = params.test ? game : undefined;
if (params.test) exposeApp(game);

const vrBtn = $('btn-vr'), pcBtn = $('btn-pc'), note = $('vr-note');
pcBtn.addEventListener('click', () => game.startPC());
vrBtn.addEventListener('click', () => game.enterVR().catch((e) => { note.textContent = 'VR を始められませんでした: ' + e.message; }));
if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
    vrBtn.disabled = !ok;
    note.textContent = ok ? 'Meta Quest のブラウザで。コントローラーでも、手だけ（ハンドトラッキング）でも遊べます。' : 'この端末では VR に入れません。PC で遊べます。';
  }).catch(() => { vrBtn.disabled = true; });
} else { vrBtn.disabled = true; note.textContent = 'この端末では VR に入れません。PC で遊べます。'; }
$('loading').classList.add('hidden');
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && game.mode === 'pc' && game.flow.state === 'fight') game.flow.pause();
});
game.renderer.domElement.addEventListener('click', () => {
  if (game.mode === 'pc' && !document.pointerLockElement) { try { game.renderer.domElement.requestPointerLock?.(); } catch { /* */ } }
});
// offline: the published build (tools/bundle.mjs stamps PROJECT_ZEN_BUILD) caches itself with sw.js
if (window.PROJECT_ZEN_BUILD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* online only */ });
}
export { COLORS };
