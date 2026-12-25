// race/items/look.js — how items are drawn. The models come from assets/items/items.glb (tools/blender/items); every
// opaque one shares a single material: colours sit on the vertices, and a second attribute, pbr = roughness, metalness,
// glow, translucency, says how the surface answers to light. Drawing is immediate: put() adds one instance for this frame,
// so however many puddings lie on the road, a kind of item is one draw call, and none when there is nothing to see.
//   look.begin()   look.put('pudding', matrix)   look.at('rocket', pos, quat, scale)   look.end()
import * as THREE from 'three';
import { model } from '../../engine/assets.js';

export const ITEMS_GLB = 'items/items.glb';

// ---- geometry: unpack the quantized GLB into plain buffers in metres, colours to linear light. Once per page
let GEO = null;
function geometries() {
  if (GEO) return GEO;
  GEO = {};
  const scene = model(ITEMS_GLB).scene, v = new THREE.Vector3(), c = new THREE.Color();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const s = o.geometry, P = s.attributes.position, N = s.attributes.normal, C = s.attributes.color, B = s.attributes._pbr, n = P.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), pbr = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(pos, i * 3);
      v.fromBufferAttribute(N, i).normalize().toArray(nor, i * 3);
      c.setRGB(C.getX(i), C.getY(i), C.getZ(i), THREE.SRGBColorSpace).toArray(col, i * 3); // stored as sRGB numbers: 8 bits are enough that way
      for (let j = 0; j < 4; j++) pbr[i * 4 + j] = Math.round(B.getComponent(i, j) * 255);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(s.index.array) : new Uint16Array(s.index.array), 1));
    g.userData.shared = true;
    GEO[o.name] = g;
  });
  // the parts made here: the skin of a bubble, a contact shadow, the wave of the bell's sound
  const ball = new THREE.SphereGeometry(0.75, 32, 22), disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), wave = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 0, -0.5);
  Object.assign(GEO, { film: ball, blob: disc, wave });
  for (const k of ['film', 'blob', 'wave']) GEO[k].userData.shared = true;
  return GEO;
}

// ---- materials
const MATS = new Map(); // 'fine' | 'plain' → { toy, glass, film, wing, blob, wave }
const uTime = { value: 0 };
const VTX = (m, decl, body) => { m.vertexShader = m.vertexShader.replace('#include <common>', '#include <common>\n' + decl).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + body); };
const FRG = (m, decl, ...pairs) => { let s = m.fragmentShader.replace('#include <common>', '#include <common>\n' + decl); for (const [a, b] of pairs) s = s.replace(a, b); m.fragmentShader = s; };

function materials(fine) {
  const key = fine ? 'fine' : 'plain';
  if (MATS.has(key)) return MATS.get(key);
  const Std = fine ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial, S = {};

  // everything solid
  S.toy = new Std({ vertexColors: true, roughness: 1, metalness: 1, ...(fine ? { clearcoat: 1, clearcoatRoughness: 0.06 } : {}) });
  S.toy.onBeforeCompile = (m) => {
    VTX(m, 'attribute vec4 pbr; varying vec4 vPbr;', 'vPbr = pbr;');
    FRG(m, 'varying vec4 vPbr;',
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;'],
      // glow; light that wanders through jelly, cream and cloth and comes out softly, most at the rim; and a little lift
      // so that an item never sinks into the shade of a dark course
      ['#include <emissivemap_fragment>', `float nv_ = saturate(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += diffuseColor.rgb * (vPbr.z * 4.0 + vPbr.w * (0.10 + 0.34 * (1.0 - nv_) * (1.0 - nv_)) + 0.07 * (1.0 - vPbr.y));`],
      ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= (1.0 - vPbr.y) * smoothstep(0.62, 0.3, vPbr.x);\n#endif']);
  };

  // the glass of the item box: clear panes, bright rims, sky blue below turning to lilac above; both sides are drawn, the
  // far one first, so you look through a body and not at a skin. (pbr.z = 1 on the rims)
  S.glass = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.04, metalness: 0 });
  S.glass.onBeforeCompile = (m) => {
    m.uniforms.uT = uTime;
    VTX(m, 'attribute vec4 pbr; varying float vRim; varying vec3 vObj;', 'vRim = pbr.z; vObj = position;');
    FRG(m, 'varying float vRim; varying vec3 vObj; uniform float uT;',
      ['#include <emissivemap_fragment>', `vec3 V_ = normalize(vViewPosition); float f_ = 1.0 - abs(dot(normal, V_)); f_ *= f_;
        float h_ = clamp(vObj.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 tint = mix(vec3(0.05, 0.62, 1.0), vec3(0.60, 0.22, 1.0), smoothstep(0.0, 1.0, h_ + 0.25 * f_));
        // light running through the panes at a slant, as the view and the turning move them
        float s_ = vObj.y * 1.3 + vObj.x * 0.9 - vObj.z * 0.5 + (normal.x * 1.4 + V_.x * 2.0) + uT * 0.25;
        float streak = smoothstep(0.80, 0.97, sin(s_ * 3.1)) * 0.7 + smoothstep(0.90, 1.0, sin(s_ * 3.1 + 0.9)) * 0.5;
        float back_ = gl_FrontFacing ? 0.0 : 1.0, pane_ = 1.0 - vRim;
        diffuseColor.rgb = tint * 0.25;
        totalEmissiveRadiance = tint * (0.42 + 0.7 * f_ + 0.35 * back_) + vec3(0.85, 0.95, 1.0) * (vRim * (0.75 - 0.4 * back_) + streak * pane_ * (0.55 - 0.35 * back_));
        diffuseColor.a = mix(0.20 + 0.50 * f_ + 0.10 * back_ + streak * 0.35 * (1.0 - back_), 0.88 - 0.35 * back_, vRim);`],
      ['#include <opaque_fragment>', 'diffuseColor.a = saturate(diffuseColor.a + dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.45)));\n#include <opaque_fragment>']);
  };

  // soap film: clear in the middle, bands of colour towards the rim that swim over the ball as it rolls
  S.film = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.03, metalness: 0 });
  S.film.onBeforeCompile = (m) => {
    m.uniforms.uT = uTime;
    VTX(m, 'varying vec3 vObj;', 'vObj = position / 0.75;');
    FRG(m, `varying vec3 vObj; uniform float uT;
      float win_(vec3 n, vec2 c, vec2 r, float a) { vec2 p = n.xy - c; float s = sin(a), k = cos(a); p = vec2(k * p.x + s * p.y, k * p.y - s * p.x) / r; return smoothstep(1.0, 0.72, dot(p, p)); }`,
      ['#include <emissivemap_fragment>', `vec3 V_ = normalize(vViewPosition); float c_ = saturate(dot(normal, V_)), f_ = 1.0 - c_;
        float sw = sin(vObj.y * 3.6 + 1.3 * sin(vObj.x * 2.7 + uT * 1.1) + uT * 0.7) * 0.5 + sin(vObj.z * 4.3 - 1.1 * vObj.x + uT * 0.9) * 0.35;
        vec3 film = 0.5 + 0.5 * cos(6.2832 * (f_ * 1.25 + sw * 0.16 + vec3(0.52, 0.30, 0.08)));
        film = mix(vec3(0.16, 0.62, 1.0), film * film * 1.15, smoothstep(0.12, 0.75, f_ + 0.10 * sw));
        // the course's two windows, one large above, one small below: they stay put while the ball rolls
        float w_ = win_(normal, vec2(-0.40, 0.52), vec2(0.27, 0.15), 0.62) + 0.8 * win_(normal, vec2(0.46, -0.50), vec2(0.13, 0.07), 0.75);
        diffuseColor.rgb = film * 0.2;
        totalEmissiveRadiance = film * (0.55 + 0.75 * f_) + vec3(1.0) * w_ * 1.3 + vec3(0.9, 0.97, 1.0) * smoothstep(0.86, 0.99, f_) * 0.5;
        diffuseColor.a = saturate(0.20 + 0.72 * pow(f_, 1.5) + w_ * 0.9 + 0.10 * max(0.0, sw));`],
      ['#include <opaque_fragment>', 'diffuseColor.a = saturate(diffuseColor.a + dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.4)));\n#include <opaque_fragment>']);
  };

  S.wing = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.15, emissive: '#9fe8ff', emissiveIntensity: 0.35 });
  S.blob = new THREE.MeshBasicMaterial({ color: '#0a0618', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  S.blob.onBeforeCompile = (m) => { VTX(m, 'varying vec2 vP_;', 'vP_ = position.xz;'); FRG(m, 'varying vec2 vP_;', ['#include <map_fragment>', 'float r_ = dot(vP_, vP_); if (r_ > 1.0) discard; diffuseColor.a *= 0.5 * (1.0 - r_) * (1.0 - r_ * 0.4);']); };
  // the sound of the bell: an arch of light over the road, a bright front with ripples running after it and fading
  S.wave = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  S.wave.onBeforeCompile = (m) => {
    m.uniforms.uTime = uTime; VTX(m, 'varying vec2 vW_;', 'vW_ = uv;');
    FRG(m, 'varying vec2 vW_; uniform float uTime;', ['#include <map_fragment>', `float s_ = vW_.y, d_ = 1.0 - s_, r_ = abs(fract(d_ * 5.0 - uTime * 1.6) - 0.5) * 2.0;
      float front_ = smoothstep(0.965, 0.985, s_), ripple_ = smoothstep(0.72, 0.98, r_) * s_ * s_;
      diffuseColor.rgb = mix(vec3(1.5, 0.3, 0.75), vec3(2.0, 1.15, 0.16), s_ * s_) + vec3(1.2, 1.0, 0.6) * front_;
      diffuseColor.a = max(front_ * 0.95, ripple_ * 0.55 + 0.16 * s_ * s_) * smoothstep(0.0, 0.06, vW_.x) * smoothstep(1.0, 0.94, vW_.x);`]);
  };
  for (const [k, m] of Object.entries(S)) { m.userData.shared = true; m.customProgramCacheKey = () => 'dd-item-' + k + key; }
  MATS.set(key, S);
  return S;
}

const MAT_OF = { box_shell: 'glass', film: 'film', firefly_wing: 'wing', blob: 'blob', wave: 'wave' };
const ORDER = { blob: 1, box_shell: 3, film: 4, firefly_wing: 3, wave: 5 }; // see-through things after each other in a sensible order
const NO_SHADOW = new Set(['box_shell', 'film', 'firefly_wing', 'blob', 'wave', 'spark', 'flame', 'box_star']);

const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);

export class ItemLook {
  constructor(group, quality) {
    this.group = group; this.pools = new Map(); this.t = 0;
    this.fine = quality !== 'low' && quality !== 'vr';
    this.geo = geometries(); this.mats = materials(this.fine);
    // compile and upload everything while the course is being shown: nothing may stall in the middle of a race
    this.warm = 4; for (const name of Object.keys(this.geo)) this.pool(name);
  }

  setQuality(q) {
    const fine = q !== 'low' && q !== 'vr'; if (fine === this.fine) return;
    this.fine = fine; this.mats = materials(fine);
    for (const [name, p] of this.pools) p.mesh.material = this.mats[MAT_OF[name] || 'toy'];
  }

  pool(name, cap = 8) {
    let p = this.pools.get(name);
    if (p && p.cap >= cap) return p;
    if (!p) { p = { n: 0 }; this.pools.set(name, p); }
    const old = p.mesh, mesh = new THREE.InstancedMesh(this.geo[name], this.mats[MAT_OF[name] || 'toy'], cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.name = 'item-' + name;
    mesh.frustumCulled = false; mesh.castShadow = !NO_SHADOW.has(name); mesh.receiveShadow = false;
    mesh.renderOrder = ORDER[name] || 0;
    if (old) { mesh.instanceMatrix.array.set(old.instanceMatrix.array); this.group.remove(old); old.dispose(); }
    this.group.add(mesh); p.mesh = mesh; p.cap = cap;
    return p;
  }

  begin(dt) { this.t += dt; uTime.value = this.t; for (const p of this.pools.values()) p.n = 0; }
  put(name, matrix) {
    let p = this.pools.get(name);
    if (p.n >= p.cap) p = this.pool(name, p.cap * 2);
    matrix.toArray(p.mesh.instanceMatrix.array, p.n * 16); p.n++;
  }
  at(name, pos, quat, scale = 1) { this.put(name, _m.compose(pos, quat, typeof scale === 'number' ? _s.setScalar(scale) : scale)); }
  // a contact shadow of radius r on ground with normal n
  shade(x, y, z, n, r) { this.at('blob', _v.set(x, y + 0.05, z), _q.setFromUnitVectors(Y, n), _s.set(r, 1, r)); }
  end() {
    if (this.warm > 0) { this.warm--; _m.makeScale(0, 0, 0); for (const name of this.pools.keys()) this.put(name, _m); }
    for (const p of this.pools.values()) {
      p.mesh.count = p.n; p.mesh.visible = p.n > 0;
      if (p.n) { const a = p.mesh.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, p.n * 16); a.needsUpdate = true; }
    }
  }
  dispose() { for (const p of this.pools.values()) p.mesh.dispose(); this.pools.clear(); }
}
