// track/world.js — assembles a course: sky, air, lights, the road and the course's own scenery
import * as THREE from 'three';
import { Track } from './track.js';
import { lookOf, skyFile, makeSky, setAir, setAirTime, sunDirOf, light } from './sky.js';
import { setGrade } from '../engine/post.js';
import { has, image, preload, release } from '../engine/assets.js';
import { makeRng, linearOutTree } from '../engine/util.js';
import * as props from './props.js';
import * as kit from './kit/index.js';

// files under assets/ every course needs (a course lists its own in course.assets, under courses/<id>/)
export const WORLD_ASSETS = [];
/** the files the sky of this course needs. If they were not preloaded the clouds fade in a moment later. */
export const worldAssets = (course) => [skyFile(course)].filter(Boolean);

// The sun has two shadow maps. near: sharp, round the camera and ahead of it, drawn every frame. far: the scenery up to
// a few hundred metres, without the racers, drawn again only when the camera has moved on. (half = half the side in metres)
const SHADOWS = {
  high: { near: { half: 34, size: 2048 }, far: { half: 150, size: 2048 } },
  mid: { near: { half: 30, size: 1024 }, far: { half: 120, size: 1024 } },
};

// quality: 'high' | 'mid' | 'low' | 'vr' — scenery kits read ctx.quality for how much to plant, and register
// ctx.onQuality(fn) to thin themselves out when the game lowers the quality in the middle of a race
export function buildWorld(course, { shadowSize = 2048, quality = 'high' } = {}) {
  const scene = new THREE.Scene();
  const look = lookOf(course), L = look.light;
  setAir(look);
  setGrade(look.picture);
  // three.js only looks at this to know that there is fog; the real haze is in track/sky.js
  scene.fog = new THREE.Fog(Array.isArray(look.sky.horizon) ? look.sky.horizon[0] : look.sky.horizon, look.air.near, look.air.far);
  scene.environmentIntensity = L.env ?? 1;

  const file = skyFile(course);
  const sky = makeSky(look, file && has(file) ? image(file) : null, { quality });
  scene.add(sky);
  release('sky/'); // the picture is in the sky's own texture now (freed with the course)
  scene.userData.look = look; scene.userData.sky = sky; // engine/renderer.js reads these
  let gone = false;
  sky.material.addEventListener('dispose', () => { gone = true; });
  if (file && !sky.userData.ready) {
    preload([file]).then(() => { if (!gone) { sky.userData.setClouds(image(file), true); scene.userData.onSky?.(); } release(file); }, () => { /* a clear sky, then */ });
  }

  const hemi = new THREE.HemisphereLight(new THREE.Color(...light(L.fill[0])), new THREE.Color(...light(L.fill[1])), L.fill[2] ?? 0.6);
  scene.add(hemi);
  const sunDir = sunDirOf(look);
  { // light from a sun on the horizon would only graze the road and draw endless shadows: lift the lamp a little
    const lo = Math.sin(((L.minElevation ?? 12) * Math.PI) / 180);
    if (sunDir.y < lo) { const h = Math.hypot(sunDir.x, sunDir.z) || 1, k = Math.sqrt(1 - lo * lo) / h; sunDir.set(sunDir.x * k, lo, sunDir.z * k); }
  }
  const lamp = (strength) => {
    const l = new THREE.DirectionalLight(new THREE.Color(...light(L.key[0])), strength);
    l.castShadow = true;
    l.shadow.intensity = L.shadow ?? 1;
    scene.add(l, l.target);
    return l;
  };
  const sun = lamp(L.key[1] ?? 3), sunFar = lamp(0); // the second only carries the far shadow map (see engine/post.js)
  sunFar.shadow.autoUpdate = false;
  { // the racers move on while the far map stays: leave them out of it
    const update = sunFar.shadow.updateMatrices;
    let hidden = null;
    sunFar.shadow.updateMatrices = function (...a) {
      hidden = scene.children.filter((o) => o.visible && o.name === 'race');
      for (const o of hidden) o.visible = false;
      update.apply(this, a);
    };
    scene.onAfterRender = () => { if (hidden) { for (const o of hidden) o.visible = true; hidden = null; } };
  }

  const track = new Track(course);
  scene.add(track.buildMeshes(course.road));

  const updaters = [], hazards = [], qualityFns = [];
  const ctx = {
    THREE, scene, track, props, kit, course, quality, look, sunDir,
    rng: makeRng(course.seed || 1),
    add: (o) => { scene.add(o); return o; },
    onUpdate: (fn) => updaters.push(fn),
    onQuality: (fn) => { qualityFns.push(fn); fn(quality); },
    // things the race steps and karts can run into (trains): see track/rail.js
    addHazard: (h) => { hazards.push(h); return h; },
  };
  course.build(ctx);
  linearOutTree(scene);

  // ---- shadows follow the camera in whole steps of a shadow pixel, so their edges never crawl
  const lr = new THREE.Vector3().crossVectors(sunDir, new THREE.Vector3(0, 1, 0)).normalize();
  const lu = new THREE.Vector3().crossVectors(lr, sunDir).normalize();
  const reach = Math.min(420, 60 / Math.max(0.15, sunDir.y)); // how far towards the sun a tall thing may stand and still throw its shadow here
  let S = null;
  const setShadows = (q) => {
    S = SHADOWS[q] || null;
    sunFar.visible = !!S; sun.castShadow = !!S;
    if (!S) return;
    for (const [l, m] of [[sun, S.near], [sunFar, S.far]]) {
      const size = l === sun ? Math.min(m.size, Math.max(shadowSize, 512)) : m.size, c = l.shadow.camera, back = reach + m.half;
      l.shadow.mapSize.set(size, size);
      m.texel = (2 * m.half) / size; m.back = back;
      Object.assign(c, { left: -m.half, right: m.half, top: m.half, bottom: -m.half, near: 1, far: back + m.half + 60 });
      c.updateProjectionMatrix();
      l.shadow.bias = -(m.texel * 0.9 + 0.015) / c.far;
      l.shadow.normalBias = m.texel * 2.4; // the filter looks two and a half texels far
    }
    sunFar.shadow.needsUpdate = true;
  };
  setShadows(quality);
  const place = (l, m, at) => {
    const a = Math.round(at.dot(lr) / m.texel) * m.texel, b = Math.round(at.dot(lu) / m.texel) * m.texel, c = at.dot(sunDir);
    at.copy(lr).multiplyScalar(a).addScaledVector(lu, b).addScaledVector(sunDir, c);
    l.target.position.copy(at);
    l.position.copy(at).addScaledVector(sunDir, m.back);
  };
  const at = new THREE.Vector3(), fwd = new THREE.Vector3(), farAt = new THREE.Vector3(1e9, 0, 0);
  let farAge = 0;

  return {
    scene, track, sky, sun, hemi, hazards, look,
    setQuality(q) { ctx.quality = q; setShadows(q); for (const fn of qualityFns) fn(q); },
    update(dt, t, camera, target) {
      sky.userData.update(dt, t);
      setAirTime(t);
      if (S && camera.matrixWorld) {
        fwd.set(0, 0, -1).applyQuaternion(camera.quaternion); fwd.y = 0;
        if (fwd.lengthSq() > 1e-6) fwd.normalize();
        const y = target ? target.y : camera.position.y;
        // almost all of the map lies in front of the camera, where you see it
        at.copy(camera.position).addScaledVector(fwd, S.near.half * 0.82); at.y = y;
        place(sun, S.near, at);
        at.copy(camera.position).addScaledVector(fwd, S.far.half * 0.7); at.y = y;
        farAge += dt;
        if (at.distanceToSquared(farAt) > 14 * 14 || farAge > 3) {
          farAt.copy(at); farAge = 0;
          place(sunFar, S.far, at);
          sunFar.shadow.needsUpdate = true;
        }
      }
      for (const fn of updaters) fn(dt, t, camera);
    },
  };
}
