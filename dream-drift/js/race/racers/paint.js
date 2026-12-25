// race/racers/paint.js — what the karts are made of. One material draws a whole kart in one call: car paint with
// flakes under a clear coat, chrome, satin metal, rubber, leather and lamps. What a spot is made of comes with each
// vertex of the model, in the attribute _mat = (roughness, metalness, clear coat, effect class / 8), written by
// tools/blender/karts; the texture carries colour, the normal map's blue channel the baked ambient occlusion. Vertex colours
// are stored as square roots (8 bits are too coarse for dark linear colours).
//
//   kartMaterial(map, normalMap) → material; material.userData.u: this kart's own uniforms
//     u.lamps  brightness per effect class [–, –, head, tail, accent, pipe, blink, soft (things that shine a little in the dark)]
//     u.look   (rainbow, ghost, flash, time): star-power colours, see-through, white flash, 0…1 each
//   glassMaterial(u) → the transparent parts, sharing those uniforms
//   setPaintQuality('high' | 'mid' | 'low' | 'vr')   clear coat and flakes only on high and mid
//   studioEnvironment(renderer) → a small photo studio as an environment map, for scenes without a sky (menus, portraits)
import * as THREE from 'three';

export const LAMP = { head: 2, tail: 3, accent: 4, pipe: 5, blink: 6, soft: 7 };
const RIM = new THREE.Color('#fff4ff');

let full = true;
const live = new Set(); // WeakRefs of the materials in use, to follow the quality
function applyQuality(m) {
  m.clearcoat = full ? 1 : 0; // three.js compiles the clear coat in only when it is above 0
  m.userData.flakes.value = full ? 1 : 0;
}
export function setPaintQuality(q) {
  const f = q === 'high' || q === 'mid';
  if (f === full) return;
  full = f;
  for (const r of live) { const m = r.deref(); if (m) { applyQuality(m); m.needsUpdate = true; } else live.delete(r); }
}

export const paintUniforms = () => ({
  lamps: { value: new Float32Array([0, 0, 1.5, 0.9, 1.6, 0.05, 1.6, 0.16]) },
  look: { value: new THREE.Vector4() },
});

const VERT_PARS = `#include <common>
attribute vec4 _mat; varying vec4 vMat; varying vec3 vSelf;`;
const VERT = `#include <begin_vertex>
vMat = _mat; vSelf = position;`;

const PARS = `#include <common>
uniform vec3 rimColor; uniform float rimK; uniform float flakes; uniform float uLamp[8]; uniform vec4 uLook;
varying vec4 vMat; varying vec3 vSelf;
vec3 kHue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
float kHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
// a fixed fine pattern on the screen: lets a solid object fade without sorting trouble
float kDither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

// tangent-space normal from two channels, ambient occlusion from the third
const NORMAL = `
vec3 kTex = texture2D(normalMap, vNormalMapUv).xyz;
float kAO = kTex.z;
int kFx = int(vMat.w * 8.0 + 0.5);
{ vec3 mapN; mapN.xy = (kTex.xy * 2.0 - 1.0) * normalScale; mapN.xy *= smoothstep(0.012, 0.045, length(mapN.xy)); // (the picture's own noise would show in the mirror finishes)
  mapN.z = sqrt(saturate(1.0 - dot(mapN.xy, mapN.xy)));
  normal = normalize(tbn * mapN); }
float kNV = saturate(dot(normal, normalize(vViewPosition)));
if (kFx == 1) {
  // candy paint: deeper and richer where the eye skims along it, and fine metal flakes close up (they fade out long
  // before they would be smaller than a pixel)
  float g = 1.0 - saturate(dot(nonPerturbedNormal, normalize(vViewPosition)));
  diffuseColor.rgb *= mix(vec3(1.0), clamp(diffuseColor.rgb * 1.5 + 0.10, 0.0, 1.0), g * g * 0.9);
  if (flakes > 0.0) {
    vec3 q = vSelf * FLAKE; vec3 w = fwidth(q); float near = 1.0 - smoothstep(0.35, 0.8, max(w.x, max(w.y, w.z)));
    if (near > 0.0) { vec3 c = floor(q); normal = normalize(normal + (vec3(kHash(c), kHash(c + 7.1), kHash(c + 13.7)) - 0.5) * 0.13 * near); }
  }
}`;

const AO = `
{ float direct = mix(1.0, kAO, 0.55);
  reflectedLight.indirectDiffuse *= kAO; reflectedLight.directDiffuse *= direct; reflectedLight.directSpecular *= direct;
  float so = saturate(pow(kNV + kAO, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + kAO);
  reflectedLight.indirectSpecular *= so;
  // polished metal: keep it silver or gold whatever stands around it
  reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, dot(reflectedLight.indirectSpecular, vec3(0.3, 0.5, 0.2)) * mix(vec3(1.0), diffuseColor.rgb / max(0.2, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))), 0.8) , 0.55 * vMat.y);
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= so; clearcoatSpecularDirect *= direct;
  #endif
}`;

const LOOK = `
{ float rf = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
  outgoingLight += rimColor * rimK * rf * rf * rf * kAO;
  if (uLook.x > 0.0) {
    vec3 c = kHue(uLook.w * 0.55 + vSelf.y * 0.35 + vSelf.z * 0.22);
    float l = dot(outgoingLight, vec3(0.35, 0.5, 0.15));
    outgoingLight = mix(outgoingLight, c * (0.35 + l * 1.1) + c * rf * 0.9 + l * l * 0.35, uLook.x * 0.82);
  }
  if (uLook.y > 0.0) {
    float f = pow(rf, 1.4);
    outgoingLight = mix(outgoingLight, outgoingLight * 0.35 + vec3(0.62, 0.82, 1.0) * (0.18 + f), uLook.y);
    if (kDither(gl_FragCoord.xy) > mix(1.0, 0.24 + 0.7 * f, uLook.y)) discard;
  }
  outgoingLight = mix(outgoingLight, vec3(1.25), uLook.z);
}
#include <opaque_fragment>`;

export function kartMaterial(map, normalMap, u = paintUniforms()) {
  const m = new THREE.MeshPhysicalMaterial({ map, normalMap, vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.07 });
  m.normalScale.set(1, -1); // glTF's pictures hang the other way up
  m.name = 'kart';
  m.userData.u = u; m.userData.flakes = { value: 1 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = { value: RIM }; sh.uniforms.rimK = { value: 0.16 }; sh.uniforms.flakes = m.userData.flakes;
    sh.uniforms.uLamp = u.lamps; sh.uniforms.uLook = u.look;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <begin_vertex>', VERT);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', PARS)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb * vColor.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <normal_fragment_maps>', NORMAL.replace('FLAKE', '420.0'))
      .replace('#include <emissivemap_fragment>', 'if (kFx > 1) totalEmissiveRadiance += diffuseColor.rgb * uLamp[kFx];')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= vMat.z;
        #else
          material.roughness = max(0.0525, mix(material.roughness, 0.26, vMat.z)); // without the coat: glossy paint
        #endif`)
      .replace('#include <aomap_fragment>', AO)
      .replace('#include <opaque_fragment>', LOOK);
  };
  m.customProgramCacheKey = () => 'dd-kart';
  applyQuality(m); live.add(new WeakRef(m));
  return m;
}

export function glassMaterial(u = paintUniforms()) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.name = 'kart-glass';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLook = u.look;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uLook;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb * vColor.rgb; diffuseColor.a = vColor.a;')
      // reflections are seen in full however clear the glass is, and the edges close up
      .replace('#include <opaque_fragment>', `{ float s = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)), f = 1.0 - saturate(abs(dot(normal, normalize(vViewPosition))));
        diffuseColor.a = clamp(mix(diffuseColor.a, 0.85, f * f * f) + s, 0.0, 1.0) * (1.0 - uLook.y * 0.6); outgoingLight = mix(outgoingLight, vec3(1.25), uLook.z); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dd-kart-glass';
  return m;
}

const studios = new WeakMap();
export function studioEnvironment(renderer) {
  if (studios.has(renderer)) return studios.get(renderer);
  const s = new THREE.Scene(), add = (c, k, w, h, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; void main(){ float y = normalize(d).y; vec3 c = mix(vec3(0.62,0.66,0.86), vec3(0.95,0.96,1.05), smoothstep(0.0, 0.9, y));
      c = mix(vec3(0.20,0.17,0.26), c, smoothstep(-0.16, 0.10, y)); gl_FragColor = vec4(c, 1.0); }` })));
  add('#ffffff', 9, 7, 3, [4, 9, 6]); add('#ffe9d0', 4, 3, 7, [-11, 4, 5]); add('#cfe2ff', 5, 9, 2, [0, 7, -10]); add('#ffffff', 3, 2, 8, [12, 3, -4]);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture;
  g.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  studios.set(renderer, t);
  return t;
}
