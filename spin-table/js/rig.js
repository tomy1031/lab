// js/rig.js — figures made of simple solid parts, drawn in one call: every part belongs to one bone of a
// SkinnedMesh and is coloured by its vertices, so a whole person (or a hand with all its fingers) costs one mesh.
// Also the shapes the parts are made of.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _c = new THREE.Color();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

export class Parts {
  constructor() { this.bones = []; this.pos = []; this.nor = []; this.col = []; this.skin = []; this.idx = []; }
  bone(parent = null) {
    const b = new THREE.Bone();
    b.userData.i = this.bones.length;
    if (parent) { parent.add(b); b.userData.child = true; }
    this.bones.push(b);
    return b;
  }
  /** geometry in the bone's own frame; color: a hex or (x, y, z, out: Color) => void; at: a position or a Matrix4 */
  add(bone, geo, color, at = null, rot = null, scale = null) {
    if (at && at.isMatrix4) _m.copy(at);
    else _m.compose(at ? _v.fromArray(at) : _v.set(0, 0, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), scale ? _x.fromArray(scale) : ONE);
    _n.getNormalMatrix(_m);
    const P = geo.attributes.position, N = geo.attributes.normal, base = this.pos.length / 3, flip = _m.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i);
      if (typeof color === 'function') color(_v.x, _v.y, _v.z, _c); else _c.setHex(color);
      this.col.push(_c.r, _c.g, _c.b);
      _v.applyMatrix4(_m); this.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.nor.push(_v.x, _v.y, _v.z);
      this.skin.push(bone.userData.i, 0, 0, 0);
    }
    const I = geo.index, n = I ? I.count : P.count, at3 = (k) => base + (I ? I.getX(k) : k);
    for (let k = 0; k < n; k += 3) this.idx.push(at3(k), at3(flip ? k + 2 : k + 1), at3(flip ? k + 1 : k + 2));
    return this;
  }
  /** lift: how much of its own colour a part shows without light (keeps a face readable under lamps overhead) */
  build({ shadows = true, lift = 0, roughness = 0.72 } = {}) {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3, w = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) w[i * 4] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skin, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    g.setIndex(this.idx);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness });
    if (lift) mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${lift.toFixed(3)};`); };
    const mesh = new THREE.SkinnedMesh(g, mat);
    for (const b of this.bones) if (!b.userData.child) mesh.add(b);
    mesh.bind(new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.castShadow = shadows;
    return mesh;
  }
}

/** a bone whose part runs from its origin along +y for `len`: put it from p to q, its front (z) toward `front` */
export function limb(bone, p, q, len, front) {
  _y.subVectors(q, p);
  const L = _y.length() || 1e-6;
  _y.divideScalar(L);
  _z.copy(front).addScaledVector(_y, -front.dot(_y));
  if (_z.lengthSq() < 1e-6) _z.set(_y.y, -_y.x, 0);
  _z.normalize();
  _x.crossVectors(_y, _z);
  bone.position.copy(p);
  bone.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  bone.scale.set(1, L / len, 1);
}

// ── shapes ──
export const ball = (rx, ry = rx, rz = rx, s = 14) => new THREE.SphereGeometry(1, s, Math.max(6, Math.round(s * 0.7))).scale(rx, ry, rz);

/** a round body through rings [y, rx, rz = rx, x = 0, z = 0]; power 2 = ellipse, more = squarer */
export function loft(rings, seg = 14, power = 2) {
  const pos = [], idx = [], e = 2 / power;
  for (const [y, rx, rz = rx, ox = 0, oz = 0] of rings) {
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      pos.push(ox + Math.sign(s) * Math.abs(s) ** e * rx, y, oz + Math.sign(c) * Math.abs(c) ** e * rz);
    }
  }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) {
    const a = r * seg + i, b = r * seg + (i + 1) % seg;
    idx.push(a, b, a + seg, b, b + seg, a + seg);
  }
  const n = rings.length;
  for (const [r, f] of [[0, 0], [n - 1, 1]]) {
    const [y, , , x = 0, z = 0] = rings[r], c = pos.length / 3;
    pos.push(x, y, z);
    for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg; idx.push(...(f ? [a, b, c] : [b, a, c])); }
  }
  return geometry(pos, idx);
}
export function geometry(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** a box with rounded edges of radius r */
export function rbox(w, h, d, r, s = 3) {
  const g = new THREE.BoxGeometry(1, 1, 1, s * 2, s * 2, s * 2), P = g.attributes.position, N = g.attributes.normal;
  const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r;
  for (let i = 0; i < P.count; i++) {
    _v.fromBufferAttribute(P, i);
    const q = [_v.x, _v.y, _v.z].map((t) => Math.sign(t) * Math.min(1, Math.abs(t) * 2));
    const c = _x.set(q[0] * ix, q[1] * iy, q[2] * iz);
    const o = _y.set(q[0], q[1], q[2]).multiply(_z.set(Math.abs(q[0]) ** 3, Math.abs(q[1]) ** 3, Math.abs(q[2]) ** 3)).normalize();
    P.setXYZ(i, c.x + o.x * r, c.y + o.y * r, c.z + o.z * r);
    N.setXYZ(i, o.x, o.y, o.z);
  }
  return g;
}
/** a capsule from a to b */
export function capsule(a, b, r, seg = 8, cap = 3) {
  const d = _v.subVectors(b, a), L = d.length();
  const g = new THREE.CapsuleGeometry(r, L, cap, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L || 1)));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
/** a curved tube along an arc of radius R (in the xy plane, centred on the origin) from angle a0 to a1, with round ends */
export function arc(R, r, a0, a1, seg = 12) {
  const pts = [];
  for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0)); }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 6);
  const P = g.attributes.position, C = 7;             // pinch the ends shut
  for (let e = 0; e < 2; e++) for (let j = 0; j < C; j++) { const i = (e ? seg : 0) * C + j; _v.copy(pts[e ? seg : 0]); P.setXYZ(i, _v.x + (P.getX(i) - _v.x) * 0.35, _v.y + (P.getY(i) - _v.y) * 0.35, P.getZ(i) * 0.35); }
  return g;
}
