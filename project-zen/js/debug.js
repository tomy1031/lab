// js/debug.js — ?test=1: window.__app, a read-only snapshot of the game for the Playwright tests, plus a few
// controls (fixed-step stepping, seeding, starting a stage, pinning an enemy's state, forcing a hand shape).
import * as THREE from 'three';
import { TIME } from './config.js';

const r3 = (v) => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];

export function exposeApp(game) {
  const app = {
    ready: true,
    get state() { return game.flow.state; },
    get stage() { return game.flow.stageNo; },
    get mode() { return game.mode; },
    get xrActive() { return !!game.renderer.xr.getSession(); },
    get time() { const t = game.time; return { T: game.Tfinal, Traw: game.T, m: t.m, still: t.still, gameTime: t.gameTime, realTime: t.realTime, dz: { ...t.dz } }; },
    get player() {
      const pg = game.pg;
      const hand = (h) => ({ shape: h.shape, tracked: h.tracked, source: h.source, holding: h.holding ? h.holding.type : null, pos: r3(h.pos), speed: +h.speed.toFixed(2), grab: +h.grabStrength.toFixed(2) });
      return { ki: pg ? pg.ki : 5, posture: pg ? pg.posture : 100, broken: !!(pg && pg.broken > 0), head: r3(game.head.pos), hands: { left: hand(game.hands[0]), right: hand(game.hands[1]) } };
    },
    get enemies() {
      return game.fight.enemies.map((e) => ({ id: e.id, kind: e.kind, armed: e.armed, hp: e.g.hp, posture: e.g.posture, state: e.state, move: e.move?.id || null, seen: e.seen, token: e.token, pos: r3(e.pos), wait: e.wait }));
    },
    get items() { return game.fight.items.filter((i) => i.alive).map((i) => ({ id: i.id, type: i.type, state: i.state, owner: i.owner, pos: r3(i.pos) })); },
    get log() { return game.log; },
    get haptics() { return game.haptics.log; },
    get audio() { return { cutoff: game.audio.cutoff, detune: game.audio.detune, running: !!game.audio.ctx }; },
    get scroll() { return game.scroll.spec; },
    get plaques() { return game.plaques.items.map((p) => ({ id: p.id, label: p.label, pos: r3(p.mesh.getWorldPosition(new THREE.Vector3())) })); },
    get result() { return game.flow.result; },
    get tutorial() { return game.flow.stage?.tutorial ? game.flow.tut : null; },
    game,
    test: {
      // fixed steps of 1/72 s; the automatic loop stops advancing the game
      step(n = 1) { game.manual = true; for (let i = 0; i < n; i++) game.step(TIME.testDt); game.render(); return app.time; },
      // the same without drawing (long scripted runs: nothing is presented in between, so draw only at the end)
      run(n = 1) { game.manual = true; for (let i = 0; i < n; i++) game.step(TIME.testDt); return app.time; },
      auto() { game.manual = false; },
      setSeed(n) { game.rng.reseed(n); },
      startStage(n, { bow = false } = {}) {
        if (game.mode === 'none') { game.mode = 'pc'; game.desktop.enabled = true; document.getElementById('start').classList.add('hidden'); }
        game.audio.start();
        game.flow.start(n, { skipBow: !bow });
      },
      // pin an enemy: { state: 'windup', move: 'jodan', windup }, { state: 'recover', hold: true }, { hp, posture, wait }
      setEnemy(id, o = {}) {
        const e = game.fight.enemies.find((x) => x.id === id) || game.fight.enemies[0];
        if (!e) return null;
        if (o.hp !== undefined) e.g.hp = o.hp;
        if (o.posture !== undefined) e.g.posture = o.posture;
        if (o.wait !== undefined) e.wait = o.wait;
        if (o.pos) { e.pos.set(o.pos[0], 0, o.pos[2]); }
        if (o.blind !== undefined) e.blind = o.blind;
        if (o.state === 'windup') {
          const ctx = { player: game.fight.playerView(), enemies: game.fight.enemies, events: [], sparks: game.fx.sparks };
          e.token = true;
          e.beginMove({ id: o.move || 'jodan', side: o.side || 1, feint: false }, ctx, o.windup ?? e.windupTime());
          if (o.t) e.move.t = o.t;
        }
        if (o.state === 'recover') {
          e.move = e.move || { id: 'chudan', side: 1, tip: e.rig.toWorld(e.rig.j.haR, new THREE.Vector3()), done: true };
          e.state = 'recover'; e.t = 0; e.recoverLen = o.hold ? 999 : e.recoverTime();
        }
        if (o.state === 'broken') { e.g.posture = 0; e.g.broken = 1.6; }
        return e.id;
      },
      forceShape(hand, shape) { game.hands[hand === 'left' ? 0 : 1].forced = shape || null; },
      look(yaw, pitch) { game.desktop.yaw = yaw; game.desktop.pitch = pitch; },
      enemyHeadPoint(id) { const e = game.fight.enemies.find((x) => x.id === id) || game.fight.enemies[0]; return r3(e.rig.toWorld(e.rig.j.head, new THREE.Vector3())); },
      enemyPart(id, name) { const e = game.fight.enemies.find((x) => x.id === id) || game.fight.enemies[0]; const p = e.rig.parts[name]; return { a: r3(p.wa), b: r3(p.wb), r: p.r }; },
    },
  };
  window.__app = app;
  return app;
}
