// tests/items.cjs — every item, one by one, on a straight piece of road (about a minute; no pictures, only the physics):
//   given, used ahead / behind / held; the right one is hit and in the right way; every state ends; shields and held
//   things guard; star shards are lost and come back; the roulette gives something; CPUs use all they get
//   node tests/items.cjs        (DD_ROOT: test another copy)
const { chromium } = require('playwright');
const serve = require('./serve.cjs');

const fail = [];
const log = (...a) => console.log('[items]', ...a);
const check = (cond, msg) => { log(cond ? 'ok  ' : 'FAIL', msg); if (!cond) fail.push(msg); };

(async () => {
  const srv = await serve(0, ...(process.env.DD_ROOT ? [process.env.DD_ROOT] : []));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?course=1&nosound&skipintro&quality=low&seed=3&cpu=7`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.DD?.ready && window.DD.debug.race && ['intro', 'countdown', 'race'].includes(window.DD.debug.state().phase), null, { timeout: 180000 });

  // the bench: you, one kart ahead, one behind, the others far away; everybody drives straight on at 22 m/s
  await page.evaluate(async () => {
    const D = window.DD.debug, r = D.race, me = r.karts.find((k) => k.isHuman), V = r.karts.filter((k) => k !== me), it = r.items, N = r.track.N, dt = 1 / 60;
    D.renderer.r.setAnimationLoop(null);
    D.simulate(0.1); while (r.phase !== 'race') D.simulate(0.2);
    let from = 0, best = 0, run = 0;
    for (let i = 0; i < N * 2; i++) { if (Math.abs(r.track.curv[i % N]) < 0.004) { if (++run > best && run < N) { best = run; from = i - run + 1; } } else run = 0; }
    const ctl = new Map(), log = []; r.on((type, d) => log.push([type, d]));
    const ais = [...r.ais.values()], real = ais.map((a) => a.update);
    const hold = new Map(); // what the others do: keep to their lane
    const follow = (k) => { const h = r.track.T[k.idx], e = Math.atan2(h.x, h.z) - k.heading, lane = hold.get(k) ?? 0; return { throttle: k.speed < 22 ? 1 : 0, brake: 0, steer: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(e), Math.cos(e)) * 3 - (k.loc.d - lane) * 0.12)), drift: false, item: false }; };
    ais.forEach((a) => { a.update = () => follow(a.k ?? a.kart); });
    const T = window.T = {
      r, me, V, it, log, dt, real, ais,
      sum: (k) => ({ hit: k.hitKind, spin: k.spin > 0, tiny: k.tiny > 0, cream: k.cream > 0, shards: k.shards, item: k.item }),
      go(sec, c = {}, until = null) { for (let i = 0; i < sec / dt; i++) { ctl.set(me, { ...follow(me), ...c }); r.step(dt, ctl); if (until && until()) return (i + 1) * dt; } return sec; },
      put(k, m, d) { k.placeOnTrack(r.track, (from + 40 / r.track.step + m / r.track.step) % N, d); k.speed = 22; k.vel.set(Math.sin(k.heading) * 22, 0, Math.cos(k.heading) * 22); hold.set(k, d);
        for (const s of ['boost', 'invuln', 'shield', 'comet', 'tiny', 'giant', 'express', 'ghost', 'cream', 'slip', 'spin', 'flat', 'roulette', 'shards']) k[s] = 0; k.hitKind = ''; k.item = k.item2 = null; k.itemCount = 0; k.lap = 0; it.hands.get(k).hits.length = 0; it.hands.get(k).guard = null; },
      // one try: who stands where (metres ahead, sideways); everything lying about is cleared away first
      set({ ahead = 14, behind = -14, side = 0, aheadSide = side, behindSide = side } = {}) {
        for (const s of it.shots.slice()) it.endShot(s, 'gone'); for (const t of it.traps.slice()) it.endTrap(t, 'old'); it.props.length = 0; log.length = 0;
        V.forEach((k, i) => this.put(k, i === 0 ? ahead : i === 1 ? behind : -90 - 9 * i, i === 0 ? aheadSide : i === 1 ? behindSide : (i % 2) * 6 - 3));
        this.put(me, 0, 0); this.go(0.1); log.length = 0;
      },
      use(id, { hold: h = 0, back = false } = {}) { D.give(id); this.go(0.1); const c = { brake: back ? 1 : 0 }; this.go(h || 0.04, { item: true }); this.go(0.04, { ...c, item: false }); if (!['pudding', 'bubble', 'firework'].includes(id)) this.go(0.02); },
      hits: () => log.filter(([t]) => ['shothit', 'trap', 'cream', 'bell'].includes(t)).map(([t, d]) => [t, d.kart === me ? 'me' : 'v' + V.indexOf(d.kart), d.hurt]),
      has: (type) => log.some(([t]) => t === type),
    };
  });
  const run = (f) => page.evaluate(f);

  // ---- flying things: ahead, behind, held
  let r = await run(() => { T.set(); T.use('bubble', { hold: 0.4 }); const held = T.has('hold'); T.go(2, {}, () => T.V[0].spin > 0); return { held, ...T.sum(T.V[0]), other: T.sum(T.V[1]).hit, empty: T.me.item, hits: T.hits() }; });
  check(r.held && r.hit === 'tumble' && !r.other && !r.empty, `bubble: held behind the kart, let go it topples the one ahead ${JSON.stringify(r.hits)}`);
  r = await run(() => { T.set(); T.use('bubble', { back: true, hold: 0.2 }); T.go(1.6, {}, () => T.V[1].spin > 0); return { back: T.sum(T.V[1]).hit, ahead: T.sum(T.V[0]).hit, hits: T.hits() }; });
  check(r.back === 'tumble' && !r.ahead, `bubble thrown back topples the one behind ${JSON.stringify(r.hits)}`);
  r = await run(() => { T.set({ ahead: 32, aheadSide: 4 }); T.use('homing'); const target = T.it.shots[0]?.target === T.V[0]; T.go(5, {}, () => T.V[0].spin > 0); return { target, hit: T.sum(T.V[0]).hit, hits: T.hits() }; });
  check(r.target && r.hit === 'tumble', `firefly finds the kart ahead in another lane ${JSON.stringify(r.hits)}`);
  r = await run(() => { T.set({ ahead: 20 }); T.use('firework', { hold: 0.3 }); T.go(4, {}, () => T.has('explode')); return { boom: T.has('explode'), hit: T.sum(T.V[0]).hit, me: T.sum(T.me).hit, hits: T.hits() }; });
  check(r.boom && r.hit === 'launch' && !r.me, `firework bomb: throws the kart 20 m ahead into the air, not the thrower ${JSON.stringify(r.hits)}`);
  r = await run(() => { T.set({ ahead: 60 }); T.use('pudding', { hold: 0.2 }); const n = T.it.traps.length; T.go(2.5, {}, () => T.V[1].spin > 0); return { n, hit: T.sum(T.V[1]).hit, left: T.it.traps.length, hits: T.hits() }; });
  check(r.n === 1 && r.hit === 'spin' && r.left === 0, `pudding dropped behind: the follower spins, the pudding is gone ${JSON.stringify(r.hits)}`);
  r = await run(() => { T.set({ ahead: 60 }); T.use('triplebubble'); const n = [T.me.item, T.me.itemCount]; T.go(0.3); for (let i = 0; i < 2; i++) { T.go(0.1, { item: true }); T.go(0.3); } return { n, end: T.me.item, shots: T.log.filter(([t]) => t === 'use').length }; });
  check(r.n[0] === 'triplebubble' && r.n[1] === 2 && !r.end && r.shots === 3, `triple bubble: three shots, then empty (${JSON.stringify(r)})`);
  r = await run(() => { // somebody's bubble rolls into what is held behind the kart
    T.set({ ahead: 60, behind: -16 }); window.DD.debug.give('pudding'); T.go(0.3, { item: true }); const s = T.it.launch('bubble', T.V[1], { back: false }); T.go(1.5, { item: true }, () => !T.it.shots.includes(s)); return { guard: T.has('guard'), me: T.me.spin > 0, item: T.me.item }; });
  check(r.guard && !r.me && !r.item, `a pudding held behind the kart stops a bubble (${JSON.stringify(r)})`);

  // ---- on yourself: what it does, and that it ends
  r = await run(() => { T.set({ ahead: 60, behind: -60 }); const v0 = T.me.speed; T.use('boost'); T.go(0.6, { throttle: 1 }); const v1 = T.me.speed; T.go(2); return { v0, v1, end: T.me.boost }; });
  check(r.v1 > r.v0 + 5 && r.end <= 0, `rocket: ${r.v0.toFixed(1)} → ${r.v1.toFixed(1)} m/s, then over`);
  r = await run(() => { T.set({ ahead: 60, behind: -60 }); const n = []; window.DD.debug.give('triple'); for (let i = 0; i < 3; i++) { T.go(0.05, { item: true }); T.go(0.1); n.push(T.me.itemCount, T.me.boost > 0); } return { n, item: T.me.item }; });
  check(String(r.n) === '2,true,1,true,0,true' && !r.item, `triple rocket: three boosts (${r.n})`);
  r = await run(() => { T.set({ ahead: 60 }); T.use('shield'); const on = T.me.shield, hurt = T.it.hurt(T.me, 'tumble', T.V[0], 'bubble', T.me.pos); T.go(0.1); const pop = T.me.shield <= 0 && T.me.spin <= 0; T.go(2); const hurt2 = T.it.hurt(T.me, 'tumble', T.V[0], 'bubble', T.me.pos); T.set({ ahead: 60 }); T.use('shield'); T.go(9.5); return { on, hurt, pop, hurt2, end: T.me.shield }; });
  check(r.on > 8 && !r.hurt && r.pop && r.hurt2 && r.end <= 0, `shield takes one hit, not two, and runs out (${JSON.stringify(r)})`);
  for (const [id, secs, what] of [['comet', 6.5, 'spin'], ['giant', 7, 'flat'], ['express', 5, 'launch']]) {
    r = await page.evaluate(([id, secs]) => { // drive into the back of the one ahead while it runs
      T.set(); const lane = id === 'express' ? T.r.line[(T.me.idx + 10) % T.r.track.N] * 0.8 : 0; // (the express keeps to the racing line; they meet some 20 m on)
      T.set({ ahead: 9, behind: -60, side: lane }); T.use(id); const on = T.me[id] > 0; let hit = ''; T.go(2.2, { throttle: 1 }, () => { hit = T.V[0].hitKind || (T.V[0].flat > 0 ? 'flat' : ''); return hit; });
      const safe = id === 'giant' || !T.it.hurt(T.me, 'tumble', T.V[0], 'bubble', T.me.pos); T.go(secs); return { on, hit, safe, end: T.me[id], me: T.me.spin > 0 }; }, [id, secs]);
    check(r.on && r.hit && r.safe && r.end <= 0, `${id}: runs into a kart (${r.hit}; wanted something like ${what}), cannot be hurt, ends after ${secs} s`);
  }
  r = await run(() => { T.set({ ahead: 20 }); T.V[0].item = 'homing'; T.V[0].itemCount = 1; T.use('ghost'); const on = T.me.ghost > 0, safe = !T.it.hurt(T.me, 'spin', T.V[1], 'pudding', T.me.pos); T.go(5, {}, () => T.me.item); const got = T.me.item, lost = T.V[0].item; T.go(5.2); return { on, safe, got, lost, end: T.me.ghost }; });
  check(r.on && r.safe && r.got === 'homing' && !r.lost && r.end <= 0, `ghost cloak: untouchable, brings the item of the kart ahead, ends (${JSON.stringify(r)})`);

  // ---- on others
  r = await run(() => { T.set({ ahead: 25 }); T.use('cream'); T.go(1.4); const a = T.V[0].cream > 0, b = T.V[1].cream > 0; T.go(4.2); return { a, b, end: T.V[0].cream }; });
  check(r.a && !r.b && r.end <= 0, `whipped cream: on those ahead, not on those behind, wears off (${JSON.stringify(r)})`);
  r = await run(() => { T.set({ ahead: 40 }); T.V[0].item = 'boost'; T.V[0].itemCount = 1; T.use('bell'); T.go(2.5, {}, () => T.V[0].tiny > 0); const a = T.V[0].tiny, b = T.V[1].tiny, item = T.V[0].item; T.go(6.5); return { a, b, item, end: T.V[0].tiny }; });
  check(r.a > 2 && !(r.b > 0) && !r.item && r.end <= 0, `bell: shrinks those ahead (they lose what they hold), not those behind, ends (${JSON.stringify(r)})`);
  r = await run(() => { T.set({ ahead: 45 }); T.use('meteor'); const target = T.it.shots.find((s) => s.kind === 'meteor')?.target === T.V[0]; T.go(9, {}, () => T.has('explode')); return { target, boom: T.has('explode'), hit: T.sum(T.V[0]).hit, me: T.sum(T.me).hit, hits: T.hits() }; });
  check(r.target && r.boom && r.hit === 'launch' && !r.me, `falling star: lands on the leader ${JSON.stringify(r.hits)}`);

  // ---- luck: hits in a row, star shards, the roulette
  r = await run(() => { T.set({ ahead: 60 }); const got = []; for (let i = 0; i < 6; i++) { got.push(T.it.hurt(T.me, 'spin', T.V[0], 'pudding', T.me.pos)); T.go(2.4); } return got; });
  check(r[0] && r.filter(Boolean).length <= 4 && r.includes(false), `six hits 2.4 s apart: only ${r.filter(Boolean).length} get through (${r})`);
  r = await run(() => { T.set({ ahead: 60 }); T.me.shards = 5; T.it.hurt(T.me, 'spin', T.V[0], 'pudding', T.me.pos); const after = T.me.shards; const s = T.it.shards; T.go(3); return { after, loose: s.loose?.length ?? null, top: T.me.shards }; });
  check(r.after < 5 && r.after >= 2, `a hit costs star shards: 5 → ${r.after}`);
  r = await run(() => { const n = {}; for (let place = 1; place <= 8; place++) for (let i = 0; i < 60; i++) { T.me.place = place; T.r.raceTime = 60; T.it.resting = {}; T.me.item = null; const id = T.it.roll(T.me); (n[id] ||= new Set()).add(place); } T.set(); const row = T.it.rows[0], b = row.boxes ? row.boxes[0] : row; T.it.opened(T.me, { pos: T.me.pos.clone(), ...b }); T.go(1.7, {}, () => T.me.item); return { ids: Object.keys(n).length, got: T.me.item, ready: T.has('itemready') }; });
  check(r.ids >= 13 && r.got && r.ready, `a box starts the roulette and gives something (${r.got}); ${r.ids} kinds come up over all places`);

  // ---- the CPUs: whatever they get, it is used (some keep a shield or a pudding for a while)
  r = await run(() => {
    T.ais.forEach((a, i) => { a.update = T.real[i]; }); const ids = Object.keys(window.DD.debug.items || {}); const all = ids.length ? ids : ['boost', 'triple', 'pudding', 'bubble', 'triplebubble', 'homing', 'firework', 'cream', 'shield', 'ghost', 'bell', 'giant', 'comet', 'meteor', 'express'];
    const late = []; for (let i = 0; i < all.length; i += 5) {
      T.set({ ahead: 20, behind: -20 }); T.V.forEach((k, j) => T.put(k, 40 - j * 14, (j % 3) * 3 - 3)); all.slice(i, i + 5).forEach((id, j) => { const k = T.V[j + 1]; k.item = id; k.itemCount = id.startsWith('triple') ? 3 : 1; });
      const used = new Set(); for (let t = 0; t < 16; t++) { T.go(1); for (const [type, d] of T.log) if (type === 'use' || type === 'guard') used.add(d.item); } for (const id of all.slice(i, i + 5)) if (!used.has(id)) late.push(id);
    }
    return late;
  });
  check(r.filter((id) => !['shield', 'pudding', 'bubble'].includes(id)).length === 0, `CPUs use what they get within 16 s${r.length ? ' (kept: ' + r + ')' : ''}`);

  const errs = [...errors, ...(await page.evaluate(() => window.DD.errors.slice()))];
  check(errs.length === 0, 'no errors ' + errs.slice(0, 3).join(' | '));
  await browser.close(); srv.close();
  console.log(fail.length ? `\n${fail.length} item check(s) FAILED` : '\nall item checks passed');
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
