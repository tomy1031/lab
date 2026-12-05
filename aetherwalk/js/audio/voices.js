// js/audio/voices.js — Reliable WebAudio Gemini Live Voice Playback Engine (JA / EN).
// Eagerly loads audio/voices/index.json and decodes MP3s directly into AudioBuffers so playback works
// reliably across Desktop, Mobile Safari, and Meta Quest WebXR without HTMLMediaElement blocks.
// Also verifies script alignment so mismatched legacy clips are never played over updated lines.
import { getLang } from '../core/i18n.js';

let cachedManifest = null;
let manifestPromise = null;

function norm(s) {
  return String(s || '')
    .normalize('NFKC')
    .replace(/[\s。、．，！？!?「」『』（）()・…ー~〜.,'"“”‘’:;\-—–]/g, '')
    .toLowerCase();
}

/** Eagerly fetch audio/voices/index.json once (even before AudioContext resumes). */
export function preloadVoiceManifest() {
  if (manifestPromise) return manifestPromise;
  manifestPromise = (async () => {
    try {
      const url = new URL('audio/voices/index.json', window.location.href).href;
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && typeof data === 'object') cachedManifest = data;
      return cachedManifest;
    } catch {
      return null;
    }
  })();
  return manifestPromise;
}

export function createVoices(ac, buses, ctx) {
  const bufferCache = new Map(); // key -> AudioBuffer
  let currentSrc = null;
  let currentGain = null;
  let playSeq = 0;

  preloadVoiceManifest();

  function stop() {
    playSeq++;
    if (currentSrc) {
      try { currentSrc.stop(); } catch {}
      try { currentSrc.disconnect(); } catch {}
      currentSrc = null;
    }
    if (currentGain) {
      try { currentGain.disconnect(); } catch {}
      currentGain = null;
    }
  }

  function lookup(voiceId, expectedLine) {
    if (!voiceId || !cachedManifest) return null;
    const lang = getLang(ctx);
    const key = `${lang}/${voiceId}`;
    const fallbackKey = `ja/${voiceId}`;
    const entry = cachedManifest[key] || (lang === 'en' ? null : cachedManifest[fallbackKey]);
    if (!entry || !entry.file) return null;
    // Safety guard: never play an audio file whose transcript does not roughly match the displayed line
    if (expectedLine && entry.transcript) {
      const a = norm(expectedLine);
      const b = norm(entry.transcript);
      if (a.length >= 6 && b.length >= 6) {
        let hit = 0;
        const probe = a.slice(0, Math.min(10, a.length));
        for (let i = 0; i < probe.length; i++) if (b.includes(probe[i])) hit++;
        if (hit / probe.length < 0.4) return null;
      }
    }
    return { key: entry === cachedManifest[key] ? key : fallbackKey, entry };
  }

  /** Play a verified Gemini Live voice clip via WebAudio AudioBufferSourceNode. Returns true if playback initiated. */
  function play(voiceId, expectedLine = '') {
    const found = lookup(voiceId, expectedLine);
    if (!found || !ac || !buses?.sfx) return false;

    stop();
    const mySeq = ++playSeq;
    const { key, entry } = found;

    const startBuffer = (buf) => {
      if (mySeq !== playSeq || !buf) return;
      try {
        if (ac.state === 'suspended') ac.resume().catch(() => {});
        const src = ac.createBufferSource();
        src.buffer = buf;
        const g = ac.createGain();
        g.gain.value = 1.15;
        src.connect(g);
        g.connect(buses.sfx);
        currentSrc = src;
        currentGain = g;
        src.onended = () => {
          if (currentSrc === src) {
            try { src.disconnect(); g.disconnect(); } catch {}
            currentSrc = null;
            currentGain = null;
          }
        };
        src.start(0);
      } catch {
        // Ignore playback interruption
      }
    };

    const cached = bufferCache.get(key);
    if (cached) {
      startBuffer(cached);
      return true;
    }

    const audioUrl = new URL('audio/voices/' + entry.file, window.location.href).href;
    fetch(audioUrl)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab ? ac.decodeAudioData(ab) : null))
      .then((buf) => {
        if (buf) {
          bufferCache.set(key, buf);
          startBuffer(buf);
        }
      })
      .catch(() => {});
    return true;
  }

  function duration(voiceId, expectedLine = '') {
    const found = lookup(voiceId, expectedLine);
    return (found && Number(found.entry.seconds)) || 0;
  }

  return {
    play,
    stop,
    duration,
    get ready() { return !!cachedManifest && Object.keys(cachedManifest).length > 0; },
    get count() { return cachedManifest ? Object.keys(cachedManifest).length : 0; },
  };
}
