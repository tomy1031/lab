// js/gfx/shadow.js — a figure's own shadow: the same body once more, pressed flat onto the ground away from the sun.
// It darkens the ground only down to its own colour (blending by minimum), so arms and legs crossing, or two men side by side, do not
// add up. The ground is where he is going to stand: of someone still in the air, the shadow is there first.
import * as THREE from 'three';
export const SUN = { uSunDir: { value: new THREE.Vector3(0.6, 1, -0.5) }, uShade: { value: new THREE.Color(0x8ea0c4) }, uEdge: { value: 150 } };   // edge: how far the floor goes. All set by the world you are in (js/gfx/worlds.js)

export function shadowMat() {
  const u = { uGround: { value: 0 }, uFoot: { value: 0 }, uUp: { value: 1 }, uGone: { value: 0 } };   // height of the ground; of his feet; −1: he hangs under a ceiling; 1: nothing left of it
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, SUN);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uGround, uFoot, uUp; uniform vec3 uSunDir; varying float vH, vFar; varying vec2 vAt;')
      .replace('#include <project_vertex>', 'vec4 w = modelMatrix * vec4(transformed, 1.0); vH = max(0.0, (w.y - uFoot) * uUp); w.xz -= uSunDir.xz / uSunDir.y * vH; w.y = uGround + uUp * 0.006; vAt = w.xz; vec4 mvPosition = viewMatrix * w; vFar = -mvPosition.z; gl_Position = projectionMatrix * mvPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGone, uEdge; uniform vec3 uShade; varying float vH, vFar; varying vec2 vAt;')
      .replace('#include <color_fragment>', 'if (length(vAt) > uEdge) discard; diffuseColor.rgb = mix(uShade, vec3(1.0), clamp(max(uGone, vH * 0.2 + vFar * 0.022 - 0.06), 0.0, 1.0));');   // sharp and dark at the feet, paler toward the head and with distance
  };
  m.customProgramCacheKey = () => 'shadow'; m.userData.u = u; return m;
}
// the shadow of a mesh, skinned or not: the same geometry, the same bones, drawn once more
export function shadowOf(o, mat = shadowMat()) {
  const s = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, mat) : new THREE.Mesh(o.geometry, mat); if (o.isSkinnedMesh) s.bind(o.skeleton, o.bindMatrix);
  s.frustumCulled = false; s.renderOrder = -1; return s;
}
