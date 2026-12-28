// world/bits.js — small things flying about: wood chips, leaves shaken out of a crown, dust, sparks, tinder smoke.
// One InstancedMesh for the solid bits and one for the soft puffs, reused round and round; nothing is drawn while
// nothing flies.
import * as THREE from 'three';

const MAX = 140, PUFFS = 48;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
const rnd = (a, b) => a + Math.random() * (b - a);

const KINDS = {
  chip: { size: [0.018, 0.05], shape: [1, 0.28, 0.55], life: [0.9, 1.6], g: 9.8, drag: 0.4, colors: ['#e9c993', '#d9ad72', '#f1d9ab', '#a87c4e'] },
  bark: { size: [0.015, 0.035], shape: [1, 0.3, 0.7], life: [0.8, 1.3], g: 9.8, drag: 0.5, colors: ['#5d4630', '#6d5238', '#4b3826'] },
  leaf: { size: [0.05, 0.11], shape: [1, 0.05, 0.6], life: [2.5, 5], g: 1.5, drag: 1.7, flutter: 1, colors: ['#5f8f35', '#7aa63c', '#446f2a', '#93a844'] },
  spark: { size: [0.006, 0.014], shape: [1, 1, 1], life: [0.25, 0.6], g: 5, drag: 0.8, glow: true, colors: ['#ffd98a', '#ffb04a', '#fff2c4'] },
  ash: { size: [0.004, 0.009], shape: [1, 0.4, 0.8], life: [0.5, 0.9], g: 6, drag: 1, colors: ['#4a3526', '#2c211a', '#6a4a30'] },
};

export class Bits {
  constructor(scene, terrain) {
    this.terrain = terrain;
    const geo = new THREE.OctahedronGeometry(0.62, 0);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), MAX);
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.setAttribute('aFade', new THREE.InstancedBufferAttribute(new Float32Array(PUFFS), 1).setUsage(THREE.DynamicDrawUsage));
    this.puffs = new THREE.InstancedMesh(quad, puffMaterial(), PUFFS);
    for (const m of [this.mesh, this.puffs]) { m.frustumCulled = false; m.visible = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _c.set('#fff')); scene.add(m); }
    this.mesh.name = 'bits'; this.puffs.name = 'puffs'; this.puffs.renderOrder = 3;
    this.list = []; this.soft = [];
  }

  /** n bits of a kind from p; dir (Vector3) = where they fly, speed m/s, spread 0…1, size × scale */
  burst(kind, n, p, { dir = null, speed = 2, spread = 0.6, scale = 1, color = null, r = 0 } = {}) {
    const K = KINDS[kind];
    for (let i = 0; i < n; i++) {
      if (this.list.length >= MAX) this.list.shift();
      const v = new THREE.Vector3(rnd(-1, 1), rnd(-0.3, 1), rnd(-1, 1)).multiplyScalar(spread);
      if (dir) v.add(dir); else v.y += 0.5;
      v.multiplyScalar(speed * rnd(0.5, 1.15));
      this.list.push({ K, p: new THREE.Vector3(p.x + rnd(-r, r), p.y + rnd(-r, r) * 0.6, p.z + rnd(-r, r)), v, life: rnd(...K.life), t: 0, s: rnd(...K.size) * scale, a: rnd(0, 6), b: rnd(0, 6), w: rnd(-14, 14), rest: false, c: new THREE.Color(color || K.colors[Math.floor(Math.random() * K.colors.length)]) });
    }
  }

  /** soft puffs: smoke or dust. size in metres (grows), rise m/s, a = how thick 0…1 */
  puff(n, p, { size = 0.3, grow = 1.6, rise = 0.5, life = 1.6, a = 0.4, color = '#cfcac0', r = 0.05, dir = null } = {}) {
    for (let i = 0; i < n; i++) {
      if (this.soft.length >= PUFFS) this.soft.shift();
      this.soft.push({ p: new THREE.Vector3(p.x + rnd(-r, r), p.y + rnd(-r, r) * 0.3, p.z + rnd(-r, r)), v: new THREE.Vector3(rnd(-0.12, 0.12) + (dir?.x || 0), rise * rnd(0.7, 1.2) + (dir?.y || 0), rnd(-0.12, 0.12) + (dir?.z || 0)), t: 0, life: life * rnd(0.75, 1.25), s: size * rnd(0.7, 1.2), grow, a, c: new THREE.Color(color), ph: rnd(0, 6) });
    }
  }

  update(dt, camera, light = 1) {
    if (!this.list.length && !this.soft.length) { this.mesh.visible = this.puffs.visible = false; return; }
    let n = 0;
    this.list = this.list.filter((b) => (b.t += dt) < b.life);
    for (const b of this.list) {
      const K = b.K;
      if (!b.rest) {
        b.v.y -= K.g * dt; b.v.multiplyScalar(Math.max(0, 1 - K.drag * dt));
        if (K.flutter) { b.v.x += Math.sin(b.t * 5 + b.a) * dt * 1.4; b.v.z += Math.cos(b.t * 4 + b.b) * dt * 1.4; }
        b.p.addScaledVector(b.v, dt);
        b.a += b.w * dt * (K.flutter ? 0.25 : 1); b.b += b.w * 0.7 * dt * (K.flutter ? 0.25 : 1);
        const y = this.terrain.heightAt(b.p.x, b.p.z) + b.s * 0.3;
        if (b.p.y < y) { b.p.y = y; if (Math.abs(b.v.y) > 1.6 && !K.flutter) { b.v.y *= -0.3; b.v.x *= 0.5; b.v.z *= 0.5; } else { b.rest = true; b.life = Math.max(b.life, b.t + 1.2); } }
      }
      const k = b.s * Math.min(1, (b.life - b.t) * 3);
      _m.compose(b.p, _q.setFromEuler(_e.set(b.a, b.b, 0)), _s.set(K.shape[0] * k, K.shape[1] * k, K.shape[2] * k));
      this.mesh.setMatrixAt(n, _m);
      this.mesh.setColorAt(n++, K.glow ? _c.copy(b.c).multiplyScalar(4 / Math.max(0.25, light)) : b.c);
    }
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
    n = 0;
    this.soft = this.soft.filter((b) => (b.t += dt) < b.life);
    camera.getWorldQuaternion(_q);
    for (const b of this.soft) {
      const u = b.t / b.life;
      b.p.addScaledVector(b.v, dt); b.v.x += Math.sin(b.t * 2 + b.ph) * dt * 0.12;
      const s = b.s * (0.5 + u * b.grow);
      _m.compose(b.p, _q, _s.set(s, s, s));
      this.puffs.setMatrixAt(n, _m);
      this.puffs.geometry.attributes.aFade.setX(n, b.a * Math.min(1, u * 6) * (1 - u) * (1 - u * 0.3));
      this.puffs.setColorAt(n++, _c.copy(b.c).multiplyScalar(0.25 + 0.75 * light));
    }
    this.puffs.count = n; this.puffs.visible = n > 0;
    if (n) { this.puffs.instanceMatrix.needsUpdate = true; this.puffs.instanceColor.needsUpdate = true; this.puffs.geometry.attributes.aFade.needsUpdate = true; }
  }
}

function puffMaterial() {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade; varying float vFade; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade; vP = position.xy * 2.0;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade; varying vec2 vP;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat rr = dot(vP, vP); diffuseColor.a *= vFade * smoothstep(1.0, 0.0, rr);');
  };
  return m;
}
