// courses/galaxy/port.js — the harbour: two piers on legs, the glass concourse full of travellers, ships at their berths, a crane over the
// road, the control tower at the end of the straight.
import * as THREE from 'three';
import { SURF } from '../../track/kit/index.js';
import { SURF_SIZE } from '../../track/kit/core.js';
import { put, Actors } from './hero.js';
import { COL, SUN } from './plan.js';

/** flat hard ground from quads: colour, surface, gloss, glow; its picture runs in metres */
class Floor {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.uv = []; this.i = []; this.col = new THREE.Color(); }
  quad(a, b, c, d, color, { surf = SURF.smooth, gloss = 0.2, glow = 0 } = {}) { // counter-clockwise seen from outside
    const o = this.p.length / 3, e = new THREE.Vector3().subVectors(c, a), f = new THREE.Vector3().subVectors(d, b), n = e.cross(f).normalize(), up = Math.abs(n.y) > 0.7, k = 1 / SURF_SIZE[surf]; this.col.set(color); let run = 0;
    [a, b, c, d].forEach((v, j) => { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(this.col.r, this.col.g, this.col.b); this.s.push(surf / 255, gloss, 0, 1 - glow); this.uv.push(...(up ? [v.x * k, -v.z * k] : [((Math.abs(n.x) > Math.abs(n.z) ? v.z : v.x) + run) * k, v.y * k])); });
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  mesh(K, name) {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['aSurf', this.s, 4], ['uv', this.uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i);
    const m = new THREE.Mesh(g, K.solid()); m.receiveShadow = true; m.name = name; return K.add(m);
  }
  /** a strip beside the road, k0…k1 (samples), from d0(k) to d1(k) at y(k), with a side wall that carries a line of light */
  pier(tr, k0, k1, d0, d1, y, top) {
    const V = (k, d, dy = 0) => { const v = tr.pointAt(((k % tr.N) + tr.N) % tr.N, d); v.y = y(k) + dy; return v; }, s = Math.sign(d1(k0)), C = 5, q = (a, b, c, d, ...o) => (s > 0 ? this.quad(a, b, c, d, ...o) : this.quad(d, c, b, a, ...o));
    for (let k = k0; k < k1; k += 3) { const m = Math.min(k1, k + 3); for (let j = 0; j < C; j++) { const f = (K, t) => d0(K) + (d1(K) - d0(K)) * t, a = j / C, b = (j + 1) / C; q(V(k, f(k, a)), V(k, f(k, b)), V(m, f(m, b)), V(m, f(m, a)), top[(j === 0 || j === C - 1) ? 1 : 0], { surf: SURF.tiles, gloss: 0.38 }); }
      const e = (dy, dd = 0) => [V(k, d1(k) + s * dd, dy), V(m, d1(m) + s * dd, dy)]; let p = e(0); for (const [dy, dd, col, o] of [[0.05, 0.35, COL.hull, { gloss: 0.6 }], [-0.7, 0.45, COL.hull, { gloss: 0.6 }], [-0.95, 0.4, COL.gold, { glow: 0.7 }], [-2.0, 0.1, COL.navy, { gloss: 0.4 }], [-2.3, -3, '#4a549e', {}]]) { const r = e(dy, dd); q(p[0], r[0], r[1], p[1], col, o); p = r; } }
  }
  line(tr, k0, k1, d, w, y, color, glow = 0) { for (let k = k0; k < k1; k += 3) { const V = (q, e) => { const v = tr.pointAt(((q % tr.N) + tr.N) % tr.N, e); v.y = y(q) + 0.025; return v; }, m = Math.min(k1, k + 3); this.quad(V(k, d - w / 2), V(k, d + w / 2), V(m, d + w / 2), V(m, d - w / 2), color, { glow }); } }
  disc(x, z, r, y, top, n = 40) {
    const P = (a, q, dy) => new THREE.Vector3(x + Math.cos(a) * q, y + dy, z - Math.sin(a) * q);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; this.quad(P(a, r * 0.72, 0), P(a, r, 0), P(b, r, 0), P(b, r * 0.72, 0), top[1], { surf: SURF.tiles, gloss: 0.38 }); this.quad(P(a, 0.01, 0), P(a, r * 0.72, 0), P(b, r * 0.72, 0), P(b, 0.01, 0), top[0], { surf: SURF.tiles, gloss: 0.38 });
      let p = [P(a, r, 0), P(b, r, 0)]; for (const [dy, dd, col, o] of [[0.05, 0.35, COL.hull, { gloss: 0.6 }], [-0.7, 0.45, COL.hull, { gloss: 0.6 }], [-0.95, 0.4, COL.gold, { glow: 0.7 }], [-2.0, 0.1, COL.navy, { gloss: 0.4 }], [-2.4, -r * 0.5, '#4a549e', {}]]) { const q = [P(a, r + dd, dy), P(b, r + dd, dy)]; this.quad(p[0], q[0], q[1], p[1], col, o); p = q; } }
  }
}

export const HALL_X = 194, TOWER = [228, -150];
const Z = [64, 40, 16, -8, -32, -56];

export function buildPort(ctx, K) {
  const tr = ctx.track, N = tr.N, F = new Floor(), top = ['#8088ba', '#a7aed6'], Y = (k) => Math.min(-0.4, tr.P[((k % N) + N) % N].y - 0.35), k0 = Math.round(-0.045 * N), k1 = Math.round(0.092 * N), ends = (k) => Math.max(0, Math.min(1, Math.min(k - k0, k1 - k) / 9)) ** 0.5, d0 = (k) => tr.wallD(((k % N) + N) % N) - 0.25;
  F.pier(tr, k0, k1, (k) => -d0(k), (k) => -d0(k) - 1.5 - 31 * ends(k), Y, top); F.pier(tr, k0, k1, d0, (k) => d0(k) + 1.2 + 13.4 * ends(k), Y, top);
  F.line(tr, k0 + 6, k1 - 8, -19.4, 0.22, Y, COL.gold); F.line(tr, k0 + 6, k1 - 8, -15.9, 0.22, Y, COL.gold); F.line(tr, k0 + 6, k1 - 6, 26.6, 0.5, Y, COL.coral);
  // the outlook: terraces on both sides at the top of the climb
  const v0 = Math.round(0.786 * N), v1 = Math.round(0.872 * N), Yv = (k) => tr.P[k].y - 0.4, ev = (k) => Math.max(0, Math.min(1, Math.min(k - v0, v1 - k) / 8)) ** 0.5;
  F.pier(tr, v0, v1, (k) => -d0(k), (k) => -d0(k) - 1 - 7.5 * ev(k), Yv, top); F.pier(tr, v0, v1, d0, (k) => d0(k) + 1 + 7.5 * ev(k), Yv, top);
  F.disc(TOWER[0], TOWER[1], 17, 1.2, top); F.mesh(K, 'pier');
  const legs = [], tel = []; for (let k = v0 + 5; k < v1 - 3; k += 9) for (const s of [-1, 1]) { const v = tr.pointAt(k, s * 17.4), q = tr.pointAt(k + 4, s * 20.6); legs.push({ x: v.x, y: Yv(k) - 2.1, z: v.z, s: [1, 1.2, 1], ry: 0 }); tel.push({ x: q.x, y: Yv(k), z: q.z, s: 1.25, ry: -0.9 + s * 0.3 }); }
  for (let k = k0 + 8; k < k1 - 4; k += 11) for (const d of [-40, -17, 17, 25]) { const v = tr.pointAt(((k % N) + N) % N, d); legs.push({ x: v.x, y: Y(k) - 2.1, z: v.z, s: 1, ry: 0 }); } for (let i = 0; i < 4; i++) legs.push({ x: TOWER[0] + Math.cos(i * 1.57 + 0.6) * 9, y: -0.9, z: TOWER[1] + Math.sin(i * 1.57 + 0.6) * 9, s: 1.25, ry: 0 });
  put(K, 'port', 'scope', tel, { to: [40, 200] }); put(K, 'port', 'leg', legs, { to: [60, 420], cast: false });
  // concourse
  const h = Math.PI / 2, y = -0.4; put(K, 'port', 'hall', Z.filter((z) => z !== 16).map((z) => ({ x: HALL_X, y, z, s: 1, ry: h })), { to: [95, Infinity] }); put(K, 'port', 'hall_c', [{ x: HALL_X, y, z: 16, s: 1, ry: h }], { to: [110, Infinity] });
  put(K, 'port', 'hall_end', [{ x: HALL_X, y, z: Z[5] - 12, s: 1, ry: h }, { x: HALL_X - 13.2, y, z: Z[0] + 12, s: 1, ry: -h }], { to: [95, Infinity] });
  glassFront(K, HALL_X, y, Z[0] + 12, Z[5] - 12);
  put(K, 'port', 'crane', [{ x: 218, y, z: 20, s: 1, ry: 0 }], { to: [150, Infinity] }); put(K, 'port', 'tower', [{ x: TOWER[0], y: 1.2, z: TOWER[1], s: 1, ry: 0.35 }], { to: [170, Infinity] });
  // along the road: lamps; on the right pier tanks, containers, stalls
  const lamps = [], posts = []; for (let z = 88; z > -80; z -= 21) lamps.push({ x: 203.6, y, z, s: 1, ry: h }, { x: 232.4, y, z: z - 10, s: 1, ry: -h }); put(K, 'port', 'lamp', lamps, { to: [55, 320] });
  for (let k = Math.round(0.1 * N); k < 0.93 * N; k += 9) { const f = k / N; if ((f > 0.452 && f < 0.655) || (f > 0.784 && f < 0.874) || Math.abs(f - 0.716) < 0.02) continue; for (const s of [-1, 1]) { const v = tr.pointAt(k, s * (tr.wallD(k) + 0.55)); posts.push({ x: v.x, y: v.y - 0.75, z: v.z, s: 1, ry: Math.atan2(-tr.T[k].x, -tr.T[k].z) }); } }
  put(K, 'port', 'post', posts, { to: [45, 300], cast: false });                 // star lamps on the road's edge all the way round
  put(K, 'port', 'tank', [{ x: 239, y, z: -7, s: 1, ry: 0.4 }, { x: 239.4, y, z: -17, s: 0.86, ry: 1.9 }, { x: 240, y, z: 88, s: 1, ry: 0 }], { to: [70, 420] });
  const w1 = tr.pointAt(v0 + 16, 20), w2 = tr.pointAt(v1 - 14, -20); put(K, 'port', 'stall', [{ x: w1.x, y: Yv(v0 + 16), z: w1.z, s: 1, ry: 0.4 }, { x: w2.x, y: Yv(v1 - 14), z: w2.z, s: 1, ry: 2 }, { x: 199.6, y, z: 52, s: 1.1, ry: 0 }, { x: 199.4, y, z: -20, s: 1.1, ry: 1 }, { x: 199.4, y, z: -44, s: 1.05, ry: 2 }, { x: 237.5, y, z: 52, s: 1.1, ry: 0.5 }, { x: 237.5, y, z: -46, s: 1.1, ry: 2.5 }], { to: [50, 300] });
  const tint = [COL.coral, COL.gold, '#6f8cff', '#7fd6c0', '#f2efff', COL.violet], box = []; [[238.5, 34, 0], [238.5, 34, 1], [242.3, 34, 0], [238.3, 8, 0], [242, 8, 0], [240.2, 8, 1], [240, -64, 0], [240, -68, 0], [240, -66, 1], [239.5, 70, 0], [243, 70, 0], [241, 70, 1]].forEach(([x, z, l], i) => box.push({ x, y: y + l * 2.86, z, s: 1, ry: h + (i % 3) * 0.05, c: new THREE.Color(tint[(i * 5) % 6]) })); put(K, 'port', 'container', box, { to: [60, 420] });
  put(K, 'port', 'gangway', [{ x: 243.5, y: 3.6, z: -38, s: 1, ry: 0 }, { x: 243.5, y: 3.6, z: -74, s: 1, ry: 0 }], { to: [90, 420] });
  // what moves: ships breathing at their berths, one that sets out, the crane's load, luggage trains, tugs
  const A = new Actors(K, 'port', ['liner', 'freighter', 'cargo', 'cart', 'tug'], 12), a = { liner: A.add('liner', 95), far: A.add('liner', 95), freighter: A.add('freighter', 70), cargo: A.add('cargo', 60), cart: A.add('cart', 40) }, cart2 = A.add('cart', 40), out2 = A.add('liner', 95), tugs = [0, 1, 2, 3].map(() => A.add('tug', 45)), go = (t, T) => { const u = (t / T) % 2, q = u < 1 ? u : 2 - u; return [q * q * (3 - 2 * q), u < 1 ? 1 : -1]; };
  K.every((dt, t) => {
    A.set(a.liner, 263.5, 5.6 + Math.sin(t * 0.5) * 0.35, -54, Math.PI, 0, Math.sin(t * 0.4) * 0.012); A.set(a.freighter, 257.5, 2.6 + Math.sin(t * 0.55 + 2) * 0.25, 24, Math.PI, 0, Math.sin(t * 0.37 + 1) * 0.01); A.set(a.far, 330, 12 + Math.sin(t * 0.3) * 0.8, 96, 2.5);
    const u = (t % 150) / 150; A.set(out2, 430 - u * 60, 20 + u * 150, 120 - u * 620, Math.PI + 0.1, -0.24, 0, 1.25);                               // the evening ship sets out for the giant
    const [c] = go(t, 13), dip = Math.max(0, Math.sin(t * 0.242 + 0.4)) ** 3; A.set(a.cargo, 211 + c * 41, 7.1 - (c > 0.93 ? dip * 0.4 : 0) + Math.sin(t * 1.1) * 0.05, 20, h, Math.sin(t * 1.3) * 0.02, 0);
    const [p, s] = go(t, 17), [p2, s2] = go(t + 6, 15); A.set(a.cart, 200.4, y, 76 - p * 44, s > 0 ? Math.PI : 0); A.set(cart2, 200.4, y, 8 - p2 * 66, s2 > 0 ? Math.PI : 0);
    tugs.forEach((id, i) => { const w = t * (0.16 + i * 0.03) + i * 1.9, r = [30, 44, 60, 90][i], cx = [290, 285, 300, 40][i], cz = [-20, 60, -90, -30][i], x = cx + Math.cos(w) * r, z = cz + Math.sin(w) * r * 1.3; A.set(id, x, 7 + i * 5 + Math.sin(w * 3) * 2, z, Math.atan2(-Math.sin(w), Math.cos(w) * 1.3), 0, 0.25, 1.15); });
  });
}

/** the concourse's glass: what it mirrors of the sky, a little more at a flat angle; the room behind stays clear */
function glassFront(K, x, y0, z0, z1) {
  const prof = [[5.2, 1.12], [7.4, 1.78], [9.8, 2.43], [11.4, 2.28]], p = [], n = [], i = []; prof.forEach(([y, g], j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(3, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const z of [z0, z1]) { p.push(x + g, y0 + y, z); n.push((b[0] - a[0]) / l, -(b[1] - a[1]) / l, 0); } }); for (let j = 0; j < 3; j++) { const o = j * 2; i.push(o, o + 1, o + 3, o, o + 3, o + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(i);
  const m = new THREE.Mesh(g, glassMaterial({ base: 0.05, gain: 0.55 })); m.name = 'glass'; m.renderOrder = 5; K.add(m);
}
export function glassMaterial({ base = 0.04, gain = 0.5, tint = ['#6f8cff', '#ffcf9a'], side = THREE.DoubleSide, holes = null, panes = null } = {}) {
  const m = new THREE.ShaderMaterial({ fog: false, side, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: { ...(holes && { HOLES: holes.length }), ...(panes && { PANES: 1 }) }, uniforms: { uSun: { value: SUN }, cA: { value: new THREE.Color(tint[0]) }, cB: { value: new THREE.Color(tint[1]) }, uK: { value: new THREE.Vector2(base, gain) }, ...(holes && { uH: { value: holes } }), ...(panes && { uP: { value: new THREE.Vector2(...panes) } }) },
    vertexShader: 'varying vec3 vN, vW; void main() { vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`uniform vec3 uSun, cA, cB; uniform vec2 uK; varying vec3 vN, vW;
    #ifdef HOLES
      uniform vec4 uH[HOLES];
    #endif
    #ifdef PANES
      uniform vec2 uP; // panes around the dome, strength of the slanting sheen on each
    #endif
    void main() {
      #ifdef HOLES
        for (int i = 0; i < HOLES; i++) { vec2 q = vec2(length(vW.xz - uH[i].xz), vW.y - uH[i].y); if (length(q / vec2(17.0, 13.6)) < 1.0) discard; }
      #endif
      vec3 v = normalize(vW - cameraPosition), n = normalize(vN); if (dot(n, v) > 0.0) n = -n; vec3 r = reflect(v, n); float f = pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 3.0);
      float band = smoothstep(0.35, 0.5, sin(r.x * 4.0 + r.y * 9.0) * 0.5 + 0.5) * 0.35 + 0.65; vec3 c = mix(cA, cB, clamp(dot(r, uSun) * 0.5 + 0.4, 0.0, 1.0)) * band;
      float sheen = 0.0;
      #ifdef PANES
        float q = fract(atan(vN.x, vN.z) * uP.x / 6.28318 + vN.y * 1.9) , soft = fwidth(vN.y) * 2.5 + 0.012; sheen = uP.y * (smoothstep(0.10 - soft, 0.10 + soft, q) - smoothstep(0.34 - soft, 0.34 + soft, q) + 0.7 * (smoothstep(0.42 - soft, 0.42 + soft, q) - smoothstep(0.50 - soft, 0.50 + soft, q))) * smoothstep(0.02, 0.2, vN.y) * smoothstep(0.95, 0.6, vN.y);
      #endif
      gl_FragColor = vec4(c * (uK.x + uK.y * f) + mix(cA, vec3(1.0), 0.45) * sheen + vec3(1.0, 0.86, 0.62) * pow(max(dot(r, uSun), 0.0), 180.0) * 2.0, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  m.userData.linearOut = true; return m;
}
