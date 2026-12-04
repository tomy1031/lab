// js/audio/voices.js — Gemini Live Character Voice Playback Engine (JA / EN).
// Loads audio/voices/index.json if present and plays verified per-line MP3 voiceovers for NPCs and
// 3D Wind Memories via WebAudio (with clean overlap prevention & graceful fallback to synth voices).
import { getLang } from '../core/i18n.js';

export function createVoices(ac, buses, ctx) {
  let manifest = null; // { [key: "ja/mem_1_0"]: { file, seconds, transcript } }
  let currentEl = null;
  let currentGain = null;

  async function loadManifest() {
    try {
      const url = new URL('audio/voices/index.json', window.location.href).href;
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data === 'object') manifest = data;
    } catch {
      // No pre-generated voice pack yet; gracefully fall back to gentle synthesized voice pips.
    }
  }
  loadManifest();

  function stop() {
    if (currentEl) {
      try { currentEl.pause(); currentEl.src = ''; } catch {}
      currentEl = null;
    }
    if (currentGain) {
      try { currentGain.disconnect(); } catch {}
      currentGain = null;
    }
  }

  /** Play a voiced line by voiceId in the active language ('ja' | 'en'). Returns true if an MP3 voice started. */
  function play(voiceId) {
    if (!voiceId || !manifest) return false;
    const lang = getLang(ctx);
    const key = `${lang}/${voiceId}`;
    const fallbackKey = `ja/${voiceId}`;
    const entry = manifest[key] || (lang === 'en' ? null : manifest[fallbackKey]);
    if (!entry || !entry.file) return false;

    stop();
    try {
      const audioUrl = new URL('audio/voices/' + entry.file, window.location.href).href;
      const el = new Audio(audioUrl);
      el.crossOrigin = 'anonymous';
      el.preload = 'auto';
      const src = ac.createMediaElementSource(el);
      const g = ac.createGain();
      g.gain.value = 1.05;
      src.connect(g);
      g.connect(buses.sfx);
      currentEl = el;
      currentGain = g;
      el.play().catch(() => {});
      el.addEventListener('ended', () => {
        if (currentEl === el) stop();
      }, { once: true });
      return true;
    } catch {
      return false;
    }
  }

  function duration(voiceId) {
    if (!voiceId || !manifest) return 0;
    const lang = getLang(ctx);
    const entry = manifest[`${lang}/${voiceId}`] || (lang === 'en' ? null : manifest[`ja/${voiceId}`]);
    return (entry && Number(entry.seconds)) || 0;
  }

  return {
    play,
    stop,
    duration,
    get ready() { return !!manifest && Object.keys(manifest).length > 0; },
    get count() { return manifest ? Object.keys(manifest).length : 0; },
  };
}
