// js/game/king.js — 影の王との一騎打ち：剣をとった「最初の風渡りの騎士」。動きの選択は enemies.js、姿・太刀筋・間合いの変化はここ。
import * as THREE from 'three';
import { emit, fx, flash, heightAt } from './util.js';
import { t } from '../core/i18n.js';
import { makeHeldProp } from './storyProps.js';

// 太刀すじ：windup の長さはすべて避け・受けの見える時間（0.4 秒以上）を取る
const A = {
  cut: { id: 'cut', kind: 'high', windup: 0.78, damage: 4, range: [0, 3.1], arc: 95, cooldown: 1.5, recover: 0.62, pose: ['kata_right', 'kata_left'], tilt: 0.1, side: 1 },
  back: { id: 'back', kind: 'high', windup: 0.44, damage: 4, range: [0, 3.3], arc: 95, cooldown: 1.6, recover: 0.6, pose: ['kata_left', 'kata_right'], tilt: -0.12, side: -1 },
  fall: { id: 'fall', kind: 'line', windup: 0.92, damage: 7, range: [0, 3.6], length: 4.6, cooldown: 1.9, recover: 0.95, heavy: true, pose: ['kata_high', 'kata_cut'] },
  lunge: { id: 'lunge', kind: 'line', windup: 0.86, damage: 6, range: [3.4, 9.5], extra: 2.2, chargeSpeed: 17, cooldown: 1.7, recover: 0.9, dash: true, pose: ['kata_draw', 'kata_lunge'] },
  wave: { id: 'wave', kind: 'line', windup: 1.05, damage: 5, range: [4.5, 14], length: 15, cooldown: 2.0, recover: 0.8, pose: ['kata_high', 'kata_cut'], wave: true },
};
const CALM = new THREE.Color(0x6f62a8), HOT = new THREE.Color(0x9a4cc8), RED = new THREE.Color(0xff2f52);     // 赤は「くるぞ」の合図だけに使う
const chain = (a, next, gap) => Object.assign({}, a, { id: a.id + '+' + next.id, chain: next.id, chainGap: gap });
const SETS = [
  [A.cut, chain(A.cut, A.back, 0.24), A.fall, A.lunge, A.back],
  [chain(A.cut, A.back, 0.2), chain(A.back, A.fall, 0.28), A.fall, A.lunge, A.wave, A.back, A.cut],
  [chain(A.cut, A.back, 0.16), chain(A.back, A.fall, 0.2), chain(A.lunge, A.back, 0.24), A.wave, A.lunge, A.fall, A.back, A.cut],
];
export const KING_DEF = {
  name: '影の王', en: 'THE SHADOW KING', hp: 150, radius: 0.5, height: 2.3, speed: 2.7, turn: 6.5, keep: 2.5, center: 1.15, exp: 600, gold: 500,
  king: true, heavy: true, nimble: true, canGuard: true, miniboss: true, attacks: SETS[0], drops: [],
};
const BARK = { near: ['その構え……。あの日の、わたしに似ている。', 'That stance... You remind me of who I was.'], p1: ['よい風だ。だが――まだ、軽い！', 'A good wind. But still -- too light!'], p2: ['なぜ、倒れぬ。なぜ、おまえの風は……消えぬ！', "Why won't you fall? Why won't your wind... die!"], parry: ['……見事。', '...Well struck.'], down: ['ああ……。この、風は……。', 'Ah... This wind...'] };

export function createKing(ctx, G) {
  const E = G.enemies; let e = null, m = null, phase = 0, then = null, downT = 0, parries = 0, vanishCd = 6, blink = null, emberT = 0;
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), arcs = [], waves = [];
  const say = (k, sec = 3.4) => emit(ctx, 'ui:bark', { id: 'king_' + k, name: t(ctx, '影の王', 'The Shadow King'), line: t(ctx, ...BARK[k]), sec, tone: 'dark' });

  // 太刀すじの光：扇の帯（赤）
  const arcG = (() => { const N = 34, p = [], u = [], ix = []; for (let i = 0; i <= N; i++) { const k = i / N, a = (k - 0.5) * 2.5; for (const r of [1.15, 2.75]) { p.push(Math.sin(a) * r, 0, -Math.cos(a) * r); u.push(k, r > 2 ? 1 : 0); } if (i < N) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; })();
  const arcMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, s: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float k,s; varying vec2 u; void main(){ float x=s>0.?u.x:1.-u.x; float head=smoothstep(0.,.5,k)*1.25; float a=smoothstep(head-.75,head,x)*step(x,head)*(1.-smoothstep(.45,1.,k)); a*=pow(u.y,2.2)*smoothstep(1.,.93,u.y)*3.; gl_FragColor=vec4(mix(vec3(1.4,.12,.22),vec3(1.8,1.2,1.2),pow(u.y,9.))*a,1.); }' });
  for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(arcG, arcMat()); o.visible = false; o.name = 'glow-king'; o.frustumCulled = false; ctx.scene.add(o); arcs.push({ o, t: 9, T: 0.36 }); }
  function arc(at) { const a = arcs.reduce((x, y) => (x.t > y.t ? x : y)); a.t = 0; a.o.visible = true; a.o.position.set(e.pos.x, e.pos.y + 1.28, e.pos.z); a.o.rotation.set(0, -e.yaw, 0); if (at.kind === 'line') { a.o.rotateZ(Math.PI / 2 - 0.12); a.o.material.uniforms.s.value = -1; } else { a.o.rotateZ((at.tilt || 0) * 2); a.o.material.uniforms.s.value = at.side > 0 ? -1 : 1; } a.o.scale.setScalar(1.12); }

  /** 敵として置く体（人形＋剣）。enemies.js の型にあわせた口だけを持つ */
  function body() {
    const inst = ctx.world.polyfork.spawnAnimated('doll_shade', { scale: 1.3 }); if (!inst) return null;
    const root = new THREE.Group(), spin = new THREE.Group(); root.name = 'enemy:shade'; root.add(spin); spin.add(inst.root); inst.ghost?.(0x6f62a8, 1, 1); inst.wind = 1.6; inst.near = true;
    const sw = makeHeldProp(ctx, 'sword'); if (sw) { sw.scale.set(1.15, 1.35, 1.15); (inst.bones?.haR || spin).add(sw); }
    const edge = ctx.world.art?.glow?.({ color: 0xff3b5c, size: 0.9, opacity: 0 }); if (edge && sw) { edge.position.y = 0.6; sw.add(edge); }
    inst.setPose('kata_ready', 0.01); return { type: 'shade', root, spin, inst, sw, edge, glow: null, setArms() {}, setMelt() {}, setDanger(b) { this.dg = b; }, setHurt(b) { if (b) inst.flash = 1; }, animate };
  }
  function animate(en, dt) {
    const i = m.inst, a = en.atk, st = en.state; let pose = 'kata_ready', f = 0.28;
    if (st === 'windup' && a) { pose = a.pose[0]; f = Math.min(0.34, en.wu * 0.55); }
    else if (st === 'attack' && a) { pose = a.pose[1]; f = 0.07; if (en._arc !== a.id + en.t0) { en._arc = a.id + en.t0; arc(a); if (a.wave) wave(); } }
    else if (st === 'recover' && a) { pose = a.pose[1]; f = 0.1; if (en.t > 0.4 && !en.chainNext) { pose = 'kata_ready'; f = 0.4; } }
    else if (st === 'break') { pose = 'kata_kneel'; f = 0.2; } else if (st === 'stagger') { pose = 'kata_hit'; f = 0.1; }
    else if (en.guardT > 0) { pose = 'kata_guard'; f = 0.2; } else if (Math.abs(en.speedNow) > 1.4) pose = 'kata_walk';
    if (st === 'windup' && en.pst !== 'windup') en.t0 = Math.random(); en.pst = st;
    if (!blink) i.setPose(pose, f); i.lookAt(_v.setFromMatrixPosition(ctx.camera.matrixWorld)); if (dt > 0) i.update(dt);
    for (const gm of i._gm || []) gm.uniforms.uTint.value.lerp(st === 'windup' || st === 'attack' ? RED : phase >= 2 ? HOT : CALM, Math.min(1, dt * (st === 'windup' ? 9 : 4)));
    const glowTo = st === 'windup' ? 0.9 * Math.min(1, en.t / en.wu * 1.2) : 0; if (m.edge?.material?.uniforms?.uOpacity) m.edge.material.uniforms.uOpacity.value += (glowTo - m.edge.material.uniforms.uOpacity.value) * Math.min(1, dt * 14); if (m.edge) m.edge.visible = glowTo > 0.02 || st === 'attack';
    if ((emberT -= dt) <= 0) { emberT = phase >= 2 ? 0.07 : 0.16; fx(ctx, 'ember', _v.set(en.pos.x + (Math.random() - 0.5) * 0.7, en.pos.y + 0.3 + Math.random() * 1.5, en.pos.z + (Math.random() - 0.5) * 0.7), { count: 1, color: 0x9a6cff, speed: 0.7, life: 1.3 }); }
    if (blink) { blink.t += dt; const k = blink.t / 0.42; m.root.visible = k < 0.12 || k > 0.8; if (!blink.moved && k >= 0.45) { blink.moved = true; en.pos.set(blink.x, heightAt(ctx, blink.x, blink.z), blink.z); fx(ctx, 'smoke', _v.copy(en.pos).setY(en.pos.y + 1), { count: 16, color: 0x2a0a14, speed: 1.6, life: 0.8 }); } if (k >= 1) { blink = null; m.root.visible = true; en.atkCd = Math.min(en.atkCd, 0.25); } }
  }
  /** 風の刃：地をはしる赤い三日月 */
  function wave() { const o = new THREE.Mesh(arcG, arcMat()); o.material.uniforms.k.value = 0.42; o.material.uniforms.s.value = 1; o.name = 'glow-king'; o.frustumCulled = false; o.position.set(e.pos.x, e.pos.y + 1, e.pos.z); o.rotation.set(0, -e.yaw, 0); o.rotateZ(Math.PI / 2); o.scale.setScalar(0.62); ctx.scene.add(o); waves.push({ o, t: 0, x: Math.sin(e.yaw), z: -Math.cos(e.yaw) }); ctx.audio?.play?.('gust', { gain: 0.8, pos: e.pos }); }
  /** 影渡り：煙になって、横か後ろへまわる */
  function vanish(d) {
    const P = ctx.player.pos, yaw = ctx.input.head.yaw || 0, a = yaw + (d > 7 ? 0 : (Math.random() < 0.5 ? 1 : -1) * 1.15), r = 2.9; const x = P.x + Math.sin(a) * r, z = P.z - Math.cos(a) * r;
    if (Math.abs(heightAt(ctx, x, z) - P.y) > 1.2 || ctx.world.isBlocked?.(x, z, 0.4)) return false;
    fx(ctx, 'smoke', _v.copy(e.pos).setY(e.pos.y + 1), { count: 22, color: 0x2a0a14, speed: 2, life: 0.9 }); fx(ctx, 'ember', _v, { count: 14, color: 0xff3a5c, speed: 3 }); ctx.audio?.play?.('dodge', { gain: 0.7, pos: e.pos }); blink = { t: 0, x, z, moved: false }; return true;
  }

  const K = {
    get active() { return !!e; }, get e() { return e; }, get phase() { return phase; },
    start(x, z, done) {
      if (e) return true; m = body(); if (!m) return false; then = done; phase = 0; parries = 0; downT = 0; vanishCd = 7; blink = null;
      const def = Object.assign({}, KING_DEF, { attacks: SETS[0] });
      e = E.spawn('shade', x, z, { def, model: m, force: true, tag: 'king', state: 'chase', noDrops: true, hp: def.hp + (G.vitals.level || 1) * 9, level: 15, onDown: down }); if (!e) { m = null; return false; }
      e.atkCd = 1.6; if (ctx.world.fill !== undefined) ctx.world.fill = [0.2, 0.18, 0.24]; emit(ctx, 'king:start', {}); setTimeout(() => e && say('near'), 3600); return true;
    },
    stop() { if (e) E.remove(e); e = null; m = null; blink = null; if (ctx.world.fill) ctx.world.fill = null; for (const w of waves.splice(0)) w.o.removeFromParent(); },
    update(dt) {
      for (const a of arcs) if (a.t < a.T) { a.t += dt; a.o.material.uniforms.k.value = Math.min(1, a.t / a.T); if (a.t >= a.T) a.o.visible = false; }
      for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt; w.o.position.x += w.x * 22 * dt; w.o.position.z += w.z * 22 * dt; w.o.material.uniforms.k.value = 0.42 + w.t * 0.75; if (w.t > 0.72) { w.o.removeFromParent(); w.o.material.dispose(); waves.splice(i, 1); } }
      if (!e || dt <= 0) return;
      if (downT > 0) { downT -= dt; if (downT <= 0) { const f = then; K.stop(); f && f(); } return; }
      if (e.state === 'dead') { K.stop(); return; }
      const k = e.hp / e.maxHp, P = ctx.player.pos, d = Math.hypot(P.x - e.pos.x, P.z - e.pos.z);
      const p = k < 0.34 ? 2 : k < 0.68 ? 1 : 0;
      if (p > phase) { phase = p; e.def.attacks = SETS[p]; e.def.speed = 2.7 + p * 0.45; vanishCd = 1; say('p' + p); flash(ctx, _v.copy(e.center), { color: 0xff3b5c, size: 9, life: 0.7 }); fx(ctx, 'ember', e.center, { count: 50, color: 0xff3a5c, speed: 6, life: 1.6 }); fx(ctx, 'ring', e.pos, { color: 0xff3b5c, size: 2.4 }); if (ctx.post?.fx) ctx.post.fx.flash = 0.25; ctx.slowmo?.(0.35, 0.5); if (d < 4) { _w.set(P.x - e.pos.x, 0, P.z - e.pos.z).normalize(); ctx.player.addImpulse?.(_w.x * 4, _w.z * 4); } }
      if ((vanishCd -= dt) <= 0 && !blink && e.state === 'chase' && (d > 6 || phase > 0)) vanishCd = vanish(d) ? 8.5 - phase * 2 : 1.5;
      if (phase === 2) e.atkCd -= dt * 0.35;
    },
  };
  function down() {
    downT = 2.3; say('down', 2.2); ctx.slowmo?.(0.12, 0.9); if (ctx.post?.fx) ctx.post.fx.flash = 0.7; flash(ctx, e.center, { color: 0xfff1e0, size: 12, life: 0.9 }); fx(ctx, 'ember', e.center, { count: 60, color: 0xff3a5c, speed: 6, life: 2 }); fx(ctx, 'petal', e.center, { count: 40, speed: 4, life: 3 }); emit(ctx, 'king:down', {});
  }
  ctx.events?.on?.('parry:perfect', (p) => { if (e && p.enemyId === e.id && ++parries === 2) say('parry', 2.2); });
  ctx.events?.on?.('player:respawn', () => K.stop());
  return K;
}
