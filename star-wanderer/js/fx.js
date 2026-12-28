// js/fx.js — the things made by hand instead of loaded: glow sprites, the lantern and ぽう, gears, sprouts,
// the glass dome and the flower, little volcano, wind waves … and helpers to give a procedural geometry the
// same attributes as the Polyfork meshes (so it can be merged into a planet's one mesh).
import * as THREE from 'three';

export const TAU = Math.PI * 2;

// the height of one eye's picture in pixels (main.js keeps it up to date): points sized in metres look the
// same on a phone, a monitor and in a headset.   gl_PointSize = pointPx(size in m, distance)
export const VIEW = { uH: { value: 720 } };
export const POINT_PX = 'uniform float uH; float pointPx(float m, float dist) { return m * projectionMatrix[1][1] * uH * 0.5 / dist; }';

// ---------- textures ----------
let _glowTex = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c);
  _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}
export function glowMaterial(color, opacity = 1) {
  return new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(color), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
}
export function glowSprite(color, size = 1, opacity = 1) {
  const s = new THREE.Sprite(glowMaterial(color, opacity));
  s.scale.setScalar(size);
  return s;
}

// a soft thin ring: "this one, here"
let _ringTex = null;
export function ringSprite(color) {
  if (!_ringTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 14; x.beginPath(); x.arc(64, 64, 50, 0, TAU); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,1)'; x.lineWidth = 4; x.beginPath(); x.arc(64, 64, 50, 0, TAU); x.stroke();
    _ringTex = new THREE.CanvasTexture(c);
    _ringTex.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _ringTex, color: new THREE.Color(color), transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false }));
  s.renderOrder = 28;
  return s;
}

// ---------- making procedural geometry mergeable ----------
export function paint(geo, color, { glow = null, glowIdx = 0, jitter = 0, seed = 1 } = {}) {
  let g = geo.index ? geo : geo;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  if (!g.index) {
    const n = g.attributes.position.count, ix = new Uint32Array(n);
    for (let i = 0; i < n; i++) ix[i] = i;
    g.setIndex(new THREE.BufferAttribute(ix, 1));
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3), gl = new Float32Array(n * 3), gi = new Float32Array(n).fill(glowIdx);
  const c = new THREE.Color(), gc = glow ? new THREE.Color(glow) : null;
  let s = seed;
  for (let i = 0; i < n; i++) {
    if (typeof color === 'function') color(c, i, g); else c.set(color);
    if (jitter) { s = (s * 16807) % 2147483647; const j = 1 + (s / 2147483647 - 0.5) * jitter; c.multiplyScalar(j); }
    col.set([c.r, c.g, c.b], i * 3);
    if (gc) gl.set([gc.r, gc.g, gc.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('glowColor', new THREE.BufferAttribute(gl, 3));
  g.setAttribute('glowIdx', new THREE.BufferAttribute(gi, 1));
  return g;
}

// ---------- the lantern and ぽう ----------
function pouTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 74, 4, 64, 70, 60);
  g.addColorStop(0, 'rgba(255,250,220,1)');
  g.addColorStop(0.35, 'rgba(255,200,90,0.95)');
  g.addColorStop(0.7, 'rgba(255,120,40,0.35)');
  g.addColorStop(1, 'rgba(255,80,20,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(64, 6);
  x.bezierCurveTo(92, 40, 112, 70, 100, 96);
  x.bezierCurveTo(90, 122, 38, 122, 28, 96);
  x.bezierCurveTo(16, 70, 36, 40, 64, 6);
  x.fill();
  x.fillStyle = 'rgba(70,35,10,0.9)';
  x.beginPath(); x.ellipse(52, 84, 5, 7, 0, 0, TAU); x.fill();
  x.beginPath(); x.ellipse(76, 84, 5, 7, 0, 0, TAU); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Lantern {
  constructor() {
    this.group = new THREE.Group();
    const brass = new THREE.MeshLambertMaterial({ color: 0x9a6a2a, emissive: 0x2a1406 });
    const glass = new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.22, depthWrite: false });
    const cage = new THREE.Group();
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.06, 8), brass); top.position.y = 0.105;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.025, 8), brass); base.position.y = -0.09;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 12), brass); ring.position.y = 0.15;
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.18, 0.008), brass);
      bar.position.set(Math.cos(i * TAU / 4 + 0.78) * 0.062, 0, Math.sin(i * TAU / 4 + 0.78) * 0.062);
      cage.add(bar);
    }
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.17, 10, 1, true), glass);
    cage.add(top, base, ring, gl);
    this.group.add(cage);
    this.cage = cage;
    this.pou = new THREE.Sprite(new THREE.SpriteMaterial({ map: pouTexture(), transparent: true, depthWrite: false, fog: false }));
    this.pou.scale.set(0.09, 0.09, 1);
    this.group.add(this.pou);
    this.halo = glowSprite(0xffb050, 0.55, 0.55);
    this.group.add(this.halo);
    // the colours of the lights it carries (orbiting motes)
    this.motes = [];
    this.lit = false;
    this.setLit(false);
  }
  setLit(on) {
    this.lit = on;
    this.pou.visible = on;
    this.halo.visible = on;
  }
  setLights(colors) {
    for (const m of this.motes) this.group.remove(m);
    this.motes = colors.map((c) => { const s = glowSprite(c, 0.06, 1); this.group.add(s); return s; });
  }
  update(t) {
    const k = 1 + Math.sin(t * 7) * 0.05 + Math.sin(t * 13) * 0.03;
    this.pou.scale.set(0.085 * k, 0.095 * k, 1);
    this.pou.position.y = Math.sin(t * 2) * 0.006;
    this.halo.material.opacity = 0.45 + Math.sin(t * 5) * 0.06;
    this.motes.forEach((m, i) => {
      const a = t * 1.6 + (i * TAU) / this.motes.length;
      m.position.set(Math.cos(a) * 0.045, Math.sin(t * 2 + i) * 0.03, Math.sin(a) * 0.045);
    });
  }
}

// ---------- gears ----------
export function gearGeometry(radius, teeth, thick = 0.02, hole = 0.012) {
  const s = new THREE.Shape();
  const inner = radius * 0.82, n = teeth * 2;
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * TAU;
    const r = Math.floor(i / 2) % 2 === 0 ? radius : inner;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  const h = new THREE.Path();
  h.absarc(0, 0, hole, 0, TAU, true);
  s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -thick / 2);
  return g;
}

// ---------- a sprout of 星割りの芽: a curly purple stalk with a glowing bud that breathes ----------
export function sproutMesh() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0x8a45b8, emissive: 0x2a0a40 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0xb06ae0, emissive: 0x2a0a40, side: THREE.DoubleSide });
  const body = new THREE.Group();
  g.add(body);
  // a curving stalk (a tube along a little S)
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0.3, 0), new THREE.Vector3(-0.04, 0.6, 0.02), new THREE.Vector3(0.02, 0.86, 0)]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.045, 6, false), mat);
  body.add(stem);
  const leaf = new THREE.SphereGeometry(0.15, 8, 5);
  leaf.scale(1, 0.22, 0.5);
  for (const [s, y] of [[-1, 0.45], [1, 0.62]]) {
    const l = new THREE.Mesh(leaf, leafMat);
    l.position.set(s * 0.13, y, 0);
    l.rotation.z = s * -0.55;
    body.add(l);
  }
  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshBasicMaterial({ color: 0xf0b0ff }));
  bud.position.set(0.02, 0.92, 0);
  body.add(bud);
  const aura = glowSprite(0xc070ff, 1.1, 0.8);
  aura.position.set(0.02, 0.92, 0);
  body.add(aura);
  // roots that show when pulled
  const roots = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.025, 0.32, 5), mat);
    r.position.set(Math.cos(i * 1.3) * 0.04, -0.14, Math.sin(i * 1.3) * 0.04);
    r.rotation.set(Math.sin(i) * 0.6, 0, Math.cos(i) * 0.6);
    roots.add(r);
  }
  body.add(roots);
  g.userData = { body, bud, aura };
  return g;
}

// ---------- the glass dome (釣鐘形) ----------
export function glassDome() {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const y = t * 0.62;
    const r = 0.24 * Math.sqrt(Math.max(0, 1 - Math.pow(t, 3.2))) + 0.02 * (1 - t);
    pts.push(new THREE.Vector2(Math.max(0.01, r), y));
  }
  const g = new THREE.LatheGeometry(pts, 20);
  const m = new THREE.MeshLambertMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.28, emissive: 0x223344, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshLambertMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.6 }));
  knob.position.y = 0.64;
  mesh.add(knob);
  mesh.renderOrder = 5;
  return mesh;
}

// ---------- 夜あかりの花: a bud that opens (0..1) ----------
export class NightFlower {
  constructor() {
    this.group = new THREE.Group();
    const stemMat = new THREE.MeshLambertMaterial({ color: 0x4f8a3c });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.36, 6), stemMat);
    stem.position.y = 0.18;
    this.group.add(stem);
    const leaf = new THREE.SphereGeometry(0.06, 8, 4);
    leaf.scale(1, 0.2, 0.45);
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(leaf, stemMat);
      l.position.set(s * 0.05, 0.1, 0);
      l.rotation.z = s * -0.5;
      this.group.add(l);
    }
    this.head = new THREE.Group();
    this.head.position.y = 0.37;
    this.group.add(this.head);
    this.petalMat = new THREE.MeshLambertMaterial({ color: 0xf4e8ff, emissive: 0x302048, side: THREE.DoubleSide });
    const pg = new THREE.SphereGeometry(0.055, 8, 6, 0, TAU, 0, Math.PI / 2);
    pg.scale(0.55, 1.3, 0.25);
    pg.translate(0, 0.0, 0.0);
    this.petals = [];
    for (let i = 0; i < 7; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 7) * TAU;
      const p = new THREE.Mesh(pg, this.petalMat);
      p.position.z = 0.012;
      pivot.add(p);
      this.head.add(pivot);
      this.petals.push(pivot);
    }
    this.core = glowSprite(0xfff1b0, 0.12, 0);
    this.core.position.y = 0.03;
    this.head.add(this.core);
    this.setOpen(0);
  }
  setOpen(t) {
    this.open = t;
    for (const p of this.petals) p.children[0].rotation.x = 0.15 + t * 1.25;
    this.core.material.opacity = t * 0.9;
    this.petalMat.emissive.setRGB(0.19 + t * 0.35, 0.13 + t * 0.3, 0.28 + t * 0.3);
  }
}

// ---------- the volcano (飛び立ち場 on ふたば星) ----------
export function volcanoGeometry() {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push(new THREE.Vector2(0.75 - t * 0.5 + (i === 8 ? -0.1 : 0), t * 0.5 - (i === 8 ? 0.06 : 0)));
  }
  const g = new THREE.LatheGeometry(pts, 14);
  return g;
}

// ---------- a white arc (風の波) ----------
export function windWave() {
  const g = new THREE.TorusGeometry(0.9, 0.05, 4, 20, Math.PI * 0.8);
  g.rotateX(Math.PI / 2);
  g.rotateY(Math.PI / 2 - Math.PI * 0.4);
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  return new THREE.Mesh(g, m);
}

// ---------- a soft beam of light (飛び立ち場 / 蒼い光の柱) ----------
export function lightPillar(color, radius = 0.8, height = 6) {
  const g = new THREE.CylinderGeometry(radius * 0.7, radius, height, 16, 1, true);
  g.translate(0, height / 2, 0);
  const n = g.attributes.position.count, a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = 1 - g.attributes.position.getY(i) / height;
  g.setAttribute('fade', new THREE.BufferAttribute(a, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uAlpha: { value: 0.28 }, uTime: { value: 0 } },
    vertexShader: 'attribute float fade; varying float vF; varying vec2 vUv; void main(){ vF = fade; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uAlpha, uTime; varying float vF; varying vec2 vUv; void main(){ float s = 0.75 + 0.25 * sin(vUv.x * 40.0 + uTime * 2.0 + vUv.y * 6.0); gl_FragColor = vec4(uColor, vF * vF * uAlpha * s); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 6;
  return mesh;
}

// ---------- a burst of sparks (returns an updater: false when done) ----------
export function burst(parent, pos, color, { n = 14, speed = 2, life = 1.2, size = 0.12, up = 1 } = {}) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const s = glowSprite(color, size * (0.6 + Math.random() * 0.8));
    s.position.copy(pos);
    const a = Math.random() * TAU, e = Math.random() * 0.9 + 0.1;
    s.userData.v = new THREE.Vector3(Math.cos(a) * (1 - e), e * up + (1 - up) * (Math.random() - 0.5), Math.sin(a) * (1 - e)).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.7));
    parent.add(s);
    parts.push(s);
  }
  let t = 0;
  return (dt) => {
    t += dt;
    for (const s of parts) {
      s.position.addScaledVector(s.userData.v, dt);
      s.userData.v.multiplyScalar(1 - dt * 1.5);
      s.material.opacity = Math.max(0, 1 - t / life);
    }
    if (t >= life) { for (const s of parts) { parent.remove(s); s.material.dispose(); } return false; }
    return true;
  };
}

// ---------- rising motes (steam, sparks, light dust) ----------
export class Motes {
  constructor(n, color, { size = 0.12, spread = 0.5, height = 3, speed = 0.6, additive = true, opacity = 0.8 } = {}) {
    this.n = n; this.spread = spread; this.height = height; this.speed = speed;
    const pos = new Float32Array(n * 3);
    this.seed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.seed[i * 3] = Math.random(); this.seed[i * 3 + 1] = Math.random() * TAU; this.seed[i * 3 + 2] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: glowTexture(), transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true, fog: false }));
    this.points.frustumCulled = false;
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    const p = this.points.geometry.attributes.position;
    for (let i = 0; i < this.n; i++) {
      const ph = (this.seed[i * 3] + (this.t * this.speed) / this.height) % 1;
      const r = this.spread * (0.3 + ph) * this.seed[i * 3 + 2];
      p.setXYZ(i, Math.cos(this.seed[i * 3 + 1] + ph * 2) * r, ph * this.height, Math.sin(this.seed[i * 3 + 1] + ph * 2) * r);
    }
    p.needsUpdate = true;
  }
}

// ---------- a soft, puffy cloud texture ----------
let _cloudTex = null;
export function cloudTexture() {
  if (_cloudTex) return _cloudTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  let s = 3;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const px = 40 + rnd() * 176, py = 52 + rnd() * 40 - (Math.abs(px - 128) / 128) * -10, r = 18 + rnd() * 30;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
  }
  _cloudTex = new THREE.CanvasTexture(c);
  _cloudTex.colorSpace = THREE.SRGBColorSpace;
  return _cloudTex;
}

// ---------- twinkling points with world-size (fireflies, star dust on the ground, auras) ----------
// pts: [{ p: Vector3 (parent space), c: Color, s: size (m) }]
export class Sparkles {
  constructor(pts, { wobble = 0.15, speed = 1, additive = true } = {}) {
    const n = pts.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n), on = new Float32Array(n).fill(1);
    pts.forEach((q, i) => { pos.set([q.p.x, q.p.y, q.p.z], i * 3); col.set([q.c.r, q.c.g, q.c.b], i * 3); sz[i] = q.s; ph[i] = Math.random() * 100; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
    g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
    g.setAttribute('on', new THREE.BufferAttribute(on, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: glowTexture() }, uT: { value: 0 }, uWob: { value: wobble }, uSpeed: { value: speed }, uH: VIEW.uH, uAlpha: { value: 1 } },
      vertexShader: `attribute vec3 color; attribute float size, phase, on; uniform float uT, uWob, uSpeed; varying vec3 vC; varying float vA; ${POINT_PX}
        void main(){ vC = color; float t = uT * uSpeed + phase;
          vec3 p = position + vec3(sin(t * 0.7), sin(t * 0.9 + 1.3), cos(t * 0.6)) * uWob;
          vA = on * (0.55 + 0.45 * sin(t * 2.3));
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = on > 0.0 ? pointPx(size * 1.25, max(0.3, -mv.z)) : 0.0; }`,
      fragmentShader: `uniform sampler2D uTex; uniform float uAlpha; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC * 1.5, t.a * vA * uAlpha); }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.n = n;
  }
  update(dt) { this.mat.uniforms.uT.value += dt; }
  hide(i) { const a = this.points.geometry.attributes.on; a.array[i] = 0; a.needsUpdate = true; }
  pos(i, out = new THREE.Vector3()) { return out.fromBufferAttribute(this.points.geometry.attributes.position, i); }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); this.mat.dispose(); }
}

// ---------- a little flower (stem + five petals), painted: petals white, stem green ----------
export function flowerGeometry() {
  const parts = [];
  const stem = new THREE.CylinderGeometry(0.006, 0.008, 0.22, 3, 1, true); stem.translate(0, 0.11, 0); parts.push(stem);
  for (let i = 0; i < 5; i++) {
    const pt = new THREE.CircleGeometry(0.035, 3);
    pt.scale(0.7, 1.2, 1);
    pt.translate(0, 0.035, 0);
    pt.rotateX(-Math.PI / 2 + 0.35);
    pt.rotateY((i / 5) * TAU);
    pt.translate(0, 0.22, 0);
    parts.push(pt);
  }
  for (const p of parts) { p.deleteAttribute('uv'); if (p.index) { /* keep */ } }
  const merged = mergeGeoms(parts.map((p) => p.index ? p.toNonIndexed() : p));
  return merged;
}
function mergeGeoms(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

// ---------- a twinkling star with four rays ----------
let _starTex = null;
export function starSprite(color, size = 16, opacity = 1) {
  if (!_starTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 40);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    for (const [w, h] of [[128, 5], [5, 128]]) {
      const lg = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      lg.addColorStop(0, 'rgba(255,255,255,0.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = lg; x.fillRect(64 - w / 2, 64 - h / 2, w, h);
    }
    _starTex = new THREE.CanvasTexture(c);
    _starTex.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _starTex, color: new THREE.Color(color), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size);
  return s;
}
