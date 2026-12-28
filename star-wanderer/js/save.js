// js/save.js — the one localStorage key (DESIGN 7.2). Nothing is ever sent anywhere.
export const KEY = 'star-wanderer.save.v1';
export const STAR_IDS = ['wind', 'lake', 'clock', 'smoke'];

export function fresh() {
  return {
    v: 1, home: 0,
    lights: { wind: false, lake: false, clock: false, smoke: false },
    extras: { home: false, wind: false, lake: false, clock: false, smoke: false },
    dust: 0, flew: 0, at: 'home',
    settings: { vignette: 1, snap: 30, flyMode: 'arms', seated: false, volume: 0.8 },
  };
}

export function load() {
  const f = fresh();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!s || s.v !== 1) return f;
    return { ...f, ...s, lights: { ...f.lights, ...s.lights }, extras: { ...f.extras, ...s.extras }, settings: { ...f.settings, ...s.settings } };
  } catch { return f; }
}

export function store(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: play on without saving */ }
}

export function clear() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export const lightCount = (s) => STAR_IDS.filter((k) => s.lights[k]).length;
