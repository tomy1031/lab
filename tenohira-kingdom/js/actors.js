// てのひら王国 — the toy box: baked low-poly shapes, instancing, particles, and the actors of the chance events.
//
// Everything that stands still in numbers (houses, trees, lamps, wheat) is drawn through a `Herd`: one draw call
// per shape however many there are. A vertex carries `mask` = (roof shade, window): the instance colour paints
// only the roof / the leaves, and the windows light up at night.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// shared by every material here: time, night 0…1, snow 0…1
export const U = { uTime: { value: 0 }, uNight: { value: 0 }, uSnow: { value: 0 } };

export const toyMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
toyMat.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, U);
  s.vertexShader = ('attribute vec2 mask; varying float vGlow; varying float vUp;\n' + s.vertexShader)
    .replace('#include <color_vertex>', `vColor = vec4( color, 1.0 );
      #ifdef USE_INSTANCING_COLOR
        if ( mask.x > 0.0 && instanceColor.r >= 0.0 ) vColor.rgb = instanceColor.rgb * mask.x;
      #endif
      vGlow = mask.y;`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vUp = normal.y;
      #ifdef USE_INSTANCING
        vUp = normalize( mat3( instanceMatrix ) * normal ).y;
      #endif`);
  s.fragmentShader = ('uniform float uNight, uSnow; varying float vGlow; varying float vUp;\n' + s.fragmentShader)
    .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.91, 1.0 ), smoothstep( 0.35, 0.75, vUp ) * uSnow );`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3( 1.0, 0.62, 0.22 ) * vGlow * uNight;');
};

// ───────────────────────── baking: many simple solids → one geometry with vertex colours
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new V3(), _s = new V3(), _c = new THREE.Color();
// part: [geometry, colour, [x, y, z], [rx, ry, rz], [sx, sy, sz] | s, { roof, glow }]
export function bake(parts) {
  let n = 0; const gs = [];
  for (const [g0, col, p = [0, 0, 0], r = [0, 0, 0], s = 1, o = {}] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), Array.isArray(s) ? _s.set(...s) : _s.setScalar(s));
    g.applyMatrix4(_m); if (_m.determinant() < 0) flip(g); if (!o.smooth) g.computeVertexNormals();
    gs.push([g, col, o]); n += g.attributes.position.count;
  }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colr = new Float32Array(n * 3), mask = new Float32Array(n * 2);
  let k = 0;
  for (const [g, col, o] of gs) {
    const c = g.attributes.position.count, own = col == null && g.attributes.color, m0 = g.attributes.mask;
    pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3); if (col != null) _c.set(col);
    for (let i = 0; i < c; i++) {
      const j = k + i; if (own) _c.fromBufferAttribute(g.attributes.color, i);
      colr[j * 3] = _c.r; colr[j * 3 + 1] = _c.g; colr[j * 3 + 2] = _c.b;
      mask[j * 2] = m0 ? m0.getX(i) : o.roof || 0; mask[j * 2 + 1] = m0 ? m0.getY(i) : o.glow || 0;
    }
    k += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colr, 3)); out.setAttribute('mask', new THREE.BufferAttribute(mask, 2));
  return out;
}
function flip(g) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t; } }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
const ball = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, a, b);
const lathe = (pts, n = 12) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
export const toy = (parts, cast = true) => { const m = new THREE.Mesh(parts.isBufferGeometry ? parts : bake(parts), toyMat); m.castShadow = cast; return m; };

// ───────────────────────── a glTF model → baked geometry (one or two: the windmill keeps its sails apart)
const near = (c, [r, g, b], t) => Math.hypot(c.r - r, c.g - g, c.b - b) < t;
// which vertex colours are roof, and which are window glass, per model (linear RGB as in the files)
const ROOF = {
  cottage: (c, y) => y > 0.42 && c.b >= c.r && c.g < 0.2 && c.b < 0.25, thatched_cottage: (c, y) => y > 0.4 && near(c, [0.48, 0.33, 0.17], 0.06),
  tavern: (c, y) => near(c, [0.32, 0.04, 0.03], 0.05), smithy: (c, y) => y > 0.45 && c.g > c.r && c.g > c.b,
  windmill: (c, y) => y > 0.72 && near(c, [0.26, 0.14, 0.07], 0.05), chapel: (c) => near(c, [0.06, 0.19, 0.39], 0.1),
  well: (c) => near(c, [0.54, 0.11, 0.06], 0.12), market_stall: (c, y) => y > 0.6 && near(c, [0.32, 0.04, 0.03], 0.05), watchtower: (c, y) => y > 0.85 && c.r > 0.5,
};
const GLASS = { cottage: 1, thatched_cottage: 1, tavern: 1, windmill: 1, chapel: 1 };
const isGlass = (c) => c.r < 0.1 && c.b < 0.12 && c.b >= c.r * 0.85 && c.r > 0.03;
export function bakeModel(gltf, key, fitW, fitH, only) {
  const b = gltf.box, size = b.getSize(new V3()), ctr = b.getCenter(new V3()), s = Math.min(fitW / Math.max(size.x, size.z), fitH / size.y);
  const fit = new THREE.Matrix4().makeScale(s, s, s).setPosition(-ctr.x * s, -b.min.y * s, -ctr.z * s);
  const parts = [], roof = ROOF[key], c = new THREE.Color();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh || (only && !only(o))) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.attributes.position.count;
    g.applyMatrix4(o.matrixWorld);
    const mask = new Float32Array(n * 2), P = g.attributes.position, G = g.attributes.color;
    if (!G || o.material.emissiveIntensity > 1 || (o.material.emissive && o.material.emissive.getHex())) { const cc = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); for (let i = 0; i < n; i++) { cc[i * 3 + 1] = 0.35; cc[i * 3 + 2] = 0.05; mask[i * 2 + 1] = 1; } }
    else {
      let sum = 0, k = 0; const lum = (q) => q.r * 0.4 + q.g * 0.45 + q.b * 0.15, isR = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        c.fromBufferAttribute(G, i); const y = (P.getY(i) - b.min.y) / size.y;
        if (roof && roof(c, y)) { isR[i] = 1; sum += lum(c); k++; } else if (GLASS[key] && isGlass(c)) mask[i * 2 + 1] = 1;
      }
      for (let i = 0; i < n; i++) if (isR[i]) mask[i * 2] = clamp(lum(c.fromBufferAttribute(G, i)) / (sum / k), 0.55, 1.5);
    }
    g.setAttribute('mask', new THREE.BufferAttribute(mask, 2)); g.applyMatrix4(fit);
    parts.push([g, null]);
  });
  const out = bake(parts); out.userData.h = size.y * s; out.userData.s = s; out.userData.fit = fit;
  return out;
}

// ───────────────────────── skinned characters: all their garments in one mesh, with a bigger head (toys, not statues)
export function mergeSkins(gltf, { head = 1, bright = 1 } = {}) {
  const ms = []; gltf.scene.traverse((o) => { if (o.isSkinnedMesh) ms.push(o); });
  if (!ms.length) return;
  const first = ms[0], bones = first.skeleton.bones, big = bones.map((b) => /^(Head|Face_|LeftEar|RightEar|Jaw)/.test(b.name)), hi = bones.findIndex((b) => b.name === 'Head');
  const pv = new V3().setFromMatrixPosition(new THREE.Matrix4().copy(first.skeleton.boneInverses[hi]).invert());
  let n = 0; const gs = ms.map((m) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry; n += g.attributes.position.count; return g; });
  const plain = ms.map((m) => /body|hair|beard|face|hand|feet|shoes|boots/.test(m.name)); // hair and skin keep their colour
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), cloth = new Uint8Array(n);
  let k = 0; const hsl = {};
  gs.forEach((g, gi) => {
    const A = g.attributes, c = A.position.count, skin = plain[gi];
    for (let i = 0; i < c; i++) {
      const j = k + i; let w = 0;
      for (let q = 0; q < 4; q++) { const bi = A.skinIndex.getComponent(i, q), bw = A.skinWeight.getComponent(i, q); si[j * 4 + q] = bi; sw[j * 4 + q] = bw; if (big[bi]) w += bw; }
      _p.fromBufferAttribute(A.position, i); if (head !== 1) { const f = 1 + (head - 1) * w; _p.sub(pv).multiplyScalar(f).add(pv); }
      _p.toArray(pos, j * 3); nor[j * 3] = A.normal.getX(i); nor[j * 3 + 1] = A.normal.getY(i); nor[j * 3 + 2] = A.normal.getZ(i);
      _c.fromBufferAttribute(A.color, i).getHSL(hsl);
      if (bright !== 1) _c.setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.min(0.9, Math.pow(hsl.l, 0.72) * bright));
      _c.toArray(col, j * 3); cloth[j] = skin || hsl.s < 0.12 ? 0 : 1;
    }
    k += c;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.userData.cloth = cloth;
  const m = new THREE.SkinnedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  first.parent.add(m); m.bind(first.skeleton, first.bindMatrix); m.frustumCulled = false; m.name = 'one';
  for (const o of ms) { for (const c of [...o.children]) o.parent.add(c); o.parent.remove(o); }
}
// the same person in other clothes: only the colours are new
const dressed = new Map();
export function dress(geo, hue) {
  const key = geo.uuid + hue; if (dressed.has(key)) return dressed.get(key);
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  const a = geo.attributes.color.array.slice(), cloth = geo.userData.cloth, hsl = {};
  for (let i = 0; i < cloth.length; i++) if (cloth[i]) { _c.fromArray(a, i * 3).getHSL(hsl); _c.setHSL((hsl.h + hue) % 1, hsl.s, hsl.l).toArray(a, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); dressed.set(key, g);
  return g;
}

// ───────────────────────── Herd: instanced shapes that follow plain Object3Ds
const _w = new THREE.Matrix4();
export class Herd {
  constructor(parent) { this.parent = parent; this.kinds = new Map(); }
  // still: things that never move by themselves; they are copied only after `dirty` was set (add and drop do that)
  kind(name, geo, { max = 8, cast = true, receive = true, still = false, mat = toyMat } = {}) {
    const k = { name, geo, mat, cast, receive, still, dirty: true, items: [], mesh: null }; this.kinds.set(name, k); this.alloc(k, max); return k;
  }
  alloc(k, max) {
    if (k.mesh) { this.parent.remove(k.mesh); k.mesh.dispose(); }
    const m = k.mesh = new THREE.InstancedMesh(k.geo, k.mat, max); m.count = 0; m.castShadow = k.cast; m.receiveShadow = k.receive; m.frustumCulled = false;
    m.setColorAt(0, _c.setRGB(1, 1, 1)); m.instanceColor.array.fill(-1); this.parent.add(m);
  }
  add(name, o, color) { const k = this.kinds.get(name), it = { k, o, color: color == null ? null : new THREE.Color(color) }; k.items.push(it); k.dirty = true; if (k.items.length > k.mesh.instanceMatrix.count) this.alloc(k, k.items.length * 2); return it; }
  drop(it) { const l = it.k.items, i = l.indexOf(it); if (i >= 0) l.splice(i, 1); it.k.dirty = true; }
  // copy the transforms; a buffer is sent to the GPU only when something in it really moved
  update() {
    for (const k of this.kinds.values()) {
      if (k.still && !k.dirty) continue; k.dirty = false;
      const m = k.mesh, M = m.instanceMatrix.array, C = m.instanceColor.array; let n = 0, moved = false, painted = false;
      for (const it of k.items) {
        const o = it.o; if (!o.visible) continue;
        o.updateMatrix(); _w.copy(o.matrix); let hide = false;
        for (let p = o.parent; p && p !== this.parent; p = p.parent) { if (!p.visible) hide = true; p.updateMatrix(); _w.premultiply(p.matrix); }
        if (hide) continue;
        const e = _w.elements, q = n * 16; for (let i = 0; i < 16; i++) if (Math.abs(M[q + i] - e[i]) > 1e-5) { M[q + i] = e[i]; moved = true; }
        const r = it.color ? it.color.r : -1, g = it.color ? it.color.g : -1, b = it.color ? it.color.b : -1;
        if (Math.abs(C[n * 3] - r) > 1e-4 || Math.abs(C[n * 3 + 1] - g) > 1e-4 || Math.abs(C[n * 3 + 2] - b) > 1e-4) { C[n * 3] = r; C[n * 3 + 1] = g; C[n * 3 + 2] = b; painted = true; }
        n++;
      }
      m.count = n; m.visible = n > 0; if (moved) m.instanceMatrix.needsUpdate = true; if (painted) m.instanceColor.needsUpdate = true;
    }
  }
}

// ───────────────────────── bits: chips, splashes, dust, smoke, confetti, sparks, rain, snow (one draw call)
export class Bits {
  constructor(parent, max = 420) {
    this.max = max; this.n = 0; this.p = []; this.light = 1;
    const m = this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial(), max);
    m.count = 0; m.frustumCulled = false; m.setColorAt(0, _c.set(0xffffff)); parent.add(m);
    for (let i = 0; i < max; i++) this.p.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, s: 1, grow: 0, sy: 1, glow: 0, c: new THREE.Color(), floor: -99 });
    this.next = 0;
  }
  // o: { c: colour or [colours], s: size, life, v: [vx, vy, vz], g: gravity, grow, sy: stretch, glow, floor }
  add(x, y, z, o) {
    const q = this.p[this.next]; this.next = (this.next + 1) % this.max;
    q.x = x; q.y = y; q.z = z; q.vx = o.vx || 0; q.vy = o.vy || 0; q.vz = o.vz || 0; q.g = o.g ?? 9; q.s = o.s || 0.3; q.life = q.max = o.life || 1; q.grow = o.grow || 0; q.sy = o.sy || 1; q.glow = o.glow || 0; q.floor = o.floor ?? -99;
    q.c.set(Array.isArray(o.c) ? o.c[(Math.random() * o.c.length) | 0] : o.c ?? 0xffffff);
  }
  // a burst around a point: n bits thrown out at `sp` units/s (up: how much goes upward)
  burst(x, y, z, n, o) {
    const sp = o.sp || 3, up = o.up ?? 1, r = o.r || 0.2;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), e = o.sphere ? Math.acos(rnd(-1, 1)) : 0, k = sp * rnd(o.even ? 0.85 : 0.4, 1);
      o.vx = o.sphere ? Math.sin(e) * Math.cos(a) * k : Math.cos(a) * k * 0.6; o.vz = o.sphere ? Math.sin(e) * Math.sin(a) * k : Math.sin(a) * k * 0.6; o.vy = o.sphere ? Math.cos(e) * k : k * up;
      const s = o.s, l = o.life; o.s = (s || 0.3) * rnd(0.6, 1.3); o.life = (l || 1) * rnd(0.7, 1.15);
      this.add(x + Math.cos(a) * r, y, z + Math.sin(a) * r, o); o.s = s; o.life = l;
    }
  }
  update(dt) {
    const M = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array; let n = 0;
    for (const q of this.p) {
      if (q.life <= 0) continue;
      q.life -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < q.floor) { if (q.grow < 0) { q.life = 0; continue; } q.y = q.floor; q.vy *= -0.35; q.vx *= 0.6; q.vz *= 0.6; }
      const k = clamp(q.life / q.max, 0, 1), s = q.s * (q.grow > 0 ? (1 + q.grow * (1 - k)) * Math.min(1, k * 2.5) : Math.min(1, k * 3)), e = n * 16;
      M.fill(0, e, e + 16); M[e] = s; M[e + 5] = s * q.sy; M[e + 10] = s; M[e + 12] = q.x; M[e + 13] = q.y; M[e + 14] = q.z; M[e + 15] = 1;
      const l = q.glow ? 1 : this.light; C[n * 3] = q.c.r * l; C[n * 3 + 1] = q.c.g * l; C[n * 3 + 2] = q.c.b * l; n++;
    }
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
}

// ───────────────────────── glows: soft lights as additive billboards (one draw call)
export class Glows {
  constructor(parent, tex, max = 260) {
    const q = new THREE.PlaneGeometry(1, 1), g = this.g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.max = max;
    g.setAttribute('at', this.a); g.setAttribute('tone', this.c); g.instanceCount = 0;
    const m = this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: tex } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 at; attribute vec3 tone; varying vec2 vUv; varying vec3 vC; void main() { vUv = uv; vC = tone; vec4 p = modelViewMatrix * vec4( at.xyz, 1.0 ); float k = length( modelMatrix[0].xyz ); p.xy += position.xy * at.w * k; p.z += at.w * k * 0.4; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying vec3 vC; void main() { float a = texture2D( map, vUv ).a; a *= a; gl_FragColor = vec4( vC * a, 1.0 ); \n#include <colorspace_fragment>\n }' }));
    m.frustumCulled = false; m.renderOrder = 3; parent.add(m); this.n = 0;
  }
  begin() { this.n = 0; }
  add(x, y, z, s, col, k = 1) { if (this.n >= this.max || k <= 0.003) return; const i = this.n++; this.a.setXYZW(i, x, y, z, s); _c.set(col); this.c.setXYZ(i, _c.r * k, _c.g * k, _c.b * k); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.a.needsUpdate = true; this.c.needsUpdate = true; } }
}

// ───────────────────────── shapes of the town
export const WOOD = 0x8a5a33, DARK = 0x4a3020, CREAM = 0xf3e4c4, STONE = 0xb9b2a6;
export const shapes = {
  // one more storey for a house: timber frame, windows that light up (w × d footprint)
  floor(w, d, h = 1.5) {
    const p = [[box(w, h, d), CREAM, [0, h / 2, 0]], [box(w + 0.24, 0.16, d + 0.24), DARK, [0, h - 0.04, 0]]];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push([box(0.17, h, 0.17), DARK, [sx * w / 2, h / 2, sz * d / 2]]);
    const win = (x, z, ry) => p.push([box(0.62, 0.66, 0.08), DARK, [x, h * 0.52, z], [0, ry, 0]], [box(0.44, 0.48, 0.1), 0x3a4656, [x, h * 0.52, z], [0, ry, 0], 1, { glow: 1 }]);
    for (const x of [-w * 0.28, w * 0.28]) { win(x, d / 2, 0); win(x, -d / 2, 0); }
    win(w / 2, 0, Math.PI / 2); win(-w / 2, 0, Math.PI / 2);
    for (const x of [-w * 0.28, w * 0.28]) p.push([box(0.7, 0.13, 0.2), WOOD, [x, h * 0.26, d / 2 + 0.08]], [ico(0.1), 0xf28fb0, [x - 0.18, h * 0.33, d / 2 + 0.12]], [ico(0.1), 0xffd34d, [x + 0.05, h * 0.33, d / 2 + 0.12]], [ico(0.1), 0xf28fb0, [x + 0.25, h * 0.33, d / 2 + 0.12]]);
    return bake(p);
  },
  roundTree: () => bake([[cyl(0.16, 0.26, 1.3, 6), 0x7a5230, [0, 0.65, 0]], [ico(1.05, 1), 0x7cc25a, [0, 2.0, 0], [0, 0, 0], [1, 0.9, 1], { roof: 1 }], [ico(0.78), 0x7cc25a, [0.7, 1.75, 0.25], [0, 1, 0], 1, { roof: 0.86 }], [ico(0.72), 0x7cc25a, [-0.62, 1.8, -0.3], [0, 2, 0], 1, { roof: 0.9 }], [ico(0.62, 1), 0x7cc25a, [0.05, 2.75, -0.05], [0, 3, 0], 1, { roof: 1.14 }]]),
  bush: () => bake([[ico(0.42), 0x7cc25a, [0, 0.25, 0], [0, 0, 0], [1.2, 0.8, 1], { roof: 1 }], [ico(0.3), 0x7cc25a, [0.4, 0.2, 0.12], [0, 1, 0], 1, { roof: 0.88 }]]),
  flower: () => bake([[ico(0.11), 0xffffff, [0, 0.2, 0], [0, 0, 0], 1, { roof: 1 }], [ico(0.1), 0xffffff, [0.24, 0.16, 0.14], [0, 0, 0], 1, { roof: 0.92 }], [ico(0.09), 0xffffff, [-0.16, 0.15, 0.2], [0, 0, 0], 1, { roof: 1.05 }], [cone(0.12, 0.3, 4), 0x5fa844, [0.04, 0.08, 0.1]]]),
  wheat: () => bake([0, 1, 2].map((i) => [cone(0.13, 0.95, 4), 0xeec65a, [Math.cos(i * 2.1) * 0.17, 0.45, Math.sin(i * 2.1) * 0.17], [Math.sin(i * 2.1) * 0.16, i, -Math.cos(i * 2.1) * 0.16], 1, { roof: 0.9 + i * 0.12 }])),
  pier: () => { const p = []; for (let i = 0; i < 8; i++) p.push([new THREE.BoxGeometry(1.7, 0.14, 0.62), i % 2 ? 0xc89a5e : 0xb98a50, [0, -0.62, i * 0.68]]); for (const x of [-0.8, 0.8]) for (const z of [0.6, 2.6, 4.7]) p.push([new THREE.CylinderGeometry(0.11, 0.11, 1.7, 5), DARK, [x, -0.95, z]]); p.push([new THREE.BoxGeometry(0.55, 0.5, 0.55), 0xa8683a, [0.45, -0.3, 0.9], [0, 0.3, 0]], [new THREE.CylinderGeometry(0.26, 0.26, 0.55, 8), 0x8a5a33, [-0.45, -0.28, 1.4]], [new THREE.BoxGeometry(0.22, 0.3, 0.22), 0xffe2a0, [0.8, 0.05, 4.7], [0, 0, 0], 1, { glow: 1.2 }]); return bake(p); },
  lamp: () => bake([[cyl(0.06, 0.09, 1.7, 5), 0x4a4038, [0, 0.85, 0]], [box(0.3, 0.36, 0.3), 0xffe2a0, [0, 1.8, 0], [0, 0, 0], 1, { glow: 1 }], [cone(0.3, 0.24, 4), 0x4a4038, [0, 2.08, 0], [0, 0.785, 0]]]),
  lantern: () => bake([[new THREE.CylinderGeometry(0.42, 0.34, 0.85, 6), 0xffc46b, [0, 0, 0], [0, 0, 0], 1, { glow: 1.1 }], [new THREE.CylinderGeometry(0.44, 0.44, 0.08, 6), 0xc2502e, [0, 0.44, 0]], [new THREE.CylinderGeometry(0.36, 0.36, 0.08, 6), 0xc2502e, [0, -0.44, 0]]]),
  plank: () => bake([[box(2.3, 0.2, 0.74), 0xc89a5e, [0, 0, 0]], [box(0.16, 0.8, 0.16), DARK, [1.1, 0.4, 0]], [box(0.16, 0.8, 0.16), DARK, [-1.1, 0.4, 0]], [box(0.1, 0.1, 0.84), WOOD, [1.1, 0.74, 0]], [box(0.1, 0.1, 0.84), WOOD, [-1.1, 0.74, 0]]]),
  scaffold: () => { const p = []; for (const x of [-1, 1]) for (const z of [-1, 1]) p.push([box(0.12, 2, 0.12), WOOD, [x, 1, z]]); for (const y of [0.7, 1.5]) for (const s of [-1, 1]) p.push([box(2.2, 0.1, 0.1), 0xb98350, [0, y, s]], [box(0.1, 0.1, 2.2), 0xb98350, [s, y, 0]]); return bake(p); },
  fountain: () => bake([[cyl(1.35, 1.45, 0.45, 10), STONE, [0, 0.22, 0]], [cyl(1.15, 1.15, 0.1, 10), 0x7fd0ea, [0, 0.43, 0]], [cyl(0.22, 0.3, 1.2, 8), STONE, [0, 0.7, 0]], [cyl(0.65, 0.3, 0.25, 10), STONE, [0, 1.35, 0]], [cyl(0.55, 0.55, 0.06, 10), 0x7fd0ea, [0, 1.47, 0]]]),
  castle(tower) { // keep + walls + four corner towers with flags; the roofs follow the town's colour
    const R = 3.6, p = [[tower, null, [0, 0, -0.4]]], W = 0xcfc8ba;
    p.push([box(3.6, 3.4, 3.2), W, [0, 1.7, -0.5]], [cone(2.75, 1.7, 4), 0xc0503f, [0, 4.2, -0.5], [0, 0.785, 0], [1, 1, 0.92], { roof: 1 }]);
    for (const x of [-1, 1]) p.push([box(0.5, 0.8, 0.1), 0x3a4656, [x, 2.2, 1.12], [0, 0, 0], 1, { glow: 1 }]);
    for (const [x, z, w, d] of [[0, R, R * 2, 0.5], [0, -R, R * 2, 0.5], [R, 0, 0.5, R * 2], [-R, 0, 0.5, R * 2]]) {
      p.push([box(w, 1.7, d), W, [x, 0.85, z]]);
      for (let i = -3; i <= 3; i++) p.push([box(0.5, 0.4, 0.5), W, [w > 1 ? i * 0.95 : x, 1.85, w > 1 ? z : i * 0.95]]);
    }
    for (const [x, z] of [[R, R], [-R, R], [R, -R], [-R, -R]]) p.push([cyl(0.85, 0.95, 3.4, 8), W, [x, 1.7, z]], [cone(1.15, 1.6, 8), 0xc0503f, [x, 4.2, z], [0, 0, 0], 1, { roof: 1.05 }], [box(0.05, 0.9, 0.05), DARK, [x, 5.3, z]], [box(0.55, 0.32, 0.04), 0xffc928, [x + 0.3, 5.55, z]], [box(0.3, 0.45, 0.1), 0x3a4656, [x, 2.3, z + Math.sign(z) * 0.86], [0, 0, 0], 1, { glow: 1 }]);
    p.push([box(1.7, 1.7, 0.7), 0x5a3a22, [0, 0.85, R + 0.02]], [box(1.1, 1.2, 0.74), 0x2c1c12, [0, 0.6, R + 0.03]]);
    return bake(p);
  },
  // the thank-you statue: God's open hand holding a light
  hand() {
    const S = 0xd9d3c6, p = [[cyl(0.85, 1.0, 0.35, 8), 0xa9a294, [0, 0.17, 0]], [cyl(0.42, 0.55, 0.9, 8), S, [0, 0.75, 0], [0, 0, 0], 1, { roof: 0.95 }], [box(1.25, 0.42, 1.2), S, [0, 1.3, 0.02], [-0.12, 0, 0], 1, { roof: 1 }]];
    for (let i = 0; i < 4; i++) { const x = -0.47 + i * 0.31, l = [0.5, 0.62, 0.58, 0.44][i]; p.push([box(0.26, l, 0.27), S, [x, 1.5 + l * 0.4, -0.62], [-0.28, 0, 0], 1, { roof: 1.02 }], [box(0.24, l * 0.8, 0.25), S, [x, 1.55 + l * 1.15, -0.6], [0.35, 0, 0], 1, { roof: 1.08 }]); }
    p.push([box(0.28, 0.6, 0.3), S, [0.76, 1.55, 0.2], [0, 0, -0.5], 1, { roof: 1 }], [box(0.26, 0.48, 0.27), S, [0.84, 1.98, 0.16], [0, 0, 0.25], 1, { roof: 1.05 }]);
    p.push([ico(0.36, 1), 0xffe9a8, [0, 1.95, 0.02], [0, 0, 0], 1, { glow: 1.4 }]);
    return bake(p);
  },
  // ── the big dreams (built over whole days once the town is a kingdom)
  lighthouse: () => { const p = [[cyl(1.5, 1.8, 0.7, 10), 0x9a9184, [0, 0.35, 0]]]; for (let i = 0; i < 6; i++) p.push([cyl(1.0 - i * 0.075, 1.08 - i * 0.075, 1.25, 12), i % 2 ? 0xe2574c : 0xfbf6ea, [0, 1.3 + i * 1.25, 0]]); p.push([cyl(1.0, 0.85, 0.25, 12), DARK, [0, 8.3, 0]], [cyl(0.5, 0.5, 1.0, 8), 0xfff0b0, [0, 8.9, 0], [0, 0, 0], 1, { glow: 1.5 }], [cone(0.85, 0.9, 10), 0xe2574c, [0, 9.8, 0]], [ico(0.14), 0xffc928, [0, 10.3, 0]], [box(0.6, 1.1, 0.2), DARK, [0, 1.25, 1.02]], [box(0.35, 0.5, 0.16), 0x3a4656, [0, 4.2, 0.86], [0, 0, 0], 1, { glow: 1 }], [box(1.8, 1.3, 1.5), CREAM, [1.7, 0.95, 0.3]], [cone(1.5, 0.9, 4), 0xe2574c, [1.7, 2.05, 0.3], [0, 0.785, 0], [1, 1, 0.85]]); return bake(p); },
  wheelLegs: () => { const p = [[cyl(2.3, 2.5, 0.4, 12), 0xb08a5e, [0, 0.2, 0]]]; for (const z of [-0.75, 0.75]) for (const s of [-1, 1]) p.push([box(0.22, 5.6, 0.2), 0xe9f1f5, [s * 1.1, 2.9, z], [0, 0, s * 0.4]]); p.push([cyl(0.3, 0.3, 2, 8), 0xffc928, [0, 5.4, 0], [Math.PI / 2, 0, 0]]); return bake(p); },
  wheel: () => { const p = [], R = 4.3, cols = [0xe2574c, 0xffc928, 0x4c9be2, 0x57b86a, 0xf28fb0, 0xff9a4d, 0x8a7be0, 0x4fc7b8]; for (const z of [-0.45, 0.45]) p.push([new THREE.TorusGeometry(R, 0.1, 5, 32), 0xf7fbff, [0, 0, z]], [new THREE.TorusGeometry(R * 0.55, 0.07, 4, 24), 0xf7fbff, [0, 0, z]]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; for (const z of [-0.45, 0.45]) p.push([box(0.09, R, 0.09), 0xdfe9f2, [Math.cos(a) * R / 2, Math.sin(a) * R / 2, z], [0, 0, a - Math.PI / 2]]); for (let j = 0; j < 3; j++) { const b = a + j * TAU / 24; p.push([ico(0.14), cols[(i + j) % 8], [Math.cos(b) * R, Math.sin(b) * R, 0.6], [0, 0, 0], 1, { glow: 1.3 }]); } } return bake(p); },
  gondola: () => bake([[lathe([[0.02, 0], [0.42, 0.04], [0.5, 0.5]], 8), 0xffffff, [0, -1.05, 0], [0, 0, 0], 1, { roof: 1 }], [cone(0.58, 0.32, 8), 0xffffff, [0, -0.02, 0], [0, 0, 0], 1, { roof: 0.8 }], [box(0.05, 0.7, 0.05), DARK, [0.38, -0.4, 0]], [box(0.05, 0.7, 0.05), DARK, [-0.38, -0.4, 0]], [ico(0.15), 0xffd9b0, [0.08, -0.4, 0.05]]]),
  greatTree: () => { const p = [[cyl(0.75, 1.5, 4.6, 8), 0x7a5230, [0, 2.3, 0]]]; for (let i = 0; i < 6; i++) { const a = i * 1.05; p.push([cone(0.45, 2.2, 5), 0x7a5230, [Math.cos(a) * 1.35, 0.35, Math.sin(a) * 1.35], [Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05]]); } for (const [x, y, z, r, k] of [[0, 7.2, 0, 2.7, 1.08], [2.3, 5.9, 0.6, 1.9, 0.95], [-2.2, 6.1, -0.4, 2.0, 0.92], [0.5, 5.8, 2.1, 1.8, 0.88], [-0.4, 5.9, -2.1, 1.8, 0.9], [1.1, 8.6, -0.5, 1.5, 1.16], [-1.0, 8.4, 0.8, 1.4, 1.14]]) p.push([ico(r, 1), 0x7cc25a, [x, y, z], [x, y, z], [1, 0.85, 1], { roof: k }]); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 1.6 + (i % 4) * 0.55; p.push([box(0.24, 0.34, 0.24), 0xffe2a0, [Math.cos(a) * r, 4.3 + (i % 3) * 0.35, Math.sin(a) * r], [0, a, 0], 1, { glow: 1.4 }]); } p.push([box(0.8, 1.2, 0.3), DARK, [0, 0.7, 1.25], [-0.15, 0, 0]], [box(0.35, 0.35, 0.2), 0x3a4656, [0, 2.6, 1.05], [0, 0, 0], 1, { glow: 1.2 }]); return bake(p); },
  airship: () => { const p = [[lathe([[0.02, -2.5], [0.75, -2.0], [1.15, -0.8], [1.2, 0.5], [0.8, 2.0], [0.02, 3.0]], 10), 0xa8683a, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.75]], [box(1.9, 0.14, 4.0), 0xe0b27a, [0, 0.42, 0]], [box(1.7, 1.0, 1.1), 0xa8683a, [0, 0.95, -1.7]], [box(1.9, 0.12, 1.3), 0xffc928, [0, 1.5, -1.7]], [ball(1.55, 12, 8), 0xfff3da, [0, 5.0, 0], [0, 0, 0], [1, 0.95, 2.0]]]; for (const z of [-1.6, 0, 1.6]) p.push([new THREE.TorusGeometry(1, 0.09, 4, 16), 0xe2574c, [0, 5.0, z], [0, 0, 0], Math.sqrt(1 - (z / 3.1) ** 2) * 1.58]); for (const x of [-0.8, 0.8]) for (const z of [-1.5, 1.5]) p.push([cyl(0.04, 0.04, 3.4, 4), DARK, [x, 2.2, z], [0, 0, x * 0.12]]); for (const s of [-1, 1]) p.push([box(1.8, 0.08, 1.0), 0x4c9be2, [s * 1.9, 0.6, 0.2], [0, 0, s * 0.35]], [box(0.35, 0.35, 0.1), 0x3a4656, [s * 0.5, 1.0, -1.12], [0, 0, 0], 1, { glow: 1.3 }]); p.push([ico(0.24), 0xffc928, [0, 0.4, 3.0], [0, 0, 0], 1, { glow: 1.2 }], [box(0.1, 1.3, 1.2), 0xe2574c, [0, 5.4, -3.1]]); return bake(p); },
};

// ───────────────────────── a tube along a path: the dragon and the whale
class Tube {
  constructor(rings, sides, radius, color, spine) {
    const n = rings * sides, g = this.g = new THREE.BufferGeometry(), idx = [], col = new Float32Array(n * 3);
    this.rings = rings; this.sides = sides; this.radius = radius; this.spine = spine; this.pos = new Float32Array(n * 3);
    for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
      _c.set(color(i / (rings - 1), j / sides, i, j)).toArray(col, (i * sides + j) * 3);
      if (i < rings - 1) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = a + sides, d = b + sides; idx.push(a, c, b, b, c, d); }
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.c = Array.from({ length: rings }, () => new V3());
  }
  // this.c[i] = the centres (0 = the head's end). j = 0 is the top.
  bend() {
    const { rings, sides, c, pos } = this;
    for (let i = 0; i < rings; i++) {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(rings - 1, i + 1)]; TT.subVectors(a, b).normalize(); TS.crossVectors(TT, UP).normalize(); TU.crossVectors(TS, TT);
      const r = this.radius(i / (rings - 1));
      for (let j = 0; j < sides; j++) {
        const q = j / sides * TAU, k = (i * sides + j) * 3, rr = r * (j === 0 && this.spine ? this.spine(i) : 1), u = Math.cos(q) * rr, s = Math.sin(q) * r;
        pos[k] = c[i].x + TU.x * u + TS.x * s; pos[k + 1] = c[i].y + TU.y * u + TS.y * s; pos[k + 2] = c[i].z + TU.z * u + TS.z * s;
      }
    }
    this.g.attributes.position.needsUpdate = true;
  }
}
const UP = new V3(0, 1, 0), TT = new V3(), TS = new V3(), TU = new V3(), P1 = new V3(), P2 = new V3();

// ───────────────────────── actors: each returns { g: Object3D, … } and a way to pose it
export const actors = {
  boat(sail = 0xfff3da, stripe = 0xe2574c) {
    return toy([[lathe([[0.02, -1.5], [0.5, -1.2], [0.72, 0], [0.5, 1.1], [0.02, 1.7]], 8), 0x9a6238, [0, 0.12, 0], [Math.PI / 2, 0, 0], [1, 1, 0.62]], [box(0.95, 0.1, 2.1), 0xd9ab72, [0, 0.4, 0]], [cyl(0.06, 0.08, 3.4, 5), DARK, [0, 2.0, 0.1]], [box(0.08, 1.9, 1.7), sail, [0.06, 2.35, -0.1], [0, 1.45, 0]], [box(0.1, 0.36, 1.72), stripe, [0.07, 2.35, -0.1], [0, 1.45, 0]], [box(0.05, 0.3, 0.6), stripe, [0, 3.8, -0.2]], [box(0.5, 0.45, 0.5), 0xc89a5e, [0.1, 0.65, -0.75], [0, 0.3, 0]], [ico(0.24), 0xe2c15a, [-0.2, 0.62, 0.75]]]);
  },
  balloon() {
    const p = [], cols = [0xe2574c, 0xfff3da]; const prof = [[0.35, 0], [0.9, 0.7], [1.7, 1.9], [1.95, 3.0], [1.6, 4.1], [0.8, 4.75], [0.02, 4.95]];
    for (let i = 0; i < 12; i++) p.push([new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 1, i / 12 * TAU, TAU / 12), cols[i % 2], [0, 0, 0]]);
    p.push([box(0.9, 0.7, 0.9), 0xa8683a, [0, -1.4, 0]], [box(1.0, 0.12, 1.0), 0xe0b27a, [0, -1.05, 0]], [ico(0.24), 0xffd9b0, [0.1, -0.8, 0.1]], [cone(0.2, 0.3, 6), 0x4c9be2, [0.1, -0.5, 0.1]], [cone(0.18, 0.5, 5), 0xffa030, [0, -0.1, 0], [0, 0, 0], 1, { glow: 1.5 }]);
    for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) p.push([cyl(0.03, 0.03, 1.2, 4), DARK, [x * 0.9, -0.5, z * 0.9]]);
    return toy(p);
  },
  parcel() { return toy([[box(0.9, 0.7, 0.9), 0x57b86a, [0, 0, 0]], [box(0.94, 0.72, 0.2), 0xffc928, [0, 0, 0]], [box(0.2, 0.72, 0.94), 0xffc928, [0, 0, 0]], [new THREE.SphereGeometry(1.1, 10, 4, 0, TAU, 0, Math.PI / 2), 0xfff3da, [0, 1.6, 0], [0, 0, 0], [1, 0.8, 1]], ...[-1, 1].flatMap((s) => [[cyl(0.02, 0.02, 1.7, 3), DARK, [s * 0.6, 0.95, 0], [0, 0, -s * 0.5]]])]); },
  ufo() {
    const g = new THREE.Group(), p = [[lathe([[0.02, -0.45], [0.9, -0.4], [2.3, 0], [2.3, 0.08], [1.1, 0.5], [0.9, 0.55]], 16), 0xc3cede, [0, 0, 0]], [new THREE.SphereGeometry(0.95, 12, 5, 0, TAU, 0, Math.PI / 2), 0x9ff0e0, [0, 0.5, 0], [0, 0, 0], 1, { glow: 0.5 }], [ico(0.32), 0x6ee07a, [0, 0.75, 0.1]]];
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; p.push([ico(0.17), [0xffe14d, 0xff6fae, 0x6fe0ff][i % 3], [Math.cos(a) * 1.75, 0.3, Math.sin(a) * 1.75], [0, 0, 0], 1, { glow: 1.5 }]); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.0, 1, 16, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0xbdfcff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.y = -0.3; beam.visible = false; const body = toy(p); g.add(body, beam); g.userData = { beam, body }; return g;
  },
  unicorn() {
    const W = 0xfffaf4, g = new THREE.Group(), RB = [0xff8fb8, 0xffc46b, 0xfff08a, 0x9be59a, 0x8fd0ff, 0xc3a4ff];
    const p = [[ball(0.62, 8, 6), W, [0, 1.75, 0], [0, 0, 0], [0.85, 0.85, 1.55]], [cyl(0.24, 0.36, 1.2, 7), W, [0, 2.45, 0.95], [0.55, 0, 0]], [box(0.42, 0.46, 0.85), W, [0, 3.0, 1.45], [0.35, 0, 0]], [cone(0.1, 0.95, 6), 0xffd34d, [0, 3.6, 1.55], [0.35, 0, 0], 1, { glow: 1.4 }], [cone(0.09, 0.25, 4), W, [0.15, 3.32, 1.15]], [cone(0.09, 0.25, 4), W, [-0.15, 3.32, 1.15]], [ico(0.06), 0x222222, [0.22, 3.08, 1.5]], [ico(0.06), 0x222222, [-0.22, 3.08, 1.5]]];
    RB.forEach((c, i) => p.push([ball(0.24, 6, 4), c, [0, 3.25 - i * 0.24, 1.05 - i * 0.16], [0, 0, 0], [0.55, 1, 1]], [cone(0.12, 0.9, 4), c, [(i - 2.5) * 0.05, 1.7 - i * 0.05, -1.15 - i * 0.04], [-0.5, 0, (i - 2.5) * 0.09]]));
    g.add(toy(p)); const legs = [];
    for (const [x, z] of [[0.3, 0.62], [-0.3, 0.62], [0.3, -0.62], [-0.3, -0.62]]) { const l = toy([[cyl(0.13, 0.1, 1.4, 6), W, [0, -0.7, 0]], [cyl(0.12, 0.13, 0.18, 6), 0xd9b34a, [0, -1.36, 0]]]); l.position.set(x, 1.45, z); g.add(l); legs.push(l); }
    g.userData.legs = legs; return g;
  },
  ghost() {
    const m = new THREE.Mesh(bake([[lathe([[0.02, 2.3], [0.55, 2.1], [0.8, 1.5], [0.85, 0.7], [1.05, 0.1], [0.8, 0.28]], 10), 0xf4f6ff, [0, 0, 0]], [ico(0.13), 0x2a2a4a, [0.27, 1.6, 0.7]], [ico(0.13), 0x2a2a4a, [-0.27, 1.6, 0.7]], [ball(0.13, 6, 5), 0x2a2a4a, [0, 1.25, 0.76], [0, 0, 0], [1, 1.5, 0.6]], [cone(0.2, 0.7, 5), 0xf4f6ff, [0.85, 1.2, 0.2], [0, 0, -1.3]], [cone(0.2, 0.7, 5), 0xf4f6ff, [-0.85, 1.2, 0.2], [0, 0, 1.3]]]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8 }));
    return m;
  },
  rainbow(R = 14) {
    const RB = [0xff6b6b, 0xffa94d, 0xffe066, 0x69db7c, 0x4dabf7, 0x9775fa], g = new THREE.RingGeometry(R - 2.4, R, 48, 12, 0, Math.PI), n = g.attributes.position.count, c = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const r = Math.hypot(g.attributes.position.getX(i), g.attributes.position.getY(i)), k = (R - r) / 2.4, y = g.attributes.position.getY(i) / R; _c.set(RB[clamp((k * 6) | 0, 0, 5)]); c.set([_c.r, _c.g, _c.b, Math.min(1, y * 3 + 0.05) * Math.sin(clamp(k, 0.04, 0.96) * Math.PI)], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  },
  tornado() {
    const g = new THREE.Group(); for (let i = 0; i < 9; i++) { const r = 0.35 + i * i * 0.032 + i * 0.1, m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r, 0.62, 9, 1, true), windMat); m.position.y = 0.3 + i * 0.62; m.rotation.y = i; g.add(m); }
    return g;
  },
  // the circus: a raft under six balloons, with a striped tent, a string of lights and a ball act
  circus() {
    const g = new THREE.Group(), p = [[cyl(5.0, 4.7, 0.5, 18), 0xa8683a, [0, 0.0, 0]], [cyl(4.8, 4.8, 0.12, 18), 0xe0b27a, [0, 0.3, 0]]], A = [0xe2574c, 0xfff3da];
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; p.push([new THREE.CylinderGeometry(2.7, 2.85, 1.9, 1, 1, true, a, TAU / 14), A[i % 2], [0, 1.3, -1.0]], [new THREE.CylinderGeometry(0.02, 3.1, 2.4, 1, 1, true, a, TAU / 14), A[i % 2], [0, 3.4, -1.0]]); }
    p.push([box(1.3, 1.6, 0.1), 0x40201a, [0, 1.1, 1.78]], [cyl(0.05, 0.05, 1.5, 5), DARK, [0, 5.0, -1.0]], [box(0.9, 0.5, 0.05), 0xffc928, [0.45, 5.5, -1.0]]);
    for (let i = 0; i < 9; i++) { const a = -0.35 + i / 8 * (Math.PI + 0.7), x = Math.cos(a) * 4.5, z = Math.sin(a) * 4.5; p.push([cyl(0.05, 0.05, 2.2, 4), DARK, [x, 1.4, z]], [ico(0.2), [0xffe14d, 0xff6fae, 0x6fe0ff][i % 3], [x, 2.6, z], [0, 0, 0], 1, { glow: 1.5 }]); }
    for (let i = 0; i < 6; i++) { const b = i / 6 * TAU + 0.5, x = Math.cos(b) * 4.6, z = Math.sin(b) * 4.6, y = 7.4 + (i % 2) * 0.9; p.push([ball(1.15, 9, 7), [0xff6b6b, 0xffd43b, 0x4dabf7, 0xf783ac, 0x69db7c, 0xb197fc][i], [x, y, z], [0, 0, 0], [1, 1.2, 1]], [cyl(0.03, 0.03, y - 1.4, 3), DARK, [x, y / 2 - 0.4, z]]); }
    p.push([cyl(0.7, 0.8, 0.5, 10), 0x4c9be2, [-2.1, 0.6, 2.4]], [cyl(0.7, 0.8, 0.5, 10), 0xffc928, [2.1, 0.6, 2.4]]);
    const ballM = toy([[ball(0.7, 10, 7), 0xffc928, [0, 0, 0]], [new THREE.TorusGeometry(0.7, 0.09, 4, 14), 0xe2574c, [0, 0, 0]]]); ballM.position.set(0, 1.05, 3.1);
    g.add(toy(p), ballM); g.userData.ball = ballM; return g;
  },
  // a wall of water, curling at the top
  wave(w = 16) {
    const g = new THREE.PlaneGeometry(w, 1, 20, 7), P = g.attributes.position, c = new Float32Array(P.count * 3), prof = [[-2.6, -0.4], [-1.5, 0.7], [-0.7, 2.2], [-0.2, 3.7], [0.5, 4.6], [1.5, 4.7], [2.2, 4.0], [2.35, 3.3]];
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), k = Math.round((P.getY(i) + 0.5) * 7), e = Math.pow(Math.max(0, Math.cos(x / w * Math.PI * 0.98)), 0.4) * (k > 2 ? 0.92 + 0.12 * Math.sin(x * 1.9 + k) + 0.07 * Math.sin(x * 4.3) : 1); P.setXYZ(i, x, prof[k][1] * e, prof[k][0] - (1 - e) * 2.8 + (k > 4 ? Math.sin(x * 2.7) * 0.35 : 0)); _c.set([0x2c7fc0, 0x2f88c8, 0x3a9ad6, 0x4fb0e2, 0x74c8ee, 0xa8e0f6, 0xe6f8ff, 0xffffff][k]); c.set([_c.r, _c.g, _c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); m.castShadow = true; m.frustumCulled = false; return m;
  },
  meteor() { return toy([[ico(0.9, 0), 0x5b4a40, [0, 0, 0]], [cone(0.95, 3.4, 7), 0xff8a2e, [0, 1.7, 0], [0, 0, 0], 1, { glow: 1.5 }], [cone(0.55, 4.6, 6), 0xffe28a, [0, 2.0, 0], [0, 0, 0], 1, { glow: 1.5 }]]); },
  bird() {
    const g = new THREE.Group(), w = (s) => { const m = toy([[box(1.0, 0.05, 0.42), 0xffffff, [s * 0.5, 0, 0]], [box(0.35, 0.05, 0.3), 0x5a6472, [s * 1.1, 0, -0.03]]], false); g.add(m); return m; };
    g.add(toy([[ball(0.22, 7, 5), 0xffffff, [0, 0, 0], [0, 0, 0], [0.8, 0.8, 2]], [cone(0.07, 0.3, 4), 0xffa030, [0, 0.02, 0.55], [Math.PI / 2, 0, 0]]], false)); g.userData.wings = [w(1), w(-1)]; return g;
  },
  // りゅう: a long jade body that swims through the air behind its head
  dragon() {
    const g = new THREE.Group(), N = 46, STEP = 0.62;
    const tube = new Tube(N, 8, (k) => (k < 0.04 ? 0.62 : 0.95 * Math.pow(1 - k, 0.55) + 0.06) * (k < 0.12 ? 0.75 + k * 2 : 1), (k, q, i, j) => (j === 0 ? 0xff8a3c : j === 4 || j === 3 || j === 5 ? 0xffe3a1 : (i + j) % 2 ? 0x2fae7b : 0x269a6d), (i) => (i % 2 ? 1.9 : 0.95));
    const J = 0x2fae7b, head = toy([[ball(0.85, 8, 6), J, [0, 0.1, 0], [0, 0, 0], [0.95, 0.85, 1.1]], [box(0.95, 0.5, 1.35), J, [0, 0.05, 1.15]], [box(0.8, 0.14, 1.2), 0xffe3a1, [0, -0.42, 1.0], [0.28, 0, 0]], [box(0.6, 0.06, 0.9), 0xd8433a, [0, -0.27, 0.95], [0.2, 0, 0]], [ico(0.2), J, [0.28, 0.32, 1.75]], [ico(0.2), J, [-0.28, 0.32, 1.75]], [ico(0.25, 1), 0xfff8dc, [0.5, 0.5, 0.55]], [ico(0.25, 1), 0xfff8dc, [-0.5, 0.5, 0.55]], [ico(0.13), 0x201410, [0.56, 0.52, 0.76]], [ico(0.13), 0x201410, [-0.56, 0.52, 0.76]],
      [cone(0.16, 1.7, 5), 0xf3d9a0, [0.42, 1.2, -0.5], [-0.75, 0, -0.25]], [cone(0.16, 1.7, 5), 0xf3d9a0, [-0.42, 1.2, -0.5], [-0.75, 0, 0.25]], [cone(0.1, 0.7, 4), 0xf3d9a0, [0.72, 1.35, -0.35], [-0.2, 0, -0.9]], [cone(0.1, 0.7, 4), 0xf3d9a0, [-0.72, 1.35, -0.35], [-0.2, 0, 0.9]],
      ...[-2, -1, 0, 1, 2].map((i) => [cone(0.32, 1.5, 4), i % 2 ? 0xff8a3c : 0xe2574c, [i * 0.32, 0.45 - Math.abs(i) * 0.25, -0.95], [-1.9, 0, -i * 0.25]]), ...[-1, 1].flatMap((s) => [[cone(0.07, 2.4, 4), 0xffc928, [s * 1.1, 0.0, 1.5], [0.5, 0, s * 1.25]], [cone(0.07, 0.2, 4), 0xffffff, [s * 0.36, -0.24, 1.7], [Math.PI, 0, 0]]])]);
    const legs = [6, 7, 20, 21].map((i) => { const s = i % 2 ? 1 : -1, l = toy([[cyl(0.2, 0.14, 1.0, 5), J, [s * 0.35, -0.3, 0], [0, 0, s * 0.7]], [ico(0.24), 0xffe3a1, [s * 0.75, -0.65, 0.05]]]); l.userData = { i, s }; g.add(l); return l; });
    g.add(tube.mesh, head);
    const path = new THREE.CatmullRomCurve3([]), L = 240, pts = Array.from({ length: L + 1 }, () => new V3()); let len = 1;
    const at = (d, out) => { const f = clamp(d / len, 0, 1) * L, i = Math.min(L - 1, f | 0); return out.lerpVectors(pts[i], pts[i + 1], f - i); };
    return { g, head, get len() { return len; }, body: N * STEP,
      route(points) { path.points = points; path.updateArcLengths(); path.arcLengthDivisions = 300; for (let i = 0; i <= L; i++) path.getPointAt(i / L, pts[i]); len = path.getLength(); },
      pose(d, t) { // d: how far the head has come along the route
        for (let i = 0; i < N; i++) { const s = d - i * STEP; at(Math.max(0, s), tube.c[i]); if (s < 0) { P1.subVectors(pts[0], pts[4]).normalize(); tube.c[i].addScaledVector(P1, -s); } const w = Math.min(1, i / 8) * 0.55; tube.c[i].y += Math.sin(t * 4 - i * 0.42) * w; tube.c[i].x += Math.cos(t * 3 - i * 0.36) * w * 0.7; }
        tube.bend(); head.position.copy(tube.c[0]); P2.subVectors(tube.c[0], tube.c[2]).normalize().add(tube.c[0]); lookAlong(head, P2);
        for (const l of legs) { const c = tube.c[l.userData.i]; l.position.copy(c); P2.subVectors(tube.c[l.userData.i - 1], c).normalize().add(c); lookAlong(l, P2); l.rotateX(Math.sin(t * 5 + l.userData.i) * 0.5); }
      } };
  },
  // 空とぶ くじら: swims slowly through the sky
  whale() {
    const g = new THREE.Group(), N = 18, B = 0x3f79b5, R = (k) => (k < 0.5 ? 2.25 * Math.pow(Math.sin(Math.min(1, k * 2.6 + 0.13) * Math.PI / 2), 0.7) : 2.25 * Math.pow(Math.max(0, 1 - (k - 0.5) * 1.86), 0.85) + 0.22);
    const tube = new Tube(N, 12, R, (k, q, i, j) => { const u = Math.cos(j / 12 * TAU); return u < -0.45 ? (j % 2 ? 0xf6f2e6 : 0xdfe6ea) : u < -0.2 ? 0x6ea3d2 : (i * 7 + j * 3) % 11 === 0 ? 0x5a92c9 : B; });
    const fin = (s) => { const m = toy([[box(2.6, 0.18, 1.1), B, [s * 1.3, 0, 0], [0, s * 0.35, 0]], [box(2.4, 0.1, 0.9), 0xdfe6ea, [s * 1.25, -0.12, 0], [0, s * 0.35, 0]]]); g.add(m); return m; }, fins = [fin(1), fin(-1)];
    const tail = toy([[box(2.1, 0.2, 1.1), B, [0.95, 0, -0.5], [0, 0.55, 0]], [box(2.1, 0.2, 1.1), B, [-0.95, 0, -0.5], [0, -0.55, 0]]]);
    const face = toy([[ico(0.24, 1), 0x182430, [1.95, -0.3, 0]], [ico(0.24, 1), 0x182430, [-1.95, -0.3, 0]], [ico(0.09), 0xffffff, [2.12, -0.2, 0.1]], [ico(0.09), 0xffffff, [-2.12, -0.2, 0.1]], [cone(0.4, 0.4, 8), 0x2e5f92, [0, 2.15, -1.2], [0, 0, 0], [1, 0.4, 1]]]);
    g.add(tube.mesh, tail, face);
    return { g, len: 13, pose(t) { for (let i = 0; i < N; i++) { const k = i / (N - 1); tube.c[i].set(0, Math.sin(t * 1.5 - k * 2.4) * k * k * 1.9, 5.6 - k * 13); } tube.bend(); const e = tube.c[N - 1], q = tube.c[N - 3]; tail.position.copy(e); tail.rotation.x = Math.atan2(e.y - q.y, q.z - e.z) + Math.sin(t * 1.5 - 3.1) * 0.35; face.position.copy(tube.c[5]); fins.forEach((f, i) => { const s = i ? -1 : 1; f.position.set(s * 1.7, -1.1, tube.c[6].z); f.rotation.z = -s * (0.35 + Math.sin(t * 1.5) * 0.25); }); } };
  },
};
const windMat = new THREE.MeshLambertMaterial({ color: 0xd4dee6, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: 0.62 });
const LM = new THREE.Matrix4();
function lookAlong(o, target) { LM.lookAt(target, o.position, UP); o.quaternion.setFromRotationMatrix(LM); } // +z faces the target
