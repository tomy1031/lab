// tools/bot.js — runs inside the page: a player with only the PC controls. window.__bot(sceneNo, maxFrames) → report.
window.__bot = (no, max = 72 * 180) => {
  const a = window.__app, g = a.game, d = g.desktop, V = () => g.head.pos.clone();
  const see = (p) => { const v = p.clone().sub(g.head.pos), y = Math.atan2(-v.x, -v.z), pi = Math.atan2(v.y, Math.hypot(v.x, v.z)); let dy = y - d.yaw; while (dy > Math.PI) dy -= 6.28319; while (dy < -Math.PI) dy += 6.28319; const s = 0.09; d.yaw += Math.max(-s, Math.min(s, dy)); d.pitch += Math.max(-s, Math.min(s, pi - d.pitch)); return Math.abs(dy) + Math.abs(pi - d.pitch) < 0.12; };
  // walk to a place on the floor, whichever way it is looking
  const step = (x, z, near = 0.05) => { const dx = x - g.head.pos.x, dz = z - g.head.pos.z, c = Math.cos(d.yaw), s = Math.sin(d.yaw), r = dx * c - dz * s, f = -(dx * s + dz * c); for (const [k, on] of [['KeyD', r > near], ['KeyA', r < -near], ['KeyW', f > near], ['KeyS', f < -near]]) on ? d.keys.add(k) : d.keys.delete(k); return Math.hypot(dx, dz); };
  const h1 = () => g.hands[1].holding, st = g.deaths || 0, log0 = g.log.length; let go = null, cool = 0, i = 0, maxV = 0, maxA = 0, prev = new Map(), gt = 0; const t0 = g.clock;
  if (no !== null) g.play(no); const target = g.no;
  for (; i < max; i++) {
    cool--; d.keys.add('Space'); const foes = g.foes.filter((f) => f.solid), ns = g.needles.filter((n) => n.owner === 'foe' && !n.held).map((n) => ({ n, t: n.pos.distanceTo(g.head.pos) / n.speed })).sort((x, y) => x.t - y.t), p = g.palms[0], near = foes.map((f) => ({ f, d: f.world('chest').distanceTo(g.head.pos) })).sort((x, y) => x.d - y.d); if (g.cat?.alive) near.sort((x, y) => (y.f.spec.prey ? 1 : 0) - (x.f.spec.prey ? 1 : 0));
    d.fire = false; const blade = near.find((e) => ['cutup', 'cut'].includes(e.f.state) && e.d < 1.7), w = g.hands[1].holding, gun = w?.spec.gun || w?.spec.bow;
    if (g.glass) { d.keys.delete('KeyA'); d.keys.delete('KeyD'); d.palm = true; a.run(1); if (g.state === 'clear' || g.state === 'show') break; continue; }   // the mirror: put your palm to his
    d.keys.delete('KeyQ'); if (g.def?.flip) for (const k of ['Space', 'KeyA', 'KeyD']) d.keys.delete(k);
    // he has turned round: nobody moves
    const D = g.world.daruma; if (D?.play && (D.watching || D.due < 0.45)) { d.keys.clear(); d.palm = false; a.run(1); if (g.state === 'clear' || g.state === 'show') break; continue; }
    // a wall is coming: be the shape of its opening, or break it
    const wall = g.world.gates?.list.filter((q) => !q.broken && !q.done && q.z > -5).sort((x, y) => y.z - x.z)[0]; if (wall) { const n0 = ns[0]; d.palm = !!n0 && n0.t < 0.7 && !p.spent && p.energy > 0.05; step({ left: -0.5, right: 0.5, leanR: 0.54, leanL: -0.54 }[wall.kind] || 0, 0); wall.kind === 'low' && wall.z > -1.6 ? d.keys.add('KeyC') : d.keys.delete('KeyC'); see(d.palm ? n0.n.pos : p.held.length && foes[0] ? foes[0].world('chest') : V().setZ(-3).setY(1.4)); if (!wall.P && wall.z > -0.62 && cool < 0) { d.events.push('act'); cool = 24; } a.run(1); if (g.state === 'clear' || g.state === 'show') break; continue; } d.keys.delete('KeyC');
    // the stone under it is about to fall: to the next one that holds; and at the end, off it
    const tl = g.def?.tiles && g.world.tiles; if (tl) { if (g.faith) { if (!g.faith.dir) step(g.faith.sx > 0.1 ? -0.3 : 0.8, g.faith.sz); a.run(1); if (g.state === 'clear' || g.state === 'show') break; continue; } const K = tl.constructor, me = Math.max(0, K.under(V().x, V().z)), bad = (i) => (tl.gone(i, g.world.now) ? 9 : 0) + tl.warn(i, g.world.now), best = [...Array(9).keys()].map((i) => { const [x, z] = K.spot(i); return { i, x, z, w: bad(i) * 3 + Math.hypot(x - V().x, z - V().z) + 0.2 * Math.hypot(x, z) }; }).sort((x, y) => x.w - y.w)[0]; if (bad(me) > 0.01) { d.palm = false; step(best.x, best.z); a.run(1); if (g.state === 'clear' || g.state === 'show') break; continue; } for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) d.keys.delete(k); }
    // the watch: once enough is in the air (or the blow has all but landed, the cat is gone, the sea is over it), squeeze it and lean about until that is undone
    // one of the two lies there and the other stands: back to before the shot, then the other one, while he who I was does the first again
    if (go && !go.back && (!go.mate.alive || g.sceneT > go.to + 3.5 || g.sceneT < go.to - 0.5)) go = null; if (go) near.sort((x, y) => (y.f === go.mate ? 1 : 0) - (x.f === go.mate ? 1 : 0));
    const w0 = g.hands[0].holding, sp = w0?.spec.spring && (w0.left ?? 3) > 0.05 ? w0 : null; if (sp) { if (g.twin && !go && !g.back && (sp.left ?? 3) > 1.3) { const one = g.foes.find((f) => f.alive && f.spec.pair && f.state === 'gather'), mate = one && foes.find((f) => f !== one && f.spec.pair === one.spec.pair && f.state !== 'gather'); if (mate) go = { mate, to: g.sceneT - 1.2, back: true }; } if (go?.back && g.sceneT <= go.to + 0.02) go.back = false; const out = ns.length, sea = g.world.wave?.time ? g.world.wave.left : 99; const lost = g.cat && !g.film && h1() && (!g.cat.alive || (g.back && foes.some((f) => f.spec.prey && ['cutup', 'cut', 'windup', 'strike'].includes(f.state)))); if (g.brink || lost || go?.back || (g.twin ? sea < (g.back ? 3 : 0.8) && sp.left > (g.back ? 0.06 : 0.6) : g.back ? out || (sea < 4 && sp.left > 0.1) : out >= 3 || sea < 0.8)) { d.palm = false; d.keys.add('KeyQ'); const f = go ? { f: go.mate } : near[0]; if (f) see(f.f.world('chest')); a.run(1); if (g.state === 'clear' || g.state === 'show') break; continue; } }
    const danger = ns[0] && ns[0].t < 0.75, fist = near.find((e) => e.f.threat?.kind === 'fist' && e.d < 1.5);
    if (danger && !p.spent && p.energy > 0.05) { d.palm = see(ns[0].n.pos) || d.palm || ns[0].t < 0.45; }
    else if (danger) { d.palm = false; const s = ns[0].n.dir; d.keys.add(Math.sin(i * 0.02) > 0 ? 'KeyA' : 'KeyD'); }
    else if (p.held.length && foes.length) { if (see(foes[0].world('chest')) && cool < 0) { d.events.push('act'); cool = 12; } }
    else if (blade && !p.spent && blade.f.state === 'cut') { see(blade.f.edge()?.[1] || blade.f.world('haR')); d.palm = true; }
    else if (gun && near.length) { d.palm = false; const e = near[0].d < 2.6 ? near[0] : near.find((x) => x.f.threat) || near[0]; if (see(e.f.world('chest')) && cool < 0) { d.fire = true; d.events.push('act'); cool = 14; } }
    else {
      d.palm = false; d.keys.delete('KeyA'); d.keys.delete('KeyD'); const h = g.hands[1], n0 = near[0]; if (g.cat) { if (g.cat.alive && n0?.f.spec.prey && n0.d < 2.6) step(...(({ x, z }) => [x * 0.45, z * 0.45])(n0.f.pos), 0.08); else step(0, 0, 0.08); }
      if (n0 && n0.d < 1.35) { if (see(n0.f.world('chest')) && cool < 0) { d.events.push('act'); cool = 24; } }
      else if (h.holding && !h.holding.isBlade && near.length) { const f = near.at(-1).f; if (see(f.world('chest')) && cool < 0) { d.events.push('act'); cool = 24; } }
      else if (g.def?.twin && h.holding?.isBlade && near.length && near[0].d > 2.6 && !near.some((e) => e.f.melee)) { if (see((go?.mate || near[0].f).world('chest')) && cool < 0) { d.events.push('drop'); cool = 24; } }
      else if (h.holding && near.length && !g.def?.flip && !near.some((e) => e.f.melee)) { if (see(near[0].f.world('chest')) && cool < 0) { d.events.push('act'); cool = 24; } }
      else { let it = !h.holding && g.items.find((x) => x.state === 'rest'); if (it && g.def?.twin) it = (!g.hands[0].holding && g.items.find((x) => x.state === 'rest' && x.spec.spring)) || g.items.find((x) => x.state === 'rest' && x.spec.gun) || it; if (it && (near.length || (g.def.choice && !g.chosen))) { if (see(it.pos) && cool < 0) { d.events.push('act'); cool = 16; } } else if (near.length) see(near[0].f.world('chest')); }
    }
    a.run(1); const dg = g.sceneT - gt; gt = g.sceneT;
    // how fast does anything on a figure really move, in game time?
    if (g.state === 'play' && dg > 1e-5) for (const f of g.foes) if (f.solid) for (const k of ['haL', 'haR', 'head', 'ftL', 'ftR']) { const q = f.rig.j[k], id = f.id + k, w = prev.get(id); if (w && w.gt === g.sceneT - dg) { const v = q.distanceTo(w.p) / dg; if (v > maxV) { maxV = v; g.worst = [f.state, k, f.kind]; } } prev.set(id, { p: q.clone(), gt: g.sceneT }); }
    if (g.state === 'clear' || g.state === 'show') break;
  }
  d.palm = false; d.fire = false; d.keys.clear(); const ev = {}; for (const l of g.log.slice(log0)) ev[l.type] = (ev[l.type] || 0) + 1;
  return { no: target, ok: g.state === 'clear' || g.state === 'show', deaths: (g.deaths || 0) - st, real: +(g.clock - t0).toFixed(1), game: +g.sceneT.toFixed(1), maxV: +maxV.toFixed(1), worst: g.worst, ev };
};
