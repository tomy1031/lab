// race/items.js — the fifteen items, all of our own (docs/DESIGN.md section 5): what they are called, who gets which,
// the two slots, holding one behind the kart as a guard, and who is hit by what. The parts:
//   items/table.js  the chances          items/road.js   item boxes, star shards, rings on the road
//   items/shots.js  what flies, rolls, falls and lies about          items/look.js   how it is all drawn
// The effects (sparks, splats, trails) belong to race.fx; here only things you could pick up are drawn.
import * as THREE from 'three';
import { clamp, damp, lerp, mod, smoothstep } from '../engine/util.js';
import { ItemLook, ITEMS_GLB } from './items/look.js';
import { Boxes, Shards, GroundRing } from './items/road.js';
import { KINDS, MODEL, BUBBLE_R, squashed, spring, fuseSpark, drawFirefly } from './items/shots.js';
import { rollItem, RARE } from './items/table.js';

export { rollItem };
export const ITEM_ASSETS = [ITEMS_GLB]; // files under assets/ the item system needs before a race is built

export const ITEMS = {
  boost: { name: 'ロケット', hint: '一気に 加速！' },
  triple: { name: 'トリプルロケット', hint: '3回 加速できる' },
  pudding: { name: 'ぷるぷるプリン', hint: 'うしろに 置く わな' },
  bubble: { name: 'バブルショット', hint: 'まっすぐ 転がって 壁で はねる' },
  triplebubble: { name: 'トリプルバブル', hint: '3つの あわが まもる' },
  homing: { name: 'ホーミングほたる', hint: '前の カートを 追いかける' },
  firework: { name: 'はなび ボム', hint: '投げると 花火が 上がる' },
  cream: { name: 'ホイップ スプラッシュ', hint: '前の みんなを クリームだらけに' },
  shield: { name: 'バリア', hint: '攻撃を 1回 ふせぐ' },
  ghost: { name: 'おばけ マント', hint: '見えなく なって アイテムを もらう' },
  bell: { name: 'ちびちび ベル', hint: '前の みんなが 小さく なる' },
  giant: { name: 'もりもり ドーナツ', hint: '大きく なって 突進！' },
  comet: { name: 'スーパーコメット', hint: '無敵で 突っ走る' },
  meteor: { name: 'ながれぼし', hint: '1位の 上に 星が 落ちる' },
  express: { name: 'ほしぞら 特急', hint: '列車に なって 追いつく' },
};
export const ITEM_IDS = Object.keys(ITEMS);

// the pictures: rendered from the same models (tools/blender/items/build.py icons)
export const itemIconURL = (id) => new URL(`../../assets/items/icons/${id}.webp`, import.meta.url).href;
export const ITEM_ICONS = Object.fromEntries(ITEM_IDS.map((id) => [id, `<svg viewBox="0 0 64 64"><image href="${itemIconURL(id)}" width="64" height="64"/></svg>`]));
if (typeof Image !== 'undefined') for (const id of ITEM_IDS) { const im = new Image(); im.decoding = 'async'; im.src = itemIconURL(id); } // in the cache before the roulette needs them

export const GUARDABLE = new Set(['pudding', 'bubble', 'firework']); // kept behind the kart while the button is held
const COUNT = { triple: 3, triplebubble: 3 };
const SECS = { boost: 1.3, triple: 1.15, shield: 9, ghost: 5, giant: 7, comet: 6.5, express: 5, cream: 4 };
const HIT = { pudding: 'spin', bubble: 'tumble', homing: 'tumble', firework: 'launch', meteor: 'launch' };
const MAX_TRAPS = 16, MAX_OWN = 3, TRAP_LIFE = 45, SHARD_MAX = 10;
const TIMED = ['tiny', 'giant', 'ghost', 'cream', 'express'];

const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _s = new THREE.Vector3();
const IDLE_FX = { stop() {} }, IDLE_TRAIL = { add() {}, end() {} };

export class ItemSystem {
  constructor(race) {
    this.race = race; this.track = race.track;
    this.group = new THREE.Group(); this.group.name = 'items';
    this.traps = []; this.shots = []; this.props = []; this.rings = [];
    this.loc = {}; this.t = 0; this.resting = {}; // resting: id → race time from which a rare item may come up again
    this.look = new ItemLook(this.group, race.quality);
    this.boxes = new Boxes(this); this.rows = this.boxes.rows;
    this.shards = new Shards(this); this.shardRows = this.shards.list; // [{ pos, prog, d, active }]
    const gaps = race.course.road?.wall?.gaps || this.track.def?.road?.wall?.gaps || [];
    this.gaps = gaps.map(([f, half]) => [f * this.track.N, half / this.track.step]);
    this.hands = new Map(race.karts.map((k) => [k, { latch: false, guard: null, orbit: null, heldT: 0, hits: [], sway: 0, was: {} }]));
    // the effects as a plain interface, whatever race.fx can do at the moment
    const f = () => race.fx;
    this.fx = {
      burst: (kind, pos, o) => f()?.burst?.(kind, pos, o), attach: (kind, o, p) => f()?.attach?.(kind, o, p) || IDLE_FX,
      trail: (kind, o) => f()?.trail?.(kind, o) || IDLE_TRAIL, decal: (...a) => f()?.decal?.(...a),
    };
  }

  // ---- small questions
  nextRow(prog, within) {
    const N = this.track.N;
    for (const r of this.rows) { let ds = r.prog - prog; if (ds < 0) ds += N; if (ds < within) return r; }
    return null;
  }
  gapAt(prog) { const N = this.track.N; for (const [c, h] of this.gaps) { let d = Math.abs(prog - c); if (d > N / 2) d = N - d; if (d < h) return true; } return false; }
  // is something solid of the course (a train) here?
  blocked(p) {
    for (const h of this.race.hazards) {
      for (const t of h.trains || []) for (const b of t.boxes || []) {
        const dx = p.x - b.x, dz = p.z - b.z;
        if (Math.abs(dx * b.tx + dz * b.tz) < b.hl + 0.5 && Math.abs(-dx * b.tz + dz * b.tx) < b.hw + 0.5 && p.y > b.y - 2 && p.y < b.y + b.h + 0.4) return true;
      }
    }
    return false;
  }
  cpu(k) { return this.race.ais.has(k); }
  safe(k) { return k.comet > 0 || k.express > 0 || k.ghost > 0; } // nothing can touch it
  ahead(k) { return this.race.karts.filter((o) => o !== k && !o.finished && o.raceDist > k.raceDist).sort((a, b) => a.raceDist - b.raceDist); } // the nearest first
  leader(not) { return this.race.standings().find((o) => o !== not && !o.finished) || null; }

  // ---- getting an item
  opened(k, b) {
    this.fx.burst('box', b.pos, { kart: k, scale: 1 });
    const free = k.roulette <= 0 && !(k.item && k.item2) && !(k.express > 0) && !k.finished;
    this.race.emit('box', { kart: k, pos: b.pos, got: free });
    if (!free) return;
    k.roulette = k.isHuman ? 1.5 : 0.9; this.race.emit('itemget', { kart: k });
  }

  // what may not come up at the moment
  banned() {
    const race = this.race, ban = new Set();
    for (const id in RARE) if (race.raceTime < RARE[id].from || race.raceTime < (this.resting[id] || 0) || race.karts.some((k) => k.item === id || k.item2 === id)) ban.add(id);
    return ban;
  }
  roll(k) {
    const { race } = this, ban = this.banned(), lead = this.leader(null), gap = lead ? Math.max(0, (lead.raceDist - k.raceDist) * this.track.step) : 0;
    if (gap < RARE.express.gap || k.express > 0) ban.add('express');
    if (k.item) ban.add(k.item); // the second slot brings something else
    const id = rollItem(k.place || race.karts.length, race.karts.length, race.rnd, { gap, ban });
    if (RARE[id]) this.resting[id] = race.raceTime + RARE[id].rest;
    return id;
  }
  give(k, id, count = COUNT[id] || 1) {
    if (!k.item) { k.item = id; k.itemCount = count; } else if (!k.item2) { k.item2 = id; k.item2Count = count; } else return false;
    return true;
  }
  // one of the item in hand is gone; the second slot moves up when none is left
  spend(k) {
    if (--k.itemCount > 0) return;
    k.item = k.item2 || null; k.itemCount = k.item ? k.item2Count || 1 : 0; k.item2 = null; k.item2Count = 0;
    const h = this.hands.get(k); h.guard = null; h.orbit = null;
  }

  // ---- the button. race.js calls this every step, for people and CPUs alike.
  // pressed: the button is down; back: throw it behind; ahead: toss it forward (matters for the pudding, which is
  // otherwise left behind). Pudding, bubble and firework wait behind the kart while the button is held and go when it is
  // let go; everything else happens at once. A CPU may press for a single step, or hold like a person
  control(k, pressed, back = false, ahead = false) {
    const h = this.hands.get(k);
    if (k.finished && !this.race.attract) { h.latch = pressed; h.guard = null; return; }
    if (pressed && !h.latch) {
      if (k.item && k.roulette > 0 && !k.item2) { /* the wheel is still turning for the other slot: this one can be used */ }
      if (k.item && !this.stunned(k)) {
        if (GUARDABLE.has(k.item)) { h.guard = { id: k.item, t: 0, w: 0.4, wv: 0 }; h.heldT = 0; this.race.emit('hold', { kart: k, item: k.item }); }
        else this.use(k, { back });
      }
    } else if (!pressed && h.latch && h.guard) {
      if (h.guard.id === k.item && !this.stunned(k)) this.use(k, { back: this.which(k, h.guard.id, back, ahead) });
      h.guard = null;
    }
    h.latch = pressed;
  }
  stunned(k) { return k.spin > 0; }
  // behind or ahead? the pudding is dropped unless you ask for a toss; a CPU tosses it at somebody just in front
  which(k, id, back, ahead) {
    if (id !== 'pudding') return back;
    if (back || !this.cpu(k)) return !ahead || back;
    const o = this.ahead(k)[0]; if (!o || k.place === 1) return true;
    const m = (o.raceDist - k.raceDist) * this.track.step;
    return !(m > 10 && m < 24 && Math.abs(o.loc.d - k.loc.d) < 2 && Math.abs(this.track.curv[mod(k.idx + 5, this.track.N)]) < 0.012);
  }

  // use the item in hand now. Returns false when nothing happened
  use(k, { back = false } = {}) {
    const race = this.race, it = k.item, h = this.hands.get(k);
    if (!it || this.stunned(k) || (k.express > 0 && !GUARDABLE.has(it) && it !== 'homing')) return false;
    const data = { kart: k, item: it, back };
    switch (it) {
      case 'boost': k.giveBoost(SECS.boost, 'item'); break;
      case 'triple': { const o = h.orbit?.list.pop(); if (o) this.props.push({ kart: k, id: 'rocket', t: 0, dur: 0.35, from: o.a }); k.giveBoost(SECS.triple, 'item'); break; }
      case 'pudding': if (back === false) this.launch('pudding', k, { from: this.holdPos(k, h) }); else this.drop(k); break;
      case 'bubble': this.launch('bubble', k, { back }); break;
      case 'triplebubble': h.orbit?.list.pop(); this.launch('bubble', k, { back }); break;
      case 'firework': this.launch('firework', k, { back }); break;
      case 'homing': data.target = this.launch('homing', k, { back }).target; break;
      case 'shield': k.shield = SECS.shield; break;
      case 'comet': this.clear(k); k.comet = SECS.comet; break;
      case 'giant': this.clear(k); k.giant = SECS.giant; this.props.push({ kart: k, id: 'donut', t: 0, dur: 0.55 }); break;
      case 'express': this.clear(k); k.express = SECS.express; break;
      case 'cream': {
        const who = this.ahead(k); if (!who.length) { const l = race.karts.find((o) => o !== k && !o.finished); if (l) who.push(l); }
        this.props.push({ kart: k, id: 'cream_bag', t: 0, dur: 0.5 + who.length * 0.09 + 0.35 });
        who.forEach((t, i) => this.launch('cream', k, { target: t, wait: 0.28 + i * 0.09 }));
        break;
      }
      case 'ghost': {
        k.ghost = SECS.ghost;
        // from the nearest kart ahead that has something, else from anybody
        const rich = (o) => o !== k && !o.finished && (o.item || o.item2) && !(o.ghost > 0), t = this.ahead(k).find(rich) || race.karts.find(rich);
        data.target = t || null; if (t) this.launch('ghost', k, { target: t }); break;
      }
      case 'bell': this.props.push({ kart: k, id: 'bell', t: 0, dur: 1.5 }); this.launch('bell', k, {}); this.fx.burst('bell', _v.copy(k.pos).setY(k.pos.y + 2.8), { kart: k }); break;
      case 'meteor': { const t = this.leader(k); if (!t) return false; data.target = t; this.launch('meteor', k, { target: t }); break; }
    }
    race.emit('use', data);
    this.spend(k);
    return true;
  }
  // big moments wipe away what was wrong before
  clear(k) { k.spin = 0; k.tiny = 0; k.cream = 0; if ('flat' in k) k.flat = 0; }

  // ---- sending things out
  launch(kind, owner, opts) {
    const s = { kind, K: KINDS[kind], owner, target: null, pos: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), n: new THREE.Vector3(0, 1, 0), obj: new THREE.Object3D(), age: 0, life: 9, idx: owner.idx, prog: owner.prog, d: owner.loc.d, gy: owner.loc.y ?? owner.pos.y, vy: 0, grounded: false, fx: IDLE_FX, trail: IDLE_TRAIL };
    this.group.add(s.obj);
    s.K.start(this, s, owner, opts); s.obj.position.copy(s.pos);
    this.shots.push(s);
    return s;
  }
  endShot(s, why) {
    const i = this.shots.indexOf(s); if (i < 0) return;
    this.shots.splice(i, 1); s.K.end(this, s, why); s.fx.stop(); s.trail.end(); this.group.remove(s.obj);
    if (s.ring) { s.ring.hide(); s.ring.busy = false; s.ring = null; }
  }
  ring(s) {
    if (!s.ring) { s.ring = this.rings.find((r) => !r.busy); if (!s.ring) this.rings.push(s.ring = new GroundRing(this.group)); s.ring.busy = true; }
    return s.ring;
  }

  // a pudding on the road
  drop(k) { this.putTrap(k, mod(k.prog - 2.4 / this.track.step, this.track.N), k.loc.d, 0.6); }
  putTrap(owner, prog, d, drop = 1) {
    const tr = this.track, hw = tr.HW[Math.floor(mod(prog, tr.N))];
    const t = { kind: 'pudding', prog: mod(prog, tr.N), d: clamp(d, -hw - 1.5, hw + 1.5), owner, age: 0, pos: new THREE.Vector3(), q: new THREE.Quaternion(), w: 0.6, wv: 0, sx: 0, sz: 0, vx: (Math.random() - 0.5) * 3, vz: 3, near: 0 };
    const i = Math.floor(t.prog);
    tr.pointAt(t.prog, t.d, t.pos); t.n = tr.U[i];
    // it looks back at whoever comes along
    t.q.setFromRotationMatrix(_m.makeBasis(tr.R[i], tr.U[i], _v.copy(tr.T[i]).negate()));
    const own = this.traps.filter((o) => o.owner === owner); if (own.length >= MAX_OWN) this.endTrap(own[0], 'old');
    if (this.traps.length >= MAX_TRAPS) this.endTrap(this.traps[0], 'old');
    this.traps.push(t); this.fx.burst('land', t.pos, { scale: 0.6 });
    return t;
  }
  endTrap(t, why) { const i = this.traps.indexOf(t); if (i < 0) return; this.traps.splice(i, 1); if (why !== 'old') this.fx.burst('pudding', t.pos, { normal: t.n }); else t.gone = 0; }

  // ---- hitting
  // kart k is hit by something of `by`. at: where. Returns true if it hurt
  hurt(k, kind, by, item, at) {
    const h = this.hands.get(k), now = this.race.t, had = k.shards, hit = this.safe(k) ? false : k.hit(kind);
    if (hit) {
      if (k.shards === had && had > 0) { k.shardsLost = Math.min(3, had); k.shards -= k.shardsLost; }
      if (had > k.shards) this.shards.scatter(k, had - k.shards);
      h.guard = null;
      // no endless bad luck: whoever has been hit three times in twenty seconds is left alone for a while
      h.hits = h.hits.filter((t) => now - t < 20); h.hits.push(now);
      if (h.hits.length >= 3) k.invuln = Math.max(k.invuln, k.spin + 3.5);
    }
    return hit;
  }

  // everybody within R metres is blown up into the air (never the one who sent it)
  explode(pos, R, kind, by) {
    const race = this.race; this.fx.burst(kind, pos, { scale: R / 6 });
    race.emit('explode', { pos: pos.clone(), by, kind, radius: R });
    for (const k of race.karts) {
      if (k === by || (k.finished && !race.attract)) continue;
      const d = Math.hypot(k.pos.x - pos.x, k.pos.z - pos.z);
      if (d > R + 0.6 || Math.abs(k.pos.y - pos.y) > 5) continue;
      race.emit('shothit', { kart: k, hurt: this.hurt(k, 'launch', by, kind, pos), by, kind });
    }
    for (const t of copy(this.traps, _t2)) if (t.pos.distanceToSquared(pos) < R * R) this.endTrap(t, 'hit');
    for (const s of copy(this.shots, _s2)) if (s.kind === 'bubble' && s.pos.distanceToSquared(pos) < R * R) this.endShot(s, 'hit');
  }

  // a shield takes the smaller tricks too
  shielded(k) { if (!(k.shield > 0)) return false; k.shield = 0; k.events.push('shieldpop'); return true; }
  creamed(k, by) {
    const hurt = !this.safe(k) && !this.shielded(k);
    if (hurt) { k.cream = SECS.cream; this.fx.burst('cream', _v.copy(k.pos).setY(k.pos.y + 1), { kart: k }); }
    this.race.emit('cream', { kart: k, by, hurt });
  }
  shrink(k, by) {
    if (this.safe(k) || k.invuln > 1.5) return;
    let hurt = !this.shielded(k);
    if (hurt && k.giant > 0) { k.giant = 0; hurt = false; } // the giant only comes back to its own size
    if (hurt) {
      const n = this.race.karts.length; k.tiny = lerp(3, 6, 1 - (k.place - 1) / Math.max(1, n - 1)); // the leader longest
      if (k.item) { k.itemCount = 1; const id = k.item; this.spend(k); this.props.push({ kart: k, id: MODEL[id], t: 0, dur: 0.9, lost: true, x: (Math.random() - 0.5) * 6 }); }
    }
    this.race.emit('bell', { kart: k, by, hurt });
  }
  // the ghost takes what is in the first slot (or else the second)
  stolen(t, by) {
    if (this.safe(t) || (!t.item && !t.item2)) return null;
    let id, n;
    if (t.item) { id = t.item; n = t.itemCount; t.itemCount = 1; this.spend(t); } else { id = t.item2; n = t.item2Count; t.item2 = null; t.item2Count = 0; }
    this.fx.burst('ghost', _v.copy(t.pos).setY(t.pos.y + 1.4), { scale: 0.7 });
    this.race.emit('steal', { kart: by, from: t, item: id });
    return { id, n };
  }
  brought(k, from, loot) { if (this.give(k, loot.id, loot.n)) this.race.emit('itemready', { kart: k, stolen: true }); }

  gotShard(k, s) {
    this.fx.burst('shard', s.pos, { kart: k });
    if (k.shards < SHARD_MAX) k.shards++;
    this.race.emit('shard', { kart: k, n: k.shards });
  }

  // ---- held and orbiting things: where they are (physics and picture use the same place)
  holdPos(k, h, out = new THREE.Vector3()) {
    const b = k.rig?.itemBack, fx = Math.sin(k.heading), fz = Math.cos(k.heading), z = b ? b.z : -2.2, x = h.sway;
    return out.set(k.pos.x + fx * z + fz * x, k.pos.y + (b ? b.y : 0.55), k.pos.z + fz * z - fx * x);
  }
  orbR(k) { return 2.05 * Math.max(1, (k.size || (k.giant > 0 ? 1.75 : 1)) * 0.95); }

  // does a held thing stand in the way of a ball at p with radius r? Then both are gone
  guarded(k, p, r) {
    const h = this.hands.get(k);
    if (h.guard && h.guard.t > 0.1) {
      this.holdPos(k, h, _v); _v.y += 0.3;
      if (_v.distanceToSquared(p) < (r + 1.15) ** 2) { this.loseGuard(k, h, _v); return true; }
    }
    if (h.orbit && k.item === 'triplebubble') {
      const R = this.orbR(k);
      for (let i = 0; i < h.orbit.list.length; i++) {
        const o = h.orbit.list[i]; _v.set(k.pos.x + Math.cos(o.a) * R, k.pos.y + 0.75, k.pos.z + Math.sin(o.a) * R);
        if (_v.distanceToSquared(p) < (r + 1.0) ** 2) { h.orbit.list.splice(i, 1); this.fx.burst('bubble', _v, { kart: k }); this.spend(k); this.race.emit('guard', { kart: k, item: 'triplebubble' }); return true; }
      }
    }
    return false;
  }
  loseGuard(k, h, at) {
    const id = h.guard.id; h.guard = null; this.race.emit('guard', { kart: k, item: id });
    if (id === 'firework') this.explode(at.clone(), 4.5, 'firework', k); else this.fx.burst(id, at, { kart: k });
    this.spend(k);
  }

  stepHands(dt) {
    const race = this.race;
    for (const k of race.karts) {
      const h = this.hands.get(k);
      // seconds left of the states, for as long as the kart itself does not count them
      for (const f of TIMED) { if (k[f] > 0 && k[f] === h.was[f]) k[f] = Math.max(0, k[f] - dt); h.was[f] = k[f]; }
      if (k.roulette > 0 && (k.roulette -= dt) <= 0) {
        k.roulette = 0;
        if (this.give(k, this.roll(k))) race.emit('itemready', { kart: k });
      }
      h.sway = damp(h.sway, clamp(k.yawRate * 0.42, -0.7, 0.7), 7, dt);
      if (h.guard) {
        if (h.guard.id !== k.item) h.guard = null;
        else { h.guard.t += dt; h.heldT += dt; spring(h.guard, 'w', dt, 180, 9); }
      }
      // three of a kind float round the kart as soon as they are in hand
      const tri = COUNT[k.item] ? k.item : null;
      if (!tri) h.orbit = null;
      else {
        if (!h.orbit || h.orbit.id !== tri) h.orbit = { id: tri, spin: 0, grow: 0, list: Array.from({ length: k.itemCount }, (_, i) => ({ a: i * 2.094 })) };
        const O = h.orbit; O.grow = Math.min(1, O.grow + dt * 2.6); O.spin += dt * (k.vrSeat ? 1.3 : tri === 'triple' ? 1.7 : 2.7);
        while (O.list.length > k.itemCount) O.list.pop();
        // they spread out evenly again when one is gone
        O.list.forEach((o, i) => { const want = O.spin + i * Math.PI * 2 / O.list.length; let e = (want - o.a) % (Math.PI * 2); if (e > Math.PI) e -= Math.PI * 2; if (e < -Math.PI) e += Math.PI * 2; o.a += e * (1 - Math.exp(-7 * dt)); });
      }
    }
    // somebody runs into what another holds
    for (const k of race.karts) {
      const h = this.hands.get(k); if (!h.guard && !(h.orbit && k.item === 'triplebubble')) continue;
      for (const o of race.karts) {
        if (o === k || o.ghost > 0 || Math.abs(o.pos.y - k.pos.y) > 2 || (o.pos.x - k.pos.x) ** 2 + (o.pos.z - k.pos.z) ** 2 > 30) continue;
        const id = h.guard ? h.guard.id : 'bubble', p = _w.set(o.pos.x, o.pos.y + 0.7, o.pos.z);
        if (!this.guarded(k, p, id === 'firework' ? 0.5 : 0.35)) continue;
        if (id !== 'firework') race.emit('shothit', { kart: o, hurt: this.hurt(o, HIT[id], k, id, p), by: k, kind: id });
        break;
      }
    }
  }

  // ---- physics step
  step(dt) {
    const race = this.race;
    this.boxes.step(dt); this.shards.step(dt); this.stepHands(dt);
    // puddings
    for (const t of copy(this.traps, _t1)) {
      t.age += dt;
      if (t.age > TRAP_LIFE) { this.endTrap(t, 'old'); continue; }
      for (const k of race.karts) {
        const dx = t.pos.x - k.pos.x, dz = t.pos.z - k.pos.z, d2 = dx * dx + dz * dz;
        if (d2 > 36) continue;
        if (d2 > 9 && t.near <= 0) { t.near = 0.8; const v = k.speed * 0.13; t.vx += (Math.random() - 0.5) * v; t.vz -= v; } // the wind of a kart going by
        const r = 1.35 + 0.35 * (k.size || 1);
        if (d2 > r * r || Math.abs(t.pos.y - k.pos.y) > 1.5 || (t.owner === k && t.age < 0.8) || k.ghost > 0) continue;
        this.endTrap(t, 'hit');
        race.emit('trap', { kart: k, hurt: this.hurt(k, 'spin', t.owner, 'pudding', t.pos), by: t.owner, kind: 'pudding' });
        break;
      }
      t.near -= dt;
    }
    // what is under way
    for (const s of copy(this.shots, _s1)) {
      if (!this.shots.includes(s)) continue; // an explosion took it a moment ago
      s.age += dt;
      if (s.age > s.life) { this.endShot(s, 'old'); continue; }
      if (s.K.step(this, s, dt)) { this.endShot(s, s.kind === 'firework' && s.fuse <= 0 ? 'boom' : 'gone'); continue; }
      if (HIT[s.kind] && s.kind !== 'pudding' && s.kind !== 'meteor') this.contact(s);
    }
    this.warnings();
  }

  // bubble, firefly, firework ball: against karts, puddings and each other
  contact(s) {
    const race = this.race, r = s.kind === 'homing' ? 0.45 : 0.7;
    for (const k of race.karts) {
      if (k === s.owner && (s.kind === 'homing' || s.age < (s.kind === 'firework' ? 9 : 0.6))) continue;
      if (k.ghost > 0 || (k.finished && !race.attract)) continue;
      if (s.kind === 'homing' && s.target && k !== s.target && s.pos.y > k.pos.y + 1.7) continue; // it flies over the others
      const dx = s.pos.x - k.pos.x, dz = s.pos.z - k.pos.z, d2 = dx * dx + dz * dz;
      if (d2 > 25) continue;
      if (this.guarded(k, s.pos, r)) { this.endShot(s, 'hit'); return; }
      const R = r + 1.05 + 0.15 * (k.size || 1), dy = s.pos.y - (k.pos.y + 0.7);
      if (d2 + dy * dy > R * R) continue;
      if (s.kind === 'firework') { this.explode(s.pos, 6, 'firework', s.owner); this.endShot(s, 'boom'); return; }
      const hurt = this.hurt(k, HIT[s.kind], s.owner, s.kind, s.pos);
      race.emit('shothit', { kart: k, hurt, by: s.owner, kind: s.kind });
      this.endShot(s, 'hit'); return;
    }
    for (const t of this.traps) {
      if (t.pos.distanceToSquared(s.pos) > 1.7 * 1.7) continue;
      this.endTrap(t, 'hit'); if (s.kind === 'firework') this.explode(s.pos, 6, 'firework', s.owner);
      this.endShot(s, s.kind === 'firework' ? 'boom' : 'hit'); return;
    }
    for (const o of this.shots) {
      if (o === s || o.kind !== 'bubble' || s.kind === 'firework' || o.pos.distanceToSquared(s.pos) > 2.1) continue;
      this.endShot(o, 'hit'); this.endShot(s, 'hit'); return;
    }
  }

  // tell people about what comes from behind, once per shot
  warnings() {
    for (const s of this.shots) {
      if (s.kind !== 'homing' && s.kind !== 'bubble') continue;
      for (const k of this.race.humans) {
        if (k === s.owner || k.finished || s.warned === k) continue;
        const N = this.track.N, m = (mod(k.prog - s.prog + N / 2, N) - N / 2) * this.track.step;
        if (m > 2 && m < (s.kind === 'homing' ? 55 : 32) && (s.kind === 'homing' ? s.target === k : Math.abs(s.d - k.loc.d) < 3)) { s.warned = k; this.race.emit('warn', { kart: k, kind: s.kind, by: s.owner, shot: s }); }
      }
    }
  }

  // ---- per render frame: everything is drawn anew
  frame(dt) {
    const L = this.look, race = this.race; this.t += dt;
    L.setQuality(race.quality); L.begin(dt);
    this.boxes.draw(L, dt); this.shards.draw(L, dt);
    for (const t of this.traps) this.drawTrap(t, dt, L);
    for (const s of this.shots) { s.obj.position.copy(s.pos); s.K.draw(this, s, dt, L); }
    for (const k of race.karts) this.drawHands(k, dt, L);
    for (let i = this.props.length - 1; i >= 0; i--) { const p = this.props[i]; p.t += dt; if (p.t >= p.dur) this.props.splice(i, 1); else this.drawProp(p, L); }
    L.end();
  }

  // the pudding: a soft body on a spring. It leans over when a kart rushes past and settles again
  drawTrap(t, dt, L) {
    const K = 240, C = 5.5;
    t.vx += (-t.sx * K - t.vx * C) * dt; t.vz += (-t.sz * K - t.vz * C) * dt; t.sx = clamp(t.sx + t.vx * dt, -0.35, 0.35); t.sz = clamp(t.sz + t.vz * dt, -0.35, 0.35);
    spring(t, 'w', dt, 300, 7);
    const idle = 0.022 * Math.sin(this.t * 5 + t.prog), out = smoothstep(TRAP_LIFE, TRAP_LIFE - 0.6, t.age);
    jelly(_m, t.pos, t.q, 1.02 * out, t.w + idle, t.sx, t.sz); L.put('pudding', _m);
    L.shade(t.pos.x, t.pos.y, t.pos.z, t.n, 0.95 * out);
  }

  // where on the picture a thing carried by the kart is: p in the kart's own axes (x left, y up, z ahead)
  onKart(k, p, out) { const r = k.rig.root; out.copy(p); const a = clampTurn(k.rig.visual.rotation.y), c = Math.cos(a), s = Math.sin(a); out.set(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); return out.applyQuaternion(r.quaternion).add(r.position); }

  drawHands(k, dt, L) {
    const h = this.hands.get(k), root = k.rig.root, g = h.guard;
    if (k.camHide) return;
    if (g) {
      const b = k.rig.itemBack, id = g.id, grow = smoothstep(0, 0.16, g.t);
      this.onKart(k, _w.set(h.sway, b.y - 0.35 + 0.05 * Math.sin(this.t * 9), b.z - 0.05), _v); _q.copy(root.quaternion);
      if (id === 'pudding') { _q.multiply(_q2.setFromAxisAngle(UP, Math.PI)); jelly(_m, _v, _q, 0.88 * grow, g.w + 0.03 * Math.sin(this.t * 13), -h.sway * 0.35, 0.05 * Math.sin(this.t * 11)); L.put('pudding', _m); }
      else if (id === 'bubble') { _v.y += 0.55; _q.multiply(_q2.setFromAxisAngle(X, this.t * 3)); squashed(_m, _v, _q, 0.95 * grow, UP, g.w); L.put('bubble_core', _m); L.put('film', _m); }
      else { _v.y += 0.45; _q.multiply(_q2.setFromAxisAngle(UP, 0.6)); squashed(_m, _v, _q, 1.1 * grow, UP, g.w); L.put('bomb', _m); fuseSpark(L, _m, 0.2); }
      L.shade(_v.x, k.loc.y ?? k.pos.y, _v.z, k.normal || UP, 0.7 * grow);
    }
    if (h.orbit && h.orbit.list.length) {
      const O = h.orbit, R = this.orbR(k) * (0.35 + 0.65 * smoothstep(0, 1, O.grow)), sc = smoothstep(0, 0.6, O.grow);
      for (const o of O.list) {
        const cx = Math.cos(o.a), sz = Math.sin(o.a);
        if (O.id === 'triplebubble') {
          _v.set(root.position.x + cx * R, root.position.y + 0.82 + 0.07 * Math.sin(this.t * 4 + o.a), root.position.z + sz * R);
          _q.setFromAxisAngle(_w.set(-cx, 0, -sz), -this.t * 5.2); squashed(_m, _v, _q, sc * 0.74, UP, 1 + 0.03 * Math.sin(this.t * 11 + o.a * 3)); L.put('bubble_core', _m); L.put('film', _m);
          L.shade(_v.x, k.loc.y ?? root.position.y, _v.z, k.normal || UP, 0.6 * sc);
        } else {
          // rockets stand nose up, lean the way they go round and look out
          _v.set(root.position.x + cx * R * 0.93, root.position.y + 1.15 + 0.12 * Math.sin(this.t * 3 + o.a * 2), root.position.z + sz * R * 0.93);
          _q.setFromAxisAngle(UP, Math.atan2(cx, sz)).multiply(_q2.setFromAxisAngle(Z, 0.3)); L.at('rocket', _v, _q, 0.86 * sc);
          _m.compose(_v, _q, _s.setScalar(0.86 * sc)).multiply(_m2.compose(NOZZLE, DOWN, _s.set(0.9, 0.5 + 0.1 * Math.sin(this.t * 37 + o.a * 5), 0.9))); L.put('flame', _m);
        }
      }
    }
    if (k.express > 0 && !k.vrSeat) {
      // the star train is put on over the kart; it swells in and out
      const e = smoothstep(0, 0.3, k.express) * smoothstep(0, 0.25, SECS.express - k.express), beat = 1 + 0.025 * Math.sin(this.t * 26);
      if (e > 0.01) L.put('express', _m.compose(root.position, _q.copy(root.quaternion).multiply(_q2.setFromAxisAngle(UP, clampTurn(k.rig.visual.rotation.y))), _s.set(1.12 * e, 1.12 * e * beat, 1.12 * e)));
    }
  }

  // short scenes above the kart: the bell swings, the cream bag is squeezed, the doughnut is eaten, an item falls down
  drawProp(p, L) {
    const k = p.kart, u = p.t / p.dur, top = k.rig.top, inout = smoothstep(0, 0.16, p.t) * smoothstep(0, 0.2, p.dur - p.t);
    if (k.camHide) return;
    if (p.lost) {
      this.onKart(k, _w.set(p.x * p.t, 1.4 + 6 * p.t - 13 * p.t * p.t, -0.5 - 7 * p.t), _v); _q.setFromAxisAngle(_w.set(0.7, 0.3, 0.6).normalize(), p.t * 9);
      L.at(p.id, _v, _q, 0.6 * smoothstep(0, 0.25, p.dur - p.t)); return;
    }
    if (p.id === 'bell') {
      const a = Math.sin(p.t * 11) * 0.62 * Math.exp(-p.t * 1.1);
      this.onKart(k, _w.set(0, top.y + 1.35, -0.2), _v); _q.copy(k.rig.root.quaternion).multiply(_q2.setFromAxisAngle(Z, a));
      _m.compose(_v, _q, _s.setScalar(1.35 * inout)); _m.multiply(_m2.makeTranslation(0, -0.35, 0)); L.put('bell', _m);
      L.put('bell_clapper', _m.multiply(_m2.makeRotationZ(-a * 1.1 + Math.sin(p.t * 11 - 1.1) * 0.35)));
    } else if (p.id === 'cream_bag') {
      const sq = 1 + 0.12 * Math.sin(p.t * 34); this.onKart(k, _w.set(0, top.y + 0.75, 0.25), _v);
      _q.copy(k.rig.root.quaternion).multiply(_q2.setFromAxisAngle(X, -0.5)); L.at('cream_bag', _v, _q, _s.set(1.1 * inout / sq, 1.1 * inout / sq, 1.1 * inout * sq));
    } else if (p.id === 'donut') {
      this.onKart(k, _w.set(0, lerp(top.y + 0.9, 1.5, u * u), lerp(0.2, 0.0, u)), _v); _q.copy(k.rig.root.quaternion).multiply(_q2.setFromAxisAngle(UP, p.t * 6)).multiply(_q2.setFromAxisAngle(X, 1.1)); L.at('donut', _v, _q, 1.05 * smoothstep(0, 0.14, p.t) * (1 - u ** 4));
    } else if (p.id === 'rocket') {
      // the used rocket slips behind the kart and pushes
      const e = 1 - (1 - u) ** 3; this.onKart(k, _w.set(lerp(1.2, 0, e), lerp(1.1, 0.6, e), lerp(-0.6, -1.8, e)), _v);
      _q.copy(k.rig.root.quaternion).multiply(_q2.setFromAxisAngle(X, 1.4 * e)); L.at('rocket', _v, _q, 0.86 * (1 - u ** 3));
    }
  }
}

// a list to walk through while things are taken out of the original (kept, so a step allocates nothing)
const _t1 = [], _t2 = [], _s1 = [], _s2 = [];
const copy = (from, to) => { to.length = from.length; for (let i = 0; i < from.length; i++) to[i] = from[i]; return to; };
const NOZZLE = new THREE.Vector3(0, -0.46, 0), DOWN = new THREE.Quaternion().setFromAxisAngle(X, Math.PI);
// the kart's body turns while drifting: what it carries goes along, but not with a spin
const clampTurn = (a) => clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.6, 0.6);

// place · turn · lean (the top moves, the foot stays) · squash
function jelly(out, pos, q, sc, h, lx, lz) {
  const b = 1 / Math.sqrt(Math.max(0.3, h));
  out.compose(pos, q, _s.setScalar(sc)); _m2.set(b, lx, 0, 0, 0, h, 0, 0, 0, lz, b, 0, 0, 0, 0, 1);
  return out.multiply(_m2);
}
