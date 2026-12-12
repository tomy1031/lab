// js/store/db.js — a thin promise wrapper over one IndexedDB database 'waveforge' (version 1).
// Stores: 'songs' (keyPath 'id'), 'audio' / 'analysis' / 'scores' / 'kv' (out-of-line keys).
// Every operation runs in its own transaction and resolves when the transaction has completed (batch(): several writes,
// across stores, in one transaction). The schema is unchanged since version 1: a song's previous analysis (one backup
// generation) is just another record of 'analysis', under the key `${songId}#prev` (js/store/library.js).

const DB_NAME = 'waveforge';
const DB_VERSION = 1;
const STORES = ['songs', 'audio', 'analysis', 'scores', 'kv'];

const MSG_QUOTA = '保存する場所がいっぱいです。使わない曲を削除してください';
const MSG_UNAVAILABLE = 'このブラウザでは曲を保存できません';

/** @type {Promise<IDBDatabase>|null} */
let opening = null;

function makeError(code, message, cause) {
  const e = new Error(message);
  e.code = code;
  if (cause) e.cause = cause;
  return e;
}

/** Turn any failure into a readable Error (quota → Japanese message, code 'quota'). */
function toError(err) {
  if (err && err.code && typeof err.code === 'string' && err.message && err.name === 'Error') return err;
  const name = err && err.name;
  if (name === 'QuotaExceededError' || (err && err.code === 22 && name !== 'DataError')) return makeError('quota', MSG_QUOTA, err);
  if (name === 'SecurityError' || name === 'InvalidStateError' && /not allowed|denied/i.test(String(err.message))) {
    return makeError('unavailable', MSG_UNAVAILABLE, err);
  }
  const msg = err && err.message ? err.message : String(err || 'unknown error');
  return makeError(name || 'error', `保存データの操作に失敗しました（${msg}）`, err);
}

function openDb() {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    let idb;
    try { idb = globalThis.indexedDB; } catch (e) { idb = null; }
    if (!idb) { reject(makeError('unavailable', MSG_UNAVAILABLE)); return; }
    let req;
    try { req = idb.open(DB_NAME, DB_VERSION); } catch (e) { reject(makeError('unavailable', MSG_UNAVAILABLE, e)); return; }
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const name of STORES) {
        if (d.objectStoreNames.contains(name)) continue;
        if (name === 'songs') d.createObjectStore(name, { keyPath: 'id' });
        else d.createObjectStore(name);
      }
    };
    req.onblocked = () => { /* another tab holds an old connection; wait */ };
    req.onerror = () => { req.error && req.error.name === 'QuotaExceededError' ? reject(toError(req.error)) : reject(makeError('unavailable', MSG_UNAVAILABLE, req.error)); };
    req.onsuccess = () => {
      const d = req.result;
      const forget = () => { if (opening === p) opening = null; };
      d.onversionchange = () => { try { d.close(); } catch (e) { /* ignore */ } forget(); };
      d.onclose = forget;
      resolve(d);
    };
  });
  const p = opening;
  p.catch(() => { if (opening === p) opening = null; });
  return p;
}

/**
 * Run fn(store, tx) in a fresh transaction; resolve with fn's result (a request's result) once the transaction completed.
 * storeName may be a list of stores (fn then gets store null and uses tx.objectStore).
 * @param {string | string[]} storeName @param {'readonly'|'readwrite'} mode @param {(s: IDBObjectStore|null, tx: IDBTransaction) => (IDBRequest|null)} fn
 */
async function run(storeName, mode, fn) {
  let d = await openDb();
  for (let attempt = 0; ; attempt++) {
    try {
      return await new Promise((resolve, reject) => {
        let tx;
        try { tx = d.transaction(storeName, mode); } catch (e) {
          if (e && e.name === 'InvalidStateError' && attempt === 0) { reject({ retry: true }); return; }
          reject(toError(e)); return;
        }
        let req = null;
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); reject(toError(tx.error || (req && req.error))); };
        tx.onabort = () => reject(toError(tx.error || (req && req.error) || { name: 'AbortError', message: 'transaction aborted' }));
        try { req = fn(Array.isArray(storeName) ? null : tx.objectStore(storeName), tx); } catch (e) { try { tx.abort(); } catch (e2) { /* ignore */ } reject(toError(e)); }
      });
    } catch (e) {
      if (e && e.retry) { opening = null; d = await openDb(); continue; } // connection was closed: reopen once
      throw e;
    }
  }
}

export const db = {
  /** Value stored under key, or undefined. */
  get(store, key) { return run(store, 'readonly', (s) => s.get(key)); },
  /** Store a value. For the keyPath store 'songs' the key is omitted. */
  async put(store, value, key) {
    await run(store, 'readwrite', (s) => (key === undefined ? s.put(value) : s.put(value, key)));
  },
  /** Remove one key (no error if absent). */
  async delete(store, key) { await run(store, 'readwrite', (s) => s.delete(key)); },
  /** Every value of a store. */
  getAll(store) { return run(store, 'readonly', (s) => s.getAll()); },
  /** Every key of a store. */
  keys(store) { return run(store, 'readonly', (s) => s.getAllKeys()); },
  /** Remove everything from a store. */
  async clear(store) { await run(store, 'readwrite', (s) => s.clear()); },
  /**
   * Several writes in ONE transaction (all or nothing): [{ store, value, key? } | { store, delete: key } |
   * { store, key, update: (stored) => newValue | undefined }]. An update op reads the record and writes what its
   * function returns (undefined: no write) in the same transaction, so nothing written meanwhile by another tab is
   * lost; a function that throws aborts the whole batch (the batch rejects with that error).
   * Used to swap a song's analysis and its backup together with the song's meta, and to change a few fields of a record.
   */
  async batch(ops) {
    const list = Array.from(ops || []);
    if (!list.length) return;
    const stores = [...new Set(list.map((o) => o.store))];
    let thrown = null;
    try {
      await run(stores, 'readwrite', (_, tx) => {
        for (const o of list) {
          const s = tx.objectStore(o.store);
          if (typeof o.update === 'function') {
            const r = s.get(o.key);
            r.onsuccess = () => {
              try {
                const v = o.update(r.result);
                if (v !== undefined) { if (s.keyPath != null) s.put(v); else s.put(v, o.key); }
              } catch (e) { thrown = e; try { tx.abort(); } catch (e2) { /* ignore */ } }
            };
          } else if ('delete' in o) s.delete(o.delete);
          else if (o.key === undefined) s.put(o.value);
          else s.put(o.value, o.key);
        }
        return null;
      });
    } catch (e) { throw thrown || e; }
    if (thrown) throw thrown;
  },
  /**
   * Read-modify-write of one record in one transaction: fn(stored) returns the new value (undefined: leave it).
   * Resolves with what fn returned.
   */
  async update(store, key, fn) {
    let out;
    await this.batch([{ store, key, update: (v) => (out = fn(v)) }]);
    return out;
  },
  /** Storage usage and quota in bytes (zeros when unavailable). */
  async estimate() {
    try {
      const e = await navigator.storage.estimate();
      return { usage: Number(e.usage) || 0, quota: Number(e.quota) || 0 };
    } catch (e) { return { usage: 0, quota: 0 }; }
  },
  /** Ask the browser to keep our data; false when unavailable or refused. */
  async persist() {
    try { return !!(await navigator.storage.persist()); } catch (e) { return false; }
  },
  /** Is the storage already persistent? */
  async persisted() {
    try { return !!(await navigator.storage.persisted()); } catch (e) { return false; }
  },
};

/** Close the connection and delete the whole database (for tests). */
export async function deleteDatabase() {
  const pending = opening;
  opening = null;
  if (pending) { try { (await pending).close(); } catch (e) { /* ignore */ } }
  await new Promise((resolve, reject) => {
    let req;
    try { req = globalThis.indexedDB.deleteDatabase(DB_NAME); } catch (e) { reject(makeError('unavailable', MSG_UNAVAILABLE, e)); return; }
    req.onsuccess = () => resolve();
    req.onerror = () => reject(toError(req.error));
    req.onblocked = () => { /* resolves once other connections close */ };
  });
}
