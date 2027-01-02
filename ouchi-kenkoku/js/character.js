// character.js — むくもと 住民。体は 1 枚の ふわふわ（sdf.js）、骨で 動き、耳と しっぽは ばねで 遅れて ゆれる。
// 大きさの 単位：体の 高さが およそ 1。使う 側が group.scale で 実寸（m）に する。
import * as THREE from 'three';
import { buildSDF, shellGeometry } from './sdf.js';
import { plush, furMaterial, FADE, blobMat, blobGeo } from './mat.js';

const B = { root: 0, hips: 1, chest: 2, head: 3, armL: 4, armR: 5, legL: 6, legR: 7, earL1: 8, earL2: 9, earR1: 10, earR2: 11, tail1: 12, tail2: 13, tail3: 14, tuft: 15 };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const mir = (f) => [f(-1, 'L'), f(1, 'R')];

// ── それぞれの 姿 ─────────────────────────────────────────
// 骨の 位置は 種類で 少し 変わる。joints は [x,y,z]（体の 座標）
function mukumo() {
  const cream = '#fff0dd', white = '#fffaf2', peach = '#f7b79f', mint = '#a9ddcb', mintL = '#d9f3e6';
  const J = { hips: [0, .2, 0], chest: [0, .38, 0], head: [0, .5, .02], earL1: [-.22, .83, 0], earL2: [-.42, .77, -.01], earR1: [.22, .83, 0], earR2: [.42, .77, -.01], armL: [-.19, .4, .06], armR: [.19, .4, .06], legL: [-.12, .15, .02], legR: [.12, .15, .02], tail1: [0, .24, -.18], tail2: [0, .4, -.36], tail3: [0, .62, -.42], tuft: [0, .98, .02] };
  const parts = [
    { e: [0, .3, 0], r: [.235, .235, .205], c: cream, bone: B.hips },
    { e: [0, .4, .01], r: [.18, .15, .165], c: cream, bone: B.chest, k: .1 },
    { e: [0, .69, .02], r: [.335, .315, .3], c: cream, bone: B.head, k: .06 },
    ...mir((s) => ({ e: [s * .2, .6, .12], r: [.17, .14, .16], c: cream, bone: B.head, k: .12 })),
    { e: [0, .585, .27], r: [.105, .068, .07], c: white, bone: B.head, k: .07, fur: .25 },
    ...mir((s, n) => ({ a: [s * .22, .83, 0], b: [s * .42, .77, -.01], ra: .07, rb: .098, c: cream, bone: [B['ear' + n + 1], B['ear' + n + 2]], k: .06 })),
    ...mir((s, n) => ({ a: [s * .42, .77, -.01], b: [s * .53, .53, .01], ra: .098, rb: .118, c: cream, c2: peach, bone: B['ear' + n + 2], k: .05 })),
    ...mir((s, n) => ({ a: [s * .17, .42, .06], b: [s * .27, .3, .13], ra: .07, rb: .068, c: cream, bone: B['arm' + n], k: .05 })),
    ...mir((s, n) => ({ e: [s * .125, .075, .06], r: [.1, .078, .135], c: cream, bone: B['leg' + n], k: .05, fur: .6 })),
    { a: [0, .24, -.17], b: [0, .4, -.34], ra: .1, rb: .165, c: cream, c2: mintL, bone: [B.tail1, B.tail2], k: .06, fur: 1.5 },
    { a: [0, .4, -.34], b: [0, .66, -.42], ra: .165, rb: .175, c: mintL, c2: mint, bone: [B.tail2, B.tail3], k: .08, fur: 1.5 },
    { a: [0, .66, -.42], b: [0, .86, -.33], ra: .165, rb: .07, c: mint, bone: B.tail3, k: .08, fur: 1.4 },
    { a: [0, .97, .03], b: [.03, 1.07, .03], ra: .085, rb: .06, c: mintL, bone: B.tuft, k: .05, fur: .5 },
    { a: [.03, 1.07, .03], b: [.09, 1.13, .03], ra: .055, rb: .02, c: mint, bone: B.tuft, k: .03, fur: .4 },
  ];
  const paints = [ { p: [0, .43, .03], r: [.3, .1, .3], fur: .12, hard: 3 },
    { p: [0, .3, .2], r: [.2, .2, .16], c: white, hard: 2 }, ...mir((s) => ({ p: [s * .235, .57, .27], r: [.085, .06, .12], c: '#ffb3a6', a: .85, hard: 1.6 })),
    ...mir((s) => ({ p: [s * .145, .67, .3], r: [.13, .13, .14], fur: .12, hard: 2 })), { p: [0, .58, .33], r: [.16, .1, .12], fur: .1, hard: 2 },
    ...mir((s) => ({ p: [s * .125, .03, .19], r: [.1, .07, .07], c: '#ffd3c4', fur: .2, a: .8 })),
  ];
  return { J, parts, paints, eye: [.145, .665, .042, .056], mouthY: .583, noseY: .61, nose: '#e58f7d', scarf: { y: .44, r: .2, c: '#7fb8e6' }, top: 1.14, furLen: .043, den: 70, voice: 1.0 };
}

const KIN = {
  // 羊の 仕立て屋・きつねの 司書・くまの カフェ・うさぎの ゆうえんち・ひよこの 郵便・ペンギンの 水の塔・ねこの なんでも屋
  sheep: { c: '#fff6ea', face: '#f6d7c0', scarf: '#f2a7bd', wool: 1, ears: 'side', earC: '#f6d7c0', fur: 1.5 },
  fox: { c: '#f3b27a', face: '#fff3e4', scarf: '#7b9bd6', ears: 'point', earC: '#8b5e4a', tail: '#fff3e4', fur: 1 },
  bear: { c: '#c79a74', face: '#f3dcc3', scarf: '#8cc7a1', ears: 'round', earC: '#c79a74', fur: 1 },
  rabbit: { c: '#fbe3ec', face: '#fff7fa', scarf: '#f7c65f', ears: 'long', earC: '#fbe3ec', fur: 1 },
  chick: { c: '#ffe07d', face: '#ffeeb0', scarf: '#e98a7a', ears: 'none', beak: 1, fur: .9 },
  penguin: { c: '#8fb4d9', face: '#fffaf3', scarf: '#f59f86', ears: 'none', beak: 1, belly: 1, fur: .5 },
  cat: { c: '#cfc6d8', face: '#f7f2fa', scarf: '#a58fd8', ears: 'point', earC: '#a79bb8', tail: '#a79bb8', fur: .9 },
};
function kin(id) {
  const q = KIN[id], c = q.c, y0 = .62;
  const J = { hips: [0, .2, 0], chest: [0, .36, 0], head: [0, .45, .01], earL1: [-.17, .84, 0], earL2: [-.19, 1, 0], earR1: [.17, .84, 0], earR2: [.19, 1, 0], armL: [-.19, .36, .04], armR: [.19, .36, .04], legL: [-.11, .12, .02], legR: [.11, .12, .02], tail1: [0, .2, -.2], tail2: [0, .3, -.32], tail3: [0, .42, -.36], tuft: [0, .88, .02] };
  const parts = [
    { e: [0, .28, 0], r: [.24, .23, .21], c, bone: B.hips }, { e: [0, y0, .01], r: [.31, .27, .27], c, bone: B.head, k: .06 },
    ...mir((s, n) => ({ a: [s * .19, .37, .04], b: [s * .28, .25, .08], ra: .065, rb: .06, c, bone: B['arm' + n], k: .04 })),
    ...mir((s, n) => ({ e: [s * .115, .06, .05], r: [.09, .065, .12], c: q.beak ? '#f4a560' : c, bone: B['leg' + n], k: .03, fur: .4 })),
  ];
  if (!q.beak) parts.push({ e: [0, .54, .23], r: [.115, .08, .08], c: q.face, bone: B.head, k: .06, fur: .2 });
  else parts.push({ e: [0, .575, .28], r: [.06, .032, .075], c: '#f4a560', bone: B.head, k: .012, fur: 0 });
  if (q.ears === 'point') parts.push(...mir((s, n) => ({ a: [s * .17, .8, 0], b: [s * .22, 1, 0], ra: .1, rb: .022, c, c2: q.earC, bone: B['ear' + n + 1], k: .05, fur: .6 })));
  if (q.ears === 'round') parts.push(...mir((s, n) => ({ e: [s * .225, .85, 0], r: [.1, .1, .065], c, bone: B['ear' + n + 1], k: .04 })));
  if (q.ears === 'side') parts.push(...mir((s, n) => ({ a: [s * .26, .68, 0], b: [s * .42, .6, .02], ra: .05, rb: .06, c: q.earC, bone: B['ear' + n + 1], k: .03, fur: .3 })));
  if (q.ears === 'long') parts.push(...mir((s, n) => ({ a: [s * .12, .84, 0], b: [s * .18, 1.05, -.01], ra: .062, rb: .068, c, bone: [B['ear' + n + 1], B['ear' + n + 2]], k: .05 }), 0), ...mir((s, n) => ({ a: [s * .18, 1.05, -.01], b: [s * .21, 1.2, .01], ra: .068, rb: .045, c, bone: B['ear' + n + 2], k: .04 })));
  if (q.wool) for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; parts.push({ e: [Math.cos(a) * .17, .84 + (i % 2) * .02, Math.sin(a) * .15 - .02], r: [.1, .09, .1], c, bone: B.head, k: .03, fur: 1.4 }); }
  if (q.wool) parts.push({ e: [0, .9, 0], r: [.14, .1, .13], c, bone: B.head, k: .03, fur: 1.4 });
  if (id === 'chick') parts.push({ a: [0, .87, .02], b: [.03, .98, .02], ra: .035, rb: .012, c: '#ffd05a', bone: B.tuft, k: .02 });
  if (q.tail) parts.push({ a: [0, .2, -.18], b: [0, .3, -.32], ra: .07, rb: .11, c, bone: [B.tail1, B.tail2], k: .05, fur: 1.3 }, { a: [0, .3, -.32], b: [0, .48, -.38], ra: .11, rb: .05, c, c2: q.tail, bone: B.tail2, k: .06, fur: 1.3 });
  else parts.push({ e: [0, .22, -.21], r: [.075, .07, .07], c: q.wool || id === 'rabbit' ? '#ffffff' : c, bone: B.tail1, k: .04, fur: 1.3 });
  const paints = [ { p: [0, .41, .02], r: [.3, .09, .3], fur: .1, hard: 3 },
    { p: [0, .26, .2], r: [.19, .2, .16], c: q.face, hard: 2 }, ...mir((s) => ({ p: [s * .2, .53, .23], r: [.075, .05, .11], c: '#ff9f98', a: .6, hard: 1.6 })), ...mir((s) => ({ p: [s * .12, .62, .27], r: [.11, .11, .12], fur: .12, hard: 2 })),
  ];
  if (q.wool || q.belly) paints.unshift({ p: [0, .58, .26], r: [.27, .22, .2], c: q.face, fur: .15, hard: 3 });
  if (q.beak) paints.push({ p: [0, .575, .345], r: [.1, .055, .085], c: '#f4a560', fur: 0, hard: 5 });
  if (q.ears === 'long') paints.push(...mir((s) => ({ p: [s * .18, 1.05, .07], r: [.045, .16, .05], c: '#f7a9bd', hard: 2 })));
  if (id === 'fox') paints.push(...mir((s) => ({ p: [s * .17, .52, .2], r: [.16, .11, .16], c: '#fff3e4', hard: 2 })));
  if (id === 'cat') for (const s of [-1, 0, 1]) paints.push({ p: [s * .07, .84, .14], r: [.02, .09, .12], c: '#a79bb8', hard: 3 });
  return { J, parts, paints, eye: [.12, .625, .034, .045], mouthY: .545, noseY: .575, nose: '#7a4d49', beak: q.beak, scarf: { y: .41, r: .2, c: q.scarf }, top: 1.02, furLen: .032 * q.fur, den: 46, voice: { sheep: .85, fox: 1.1, bear: .55, rabbit: 1.35, chick: 1.7, penguin: .95, cat: 1.2 }[id] };
}

const cache = new Map();
function bodyOf(id) {
  if (cache.has(id)) return cache.get(id);
  const S = id === 'mukumo' ? mukumo() : kin(id), hero = id === 'mukumo';
  const m = buildSDF(S.parts, { cell: hero ? .034 : .044, paints: S.paints });
  const out = { S, geo: m.geo, front: m.front, shells: shellGeometry(m.geo, hero ? 10 : 4) }; cache.set(id, out); return out;
}
/** 読みこみ中に 形を 先に つくる */
export async function prebuild(onStep) { const ids = ['mukumo', ...Object.keys(KIN)]; for (let i = 0; i < ids.length; i++) { bodyOf(ids[i]); onStep?.((i + 1) / ids.length); await new Promise((r) => setTimeout(r)); } }

const eyeM = new THREE.MeshPhongMaterial({ color: '#3a2630', shininess: 90, specular: '#7a6a72' }), hiM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const lineM = new THREE.MeshBasicMaterial({ color: '#4a2f35' }), mouthM = new THREE.MeshLambertMaterial({ color: '#c9575f', emissive: '#5a1f28' });
const ball = new THREE.SphereGeometry(1, 20, 14);
const arc = (r, t, a0, a1) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const a = lerp(a0, a1, i / 8); return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0); })), 14, t, 6);

/** 首や 耳の 先が 遅れて ついてくる、骨の ばね */
class Spring {
  constructor(bone, tip, { stiff = 60, drag = 7, grav = .6 } = {}) { this.b = bone; this.tip = new THREE.Vector3(...tip); this.len = this.tip.length(); this.dir = this.tip.clone().normalize(); this.p = null; this.v = new THREE.Vector3(); Object.assign(this, { stiff, drag, grav }); this.rest = bone.quaternion.clone(); }
  update(dt, scale) {
    const b = this.b; b.quaternion.copy(this.rest); if (b.userData.pose) b.quaternion.multiply(_q.setFromEuler(b.userData.pose)); b.parent.updateWorldMatrix(false, false); b.updateMatrix(); b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
    const o = _a.setFromMatrixPosition(b.matrixWorld), t = _b.copy(this.tip).applyMatrix4(b.matrixWorld), L = this.len * scale;
    if (!this.p || this.p.distanceToSquared(t) > L * L * 9) { this.p = t.clone(); this.v.set(0, 0, 0); }
    this.v.addScaledVector(_c.subVectors(t, this.p), this.stiff * dt); this.v.y -= this.grav * scale * dt * 9; this.v.multiplyScalar(Math.exp(-this.drag * dt)); this.p.addScaledVector(this.v, dt);
    this.p.sub(o).setLength(L).add(o);
    _d.copy(this.p).sub(o).normalize(); _m.copy(b.matrixWorld).invert(); _d.transformDirection(_m); // 骨の 座標での 向き
    _q.setFromUnitVectors(this.dir, _d); const ang = 2 * Math.acos(clamp(Math.abs(_q.w), 0, 1)); if (ang > 1.1) _q.slerp(_q2.identity(), 1 - 1.1 / ang);
    b.quaternion.multiply(_q); b.updateMatrixWorld(true);
  }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();

const POSES = { // 骨の 回転（ラジアン）と 腰の 高さ
  stand: {}, sit: { y: -.085, legL: [-1.15, .25, 0], legR: [-1.15, -.25, 0], armL: [-.35, 0, .1], armR: [-.35, 0, -.1] },
  sleep: { y: -.1, hips: [.2, 0, 0], head: [.42, .1, .16], legL: [-1.2, .3, 0], legR: [-1.2, -.3, 0], armL: [-.8, 0, .5], armR: [-.8, 0, -.5], ear: -.18 },
  wave: { armR: [-.3, 0, 2.3], head: [0, 0, .12] }, cheer: { armL: [-.2, 0, -2.4], armR: [-.2, 0, 2.4], head: [-.18, 0, 0], ear: .7 },
  point: { armR: [-1.55, -.25, .2], head: [0, 0, 0] }, eat: { armL: [-1.7, .55, .2], armR: [-1.7, -.55, -.2], head: [.12, 0, 0] },
  shy: { armL: [-1.75, .6, -.2], armR: [-1.75, -.6, .2], head: [.2, .1, .1], ear: -.25 }, carry: { armL: [-1.4, .2, 0], armR: [-1.4, -.2, 0] },
  peek: { hips: [.12, 0, .1], head: [0, 0, -.18] },
};

export class Character {
  constructor(id, { size = .2, shadow = true } = {}) {
    const { S, geo, shells, front } = bodyOf(id); this.id = id; this.S = S; this.size = size; this.hero = id === 'mukumo';
    this.group = new THREE.Group(); this.group.scale.setScalar(size); this.rig = new THREE.Group(); this.group.add(this.rig);
    const bones = Object.keys(B).map((n) => { const b = new THREE.Bone(); b.name = n; return b; }), parent = { hips: 'root', chest: 'hips', head: 'chest', armL: 'chest', armR: 'chest', legL: 'root', legR: 'root', earL1: 'head', earL2: 'earL1', earR1: 'head', earR2: 'earR1', tail1: 'hips', tail2: 'tail1', tail3: 'tail2', tuft: 'head' };
    this.b = Object.fromEntries(bones.map((b) => [b.name, b]));
    for (const [n, p] of Object.entries(parent)) { const j = S.J[n], q = S.J[p] || [0, 0, 0]; this.b[p].add(this.b[n]); this.b[n].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); }
    this.rig.add(this.b.root); this.rig.updateMatrixWorld(true);
    const inv = bones.map((b) => new THREE.Matrix4().copy(this.group.matrixWorld).invert().multiply(b.matrixWorld)); // group は まだ 原点
    const sk = new THREE.Skeleton(bones, bones.map((b) => { const m = new THREE.Matrix4(); m.setPosition(...(S.J[b.name] || [0, 0, 0])); return m.invert(); })); void inv;
    this.mBase = furMaterial({ shell: false, density: S.den }); this.mFur = furMaterial({ length: S.furLen, density: S.den });
    this.body = new THREE.SkinnedMesh(geo, this.mBase); this.fur = new THREE.SkinnedMesh(shells, this.mFur);
    for (const m of [this.body, this.fur]) { m.bindMode = THREE.DetachedBindMode; m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; this.rig.add(m); }
    // SkinnedMesh は 骨の ワールド行列を 使うので、メッシュの 行列は 打ち消す（bindMode = attached 相当）
    for (const m of [this.body, this.fur]) m.bindMode = THREE.AttachedBindMode;
    this.body.castShadow = true;
    this._face(front); this._scarf(front);
    this.springs = this.hero
      ? [new Spring(this.b.earL1, [-.22, -.05, 0], { stiff: 95, drag: 9 }), new Spring(this.b.earL2, [-.13, -.24, .02], { stiff: 62, drag: 6 }), new Spring(this.b.earR1, [.22, -.05, 0], { stiff: 95, drag: 9 }), new Spring(this.b.earR2, [.13, -.24, .02], { stiff: 62, drag: 6 }),
        new Spring(this.b.tail1, [0, .16, -.18], { stiff: 90, drag: 8, grav: .3 }), new Spring(this.b.tail2, [0, .22, -.06], { stiff: 60, drag: 6, grav: .2 }), new Spring(this.b.tail3, [0, .24, .09], { stiff: 48, drag: 5, grav: .2 }), new Spring(this.b.tuft, [.06, .15, 0], { stiff: 80, drag: 5, grav: .2 })]
      : [new Spring(this.b.earL1, [-.05, .18, 0], { stiff: 110, drag: 8, grav: .1 }), new Spring(this.b.earR1, [.05, .18, 0], { stiff: 110, drag: 8, grav: .1 }), new Spring(this.b.tail1, [0, .1, -.12], { stiff: 90, drag: 7, grav: .1 })];
    if (shadow) { this.shadow = new THREE.Mesh(blobGeo, blobMat()); this.shadow.renderOrder = -1; this.shadow.scale.setScalar(.62); this.group.add(this.shadow); }
    this.t = Math.random() * 9; this.pose = 'stand'; this.eyes = 'open'; this.mouth = 0; this.talk = 0; this.blinkT = 1 + Math.random() * 3; this.look = null; this.lx = this.ly = 0; this.petAmt = 0;
    this.hop = 0; this.sq = 1; this.sqv = 0; this.alt = 0; this.vel = 0; this.earWag = 0; this.tailWag = 0; this.cur = {}; this.tilt = 0;
  }
  _face(front) {
    const [ex, ey, rw, rh] = this.S.eye, J = this.S.J.head, H = this.b.head, at = (m, x, y, dz = 0) => { m.position.set(x - J[0], y - J[1], front(x, y) + dz - J[2]); H.add(m); return m; };
    this.eye = [-1, 1].map((s) => {
      const g = at(new THREE.Group(), s * ex, ey, .004); g.rotation.y = s * .3;
      const e = new THREE.Mesh(ball, eyeM); e.scale.set(rw, rh, .018); const h1 = new THREE.Mesh(ball, hiM); h1.scale.set(rw * .34, rh * .32, .006); h1.position.set(rw * .26 - s * .002, rh * .38, .0155);
      const h2 = new THREE.Mesh(ball, hiM); h2.scale.set(rw * .16, rh * .15, .005); h2.position.set(-rw * .32, -rh * .34, .0155);
      const open = new THREE.Group(); open.add(e, h1, h2); const happy = new THREE.Mesh(arc(rw * 1.02, rw * .15, .35, Math.PI - .35), lineM); happy.position.set(0, -rh * .42, .012); const sleep = new THREE.Mesh(arc(rw * 1.02, rw * .14, Math.PI + .4, Math.PI * 2 - .4), lineM); sleep.position.set(0, rh * .4, .012);
      g.add(open, happy, sleep); return { g, open, happy, sleep, h1, h2 };
    });
    if (!this.S.beak) {
      const n = at(new THREE.Mesh(ball, new THREE.MeshLambertMaterial({ color: this.S.nose })), 0, this.S.noseY, .002); n.scale.set(.026, .018, .014);
      const w = new THREE.Group(); at(w, 0, this.S.mouthY, .004); for (const s of [-1, 1]) { const a = new THREE.Mesh(arc(.024, .0052, Math.PI + .1, Math.PI * 2 - .1), lineM); a.position.set(s * .024, 0, 0); w.add(a); } this.mw = w;
      const o = at(new THREE.Mesh(ball, mouthM), 0, this.S.mouthY - .02, -.004); o.scale.set(.03, .001, .014); this.mo = o;
    }
  }
  _scarf() {
    const { y, r, c } = this.S.scarf, J = this.S.J.chest, m = plush({ color: c, fade: false }), g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, .036, 10, 30), m); t.rotation.x = Math.PI / 2; t.scale.set(1, .95, 1); g.add(t);
    for (const [a, l] of [[.28, .13], [-.12, .1]]) { const e = new THREE.Mesh(new THREE.CapsuleGeometry(.032, l, 4, 10), m); e.scale.z = .5; e.position.set(.07 + a * .12, -.075, r + .03); e.rotation.set(-.12, 0, a); g.add(e); }
    const k = new THREE.Mesh(ball, m); k.scale.setScalar(.045); k.position.set(.07, 0, r + .022); g.add(k); g.position.set(-J[0], y - J[1], .01); this.b.chest.add(g); this.scarf = g;
  }
  /** かぶりもの：crown / flower / none */
  wear(kind) {
    this.hat?.removeFromParent(); this.hat = null; if (!kind || kind === 'none') return; const g = new THREE.Group();
    if (kind === 'crown') { const m = new THREE.MeshPhongMaterial({ color: '#ffd35e', emissive: '#7a4d00', shininess: 60 }); const r = new THREE.Mesh(new THREE.CylinderGeometry(.1, .09, .05, 20, 1, true), m); m.side = THREE.DoubleSide; g.add(r); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, c = new THREE.Mesh(new THREE.ConeGeometry(.032, .07, 4), m), p = new THREE.Mesh(ball, new THREE.MeshLambertMaterial({ color: ['#ff8fa3', '#8fd0ff'][i % 2], emissive: '#333' })); c.position.set(Math.cos(a) * .096, .05, Math.sin(a) * .096); p.scale.setScalar(.014); p.position.set(Math.cos(a) * .098, .092, Math.sin(a) * .098); g.add(c, p); } g.position.set(-.13, .435, .08); g.rotation.set(.12, 0, .3); }
    if (kind === 'flower') { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, p = new THREE.Mesh(ball, plush({ color: '#ff9fb6', fade: false })); p.scale.set(.034, .034, .016); p.position.set(Math.cos(a) * .036, Math.sin(a) * .036, 0); g.add(p); } const c = new THREE.Mesh(ball, plush({ color: '#ffd35e', fade: false })); c.scale.setScalar(.022); c.position.z = .012; g.add(c); g.position.set(-.2, .38, .24); g.rotation.set(-.4, -.5, 0); }
    this.b.head.add(g); this.hat = g;
  }
  headWorld(v = new THREE.Vector3()) { return v.set(0, .18, 0).applyMatrix4(this.b.head.matrixWorld); }
  topWorld(v = new THREE.Vector3()) { return v.set(0, this.S.top + .1, 0).applyMatrix4(this.group.matrixWorld); }
  squash(v) { this.sqv += v; }
  /** 1 コマ 進める。vel は 移動の 速さ（体の 大きさ / 秒） */
  update(dt) {
    this.t += dt; const t = this.t, P = POSES[this.pose] || {}, b = this.b, cur = this.cur;
    const set = (n, e, sp = 9) => { const c = (cur[n] ||= [0, 0, 0]); for (let i = 0; i < 3; i++) c[i] = damp(c[i], e?.[i] || 0, sp, dt); return c; };
    // 走る ときは ぴょんぴょん はねる
    const mv = clamp(this.vel, 0, 4); this.hop = mv > .05 ? this.hop + dt * (1.7 + mv * .35) : Math.ceil(this.hop - .001) > this.hop && this.hop % 1 > .02 ? Math.min(Math.ceil(this.hop), this.hop + dt * 2.4) : Math.round(this.hop);
    const ph = this.hop % 1, air = Math.sin(Math.min(1, ph / .72) * Math.PI) * (ph < .72 ? 1 : 0), land = ph >= .72 ? Math.sin(((ph - .72) / .28) * Math.PI) : 0, moving = ph > .001 ? 1 : 0;
    this.sqv += (1 - this.sq) * 210 * dt; this.sqv *= Math.exp(-9 * dt); this.sq = clamp(this.sq + this.sqv * dt, .72, 1.28);
    const breath = Math.sin(t * (this.pose === 'sleep' ? 1.5 : 2.3)) * (this.pose === 'sleep' ? .022 : .012), sy = this.sq * (1 + breath + air * .06 - land * .13), sx = 1 / Math.sqrt(sy);
    b.root.scale.set(sx, sy, sx); const py = set('y', [P.y || 0, 0, 0])[0]; b.root.position.y = py + air * (.12 + mv * .035) + this.alt;
    const talk = this.talk > 0 ? Math.sin(t * 13) * .5 + .5 : 0; this.talk = Math.max(0, this.talk - dt);
    const h = set('hips', P.hips); b.hips.rotation.set(h[0] + moving * (air * .14 - .02), h[1], h[2] + Math.sin(t * 1.1) * .012 + this.tilt); this.tilt = damp(this.tilt, 0, 5, dt);
    // 顔を 向ける
    let ty = Math.sin(t * .31) * .12, tx = Math.sin(t * .43) * .05;
    if (this.look && this.pose !== 'sleep') { b.chest.updateWorldMatrix(true, false); _a.copy(this.look); _m.copy(b.chest.matrixWorld).invert(); _a.applyMatrix4(_m); _a.y -= .3; ty = Math.atan2(_a.x, _a.z); tx = -Math.atan2(_a.y, Math.hypot(_a.x, _a.z)); if (Math.abs(ty) > 2.2) ty = 0; ty = clamp(ty, -1.05, 1.05); tx = clamp(tx, -.75, .5); }
    this.ly = damp(this.ly, ty, 6, dt); this.lx = damp(this.lx, tx, 6, dt); const hd = set('head', P.head, 6);
    b.head.rotation.set(hd[0] + this.lx + talk * .035 + this.petAmt * .12, hd[1] + this.ly, hd[2] + Math.sin(t * .8) * .03 + this.petAmt * Math.sin(t * 3.2) * .1);
    const swing = moving * air; for (const [n, s] of [['armL', -1], ['armR', 1]]) { const a = set(n, P[n], 11); b[n].rotation.set(a[0] - swing * .5, a[1], a[2] + s * (swing * .7 + Math.sin(t * 2.3) * .03) + (this.pose === 'wave' && s > 0 ? Math.sin(t * 9) * .35 : 0) + (this.pose === 'cheer' ? Math.sin(t * 11 + s) * .18 : 0)); }
    for (const [n, s] of [['legL', -1], ['legR', 1]]) { const a = set(n, P[n], 11); b[n].rotation.set(a[0] + swing * (s > 0 ? .7 : .35), a[1], a[2]); }
    const er = set('ear', [P.ear || 0, 0, 0], 7)[0] + this.earWag * Math.sin(t * 14) * .3 + this.petAmt * .25; this.earWag = damp(this.earWag, 0, 1.6, dt);
    if (this.hero) { (b.earL1.userData.pose ||= new THREE.Euler()).set(0, 0, -er * .9); (b.earR1.userData.pose ||= new THREE.Euler()).set(0, 0, er * .9); (b.tail1.userData.pose ||= new THREE.Euler()).set(0, Math.sin(t * (2 + this.tailWag * 7)) * (.12 + this.tailWag * .4), 0); }
    else (b.tail1.userData.pose ||= new THREE.Euler()).set(0, Math.sin(t * 3) * .2, 0);
    this.tailWag = damp(this.tailWag, 0, .8, dt);
    // 目と 口
    this.blinkT -= dt; if (this.blinkT < -.13) this.blinkT = 1.6 + Math.random() * 3.4; const bl = this.blinkT < 0 ? Math.abs(this.blinkT + .065) / .065 : 1;
    const mode = this.pose === 'sleep' ? 'sleep' : this.petAmt > .35 ? 'happy' : this.eyes;
    for (const e of this.eye) { e.open.visible = mode === 'open' || mode === 'wow'; e.happy.visible = mode === 'happy'; e.sleep.visible = mode === 'sleep'; const k = mode === 'wow' ? 1.16 : 1; e.open.scale.set(k, k * Math.max(.08, bl), 1); e.open.position.set(this.ly * .008, -this.lx * .008, 0); }
    if (this.mo) { this.mouth = damp(this.mouth, this.talk > 0 ? .25 + talk * .75 : this.eyes === 'wow' || this.pose === 'cheer' ? .9 : 0, 22, dt); this.mo.visible = this.mouth > .06; this.mo.scale.set(.02 + this.mouth * .012, .004 + this.mouth * .026, .014); }
    this.rig.updateWorldMatrix(true, true); const sc = _a.setFromMatrixScale(this.group.matrixWorld).x, d2 = Math.min(dt, 1 / 40); for (const s of this.springs) s.update(d2, sc);
    const f = this.hero ? 1 : FADE.value; this.mBase.userData.u.uFade.value = f; this.mFur.userData.u.uFade.value = f; if (this.shadow) { this.shadow.position.y = .012; const a = 1 - clamp(b.root.position.y * 1.6, 0, .75); this.shadow.material.opacity = .34 * a * f; this.shadow.scale.setScalar(.66 * (1 + (1 - a) * .3)); }
  }
}

export { KIN };
