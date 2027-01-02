// js/store/analysis-file.js — the analysis file (.wfa.json): an Analysis made elsewhere (e.g. on a PC with a slower,
// more accurate pipeline) that travels together with its audio file. Pure: runs in the browser and in Node.
//
//   { "format": "waveforge-analysis", "formatVersion": 1,
//     "title"?: string, "artist"?: string,                                   (≤ 200 chars each)
//     "audio": { "fileName"?: string, "bytes"?: number, "duration": seconds },
//     "analyzer"?: { "name"?: string, "version"?: string, "createdAt"?: ISO time, "notes"?: string },
//     "analysis": Analysis (js/core/types.js; optional `confidence` 0..1 on onsets and melody notes, optional
//                 `beatRise`: onset strength 0..1 at every quarter-beat, 4 per beat) }
//   Times are seconds from the first sample of the decoded audio. UTF-8 JSON, ≤ 5 MB.
//
// validateAnalysisFile() checks a parsed file strictly and returns a clean copy built only from the known fields
// (unknown fields and keys such as __proto__ are never copied); it never throws and explains problems in Japanese.
// onsetEnvelope() + estimateOffset() + shiftAnalysis() find and remove a constant time offset between the file's
// drum hits and the decoded audio (encoder delay, a different decoder, a tool that counts from another origin).

export const ANALYSIS_FILE_FORMAT = 'waveforge-analysis';
export const ANALYSIS_FILE_VERSION = 1;
export const ANALYSIS_FILE_MAX_BYTES = 5 * 1024 * 1024;
export const ANALYSIS_FILE_SUFFIX = '.wfa.json';
export const LIMITS = { beats: 20000, onsets: 60000, melody: 30000, sections: 500, energy: 100000 };

const ONSET_TYPES = new Set(['kick', 'snare', 'hat', 'perc']);
const SECTION_LABELS = new Set(['intro', 'verse', 'chorus', 'bridge', 'break', 'drop', 'build', 'outro']);
const MAX_PROBLEMS = 8;
/** Times may run this far past the end of the audio (s). */
const TAIL = 1;

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const fin = (x) => typeof x === 'number' && Number.isFinite(x);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const own = (o, k) => (isObj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

/** m:ss of seconds. */
export function fmtDuration(s) {
  s = Math.max(0, Math.round(Number(s) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A short single-line string or '' (control characters removed). */
function cleanText(v, max) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max).trim();
}

/**
 * Check a parsed analysis file (or its JSON text). Never throws.
 * @param {any} obj
 * @returns {{ ok: boolean, analysis: import('../core/types.js').Analysis | null, title: string, artist: string,
 *   analyzerName: string, analyzer: {name?:string, version?:string, createdAt?:string, notes?:string} | null,
 *   audio: {fileName: string, bytes: number, duration: number} | null, problems: string[] }}
 */
export function validateAnalysisFile(obj) {
  const problems = [];
  const res = { ok: false, analysis: null, title: '', artist: '', analyzerName: '', analyzer: null, audio: null, problems };
  const bad = (msg) => { if (problems.length < MAX_PROBLEMS) problems.push(msg); return false; };
  try {
    if (typeof obj === 'string') {
      try { obj = JSON.parse(obj); } catch (e) { bad('解析ファイルが JSON として読めません'); return res; }
    }
    if (!isObj(obj)) { bad('解析ファイルの中身が正しくありません'); return res; }
    if (own(obj, 'format') !== ANALYSIS_FILE_FORMAT) { bad('WAVEFORGE の解析ファイルではありません'); return res; }
    const fv = own(obj, 'formatVersion');
    if (!fin(fv) || fv < 1 || Math.floor(fv) !== fv) { bad('解析ファイルの形式の版（formatVersion）がありません'); return res; }
    if (fv > ANALYSIS_FILE_VERSION) { bad(`この解析ファイルは新しい形式（第 ${fv} 版）です。WAVEFORGE を最新にしてください`); return res; }

    res.title = cleanText(own(obj, 'title'), 200);
    res.artist = cleanText(own(obj, 'artist'), 200);
    const an = own(obj, 'analyzer');
    if (isObj(an)) {
      res.analyzer = {};
      for (const [k, max] of [['name', 80], ['version', 40], ['createdAt', 40], ['notes', 500]]) {
        const v = cleanText(own(an, k), max);
        if (v) res.analyzer[k] = v;
      }
      res.analyzerName = res.analyzer.name || '';
    }

    const au = own(obj, 'audio');
    const dur = own(au, 'duration');
    if (!isObj(au) || !fin(dur) || !(dur > 0) || dur > 3600) { bad('音源の長さ（audio.duration）がないか、おかしな値です'); return res; }
    const bytes = own(au, 'bytes');
    res.audio = { fileName: cleanText(own(au, 'fileName'), 255), bytes: fin(bytes) && bytes >= 0 ? Math.round(bytes) : 0, duration: dur };

    const a = own(obj, 'analysis');
    if (!isObj(a)) { bad('解析データ（analysis）がありません'); return res; }
    const analysis = cleanAnalysis(a, dur, bad);
    if (!analysis || problems.length) return res;
    res.analysis = analysis;
    res.ok = true;
    return res;
  } catch (e) {
    problems.length = 0;
    problems.push('解析ファイルを読みとれませんでした');
    res.ok = false; res.analysis = null;
    return res;
  }
}

/** A clean Analysis from the file's `analysis`, or null (problems reported through bad()). */
function cleanAnalysis(a, audioDuration, bad) {
  const out = {};
  const version = own(a, 'version');
  out.version = fin(version) && version >= 0 ? version : 1;
  let duration = own(a, 'duration');
  if (duration === undefined) duration = audioDuration;
  if (!fin(duration) || !(duration > 0)) return bad('解析データの長さ（duration）がおかしな値です');
  if (Math.abs(duration - audioDuration) > 1) return bad(`解析データの長さ（${fmtDuration(duration)}）と audio.duration（${fmtDuration(audioDuration)}）が合いません`);
  out.duration = duration;
  const tMax = Math.max(duration, audioDuration) + TAIL;
  const timeOk = (t) => fin(t) && t >= 0 && t <= tMax;

  const bpm = own(a, 'bpm');
  if (!fin(bpm) || bpm < 20 || bpm > 400) return bad('テンポ（bpm）がないか、おかしな値です');
  out.bpm = bpm;
  const bc = own(a, 'bpmConfidence');
  if (bc !== undefined && !fin(bc)) return bad('テンポの確からしさ（bpmConfidence）が数値ではありません');
  out.bpmConfidence = bc === undefined ? 1 : clamp(bc, 0, 1);

  // beats
  const beats = own(a, 'beats');
  if (!Array.isArray(beats)) return bad('拍（beats）がありません');
  if (beats.length > LIMITS.beats) return bad(`拍（beats）が多すぎます（${LIMITS.beats} まで）`);
  if (beats.length < 4) return bad('拍（beats）が少なすぎます（4 つ以上必要です）');
  out.beats = new Array(beats.length);
  for (let i = 0; i < beats.length; i++) {
    const t = beats[i];
    if (!timeOk(t)) return bad(`拍（beats）の ${i + 1} 番目の時刻がおかしな値です`);
    if (i && !(t > beats[i - 1])) return bad(`拍（beats）が時刻の順に並んでいません（${i + 1} 番目）`);
    out.beats[i] = t;
  }

  // meter / downbeats
  const meter = own(a, 'meter');
  if (meter !== undefined && !(fin(meter) && Math.floor(meter) === meter && meter >= 2 && meter <= 12)) return bad('拍子（meter）がおかしな値です');
  out.meter = meter === undefined ? 4 : meter;
  const db = own(a, 'downbeats');
  if (db !== undefined && !Array.isArray(db)) return bad('小節の頭（downbeats）が配列ではありません');
  if (db && db.length > LIMITS.beats) return bad('小節の頭（downbeats）が多すぎます');
  out.downbeats = [];
  if (db) {
    for (let i = 0; i < db.length; i++) {
      const k = db[i];
      if (!(fin(k) && Math.floor(k) === k && k >= 0 && k < out.beats.length)) return bad(`小節の頭（downbeats）の ${i + 1} 番目がおかしな値です`);
      if (i && !(k > db[i - 1])) return bad('小節の頭（downbeats）が順に並んでいません');
      out.downbeats.push(k);
    }
  }
  if (!out.downbeats.length) for (let k = 0; k < out.beats.length; k += out.meter) out.downbeats.push(k);

  // onsets
  const onsets = own(a, 'onsets');
  if (!Array.isArray(onsets)) return bad('ドラムの打点（onsets）がありません');
  if (onsets.length > LIMITS.onsets) return bad(`ドラムの打点（onsets）が多すぎます（${LIMITS.onsets} まで）`);
  out.onsets = new Array(onsets.length);
  for (let i = 0; i < onsets.length; i++) {
    const o = onsets[i];
    const where = `ドラムの打点（onsets）の ${i + 1} 番目`;
    if (!isObj(o)) return bad(`${where}が正しくありません`);
    const t = own(o, 't'), type = own(o, 'type'), st = own(o, 'strength'), pan = own(o, 'pan'), c = own(o, 'confidence');
    if (!timeOk(t)) return bad(`${where}の時刻がおかしな値です`);
    if (!ONSET_TYPES.has(type)) return bad(`${where}の種類（type）は kick / snare / hat / perc のどれかにしてください`);
    if (st !== undefined && !fin(st)) return bad(`${where}の強さ（strength）が数値ではありません`);
    if (pan !== undefined && !fin(pan)) return bad(`${where}の左右（pan）が数値ではありません`);
    if (c !== undefined && !fin(c)) return bad(`${where}の確からしさ（confidence）が数値ではありません`);
    const n = { t, type, strength: st === undefined ? 1 : clamp(st, 0, 1), pan: pan === undefined ? 0 : clamp(pan, -1, 1) };
    if (c !== undefined) n.confidence = clamp(c, 0, 1);
    out.onsets[i] = n;
  }
  sortByT(out.onsets);

  // melody
  const melody = own(a, 'melody');
  if (!Array.isArray(melody)) return bad('メロディ（melody）がありません');
  if (melody.length > LIMITS.melody) return bad(`メロディの音（melody）が多すぎます（${LIMITS.melody} まで）`);
  out.melody = new Array(melody.length);
  for (let i = 0; i < melody.length; i++) {
    const m = melody[i];
    const where = `メロディ（melody）の ${i + 1} 番目の音`;
    if (!isObj(m)) return bad(`${where}が正しくありません`);
    const t = own(m, 't'), dur = own(m, 'dur'), pitch = own(m, 'pitch'), st = own(m, 'strength'), vocal = own(m, 'vocal'), c = own(m, 'confidence');
    if (!timeOk(t)) return bad(`${where}の時刻がおかしな値です`);
    if (!fin(dur) || !(dur > 0) || dur > 60) return bad(`${where}の長さ（dur）がおかしな値です`);
    if (!fin(pitch)) return bad(`${where}の高さ（pitch）が数値ではありません`);
    if (st !== undefined && !fin(st)) return bad(`${where}の強さ（strength）が数値ではありません`);
    if (vocal !== undefined && !fin(vocal)) return bad(`${where}の歌らしさ（vocal）が数値ではありません`);
    if (c !== undefined && !fin(c)) return bad(`${where}の確からしさ（confidence）が数値ではありません`);
    const n = { t, dur, pitch: clamp(pitch, 0, 127), strength: st === undefined ? 1 : clamp(st, 0, 1), vocal: vocal === undefined ? 0 : clamp(vocal, 0, 1) };
    if (c !== undefined) n.confidence = clamp(c, 0, 1);
    out.melody[i] = n;
  }
  sortByT(out.melody);

  // sections
  const sections = own(a, 'sections');
  if (!Array.isArray(sections)) return bad('曲の構成（sections）がありません');
  if (sections.length > LIMITS.sections) return bad(`曲の構成（sections）が多すぎます（${LIMITS.sections} まで）`);
  out.sections = [];
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    const where = `曲の構成（sections）の ${i + 1} 番目`;
    if (!isObj(s)) return bad(`${where}が正しくありません`);
    const t0 = own(s, 't0'), t1 = own(s, 't1'), en = own(s, 'energy'), label = own(s, 'label');
    if (!timeOk(t0) || !timeOk(t1) || !(t1 > t0)) return bad(`${where}の時刻がおかしな値です`);
    if (i && t0 < out.sections[i - 1].t1 - 0.01) return bad('曲の構成（sections）が時刻の順に並んでいないか、重なっています');
    if (en !== undefined && !fin(en)) return bad(`${where}の強さ（energy）が数値ではありません`);
    out.sections.push({ t0, t1, energy: en === undefined ? 0.5 : clamp(en, 0, 1), label: SECTION_LABELS.has(label) ? label : 'verse' });
  }
  if (!out.sections.length) out.sections.push({ t0: 0, t1: duration, energy: 0.5, label: 'verse' });

  // energy
  const energy = own(a, 'energy');
  if (energy === undefined) {
    out.energy = { step: 0.25, values: new Array(Math.max(1, Math.ceil(duration / 0.25))).fill(0.5) };
  } else {
    const step = own(energy, 'step'), values = own(energy, 'values');
    if (!isObj(energy) || !fin(step) || step < 0.01 || step > 10) return bad('音量の変化（energy.step）がおかしな値です');
    if (!Array.isArray(values)) return bad('音量の変化（energy.values）がありません');
    if (values.length > LIMITS.energy) return bad('音量の変化（energy.values）が多すぎます');
    const vals = new Array(values.length);
    for (let i = 0; i < values.length; i++) {
      if (!fin(values[i])) return bad(`音量の変化（energy.values）の ${i + 1} 番目が数値ではありません`);
      vals[i] = clamp(values[i], 0, 1);
    }
    out.energy = { step, values: vals };
  }
  // beatRise (optional): onset strength 0..1 at every quarter-beat, beatRise[4·i + q] ↔ beats[i] + q/4 of that beat
  const rise = own(a, 'beatRise');
  let beatRise;
  if (rise !== undefined) {
    if (!Array.isArray(rise)) return bad('拍の中の強さ（beatRise）が配列ではありません');
    if (rise.length > 4 * out.beats.length + 4) return bad('拍の中の強さ（beatRise）が拍の数に合いません');
    beatRise = new Array(rise.length);
    for (let i = 0; i < rise.length; i++) {
      if (!fin(rise[i])) return bad(`拍の中の強さ（beatRise）の ${i + 1} 番目が数値ではありません`);
      beatRise[i] = clamp(rise[i], 0, 1);
    }
  }
  // the key order of the analyser (so that a file → library → file round-trip is byte-identical)
  const { version: v, duration: d, bpm: b, bpmConfidence: c, beats: bt, downbeats: dbs, meter: m, onsets: on, melody: ml, sections: sc, energy: en } = out;
  const res = { version: v, duration: d, bpm: b, bpmConfidence: c, beats: bt, downbeats: dbs, meter: m, onsets: on, melody: ml, sections: sc, energy: en };
  if (beatRise) res.beatRise = beatRise;
  return res;
}

/** Stable sort by t when not already in order (the order does not matter to the meaning of these lists). */
function sortByT(list) {
  for (let i = 1; i < list.length; i++) {
    if (list[i].t < list[i - 1].t) { list.sort((x, y) => x.t - y.t); return; }
  }
}

/**
 * The file object for an Analysis (export, tools/make-analysis-file.mjs).
 * @param {{analysis: object, title?: string, artist?: string, audio?: {fileName?: string, bytes?: number, duration?: number},
 *   analyzer?: {name?: string, version?: string, createdAt?: string, notes?: string}}} o
 */
export function buildAnalysisFile(o) {
  const a = o.analysis || {};
  const audio = { duration: Number((o.audio && o.audio.duration) || a.duration) || 0 };
  if (o.audio && o.audio.fileName) audio.fileName = String(o.audio.fileName);
  if (o.audio && Number(o.audio.bytes) > 0) audio.bytes = Math.round(Number(o.audio.bytes));
  const file = { format: ANALYSIS_FILE_FORMAT, formatVersion: ANALYSIS_FILE_VERSION };
  if (o.title) file.title = String(o.title).slice(0, 200);
  if (o.artist) file.artist = String(o.artist).slice(0, 200);
  file.audio = audio;
  const an = { name: 'waveforge-dsp', ...(o.analyzer || {}) };
  if (!an.createdAt) an.createdAt = new Date().toISOString();
  file.analyzer = an;
  file.analysis = a;
  return file;
}

/** A safe file name from a song title: '<title>.wfa.json'. */
export function analysisFileName(title) {
  const base = String(title || '').normalize('NFC')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 80).trim();
  return (base || 'song') + ANALYSIS_FILE_SUFFIX;
}

// =============================================================================================================
// auto-alignment of a constant offset
// =============================================================================================================

export const ALIGN = { hop: 0.005, seconds: 90, maxLag: 0.08, minLag: 0.008, step: 0.0005 };

/**
 * A cheap onset-strength envelope: half-wave-rectified difference of log frame energy (mono mix), one value per
 * `hop` seconds; env[k] belongs to time k·hop (the boundary where the energy rose).
 * @param {ArrayLike<number>[]} channels  PCM −1..1
 * @param {number} sampleRate
 * @param {number} [seconds]  only the first seconds
 * @returns {Float32Array}
 */
export function onsetEnvelope(channels, sampleRate, seconds = ALIGN.seconds, hop = ALIGN.hop) {
  const chs = (channels || []).filter((c) => c && c.length);
  if (!chs.length || !(sampleRate > 0)) return new Float32Array(0);
  const len = Math.min(...chs.map((c) => c.length), Math.floor(seconds * sampleRate));
  const fs = hop * sampleRate; // frame boundaries at round(k·fs): no drift for any sample rate
  const nf = Math.floor(len / fs);
  const e = new Float64Array(nf);
  let mean = 0;
  for (let k = 0; k < nf; k++) {
    let s = 0;
    const i0 = Math.round(k * fs), i1 = Math.max(i0 + 1, Math.min(len, Math.round((k + 1) * fs)));
    for (const c of chs) for (let i = i0; i < i1; i++) { const v = c[i]; s += v * v; }
    e[k] = s / ((i1 - i0) * chs.length);
    mean += e[k];
  }
  mean /= Math.max(1, nf);
  const eps = mean * 1e-3 + 1e-12;
  const env = new Float32Array(nf);
  let prev = Math.log(e[0] + eps);
  for (let k = 1; k < nf; k++) {
    const cur = Math.log(e[k] + eps);
    env[k] = cur > prev ? cur - prev : 0;
    prev = cur;
  }
  return env;
}

/** The pulse times the alignment uses: kick + snare onsets (fallback: beats), with weights. */
export function alignPulses(analysis, seconds = ALIGN.seconds) {
  const out = [];
  for (const o of analysis.onsets || []) {
    if ((o.type === 'kick' || o.type === 'snare') && o.t <= seconds) out.push({ t: o.t, w: 0.25 + 0.75 * (fin(o.strength) ? o.strength : 1) });
  }
  if (out.length < 8) {
    out.length = 0;
    for (const t of analysis.beats || []) if (t <= seconds) out.push({ t, w: 1 });
  }
  return out;
}

/**
 * Cross-correlate the envelope with a pulse train over ±maxLag.
 * @param {Float32Array} env  from onsetEnvelope (time k·hop)
 * @param {{t:number, w:number}[]} pulses
 * @returns {{ lag: number, clear: boolean, peak: number, second: number, base: number, n: number }}
 *   lag (s): the audio's hits are at t + lag; clear: one unique, clear peak inside the window
 */
export function estimateOffset(env, pulses, opts = {}) {
  const hop = opts.hop || ALIGN.hop, maxLag = opts.maxLag || ALIGN.maxLag, step = opts.step || ALIGN.step;
  const res = { lag: 0, clear: false, peak: 0, second: 0, base: 0, n: pulses.length };
  if (!env || env.length < 10 || pulses.length < 4) return res;
  const at = (t) => {
    const x = t / hop, k = Math.floor(x);
    if (k < 0 || k + 1 >= env.length) return 0;
    const f = x - k;
    return env[k] * (1 - f) + env[k + 1] * f;
  };
  const nl = Math.round(maxLag / step);
  const lags = [], scores = [];
  for (let j = -nl; j <= nl; j++) {
    const lag = j * step;
    let s = 0;
    for (const p of pulses) s += p.w * at(p.t + lag);
    lags.push(lag); scores.push(s);
  }
  let bi = 0;
  for (let i = 1; i < scores.length; i++) if (scores[i] > scores[bi]) bi = i;
  const sorted = scores.slice().sort((x, y) => x - y);
  const base = sorted[sorted.length >> 1];
  // the best other local maximum at least 12 ms away
  let second = base;
  for (let i = 1; i < scores.length - 1; i++) {
    if (Math.abs(lags[i] - lags[bi]) < 0.012) continue;
    if (scores[i] >= scores[i - 1] && scores[i] >= scores[i + 1] && scores[i] > second) second = scores[i];
  }
  const edge = Math.abs(lags[bi]) > maxLag - 0.004;
  const rel = scores[bi] - base;
  // parabolic refinement around the best lag
  let lag = lags[bi];
  if (bi > 0 && bi < scores.length - 1) {
    const y0 = scores[bi - 1], y1 = scores[bi], y2 = scores[bi + 1], d = y0 - 2 * y1 + y2;
    if (d < 0) lag += clamp(0.5 * (y0 - y2) / d, -0.5, 0.5) * step;
  }
  res.lag = lag; res.peak = scores[bi]; res.second = second; res.base = base;
  res.clear = !edge && rel > 0 && (second - base) < 0.5 * rel && scores[bi] > 2 * base;
  return res;
}

/**
 * A copy of the analysis with every time moved by dt seconds (beats, onsets, melody, inner section boundaries).
 * Events that would start before 0 are dropped (downbeat indices follow the dropped beats).
 */
export function shiftAnalysis(a, dt) {
  const r4 = (x) => Math.round(x * 1e4) / 1e4;
  const out = { ...a };
  const beats = [];
  let dropped = 0;
  for (const t of a.beats) { const u = r4(t + dt); if (u < 0) dropped++; else beats.push(u); }
  out.beats = beats;
  out.downbeats = (a.downbeats || []).map((k) => k - dropped).filter((k) => k >= 0 && k < beats.length);
  if (Array.isArray(a.beatRise)) out.beatRise = a.beatRise.slice(4 * dropped);
  out.onsets = (a.onsets || []).map((o) => ({ ...o, t: r4(o.t + dt) })).filter((o) => o.t >= 0);
  out.melody = (a.melody || []).map((m) => ({ ...m, t: r4(m.t + dt) })).filter((m) => m.t >= 0);
  const secs = a.sections || [];
  out.sections = secs.map((s, i) => ({
    ...s,
    t0: i === 0 ? s.t0 : Math.max(0, r4(s.t0 + dt)),
    t1: i === secs.length - 1 ? s.t1 : Math.max(0, r4(s.t1 + dt)),
  })).filter((s) => s.t1 > s.t0);
  return out;
}
