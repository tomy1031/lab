// js/game/storyScenes.js — 記憶・塔・桟橋・影の王・結末の場面。せりふは story.data.js、動かすのは cine.js
import * as THREE from 'three';
import { L } from './story.data.js';
import { makeSetProp, glowPillar, glowRing } from './storyProps.js';
import { makeFlame } from '../world/landmarks/common.js';
import { LAKE_LEVEL } from '../world/layout.js';
import { isEn } from '../core/i18n.js';

const PIER_Y = LAKE_LEVEL + 1.15;
/** ときどき粒を出す */
export const drift = (S, kind, at, spread, every, o) => { let t = 0; S.tick((dt) => { t -= dt; if (t <= 0) { t = every; S.fx(kind, [at[0] + (Math.random() - 0.5) * spread[0], at[1] + (Math.random() - 0.5) * spread[1], at[2] + (Math.random() - 0.5) * spread[2]], o); } }); };
const PETAL = { count: 3, speed: 1, life: 4.5 }, FLY = { count: 2, color: 0xd8ff8a, speed: 0.25, life: 2.8 }, WIND = { count: 3, color: 0x9ff2ff, speed: 0.6, life: 2.2 };
const burst = (S, at, c = 0x9ff2ff) => { S.fx('petal', at, { count: 34, speed: 2.6, life: 4 }); S.fx('shard', at, { count: 18, speed: 2, life: 2.4, color: c }); };
/** 光る玉が from から to へ流れる */
function orb(S, from, to, sec, color = [1.7, 2.3, 2.4], r = 0.05) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), fog: false })); m.name = 'glow-orb'; m.userData.own = true; S.add(m, from); let t = 0, e = 0;
  S.tick((dt) => { t += dt; const k = Math.min(1, t / sec), q = k * k * (3 - 2 * k); const p = S.world([from[0] + (to[0] - from[0]) * q + Math.sin(t * 5) * 0.1 * (1 - k), from[1] + (to[1] - from[1]) * q + Math.sin(k * Math.PI) * 0.35, from[2] + (to[2] - from[2]) * q]); m.position.copy(p); if (k >= 1) { if (m.visible) { m.visible = false; S.fx('spark', to, { count: 22, color: 0x9ff2ff, speed: 1.4, life: 1.6 }); S.sfx('sting:seed', 0.4); } return; } e -= dt; if (e <= 0) { e = 0.04; S.ctx.world.fx?.emit?.('spark', p, { count: 2, color: 0x9ff2ff, speed: 0.3, life: 1 }); } });
  return m;
}
/** あかりの玉（森の夜） */
const lanterns = (S, pts, c = 0xffc46a) => { for (const p of pts) { const g = S.ctx.world.art.glow({ color: c, size: 0.9, opacity: 0.7 }); S.add(g, p); } };

// ── 記憶 ──
export const MEMORY_ACTS = {
  mem_awakening: [{
    at: { x: -10, z: 506, yaw: -62 }, time: 17.35, fade: '#fff2cf', fadeIn: 1.2, stand: [0, 0.4, 0], eye: -0.45,
    actors: [{ id: 'mina_kid', at: [0.1, -1.9, 200], face: 'cry', look: [0.6, 0, -1.4], wind: 0.7, eye: 1 }, { id: 'mina', at: [0.9, -2.4, 200], ghost: 0.0, float: true, y: 0.15, pose: 'float', face: 'gentle', hidden: true }],
    build: (S) => drift(S, 'petal', [0, 1.6, -4], [7, 2, 5], 0.6, PETAL),
    beats: [
      { ...L('mem_awakening', 0), shot: { from: [-1.4, 0.85, 0.6], to: [-0.9, 0.9, 0.0], at: 'mina_kid', fov: 40, dur: 5 } },
      { ...L('mem_awakening', 1), look: { mina_kid: 'cam' }, shot: { on: 'mina_kid', d: 1.25, yaw: 12, h: 0.02, side: 0.14, fov: 34 } },
      { ...L('mem_awakening', 2), look: { mina_kid: [-0.6, 0.6, 0] }, shot: { from: [1.5, 1.5, 1.4], to: [1.2, 1.4, 1.0], at: [0, 0.8, -5], fov: 46, dur: 6 } },
      { ...L('mem_awakening', 3), look: { mina_kid: 'cam' }, face: { mina_kid: 'tears' }, shot: { on: 'mina_kid', d: 0.98, yaw: -8, h: -0.02, side: -0.13, fov: 30, push: 0.1 } },
      { ...L('mem_awakening', 4), face: { mina_kid: 'joy' }, pose: { mina_kid: 'cheer' }, sfx: 'sting:seed', do: (S) => { burst(S, [0, 1.2, -2.6]); S.ctx.world.fx?.emit?.('gust', S.world([0, 1, -3]), { count: 12, speed: 4 }); }, shot: { from: [-0.7, 0.75, 0.2], at: 'mina_kid', fov: 44, dur: 4 } },
      { ...L('mem_awakening', 5), pose: { mina_kid: 'reach' }, face: { mina_kid: 'joy' }, do: (S) => orb(S, [0, 0.9, -1.5], [0, 0.95, 0.2], 2.6), shot: { on: 'mina_kid', d: 1.4, yaw: 5, h: 0, side: 0.1, fov: 34, push: 0.1 } },
      { ...L('mem_awakening', 6), show: ['mina'], ghost: { mina: 0.72 }, look: { mina: 'mina_kid', mina_kid: [0, 3, -8] }, face: { mina: 'gentle', mina_kid: 'smile' }, shot: { from: [0.4, 1.25, 0.7], to: [0.45, 1.4, 1.3], at: [0.6, 1.1, -2.2], fov: 40, dur: 8 } },
    ],
  }],
  mem_forge: [{
    at: { x: -33.2, z: 466.4, yaw: -100 }, time: 17.8, fade: '#fff2cf', fadeIn: 1.2, stand: [0, 0.4, 0],
    actors: [{ id: 'gando', at: [-0.95, -2.5, 150], pose: 'folded', face: 'angry', look: 'mina' }, { id: 'mina', at: [0.65, -1.9, 195], pose: 'hold', hold: 'char', face: 'worry', look: 'gando' }],
    build: (S) => { S.add(makeSetProp(S.ctx, 'oven'), [-0.1, 0, -4.0], 180); drift(S, 'smoke', [0.2, 1.9, -4.2], [0.3, 0.2, 0.3], 0.25, { count: 1, speed: 0.7, life: 3, color: 0x3a3436 }); drift(S, 'ember', [-0.1, 1, -3.4], [0.6, 0.3, 0.2], 0.4, { count: 2, speed: 1, life: 1.2 }); },
    beats: [
      { ...L('mem_forge', 0), shot: { from: [0.2, 1.5, 1.1], to: [0.0, 1.45, 0.6], at: [-0.15, 1.25, -2.4], fov: 44, dur: 5 } },
      { ...L('mem_forge', 1), face: { mina: 'shy' }, look: { mina: [0.4, 0.6, -0.6] }, shot: { on: 'mina', d: 1.35, yaw: 10, side: 0.14, h: 0.03, dy: -0.1, fov: 34 } },
      { ...L('mem_forge', 2), face: { gando: 'serious' }, shot: { on: 'gando', d: 1.5, yaw: 14, side: -0.14, fov: 32, push: 0.1 } },
      { ...L('mem_forge', 3), turn: { mina: 182 }, look: { mina: 'cam' }, face: { mina: 'worry' }, shot: { on: 'mina', d: 1.2, yaw: -4, side: 0.1, dy: -0.1, fov: 34, push: 0.1 } },
      { ...L('mem_forge', 4), hold: { mina: null }, pose: { mina: 'heart' }, face: { mina: 'surprised', gando: 'surprised' }, look: { gando: 'cam' }, sfx: 'eat', shot: { from: [0.5, 1.5, 1.6], at: [-0.1, 1.3, -2.4], fov: 42, dur: 5, shake: 0.25 } },
      { ...L('mem_forge', 5), face: { mina: 'laugh', gando: 'laugh' }, pose: { mina: 'pray' }, shot: { on: 'mina', d: 1.1, yaw: 8, side: -0.13, fov: 30, push: 0.12 } },
      { ...L('mem_forge', 6), face: { mina: 'gentle' }, pose: { mina: 'clasp' }, shot: { on: 'mina', d: 0.98, yaw: -8, side: 0.13, fov: 28, push: 0.14 } },
    ],
  }],
  mem_forest: [{
    at: { x: -310, z: 37, yaw: 20 }, time: 21.2, fade: '#eafff0', fadeIn: 1.4, stand: [0, 0.4, 0],
    actors: [{ id: 'mina', at: [0.2, -2.6, 200], pose: 'pray', face: 'sleep', look: null, wind: 1.5 }, { id: 'sera', at: [-2.2, -1.9, 120], pose: 'plain', face: 'surprised', look: 'mina', hidden: true }],
    build: (S) => { drift(S, 'spark', [0, 1.3, -3], [7, 2.4, 5], 0.09, FLY); lanterns(S, [[-3.2, 2.2, -5], [2.8, 2.6, -5.6], [0.6, 3.2, -7]], 0x9dffb8); const r = glowRing(1.1, 0.012, 0xa8ffc8, 0.6); S.add(r, [0.2, 0.06, -2.6]); S.tick((dt, t) => { const k = 1 + (t * 0.35) % 1 * 2.2; r.scale.set(k, 1, k); r.material.opacity = 0.6 * (1 - (k - 1) / 2.2); }); },
    beats: [
      { ...L('mem_forest', 0), sfx: 'sting:shrine', shot: { from: [-1.4, 1.1, 1.8], to: [-0.6, 1.35, 0.4], at: 'mina', fov: 44, dur: 7 } },
      { ...L('mem_forest', 1), show: ['sera'], go: { sera: [-1.15, -2.2, 1.6, 100] }, shot: { on: 'sera', d: 1.5, yaw: 24, side: -0.12, fov: 36 } },
      { ...L('mem_forest', 2), pose: { mina: 'heart' }, face: { mina: 'surprised' }, look: { mina: 'sera' }, shot: { on: 'mina', d: 1.35, yaw: 14, side: 0.14, fov: 32 } },
      { ...L('mem_forest', 3), face: { sera: 'gentle' }, shot: { from: [0.1, 1.45, 0.4], to: [-0.1, 1.5, 0.1], at: [-0.4, 1.35, -2.4], fov: 40, dur: 8 } },
      { ...L('mem_forest', 4), face: { mina: 'smile' }, shot: { on: 'mina', d: 1.25, yaw: 4, side: 0.13, fov: 30 } },
      { ...L('mem_forest', 5), face: { sera: 'sad' }, look: { sera: [0, 6, -9] }, shot: { on: 'sera', d: 1.3, yaw: 18, side: -0.13, fov: 30, push: 0.1 } },
      { ...L('mem_forest', 6), look: { mina: 'cam' }, face: { mina: 'gentle' }, pose: { mina: 'clasp' }, turn: { mina: 180 }, shot: { on: 'mina', d: 1.02, yaw: -6, side: -0.12, fov: 28, push: 0.14 } },
    ],
  }],
  mem_canyon: [{
    at: { x: 334, z: 22, yaw: -160 }, time: 14.2, fade: '#fff2cf', fadeIn: 1.2, stand: [0, 0.9, 0],
    actors: [{ id: 'ruka', at: [-0.3, -3.3, 180], pose: 'talk', face: 'joy', look: 'mina' }, { id: 'mina', at: [0.75, -1.35, -20], face: 'neutral', look: 'ruka' }],
    build: (S) => { S.add(makeSetProp(S.ctx, 'clothstall'), [-0.15, 0, -2.5], 180); drift(S, 'dust', [0, 0.6, -5], [8, 1, 4], 0.5, { count: 2, speed: 0.8, life: 2.4 }); },
    beats: [
      { ...L('mem_canyon', 0), shot: { from: [-1.5, 1.55, 0.4], to: [-1.1, 1.5, -0.1], at: [0, 1.25, -2.8], fov: 44, dur: 5 } },
      { ...L('mem_canyon', 1), turn: { mina: 200 }, face: { mina: 'worry' }, pose: { mina: 'pray' }, shot: { on: 'mina', d: 1.25, yaw: 14, side: 0.14, fov: 34 } },
      { ...L('mem_canyon', 2), face: { ruka: 'laugh' }, pose: { ruka: 'hips' }, shot: { on: 'ruka', d: 1.5, yaw: -12, side: -0.14, dy: -0.08, fov: 34 } },
      { ...L('mem_canyon', 3), face: { mina: 'angry' }, pose: { mina: 'fists' }, look: { mina: 'ruka' }, shot: { on: 'mina', d: 1.12, yaw: 10, side: 0.12, fov: 32, shake: 0.12 } },
      { ...L('mem_canyon', 4), face: { ruka: 'gentle', mina: 'surprised' }, pose: { ruka: 'hold' }, hold: { ruka: 'scarf' }, shot: { on: 'ruka', d: 1.55, yaw: -6, side: 0.13, dy: -0.18, fov: 36, push: 0.1 } },
      { ...L('mem_canyon', 5), hold: { ruka: null, mina: 'scarf' }, pose: { mina: 'hold', ruka: 'hips' }, face: { mina: 'gentle' }, look: { mina: [0.3, 1.0, -0.8] }, turn: { mina: 185 }, shot: { on: 'mina', d: 1.2, yaw: 0, side: 0.1, dy: -0.14, fov: 32, push: 0.14 } },
      { ...L('mem_canyon', 6), look: { mina: 'cam' }, face: { mina: 'smile' }, do: (S) => burst(S, [0.75, 1.4, -1.8]), shot: { from: [0.9, 1.5, 0.9], to: [0.6, 2.4, 2.2], at: [0.6, 1.3, -1.5], at2: [0.3, 3.2, -8], fov: 40, dur: 7 } },
    ],
  }],
  mem_peaks: [{
    at: { x: 150, z: -338, yaw: 200 }, time: 17.7, fade: '#eef6ff', fadeIn: 1.2, stand: [0, 0.6, 0],
    actors: [{ id: 'yukime', at: [-0.85, -2.3, 130], pose: 'folded', face: 'serious', look: 'mina', wind: 1.4 }, { id: 'mina', at: [0.7, -2.2, 225], pose: 'clasp', face: 'gentle', look: 'yukime', wind: 1.4 }],
    build: (S) => { drift(S, 'snow', [0, 3.4, -3], [9, 1, 7], 0.06, { count: 4, speed: 0.7, life: 5 }); lanterns(S, [[-2.4, 1.7, -4], [2.9, 1.9, -4.6]]); },
    beats: [
      { ...L('mem_peaks', 0), shot: { from: [0.1, 1.6, 1.2], to: [0, 1.55, 0.5], at: [-0.05, 1.3, -2.4], fov: 42, dur: 7 } },
      { ...L('mem_peaks', 1), shot: { on: 'mina', d: 1.3, yaw: 18, side: 0.14, fov: 32 } },
      { ...L('mem_peaks', 2), shot: { on: 'yukime', d: 1.35, yaw: -18, side: -0.14, fov: 32 } },
      { ...L('mem_peaks', 3), face: { mina: 'laugh' }, shot: { on: 'mina', d: 1.12, yaw: 12, side: 0.12, fov: 30 } },
      { ...L('mem_peaks', 4), face: { yukime: 'sad' }, look: { yukime: [-3, 0.8, -4] }, shot: { on: 'yukime', d: 1.2, yaw: -12, side: 0.13, fov: 30 } },
      { ...L('mem_peaks', 5), face: { mina: 'cry' }, pose: { mina: 'heart' }, look: { mina: [0.4, 0.5, -1.2] }, turn: { mina: 195 }, shot: { on: 'mina', d: 0.98, yaw: -6, side: -0.12, fov: 28, push: 0.14 } },
    ],
  }],
  mem_pier: [{
    at: { x: 0, z: 134, yaw: 0, y: PIER_Y }, time: 0.4, fade: '#0a1428', fadeIn: 1.6, stand: [0, 0.9, 0], eye: -0.9,
    actors: [{ id: 'mina', at: [0.05, -1.45, 180], pose: 'pray', face: 'tears', look: 'cam', wind: 1.3 }, { id: 'shade', at: [0.3, -13, 180], y: 1.0, scale: 2.7, ghost: 1, dark: 1, tint: 0x8a6fe0, float: true, fixed: true, wind: 2, look: 'mina' }],
    build: (S) => { const s = makeSetProp(S.ctx, 'sword'); S.add(s, [-0.95, 0.98, -1.05], 20); s.rotation.set(Math.PI - 0.16, 0.4, 0.12); drift(S, 'spark', [0, 0.8, -2], [4, 1.2, 2], 0.3, WIND); },
    beats: [
      { ...L('mem_pier', 0), shot: { on: 'mina', d: 1.3, yaw: 12, h: -0.28, side: 0.13, fov: 34, push: 0.08 } },
      { ...L('mem_pier', 1), pose: { mina: 'reach' }, face: { mina: 'cry' }, sfx: 'sting:memoryBeat', do: (S) => { for (let i = 0; i < 7; i++) setTimeout(() => { if (S.actor('mina')) orb(S, [(i - 3) * 0.16, 0.6 + Math.random() * 0.9, -1.35], [0, 0.1, 0.55], 2.2 + i * 0.12, undefined, 0.035); }, i * 260); }, shot: { from: [-1.1, 0.5, 0.35], to: [-0.8, 0.55, 0.15], at: [0.05, 0.95, -1.3], fov: 44, dur: 6 } },
      { ...L('mem_pier', 2), face: { mina: 'gentle' }, ghost: { mina: 0.85 }, shot: { on: 'mina', d: 1.15, yaw: -10, h: -0.16, side: -0.13, fov: 32 } },
      { ...L('mem_pier', 3), face: { mina: 'cry' }, ghost: { mina: 0.72 }, pose: { mina: 'heart' }, shot: { on: 'mina', d: 1.0, yaw: 6, h: -0.12, side: 0.12, fov: 28, push: 0.1 } },
      { ...L('mem_pier', 4), face: { mina: 'smile' }, ghost: { mina: 0.66 }, shot: { on: 'mina', d: 0.92, yaw: 0, h: -0.08, side: 0.0, fov: 26, push: 0.12 } },
      { ...L('mem_pier', 5), look: { mina: null }, go: { mina: [0.2, -9.5, 8.5, 0] }, ghost: { mina: 0.3 }, dur: 6.4, shot: { from: [-0.5, 0.4, 0.7], at: [0.15, 1.3, -8], fov: 40, dur: 7 }, sfx: 'sting:memoryEnd' },
    ],
  }],
};

// ── 塔が鳴ったあと ──
const seen = (ctx) => { const p = ctx.player.pos; return { x: p.x, z: p.z, yaw: Math.round(((ctx.input?.head?.yaw || 0) * 180) / Math.PI), y: p.y }; };
export function towerScene(n) {
  const k = [0, 0.5, 0.8, 1, 1][n], F = [-0.2, -2.35, 178];
  const act = {
    at: seen, time: [0, 9.4, 11, 15.6, 17.75][n], fade: '#fff6dc', fadeIn: 0.9, stand: [0, 0, 0], fill: n === 4 ? [0.16, 0.13, 0.12] : undefined,
    actors: [{ id: 'mina', at: F, y: 0.1, float: true, fixed: true, pose: 'float', face: 'joy', ghost: 0, wind: 1.8, look: 'cam' }],
    build: (S) => { drift(S, 'petal', [0, 1.8, -3], [6, 2, 4], 0.35, PETAL); drift(S, 'spark', [-0.2, 0.6, -2.35], [0.9, 1.2, 0.9], 0.12, WIND); burst(S, [-0.2, 1.1, -2.4], 0xffd76a); if (n === 4) lanterns(S, [], 0xffd76a); },
    beats: [],
  };
  const m = (d, yaw, side, o) => ({ on: 'mina', d, yaw, side, fov: 34, ...o });
  if (n === 1) act.beats = [
    { ...L('tower_1', 0), ghost: { mina: k }, pose: { mina: 'cheer' }, shot: { from: [0.5, 1.7, 0.2], to: [0.2, 1.65, 0], at: 'mina', fov: 48, dur: 4 } },
    { ...L('tower_1', 1), pose: { mina: 'talk' }, face: { mina: 'smile' }, shot: m(1.5, 12, 0.14) },
    { ...L('tower_1', 2), pose: { mina: 'reach' }, face: { mina: 'joy' }, do: (S) => { orb(S, [-0.2, 1.2, -2], [0, 1.1, 0], 2.2); }, shot: m(1.7, -8, -0.13, { push: 0.1 }) },
    { ...L('tower_1', 3), look: { mina: [6, 0, -30] }, turn: { mina: 60 }, face: { mina: 'neutral' }, pose: { mina: 'back' }, shot: { from: [-0.9, 1.75, 0.3], to: [-0.6, 1.8, 0.1], at: [0.6, 1.3, -6], fov: 50, dur: 7 } },
  ];
  if (n === 2) act.beats = [
    { ...L('tower_2', 0), ghost: { mina: k }, turn: { mina: 540 }, pose: { mina: 'dance' }, shot: { from: [-0.5, 1.6, 0.2], at: 'mina', fov: 46, dur: 4 } },
    { ...L('tower_2', 1), turn: { mina: 180 }, pose: { mina: 'heart' }, face: { mina: 'serious' }, shot: m(1.25, 8, 0.13, { fov: 32 }) },
    { ...L('tower_2', 2), face: { mina: 'worry' }, look: { mina: [2, 0.6, -5] }, shot: m(1.15, -12, -0.13, { fov: 30, push: 0.12 }) },
  ];
  if (n === 3) act.beats = [
    { ...L('tower_3', 0), solid: { mina: 1 }, pose: { mina: 'clasp' }, face: { mina: 'shy' }, shot: m(1.4, 10, 0.13) },
    { ...L('tower_3', 1), pose: { mina: 'reach' }, face: { mina: 'tears' }, sfx: 'sting:seed', do: (S) => S.fx('spark', [-0.1, 1.1, -1.7], { count: 30, color: 0xffe9a8, speed: 1.2, life: 1.8 }), shot: m(1.3, -4, 0.08, { push: 0.12 }) },
    { ...L('tower_3', 2), pose: { mina: 'fists' }, face: { mina: 'smile' }, shot: m(1.6, 14, -0.13) },
    { ...L('tower_3', 3), pose: { mina: 'plain' }, face: { mina: 'neutral' }, look: { mina: [1.5, 0.4, -4] }, shot: m(1.05, -10, 0.13, { fov: 28, push: 0.12 }) },
  ];
  if (n === 4) act.beats = [
    { ...L('tower_4', 0), solid: { mina: 1 }, turn: { mina: 20 }, look: { mina: [0, -3, -60] }, pose: { mina: 'back' }, face: { mina: 'surprised' }, shot: { from: [-0.8, 1.75, 0.4], to: [-0.5, 1.8, 0.1], at: [0.4, 1.2, -6], fov: 48, dur: 7 } },
    { ...L('tower_4', 1), turn: { mina: 180 }, look: { mina: [0.6, 0.6, -1.4] }, face: { mina: 'sad' }, pose: { mina: 'clasp' }, shot: m(1.35, 12, 0.14) },
    { ...L('tower_4', 2), look: { mina: 'cam' }, face: { mina: 'worry' }, shot: m(1.2, -10, -0.13, { fov: 32 }) },
    { ...L('tower_4', 3), face: { mina: 'cry' }, pose: { mina: 'heart' }, sfx: 'sting:memoryEnd', sfxGain: 0.4, shot: m(0.95, 2, 0.06, { fov: 26, push: 0.14 }) },
    { ...L('tower_4', 4), pose: { mina: 'reach' }, face: { mina: 'gentle' }, shot: m(1.3, 8, 0.12) },
    { ...L('tower_4', 5), pose: { mina: 'plain' }, face: { mina: 'serious' }, turn: { mina: 0 }, look: { mina: [0, 0, -80] }, shot: { from: [0.7, 1.7, 0.5], to: [0.2, 2.2, 1.4], at: [0, 1.2, -8], fov: 46, dur: 6 } },
  ];
  return { id: 'tower_' + n, mode: 'story', acts: [act], move: true, end: { fade: '#fff6dc' }, keepTime: true };
}

// ── 焚き火のひととき ──
export function fireScene(n) {
  const k = 'fire_' + n, ghost = [0.5, 0.7, 0.86, 1, 1][n] ?? 1, solid = n >= 3;
  const who = (yaw, d, side, o) => ({ on: 'mina', d, yaw, h: 0.02, side, fov: 32, ...o });
  return { id: k, mode: 'memory', move: false, keepTime: true, acts: [{
    at: seen, time: 21.2, fade: '#0b0a14', fadeIn: 1.1, stand: [0, 0.7, 0], eye: -0.72, fill: [0.5, 0.31, 0.17],
    actors: [{ id: 'mina', at: [0.62, -1.42, 216], pose: 'sit', face: 'gentle', look: [-0.35, 0.4, -1.5], wind: 1.1, ghost: solid ? undefined : ghost, solid }],
    build: (S) => {
      const f = makeFlame(0.62); f.visible = true; S.add(f, [-0.42, 0.1, -1.55]); S.add(makeSetProp(S.ctx, 'logs'), [-0.42, 0, -1.55]);
      lanterns(S, [[-0.42, 0.45, -1.55]], 0xff9a4a); drift(S, 'ember', [-0.42, 0.6, -1.55], [0.3, 0.2, 0.3], 0.22, { count: 1, color: 0xffb060, speed: 0.6, life: 2.2 }); drift(S, 'spark', [0, 1.1, -4], [7, 1.6, 4], 0.5, FLY);
    },
    beats: [
      { ...L(k, 0), face: { mina: n === 3 ? 'shy' : n === 4 ? 'gentle' : 'smile' }, shot: { from: [-1.25, 0.95, 0.5], to: [-1.0, 0.9, 0.25], at: [0.2, 0.72, -1.55], fov: 40, dur: 8 } },
      { ...L(k, 1), look: { mina: 'cam' }, face: { mina: ['shy', 'gentle', 'worry', 'sad', 'tears', 0, 'smile'][n] }, shot: who(14, 1.12, 0.13, { push: 0.08 }) },
      { ...L(k, 2), look: { mina: n === 2 ? [-0.35, 0.3, -1.5] : 'cam' }, face: { mina: ['joy', 'smile', 'tears', 'smile', 'cry', 0, 'gentle'][n] }, shot: who(-8, 0.98, -0.12, { fov: 28, push: 0.1 }) },
    ] }], end: { fade: '#0b0a14' } };
}

// ── 桟橋：トワのパン ──
export const PIER = { id: 'pier_towa', mode: 'story', keepTime: true, acts: [{
  at: { x: 0, z: 146.5, yaw: 180, y: PIER_Y }, time: 17.95, fade: '#1a1420', fadeIn: 1, stand: [0, 0, 0], fill: [0.14, 0.12, 0.12],
  actors: [{ id: 'towa', at: [0.6, -9, 180], face: 'worry', wind: 1.4, fixed: false }, { id: 'mina', at: [-1.05, -1.1, 140], y: 0.08, float: true, pose: 'float', face: 'gentle', ghost: 0.92, look: 'towa' }],
  build: (S) => drift(S, 'petal', [0, 1.8, -4], [6, 1.6, 4], 0.6, PETAL),
  beats: [
    { ...L('pier_towa', 0), go: { towa: [0.15, -1.75, 2.6, 180, 'run'] }, shot: { from: [-0.8, 1.35, 0.9], to: [-0.5, 1.35, 0.5], at: 'towa', fov: 42, dur: 4 } },
    { ...L('pier_towa', 1), pose: { towa: 'hold' }, hold: { towa: 'bread' }, face: { towa: 'shy' }, shot: { on: 'towa', d: 1.35, yaw: -8, side: 0.12, dy: -0.12, fov: 34 } },
    { ...L('pier_towa', 2), face: { towa: 'gentle', mina: 'tears' }, shot: { from: [0.75, 1.45, 0.35], to: [0.6, 1.45, 0.2], at: [-0.4, 1.25, -1.6], fov: 42, dur: 7 } },
    { ...L('pier_towa', 3), hold: { towa: null }, pose: { towa: 'heart' }, face: { towa: 'cry' }, shot: { on: 'towa', d: 1.0, yaw: 6, side: -0.12, fov: 30, push: 0.12 } },
  ] }] };

// ── 影の王（湖の城）──
const ISLE = (ctx) => { const p = ctx.player.pos, a = Math.atan2(0 - p.x, -(-40 - p.z)) * 180 / Math.PI; return { x: p.x, z: p.z, yaw: Math.round(a) }; };
export const KING_MEET = { id: 'king_meet', mode: 'story', keepTime: true, acts: [{
  at: ISLE, time: 19.4, fade: '#08040c', fadeIn: 1.2, stand: [0, 0, 0], fill: [0.22, 0.2, 0.28],
  actors: [{ id: 'shadow', doll: 'shade', dark: 1, ghost: 1, tint: 0x8a6fe0, at: [0, -9.5, 180], y: 0.5, scale: 1.9, float: true, wind: 2.2, look: 'cam' }, { id: 'mina', at: [0.95, -1.9, 330], y: 0.08, float: true, pose: 'float', face: 'serious', ghost: 0.95, look: 'shadow', wind: 1.8 }],
  build: (S) => { S.add(glowPillar(2.2, 40, 0xb0204a, 0.14), [0, 0, -10]); drift(S, 'ember', [0, 0.6, -9], [4, 0.6, 3], 0.12, { count: 3, speed: 1.2, life: 2, color: 0xff3a5c }); drift(S, 'smoke', [0, 0.3, -9.5], [3, 0.2, 2], 0.3, { count: 2, speed: 0.4, life: 3, color: 0x1a1020 }); },
  beats: [
    { ...L('king_meet', 0), sfx: 'explosion', sfxGain: 0.3, shot: { from: [-1.1, 0.7, 0.6], to: [-0.8, 0.85, -0.4], at: 'shadow', fov: 40, dur: 6 } },
    { ...L('king_meet', 1), shot: { on: 'mina', d: 1.35, yaw: 28, side: -0.13, fov: 34 } },
    { ...L('king_meet', 2), pose: { shadow: 'reach' }, shot: { on: 'shadow', d: 3.0, yaw: 12, h: -0.7, side: 0.12, fov: 36, push: 0.12, dof: 0.3 } },
    { ...L('king_meet', 3), face: { mina: 'sad' }, pose: { mina: 'heart' }, shot: { on: 'mina', d: 1.1, yaw: 40, side: 0.13, fov: 30, push: 0.1 } },
    { ...L('king_meet', 4), pose: { shadow: 'fists' }, lift: { shadow: 3 }, sfx: 'sting:death', sfxGain: 0.5, do: (S) => { S.white(0.7); S.shake(1.4); S.sfx('explosion', 0.6); S.fx('gust', [0, 1, -8], { count: 24, speed: 6 }); }, shot: { from: [0, 0.6, 0.4], to: [0, 0.9, -1.4], at: 'shadow', fov: 46, dur: 5, shake: 0.3 } },
  ] }] };
export const KING_RISE = { id: 'king_rise', mode: 'story', keepTime: true, acts: [{
  at: ISLE, time: 19.9, fade: '#ffffff', fadeIn: 1.4, stand: [0, 0, 0], fill: [0.22, 0.2, 0.28],
  actors: [{ id: 'shadow', doll: 'shade', dark: 1, ghost: 1, tint: 0x8a6fe0, at: [0, -6.4, 180], scale: 1.3, hold: 'sword', wind: 2, look: 'cam' }, { id: 'mina', at: [1.0, -1.7, 330], y: 0.08, float: true, pose: 'float', face: 'serious', ghost: 0.95, look: 'shadow', wind: 1.8 }],
  build: (S) => { drift(S, 'ember', [0, 0.6, -6], [3, 0.6, 2], 0.12, { count: 3, speed: 1.2, life: 2, color: 0xff3a5c }); drift(S, 'petal', [0, 2, -4], [8, 2, 6], 0.5, PETAL); },
  beats: [
    { ...L('king_rise', 0), shot: { from: [-0.9, 0.7, -2.4], to: [-0.6, 0.9, -3], at: 'shadow', fov: 36, dur: 5 } },
    { ...L('king_rise', 1), go: { shadow: [0, -5.2, 2, 180] }, shot: { on: 'shadow', d: 2.1, yaw: -10, h: -0.1, side: 0.12, fov: 32, push: 0.12, dof: 0.4 } },
    { ...L('king_rise', 2), pose: { mina: 'reach' }, face: { mina: 'smile' }, do: (S) => { burst(S, [0.6, 1.2, -1.6]); S.ctx.world.fx?.emit?.('gust', S.world([0, 1, -1]), { count: 16, speed: 5 }); }, shot: { on: 'mina', d: 1.4, yaw: 30, side: -0.12, fov: 34 } },
  ] }] };

// ── 結末 ──
export function endingScene(ctx, G) {
  const all = (G.memories?.foundCount?.() || 0) >= 6, st = G.stats, days = Object.keys(st?.days || {}).length || 1, en = isEn(ctx);
  const isle = { x: 0, z: -22, yaw: 0 };
  const hill = { x: 1.5, z: 531, yaw: -58 };
  const roll = () => {
    const h = (ja, e) => `<h3>${en ? e : ja}</h3>`, p = (...r) => `<p>${r.join('<br>')}</p>`, n = (v) => Number(v || 0).toLocaleString();
    return `<h2>WINDWALKER</h2>` + p(en ? 'The Wind of Yura Island' : 'ユラ島の、風の物語')
      + h('ものがたりの人びと', 'CHARACTERS') + p(...(en ? ['Mina', 'Towa', 'Gando', 'Hana', 'Sera', 'Ruka', 'Yukime', 'Toto', 'The First Windwalker', 'Aria, the Wind Maiden'] : ['ミナ', 'トワ', 'ガンド', 'ハナ', 'セラ', 'ルカ', 'ユキメ', 'トト', '風渡りの騎士', '風の巫女 アリア']))
      + h('きみの旅のきろく', 'YOUR JOURNEY') + p(en ? `${n(st?.steps)} steps` : `歩いた歩数　${n(st?.steps)} 歩`, en ? `${(st?.distance || 0).toFixed(2)} km travelled` : `旅した道のり　${(st?.distance || 0).toFixed(2)} km`, en ? `${days} days` : `旅した日かず　${days} 日`, en ? `${n(st?.kills)} Nagi set free` : `ほどいた凪　${n(st?.kills)}`, en ? `${G.memories?.foundCount?.() || 0} / 6 memories` : `ひろい集めた記憶　${G.memories?.foundCount?.() || 0} / 6`)
      + `<h3>&nbsp;</h3>` + p(en ? 'And the wind blows on, today as well.' : 'そして今日も、風が吹く。') + `<h3>&nbsp;</h3><h2 style="font-size:2.2em">${en ? 'Thank you for walking with us.' : 'いっしょに歩いてくれて、ありがとう。'}</h2>`;
  };
  const acts = [
    { // 騎士とアリア
      at: isle, time: 5.1, fade: '#ffffff', fadeIn: 2.2, stand: [0, 0, 0], fill: [0.24, 0.24, 0.3], sfx: 'sting:dawn', sfxGain: 0.5,
      actors: [{ id: 'knight', at: [-0.55, -4.2, 170], pose: 'sit', face: 'sad', look: null, wind: 0.8 }, { id: 'aria', at: [0.75, -4.6, 250], y: 1.2, float: true, pose: 'float', face: 'gentle', ghost: 0, tint: 0xffe9b0, look: 'knight', wind: 1.8, hidden: true }],
      build: (S) => { drift(S, 'spark', [0, 0.8, -4.4], [5, 1.4, 3], 0.12, { count: 2, color: 0xffe6a0, speed: 0.4, life: 2.8 }); drift(S, 'petal', [0, 2.4, -4], [8, 2, 5], 0.5, PETAL); },
      beats: [
        { ...L('end_knight', 0), shot: { on: 'knight', d: 1.7, yaw: 16, h: -0.1, side: 0.14, fov: 36, push: 0.08 } },
        { ...L('end_knight', 1), show: ['aria'], ghost: { aria: 0.72 }, lift: { aria: 0.12 }, look: { knight: 'aria' }, face: { knight: 'surprised' }, sfx: 'sting:shrine', do: (S) => { S.add(glowPillar(0.7, 34, 0xffe9b0, 0.2), [1.6, 0, -10]); burst(S, [0.75, 1.6, -4.6], 0xffe9b0); }, shot: { from: [0.1, 1.2, -0.7], to: [0.1, 1.35, -1.2], at: [0.2, 1.35, -4.4], fov: 42, dur: 7 } },
        { ...L('end_knight', 2), pose: { knight: 'heart' }, face: { knight: 'cry' }, turn: { knight: 105 }, shot: { on: 'knight', d: 1.25, yaw: 34, side: -0.13, fov: 32 } },
        { ...L('end_knight', 3), pose: { aria: 'reach' }, face: { aria: 'smile' }, shot: { on: 'aria', d: 1.4, yaw: -30, side: 0.13, fov: 32 } },
        { dur: 2.4, pose: { knight: 'reach' }, face: { knight: 'gentle' }, ghost: { knight: 0.8 }, go: { knight: [-0.1, -4.4, 1.4, 95] }, shot: { from: [0.1, 1.1, -1.4], at: [0.3, 1.2, -4.5], fov: 34, dur: 4 } },
        { ...L('end_knight', 4), ghost: { knight: 0, aria: 0 }, lift: { knight: 9, aria: 9 }, dur: 6.2, sfx: 'sting:region', do: (S) => { S.white(0.8); burst(S, [0.3, 1.4, -4.4], 0xffe9b0); S.ctx.world.fx?.emit?.('gust', S.world([0, 1, -4]), { count: 40, speed: 7 }); }, shot: { from: [0.1, 0.7, -0.6], to: [0.1, 0.7, -0.2], at: [0.3, 1.6, -4.5], at2: [0.3, 11, -9], fov: 48, dur: 5.5 } },
      ],
    },
    { // ミナが目をさます
      at: isle, time: 5.9, fade: '#ffffff', fadeIn: 2, stand: [0, 0, 0], fill: [0.12, 0.11, 0.12],
      actors: [{ id: 'mina', at: [0, -2.7, 180], y: 2.4, fixed: true, pose: 'float', face: 'sleep', look: null, wind: 1.6 }],
      build: (S) => { drift(S, 'petal', [0, 2.8, -3], [7, 2, 5], 0.35, PETAL); drift(S, 'spark', [0, 1.4, -2.7], [1.4, 1.8, 1.4], 0.08, WIND); },
      beats: [
        { ...L('end_wake', 0), lift: { mina: 0 }, dur: 6, shot: { from: [-1.3, 0.9, 0.7], to: [-0.6, 1.3, 0.1], at: 'mina', fov: 42, dur: 6 } },
        { ...L('end_wake', 1), face: { mina: 'neutral' }, pose: { mina: 'clasp' }, look: { mina: 'cam' }, dur: 3.2, shot: { on: 'mina', d: 1.25, yaw: 4, side: 0, fov: 32, push: 0.05 } },
        { ...L('end_wake', 2), dur: 4.2, wait: ['ハーブパンを、わたす', 'Give her the herb bread'], shot: { on: 'mina', d: 1.0, yaw: -4, side: 0.05, fov: 28, push: 0.06 } },
        { ...L('end_wake', 3), pose: { mina: 'hold' }, hold: { mina: 'bread' }, face: { mina: 'smile' }, look: { mina: [0, 1.0, -2.2] }, sfx: 'item', shot: { on: 'mina', d: 1.35, yaw: 10, side: 0.1, dy: -0.14, fov: 34 } },
        { ...L('end_wake', 4), face: { mina: 'surprised' }, dur: 3.4, do: (S) => drift(S, 'spark', [0, 1.1, -2.4], [0.3, 0.2, 0.3], 0.16, { count: 1, color: 0xffd98a, speed: 0.3, life: 1.8 }), shot: { on: 'mina', d: 0.95, yaw: 0, side: 0.04, dy: -0.05, fov: 27, push: 0.1 } },
        { ...L('end_wake', 5), face: { mina: 'worry' }, sfx: 'sting:memoryBeat', shot: { on: 'mina', d: 1.05, yaw: -14, side: -0.12, fov: 30 } },
        { ...L('end_wake', 6), face: { mina: 'cry' }, look: { mina: 'cam' }, shot: { on: 'mina', d: 0.88, yaw: 4, side: 0.04, fov: 26, push: 0.1 } },
        { ...L('end_wake', 7), dur: 5.4, face: { mina: 'tears' }, do: (S) => burst(S, [0, 1.2, -2.6]), shot: { from: [0.6, 1.4, 0.2], to: [1.6, 3.6, 3.4], at: [0, 1.2, -2.7], at2: [0, 2.6, -14], fov: 42, dur: 6 } },
      ],
    },
  ];
  if (all) acts.push({ // 記憶を6つ集めていたら
    at: isle, time: 6.4, fade: '#eafcff', fadeIn: 1.6, stand: [0, 0, 0], fill: [0.12, 0.11, 0.12],
    actors: [{ id: 'mina', at: [0, -2.4, 180], pose: 'plain', face: 'surprised', look: 'cam', wind: 1.5 }],
    build: (S) => { for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.2, 2.4), fog: false })); m.name = 'glow-mem'; m.userData.own = true; S.add(m); S.tick((dt, t) => { const k = Math.max(0, 1 - Math.max(0, t - 9) / 6), a = i / 6 * 6.283 + t * 0.7; m.position.copy(S.world([Math.sin(a) * 0.9 * k, 1.15 + Math.sin(t * 1.4 + i) * 0.14, -2.4 + Math.cos(a) * 0.9 * k])); m.rotation.y = t * 2; m.scale.setScalar(k * 0.9 + 0.1); m.visible = k > 0.02; }); } drift(S, 'spark', [0, 1.2, -2.4], [2, 1, 2], 0.1, WIND); },
    beats: [
      { ...L('end_all', 0), shot: { from: [-0.9, 1.5, 0.5], to: [-0.5, 1.45, 0], at: 'mina', fov: 42, dur: 6 } },
      { ...L('end_all', 1), look: { mina: [0.4, 1.2, -1.6] }, face: { mina: 'tears' }, pose: { mina: 'heart' }, shot: { on: 'mina', d: 1.15, yaw: 10, side: 0.12, fov: 32, push: 0.08 } },
      { ...L('end_all', 2), look: { mina: 'cam' }, face: { mina: 'cry' }, sfx: 'sting:memoryStart', do: (S) => { S.white(0.5); burst(S, [0, 1.2, -2.3]); }, shot: { on: 'mina', d: 0.9, yaw: -4, side: 0.02, fov: 26, push: 0.12 } },
    ],
  });
  acts.push({ // 約束の丘
    at: hill, time: 17.7, fade: '#ffe9c0', fadeIn: 2, stand: [0, 0, 0], fill: [0.16, 0.13, 0.12], title: ['約束の丘', 'THE PROMISED HILL'], era: ['あの日の、つづき', 'WHERE WE LEFT OFF'],
    actors: [{ id: 'mina', at: [0.25, -2.0, 186], hold: 'basket', pose: 'hold', face: 'smile', look: 'cam', wind: 1.4 }, { id: 'towa', at: [-2.4, -5.4, 150], pose: 'wave', face: 'joy', look: 'mina', wind: 1.2 }, { id: 'gando', at: [-3.6, -6.2, 140], pose: 'hips', face: 'laugh', look: 'towa' }, { id: 'hana', at: [2.7, -5.8, 215], pose: 'clasp', face: 'gentle', look: 'mina' }],
    build: (S) => drift(S, 'petal', [0, 2.4, -4], [9, 2, 7], 0.25, PETAL),
    beats: [
      { who: 'mina', id: 'pro_2_0', ja: 'ほら、また寝ぼけてる！　焼きたてのハーブパン、温かいうちに食べて。今日の見回り、長くなるんでしょ？', en: 'Look at you, still half asleep! Have some fresh herb bread while it is warm. You have a long patrol today, right?', face: { mina: 'joy' }, shot: { on: 'mina', d: 1.5, yaw: 12, side: -0.14, dy: -0.1, fov: 34 } },
      { ...L('end_hill', 0), face: { mina: 'surprised' }, shot: { on: 'mina', d: 1.15, yaw: -8, side: 0.13, fov: 30 } },
      { ...L('end_hill', 1), face: { mina: 'tears' }, shot: { on: 'mina', d: 1.25, yaw: 10, side: -0.12, fov: 32 } },
      { ...L('end_hill', 2), face: { mina: 'gentle' }, pose: { mina: 'plain' }, hold: { mina: null }, turn: { mina: 20 }, look: { mina: [-20, 4, -60] }, shot: { from: [1.0, 1.55, 0.7], to: [0.6, 1.6, 1.0], at: [-0.4, 1.4, -6], fov: 44, dur: 8 } },
      { dur: 1.6, turn: { mina: 176 }, look: { mina: 'cam' }, shot: { on: 'mina', d: 1.1, yaw: 0, side: 0.04, fov: 28, push: 0.04 } },
      { ...L('end_hill', 3), face: { mina: 'cry' }, pose: { mina: 'heart' }, dur: 5, sfx: 'sting:seed', shot: { on: 'mina', d: 0.95, yaw: 0, side: 0.02, fov: 26, push: 0.1 } },
      { dur: 38, face: { mina: 'smile' }, pose: { mina: 'reach' }, do: (S) => { S.ctx.events.emit('cine:roll', { html: roll(), sec: 36 }); }, shot: { from: [0.8, 1.7, 1.2], to: [6, 12, 16], at: [0, 1.4, -4], at2: [-10, 6, -60], fov: 44, dur: 30, sway: 0.1 } },
    ],
  });
  return { id: 'ending', mode: 'ending', acts, keepTime: true, end: { at: { x: hill.x, z: hill.z, yaw: hill.yaw }, time: 17.9, fade: '#ffe9c0', fadeIn: 1.6 } };
}
