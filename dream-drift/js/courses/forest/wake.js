// courses/forest/wake.js — the forest answers. A strip of 256 texels along the lap remembers where karts have just passed:
//   r  light still glowing there (jumps up under a kart, fades in about three seconds)      g  seconds since the last kart / 8
// Mushrooms, lotus lamps, spirits, fireflies and spores read it in their vertex shader with the lap fraction of their own place, so
// a wave of light follows the race, for the price of one tiny texture a frame.
import * as THREE from 'three';
import { solidMaterial } from '../../track/kit/index.js';

const N = 256, HOLD = 2.6, AGE = 8;
export const WAKE_GLSL = /* glsl */`uniform sampler2D fWake; vec2 wakeAt(float lap) { vec2 w = texture2D(fWake, vec2(lap, 0.5)).rg; return vec2(w.r, w.g * ${AGE.toFixed(1)}); }`;

export function makeWake(ctx) {
  const e = new Float32Array(N), age = new Float32Array(N).fill(AGE), px = new Uint8Array(N * 4), tex = new THREE.DataTexture(px, N, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  let race = null; ctx.addHazard({ step(dt, r) { race = r; } }); // (not a hazard: this is how a course gets to know the race)
  const put = (i, v) => { i = (i + N) % N; if (v > e[i]) e[i] = v; if (v > 0.5) age[i] = 0; };
  ctx.onUpdate((dt) => {
    const f = Math.exp(-Math.min(dt, 0.1) / HOLD); for (let i = 0; i < N; i++) { e[i] *= f; age[i] = Math.min(AGE, age[i] + dt); }
    if (race) for (const k of race.karts) { const q = (((k.prog / ctx.track.N) % 1) + 1) % 1 * N, i = Math.round(q); put(i, 1); put(i + 1, 0.9); put(i - 1, 1); put(i + 2, 0.45); }
    for (let i = 0; i < N; i++) { px[i * 4] = e[i] * 255; px[i * 4 + 1] = (age[i] / AGE) * 255; } tex.needsUpdate = true;
  });
  return { tex, uniform: { value: tex } };
}

/** the kit's solid material whose light parts answer the wake. rest: how bright they are asleep, gain: what a passing kart adds;
 *  move: GLSL that may change `transformed` (has w = light and seconds, aLap = [lap fraction, own random number], kTime). Needs attrs LAP */
export function waking(K, wake, name, { rest = 0.55, gain = 1.3, glow = 1.25, move = '', light = 0 } = {}) {
  const id = 'wake|' + name; if (K.mats.has(id)) return K.mats.get(id);
  const base = solidMaterial(K, { tri: true, glow, detail: 1.5 }), m = base.clone(), made = base.onBeforeCompile, key = base.customProgramCacheKey();
  m.defines = { ...base.defines };
  m.onBeforeCompile = (sh, r) => {
    made.call(m, sh, r); sh.uniforms.fWake = wake.uniform;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aLap; varying float vWake;\n#ifndef KIT_SWAY\nuniform float kTime;\n#endif\n${WAKE_GLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{ vec2 w = wakeAt(aLap.x); vWake = w.x; ${move} }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWake;')
      .replace('* 3.0 * kGlowS;', `* 3.0 * kGlowS * (${rest.toFixed(3)} + ${gain.toFixed(3)} * vWake); totalEmissiveRadiance += vColor.rgb * vWake * ${light.toFixed(3)};`);
  };
  m.customProgramCacheKey = () => key + id; K.mats.set(id, m); return m;
}
let salt = 0;
export const LAP = { aLap: { size: 2, get: (it) => [it.lap ?? 0, it.rnd ?? (Math.sin(++salt * 91.7) * 0.5 + 0.5)] } };
