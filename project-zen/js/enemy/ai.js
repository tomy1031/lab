// js/enemy/ai.js — one 器 with its state machine (DESIGN §4.5):
//   enter → approach (measure the distance, circle) → windup (the tell: vermilion line, rising hum) → strike → recover (the opening)
//   plus broken (崩れ), thrown (投げ), dead (割れてほどける). It reads the player's guard (which bands are open),
//   their gaze (attacks from where they are not looking) and their habits (the same defence twice → switch hands / feint).
import * as THREE from 'three';
import { ENEMY, ENEMY_KINDS } from '../config.js';
import { enemyGauge, enemyTick } from '../combat/gauges.js';
import { Vessel } from './rig.js';
import { MOVES, planBlow, v3 } from './moves.js';

const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
const smooth = (k) => k * k * (3 - 2 * k);
const UP = new THREE.Vector3(0, 1, 0);

let nextId = 1;

export class Enemy {
  constructor(scene, { kind = 'montei', armed = false, stage, angle = 0, dist = 3.2, seed = 1, rng }) {
    this.id = nextId++;
    this.kind = kind; this.cfg = ENEMY_KINDS[kind]; this.stage = stage; this.rng = rng;
    this.armed = armed; this.thrower = kind === 'thrower';
    this.g = enemyGauge(kind);
    this.rig = new Vessel(scene, { seed: seed + this.id, armed, kind });
    this.pos = new THREE.Vector3(Math.sin(angle) * dist, 0, -Math.cos(angle) * dist);
    this.yaw = 0;
    this.state = 'enter'; this.t = 0;
    this.wait = stage.wait[0] * 0.6 + 0.4;
    this.token = false; this.unseen = 0; this.seen = false;
    this.circleDir = rng() < 0.5 ? -1 : 1;
    this.move = null;
    this.history = [];
    this.afterParry = 99; this.blind = 0; this.guardT = 0; this.guardHand = 'L'; this.guardPoint = new THREE.Vector3();
    this.look = null;
    this.step = 0; this.stepNow = 0;
    this.phase = 1; this.combo = 0;
    this.thrown = null; this.grip = null;
    this.flow = new THREE.Vector3();   // a parried arm drifts this way
    this.removed = false;
    this.rig.group.position.copy(this.pos);
    this.faceToward(new THREE.Vector3(0, 1.6, 0), 1);
  }

  get alive() { return this.state !== 'dead'; }
  get busy() { return this.state === 'windup' || this.state === 'strike' || this.state === 'recover' || this.state === 'hold'; }
  get kindName() { return this.cfg.name; }

  faceToward(p, k = 1) {
    const want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
    let d = want - this.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    this.yaw += d * k;
  }
  forward(out = new THREE.Vector3()) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  right(out = new THREE.Vector3()) { return out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); }

  // the angle (deg) between where this enemy looks and a world point
  sightAngle(p) {
    const head = this.rig.toWorld(this.rig.j.head, tmp2);
    const look = this.look ? this.look.dir : this.forward(new THREE.Vector3());
    const d = tmp.subVectors(p, head).setY(0).normalize();
    return (Math.acos(Math.max(-1, Math.min(1, d.dot(look.clone().setY(0).normalize())))) * 180) / Math.PI;
  }

  windupTime() {
    let w = this.stage.windup;
    if (this.kind === 'shihan' && this.phase >= 3 && this.stage.windupLast) w = this.stage.windupLast;
    if (this.thrower) w = this.cfg.windup;
    return w * (this.stage.rescue ? 1.15 : 1);
  }
  recoverTime() { return this.cfg.recover; }

  // choose a technique: open bands weigh more (構え読み); learning switches hands or feints
  chooseMove(ctx) {
    if (this.thrower) return { id: 'tsubute', side: 1 };
    const st = this.stage, rng = this.rng;
    let ids = st.moves.slice();
    if (st.forceMove) ids = [st.forceMove];
    const open = ctx.player.openBands;   // { high: bool, mid: bool }
    const weights = ids.map((id) => (open[MOVES[id].band] ? st.read : 1));
    const id = rng.weighted(ids, weights);
    let side = rng() < 0.5 ? -1 : 1;
    if (this.armed) side = 1;
    let feint = st.feint > 0 && rng() < st.feint && !st.forceMove;
    // 同じ手は通じない: the last two blows were stopped the same way
    const h = this.history;
    if (h.length >= 2 && h[0].key === h[1].key) {
      if (st.feint > 0 && (this.kind === 'shihandai' || this.kind === 'shihan')) feint = true;
      else side = h[0].side ? -h[0].side : -side;
      this.history.length = 0;
    }
    return { id, side, feint };
  }

  startWindup(ctx) {
    const choice = this.chooseMove(ctx);
    this.beginMove(choice, ctx, this.windupTime());
    ctx.events.push({ type: 'windup', e: this });
  }

  beginMove(choice, ctx, windup) {
    const m = MOVES[choice.id];
    this.move = {
      id: choice.id, name: m.name, band: m.band, side: choice.side, feint: choice.feint, feinted: false,
      windup, t: 0, chamberL: v3(m.chamber(choice.side)), plan: null, tipPrev: new THREE.Vector3(), tip: new THREE.Vector3(),
      minHead: 99, done: false, contact: null, sp: 0, grabHandIdx: null, first: true,
    };
    // where the blow will go is read now (fixed at the start of the windup)
    this.planMove(ctx);
    this.state = 'windup'; this.t = 0;
    const d = tmp.subVectors(ctx.player.head, this.pos).setY(0).length();
    const reach = this.armed ? 1.45 : 0.85;
    this.step = this.thrower ? 0 : Math.max(0, Math.min(0.9, d - reach));
  }

  planMove(ctx) {
    const mv = this.move;
    this.rig.group.updateMatrixWorld(true);
    const chamberW = this.rig.toWorld(mv.chamberL, new THREE.Vector3());
    if (this.armed) chamberW.add(new THREE.Vector3(0, ENEMY.sword * 0.9, 0)).addScaledVector(this.forward(new THREE.Vector3()), -0.25);
    const hands = ctx.player.hands;
    let hand = null;
    if (mv.id === 'tsukami') {
      // the wrist nearer to this enemy
      let best = 1e9;
      hands.forEach((h, i) => { if (h.tracked) { const d = h.pos.distanceTo(this.pos); if (d < best) { best = d; hand = h.pos.clone(); mv.grabHandIdx = i; } } });
    }
    if (mv.id === 'tsubute') {
      const target = ctx.player.head.clone().add(new THREE.Vector3(0, -0.25, 0));
      mv.plan = { start: chamberW, aim: target, end: target, arc: ballistic(chamberW, target, 9) };
      return;
    }
    mv.plan = planBlow(mv.id, { start: chamberW, head: ctx.player.head.clone(), hand, right: this.right(new THREE.Vector3()), toward: this.forward(new THREE.Vector3()), armed: this.armed });
    mv.path = mv.plan.sweep ? [chamberW, mv.plan.start, mv.plan.end] : [mv.plan.start, mv.plan.end];
  }

  // the tip's position along the strike (k 0..1)
  tipAt(k, out) {
    const p = this.move.path;
    if (p.length === 2) return out.copy(p[0]).lerp(p[1], k);
    // sweep: a quick draw to the start (first 30%), then across
    if (k < 0.3) return out.copy(p[0]).lerp(p[1], k / 0.3);
    return out.copy(p[1]).lerp(p[2], (k - 0.3) / 0.7);
  }

  // is the parry window open now?
  inParryWindow() {
    const mv = this.move;
    if (!mv) return false;
    const pre = Math.max(0, this.stage.parry + (this.stage.rescue ? 0.08 : 0) - ENEMY.strikeTime);
    if (this.state === 'windup') return mv.t >= mv.windup - pre && !mv.feint;
    return this.state === 'strike';
  }

  // the threat this frame for the defence checks (world)
  blow() {
    if (!this.move || (this.state !== 'strike' && this.state !== 'windup') || this.thrower) return null;
    const mv = this.move, P = this.rig.parts, s = this.move.side > 0 ? 'R' : 'L';
    const a = mv.plan.path ? mv.plan.path[mv.plan.path.length - 2] : mv.plan.start;
    return {
      e: this, prev: mv.tipPrev, cur: mv.tip, lineA: mv.plan.sweep ? mv.plan.start : a, lineB: mv.plan.end,
      forearm: [P['fore' + s].wa, P['hand' + s].wb], r: ENEMY.tipR, inParryWindow: this.inParryWindow(), striking: this.state === 'strike',
      armed: this.armed, sword: this.rig.swordWorld,
    };
  }

  noteDefense(type, handIdx, dir) {
    this.history.unshift({ key: `${type}:${handIdx}:${dir}`, side: this.move?.side });
    if (this.history.length > 2) this.history.length = 2;
  }

  // ---------- reactions ----------
  parried(dirWorld) {
    this.afterParry = 0;
    this.flow.copy(dirWorld).setY(0).normalize().multiplyScalar(0.35);
    this.toRecover(ENEMY.parryRecoverPlus);
  }
  blocked() { this.toRecover(0); }
  toRecover(extra) {
    if (this.state !== 'strike' && this.state !== 'windup') return;
    this.state = 'recover'; this.t = 0; this.recoverLen = this.recoverTime() + extra;
    this.move.done = true;
    if (this.kind === 'shihan' && this.phase >= 3 && this.combo > 0) this.recoverLen = Math.min(this.recoverLen, 0.15);
  }
  guard(handPos) {
    this.guardT = 0.28;
    const loc = this.rig.toLocal(handPos, new THREE.Vector3());
    this.guardHand = loc.x < 0 ? 'L' : 'R';
    this.guardPoint.copy(loc).lerp(new THREE.Vector3(loc.x * 0.5, 1.4, 0.25), 0.4);
  }
  // the player's palm pushes the enemy back
  push(dirWorld, dist) { this.pushV = (this.pushV || new THREE.Vector3()).copy(dirWorld).setY(0).normalize().multiplyScalar(dist / 0.2); this.pushT = 0.2; }
  thrownBy(dirWorld) {
    this.state = 'thrown'; this.t = 0; this.token = false;
    const d = dirWorld.clone().setY(0); if (d.lengthSq() < 1e-6) d.copy(this.pos).setY(0); d.normalize();
    this.thrown = { from: this.pos.clone(), to: this.pos.clone().addScaledVector(d, ENEMY.throwDist), dir: d, hitOthers: new Set() };
    this.thrown.to.x = Math.max(-3.4, Math.min(3.4, this.thrown.to.x)); this.thrown.to.z = Math.max(-3.4, Math.min(3.4, this.thrown.to.z));
    this.g.broken = 0; this.g.posture = this.g.postureMax * ENEMY.brokenBack;
    this.move = null;
  }
  die(dirWorld) {
    this.state = 'dead'; this.t = 0; this.token = false;
    this.rig.shatter(dirWorld || this.forward(new THREE.Vector3()).negate());
  }
  lookAtPoint(p, sec = 0.3) { this.look = { dir: tmp.subVectors(p, this.pos).setY(0).normalize().clone(), t: sec }; }

  // ---------- per frame (game time) ----------
  update(gdt, ctx) {
    const st = this.state;
    if (st === 'dead') { if (this.rig.updateDebris(gdt, ctx.sparks)) this.removed = true; return; }
    const slow = this.g.hp <= 1 && this.g.hpMax > 1 ? ENEMY.lastHpSlow : 1;
    const g = gdt * slow;
    this.t += g;
    this.afterParry += g;
    if (this.blind > 0) this.blind -= g;
    if (this.guardT > 0) this.guardT -= g;
    if (this.look) { this.look.t -= g; if (this.look.t <= 0) this.look = null; }
    const rec = enemyTick(this.g, g);
    const player = ctx.player;
    const rig = this.rig;

    // 師範: takes up the sword at body 5, combos at body 2
    if (this.kind === 'shihan') {
      if (this.phase === 1 && this.g.hp <= 5) { this.phase = 2; this.armed = true; rig.sword.visible = true; ctx.events.push({ type: 'arm', e: this }); }
      if (this.phase === 2 && this.g.hp <= 2) { this.phase = 3; ctx.events.push({ type: 'phase3', e: this }); }
    }

    if (this.g.broken > 0 && st !== 'broken' && st !== 'thrown') {
      this.state = 'broken'; this.t = 0; this.move = null; this.token = false; this.grip = null;
      ctx.events.push({ type: 'broken', e: this });
    }
    if (this.state === 'broken' && this.g.broken <= 0) { this.state = 'approach'; this.t = 0; this.wait = 0.6; }

    // palm push
    if (this.pushT > 0) { this.pushT -= g; this.pos.addScaledVector(this.pushV, g); }

    const toP = tmp.subVectors(player.head, this.pos).setY(0);
    const dist = toP.length();
    const dirP = toP.clone().normalize();
    let pref = this.armed ? ENEMY.prefDistArmed : ENEMY.prefDist;
    if (this.thrower) pref = 4.0;
    if (player.holding === 'bokken' && !this.armed && !this.thrower) pref += ENEMY.bokkenExtra;
    if (player.idleFor >= ENEMY.idleTrigger) pref -= ENEMY.idleCloser;

    // default pose targets (guard)
    const guardL = new THREE.Vector3(-0.15, 1.3, 0.3), guardR = new THREE.Vector3(0.15, 1.3, 0.3);
    let hL = guardL, hR = guardR;
    let lean = 0, crouch = 0.15;
    rig.swordDir.set(0, 0.55, 1).normalize();
    rig.setDim(0);

    switch (this.state) {
      case 'enter':
      case 'approach': {
        // walk to the preferred distance, slowly circling (15°/s), keep apart from the others
        const err = dist - pref;
        const walk = ENEMY.walk * g;
        if (Math.abs(err) > 0.05) this.pos.addScaledVector(dirP, Math.sign(err) * Math.min(Math.abs(err), walk));
        if (this.state === 'approach' && !this.thrower) {
          const ang = (ENEMY.circle * Math.PI / 180) * g * this.circleDir;
          const rel = tmp2.subVectors(this.pos, player.head).setY(0);
          rel.applyAxisAngle(UP, ang);
          this.pos.set(player.head.x + rel.x, 0, player.head.z + rel.z);
          if (this.rng() < g * 0.15) this.circleDir *= -1;
        }
        for (const o of ctx.enemies) {
          if (o === this || !o.alive) continue;
          const d = tmp2.subVectors(this.pos, o.pos).setY(0); const l = d.length();
          if (l < 0.9 && l > 1e-4) this.pos.addScaledVector(d.normalize(), (0.9 - l) * Math.min(1, 4 * g));
        }
        if (this.state === 'enter' && Math.abs(err) < 0.3) { this.state = 'approach'; this.t = 0; }
        this.wait -= g;
        crouch = 0.15 + Math.sin(this.t * 3) * 0.03;
        break;
      }
      case 'windup': {
        const mv = this.move;
        mv.t += g;
        // フェイント: at 60% the line vanishes and a different band is drawn (0.25 s)
        if (mv.feint && !mv.feinted && mv.t >= mv.windup * ENEMY.feintAt) {
          const ids = this.stage.moves.filter((id) => MOVES[id].band !== MOVES[mv.id].band);
          const id = ids.length ? this.rng.pick(ids) : mv.id;
          this.beginMove({ id, side: -mv.side, feint: false }, ctx, ENEMY.feintSwitch);
          this.move.feinted = true;
          ctx.events.push({ type: 'feint', e: this });
          break;
        }
        const k = smooth(Math.min(1, mv.t / mv.windup));
        const s = mv.side > 0 ? 'R' : 'L';
        const ch = mv.chamberL;
        const tgt = (s === 'R' ? guardR : guardL).clone().lerp(ch, k);
        if (s === 'R') hR = tgt; else hL = tgt;
        lean = -0.25 * k; crouch = 0.15 + 0.15 * k;
        if (this.armed) rig.swordDir.set(0, 0.55, 1).lerp(new THREE.Vector3(0.2 * mv.side, 1, -0.35), k).normalize();
        // the tip waits at the chamber (for the parry checks)
        mv.tipPrev.copy(mv.tip);
        rig.group.updateMatrixWorld(true);
        rig.toWorld(this.armed ? rig.j.haR.clone().addScaledVector(rig.swordDir, ENEMY.sword) : rig.j['ha' + s], mv.tip);
        if (mv.first) { mv.tipPrev.copy(mv.tip); mv.first = false; }
        if (mv.t >= mv.windup) {
          this.state = 'strike'; this.t = 0; mv.sp = 0;
          if (this.thrower) { ctx.events.push({ type: 'throwPebble', e: this, pos: mv.plan.start.clone(), vel: mv.plan.arc.v.clone() }); this.toRecover(0); }
          else { this.tipAt(0, mv.tip); mv.tipPrev.copy(mv.tip); ctx.events.push({ type: 'strike', e: this }); }
        }
        break;
      }
      case 'strike': {
        const mv = this.move;
        mv.sp = Math.min(1, mv.sp + g / ENEMY.strikeTime);
        mv.tipPrev.copy(mv.tip);
        this.tipAt(smooth(mv.sp) * 0.15 + mv.sp * 0.85, mv.tip);
        this.stepNow = this.step * smooth(mv.sp);
        const s = mv.side > 0 ? 'R' : 'L';
        const local = rig.toLocal(mv.tip, new THREE.Vector3());
        if (this.armed) {
          const sh = rig.j.shR;
          const d = local.clone().sub(sh); const L = d.length();
          rig.swordDir.copy(d).normalize();
          hR = sh.clone().addScaledVector(rig.swordDir, Math.max(0.2, Math.min(0.58, L - ENEMY.sword)));
        } else if (s === 'R') hR = local; else hL = local;
        lean = 0.35; crouch = 0.25;
        if (mv.sp >= 1) { ctx.events.push({ type: 'strikeEnd', e: this }); }
        break;
      }
      case 'hold': {   // つかみ: holding the player's wrist
        const mv = this.move;
        const h = ctx.player.hands[mv.grabHandIdx];
        const s = mv.side > 0 ? 'R' : 'L';
        if (h) { const l = rig.toLocal(h.pos, new THREE.Vector3()); if (s === 'R') hR = l; else hL = l; }
        lean = 0.2; crouch = 0.25;
        if (this.t >= ENEMY.grabHold) ctx.events.push({ type: 'holdEnd', e: this });
        break;
      }
      case 'recover': {
        const mv = this.move;
        const k = smooth(Math.min(1, this.t / this.recoverLen));
        this.stepNow = this.step * (1 - k);
        const s = mv && mv.side > 0 ? 'R' : 'L';
        if (mv && mv.tip && !this.thrower) {
          const from = rig.toLocal(mv.tip, new THREE.Vector3()).add(this.flow.clone().multiplyScalar(1 - k));
          const g0 = s === 'R' ? guardR : guardL;
          const p = from.lerp(g0, k);
          if (this.armed) { rig.swordDir.set(0.3 * mv.side, 0.1, 1).normalize().lerp(new THREE.Vector3(0, 0.55, 1), k).normalize(); hR = p; }
          else if (s === 'R') hR = p; else hL = p;
        }
        lean = 0.3 * (1 - k); crouch = 0.25 - 0.1 * k;
        rig.setDim(1 - k * 0.5);
        if (this.t >= this.recoverLen) {
          this.state = 'approach'; this.t = 0; this.stepNow = 0; this.flow.set(0, 0, 0);
          if (this.kind === 'shihan' && this.phase >= 3 && this.combo === 0) { this.combo = 1; this.wait = 0; }
          else {
            this.combo = 0;
            this.token = false;
            const [a, b] = this.thrower ? this.cfg.wait : this.stage.wait;
            this.wait = this.rng.range(a, b) * (player.holding === 'bokken' && !this.armed ? ENEMY.bokkenSlow : 1) * (player.handsDown ? ENEMY.handsDownFaster : 1);
            if (player.idleFor >= ENEMY.idleTrigger) this.wait *= 0.5;
          }
          this.move = null;
        }
        break;
      }
      case 'broken': {
        const w = Math.sin(this.t * 9) * 0.5;
        lean = -0.6; crouch = 0.35 + 0.1 * Math.sin(this.t * 5);
        hL = new THREE.Vector3(-0.32, 1.0 + w * 0.1, 0.05); hR = new THREE.Vector3(0.32, 1.0 - w * 0.1, 0.05);
        rig.sway = w * 0.6;
        rig.setDim(0.6);
        break;
      }
      case 'thrown': {
        const th = this.thrown;
        const fly = 0.45, lie = 0.35, up = ENEMY.getUp;
        if (this.t < fly) {
          const k = smooth(this.t / fly);
          this.pos.lerpVectors(th.from, th.to, k);
          rig.body.rotation.x = -k * Math.PI / 2 * 0.95;
          rig.body.position.y = Math.sin(k * Math.PI) * 0.4;
          for (const o of ctx.enemies) {
            if (o === this || !o.alive || th.hitOthers.has(o)) continue;
            if (o.pos.distanceTo(this.pos) < 0.6) { th.hitOthers.add(o); ctx.events.push({ type: 'splash', e: o, by: this }); }
          }
        } else if (this.t < fly + lie) {
          rig.body.rotation.x = -Math.PI / 2 * 0.95; rig.body.position.y = 0.12;
        } else if (this.t < fly + lie + up) {
          const k = smooth((this.t - fly - lie) / up);
          rig.body.rotation.x = -Math.PI / 2 * 0.95 * (1 - k); rig.body.position.y = 0.12 * (1 - k);
        } else {
          rig.body.rotation.x = 0; rig.body.position.y = 0;
          this.state = 'approach'; this.t = 0; this.wait = 0.8;
        }
        hL = new THREE.Vector3(-0.35, 1.2, 0.1); hR = new THREE.Vector3(0.35, 1.2, 0.1);
        break;
      }
    }

    // parried arm, guard reaction
    if (this.guardT > 0) { if (this.guardHand === 'L') hL = this.guardPoint; else hR = this.guardPoint; }

    this.pos.x = Math.max(-3.5, Math.min(3.5, this.pos.x)); this.pos.z = Math.max(-3.5, Math.min(3.5, this.pos.z));
    if (this.state !== 'thrown') this.faceToward(player.head, Math.min(1, 6 * g));
    // root (with the strike step toward the player)
    const fwd = this.forward(new THREE.Vector3());
    rig.group.position.copy(this.pos).addScaledVector(fwd, this.state === 'strike' || this.state === 'recover' ? this.stepNow : 0);
    rig.group.rotation.y = this.yaw;
    rig.handTarget.L.lerp(hL, Math.min(1, (this.state === 'strike' ? 60 : 14) * g));
    rig.handTarget.R.lerp(hR, Math.min(1, (this.state === 'strike' ? 60 : 14) * g));
    if (this.state === 'strike') { rig.handTarget.L.copy(hL); rig.handTarget.R.copy(hR); }
    rig.lean += (lean - rig.lean) * Math.min(1, 10 * g);
    rig.crouch += (crouch - rig.crouch) * Math.min(1, 10 * g);
    if (this.state !== 'broken') rig.sway *= Math.exp(-6 * g);
    // the head looks at the player (or at a noise)
    const lookW = this.look ? this.look.dir : dirP;
    const lookL = lookW.clone().applyAxisAngle(UP, -this.yaw);
    rig.headLook.lerp(lookL, Math.min(1, 8 * g)).normalize();
    rig.pose(g);
    rig.updateWorld();
    // the posture ring
    const u = rig.enso.material.uniforms;
    u.uFrac.value = this.g.posture / this.g.postureMax;
    u.uGlow.value = this.state === 'broken' ? 0.6 + 0.4 * Math.sin(this.t * 10) : 0;
    rig.enso.visible = this.state !== 'thrown';
  }

  remove() { this.rig.remove(); this.removed = true; }
}

// launch velocity from a to b at speed v (the lower arc); falls back to a 35° lob if out of reach
export function ballistic(a, b, v, g = 9.8) {
  const d = new THREE.Vector3().subVectors(b, a);
  const h = d.y; d.y = 0;
  const x = d.length(); const dir = d.normalize();
  const v2 = v * v, disc = v2 * v2 - g * (g * x * x + 2 * h * v2);
  let ang = 35 * Math.PI / 180;
  if (disc >= 0) ang = Math.atan2(v2 - Math.sqrt(disc), g * x);
  const vel = dir.multiplyScalar(Math.cos(ang) * v); vel.y = Math.sin(ang) * v;
  const pts = [];
  const tt = x / Math.max(0.1, Math.cos(ang) * v);
  for (let i = 0; i <= 16; i++) { const t = (tt * i) / 16; pts.push(new THREE.Vector3(a.x + vel.x * t, a.y + vel.y * t - 0.5 * g * t * t, a.z + vel.z * t)); }
  return { v: vel, pts, t: tt };
}
