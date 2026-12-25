// js/player/desktop.js — PC preview controls (§3.3), OPUS-A. Keyboard and mouse only ever drive
// ctx.input.virtual (look, cadence, duck, lean, hand targets, swings, buttons), so the PC preview runs the
// same step / grab / holster / item code as VR. Multi-step actions (draw from a holster, stow, eat, draw the
// bow) are short scripted hand motions.
import * as THREE from 'three';
import { SLOT_IDS } from '../core/config.js';
const HANDS = ['left', 'right'];

const _m = new THREE.Vector3(), _t = new THREE.Vector3();

export function createDesktop(ctx, P, holsters) {
  const input = ctx.input;
  const V = input.virtual;
  const canvas = ctx.renderer.domElement;
  let enabled = false;
  const keys = new Set();
  const mouse = { left: false, right: false, moved: 0, ox: 0, oy: 0 };
  const targetFn = { left: null, right: null };
  const waits = [];
  let busy = { left: false, right: false };
  let bowSeq = null;
  const S = (hand) => (hand === 'left' ? 'L' : 'R');
  const other = (h) => (h === 'left' ? 'right' : 'left');

  // ── frame hook: hand targets that follow moving points, waits ──
  let lastLock = false;
  ctx.loop?.addHook?.('desktop', () => {
    // pointerlockchange isn't always delivered (embedded / headless): keep the hint classes in step
    const lk = enabled && document.pointerLockElement === canvas;
    if (lk !== lastLock) { lastLock = lk; onLock(); }
    for (const hand of HANDS) if (targetFn[hand]) V.setHandTarget(hand, targetFn[hand]());
    const now = ctx.clock.time;
    for (let i = waits.length - 1; i >= 0; i--) if (now >= waits[i].t && ctx.clock.frame >= waits[i].f) { waits[i].r(); waits.splice(i, 1); }
  }, 'pre');
  const wait = (sec) => new Promise((r) => waits.push({ t: ctx.clock.time + sec, f: ctx.clock.frame + 2, r }));
  const reach = (hand, fn) => { targetFn[hand] = fn; if (!fn) V.setHandTarget(hand, null); };

  function mouth(out) {
    return out.set(0, -0.07, -0.07).applyQuaternion(input.head.quat).add(input.head.pos);
  }

  // ── actions ──
  function preferredSlot(inst) {
    const d = inst.def || {};
    if (inst.id === 'arrow') return 'quiver';
    if (d.cat === 'food') return 'chest';
    if (d.cat === 'throwable') return 'belt';
    const inv = ctx.game && !ctx.game.isStub ? ctx.game.inventory : null;
    if (inv) for (const s of SLOT_IDS) if (inv.slots?.[s] === inst.id) return s;
    const list = d.slots && d.slots.length ? d.slots : ['hipR'];
    if (inv) for (const s of list) if (!inv.slots?.[s]) return s;
    return list[0];
  }

  async function stowHeld(hand) {
    const inst = ctx.items?.held?.[hand];
    if (!inst) return;
    busy[hand] = true;
    let slot = preferredSlot(inst);
    if (slot === 'quiver') slot = hand === 'left' ? 'backL' : 'backR';
    reach(hand, () => holsters.slotPos(slot, _t));
    await wait(0.35);
    V.hold('grip' + S(hand), true);
    await wait(0.05);
    V.hold('grip' + S(hand), false);
    await wait(0.08);
    reach(hand, null);
    busy[hand] = false;
  }

  async function drawSlot(slot, hand = 'right') {
    if (busy[hand]) return;
    if (ctx.items?.held?.[hand]) await stowHeld(hand);
    busy[hand] = true;
    reach(hand, () => holsters.slotPos(slot, _t));
    await wait(0.35);
    V.hold('grip' + S(hand), true);
    await wait(0.12);
    if (!ctx.items?.held?.[hand]) V.hold('grip' + S(hand), false);
    reach(hand, null);
    busy[hand] = false;
  }

  async function grabNearest(hand = 'right') {
    if (busy[hand]) return;
    const items = ctx.items;
    if (!items || items.isStub) return;
    if (items.held[hand]) return stowHeld(hand);
    busy[hand] = true;
    // something on the ground near the feet / in front within reach → reach for it; else pull what we look at
    const near = items.nearestGrabbable(input.head.pos, 1.5, true);
    if (near) {
      // things on the ground: crouch a little and stretch (desktop only)
      const low = near.pos.y < input.head.pos.y - 1.0;
      if (low) { V.setDuck(true); V.setReach(1.35); }
      reach(hand, () => near.pos);
      await wait(low ? 0.55 : 0.4);
    }
    V.hold('grip' + S(hand), true);
    await wait(0.15);
    // out of arm's reach (a sword standing on its pedestal, something on a ledge): call it to the hand
    if (near && !near.dead && !near.heldBy && !items.held[hand] && !items.pulling?.[hand]) items.pull(near, hand);
    reach(hand, null);
    V.setReach(0.78);
    if (!keys.has('KeyC')) V.setDuck(false);
    // a pull takes a moment
    for (let i = 0; i < 6 && items.pulling?.[hand]; i++) await wait(0.1);
    if (!items.held[hand]) V.hold('grip' + S(hand), false);
    busy[hand] = false;
  }

  async function throwHeld(hand = 'right') {
    const inst = ctx.items?.held?.[hand];
    if (!inst || busy[hand]) return;
    if (inst.id === 'boomerang') { ctx.items.boomerang?.throwBoomerang?.(hand); return; }
    if (inst.id === 'hookshot') { ctx.items.hookshot?.fire?.(hand); return; }
    V.hold('grip' + S(hand), true);       // a sticky (equipped) item needs a press to have a release
    V.swing(hand, 'throw');
  }

  async function toMouth(hand = 'right', sec = 1.3, pose = 'eat') {
    if (busy[hand]) return;
    busy[hand] = true;
    V.setHandPose(hand, pose);
    reach(hand, () => {
      mouth(_m);
      if (pose === 'drink') {
        // the flask's neck (-Z of the grip, ~0.12 m) should reach the lips
        const h = input.hands[hand];
        _t.set(0, 0, -0.13).applyQuaternion(h.quat);
        return _m.sub(_t);
      }
      return _m.addScaledVector(_t.set(0, 0, -1).applyQuaternion(input.head.quat), 0.03);
    });
    await wait(sec);
    reach(hand, null);
    V.setHandPose(hand, 'rest');
    busy[hand] = false;
  }

  function useHeld() {
    const items = ctx.items;
    const hand = items?.held?.right ? 'right' : items?.held?.left ? 'left' : null;
    if (!hand) { V.press('x', 120); return; }      // waybell button
    const inst = items.held[hand];
    const d = inst.def || {};
    if (d.cat === 'food') return toMouth(hand, 1.4, 'eat');
    switch (d.use) {
      case 'flask': return toMouth(hand, 1.0, 'drink');
      case 'fuse': V.press('trigger' + S(hand), 150); return;
      case 'fan': V.swing(hand, 'fan'); return;
      case 'bell': V.swing(hand, 'shake'); return;
      case 'bow': startBow(); return;
      case 'boomerang': items.boomerang?.throwBoomerang?.(hand); return;
      case 'hookshot': items.hookshot?.fire?.(hand); return;
      default: V.swing(hand, 'slashH');
    }
  }

  // ── bow: hold the bow out, take an arrow over the shoulder, nock, draw while the button is held ──
  async function startBow() {
    const items = ctx.items;
    const bowHand = items?.held?.left?.id === 'bow' ? 'left' : items?.held?.right?.id === 'bow' ? 'right' : null;
    if (!bowHand || bowSeq) return false;
    const drawHand = other(bowHand);
    const seq = bowSeq = { held: true };
    V.setHandPose(bowHand, 'bow');
    const h = items.held[drawHand];
    if (h && h.id !== 'arrow') await stowHeld(drawHand);
    if (!items.held[drawHand]) {
      const slot = drawHand === 'left' ? 'backL' : 'backR';
      reach(drawHand, () => holsters.slotPos(slot, _t));
      await wait(0.3);
      V.hold('grip' + S(drawHand), true);
      await wait(0.12);
    }
    if (!items.held[drawHand] || items.held[drawHand].id !== 'arrow') {
      V.hold('grip' + S(drawHand), false); reach(drawHand, null); bowSeq = null; V.setHandPose(bowHand, 'rest'); return false;
    }
    V.setHandPose(drawHand, 'draw');
    const info = () => items.bowInfo?.(bowHand);
    reach(drawHand, () => { const b = info(); return b ? b.nock : input.hands[bowHand].pos; });
    await wait(0.3);
    const t0 = ctx.clock.time;
    reach(drawHand, () => {
      const b = info();
      if (!b) return input.hands[drawHand].pos;
      const k = Math.min(1, (ctx.clock.time - t0) / 0.6);
      return _t.copy(b.nock).addScaledVector(b.dir, -0.62 * k);
    });
    while (seq.held) await wait(0.05);
    await wait(Math.max(0, 0.65 - (ctx.clock.time - t0)));
    V.hold('grip' + S(drawHand), false);
    await wait(0.1);
    reach(drawHand, null);
    V.setHandPose(drawHand, 'rest');
    V.setHandPose(bowHand, 'rest');
    bowSeq = null;
    return true;
  }
  function endBow() { if (bowSeq) bowSeq.held = false; }

  // ── input events ──
  function syncHorseKeys() {
    const fwd = keys.has('KeyW');
    const back = keys.has('KeyS') && !fwd;
    const shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const throttle = fwd ? (shift ? 2 : 1) : back ? -1 : 0;
    const steer = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    P.horse_?.setPcInput?.(throttle, steer);
  }
  function cadence() {
    syncHorseKeys();
    const walk = keys.has('KeyW') || keys.has('KeyS');
    const shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const ctrl = keys.has('ControlLeft') || keys.has('ControlRight');
    V.setCadence(!walk ? 0 : keys.has('KeyS') ? 100 : shift && ctrl ? 185 : shift ? 150 : 100);
    V.setStick('left', 0, keys.has('KeyS') && !keys.has('KeyW') ? -1 : 0);
  }
  const slotKeys = { Digit5: 'backR', Digit6: 'backL', Digit7: 'hipR', Digit8: 'hipL', Digit9: 'chest', Digit0: 'belt' };
  const arts = () => ctx.items?.arts;
  const strafe = () => { P.pcStrafe = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); };
  function dodge() {
    const x = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), f = keys.has('KeyW') ? -1 : keys.has('KeyS') ? 1 : 0;
    return !!arts()?.dodge(x, x || f ? f : 1);
  }
  /** 戦いの最中（敵に気づかれている・注目している）か */
  const fighting = () => !!(arts()?.lock || ctx.game?.enemies?.inCombat?.());
  function onKeyDown(e) {
    if (!enabled || e.repeat && !/^Key[WSAD]$|Shift|Control/.test(e.code)) return;
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    keys.add(e.code);
    // While Item Box / Menu is open (time frozen), Escape / Tab / I / M / J closes or switches cleanly
    if (ctx.ui?.menuOpen) {
      if (e.code === 'Escape' || e.code === 'Tab' || e.code === 'KeyI' || e.code === 'KeyB') {
        e.preventDefault(); ctx.ui.closeMenu?.(); return;
      }
      if (e.code === 'KeyM') { e.preventDefault(); ctx.ui.openMenu?.('map'); return; }
      if (e.code === 'KeyJ') { e.preventDefault(); ctx.ui.openMenu?.('story'); return; }
      return;
    }
    switch (e.code) {
      case 'KeyW': case 'KeyS': case 'ShiftLeft': case 'ShiftRight': case 'ControlLeft': case 'ControlRight': cadence(); break;
      case 'KeyA': case 'KeyD':
        if (P.riding) syncHorseKeys();
        else if (P.climbing) P.climbing_?.setPcStrafe?.(e.code === 'KeyA' ? -1 : 1);
        strafe();
        break;
      case 'KeyC':
        if (P.climbing) P.climbing_?.pcGrab();
        else if (!P.riding) V.setDuck(true);
        break;
      case 'KeyZ': arts()?.toggleLock(); break;          // 注目（いちばん近い敵を見続ける）
      case 'KeyX': dodge(); break;                         // よける（押している向き。なければ後ろ）
      case 'KeyG':
        if (!P.grounded && !P.climbing) P.glide_?.toggleMidair?.();
        else V.spreadArms(!V.state.spread);
        break;
      case 'Space':
        if (P.hookshotting) ctx.items?.hookshot?.cancel?.(true);
        else if (!P.climbing && !P.riding && P.bodySim?.B?.blocked === 'steep') P.climbing_?.pcGrab();
        else if (P.grounded && !P.riding && !P.climbing && fighting() && (keys.has('KeyA') || keys.has('KeyD') || keys.has('KeyS')) && dodge()) break;
        else V.press('a', 120);
        break;
      case 'KeyE':
        if (ctx.game?.memories?.tryInteract?.()) break;
        if (ctx.game?.interiors?.interact?.()) break;
        if (P.riding) { P.horse_?.setPcDismountHold?.(true); break; }
        if (P.horse_?.toggleMount?.()) break;
        if (!P.climbing_?.pcGrab()) grabNearest('right');
        break;
      case 'KeyV':
        P.horse_?.callHorse?.();
        break;
      case 'KeyQ': throwHeld('right'); break;
      case 'KeyF': useHeld(); break;
      case 'KeyH': { const on = !document.body.classList.contains('aw-nohud'); window.AW?.debug?.hud?.(!on); break; }
      case 'KeyP': ctx.setPaused(!ctx.paused, 'user'); break;
      case 'KeyR': if (!arts()?.tryStorm()) P.recenter(); break;       // 風の舞が満ちたら「蒼嵐の舞」
      case 'BracketLeft': ctx.world?.setTimeOfDay?.((ctx.world.time + 23) % 24); break;
      case 'BracketRight': ctx.world?.setTimeOfDay?.((ctx.world.time + 1) % 24); break;
      case 'Escape':
        if (ctx.game?.memories?.active) { ctx.game.memories.stop?.(); break; }
        break;
      case 'Tab': case 'KeyI': case 'KeyB': case 'KeyM': case 'KeyJ': {
        e.preventDefault();
        const ui = ctx.ui;
        const page = e.code === 'KeyM' ? 'map' : e.code === 'KeyJ' ? 'story' : 'bag';
        if (ui?.menuOpen) ui.closeMenu?.(); else ui?.openMenu?.(page);
        break;
      }
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': break;
      default:
        if (slotKeys[e.code]) drawSlot(slotKeys[e.code], 'right');
    }
    if (/^(Tab|Space|Digit\d|Key[WASD])$/.test(e.code)) e.preventDefault();
  }
  function onKeyUp(e) {
    keys.delete(e.code);
    if (!enabled) return;
    if (/^(KeyW|KeyS|Shift|Control)/.test(e.code)) cadence();
    if (e.code === 'KeyA' || e.code === 'KeyD') {
      syncHorseKeys(); strafe();
      const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      P.climbing_?.setPcStrafe?.(s);
    }
    if (e.code === 'KeyE') P.horse_?.setPcDismountHold?.(false);
    if (e.code === 'KeyC') V.setDuck(false);
  }
  function onMouseMove(e) {
    if (!enabled) return;
    const locked = document.pointerLockElement === canvas;
    if (mouse.left && locked && !mouse.arts) {
      // drag: the right hand follows the mouse in front of you
      mouse.moved += Math.abs(e.movementX) + Math.abs(e.movementY);
      mouse.ox = Math.max(-0.5, Math.min(0.5, mouse.ox + e.movementX * 0.0022));
      mouse.oy = Math.max(-0.4, Math.min(0.45, mouse.oy - e.movementY * 0.0022));
      if (mouse.moved > 6) V.setHandOffset('right', mouse.ox, mouse.oy);
      return;
    }
    if (locked && !ctx.talking) V.addLook(e.movementX * 0.12, -e.movementY * 0.12);
  }
  function onMouseDown(e) {
    if (!enabled) return;
    if (document.pointerLockElement !== canvas) {
      clickedOnce = true;
      onLock();
      try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here */ }
      return;
    }
    if (ctx.talking) { if (e.button === 0) ctx.ui?.talk?.advance?.(); return; }   // 会話中のクリックは「つぎへ」
    if (e.button === 0) {
      mouse.left = true; mouse.moved = 0; mouse.ox = 0; mouse.oy = 0;
      const it = ctx.items?.held, A = arts();
      const blade = A && (A.isWeapon(it?.right?.id) || (!it?.right && A.isWeapon(it?.left?.id)));
      mouse.arts = !!blade && !P.riding;
      if (mouse.arts) A.press();                               // 押した瞬間に斬る。押し続けると溜まる
      else if (P.riding && blade) V.hold('triggerR', true);    // 馬の上：ランスの溜め
    }
    if (e.button === 1) { e.preventDefault(); arts()?.toggleLock(); return; }
    if (e.button === 2) {
      mouse.right = true;
      const leftId = ctx.items?.held?.left?.id;
      if (leftId === 'hookshot') { ctx.items.hookshot?.fire?.('left'); return; }
      if (leftId === 'boomerang') { ctx.items.boomerang?.throwBoomerang?.('left'); return; }
      if (!startBowIfAny()) {
        V.setGuard('left', true);
        // a short push forward = parry window
        if (ctx.items?.held?.left?.def?.block) { V.setHandOffset('left', 0, 0.05); setTimeout(() => V.setHandOffset('left', 0, 0), 120); }
      }
    }
  }
  function startBowIfAny() {
    const it = ctx.items?.held;
    if (it?.left?.id === 'bow' || it?.right?.id === 'bow') { startBow(); return true; }
    return false;
  }
  function onMouseUp(e) {
    if (!enabled) return;
    if (e.button === 0 && mouse.left) {
      mouse.left = false;
      V.hold('triggerR', false);
      if (mouse.arts) { mouse.arts = false; arts()?.release(); V.setHandOffset('right', 0, 0); return; }
      if (mouse.moved <= 6) {
        const rightId = ctx.items?.held?.right?.id;
        if (rightId === 'hookshot') ctx.items.hookshot?.fire?.('right');
        else if (rightId === 'boomerang') ctx.items.boomerang?.throwBoomerang?.('right');
        else V.swing('right', P.riding ? 'cutR' : 'slashH');
      }
      V.setHandOffset('right', 0, 0);
    }
    if (e.button === 2) { mouse.right = false; V.setGuard('left', false); endBow(); }
  }
  // the big "click to play" hint shows only until the first click; after Esc a small "click to resume"
  let clickedOnce = false;
  function onLock() {
    const locked = document.pointerLockElement === canvas;
    const cl = document.body.classList;
    cl.toggle('locked', enabled && locked);
    cl.toggle('unlocked', enabled && !locked && !clickedOnce);
    cl.toggle('relock', enabled && !locked && clickedOnce);
  }
  const onCtx = (e) => { if (enabled) e.preventDefault(); };
  const onWheel = (e) => {
    if (!enabled || document.pointerLockElement !== canvas || ctx.ui?.menuOpen || Math.abs(e.deltaY) < 4) return;
    const t = performance.now(); if (t - wheelT < 220) return; wheelT = t;
    const A = arts(); if (!A || P.riding || P.climbing) return;
    if (A.lock && e.shiftKey) A.nextLock(Math.sign(e.deltaY)); else A.cycle(Math.sign(e.deltaY));
  };
  let wheelT = 0;
  const onBlur = () => { keys.clear(); P.pcStrafe = 0; if (enabled) cadence(); V.setDuck(false); };

  function enable(b) {
    if (b === enabled) return;
    enabled = b;
    const add = b ? 'addEventListener' : 'removeEventListener';
    window[add]('keydown', onKeyDown);
    window[add]('keyup', onKeyUp);
    window[add]('blur', onBlur);
    document[add]('mousemove', onMouseMove);
    canvas[add]('mousedown', onMouseDown);
    document[add]('mouseup', onMouseUp);
    document[add]('pointerlockchange', onLock);
    canvas[add]('contextmenu', onCtx);
    canvas[add]('wheel', onWheel, { passive: true });
    if (!b) { keys.clear(); V.setCadence(0); V.setStick('left', 0, 0); }
    onLock();
  }

  return {
    enable, get enabled() { return enabled; },
    stowHeld, drawSlot, grabNearest, throwHeld, toMouth, useHeld, startBow, endBow,
    reach,
  };
}
