// js/game/storyPrologue.js — 導入の場面。せりふと声は prologue.data.js、ここは人の立ち位置・表情・カメラ
import * as THREE from 'three';
import { PROLOGUE_ACTS } from './prologue.data.js';
import { makeRain, makeSetProp, glowPillar, glowRing } from './storyProps.js';
import { buildRoom } from './rooms.js';
import { LAKE_LEVEL } from '../world/layout.js';

const PIER_Y = LAKE_LEVEL + 1.15;      // 桟橋の床
const V = Object.fromEntries(PROLOGUE_ACTS.flatMap((a) => a.beats).map((b) => [b.id, { who: b.speaker, ja: b.ja, en: b.en, id: b.id }]));
const T = Object.fromEntries(PROLOGUE_ACTS.map((a) => [a.id, a]));
/** 録音のあるせりふ ＋ 演出 */
const v = (id, o = {}) => Object.assign({}, V[id], o);

/** 嵐：雨・稲光・低い雲の色 */
export function storm(S, { rain = 900, flash = 0.5, embers = null } = {}) {
  const r = makeRain(rain); S.add(r); let next = 1.2, e = 0;
  if (S.ctx.post?.fx) S.ctx.post.fx.exposure = 1;
  S.tick((dt) => {
    r.userData.tick(dt, S.ctx.camera); next -= dt;
    if (next <= 0) { next = 2.2 + Math.random() * 4.5; S.white(flash * (0.5 + Math.random() * 0.5)); S.sfx('explosion', 0.32); }
    if (embers) { e -= dt; if (e <= 0) { e = 0.12; const p = embers[Math.floor(Math.random() * embers.length)]; S.fx('ember', p, { count: 5, speed: 2.4, life: 1.8 }); if (Math.random() < 0.4) S.fx('smoke', [p[0], p[1] + 0.8, p[2]], { count: 2, speed: 0.8, life: 3, color: 0x2a2024 }); } }
  });
}
function fires(S, spots) {
  for (const [x, y, z, s] of spots) for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry((0.3 - i * 0.03) * s, (1.3 + (i % 3) * 0.35) * s, 7).translate(0, 0.6 * s, 0), new THREE.MeshBasicMaterial({ color: i < 4 ? new THREE.Color(1.8, 0.5, 0.1) : new THREE.Color(2.2, 1.3, 0.4), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    f.name = 'glow-fire'; S.add(f, [x + Math.cos(i * 1.9) * 0.28 * s, y, z + Math.sin(i * 1.9) * 0.28 * s]); const p = i * 1.3 + x;
    f.userData.own = true; S.tick((dt, t) => { f.scale.set(0.9 + 0.16 * Math.sin(t * 9 + p), 0.75 + 0.4 * Math.abs(Math.sin(t * 6.1 + p)), 1); f.rotation.z = 0.12 * Math.sin(t * 5 + p); });
  }
}
const petals = (S, at, every = 0.5) => { let t = 0; S.tick((dt) => { t -= dt; if (t <= 0) { t = every; S.fx('petal', [at[0] + (Math.random() - 0.5) * 5, at[1] + Math.random() * 1.6, at[2] + (Math.random() - 0.5) * 4], { count: 3, speed: 1.2, life: 4.5 }); } }); };

export const PROLOGUE = {
  id: 'prologue', mode: 'prologue', alone: true,
  acts: [
    { // 空から島へ
      key: 'act_1', at: { x: 0, z: 0, yaw: 0, y: 0 }, air: true, time: 5.75, fade: '#04060d', fadeIn: 2.2, stand: [0, 548, 0], standVr: [0, 512, 0],      // VR では、村と塔と空が見わたせる所に立つ
      beats: [
        v('pro_1_0', { shot: { from: [60, 118, 640], to: [30, 92, 560], at: [0, 40, 180], at2: [0, 52, 60], fov: 46, dur: 11, fly: 1, sway: 0 }, face: {} }),
        v('pro_1_1', { shot: { from: [-140, 74, 520], to: [-92, 58, 494], at: [-20, 40, 440], at2: [-24, 38, 462], fov: 38, dur: 10, fly: 1, sway: 0 } }),
      ],
    },
    { // 朝の町
      key: 'act_2', at: { x: -25.2, z: 471.5, yaw: 20 }, time: 8.6, fade: '#fff4d2', fadeIn: 1.4, stand: [0, 0.6, 0],
      actors: [
        { id: 'mina', at: [-1.6, -5.2, 160], hold: 'basket', pose: 'hold', face: 'smile' },
        { id: 'towa', at: [-1.35, -2.75, 150], face: 'smile', look: 'mina' },
        { id: 'gando', at: [1.7, -3.0, 205], hold: 'sword2', pose: 'carry', face: 'smile', look: 'mina' },
      ],
      build: (S) => petals(S, [0, 2.4, -4]),
      beats: [
        { dur: 3.6, go: { mina: [0, -2.05, 3.3, 180] }, shot: { from: [2.3, 1.5, 1.6], to: [1.0, 1.36, 0.9], at: [-0.5, 1.25, -3.6], fov: 44, dur: 4.4 } },
        v('pro_2_0', { shot: { on: 'mina', d: 1.5, yaw: 14, side: -0.2, h: 0.02, fov: 34, dy: -0.12 }, face: { mina: 'joy' } }),
        v('pro_2_1', { shot: { on: 'towa', d: 1.55, yaw: -16, side: 0.2, fov: 32, dy: -0.06 }, face: { towa: 'laugh', mina: 'shy' }, look: { towa: 'cam', mina: 'towa' } }),
        v('pro_2_2', { shot: { on: 'gando', d: 1.9, yaw: 12, side: -0.16, fov: 34, dy: -0.16 }, face: { gando: 'laugh' }, look: { gando: 'cam' }, pose: { gando: 'talk' }, hold: { gando: 'sword2' } }),
        v('pro_2_3', { shot: { on: 'mina', d: 1.12, yaw: 8, side: 0.16, fov: 28, push: 0.16 }, face: { mina: 'gentle' }, look: { mina: 'cam' } }),
        { dur: 2.6, pose: { towa: 'wave' }, face: { mina: 'smile', towa: 'joy', gando: 'smile' }, shot: { from: [0.2, 1.5, 0.2], to: [0.5, 1.9, 3.4], at: 'mina', fov: 40, dur: 3.2 } },
      ],
    },
    { // 嵐の夜
      key: 'act_3', at: { x: -25.2, z: 471.5, yaw: 20 }, time: 23.4, fade: '#0a0408', fadeIn: 0.7, stand: [0, 0.8, 0], sfx: 'explosion',
      actors: [
        { id: 'shadow', doll: 'shade', dark: 1, at: [0.3, -13.5, 180], scale: 3.1, ghost: 1, tint: 0x8a6fe0, y: 9, fixed: true, float: true, face: 'serious', wind: 2.4, look: 'cam' },
        { id: 'mina', at: [0.2, -2.7, 190], face: 'serious', look: 'shadow', wind: 2.2 }, { id: 'towa', at: [-0.75, -2.3, 185], pose: 'cower', face: 'cry', look: 'mina', wind: 2.2 }, { id: 'gando', at: [1.9, -3.4, 200], pose: 'fists', face: 'angry', look: 'shadow', hold: 'sword', wind: 2 },
      ],
      build: (S) => { fires(S, [[-6.5, 0, -9, 1.7], [6.8, 0, -10.5, 2], [-3.8, 0, -13, 1.3], [9, 0, -5, 1.5]]); storm(S, { embers: [[-6.5, 1, -9], [6.8, 1.2, -10.5], [-3.8, 1, -13], [2, 0.6, -5]] }); const p = glowPillar(3.2, 46, 0xb0204a, 0.16); S.add(p, [0.3, 0, -13.8]); },
      beats: [
        v('pro_3_0', { lift: { shadow: 2.2 }, shot: { from: [-1.6, 0.8, 2.4], to: [-0.6, 0.9, 1.2], at: [0.3, 7.5, -13.5], at2: [0.3, 5.0, -13.5], fov: 56, dur: 8 } }),
        v('pro_3_1', { shot: { on: 'shadow', d: 5.2, yaw: -12, h: -2.4, side: 0.12, fov: 38, push: 0.14, dof: 0.2 } }),
        v('pro_3_2', { turn: { gando: 170 }, shot: { on: 'gando', d: 1.9, yaw: 24, h: -0.12, side: -0.16, fov: 38, shake: 0.35 }, look: { gando: 'cam' }, face: { gando: 'angry' } }),
        v('pro_3_3', { shot: { on: 'towa', d: 1.35, yaw: -20, h: 0.1, side: 0.12, fov: 34 }, look: { towa: 'mina', mina: 'towa' }, face: { mina: 'worry' } }),
        v('pro_3_4', { pose: { mina: 'reach' }, face: { mina: 'serious' }, look: { mina: 'cam' }, shot: { on: 'mina', d: 1.45, yaw: 16, side: -0.14, fov: 34, push: 0.12 } }),
      ],
    },
    { // 月の桟橋
      key: 'act_4', at: { x: 0, z: 134, yaw: 0, y: PIER_Y }, time: 0.4, fade: '#05060f', fadeIn: 1.4, stand: [0, 0.9, 0], eye: -0.9, sfx: 'bellSmall',
      actors: [{ id: 'mina', at: [0.05, -1.5, 176], face: 'cry', look: 'cam', wind: 1.5 }, { id: 'shadow', doll: 'shade', dark: 1, at: [0.6, -11.5, 180], y: 1.4, scale: 2.7, ghost: 1, tint: 0x8a6fe0, float: true, fixed: true, wind: 2.2, look: 'mina' }],
      build: (S) => { const s = makeSetProp(S.ctx, 'sword'); S.add(s, [-0.95, 0.98, -1.05], 20); s.rotation.set(Math.PI - 0.16, 0.4, 0.12); let t = 0; S.tick((dt) => { t -= dt; if (t <= 0) { t = 0.5; S.fx('spark', [(Math.random() - 0.5) * 3, 0.6 + Math.random(), -2.4], { count: 3, color: 0x9fdcff, speed: 0.6, life: 2.4 }); } }); },
      beats: [
        v('pro_4_0', { shot: { from: [-1.7, 0.42, 0.5], to: [-1.35, 0.5, 0.05], at: [0.35, 1.7, -9], fov: 48, dur: 9 } }),
        v('pro_4_1', { shot: { on: 'mina', d: 1.15, yaw: 14, h: -0.24, side: 0.12, fov: 34, push: 0.1 }, pose: { mina: 'pray' }, face: { mina: 'cry' } }),
        { dur: 2.2, turn: { mina: 0 }, look: { mina: 'shadow' }, shot: { from: [-0.9, 0.55, 0.7], at: [0.4, 2.1, -8], fov: 44 }, pose: { mina: 'plain' }, sfx: 'sting:memoryBeat' },
        v('pro_4_2', { turn: { mina: 178 }, look: { mina: 'cam' }, face: { mina: 'tears' }, pose: { mina: 'heart' }, shot: { on: 'mina', d: 1.02, yaw: -10, h: -0.1, side: -0.13, fov: 30, push: 0.12 },
          do: (S) => { const a = S.actor('mina'); const p = glowPillar(0.5, 26, 0xb9f4ff, 0.0); S.add(p, [0.05, 0, -1.5]); S.tick((dt, t) => { p.material.uniforms.a.value = Math.min(0.3, p.material.uniforms.a.value + dt * 0.07); }); void a; } }),
        { dur: 3.4, ghost: { mina: 0.16 }, lift: { mina: 3.4 }, pose: { mina: 'reach' }, sfx: 'sting:memoryEnd', shot: { from: [-0.6, 0.5, 0.75], at: [0.05, 1.5, -1.5], at2: [0.05, 3.6, -1.7], fov: 46, dur: 3.2 }, do: (S) => { S.fx('petal', [0, 1.5, -1.5], { count: 40, speed: 2.4, life: 4 }); S.fx('shard', [0, 1.2, -1.5], { count: 26, speed: 2, life: 3, color: 0x9ff2ff }); } },
      ],
    },
    { // 朝の寝室
      key: 'act_5a', at: { x: 520, z: 520, yaw: 0, y: 405 }, time: 8.4, fade: '#ffffff', fadeIn: 2.6, stand: [0.1, 0.95, 0], eye: 0.1, sfx: 'sting:dawn', sfxGain: 0.5,
      actors: [{ id: 'towa', at: [-1.0, -0.35, 130], pose: 'heart', face: 'worry', look: 'cam', wind: 0.12, fixed: true }, { id: 'hana', at: [2.2, -2.7, 215], pose: 'hold', hold: 'soup', face: 'gentle', look: 'cam', wind: 0.12, fixed: true, hidden: true }],
      build: (S) => { const r = buildRoom(S.ctx, { type: 'bedroom', W: 7.2, D: 6.4, H: 3.1, lamps: [[-1.9, 1.2]], rug: [0.9, -1.5, 2.6, 2.0] }); S.add(r.group, [0, 0, 0]); S.ctx.world.room = r.light; S.tick((dt) => r.tick(dt)); },
      beats: [
        { dur: 2.4, shot: { from: [0.1, 0.82, 0.95], to: [0.08, 0.95, 0.9], at: [0.3, 2.9, -2.2], at2: [-0.7, 1.4, -0.8], fov: 52, dur: 2.8 } },
        v('pro_5a_0', { face: { towa: 'tears' }, shot: { on: 'towa', d: 1.25, yaw: 6, h: -0.1, side: 0.15, fov: 34, push: 0.1 } }),
        v('pro_5a_1', { show: ['hana'], go: { hana: [0.9, -1.35, 2.6, 200] }, shot: { on: 'hana', d: 1.8, yaw: 14, h: -0.1, side: -0.16, fov: 36, dy: -0.1 }, look: { towa: 'hana' }, face: { towa: 'smile' } }),
        v('pro_5a_2', { face: { towa: 'gentle' }, look: { towa: [-0.9, 1.7, -3.2] }, pose: { towa: 'plain' }, shot: { on: 'towa', d: 1.25, yaw: 26, h: -0.05, side: 0.16, fov: 32 } }),
      ],
    },
    { // 旅立ちの丘と、はじめての風
      key: 'act_5b', at: { x: 0, z: 540, yaw: 0 }, time: 9.0, fade: '#fff5d8', fadeIn: 1.4, stand: [0, 0, 0],
      actors: [{ id: 'gando', at: [1.05, -2.2, 205], hold: 'sword2', pose: 'carry', face: 'smile' }, { id: 'towa', at: [-0.85, -2.35, 165], face: 'smile' }, { id: 'mina', at: [0.2, -3.4, 178], y: 0.42, ghost: 0, float: true, pose: 'float', face: 'gentle', wind: 1.6, hidden: true }],
      build: (S) => petals(S, [0, 2.6, -4], 0.7),
      beats: [
        v('pro_5b_0', { shot: { on: 'gando', d: 1.9, yaw: 14, side: -0.17, fov: 34, dy: -0.12 } }),
        v('pro_5b_1', { shot: { on: 'towa', d: 1.4, yaw: -14, side: 0.17, fov: 32 }, face: { towa: 'joy' } }),
        v('pro_5b_2', { hide: ['gando', 'towa'], shot: { from: [2.6, 3.4, 5.4], to: [1.2, 6.2, 9.5], at: [0, 3, -40], at2: [0, -4, -120], fov: 52, dur: 9 } }),
        { dur: 2.8, sfx: 'sting:seed', do: (S) => wisp(S), shot: { from: [0.4, 1.62, 1.1], to: [0.3, 1.6, 0.5], at: [0.2, 1.7, -3.4], fov: 40, dur: 4 } },
        { who: 'light', ja: '……ねえ。きこえる？', en: '...Hey. Can you hear me?', id: 'st_wake_0' },
        { who: 'light', ja: 'よかった。やっと、風が……あなたに、とどいた。', en: 'Oh, good. The wind... it finally reached you.', id: 'st_wake_1', show: ['mina'], ghost: { mina: 0.6 }, do: (S) => { if (S.wisp) S.wisp.userData.end = true; }, shot: { on: 'mina', d: 1.9, yaw: 10, side: 0.14, fov: 36, push: 0.1 } },
        { who: 'mina', ja: 'ミナだよ。からだは、まだお城の中。でもね、声だけ……風にのって、逃げてきちゃった。', en: "It's me, Mina. My body is still in the castle. But my voice... I rode the wind and slipped away.", id: 'st_wake_2', face: { mina: 'joy' }, shot: { on: 'mina', d: 1.35, yaw: -8, side: -0.14, fov: 32 } },
        { who: 'mina', ja: 'いっしょに行こう？ こんどは、わたしが……あなたの道を、てらすから。', en: "Let's go together. This time, I'll be the one who lights your way.", id: 'st_wake_3', pose: { mina: 'reach' }, face: { mina: 'gentle' }, shot: { on: 'mina', d: 1.7, yaw: 6, side: 0.12, fov: 34, push: 0.14 } },
        { dur: 2.0, ghost: { mina: 0 }, shot: { from: [0.3, 1.6, 0.4], at: [0.2, 1.9, -3.4], at2: [0, 0.5, -30], fov: 46, dur: 2.6 }, sfx: 'sting:region' },
      ],
    },
  ].map((a) => { const d = T[a.key]; if (d) { a.title = [d.title.ja, d.title.en]; a.era = [ERA(d.era.ja), ERA(d.era.en)]; } return a; }),
  end: { at: (ctx) => { const s = ctx.world?.spawnPoints?.player || { x: 0, z: 540, yaw: 0 }; return { x: s.x, z: s.z, yaw: s.yaw || 0 }; }, time: 9.0, fade: '#fff6dc', fadeIn: 1.2 },
};
function ERA(s) { return s.replace(/^第.幕\s*·\s*/, '').replace(/^ACT [IV]+\s*·\s*/, ''); }

/** 風のあかり：小さな光が、くるりと回って目の前へ来る */
function wisp(S) {
  const m = S.wisp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.2, 2.3), fog: false })); m.name = 'glow-wisp'; m.userData.own = true; S.add(m, [2.4, 0.6, -6]);
  const ring = glowRing(0.16, 0.006, 0x9ff2ff, 0.8); m.add(ring); let e = 0;
  S.tick((dt) => { if (m.userData.end) { m.scale.multiplyScalar(Math.exp(-dt * 5)); if (m.scale.x < 0.02) { m.visible = false; return; } } const t = (m.userData.t = (m.userData.t || 0) + dt), k = Math.min(1, t / 2.6), a = (1 - k) * 7; const p = S.world([0.2 + Math.cos(a) * 2.6 * (1 - k), 1.25 + 0.5 * k + Math.sin(t * 2) * 0.05, -3.4 + Math.sin(a) * 2.6 * (1 - k)]); m.position.copy(p); ring.rotation.set(t * 1.3, t, 0); e -= dt; if (e <= 0) { e = 0.05; S.fx('spark', [0, 0, 0], { count: 0 }); S.ctx.world.fx?.emit?.('spark', p, { count: 2, color: 0x9ff2ff, speed: 0.35, life: 1.1 }); } });
}
