// vr/cockpit.js — everything you see in VR besides the course:
//   the rig that seats you in your kart (1st person) or follows it (3rd person), yaw only so the horizon
//   never tilts; a steering wheel that sits where your controllers are and turns exactly as your hands do;
//   two panels at the top of the view, clear of the wheel and your hands: both item slots and your shards (up left)
//   and your place, lap and time (up right); a small badge at the side something is coming up from behind;
//   a controls card before the start;
//   big messages (3-2-1, LAP, GOAL); menu panels with laser pointers; and a comfort vignette that narrows
//   the view while the kart turns hard.
import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { VRPanel, roundRect, text, FONT, DISP, INK, CREAM, GOLD } from './panel.js';
import { WHEEL_X, WHEEL_Y } from './vrinput.js';
import { ITEM_IDS, ITEMS, itemIconURL } from '../race/items.js';
import { clamp, damp, dampAngle, wrapAngle } from '../engine/util.js';
import { fmtTime, threatBehind } from '../ui/hud.js';

const SEAT_Y = 1.55, SEAT_Z = -0.25; // eye point in kart space (+z forward)
const UP = new THREE.Vector3(0, 1, 0);
// the two HUD panels, in the seat frame (eyes at the origin, -z ahead): up left and up right, facing you
const POD_ITEM = new THREE.Vector3(-0.5, 0.2, -1.12), POD_STATUS = new THREE.Vector3(0.5, 0.2, -1.12);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
const WHEEL_R = 0.19; // radius of the wheel model
// where the wheel waits (seat frame, eyes at the origin) until you first take hold of it
const WHEEL_HOME = new THREE.Vector3(0, -0.42, -0.42), WHEEL_HOME_R = 0.2;

export class VRCockpit {
  constructor({ camera, renderer, vrInput, portraits }) {
    this.camera = camera; this.renderer = renderer; this.r = renderer.r; this.input = vrInput;
    this.portraits = portraits;
    this.rig = new THREE.Group(); this.rig.name = 'vr-rig';
    this.space = new THREE.Group(); this.rig.add(this.space);
    vrInput.attach(this.space);
    this.view = 'first';
    this.yaw = 0; this.y = 0; this.lastHeading = 0; this.yawRate = 0;
    this.vignetteOn = true;
    this.needCenter = 0;

    // controller and hand models
    const cmf = new XRControllerModelFactory(), hmf = new XRHandModelFactory();
    cmf.setPath(new URL('../vendor/webxr-input-profiles/profiles', import.meta.url).href); // vendored, not the CDN
    vrInput.grips.forEach((g) => g.add(cmf.createControllerModel(g)));
    vrInput.hands.forEach((h) => h.add(hmf.createHandModel(h, 'spheres')));

    // steering wheel (replaces the kart's own fixed wheel). 1st person: it lives in the seat frame and goes
    // where your two hands hold it; 3rd person: on the kart
    this.wheel = buildWheel();
    this.wheelAt = WHEEL_HOME.clone(); this.wheelR = WHEEL_HOME_R; this.wheelHeld = false;
    const N = new THREE.Vector3().crossVectors(WHEEL_X, WHEEL_Y);
    this.wheelQuat = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(WHEEL_X, WHEEL_Y, N));

    // how to drive, shown before the start
    this.hint = makeHint();
    this.hint.position.set(0, 0.95, -2.5);
    this.hint.visible = false;
    this.rig.add(this.hint);

    // HUD panels: the item, and place / lap / time. Drawn over everything (never hidden by the kart or the wheel)
    this.itemPod = makePod(0.32, 640, 600);
    this.statusPod = makePod(0.36, 640, 420);
    this.warnPod = makePod(0.13, 256, 256); this.warnPod.mesh.visible = false; this.warnA = 0; this.warnSrc = '';
    placePod(this.itemPod.mesh, POD_ITEM); placePod(this.statusPod.mesh, POD_STATUS);
    this.rig.add(this.itemPod.mesh, this.statusPod.mesh, this.warnPod.mesh);
    this.podT = 0; this.itemSig = ''; this.pop = 0; this.lastItem = null;
    this.icons = {};
    for (const id of ITEM_IDS) {
      const im = new Image(); im.src = itemIconURL(id); this.icons[id] = im;
      im.onload = () => { this.itemSig = ''; }; // redraw once it has loaded
    }
    // the same pictures as on the flat screen: the places, the flag, the shard; and the racers' faces for the warning
    const pic = (src) => { const im = new Image(); im.src = src; return im; };
    this.places = Array.from({ length: 8 }, (_, i) => pic(`assets/ui/place-${i + 1}.webp`));
    this.flagIm = pic('assets/ui/flag.webp'); this.shardIm = pic('assets/ui/shard.webp');
    this.faces = new Map([...portraits].map(([id, src]) => [id, pic(src)]));

    // big messages, 2.6 m ahead
    this.msgPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false }));
    this.msgCv = document.createElement('canvas'); this.msgCv.width = 1400; this.msgCv.height = 400;
    this.msgTex = new THREE.CanvasTexture(this.msgCv); this.msgTex.colorSpace = THREE.SRGBColorSpace;
    this.msgPanel.material.map = this.msgTex;
    this.msgPanel.position.set(0, 0.3, -2.6);
    this.msgPanel.renderOrder = 30;
    this.msgPanel.visible = false;
    this.msgT = 0; this.msgDur = 1;
    this.rig.add(this.msgPanel);

    // menu
    this.menu = new VRPanel(1.5, 1.05);
    this.menu.mesh.position.set(0, -0.05, -1.4);
    this.menu.mesh.visible = false;
    this.rig.add(this.menu.mesh);
    this.onPick = null;

    // laser pointers (only while a menu is open)
    this.ray = new THREE.Raycaster();
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
    this.lasers = vrInput.ctrl.map((c) => {
      const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#7fe9ff', transparent: true, opacity: 0.85 }));
      line.scale.z = 3; line.visible = false; c.add(line);
      c.addEventListener('select', () => this.onSelect(c));
      return line;
    });

    this.vignette = makeVignette();
  }

  // while in VR the camera rides in the rig (three.js puts the head pose under the camera's parent)
  takeCamera() { this.space.add(this.camera); this.camera.near = 0.1; this.camera.updateProjectionMatrix(); }
  releaseCamera() {
    this.camera.removeFromParent();
    this.camera.position.set(0, 0, 0); this.camera.quaternion.identity(); this.camera.scale.set(1, 1, 1);
    this.camera.near = 0.3; this.camera.updateProjectionMatrix();
  }
  worldPosition(out) { return this.rig.getWorldPosition(out); }

  attach(scene) { scene.add(this.rig); scene.add(this.vignette); }
  detach() {
    this.rig.parent?.remove(this.rig);
    this.vignette.parent?.remove(this.vignette);
    this.wheel.parent?.remove(this.wheel);
  }

  // seat the player in kart k
  setKart(k, view = this.view) {
    this.kart = k; this.view = view;
    this.wheel.parent?.remove(this.wheel);
    // a VR seat kart has no fixed wheel: the turning one stands in for it in both views
    const tilt = this.wheel.userData.tilt;
    if (k.vrSeat && view === 'first') {
      tilt.rotation.x = 0; this.wheel.quaternion.copy(this.wheelQuat);
      this.wheel.position.copy(this.wheelAt); this.wheel.scale.setScalar(this.wheelR / WHEEL_R);
      this.rig.add(this.wheel);
    } else if (k.vrSeat) {
      tilt.rotation.x = -0.5; this.wheel.quaternion.identity(); this.wheel.scale.setScalar(1);
      this.wheel.position.set(0, 1.1, 0.42); k.rig.visual.add(this.wheel);
    }
    k.rig.driver.visible = view !== 'first';
    this.hint.userData.draw();
    this.yaw = k.heading; this.lastHeading = k.heading;
    this.y = k.pos.y;
    this.place(0, true);
    this.itemSig = ''; this.lastItem = k.item || null; this.pop = 0;
    this.drawPods(k, null, 0);
  }

  // line the player's head up with the seat (or the 3rd-person anchor) and face forward
  recenter() {
    const p = this.camera.position, q = this.camera.quaternion;
    _e.setFromQuaternion(q, 'YXZ');
    const yaw = _e.y;
    this.space.rotation.set(0, -yaw, 0);
    _v.copy(p).applyAxisAngle(UP, -yaw);
    this.space.position.set(-_v.x, -_v.y, -_v.z);
  }

  place(dt, snap = false) {
    const k = this.kart; if (!k) return;
    const h = k.heading;
    if (this.view === 'first') {
      this.yaw = h;
      this.y = snap ? k.pos.y : damp(this.y, k.pos.y, 14, dt);
      this.rig.position.set(k.pos.x + Math.sin(h) * SEAT_Z, this.y + SEAT_Y, k.pos.z + Math.cos(h) * SEAT_Z);
    } else {
      this.yaw = snap ? h : dampAngle(this.yaw, h, 4, dt);
      this.y = snap ? k.pos.y : damp(this.y, k.pos.y, 6, dt);
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      this.rig.position.set(k.pos.x - fx * 5.6, this.y + 2.4, k.pos.z - fz * 5.6);
    }
    this.rig.rotation.set(0, this.yaw + Math.PI, 0);
  }

  update(dt, race, ctl) {
    const k = this.kart; if (!k) return;
    this.place(dt);
    this.updateWheel(dt, ctl);
    this.hint.visible = !!race && (race.phase === 'intro' || race.phase === 'countdown') && !this.menuOpen;
    // comfort vignette from the turn rate
    const dh = wrapAngle(k.heading - this.lastHeading); this.lastHeading = k.heading;
    this.yawRate = damp(this.yawRate, Math.abs(dh) / Math.max(dt, 1e-3), 8, dt);
    const target = this.vignetteOn && race.started ? clamp((this.yawRate - 0.45) * 0.55, 0, 0.8) + (k.boost > 0 ? 0.15 : 0) : 0;
    const u = this.vignette.material.uniforms.k;
    u.value = damp(u.value, Math.min(0.85, target), 6, dt);
    this.vignette.visible = u.value > 0.01;
    // HUD panels: place / lap / time ~12 Hz, the item when it changes (or spins); a pop when you get one
    this.drawPods(k, race, dt);
    const pv = this.itemPod.mesh.visible;
    this.itemPod.mesh.visible = this.statusPod.mesh.visible = !this.menuOpen && !!race;
    if (!pv) this.itemSig = '';
    this.updateWarning(race, k, dt);
    // message fade
    if (this.msgPanel.visible) {
      this.msgT += dt;
      const t = this.msgT / this.msgDur;
      this.msgPanel.material.opacity = t < 0.15 ? t / 0.15 : t > 0.75 ? Math.max(0, (1 - t) / 0.25) : 1;
      const s = t < 0.15 ? 0.6 + (t / 0.15) * 0.4 : 1;
      this.msgPanel.scale.setScalar(s);
      if (t >= 1) this.msgPanel.visible = false;
    }
    this.updatePointers();
  }

  // the wheel: in 1st person it sits exactly in your hands while you grip it with both (centre between the
  // controllers, rim through them, turned as far as they are), and stays where you last held it when you let go
  updateWheel(dt, ctl) {
    const w = this.input.wheel, spin = this.wheel.userData.spin;
    this.wheel.userData.grip.visible = w.engaged;
    if (this.wheel.parent !== this.rig) { spin.rotation.z = damp(spin.rotation.z, ctl.steer * 1.5, 16, dt); return; } // on the kart (3rd person)
    const hold = w.two || (!this.wheelHeld && w.both && plausibleHands(w.left, w.right));
    if (hold) {
      // centre between the hands; radius: half their distance across the wheel's plane
      _v.addVectors(w.left, w.right).multiplyScalar(0.5);
      _w.subVectors(w.right, w.left);
      this.wheelAt.copy(_v);
      this.wheelR = clamp(Math.hypot(_w.dot(WHEEL_X), _w.dot(WHEEL_Y)) / 2, 0.12, 0.34);
      if (w.two) this.wheelHeld = true;
    }
    this.wheel.position.copy(this.wheelAt);
    this.wheel.scale.setScalar(this.wheelR / WHEEL_R);
    // turned exactly as far as your hands; otherwise (stick, one hand, let go) as far as the steering says
    const target = w.two ? -w.angle : -this.input.wheelAngleFor(ctl.steer);
    spin.rotation.z = w.two ? target : damp(spin.rotation.z, target, 16, dt);
  }

  message(textStr, { color = CREAM, sub = '', dur = 1.2, size = 210 } = {}) {
    const c = this.msgCv.getContext('2d'), W = this.msgCv.width, H = this.msgCv.height;
    c.clearRect(0, 0, W, H);
    c.font = `400 ${size}px ${DISP}`; size = Math.min(size, (size * (W - 60)) / Math.max(1, c.measureText(textStr).width));
    text(c, textStr, W / 2, sub ? H * 0.42 : H / 2, size, color, 400, 'center', DISP);
    if (sub) text(c, sub, W / 2, H * 0.82, 64, CREAM, 900);
    this.msgTex.needsUpdate = true;
    this.msgT = 0; this.msgDur = dur;
    this.msgPanel.visible = true;
  }

  drawPods(k, race, dt) {
    // the item: a pop when the roulette starts and when it lands
    const holding = k.roulette > 0 ? 'spin' : k.item || null;
    if (holding !== this.lastItem) { if (holding) this.pop = 1; this.lastItem = holding; }
    if (this.pop > 0) {
      this.pop = Math.max(0, this.pop - dt * 3.2);
      const p = this.pop, s = 1 + 0.32 * Math.sin(p * Math.PI) * p;
      this.itemPod.mesh.scale.setScalar(s);
    } else this.itemPod.mesh.scale.setScalar(1);
    // the roulette brakes before it lands, as on the flat screen
    if (k.roulette > 0) { const u = clamp(1 - k.roulette / 1.5, 0, 1); this.reel = (this.reel || 0) + dt * (13 - 10 * u * u); }
    const spinFrame = k.roulette > 0 ? Math.floor(this.reel) % ITEM_IDS.length : -1;
    const sig = `${holding}|${k.itemCount}|${spinFrame}|${k.item2}|${k.item2Count}|${k.shards}`;
    if (sig !== this.itemSig) { this.itemSig = sig; this.drawItemPod(k, spinFrame); }
    this.podT -= dt;
    if (this.podT <= 0) { this.podT = 1 / 12; this.drawStatusPod(k, race); }
  }

  drawItemPod(k, spinFrame) {
    const { cv, tex } = this.itemPod, c = cv.getContext('2d'), W = cv.width, x = W / 2, y = 222, r = 200;
    c.clearRect(0, 0, W, cv.height); c.textBaseline = 'middle';
    const id = spinFrame >= 0 ? ITEM_IDS[spinFrame] : k.item;
    porthole(c, x, y, r, !!id);
    const im = id && this.icons[id];
    if (im && im.complete && im.naturalWidth) { const d = spinFrame >= 0 ? 280 : 330; c.drawImage(im, x - d / 2, y - d / 2, d, d); }
    if (id && k.itemCount > 1 && spinFrame < 0) text(c, `×${k.itemCount}`, x + 138, y + 150, 104, GOLD, 400, 'center', DISP);
    if (k.item2) { // the second slot: a small moon at the upper right
      porthole(c, 556, 86, 78, true);
      const i2 = this.icons[k.item2]; if (i2?.complete && i2.naturalWidth) c.drawImage(i2, 556 - 62, 86 - 62, 124, 124);
      if (k.item2Count > 1) text(c, String(k.item2Count), 610, 140, 60, GOLD, 400, 'center', DISP);
    }
    if (id && spinFrame < 0) text(c, ITEMS[id].name, x, 470, 50, CREAM, 900);
    if (k.shards > 0) { if (this.shardIm.naturalWidth) c.drawImage(this.shardIm, x - 92, 512, 76, 76); text(c, String(k.shards), x + 34, 554, 68, k.shards >= 10 ? GOLD : CREAM, 400, 'center', DISP); }
    tex.needsUpdate = true;
  }

  drawStatusPod(k, race) {
    const laps = race ? race.laps : 3, lap = Math.min(laps, Math.max(1, k.lap || 1)), pl = k.place || 1;
    const t = race ? (k.finished && !k.estimated ? k.finishTime : race.started ? race.raceTime : 0) : 0;
    const wrong = k.wrongWay > 1.2 && !k.finished, im = this.places[pl - 1];
    const { cv, tex } = this.statusPod, c = cv.getContext('2d'), W = cv.width;
    c.clearRect(0, 0, W, cv.height); c.textBaseline = 'middle';
    if (im?.complete && im.naturalWidth) { const h = 250, w = (h * im.naturalWidth) / im.naturalHeight; c.drawImage(im, W - 14 - w, 8, w, h); } else text(c, `${pl}位`, 470, 140, 170, GOLD, 400, 'center', DISP);
    if (this.flagIm.naturalWidth) c.drawImage(this.flagIm, 10, 34, 96, 96);
    text(c, `${lap}/${laps}`, 118, 88, 88, race && laps > 1 && lap >= laps ? GOLD : CREAM, 400, 'left', DISP);
    text(c, fmtTime(t), W - 20, 318, 84, CREAM, 900, 'right');
    if (wrong) { roundRect(c, 20, 362, W - 40, 56, 28); c.fillStyle = '#d61f48'; c.fill(); text(c, 'ぎゃくそう！', W / 2, 392, 42, CREAM, 900); }
    tex.needsUpdate = true;
  }

  // something is coming: its picture in a red badge, low on the side it comes from; it fades in and out (never flashes)
  // and grows as it gets nearer
  updateWarning(race, k, dt) {
    this.warnT = (this.warnT || 0) - dt;
    if (this.warnT <= 0) { this.warnT = 0.1; this.threat = race && !this.menuOpen ? threatBehind(race, k) : null; }
    const t = this.threat, m = this.warnPod.mesh;
    this.warnA = damp(this.warnA, t ? 1 : 0, 9, dt);
    m.visible = this.warnA > 0.02 && !this.menuOpen; m.material.opacity = this.warnA;
    if (!t) return;
    if (t.src !== this.warnSrc) {
      const im = t.item ? this.icons[t.item] : this.faces.get(t.kart.char.id), { cv, tex } = this.warnPod, c = cv.getContext('2d');
      c.clearRect(0, 0, 256, 256); c.beginPath(); c.arc(128, 128, 118, 0, 7); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(128, 128, 110, 0, 7); c.fillStyle = CREAM; c.fill(); c.beginPath(); c.arc(128, 128, 98, 0, 7); c.fillStyle = '#e0304f'; c.fill();
      if (im?.complete && im.naturalWidth) { c.save(); c.clip(); c.drawImage(im, 46, 46, 164, 164); c.restore(); this.warnSrc = t.src; }
      tex.needsUpdate = true;
    }
    const x = damp(m.position.x, (t.side < 0 ? -0.44 : 0.44), 7, dt);
    placePod(m, _v.set(x, -0.08, -1.12)); m.scale.setScalar(0.75 + 0.55 * t.near);
  }

  // ---- menus
  openMenu(spec, onPick) {
    this.onPick = onPick;
    this.msgPanel.visible = false; // a message would cover the panel
    this.menu.hover = null;
    this.menu.draw(spec);
    this.menu.mesh.visible = true;
    for (const l of this.lasers) l.visible = true;
  }
  closeMenu() {
    this.onPick = null;
    this.menu.mesh.visible = false;
    for (const l of this.lasers) l.visible = false;
  }
  get menuOpen() { return this.menu.mesh.visible; }

  updatePointers() {
    if (!this.menuOpen) return;
    let hover = null;
    for (let i = 0; i < this.input.ctrl.length; i++) {
      const c = this.input.ctrl[i];
      if (!c.userData.source) { this.lasers[i].visible = false; continue; }
      this.lasers[i].visible = true;
      this.ray.setFromXRController(c);
      const hit = this.ray.intersectObject(this.menu.mesh, false)[0];
      this.lasers[i].scale.z = hit ? hit.distance : 3;
      if (hit && hit.uv) { const id = this.menu.hit(hit.uv); if (id) { hover = id; c.userData.hover = id; } else c.userData.hover = null; }
      else c.userData.hover = null;
    }
    this.menu.setHover(hover);
  }

  onSelect(c) {
    if (!this.menuOpen || !this.onPick) return;
    this.ray.setFromXRController(c);
    const hit = this.ray.intersectObject(this.menu.mesh, false)[0];
    const id = hit && hit.uv ? this.menu.hit(hit.uv) : null;
    if (id) this.onPick(id);
  }
}

// both controllers held roughly like a wheel: in front of you, below your eyes, a wheel's width apart
function plausibleHands(l, r) {
  const d = l.distanceTo(r);
  return d > 0.18 && d < 0.8 && l.z < -0.1 && r.z < -0.1 && l.y < 0.05 && r.y < 0.05 && l.x < r.x;
}

function makeHint() {
  const W = 1200, H = 330;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8 * H / W), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  m.renderOrder = 29;
  // drawn when a race starts (by then the web font has loaded)
  m.userData.draw = () => { drawHint(cv.getContext('2d'), W, H); tex.needsUpdate = true; };
  return m;
}

function drawHint(c, W, H) {
  c.clearRect(0, 0, W, H);
  roundRect(c, 6, 6, W - 12, H - 12, 56); c.fillStyle = 'rgba(22, 12, 56, 0.86)'; c.fill();
  c.lineWidth = 8; c.strokeStyle = CREAM; c.stroke();
  const rows = [
    ['ハンドル', '両手の グリップ（中指）を にぎって 回す'],
    ['アクセル', '右トリガー'], ['ブレーキ', '左トリガー'],
    ['ドリフト', 'A / X ・ アイテム B / Y'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 62 + i * 70;
    c.font = `900 46px ${FONT}`; c.textAlign = 'right'; c.textBaseline = 'middle';
    c.fillStyle = GOLD; c.fillText(k, 300, y);
    c.font = `800 44px ${FONT}`; c.textAlign = 'left'; c.fillStyle = CREAM; c.fillText(v, 340, y);
  });
}

function buildWheel() {
  const g = new THREE.Group();
  const tilt = new THREE.Group(); tilt.rotation.x = -0.5; g.add(tilt);
  const spin = new THREE.Group(); tilt.add(spin);
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2d3a', roughness: 0.5 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.028, 10, 36), dark);
  spin.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 20), new THREE.MeshStandardMaterial({ color: '#ff5fa2', roughness: 0.4 }));
  hub.rotation.x = Math.PI / 2; spin.add(hub);
  for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.15, 0.02), dark);
    sp.position.set(Math.sin(a) * 0.1, -Math.cos(a) * 0.1, 0); sp.rotation.z = a; spin.add(sp);
  }
  // top marker, so you can see how far it is turned
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.035), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd93b').multiplyScalar(1.5), toneMapped: false }));
  mark.position.set(0, 0.19, 0); spin.add(mark);
  // glow ring while your hands hold it
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.034, 8, 36), new THREE.MeshBasicMaterial({ color: '#4fe3ff', transparent: true, opacity: 0.35, toneMapped: false }));
  grip.visible = false; spin.add(grip);
  g.userData.spin = spin; g.userData.grip = grip; g.userData.tilt = tilt;
  return g;
}

// a dark ring around the edge of the view (head-locked at render time, so it never lags)
function makeVignette() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float k; varying vec3 vP;
      void main(){ vec3 d = normalize(vP); float edge = 1.0 + d.z; // 0 straight ahead (-z), 2 behind
        float a = smoothstep(mix(0.55, 0.12, k), mix(0.85, 0.36, k), edge) * k;
        gl_FragColor = vec4(0.0, 0.0, 0.0, a); }`,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, fog: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 32, 16), mat);
  m.renderOrder = 1000;
  m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  m.matrixWorldAutoUpdate = false;
  m.visible = false;
  m.onBeforeRender = (renderer) => { if (renderer.xr.isPresenting) m.matrixWorld.copy(renderer.xr.getCamera().matrixWorld); };
  return m;
}

// a round pane of dark glass with a cream rim: the item slot, as on the flat screen
function porthole(c, x, y, r, live) {
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = live ? 'rgba(22,12,56,.8)' : 'rgba(22,12,56,.35)'; c.fill();
  const g = c.createRadialGradient(x, y + r * 1.1, r * 0.1, x, y, r * 1.05); g.addColorStop(0, live ? 'rgba(125,92,240,.95)' : 'rgba(125,92,240,.4)'); g.addColorStop(1, 'rgba(30,17,80,.35)');
  c.beginPath(); c.arc(x, y, r * 0.94, 0, 7); c.fillStyle = g; c.fill(); c.lineWidth = r * 0.075; c.strokeStyle = live ? CREAM : 'rgba(255,246,226,.5)'; c.stroke();
}
// a HUD panel: a canvas on a plane `w` metres wide, drawn over the scene
function makePod(w, cw, ch) {
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * ch) / cw), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  mesh.renderOrder = 25;
  return { cv, tex, mesh };
}
// at p in the seat frame, turned to face the eyes
function placePod(mesh, p) {
  mesh.position.copy(p);
  mesh.rotation.set(Math.atan2(p.y, Math.hypot(p.x, p.z)), Math.atan2(-p.x, -p.z), 0, 'YXZ');
}
