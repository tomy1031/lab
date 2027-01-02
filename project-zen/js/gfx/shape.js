// js/gfx/shape.js — two ways to make a solid with cut edges (it is the cut edge that catches the light and says "made", not "box"):
//   loft(sections): eight-cornered sections, one after another, closed at both ends
//   plate(outline, width, cut): an outline seen from the side, as thick as `width`, its rim cut
// Frame as everywhere: −Z forward, +Y up.
import * as THREE from 'three';

// a section: at [x, y, z], w wide, h high, corners cut by c; a: tilt about X (0: it faces along Z, π/2: along Y)
export function loft(secs) {
  const rings = secs.map(({ at: [X, Y, Z], w, h, c = Math.min(w, h) * 0.3, a = 0 }) => { const x = w / 2, y = h / 2, co = Math.cos(a), si = Math.sin(a); return [[x - c, y], [x, y - c], [x, c - y], [x - c, -y], [c - x, -y], [-x, c - y], [-x, y - c], [c - x, y]].map(([p, q]) => [X + p, Y + q * co, Z + q * si]); });
  const T = [], quad = (a, b, c, d) => T.push(a, b, c, a, c, d), cap = (r, at) => { for (let i = 0; i < 8; i++) T.push(at, r[i], r[(i + 1) % 8]); };
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < 8; i++) quad(rings[k - 1][i], rings[k][i], rings[k][(i + 1) % 8], rings[k - 1][(i + 1) % 8]);
  cap(rings[0], secs[0].at); const from = T.length; cap(rings.at(-1), secs.at(-1).at); for (let i = from; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];
  let vol = 0; for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i], T[i + 1], T[i + 2]]; vol += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  if (vol < 0) for (let i = 0; i < T.length; i += 3) [T[i + 1], T[i + 2]] = [T[i + 2], T[i + 1]];   // whichever way it was laid out, the outside is outside
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(T.flat()), 3)); g.computeVertexNormals(); return g;
}

// outline: [forward, up] points; holes: lists of the same; x: where its middle is
export function plate(pts, width, cut = 0.003, x = 0, holes = []) {
  const path = (P, l) => { l.forEach(([f, u], i) => P[i ? 'lineTo' : 'moveTo'](f, u)); return P; }, s = path(new THREE.Shape(), pts); for (const h of holes) s.holes.push(path(new THREE.Path(), h));
  const d = width - 2 * cut; return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: cut > 0, bevelThickness: cut, bevelSize: cut, bevelOffset: -cut, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -d / 2).rotateY(Math.PI / 2).translate(x, 0, 0);
}
