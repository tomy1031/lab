// js/game/view/weapons.js — what the player holds (browser): the six forged weapon models hung on the hands' grip /
// aim spaces (staff: placed in world space from the kinematics), their motion trails, and the reactions to the
// session's events (flashes, sparks, shield ripples, blaster beams and recoil). See docs/DESIGN.md §5.4.
//
// Draw calls while playing: per one-handed weapon 2 (model + glow; the shield 3 with its energy face), the staff 2,
// one trail per blade / staff end / hammer / fist when it moves, one card mesh for beams / flashes, one point cloud
// for sparks — at most 11 for any loadout.
import * as THREE from 'three';
import { WEAPONS } from '../../core/weapons.js';
import { BUILDERS, shieldFrame } from './weapons-models.js';
import { makeForgeMaterial, makeGlowMaterial, makeFaceMaterial } from './weapons-shaders.js';
import { Trail, FxCards, Sparks } from './weapons-fx.js';
import { hitStrength } from '../feedback.js';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qr = new THREE.Quaternion();
const _Z = new THREE.Vector3(0, 0, 1);
const _Y = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();

const FLASH_S = 0.12, GREY_S = 0.15, KICK_S = 0.06;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The weapon models, trails and effects of both hands. */
export class WeaponViews {
  /**
   * @param {{rig: {hands: Array<{grip: THREE.Object3D, aim: THREE.Object3D}>}, palette: {left:number, right:number, accent:number}, quality?: 'high'|'low'}} opts
   */
  constructor({ rig, palette, quality = 'high' }) {
    this.rig = rig;
    this.quality = quality === 'low' ? 'low' : 'high';
    this.group = new THREE.Group();
    this.group.name = 'weapons';
    this.palette = { ...palette };
    this.loadout = null;
    this._tilt = 0;
    this._time = 0;
    this._geo = {};                         // id → { geo, glow, tris }
    this._models = [{}, {}];                // hand → id → Object3D
    this._held = [null, null];              // hand → { id, obj }
    this._staff = null;
    this._unsub = [];
    const L = palette.left, R = palette.right;
    this._forge = [makeForgeMaterial(L, R), makeForgeMaterial(R, L)];
    this._glow = [makeGlowMaterial(L, R), makeGlowMaterial(R, L)];
    this._face = [makeFaceMaterial(L, WEAPONS.shield.geom.radius - 0.026), makeFaceMaterial(R, WEAPONS.shield.geom.radius - 0.026)];
    this._staffForge = makeForgeMaterial(L, R);
    this._staffGlow = makeGlowMaterial(L, R);
    this._mats = [...this._forge, ...this._glow, ...this._face, this._staffForge, this._staffGlow];
    // hand holders: models are attached to these, so that dispose() can take everything off the rig at once
    this._gripHolder = [];
    this._aimHolder = [];
    for (let h = 0; h < 2; h++) {
      const g = new THREE.Group(); g.name = `weapon-grip-${h}`;
      const a = new THREE.Group(); a.name = `weapon-aim-${h}`;
      rig.hands[h].grip.add(g); rig.hands[h].aim.add(a);
      this._gripHolder.push(g); this._aimHolder.push(a);
    }
    const segs = this.quality === 'low' ? 14 : 28;
    this.trails = [new Trail(segs, L), new Trail(segs, R)];
    for (const t of this.trails) this.group.add(t.mesh);
    this.fx = new FxCards(16, L, R);
    this.group.add(this.fx.mesh);
    this.sparks = new Sparks(this.quality === 'low' ? 24 : 48);
    this.group.add(this.sparks.points);
    /** While true the player's weapons do not answer: the lesson's ghost is playing. */
    this.mute = false;
    this._flash = [0, 0];
    this._grey = [0, 0];
    this._kick = [0, 0];
    this._rip = [0, 0];
    this._colL = new THREE.Color(L);
    this._colR = new THREE.Color(R);
  }

  // ---------------------------------------------------------------------------------------------------------
  /** Geometry of a weapon (built once, shared by both hands). */
  _geom(id) {
    if (!this._geo[id]) this._geo[id] = BUILDERS[id](WEAPONS[id].geom);
    return this._geo[id];
  }

  /** The solid part of a weapon's model (js/game/view/guide.js draws ghosts of it). */
  geometry(id) { return this._geom(id).geo; }

  /** The model of weapon `id` for hand h (built once, cached). */
  _model(h, id) {
    if (this._models[h][id]) return this._models[h][id];
    const g = this._geom(id);
    const root = new THREE.Group();
    root.name = `${id}-${h}`;
    const mesh = new THREE.Mesh(g.geo, this._forge[h]);
    mesh.renderOrder = 30;
    const glow = new THREE.Mesh(g.glow, this._glow[h]);
    glow.renderOrder = 31;
    root.add(mesh, glow);
    if (h === 0) root.scale.x = -1;               // the left hand is the mirror image of the right
    if (id === 'shield') {
      const fr = shieldFrame(WEAPONS.shield.geom);
      const face = new THREE.Mesh(new THREE.CircleGeometry(WEAPONS.shield.geom.radius - 0.026, 48), this._face[h]);
      face.position.fromArray(fr.position);
      face.rotation.x = fr.rotationX;
      face.renderOrder = 32;
      face.name = 'shield-face';
      root.add(face);
      root.userData.face = face;
    }
    if (id === 'blade' || id === 'hammer') root.rotation.x = -this._tilt;
    this._models[h][id] = root;
    return root;
  }

  _staffModel() {
    if (this._staff) return this._staff;
    const g = this._geom('staff');
    const root = new THREE.Group();
    root.name = 'staff';
    const mesh = new THREE.Mesh(g.geo, this._staffForge); mesh.renderOrder = 30;
    const glow = new THREE.Mesh(g.glow, this._staffGlow); glow.renderOrder = 31;
    root.add(mesh, glow);
    root.visible = false;
    this.group.add(root);
    this._staff = root;
    return root;
  }

  /** Put these weapons in the hands at once (null = empty hands). Models are cached: flipping is cheap. */
  setLoadout(loadout) {
    for (let h = 0; h < 2; h++) {
      if (this._held[h]) { this._held[h].obj.parent?.remove(this._held[h].obj); this._held[h] = null; }
      this.trails[h].reset();
      this._flash[h] = this._grey[h] = this._kick[h] = 0;
    }
    if (this._staff) this._staff.visible = false;
    this.loadout = loadout ? { left: loadout.left, right: loadout.right } : null;
    if (!loadout) return;
    const ids = [loadout.left, loadout.right];
    if (ids[0] === 'staff' || ids[1] === 'staff') {
      this._staffModel();
      this._held = [null, null];
      for (let h = 0; h < 2; h++) { this.trails[h].setMode('blade'); }
      return;
    }
    for (let h = 0; h < 2; h++) {
      const id = WEAPONS[ids[h]] ? ids[h] : 'blade';
      const obj = this._model(h, id);
      obj.position.set(0, 0, 0);
      (id === 'blaster' ? this._aimHolder[h] : this._gripHolder[h]).add(obj);
      this._held[h] = { id, obj };
      this.trails[h].setMode(id === 'blade' ? 'blade' : 'streak');
    }
  }

  /** Blade / hammer tilt (degrees) about grip +X; positive tilts the tip towards grip −Y (settings.bladeTiltDeg). */
  setTilt(deg) {
    this._tilt = (Number(deg) || 0) * Math.PI / 180;
    for (let h = 0; h < 2; h++) for (const id of ['blade', 'hammer']) if (this._models[h][id]) this._models[h][id].rotation.x = -this._tilt;
  }

  setPalette(palette) {
    this.palette = { ...palette };
    const L = palette.left, R = palette.right;
    this._colL.set(L); this._colR.set(R);
    const pairs = [[this._forge[0], L, R], [this._forge[1], R, L], [this._glow[0], L, R], [this._glow[1], R, L], [this._staffForge, L, R], [this._staffGlow, L, R], [this.fx.material, L, R]];
    for (const [m, a, b] of pairs) { m.uniforms.uColA.value.set(a); m.uniforms.uColB.value.set(b); }
    this._face[0].uniforms.uCol.value.set(L); this._face[1].uniforms.uCol.value.set(R);
    this.trails[0].material.uniforms.uCol.value.set(L); this.trails[1].material.uniforms.uCol.value.set(R);
  }

  // ---------------------------------------------------------------------------------------------------------
  /** Subscribe to the session's hit / bad / shot / collect events. */
  bind(session) {
    this.unbind();
    const on = (type, fn) => { const off = session.on(type, fn); this._unsub.push(typeof off === 'function' ? off : () => session.off(type, fn)); };
    on('hit', (e) => this._onHit(e));
    on('bad', (e) => this._onBad(e));
    on('shot', (e) => this._onShot(e));
    on('collect', (e) => this._onCollect(e));
  }

  unbind() { for (const off of this._unsub) off(); this._unsub = []; }

  _heldId(h) { return this.loadout ? (h === 0 ? this.loadout.left : this.loadout.right) : null; }
  _color(h) { return h === 0 ? this._colL : this._colR; }

  _onHit(e) {
    if (!e) return;
    const h = e.hand === 0 ? 0 : 1;
    if (!this.mute) this._flash[h] = 1;
    const id = this._heldId(h);
    const p = e.point;
    if (!p) return;
    if (id === 'shield') {
      const held = this._held[h];
      const face = held && held.obj.userData.face;
      if (face) {
        face.updateWorldMatrix(true, false);
        _v1.copy(p); face.worldToLocal(_v1);
        const u = this._face[h].uniforms.uRip.value;
        u.set(_v1.x, _v1.y, 0, 1);
        this._rip[h] = 1;
      }
      this.fx.sprite(p, 0.12, 0.8, h, 0.6, 0.12, 0.2);
      return;
    }
    if (id === 'blaster') return;
    const s = hitStrength(e.entity ? e.entity.kind : 'slash', e.quality, e.power);   // a hard, clean hit throws more, faster sparks
    const n = Math.round((this.quality === 'low' ? 4 : 8) * (0.7 + 0.6 * s));
    const v = e.velocity || _v2.set(0, 0, 0);
    this.sparks.burst(p, v, this._color(h), id === 'hammer' ? n + 2 : n, 0.7 + 0.6 * s);
    this.fx.sprite(p, (id === 'hammer' ? 0.16 : 0.1) * (0.85 + 0.3 * s), 0.7, h, 0.7, 0.1, id === 'hammer' ? 0.26 : 0.16);
  }

  _onBad(e) {
    if (!e) return;
    const h = e.hand === 0 ? 0 : 1;
    this._grey[h] = GREY_S;
  }

  _onShot(e) {
    if (!e || !e.origin || !e.end) return;
    const h = e.hand === 0 ? 0 : 1;
    this._kick[h] = 1;
    this._flash[h] = Math.max(this._flash[h], 0.6);
    this.fx.beam(e.origin, e.end, 0.032, 0.75, h, 0.35, 0.09, 0.012);
    this.fx.beam(e.origin, e.end, 0.009, 1.0, h, 1.0, 0.07, 0.004);
    this.fx.sprite(e.origin, 0.06, 1.0, h, 0.8, 0.07, 0.11);
    if (e.entity) this.fx.sprite(e.end, 0.45, 1.0, h, 0.6, 0.16, 0.8);
  }

  _onCollect(e) {
    if (!e || !e.point) return;
    const h = e.hand === 0 ? 0 : 1;
    this.fx.sprite(e.point, 0.05, 0.8, h, 0.9, 0.12, 0.09);
  }

  // ---------------------------------------------------------------------------------------------------------
  /**
   * Per frame: material clocks and reactions, staff placement, trails.
   * @param {number} dt
   * @param {{hands: Array<object>, staff?: {active: boolean, center: THREE.Vector3, axis: THREE.Vector3}}} [kinematics]
   */
  update(dt, kinematics) {
    this._time += dt;
    const t = this._time;
    for (const m of this._mats) m.uniforms.uTime.value = t;
    const isStaff = !!this.loadout && (this.loadout.left === 'staff' || this.loadout.right === 'staff');
    for (let h = 0; h < 2; h++) {
      this._flash[h] = Math.max(0, this._flash[h] - dt / FLASH_S);
      this._grey[h] = Math.max(0, this._grey[h] - dt);
      this._kick[h] = Math.max(0, this._kick[h] - dt / KICK_S);
      const fl = this._flash[h] * this._flash[h];
      const grey = this._grey[h] > 0 ? (Math.sin(this._grey[h] * 140) > -0.3 ? 1 : 0.45) : 0;
      this._forge[h].uniforms.uFlash.value = fl; this._glow[h].uniforms.uFlash.value = fl; this._face[h].uniforms.uFlash.value = fl;
      this._forge[h].uniforms.uGrey.value = grey; this._glow[h].uniforms.uGrey.value = grey; this._face[h].uniforms.uGrey.value = grey;
      const rip = this._face[h].uniforms.uRip.value;
      rip.z += dt;
      // blaster recoil: back and muzzle up
      const held = this._held[h];
      if (held && held.id === 'blaster') {
        const k = this._kick[h] * this._kick[h];
        held.obj.position.set(0, 0, k * 0.035);
        held.obj.rotation.x = k * 0.22;
      }
      const st = kinematics && kinematics.hands ? kinematics.hands[h] : null;
      if (held) held.obj.visible = !st || st.active !== false;
    }
    if (isStaff) {
      const f = Math.max(this._flash[0], this._flash[1]) ** 2;
      this._staffForge.uniforms.uFlash.value = f; this._staffGlow.uniforms.uFlash.value = f;
      const g = (this._grey[0] > 0 || this._grey[1] > 0) ? 1 : 0;
      this._staffForge.uniforms.uGrey.value = g; this._staffGlow.uniforms.uGrey.value = g;
      this._placeStaff(kinematics);
    }
    this._updateTrails(kinematics);
    this.fx.update(dt, t);
    this.sparks.update(dt);
  }

  _placeStaff(kin) {
    const staff = this._staffModel();
    const s = kin && kin.staff;
    if (!s || !s.active) { staff.visible = false; return; }
    staff.visible = true;
    staff.position.copy(s.center);
    _q.setFromUnitVectors(_Z, s.axis);
    // roll: the blades' edges (local ±Y) follow the right grip's Y axis, so they lead the swing
    const grip = this.rig.hands[1].grip;
    grip.updateWorldMatrix(true, false);
    _v1.setFromMatrixColumn(grip.matrixWorld, 1).normalize();
    _v1.addScaledVector(s.axis, -_v1.dot(s.axis));
    if (_v1.lengthSq() > 1e-6) {
      _v1.normalize();
      _v2.copy(_Y).applyQuaternion(_q);
      _v3.crossVectors(_v2, _v1);
      const ang = Math.atan2(_v3.dot(s.axis), _v2.dot(_v1));
      _qr.setFromAxisAngle(s.axis, ang);
      _q.premultiply(_qr);
    }
    staff.quaternion.copy(_q);
  }

  _updateTrails(kin) {
    for (let h = 0; h < 2; h++) {
      const tr = this.trails[h];
      const id = this._heldId(h);
      const st = kin && kin.hands ? kin.hands[h] : null;
      if (!st || !st.active || !id || id === 'shield' || id === 'blaster' || !st.base || !st.tip) { tr.reset(); continue; }
      const sp = st.speed || 0;
      let inten, life;
      if (id === 'blade' || id === 'staff') {
        inten = smooth(0.5, 5.5, sp);
        life = 0.12 + 0.06 * inten;
        // start the ribbon a little way up the blade: the light lives on the outer part
        _v1.lerpVectors(st.base, st.tip, 0.18);
        tr.push(this._time, _v1, st.tip, inten);
      } else if (id === 'hammer') {
        inten = smooth(1.8, 7, sp);
        life = 0.09 + 0.05 * inten;
        _v3.subVectors(st.tip, st.base).normalize().multiplyScalar(WEAPONS.hammer.geom.headRadius * 0.75);
        _v1.copy(st.tip).sub(_v3); _v2.copy(st.tip).add(_v3);
        tr.push(this._time, _v1, _v2, inten);
      } else {
        inten = smooth(1.4, 4.5, sp);
        life = 0.07 + 0.05 * inten;
        const grip = this.rig.hands[h].grip;
        grip.updateWorldMatrix(true, false);
        _v4.setFromMatrixColumn(grip.matrixWorld, 2).normalize().multiplyScalar(0.075);
        _v1.copy(st.tip).sub(_v4); _v2.copy(st.tip).add(_v4);
        tr.push(this._time, _v1, _v2, inten);
      }
      tr.build(this._time, life);
    }
  }

  /** Numbers for the dev page / tests: triangles of the held models. */
  stats() {
    let tris = 0;
    if (this.loadout) {
      const ids = this.loadout.left === 'staff' ? ['staff'] : [this.loadout.left, this.loadout.right];
      for (const id of ids) tris += this._geom(id).tris + (id === 'shield' ? 48 : 0);
    }
    return { tris: tris + this.trails[0].N * 4 + 16 * 6 };
  }

  /** Take everything off the rig and free it. */
  dispose() {
    this.unbind();
    for (let h = 0; h < 2; h++) {
      this._gripHolder[h].parent?.remove(this._gripHolder[h]);
      this._aimHolder[h].parent?.remove(this._aimHolder[h]);
      for (const obj of Object.values(this._models[h])) { const f = obj.userData.face; if (f) f.geometry.dispose(); }
    }
    for (const g of Object.values(this._geo)) { g.geo.dispose(); g.glow.dispose(); }
    for (const m of this._mats) m.dispose();
    for (const t of this.trails) t.dispose();
    this.fx.dispose();
    this.sparks.dispose();
    this.group.removeFromParent();
    this._geo = {}; this._models = [{}, {}]; this._held = [null, null]; this._staff = null;
  }
}
