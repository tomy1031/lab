// The screen of Mimi List: first meeting, resting, showing and telling, and the windows that slide up.
import { Store, makeSettings, cleanFeatures } from './store.js';
import { Session } from './session.js';
import { WORDS } from './i18n.js';
import { mimi, icon } from './art.js';
import { checkKey, choices, labelOf } from './models.js';
import { buildXlsx, XLSX_TYPE } from './xlsx.js';
import { makeBackup, readBackup, BACKUP_EXT, BACKUP_TYPE } from './backup.js';
import { readyPhoto, shrink } from './image.js';
import { el, isIOS, isHomeApp, canShare, handOver, day, clock } from './ui.js';

const KEY_PAGE = 'https://aistudio.google.com/apikey';
const DEMO = new URLSearchParams(location.search).has('demo');
const app = document.getElementById('app');

const settings = makeSettings(DEMO ? 'mimi-list-demo' : 'mimi-list');
const store = new Store(DEMO ? 'mimi-list-demo' : 'mimi-list');
let t = WORDS[settings.get('lang')];
let reachable = null;   // Live versions this key can use, once Google has told us
let installer = null;   // Android's own "add to Home Screen" question
let words = { text: '', note: '', loose: null, mood: 'listen' };
const fresh = new Set(), changed = new Set();

const video = el('video', { playsinline: true, muted: true, autoplay: true, 'aria-hidden': 'true' });
video.muted = true;
const who = (mood, cls = 'who') => el('div', { class: cls, svg: mimi(mood) });
const ico = (name) => { const t2 = document.createElement('template'); t2.innerHTML = icon[name]; return t2.content.firstChild; };

// ---------------------------------------------------------------- the session

const session = new Session({ store, settings, video, ...(DEMO ? (await import('./demo.js')).demoDeps(settings) : {}) }, {
  state(name, info) {
    if (name === 'problem') { toast(info.reason === 'full' ? t.full : t.save); return; }
    if (info.lost) lostModel = info.lost;
    if (name === 'off') {
      words = { text: '', note: '', loose: null, mood: 'listen' };
      draw();
      if (info.reason) stopped(info.reason);
      return;
    }
    words.note = name === 'opening' ? t.waking : name === 'again' ? t.again : '';
    words.mood = name === 'opening' ? 'sleep' : words.mood === 'sleep' ? 'listen' : words.mood;
    // the camera picture stays where it is: moving a video in the page makes it stutter
    if (parts.stage) drawWords(); else draw();
  },
  model(id) {
    if (lostModel && settings.get('model') === lostModel && lostModel !== id) { toast(t.swapped(labelOf(lostModel), labelOf(id))); settings.set('model', 'auto'); }
    lostModel = null;
  },
  words(text, final) { words.text = text; words.loose = null; words.mood = final ? 'happy' : 'write'; drawWords(); if (final) soon(() => { words.mood = 'listen'; if (!words.loose) words.text = ''; drawWords(); }, 3200); },
  level(v) { app.style.setProperty('--level', v.toFixed(2)); },
  loose(l) { words.loose = l; words.text = l.text; words.mood = 'worry'; drawWords(); soon(() => { if (words.loose === l) { words.loose = null; words.text = ''; words.mood = 'listen'; drawWords(); } }, 12000); },
  item(kind, item, undo) {
    if (kind === 'add') { navigator.vibrate?.(25); flash(); scrollTop(); }
    if (kind === 'photo') flash();
    if (kind === 'remove') toast(t.deleted(item.name || t.thing), undo);
  },
});
let lostModel = null, wordTimer = 0;
function soon(fn, ms) { clearTimeout(wordTimer); wordTimer = setTimeout(fn, ms); }

function stopped(reason) {
  if (reason === 'blocked') sheet('talk', (close) => [who('worry'), el('h2', {}, t.blockedT), el('p', {}, isIOS() ? t.blockedI : t.blockedA), el('button', { class: 'btn main', onclick: close }, t.ok)]);
  else if (reason === 'badKey') askKey(t.badKey);
  else if (reason === 'user') { /* she pressed Stop */ }
  else say(t[reason] || t.network, reason === 'asleep' ? 'sleep' : 'worry');
}
/** Mimi says one thing in a small window. */
const say = (text, mood = 'smile') => sheet('talk', (close) => [who(mood), el('h2', {}, text), el('button', { class: 'btn main', onclick: close }, t.ok)]);

// ---------------------------------------------------------------- the main screen

let parts = {};
const nodes = new Map(); // item id → its tag in the list

function draw() {
  document.documentElement.lang = settings.get('lang');
  document.title = t.app;
  const live = session.running;
  const scroll = live === !!parts.stage ? parts.scroll?.scrollTop || 0 : 0;
  parts.list = el('ul', { class: 'list' });
  parts.stage = live ? stage() : null;
  parts.hero = live ? null : hero();
  parts.scroll = el('main', { class: 'scroll' }, parts.hero, parts.list, el('button', { class: 'add', onclick: byHand }, ico('plus'), t.byHand));
  const voice = settings.get('voice');
  const view = [
    el('header', { class: 'head' }, el('h1', {}, t.app),
      el('button', { class: `round${voice ? '' : ' off'}`, 'aria-label': voice ? t.voiceOn : t.voiceOff, title: voice ? t.voiceOn : t.voiceOff, onclick: flipVoice }, ico(voice ? 'sound' : 'mute')),
      el('button', { class: 'round', 'aria-label': t.settings, title: t.settings, onclick: openSettings }, ico('gear'))),
    DEMO && el('div', { class: 'practice' }, t.demoOn, el('button', { onclick: () => { location.href = location.pathname; } }, t.demoOff)),
    ...(parts.stage || []),
    parts.scroll,
    el('nav', { class: 'dock' },
      el('button', { class: 'side', onclick: saveExcel }, ico('sheet'), t.excel),
      el('button', { class: `main${live ? ' on' : ''}`, onclick: live ? () => session.stop('user') : begin }, el('i', {}, ico(live ? 'stop' : 'mic')), live ? t.stop : t.start),
      el('button', { class: 'side', onclick: openBox }, ico('box'), t.backup)),
  ].filter(Boolean);
  app.replaceChildren(...view, ...(parts.toast ? [parts.toast] : []));
  nodes.clear();
  drawList();
  parts.scroll.scrollTop = scroll;
  drawWords();
}

function hero() {
  const n = store.items.length;
  if (n) return el('div', { class: 'hero small' }, who('smile'), el('div', { class: 'bubble' }, t.more, el('small', {}, t.total(n, store.pieces))));
  return el('div', { class: 'hero' }, el('div', { class: 'bubble' }, t.hello), who('smile'),
    el('div', { class: 'like' }, el('small', {}, t.likeThis), el('p', {}, settings.get('talk') === 'ja' ? WORDS.ja.sample : WORDS.en.sample)));
}

function stage() {
  parts.flash = el('div', { class: 'flash' });
  parts.face = el('div', { class: 'who' });
  parts.caption = el('div', { class: 'caption', role: 'status' });
  const talk = settings.get('talk');
  const out = [
    el('section', { class: 'stage' }, el('div', { class: 'finder' }, video, parts.flash),
      el('button', { class: 'tongue', onclick: () => setTalk(talk === 'ja' ? 'en' : 'ja') }, ico('mic'), WORDS[talk].talkIn),
      el('div', { class: 'peek' }, parts.face, parts.caption)),
  ];
  setTimeout(() => video.play?.()?.catch?.(() => {}), 0); // moving a video in the page can pause it
  return out;
}

function drawWords() {
  if (!session.running || !parts.caption) return;
  const text = words.text || words.note || t.listening;
  parts.caption.className = `caption${words.text ? '' : ' quiet'}`;
  parts.caption.replaceChildren(el('div', {}, text), ...(words.loose ? [el('button', { onclick: () => { const l = words.loose; words.loose = null; words.text = ''; words.mood = 'happy'; drawWords(); session.keep(l).catch(() => toast(t.save)); } }, ico('plus'), t.looseAdd)] : []));
  const mood = words.note && !words.text ? words.mood : words.mood;
  if (parts.face.dataset.mood !== mood) { parts.face.dataset.mood = mood; parts.face.innerHTML = mimi(mood); }
}
const flash = () => { if (parts.flash) { parts.flash.classList.remove('go'); void parts.flash.offsetWidth; parts.flash.classList.add('go'); } };
const scrollTop = () => parts.scroll?.scrollTo?.({ top: 0, behavior: 'smooth' });

function tag(item) {
  const li = el('li', {});
  const fill = () => {
    li.replaceChildren(el('button', { class: `tag t${item.ref % 5}`, onclick: () => openItem(item) },
      el('div', { class: 'pic' }, item.thumb ? el('img', { src: item.thumb, alt: '', decoding: 'async' }) : ico('cam')),
      el('div', { class: 'txt' }, el('b', { class: item.name ? null : 'none' }, item.name || t.noName), item.features.length ? el('ul', {}, item.features.map((f) => el('li', {}, f))) : null),
      el('div', { class: `num${item.qty === 1 ? ' one' : ''}` }, `×${item.qty}`)));
    li.firstChild.insertAdjacentHTML('beforeend', '<svg class="string" viewBox="0 0 34 30" aria-hidden="true"><path d="M30 24C20 26 2 24 3 13C4 3 20 6 30 24"/></svg>');
  };
  fill();
  return { li, fill };
}

/** Newest first. Only what is new or changed is drawn again. */
function drawList() {
  const list = parts.list;
  if (!list) return;
  const want = [...store.items].reverse();
  const keep = new Set(want.map((i) => i.id));
  for (const [id, n] of nodes) if (!keep.has(id)) { n.li.remove(); nodes.delete(id); }
  let at = list.firstChild;
  for (const item of want) {
    let n = nodes.get(item.id);
    if (!n) { n = tag(item); nodes.set(item.id, n); if (fresh.has(item.id)) n.li.className = 'new'; }
    else if (changed.has(item.id)) { n.fill(); n.li.classList.remove('changed'); void n.li.offsetWidth; n.li.classList.add('changed'); }
    if (n.li !== at) list.insertBefore(n.li, at); else at = at.nextSibling;
  }
  fresh.clear(); changed.clear();
}

let pending = false;
store.on((type, item) => {
  if (type === 'add') fresh.add(item.id);
  if (type === 'change') changed.add(item.id);
  if (type === 'reload') nodes.clear(), parts.list?.replaceChildren();
  if (pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    drawList();
    if (!session.running && parts.hero) { const h = hero(); parts.hero.replaceWith(h); parts.hero = h; }
  });
});

// ---------------------------------------------------------------- start

function begin() {
  if (!DEMO && !settings.key) { first('key'); return; }
  if (!DEMO && !settings.get('asked')) {
    sheet('talk', (close) => [who('listen'), el('h2', {}, t.askT), el('p', {}, t.askBody), el('button', { class: 'btn main', onclick: () => { settings.set('asked', true); close(); session.start(); } }, t.ok)]);
    return;
  }
  if (!DEMO && navigator.onLine === false) { say(t.network, 'worry'); return; }
  session.start();
}
function flipVoice() { const on = !settings.get('voice'); settings.set('voice', on); session.setVoice(on); draw(); }
function setTalk(lang) { if (settings.get('talk') === lang) return; settings.set('talk', lang); words.text = ''; if (session.running) session.renew(); draw(); }
function setLang(lang) { settings.set('lang', lang); t = WORDS[lang]; draw(); }

// ---------------------------------------------------------------- windows

let open = null; // the window on top
/** make(close) returns what goes inside. The microphone rests while a window is open. */
function sheet(kind, make, { onclose } = {}) {
  open?.close(true);
  const before = document.activeElement, busy = /busy/.test(kind); // a file is being made: nothing to close yet
  const close = (swap) => {
    if (me !== open) return;
    open = null; veil.remove(); removeEventListener('keydown', key);
    onclose?.();
    if (swap !== true) { session.hold(false); before?.isConnected && before.focus?.({ preventScroll: true }); }
  };
  const win = el('div', { class: `win ${kind}`, role: 'dialog', 'aria-modal': 'true', tabindex: '-1' });
  const veil = el('div', { class: 'veil', onclick: (e) => { if (e.target === veil && !busy) close(); } }, win);
  const key = (e) => { if (e.key === 'Escape' && !busy) close(); };
  const me = (open = { close, win });
  const fill = (kids) => win.replaceChildren(...[busy ? null : el('button', { class: 'round x', 'aria-label': t.close, onclick: () => close() }, ico('close')), ...[kids].flat()].filter(Boolean));
  me.fill = fill;
  fill(make(() => close(), fill));
  addEventListener('keydown', key);
  session.hold(true);
  document.body.append(veil);
  win.focus?.({ preventScroll: true });
  return me;
}

function toast(text, undo) {
  clearTimeout(toast.timer);
  parts.toast?.remove();
  const drop = () => { parts.toast?.remove(); parts.toast = null; };
  parts.toast = el('div', { class: 'toast', role: 'status' }, el('div', {}, text, undo ? el('button', { onclick: () => { drop(); undo().catch(() => toast(t.failed)); } }, t.undo) : null));
  app.append(parts.toast);
  toast.timer = setTimeout(drop, undo ? 9000 : 4200);
}

// ---- one thing ----

async function byHand() { openItem(await store.add({ name: '', features: [], qty: 1 }), true); }

function openItem(item, isNew = false) {
  let url = '', gone = false;
  const shot = el('div', { class: 'shot' }), better = el('div', { class: 'better', role: 'group', 'aria-label': t.better });
  const name = el('input', { type: 'text', value: item.name, maxlength: '120', enterkeyhint: 'done', autocomplete: 'off', placeholder: t.name });
  const text = el('textarea', { rows: '2', placeholder: t.featuresPh, autocapitalize: 'sentences' });
  text.value = item.features.join('\n');
  const qty = el('input', { type: 'text', inputmode: 'numeric', value: String(item.qty), 'aria-label': t.qty, autocomplete: 'off' });
  const less = el('button', { 'aria-label': t.less, onclick: () => step(-1) }, ico('minus')), plus = el('button', { 'aria-label': t.plus, onclick: () => step(1) }, ico('plus'));
  const number = () => Math.max(1, parseInt(qty.value.normalize('NFKC').replace(/\D/g, ''), 10) || 1);
  const step = (d) => { qty.value = String(Math.max(1, number() + d)); less.disabled = number() <= 1; write(); };
  less.disabled = item.qty <= 1;
  const grow = () => { text.style.height = 'auto'; text.style.height = `${Math.min(260, text.scrollHeight + 2)}px`; };
  let timer = 0;
  // everything is kept as she types: there is no "save" to forget
  const write = (now) => {
    clearTimeout(timer);
    const go = () => {
      const patch = {}, f = cleanFeatures(text.value.split('\n'));
      if (name.value.trim() !== item.name) patch.name = name.value;
      if (f.join('\n') !== item.features.join('\n')) patch.features = f;
      if (number() !== item.qty) patch.qty = number();
      if (!gone && Object.keys(patch).length) store.change(item, patch).catch(() => toast(t.save));
    };
    if (now === true) go(); else timer = setTimeout(go, 350);
  };
  for (const n of [name, text, qty]) n.addEventListener('input', write);
  text.addEventListener('input', grow);
  qty.addEventListener('focus', () => qty.select());
  qty.addEventListener('blur', () => { qty.value = String(number()); less.disabled = number() <= 1; write(true); });

  const setPhoto = async (blob) => { await store.setPhoto(item, await readyPhoto(blob)); await show(); };
  const pickFile = () => {
    const input = el('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: async () => { const f = input.files[0]; if (f) { try { await setPhoto(f); } catch { toast(t.failed); } } } });
    return el('label', {}, ico('cam'), item.photo ? t.rephoto : t.photoAdd, input);
  };
  const live = () => { // the camera is already on: take the new photo right here
    const view = el('video', { playsinline: true, muted: true, autoplay: true });
    view.muted = true; view.srcObject = video.srcObject;
    shot.replaceChildren(view, el('button', { class: 'snap', onclick: async (e) => { e.currentTarget.disabled = true; try { const s = await session.camera.now(); if (s) await setPhoto(s.blob); else await show(); } catch { toast(t.failed); await show(); } } }, ico('cam'), t.snap));
    better.replaceChildren();
  };
  const show = async () => {
    const p = await store.photo(item).catch(() => null);
    if (url) URL.revokeObjectURL(url);
    url = p ? URL.createObjectURL(p.blob) : '';
    shot.replaceChildren(...(p ? [el('img', { src: url, alt: '' })] : [ico('cam')]), session.running ? el('button', { onclick: live }, ico('cam'), item.photo ? t.rephoto : t.photoAdd) : pickFile());
  };
  let had = !!item.photo; // the photo may still be on its way when she opens the thing she just showed
  const off = store.on((type, i) => { if (type === 'change' && i === item && item.photo && !had) { had = true; if (!shot.querySelector('video')) show(); } });
  const picks = session.picks.get(item.id);
  if (picks?.length > 1) {
    const urls = picks.map((s) => URL.createObjectURL(s.blob));
    better.append(...picks.map((s, i) => el('button', { 'aria-label': `${t.better} ${i + 1}`, 'aria-pressed': String(i === 0), onclick: async (e) => { for (const b of better.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); try { await setPhoto(s.blob); } catch { toast(t.failed); } } }, el('img', { src: urls[i], alt: '' }))));
    better.cleanup = () => urls.forEach((u) => URL.revokeObjectURL(u));
  }

  sheet('item', (close) => [shot, better,
    el('label', { class: 'field' }, el('span', {}, t.name), name),
    el('div', { class: 'field' }, el('span', {}, t.qty), el('div', { class: 'step' }, less, qty, plus)),
    el('label', { class: 'field' }, el('span', {}, t.features), text),
    item.said ? el('div', { class: 'quote' }, el('small', {}, t.said), item.said) : null,
    el('div', { class: 'two' },
      el('button', { class: 'btn', onclick: async () => { gone = true; clearTimeout(timer); const undo = await store.remove([item]); close(); toast(t.deleted(item.name || t.thing), undo); } }, ico('trash'), t.del),
      el('button', { class: 'btn main', onclick: close }, t.done))],
  { onclose: () => {
    off();
    if (!gone) { write(true); if (isNew && !name.value.trim() && !text.value.trim() && !item.photo) store.remove([item]); }
    if (url) URL.revokeObjectURL(url);
    better.cleanup?.();
  } });
  show();
  setTimeout(grow, 0);
}

// ---- files ----

/** Makes a file with a progress bar, then offers it on a fresh tap (phones only open their share window on a tap). */
async function makeFile({ busy, ready, make, after }) {
  const bar = el('i');
  const w = sheet('talk busy', () => [who('write'), el('h2', {}, busy), el('div', { class: 'meter' }, bar)]);
  let file;
  try { file = await make((n, all) => { bar.style.width = `${Math.round((n / all) * 100)}%`; }); }
  catch (e) { console.warn('file', e); w.close(); say(t.failed, 'worry'); return; }
  if (open !== w) return;
  const size = file.size > 1e6 ? `${(file.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1000))} KB`;
  sheet('talk', (close) => {
    const share = canShare(file);
    const btn = el('button', { class: 'btn main', onclick: async () => {
      const r = await handOver(file);
      if (r === 'cancelled') return;
      if (r === 'failed') { toast(t.failed); return; }
      if (after) after(close, r); else { close(); toast(t.saved); }
    } }, ico(share ? 'share' : 'save'), share ? t.send : t.download);
    return [who('happy'), el('h2', {}, ready), el('p', { class: 'foot' }, `${file.name}`, el('br'), size), btn];
  });
}

function saveExcel() {
  if (!store.items.length) { say(t.emptyExcel); return; }
  makeFile({ busy: t.excelBusy, ready: t.excelT, make: async (step) => {
    const rows = [];
    const items = [...store.items];
    for (let i = 0; i < items.length; i++) {
      const p = await store.photo(items[i]);
      rows.push({ name: items[i].name, features: items[i].features, qty: items[i].qty, photo: p && await shrink(p, 800) });
      step(i + 1, items.length);
    }
    return new File([await buildXlsx(rows, t.xlsx)], `Mimi-List-${day()}.xlsx`, { type: XLSX_TYPE });
  } });
}

const saveBackup = (after) => makeFile({ busy: t.backupBusy, ready: t.backupT, after: (close, r) => { settings.set('backupAt', Date.now()); if (after) after(close, r); else { close(); toast(t.saved); } },
  make: async (step) => new File([await makeBackup(store, step)], `Mimi-List-backup-${day()}-${clock()}${BACKUP_EXT}`, { type: BACKUP_TYPE }) });

function openBox() {
  const at = settings.get('backupAt');
  const input = el('input', { type: 'file', hidden: true, onchange: () => { const f = input.files[0]; if (f) openBackup(f); } });
  sheet('box', (close) => [el('h2', {}, t.backup), input, el('div', { class: 'rows' },
    el('button', { class: 'row', onclick: () => { if (store.items.length) saveBackup(); else say(t.emptyExcel); } }, el('i', {}, ico('save')), el('div', {}, el('b', {}, t.boxSave), el('span', {}, t.boxSaveB))),
    el('button', { class: 'row', onclick: () => input.click() }, el('i', {}, ico('open')), el('div', {}, el('b', {}, t.boxOpen), el('span', {}, t.boxOpenB))),
    el('button', { class: 'row', onclick: () => { if (store.items.length) startOver(); else { close(); toast(t.nothing); } } }, el('i', {}, ico('fresh')), el('div', {}, el('b', {}, t.boxNew), el('span', {}, t.boxNewB)))),
  el('p', { class: 'foot' }, at ? t.lastSaved(new Date(at).toLocaleString(settings.get('lang') === 'ja' ? 'ja-JP' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })) : t.neverSaved)]);
}

function startOver() {
  const clear = async (close) => { const undo = await store.remove(store.items); close(); toast(t.cleared, undo); };
  sheet('talk', (close) => [who('listen'), el('h2', {}, t.newT), el('p', {}, t.newBody(store.items.length)),
    // the list is only cleared after she has seen that the file is really kept
    el('button', { class: 'btn main', onclick: () => saveBackup(() => sheet('talk', (close2) => [who('smile'), el('h2', {}, t.newDone), el('button', { class: 'btn main', onclick: () => clear(close2) }, t.newNow), el('button', { class: 'btn', onclick: close2 }, t.keep)])) }, ico('save'), t.newSave),
    el('button', { class: 'btn', onclick: () => clear(close) }, t.newClear),
    el('button', { class: 'btn plain', onclick: close }, t.keep)]);
}

async function openBackup(file) {
  const w = sheet('talk busy', () => [who('write'), el('h2', {}, t.opening)]);
  let rows;
  try { rows = await readBackup(file); }
  catch (e) { w.close(); say(/damaged|broken/.test(e?.message) ? t.broken : t.notBackup, 'worry'); return; }
  const bring = async (close, swap) => {
    try {
      const undo = swap && store.items.length ? await store.remove(store.items) : null;
      const n = await store.bring(rows);
      close();
      toast(t.back(n), undo && (async () => { await store.remove(store.items); await undo(); }));
    } catch (e) { console.warn('backup', e); close(); toast(e?.name === 'QuotaExceededError' ? t.full : t.failed); }
  };
  if (!store.items.length) { await bring(() => w.close(), false); return; }
  sheet('talk', (close) => [who('happy'), el('h2', {}, t.openT), el('p', {}, t.openBody(rows.length)),
    el('button', { class: 'btn main', onclick: () => bring(close, false) }, ico('plus'), t.openAdd), el('button', { class: 'btn', onclick: () => bring(close, true) }, t.openSwap)]);
}

// ---- settings ----

const pair = (now, pick) => el('div', { class: 'pair' }, [['en', 'English'], ['ja', '日本語']].map(([v, name]) => el('button', { lang: v, 'aria-pressed': String(now === v), onclick: () => pick(v) }, name)));

function openSettings() {
  const body = (close, fill) => {
    const again = () => fill(body(close, fill));
    const model = settings.get('model'), voice = settings.get('voice');
    const pickModel = (id) => { settings.set('model', id); if (session.running) session.renew(); again(); };
    const row = (id, label, tag, sub) => el('button', { 'aria-pressed': String(model === id), onclick: () => pickModel(id) }, el('i', {}, ico('check')), el('span', {}, label, sub ? el('span', {}, sub) : null), tag ? el('em', { class: tag }, t[tag]) : null);
    return [el('h2', {}, t.settings),
      el('section', { class: 'set' }, el('h3', {}, t.setScreen), pair(settings.get('lang'), (v) => { setLang(v); again(); })),
      el('section', { class: 'set' }, el('h3', {}, t.setTalk), pair(settings.get('talk'), (v) => { setTalk(v); again(); })),
      el('section', { class: 'set' }, el('div', { class: 'line' }, el('span', {}, t.setVoice), el('button', { class: 'switch', role: 'switch', 'aria-checked': String(voice), 'aria-label': t.setVoice, onclick: () => { flipVoice(); again(); } }))),
      el('section', { class: 'set' }, el('h3', {}, t.setModel), el('div', { class: 'pick' }, row('auto', t.auto, null, t.autoB), choices(reachable).map((m) => row(m.id, m.label, m.tag)))),
      DEMO ? null : el('section', { class: 'set' }, el('div', { class: 'line' }, el('span', {}, t.setKey, el('small', {}, settings.key ? t.keyOn : '—')),
        el('button', { class: 'mini', onclick: () => { close(); askKey(); } }, t.change),
        settings.key ? el('button', { class: 'mini', onclick: () => { settings.key = ''; reachable = null; session.stop('user'); again(); } }, t.remove) : null)),
      el('div', { class: 'care' }, t.privacy, el('b', {}, ico('heart'), t.stays))];
  };
  sheet('settings', body);
}

// ---------------------------------------------------------------- first meeting

function askKey(oops) { first('key', oops); }

function first(step, oops) {
  open?.close();
  document.querySelector('.first')?.remove();
  const page = el('div', { class: 'first' });
  const to = (s) => { page.remove(); if (s) first(s); };
  const top = pair(settings.get('lang'), (v) => { page.remove(); setLang(v); first(step, null); });
  const needHome = () => !isHomeApp() && !settings.get('home') && (isIOS() || installer);
  let kids;
  if (step === 'hi') {
    kids = [who('happy'), el('h2', {}, t.hi), el('p', {}, t.hiBody), el('button', { class: 'btn main', onclick: () => to(needHome() ? 'home' : 'key') }, t.go), el('button', { class: 'btn plain', onclick: () => { location.href = `${location.pathname}?demo`; } }, t.demo)];
  } else if (step === 'home') {
    const next = () => { settings.set('home', true); to('key'); };
    kids = [who('smile', 'who s'), el('h2', { class: 's' }, t.homeT), el('p', {}, t.homeBody),
      ...(installer ? [el('button', { class: 'btn main', onclick: async () => { const ask = installer; installer = null; try { await ask.prompt(); await ask.userChoice; } catch { /* she can do it later */ } next(); } }, ico('plus'), t.homeAdd)]
        : [el('ol', { class: 'ways' }, el('li', {}, el('div', {}, t.home1, el('small', {}, t.home1b)), ico('share')), el('li', {}, t.home2), el('li', {}, t.home3))]),
      el('button', { class: 'btn plain', onclick: next }, t.skip)];
  } else {
    const input = el('input', { type: 'password', placeholder: t.keyPh, 'aria-label': t.setKey, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    const note = el('div', { class: 'oops', role: 'alert' }, oops || '');
    const go = el('button', { class: 'btn main', onclick: () => check() }, t.keyGo);
    const check = async () => {
      const key = input.value.replace(/\s+/g, '');
      if (!key) { input.focus(); return; }
      go.disabled = true; note.textContent = ''; go.textContent = t.checking;
      const r = await checkKey(key);
      go.disabled = false; go.textContent = t.keyGo;
      if (!r.ok && r.reason !== 'limit') { note.textContent = r.reason === 'badKey' ? t.badKey : t.keyNet; return; }
      settings.key = key; reachable = r.models?.length ? r.models : null;
      keepSafe();
      page.remove(); draw();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
    kids = [who('sleep', 'who s'), el('h2', { class: 's' }, t.keyT), el('p', {}, t.keyBody),
      el('div', { class: 'key' }, input, el('button', { class: 'round', 'aria-label': t.keyShow, onclick: () => { input.type = input.type === 'password' ? 'text' : 'password'; } }, ico('eye'))), note, go,
      el('a', { class: 'btn', href: KEY_PAGE, target: '_blank', rel: 'noopener' }, t.keyGet),
      el('div', { class: 'care' }, t.privacy, el('b', {}, ico('heart'), t.stays)),
      settings.key || store.items.length ? el('button', { class: 'btn plain', onclick: () => to() }, t.close) : null];
  }
  page.append(top, el('div', { class: 'in' }, kids.filter(Boolean)));
  app.append(page);
}

/** Ask the browser not to clear the list by itself. */
function keepSafe() { navigator.storage?.persist?.().catch(() => {}); }

// ---------------------------------------------------------------- go

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; });
addEventListener('online', () => session.nudge());
// the phone was locked or another app came up: let go of the camera and microphone
document.addEventListener('visibilitychange', () => { if (document.hidden && session.running && !DEMO) session.stop('user'); });
addEventListener('pagehide', () => session.stop('user'));

try { await store.open(); }
catch (e) { console.warn('store', e); app.textContent = t.failed; throw e; }
if (DEMO) { await store.remove(store.items); draw(); }
else {
  draw();
  if (settings.key) { keepSafe(); checkKey(settings.key).then((r) => { if (r.ok && r.models.length) reachable = r.models; }); }
  else if (!store.items.length) first('hi');
}
if ('serviceWorker' in navigator && !/^(localhost|127\.)/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
