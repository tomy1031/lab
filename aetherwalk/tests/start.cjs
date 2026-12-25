// tests/start.cjs — 旅のはじめ方：タイトルの「PC で旅立つ」を、実際に押して確かめる。
//   はじめて → 導入の場面 → 島／つづきから → 導入なしで島／はじめから → もう一度、導入の場面から
const { chromium } = require('playwright'); const serve = require('./serve.cjs');
(async () => {
  let fail = 0; const ck = (ok, m) => { if (!ok) fail++; console.log(`[start] ${ok ? 'ok  ' : 'FAIL'} ${m}`); };
  const srv = await serve(); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 800, height: 700 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const open = async () => { await p.goto(`http://127.0.0.1:${srv.address().port}/?nosound&seed=1&gfx=low`); await p.waitForFunction(() => window.AW && AW.ready, null, { timeout: 60000 }); };
  const go = () => p.click('#pc-preview');
  const now = () => p.evaluate(() => ({ pro: AW.ctx.game.prologue.active, cine: AW.ctx.game.cine.active, cls: document.body.className, seen: !!AW.ctx.game.quest.flags.prologueSeen, loaded: !!AW.ctx.game.loaded }));
  const wait = (f, ms = 20000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
  const playing = () => wait(() => !AW.ctx.game.cine.active && document.body.classList.contains('desktop') && !document.body.classList.contains('landing'));

  await open(); await go();
  ck(await wait(() => AW.ctx.game.prologue.active, 5000), 'はじめての旅は、導入の場面から始まる');
  await p.waitForTimeout(2500); await p.keyboard.press('Escape');
  ck(await playing(), '導入をとばすと、そのまま島へ出る'); ck((await now()).seen, '導入を見たことが記録された');
  await p.evaluate(() => AW.ctx.game.save());

  await open(); ck((await now()).loaded, '記録が読みこまれた'); await go(); await p.waitForTimeout(1200);
  let s = await now(); ck(!s.cine && /desktop/.test(s.cls), 'つづきからは、導入なしで島へ出る');

  await open(); await p.check('input[name="aw-start"][value="new"]', { force: true }); await p.click('#aw-confirm-yes');
  await go(); ck(await wait(() => AW.ctx.game.prologue.active, 5000), '「はじめから」は、もう一度導入の場面から始まる');
  await p.waitForTimeout(2500); await p.keyboard.press('Escape'); ck(await playing(), '島へ出る');
  const aw = await p.evaluate(() => AW.errors); ck(!aw.length && !errs.length, 'エラーなし ' + [...aw, ...errs].join(' | '));
  await b.close(); srv.close(); console.log(fail ? `[start] ${fail} failed` : '[start] all passed'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('[start] FAIL', e.message); process.exit(1); });
