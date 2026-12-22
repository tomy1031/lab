#!/usr/bin/env node
// tests/dom.mjs — the DOM page (js/ui/dom.js + index.html + css/app.css) with a fake library / audio and a real
// Settings, through dev/dom.html in headless Chromium. Prints ok / FAIL lines; exits non-zero on failure.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../tools/serve.mjs';
import { launch, openPage } from './browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) console.log(`ok   ${name}`);
  else { failed++; console.log(`FAIL ${name}${extra ? ` — ${extra}` : ''}`); }
};

// ----- static checks of index.html -----
{
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  check('index: lang ja', /<html lang="ja">/.test(html));
  check('index: title', html.includes('<title>WAVEFORGE — 音を鍛えて斬る VR リズムアクション</title>'));
  check('index: manifest + icons', html.includes('rel="manifest" href="manifest.webmanifest"') && html.includes('img/icon-192.png') && html.includes('img/apple-touch-icon.png'));
  check('index: import map', /"three":\s*"\.\/js\/vendor\/three\.module\.min\.js"/.test(html));
  check('index: #stage and #page', html.includes('<div id="stage"></div>') && html.includes('<main id="page">'));
  const body = html.slice(html.indexOf('<body>'), html.indexOf('</body>')).trim();
  check('index: main.js is the last tag of body', body.endsWith('<script type="module" src="js/main.js"></script>'));
  check('index: no external resources', !/(src|href)="(https?:)?\/\//.test(html));
  const css = fs.readFileSync(path.join(root, 'css/app.css'), 'utf8');
  check('css: no external resources', !/url\(\s*['"]?(https?:)?\/\//.test(css) && !/@import/.test(css));
  check('css: reduced motion', css.includes('prefers-reduced-motion'));
}

const srv = await serve(0, root);
const base = `http://127.0.0.1:${srv.address().port}/dev/dom.html`;
const browser = await launch();
const t0 = Date.now();
try {
  // ----- start buttons and support -----
  {
    const { page, errors } = await openPage(browser, `${base}?support=pending&fast=1`);
    await page.waitForFunction(() => window.__ready);
    const st = await page.evaluate(() => ({
      vrDisabled: document.getElementById('btn-vr').disabled,
      vrSub: document.getElementById('btn-vr-sub').textContent,
      arHidden: document.getElementById('btn-ar').hidden,
      builtin: document.querySelectorAll('#songs-builtin .song').length,
      user: document.querySelectorAll('#songs-user .song').length,
      weapons: document.querySelectorAll('#howto-weapons .weapon').length,
      settingsRows: document.querySelectorAll('#settings-form .set-row').length,
    }));
    check('pending: VR disabled with 確認中…', st.vrDisabled && st.vrSub === '確認中…');
    check('pending: MR hidden', st.arHidden);
    check('renders built-in and uploaded cards', st.builtin === 4 && st.user === 4, JSON.stringify(st));
    check('how-to lists six weapons', st.weapons === 6);
    check('settings has all controls', st.settingsRows === 19, String(st.settingsRows));

    await page.evaluate(() => window.__ui.setSupport({ vr: false, ar: false }));
    const none = await page.evaluate(() => ({ dis: document.getElementById('btn-vr').disabled, note: document.getElementById('support-note').textContent, ar: document.getElementById('btn-ar').hidden }));
    check('no VR: explained', none.dis && none.ar && none.note.includes('このブラウザは VR に対応していません'));

    await page.evaluate(() => window.__ui.setSupport({ vr: true, ar: true }));
    await page.click('#btn-vr');
    await page.click('#btn-ar');
    await page.click('#btn-pc');
    const ev = await page.evaluate(() => ({ events: window.__events.map((e) => e.mode), unlocks: window.__audio.calls.filter((c) => c[0] === 'unlock').length, note: document.getElementById('support-note').textContent }));
    check('enter events vr / ar / desktop', JSON.stringify(ev.events) === '["vr","ar","desktop"]', JSON.stringify(ev.events));
    check('start buttons unlock audio', ev.unlocks === 3);
    check('VR supported: no warning', ev.note === '');

    // preview
    await page.click('.song[data-id="wf-ember"] [data-action="preview"]');
    await page.waitForFunction(() => window.__audio.calls.some((c) => c[0] === 'startPreview'));
    const pv = await page.evaluate(() => ({ call: window.__audio.calls.find((c) => c[0] === 'startPreview'), txt: document.querySelector('.song[data-id="wf-ember"] [data-action="preview"]').textContent }));
    check('preview starts with the library url at 0.3', pv.call[1] === 'blob:fake/wf-ember' && pv.call[2] && pv.call[2].at === 0.3, JSON.stringify(pv.call));
    check('preview button toggles to stop', pv.txt.includes('停止'));
    await page.click('.song[data-id="wf-ember"] [data-action="preview"]');
    check('second click stops the preview', await page.evaluate(() => window.__audio.calls.at(-1)[0] === 'stopPreview'));
    check('analysing song cannot be previewed', await page.evaluate(() => document.querySelector('.song[data-id="u-3"] [data-action="preview"]').disabled));
    check('analysing card shows its stage', /解析中 \d+ %/.test(await page.textContent('.song[data-id="u-3"] .prog-label')));
    check('error card shows message and actions', await page.evaluate(() => {
      const c = document.querySelector('.song[data-id="u-4"]');
      return c.querySelector('.song-error').textContent.includes('読みこめません') && !!c.querySelector('[data-action="retry"]') && !!c.querySelector('[data-action="delete"]');
    }));

    await page.evaluate(() => window.__ui.setVisible(false));
    check('setVisible(false) hides the page', await page.evaluate(() => document.getElementById('page').hidden));
    await page.evaluate(() => window.__ui.setVisible(true));
    check('no page errors (buttons)', errors.length === 0, errors.join(' | '));
    await page.close();
  }

  // ----- import: success and failure -----
  {
    const { page, errors } = await openPage(browser, `${base}?fast=1`);
    await page.waitForFunction(() => window.__ready);
    await page.evaluate(() => {
      window.__stages = [];
      new MutationObserver(() => {
        for (const s of document.querySelectorAll('#queue .q-stage')) {
          const t = s.textContent.replace(/\d+/, 'N');
          if (window.__stages.at(-1) !== t) window.__stages.push(t);
        }
      }).observe(document.getElementById('queue'), { subtree: true, childList: true, characterData: true });
    });
    await page.setInputFiles('#file-input', { name: 'Night Run.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(2048) });
    await page.waitForSelector('#queue .q-done', { timeout: 15000 });
    const r = await page.evaluate(() => {
      const card = [...document.querySelectorAll('#songs-user .song')].find((c) => c.querySelector('.song-title').textContent === 'Night Run');
      return { stages: window.__stages, status: card && card.dataset.status, preview: card && !card.querySelector('[data-action="preview"]').disabled, calls: window.__lib.calls };
    });
    const st = r.stages.join(' → ');
    check('import shows 保存中 → デコード中 → 解析中 N % → 完了', /保存中.*デコード中.*解析中 N %.*完了/.test(st), st);
    check('import ends as a ready card', r.status === 'ready' && r.preview, JSON.stringify(r));
    check('import used library.importFile', r.calls.some((c) => c[0] === 'importFile' && c[1] === 'Night Run.mp3'));

    await page.setInputFiles('#file-input', { name: 'fail-broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(2048) });
    await page.waitForSelector('#queue .q-error', { timeout: 15000 });
    const f = await page.evaluate(() => ({
      msg: document.querySelector('#queue p.q-error').textContent,
      toast: [...document.querySelectorAll('.toast.error')].map((t) => t.textContent).join('|'),
      card: [...document.querySelectorAll('#songs-user .song')].find((c) => c.querySelector('.song-title').textContent === 'fail-broken')?.dataset.status,
    }));
    check('rejecting import shows the message in the queue', f.msg.includes('読みこめませんでした'), f.msg);
    check('rejecting import shows a toast', f.toast.includes('fail-broken.mp3'));
    check('failed song card is in error state', f.card === 'error');

    // a non-audio file is refused at once; several files queue up
    await page.setInputFiles('#file-input', [{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }]);
    check('non-audio file refused with a toast', await page.evaluate(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('notes.txt'))));
    await page.setInputFiles('#file-input', [
      { name: 'a.ogg', mimeType: 'audio/ogg', buffer: Buffer.alloc(64) },
      { name: 'b.wav', mimeType: 'audio/wav', buffer: Buffer.alloc(64) },
    ]);
    const waiting = await page.evaluate(() => document.querySelectorAll('#queue .q-waiting').length);
    check('second file waits in the queue', waiting === 1, String(waiting));
    await page.waitForFunction(() => window.__lib.songs.filter((s) => (s.title === 'a' || s.title === 'b') && s.status === 'ready').length === 2, null, { timeout: 20000 });
    check('queued files import one after another', await page.evaluate(() => {
      const names = window.__lib.calls.filter((c) => c[0] === 'importFile').map((c) => c[1]);
      return names.slice(-2).join() === 'a.ogg,b.wav';
    }));
    await page.setInputFiles('#file-input', [{ name: 'dupe.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(64) }]);
    await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('この曲はすでに入っています')), null, { timeout: 15000 });
    check('a duplicate import says 「この曲はすでに入っています」 on the queue item', await page.evaluate(() => [...document.querySelectorAll('#queue .qitem')]
      .some((li) => li.textContent.includes('dupe.mp3') && li.querySelector('[data-note]') && li.textContent.includes('この曲はすでに入っています'))));
    check('no page errors (import)', errors.length === 0, errors.join(' | '));
    await page.close();
  }

  // ----- two ways to add a song: ① audio only, ② audio + analysis file; source chips; export -----
  {
    const { page, errors } = await openPage(browser, `${base}?fast=1`);
    await page.waitForFunction(() => window.__ready);
    const ways = await page.evaluate(() => {
      const a = document.getElementById('drop'), b = document.getElementById('drop-pair');
      return { a: a && a.textContent, b: b && b.textContent, accA: document.getElementById('file-input').accept, accB: document.getElementById('pair-input').accept,
        multi: document.getElementById('pair-input').multiple, btnB: document.getElementById('pick-pair').textContent };
    });
    check('two cards: ① 音源だけを追加 and ② 音源＋解析ファイルを追加', /①音源だけを追加/.test(ways.a) && /この端末でテンポ・ドラム・メロディを解析/.test(ways.a)
      && /②音源＋解析ファイルを追加/.test(ways.b) && /この端末では解析しません/.test(ways.b), JSON.stringify(ways).slice(0, 300));
    check('② explains the file (export / make-analysis-file / choose both)', /解析ファイルを書き出す/.test(ways.b) && ways.b.includes('node tools/make-analysis-file.mjs') && /いっしょに/.test(ways.b));
    check('② accepts audio + .json, multiple; ① audio only', ways.accB.includes('.json') && ways.accB.includes('audio/*') && ways.multi && !ways.accA.includes('json'), ways.accB);

    // chips
    const chips = await page.evaluate(() => Object.fromEntries(['u-1', 'u-2', 'wf-ember'].map((id) => [id, [...document.querySelectorAll(`.song[data-id="${id}"] .chip-src`)].map((c) => c.textContent)])));
    check('chip: 解析ファイル（name） + 時刻を +12 ms 補正', chips['u-1'].join('|') === '解析ファイル（pc-precise）|時刻を +12 ms 補正', JSON.stringify(chips));
    check('chip: 端末で解析 (+ 旧い解析 for an outdated song); none on built-in songs', chips['u-2'].join('|') === '端末で解析|旧い解析' && chips['wf-ember'].length === 0, JSON.stringify(chips));

    // pairing through card ②: one pair, an audio without analysis, an analysis file without audio
    await page.setInputFiles('#pair-input', [
      { name: 'Sunrise.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(256) },
      { name: 'sunrise.wfa.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"waveforge-analysis","audio":{"duration":200}}') },
      { name: 'Lonely Audio.ogg', mimeType: 'audio/ogg', buffer: Buffer.alloc(256) },
      { name: 'orphan.wfa.json', mimeType: 'application/json', buffer: Buffer.from('{}') },
    ]);
    await page.waitForSelector('#queue .q-done', { timeout: 15000 });
    const pr = await page.evaluate(() => {
      const items = [...document.querySelectorAll('#queue .qitem')].map((li) => ({ stage: li.dataset.stage, kind: li.dataset.kind, text: li.textContent }));
      const card = [...document.querySelectorAll('#songs-user .song')].find((c) => c.querySelector('.song-title').textContent === 'Sunrise');
      return { items, calls: window.__lib.calls.map((c) => c.join(':')), card: card && card.dataset.status, chip: card && [...card.querySelectorAll('.chip-src')].map((c) => c.textContent).join('|') };
    });
    check('② pair imported through importWithAnalysis, never importFile', pr.calls.includes('importWithAnalysis:Sunrise.mp3:sunrise.wfa.json') && !pr.calls.some((c) => c.startsWith('importFile')), pr.calls.join(', '));
    check('② pair: steps without 解析, ends ready with the file chip', pr.items.some((i) => i.stage === 'done' && i.kind === 'file' && !/解析中/.test(i.text) && /長さの確認/.test(i.text))
      && pr.card === 'ready' && pr.chip === '解析ファイル（pc-tool）|時刻を −8 ms 補正', JSON.stringify(pr));
    check('② audio without analysis: listed with 「この端末で解析して追加」', pr.items.some((i) => i.stage === 'unpaired' && i.text.includes('Lonely Audio.ogg') && i.text.includes('この端末で解析して追加')), JSON.stringify(pr.items));
    check('② analysis without audio: 「音源が見つかりません」', pr.items.some((i) => i.stage === 'error' && i.text.includes('orphan.wfa.json') && i.text.includes('音源が見つかりません')), JSON.stringify(pr.items));
    await page.click('#queue .q-unpaired [data-action="q-analyse-here"]');
    await page.waitForFunction(() => window.__lib.songs.some((s) => s.title === 'Lonely Audio' && s.status === 'ready'), null, { timeout: 15000 });
    check('「この端末で解析して追加」 → importFile', await page.evaluate(() => window.__lib.calls.some((c) => c[0] === 'importFile' && c[1] === 'Lonely Audio.ogg')));

    // validation problems and the length check shown on the queue item
    await page.setInputFiles('#pair-input', [
      { name: 'x.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(64) }, { name: 'x-bad.wfa.json', mimeType: 'application/json', buffer: Buffer.from('{}') }]);
    await page.waitForFunction(() => [...document.querySelectorAll('#queue .q-error')].some((li) => li.textContent.includes('x-bad')), null, { timeout: 15000 });
    await page.setInputFiles('#pair-input', [
      { name: 'short.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(64) }, { name: 'short.wfa.json', mimeType: 'application/json', buffer: Buffer.from('{}') }]);
    await page.waitForFunction(() => [...document.querySelectorAll('#queue .q-error')].some((li) => li.textContent.includes('short.mp3')), null, { timeout: 15000 });
    const pe = await page.evaluate(() => [...document.querySelectorAll('#queue .q-error')].map((li) => li.textContent).join(' || '));
    check('validation problems in Japanese on the queue item (all of them)', pe.includes('kick / snare / hat / perc') && pe.includes('拍（beats）が少なすぎます'), pe);
    check('length mismatch shown on the queue item', pe.includes('解析ファイルと音源の長さが合いません（音源 3:33／解析 2:26）'), pe);

    // dropping files on the page: audio alone → ①, with a .wfa.json → ②
    const drop = async (files) => page.evaluate((files) => {
      const dt = new DataTransfer();
      for (const [name, type, body] of files) dt.items.add(new File([body], name, { type }));
      document.getElementById('settings').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, files);
    await drop([['Dropped.mp3', 'audio/mpeg', 'x']]);
    await drop([['Pair Drop.mp3', 'audio/mpeg', 'x'], ['Pair Drop.wfa.json', 'application/json', '{}']]);
    await page.waitForFunction(() => window.__lib.songs.some((s) => s.title === 'Pair Drop') && window.__lib.songs.some((s) => s.title === 'Dropped' && s.status === 'ready'), null, { timeout: 20000 });
    const dc = await page.evaluate(() => window.__lib.calls.map((c) => c.join(':')));
    check('drop: audio alone → ①, with an analysis file → ②', dc.includes('importFile:Dropped.mp3') && dc.includes('importWithAnalysis:Pair Drop.mp3:Pair Drop.wfa.json'), dc.join(', '));

    // export from the menu (built-in and uploaded); replace a file analysis after confirming
    await page.click('.song[data-id="wf-ember"] [data-action="menu"]');
    const dl = page.waitForEvent('download');
    await page.click('.song[data-id="wf-ember"] [data-action="export"]');
    const d = await dl;
    check('export of a built-in song downloads <title>.wfa.json', d.suggestedFilename() === 'Ember Anvil.wfa.json', d.suggestedFilename());
    await page.click('.song[data-id="u-1"] [data-action="menu"]');
    const menu = await page.evaluate(() => [...document.querySelectorAll('.song[data-id="u-1"] .song-menu button')].map((b) => b.dataset.action));
    check('menu of a file song: export and 「この端末の解析で置きかえる」, no plain re-analyse', menu.includes('export') && menu.includes('replace') && !menu.includes('reanalyze'), menu.join());
    await page.click('.song[data-id="u-1"] [data-action="replace"]');
    const conf = await page.evaluate(() => ({ dialog: !!document.querySelector('.song[data-id="u-1"] .song-confirm'), calls: window.__lib.calls.filter((c) => c[0] === 'reanalyze').length }));
    check('replace asks first', conf.dialog && conf.calls === 0, JSON.stringify(conf));
    await page.click('.song[data-id="u-1"] [data-action="confirm-replace"]');
    await page.waitForFunction(() => window.__lib.songs.find((s) => s.id === 'u-1').analysisSource === 'device', null, { timeout: 15000 });
    await page.waitForTimeout(100);
    check('confirmed → reanalyze, chip becomes 端末で解析', await page.evaluate(() => window.__lib.calls.some((c) => c[0] === 'reanalyze' && c[1] === 'u-1')
      && document.querySelector('.song[data-id="u-1"] .chip-src').textContent === '端末で解析'));
    check('no page errors (two ways)', errors.length === 0, errors.join(' | '));
    await page.close();
  }

  // ----- settings, rename / delete / re-analyse, storage -----
  {
    const { page, errors } = await openPage(browser, `${base}?fast=1`);
    await page.waitForFunction(() => window.__ready);
    await page.click('[data-key="musicVolume"] button[aria-label$="上げる"]');
    await page.click('#set-noFail');
    await page.click('#set-palette [data-value="gold"]');
    await page.click('#set-quality [data-value="low"]');
    await page.fill('#set-bladeTiltDeg', '35');
    const shape0 = await page.evaluate(() => window.__settings.get('noteShape'));
    await page.click('#set-noteShape [data-value="flat"]');
    const s1 = await page.evaluate(() => ['musicVolume', 'noFail', 'palette', 'quality', 'bladeTiltDeg', 'noteShape'].map((k) => window.__settings.get(k)));
    check('controls write to Settings', JSON.stringify(s1) === JSON.stringify([0.85, true, 'gold', 'low', 35, 'flat']), JSON.stringify(s1));
    check('note shape: 立方体 by default, 平面 writes noteShape', shape0 === 'cube', shape0);
    const feel0 = await page.evaluate(() => [window.__settings.get('missMuffle'), window.__settings.get('tunedHits')]);
    await page.click('#set-missMuffle');
    await page.click('#set-tunedHits');
    const feel1 = await page.evaluate(() => [window.__settings.get('missMuffle'), window.__settings.get('tunedHits')]);
    check('sound: ミスで音楽がこもる / ヒット音を曲に合わせる default on, toggles write them', JSON.stringify(feel0) === '[true,true]' && JSON.stringify(feel1) === '[false,false]', JSON.stringify([feel0, feel1]));
    const chart0 = await page.evaluate(() => [window.__settings.get('chartRepeats'), window.__settings.get('chartDynamics')]);
    await page.click('#set-chartRepeats');
    await page.click('#set-chartDynamics');
    const chart1 = await page.evaluate(() => [window.__settings.get('chartRepeats'), window.__settings.get('chartDynamics')]);
    check('譜面: くり返しは同じ動きに / 曲の抑揚に合わせる default on, toggles write them', JSON.stringify(chart0) === '[true,true]' && JSON.stringify(chart1) === '[false,false]', JSON.stringify([chart0, chart1]));

    check('manual eye height disabled while auto', await page.evaluate(() => document.getElementById('set-eyeHeightCm').disabled));
    await page.click('#set-heightMode [data-value="manual"]');
    check('manual eye height enabled after choosing 手動', await page.evaluate(() => !document.getElementById('set-eyeHeightCm').disabled));

    await page.evaluate(() => { window.__settings.set('audioOffsetMs', 120); window.__settings.set('walls', false); window.__settings.set('palette', 'rose'); });
    const ext = await page.evaluate(() => ({
      out: document.getElementById('set-audioOffsetMs-out').textContent,
      val: document.getElementById('set-audioOffsetMs').value,
      walls: document.getElementById('set-walls').getAttribute('aria-checked'),
      pal: document.querySelector('#set-palette [aria-checked="true"]').dataset.value,
    }));
    check('controls follow external settings.set', ext.out === '+120 ms' && ext.val === '120' && ext.walls === 'false' && ext.pal === 'rose', JSON.stringify(ext));
    await page.click('#settings-reset');
    check('reset restores defaults', await page.evaluate(() => window.__settings.get('audioOffsetMs') === 0 && window.__settings.get('musicVolume') === 0.8 && document.getElementById('set-musicVolume-out').textContent === '80 %'));

    // rename
    await page.click('.song[data-id="u-1"] [data-action="menu"]');
    await page.click('.song[data-id="u-1"] [data-action="rename"]');
    await page.fill('.song[data-id="u-1"] [data-action="rename-title"]', '朝焼けのドライブ');
    await page.fill('.song[data-id="u-1"] [data-action="rename-artist"]', 'Hikari');
    await page.click('.song[data-id="u-1"] [data-action="rename-save"]');
    await page.waitForFunction(() => document.querySelector('.song[data-id="u-1"] .song-title')?.textContent === '朝焼けのドライブ');
    check('rename calls library.rename', await page.evaluate(() => JSON.stringify(window.__lib.calls.find((c) => c[0] === 'rename')) === JSON.stringify(['rename', 'u-1', '朝焼けのドライブ', 'Hikari'])));

    // a progress / change while renaming keeps the typed text
    await page.click('.song[data-id="u-2"] [data-action="menu"]');
    await page.click('.song[data-id="u-2"] [data-action="rename"]');
    await page.fill('.song[data-id="u-2"] [data-action="rename-title"]', 'typed');
    await page.evaluate(() => window.__lib.emit('change', {}));
    check('re-render keeps an open rename form', await page.evaluate(() => document.querySelector('.song[data-id="u-2"] [data-action="rename-title"]')?.value === 'typed'));
    await page.click('.song[data-id="u-2"] [data-action="rename-cancel"]');

    // re-analyse
    await page.click('.song[data-id="u-2"] [data-action="menu"]');
    await page.click('.song[data-id="u-2"] [data-action="reanalyze"]');
    await page.waitForFunction(() => window.__lib.calls.some((c) => c[0] === 'reanalyze' && c[1] === 'u-2'));
    check('re-analyse calls library.reanalyze and shows progress', await page.evaluate(() => !!document.querySelector('.song[data-id="u-2"] .song-progress')));

    // delete with confirmation
    await page.click('.song[data-id="u-1"] [data-action="menu"]');
    await page.click('.song[data-id="u-1"] [data-action="delete"]');
    check('delete asks first', await page.evaluate(() => !window.__lib.calls.some((c) => c[0] === 'remove') && !!document.querySelector('.song[data-id="u-1"] .song-confirm')));
    await page.click('.song[data-id="u-1"] [data-action="confirm-delete"]');
    await page.waitForFunction(() => !document.querySelector('.song[data-id="u-1"]'));
    check('delete calls library.remove', await page.evaluate(() => window.__lib.calls.some((c) => c[0] === 'remove' && c[1] === 'u-1')));

    // storage line
    await page.waitForSelector('#storage:not([hidden])');
    check('storage line shows usage and free space', /12\.3 MB \/ 空き 1\.2 GB/.test(await page.textContent('#storage-text')));
    await page.click('#persist');
    await page.waitForFunction(() => document.getElementById('persist').hidden);
    check('persist button hides once persisted', true);
    check('offline status line', (await page.textContent('#status-offline')).includes('オフライン'));
    check('no page errors (settings / library)', errors.length === 0, errors.join(' | '));
    await page.close();
  }

  // ----- re-analysing many songs: banner, progress, cancel, summary, per-song restore, 「すべて」 with a confirmation -----
  {
    const { page, errors } = await openPage(browser, `${base}?fast=1`);
    await page.waitForFunction(() => window.__ready);
    const ban = await page.evaluate(() => {
      const n = document.querySelector('#reanalysis [data-state="outdated"]');
      return { text: n && n.textContent, btn: !!(n && n.querySelector('[data-action="reanalyze-outdated"]')), tool: document.querySelector('#lib-tools [data-action="reanalyze-all"]')?.textContent,
        toolHidden: document.getElementById('lib-tools').hidden, chip: document.querySelector('.song[data-id="u-2"] [data-src="outdated"]')?.textContent };
    });
    check('banner: 解析が新しくなりました — 1 曲が前の解析のままです + まとめて解析し直す', ban.text && ban.text.includes('解析が新しくなりました — 1 曲が前の解析のままです') && ban.btn, JSON.stringify(ban));
    check('outdated card: 旧い解析 chip; library tools: すべての曲を解析し直す', ban.chip === '旧い解析' && ban.tool === 'すべての曲を解析し直す' && !ban.toolHidden, JSON.stringify(ban));

    await page.click('[data-action="reanalyze-outdated"]');
    await page.waitForSelector('#reanalysis [data-state="running"]');
    const run = await page.evaluate(() => ({
      line: document.querySelector('#reanalysis [data-role="progress"]').textContent,
      cancel: !!document.querySelector('#reanalysis [data-action="reanalyze-cancel"]'),
      banner: !!document.querySelector('#reanalysis [data-state="outdated"]'),
      toolHidden: document.getElementById('lib-tools').hidden,
      preview: document.querySelector('.song[data-id="u-2"] [data-action="preview"]').disabled,
    }));
    check('running: 「1 / 1 曲 — 曲名」 and 中止, banner and tool hidden', /^1 \/ 1 曲 — Long Title Of A Song/.test(run.line) && run.cancel && !run.banner && run.toolHidden, JSON.stringify(run));
    await page.waitForSelector('.song[data-id="u-2"] .song-progress.keep');
    check('running: the song shows its progress but stays playable (preview enabled)', await page.evaluate(() => !document.querySelector('.song[data-id="u-2"] [data-action="preview"]').disabled
      && /解析し直し/.test(document.querySelector('.song[data-id="u-2"] .prog-label').textContent)));
    await page.waitForSelector('#reanalysis [data-state="done"]');
    const done = await page.evaluate(() => ({ text: document.querySelector('#reanalysis [data-state="done"]').textContent, all: !!document.querySelector('[data-action="restore-all"]'),
      banner: !!document.querySelector('#reanalysis [data-state="outdated"]'), chip: !!document.querySelector('.song[data-id="u-2"] [data-src="outdated"]') }));
    check('finished: count + how to go back + すべて前の解析に戻す; banner and chip gone', done.text.includes('1 曲を解析し直しました') && done.text.includes('前の解析に戻す') && done.all && !done.banner && !done.chip, JSON.stringify(done));

    // per-song menu: 前の解析に戻す ↔ 新しい解析に戻す, chip 前の解析を使用中
    await page.click('.song[data-id="u-2"] [data-action="menu"]');
    const m1 = await page.evaluate(() => { const b = document.querySelector('.song[data-id="u-2"] [data-action="restore"]'); const r = document.querySelector('.song[data-id="u-2"] [data-action="reanalyze"]'); return { text: b && b.textContent, next: r && r.nextElementSibling === b }; });
    check('menu: 「前の解析に戻す」 next to もう一度解析', m1.text === '前の解析に戻す' && m1.next, JSON.stringify(m1));
    await page.click('.song[data-id="u-2"] [data-action="restore"]');
    await page.waitForSelector('.song[data-id="u-2"] [data-src="previous"]');
    check('restore: calls restoreAnalysis, chip 前の解析を使用中', await page.evaluate(() => window.__lib.calls.some((c) => c[0] === 'restoreAnalysis' && c[1] === 'u-2')
      && document.querySelector('.song[data-id="u-2"] [data-src="previous"]').textContent === '前の解析を使用中'));
    await page.click('.song[data-id="u-2"] [data-action="menu"]');
    check('menu: then 「新しい解析に戻す」', await page.evaluate(() => document.querySelector('.song[data-id="u-2"] [data-action="restore"]')?.textContent === '新しい解析に戻す'));
    await page.click('.song[data-id="u-2"] [data-action="restore"]');
    await page.waitForFunction(() => !document.querySelector('.song[data-id="u-2"] [data-src="previous"]'));
    await page.click('[data-action="restore-all"]');
    await page.waitForFunction(() => !document.querySelector('#reanalysis [data-state="done"]'));
    check('すべて前の解析に戻す: calls restoreAll, note closes', await page.evaluate(() => window.__lib.calls.some((c) => c[0] === 'restoreAll') && !!document.querySelector('.song[data-id="u-2"] [data-src="previous"]')));

    // すべての曲を解析し直す: asks first (count, previous kept), then runs; 中止 cancels
    await page.click('[data-action="reanalyze-all"]');
    const cf = await page.evaluate(() => ({ text: document.querySelector('#lib-tools .song-confirm')?.textContent || '', calls: window.__lib.calls.filter((c) => c[0] === 'reanalyzeAll').length }));
    check('すべて: confirmation says how many and that the previous analysis is kept', cf.text.includes('取りこんだ 1 曲') && cf.text.includes('前の解析') && cf.calls === 1, JSON.stringify(cf));
    await page.click('[data-action="cancel-reanalyze-all"]');
    check('すべて: やめる closes it without starting', await page.evaluate(() => !document.querySelector('#lib-tools .song-confirm') && window.__lib.calls.filter((c) => c[0] === 'reanalyzeAll').length === 1));
    await page.click('[data-action="reanalyze-all"]');
    await page.click('[data-action="confirm-reanalyze-all"]');
    await page.waitForSelector('#reanalysis [data-state="running"]');
    await page.click('[data-action="reanalyze-cancel"]');
    await page.waitForSelector('#reanalysis [data-state="done"]');
    check('中止: cancelReanalysis called, summary says 中止しました', await page.evaluate(() => JSON.stringify(window.__lib.calls.filter((c) => c[0] === 'reanalyzeAll').map((c) => c[1])) === '["outdated","all"]'
      && window.__lib.calls.some((c) => c[0] === 'cancelReanalysis') && document.querySelector('#reanalysis [data-state="done"]').textContent.includes('中止しました')));
    check('no page errors (re-analysis)', errors.length === 0, errors.join(' | '));
    await page.close();
  }

  // ----- storage hidden without db, build id, phone width -----
  {
    const { page, errors } = await openPage(browser, `${base}?db=none&build=test-42`, { viewport: { width: 380, height: 800 } });
    await page.waitForFunction(() => window.__ready);
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => ({
      storage: document.getElementById('storage').hidden,
      build: document.getElementById('status-build').textContent,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      small: [...document.querySelectorAll('#page button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.textContent.trim() || b.id),
    }));
    check('storage line hidden when the estimate fails', r.storage);
    check('build id shown', r.build === 'build test-42');
    check('no horizontal scroll at 380 px', r.overflow <= 0, String(r.overflow));
    check('every visible button is ≥ 44 px high', r.small.length === 0, r.small.join(', '));
    check('no page errors (phone)', errors.length === 0, errors.join(' | '));
    await page.close();
  }
} catch (e) {
  failed++;
  console.log(`FAIL exception: ${e.stack || e.message}`);
} finally {
  await browser.close();
  srv.close();
}
console.log(`${failed ? 'FAILED' : 'all ok'} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(failed ? 1 : 0);
