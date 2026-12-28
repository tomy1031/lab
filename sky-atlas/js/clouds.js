// js/clouds.js — cumulus clouds: every cloud of a field is one batch of soft pictures turned toward you,
// drawn in a single call (four cloud shapes, white on top and blue-grey underneath, painted here).
import * as THREE from 'three';

let tex = null;
function cloudTex() {
  if (tex) return tex;
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S * 2;
  const x = c.getContext('2d');
  const puff = (px, py, r, rgb, a) => {
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(0.55, `rgba(${rgb},${a * 0.55})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  };
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * S, oy = (k >> 1) * S, heaps = [];
    for (let i = 0; i < 4 + k; i++) heaps.push([58 + ((i + 0.5) / (4 + k)) * 140 + (Math.random() - 0.5) * 18, 22 + Math.random() * 26 + 22 * Math.sin(((i + 0.5) / (4 + k)) * Math.PI)]);
    x.save();
    x.beginPath(); x.rect(ox + 2, oy + 2, S - 4, S - 4); x.clip();
    // a flat, shaded base, then the lit heads piled on it
    for (let i = 0; i < 26; i++) puff(ox + 46 + Math.random() * 164, oy + 150 + Math.random() * 14, 20 + Math.random() * 16, '186,199,217', 0.34);
    for (const [hx, hr] of heaps) {
      for (let i = 0; i < 9; i++) puff(ox + hx + (Math.random() - 0.5) * hr * 1.5, oy + 146 - Math.random() * hr * 1.25, hr * (0.5 + Math.random() * 0.45), '226,233,243', 0.34);
      for (let i = 0; i < 9; i++) puff(ox + hx + 4 + (Math.random() - 0.5) * hr * 1.3, oy + 138 - Math.random() * hr * 1.5, hr * (0.35 + Math.random() * 0.4), '255,255,255', 0.5);
    }
    x.restore();
  }
  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const QUAD = new THREE.PlaneGeometry(1, 1);

export class CloudBatch {
  // list: [{ x, y, z, w, h }] (metres). wrap > 0: a field of that size that repeats around you
  constructor(list, { wrap = 0, opacity = 1 } = {}) {
    const n = list.length;
    const g = new THREE.InstancedBufferGeometry();
    g.index = QUAD.index;
    g.setAttribute('position', QUAD.attributes.position);
    g.setAttribute('uv', QUAD.attributes.uv);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const size = new Float32Array(n * 3);
    list.forEach((c, i) => {
      this.pos.setXYZ(i, c.x, c.y, c.z);
      size.set([c.w * (i % 3 ? 1 : -1), c.h, i % 4], i * 3); // a negative width mirrors the shape
    });
    g.setAttribute('aPos', this.pos);
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3));
    g.instanceCount = n;
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uMap: { value: null }, uCam: { value: new THREE.Vector3() }, uWrap: { value: wrap }, uDrift: { value: 0 }, uOpacity: { value: opacity } }]);
    this.uniforms.uMap.value = cloudTex();
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, fog: true,
      vertexShader: /* glsl */ `
        attribute vec3 aPos, aSize;
        uniform vec3 uCam; uniform float uWrap, uDrift;
        varying vec2 vUv; varying float vA;
        #include <fog_pars_vertex>
        void main() {
          vec3 c = aPos;
          vA = 1.0;
          if (uWrap > 0.0) {
            c.x += uDrift;
            c.xz = uCam.xz + mod(c.xz - uCam.xz + uWrap * 0.5, uWrap) - uWrap * 0.5;
            vA = 1.0 - smoothstep(uWrap * 0.4, uWrap * 0.5, length(c.xz - uCam.xz));
          }
          vec3 to = uCam - c;
          float d = max(length(to), 1.0);
          to /= d;
          vec3 right = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-4, 0.0, 0.0)), up = cross(to, right);
          float w = abs(aSize.x);
          vA *= smoothstep(0.12, 0.7, d / w); // thins out as you fly into it
          vUv = (vec2(mod(aSize.z, 2.0), 1.0 - floor(aSize.z / 2.0)) + uv) * 0.5;
          vec4 mvPosition = viewMatrix * vec4(c + right * position.x * aSize.x + up * position.y * aSize.y, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uOpacity;
        varying vec2 vUv; varying float vA;
        #include <fog_pars_fragment>
        void main() {
          vec4 t = texture2D(uMap, vUv);
          t.a *= vA * uOpacity;
          if (t.a < 0.004) discard;
          gl_FragColor = t;
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }
  update(cam) { this.uniforms.uCam.value.copy(cam); }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
