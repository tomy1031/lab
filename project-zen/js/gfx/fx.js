// js/gfx/fx.js — gold sparks and dust (additive points), the vermilion attack lines, the 円相 posture ring,
// brush-stroke hand trails, and the vignette shell that cools / inks the edge of view.
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { ensoTexture } from './textures.js';
import { shared } from './materials.js';

const GOLD = new THREE.Color(COLORS.gold);   // drawn without tone mapping: the purest gold on screen

// ---------- shards: a fixed pool of small triangles (gold when a blow lands, black clay when a vessel breaks) ----------
// They move in game time: stop, and they hang in the air.
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export class Sparks {
  constructor(scene, max = 500) {
    this.max = max; this.next = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.rot = new Float32Array(max * 3); this.spin = new Float32Array(max * 3);
    this.life = new Float32Array(max); this.age = new Float32Array(max); this.size = new Float32Array(max);
    // one flat triangle, drawn double-sided
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.3, 0, 0.5, -0.3, 0, 0.05, 0.6, 0]), 3));
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, fog: false }), max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, _m); this.mesh.setColorAt(i, GOLD); }
    scene.add(this.mesh);
  }
  burst(p, n = 20, speed = 1.6, color = GOLD, spread = null, life = 0.7, size = 0.022) {
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % this.max;
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), sp = speed * (0.3 + Math.random() * 0.7);
      let vx = Math.sin(b) * Math.cos(a) * sp, vy = Math.cos(b) * sp, vz = Math.sin(b) * Math.sin(a) * sp;
      if (spread) { vx += spread.x; vy += spread.y; vz += spread.z; }
      this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([vx, vy, vz], i * 3);
      this.rot.set([Math.random() * 6, Math.random() * 6, Math.random() * 6], i * 3);
      this.spin.set([(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14], i * 3);
      this.life[i] = life * (0.6 + Math.random() * 0.6); this.age[i] = 0;
      this.size[i] = size * (0.5 + Math.random());
      this.mesh.setColorAt(i, color);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(gdt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.age[i] += gdt;
      const k = i * 3;
      if (this.age[i] >= this.life[i]) { this.life[i] = 0; _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); continue; }
      this.vel[k + 1] -= 2.4 * gdt;
      const drag = Math.exp(-1.6 * gdt);
      this.vel[k] *= drag; this.vel[k + 1] *= drag; this.vel[k + 2] *= drag;
      this.pos[k] += this.vel[k] * gdt; this.pos[k + 1] += this.vel[k + 1] * gdt; this.pos[k + 2] += this.vel[k + 2] * gdt;
      this.rot[k] += this.spin[k] * gdt; this.rot[k + 1] += this.spin[k + 1] * gdt; this.rot[k + 2] += this.spin[k + 2] * gdt;
      const f = 1 - this.age[i] / this.life[i];
      _s.setScalar(this.size[i] * Math.min(1, f * 3));
      _m.compose(_p.set(this.pos[k], this.pos[k + 1], this.pos[k + 2]), _q.setFromEuler(_e.set(this.rot[k], this.rot[k + 1], this.rot[k + 2])), _s);
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------- a brush line made of short cylinders (attack lines, the pebble's arc) ----------
const UP = new THREE.Vector3(0, 1, 0);
export class BrushLine {
  constructor(scene, color = COLORS.shu, segs = 16, radius = 0.006) {
    this.segs = segs;
    this.mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, fog: false, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(radius, radius, 1, 8, 1, true), this.mat, segs);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    // the halo: 4× wider, faint, additive — the line glows against the dark
    this.haloMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, fog: false, toneMapped: false });
    this.halo = new THREE.InstancedMesh(new THREE.CylinderGeometry(radius * 4, radius * 4, 1, 8, 1, true), this.haloMat, segs);
    this.halo.frustumCulled = false; this.halo.count = 0;
    this.mesh.add(this.halo);
    this.radius = radius;
    scene.add(this.mesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._d = new THREE.Vector3();
  }
  // pts: array of Vector3; frac: how much of the line is drawn (0..1); taper: thinner at the end
  set(pts, frac = 1, opacity = 0.9) {
    const n = Math.min(this.segs, pts.length - 1);
    const total = n * frac;
    let count = 0;
    for (let i = 0; i < n && i < total; i++) {
      const a = pts[i], b = pts[i + 1];
      const part = Math.min(1, total - i);
      this._d.subVectors(b, a); const L = this._d.length() * part;
      if (L < 1e-5) continue;
      this._d.normalize();
      this._p.copy(a).addScaledVector(this._d, L / 2);
      this._q.setFromUnitVectors(UP, this._d);
      const w = 1.4 - 0.9 * (i / Math.max(1, n));     // brush: thick at the start, thin at the tip
      this._s.set(w, L, w);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(count, this._m); this.halo.setMatrixAt(count, this._m); count++;
    }
    this.mesh.count = count; this.halo.count = count;
    this.mesh.instanceMatrix.needsUpdate = true; this.halo.instanceMatrix.needsUpdate = true;
    this.mat.opacity = opacity; this.haloMat.opacity = 0.16 * opacity;
    this.mesh.visible = count > 0;
  }
  hide() { this.mesh.count = 0; this.mesh.visible = false; }
  dispose(scene) { scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mat.dispose(); this.halo.geometry.dispose(); this.haloMat.dispose(); }
}

// ---------- 円相: the enemy's posture as a brush ring on the floor; the gap grows as posture drops ----------
const ensoTex = () => (ensoTex.t ||= ensoTexture());
export function makeEnso() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: ensoTex() }, uFrac: { value: 1 }, uColor: { value: new THREE.Color(COLORS.ai) }, uGlow: { value: 0 }, uGold: { value: GOLD } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float uFrac; uniform vec3 uColor; uniform float uGlow; uniform vec3 uGold; varying vec2 vUv;
      void main(){ vec2 p = vUv - 0.5; float a = atan(p.x, p.y) / 6.28318 + 0.5; vec4 t = texture2D(map, vUv);
        float on = step(a, uFrac); float alpha = t.a * mix(on, 1.0, uGlow) * mix(0.7, 0.95, uGlow);
        if (alpha < 0.01) discard; gl_FragColor = vec4(mix(uColor, uGold, uGlow), alpha); }`,
    transparent: true, depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), mat);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.006;
  return m;
}

// ---------- brush trails behind fast hands ----------
export class Trail {
  constructor(scene, color = COLORS.ai, n = 24) {
    this.n = n; this.pts = []; this.dirs = [];
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 2 * 3); this.alpha = new Float32Array(n * 2);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    const idx = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) } },
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uColor; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(uColor, vA * 0.28); }',
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.width = 0.04; this.life = 0.25; this.t = 0;
    this._side = new THREE.Vector3();
  }
  // shape: fist = thick & short, knife = thin & long, palm = wide & thin
  push(p, v, dt, shape, camPos) {
    this.t += dt;
    const speed = v.length();
    const w = shape === 'fist' ? 0.05 : shape === 'open' ? 0.07 : 0.025;
    const life = shape === 'fist' ? 0.16 : shape === 'open' ? 0.22 : 0.3;
    this.pts.unshift({ p: p.clone(), t: this.t, w: speed > 1.0 ? w : 0, life });
    while (this.pts.length > this.n) this.pts.pop();
    for (let i = 0; i < this.n; i++) {
      const e = this.pts[i];
      const k = i * 6;
      if (!e) { this.alpha[i * 2] = this.alpha[i * 2 + 1] = 0; continue; }
      const age = this.t - e.t, f = Math.max(0, 1 - age / e.life);
      const nxt = this.pts[i + 1] || e;
      this._side.subVectors(e.p, nxt.p).cross(this._side.clone().subVectors(camPos, e.p)).normalize().multiplyScalar(e.w * f * 0.5);
      this.pos[k] = e.p.x + this._side.x; this.pos[k + 1] = e.p.y + this._side.y; this.pos[k + 2] = e.p.z + this._side.z;
      this.pos[k + 3] = e.p.x - this._side.x; this.pos[k + 4] = e.p.y - this._side.y; this.pos[k + 5] = e.p.z - this._side.z;
      this.alpha[i * 2] = this.alpha[i * 2 + 1] = e.w > 0 ? f : 0;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.alpha.needsUpdate = true;
  }
}

// ---------- the vignette shell on the camera: cold edge when still, ink when broken, a red pulse when hurt ----------
export function makeVignette() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uStill: shared.uStill, uInk: { value: 0 }, uHurt: { value: 0 }, uClock: shared.uClock, uShu: { value: new THREE.Color(COLORS.shu) }, uAi: { value: new THREE.Color(0x24345e) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uStill; uniform float uInk; uniform float uHurt; uniform float uClock; uniform vec3 uShu; uniform vec3 uAi; varying vec3 vDir;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float c = clamp(-vDir.z, 0.0, 1.0);           // 1 straight ahead, 0 at 90°
        float edge = smoothstep(0.92, 0.45, c);
        float a = edge * mix(0.0, 0.2, uStill);
        vec3 col = uAi;
        float ang = atan(vDir.y, vDir.x);
        float ink = smoothstep(0.95 - 0.55 * uInk, 0.5 - 0.3 * uInk, c + 0.12 * (n2(vec2(ang * 3.0, uClock * 0.2)) - 0.5)) * uInk;
        a = max(a, ink * 0.95);
        col = mix(col, vec3(0.03, 0.04, 0.08), ink);
        a = max(a, edge * uHurt * 0.6);
        col = mix(col, uShu * 0.7, uHurt * edge);
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), mat);
  m.renderOrder = 999; m.frustumCulled = false;
  return m;
}

// ---------- an expanding gold ring (hit feedback where there is no vibration) ----------
export class Rings {
  constructor(scene, max = 8) {
    this.items = [];
    for (let i = 0; i < max; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0x4a6cc0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
      m.visible = false; scene.add(m); this.items.push({ m, t: 0, life: 0 });
    }
    this.next = 0;
  }
  spawn(p, camPos, size = 0.08, life = 0.3) {
    const it = this.items[this.next]; this.next = (this.next + 1) % this.items.length;
    it.m.position.copy(p); it.m.lookAt(camPos); it.t = 0; it.life = life; it.size = size; it.m.visible = true;
  }
  update(dt) {
    for (const it of this.items) {
      if (!it.m.visible) continue;
      it.t += dt;
      const f = it.t / it.life;
      if (f >= 1) { it.m.visible = false; continue; }
      it.m.scale.setScalar(it.size * (0.4 + 1.6 * f));
      it.m.material.opacity = 0.9 * (1 - f);
    }
  }
}
