// js/gfx/common.js — small shared drawing helpers (browser only). Keep the look of glows the same everywhere.
import * as THREE from 'three';

let _glow = null;
/**
 * A soft round glow (white, alpha falling off to 0) for additive sprites / billboards — the game's "bloom".
 * One shared texture; do not dispose it.
 */
export function glowTexture() {
  if (_glow) return _glow;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.12, 'rgba(255,255,255,0.82)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.36)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.09)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  _glow = new THREE.CanvasTexture(c);
  _glow.colorSpace = THREE.SRGBColorSpace;
  return _glow;
}

/** Draw into a new canvas and get a texture. draw(ctx, w, h). */
export function canvasTexture(w, h, draw, { srgb = true, mipmaps = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = mipmaps;
  if (!mipmaps) t.minFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  return t;
}

/** An additive, depth-tested, non-depth-writing material for glows. */
export function additiveMaterial(params = {}) {
  return new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, ...params });
}

/** GLSL: hash / value noise / fbm. Paste into a shader with `${NOISE_GLSL}`. */
export const NOISE_GLSL = /* glsl */ `
float wfHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float wfHash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float wfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wfHash(i), wfHash(i + vec2(1.0, 0.0)), f.x), mix(wfHash(i + vec2(0.0, 1.0)), wfHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float wfNoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float n00 = mix(wfHash3(i), wfHash3(i + vec3(1.0, 0.0, 0.0)), f.x);
  float n10 = mix(wfHash3(i + vec3(0.0, 1.0, 0.0)), wfHash3(i + vec3(1.0, 1.0, 0.0)), f.x);
  float n01 = mix(wfHash3(i + vec3(0.0, 0.0, 1.0)), wfHash3(i + vec3(1.0, 0.0, 1.0)), f.x);
  float n11 = mix(wfHash3(i + vec3(0.0, 1.0, 1.0)), wfHash3(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(n00, n10, f.y), mix(n01, n11, f.y), f.z);
}
float wfFbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * wfNoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float wfFbm3(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * wfNoise3(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

/** GLSL: put at the very end of a ShaderMaterial's fragment main() so its colours match the built-in materials. */
export const OUTPUT_GLSL = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Dispose every geometry, material and texture under an object (skips the shared glow texture). */
export function disposeObject(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) {
      for (const k of Object.keys(m)) {
        const v = m[k];
        if (v && v.isTexture && v !== _glow) v.dispose();
      }
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture && u.value !== _glow) u.value.dispose();
      m.dispose();
    }
  });
}

/** 'high' on desktop GPUs, 'low' on standalone headsets (Quest). `setting` may force it. */
export function resolveQuality(setting = 'auto') {
  if (setting === 'high' || setting === 'low') return setting;
  const ua = (globalThis.navigator && navigator.userAgent) || '';
  return /OculusBrowser|Quest|Pico|Android|Mobile/i.test(ua) ? 'low' : 'high';
}
