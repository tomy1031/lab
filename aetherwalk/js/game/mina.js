// js/game/mina.js — いつもとなりにいるミナ。動いているあいだは小さな光、立ち止まると姿を見せる。塔が鳴るたびに体と力がもどる。
// 力：1 のぼり風（跳んだまま押しつづけると空へ）／2 風の手当て（見切り・受け流しで回復）／3 追い風（連撃の締めに旋風）／4 ふたりの蒼嵐
import * as THREE from 'three';
import { emit, fx, flash, heightAt, groundAt, playerPos } from './util.js';
import { isEn, t } from '../core/i18n.js';
import { BARKS } from './story.data.js';
import { GFX } from '../core/gfx.js';
import { glowBlend } from '../world/art.js';

const DEG = Math.PI / 180, AGAIN = new Set(['fight', 'win', 'low', 'perfect', 'idle', 'fire', 'respawn', 'glide', 'after', 'dusk', 'night', 'dawn', 'chest']);
const FACE = { fight: 'serious', win: 'joy', low: 'worry', perfect: 'surprised', respawn: 'tears', glide: 'joy', horse: 'smile', climb: 'worry', near_memory: 'surprised', after_memory: 'gentle', chest: 'joy', shrine: 'joy', whale: 'surprised', fire: 'gentle', dusk: 'gentle', night: 'gentle' };
const POSE = { win: 'cheer', chest: 'cheer', shrine: 'cheer', near_memory: 'reach', fire: 'clasp', low: 'heart', respawn: 'heart', whale: 'cheer' };

export function createMina(ctx, G) {
  const root = new THREE.Group(); root.name = 'game:mina'; ctx.scene?.add(root);
  const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _to = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  // 光のすがた：芯・二枚の羽のような輪・にじみ
  const orb = new THREE.Group(); orb.name = 'glow-mina'; root.add(orb);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 2.3, 2.4), fog: false })); orb.add(core);
  const ringM = () => glowBlend(new THREE.MeshBasicMaterial({ color: 0x9ff2ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const wingG = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.03, 0.06, 0.1, 0.1, 0.14, 0.07); s.bezierCurveTo(0.15, 0.03, 0.08, -0.02, 0, 0); return new THREE.ShapeGeometry(s, 8); })();
  const wL = new THREE.Mesh(wingG, ringM()), wR = new THREE.Mesh(wingG, wL.material); wR.scale.x = -1; const wl2 = new THREE.Mesh(wingG, wL.material), wr2 = new THREE.Mesh(wingG, wL.material); wl2.scale.set(0.7, -0.7, 0.7); wr2.scale.set(-0.7, -0.7, 0.7);
  const wingsL = new THREE.Group(), wingsR = new THREE.Group(); wingsL.add(wL, wl2); wingsR.add(wR, wr2); orb.add(wingsL, wingsR);
  let halo = null;
  // 人のすがた
  const holder = new THREE.Group(); holder.name = 'game:mina-body'; root.add(holder); let doll = null, bodyK = 0, bodyWant = false, bodyYaw = 0, solidNow = false;

  let clock = 0, still = 0, orbInit = false, vis = 1, trailT = 0, coolT = 9, talkT = 0, mood = null, comfortT = 0, lineNow = null, dance = 0, liftT = 0, liftCd = 0, holdA = 0, armed = false, whirlCd = 0, healCd = 0, hadFight = 0, idleN = 0, perfectN = 0, startT = 6, airT = 0, waiting = null, waitT = 0;
  const last = new Map(), flags = () => { const f = G.quest.flags; return f.barks || (f.barks = {}); };
  const towers = () => Object.values(G.quest.towers).filter(Boolean).length;
  const here = () => G.quest.flags.prologueSeen || G.quest.stage > 2 || ctx.flags?.desktop || ctx.flags?.xr;
  const quiet = () => G.cine.active || G.vitals.dead || G.npcs?.talking || ctx.ui?.menuOpen;

  // ── ひとこと ──
  function say(when, force) {
    if (quiet() || (coolT > 0 && !force) || !here()) return false;
    const V = ctx.settings?.get?.('voiceOver') !== false ? ctx.audio?.voices : null;
    if (V?.busy) { if (force) { waiting = when; waitT = 9; } return false; } // ほかの人の声をさえぎらない。だいじなひとことは、終わるまで待って言う
    const n = towers(), done = flags(), now = clock, end = G.quest.stage >= 6;
    const ok = BARKS.filter((b) => b.when === when && (b.n || 0) <= n && !(end && (b.n === 4 || /^b_(idle[4-7]|town|tower1|low2|fight2|glide2)$/.test(b.id)))).filter((b) => (!done[b.id] ? true : AGAIN.has(when) && now - (last.get(b.id) ?? -999) > 420));
    if (!ok.length) return false;
    const fresh = ok.filter((b) => !done[b.id]), B = (fresh.length ? fresh : ok)[fresh.length ? 0 : (Math.random() * ok.length) | 0];
    done[B.id] = 1; last.set(B.id, now); const en = isEn(ctx), line = en ? B.en : B.ja; talkT = Math.max(2.8, 1.4 + line.length * (en ? 0.055 : 0.115), (V?.duration?.(B.id, line) || 0) + 0.6); coolT = talkT + (force ? 14 : 26);
    mood = { face: FACE[when] || 'smile', pose: POSE[when] || 'talk', t: talkT }; lineNow = B;
    emit(ctx, 'ui:bark', { id: B.id, name: t(ctx, 'ミナ', 'Mina'), line, sec: talkT });
    if (ctx.settings?.get?.('voiceOver') !== false) { if (!(V && V.play(B.id, line))) try { ctx.audio?.play?.('voice', { pitch: 1.24, n: Math.min(8, Math.max(3, Math.round(line.length / 5))), gain: 0.5 }); } catch { /* 音が無くても進む */ } }
    return true;
  }

  const on = (n, f) => ctx.events?.on?.(n, (p) => { try { f(p || {}); } catch (e) { ctx.report?.('mina.' + n + ': ' + e.message); } });
  on('region:enter', (p) => { if (clock > 4) say('region:' + p.region); });
  on('time:phase', (p) => { if (p.phase !== 'day') say(p.phase); });
  on('enemy:alert', () => { hadFight = 1; say('fight'); });
  on('player:damage', (p) => { hadFight = 1; if (G.vitals.hp > 0 && G.vitals.hp <= G.vitals.maxHp * 0.34) say('low', coolT < 18); });
  on('player:respawn', () => setTimeout(() => say('respawn', true), 1600));
  on('player:glide', (p) => { if (p.on) say('glide'); });
  on('chest:open', () => setTimeout(() => say('chest'), 1400));
  on('shrine:complete', (p) => { if (p.first !== false) setTimeout(() => say('shrine', true), 2600); });
  on('sky:whale', () => say('whale', true));
  on('cine:start', () => { root.visible = false; bodyK = 0; orbInit = false; if (doll) holder.visible = false; });
  on('memory:end', () => setTimeout(() => say('after_memory', true), 4200));
  on('parry:perfect', () => care()); on('dodge:just', () => care());
  on('arts:hit', (p) => { if (p.finish && p.pos && towers() >= 3 && whirlCd <= 0) whirl(p.pos); });
  on('arts:use', (p) => { if (p.id === 'storm' && towers() >= 4) dance = 2.2; });
  on('arts:stormEnd', () => { if (dance > 0) duet(); });

  // ── 力 ──
  function care() {
    if (++perfectN % 4 === 1) say('perfect');
    if (towers() < 2 || healCd > 0) return; healCd = 1.2;
    const V = G.vitals; if (V.hp < V.maxHp) V.heal(1);
    playerPos(ctx, _p); fx(ctx, 'heal', _v.set(_p.x, _p.y + 1, _p.z), { count: 14, speed: 1.2, life: 1.4 }); streak(_v.set(_p.x, _p.y + 1.1, _p.z), 0x9dffce);
  }
  const streak = (to, color) => { try { ctx.world.fx.ribbon(orb.position.clone(), to.clone(), { color, life: 0.7 }); } catch { /* */ } };
  function blow(e, damage, launch, push) {
    playerPos(ctx, _p); const dir = _w.set(e.pos.x - _p.x, 0.4, e.pos.z - _p.z).normalize().clone(), c = e.center || e.pos;
    const target = e.target; if (!target) return; target.onHit({ source: 'player', itemId: 'mina', type: 'magic', damage, element: 'wind', point: c.clone(), dir, speed: 6.5, hand: 'right', part: 'body', art: 'mina', finish: true, stun: 0.9, launch, push, bypassGuard: true });
  }
  /** 追い風：締めの一撃のあと、ミナの旋風が敵をまきこんで浮かす */
  function whirl(at) {
    whirlCd = 5; const c = at.clone(); streak(c, 0x9ff2ff);
    setTimeout(() => {
      if (G.cine.active) return; ctx.audio?.play?.('gust', { gain: 0.6, pos: c }); spin.push({ c, t: 0, T: 0.9, r: 1.9, h: 3.4 });
      fx(ctx, 'gust', c, { count: 16, speed: 5, dir: UP, spread: 0.4 }); fx(ctx, 'petal', c, { count: 18, speed: 3, life: 1.8 });
      for (const e of G.enemies.list.slice()) if (e.state !== 'dead' && e.pos.distanceTo(c) < 3.6) blow(e, 3 + G.vitals.level * 0.5, 5, 2);
    }, 190);
  }
  /** ふたりの蒼嵐：舞いおわりに、花の嵐がひろがる */
  function duet() {
    dance = 0.8; playerPos(ctx, _p); const c = _p.clone().setY(_p.y + 1);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; setTimeout(() => { fx(ctx, 'petal', _v.set(c.x + Math.sin(a) * 4, c.y + 1, c.z + Math.cos(a) * 4), { count: 30, speed: 5, life: 3 }); spin.push({ c: new THREE.Vector3(c.x + Math.sin(a) * 5, c.y - 1, c.z + Math.cos(a) * 5), t: 0, T: 1.1, r: 1.5, h: 5 }); }, i * 60); }
    flash(ctx, c, { color: 0x9ff2ff, size: 14, life: 0.8 }); if (ctx.post?.fx) ctx.post.fx.flash = 0.4;
    for (const e of G.enemies.list.slice()) if (e.state !== 'dead' && e.pos.distanceTo(c) < 13) blow(e, 10 + G.vitals.level, 6, 5);
  }
  // 旋風の形：らせんの帯
  const spin = [], spinG = (() => { const N = 40, p = [], u = [], ix = []; for (let i = 0; i <= N; i++) { const k = i / N, a = k * Math.PI * 3.2, r = 0.35 + 0.65 * k; for (const s of [0, 1]) { p.push(Math.sin(a) * r, k + s * 0.16, Math.cos(a) * r); u.push(k, s); } if (i < N) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; })();
  const spinMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k; varying vec2 u; void main(){ float e=sin(u.y*3.1416); float n=.45+.55*sin(u.x*46.+k*30.)*sin(u.y*9.+u.x*17.); float a=smoothstep(0.,.25,k)*(1.-k)*e*e*smoothstep(0.,.2,u.x)*(1.-u.x*.6)*n; gl_FragColor=vec4(vec3(.42,1.0,1.08)*a*.95,1.); }' });
  const pool = []; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(spinG, spinMat()); m.visible = false; m.name = 'glow-whirl'; m.frustumCulled = false; root.add(m); pool.push(m); }
  function spins(dt) {
    let n = 0; for (let i = spin.length - 1; i >= 0; i--) { const s = spin[i]; s.t += dt; if (s.t >= s.T) spin.splice(i, 1); }
    for (const s of spin) for (let j = 0; j < 3 && n < pool.length; j++) { const m = pool[n++], k = s.t / s.T; m.visible = true; m.position.copy(s.c); m.position.y -= 0.6; m.rotation.y = -s.t * 13 + j * 2.09; const r = s.r * (0.6 + k * 0.7); m.scale.set(r, s.h * (0.4 + k * 0.7), r); m.material.uniforms.k.value = k; }
    for (; n < pool.length; n++) pool[n].visible = false;
  }
  /** のぼり風：跳んだまま A／Space を押しつづける */
  function rising(dt) {
    const P = ctx.player, I = ctx.input; liftCd -= dt; if (P.grounded) { airT = 0; } else airT += dt;
    if (I.justPressed('a')) { armed = P.grounded || airT < 0.12; holdA = 0; }
    if (I.pressed('a') && armed) holdA += dt; else holdA = 0; if (!I.pressed('a')) armed = false;
    if (towers() < 1 || liftCd > 0 || P.riding || P.climbing || P.gliding || G.interiors?.active) return;
    if (holdA > 0.42 && !P.grounded) {
      armed = false; holdA = 0; liftCd = 12; liftT = 1; playerPos(ctx, _p); P.bodySim.B.vy = 14.5; P.bodySim.B.fallStartY = _p.y + 12;
      const c = _p.clone(); spin.push({ c, t: 0, T: 1.3, r: 2, h: 9 }, { c, t: -0.15, T: 1.4, r: 1.3, h: 13 }); fx(ctx, 'gust', c, { count: 26, speed: 9, dir: UP, spread: 0.3 }); fx(ctx, 'petal', c, { count: 26, speed: 5, dir: UP, life: 2.6 }); fx(ctx, 'dust', c, { count: 20, speed: 4 });
      ctx.audio?.play?.('gust', { gain: 0.9 }); ctx.input.haptic('left', 0.5, 120); ctx.input.haptic('right', 0.5, 120); emit(ctx, 'mina:lift', {}); if (ctx.post?.fx) ctx.post.fx.wind = 1; setTimeout(() => { if (ctx.post?.fx) ctx.post.fx.wind = 0; }, 900);
      if (!flags().k_lift) { flags().k_lift = 1; emit(ctx, 'ui:toast', { text: ctx.flags?.xr ? t(ctx, '腕を広げて滑空', 'Spread your arms to glide') : t(ctx, 'もう一度 Space で滑空', 'Press Space again to glide'), sub: '', kind: 'info', ms: 3500 }); }
    }
  }

  // ── すがた ──
  function ensureDoll() { if (doll) return doll; const i = ctx.world?.polyfork?.spawnAnimated?.('doll_mina', { scale: 1 }); if (!i) return null; doll = i; i.ghost?.(0x9fefff, 0); holder.add(i.root); holder.visible = false; return i; }
  function look(dt, moving, combat) {
    const n = towers(), end = G.quest.stage >= 6, H = ctx.input.head; const yaw = H.yaw || 0;
    still = moving || combat ? 0 : still + dt;
    const inn = !!G.interiors?.active, busy = quiet() || ctx.player.riding || ctx.player.gliding || ctx.player.climbing || !ctx.player.grounded || inn;
    bodyWant = !busy && n >= 1 && (dance > 0 || (!combat && still > (talkT > 0 ? 0.6 : 2.4)));
    // 光の場所：右ななめ前、目の高さ。歩くと少しおくれてついてくる
    const a = yaw + 0.5, d = combat ? 2.6 : 1.9; _to.set(_p.x + Math.sin(a) * d, H.pos.y + 0.12 + Math.sin(clock * 1.6) * 0.08 + (combat ? 0.5 : 0), _p.z - Math.cos(a) * d);
    _to.x += Math.sin(clock * 0.9) * 0.18; _to.z += Math.cos(clock * 0.73) * 0.18; const gy = heightAt(ctx, _to.x, _to.z) + 0.5; if (_to.y < gy && !inn) _to.y = gy;
    if (!orbInit || orb.position.distanceTo(_to) > 26) { orb.position.copy(_to); orbInit = true; } else orb.position.lerp(_to, 1 - Math.exp(-dt * (moving ? 5 : 2.6)));
    if (bodyWant && ensureDoll()) {
      if (bodyK < 0.02) { // 出てくる場所を決める（足場があり、近すぎない所）
        let best = null; for (const s of [-0.4, 0.36, -0.75, 0.75, -1.3, 1.3]) { const b = yaw + s, x = _p.x + Math.sin(b) * 2.5, z = _p.z - Math.cos(b) * 2.5, y = groundAt(ctx, x, z, _p.y + 0.8); if (Math.abs(y - _p.y) < 0.55 && !blocked(x, z)) { best = [x, y, z]; break; } }
        if (best) { holder.position.set(...best); bodyYaw = Math.atan2(_p.x - best[0], -(_p.z - best[2])); holder.rotation.y = -bodyYaw; fx(ctx, 'spark', _v.set(best[0], best[1] + 1, best[2]), { count: 20, color: 0x9ff2ff, speed: 1, life: 1.2 }); } else bodyWant = false;
      } else if (holder.position.distanceTo(_p) > 4.6 || holder.position.distanceTo(_p) < 0.7) bodyWant = false;
    }
    const was = bodyK; bodyK += ((bodyWant ? 1 : 0) - bodyK) * (1 - Math.exp(-dt * (bodyWant ? 2.6 : 7))); if (bodyK < 0.02 && !bodyWant) bodyK = 0;
    if (doll) {
      holder.visible = bodyK > 0.02;
      if (holder.visible) {
        const full = end || n >= 3; if (bodyWant && was < 0.03) { doll.setPose(mood?.pose || 'idle', 0.01); doll.face('smile'); }
        if (full && bodyK > 0.97 && !solidNow) { doll.solid(); solidNow = true; } else if ((!full || bodyK < 0.95) && solidNow) { doll.ghost(0x9fefff, 0.99); solidNow = false; }
        if (!solidNow && doll.ghostMat) doll.ghostMat.opacity = bodyK * (full ? 0.99 : n >= 2 ? 0.8 : 0.5);
        const want = Math.atan2(_p.x - holder.position.x, -(_p.z - holder.position.z)); let dy = want - bodyYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (Math.abs(dy) > 0.5) bodyYaw += dy * Math.min(1, dt * 2.5); holder.rotation.y = -bodyYaw;
        if (dance > 0) doll.setPose('dance', 0.2); else if (mood) { doll.setPose(mood.pose, 0.4); doll.face(mood.face); } else { doll.setPose(IDLES[(clock / 7 | 0) % IDLES.length], 0.7); doll.face(['smile', 'gentle', 'neutral', 'smile'][(clock / 5 | 0) % 4]); }
        doll.talk(talkT > 0.6 ? 1 : 0); doll.lookAt((clock / 6 | 0) % 4 === 3 && !mood ? _v.set(holder.position.x + 20, holder.position.y + 6, holder.position.z - 20) : _v.setFromMatrixPosition(ctx.camera.matrixWorld)); doll.update(dt);
      }
    }
    vis = Math.max(0, 1 - bodyK * 1.4); orb.visible = vis > 0.02 && here() && !G.cine.active && !ctx.ui?.menuOpen;
    if (orb.visible) {
      if (!halo && ctx.world?.art?.glow) { halo = ctx.world.art.glow({ color: 0x8eefff, size: GFX.post ? 0.3 : 0.2, opacity: GFX.post ? 0.5 : 0.35 }); orb.add(halo); }
      const s = vis * (talkT > 0 ? 1.15 + 0.12 * Math.sin(clock * 14) : 1); orb.scale.setScalar(s); _v.setFromMatrixPosition(ctx.camera.matrixWorld); wingsL.lookAt(_v); wingsR.lookAt(_v); const f = Math.sin(clock * (moving ? 22 : 12)) * 0.6; wingsL.rotateY(f); wingsR.rotateY(-f);
      trailT -= dt; if (trailT <= 0) { trailT = moving ? 0.05 : 0.14; fx(ctx, 'spark', orb.position, { count: 1, color: 0x9ff2ff, speed: 0.2, life: moving ? 0.9 : 1.3 }); }
    }
  }
  const IDLES = ['idle', 'back', 'clasp', 'idle', 'float', 'heart'];
  const blocked = (x, z) => { try { const c = ctx.world?.collidersNear?.(x, z, 0.4); return !!(c && c.length); } catch { return false; } };

  // ── 毎フレーム ──
  function update(dt) {
    if (!(dt > 0) || ctx.world?.isStub || ctx.flags?.autoplay) { if (!(dt > 0)) return; root.visible = false; return; }
    root.visible = true; clock += dt; coolT -= dt; talkT = Math.max(0, talkT - dt); whirlCd -= dt; healCd -= dt; dance = Math.max(0, dance - dt); if (mood && (mood.t -= dt) < -0.6) mood = null;
    playerPos(ctx, _p); const P = ctx.player, moving = (P.speed || 0) > 0.7, combat = G.enemies.inCombat();
    rising(dt); spins(dt); look(dt, moving, combat);
    if (waitT > 0) { waitT -= dt; if (waitT > 0 && !ctx.audio?.voices?.busy) { waitT = 0; say(waiting, true); } }
    // きっかけを見る
    if (startT > 0) { startT -= dt; if (startT <= 0 && G.quest.stage < 6) say('start', true); }
    if ((comfortT -= dt) > 0) return; comfortT = 0.5;
    if (combat) { hadFight = 2; return; } if (hadFight === 2) { hadFight = 0; say('win'); return; }
    if (P.riding) say('horse'); else if (P.climbing) say('climb');
    if (coolT > 0) return;
    const end = G.quest.stage >= 6; if (end && say('after')) return;
    for (const tw of ctx.world?.towns || []) if (Math.hypot(tw.x - _p.x, tw.z - _p.z) < 36 && tw.id === 'town_meadow') { if (say('town')) return; }
    for (const tw of G.towers.towers) if (!tw.awake && Math.hypot(tw.x - _p.x, tw.z - _p.z) < 60 && say('near_tower')) return;
    for (const m of G.memories.list) if (!G.memories.isFound(m.id) && Math.hypot(m.x - _p.x, m.z - _p.z) < 22 && say('near_memory')) return;
    if (_p.y > 74 && say('high')) return;
    if (still > 3) for (const c of G.checkpoints.lights || []) if (c.lit && Math.hypot(c.x - _p.x, c.z - _p.z) < 5 && say('fire')) return;
    if (still > 13) say('idle');
  }
  return { update, say, get towers() { return towers(); }, orb, holder, get body() { return bodyK; }, debug: { whirl, duet, care, show() { still = 99; } }, get line() { return lineNow; } };
}
