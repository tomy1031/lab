// js/race/guide.js — Driving line on the road: arrows along the racing line around every corner,
// green = this speed is fine there, yellow = lift, red = brake. One draw call; off on MASTER.
import * as THREE from 'three';

const COUNT = 22;
const GAP = 7.5; // m between arrows; they stay put on the road while you drive over them
const OK = new THREE.Color('#2ff0a0'), LIFT = new THREE.Color('#ffc21a'), BRAKE = new THREE.Color('#ff2618');

export class DrivingLine {
  constructor(scene) {
    const g = new THREE.BufferGeometry(); // chevron 2.2 m wide, stretched along the road: from the seat it is seen very flat
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      -1.1, -2.6, 0, 0, 0.3, 0, 0, 2.6, 0, -1.1, -0.3, 0,
      1.1, -2.6, 0, 1.1, -0.3, 0,
    ], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2]);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    }), COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    for (let i = 0; i < COUNT; i++) this.mesh.setColorAt(i, OK);
    scene.add(this.mesh);

    this._f = null;
    this._m = new THREE.Matrix4();
    this._b = new THREE.Matrix4();
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  update(race, show) {
    const car = race.player, sp = race.spline;
    this.mesh.visible = !!(show && car && sp && race.profile);
    if (!this.mesh.visible) return;
    if (this._sp !== sp) { this._sp = sp; this._d = sp.line.map((p) => p.d); this._f = sp.sampleAt(0); }
    const cruise = car.topSpeed * 0.96;
    const first = Math.ceil((car.s + 6) / GAP);
    for (let i = 0; i < COUNT; i++) {
      const s = (first + i) * GAP, v = sp.lookup(race.profile, s);
      const f = sp.sampleAt(s, this._f);
      const slope = (sp.lookup(this._d, s + 3) - sp.lookup(this._d, s - 3)) / 6;
      this._fwd.copy(f.tangent).addScaledVector(f.right, slope).normalize();
      this._right.crossVectors(this._fwd, f.normal);
      this._p.copy(f.pos).addScaledVector(f.right, sp.lookup(this._d, s)).addScaledVector(f.normal, 0.05);
      // Nothing on the straights; fades in towards the corner and out at the far end
      const k = Math.min(1, Math.max(0, (cruise - v) / 8)) * Math.min(1, (COUNT - i) / 4);
      this._m.copy(this._b.makeBasis(this._right, this._fwd, f.normal)).scale(this._s.setScalar(Math.max(0.0001, k))).setPosition(this._p);
      this.mesh.setMatrixAt(i, this._m);
      const over = car.speed / v;
      this.mesh.setColorAt(i, over > 1.03 ? BRAKE : over > 0.94 ? LIFT : OK);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}
