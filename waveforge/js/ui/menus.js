// js/ui/menus.js — the in-VR menus (browser only): the song select lobby (song list · song / difficulty / stage /
// PLAY · loadout / options / settings), loading, pause, results and message screens, built on the panel kit in
// vrui.js. Everything the player changes is written straight to `settings`; the choices drive events that main.js
// acts on (play, resume, restart, quit, back, loadout, preview).
import { Emitter } from '../core/events.js';
import { DIFFICULTIES, PALETTES, difficultyById } from '../core/constants.js';
import { WEAPONS, ONE_HANDED, LOADOUT_PRESETS, normalizeLoadout, loadoutName, loadoutKey } from '../core/weapons.js';
import { STAGE_ENVIRONMENTS, envById } from '../env/index.js';
import { Kit, ListView, button, toggle, segmented, cardGrid, slider, progressBar } from './vrui.js';
import {
  THEME, RANK_COLORS, rr, card, drawText, drawLabel, drawParagraph, textWidth, pill, drawRank, drawGem, drawSwatch,
  drawWeapon, drawIcon, withAlpha, fmtTime, fmtInt, css,
} from './vrui-draw.js';

const HAND_COL = [THEME.amber, THEME.cyan];
const HAND_JP = ['左手', '右手'];
const PANEL_Y = 1.45;
const EYE_Y = 1.6;
const SIDE_YAW = 35.5;
const SIDE_DIST = 2.3;
const CENTER_DIST = 2.2;
const PICKS = [...ONE_HANDED, 'staff'];
const COUNT_ROWS = [
  ['perfect', 'PERFECT', '#9dffd8'], ['great', 'GREAT', '#6fdcff'], ['good', 'GOOD', '#ffd28a'],
  ['bad', 'BAD', '#ff8aa0'], ['miss', 'MISS', '#8d99b0'],
];

function hashStr(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function signed(v, unit) { return `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v)}${unit}`; }

/**
 * The VR menus. Screens: 'songs' | 'loading' { title, sub } | 'pause' | 'results' { results, song, newBest } |
 * 'message' { title, text }. Events: play { songId, difficulty, loadout, envId } · resume · restart · quit · back ·
 * loadout { loadout } · preview { songId | null } · lesson (like play: practise the weapons held) · continue · giveup.
 */
export class Menus extends Emitter {
  /** @param {{rig: object, audio: object, library: object, settings: import('../core/settings.js').Settings}} opts */
  constructor(opts) {
    super();
    this.rig = opts.rig;
    this.audio = opts.audio;
    this.library = opts.library;
    this.settings = opts.settings;
    this.kit = new Kit({ rig: this.rig, audio: this.audio });
    /** @type {import('three').Group} */
    this.group = this.kit.group;
    this.group.visible = false;
    this.screen = null;
    this.data = null;
    this._visible = false;
    this._songs = [];
    this.sel = { songId: null, tab: 'loadout' };
    this._prog = { p: 0, label: '' };
    this._transient = [];
    this._selfSet = false;
    this._anim = null;
    this.pL = this.pC = this.pR = null;
    this.list = null;
    this._offs = [];
    if (this.library && this.library.on) this._offs.push(this.library.on('change', () => this._libChanged()));
    if (this.settings && this.settings.on) this._offs.push(this.settings.on('change', () => this._settingChanged()));
    this._readSongs();
  }

  /** What PLAY would start now: { songId, difficulty, loadout, envId }, with some of it given. */
  choice(over = {}) {
    const s = this._selSong() || this._songs.find((q) => q.status === 'ready') || {};
    return { songId: s.id, difficulty: difficultyById(this.settings.get('difficulty')).id, loadout: this._loadout(), envId: this._resolveEnv(s), ...over };
  }

  /** true while a screen is shown. */
  get visible() { return this._visible; }

  /**
   * Show a screen (replaces the current one).
   * @param {'songs'|'loading'|'pause'|'results'|'message'|'calibrate'|'fallen'} screen
   *   fallen: data { at, from, duration, song, continues }; buttons emit 'continue', 'restart', 'giveup'
   *   calibrate: data { text: () => string, phase: () => 'running'|'result', canApply: () => boolean }; buttons emit
   *   'calib' { action: 'apply' | 'retry' | 'cancel' } (main.js owns the calibration)
   * @param {object} [data]
   */
  show(screen, data = {}) {
    if (this.screen === 'songs' && screen !== 'songs' && this._visible) this.emit('preview', { songId: null });
    this._clearTransient();
    this.kit.reset();
    this.screen = screen;
    this.data = data || {};
    this._anim = null;
    const onSongs = screen === 'songs';
    if (onSongs) this._showSongs();
    else if (this.pL) this.pL.visible = this.pC.visible = this.pR.visible = false;
    if (screen === 'loading') this._showLoading();
    else if (screen === 'pause') this._showPause();
    else if (screen === 'results') this._showResults();
    else if (screen === 'fallen') this._showFallen();
    else if (screen === 'message') this._showMessage();
    else if (screen === 'calibrate') this._showCalib();
    else if (!onSongs) throw new Error(`unknown menu screen: ${screen}`);
    this.group.visible = true;
    this._visible = true;
  }

  /** Hide every panel (the screen is forgotten; show() again to come back). */
  hide() {
    if (this.screen === 'songs' && this._visible) this.emit('preview', { songId: null });
    this._visible = false;
    this.group.visible = false;
    this.kit.reset();
    this._clearTransient();
    if (this.pL) this.pL.visible = this.pC.visible = this.pR.visible = false;
    this.screen = null;
  }

  /** Redraw the calibration panel (its text / buttons follow the data getters). */
  refreshCalib() {
    const p = this._transient.find((q) => q.name === 'calibrate');
    if (p) p.invalidate();
  }

  /** Loading progress (0..1) and an optional stage label. */
  setProgress(p, label) {
    this._prog = { p: Math.max(0, Math.min(1, Number(p) || 0)), label: label === undefined ? this._prog.label : String(label) };
    const lp = this._transient.find((q) => q.name === 'loading');
    if (lp) lp.refresh('progress');
  }

  /** Per frame: pointers, hover, clicks, scrolling, animations. */
  update(dt) {
    if (!this._visible) return;
    this.kit.update(dt);
    if (this._anim) this._anim(dt);
  }

  /** Free everything. */
  dispose() {
    for (const off of this._offs) off();
    this._offs.length = 0;
    this._transient.length = 0;
    this.kit.dispose();
    this.group.removeFromParent();
    this.removeAllListeners();
  }

  // -------------------------------------------------------------------------------------------------------------
  // state helpers
  // -------------------------------------------------------------------------------------------------------------

  _set(key, value) {
    this._selfSet = true;
    try { this.settings.set(key, value); } finally { this._selfSet = false; }
  }

  _settingChanged() {
    if (this._selfSet || !this.pC) return;
    this.pC.invalidate();
    this.pR.invalidate();
    this.list.refresh();
  }

  _readSongs() {
    let list = [];
    try { list = (this.library && this.library.list && this.library.list()) || []; } catch (e) { console.error('[menus] library.list', e); }
    this._songs = list.filter(Boolean);
    const cur = this._songs.find((s) => s.id === this.sel.songId);
    if (!cur || cur.status !== 'ready') {
      const first = this._songs.find((s) => s.status === 'ready');
      // keep an analysing selection only if nothing is ready; otherwise move to a playable song
      this.sel.songId = first ? first.id : (cur ? cur.id : null);
    }
  }

  _libChanged() {
    const before = this.sel.songId;
    this._readSongs();
    if (!this.pL) return;
    this.list.setItems(this._listItems());
    this.pL.invalidate();
    this.pC.invalidate();
    if (this.screen === 'songs' && this._visible && before !== this.sel.songId) this.emit('preview', { songId: this.sel.songId });
  }

  _selSong() { return this._songs.find((s) => s.id === this.sel.songId) || null; }
  _loadout() { return normalizeLoadout(this.settings.get('loadout')); }

  /** The stage a song suits: its own `env` if that is a stage, else a stable pick by its id. */
  _songEnv(s) {
    if (s && s.env && STAGE_ENVIRONMENTS.some((e) => e.id === s.env)) return s.env;
    if (!s) return STAGE_ENVIRONMENTS[0].id;
    return STAGE_ENVIRONMENTS[hashStr(s.id) % STAGE_ENVIRONMENTS.length].id;
  }

  _resolveEnv(s) {
    const id = this.settings.get('envId');
    return id !== 'auto' && STAGE_ENVIRONMENTS.some((e) => e.id === id) ? id : this._songEnv(s);
  }

  _canPlay() { const s = this._selSong(); return !!s && s.status === 'ready'; }

  _select(id) {
    const s = this._songs.find((q) => q.id === id);
    if (!s || s.status !== 'ready' || id === this.sel.songId) return;
    this.sel.songId = id;
    this.list.refresh();
    this.pC.invalidate();
    this.emit('preview', { songId: id });
  }

  _setDifficulty(id) {
    this._set('difficulty', id);
    this.list.refresh();
    this.pC.invalidate();
  }

  _setLoadout(lo) {
    lo = normalizeLoadout(lo);
    if (loadoutKey(lo) === loadoutKey(this._loadout())) return;
    this._set('loadout', lo);
    this.emit('loadout', { loadout: { ...lo } });
    this.pR.invalidate();
    this.pC.invalidate();
  }

  _setHand(hand, id) {
    let lo = { ...this._loadout() };
    if (id === 'staff') lo = { left: 'staff', right: 'staff' };
    else {
      if (lo.left === 'staff') lo = { left: 'blade', right: 'blade' };
      if (hand === 0) lo.left = id; else lo.right = id;
    }
    this._setLoadout(lo);
  }

  _play() {
    const s = this._selSong();
    if (!s || s.status !== 'ready') return;
    this.emit('play', this.choice());
  }

  _clearTransient() {
    for (const p of this._transient) this.kit.removePanel(p);
    this._transient.length = 0;
  }

  _transientPanel(name, w, h) {
    const p = this.kit.addPanel({ width: w, height: h, name }).placeArc(0, CENTER_DIST, PANEL_Y, EYE_Y);
    this._transient.push(p);
    return p;
  }

  // -------------------------------------------------------------------------------------------------------------
  // songs screen
  // -------------------------------------------------------------------------------------------------------------

  _showSongs() {
    if (!this.pL) this._buildSongs();
    this._readSongs();
    this.list.setItems(this._listItems());
    this.pL.visible = this.pC.visible = this.pR.visible = true;
    this.pL.invalidate();
    this.pC.invalidate();
    this.pR.invalidate();
    if (this.sel.songId) this.list.reveal(this.sel.songId);
    this.emit('preview', { songId: this._canPlay() ? this.sel.songId : null });
  }

  _buildSongs() {
    const k = this.kit;
    this.pL = k.addPanel({ width: 1200, height: 1312, name: 'songs-list' }).placeArc(-SIDE_YAW, SIDE_DIST, PANEL_Y, EYE_Y);
    this.pC = k.addPanel({ width: 1392, height: 1312, name: 'songs-detail' }).placeArc(0, CENTER_DIST, PANEL_Y, EYE_Y);
    this.pR = k.addPanel({ width: 1200, height: 1312, name: 'songs-loadout', glassOpts: { accent: THEME.cyan } }).placeArc(SIDE_YAW, SIDE_DIST, PANEL_Y, EYE_Y);
    this.list = new ListView(this.pL, { id: 'songlist', x: 40, y: 150, w: 1100, h: 1124 });
    this.pL.setBuild((p, ctx) => this._buildList(p, ctx));
    this.pC.setBuild((p, ctx) => this._buildDetail(p, ctx));
    this.pR.setBuild((p, ctx) => this._buildRight(p, ctx));
  }

  _listItems() {
    const builtin = this._songs.filter((s) => s.source !== 'user');
    const user = this._songs.filter((s) => s.source === 'user');
    const items = [];
    const header = (jp, en, n) => ({ key: `h:${en}`, h: 76, draw: (ctx, x, y, w) => {
      drawLabel(ctx, jp, en, x + 12, y + 52, { size: 30, enSize: 24, color: THEME.dim });
      drawText(ctx, `${n}`, x + w - 12, y + 52, { size: 28, color: THEME.faint, align: 'right' });
    } });
    const row = (s) => ({ key: s.id, h: 126, song: s, disabled: s.status !== 'ready', onClick: (key) => this._select(key), draw: (ctx, x, y, w, h, it) => this._drawRow(ctx, x, y, w, h, it.song) });
    if (builtin.length) {
      items.push(header('付属曲', 'BUILT-IN', builtin.length));
      for (const s of builtin) items.push(row(s));
    }
    items.push(header('取りこんだ曲', 'UPLOADS', user.length));
    if (!user.length) {
      items.push({ key: 'hint', h: 160, draw: (ctx, x, y, w) => {
        rr(ctx, x + 8, y + 10, w - 16, 136, 18);
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = THEME.cardLine;
        ctx.stroke();
        ctx.setLineDash([]);
        drawIcon(ctx, 'add', x + 64, y + 78, 44, THEME.amber);
        drawParagraph(ctx, '曲の追加は、VR に入る前のページの『曲を追加』から', x + 112, y + 66, w - 150, { size: 30, color: THEME.dim, lineHeight: 42, maxLines: 2 });
      } });
    }
    for (const s of user) items.push(row(s));
    return items;
  }

  _drawRow(ctx, x, y, w, h, s) {
    const sel = s.id === this.sel.songId;
    const ready = s.status === 'ready';
    const cy = y + h / 2;
    if (sel) card(ctx, x + 4, y + 6, w - 8, h - 12, { r: 18, selected: true, color: THEME.cyan });
    else { ctx.fillStyle = THEME.line; ctx.fillRect(x + 24, y + h - 2, w - 48, 2); }
    drawGem(ctx, x + 60, cy, 36, s.hue || 0, { glow: sel, sat: ready ? 88 : 22 });
    const tx = x + 116, rightW = 250;
    drawText(ctx, s.title || '（無題）', tx, y + 56, { size: 40, weight: 700, color: ready ? THEME.text : THEME.dim, maxW: w - 116 - rightW });
    if (s.status === 'error') {
      drawIcon(ctx, 'warn', tx + 14, y + 91, 28, THEME.danger);
      drawText(ctx, s.error || '読みこめませんでした', tx + 40, y + 102, { size: 30, color: THEME.danger, maxW: w - 116 - 50 - 20 });
      return;
    }
    drawText(ctx, s.artist || '—', tx, y + 102, { size: 30, color: THEME.dim, maxW: w - 116 - rightW });
    const rx = x + w - 20;
    if (s.status === 'analyzing') {
      drawText(ctx, '解析中…', rx, cy + 11, { size: 30, weight: 700, color: THEME.amber, align: 'right' });
      drawIcon(ctx, 'spinner', rx - 150, cy, 34, THEME.amber, 0.15);
      return;
    }
    const best = s.best && s.best[this.settings.get('difficulty')];
    drawRank(ctx, best ? best.rank : '', rx - 44, cy, 52, { glow: !!(best && best.fullCombo) });
    if (best && best.fullCombo) drawText(ctx, 'FC', rx - 44, cy + 48, { size: 20, weight: 800, color: THEME.amber, align: 'center', ls: 2 });
    drawText(ctx, s.bpm > 0 ? `${Math.round(s.bpm)} BPM` : '— BPM', rx - 104, y + 56, { size: 30, color: THEME.dim, align: 'right' });
    drawText(ctx, fmtTime(s.duration), rx - 104, y + 102, { size: 30, color: THEME.dim, align: 'right' });
  }

  _buildList(p, ctx) {
    drawLabel(ctx, '曲をえらぶ', 'SONGS', 52, 104, { size: 56, enSize: 26, weight: 800 });
    const n = this._songs.length;
    drawText(ctx, `${n} 曲`, p.w - 56, 104, { size: 30, color: THEME.dim, align: 'right' });
    p.addList(this.list);
  }

  _buildDetail(p, ctx) {
    const s = this._selSong();
    const X = 52, IW = p.w - 104;
    const st = this.settings;
    if (s) {
      drawGem(ctx, X + 66, 152, 74, s.hue || 0, { glow: true });
      drawText(ctx, s.title || '（無題）', X + 168, 140, { size: 62, weight: 800, maxW: IW - 168 });
      drawText(ctx, s.artist || '—', X + 168, 196, { size: 34, color: THEME.dim, maxW: IW - 168 });
      let px = X + 168;
      const tags = [];
      if (s.genre) tags.push(s.genre);
      tags.push(s.bpm > 0 ? `${Math.round(s.bpm)} BPM` : '— BPM', fmtTime(s.duration), s.source === 'user' ? '取りこみ曲' : '付属曲');
      if (s.status === 'analyzing') tags.push('解析中…');
      for (const t of tags) px += pill(ctx, t, px, 222, 48, { size: 26, color: THEME.dim }) + 12;
    } else {
      drawText(ctx, this._songs.length ? '曲を選んでください' : '曲がありません', X, 150, { size: 56, weight: 800 });
      drawText(ctx, '曲の追加は、VR に入る前のページから', X, 210, { size: 32, color: THEME.dim, maxW: IW });
    }
    // difficulty
    drawLabel(ctx, '難易度', 'DIFFICULTY', X, 346, { size: 34, enSize: 24 });
    p.add(segmented({
      id: 'difficulty', x: X, y: 366, w: IW, h: 200, gap: 14,
      items: DIFFICULTIES.map((d) => ({ id: d.id, label: d.name, en: d.en })),
      get: () => difficultyById(st.get('difficulty')).id,
      set: (v) => this._setDifficulty(v),
      drawItem: (c, it, rc, sel) => this._drawDiff(c, it, rc, sel, s),
    }));
    // stage
    drawLabel(ctx, 'ステージ', 'STAGE', X, 626, { size: 34, enSize: 24 });
    const own = envById(this._songEnv(s));
    const items = [{ id: 'auto', name: 'おまかせ', en: 'AUTO', env: own }, ...STAGE_ENVIRONMENTS.map((e) => ({ id: e.id, name: e.name, en: e.en, env: e }))];
    const envSel = st.get('envId') === 'auto' || !envById(st.get('envId')) ? 'auto' : st.get('envId');
    p.add(cardGrid({
      id: 'stage', x: X, y: 646, w: IW, cols: 6, rowH: 176, gap: 14, items,
      isSelected: (it) => it.id === envSel,
      drawItem: (c, it, rc, sel) => this._drawStage(c, it, rc, sel),
      onPick: (it) => { this._set('envId', it.id); p.invalidate(); },
    }));
    const envNow = envById(envSel === 'auto' ? own.id : envSel);
    const desc = envSel === 'auto' ? `おまかせ：この曲に合う「${own.name}」` : `${envNow.name} ─ ${envNow.desc}`;
    drawText(ctx, desc, X + 4, 870, { size: 30, color: THEME.dim, maxW: IW });
    // loadout summary
    this._drawSummary(ctx, X, 900, IW, 150);
    // PLAY
    const d = difficultyById(st.get('difficulty'));
    p.add(button({
      id: 'play', x: X, y: 1078, w: IW, h: 190, style: 'primary', icon: 'play', label: 'PLAY', size: 78, enSize: 30,
      sub: s && s.status === 'ready' ? `${d.name} ・ ${loadoutName(this._loadout())} ・ ${envNow.name}` : s ? '解析が終わるまでお待ちください' : '曲を選んでください',
      disabled: () => !this._canPlay(),
      onClick: () => this._play(),
    }));
  }

  _drawDiff(ctx, it, rc, sel, s) {
    card(ctx, rc.x, rc.y, rc.w, rc.h, { r: 20, selected: sel, color: THEME.cyan });
    const cx = rc.x + rc.w / 2;
    drawText(ctx, it.en, cx, rc.y + 44, { size: 24, weight: 700, align: 'center', color: sel ? THEME.cyanHot : THEME.faint, ls: 3 });
    drawText(ctx, it.label, cx, rc.y + 98, { size: 42, weight: 800, align: 'center', color: sel ? THEME.text : THEME.dim, maxW: rc.w - 20 });
    const b = s && s.best && s.best[it.id];
    if (b) {
      drawRank(ctx, b.rank, rc.x + 52, rc.y + 148, 46, { glow: !!b.fullCombo });
      drawText(ctx, fmtInt(b.score), rc.x + 96, rc.y + 158, { size: 28, weight: 600, color: THEME.text, maxW: rc.w - 108 });
      if (b.fullCombo) drawText(ctx, 'FULL COMBO', rc.x + 96, rc.y + 186, { size: 20, weight: 800, color: THEME.amber, ls: 1.5, maxW: rc.w - 108 });
    } else {
      drawText(ctx, '未プレイ', cx, rc.y + 160, { size: 26, color: THEME.faint, align: 'center' });
    }
  }

  _drawStage(ctx, it, rc, sel) {
    card(ctx, rc.x, rc.y, rc.w, rc.h, { r: 18, selected: sel, color: THEME.cyan });
    const sx = rc.x + 10, sy = rc.y + 10, sw = rc.w - 20, sh = 104;
    if (it.env) drawSwatch(ctx, it.env, sx, sy, sw, sh, 12);
    if (it.id === 'auto') {
      rr(ctx, sx, sy, sw, sh, 12);
      ctx.fillStyle = 'rgba(5,8,16,0.45)';
      ctx.fill();
      drawIcon(ctx, 'auto', sx + sw / 2, sy + sh / 2, 50, THEME.amberHot);
    }
    drawText(ctx, it.name, rc.x + rc.w / 2, rc.y + 156, { size: 28, weight: 700, align: 'center', color: sel ? THEME.text : THEME.dim, maxW: rc.w - 14 });
  }

  _drawSummary(ctx, x, y, w, h) {
    const lo = this._loadout(), st = this.settings;
    card(ctx, x, y, w, h, { r: 20 });
    const cy = y + h / 2;
    if (lo.left === 'staff') {
      drawWeapon(ctx, 'staff', x + 90, cy, 112, HAND_COL[0], { color2: HAND_COL[1] });
      drawText(ctx, '両手 BOTH HANDS', x + 170, cy - 14, { size: 24, weight: 600, color: THEME.faint, ls: 1 });
      drawText(ctx, WEAPONS.staff.name, x + 170, cy + 30, { size: 36, weight: 700, maxW: 360 });
    } else {
      for (let i = 0; i < 2; i++) {
        const bx = x + i * 380;
        drawWeapon(ctx, i ? lo.right : lo.left, bx + 84, cy, 96, HAND_COL[i]);
        drawText(ctx, `${HAND_JP[i]} ${i ? 'RIGHT' : 'LEFT'}`, bx + 150, cy - 14, { size: 24, weight: 600, color: withAlpha(HAND_COL[i], 0.9), ls: 1 });
        drawText(ctx, WEAPONS[i ? lo.right : lo.left].name, bx + 150, cy + 30, { size: 36, weight: 700, maxW: 220 });
      }
    }
    const rx = x + w - 28;
    drawText(ctx, `速さ ×${Number(st.get('speedScale')).toFixed(2)}`, rx, cy - 8, { size: 30, weight: 600, align: 'right' });
    const tags = [];
    if (st.get('noFail')) tags.push('NO FAIL');
    if (!st.get('walls')) tags.push('壁なし');
    if (!st.get('mines')) tags.push('地雷なし');
    drawText(ctx, tags.join(' ・ ') || 'オプションなし', rx, cy + 34, { size: 24, weight: 700, color: tags.length ? THEME.amber : THEME.faint, align: 'right', ls: 1 });
  }

  _buildRight(p, ctx) {
    p.add(segmented({
      id: 'tabs', x: 40, y: 40, w: p.w - 80, h: 104, gap: 8, style: 'tab',
      items: [{ id: 'loadout', label: '武器', en: 'LOADOUT' }, { id: 'options', label: 'オプション', en: 'OPTIONS' }, { id: 'settings', label: '設定', en: 'SETTINGS' }],
      get: () => this.sel.tab,
      set: (v) => { this.sel.tab = v; p.invalidate(); },
    }));
    ctx.fillStyle = THEME.line;
    ctx.fillRect(40, 154, p.w - 80, 2);
    if (this.sel.tab === 'options') this._buildOptions(p, ctx);
    else if (this.sel.tab === 'settings') this._buildSettings(p, ctx);
    else this._buildLoadout(p, ctx);
  }

  _buildLoadout(p, ctx) {
    const X = 40, IW = p.w - 80;
    const lo = this._loadout();
    p.add(cardGrid({
      id: 'presets', x: X, y: 176, w: IW, cols: 4, rowH: 186, gap: 14, items: LOADOUT_PRESETS,
      isSelected: (it) => it.left === lo.left && it.right === lo.right,
      onPick: (it) => this._setLoadout({ left: it.left, right: it.right }),
      drawItem: (c, it, rc, sel) => {
        card(c, rc.x, rc.y, rc.w, rc.h, { r: 18, selected: sel, color: THEME.cyan });
        if (it.left === 'staff') drawWeapon(c, 'staff', rc.x + rc.w / 2, rc.y + 64, 110, HAND_COL[0], { color2: HAND_COL[1] });
        else {
          drawWeapon(c, it.left, rc.x + rc.w * 0.3, rc.y + 64, 88, HAND_COL[0]);
          drawWeapon(c, it.right, rc.x + rc.w * 0.7, rc.y + 64, 88, HAND_COL[1]);
        }
        drawText(c, it.name, rc.x + rc.w / 2, rc.y + 140, { size: 32, weight: 700, align: 'center', color: sel ? THEME.text : THEME.dim, maxW: rc.w - 16 });
        drawText(c, it.en, rc.x + rc.w / 2, rc.y + 172, { size: 24, weight: 600, align: 'center', color: sel ? THEME.cyanHot : THEME.faint, ls: 1, maxW: rc.w - 16 });
      },
    }));
    for (let hand = 0; hand < 2; hand++) {
      const y0 = hand ? 830 : 614;
      drawLabel(ctx, HAND_JP[hand], hand ? 'RIGHT HAND' : 'LEFT HAND', X + 4, y0, { size: 32, enSize: 24, enColor: withAlpha(HAND_COL[hand], 0.85) });
      p.add(segmented({
        id: hand ? 'right' : 'left', x: X, y: y0 + 16, w: IW, h: 150, gap: 12,
        items: PICKS.map((id) => ({ id, label: WEAPONS[id].name })),
        get: () => (hand ? this._loadout().right : this._loadout().left),
        set: (id) => this._setHand(hand, id),
        drawItem: (c, it, rc, sel) => {
          card(c, rc.x, rc.y, rc.w, rc.h, { r: 18, selected: sel, color: HAND_COL[hand] });
          drawWeapon(c, it.id, rc.x + rc.w / 2, rc.y + 60, 78, HAND_COL[hand], { color2: HAND_COL[1 - hand], dim: !sel });
          drawText(c, it.label, rc.x + rc.w / 2, rc.y + 132, { size: 28, weight: 700, align: 'center', color: sel ? THEME.text : THEME.dim, maxW: rc.w - 10 });
        },
      }));
    }
    // how-to of the chosen weapons
    const y = 1016;
    card(ctx, X, y, IW, 272, { r: 20, fill: 'rgba(255,179,71,0.05)' });
    const entries = lo.left === lo.right ? [[lo.left === 'staff' ? '両手' : '両手とも', lo.left, THEME.amber]] : [[HAND_JP[0], lo.left, HAND_COL[0]], [HAND_JP[1], lo.right, HAND_COL[1]]];
    let ty = y + 50;
    for (const [jp, id, col] of entries) {
      const W = WEAPONS[id];
      drawText(ctx, `${jp}・${W.name}`, X + 28, ty, { size: 30, weight: 700, color: col });
      ty = drawParagraph(ctx, this._how(id), X + 28, ty + 42, IW - 56 - 300, { size: 30, color: THEME.text, lineHeight: 38, maxLines: entries.length > 1 ? 2 : 4 }) + 10;
    }
    p.add(button({ id: 'lesson', x: X + IW - 304, y: y + 76, w: 280, h: 120, label: 'れんしゅう', en: 'LESSON', size: 34, enSize: 22,
      disabled: () => !this._canPlay(), onClick: () => this.emit('lesson', this.choice()) }));
  }

  /** How a weapon is used — with a mouse or a finger in the window. */
  _how(id) { return (this.rig.mode === 'desktop' && WEAPONS[id].pointer) || WEAPONS[id].how; }

  _buildOptions(p, ctx) {
    const X = 40, IW = p.w - 80, st = this.settings;
    const flag = (id, y, label, en, desc) => p.add(toggle({
      id, x: X, y, w: IW, h: 124, label, en, desc, get: () => !!st.get(id),
      set: (v) => { this._set(id, v); this.pC.invalidate(); },
    }));
    flag('noFail', 176, 'ノーフェイル', 'NO FAIL', 'ライフが 0 でも最後まで（やさしいは、いつもそうです）');
    flag('walls', 314, '障壁', 'WALLS', 'よけて通る光の壁（むずかしい以上）');
    flag('mines', 452, '不協和', 'MINES', 'さわってはいけない音晶（むずかしい以上）');
    p.add(slider({
      id: 'speedScale', x: X, y: 600, w: IW, h: 150, label: 'ノーツの速さ', en: 'SPEED', min: 0.7, max: 1.4, step: 0.05, mark: 1,
      get: () => st.get('speedScale'), set: (v) => { this._set('speedScale', v); this.pC.invalidate(); }, fmt: (v) => `×${v.toFixed(2)}`,
    }));
    drawLabel(ctx, 'ノーツの色', 'PALETTE', X + 4, 806, { size: 32, enSize: 24 });
    const own = envById(this._resolveEnv(this._selSong()));
    const items = [{ id: 'env', name: 'ステージの色', pal: own.palette }, ...Object.entries(PALETTES).map(([id, pal]) => ({ id, name: pal.name, pal }))];
    const cur = st.get('palette') in PALETTES ? st.get('palette') : 'env';
    p.add(cardGrid({
      id: 'palette', x: X, y: 826, w: IW, cols: 4, rowH: 150, gap: 14, items,
      isSelected: (it) => it.id === cur,
      onPick: (it) => { this._set('palette', it.id); p.invalidate(); },
      drawItem: (c, it, rc, sel) => {
        card(c, rc.x, rc.y, rc.w, rc.h, { r: 18, selected: sel, color: THEME.cyan });
        const cx = rc.x + rc.w / 2, cy = rc.y + 58;
        for (let i = 0; i < 2; i++) {
          c.beginPath();
          c.arc(cx + (i ? 30 : -30), cy, 28, 0, Math.PI * 2);
          c.fillStyle = css(i ? it.pal.right : it.pal.left);
          c.shadowColor = css(i ? it.pal.right : it.pal.left, 0.8);
          c.shadowBlur = 14;
          c.fill();
          c.shadowBlur = 0;
          c.shadowColor = 'transparent';
        }
        if (it.id === 'env') drawIcon(c, 'auto', rc.x + 30, rc.y + 30, 26, THEME.amberHot);
        drawText(c, it.name, cx, rc.y + 128, { size: 28, weight: 700, align: 'center', color: sel ? THEME.text : THEME.dim, maxW: rc.w - 12 });
      },
    }));
    drawText(ctx, '左手は暖色・右手は寒色', X + IW - 4, 806, { size: 26, color: THEME.dim, align: 'right', maxW: IW - 360 });
    drawLabel(ctx, 'ノーツの形', 'NOTE SHAPE', X + 4, 1214, { size: 32, enSize: 24 });
    p.add(segmented({
      id: 'noteShape', x: X + IW - 600, y: 1164, w: 600, h: 76, gap: 10, size: 28,
      items: [{ id: 'cube', label: '立方体（標準）' }, { id: 'flat', label: '平面' }],
      get: () => (st.get('noteShape') === 'flat' ? 'flat' : 'cube'),
      set: (v) => { this._set('noteShape', v); p.refresh('noteShape'); },
    }));
    drawText(ctx, '立方体は当たり判定も箱の形です', X + 4, 1282, { size: 26, color: THEME.faint, maxW: IW });
  }

  _buildSettings(p, ctx) {
    const X = 40, IW = p.w - 80, st = this.settings;
    const pct = (v) => `${Math.round(v * 100)}%`;
    const sl = (o) => p.add(slider({ x: X, w: IW, get: () => st.get(o.id), set: (v) => this._set(o.id, v), ...o }));
    sl({ id: 'musicVolume', y: 176, h: 128, label: '音楽の音量', en: 'MUSIC', min: 0, max: 1, step: 0.05, fmt: pct });
    sl({ id: 'sfxVolume', y: 316, h: 128, label: '効果音の音量', en: 'SFX', min: 0, max: 1, step: 0.05, fmt: pct });
    const lat = this.audio && Number.isFinite(this.audio.latency) ? `${Math.round(this.audio.latency * 1000)} ms` : '—';
    sl({ id: 'audioOffsetMs', y: 456, h: 166, w: IW - 356, label: 'タイミング調整', en: 'OFFSET', min: -300, max: 300, step: 5, mark: 0,
      desc: `音の遅れ（機器の申告）: ${lat}　遅れて聞こえたら＋`, fmt: (v) => signed(v, ' ms') });
    p.add(button({ id: 'calibrate', x: X + IW - 340, y: 456, w: 340, h: 166, label: 'タイミングを合わせる', en: 'CALIBRATE', size: 28, onClick: () => this.emit('calibrate', {}) }));
    drawLabel(ctx, '目の高さ', 'EYE HEIGHT', X + 4, 690, { size: 32, enSize: 24 });
    p.add(segmented({
      id: 'heightMode', x: X + IW - 520, y: 640, w: 520, h: 76, gap: 10, size: 30,
      items: [{ id: 'auto', label: '自動' }, { id: 'manual', label: '手動' }],
      get: () => (st.get('heightMode') === 'manual' ? 'manual' : 'auto'),
      set: (v) => { this._set('heightMode', v); p.refresh('eyeHeightCm'); },
    }));
    sl({ id: 'eyeHeightCm', y: 730, h: 128, label: '手動の目の高さ', en: 'CM', min: 100, max: 200, step: 1, fmt: (v) => `${Math.round(v)} cm`,
      disabled: () => st.get('heightMode') !== 'manual' });
    sl({ id: 'bladeTiltDeg', y: 870, h: 128, label: '刃の角度', en: 'BLADE TILT', min: -30, max: 60, step: 5, mark: 20, fmt: (v) => signed(v, '°') });
    sl({ id: 'haptics', y: 1010, h: 128, label: '振動', en: 'VIBRATION', min: 0, max: 1, step: 0.1, fmt: (v) => (v > 0 ? pct(v) : 'オフ') });
    drawText(ctx, '自動：曲の始まりにヘッドセットの高さを測ります', X + 4, 1196, { size: 28, color: THEME.faint, maxW: IW });
  }

  // -------------------------------------------------------------------------------------------------------------
  // loading · pause · message
  // -------------------------------------------------------------------------------------------------------------

  _showLoading() {
    const d = this.data;
    const lo0 = this._loadout();
    const p = this._transientPanel('loading', 1434, lo0.left === lo0.right ? 730 : 880);
    p.setBuild((pp, ctx) => {
      const X = 64, IW = pp.w - 128;
      drawText(ctx, 'NOW LOADING', X, 96, { size: 26, weight: 700, color: THEME.amber, ls: 4 });
      drawText(ctx, d.title || '読みこみ中', X, 172, { size: 60, weight: 800, maxW: IW });
      if (d.sub) drawText(ctx, d.sub, X, 226, { size: 32, color: THEME.dim, maxW: IW });
      pp.add(progressBar({ id: 'progress', x: X, y: 262, w: IW, h: 96, get: () => this._prog }));
      ctx.fillStyle = THEME.line;
      ctx.fillRect(X, 408, IW, 2);
      drawLabel(ctx, 'ヒント', 'TIPS', X, 470, { size: 32, enSize: 24 });
      const lo = this._loadout();
      const ids = lo.left === lo.right ? [lo.left] : [lo.left, lo.right];
      let y = 516;
      ids.forEach((id, i) => {
        const col = ids.length === 1 ? THEME.amber : HAND_COL[i];
        drawWeapon(ctx, id, X + 56, y + 58, 100, col, { color2: HAND_COL[1] });
        const who = ids.length === 1 ? (id === 'staff' ? '両手' : '両手とも') : HAND_JP[i];
        drawText(ctx, `${who}・${WEAPONS[id].name}`, X + 140, y + 30, { size: 30, weight: 700, color: col });
        drawParagraph(ctx, this._how(id), X + 140, y + 74, IW - 140, { size: 30, lineHeight: 40, maxLines: 2 });
        y += 150;
      });
    });
  }

  _showPause() {
    const p = this._transientPanel('pause', 1024, 880);
    p.setBuild((pp, ctx) => {
      drawText(ctx, '一時停止', pp.w / 2, 118, { size: 60, weight: 800, align: 'center' });
      drawText(ctx, 'PAUSED', pp.w / 2, 162, { size: 26, weight: 700, color: THEME.amber, align: 'center', ls: 5 });
      const bx = 112, bw = pp.w - 224;
      pp.add(button({ id: 'resume', x: bx, y: 214, w: bw, h: 172, style: 'primary', icon: 'play', label: 'つづける', en: 'RESUME', size: 50, onClick: () => this.emit('resume', {}) }));
      pp.add(button({ id: 'restart', x: bx, y: 412, w: bw, h: 172, icon: 'retry', label: 'やりなおす', en: 'RESTART', size: 46, onClick: () => this.emit('restart', {}) }));
      pp.add(button({ id: 'quit', x: bx, y: 610, w: bw, h: 172, icon: 'x', label: 'やめる', en: 'QUIT', size: 46, sound: 'ui_back', onClick: () => this.emit('quit', {}) }));
    });
  }

  /** After a fall: how far it went, and the way back in. */
  _showFallen() {
    const d = this.data, dur = Math.max(1, d.duration || 1), left = Math.max(0, dur - d.at);
    const p = this._transientPanel('fallen', 1180, d.continues >= 2 ? 930 : 880);
    p.setBuild((pp, ctx) => {
      const X = 80, IW = pp.w - 160, cx = pp.w / 2;
      const near = d.at / dur >= 0.6;
      drawText(ctx, near ? 'SO CLOSE' : 'NICE TRY', cx, 96, { size: 26, weight: 700, color: THEME.amber, align: 'center', ls: 5 });
      drawText(ctx, near ? `あと ${Math.max(1, Math.round(left))} 秒だった！` : `${fmtTime(d.at)} まで来た`, cx, 184, { size: 72, weight: 800, align: 'center', maxW: IW });
      // the song as a line: played, the place to go on from, the rest
      const y = 262, at = X + IW * Math.min(1, d.at / dur), from = X + IW * Math.min(1, d.from / dur);
      rr(ctx, X, y, IW, 14, 7); ctx.fillStyle = THEME.well; ctx.fill();
      rr(ctx, X, y, Math.max(14, at - X), 14, 7); ctx.fillStyle = withAlpha(THEME.amber, 0.5); ctx.fill();
      rr(ctx, from, y, Math.max(14, at - from), 14, 7); ctx.fillStyle = THEME.cyan; ctx.fill();
      ctx.beginPath(); ctx.arc(from, y + 7, 15, 0, Math.PI * 2); ctx.fillStyle = THEME.cyan; ctx.fill();
      drawText(ctx, `${fmtTime(d.from)} から`, Math.max(X + 70, Math.min(X + IW - 70, from)), y + 62, { size: 30, weight: 700, color: THEME.cyanHot, align: 'center' });
      pp.add(button({ id: 'continue', x: X, y: 366, w: IW, h: 190, style: 'primary', icon: 'play', label: 'ここから つづける', en: 'CONTINUE', size: 56, onClick: () => this.emit('continue', {}) }));
      const bw = (IW - 24) / 2;
      pp.add(button({ id: 'restart', x: X, y: 584, w: bw, h: 160, icon: 'retry', label: '最初から', en: 'RESTART', size: 42, onClick: () => this.emit('restart', {}) }));
      pp.add(button({ id: 'giveup', x: X + bw + 24, y: 584, w: bw, h: 160, icon: 'list', label: '結果を見る', en: 'RESULTS', size: 42, sound: 'ui_back', onClick: () => this.emit('giveup', {}) }));
      drawText(ctx, 'つづけると、ライフが戻ります。記録には残りません', cx, 830, { size: 32, color: THEME.dim, align: 'center', maxW: IW });
      if (d.continues >= 2) drawText(ctx, `${d.continues} 回目のつづき。ひとつやさしくしても楽しいよ`, cx, 884, { size: 30, color: THEME.amberHot, align: 'center', maxW: IW });
    });
  }

  _showCalib() {
    const d = this.data;
    // low and close, under the pulsing ring that main.js shows ~2 m ahead at eye height
    const p = this.kit.addPanel({ width: 1228, height: 560, name: 'calibrate' }).placeArc(0, 1.9, 0.95, EYE_Y);
    this._transient.push(p);
    p.setBuild((pp, ctx) => {
      const X = 64, IW = pp.w - 128;
      const phase = d.phase ? d.phase() : 'running';
      drawLabel(ctx, 'タイミングを合わせる', 'CALIBRATE', X, 96, { size: 46, enSize: 26 });
      drawParagraph(ctx, d.text ? d.text() : '', X, 170, IW, { size: 34, lineHeight: 48, maxLines: 4, color: THEME.text });
      const act = (action) => () => this.emit('calib', { action });
      if (phase === 'result') {
        const canApply = d.canApply ? d.canApply() : false;
        const bw = (IW - 40) / 3;
        if (canApply) pp.add(button({ id: 'calib-apply', x: X, y: 380, w: bw, h: 130, style: 'primary', label: '適用', size: 46, onClick: act('apply') }));
        pp.add(button({ id: 'calib-retry', x: X + bw + 20, y: 380, w: bw, h: 130, icon: 'retry', label: 'やりなおす', size: 40, onClick: act('retry') }));
        pp.add(button({ id: 'calib-cancel', x: X + 2 * (bw + 20), y: 380, w: bw, h: 130, label: 'やめる', size: 40, sound: 'ui_back', onClick: act('cancel') }));
      } else {
        pp.add(button({ id: 'calib-cancel', x: (pp.w - 400) / 2, y: 380, w: 400, h: 130, label: 'やめる', size: 40, sound: 'ui_back', onClick: act('cancel') }));
      }
    });
  }

  _showMessage() {
    const d = this.data;
    const p = this._transientPanel('message', 1228, 720);
    p.setBuild((pp, ctx) => {
      const X = 64, IW = pp.w - 128;
      drawText(ctx, d.title || 'お知らせ', X, 128, { size: 54, weight: 800, maxW: IW });
      drawParagraph(ctx, d.text || '', X, 210, IW, { size: 34, lineHeight: 50, maxLines: 6, color: THEME.text });
      pp.add(button({ id: 'ok', x: (pp.w - 440) / 2, y: 540, w: 440, h: 130, style: 'primary', label: 'OK', size: 52, onClick: () => this.emit('back', {}) }));
    });
  }

  // -------------------------------------------------------------------------------------------------------------
  // results
  // -------------------------------------------------------------------------------------------------------------

  _showResults() {
    const d = this.data || {};
    const r = d.results || {};
    const song = d.song || null;
    const p = this._transientPanel('results', 1640, 1400);
    this._resultsPanel = p;
    const counts = { perfect: 0, great: 0, good: 0, bad: 0, miss: 0, ...(r.counts || {}) };
    const rank = r.rank || (r.failed ? 'F' : '');
    p.setBuild((pp, ctx) => {
      const X = 64;
      drawText(ctx, r.failed ? 'FAILED ・ ここまで' : 'RESULTS', X, 90, { size: 26, weight: 700, color: r.failed ? THEME.danger : THEME.amber, ls: 5 });
      drawText(ctx, (song && song.title) || '—', X, 158, { size: 54, weight: 800, maxW: pp.w - 2 * X });
      const diff = difficultyById(r.difficulty || this.settings.get('difficulty'));
      const lo = normalizeLoadout(r.loadout || this._loadout());
      drawText(ctx, `${diff.name} ${diff.en} ・ ${loadoutName(lo)}${song && song.artist ? ` ・ ${song.artist}` : ''}`, X, 208, { size: 30, color: THEME.dim, maxW: pp.w - 2 * X });
      // left column: the rank (its letter is a separate animated quad), percent, badges
      card(ctx, X, 240, 540, 500, { r: 28, fill: 'rgba(4,6,13,0.55)' });
      drawText(ctx, 'RANK', X + 270, 290, { size: 24, weight: 700, color: THEME.faint, align: 'center', ls: 5 });
      const pc = Math.max(0, Number(r.percent) || 0) * 100;
      drawText(ctx, `${pc.toFixed(1)}%`, X + 270, 836, { size: 72, weight: 800, align: 'center' });
      let by = 870;
      if (r.fullCombo) {
        const w = textWidth(ctx, 'FULL COMBO', { size: 32, weight: 800, ls: 3 }) + 56;
        rr(ctx, X + 270 - w / 2, by, w, 58, 29);
        ctx.fillStyle = THEME.amber;
        ctx.shadowColor = withAlpha(THEME.amber, 0.7);
        ctx.shadowBlur = 16;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        drawText(ctx, 'FULL COMBO', X + 270, by + 41, { size: 32, weight: 800, color: THEME.ink, align: 'center', ls: 3 });
        by += 80;
      }
      if (r.continues) drawText(ctx, `つづき ${r.continues} 回（記録なし）`, X + 270, by + 40, { size: 32, weight: 700, color: THEME.dim, align: 'center', maxW: 540 });
      if (d.newBest) {
        drawIcon(ctx, 'crown', X + 270 - 150, by + 26, 36, THEME.amberHot);
        drawText(ctx, '自己ベスト更新！', X + 270 + 20, by + 40, { size: 38, weight: 800, color: THEME.amberHot, align: 'center', glow: withAlpha(THEME.amber, 0.8), glowBlur: 14 });
      }
      // right column
      const RX = 680, RW = pp.w - RX - X;
      drawLabel(ctx, 'スコア', 'SCORE', RX, 290, { size: 30, enSize: 24, color: THEME.dim });
      drawText(ctx, fmtInt(r.score), RX, 392, { size: 100, weight: 800, color: THEME.text, glow: withAlpha(THEME.cyan, 0.35), glowBlur: 20 });
      drawLabel(ctx, '最大コンボ', 'MAX COMBO', RX, 466, { size: 30, enSize: 24, color: THEME.dim });
      drawText(ctx, fmtInt(r.maxCombo), RX + RW, 470, { size: 48, weight: 800, align: 'right' });
      ctx.fillStyle = THEME.line;
      ctx.fillRect(RX, 498, RW, 2);
      const total = Math.max(1, COUNT_ROWS.reduce((a, [k]) => a + (counts[k] || 0), 0));
      COUNT_ROWS.forEach(([k, en, col], i) => {
        const y = 552 + i * 54;
        drawText(ctx, en, RX, y, { size: 30, weight: 800, color: col, ls: 2 });
        const bx = RX + 220, bw = RW - 220 - 130;
        rr(ctx, bx, y - 18, bw, 12, 6);
        ctx.fillStyle = THEME.well;
        ctx.fill();
        const f = (counts[k] || 0) / total;
        if (f > 0) { rr(ctx, bx, y - 18, Math.max(12, bw * f), 12, 6); ctx.fillStyle = withAlpha(col, 0.85); ctx.fill(); }
        drawText(ctx, fmtInt(counts[k]), RX + RW, y, { size: 34, weight: 700, align: 'right' });
      });
      this._drawTiming(ctx, RX, 830, RW, r.timing);
      this._drawTimingLine(pp, ctx, X, 1010, pp.w - 2 * X, d.timing);
      pp.add(button({ id: 'retry', x: X, y: 1190, w: 740, h: 160, icon: 'retry', label: 'もう一度', en: 'RETRY', size: 50, onClick: () => this.emit('restart', {}) }));
      pp.add(button({ id: 'songs', x: pp.w - X - 740, y: 1190, w: 740, h: 160, style: 'primary', icon: 'list', label: '曲をえらぶ', en: 'SONGS', size: 50, sound: 'ui_back', onClick: () => this.emit('back', {}) }));
    });
    // the big rank letter: its own small quad so that it can animate without redrawing the panel
    const rp = this.kit.addPanel({ width: 520, height: 440, glass: false, name: 'rank' });
    this._transient.push(rp);
    p.mesh.add(rp.mesh);
    rp.mesh.renderOrder = 51;               // over the results glass (same plane band)
    p.local(X_RANK, 500, rp.mesh.position, 0.004);
    rp.setBuild((pp, ctx) => {
      const col = RANK_COLORS[rank] || THEME.text;
      const g = ctx.createRadialGradient(260, 220, 0, 260, 220, 220);
      g.addColorStop(0, withAlpha(col, 0.28));
      g.addColorStop(1, withAlpha(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, pp.w, pp.h);
      drawRank(ctx, rank || '—', 260, 222, 300, { glow: true });
    });
    rp.mesh.scale.setScalar(1.6);
    rp.material.opacity = 0;
    let t = 0, revealed = false, best = false;
    this._anim = (dt) => {
      t += dt;
      const k = Math.max(0, Math.min(1, (t - 0.35) / 0.45));
      const e = 1 - Math.pow(1 - k, 3);
      rp.mesh.scale.setScalar(1 + 0.6 * (1 - e));
      rp.material.opacity = e;
      if (k > 0 && !revealed) { revealed = true; this.kit.sfx('rank'); }
      if (d.newBest && !best && t > 1.3) { best = true; this.kit.sfx('new_best'); }
      if (k >= 1 && (!d.newBest || best)) this._anim = null;
    };
  }

  /** The results screen's timing line (and buttons) after main.js updated a correction. */
  updateTiming(timing) {
    if (this.screen !== 'results' || !this.data) return;
    this.data.timing = timing;
    if (this._resultsPanel) this._resultsPanel.invalidate();
  }

  /**
   * One line about the automatic timing correction (js/game/autotiming.js; main.js learnTiming): what was measured and
   * what was done. Automatic setting off: the tendency + 「この曲を補正」. A global suggestion: a second line + one button.
   */
  _drawTimingLine(pp, ctx, x, y, w, t) {
    if (!t || !t.summary) return;
    const s = t.summary, d = t.decision || {};
    const med = Math.round(s.median), abs = Math.abs(med);
    const dir = med < 0 ? '早め' : '遅め';
    let text, button1 = null;
    if (t.applied) text = `タイミング：平均 ${abs} ms ${dir} → この曲を ${Math.abs(t.applied)} ms 補正しました`;
    else if (!s.n) text = 'タイミング：この武器では測っていません';
    else if (d.reason === 'bot') text = `タイミング：オート演奏は補正に使いません（${signed(med, ' ms')}）`;
    else if (d.reason === 'few') text = `タイミング：打った数が少ないので補正しません（${s.n} 回）`;
    else if (d.reason === 'scattered') text = `タイミング：ばらつきが大きいので補正しません（±${Math.round(s.spread)} ms）`;
    else if (d.tendency === 'ok' || d.reason === 'unsure') text = `タイミング：ほぼぴったり（${signed(med, ' ms')}）`;
    else if (d.reason === 'cap') text = `タイミング：平均 ${abs} ms ${dir}（この曲の補正は上限 ${signed(t.offsetMs, ' ms')} です）`;
    else if (!t.auto && d.stepMs) {
      text = `タイミング：平均 ${abs} ms ${dir}`;
      button1 = button({ id: 'timing-song', x: x + w - 380, y: y + 4, w: 380, h: 64, label: `この曲を補正（${signed(d.stepMs, ' ms')}）`, size: 26, onClick: () => this.emit('timing', { action: 'song' }) });
    } else text = `タイミング：平均 ${abs} ms ${dir}`;
    if (t.globalApplied) text += `　全体の補正を ${signed(t.globalApplied, ' ms')} 動かしました`;
    drawText(ctx, text, x, y + 48, { size: 32, weight: 700, color: THEME.text, maxW: button1 ? w - 400 : w });
    if (button1) pp.add(button1);
    const g = t.suggestion;
    if (g) {
      drawText(ctx, `最近の ${g.songs} 曲がそろって ${Math.abs(g.amountMs)} ms ${g.amountMs > 0 ? '遅め' : '早め'}：全体のタイミング補正を動かせます`, x, y + 112,
        { size: 28, color: THEME.dim, maxW: w - 400 });
      pp.add(button({ id: 'timing-global', x: x + w - 380, y: y + 72, w: 380, h: 64, style: 'primary', label: `全体を ${signed(g.amountMs, ' ms')} 補正`, size: 26,
        onClick: () => this.emit('timing', { action: 'global' }) }));
    }
  }

  _drawTiming(ctx, x, y, w, timing) {
    drawLabel(ctx, 'タイミング', 'TIMING', x, y, { size: 30, enSize: 24, color: THEME.dim });
    const tm = timing || { mean: 0, early: 0, late: 0 };
    const early = Math.max(0, Math.min(1, Number(tm.early) || 0)), late = Math.max(0, Math.min(1, Number(tm.late) || 0));
    const by = y + 44, bh = 18, cx = x + w / 2;
    rr(ctx, x, by, w, bh, bh / 2);
    ctx.fillStyle = THEME.well;
    ctx.fill();
    if (early > 0) { rr(ctx, cx - (w / 2) * early, by, (w / 2) * early, bh, bh / 2); ctx.fillStyle = withAlpha(THEME.amber, 0.85); ctx.fill(); }
    if (late > 0) { rr(ctx, cx, by, (w / 2) * late, bh, bh / 2); ctx.fillStyle = withAlpha(THEME.cyan, 0.85); ctx.fill(); }
    const mean = (Number(tm.mean) || 0) * 1000;
    const mx = cx + Math.max(-1, Math.min(1, mean / 60)) * (w / 2);
    ctx.fillStyle = THEME.dim;
    ctx.fillRect(cx - 1, by - 10, 2, bh + 20);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(mx, by - 4);
    ctx.lineTo(mx - 12, by - 22);
    ctx.lineTo(mx + 12, by - 22);
    ctx.closePath();
    ctx.fill();
    drawText(ctx, `EARLY ${Math.round(early * 100)}%`, x, by + 56, { size: 26, weight: 700, color: THEME.amber, ls: 1 });
    drawText(ctx, `LATE ${Math.round(late * 100)}%`, x + w, by + 56, { size: 26, weight: 700, color: THEME.cyan, align: 'right', ls: 1 });
    const m = Math.round(mean);
    const word = Math.abs(m) < 8 ? 'ぴったり' : m < 0 ? '早め' : '遅め';
    drawText(ctx, `平均 ${signed(m, ' ms')}（${word}）`, cx, by + 56, { size: 28, color: THEME.text, align: 'center' });
  }
}

const X_RANK = 64 + 270;
