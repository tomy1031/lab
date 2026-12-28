// world/props.js — what lies on the ground looks like what it is: a log is a log, a fish is a fish. Each item is one
// small vertex-coloured mesh (built once per item and shared), a little larger than life so that it shows in the grass.
import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { itemDef } from '../data/items.js';
import { buildTool, GRIP } from '../player/viewmodel.js';
import { packGeometry } from './pack.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const M = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true });

/** a tiny kit: every call adds one coloured part to the prop */
class Kit {
  constructor(seed) { this.g = new THREE.Group(); this.r = new RNG(seed); }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(geo, M(color)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); this.g.add(m); return m;
  }
  stick(a, b, r0, r1, color, seg = 6, end = null) {
    const d = b.clone().sub(a), m = this.add(new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1, !!end), color); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.clone().normalize());
    if (end) for (const [p, r, s] of [[a, r0, -1], [b, r1, 1]]) { const c = this.add(new THREE.CircleGeometry(r, seg), end); c.position.copy(p); c.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().normalize().multiplyScalar(s)); const h = this.add(new THREE.CircleGeometry(r * 0.45, seg), new THREE.Color(end).multiplyScalar(0.82)); h.position.copy(p).addScaledVector(d.clone().normalize(), s * 0.002); h.quaternion.copy(c.quaternion); }
    return m;
  }
  ball(r, color, x, y, z, sx = 1, sy = 1, sz = 1, d = 1) { return this.add(new THREE.IcosahedronGeometry(r, d), color, x, y, z, 0, sx === sz ? this.r.float(0, 6) : 0, 0, sx, sy, sz); }
  stone(r, color, x = 0, z = 0, flat = 0.7) { return this.add(new THREE.DodecahedronGeometry(r, 0), color, x, r * flat * 0.6, z, this.r.float(0, 1), this.r.float(0, 6), 0, 1.15, flat, 0.95); }
  leaf(color, len, w, yaw, x = 0, y = 0.02, z = 0, lift = 0.25) {
    const p = [], tri = (a, b, c) => p.push(...a, ...b, ...c), mid = [len * 0.55, lift * len * 0.5, 0], tip = [len, 0.01, 0];
    tri([0, 0, 0], [len * 0.3, lift * len * 0.3, w], mid); tri([len * 0.3, lift * len * 0.3, w], tip, mid); tri([0, 0, 0], mid, [len * 0.3, lift * len * 0.3, -w]); tri([len * 0.3, lift * len * 0.3, -w], mid, tip);
    p.push(...[0, 1, 2, 3].flatMap((k) => [2, 1, 0].flatMap((j) => p.slice(k * 9 + j * 3, k * 9 + j * 3 + 3)))); // both sides
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return this.add(g, color, x, y, z, 0, yaw, 0);
  }
  coil(color, R, r, turns = 3) { for (let i = 0; i < turns; i++) this.add(new THREE.TorusGeometry(R * (1 - i * 0.1), r, 5, 14), i % 2 ? new THREE.Color(color).multiplyScalar(0.86) : color, this.r.float(-0.01, 0.01), r + i * r * 1.3, this.r.float(-0.01, 0.01), Math.PI / 2 + this.r.float(-0.08, 0.08)); }
  fish(L, back, belly) {
    this.ball(0.5, back, 0, L * 0.09, 0, L * 0.68, L * 0.17, L * 0.3, 1); this.ball(0.5, belly, L * 0.02, L * 0.07, L * 0.03, L * 0.6, L * 0.14, L * 0.27, 1);
    const t = [-L * 0.28, L * 0.1, 0, -L * 0.5, L * 0.1, L * 0.16, -L * 0.42, L * 0.1, 0, -L * 0.28, L * 0.1, 0, -L * 0.42, L * 0.1, 0, -L * 0.5, L * 0.1, -L * 0.16], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t, 3)); this.add(g, back);
    this.ball(L * 0.022, '#111111', L * 0.2, L * 0.18, L * 0.07, 1, 1, 1, 0); this.ball(L * 0.022, '#111111', L * 0.2, L * 0.18, -L * 0.07, 1, 1, 1, 0);
  }
  bunch(colors, n, len, spread = 0.35) { for (let i = 0; i < n; i++) { const a = this.r.float(-spread, spread), y = this.r.float(0.01, 0.05); this.stick(V(-len / 2, y, a * 0.08), V(len / 2 * this.r.float(0.8, 1.1), y + this.r.float(0, 0.05), a * len * 0.5), 0.005, 0.002, colors[i % colors.length], 3); } }
}

const wood = { bark: '#6b4a30', end: '#d9b27c', pale: '#a98a5c' };
const B = {
  log(k) { k.stick(V(-0.72, 0.16, 0), V(0.72, 0.15, 0.03), 0.165, 0.145, '#6a4c33', 8, wood.end); k.stick(V(0.3, 0.26, 0), V(0.38, 0.4, 0.05), 0.035, 0.028, '#5d422c', 5, wood.end); },
  branch(k, n) { for (let i = 0; i < Math.min(3, n); i++) { const z = (i - 1) * 0.09, y = 0.035 + (i === 1 ? 0.05 : 0), a = k.r.float(-0.12, 0.12); k.stick(V(-0.55, y, z - a), V(0.05, y + 0.03, z), 0.028, 0.024, '#7a5636', 5, wood.end); k.stick(V(0.05, y + 0.03, z), V(0.6, y + 0.01, z + a + 0.05), 0.024, 0.012, '#7a5636', 5); k.stick(V(0.1, y + 0.03, z), V(0.36, y + 0.1, z + 0.18), 0.012, 0.006, '#6b4a30', 4); k.leaf('#5f8f35', 0.13, 0.04, 0.4 + i, 0.36, y + 0.1, z + 0.18); } },
  twig(k, n) { for (let i = 0; i < Math.min(7, 2 + n); i++) k.stick(V(-0.2 + k.r.float(-0.04, 0.04), 0.012 + i * 0.006, k.r.float(-0.07, 0.07)), V(0.2 + k.r.float(-0.05, 0.05), 0.02 + i * 0.005, k.r.float(-0.09, 0.09)), 0.009, 0.005, i % 2 ? '#7a5636' : '#8f6b45', 4); },
  pole(k) { k.stick(V(-0.95, 0.03, 0), V(0.95, 0.03, 0.02), 0.028, 0.022, '#8b6b43', 6, wood.end); },
  bent_wood(k) { k.stick(V(-0.4, 0.03, 0), V(0, 0.05, 0.12), 0.024, 0.024, '#8b6b43', 5, wood.end); k.stick(V(0, 0.05, 0.12), V(0.4, 0.03, 0), 0.024, 0.02, '#8b6b43', 5, wood.end); },
  driftwood(k) { k.stick(V(-0.5, 0.07, 0), V(0.5, 0.06, 0.08), 0.07, 0.05, '#b3a48a', 6, '#cfc3aa'); k.stick(V(0.1, 0.09, 0.04), V(0.34, 0.22, -0.1), 0.028, 0.014, '#a4957b', 5); },
  firewood(k, n) { for (let i = 0; i < Math.min(4, n + 1); i++) k.stick(V(-0.22, 0.05 + (i > 1 ? 0.085 : 0), (i % 2 ? 0.06 : -0.06)), V(0.22, 0.05 + (i > 1 ? 0.085 : 0), (i % 2 ? 0.06 : -0.06)), 0.055, 0.055, '#7a5636', 5, wood.end); },
  plank(k) { k.add(new THREE.BoxGeometry(1.1, 0.035, 0.18), '#c39a63', 0, 0.02, 0); k.add(new THREE.BoxGeometry(1.1, 0.036, 0.004), '#96703f', 0, 0.021, 0.04); },
  bamboo(k) { for (let i = 0; i < 6; i++) { const x = -0.95 + i * 0.32; k.stick(V(x, 0.045, 0), V(x + 0.31, 0.045, 0), 0.042, 0.042, i % 2 ? '#a9b45a' : '#b9c069', 7, '#e2dcae'); k.stick(V(x + 0.305, 0.045, 0), V(x + 0.325, 0.045, 0), 0.047, 0.047, '#8d9a48', 7); } },
  bamboo_strip(k) { for (let i = 0; i < 5; i++) k.add(new THREE.BoxGeometry(0.7, 0.006, 0.016), i % 2 ? '#cfcf86' : '#bfc072', 0, 0.008 + i * 0.006, (i - 2) * 0.012, 0, k.r.float(-0.12, 0.12)); },
  vine(k) { k.coil('#6c8a3a', 0.15, 0.016, 4); k.leaf('#6f9f3c', 0.12, 0.04, 0.6, 0.12, 0.05, 0); k.leaf('#5c8a30', 0.11, 0.04, 3.4, -0.12, 0.05, 0.04); },
  rope(k) { k.coil('#c9ad7a', 0.15, 0.018, 5); }, rope_scrap(k) { k.coil('#b99a68', 0.1, 0.014, 2); k.stick(V(0.08, 0.02, 0.02), V(0.24, 0.015, 0.1), 0.013, 0.01, '#b99a68', 5); },
  palm_leaf(k) { k.stick(V(-0.5, 0.03, 0), V(0.55, 0.06, 0), 0.014, 0.006, '#9aa04a', 4); for (let i = 0; i < 9; i++) for (const s of [1, -1]) k.leaf(i % 2 ? '#5a983a' : '#6aa744', 0.34 * (1 - Math.abs(i - 4) * 0.09), 0.03, -s * 0.95, -0.42 + i * 0.11, 0.04, 0, 0.12); },
  big_leaf(k, n) { for (let i = 0; i < Math.min(3, n); i++) k.leaf(i % 2 ? '#4f8f3a' : '#5f9f42', 0.6, 0.18, i * 0.5 - 0.4, -0.25, 0.02 + i * 0.015, 0, 0.16); },
  palm_fiber(k) { k.bunch(['#b08d55', '#94733f', '#c4a06a'], 14, 0.3, 0.8); },
  bark(k) { const g = new THREE.CylinderGeometry(0.14, 0.15, 0.42, 8, 1, true, 0, 2.3); k.add(g, '#6b4a30', 0, -0.02, 0, 0, 0, Math.PI / 2); k.add(g.clone().scale(0.94, 1, 0.94), '#c99c66', 0, -0.021, 0, 0, 0, Math.PI / 2); for (const m of k.g.children) { m.material.side = THREE.DoubleSide; m.rotation.set(1.15 + Math.PI / 2, 0, Math.PI / 2); m.position.y = 0.0; } },
  dry_grass(k) { k.bunch(['#d3b866', '#c2a452', '#e0c97e'], 16, 0.42, 0.5); }, green_grass(k) { k.bunch(['#6fa03c', '#86b34a', '#568a30'], 14, 0.42, 0.5); }, lemongrass(k) { B.green_grass(k); },
  wood_shavings(k) { for (let i = 0; i < 9; i++) k.add(new THREE.TorusGeometry(0.03, 0.006, 3, 7, 4.6), i % 2 ? '#e6c791' : '#d3ac70', k.r.float(-0.1, 0.1), 0.02 + k.r.float(0, 0.03), k.r.float(-0.1, 0.1), k.r.float(0, 3), k.r.float(0, 3)); },
  stone(k, n) { for (let i = 0; i < Math.min(3, n); i++) k.stone(0.085, ['#8e8a80', '#7d796f', '#9b968a'][i], i * 0.15 - (n > 1 ? 0.12 : 0), i % 2 ? 0.1 : 0, 0.8); },
  flat_stone(k) { k.stone(0.13, '#8f8b81', 0, 0, 0.32); }, flint(k, n) { for (let i = 0; i < Math.min(2, n); i++) { k.stone(0.065, '#2c3138', i * 0.13, 0.03 * i, 0.75); } k.stone(0.03, '#b9b4a6', 0.05, 0.06, 0.8); }, obsidian(k) { k.stone(0.07, '#17181d', 0, 0, 0.7); },
  coral_stone(k) { k.stone(0.09, '#e6dccb', 0, 0, 0.8); k.stone(0.05, '#d8a79a', 0.09, 0.03, 0.9); },
  clay(k) { k.ball(0.1, '#a86f57', 0, 0.06, 0, 1.2, 0.7, 1); k.ball(0.06, '#96614b', 0.1, 0.04, 0.05, 1.1, 0.8, 1); }, mud(k) { k.ball(0.1, '#5f4a35', 0, 0.04, 0, 1.3, 0.5, 1.1); }, sand(k) { k.add(new THREE.ConeGeometry(0.16, 0.1, 9), '#e2cf9e', 0, 0.05, 0); }, ash(k) { k.add(new THREE.ConeGeometry(0.13, 0.06, 8), '#a9a49c', 0, 0.03, 0); }, salt(k) { k.add(new THREE.ConeGeometry(0.1, 0.07, 8), '#f6f6f2', 0, 0.035, 0); },
  charcoal(k) { for (let i = 0; i < 4; i++) k.stone(0.045, i % 2 ? '#26241f' : '#38342e', (i % 2) * 0.08 - 0.04, (i >> 1) * 0.08 - 0.04, 0.9); },
  shell(k, n) { for (let i = 0; i < Math.min(3, n); i++) for (let j = 0; j < 7; j++) { const a = -1 + j * 0.33; k.add(new THREE.ConeGeometry(0.018, 0.1, 4), j % 2 ? '#e8978a' : '#f6d2c6', i * 0.12 + Math.sin(a) * 0.05, 0.02, i * 0.05 + Math.cos(a) * 0.05, Math.PI / 2, 0, -a); } }, big_shell(k) { for (let i = 0; i < 5; i++) k.ball(0.09 - i * 0.015, i % 2 ? '#f0e2c6' : '#d9a878', i * 0.06 - 0.08, 0.07 - i * 0.008, 0, 1, 0.9, 1, 1); },
  coconut_shell(k, n) { for (let i = 0; i < Math.min(2, n); i++) { const m = k.add(new THREE.SphereGeometry(0.09, 9, 5, 0, 6.3, 0, 1.55), '#5b4024', i * 0.2 - 0.05, 0.09, 0, Math.PI, 0, 0.15 * i); m.material.side = THREE.DoubleSide; const w = k.add(new THREE.RingGeometry(0.076, 0.09, 12), '#f3ecd9', i * 0.2 - 0.05, 0.088, 0, -Math.PI / 2); w.material.side = THREE.DoubleSide; } },
  coconut(k, n) { for (let i = 0; i < Math.min(3, n); i++) { const c = i % 2 ? '#7d9a3c' : '#7a5a2c', x = i * 0.2 - (n > 1 ? 0.1 : 0); k.ball(0.115, c, x, 0.105, i % 2 ? 0.1 : 0, 1, 0.95, 1.1, 1); k.add(new THREE.ConeGeometry(0.04, 0.03, 5), '#4c3a1c', x, 0.215, i % 2 ? 0.1 : 0); } },
  coconut_open(k) { B.coconut_shell(k, 1); k.add(new THREE.CircleGeometry(0.07, 12), '#eef4f4', -0.05, 0.075, 0, -Math.PI / 2); }, coconut_meat(k) { for (let i = 0; i < 3; i++) k.add(new THREE.BoxGeometry(0.09, 0.02, 0.05), '#fbf7ec', i * 0.05 - 0.05, 0.015 + i * 0.012, 0, 0, i); },
  banana(k) { for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.28, m = k.add(new THREE.TorusGeometry(0.12, 0.022, 5, 7, 1.7), i % 2 ? '#d8cc3e' : '#e6d94e', 0, 0.03 + Math.abs(i - 2) * 0.006, (i - 2) * 0.035, Math.PI / 2, 0, a); m.scale.set(1, 1, 1.2); } k.ball(0.022, '#5a4a22', 0.13, 0.04, 0, 1, 1, 1, 0); },
  berry(k, n) { for (let i = 0; i < Math.min(9, 3 + n * 2); i++) k.ball(0.022, i % 3 ? '#d6213f' : '#b01a3c', k.r.float(-0.07, 0.07), 0.022 + (i > 5 ? 0.03 : 0), k.r.float(-0.07, 0.07)); k.leaf('#5f8f35', 0.1, 0.03, 1, 0.02, 0.02, 0); }, red_berry_toxic(k, n) { B.berry(k, n); },
  guava(k, n) { for (let i = 0; i < Math.min(3, n); i++) k.ball(0.055, '#a9c25a', i * 0.1 - 0.05, 0.055, i % 2 ? 0.07 : 0); }, breadfruit(k) { k.ball(0.13, '#8fae4a', 0, 0.12, 0, 1, 0.95, 1.1, 1); },
  taro(k, n) { for (let i = 0; i < Math.min(2, n); i++) { k.ball(0.075, '#7a5a40', i * 0.15, 0.06, 0.04 * i, 1.3, 0.85, 0.9); k.stick(V(i * 0.15 + 0.08, 0.07, 0), V(i * 0.15 + 0.2, 0.1, 0.02), 0.014, 0.01, '#8fae5a', 4); } }, false_taro(k, n) { B.taro(k, n); }, ginger(k) { k.ball(0.045, '#c9a368', 0, 0.035, 0, 1.6, 0.8, 1); k.ball(0.032, '#bd9459', 0.07, 0.03, 0.04, 1.3, 0.8, 1); k.ball(0.028, '#c9a368', -0.05, 0.03, 0.05); }, turmeric(k) { B.ginger(k); },
  sugarcane(k) { for (let i = 0; i < 4; i++) k.stick(V(-0.4, 0.03 + (i > 1 ? 0.04 : 0), (i % 2) * 0.05), V(0.4, 0.03 + (i > 1 ? 0.04 : 0), (i % 2) * 0.05), 0.022, 0.02, i % 2 ? '#a9b256' : '#8f6a8a', 5, '#e6dfb2'); },
  egg(k, n) { for (let i = 0; i < Math.min(4, n); i++) k.ball(0.04, i % 2 ? '#f4ecd8' : '#cfe3dc', (i % 2) * 0.09 - 0.04, 0.045, (i >> 1) * 0.08 - 0.03, 0.9, 1.2, 0.9); }, honey(k) { k.add(new THREE.BoxGeometry(0.16, 0.05, 0.11), '#e2a12c', 0, 0.03, 0); k.add(new THREE.BoxGeometry(0.13, 0.02, 0.09), '#f1c65a', 0, 0.06, 0); }, grub(k, n) { for (let i = 0; i < Math.min(4, n); i++) k.ball(0.02, '#efe0b9', i * 0.05 - 0.07, 0.02, k.r.float(-0.04, 0.04), 1.8, 0.9, 0.9); },
  seaweed(k) { for (let i = 0; i < 6; i++) k.leaf(i % 2 ? '#33461c' : '#4f5a24', 0.3, 0.03, i * 1.05, 0, 0.015 + i * 0.006, 0, 0.1); }, wild_greens(k) { for (let i = 0; i < 7; i++) k.leaf(i % 2 ? '#6fa53e' : '#4f8a34', 0.16, 0.05, i * 0.9, 0, 0.02, 0, 0.5); },
  aloe(k) { for (let i = 0; i < 6; i++) k.leaf(i % 2 ? '#7aa88c' : '#8cb89a', 0.24, 0.03, i * 1.05, 0, 0.02, 0, 0.7); },
  crab(k) { k.ball(0.09, '#c2452c', 0, 0.06, 0, 1.25, 0.55, 1); for (const s of [1, -1]) { k.ball(0.035, '#d6573a', s * 0.11, 0.05, 0.08, 1, 0.7, 1.5); for (let i = 0; i < 3; i++) k.stick(V(s * 0.09, 0.05, i * 0.04 - 0.05), V(s * 0.19, 0.01, i * 0.06 - 0.08), 0.01, 0.006, '#a93a24', 4); } }, coconut_crab(k) { B.crab(k); k.g.scale.setScalar(1.6); }, lobster(k) { for (let i = 0; i < 5; i++) k.ball(0.05 - i * 0.006, i % 2 ? '#b0402a' : '#c5523a', i * -0.06, 0.05, 0, 1, 0.8, 1); for (const s of [1, -1]) k.stick(V(0.04, 0.06, s * 0.02), V(0.3, 0.12, s * 0.1), 0.006, 0.003, '#c5523a', 4); },
  shellfish(k, n) { for (let i = 0; i < Math.min(5, n + 1); i++) k.ball(0.035, i % 2 ? '#8a8f96' : '#c3b59a', k.r.float(-0.08, 0.08), 0.025, k.r.float(-0.08, 0.08), 1.2, 0.6, 0.9); }, red_tide_shellfish(k, n) { B.shellfish(k, n); }, urchin(k) { k.ball(0.05, '#2c2433', 0, 0.06, 0); for (let i = 0; i < 16; i++) { const a = i * 2.4, e = k.r.float(-0.1, 1.3); k.stick(V(0, 0.06, 0), V(Math.cos(a) * Math.cos(e) * 0.12, 0.06 + Math.sin(e) * 0.12, Math.sin(a) * Math.cos(e) * 0.12), 0.005, 0.001, '#3b3048', 3); } }, octopus(k) { k.ball(0.075, '#b9604c', 0, 0.08, 0, 1, 1.1, 1); for (let i = 0; i < 7; i++) k.stick(V(0, 0.04, 0), V(Math.cos(i * 0.9) * 0.2, 0.012, Math.sin(i * 0.9) * 0.2), 0.02, 0.006, '#a9523f', 5); },
  eel(k) { for (let i = 0; i < 8; i++) k.ball(0.03 - i * 0.002, '#4d4a35', i * 0.055 - 0.2, 0.03, Math.sin(i * 0.9) * 0.05, 1.5, 0.9, 0.9, 0); },
  bone(k, n) { for (let i = 0; i < Math.min(2, n); i++) { k.stick(V(-0.12, 0.025, i * 0.06), V(0.12, 0.025, i * 0.06 + 0.03), 0.014, 0.014, '#ece4cf', 5); for (const s of [1, -1]) { k.ball(0.022, '#f3ecd9', s * 0.13, 0.025, i * 0.06 + 0.012); k.ball(0.022, '#f3ecd9', s * 0.13, 0.025, i * 0.06 + 0.034); } } }, marrow(k) { B.bone(k, 1); },
  horn(k, n) { for (let i = 0; i < Math.min(2, n); i++) k.add(new THREE.ConeGeometry(0.025, 0.2, 6), '#57503f', i * 0.08, 0.03, 0, 0, 0.3 * i, 1.4); }, feather(k, n) { for (let i = 0; i < Math.min(4, n + 1); i++) k.leaf(i % 2 ? '#f0efe8' : '#8a7a66', 0.24, 0.025, i * 0.5, -0.1, 0.012 + i * 0.006, 0, 0.1); },
  hide(k) { const g = new THREE.CircleGeometry(0.3, 9), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const f = 0.8 + 0.35 * Math.abs(Math.sin(i * 2.3)); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, 0); } k.add(g, '#a88058', 0, 0.05, 0, -Math.PI / 2); }, sinew(k) { k.coil('#e6d6bb', 0.06, 0.006, 3); },
  cloth(k, n, c = '#d9d3c4') { k.add(new THREE.BoxGeometry(0.3, 0.02, 0.22), c, 0, 0.012, 0); k.add(new THREE.BoxGeometry(0.28, 0.02, 0.2), new THREE.Color(c).multiplyScalar(0.92), 0.01, 0.03, 0, 0, 0.06); k.add(new THREE.BoxGeometry(0.26, 0.018, 0.19), c, 0, 0.048, 0, 0, -0.05); }, blanket(k) { B.cloth(k, 1, '#a5563f'); k.g.scale.setScalar(1.6); }, sailcloth(k) { B.cloth(k, 1, '#ece6d2'); k.g.scale.setScalar(1.7); }, tarp(k) { B.cloth(k, 1, '#3f80c0'); k.g.scale.setScalar(1.6); }, sleeping_bag(k) { k.stick(V(-0.3, 0.14, 0), V(0.3, 0.14, 0), 0.14, 0.14, '#4a7a5a', 10, '#6fa07c'); for (const s of [1, -1]) k.stick(V(s * 0.18, 0.14, 0), V(s * 0.22, 0.14, 0), 0.145, 0.145, '#2f4d3a', 10); }, tent(k) { k.stick(V(-0.36, 0.11, 0), V(0.36, 0.11, 0), 0.11, 0.11, '#e08a3c', 9, '#c46f28'); for (const s of [1, -1]) k.stick(V(s * 0.2, 0.11, 0), V(s * 0.23, 0.11, 0), 0.115, 0.115, '#4a3524', 9); },
  net_scrap(k) { k.coil('#8fae9a', 0.12, 0.008, 4); for (let i = 0; i < 6; i++) k.stick(V(k.r.float(-0.16, 0.16), 0.012, -0.12), V(k.r.float(-0.16, 0.16), 0.03, 0.12), 0.003, 0.003, '#a9c4b2', 3); }, wire(k) { k.coil('#9aa0a6', 0.09, 0.005, 4); }, nail(k, n) { for (let i = 0; i < Math.min(5, n); i++) k.stick(V(-0.05, 0.008 + i * 0.004, i * 0.02), V(0.05, 0.01, i * 0.02 + k.r.float(-0.02, 0.02)), 0.006, 0.001, '#8b8f93', 4); }, metal_scrap(k) { k.add(new THREE.BoxGeometry(0.22, 0.012, 0.14), '#8a8f94', 0, 0.02, 0, 0.12, 0.3, 0.08); k.add(new THREE.BoxGeometry(0.12, 0.012, 0.1), '#a2603a', 0.08, 0.045, 0.03, -0.2, 0.9, 0.15); },
  can(k) { k.stick(V(0, 0, 0), V(0, 0.12, 0), 0.045, 0.045, '#b9c0c7', 10, '#8a9096'); k.stick(V(0, 0.03, 0), V(0, 0.09, 0), 0.0465, 0.0465, '#c25a3a', 10); }, canned_food(k) { B.can(k); }, plastic_bottle(k) { k.stick(V(-0.12, 0.04, 0), V(0.06, 0.04, 0), 0.04, 0.04, '#bfe0ea', 9, '#a9ccd8'); k.stick(V(0.06, 0.04, 0), V(0.11, 0.04, 0), 0.036, 0.014, '#cfeaf2', 9); k.stick(V(0.11, 0.04, 0), V(0.135, 0.04, 0), 0.016, 0.016, '#3f80c0', 7, '#3f80c0'); }, glass_bottle(k) { k.stick(V(-0.13, 0.04, 0), V(0.05, 0.04, 0), 0.04, 0.04, '#5f9a72', 9, '#4a7d5c'); k.stick(V(0.05, 0.04, 0), V(0.1, 0.04, 0), 0.036, 0.015, '#74b088', 9); k.stick(V(0.1, 0.04, 0), V(0.17, 0.04, 0), 0.015, 0.015, '#74b088', 7, '#3f6e50'); }, glass_shard(k) { k.stone(0.05, '#9fd6e8', 0, 0, 0.25); k.stone(0.03, '#b9e2ee', 0.07, 0.03, 0.3); },
  float(k) { k.ball(0.11, '#e8743b', 0, 0.11, 0); k.stick(V(0, 0.2, 0), V(0, 0.25, 0), 0.02, 0.02, '#f6efe0', 6); }, sandal(k) { k.add(new THREE.BoxGeometry(0.24, 0.025, 0.09), '#2f9aa8', 0, 0.015, 0); k.stick(V(0.07, 0.03, 0), V(-0.02, 0.05, 0.035), 0.008, 0.008, '#f2c14e', 4); k.stick(V(0.07, 0.03, 0), V(-0.02, 0.05, -0.035), 0.008, 0.008, '#f2c14e', 4); },
  resin(k) { k.ball(0.045, '#d98a2c', 0, 0.035, 0, 1.2, 0.8, 1); }, beeswax(k) { k.add(new THREE.BoxGeometry(0.12, 0.04, 0.08), '#e8d088', 0, 0.02, 0); }, thorn(k, n) { for (let i = 0; i < Math.min(4, n); i++) k.add(new THREE.ConeGeometry(0.01, 0.12, 4), '#6b4a30', i * 0.03, 0.012, 0, 0, i * 0.5, 1.5); },
  medkit(k) { k.add(new THREE.BoxGeometry(0.28, 0.13, 0.18), '#d8433a', 0, 0.07, 0); k.add(new THREE.BoxGeometry(0.1, 0.004, 0.03), '#ffffff', 0, 0.137, 0); k.add(new THREE.BoxGeometry(0.03, 0.004, 0.1), '#ffffff', 0, 0.137, 0); }, guide(k) { k.add(new THREE.BoxGeometry(0.16, 0.03, 0.22), '#3f6e50', 0, 0.018, 0); k.add(new THREE.BoxGeometry(0.15, 0.022, 0.215), '#f3ecd9', 0.006, 0.018, 0.004); }, diary(k) { k.add(new THREE.BoxGeometry(0.13, 0.025, 0.18), '#a5563f', 0, 0.015, 0); k.stick(V(-0.08, 0.035, 0.05), V(0.06, 0.035, 0.09), 0.006, 0.006, '#e2b33c', 5); },
  pot(k) { k.stick(V(0, 0, 0), V(0, 0.13, 0), 0.1, 0.115, '#8b8f93', 12); k.add(new THREE.CircleGeometry(0.105, 12), '#4d5155', 0, 0.115, 0, -Math.PI / 2); for (const s of [1, -1]) k.add(new THREE.TorusGeometry(0.022, 0.006, 4, 7), '#5d6165', s * 0.125, 0.1, 0, 0, Math.PI / 2); },
};
B.green_wood = B.firewood;
const FISH = { sardine: ['#4f7a9a', '#e0e6ea', 0.2], jack: ['#5f8a80', '#e3e9e2', 0.3], seabream: ['#6d7278', '#d3d6d8', 0.38], grouper: ['#7a5a40', '#c9a988', 0.5], trevally: ['#4d6e8a', '#dfe6ea', 0.55], wrasse: ['#2f9a8a', '#e8a05a', 0.26], goby: ['#8a7a5a', '#d6cbb0', 0.15], puffer: ['#c9b06a', '#f4eed9', 0.24], fish_s: ['#5f86a0', '#e3e9ea', 0.22], fish_m: ['#5a7f98', '#dfe6e8', 0.34], fish_l: ['#4c6c86', '#dbe2e6', 0.52], river_fish: ['#7a8a5a', '#e0dfc4', 0.26] };

function make(id, n, d) {
  const k = new Kit(id.length * 131 + id.charCodeAt(0) * 7 + n);
  if (B[id]) B[id](k, n);
  else if (FISH[id]) { const f = FISH[id]; for (let i = 0; i < Math.min(2, n); i++) { const o = k.g.children.length; k.fish(f[2] * 1.25, f[0], f[1]); for (const m of k.g.children.slice(o)) m.position.z += i * f[2] * 0.5; } }
  else if (d?.tool?.view && d.tool.view !== 'food') { // the tool itself, lying on its side
    const t = buildTool(d.tool.view); 
    const up = GRIP[d.tool.view] === 'up' || GRIP[d.tool.view] === 'left'; if (up) t.rotation.set(0, 0, Math.PI / 2 - 0.06); else t.rotation.set(0, 0.4, Math.PI / 2); t.position.y = 0.035; k.g.add(t);
  } else if (/meat|game|fillet|fat$/.test(id)) { k.ball(0.1, id === 'fat' ? '#f0e2c0' : id === 'fish_fillet' ? '#f0a58a' : '#b8493a', 0, 0.05, 0, 1.3, 0.55, 0.95); k.ball(0.06, '#efd9c4', 0.05, 0.06, 0.04, 1.2, 0.4, 0.8); if (id === 'bird_meat') k.stick(V(-0.1, 0.05, 0), V(-0.22, 0.05, 0), 0.014, 0.018, '#f3ecd9', 5); }
  else if (/mushroom/.test(id)) { const c = { mushroom_a: '#6b4a3a', mushroom_b: '#cbb89a', mushroom_c: '#efe6d2', mushroom_toxic: '#e3d9c4' }[id]; for (let i = 0; i < Math.min(4, n + 1); i++) { const x = (i % 2) * 0.1 - 0.05, z = (i >> 1) * 0.09 - 0.03; k.stick(V(x, 0, z), V(x, 0.06, z), 0.014, 0.011, '#f0e8d2', 5); k.add(new THREE.SphereGeometry(0.045, 8, 4, 0, 6.3, 0, 1.6), c, x, 0.055, z, 0, 0, 0, 1, 0.7, 1); } }
  else if (/arrow|spear|harpoon/.test(id)) k.stick(V(-0.4, 0.015, 0), V(0.4, 0.015, 0), 0.008, 0.008, '#8b6b43', 5);
  else if (d?.cat === 'herb' || d?.tags?.includes?.('leaf')) B.wild_greens(k);
  else if (d?.cat === 'medicine') { k.add(new THREE.BoxGeometry(0.14, 0.05, 0.09), '#f6f6f2', 0, 0.027, 0); k.add(new THREE.BoxGeometry(0.142, 0.018, 0.092), '#3f9ab0', 0, 0.027, 0); }
  else if (d?.cat === 'clothing' || d?.wear) B.cloth(k, 1, '#6e8a9a');
  else { // anything else: a bundle in a cloth, tied with cord
    k.ball(0.12, '#c8b48a', 0, 0.09, 0, 1.1, 0.8, 1.05); k.add(new THREE.ConeGeometry(0.05, 0.08, 6), '#b9a377', 0, 0.2, 0, Math.PI); k.add(new THREE.TorusGeometry(0.03, 0.008, 4, 8), '#8f6b45', 0, 0.165, 0, Math.PI / 2);
  }
  return k.g;
}

const geos = new Map();
const LYING = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
/** the mesh for a stack lying on the ground */
export function propMesh(stack) {
  const n = Math.max(1, Math.min(4, stack.n || 1)), key = `${stack.id}:${n}`;
  if (!geos.has(key)) { const g = make(stack.id, n, itemDef(stack.id, stack)); const geo = packGeometry(g); geo.computeBoundingSphere(); geos.set(key, geo); }
  const m = new THREE.Mesh(geos.get(key), LYING); m.castShadow = true; m.receiveShadow = true; m.scale.setScalar(['log', 'pole', 'bamboo', 'branch'].includes(stack.id) ? 1 : 1.25);
  return m;
}
