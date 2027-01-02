// The list, kept on this phone only (IndexedDB): items (text and a small picture) and photos (the full JPEG).
// Every change is noted down (add, change, delete, new photo, backup opened), so each one can be taken back later,
// also after the app was closed. Deleted things and replaced photos stay on the phone as long as their note does.

const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const done = (tx) => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error || new Error('aborted')); });

// small values in localStorage
const mem = {};
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return mem[k] ?? null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { mem[k] = v; } },
};

const LOG_MAX = 80, LOG_MS = 7 * 24 * 3600 * 1000;
const look = (i) => ({ name: i.name, features: [...i.features], qty: i.qty });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const MAX_QTY = 99999;
export const cleanText = (s, max = 400) => (typeof s === 'string' || typeof s === 'number' ? String(s) : '').replace(/[\u0000-\u0009\u000b-\u001f]+/g, ' ').trim().slice(0, max);
export const cleanName = (s) => cleanText(s, 120).replace(/\s*\n\s*/g, ' ');
export const cleanFeatures = (a) => (Array.isArray(a) ? a : a == null ? [] : [a]).flatMap((s) => cleanText(s, 1000).split('\n')).map((s) => s.trim().slice(0, 400)).filter(Boolean).slice(0, 40);
export const cleanQty = (n) => { const v = Math.round(Number(n)); return Number.isFinite(v) && v >= 1 ? Math.min(v, MAX_QTY) : 1; };

export class Store {
  constructor(name = 'mimi-list') { this.name = name; this.items = []; this.listeners = new Set(); this.nextRef = 1; this.log = []; this.away = new Map(); }

  async open({ purge = true } = {}) {
    const req = indexedDB.open(this.name, 1);
    req.onupgradeneeded = () => { const db = req.result; db.createObjectStore('items', { keyPath: 'id' }); db.createObjectStore('photos', { keyPath: 'id' }); };
    this.db = await wait(req);
    this.db.onversionchange = () => this.db.close();
    const all = await wait(this.db.transaction('items').objectStore('items').getAll());
    this.#readLog();
    const noted = new Set(this.log.flatMap((e) => e.ids));
    if (purge) {
      const gone = all.filter((i) => i.gone && !noted.has(i.id));
      const photos = await wait(this.db.transaction('photos').objectStore('photos').getAllKeys());
      const notes = new Set(this.log.map((e) => e.id)), stale = photos.filter((k) => k.includes('~') && !notes.has(k.split('~')[1]));
      if (stale.length) { const tx = this.db.transaction('photos', 'readwrite'); for (const k of stale) tx.objectStore('photos').delete(k); await done(tx); }
      if (gone.length) {
        const tx = this.db.transaction(['items', 'photos'], 'readwrite');
        for (const i of gone) { tx.objectStore('items').delete(i.id); tx.objectStore('photos').delete(i.id); }
        await done(tx);
      }
    }
    this.items = all.filter((i) => !i.gone).sort((a, b) => a.order - b.order);
    for (const i of this.items) i.ref = this.nextRef++;
    for (const i of all) if (i.gone && noted.has(i.id)) { i.ref = this.nextRef++; this.away.set(i.id, i); }
    return this;
  }

  // ---- notes of what was done ----

  #readLog() {
    let rows = [];
    try { rows = JSON.parse(ls.get(`${this.name}.log`) || '[]'); } catch { /* start fresh */ }
    const from = Date.now() - LOG_MS;
    this.log = (Array.isArray(rows) ? rows : []).filter((e) => e && typeof e.id === 'string' && Array.isArray(e.ids) && e.at > from).slice(-LOG_MAX);
  }
  #keepLog() { ls.set(`${this.name}.log`, JSON.stringify(this.log)); this.emit('log'); }
  #note(kind, ids, more = {}) {
    const e = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), kind, ids, ...more };
    this.log.push(e);
    if (this.log.length > LOG_MAX) this.log.splice(0, this.log.length - LOG_MAX);
    this.#keepLog();
    return e;
  }
  find(id) { return this.items.find((i) => i.id === id) || this.away.get(id) || null; }
  has(item) { return this.items.includes(item); }
  /** Can this one be taken back (or, once taken back, done again) right now? */
  canUndo(e) {
    const on = (id) => this.items.some((i) => i.id === id), off = (id) => this.away.has(id);
    if (e.kind === 'add' || e.kind === 'bring') return e.ids.some(e.undone ? off : on);
    if (e.kind === 'remove') return e.ids.some(e.undone ? on : off);
    return on(e.ids[0]);
  }
  /** Takes one change back; called again on the same one, it does it again. */
  async undo(e) {
    if (!this.canUndo(e)) return false;
    if (e.kind === 'change') { const i = this.find(e.ids[0]); await this.change(i, e.undone ? e.after : e.before, { log: false }); }
    else if (e.kind === 'photo') await this.#swapPhoto(this.find(e.ids[0]), e);
    else if ((e.kind === 'remove') !== !!e.undone) await this.#back(e.ids);
    else await this.#takeOff(e.ids.map((id) => this.items.find((i) => i.id === id)).filter(Boolean));
    e.undone = !e.undone;
    this.#keepLog();
    return true;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(type, item) { for (const fn of this.listeners) fn(type, item); }

  get newest() { return this.items[this.items.length - 1] || null; }
  byRef(ref) { return this.items.find((i) => i.ref === Number(ref)) || null; }
  get pieces() { return this.items.reduce((n, i) => n + i.qty, 0); }

  async #put(item) {
    const { ref, note, ...row } = item;
    const tx = this.db.transaction('items', 'readwrite');
    tx.objectStore('items').put(row);
    await done(tx);
  }

  /** by: 'gemini' (its tool) · 'app' (read from her words) · 'hand' */
  async add({ name, features = [], qty = 1, said = '', by = 'hand' }) {
    const now = Date.now();
    const item = {
      id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 9)}`, ref: this.nextRef++,
      order: Math.max(now, (this.newest?.order ?? 0) + 1),
      name: cleanName(name), features: cleanFeatures(features), qty: cleanQty(qty), said: cleanText(said, 2000), thumb: '', photo: null, by, createdAt: now, updatedAt: now,
    };
    this.items.push(item);
    item.note = this.#note('add', [item.id]).id;
    this.emit('add', item);
    await this.#put(item);
    return item;
  }

  /**
   * log: false = nothing to take back (finishing something just written).
   * into: the id of an earlier note; changes that belong together are taken back together.
   */
  async change(item, patch, { log = true, into = null } = {}) {
    const before = look(item);
    if ('name' in patch) item.name = cleanName(patch.name);
    if ('features' in patch) item.features = cleanFeatures(patch.features);
    if ('qty' in patch) item.qty = cleanQty(patch.qty);
    if ('said' in patch) item.said = cleanText(patch.said, 2000);
    if ('by' in patch) item.by = patch.by;
    const after = look(item);
    if (log && !same(before, after)) {
      const e = into && this.log.find((x) => x.id === into);
      if (e?.kind === 'change') { e.after = after; this.#keepLog(); }
      else if (!e) item.note = this.#note('change', [item.id], { before, after }).id;
    }
    item.updatedAt = Date.now();
    this.emit(same(before, after) && !('by' in patch) ? 'said' : 'change', item); // 'said': nothing to see on the list
    await this.#put(item);
    return item;
  }

  /** photo: { blob, w, h, thumb }. A photo that was there before is kept with its note. into: as in change(). */
  async setPhoto(item, photo, { into = null } = {}) {
    const buf = await photo.blob.arrayBuffer(); // bytes, not a Blob: older iPhones lose Blobs kept in IndexedDB
    const old = item.photo && !this.log.some((e) => e.id === into) && await wait(this.db.transaction('photos').objectStore('photos').get(item.id));
    let e = null;
    if (old) { e = this.#note('photo', [item.id]); item.note = e.id; }
    const tx = this.db.transaction('photos', 'readwrite');
    if (old) tx.objectStore('photos').put({ ...old, id: `${item.id}~${e.id}`, was: { photo: item.photo, thumb: item.thumb } });
    tx.objectStore('photos').put({ id: item.id, buf, type: photo.blob.type || 'image/jpeg' });
    await done(tx);
    item.photo = { w: photo.w, h: photo.h };
    item.thumb = photo.thumb;
    item.updatedAt = Date.now();
    this.emit('change', item);
    await this.#put(item);
    return e;
  }
  async #swapPhoto(item, e) {
    const k = `${item.id}~${e.id}`, rd = this.db.transaction('photos').objectStore('photos');
    const [now, old] = await Promise.all([wait(rd.get(item.id)), wait(rd.get(k))]);
    if (!old) return;
    const tx = this.db.transaction('photos', 'readwrite');
    const { was, ...photo } = old;
    tx.objectStore('photos').put({ ...photo, id: item.id });
    if (now) tx.objectStore('photos').put({ ...now, id: k, was: { photo: item.photo, thumb: item.thumb } });
    await done(tx);
    item.photo = was.photo; item.thumb = was.thumb;
    item.updatedAt = Date.now();
    this.emit('change', item);
    await this.#put(item);
  }

  async photo(item) {
    if (!item.photo) return null;
    const row = await wait(this.db.transaction('photos').objectStore('photos').get(item.id));
    return row ? { blob: new Blob([row.buf], { type: row.type }), w: item.photo.w, h: item.photo.h } : null;
  }

  /** Takes items off the list; returns a function that puts them back. log: false for things that were never really there. */
  async remove(items, { log = true } = {}) {
    const gone = [...items], e = log && gone.length ? this.#note('remove', gone.map((i) => i.id)) : null;
    await this.#takeOff(gone);
    return e ? async () => { if (!e.undone) await this.undo(e); } : async () => this.#back(gone.map((i) => i.id));
  }
  /** Opened by mistake and left empty: gone without a note. */
  async forget(item) {
    this.log = this.log.filter((e) => !e.ids.includes(item.id));
    this.#keepLog();
    await this.remove([item], { log: false });
  }
  /** Everything gone, notes too (practice mode starts fresh each time). */
  async wipe() { this.log = []; this.#keepLog(); await this.remove(this.items, { log: false }); this.away.clear(); }
  async #takeOff(gone) {
    const set = new Set(gone);
    this.items = this.items.filter((i) => !set.has(i));
    for (const i of gone) { i.gone = true; this.away.set(i.id, i); this.emit('remove', i); }
    await this.#putAll(gone);
  }
  async #back(ids) {
    const back = ids.map((id) => this.away.get(id)).filter(Boolean);
    for (const i of back) { delete i.gone; this.away.delete(i.id); }
    this.items = [...this.items, ...back].sort((a, b) => a.order - b.order);
    for (const i of back) this.emit('add', i);
    await this.#putAll(back);
  }

  async #putAll(items) {
    const tx = this.db.transaction('items', 'readwrite');
    for (const { ref, note, ...row } of items) tx.objectStore('items').put(row);
    await done(tx);
  }

  /** rows from a backup: [{ item, photo: Blob|null }]. Same item twice = the newer one stays. Returns how many came in. */
  async bring(rows) {
    let n = 0; const fresh = [];
    for (const { item, photo } of rows) {
      const old = this.items.find((i) => i.id === item.id);
      if (old && old.updatedAt >= item.updatedAt) continue;
      const row = { ...item, ref: old?.ref ?? this.nextRef++ };
      if (!photo) { row.photo = null; row.thumb = ''; }
      const buf = photo && await photo.arrayBuffer();
      const tx = this.db.transaction(['items', 'photos'], 'readwrite');
      const { ref, ...saved } = row;
      tx.objectStore('items').put(saved);
      if (buf) tx.objectStore('photos').put({ id: row.id, buf, type: photo.type || 'image/jpeg' });
      else tx.objectStore('photos').delete(row.id);
      await done(tx);
      if (old) Object.assign(old, row); else { this.away.delete(row.id); this.items.push(row); fresh.push(row.id); }
      n++;
    }
    this.items.sort((a, b) => a.order - b.order);
    if (fresh.length) this.#note('bring', fresh);
    this.emit('reload');
    return n;
  }
}

// ---- settings and the Gemini key: small values, also only on this phone ----

const DEFAULTS = { lang: 'en', talk: 'en', model: 'auto', voice: true, asked: false, home: false, backupAt: 0 };

export function makeSettings(prefix = 'mimi-list') {
  let data = { ...DEFAULTS };
  try { data = { ...data, ...JSON.parse(ls.get(`${prefix}.settings`) || '{}') }; } catch { /* start fresh */ }
  for (const k of ['lang', 'talk']) if (!['en', 'ja'].includes(data[k])) data[k] = 'en';
  return {
    get: (k) => data[k],
    set(k, v) { data[k] = v; ls.set(`${prefix}.settings`, JSON.stringify(data)); },
    get key() { return ls.get(`${prefix}.key`) || ''; },
    set key(v) { ls.set(`${prefix}.key`, v || null); },
  };
}
