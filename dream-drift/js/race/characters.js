// race/characters.js — the public face of the racers: buildKart() puts a driver (racers/driver.js) into their kart
// (racers/chassis.js), animateDriver() makes the driver live (racers/anim.js), and the pictures for the menus are taken here.
// Who they are is racers/roster.js; how the bodies are made is tools/blender/racers/README.md.
// Kart local frame: +z forward, +y up, +x to the kart's left.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CHARACTERS, racerAssets as rosterAssets } from './racers/roster.js';
import { buildChassis } from './racers/chassis.js';
import { buildDriver, driverFile } from './racers/driver.js';
import { animate, play, hold, leave } from './racers/anim.js';
import { EXPR } from './racers/face.js';
export { CHARACTERS, charById, statMultipliers } from './racers/roster.js';
export { EXPR };

/** the files (under assets/) a racer needs before buildKart(c) */
export const racerAssets = (c) => [...new Set([driverFile(c.id), ...rosterAssets(c)])];

let blobTex = null;
function blobTexture() {
  if (blobTex) return blobTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const ctx = cv.getContext('2d'), g = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  blobTex = new THREE.CanvasTexture(cv); blobTex.userData.shared = true;
  return blobTex;
}

/** the whole kart for racer c (docs/DESIGN.md, section 2: Rig) */
export function buildKart(c, { noWheel = false } = {}) {
  const root = new THREE.Group(); root.name = 'kart-' + c.id;
  const visual = new THREE.Group(); root.add(visual);
  const car = buildChassis(c, { noWheel }); visual.add(car.group);
  const D = buildDriver(c, car.seat); D.root = root; D.wheelObj = car.steer || null;
  visual.add(D.group);

  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
  blob.position.y = 0.05; blob.renderOrder = 1; root.add(blob);

  const top = new THREE.Vector3(...(D.data.top || [0, 1.5, 0])).add(car.seat.hips);
  const rig = {
    root, visual, chassis: car.group, car, driver: D.group, head: D.bones.head, blob, D,
    ownsDriver: true, wheels: car.wheels, pivots: car.pivots, wheelR: car.wheelR, exhausts: car.exhausts, rearWheels: car.rearWheels, frontWheels: car.frontWheels,
    itemBack: car.itemBack || new THREE.Vector3(0, 0.55, -2.2), top, anim: D,
  };
  rig.setExpr = (e) => hold(D, e, 0.25);
  rig.look = (o = {}) => { D.look(o); car.setLook?.({ ...o, time: performance.now() / 1000 }); };
  rig.setLod = (l) => { D.setLod(l); car.setLod?.(l); };
  rig.act = (event, o) => play(D, event, o);   // react now: 'throwF' 'throwB' 'pass' 'gotcha' 'pick' … (racers/anim.js)
  rig.dispose = () => { leave(D); D.dispose(); car.dispose?.(); };
  animate(D, STILL, 0, true);
  return rig;
}
const STILL = { speed: 0, steer: 0 };

/** a mood for a while (the select screen and the podium use this): expression e for `secs` seconds */
export function holdExpression(rig, e, secs = 1.5) { hold(rig.D, e, secs); }

/** per frame: everything alive on the racer. k: the kart, or a stand-in with some of its fields; missing ones do no harm */
export function animateDriver(rig, k, dt) {
  if (!rig.D || dt <= 0) return;
  animate(rig.D, k, dt);
  rig.car.tick(k, dt); // lamps, and whatever moves on the kart
}

// ---------------------------------------------------------------------------------------------------------------------
// pictures for the menus and the HUD: a small photo studio. One renderer takes them all.
export function studioLights(scene, k = 1) {
  const key = new THREE.DirectionalLight('#fff1dc', 2.9 * k); key.position.set(3.2, 4.6, 4.6);
  const fill = new THREE.DirectionalLight('#9cc4ff', 0.75 * k); fill.position.set(-4.5, 1.6, 3.5);
  const rim = new THREE.DirectionalLight('#ffd6f4', 3.4 * k); rim.position.set(-2.6, 3.8, -4.6);
  const rim2 = new THREE.DirectionalLight('#a8e4ff', 1.8 * k); rim2.position.set(4.2, 2.2, -3.8);
  scene.add(key, fill, rim, rim2, new THREE.HemisphereLight('#fdf6ff', '#8c78b4', 0.55 * k));
  return { key, fill, rim, rim2 };
}
export function studioEnv(r) { const p = new THREE.PMREMGenerator(r), t = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose(); return t; }

function studio(size) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(size, size, false);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), L = studioLights(scene); scene.environment = studioEnv(r); scene.environmentIntensity = 0.55;
  L.key.castShadow = true; L.key.shadow.mapSize.set(1024, 1024); Object.assign(L.key.shadow.camera, { left: -2.2, right: 2.2, top: 3, bottom: -1 }); L.key.shadow.bias = -0.0008; L.key.shadow.normalBias = 0.02;
  return { r, scene };
}
function shoot(size, place, expr = EXPR.normal, list = CHARACTERS, finish = null) {
  const out = new Map();
  let st;
  try { st = studio(size); } catch { return out; }
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  for (const c of list) {
    const k = buildKart(c);
    k.blob.visible = false;
    hold(k.D, typeof expr === 'function' ? expr(c) : expr, 9);
    place(k, cam, c);
    k.root.traverse((o) => { if (o.isMesh && !o.material.transparent) o.receiveShadow = true; });
    st.scene.add(k.root);
    st.r.render(st.scene, cam);
    out.set(c.id, (finish ? finish(st.r.domElement, c) : st.r.domElement).toDataURL('image/png'));
    st.scene.remove(k.root);
    k.dispose();
  }
  st.scene.environment.dispose(); st.r.dispose();
  st.r.forceContextLoss?.();
  return out;
}

// The face icons are 32 … 80 px on the screen: the face fills the picture, hats, hair and horns run out of it. Per racer: the turn of
// the head, the height of the picture in metres, its middle above the middle of the face, the mood, a backing they stand out from (its middle, its rim); 0: no ink line (fluff has no edge).
const ICON = {
  luna: [0.36, 0.88, 0.22, 'laugh', '#ff5c9c', '#c81e68'], bolt: [0.34, 0.92, 0.10, 'happy', '#3f86ff', '#1637a8'], chili: [-0.36, 0.80, 0.26, 'smug', '#25c8b8', '#0a6f78'], garu: [0.30, 1.02, 0.20, 'normal', '#ffe06a', '#f09a1a'],
  abuku: [0.30, 0.86, 0.14, 'normal', '#2f8fe8', '#0d2f88'], doron: [0.34, 0.84, 0.20, 'grin', '#ffcf3e', '#ee8a12'], popo: [0.28, 0.86, 0.30, 'sleepy', '#4aa4ff', '#1f4fc8', 0], goro: [0.34, 1.02, 0.20, 'normal', '#ff5a44', '#a81a22'],
};
/** the face on its backing, with a dark line round it so that it holds together when it is small */
function badge(src, c) {
  const n = src.width, cv = document.createElement('canvas'), ink = document.createElement('canvas'); cv.width = cv.height = ink.width = ink.height = n;
  const g = cv.getContext('2d'), i = ink.getContext('2d'), [, , , , A, B, line = 1] = ICON[c.id] || [0, 0, 0, 0, c.kart, c.kart];
  i.drawImage(src, 0, 0); i.globalCompositeOperation = 'source-in'; i.fillStyle = '#1c0f3c'; i.fillRect(0, 0, n, n);
  const bg = g.createRadialGradient(n * 0.5, n * 0.42, n * 0.05, n * 0.5, n * 0.5, n * 0.72); bg.addColorStop(0, A); bg.addColorStop(1, B); g.fillStyle = bg; g.fillRect(0, 0, n, n);
  g.fillStyle = 'rgba(255,255,255,0.13)'; for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.2832 + 0.2; g.beginPath(); g.moveTo(n / 2, n / 2); g.arc(n / 2, n / 2, n, a, a + 0.35); g.fill(); }
  const w = n * 0.014; g.globalAlpha = 0.9; for (let k = 0; line && k < 16; k++) g.drawImage(ink, Math.cos(k * 0.3927) * w, Math.sin(k * 0.3927) * w); g.globalAlpha = 1; g.drawImage(src, 0, 0); return cv;
}
/** face icons, for the HUD, the results and the roster: Map id → dataURL */
export function renderPortraits(size = 256) {
  return shoot(size, (k, cam, c) => {
    const D = k.D, F = D.data.face, [yaw, H0, up] = ICON[c.id] || [0.35, 1.1, 0.1];
    k.car.group.visible = false;
    animate(D, { speed: 6, steer: 0 }, 0, true);
    k.root.rotation.y = yaw; k.root.updateMatrixWorld(true);
    const H = H0 * D.state.S.headSize, at = new THREE.Vector3(0, F?.eye ? (F.eye.y + (F.mouth?.y ?? F.eye.y)) / 2 : F?.screen?.y ?? 0.2, 0.2).applyMatrix4(D.bones.head.matrixWorld); at.y += up * H * 0.5;
    const d = 4.6; cam.fov = 2 * Math.atan(H / 2 / d) * (180 / Math.PI); cam.updateProjectionMatrix(); cam.position.set(at.x, at.y + 0.30, at.z + d); cam.lookAt(at);
  }, (c) => EXPR[ICON[c.id]?.[3]] ?? EXPR.grin, CHARACTERS, badge);
}

// the whole kart at three-quarters, smiling: Map id → dataURL. `ids` and `expr` for one racer's mood
const kartShot = (k, cam) => {
  animate(k.D, { speed: 12, steer: -0.35 }, 0, true);
  k.root.rotation.y = 0.5;
  cam.fov = 30; cam.updateProjectionMatrix();
  cam.position.set(2.5, 2.35, 5.0); cam.lookAt(0, 1.22, 0);
};
export function renderKartShots(size = 384, expr = EXPR.happy, ids = null) {
  return shoot(size, kartShot, expr, ids ? CHARACTERS.filter((c) => ids.includes(c.id)) : CHARACTERS);
}
