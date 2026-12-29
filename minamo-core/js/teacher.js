// js/teacher.js — 先生（ハル）。ポーズの つなぎ・呼吸・まばたき・口・目線と、「見ている ほうへ 来る」うごき。
import * as THREE from 'three';
import { GLTFLoader } from './vendor/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Rig, ease } from './rig.js';
import { POSES } from './data/poses.js';
import { G, TEACHER, shader } from './world.js';
import { t } from './i18n.js';

const V3 = THREE.Vector3, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), lp = THREE.MathUtils.lerp, cl = THREE.MathUtils.clamp;

/** 種目ごとの 服の 色。top: 上着に かける 色、leg: 短パンと レギンスの 色（0〜1）、line: ふちの 線 */
const WEAR = {
  yoga: { top: [1, 1, 1], leg: null, line: [.045, .085, .09] },
  qigong: { top: [1.05, 1.10, 1.22], leg: [.70, .75, .82], line: [.20, .23, .28] },
  taichi: { top: [.62, .80, .76], leg: [.23, .30, .29], line: [.05, .08, .075] },
  pilates: { top: [1.05, .73, .67], leg: [.20, .25, .42], line: [.04, .05, .10] },
  calm: { top: [.50, .58, 1.0], leg: [.24, .26, .50], line: [.05, .055, .13] },
};

export class Teacher {
  constructor(world) {
    this.world = world; this.stage = new THREE.Group(); this.spin = new THREE.Group(); this.body = new THREE.Group(); this.stage.add(this.spin); this.spin.add(this.body); world.root.add(this.stage); this.stage.position.copy(TEACHER);
    this.mat = new THREE.Mesh(world.matGeo, world.matMat); this.mat.scale.set(1, 1, 1); this.spin.add(this.mat); this.mat.frustumCulled = false;
    this.A = this.B = POSES.stand; this.name = 'stand'; this.k = 1; this.dur = 1; this.queue = []; this.turn = 0; this.turnK = 0; this.eyes = 0; this.eyesTo = 0; this.blink = 2; this.bv = 0; this.vis = 1; this.anchor = 'front'; this.mv = null; this.hold = 0; this.look = null; this.user = new V3(0, 1.4, .2); this.smile = .5; this.home = TEACHER.clone(); this.ready = false; this.P = null;
    this.halo(); this.orb();
  }
  async load(onProgress) {
    const L = new GLTFLoader(); L.register((p) => new VRMLoaderPlugin(p)); const g = await L.loadAsync(new URL('../models/haru.vrm', import.meta.url).href, onProgress), v = this.vrm = g.userData.vrm; VRMUtils.removeUnnecessaryVertices(g.scene); VRMUtils.combineSkeletons(g.scene);
    v.scene.traverse((o) => { o.frustumCulled = false; if (o.isMesh) for (const m of [].concat(o.material)) { if (m.isMToonMaterial) { if (m.isOutline) { m.outlineColorFactor?.setRGB(.10, .055, .05); if (/Bottoms|Body/.test(m.name)) m.outlineColorFactor?.setRGB(.045, .085, .09); } m.giEqualizationFactor = .85; } } });
    const h = v.humanoid, rest = {}; h.normalizedHumanBonesRoot.updateWorldMatrix(true, true); for (const b of Object.keys(h.normalizedHumanBones)) rest[b] = h.getNormalizedBoneNode(b).getWorldPosition(new V3()); this.rig = new Rig(rest); this.height = 1.593;
    this.eye = new THREE.Object3D(); this.world.root.add(this.eye); if (v.lookAt) v.lookAt.target = this.eye; this.body.add(v.scene); this.ready = true; this.pose('stand', 0); this.apply(0);
  }
  /** 服の 色を かえる。足の レギンスは 肌と 同じ 絵に あるので、青緑の 所だけを ぬりかえる */
  dress(name) {
    if (!this.ready || this.wear === name) return; const w = WEAR[name] || WEAR.yoga; this.wear = name; const mats = []; this.vrm.scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.isMToonMaterial && !mats.includes(m)) mats.push(m); });
    for (const m of mats) { const tops = /Tops/.test(m.name), legs = /Bottoms|Body/.test(m.name); if (!tops && !legs) continue; if (m.isOutline) { if (legs) m.outlineColorFactor.setRGB(...w.line); continue; } const O = m.userData.o ||= { map: m.map, shade: m.shadeMultiplyTexture, lit: m.color.clone(), sc: m.shadeColorFactor.clone() };
      if (tops) { const k = new THREE.Color(...w.top); m.color.copy(O.lit).multiply(k); m.shadeColorFactor.copy(O.sc).multiply(k); } else { const t = w.leg ? this.repaint(O.map, w.leg, name) : O.map; m.map = t; if (O.shade) m.shadeMultiplyTexture = t; } m.uniformsNeedUpdate = true; }
  }
  repaint(tex, [R, Gg, Bb], key) {
    const M = this.tint ||= new Map(), id = tex.uuid + key; if (M.has(id)) return M.get(id); const im = tex.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, c.width, c.height), d = D.data; for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2], u = Math.min(1, Math.max(0, (Math.min(gg, b) - r - 6) / 22)); if (!u) continue; const l = Math.max(gg, b) / 104; d[i] += (R * 255 * l - r) * u; d[i + 1] += (Gg * 255 * l - gg) * u; d[i + 2] += (Bb * 255 * l - b) * u; } g.putImageData(D, 0, 0);
    const t = new THREE.CanvasTexture(c); for (const k of ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'minFilter', 'magFilter', 'anisotropy', 'channel', 'generateMipmaps']) t[k] = tex[k]; t.offset.copy(tex.offset); t.repeat.copy(tex.repeat); t.needsUpdate = true; M.set(id, t); return t;
  }
  // ── ポーズ
  /** p: 名前 か 名前の ならび。t 秒で うごく */
  pose(p, t = 5) { const L = [].concat(p); this.queue = L.slice(1).map((n) => [n, t / L.length]); this.go(L[0], t / L.length); }
  go(n, t) { const P = POSES[n]; if (!P) throw new Error('pose ' + n); if (this.k < .999 && this.rig) this.freeze(); this.A = this.B; this.B = P; this.name = n; this.k = t > 0 ? 0 : 1; this.dur = Math.max(.01, t); if (t <= 0) { this.A = P; this.fz = null; } }
  freeze() { const q = {}; for (const n in this.rig.q) q[n] = this.rig.q[n].clone(); this.fz = { q, hips: this.rig.hips.clone(), k: 0 }; }
  get moving() { return this.k < 1 || this.queue.length > 0; }
  /** いますぐ この 姿に（光に なって 入れかわる ときに つかう） */
  snap(p) { this.queue = []; this.go(p, 0); }
  apply(dt) {
    const b = this.bv, still = this.dim ? .5 : 1, tm = G.uT.value; this.rig.solve(this.A, this.B, this.lin ? this.k : ease(this.k), { chest: -2.6 * b * still, shrug: 1.5 * b * still, hip: .003 * b, tilt: Math.sin(tm * .23) * .8, turn: Math.sin(tm * .17 + 1) * 1.1 + (this.gz || 0), nod: Math.sin(tm * .29) * .6 });
    if (this.fz) { this.fz.k += dt / 1.1; const k = ease(Math.min(1, this.fz.k)); for (const n in this.fz.q) this.rig.q[n]?.slerp(this.fz.q[n], 1 - k); this.rig.hips.lerp(this.fz.hips, 1 - k); if (this.fz.k >= 1) this.fz = null; }
    this.rig.apply(this.vrm.humanoid); this.P = this.rig.p;
  }
  // ── 光の 輪：呼吸の 目じるし
  halo() {
    this.ring = new THREE.Group(); const mk = (f, r0, r1, op) => new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96, 1), shader(`varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, f, { uniforms: { uA: { value: op }, uP: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.r1 = mk(`varying vec2 p; uniform float uA,uP; void main(){ float r=length(p); float a=atan(p.y,p.x); float l=exp(-pow((r-1.)*62.,2.))+exp(-abs(r-1.)*17.)*.34+exp(-abs(r-1.)*5.)*.10; l*=.9+.1*sin(a*3.+uT*.3); gl_FragColor=vec4(mix(c_glow,vec3(1.),.35)*uFade,l*uA); }`, .55, 1.5, 1);
    this.r2 = mk(`varying vec2 p; uniform float uA,uP; void main(){ float r=length(p); gl_FragColor=vec4(c_glow*uFade,uA*(1.-smoothstep(.0,1.02,r))*.30*(1.-.5*n_star)); }`, 0, 1.02, 1);
    this.ring.add(this.r1, this.r2); this.stage.add(this.ring); this.ring.traverse((o) => { o.renderOrder = -30; o.frustumCulled = false; }); this.ringA = 0; this.ringTo = 0; this.ringY = 1.05; this.ringR = .8;
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; this.lc = c.getContext('2d'); this.lt = new THREE.CanvasTexture(c); this.lt.colorSpace = THREE.SRGBColorSpace; this.lab = new THREE.Mesh(new THREE.PlaneGeometry(.40, .15), new THREE.MeshBasicMaterial({ map: this.lt, transparent: true, depthWrite: false, opacity: 0 })); this.lab.renderOrder = 30; this.stage.add(this.lab); this.labKey = '';
  }
  label(k) { if (this.labKey === k) return; this.labKey = k; const g = this.lc; g.clearRect(0, 0, 256, 96); if (k) { g.fillStyle = 'rgba(28,34,58,.46)'; g.beginPath(); g.roundRect(48, 12, 160, 74, 37); g.fill(); g.font = '500 48px "Zen Maru Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fffaf0'; g.fillText(t(k === 'in' ? 'inhale' : k === 'hold' ? 'holdOn' : 'exhale'), 128, 50); } this.lt.needsUpdate = true; }
  // ── 光に なって 移動する
  orb() { this.sp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.world.glow, color: '#ffe2b4', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); this.sp.renderOrder = 25; this.sp.frustumCulled = false; this.world.root.add(this.sp); }
  /** to: { pos, scale, quat, turn, pose } へ、光の 玉に なって うつる */
  travel(to) { const o = this.mv; if (o && !o.swapped) { o.to = { ...o.to, ...to, scale: to.scale, quat: to.quat }; return; } const from = this.stage.position.clone().add(new V3(0, this.midY() * this.stage.scale.x, 0)); this.mv = { to, k: 0, from, swapped: false }; }
  midY() { return this.ringY; }
  setAnchor(kind, head, fwd, up) {
    const q = new THREE.Quaternion(), e = new THREE.Euler(); let pos = this.home.clone(), s = 1;
    if (kind === 'down') { const f = new V3(fwd.x, 0, fwd.z); if (f.lengthSq() < .02) f.set(0, 0, -1); f.normalize(); const y = 0; pos = new V3(head.x + f.x * .82, y + .012, head.z + f.z * .82); s = .44; q.setFromEuler(e.set(0, Math.atan2(-f.x, -f.z), 0)); }
    else if (kind === 'up') { const m = new THREE.Matrix4(), z = fwd.clone().negate(), x = new V3().crossVectors(up, z).normalize(), y = new V3().crossVectors(z, x).normalize(); m.makeBasis(x, y, z); q.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), .42)); s = .62; pos = head.clone().addScaledVector(fwd, 2.1).addScaledVector(y, -.16); }
    else if (kind === 'side') { const f = new V3(fwd.x, 0, fwd.z).normalize(); pos = new V3(head.x + f.x * 2.9, .05, head.z + f.z * 2.9); q.setFromEuler(e.set(0, Math.atan2(-f.x, -f.z), 0)); }   // 横でも 鏡のように、こちらを 向く
    this.anchor = kind; this.anchorDir = (fwd || new V3(0, 0, -1)).clone(); this.travel({ pos, scale: s, quat: q });
  }
  // 目線を 見て、来る 場所を えらぶ（look で ゆるされた ときだけ）
  gaze(dt, head, fwd, up, xr) {
    if (!xr || this.mv) return; const pitch = Math.asin(cl(fwd.y, -1, 1)) * 57.3, yaw = Math.atan2(fwd.x, -fwd.z) * 57.3; let want = 'front';
    if (this.look === 'down' && pitch < -30 && head.y < 1.0) want = 'down'; else if (this.look === 'up' && pitch > 42) want = 'up'; else if (this.look === 'side' && Math.abs(yaw) > 48 && Math.abs(pitch) < 40) want = 'side';
    let far = want !== this.anchor; if (!far && want !== 'front') far = fwd.angleTo(this.anchorDir) > (want === 'up' ? .62 : .75);
    if (far && this.anchor !== 'front' && want === 'front' && this.look && this.keepT > 0) { this.keepT -= dt; return; }
    if (far) { this.hold += dt; if (this.hold > (want === 'front' ? 1.6 : 1.1)) { this.hold = 0; this.keepT = 1.2; this.setAnchor(want, head, fwd, up); } } else { this.hold = 0; this.keepT = 1.2; }
  }
  setLook(look, turn = 0) { this.look = look || null; this.turn = turn; if (look !== this.anchor && this.anchor !== 'front') this.setAnchor('front'); }
  update(dt, breath, phase, head, camPos, level) {
    if (!this.ready) return; this.bv = breath;
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.dur); } if (this.k >= 1 && this.queue.length) { const [n, s] = this.queue.shift(); this.go(n, s); }
    this.turnK = damp(this.turnK, this.turn, 1.1, dt); this.spin.rotation.y = this.turnK * Math.PI / 180;
    // 移動
    const m = this.mv; if (m) {
      m.k += dt; const T = [.85, 1.75, 2.75]; if (m.k < T[0]) this.vis = 1 - ease(m.k / T[0]); else if (m.k < T[1]) { this.vis = 0; if (!m.swapped) { m.swapped = true; this.stage.position.copy(m.to.pos); this.stage.scale.setScalar(m.to.scale ?? 1); this.stage.quaternion.copy(m.to.quat || new THREE.Quaternion()); if (m.to.turn !== undefined) this.turnK = this.turn = m.to.turn; if (m.to.pose) this.snap(m.to.pose); this.vrm.springBoneManager?.reset(); m.end = this.stage.localToWorld(new V3(0, this.midY(), 0)); } } else if (m.k < T[2]) this.vis = ease((m.k - T[1]) / (T[2] - T[1])); else { this.vis = 1; this.mv = null; }
      const e = m.end || m.from, u = ease(cl((m.k - .5) / 1.6, 0, 1)); this.sp.position.lerpVectors(m.from, e, u); this.sp.position.y += Math.sin(Math.PI * u) * .25; const a = Math.sin(Math.PI * cl(m.k / T[2], 0, 1)); this.sp.material.opacity = a * .85 * G.uFade.value; this.sp.scale.setScalar((.35 + a * .5) * lp(1, m.to.scale ?? 1, u)); this.sp.lookAt(camPos);
    } else this.sp.material.opacity = 0;
    this.spin.scale.setScalar(Math.max(.0001, this.vis)); this.spin.visible = this.vis > .01;
    // 目線：正面の ときは、そっと こちらを 見る
    const eye = this.vrm.humanoid.getNormalizedBoneNode('head'); this.apply(dt); const hp = this.headPos = this.body.localToWorld(this.P.head.clone().add(new V3(0, .07, .05))); const to = camPos.clone().sub(hp), hf = new V3(0, 0, 1).applyQuaternion(this.rig.w.head).applyQuaternion(this.body.getWorldQuaternion(new THREE.Quaternion())); const face = hf.angleTo(to) < .85 && !this.dim; const tg = face ? camPos : hp.clone().addScaledVector(hf, 2); this.eye.position.lerp(tg, 1 - Math.exp(-dt * 3)); void eye;
    // 顔
    const x = this.vrm.expressionManager; this.eyes = damp(this.eyes, this.eyesTo, 1.2, dt); this.blink -= dt; let bl = 0; if (this.blink < .16) { bl = Math.sin(Math.PI * cl(1 - this.blink / .16, 0, 1)); if (this.blink <= 0) this.blink = 2.6 + Math.random() * 4.2; } x.setValue('blink', Math.max(bl, this.eyes)); this.sm = damp(this.sm ?? .75, this.smile, 2, dt); x.setValue('relaxed', this.sm * (1 - Math.max(bl, this.eyes) * .75)); this.mouth = level * .62; x.setValue('aa', this.mouth); x.setValue('ih', level * .12);
    this.vrm.update(Math.min(dt, .05));
    // 輪
    const Pm = (this.P.head.y + this.P.hips.y) / 2, low = this.P.hips.y < .5, lie = this.P.head.y < .4 && low; this.ringY = damp(this.ringY, lie ? .52 : Pm + .04, 1.3, dt); this.ringR = damp(this.ringR, low ? .66 : .92, 1.3, dt); this.ringA = damp(this.ringA, this.ringTo, 1.4, dt); const R = this.ringR * (.70 + .42 * breath); this.ring.position.set(0, this.ringY, -.62); this.ring.scale.setScalar(R); const a = this.ringA * Math.min(1, this.vis + .2) * (this.mv ? Math.abs(this.vis) : 1); this.r1.material.uniforms.uA.value = a * (.55 + .45 * breath); this.r2.material.uniforms.uA.value = a * (.4 + .6 * breath);
    const lb = this.lab; if (phase) this.label(phase); lb.position.set(0, this.ringY + R + .13, -.6); lb.material.opacity = damp(lb.material.opacity, (phase && this.showLabel && !this.mv ? 1 : 0) * G.uFade.value * this.ringTo, 3, dt); lb.visible = lb.material.opacity > .01; lb.quaternion.copy(this.stage.quaternion).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(camPos, lb.getWorldPosition(new V3()), new V3(0, 1, 0).applyQuaternion(this.stage.quaternion))));
  }
}
