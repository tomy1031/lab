// courses/bokor/land.js — the table mountain: the ground by the road, the forest on its flanks seen from above, the coast
// and the gulf far below, the sea of clouds under the edge and the banks that drift across the road.
import * as THREE from 'three';
import { texture } from '../../engine/assets.js';
import { open, patch, kitTexture, roadFinder, groundAssets, shapeDist } from '../../track/kit/index.js';
import { fbm2 } from '../../track/kit/land.js';
import { sunDirOf, light } from '../../track/sky.js';
import { makeRng, mod } from '../../engine/util.js';
import { mountain, sm, mix, LOW } from './place.js';

const T = 'courses/bokor/';
export const LAND_ASSETS = [...groundAssets('meadow', 'gravel', 'rock', 'litter'), T + 'canopy.webp', T + 'canopy_n.webp', T + 'lowland.webp', T + 'clouds.webp'];

const col = (h) => new THREE.Color(h);

/** the ground near the road. Returns inside(x, z): metres into the plateau (negative: over the edge) */
export function ground(ctx, P) {
  const { track } = ctx, K = open(ctx), N = track.N, near = roadFinder(track);
  const side = (x, z, k) => (x - track.P[k].x) * track.R[k].x + (z - track.P[k].z) * track.R[k].z;
  // the wet forest of the foot and the climb: the west side of the mountain (by place, not by lap: no seam in the middle of the table)
  const wood = (x, z) => { const n = (fbm2(x * 0.02 + 3, z * 0.02, 3) - 0.5) * 50; return (1 - sm(-88, -48, x + n)) * sm(-132, -92, z + n * 0.6); };
  const Y = P.yeay, court = [Y.x + Math.sin(Y.ry) * 11, Y.z + Math.cos(Y.ry) * 11], xz = (f, d) => { const p = P.at(f, d); return [p.x, p.z]; };
  const paths = [{ path: [xz(0.2, 13), xz(0.208, 24), xz(0.2165, 33), xz(0.226, 38), xz(0.235, 31), xz(0.241, 14)], width: 1 }, { path: [xz(0.1115, -13), xz(0.114, -22), [P.church.x + Math.sin(P.church.ry) * 6, P.church.z + Math.cos(P.church.ry) * 6]], width: 1.4 }];
  K.terrain({ size: 760, below: 0.42, shape: mountain(track, P), apron: 0, macro: 0.021,
    layers: [{ tex: 'meadow', colors: ['#465427', '#7d7a40'], size: 3.2 }, { tex: 'gravel', colors: ['#93876f', '#c8bb9a'], size: 3.4, contrast: 0.8 }, { tex: 'rock', colors: ['#38342f', '#857b70'], size: 5.5, relief: 1.5, contrast: 1.2 }, { tex: 'litter', colors: ['#3f4a22', '#5c6330'], size: 2.6 }],
    auto: { road: 1, steep: 2, patch: 0 }, roadBand: 2.6, slope: [0.75, 1.25],
    mix(x, y, z, i) { // sand and flat rock between the plants up on the heath, leaves and fern floor in the wet forest
      const w = wood(x, z), n = fbm2(x * 0.045 + 9, z * 0.045, 3), r = fbm2(x * 0.03 - 31, z * 0.03 + 4, 3);
      const plaza = Math.max(1 - sm(21, 24, Math.hypot(x - court[0], z - court[1]) + (n - 0.5) * 5), 0), sand = 1 - sm(1.3, 2.6, Math.min(...paths.map((p) => shapeDist(p, x, z))) + (n - 0.5) * 3); // the white sand paths of the heath
      return [Math.max(sm(0.6, 0.72, n) * 0.6 * (1 - w), plaza, sand), sm(0.55, 0.68, r) * 0.9 * sm(0.22, 0.55, i.slope) * (1 - plaza), Math.max(w * sm(2, 8, i.edge), sm(0.55, 0.75, n) * w)];
    },
  });
  return { wood, side: (x, z) => { const q = near(x, z); return { edge: q.d - track.wallD(q.k), k: q.k, s: Math.sign(side(x, z, q.k)), f: q.k / N }; } };
}

/** the forest on the flanks: one bumpy sheet with the crowns as its skin. Close to the edge real trees stand in front of it */
export function flanks(ctx, P, G) {
  const { quality } = ctx, K = open(ctx), step = quality === 'high' ? 8 : quality === 'mid' ? 10 : 13, b = ctx.track.bounds(), x0 = b.min.x - 215, z0 = b.min.z - 215, nx = Math.ceil((b.max.x - b.min.x + 430) / step), nz = Math.ceil((b.max.z - b.min.z + 430) / step);
  const pos = [], uv = [], cc = [], idx = [], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), dark = col('#8fa08c'), pale = col('#dfe6c0'), c = col('#fff');
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * step + (fbm2(i * 0.7, j * 0.7, 1) - 0.5) * step * 0.6, z = z0 + j * step + (fbm2(i * 0.7 + 50, j * 0.7, 1) - 0.5) * step * 0.6, q = G.side(x, z); if (q.s > 0 || q.edge < 6) continue;
    const y = K.height(x, z), by = ctx.track.P[q.k].y, below = by - y, m = Math.max(sm(9, 26, below), 0), h = -2.5 + m * (6.5 + 7 * (fbm2(x * 0.045, z * 0.045, 2) - 0.35));
    if (y < LOW - 5 && m > 0.99) { /* still drawn: it dips under the lowland */ }
    id[j * (nx + 1) + i] = pos.length / 3; pos.push(x, y + h, z); uv.push(x / 105, -z / 105); c.copy(dark).lerp(pale, fbm2(x * 0.012, z * 0.012, 3)); cc.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = id[j * (nx + 1) + i], d = id[j * (nx + 1) + i + 1], e = id[(j + 1) * (nx + 1) + i], f = id[(j + 1) * (nx + 1) + i + 1]; if (a < 0 || d < 0 || e < 0 || f < 0) continue; idx.push(a, e, d, d, e, f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: texture(T + 'canopy.webp'), normalMap: texture(T + 'canopy_n.webp', { srgb: false }), normalScale: new THREE.Vector2(1.5, 1.5), vertexColors: true, roughness: 0.95 }));
  m.name = 'bokor-flanks'; K.add(m); spurs(ctx, m.material); return m;
}

// the next spurs of the mountain: dark forested ridges that run out into the haze, one behind the other. [x, z, height of the crest], half width
const SPURS = [
  [[[330, -470, 66], [390, -300, 58], [440, -150, 40], [500, 0, 34], [540, 150, 8], [620, 300, -22], [700, 430, -70]], 150],
  [[[640, -720, 96], [800, -480, 92], [930, -260, 70], [1060, 0, 52], [1180, 260, 20], [1300, 520, -30], [1380, 680, -72]], 260],
  [[[-430, 150, 40], [-440, 290, 30], [-430, 400, 4], [-400, 520, -30], [-380, 620, -70]], 140],
  [[[-560, -420, 84], [-740, -120, 92], [-860, 180, 66], [-960, 460, 24], [-1040, 700, -34], [-1080, 840, -74]], 280],
];
function spurs(ctx, mat) {
  const pos = [], uv = [], cc = [], idx = [], c = col('#fff'), dark = col('#7f9480'), pale = col('#dfe6c0'), step = ctx.quality === 'high' ? 15 : 24;
  for (const [path, wide] of SPURS) {
    const crv = new THREE.CatmullRomCurve3(path.map(([x, z, y]) => new THREE.Vector3(x, y, z))), nu = Math.round(crv.getLength() / step), nv = 16, row = pos.length / 3, p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i <= nu; i++) { crv.getPointAt(i / nu, p); crv.getTangentAt(i / nu, t); const l = Math.hypot(t.x, t.z) || 1; for (let j = 0; j <= nv; j++) {
      const v = (j / nv) * 2 - 1, w = v * wide * (1 + 0.35 * (fbm2(i * 0.3 + wide, v * 2, 2) - 0.5)), x = p.x - (t.z / l) * w, z = p.z + (t.x / l) * w, gully = fbm2(x * 0.011, z * 0.011, 3), crown = (fbm2(x * 0.09, z * 0.09, 2) - 0.5) * 11;
      pos.push(x, mix(LOW - 8, p.y, Math.pow(1 - Math.abs(v) ** 1.5, 1.15) * (0.72 + 0.56 * gully)) + crown * (1 - v * v), z); uv.push(x / 105, -z / 105); c.copy(dark).lerp(pale, fbm2(x * 0.012, z * 0.012, 3)); cc.push(c.r, c.g, c.b);
    } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = row + i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.name = 'bokor-spurs'; m.frustumCulled = false; open(ctx).add(m);
}

/** forest, fields, salt pans, beach and the gulf, 115 m below the edge */
export function lowland(ctx) {
  const K = open(ctx), M = 4096, map = texture(T + 'lowland.webp', { repeat: false }), g = new THREE.PlaneGeometry(M, M, 8, 8); g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
  patch(m, 'bokor-lowland', { uniforms: { bCan: { value: texture(T + 'canopy.webp') }, bWav: { value: kitTexture('tex/kit/water_n.webp', { srgb: false }) }, bT: K.U.time },
    vertex: [['#include <common>', 'varying vec3 vBw;'], ['#include <begin_vertex>', 'vBw = (modelMatrix * vec4(position, 1.0)).xyz;']],
    fragment: [
      ['#include <common>', 'uniform sampler2D bCan, bWav; uniform float bT; varying vec3 vBw; float bSea = 0.0;'],
      ['#include <map_fragment>', /* glsl */`
        { vec4 t = texture2D(map, vMapUv); bSea = smoothstep(0.7, 0.95, t.a); float wood = 1.0 - smoothstep(0.42, 0.56, t.a);
          vec3 can = texture2D(bCan, vec2(vBw.x, -vBw.z) / 105.0).rgb, c2 = texture2D(bCan, vec2(vBw.z, vBw.x) / 340.0).rgb;
          diffuseColor.rgb *= t.rgb * mix(vec3(1.0), can * c2 * vec3(48.0, 26.0, 60.0) * 0.9 + 0.12, wood * 0.85); }`, true],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.96, 0.34, bSea);', true],
      ['#include <normal_fragment_maps>', /* glsl */`
        if (bSea > 0.01) { vec2 a = texture2D(bWav, vBw.xz / 46.0 + bT * vec2(0.006, 0.004)).xy + texture2D(bWav, vBw.zx / 130.0 - bT * vec2(0.002, 0.003)).xy - 1.0;
          float far = 1.0 / (1.0 + length(vViewPosition) * 0.0016);
          normal = normalize(normal + (viewMatrix * vec4(a.x, 0.0, a.y, 0.0)).xyz * 0.34 * bSea * far); }`],
    ] });
  const s = new THREE.Mesh(g, m); s.position.set(-1848 + M / 2, LOW, -1248 + M / 2); s.name = 'bokor-lowland'; K.add(s);
  // the big island on the horizon: a long low shape, hardly darker than the haze
  const isl = [], ix = []; const n = 60; for (let i = 0; i <= n; i++) { const t = i / n, h = Math.sin(Math.PI * t) ** 0.6 * (34 + 46 * fbm2(t * 5 + 2, 0.3, 3) + 34 * Math.exp(-(((t - 0.62) / 0.13) ** 2))), x = -980 + t * 1150, z = 2350 - 260 * Math.sin(Math.PI * t); isl.push(x, LOW - 2, z, x, LOW + h * 0.55, z, x, LOW + h, z); if (i < n) for (const o of [0, 1]) { const a = i * 3 + o; ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } }
  const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.Float32BufferAttribute(isl, 3)); ig.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: (n + 1) * 3 }, (_, i) => [...light('#b9d3e2'), i % 3 ? 0.7 : 0.1]).flat(), 4)); ig.setIndex(ix);
  const im = new THREE.Mesh(ig, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false, side: THREE.DoubleSide, depthWrite: false })); im.name = 'bokor-island'; im.renderOrder = -2; K.add(im);
}

// ---- clouds -----------------------------------------------------------------------------------------------------
const CLOUD_VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 aAt, aLook, aWay; // middle, width | height, cell, opacity, phase | drift x, z, period, kind
uniform float uT; varying vec2 vU; varying vec3 vC;
void main() {
  vec3 at = aAt.xyz; float a = aLook.z, w = aAt.w, h = aLook.x;
  if (aWay.w > 0.5) { // a bank that crosses the road: comes, thins out, goes
    float t = fract(uT / aWay.z + aLook.w); at.xz += aWay.xy * (t - 0.5); a *= smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(0.7, 1.0, t)); w *= 0.8 + 0.5 * t; h *= 0.85 + 0.3 * t;
  } else at.xz += aWay.xy * sin(uT / aWay.z + aLook.w * 6.283);
  vec3 to = cameraPosition - at; float d = length(to); vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), to)), u = normalize(mix(vec3(0.0, 1.0, 0.0), cross(to / d, r), 0.45));
  vec3 transformed = at + r * position.x * w + u * position.y * h;
  a *= smoothstep(aWay.w > 0.5 ? 7.0 : 30.0, aWay.w > 0.5 ? 30.0 : 95.0, d); // never a sheet right before the eyes
  vec2 c = vec2(mod(aLook.y, 2.0), floor(aLook.y / 2.0)); vU = vec2((c.x + clamp(uv.x, 0.004, 0.996)) * 0.5, 1.0 - (c.y + 1.0 - clamp(uv.y, 0.008, 0.992)) * 0.25);
  vC = vec3(a, clamp(dot(normalize(-to), uSun), 0.0, 1.0), uv.y);
  vec4 mvPosition = viewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`.replace('uniform float uT;', 'uniform float uT; uniform vec3 uSun;');
const CLOUD_FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D map; uniform vec3 uLit, uShade; varying vec2 vU; varying vec3 vC;
void main() {
  vec4 t = texture2D(map, vU); float a = t.a * vC.x; if (a < 0.004) discard;
  float thin = 1.0 - t.a, into = pow(vC.y, 5.0);
  vec3 c = uShade * (0.45 + 0.75 * t.g) + uLit * t.r * t.r * 1.15 + uLit * into * (thin * 0.9 + 0.12); // a bright rim against the sun
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** list: [{ x, y, z, w, h, cell, a?, way?: [x, z], period?, cross? }]: soft pictures of clouds that turn to the camera, drawn from far to near */
function cloudSheet(ctx, list, name) {
  const look = ctx.scene.userData.look, n = list.length, q = new THREE.PlaneGeometry(1, 1); q.translate(0, 0, 0);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setIndex(q.index);
  const A = ['aAt', 'aLook', 'aWay'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
  const src = list.map((c, i) => [[c.x, c.y, c.z, c.w], [c.h, c.cell, c.a ?? 1, mod(i * 0.618, 1)], [...(c.way || [6, 4]), c.period ?? 40, c.cross ? 1 : 0]]);
  const m = new THREE.ShaderMaterial({ vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG, fog: true, transparent: true, depthWrite: false,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: texture(T + 'clouds.webp', { repeat: false }) }, uT: open(ctx).U.time, uSun: { value: sunDirOf(look) }, uLit: { value: new THREE.Color(...light(look.light.key[0], 0.86)) }, uShade: { value: new THREE.Color(...light('#b9cbe0', 0.72)) } } });
  m.userData.linearOut = true;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = name; mesh.renderOrder = 3; open(ctx).add(mesh);
  const order = list.map((_, i) => i), dist = new Float32Array(n), last = new THREE.Vector3(1e9, 0, 0); let share = 1;
  const fill = (cam) => { for (let i = 0; i < n; i++) dist[i] = (list[i].x - cam.x) ** 2 + (list[i].y - cam.y) ** 2 + (list[i].z - cam.z) ** 2; order.sort((a, b) => dist[b] - dist[a]); let o = 0; for (const i of order) { if (share < 1 && mod(i * 0.618, 1) > share) continue; for (let k = 0; k < 3; k++) A[k].array.set(src[i][k], o * 4); o++; } g.instanceCount = o; for (const a of A) a.needsUpdate = true; };
  const tick = (dt, t, cam) => { if (cam.position.distanceToSquared(last) > 30) { last.copy(cam.position); fill(cam.position); } };
  tick.quality = (l) => { share = l.name === 'high' ? 1 : l.name === 'mid' ? 0.75 : 0.5; last.x = 1e9; }; tick.quality(open(ctx).q); open(ctx).every(tick);
  return mesh;
}

export function clouds(ctx, G, extra = []) {
  const { track } = ctx, K = open(ctx), rng = makeRng(19), N = track.N, sea = [], banks = [], p = new THREE.Vector3();
  // the sea of clouds: thick below the palace and the first bends, open over the coast, thick again at the cape
  const cover = (f) => (f < 0.18 ? 1 : f < 0.24 ? 0.55 : f < 0.385 ? 0.16 : f < 0.56 ? 0.75 : f > 0.94 ? 1 : 0);
  for (let i = 0; i < 520 && sea.length < 96; i++) {
    const f = rng.next(), d = 95 + rng.next() ** 1.4 * 430; if (rng.next() > cover(f)) continue; track.pointAt(f * N, -d, p); const q = G.side(p.x, p.z); if (q.s > 0 || q.edge < 78) continue;
    const w = 120 + rng.next() * 150 + d * 0.16; if (sea.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 48)) continue; sea.push({ x: p.x, z: p.z, y: LOW + 34 + rng.next() * 22, w, h: w * (0.34 + rng.next() * 0.1), cell: Math.floor(rng.next() * 6), way: [9, 5], period: 30 + rng.next() * 30 });
  }
  cloudSheet(ctx, sea, 'bokor-cloudsea');
  // banks that come over the edge and cross the road, from the sea side to the plateau
  const bank = (f, n, a, spread = 0.02) => { for (let i = 0; i < n; i++) { const g = f + (rng.next() - 0.5) * spread, k = mod(Math.round(g * N), N), R = track.R[k], w = 34 + rng.next() * 26; track.pointAt(g * N, -4 + rng.next() * 14, p); banks.push({ x: p.x, z: p.z, y: track.P[k].y + 3.2 + rng.next() * 3.4, w, h: w * 0.3, cell: 6 + (i & 1), a, way: [R.x * 74, R.z * 74], period: 13 + rng.next() * 9, cross: 1 }); } };
  bank(0.03, 3, 0.4, 0.04); bank(0.415, 6, 0.62, 0.045); bank(0.455, 3, 0.5, 0.02); bank(0.955, 7, 0.62, 0.05); bank(0.35, 2, 0.3, 0.05);
  cloudSheet(ctx, [...banks, ...extra], 'bokor-mist');
}
