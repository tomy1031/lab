// js/audio/index.js — createAudio(ctx) (§9, §10.11, OPUS-B): all sound is synthesized with WebAudio.
// ?nosound → no AudioContext at all. The context is made on the first user gesture (resume()).
import * as THREE from 'three';
import { createSynth, createPannerPool } from './synth.js';
import { createSfx } from './sfx.js';
import { createStingers } from './stingers.js';
import { createAmbience } from './ambience.js';
import { createMusic } from './music.js';
import { createVoices, preloadVoiceManifest } from './voices.js';

export async function createAudio(ctx) {
  const nosound = !!(ctx.flags && ctx.flags.nosound) || !!(ctx.params && ctx.params.has && ctx.params.has('nosound'));
  if (nosound) {
    return { nosound: true, muted: true, resume() {}, setMuted() {}, play() {}, update() {} };
  }
  preloadVoiceManifest();
  let ac = null, S = null, buses = null, pool = null, sfx = null, sting = null, amb = null, music = null, voices = null, muted = false, bgmDuck = false, voiceDuck = false;
  const _p = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _q = new THREE.Quaternion();
  let runFor = 0, runGrace = 0, beatN = 0, combat = false, combatOff = 0, combatT = 0, vistaT = 0, lastVista = null, stepN = 0;

  function vol(key, d) { const v = ctx.settings && ctx.settings.get ? ctx.settings.get(key) : d; return Number.isFinite(+v) ? +v : d; }
  function applyVolumes() {
    if (!buses) return;
    const t = ac.currentTime;
    buses.master.gain.setTargetAtTime(muted ? 0 : vol('volMaster', 0.85), t, 0.05);
    buses.sfx.gain.setTargetAtTime(vol('volSfx', 1), t, 0.05);
    if (buses.voice) buses.voice.gain.setTargetAtTime(ctx.settings?.get?.('voiceOver') === false ? 0 : vol('volVoice', 1.0), t, 0.04);
    const musicTarget = bgmDuck ? 0 : vol('volMusic', 0.7) * (voiceDuck ? 0.36 : 1.0);
    buses.music.gain.setTargetAtTime(musicTarget, t, 0.14);
    buses.amb.gain.setTargetAtTime(vol('volSfx', 1) * (ctx.paused ? 0.3 : 0.75), t, 0.3);
  }
  function init() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC({ latencyHint: 'interactive' }); } catch (e) { return false; }
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3;
    comp.connect(ac.destination);
    buses = { master: ac.createGain() };
    buses.master.connect(comp);
    for (const k of ['sfx', 'voice', 'music', 'amb']) { buses[k] = ac.createGain(); buses[k].connect(buses.master); }
    S = createSynth(ac, buses.sfx);
    pool = createPannerPool(ac, buses.sfx, 8);
    sfx = createSfx(S, buses);
    sting = createStingers(S, buses);
    amb = createAmbience(S, buses, ctx, sfx);
    music = createMusic(S, buses, ctx);
    voices = createVoices(ac, buses, ctx, {
      onActive(on) { voiceDuck = !!on; applyVolumes(); },
    });
    applyVolumes();
    return true;
  }
  const live = () => !!ac && ac.state === 'running';

  /** Subtle, comfortable dual-hand or single-hand haptic pulse (automatically scaled by settings.haptics) */
  function pulseBoth(intensity, ms) {
    try {
      ctx.input?.haptic?.('left', intensity, ms);
      ctx.input?.haptic?.('right', intensity, ms);
    } catch {}
  }

  /** play(name, { pos, gain, pitch }) — names: any sfx key, or 'sting:<name>' */
  function play(name, opts = {}) {
    if (!live() || muted) return;
    try {
      if (name.startsWith('sting:')) { sting.play(name.slice(6), opts.gain ?? 1); return; }
      const f = sfx[name];
      if (!f) return;
      const o = { ...opts };
      if (opts.pos) o.dest = pool.at(opts.pos, opts.dur || 1.5);
      f(o);
    } catch (e) { /* never let sound break the game */ }
  }

  const A = {
    get context() { return ac; },
    get muted() { return muted; },
    get music() { return music; },
    get voices() { return voices; },
    resume() {
      if (!init()) return;
      if (ac.state !== 'running') {
        ac.resume().then(() => { applyVolumes(); music?.kick?.(); }).catch(() => {});
      } else {
        music?.kick?.();
      }
    },
    setMuted(b) { muted = !!b; applyVolumes(); },
    setBgmDuck(b) { bgmDuck = !!b; applyVolumes(); },
    play,
    update,
  };

  function update(dt) {
    if (!live()) return;
    const cam = ctx.camera;
    if (cam) {
      cam.getWorldPosition(_p);
      cam.getWorldQuaternion(_q);
      _f.set(0, 0, -1).applyQuaternion(_q);
      _u.set(0, 1, 0).applyQuaternion(_q);
      const L = ac.listener;
      if (L.positionX) {
        L.positionX.value = _p.x; L.positionY.value = _p.y; L.positionZ.value = _p.z;
        L.forwardX.value = _f.x; L.forwardY.value = _f.y; L.forwardZ.value = _f.z;
        L.upX.value = _u.x; L.upY.value = _u.y; L.upZ.value = _u.z;
      } else if (L.setPosition) { L.setPosition(_p.x, _p.y, _p.z); L.setOrientation(_f.x, _f.y, _f.z, _u.x, _u.y, _u.z); }
    }
    try { amb.update(dt); } catch (e) { /* ignore */ }
    try { music && music.update(dt); } catch (e) { /* ignore */ }
    const pl = ctx.player;
    if (pl && (pl.gait === 'jog' || pl.gait === 'sprint')) { runFor += dt; runGrace = 1.5; }
    else if ((runGrace -= dt) <= 0) runFor = 0;
    combatT -= dt;
    if (combatT <= 0) {
      combatT = 0.5;
      const G = ctx.game;
      const now = !!(G && G.enemies && G.enemies.inCombat && G.enemies.inCombat());
      if (now && !combat) { combat = true; combatOff = 0; play('sting:combatStart', { gain: 0.8 }); }
      else if (!now && combat) { combatOff += 0.5; if (combatOff > 3) { combat = false; play('sting:combatEnd', { gain: 0.8 }); } }
      else combatOff = 0;
      vistaT -= 0.5;
      const vs = ctx.world && ctx.world.vistas;
      if (vs && pl && pl.pos && vistaT <= 0) {
        let at = null;
        for (const v of vs) if (Math.hypot(v.x - pl.pos.x, v.z - pl.pos.z) < 7) { at = v; break; }
        if (at && at !== lastVista) { lastVista = at; vistaT = 30; play('sting:vista'); }
        else if (!at) lastVista = null;
      }
    }
  }

  // ── events → sounds & balanced controller haptics ──
  const on = (n, f) => ctx.events && ctx.events.on(n, (p) => { if (live()) { try { f(p || {}); } catch (e) { /* ignore */ } } });
  const onAny = (n, f) => ctx.events && ctx.events.on(n, (p) => { try { f(p || {}); } catch (e) { /* ignore */ } });
  onAny('settings:change', (p) => {
    if (/^vol/.test(p.key) || p.key === 'voiceOver') {
      if (p.key === 'voiceOver' && p.value === false) voices?.stop?.();
      applyVolumes();
    }
  });
  ctx.events?.on?.('pause', () => { if (buses) applyVolumes(); music?.syncPause?.(); });
  ctx.events?.on?.('xr:start', () => A.resume());
  on('step', (p) => {
    stepN++;
    const pl = ctx.player;
    let surface = p.surface;
    if (!surface && ctx.world && ctx.world.surfaceAt && pl && pl.pos) { try { surface = ctx.world.surfaceAt(pl.pos.x, pl.pos.z); } catch (e) { surface = 'grass'; } }
    if (ctx.game && ctx.game.towers && ctx.game.towers.onLift) surface = 'wood';
    if (ctx.game && ctx.game.interiors && ctx.game.interiors.active) surface = 'wood';
    play('step', { surface, strength: p.strength ?? 0.6, foot: p.foot || (stepN % 2 ? 'L' : 'R'), running: (p.cadence || 0) >= 110 });
    if (runFor > 30 && !(ctx.settings && ctx.settings.get && ctx.settings.get('runBeat') === false)) play('beat', { strong: (beatN++ % 2) === 0 });
  });
  on('swing', (p) => play('swing', { speed: p.speed, itemId: p.itemId, finish: !!ctx.items?.arts?.current?.finish }));
  let stormLast = 0;
  on('arts:use', (p) => play('art', { id: p.id }));
  on('arts:issen', () => play('art', { id: 'issen' }));
  on('arts:quake', () => play('art', { id: 'quake' }));
  on('arts:stormEnd', () => play('art', { id: 'stormEnd' }));
  on('arts:full', () => play('artFull'));
  on('arts:dodge', () => play('sidestep'));
  on('arts:lock', (p) => { if (p.id) play('lockOn'); });
  on('arts:seam', () => play('seam'));
  on('weapon:switch', (p) => play('unsheathe', { itemId: p.itemId }));
  on('grass:cut', (p) => { const t = performance.now(); if (t - stormLast < 45) return; stormLast = t; play('grass', { n: Math.ceil((p.area || 1)), pos: p.pos }); });
  on('explosion:soft', (p) => play('explosion', { pos: p.pos, dur: 1.2, gain: 0.45 }));
  on('hit', (p) => {
    if (p.targetKind === 'projectile') { play('deflect', { pos: p.point }); return; }
    const armor = p.part === 'armor' || p.blocked;
    const type = armor ? 'armor' : (p.type === 'blunt' || p.type === 'blast') ? 'blunt' : 'slash';
    play('hit', { type, strong: (p.damage || 0) >= 14, killed: !!p.killed && p.targetKind === 'enemy', finish: !!p.finish, itemId: p.itemId, combo: p.art ? ctx.items?.arts?.combo || 0 : 0, pos: p.point });
  });
  on('block', (p) => play(p.itemId === 'deflect' ? 'deflect' : 'block', { parry: !!p.parry }));
  onAny('block', (p) => { ctx.input?.haptic?.('left', p.parry ? 0.45 : 0.34, p.parry ? 42 : 30); });
  on('enemy:telegraph', (p) => play('telegraph', { type: p.type, duration: p.duration || 1, pos: p.pos, dur: (p.duration || 1) + 0.2 }));
  on('enemy:attack', (p) => { const e = findEnemy(p.id); play('attack', { pos: e ? e.center : undefined }); });
  on('player:damage', () => play('hurt'));
  // Tactile incoming damage shock on both controllers (scales smoothly with damage, never harsh)
  onAny('player:damage', (p) => {
    const heavy = (p.amount || 1) >= 3;
    pulseBoth(heavy ? 0.64 : 0.48, heavy ? 110 : 80);
  });
  on('player:dodge', () => play('dodge'));
  on('player:death', () => play('death'));
  onAny('player:death', () => pulseBoth(0.65, 160));
  on('player:respawn', () => play('respawn'));
  on('player:heal', (p) => { if ((p.amount || 0) >= 2) play('heal'); });
  on('enemy:death', (p) => play('enemyDeath', { pos: p.pos }));
  onAny('enemy:death', () => pulseBoth(0.28, 36));
  on('explosion', (p) => play('explosion', { pos: p.pos, dur: 1.2 }));
  onAny('explosion', (p) => {
    const pl = ctx.player?.pos;
    if (!p.pos || !pl) return;
    const d = Math.hypot(p.pos.x - pl.x, p.pos.z - pl.z);
    if (d < 16) pulseBoth(Math.max(0.14, 0.46 * (1 - d / 16)), 75);
  });
  on('projectile:fire', (p) => {
    if (p.kind === 'arrow' && (p.by === 'player' || !p.by)) play('bowRelease');
    else if (p.kind === 'bolt') play('bolt', { pos: p.pos });
    else if (p.kind === 'gale') play(p.charged ? 'sting:seed' : 'fan', { gain: p.charged ? 0.85 : 1 });
  });
  on('sword:chargeReady', () => play('charge'));
  on('weapon:morph', () => play('shard'));
  on('item:grab', (p) => { if (p.from === 'holster') play('holsterOut'); if (p.itemId === 'bow' && p.from === 'holster') play('bowDraw'); });
  on('item:release', (p) => { if (p.to === 'holster' || p.to === 'bag') play('holsterIn'); });
  on('item:consume', (p) => play(p.how === 'drink' || p.itemId === 'flask' ? 'drink' : 'eat'));
  on('item:use', (p) => {
    if (p.action === 'ring') play('waybell');
    else if (p.action === 'fan' || p.action === 'boomerang') play('fan');
    else if (p.action === 'boomerang_catch') play('holsterIn');
    else if (p.action === 'hookshot_fire') play('bowRelease');
    else if (p.action === 'hookshot_latch') play('deflect', { pos: p.pos });
    else if (p.action === 'hookshot_arrive') play('dodge');
    else if (p.action === 'fuse') play('fireLit');
    else if (p.action === 'pour' || p.action === 'fill') play('drink');
  });
  on('horse:call', () => play('sting:seed', { gain: 0.7 }));
  on('horse:mount', () => play('holsterOut'));
  on('item:ignite', () => play('fireLit'));
  on('fire:lit', (p) => play('fireLit', { pos: p.pos }));
  on('fire:catching', (p) => play('catching', { pos: p.pos }));
  on('item:extinguish', (p) => { if (p.itemId === 'torch') play('fizzle'); });
  const hums = new Map();
  const stopHum = (id) => { const f = hums.get(id); if (f) { f(); hums.delete(id); } };
  on('parry:perfect', () => {
    play('parryPerfect');
    try { const g = buses.amb.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.15, t, 0.03); g.setTargetAtTime(vol('volSfx', 1) * 0.75, t + 0.3, 0.15); } catch (e) { /* ignore */ }
  });
  onAny('parry:perfect', () => {
    pulseBoth(0.50, 45);
    setTimeout(() => pulseBoth(0.32, 30), 65);
  });
  on('enemy:break', (p) => {
    stopHum(p.id);
    if (!(p.duration > 0) || muted || !live()) return;
    try { hums.set(p.id, sfx.breakHum({ dur: p.duration })); } catch (e) { /* ignore */ }
  });
  on('counter', (p) => { stopHum(p.id); play('counter'); });
  on('enemy:death', (p) => stopHum(p.id));
  on('guard:break', () => play('guardBreak'));
  on('enemy:cue', (p) => play('cue', { pos: p.pos }));
  on('dodge:just', () => play('justDodge'));
  onAny('dodge:just', () => pulseBoth(0.26, 26));
  // NPC talk: ALWAYS ensure AudioContext is initialized and play Gemini Live voiceover (default ON!)
  onAny('npc:talk', (p) => {
    A.resume();
    if (ctx.settings?.get?.('voiceOver') === false) return;
    if (p.voiceId && voices && voices.play(p.voiceId, p.line)) return;
    if (p.line && live()) play('voice', { pitch: p.pitch || 1, n: Math.max(2, Math.min(7, Math.round(p.line.length / 4))), pos: p.pos });
  });
  onAny('npc:end', () => { voices?.stop?.(); });
  on('enemy:recoil', (p) => { play('fizzle', { pos: p.pos }); play('crackle', { pos: p.pos }); });
  on('tower:lift', (p) => { if (ctx.game && ctx.game.towers && ctx.game.towers.onLift) play('lift', { ratio: p.ratio || 0 }); });
  on('tower:awake', () => { play('towerBell'); setTimeout(() => play('sting:bell'), 900); });
  onAny('tower:awake', () => pulseBoth(0.36, 70));
  on('bell:ring', (p) => { if (!p.strong) play('bellSmall', { pos: p.pos }); else if (String(p.id).startsWith('seed')) play('bellSmall', { pos: p.pos }); else play('towerBell'); });
  on('shrine:start', () => play('sting:quest', { gain: 0.8 }));
  on('shrine:beat', () => play('tick'));
  on('shrine:miss', () => play('miss'));
  on('shrine:complete', () => play('sting:shrine'));
  on('race:ring', () => play('tick'));
  on('seed:found', () => play('sting:seed'));
  on('chest:open', () => play('sting:chest'));
  on('item:pickup', (p) => play(p.itemId === 'shard' ? 'shard' : 'item'));
  on('region:enter', () => play('sting:region', { gain: 0.8 }));
  on('time:phase', (p) => { if (p.phase === 'dawn') play('sting:dawn'); });
  on('quest:stage', (p) => { if (p.stage > 0) play('sting:quest'); });
  on('boss:defeated', () => play('sting:ending'));
  // Magic spells, Level Up, Shop, Interiors & Adventurers' Guild audio + balanced haptics
  on('magic:cast', (p) => {
    if (p.spell === 'heal') { play('heal'); play('sting:seed', { gain: 0.6 }); }
    else if (p.spell === 'fire') { play('fireLit', { pos: p.pos }); play('fan'); }
    else if (p.spell === 'ice') { play('shard', { pos: p.pos }); play('fizzle', { pos: p.pos }); }
    else if (p.spell === 'thunder') { play('explosion', { pos: p.pos, dur: 1.0 }); play('parryPerfect'); }
  });
  onAny('magic:cast', (p) => {
    const k = p.spell === 'thunder' ? 0.52 : p.spell === 'fire' ? 0.42 : p.spell === 'ice' ? 0.34 : 0.24;
    pulseBoth(k, p.spell === 'thunder' ? 85 : 50);
  });
  on('player:levelup', () => { play('sting:shrine', { gain: 1.0 }); });
  onAny('player:levelup', () => { pulseBoth(0.45, 70); setTimeout(() => pulseBoth(0.32, 55), 110); });
  on('shop:buy', () => { play('shard'); play('item'); });
  on('guild:complete', () => { play('sting:quest', { gain: 0.9 }); });
  on('interior:enter', () => { play('holsterOut'); play('bellSmall'); });
  on('interior:exit', () => { play('holsterIn'); });
  on('memory:start', () => play('sting:memoryStart', { gain: 0.9 }));
  onAny('memory:start', () => pulseBoth(0.24, 48));
  onAny('memory:beat', (p) => {
    A.resume();
    if (p && p.i > 0 && live()) play('sting:memoryBeat', { gain: 0.45 });
    if (ctx.settings?.get?.('voiceOver') === false) return;
    if (p && p.voiceId && voices && voices.play(p.voiceId, p.line)) return;
    if (p && p.line && live()) play('voice', { pitch: p.who === 'gando' ? 0.72 : p.who === 'towa' ? 1.35 : 1.18, n: 4, pos: p.pos });
  });
  onAny('memory:end', () => { voices?.stop?.(); if (live()) play('sting:memoryEnd', { gain: 0.75 }); });
  on('ui:click', () => play('click'));
  on('ui:menu', () => play('click'));

  function findEnemy(id) {
    const L = ctx.game && ctx.game.enemies && ctx.game.enemies.list;
    if (!L) return null;
    for (const e of L) if (e.id === id) return e;
    return null;
  }
  return A;
}
