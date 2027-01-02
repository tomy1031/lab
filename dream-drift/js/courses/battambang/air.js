// courses/battambang/air.js — smoke and steam: puffs that rise from fires, drift with the wind and thin out. All of one call are one draw.
import * as THREE from 'three';

/** sources [{ x, y, z, size (m of a grown puff), rise (m), n (puffs), c, a (opacity) }]; rate: how fast they rise */
export function smoke(K, sources, { rate = 1 } = {}) {
  const at = [], prm = [], col = [], c = new THREE.Color();
  for (const s of sources) for (let i = 0; i < s.n; i++) { at.push(s.x, s.y, s.z); prm.push(i / s.n + (Math.sin(i * 91.7 + s.x) * 0.5 + 0.5) * (0.6 / s.n), s.size, s.rise, s.a); c.set(s.c); col.push(c.r, c.g, c.b, Math.sin(i * 37.1 + s.z) * 0.5 + 0.5); }
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), I = (a, k) => new THREE.InstancedBufferAttribute(new Float32Array(a), k);
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('aAt', I(at, 3)); g.setAttribute('aP', I(prm, 4)); g.setAttribute('aC', I(col, 4)); g.instanceCount = at.length / 3;
  const W = K.U.wind.value, m = new THREE.ShaderMaterial({
    uniforms: { time: K.U.time, rate: { value: rate }, wind: { value: new THREE.Vector2(W.x, W.y).normalize() }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) }, fog: true, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float time, rate; uniform vec2 wind; attribute vec3 aAt; attribute vec4 aP, aC; varying vec2 vUv; varying vec4 vC; varying float vS;
      #include <fog_pars_vertex>
      void main() {
        float t = fract(aP.x + time * rate * (0.9 / sqrt(aP.z * 9.0))), g = 0.25 + 0.75 * sqrt(t); vUv = uv; vS = aC.w;
        vec3 p = aAt + vec3(wind.x, 0.0, wind.y) * aP.z * 0.55 * t * t + vec3(sin(t * 7.0 + aC.w * 6.0), 0.0, cos(t * 6.0 + aC.w * 9.0)) * aP.y * 0.22 * t; p.y += aP.z * (1.0 - (1.0 - t) * (1.0 - t));
        float a = aC.w * 6.28 + t * 1.2, s = sin(a), c = cos(a); vec4 mvPosition = viewMatrix * vec4(p, 1.0); mvPosition.xy += mat2(c, s, -s, c) * position.xy * aP.y * g * (0.8 + 0.5 * aC.w);
        vC = vec4(aC.rgb, aP.w * smoothstep(0.0, 0.10, t) * (1.0 - t) * (1.0 - t * 0.4)); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec4 vC; varying float vS;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float n = sin(p.x * 5.0 + vS * 20.0) * sin(p.y * 4.3 + vS * 31.0) * 0.18, d = 1.0 - smoothstep(0.15, 0.98, length(p) + n); if (d < 0.01) discard;
        gl_FragColor = vec4(vC.rgb * (0.82 + 0.25 * vUv.y), vC.a * d);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = 'smoke'; return K.add(mesh);
}

/** the last mist of the night: wide, thin puffs that lie on still water; spots [[x, z]], y = level of the water */
export const mist = (K, spots, y, size = 8) => smoke(K, spots.map(([x, z]) => ({ x, y: y + 0.5, z, size, rise: 1.1, n: 2, c: '#eef2f2', a: 0.26 })), { rate: 0.12 });
