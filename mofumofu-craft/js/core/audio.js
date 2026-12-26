// js/core/audio.js — Cute royalty-free BGM playback (ふぁいの音楽置き場 / fai-music.com) +
// gentle procedural Web Audio API sound effects (works 100% offline in PWA!).

export const BGM_TRACKS = [
  {
    id: 'pokapoka',
    file: './audio/pokapoka.mp3',
    title: 'ぽかぽか日和',
    titleEn: 'Sunny Cozy Day',
    sourceUrl: 'https://fai-music.com/contents/028',
  },
  {
    id: 'sweetcandy',
    file: './audio/sweetcandy.mp3',
    title: 'すうぃーときゃんでぃ',
    titleEn: 'Sweet Candy',
    sourceUrl: 'https://fai-music.com/contents/009',
  },
  {
    id: 'nightglow',
    file: './audio/nightglow.mp3',
    title: 'NightGlow',
    titleEn: 'NightGlow',
    sourceUrl: 'https://fai-music.com/contents/025',
  },
];

const TIME_TO_TRACK = {
  day: 'pokapoka',
  sunset: 'sweetcandy',
  night: 'nightglow',
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.7;
    this.bgmEnabled = true;
    this.bgmMode = 'auto'; // 'auto' | 'pokapoka' | 'sweetcandy' | 'nightglow'
    this.timeOfDay = 'day';
    this.unlocked = false;

    this._audioEls = new Map();
    this._activeTrackId = null;
    this._bgmBaseScale = 0.42; // Cozy background level beneath SFX
    this._fadeTimer = null;
  }

  getResolvedTrackId() {
    if (this.bgmMode !== 'auto' && BGM_TRACKS.some((tr) => tr.id === this.bgmMode)) {
      return this.bgmMode;
    }
    return TIME_TO_TRACK[this.timeOfDay] || 'pokapoka';
  }

  getCurrentTrackMeta() {
    const id = this.getResolvedTrackId();
    return BGM_TRACKS.find((tr) => tr.id === id) || BGM_TRACKS[0];
  }

  _getAudioElement(trackId) {
    if (typeof Audio === 'undefined') return null;
    if (!this._audioEls.has(trackId)) {
      const meta = BGM_TRACKS.find((tr) => tr.id === trackId) || BGM_TRACKS[0];
      const el = new Audio(meta.file);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this._audioEls.set(trackId, el);
    }
    return this._audioEls.get(trackId);
  }

  _targetBgmVolume() {
    return this.bgmEnabled ? Math.max(0, Math.min(1, this.volume * this._bgmBaseScale)) : 0;
  }

  _syncBgmPlayback() {
    if (typeof Audio === 'undefined') return;
    if (!this.unlocked) return;

    const wantId = this.getResolvedTrackId();
    const targetVol = this._targetBgmVolume();

    if (this.bgmEnabled) {
      const wantEl = this._getAudioElement(wantId);
      if (wantEl && wantEl.paused) {
        wantEl.play().catch(() => {
          // Browser autoplay guard: will retry on next user gesture via unlock()
        });
      }
      this._activeTrackId = wantId;
    }

    // Smooth crossfade / volume fade across any loaded audio elements
    if (this._fadeTimer) clearInterval(this._fadeTimer);
    this._fadeTimer = setInterval(() => {
      let anyMoving = false;
      for (const [id, el] of this._audioEls.entries()) {
        const goal = this.bgmEnabled && id === wantId ? targetVol : 0;
        const diff = goal - el.volume;
        if (Math.abs(diff) <= 0.025) {
          el.volume = goal;
          if (goal === 0 && !el.paused) el.pause();
        } else {
          el.volume = Math.max(0, Math.min(1, el.volume + Math.sign(diff) * 0.025));
          anyMoving = true;
        }
      }
      if (!anyMoving) {
        clearInterval(this._fadeTimer);
        this._fadeTimer = null;
      }
    }, 45);
  }

  unlock() {
    if (typeof window === 'undefined') return;
    this.unlocked = true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      if (!this.ctx) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    this._syncBgmPlayback();
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
    this._syncBgmPlayback();
  }

  setBgm(enabled) {
    this.bgmEnabled = !!enabled;
    this._syncBgmPlayback();
  }

  setBgmTrack(mode) {
    this.bgmMode = mode || 'auto';
    this._syncBgmPlayback();
  }

  setTimeOfDay(tod) {
    this.timeOfDay = tod || 'day';
    if (this.bgmMode === 'auto') this._syncBgmPlayback();
  }

  _noiseBurst(duration, cutoff, gainVal) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
  }

  playPlace(material = 'cotton') {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (material === 'wood') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240 + Math.random() * 35, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else if (material === 'stone') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
      g.gain.setValueAtTime(0.3, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      this._noiseBurst(0.06, 900, 0.12);
    } else if (material === 'crystal') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.24);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    } else {
      // Soft fluffy cotton "pofun!"
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320 + Math.random() * 40, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.1);
      g.gain.setValueAtTime(0.25, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      this._noiseBurst(0.08, 650, 0.14);
    }
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playRemove() {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.11);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.14);
    this._noiseBurst(0.07, 800, 0.1);
  }

  playGather(type = 'wood') {
    this.unlock();
    if (type === 'crystal') {
      this.playPlace('crystal');
      return;
    }
    this.playPlace(type === 'cotton' ? 'cotton' : 'wood');
  }

  playWater() {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(520 + i * 110, t);
      osc.frequency.exponentialRampToValueAtTime(760 + i * 120, t + 0.08);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  playCraft() {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  playQuestComplete() {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  /** Ascending gentle marimba/bell chime for each step of a Rainbow Sky Bridge appearing! */
  playBridgeStep(stepIndex = 0) {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.5];
    const freq = scale[stepIndex % scale.length];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playChirp(species = 'bear') {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const pitchMap = {
      chick: 780, bird: 820, bunny: 680, kitten: 700, cat: 640, squirrel: 660,
      fox: 560, puppy: 520, hedgehog: 540, penguin: 500, sheep: 450,
      alpaca: 420, owl: 390, capybara: 360, bear: 340, polarbear: 315,
    };
    const base = pitchMap[species] || 440;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(base * 1.1, now + 0.17);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playTeleport() {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playUiClick() {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.05);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.07);
  }
}
