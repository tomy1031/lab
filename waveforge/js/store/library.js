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
// analysis is missing / older than ANALYSIS_VERSION, is re-analysed in the background after init().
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

/** A SongMeta as stored in the db (without the scores, which live in 'scores'). */
function storable(song) {
  const { best, ...rest } = song; // eslint-disable-line no-unused-vars
  return rest;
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
 * Events: 'change' {} — the list or any song changed · 'progress' { id, stage: 'saving'|'decoding'|'analyzing'|'done'|'error', p, message? }.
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
    this.emit('change', {});
    // re-analyse interrupted / outdated uploads, one at a time, after init resolves
    const pending = [];
    for (const song of this._songs.values()) {
      if (song.source !== 'user') continue;
      const v = song._analysisVersion; delete song._analysisVersion;
      if (song.status === 'error') continue;
      // an analysis from a file is kept as it is (only an interrupted switch to the device's analysis resumes)
      if (song.analysisSource === 'file' && song.status !== 'analyzing') continue;
      if (song.status === 'analyzing' || v == null || v < version) pending.push(song.id);
    }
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
        song.contentHash = h;
        await this._putSong(song);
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
        song._analysisVersion = a && typeof a === 'object' ? (Number(a.version) || 0) : null;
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
          try { return await res.json(); } catch (e) { throw makeError(MSG.analysisFetch, 'parse', e); }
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
        await this._db.put('analysis', analysis, ex.id);
        ex.duration = duration;
        ex.bpm = Math.round((Number(analysis.bpm) || 0) * 10) / 10;
        ex.analysisSource = 'file'; ex.analyzerName = v.analyzerName || '';
        ex.info = { ...infoOf(analysis), ...(alignedMs ? { alignedMs } : {}) };
        ex.status = 'ready'; delete ex.error;
        await this._putSong(ex);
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
      };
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

  /** Decode and analyse an uploaded song again from its stored file. */
  async reanalyze(id) {
    await this.init();
    const song = this._need(id);
    if (song.source !== 'user') throw makeError(MSG.builtinEdit, 'builtin');
    if (this._dbError) throw this._dbError;
    if (this._queuedIds.has(id)) throw makeError(MSG.stillAnalyzing, 'busy');
    song.status = 'analyzing'; delete song.error;
    this.emit('change', {});
    try { await this._putSong(song); } catch (e) { /* the pipeline saves again */ }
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
    try {
      let song = alive();
      if (song.status !== 'analyzing') { song.status = 'analyzing'; delete song.error; this.emit('change', {}); }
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
      await this._db.put('analysis', analysis, id);
      if (!this._songs.has(id)) { await this._db.delete('analysis', id).catch(() => {}); alive(); }
      song.bpm = Math.round((Number(analysis.bpm) || 0) * 10) / 10;
      if (Number(analysis.duration) > 0 && !(song.duration > 0)) song.duration = Number(analysis.duration);
      song.info = infoOf(analysis);
      song.analysisSource = 'device';
      delete song.analyzerName;
      song.status = 'ready';
      delete song.error;
      await this._putSong(song);
      alive();
      progress('done', 1);
      this.emit('change', {});
      return song;
    } catch (e) {
      const err = e instanceof Error ? e : makeError(MSG.analyzeFail, 'analyze', e);
      if (err.code === 'removed') { progress('error', 0, err.message); throw err; }
      if (err.code === 'quota') {
        await this._discard(id);
        progress('error', 0, err.message);
        throw err;
      }
      const song = this._songs.get(id);
      if (song) {
        song.status = 'error';
        song.error = err.message;
        try { await this._putSong(song); } catch (e2) { /* keep it in memory */ }
      }
      progress('error', 0, err.message);
      this.emit('change', {});
      throw err;
    }
  }

  /** Forget an upload everywhere (after a quota error). */
  async _discard(id) {
    this._songs.delete(id);
    this._revoke(id);
    for (const s of ['songs', 'audio', 'analysis']) {
      try { await this._db.delete(s, id); } catch (e) { /* ignore */ }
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
    await Promise.all([
      this._db.delete('songs', id), this._db.delete('audio', id), this._db.delete('analysis', id),
      ...scoreKeys.map((k) => this._db.delete('scores', k)),
    ]);
  }

  /** Change the title / artist of an uploaded song (empty or missing values are left unchanged; artist may be ''). */
  async rename(id, { title, artist } = {}) {
    await this.init();
    const song = this._need(id);
    if (song.source !== 'user') throw makeError(MSG.builtinEdit, 'builtin');
    if (typeof title === 'string' && title.trim()) song.title = title.trim().slice(0, 200);
    if (typeof artist === 'string') song.artist = artist.trim().slice(0, 200);
    this.emit('change', {});
    if (!this._dbError) await this._putSong(song);
  }

  /** Store a song's meta; if the song was removed meanwhile, delete the record again (no resurrection). */
  async _putSong(song) {
    await this._db.put('songs', storable(song));
    if (this._songs.get(song.id) !== song) await this._db.delete('songs', song.id).catch(() => {});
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
    song.best[diff] = best;
    const key = `${id}|${diff}`;
    if (this._dbError) this._memScores.set(key, best);
    else {
      try { await this._db.put('scores', best, key); } catch (e) {
        this._memScores.set(key, best);
        console.warn('[library] could not save the score:', e && e.message);
      }
    }
    this.emit('change', {});
    return { newBest: true, best };
  }
}
