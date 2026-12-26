// js/core/i18n.js — Lightweight Japanese / English localization helper for WINDWALKER.
// Persists via settings.lang ('ja' | 'en', synced with localStorage 'windwalker.lang' so title screen,
// story.html, and in-game HUD/menus/dialogues stay in lockstep).

const LS_KEY = 'windwalker.lang';

export function getSavedLang() {
  try {
    const p = new URLSearchParams(window.location.search).get('lang');
    if (p === 'en' || p === 'ja') return p;
    const v = localStorage.getItem(LS_KEY);
    if (v === 'en' || v === 'ja') return v;
  } catch { /* ignore */ }
  return 'ja';
}

export function setSavedLang(lang) {
  const v = lang === 'en' ? 'en' : 'ja';
  try { localStorage.setItem(LS_KEY, v); } catch { /* ignore */ }
  try { document.documentElement.lang = v; } catch { /* ignore */ }
  return v;
}

export function getLang(ctx) {
  const s = ctx?.settings?.get?.('lang');
  if (s === 'en' || s === 'ja') return s;
  return getSavedLang();
}

export function isEn(ctx) {
  return getLang(ctx) === 'en';
}

/** Pick Japanese or English text based on current language setting. */
export function t(ctx, ja, en) {
  return isEn(ctx) ? (en ?? ja) : (ja ?? en);
}
