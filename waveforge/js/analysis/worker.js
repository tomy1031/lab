// js/analysis/worker.js — module worker that runs the song analyser off the main thread.
// in : { type: 'analyze', id, sampleRate, channels: Float32Array[] }   (buffers transferred)
// out: { type: 'progress', id, p, stage } | { type: 'done', id, analysis } | { type: 'error', id, message }
import { analyze } from './analyze.js';

self.onmessage = (e) => {
  const msg = e.data || {};
  if (msg.type !== 'analyze') return;
  const { id } = msg;
  try {
    let last = -1;
    const analysis = analyze({ sampleRate: msg.sampleRate, channels: msg.channels || [] }, (p, stage) => {
      if (p - last >= 0.01 || p >= 1) { last = p; self.postMessage({ type: 'progress', id, p, stage }); }
    });
    self.postMessage({ type: 'done', id, analysis });
  } catch (err) {
    self.postMessage({ type: 'error', id, message: String((err && err.message) || err) });
  }
};
