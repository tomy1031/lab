// js/audio/music.js — Pure WebAudio Dynamic OST Engine (Zero <audio> / Zero Range-Request / Zero Quest Silence!).
// Loads audio/tracks.json (plus audio/prologue.mp3) from APP_ROOT (works identically in dev & built v/<BUILD>/ PWA),
// decodes MP3s cleanly into WebAudio AudioBuffers on demand, and crossfades smoothly through buses.music.
// While a track is still downloading or if no tracks.json exists, plays rich built-in procedural BotW music.
import { midi } from './synth.js';

const APP_ROOT = import.meta.url.replace(/(?:v\/[^/]+\/)?js\/.*$/, '');

const MODES = {
  meadow: {
    tempo: 1.65,
    pad: [50, 57, 62],
    notes: [62, 64, 66, 69, 71, 74, 76, 78, 81],
    phrases: [[74, 73, 69, 66], [71, 74, 78, 76], [69, 71, 74, 81], [66, 69, 74]],
    padGain: 0.032, noteGain: 0.085, voice: 'piano',
  },
  village: {
    tempo: 0.88,
    pad: [55, 62, 67],
    notes: [67, 69, 71, 74, 76, 79, 81, 83],
    phrases: [[71, 74, 79, 76, 74], [69, 71, 74, 71, 67], [74, 76, 79, 81, 79], [76, 74, 71, 69, 67]],
    padGain: 0.036, noteGain: 0.095, voice: 'harp',
  },
  ride: {
    tempo: 0.48,
    pad: [52, 59, 64],
    notes: [64, 66, 67, 71, 74, 76, 78, 79, 83],
    phrases: [[64, 67, 71, 74, 76, 74, 71, 67], [71, 74, 76, 79, 78, 76, 74, 71], [67, 71, 74, 79, 83, 79, 76, 74]],
    padGain: 0.044, noteGain: 0.105, voice: 'piano',
  },
  memory: {
    tempo: 1.45,
    pad: [57, 64, 69],
    notes: [69, 71, 72, 76, 79, 81, 83, 84],
    phrases: [[81, 79, 76, 72], [76, 79, 83, 81], [72, 76, 79, 84], [79, 76, 74, 72]],
    padGain: 0.042, noteGain: 0.095, voice: 'bell',
  },
  prologue: {
    tempo: 1.4,
    pad: [57, 64, 69],
    notes: [69, 71, 72, 76, 79, 81, 83, 84],
    phrases: [[76, 79, 81, 76], [72, 76, 79, 81], [74, 76, 79, 74]],
    padGain: 0.04, noteGain: 0.09, voice: 'bell',
  },
  combat: {
    tempo: 0.42,
    pad: [45, 52, 57],
    notes: [57, 60, 62, 64, 67, 69, 72],
    phrases: [[57, 60, 64, 63, 60], [64, 67, 69, 67, 64], [57, 64, 60, 62, 57]],
    padGain: 0.045, noteGain: 0.09, voice: 'combat',
  },
};

export function createMusic(S, buses, ctx) {
  const ac = S.ac;
  const musicBus = ac.createGain();
  musicBus.gain.value = 0.72;
  musicBus.connect(buses.music);

  // Warm stereo echo for procedural fallback piano
  const delayL = ac.createDelay(0.8); delayL.delayTime.value = 0.34;
  const delayR = ac.createDelay(0.8); delayR.delayTime.value = 0.51;
  const fb = ac.createGain(); fb.gain.value = 0.28;
  const wet = ac.createGain(); wet.gain.value = 0.34;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
  musicBus.connect(delayL);
  delayL.connect(lp);
  lp.connect(delayR);
  delayR.connect(fb);
  fb.connect(delayL);
  lp.connect(wet);
  wet.connect(buses.music);

  let mode = 'meadow';
  let checkT = 0.25;
  let noteT = 1.0;
  let padT = 0.4;
  let phraseIdx = 0;
  let stepIdx = 0;
  let restBeats = 0;

  // Pure WebAudio MP3 tracks (loaded lazily on demand, cached as AudioBuffer)
  const trackUrls = new Map();     // key -> full URL
  const bufferCache = new Map();   // key -> AudioBuffer
  const loadingKeys = new Set();   // keys currently fetching/decoding
  const activeNodes = new Map();   // key -> { src, gain }
  let usingOst = false;
  let manifestDone = false;
  let activeKey = null;

  async function loadManifest() {
    try {
      const res = await fetch(APP_ROOT + 'audio/tracks.json', { cache: 'no-cache' });
      if (res.ok) {
        const manifest = await res.json();
        if (manifest && manifest.tracks) {
          for (const [k, rel] of Object.entries(manifest.tracks)) {
            trackUrls.set(k, APP_ROOT + 'audio/' + rel);
          }
        }
      }
      // Also register user's prologue.mp3 for pure WebAudio playback (works natively in Meta Quest VR!)
      if (!trackUrls.has('prologue')) {
        trackUrls.set('prologue', APP_ROOT + 'audio/prologue.mp3');
      }
      if (trackUrls.size > 0) {
        usingOst = true;
        mode = pickMode();
        syncTracks();
      }
    } catch {
      // Fallback gracefully to built-in procedural music
    } finally {
      manifestDone = true;
    }
  }
  loadManifest();

  function pickMode() {
    const G = ctx.game, pl = ctx.player;
    const cm = G?.cine?.active && G.cine.mode;
    if (cm) return cm === 'memory' ? 'memory' : cm === 'prologue' || cm === 'ending' ? 'prologue' : 'memory';
    if (G?.king?.active || G?.boss?.active) return 'combat';
    if (G?.interiors?.active) return 'village';
    if (G?.enemies?.inCombat?.()) return 'combat';
    if (pl && (pl.riding && pl.speed > 4.5 || pl.gliding)) return 'ride';
    const towns = ctx.world?.towns;
    if (towns && pl && pl.pos) {
      for (const tw of towns) {
        if (Math.hypot(pl.pos.x - tw.x, pl.pos.z - tw.z) < (tw.r || 38) + 10) return 'village';
      }
    }
    return 'meadow';
  }

  function ensureTrackBuffer(key) {
    if (bufferCache.has(key) || loadingKeys.has(key)) return;
    const url = trackUrls.get(key);
    if (!url) return;
    loadingKeys.add(key);
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab ? ac.decodeAudioData(ab) : null))
      .then((buf) => {
        loadingKeys.delete(key);
        if (buf) {
          bufferCache.set(key, buf);
          syncTracks();
        }
      })
      .catch(() => { loadingKeys.delete(key); });
  }

  function startTrackNode(key, targetVol) {
    const buf = bufferCache.get(key);
    if (!buf) { ensureTrackBuffer(key); return false; }
    if (activeNodes.has(key)) {
      const n = activeNodes.get(key);
      n.gain.gain.setTargetAtTime(targetVol, ac.currentTime, 0.55);
      return true;
    }
    try {
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.setTargetAtTime(targetVol, ac.currentTime, 0.65);
      src.connect(g);
      g.connect(buses.music);
      src.start(0);
      activeNodes.set(key, { src, gain: g });
      return true;
    } catch {
      return false;
    }
  }

  function stopTrackNode(key, fast = false) {
    const n = activeNodes.get(key);
    if (!n) return;
    activeNodes.delete(key);
    try {
      const t = ac.currentTime;
      n.gain.gain.cancelScheduledValues(t);
      n.gain.gain.setTargetAtTime(0.0001, t, fast ? 0.12 : 0.55);
      const src = n.src, g = n.gain;
      setTimeout(() => {
        try { src.stop(); src.disconnect(); g.disconnect(); } catch {}
      }, fast ? 450 : 1800);
    } catch {}
  }

  function syncTracks() {
    if (!usingOst || ac.state !== 'running') return;
    const hidden = ctx.paused && ctx.pauseReason === 'hidden';
    const targetKey = trackUrls.has(mode) ? mode : 'meadow';
    activeKey = targetKey;
    const proMuted = targetKey === 'prologue' && ctx.game?.prologue?.muted;
    const targetVol = (hidden || proMuted) ? 0.0001 : (ctx.paused && targetKey !== 'prologue' ? 0.28 : 0.68);

    for (const k of [...activeNodes.keys()]) {
      if (k !== targetKey || hidden) stopTrackNode(k, hidden || targetKey === 'prologue');
    }
    if (!hidden && !proMuted) {
      startTrackNode(targetKey, targetVol);
    }
  }

  function playPiano(freq, gain = 0.08, decay = 2.6) {
    const t = ac.currentTime + 0.02;
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
    const f = ac.createBiquadFilter();
    o1.type = 'triangle'; o1.frequency.setValueAtTime(freq, t);
    o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2, t);
    const g2 = ac.createGain(); g2.gain.value = 0.22;
    f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(4800, freq * 5), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.4), t + decay * 0.7);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(musicBus);
    o1.start(t); o2.start(t); o1.stop(t + decay + 0.05); o2.stop(t + decay + 0.05);
  }

  function playPadChord(notes, gain = 0.032, dur = 6.5) {
    const t = ac.currentTime + 0.02;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 950;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 1.8);
    g.gain.setValueAtTime(gain * 0.85, t + dur - 2.0);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(musicBus);
    for (const n of notes) {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(midi(n), t);
      o.connect(f);
      o.start(t); o.stop(t + dur + 0.1);
    }
  }

  function playCombatPulse() {
    const t = ac.currentTime + 0.02;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(92, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.16);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + 0.24);
  }

  function update(dt) {
    if (dt <= 0) return;
    checkT -= dt;
    if (checkT <= 0) {
      checkT = 0.4;
      const next = pickMode();
      if (next !== mode) {
        mode = next;
        phraseIdx = (phraseIdx + 1) % (MODES[mode]?.phrases?.length || 1);
        stepIdx = 0;
        restBeats = 0;
        noteT = Math.min(noteT, 0.45);
        padT = Math.min(padT, 0.35);
      }
      if (usingOst) syncTracks();
    }

    // Play procedural music only if WebAudio OST is not actively playing for this mode
    const ostAudible = usingOst && activeKey && activeNodes.has(activeKey);
    if (ostAudible || !manifestDone || (ctx.paused && mode !== 'prologue')) return;

    const M = MODES[mode] || MODES.meadow;
    padT -= dt;
    if (padT <= 0) {
      padT = mode === 'combat' ? 3.8 : 6.2;
      playPadChord(M.pad, M.padGain, padT + 1.2);
    }

    noteT -= dt;
    if (noteT <= 0) {
      if (restBeats > 0) {
        restBeats--;
        noteT = M.tempo * (0.9 + Math.random() * 0.45);
        return;
      }
      const phrase = M.phrases[phraseIdx % M.phrases.length];
      const n = phrase[stepIdx];
      const f = midi(n);
      if (M.voice === 'piano') {
        playPiano(f, M.noteGain * (0.85 + Math.random() * 0.25), mode === 'ride' ? 1.5 : 3.2);
        if (stepIdx === 0) playPiano(midi(n - 12), M.noteGain * 0.45, 3.6);
      } else if (M.voice === 'harp') {
        S.pluck(f, { decay: 1.4, gain: M.noteGain, dest: musicBus });
        if (stepIdx % 2 === 0) playPiano(midi(n - 12), M.noteGain * 0.35, 2.2);
      } else if (M.voice === 'bell') {
        playPiano(f, M.noteGain * 0.85, 3.4);
        S.bell(f * 2, { decay: 2.2, gain: M.noteGain * 0.32, dest: musicBus });
      } else if (M.voice === 'combat') {
        playCombatPulse();
        S.pluck(f, { decay: 0.45, gain: M.noteGain * 0.9, dest: musicBus });
      }

      stepIdx++;
      if (stepIdx >= phrase.length) {
        stepIdx = 0;
        phraseIdx = (phraseIdx + 1) % M.phrases.length;
        restBeats = mode === 'meadow' ? (2 + Math.floor(Math.random() * 3))
          : mode === 'memory' || mode === 'prologue' ? 1
          : mode === 'village' ? 1 : 0;
      }
      noteT = M.tempo * (0.88 + Math.random() * 0.24);
    }
  }

  return {
    update,
    kick() { mode = pickMode(); syncTracks(); },
    syncPause() { syncTracks(); },
    get mode() { return mode; },
    get usingLyria() { return usingOst; },
    get tracks() { return [...trackUrls.keys()]; },
  };
}
