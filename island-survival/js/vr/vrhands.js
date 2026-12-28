// vr/vrhands.js — your two hands in the headset, and the tool really in one of them. The hand follows the controller;
// the tool has some life of its own: when the edge goes into a trunk it stays stuck there for a moment while your hand
// moves on, and it has to be pulled out again. This is also where a swing becomes a hit: the edge is followed from frame
// to frame, and only an edge that meets the wood fast enough counts (player/chop.js does the rest).
import * as THREE from 'three';
import { HAND_MAT, TOOL_MAT, UP_TO_GRIP, handGeometry } from '../player/handmodels.js';
import { buildTool, GRIP } from '../player/viewmodel.js';
import { packGeometry } from '../world/pack.js';

const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const SOLID = new Set(['bow', 'net', 'rifle', 'pistol', 'rod', 'pot', 'torch', 'bottle']); // built from parts that move or shine: not packed
// where the working part of a tool is, in the grip frame (−z = towards the thumb)
const EDGE = { axe: [0, -0.1, -0.29], stone_axe: [0, -0.095, -0.285], machete: [0, -0.015, -0.3], knife: [0, -0.012, -0.15], club: [0, 0, -0.42], hammer: [0, 0, -0.2], stick: [0, 0, -0.42], shovel: [0, 0, -0.4] };

export class VRHands {
  constructor(xr) {
    this.xr = xr; this.game = xr.game;
    this.group = new THREE.Group(); this.group.name = 'vrhands';
    const mk = (side) => { const g = new THREE.Group(), m = new THREE.Mesh(handGeometry(side, 'rest', true), HAND_MAT); m.frustumCulled = false; g.add(m); g.visible = false; this.group.add(g); return { g, hand: m, side, pose: 'rest', p: new THREE.Vector3(), q: new THREE.Quaternion() }; };
    this.right = mk(1); this.left = mk(-1);
    this.tool = null; this.name = null; this.cache = new Map();
    this.edge = new THREE.Vector3(); this.edgeWas = null; this.vel = new THREE.Vector3(); this.speed = 0; this.peak = 0;
    this.stick = null; this.free = 0; this.anim = null; this.told = 0;
    this.show = true;
  }

  setPose(h, pose) { if (h.pose === pose) return; h.pose = pose; h.hand.geometry = handGeometry(h.side, pose, true); }

  setTool(name) {
    if (name === this.name) return;
    this.name = name;
    if (this.tool) this.tool.parent?.remove(this.tool);
    this.tool = null;
    this.setPose(this.right, 'rest'); this.setPose(this.left, 'rest');
    if (!name || name === 'none') return;
    if (!this.cache.has(name)) {
      let t = buildTool(name);
      if (!SOLID.has(name)) t = new THREE.Mesh(packGeometry(t), TOOL_MAT);
      this.cache.set(name, t);
    }
    const t = this.tool = this.cache.get(name), grip = GRIP[name];
    t.position.set(0, 0, 0); t.quaternion.identity(); t.scale.setScalar(name === 'axe' || name === 'stone_axe' || grip !== 'up' ? 1 : 0.85);
    if (grip === 'up' || grip === 'left') t.quaternion.copy(UP_TO_GRIP);
    if (!grip) t.position.set(-0.035, 0, -0.02); // in the palm
    const h = grip === 'left' ? this.left : this.right;
    h.g.add(t);
    this.setPose(h, grip === 'fwd' ? 'fwd' : grip ? 'fist' : 'rest');
    this.edgeWas = null; this.stick = null;
  }

  /** which hands are in the middle of something: their guide cards would only be in the way */
  busy(dt) {
    const w = this.awayT ||= { left: 0, right: 0 }, act = this.game.sys.interact?.activity;
    if (this.speed > 1.2 || act?.spec?.cuts || this.stick) w.right = 1; else w.right -= dt;
    if (this.game.fireplay?.active) w.left = w.right = 0.4; else w.left -= dt;
    return { left: w.left > 0, right: w.right > 0 };
  }

  /** a swing the player only asked for (trigger held): the tool does it by itself */
  play(kind) { if (kind === 'chop') this.anim = { t: 0, dur: 0.56 }; }

  update(dt) {
    const xr = this.xr, g = this.game, P = g.sys.player, busy = xr.menuOpen || !!g.handwork?.active;
    this.group.visible = this.show && !P?.sleeping;
    if (g.fireplay?.active) this.setTool('none'); else this.setTool(P?.held ? P.viewName() : 'none');
    for (const [h, side] of [[this.right, 'right'], [this.left, 'left']]) {
      const c = xr.hand(side), on = !!c?.source && c.grip.visible;
      h.on = on; h.g.visible = on && !h.away;
      if (!on) continue;
      c.grip.updateMatrixWorld(true);
      c.grip.getWorldPosition(h.p); c.grip.getWorldQuaternion(h.q);
      if (h.pose === 'fwd') c.ray.getWorldQuaternion(h.q); // what points forward points where the laser points
      h.g.position.copy(h.p); h.g.quaternion.copy(h.q);
    }
    if (!this.right.g.visible) { this.edgeWas = null; return; }
    if (this.anim) this.swingAlone(dt);
    this.stuck(dt);
    if (busy || g.paused || !EDGE[this.name]) { this.edgeWas = null; return; }
    this.follow(dt);
  }

  swingAlone(dt) {
    const a = this.anim, u = (a.t += dt) / a.dur;
    if (u >= 1) { this.anim = null; return; }
    const k = u < 0.3 ? Math.sin((u / 0.3) * Math.PI / 2) * 0.8 : u < 0.5 ? 0.8 - ((u - 0.3) / 0.2) ** 2 * 1.5 : u < 0.68 ? -0.7 : -0.7 * (1 - (u - 0.68) / 0.32);
    this.right.g.quaternion.multiply(_q.setFromEuler(_e.set(k * 0.9, 0, 0)));
    this.right.g.position.addScaledVector(this.xr.aim.dir, k < 0 ? -k * 0.2 : -k * 0.05);
  }

  /** the tool holds on to the wood for a moment, then springs back into the hand */
  stuck(dt) {
    const s = this.stick;
    if (!s) return;
    s.t += dt;
    const h = this.right, k = s.t < s.hold ? 0 : clamp((s.t - s.hold) / 0.14, 0, 1), e = k * k * (3 - 2 * k);
    // pulled far enough: it comes loose at once
    if (s.t < s.hold && h.p.distanceTo(s.p) > 0.3) s.t = s.hold;
    h.g.position.copy(s.p).lerp(h.p, e); h.g.quaternion.copy(s.q).slerp(h.q, e);
    if (!s.out && s.t >= s.hold) { s.out = true; this.xr.buzz('right', 0.18, 25); }
    if (k >= 1) this.stick = null;
  }

  follow(dt) {
    const g = this.game, h = this.right, off = EDGE[this.name];
    this.free -= dt;
    this.edge.set(...off).multiplyScalar(this.tool.scale.x).applyQuaternion(h.q).add(h.p);
    // relative to the body: walking and turning are not a swing
    _v.copy(this.edge).sub(g.player.pos);
    if (this.skip > 0) { this.skip--; this.edgeWas = null; }
    if (!this.edgeWas || dt <= 0) { this.edgeWas = _v.clone(); this.was = this.edge.clone(); return; }
    this.vel.copy(_v).sub(this.edgeWas).divideScalar(dt); this.edgeWas.copy(_v);
    const sp = this.speed = this.speed * 0.35 + Math.min(14, this.vel.length()) * 0.65;
    if (sp > 4.2 && !this.whooshed) { this.whooshed = true; g.sys.sfx?.play('whoosh', { volume: 0.35, pitch: 0.9 + sp * 0.03 }); } else if (sp < 1.5) this.whooshed = false;
    if (this.free <= 0 && !this.stick && sp > 1.3) this.meets(sp);
    this.was.copy(this.edge);
  }

  /** did the edge get into a trunk on its way here? */
  meets(sp) {
    const g = this.game, it = g.sys.interact, chop = g.chop, kind = it.heldInfo().kind;
    if (!['axe', 'blade', 'knife', 'club', 'weapon', 'hammer'].includes(kind)) return;
    const near = g.world.nodes.query(this.edge.x, this.edge.z, 0.9, (n) => n.kind === 'tree' || n.kind === 'palm' || n.kind === 'bamboo');
    for (const n of near) for (let i = 1; i <= 4; i++) {
      _v.copy(this.was).lerp(this.edge, i / 4);
      const hgt = _v.y - n.y; if (hgt < 0.12 || hgt > 2.3) continue;
      const st = chop.stemAt(n, hgt, _v), dx = _v.x - st.x, dz = _v.z - st.z, d = Math.hypot(dx, dz), r = st.r;
      if (d > r + (n.kind === 'bamboo' ? 0.07 : 0.02)) continue; // a thin stem is forgiving
      const into = d > 1e-3 ? -(this.vel.x * dx + this.vel.z * dz) / d : sp;
      if (into < sp * 0.25) continue; // sliding along or going out
      return this.strike(n, kind, sp, hgt, Math.atan2(dz, dx), st, d, r);
    }
  }

  strike(n, kind, sp, hgt, a, st, d, r) {
    const g = this.game, it = g.sys.interact, power = clamp(sp / 4.5, 0.4, 1.7);
    const at = new THREE.Vector3(st.x + Math.cos(a) * r, n.y + hgt, st.z + Math.sin(a) * r);
    this.free = 0.24;
    const act = it.activity, mine = act?.spec.cuts && act.spec.target === n;
    let ok = mine;
    if (!mine && !act && n.alive) {
      const opts = it.optionsOf(n), o = opts.find((q) => q.id === 'fell' || q.id === 'cut');
      if (o?.ok) { it.run({ type: 'node', node: n, options: opts }, o); ok = !!it.activity; }
      else if (o && !o.ok && g.clock.total - this.told > 8) { this.told = g.clock.total; g.bus.emit('toast', { text: o.reason || 'この 道具では 切れない', kind: 'info' }); }
    }
    // stuck where the edge met the bark
    this.stick = { t: 0, hold: ok ? 0.06 + 0.07 * power : 0.02, p: this.right.p.clone().add(_d.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(Math.max(0, r - d - 0.03 * power))), q: this.right.q.clone() };
    this.xr.buzz('right', clamp(0.25 + 0.45 * power, 0.3, 1), 30 + 45 * power);
    if (ok) { it.activity.strike(power, { h: hgt, a, point: at }); return; }
    g.sys.sfx?.play('chop_weak', { volume: 0.5 + 0.3 * power });
    g.world.bits.burst('bark', 4, at, { dir: new THREE.Vector3(Math.cos(a), 0.5, Math.sin(a)), speed: 1.4, r: 0.02 });
  }
}
