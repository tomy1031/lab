// tools/audio/render.cjs — plays the game's own mixing desk into files, for checking (look.py draws and measures them).
//   node tools/audio/render.cjs <out folder> song:<id>[:last|:calm|:first] … race:<course id>[:<racer>[:music|:sfx]] …
// Writes <name>.f32 (stereo) and meta.json. "race" is a made-up race of 44 s with everything in it (see script() below).
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const serve = require('../../tests/serve.cjs');
(async () => {
  const [out, ...jobs] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const srv = await serve(0, path.join(__dirname, '../..')), browser = await chromium.launch(), page = await browser.newPage();
  page.on('console', (m) => console.log('page:', m.text().slice(0, 300))); page.on('pageerror', (e) => console.log('page error:', e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/manifest.webmanifest`);
  const meta = [];
  for (const job of jobs) {
    const t0 = Date.now(), r = await page.evaluate(async (job) => {
      const { GameAudio } = await import('/js/engine/audio.js'), { Tune, samples, score } = await import('/js/engine/audio/player.js'), { compile } = await import('/js/engine/audio/score.js');
      const [kind, id, arg, only] = job.split(':'), sr = 32000, S = score(id), spb = 60 / S.bpm, sec = kind === 'race' ? 44 : S.loop < 0 ? S.length * spb + 1.5 : arg ? 24 : (S.length + 8) * spb;
      const ctx = new OfflineAudioContext(2, Math.round(sec * sr), sr), A = new GameAudio({ ctx, worker: false }); if (only) A.setVolumes(only === 'music' ? 0.6 : 0, only === 'sfx' ? 0.85 : 0); let info = {}; const T0 = performance.now();
      if (kind === 'song') {
        await A.bank.need(samples(id)); const T = new Tune(ctx, A.bank, A.musicBus, id, { when: 0.02, calm: arg === 'calm', last: arg === 'last', at: arg === 'last' || arg === 'first' ? S.loop : 0 });
        T.level.sp = 1; for (const p of T.gates.sp) p.value = 1; if (arg === 'first' || arg === 'last') { T.level.first = 1; for (const p of T.gates.first) p.value = 1; }
        await new Promise((r) => setTimeout(r, 30)); T.tick(sec, 0); info.voices = T.count;
      } else info = await script(ctx, A, id, arg || 'luna', { samples });
      info.make = Math.round(performance.now() - T0); const T1 = performance.now(), buf = await ctx.startRendering(); info.mix = Math.round(performance.now() - T1) + ' ms for ' + sec.toFixed(0) + ' s'; const a = buf.getChannelData(0), b = buf.getChannelData(1), o = new Int16Array(a.length * 2); let peak = 0;
      for (let i = 0; i < a.length; i++) { peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i])); o[2 * i] = Math.max(-1, Math.min(1, a[i])) * 32767; o[2 * i + 1] = Math.max(-1, Math.min(1, b[i])) * 32767; }
      const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return { data: btoa(s), sr, peak, info };

      // a race told in half a minute: the grid, GO, up through the gears, a drift with all three steps, rivals passing, items, a hit, the last lap, the finish
      async function script(ctx, A, course, racer, { samples }) {
        const chars = ['luna', 'bolt', 'chili', 'garu', 'abuku', 'doron', 'popo', 'goro'], V = (x, y, z) => ({ x, y, z });
        const me = { char: { id: racer }, pos: V(0, 0, 0), vel: V(0, 0, 0), speed: 0, maxSpeed: 40, heading: 0, steer: 0, throttle: 0, brake: 0, rev: 0, drift: { active: false, level: 0, charge: 0 }, prog: 0, place: 4, boost: 0, slip: 0, surface: 'road', isHuman: true };
        const others = chars.filter((c) => c !== racer).map((c, i) => ({ char: { id: c }, pos: V(i % 2 ? 4 : -4, 0, -10 - 9 * i), vel: V(0, 0, 0), speed: 0, maxSpeed: 40, heading: 0 }));
        const race = { phase: 'countdown', raceTime: 0, karts: [me, ...others], items: { shots: [] }, track: { N: 1000, def: { id: course, road: { surface: 'asphalt' } } } };
        await A.bank.need([...samples(course), ...samples('jFinal'), ...samples('jWin'), ...samples('result'), ...samples('comet')]); A.playMusic(course); A.frame(0.03, race, me); await A.bank.need([...A.bank.asked.keys()]); await new Promise((r) => setTimeout(r, 60));
        const { EFFECTS } = await import('/js/engine/audio/effects.js'); await A.bank.need(Object.keys(EFFECTS).flatMap((n) => Array.from({ length: EFFECTS[n].v || 1 }, (_, i) => `x:${n}:${i}`)));
        const { LOOPS } = await import('/js/engine/audio/loops.js'); await A.bank.need(Object.keys(LOOPS).map((n) => 'l:' + n)); A.tune?.stop(0.01); A.tune = null; A.playMusic(course); await new Promise((r) => setTimeout(r, 60));
        const once = new Set(), when = (t, at, f) => { if (t >= at && !once.has(at + '' + f)) { once.add(at + '' + f); f(); } }; let ms = 0, n = 0, worst = 0;
        const step = (t, dt) => {
          when(t, 0.5, () => A.play('count')); when(t, 1.5, () => A.play('count')); when(t, 2.5, () => A.play('count')); when(t, 3.5, () => { race.phase = 'race'; A.play('go'); });
          if (t < 3.5) me.rev = 0.4 + 0.3 * Math.sin(t * 5); const go = t > 3.5 && t < 38; me.throttle = go && !(t > 27 && t < 28.4) ? 1 : 0;
          const top = me.boost > 0 ? 50 : 40; me.speed += (go ? (me.throttle ? (top - me.speed) * 0.55 : -me.speed * 1.5) : t > 38 ? -me.speed * 0.9 : 0) * dt; if (go) race.raceTime += dt; me.boost = Math.max(0, me.boost - dt); me.spin = Math.max(0, (me.spin || 0) - dt); me.prog = (me.prog + me.speed * dt * 0.5) % 1000; me.vel.z = me.speed; me.pos.z += me.speed * dt;
          others.forEach((k, i) => { k.speed = t > 3.5 ? Math.min(39 + (i % 3) * 2, (t - 3.5) * 13) : 0; k.vel.z = k.speed; k.pos.z += k.speed * dt; });
          const D = me.drift, d0 = 9.5, on = t > d0 && t < d0 + 3.2; if (on && !D.active) { A.play('hop'); A.play('driftstart'); } if (!on && D.active) { A.play('miniturbo', 3); me.boost = 1.4; } D.active = on; D.charge = on ? (t - d0) * 0.95 : 0; const lv = D.charge > 2.4 ? 3 : D.charge > 1.45 ? 2 : D.charge > 0.7 ? 1 : 0; if (lv > D.level) A.play('driftlevel', lv); D.level = lv; me.steer = on ? 0.6 + 0.3 * Math.sin(3 * t) : 0;
          when(t, 7, () => A.play('itemget')); for (let i = 0; i < 16; i++) when(t, 7.1 + i * 0.08, () => A.play('tick')); when(t, 8.5, () => A.play('itemready')); when(t, 15.5, () => { A.play('use_bubble'); race.items.shots.push({ kind: 'bubble', pos: V(1, 0, me.pos.z + 6), vel: V(0, 0, 62) }); }); for (const s of race.items.shots) { s.pos.z += s.vel.z * dt; s.pos.x += s.vel.x * dt; }
          when(t, 17, () => A.play('pad')); when(t, 17.05, () => { me.boost = 1.25; }); when(t, 19, () => A.play('jump')); me.air = t > 19 && t < 20.2; when(t, 19.3, () => { A.play('trick'); A.event('kart:trick', { kart: me }, me); }); when(t, 20.2, () => A.play('land')); me.slip = t > 21 && t < 22.2 ? (t - 21) / 1.2 : 0; when(t, 22.2, () => { A.play('slipboost'); me.boost = 0.9; me.place = 1; });
          for (let i = 1; i <= 6; i++) when(t, 23.4 + i * 0.13, () => A.play('shard', i)); when(t, 25, () => A.play('use_shield')); when(t, 26, () => { A.play('warn'); race.items.shots = [{ kind: 'homing', pos: V(-2, 1, me.pos.z - 32), vel: V(0, 0, 66) }]; }); when(t, 27, () => { me.spin = 1.4; race.items.shots = []; A.play('hit'); A.event('shothit', { kart: me, by: others[0], hurt: true, kind: 'homing' }, me); }); when(t, 29.4, () => A.play('explode', 0.8));
          when(t, 31, () => A.play('finallap')); when(t, 31.01, () => A.event('lap', { kart: me }, me)); when(t, 38, () => { A.play('finish', 1); me.finished = true; race.phase = 'done'; A.event('finish', { kart: me, place: 1 }, me); });
        };
        for (let k = 1, dt = 1 / 30; k * dt < ctx.length / ctx.sampleRate; k++) ctx.suspend(k * dt).then(() => { const t = k * dt; step(t, dt); const a = performance.now(); A.frame(dt, race, me); A.tick(); const c = performance.now() - a; ms += c; n++; worst = Math.max(worst, c); info.ms = ms / n; info.worst = worst; info.dropped = A.stats.dropped; ctx.resume(); });
        return info;
      }
    }, job).catch((e) => ({ error: e.message }));
    if (r.error) { console.log(job, 'ERROR', r.error.slice(0, 600)); continue; }
    const s = Buffer.from(r.data, 'base64'), i16 = new Int16Array(s.buffer, s.byteOffset, s.length / 2), f = new Float32Array(i16.length); for (let i = 0; i < f.length; i++) f[i] = i16[i] / 32768;
    const name = job.replace(/:/g, '-'); fs.writeFileSync(path.join(out, name + '.f32'), Buffer.from(f.buffer)); meta.push([name, r.sr, 2, false]); console.log(job, `${((Date.now() - t0) / 1000).toFixed(1)} s to make`, 'peak', r.peak.toFixed(3), JSON.stringify(r.info));
  }
  fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta)); await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
