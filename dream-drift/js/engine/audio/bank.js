// engine/audio/bank.js — keeps the finished sounds. They are made in a worker (render.js); where no worker may start, in small bites between frames.
import { render } from './render.js';

function stretch(c, step) {
  const o = new Float32Array(Math.floor((c.length - 1) / step)); for (let i = 0; i < o.length; i++) { const p = i * step, j = p | 0; o[i] = (c[j] + (c[j + 1] - c[j]) * (p - j)) * step; } // (× step: the same sum of energy at another rate)
  return o;
}

export class Bank {
  constructor(ctx, { worker = true } = {}) {
    this.ctx = ctx; this.map = new Map(); this.asked = new Map(); this.queue = []; this.busy = 0; this.bytes = 0; this.ms = 0;
    if (worker && typeof Worker !== 'undefined') try {
      const w = this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      w.onmessage = ({ data }) => { if (data.ready) { this.ready = true; return; } this.busy--; this.keep(data.key, data); this.pump(); };
      w.onerror = (e) => { e.preventDefault?.(); this.worker = null; w.terminate(); this.queue.unshift(...[...this.asked.keys()].filter((k) => !this.queue.includes(k))); this.busy = 0; this.pump(); };
    } catch { this.worker = null; }
  }
  get(key) { return this.map.get(key); }
  // ask for sounds; the promise is kept when all of them are there. first = before everything else that is waiting
  need(keys, first = false) {
    const wait = [], fresh = [];
    for (const k of keys) {
      if (this.map.has(k)) continue;
      let a = this.asked.get(k); if (!a) { a = {}; a.p = new Promise((r) => { a.done = r; }); this.asked.set(k, a); fresh.push(k); } else if (first) { const i = this.queue.indexOf(k); if (i >= 0) { this.queue.splice(i, 1); fresh.push(k); } }
      wait.push(a.p);
    }
    if (first) this.queue.unshift(...fresh); else this.queue.push(...fresh);
    this.pump(); return Promise.all(wait);
  }
  pump() {
    if (this.worker) { while (this.busy < 3 && this.queue.length) { this.busy++; this.worker.postMessage(this.queue.shift()); } return; }
    if (this.timer || !this.queue.length) return;
    this.timer = setTimeout(() => { this.timer = 0; const t = performance.now(); do { const k = this.queue.shift(); let r; try { r = render(k); } catch (e) { r = { error: e.message }; } this.keep(k, r); } while (this.queue.length && performance.now() - t < 5); this.pump(); }, 8);
  }
  keep(key, r) {
    if (r.ch) {
      if (key[0] === 'r' && r.sr !== this.ctx.sampleRate) r = { ...r, sr: this.ctx.sampleRate, ch: r.ch.map((c) => stretch(c, r.sr / this.ctx.sampleRate)) }; // (a convolver wants the rate of its context)
      const buf = this.ctx.createBuffer(r.ch.length, r.ch[0].length, r.sr); r.ch.forEach((c, i) => buf.copyToChannel(c, i));
      this.map.set(key, { buf, loop: r.loop }); this.bytes += r.ch.length * r.ch[0].length * 4;
    } else console.warn('sound', key, r.error);
    const a = this.asked.get(key); this.asked.delete(key); a?.done();
  }
  // forget the instruments that no coming tune needs
  trim(keep) { for (const [k, e] of this.map) if (k[0] === 'i' && !keep.has(k)) { this.map.delete(k); this.bytes -= e.buf.length * e.buf.numberOfChannels * 4; } }
}
