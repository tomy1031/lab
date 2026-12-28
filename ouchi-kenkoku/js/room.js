// room.js — 画面で あそぶ ときの、ちょっと ちらかった 部屋。MR では 使わない。
import * as THREE from 'three';
import { Kit, rbox, cyl, cap, lathe, sph, mat } from './kingdom.js';
import { plush } from './mat.js';

/** ちらかる 場所（7 か所）。y は 台の 高さ */
export const SLOTS = [
  { kind: 'mail', p: [1.02, .72, -1.32] }, { kind: 'clothes', p: [-1.42, .43, -.35] }, { kind: 'toys', p: [.62, .012, .3] }, { kind: 'books', p: [1.56, .5, -.2] },
  { kind: 'cups', p: [.28, .72, -1.36] }, { kind: 'bottles', p: [-.62, .012, .42] }, { kind: 'other', p: [-1.0, .62, -1.42] },
];
export const HOME = [0, .39, -.42];
const pick = (a, i) => a[((i % a.length) + a.length) % a.length];

function item(kind, i) {
  const k = new Kit(); let h = .02;
  if (kind === 'clothes') { const c = pick(['#8fb8dc', '#f2b3a4', '#f4e2b8', '#a9cfae', '#c7b6e2'], i); if (i % 3 === 2) { for (const s of [-1, 1]) k.add(cap(.014, .05), c, { p: [s * .014, .013, s * .012], r: [1.571, 0, s * .5] }); } else { k.ball(c, [0, .022, 0], [.09, .026, .075], '#fff'); k.ball(c, [.035, .034, .01], [.055, .024, .05]); k.ball(c, [-.045, .028, -.02], [.05, .022, .05]); for (const s of [-1, 1]) k.add(cap(.018, .06), c, { p: [s * .085, .018, .02], r: [1.4, 0, s * 1.1] }); } h = .05; }
  if (kind === 'books') { const c = pick(['#e58f7d', '#7fa6d8', '#f1c96f', '#8cc29b', '#a893d6'], i); k.add(rbox(.13, .024, .095, .003), c, { p: [0, .012, 0] }); k.add(rbox(.122, .018, .092, .001), '#fffaf0', { p: [.006, .012, .0025] }); h = .024; }
  if (kind === 'cups') { const c = pick(['#f3a99c', '#9cc9e6', '#ffffff', '#b7dcb5'], i); if (i % 3 === 1) { k.add(lathe([[0, 0], [.03, 0], [.062, .01], [.06, .013], [.028, .004], [0, .004]]), c); k.ball('#f0c27e', [.01, .012, .005], [.012, .008, .012]); } else { k.add(lathe([[0, 0], [.026, 0], [.03, .006], [.031, .07], [.028, .07], [.026, .012], [0, .01]]), c); k.add(cyl(.0275, .0275, .002, 16), '#a9754f', { p: [0, .052, 0] }); k.add(new THREE.TorusGeometry(.017, .0045, 6, 14), c, { p: [.038, .036, 0] }); } h = .06; }
  if (kind === 'toys') { if (i % 3 === 0) { k.ball('#c79a74', [0, .045, 0], [.045, .045, .04]).ball('#c79a74', [0, .105, .004], .04).ball('#f3dcc3', [0, .096, .036], [.018, .014, .012]); for (const s of [-1, 1]) { k.ball('#c79a74', [s * .03, .137, 0], .015).ball('#c79a74', [s * .04, .06, .02], [.016, .025, .016]).ball('#c79a74', [s * .025, .012, .035], [.018, .016, .024]).ball('#4a2f35', [s * .014, .112, .037], .005); } h = .15; } else if (i % 3 === 1) { for (let j = 0; j < 3; j++) k.add(rbox(.036, .036, .036, .004), pick(['#f2a08c', '#8fc9ea', '#ffd27f'], j), { p: [(j - 1) * .043, .018 + (j === 1 ? .0 : 0), (j % 2) * .02], r: [0, j * .5, 0] }); } else { k.ball('#ffd27f', [0, .036, 0], .036).add(new THREE.TorusGeometry(.036, .003, 6, 20), '#f2a08c', { p: [0, .036, 0] }); h = .07; } }
  if (kind === 'mail') { if (i % 3 === 0) { k.add(rbox(.15, .09, .11, .003), '#d9b38c', { p: [0, .045, 0] }); k.add(rbox(.032, .0915, .111, .001), '#efdcc0', { p: [0, .0455, 0] }); h = .09; } else { k.add(rbox(.11, .003, .075, .001), '#fffaf0', { p: [0, .003, 0] }); k.add(rbox(.02, .0036, .018, .001), '#f2a08c', { p: [.038, .003, -.02] }); h = .006; } }
  if (kind === 'bottles') { if (i % 3 === 2) { k.ball('#f4f1ea', [0, .026, 0], [.034, .026, .03]).ball('#e9e4da', [.014, .034, .008], [.018, .014, .017]); } else { const c = pick(['#bfe6f2', '#cdeccf', '#f6ddb0'], i); k.add(lathe([[0, 0], [.029, 0], [.031, .01], [.031, .11], [.012, .145], [.012, .158], [0, .158]]), c); k.add(cyl(.0145, .0145, .016, 12), pick(['#fff', '#f2a08c'], i), { p: [0, .163, 0] }); k.add(cyl(.0318, .0318, .045, 18), pick(['#7fa6d8', '#f1c96f', '#8cc29b'], i), { p: [0, .062, 0] }); h = .16; } }
  if (kind === 'other') { const q = i % 3; if (q === 0) { k.add(new THREE.TorusGeometry(.045, .006, 6, 22), '#6d6a78', { p: [0, .007, 0], r: [1.571, 0, 0] }).add(new THREE.TorusGeometry(.037, .006, 6, 22), '#7c7988', { p: [.006, .014, .003], r: [1.5, 0, 0] }); } else if (q === 1) { k.add(rbox(.13, .085, .05, .012), '#cbb6ec', { p: [0, .0425, 0] }); k.add(new THREE.TorusGeometry(.03, .005, 6, 16, Math.PI), '#a58fd8', { p: [0, .083, 0] }); h = .1; } else { k.add(rbox(.05, .018, .13, .008), '#6d6a78', { p: [0, .01, 0] }); for (let j = 0; j < 6; j++) k.ball(j ? '#fff' : '#f2a08c', [(j % 2 - .5) * .02, .02, -.04 + ((j / 2) | 0) * .022], .005); } }
  const m = k.mesh(); m.userData.h = h; return m;
}

export class Pile {
  /** 1 か所の ちらかり。items は つかんで 片づけられる */
  constructor(slot, n = 6, seed = 1, ring = false) {
    this.slot = slot; this.kind = SLOTS[slot].kind; this.group = new THREE.Group(); this.group.position.set(...SLOTS[slot].p); this.items = []; let y = 0; const r = (a) => { const x = Math.sin(seed * 91.7 + a * 47.3 + slot * 13.1) * 43758.5; return x - Math.floor(x); };
    for (let i = 0; i < n; i++) {
      const m = item(this.kind, i + seed), flat = this.kind === 'books' || this.kind === 'clothes', a = (i / n) * 6.28 + r(i) * .9, d = ring ? .185 + r(i + 9) * .03 : flat && i < n * .6 ? r(i) * .03 : .07 + r(i + 3) * .075;
      m.position.set(Math.cos(a) * d, ring || !(flat && i < n * .6) ? 0 : y, Math.sin(a) * d * .8); if (flat && !ring && i < n * .6) y += m.userData.h * .82; m.rotation.y = r(i + 5) * 6.28; if (this.kind === 'bottles' && i % 2 && i % 3 !== 2) { m.rotation.set(1.571, 0, r(i) * 6); m.position.y = .031; }
      m.userData.pile = this; this.group.add(m); this.items.push(m);
    }
  }
}

export class Room {
  constructor() {
    const g = (this.group = new THREE.Group()), k = new Kit(), wood = '#e6c39c', wood2 = '#f3deC2', wall = '#fbeee0'; this.surf = [];
    const solid = (kit, m) => { const me = kit.mesh(m || plush({ vertexColors: true, rim: .12, fade: false })); g.add(me); this.surf.push(me); return me; };
    // 床・壁
    const fl = new Kit(); for (let i = 0; i < 14; i++) fl.add(new THREE.BoxGeometry(.3, .04, 4.4), i % 2 ? '#ecd2b2' : '#e7caa8', { p: [-1.95 + i * .3, -.02, .1] }); fl.add(new THREE.BoxGeometry(4.5, 2.6, .08), wall, { p: [0, 1.3, -1.86] }); fl.add(new THREE.BoxGeometry(.08, 2.6, 4.4), '#f7e3d3', { p: [-2.09, 1.3, .1] }); fl.add(new THREE.BoxGeometry(4.5, .09, .02), '#fff8ee', { p: [0, .045, -1.81] }); fl.add(new THREE.BoxGeometry(.02, .09, 4.4), '#fff8ee', { p: [-2.04, .045, .1] }); solid(fl);
    k.add(cyl(1.02, 1.02, .012, 48), '#f6d9cd', { p: [0, .006, .02] }); k.add(cyl(.86, .86, .0125, 48), '#fdf0e6', { p: [0, .0068, .02] });
    // 低い テーブル（くにの まんなか）
    k.add(rbox(1.06, .05, .62, .02), wood, { p: [0, .365, -.42] }); for (const x of [-.45, .45]) for (const z of [-.66, -.18]) k.add(cyl(.024, .018, .34), wood2, { p: [x, .17, z] });
    // 机
    k.add(rbox(1.34, .045, .54, .012), wood, { p: [.66, .6975, -1.5] }); for (const x of [.06, 1.27]) for (const z of [-1.72, -1.3]) k.add(cyl(.022, .018, .68), wood2, { p: [x, .34, z] }); k.add(rbox(.34, .2, .48, .012), wood2, { p: [1.08, .575, -1.5] }); k.ball('#fff', [1.08, .58, -1.25], .014); k.add(rbox(.46, .3, .02, .008), '#5a5663', { p: [.66, .93, -1.68] }); k.add(rbox(.43, .27, .004, .002), '#a9cfe6', { p: [.66, .93, -1.668] }); k.add(cyl(.012, .012, .1), '#77737f', { p: [.66, .76, -1.69] }); k.add(rbox(.15, .008, .1, .003), '#77737f', { p: [.66, .724, -1.68] });
    // ソファ
    k.add(rbox(.74, .28, 1.5, .06), '#a9c6b8', { p: [-1.62, .28, -.35] }); k.add(rbox(.24, .52, 1.5, .08), '#9dbdae', { p: [-1.9, .56, -.35] }); for (const z of [-1.12, .42]) k.add(rbox(.74, .42, .2, .07), '#9dbdae', { p: [-1.62, .4, z] }); k.add(rbox(.34, .12, .34, .05), '#f3d3b2', { p: [-1.74, .56, .14], r: [0, .2, 1.1] });
    // 低い 棚と 本だな
    k.add(rbox(.62, .6, .4, .015), wood2, { p: [-1.0, .3, -1.6] }); for (const s of [-1, 1]) { k.add(rbox(.27, .5, .01, .01), '#fff6ea', { p: [-1 + s * .145, .3, -1.398] }); k.ball(wood, [-1 + s * .03, .32, -1.385], .012); }
    k.add(rbox(.34, .48, .9, .012), wood2, { p: [1.6, .24, -.2] }); for (let i = 0; i < 11; i++) k.add(rbox(.03, .2 + (i % 3) * .02, .055, .003), pick(['#e58f7d', '#7fa6d8', '#f1c96f', '#8cc29b', '#fff'], i), { p: [1.425, .2, -.52 + i * .062] });
    k.add(rbox(.02, .28, .8, .004), '#c99a70', { p: [1.434, .2, -.2] });
    // 窓・絵・植物・明かり
    k.add(rbox(1.0, .82, .05, .02), '#fff8ee', { p: [-.35, 1.5, -1.81] }); g.add(this._win()); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.ball('#f8d3c4', [-.35 + s * (.5 + i * .045), 1.44, -1.76 + (i % 2) * .02], [.035, .5, .03]); k.add(cyl(.01, .01, 1.5), wood, { p: [-.35, 1.96, -1.74], r: [0, 0, 1.571] });
    k.add(rbox(.3, .36, .02, .01), wood, { p: [1.24, 1.5, -1.8] }); k.add(rbox(.25, .31, .012, .004), '#cfe6f2', { p: [1.24, 1.5, -1.79] }); k.ball('#fff', [1.24, 1.47, -1.782], [.07, .045, .004]).ball('#fff', [1.2, 1.5, -1.782], [.045, .035, .004]).ball('#f7c65f', [1.3, 1.58, -1.782], [.022, .022, .004]);
    k.add(lathe([[0, 0], [.1, 0], [.13, .22], [.115, .22], [0, .2]]), '#f2b3a4', { p: [-1.66, .0, -1.52] }); for (let i = 0; i < 9; i++) { const a = i * .7; k.ball('#8cc29b', [-1.66 + Math.cos(a) * .13, .42 + (i % 3) * .11, -1.52 + Math.sin(a) * .11], [.05, .13, .03], '#bfe3bd'); }
    k.add(cyl(.02, .02, 1.36), '#c9a887', { p: [-1.9, .68, .72] }); k.add(cyl(.15, .15, .02, 24), '#c9a887', { p: [-1.9, .01, .72] }); k.add(lathe([[.1, .26], [.19, 0], [.186, 0], [.096, .26]]), '#fff0cf', { p: [-1.9, 1.32, .72] });
    // 片づける 先の かご
    this.basket = new THREE.Vector3(-1.72, .22, .98); k.add(lathe([[0, 0], [.13, 0], [.17, .26], [.155, .26], [.12, .02], [0, .02]]), '#e0b98d', { p: [-1.72, 0, .98] });
    solid(k); this.piles = []; this.flying = [];
    this.sun = new THREE.DirectionalLight('#ffe9cf', 2.0); this.sun.position.set(1.7, 2.9, 1.9); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = c.bottom = -2.3; c.right = c.top = 2.3; c.near = .5; c.far = 7; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .012; this.sun.shadow.radius = 6; this.sun.shadow.intensity = .5; this.sun.target.position.set(0, .3, -.5); g.add(this.sun, this.sun.target);
  }
  _win() { const c = document.createElement('canvas'); c.width = 128; c.height = 104; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 104); g.addColorStop(0, '#8fcdf0'); g.addColorStop(1, '#eaf7fb'); x.fillStyle = g; x.fillRect(0, 0, 128, 104); x.fillStyle = 'rgba(255,255,255,.92)'; for (const [a, b, r] of [[34, 56, 12], [48, 50, 16], [64, 57, 12], [92, 32, 8], [102, 29, 10], [112, 33, 7]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } x.fillStyle = '#b7dca8'; x.beginPath(); x.ellipse(40, 108, 60, 18, 0, 0, 7); x.ellipse(108, 108, 50, 24, 0, 0, 7); x.fill(); x.fillStyle = '#fff8ee'; x.fillRect(62, 0, 4, 104); x.fillRect(0, 50, 128, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(.92, .74), new THREE.MeshBasicMaterial({ map: t })); m.position.set(-.35, 1.5, -1.783); return m; }
  addPile(slot, n, seed, ring) { if (this.piles[slot]) this.removePile(slot); const p = new Pile(slot, n, seed, ring); p.seed = seed; p.ring = ring; this.piles[slot] = p; this.group.add(p.group); return p; }
  removePile(slot) { this.piles[slot]?.group.removeFromParent(); this.piles[slot] = null; }
  /** つつかれた 山が ぷるん と ゆれる */
  shake(p) { p.sh = 1; }
  /** 1 個を かごへ とばす */
  tidy(m) { const p = m.userData.pile; p.items.splice(p.items.indexOf(m), 1); this.group.attach(m); this.flying.push({ m, a: m.position.clone(), t: 0 }); if (!p.items.length) { p.group.removeFromParent(); this.piles[p.slot] = null; } }
  update(dt) { for (const p of this.piles) if (p?.sh) { p.sh = Math.max(0, p.sh - dt * 1.8); const w = Math.sin(p.sh * 22) * p.sh * .12; p.group.scale.set(1 - w * .6, 1 + w, 1 - w * .6); } for (const f of this.flying) { f.t = Math.min(1, f.t + dt * 1.5); const e = f.t * f.t * (3 - 2 * f.t); f.m.position.lerpVectors(f.a, this.basket, e); f.m.position.y += Math.sin(f.t * Math.PI) * .5; f.m.rotation.x += dt * 5; f.m.scale.setScalar(1 - e * .55); if (f.t >= 1) f.m.removeFromParent(); } this.flying = this.flying.filter((f) => f.t < 1); }
}
