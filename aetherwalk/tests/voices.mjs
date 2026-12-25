// tests/voices.mjs — 声とせりふが合っているか。
//   ・台本（tools/voice_manifest.mjs）のせりふ全部に、録音したときと同じ文の声がある
//   ・ゲームの中で、導入・場面・ひとこと・島の人びと・影の王・店の人のせりふから、日本語でも英語でも声が見つかる
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { buildWindwalkerManifest } from '../tools/voice_manifest.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright'); const serve = require('./serve.cjs');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, 'audio/voices');
let fail = 0; const ck = (ok, m) => { if (!ok) fail++; console.log(`[voices] ${ok ? 'ok  ' : 'FAIL'} ${m}`); };
const ix = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')), { lines } = await buildWindwalkerManifest();
const key = (l) => l.id.replace(/^ww\//, ''), bad = (f) => lines.filter((l) => !f(l, ix[key(l)])).map(key);
const show = (a) => (a.length ? `：${a.length} 行 ${a.slice(0, 8).join(' ')}` : '');
const none = bad((l, e) => e && fs.existsSync(path.join(dir, e.file))); ck(!none.length, `せりふ ${lines.length} 行ぜんぶに声がある${show(none)}`);
const old = bad((l, e) => !e || e.text === l.displayText); ck(!old.length, `声は、いまの文で録ったもの${show(old)}`);
const odd = bad((l, e) => !e || (e.seconds > 0.5 && e.seconds < 16)); ck(!odd.length, `声の長さがおかしくない${show(odd)}`);

const g = bad((l, e) => !e || (e.gain > 0.3 && e.gain < 3)); ck(!g.length, `声の大きさをそろえる倍率がある${show(g)}`);

const srv = await serve(), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.goto(`http://127.0.0.1:${srv.address().port}/?desktop&fresh&seed=1`); await p.waitForFunction(() => window.AW && AW.ready, null, { timeout: 60000 });
const out = await p.evaluate(async () => {
  AW.ctx.renderer.render = () => {}; if (AW.ctx.post) AW.ctx.post.enabled = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), S = await import('/js/game/story.data.js'), P = await import('/js/game/prologue.data.js'), N = await import('/js/game/npcs.data.js');
  AW.ctx.audio.resume?.(); for (let i = 0; i < 100 && !AW.ctx.audio.voices?.ready; i++) await wait(50); const V = AW.ctx.audio.voices, rows = [];
  for (const a of P.PROLOGUE_ACTS) for (const x of a.beats) rows.push([x.id, x.ja, x.en]);
  for (const [k, l] of Object.entries(S.LINES)) l.forEach((x, i) => rows.push([`${k}_${i}`, x[1], x[2]]));
  for (const x of S.BARKS) rows.push([x.id, x.ja, x.en]); for (const [k, x] of Object.entries(S.KING_BARKS)) rows.push([`king_${k}`, ...x]);
  for (const d of Object.values(N.NPC_DEFS)) for (const e of d.talks) e.say.forEach((x, i) => rows.push([`${e.voicePrefix}_${i}`, x[0], x[1]]));
  const miss = []; for (const [li, lang] of [[1, 'ja'], [2, 'en']]) { AW.ctx.settings.set('lang', lang); for (const r of rows) if (!(V.duration(r[0], r[li]) > 0)) miss.push(`${lang}/${r[0]}`); }
  AW.ctx.settings.set('lang', 'ja'); const heard = []; for (const r of [rows[0], ...S.BARKS.slice(0, 2).map((x) => [x.id, x.ja]), ['king_p1', S.KING_BARKS.p1[0]]]) {
    let end = false; const t = performance.now(); V.play(r[0], r[1], { onEnded: () => { end = true; } }); while (!end && performance.now() - t < 15000) await wait(50); heard.push([r[0], end, (performance.now() - t) / 1000, V.duration(r[0], r[1])]); }
  // 影の王の声の途中でミナが話しだしても、さえぎらない。王の声が終わってから、ミナが話す。字幕は声より先に消えない
  const M = AW.ctx.game.mina, caps = []; AW.ctx.events.on('ui:bark', (e) => caps.push([e.id, e.sec, performance.now()]));
  AW.ctx.game.quest.flags.barks = {}; let kingEnd = 0; V.play('king_p1', S.KING_BARKS.p1[0], { onEnded: () => { kingEnd = performance.now(); } }); await wait(600); const cut = M.say('respawn', true);
  for (let i = 0; i < 300 && !caps.some((c) => c[0] === 'b_dead'); i++) await wait(50); const c = caps.find((x) => x[0] === 'b_dead');
  const turn = { cut, kingEnd: kingEnd > 0, after: !!c && kingEnd > 0 && c[2] >= kingEnd, cap: c ? c[1] : 0, sec: V.duration('b_dead', S.BARKS.find((x) => x.id === 'b_dead').ja) };
  return { n: rows.length, miss, heard, turn, errors: AW.errors.slice() };
});
ck(!out.miss.length, `ゲームの中で、日本語も英語も ${out.n} 行ぜんぶに声が見つかる${show(out.miss)}`);
for (const [id, end, took, sec] of out.heard) ck(end && took > sec * 0.8, `${id} が最後まで鳴った（${took.toFixed(1)} 秒／声 ${sec} 秒）`);
ck(!out.turn.cut && out.turn.kingEnd && out.turn.after, `ミナは、影の王の声が終わるまで待ってから話す ${JSON.stringify(out.turn)}`);
ck(out.turn.cap > out.turn.sec, `字幕は、声が終わるまで出ている（字幕 ${out.turn.cap.toFixed(1)} 秒／声 ${out.turn.sec} 秒）`);
ck(!out.errors.length, `エラーなし ${out.errors.join(' | ')}`);
await b.close(); srv.close(); console.log(fail ? `[voices] ${fail} failed` : '[voices] all passed'); process.exit(fail ? 1 : 0);
