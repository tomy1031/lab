// fx/shells.js — effects that are a surface around something: the shield bubble with its honeycomb, the comet's tail of
// colour, the ghost's cloak, a shock dome, the tunnel of wind. One shader draws them all, so
// there is one program to compile (done while the race loads: see warm()).
//   const s = shells.open('shield', parent)   → { mesh, u, … }  position / scale / colours can be changed
//   shells.close(s)
import * as THREE from 'three';
import { shared, premultiplied } from '../engine/particles.js';

const LOOKS = { shield: 0, comet: 1, ghost: 2, dome: 3, wind: 4 };

const vert = /* glsl */`
attribute vec3 bary, tone;
uniform float look, t, open;
varying vec3 vN, vV, vP, vB, vT;
varying float vZ;
void main() {
  vec3 p = position, n = normal;
  if (look > 0.5 && look < 1.5) { // a drop with a long tail
    float k = smoothstep(0.25, -1.0, p.z); p.z *= mix(1.05, 2.5, k); p.xy *= mix(1.0, 0.42, k * k);
    p.xy *= 1.0 + 0.05 * sin(p.z * 5.0 + t * 15.0) * k; n = normalize(vec3(n.xy, n.z * 0.4 + 0.45 * k));
  } else if (look > 1.5 && look < 2.5) { p.y -= 0.18 * abs(sin(atan(p.z, p.x) * 4.0 + t * 1.5)) * smoothstep(0.1, -0.7, p.y); p *= 1.0 + 0.035 * sin(p.y * 5.0 - t * 4.0 + p.x * 3.0); }
  vP = p; vB = bary; vT = tone;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * n); vV = -mv.xyz; vZ = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const frag = /* glsl */`
uniform float look, t, open, alpha, flash, add, day, near;
uniform vec3 cA, cB, sun;
varying vec3 vN, vV, vP, vB, vT;
varying float vZ;
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec3 V = normalize(vV), N = normalize(vN); float side = gl_FrontFacing ? 1.0 : -1.0; N *= side;
  float nv = clamp(dot(N, V), 0.0, 1.0), f = 1.0 - nv, a = 0.0, ad = add; vec3 c = cA;
  float lens = smoothstep(near * 0.3, near, vZ); // clears away close to the eye: a rival's shield must not fill the picture
  if (look < 0.5) {
    // honeycomb: each vertex of the ball owns the hexagon round it; between two owners runs a seam
    float m = max(vB.x, max(vB.y, vB.z)), lo = min(vB.x, min(vB.y, vB.z)), mid = 1.0 - m - lo;
    float own = vB.x == m ? vT.x : vB.y == m ? vT.y : vT.z, w = fwidth(m - mid) + 0.001;
    float seam = 1.0 - smoothstep(0.035, 0.05 + w * 1.5, m - mid);
    float spark = pow(0.5 + 0.5 * sin(t * 2.1 + own * 60.0), 14.0);
    float y = vP.y * 0.5 + 0.5, sweep = exp(-pow((y - open * 1.5 + 0.1) * 5.0, 2.0)) * step(open, 0.999), shown = smoothstep(open * 1.5, open * 1.5 - 0.12, y);
    vec3 film = mix(cA, cB, 0.5 + 0.5 * sin(vP.y * 2.2 + vP.x * 1.1 + t * 0.9));
    vec3 split = vec3(pow(f, 2.1), pow(f, 2.7), pow(f, 3.4)); // the rim breaks the light: red outside, blue inside
    vec3 spec = vec3(pow(max(dot(reflect(-sun, N), V), 0.0), 48.0));
    a = (0.05 + 0.8 * pow(f, 2.4) + seam * (0.10 + 0.5 * f) + spark * (0.08 + 0.25 * f)) * shown * (side > 0.0 ? 1.0 : 0.45) + sweep * 0.7 + spec.x * 0.8 * step(0.0, side) + flash * (0.25 + 0.6 * f);
    c = film * (1.0 + 1.4 * spark + 1.5 * seam * f) + vec3(1.3, 1.1, 1.5) * split * 0.8 + spec * 2.0 + vec3(1.5) * (sweep + flash);
  } else if (look < 1.5) {
    float ang = atan(vP.y, vP.x), z = vP.z;
    float n = vn(vec2(ang * 2.2, z * 1.3 + t * 9.0)) * 0.6 + vn(vec2(ang * 5.0 + 9.0, z * 2.6 + t * 15.0)) * 0.4;
    vec3 r = hue(ang * 0.16 + z * 0.13 + t * 0.55); r = mix(r * r, r, 0.35);
    float tail = smoothstep(-2.45, -0.6, z);
    float clear = 0.12 + 0.88 * smoothstep(0.5, 0.98, length(vP.xy)); // seen from behind the middle stays clear: you still see who is driving
    a = (pow(f, 2.3) * 0.85 + smoothstep(0.55, 0.85, n) * (0.03 + 0.4 * f)) * tail * clear * (side > 0.0 ? 1.0 : 0.35);
    c = r * 1.35 + vec3(1.0) * pow(f, 6.0) + cA * smoothstep(0.62, 0.9, n) * 0.9;
  } else if (look < 2.5) {
    float ang = atan(vP.z, vP.x), n = vn(vec2(ang * 2.4, vP.y * 2.4 - t * 1.6)) * 0.65 + vn(vec2(ang * 5.0, vP.y * 5.0 - t * 2.7)) * 0.35;
    // a hood with a torn, waving hem: it must not look like the shield's ball
    float hem = smoothstep(0.0, 0.55, vP.y + 0.35 + (n - 0.5) * 1.5 + 0.10 * sin(ang * 7.0 + t * 5.0));
    a = (pow(f, 1.5) * 0.85 + smoothstep(0.5, 0.8, n) * 0.22 + hem * (1.0 - hem) * 1.1) * hem;
    c = mix(cB, cA, clamp(f + n * 0.4, 0.0, 1.0));
  } else if (look < 3.5) {
    float n = vn(vec2(atan(vP.z, vP.x) * 5.0, vP.y * 6.0)); a = pow(f, 3.5 - 2.0 * open) * (0.75 + 0.5 * n) * step(0.0, side); c = mix(cA, cB, pow(f, 5.0));
  } else {
    // wind: long thin streaks racing towards the back, each lane with its own pace
    float u = atan(vP.y, vP.x) / 6.28318 * 30.0, lane = floor(u), q = h2(vec2(lane, 3.0));
    float along = vP.z * (0.55 + 0.3 * q) + t * (3.2 + 2.6 * q) + q * 17.0, cell = floor(along), g = fract(along), r = h2(vec2(lane, cell));
    float line = pow(max(0.0, 1.0 - abs(fract(u) - 0.5) * (3.2 + 2.0 * r)), 1.5) * smoothstep(0.0, 0.55, g) * smoothstep(1.0, 0.86, g) * step(r, 0.22 + 0.5 * open);
    a = line * smoothstep(-1.0, -0.55, vP.z) * smoothstep(1.0, 0.4, vP.z) * 0.85; c = mix(cB, cA, smoothstep(0.4, 0.95, g));
    lens = smoothstep(2.6, 5.0, vZ);
  }
  a = clamp(a * alpha * lens, 0.0, 1.0);
  if (a < 0.003) discard;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - ad * (1.0 - 0.6 * day)));
}`;

let ball = null, tube = null;
// a ball whose vertices each own a hexagon (twelve own a pentagon): barycentric coordinates tell how far the seam is
function ballGeometry() {
  if (ball) return ball;
  const g0 = new THREE.IcosahedronGeometry(1, 4), P = g0.attributes.position, pos = [], bary = [], tone = [];
  const key = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`, id = new Map();
  const val = (i) => { const k = key(i); if (!id.has(k)) id.set(k, (id.size * 0.61803) % 1); return id.get(k); };
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  const B = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], M = [[0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]];
  for (let i = 0; i < P.count; i += 3) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, i + k);
    const T = [val(i), val(i + 1), val(i + 2)];
    for (const tri of [[B[0], M[0], M[2]], [M[0], B[1], M[1]], [M[2], M[1], B[2]], [M[0], M[1], M[2]]]) {
      for (const b of tri) {
        const p = new THREE.Vector3().addScaledVector(v[0], b[0]).addScaledVector(v[1], b[1]).addScaledVector(v[2], b[2]).normalize();
        pos.push(p.x, p.y, p.z); bary.push(...b); tone.push(...T);
      }
    }
  }
  ball = new THREE.BufferGeometry();
  ball.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ball.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3));
  ball.setAttribute('bary', new THREE.Float32BufferAttribute(bary, 3)); ball.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 3));
  ball.userData.shared = true; ball.computeBoundingSphere(); ball.boundingSphere.radius = 3;
  return ball;
}
function tubeGeometry() {
  if (tube) return tube;
  tube = new THREE.CylinderGeometry(1, 1.12, 2, 40, 6, true).rotateX(Math.PI / 2); tube.userData.shared = true;
  const n = tube.attributes.position.count; tube.setAttribute('bary', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); tube.setAttribute('tone', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return tube;
}

export class Shells {
  constructor(group, sun) {
    this.group = group; this.free = []; this.live = []; this.sun = sun; this.warmed = 0; this.near = { value: 4 };
    for (let i = 0; i < 3; i++) this.free.push(this.make());
    // draw one of them, invisibly small, in the first frames: the program is compiled before anybody needs it
    const w = this.warm = this.free[0]; w.mesh.scale.setScalar(1e-4); w.mesh.frustumCulled = false; w.mesh.visible = true;
    w.mesh.onAfterRender = () => { if (++this.warmed > 1) { w.mesh.visible = this.live.includes(w); w.mesh.frustumCulled = true; w.mesh.onAfterRender = () => {}; } };
  }
  make() {
    const u = { look: { value: 0 }, t: { value: 0 }, open: { value: 1 }, alpha: { value: 1 }, near: this.near, flash: { value: 0 }, add: { value: 0.8 }, cA: { value: new THREE.Color(1, 1, 1) }, cB: { value: new THREE.Color(1, 1, 1) }, sun: { value: this.sun }, day: shared.day };
    const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, ...premultiplied });
    m.userData.linearOut = true;
    const mesh = new THREE.Mesh(ballGeometry(), m); mesh.visible = false; mesh.renderOrder = 4.2; mesh.name = 'fx-shell';
    this.group.add(mesh);
    return { mesh, u };
  }
  open(look, parent = this.group) {
    const s = this.free.pop() || this.make();
    s.mesh.geometry = look === 'wind' ? tubeGeometry() : ballGeometry();
    s.u.look.value = LOOKS[look]; s.u.t.value = Math.random() * 10; s.u.open.value = 1; s.u.alpha.value = 1; s.u.flash.value = 0; s.u.add.value = 0.8;
    s.mesh.position.set(0, 0, 0); s.mesh.rotation.set(0, 0, 0); s.mesh.scale.setScalar(1); s.mesh.visible = true;
    parent.add(s.mesh); this.live.push(s);
    return s;
  }
  close(s) {
    const i = this.live.indexOf(s); if (i < 0) return;
    this.live.splice(i, 1); s.mesh.visible = false; this.group.add(s.mesh); this.free.push(s);
  }
  update(dt) { for (const s of this.live) s.u.t.value += dt; }
}
