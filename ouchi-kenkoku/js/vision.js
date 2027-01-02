// vision.js — Gemini Decision 2（Decisions API）で 写真 1 枚を 見て もらう。
// 1 回の 送信に 質問を まとめる：種類（はい/いいえ）・量・どの あたりか・危ない 物・片づき具合。
// 写真は、画面で「おくる」を 押した とき だけ 送る。端末には 保存しない。
import { KINDS } from './kingdom.js';

const URL_ = 'https://generativelanguage.googleapis.com/v1beta/decisions', MODELS = ['gemini-decision-2', 'gemini-decision-1'];
const KEY = 'ouchi.geminiKey', KOTOBA = 'kotoba.geminiKey';
const ls = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* 保存できない 端末 */ } } };
export const keyStore = { get: () => ls.get(KEY), set: (v) => ls.set(KEY, v.trim()), other: () => ls.get(KOTOBA) };

const EN = {
  clothes: 'clothes, towels, socks, blankets or other fabric items', books: 'books, magazines, notebooks or loose papers', cups: 'cups, mugs, glasses, plates or cutlery',
  toys: 'toys, plush dolls, game items or hobby goods', mail: 'cardboard boxes, parcels, envelopes or paper bags', bottles: 'empty bottles, cans, snack wrappers, crumpled tissues or other rubbish', other: 'bags, cables, remote controls, cosmetics or other small household objects',
};
export const DANGER = {
  sharp: ['Is there broken glass, a knife, scissors with open blades, a razor, or a needle in the photo?', 'とがった もの・われもの'],
  hot: ['Is there a lit candle, a flame, a hot iron, or a heater that is switched on in the photo?', 'あつい もの'],
  chem: ['Are there medicines, cleaning chemicals, or loose button batteries in the photo?', 'くすり・洗ざい・電池'],
  heavy: ['Is there a tall unstable stack or a large heavy object that could fall on someone in the photo?', 'おもい・くずれそうな もの'],
};
const CELLS = ['a_top_left', 'b_top_center', 'c_top_right', 'd_middle_left', 'e_center', 'f_middle_right', 'g_bottom_left', 'h_bottom_center', 'i_bottom_right'];
const cellText = (i) => `The largest amount is in the ${['top', 'middle', 'bottom'][(i / 3) | 0]} ${['left', 'center', 'right'][i % 3]} ninth of the photo.`;

export function judgeQuestions() {
  const q = { indoor: { type: 'noul', instructions: 'Does the photo clearly show an indoor area such as a floor, desk, shelf, sofa or bed?' }, tidy: { type: 'score', instructions: 'How tidy is the area in the center of the photo?', criteria: ['Completely covered with scattered objects.', 'Many scattered objects.', 'Several objects are out of place.', 'Only one or two objects are out of place.', 'Tidy: nothing is out of place.'] } };
  for (const [k, t] of Object.entries(EN)) {
    q['is_' + k] = { type: 'noul', instructions: `Are there ${t} lying around in the photo?`, criteria: { true_description: 'At least one such item is lying out in the open, not put away.', false_description: 'No such item is visible, or all of them are neatly stored in their place.' } };
    q['n_' + k] = { type: 'score', instructions: `How many ${t} are lying around in the photo?`, criteria: ['None.', 'One or two.', 'Three to five.', 'Six or more.'] };
    q['at_' + k] = { type: 'choice', instructions: `Divide the photo into a 3 by 3 grid. Which cell contains the largest amount of ${t}?`, criteria: Object.fromEntries(CELLS.map((c, i) => [c, cellText(i)])) };
  }
  for (const [k, [t]] of Object.entries(DANGER)) q['x_' + k] = { type: 'noul', instructions: t };
  return q;
}
export const compareQuestions = (kind) => ({
  same: { type: 'noul', instructions: 'Do photo A and photo B show the same place, even if the camera angle is slightly different?' },
  fewer: { type: 'noul', instructions: `Are there fewer ${EN[kind]} lying around in photo B than in photo A?` },
  tidier: { type: 'noul', instructions: 'Is the area in photo B tidier than the area in photo A?' },
});

export class VisionError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }
const strip = (u) => u.slice(u.indexOf(',') + 1), img = (u) => ({ type: 'image', data: strip(u), mime_type: 'image/jpeg', resolution: 'medium' });

async function ask(input, questions, key) {
  let last = null;
  for (const model of MODELS) {
    let r; const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000);
    try { r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ model, input, questions }), signal: ac.signal }); } catch { throw new VisionError('network'); } finally { clearTimeout(tm); }
    const j = await r.json().catch(() => null); if (r.ok && j?.answers) return j.answers;
    const m = j?.error?.message || `HTTP ${r.status}`, why = JSON.stringify(j?.error?.details || '');
    if (/API_KEY_INVALID|API key not valid/i.test(m + why) || r.status === 401 || r.status === 403) throw new VisionError('key', m);
    if (r.status === 429) throw new VisionError('busy', m); last = new VisionError('server', m); if (r.status !== 404) throw last;
  }
  throw last;
}
const P = (a) => (typeof a?.noul === 'number' ? a.noul : 0);

/** 写真 → { found:[{kind,p,n,cell}], danger:[…], tidy:0..1, ok } */
export async function judge(photo, key = keyStore.get()) {
  const a = await ask([{ type: 'text', text: 'A photo of one spot in a home, taken from a headset by the person who lives there.' }, img(photo.url)], judgeQuestions(), key);
  const found = Object.keys(KINDS).map((kind) => ({ kind, p: P(a['is_' + kind]), n: a['n_' + kind]?.score ?? 0, cell: Math.max(0, CELLS.indexOf(a['at_' + kind]?.choice)) })).filter((f) => f.p >= .5).sort((x, y) => y.p * (1 + y.n) - x.p * (1 + x.n));
  return { found, danger: Object.keys(DANGER).filter((k) => P(a['x_' + k]) >= .4), tidy: (a.tidy?.score ?? 2) / 4, ok: P(a.indoor) >= .3 };
}
export async function compare(before, after, kind, key = keyStore.get()) {
  const a = await ask([{ type: 'text', text: 'Photo A, taken before tidying:' }, img(before.url), { type: 'text', text: 'Photo B, taken after tidying:' }, img(after.url)], compareQuestions(kind), key);
  return { same: P(a.same), better: Math.max(P(a.fewer), P(a.tidier)) };
}
export async function testKey(key) { await ask('A red apple is on the table.', { q: { type: 'noul', instructions: 'Is there an apple?' } }, key); return true; }

// ── ヘッドセットの カメラ（getUserMedia）──────────────────────
// MR を 始める 前に 許可を もらい、つないだまま にして、押した ときに 1 枚だけ 写す。
export class HeadsetCamera {
  constructor() { this.video = null; this.label = ''; }
  get ready() { return !!this.video && this.video.readyState >= 2 && this.video.srcObject?.active; }
  async open() {
    if (this.ready) return this.label; if (!navigator.mediaDevices?.getUserMedia) throw new VisionError('nocam');
    let s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'), back = cams.filter((d) => /back|environment|passthrough/i.test(d.label)), cur = s.getVideoTracks()[0];
    if (back.length && !back.some((d) => d.label === cur.label)) { s.getTracks().forEach((t) => t.stop()); s = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: back[0].deviceId }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }); }
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = s; await v.play(); this.video = v; this.label = s.getVideoTracks()[0].label; return this.label;
  }
  close() { this.video?.srcObject?.getTracks().forEach((t) => t.stop()); this.video = null; }
  shot() {
    if (!this.ready) throw new VisionError('nocam'); const v = this.video, w = 960, h = Math.round((w * v.videoHeight) / v.videoWidth), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 97) { s += d[i] + d[i + 1] + d[i + 2]; n += 3; } if (s / n < 5) throw new VisionError('dark');
    return { url: c.toDataURL('image/jpeg', .8), w, h };
  }
}
