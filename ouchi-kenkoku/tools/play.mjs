// tools/play.mjs — 片づけない 日の 道のり：つづきから → なでる・おやつ・かくれんぼ → もう一度 ひらいても 町が ある
import { open } from './lib.mjs';
const d = new Date(), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const save = { v: 1, home: { uuid: null }, towns: [{ id: 1, kind: 'cups', lv: 1, uuid: null, slot: 4 }], points: 1, love: 0, chapter: 1, days: 1, day, last: null, log: [], task: null, wear: 'none', seq: 2, room: { day, cleared: [4] } };
const T = await open({ out: process.argv[2], save }), { ev, check, page } = T; let r;
await ev(() => app.begin(app.roomEnv)); r = await T.talk(); check(r.idle, 'つづきから はじまる');
await ev(() => { window.scr = (v) => { const q = v.clone().project(app.camera); return [(q.x * .5 + .5) * innerWidth, (.5 - q.y * .5) * innerHeight]; }; });
// なでる（ドラッグ）
const hp = await ev(() => scr(app.game.hero.ch.headWorld(new app.V3()))); await page.mouse.move(...hp); await page.mouse.down(); let mx = 0; for (let i = 0; i < 30; i++) { await page.mouse.move(hp[0] + Math.sin(i) * 14, hp[1] + Math.cos(i * 1.3) * 8); await page.waitForTimeout(30); mx = Math.max(mx, await ev(() => app.game.hero.ch.petAmt)); } await T.shot('room-pet'); await page.mouse.up(); check(mx > .5, `ドラッグで なでた（${mx.toFixed(2)}）`); await T.talk();
await ev(() => app.game.fire({ id: 'snack' })); await T.until(() => app.game.items.length); await page.waitForTimeout(500); { const a = await ev(() => scr(app.game.items[0].m.position)), b = await ev(() => scr(app.game.mouth())); await page.mouse.move(...a); await page.waitForTimeout(150); await page.mouse.down(); for (let i = 1; i <= 14; i++) { await page.mouse.move(a[0] + (b[0] - a[0]) * i / 14, a[1] + (b[1] - a[1]) * i / 14); await page.waitForTimeout(50); } await page.waitForTimeout(300); await page.mouse.up(); } check(await ev(() => !app.game.items.length), 'ドラッグで 口まで はこべた'); r = await T.talk(); check(r.idle && await ev(() => app.game.save.last.type === 'snack'), 'マカロンを 食べた');
await ev(() => app.game.fire({ id: 'hide' })); r = await T.talk(); await T.until(() => app.game.seek?.r && app.game.hero.g.visible); await page.waitForTimeout(500); await T.shot('room-hide'); await T.pick('x'); r = await T.talk(); check(r.idle, 'かくれんぼ');
await ev(() => { app.finish(); app.begin(app.roomEnv); }); r = await T.talk(); check(r.idle && await ev(() => app.game.towns.size === 1), `つづきから：「${r.lines[0]}」`); await T.end();
