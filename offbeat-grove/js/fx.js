// js/fx.js — hit feedback. The orb breaks into the 20 pieces of its own shell, which fly on where you punched
// (Shards), petals flutter out of it (Petals), a shock ring and sparks, a floating word (PERFECT, はやい…), and
// for a good hit a seed of light that shoots over the meadow and lands exactly one beat later (seed()).
import * as THREE from 'three';
import { canvasTexture, FONT, petalShape } from './util.js';
import { ringTex } from './targets.js';

export const WORDS = [
  ['PERFECT', '#fff3a6'], ['GREAT', '#9ff5c8'], ['GOOD', '#bfe0ff'], ['ずれ', '#ffb38a'], ['MISS', '#ff8080'],
  ['よわい', '#ffd0a0'], ['DODGE!', '#a8ffcf'], ['OUCH', '#ff8a7a'], ['はやい', '#9fd6ff'], ['おそい', '#ffc58a'],
  ['ジャスト', '#fff3a6'], ['', '#fff'],
];

function wordAtlas() {
  const { ctx, tex } = canvasTexture(1024, 512);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  WORDS.forEach(([w, c], i) => {
    const x = (i % 2) * 512 + 256, y = Math.floor(i / 2) * 85 + 42;
    ctx.font = `900 ${w.length > 4 && /[A-Z]/.test(w) ? 60 : 64}px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(8,20,16,0.85)';
    ctx.strokeText(w, x, y);
    ctx.fillStyle = c;
    ctx.fillText(w, x, y);
  });
  return tex;
}

// the shell of an orb: one curved triangle (a face of an icosahedron) used 20 times
class Shards {
  constructor(parent) {
    const N = (this.N = 140);
    const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position;
    const V = (i) => new THREE.Vector3().fromBufferAttribute(ico, i);
    const frame = (a, b, c) => {
      const z = a.clone().add(b).add(c).normalize();
      const x = a.clone().addScaledVector(z, -a.dot(z)).normalize();
      return new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z);
    };
    this.faces = [];
    for (let f = 0; f < 20; f++) {
      const m = frame(V(f * 3), V(f * 3 + 1), V(f * 3 + 2));
      this.faces.push({ n: new THREE.Vector3(0, 0, 1).applyMatrix4(m), q: new THREE.Quaternion().setFromRotationMatrix(m) });
    }
    // one piece in its own frame (z = outward), centred so that it spins around itself
    const inv = frame(V(0), V(1), V(2)).invert();
    const [A, B, C] = [0, 1, 2].map((i) => V(i).applyMatrix4(inv));
    this.mid = 0.86;
    const mids = [[A, B], [B, C], [C, A]].map(([p, q]) => p.clone().add(q).normalize());
    const inn = (p) => p.clone().multiplyScalar(0.72);
    const pos = [], glow = [];
    const tri = (p, q, r, g) => { for (const v of [p, q, r]) { pos.push(v.x, v.y, v.z - this.mid); glow.push(g); } };
    const [ab, bc, ca] = mids;
    for (const t of [[A, ab, ca], [ab, B, bc], [ca, bc, C], [ab, bc, ca]]) tri(...t, 0);
    tri(inn(A), inn(C), inn(B), 1);
    for (const [p, q] of [[A, B], [B, C], [C, A]]) { tri(p, inn(p), q, 0.6); tri(q, inn(p), inn(q), 0.6); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
    g.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float glow; varying vec3 vC, vN; varying float vG;
        void main() { vC = instanceColor; vG = glow; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC, vN; varying float vG;
        void main() {
          vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
          float dif = 0.55 + 0.6 * max(dot(n, normalize(vec3(-0.45, 0.75, 0.55))), 0.0);
          vec3 c = mix(vC * dif, vec3(1.0, 0.86, 0.5) * (0.8 + 0.5 * vG), vG * 0.8); // the broken edges still glow
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(g, mat, N);
    this.mesh.setColorAt(0, _c.set('#fff'));
    this.mesh.frustumCulled = false;
    this.p = Array.from({ length: N }, () => ({ life: 0, max: 1, size: 0, pos: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), ax: new THREE.Vector3(), w: 0 }));
    for (let i = 0; i < N; i++) this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0));
    this.next = 0;
    this.live = 0;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  // break an orb of radius r at pos: dir = the way it was punched, power = m/s, n pieces, grow = how big they get
  burst(pos, dir, color, r, power, n, grow) {
    _c.set(color);
    const skip = Math.floor(Math.random() * 20);
    for (let k = 0; k < n; k++) {
      const f = this.faces[(k * 7 + skip) % 20];
      const i = this.next;
      this.next = (this.next + 1) % this.N;
      const s = this.p[i];
      s.pos.copy(pos).addScaledVector(f.n, r * this.mid);
      s.q.copy(f.q);
      s.size = r;
      s.grow = grow * (0.8 + Math.random() * 0.45);
      const along = power * (0.45 + Math.random() * 0.75);
      s.v.set(dir[0] * along, dir[1] * along + 0.7, dir[2] * along).addScaledVector(f.n, 0.6 + Math.random() * 1.0);
      s.v.z = Math.min(s.v.z, -2 - Math.random() * 2.5); // always away from your face, and out of the way of the next one
      s.ax.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      s.w = 5 + Math.random() * 11;
      s.life = s.max = 0.5 + Math.random() * 0.4;
      this.mesh.setColorAt(i, _c);
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.live = 1;
  }

  update(dt) {
    this.live -= dt;
    this.mesh.visible = this.live > 0;
    if (!this.mesh.visible) return;
    const drag = Math.exp(-dt * 1.5);
    for (let i = 0; i < this.N; i++) {
      const s = this.p[i];
      if (s.life <= 0) { if (s.size) { s.size = 0; this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); } continue; }
      s.life -= dt;
      s.v.multiplyScalar(drag).y -= 4.6 * dt;
      s.pos.addScaledVector(s.v, dt);
      s.q.premultiply(_q.setFromAxisAngle(s.ax, s.w * dt));
      const age = s.max - s.life;
      const size = s.size * (1 + (s.grow - 1) * Math.min(1, age / 0.09)) * Math.min(1, Math.max(0, s.life) / 0.35);
      this.mesh.setMatrixAt(i, _m.compose(s.pos, s.q, _s.setScalar(size)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// petals thrown out by a hit: they shoot off, brake in the air and flutter down (moved in the shader)
class Petals {
  constructor(parent) {
    const N = (this.N = 200);
    const g = new THREE.InstancedBufferGeometry();
    petalShape(g);
    const at = (n) => new THREE.InstancedBufferAttribute(new Float32Array(N * n), n);
    g.setAttribute('from', (this.from = at(4))); // position, start time
    g.setAttribute('vel', (this.vel = at(4))); // velocity, random
    g.setAttribute('tint', (this.tint = at(3)));
    this.from.array.fill(-99);
    g.instanceCount = N;
    this.u = { uTime: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec4 from, vel; attribute vec3 tint; uniform float uTime; varying vec3 vC;
        void main() {
          float t = uTime - from.w, life = 1.7 + vel.w * 0.9;
          vec3 p = from.xyz + vel.xyz * (1.0 - exp(-3.2 * t)) / 3.2;
          p.y -= 0.34 * t * t;
          p.x += sin(t * 4.0 + vel.w * 30.0) * 0.07 * t;
          float a = t * (6.0 + vel.w * 6.0), b = vel.w * 40.0 + t * 2.0;
          vec3 e1 = vec3(cos(b), 0.0, sin(b)), e2 = vec3(-sin(b) * sin(a), cos(a), cos(b) * sin(a));
          float size = (t < 0.0 || t > life) ? 0.0 : (0.016 + 0.013 * vel.w) * smoothstep(life, life - 0.4, t);
          vC = tint * (0.85 + 0.25 * abs(e2.y));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + (e1 * position.x + e2 * position.y + cross(e1, e2) * position.z) * size, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC;
        void main() { gl_FragColor = vec4(vC, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.next = 0;
    this.live = 0;
    parent.add(this.mesh);
  }
  burst(pos, dir, color, n, power) {
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.N;
      this.from.setXYZW(i, pos.x, pos.y, pos.z, this.u.uTime.value);
      _v.set(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize().multiplyScalar(1.1 + Math.random() * 1.5);
      const f = power * (0.2 + Math.random() * 0.7);
      this.vel.setXYZW(i, _v.x + dir[0] * f, _v.y + dir[1] * f, Math.min(_v.z + dir[2] * f, -0.5 - Math.random()), Math.random()); // never into your face
      _c.set(k % 3 === 0 ? color : k % 3 === 1 ? '#ffd3e2' : '#fff4d0');
      this.tint.setXYZ(i, _c.r, _c.g, _c.b);
    }
    this.from.needsUpdate = this.vel.needsUpdate = this.tint.needsUpdate = true;
    this.live = 2.7;
  }
  update(dt) {
    this.u.uTime.value += dt;
    this.live -= dt;
    this.mesh.visible = this.live > 0;
  }
}

const _c = new THREE.Color(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const WHITE = new THREE.Color('#fffbe8');

export class FX {
  constructor(parent, glowTex) {
    this.parent = parent;
    this.shards = new Shards(parent);
    this.petals = new Petals(parent);
    const N = (this.N = 700);
    this.p = new Float32Array(N * 3);
    this.v = new Float32Array(N * 3);
    this.c = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.size = new Float32Array(N);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.geo = g;
    this.uScale = { value: 1000 };
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: this.uScale },
      vertexShader: /* glsl */ `
        attribute float size; attribute vec3 color; varying vec3 vC;
        uniform float uScale;
        void main() { vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = uScale * 0.5 * projectionMatrix[1][1] * size / -mv.z; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC;
        void main() {
          vec2 d = (gl_PointCoord - 0.5) * 2.0;
          float r = length(d);
          float core = smoothstep(0.55, 0.0, r);
          float star = max(smoothstep(0.16, 0.0, abs(d.x)) * smoothstep(1.0, 0.0, abs(d.y)), smoothstep(0.16, 0.0, abs(d.y)) * smoothstep(1.0, 0.0, abs(d.x)));
          gl_FragColor = vec4(vC * (core + star * 0.9), 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    parent.add(this.points);

    this.rings = [];
    const rg = new THREE.PlaneGeometry(0.3, 0.3);
    const rt = ringTex();
    // seeds of light, and the short flash of a breaking orb
    const glow = () => {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
      m.visible = false;
      m.renderOrder = 5;
      parent.add(m);
      return m;
    };
    this.seeds = Array.from({ length: 5 }, () => ({ m: glow(), a: new THREE.Vector3(), b: new THREE.Vector3(), last: new THREE.Vector3(), t0: 0, t1: 0, done: null, on: false }));
    this.flashes = Array.from({ length: 3 }, () => ({ m: glow(), t: 1, s: 1 }));
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ map: rt, color: '#fff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
      m.visible = false;
      m.renderOrder = 5;
      parent.add(m);
      this.rings.push({ m, t: 1, big: 1 });
    }
    this.atlas = wordAtlas();
    this.pops = [];
    const pg = new THREE.PlaneGeometry(0.3, 0.05);
    for (let i = 0; i < 12; i++) {
      const tex = this.atlas.clone();
      tex.repeat.set(1 / 2, 1 / 6);
      const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      m.visible = false;
      m.renderOrder = 10;
      parent.add(m);
      this.pops.push({ m, tex, t: 1, size: 1 });
    }
  }

  spark(x, y, z, vx, vy, vz, col, life, size) {
    const k = this.next, i = k * 3;
    this.next = (k + 1) % this.N;
    this.p[i] = x; this.p[i + 1] = y; this.p[i + 2] = z;
    this.v[i] = vx; this.v[i + 1] = vy; this.v[i + 2] = vz;
    this.c[i] = col.r; this.c[i + 1] = col.g; this.c[i + 2] = col.b;
    this.life[k] = life;
    this.size[k] = size;
  }

  burst(pos, color, n = 40, speed = 2.2, dir = null) {
    _c.set(color);
    for (let i = 0; i < n; i++) {
      _v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      _v.y += 0.6;
      if (dir) { _v.x += dir[0] * speed * 0.8; _v.y += dir[1] * speed * 0.8; _v.z += dir[2] * speed * 0.8; }
      this.spark(pos.x, pos.y, pos.z, _v.x, _v.y, _v.z, i % 3 === 0 ? WHITE : _c, 0.3 + Math.random() * 0.35, 0.014 + Math.random() * 0.026);
    }
  }

  // the moment an orb breaks. dir: punch direction, power: how hard (m/s), grade: how well it was timed
  shatter(pos, dir, color, power, grade, offbeat) {
    const best = grade === 'perfect';
    const n = best ? 20 : grade === 'great' ? 16 : 9;
    this.shards.burst(pos, dir, color, 0.1, (best ? 4.2 : 3) + power * 0.4, n, best ? 1.35 : grade === 'great' ? 1.05 : 0.8);
    if (grade !== 'good') this.petals.burst(pos, dir, offbeat ? '#ffc94a' : color, best ? 14 : 8, 2 + power * 0.25);
    this.burst(pos, offbeat ? '#ffc94a' : color, best ? 16 : 8, best ? 2.4 : 1.6, dir);
    _v.set(-dir[0], -dir[1], -dir[2]);
    this.ring(pos, best ? '#fff0b0' : color, _q.setFromUnitVectors(_s.set(0, 0, 1), _v), best ? 1.7 : grade === 'great' ? 1.2 : 0.8);
    const f = this.flashes.find((x) => x.t >= 1) || this.flashes[0];
    f.m.position.copy(pos);
    f.m.material.color.set(offbeat ? '#ffd98a' : '#fff6dc');
    f.t = 0;
    f.s = best ? 1.7 : 1.1;
    f.m.visible = true;
  }

  // a seed of light from a to b (both in this space) between song times t0 and t1; done() is called when it arrives
  seed(a, b, t0, t1, done) {
    const s = this.seeds.find((x) => !x.on) || this.seeds[0];
    s.a.copy(a); s.b.copy(b); s.last.copy(a);
    s.bow = Math.sign(b.x - a.x) * (2 + Math.random() * 5);
    s.t0 = t0; s.t1 = t1; s.done = done;
    s.m.material.color.set('#ffd070');
    s.on = s.m.visible = true;
  }

  // it touches down: a small fountain of light (big enough to be seen from the clearing)
  land(s) {
    const d = s.a.distanceTo(s.b);
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * 6.28, r = d * 0.05 * Math.random();
      this.spark(s.b.x, s.b.y + 0.2, s.b.z, Math.cos(a) * r, d * (0.05 + Math.random() * 0.09), Math.sin(a) * r, k % 3 ? s.m.material.color : WHITE, 0.45 + Math.random() * 0.4, d * (0.009 + Math.random() * 0.011));
    }
    if (s.done) s.done();
  }

  ring(pos, color, quat, big = 1) {
    const r = this.rings.find((x) => x.t >= 1) || this.rings[0];
    r.m.position.copy(pos);
    if (quat) r.m.quaternion.copy(quat);
    r.m.material.color.set(color);
    r.t = 0;
    r.big = big;
    r.m.visible = true;
  }

  // forget everything still in the air (menu, restart)
  clear() {
    for (const s of this.seeds) { s.on = false; s.m.visible = false; }
    for (const p of this.pops) { p.t = 1; p.m.visible = false; }
  }

  // word index into WORDS; sub = an optional second word below (はやい / おそい)
  pop(pos, word, sub = -1) {
    // a new word replaces the words still floating at the same spot
    for (const q of this.pops) if (q.t < 1 && Math.abs(q.m.position.x - pos.x) < 0.22 && Math.abs(q.m.position.z - pos.z) < 0.6) { q.t = 1; q.m.visible = false; }
    const use = (w, dy) => {
      const p = this.pops.find((x) => x.t >= 1) || this.pops[0];
      p.tex.offset.set((w % 2) / 2, 1 - (Math.floor(w / 2) + 1) / 6);
      p.m.position.copy(pos);
      p.m.position.y += dy;
      p.t = 0;
      p.m.visible = true;
      p.size = dy < 0.15 ? 0.75 : 1;
    };
    use(word, 0.17);
    if (sub >= 0) use(sub, 0.1);
  }

  // songT places the seeds, head (in this space) sizes them so they stay a clear point of light far away
  update(dt, camQuat, songT, head) {
    this.shards.update(dt);
    this.petals.update(dt);
    for (const s of this.seeds) {
      if (!s.on) continue;
      const u = (songT - s.t0) / Math.max(0.05, s.t1 - s.t0);
      if (u >= 1 || u < -0.5) { s.on = s.m.visible = false; if (u >= 1 && u < 3) this.land(s); continue; }
      const f = Math.pow(Math.max(0, u), 1.7);
      _v.lerpVectors(s.a, s.b, f);
      const bow = Math.sin(Math.PI * Math.pow(f, 0.8));
      _v.y += bow * 4.5;
      _v.x += bow * s.bow;
      const d = _v.distanceTo(head);
      for (let k = 0; k < 3; k++) { // its tail
        const q = (k + Math.random()) / 3, w = 0.12 + d * 0.012;
        this.spark(s.last.x + (_v.x - s.last.x) * q, s.last.y + (_v.y - s.last.y) * q, s.last.z + (_v.z - s.last.z) * q, (Math.random() - 0.5) * w, 0.4, (Math.random() - 0.5) * w, s.m.material.color, 0.22 + Math.random() * 0.25, (0.02 + d * 0.02) * (0.4 + Math.random() * 0.8));
      }
      s.last.copy(_v);
      s.m.position.copy(_v);
      s.m.quaternion.copy(camQuat);
      s.m.scale.setScalar(0.35 + d * 0.18);
      s.m.material.opacity = Math.min(1, u * 8);
    }
    for (const f of this.flashes) {
      if (f.t >= 1) continue;
      f.t = Math.min(1, f.t + dt * 8);
      f.m.quaternion.copy(camQuat);
      f.m.scale.setScalar(f.s * (0.8 + f.t * 0.5));
      f.m.material.opacity = 0.6 * (1 - f.t) * (1 - f.t);
      if (f.t >= 1) f.m.visible = false;
    }
    const g = 3.2, drag = Math.exp(-dt * 2.2);
    for (let k = 0; k < this.N; k++) {
      if (this.life[k] <= 0) { if (this.size[k] !== 0) { this.size[k] = 0; this.c.fill(0, k * 3, k * 3 + 3); } continue; } // black = gone (a size of 0 still draws a dot)
      this.life[k] -= dt;
      this.v[k * 3 + 1] -= g * dt;
      for (let j = 0; j < 3; j++) { this.v[k * 3 + j] *= drag; this.p[k * 3 + j] += this.v[k * 3 + j] * dt; }
      const f = Math.max(0, this.life[k]);
      this.c[k * 3] *= 0.97; this.c[k * 3 + 1] *= 0.97; this.c[k * 3 + 2] *= 0.97;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
    for (const r of this.rings) {
      if (r.t >= 1) continue;
      r.t = Math.min(1, r.t + dt * 3.2);
      r.m.scale.setScalar(0.7 + (1 - (1 - r.t) * (1 - r.t)) * r.big);
      r.m.material.opacity = (1 - r.t) * 0.8;
      if (r.t >= 1) r.m.visible = false;
    }
    for (const p of this.pops) {
      if (p.t >= 1) continue;
      p.t = Math.min(1, p.t + dt * 2.2);
      p.m.position.y += dt * 0.2;
      p.m.quaternion.copy(camQuat);
      p.m.scale.setScalar(p.size * (1 + 0.45 * Math.max(0, 1 - p.t * 9)));
      p.m.material.opacity = p.t < 0.7 ? 1 : 1 - (p.t - 0.7) / 0.3;
      if (p.t >= 1) p.m.visible = false;
    }
  }
}
