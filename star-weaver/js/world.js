// world.js — the night-sky arena: gradient sky, twinkling stars, a planet, aurora curtains, distant
// mountains, the ground (clouds, water, glass or ice, by stage) with beat ripples, and the round platform the
// player stands on. What is special about each stage's place lives in places.js.
// Everything is cheap to draw (a couple of dozen draw calls) so it holds 72–90 fps on Quest 2.
import * as THREE from 'three';
import { glowTexture } from './text.js';
import { Places } from './places.js';
import { clamp, lerp, makeRng, TAU } from './util.js';

const PALETTES = {
  dawn: { top: '#1b2456', mid: '#5b3f8e', hor: '#ff9a7a', acc: '#ffd38a', aur1: '#ff9ad5', aur2: '#ffd38a' },
  lake: { top: '#050a22', mid: '#16286a', hor: '#3a76d0', acc: '#66e0ff', aur1: '#55f0ff', aur2: '#6a7bff' },
  river: { top: '#08031e', mid: '#2a1160', hor: '#b0468c', acc: '#ff7ad9', aur1: '#ff6ad5', aur2: '#8a6bff' },
  meteor: { top: '#03030f', mid: '#171642', hor: '#5b4a9e', acc: '#ffd08a', aur1: '#ff9a7a', aur2: '#6f63ff' },
  aurora: { top: '#01030c', mid: '#06262e', hor: '#179a80', acc: '#a8ffd8', aur1: '#4dffa0', aur2: '#c45cff' },
  cool: { top: '#050818', mid: '#1a1f4a', hor: '#4b5fa8', acc: '#c3b5ff', aur1: '#9f8cff', aur2: '#6ad0ff' },
};
// the ground of each stage: how much of it is cloud, mirror, waves on the mirror, frost, grid
const GROUND = {
  dawn: [1, 0, 0, 0, 0], lake: [0, 1, 1, 0, 0], river: [0, 0.5, 0, 0, 1], meteor: [0, 0.2, 0, 0.8, 0.12], aurora: [0, 0.95, 0.06, 1, 0], cool: [0, 1, 0.3, 0, 0],
};
const toCol = (h) => new THREE.Color(h);

const COLORSPACE = '\n#include <colorspace_fragment>\n';
const WHITE = new THREE.Color(1, 1, 1);

// the sky's gradient, shared with everything that mirrors it (d: unit direction, y up)
const SKY = `vec3 skyCol(float h){ vec3 c = mix(hor, mid, smoothstep(-0.02, 0.28, h)); return mix(c, top, smoothstep(0.22, 0.95, h)); }`;

export class World {
  constructor(parent) {
    this.group = new THREE.Group();
    parent.add(this.group);
    this.t = 0;
    this.pulse = 0;
    this.fever = 0;
    this.feverTarget = 0;
    this.pal = {};
    this.palFrom = {};
    this.palTo = {};
    this.palMix = 1;
    for (const k of ['top', 'mid', 'hor', 'acc', 'aur1', 'aur2']) {
      this.pal[k] = toCol(PALETTES.lake[k]);
      this.palFrom[k] = this.pal[k].clone();
      this.palTo[k] = this.pal[k].clone();
    }
    this.gnd = GROUND.lake.slice(); this.gndFrom = GROUND.lake.slice(); this.gndTo = GROUND.lake;
    this.energy = 0; this.shock = 9;
    this.glow = glowTexture(128);
    this._sky();
    this._stars();
    this._planet();
    this._mountains();
    this._aurora();
    this._floor();
    this._platform();
    this._dust();
    this._meteors();
    this.places = new Places(this.group, this.pal, this.glow);
    this.places.onRing = (x, z) => { this.floorU.splash.value.set(x, -z, 0); };
  }

  setPalette(name, seconds = 3) {
    const p = PALETTES[name] || PALETTES.lake;
    for (const k in this.pal) { this.palFrom[k].copy(this.pal[k]); this.palTo[k].set(p[k]); }
    this.palMix = seconds > 0 ? 0 : 1;
    this.palDur = Math.max(0.01, seconds);
    if (seconds <= 0) for (const k in this.pal) this.pal[k].copy(this.palTo[k]);
    this.gndTo = GROUND[name] || GROUND.lake;
    for (let i = 0; i < 5; i++) this.gndFrom[i] = seconds > 0 ? this.gnd[i] : this.gndTo[i];
    this.places.go(PALETTES[name] ? name : 'lake', seconds);
  }
  // the song moved on to a new section: a chorus opens with a ring of light running out over the ground
  section(type) {
    if (type === 'C') this.shock = 0;
    this.places.section(type);
  }

  // ---------- sky ----------
  _sky() {
    const u = this.skyU = { top: { value: this.pal.top }, mid: { value: this.pal.mid }, hor: { value: this.pal.hor }, acc: { value: this.pal.acc }, time: { value: 0 }, pulse: { value: 0 }, milk: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 top, mid, hor, acc; uniform float time, pulse, milk; varying vec3 vDir;
        ${SKY}
        float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float noise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){
          float h = vDir.y;
          vec3 c = skyCol(h);
          float n = noise(vDir * 3.0 + vec3(time * 0.01, 0.0, 0.0)) * 0.6 + noise(vDir * 7.0 - vec3(0.0, time * 0.013, 0.0)) * 0.4;
          float band = exp(-pow((vDir.y - 0.35 + 0.25 * vDir.x) * 2.6, 2.0));
          c += acc * pow(n, 3.0) * band * 0.28;
          c += hor * 0.06 * pulse * smoothstep(0.4, 0.0, abs(h));
          if (milk > 0.0) { // the Milky Way, leaning over the front
            float q = dot(vDir, normalize(vec3(0.75, -0.62, -0.23))); float m = exp(-q * q * 34.0), f = noise(vDir * 16.0) * 0.6 + noise(vDir * 33.0) * 0.4, lane = exp(-pow((q + 0.02 + 0.05 * (n - 0.5)) * 15.0, 2.0)) * smoothstep(0.3, 0.6, f);
            c += (mix(acc, vec3(1.0, 0.9, 0.85), 0.35) * (0.05 + 0.30 * n * f) * m * (1.0 - 0.8 * lane)) * milk * smoothstep(-0.02, 0.25, h);
          }
          c = mix(c, hor * 0.22, smoothstep(0.0, -0.25, h));
          gl_FragColor = vec4(c, 1.0);
          ${COLORSPACE}
        }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 24), m);
    s.renderOrder = -10;
    this.group.add(s);
  }

  _stars() {
    const N = 2600, rng = makeRng(7);
    const pos = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N), col = new Float32Array(N * 3);
    const tint = [new THREE.Color('#ffffff'), new THREE.Color('#bfe3ff'), new THREE.Color('#ffe2c4'), new THREE.Color('#d9c8ff')];
    for (let i = 0; i < N; i++) {
      const y = rng.range(0.02, 1), th = rng.range(0, TAU), r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(th) * r * 80, y * 80, Math.sin(th) * r * 80], i * 3);
      size[i] = Math.pow(rng(), 6) * 7 + 1.5;
      phase[i] = rng() * 10;
      const c = rng.pick(tint);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    this.starU = { time: { value: 0 }, pulse: { value: 0 }, px: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.starU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSize; attribute float aPhase; attribute vec3 aColor; uniform float time, pulse, px; varying vec3 vC; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float tw = 0.55 + 0.45 * sin(time * (0.7 + aPhase * 0.25) + aPhase * 6.2831);
          vA = tw * (0.75 + 0.35 * pulse) * smoothstep(0.0, 6.0, position.y);
          gl_PointSize = aSize * px * (1.0 + 0.25 * pulse); vC = aColor; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float d = dot(p, p); float a = exp(-d * 5.0) * vA; gl_FragColor = vec4(vC * a, a); ${COLORSPACE} }`,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = -9;
    this.group.add(pts);
  }

  _planet() {
    this.planetU = { acc: { value: this.pal.acc }, hor: { value: this.pal.hor } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.planetU,
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 acc, hor; varying vec3 vN; varying vec3 vV;
        void main(){ float l = clamp(dot(vN, normalize(vec3(0.6, 0.5, 0.6))), 0.0, 1.0); float rim = pow(1.0 - max(dot(vN, vV), 0.0), 3.0);
          vec3 c = mix(hor * 0.12, acc * 0.9, l * 0.8) + acc * rim * 0.9; gl_FragColor = vec4(c, 1.0); ${COLORSPACE} }`,
    });
    const p = new THREE.Mesh(new THREE.SphereGeometry(5, 40, 20), m);
    p.position.set(-38, 24, -66);
    this.group.add(p);
    const ring = new THREE.Mesh(new THREE.RingGeometry(6.8, 10, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    ring.position.copy(p.position);
    ring.rotation.set(1.25, 0.25, 0.35);
    this.planetRing = ring;
    this.group.add(ring);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: this.pal.acc, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.copy(p.position);
    halo.scale.setScalar(26);
    this.planetHalo = halo;
    this.group.add(halo);
  }

  _mountains() {
    const seg = 220, R = 62, rng = makeRng(11);
    const pos = [], hgt = [];
    const h = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg;
      h.push(3 + 5 * Math.pow(Math.abs(Math.sin(a * 7.3 + 1.1)), 2) + 3.5 * Math.pow(Math.abs(Math.sin(a * 17.1 + 0.3)), 3) + rng() * 1.2);
    }
    h[seg] = h[0];
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * TAU;
      const x = Math.cos(th) * R, z = Math.sin(th) * R;
      pos.push(x, -0.5, z, x, h[i], z);
      hgt.push(0, 1);
    }
    const idx = [];
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aH', new THREE.Float32BufferAttribute(hgt, 1));
    g.setIndex(idx);
    this.mtnU = { mist: { value: 0 }, mid: { value: this.pal.mid }, hor: { value: this.pal.hor }, acc: { value: this.pal.acc } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.mtnU, side: THREE.DoubleSide,
      vertexShader: `attribute float aH; varying float vH; void main(){ vH = aH; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 mid, hor, acc; uniform float mist; varying float vH; void main(){ vec3 c = mix(mid * 0.08, mix(mid * 0.25, hor * 0.5, 0.4), pow(vH, 2.0)); c += acc * pow(vH, 18.0) * 0.5; c = mix(c, mix(mid, hor, 0.62), mist * smoothstep(0.85, 0.0, vH)); gl_FragColor = vec4(c, 1.0); ${COLORSPACE} }`,
    });
    this.group.add(new THREE.Mesh(g, m));
  }

  _aurora() {
    this.aurU = { time: { value: 0 }, c1: { value: this.pal.aur1 }, c2: { value: this.pal.aur2 }, amp: { value: 0.6 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.aurU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; uniform float time; void main(){ vUv = uv; vec3 p = position; p.y += sin(uv.x * 9.0 + time * 0.25) * 1.2; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float time, amp; uniform vec3 c1, c2; varying vec2 vUv;
        void main(){ float x = vUv.x;
          float rays = 0.55 + 0.45 * sin(x * 70.0 + sin(x * 9.0 + time * 0.4) * 4.0);
          float n = (0.5 + 0.5 * sin(x * 13.0 + time * 0.3)) * (0.5 + 0.5 * sin(x * 29.0 - time * 0.45 + sin(x * 4.0) * 2.0));
          float v = smoothstep(0.0, 0.18, vUv.y) * pow(1.0 - vUv.y, 1.6);
          float edge = smoothstep(0.0, 0.08, x) * smoothstep(1.0, 0.92, x);
          vec3 c = mix(c1, c2, smoothstep(0.1, 0.9, vUv.y));
          gl_FragColor = vec4(c * n * rays * v * edge * amp, 1.0); ${COLORSPACE} }`,
    });
    this.auroras = [];
    const make = (r, a0, a1, y0, hgt) => {
      const segs = 80, pos = [], uv = [], idx = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs, a = lerp(a0, a1, u);
        const rr = r + Math.sin(u * 7) * 3;
        const x = Math.sin(a) * rr, z = -Math.cos(a) * rr;
        pos.push(x, y0, z, x, y0 + hgt, z);
        uv.push(u, 0, u, 1);
      }
      for (let i = 0; i < segs; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      const mesh = new THREE.Mesh(g, m);
      mesh.renderOrder = -5;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.auroras.push(mesh);
    };
    make(44, -1.2, 0.9, 9, 16);
    make(52, -0.4, 1.5, 13, 18);
  }

  _floor() {
    this.floorU = {
      top: { value: this.pal.top }, mid: { value: this.pal.mid }, hor: { value: this.pal.hor }, acc: { value: this.pal.acc }, aur1: { value: this.pal.aur1 }, aur2: { value: this.pal.aur2 },
      time: { value: 0 }, beat: { value: 0 }, pulse: { value: 0 }, amp: { value: 0.5 }, shock: { value: 9 }, sun: { value: 0 }, ring: { value: 0 },
      cloud: { value: 0 }, mirror: { value: 1 }, wave: { value: 1 }, ice: { value: 0 }, grid: { value: 0 }, splash: { value: new THREE.Vector3(0, 0, 9) },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.floorU, transparent: false,
      // vP: metres on the ground (x right, y ahead); vD: the ray from the eye in the same frame (z up), per eye, so mirrored
      // lights sit as deep below the surface as the real ones stand above it
      vertexShader: `varying vec2 vP; varying vec3 vD;
        void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vD = transpose(mat3(modelMatrix)) * (w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 top, mid, hor, acc, aur1, aur2, splash; uniform float time, beat, pulse, amp, shock, sun, ring, cloud, mirror, wave, ice, grid; varying vec2 vP; varying vec3 vD;
        ${SKY}
        float hash(vec2 p){ p = fract(p * vec2(0.3183, 0.3679) + 0.1); p *= 17.0; return fract(p.x * p.y * (p.x + p.y)); }
        float noise(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float gridLine(float v, float w){ float d = abs(fract(v - 0.5) - 0.5); float fw = fwidth(v) * 1.2; return 1.0 - smoothstep(w, w + fw, d); }
        float curtain(float x, float v, float t){
          float rays = 0.55 + 0.45 * sin(x * 70.0 + sin(x * 9.0 + t * 0.4) * 4.0), n = (0.5 + 0.5 * sin(x * 13.0 + t * 0.3)) * (0.5 + 0.5 * sin(x * 29.0 - t * 0.45 + sin(x * 4.0) * 2.0));
          return rays * n * smoothstep(0.0, 0.18, v) * pow(clamp(1.0 - v, 0.0, 1.0), 1.6) * smoothstep(0.0, 0.08, x) * smoothstep(1.0, 0.92, x); }
        void main(){
          float r = length(vP);
          if (r > 60.0) discard;
          float len = length(vD); vec3 d = vD / len;
          vec3 c = mix(mid * 0.06, hor * 0.05, smoothstep(6.0, 40.0, r));
          float clear = smoothstep(1.2, 2.5, r);
          float rip = exp(-pow((r - beat * 14.0) * 3.0, 2.0)) * (1.0 - beat) * clear * 0.6;
          float run = exp(-pow((r - shock * 24.0) * 0.55, 2.0)) * smoothstep(2.2, 0.0, shock) * clear;
          vec2 out1 = vP / max(r, 0.01);
          if (mirror > 0.01) {
            float far = 1.0 / (1.0 + r * 0.05);
            vec2 n = wave * far * (0.020 * vec2(cos(vP.x * 1.1 + vP.y * 0.6 + time * 0.9), cos(vP.y * 1.3 - vP.x * 0.5 + time * 0.75)) + 0.013 * vec2(cos(vP.x * 2.9 - vP.y * 2.1 - time * 1.4), cos(vP.y * 3.7 + vP.x * 1.7 + time * 1.2)));
            n += out1 * (rip * 0.05 * sin((r - beat * 14.0) * 7.0) + run * 0.05) * min(1.0, wave + 0.25);
            if (splash.z < 5.0) { vec2 q = vP - splash.xy; float l = length(q), w = l - splash.z * 4.2; n += q / max(l, 0.1) * sin(w * 3.0) * exp(-w * w * 0.35) * 0.09 * exp(-splash.z * 0.7); }
            float frost = 0.0;
            if (ice > 0.01) { float k = noise(vP * 0.5) * 0.6 + noise(vP * vec2(2.3, 1.1) + 7.0) * 0.4; frost = smoothstep(0.42, 0.75, k) * ice; n += (k - 0.5) * 0.03 * ice * far; }
            vec3 u = reflect(d, normalize(vec3(n, 1.0)));
            float h = max(u.z, 0.0), az = atan(u.x, u.y), rise = h / max(length(u.xy), 0.05);
            vec3 sky = skyCol(h);
            sky += mix(aur1, aur2, smoothstep(0.1, 0.9, (rise * 44.0 - 9.0) / 16.0)) * curtain((az + 1.2) / 2.1, (rise * 44.0 - 9.0) / 16.0, time) * amp;
            sky += mix(aur1, aur2, smoothstep(0.1, 0.9, (rise * 52.0 - 13.0) / 18.0)) * curtain((az + 0.4) / 1.9, (rise * 52.0 - 13.0) / 18.0, time) * amp;
            if (ring > 0.01) { float y = (rise * 47.0 - 3.5) / 42.0; float f = 0.55 + 0.45 * sin(az * 5.0 + time * 0.16 + 1.2); sky += mix(aur1, aur2, smoothstep(0.15, 0.6, y)) * f * (0.65 + 0.35 * sin(az * 64.0 + sin(az * 9.0 + time * 0.5) * 3.5)) * smoothstep(0.0, 0.07, y) * exp(-y * 3.4) * amp * ring * 1.3; }
            float disc = dot(u, normalize(vec3(-38.0, 66.0, 24.0)));
            float lit = 0.5 + 5.0 * dot(u.xz, vec2(1.0, -0.75)) + 0.65;   // the planet's day side, upside down
            sky += acc * (smoothstep(0.9966, 0.9986, disc) * 0.8 * (0.12 + 0.55 * clamp(lit * 0.5 + 0.35, 0.0, 1.0)) + exp((disc - 1.0) * 160.0) * 0.16);
            // ridge line of the mountains, dark in the mirror
            sky = mix(mid * 0.12 + hor * 0.05, sky, smoothstep(0.05, 0.13, rise + 0.02 * sin(az * 23.0)));
            float F = (0.05 + 0.95 * pow(1.0 - clamp(-d.z, 0.0, 1.0), 3.5)) * (1.0 - 0.35 * frost);
            vec3 water = mix(mid * 0.045 + acc * 0.008, sky * 0.92, F);
            float glint = pow(noise(vP * vec2(2.2, 5.0) + vec2(time * 0.35, -time * 0.5)), 9.0) * wave * smoothstep(3.0, 9.0, r) * exp(-r * 0.045);
            water += acc * (glint * 0.9 + run * 0.1) + mix(hor, vec3(0.8, 1.0, 1.0), 0.3) * frost * exp(-r * 0.06) * (0.05 + 0.06 * pulse + 0.25 * run);
            c = mix(c, water, mirror);
          }
          if (cloud > 0.01) {
            vec2 p = vP * 0.24 + vec2(time * 0.010, time * 0.016), s = vec2(0.10, 0.20);   // s: a step toward the sun
            p += 0.7 * vec2(noise(p * 0.7 + 11.0), noise(p * 0.7 - 5.0));
            float a = noise(p) * 0.56 + noise(p * 2.1 + 3.0) * 0.28 + noise(p * 4.6 - 2.0) * 0.16, b = noise(p + s) * 0.56 + noise((p + s) * 2.1 + 3.0) * 0.28 + noise((p + s) * 4.6 - 2.0) * 0.16;
            float lit = clamp(0.38 + (a - b) * 3.4, 0.0, 1.0), top1 = smoothstep(0.3, 0.72, a);
            float toSun = max(dot(vP / max(r, 0.01), vec2(0.644, 0.765)), 0.0);
            vec3 shade = mix(mid * 0.32, mid * 0.8 + hor * 0.12, top1), warm = mix(hor, vec3(1.0, 0.80, 0.74), 0.45);
            vec3 k = mix(shade, warm, lit * (0.16 + 0.62 * top1) * (0.35 + 0.65 * sun) * (0.55 + 0.45 * toSun));
            k += acc * pow(toSun, 10.0) * lit * top1 * 0.35 * smoothstep(3.0, 30.0, r) * sun;
            k = mix(k, mix(mid, hor, 0.62), smoothstep(20.0, 58.0, r) * 0.9);
            k *= mix(0.4, 1.0, smoothstep(0.8, 7.0, r));       // darker around the feet, so the stage stays readable
            c = mix(c, k, cloud);
          }
          float g = max(gridLine(vP.x * 0.5, 0.006), gridLine(vP.y * 0.5, 0.006)) * exp(-r * 0.09) * smoothstep(0.8, 3.0, r);
          c += acc * (g * 0.1 * grid + rip * (0.12 + 0.18 * pulse) + run * 0.28) + hor * smoothstep(25.0, 60.0, r) * 0.035;
          gl_FragColor = vec4(c, 1.0); ${COLORSPACE} }`,
    });
    // a grid of small triangles (not one big fan): a fan's centre vertex sits right under the
    // player's eyes, and near-plane clipping of such long triangles can corrupt depth on some GPUs
    const f = new THREE.Mesh(new THREE.PlaneGeometry(120, 120, 60, 60), m);
    f.rotation.x = -Math.PI / 2;
    f.position.y = -0.002;
    this.group.add(f);
  }

  _platform() {
    // the disc you stand on, with three lane markers for side steps
    this.platU = { acc: { value: this.pal.acc }, pulse: { value: 0 }, time: { value: 0 }, width: { value: 0.45 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.platU, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 acc; uniform float pulse, time, width; varying vec2 vP;
        void main(){ float r = length(vP / vec2(1.0 + width, 1.0));
          float edge = exp(-pow((r - 0.98) * 26.0, 2.0));
          float rings = (0.5 + 0.5 * sin(r * 60.0 - time * 1.5)) * smoothstep(0.98, 0.3, r) * 0.08;
          float inner = smoothstep(1.0, 0.0, r) * 0.12;
          float a = edge * (0.6 + 0.4 * pulse) + rings + inner;
          gl_FragColor = vec4(acc * a, a * 0.9); ${COLORSPACE} }`,
    });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4, 18, 12), m);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.004;
    this.platform = disc;
    this.group.add(disc);

    this.laneMarks = [];
    for (let i = -1; i <= 1; i++) {
      const mk = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.17, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false }));
      mk.rotation.x = -Math.PI / 2;
      mk.position.set(i * 0.45, 0.008, 0);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.11, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(i * 0.45, 0.009, 0);
      this.group.add(mk, dot);
      this.laneMarks.push({ ring: mk, dot, lane: i });
    }
    this.laneTarget = 0;
    this.laneFlash = 0;
  }

  setLaneWidth(w, enabled) {
    this.laneW = w;
    this.platU.width.value = enabled ? w * 1.1 : 0;
    for (const m of this.laneMarks) {
      m.ring.position.x = m.dot.position.x = m.lane * w;
      m.ring.visible = m.dot.visible = enabled;
    }
  }
  // highlight where the player should stand next
  showLane(lane) { this.laneTarget = lane; this.laneFlash = 1; }

  _dust() {
    const N = 260, rng = makeRng(3);
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) pos.set([rng.range(-5, 5), rng.range(0.2, 4), rng.range(-16, 1)], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustU = { col: { value: this.pal.acc }, px: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float px; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = -mv.z; vA = smoothstep(16.0, 8.0, d) * smoothstep(0.4, 2.0, d); gl_PointSize = clamp(0.03 * px / max(d, 0.1), 1.0, 12.0); }`,
      fragmentShader: `uniform vec3 col; varying float vA; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float a = exp(-dot(p,p) * 4.0) * vA * 0.7; gl_FragColor = vec4(col * a, a); ${COLORSPACE} }`,
    });
    this.dust = new THREE.Points(g, m);
    this.dust.frustumCulled = false;
    this.group.add(this.dust);
    this.dustSpeed = 1;
  }

  _meteors() {
    this.meteors = [];
    const tex = (() => {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 16;
      const c = cv.getContext('2d'); const g = c.createLinearGradient(0, 0, 256, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.85, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,1)');
      c.fillStyle = g; c.fillRect(0, 4, 256, 8);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.18), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.visible = false;
      this.group.add(m);
      this.meteors.push({ mesh: m, life: 0, vel: new THREE.Vector3() });
    }
    this.meteorRate = 0;
  }
  _launchMeteor() {
    const m = this.meteors.find((x) => x.life <= 0);
    if (!m) return;
    const x = (Math.random() - 0.5) * 70, y = 18 + Math.random() * 22, z = -40 - Math.random() * 20;
    m.mesh.position.set(x, y, z);
    m.vel.set(-(8 + Math.random() * 10) * Math.sign(x || 1), -(6 + Math.random() * 6), 0);
    m.mesh.rotation.set(0, 0, Math.atan2(m.vel.y, m.vel.x));
    m.life = 1.2;
    m.mesh.visible = true;
  }

  // beat: 0..1 phase within the current beat; energy 0..1 how full the music is right now; progress 0..1 through the stage
  update(dt, { beat = 0, energy = 0.1, progress = 0, px = 1, approachSpeed = 5 } = {}) {
    this.t += dt;
    if (this.palMix < 1) {
      this.palMix = Math.min(1, this.palMix + dt / this.palDur);
      const k = this.palMix * this.palMix * (3 - 2 * this.palMix);
      for (const c in this.pal) this.pal[c].copy(this.palFrom[c]).lerp(this.palTo[c], k);
      for (let i = 0; i < 5; i++) this.gnd[i] = lerp(this.gndFrom[i], this.gndTo[i], k);
    }
    const pulse = Math.pow(1 - beat, 3);
    this.fever += (this.feverTarget - this.fever) * Math.min(1, dt * 1.5);
    this.energy += (energy - this.energy) * Math.min(1, dt * 3);
    this.shock += dt;
    const kick = pulse * (0.15 + 0.75 * this.energy), W = this.places.w, F = this.floorU;
    this.skyU.time.value = this.t; this.skyU.pulse.value = kick; this.skyU.milk.value = W.cool;
    this.starU.time.value = this.t; this.starU.pulse.value = kick; this.starU.px.value = px / 1000;
    this.aurU.time.value = this.t * (1 + this.fever * 1.5);
    this.aurU.amp.value = (0.4 + 0.4 * this.energy + this.fever * 0.9) * (1 - 0.55 * W.dawn - 0.72 * W.cool - 0.45 * W.river - 0.5 * W.aurora - 0.5 * W.meteor);
    this.mtnU.mist.value = this.gnd[0];
    F.time.value = this.t; F.beat.value = beat; F.pulse.value = kick; F.amp.value = this.aurU.amp.value * (1 + W.aurora * 0.6); F.shock.value = this.shock; F.ring.value = W.aurora; F.sun.value = 0.35 + 0.65 * progress; F.splash.value.z += dt;
    F.cloud.value = this.gnd[0]; F.mirror.value = this.gnd[1]; F.wave.value = this.gnd[2]; F.ice.value = this.gnd[3]; F.grid.value = this.gnd[4];
    this.platU.time.value = this.t; this.platU.pulse.value = kick;
    this.places.update(dt, { progress, energy: this.energy, pulse, fever: this.fever, px });
    this.planetHalo.material.color.copy(this.pal.acc);
    this.planetRing.rotation.z += dt * 0.01;
    this.dustU.px.value = px;
    // drifting dust moves toward the player with the music, never fast enough to feel like you are moving
    const sp = Math.min(3, approachSpeed * 0.35) * (1 + this.fever * 0.6);
    const a = this.dust.geometry.attributes.position, arr = a.array;
    for (let i = 2; i < arr.length; i += 3) { arr[i] += sp * dt; if (arr[i] > 1) arr[i] -= 17; }
    a.needsUpdate = true;
    // meteors
    this.meteorRate = (this.energy > 0.7 ? 0.25 : 0.05) + this.fever * 0.8;
    if (Math.random() < this.meteorRate * dt) this._launchMeteor();
    for (const m of this.meteors) {
      if (m.life <= 0) continue;
      m.life -= dt;
      m.mesh.position.addScaledVector(m.vel, dt);
      m.mesh.material.opacity = clamp(m.life, 0, 1) * 0.9;
      if (m.life <= 0) m.mesh.visible = false;
    }
    // lane markers
    this.laneFlash = Math.max(0, this.laneFlash - dt * 0.35);
    for (const m of this.laneMarks) {
      const on = m.lane === this.laneTarget;
      m.ring.material.opacity = on ? 0.55 + 0.4 * pulse : 0.16;
      m.ring.material.color.copy(on ? this.pal.acc : WHITE);
      m.dot.material.opacity = on ? 0.25 + 0.35 * this.laneFlash : 0;
      m.dot.material.color.copy(this.pal.acc);
    }
  }
}
