// js/combat/defense.js — DESIGN §4.2: block / parry / dodge / graze for one enemy blow. Pure.
import { PLAYER } from '../config.js';
import { segSeg, pointSeg, crossAngle } from './strike.js';

const len = (a) => Math.hypot(a[0], a[1], a[2]);

// The player's body from the head position: a head ball and a torso capsule below it.
export function playerBody(head) {
  return {
    head, headR: PLAYER.headR,
    torsoA: [head[0], head[1] - PLAYER.torso[0], head[2]],
    torsoB: [head[0], head[1] - PLAYER.torso[1], head[2]],
    torsoR: PLAYER.torsoR,
  };
}

// does the blow's tip (moving prev→cur, radius r) touch the body? returns 'head' | 'torso' | null
export function bodyContact(body, prev, cur, r) {
  if (segSeg(prev, cur, body.head, body.head).d <= body.headR + r) return 'head';
  if (segSeg(prev, cur, body.torsoA, body.torsoB).d <= body.torsoR + r) return 'torso';
  return null;
}

// Can this hand (or the item it holds) parry / block the blow?
//   hand: { prev, pos, vel, shape, holding }, blow: { prev, cur, lineA, lineB, forearm:[a,b], r, inParryWindow }
//   brokenPlayer: blocks fail while the player's stance is broken (parries and dodges still work)
export function handDefense(hand, blow, { brokenPlayer = false } = {}) {
  if (!hand || !hand.tracked || hand.disabled) return null;
  const v = len(hand.vel);
  const reachR = PLAYER.handR + blow.r + (hand.holdR || 0);
  // parry: an open hand slaps the attacking forearm / fist sideways, in time
  const openHand = (hand.shape === 'open' || hand.shape === 'none') && !hand.holding;
  if (blow.inParryWindow && (openHand || hand.holding === 'bokken')) {
    const touchArm = segSeg(hand.prev, hand.pos, blow.forearm[0], blow.forearm[1]).d <= PLAYER.handR + 0.06;
    const touchTip = segSeg(hand.prev, hand.pos, blow.prev, blow.cur).d <= reachR + 0.02;
    const lineDir = [blow.lineB[0] - blow.lineA[0], blow.lineB[1] - blow.lineA[1], blow.lineB[2] - blow.lineA[2]];
    const vMin = hand.holding === 'bokken' ? 1.0 : PLAYER.parryV[0];
    if ((touchArm || touchTip) && v >= vMin && v <= PLAYER.parryV[1] && crossAngle(hand.vel, lineDir) >= PLAYER.parryAngle) return { type: 'parry', v };
  }
  // block: a hand (or held item) sits on the attack line where the tip passes, and is not swinging
  const onPath = segSeg(blow.prev, blow.cur, hand.holdA || hand.pos, hand.holdB || hand.pos).d <= reachR;
  const onLine = pointSeg(hand.pos, blow.lineA, blow.lineB).d <= PLAYER.blockDist + (hand.holdR || 0);
  if (onPath && (onLine || hand.holdA) && !brokenPlayer) {
    if (v < PLAYER.blockMaxV || hand.holding) return { type: 'block', v };
    return { type: 'block', v, rough: true };
  }
  return null;
}

// after a blow that never touched: a dodge, or a graze (見切り) when it passed close to the head
export function dodgeKind(minHeadDist) {
  return minHeadDist <= PLAYER.grazeDist ? 'graze' : 'dodge';
}

export function blockCost(hand) {
  const c = PLAYER.blockCost;
  if (hand.holding) return c[hand.holding] ?? 10;
  return c[hand.shape] ?? 10;
}
