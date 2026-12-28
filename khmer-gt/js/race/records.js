// js/race/records.js — Best lap per course, kept on this device
const KEY = 'khmer-gt.best.v1';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export const bestLap = (courseId) => load()[courseId]?.t || 0;

// Returns true when `t` (s) beats what was stored
export function saveLap(courseId, t, carId) {
  const all = load();
  if (all[courseId]?.t > 0 && all[courseId].t <= t) return false;
  all[courseId] = { t: Math.round(t * 1000) / 1000, car: carId };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private window: just not kept */ }
  return true;
}
