// js/enemy/rig.js — 器 (utsuwa): a black-clay training figure of 13 parts (head, torso, pelvis, upper/fore arms,
// hands, thighs, shins), posed each frame by two-bone IK (shoulder → hand, hip → foot), with a gold line across
// the face to show where it looks, kintsugi cracks per part, springy dents where it is struck, and a shatter.
import * as THREE from 'three';
import { COLORS } from '../config.js';
import { kintsugiMaterial, outlineMaterial, toon, basic } from '../gfx/materials.js';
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
    this.outline = new THREE.Mesh(geo, outlineMaterial(COLORS.washi, 0.006));
    this.mesh.add(this.outline);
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

export class Vessel {
  constructor(scene, { seed = 0, armed = false, kind = 'montei' } = {}) {
    this.group = new THREE.Group();
    this.body = new THREE.Group();     // tilts when thrown
    this.group.add(this.body);
    scene.add(this.group);
    const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
    const D = DIM;
    const mk = (name, geo, kind, r, len) => new Part(name, geo, kind, seed * 13 + Object.keys(this.parts).length * 3.7, this.body, r, len);
    this.parts = {};
    const torsoLen = D.chestY - D.pelvisY - 0.12;
    this.parts.head = mk('head', new THREE.SphereGeometry(D.headR, 18, 14), 'head', D.headR, 0);
    this.parts.torso = mk('torso', cap(D.torsoR, torsoLen), 'torso', D.torsoR, torsoLen);
    this.parts.pelvis = mk('pelvis', cap(D.pelvisR, 0.06), 'torso', D.pelvisR, 0.06);
    for (const s of ['L', 'R']) {
      this.parts['upper' + s] = mk('upper' + s, cap(D.armR, D.upper - D.armR * 2), 'limb', D.armR, D.upper);
      this.parts['fore' + s] = mk('fore' + s, cap(D.armR * 0.9, D.fore - D.armR * 2), 'limb', D.armR * 0.9, D.fore);
      this.parts['hand' + s] = mk('hand' + s, new THREE.SphereGeometry(D.handR, 12, 10), 'limb', D.handR, 0);
      this.parts['thigh' + s] = mk('thigh' + s, cap(D.legR, D.thigh - D.legR * 2), 'limb', D.legR, D.thigh);
      this.parts['shin' + s] = mk('shin' + s, cap(D.legR * 0.85, D.shin - D.legR * 2), 'limb', D.legR * 0.85, D.shin);
    }
    this.partList = Object.values(this.parts);
    // the gold line across the face: where it looks
    this.eye = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.009, 0.012), new THREE.MeshBasicMaterial({ color: COLORS.gold }));
    this.eye.position.set(0, 0.015, D.headR * 0.93);
    this.parts.head.mesh.add(this.eye);
    // a bokken in the right hand
    this.armed = armed;
    this.sword = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.8, 8), toon(0x6b4a2e));
    blade.position.y = 0.4; this.sword.add(blade);
    const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), toon(0x2a1c12)); tsuka.position.y = -0.08; this.sword.add(tsuka);
    blade.add(new THREE.Mesh(blade.geometry, outlineMaterial(COLORS.washi, 0.004)));
    this.sword.visible = armed;
    this.body.add(this.sword);
    // footing shadow and the 円相 (posture ring)
    shadowTex ||= radialTexture('rgba(0,0,0,0.85)', 'rgba(0,0,0,0)');
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.004;
    this.group.add(this.shadow);
    this.enso = makeEnso();
    this.group.add(this.enso);
    // pose state (local space: +Z faces the player)
    this.j = {}; for (const k of ['pelvis', 'chest', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'hipL', 'hipR', 'knL', 'knR', 'ftL', 'ftR']) this.j[k] = V();
    this.handTarget = { L: new THREE.Vector3(-0.15, 1.3, 0.3), R: new THREE.Vector3(0.15, 1.3, 0.3) };
    this.swordDir = new THREE.Vector3(0, 0.5, 1).normalize();
    this.lean = 0; this.crouch = 0; this.sway = 0; this.headLook = new THREE.Vector3(0, 0, 1);
    this.slow = 1;
    this.debris = null;
    this.alive = true;
  }

  setCrack(name, c) { const p = this.parts[name]; p.crack = c; p.mat.userData.uniforms.uCrack.value = c; }
  crackAll(c) { for (const p of this.partList) this.setCrack(p.name, Math.max(p.crack, c)); }
  flash(v = 1) { for (const p of this.partList) p.flash = Math.max(p.flash, v); }
  dentPart(name, dirLocal) { const p = this.parts[name]; if (p) p.dentV.addScaledVector(dirLocal, 0.8); }
  setDim(d) { for (const p of this.partList) p.mat.userData.uniforms.uDim.value = d; this.eye.material.color.setHex(d > 0.5 ? 0x5a4520 : COLORS.gold); }

  // compute the joints from the hand targets and body params (local space), place the parts
  pose(dt) {
    const D = DIM, j = this.j;
    const cr = this.crouch * 0.25;
    j.pelvis.set(0, D.pelvisY - cr, -0.02 - this.lean * 0.1);
    j.chest.set(Math.sin(this.sway) * 0.03, D.chestY - cr * 0.95, this.lean * 0.18);
    j.neck.copy(j.chest).add(V().set(0, 0.1, 0.01));
    j.head.set(j.chest.x, D.headY - cr * 0.95, this.lean * 0.22 + 0.02);
    j.shL.set(j.chest.x - D.shoulderX, j.chest.y - 0.02, j.chest.z);
    j.shR.set(j.chest.x + D.shoulderX, j.chest.y - 0.02, j.chest.z);
    j.hipL.set(-D.hipX, j.pelvis.y - 0.04, j.pelvis.z); j.hipR.set(D.hipX, j.pelvis.y - 0.04, j.pelvis.z);
    j.ftL.set(-0.17, 0.06, -0.12); j.ftR.set(0.17, 0.06, 0.14);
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
    P.pelvis.place(V().copy(j.pelvis).add(new THREE.Vector3(-0.03, 0, 0)), V().copy(j.pelvis).add(new THREE.Vector3(0.03, 0, 0)));
    for (const s of ['L', 'R']) {
      P['upper' + s].place(...ext(j['sh' + s], j['el' + s], 0));
      P['fore' + s].place(...ext(j['el' + s], j['ha' + s], 0));
      P['hand' + s].place(j['ha' + s], V().copy(j['ha' + s]).add(new THREE.Vector3(0, 0.001, 0)));
      P['thigh' + s].place(j['hip' + s], j['kn' + s]);
      P['shin' + s].place(j['kn' + s], j['ft' + s]);
    }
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
