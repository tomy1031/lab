// tests/audio.cjs — sound without ears.   node tests/audio.cjs [--fast]      (--fast: without the run in the real game)
// Every sound can be made, is not silent, does not clip; loops close; every name the game calls exists and comes out of the mixing desk;
// every course has its own piece in real song form at the right loudness; nothing sounds before a gesture or with ?nosound; pause is silent; it costs little.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const serve = require('./serve.cjs');
const root = process.env.DD_ROOT || path.join(__dirname, '..');
let bad = 0;
const check = (ok, what, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ' — ' + more : ''}`); if (!ok) bad++; };
(async () => {
  const srv = await serve(0, root), base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
  await page.goto(base + 'manifest.webmanifest');

  // ---- 1. every recipe
  const made = await page.evaluate(async () => {
    const { render } = await import('/js/engine/audio/render.js'), { EFFECTS } = await import('/js/engine/audio/effects.js'), { LOOPS } = await import('/js/engine/audio/loops.js'), { VOICES } = await import('/js/engine/audio/voices.js'), { INSTRUMENTS } = await import('/js/engine/audio/instruments.js');
    const keys = [...Object.entries(EFFECTS).flatMap(([n, e]) => Array.from({ length: e.v || 1 }, (_, i) => `x:${n}:${i}`)), ...Object.keys(LOOPS).map((n) => 'l:' + n), ...Object.entries(VOICES).flatMap(([i, m]) => Object.keys(m).map((k) => `v:${i}.${k}`)), ...Object.entries(INSTRUMENTS).flatMap(([n, I]) => [I.z[0], I.z[I.z.length - 1]].map((z) => `i:${n}:${z}`))];
    const wrong = [], t0 = performance.now(); let slow = ['', 0];
    for (const k of new Set(keys)) {
      try {
        const t = performance.now(), r = render(k), ms = performance.now() - t; if (ms > slow[1]) slow = [k, ms]; let pk = 0, e = 0, nan = 0;
        for (const c of r.ch) for (const x of c) { if (!Number.isFinite(x)) nan++; const a = Math.abs(x); if (a > pk) pk = a; e += x * x; }
        const rms = Math.sqrt(e / r.ch.length / r.ch[0].length); if (nan || pk > 0.96 || pk < 0.05 || rms < 0.002) wrong.push(`${k} peak ${pk.toFixed(2)} rms ${rms.toFixed(4)} nan ${nan}`);
        if (k[0] === 'l') { const c = r.ch[0], n = c.length; let step = 0; for (let i = 1; i < n; i++) step = Math.max(step, Math.abs(c[i] - c[i - 1])); if (Math.abs(c[0] - c[n - 1]) > step * 1.05 + 0.01) wrong.push(`${k} does not close: ${Math.abs(c[0] - c[n - 1]).toFixed(3)} against ${step.toFixed(3)}`); }
      } catch (e) { wrong.push(`${k} ${e.message}`); }
    }
    return { n: new Set(keys).size, wrong, ms: Math.round(performance.now() - t0), slow: `${slow[0]} ${slow[1].toFixed(0)} ms` };
  });
  check(!made.wrong.length, `${made.n} sounds are made, none silent, none clipped, loops close`, made.wrong.slice(0, 6).join(' | ') || `${made.ms} ms in all, slowest ${made.slow}`);

  // ---- 2. every name the game uses
  const src = fs.readdirSync(path.join(root, 'js'), { recursive: true }).filter((f) => /\.js$/.test(f) && !/vendor|engine.audio/.test(f)).map((f) => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n');
  const names = new Set([...src.matchAll(/(?:audio\??\.play|sfx)\(\s*'([\w]+)'/g)].map((m) => m[1]));
  for (const m of fs.readFileSync(path.join(root, 'js/race/items.js'), 'utf8').matchAll(/^\s*(\w+): \{ name: /gm)) names.add('use_' + m[1]);
  names.delete('none'); names.delete('use_');
  const heard = await page.evaluate(async (names) => {
    const { GameAudio } = await import('/js/engine/audio.js'), { EFFECTS } = await import('/js/engine/audio/effects.js'), all = [...new Set([...names, ...Object.keys(EFFECTS), 'miniturbo', 'driftlevel'])].filter((n) => n !== 'finish' && n !== 'finallap'), step = 1.6, sr = 24000;
    const ctx = new OfflineAudioContext(2, Math.round(all.length * step * sr), sr), A = new GameAudio({ ctx, worker: false }); await A.bank.need(Object.entries(EFFECTS).flatMap(([n, e]) => Array.from({ length: e.v || 1 }, (_, i) => `x:${n}:${i}`)));
    const missing = names.filter((n) => !A.has(n)); all.forEach((n, i) => A.play(n, 1, { at: i * step + 0.01 })); A.voices = [];
    const b = await ctx.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1), quiet = [], loud = [];
    all.forEach((n, i) => { let e = 0, pk = 0; const a = Math.round(i * step * sr), z = a + Math.round(step * sr); for (let j = a; j < z; j++) { e += l[j] ** 2 + r[j] ** 2; pk = Math.max(pk, Math.abs(l[j]), Math.abs(r[j])); } if (pk < 0.01) quiet.push(n); if (pk > 0.98) loud.push(`${n} ${pk.toFixed(2)}`); });
    return { n: all.length, missing, quiet, loud };
  }, [...names]);
  check(names.size > 40 && !heard.missing.length, `the ${names.size} names in the game's code are all known`, heard.missing.join(', '));
  check(!heard.quiet.length && !heard.loud.length, `${heard.n} effects come out of the mixing desk`, [...heard.quiet.map((n) => n + ' silent'), ...heard.loud].join(', '));

  // ---- 3. the music
  const ids = [...fs.readFileSync(path.join(root, 'js/courses/index.js'), 'utf8').matchAll(/^import \w+ from '\.\/(\w+)\.js'/gm)].map((m) => m[1]);
  const music = await page.evaluate(async (ids) => {
    const { GameAudio } = await import('/js/engine/audio.js'), { Tune, samples, score } = await import('/js/engine/audio/player.js'), { SONGS } = await import('/js/engine/audio/songs.js'), { AIRS } = await import('/js/engine/audio/world.js'), out = {}, sr = 24000;
    const lead = (S) => S.notes.filter((o) => ['lead', 'tro', 'fl', 'cla'].includes(S.tracks[o.k].name)).slice(0, 60).map((o) => o.m).join();
    for (const c of [...ids, 'menu', 'result']) {
      const S = score(c), own = SONGS[c] && (AIRS[c] || c === 'menu' || c === 'result'), sec = (S.length - S.loop) * 60 / S.bpm, ctx = new OfflineAudioContext(2, 14 * sr, sr), A = new GameAudio({ ctx, worker: false });
      await A.bank.need(samples(c)); const T = new Tune(ctx, A.bank, A.musicBus, c, { at: S.loop + 16 * (AIRS[c] ? 1 : 0), when: 0.02 }); await new Promise((r) => setTimeout(r, 20)); T.tick(14, 0);
      const b = await ctx.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1); let e = 0, pk = 0; for (let i = sr; i < l.length; i++) { e += l[i] ** 2 + r[i] ** 2; pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i])); }
      out[c] = { own: !!own, sec, parts: new Set(SONGS[c].form.split(' ').map((p) => p[0])).size, lead: lead(S), tracks: S.tracks.length, layers: ['sp', 'first', 'fin'].filter((n) => S.tracks.some((t) => t.layer === n)).length, calm: S.tracks.some((t) => t.calm), db: 10 * Math.log10(e / (l.length - sr)), pk };
    }
    return out;
  }, ids);
  const courses = Object.entries(music).filter(([n]) => !['menu', 'result'].includes(n));
  check(courses.length === 8 && courses.every(([, m]) => m.own) && new Set(Object.values(music).map((m) => m.lead)).size === Object.keys(music).length, 'every course has its own tune');
  check(courses.every(([, m]) => m.sec >= 60 && m.parts >= 4 && m.tracks >= 12 && m.layers === 3 && m.calm), 'real song form: 60 s and more before it repeats, four parts, layers for speed, first place and the last lap', courses.map(([n, m]) => `${n} ${m.sec.toFixed(0)} s`).join(', '));
  check(Object.values(music).every((m) => m.db > -24 && m.db < -11 && m.pk < 0.95), 'the music is as loud as it should be and does not clip', Object.entries(music).map(([n, m]) => `${n} ${m.db.toFixed(0)} dB/${m.pk.toFixed(2)}`).join(', '));
  check(!errors.length, 'no errors while making sound', errors.slice(0, 3).join(' | '));

  // ---- 4. in the game itself
  if (!process.argv.includes('--fast')) {
    const count = () => { window.made = 0; const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(...a) { super(...a); window.made++; window.AC1 = this; } }; };
    const open = async (q) => { const p = await browser.newPage(); p.setDefaultTimeout(240000); const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); }); await p.addInitScript(count); await p.goto(base + q); await p.waitForFunction(() => window.DD?.ready && ['countdown', 'race'].includes(window.DD.debug.state().phase)); return [p, err]; };
    const [g, err] = await open('?course=6&skipintro&autoplay&quality=low&seed=5&cpu=5');
    check(await g.evaluate(() => window.made === 0), 'nothing is created before a gesture');
    await g.mouse.move(640, 300); await g.mouse.down(); await g.mouse.up();
    await g.waitForFunction(() => window.DD.debug.state().phase === 'race' && window.DD.debug.audio?.tune && !window.DD.debug.audio.tune.calm, null, { timeout: 200000 }).catch(() => {}); await g.waitForTimeout(6000);
    await g.waitForFunction(() => [...window.DD.debug.audio.world.loops.values()].filter((l) => l.src).length > 1, null, { timeout: 30000 }).catch(() => {});
    const s = await g.evaluate(() => { const A = window.DD.debug.audio; return { heard: +(A.ctx.currentTime - (A.tune?.t0 ?? 0)).toFixed(1), lag: +(A.lag || 0).toFixed(2), calm: A.tune?.calm, made: window.made, state: A.ctx?.state, song: A.tune?.id, notes: A.tune?.count || 0, frame: A.stats.ms / Math.max(1, A.stats.frames), n: A.stats.frames, worker: !!A.bank?.worker, loops: [...(A.world?.loops.values() || [])].filter((l) => l.src).length, MB: Math.round(A.bank.bytes / 1e6), left: A.bank.asked.size, room: !!A.tune?.rev.buffer }; });
    check(s.made === 1 && s.state === 'running' && s.song === 'phnompenh' && s.notes > 40 && s.room, 'after a gesture the course plays its own tune', JSON.stringify(s));
    check(s.n > 5 && s.frame < 1.5, 'main.js calls audio.frame() and it costs less than 1.5 ms', `${s.frame.toFixed(2)} ms over ${s.n} frames`); check(s.loops > 2 && s.MB < 90, 'motor, wheels and air are running, memory is modest', `${s.loops} loops, ${s.MB} MB`);
    const p = await g.evaluate(async () => { const A = window.DD.debug.audio; A.pause(true); await new Promise((r) => setTimeout(r, 900)); const n = A.tune.count, l = [...A.world.loops.values()].filter((l) => l.src).length; await new Promise((r) => setTimeout(r, 700)); const still = A.tune.count === n; A.pause(false); await new Promise((r) => setTimeout(r, 1500)); return { still, l, again: A.tune.count > n }; });
    check(p.still && p.again, 'pause stops the music where it is, and it goes on from there', JSON.stringify(p)); check(!err.length, 'no errors in the game', err.slice(0, 3).join(' | ')); await g.close();
    const [q] = await open('?course=1&skipintro&nosound&quality=low&seed=5&cpu=1'); await q.mouse.click(640, 300); await q.waitForTimeout(800); check(await q.evaluate(() => window.made === 0), 'with ?nosound nothing is created at all'); await q.close();
  }
  await browser.close(); srv.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
