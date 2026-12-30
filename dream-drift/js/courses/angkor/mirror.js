// courses/angkor/mirror.js — the temple in its moat. Every mirrored thing is drawn a second time, upside down under the water. Its
// pixels take the depth of the spot of water where the ray meets the surface, so banks, lily pads and karts cover it and it never
// covers them. No second rendering of the scene: it costs one draw call per thing and works on every machine and in VR.
import * as THREE from 'three';
import { kitTexture, PATHS } from '../../track/kit/core.js';

const memo = new Map();
/** the same material, for the picture in the water. rect: [x, z, width, depth] of the pond */
function mirrored(K, mat, level, rect, strength) {
  const key = `${mat.uuid}|${level}|${rect}`; if (memo.has(key)) return memo.get(key);
  const m = mat.clone(), own = mat.onBeforeCompile, ck = mat.customProgramCacheKey();
  m.transparent = true; m.alphaToCoverage = false; m.defines = { ...mat.defines };
  m.onBeforeCompile = (sh, r) => {
    own.call(m, sh, r);
    Object.assign(sh.uniforms, { mLevel: { value: level }, mRect: { value: new THREE.Vector4(rect[0], rect[1], rect[2] / 2, rect[3] / 2) }, mWater: { value: kitTexture(PATHS.water, { srgb: false }) }, mTime: K.U.time, mK: { value: strength } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float mLevel; varying vec3 mW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          w = instanceMatrix * w;
        #endif
        mW = (modelMatrix * w).xyz; }`)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\n vFogRay.y = 2.0 * mLevel - mW.y - cameraPosition.y;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat4 projectionMatrix; uniform float mLevel, mTime, mK; uniform vec4 mRect; uniform sampler2D mWater; varying vec3 mW; float mA = 1.0;')
      .replace('#include <clipping_planes_fragment>', /* glsl */`#include <clipping_planes_fragment>
        { vec3 ray = mW - cameraPosition; float h = cameraPosition.y - mLevel, k = h / max(1e-4, cameraPosition.y - mW.y); // k: the share of the way at which the ray meets the water
          if (mW.y > mLevel || h < 0.05) discard;
          vec2 p = cameraPosition.xz + ray.xz * k; if (abs(p.x - mRect.x) > mRect.z || abs(p.y - mRect.y) > mRect.w) discard;
          float d = length(ray) * k, z = vViewPosition.z * k * (1.0 - 0.004 - 0.012 * (1.0 - clamp(vViewPosition.z / 700.0, 0.0, 1.0)));
          gl_FragDepth = clamp(0.5 - 0.5 * (projectionMatrix[2][2] - projectionMatrix[3][2] / z), 0.0, 1.0);
          vec2 n = texture2D(mWater, p * vec2(0.09, 0.09) + vec2(0.011, 0.007) * mTime).xy + texture2D(mWater, p.yx * 0.037 - vec2(0.006, 0.009) * mTime).xy - 1.0;
          float band = texture2D(mWater, p * 0.0085 + 0.002 * mTime).x;                                    // where a breath of wind roughens the water, the picture breaks
          mA = mK * clamp(0.42 + 1.1 * pow(1.0 - clamp(h / max(d, 0.01), 0.0, 1.0), 5.0), 0.0, 0.95) * (1.0 - smoothstep(0.52, 0.66, band) * 0.55) * (1.0 - 0.45 * smoothstep(0.05, 0.4, abs(n.x + n.y))); }`)
      .replace('#include <lights_physical_fragment>', '{ vec3 U = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; normal -= 2.0 * dot(normal, U) * U; }\n#include <lights_physical_fragment>')
      .replace('#include <opaque_fragment>', 'outgoingLight *= vec3(0.80, 0.82, 0.76); diffuseColor.a = mA;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => ck + '|mirror';
  memo.set(key, m); return m;
}

/** things: [{ geo, mat, at: [{ x, y, z, ry, s }] }] as they stand in the world */
export function mirror(K, { level, rect, strength = 1 }, things) {
  const o = new THREE.Object3D(), all = [], f = new THREE.Vector3(), [cx, cz, w, d] = rect, corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [cx + (i * w) / 2, cz + (j * d) / 2]);
  for (const { geo, mat, at } of things) { // (the neon lines bring a material of their own for the water)
    const wet = mat.userData.wet, m = new THREE.InstancedMesh(geo, wet ? wet(level, rect, strength, kitTexture(PATHS.water, { srgb: false })) : mirrored(K, mat, level, rect, strength), at.length);
    at.forEach((p, i) => { o.position.set(p.x, p.y || 0, p.z); o.rotation.set(0, p.ry || 0, 0); const s = p.s ?? 1; o.scale.set(...(Array.isArray(s) ? s : [s, s, s])); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.matrixAutoUpdate = false; m.matrix.makeScale(1, -1, 1).setPosition(0, 2 * level, 0); m.matrixWorldNeedsUpdate = true;
    m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = wet ? 1 : 0; m.name = 'in-the-water'; K.add(m); all.push(m);
  }
  K.every((dt, t, cam) => { // only for who stands near this water and looks at it
    const p = cam.position, near = Math.hypot(Math.max(Math.abs(p.x - cx) - w / 2, 0), Math.max(Math.abs(p.z - cz) - d / 2, 0)) < 90; if (cam.isPerspectiveCamera) f.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const on = near && (!cam.isPerspectiveCamera || corners.some(([x, z]) => (x - p.x) * f.x + (z - p.z) * f.z > 0)); for (const m of all) m.visible = on;
  });
}
