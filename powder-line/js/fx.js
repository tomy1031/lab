// js/fx.js — things that move with the ride: powder and confetti, falling snow that streaks as you speed up,
// the track your board leaves, and the avalanche.
import * as THREE from 'three';
import { rng, clamp } from './course.js';

const _vp = new THREE.Vector4();
// points sized in metres whatever the resolution (also in a headset and in the low-resolution look)
function metric(points) {
  points.onBeforeRender = (r) => { points.material.uniforms.vh.value = r.getCurrentViewport(_vp).w; };
  points.frustumCulled = false;
  return points;
}

// ---- powder: soft puffs that swell and fade (solid = 0) and hard bits that just fly (solid = 1) ----
export class Powder {
  constructor(root, n = 1500) {
    this.n = n;
    this.next = 0;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 3);
    this.a = new Float32Array(n * 3); // size now, alpha, solid
    this.life = new Float32Array(n); this.full = new Float32Array(n); this.size = new Float32Array(n); this.grav = new Float32Array(n);
    for (let i = 0; i < n; i++) this.p[i * 3 + 1] = -1e5;
    const g = (this.g = new THREE.BufferGeometry());
    for (const [k, arr] of [['position', this.p], ['color', this.c], ['look', this.a]]) g.setAttribute(k, new THREE.BufferAttribute(arr, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = metric(new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { vh: { value: 600 } },
      vertexShader: `attribute vec3 color; attribute vec3 look; varying vec3 vC; varying vec2 vL; uniform float vh;
        void main(){ vC = color; vL = look.yz; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = min(look.x * vh * 0.5 * projectionMatrix[1][1] / max(0.2, -mv.z), vh * 0.6);
          float nr = smoothstep(1.4, 3.6, -mv.z); if (vL.y > 0.5) gl_PointSize *= nr; else vL.x *= nr; }`,
      fragmentShader: `varying vec3 vC; varying vec2 vL;
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = vL.y > 0.5 ? step(d, 0.9) : (1.0 - smoothstep(0.15, 1.0, d)); if (a * vL.x < 0.01) discard;
          vec3 c = vC * (vL.y > 0.5 ? 1.0 : 1.0 - 0.16 * smoothstep(0.35, 0.95, gl_PointCoord.y));
          gl_FragColor = vec4(c, a * vL.x);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })));
    this.mesh.renderOrder = 6;
    root.add(this.mesh);
    this.tint = new THREE.Color('#ffffff');
    this._c = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, life, color = '#ffffff', size = 0.3, solid = 0, grav = 1) {
    const i = this.next, j = i * 3;
    this.next = (i + 1) % this.n;
    this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z;
    this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
    this.life[i] = this.full[i] = life; this.size[i] = size; this.grav[i] = grav;
    const c = this._c.set(color);
    if (!solid) c.multiply(this.tint);
    this.c[j] = c.r; this.c[j + 1] = c.g; this.c[j + 2] = c.b;
    this.a[j] = size; this.a[j + 1] = 0; this.a[j + 2] = solid;
  }
  update(dt) {
    const { p, v, a } = this;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      const j = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { p[j + 1] = -1e5; continue; }
      const k = 1 - this.life[i] / this.full[i], solid = a[j + 2] > 0.5;
      v[j + 1] -= (solid ? 9 : 5) * this.grav[i] * dt;
      if (!solid) { const f = 1 - Math.min(0.9, dt * 1.6); v[j] *= f; v[j + 2] *= f; }
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      a[j] = this.size[i] * (solid ? 1 : 0.7 + k * 1.7);
      a[j + 1] = solid ? Math.min(1, this.life[i] * 5) : 0.8 * (1 - k) * Math.min(1, k * 12 + 0.3);
    }
    for (const k of ['position', 'color', 'look']) this.g.attributes[k].needsUpdate = true;
  }
}

// ---- falling snow: flakes in a box that wraps around the camera, drawn out into streaks at speed ----
export class Snowfall {
  constructor(root, amount) {
    const n = Math.round(420 + 1500 * amount), r = rng(17), box = 'vec3(44.0, 24.0, 44.0)';
    this.u = { t: { value: 0 }, cam: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, vh: { value: 600 } };
    const place = `attribute vec4 seed; uniform float t; uniform vec3 cam, vel;
      vec3 flake(){ vec3 q = seed.xyz * ${box} + vec3(sin(t * 0.8 + seed.w * 6.3) * 0.5, -t * 1.2, cos(t * 0.6 + seed.w * 9.1) * 0.4); return mod(q - cam, ${box}) - ${box} * 0.5 + cam; }`;
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = r();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const pts = metric(new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `${place} uniform float vh; varying float vA;
        void main(){ vec4 mv = viewMatrix * vec4(flake(), 1.0); gl_Position = projectionMatrix * mv; float d = -mv.z;
          gl_PointSize = clamp((0.05 + 0.05 * seed.w) * vh * 0.5 * projectionMatrix[1][1] / max(0.3, d), 1.2, 14.0); vA = smoothstep(0.8, 3.5, d) * (1.0 - smoothstep(16.0, 22.0, d)); }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(1.0, 1.0, 1.0, vA * 0.85 * (1.0 - smoothstep(0.4, 1.0, d))); }',
    })));
    // the same flakes as lines along your speed
    const m = 520, ls = new Float32Array(m * 8), end = new Float32Array(m * 2);
    for (let i = 0; i < m; i++) { for (let k = 0; k < 4; k++) ls[i * 8 + k] = ls[i * 8 + 4 + k] = r(); end[i * 2 + 1] = 1; }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 6), 3));
    lg.setAttribute('seed', new THREE.BufferAttribute(ls, 4));
    lg.setAttribute('end', new THREE.BufferAttribute(end, 1));
    const lines = new THREE.LineSegments(lg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `${place} attribute float end; varying float vA;
        void main(){ float sp = length(vel); vec3 p = flake() + vel * end * (0.02 + 0.045 * smoothstep(14.0, 32.0, sp)); vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          vA = smoothstep(11.0, 30.0, sp) * smoothstep(1.2, 5.0, -mv.z) * (1.0 - smoothstep(12.0, 20.0, -mv.z)) * (1.0 - end * 0.9); }`,
      fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(1.0, 1.0, 1.0, vA * 0.75); }',
    }));
    lines.frustumCulled = false;
    pts.renderOrder = lines.renderOrder = 7;
    root.add(pts, lines);
  }
  update(t, cam, vel) { this.u.t.value = t; this.u.cam.value.copy(cam); if (vel) this.u.vel.value.set(vel.x, vel.y, vel.z); }
}

// ---- the track of a board in the snow ----
export class Trail {
  constructor(root, theme, n = 420) {
    this.n = n;
    this.pos = new Float32Array(n * 6);
    this.col = new Float32Array(n * 8);
    const c = new THREE.Color(theme.shadow || '#7f9fdc').multiplyScalar(0.92);
    for (let i = 0; i < n * 2; i++) this.col.set([c.r, c.g, c.b, 0], i * 4);
    const idx = [];
    for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.frustumCulled = false;
    m.renderOrder = 1;
    root.add(m);
    this.reset();
  }
  reset() { this.i = 0; this.last = null; this.gap = true; for (let k = 3; k < this.col.length; k += 4) this.col[k] = 0; this.g.attributes.color.needsUpdate = true; }
  put(i, x, y, z, rx, rz, w, a, course) {
    const j = i * 6;
    for (const [o, sg] of [[0, -1], [3, 1]]) {
      const px = x + rx * w * sg, pz = z + rz * w * sg;
      this.pos[j + o] = px; this.pos[j + o + 1] = course.height(px, pz) + 0.045; this.pos[j + o + 2] = pz;
    }
    this.col[i * 8 + 3] = this.col[i * 8 + 7] = a;
  }
  update(rider, course) {
    if (rider.air || rider.crash > 0 || rider.speed < 1) { this.gap = true; return; }
    const p = rider.pos;
    if (this.last && (p.x - this.last.x) ** 2 + (p.z - this.last.z) ** 2 < 0.16 && !this.gap) return;
    const h = rider.heading, slip = Math.abs(Math.sin(rider.boardYaw - h));
    const w = 0.1 + slip * 0.55 + Math.abs(rider.edge) * 0.05, rx = Math.cos(h), rz = -Math.sin(h);
    const a = this.gap ? 0 : 0.36 + slip * 0.4;
    if (this.gap && this.last) { this.put(this.i, this.last.x, 0, this.last.z, rx, rz, 0.1, 0, course); this.i = (this.i + 1) % this.n; }
    this.put(this.i, p.x, p.y, p.z, rx, rz, w, a, course);
    const nx = (this.i + 1) % this.n; // the next (oldest) sample collapses onto this one until it is written
    this.pos.copyWithin(nx * 6, this.i * 6, this.i * 6 + 6);
    this.col[nx * 8 + 3] = this.col[nx * 8 + 7] = 0;
    this.i = nx;
    this.last = { x: p.x, z: p.z };
    this.gap = false;
    this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true;
  }
}

// ---- the avalanche: a churning front of snow boulders with a cloud standing over it ----
export class Avalanche {
  constructor(root, course, theme) {
    this.course = course;
    this.n = 120; this.m = 34;
    const r = rng(91);
    const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(p.getX(i) * 7 + p.getY(i) * 9) * Math.cos(p.getZ(i) * 8); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ color: theme.snow, flatShading: true, emissive: theme.snow, emissiveIntensity: 0.22 });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.n + this.m);
    this.mesh.frustumCulled = false;
    this.seed = Array.from({ length: this.n + this.m }, () => [r() * 2 - 1, r(), r(), r(), r()]);
    root.add(this.mesh);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.reset();
  }
  reset() { this.mesh.visible = false; this.power = 0; }
  // a: { s: where the front is, gap: metres behind you }
  update(dt, t, a, rider, powder, active) {
    const C = this.course;
    this.mesh.visible = !!a && a.gap < 170;
    if (!this.mesh.visible) return;
    this.power += ((active ? 1 : 0.55) - this.power) * Math.min(1, dt * 1.5);
    const K = this.power;
    for (let i = 0; i < this.n + this.m; i++) {
      const [u, a1, a2, a3, a4] = this.seed[i], big = i >= this.n;
      let s, up, k;
      if (big) { s = a.s - 13 - a1 * 20; up = 4.5 + a2 * 7 + Math.sin(t * (0.7 + a3) + a4 * 6) * 1.6; k = (6 + a3 * 6) * (0.9 + 0.1 * Math.sin(t * 1.3 + a4 * 9)); }
      else { const ph = (t * (0.7 + a1 * 0.9) + a2) % 1; s = a.s - 12 + ph * 13 + a4 * 3; up = Math.sin(ph * Math.PI) * (2.4 + a3 * 5); k = (1 + a4 * 2.6) * (0.45 + 0.75 * Math.sin(ph * Math.PI)); }
      const x = C.cx(s) + u * (C.hw(s) + 13);
      this.p.set(x, C.heightS(x, s) + up * K, -s);
      this.e.set(t * -(2 + a3 * 3) * (big ? 0.15 : 1), a4 * 6, a2 * 6); this.q.setFromEuler(this.e);
      this.s.setScalar(k * (0.4 + 0.6 * K));
      this.mesh.setMatrixAt(i, this.m4.compose(this.p, this.q, this.s));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (!active || a.gap > 90) return;
    // spray thrown ahead of the front, and when it is close, the wind of it blowing past you
    const v = a.v + 5;
    for (let i = 0; i < dt * 240; i++) { const x = C.cx(a.s) + (Math.random() * 2 - 1) * (C.hw(a.s) + 6); powder.emit(x, C.heightS(x, a.s) + Math.random() * 3, -a.s, (Math.random() - 0.5) * 5, 2 + Math.random() * 6, -v - Math.random() * 9, 0.8 + Math.random() * 0.8, '#ffffff', 1.2 + Math.random() * 2.2); }
    const near = clamp(1 - (a.gap - 4) / 24, 0, 1);
    if (near > 0) for (let i = 0; i < dt * 70 * near; i++) {
      const sd = Math.random() < 0.5 ? -1 : 1, x = rider.pos.x + sd * (2 + Math.random() * 9);
      powder.emit(x, rider.pos.y + 0.3 + Math.random() * 2.5, rider.pos.z + 5 + Math.random() * 3, sd * 1.5, 1 + Math.random() * 2, -(rider.speed + 7 + Math.random() * 7), 0.9 + Math.random() * 0.5, '#ffffff', 0.5 + Math.random() * 1.5 * near);
    }
  }
}
