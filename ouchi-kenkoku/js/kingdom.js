// kingdom.js — くにの 町。机や 棚の 上に のる、直径 30 cm ほどの 箱庭（単位は m）。
import * as THREE from 'three';
import { plush, blobMat, blobGeo, FADE } from './mat.js';

const M = {}; const mat = (k, o) => (M[k] ||= plush(o));
const sph = new THREE.SphereGeometry(1, 12, 8), sphS = new THREE.SphereGeometry(1, 7, 5), sphL = new THREE.SphereGeometry(1, 16, 12), C = (c) => new THREE.Color(c);
/** 色つきの 部品を 1 つの メッシュに まとめる 入れもの */
export class Kit {
  constructor() { this.g = []; }
  add(geo, c, { p = [0, 0, 0], s = 1, r = [0, 0, 0], c2 } = {}) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); const S = Array.isArray(s) ? s : [s, s, s];
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...S)));
    const n = g.attributes.position.count, col = new Float32Array(n * 3), a = C(c), b = c2 ? C(c2) : a; let lo = 1e9, hi = -1e9; const P = g.attributes.position; for (let i = 0; i < n; i++) { lo = Math.min(lo, P.getY(i)); hi = Math.max(hi, P.getY(i)); }
    const t = new THREE.Color(); for (let i = 0; i < n; i++) { t.copy(a).lerp(b, (P.getY(i) - lo) / (hi - lo || 1)); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; }
    this.g.push([P.array, g.attributes.normal.array, col]); return this;
  }
  ball(c, p, s, c2) { const m = Math.max(...[s].flat()); return this.add(m < .0052 ? sphS : m > .022 ? sphL : sph, c, { p, s, c2 }); }
  mesh(m = mat('main', { vertexColors: true })) {
    const n = this.g.reduce((s, x) => s + x[0].length, 0), out = [0, 1, 2].map(() => new Float32Array(n)); let o = 0; for (const x of this.g) { for (let i = 0; i < 3; i++) out[i].set(x[i], o); o += x[0].length; }
    const g = new THREE.BufferGeometry(); ['position', 'normal', 'color'].forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(out[i], 3))); const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; return me;
  }
}
const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 9), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), tor = (r, t, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, 18, a);
/** 大きい 丸みは 法線を ならして なめらかに する */
function smooth(g) { const P = g.attributes.position, N = g.attributes.normal, m = new Map(), key = (i) => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`; for (let i = 0; i < P.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += N.getX(i); v[1] += N.getY(i); v[2] += N.getZ(i); m.set(k, v); } for (let i = 0; i < P.count; i++) { const v = m.get(key(i)), l = Math.hypot(...v) || 1; N.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } }
const rbox = (() => { const m = new Map(); return (w, h, d, r = .004) => { const k = [w, h, d, r].join(); if (!m.has(k)) { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, 1.571); s.absarc(-a, b, r, 1.571, 3.142); s.absarc(-a, -b, r, 3.142, 4.712); s.absarc(a, -b, r, 4.712, 6.283); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.0001, d - r * 2), bevelSize: r * .6, bevelThickness: r, bevelSegments: r > .03 ? 6 : 1, curveSegments: r > .03 ? 8 : 2 }); g.translate(0, 0, -d / 2 + r); g.deleteAttribute('uv'); if (r > .03) smooth(g); m.set(k, g); } return m.get(k); }; })();
export { lathe, cap, cyl, tor, rbox, sph, mat };

const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
// ── 小物 ──
const tree = (k, x, z, s, c = '#9fd3a4', c2 = '#d3efc9') => { k.add(cyl(.0045 * s, .006 * s, .03 * s, 8), '#b58a68', { p: [x, .015 * s, z] }); k.ball(c, [x, .046 * s, z], [.022 * s, .021 * s, .022 * s], c2).ball(c, [x + .012 * s, .037 * s, z + .006 * s], .014 * s, c2).ball(c, [x - .012 * s, .039 * s, z - .004 * s], .015 * s, c2); };
const flower = (k, x, z, c, s = 1) => { k.add(cyl(.0008, .0008, .012 * s, 5), '#7cc08a', { p: [x, .006 * s, z] }); for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.ball(c, [x + Math.cos(a) * .0034 * s, .0125 * s, z + Math.sin(a) * .0034 * s], [.0026 * s, .0015 * s, .0026 * s]); } k.ball('#ffd970', [x, .0135 * s, z], .0019 * s); };
const lamp = (k, gl, x, z) => { k.add(cyl(.0012, .0018, .036, 6), '#8d7f94', { p: [x, .018, z] }); gl.ball('#ffe6a0', [x, .038, z], .005); };
/** 丸い 家。roof: dome | cone | flat */
function house(k, gl, { p = [0, 0, 0], r = .03, h = .032, wall = '#fff4e4', roof = '#f2a08c', roof2 = '#ffc9b3', kind = 'cone', ry = 0, door = '#b5795c', chimney = true } = {}) {
  const [x, y, z] = p, R = (a, d) => [x + Math.sin(a + ry) * d, 0, z + Math.cos(a + ry) * d];
  k.add(lathe([[0, 0], [r * .96, 0], [r * 1.02, h * .3], [r * .94, h], [0, h]]), wall, { p });
  if (kind === 'cone') k.add(lathe([[0, 0], [r * 1.28, -.002], [r * 1.34, .003], [r * 1.05, h * .34], [r * .55, h * .78], [r * .16, h * 1.12], [0, h * 1.16]]), roof, { p: [x, y + h * .94, z], c2: roof2 });
  if (kind === 'dome') k.add(lathe([[0, 0], [r * 1.22, 0], [r * 1.3, .005], [r * 1.18, h * .4], [r * .75, h * .72], [0, h * .84]]), roof, { p: [x, y + h * .94, z], c2: roof2 });
  const d = R(0, r * .95); k.add(cap(.0085, .008), door, { p: [d[0], y + .0095, d[2]], s: [1, 1, .4], r: [0, ry, 0] }); k.ball('#ffe08a', [d[0] + Math.cos(ry) * .004, y + .011, d[2] + .0035 * Math.cos(ry)], .0012);
  for (const a of [.95, -.95, 2.4, -2.4]) { const w = R(a, r * .985); gl.ball('#ffe9ac', [w[0], y + h * .58, w[2]], [.0062, .0068, .0062]); const w2 = R(a, r * .975); k.add(tor(.0066, .0014), '#fffaf0', { p: [w2[0] + Math.sin(a + ry) * .003, y + h * .58, w2[2] + Math.cos(a + ry) * .003], r: [0, a + ry, 0] }); }
  if (chimney) { const c = R(2.2, r * .55); k.add(cyl(.0045, .005, .02, 10), '#e2b9a4', { p: [c[0], y + h * 1.62, c[2]] }); }
}
const flag = (k, x, y, z, c, s = 1) => { k.add(cyl(.0009 * s, .0009 * s, .03 * s, 5), '#b98', { p: [x, y + .015 * s, z] }); k.add(rbox(.016 * s, .01 * s, .0016, .0007), c, { p: [x + .0085 * s, y + .025 * s, z] }); };

/** 島の 台。もこもこの ふちどり */
function base(k, R, seed, grass = '#bfe6b4', grass2 = '#dff5cf') {
  const r = rnd(seed); k.add(lathe([[0, 0], [R * .9, 0], [R * .97, .005], [R * .93, .011], [R * .5, .0135], [0, .0145]], 40), '#f4e6d2', { c2: grass }); k.add(lathe([[0, .0145], [R * .55, .0138], [R * .88, .0118], [R * .9, .009]].reverse(), 40), grass, { c2: grass2 });
  const n = Math.round(R * 190); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * .1, s = .012 + r() * .007; k.ball('#ffffff', [Math.cos(a) * R * .97, s * .5, Math.sin(a) * R * .97], [s, s * .78, s], '#fffaf2'); }
  for (let i = 0; i < R * 160; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R * .82; flower(k, Math.cos(a) * d, Math.sin(a) * d, ['#ffb3c7', '#fff', '#ffe08a', '#b9c8ff'][(r() * 4) | 0], .55 + r() * .4); }
}

// ── 町の 種類 ── build(k 固定, gl 光る, lv, anim 動く 部品を 足す)
export const KINDS = {
  clothes: { name: 'ふく', land: 'もこもこ山', town: 'したてやの 花畑', kin: 'sheep', who: 'ラムネ', color: '#f6b3c6', back: 'たんすや せんたくカゴ' },
  books: { name: '本・かみ', land: 'ペラペラの 谷', town: 'としょかんの 森', kin: 'fox', who: 'ページ', color: '#9db7ea', back: '本だな' },
  cups: { name: 'コップ・おさら', land: 'カチャカチャの 岩', town: 'ティーカップ カフェ', kin: 'bear', who: 'ポット', color: '#a9d8b8', back: 'ながし' },
  toys: { name: 'おもちゃ・しゅみ', land: 'ワクワクの 遺跡', town: 'ゆうえんち', kin: 'rabbit', who: 'コロン', color: '#ffd27f', back: 'いつもの 箱' },
  mail: { name: 'はこ・ふうとう', land: 'ダンボールの 台地', town: 'ゆうびん塔', kin: 'chick', who: 'スタンプ', color: '#f3a08f', back: '資源の ばしょ' },
  bottles: { name: 'ペットボトル・ゴミ', land: 'キラキラの 沼', town: 'ふんすい広場', kin: 'penguin', who: 'ドンブラ', color: '#8fd3ea', back: 'ゴミ箱や 資源の ばしょ' },
  other: { name: 'いろいろ', land: 'ふしぎの 原っぱ', town: 'なんでも市', kin: 'cat', who: 'ボタン', color: '#cbb6ec', back: 'おうちの ある ばしょ' },
};
const B = {
  home(k, gl, lv, A) {
    if (lv === 0) { // 野営
      k.add(lathe([[0, .05], [.004, .049], [.03, .004], [.034, 0]].reverse(), 6), '#ffdca8', { p: [-.03, .012, -.03], c2: '#fff3da' }); k.add(cap(.009, .012), '#8a6a64', { p: [-.02, .02, -.008], s: [1, 1, .3], r: [-.45, .55, 0] }); for (let i = 0; i < 6; i++) k.ball('#cdbfc4', [.045 + Math.cos(i) * .012, .015, .02 + Math.sin(i * 1.05) * .012], .0045); fire(A, .045, .014, .02); flag(k, -.075, .012, .03, '#ffb0a0', 1.4); k.add(cap(.004, .03), '#b98d6c', { p: [.045, .017, .052], r: [0, .3, 1.571] }); return;
    }
    const cs = [['#f2a08c', '#ffc9b3'], ['#8fb8e8', '#c8e0fb'], ['#a99be0', '#d8cffa']][Math.min(2, (lv / 2) | 0)];
    if (lv < 3) { house(k, gl, { p: [0, .012, -.03], r: .034 + lv * .003, h: .036 + lv * .004, roof: cs[0], roof2: cs[1] }); if (lv > 1) house(k, gl, { p: [.07, .012, -.005], r: .022, h: .026, roof: '#f6c36c', roof2: '#ffe3a8', ry: -.5 }); fire(A, -.05, .014, .045); }
    else { // お城
      const w = '#fff6ea'; k.add(rbox(.1, .05, .06, .008), w, { p: [0, .037, -.03] }); const T = lv > 4 ? [[-.055, .085], [.055, .085], [0, .12], [-.085, .055], [.085, .055]] : [[-.055, .07], [.055, .07], [0, .1]];
      for (const [x, h] of T) { const r = Math.abs(x) > .07 ? .013 : .018; k.add(cyl(r, r * 1.06, h, 18), w, { p: [x, .012 + h / 2, -.03 + (x ? .01 : -.012)] }); k.add(lathe([[0, r * 2.5], [r * .2, r * 2.35], [r * .8, r * .8], [r * 1.4, .001], [r * 1.36, -.002], [0, 0]].reverse()), cs[0], { p: [x, .012 + h, -.03 + (x ? .01 : -.012)], c2: cs[1] }); gl.ball('#ffe9ac', [x, .012 + h * .72, -.03 + (x ? .01 : -.012) + r * .92], [.0045, .0065, .003]); flag(k, x, .012 + h + r * 2.3, -.03 + (x ? .01 : -.012), ['#ffb0a0', '#ffd27f', '#a9d8b8'][Math.abs((x * 100) | 0) % 3], .8); }
      k.add(cap(.013, .014), '#b5795c', { p: [0, .025, .001], s: [1, 1, .3] }); for (const x of [-.028, .028]) gl.ball('#ffe9ac', [x, .042, .001], [.0055, .008, .003]);
    }
    const r = rnd(7 + lv); for (let i = 0; i < 3 + lv; i++) { const a = 2.2 + i * .62, d = .1 + r() * .012; tree(k, Math.cos(a) * d, Math.sin(a) * d - .01, .8 + r() * .5); } for (let i = 0; i < Math.min(5, lv); i++) lamp(k, gl, Math.cos(.5 + i * .55) * .1, Math.sin(.5 + i * .55) * .1);
  },
  clothes(k, gl, lv, A) {
    house(k, gl, { p: [-.025, .012, -.03], r: .03, h: .034, kind: 'dome', roof: '#f49fb8', roof2: '#ffd3df', chimney: false }); for (let i = 0; i < 3; i++) k.add(tor(.026 - i * .006, .0014), '#fff', { p: [-.025, .056 + i * .008, -.03], r: [1.4 + i * .1, .3 * i, 0] });
    k.add(cap(.0012, .06), '#c79a74', { p: [.0, .075, -.03], r: [0, 0, -.7] }); for (const x of [.035, .095]) k.add(cyl(.0013, .0016, .045, 6), '#b58a68', { p: [x, .034, .01] }); k.add(cyl(.0005, .0005, .06, 4), '#fff', { p: [.065, .054, .01], r: [0, 0, 1.571] });
    const g = new Kit(); ['#8fc9ea', '#ffd27f', '#f6a7bb'].forEach((c, i) => { g.add(rbox(.013, .015, .002, .0008), c, { p: [(i - 1) * .018, -.009, 0] }); for (const s of [-1, 1]) g.add(rbox(.006, .005, .002, .0008), c, { p: [(i - 1) * .018 + s * .008, -.0045, 0], r: [0, 0, s * .5] }); }); const m = g.mesh(); m.position.set(.065, .054, .01); A.push([m, (o, t) => { o.rotation.x = Math.sin(t * 1.8) * .22; }]);
    const r = rnd(5); for (let i = 0; i < 14 + lv * 16; i++) { const a = r() * 6.28, d = .05 + r() * .055; if (Math.sin(a) > -.35) flower(k, Math.cos(a) * d, Math.sin(a) * d, ['#ff9fb6', '#ffc1d2', '#fff', '#d9b8ff'][i % 4], 1 + r() * .5); } if (lv > 1) { house(k, gl, { p: [-.085, .012, .02], r: .019, h: .024, roof: '#c9a6ec', roof2: '#eadbff', ry: .6 }); tree(k, .05, -.07, 1.1, '#f9b6cb', '#ffe1ea'); } if (lv > 2) { tree(k, .085, -.045, 1.3, '#f9b6cb', '#ffe1ea'); tree(k, -.075, -.065, 1.2, '#f9b6cb', '#ffe1ea'); for (const x of [-.05, 0, .05]) lamp(k, gl, x, .1); }
  },
  books(k, gl, lv, A) {
    house(k, gl, { p: [0, .012, -.03], r: .034, h: .04, wall: '#fdf3df', kind: 'none', chimney: false }); for (const s of [-1, 1]) { k.add(rbox(.05, .006, .078, .002), '#6f8fd2', { p: [s * .022, .062, -.03], r: [0, 0, s * -.5] }); k.add(rbox(.045, .005, .07, .002), '#fffdf5', { p: [s * .02, .0665, -.03], r: [0, 0, s * -.5] }); }
    ['#f0a27e', '#8cc7a1', '#f6d07c', '#b7a2e3'].slice(0, 2 + lv).forEach((c, i) => { k.add(rbox(.034, .0075, .024, .0018), c, { p: [.07, .0165 + i * .0078, .025], r: [0, .3 + i * .35, 0] }); });
    tree(k, -.07, .01, 1.7, '#8cc7a1', '#cdeac2'); if (lv > 1) { tree(k, -.055, -.07, 1.4); tree(k, .075, -.05, 1.5); lamp(k, gl, -.035, .06); } if (lv > 2) { k.add(rbox(.03, .05, .012, .002), '#c79a74', { p: [-.035, .037, .055], r: [0, .35, 0] }); for (let i = 0; i < 9; i++) k.add(rbox(.0055, .011, .006, .0008), ['#f0a27e', '#8cc7a1', '#f6d07c', '#9db7ea'][i % 4], { p: [-.0425 + (i % 3) * .0072, .021 + ((i / 3) | 0) * .0155, .0625], r: [0, .35, 0] }); lamp(k, gl, .04, .07); }
    for (let i = 0; i < lv; i++) { const g = new Kit(); for (const s of [-1, 1]) g.add(rbox(.012, .0012, .012, .0005), '#fffdf5', { p: [s * .0055, 0, 0], r: [0, 0, s * .35] }); const m = g.mesh(); A.push([m, (o, t) => { const a = t * .5 + i * 2.1; o.position.set(Math.cos(a) * .06, .11 + Math.sin(t * 1.3 + i) * .008, Math.sin(a) * .05 - .02); o.rotation.y = -a; o.scale.x = 1 + Math.sin(t * 9 + i) * .22; }]); }
  },
  cups(k, gl, lv, A) {
    const p = [-.015, .012, -.025]; k.add(lathe([[0, 0], [.05, 0], [.056, .004], [.05, .0055], [0, .005]]), '#fffaf3', { p, c2: '#fff' }); k.add(lathe([[0, .005], [.024, .005], [.037, .022], [.042, .047], [.0385, .048], [.034, .03], [0, .03]]), '#a9d8b8', { p, c2: '#d8f0dd' }); k.add(tor(.013, .0036, Math.PI), '#a9d8b8', { p: [p[0] + .042, p[1] + .029, p[2]], r: [0, 0, -1.571] }); k.add(cyl(.0365, .0365, .002, 24), '#d9a066', { p: [p[0], p[1] + .041, p[2]] }); k.add(cap(.008, .01), '#b5795c', { p: [p[0], .026, p[2] + .031], s: [1, 1, .35], r: [-.25, 0, 0] }); for (const a of [-.8, .8]) gl.ball('#ffe9ac', [p[0] + Math.sin(a) * .036, .04, p[2] + Math.cos(a) * .036], .0058);
    for (let i = 0; i < 3; i++) { const g = new Kit(); g.ball('#ffffff', [0, 0, 0], [.007, .006, .007]); const m = g.mesh(); A.push([m, (o, t) => { const q = (t * .28 + i / 3) % 1; o.position.set(p[0] + Math.sin(q * 6 + i) * .007, .066 + q * .05, p[2]); o.scale.setScalar(Math.sin(q * Math.PI) * 1.1 + .01); }]); }
    for (let i = 0; i < 1 + lv; i++) { const a = .1 + i * .85, x = Math.cos(a) * .078, z = Math.sin(a) * .07 + .005; k.add(cyl(.0009, .0009, .034, 5), '#fff', { p: [x, .029, z] }); k.add(lathe([[0, .012], [.009, .008], [.019, 0], [0, .0005]].reverse(), 10), ['#f6a7bb', '#ffd27f', '#8fc9ea', '#c9a6ec'][i % 4], { p: [x, .045, z], c2: '#fff' }); k.add(cyl(.0095, .0095, .0018, 14), '#fff4e2', { p: [x, .0225, z] }); k.ball('#f2a08c', [x + .003, .0252, z + .002], [.003, .0022, .003]); }
    if (lv > 1) { tree(k, -.085, -.02, 1.2); tree(k, .05, -.075, 1.3); } if (lv > 2) { house(k, gl, { p: [-.075, .012, .04], r: .018, h: .022, roof: '#c98f66', roof2: '#f3d2ac', ry: .9 }); lamp(k, gl, -.03, .085); lamp(k, gl, .03, .09); }
  },
  toys(k, gl, lv, A) {
    const g = new Kit(), R = .042; g.add(tor(R, .0022), '#fff'); g.add(tor(R * .55, .0016), '#ffd27f'); for (let i = 0; i < 4; i++) g.add(cyl(.0011, .0011, R * 2, 6), '#fff', { r: [0, 0, i * .7854] }); const w = g.mesh(); w.position.set(-.025, .067, -.035); A.push([w, (o, t) => { o.rotation.z = t * .35; }]);
    for (let i = 0; i < 8; i++) { const c = new Kit(); c.add(cap(.0062, .004), ['#f6a7bb', '#8fc9ea', '#ffd27f', '#a9d8b8'][i % 4]); c.add(cyl(.0066, .0066, .003, 10), '#fff', { p: [0, .005, 0] }); const m = c.mesh(); A.push([m, (o, t) => { const a = t * .35 + i * .7854; o.position.set(-.025 + Math.cos(a) * R, .067 + Math.sin(a) * R - .006, -.035); }]); }
    for (const s of [-1, 1]) for (const z of [-.008, .008]) k.add(cyl(.0016, .0022, .06, 6), '#f0a27e', { p: [-.025 + s * .014, .04, -.035 + z], r: [0, 0, s * .47] });
    k.add(cyl(.024, .026, .005, 20), '#fff4e2', { p: [.06, .016, .015] }); const t2 = new Kit(); t2.add(lathe([[0, .018], [.008, .013], [.027, 0], [0, .001]].reverse(), 12), '#f6a7bb', { p: [0, .03, 0], c2: '#fff' }); t2.add(cyl(.0016, .0016, .03, 6), '#ffd27f', { p: [0, .015, 0] }); for (let i = 0; i < 4; i++) { const a = i * 1.571; t2.add(cap(.0032, .006), ['#fff', '#cbb6ec', '#8fc9ea', '#ffd27f'][i], { p: [Math.cos(a) * .017, .011, Math.sin(a) * .017], r: [1.571, 0, a] }); t2.add(cyl(.0006, .0006, .028, 4), '#fff', { p: [Math.cos(a) * .017, .016, Math.sin(a) * .017] }); } const m2 = t2.mesh(); m2.position.set(.06, .018, .015); A.push([m2, (o, t) => { o.rotation.y = -t * .7; }]);
    if (lv > 1) { house(k, gl, { p: [-.07, .012, .035], r: .017, h: .02, roof: '#ffd27f', roof2: '#fff0cc', ry: .7, chimney: false }); flag(k, .02, .012, .075, '#f6a7bb'); flag(k, .09, .012, -.03, '#8fc9ea'); } if (lv > 2) { for (let i = 0; i < 5; i++) { const b = new Kit(); b.ball(['#f6a7bb', '#8fc9ea', '#ffd27f', '#a9d8b8', '#cbb6ec'][i], [0, 0, 0], [.0085, .0102, .0085]); b.add(cyl(.0003, .0003, .03, 4), '#fff', { p: [0, -.024, 0] }); const m = b.mesh(); A.push([m, (o, t) => { o.position.set(.035 + (i - 2) * .013, .1 + Math.sin(t * 1.1 + i * 1.7) * .006 + (i % 2) * .012, -.055); o.rotation.z = Math.sin(t + i) * .12; }]); } lamp(k, gl, -.02, .08); tree(k, .085, -.06, 1.2); }
  },
  mail(k, gl, lv, A) {
    const h = .06 + lv * .01; k.add(cyl(.02, .025, h, 20), '#f0907f', { p: [-.015, .012 + h / 2, -.03], c2: '#f7b09f' }); k.add(lathe([[0, 0], [.027, 0], [.028, .004], [.02, .016], [0, .024]]), '#fff4e4', { p: [-.015, .012 + h, -.03] }); k.add(rbox(.022, .004, .006, .0015), '#7a4d49', { p: [-.015, .012 + h * .72, -.009] }); k.add(rbox(.015, .011, .003, .001), '#fffdf5', { p: [-.015, .012 + h * .72 + .006, -.0085], r: [-.15, 0, .08] }); k.add(cap(.0085, .008), '#b5795c', { p: [-.015, .022, -.0055], s: [1, 1, .35] }); gl.ball('#ffe9ac', [-.015, .012 + h * .42, -.0085], [.005, .005, .003]); flag(k, -.015, .034 + h, -.03, '#ffd27f');
    [['#d9b38c', .055, .02, .024], ['#e6c7a2', .075, -.012, .02], ['#d9b38c', .056, .02, .016]].forEach(([c, x, z, s], i) => { const y = i === 2 ? .044 : .012 + s / 2; k.add(rbox(s, s, s, .0015), c, { p: [x, y, z], r: [0, i * .4, 0] }); k.add(rbox(s * .2, s + .0008, s + .0008, .0008), '#fff4e2', { p: [x, y, z], r: [0, i * .4, 0] }); });
    for (let i = 0; i < 1 + lv; i++) { const g = new Kit(), s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .014, -.009, .001, -.008, 0, 0, -.006, 0, 0, .014, 0, 0, -.006, .009, .001, -.008, 0, 0, .014, 0, 0, -.006, 0, -.005, -.007], 3)); s.computeVertexNormals(); g.add(s, '#ffffff'); const m = g.mesh(mat('two', { vertexColors: true, side: THREE.DoubleSide })); A.push([m, (o, t) => { const a = t * (.7 + i * .08) + i * 1.8, r = .062 + i * .008; o.position.set(Math.cos(a) * r - .01, .09 + i * .012 + Math.sin(t * 1.6 + i) * .008, Math.sin(a) * r * .8 - .02); o.rotation.set(0, -a, -.35); }]); }
    if (lv > 1) { house(k, gl, { p: [-.07, .012, .03], r: .02, h: .024, roof: '#8fb8e8', roof2: '#cfe3fb', ry: .7 }); tree(k, .03, -.075, 1.2); } if (lv > 2) { house(k, gl, { p: [.075, .012, .06], r: .015, h: .02, roof: '#ffd27f', roof2: '#fff0cc', ry: -.7 }); lamp(k, gl, 0, .08); tree(k, -.08, -.04, 1.3); }
  },
  bottles(k, gl, lv, A) {
    k.add(lathe([[0, 0], [.045, 0], [.048, .006], [.045, .012], [.04, .01], [0, .006]]), '#fff4e8', { p: [0, .012, -.01] }); k.add(lathe([[0, .012], [.0035, .012], [.005, .024], [.018, .029], [.019, .031], [0, .03]]), '#fff4e8', { p: [0, .01, -.01] }); const wm = mat('water', { color: '#8fdcf2', emissive: '#1c5a70', rim: .8 }); const w = new THREE.Mesh(cyl(.041, .041, .002, 28), wm); w.position.set(0, .0212, -.01); A.push([w, (o, t) => { o.position.y = .0212 + Math.sin(t * 2) * .0005; }]);
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(sph, wm); A.push([m, (o, t) => { const q = (t * .8 + i / 14) % 1, a = i * 2.4; o.position.set(Math.cos(a) * q * .034, .042 + Math.sin(q * Math.PI) * .03 - q * .02, -.01 + Math.sin(a) * q * .034); o.scale.setScalar(.0022 + .001 * Math.sin(i)); }]); }
    for (let i = 0; i < 3 + lv; i++) { const a = 1.1 + i * 1.05, x = Math.cos(a) * .083, z = Math.sin(a) * .083; i % 2 ? tree(k, x, z, 1 + (i % 3) * .2, '#8fd0c4', '#d2f0e6') : lamp(k, gl, x, z); } if (lv > 1) house(k, gl, { p: [-.075, .012, -.045], r: .02, h: .024, roof: '#7cc4df', roof2: '#cbeefa', ry: .9 }); if (lv > 2) { house(k, gl, { p: [.075, .012, -.05], r: .022, h: .028, kind: 'dome', roof: '#8fd0c4', roof2: '#d2f0e6', ry: -.9 }); const b = new Kit(); b.add(lathe([[0, 0], [.006, .001], [.0095, .006], [0, .005]], 12), '#f0a27e'); b.add(cyl(.0005, .0005, .014, 4), '#a76', { p: [0, .011, 0] }); b.add(rbox(.008, .008, .001, .0004), '#fff', { p: [.0045, .013, 0] }); const m = b.mesh(); A.push([m, (o, t) => { const a = t * .4; o.position.set(Math.cos(a) * .029, .022, -.01 + Math.sin(a) * .029); o.rotation.y = -a; }]); }
  },
  other(k, gl, lv, A) {
    const p = [-.03, .012, -.03]; k.add(lathe([[0, 0], [.021, 0], [.015, .056], [0, .057]]), '#fff4e4', { p }); k.add(lathe([[0, .02], [.006, .015], [.019, 0], [0, .001]].reverse()), '#cbb6ec', { p: [p[0], .067, p[2]], c2: '#efe4ff' }); k.add(cap(.0075, .008), '#b5795c', { p: [p[0], .022, p[2] + .0195], s: [1, 1, .35] }); gl.ball('#ffe9ac', [p[0], .045, p[2] + .016], .005);
    const g = new Kit(); for (let i = 0; i < 4; i++) { g.add(rbox(.0095, .034, .0014, .0006), '#fff', { p: [Math.sin(i * 1.571) * .022, Math.cos(i * 1.571) * .022, 0], r: [0, 0, -i * 1.571] }); } g.ball('#ffd27f', [0, 0, .001], .0035); const m = g.mesh(); m.position.set(p[0], .067, p[2] + .02); A.push([m, (o, t) => { o.rotation.z = t * .6; }]);
    for (let i = 0; i < 1 + lv; i++) { const a = -.1 + i * .8, x = Math.cos(a) * .072, z = Math.sin(a) * .07, c = ['#f6a7bb', '#8fc9ea', '#ffd27f', '#a9d8b8'][i % 4]; k.add(rbox(.03, .012, .016, .002), '#d9a87c', { p: [x, .018, z], r: [0, -a + 1.57, 0] }); for (const s of [-1, 1]) k.add(cyl(.0009, .0009, .034, 5), '#fff', { p: [x + Math.sin(a) * s * .014, .029, z - Math.cos(a) * s * .014] }); k.add(rbox(.036, .0045, .023, .002), c, { p: [x, .047, z], r: [.18, -a + 1.57, 0] }); for (let j = 0; j < 4; j++) k.ball(['#f2a08c', '#ffd27f', '#a9d8b8', '#cbb6ec'][j], [x + Math.sin(a) * (j - 1.5) * .0065, .0265, z - Math.cos(a) * (j - 1.5) * .0065], .0032); }
    if (lv > 1) { house(k, gl, { p: [.03, .012, -.068], r: .019, h: .024, roof: '#a99be0', roof2: '#ded6ff', ry: .1 }); tree(k, -.085, .01, 1.2); } if (lv > 2) { house(k, gl, { p: [-.07, .012, .05], r: .017, h: .02, kind: 'dome', roof: '#f6c36c', roof2: '#ffe3a8', ry: .8 }); lamp(k, gl, -.015, .085); tree(k, .085, -.05, 1.3); }
  },
};
function fire(A, x, y, z) { const m = mat('fire', { color: '#ffb35a', emissive: '#ff7a2a', rim: 0 }); for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(sph, m); A.push([f, (o, t) => { const s = .8 + Math.sin(t * 9 + i * 2) * .2; o.scale.set(.0045, .009 * s, .0045); o.position.set(x + Math.cos(i * 2.1) * .003, y + .008 * s, z + Math.sin(i * 2.1) * .003); }]); } }

export class Town {
  constructor(kind, lv) { this.kind = kind; this.group = new THREE.Group(); this.grow = 1; this.R = .125; this.set(lv); this.sh = new THREE.Mesh(blobGeo, blobMat('#4a3550', .3)); this.sh.scale.setScalar(this.R * 2.75); this.sh.position.y = .002; this.sh.renderOrder = -2; this.group.add(this.sh); }
  set(lv) {
    this.lv = lv; if (this.inner) { this.inner.removeFromParent(); this.inner.traverse((o) => { if (o.isMesh && o.geometry !== sph) o.geometry.dispose(); }); }
    const g = (this.inner = new THREE.Group()), k = new Kit(), gl = new Kit(); this.anim = []; base(k, this.R, { home: 3, clothes: 11, books: 23, cups: 37, toys: 41, mail: 53, bottles: 67, other: 79 }[this.kind]); B[this.kind](k, gl, lv, this.anim); g.add(k.mesh()); if (gl.g.length) { const m = gl.mesh(mat('glow', { vertexColors: true, emissive: '#6b4a12', rim: .2 })); m.castShadow = false; g.add(m); } for (const [m] of this.anim) g.add(m); this.group.add(g); this.upd(0);
  }
  upd(t) { for (const [m, f] of this.anim) f(m, t); }
  /** 0→1 で ぽわんと 生える */
  update(dt, t) { this.upd(t); if (this.grow < 1) { this.grow = Math.min(1, this.grow + dt * .75); const x = this.grow, e = 1 - Math.pow(2, -9 * x) * Math.cos(x * 13); this.inner.scale.set(Math.max(.01, 1 + (e - 1) * .6), Math.max(.01, e), Math.max(.01, 1 + (e - 1) * .6)); } else this.inner.scale.setScalar(1); this.sh.material.opacity = .3 * FADE.value; }
}
