// js/ui/dom.js — the 2D page the player sees before putting the headset on (and in the Quest browser's flat window):
// start buttons, the song library (preview, rename, re-analyse, export the analysis file, delete), the import of the
// player's own music — ① audio only (analysed here) or ② audio + analysis file (.wfa.json, not analysed here) — with
// its progress, storage use, the settings, and the offline status. It fills the static markup of index.html.
//
// It talks only to the documented interfaces of `library` (js/store/library.js), `settings` (js/core/settings.js) and
// `audio` (js/audio/engine.js), see docs/DESIGN.md §5.10. Event: 'enter' { mode: 'vr' | 'ar' | 'desktop', demo?: true }.
import { Emitter } from '../core/events.js';
import { DIFFICULTIES, PALETTES } from '../core/constants.js';
import { WEAPONS } from '../core/weapons.js';
import { Calibration, CAL_TAPS, fmtMs, appliedOffset } from '../audio/calibration.js';

const MAX_BYTES = 80 * 1024 * 1024;
const AUDIO_EXT = /\.(mp3|m4a|mp4|aac|ogg|oga|opus|wav|wave|flac|webm|weba|aif|aiff)$/i;

/** Import stages: label and the part of the overall bar each one covers (p of a stage is 0..1 within it). */
const STAGES = {
  waiting: { label: '待機中', a: 0, b: 0 },
  saving: { label: '保存中', a: 0, b: 0.1 },
  decoding: { label: 'デコード中', a: 0.1, b: 0.25 },
  analyzing: { label: '解析中', a: 0.25, b: 1 },
  done: { label: '完了', a: 1, b: 1 },
  error: { label: 'エラー', a: 0, b: 0 },
};

/** Stages of an import with an analysis file (nothing is analysed): saving, decoding (length check + alignment). */
const FILE_STAGES = { waiting: [0, 0], saving: [0, 0.3], decoding: [0.3, 1], done: [1, 1], error: [0, 0] };
const ANALYSIS_EXT = /\.json$/i;

const KIND_VERB = { slash: '斬る', smash: '叩く', punch: '打つ', shot: '撃つ', guard: '受ける' };
const WEAPON_ORDER = ['blade', 'staff', 'hammer', 'gauntlet', 'blaster', 'shield'];

const pct = (v) => `${Math.round(v * 100)} %`;
const signed = (v, unit) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v)}${unit}`;

/** The settings the page edits, in groups. Ranges follow js/core/settings.js. */
const SETTING_GROUPS = [
  {
    title: '音', rows: [
      { key: 'musicVolume', type: 'range', label: '音楽の音量', min: 0, max: 1, step: 0.05, fmt: pct, hint: '曲の大きさ。' },
      { key: 'sfxVolume', type: 'range', label: '効果音の音量', min: 0, max: 1, step: 0.05, fmt: pct, hint: '斬ったとき・当てたときの音の大きさ。' },
      { key: 'audioOffsetMs', type: 'range', label: 'タイミング補正', min: -300, max: 300, step: 5, fmt: (v) => signed(v, ' ms'), calib: true, hint: '音が遅れて聞こえるときは ＋ へ。いちばん確かなのは下の『タイミングを合わせる』（音の機器を変えたら一度ずつ）。Bluetooth イヤホンは ＋150〜200 ms が目安です。' },
      { key: 'autoTiming', type: 'toggle', label: 'タイミングを自動で合わせる', hint: '遊んだ結果から、曲ごとのずれを少しずつ補正します（オート演奏は使いません）。曲ごとの補正は曲のメニューで確認・リセットできます。何曲も同じ向きにずれるときは、結果画面で上のタイミング補正を動かすか聞きます。' },
      { key: 'missMuffle', type: 'toggle', label: 'ミスで音楽がこもる', hint: 'ノーツを逃すと、曲が一瞬こもって小さくなります。' },
      { key: 'tunedHits', type: 'toggle', label: 'ヒット音を曲に合わせる', hint: '曲のキーがわかるとき、ヒット音に曲の音階でひびく音を重ねます。' },
    ],
  },
  {
    title: 'あそび', rows: [
      { key: 'speedScale', type: 'range', label: 'ノーツの速さ', min: 0.7, max: 1.4, step: 0.05, fmt: (v) => `×${v.toFixed(2)}`, hint: 'ふつうは ×1.00。速くすると、見えてから届くまでが短くなります。' },
      { key: 'noFail', type: 'toggle', label: '失敗なし', hint: 'エネルギーが尽きても止まらず、最後まで遊べます（「やさしい」は、いつもそうです）。' },
      { key: 'walls', type: 'toggle', label: '障壁', hint: 'むずかしい・達人で、体をずらしてよける壁が出ます。' },
      { key: 'mines', type: 'toggle', label: '不協和（地雷）', hint: 'むずかしい・達人で、さわってはいけない音晶が出ます。' },
    ],
  },
  {
    title: '譜面', rows: [
      { key: 'chartRepeats', type: 'toggle', label: 'くり返しは同じ動きに', hint: 'サビやフレーズが戻ってくると、同じ位置・向き・手のノーツが戻ってきます。体で覚えられます。' },
      { key: 'chartDynamics', type: 'toggle', label: '曲の抑揚に合わせる', hint: '静かなところはノーツを減らし、サビやドロップをいちばん濃くします。全体の数はほぼ同じです。' },
    ],
  },
  {
    title: 'からだ', rows: [
      { key: 'heightMode', type: 'seg', label: '目の高さ', options: [['auto', '自動'], ['manual', '手動']], hint: '自動：曲が始まるときにヘッドセットの高さを測ります。座って遊ぶときも自動が便利です。' },
      { key: 'eyeHeightCm', type: 'range', label: '目の高さ（手動）', min: 100, max: 200, step: 1, fmt: (v) => `${Math.round(v)} cm`, hint: '身長より 10 cm ほど低い値が目安です。', dependsOn: ['heightMode', 'manual'] },
      { key: 'bladeTiltDeg', type: 'range', label: '刃の角度', min: -30, max: 60, step: 5, fmt: (v) => signed(v, '°'), hint: '刃と槌の柄を前へ傾けます。手首が楽な角度に。' },
      { key: 'haptics', type: 'range', label: '振動', min: 0, max: 1, step: 0.05, fmt: (v) => (v <= 0 ? '切' : pct(v)), hint: '当てたときのコントローラーの振動の強さ。' },
    ],
  },
  {
    title: '見た目', rows: [
      { key: 'palette', type: 'palette', label: '色', hint: 'ノーツの色。左手は暖かい色、右手は冷たい色です。' },
      { key: 'noteShape', type: 'seg', label: 'ノーツの形', options: [['cube', '立方体（標準）'], ['flat', '平面']], hint: '立方体は当たり判定も箱の形です。' },
      { key: 'quality', type: 'seg', label: '画質', options: [['auto', '自動'], ['high', '高画質'], ['low', '軽量']], hint: '自動：Quest では軽量、PC では高画質になります。' },
    ],
  },
];

/**
 * Make an element. attrs: plain attributes, plus `class`, `text`, `on: { event: fn }`, `style` (object or string),
 * `dataset` (object). Children: nodes, strings (as text) or null / false (skipped).
 */
function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) n.addEventListener(ev, fn);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) n.style.setProperty(sk, sv);
    else if (v === true) n.setAttribute(k, '');
    else n.setAttribute(k, String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    n.append(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return n;
}

/** 0:00 from seconds. */
export function formatTime(sec) {
  if (!(sec > 0)) return '–:––';
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 12.3 MB / 1.2 GB from bytes. */
export function formatBytes(b) {
  if (!(b > 0)) return '0 MB';
  if (b >= 1e9) return `${(b / 1e9).toFixed(1)} GB`;
  if (b >= 1e6) return `${(b / 1e6).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(b / 1e3))} KB`;
}

/** Turn whatever an import / analysis threw into one line of Japanese for the player. */
export function friendlyError(e) {
  const msg = (e && (e.message || (typeof e === 'string' ? e : ''))) || '';
  if (/[ぁ-んァ-ン一-龯]/.test(msg)) return msg;           // already Japanese (the library writes its own messages)
  if (/quota|storage|space/i.test(msg)) return '端末の保存容量が足りません。いらない曲を削除してから、もう一度ためしてください。';
  if (/decode|format|unsupported|EncodingError/i.test(msg)) return 'このファイルは読みこめませんでした。MP3・M4A・Ogg・WAV などの音声ファイルをえらんでください。';
  if (/abort/i.test(msg)) return '取りこみが中断されました。もう一度ためしてください。';
  return msg ? `取りこめませんでした（${msg}）` : '取りこめませんでした。もう一度ためしてください。';
}

/** Overall 0..1 of an import from its stage and the stage's own progress. */
function overall(stage, p) {
  const s = STAGES[stage] || STAGES.analyzing;
  return s.a + (s.b - s.a) * Math.max(0, Math.min(1, p || 0));
}

function stageText(stage, p) {
  if (stage === 'analyzing') return `解析中 ${Math.round(Math.max(0, Math.min(1, p || 0)) * 100)} %`;
  return (STAGES[stage] || STAGES.analyzing).label;
}

/** Label of a re-analysis of a ready song (it stays playable meanwhile). */
function keepText(stage, p) {
  if (stage === 'analyzing') return `解析し直し中 ${Math.round(Math.max(0, Math.min(1, p || 0)) * 100)} %（今の解析で遊べます）`;
  return '解析し直しの準備中…（今の解析で遊べます）';
}

/** 0..1 of a re-analysis of a ready song (decoding 0–10 %, analysing 10–100 %). */
function keepValue(stage, p) {
  const q = Math.max(0, Math.min(1, p || 0));
  return stage === 'analyzing' ? 0.1 + 0.9 * q : stage === 'decoding' ? 0.1 * q : 0;
}

function hex(n) { return `#${n.toString(16).padStart(6, '0')}`; }

/**
 * The DOM page. See docs/DESIGN.md §5.10.
 * Extra (optional) constructor field for dev pages and tests: `db` — an object with estimate() / persisted() / persist()
 * used instead of importing js/store/db.js.
 */
export class DomUI extends Emitter {
  /**
   * @param {{root: HTMLElement, library: any, settings: import('../core/settings.js').Settings, audio: any, db?: any}} opts
   */
  constructor({ root, library, settings, audio, db }) {
    super();
    this.root = root;
    this.library = library;
    this.settings = settings;
    this.audio = audio;
    this._db = db || null;
    this._support = null;
    /** @type {Map<string, {stage: string, p: number, message?: string}>} live progress by song id */
    this._progress = new Map();
    /** @type {Map<string, 'menu'|'rename'|'confirm'>} per-card UI mode */
    this._mode = new Map();
    this._previewId = null;
    this._queue = [];            // { key, file, name, size, stage, p, message, id, li }
    this._queueBusy = false;
    this._queueKey = 0;
    this._offs = [];
    this._settingCtl = new Map(); // key → { update(value) }
    this._toolsConfirm = false;   // the 「すべての曲を解析し直す」 confirmation is open

    const $ = (id) => root.querySelector(`#${id}`) || document.getElementById(id);
    this._$ = $;
    this.toasts = document.getElementById('toasts') || document.body.appendChild(el('div', { id: 'toasts', class: 'toasts', 'aria-live': 'polite', role: 'status' }));

    this._initStart();
    this._initImport();
    this._initSettings();
    this._renderHowto();
    this._renderStatus();

    if (library && library.on) {
      this._offs.push(library.on('change', () => this._renderSongs()));
      this._offs.push(library.on('progress', (e) => this._onProgress(e)));
      this._offs.push(library.on('reanalysis', () => this._renderReanalysis()));
    }
    if (settings && settings.on) this._offs.push(settings.on('change', (e) => this._onSetting(e)));
    this._renderSongs();
    this._refreshStorage();
  }

  // -------------------------------------------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------------------------------------------

  /** Enable the start buttons for what the browser supports; explain when VR is missing. */
  setSupport(s) {
    this._support = { vr: !!(s && s.vr), ar: !!(s && s.ar) };
    const vr = this._$('btn-vr'), ar = this._$('btn-ar'), note = this._$('support-note'), sub = this._$('btn-vr-sub');
    if (vr) vr.disabled = !this._support.vr;
    if (sub) sub.textContent = this._support.vr ? 'ヘッドセットで' : '使えません';
    if (ar) { ar.hidden = !this._support.ar; ar.disabled = !this._support.ar; }
    const pc = this._$('btn-pc');
    if (pc) { pc.classList.toggle('btn-primary', !this._support.vr); pc.classList.toggle('btn-ghost', this._support.vr); }
    if (note) {
      note.textContent = this._support.vr ? '' : 'ここでは VR は使えませんが、この画面のまま遊べます。VR で遊ぶなら、Meta Quest のブラウザで開いてください。';
      note.classList.toggle('warn', false);
    }
    this.root.classList.toggle('no-vr', !this._support.vr);
  }

  /** Show or hide the whole page (hidden while in VR / desktop play). */
  setVisible(v) {
    this.root.hidden = !v;
    document.body.classList.toggle('page-hidden', !v);
    if (!v && this._previewId) this._stopPreview();
  }

  /** A short message at the bottom of the window for a few seconds. */
  toast(text, kind = '') {
    const t = el('div', { class: `toast ${kind}`, text: String(text) });
    this.toasts.append(t);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild.remove();
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 4500);
  }

  /** Stop listening to the library / settings (the page itself stays). */
  dispose() { for (const off of this._offs) off(); this._offs = []; }

  // -------------------------------------------------------------------------------------------------------------
  // Start buttons
  // -------------------------------------------------------------------------------------------------------------

  _initStart() {
    const go = (mode, demo = false) => () => {
      try { const r = this.audio && this.audio.unlock && this.audio.unlock(); if (r && r.catch) r.catch(() => {}); } catch { /* ignore */ }
      if (this._previewId) this._stopPreview();
      this.emit('enter', demo ? { mode, demo } : { mode });
    };
    this._$('btn-vr')?.addEventListener('click', go('vr'));
    this._$('btn-ar')?.addEventListener('click', go('ar'));
    this._$('btn-pc')?.addEventListener('click', go('desktop'));
    this._$('btn-demo')?.addEventListener('click', go('desktop', true));
    const sub = this._$('btn-pc-sub');
    if (sub && globalThis.matchMedia && matchMedia('(pointer: coarse)').matches) sub.textContent = '指で';
  }

  // -------------------------------------------------------------------------------------------------------------
  // Song library
  // -------------------------------------------------------------------------------------------------------------

  _songs() {
    try { return (this.library && this.library.list()) || []; } catch { return []; }
  }

  _renderSongs() {
    const songs = this._songs();
    const builtin = songs.filter((s) => s.source === 'builtin');
    const user = songs.filter((s) => s.source !== 'builtin');
    this._fillCards(this._$('songs-builtin'), builtin);
    this._fillCards(this._$('songs-user'), user);
    const empty = this._$('songs-user-empty');
    if (empty) empty.hidden = user.length > 0;
    const count = this._$('songs-user-count');
    if (count) count.textContent = user.length ? `${user.length} 曲` : '';
    this._renderReanalysis();
    // forget modes / progress of songs that are gone
    const ids = new Set(songs.map((s) => s.id));
    for (const id of [...this._mode.keys()]) if (!ids.has(id)) this._mode.delete(id);
    if (this._previewId && !ids.has(this._previewId)) this._stopPreview();
    this._refreshStorageSoon();
  }

  /** Keyed update of one card list: reuse cards by id, keep cards being renamed untouched. */
  _fillCards(box, songs) {
    if (!box) return;
    const old = new Map([...box.children].map((c) => [c.dataset.id, c]));
    const active = document.activeElement;
    let focusAction = null, focusId = null;
    if (active && box.contains(active)) {
      const card = active.closest('.song');
      focusId = card && card.dataset.id;
      focusAction = active.dataset.action || null;
    }
    let prev = null;
    for (const s of songs) {
      let card = old.get(s.id);
      old.delete(s.id);
      if (!card || this._mode.get(s.id) !== 'rename' || card.dataset.mode !== 'rename') {
        const fresh = this._card(s);
        if (card) card.replaceWith(fresh);
        card = fresh;
      }
      const want = prev ? prev.nextSibling : box.firstChild;
      if (want !== card) box.insertBefore(card, want);
      prev = card;
    }
    for (const c of old.values()) c.remove();
    if (focusId && focusAction && (!document.activeElement || document.activeElement === document.body)) {
      const t = box.querySelector(`.song[data-id="${CSS.escape(focusId)}"] [data-action="${focusAction}"]`);
      if (t) t.focus();
    }
  }

  _card(s) {
    const mode = this._mode.get(s.id) || '';
    const user = s.source !== 'builtin';
    const live = this._progress.get(s.id);
    // a re-analysis of a ready song (live.keep / s.reanalyzing) shows its progress but leaves the song playable
    const busy = s.status === 'analyzing' || (!!live && !live.keep && live.stage !== 'error' && s.status !== 'error');
    const redoing = !busy && s.status !== 'error' && (!!s.reanalyzing || (!!live && !!live.keep && live.stage !== 'error'));
    const err = s.status === 'error';
    const card = el('article', {
      class: `song${busy ? ' busy' : ''}${err ? ' error' : ''}${this._previewId === s.id ? ' playing' : ''}`,
      dataset: { id: s.id, mode, status: s.status || 'ready' },
      style: { '--h': String(Math.round(Number.isFinite(s.hue) ? s.hue : 30)) },
      'aria-label': s.title,
    });

    if (mode === 'rename') { card.append(this._renameForm(s)); return card; }

    const fromFile = s.analysisSource === 'file';
    const showSrc = user && s.status === 'ready';
    const aligned = fromFile && s.info && Number(s.info.alignedMs) ? Math.round(Number(s.info.alignedMs)) : 0;
    const meta = el('p', { class: 'song-meta' },
      s.genre ? el('span', { class: 'chip', text: s.genre }) : null,
      showSrc ? el('span', {
        class: `chip chip-src${fromFile ? ' file' : ''}`, dataset: { src: fromFile ? 'file' : 'device' },
        title: fromFile ? '解析ファイルの解析を使っています（この端末では解析していません）' : 'この端末で解析しました',
        text: fromFile ? `解析ファイル${s.analyzerName ? `（${s.analyzerName}）` : ''}` : '端末で解析',
      }) : null,
      showSrc && aligned ? el('span', { class: 'chip chip-src aligned', dataset: { src: 'aligned' }, title: '音源に合わせて、解析ファイルの時刻を自動でずらしました', text: `時刻を ${signed(aligned, ' ms')} 補正` }) : null,
      showSrc && s.outdated ? el('span', { class: 'chip chip-src old', dataset: { src: 'outdated' }, title: '解析のしかたが新しくなる前の解析です。メニューの「もう一度解析」か、上の「まとめて解析し直す」で解析し直せます', text: '旧い解析' }) : null,
      showSrc && s.usingPrevious ? el('span', { class: 'chip chip-src prev', dataset: { src: 'previous' }, title: '解析し直す前の解析にあえて戻しています。メニューの「新しい解析に戻す」でいつでも切りかえられます', text: '前の解析を使用中' }) : null,
      s.bpm > 0 ? el('span', { class: 'meta', text: `${Math.round(s.bpm)} BPM` }) : null,
      s.duration > 0 ? el('span', { class: 'meta', text: formatTime(s.duration) }) : null);

    const ranks = [];
    for (const d of DIFFICULTIES) {
      const b = s.best && s.best[d.id];
      if (!b) continue;
      ranks.push(el('span', { class: `rank rank-${String(b.rank).toLowerCase()}${b.fullCombo ? ' fc' : ''}`, title: `${d.name}：${b.rank}${b.fullCombo ? '（フルコンボ）' : ''} ${pct(b.percent || 0)}` },
        el('span', { class: 'rank-d', text: d.en }), el('b', { text: b.rank }), b.fullCombo ? el('span', { class: 'rank-fc', text: 'FC' }) : null));
    }

    const head = el('div', { class: 'song-head' },
      el('div', { class: 'song-gem', 'aria-hidden': 'true' }),
      el('div', { class: 'song-text' },
        el('h4', { class: 'song-title', text: s.title || '（無題）' }),
        el('p', { class: 'song-artist', text: s.artist || (user ? 'アーティスト不明' : '') })));
    card.append(head, meta);
    if (ranks.length) card.append(el('div', { class: 'ranks', 'aria-label': 'ベスト' }, ranks));

    if (busy) card.append(this._progressBlock(s.id));
    else if (redoing) card.append(this._progressBlock(s.id, true));
    if (err) {
      card.append(el('div', { class: 'song-error', role: 'alert' },
        el('p', { text: friendlyError({ message: s.error || '' }) })));
    }

    // actions
    const actions = el('div', { class: 'song-actions' });
    if (err) {
      actions.append(
        el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'retry' }, text: 'もう一度', on: { click: () => this._reanalyze(s) } }),
        el('button', { type: 'button', class: 'btn btn-small btn-danger-ghost', dataset: { action: 'delete' }, text: '削除', on: { click: () => this._setMode(s.id, 'confirm') } }));
    } else {
      const playing = this._previewId === s.id;
      actions.append(el('button', {
        type: 'button', class: `btn btn-small btn-preview${playing ? ' on' : ''}`, dataset: { action: 'preview' },
        disabled: busy, 'aria-pressed': playing ? 'true' : 'false',
        text: busy ? '解析中は試聴できません' : playing ? '■ 停止' : '♪ 試聴',
        on: { click: () => this._togglePreview(s) },
      }));
      if (user || typeof this.library.exportAnalysis === 'function') {
        actions.append(el('button', {
          type: 'button', class: `btn btn-small btn-ghost btn-more${mode === 'menu' ? ' on' : ''}`, dataset: { action: 'menu' },
          'aria-expanded': mode === 'menu' ? 'true' : 'false', 'aria-label': 'この曲のメニュー', title: 'この曲のメニュー',
          text: mode === 'menu' ? '閉じる' : '…',
          on: { click: () => this._setMode(s.id, mode === 'menu' ? '' : 'menu') },
        }));
      }
    }
    card.append(actions);

    const exportBtn = !busy && s.status === 'ready' && typeof this.library.exportAnalysis === 'function'
      ? el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'export' }, text: '解析ファイルを書き出す', title: 'この曲の解析を .wfa.json ファイルに保存します（②で音源といっしょに取りこめます）', on: { click: () => this._exportAnalysis(s) } })
      : null;
    // the song's own learned timing offset (js/game/autotiming.js; it belongs to the current analysis)
    const tOff = typeof this.library.timingOffset === 'function' ? this.library.timingOffset(s.id) : 0;
    const timingBtn = mode === 'menu' && typeof this.library.setTimingOffset === 'function'
      ? el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'timing-reset' }, disabled: !tOff,
        title: '遊んだ結果から自動で合わせた、この曲だけのタイミング補正（いまの解析のもの）を 0 に戻します',
        text: tOff ? `この曲のタイミング補正をリセット（${signed(tOff, ' ms')}）` : 'この曲のタイミング補正：なし',
        on: { click: () => this._resetTiming(s) } })
      : null;
    if (mode === 'menu' && user) {
      card.append(el('div', { class: 'song-menu', role: 'group', 'aria-label': 'この曲の操作' },
        el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'rename' }, text: '名前を変える', on: { click: () => this._setMode(s.id, 'rename') } }),
        busy ? null : fromFile
          ? el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'replace' }, text: 'この端末の解析で置きかえる', on: { click: () => this._setMode(s.id, 'replace') } })
          : el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'reanalyze' }, text: 'もう一度解析', disabled: redoing, on: { click: () => this._reanalyze(s) } }),
        !busy && !redoing && s.prevAnalysis && typeof this.library.restoreAnalysis === 'function'
          ? el('button', {
            type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'restore' },
            title: s.usingPrevious ? '解析し直したあとの（新しいほうの）解析に戻します' : '解析し直す前の解析に戻します（あとで「新しい解析に戻す」で戻せます）',
            text: s.usingPrevious ? '新しい解析に戻す' : '前の解析に戻す', on: { click: () => this._restore(s) },
          })
          : null,
        exportBtn,
        timingBtn,
        el('button', { type: 'button', class: 'btn btn-small btn-danger-ghost', dataset: { action: 'delete' }, text: '削除', on: { click: () => this._setMode(s.id, 'confirm') } })));
    }
    if (mode === 'menu' && !user) {
      card.append(el('div', { class: 'song-menu', role: 'group', 'aria-label': 'この曲の操作' }, exportBtn, timingBtn));
    }
    if (mode === 'replace') {
      card.append(el('div', { class: 'song-confirm', role: 'alertdialog', 'aria-label': '解析の置きかえの確認' },
        el('p', { text: `「${s.title}」の解析ファイルの解析をやめて、この端末で解析しなおしますか？ もとに戻すには、解析ファイルをもう一度②で取りこみます。` }),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn btn-small btn-primary', dataset: { action: 'confirm-replace' }, text: '置きかえる', on: { click: () => this._reanalyze(s) } }),
          el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'cancel' }, text: 'やめる', on: { click: () => this._setMode(s.id, '') } }))));
    }
    if (mode === 'confirm') {
      card.append(el('div', { class: 'song-confirm', role: 'alertdialog', 'aria-label': '削除の確認' },
        el('p', { text: `「${s.title}」を削除しますか？ 曲のデータと記録が消えます。` }),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn btn-small btn-danger', dataset: { action: 'confirm-delete' }, text: '削除する', on: { click: () => this._remove(s) } }),
          el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'cancel' }, text: 'やめる', on: { click: () => this._setMode(s.id, '') } }))));
    }
    return card;
  }

  _progressBlock(id, keep = false) {
    const pr = this._progress.get(id);
    const stage = pr && pr.stage !== 'error' ? pr.stage : null;
    const label = keep ? keepText(stage, stage ? pr.p : 0) : stage ? stageText(stage, pr.p) : '解析を待っています…';
    const value = keep ? keepValue(stage, stage ? pr.p : 0) : stage ? overall(stage, pr.p) : 0;
    return el('div', { class: `song-progress${keep ? ' keep' : ''}` },
      el('p', { class: 'prog-label', text: label }),
      el('div', { class: `bar${stage ? '' : ' indeterminate'}`, role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(value * 100)), 'aria-label': '取りこみの進み具合' },
        el('span', { style: { width: `${(value * 100).toFixed(1)}%` } })));
  }

  _renameForm(s) {
    const tId = `rn-t-${s.id}`, aId = `rn-a-${s.id}`;
    const title = el('input', { id: tId, type: 'text', value: s.title || '', maxlength: '120', autocomplete: 'off', dataset: { action: 'rename-title' } });
    const artist = el('input', { id: aId, type: 'text', value: s.artist || '', maxlength: '120', autocomplete: 'off', dataset: { action: 'rename-artist' } });
    const save = async (ev) => {
      ev.preventDefault();
      const t = title.value.trim(), a = artist.value.trim();
      if (!t) { title.focus(); this.toast('曲名を入れてください'); return; }
      this._mode.delete(s.id);
      try {
        await this.library.rename(s.id, { title: t, artist: a });
      } catch (e) { this.toast(friendlyError(e), 'error'); }
      this._renderSongs();
    };
    const form = el('form', { class: 'rename', on: { submit: save } },
      el('div', { class: 'song-head' }, el('div', { class: 'song-gem', 'aria-hidden': 'true' }), el('p', { class: 'rename-h', text: '名前を変える' })),
      el('label', { for: tId, text: '曲名' }), title,
      el('label', { for: aId, text: 'アーティスト' }), artist,
      el('div', { class: 'row' },
        el('button', { type: 'submit', class: 'btn btn-small btn-primary', dataset: { action: 'rename-save' }, text: '保存' }),
        el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'rename-cancel' }, text: 'やめる', on: { click: () => this._setMode(s.id, '') } })));
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape') this._setMode(s.id, ''); });
    setTimeout(() => { if (title.isConnected) { title.focus(); title.select(); } }, 0);
    return form;
  }

  _setMode(id, mode) {
    if (mode) this._mode.set(id, mode); else this._mode.delete(id);
    // only one open menu at a time
    for (const [k, m] of [...this._mode]) if (k !== id && m === 'menu') this._mode.delete(k);
    this._renderSongs();
    const card = this.root.querySelector(`.song[data-id="${CSS.escape(id)}"]`);
    const target = card && (mode === 'confirm' || mode === 'replace' ? card.querySelector('[data-action="cancel"]')
      : mode === 'menu' ? card.querySelector('.song-menu button') : mode === '' ? card.querySelector('[data-action="menu"], [data-action="preview"]') : null);
    if (target && mode !== 'rename') target.focus();
  }

  async _reanalyze(s) {
    this._mode.delete(s.id);
    const keep = s.status === 'ready' && s.analysisVersion != null;
    this._progress.set(s.id, { stage: 'decoding', p: 0, keep });
    this._renderSongs();
    try {
      await this.library.reanalyze(s.id);
      if (keep) this.toast(`「${s.title}」を解析し直しました。合わなければ、曲のメニューの「前の解析に戻す」で戻せます`, 'ok');
    } catch (e) {
      if (e && e.code === 'cancelled') return;
      this.toast(`「${s.title}」：${friendlyError(e)}`, 'error');
    }
  }

  /** Swap the song's current and previous analysis. */
  async _restore(s) {
    this._mode.delete(s.id);
    const back = !s.usingPrevious;
    try {
      await this.library.restoreAnalysis(s.id);
      this.toast(back ? `「${s.title}」を前の解析に戻しました` : `「${s.title}」を新しい解析に戻しました`, 'ok');
    } catch (e) { this.toast(`「${s.title}」：${friendlyError(e)}`, 'error'); }
    this._renderSongs();
  }

  /** The song's own learned timing offset back to 0. */
  async _resetTiming(s) {
    this._mode.delete(s.id);
    try {
      await this.library.setTimingOffset(s.id, 0);
      this.toast(`「${s.title}」のタイミング補正をリセットしました`, 'ok');
    } catch (e) { this.toast(`「${s.title}」：${friendlyError(e)}`, 'error'); }
    this._renderSongs();
  }

  // -------------------------------------------------------------------------------------------------------------
  // Re-analysing many songs (banner above the library, a tool below the uploads)
  // -------------------------------------------------------------------------------------------------------------

  _bulkState() {
    try { return typeof this.library.reanalysisState === 'function' ? this.library.reanalysisState() : null; } catch { return null; }
  }

  /** The banner (outdated songs / progress / summary) and the 「すべての曲を解析し直す」 tool. */
  _renderReanalysis() {
    const box = this._$('reanalysis'), tools = this._$('lib-tools');
    const can = this.library && typeof this.library.reanalyzeAll === 'function';
    if (!can) { if (box) box.replaceChildren(); if (tools) tools.hidden = true; return; }
    const st = this._bulkState() || { running: false, last: null };
    const songs = this._songs();
    const outdated = songs.filter((s) => s.source !== 'builtin' && s.outdated).length;
    const eligible = songs.filter((s) => s.source !== 'builtin' && s.analysisSource !== 'file' && s.status === 'ready').length;
    const btn = (action, text, cls, onClick, extra = {}) => el('button', { type: 'button', class: `btn btn-small ${cls}`, dataset: { action }, text, on: { click: onClick }, ...extra });
    const notes = [];
    if (st.running) {
      const total = st.total || 0, done = Math.min(st.done || 0, total);
      const at = st.current ? Math.min(done + 1, total) : done;
      const line = st.cancelled ? '中止しています…（この曲は今の解析のまま残ります）'
        : `${at} / ${total} 曲${st.current ? ` — ${st.current.title}` : ''}`;
      const v = total ? done / total : 0;
      notes.push(el('div', { class: 'lib-note running', dataset: { state: 'running' } },
        el('div', { class: 'lib-note-text' },
          el('p', { class: 'lib-note-h', text: '曲を解析し直しています' }),
          el('p', { class: 'lib-note-line', dataset: { role: 'progress' }, text: line }),
          el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(v * 100)), 'aria-label': '解析し直しの進み具合' },
            el('span', { style: { width: `${(v * 100).toFixed(1)}%` } })),
          el('p', { class: 'lib-note-sub', text: '解析し直しているあいだも、どの曲も今の解析で遊べます。' })),
        el('div', { class: 'lib-note-btns' }, btn('reanalyze-cancel', '中止', 'btn-ghost', () => this.library.cancelReanalysis(), { disabled: !!st.cancelled }))));
    } else if (st.last) {
      const L = st.last;
      const restorable = songs.some((s) => s.source !== 'builtin' && s.prevAnalysis && !s.usingPrevious);
      let text = L.ok ? `${L.ok} 曲を解析し直しました。合わなかった曲は、曲のメニューの「前の解析に戻す」で戻せます。` : '解析し直した曲はありません。';
      if (L.cancelled) text = `中止しました。${text}`;
      if (L.failed) text += `（${L.failed} 曲は解析できず、今の解析のままです）`;
      notes.push(el('div', { class: 'lib-note done', dataset: { state: 'done' } },
        el('div', { class: 'lib-note-text' }, el('p', { class: 'lib-note-line', text })),
        el('div', { class: 'lib-note-btns' },
          L.ok && restorable && typeof this.library.restoreAll === 'function' ? btn('restore-all', 'すべて前の解析に戻す', 'btn-ghost', () => this._restoreAll()) : null,
          btn('reanalyze-dismiss', '閉じる', 'btn-ghost', () => this._dismissSummary()))));
    }
    if (!st.running && outdated > 0) {
      notes.push(el('div', { class: 'lib-note outdated', dataset: { state: 'outdated' } },
        el('div', { class: 'lib-note-text' },
          el('p', { class: 'lib-note-h', text: `解析が新しくなりました — ${outdated} 曲が前の解析のままです` }),
          el('p', { class: 'lib-note-sub', text: '解析し直しても今の解析は残るので、合わなければ曲ごとに戻せます。' })),
        el('div', { class: 'lib-note-btns' }, btn('reanalyze-outdated', 'まとめて解析し直す', 'btn-primary', () => this._reanalyzeAll('outdated')))));
    }
    if (box) {
      const focused = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.action : null;
      box.replaceChildren(...notes);
      if (focused) box.querySelector(`[data-action="${focused}"]`)?.focus();
    }
    if (tools) {
      tools.hidden = st.running || eligible === 0;
      if (tools.hidden) this._toolsConfirm = false;
      const kids = [];
      if (this._toolsConfirm) {
        kids.push(el('div', { class: 'song-confirm lib-confirm', role: 'alertdialog', 'aria-label': 'すべての曲を解析し直す確認' },
          el('p', { text: `取りこんだ ${eligible} 曲をすべて、この端末で解析し直しますか？ 1 曲ずつ順に解析し、そのあいだも遊べます。今の解析は「前の解析」として残るので、曲ごとに戻せます（解析ファイルから取りこんだ曲は対象外です）。` }),
          el('div', { class: 'row' },
            btn('confirm-reanalyze-all', `${eligible} 曲を解析し直す`, 'btn-primary', () => { this._toolsConfirm = false; this._reanalyzeAll('all'); }),
            btn('cancel-reanalyze-all', 'やめる', 'btn-ghost', () => { this._toolsConfirm = false; this._renderReanalysis(); this._$('lib-tools')?.querySelector('[data-action="reanalyze-all"]')?.focus(); }))));
      } else {
        kids.push(btn('reanalyze-all', 'すべての曲を解析し直す', 'btn-ghost', () => {
          this._toolsConfirm = true; this._renderReanalysis(); this._$('lib-tools')?.querySelector('[data-action="cancel-reanalyze-all"]')?.focus();
        }, { title: '取りこんだ曲をこの端末ですべて解析し直します（今の解析は残ります）' }));
      }
      tools.replaceChildren(...kids);
    }
  }

  async _reanalyzeAll(only) {
    this._renderReanalysis();
    try {
      const r = await this.library.reanalyzeAll({ only });
      if (r && r.failed && !r.ok) this.toast('解析し直せませんでした。今の解析のままです', 'error');
    } catch (e) { this.toast(friendlyError(e), 'error'); }
    this._renderReanalysis();
  }

  async _restoreAll() {
    try {
      const n = await this.library.restoreAll();
      this.toast(n ? `${n} 曲を前の解析に戻しました` : '戻せる曲はありませんでした', n ? 'ok' : '');
    } catch (e) { this.toast(friendlyError(e), 'error'); }
    this._dismissSummary();
  }

  _dismissSummary() {
    if (typeof this.library.clearReanalysisSummary === 'function') this.library.clearReanalysisSummary();
    this._renderReanalysis();
  }

  /** Download the song's analysis file (.wfa.json). */
  async _exportAnalysis(s) {
    this._mode.delete(s.id);
    this._renderSongs();
    try {
      const { fileName, blob } = await this.library.exportAnalysis(s.id);
      const url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: fileName, hidden: true });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      this.toast(`解析ファイル「${fileName}」を書き出しました`, 'ok');
    } catch (e) { this.toast(`書き出せませんでした：${friendlyError(e)}`, 'error'); }
  }

  async _remove(s) {
    this._mode.delete(s.id);
    if (this._previewId === s.id) this._stopPreview();
    try {
      await this.library.remove(s.id);
      this._progress.delete(s.id);
      this.toast(`「${s.title}」を削除しました`);
    } catch (e) { this.toast(`削除できませんでした：${friendlyError(e)}`, 'error'); }
    this._renderSongs();
  }

  async _togglePreview(s) {
    if (this._previewId === s.id) { this._stopPreview(); return; }
    try { const r = this.audio.unlock && this.audio.unlock(); if (r && r.catch) r.catch(() => {}); } catch { /* ignore */ }
    const prevId = this._previewId;
    this._previewId = s.id;
    if (prevId) this._markPreview(prevId, false);
    this._markPreview(s.id, true);
    try {
      const url = await this.library.getAudioUrl(s.id);
      if (this._previewId !== s.id) return;       // another click happened meanwhile
      this.audio.startPreview(url, { at: 0.3 });
    } catch (e) {
      if (this._previewId === s.id) { this._previewId = null; this._markPreview(s.id, false); }
      this.toast(`試聴できませんでした：${friendlyError(e)}`, 'error');
    }
  }

  _stopPreview() {
    const id = this._previewId;
    this._previewId = null;
    try { this.audio && this.audio.stopPreview && this.audio.stopPreview(); } catch { /* ignore */ }
    if (id) this._markPreview(id, false);
  }

  _markPreview(id, on) {
    const card = this.root.querySelector(`.song[data-id="${CSS.escape(id)}"]`);
    if (!card) return;
    card.classList.toggle('playing', on);
    const b = card.querySelector('[data-action="preview"]');
    if (b) { b.textContent = on ? '■ 停止' : '♪ 試聴'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  }

  _onProgress(e) {
    if (!e || !e.id) return;
    const { id, stage } = e;
    const p = Number.isFinite(e.p) ? e.p : 0;
    if (stage === 'done') this._progress.delete(id);
    else this._progress.set(id, { stage, p, message: e.message, keep: !!e.keep });
    if (e.keep) {
      // a re-analysis of a ready song: only its card (never the import queue)
      const card = this.root.querySelector(`.song[data-id="${CSS.escape(id)}"]`);
      if (!card || stage === 'done' || stage === 'error') return;
      const block = card.querySelector('.song-progress');
      if (!block) { if (card.dataset.mode !== 'rename') this._renderSongs(); return; }
      block.querySelector('.prog-label').textContent = keepText(stage, p);
      const bar = block.querySelector('.bar');
      bar.classList.remove('indeterminate');
      const v = keepValue(stage, p);
      bar.setAttribute('aria-valuenow', String(Math.round(v * 100)));
      bar.firstElementChild.style.width = `${(v * 100).toFixed(1)}%`;
      return;
    }

    // the import queue: bind a progress id to the running item
    const item = this._queue.find((q) => q.id === id) || (this._queue[0] && this._queue[0].stage !== 'waiting' && !this._queue[0].id && !this._known.has(id) ? this._queue[0] : null);
    if (item && !item.done) {
      item.id = id;
      item.stage = stage; item.p = p;
      if (stage === 'error') item.message = e.message;
      this._renderQueueItem(item);
    }

    const card = this.root.querySelector(`.song[data-id="${CSS.escape(id)}"]`);
    if (!card) return;
    if (stage === 'done' || stage === 'error') return; // a 'change' follows with the new status
    let block = card.querySelector('.song-progress');
    if (!block) {
      // the card does not know yet that it is busy (e.g. a re-analysis started elsewhere): rebuild it
      if (card.dataset.mode !== 'rename') { this._renderSongs(); }
      return;
    }
    block.querySelector('.prog-label').textContent = stageText(stage, p);
    const bar = block.querySelector('.bar');
    bar.classList.remove('indeterminate');
    const v = overall(stage, p);
    bar.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    bar.firstElementChild.style.width = `${(v * 100).toFixed(1)}%`;
  }

  // -------------------------------------------------------------------------------------------------------------
  // Import
  // -------------------------------------------------------------------------------------------------------------

  _initImport() {
    const input = this._$('file-input'), pick = this._$('pick'), drop = this._$('drop');
    const pairInput = this._$('pair-input'), pickPair = this._$('pick-pair'), dropPair = this._$('drop-pair');
    this._known = new Set();
    pick?.addEventListener('click', () => input && input.click());
    input?.addEventListener('change', () => {
      const files = [...(input.files || [])];
      input.value = '';
      this.addFiles(files);
    });
    pickPair?.addEventListener('click', () => pairInput && pairInput.click());
    pairInput?.addEventListener('change', () => {
      const files = [...(pairInput.files || [])];
      pairInput.value = '';
      this.addFilesWithAnalysis(files);
    });
    for (const [zone, inp] of [[drop, input], [dropPair, pairInput]]) {
      zone?.addEventListener('click', (e) => { if (e.target === zone || e.target.closest('.drop-icon, .drop-title')) inp && inp.click(); });
    }
    // drag & drop anywhere on the page; the drop zone lights up
    let depth = 0;
    const hasFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
    window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; document.body.classList.add('dragging'); });
    window.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = this.root.hidden ? 'none' : 'copy'; });
    window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) document.body.classList.remove('dragging'); });
    window.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      document.body.classList.remove('dragging');
      if (this.root.hidden) return;
      // ② when dropped on its card or when any analysis file is among the files; otherwise ① (audio only)
      const files = [...(e.dataTransfer.files || [])];
      const onPair = dropPair && e.target instanceof Node && dropPair.contains(e.target);
      if (onPair || files.some((f) => ANALYSIS_EXT.test(f.name))) this.addFilesWithAnalysis(files);
      else this.addFiles(files);
    });
    this._$('persist')?.addEventListener('click', () => this._persist());
  }

  /** Is this a usable audio file? Toasts why not. */
  _audioOk(f) {
    const audio = (f.type && f.type.startsWith('audio/')) || AUDIO_EXT.test(f.name) || f.type === 'video/webm' || f.type === 'video/mp4';
    if (!audio) { this.toast(`「${f.name}」は音声ファイルではないようです`, 'error'); return false; }
    if (f.size > MAX_BYTES) { this.toast(`「${f.name}」は大きすぎます（${formatBytes(f.size)}）。80 MB までの曲をえらんでください`, 'error'); return false; }
    return true;
  }

  /** ① Queue audio files for import with analysis on this device (also used by drag & drop). */
  addFiles(files) {
    let added = 0;
    for (const f of files) {
      if (!this._audioOk(f)) continue;
      const item = { key: ++this._queueKey, file: f, name: f.name, size: f.size, stage: 'waiting', p: 0, id: null, done: false, li: null };
      this._queue.push(item);
      this._renderQueueItem(item);
      added++;
    }
    if (added > 1) this.toast(`${added} 曲を順番に取りこみます`);
    this._pump();
  }

  /**
   * ② Audio files together with their analysis files (.wfa.json): paired by library.pairFiles; pairs are imported
   * without analysis; audio without an analysis file waits with 「この端末で解析して追加」; an analysis file without
   * audio is shown as 「音源が見つかりません」.
   */
  async addFilesWithAnalysis(files) {
    const usable = files.filter((f) => ANALYSIS_EXT.test(f.name) || f.type === 'application/json' || this._audioOk(f));
    if (!usable.length) return;
    let r;
    try { r = await this.library.pairFiles(usable); } catch (e) { this.toast(friendlyError(e), 'error'); return; }
    for (const { audio, analysis } of r.pairs) {
      const item = { key: ++this._queueKey, file: audio, analysis, name: `${audio.name} ＋ ${analysis.name}`, size: audio.size, stage: 'waiting', p: 0, id: null, done: false, li: null };
      this._queue.push(item);
      this._renderQueueItem(item);
    }
    for (const f of r.audioOnly) {
      const item = { key: ++this._queueKey, file: f, name: f.name, size: f.size, stage: 'unpaired', p: 0, id: null, done: true, li: null,
        message: '解析ファイルが見つかりません。解析ファイルもいっしょにえらぶか、この端末で解析して追加できます。' };
      this._queue.push(item);
      this._renderQueueItem(item);
    }
    for (const f of r.analysisOnly) {
      const item = { key: ++this._queueKey, file: null, analysisName: f.name, name: f.name, size: f.size, stage: 'error', p: 1, id: null, done: true, li: null,
        message: `音源が見つかりません。解析ファイル「${f.name}」に合う音源をいっしょにえらんでください。` };
      this._queue.push(item);
      this._renderQueueItem(item);
    }
    if (r.pairs.length > 1) this.toast(`${r.pairs.length} 曲を解析ファイルといっしょに順番に取りこみます`);
    this._pump();
  }

  /** An audio-only item of ② → ① (analyse on this device). */
  _analyseHere(item) {
    item.stage = 'waiting'; item.done = false; item.message = '';
    this._queue.splice(this._queue.indexOf(item), 1);
    this._queue.push(item);
    this._renderQueueItem(item);
    this._pump();
  }

  async _pump() {
    if (this._queueBusy) return;
    const item = this._queue.find((q) => q.stage === 'waiting');
    if (!item) return;
    this._queueBusy = true;
    // move the running item to the front so that progress events bind to it
    this._queue.splice(this._queue.indexOf(item), 1);
    this._queue.unshift(item);
    this._known = new Set(this._songs().map((s) => s.id));
    item.stage = 'saving'; item.p = 0;
    this._renderQueueItem(item);
    try {
      const meta = item.analysis ? await this.library.importWithAnalysis(item.file, item.analysis) : await this.library.importFile(item.file);
      item.stage = 'done'; item.p = 1; item.done = true;
      if (meta && meta.id) { item.id = meta.id; this._progress.delete(meta.id); }
      this._renderQueueItem(item);
      const t = (meta && meta.title) || item.name;
      if (meta && meta.duplicate) { item.note = 'この曲はすでに入っています'; this._renderQueueItem(item); this.toast(`「${t}」：この曲はすでに入っています`); }
      else if (meta && meta.replaced) { item.note = 'すでに入っている曲の解析を、解析ファイルのものに置きかえました'; this._renderQueueItem(item); this.toast(`「${t}」の解析を解析ファイルのものに置きかえました`, 'ok'); }
      else this.toast(`「${t}」を取りこみました`, 'ok');
      setTimeout(() => this._dropQueueItem(item), 5000);
    } catch (e) {
      item.stage = 'error'; item.done = true;
      item.message = friendlyError(e);
      item.problems = Array.isArray(e && e.problems) && e.problems.length > 1 ? e.problems.slice(0, 6) : null;
      this._renderQueueItem(item);
      this.toast(`「${item.name}」：${item.message}`, 'error');
    }
    item.file = null; item.analysis = null;
    // finished items go to the end of the list so that the next one runs at the front
    this._queue.splice(this._queue.indexOf(item), 1);
    this._queue.push(item);
    this._queueBusy = false;
    this._renderSongs();
    this._pump();
  }

  _dropQueueItem(item) {
    const i = this._queue.indexOf(item);
    if (i >= 0) this._queue.splice(i, 1);
    if (item.li) { item.li.classList.add('leaving'); setTimeout(() => item.li && item.li.remove(), 300); }
  }

  _renderQueueItem(item) {
    const list = this._$('queue');
    if (!list) return;
    const { stage } = item;
    const withFile = !!(item.analysis || item.analysisName);
    const fr = FILE_STAGES[stage];
    const value = stage === 'waiting' || stage === 'unpaired' ? 0 : stage === 'error' ? 1
      : withFile && fr ? fr[0] + (fr[1] - fr[0]) * Math.max(0, Math.min(1, item.p || 0)) : overall(stage, item.p);
    const steps = withFile ? ['saving', 'decoding', 'done'] : ['saving', 'decoding', 'analyzing', 'done'];
    const stageLabel = stage === 'error' ? 'エラー' : stage === 'unpaired' ? '解析ファイルなし' : withFile && stage === 'decoding' ? '長さを確認中' : stageText(stage, item.p);
    const li = el('li', { class: `qitem q-${stage}${withFile ? ' q-file' : ''}`, dataset: { key: String(item.key), stage, kind: withFile ? 'file' : 'audio' } },
      el('div', { class: 'q-row' },
        el('span', { class: 'q-name', text: item.name }),
        el('span', { class: 'q-size', text: formatBytes(item.size) })),
      el('div', { class: 'q-row' },
        el('span', { class: 'q-stage', text: stageLabel }),
        stage === 'unpaired' ? el('button', { type: 'button', class: 'btn btn-small btn-primary', dataset: { action: 'q-analyse-here' }, text: 'この端末で解析して追加', on: { click: () => this._analyseHere(item) } }) : null,
        stage === 'waiting' ? el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'q-cancel' }, text: '取り消す', on: { click: () => this._dropQueueItem(item) } }) : null,
        stage === 'error' || stage === 'done' || stage === 'unpaired' ? el('button', { type: 'button', class: 'btn btn-small btn-ghost', dataset: { action: 'q-close' }, text: '閉じる', on: { click: () => this._dropQueueItem(item) } }) : null),
      stage === 'error' ? el('p', { class: 'q-error', role: 'alert', text: item.message || '取りこめませんでした' }) : null,
      stage === 'error' && item.problems ? el('ul', { class: 'q-problems' }, item.problems.slice(1).map((t) => el('li', { text: t }))) : null,
      stage === 'unpaired' ? el('p', { class: 'q-note', text: item.message }) : null,
      stage === 'done' && item.note ? el('p', { class: 'q-note', dataset: { note: '1' }, text: item.note }) : null,
      el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(value * 100)), 'aria-label': `${item.name} の進み具合` },
        el('span', { style: { width: `${(value * 100).toFixed(1)}%` } })),
      el('ol', { class: 'q-steps', 'aria-hidden': 'true' },
        steps.map((st, i, arr) => {
          const cur = arr.indexOf(stage);
          const text = withFile && st === 'decoding' ? '長さの確認' : STAGES[st].label.replace('中', '');
          return el('li', { class: cur > i || stage === 'done' ? 'past' : cur === i ? 'now' : '', text });
        })));
    if (item.li && item.li.isConnected) item.li.replaceWith(li); else list.append(li);
    item.li = li;
  }

  // -------------------------------------------------------------------------------------------------------------
  // Storage
  // -------------------------------------------------------------------------------------------------------------

  async _getDb() {
    if (this._db) return this._db;
    if (this._dbFailed) return null;
    try {
      const mod = await import('../store/db.js');
      this._db = mod.db;
      return this._db;
    } catch { this._dbFailed = true; return null; }
  }

  _refreshStorageSoon() {
    clearTimeout(this._storageTimer);
    this._storageTimer = setTimeout(() => this._refreshStorage(), 600);
  }

  async _refreshStorage() {
    const line = this._$('storage');
    if (!line) return;
    try {
      const db = await this._getDb();
      if (!db) throw new Error('no db');
      const est = await db.estimate();
      if (!est || !(est.quota > 0)) throw new Error('no estimate');
      let persisted = false;
      try { persisted = !!(await db.persisted()); } catch { /* unknown */ }
      this._$('storage-text').textContent = `保存に使っている容量：${formatBytes(est.usage || 0)} / 空き ${formatBytes(Math.max(0, est.quota - (est.usage || 0)))}`;
      const state = this._$('storage-state');
      state.textContent = persisted ? '保護されています' : '';
      state.classList.toggle('ok', persisted);
      this._$('persist').hidden = persisted;
      line.hidden = false;
    } catch {
      line.hidden = true;
    }
  }

  async _persist() {
    try {
      const db = await this._getDb();
      const ok = db && await db.persist();
      this.toast(ok ? '保存を保護しました。ブラウザが容量を空けるときも曲は消えません'
        : 'ブラウザが保護を許可しませんでした。よく使うと許可されることがあります');
    } catch { this.toast('保存を保護できませんでした'); }
    this._refreshStorage();
  }

  // -------------------------------------------------------------------------------------------------------------
  // Settings
  // -------------------------------------------------------------------------------------------------------------

  _initSettings() {
    const form = this._$('settings-form');
    if (!form || !this.settings) return;
    form.textContent = '';
    for (const g of SETTING_GROUPS) {
      const fs = el('fieldset', { class: 'set-group' }, el('legend', { text: g.title }));
      for (const row of g.rows) fs.append(this._settingRow(row));
      form.append(fs);
    }
    this._$('settings-reset')?.addEventListener('click', () => {
      this.settings.reset();
      this.toast('設定を初期状態にもどしました');
    });
    this._syncDepends();
  }

  _settingRow(row) {
    const id = `set-${row.key}`;
    const get = () => this.settings.get(row.key);
    const set = (v) => this.settings.set(row.key, v);
    const wrap = el('div', { class: `set-row set-${row.type}`, dataset: { key: row.key } });
    const labelId = `${id}-label`;
    const head = el('div', { class: 'set-head' },
      row.type === 'range' ? el('label', { id: labelId, for: id, class: 'set-label', text: row.label }) : el('span', { id: labelId, class: 'set-label', text: row.label }),
      row.type === 'range' ? el('output', { class: 'set-value', for: id, id: `${id}-out` }) : null);
    const hint = el('p', { class: 'set-hint', id: `${id}-hint`, text: row.hint });
    wrap.append(head);
    let update = () => {};

    if (row.type === 'range') {
      const decimals = (String(row.step).split('.')[1] || '').length;
      const snap = (v) => Math.min(row.max, Math.max(row.min, Number((Math.round(v / row.step) * row.step).toFixed(decimals))));
      const input = el('input', { type: 'range', id, min: row.min, max: row.max, step: row.step, 'aria-describedby': `${id}-hint` });
      const out = head.querySelector('output');
      const minus = el('button', { type: 'button', class: 'btn step', 'aria-label': `${row.label}を下げる`, text: '−' });
      const plus = el('button', { type: 'button', class: 'btn step', 'aria-label': `${row.label}を上げる`, text: '＋' });
      const show = (v) => { out.textContent = row.fmt(v); input.setAttribute('aria-valuetext', row.fmt(v)); input.style.setProperty('--fill', `${((v - row.min) / (row.max - row.min)) * 100}%`); };
      input.addEventListener('input', () => { const v = snap(Number(input.value)); show(v); set(v); });
      minus.addEventListener('click', () => set(snap(Number(get()) - row.step)));
      plus.addEventListener('click', () => set(snap(Number(get()) + row.step)));
      update = (v) => { v = Number(v); if (Number(input.value) !== v) input.value = String(v); show(v); minus.disabled = v <= row.min; plus.disabled = v >= row.max; };
      wrap.append(el('div', { class: 'set-ctl' }, minus, input, plus));
      this._settingCtl.set(row.key, { update, input, buttons: [minus, plus], row });
    } else if (row.type === 'toggle') {
      const btn = el('button', { type: 'button', id, class: 'switch', role: 'switch', 'aria-labelledby': labelId, 'aria-describedby': `${id}-hint` },
        el('span', { class: 'switch-track', 'aria-hidden': 'true' }, el('span', { class: 'switch-knob' })),
        el('span', { class: 'switch-text' }));
      btn.addEventListener('click', () => set(!get()));
      update = (v) => { btn.setAttribute('aria-checked', v ? 'true' : 'false'); btn.querySelector('.switch-text').textContent = v ? 'オン' : 'オフ'; };
      head.append(btn);
      this._settingCtl.set(row.key, { update, input: btn, row });
    } else if (row.type === 'seg' || row.type === 'palette') {
      const options = row.type === 'palette'
        ? [['env', 'ワールドに合わせる', null], ...Object.entries(PALETTES).map(([k, p]) => [k, p.name, p])]
        : row.options;
      const group = el('div', { class: `seg${row.type === 'palette' ? ' seg-palette' : ''}`, role: 'radiogroup', 'aria-labelledby': labelId, 'aria-describedby': `${id}-hint`, id });
      const btns = options.map(([value, text, pal]) => {
        const b = el('button', { type: 'button', role: 'radio', class: 'seg-btn', dataset: { value } },
          row.type === 'palette' ? el('span', { class: 'swatch', 'aria-hidden': 'true', style: pal ? { '--l': hex(pal.left), '--r': hex(pal.right) } : { '--l': '#ffa033', '--r': '#33ccff' } }, pal ? null : el('i', { text: '自' })) : null,
          el('span', { text }));
        b.addEventListener('click', () => set(value));
        b.addEventListener('keydown', (e) => {
          const i = btns.indexOf(b);
          const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          const nb = btns[(i + d + btns.length) % btns.length];
          nb.focus(); nb.click();
        });
        return b;
      });
      group.append(...btns);
      update = (v) => { for (const b of btns) { const on = b.dataset.value === v; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; } if (!btns.some((b) => b.dataset.value === v)) btns[0].tabIndex = 0; };
      wrap.append(group);
      this._settingCtl.set(row.key, { update, input: group, row });
    }
    wrap.append(hint);
    if (row.calib) wrap.append(this._calibBlock());
    update(get());
    return wrap;
  }

  // -------------------------------------------------------------------------------------------------------------
  // Timing calibration (js/audio/calibration.js): tap along with a click, the median lag is added to the offset
  // -------------------------------------------------------------------------------------------------------------

  _calibBlock() {
    const audio = this.audio;
    const believed = el('p', { class: 'set-hint calib-believed', id: 'calib-believed' });
    const showBelieved = () => {
      const ms = audio && Number.isFinite(audio.latency) ? Math.round(audio.latency * 1000) : null;
      believed.textContent = `音の遅れ（機器の申告）: ${ms === null ? '—' : ms + ' ms'}`;
    };
    showBelieved();
    setInterval(showBelieved, 1000);
    const startBtn = el('button', { type: 'button', id: 'calib-start', class: 'btn btn-cyan btn-small', text: 'タイミングを合わせる' });
    const ring = el('div', { class: 'calib-ring', 'aria-hidden': 'true' });
    const dot = el('div', { class: 'calib-dot', 'aria-hidden': 'true' });
    const pad = el('div', { class: 'calib-pad', id: 'calib-pad', role: 'button', tabindex: '0', 'aria-label': 'ここをタップ' }, ring, dot);
    const count = el('p', { class: 'calib-count', id: 'calib-count' });
    const result = el('p', { class: 'calib-result', id: 'calib-result', 'aria-live': 'polite' });
    const apply = el('button', { type: 'button', id: 'calib-apply', class: 'btn btn-primary btn-small', text: '適用' });
    const retry = el('button', { type: 'button', id: 'calib-retry', class: 'btn btn-small', text: 'やりなおす' });
    const cancel = el('button', { type: 'button', id: 'calib-cancel', class: 'btn btn-ghost btn-small', text: 'やめる' });
    const box = el('div', { class: 'calib', id: 'calib', hidden: true },
      el('p', { class: 'calib-how', text: `カチッという音に合わせて、スペースキー・クリック・タップで ${CAL_TAPS} 回たたいてください。輪が閉じる瞬間が、ゲームが思っている音の瞬間です（目より耳を信じて）。` }),
      pad, count, result, el('div', { class: 'calib-btns' }, apply, retry, cancel));
    const cal = new Calibration({ audio, settings: this.settings });
    this.calibration = cal;
    let raf = 0, lastP = 0, iv = 1 / 60;
    const frame = (p) => {
      if (lastP) iv += (Math.min(0.1, (p - lastP) / 1000) - iv) * 0.1;
      lastP = p;
      // the pulse is drawn for the moment this frame is seen (≈ 1.5 frames from now)
      const { u, flash } = cal.pulse(Math.min(0.04, Math.max(0.008, 1.5 * iv)));
      ring.style.transform = `scale(${(1 + 2.2 * u).toFixed(4)})`;
      ring.style.opacity = String(0.35 + 0.65 * (1 - u));
      dot.style.opacity = String(0.25 + 0.75 * flash);
      if (cal.state === 'running') raf = requestAnimationFrame(frame);
    };
    const render = () => {
      const st = cal.state;
      box.hidden = st === 'idle';
      startBtn.hidden = st !== 'idle';
      pad.classList.toggle('on', st === 'running');
      count.textContent = st === 'running' ? `${cal.taps} / ${CAL_TAPS}` : '';
      const r = cal.result;
      if (st === 'result') {
        result.textContent = r ? `${fmtMs(r.ms)}（適用すると ${appliedOffset(this.settings.get('audioOffsetMs'), r.ms)} ms）` : 'うまく測れませんでした。もう一度どうぞ。';
      } else result.textContent = '';
      apply.hidden = !(st === 'result' && r);
      retry.hidden = st !== 'result';
    };
    const start = () => { cal.start(); render(); cancelAnimationFrame(raf); lastP = 0; raf = requestAnimationFrame(frame); };
    startBtn.addEventListener('click', start);
    retry.addEventListener('click', start);
    cancel.addEventListener('click', () => { cal.cancel(); render(); });
    apply.addEventListener('click', () => {
      const v = cal.apply();
      render();
      if (v !== null) this.toast(`タイミング補正を ${signed(v, ' ms')} にしました`);
    });
    pad.addEventListener('pointerdown', (e) => { if (cal.state === 'running') { e.preventDefault(); cal.tap(e.timeStamp); } });
    addEventListener('keydown', (e) => {
      if (cal.state !== 'running' || (e.key !== ' ' && e.code !== 'Space') || e.repeat || this.root.hidden) return;
      e.preventDefault();
      cal.tap(e.timeStamp);
    });
    addEventListener('keyup', (e) => { if (cal.state === 'running' && (e.key === ' ' || e.code === 'Space')) e.preventDefault(); });
    cal.on('tap', render);
    cal.on('state', render);
    render();
    return el('div', { class: 'calib-wrap' }, believed, startBtn, box);
  }

  _syncDepends() {
    for (const [, c] of this._settingCtl) {
      const dep = c.row.dependsOn;
      if (!dep) continue;
      const on = this.settings.get(dep[0]) === dep[1];
      const row = c.input.closest('.set-row');
      row.classList.toggle('off', !on);
      c.input.disabled = !on;
      if (c.buttons) for (const b of c.buttons) b.disabled = !on || b.disabled;
      if (on) c.update(this.settings.get(c.row.key));
    }
  }

  _onSetting(e) {
    if (!e) return;
    const c = this._settingCtl.get(e.key);
    if (c) c.update(e.value);
    this._syncDepends();
  }

  // -------------------------------------------------------------------------------------------------------------
  // How to play, status
  // -------------------------------------------------------------------------------------------------------------

  _renderHowto() {
    const box = this._$('howto-weapons');
    if (!box) return;
    box.textContent = '';
    for (const id of WEAPON_ORDER) {
      const w = WEAPONS[id];
      if (!w) continue;
      box.append(el('article', { class: `weapon w-${id}` },
        el('div', { class: 'weapon-head' },
          el('span', { class: 'weapon-verb', text: KIND_VERB[w.kind] || '' }),
          el('div', {},
            el('h4', { text: w.name }),
            el('p', { class: 'weapon-en', text: w.en + (w.twoHanded ? ' · 両手' : '') }))),
        el('p', { class: 'weapon-how', text: w.how })));
    }
  }

  _renderStatus() {
    const off = this._$('status-offline'), build = this._$('status-build');
    const update = () => {
      const ctl = typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller;
      if (off) {
        off.textContent = ctl ? 'オフラインで遊べます' : 'もう一度開くと、オフラインでも遊べるようになります';
        off.classList.toggle('ok', !!ctl);
      }
    };
    update();
    try { navigator.serviceWorker && navigator.serviceWorker.addEventListener('controllerchange', update); } catch { /* ignore */ }
    if (build) build.textContent = typeof window !== 'undefined' && window.WAVEFORGE_BUILD ? `build ${window.WAVEFORGE_BUILD}` : '';
  }
}
