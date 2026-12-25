// engine/audio/worker.js — makes the sounds beside the game, so that no picture waits for them
import { render } from './render.js';
self.onmessage = ({ data: key }) => { let r; try { r = render(key); } catch (e) { self.postMessage({ key, error: String(e && e.message) }); return; } self.postMessage({ key, ...r }, r.ch.map((c) => c.buffer)); };
self.postMessage({ ready: true });
