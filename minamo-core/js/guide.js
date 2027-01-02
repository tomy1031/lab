// js/guide.js — 使う人の 手。手は 光の つぶで 見せ、「手の 灯り」が 先生と 同じ 手の 場所を そっと 教える（点数は つけない）
import * as THREE from 'three';
import { G, shader } from './world.js';
const V3 = THREE.Vector3;
const TIP = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip', ...['index', 'middle', 'ring', 'pinky'].flatMap((f) => ['finger-metacarpal', 'finger-phalanx-proximal', 'finger-phalanx-intermediate', 'finger-phalanx-distal', 'finger-tip'].map((j) => `${f}-${j}`))];

export class Hands {
  constructor(scene, glow) {
    const n = 54, g = new THREE.IcosahedronGeometry(1, 1); this.m = new THREE.InstancedMesh(g, shader(`varying vec3 n,w; void main(){ vec4 p=modelMatrix*instanceMatrix*vec4(position,1.); w=p.xyz; n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }`, `varying vec3 n,w; void main(){ float f=pow(1.-max(dot(normalize(cameraPosition-w),n),0.),1.6); vec3 c=mix(c_glow,vec3(1.),.35); gl_FragColor=vec4(c*uFade,.26+.58*f); }`, { transparent: true, depthWrite: false }), n); this.m.frustumCulled = false; this.m.renderOrder = 15; scene.add(this.m); this.pos = { left: null, right: null }; this.M = new THREE.Matrix4(); this.z = new THREE.Matrix4().makeScale(0, 0, 0); this.n = n;
    this.lights = ['R', 'L'].map(() => { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glow, color: '#ffd9a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); s.renderOrder = 16; s.frustumCulled = false; scene.add(s); const c = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 40), new THREE.MeshBasicMaterial({ color: '#fff1d2', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide })); c.renderOrder = 17; c.frustumCulled = false; scene.add(c); return { s, c, a: 0, warm: 0, p: new V3() }; }); this.neutral = null; this.scale = 1;
  }
  /** コントローラーと 手の うごきを 読む（rig の 中の 座標 → 世界） */
  read(frame, ref, session, rig) {
    let k = 0; this.pos.left = this.pos.right = null; if (session && frame) for (const s of session.inputSources) {
      if (s.hand && frame.getJointPose) { for (const j of TIP) { const sp = s.hand.get(j), p = sp && frame.getJointPose(sp, ref); if (!p) continue; const v = new V3().copy(p.transform.position); rig.localToWorld(v); const r = Math.min(.0135, (p.radius || .008) * (/tip/.test(j) ? .9 : 1)); if (k < this.n) this.m.setMatrixAt(k++, this.M.makeScale(r, r, r).setPosition(v)); if (j === 'middle-finger-phalanx-proximal') this.pos[s.handedness] = v.clone(); } }
      else if (s.gripSpace) { const p = frame.getPose(s.gripSpace, ref); if (!p) continue; const v = new V3().copy(p.transform.position); rig.localToWorld(v); if (k < this.n) this.m.setMatrixAt(k++, this.M.makeScale(.035, .035, .035).setPosition(v)); this.pos[s.handedness] = v.clone(); }
    }
    for (let i = k; i < this.n; i++) this.m.setMatrixAt(i, this.z); this.m.instanceMatrix.needsUpdate = true;
  }
  /** らくな 姿勢の ときの 頭の 高さを おぼえて、先生との 体の 大きさの ちがいを 合わせる */
  calibrate(head, T) { if (!T.P) return; const th = T.P.head.y + .06; const stand = T.P.hips.y > .7; this.scale = stand ? THREE.MathUtils.clamp(head.y / th, .75, 1.3) : this.scale; this.neutral = { x: head.x, z: head.z, y: head.y - th * this.scale }; }
  update(dt, T, mode, cam, on) {
    const sides = ['R', 'L'], pose = T.name, only = mode === 'side' ? (/R$/.test(pose) ? 'R' : /L$/.test(pose) ? 'L' : '') : 'RL', act = on && mode && this.neutral && !/^(sit|stand|mountain|sitPray|standPray|wide.)$/.test(pose); let hit = 0, need = 0;
    this.lights.forEach((l, i) => { const s = sides[i], show = act && only.includes(s) && (this.pos.right || this.pos.left); if (show && T.P['hand' + s]) { const h = T.P['hand' + s], n = this.neutral; l.p.set(n.x + h.x * this.scale, n.y + h.y * this.scale, n.z - h.z * this.scale - .13); const u = this.pos[s === 'R' ? 'right' : 'left'], near = u ? THREE.MathUtils.clamp(1 - (u.distanceTo(l.p) - .10) / .22, 0, 1) : 0; need++; if (near > .55) hit++; l.warm += (near - l.warm) * Math.min(1, dt * 4); }
      l.a += ((show ? 1 : 0) - l.a) * Math.min(1, dt * 1.6); l.s.visible = l.c.visible = l.a > .01; l.s.position.lerp(l.p, Math.min(1, dt * 6)); l.c.position.copy(l.s.position); l.s.lookAt(cam); l.c.lookAt(cam); const f = G.uFade.value; l.s.scale.setScalar(.26 + .24 * l.warm); l.c.scale.setScalar(.085 - .02 * l.warm); l.s.material.opacity = l.a * (.40 + .55 * l.warm) * f; l.c.material.opacity = l.a * (.65 - .35 * l.warm) * f; }); return need > 0 && hit === need;
  }
}
