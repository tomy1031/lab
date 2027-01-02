// courses/phnompenh/props.js — small street furniture of the city, as Shapes: palace and quay lamps, benches, bins, hedge rings …
import { CITY } from './plan.js';
const GR = '#1d3a30', GO = '#d9a441', LAMP = '#ffe6b0';
/** the light versions (low, VR): half the town, half the people, none of the smallest things */
export const lite = (K) => K.q0.name === 'low' || K.q0.name === 'vr';
/** variants of a tree: each is a draw call or two */
export const kinds = (K) => (lite(K) ? 1 : 2);
/** trees end at so many metres: further off they stand behind houses and would be drawn for nothing */
export const until = (metres, pools) => { for (const p of [].concat(pools)) if (p?.lods) p.lods[p.lods.length - 1].to = metres; return pools; };
/** many copies of a small thing: only the near ones throw a shadow (every shadow is drawn a second time) */
export const scatter = (K, shape, spots, { near = 40, far = 170, small = false, ...o } = {}) => { if (small && lite(K)) return null; const g = shape.geometry(); return K.place([g, g], spots, { to: [near, far], ...o }); };
/** the lamps of the city: where their heads are, seen from the foot (halos() of life.js lights them) */
const HEADS = { quayLamp: [[-0.72, 4.26, 0], [0.72, 4.26, 0]], palaceLamp: [[0, 3.75, 0]], avenueLamp: [[0, 7.7, 1.75]], bridge: [[0, 8.1, 2.25]] }, LIT = new WeakMap();
export const lampHeads = (K) => LIT.get(K) || [];
export function lamps(K, name, spots, o = {}) {
  const l = LIT.get(K) || []; LIT.set(K, l); for (const p of spots) for (const [u, v, w] of HEADS[name]) { const c = Math.cos(p.ry || 0), s = Math.sin(p.ry || 0); l.push(p.x + u * c + w * s, (p.y ?? CITY) + v, p.z - u * s + w * c); }
  return scatter(K, o.shape || THING[name](K.ctx.kit.Shape), spots.map((p) => ({ y: CITY, ...p })), { name: 'pp-' + name, far: 260, ...o });
}
export const THING = {
  /** dark green post, two scroll arms, two cup-shaped glasses */
  quayLamp(S) {
    const s = new S(); s.lathe([[0.24, 0], [0.24, 0.25], [0.15, 0.4], [0.13, 0.9], [0.07, 1.05], [0.055, 4.1], [0.1, 4.2], [0.03, 4.5], [0, 4.7]], { c: GR, gloss: 0.5, metal: 0.4, seg: 9 });
    for (const k of [-1, 1]) s.tube([[0, 3.5, 0], [k * 0.3, 3.45, 0], [k * 0.62, 3.75, 0], [k * 0.72, 4.02, 0], [k * 0.6, 4.1, 0], [k * 0.5, 3.98, 0]], 0.03, { c: GR, gloss: 0.5, metal: 0.4, seg: 5 }).lathe([[0.02, 0], [0.12, 0.05], [0.17, 0.2], [0.2, 0.4], [0, 0.42]], { at: [k * 0.72, 4.04, 0], c: LAMP, glow: 0.85, seg: 10 }).lathe([[0.1, 0], [0.13, 0.05], [0.1, 0.08]], { at: [k * 0.72, 3.99, 0], c: GO, metal: 0.6, gloss: 0.6, seg: 8 });
    return s;
  },
  /** the white lamps before the palace: five globes on a cast post */
  palaceLamp(S) {
    const s = new S(), w = '#eeeade'; s.lathe([[0.3, 0], [0.3, 0.18], [0.2, 0.3], [0.17, 0.8], [0.09, 1.0], [0.07, 3.1], [0.13, 3.2], [0.05, 3.35], [0.04, 3.9]], { c: w, gloss: 0.4, seg: 10 }).ball(0.2, { at: [0, 4.08, 0], c: LAMP, glow: 0.85, seg: 12 });
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, x = Math.cos(a), z = Math.sin(a); s.tube([[0, 3.1, 0], [x * 0.3, 3.0, z * 0.3], [x * 0.55, 3.2, z * 0.55]], 0.03, { c: w, seg: 5 }).ball(0.17, { at: [x * 0.56, 3.38, z * 0.56], c: LAMP, glow: 0.85, seg: 10 }); }
    return s;
  },
  /** the tall green cast posts of Norodom: one curved arm, a banner box */
  avenueLamp(S) {
    const s = new S(), g = '#2f5f4a'; s.lathe([[0.22, 0], [0.22, 0.5], [0.13, 0.75], [0.09, 5], [0.07, 7.4]], { c: g, metal: 0.3, gloss: 0.5, seg: 8 }).tube([[0, 7.3, 0], [0, 7.9, 0.25], [0, 8.1, 0.9], [0, 7.95, 1.7]], 0.05, { c: g, metal: 0.3, gloss: 0.5, seg: 6 }).lathe([[0.02, 0.18], [0.2, 0.1], [0.3, 0], [0, 0]], { at: [0, 7.78, 1.75], c: g, seg: 9 }).ball([0.2, 0.08, 0.2], { at: [0, 7.76, 1.75], c: LAMP, glow: 0.9, seg: 8 })
      .box(0.1, 1.5, 0.62, { at: [0, 5.3, 0.42], c: '#2f7a58', bevel: 0.03 }).box(0.12, 0.5, 0.5, { at: [0, 5.4, 0.42], c: '#e8efe4', bevel: 0.02 });
    return s;
  },
  bench(S) { const s = new S(), r = '#c9301c'; for (const z of [-0.18, 0.0, 0.18]) s.box(1.7, 0.05, 0.15, { at: [0, 0.45, z], c: '#d9d5ca', surf: 'wood' }); s.box(1.7, 0.42, 0.05, { at: [0, 0.8, -0.3], rot: [-0.2, 0, 0], c: r, gloss: 0.4, bevel: 0.02 }); for (const x of [-0.72, 0.72]) s.tube([[x, 0, 0.24], [x, 0.43, 0.2], [x, 0.62, 0.22], [x, 0.66, -0.2], [x, 0.98, -0.34]], 0.028, { c: r, gloss: 0.4, seg: 5 }).tube([[x, 0, -0.26], [x, 0.44, -0.22]], 0.028, { c: r, gloss: 0.4, seg: 5 }); return s; },
  bin(S) { const s = new S(); s.box(0.56, 0.9, 0.6, { at: [0, 0.55, 0], c: '#c01810', gloss: 0.4, bevel: 0.06 }).box(0.62, 0.08, 0.68, { at: [0, 1.03, 0.02], rot: [0.06, 0, 0], c: '#8f120c', gloss: 0.4, bevel: 0.03 }); for (const x of [-0.24, 0.24]) s.cyl(0.11, 0.11, 0.07, { at: [x - 0.035, 0.11, -0.22], rot: [0, 0, -Math.PI / 2], c: '#26262a', seg: 9 }); return s; },
  /** clipped rings round a palm: lime outside, dark red inside, white crinum between */
  hedgeRing(S) {
    const s = new S(), leaf = (a, b) => (x, y, z) => (Math.sin(x * 23 + z * 17) + Math.sin(y * 31 - x * 11 + z * 29) > 0.2 ? a : b);
    s.lathe([[1.42, 0], [1.5, 0.12], [1.48, 0.4], [1.38, 0.46], [1.2, 0.44], [1.14, 0.36], [1.12, 0]], { c: leaf('#a4b63c', '#7f9630'), surf: 'thatch', seg: 16 }).lathe([[0.66, 0], [0.72, 0.1], [0.7, 0.42], [0.6, 0.5], [0.4, 0.46], [0.34, 0]], { c: leaf('#7a3034', '#54242a'), surf: 'thatch', seg: 12 });
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.2, x = Math.cos(a) * 0.93, z = Math.sin(a) * 0.93; for (let k = 0; k < 3; k++) s.tube([[x, 0, z], [x + Math.cos(a + k * 2.1) * 0.14, 0.42, z + Math.sin(a + k * 2.1) * 0.14], [x + Math.cos(a + k * 2.1) * 0.32, 0.5, z + Math.sin(a + k * 2.1) * 0.32]], [0.05, 0.045, 0.01], { c: '#4f8a3a', seg: 4 }); if (i % 2) s.ball([0.13, 0.09, 0.13], { at: [x, 0.66, z], c: '#fbfaf2', seg: 6 }).tube([[x, 0, z], [x, 0.62, z]], 0.018, { c: '#7fa04a', seg: 3 }); }
    return s;
  },
  /** flower pot of the pagodas: big, dark red, with a round bush */
  pot(S) { const s = new S(); s.lathe([[0.24, 0], [0.42, 0.15], [0.5, 0.42], [0.44, 0.62], [0.5, 0.68], [0.44, 0.7], [0, 0.66]], { c: '#7a3028', gloss: 0.4, seg: 14 }).lathe([[0.2, 0.62], [0.55, 0.9], [0.62, 1.2], [0.42, 1.5], [0, 1.62]], { c: (x, y, z) => (Math.sin(x * 19 + y * 13) + Math.sin(z * 23 - y * 17) > 0.9 ? '#e0486a' : '#4f8436'), surf: 'thatch', seg: 10 }); return s; },
  /** a bush clipped into a stack of shrinking plates, in a stone pot */
  topiary(S) {
    const s = new S(), leaf = (x, y, z) => (Math.sin(x * 17 + z * 13) + Math.sin(y * 23 - x * 9) > 0.1 ? '#4a8238' : '#386a2f');
    s.lathe([[0.5, 0], [0.62, 0.08], [0.66, 0.5], [0.72, 0.56], [0.6, 0.6], [0, 0.56]], { c: '#c9c0ad', surf: 'concrete', seg: 10 }).cyl(0.07, 0.05, 2.3, { at: [0, 0.55, 0], c: '#6b5a44', seg: 5 });
    for (let i = 0; i < 5; i++) { const r = 0.82 - i * 0.11, y = 0.82 + i * 0.46; s.lathe([[0.05, 0], [r * 0.88, 0], [r, 0.1], [r * 0.86, 0.2], [r * 0.4, 0.27], [0, 0.28]], { at: [0, y, 0], c: leaf, surf: 'thatch', seg: 11 }); }
    return s.ball([0.2, 0.17, 0.2], { at: [0, 3.2, 0], c: leaf, surf: 'thatch', seg: 8, rows: 5 });
  },
  /** a clipped block of lime hedge with a dark red one before it, as they lie between the palms of the quay */
  hedgeBlock(S) { const s = new S(); for (let i = 0; i < 5; i++) s.box(1.0, 0.5, 0.74, { at: [0.2, 0.24, (i - 2) * 0.7], c: i % 2 ? '#a4b63c' : '#8fa534', surf: 'thatch', bevel: 0.14 }).box(0.5, 0.36, 0.74, { at: [-0.55, 0.17, (i - 2) * 0.7], c: i % 2 ? '#7a3034' : '#65292e', surf: 'thatch', bevel: 0.1 }); return s; },
  /** white avenue tree foot, a grey gutter ring */
  foot(S) { return new S().lathe([[0.36, 0], [0.33, 0.1], [0.3, 0.55], [0.285, 1.02], [0.2, 1.03]], { c: '#f2f0e8', surf: 'plaster', seg: 9 }); },
};
