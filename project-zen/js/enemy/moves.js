// js/enemy/moves.js — the enemy's techniques (DESIGN §4.1): which band they aim at, where the striking hand
// is drawn back to (local to the enemy, +Z toward the player), and the line the blow travels in the world.
import * as THREE from 'three';

// bands: high (head ±0.2), mid (0.2..0.55 below the head), low
export const MOVES = {
  jodan:    { name: '上段突き', band: 'high', chamber: (s) => [0.24 * s, 1.36, -0.12] },
  chudan:   { name: '中段突き', band: 'mid', chamber: (s) => [0.24 * s, 1.22, -0.12] },
  yokonagi: { name: '横薙ぎ', band: 'high', chamber: (s) => [0.62 * s, 1.55, 0.05] },
  oroshi:   { name: '打ち下ろし', band: 'high', chamber: (s) => [0.12 * s, 1.98, 0.02] },
  tsukami:  { name: 'つかみ', band: 'mid', chamber: (s) => [0.22 * s, 1.15, 0.0] },
  tsubute:  { name: '礫', band: 'mid', chamber: (s) => [0.3 * s, 1.75, -0.35] },
};

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// plan the blow in world space. head: player's head (world); hand: the player's hand to grab (world)
//   returns { start, aim, end }: the tip goes start → end; aim is the point it is meant to pass (for the line)
export function planBlow(id, { start, head, hand, right, toward, armed }) {
  const aim = new THREE.Vector3(), end = new THREE.Vector3();
  const over = armed ? 0.35 : 0.25;
  switch (id) {
    case 'jodan': aim.copy(head); break;
    case 'chudan': aim.copy(head).add(new THREE.Vector3(0, -0.35, 0)); break;
    case 'tsukami': aim.copy(hand || head); break;
    case 'yokonagi': {
      // a horizontal sweep through the head height, from the striking side across
      aim.copy(head);
      const side = right.clone().multiplyScalar(Math.sign(start.clone().sub(head).dot(right)) || 1);
      const s = head.clone().addScaledVector(side, 0.65).addScaledVector(toward, 0.1);
      const e = head.clone().addScaledVector(side, -0.7).addScaledVector(toward, -0.05);
      return { start: s.setY(head.y), aim, end: e.setY(head.y), sweep: true, from: start.clone() };
    }
    case 'oroshi': {
      aim.copy(head);
      const s = head.clone().add(new THREE.Vector3(0, 0.55, 0)).addScaledVector(toward, 0.12);
      const e = head.clone().add(new THREE.Vector3(0, -0.6, 0)).addScaledVector(toward, -0.05);
      return { start: s, aim, end: e, sweep: true, from: start.clone() };
    }
    default: aim.copy(head);
  }
  const dir = aim.clone().sub(start).normalize();
  end.copy(aim).addScaledVector(dir, over);
  return { start: start.clone(), aim, end };
}

export { v3 };
