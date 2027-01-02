// courses/bokor/air.js — the weather of the lap. The haze of track/sky.js is one set of numbers for the whole world; here they
// follow the camera round the course: clear at the palace, inside a cloud before the temple, clear again for Lok Yeay Mao.
import * as THREE from 'three';
import { lookOf, light } from '../../track/sky.js';
import { lap, mix, clamp01 } from './place.js';

// how thick the cloud is that you drive through, 0 … 1
const CLOUD = lap([[0.0, 0.0], [0.385, 0], [0.415, 0.85], [0.445, 0.75], [0.475, 0.06], [0.56, 0.05], [0.6, 0], [0.915, 0], [0.945, 0.95], [0.972, 0.9], [0.993, 0.0]]);
// metres at which the clear air has swallowed everything: far over the gulf, nearer in the moist forest
const FAR = lap([[0, 2100], [0.2, 2400], [0.33, 2600], [0.4, 2100], [0.5, 1900], [0.6, 900], [0.75, 760], [0.84, 1100], [0.92, 1500], [0.99, 2100]]);

export function weather(ctx, course) {
  const { track, onUpdate } = ctx, look = lookOf(course), a = look.air, air = THREE.ShaderLib.standard.uniforms.ddAir.value, base = new Float32Array(air), white = light('#dfe7ec'), wet = light('#c3d1cf');
  let hint = -1, now = 0, far = a.far; const last = new THREE.Vector3(1e6, 0, 0), loc = {}, W = { cloud: 0 };
  onUpdate((dt, t, camera) => {
    const cut = camera.position.distanceToSquared(last) > 900; last.copy(camera.position); // the camera was cut to another place
    const L = track.locate(camera.position, cut ? -1 : hint, loc); hint = Math.abs(L.d) > 60 ? -1 : L.i;
    const f = L.prog / track.N, high = clamp01((camera.position.y - L.y - 7) / 9), c = CLOUD(f) * (1 - high * 0.85), s = 1 - Math.exp(-Math.min(dt, 0.1) * 2.2);
    if (cut) { now = c; far = mix(FAR(f), 2400, high); }
    now += (c - now) * s; far += (mix(FAR(f), 2400, high) - far) * s; W.cloud = now;
    const w = now * 0.97;
    for (const [o, k] of [[0, 1], [4, 1], [8, 0.92], [12, 0.8], [24, 1]]) for (let i = 0; i < 3; i++) air[o + i] = mix(base[o + i], mix(white[i], wet[i], 0.35), w * k);
    for (let i = 20; i < 23; i++) air[i] = base[i] * (1 - w * 0.6);
    const near = mix(a.near, 14, now), end = mix(far, 175, Math.sqrt(now)); air[28] = near; air[29] = 1 / (end - near);
  });
  return W;
}

/** cloud shadows that drift over the table: the direct light of every still thing gets patches of sun and shade.
 *  vFogRay and ddAir come from track/sky.js (the ray from the camera, and the air of the course with its clock). */
const SHADE = /* glsl */`#include <lights_fragment_end>
#ifdef USE_FOG
  { vec2 q = (cameraPosition.xz + vFogRay.xz) * 0.0135 + ddAir[9].w * vec2(0.036, 0.022);
    float n = sin(q.x + 1.7 * sin(q.y * 0.9)) * sin(q.y * 1.3 + 1.3 * sin(q.x * 0.7)) + 0.16 * sin(q.x * 3.1 + q.y * 2.3), k = mix(1.0, 0.3, smoothstep(0.12, 0.5, n));
    reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k; reflectedLight.indirectDiffuse *= 0.82 + 0.18 * k; }
#endif`;
export function sunPatches(scene) {
  const seen = new Set();
  scene.traverse((o) => { for (const m of [].concat(o.material || [])) {
    if (seen.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial) || m.fog === false) continue; seen.add(m);
    const cut = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', SHADE); };
    if (Object.getOwnPropertyDescriptor(m, 'onBeforeCompile')?.set) { m.onBeforeCompile = cut; m.customProgramCacheKey = () => '|patches'; } // the road takes additions by itself
    else {
      const before = m.onBeforeCompile, own = m.customProgramCacheKey, name = Object.hasOwn(m, 'onBeforeCompile') ? before.toString() : '';
      m.onBeforeCompile = function (s, r) { before.call(this, s, r); cut(s); }; m.customProgramCacheKey = function () { return own.call(this) + name + '|patches'; };
    }
    m.needsUpdate = true;
  } });
}
