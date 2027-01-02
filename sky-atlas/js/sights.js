// js/sights.js — the famous spots standing in the landscape: a thin line of light from the ground up to a name,
// readable from afar, gone when you are right beside it; and the small burst of light when you first arrive.
// All names of an area are one texture and one draw call; the burst is a second one while it lasts.
import * as THREE from 'three';
import { clamp, lerp } from './geo.js';
import { spotsIn, stamps } from './spots.js';
import { curveDrop } from './terrain.js';

const MAX = 16; // spots shown at once (the nearest to the centre)
const ROW = 128, W = 1024, NAME_W = 880; // the name texture: one row per spot, its stamp at the right end
const FONT = '"Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", system-ui, sans-serif';
const D2R = Math.PI / 180;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// a vermilion stamp with one character (also used on the captions and in the VR stamp book)
export function drawStamp(x, ch, cx, cy, r, got = true) {
  x.save();
  x.translate(cx, cy);
  x.rotate(-0.12);
  x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2);
  if (got) { x.fillStyle = '#d8412f'; x.fill(); } else { x.setLineDash([r * 0.22, r * 0.2]); }
  x.strokeStyle = got ? 'rgba(255,246,234,0.95)' : 'rgba(255,255,255,0.3)';
  x.lineWidth = r * 0.08;
  if (got) { x.beginPath(); x.arc(0, 0, r * 0.84, 0, Math.PI * 2); }
  x.stroke();
  x.font = `900 ${r * 1.12}px ${FONT}`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = got ? '#fff6ea' : 'rgba(255,255,255,0.26)';
  x.fillText(ch, 0, r * 0.05);
  x.restore();
}

function nameTexture(items) {
  const c = document.createElement('canvas');
  c.width = W; c.height = ROW * Math.max(1, items.length);
  const x = c.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  items.forEach((it, i) => {
    const y = i * ROW, line = (s, py, size, weight, ink, edge) => {
      x.font = `${weight} ${size}px ${FONT}`;
      const w = Math.min(NAME_W - 30, x.measureText(s).width);
      x.strokeStyle = 'rgba(4,16,30,0.66)'; x.lineWidth = edge;
      x.shadowColor = 'rgba(4,16,30,0.6)'; x.shadowBlur = 9;
      x.strokeText(s, NAME_W / 2, y + py, NAME_W - 30);
      x.shadowBlur = 0;
      x.fillStyle = ink;
      x.fillText(s, NAME_W / 2, y + py, NAME_W - 30);
      return w;
    };
    const w = Math.max(line(it.spot.name, 46, 62, 800, '#ffffff', 9), line(it.spot.local, 102, 34, 700, '#e4eefa', 8)) + 26;
    it.u = w / W;
    it.aspect = w / ROW;
    drawStamp(x, it.spot.mark, NAME_W + 72, y + ROW / 2, 52);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// four quads per spot: 0 the line of light, 1 the name, 2 the stamp, 3 the glow at its foot
function tagGeometry(items) {
  const n = items.length, pos = new Float32Array(n * 48), uv = new Float32Array(n * 32), idx = [];
  items.forEach((it, i) => {
    const v0 = 1 - (i + 1) / n, v1 = 1 - i / n, mid = NAME_W / 2 / W, su = (NAME_W + 72) / W, sr = 64 / W;
    [3, 0, 1, 2].forEach((kind, q) => {
      const b = i * 16 + q * 4;
      const [u0, u1] = kind === 1 ? [mid - it.u / 2, mid + it.u / 2] : kind === 2 ? [su - sr, su + sr] : [0, 1];
      const [w0, w1] = kind === 1 || kind === 2 ? [v0, v1] : [0, 1];
      [[-0.5, -0.5, u0, w0], [0.5, -0.5, u1, w0], [0.5, 0.5, u1, w1], [-0.5, 0.5, u0, w1]].forEach(([a, c, u, v], k) => {
        pos.set([a, c, i + kind * 100], (b + k) * 3);
        uv.set([u, v], (b + k) * 2);
      });
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const FACE = /* glsl */ `
  uniform vec3 uCam; uniform vec4 uView;
  // a quad at p, upright: turned toward you in a headset (the same for both eyes), parallel to a screen (w = 1),
  // where turning it would stretch it near the edges
  vec3 facing(vec3 p, vec2 q) {
    vec3 to = uView.w > 0.5 ? uView.xyz : normalize(uCam - p);
    vec3 right = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-5, 0.0, 0.0));
    return p + right * q.x + cross(to, right) * q.y;
  }`;

export class Sights {
  constructor(app) {
    this.app = app;
    this.items = [];
    this.mesh = null;
    this.t = 0;
    this.show = 0; // fades in after you arrive in an area
    this.target = null; // the spot the guided flight is heading for
    const vecs = () => Array.from({ length: MAX }, () => new THREE.Vector4());
    this.uniforms = { uMap: { value: null }, uCam: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector4() }, uA: { value: vecs() }, uB: { value: vecs() }, uC: { value: vecs() }, uPx: { value: 0.001 }, uT: { value: 0 } };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      vertexShader: /* glsl */ `
        uniform vec4 uA[${MAX}]; // x, ground, z, height of the name
        uniform vec4 uB[${MAX}]; // name alpha, line alpha, name row height (m), its width / height
        uniform vec4 uC[${MAX}]; // visited, heading there now, stamp size
        uniform float uPx;
        varying vec2 vUv; varying vec4 vC; varying float vK, vA;
        ${FACE}
        void main() {
          int kind = int(floor(position.z / 100.0 + 0.001)), i = int(position.z + 0.5) - kind * 100;
          vec4 A = uA[i], B = uB[i];
          vC = uC[i]; vK = float(kind); vUv = uv;
          vec3 p = vec3(A.x, A.w, A.z);
          vec2 q = position.xy;
          if (kind == 0) { // from the ground to just under the name
            p.y = mix(A.y - 2.0, A.w - B.z * 0.56, q.y + 0.5);
            q = vec2(q.x * distance(p, uCam) * uPx * (vC.y > 0.5 ? 9.0 : 7.0), 0.0);
            vA = B.y;
          } else if (kind == 1) { q *= vec2(B.z * B.w, B.z); vA = B.x; }
          else if (kind == 2) { q = q * B.z * vC.z + vec2(-(B.w * 0.5 + 0.42) * B.z, 0.12 * B.z); vA = B.x * step(0.01, vC.z); }
          else { p.y = A.y + 3.0; q *= distance(p, uCam) * uPx * 30.0; vA = B.y; }
          gl_Position = projectionMatrix * viewMatrix * vec4(facing(p, q), 1.0);
          // a name is never cut by a slope (Sights.see decides if a mountain hides it), only by what is within
          // 30 m of you: the cockpit, the basket, your hands
          if (kind == 1 || kind == 2) gl_Position.z = (projectionMatrix[3][2] / 30.0 - projectionMatrix[2][2]) * gl_Position.w;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uT;
        varying vec2 vUv; varying vec4 vC; varying float vK, vA;
        void main() {
          vec3 light = mix(vec3(1.0, 0.86, 0.5), vec3(0.72, 0.88, 1.0), vC.x);
          vec4 c;
          if (vK < 0.5) {
            float r = abs(vUv.x * 2.0 - 1.0), core = 1.0 - smoothstep(0.26, 0.55 + fwidth(vUv.x), r);
            float f = fract(vUv.y + uT * mix(0.16, 0.4, vC.y)) - 0.5; // a drop of light running down it
            float drop = exp(-f * f * 260.0);
            c = vec4(mix(vec3(0.0, 0.03, 0.06), mix(light, vec3(1.0), 0.25 + 0.75 * drop), core), max(core * (0.78 + 0.22 * drop), (1.0 - r) * 0.34));
            c.a *= mix(1.0, 0.6, vC.x) * smoothstep(0.0, 0.02, vUv.y);
          } else if (vK < 2.5) c = texture2D(uMap, vUv);
          else {
            float r = length(vUv * 2.0 - 1.0);
            c = vec4(mix(light, vec3(1.0), 0.4), (pow(max(0.0, 1.0 - r), 2.2) * 0.9) * mix(1.0, 0.5, vC.x));
          }
          c.a *= vA;
          if (c.a < 0.006) discard;
          gl_FragColor = c;
          #include <colorspace_fragment>
        }`,
    });
    this.makeBurst();
    this.fwd = new THREE.Vector3();
    this._o = []; // the names in order of distance (reused every frame)
  }

  makeBurst() {
    const n = 64, q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const dir = new Float32Array(n * 3), rnd = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, y = 1 - (2 * (i + 0.5)) / n, s = Math.sqrt(1 - y * y), k = 0.35 + 0.65 * Math.random();
      dir.set([Math.cos(a) * s * k, y * k * 0.8, Math.sin(a) * s * k], i * 3);
      rnd.set([Math.random(), Math.random(), i], i * 3);
    }
    g.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3));
    g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 3));
    g.instanceCount = n;
    this.bu = { uCam: this.uniforms.uCam, uView: this.uniforms.uView, uP: { value: new THREE.Vector3() }, uR: { value: 1 }, uT: { value: 9 } };
    this.burst = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.bu, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false,
      vertexShader: /* glsl */ `
        attribute vec3 aDir, aRnd; uniform vec3 uP; uniform float uR, uT;
        varying vec2 vUv; varying vec3 vCol; varying float vA, vRing;
        ${FACE}
        void main() {
          vUv = uv * 2.0 - 1.0;
          vRing = 1.0 - step(0.5, aRnd.z); // the first one is the ring of light
          float t = uT, out1 = 1.0 - exp(-3.2 * t);
          vec3 p = uP + (aDir * out1 + vec3(0.0, 0.32 * t - 0.2 * t * t, 0.0)) * uR * (1.0 - vRing);
          float s = mix((0.05 + 0.06 * aRnd.x) * (1.0 - smoothstep(1.2 + aRnd.y, 2.6, t)), 2.6 * (1.0 - exp(-2.4 * t)), vRing) * uR;
          vA = mix(smoothstep(0.0, 0.1, t), (1.0 - smoothstep(0.2, 1.4, t)) * 0.8, vRing);
          vCol = vRing > 0.5 ? vec3(1.0, 0.95, 0.8) : aRnd.x < 0.45 ? vec3(1.0, 0.78, 0.3) : aRnd.x < 0.8 ? vec3(1.0) : vec3(1.0, 0.32, 0.18);
          gl_Position = projectionMatrix * viewMatrix * vec4(facing(p, position.xy * s), 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vCol; varying float vA, vRing;
        void main() {
          float r = length(vUv);
          float a = mix(1.0 - smoothstep(0.25, 1.0, r), smoothstep(0.86, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r)), vRing) * vA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(mix(vCol, vec3(1.0), (1.0 - smoothstep(0.0, 0.4, r)) * (1.0 - vRing)), a);
          #include <colorspace_fragment>
        }`,
    }));
    this.burst.frustumCulled = false;
    this.burst.renderOrder = 6;
    this.burst.visible = false;
    this.app.scene.add(this.burst);
  }

  setArea(world) {
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.uniforms.uMap.value.dispose(); this.mesh = null; }
    this.world = world;
    this.target = null;
    this.burst.visible = false;
    this.items = !world ? [] : spotsIn(world.area).map((spot) => {
      const { x, z } = world.frame.toLocal(spot.lon, spot.lat);
      return { spot, x, z, g: null, y: 0, lift: 0, seen: 1, room: true, vis: 0, said: false, pop: 9, d: Infinity, hd: Infinity, got: stamps.has(spot.id), u: 0, aspect: 1 };
    }).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, MAX);
    if (!this.items.length) return;
    this.uniforms.uMap.value = nameTexture(this.items);
    this.mesh = new THREE.Mesh(tagGeometry(this.items), this.mat);
    this.mesh.name = 'sights';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.app.scene.add(this.mesh);
    this._o = this.items.slice();
    this.tH = 0;
  }
  // this place's own spots (its map may also reach a neighbour's); where nothing is its own, all of them
  get own() {
    const own = this.items.filter((it) => it.spot.home === this.world.area.name);
    return own.length ? own : this.items;
  }
  // a new flight here: names fade in, and every spot has its line to say again
  begin() {
    this.show = 0;
    this.wait = 0;
    for (const it of this.items) it.said = false;
  }

  // the ground at each spot, as fine as it comes (one spot a frame is enough)
  grounds(dt) {
    const te = this.world.terrain;
    this.tH -= dt;
    if (this.tH <= 0) { this.tH = 4; for (const it of this.items) te.keepHeight(it.x, it.z); }
    this.gi = ((this.gi || 0) + 1) % this.items.length;
    const it = this.items[this.gi], h = te.heightAt(it.x, it.z);
    if (h.z >= 0 && h.z !== it.gz) { it.g = h.h; it.gz = h.z; }
  }

  // is a mountain in the way? (one name every other frame)
  see(cam) {
    const te = this.world.terrain, it = this.items[this.gi], dx = it.x - cam.x, dz = it.z - cam.z, top = it.y + it.lift;
    it.seen = 1;
    for (let i = 1; i < 14; i++) {
      const k = (i / 14) ** 1.3;
      if (te.heightAt(cam.x + dx * k, cam.z + dz * k).h - curveDrop(it.hd * k) > lerp(cam.y, top, k) + 8) { it.seen = 0; break; }
    }
  }

  // cam: your eyes in the world. Returns the spot you have just come near (once per flight), or null.
  update(dt, cam, { active, marks = true, xr, still, reach = 1 }) {
    this.t += dt;
    const on = active && !!this.mesh && this.world.terrain.started;
    if (this.mesh) this.mesh.visible = on && marks;
    if (this.burst.visible) {
      this.bu.uT.value += dt;
      if (this.bu.uT.value > 3 || !on) this.burst.visible = false;
    }
    if (!on) return null;
    this.grounds(dt);
    this.show = Math.min(1, this.show + dt / 1.5);
    const u = this.uniforms;
    u.uCam.value.copy(cam);
    u.uT.value = this.t % 1000;
    // sizes are angles: in a headset degrees, on a screen pixels
    const px = xr ? 0.05 * D2R : (2 * Math.tan((this.app.camera.fov * D2R) / 2)) / innerHeight, k = xr ? 1 : clamp(innerHeight / 760, 0.74, 1.15);
    u.uPx.value = xr ? px : px * 0.8;
    const near = xr ? 25 : 22 * k, far = xr ? 18 : 14.5 * k; // height of a character
    let came = null;
    if (!xr) this.app.camera.getWorldDirection(this.fwd);
    u.uView.value.set(-this.fwd.x, -this.fwd.y, -this.fwd.z, xr ? 0 : 1);
    for (const it of this.items) {
      const g = it.g ?? 0, dx = it.x - cam.x, dz = it.z - cam.z;
      it.hd = Math.hypot(dx, dz);
      const drop = curveDrop(it.hd);
      it.base = g - drop;
      it.y = it.base + it.spot.top + clamp(it.hd * 0.075, 60, 800);
      it.d = Math.hypot(it.hd, g + it.spot.top / 2 - cam.y);
      it.az = Math.atan2(dx, -dz);
      const dl = Math.hypot(it.hd, it.y - cam.y);
      const flat = xr ? 1 : clamp((dx * this.fwd.x + (it.y - cam.y) * this.fwd.y + dz * this.fwd.z) / dl, 0.5, 1);
      it.tan = flat * lerp(near, far, smooth(1500, 9000, dl)) * (ROW / 62) * px * (it === this.target ? 1.12 : 1);
      it.H = it.tan * dl;
      if (!it.said && it.g != null && it.d < it.spot.see * reach && (!came || it.d < came.d)) came = it;
    }
    this.declutter(dt, cam);
    if ((this.sk = !this.sk)) this.see(cam);
    this.items.forEach((it, i) => {
      const y = it.y + it.lift, dl = Math.hypot(it.hd, y - cam.y), a = this.show * (it.g == null ? 0 : 1);
      it.pop = Math.min(9, it.pop + dt);
      it.vis += ((it.room ? Math.max(it.seen, it === this.target ? 0.55 : 0) : 0) - it.vis) * (1 - Math.exp(-dt * 5));
      const pop = it.got ? (it.pop < 0.6 ? 1 + 1.6 * (1 - smooth(0, 0.35, it.pop)) - 0.12 * Math.sin(clamp((it.pop - 0.35) / 0.25, 0, 1) * Math.PI) : 1) : 0;
      u.uA.value[i].set(it.x, it.base, it.z, y);
      u.uB.value[i].set(a * it.vis * smooth(90, 280, dl) * (1 - smooth(32000, 46000, dl)), a * smooth(50, 300, it.hd) * (1 - smooth(32000, 46000, dl)), it.tan * dl, it.aspect);
      u.uC.value[i].set(it.got ? 1 : 0, it === this.target ? 1 : 0, pop, 0);
    });
    // one at a time: the next line waits until the last one has been read
    this.wait -= dt;
    if (!came || still || this.wait > 0 || this.show < 1) return null;
    came.said = true;
    this.wait = 5;
    return came;
  }

  // two names in the same direction: the farther one stands higher, on a longer line — up to four in a pile;
  // the ones behind wait until you come closer
  declutter(dt, cam) {
    const o = this._o;
    o.sort((a, b) => a.hd - b.hd);
    for (let i = 0; i < o.length; i++) {
      const a = o[i], hd = Math.max(a.hd, 1);
      const e0 = (a.y - cam.y) / hd;
      let e = e0;
      for (let pass = 0; pass < 2; pass++) for (let j = 0; j < i; j++) {
        const b = o[j];
        if (b.hd < 200 || !b.room || b.vis < 0.05) continue;
        const da = Math.abs(Math.atan2(Math.sin(a.az - b.az), Math.cos(a.az - b.az)));
        const h = (a.tan + b.tan) * 0.5;
        if (da < (a.tan * a.aspect + b.tan * b.aspect) * 0.52 && Math.abs(e - b.e) < h) e = b.e + h;
      }
      a.room = e - e0 < a.tan * 3.2 || a === this.target;
      a.e = a.room ? e : e = e0;
      const want = clamp(e * hd + cam.y - a.y, 0, hd * 0.4);
      a.lift += (want - a.lift) * (1 - Math.exp(-dt * 2.5));
    }
  }

  // you are here for the first time: the stamp and the light
  stamp(it) {
    const fresh = stamps.add(it.spot.id);
    it.got = true;
    if (fresh) {
      it.pop = 0;
      this.bu.uP.value.set(it.x, Math.max(it.base + it.spot.top * 0.6, it.y + it.lift - it.H * 0.9), it.z);
      this.bu.uR.value = clamp(it.d * 0.16, 30, 260);
      this.bu.uT.value = 0;
      this.burst.visible = true;
    }
    return fresh;
  }

  // the closest place you have no stamp from yet
  next() {
    let best = null;
    for (const it of this.items) if (!it.got && (!best || it.hd < best.hd)) best = it;
    return best;
  }
}
