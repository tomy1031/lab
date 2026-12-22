// js/enemy/rig.js — 器 (utsuwa): a black-clay training figure of 13 parts (head, torso, pelvis, upper/fore arms,
// hands, thighs, shins), posed each frame by two-bone IK (shoulder → hand, hip → foot), with a gold line across
// the face to show where it looks, kintsugi cracks per part, springy dents where it is struck, and a shatter.
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { kintsugiMaterial, lit, basic, glow, hdr } from '../gfx/materials.js';
import { radialTexture } from '../gfx/textures.js';
import { makeEnso } from '../gfx/fx.js';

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
  constructor(name, geo, kind, seed, group, r, len) {
    this.name = name; this.kind = kind; this.r = r; this.len = len;
    this.mat = kintsugiMaterial(seed);
    this.mesh = new THREE.Mesh(geo, this.mat);
    group.add(this.mesh);
    this.a = V(); this.b = V();               // local segment ends
    this.wa = V(); this.wb = V();             // world segment ends (updated after posing)
    this.dent = V(); this.dentV = V();
    this.crack = 0; this.flash = 0;
  }
  place(a, b) {
    this.a.copy(a); this.b.copy(b);
    const m = this.mesh;
    m.position.addVectors(a, b).multiplyScalar(0.5).add(this.dent);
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
  constructor(scene, { seed = 0, armed = false, kind = 'montei' } = {}) {
    this.group = new THREE.Group();
    this.body = new THREE.Group();     // tilts when thrown
    this.group.add(this.body);
    scene.add(this.group);
    const D = DIM;
    const mk = (name, geo, kind, r, len) => new Part(name, geo, kind, ((seed * 13 + Object.keys(this.parts).length * 3.7) % 41), this.body, r, len);
    this.parts = {};
    const torsoLen = D.chestY - D.pelvisY - 0.12;
    // an artist's mannequin turned in black clay: tapered segments, ball joints (the hit volumes stay simple capsules)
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
    // ball joints, the neck and the feet: shown, not struck (they share the neighbouring part's material)
    this.extras = [];
    const extra = (geo, part, joint) => { const m = new THREE.Mesh(geo, this.parts[part].mat); this.body.add(m); this.extras.push({ mesh: m, joint, part }); return m; };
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
    // the gold line across the face: where it looks
    this.eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.006, 0.012), glow(0xffffff));
    this.eye.position.set(0, 0.012, 0.094);
    this.parts.head.mesh.add(this.eye);
    this.eye.visible = false;   // no line across the face: the head's turn alone shows where it looks
    // a bokken in the right hand
    this.armed = armed;
    this.sword = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.8, 5), lit(0xa07b52, { roughness: 0.5, facet: true }));
    blade.position.y = 0.4; this.sword.add(blade);
    const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), lit(0x2a3042, { roughness: 0.9, facet: true })); tsuka.position.y = -0.08; this.sword.add(tsuka);
    this.sword.visible = armed;
    this.body.add(this.sword);
    // footing shadow and the 円相 (posture ring)
    shadowTex ||= radialTexture('rgba(70,90,150,0.7)', 'rgba(70,90,150,0)');
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.004;
    this.group.add(this.shadow);
    this.enso = makeEnso();
    this.enso.visible = false; this.group.add(this.enso);
    // pose state (local space: +Z faces the player)
    this.j = {}; for (const k of ['pelvis', 'chest', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'hipL', 'hipR', 'knL', 'knR', 'ftL', 'ftR']) this.j[k] = V();
    this.handTarget = { L: new THREE.Vector3(-0.15, 1.3, 0.3), R: new THREE.Vector3(0.15, 1.3, 0.3) };
    this.swordDir = new THREE.Vector3(0, 0.5, 1).normalize();
    this.foot = { L: new THREE.Vector3(-0.13, 0.06, -0.12), R: new THREE.Vector3(0.13, 0.06, 0.14) };
    this.lean = 0; this.crouch = 0; this.bob = 0; this.sway = 0; this.headLook = new THREE.Vector3(0, 0, 1);
    this.slow = 1;
    this.debris = null;
    this.alive = true;
  }

  setCrack(name, c) { const p = this.parts[name]; p.crack = c; p.mat.userData.uniforms.uCrack.value = c; }
  crackAll(c) { for (const p of this.partList) this.setCrack(p.name, Math.max(p.crack, c)); }
  flash(v = 1) { for (const p of this.partList) p.flash = Math.max(p.flash, v); }
  dentPart(name, dirLocal) { const p = this.parts[name]; if (p) p.dentV.addScaledVector(dirLocal, 0.8); }
  setDim(d) { for (const p of this.partList) p.mat.userData.uniforms.uDim.value = d; this.eye.material.color.copy(hdr(0xffffff, d > 0.5 ? 0.55 : 1)); }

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
      if (x.joint) x.mesh.position.copy(j[x.joint]).add(P[x.part].dent);
      else if (x.mesh.userData.foot) { const f = j['ft' + x.mesh.userData.foot]; x.mesh.position.set(f.x, f.y - 0.03, f.z + 0.05); }
    }
    // the neck: from the chest's top to the base of the head
    const nb = V().copy(j.chest).add(new THREE.Vector3(0, 0.07, 0)), nt = V().copy(j.head).add(new THREE.Vector3(0, -0.08, 0));
    this.neck.position.addVectors(nb, nt).multiplyScalar(0.5);
    this.neck.quaternion.setFromUnitVectors(Y, V().subVectors(nt, nb).normalize());
    // sword along swordDir from the right hand
    if (this.sword.visible) {
      this.sword.position.copy(j.haR);
      this.sword.quaternion.setFromUnitVectors(Y, this.swordDir);
    }
    // dents spring back (0.15 s), flashes fade
    for (const p of this.partList) {
      p.dent.addScaledVector(p.dentV, dt);
      p.dentV.multiplyScalar(Math.exp(-14 * dt)).addScaledVector(p.dent, -400 * dt);
      if (p.dent.lengthSq() < 1e-8 && p.dentV.lengthSq() < 1e-6) { p.dent.set(0, 0, 0); p.dentV.set(0, 0, 0); }
      p.flash = Math.max(0, p.flash - dt * 8);
      p.mat.userData.uniforms.uFlash.value = p.flash;
    }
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
    this.swordWorld = null;
    if (this.sword.visible) {
      const a = this.j.haR.clone().applyMatrix4(m);
      const b = this.j.haR.clone().addScaledVector(this.swordDir, 0.8).applyMatrix4(m);
      this.swordWorld = [a, b];
    }
  }

  toLocal(w, out = V()) { return this.body.worldToLocal(out.copy(w)); }
  toWorld(l, out = V()) { return out.copy(l).applyMatrix4(this.body.matrixWorld); }

  // break into pieces that fly in game time, then crumble into gold dust
  shatter(dirWorld) {
    this.alive = false;
    this.updateWorld();
    this.debris = this.partList.map((p) => {
      const wp = new THREE.Vector3(); p.mesh.getWorldPosition(wp);
      const wq = new THREE.Quaternion(); p.mesh.getWorldQuaternion(wq);
      this.group.parent.attach(p.mesh);
      const v = new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6).addScaledVector(dirWorld, 1.2);
      const w = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8);
      this.setCrack(p.name, 1);
      return { mesh: p.mesh, v, w, p };
    });
    for (const x of this.extras) {
      this.group.parent.attach(x.mesh);
      this.debris.push({ mesh: x.mesh, v: new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.5 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4).addScaledVector(dirWorld, 1), w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8) });
    }
    this.sword.visible = false;
    this.enso.visible = false; this.shadow.visible = false;
    this.shatterT = 0;
  }

  // returns true when the debris is gone
  updateDebris(gdt, sparks) {
    if (!this.debris) return false;
    this.shatterT += gdt;
    const life = 1.2;
    for (const d of this.debris) {
      d.v.y -= 9.8 * gdt * 0.35;
      d.mesh.position.addScaledVector(d.v, gdt);
      if (d.mesh.position.y < 0.05) { d.mesh.position.y = 0.05; d.v.y *= -0.3; d.v.x *= 0.6; d.v.z *= 0.6; }
      d.mesh.rotation.x += d.w.x * gdt; d.mesh.rotation.y += d.w.y * gdt; d.mesh.rotation.z += d.w.z * gdt;
      const f = Math.max(0, 1 - this.shatterT / life);
      d.mesh.scale.setScalar(0.2 + 0.8 * f);
      if (sparks && Math.random() < gdt * 25) sparks.burst(d.mesh.position, 2, 0.4, undefined, null, 0.9);
    }
    if (this.shatterT >= life) {
      for (const d of this.debris) { d.mesh.parent?.remove(d.mesh); }
      this.group.parent?.remove(this.group);
      this.debris = null;
      return true;
    }
    return false;
  }

  remove() {
    if (this.debris) for (const d of this.debris) d.mesh.parent?.remove(d.mesh);
    this.group.parent?.remove(this.group);
  }
}

export { basic };
