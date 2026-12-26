// js/core/settings.js — player settings, kept in localStorage. Pure logic except for the storage access (guarded).
import { Emitter } from './events.js';
import { normalizeLoadout } from './weapons.js';

const KEY = 'waveforge.settings.v1';

/** Every setting with its default. Ranges are enforced by the UIs that edit them. */
export const DEFAULT_SETTINGS = Object.freeze({
  audioOffsetMs: 0,        // −300..300. Positive = the sound reaches the ears later than the game thinks (e.g. Bluetooth); set by the calibration (js/audio/calibration.js)
  autoTiming: true,        // learn each song's own timing offset from play (js/game/autotiming.js); the effective offset is audioOffsetMs + the song's
  timingRuns: [],          // recent qualifying runs { songId, at, need } for the global suggestion (js/game/autotiming.js); never edited by a UI
  musicVolume: 0.8,        // 0..1
  sfxVolume: 0.9,          // 0..1
  missMuffle: true,        // a miss muffles the music for a moment (js/audio/engine.js muffle())
  tunedHits: true,         // hit sounds get a tonal layer in the song's key (js/audio/key.js)
  speedScale: 1.0,         // 0.7..1.4 note approach speed multiplier
  heightMode: 'auto',      // 'auto' = eye height measured from the headset when a song starts | 'manual'
  eyeHeightCm: 160,        // used when heightMode is 'manual' (100..200)
  bladeTiltDeg: 20,        // −30..60: tilts blades / hammer shafts forward about the grip's X axis (20 ≈ blade 25° above the pointing ray on Quest)
  haptics: 1.0,            // 0..1 vibration strength
  noFail: false,           // true = energy never ends the run
  walls: true,             // barriers to dodge (hard / expert charts)
  mines: true,             // dissonance mines to avoid (hard / expert charts)
  chartRepeats: true,      // a phrase that comes back gets the same moves (generateChart opts.repeats)
  chartDynamics: true,     // chart density follows the song: quiet parts breathe, the chorus / drop is fullest (opts.dynamics)
  palette: 'env',          // 'env' = the environment's own colours, or a key of PALETTES
  quality: 'auto',         // 'auto' | 'high' | 'low'
  noteShape: 'cube',       // slash notes: 'cube' = solid cubes whose collider is the cube itself | 'flat' = the flat gem face (sphere collider)
  loadout: { left: 'blade', right: 'blade' },
  difficulty: 'normal',    // id in DIFFICULTIES
  envId: 'auto',           // 'auto' = the song's own environment, or an environment id
  hintsSeen: {},           // weapon ids whose how-to hint was shown
});

export class Settings extends Emitter {
  constructor() {
    super();
    this._v = { ...DEFAULT_SETTINGS, loadout: { ...DEFAULT_SETTINGS.loadout }, hintsSeen: {} };
    try {
      const raw = globalThis.localStorage && globalThis.localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        for (const k of Object.keys(DEFAULT_SETTINGS)) if (saved[k] !== undefined && typeof saved[k] === typeof DEFAULT_SETTINGS[k]) this._v[k] = saved[k];
      }
    } catch { /* private mode or broken JSON: defaults */ }
    this._v.loadout = normalizeLoadout(this._v.loadout);
  }

  /** @param {keyof typeof DEFAULT_SETTINGS} key */
  get(key) { return this._v[key]; }

  /** Set one value, save, and emit 'change' { key, value }. */
  set(key, value) {
    if (!(key in DEFAULT_SETTINGS)) throw new Error(`unknown setting: ${key}`);
    if (key === 'loadout') value = normalizeLoadout(value);
    this._v[key] = value;
    this._save();
    this.emit('change', { key, value });
  }

  /** A plain copy of all settings. */
  all() { return { ...this._v, loadout: { ...this._v.loadout }, hintsSeen: { ...this._v.hintsSeen } }; }

  reset() {
    this._v = { ...DEFAULT_SETTINGS, loadout: { ...DEFAULT_SETTINGS.loadout }, hintsSeen: {} };
    this._save();
    for (const key of Object.keys(DEFAULT_SETTINGS)) this.emit('change', { key, value: this._v[key] });
  }

  _save() {
    try { globalThis.localStorage && globalThis.localStorage.setItem(KEY, JSON.stringify(this._v)); } catch { /* storage full or blocked */ }
  }
}
