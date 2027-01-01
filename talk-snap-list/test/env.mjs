// A pretend phone for the tests: a page (jsdom), a store (fake-indexeddb), pictures (@napi-rs/canvas) and a camera.
// No browser is needed: cd talk-snap-list/test && npm i --no-save jsdom fake-indexeddb @napi-rs/canvas ws
import { JSDOM } from 'jsdom';
import 'fake-indexeddb/auto';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const nap = (ms) => new Promise((r) => setTimeout(r, ms));
export async function until(fn, ms = 8000, what = '') { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`waited too long: ${what || fn}`); await nap(20); } }

export function phone({ query = '', ua = 'Mozilla/5.0 (Linux; Android 15) Chrome/143 Mobile', standalone = false, width = 390 } = {}) {
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<script.*<\/script>/, ''), { url: `https://example.test/lab/talk-snap-list/${query}`, pretendToBeVisual: true, userAgent: ua });
  const w = dom.window, d = w.document;
  const G = globalThis;
  const put = (k, v) => Object.defineProperty(G, k, { value: v, configurable: true, writable: true });
  const errors = [];
  for (const k of ['document', 'location', 'localStorage', 'HTMLElement', 'Event', 'KeyboardEvent', 'MouseEvent', 'DOMParser', 'FileReader']) put(k, w[k]);
  put('window', w);
  put('addEventListener', w.addEventListener.bind(w)); put('removeEventListener', w.removeEventListener.bind(w));
  const nav = { userAgent: ua, platform: '', maxTouchPoints: 5, standalone, onLine: true, vibrate() {}, storage: { persist: async () => (nav.persisted = true) } };
  put('navigator', nav);
  put('matchMedia', () => ({ matches: standalone }));
  put('FileReader', class { readAsDataURL(b) { b.arrayBuffer().then((x) => { this.result = `data:${b.type};base64,${Buffer.from(x).toString('base64')}`; this.onload?.(); }); } });
  w.addEventListener('error', (e) => errors.push(e.error || e.message));
  process.on('unhandledRejection', (e) => errors.push(e));

  // ---- pictures ----
  const urls = new Map(); let n = 0;
  URL.createObjectURL = (b) => { const u = `blob:x/${++n}`; urls.set(u, b); return u; };
  URL.revokeObjectURL = (u) => urls.delete(u);
  put('Image', class { set src(u) { this.u = u; } async decode() { const b = urls.get(this.u); this.pic = await loadImage(Buffer.from(await b.arrayBuffer())); this.naturalWidth = this.pic.width; this.naturalHeight = this.pic.height; } });
  const make = d.createElement.bind(d);
  const videos = new Set();
  d.createElement = (tag, o) => {
    if (tag === 'canvas') {
      const c = createCanvas(300, 150), get = c.getContext.bind(c);
      c.getContext = (...a) => { const g = get(a[0]); if (!g.fixed) { g.fixed = true; const draw = g.drawImage.bind(g); g.drawImage = (src, ...r) => draw(src?.pic || src?.srcObject?.canvas || src, ...r); } return g; };
      c.toBlob = (cb, type = 'image/png', q = 0.9) => { const b = c.toBuffer(type, type === 'image/jpeg' ? Math.round(q * 100) : undefined); setTimeout(() => cb(new Blob([b], { type })), 4); };
      c.toDataURL = (type = 'image/png', q = 0.9) => `data:${type};base64,${c.toBuffer(type, Math.round(q * 100)).toString('base64')}`;
      c.captureStream = () => stream(c);
      return c;
    }
    const e = make(tag, o);
    if (tag === 'video') {
      videos.add(e);
      for (const [k, f] of Object.entries({ videoWidth: () => e.srcObject?.canvas.width || 0, videoHeight: () => e.srcObject?.canvas.height || 0, readyState: () => (e.srcObject ? 4 : 0), clientWidth: () => width - 46, clientHeight: () => 330 })) Object.defineProperty(e, k, { get: f });
      let so = null; Object.defineProperty(e, 'srcObject', { get: () => so, set: (v) => { so = v; } });
      e.play = async () => {};
    }
    return e;
  };
  function stream(canvas) {
    const tracks = [{ kind: 'video', readyState: 'live', stop() { this.readyState = 'ended'; }, addEventListener() {} }];
    return { canvas, getTracks: () => tracks, getVideoTracks: () => tracks };
  }
  w.HTMLElement.prototype.scrollTo = function () {};
  const downloads = [];
  w.HTMLAnchorElement.prototype.click = function () { if (this.download) downloads.push({ name: this.download, blob: urls.get(this.href) }); };

  const shown = (root = d.body) => [...root.querySelectorAll('*')].filter((e) => !e.children.length || [...e.childNodes].some((c) => c.nodeType === 3)).map((e) => e.textContent.trim()).filter(Boolean);
  const byText = (text, root = d) => [...root.querySelectorAll('button, a, label')].reverse().find((b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text);
  const press = (text) => { const b = typeof text === 'string' ? byText(text) : text; if (!b) throw new Error(`no button "${text}" in: ${shown().join(' | ').slice(0, 900)}`); if (b.disabled) throw new Error(`"${text}" is off`); b.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); };
  const type = (input, v) => { input.value = v; input.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const pick = (input, file) => { Object.defineProperty(input, 'files', { value: [file], configurable: true }); input.dispatchEvent(new w.Event('change')); };
  const html = () => `<!doctype html><html lang="${d.documentElement.lang}"><head><meta charset="utf-8"></head>${d.body.outerHTML}</html>`;
  return { dom, w, d, nav, errors, downloads, press, type, pick, byText, shown, html, stream, videos };
}
