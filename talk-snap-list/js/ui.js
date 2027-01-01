// Small helpers for building the screen. Words people said or typed only ever go in as text, never as HTML.
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'svg') n.insertAdjacentHTML('afterbegin', v); // only our own drawings (art.js)
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n && k !== 'list' && typeof v !== 'string') n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) n.append(c);
  return n;
}

export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isHomeApp = () => navigator.standalone === true || !!globalThis.matchMedia?.('(display-mode: standalone)').matches;
const isTouch = () => navigator.maxTouchPoints > 0;

/** Can this phone hand the file to its own "save or send" window? (Needed on iPhones opened from the Home Screen.) */
export function canShare(file) {
  try { return isTouch() && !!navigator.canShare?.({ files: [file] }); } catch { return false; }
}

/** Gives a file to the person. Must run inside a tap. → 'sent' | 'saved' | 'cancelled' | 'failed' */
export async function handOver(file) {
  if (canShare(file)) {
    try { await navigator.share({ files: [file] }); return 'sent'; }
    catch (e) { if (e?.name === 'AbortError') return 'cancelled'; /* otherwise try a normal download */ }
  }
  try {
    const url = URL.createObjectURL(file);
    const a = el('a', { href: url, download: file.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return 'saved';
  } catch { return 'failed'; }
}

export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const clock = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
