// js/audio/voices.js — Bulletproof WebAudio + HTMLAudio Fallback Gemini Live Voice Engine (JA / EN).
// Resolves audio/voices/index.json via import.meta.url (immune to missing trailing slashes),
// awaits manifest loading if play() is called early, routes through buses.voice with BGM ducking,
// and falls back gracefully to HTMLAudioElement if AudioContext is still resuming.
import { getLang } from '../core/i18n.js';

let cachedManifest = null;
let manifestPromise = null;

// Works identically in dev (/js/audio/voices.js) AND built PWA / GitHub Pages (/v/<BUILD>/js/audio/voices.js)!
const APP_ROOT = import.meta.url.replace(/(?:v\/[^/]+\/)?js\/.*$/, '');

function voiceUrl(rel) {
  return APP_ROOT + 'audio/voices/' + rel;
}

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
      const res = await fetch(voiceUrl('index.json'), { cache: 'no-cache' });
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

export function createVoices(ac, buses, ctx, { onActive } = {}) {
  const bufferCache = new Map(); // key -> AudioBuffer
  let currentSrc = null;
  let currentGain = null;
  let currentEl = null;
  let playSeq = 0;
  let busyUntil = 0; // いま鳴っている声が終わるはずの時刻（鳴り終われば 0。音が止められた端末でも、いつまでも待たせない）

  preloadVoiceManifest();

  function setSpeaking(on) {
    if (!on) busyUntil = 0;
    try { onActive?.(!!on); } catch {}
  }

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
    if (currentEl) {
      try { currentEl.pause(); currentEl.src = ''; } catch {}
      currentEl = null;
    }
    setSpeaking(false);
  }

  function lookup(voiceId, expectedLine) {
    if (!voiceId || !cachedManifest) return null;
    const lang = getLang(ctx);
    const key = `${lang}/${voiceId}`;
    const fallbackKey = `ja/${voiceId}`;
    const entry = cachedManifest[key] || (lang === 'en' ? null : cachedManifest[fallbackKey]);
    if (!entry || !entry.file) return null;
    // 書き直したせりふに、古い声をのせない（文がほとんど同じ時だけ鳴らす）
    const recorded = entry.text || entry.transcript;
    if (expectedLine && recorded) {
      const a = norm(expectedLine), b = norm(recorded);
      if (a !== b) {
        const grams = new Set(); for (let i = 0; i < b.length - 1; i++) grams.add(b.slice(i, i + 2));
        let hit = 0; for (let i = 0; i < a.length - 1; i++) if (grams.has(a.slice(i, i + 2))) hit++;
        if (hit / Math.max(1, Math.max(a.length, b.length) - 1) < 0.82) return null;
      }
    }
    return { key: entry === cachedManifest[key] ? key : fallbackKey, entry };
  }

  function playHtmlFallback(audioUrl, mySeq, onEnded, gain = 1) {
    if (mySeq !== playSeq || typeof Audio === 'undefined') return;
    try {
      const el = new Audio(audioUrl);
      const master = ctx.settings?.get?.('volMaster') ?? 0.85;
      const vvol = ctx.settings?.get?.('volVoice') ?? 1.0;
      el.volume = Math.max(0, Math.min(1, master * vvol * gain));
      currentEl = el;
      setSpeaking(true);
      el.onended = () => {
        if (currentEl === el) {
          currentEl = null;
          setSpeaking(false);
          if (mySeq === playSeq) try { onEnded?.(); } catch {}
        }
      };
      el.onerror = () => {
        if (currentEl === el) { currentEl = null; setSpeaking(false); }
      };
      const p = el.play();
      if (p && p.catch) p.catch(() => {
        if (currentEl === el) { currentEl = null; setSpeaking(false); }
      });
    } catch {
      setSpeaking(false);
    }
  }

  function startPlayback(found, mySeq, onEnded) {
    if (mySeq !== playSeq || !found) return;
    const { key, entry } = found;
    busyUntil = performance.now() + ((Number(entry.seconds) || 4) + 1.5) * 1000;
    const audioUrl = voiceUrl(entry.file);
    const dest = buses?.voice || buses?.sfx;

    const startBuffer = (buf) => {
      if (mySeq !== playSeq || !buf) return;
      if (!ac || !dest) { playHtmlFallback(audioUrl, mySeq, onEnded, entry.gain); return; }
      const go = () => {
        if (mySeq !== playSeq) return;
        try {
          const src = ac.createBufferSource();
          src.buffer = buf;
          const g = ac.createGain();
          g.gain.value = 1.32 * (Number(entry.gain) || 1); // crisp & clearly audible over music（gain は行ごとの大きさの差をならす倍率）
          src.connect(g);
          g.connect(dest);
          currentSrc = src;
          currentGain = g;
          setSpeaking(true);
          src.onended = () => {
            if (currentSrc === src) {
              try { src.disconnect(); g.disconnect(); } catch {}
              currentSrc = null;
              currentGain = null;
              setSpeaking(false);
              if (mySeq === playSeq) try { onEnded?.(); } catch {}
            }
          };
          src.start(0);
        } catch {
          playHtmlFallback(audioUrl, mySeq, onEnded, entry.gain);
        }
      };
      if (ac.state !== 'running') {
        ac.resume().then(go).catch(() => playHtmlFallback(audioUrl, mySeq, onEnded, entry.gain));
      } else {
        go();
      }
    };

    const cached = bufferCache.get(key);
    if (cached) {
      startBuffer(cached);
      return;
    }

    if (!ac || !dest) {
      playHtmlFallback(audioUrl, mySeq, onEnded, entry.gain);
      return;
    }

    fetch(audioUrl)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab ? ac.decodeAudioData(ab) : null))
      .then((buf) => {
        if (buf) {
          bufferCache.set(key, buf);
          startBuffer(buf);
        } else {
          playHtmlFallback(audioUrl, mySeq, onEnded, entry.gain);
        }
      })
      .catch(() => playHtmlFallback(audioUrl, mySeq, onEnded, entry.gain));
  }

  /** Play a verified Gemini Live voice clip. Returns true if a clip is queued/playing. */
  function play(voiceId, expectedLine = '', opts = {}) {
    if (!voiceId) return false;
    if (ctx.settings?.get?.('voiceOver') === false) return false;
    const onEnded = opts && typeof opts.onEnded === 'function' ? opts.onEnded : null;

    stop();
    const mySeq = ++playSeq;

    if (!cachedManifest) {
      preloadVoiceManifest().then(() => {
        if (mySeq !== playSeq) return;
        const found = lookup(voiceId, expectedLine);
        if (found) startPlayback(found, mySeq, onEnded);
      });
      return true;
    }

    const found = lookup(voiceId, expectedLine);
    if (!found) return false;
    startPlayback(found, mySeq, onEnded);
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
    /** だれかの声が鳴っている（または、もう鳴る）ところか。 */
    get busy() { return performance.now() < busyUntil; },
    get ready() { return !!cachedManifest && Object.keys(cachedManifest).length > 0; },
    get count() { return cachedManifest ? Object.keys(cachedManifest).length : 0; },
  };
}
