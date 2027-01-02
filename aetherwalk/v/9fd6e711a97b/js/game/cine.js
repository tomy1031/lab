// js/game/cine.js — 物語の場面：人を立たせ、カメラで見せ、字幕と声で進める。導入・記憶・塔・結末のどれも、ここで動く。
//
// 場面 = { id, mode, acts:[幕], after }     幕 = { at:{x,z,yaw,y?}, time, fade, actors, build, beats, stand, room, storm, ... }
// 座標は幕ごとの手もとの座標 [x, y, z]：+x が右、−z が奥（at.yaw の向き）、y は at の地面からの高さ。
// 拍（beat）= { who, ja, en, id(声), shot, pose, face, look, go, ghost, show, hide, do, dur, wait, title }
// shot = { on:'mina', d, yaw, h, side, fov, push } … その人の顔に寄る ／ { from:[], at:[]|'mina', to, at2, fov, fov2 } … 自分で決める
// VR ではカメラを動かさない（酔わないように）。幕の stand に立ち、目の前で場面が起きる。幕の変わり目だけ、ゆっくり暗くする。
import * as THREE from 'three';
import { heightAt, groundAt, emit, fx, flash } from './util.js';
import { isEn } from '../core/i18n.js';
import { CAST } from './cast.js';
import { makeHeldProp } from './storyProps.js';

const DEG = Math.PI / 180;
const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createCine(ctx, G) {
  const stage = new THREE.Group(); stage.name = 'game:cine'; ctx.scene?.add(stage);
  const fadeMat = new THREE.MeshBasicMaterial({ color: 0x04060d, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false });
  const fadeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), fadeMat);
  fadeSphere.name = 'ui:cine-fade'; fadeSphere.renderOrder = 999; fadeSphere.visible = false; fadeSphere.frustumCulled = false; ctx.scene?.add(fadeSphere);

  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  let S = null;            // 動いている場面
  const fade = { k: 0, to: 0, speed: 2, color: '#04060d', cb: null };
  const vrNow = () => !!(ctx.flags?.xr || ctx.renderer?.xr?.isPresenting);

  // ── 手もとの座標 → 世界 ──
  function world(l, out = new THREE.Vector3(), ground = false) {
    const o = S.o, x = l[0], z = l.length > 2 ? l[2] : l[1], y = l.length > 2 ? l[1] : 0;
    out.set(o.x + o.c * x - o.s * z, 0, o.z + o.s * x + o.c * z);
    out.y = ground && o.floor === null ? groundAt(ctx, out.x, out.z, o.y + 1.2) + y : o.y + y;
    return out;
  }
  const yawOut = (y) => y + S.o.yaw;

  // ── 人 ──
  function addActor(d) {
    const pf = ctx.world?.polyfork, key = d.model || 'doll_' + (d.doll || d.id);
    const holder = new THREE.Group(); stage.add(holder);
    const A = { d, id: d.id, holder, inst: null, yaw: yawOut(d.at?.[2] ?? 180), tYaw: 0, look: d.look === undefined ? 'cam' : d.look, go: null, ghost: d.ghost ?? null, gk: d.ghost ?? 1, gTo: d.ghost ?? 1, vis: !d.hidden, lift: d.y || 0, liftTo: d.y || 0, props: {}, pose: d.pose || 'idle' };
    A.tYaw = A.yaw;
    const at = d.at || [0, -2, 180];
    A.lx = at[0]; A.lz = at[1];
    const make = () => {
      if (!pf) return;
      const i = d.model ? pf.spawnAnimated(key, { scale: d.scale || 1 }) : pf.spawnAnimated(key, { scale: d.scale || 1 });
      if (!i) return false;
      A.inst = i; holder.add(i.root);
      if (i.setPose) { i.setPose(A.pose, 0.01); i.face?.(d.face || 'neutral'); if (A.ghost !== null) i.ghost(d.tint || 0x9fefff, A.gk, d.dark); if ('wind' in i) i.wind = d.wind ?? 1; }
      if (d.hold) setProp(A, d.hold);
      return true;
    };
    if (!make()) pf?.whenLoaded?.(key, () => { if (S && S.actors[d.id] === A && !A.inst) make(); });
    holder.visible = A.vis;
    S.actors[d.id] = A;
    place(A);
    return A;
  }
  function place(A) {
    world([A.lx, 0, A.lz], _v, !A.d.fixed);
    A.holder.position.set(_v.x, _v.y + A.lift, _v.z);
    A.holder.rotation.y = -A.yaw * DEG;
  }
  function setProp(A, name) {
    for (const k in A.props) A.props[k].visible = false;
    if (!name) return;
    if (!A.props[name]) { const p = makeHeldProp(ctx, name); if (!p) return; (A.inst?.bones?.[p.userData.bone || 'chest'] || A.holder).add(p); A.props[name] = p; }
    A.props[name].visible = true;
  }
  const headOf = (A, out) => { const i = A.inst; if (i?.headPos && i.bones?.head) { i.bones.head.getWorldPosition(out); out.y += 0.1 * (A.d.scale || 1); return out; } return out.copy(A.holder.position).setY(A.holder.position.y + (A.d.eye || 1.5) * (A.d.scale || 1)); };

  // ── 幕 ──
  function enterAct(i, beat = 0) {
    const act = S.scene.acts[i];
    clearStage();
    S.ai = i; S.act = act; S.at = 0; S.shot = null; S.pets = [];
    const at = typeof act.at === 'function' ? act.at(ctx, G) : act.at || S.home;
    const yaw = (at.yaw || 0) * DEG;
    S.o = { x: at.x, z: at.z, yaw: at.yaw || 0, c: Math.cos(yaw), s: Math.sin(yaw), floor: at.y ?? null, y: at.y ?? heightAt(ctx, at.x, at.z) };
    if (act.time !== undefined) ctx.world?.setTimeOfDay?.(act.time);
    if (ctx.world) { ctx.world.room = act.room || null; ctx.world.fill = act.fill || (act.time !== undefined && (act.time < 5 || act.time > 19) ? [0.3, 0.34, 0.46] : [0.07, 0.065, 0.06]); }
    // 立つ場所（VR はここで見る。PC は、草や地形がこのまわりに作られる）
    const st = (vrNow() && act.standVr) || act.stand || [0, 0, 0], sw = world([st[0], 0, st[1]], _v, true), eye = act.eye || 0; if (act.air) sw.y = heightAt(ctx, sw.x, sw.z);
    if (S.move !== false) {
      ctx.player?.teleport?.(sw.x, sw.z, yawOut(st[2] || 0), sw.y + eye);
      if (!vrNow()) ctx.input?.virtual?.setLook?.(yawOut(st[2] || 0), 0);
    }
    for (const d of act.actors || []) addActor(d);
    hidePeople();
    if (act.build) { try { act.build(api); } catch (e) { ctx.report?.('cine.build: ' + e.message); } }
    if (act.sfx) try { ctx.audio?.play?.(act.sfx, { gain: act.sfxGain ?? 0.6 }); } catch { /* 音が無くても進む */ }
    emit(ctx, 'cine:act', { i, of: S.scene.acts.length, title: act.title || null, era: act.era || null });
    setFade(act.fade || '#04060d', 0, act.fadeIn ?? 1);
    enterBeat(beat);
  }
  function enterBeat(i) {
    const B = S.act.beats[i]; if (!B) return nextAct();
    S.bi = i; S.beat = B; S.bt = 0; S.voiceOn = false; S.ended = false; S.waiting = !!B.wait; S.typed = !(B.ja || B.en); const gen = ++S.gen;
    const each = (o, fn) => { if (o) for (const k in o) { const A = S.actors[k]; if (A) fn(A, o[k]); } };
    each(B.pose, (A, p) => { A.pose = p; A.inst?.setPose?.(p, 0.45); });
    each(B.face, (A, f) => A.inst?.face?.(f));
    each(B.look, (A, l) => { A.look = l; });
    each(B.turn, (A, y) => { A.tYaw = yawOut(y); });
    each(B.go, (A, g) => { A.go = { x0: A.lx, z0: A.lz, x: g[0], z: g[1], T: g[2] || 2, t: 0, yaw: g[3], run: g[4] === 'run', after: A.pose }; });
    each(B.ghost, (A, k) => { if (A.ghost === null) A.inst?.ghost?.(A.d.tint || 0x9fefff, 1); A.ghost = k; A.gTo = k; });
    each(B.solid, (A) => { A.ghost = null; A.inst?.solid?.(); });
    each(B.lift, (A, y) => { A.liftTo = y; });
    each(B.hold, (A, p) => setProp(A, p));
    for (const k of B.show || []) { const A = S.actors[k]; if (A) { A.vis = true; A.holder.visible = true; } }
    for (const k of B.hide || []) { const A = S.actors[k]; if (A) { A.vis = false; A.holder.visible = false; } }
    if (B.shot) { S.shot = B.shot; S.st = 0; S.sT = B.shot.dur || 0; S.cut = true; }
    if (B.do) { try { B.do(api); } catch (e) { ctx.report?.('cine.do: ' + e.message); } }
    if (B.sfx) try { ctx.audio?.play?.(B.sfx, { gain: B.sfxGain ?? 0.7 }); } catch { /* */ }
    const en = isEn(ctx), line = (en ? B.en : B.ja) || '', C = CAST[B.who] || CAST.narrator;
    S.line = line;
    S.hold = B.dur ?? (line ? Math.max(2.4, 1.5 + line.length * (en ? 0.062 : 0.125)) : 2.6);
    emit(ctx, 'cine:line', { line, name: C.narrator ? '' : (B.name ? B.name[en ? 1 : 0] : en ? C.en : C.ja), who: B.who || '', color: C.color, narrator: !!C.narrator, wait: B.wait ? B.wait[en ? 1 : 0] : null, i, of: S.act.beats.length });
    // 声：録音があればそれを、なければ短い声の音を鳴らす
    const V = ctx.audio?.voices;
    if (line && ctx.settings?.get?.('voiceOver') !== false) {
      let ok = false;
      if (B.id && V) { S.voiceOn = true; ok = !!V.play(B.id, line, { onEnded: () => { if (S && S.gen === gen) { S.voiceOn = false; S.ended = true; S.bt = Math.max(S.bt, S.hold - 0.55); } } }); }
      if (!ok) { S.voiceOn = false; if (!C.narrator) try { ctx.audio?.play?.('voice', { pitch: C.pitch || 1, n: Math.max(2, Math.min(8, Math.round(line.length / 4))) }); } catch { /* */ } }
    }
  }
  function nextAct() {
    const n = S.ai + 1, act = S.scene.acts[n];
    if (!act) return finish(false);
    if (S.leaving) return; S.leaving = true;
    ctx.audio?.voices?.stop?.();
    setFade(act.fade || '#04060d', 1, S.act.fadeOut ?? 0.6, () => { if (!S) return; S.leaving = false; enterAct(n, 0); });
  }
  function clearStage() {
    for (const k in S.actors) S.actors[k].inst?.dispose?.();
    S.actors = {};
    for (const o of S.made) { o.removeFromParent(); o.traverse?.((m) => { if (m.userData.own) { m.geometry?.dispose?.(); m.material?.dispose?.(); } }); }
    S.made.length = 0; S.ticks.length = 0;
    while (stage.children.length) stage.remove(stage.children[0]);
  }
  /** 場面に出ている人の、町に立っているほうを隠す */
  function hidePeople(show) {
    for (const n of G.npcs?.list || []) n.cineHide = show ? false : S.scene.alone ? true : !!(S.act.actors || []).some((a) => (a.doll || a.id) === n.id);
  }

  // ── カメラ（PC） ──
  function camera(dt) {
    const cam = ctx.camera, rig = ctx.rig, sh = S.shot;
    S.st += dt;
    if (!sh || vrNow()) return;
    const T = S.sT || Math.max(S.hold || 3, 3), k = ease(clamp01(S.st / T)), lin = clamp01(S.st / (T * 1.4));
    let fov = sh.fov || 40, focus = 0;
    const on = sh.on && S.actors[sh.on];
    if (on) {
      // 顔に寄る：d はなれる、yaw その人の正面からの角度、h 目の高さからの上下、side 画面の横へのずれ
      headOf(on, _a); const yaw = (on.yaw + (sh.yaw || 0)) * DEG, d = sh.d * (1 - (sh.push ?? 0.06) * lin);
      _p.set(_a.x + Math.sin(yaw) * d, _a.y + (sh.h || 0) + (sh.rise || 0) * lin, _a.z - Math.cos(yaw) * d);
      _a.y += sh.dy || 0; const sx = (sh.side || 0) * d; _a.x += Math.cos(yaw) * sx; _a.z += Math.sin(yaw) * sx;
      focus = _p.distanceTo(headOf(on, _w));
    } else {
      world(sh.from, _p); if (sh.to) _p.lerp(world(sh.to, _w), k);
      const look = (l, out) => (typeof l === 'string' ? (S.actors[l] ? headOf(S.actors[l], out) : out.copy(ctx.player.pos)) : world(l, out));
      look(sh.at, _a); if (sh.at2) _a.lerp(look(sh.at2, _w), k);
      if (sh.fov2) fov += (sh.fov2 - fov) * k;
      focus = sh.focus || _p.distanceTo(_a);
    }
    // 手持ちのような、わずかなゆれ。地面にはもぐらない
    const t = S.t, sw = sh.sway ?? 0.35; _p.x += Math.sin(t * 0.61) * 0.012 * sw * 2; _p.y += Math.sin(t * 0.83 + 1) * 0.009 * sw * 2;
    const shake = (sh.shake || 0) + S.shake; if (shake > 0.001) { _p.x += (Math.random() - 0.5) * shake * 0.12; _p.y += (Math.random() - 0.5) * shake * 0.12; _a.y += (Math.random() - 0.5) * shake * 0.1; }
    if (S.o.floor === null) { const g = heightAt(ctx, _p.x, _p.z) + 0.22; if (_p.y < g) _p.y = g; }
    _m.lookAt(_p, _a, UP); _q.setFromRotationMatrix(_m);
    if (sh.roll) _q.multiply(_q2.setFromAxisAngle(_w.set(0, 0, 1), sh.roll * DEG));
    rig.updateMatrixWorld(); cam.position.copy(rig.worldToLocal(_p)); rig.getWorldQuaternion(_q2); cam.quaternion.copy(_q2.invert().multiply(_q));
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(true);
    const f = ctx.post?.fx; if (f) { f.focus = sh.dof ?? (on ? 0.85 : fov < 34 ? 0.5 : 0); f.focusDist = focus; }
    if (sh.fly) { const pl = ctx.player; if (pl) { rig.position.x += _p.x - pl.pos.x; rig.position.z += _p.z - pl.pos.z; } }   // 空から見るとき、地形と草をカメラの下に作る
  }

  // ── 毎フレーム ──
  function tick(dt) {
    // 暗転
    if (fade.k !== fade.to) {
      fade.k = fade.to > fade.k ? Math.min(fade.to, fade.k + dt * fade.speed) : Math.max(fade.to, fade.k - dt * fade.speed);
      if (fade.k === fade.to && fade.cb) { const cb = fade.cb; fade.cb = null; cb(); }
    }
    if (!S) { fadeSphere.visible = vrNow() && fade.k > 0.001; if (fadeSphere.visible) { fadeMat.opacity = fade.k; fadeSphere.position.setFromMatrixPosition(ctx.camera.matrixWorld); } return; }
    S.t += dt; S.at += dt; S.bt += dt; S.shake *= Math.exp(-dt * 3.2);
    if (vrNow()) showHeld(false);
    const B = S.beat;
    for (const k in S.actors) {
      const A = S.actors[k];
      if (A.go) {
        const g = A.go; g.t += dt; const q = clamp01(g.t / g.T), e = q; A.lx = g.x0 + (g.x - g.x0) * e; A.lz = g.z0 + (g.z - g.z0) * e;
        if (q < 1) { A.tYaw = yawOut(Math.atan2(g.x - g.x0, -(g.z - g.z0)) / DEG); if (!A.walking && !A.d.float) { A.walking = true; A.inst?.setPose?.(g.run ? 'run' : 'walk', 0.25); } }
        else { A.go = null; A.walking = false; if (g.yaw !== undefined) A.tYaw = yawOut(g.yaw); if (!A.d.float) A.inst?.setPose?.(A.pose, 0.35); }
      }
      let dy = ((A.tYaw - A.yaw + 540) % 360) - 180; A.yaw += dy * (1 - Math.exp(-dt * 6));
      A.lift += (A.liftTo - A.lift) * (1 - Math.exp(-dt * 1.6));
      place(A); if (A.d.float) A.holder.position.y += Math.sin(S.t * 1.5 + A.lx) * 0.05;
      const i = A.inst; if (!i) continue;
      if (A.ghost !== null && i.ghostMat) { A.gk += (A.gTo - A.gk) * (1 - Math.exp(-dt * 2.2)); i.ghostMat.opacity = A.gk; }
      if (i.lookAt) {
        const l = A.look;
        if (l === 'cam') i.lookAt(_v.setFromMatrixPosition(ctx.camera.matrixWorld)); else if (typeof l === 'string' && S.actors[l]) i.lookAt(headOf(S.actors[l], _v)); else if (Array.isArray(l)) i.lookAt(world(l, _v)); else i.lookAt(null);
        const say = B && B.who === A.id && S.line && (S.voiceOn ? 1 : S.bt < Math.min(S.hold - 0.8, 0.4 + S.line.length * (isEn(ctx) ? 0.04 : 0.085)) ? 1 : 0); i.talk(say);
      }
      i.update?.(dt);
    }
    for (const f of S.ticks) f(dt, S.at);
    // 進める
    const input = ctx.input;
    if (S.cool > 0) S.cool -= dt;
    else if (vrNow() && input?.justPressed) {
      if (input.justPressed('triggerR') || input.justPressed('a')) { S.cool = 0.3; press(); }
      else if (input.justPressed('b')) { S.cool = 0.3; skip(); }
    }
    if (S && !S.waiting && !S.leaving && S.auto !== false && fade.k < 0.6 && S.bt >= S.hold && !S.voiceOn) next();
    if (S && S.voiceOn && S.bt > 24) S.voiceOn = false;
  }
  function setFade(color, to, sec, cb) {
    fade.color = color; fadeMat.color.set(color); fade.to = to; fade.speed = 1 / Math.max(0.05, sec); fade.cb = cb || null;
    if (to === 0 && fade.k < 0.98 && S && S.at === 0) fade.k = 1;
    if (fade.k === to && cb) { fade.cb = null; cb(); }
  }
  function next() { if (S && !S.leaving) { if (S.bi + 1 < S.act.beats.length) { ctx.audio?.voices?.stop?.(); enterBeat(S.bi + 1); } else nextAct(); } }
  /** E・クリック・トリガー：字幕の途中なら全部出す、出ていれば次へ */
  function press() {
    if (!S || S.leaving) return false;
    if (ctx.ui?.cine?.typing && !vrNow()) { ctx.ui.cine.finishTyping(); return true; }
    if (S.waiting) { S.waiting = false; ctx.audio?.play?.('item'); }
    next(); return true;
  }
  function skip() { if (!S || S.leaving) return false; if (S.scene.noSkip) return false; finish(true); return true; }

  function play(scene, opts = {}) {
    if (S) finish(true, true);
    const p = ctx.player?.pos || { x: 0, z: 0, y: 0 };
    S = { scene, opts, acts: scene.acts, actors: {}, made: [], ticks: [], t: 0, at: 0, bt: 0, st: 0, sT: 0, gen: 0, shake: 0, cool: 0.3, move: scene.move, home: { x: p.x, z: p.z, yaw: (ctx.input?.head?.yaw || 0) / DEG },
      back: { x: p.x, z: p.z, y: p.y, yaw: (ctx.input?.head?.yaw || 0) / DEG, time: ctx.world?.time, fov: ctx.camera.fov, room: ctx.world?.room || null } };
    const V = ctx.input?.virtual; if (V) { V.lowered = true; V.hidden = !vrNow(); }
    if (ctx.ui?.menuOpen) ctx.ui.closeMenu?.();
    document.body?.classList.add('aw-cine-open');
    emit(ctx, 'cine:start', { id: scene.id, mode: scene.mode || 'story' });
    if (ctx.post?.fx) ctx.post.fx.memory = scene.mode === 'memory' ? 1 : 0;
    const go = () => { if (S) enterAct(opts.act || 0, opts.beat || 0); };
    if (scene.cut || opts.cut) go(); else setFade(scene.acts[0].fade || '#04060d', 1, 0.5, go);
    if (!(scene.cut || opts.cut)) { S.leaving = true; const f = fade.cb; fade.cb = () => { if (S) S.leaving = false; f && f(); }; }
    return true;
  }
  /** VR では手はそのまま、持っている物だけしまう */
  function showHeld(on) { const H = ctx.items?.held; for (const h of ['left', 'right']) if (H?.[h]?.object3D) H[h].object3D.visible = on; }
  function finish(skipped, silent) {
    if (!S) return;
    const s = S;
    const done = () => {
      if (S !== s) return;
      showHeld(true);
      clearStage(); hidePeople(true); S = null;
      ctx.audio?.voices?.stop?.();
      if (ctx.world) { ctx.world.room = s.back.room; ctx.world.fill = null; }
      const V = ctx.input?.virtual; if (V) { V.lowered = false; V.hidden = false; }
      const cam = ctx.camera; if (cam.fov !== s.back.fov) { cam.fov = s.back.fov; cam.updateProjectionMatrix(); }
      if (ctx.post?.fx) { ctx.post.fx.memory = 0; ctx.post.fx.focus = 0; ctx.post.fx.exposure = 1; }
      document.body?.classList.remove('aw-cine-open');
      const e = s.scene.end || {};
      if (s.move !== false && e.stay !== true) {
        const to = typeof e.at === 'function' ? e.at(ctx, G) : e.at || s.back;
        ctx.player?.teleport?.(to.x, to.z, to.yaw, to.y); if (!vrNow()) ctx.input?.virtual?.setLook?.(to.yaw, 0);
      }
      if (e.time !== undefined) ctx.world?.setTimeOfDay?.(e.time); else if (s.back.time !== undefined && s.scene.keepTime !== true) ctx.world?.setTimeOfDay?.(s.back.time);
      emit(ctx, 'cine:end', { id: s.scene.id, skipped: !!skipped });
      if (!silent) setFade(e.fade || '#04060d', 0, e.fadeIn ?? 0.8);
      s.opts.onEnd?.(!!skipped); s.scene.onEnd?.(ctx, G, !!skipped);
    };
    if (silent) { done(); return; }
    s.leaving = true;
    setFade((s.scene.end && s.scene.end.fade) || '#04060d', 1, skipped ? 0.35 : 0.7, done);
  }

  /** 場面の中から使う道具 */
  const api = {
    ctx, G, stage, world: (l, g) => world(l, new THREE.Vector3(), g), actor: (id) => S?.actors[id], get t() { return S ? S.at : 0; },
    add(o, l, yaw) { stage.add(o); S.made.push(o); if (l) { world(l, o.position); o.rotation.y = -yawOut(yaw || 0) * DEG; } return o; },
    tick(f) { S.ticks.push(f); }, prop(id, name) { const A = S.actors[id]; if (A) setProp(A, name); },
    fx(kind, l, o) { fx(ctx, kind, world(l, new THREE.Vector3()), o); }, flash(l, o) { flash(ctx, world(l, new THREE.Vector3()), o); },
    white(k = 1) { if (ctx.post?.fx) ctx.post.fx.flash = k; }, shake(k = 1) { if (S) S.shake = Math.max(S.shake, k); },
    sfx(n, g = 0.7) { try { ctx.audio?.play?.(n, { gain: g }); } catch { /* */ } },
  };

  ctx.loop?.addHook?.('cine', (dt) => tick(dt), 'pre');
  ctx.loop?.addHook?.('cine-camera', (dt) => { if (S) camera(dt); }, 'mid');
  ctx.loop?.addHook?.('cine-fade', () => { const f = ctx.post?.fx; if (S && f && f.flash > 0) f.flash = Math.max(0, f.flash - 0.03); }, 'post');
  try {
    window.addEventListener('keydown', (e) => {
      if (!S || vrNow() || e.repeat) return;
      if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); press(); }
      else if (e.code === 'Escape') { e.preventDefault(); skip(); }
    }, true);
    window.addEventListener('mousedown', (e) => { if (S && !vrNow() && e.button === 0 && !e.target.closest?.('button')) { e.preventDefault(); e.stopImmediatePropagation(); press(); } }, true);
  } catch { /* window が無い */ }

  return {
    play, stop: (skipped = true) => finish(skipped), next, press, skip, tick,
    get active() { return !!S; }, get scene() { return S?.scene || null; }, get mode() { return S ? S.scene.mode || 'story' : null; }, get actIdx() { return S?.ai || 0; }, get beatIdx() { return S?.bi || 0; }, get beat() { return S?.beat || null; }, get waiting() { return !!S?.waiting; },
    goTo(i, b = 0) { if (S) { S.leaving = false; fade.cb = null; enterAct(i, b); } }, set auto(v) { if (S) S.auto = v; }, get auto() { return S ? S.auto !== false : true; },
    fade, api, actor: (id) => S?.actors[id],
  };
}
