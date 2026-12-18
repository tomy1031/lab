// てのひら王国 — offline support: registers ../sw.js and tells the page how far the offline copy is.
//
//   initOffline(({ state, done, total, missing }) => { ... })
//
//   state   'unsupported'  no service worker here (file:, insecure origin, private mode, old browser)
//           'caching'      files are being downloaded: `done` of `total` are stored
//           'ready'        every runtime file is in the cache: the game can be opened with no network
//           'error'        registration failed, or some files could not be stored (`missing` lists them;
//                          they are tried again on the next visit)
//
// 'ready' is never guessed: the service worker compares the real cache contents with its file list each
// time it is asked. The callback may be called several times, and again later if an update is installed.
// This function never throws.

export function initOffline(onStatus) {
  const emit = (state, done = 0, total = 0, extra) => {
    try {
      if (typeof onStatus === 'function') onStatus({ state, done, total, missing: [], ...extra });
    } catch (_) { /* a broken callback must not break the game */ }
  };
  try {
    const supported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator &&
      typeof window !== 'undefined' && window.isSecureContext && /^https?:$/.test(location.protocol);
    if (!supported) { emit('unsupported'); return; }

    const sw = navigator.serviceWorker;
    sw.addEventListener('message', (e) => {
      const d = e.data;
      if (!d || d.type !== 'tk-offline') return;
      emit(d.state, d.done | 0, d.total | 0, { missing: Array.isArray(d.missing) ? d.missing : [] });
    });
    if (typeof sw.startMessages === 'function') sw.startMessages();

    const script = new URL('../sw.js', import.meta.url); // the project folder, wherever the page lives
    const scope = new URL('./', script);
    sw.register(script.href, { scope: scope.href, updateViaCache: 'none' })
      .then((reg) => {
        // a later visit: look for a new sw.js now (register() alone does not, and the browser's own check can lag)
        if (reg.active) reg.update().catch(() => {});
        return sw.ready; // an active worker: on a first visit this is after the precache
      })
      .then((reg) => { reg.active.postMessage({ type: 'tk-status' }); })
      .catch((err) => emit('error', 0, 0, { message: String((err && err.message) || err) }));
  } catch (err) {
    emit('error', 0, 0, { message: String((err && err.message) || err) });
  }
}
