// js/combat/fight.js — one frame of the bout: enemies think and strike, the player blocks / parries / dodges /
// grazes, hands and held things strike back, broken enemies are thrown, things are grabbed, thrown and caught.
// Every outcome goes to the log (tests read it), the haptics, the sounds, the sparks and the hitstop.
import * as THREE from 'three';
import { COLORS, ENEMY, ITEMS, PLAYER, STRIKE, THROWN } from '../config.js';
import { Enemy } from '../enemy/ai.js';
import { BrushLine } from '../gfx/fx.js';
import { blowKind, damage, segSeg, sat } from './strike.js';
import { handDefense, playerBody, bodyContact, dodgeKind, blockCost } from './defense.js';
import { enemyHit, playerHurt, playerPosture } from './gauges.js';
import { Item, layout } from '../objects/items.js';

const V = () => new THREE.Vector3();
const arr = (v) => [v.x, v.y, v.z];
const vec = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export class Fight {
  constructor(game) {
    this.game = game;
    this.enemies = []; this.queue = []; this.items = []; this.lines = new Map();
    this.thinkT = 0;
    this.stats = null;
  }

  // ---------- setup ----------
  setup(stage, rng) {
    this.clear();
    const g = this.game;
    this.stage = stage; this.rng = rng;
    this.queue = stage.enemies.map((e, i) => ({ ...e, i }));
    this.stats = { hurt: 0, parry: 0, graze: 0, breaks: 0, throws: 0, throwbacks: 0, hits: 0, blocks: 0, dodges: 0 };
    const seated = g.settings.seated ? 0.4 : 0;
    for (const it of layout(stage.items, g.dojo.anchors, seated)) this.items.push(new Item(g.scene, it.type, it.home, it.rot));
    this.spawnUpTo();
  }
  clear() {
    for (const e of this.enemies) { e.remove(); this.game.audio.dropHum(e.id); }
    for (const [, l] of this.lines) l.dispose(this.game.scene);
    this.lines.clear();
    for (const it of this.items) it.remove();
    for (const h of this.game.hands) h.holding = null;
    if (this.marks) for (const m of this.marks) m.visible = false;
    this.enemies = []; this.items = []; this.queue = [];
  }
  get alive() { return this.enemies.filter((e) => e.alive); }
  get done() { return this.queue.length === 0 && this.enemies.every((e) => !e.alive); }

  spawnUpTo() {
    // throwers stand at the back from the start; the others come in while fewer than maxAt are fighting
    this.queue.sort((a, b) => (b.kind === 'thrower') - (a.kind === 'thrower'));
    while (this.queue.length) {
      const next = this.queue[0];
      if (next.kind !== 'thrower' && this.enemies.filter((e) => e.alive && !e.thrower).length >= this.stage.maxAt) break;
      this.queue.shift();
      const n = this.enemies.length;
      const angles = [0, -0.7, 0.7, -0.35, 0.35];
      const angle = next.kind === 'thrower' ? 0.45 : angles[n % angles.length];
      const e = new Enemy(this.game.scene, { kind: next.kind, armed: !!next.armed, stage: this.stage, angle, dist: next.z || 3.4, seed: 7 + n, rng: this.rng });
      if (this.stage.tutorial) e.wait = 99;
      this.enemies.push(e);
      this.line(e);
    }
  }
  line(e) { if (!this.lines.has(e.id)) this.lines.set(e.id, new BrushLine(this.game.scene)); return this.lines.get(e.id); }

  log(type, extra = {}) {
    const g = this.game;
    g.log.push({ t: +g.clock.toFixed(3), gt: +g.time.gameTime.toFixed(3), type, ...extra });
    if (g.log.length > 500) g.log.splice(0, 100);
  }

  // ---------- the frame ----------
  update(dt, gdt) {
    const g = this.game;
    const head = g.head.pos;
    const hands = g.hands;
    const st = this.stage;
    const player = this.playerView();
    const ctx = { player, enemies: this.enemies, events: [], sparks: g.fx.sparks };
    g.time.gameTime += gdt;

    // who is seen; hand the attack tokens out (every 0.2 s of game time)
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = V().subVectors(e.pos, head).setY(0).normalize();
      const f = g.head.fwd.clone().setY(0).normalize();
      e.seen = (Math.acos(Math.max(-1, Math.min(1, d.dot(f)))) * 180) / Math.PI <= ENEMY.seenAngle;
      e.unseen = e.seen ? 0 : e.unseen + gdt;
    }
    this.thinkT += gdt;
    if (this.thinkT >= ENEMY.think) { this.thinkT = 0; this.director(ctx); }

    for (const e of this.enemies) e.update(gdt, ctx);
    for (const ev of ctx.events) this.enemyEvent(ev, ctx);
    this.enemies = this.enemies.filter((e) => { if (e.removed) { this.lines.get(e.id)?.dispose(g.scene); this.lines.delete(e.id); g.audio.dropHum(e.id); } return !e.removed; });

    this.drawThreats();
    this.defend(dt, ctx);
    this.items.forEach((it) => this.itemFrame(it, dt, gdt));
    this.grabMarks();
    this.playerStrikes(dt);
    this.grips(dt);
    this.spawnUpTo();
  }

  playerView() {
    const g = this.game, head = g.head.pos;
    const inBand = (y, lo, hi) => y <= head.y + hi && y >= head.y + lo;
    const near = (h) => h.tracked && V().subVectors(h.pos, head).setY(0).length() < 0.75;
    const hs = g.hands;
    const high = hs.some((h) => near(h) && inBand(h.pos.y, -0.2, 0.2));
    const mid = hs.some((h) => near(h) && inBand(h.pos.y, -0.55, -0.2));
    return {
      head: head.clone(), hands: hs,
      holding: hs.find((h) => h.holding)?.holding?.type || null,
      openBands: { high: !high, mid: !mid },
      handsDown: !high && !mid,
      idleFor: g.idleFor,
    };
  }

  director(ctx) {
    const st = this.stage;
    const melee = this.enemies.filter((e) => e.alive && !e.thrower);
    const busy = melee.filter((e) => e.token).length;
    let free = st.tokens - busy;
    const ready = melee.filter((e) => !e.token && (e.state === 'approach') && e.wait <= 0);
    // 1-on-1: looking away for a second invites the next blow at once
    if (melee.length === 1 && melee[0].unseen >= ENEMY.lookAwayTrigger && melee[0].state === 'approach' && !st.tutorial) melee[0].wait = Math.min(melee[0].wait, 0);
    ready.sort((a, b) => {
      const ua = a.unseen > ENEMY.tokenUnseen ? a.unseen : 0, ub = b.unseen > ENEMY.tokenUnseen ? b.unseen : 0;
      if (ua !== ub) return ub - ua;
      return a.pos.distanceTo(ctx.player.head) - b.pos.distanceTo(ctx.player.head);
    });
    for (const e of ready) { if (free <= 0) break; e.token = true; free--; }
    for (const e of melee) if (e.token && e.state === 'approach' && e.wait <= 0) e.startWindup(ctx);
    for (const e of this.enemies) if (e.thrower && e.alive && e.state === 'approach' && e.wait <= 0) e.startWindup(ctx);
  }

  // the vermilion lines and the rising hums
  drawThreats() {
    const g = this.game;
    for (const e of this.enemies) {
      const l = this.line(e);
      const mv = e.move;
      if (e.state === 'windup' && mv) {
        const k = Math.min(1, mv.t / mv.windup);
        if (mv.plan.arc) l.set(mv.plan.arc.pts, k, 0.35 + 0.5 * k);
        else {
          const pts = (mv.plan.sweep ? [mv.tip.clone(), mv.plan.start, mv.plan.end] : [mv.tip.clone(), mv.plan.end]);
          l.set(densify(pts, 12), 0.25 + 0.75 * k, 0.35 + 0.55 * k);
        }
        g.audio.hum(e.id, mv.tip, k, true);
      } else if (e.state === 'strike' && mv && !mv.plan.arc) {
        l.set(densify([mv.tip.clone(), mv.plan.end], 8), 1, 0.9);
        g.audio.hum(e.id, mv.tip, 1, false);
      } else { l.hide(); g.audio.hum(e.id, e.pos, 0, false); }
    }
  }

  enemyEvent(ev, ctx) {
    const g = this.game, e = ev.e;
    switch (ev.type) {
      case 'windup': this.log('windup', { id: e.id, move: e.move.id }); break;
      case 'feint': this.log('feint', { id: e.id, move: e.move.id }); break;
      case 'strike': this.log('strike', { id: e.id, move: e.move.id }); g.sfx.whoosh(e.move.tip, e.armed ? 3 : 2); break;
      case 'strikeEnd': {
        if (e.state !== 'strike') break;
        const mv = e.move;
        if (mv.id === 'tsukami' && mv.grabHandIdx !== null) {
          const h = g.hands[mv.grabHandIdx];
          if (h && h.tracked && h.pos.distanceTo(mv.tip) < 0.16) {
            e.state = 'hold'; e.t = 0; mv.done = true; h.grabbedBy = e;
            this.log('grabbed', { id: e.id, hand: h.side });
            g.haptics.play(h.idx, 'grab'); g.sfx.grab(h.pos);
            break;
          }
        }
        const kind = dodgeKind(mv.minHead);
        this.log(kind, { id: e.id, move: mv.id, dist: +mv.minHead.toFixed(3) });
        if (kind === 'graze') {
          this.stats.graze++;
          enemyHit(e.g, { posture: 10 });
          g.time.capFor(PLAYER.grazeCap, PLAYER.grazeCapTime);
          const near = g.hands[0].pos.distanceTo(mv.tip) < g.hands[1].pos.distanceTo(mv.tip) ? 0 : 1;
          g.haptics.play(near, 'graze');
          g.sfx.graze(mv.tip);
        } else this.stats.dodges++;
        // which way did the player go? (for the enemy's memory)
        const side = V().subVectors(g.head.pos, mv.plan.aim);
        const dir = side.y < -0.2 ? 'down' : side.dot(e.right(V())) > 0 ? 'right' : 'left';
        e.noteDefense('dodge', null, dir);
        e.toRecover(0);
        g.tutorialEvent(kind, e);
        break;
      }
      case 'holdEnd': {
        if (e.state !== 'hold') break;
        const h = g.hands[e.move.grabHandIdx];
        if (h) h.grabbedBy = null;
        this.hurt(e, h ? h.pos : g.head.pos, 1, 'grab');
        e.state = 'strike'; e.toRecover(0);
        break;
      }
      case 'throwPebble': {
        const it = new Item(g.scene, 'pebble', ev.pos, 0);
        it.owner = 'enemy'; it.throwFrom(ev.vel, g.clock); it.state = 'flying';
        this.items.push(it);
        this.log('pebble', { id: e.id });
        g.sfx.whoosh(ev.pos, 1.5);
        break;
      }
      case 'broken': {
        this.stats.breaks++;
        this.log('broken', { id: e.id });
        g.sfx.collapse(e.pos.clone().setY(1));
        g.hitstop.trigger('strong');
        if (e.armed) {   // drops its sword
          e.armed = false; e.rig.sword.visible = false;
          const p = e.rig.toWorld(e.rig.j.haR, V());
          const it = new Item(g.scene, 'bokken', p, e.yaw);
          it.throwFrom(new THREE.Vector3(0, 1, 0).addScaledVector(e.forward(V()), 0.8), g.clock);
          it.home.copy(g.dojo.anchors.rack).add(new THREE.Vector3(0, 0.03, 0)); it.homeRot = Math.PI / 2;
          this.items.push(it);
          this.log('disarm', { id: e.id });
        }
        break;
      }
      case 'splash': {
        enemyHit(e.g, { posture: ENEMY.throwSplash });
        this.log('splash', { id: e.id });
        g.sfx.thud(e.pos.clone().setY(1));
        break;
      }
      case 'arm': this.log('arm', { id: e.id }); g.fx.sparks.burst(e.rig.toWorld(e.rig.j.haR, V()), 20, 0.8); break;
      case 'phase3': this.log('phase3', { id: e.id }); break;
    }
  }

  // ---------- the player's defence against every live blow ----------
  defend(dt, ctx) {
    const g = this.game;
    const body = playerBody(arr(g.head.pos));
    const brokenPlayer = g.pg.broken > 0;
    for (const e of this.enemies) {
      const b = e.blow();
      if (!b) continue;
      const mv = e.move;
      if (mv.done) continue;
      if (b.striking) mv.minHead = Math.min(mv.minHead, segSeg(arr(b.prev), arr(b.cur), body.head, body.head).d);
      if (!b.inParryWindow && !b.striking) continue;
      const blow = { prev: arr(b.prev), cur: arr(b.cur), lineA: arr(b.lineA), lineB: arr(b.lineB), forearm: [arr(b.forearm[0]), arr(b.forearm[1])], r: b.r, inParryWindow: b.inParryWindow };
      // hands (and what they hold)
      let res = null, hand = null;
      for (const h of g.hands) {
        if (h.grabbedBy) continue;
        const p = h.plain();
        if (h.holding && h.holding.type === 'bokken') { const [a, bb] = h.holding.blade(); p.holdA = arr(a); p.holdB = arr(bb); p.holdR = 0.02; }
        if (h.holding && h.holding.type === 'zabuton') { p.holdA = arr(h.holding.pos.clone().add(new THREE.Vector3(0, 0.18, 0))); p.holdB = arr(h.holding.pos.clone().add(new THREE.Vector3(0, -0.18, 0))); p.holdR = 0.2; }
        if (h.holding && h.holding.type === 'kettle') { p.holdA = p.holdB = arr(h.holding.pos); p.holdR = 0.11; }
        const r = handDefense(p, blow, { brokenPlayer });
        if (r && (!res || r.type === 'parry')) { res = r; hand = h; if (r.type === 'parry') break; }
      }
      if (res && res.type === 'parry') { this.parry(e, hand, b); continue; }
      if (res && res.type === 'block' && b.striking) { this.block(e, hand, b); continue; }
      if (b.striking) {
        const where = bodyContact(body, blow.prev, blow.cur, blow.r);
        if (where) {
          mv.done = true;
          this.hurt(e, b.cur, e.armed ? 2 : 1, where);
          e.toRecover(0);
        }
      }
    }
  }

  parry(e, h, b) {
    const g = this.game;
    const mv = e.move; mv.done = true;
    h.cooldown = STRIKE.cooldown;   // the parrying hand does not also count as a blow
    const dmg = h.holding?.type === 'bokken' ? 35 : 30;
    const r = enemyHit(e.g, { posture: dmg });
    e.parried(h.vel);
    e.noteDefense('parry', h.idx, null);
    this.stats.parry++;
    this.log('parry', { id: e.id, hand: h.side, posture: dmg, enemyPosture: +e.g.posture.toFixed(1) });
    g.hitstop.trigger('parry');
    g.haptics.play(h.idx, 'parry');
    g.sfx.parry(h.pos);
    g.fx.sparks.burst(h.pos, 16, 1.2, undefined, h.vel.clone().multiplyScalar(0.3));
    g.feelAlt(h.idx);
    if (r.broke) this.log('broken-by-parry', { id: e.id });
    g.tutorialEvent('parry', e);
  }

  block(e, h, b) {
    const g = this.game;
    const mv = e.move; mv.done = true;
    h.cooldown = STRIKE.cooldown;
    const item = h.holding;
    let cost = blockCost({ shape: h.shape, holding: item?.type });
    if (h.shape === 'open' && !item) cost = PLAYER.blockCost.palm;
    const broke = playerPosture(g.pg, cost);
    e.blocked();
    e.noteDefense('block', h.idx, null);
    this.stats.blocks++;
    this.log('block', { hand: h.side, id: e.id, cost, with: item?.type || h.shape, posture: +g.pg.posture.toFixed(1) });
    const clash = item?.type === 'bokken' && b.armed;
    g.haptics.play(h.idx, clash ? 'clash' : 'block');
    clash ? g.sfx.clash(h.pos) : g.sfx.block(h.pos);
    g.fx.sparks.burst(vec(arr(b.cur)), 6, 0.6);
    g.feelAlt(h.idx);
    if (clash && !h.strong) this.drop(h, 'disarmed', new THREE.Vector3((Math.random() - 0.5) * 2, 1.5, 1));
    if (item?.type === 'zabuton' && b.armed && ++item.blocks >= 2) { this.drop(h, 'torn'); item.remove(); g.fx.sparks.burst(item.pos, 30, 0.8, new THREE.Color(0x34406b)); }
    if (broke) this.playerBroken();
    g.tutorialEvent('block', e, { shape: h.shape, holding: item?.type });
  }

  hurt(e, at, ki = 1, where = 'torso') {
    const g = this.game;
    const out = playerHurt(g.pg, ki, !!this.stage.noDamage);
    this.stats.hurt++;
    this.log('hurt', { id: e?.id, where, ki: g.pg.ki });
    g.hitstop.trigger('hurt');
    g.haptics.play('both', 'hurt');
    g.sfx.hurt(at);
    g.vignettePulse = 1;
    g.beads.hit();
    e?.noteDefense('hurt', null, null);
    g.tutorialEvent('hurt', e);
    if (out) g.defeat();
  }

  playerBroken() {
    this.log('pbroken');
    this.game.sfx.collapse(this.game.head.pos);
  }

  // ---------- the player's blows ----------
  playerStrikes(dt) {
    const g = this.game;
    for (const h of g.hands) {
      if (!h.tracked || h.disabled > 0 || h.cooldown > 0 || h.grabbedBy) continue;
      const item = h.holding;
      if (item && item.hands[0] !== h) continue;              // the second hand on a sword does not strike on its own
      if (item && !['bokken', 'kettle'].includes(item.type)) continue;
      let a, b, r, vel;
      if (item?.type === 'bokken') {
        // the blade now, and how fast its tip moves
        const [ba, bb] = item.blade();
        a = ba; b = bb; r = 0.025;
        vel = V().subVectors(item.tip, item.prevTip).divideScalar(Math.max(dt, 1e-4));
      } else if (item?.type === 'kettle') {
        a = item.prevPos.clone(); b = item.pos.clone(); r = 0.11;
        vel = V().subVectors(item.pos, item.prevPos).divideScalar(Math.max(dt, 1e-4));
      } else {
        a = h.dispPrev.clone(); b = h.disp.clone(); r = 0.05; vel = h.vel.clone();
      }
      const v = vel.length();
      if (v < STRIKE.vMin) continue;
      let hit = null;
      for (const e of this.enemies) {
        if (!e.alive || e.state === 'thrown') continue;
        for (const p of e.rig.partList) {
          let d;
          if (item?.type === 'bokken') {
            d = Math.min(segSeg(arr(a), arr(b), arr(p.wa), arr(p.wb)).d, segSeg(arr(item.prevTip), arr(item.tip), arr(p.wa), arr(p.wb)).d);
          } else d = segSeg(arr(a), arr(b), arr(p.wa), arr(p.wb)).d;
          if (d <= p.r + r && (!hit || d < hit.d)) hit = { e, p, d };
        }
      }
      if (!hit) continue;
      this.blow(h, hit.e, hit.p, item, vel, dt);
    }
  }

  blow(h, e, part, item, vel, dt) {
    const g = this.game;
    const v = vel.length();
    let kind = item ? item.type : blowKind(h.plain());
    if (item?.type === 'bokken' && item.hands.length >= 2) kind = 'bokken2';
    // contact point: the part's closest point to the hand / tip
    const src = item?.type === 'bokken' ? item.tip : item ? item.pos : h.disp;
    const sp = segSeg(arr(src), arr(src), arr(part.wa), arr(part.wb));
    const contact = vec(sp.c2).lerp(src, 0.5);
    // which part category: the neck and the wrist are vital (knife hand only)
    let cat = part.kind;
    if (kind === 'knife') {
      if (part.name === 'torso' && contact.y > part.wb.y - 0.06) cat = 'vital';
      if (part.name.startsWith('hand') || (part.name.startsWith('fore') && sp.t > 0.7)) cat = 'vital';
    }
    // does the enemy guard it? only from the front, while it can see, not right after a parry
    let state = e.state === 'broken' ? 'broken' : 'open';
    const canGuard = (e.state === 'approach' || e.state === 'enter' || e.state === 'windup') && e.afterParry >= ENEMY.noGuardAfterParry && e.blind <= 0 && !e.thrower;
    if (canGuard && e.sightAngle(contact) <= ENEMY.sightAngle) {
      const gp = this.guardProb(e);
      if (this.rng() < gp) state = 'guarded';
    }
    const edge = item?.type === 'bokken' && (() => { const [ba, bb] = item.blade(); const ax = V().subVectors(bb, ba).normalize(); return Math.abs(ax.dot(vel.clone().normalize())) < Math.sin(Math.PI / 6); })();
    const dmg = damage(kind, v, cat, state, { edge });
    if (!dmg) return;
    h.cooldown = STRIKE.cooldown;
    const dirW = vel.clone().normalize();
    if (state === 'guarded') {
      enemyHit(e.g, { posture: dmg.posture });
      e.guard(contact);
      this.log('guarded', { id: e.id, kind, hand: h.side });
      g.sfx.block(contact);
      g.haptics.play(h.idx, 'block');
      g.hitstop.trigger('weak');
      return;
    }
    const before = e.g.hp;
    const wasBroken = e.g.broken > 0;
    const res = enemyHit(e.g, { hp: dmg.hp, posture: dmg.posture });
    this.stats.hits++;
    const dHp = before - e.g.hp;
    this.log('hit', { id: e.id, kind, part: part.name, cat, s: +dmg.s.toFixed(2), hp: +dHp.toFixed(2), enemyHp: +e.g.hp.toFixed(2), posture: +e.g.posture.toFixed(1), hand: h.side, state: e.state, v: +v.toFixed(2) });
    // feel
    const heavy = wasBroken || res.died;
    g.hitstop.trigger(heavy ? 'heavy' : dmg.s >= 0.4 ? 'strong' : 'weak');
    h.stuck = contact.clone();
    const pat = kind === 'palm' || kind === 'weak' ? 'palm' : kind === 'knife' ? 'knife' : kind.startsWith('bokken') ? 'clash' : 'fist';
    g.haptics.play(h.idx, pat);
    g.sfx.hit(kind === 'weak' ? 'palm' : kind.startsWith('bokken') ? 'bokken' : kind, contact, dmg.s, !h.actuator);
    g.fx.sparks.burst(contact, Math.round(12 + 18 * dmg.s), 1.0 + dmg.s, undefined, dirW.clone().multiplyScalar(0.8));
    g.feelAlt(h.idx);
    e.rig.dentPart(part.name, e.rig.body.worldToLocal(contact.clone().add(dirW.clone().multiplyScalar(0.04))).sub(e.rig.body.worldToLocal(contact.clone())).multiplyScalar(25));
    e.rig.parts[part.name].flash = 1;
    if (dHp > 0) {
      // the body cracks where it was struck; at 1 left, gold runs all over
      const k = 1 - e.g.hp / e.g.hpMax;
      e.rig.setCrack(part.name, Math.min(1, e.rig.parts[part.name].crack + 0.35 + 0.3 * dHp));
      e.rig.crackAll(k * 0.4);
      if (e.g.hp <= 1) e.rig.crackAll(0.55);
      g.sfx.crack(contact); g.sfx.kintsugi(contact);
    }
    if (dmg.push && !res.died) e.push(dirW, dmg.push);
    if (res.died) this.kill(e, dirW, contact);
    g.tutorialEvent('hit', e, { state: e.state });
  }

  guardProb(e) {
    const gp = this.stage.guard;
    if (gp.length > 1) return e.kind === 'montei' ? gp[1] : gp[0];
    return gp[0];
  }

  kill(e, dir, at) {
    const g = this.game;
    e.die(dir);
    this.log('break', { id: e.id, kind: e.kind });
    for (const h of g.hands) if (h.grabbedBy === e) h.grabbedBy = null;
    g.audio.dropHum(e.id);
    const last = this.queue.length === 0 && this.enemies.every((x) => !x.alive);
    if (last) { g.sfx.finish(at); g.hitstop.trigger('heavy'); }
    else { g.pg.posture = PLAYER.posture; }
    g.fx.sparks.burst(at, 40, 1.6);
    g.fx.sparks.burst(at, 70, 2.2, new THREE.Color(COLORS.glass), dir ? dir.clone().multiplyScalar(0.8) : null, 1.3, 0.05);
  }

  // ---------- grips: escape a つかみ; grip a broken enemy and throw it ----------
  grips(dt) {
    const g = this.game;
    for (const h of g.hands) {
      // escaping the enemy's hold: yank the hand away at 1.5 m/s
      if (h.grabbedBy) {
        const e = h.grabbedBy;
        if (h.speed >= ENEMY.grabEscapeV || !e.alive || e.state !== 'hold') {
          if (e.state === 'hold') { e.state = 'strike'; e.toRecover(0.2); enemyHit(e.g, { posture: 15 }); this.log('escape', { id: e.id, hand: h.side }); g.sfx.whoosh(h.pos, 2); }
          h.grabbedBy = null;
        }
        continue;
      }
      if (h.enemyGrip) {
        const gr = h.enemyGrip, e = gr.e;
        gr.t += dt;
        if (!e.alive || e.state !== 'broken' || (h.shape !== 'fist' && h.grabStrength < 0.5)) { h.enemyGrip = null; continue; }
        if (gr.t > 0.06 && h.speed >= ENEMY.throwV) {
          h.enemyGrip = null;
          e.g.hp = Math.max(0, e.g.hp - ENEMY.throwHp);
          this.stats.throws++;
          this.log('throw-enemy', { id: e.id, hand: h.side, enemyHp: e.g.hp });
          g.hitstop.trigger('heavy');
          g.haptics.play(h.idx, 'fist');
          g.sfx.collapse(e.pos.clone().setY(1));
          e.rig.crackAll(0.5);
          if (e.g.hp <= 0) this.kill(e, h.vel.clone().normalize(), e.pos.clone().setY(1));
          else e.thrownBy(h.vel);
        }
        continue;
      }
      // grip: a closing hand on a broken enemy's wrist / forearm / collar
      if (!h.tracked || h.holding || !(h.shape === 'fist' || h.grip)) continue;
      if (!(h.gripChanged || h.shapeChanged)) continue;
      for (const e of this.enemies) {
        if (!e.alive || e.state !== 'broken') continue;
        const P = e.rig.parts;
        const targets = [[P.foreL.wa, P.handL.wb], [P.foreR.wa, P.handR.wb], [P.torso.wb, P.torso.wb]];
        if (targets.some(([a, b]) => segSeg(arr(h.pos), arr(h.pos), arr(a), arr(b)).d < 0.13)) {
          h.enemyGrip = { e, t: 0 };
          this.log('grip', { id: e.id, hand: h.side });
          g.haptics.play(h.idx, 'grab'); g.sfx.grab(h.pos);
          break;
        }
      }
    }
  }

  // ---------- things ----------
  itemFrame(it, dt, gdt) {
    const g = this.game;
    if (!it.alive) return;
    if (it.state === 'held') {
      const main = it.hands[0];
      if (!main) { it.state = 'flying'; return; }
      if (it.follow(dt, main) === 'drop') this.drop(main, 'slipped');
      it.sync();
      return;
    }
    const ev = it.physics(gdt, g.clock);
    if (ev === 'shatter') { this.shatterCup(it); return; }
    if (ev === 'land') {
      if (it.type === 'kettle') {
        g.sfx.thud(it.pos);
        for (const e of this.enemies) if (e.alive && e.pos.distanceTo(it.pos) < 2.5) e.lookAtPoint(it.pos, 0.3);
        this.log('kettle-land');
      }
      it.landedAt = g.clock;
    }
    if (it.state === 'flying') this.flying(it, dt);
    // things out of reach go home (5 s), pebbles linger then go
    if (it.state === 'ground' || (it.state === 'flying' && it.age > 6)) {
      const far = Math.hypot(it.pos.x, it.pos.z) > ITEMS.reach;
      if (far || it.state === 'flying') it.outside += dt; else it.outside = 0;
      if (it.outside > ITEMS.restore) {
        if (it.type === 'pebble') { it.remove(); }
        else { g.fx.sparks.burst(it.pos, 12, 0.4, new THREE.Color(0x55668e)); it.goHome(); g.fx.sparks.burst(it.pos, 12, 0.4, new THREE.Color(0x55668e)); }
      }
    }
    it.sync();
  }

  flying(it, dt) {
    const g = this.game;
    const speed = it.vel.length();
    // an enemy's pebble: the player's body, a deflecting hand, a shield, or a catch
    if (it.owner === 'enemy') {
      for (const h of g.hands) {
        if (!h.tracked || h.disabled > 0) continue;
        const dist = segSeg(arr(it.prevPos), arr(it.pos), arr(h.pos), arr(h.pos)).d;
        if (h.holding?.type === 'zabuton' && it.pos.distanceTo(h.holding.pos) < 0.3) { playerPosture(g.pg, PLAYER.blockCost.zabuton); it.vel.multiplyScalar(-0.2); it.owner = 'player'; this.log('block', { hand: h.side, with: 'zabuton', pebble: true }); g.sfx.block(it.pos); g.haptics.play(h.idx, 'block'); return; }
        const deflector = (h.shape === 'open' && blowKind(h.plain()) === 'knife') || h.holding?.type === 'bokken';
        const dd = h.holding?.type === 'bokken' ? segSeg(arr(it.prevPos), arr(it.pos), ...h.holding.blade().map(arr)).d : dist;
        if (deflector && h.speed >= 1.5 && dd < it.r + 0.07) {
          it.owner = 'player'; it.vel.reflect(h.vel.clone().normalize()).multiplyScalar(0.6).add(h.vel.clone().multiplyScalar(0.5)).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0.5, 0));
          it.thrownAt = g.clock; it.hitSet.clear();
          this.log('deflect', { hand: h.side }); g.sfx.clash(it.pos); g.haptics.play(h.idx, 'knife'); g.fx.sparks.burst(it.pos, 10, 1);
          return;
        }
        // catch: the hand closes on it (within 2.5× its radius) around the moment of contact (±0.15 s)
        const catchR = it.r * ITEMS.catchScale + PLAYER.handR;
        if (dist <= catchR && !h.holding) {
          const recent = g.clock - h.gripStart <= ITEMS.catchWindow + 1e-6 && h.grip;
          if (recent) { this.catchPebble(it, h); return; }
          if (!it.near) it.near = { h, t: g.clock };
        }
        if (it.near && it.near.h === h && h.grip && h.gripChanged && g.clock - it.near.t <= ITEMS.catchWindow && dist <= catchR * 2) { this.catchPebble(it, h); return; }
      }
      const where = bodyContact(playerBody(arr(g.head.pos)), arr(it.prevPos), arr(it.pos), it.r);
      if (where) {
        it.owner = 'player'; it.vel.multiplyScalar(-0.15); it.state = 'flying';
        this.hurt(null, it.pos.clone(), 1, 'pebble-' + where);
      }
      return;
    }
    // the player's throw: enemies
    if (speed < 2) return;
    for (const e of this.enemies) {
      if (!e.alive || it.hitSet.has(e) || e.state === 'thrown') continue;
      let hitPart = null;
      for (const p of e.rig.partList) {
        const d = segSeg(arr(it.prevPos), arr(it.pos), arr(p.wa), arr(p.wb)).d;
        if (d <= p.r + it.r) { hitPart = p; break; }
      }
      if (!hitPart) continue;
      it.hitSet.add(e);
      // seen and slow enough: the enemy swats it away
      if (e.sightAngle(it.pos) <= ENEMY.sightAngle && speed < 6 && e.blind <= 0 && e.state !== 'broken' && this.rng() < e.cfg.block) {
        enemyHit(e.g, { posture: 10 });
        e.guard(it.pos);
        it.vel.multiplyScalar(-0.3).add(new THREE.Vector3((Math.random() - 0.5) * 2, 1, 0));
        this.log('swatted', { id: e.id, item: it.type });
        g.sfx.block(it.pos);
        if (it.type === 'teacup') this.shatterCup(it);
        return;
      }
      const spec = THROWN[it.type];
      let hp = spec.hp;
      const fresh = it.type === 'pebble' && g.time.gameTime - (it.caughtGame ?? -99) <= THROWN.pebble.fresh;
      if (fresh) hp = THROWN.pebble.freshHp;
      if (it.type === 'bokken') hp = THROWN.bokken.hp;
      const res = enemyHit(e.g, { hp, posture: spec.posture });
      if (spec.blind && (hitPart.kind === 'head' || it.type === 'zabuton')) e.blind = spec.blind;
      if (it.type === 'pebble' && it.caught) this.stats.throwbacks++;
      this.stats.hits++;
      this.log('hit', { id: e.id, kind: 'throw:' + it.type, part: hitPart.name, hp: res.hp, enemyHp: +e.g.hp.toFixed(2), fresh, blind: e.blind > 0, throwback: !!it.caught });
      g.sfx.hit(it.type === 'kettle' ? 'kettle' : 'fist', it.pos, Math.min(1, speed / 8));
      g.fx.sparks.burst(it.pos, 14, 1.2);
      g.hitstop.trigger(res.died ? 'heavy' : 'weak');
      if (hp > 0) { e.rig.setCrack(hitPart.name, Math.min(1, hitPart.crack + 0.4)); g.sfx.kintsugi(it.pos); }
      if (res.died) this.kill(e, it.vel.clone().normalize(), it.pos.clone());
      if (it.type === 'teacup') { this.shatterCup(it); return; }
      it.vel.multiplyScalar(-0.25); it.vel.y = Math.abs(it.vel.y) + 0.5;
      return;
    }
  }

  catchPebble(it, h) {
    const g = this.game;
    it.owner = 'player'; it.caught = true; it.caughtGame = g.time.gameTime;
    it.grab(h, g.clock); it.near = null;
    this.log('catch', { hand: h.side });
    g.haptics.play(h.idx, 'catch'); g.sfx.catchBell(h.pos); g.feelAlt(h.idx);
    g.fx.sparks.burst(h.pos, 10, 0.6);
    g.time.poke();
  }

  shatterCup(it) {
    const g = this.game;
    g.sfx.shatterCup(it.pos);
    g.fx.sparks.burst(it.pos, 24, 1.2);
    this.log('cup-break');
    for (const h of it.hands) h.holding = null;
    it.remove();
  }

  // a gold ring shows what an empty hand would pick up (bright when close enough to grab)
  grabMarks() {
    const g = this.game;
    this.marks ||= g.hands.map(() => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 4, 20), new THREE.MeshBasicMaterial({ color: 0xffb627, transparent: true, opacity: 0, depthTest: false, fog: false, toneMapped: false }));
      m.visible = false; m.renderOrder = 997; g.scene.add(m); return m;
    });
    g.hands.forEach((h, i) => {
      const m = this.marks[i];
      let best = null;
      if (h.tracked && !h.holding && h.source !== 'desktop') {
        for (const it of this.items) {
          if (!it.alive || it.owner === 'enemy' || (it.state === 'held' && it.type !== 'bokken')) continue;
          for (const gp of it.gripPoints()) { const d = gp.distanceTo(h.pos); if (d < 0.35 && (!best || d < best.d)) best = { d, gp }; }
        }
      }
      m.visible = !!best;
      if (best) {
        m.position.copy(best.gp); m.lookAt(g.head.pos);
        const near = best.d <= ITEMS.grabDist + 0.02;
        m.material.opacity = near ? 1 : 0.35; m.scale.setScalar(near ? 1 : 1.25);
      }
    });
  }

  // ---------- grabbing and throwing (called from the input stage) ----------
  handGrab(h, now) {
    const g = this.game;
    if (h.holding || !h.tracked || h.disabled > 0) return null;
    let best = null;
    for (const it of this.items) {
      if (!it.alive || it.owner === 'enemy') continue;
      if (it.state === 'held' && !(it.type === 'bokken' && it.hands.length === 1 && it.hands[0] !== h)) continue;
      if (h.shape === 'pinch' && !['teacup', 'pebble'].includes(it.type)) continue;
      for (const gp of it.gripPoints()) {
        const d = gp.distanceTo(h.pos);
        const reach = ITEMS.grabDist + (it.type === 'zabuton' ? 0.15 : it.type === 'kettle' ? 0.04 : 0);
        if (d <= reach && (!best || d < best.d)) best = { it, d };
      }
    }
    if (!best) return null;
    best.it.grab(h, now);
    if (best.it.type === 'pebble') best.it.caughtGame = g.time.gameTime - 99;
    this.log('grab', { hand: h.side, item: best.it.type, two: best.it.hands.length > 1 });
    g.haptics.play(h.idx, 'grab'); g.sfx.grab(h.pos);
    g.haptics.holding[h.idx] = true;
    return best.it;
  }

  handRelease(h, now, velOverride = null) {
    const g = this.game;
    const it = h.holding;
    if (!it) return;
    const last = it.release(h);
    g.haptics.holding[h.idx] = false;
    if (!last) return;
    let v = velOverride ? velOverride.clone() : h.throwVelocity(now);
    if (it.type === 'kettle') v.multiplyScalar(1 / (1 + 0.27 * it.mass));
    // aim assist: an enemy within 12° gets the throw bent up to 6° toward its chest
    if (v.length() > 2) {
      const dir = v.clone().normalize();
      let best = null;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const to = e.rig.toWorld(e.rig.j.chest, V()).sub(it.pos).normalize();
        const ang = Math.acos(Math.max(-1, Math.min(1, to.dot(dir)))) * 180 / Math.PI;
        if (ang <= ITEMS.aimAssist && (!best || ang < best.ang)) best = { to, ang };
      }
      if (best) {
        const k = Math.min(1, ITEMS.aimMax / best.ang);
        const nd = dir.clone().lerp(best.to, k).normalize();
        v.copy(nd.multiplyScalar(v.length()));
      }
    }
    it.throwFrom(v, now);
    if (it.type === 'pebble') { it.owner = 'player'; }
    this.log(v.length() > 2 ? 'throw' : 'release', { hand: h.side, item: it.type, v: +v.length().toFixed(2) });
    if (v.length() > 2) g.sfx.whoosh(it.pos, Math.min(4, v.length() / 2));
    g.time.poke();
  }

  drop(h, why, vel = new THREE.Vector3(0, 0, 0)) {
    const it = h.holding;
    if (!it) return;
    for (const hh of it.hands.slice()) { it.release(hh); this.game.haptics.holding[hh.idx] = false; }
    it.throwFrom(vel, this.game.clock);
    this.log(why, { hand: h.side, item: it.type });
  }

  // PC: E picks up what you look at (or the nearest thing), releasing E throws along the view (charge → speed)
  deskGrab() {
    const g = this.game, h = g.hands[1];
    if (h.holding) return null;
    let best = null;
    for (const it of this.items) {
      if (!it.alive || it.state === 'held' || it.owner === 'enemy') continue;
      const to = V().subVectors(it.pos, g.head.pos); const d = to.length();
      const ang = Math.acos(Math.max(-1, Math.min(1, to.normalize().dot(g.head.fwd)))) * 180 / Math.PI;
      const score = ang + d * 10;
      if ((ang < 30 && d < 2.5) || d < 1.3) if (!best || score < best.score) best = { it, score };
    }
    if (!best) return null;
    best.it.grab(h, g.clock);
    this.log('grab', { hand: 'right', item: best.it.type, desk: true });
    g.sfx.grab(h.pos); g.haptics.holding[1] = true;
    return best.it;
  }
  deskThrow(charge) {
    const g = this.game, h = g.hands[1];
    if (!h.holding) return;
    const sp = 4 + 5 * Math.min(1, charge / 0.6);
    const v = g.head.fwd.clone().multiplyScalar(sp).add(new THREE.Vector3(0, 0.6, 0));
    h.holding.pos.copy(g.head.pos).addScaledVector(g.head.fwd, 0.35).add(new THREE.Vector3(0.1, -0.1, 0));
    h.holding.prevPos.copy(h.holding.pos);
    this.handRelease(h, g.clock, v);
  }
  deskCatch() {
    const g = this.game, h = g.hands[1];
    if (h.holding) return false;
    for (const it of this.items) {
      if (it.owner !== 'enemy' || it.state !== 'flying') continue;
      const to = V().subVectors(it.pos, g.head.pos); const d = to.length();
      const ang = Math.acos(Math.max(-1, Math.min(1, to.normalize().dot(g.head.fwd)))) * 180 / Math.PI;
      if (ang <= 8 && d < 2.5) { this.catchPebble(it, h); return true; }
    }
    return false;
  }
}

function densify(pts, n) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const k = Math.max(1, Math.round(n / (pts.length - 1)));
    for (let j = 0; j < k; j++) out.push(pts[i].clone().lerp(pts[i + 1], j / k));
  }
  out.push(pts[pts.length - 1].clone());
  return out;
}

export { sat };
