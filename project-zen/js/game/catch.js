// js/game/catch.js — つかむ: what a hand can only do because the world stands still. A shot closed into the fist, the rain that hangs there
// gathered into one drop, a spark taken out of a firework, what was thrown up into the air. Mixed into Game (main.js).
import * as THREE from 'three';
import { FOE, PALM, COLORS, GROUND } from '../config.js';
import { Item } from '../objects/items.js';
import { Needle } from './parts.js';

const V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), BLUE = 0x4f8fe0, FIRE = 0xffc35a;
export const CATCH = { r: 0.2, late: 0.2, max: 6, pc: 1.45, full: 20 };   // how near the hand; how long before it comes you may have closed it; shots in one fist; a full drop
// how far a point is from the way a shot has just flown
const off = (n, p) => { const d = V().subVectors(n.pos, n.prev), l = d.lengthSq(), u = l > 1e-9 ? Math.min(1, Math.max(0, V().subVectors(p, n.prev).dot(d) / l)) : 0; return V().copy(n.prev).addScaledVector(d, u).distanceTo(p); };

export const Catching = {
  // ---------- 弾を、つかむ ----------
  shotAt(p, r) { let b = null; for (const n of this.needles) if (n.owner === 'foe' && !n.held && !n.gone) { const d = off(n, p); if (d < r && (!b || d < b.d)) b = { n, d }; } return b; },
  // PC: the one you look at, if your arm can reach it
  shotSeen(hp, f, cone = 0.24) { let b = null; for (const n of this.needles) if (n.owner === 'foe' && !n.held && !n.gone) { const to = V().subVectors(n.pos, hp), d = to.length(), a = to.normalize().angleTo(f); if (d < CATCH.pc && a < cone && (!b || a < b.a)) b = { n, a }; } return b; },
  // it is in your fist; the next one goes between the next two fingers. A throwing star stays what it is
  snatch(h, n) {
    const had = h.holding; if (had && had.type !== 'slug') return false; const star = n.style === 'star'; if (had && (star || had.ammo >= CATCH.max)) return false; const p = n.pos.clone(); let it = had; n.remove();
    if (!it) { it = new Item(this.scene, star ? 'star' : 'slug', p, 0); if (!star) { it.ammo = 0; it.spec.aim && it.quat.copy(h.aimQuat || h.quat); } this.items.push(it); it.grab(h, this.clock); this.haptics.holding[h.idx] = true; } if (!star) { it.ammo++; it.showAmmo(); }
    this.sfx.catchBell(p); this.sfx.grab(p); this.haptics.play(h.idx, 'stop'); this.rings.spawn(p, this.head.pos, 0.12, 0.4); this.sparks.burst(p, 10, 0.7, new THREE.Color(COLORS.gold), null, 0.4, 0.012); this.note('catch', { n: star ? 1 : it.ammo }); return true;
  },
  // a hand that closed a moment too early still has it
  late() { for (const h of this.hands) if (h.source !== 'desktop' && h.tracked && h.grip && this.clock - (h.shutAt ?? -9) < CATCH.late && (!h.holding || h.holding.type === 'slug')) { const q = this.shotAt(h.pos, CATCH.r * 0.8); if (q) this.snatch(h, q.n); } },
  // thrown, they go to whoever is there, one for each; let go of quietly, they fly on the way your hand points
  volley(h, it, v) {
    const n = it.ammo, p = it.pos.clone(), sp = v.length(), hard = sp > 1.2; if (!it.release(h)) return; it.remove(); this.haptics.holding[h.idx] = false;
    const dir = h.source === 'desktop' ? this.head.fwd.clone() : hard ? v.clone().normalize() : h.source === 'hand' ? h.fingerDir.clone() : new THREE.Vector3(0, 0, -1).applyQuaternion(h.aimQuat || h.quat), side = V().crossVectors(dir, Y).normalize();
    const list = Array.from({ length: n }, (_, i) => { const m = new Needle(this.scene, p.clone().addScaledVector(side, (i - (n - 1) / 2) * 0.03), dir, FOE.needleBack, 'player', null, 'bullet'); this.needles.push(m); return m; });
    this.share(list, dir, hard ? PALM.cone : 16); this.sfx.whoosh(p, 3); this.haptics.play(h.idx, 'push'); this.rings.spawn(p, this.head.pos, 0.2, 0.4); this.past.act(this.sceneT, 'push', { hand: h.idx, p, dir, n }); this.note('volley', { n, hard });
  },

  // ---------- 雨を、つかむ ----------
  // close your hand in the rain: what hangs around it runs together. Move it on and it grows — and the world goes on that long
  cup(h) { const it = new Item(this.scene, 'drop', h.pos.clone(), 0); it.n = 0; this.items.push(it); it.grab(h, this.clock); this.haptics.holding[h.idx] = true; this.soak(it, 2 + this.world.pluck(h.pos, h.source === 'desktop' ? 0.45 : 0.42)); this.haptics.play(h.idx, 'grab'); this.sfx.grab(h.pos); this.note('cup', { n: it.n }); },
  soak(it, k) { const was = it.n; it.n = Math.min(CATCH.full, Math.max(0, it.n + k)); const s = 0.5 + 1.2 * Math.sqrt(it.n / CATCH.full); it.mesh.scale.setScalar(s); it.r = it.spec.r * s; if (was < CATCH.full && it.n === CATCH.full) { this.haptics.play(it.hands[0]?.idx ?? 1, 'stop'); this.sfx.catchBell(it.pos); this.rings.spawn(it.pos, this.head.pos, 0.16, 0.4); this.note('full'); } },
  // the drops a hand has run into (worlds.js, touch): those of a hand that holds water are drunk, the others fly
  drink(list) { if (!this.def.gather) return list; return list.filter((e) => { const h = this.hands[e.hand], it = h.holding; if (it?.type !== 'drop') return !(h.source !== 'desktop' && h.grip); this.soak(it, 1); return false; }); },

  // ---------- 花火を、つかむ ----------
  // one after another they open over the street, by your time; each lets two burning pieces down to your hands
  fireworks(gdt) {
    this.hanabi.update(gdt); const q = this.fest; if (!q || this.sceneT < q.next || this.over()) return; const n = q.n++, s = n % 2 ? 1 : -1, first = n === 0; q.next = this.sceneT + q.every;
    const p = new THREE.Vector3(s * (0.8 + this.rng() * 2.6), 5.4 + this.rng() * 1.6, -8 - this.rng() * 3), h = this.head.pos, pc = this.mode === 'pc'; if (first) for (const [x, y, z, R, t] of [[-6.5, 9, -15, 5.5, 1.1], [5.5, 7.6, -12, 4.6, 0.75]]) this.hanabi.burst(new THREE.Vector3(x, y, z), R, t, 6); this.hanabi.burst(p, 4, first ? 0.4 : 0, first ? 6 : 4.4); this.world.echo(p, 1); if (!first) { this.sfx.boom(p); this.haptics.play('both', 'near'); }
    const lie = this.items.filter((i) => i.type === 'ember' && i.state === 'drift'); while (lie.length > 2) this.dropped(lie.shift(), true);
    for (const x of [-0.27, 0.27]) this.afloat('ember', p, { goal: h.clone().add(new THREE.Vector3(x * (pc ? 1.5 : 1) + (this.rng() - 0.5) * 0.08, (pc ? -0.13 : -0.24) - this.rng() * 0.08, pc ? -0.72 : -0.46)), t: first ? 1.25 : 0, life: 9 });
  },
  // something in the air that nobody holds: on its way to where it hangs (goal), or thrown up from below (v, g)
  afloat(type, from, o) { const it = new Item(this.scene, type, from.clone(), 0); Object.assign(it, { state: 'drift', from: from.clone(), t: 0, life: 99, g: 0.9, v: 0, ...o }); it.turn = new THREE.Vector3(this.rng() - 0.5, this.rng() - 0.5, this.rng() - 0.5).normalize(); it.quat.setFromAxisAngle(it.turn, this.rng() * 6); this.items.push(it); this.drift(it, 0); return it; },
  drift(it, gdt) {
    it.t += gdt; it.prevPos.copy(it.pos); if (it.goal) { const k = Math.min(1, it.t / 1.3), e = 1 - (1 - k) ** 3; it.pos.lerpVectors(it.from, it.goal, e); it.pos.y -= 0.035 * Math.max(0, it.t - 1.3); it.pos.x += Math.sin(it.t * 1.3 + it.id) * 0.012; } else { it.pos.copy(it.from); it.pos.y += it.v * it.t - it.g * it.t * it.t / 2; }
    it.quat.premultiply(new THREE.Quaternion().setFromAxisAngle(it.turn, gdt * 1.1)); it.sync(); it.shade.visible = false;
    if (it.t > it.life) this.dropped(it, true); else if (!it.goal && it.v - it.g * it.t < 0 && it.pos.y < GROUND.y * 0.3 - 0.4) this.dropped(it);
  },
  dropped(it, burnt = false) { if (burnt) this.sparks.burst(it.pos, 12, 0.5, new THREE.Color(FIRE), null, 0.7, 0.012); it.remove(); this.note('lost', { item: it.type }); },

  // ---------- 落ちる前に ----------
  // toss: [after how many broken, what, x, z, how fast up, how long it has been flying]
  tosses() { if (!this.up?.length) return; for (const q of this.up.slice()) { const [after, type, x, z, v, t = 0] = q; if (this.shattered < after) continue; this.up.splice(this.up.indexOf(q), 1); const h = this.head.pos; this.afloat(type, new THREE.Vector3(h.x + x, h.y - 1.25, h.z + z), { v, t }); if (!t) this.sfx.whoosh(new THREE.Vector3(h.x + x, h.y - 1, h.z + z), 2.4); } },
  // nothing left to take, nobody left to send something: more comes up (you are never left without)
  refill() { const q = this.def.toss; if (!q || this.up.length || this.over()) return; if (this.items.some((i) => i.alive) || this.sceneT < (this.nextUp || 0)) return; this.nextUp = this.sceneT + 2; const pick = this.rng.pick(['pistol', 'katana', 'star', 'shotgun']); this.up = [[0, pick, -0.3, -0.5, 1.62], [0, 'star', 0.32, -0.48, 1.55]]; },

  // ---------- what bursts where it lands ----------
  pop(it) {
    const p = it.pos.clone(), wet = it.type === 'drop', k = wet ? it.n / CATCH.full : 1, R = wet ? 0.5 + 1.35 * k : 1.35; this.dropItem(it, false); it.remove(); this.note('pop', { item: it.type, R: +R.toFixed(2) });
    if (wet) { this.sfx.surf(p, 0.35 + 0.65 * k); this.sfx.drip(p, true); this.sparks.burst(p, 40 + Math.round(120 * k), 1.8 + 2.6 * k, new THREE.Color(BLUE), new THREE.Vector3(0, 0.9, 0), 1.3, 0.026); this.sparks.burst(p, 20 + Math.round(40 * k), 1.2 + 1.6 * k, new THREE.Color(0xeaf5ff), new THREE.Vector3(0, 0.6, 0), 0.8, 0.034); this.rings.spawn(p, this.head.pos, 0.3 + 0.7 * k, 0.5); for (let i = 0; i < Math.round(4 + 14 * k); i++) this.spray.add(p, new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5), 4 + 3 * Math.random()); }
    else { this.hanabi.burst(p, 1.5); this.sfx.boom(p); this.world.echo(p, 1); this.world.lanterns?.light(this.world.now, p, 4); this.sparks.burst(p, 60, 3, new THREE.Color(FIRE), null, 0.9, 0.03); } this.haptics.play('both', 'push');
    for (const n of this.needles) if (n.owner === 'foe' && !n.held && !n.gone && n.pos.distanceTo(p) < R) this.breakNeedle(n);
    for (const f of this.foes.slice()) if (f.solid && f.world('chest').distanceTo(p) < R + 0.12) { const d = V().subVectors(f.world('chest'), p).add(new THREE.Vector3(0, 0.4, 0)); if (f.pane) this.shatterFoe(f, d, f.pane.position.clone(), 'boom'); if (f.alive && (!f.pane || k > 0.45)) this.shatterFoe(f, d, f.world('chest'), 'boom', { from: p }); }
  },
};
