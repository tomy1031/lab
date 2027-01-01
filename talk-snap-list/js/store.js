// The list, kept on this phone only (IndexedDB): items (text and a small picture) and photos (the full JPEG).
// Deleted things are only marked first, so "Undo" can bring them back; they are cleared at the next start.

const wait = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
const done = (tx) => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error || new Error('aborted')); });

export const MAX_QTY = 99999;
export const cleanText = (s, max = 400) => (typeof s === 'string' || typeof s === 'number' ? String(s) : '').replace(/[\u0000-\u0009\u000b-\u001f]+/g, ' ').trim().slice(0, max);
export const cleanName = (s) => cleanText(s, 120).replace(/\s*\n\s*/g, ' ');
export const cleanFeatures = (a) => (Array.isArray(a) ? a : a == null ? [] : [a]).flatMap((s) => cleanText(s, 1000).split('\n')).map((s) => s.trim().slice(0, 400)).filter(Boolean).slice(0, 40);
export const cleanQty = (n) => { const v = Math.round(Number(n)); return Number.isFinite(v) && v >= 1 ? Math.min(v, MAX_QTY) : 1; };

export class Store {
  constructor(name = 'mimi-list') { this.name = name; this.items = []; this.listeners = new Set(); this.nextRef = 1; }

  async open({ purge = true } = {}) {
    const req = indexedDB.open(this.name, 1);
    req.onupgradeneeded = () => { const db = req.result; db.createObjectStore('items', { keyPath: 'id' }); db.createObjectStore('photos', { keyPath: 'id' }); };
    this.db = await wait(req);
    this.db.onversionchange = () => this.db.close();
    const all = await wait(this.db.transaction('items').objectStore('items').getAll());
    if (purge) {
      const gone = all.filter((i) => i.gone);
      if (gone.length) {
        const tx = this.db.transaction(['items', 'photos'], 'readwrite');
        for (const i of gone) { tx.objectStore('items').delete(i.id); tx.objectStore('photos').delete(i.id); }
        await done(tx);
      }
    }
    this.items = all.filter((i) => !i.gone).sort((a, b) => a.order - b.order);
    for (const i of this.items) i.ref = this.nextRef++;
    return this;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(type, item) { for (const fn of this.listeners) fn(type, item); }

  get newest() { return this.items[this.items.length - 1] || null; }
  byRef(ref) { return this.items.find((i) => i.ref === Number(ref)) || null; }
  get pieces() { return this.items.reduce((n, i) => n + i.qty, 0); }

  async #put(item) {
    const { ref, ...row } = item;
    const tx = this.db.transaction('items', 'readwrite');
    tx.objectStore('items').put(row);
    await done(tx);
  }

  async add({ name, features = [], qty = 1, said = '' }) {
    const now = Date.now();
    const item = {
      id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 9)}`, ref: this.nextRef++,
      order: Math.max(now, (this.newest?.order ?? 0) + 1),
      name: cleanName(name), features: cleanFeatures(features), qty: cleanQty(qty), said: cleanText(said, 2000), thumb: '', photo: null, createdAt: now, updatedAt: now,
    };
    this.items.push(item);
    this.emit('add', item);
    await this.#put(item);
    return item;
  }

  async change(item, patch) {
    if ('name' in patch) item.name = cleanName(patch.name);
    if ('features' in patch) item.features = cleanFeatures(patch.features);
    if ('qty' in patch) item.qty = cleanQty(patch.qty);
    if ('said' in patch) item.said = cleanText(patch.said, 2000);
    item.updatedAt = Date.now();
    this.emit('change', item);
    await this.#put(item);
    return item;
  }

  /** photo: { blob, w, h, thumb } */
  async setPhoto(item, photo) {
    const buf = await photo.blob.arrayBuffer(); // bytes, not a Blob: older iPhones lose Blobs kept in IndexedDB
    const tx = this.db.transaction('photos', 'readwrite');
    tx.objectStore('photos').put({ id: item.id, buf, type: photo.blob.type || 'image/jpeg' });
    await done(tx);
    item.photo = { w: photo.w, h: photo.h };
    item.thumb = photo.thumb;
    item.updatedAt = Date.now();
    this.emit('change', item);
    await this.#put(item);
  }

  async photo(item) {
    if (!item.photo) return null;
    const row = await wait(this.db.transaction('photos').objectStore('photos').get(item.id));
    return row ? { blob: new Blob([row.buf], { type: row.type }), w: item.photo.w, h: item.photo.h } : null;
  }

  /** Takes items off the list; returns a function that puts them back. */
  async remove(items) {
    const gone = [...items];
    const set = new Set(gone);
    this.items = this.items.filter((i) => !set.has(i));
    for (const i of gone) { i.gone = true; this.emit('remove', i); }
    await this.#putAll(gone);
    return async () => {
      for (const i of gone) delete i.gone;
      this.items = [...this.items, ...gone].sort((a, b) => a.order - b.order);
      for (const i of gone) this.emit('add', i);
      await this.#putAll(gone);
    };
  }

  async #putAll(items) {
    const tx = this.db.transaction('items', 'readwrite');
    for (const { ref, ...row } of items) tx.objectStore('items').put(row);
    await done(tx);
  }

  /** rows from a backup: [{ item, photo: Blob|null }]. Same item twice = the newer one stays. Returns how many came in. */
  async bring(rows) {
    let n = 0;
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
      if (old) Object.assign(old, row); else this.items.push(row);
      n++;
    }
    this.items.sort((a, b) => a.order - b.order);
    this.emit('reload');
    return n;
  }
}

// ---- settings and the Gemini key: small values, also only on this phone ----

const mem = {};
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return mem[k] ?? null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { mem[k] = v; } },
};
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
