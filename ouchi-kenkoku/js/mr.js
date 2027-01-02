// mr.js — Quest の MR。床の 高さ・手と コントローラー・実物への 当たり（hit-test）・位置の 保存（anchors）・
// 実物の うしろに かくれる しくみ（depth-sensing、使えなければ 部屋の 面）を まとめる。
import * as THREE from 'three';

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

// 実物の 奥行きを 深度バッファへ 書く。少しだけ 奥へ ずらし、机に 立つ 足が ノイズで 欠けない ように する。
const OCC_V = 'void main(){gl_Position=vec4(position.xy,1.,1.);}';
const OCC_F = `uniform highp sampler2DArray uDepth;uniform vec4 uVp;uniform vec2 uNF;uniform vec2 uBias;
void main(){vec2 c=(gl_FragCoord.xy-uVp.xy)/uVp.zw;float l=0.;if(c.x>=1.){c.x-=1.;l=1.;}
float d=texture(uDepth,vec3(c,l)).r;if(d<=0.||d>=1.){gl_FragDepth=1.;return;}
float k=uNF.y-uNF.x,z=1./(uNF.x+d*k);z+=uBias.x+uBias.y*z;gl_FragDepth=clamp((1./z-uNF.x)/k,0.,1.);}`;
// 町の 足もとだけの 特別ルール：本物の 台は でこぼこで、深度にも 誤差が ある。台の 表面（高さ ±5cm の うすい 円柱の 中）に ある 実物は
// 奥へ ずらして 書き直し、町が 台に めりこんで 欠けない ように する。手や 背の 高い 物は 円柱の 外なので、ちゃんと 手前に 見える。
const LIFT_V = 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const LIFT_F = `uniform highp sampler2DArray uDepth;uniform vec4 uVp;uniform vec2 uNF;uniform vec4 uC;varying vec3 vW;
void main(){vec2 c=(gl_FragCoord.xy-uVp.xy)/uVp.zw;float l=0.;if(c.x>=1.){c.x-=1.;l=1.;}
float d=texture(uDepth,vec3(c,l)).r;if(d<=0.||d>=1.)discard;float k=uNF.y-uNF.x,z=1./(uNF.x+d*k);
vec3 r=vW-cameraPosition;float zv=-(viewMatrix*vec4(vW,1.)).z;vec3 p=cameraPosition+r*(z/zv);
if(abs(p.y-uC.y)>.05||distance(p.xz,uC.xz)>uC.w)discard;z+=.3;gl_FragDepth=clamp((1./z-uNF.x)/k,0.,1.);}`;
export function occlusionMaterial(tex = null) { return new THREE.ShaderMaterial({ vertexShader: OCC_V, fragmentShader: OCC_F, uniforms: { uDepth: { value: tex }, uVp: { value: new THREE.Vector4(0, 0, 1, 1) }, uNF: { value: new THREE.Vector2(10, 0) }, uBias: { value: new THREE.Vector2(.02, .012) } }, colorWrite: false, depthFunc: THREE.AlwaysDepth }); }

export class MR {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera, session: null, mode: 'mr', planes: [], features: {}, occlude: true }); this.pointers = []; this.head = { pos: new THREE.Vector3(0, 1.4, 0), dir: new THREE.Vector3(0, 0, -1), quat: new THREE.Quaternion(), speed: 0 }; this.occluders = new THREE.Group(); scene.add(this.occluders); this.anchors = new Map(); this.waits = []; this.onHide = this.onShow = this.onEnd = this.onMenu = null;
    const xr = renderer.xr, get = xr.getDepthSensingMesh.bind(xr); this.occMat = occlusionMaterial(); this.occMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.occMat); this.occMesh.frustumCulled = false; this.occMesh.renderOrder = -1e6;
    this.lifts = []; const lg = new THREE.CylinderGeometry(1, 1, .1, 20), u0 = this.occMat.uniforms; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(lg, new THREE.ShaderMaterial({ vertexShader: LIFT_V, fragmentShader: LIFT_F, uniforms: { uDepth: u0.uDepth, uVp: u0.uVp, uNF: u0.uNF, uC: { value: new THREE.Vector4() } }, colorWrite: false, depthFunc: THREE.AlwaysDepth, side: THREE.BackSide })); m.renderOrder = -9e5; m.visible = false; m.frustumCulled = false; scene.add(m); this.lifts.push(m); }
    xr.getDepthSensingMesh = () => {
      const m = get(); if (!m || !this.occlude) return null; const u = this.occMat.uniforms, cam = xr.getCamera(), v = cam.cameras[0]?.viewport; if (!v) return null;
      u.uDepth.value = xr.getDepthTexture ? xr.getDepthTexture() : m.material.uniforms.depthColor.value; u.uVp.value.set(v.x, v.y, v.z, v.w); u.uNF.value.set(1 / cam.near, Number.isFinite(cam.far) ? 1 / cam.far : 0); return this.occMesh;
    };
    for (let i = 0; i < 2; i++) this._hand(i);
  }
  static async supported() { try { return !!(await navigator.xr?.isSessionSupported('immersive-ar')); } catch { return false; } }
  _hand(i) {
    const xr = this.renderer.xr, c = xr.getController(i), g = xr.getControllerGrip(i), h = xr.getHand(i), p = { i, o: new THREE.Vector3(), d: new THREE.Vector3(0, 0, -1), pos: new THREE.Vector3(), vel: new THREE.Vector3(), palm: null, active: false, down: false, justDown: false, justUp: false, hit: null, src: null, hts: null, hand: h, grip: g, kind: 'mr', _dn: false, _up: false, squeeze: false };
    c.addEventListener('connected', (e) => { p.src = e.data; p.active = e.data.targetRayMode !== 'gaze' && e.data.targetRayMode !== 'screen'; p.hts?.cancel?.(); p.hts = null; if (this.features['hit-test']) this.session?.requestHitTestSource?.({ space: e.data.targetRaySpace })?.then((s) => { p.hts = s; }).catch(() => {}); });
    c.addEventListener('disconnected', () => { p.active = false; p.down = false; p.src = null; try { p.hts?.cancel?.(); } catch { /* 済み */ } p.hts = null; p.hit = null; p.palm = null; });
    c.addEventListener('selectstart', () => { p.down = true; p._dn = true; }); c.addEventListener('selectend', () => { p.down = false; p._up = true; }); c.addEventListener('squeezestart', () => { p.squeeze = true; }); c.addEventListener('squeezeend', () => { p.squeeze = false; });
    const line = new THREE.Mesh(new THREE.CylinderGeometry(.0012, .0028, 1, 6, 1, true).translate(0, .5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, depthTest: false })); line.renderOrder = 990; line.scale.z = .3; c.add(line); p.line = line;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.011, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd8c2', transparent: true, opacity: .9 })); g.add(dot); p.dot = dot; this.scene.add(c, g, h); c.visible = g.visible = false; p.ctl = c; this.pointers.push(p);
  }
  async start() {
    const base = { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'hit-test', 'anchors', 'plane-detection', 'mesh-detection'] }; let s;
    try { s = await navigator.xr.requestSession('immersive-ar', { ...base, optionalFeatures: [...base.optionalFeatures, 'depth-sensing'], depthSensing: { usagePreference: ['gpu-optimized'], dataFormatPreference: ['unsigned-short', 'luminance-alpha', 'float32'] } }); } catch (e) { if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') throw e; s = await navigator.xr.requestSession('immersive-ar', base); }
    this.session = s; const f = s.enabledFeatures ? [...s.enabledFeatures] : base.optionalFeatures; this.features = Object.fromEntries(f.map((x) => [x, true])); const xr = this.renderer.xr; xr.setReferenceSpaceType('local-floor'); xr.setFoveation?.(.6);
    s.addEventListener('end', () => { this.session = null; this.setLifts([]); this.planes = []; this.occluders.clear(); this.anchors.clear(); for (const p of this.pointers) { p.ctl.visible = p.grip.visible = false; p.active = p.down = false; p.hts = null; } for (const w of this.waits) w(null); this.waits = []; this.onEnd?.(); });
    s.addEventListener('visibilitychange', () => { s.visibilityState === 'visible' ? this.onShow?.() : s.visibilityState === 'hidden' && this.onHide?.(); }); await xr.setSession(s); this._sp = 0; this._last = null; return this;
  }
  end() { return this.session?.end().catch(() => {}); }
  /** 台に のって いる ものの 足もと [位置, 半径] を 毎コマ つたえる */
  setLifts(L) { const on = this.depthOn && !!this.occMat.uniforms.uDepth.value; this.lifts.forEach((m, i) => { const q = L[i]; if (!(m.visible = on && !!q)) return; m.position.copy(q[0]); m.scale.set(q[1], 1, q[1]); m.material.uniforms.uC.value.set(q[0].x, q[0].y, q[0].z, q[1]); }); }
  get depthOn() { return !!this.renderer.xr.hasDepthSensing?.() && this.occlude; }
  frame(dt, frame) {
    if (!frame || !this.session) return; const xr = this.renderer.xr, ref = (this.ref = xr.getReferenceSpace()); this.f = frame; const cam = xr.getCamera(); cam.matrixWorld.decompose(this.head.pos, this.head.quat, _p); this.head.dir.set(0, 0, -1).applyQuaternion(this.head.quat);
    if (this._last) { const v = Math.hypot(this.head.pos.x - this._last.x, this.head.pos.z - this._last.z) / Math.max(dt, .004); this.head.speed += (Math.min(v, 4) - this.head.speed) * Math.min(1, dt * 7); } this._last = this.head.pos.clone();
    for (const p of this.pointers) {
      p.justDown = p._dn; p.justUp = p._up; p._dn = p._up = false; if (!p.src) continue; p.ctl.visible = p.grip.visible = true;
      p.ctl.updateMatrixWorld(true); p.o.setFromMatrixPosition(p.ctl.matrixWorld); p.d.set(0, 0, -1).transformDirection(p.ctl.matrixWorld); const was = p.pos.clone(), j = p.hand.joints, tip = j?.['index-finger-tip'], hand = !!p.src.hand; p.dot.visible = !hand;
      if (hand && tip) { tip.getWorldPosition(p.pos); const w = j['middle-finger-metacarpal'], k = j['middle-finger-phalanx-proximal'], a = j['index-finger-phalanx-proximal'], b = j['pinky-finger-phalanx-proximal']; if (w && k && a && b) { const W = w.getWorldPosition(new THREE.Vector3()), K = k.getWorldPosition(new THREE.Vector3()), A = a.getWorldPosition(new THREE.Vector3()), Bb = b.getWorldPosition(new THREE.Vector3()); const n = A.sub(Bb).cross(K.clone().sub(W)).normalize(); if (p.src.handedness === 'left') n.negate(); p.palm = { pos: W.lerp(K, .6), n }; } } else { p.grip.getWorldPosition(p.pos); p.palm = p.squeeze ? { pos: p.pos.clone().add(new THREE.Vector3(0, .05, 0)), n: UP } : null; }
      p.vel.subVectors(p.pos, was).divideScalar(Math.max(dt, .004)); if (p.vel.lengthSq() > 25) p.vel.set(0, 0, 0);
      p.hit = null; if (p.hts) { try { const r = frame.getHitTestResults(p.hts)[0], ps = r?.getPose(ref); if (ps) { const o = ps.transform; p.hit = { p: new THREE.Vector3(o.position.x, o.position.y, o.position.z), n: new THREE.Vector3(0, 1, 0).applyQuaternion(_q.set(o.orientation.x, o.orientation.y, o.orientation.z, o.orientation.w)), r }; } } catch { /* この コマは なし */ } } if (!p.hit) p.hit = this.castPlanes(p.o, p.d);
      const b = p.src.gamepad?.buttons, mb = !!(b && (b[4]?.pressed || b[5]?.pressed)); if (mb && !p._mb) this.onMenu?.(); p._mb = mb;
    }
    if (frame.detectedPlanes) this._planes(frame, ref); this.occluders.visible = this.occlude && !xr.hasDepthSensing?.();
    for (const [id, a] of this.anchors) { if (!a.anchor) continue; try { const ps = frame.getPose(a.anchor.anchorSpace, ref); if (ps) { const o = ps.transform; a.pos.set(o.position.x, o.position.y, o.position.z); a.quat.set(o.orientation.x, o.orientation.y, o.orientation.z, o.orientation.w); a.ok = true; } } catch { a.anchor = null; } void id; }
    const w = this.waits; this.waits = []; for (const f of w) f(frame);
  }
  nextFrame() { return new Promise((r) => { if (!this.session) r(null); else this.waits.push(r); }); }
  /** つぎの コマの 中で fn(frame) を 動かす（XRFrame は コマの 外では 使えない） */
  inFrame(fn) { return new Promise((r) => { if (!this.session) r(null); else this.waits.push((f) => { let v = null; try { v = f && fn(f); } catch { /* この コマは なし */ } r(v); }); }); }
  _planes(frame, ref) {
    this._pt = (this._pt || 0) - 1; if (this._pt > 0) return; this._pt = 45; const L = []; for (const pl of frame.detectedPlanes) { const ps = frame.getPose(pl.planeSpace, ref); if (!ps || pl.polygon.length < 3) continue; const m = new THREE.Matrix4().fromArray(ps.transform.matrix); L.push({ m, inv: m.clone().invert(), poly: pl.polygon.map((q) => [q.x, q.z]), y: m.elements[13], horiz: Math.abs(m.elements[5]) > .8, label: pl.semanticLabel || '' }); } this.planes = L;
    this.occluders.clear(); for (const q of L) { if (/floor|ceiling|global/.test(q.label)) continue; const s = new THREE.Shape(q.poly.map(([x, z]) => new THREE.Vector2(x, -z))), g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), me = new THREE.Mesh(g, MR.occ); me.matrixAutoUpdate = false; me.matrix.copy(q.m).multiply(_m.makeTranslation(0, -.012, 0)); me.renderOrder = -1e5; this.occluders.add(me); }
  }
  static occ = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  /** 部屋の 面と 床へ 光線を 当てる（hit-test が 使えない とき） */
  castPlanes(o, d) {
    let best = null; for (const q of this.planes) { const O = o.clone().applyMatrix4(q.inv), D = d.clone().transformDirection(q.inv); if (Math.abs(D.y) < 1e-4) continue; const t = -O.y / D.y; if (t < .05 || t > 6 || (best && t > best.t)) continue; const x = O.x + D.x * t, z = O.z + D.z * t; let c = false; for (let i = 0, j = q.poly.length - 1; i < q.poly.length; j = i++) { const [xi, zi] = q.poly[i], [xj, zj] = q.poly[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } if (c) best = { t, p: o.clone().addScaledVector(d, t), n: new THREE.Vector3(0, 1, 0).transformDirection(q.m) }; }
    if (!best && d.y < -.05) { const t = -o.y / d.y; if (t < 5) best = { t, p: o.clone().addScaledVector(d, t), n: UP.clone() }; } return best;
  }
  /** その場所の 真上から 下へ。片づいた あとの 台の 高さを 測り直す */
  async drop(pos, up = .35) {
    const o = pos.clone().add(new THREE.Vector3(0, up, 0)); if (this.features['hit-test'] && window.XRRay) { let src = null; try { src = await this.session.requestHitTestSource({ space: this.ref, offsetRay: new XRRay({ x: o.x, y: o.y, z: o.z, w: 1 }, { x: 0, y: -1, z: 0, w: 0 }) }); for (let i = 0; i < 20; i++) { if (!this.session) break; const y = await this.inFrame((f) => f.getHitTestResults(src)[0]?.getPose(this.ref)?.transform.position.y); if (y != null) { if (y < o.y - .02) return new THREE.Vector3(pos.x, y, pos.z); } } } catch { /* 面で 代わりに 測る */ } finally { try { src?.cancel(); } catch { /* 済み */ } } }
    const h = this.castPlanes(o, new THREE.Vector3(0, -1, 0)); return new THREE.Vector3(pos.x, h && Math.abs(h.p.y - pos.y) < .5 ? h.p.y : pos.y, pos.z);
  }
  /** 位置を 部屋に とめる。戻り値は つぎの 日も 使える 番号（なければ null） */
  async anchor(id, pos, yaw) {
    const a = { pos: pos.clone(), quat: new THREE.Quaternion().setFromAxisAngle(UP, yaw), anchor: null, ok: true }; if (!this.features.anchors || !this.session) return null;
    try { a.anchor = await this.inFrame((f) => f.createAnchor?.(new XRRigidTransform({ x: pos.x, y: pos.y, z: pos.z }, { x: a.quat.x, y: a.quat.y, z: a.quat.z, w: a.quat.w }), this.ref)); if (!a.anchor) return null; this.forget(id); this.anchors.set(id, a); return a.anchor.requestPersistentHandle ? await a.anchor.requestPersistentHandle().catch(() => null) : null; } catch { return null; }
  }
  forget(id, uuid) { const a = this.anchors.get(id); try { a?.anchor?.delete(); } catch { /* 済み */ } this.anchors.delete(id); if (uuid) this.session?.deletePersistentAnchor?.(uuid)?.catch(() => {}); }
  async restore(id, uuid) {
    if (!uuid || !this.session?.restorePersistentAnchor) return null; try { const anchor = await Promise.race([this.session.restorePersistentAnchor(uuid), new Promise((_, n) => setTimeout(n, 4000, new Error('time')))]); const a = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), anchor, ok: false }; this.anchors.set(id, a); for (let i = 0; i < 200 && !a.ok; i++) if (!(await this.nextFrame())) return null; if (a.ok) return a; this.anchors.delete(id); } catch { /* 見つからない */ } return null;
  }
  /** かくれんぼ：台の 向こう側の ふち */
  hideSpots() {
    const out = [], h = this.head.pos; for (const q of this.planes) { if (!q.horiz || q.y < .25 || q.y > 1.3 || /ceiling|floor/.test(q.label)) continue; const c = new THREE.Vector3().setFromMatrixPosition(q.m); let far = 0; const dir = c.clone().sub(h).setY(0); if (dir.length() > 3.2) continue; dir.normalize(); for (const [x, z] of q.poly) { const w = new THREE.Vector3(x, 0, z).applyMatrix4(q.m); far = Math.max(far, w.sub(c).dot(dir)); } out.push(c.addScaledVector(dir, far + .07).setY(q.y - .1)); } return out;
  }
  pulse(p, v = .3, ms = 30) { try { p.src?.gamepad?.hapticActuators?.[0]?.pulse(v, ms); } catch { /* ない 機種 */ } }
}
