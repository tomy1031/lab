// track/road/letters.js — solid capital letters for gates and boards (assets/kit/road/letters.glb, made by
// tools/blender/road/letters.py). word('BOKOR', { face, side }) → a template for sweep.js: height 1, centred on x, standing on
// y = 0, facing +z; null while the file is not loaded.
import * as THREE from 'three';
import { has, model as asset } from '../../engine/assets.js';

export const LETTER_FILE = 'kit/road/letters.glb';
const NAME = { '!': 'bang', '-': 'dash', '.': 'dot', '&': 'amp', "'": 'apos' };
const glyphs = new Map();

function glyph(ch) {
  const name = NAME[ch] || ch;
  if (glyphs.has(name)) return glyphs.get(name);
  let mesh = null; asset(LETTER_FILE).scene.traverse((o) => { if (o.isMesh && o.name === name) mesh = o; });
  let out = null;
  if (mesh) {
    mesh.updateWorldMatrix(true, false);
    const G = mesh.geometry, P = G.attributes.position, N = G.attributes.normal, v = new THREE.Vector3(), n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), q = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); pos.set([v.x, v.y, v.z], i * 3); lo = Math.min(lo, v.x); hi = Math.max(hi, v.x);
      v.fromBufferAttribute(N, i).applyMatrix3(q).normalize(); nor.set([v.x, v.y, v.z], i * 3);
    }
    const front = [], rest = [], I = G.index.array;                    // the flat face and the edges get their own colour
    for (let i = 0; i < I.length; i += 3) (nor[I[i] * 3 + 2] + nor[I[i + 1] * 3 + 2] + nor[I[i + 2] * 3 + 2] > 2.85 ? front : rest).push(I[i], I[i + 1], I[i + 2]);
    out = { pos, nor, n, front, rest, w: hi - lo };
  }
  glyphs.set(name, out);
  return out;
}

export const lettersReady = () => has(LETTER_FILE);
export function word(text, { face, side, gap = 0.1, space = 0.42 }) {
  if (!lettersReady()) return null;
  const list = [...text.toUpperCase()].map((c) => (c === ' ' ? { w: space, none: true } : glyph(c))).filter(Boolean);
  let x = -(list.reduce((a, q) => a + q.w + gap, 0) - gap) / 2; const width = -x * 2, out = [];
  for (const q of list) {
    if (!q.none) {
      const pos = q.pos.slice(); for (let i = 0; i < pos.length; i += 3) pos[i] += x + q.w / 2;
      out.push({ pos, nor: q.nor, n: q.n, idx: q.front, s: [face] }, { pos, nor: q.nor, n: q.n, idx: q.rest, s: [side] });
    }
    x += q.w + gap;
  }
  out.width = width;
  return out;
}
