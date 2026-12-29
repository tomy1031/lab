// 人物：軽くした 体に、手続きで 動き・表情・目線・手つなぎを つける
import * as T from 'three'; import { bin, json, tex, ramp, patch } from '../core/gfx.js'; import { clamp, damp, dampA, lerp, V, smooth } from '../core/util.js';
const store = new Map(), Z = new T.Vector3(0, 0, 1), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0); const q1 = new T.Quaternion(), q2 = new T.Quaternion(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), e1 = new T.Euler();
export function loadPerson(name) {
  if (!store.has(name)) store.set(name, Promise.all([json(`char/${name}.json`), bin(`char/${name}.bin`)]).then(([m, b]) => {
    const g = {}, col = new T.Color();
    for (const [k, p] of Object.entries(m.parts)) {
      const o = new T.BufferGeometry(), n = p.nv; o.setAttribute('position', new T.BufferAttribute(new Float32Array(b, p.P, n * 3), 3)); o.setAttribute('normal', new T.BufferAttribute(new Int8Array(b, p.N, n * 4), 4, true)); o.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b, p.U, n * 2), 2, true));
      const c = new Uint8Array(b, p.C, n * 4).slice(); for (let i = 0; i < n; i++) { col.setRGB(c[i * 4] / 255, c[i * 4 + 1] / 255, c[i * 4 + 2] / 255, T.SRGBColorSpace); c[i * 4] = col.r * 255; c[i * 4 + 1] = col.g * 255; c[i * 4 + 2] = col.b * 255; }
      o.setAttribute('color', new T.BufferAttribute(c, 4, true)); o.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(b, p.J, n * 4), 4)); o.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(b, p.W, n * 4), 4, true)); o.setIndex(new T.BufferAttribute(new Uint16Array(b, p.F, p.ni), 1));
      if (p.M) { o.morphAttributes.position = Object.entries(p.M).map(([mn, off]) => { const a = new T.BufferAttribute(new Float32Array(b, off, n * 3), 3); a.name = mn; return a; }); o.morphTargetsRelative = true; g.morphs = Object.keys(p.M); }
      o.boundingSphere = new T.Sphere(V(0, .9, 0), 1.4); g[k] = o;
    }
    const mat = new T.MeshToonMaterial({ map: tex(`char/${name}.webp`), gradientMap: ramp(), vertexColors: true, alphaTest: .42, side: T.DoubleSide });
    return tex(`char/${name}.webp`).ready.then(() => ({ name, m, g, mat }));
  })); return store.get(name);
}
// ポーズ：[前へ, 開き(下げるほど 大), ひじ, ひねり] ×左右、sp=背, hd=頭[x,y,z], kn=腰を 落とす
const REST = { l: [0, 1.22, .22, 0], r: [0, 1.22, .22, 0], sp: [0, 0, 0], hd: [0, 0, 0], kn: 0, hip: 0 };
export const POSES = {
  idle: REST, hunch: { l: [.45, 1.12, .9, 0], r: [.45, 1.12, .9, 0], sp: [.26, 0, 0], hd: [-.12, 0, 0], kn: .04 },
  wave: { r: [.2, -.75, .6, 0], wag: 1 }, reach: { r: [1.35, 1.15, .12, 0] }, reachUp: { r: [2.3, 1.1, .15, 0] }, both: { l: [1.2, 1.1, .3, 0], r: [1.2, 1.1, .3, 0] }, heart: { r: [.75, 1.0, 1.75, 0], l: [.70, 1.05, 1.7, 0], hd: [.18, 0, 0] },
  cry: { l: [1.45, .95, 2.05, 0], r: [1.45, .95, 2.05, 0], sp: [.28, 0, 0], hd: [.42, 0, 0], shake: 1 }, sit: { l: [.75, 1.2, .5, 0], r: [.75, 1.2, .5, 0], kn: 1, sit: 1, sp: [.06, 0, 0] }, sitcry: { l: [1.2, 1.0, 1.9, 0], r: [1.2, 1.0, 1.9, 0], sit: 1, sp: [.42, 0, 0], hd: [.45, 0, 0], shake: 1 },
  kneel: { kneel: 1, l: [.5, 1.1, .8, 0], r: [.6, 1.1, .6, 0], sp: [.15, 0, 0] }, point: { r: [1.45, .75, .05, 0], hd: [0, -.15, 0] }, cast: { l: [1.5, .95, .1, 0], r: [1.5, .95, .1, 0], sp: [-.08, 0, 0] }, up: { l: [2.7, .9, .1, 0], r: [2.7, .9, .1, 0], hd: [-.35, 0, 0], sp: [-.12, 0, 0] }, think: { r: [.9, 1.1, 2.0, 0], l: [.5, 1.15, 1.3, 0], hd: [.1, .1, .08] },
  hips: { l: [-.1, .72, 1.3, 0], r: [-.1, .72, 1.3, 0] }, stir: { r: [1.0, 1.05, .7, 0], l: [.3, 1.1, .7, 0], sp: [.18, 0, 0], hd: [.2, 0, 0], stir: 1 }, guard: { r: [.9, 1.15, .9, 0], l: [.8, 1.0, 1.2, 0] }, scared: { l: [1.3, 1.0, 2.2, 0], r: [1.3, 1.0, 2.2, 0], sp: [.3, 0, 0], hd: [.1, 0, 0], kn: .35, shake: 1.4 }, bow: { sp: [.6, 0, 0], hd: [.25, 0, 0], l: [.2, 1.2, .1, 0], r: [.2, 1.2, .1, 0] }, pray: { l: [1.0, 1.25, 1.35, .5], r: [1.0, 1.25, 1.35, .5], hd: [.35, 0, 0], sp: [.1, 0, 0] }, rope: { l: [2.4, 1.15, .5, 0], r: [2.6, 1.15, .4, 0], hd: [-.2, 0, 0], pull: 1 }, lie: { lie: 1, l: [.3, 1.1, .4, 0], r: [.3, 1.1, .4, 0] }, slash: { r: [2.2, .9, .5, 0], l: [.4, 1.0, .9, 0] }, cradle: { l: [.95, 1.12, 1.45, 0], r: [.95, 1.12, 1.35, 0], hd: [.38, .1, 0], sway: 1 },
};
export class Person {
  constructor(d, o = {}) {
    const { m, g } = d; this.d = d; this.name = o.name || ''; this.scale = m.scale * (o.scale || 1); this.root = new T.Group(); this.body = new T.Group(); this.root.add(this.body); this.body.scale.setScalar(this.scale); this.b = {}; this.h = {}; const list = []; const P = {}; m.bones.forEach(([n, , p]) => { P[n] = p; });
    for (const [n, par, p] of m.bones) { const b = this.b[n] = new T.Bone(); b.name = n; list.push(b); if (par) { b.position.set(p[0] - P[par][0], p[1] - P[par][1], p[2] - P[par][2]); this.b[par].add(b); } else { b.position.fromArray(p); this.body.add(b); } this.h[n] = p; }
    this.hipY = P.hips[1]; this.body.updateMatrixWorld(true); const sk = new T.Skeleton(list), mat = o.mat || d.mat; this.meshes = [];
    for (const k of ['body', 'face']) { const s = new T.SkinnedMesh(g[k], mat); s.frustumCulled = false; this.body.add(s); s.bind(sk, new T.Matrix4()); this.meshes.push(s); if (k === 'face') this.face = s; }
    this.mi = Object.fromEntries(g.morphs.map((n, i) => [n, i])); this.eyeH = P.leftEye[1] * this.scale; this.cur = JSON.parse(JSON.stringify(REST)); Object.assign(this.cur, { sit: 0, kneel: 0, lie: 0, shake: 0, wag: 0, stir: 0, pull: 0, sway: 0 }); this.pose = o.pose || 'idle'; this.basePose = this.pose; this.t = Math.random() * 9; this.blinkT = 2; this.yaw = 0; this.speed = 0; this.ph = 0; this.emo = {}; this.emoC = {}; this.talk = 0; this.look = null; this.lk = [0, 0]; this.held = null; this.alive = 1; this.pathDone = null; this.root.userData.person = this;
    this.pos = this.root.position; this.run = 0; this.old = o.old || 0;
    if (o.old && d.name === 'baba') { const g_ = new T.Group(), m_ = new T.MeshStandardMaterial({ color: '#c9a04a', roughness: .3, metalness: .5, emissive: '#3a2806' }), E = P.leftEye, H = P.head; for (const s of [-1, 1]) { const r = new T.Mesh(new T.TorusGeometry(.0215, .0017, 6, 26), m_); r.position.x = s * (Math.abs(E[0]) + .004); r.scale.y = .92; g_.add(r); const tp = new T.Mesh(new T.CylinderGeometry(.0013, .0013, .075, 5).rotateX(Math.PI / 2), m_); tp.position.set(s * (Math.abs(E[0]) + .026), .004, -.036); tp.rotation.y = s * .12; g_.add(tp); } const br_ = new T.Mesh(new T.CylinderGeometry(.0014, .0014, .02, 5).rotateZ(Math.PI / 2), m_); g_.add(br_); g_.position.set(0, E[1] - H[1] - .010, E[2] - H[2] + .068); this.b.head.add(g_); this.minBlink = .30; }
    this.shadow = blob(.36 * this.scale); this.root.add(this.shadow);
  }
  setPose(p) { this.pose = POSES[p] ? p : 'idle'; return this; } express(e = {}) { this.emo = e; return this; }
  faceTo(p) { this.tyaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); return this; }
  /** 歩いて 行く。着いたら resolve */
  walkTo(p, o = {}) { this.dest = V(p.x, 0, p.z); this.stopAt = o.near ?? .25; this.spd = o.speed ?? 1.35; this.pathDone?.(); return new Promise((r) => { this.pathDone = r; }); }
  stop() { this.dest = null; const f = this.pathDone; this.pathDone = null; f?.(); }
  say(t) { this.talk = t; }
  headPos(out = V()) { return this.b.head.getWorldPosition(out).add(v4.set(0, .09 * this.scale, 0)); }
  handPos(s = 'right', out = V()) { return this.b[s + 'Hand'].getWorldPosition(out); }
  update(dt, ground, frozen) {
    if (frozen) return; this.t += dt; const C = this.cur, B = this.b; let want = 0;
    if (this.dest) { const dx = this.dest.x - this.pos.x, dz = this.dest.z - this.pos.z, d = Math.hypot(dx, dz); if (d < this.stopAt) this.stop(); else { this.tyaw = Math.atan2(dx, dz); want = Math.min(this.spd, d * 3 + .3); } }
    this.speed = damp(this.speed, want, 8, dt); if (this.tyaw !== undefined) this.yaw = dampA(this.yaw, this.tyaw, 7, dt); this.root.rotation.y = this.yaw;
    if (this.speed > .02) { this.pos.x += Math.sin(this.yaw) * this.speed * dt; this.pos.z += Math.cos(this.yaw) * this.speed * dt; }
    if (ground && !this.noGround) { const gy = ground(this.pos.x, this.pos.z, this.pos.y + 1); this.pos.y = damp(this.pos.y, gy, 14, dt); }
    const P = POSES[this.pose], R = POSES[this.basePose === this.pose ? 'idle' : this.basePose] || REST, k = 1 - Math.exp(-7 * dt), mv = smooth(.05, .9, this.speed), run = smooth(2.2, 4, this.speed);
    for (const s of ['l', 'r']) { const a = P[s] || R[s] || REST[s]; for (let i = 0; i < 4; i++) C[s][i] = lerp(C[s][i], a[i], k); } for (const n of ['sp', 'hd']) { const a = P[n] || R[n] || REST[n]; for (let i = 0; i < 3; i++) C[n][i] = lerp(C[n][i], a[i], k); } for (const n of ['kn', 'sit', 'kneel', 'lie', 'shake', 'wag', 'stir', 'pull', 'sway']) C[n] = lerp(C[n] || 0, P[n] || 0, k);
    const st = 1 / (this.scale * .74); this.ph += this.speed * dt * (3.6 - run * 1.1) * st; const s = Math.sin(this.ph), c = Math.cos(this.ph), br = Math.sin(this.t * 1.55), sh = C.shake * Math.sin(this.t * 17) * .018, A = mv * (.42 + run * .42), sit = C.sit, kn = C.kneel;
    // 腰と 足
    const crouch = clamp(C.kn * (1 - sit)) * .28; B.hips.position.y = this.hipY * (1 - sit * .47 - kn * .42) - crouch * .5 - Math.abs(c) * .025 * mv + br * .002; B.hips.rotation.set(run * .16 + this.old * .04, s * .10 * mv, 0);
    for (const [sd, sg] of [['left', 1], ['right', -1]]) { const w = s * sg; let up = -w * A - .04 * mv, lo = Math.max(0, (sg * c) * .9) * mv * (.55 + run * .8) + .06 * mv; up += -crouch * 2.1; lo += crouch * 4; let ft = -(up + lo) * .5 * mv; if (sit > .01) { up = lerp(up, -1.5, sit); lo = lerp(lo, 1.45, sit); ft = lerp(ft, 0, sit); } if (kn > .01) { up = lerp(up, sg > 0 ? -1.45 : .10, kn); lo = lerp(lo, sg > 0 ? 1.45 : 1.6, kn); ft = lerp(ft, sg > 0 ? 0 : .5, kn); } B[sd + 'UpperLeg'].rotation.set(up, 0, sg * .015); B[sd + 'LowerLeg'].rotation.set(lo, 0, 0); B[sd + 'Foot'].rotation.set(ft, 0, 0); }
    // 背すじ・頭
    B.spine.rotation.set(C.sp[0] * .5 + br * .008, C.sp[1] - s * .06 * mv, C.sp[2] + C.sway * Math.sin(this.t * .9) * .05); B.chest.rotation.set(C.sp[0] * .35 + br * .012 + sh, -s * .06 * mv, 0); B.upperChest.rotation.set(C.sp[0] * .15 + br * .01, 0, 0);
    let hy = 0, hx = 0; if (this.look) { const t = this.look.isVector3 ? this.look : this.look(); this.headPos(v1); v2.copy(t).sub(v1); const yw = Math.atan2(v2.x, v2.z) - this.yaw, pt = Math.atan2(v2.y, Math.hypot(v2.x, v2.z)); hy = clamp(Math.atan2(Math.sin(yw), Math.cos(yw)), -1.05, 1.05); if (Math.abs(Math.atan2(Math.sin(yw), Math.cos(yw))) > 2.3) hy = 0; hx = clamp(-pt, -.5, .6); }
    this.lk[0] = damp(this.lk[0], hy, 5, dt); this.lk[1] = damp(this.lk[1], hx, 5, dt); const sl = this.look ? .35 : 1; B.neck.rotation.set(C.hd[0] * .4 * sl + this.lk[1] * .35 - C.sp[0] * .3, this.lk[0] * .4, 0); B.head.rotation.set(C.hd[0] * .6 * sl + this.lk[1] * .55 + sh * 2 + Math.sin(this.t * .7) * .012 + (this.talk > 0 ? Math.sin(this.t * 5.3) * .022 : 0), this.lk[0] * .5 + C.hd[1], C.hd[2] + Math.sin(this.t * .53) * .015);
    B.leftEye.rotation.set(this.lk[1] * .1, this.lk[0] * .12, 0); B.rightEye.rotation.copy(B.leftEye.rotation);
    // うで
    const arm = (sd, sg, a) => { let f = a[0] + s * sg * -A * .85 * (a[0] > .6 ? .2 : 1), o_ = a[1], el = a[2] + run * 1.0 * mv + .12 * mv; if (sg < 0) { o_ += C.wag * Math.sin(this.t * 8) * .28; f += C.stir * Math.sin(this.t * 3.4) * .14 + C.pull * Math.sin(this.t * 2.6) * -.5; el += C.stir * Math.cos(this.t * 3.4) * .16; } else f += C.pull * Math.sin(this.t * 2.6) * -.5; q1.setFromAxisAngle(X, -f); q2.setFromAxisAngle(Z, -sg * o_); B[sd + 'Shoulder'].rotation.set(0, 0, sg * .05 * br * .3); B[sd + 'UpperArm'].quaternion.copy(q1).multiply(q2); if (a[3]) B[sd + 'UpperArm'].quaternion.multiply(q2.setFromAxisAngle(X, a[3] * sg)); B[sd + 'LowerArm'].rotation.set(0, -sg * el, 0); B[sd + 'Hand'].rotation.set(0, 0, 0); };
    arm('left', 1, C.l); arm('right', -1, C.r);
    if (C.lie > .01) { this.body.rotation.x = -Math.PI / 2 * C.lie; this.body.position.y = .16 * C.lie; } else { this.body.rotation.x = 0; this.body.position.y = 0; }
    if (this.held) { this.heldK = damp(this.heldK || 0, 1, 5, dt); this.reach(this.held.side, this.held.at(), this.heldK); } else this.heldK = 0;
    // 表情
    this.blinkT -= dt; if (this.blinkT < 0) this.blinkT = 1.6 + Math.random() * 3.6; const bl = this.blinkT < .14 ? 1 - Math.abs(this.blinkT / .07 - 1) : 0; if (this.talk > 0) this.talk -= dt; const mo = this.talk > 0 ? .28 + .5 * Math.abs(Math.sin(this.t * 13)) * (.5 + .5 * Math.sin(this.t * 3.1)) : 0; const I = this.face.morphTargetInfluences;
    for (const n in this.mi) { const w = n === 'blink' ? Math.max(this.emo.blink || 0, (this.minBlink || 0) * (1 - (this.emo.joy || 0)), bl * (1 - (this.emo.joy || 0))) : n === 'a' ? Math.max(this.emo.a || 0, mo) : (this.emo[n] || 0); this.emoC[n] = damp(this.emoC[n] || 0, w, n === 'blink' || n === 'a' ? 30 : 6, dt); I[this.mi[n]] = this.emoC[n]; }
  }
  /** 手を その 場所へ のばす（2本の 骨の 計算） */
  reach(sd, target, k = 1) {
    const B = this.b, ua = B[sd + 'UpperArm'], la = B[sd + 'LowerArm'], ha = B[sd + 'Hand'], sg = sd === 'left' ? 1 : -1; ua.parent.updateWorldMatrix(true, false); const a = v1.setFromMatrixPosition(ua.matrixWorld.copy(ua.parent.matrixWorld).multiply(new T.Matrix4().makeTranslation(ua.position))), l1 = la.position.length() * this.scale, l2 = ha.position.length() * this.scale + .05 * this.scale;
    const d = v2.copy(target).sub(a), L = clamp(d.length(), .12, (l1 + l2) * .995), dir = d.normalize(); const ca = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), ang = Math.acos(ca); const pole = v3.set(sg * Math.cos(this.yaw) * .5, -1, -sg * Math.sin(this.yaw) * .5).addScaledVector(dir, -v3.dot(dir)); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const elb = v4.copy(dir).multiplyScalar(Math.cos(ang)).addScaledVector(pole, Math.sin(ang)); const pq = ua.parent.getWorldQuaternion(new T.Quaternion()).invert(); const loc = elb.clone().applyQuaternion(pq), ax = new T.Vector3(sg, 0, 0); const qa = new T.Quaternion().setFromUnitVectors(ax, loc.normalize()); ua.quaternion.slerp(qa, k); ua.updateWorldMatrix(false, true);
    const ep = la.getWorldPosition(V()), fd = V().copy(a).addScaledVector(dir, L).sub(ep).normalize(), pq2 = ua.getWorldQuaternion(new T.Quaternion()).invert(); la.quaternion.slerp(new T.Quaternion().setFromUnitVectors(ax, fd.applyQuaternion(pq2)), k);
  }
}
let bt; export function blob(r) { if (!bt) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.5, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); bt = new T.CanvasTexture(c); } const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, color: '#10141f', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.scale.setScalar(r); m.position.y = .03; m.renderOrder = 1; return m; }
