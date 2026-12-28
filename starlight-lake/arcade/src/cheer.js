import * as THREE from 'three';
import { rand, pick } from '../../src/util.js';

// What a hit looks like. The effects shared with Starlight Lake are made of added light, which
// vanishes against a daylight sky, so EYE GYM has its own: soap droplets, stars and paper
// ribbons drawn as solid, outlined things, and a coloured ring. One pool, one draw call, and
// nothing is allocated while playing.

const DROP = 0, STAR = 1, PAPER = 2;
const PARTY = [[1.0, 0.44, 0.66], [0.25, 0.72, 1.0], [1.0, 0.71, 0.18], [0.31, 0.81, 0.44], [0.6, 0.48, 1.0], [1.0, 1.0, 1.0]];
const GOLD = [1.0, 0.78, 0.22];
const _p = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _f = new THREE.Vector3();

export class Cheer {
  constructor(app) {
    this.app = app;
    this.group = new THREE.Group();
    const N = this.N = 520;
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.col = new Float32Array(N * 3);
    this.info = new Float32Array(N * 4);                 // size (m), turn, kind, alpha
    this.life = new Float32Array(N); this.max = new Float32Array(N); this.base = new Float32Array(N);
    this.grav = new Float32Array(N); this.drag = new Float32Array(N); this.spin = new Float32Array(N);
    this.next = 0; this.alive = 0;
    const geo = this.geo = new THREE.BufferGeometry();
    for (const [k, a, n] of [['position', this.pos, 3], ['aColor', this.col, 3], ['aInfo', this.info, 4]]) geo.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: { uPpd: { value: 14 } },
      transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: /* glsl */`
        attribute vec3 aColor; attribute vec4 aInfo; uniform float uPpd; varying vec3 vC; varying vec4 vI;
        void main(){ vC = aColor; vI = aInfo; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aInfo.x / max(0.05, -mv.z) * 57.3 * uPpd, 0.0, 90.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`
        varying vec3 vC; varying vec4 vI;
        void main(){
          vec2 p = (gl_PointCoord - 0.5) * vec2(2.0, -2.0); float r = length(p), px = fwidth(p.x) * 1.4;
          vec3 c = vC; float a;
          if (vI.z < 0.5) {                                        // a droplet of soapy water
            a = smoothstep(0.86 + px, 0.86 - px, r);
            c = mix(vC * 1.25, vC * 0.62, smoothstep(0.3, 0.86, r));
            c = mix(c, vec3(1.0), smoothstep(0.3, 0.12, length(p - vec2(-0.3, 0.34))) + 0.45 * smoothstep(0.34, 0.1, length(p - vec2(0.28, -0.42))));
            a *= 0.72 + 0.28 * smoothstep(0.35, 0.8, r);
          } else {
            float s = sin(vI.y), k = cos(vI.y); vec2 q = vec2(k * p.x - s * p.y, s * p.x + k * p.y);
            if (vI.z < 1.5) {                                      // a star with a deep outline
              float an = atan(q.y, q.x), e = 0.42 + 0.4 * pow(0.5 + 0.5 * cos(5.0 * an), 1.6);
              a = smoothstep(e + px, e - px, r);
              c = mix(vC * 0.5, mix(vC, vec3(1.0), 0.55 * smoothstep(0.5, 0.0, r)), smoothstep(e - 0.1 + px, e - 0.13 - px, r));
            } else {                                               // a slip of paper turning over
              float w = abs(sin(vI.y * 1.7)) * 0.42 + 0.06;
              a = smoothstep(w + px, w - px, abs(q.x)) * smoothstep(0.62 + px, 0.62 - px, abs(q.y));
              c = vC * (sin(vI.y * 1.7) > 0.0 ? 1.0 : 0.72);
            }
          }
          a *= vI.w; if (a < 0.004) discard;
          gl_FragColor = vec4(min(c, 1.0) * a, a);
        }`,
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 40;
    this.group.add(this.points);
    this.rings = Array.from({ length: 6 }, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Vector3() }, uK: { value: 0 } },
        transparent: true, depthWrite: false, premultipliedAlpha: true,
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */`
          uniform vec3 uColor; uniform float uK; varying vec2 vP;
          void main(){
            float r = length(vP), w = 0.2 * (1.0 - uK) + 0.015, px = fwidth(r);
            float a = smoothstep(0.96 - w - px, 0.96 - w + px, r) * smoothstep(0.96 + px, 0.96 - px, r) * (1.0 - uK * uK);
            gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.75 * smoothstep(0.96 - w, 0.96, r)) * a, a);
          }`,
      }));
      m.visible = false; m.renderOrder = 14; m.frustumCulled = false;
      this.group.add(m);
      return { m, t: 1, size: 0.1, life: 0.4 };
    });
    this.ringNext = 0;
  }

  add(kind, x, y, z, vx, vy, vz, c, size, life, { grav = 1.6, drag = 1.2, spin = 6 } = {}) {
    const i = this.next, j = i * 3; this.next = (i + 1) % this.N;
    this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z;
    this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.col[j] = c[0]; this.col[j + 1] = c[1]; this.col[j + 2] = c[2];
    this.info[i * 4 + 1] = rand(0, 6.28); this.info[i * 4 + 2] = kind;
    this.base[i] = size; this.life[i] = this.max[i] = life;
    this.grav[i] = grav; this.drag[i] = drag; this.spin[i] = rand(-spin, spin);
    this.alive = Math.max(this.alive, life);
  }

  /** Axes across the line of sight at p: _r to the right, _u up, _f toward the player. */
  frame(p) {
    _f.subVectors(this.app.head, p).normalize();
    _r.set(0, 1, 0).cross(_f).normalize(); _u.crossVectors(_f, _r);
  }

  ring(p, color, size, life = 0.38) {
    const r = this.rings[this.ringNext]; this.ringNext = (this.ringNext + 1) % this.rings.length;
    r.m.position.copy(p); r.m.lookAt(this.app.head); r.m.material.uniforms.uColor.value.fromArray(color);
    r.t = 0; r.size = size; r.life = life; r.m.visible = true;
  }

  /** Things flying out from p in the plane you see; `from` starts them on a rim of that radius. */
  spray(kind, p, n, color, { from = 0, speed = 0.5, size = 0.02, life = 0.7, up = 0, ...o } = {}) {
    this.frame(p);
    for (let i = 0; i < n; i++) {
      const a = (i + rand(-0.4, 0.4)) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), v = speed * rand(0.45, 1.15), z = speed * rand(-0.15, 0.5);
      this.add(kind, p.x + (_r.x * c + _u.x * s) * from, p.y + (_r.y * c + _u.y * s) * from, p.z + (_r.z * c + _u.z * s) * from,
        (_r.x * c + _u.x * s) * v + _f.x * z, (_r.y * c + _u.y * s) * v + _f.y * z + up, (_r.z * c + _u.z * s) * v + _f.z * z,
        color || pick(PARTY), size * rand(0.55, 1.25), life * rand(0.7, 1.2), o);
    }
  }

  /** Every right answer: a ring in the game's colour and a handful of stars, more as the streak grows. */
  hit(p, color, combo, big = false) {
    const d = p.distanceTo(this.app.head), k = Math.max(0.45, d * 0.42);
    this.ring(p, big ? GOLD : color, 0.17 * k + 0.03);
    this.spray(STAR, p, Math.min(16, 6 + combo) + (big ? 10 : 0), GOLD, { speed: 0.75 * k, size: (big ? 0.062 : 0.05) * k, life: 0.65, up: 0.25 * k, from: 0.03 * k, grav: 1.5 * k });
    if (combo >= 5 || big) this.spray(PAPER, p, 8, null, { speed: 0.95 * k, size: 0.045 * k, life: 0.8, up: 0.3 * k, grav: 1.4 * k });
  }

  /** A soap bubble bursting: its film turns into droplets along the rim, which fall. */
  pop(p, radius, color, golden) {
    this.spray(DROP, p, 20, golden ? GOLD : color, { from: radius * 0.92, speed: radius * 5.5, size: radius * 0.34, life: 0.55, grav: 2.6, drag: 2.2 });
    this.spray(DROP, p, 12, golden ? GOLD : color, { from: radius * 0.8, speed: radius * 9, size: radius * 0.16, life: 0.5, grav: 2.6, drag: 3 });
  }

  /** A streak: ribbons and stars shoot up on both sides, clear of the targets in the middle. */
  fountains(n = 34) {
    for (const side of [-1, 1]) {
      this.app.stagePoint(side * 34, -24, 1.7, _p); this.frame(_p);
      for (let i = 0; i < n; i++) {
        const v = rand(1.5, 3.1), out = side * rand(-0.35, 0.3);
        this.add(i % 3 ? PAPER : STAR, _p.x, _p.y, _p.z, _r.x * out, v, _r.z * out, i % 3 ? pick(PARTY) : GOLD, rand(0.028, 0.05), rand(1.0, 1.7), { grav: 2.6, drag: 0.9, spin: 9 });
      }
    }
  }

  /** The end of a round: paper rain across the whole view. */
  rain(n = 150) {
    for (let i = 0; i < n; i++) {
      this.app.stagePoint(rand(-46, 46), rand(24, 52), rand(1.5, 3.4), _p);
      this.add(i % 5 ? PAPER : STAR, _p.x, _p.y, _p.z, rand(-0.25, 0.25), rand(-0.5, 0.1), rand(-0.25, 0.25), i % 5 ? pick(PARTY) : GOLD, rand(0.032, 0.06), rand(2.2, 3.6), { grav: 1.1, drag: 1.3, spin: 7 });
    }
  }

  /** Fireworks for a record or an S. */
  fireworks() {
    [[-20, 20, 0], [18, 24, 260], [-2, 29, 520]].forEach(([az, el, ms], i) => setTimeout(() => {
      const p = this.app.stagePoint(az, el, 2.6);
      this.ring(p, PARTY[i], 0.5, 0.6);
      this.spray(STAR, p, 34, PARTY[i + 1], { speed: 1.9, size: 0.085, life: 1.2, grav: 1.0, drag: 1.7 });
      this.spray(PAPER, p, 22, null, { speed: 1.2, size: 0.06, life: 1.5, grav: 1.0, drag: 1.4 });
      this.app.sound.pop(p, i * 4);
    }, ms));
  }

  update(dt, head, ppd) {
    for (const r of this.rings) {
      if (!r.m.visible) continue;
      r.t += dt / r.life;
      if (r.t >= 1) { r.m.visible = false; continue; }
      r.m.material.uniforms.uK.value = r.t;
      r.m.scale.setScalar(r.size * (0.45 + 0.75 * (1 - Math.pow(1 - r.t, 3))));
    }
    this.points.visible = this.alive > 0;
    if (this.alive <= 0) return;
    this.alive -= dt;
    this.points.material.uniforms.uPpd.value = ppd;
    for (let i = 0; i < this.N; i++) {
      const q = i * 4;
      if (this.life[i] <= 0) { this.info[q] = 0; continue; }
      this.life[i] -= dt;
      const j = i * 3, left = Math.max(0, this.life[i] / this.max[i]), keep = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[j + 1] -= this.grav[i] * dt;
      for (let c = 0; c < 3; c++) { this.vel[j + c] *= keep; this.pos[j + c] += this.vel[j + c] * dt; }
      this.info[q] = this.base[i] * Math.min(1, (1 - left) * 9 + 0.4) * (left < 0.35 && this.info[q + 2] < 1.5 ? 0.35 + left / 0.35 * 0.65 : 1);
      this.info[q + 1] += this.spin[i] * dt;
      this.info[q + 3] = Math.min(1, left / 0.25);
    }
    for (const k in this.geo.attributes) this.geo.attributes[k].needsUpdate = true;
  }
}

/** '#rrggbb' as the display values these shaders write. */
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
