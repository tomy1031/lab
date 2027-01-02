// courses/candy/air.js — what is in the air: icing sugar that glitters in the low sun, cream from the chimneys, butterflies, white birds
import * as THREE from 'three';
import { smoke } from '../battambang/air.js';
import { AT, CASCADE, SPOTS, rim } from './plan.js';

/** sugar dust: points in a box that travels with the camera, so there is always some near you */
function sugar(K, n = 340, box = 46) {
  const g = new THREE.BufferGeometry(), rng = K.rng, a = new Float32Array(n * 3).map(() => rng.next()), b = new Float32Array(n * 2).map(() => rng.next());
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: K.U.time, box: { value: box }, px: { value: 600 } },
    vertexShader: /* glsl */`uniform float t, box, px; attribute vec2 aB; varying float vA; varying vec3 vC;
      void main() {
        vec3 q = position * box + vec3(-0.9, -0.55 - aB.x * 0.5, -0.6) * t + vec3(sin(t * 0.7 + aB.y * 40.0), 0.0, cos(t * 0.6 + aB.x * 40.0)) * 0.8;
        q = mod(q - cameraPosition, box) - box * 0.5; float d = length(q) / (box * 0.5); vec4 v = viewMatrix * vec4(q + cameraPosition, 1.0);
        vA = smoothstep(1.0, 0.6, d) * smoothstep(0.06, 0.16, d) * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (2.0 + aB.x * 3.0) + aB.y * 60.0), 3.0)); vC = mix(vec3(1.0, 0.96, 0.88), vec3(1.0, 0.80, 0.84), step(0.7, aB.x));
        gl_Position = projectionMatrix * v; gl_PointSize = clamp(px * (0.030 + 0.045 * aB.y) / max(0.5, -v.z), 1.0, 9.0);
      }`,
    fragmentShader: /* glsl */`varying float vA; varying vec3 vC;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0, a = vA * smoothstep(1.0, 0.25, r); if (a < 0.01) discard; gl_FragColor = vec4(vC * 1.25, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; p.name = 'sugar'; K.add(p);
  p.onBeforeRender = (r) => { m.uniforms.px.value = r.domElement.height; }; K.every(() => {}).quality = (q) => { p.visible = q.fine !== false; }; return p;
}

export function buildAir(ctx, K) {
  const { x: X, z: Z } = SPOTS.bakery, y = K.height(X + 16, Z), t = ctx.track, at = (f, d, h) => { const p = t.pointAt(Math.round(f * t.N), d); return { x: p.x, y: p.y + h, z: p.z }; };
  smoke(K, [{ x: X - 15, y: y + 37.5, z: Z, n: 13 }, { x: X + 16, y: y + 34, z: Z - 9, n: 11 }].map((s) => ({ ...s, size: 14, rise: 30, c: '#fff2e2', a: 1 })), { rate: 0.7 });
  const kitchen = K.within({ circle: [SPOTS.square.circle[0], SPOTS.square.circle[1], 60] }, { n: 7, gap: 14 }).filter((s) => rim(s.x, s.z) < -10); smoke(K, kitchen.map((s) => ({ x: s.x, y: s.y + 11.5, z: s.z, size: 2.6, rise: 8, n: 5, c: '#fff2e2', a: 0.75 })), { rate: 0.8 });
  smoke(K, [-9, -3, 3, 9].map((d) => ({ x: CASCADE.x + 6.5 + Math.sin(CASCADE.ry) * d, y: CASCADE.foot + 0.6, z: CASCADE.z - 1.5 + d, size: 8, rise: 7, n: 4, c: '#fff4e8', a: 0.4 })), { rate: 1.1 }); // the spray of the fall
  sugar(K);
  for (const f of [0.24, 0.31, 0.38, 0.45, 0.8, 0.86]) K.flock('butterfly', [at(f, 21, 1.5), at(f + 0.02, -21, 1.5)], { n: 5, radius: 8, height: 2.2, size: 0.34, colors: [['#ff8fa8', '#c94a6a'], ['#fff0c0', '#f2a23c'], ['#a8dcf0', '#4a9ac0']][Math.round(f * 100) % 3], school: 0 });
  K.flock('gull', [at(0.53, 40, 16), at(0.6, -46, 20), at(0.66, 30, 14)], { n: 8, radius: 34, height: 9, colors: ['#fffaf2', '#f3d3c4', '#f2a23c'] });
  const poles = K.along({ from: AT.sky[0], to: AT.sky[1], every: 21, off: 0.35 }).map((p) => ({ ...p, y: t.P[p.p].y })); K.flags(poles, { design: 'halves', colors: ['#fff4e6', '#58b7c9', '#e5566f'], w: 2.2, h: 1.3, pole: 6.2, poleColor: '#fff0dc' });
}
