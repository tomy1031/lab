// js/analysis/client.js — browser helper: analyse a decoded AudioBuffer in the module worker (main-thread fallback).
import { analyze } from './analyze.js';

let nextId = 1;

/**
 * Analyse an AudioBuffer. Copies the channel data (the AudioBuffer stays usable), runs js/analysis/worker.js with
 * the copies transferred, and falls back to analyze() on the main thread if the worker cannot start.
 * @param {AudioBuffer} audioBuffer
 * @param {(fraction:number, stage:string)=>void} [onProgress]
 * @param {{ signal?: AbortSignal }} [opts]  aborting terminates the worker and rejects with an AbortError
 * @returns {Promise<import('../core/types.js').Analysis>}
 */
export function analyzeAudioBuffer(audioBuffer, onProgress, opts = {}) {
  const signal = opts && opts.signal;
  const abortError = () => { const e = new Error('aborted'); e.name = 'AbortError'; return e; };
  if (signal && signal.aborted) return Promise.reject(abortError());
  const sampleRate = audioBuffer.sampleRate;
  const nCh = Math.min(2, audioBuffer.numberOfChannels);
  const copy = () => {
    const chs = [];
    for (let c = 0; c < nCh; c++) chs.push(new Float32Array(audioBuffer.getChannelData(c)));
    return chs;
  };
  const progress = (p, stage) => { if (onProgress) { try { onProgress(p, stage); } catch { /* ignore */ } } };
  const mainThread = () => new Promise((resolve, reject) => {
    // yield once so the caller can paint before the long synchronous run
    setTimeout(() => {
      if (signal && signal.aborted) { reject(abortError()); return; }
      try { resolve(analyze({ sampleRate, channels: copy() }, progress)); } catch (e) { reject(e); }
    }, 0);
  });
  let worker;
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  } catch {
    return mainThread();
  }
  return new Promise((resolve, reject) => {
    const id = nextId++;
    let started = false, done = false;
    const onAbort = () => { if (done) return; finish(); reject(abortError()); };
    const finish = () => {
      done = true; clearTimeout(watchdog); try { worker.terminate(); } catch { /* ignore */ }
      if (signal) signal.removeEventListener('abort', onAbort);
    };
    if (signal) signal.addEventListener('abort', onAbort);
    const fallback = () => { if (done) return; finish(); mainThread().then(resolve, reject); };
    // a module worker that fails to load reports nothing: fall back if no progress arrives in time
    const watchdog = setTimeout(() => { if (!started) fallback(); }, 15000);
    worker.onmessage = (e) => {
      const m = e.data || {};
      if (m.id !== id || done) return;
      started = true;
      if (m.type === 'progress') progress(m.p, m.stage);
      else if (m.type === 'done') { finish(); resolve(m.analysis); }
      else if (m.type === 'error') { finish(); mainThread().then(resolve, reject); }
    };
    worker.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); fallback(); };
    worker.onmessageerror = fallback;
    try {
      const channels = copy();
      worker.postMessage({ type: 'analyze', id, sampleRate, channels }, channels.map((c) => c.buffer));
    } catch {
      fallback();
    }
  });
}
