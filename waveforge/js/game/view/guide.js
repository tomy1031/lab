// js/game/view/guide.js — help that is drawn into the world (browser): the ghost weapons and the coach's card of the
// first lesson (js/game/lesson.js), and for a flat screen the frames that close on each note as it arrives.
// Draw calls: a ghost 1 + its streak 1 per hand (the staff 1 + 2), the card 1, the frames 2 — all only while in use.
import * as THREE from 'three';
import { CUBE, HIT_Z, RADIUS, cubeAngle } from '../../core/constants.js';
import { OUTPUT_GLSL, disposeObject } from '../../gfx/common.js';
import { CanvasPanel, font, hex } from './hud.js';
import { Trail } from './weapons-fx.js';

const MAX_FRAMES = 12;
const FRAME_LEAD = 0.75;        // s before its time a note gets its frame
const STREAK = 0.34;            // s of movement the ghost leaves in the air

const GHOST_VS = /* glsl */ `
attribute vec4 aN;
varying vec3 vN; varying vec3 vV; varying float vZ;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalMatrix * aN.xyz; vV = -mv.xyz; vZ = position.z;
  gl_Position = projectionMatrix * mv;
}`;
const GHOST_FS = /* glsl */ `
uniform vec3 uCol; uniform float uA; uniform float uTime;
varying vec3 vN; varying vec3 vV; varying float vZ;
void main() {
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
  float run = 0.75 + 0.25 * sin(vZ * 22.0 + uTime * 9.0);
  gl_FragColor = vec4(mix(uCol, vec3(1.0), 0.35 * rim) * (0.35 + 1.1 * rim) * run, uA * (0.3 + 0.7 * rim));
  ${OUTPUT_GLSL}
}`;

const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _Z = new THREE.Vector3(0, 0, 1);
const _c = new THREE.Color();
const WHITE = new THREE.Color(1, 1, 1);
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export class Guide {
  /** @param {{weapons: import('./weapons.js').WeaponViews, palette: object}} opts weapons: shares its model geometry */
  constructor({ weapons, palette }) {
    this.group = new THREE.Group();
    this.group.name = 'guide';
    this.weapons = weapons;
    this._time = 0;
    this._cols = [new THREE.Color(palette.left), new THREE.Color(palette.right)];
    this._mats = [0, 1].map((h) => new THREE.ShaderMaterial({
      uniforms: { uCol: { value: this._cols[h] }, uA: { value: 0 }, uTime: { value: 0 } },
      vertexShader: GHOST_VS, fragmentShader: GHOST_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this._ghosts = [null, null];
    this._trails = [new Trail(24, palette.left), new Trail(24, palette.right)];
    for (const t of this._trails) this.group.add(t.mesh);
    this._tilt = 0;
    this.loadout = null;
    this._card = null;
    this._cardA = 0; this._cardOn = false;
    this._text = { text: '', tone: 'say', who: '', done: 0, total: 0, hint: '' };
    this._accent = palette.accent;
    // the closing frames: squares for the cubes, rings for everything round
    const mat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const ring = (seg, r) => new THREE.RingGeometry(r * 0.95, r * 1.03, seg, 1, seg === 4 ? Math.PI / 4 : 0);
    this._frames = [new THREE.InstancedMesh(ring(4, Math.SQRT2), mat(), MAX_FRAMES), new THREE.InstancedMesh(ring(48, 1), mat(), MAX_FRAMES)];
    for (const f of this._frames) {
      f.renderOrder = 9; f.frustumCulled = false; f.visible = false; f.count = 0;
      f.setColorAt(0, _c.set(0));                                   // makes instanceColor
      f.instanceMatrix.setUsage(THREE.DynamicDrawUsage); f.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.group.add(f);
    }
  }

  setPalette(p) {
    this._cols[0].set(p.left); this._cols[1].set(p.right);
    this._trails[0].material.uniforms.uCol.value.set(p.left); this._trails[1].material.uniforms.uCol.value.set(p.right);
    this._accent = p.accent;
    this._dirty = true;
  }

  /** Ghosts of these weapons (null: none). */
  setLoadout(loadout, tiltDeg = 0) {
    for (const g of this._ghosts) if (g) this.group.remove(g);
    this._ghosts = [null, null];
    for (const t of this._trails) t.reset();
    this.loadout = loadout;
    this._tilt = tiltDeg * Math.PI / 180;
    if (!loadout) return;
    const ids = loadout.left === 'staff' ? [null, 'staff'] : [loadout.left, loadout.right];
    ids.forEach((id, h) => {
      if (!id) return;
      const m = new THREE.Mesh(this.weapons.geometry(id), this._mats[h]);
      m.renderOrder = 33; m.frustumCulled = false; m.visible = false;
      this._ghosts[h] = m;
      this.group.add(m);
      this._trails[h].setMode(id === 'blade' || id === 'staff' ? 'blade' : 'streak');
    });
    if (loadout.left === 'staff') this._trails[0].setMode('blade');
  }

  /**
   * The ghosts at the poses of `bot`, as clear as `alpha(hand)` says.
   * @param {object} bot js/game/bot.js @param {object} kin its WeaponKinematics
   */
  updateGhosts(dt, bot, kin, alpha) {
    this._time += dt;
    const staff = this.loadout && this.loadout.left === 'staff';
    for (let h = 0; h < 2; h++) {
      const g = this._ghosts[h], a = bot ? alpha(h) : 0, id = staff ? 'staff' : this.loadout && (h ? this.loadout.right : this.loadout.left);
      if (g) {
        g.visible = a > 0.01;
        this._mats[h].uniforms.uA.value = a; this._mats[h].uniforms.uTime.value = this._time;
        if (g.visible) this._place(g, h, id, bot, kin);
      }
      const t = this._trails[h], w = kin && kin.hands[h];
      if (!(a > 0.01) || !w || id === 'shield' || id === 'blaster') { t.reset(); continue; }
      const k = smooth((w.speed - 0.7) / 3) * a;
      if (id === 'blade' || id === 'staff') _v.lerpVectors(w.base, w.tip, 0.3);
      else _v.copy(w.tip).add(_s.set(0, 0, 0.09));
      t.push(this._time, _v, w.tip, k);
      t.build(this._time, STREAK);
    }
  }

  _place(g, h, id, bot, kin) {
    const p = bot.hands[h];
    if (id === 'staff') { g.position.copy(kin.staff.center); g.quaternion.setFromUnitVectors(_Z, kin.staff.axis); return; }
    const aim = id === 'blaster';
    g.position.copy(aim ? p.aimPosition : p.position);
    g.quaternion.copy(aim ? p.aimQuaternion : p.quaternion);
    if (id === 'blade' || id === 'hammer') g.quaternion.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), -this._tilt));
    g.scale.x = h === 0 ? -1 : 1;
  }

  // ---------------------------------------------------------------------------------------------------------
  // the coach's card
  // ---------------------------------------------------------------------------------------------------------

  /** Change what the card says: any of { text, tone, who, done, total, hint }; null puts it away. `high`: further up. */
  say(part, eyeHeight = 1.6, high = false) {
    if (!part) { this._cardOn = false; return; }
    if (!this._card) {
      this._card = new CanvasPanel(1500, 350, 3.5, 41);
      this._card.mat.depthTest = false;
      this.group.add(this._card.mesh);
    }
    if (!this._cardOn) this._card.place(0, eyeHeight + (high ? 1.55 : 0.78), -4.7, eyeHeight);   // high: clear of the blaster's targets
    this._cardOn = true;
    Object.assign(this._text, part);
    this._dirty = true;
  }

  _drawCard() {
    const t = this._text, acc = t.tone === 'fix' ? 0xffb347 : t.tone === 'good' ? 0x9dffd8 : this._accent;
    this._card.draw((g, w, h) => {
      const band = g.createLinearGradient(0, 0, w, 0);
      band.addColorStop(0, 'rgba(5,7,12,0)'); band.addColorStop(0.12, 'rgba(5,7,12,0.74)');
      band.addColorStop(0.88, 'rgba(5,7,12,0.74)'); band.addColorStop(1, 'rgba(5,7,12,0)');
      g.fillStyle = band; g.fillRect(0, 20, w, h - 40);
      const lg = g.createLinearGradient(0, 0, w, 0);
      lg.addColorStop(0, hex(acc, 0)); lg.addColorStop(0.5, hex(acc, 0.9)); lg.addColorStop(1, hex(acc, 0));
      g.fillStyle = lg; g.fillRect(0, 20, w, 3); g.fillRect(0, h - 23, w, 3);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      let px = 88;
      do { g.font = font(px, 800); px -= 4; } while (g.measureText(t.text).width > w * 0.8 && px > 40);
      g.shadowColor = hex(acc, 0.5); g.shadowBlur = 22;
      g.fillStyle = t.tone === 'say' ? '#f8f9fd' : hex(acc);
      g.fillText(t.text, w / 2, 128);
      g.shadowBlur = 0;
      const y = 250;
      if (t.who) {                                                   // whose turn it is
        const mine = t.who === 'you';
        g.font = font(54, 700);
        g.fillStyle = mine ? hex(this._accent) : 'rgba(225,232,245,0.75)';
        g.textAlign = 'left';
        g.fillText(mine ? '▶ どうぞ' : '見ててね', w * 0.15, y);
      }
      for (let i = 0; i < t.total; i++) {
        g.beginPath(); g.arc(w / 2 + (i - (t.total - 1) / 2) * 50, y, 14, 0, Math.PI * 2);
        g.fillStyle = i < t.done ? hex(this._accent, 0.95) : i === t.done ? hex(this._accent, 0.45) : 'rgba(255,255,255,0.16)'; g.fill();
      }
      if (t.hint) {
        g.font = font(42, 500); g.textAlign = 'right';
        g.fillStyle = 'rgba(225,232,245,0.6)';
        g.fillText(t.hint, w * 0.85, y);
      }
    });
  }

  // ---------------------------------------------------------------------------------------------------------
  // the closing frames
  // ---------------------------------------------------------------------------------------------------------

  /** Frames for the notes that arrive soon; null hides them. */
  updateFrames(session) {
    const n = [0, 0];
    if (session) {
      for (const e of session.entities) {
        if (e.type !== 'note' || e.state !== 'active' || e.kind === 'shot' || e.timeToHit > FRAME_LEAD || e.timeToHit < -0.05) continue;
        const cube = e.kind === 'slash', i = cube ? 0 : 1, f = this._frames[i];
        if (n[i] >= MAX_FRAMES) continue;
        const u = Math.max(0, e.timeToHit) / FRAME_LEAD, r = (cube ? CUBE.half : RADIUS[e.kind]) * (1.04 + 1.5 * u);
        _v.set(e.pos.x, e.pos.y, HIT_Z[e.kind] + 0.02);
        _m.compose(_v, _q.setFromAxisAngle(_Z, cube ? cubeAngle(e.dir) : 0), _s.set(r, r, 1));
        f.setMatrixAt(n[i], _m);
        f.setColorAt(n[i], _c.copy(this._cols[e.hand]).lerp(WHITE, 0.35 * (1 - u)).multiplyScalar(Math.pow(1 - u, 1.4) * 0.95));
        n[i]++;
      }
    }
    for (let i = 0; i < 2; i++) {
      const f = this._frames[i];
      f.count = n[i]; f.visible = n[i] > 0;
      if (n[i]) { f.instanceMatrix.needsUpdate = true; f.instanceColor.needsUpdate = true; }
    }
  }

  /** Per frame: the card fades. */
  update(dt) {
    if (!this._card) return;
    if (this._dirty && this._cardOn) { this._drawCard(); this._dirty = false; }
    this._cardA = Math.min(1, Math.max(0, this._cardA + (this._cardOn ? dt : -dt) / 0.3));
    this._card.mesh.visible = this._cardA > 0.01;
    this._card.mat.opacity = smooth(this._cardA);
  }

  dispose() { disposeObject(this.group); this.group.removeFromParent(); }
}
