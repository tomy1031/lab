// courses/angkor/neon/edges.js — the night version: every monument is drawn round with tubes of light. The lines are found in the models
// themselves: an edge glows where two faces meet at a sharp angle. A line is a ribbon that turns towards the eye, so it is an ordinary
// geometry: it can be placed many times, change with the distance, and stand on its head in the water like the stone it belongs to.
import * as THREE from 'three';

/** pieces of line [[x, y, z], [x, y, z]] as ribbons for tubes() */
export function ribbons(list) {
  const pos = [], end = [], side = [], idx = [];
  for (const [a, b] of list) { const o = pos.length / 3; pos.push(...a, ...a, ...b, ...b); end.push(...b, ...b, ...a, ...a); side.push(-1, 0, 1, 0, 1, 1, -1, 1); idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aEnd', new THREE.Float32BufferAttribute(end, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx);
  return g;
}

const cache = new Map();
/** the sharp edges of a geometry as ribbons. angle: degrees; min: shortest edge that counts (metres); most: only the longest so many; skip(x, y, z, length): no line with its middle there */
export function edges(geo, { angle = 38, min = 0.5, most = 9000, skip = null } = {}) {
  const key = `${geo.uuid}|${angle}|${min}|${most}|${skip?.name}`; if (cache.has(key)) return cache.get(key);
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, ids = new Map(), pts = [], id = new Int32Array(P.count);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = `${Math.round(x * 50)},${Math.round(y * 50)},${Math.round(z * 50)}`; let j = ids.get(k); if (j === undefined) { j = pts.length / 3; ids.set(k, j); pts.push(x, y, z); } id[i] = j; }
  const E = new Map(), N = pts.length / 3, at = (j) => [pts[j * 3], pts[j * 3 + 1], pts[j * 3 + 2]];
  for (let t = 0; t < n; t += 3) {
    const v = [0, 1, 2].map((k) => id[I ? I.getX(t + k) : t + k]); if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    const [a, b, c] = v.map(at), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...m); if (l < 1e-7) continue;
    m[0] /= l; m[1] /= l; m[2] /= l;
    for (let k = 0; k < 3; k++) { const p = v[k], q = v[(k + 1) % 3], e = p < q ? p * N + q : q * N + p, o = E.get(e); if (!o) E.set(e, { p, q, m, d: 2, n: 1 }); else { o.n++; o.d = Math.min(o.d === 2 ? 1 : o.d, o.m[0] * m[0] + o.m[1] * m[1] + o.m[2] * m[2]); } }
  }
  const cos = Math.cos((angle * Math.PI) / 180), list = [];
  for (const { p, q, d, n: k } of E.values()) {
    if (k > 1 && d > cos) continue; const a = at(p), b = at(q); if (Math.abs(a[0]) < 0.03 && Math.abs(b[0]) < 0.03) continue; // (the seam of a mirrored half)
    const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (l >= min && !skip?.((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, l)) list.push([l, a, b]);
  }
  list.sort((a, b) => b[0] - a[0]); list.length = Math.min(list.length, most);
  const g = ribbons(list.map(([, a, b]) => [a, b]));
  cache.set(key, g); return g;
}

/** low, high: colours at the foot and at `top` metres; w: thickness in metres; k: strength */
export function tubes(K, { low = '#1fd6ff', high = '#ff2fb4', top = 34, w = 0.09, k = 1.5, wet = null } = {}) {
  const key = `neon-tubes|${low}|${high}|${top}|${w}|${k}|${wet}`; if (K.mats.has(key)) return K.mats.get(key);
  const m = new THREE.ShaderMaterial({
    fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, defines: { DD_ADDITIVE: '', ...(wet ? { WET: '' } : {}) },
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time: K.U.time, low: { value: new THREE.Color(low) }, high: { value: new THREE.Color(high) }, top: { value: top }, w: { value: w }, k: { value: k },
      ...(wet ? { mLevel: { value: wet.level }, mRect: { value: new THREE.Vector4(wet.rect[0], wet.rect[1], wet.rect[2] / 2, wet.rect[3] / 2) }, mWater: { value: wet.map }, mK: { value: wet.strength } } : {}) },
    vertexShader: /* glsl */`
      attribute vec3 aEnd; attribute vec2 aSide; uniform float w; varying vec3 vW; varying float vS, vFade;
      #ifdef WET
        uniform float mLevel;
      #endif
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = M * instanceMatrix;
        #endif
        vec4 wa = M * vec4(position, 1.0); vW = wa.xyz; vec3 a = (viewMatrix * wa).xyz, b = (viewMatrix * M * vec4(aEnd, 1.0)).xyz;
        vec3 d = aSide.y > 0.5 ? a - b : b - a, s = cross(d, a); float l = length(s); s = l > 1e-5 ? s / l : vec3(0.0);
        float far = max(-a.z, 0.1), px = far * 0.00125 / projectionMatrix[1][1] * 1.6, r = max(w, px); // never thinner than about a pixel and a half
        vFade = clamp(w / px, 0.12, 1.0) * mix(1.0, 0.42, smoothstep(35.0, 130.0, far)); // (many lines close together far away must not melt into a white wall)
         vS = aSide.x;
        vec4 mvPosition = vec4(a + s * aSide.x * r, 1.0); mvPosition.xyz *= 1.0 - min(0.01, 0.09 / far); // a finger in front of the stone
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        #if defined(WET) && defined(USE_FOG)
          vFogRay.y = 2.0 * mLevel - vW.y - cameraPosition.y;
        #endif
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 low, high; uniform float top, k, time; varying vec3 vW; varying float vS, vFade;
      #ifdef WET
        uniform mat4 projectionMatrix; uniform float mLevel, mK; uniform vec4 mRect; uniform sampler2D mWater;
      #endif
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        float y = vW.y, a = 1.0;
        #ifdef WET
          { vec3 ray = vW - cameraPosition; float h = cameraPosition.y - mLevel, q = h / max(1e-4, cameraPosition.y - vW.y); y = 2.0 * mLevel - vW.y;
            if (vW.y > mLevel || h < 0.05) discard;
            vec2 p = cameraPosition.xz + ray.xz * q; if (abs(p.x - mRect.x) > mRect.z || abs(p.y - mRect.y) > mRect.w) discard;
            float d = length(ray) * q, z = d / max(length(ray), 1e-3) / gl_FragCoord.w; z *= 1.0 - 0.006;
            gl_FragDepth = clamp(0.5 - 0.5 * (projectionMatrix[2][2] - projectionMatrix[3][2] / z), 0.0, 1.0);
            vec2 n = texture2D(mWater, p * 0.09 + vec2(0.011, 0.007) * time).xy + texture2D(mWater, p.yx * 0.037 - vec2(0.006, 0.009) * time).xy - 1.0;
            a = mK * (1.0 - 0.75 * smoothstep(0.04, 0.4, abs(n.x + n.y))); }
        #endif
        float r = vS * vS, core = pow(1.0 - r, 2.0), run = pow(0.5 + 0.5 * sin(y * 0.42 - time * 1.9 + (vW.x + vW.z) * 0.05), 8.0); // a wave of light climbs the towers
        vec3 c = mix(low, high, smoothstep(0.0, 1.0, y / top));
        gl_FragColor = vec4((c * (0.62 + 1.5 * run) + vec3(0.55) * core * core * (0.35 + run)) * core * k * a * vFade, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  if (!wet) m.userData.wet = (level, rect, strength, map) => tubes(K, { low, high, top, w: w * 1.15, k: k * 0.85, wet: { level, rect, strength, map, toString: () => `${level}|${rect}` } });
  K.mats.set(key, m); return m;
}
