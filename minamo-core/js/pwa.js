// js/pwa.js — ホーム画面に 入れる・ネットが なくても 動かす。はじめの ページの #install・#ios・#off を 動かす
import { i18n } from './i18n.js';
const $ = (s) => document.querySelector(s), T = {
  install: ['アプリとして入れる', 'Install as an app'],
  ios: ['画面の下か上の共有ボタン →「ホーム画面に追加」で、アプリとして開けます。', 'To install: tap the Share button, then “Add to Home Screen”.'],
  caching: ['オフラインの準備中… {n}%', 'Getting ready for offline use… {n}%'],
  ready: ['オフラインでも使えます', 'Ready to use offline'],
};
const inApp = () => ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
let ask = window.minamoAsk || null, st = null;
export const pwa = {
  inApp,
  text() {
    const l = i18n.i, b = $('#install'), o = $('#off'), s = $('#ios'), app = inApp(); if (!b) return;
    b.hidden = !ask || app; b.textContent = T.install[l]; s.hidden = !iOS || app; s.textContent = T.ios[l]; for (const e of document.querySelectorAll('[data-web]')) e.hidden = app;
    o.textContent = st?.state === 'ready' ? T.ready[l] : st?.state === 'caching' ? T.caching[l].replace('{n}', Math.floor(st.done / st.total * 100)) : '';
  },
  start(off) {
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; this.text(); }); addEventListener('appinstalled', () => { ask = null; this.text(); });
    $('#install')?.addEventListener('click', async () => { const e = ask; if (!e) return; ask = null; e.prompt(); await e.userChoice.catch(() => {}); this.text(); });
    this.text(); const sw = navigator.serviceWorker; if (off || !sw || !isSecureContext) return;
    sw.addEventListener('message', (e) => { if (e.data?.type === 'my-offline') { st = e.data; this.text(); } }); sw.startMessages?.();
    sw.register('sw.js', { updateViaCache: 'none' }).then((r) => { if (r.active) r.update().catch(() => {}); return sw.ready; }).then((r) => r.active?.postMessage({ type: 'my-status' })).catch(() => {});
  },
};
