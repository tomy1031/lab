// Gemini Live versions. Checked Jan 2027 against Google's pages and its own developer notes
// (github.com/google-gemini/gemini-skills, gemini-live-api-dev). The list shown in the app is narrowed to
// what the person's own key can really reach (GET /v1beta/models), and new versions show up by themselves.

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

/** tag: free = works with a free key · paid = needs a paid key · older */
export const KNOWN = [
  { id: 'gemini-4-live', label: 'Gemini 4 Live', tag: 'free' },
  { id: 'gemini-live-1', label: 'Gemini Live 1', tag: 'paid' },
  { id: 'gemini-3.8-live', label: 'Gemini 3.8 Live', tag: 'older' },
  { id: 'gemini-3.1-flash-live-preview', label: 'Gemini 3.1 Flash Live', tag: 'older' },
  { id: 'gemini-2.5-flash-native-audio-preview-12-2025', label: 'Gemini 2.5 Flash Live', tag: 'older' },
];

/** "Auto" never picks a version that costs money. */
export const AUTO = KNOWN.filter((m) => m.tag !== 'paid').map((m) => m.id);

// Live models made for something else (translation, captions, music …), or that this connection cannot use
const OTHER = /translat|transcri|duplex|extended-thinking|lyria|music|genie|robot|embedding|tts|dialog/i;

export function pickLive(models) {
  return (models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('bidiGenerateContent'))
    .map((m) => ({ id: String(m.name || '').replace(/^models\//, ''), label: m.displayName || '' }))
    .filter((m) => m.id && !OTHER.test(m.id));
}

/** Asks Google which models this key reaches. → { ok, models } or { ok:false, reason: 'badKey'|'limit'|'network' } */
export async function checkKey(key, fetchImpl = globalThis.fetch) {
  const all = [];
  let token = '';
  try {
    for (let page = 0; page < 5; page++) {
      const res = await fetchImpl(`${API}?pageSize=1000${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`, { headers: { 'x-goog-api-key': key } });
      if (res.status === 429) return { ok: false, reason: 'limit' };
      if (res.status >= 400 && res.status < 500) return { ok: false, reason: 'badKey' };
      if (!res.ok) return { ok: false, reason: 'network' };
      const data = await res.json();
      all.push(...(data.models || []));
      token = data.nextPageToken || '';
      if (!token) break;
    }
  } catch { return { ok: false, reason: 'network' }; }
  return { ok: true, models: pickLive(all) };
}

/** What the settings show: known versions first, then any new ones. Nothing known yet → all known versions. */
export function choices(reachable) {
  if (!reachable?.length) return KNOWN;
  const have = new Map(reachable.map((m) => [m.id, m]));
  const list = KNOWN.filter((m) => have.has(m.id));
  for (const m of reachable) if (!KNOWN.some((k) => k.id === m.id)) list.push({ id: m.id, label: m.label || m.id, tag: 'new' });
  return list.length ? list : KNOWN;
}

/** Order in which to try: the chosen one first; the free ones behind it. */
export const tryOrder = (chosen) => (!chosen || chosen === 'auto' ? AUTO : [chosen, ...AUTO.filter((m) => m !== chosen)]);
export const labelOf = (id) => KNOWN.find((m) => m.id === id)?.label || id;
