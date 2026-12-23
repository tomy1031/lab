// js/enemy/rig.js — a figure of 13 parts (head, torso, pelvis, upper/fore arms, hands, thighs, shins), posed each
// frame by two-bone IK (shoulder → hand, hip → foot). The parts are the capsules that can be struck; what you see is
// one mesh of clear glass that follows them. Struck once, it comes apart into those same pieces.
import * as THREE from 'three';
import { glassBody } from '../gfx/materials.js';
import { fuse } from '../gfx/onedraw.js';
import { radialTexture } from '../gfx/textures.js';

export const DIM = {
  pelvisY: 0.95, hipX: 0.1, thigh: 0.45, shin: 0.45,
  chestY: 1.40, shoulderX: 0.2, upper: 0.3, fore: 0.3,
  headY: 1.62, headR: 0.11, handR: 0.05,
  torsoR: 0.15, pelvisR: 0.13, armR: 0.045, legR: 0.06,
};

const V = () => new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
let shadowTex = null;

// elbow/knee from root a, target t, lengths, pole hint: returns [joint, end]
export function ik2(a, t, l1, l2, pole, outJ, outE) {
  const d = new THREE.Vector3().subVectors(t, a);
  let len = d.length();
  const maxL = (l1 + l2) * 0.999;
  if (len > maxL) { d.multiplyScalar(maxL / len); len = maxL; }
  if (len < 1e-4) { d.set(0, -1e-4, 0); len = 1e-4; }
  const dir = d.clone().divideScalar(len);
  const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (p.lengthSq() < 1e-8) p.set(0, 0, 1).addScaledVector(dir, -dir.z);
  p.normalize();
  outJ.copy(a).addScaledVector(dir, x).addScaledVector(p, h);
  outE.copy(a).add(d);
  return [outJ, outE];
}

class Part {
  constructor(name, geo, kind, mat, group, r, len) {
    this.name = name; this.kind = kind; this.r = r; this.len = len;
    this.mesh = new THREE.Mesh(geo, mat);
    group.add(this.mesh);
    this.a = V(); this.b = V();               // local segment ends
    this.wa = V(); this.wb = V();             // world segment ends (updated after posing)
  }
  place(a, b) {
    this.a.copy(a); this.b.copy(b);
    const m = this.mesh;
    m.position.addVectors(a, b).multiplyScalar(0.5);
    const d = V().subVectors(b, a);
    if (d.lengthSq() > 1e-8) m.quaternion.setFromUnitVectors(Y, d.normalize());
  }
}

// a turned (lathe) segment along Y, length L, centred: prof = [[t 0..1 along the length, radius], ...]
function turned(L, prof, segs = 7) {
  const pts = [new THREE.Vector2(0.0005, -L / 2)];
  for (const [t, r] of prof) pts.push(new THREE.Vector2(Math.max(0.0005, r), -L / 2 + t * L));
  pts.push(new THREE.Vector2(0.0005, L / 2));
  const g = new THREE.LatheGeometry(pts, segs);
  g.computeVertexNormals();
  return g;
}
const ellipsoid = (rx, ry, rz) => new THREE.IcosahedronGeometry(1, 1).scale(rx, ry, rz);
const ball = (r) => new THREE.IcosahedronGeometry(r, 0);

export class Vessel {
  constructor(scene, { seed = 0 } = {}) {
    this.mat = glassBody((seed * 13) % 41); this.flash = 0;
    this.group = new THREE.Group();
    this.body = new THREE.Group();     // tilts when thrown
    this.group.add(this.body);
    scene.add(this.group);
    const D = DIM;
    const mk = (name, geo, kind, r, len) => new Part(name, geo, kind, this.mat, this.body, r, len);
    this.parts = {};
    const torsoLen = D.chestY - D.pelvisY - 0.12;
    // an artist's mannequin: tapered segments, ball joints (the hit volumes stay simple capsules)
    this.parts.head = mk('head', ellipsoid(0.088, 0.112, 0.098), 'head', D.headR, 0);
    this.parts.torso = mk('torso', turned(torsoLen * 1.25, [[0.02, 0.07], [0.12, 0.105], [0.3, 0.112], [0.62, 0.148], [0.82, 0.15], [0.93, 0.13], [0.99, 0.07]], 8).scale(1.08, 1, 0.7), 'torso', D.torsoR, torsoLen);
    this.parts.pelvis = mk('pelvis', turned(0.2, [[0.04, 0.08], [0.2, 0.12], [0.5, 0.135], [0.8, 0.125], [0.96, 0.07]], 8).scale(1.05, 1, 0.72), 'torso', D.pelvisR, 0.06);
    for (const s of ['L', 'R']) {
      this.parts['upper' + s] = mk('upper' + s, turned(D.upper * 0.92, [[0.04, 0.034], [0.2, 0.047], [0.45, 0.046], [0.85, 0.036], [0.97, 0.026]]), 'limb', D.armR, D.upper);
      this.parts['fore' + s] = mk('fore' + s, turned(D.fore * 0.92, [[0.04, 0.03], [0.2, 0.041], [0.45, 0.039], [0.88, 0.027], [0.98, 0.02]]), 'limb', D.armR * 0.9, D.fore);
      this.parts['hand' + s] = mk('hand' + s, ellipsoid(0.03, 0.052, 0.019).translate(0, 0.028, 0), 'limb', D.handR, 0);
      this.parts['thigh' + s] = mk('thigh' + s, turned(D.thigh * 0.92, [[0.04, 0.05], [0.18, 0.068], [0.45, 0.064], [0.85, 0.048], [0.97, 0.036]]), 'limb', D.legR, D.thigh);
      this.parts['shin' + s] = mk('shin' + s, turned(D.shin * 0.94, [[0.04, 0.04], [0.25, 0.052], [0.5, 0.046], [0.88, 0.03], [0.98, 0.024]]), 'limb', D.legR * 0.85, D.shin);
    }
    this.partList = Object.values(this.parts);
    // ball joints, the neck and the feet: shown, not struck
    this.extras = [];
    const extra = (geo, part, joint) => { const m = new THREE.Mesh(geo, this.mat); this.body.add(m); this.extras.push({ mesh: m, joint }); return m; };
    for (const s of ['L', 'R']) {
      extra(ball(0.05), 'upper' + s, 'sh' + s);
      extra(ball(0.038), 'fore' + s, 'el' + s);
      extra(ball(0.026), 'hand' + s, 'ha' + s);
      extra(ball(0.062), 'thigh' + s, 'hip' + s);
      extra(ball(0.048), 'shin' + s, 'kn' + s);
      extra(ball(0.032), 'shin' + s, 'ft' + s);
      const foot = extra(ellipsoid(0.045, 0.028, 0.105), 'shin' + s, null);
      foot.userData.foot = s;
    }
    this.neck = extra(turned(0.11, [[0.1, 0.042], [0.5, 0.036], [0.9, 0.04]], 8), 'head', null);
    this.skin = fuse(this.body, 'figure');
    // footing shadow
    shadowTex ||= radialTexture('rgba(70,90,150,0.7)', 'rgba(70,90,150,0)');
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.004;
    this.group.add(this.shadow);
    // pose state (local space: +Z faces the player)
    this.j = {}; for (const k of ['pelvis', 'chest', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'hipL', 'hipR', 'knL', 'knR', 'ftL', 'ftR']) this.j[k] = V();
    this.handTarget = { L: new THREE.Vector3(-0.15, 1.3, 0.3), R: new THREE.Vector3(0.15, 1.3, 0.3) };
    this.foot = { L: new THREE.Vector3(-0.13, 0.06, -0.12), R: new THREE.Vector3(0.13, 0.06, 0.14) };
    this.lean = 0; this.crouch = 0; this.bob = 0; this.sway = 0; this.headLook = new THREE.Vector3(0, 0, 1);
    this.slow = 1;
    this.debris = null;
    this.alive = true;
  }

  // compute the joints from the hand targets and body params (local space), place the parts
  pose(dt) {
    const D = DIM, j = this.j;
    const cr = this.crouch * 0.25;
    j.pelvis.set(0, D.pelvisY - cr + this.bob, -0.02 - this.lean * 0.1);
    j.chest.set(Math.sin(this.sway) * 0.03, D.chestY - cr * 0.95 + this.bob, this.lean * 0.18);
    j.neck.copy(j.chest).add(V().set(0, 0.1, 0.01));
    j.head.set(j.chest.x, D.headY - cr * 0.95 + this.bob, this.lean * 0.22 + 0.02);
    j.shL.set(j.chest.x - D.shoulderX, j.chest.y - 0.02, j.chest.z);
    j.shR.set(j.chest.x + D.shoulderX, j.chest.y - 0.02, j.chest.z);
    j.hipL.set(-D.hipX, j.pelvis.y - 0.04, j.pelvis.z); j.hipR.set(D.hipX, j.pelvis.y - 0.04, j.pelvis.z);
    j.ftL.copy(this.foot.L); j.ftR.copy(this.foot.R);
    const fwd = new THREE.Vector3(0, 0, 1), down = new THREE.Vector3(0, -1, -0.3).normalize();
    ik2(j.hipL, j.ftL, D.thigh, D.shin, fwd, j.knL, V());
    ik2(j.hipR, j.ftR, D.thigh, D.shin, fwd, j.knR, V());
    ik2(j.shL, this.handTarget.L, D.upper, D.fore, V().set(-0.6, 0, 0).add(down), j.elL, j.haL);
    ik2(j.shR, this.handTarget.R, D.upper, D.fore, V().set(0.6, 0, 0).add(down), j.elR, j.haR);
    const P = this.parts;
    const ext = (a, b, r) => { const d = V().subVectors(b, a).normalize().multiplyScalar(r); return [V().copy(a).add(d), V().copy(b).sub(d)]; };
    P.head.place(j.head, V().copy(j.head).add(new THREE.Vector3(0, 0.001, 0)));
    // the head turns toward headLook (local)
    P.head.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V().copy(this.headLook).setY(this.headLook.y * 0.6).normalize());
    P.torso.place(V().copy(j.pelvis).add(new THREE.Vector3(0, 0.1, 0)), j.chest);
    P.pelvis.place(V().copy(j.pelvis).add(new THREE.Vector3(0, -0.03, 0)), V().copy(j.pelvis).add(new THREE.Vector3(0, 0.03, 0)));
    for (const s of ['L', 'R']) {
      P['upper' + s].place(...ext(j['sh' + s], j['el' + s], 0));
      P['fore' + s].place(...ext(j['el' + s], j['ha' + s], 0));
      P['hand' + s].place(j['ha' + s], V().subVectors(j['ha' + s], j['el' + s]).normalize().multiplyScalar(0.001).add(j['ha' + s]));
      P['thigh' + s].place(j['hip' + s], j['kn' + s]);
      P['shin' + s].place(j['kn' + s], j['ft' + s]);
    }
    for (const x of this.extras) {
      if (x.joint) x.mesh.position.copy(j[x.joint]);
      else if (x.mesh.userData.foot) { const f = j['ft' + x.mesh.userData.foot]; x.mesh.position.set(f.x, f.y - 0.03, f.z + 0.05); }
    }
    // the neck: from the chest's top to the base of the head
    const nb = V().copy(j.chest).add(new THREE.Vector3(0, 0.07, 0)), nt = V().copy(j.head).add(new THREE.Vector3(0, -0.08, 0));
    this.neck.position.addVectors(nb, nt).multiplyScalar(0.5);
    this.neck.quaternion.setFromUnitVectors(Y, V().subVectors(nt, nb).normalize());
    this.flash = Math.max(0, this.flash - dt * 5); this.mat.userData.uniforms.uFlash.value = this.flash;
  }

  // world-space capsules for the contact tests (call after group matrices are current)
  updateWorld() {
    this.group.updateMatrixWorld(true);
    const m = this.body.matrixWorld;
    for (const p of this.partList) {
      const half = p.len / 2;
      const c = p.mesh.position, q = p.mesh.quaternion;
      const axis = V().copy(Y).applyQuaternion(q).multiplyScalar(half);
      p.wa.copy(c).sub(axis).applyMatrix4(m);
      p.wb.copy(c).add(axis).applyMatrix4(m);
    }
  }

  toLocal(w, out = V()) { return this.body.worldToLocal(out.copy(w)); }
  toWorld(l, out = V()) { return out.copy(l).applyMatrix4(this.body.matrixWorld); }

  // break into pieces that fly in game time, shrinking to nothing
  // up −1, end: he stood on a ceiling at that height, and that is where he falls
  shatter(dirWorld, up = 1, end = 0) {
    this.up = up; this.end = end;
    this.alive = false;
    this.updateWorld();
    this.debris = this.partList.map((p) => {
      const wp = new THREE.Vector3(); p.mesh.getWorldPosition(wp);
      const wq = new THREE.Quaternion(); p.mesh.getWorldQuaternion(wq);
      this.group.parent.attach(p.mesh);
      const v = new THREE.Vector3((Math.random() - 0.5) * 1.6, (0.6 + Math.random() * 1.6) * up, (Math.random() - 0.5) * 1.6).addScaledVector(dirWorld, 1.2);
      const w = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8);
      return { mesh: p.mesh, v, w, p };
    });
    for (const x of this.extras) {
      this.group.parent.attach(x.mesh);
      this.debris.push({ mesh: x.mesh, v: new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.5 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4).addScaledVector(dirWorld, 1), w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8) });
    }
    this.shadow.visible = false;
    this.shatterT = 0;
  }

  // returns true when the debris is gone
  updateDebris(gdt, sparks) {
    if (!this.debris) return false;
    this.shatterT += gdt;
    const life = this.life || 1.2;
    for (const d of this.debris) {
      d.v.y -= 9.8 * gdt * 0.35 * this.up;
      d.mesh.position.addScaledVector(d.v, gdt);
      if ((d.mesh.position.y - this.end) * this.up < 0.05) { d.mesh.position.y = this.end + 0.05 * this.up; d.v.y *= -0.3; d.v.x *= 0.6; d.v.z *= 0.6; }
      d.mesh.rotation.x += d.w.x * gdt; d.mesh.rotation.y += d.w.y * gdt; d.mesh.rotation.z += d.w.z * gdt;
      const f = Math.max(0, 1 - this.shatterT / life);
      d.mesh.scale.setScalar(0.2 + 0.8 * f);
      if (sparks && Math.random() < gdt * 25) sparks.burst(d.mesh.position, 2, 0.4, undefined, null, 0.9);
    }
    if (this.shatterT < life) return false;
    this.remove(); return true;
  }

  remove() {
    if (this.debris) for (const d of this.debris) d.mesh.parent?.remove(d.mesh);
    this.debris = null; this.group.parent?.remove(this.group); this.skin.skeleton.dispose(); this.mat.dispose();
  }
}
