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
let words = { text: '', note: '', mood: 'listen' };
let listing = false;    // while the camera is on: is the whole list in front (and the camera small)?
const hot = new Map();  // what Mimi just wrote by herself: item id → its note, for the "Undo" right on the tag
let hotTalk = null;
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
      words = { text: '', note: '', mood: 'listen' };
      listing = false;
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
  words(text, step) {
    clearTimeout(wordTimer);
    words.text = text; words.mood = step === 'done' ? 'happy' : 'write'; words.note = step === 'wait' ? t.adding : '';
    drawWords();
    wordTimer = setTimeout(() => { words.mood = 'listen'; words.text = words.note = ''; drawWords(); }, step === 'done' ? 3200 : 9000);
  },
  level(v) { app.style.setProperty('--level', v.toFixed(2)); },
  item(kind, item, talk, undo) {
    if (kind === 'photo') { flash(); return; }
    if (kind === 'remove') { hot.delete(item.id); toast(t.deleted(item.name || t.thing), undo); return; }
    if (kind === 'tidy') return; // already on the screen; only its words got better
    if (talk !== hotTalk) { const was = [...hot.keys()]; hot.clear(); hotTalk = talk; for (const id of was) refill(id); }
    hot.set(item.id, item.note);
    refill(item.id);
    if (kind === 'add') { navigator.vibrate?.(25); flash(); }
    scrollTop();
  },
});
let lostModel = null, wordTimer = 0;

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
const whole = () => (session.running ? listing : store.items.length > 0); // is this the list screen?

function draw() {
  document.documentElement.lang = settings.get('lang');
  document.title = t.app;
  const live = session.running;
  parts.stage = live ? stage() : null;
  parts.scroll = el('main', { class: 'scroll' });
  parts.dock = el('nav', { class: 'dock' });
  const voice = settings.get('voice');
  const view = [
    el('header', { class: 'head' }, el('h1', {}, t.app),
      el('button', { class: `round${voice ? '' : ' off'}`, 'aria-label': voice ? t.voiceOn : t.voiceOff, title: voice ? t.voiceOn : t.voiceOff, onclick: flipVoice }, ico(voice ? 'sound' : 'mute')),
      el('button', { class: 'round', 'aria-label': t.settings, title: t.settings, onclick: openSettings }, ico('gear'))),
    DEMO && el('div', { class: 'practice' }, t.demoOn, el('button', { onclick: () => { location.href = location.pathname; } }, t.demoOff)),
    ...(parts.stage || []),
    parts.scroll,
    parts.dock,
  ].filter(Boolean);
  app.replaceChildren(...view, ...(parts.toast ? [parts.toast] : []));
  drawBody();
  drawWords();
}

/** Everything under the camera: the list (the newest few, or all of it) and the buttons at the bottom. The camera stays as it is. */
function drawBody() {
  const live = session.running, all = (parts.whole = whole()), n = (parts.any = store.items.length);
  app.classList.toggle('listing', live && all);
  parts.list = el('ul', { class: 'list' });
  parts.sum = el('small', {}, t.total(n, store.pieces));
  parts.back = el('button', { onclick: openChanges }, ico('back'), t.undo);
  parts.scroll.replaceChildren(...[
    !live && !n && hero(),
    all && el('div', { class: 'top' }, live ? null : who('smile'), el('div', {}, el('h2', {}, t.list), parts.sum)),
    (all || !live) && el('div', { class: 'tools' }, n || store.log.length ? parts.back : null, n ? el('button', { onclick: saveExcel }, ico('sheet'), t.excel) : null, el('button', { 'aria-label': t.byHand, onclick: byHand }, ico('plus'), all ? t.byHandS : t.byHand)),
    parts.list,
    all && !n && el('p', { class: 'none' }, t.emptyList),
    !all && live && el('button', { class: 'see', onclick: () => showList(true) }, ico('list'), (parts.see = el('span', {}))),
  ].filter(Boolean));
  nodes.clear();
  drawList();
  parts.scroll.scrollTop = 0;
}

function drawDock() {
  const live = session.running, n = store.items.length, back = live && listing, now = [live, back, n].join();
  if (parts.dock.dataset.now === now) return; // a button must not be swapped under her finger for nothing
  parts.dock.dataset.now = now;
  parts.dock.replaceChildren(
    el('button', { class: 'side', 'aria-label': back ? t.camera : t.list, 'aria-pressed': live ? null : String(n > 0), onclick: () => { if (live) showList(!listing); else if (n) scrollTop(); else say(t.emptyList); } },
      el('i', {}, ico(back ? 'cam' : 'list'), n && !back ? el('em', {}, n > 999 ? '999+' : String(n)) : null), back ? t.camera : t.list),
    el('button', { class: `main${live ? ' on' : ''}`, onclick: live ? () => session.stop('user') : begin }, el('i', {}, ico(live ? 'stop' : 'mic')), live ? t.stop : t.start),
    el('button', { class: 'side', onclick: openBox }, el('i', {}, ico('box')), t.backup));
}
/** While the camera is on: the whole list with a small camera above it, or the other way round. She can go on talking in both. */
function showList(on) { listing = on; drawBody(); }

function hero() {
  return el('div', { class: 'hero' }, el('div', { class: 'bubble' }, t.hello), who('smile'),
    el('div', { class: 'like' }, el('small', {}, t.likeThis), el('p', { lang: settings.get('talk') }, WORDS[settings.get('talk')].sample)));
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
  parts.caption.className = `caption${words.text ? '' : ' quiet'}`;
  parts.caption.replaceChildren(el('div', {}, words.text || words.note || t.listening), ...(words.text && words.note ? [el('small', {}, words.note)] : []));
  if (parts.face.dataset.mood !== words.mood) { parts.face.dataset.mood = words.mood; parts.face.innerHTML = mimi(words.mood); }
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
    const note = hot.get(item.id) && store.log.find((e) => e.id === hot.get(item.id));
    li.classList.toggle('hot', !!note);
    if (note) li.append(el('button', { class: 'undo', 'aria-label': `${t.undo}: ${item.name || t.thing}`, onclick: () => takeBack(note) }, ico('back'), t.undo));
    li.firstChild.insertAdjacentHTML('beforeend', '<svg class="string" viewBox="0 0 34 30" aria-hidden="true"><path d="M30 24C20 26 2 24 3 13C4 3 20 6 30 24"/></svg>');
  };
  fill();
  return { li, fill };
}

const refill = (id) => nodes.get(id)?.fill();

/** One change taken back. It can be put back just as easily. */
async function takeBack(note) {
  for (const id of note.ids) { hot.delete(id); refill(id); }
  const name = store.find(note.ids[0])?.name || t.thing;
  if (!(await store.undo(note).catch(() => false))) { toast(t.failed); return; }
  toast(note.kind === 'add' ? t.tookOff(name) : t.tookBack, () => store.undo(note), note.kind === 'add' ? t.putBack : t.redo);
}

/** Newest first. Only what is new or changed is drawn again. */
function drawList() {
  const list = parts.list, n = store.items.length;
  if (!list) return;
  if (parts.whole !== whole() || !n !== !parts.any) { drawBody(); return; }
  parts.sum.textContent = t.total(n, store.pieces);
  if (parts.see) { parts.see.textContent = t.seeAll(n); parts.see.parentNode.hidden = !n; }
  drawDock();
  const want = [...store.items].reverse().slice(0, parts.whole ? undefined : 3);
  const keep = new Set(want.map((i) => i.id));
  for (const [id, n] of nodes) if (!keep.has(id)) { n.li.remove(); nodes.delete(id); }
  let at = list.firstChild;
  for (const item of want) {
    let n = nodes.get(item.id);
    if (!n) { n = tag(item); nodes.set(item.id, n); if (fresh.has(item.id)) n.li.classList.add('new'); }
    else if (changed.has(item.id)) { n.fill(); n.li.classList.remove('changed', 'new'); void n.li.offsetWidth; n.li.classList.add('changed'); }
    if (n.li !== at) list.insertBefore(n.li, at); else at = at.nextSibling;
  }
  fresh.clear(); changed.clear();
}

let pending = false;
store.on((type, item) => {
  if (type === 'add') fresh.add(item.id);
  if (type === 'change') changed.add(item.id);
  if (type === 'reload') nodes.clear(), parts.list?.replaceChildren();
  if (type === 'log') { changesOpen?.(); return; }
  if (pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    drawList();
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

let changesOpen = null; // draws the window with the changes again
function toast(text, undo, label = t.undo) {
  clearTimeout(toast.timer);
  parts.toast?.remove();
  const drop = () => { parts.toast?.remove(); parts.toast = null; };
  parts.toast = el('div', { class: 'toast', role: 'status' }, el('div', {}, text, undo ? el('button', { onclick: () => { drop(); Promise.resolve(undo()).catch(() => toast(t.failed)); } }, label) : null));
  app.append(parts.toast);
  toast.timer = setTimeout(drop, undo ? 9000 : 4200);
}

// ---- one thing ----

async function byHand() { openItem(await store.add({ name: '', features: [], qty: 1 }), true); }

function openItem(item, isNew = false) {
  let url = '', gone = false, note = isNew ? item.note : null, photoNote = isNew ? item.note : null; // everything done in this window is one change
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
      if (!gone && Object.keys(patch).length) { const was = item.note; store.change(item, { ...patch, by: 'hand' }, { into: note }).catch(() => toast(t.save)); if (item.note !== was) note = item.note; }
    };
    if (now === true) go(); else timer = setTimeout(go, 350);
  };
  for (const n of [name, text, qty]) n.addEventListener('input', write);
  text.addEventListener('input', grow);
  qty.addEventListener('focus', () => qty.select());
  qty.addEventListener('blur', () => { qty.value = String(number()); less.disabled = number() <= 1; write(true); });

  const setPhoto = async (blob) => { const e = await store.setPhoto(item, await readyPhoto(blob), { into: photoNote }); if (e) photoNote = e.id; await show(); };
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
    item.said ? el('div', { class: 'quote' }, el('small', {}, t.said), item.said, t.by[item.by] ? el('small', { class: 'by' }, t.by[item.by]) : null) : null,
    el('div', { class: 'two' },
      el('button', { class: 'btn', onclick: async () => { gone = true; clearTimeout(timer); const undo = await store.remove([item]); close(); toast(t.deleted(item.name || t.thing), undo); } }, ico('trash'), t.del),
      el('button', { class: 'btn main', onclick: close }, t.done))],
  { onclose: () => {
    off();
    if (!gone) { write(true); if (isNew && !name.value.trim() && !text.value.trim() && !item.photo) store.forget(item); }
    if (url) URL.revokeObjectURL(url);
    better.cleanup?.();
  } });
  show();
  setTimeout(grow, 0);
}

// ---- what changed, and taking it back ----

const when = (at) => { const d = new Date(at), l = settings.get('lang') === 'ja' ? 'ja-JP' : 'en-US'; return d.toLocaleString(l, day(d) === day() ? { timeStyle: 'short' } : { dateStyle: 'short', timeStyle: 'short' }); };
function told(e) {
  const i = store.find(e.ids[0]), name = i?.name || t.thing;
  if (e.kind === 'add') { // as it was then, before later changes
    const then = store.log.find((x) => x.kind === 'change' && x.ids[0] === e.ids[0])?.before || i;
    return [t.did.add(then?.name || name), then?.qty > 1 ? `×${then.qty}` : ''];
  }
  if (e.kind === 'remove') return [e.ids.length > 1 ? t.did.cleared(e.ids.length) : t.did.remove(name), ''];
  if (e.kind === 'bring') return [t.did.bring(e.ids.length), ''];
  if (e.kind === 'photo') return [t.did.photo(name), ''];
  const { before: a, after: b } = e, out = [];
  if (a.name !== b.name) out.push(`${a.name || t.noName} → ${b.name || t.noName}`);
  if (a.qty !== b.qty) out.push(`×${a.qty} → ×${b.qty}`);
  const more = b.features.filter((f) => !a.features.includes(f)), less = a.features.filter((f) => !b.features.includes(f));
  out.push(...more.map((f) => `+ ${f}`), ...less.map((f) => `− ${f}`));
  return [t.did.change(name), out.join(', ')];
}
function openChanges() {
  parts.toast?.remove(); parts.toast = null;
  const body = () => {
    const rows = [...store.log].reverse().filter((e) => store.canUndo(e));
    return [el('h2', {}, t.changes), el('p', {}, rows.length ? t.changesB : t.noChanges), el('ul', { class: 'log' }, rows.map((e) => {
      const i = store.find(e.ids[0]), [what, more] = told(e);
      return el('li', { class: e.undone ? 'undone' : null }, el('div', { class: 'pic' }, i?.thumb ? el('img', { src: i.thumb, alt: '' }) : ico('cam')),
        el('div', { class: 'what' }, el('b', {}, what), more ? el('span', {}, more) : null, el('small', {}, when(e.at))),
        el('button', { onclick: (ev) => { ev.currentTarget.disabled = true; hot.clear(); store.undo(e).catch(() => toast(t.failed)); } }, ico(e.undone ? 'again' : 'back'), !e.undone ? t.undo : e.kind === 'add' ? t.putBack : t.redo));
    }))];
  };
  const w = sheet('changes', body, { onclose: () => { changesOpen = null; } });
  changesOpen = () => { const y = w.win.scrollTop; w.fill(body()); w.win.scrollTop = y; };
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
if (DEMO) { await store.wipe(); draw(); }
else {
  draw();
  if (settings.key) { keepSafe(); checkKey(settings.key).then((r) => { if (r.ok && r.models.length) reachable = r.models; }); }
  else if (!store.items.length) first('hi');
}
if ('serviceWorker' in navigator && !/^(localhost|127\.)/.test(location.hostname)) {
  const sw = navigator.serviceWorker, had = !!sw.controller, from = Date.now();
  sw.register('sw.js').catch(() => {});
  // a newer version of the app has just come in: show it right away, if she has not started anything yet
  sw.addEventListener?.('controllerchange', () => { if (had && Date.now() - from < 15000 && !session.running && !open && !document.querySelector('.first')) location.reload(); });
}
