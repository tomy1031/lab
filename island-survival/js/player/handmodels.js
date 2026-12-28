// player/handmodels.js — your hands and the tools worth looking at closely, shared by the screen's view model
// (player/viewmodel.js) and the VR hands (vr/vrhands.js). Everything is one vertex-coloured mesh per thing.
//
// The grip frame is the one WebXR uses for a held rod: the rod runs along z with −z at the thumb end, the back of the
// right hand faces +x, the knuckles −y, the wrist +y. A tool that is built standing up (+y, blade towards −z) is turned
// into it by UP_TO_GRIP.
import * as THREE from 'three';
import { packGeometry } from '../world/pack.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const UP_TO_GRIP = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
export const HAND_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 });
export const TOOL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });

const paint = (color, flat = false) => new THREE.MeshStandardMaterial({ color, flatShading: flat });
const SKIN = paint('#d9a07a'), SKIN2 = paint('#c98d68'), NAIL = paint('#ecc4a6'), CLOTH = paint('#6e8a9a'), CLOTH2 = paint('#5d7686'), INSIDE = paint('#36434b');

function bone(g, a, b, r, mat = SKIN, seg = 7) {
  const d = b.clone().sub(a), l = d.length();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 3, seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  g.add(m); return m;
}

/** a right hand in the grip frame. curl 1 = a fist round a handle, 0.4 = at rest; point = the index finger straight;
 *  arm = where the forearm goes (forward, up): halfway behind and below for a hatchet, straight back for a spear;
 *  long < 1: a short sleeve (VR: your eyes are above the hand and would look into the end of a long one) */
function buildHand({ curl = 1, point = false, rod = 0.016, arm = [-0.72, -0.62], long = 1 } = {}) {
  const g = new THREE.Group();
  // written as (right, forward = towards the knuckles, up = towards the thumb) → grip frame
  const P = (r, f, u) => V(r, -f, -u);
  const fingers = [[0.034, 0.0135, 0.98], [0.0115, 0.014, 1.06], [-0.0115, 0.0132, 1], [-0.033, 0.0115, 0.84]];
  fingers.forEach(([u, r, l], i) => {
    const straight = point && i === 0, c = straight ? 0.06 : curl;
    // three bones; each turns a little more towards the palm side (−right) and back
    const k0 = P(0.03, 0.036, u), a0 = 0.35 + c * 0.95, a1 = a0 + 0.15 + c * 1.35, a2 = a1 + 0.1 + c * 0.85;
    const step = (p, a, len) => p.clone().add(P(-Math.sin(a) * len, Math.cos(a) * len, -0.004 * i * c));
    const s = (rod + r) / 0.03, L = straight ? 1 : 0.75 + 0.25 * s;
    const k1 = step(k0, a0, 0.036 * l * L), k2 = step(k1, a1, 0.027 * l * L), k3 = step(k2, a2, 0.019 * l * L);
    bone(g, k0, k1, r); bone(g, k1, k2, r * 0.94); bone(g, k2, k3, r * 0.86);
    bone(g, P(0.034, -0.045, u * 0.72), k0, r * 1.12, i % 2 ? SKIN : SKIN); // the back of the hand
    const nail = new THREE.Mesh(new THREE.SphereGeometry(r * 0.62, 5, 4), NAIL); nail.scale.set(1, 0.9, 1.1); nail.position.copy(k3).add(P(-r * 0.45, 0.002, 0)); g.add(nail);
  });
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), SKIN2); palm.scale.set(0.019, 0.045, 0.044); palm.position.copy(P(0.026, -0.008, 0)); g.add(palm);
  // the thumb lies over the first finger (or beside it at rest)
  const t0 = P(0.018, -0.046, 0.02), t1 = P(0.002 - 0.006 * curl, -0.03 + 0.008 * curl, 0.052), t2 = P(-0.02 * curl + 0.004, 0.004, 0.054 - 0.004 * curl), t3 = P(-0.026 * curl - 0.002, 0.026, 0.047);
  bone(g, t0, t1, 0.0155); bone(g, t1, t2, 0.0135); bone(g, t2, t3, 0.0115);
  {
    const w = P(0.03, -0.058 + arm[0] * 0.018, arm[1] * 0.024), at = (l) => w.clone().add(P(0.12 * l, arm[0] * l, arm[1] * l)), e = at(0.21 * long), far = at(0.29 * long);
    bone(g, P(0.03, -0.044, 0.002), w, 0.0265, SKIN, 9); bone(g, w, e, 0.029, SKIN, 9);
    const mid = w.clone().lerp(e, long < 1 ? 0.45 : 0.72), d = far.clone().sub(mid), fat = long < 1 ? 0.9 : 1;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044 * (long < 1 ? 0.84 : 1), 0.039 * fat, d.length(), 10, 1, long < 1), CLOTH); cuff.position.copy(mid).addScaledVector(d, 0.5); cuff.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); g.add(cuff);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.0415 * fat, 0.0415 * fat, 0.022, 10), CLOTH2); hem.position.copy(mid); hem.quaternion.copy(cuff.quaternion); g.add(hem);
    if (long < 1) { const end = new THREE.Mesh(new THREE.SphereGeometry(0.0366, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2), INSIDE); end.scale.y = 0.18; end.position.copy(far); end.quaternion.copy(cuff.quaternion); g.add(end); }
  }
  return packGeometry(g);
}

const cache = new Map();
/** side 1 = right, −1 = left (mirrored); pose: 'fist' | 'fwd' (a fist on something that points forward) | 'rest' | 'point' | 'palm' (flat) */
export function handGeometry(side = 1, pose = 'fist', vr = false) {
  const key = `${side}:${pose}:${vr}`;
  if (cache.has(key)) return cache.get(key);
  let g = buildHand({ ...(pose === 'fwd' ? { arm: [0.1, -1] } : pose === 'point' ? { curl: 0.95, point: true } : pose === 'rest' ? { curl: 0.36 } : pose === 'palm' ? { curl: -0.2, arm: [-0.86, -0.42] } : {}), long: vr ? 0.42 : 1 });
  if (side < 0) {
    g = g.clone();
    for (const k of ['position', 'normal']) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
    for (const a of Object.values(g.attributes)) { const v = a.array; for (let i = 0; i < v.length; i += 9) for (let q = 0; q < 3; q++) { const t = v[i + 3 + q]; v[i + 3 + q] = v[i + 6 + q]; v[i + 6 + q] = t; } } // keep the faces outwards
  }
  cache.set(key, g);
  return g;
}

// ------------------------------------------------------------------ tools (standing up, the grip at the origin, blade −z)
/** skin a list of cross-sections [{ z, y0, y1, t }] (a flat bar standing on edge) into triangles */
function loft(rows, color, edge) {
  const pos = [], col = [], c = new THREE.Color();
  const pt = (r, s, top) => [s * r.t, top ? r.y1 : r.y0, r.z];
  const quad = (a, b, d, e, k) => { for (const p of [a, b, d, a, d, e]) { pos.push(...p); c.set(k); col.push(c.r, c.g, c.b); } };
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1], k = i === rows.length - 2 && edge ? edge : a.c || color;
    quad(pt(a, 1, 0), pt(a, 1, 1), pt(b, 1, 1), pt(b, 1, 0), k);
    quad(pt(a, -1, 1), pt(a, -1, 0), pt(b, -1, 0), pt(b, -1, 1), k);
    quad(pt(a, 1, 1), pt(a, -1, 1), pt(b, -1, 1), pt(b, 1, 1), k);
    quad(pt(a, -1, 0), pt(a, 1, 0), pt(b, 1, 0), pt(b, -1, 0), k);
  }
  const s = rows[0], e = rows[rows.length - 1];
  quad(pt(s, -1, 0), pt(s, -1, 1), pt(s, 1, 1), pt(s, 1, 0), color); quad(pt(e, 1, 0), pt(e, 1, 1), pt(e, -1, 1), pt(e, -1, 0), edge || color);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
}
function handle(pts, r0, r1, color, squash = 1.35, seg = 8) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 1, seg, false), p = g.attributes.position, n = 10 + 1;
  const curve = new THREE.CatmullRomCurve3(pts);
  for (let i = 0; i < n; i++) { const c = curve.getPointAt(i / 10), r = r0 + (r1 - r0) * (i / 10); for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r * squash); } }
  g.computeVertexNormals();
  return new THREE.Mesh(g, paint(color));
}
const cap = (y, z, r, color) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 5), paint(color)); m.position.set(0, y, z); m.scale.set(0.85, 0.7, 1.3); return m; };
const wrapRope = (g, y, r, n, color = '#c9ad7a', z = 0) => { for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0042, 5, 10), paint(i % 2 ? color : '#b3966a')); t.rotation.x = Math.PI / 2 + (i % 2 ? 0.14 : -0.1); t.scale.set(1, 1.3, 1); t.position.set(0, y + i * 0.0078, z); g.add(t); } };

export const MODELS = {
  /** the hatchet you brought: hickory handle, a forged head with a ground edge */
  axe() {
    const g = new THREE.Group();
    g.add(handle([V(0, -0.095, 0.014), V(0, -0.06, 0.002), V(0, 0.06, -0.004), V(0, 0.2, 0.004), V(0, 0.315, 0)], 0.0145, 0.0125, '#a8713f'), cap(-0.098, 0.016, 0.0185, '#8f5c31'));
    const head = loft([
      { z: 0.036, y0: -0.024, y1: 0.022, t: 0.0125, c: '#4d5359' }, { z: 0.022, y0: -0.026, y1: 0.024, t: 0.0155, c: '#565d63' }, { z: -0.018, y0: -0.028, y1: 0.024, t: 0.0155, c: '#5c6369' },
      { z: -0.048, y0: -0.032, y1: 0.026, t: 0.0095, c: '#666e75' }, { z: -0.082, y0: -0.05, y1: 0.034, t: 0.0052, c: '#7b848b' }, { z: -0.104, y0: -0.062, y1: 0.041, t: 0.0004 },
    ], '#5c6369', '#dfe5ea');
    head.position.set(0, 0.292, 0); g.add(head, cap(0.32, 0, 0.012, '#b98350'));
    return g;
  },
  /** a stone blade in a split stick, bound with cord */
  stone_axe() {
    const g = new THREE.Group();
    g.add(handle([V(0, -0.1, 0.01), V(0.004, 0.02, 0), V(-0.003, 0.16, 0.004), V(0, 0.34, 0)], 0.015, 0.0145, '#8a6a42', 1.1, 7));
    const s = loft([{ z: 0.05, y0: -0.018, y1: 0.014, t: 0.012, c: '#6d6a64' }, { z: 0.02, y0: -0.028, y1: 0.024, t: 0.019, c: '#77736b' }, { z: -0.035, y0: -0.034, y1: 0.029, t: 0.017, c: '#6a665f' }, { z: -0.078, y0: -0.041, y1: 0.036, t: 0.0085, c: '#8b877e' }, { z: -0.098, y0: -0.03, y1: 0.03, t: 0.0008 }], '#6d6a64', '#b4b0a6');
    s.position.set(0, 0.285, 0); s.rotation.z = 0.05; g.add(s);
    wrapRope(g, 0.236, 0.019, 3); wrapRope(g, 0.316, 0.019, 3);
    const x = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0045, 5, 12), paint('#c9ad7a')); x.position.set(0, 0.286, 0.004); x.rotation.set(0.62, 0, 0); x.scale.set(0.6, 1, 1); g.add(x);
    const y = x.clone(); y.rotation.x = -0.62; g.add(y);
    return g;
  },
};
/** knives lie along −z already (blade forward, edge down) */
export function knifeModel(long = 1) {
  const g = new THREE.Group();
  const h = handle([V(0, 0, 0.062), V(0, -0.003, 0.02), V(0, 0.002, -0.03), V(0, 0, -0.055)], 0.0125, 0.0125, '#5d3b20', 1); h.scale.set(0.85, 1.25, 1); g.add(h);
  const L = 0.15 * long, b = loft([{ z: -0.056, y0: -0.015, y1: 0.013, t: 0.0035, c: '#8d959c' }, { z: -0.062 - L * 0.55, y0: -0.018 * Math.sqrt(long), y1: 0.013, t: 0.003, c: '#aeb6bd' }, { z: -0.062 - L * 0.8, y0: -0.012, y1: 0.012, t: 0.0024, c: '#c0c8ce' }, { z: -0.062 - L, y0: 0.006, y1: 0.009, t: 0.0005 }], '#aeb6bd', '#d3dade');
  g.add(b);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.044, 0.008), paint('#3c4147')); guard.position.z = -0.056; g.add(guard);
  return g;
}
