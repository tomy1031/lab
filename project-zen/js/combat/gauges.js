// js/combat/gauges.js — DESIGN §4.3: body (割れ / 気) and posture (体勢) for enemies and the player. Pure.
import { ENEMY, ENEMY_KINDS, PLAYER } from '../config.js';

export function enemyGauge(kind) {
  const k = ENEMY_KINDS[kind];
  return { hp: k.hp, hpMax: k.hp, posture: k.posture, postureMax: k.posture, regen: k.regen, sinceHit: 99, broken: 0 };
}

// apply damage to an enemy; returns what happened: { broke, died, hp, posture }
export function enemyHit(g, { hp = 0, posture = 0 }) {
  const mult = g.broken > 0 ? ENEMY.brokenMult : 1;
  const dHp = hp * mult;
  g.hp = Math.max(0, g.hp - dHp);
  g.sinceHit = 0;
  let broke = false;
  if (g.broken <= 0) {
    g.posture = Math.max(0, g.posture - posture);
    if (g.posture <= 0) { g.broken = ENEMY.brokenTime; broke = true; }
  }
  return { broke, died: g.hp <= 0, hp: dHp, posture };
}

export function enemyTick(g, gdt) {
  g.sinceHit += gdt;
  if (g.broken > 0) {
    g.broken -= gdt;
    if (g.broken <= 0) { g.broken = 0; g.posture = g.postureMax * ENEMY.brokenBack; return 'recovered'; }
    return null;
  }
  if (g.sinceHit >= ENEMY.regenDelay) g.posture = Math.min(g.postureMax, g.posture + g.regen * gdt);
  return null;
}

export function playerGauge() {
  return { ki: PLAYER.ki, kiMax: PLAYER.ki, cracked: [], posture: PLAYER.posture, sinceHurt: 99, broken: 0 };
}

// lose ki (beads); returns true when the player is out
export function playerHurt(p, ki = 1, noDamage = false) {
  p.sinceHurt = 0;
  if (noDamage) return false;
  for (let i = 0; i < ki && p.ki > 0; i++) { p.ki--; p.cracked.push(p.ki); }
  return p.ki <= 0;
}

// posture cost of a block; returns true when this broke the player's stance
export function playerPosture(p, cost) {
  p.sinceHurt = 0;
  if (p.broken > 0) return false;
  p.posture = Math.max(0, p.posture - cost);
  if (p.posture <= 0) { p.broken = PLAYER.brokenTime; return true; }
  return false;
}

// gdt for regeneration (game time), dt for the broken timer (real time)
export function playerTick(p, dt, gdt) {
  p.sinceHurt += gdt;
  if (p.broken > 0) {
    p.broken -= dt;
    if (p.broken <= 0) { p.broken = 0; p.posture = PLAYER.brokenBack; return 'recovered'; }
    return null;
  }
  if (p.sinceHurt >= PLAYER.postureRegenDelay) p.posture = Math.min(PLAYER.posture, p.posture + PLAYER.postureRegen * gdt);
  return null;
}
