// js/core/events.js — a minimal event emitter (pure; runs in the browser, in workers and in Node).

export class Emitter {
  constructor() { /** @type {Map<string, Set<Function>>} */ this._listeners = new Map(); }

  /** Subscribe. Returns a function that unsubscribes. */
  on(type, fn) {
    let set = this._listeners.get(type);
    if (!set) this._listeners.set(type, (set = new Set()));
    set.add(fn);
    return () => this.off(type, fn);
  }

  once(type, fn) {
    const off = this.on(type, (payload) => { off(); fn(payload); });
    return off;
  }

  off(type, fn) {
    const set = this._listeners.get(type);
    if (set) set.delete(fn);
  }

  /** Call every listener of `type` with `payload`. A throwing listener does not stop the others. */
  emit(type, payload) {
    const set = this._listeners.get(type);
    if (!set || set.size === 0) return;
    for (const fn of [...set]) {
      try { fn(payload); } catch (e) { console.error(`[emit ${type}]`, e); }
    }
  }

  removeAllListeners() { this._listeners.clear(); }
}
