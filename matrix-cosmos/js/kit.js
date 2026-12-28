// js/kit.js — shared pieces of the hands-on scenes: text you can read in VR, things you can take in your hand
// (grip, pinch, laser, mouse or finger), a town baked into one mesh, and the shaders that bend it.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

const FONT = '"Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Inter", system-ui, sans-serif';
export const { clamp, lerp, smoothstep } = THREE.MathUtils;

// how sure each statement is (the same marks as ANAKATA, plus one for Noosology)
export const MARK = {
  sci: { label: '確かな科学', color: '#15803d', dark: '#4ade80' },
  math: { label: '確かな数学', color: '#0369a1', dark: '#38bdf8' },
  model: { label: '見やすくするための工夫', color: '#7c3aed', dark: '#c4b5fd' },
  noos: { label: 'ヌース理論の考え方', color: '#b45309', dark: '#fbbf24' },
  view: { label: '見え方の実験', color: '#0f766e', dark: '#5eead4' },
  art: { label: 'この作品の表現', color: '#be185d', dark: '#f9a8d4' },
};

// ---- text. cm = height of one line in the world, so a label is as readable as its size says ----
export class Label {
  constructor(text = '', { cm = 6, color = '#0f172a', bg = 'rgba(255,255,255,0.94)', border = null, align = 'center' } = {}) {
    this.opt = { cm, color, bg, border, align };
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })
    );
    this.mesh.renderOrder = 12;
    this.mesh.frustumCulled = false;
    this.set(text);
  }

  set(text, opt) {
    const key = text + JSON.stringify(opt || 0);
    if (key === this.key) return this;
    this.key = key;
    if (opt) Object.assign(this.opt, opt);
    const { cm, color, bg, border, align } = this.opt;
    const px = 46, pad = bg ? 22 : 6, lines = String(text).split('\n');
    const c = this.ctx, font = `800 ${px}px ${FONT}`;
    c.font = font;
    const w = Math.ceil(Math.max(20, ...lines.map((l) => c.measureText(l).width)) + pad * 2);
    const h = Math.ceil(lines.length * px * 1.32 + pad * 1.4);
    if (w > this.canvas.width || h > this.canvas.height || w < this.canvas.width * 0.5 || !this.tex) {
      this.canvas.width = Math.min(2048, Math.ceil(w / 64) * 64);
      this.canvas.height = Math.min(1024, Math.ceil(h / 32) * 32);
      this.tex?.dispose();
      this.tex = new THREE.CanvasTexture(this.canvas);
      this.tex.colorSpace = THREE.SRGBColorSpace;
      this.tex.anisotropy = 4;
      this.mesh.material.map = this.tex;
      this.mesh.material.needsUpdate = true;
    }
    const W = this.canvas.width, H = this.canvas.height;
    c.clearRect(0, 0, W, H);
    const x0 = (W - w) / 2, y0 = (H - h) / 2;
    if (bg) {
      c.fillStyle = bg;
      c.beginPath(); c.roundRect(x0 + 3, y0 + 3, w - 6, h - 6, 20); c.fill();
      if (border) { c.strokeStyle = border; c.lineWidth = 5; c.stroke(); }
    }
    c.font = font; c.fillStyle = color; c.textBaseline = 'middle'; c.textAlign = align;
    const x = align === 'left' ? x0 + pad : W / 2;
    lines.forEach((l, i) => c.fillText(l, x, y0 + pad * 0.7 + px * 1.32 * (i + 0.5), W - 8));
    this.tex.needsUpdate = true;
    const m = cm / 100 / px;
    this.mesh.scale.set(W * m, H * m, 1);
    return this;
  }

  at(x, y, z) { this.mesh.position.set(x, y, z); return this; }

  // turn towards the viewer (yaw only, so it stays upright)
  face(head) {
    const p = this.mesh.parent ? this.mesh.parent.worldToLocal(_v.copy(head)) : _v.copy(head);
    this.mesh.rotation.set(0, Math.atan2(p.x - this.mesh.position.x, p.z - this.mesh.position.z), 0);
    return this;
  }
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _pl = new THREE.Plane();

// where an instrument panel goes: beside you in VR, larger and nearer on a wide screen, above on a tall phone
// face = -1: the player has turned round, so the panel goes round with them
export function placePanel(app, mesh, side = -1, face = 1) {
  const key = `${app.xrActive}|${app.camera.aspect < 1}|${side}|${face}`;
  if (mesh.userData.key === key) return;
  mesh.userData.key = key;
  if (app.xrActive) { mesh.position.set(0.78 * side, 1.42, -1.2); mesh.rotation.set(0, -0.52 * side, 0); mesh.scale.setScalar(1); }
  else if (app.camera.aspect < 1) { mesh.position.set(0, 1.9, -1.3); mesh.rotation.set(0.15, 0, 0); mesh.scale.setScalar(0.9); }
  else { mesh.position.set(0.98 * side, 1.5, -1.0); mesh.rotation.set(0, -0.5 * side, 0); mesh.scale.setScalar(1.05); }
  if (face < 0) {
    const z = app.xrActive ? 0 : 0.55;
    mesh.position.set(-mesh.position.x, mesh.position.y, 2 * z - mesh.position.z);
    mesh.quaternion.premultiply(_half);
  }
}
const _half = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

// ---- a small instrument panel redrawn at most `hz` times a second ----
export class Panel {
  constructor(wpx, hpx, wm, draw, hz = 12) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = wpx; this.canvas.height = hpx;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(wm, (wm * hpx) / wpx),
      new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })
    );
    this.mesh.renderOrder = 14;
    this.draw = draw; this.gap = 1 / hz; this.acc = 1;
  }
  update(dt) {
    this.acc += dt;
    if (this.acc < this.gap || !this.mesh.visible) return;
    this.acc = 0;
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(8,14,28,0.9)';
    c.beginPath(); c.roundRect(4, 4, W - 8, H - 8, 22); c.fill();
    c.strokeStyle = 'rgba(148,197,255,0.35)'; c.lineWidth = 3; c.stroke();
    this.draw(c, W, H);
    this.tex.needsUpdate = true;
  }
}
export const text = (c, s, x, y, px, color = '#f8fafc', align = 'left', weight = 800, max) => {
  c.font = `${weight} ${px}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(s, x, y, max);
};

// ---- taking things ----
// item: { obj, r (reach, m), move(local position), start(), end(velocity in the parent's space), flat: true to slide on a level plane, on: () => bool }
export class Grabber {
  constructor(app) {
    this.app = app;
    this.items = [];
    this.held = new Map(); // 'L' | 'R' | 'M' -> { item, off, dist, vel, last }
    this.used = false;
  }

  add(item) {
    item.r ??= 0.1;
    item.on ??= () => true;
    if (item.hint !== false) {
      const s = item.hintSize ?? item.r * 1.25;
      item.ring = new THREE.Mesh(
        new THREE.RingGeometry(s, s * 1.12, 48),
        new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.8, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })
      );
      item.ring.renderOrder = 11;
      item.obj.parent.add(item.ring);
    }
    this.items.push(item);
    return item;
  }

  clear() {
    for (const k of [...this.held.keys()]) this._drop(k);
    this.items.forEach((i) => { i.ring?.removeFromParent(); i.ring?.geometry.dispose(); });
    this.items = [];
  }

  isHeld(item) { for (const h of this.held.values()) if (h.item === item) return true; return false; }
  sideOf(item) { for (const [k, h] of this.held) if (h.item === item) return k; return null; }
  buzz(item, power = 0.3, ms = 20) { const k = this.sideOf(item); if (k === 'L' || k === 'R') this.app.input[k].haptic(power, ms); }

  _take(k, item, worldPoint, dist = null) {
    const p = item.obj.parent.worldToLocal(_w.copy(worldPoint));
    this.held.set(k, { item, off: item.obj.position.clone().sub(p), dist, vel: new THREE.Vector3(), last: null });
    item.start?.(k);
    item.taken = true;
    if (k !== 'M') this.app.input[k].haptic(0.5, 30);
    this.app.audio.click(660);
  }

  _drop(k) {
    const h = this.held.get(k);
    if (!h) return;
    this.held.delete(k);
    h.item.end?.(h.vel);
  }

  _follow(k, worldPoint, dt) {
    const h = this.held.get(k);
    const p = h.item.obj.parent.worldToLocal(_w.copy(worldPoint)).add(h.off);
    if (h.last && dt > 0) h.vel.lerp(_v.copy(p).sub(h.last).divideScalar(dt), Math.min(1, dt * 18));
    h.last = (h.last || new THREE.Vector3()).copy(p);
    if (h.item.move) h.item.move(p, k); else h.item.obj.position.copy(p);
  }

  _rayPick(ray, slack) {
    let best = null, bd = Infinity;
    for (const it of this.items) {
      if (!it.on() || this.isHeld(it)) continue;
      it.obj.getWorldPosition(_v);
      const along = _v.clone().sub(ray.origin).dot(ray.direction);
      if (along < 0) continue;
      const off = ray.distanceToPoint(_v);
      if (off < it.r * slack + along * 0.012 && along < bd) { bd = along; best = it; }
    }
    return best ? { item: best, dist: bd } : null;
  }

  update(dt, t, input) {
    const app = this.app;
    this.used = false;
    for (const k of ['L', 'R']) {
      const h = input[k];
      if (this.held.has(k)) {
        const g = this.held.get(k);
        if (!h.valid || (!h.trigger && !h.grip) || !g.item.on()) this._drop(k);
        else this._follow(k, g.dist == null ? h.pos : h.ray.at(g.dist, new THREE.Vector3()), dt);
        this.used = true;
        continue;
      }
      if (!h.valid || app.lastHudHit || !(h.triggerDown || h.gripDown)) continue;
      let near = null, nd = Infinity;
      for (const it of this.items) {
        if (!it.on() || this.isHeld(it)) continue;
        const d = it.obj.getWorldPosition(_v).distanceTo(h.pos) - it.r;
        if (d < 0.1 && d < nd) { nd = d; near = it; }
      }
      if (near) { this._take(k, near, h.pos); this.used = true; continue; }
      const hit = this._rayPick(h.ray, 1.4);
      if (hit) { this._take(k, hit.item, h.ray.at(hit.dist, new THREE.Vector3()), hit.dist); this.used = true; }
    }
    if (!app.xrActive) this._mouse(dt, input);

    const head = input.head, pulse = 0.55 + 0.35 * Math.sin(t * 4);
    for (const it of this.items) {
      if (!it.ring) continue;
      it.ring.visible = it.on() && it.hint !== false && it.obj.visible && !this.isHeld(it);
      if (!it.ring.visible) continue;
      it.ring.position.copy(it.obj.position);
      it.obj.parent.getWorldQuaternion(_q).invert();
      it.ring.quaternion.setFromRotationMatrix(_m.lookAt(head, it.obj.getWorldPosition(_v), _up)).premultiply(_q);
      it.ring.material.opacity = (it.taken ? 0.28 : 0.9) * pulse;
    }
  }

  _mouse(dt, input) {
    const app = this.app, g = this.held.get('M');
    if (g) {
      if (!input.mouseDown || !g.item.on()) { this._drop('M'); this.used = true; return; }
      const hit = input.mouseRay.intersectPlane(this.plane, new THREE.Vector3());
      if (hit) this._follow('M', hit, dt);
      this.used = true;
      return;
    }
    if (!input.mouseJustDown) return;
    const hit = this._rayPick(input.mouseRay, 1.5);
    if (!hit) return;
    const p = hit.item.obj.getWorldPosition(new THREE.Vector3());
    const n = hit.item.flat ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1).applyQuaternion(input.headQuat);
    this.plane = _pl.clone().setFromNormalAndCoplanarPoint(n, p);
    app.realmConsumesDrag = true;
    this._take('M', hit.item, input.mouseRay.intersectPlane(this.plane, new THREE.Vector3()) || p);
    this.used = true;
  }
}
const _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);

// ---- many small balls in one draw call ----
export class Dots {
  constructor(n, r, color, { seg = 8, basic = true } = {}) {
    const mat = basic ? new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false }) : new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), mat, n);
    this.mesh.frustumCulled = false;
    this.n = n; this.i = 0;
    this.m = new THREE.Matrix4();
    this.clear();
  }
  put(i, x, y, z, s = 1) { this.m.makeScale(s, s, s).setPosition(x, y, z); this.mesh.setMatrixAt(i, this.m); this.mesh.instanceMatrix.needsUpdate = true; }
  push(x, y, z, s = 1) { this.put(this.i, x, y, z, s); this.i = (this.i + 1) % this.n; }
  clear() { for (let i = 0; i < this.n; i++) this.put(i, 0, -99, 0, 0.0001); this.i = 0; }
}

// ---- the town ----
// one mesh from many models: colours go into the vertices, long edges are cut so that bent space bends them smoothly
export function bake(root, maxEdge = 1.1) {
  root.updateMatrixWorld(true);
  const parts = [], inv = root.matrixWorld.clone().invert(), col = new THREE.Color();
  root.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const pos = g.attributes.position, vc = g.attributes.color;
    const base = (Array.isArray(o.material) ? o.material[0] : o.material).color ?? new THREE.Color(1, 1, 1);
    const c = new Float32Array(pos.count * 3), p = new Float32Array(pos.count * 3);
    const M = inv.clone().multiply(o.matrixWorld), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      if (vc) col.setRGB(vc.getX(i), vc.getY(i), vc.getZ(i)).multiply(base); else col.copy(base);
      c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
      v.fromBufferAttribute(pos, i).applyMatrix4(M).toArray(p, i * 3);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(p, 3));
    out.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(cut(out, maxEdge));
  });
  const all = mergeGeometries(parts, false);
  all.computeVertexNormals();
  return all;
}

// cut every edge longer than L at its middle (always the middle, so neighbours still meet)
function cut(g, L) {
  const P = g.attributes.position.array, C = g.attributes.color.array, op = [], oc = [], L2 = L * L;
  const stack = [];
  for (let i = 0; i < P.length; i += 9) stack.push([...P.subarray(i, i + 9), ...C.subarray(i, i + 9)]);
  const d2 = (t, a, b) => (t[a] - t[b]) ** 2 + (t[a + 1] - t[b + 1]) ** 2 + (t[a + 2] - t[b + 2]) ** 2;
  while (stack.length) {
    const t = stack.pop();
    const e = [d2(t, 0, 3), d2(t, 3, 6), d2(t, 6, 0)], m = e.indexOf(Math.max(...e));
    if (e[m] <= L2) { op.push(...t.slice(0, 9)); oc.push(...t.slice(9)); continue; }
    const a = m * 3, b = ((m + 1) % 3) * 3, c = ((m + 2) % 3) * 3;
    const mid = [0, 1, 2].map((k) => (t[a + k] + t[b + k]) / 2), mc = [0, 1, 2].map((k) => (t[9 + a + k] + t[9 + b + k]) / 2);
    const pt = (i) => t.slice(i, i + 3), cl = (i) => t.slice(9 + i, 12 + i);
    stack.push([...pt(a), ...mid, ...pt(c), ...cl(a), ...mc, ...cl(c)], [...mid, ...pt(b), ...pt(c), ...mc, ...cl(b), ...cl(c)]);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(op, 3));
  o.setAttribute('color', new THREE.Float32BufferAttribute(oc, 3));
  return o;
}

// a finely divided coloured ground, w along x and from z0 to z1
export function groundGeometry(w, z0, z1, step, colorAt) {
  const nx = Math.ceil(w / step), nz = Math.ceil(Math.abs(z1 - z0) / step);
  const g = new THREE.PlaneGeometry(w, Math.abs(z1 - z0), nx, nz).rotateX(-Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
  if (!colorAt) return g;
  const flat = g.toNonIndexed(), p = flat.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    colorAt(x, z, col);
    for (let k = 0; k < 3; k++) col.toArray(c, (i + k) * 3);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', p.clone());
  o.setAttribute('color', new THREE.BufferAttribute(c, 3));
  o.computeVertexNormals();
  return o;
}

// ---- what a runner near light speed sees (exact for a street at rest: light delay, contraction and aberration together) ----
export function boostUniforms() {
  return { uEye: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, 0, -1) }, uBeta: { value: 0 }, uTint: { value: 1 } };
}
const BOOST_GLSL = /* glsl */ `
uniform vec3 uEye; uniform vec3 uDir; uniform float uBeta;
varying float vShift;
vec3 boosted(vec3 wp) {
  vec3 rel = wp - uEye;
  float r = length(rel), a = dot(rel, uDir), g = 1.0 / sqrt(1.0 - uBeta * uBeta);
  vec3 q = rel - a * uDir + g * (a + uBeta * r) * uDir;
  float r2 = g * (r + uBeta * a);
  vShift = r2 / max(r, 1e-5);
  float far = r2 < 40.0 ? r2 : 40.0 + 80.0 * (1.0 - 40.0 / r2); // direction stays exact; only the depth is squeezed to fit the view
  return uEye + q * (far / max(r2, 1e-5));
}`;
// colours slide along the spectrum by the Doppler factor. A camera colour has only three samples, so the light outside
// the visible range is a guess (a surface is taken to reflect about as much there as at the nearest visible colour).
const TINT_GLSL = /* glsl */ `
uniform float uTint; varying float vShift;
float spec(vec3 c, float nm) {
  if (nm < 380.0) return c.b * 0.55 * smoothstep(0.0, 380.0, nm);
  if (nm < 465.0) return mix(c.b * 0.55, c.b, (nm - 380.0) / 85.0);
  if (nm < 545.0) return mix(c.b, c.g, (nm - 465.0) / 80.0);
  if (nm < 610.0) return mix(c.g, c.r, (nm - 545.0) / 65.0);
  return c.r * pow(610.0 / nm, 1.7);
}
vec3 shifted(vec3 c) {
  float d = mix(1.0, vShift, uTint);
  vec3 s = vec3(spec(c, 610.0 * d), spec(c, 545.0 * d), spec(c, 465.0 * d));
  s *= d < 1.0 ? max(pow(d, 0.75), 0.5) : min(pow(d, 1.45), 14.0);
  float keep = smoothstep(0.75, 0.3, d) * dot(c, vec3(0.3, 0.5, 0.2)); // behind you it would be almost black; keep a dark red glow so you can still see
  return max(s, vec3(0.62, 0.13, 0.09) * keep);
}`;
// the road is painted by position, so its lines stay sharp however the space is bent
const ROAD_GLSL = /* glsl */ `
varying vec2 vRoad;
vec3 roadColor() {
  float ax = abs(vRoad.x), m = mod(-vRoad.y, 10.0);
  vec3 grass = mod(floor(vRoad.x / 1.4) + floor(vRoad.y / 1.4), 2.0) > 0.5 ? vec3(0.36, 0.55, 0.23) : vec3(0.33, 0.51, 0.20);
  if (ax < 1.75) return m < 0.3 ? vec3(0.95) : (ax < 0.05 && mod(-vRoad.y, 2.0) < 1.0) ? vec3(0.85) : vec3(0.30, 0.34, 0.41);
  return ax < 2.6 ? vec3(0.60, 0.64, 0.70) : grass;
}`;
export function boostMaterial(u, { basic = false, map = null, road = false } = {}) {
  const m = basic
    ? new THREE.MeshBasicMaterial({ map, vertexColors: !map, transparent: !!map, fog: false, side: THREE.DoubleSide })
    : new THREE.MeshLambertMaterial({ vertexColors: !road, flatShading: !road, fog: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    if (road) {
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vRoad;\nvoid main() {\n vRoad = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', ROAD_GLSL + '\nvoid main() {').replace('#include <color_fragment>', 'diffuseColor.rgb = roadColor();');
    }
    s.vertexShader = s.vertexShader
      .replace('void main() {', BOOST_GLSL + '\nvoid main() {')
      .replace('#include <project_vertex>', `
        vec4 wPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wPos = instanceMatrix * wPos;
        #endif
        wPos = modelMatrix * wPos;
        vec4 mvPosition = viewMatrix * vec4(boosted(wPos.xyz), 1.0);
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', TINT_GLSL + '\nvoid main() {')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = shifted(gl_FragColor.rgb);');
  };
  m.customProgramCacheKey = () => 'boost' + (map ? 'm' : '') + (basic ? 'b' : '') + (road ? 'r' : '');
  return m;
}

// ---- space turned inside out around a ball (a rotation through a fourth direction, away from you; half a turn swaps far away and the centre)
// at a quarter turn the ball's surface is a flat wall: all of the outside is beyond it, all of the inside is on your side ----
// Everything is worked out in the mesh's own space; u = { uC (centre), uR (radius), uTurn (0..2 PI), uYaw (which way the turn goes), uTone (tint) }
export function insideOutMaterial(u, { basic = false, opacity = 1, grid = false } = {}) {
  const o = { vertexColors: true, fog: false, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1 };
  const m = basic ? new THREE.MeshBasicMaterial(o) : new THREE.MeshLambertMaterial({ ...o, flatShading: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('void main() {', /* glsl */ `
        uniform vec3 uC; uniform float uR; uniform float uTurn; uniform float uYaw;
        varying float vFar; varying float vIn; varying vec3 vP;
        vec3 turned(vec3 q) {
          vec3 p = (q - uC) / uR; vP = p;
          float cy = cos(uYaw), sy = sin(uYaw);
          p.xz = vec2(cy * p.x - sy * p.z, sy * p.x + cy * p.z);
          float n = dot(p, p), k = 1.0 / (n + 1.0), a = 2.0 * p.z * k, w = (n - 1.0) * k, c = cos(uTurn), s = sin(uTurn);
          float a2 = c * a - s * w, w2 = s * a + c * w, d = 1.0 / max(1e-6, 1.0 - w2);
          vec3 o = vec3(2.0 * p.x * k * d, 2.0 * p.y * k * d, a2 * d);
          vFar = length(o) * uR; vIn = n;
          o.xz = vec2(cy * o.x + sy * o.z, -sy * o.x + cy * o.z);
          return uC + o * uR;
        }
        void main() {`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = viewMatrix * modelMatrix * vec4(turned(transformed), 1.0);
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb *= uTone;' + (grid ? /* glsl */ `
          vec3 g = normalize(vP); vec2 ll = vec2(atan(g.x, g.z), asin(clamp(g.y, -1.0, 1.0))) * 57.2958 / 15.0;
          vec2 e = abs(fract(ll - 0.5) - 0.5) / max(fwidth(ll), vec2(1e-4)); float line = 1.0 - min(min(e.x, e.y), 1.0);
          gl_FragColor.a = mix(gl_FragColor.a, 0.75, line * smoothstep(14.0, 4.0, vFar)) * smoothstep(40.0, 14.0, vFar);` : ''))
      .replace('void main() {', `uniform vec3 uTone; varying float vFar; varying float vIn; varying vec3 vP;
        void main() {
          if (vFar > 60.0 || vIn < 1.0) discard; // each copy draws only what began outside the ball`);
  };
  m.customProgramCacheKey = () => 'insideout' + (basic ? 'b' : '') + (grid ? 'g' : '');
  return m;
}

// ---- standing where someone else stands ----
// move a group so that the place `pos` in it, looking along `yaw` (0 = away, -z), comes to where the player is
export function standAt(app, group, pos, yaw = 0) {
  group.rotation.set(0, -yaw, 0);
  group.position.copy(pos).negate().applyEuler(group.rotation);
  if (!app.xrActive) group.position.z += 0.55; // the desktop camera stands a little back
  group.updateMatrixWorld(true);
}

// put models into a throw-away group and bake them. spec: [key, x, z, scale, turn, y]
export function bakeModels(assets, list, maxEdge) {
  const g = new THREE.Group();
  for (const [key, x, z, s, ry = 0, y = 0] of list) {
    const m = assets.spawn(key);
    m.scale.setScalar(s); m.position.set(x, y, z); m.rotation.y = ry;
    g.add(m);
  }
  return bake(g, maxEdge);
}
