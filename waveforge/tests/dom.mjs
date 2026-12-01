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
    check('settings has all controls', st.settingsRows === 13, String(st.settingsRows));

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
    check('no page errors (import)', errors.length === 0, errors.join(' | '));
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
    await page.fill('#set-bladeTiltDeg', '20');
    const s1 = await page.evaluate(() => ['musicVolume', 'noFail', 'palette', 'quality', 'bladeTiltDeg'].map((k) => window.__settings.get(k)));
    check('controls write to Settings', JSON.stringify(s1) === JSON.stringify([0.85, true, 'gold', 'low', 20]), JSON.stringify(s1));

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
