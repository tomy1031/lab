// js/gfx/paving.js — what is under your feet. Half of what you see is ground, and ground without anything on it gives the eye no
// distance to hold on to: how far he still is, how fast you lean. Drawn by the floor's own material, in tones of its own colour:
// nothing more to draw, no texture, and every joint fades out before it gets too fine for the headset's pixels.
//   sand   枯山水: raked gravel, in rings round where you stand (you are the stone in it) and straight beyond. Each ridge is lit from one side
//   path   a paved way down the middle, the ground plain on both sides
//   slabs  a square grid (a platform, a roof)       dial   the stones of a clock face: rings, twelve to a turn
//   drift  wide facets of trodden snow
import * as THREE from 'three';
export const PAVE = { uKind: { value: 0 }, uSlab: { value: new THREE.Vector2(2, 2) }, uTone: { value: 0.05 }, uRim: { value: new THREE.Vector2(-1e3, 1e3) } };
const KIND = { none: 0, sand: 1, path: 2, slabs: 3, dial: 4, drift: 5 };
// kind, the size of a stone (across, along), how much the stones differ, from where to where (z) it goes
export function pave([kind, x = 2, y = 2, tone = 0.05, z0 = -1e3, z1 = 1e3] = ['none']) { PAVE.uKind.value = KIND[kind]; PAVE.uSlab.value.set(x, y); PAVE.uTone.value = tone; PAVE.uRim.value.set(z0, z1); }

const HEAD = `
varying vec2 vPv; uniform int uKind; uniform vec2 uSlab, uRim; uniform float uTone; uniform vec3 uSunDir;
float pvR(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
// one stone: which it is (c), where on it (f, 0 … 1), how big (s, metres), how big a pixel is there (w, metres) → light or dark
float pvStone(vec2 c, vec2 f, vec2 s, vec2 w) {
  vec2 e = min(f, 1.0 - f) * s, a = max(vec2(0.014), w), j = (1.0 - smoothstep(a * 0.5, a * 1.5, e)) * (0.014 / a);
  float far = 1.0 - smoothstep(0.12, 0.5, max(w.x / s.x, w.y / s.y));
  return ((pvR(c) - 0.8) * uTone + (f.x - f.y) * uTone * 0.22) * far - min(2.0 * uTone, 0.38) * max(j.x, j.y);
}
// raked: q metres across the ridges, n the way across them
float pvRake(float q, vec2 n, float w) { float k = fract(q / uSlab.x), side = smoothstep(0.0, 0.16, k) - smoothstep(0.5, 0.66, k); return (side * 2.0 - 1.4) * (0.25 + 0.75 * dot(n, normalize(uSunDir.xz))) * uTone * (1.0 - smoothstep(0.16, 0.42, w / uSlab.x)); }
float paving(vec2 p) {
  vec2 w = fwidth(p); float r = length(p), wr = fwidth(r);
  if (uKind == 0 || p.y < uRim.x || p.y > uRim.y) return 1.0;
  if (uKind == 1) { float R = uSlab.y, in_ = smoothstep(R + 0.03, R - 0.03, r); return 1.0 + mix(pvRake(p.x, vec2(1.0, 0.0), w.x), pvRake(r, p / max(r, 0.001), wr), in_); }
  if (uKind == 4) {
    float ring = floor(r / uSlab.x), n = ring < 3.0 ? 12.0 : 24.0, a = atan(p.x, -p.y) / 6.2831853 * n + 0.5 * mod(ring, 2.0), arc = 6.2831853 * r / n;
    return 1.0 + pvStone(vec2(floor(a), ring + 7.0), vec2(fract(a), fract(r / uSlab.x)), vec2(arc, uSlab.x), vec2(max(w.x, w.y)));
  }
  if (uKind == 5) { vec2 q = p / uSlab.x, k = floor(q + dot(q, vec2(0.36603))), d = q - k + dot(k, vec2(0.21132)); float up = step(d.y, d.x); vec2 g = fwidth(q); return 1.0 + (pvR(k + up * 17.0) - 0.8) * uTone * (1.0 - smoothstep(0.2, 0.7, max(g.x, g.y))); }
  vec2 s = uSlab; if (uKind == 3) p += 0.5 * s;   // you stand in the middle of a stone
  vec2 c = floor(p / s); if (uKind == 2) { c.y = floor(p.y / s.y); p.x += mod(c.y, 2.0) * 0.5 * s.x; c.x = floor(p.x / s.x); }
  float k = pvStone(c, fract(p / s), s, w);
  if (uKind == 2) { float half_ = 2.0 * s.x, edge = abs(vPv.x) - half_, a = max(0.05, w.x); k = mix(k, 0.0, smoothstep(-a, a, edge)) - 1.4 * uTone * (1.0 - smoothstep(a * 0.6, a * 1.6, abs(edge))) * min(1.0, 0.05 / a); }
  return 1.0 + k;
}
`;
// for tinted() / lit(): the floor's material
export const paved = (sun) => { const f = (sh) => {
  Object.assign(sh.uniforms, PAVE, { uSunDir: sun });
  sh.vertexShader = 'varying vec2 vPv;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPv = (modelMatrix * vec4(transformed, 1.0)).xz;');
  sh.fragmentShader = HEAD + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= paving(vPv);');
}; f.key = 'paved'; return f; };
