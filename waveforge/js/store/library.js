// js/store/library.js — the song library: which songs exist and what we know about them.
//
// Built-in songs come from songs/index.json (+ their .ogg and .analysis.json, fetched relative to this module so it
// works from any page and in the bundled site; the service worker serves them offline). Uploaded songs are stored on
// the device in IndexedDB (js/store/db.js): 'songs' (SongMeta), 'audio' (the original file as a Blob), 'analysis'
// (the Analysis), 'scores' (`${songId}|${difficulty}` → SongBest).
//
// Two ways in: importFile (audio only → analysed on this device, analysisSource 'device') and importWithAnalysis
// (audio + an analysis file made elsewhere, js/store/analysis-file.js → no analysis here, analysisSource 'file';
// the audio is decoded once to check the length and to auto-align a constant offset). exportAnalysis writes that
// file for any song. Songs whose analysis came from a file are never re-analysed automatically.
//
// Import pipeline: validate → read tags → save meta + Blob (the song is listed at once as 'analyzing') → queue:
// decode (audio.decode) → analyse (analyzeAudioBuffer by default) → save the analysis → 'ready'.
// Only one decode + analysis runs at a time (memory on Quest); a song interrupted by a reload, or whose stored
// analysis is missing, is analysed in the background after init(). No analysis job STARTS while the game holds the
// library (setHold(true) during a run: analysis costs frames in VR); a running one finishes.
//
// Analysis versions: an upload whose stored analysis is older than ANALYSIS_VERSION (see analysisLevel) is never
// re-analysed on its own — it is only marked (SongMeta.analysisVersion, .outdated). reanalyze(id) / reanalyzeAll()
// redo it on request: the new analysis is made while the song stays 'ready' and playable with its current one, then
// swapped in with ONE db transaction; the analysis it replaces is kept as the song's previous analysis (one
// generation, in 'analysis' under `${id}#prev`, described by SongMeta.prevAnalysis). restoreAnalysis(id) swaps the
// two (reversible); a failed or cancelled re-analysis leaves the current analysis untouched.
//
// list() and get() return the LIVE SongMeta objects held by the library (cheap, always current). Treat them as
// read-only: change songs only through the methods. Every change emits 'change' {}.

import { Emitter } from '../core/events.js';
import { loadoutKey } from '../core/weapons.js';
import { db as realDb } from './db.js';
import { readTags as realReadTags } from './id3.js';
import {
  validateAnalysisFile, buildAnalysisFile, analysisFileName, fmtDuration, onsetEnvelope, alignPulses, estimateOffset,
  shiftAnalysis, ANALYSIS_FILE_MAX_BYTES, ALIGN,
} from './analysis-file.js';

/** Base URL of the built-in songs folder (…/songs/), resolved from this module's location. */
const SONGS_BASE = new URL('../../songs/', import.meta.url);

const MAX_BYTES = 80 * 1024 * 1024;
const MAX_SECONDS = 12 * 60;
const TAG_BYTES = 256 * 1024;

const MSG = {
  tooBig: 'ファイルが大きすぎます（80 MB まで）',
  notAudio: '音声ファイルではないようです',
  tooLong: '12 分より長い曲は取りこめません',
  notFound: '曲が見つかりません',
  builtinRemove: '付属の曲は削除できません',
  builtinEdit: '付属の曲は変更できません',
  noAudio: '曲の音声データが見つかりません',
  audioFetch: '曲の音声を読みこめませんでした',
  analysisFetch: '曲の解析データを読みこめませんでした',
  noAnalysis: 'この曲の解析データがありません',
  stillAnalyzing: 'この曲はまだ解析中です',
  decode: 'この音声ファイルは読みこめませんでした',
  analyzer: '解析プログラムを読みこめませんでした',
  analyzeFail: '曲の解析に失敗しました',
  removed: '曲は削除されました',
  noAnalysisFile: '解析ファイルがありません',
  analysisFileBig: '解析ファイルが大きすぎます（5 MB まで）',
  analysisFileRead: '解析ファイルを読みこめませんでした',
  duplicate: 'この曲はすでに入っています',
  cancelled: '解析し直しを中止しました',
  noBackup: 'この曲には前の解析がありません',
  reanalyzing: 'この曲は解析し直しの途中です',
  mismatch: (audio, file) => `解析ファイルと音源の長さが合いません（音源 ${fmtDuration(audio)}／解析 ${fmtDuration(file)}）`,
};

/** 16 hex chars of a 64-bit FNV-1a of a string (fallback content hash). */
function fnv64hex(text) {
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x01000193) ^ (h1 >>> 13);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

/**
 * The song's content hash: the first 16 hex chars of the SHA-256 of the audio file's bytes (stable across imports —
 * it seeds the chart, so the same file always gets the same chart). Without crypto.subtle (an insecure http page)
 * a hash of name + size is used instead (+ duration only when the caller passes it; the library does not, so that a
 * hash made before decoding and one made later from the stored Blob agree).
 * @param {ArrayBuffer} bytes  @param {string} name  @param {number} [duration]
 */
export async function contentHashOf(bytes, name, duration) {
  try {
    const subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (subtle && bytes) {
      const d = new Uint8Array(await subtle.digest('SHA-256', bytes));
      let hex = '';
      for (let i = 0; i < 8; i++) hex += d[i].toString(16).padStart(2, '0');
      return hex;
    }
  } catch (e) { /* fall back */ }
  return fnv64hex(`${String(name || '')}|${bytes ? bytes.byteLength : 0}|${duration > 0 ? Math.round(duration * 10) / 10 : ''}`);
}

/** Is this File an analysis file (.wfa.json / .json)? */
export function isAnalysisFile(file) {
  const name = String((file && file.name) || '').toLowerCase();
  return name.endsWith('.json') || String((file && file.type) || '').toLowerCase() === 'application/json';
}

/** Base name for pairing: lower case, no extension, no trailing '.wfa'. */
function pairKey(name) {
  let b = String(name || '').toLowerCase().trim();
  b = b.replace(/\.json$/, '').replace(/\.wfa$/, '');
  b = b.replace(/\.[a-z0-9]{1,6}$/, '');
  return b.trim();
}

/** The audio.fileName written inside an analysis file, or '' (best effort, never throws). */
async function innerFileName(file) {
  try {
    if (!(file.size <= ANALYSIS_FILE_MAX_BYTES)) return '';
    const j = JSON.parse(await file.text());
    const n = j && j.audio && typeof j.audio.fileName === 'string' ? j.audio.fileName : '';
    return n.split(/[\\/]/).pop().trim();
  } catch (e) { return ''; }
}

/**
 * Pair audio files with analysis files: by audio.fileName inside the analysis file, else by equal base name
 * (case-insensitive, ignoring extensions and a trailing '.wfa'), else — when exactly one of each was given — the two.
 * @param {File[]} files
 * @returns {Promise<{ pairs: {audio: File, analysis: File}[], audioOnly: File[], analysisOnly: File[] }>}
 */
export async function pairFiles(files) {
  const list = Array.from(files || []).filter((f) => f && typeof f.size === 'number');
  const analyses = list.filter(isAnalysisFile);
  const audios = list.filter((f) => !isAnalysisFile(f));
  const inner = await Promise.all(analyses.map(innerFileName));
  const pairs = [];
  const freeAudio = new Set(audios), freeAna = new Set(analyses);
  // 1. by the file name written inside the analysis file
  analyses.forEach((an, i) => {
    if (!inner[i]) return;
    const want = inner[i].toLowerCase();
    const au = audios.find((f) => freeAudio.has(f) && String(f.name).toLowerCase() === want)
      || audios.find((f) => freeAudio.has(f) && pairKey(f.name) === pairKey(want));
    if (au) { pairs.push({ audio: au, analysis: an }); freeAudio.delete(au); freeAna.delete(an); }
  });
  // 2. by equal base name
  for (const an of analyses) {
    if (!freeAna.has(an)) continue;
    const key = pairKey(an.name);
    const au = audios.find((f) => freeAudio.has(f) && pairKey(f.name) === key);
    if (au) { pairs.push({ audio: au, analysis: an }); freeAudio.delete(au); freeAna.delete(an); }
  }
  // 3. exactly one audio and one analysis file given
  if (!pairs.length && audios.length === 1 && analyses.length === 1) {
    pairs.push({ audio: audios[0], analysis: analyses[0] }); freeAudio.clear(); freeAna.clear();
  }
  return { pairs, audioOnly: audios.filter((f) => freeAudio.has(f)), analysisOnly: analyses.filter((f) => freeAna.has(f)) };
}

// File types that are obviously not audio (an empty or unknown type is left to the decoder).
const NON_AUDIO_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'heic', 'avif', 'ico', 'tif', 'tiff',
  'pdf', 'txt', 'md', 'csv', 'json', 'xml', 'html', 'htm', 'js', 'mjs', 'css', 'doc', 'docx', 'xls', 'xlsx', 'ppt',
  'pptx', 'zip', 'rar', '7z', 'gz', 'tar', 'exe', 'apk', 'dmg', 'iso', 'mid', 'midi', 'lrc', 'srt', 'cue', 'm3u', 'pls']);
const OK_NON_AUDIO_TYPES = new Set(['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-matroska',
  'application/ogg', 'application/octet-stream', 'application/x-flac']);

/** @param {string} code @param {string} message @param {*} [cause] */
function makeError(message, code, cause) {
  const e = new Error(message);
  if (code) e.code = code;
  if (cause) e.cause = cause;
  return e;
}

/** Hue 0..359 from a string (FNV-1a). */
function hueOf(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) % 360;
}

function newId() {
  let r = '';
  for (let i = 0; i < 4; i++) r += Math.floor(Math.random() * 36).toString(36);
  return 'u-' + Date.now().toString(36) + '-' + r;
}

/** Title from a file name: no extension, underscores → spaces. */
function titleFromName(name) {
  const base = String(name || '').replace(/\.[^./\\]{1,6}$/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
  return base || '無題';
}

/** Is this File obviously not audio? */
function obviouslyNotAudio(file) {
  const type = String(file.type || '').toLowerCase();
  const m = /\.([a-z0-9]{1,6})$/i.exec(String(file.name || ''));
  const ext = m ? m[1].toLowerCase() : '';
  if (ext && NON_AUDIO_EXT.has(ext)) return true;
  if (!type || type.startsWith('audio/') || OK_NON_AUDIO_TYPES.has(type)) return false;
  return true; // image/*, text/*, other application/* …
}

/** A SongMeta as stored in the db (without the scores, which live in 'scores', and the derived flags). */
function storable(song) {
  const { best, outdated, usingPrevious, reanalyzing, ...rest } = song; // eslint-disable-line no-unused-vars
  return rest;
}

/** Key of a song's previous analysis (the one backup generation) in the 'analysis' store. */
const prevKey = (id) => `${id}#prev`;

/**
 * The version of a stored analysis (null when there is none; 0 when it has no valid version). Every version below
 * ANALYSIS_VERSION counts as outdated (the analyser changes in the same release as version 2, so no version-1
 * analysis is treated as current, whatever fields it has).
 * @param {object | null | undefined} a
 */
export function analysisLevel(a) {
  if (!a || typeof a !== 'object') return null;
  return Number(a.version) || 0;
}

/** Wait for an AbortSignal (never resolves; rejects with code 'cancelled'). */
function aborted(signal) {
  return new Promise((_, reject) => {
    if (!signal) return;
    const fire = () => reject(makeError(MSG.cancelled, 'cancelled'));
    if (signal.aborted) fire(); else signal.addEventListener('abort', fire, { once: true });
  });
}

/** Display numbers of an analysis. */
function infoOf(a) {
  const melody = Array.isArray(a.melody) ? a.melody : [];
  const vocal = melody.filter((n) => n && n.vocal >= 0.5).length;
  return {
    melodyNotes: melody.length,
    vocalRatio: melody.length ? vocal / melody.length : 0,
    onsets: Array.isArray(a.onsets) ? a.onsets.length : 0,
  };
}

/**
 * The song library (built-in + uploaded songs, their audio, analyses and best scores).
 * Events: 'change' {} — the list or any song changed · 'progress' { id, stage: 'saving'|'decoding'|'analyzing'|'done'|'error', p, message?,
 * keep? } (keep: a re-analysis of a ready song, which stays playable) · 'reanalysis' (see reanalysisState()).
 *
 * SongMeta fields kept by the library for uploads: analysisVersion (effective version of the current analysis, null if
 * none), analyzedAt (ms, when the current analysis was made; absent for analyses older than this field),
 * prevAnalysis? { version, analyzedAt, source, analyzerName?, bpm, info } (the kept previous analysis). Derived (not
 * stored): outdated (an older version than ANALYSIS_VERSION, unless the owner went back to it after trying the current
 * version), usingPrevious (the kept one is the newer of the two), reanalyzing (a re-analysis of it is running).
 */
export class Library extends Emitter {
  /**
   * @param {{
   *   audio: { decode(data: ArrayBuffer): Promise<AudioBuffer> },
   *   analyze?: (audioBuffer: AudioBuffer, onProgress?: (p: number, stage?: string) => void) => Promise<import('../core/types.js').Analysis>,
   *   db?: typeof realDb,
   *   readTags?: (bytes: Uint8Array) => { title?: string, artist?: string },
   *   analysisVersion?: number,
   * }} opts  analyze defaults to analyzeAudioBuffer (js/analysis/client.js, loaded on first use); db / readTags default
   *          to the real modules; analysisVersion defaults to ANALYSIS_VERSION of js/analysis/analyze.js (1 if absent).
   */
  constructor(opts = {}) {
    super();
    this.audio = opts.audio;
    this._analyzeOpt = opts.analyze || null;
    this._analyzePromise = null;
    this._db = opts.db || realDb;
    this._readTags = opts.readTags || realReadTags;
    this._versionOpt = typeof opts.analysisVersion === 'number' ? opts.analysisVersion : null;
    /** Current ANALYSIS_VERSION (known after init()). */
    this.analysisVersion = this._versionOpt != null ? this._versionOpt : 1;
    /** @type {Map<string, import('../core/types.js').SongMeta>} */
    this._songs = new Map();
    /** @type {Map<string, {file: string, analysis: string}>} built-in id → paths relative to songs/ */
    this._builtinFiles = new Map();
    /** @type {Map<string, Promise<object>>} built-in analysis cache */
    this._analysisCache = new Map();
    /** @type {Map<string, string>} upload id → object URL */
    this._urls = new Map();
    /** in-memory scores when the db is unavailable */
    this._memScores = new Map();
    /** null = ok; otherwise the Error that makes the db unusable */
    this._dbError = null;
    this._initPromise = null;
    this._queue = Promise.resolve();
    this._queuedIds = new Set();
    /** analysis jobs wait while held (a game run) */
    this._held = false;
    /** @type {(() => void)[]} */
    this._holdWaiters = [];
    /** the running reanalyzeAll(), or null */
    this._bulk = null;
    /** summary of the last finished reanalyzeAll(), or null */
    this._lastBulk = null;
    /** an abandoned (cancelled) analysis still running: the queue waits for it */
    this._drain = null;
  }

  // ------------------------------------------------------------------------------------------------------------
  // hold (no analysis starts during a game run)
  // ------------------------------------------------------------------------------------------------------------

  /** Hold (true) or release (false) analysis jobs: a held library starts no decode / analysis; a running one finishes. */
  setHold(on) {
    this._held = !!on;
    if (!this._held) { const w = this._holdWaiters; this._holdWaiters = []; for (const f of w) f(); }
  }

  get held() { return this._held; }

  _whenFree() {
    if (!this._held) return Promise.resolve();
    return new Promise((resolve) => this._holdWaiters.push(resolve));
  }

  // ------------------------------------------------------------------------------------------------------------
  // init / list
  // ------------------------------------------------------------------------------------------------------------

  /** Load built-in songs (songs/index.json) and uploaded songs (db); start background re-analysis. Idempotent. */
  init() {
    if (!this._initPromise) this._initPromise = this._init();
    return this._initPromise;
  }

  async _init() {
    const [, , version] = await Promise.all([this._loadBuiltins(), this._loadUploads(), this._loadVersion()]);
    this.analysisVersion = version;
    await this._loadScores();
    await this._loadTiming();
    // analyse interrupted uploads and uploads without an analysis, one at a time, after init resolves. An upload
    // whose analysis is merely older than ANALYSIS_VERSION is only marked (outdated): re-analysing it is the owner's call.
    const pending = [];
    for (const song of this._songs.values()) {
      if (song.source !== 'user') continue;
      const v = song._analysisVersion; delete song._analysisVersion;
      song.analysisVersion = v;
      this._derive(song);
      if (song.status === 'error') continue;
      // an analysis from a file is kept as it is (only an interrupted switch to the device's analysis resumes)
      if (song.analysisSource === 'file' && song.status !== 'analyzing') continue;
      if (song.status === 'analyzing' || v == null) pending.push(song.id);
    }
    // only now: listeners (the page's banner and 「旧い解析」 marks) must see analysisVersion / outdated on this first change
    this.emit('change', {});
    // content hashes of uploads stored before they existed: in the background, one at a time (on the import queue)
    const unhashed = [...this._songs.values()].filter((s) => s.source === 'user' && !s.contentHash).map((s) => s.id);
    if (unhashed.length) setTimeout(() => { this._queue = this._queue.then(() => this._hashMissing(unhashed)).catch(() => {}); }, 0);
    if (pending.length) {
      setTimeout(() => {
        for (const id of pending) {
          const s = this._songs.get(id);
          if (!s || this._queuedIds.has(id)) continue;
          if (s.status !== 'analyzing') { s.status = 'analyzing'; delete s.error; }
          this._enqueue(id, null).catch(() => { /* becomes the song's 'error' status */ });
        }
        this.emit('change', {});
      }, 0);
    }
  }

  async _hashMissing(ids) {
    for (const id of ids) {
      const song = this._songs.get(id);
      if (!song || song.contentHash) continue;
      try {
        const blob = await this._getBlob(id);
        const h = await contentHashOf(await blob.arrayBuffer(), song.fileName || song.title);
        if (this._songs.get(id) !== song) continue;
        await this._patchSong(song, (r) => { r.contentHash = h; });
        song.contentHash = h;
        this.emit('change', {});
      } catch (e) { /* no audio: leave it */ }
    }
  }

  /** A stored upload with this content hash (not in error), or null. */
  _byHash(hash, exceptId) {
    for (const s of this._songs.values()) if (s.source === 'user' && s.contentHash === hash && s.id !== exceptId && s.status !== 'error') return s;
    return null;
  }

  async _loadVersion() {
    if (this._versionOpt != null) return this._versionOpt;
    try {
      const m = await import('../analysis/analyze.js');
      return typeof m.ANALYSIS_VERSION === 'number' ? m.ANALYSIS_VERSION : 1;
    } catch (e) { return 1; }
  }

  async _loadBuiltins() {
    let index = [];
    try {
      const res = await fetch(new URL('index.json', SONGS_BASE));
      if (res.ok) {
        const j = await res.json();
        if (Array.isArray(j)) index = j;
        else if (j && Array.isArray(j.songs)) index = j.songs;
      }
    } catch (e) { index = []; }
    index.forEach((e, i) => {
      if (!e || typeof e.id !== 'string' || !e.id || typeof e.file !== 'string') return;
      if (this._songs.has(e.id)) return;
      this._builtinFiles.set(e.id, { file: e.file, analysis: typeof e.analysis === 'string' ? e.analysis : '' });
      this._songs.set(e.id, {
        id: e.id, title: String(e.title || e.id), artist: String(e.artist || ''), genre: e.genre ? String(e.genre) : '',
        source: 'builtin', duration: Number(e.duration) || 0, bpm: Number(e.bpm) || 0, env: e.env || undefined,
        hue: Number.isFinite(e.hue) ? e.hue : hueOf(String(e.title || e.id)), status: 'ready', addedAt: i, best: {},
      });
    });
  }

  async _loadUploads() {
    let metas;
    try { metas = await this._db.getAll('songs'); } catch (e) {
      this._dbError = e && e.code === 'unavailable' ? e : makeError((e && e.message) || 'このブラウザでは曲を保存できません', 'unavailable', e);
      console.warn('[library] storage unavailable:', e && e.message);
      return;
    }
    await Promise.all(metas.map(async (m) => {
      if (!m || typeof m.id !== 'string' || this._songs.has(m.id)) return;
      const song = { ...m, source: 'user', best: {} };
      song.title = String(song.title || '無題'); song.artist = String(song.artist || '');
      if (!['ready', 'analyzing', 'error'].includes(song.status)) song.status = 'analyzing';
      try {
        const a = await this._db.get('analysis', m.id);
        song._analysisVersion = analysisLevel(a);
      } catch (e) { song._analysisVersion = null; }
      this._songs.set(song.id, song);
    }));
  }

  async _loadScores() {
    if (this._dbError) return;
    let keys = [];
    try { keys = await this._db.keys('scores'); } catch (e) { return; }
    await Promise.all(keys.map(async (k) => {
      const i = String(k).lastIndexOf('|');
      if (i < 0) return;
      const song = this._songs.get(String(k).slice(0, i));
      if (!song) return;
      try {
        const b = await this._db.get('scores', k);
        if (b && typeof b === 'object') song.best[String(k).slice(i + 1)] = b;
      } catch (e) { /* ignore */ }
    }));
  }

  /** Built-in songs in index order, then uploads newest first. Live objects: do not mutate. */
  list() {
    const builtin = [], user = [];
    for (const s of this._songs.values()) (s.source === 'builtin' ? builtin : user).push(s);
    builtin.sort((a, b) => a.addedAt - b.addedAt);
    user.sort((a, b) => (b.addedAt - a.addedAt) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
    return builtin.concat(user);
  }

  /** The live SongMeta of a song, or null. */
  get(id) { return this._songs.get(id) || null; }

  _need(id) {
    const s = this._songs.get(id);
    if (!s) throw makeError(MSG.notFound, 'notfound');
    return s;
  }

  // ------------------------------------------------------------------------------------------------------------
  // audio / analysis access
  // ------------------------------------------------------------------------------------------------------------

  /** The song file's bytes (fetch for built-in songs, the stored Blob for uploads). */
  async getAudioData(id) {
    await this.init();
    const song = this._need(id);
    if (song.source === 'builtin') {
      let res;
      try { res = await fetch(this._builtinUrl(id, 'file')); } catch (e) { throw makeError(MSG.audioFetch, 'fetch', e); }
      if (!res.ok) throw makeError(MSG.audioFetch, 'fetch');
      return res.arrayBuffer();
    }
    const blob = await this._getBlob(id);
    return blob.arrayBuffer();
  }

  /** A URL an <audio> element can play: the file URL (built-in) or a cached object URL (uploads; revoked on remove). */
  async getAudioUrl(id) {
    await this.init();
    const song = this._need(id);
    if (song.source === 'builtin') return this._builtinUrl(id, 'file');
    const cached = this._urls.get(id);
    if (cached) return cached;
    const blob = await this._getBlob(id);
    if (this._urls.has(id)) return this._urls.get(id); // raced with another call
    if (!this._songs.has(id)) throw makeError(MSG.removed, 'removed');
    const url = URL.createObjectURL(blob);
    this._urls.set(id, url);
    return url;
  }

  /** The song's Analysis (built-in: fetched JSON, cached in memory; uploads: from the db). */
  async getAnalysis(id) {
    await this.init();
    const song = this._need(id);
    if (song.source === 'builtin') {
      let p = this._analysisCache.get(id);
      if (!p) {
        p = (async () => {
          const paths = this._builtinFiles.get(id);
          if (!paths || !paths.analysis) throw makeError(MSG.noAnalysis, 'noanalysis');
          let res;
          try { res = await fetch(this._builtinUrl(id, 'analysis')); } catch (e) { throw makeError(MSG.analysisFetch, 'fetch', e); }
          if (!res.ok) throw makeError(MSG.analysisFetch, 'fetch');
          let a;
          try { a = await res.json(); } catch (e) { throw makeError(MSG.analysisFetch, 'parse', e); }
          this._checkBuiltinTiming(id, a);
          return a;
        })();
        this._analysisCache.set(id, p);
        p.catch(() => { if (this._analysisCache.get(id) === p) this._analysisCache.delete(id); });
      }
      return p;
    }
    if (this._dbError) throw this._dbError;
    const a = await this._db.get('analysis', id);
    if (!a) throw makeError(song.status === 'analyzing' ? MSG.stillAnalyzing : MSG.noAnalysis, 'noanalysis');
    return a;
  }

  _builtinUrl(id, which) {
    const p = this._builtinFiles.get(id);
    return new URL(p[which], SONGS_BASE).href;
  }

  async _getBlob(id) {
    if (this._dbError) throw this._dbError;
    const blob = await this._db.get('audio', id);
    if (!blob || typeof blob.arrayBuffer !== 'function') throw makeError(MSG.noAudio, 'noaudio');
    return blob;
  }

  // ------------------------------------------------------------------------------------------------------------
  // import / analysis pipeline
  // ------------------------------------------------------------------------------------------------------------

  /**
   * Import an audio file: save it, decode it, analyse it. The song is listed at once ('analyzing').
   * Resolves with the SongMeta when it is 'ready'; rejects with a Japanese message on failure.
   * @param {File} file
   */
  async importFile(file) {
    await this.init();
    if (!file || typeof file.size !== 'number') throw makeError(MSG.notAudio, 'type');
    if (file.size > MAX_BYTES) throw makeError(MSG.tooBig, 'size');
    if (obviouslyNotAudio(file)) throw makeError(MSG.notAudio, 'type');
    if (this._dbError) throw this._dbError;

    let tags = {};
    try {
      const head = new Uint8Array(await file.slice(0, TAG_BYTES).arrayBuffer());
      tags = this._readTags(head) || {};
    } catch (e) { tags = {}; }
    const title = (typeof tags.title === 'string' && tags.title.trim()) || titleFromName(file.name);
    const artist = (typeof tags.artist === 'string' && tags.artist.trim()) || '';
    let contentHash;
    try { contentHash = await contentHashOf(await file.arrayBuffer(), file.name); } catch (e) { throw makeError(MSG.decode, 'read', e); }
    // the same file again: no second copy (no await between this check and listing the new song)
    const dup = this._byHash(contentHash);
    if (dup) return { ...dup, best: { ...dup.best }, duplicate: true, message: MSG.duplicate };
    const id = newId();
    const song = {
      id, title, artist, source: 'user', duration: 0, bpm: 0, hue: hueOf(title), status: 'analyzing',
      addedAt: Date.now(), best: {}, analysisSource: 'device', fileName: String(file.name || ''), bytes: file.size, contentHash,
    };
    this._songs.set(id, song);
    this.emit('change', {});
    try {
      await this._putSong(song);
      await this._db.put('audio', file, id);
      if (!this._songs.has(id)) { await this._db.delete('audio', id).catch(() => {}); throw makeError(MSG.removed, 'removed'); }
    } catch (e) {
      await this._discard(id);
      this.emit('progress', { id, stage: 'error', p: 0, message: e.message });
      throw e;
    }
    this.emit('progress', { id, stage: 'saving', p: 1 });
    await this._enqueue(id, file);
    return song;
  }

  /**
   * Import an audio file together with its analysis file (.wfa.json, made elsewhere): nothing is analysed here.
   * The analysis file is checked strictly; the audio is decoded once to learn its length (must match the file's
   * within 1 s) and to auto-align a constant offset of the file's drum hits. The song is listed only when 'ready'.
   * Rejects with a Japanese message (error.problems: all problems of the file) and stores nothing on failure.
   * @param {File} audioFile
   * @param {File | object} analysisFile  the .wfa.json File, or its parsed contents
   * @returns {Promise<import('../core/types.js').SongMeta>}
   */
  async importWithAnalysis(audioFile, analysisFile) {
    await this.init();
    if (!audioFile || typeof audioFile.size !== 'number') throw makeError(MSG.notAudio, 'type');
    if (audioFile.size > MAX_BYTES) throw makeError(MSG.tooBig, 'size');
    if (obviouslyNotAudio(audioFile)) throw makeError(MSG.notAudio, 'type');
    if (!analysisFile) throw makeError(MSG.noAnalysisFile, 'analysisfile');
    let parsed = analysisFile;
    if (typeof analysisFile.text === 'function' && typeof analysisFile.size === 'number') {
      if (analysisFile.size > ANALYSIS_FILE_MAX_BYTES) throw makeError(MSG.analysisFileBig, 'analysisfile');
      try { parsed = await analysisFile.text(); } catch (e) { throw makeError(MSG.analysisFileRead, 'analysisfile', e); }
    }
    const v = validateAnalysisFile(parsed);
    if (!v.ok) {
      const e = makeError(v.problems[0] || MSG.analysisFileRead, 'analysisfile');
      e.problems = v.problems.slice();
      throw e;
    }
    if (this._dbError) throw this._dbError;

    let tags = {};
    try { tags = this._readTags(new Uint8Array(await audioFile.slice(0, TAG_BYTES).arrayBuffer())) || {}; } catch (e) { tags = {}; }
    const title = v.title || (typeof tags.title === 'string' && tags.title.trim()) || titleFromName(audioFile.name);
    const artist = v.artist || (typeof tags.artist === 'string' && tags.artist.trim()) || '';
    const id = newId();
    this._queuedIds.add(id);
    const job = this._queue.then(() => this._importWithAnalysis(id, audioFile, v, title, artist));
    this._queue = job.catch(() => {});
    return job.finally(() => this._queuedIds.delete(id));
  }

  async _importWithAnalysis(id, file, v, title, artist) {
    const progress = (stage, p, message) => {
      const ev = { id, stage, p };
      if (message !== undefined) ev.message = message;
      this.emit('progress', ev);
    };
    let stored = false;
    let existing = null;
    try {
      progress('saving', 0);
      let data = await file.arrayBuffer();
      const contentHash = await contentHashOf(data, file.name);
      // the same audio is already in the library: replace its analysis with the file's (keeps id, title, scores)
      existing = this._byHash(contentHash);
      if (!existing) { await this._db.put('audio', file, id); stored = true; }
      progress('saving', 1);
      progress('decoding', 0);
      let buffer;
      try { buffer = await this.audio.decode(data); data = null; } catch (e) {
        throw makeError((e && e.message) || MSG.decode, 'decode', e);
      }
      if (!buffer || !(buffer.duration > 0)) throw makeError(MSG.decode, 'decode');
      const duration = buffer.duration;
      if (duration > MAX_SECONDS) throw makeError(MSG.tooLong, 'length');
      if (Math.abs(duration - v.audio.duration) > 1.0) throw makeError(MSG.mismatch(duration, v.audio.duration), 'mismatch');
      let analysis = v.analysis;
      let alignedMs = 0;
      try {
        const chs = [];
        for (let c = 0; c < Math.min(2, buffer.numberOfChannels || 1); c++) chs.push(buffer.getChannelData(c));
        const env = onsetEnvelope(chs, buffer.sampleRate, ALIGN.seconds);
        const r = estimateOffset(env, alignPulses(analysis, ALIGN.seconds));
        if (r.clear && Math.abs(r.lag) >= ALIGN.minLag) {
          analysis = shiftAnalysis(analysis, r.lag);
          alignedMs = Math.round(r.lag * 1000);
        }
      } catch (e) { /* alignment is best effort */ }
      buffer = null;
      progress('decoding', 1);
      if (existing) {
        const ex = existing;
        if (this._songs.get(ex.id) !== ex) throw makeError(MSG.removed, 'removed');
        if (ex.reanalyzing || this._queuedIds.has(ex.id)) throw makeError(MSG.reanalyzing, 'busy');
        await this._commit(ex, analysis, {
          version: analysisLevel(analysis), analyzedAt: Date.now(), source: 'file', analyzerName: v.analyzerName || '',
          bpm: Math.round((Number(analysis.bpm) || 0) * 10) / 10, info: { ...infoOf(analysis), ...(alignedMs ? { alignedMs } : {}) },
        }, { duration });
        progress('done', 1);
        this.emit('change', {});
        return { ...ex, best: { ...ex.best }, replaced: true };
      }
      await this._db.put('analysis', analysis, id);
      const song = {
        id, title: String(title).slice(0, 200), artist: String(artist).slice(0, 200), source: 'user', duration,
        bpm: Math.round((Number(analysis.bpm) || 0) * 10) / 10, hue: hueOf(title), status: 'ready', addedAt: Date.now(), best: {},
        analysisSource: 'file', analyzerName: v.analyzerName || '', fileName: String(file.name || ''), bytes: file.size,
        info: { ...infoOf(analysis), ...(alignedMs ? { alignedMs } : {}) }, contentHash,
        analysisVersion: analysisLevel(analysis), analyzedAt: Date.now(),
      };
      this._derive(song);
      this._songs.set(id, song);
      await this._putSong(song);
      progress('done', 1);
      this.emit('change', {});
      return song;
    } catch (e) {
      const err = e instanceof Error ? e : makeError(MSG.decode, 'decode', e);
      if (this._songs.has(id)) this._songs.delete(id);
      if (stored) for (const s of ['songs', 'audio', 'analysis']) { try { await this._db.delete(s, id); } catch (e2) { /* ignore */ } }
      progress('error', 0, err.message);
      this.emit('change', {});
      throw err;
    }
  }

  /**
   * The analysis file (.wfa.json) of any song (uploads and built-in songs).
   * @returns {Promise<{ fileName: string, blob: Blob }>}
   */
  async exportAnalysis(id) {
    await this.init();
    const song = this._need(id);
    const analysis = await this.getAnalysis(id);
    const paths = this._builtinFiles.get(id);
    const fileName = song.source === 'builtin' ? (paths && paths.file ? paths.file.split('/').pop() : '') : (song.fileName || '');
    const file = buildAnalysisFile({
      analysis, title: song.title, artist: song.artist,
      audio: { fileName, bytes: song.source === 'builtin' ? 0 : song.bytes, duration: song.duration || analysis.duration },
      analyzer: { name: song.analysisSource === 'file' && song.analyzerName ? song.analyzerName : 'waveforge-dsp', version: String(analysis.version || 1) },
    });
    return { fileName: analysisFileName(song.title), blob: new Blob([JSON.stringify(file)], { type: 'application/json' }) };
  }

  /** See pairFiles() (module function). */
  pairFiles(files) { return pairFiles(files); }

  /**
   * Decode and analyse an uploaded song again from its stored file. A 'ready' song stays ready and playable with its
   * current analysis until the new one is complete; the replaced analysis is kept as its previous one. A song without
   * a usable analysis (error, interrupted) goes through the import pipeline ('analyzing').
   * @param {string} id @param {{ signal?: AbortSignal }} [opts]  aborting leaves the current analysis untouched
   */
  async reanalyze(id, opts = {}) {
    await this.init();
    const song = this._need(id);
    if (song.source !== 'user') throw makeError(MSG.builtinEdit, 'builtin');
    if (this._dbError) throw this._dbError;
    if (this._queuedIds.has(id)) throw makeError(MSG.stillAnalyzing, 'busy');
    if (song.status === 'ready' && song.analysisVersion != null) return this._enqueueSafe(id, opts.signal);
    song.status = 'analyzing'; delete song.error;
    this.emit('change', {});
    try { await this._patchSong(song, (r) => { r.status = 'analyzing'; delete r.error; }); } catch (e) { /* the pipeline saves again */ }
    await this._enqueue(id, null);
  }

  /** Queue the decode + analysis of a song (one at a time). source: the File (import) or null (stored Blob). */
  _enqueue(id, source) {
    this._queuedIds.add(id);
    const job = this._queue.then(() => this._process(id, source));
    this._queue = job.catch(() => {});
    return job.finally(() => this._queuedIds.delete(id));
  }

  async _getAnalyze() {
    if (this._analyzeOpt) return this._analyzeOpt;
    if (!this._analyzePromise) {
      this._analyzePromise = import('../analysis/client.js').then((m) => {
        if (typeof m.analyzeAudioBuffer !== 'function') throw new Error('analyzeAudioBuffer missing');
        return m.analyzeAudioBuffer;
      });
      this._analyzePromise.catch(() => { this._analyzePromise = null; });
    }
    try { return await this._analyzePromise; } catch (e) { throw makeError(MSG.analyzer, 'analyzer', e); }
  }

  async _process(id, source) {
    const progress = (stage, p, message) => {
      const ev = { id, stage, p };
      if (message !== undefined) ev.message = message;
      this.emit('progress', ev);
    };
    const alive = () => {
      if (!this._songs.has(id)) throw makeError(MSG.removed, 'removed');
      return this._songs.get(id);
    };
    // a fresh import (source: the File) is forgotten again on a quota error; a stored song (retry of an error, an
    // interrupted analysis) is the owner's data — audio, analyses, scores — and is never deleted for lack of space
    const fresh = !!source;
    try {
      let song = alive();
      if (song.status !== 'analyzing') { song.status = 'analyzing'; delete song.error; this.emit('change', {}); }
      await this._whenFree();
      song = alive();
      progress('decoding', 0);
      let data = source ? await source.arrayBuffer() : await (await this._getBlob(id)).arrayBuffer();
      source = null;
      alive();
      let buffer;
      try { buffer = await this.audio.decode(data); } catch (e) {
        throw makeError((e && e.message) || MSG.decode, 'decode', e);
      }
      data = null;
      if (!buffer || !(buffer.duration > 0)) throw makeError(MSG.decode, 'decode');
      const duration = buffer.duration;
      if (duration > MAX_SECONDS) { buffer = null; throw makeError(MSG.tooLong, 'length'); }
      progress('decoding', 1);
      song = alive();
      song.duration = duration;
      const analyze = await this._getAnalyze();
      progress('analyzing', 0);
      let analysis;
      try {
        let last = -1;
        analysis = await analyze(buffer, (p) => {
          const q = Math.max(0, Math.min(1, Number(p) || 0));
          if (q - last >= 0.005 || q === 1) { last = q; progress('analyzing', q); }
        });
      } catch (e) {
        throw makeError((e && e.message) ? `${MSG.analyzeFail}（${e.message}）` : MSG.analyzeFail, 'analyze', e);
      } finally {
        buffer = null; // let the decoded PCM (≈ 100 MB for a long song) be collected
      }
      if (!analysis || typeof analysis !== 'object' || !Array.isArray(analysis.beats)) throw makeError(MSG.analyzeFail, 'analyze');
      song = alive();
      // an analysis already stored (e.g. a re-analysis interrupted by a reload) is kept as the previous one
      await this._commit(song, analysis, this._deviceDesc(analysis), {
        duration: Number(analysis.duration) > 0 && !(song.duration > 0) ? Number(analysis.duration) : undefined,
      });
      alive();
      progress('done', 1);
      this.emit('change', {});
      return song;
    } catch (e) {
      const err = e instanceof Error ? e : makeError(MSG.analyzeFail, 'analyze', e);
      if (err.code === 'removed') { progress('error', 0, err.message); throw err; }
      if (err.code === 'quota' && fresh) {
        await this._discard(id);
        progress('error', 0, err.message);
        throw err;
      }
      const song = this._songs.get(id);
      if (song) {
        song.status = 'error';
        song.error = err.message;
        try { await this._patchSong(song, (r) => { r.status = 'error'; r.error = err.message; }); } catch (e2) { /* keep it in memory */ }
      }
      progress('error', 0, err.message);
      this.emit('change', {});
      throw err;
    }
  }

  /** Descriptor of an analysis just made on this device. */
  _deviceDesc(analysis) {
    return { version: analysisLevel(analysis), analyzedAt: Date.now(), source: 'device', bpm: Math.round((Number(analysis.bpm) || 0) * 10) / 10, info: infoOf(analysis) };
  }

  /** Descriptor of a song's current analysis (from its meta). */
  _currentDesc(song) {
    const d = { version: song.analysisVersion == null ? null : song.analysisVersion, analyzedAt: Number(song.analyzedAt) || 0,
      source: song.analysisSource === 'file' ? 'file' : 'device', bpm: Number(song.bpm) || 0 };
    if (song.analyzerName) d.analyzerName = song.analyzerName;
    if (song.info) d.info = song.info;
    if (song.timingOffsetMs) d.timingOffsetMs = song.timingOffsetMs;   // the learned timing offset follows its analysis
    return d;
  }

  /** Set the analysis fields of a song from a descriptor (in place). */
  static _applyDesc(song, d) {
    song.analysisVersion = d.version == null ? null : d.version;
    if (d.analyzedAt) song.analyzedAt = d.analyzedAt; else delete song.analyzedAt;
    song.analysisSource = d.source === 'file' ? 'file' : 'device';
    if (d.source === 'file') song.analyzerName = d.analyzerName || ''; else delete song.analyzerName;
    song.bpm = Number(d.bpm) || 0;
    if (d.info) song.info = d.info; else delete song.info;
    if (Number(d.timingOffsetMs)) song.timingOffsetMs = Number(d.timingOffsetMs); else delete song.timingOffsetMs;   // a fresh analysis starts at 0
  }

  /** Recompute the derived flags of a song (outdated, usingPrevious). */
  _derive(song) {
    if (song.source !== 'user') return song;
    const prev = song.prevAnalysis && typeof song.prevAnalysis === 'object' ? song.prevAnalysis : null;
    song.usingPrevious = !!prev && (Number(prev.analyzedAt) || 0) > (Number(song.analyzedAt) || 0);
    // went back to the older analysis after trying the current version: their choice, not "outdated"
    const chose = song.usingPrevious && Number(prev.version) >= this.analysisVersion;
    song.outdated = song.status === 'ready' && song.analysisSource !== 'file' && song.analysisVersion != null
      && song.analysisVersion < this.analysisVersion && !chose;
    return song;
  }

  /**
   * Make `analysis` the song's current analysis; the one it replaces (if any is stored) becomes the previous one.
   * One db transaction for both analyses and the meta; the in-memory song changes only after it succeeded.
   * @param {object} song  live SongMeta @param {object} analysis @param {object} desc  (_deviceDesc / file)
   * @param {{ duration?: number }} [extra]
   */
  async _commit(song, analysis, desc, extra = {}) {
    const id = song.id;
    // a failed read must not pass for "no analysis stored": the current one would be overwritten without a backup
    const old = await this._db.get('analysis', id);
    const hasOld = !!old && typeof old === 'object';
    const duration = extra.duration > 0 ? extra.duration : song.duration;
    // the meta is merged into the STORED record (in the same transaction): this owns the analysis description,
    // duration and status, never the name or anything another tab may have written meanwhile
    let written;
    const ops = [];
    if (hasOld) ops.push({ store: 'analysis', value: old, key: prevKey(id) });
    ops.push({ store: 'analysis', value: analysis, key: id }, { store: 'songs', key: id, update: (stored) => {
      const next = Library._baseOf(stored, song);
      if (hasOld) {
        const pd = this._currentDesc(next);   // describes the analysis stored now (from the stored meta)
        pd.version = analysisLevel(old);
        next.prevAnalysis = pd;
      }
      Library._applyDesc(next, desc);
      if (duration > 0) next.duration = duration;
      next.status = 'ready'; delete next.error;
      return (written = storable(next));
    } });
    await this._write(ops);
    if (this._songs.get(id) !== song) {
      // removed meanwhile: no resurrection
      for (const [st, k] of [['songs', id], ['analysis', id], ['analysis', prevKey(id)]]) await this._db.delete(st, k).catch(() => {});
      throw makeError(MSG.removed, 'removed');
    }
    this._adopt(song, written, true);
  }

  /** The record an update starts from: the stored one (a copy), or the in-memory song when none is stored yet. */
  static _baseOf(stored, song) {
    return stored && typeof stored === 'object' ? { ...stored } : storable(song);
  }

  /**
   * Refresh the in-memory song from the record just written (it may carry what another tab wrote). Kept from memory:
   * best (lives in 'scores'), reanalyzing; unless full (the write owned the analysis state): status / error (an
   * analysis may be running in this tab) and analysisVersion when the record has none (older records: it was read
   * from the analysis itself at init).
   */
  _adopt(song, rec, full = false) {
    if (!rec || typeof rec !== 'object') return;
    const keep = full ? ['best', 'reanalyzing'] : ['best', 'reanalyzing', 'status', 'error'];
    if (!full && typeof rec.analysisVersion !== 'number') keep.push('analysisVersion');
    const saved = {};
    for (const k of keep) if (k in song) saved[k] = song[k];
    for (const k of Object.keys(song)) if (!(k in rec)) delete song[k];
    Object.assign(song, rec);
    for (const k of keep) { if (k in saved) song[k] = saved[k]; else delete song[k]; }
    song.source = 'user';
    this._derive(song);
  }

  /**
   * Change only the fields an action owns: mutate(record) runs on the STORED record inside one transaction (read,
   * change, write), then the in-memory song is refreshed from what was written. A song removed meanwhile in this tab
   * is deleted again (no resurrection).
   * @param {object} song  live SongMeta @param {(rec: object) => void} mutate
   */
  async _patchSong(song, mutate) {
    const id = song.id;
    let written;
    await this._write([{ store: 'songs', key: id, update: (stored) => {
      const rec = Library._baseOf(stored, song);
      mutate(rec);
      return (written = storable(rec));
    } }]);
    if (this._songs.get(id) !== song) { await this._db.delete('songs', id).catch(() => {}); return; }
    this._adopt(song, written);
  }

  /** Several writes in one transaction (db.batch); in order, backup first, with a db that has no batch(). */
  async _write(ops) {
    let list = ops;
    if (typeof this._db.update !== 'function' && ops.some((o) => typeof o.update === 'function')) {
      // a db without read-modify-write ops (a test double): read first, then write (not atomic across the read)
      list = [];
      for (const o of ops) {
        if (typeof o.update !== 'function') { list.push(o); continue; }
        const v = o.update(await this._db.get(o.store, o.key));
        if (v !== undefined) list.push(o.store === 'songs' ? { store: o.store, value: v } : { store: o.store, value: v, key: o.key });
      }
    }
    if (typeof this._db.batch === 'function') { await this._db.batch(list); return; }
    for (const o of list) {
      if ('delete' in o) await this._db.delete(o.store, o.delete);
      else if (o.key === undefined) await this._db.put(o.store, o.value);
      else await this._db.put(o.store, o.value, o.key);
    }
  }

  /** Queue a safe re-analysis of a ready song (see reanalyze). */
  _enqueueSafe(id, signal) {
    this._queuedIds.add(id);
    const job = this._queue.then(() => this._reanalyzeReady(id, signal));
    this._queue = job.catch(() => {}).then(() => { const d = this._drain; this._drain = null; return d; });
    return job.finally(() => this._queuedIds.delete(id));
  }

  /** Re-analyse a ready song while it stays playable; swap atomically at the end; failure / cancel changes nothing. */
  async _reanalyzeReady(id, signal) {
    const progress = (stage, p, message) => {
      const ev = { id, stage, p, keep: true };
      if (message !== undefined) ev.message = message;
      this.emit('progress', ev);
    };
    const stop = aborted(signal);
    stop.catch(() => {});
    const step = (p) => Promise.race([p, stop]);
    const alive = () => {
      const s = this._songs.get(id);
      if (!s) throw makeError(MSG.removed, 'removed');
      if (signal && signal.aborted) throw makeError(MSG.cancelled, 'cancelled');
      return s;
    };
    let song = this._songs.get(id);
    try {
      song = alive();
      await step(this._whenFree());
      song = alive();
      song.reanalyzing = true;
      this.emit('change', {});
      progress('decoding', 0);
      let data = await step(this._getBlob(id).then((b) => b.arrayBuffer()));
      alive();
      let buffer;
      try { buffer = await step(this.audio.decode(data)); } catch (e) {
        if (e && e.code === 'cancelled') throw e;
        throw makeError((e && e.message) || MSG.decode, 'decode', e);
      }
      data = null;
      if (!buffer || !(buffer.duration > 0)) throw makeError(MSG.decode, 'decode');
      const duration = buffer.duration;
      progress('decoding', 1);
      const analyze = await this._getAnalyze();
      alive();
      progress('analyzing', 0);
      let analysis;
      try {
        let last = -1;
        // the analyser may ignore the signal: on cancel the caller is answered at once, but the queue (one analysis
        // at a time) waits until the abandoned run has really ended, and its result is thrown away
        const running = analyze(buffer, (p) => {
          if (signal && signal.aborted) return;
          const q = Math.max(0, Math.min(1, Number(p) || 0));
          if (q - last >= 0.005 || q === 1) { last = q; progress('analyzing', q); }
        }, { signal });
        stop.catch(() => { this._drain = Promise.resolve(running).then(() => {}, () => {}); });
        analysis = await step(running);
      } catch (e) {
        if ((e && e.code === 'cancelled') || (signal && signal.aborted)) throw makeError(MSG.cancelled, 'cancelled');
        throw makeError((e && e.message) ? `${MSG.analyzeFail}（${e.message}）` : MSG.analyzeFail, 'analyze', e);
      } finally {
        buffer = null;
      }
      if (!analysis || typeof analysis !== 'object' || !Array.isArray(analysis.beats)) throw makeError(MSG.analyzeFail, 'analyze');
      song = alive();
      await this._commit(song, analysis, this._deviceDesc(analysis), { duration });
      song.reanalyzing = false;
      progress('done', 1);
      this.emit('change', {});
      return song;
    } catch (e) {
      const err = e instanceof Error ? e : makeError(MSG.analyzeFail, 'analyze', e);
      const s = this._songs.get(id);
      if (s) s.reanalyzing = false;
      progress('error', 0, err.message);
      this.emit('change', {});
      throw err;
    }
  }

  /**
   * Re-analyse many uploads, one at a time: only: 'outdated' (default) — those marked outdated; 'all' — every upload
   * analysed on this device. Built-in songs and songs analysed from a file are skipped. Each song stays playable
   * until its new analysis is swapped in; the replaced one is kept (restoreAnalysis / restoreAll). Emits
   * 'reanalysis' (reanalysisState()) as it goes; cancelReanalysis() stops it between or during songs (the song being
   * analysed keeps its current analysis). Calling it while a run is going returns that run.
   * @returns {Promise<{ total: number, done: number, ok: number, failed: number, cancelled: boolean, ids: string[] }>}
   */
  reanalyzeAll({ only = 'outdated' } = {}) {
    if (this._bulk) return this._bulk.promise;
    const run = { only, total: 0, done: 0, ok: 0, failed: 0, cancelled: false, current: null, ids: [], ctrl: new AbortController(), promise: null };
    this._bulk = run;
    run.promise = (async () => {
      try {
        await this.init();
        const ids = this.list().filter((s) => this._canReanalyze(s) && (only === 'all' || s.outdated)).map((s) => s.id);
        run.total = ids.length;
        this._emitBulk();
        for (const id of ids) {
          if (run.cancelled) break;
          const s = this._songs.get(id);
          if (!s || !this._canReanalyze(s) || this._queuedIds.has(id)) { run.done++; this._emitBulk(); continue; }
          run.current = { id, title: s.title };
          this._emitBulk();
          try {
            await this._enqueueSafe(id, run.ctrl.signal);
            run.ok++; run.ids.push(id);
          } catch (e) {
            if (run.cancelled || (e && e.code === 'cancelled')) break;
            run.failed++;
          }
          run.done++;
          run.current = null;
          this._emitBulk();
        }
      } finally {
        run.current = null;
        this._lastBulk = { only, total: run.total, done: run.done, ok: run.ok, failed: run.failed, cancelled: run.cancelled, ids: run.ids.slice() };
        this._bulk = null;
        this._emitBulk();
        this.emit('change', {});
      }
      return { ...this._lastBulk, ids: this._lastBulk.ids.slice() };
    })();
    return run.promise;
  }

  /** Stop a running reanalyzeAll() (between songs, or during one: that song keeps its current analysis). */
  cancelReanalysis() {
    const run = this._bulk;
    if (!run || run.cancelled) return false;
    run.cancelled = true;
    run.ctrl.abort();
    this._emitBulk();
    return true;
  }

  /**
   * The bulk re-analysis: { running, only, total, done, ok, failed, cancelled, current: {id, title} | null } while
   * one runs; else { running: false, last: summary of the last finished run | null }.
   */
  reanalysisState() {
    const r = this._bulk;
    if (!r) return { running: false, last: this._lastBulk ? { ...this._lastBulk, ids: this._lastBulk.ids.slice() } : null };
    return { running: true, only: r.only, total: r.total, done: r.done, ok: r.ok, failed: r.failed, cancelled: r.cancelled, current: r.current ? { ...r.current } : null };
  }

  /** Forget the summary of the last finished run (the page's note was dismissed). */
  clearReanalysisSummary() { this._lastBulk = null; this._emitBulk(); }

  _emitBulk() { this.emit('reanalysis', this.reanalysisState()); }

  /** Can this song be re-analysed in bulk? (uploads analysed on this device, ready, with an analysis) */
  _canReanalyze(s) {
    return !!s && s.source === 'user' && s.analysisSource !== 'file' && s.status === 'ready' && s.analysisVersion != null;
  }

  /** Number of uploads marked outdated. */
  outdatedCount() {
    let n = 0;
    for (const s of this._songs.values()) if (s.outdated) n++;
    return n;
  }

  /**
   * Swap a song's current and previous analysis (reversible: call again to go back). One db transaction.
   * @returns {Promise<import('../core/types.js').SongMeta>}
   */
  async restoreAnalysis(id) {
    await this.init();
    const song = this._need(id);
    if (song.source !== 'user') throw makeError(MSG.builtinEdit, 'builtin');
    if (this._dbError) throw this._dbError;
    if (!song.prevAnalysis) throw makeError(MSG.noBackup, 'nobackup');
    if (song.reanalyzing || this._queuedIds.has(id)) throw makeError(MSG.reanalyzing, 'busy');
    const [prev, cur] = await Promise.all([this._db.get('analysis', prevKey(id)), this._db.get('analysis', id)]);
    if (!prev || typeof prev !== 'object') {
      delete song.prevAnalysis; this._derive(song);
      await this._patchSong(song, (r) => { delete r.prevAnalysis; }).catch(() => {});
      this.emit('change', {});
      throw makeError(MSG.noBackup, 'nobackup');
    }
    if (this._songs.get(id) !== song) throw makeError(MSG.removed, 'removed');
    const hasCur = !!cur && typeof cur === 'object';
    const memPrev = song.prevAnalysis;
    let written;
    const ops = [{ store: 'analysis', value: prev, key: id }];
    ops.push(hasCur ? { store: 'analysis', value: cur, key: prevKey(id) } : { store: 'analysis', delete: prevKey(id) });
    // the meta is merged into the STORED record (same transaction): the swap owns the analysis description only
    ops.push({ store: 'songs', key: id, update: (stored) => {
      const next = Library._baseOf(stored, song);
      const back = { ...(next.prevAnalysis && typeof next.prevAnalysis === 'object' ? next.prevAnalysis : memPrev), version: analysisLevel(prev) };
      if (hasCur) { const cd = this._currentDesc(next); cd.version = analysisLevel(cur); next.prevAnalysis = cd; } else delete next.prevAnalysis;
      Library._applyDesc(next, back);
      next.status = 'ready'; delete next.error;
      return (written = storable(next));
    } });
    await this._write(ops);
    if (this._songs.get(id) !== song) { await this._db.delete('songs', id).catch(() => {}); throw makeError(MSG.removed, 'removed'); }
    this._adopt(song, written, true);
    this.emit('change', {});
    return song;
  }

  /** Put every upload that has a previous analysis and uses the newer one back on its previous one. Resolves with the count. */
  async restoreAll() {
    await this.init();
    let n = 0;
    for (const s of this.list()) {
      if (s.source !== 'user' || !s.prevAnalysis || s.usingPrevious || s.reanalyzing || this._queuedIds.has(s.id)) continue;
      try { await this.restoreAnalysis(s.id); n++; } catch (e) { /* leave that one */ }
    }
    return n;
  }

  /** Forget an upload everywhere (after a quota error). */
  async _discard(id) {
    this._songs.delete(id);
    this._revoke(id);
    for (const [s, k] of [['songs', id], ['audio', id], ['analysis', id], ['analysis', prevKey(id)]]) {
      try { await this._db.delete(s, k); } catch (e) { /* ignore */ }
    }
    this.emit('change', {});
  }

  _revoke(id) {
    const url = this._urls.get(id);
    if (url) { URL.revokeObjectURL(url); this._urls.delete(id); }
  }

  // ------------------------------------------------------------------------------------------------------------
  // edit
  // ------------------------------------------------------------------------------------------------------------

  /** Delete an uploaded song: its meta, audio, analysis and scores (built-in songs cannot be removed). */
  async remove(id) {
    await this.init();
    const song = this._need(id);
    if (song.source !== 'user') throw makeError(MSG.builtinRemove, 'builtin');
    this._songs.delete(id);
    this._revoke(id);
    for (const k of [...this._memScores.keys()]) if (k.startsWith(id + '|')) this._memScores.delete(k);
    this.emit('change', {});
    if (this._dbError) return;
    let scoreKeys = [];
    try { scoreKeys = (await this._db.keys('scores')).filter((k) => String(k).startsWith(id + '|')); } catch (e) { /* ignore */ }
    // every record of the song in ONE transaction: a failure (or a closed tab) leaves the song whole, never half-deleted
    const ops = [['songs', id], ['audio', id], ['analysis', id], ['analysis', prevKey(id)], ...scoreKeys.map((k) => ['scores', k])]
      .map(([store, key]) => ({ store, delete: key }));
    try { await this._write(ops); } catch (e) {
      if (!this._songs.has(id)) { this._songs.set(id, song); this.emit('change', {}); }   // still stored: list it again
      throw e;
    }
  }

  /** Change the title / artist of an uploaded song (empty or missing values are left unchanged; artist may be ''). */
  async rename(id, { title, artist } = {}) {
    await this.init();
    const song = this._need(id);
    if (song.source !== 'user') throw makeError(MSG.builtinEdit, 'builtin');
    if (typeof title === 'string' && title.trim()) song.title = title.trim().slice(0, 200);
    if (typeof artist === 'string') song.artist = artist.trim().slice(0, 200);
    this.emit('change', {});
    if (this._dbError) return;
    const t = song.title, a = song.artist;
    await this._patchSong(song, (r) => { r.title = t; r.artist = a; });   // only the name: nothing else of a stale copy
  }

  /** Store a NEW song's whole meta (import); if it was removed meanwhile, delete the record again (no resurrection).
   * Every later change goes through _patchSong (only the fields that change owns). */
  async _putSong(song) {
    await this._db.put('songs', storable(song));
    if (this._songs.get(song.id) !== song) await this._db.delete('songs', song.id).catch(() => {});
  }

  // ------------------------------------------------------------------------------------------------------------
  // timing offset (js/game/autotiming.js): a song's own correction (ms), learned from play. It belongs to the
  // analysis it was learned with. Uploads: SongMeta.timingOffsetMs (current analysis) and prevAnalysis.timingOffsetMs
  // (the kept one) — _currentDesc / _applyDesc carry it through every commit and swap, a new analysis starts at 0.
  // Built-in songs: 'kv' `timing|<id>` = { offsetMs, fp } where fp fingerprints the built-in analysis file; when the
  // file changes (a regenerated analysis) the offset reads as 0 again.
  // ------------------------------------------------------------------------------------------------------------

  /** The song's own timing offset (ms; 0 when none). */
  timingOffset(id) {
    const s = this._songs.get(id);
    return (s && Number(s.timingOffsetMs)) || 0;
  }

  /** Set the song's own timing offset (ms, rounded; 0 removes it). Resolves when stored (in memory if the db cannot). */
  async setTimingOffset(id, ms) {
    await this.init();
    const song = this._need(id);
    const v = Math.round(Number(ms) || 0);
    if (song.source === 'builtin') {
      let fp = song._timingFp || '';
      try { fp = Library._analysisFp(await this.getAnalysis(id)); } catch (e) { /* keep the known one */ }
      if (v) song.timingOffsetMs = v; else delete song.timingOffsetMs;
      song._timingFp = fp;
      if (!this._dbError) await this._db.put('kv', { offsetMs: v, fp }, `timing|${id}`).catch(() => {});
    } else {
      if (v) song.timingOffsetMs = v; else delete song.timingOffsetMs;
      if (!this._dbError) await this._patchSong(song, (r) => { if (v) r.timingOffsetMs = v; else delete r.timingOffsetMs; }).catch(() => {});
    }
    this.emit('change', {});
    return v;
  }

  /**
   * Map every stored timing offset through fn (the global offset moved: js/game/autotiming.js shiftForGlobal), the
   * kept previous analyses' too. Resolves with the number of songs changed.
   * @param {(ms: number) => number} fn
   */
  async mapTimingOffsets(fn) {
    await this.init();
    let n = 0;
    for (const song of [...this._songs.values()]) {
      const cur = Number(song.timingOffsetMs) || 0;
      const prev = song.prevAnalysis && Number(song.prevAnalysis.timingOffsetMs) || 0;
      const nc = Math.round(fn(cur)), np = Math.round(fn(prev));
      if (nc === cur && np === prev) continue;
      n++;
      if (song.source === 'builtin') { await this.setTimingOffset(song.id, nc); continue; }
      // fn maps the offsets as stored (another tab may have changed them); in memory only when the db cannot
      const map = (r) => {
        const c = Number(r.timingOffsetMs) || 0, m = Math.round(fn(c));
        if (m) r.timingOffsetMs = m; else delete r.timingOffsetMs;
        if (r.prevAnalysis && typeof r.prevAnalysis === 'object') {
          const p = Number(r.prevAnalysis.timingOffsetMs) || 0, q = Math.round(fn(p));
          if (q !== p) { r.prevAnalysis = { ...r.prevAnalysis }; if (q) r.prevAnalysis.timingOffsetMs = q; else delete r.prevAnalysis.timingOffsetMs; }
        }
      };
      let stored = false;
      if (!this._dbError) { try { await this._patchSong(song, map); stored = true; } catch (e) { /* in memory below */ } }
      if (!stored) map(song);
    }
    if (n) this.emit('change', {});
    return n;
  }

  /** A short fingerprint of an analysis (a regenerated built-in analysis gets a new one). */
  static _analysisFp(a) {
    if (!a || typeof a !== 'object') return '';
    const b = Array.isArray(a.beats) ? a.beats : [], o = Array.isArray(a.onsets) ? a.onsets : [];
    const mid = o.length ? o[o.length >> 1] : null;
    return fnv64hex(JSON.stringify([a.version, a.duration, a.bpm, b.length, b[0], b[b.length - 1], o.length, mid && mid.t, mid && mid.type]));
  }

  /** Built-in song analysis fetched: an offset learned with another analysis no longer applies. */
  _checkBuiltinTiming(id, analysis) {
    const song = this._songs.get(id);
    if (!song || !song.timingOffsetMs || !song._timingFp) return;
    if (song._timingFp !== Library._analysisFp(analysis)) { delete song.timingOffsetMs; this.emit('change', {}); }
  }

  async _loadTiming() {
    if (this._dbError) return;
    await Promise.all([...this._songs.values()].filter((s) => s.source === 'builtin').map(async (song) => {
      try {
        const t = await this._db.get('kv', `timing|${song.id}`);
        if (t && typeof t === 'object' && Number(t.offsetMs)) { song.timingOffsetMs = Math.round(Number(t.offsetMs)); song._timingFp = String(t.fp || ''); }
      } catch (e) { /* none */ }
    }));
  }

  // ------------------------------------------------------------------------------------------------------------
  // scores
  // ------------------------------------------------------------------------------------------------------------

  /**
   * Keep the result if it is the best of this song + difficulty. Failed runs are never stored.
   * If the db cannot write, the best is kept in memory for this session and the promise still resolves.
   * @param {string} id @param {import('../core/types.js').Results} results
   * @returns {Promise<{ newBest: boolean, best: import('../core/types.js').SongBest | null }>}
   */
  async saveResult(id, results) {
    await this.init();
    const song = this._need(id);
    const diff = results && results.difficulty ? String(results.difficulty) : 'normal';
    const old = song.best[diff] || null;
    if (!results || results.failed) return { newBest: false, best: old };
    const score = Number(results.score) || 0;
    if (old && !(score > old.score)) return { newBest: false, best: old };
    let lk = '';
    try { lk = results.loadout ? loadoutKey(results.loadout) : ''; } catch (e) { lk = ''; }
    const best = {
      score, percent: Number(results.percent) || 0, rank: String(results.rank || ''), fullCombo: !!results.fullCombo,
      maxCombo: Number(results.maxCombo) || 0, loadout: lk, date: Date.now(),
    };
    const key = `${id}|${diff}`;
    if (this._dbError) { song.best[diff] = best; this._memScores.set(key, best); this.emit('change', {}); return { newBest: true, best }; }
    // read and write in one transaction, keeping the better of the stored best and this one: a second tab whose
    // copy is out of date can never lower a score another tab saved
    let kept = best;
    const better = (stored) => {
      if (stored && typeof stored === 'object' && Number(stored.score) >= score) { kept = stored; return undefined; }
      kept = best; return best;
    };
    try {
      await this._write([{ store: 'scores', key, update: better }]);
    } catch (e) {
      kept = best;
      this._memScores.set(key, best);
      console.warn('[library] could not save the score:', e && e.message);
    }
    if (this._songs.get(id) === song) song.best[diff] = kept;
    this.emit('change', {});
    return kept === best ? { newBest: true, best } : { newBest: false, best: kept };
  }
}
