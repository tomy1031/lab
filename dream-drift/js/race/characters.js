// race/characters.js — the public face of the racers: buildKart() puts a driver (racers/driver.js) into their kart
// (racers/chassis.js), animateDriver() makes the driver live (racers/anim.js), and the pictures for the menus are taken here.
// Who they are is racers/roster.js; how the bodies are made is tools/blender/racers/README.md.
// Kart local frame: +z forward, +y up, +x to the kart's left.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CHARACTERS, racerAssets as rosterAssets } from './racers/roster.js';
import { buildChassis } from './racers/chassis.js';
import { buildDriver, driverFile } from './racers/driver.js';
import { animate, play, hold } from './racers/anim.js';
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
  rig.dispose = () => { D.dispose(); car.dispose?.(); };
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
function shoot(size, place, expr = EXPR.normal, list = CHARACTERS) {
  const out = new Map();
  let st;
  try { st = studio(size); } catch { return out; }
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  for (const c of list) {
    const k = buildKart(c);
    k.blob.visible = false;
    hold(k.D, expr, 9);
    place(k, cam, c);
    k.root.traverse((o) => { if (o.isMesh && !o.material.transparent) o.receiveShadow = true; });
    st.scene.add(k.root);
    st.r.render(st.scene, cam);
    out.set(c.id, st.r.domElement.toDataURL('image/png'));
    st.scene.remove(k.root);
    k.dispose();
  }
  st.scene.environment.dispose(); st.r.dispose();
  st.r.forceContextLoss?.();
  return out;
}

/** face icons (head and shoulders), for the HUD, the results and the roster: Map id → dataURL */
export function renderPortraits(size = 256) {
  return shoot(size, (k, cam, c) => {
    const D = k.D, P = D.data.portrait || {}, yaw = P.yaw ?? 0.42;
    k.car.group.visible = false;
    animate(D, { speed: 6, steer: 0 }, 0, true);
    k.root.rotation.y = yaw; k.root.updateMatrixWorld(true);
    const h = D.bones.head.getWorldPosition(new THREE.Vector3()); h.y += P.y ?? 0.24; h.x += P.x ?? 0;
    cam.fov = 24; cam.updateProjectionMatrix();
    const d = P.dist ?? 2.9; cam.position.set(h.x, h.y + 0.22 * d * 0.4, h.z + d); cam.lookAt(h.x, h.y, h.z);
  }, EXPR.grin);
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
