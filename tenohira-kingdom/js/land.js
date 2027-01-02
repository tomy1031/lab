// てのひら王国 — the place: an island whose coast can stretch and be bitten off, the sea around it, the wooden
// basin it lies in, the painted ground (streets, fields), and the sky with its sea of clouds.
//
// A coast is a table of N radii around the island's middle (kingdom units). The rules use the table of the land as
// it is; the picture uses a second table that eases toward it, so growing, washing away and mending all look alive.
import * as THREE from 'three';
import { U } from './actors.js';

const TAU = Math.PI * 2;
export const N = 144;
export const SEA_Y = -1.3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ───────────────────────── the coast
export const angleOf = (x, z) => Math.atan2(z, x);
export function radiusAt(tab, a) { const f = ((a / TAU) % 1 + 1) % 1 * N, i = f | 0, k = f - i; return tab[i % N] * (1 - k) + tab[(i + 1) % N] * k; }
export const rho = (tab, x, z) => Math.hypot(x, z) / radiusAt(tab, angleOf(x, z));
const oval = (a, hx, hz, n) => Math.pow(Math.pow(Math.abs(Math.cos(a)) / hx, n) + Math.pow(Math.abs(Math.sin(a)) / hz, n), -1 / n);
// bites: [angle, half width, depth 0…1, …]; keep: [x, z, r] places that must stay dry (houses push the coast out into capes)
export function coast(out, hx, hz, { bites = [], keep = [], seed = 0 } = {}) {
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU;
    let r = oval(a, hx + 1, hz + 1, 2.7) * (1 + 0.035 * Math.sin(2 * a + 0.7 + seed) + 0.045 * Math.sin(3 * a + 2.1 + seed) + 0.03 * Math.sin(5 * a + 4 - seed) + 0.018 * Math.sin(8 * a + 1 + seed));
    for (const [b, w, d] of bites) { const k = Math.abs(turn(a - b)) / w; if (k < 1.25) r *= 1 - d * (1 - smooth(0.55, 1.25, k)) * (1 + 0.12 * Math.sin(a * 23)); }
    out[i] = r;
  }
  const dry = () => {
    for (const [x, z, r0] of keep) {
      const d = Math.hypot(x, z), r = r0 + 1.1; if (d < 1) continue; const a0 = angleOf(x, z), w = Math.asin(Math.min(1, r / Math.max(d, r)));
      for (let i = Math.floor((a0 - w) / TAU * N); i <= Math.ceil((a0 + w) / TAU * N); i++) { const da = i / N * TAU - a0, s = d * Math.sin(da), q = r * r - s * s; if (q > 0) { const j = ((i % N) + N) % N; out[j] = Math.max(out[j], d * Math.cos(da) + Math.sqrt(q)); } }
    }
  };
  dry(); for (let p = 0; p < 3; p++) { let prev = out[N - 1]; const first = out[0]; for (let i = 0; i < N; i++) { const c = out[i], nx = i === N - 1 ? first : out[i + 1]; out[i] = prev * 0.25 + c * 0.5 + nx * 0.25; prev = c; } } dry();
  return out;
}
export const cliffAt = (a, seed = 0) => smooth(-0.05, 0.5, Math.sin(3 * a + 0.4 + seed) + 0.45 * Math.sin(5 * a + 2 + seed) - 0.55 * Math.max(0, Math.sin(a))); // 1 = rock, 0 = beach (the near side is mostly beach)
// where the water line runs, a little outside the grass
const shoreAt = (tab, a, seed) => radiusAt(tab, a) + mix(2.05, 0.3, cliffAt(a, seed));

// ───────────────────────── the island's body
const lin = (h) => new THREE.Color(h);
export class Island {
  constructor(parent, map, { seed = 0, tones = {} } = {}) {
    this.seed = seed; this.map = map;
    const T = this.T = { edge: lin(tones.edge || 0x9ad66b), sand: lin(tones.sand || 0xf6e3b0), wet: lin(tones.wet || 0xdfc48c), rock: lin(tones.rock || 0xb09a82), rock2: lin(tones.rock2 || 0x8a7664), deep: lin(0x4a9fc0), soil: lin(0xa9794a) };
    const inner = this.inner = [0, 0.3, 0.55, 0.72, 0.84, 0.93], rings = this.rings = inner.length + 5, V = rings * N;
    const g = this.g = new THREE.BufferGeometry(), idx = [];
    for (let r = 0; r < rings - 1; r++) for (let i = 0; i < N; i++) { const a = r * N + i, b = r * N + (i + 1) % N, c = a + N, d = b + N; if (r) idx.push(a, b, c); idx.push(b, d, c); }
    this.pos = new Float32Array(V * 3); this.col = new Float32Array(V * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); g.setIndex(idx);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uMap: { value: map.tex }, uSpan: { value: map.span } });
      s.vertexShader = ('varying vec2 vXZ; varying float vLow;\n' + s.vertexShader).replace('#include <begin_vertex>', '#include <begin_vertex>\n vXZ = position.xz; vLow = position.y;');
      s.fragmentShader = ('uniform sampler2D uMap; uniform float uSpan, uSnow; varying vec2 vXZ; varying float vLow;\n' + s.fragmentShader)
        .replace('#include <color_fragment>', `diffuseColor.rgb = mix( vColor.rgb, texture2D( uMap, vec2( vXZ.x, - vXZ.y ) / uSpan * 0.5 + 0.5 ).rgb, vColor.a );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.84, 0.9, 1.0 ), uSnow * 0.85 * smoothstep( -1.0, -0.2, vLow ) );`);
    };
    this.mesh = new THREE.Mesh(g, m); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh);
  }
  // tab: the coast now. old + fresh: land outside `old` is new and still bare earth (fresh 1 → 0)
  update(tab, old, fresh = 0) {
    const { pos, col, inner, T, seed } = this, I = inner.length, c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, cs = Math.cos(a), sn = Math.sin(a), R = tab[i], k = cliffAt(a, seed), was = old && fresh > 0 ? old[i] : 1e9, w = Math.sin(i * 12.9898) * 0.5 + 0.5;
      const put = (r, d, y, col0, tex) => { const j = r * N + i, near = fresh > 0 ? smooth(was - 0.8, was + 0.4, d) * fresh : 0; pos[j * 3] = cs * d; pos[j * 3 + 1] = y; pos[j * 3 + 2] = sn * d; c.copy(col0); if (near) c.lerp(T.soil, near); col[j * 4] = c.r; col[j * 4 + 1] = c.g; col[j * 4 + 2] = c.b; col[j * 4 + 3] = tex * (1 - near); };
      for (let r = 0; r < I; r++) put(r, inner[r] * (R - 0.5), 0, T.edge, 1);
      put(I, R - 0.35, 0, T.edge, 0.65); put(I + 1, R + 0.05, -0.12, T.edge, 0.1);
      put(I + 2, R + mix(0.75, 0.3 + w * 0.25, k), mix(-0.5, -0.8, k), k > 0.5 ? T.rock : T.sand, 0);
      put(I + 3, R + mix(2.3, 0.45 + w * 0.3, k), mix(-1.36, -1.6, k), k > 0.5 ? T.rock2 : T.wet, 0);
      put(I + 4, R + mix(4.2, 1.4, k), -2.8, T.deep, 0);
    }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true;
  }
}

// ───────────────────────── the sea: a field of distances to the nearest shore drives its colour and its foam
const S = 96;
export class Sea {
  constructor(parent) {
    this.sh = {}; this.data = new Uint8Array(S * S); this.tex = new THREE.DataTexture(this.data, S, S, THREE.RedFormat); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1;
    this.box = { value: new THREE.Vector4(-24, -24, 48, 48) }; this.tone = { deep: { value: lin(0x2f8fd6) }, shal: { value: lin(0x7fe0e0) }, foam: { value: 1 } };
    const R = 16, M = 96, idx = []; this.R = R; this.M = M; this.pos = new Float32Array(R * M * 3); const g = this.g = new THREE.BufferGeometry();
    for (let r = 0; r < R - 1; r++) for (let i = 0; i < M; i++) { const a = r * M + i, b = r * M + (i + 1) % M, c = a + M, d = b + M; if (r) idx.push(a, b, c); idx.push(b, d, c); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setIndex(idx);
    const m = new THREE.MeshLambertMaterial({ flatShading: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uD: { value: this.tex }, uBox: this.box, uDeep: this.tone.deep, uShal: this.tone.shal, uFoam: this.tone.foam });
      s.vertexShader = ('uniform float uTime; varying vec2 vXZ;\n' + s.vertexShader).replace('#include <begin_vertex>', `#include <begin_vertex>
        vXZ = position.xz;
        transformed.y += 0.075 * sin( position.x * 0.9 + uTime * 1.1 ) + 0.07 * sin( position.z * 1.1 - uTime * 0.9 + position.x * 0.4 ) + 0.04 * sin( ( position.x - position.z ) * 1.9 + uTime * 1.7 );`);
      s.fragmentShader = ('uniform float uTime, uFoam, uNight; uniform sampler2D uD; uniform vec4 uBox; uniform vec3 uDeep, uShal; varying vec2 vXZ;\n' + s.fragmentShader)
        .replace('#include <map_fragment>', `
          float d = texture2D( uD, ( vXZ - uBox.xy ) / uBox.zw ).r * 14.0 - 2.0;
          float w = sin( vXZ.x * 1.7 + uTime * 0.7 ) * 0.5 + sin( vXZ.y * 2.1 - uTime * 0.5 ) * 0.5, w2 = sin( ( vXZ.x + vXZ.y ) * 3.1 + uTime ) * 0.5;
          diffuseColor.rgb = mix( uShal, uDeep, smoothstep( 0.2, 6.5, d + w * 0.35 ) );
          float t1 = fract( uTime * 0.16 ), t2 = fract( uTime * 0.16 + 0.5 );
          float lap = smoothstep( 0.32, 0.05, abs( d - 0.25 - 0.16 * w ) );
          float n1 = sin( vXZ.x * 0.63 + vXZ.y * 0.37 + 1.0 ) + sin( vXZ.y * 0.81 - vXZ.x * 0.29 ) + w2 * 0.6;
          float r1 = smoothstep( 0.24 * smoothstep( -0.7, 1.2, n1 ) + 0.02, 0.0, abs( d - 3.8 * ( 1.0 - t1 ) - 0.2 - w * 0.3 ) ) * sin( t1 * 3.1416 );
          float r2 = smoothstep( 0.24 * smoothstep( -0.7, 1.2, - n1 ) + 0.02, 0.0, abs( d - 3.8 * ( 1.0 - t2 ) - 0.2 - w * 0.3 ) ) * sin( t2 * 3.1416 );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1.0 ), clamp( lap * 0.9 + ( r1 + r2 ) * 0.6, 0.0, 0.95 ) * uFoam );
          vec2 q = vXZ + vec2( sin( vXZ.y * 0.83 + uTime * 0.3 ), sin( vXZ.x * 0.71 - uTime * 0.23 ) ) * 1.3;
          float gl = sin( q.x * 2.3 + uTime * 0.9 ) * sin( q.y * 5.9 - uTime * 0.7 ) * ( 0.5 + 0.5 * sin( q.x * 0.61 - q.y * 0.47 + uTime * 0.8 ) );
          diffuseColor.rgb += vec3( 0.4, 0.42, 0.4 ) * smoothstep( 0.70, 0.9, gl ) * smoothstep( 1.0, 4.0, d ) * ( 1.0 - 0.6 * uNight );`);
    };
    this.mesh = new THREE.Mesh(g, m); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh);
  }
  // the basin: half sizes and centre
  shape(tx, tz, cz) {
    const { R, M, pos } = this; this.tx = tx; this.tz = tz; this.cz = cz;
    for (let r = 0; r < R; r++) for (let i = 0; i < M; i++) { const a = i / M * TAU, d = basin(a, tx, tz) * r / (R - 1), j = (r * M + i) * 3; pos[j] = Math.cos(a) * d; pos[j + 1] = SEA_Y; pos[j + 2] = cz + Math.sin(a) * d; }
    this.g.attributes.position.needsUpdate = true; this.box.value.set(-tx, cz - tz, tx * 2, tz * 2);
  }
  // shores: [{ tab, x, z, seed } | { r, x, z }]
  soundings(shores) {
    const { data, tx, tz, cz } = this; for (const s of shores) if (s.tab) { s.sh = this.sh[s.seed] ||= new Float32Array(N); for (let i = 0; i < N; i++) s.sh[i] = shoreAt(s.tab, i / N * TAU, s.seed); }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = (i + 0.5) / S * 2 * tx - tx, z = cz - tz + (j + 0.5) / S * 2 * tz; let d = 12;
      for (const s of shores) { const dx = x - s.x, dz = z - s.z, q = Math.hypot(dx, dz); d = Math.min(d, s.tab ? q - radiusAt(s.sh, angleOf(dx, dz)) : q - s.r); }
      data[j * S + i] = clamp((d + 2) / 14, 0, 1) * 255;
    }
    this.tex.needsUpdate = true;
  }
}
export const basin = (a, tx, tz) => oval(a, tx, tz, 3.2);

// the wooden basin
export class Basin {
  constructor(parent) {
    const M = this.M = 72, prof = this.prof = [[-0.15, -1.9, 0x7a4d2c], [-0.15, -0.72, 0x9a6540], [0.12, -0.5, 0xc98d58], [0.95, -0.5, 0xc98d58], [1.25, -0.8, 0xa66e44], [1.05, -2.2, 0x95603a], [0.2, -3.3, 0x7f5030], [-2.2, -3.9, 0x5f3c24]], Pn = prof.length;
    this.pos = new Float32Array(Pn * M * 3); const col = new Float32Array(Pn * M * 3), idx = [], c = new THREE.Color(), g = this.g = new THREE.BufferGeometry();
    for (let p = 0; p < Pn; p++) for (let i = 0; i < M; i++) { const v = 0.9 + 0.2 * (Math.sin((i >> 2) * 37.7) * 0.5 + 0.5); c.set(prof[p][2]).multiplyScalar(v).toArray(col, (p * M + i) * 3); if (p < Pn - 1) { const a = p * M + i, b = p * M + (i + 1) % M, d = a + M, e = b + M; idx.push(a, b, d, b, e, d); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; parent.add(this.mesh);
  }
  shape(tx, tz, cz) {
    const { M, pos, prof } = this;
    prof.forEach(([o, y], p) => { for (let i = 0; i < M; i++) { const a = i / M * TAU, d = basin(a, tx, tz) + o, j = (p * M + i) * 3; pos[j] = Math.cos(a) * d; pos[j + 1] = y; pos[j + 2] = cz + Math.sin(a) * d; } });
    this.g.attributes.position.needsUpdate = true;
  }
}

// ───────────────────────── the painted ground: grass, streets, yards, fields (repainted when the town changes)
export const SEASONS = [
  { name: 'はる', icon: '🌸', grass: '#93d368', light: '#b4e57f', dark: '#79c057', edge: 0xa2dc72, flowers: ['#ffffff', '#ffb7d0', '#ffe066'], leaves: [0x7cc25a, 0x8fd06a, 0xf7a8c8, 0xffc2d8, 0xf292b8, 0x6fb84f], pine: [0x4e9a4a, 0x5aa850], wheat: 0xb9d66a, wheatRipe: 0xe8c95a },
  { name: 'なつ', icon: '🌻', grass: '#7ecb58', light: '#9fdc6a', dark: '#63b448', edge: 0x8bd45f, flowers: ['#ffd43b', '#ffffff', '#ff922b'], leaves: [0x4fae48, 0x5dbb50, 0x6cc75a, 0x3f9c44], pine: [0x2f8a4a, 0x3a9550], wheat: 0xe8d05a, wheatRipe: 0xf0c94e },
  { name: 'あき', icon: '🍁', grass: '#bcc460', light: '#d6d274', dark: '#a3aa4e', edge: 0xc9cc6a, flowers: ['#e8590c', '#ffd43b', '#c2255c'], leaves: [0xe8743a, 0xf2a13c, 0xd9503a, 0xf0c04a, 0xc9682f], pine: [0x5a8a3c, 0x6f9440], wheat: 0xf0b93e, wheatRipe: 0xf0b93e },
  { name: 'ふゆ', icon: '❄️', grass: '#a9c99a', light: '#c3dbb4', dark: '#94b888', edge: 0xc4d8bc, flowers: ['#ffffff'], leaves: [0xa8b89a, 0x9aa98c, 0xb8c4ac], pine: [0x3f7a52, 0x4a8a5e], wheat: 0xb09a6a, wheatRipe: 0xb09a6a },
];
export class Ground {
  constructor(span = 40, size = 1024) {
    this.span = span; this.size = size; this.c = document.createElement('canvas'); this.c.width = this.c.height = size; this.x = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const seed = this.seed = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) seed.push([r(), r(), r(), r()]);
  }
  // o: { season, houses: [[x, z, r, done]], fields: [[x, z, r, dry]], era, plaza, lost }
  paint({ season = SEASONS[0], houses = [], fields = [], era = 0, roads = [] }) {
    const { x: c, size, span, seed } = this, k = size / (2 * span), X = (v) => (v + span) * k;
    c.globalAlpha = 1; c.fillStyle = season.grass; c.fillRect(0, 0, size, size);
    for (let i = 0; i < 260; i++) { const [a, b, r, q] = seed[i]; c.globalAlpha = 0.16 + q * 0.16; c.fillStyle = i % 2 ? season.light : season.dark; c.beginPath(); c.ellipse(a * size, b * size, (1.2 + r * 3.4) * k, (0.9 + r * 2) * k, q * 3, 0, TAU); c.fill(); }
    // streets: earth in a village, laid stone in a town
    const stone = era >= 2, way = stone ? (era >= 4 ? '#ddd3c0' : '#d8c7a6') : '#dcc08a', rim = stone ? '#b5a488' : '#c3a670';
    c.lineCap = c.lineJoin = 'round';
    for (const [w, col, al] of [[1.55, rim, 0.55], [1.15, way, 1]]) { c.lineWidth = w * k; c.strokeStyle = col; c.globalAlpha = al; c.beginPath(); for (const [x0, z0, mx, mz, x1, z1] of roads) { c.moveTo(X(x0), X(z0)); c.quadraticCurveTo(X(mx), X(mz), X(x1), X(z1)); } c.stroke(); }
    if (stone) { c.globalAlpha = 0.4; c.fillStyle = rim; for (const [x0, z0, mx, mz, x1, z1] of roads) for (let t = 0.03; t < 1; t += 0.05) { const u = 1 - t, px = u * u * x0 + 2 * u * t * mx + t * t * x1, pz = u * u * z0 + 2 * u * t * mz + t * t * z1, s = Math.sin(t * 91 + x1) * 0.35; c.fillRect(X(px + s), X(pz - s), 0.22 * k, 0.12 * k); } }
    // the plaza
    c.globalAlpha = 1; c.fillStyle = rim; c.beginPath(); c.arc(X(0), X(1.5), 3.75 * k, 0, TAU); c.fill(); c.fillStyle = way; c.beginPath(); c.arc(X(0), X(1.5), 3.5 * k, 0, TAU); c.fill();
    if (stone) { c.strokeStyle = rim; c.globalAlpha = 0.6; c.lineWidth = 0.07 * k; for (const r of [1.1, 1.9, 2.7]) { c.beginPath(); c.arc(X(0), X(1.5), r * k, 0, TAU); c.stroke(); } for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r0 = i % 2 ? 1.9 : 1.1; c.beginPath(); c.moveTo(X(Math.cos(a) * r0), X(1.5 + Math.sin(a) * r0)); c.lineTo(X(Math.cos(a) * 3.5), X(1.5 + Math.sin(a) * 3.5)); c.stroke(); } if (era >= 4) { c.globalAlpha = 0.9; c.fillStyle = '#e7b04a'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.beginPath(); c.arc(X(Math.cos(a) * 3.1), X(1.5 + Math.sin(a) * 3.1), 0.17 * k, 0, TAU); c.fill(); } } }
    // fields with furrows
    for (const [fx, fz, r, dry] of fields) { c.globalAlpha = 1; c.save(); c.beginPath(); c.ellipse(X(fx), X(fz), r * k, r * 0.92 * k, 0, 0, TAU); c.clip(); c.fillStyle = dry ? '#b59468' : '#a97f4c'; c.fillRect(X(fx - r), X(fz - r), 2 * r * k, 2 * r * k); c.strokeStyle = dry ? '#9c7d55' : '#8f6a3d'; c.lineWidth = 0.16 * k; for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(X(fx + i * 0.5), X(fz - r)); c.lineTo(X(fx + i * 0.5), X(fz + r)); c.stroke(); } c.restore(); }
    // yards: a trodden, shaded patch grounds every house
    for (const [hx, hz, r, done] of houses) { const g = c.createRadialGradient(X(hx), X(hz), r * 0.45 * k, X(hx), X(hz), r * 1.25 * k); g.addColorStop(0, done ? 'rgba(92,74,48,.62)' : 'rgba(140,104,64,.85)'); g.addColorStop(0.62, 'rgba(120,98,60,.34)'); g.addColorStop(1, 'rgba(120,98,60,0)'); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(X(hx - r * 1.3), X(hz - r * 1.3), r * 2.6 * k, r * 2.6 * k); }
    // little flowers in the grass
    for (let i = 260; i < 860; i++) { const [a, b, r, q] = seed[i]; c.globalAlpha = 0.85; c.fillStyle = season.flowers[(q * season.flowers.length) | 0]; const px = a * size, pz = b * size, wx = px / k - span, wz = pz / k - span; if (houses.some((h) => Math.hypot(h[0] - wx, h[1] - wz) < h[2]) || Math.hypot(wx, wz - 1.5) < 3.8) continue; c.beginPath(); c.arc(px, pz, (0.05 + r * 0.06) * k, 0, TAU); c.fill(); }
    c.globalAlpha = 1; this.tex.needsUpdate = true;
  }
}
// streets: every house is tied to the nearest place already on the net, starting at the plaza
export function streets(doors, gate) {
  const net = [[0, 1.5, 0]], left = doors.map((d) => [...d]), out = []; if (gate) left.push(gate);
  while (left.length) {
    let bi = 0, bj = 0, best = 1e9;
    for (let i = 0; i < left.length; i++) for (let j = 0; j < net.length; j++) { const d = Math.hypot(left[i][0] - net[j][0], left[i][1] - net[j][1]) + net[j][2] * 0.28; if (d < best) { best = d; bi = i; bj = j; } }
    const [x, z] = left.splice(bi, 1)[0], [x0, z0, l0] = net[bj], dx = x - x0, dz = z - z0, w = Math.sin(x * 1.7 + z * 2.3) * 0.16;
    out.push([x0, z0, (x + x0) / 2 - dz * w, (z + z0) / 2 + dx * w, x, z]); net.push([x, z, l0 + Math.hypot(dx, dz)]);
  }
  return out;
}

// ───────────────────────── sky
// [time of day, zenith, upper haze, horizon, clouds below, sunlight, its strength, hemisphere strength, sea deep, sea shallow]
const DAY = [
  [0, 0x6db7f2, 0xbfe3ff, 0xffeecf, 0xffffff, 0xffe9c8, 2.0, 1.35, 0x3a97da, 0x86e4e0], [0.12, 0x3f9cee, 0x9ad4ff, 0xe3f5ff, 0xffffff, 0xfff3dc, 2.35, 1.45, 0x2f8fd6, 0x7fe3e2],
  [0.6, 0x3f9cee, 0xa6d8ff, 0xfdeed6, 0xffffff, 0xfff0d0, 2.35, 1.4, 0x2f8fd6, 0x7fe0e0], [0.74, 0x4a93e0, 0xbcd3f0, 0xffd08a, 0xffe9cf, 0xffd394, 2.45, 1.2, 0x3585c4, 0x9adfd0],
  [0.85, 0x5b6fbe, 0xe79aa0, 0xffad66, 0xffc9ae, 0xffa860, 2.1, 0.95, 0x3a6fae, 0xf0b890], [0.93, 0x35407f, 0x9a6fa8, 0xf0906a, 0xb79ac8, 0xc99ad8, 1.1, 0.8, 0x2f4f8f, 0x8a86c0], [1, 0x0f1a44, 0x2a3a78, 0x55609a, 0x6673ad, 0x9fb4ff, 0.95, 0.75, 0x1d3a78, 0x4a78b8],
].map((r) => r.map((v, i) => (i === 0 || i === 6 || i === 7 ? v : new THREE.Color(v))));
export class Sky {
  constructor(scene, puffGeo) {
    this.g = new THREE.Group(); scene.add(this.g); this.now = DAY[0].map((v) => (v.isColor ? v.clone() : v));
    const u = this.u = { a: { value: this.now[1] }, b: { value: this.now[2] }, c: { value: this.now[3] }, d: { value: this.now[4] }, s: { value: new THREE.Vector3(0.5, 0.2, -1).normalize() }, k: { value: 0 } };
    const dome = this.dome = new THREE.Mesh(new THREE.SphereGeometry(40, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec3 vC; uniform vec3 a, b, c, d, s; uniform float k; void main() { vec3 n = normalize( position ); float h = n.y; vec3 q = h > 0.0 ? mix( mix( c, b, smoothstep( 0.0, 0.22, h ) ), a, smoothstep( 0.12, 0.8, h ) ) : mix( c, d, smoothstep( 0.0, 0.08, -h ) ); float g = max( 0.0, dot( n, s ) ); q += c * ( pow( g, 6.0 ) * 0.35 + pow( g, 40.0 ) * 0.5 ) * k; vC = q; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4( vC, 1.0 ); \n#include <colorspace_fragment>\n }' })); dome.renderOrder = -10; dome.frustumCulled = false; this.g.add(dome);
    // stars and a moon
    const P = [], C = []; for (let i = 0; i < 420; i++) { const y = Math.random() * 0.95 + 0.04, a = Math.random() * TAU, r = Math.sqrt(1 - y * y), b = 0.35 + Math.random() * 0.65; P.push(Math.cos(a) * r * 38, y * 38, Math.sin(a) * r * 38); C.push(b, b, b * (0.85 + Math.random() * 0.3)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); this.stars.renderOrder = -9; this.stars.frustumCulled = false; this.g.add(this.stars);
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0 })); this.moon.position.set(-13, 12, -30); this.moon.renderOrder = -8; this.g.add(this.moon);
    // the sea of clouds under the basin
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = 12 + Math.random() * 34, al = 0.12 + Math.random() * 0.2; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { if (px + ox + r < 0 || px + ox - r > 256 || py + oy + r < 0 || py + oy - r > 256) continue; const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, `rgba(255,255,255,${al})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); } }
    const ct = new THREE.CanvasTexture(cv); ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(34, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { ...U, m: { value: ct }, c: u.c, d: u.d, b: u.b, a: u.a },
      vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: 'varying vec2 p; uniform sampler2D m; uniform vec3 a, c, d, b; uniform float uTime; void main() { float e = texture2D( m, p * 0.10 + uTime * vec2( 0.004, 0.0015 ) ).r, q = texture2D( m, p * 0.27 - uTime * vec2( 0.003, 0.004 ) ).r; float n = texture2D( m, p * 0.83 + uTime * vec2( 0.006, -0.003 ) ).r; float k = smoothstep( 0.2, 0.85, e * 0.72 + q * 0.36 + ( n - 0.35 ) * 0.42 * smoothstep( 7.0, 1.0, length( p ) ) ); vec3 col = mix( mix( a, b, 0.55 ), d, k ); gl_FragColor = vec4( mix( col, mix( c, d, 0.15 ), smoothstep( 5.0, 26.0, length( p ) ) ), 1.0 ); \n#include <colorspace_fragment>\n }' }));
    this.floor.renderOrder = -7; this.floor.position.y = -0.75; this.g.add(this.floor);
    // clouds that drift around the kingdom
    const n = 21, im = this.puffs = new THREE.InstancedMesh(puffGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x000000 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    this.puffG = new THREE.Group(); for (let i = 0; i < n; i++) { const a = i / n * TAU + (i % 3) * 0.1, r = 2.0 + (i % 5) * 1.1 + (i % 2) * 2.2, k = 0.1 + (i % 4) * 0.055 + r * 0.035; m.compose(p.set(Math.cos(a) * r, -0.5 + (i % 7) * 0.03 + (i % 6 === 0 ? 0.75 + r * 0.1 : 0), Math.sin(a) * r), q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a * 3), s.set(k * 1.3, k * 0.8, k)); im.setMatrixAt(i, m); }
    im.frustumCulled = false; this.puffG.add(im); this.g.add(this.puffG);
  }
  // t: 0 = morning … 1 = night. Fills `now` with the colours of the moment.
  set(t) {
    let i = 0; while (i < DAY.length - 2 && t > DAY[i + 1][0]) i++;
    const a = DAY[i], b = DAY[i + 1], k = smooth(0, 1, (t - a[0]) / (b[0] - a[0]));
    this.now.forEach((v, j) => { if (!j) return; if (v.isColor) v.copy(a[j]).lerp(b[j], k); else this.now[j] = mix(a[j], b[j], k); });
    const night = smooth(0.86, 1, t); this.night = night; this.stars.material.opacity = night; this.stars.visible = night > 0.01; this.moon.material.opacity = night; this.moon.visible = night > 0.01;
    this.u.k.value = smooth(0.55, 0.85, t) * (1 - night); this.puffs.material.emissive.copy(this.now[4]).multiplyScalar(0.32); this.puffs.material.color.copy(this.now[4]);
    return this.now;
  }
}
