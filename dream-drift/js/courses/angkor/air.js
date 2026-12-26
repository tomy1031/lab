// courses/angkor/air.js — the morning air: mist over the moat and between the trunks, smoke of a cooking fire, slanting light under
// the trees, falling leaves. Each kind is one draw call.
import * as THREE from 'three';

const quad = (attrs, n) => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s)); g.instanceCount = n; return g; };
const fogged = (u) => ({ ...u, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) });
const show = (K, g, m, name, order = 3) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.name = name; return K.add(mesh); };
const rnd = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** banks of mist and columns of smoke. list: [{ x, y, z, w, h (metres), a (thickness), rise (metres: smoke; 0: mist that only drifts), n, c }] */
export function puffs(K, list, sun) {
  const at = [], p = [], s = [], c = [], k = new THREE.Color();
  for (const o of list) for (let i = 0; i < (o.n || 1); i++) { at.push(o.x, o.y, o.z); s.push(o.w, o.h, o.rise || 0, o.a); p.push((i + rnd(at.length, 1) * 0.6) / (o.n || 1), rnd(at.length, 2)); k.set(o.c || '#d9d3cc'); c.push(k.r, k.g, k.b); }
  const W = K.U.wind.value, m = new THREE.ShaderMaterial({
    uniforms: fogged({ time: K.U.time, wind: { value: new THREE.Vector2(W.x, W.y).normalize() }, sun: { value: new THREE.Vector3(...sun).normalize() } }), fog: true, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float time; uniform vec2 wind; attribute vec3 aAt, aC; attribute vec2 aP; attribute vec4 aS; varying vec2 vUv; varying vec4 vC; varying float vS; varying vec3 vRay;
      #include <fog_pars_vertex>
      void main() {
        bool smoke = aS.z > 0.0; float t = fract(aP.x + time * (smoke ? 0.9 / sqrt(aS.z * 9.0) : 0.018)); vUv = uv; vS = aP.y; vec3 p = aAt; vec2 sz = aS.xy; float a;
        if (smoke) { p += vec3(wind.x, 0.0, wind.y) * aS.z * 0.5 * t * t + vec3(sin(t * 7.0 + vS * 6.0), 0.0, cos(t * 6.0 + vS * 9.0)) * aS.x * 0.2 * t; p.y += aS.z * (1.0 - (1.0 - t) * (1.0 - t)); sz *= 0.25 + 0.75 * sqrt(t); a = smoothstep(0.0, 0.1, t) * (1.0 - t); }
        else { p.xz += wind * (t - 0.5) * 22.0; a = sin(t * 3.1416); }
        vec4 mvPosition = viewMatrix * vec4(p, 1.0); vec3 up = smoke ? vec3(0.0, 1.0, 0.0) : (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; float r = smoke ? vS * 6.28 + t : 0.0, cs = cos(r), sn = sin(r); vec2 q = mat2(cs, sn, -sn, cs) * position.xy * sz;
        mvPosition.xyz += vec3(q.x, 0.0, 0.0) + up * q.y; float d = -mvPosition.z; a *= smoothstep(smoke ? 1.5 : 7.0, smoke ? 5.0 : 26.0, d); // never a white wall in front of the driver
        vRay = p - cameraPosition; vC = vec4(aC, aS.w * a); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 sun; uniform float time; varying vec2 vUv; varying vec4 vC; varying float vS; varying vec3 vRay;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float n = sin(p.x * 5.0 + vS * 20.0) * sin(p.y * 4.3 + vS * 31.0) * 0.16 + sin(p.x * 11.0 - vS * 9.0) * sin(p.y * 9.0 + vS * 17.0) * 0.07, d = 1.0 - smoothstep(0.1, 0.96, length(p) + n); if (d < 0.01) discard;
        float into = pow(max(0.0, dot(normalize(vRay), sun)), 5.0);
        gl_FragColor = vec4(mix(vC.rgb * vec3(0.78, 0.82, 0.92), vC.rgb * vec3(1.35, 1.10, 0.80), 0.35 + 0.65 * into), vC.a * d);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return show(K, quad({ aAt: [at, 3], aP: [p, 2], aS: [s, 4], aC: [c, 3] }, at.length / 3), m, 'mist');
}

/** slanting shafts of sun between the trees. spots: [{ x, y, z (foot), l (length), w, a }]; dir: towards the sun */
export function shafts(K, spots, dir, color = '#ffd49a') {
  const at = [], s = []; spots.forEach((o, i) => { at.push(o.x, o.y, o.z); s.push(o.l, o.w, o.a ?? 0.1, rnd(i, 3)); });
  const m = new THREE.ShaderMaterial({
    uniforms: { time: K.U.time, dir: { value: new THREE.Vector3(...dir).normalize() }, col: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform vec3 dir; uniform float time; attribute vec3 aAt; attribute vec4 aS; varying vec2 vUv; varying float vA;
      void main() {
        vec3 mid = aAt + dir * aS.x * 0.5, v = normalize(mid - cameraPosition), side = normalize(cross(dir, v)); vUv = uv;
        vec3 p = aAt + dir * aS.x * uv.y + side * position.x * aS.y * (0.75 + 0.25 * uv.y); float d = length(p - cameraPosition);
        vA = aS.z * smoothstep(3.0, 14.0, d) * (1.0 - smoothstep(110.0, 170.0, d)) * (0.75 + 0.25 * sin(time * 0.35 + aS.w * 40.0)) * (0.5 + 0.8 * pow(max(0.0, dot(v, dir)), 2.0)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 col; varying vec2 vUv; varying float vA;
      void main() { float x = vUv.x * 2.0 - 1.0, e = (1.0 - x * x) * (0.72 + 0.28 * sin(vUv.x * 23.0)), y = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        gl_FragColor = vec4(col * vA * e * y, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return show(K, quad({ aAt: [at, 3], aS: [s, 4] }, spots.length), m, 'light-shafts', 4);
}

/** leaves that keep falling. spots: [{ x, y, z }] on the ground; top: height they start from */
export function leaves(K, spots, { top = 13, colors = ['#c9a23c', '#a8742e', '#8a9a3c', '#d8bc5a'] } = {}) {
  const at = [], s = [], c = [], k = new THREE.Color(); spots.forEach((o, i) => { at.push(o.x, o.y, o.z); s.push(rnd(i, 4), 0.55 + rnd(i, 5) * 0.6, 0.10 + rnd(i, 6) * 0.09, rnd(i, 7)); k.set(colors[i % colors.length]); c.push(k.r, k.g, k.b); });
  const m = new THREE.ShaderMaterial({
    uniforms: fogged({ time: K.U.time, top: { value: top } }), fog: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float time, top; attribute vec3 aAt, aC; attribute vec4 aS; varying vec2 vUv; varying vec3 vC;
      #include <fog_pars_vertex>
      void main() {
        float t = fract(aS.x + time * aS.y / top), w = time * (1.4 + aS.w) + aS.w * 50.0; vec3 p = aAt + vec3(sin(w) * 0.8 + t * 2.5, top * (1.0 - t), cos(w * 0.8) * 0.7 + t * 3.0);
        vec3 n = normalize(vec3(sin(w * 1.3), 1.2 + cos(w), cos(w * 1.1))), a = normalize(cross(n, vec3(0.3, 0.1, 1.0))), b = cross(n, a); p += (a * position.x + b * position.y * 1.7) * aS.z;
        vUv = uv; vC = aC * (0.55 + 0.75 * abs(n.x)); vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vC;
      #include <common>
      #include <fog_pars_fragment>
      void main() { vec2 p = vUv * 2.0 - 1.0; if (abs(p.x) > (1.0 - p.y * p.y) * 0.95) discard; gl_FragColor = vec4(vC, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return show(K, quad({ aAt: [at, 3], aS: [s, 4], aC: [c, 3] }, spots.length), m, 'leaves', 0);
}
