// courses/bokor/stone.js — one material for everything built of stone, plaster, concrete and tiles. The models (tools/blender/
// courses/bokor/build.py) carry a tint with baked shade per corner and the number of a surface; the picture is laid on by position,
// measured from the foot of the building: a face's direction comes from differences between pixels, and far from the origin that is noise.
import * as THREE from 'three';
import { arrayTexture } from '../../track/kit/core.js';
import { patch } from '../../track/kit/index.js';
import { model } from '../../engine/assets.js';

const T = 'courses/bokor/';
export const stoneAssets = (...names) => [T + 'stone_c.webp', T + 'stone_n.webp', ...names.map((n) => `${T}${n}.glb`)];
// pierced rubble blocks scales concrete sandstone ruin render plaster paving carved planks — metres per picture
const SIZE = [0.86, 3.6, 3.4, 2.1, 5, 7, 7, 3.4, 4, 4.2, 1.5, 1.6];
// the surface with holes has to come first: arrayTexture() paints one cell over the other, only the first keeps its alpha
const GAIN = [1, 1.25, 1.4, 1, 1.15, 1.75, 1, 1, 1, 1.1, 1, 1]; // brightness: weathered stone still has to read against a bright sky
const CELL = [8, 1, 2, 3, 4, 5, 6, 7, 0, 9, 10, 11];

export function stoneMaterial(K, { side = THREE.FrontSide, wet = 0, world = true } = {}) {
  const fine = K.q0.fine, px = fine ? 512 : 256, cells = (s) => CELL.map((i) => ({ path: `${T}stone_${s}.webp`, x: (i % 4) * 512, y: Math.floor(i / 4) * 512, w: 512, h: 512 }));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side, envMapIntensity: 1 });
  patch(m, `bokor-stone|${fine}|${side}|${wet}|${world}`, {
    uniforms: { sC: { value: arrayTexture('bokor-c', cells('c'), px, true) }, sN: { value: arrayTexture('bokor-n', cells('n'), px, false) }, sS: { value: SIZE.concat([1, 1]) }, sG: { value: GAIN } },
    vertex: [['#include <common>', 'varying vec3 vSp;'], ['#include <begin_vertex>', world ? 'vSp = mat3(modelMatrix) * position;' : 'vSp = position;']],
    fragment: [
      ['#include <common>', `precision highp sampler2DArray; uniform sampler2DArray sC, sN; uniform float sS[14], sG[12]; varying vec3 vSp; vec3 sT, sB; vec3 sBump = vec3(0.0, 0.0, 1.0); float sRough = 0.92;`],
      ['#include <color_fragment>', /* glsl */`
        { vec3 dx = dFdx(vSp), dy = dFdy(vSp), n = normalize(cross(dx, dy)); int l = int(vColor.a * 16.0 + 0.5);
          sT = abs(n.y) > 0.96 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), n)); sB = cross(n, sT);
          vec3 tint = vColor.rgb * vColor.rgb;
          if (l < 12) {
            float s = 1.0 / sS[l]; vec3 uv = vec3(dot(vSp, sT) * s, -dot(vSp, sB) * s, float(l)); vec2 gx = vec2(dot(dx, sT), -dot(dx, sB)) * s, gy = vec2(dot(dy, sT), -dot(dy, sB)) * s;
            vec4 t = textureGrad(sC, uv, gx, gy); if (l == 0 && t.a < 0.42) discard;
            ${fine ? 'sBump = textureGrad(sN, uv, gx, gy).xyz * 2.0 - 1.0; vec3 far = textureGrad(sC, vec3(uv.yx * 0.19 + 0.31, float(l)), gx.yx * 0.19, gy.yx * 0.19).rgb; if (l != 3 && l != 0 && l != 10) t.rgb *= 0.72 + 0.56 * dot(far, vec3(0.34)) / (0.1 + dot(t.rgb, vec3(0.34)) * 0.85 + 0.08);' : ''}
            tint *= t.rgb * sG[l];
          } else sRough = l == 12 ? 0.18 : 0.62;
          diffuseColor.rgb *= tint; }`, true],
      ['#include <roughnessmap_fragment>', `float roughnessFactor = ${wet ? `mix(sRough, 0.22, ${wet.toFixed(2)})` : 'sRough'};`, true],
      ['#include <normal_fragment_maps>', fine ? 'normal = normalize(normal * max(sBump.z, 0.35) + (viewMatrix * vec4(sT * sBump.x + sB * sBump.y, 0.0)).xyz * 0.9);' : ''],
    ],
  });
  return m;
}

/** a mesh of a file under courses/bokor: its geometry, shared */
export const part = (file, node) => { let g = null; model(`${T}${file}.glb`).scene.traverse((o) => { if (o.isMesh && (o.name === node || o.parent?.name === node)) g = o; }); if (!g) throw new Error(`no ${node} in ${file}.glb`); return g; };

/** put a landmark: near model up to `reach` metres, the light one beyond. p: { x, y, z, ry, s } */
export function landmark(K, mat, file, p, { near = 'near', far = 'far', reach = 130, cast = true, name = file } = {}) {
  const lod = new THREE.LOD(); lod.name = `bokor-${name}`; lod.position.set(p.x, p.y, p.z); lod.rotation.y = p.ry || 0; lod.scale.setScalar(p.s || 1);
  const add = (node, d) => { const src = part(file, node), m = new THREE.Mesh(src.geometry, mat || src.material); m.castShadow = cast; m.receiveShadow = true; m.position.copy(src.position); m.quaternion.copy(src.quaternion); m.scale.copy(src.scale); lod.addLevel(m, d, 0.08); return m; };
  if (near) add(near, 0); if (far) add(far, near ? reach : 0);
  lod.updateMatrixWorld(true); const base = lod.levels.map((l) => l.distance); const q = () => { for (let i = 0; i < base.length; i++) lod.levels[i].distance = base[i] * (K.q.dist ?? 1); }; q(); const f = () => {}; f.quality = q; K.every(f);
  K.add(lod); return lod;
}
