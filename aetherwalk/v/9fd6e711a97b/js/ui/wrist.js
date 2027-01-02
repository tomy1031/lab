// js/ui/wrist.js — Breath of the Wild–inspired Time-Stopping Item Box & Adventure Menu (800×640).
// - Opening FREEZES world time (ctx.setPaused(true, 'menu')) for calm Left/Right hand & Back-Holster equipping.
// - VR: Beat Saber–style dual glowing laser beams (Cyan Left / Gold Right) + glowing cursor dots, live button
//   hover highlight + gentle haptic tick, trigger to click from a comfortable 1.05 m distance!
// - Full JA / EN live switching right in the top bar and Settings page, plus Haptics intensity tuning with live test pulse.
import * as THREE from 'three';
import { makePanel, card, text, C, roundRect, wrap } from './text.js';
import { drawIcon } from './icons.js';
import { createMapPainter } from './map.js';
import { isEn, t } from '../core/i18n.js';

const PAGES = [
  { id: 'bag', name: '装備', en: 'GEAR' },
  { id: 'magic', name: '魔法', en: 'MAGIC' },
  { id: 'guild', name: 'ギルド', en: 'GUILD' },
  { id: 'shop', name: 'お店', en: 'SHOP' },
  { id: 'story', name: '物語', en: 'STORY' },
  { id: 'map', name: '地図', en: 'MAP' },
  { id: 'stats', name: '記録', en: 'LOG' },
  { id: 'settings', name: '設定', en: 'CONFIG' },
];
const HIDDEN_PAGES = ['smith', 'rest'];

const BAG_FILTERS = [
  { id: 'all', name: 'すべて', en: 'ALL' },
  { id: 'gear', name: '武器・盾・弓', en: 'GEAR' },
  { id: 'tool', name: '翼・道具', en: 'TOOLS' },
  { id: 'food', name: '食料・回復', en: 'FOOD' },
];

const SETTING_ORDER = [
  'lang', 'voiceOver', 'volVoice', 'voiceMagic', 'haptics', 'volMaster', 'volMusic', 'volSfx',
  'turnMode', 'snapAngle', 'smoothTurnSpeed', 'vignette', 'moveDirection', 'stepSensitivity',
  'strideScale', 'armAssist', 'armOnlyWalk', 'stickMove', 'seated', 'duckDepth',
  'combatFreq', 'parryWindow', 'talkGesture', 'jumpView', 'climbAssist', 'edgeGuard', 'knockback',
  'stickyGear', 'gripToggle', 'dominantHand', 'hudMode', 'quality', 'weightKg', 'runBeat',
];
const STEP_OVERRIDE = { strideScale: 0.1, weightKg: 5, volMaster: 0.1, volVoice: 0.1, volSfx: 0.1, volMusic: 0.1, haptics: 0.1, smoothTurnSpeed: 30 };
const FALLBACK_DEFS = {
  lang: { options: ['ja', 'en'], label: '言語 / Language', en: 'LANGUAGE', names: { ja: '日本語', en: 'English' } },
  voiceOver: { label: 'キャラ音声ボイス', en: 'CHARACTER VOICES' },
  volVoice: { min: 0, max: 1, label: 'ボイス音量', en: 'VOICE VOL' },
  voiceMagic: { label: '音声魔法（マイク詠唱）', en: 'VOICE MAGIC (MIC)' },
  haptics: { min: 0, max: 1, label: 'コントローラー振動', en: 'HAPTICS' },
  turnMode: { options: ['snap', 'smooth'], label: '向きを変える', en: 'TURN' }, snapAngle: { options: [30, 45], label: 'スナップ角度', en: 'SNAP' },
  smoothTurnSpeed: { min: 30, max: 240, label: 'スムーズターン', en: 'SMOOTH' }, vignette: { options: [1, 0, 2], label: 'ビネット', en: 'VIGNETTE', names: { 0: 'なし', 1: '弱', 2: '強' } },
  moveDirection: { options: ['head', 'hands'], label: '進む向き', en: 'DIRECTION' }, stepSensitivity: { options: ['mid', 'low', 'high'], label: '足踏みの感度', en: 'STEP SENS.' },
  strideScale: { min: 0.7, max: 1.5, label: '速さの倍率', en: 'STRIDE' }, armAssist: { label: '腕ふりアシスト', en: 'ARM ASSIST' }, armOnlyWalk: { label: '腕ふりだけで歩く', en: 'ARM ONLY' },
  stickMove: { label: 'スティックで歩く', en: 'STICK' }, seated: { label: '座って遊ぶ', en: 'SEATED' }, duckDepth: { options: ['normal', 'shallow'], label: 'しゃがみの深さ', en: 'DUCK' },
  edgeGuard: { label: '崖の縁で止まる', en: 'EDGE GUARD' }, knockback: { label: 'ノックバック', en: 'KNOCKBACK' }, gripToggle: { label: 'グリップ切り替え式', en: 'GRIP TOGGLE' }, stickyGear: { label: '武器は手から離れない', en: 'STICKY GEAR' },
  dominantHand: { options: ['right', 'left'], label: '利き手', en: 'HAND' }, hudMode: { options: ['float', 'wrist'], label: 'HUD', en: 'HUD' },
  quality: { options: ['auto', 'low', 'mid', 'high'], label: '画質', en: 'QUALITY' }, weightKg: { min: 25, max: 200, label: '体重 kg', en: 'WEIGHT' },
  volMaster: { min: 0, max: 1, label: '音量', en: 'VOLUME' }, volSfx: { min: 0, max: 1, label: '効果音', en: 'SFX' }, volMusic: { min: 0, max: 1, label: '音楽', en: 'MUSIC' },
  runBeat: { label: '走りの拍', en: 'RUN BEAT' },
  combatFreq: { options: ['low', 'normal', 'high'], label: '戦いの頻度', en: 'COMBAT', names: { low: '少なめ', normal: 'ふつう', high: '多め' } },
};
const VALUE_NAMES_JA = {
  ja: '日本語', en: 'English', snap: 'スナップ', smooth: 'スムーズ', head: '頭', hands: '手', mid: '中', low: '低', high: '高', normal: 'ふつう', shallow: '浅い',
  right: '右', left: '左', float: 'うく板', wrist: '腕輪', auto: '自動',
};
const VALUE_NAMES_EN = {
  ja: '日本語', en: 'English', snap: 'Snap', smooth: 'Smooth', head: 'Head', hands: 'Hands', mid: 'Mid', low: 'Low', high: 'High', normal: 'Normal', shallow: 'Shallow',
  right: 'Right', left: 'Left', float: 'Floating', wrist: 'Wrist', auto: 'Auto', 0: 'Off', 1: 'Soft', 2: 'Strong',
};

const HANDS = ['left', 'right'];

export function createWrist(ctx, S, ui) {
  // Generous 0.78 m panel at 1.05 m distance — super clear and effortless to target with Beat Saber lasers!
  const panel = makePanel(ctx, 800, 640, 0.78, { mipmaps: false, renderOrder: 70, depthTest: false });
  panel.mesh.name = 'ui:wrist-panel';
  ctx.scene.add(panel.mesh);
  panel.mesh.visible = false;

  // ── Beat Saber–style Dual VR Laser Beams (Cyan Left / Gold Right) + Cursor Dots ──
  const beamGeo = new THREE.CylinderGeometry(0.0022, 0.0038, 1, 6, 1, true);
  beamGeo.translate(0, 0.5, 0);
  beamGeo.rotateX(-Math.PI / 2); // extends along -Z from 0 to 1
  const makeLaser = (color, name) => {
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
    }));
    beam.name = 'ui:laser-' + name;
    beam.renderOrder = 72;
    beam.frustumCulled = false;
    beam.visible = false;
    ctx.scene.add(beam);

    const dot = new THREE.Mesh(
      new THREE.RingGeometry(0.007, 0.015, 18),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide })
    );
    dot.name = 'ui:laser-dot-' + name;
    dot.renderOrder = 73;
    dot.visible = false;
    panel.mesh.add(dot);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(0.0055, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, fog: false })
    );
    core.position.z = 0.001;
    dot.add(core);
    return { beam, dot };
  };
  const lasers = {
    left: makeLaser(0x5ceeff, 'left'),
    right: makeLaser(0xffd76a, 'right'),
  };

  const map = createMapPainter(ctx);

  let page = 'bag', bagFilter = 'all', shopFilter = 'all', open = false, hits = [], dirty = true, redrawT = 0, sel = null, msg = '', msgT = 0;
  let gestureT = 0, gestureOff = 0, byGesture = false, pressCool = 0, settingsCol = 0;
  let hoverIdx = -1;
  const _h = new THREE.Vector3(), _n = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3();
  const _orig = new THREE.Vector3(), _dir = new THREE.Vector3(), _pNorm = new THREE.Vector3(), _pPos = new THREE.Vector3();
  const _hitW = new THREE.Vector3(), _hitL = new THREE.Vector3(), _q = new THREE.Quaternion();
  const G = () => ctx.game;
  const en = () => isEn(ctx);
  const tr = (ja, enTxt) => t(ctx, ja, enTxt);

  // Redraw immediately when language changes
  ctx.events?.on?.('settings:change', (p) => { if (p && p.key === 'lang') dirty = true; });

  function itemLabel(inv, id) {
    const d = inv.def(id);
    if (!d) return id;
    return en() ? (d.en || d.name || id) : (d.name || d.en || id);
  }

  // ── drawing helpers ──
  function btn(x, y, w, h, label, action, opts = {}) {
    const idx = hits.length;
    const isHover = idx === hoverIdx && !!action;
    const fill = opts.fill || (isHover ? 'rgba(92, 238, 255, 0.24)' : opts.on ? 'rgba(92, 238, 255, 0.16)' : 'rgba(18, 24, 34, 0.82)');
    const stroke = isHover ? '#ffffff' : (opts.stroke || (opts.on ? C.cyan : C.line));
    card(panel.g, x, y, w, h, opts.r ?? 5, fill, stroke, !!opts.on || !!opts.corners || isHover);
    if (label) text(panel.g, label, x + w / 2, y + h / 2 + (opts.sub ? -1 : 7), { size: opts.size || 20, weight: opts.weight || 700, align: 'center', color: opts.color || (opts.on || isHover ? C.white : C.ink), maxW: w - 14 });
    if (opts.sub) text(panel.g, opts.sub, x + w / 2, y + h / 2 + 18, { size: 11, align: 'center', color: opts.on || isHover ? C.cyan : C.dim, weight: 600, maxW: w - 14 });
    if (action) hits.push({ x, y, w, h, action });
  }

  function draw() {
    const g = panel.g, W = panel.w, H = panel.h;
    const vit = G()?.vitals;
    hits = [];
    g.clearRect(0, 0, W, H);
    card(g, 2, 2, W - 4, H - 4, 8, 'rgba(9, 13, 20, 0.95)', 'rgba(232, 208, 142, 0.44)', true);

    // Top status strip: Title + RPG Lv/Gold + Time Frozen + JA/EN toggle + Close
    g.fillStyle = 'rgba(232, 208, 142, 0.06)';
    g.fillRect(4, 4, W - 8, 30);
    text(g, tr('◆ WINDWALKER', '◆ WINDWALKER'), 16, 24, { size: 13, weight: 700, color: C.gold, serif: true });
    if (vit) {
      text(g, `Lv.${vit.level || 1}  ·  MP ${Math.round(vit.mp || 0)}/${vit.maxMp || 100}  ·  ${vit.gold || 0} G`, 160, 24, { size: 12.5, weight: 700, color: C.goldBright });
    }
    text(g, tr('⏸ 停止中', '⏸ PAUSED'), W - 266, 24, { size: 12, weight: 700, align: 'center', color: C.cyan });
    btn(W - 210, 6, 108, 24, en() ? '日本語' : 'English', () => {
      ctx.settings?.set?.('lang', en() ? 'ja' : 'en');
      dirty = true;
    }, { size: 12, r: 4, fill: 'rgba(92, 238, 255, 0.14)', stroke: C.cyan, color: C.white });
    btn(W - 96, 6, 84, 24, tr('✕ 閉じる', '✕ Close'), () => WAPI.closeMenu(), { size: 13, r: 4, fill: 'rgba(239, 59, 74, 0.18)', stroke: 'rgba(239, 59, 74, 0.5)', color: '#ffb5bc' });

    // Top navigation tabs (8 crisp tabs)
    const tabY = 40, tabH = 46;
    const tw = (W - 28) / PAGES.length;
    const claimable = G()?.guild?.claimableCount?.() || 0;
    PAGES.forEach((p, i) => {
      const on = p.id === page;
      const badge = (p.id === 'guild' && claimable > 0) ? ` (${claimable})` : '';
      const label = (en() ? p.en : p.name) + badge;
      btn(14 + i * tw + 2, tabY, tw - 4, tabH, label, () => setPage(p.id), {
        on, sub: en() ? p.name : p.en, size: en() ? 12.5 : 14.5,
        stroke: (!on && p.id === 'guild' && claimable > 0) ? C.goldBright : undefined,
      });
    });

    g.fillStyle = C.lineDim;
    g.fillRect(14, 92, W - 28, 1.5);

    try {
      if (page === 'bag') drawBag(g, W, H);
      else if (page === 'magic') drawMagic(g, W, H);
      else if (page === 'guild') drawGuild(g, W, H);
      else if (page === 'shop') drawShop(g, W, H);
      else if (page === 'story') drawStory(g, W, H);
      else if (page === 'map') drawMap(g, W, H);
      else if (page === 'stats') drawStats(g, W, H);
      else if (page === 'settings') drawSettings(g, W, H);
      else if (page === 'rest') drawRest(g, W, H);
      else if (page === 'smith') drawSmith(g, W, H);
    } catch (e) { text(g, '…', 30, 140, { size: 22 }); }

    if (msg && msgT > 0) {
      card(g, 110, H - 56, W - 220, 40, 6, 'rgba(9, 13, 20, 0.96)', C.cyan, true);
      text(g, msg, W / 2, H - 30, { size: 17, align: 'center', color: C.white, maxW: W - 240 });
    }
    panel.flush();
    if (S.domMenu) S.domMenu.dirty = true;
    dirty = false;
  }
  function say(s) { msg = s; msgT = 2.4; dirty = true; }

  // ── Equip helpers (Direct Left Hand & Right Hand + Back Holster equipping!) ──
  function equipToHand(itemId, hand) {
    const game = G(), inv = game && game.inventory, items = ctx.items;
    if (!inv || !items || items.isStub || !inv.has(itemId)) return;
    const d = inv.def(itemId);
    if (!d) return;
    if (d.stack > 1) {
      inv.remove(itemId, 1);
      if (items.held[hand]) items.stow(hand, null);
      items.createInHand(itemId, hand, 'bag', null);
    } else {
      items.equip(itemId, hand);
      inv.markOut(itemId);
    }
    const nm = itemLabel(inv, itemId);
    say(tr(`${nm} を${hand === 'left' ? '左手' : '右手'}に装備した`, `Equipped ${nm} to ${hand === 'left' ? 'Left' : 'Right'} Hand`));
    ctx.events.emit('inventory:change', { hand, itemId });
    dirty = true;
  }

  function unequipHand(hand) {
    const items = ctx.items, inv = G()?.inventory;
    if (!items || items.isStub || !items.held?.[hand]) return;
    const id = items.held[hand].id;
    items.unequip?.(hand) || items.stow?.(hand, null);
    const nm = inv ? itemLabel(inv, id) : id;
    say(tr(`${hand === 'left' ? '左手' : '右手'}を外した (${nm})`, `Stowed ${nm} from ${hand === 'left' ? 'Left' : 'Right'} Hand`));
    ctx.events.emit('inventory:change', { hand, itemId: null });
    dirty = true;
  }

  function swapHands() {
    const items = ctx.items;
    if (!items || items.isStub) return;
    const lId = items.held?.left?.id || null;
    const rId = items.held?.right?.id || null;
    if (!lId && !rId) return;
    if (lId) items.unequip?.('left');
    if (rId) items.unequip?.('right');
    if (rId) equipToHand(rId, 'left');
    if (lId) equipToHand(lId, 'right');
    say(tr('左手と右手の装備を入れ替えた', 'Swapped Left & Right Hand gear'));
    dirty = true;
  }

  function consumeFromBox(itemId) {
    const game = G(), inv = game && game.inventory;
    if (!game || !inv || !inv.has(itemId)) return;
    const d = inv.def(itemId);
    if (!d) return;
    if (itemId === 'flask') {
      game.eat('flask', 'drink');
      say(tr('息吹の水筒を飲んだ — HP +2', 'Drank Breath Flask — HP +2'));
    } else if (d.food) {
      inv.remove(itemId, 1);
      game.eat(itemId, 'eat');
      const hpTxt = d.food.hp === 'full' ? tr('HP 全回復', 'HP Full') : d.food.hp ? `HP +${d.food.hp}` : '';
      const stTxt = d.food.stamina === 'full' ? tr('追い風 全回復', 'Stamina Full') : d.food.stamina ? `${tr('追い風', 'Stamina')} +${d.food.stamina}` : '';
      say(`${itemLabel(inv, itemId)} — ${[hpTxt, stTxt].filter(Boolean).join(' · ')}`);
      if (!inv.has(itemId)) sel = null;
    }
    dirty = true;
  }

  // ── PAGE 1: BotW Item Box (Left/Right Hand + Back Shoulder Holsters) ──
  function drawBag(g, W, H) {
    const game = G(), inv = game && game.inventory, items = ctx.items;
    if (!inv) return;
    const heldL = items && items.held && items.held.left ? items.held.left.id : null;
    const heldR = items && items.held && items.held.right ? items.held.right.id : null;
    const backL = inv.slots?.backL || null;
    const backR = inv.slots?.backR || null;

    // 1. Equipped Left Hand / Right Hand Bar
    const eqY = 102, eqH = 68;
    const drawHandBox = (x, w, hand, id, label, accent, backSlot, backId) => {
      card(g, x, eqY, w, eqH, 6, 'rgba(18, 25, 36, 0.88)', id ? accent : C.lineDim, !!id);
      text(g, label, x + 12, eqY + 18, { size: 11, weight: 700, color: accent });
      if (backId) {
        const bTag = backSlot === 'backL' ? tr('左後ろ', 'BACK-L') : tr('右後ろ', 'BACK-R');
        text(g, `${bTag}: ${itemLabel(inv, backId)}`, x + w - 12, eqY + 18, { size: 11, align: 'right', color: C.dim, maxW: 190 });
      }
      if (id) {
        drawIcon(g, id, x + 38, eqY + 45, 38);
        text(g, itemLabel(inv, id), x + 68, eqY + 47, { size: 18, weight: 700, color: C.white, maxW: w - 146 });
        btn(x + w - 72, eqY + 26, 60, 32, tr('しまう', 'Stow'), () => unequipHand(hand), { size: 13, r: 4, fill: 'rgba(255,255,255,0.06)', stroke: C.lineDim });
      } else {
        text(g, tr('素手  EMPTY', 'EMPTY'), x + 18, eqY + 48, { size: 16, color: C.dim });
      }
    };
    drawHandBox(16, 336, 'left', heldL, tr('◀ 左手', '◀ LEFT HAND'), C.cyan, 'backL', backL);
    btn(360, eqY + 11, 80, 46, tr('⇄ 入替', '⇄ Swap'), () => swapHands(), { sub: 'SWAP', size: 14, r: 6 });
    drawHandBox(448, 336, 'right', heldR, tr('▶ 右手', '▶ RIGHT HAND'), C.goldBright, 'backR', backR);

    // 2. Category Filter Tabs + Currencies
    const fltY = 178;
    BAG_FILTERS.forEach((f, i) => {
      btn(16 + i * 116, fltY, 110, 30, en() ? f.en : f.name, () => { bagFilter = f.id; dirty = true; }, { on: bagFilter === f.id, size: 13, r: 4 });
    });
    drawIcon(g, 'shard', 520, fltY + 15, 22);
    text(g, `${inv.count('shard')}`, 536, fltY + 21, { size: 16, weight: 700, color: C.goldBright });
    drawIcon(g, 'aetherseed', 610, fltY + 15, 22);
    text(g, `${inv.count('aetherseed')}/24`, 626, fltY + 21, { size: 16, weight: 700, color: C.cyan });
    drawIcon(g, 'pearl', 710, fltY + 15, 22);
    text(g, `${inv.count('pearl')}`, 726, fltY + 21, { size: 16, weight: 700, color: C.white });

    // 3. BotW Item Box Grid (6 cols × 3 rows)
    const rawList = inv.list().filter((e) => e.id !== 'aetherseed' && e.id !== 'pearl' && e.id !== 'shard');
    const orderRank = { sword: 1, shield: 2, bow: 3, glider: 4, hookshot: 5, boomerang: 6, spear: 7, greatsword: 7.3, twinblade: 7.6, torch: 8, windfan: 9, flask: 10, bomb: 11, arrow: 12, waybell: 13 };
    rawList.sort((a, b) => (orderRank[a.id] || 50) - (orderRank[b.id] || 50));

    const filtered = rawList.filter((e) => {
      const d = inv.def(e.id);
      if (!d) return false;
      if (bagFilter === 'all') return true;
      if (bagFilter === 'gear') return ['weapon', 'shield', 'bow', 'ammo'].includes(d.cat);
      if (bagFilter === 'tool') return ['tool', 'throwable'].includes(d.cat);
      if (bagFilter === 'food') return d.cat === 'food' || e.id === 'flask';
      return true;
    });

    if (!sel && filtered.length) sel = filtered[0].id;
    const cols = 6, cw = 123, ch = 88, gap = 6;
    const gx0 = 16, gy0 = 218;
    filtered.slice(0, 18).forEach((e, i) => {
      const x = gx0 + (i % cols) * (cw + gap);
      const y = gy0 + Math.floor(i / cols) * (ch + gap);
      const on = sel === e.id;
      const hitIndex = hits.length;
      const isHover = hitIndex === hoverIdx;
      const isL = heldL === e.id, isR = heldR === e.id;
      card(g, x, y, cw, ch, 6,
        isHover ? 'rgba(92, 238, 255, 0.24)' : on ? 'rgba(92, 238, 255, 0.14)' : 'rgba(15, 20, 30, 0.78)',
        isHover ? '#ffffff' : on ? C.cyan : (isL || isR ? C.gold : 'rgba(232,208,142,0.18)'),
        on || isHover);
      drawIcon(g, e.id, x + cw / 2, y + 36, 48);
      const d = inv.def(e.id);
      if (d && d.stack > 1) {
        text(g, `×${e.count}`, x + cw - 8, y + 22, { size: 16, weight: 800, align: 'right', color: C.white });
      }
      if (isL) {
        roundRect(g, x + 6, y + 6, 22, 20, 3); g.fillStyle = C.cyan; g.fill();
        text(g, 'L', x + 17, y + 21, { size: 13, weight: 800, align: 'center', color: '#080b11', shadow: false });
      }
      if (isR) {
        roundRect(g, x + (isL ? 30 : 6), y + 6, 22, 20, 3); g.fillStyle = C.goldBright; g.fill();
        text(g, 'R', x + (isL ? 41 : 17), y + 21, { size: 13, weight: 800, align: 'center', color: '#080b11', shadow: false });
      }
      text(g, itemLabel(inv, e.id), x + cw / 2, y + ch - 10, { size: 12.5, weight: 600, align: 'center', color: on || isHover ? C.white : C.ink, maxW: cw - 10 });
      hits.push({ x, y, w: cw, h: ch, action: () => { sel = e.id; dirty = true; } });
    });

    // 4. Bottom Detail & Direct Hand Equip Bar
    const footY = 508;
    card(g, 16, footY, W - 32, 118, 6, 'rgba(14, 19, 28, 0.92)', C.line);
    if (sel && inv.has(sel)) {
      const d = inv.def(sel);
      drawIcon(g, sel, 56, footY + 58, 54);
      text(g, itemLabel(inv, sel), 98, footY + 28, { size: 20, weight: 700, color: C.goldBright, maxW: 315 });
      text(g, en() ? (d?.name || '') : (d?.en || ''), 98, footY + 46, { size: 11.5, color: C.dim, maxW: 315 });
      const desc = en() ? (d?.descEn || d?.en || d?.desc || '') : (d?.desc || '');
      const lines = wrap(g, desc, 318, 12.5, 500);
      text(g, lines[0] || '', 98, footY + 67, { size: 12.5, color: C.ink, weight: 500 });
      if (lines[1]) text(g, lines[1], 98, footY + 84, { size: 12.5, color: C.ink, weight: 500 });
      if (lines[2]) text(g, lines[2], 98, footY + 101, { size: 12.5, color: C.ink, weight: 500 });

      const bx = 424;
      if (sel === 'waybell') {
        btn(bx, footY + 26, 344, 62, tr('道しるべの鈴を鳴らす', 'Ring Waybell Guide'), () => { ui.closeMenu(); ui.guide(); }, { sub: 'SEND LIGHT RIBBON TO OBJECTIVE', size: 18, on: true });
      } else {
        const isFood = !!(d && (d.cat === 'food' || sel === 'flask'));
        if (isFood) {
          btn(bx, footY + 12, 344, 44, sel === 'flask' ? tr('いま飲む（HP +2）', 'Drink Now (HP +2)') : tr('いま食べる（即回復）', 'Eat Now (Heal)'), () => consumeFromBox(sel), {
            size: 16, fill: 'rgba(56, 230, 154, 0.2)', stroke: C.green, color: '#c8ffe6',
          });
          btn(bx, footY + 64, 168, 40, tr('◀ 左手に持つ', '◀ Left Hand'), () => equipToHand(sel, 'left'), { size: 14, stroke: C.cyan });
          btn(bx + 176, footY + 64, 168, 40, tr('▶ 右手に持つ', '▶ Right Hand'), () => equipToHand(sel, 'right'), { size: 14, stroke: C.goldBright });
        } else {
          btn(bx, footY + 18, 168, 78, tr('◀ 左手に装備', '◀ Equip Left'), () => equipToHand(sel, 'left'), {
            sub: heldL === sel ? 'EQUIPPED (L)' : 'LEFT HAND', size: 17,
            fill: heldL === sel ? 'rgba(92, 238, 255, 0.24)' : 'rgba(92, 238, 255, 0.12)', stroke: C.cyan, color: C.white, corners: true,
          });
          btn(bx + 176, footY + 18, 168, 78, tr('▶ 右手に装備', '▶ Equip Right'), () => equipToHand(sel, 'right'), {
            sub: heldR === sel ? 'EQUIPPED (R)' : 'RIGHT HAND', size: 17,
            fill: heldR === sel ? 'rgba(255, 227, 148, 0.26)' : 'rgba(232, 208, 142, 0.14)', stroke: C.goldBright, color: C.white, corners: true,
          });
        }
      }
    } else {
      text(g, tr('レーザーでアイテムを選び、トリガーで左手・右手に装備できます', 'Aim your laser at any item and pull Trigger to equip Left or Right Hand'), W / 2, footY + 64, { size: 15, align: 'center', color: C.dim });
    }
  }

  // ── PAGE 2: Magic & Browser Voice Casting (魔法・音声詠唱) ──
  function drawMagic(g, W, H) {
    const game = G(), M = game?.magic, vit = game?.vitals;
    if (!M || !vit) return;
    const mp = Math.round(vit.mp || 0), maxMp = Math.round(vit.maxMp || 100);
    const voiceOn = !!M.voiceActive;
    const voiceSup = !!M.voiceSupported;

    // Top bar: MP meter + Spell Power + Voice Magic toggle
    card(g, 16, 102, W - 32, 74, 6, 'rgba(14, 22, 36, 0.92)', voiceOn ? C.cyan : C.line, voiceOn);
    text(g, tr('魔力 MP', 'MANA (MP)'), 32, 126, { size: 13, weight: 700, color: C.cyan });
    text(g, `${mp} / ${maxMp}`, 114, 126, { size: 17, weight: 800, color: C.white });
    text(g, `${tr('魔法威力', 'Spell Power')} ×${(vit.spellMul || 1).toFixed(2)}  ·  Lv.${vit.level || 1}`, 226, 126, { size: 13, color: C.goldBright });
    // MP bar
    roundRect(g, 32, 138, 390, 14, 6);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fill();
    roundRect(g, 32, 138, Math.max(4, 390 * Math.min(1, mp / Math.max(1, maxMp))), 14, 6);
    g.fillStyle = '#48b8ff'; g.fill();
    const lastVoiceTxt = M.lastHeard ? `${tr('認識', 'Heard')}: 「${M.lastHeard}」` : tr('PC: 1〜4キー即詠唱 / Tで音声切替 · VR: Bボタンで選択魔法を詠唱', 'PC: 1-4 Instant Cast / T Voice · VR: B Button Quick-Cast');
    text(g, lastVoiceTxt, 32, 168, { size: 11.5, color: M.lastHeard ? C.cyan : C.dim, maxW: 410 });

    btn(452, 112, 316, 54,
      voiceOn ? tr('音声魔法：ON（聞き取り中）', 'Voice Magic: ON (Listening)')
        : (voiceSup ? tr('音声魔法を ON にする', 'Enable Voice Magic') : tr('このブラウザは音声非対応', 'Voice Unsupported Here')),
      () => {
        if (!voiceSup) { say(tr('Chrome / Edge / Quest ブラウザでお試しください', 'Use Chrome / Edge / Quest Browser for Voice Magic')); return; }
        M.toggleVoice();
        dirty = true;
      },
      {
        size: 15, r: 6,
        sub: voiceOn ? tr('「ヒール」「ファイア」「アイス」「サンダー」と唱えよう', 'Say "Heal", "Fire", "Ice", or "Thunder"') : 'WEB SPEECH API · CLICK OR KEY [T]',
        fill: voiceOn ? 'rgba(92, 238, 255, 0.24)' : 'rgba(26, 36, 54, 0.9)',
        stroke: voiceOn ? '#5ceeff' : C.gold,
        color: C.white, corners: voiceOn,
      }
    );

    // 2×2 Spell Cards
    const cw = 376, ch = 178, gap = 14;
    (M.spells || []).forEach((sp, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 16 + col * (cw + gap), y = 188 + row * (ch + gap);
      const isSel = M.selected === sp.id;
      const canMp = mp >= sp.mp;
      card(g, x, y, cw, ch, 7, isSel ? 'rgba(22, 34, 52, 0.95)' : 'rgba(14, 20, 30, 0.86)', isSel ? sp.color : C.line, isSel);
      // Key badge
      roundRect(g, x + 14, y + 14, 30, 30, 5);
      g.fillStyle = sp.color; g.fill();
      text(g, sp.key, x + 29, y + 36, { size: 18, weight: 800, align: 'center', color: '#080c14', shadow: false });
      text(g, en() ? sp.en : sp.name, x + 54, y + 36, { size: 21, weight: 800, color: C.white });
      text(g, `MP ${sp.mp}  ·  CD ${sp.cd}s`, x + cw - 16, y + 34, { size: 13.5, weight: 700, align: 'right', color: canMp ? sp.color : '#ff7b89' });

      const desc = en() ? sp.descEn : sp.desc;
      const lines = wrap(g, desc, cw - 32, 13.5, 500);
      text(g, lines[0] || '', x + 16, y + 70, { size: 13.5, color: C.ink, weight: 500 });
      if (lines[1]) text(g, lines[1], x + 16, y + 90, { size: 13.5, color: C.ink, weight: 500 });

      const voiceSample = en() ? `Voice: "${sp.en}"` : `音声ワード：「${sp.name}」`;
      text(g, voiceSample, x + 16, y + 114, { size: 12, color: C.dim });

      btn(x + 14, y + ch - 52, 168, 40, isSel ? tr('★ クイック選択中', '★ Quick Selected') : tr('クイック登録 (B)', 'Set Quick (B)'), () => {
        M.select(sp.id);
        say(tr(`${sp.name} をクイック魔法に登録した`, `Selected ${sp.en} for quick-cast`));
        dirty = true;
      }, { size: 13.5, r: 5, on: isSel, stroke: isSel ? sp.color : C.line });

      btn(x + 194, y + ch - 52, 168, 40, tr('▶ 今すぐ唱える', '▶ Cast Now'), () => {
        ui.closeMenu();
        M.cast(sp.id);
      }, {
        size: 14, r: 5,
        fill: canMp ? 'rgba(92, 238, 255, 0.2)' : 'rgba(80, 40, 46, 0.5)',
        stroke: canMp ? sp.color : 'rgba(255, 90, 110, 0.45)',
        color: canMp ? C.white : '#ffb5bc',
      });
    });

    card(g, 16, 562, W - 32, 62, 6, 'rgba(12, 18, 28, 0.9)', C.lineDim);
    text(g, tr('コツ：アイスで強敵を凍らせて動きを止め、ファイアやサンダーで盾防御を砕いて一気に攻めよう！', 'Tip: Freeze fast enemies with Ice, then shatter heavy guards with Fire or sky-striking Thunder!'),
      W / 2, 598, { size: 13.5, align: 'center', color: C.goldBright, maxW: W - 60 });
  }

  // ── PAGE 3: Adventurers' Guild (冒険者ギルド) ──
  function drawGuild(g, W, H) {
    const game = G(), GU = game?.guild, vit = game?.vitals;
    if (!GU || !vit) return;
    const rk = GU.rankInfo();

    card(g, 16, 102, W - 32, 76, 6, 'rgba(18, 25, 38, 0.92)', C.gold, true);
    // Rank badge
    roundRect(g, 28, 112, 58, 56, 8);
    g.fillStyle = 'rgba(232, 208, 142, 0.2)'; g.fill();
    g.strokeStyle = C.goldBright; g.lineWidth = 2; g.stroke();
    text(g, rk.rank, 57, 152, { size: 32, weight: 800, align: 'center', color: C.goldBright, serif: true });

    text(g, tr(`冒険者ギルド  —  ランク ${rk.rank}「${rk.title}」`, `ADVENTURERS' GUILD  —  RANK ${rk.rank}: ${rk.en}`), 102, 130, { size: 19, weight: 800, color: C.white, maxW: 480 });
    text(g, tr('レオン団長：「依頼をこなせば経験値とゴールドが手に入る。力をつけてミナを助けに行こう！」', 'Guild Master Leon: "Complete bounties for EXP & Gold to grow stronger and save Mina!"'),
      102, 154, { size: 12.5, color: C.ink, maxW: 495 });
    text(g, `${tr('達成', 'DONE')} ${rk.done} / ${rk.total}`, W - 32, 132, { size: 16, weight: 800, align: 'right', color: C.cyan });
    text(g, `Lv.${vit.level || 1}  ·  ${vit.gold || 0} G`, W - 32, 156, { size: 14, weight: 700, align: 'right', color: C.goldBright });

    // 2×3 Quest Board
    const cw = 376, ch = 134, gap = 12;
    (GU.quests || []).forEach((q, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 16 + col * (cw + gap), y = 190 + row * (ch + gap);
      const prog = GU.progressOf(q);
      const claimed = GU.isClaimed(q.id);
      const ready = GU.canClaim(q.id);
      card(g, x, y, cw, ch, 6,
        claimed ? 'rgba(14, 24, 22, 0.72)' : ready ? 'rgba(26, 36, 48, 0.96)' : 'rgba(14, 19, 28, 0.85)',
        claimed ? 'rgba(78, 242, 156, 0.45)' : ready ? C.goldBright : C.lineDim, ready);

      text(g, en() ? q.en : q.title, x + 14, y + 26, { size: 16, weight: 800, color: claimed ? '#9be8c2' : C.white, maxW: 260 });
      text(g, `+${q.exp} EXP · +${q.gold} G`, x + cw - 14, y + 26, { size: 12.5, weight: 700, align: 'right', color: C.goldBright });

      const descLines = wrap(g, en() ? q.descEn : q.desc, cw - 28, 12.5, 500);
      text(g, descLines[0] || '', x + 14, y + 50, { size: 12.5, color: C.ink });
      if (descLines[1]) text(g, descLines[1], x + 14, y + 68, { size: 12.5, color: C.ink });

      // Progress bar
      const pct = Math.min(1, prog / Math.max(1, q.goal));
      roundRect(g, x + 14, y + 84, 190, 12, 5);
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fill();
      roundRect(g, x + 14, y + 84, Math.max(4, 190 * pct), 12, 5);
      g.fillStyle = claimed ? '#4ef29c' : ready ? '#ffe394' : '#5ceeff'; g.fill();
      text(g, `${prog} / ${q.goal}`, x + 14, y + 116, { size: 13.5, weight: 700, color: ready ? C.goldBright : C.cyan });

      if (claimed) {
        text(g, tr('✓ 達成済み', '✓ CLAIMED'), x + cw - 18, y + 114, { size: 14, weight: 800, align: 'right', color: '#4ef29c' });
      } else if (ready) {
        btn(x + cw - 156, y + 86, 142, 36, tr('★ 報酬を受け取る', '★ Claim Reward'), () => {
          if (GU.claim(q.id)) { say(tr(`報酬を受け取った！ +${q.exp} EXP / +${q.gold} G`, `Claimed +${q.exp} EXP & +${q.gold} G!`)); dirty = true; }
        }, { size: 13.5, r: 5, fill: 'rgba(255, 227, 148, 0.25)', stroke: C.goldBright, color: C.white, corners: true });
      } else {
        text(g, tr('進行中…', 'In progress…'), x + cw - 18, y + 114, { size: 12.5, align: 'right', color: C.dim });
      }
    });
  }

  // ── PAGE 4: Town Item & Gear Shop (道具・武器屋) ──
  function drawShop(g, W, H) {
    const game = G(), SH = game?.shop, vit = game?.vitals;
    if (!SH || !vit) return;

    card(g, 16, 102, W - 32, 60, 6, 'rgba(18, 24, 36, 0.92)', C.gold, true);
    text(g, tr('マルコの道具・武器屋（アイテム購入＆装備強化）', 'MARCO\'S ITEM & GEAR SHOP'), 30, 128, { size: 17, weight: 800, color: C.goldBright, maxW: 520 });
    text(g, tr('ポーション・矢・爆弾や、剣・盾・魔力の指輪・ブーツの永久強化が買えます', 'Buy potions, arrows, bombs, and permanent sword, shield, ring & boots upgrades'), 30, 149, { size: 12, color: C.dim, maxW: 540 });
    text(g, `${vit.gold || 0} G`, W - 30, 141, { size: 22, weight: 800, align: 'right', color: C.goldBright });

    // Category filters
    const filters = [
      { id: 'all', ja: 'すべて', en: 'ALL' },
      { id: 'item', ja: '消耗品・回復', en: 'ITEMS' },
      { id: 'upgrade', ja: '永久強化装備', en: 'UPGRADES' },
    ];
    filters.forEach((f, i) => {
      btn(16 + i * 148, 170, 140, 30, en() ? f.en : f.ja, () => { shopFilter = f.id; dirty = true; }, { on: shopFilter === f.id, size: 13, r: 4 });
    });

    const list = (SH.items || []).filter((it) => shopFilter === 'all' || it.cat === shopFilter);
    const cw = 378, ch = 76, gap = 8;
    list.slice(0, 10).forEach((it, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 16 + col * (cw + gap), y = 208 + row * (ch + gap);
      const maxed = SH.isMaxed(it);
      const price = SH.priceOf(it);
      const afford = (vit.gold || 0) >= price;
      const lv = SH.levelOf(it);

      card(g, x, y, cw, ch, 6, maxed ? 'rgba(14, 24, 20, 0.72)' : 'rgba(14, 20, 30, 0.88)', maxed ? 'rgba(78, 242, 156, 0.35)' : (it.cat === 'upgrade' ? C.gold : C.lineDim));
      drawIcon(g, it.icon || 'apple', x + 32, y + 38, 40);
      const title = (en() ? it.en : it.name) + (it.cat === 'upgrade' ? ` (${lv}/${it.maxLv})` : '');
      text(g, title, x + 62, y + 27, { size: 15, weight: 800, color: maxed ? '#9be8c2' : C.white, maxW: 196 });
      const descLines = wrap(g, en() ? it.descEn : it.desc, 198, 11.5, 500);
      text(g, descLines[0] || '', x + 62, y + 47, { size: 11.5, color: C.dim });
      if (descLines[1]) text(g, descLines[1], x + 62, y + 63, { size: 11.5, color: C.dim });

      if (maxed) {
        text(g, 'MAX', x + cw - 54, y + 45, { size: 16, weight: 800, align: 'center', color: '#4ef29c' });
      } else {
        btn(x + cw - 110, y + 16, 98, 44, `${price} G`, () => {
          const r = SH.buy(it.id);
          if (r.ok) say(tr(`${it.name} を購入した！`, `Bought ${it.en}!`));
          else if (r.reason === 'gold') say(tr('ゴールドが足りません', 'Not enough Gold'));
          dirty = true;
        }, {
          size: 15, r: 5, sub: tr('購入', 'BUY'),
          fill: afford ? 'rgba(232, 208, 142, 0.18)' : 'rgba(30, 30, 38, 0.5)',
          stroke: afford ? C.goldBright : 'rgba(160, 160, 170, 0.28)',
          color: afford ? C.goldBright : C.dim,
        });
      }
    });
  }

  // ── PAGE 5: Story & 6 Immersive 3D Memories ──
  function drawStory(g, W, H) {
    const game = G(), Q = game && game.quest, M = game && game.memories;
    const rung = Q ? Object.values(Q.towers).filter(Boolean).length : 0;
    const foundN = M ? M.foundCount() : 0;

    card(g, 16, 104, W - 32, 86, 6, 'rgba(15, 21, 32, 0.88)', C.line, true);
    text(g, tr('物語 — ミナに、ただいまを言うための旅', 'STORY — THE JOURNEY TO COME HOME TO MINA'), 32, 128, { size: 13.5, weight: 700, color: C.gold, serif: true });
    const objTxt = (Q && Q.objective && Q.objective.text) ? Q.objective.text : tr('四つの塔の鐘を鳴らし、湖の城でねむるミナを、むかえに行こう', 'Ring the bells of the four towers and wake Mina in the lake castle');
    text(g, `${tr('現在の目標', 'OBJECTIVE')}: ${objTxt}`, 32, 158, { size: 17, weight: 700, color: C.white, maxW: 410 });
    text(g, `${tr('塔', 'TOWERS')} ${rung}/4 · ${tr('思い出', 'MEM')} ${foundN}/6`, 32, 180, { size: 13, weight: 700, color: C.cyan });
    btn(W - 224, 120, 194, 52, tr('はじまりの物語', 'The Prologue'), () => {
      ui.closeMenu();
      game?.prologue?.start?.({ idx: 0 });
    }, { size: 15, sub: tr('もういちど見る', 'WATCH AGAIN'), r: 5, on: true, stroke: C.cyan, corners: true });

    text(g, tr('ミナが落とした、六つの思い出 — 青い光にふれると、その日が目の前によみがえる', 'Six memories Mina let fall — touch the blue light and that day comes back before your eyes'), 20, 214, { size: 13.5, color: C.dim });

    const list = (M && M.list) || [];
    const cw = 378, ch = 122, gap = 12;
    list.forEach((m, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 16 + col * (cw + gap), y = 226 + row * (ch + gap);
      const found = M.isFound(m.id);
      card(g, x, y, cw, ch, 6, found ? 'rgba(18, 30, 44, 0.9)' : 'rgba(14, 18, 26, 0.72)', found ? C.cyan : C.lineDim, found);
      text(g, `${tr('記憶', 'MEM')} ${m.num}`, x + 16, y + 26, { size: 13, weight: 700, color: found ? C.cyan : C.dim });
      const titleStr = en() ? m.en : m.title;
      text(g, found ? `「${titleStr}」` : tr('「？？？」', '???'), x + 76, y + 28, { size: 16.5, weight: 700, color: found ? C.white : C.dim, maxW: 286, serif: true });
      const placeStr = en() ? (m.placeEn || m.place) : m.place;
      text(g, found ? placeStr : `${tr('手がかり', 'Clue')}: ${placeStr}`, x + 16, y + 54, { size: 12.5, color: found ? C.gold : C.dim, maxW: cw - 32 });
      const lineStr = found ? (en() ? m.eraEn : m.era) : (en() ? (m.clueEn || m.clue) : m.clue);
      const descLines = wrap(g, lineStr, cw - 32, 12.5, 500);
      text(g, descLines[0] || '', x + 16, y + 76, { size: 12.5, color: C.ink, weight: 500 });
      if (found) {
        btn(x + cw - 154, y + ch - 38, 140, 28, tr('▶ ふり返る', '▶ Look back'), () => {
          ui.closeMenu();
          M.play(m.id, { replay: true });
        }, { size: 12.5, on: true, r: 4 });
      } else {
        text(g, tr('まだ拾っていない — 青い光をさがそう', 'Not found yet — look for the blue light'), x + 16, y + ch - 14, { size: 11.5, color: C.dim });
      }
    });
  }

  // ── PAGE 6: Map ──
  function drawMap(g, W, H) {
    map.draw(g, 150, 106, 490, S);
    const o = G() && G().quest && G().quest.objective;
    text(g, o && o.text ? `★ ${o.text}` : tr('★ 目的地なし', '★ No Objective'), 24, 622, { size: 17, color: C.goldBright, maxW: 440 });
    text(g, tr('⌂ 町   ◆ 思い出   ▲ 塔   ● 祠', '⌂ Towns   ◆ Memories   ▲ Towers   ● Shrines'), W - 24, 622, { size: 14, color: C.dim, align: 'right' });
  }

  // ── PAGE 7: Stats / RPG Status & Adventure Log ──
  function drawStats(g, W, H) {
    const game = G(), st = game && game.stats, vit = game && game.vitals;
    if (!st) return;
    const d = st.today ? st.today() : { steps: 0, kcal: 0, activeSec: 0, distance: 0 };

    // RPG Level & Combat Stats Card
    if (vit) {
      card(g, 16, 102, W - 32, 74, 6, 'rgba(16, 24, 38, 0.92)', C.gold, true);
      text(g, `Lv.${vit.level || 1}`, 32, 144, { size: 30, weight: 800, color: C.goldBright, serif: true });
      text(g, `EXP ${vit.exp || 0} / ${vit.expNext || 100}`, 128, 128, { size: 14, weight: 700, color: C.cyan });
      roundRect(g, 128, 138, 180, 10, 4); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fill();
      roundRect(g, 128, 138, Math.max(4, 180 * Math.min(1, (vit.exp || 0) / Math.max(1, vit.expNext || 100))), 10, 4); g.fillStyle = '#5ceeff'; g.fill();
      text(g, `HP ${Math.round(vit.hp)}/${vit.maxHp}  ·  MP ${Math.round(vit.mp || 0)}/${vit.maxMp || 100}`, 332, 130, { size: 14.5, weight: 700, color: C.white });
      text(g, `${tr('攻撃', 'ATK')} ×${(vit.damageMul || 1).toFixed(2)}  ·  ${tr('魔法', 'MAG')} ×${(vit.spellMul || 1).toFixed(2)}  ·  ${vit.gold || 0} G`, 332, 156, { size: 13.5, color: C.gold });
      btn(W - 144, 116, 114, 46, tr('休む', 'Rest'), () => setPage('rest'), { size: 15, sub: 'CAMP / TIME', r: 5, stroke: C.gold });
    }

    text(g, tr('今日の旅の記録  TODAY', 'TODAY\'S ADVENTURE LOG'), 26, 202, { size: 15, color: C.gold });
    const big = (x, y, v, unit, label) => {
      text(g, v, x, y, { size: 36, weight: 800, color: C.white });
      text(g, unit, x + g.measureText(v).width + 6, y, { size: 16, color: C.gold });
      text(g, label, x, y + 22, { size: 12.5, color: C.dim, weight: 500 });
    };
    big(30, 246, d.steps.toLocaleString(), tr('歩', 'st'), tr('歩数 STEPS', 'STEPS'));
    big(230, 246, (d.distance || 0).toFixed(2), 'km', tr('旅した距離', 'DISTANCE'));
    big(430, 246, Math.round(d.kcal).toString(), 'kcal', tr('消費目安', 'CALORIES'));
    big(630, 246, Math.floor(d.activeSec / 60).toString(), tr('分', 'm'), tr('アクティブ', 'ACTIVE'));

    text(g, `${tr('最高ケイデンス', 'Peak Cadence')} ${st.session.bestCadence || 0} spm  ·  ${tr('運動強度', 'Intensity')} ${st.met.toFixed(1)} MET`, 30, 298, { size: 15, color: C.cyan });

    text(g, tr('7 日間の歩数  LAST 7 DAYS', 'LAST 7 DAYS STEPS'), 26, 330, { size: 14, color: C.dim });
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const m = dt.getMonth() + 1, dd = dt.getDate();
      const key = `${dt.getFullYear()}-${m < 10 ? '0' : ''}${m}-${dd < 10 ? '0' : ''}${dd}`;
      days.push({ label: `${m}/${dd}`, v: (st.days[key] && st.days[key].steps) || 0 });
    }
    const max = Math.max(1000, ...days.map((x) => x.v));
    days.forEach((x, i) => {
      const bx = 54 + i * 102, bh = 110 * x.v / max;
      roundRect(g, bx, 476 - bh, 56, Math.max(4, bh), 4);
      g.fillStyle = i === 6 ? C.goldBright : 'rgba(92, 238, 255, 0.55)'; g.fill();
      text(g, x.label, bx + 28, 498, { size: 13.5, align: 'center', color: C.dim, weight: 500 });
      if (x.v) text(g, x.v >= 1000 ? `${(x.v / 1000).toFixed(1)}k` : `${x.v}`, bx + 28, 468 - bh, { size: 13.5, align: 'center', color: C.ink });
    });

    text(g, `${tr('累計', 'Total')} ${st.steps.toLocaleString()} ${tr('歩', 'steps')} · ${st.distance.toFixed(1)} km · ${Math.round(st.kcal)} kcal · ${Object.keys(st.days).length} ${tr('日', 'days')}`, 26, 538, { size: 15, color: C.ink, maxW: W - 52 });
    btn(26, 560, 240, 54, tr('今日はここまで', 'Finish & Cooldown'), () => { ui.startCooldown(); }, { sub: 'COOL DOWN', size: 16 });
    const app = ctx.app;
    if (app && typeof app.toTitle === 'function') {
      btn(W - 266, 560, 240, 54, tr('タイトルへ戻る', 'Back to Title'), () => {
        try { game.save && game.save(); } catch (e) { /* ignore */ }
        ui.closeMenu();
        try { const r = app.toTitle(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ }
      }, { sub: 'BACK TO TITLE', size: 16 });
    }
  }

  // ── PAGE 5: Settings (Language & Haptics Intensity right at the top!) ──
  function settingDefs() { return (ctx.settings && ctx.settings.defs) || FALLBACK_DEFS; }
  function fmt(key, v, d) {
    if (typeof v === 'boolean') return en() ? (v ? 'ON' : 'OFF') : (v ? 'オン' : 'オフ');
    const vn = en() ? VALUE_NAMES_EN : VALUE_NAMES_JA;
    if (!en() && d && d.names && d.names[v] != null) return d.names[v];
    if (vn[v] != null) return vn[v];
    if (typeof v === 'number') {
      if (key === 'haptics') {
        const pct = Math.round(v * 100);
        if (pct === 0) return tr('オフ (0%)', 'OFF (0%)');
        return `${pct}%`;
      }
      if (key.startsWith('vol')) return `${Math.round(v * 100)}%`;
      if (key === 'strideScale') return `×${v.toFixed(2)}`;
      return `${Math.round(v * 100) / 100}`;
    }
    return String(v);
  }
  function drawSettings(g, W, H) {
    const defs = settingDefs(), set = ctx.settings;
    if (!set) return;
    const keys = SETTING_ORDER.filter((k) => defs[k]);
    const per = 11, rows = keys.slice(settingsCol * per, settingsCol * per + per);
    rows.forEach((k, i) => {
      const d = defs[k] || {}, v = set.get(k);
      const y = 108 + i * 41;
      const numeric = typeof v === 'number' && !d.options;
      text(g, en() ? (d.en || d.label || k) : (d.label || k), 30, y + 25, { size: 17.5, color: (k === 'lang' || k === 'haptics') ? C.cyan : C.ink, maxW: 320 });
      text(g, en() ? (d.label || '') : (d.en || ''), 360, y + 25, { size: 12, color: C.dim, weight: 500, maxW: 145 });
      if (numeric) {
        btn(520, y + 3, 52, 32, '−', () => bump(k, d, -1), { size: 22, r: 4 });
        text(g, fmt(k, v, d), 646, y + 25, { size: 18, color: C.goldBright, align: 'center' });
        btn(716, y + 3, 52, 32, '+', () => bump(k, d, 1), { size: 22, r: 4 });
      } else {
        btn(520, y + 3, 248, 32, fmt(k, v, d), () => cycle(k, d), { size: 17, r: 4, color: C.goldBright });
      }
    });
    const pages = Math.max(1, Math.ceil(keys.length / per));
    if (settingsCol >= pages) settingsCol = 0;
    btn(26, 574, 280, 48, settingsCol === pages - 1 ? tr('← 最初のページ', '← First Page') : tr('次のページ →', 'Next Page →'), () => { settingsCol = (settingsCol + 1) % pages; dirty = true; }, { size: 17 });
    text(g, `${settingsCol + 1} / ${pages}`, 400, 604, { size: 18, color: C.dim, align: 'center' });
  }
  function cycle(k, d) {
    const set = ctx.settings, v = set.get(k);
    let nv;
    if (typeof v === 'boolean') nv = !v;
    else if (d.options) { const i = d.options.indexOf(v); nv = d.options[(i + 1) % d.options.length]; }
    else return;
    set.set(k, nv); dirty = true;
  }
  function bump(k, d, dir) {
    const set = ctx.settings, v = +set.get(k);
    const step = STEP_OVERRIDE[k] || d.step || 1;
    let nv = Math.round((v + dir * step) / step) * step;
    nv = Math.max(d.min ?? -Infinity, Math.min(d.max ?? Infinity, nv));
    set.set(k, +nv.toFixed(3));
    if (k === 'haptics' && nv > 0) {
      // Live test pulse so player immediately feels the chosen vibration intensity!
      try { ctx.input.haptic('left', 0.45, 45); ctx.input.haptic('right', 0.45, 45); } catch {}
    }
    dirty = true;
  }

  // ── PAGE 6: Rest & Supply ──
  function drawRest(g, W, H) {
    const game = G();
    if (!game) return;
    const near = game.checkpoints && game.checkpoints.nearLit(12);
    const inv = game.inventory;
    const goTo = (h, labelJa, labelEn) => () => {
      ui.closeMenu();
      const wake = () => {
        if (ctx.world && typeof ctx.world.setTimeOfDay === 'function') ctx.world.setTimeOfDay(h);
        ctx.events.emit('ui:toast', { text: tr(`${labelJa}まで休んだ`, `Rested until ${labelEn}`), sub: tr('体力が、すべてもどった', 'Health fully restored'), kind: 'info', ms: 2500 });
        game.vitals.heal('full'); game.requestSave && game.requestSave(true);
      };
      if (near && game.story) game.story.rest(wake); else wake();       // 焚き火のそばなら、ミナとのひととき
    };
    text(g, near ? `${near.name} — ${tr('ひと休み', 'Rest')}` : tr('焚き火・時刻を進める', 'Campfire & Pass Time'), 26, 130, { size: 22, color: C.goldBright });
    btn(26, 148, 240, 72, tr('朝まで休む', 'Rest to Morning'), goTo(7, '朝', 'Morning'), { sub: 'MORNING 7:00', size: 19 });
    btn(280, 148, 240, 72, tr('夕方まで休む', 'Rest to Evening'), goTo(17, '夕方', 'Evening'), { sub: 'EVENING 17:00', size: 19 });
    btn(534, 148, 240, 72, tr('夜まで休む', 'Rest to Night'), goTo(21, '夜', 'Night'), { sub: 'NIGHT 21:00', size: 19 });

    text(g, `${tr('旅の支度 — 光のかけら', 'Supplies — Light Shards')} ${inv.count('shard')}`, 26, 266, { size: 18, color: C.gold });
    const buy = (cost, fn, okJa, okEn) => () => {
      if (inv.count('shard') < cost) { say(tr('光のかけらが足りない', 'Not enough Light Shards')); return; }
      if (fn() === false) { say(tr('これ以上持てない', 'Inventory full')); return; }
      inv.remove('shard', cost); say(tr(okJa, okEn));
    };
    const row = (y, icon, label, sub, cost, fn, okJa, okEn) => {
      card(g, 26, y, W - 52, 62, 6, 'rgba(14, 19, 28, 0.72)', C.lineDim);
      drawIcon(g, icon, 62, y + 31, 42);
      text(g, label, 102, y + 29, { size: 19, color: C.ink });
      text(g, sub, 102, y + 50, { size: 13, color: C.dim, weight: 500 });
      btn(W - 180, y + 8, 140, 46, `◆ ${cost}`, buy(cost, fn, okJa, okEn), { size: 18, color: C.goldBright });
    };
    row(282, 'arrow', tr('矢 ×10', 'Arrows ×10'), 'ARROWS', 20, () => inv.add('arrow', 10) > 0 || false, '矢を 10 本そろえた', 'Bought 10 Arrows');
    row(354, 'bomb', tr('爆ぜ実 ×3', 'Burstfruit ×3'), 'BURSTFRUIT', 30, () => inv.add('bomb', 3) > 0 || false, '爆ぜ実を 3 つ手に入れた', 'Bought 3 Burstfruit');
    row(426, 'apple', tr('陽りんご ×3', 'Sun Apples ×3'), 'SUN APPLES', 15, () => inv.add('apple', 3) > 0 || false, '陽りんごを 3 つ手に入れた', 'Bought 3 Sun Apples');
    btn(26, 540, W - 52, 62, tr('今日はここまで（60 秒クールダウン＆記録まとめ）', 'Finish Session (60s Cooldown & Summary)'), () => ui.startCooldown(), { sub: 'COOL DOWN & SUMMARY', size: 18 });
  }

  // ── Gando's Smithy Page ──
  function drawSmith(g, W, H) {
    const game = G();
    if (!game) return;
    const inv = game.inventory;
    text(g, tr('ガンド爺の鍛冶場 — 鍛え直し＆盾の稽古', 'Old Gando\'s Smithy — Temper & Parry Drill'), 26, 130, { size: 21, color: C.fireA });
    text(g, `${tr('光のかけら', 'Shards')} ${inv.count('shard')}`, W - 26, 130, { size: 18, color: C.goldBright, align: 'right' });
    const buy = (cost, fn, okJa, okEn) => () => {
      if (inv.count('shard') < cost) { say(tr('かけらが足りない', 'Not enough Shards')); return; }
      if (fn() === false) return;
      inv.remove('shard', cost); say(tr(okJa, okEn));
    };
    // 持っている武器だけを並べる（2 列）
    const cost = (n) => [60, 90, 120][n];
    const NAMES = { sword: ['旅人の剣', 'Wayfarer Blade'], spear: ['風切りの槍', 'Windcutter Spear'], greatsword: ['岩断ちの大剣', 'Rockcleaver'], twinblade: ['双つ羽の短剣', 'Twin Feathers'] };
    const own = Object.keys(NAMES).filter((id) => inv.has(id)), cw = (W - 62) / 2;
    own.forEach((id, i) => {
      const x = 26 + (i % 2) * (cw + 10), y = 152 + (i >> 1) * 84, lv = inv.temper[id] | 0;
      card(g, x, y, cw, 74, 6, 'rgba(14, 19, 28, 0.72)', C.lineDim);
      drawIcon(g, id, x + 34, y + 37, 46);
      text(g, tr(...NAMES[id]), x + 66, y + 31, { size: 18, color: C.ink, maxW: cw - 180 });
      text(g, `${tr('鋭さ', 'EDGE')} ${'◆'.repeat(lv)}${'◇'.repeat(3 - lv)}`, x + 66, y + 56, { size: 14, color: C.goldBright, weight: 600 });
      if (lv < 3) btn(x + cw - 106, y + 13, 94, 48, `◆ ${cost(lv)}`, buy(cost(lv), () => { inv.temper[id]++; ctx.events.emit('temper', { itemId: id, level: inv.temper[id] }); }, `${NAMES[id][0]}が鋭くなった！`, `${NAMES[id][1]} is sharper!`), { size: 17, color: C.goldBright });
      else text(g, 'MAX', x + cw - 58, y + 44, { size: 18, align: 'center', color: C.dim });
    });
    if (!own.length) text(g, tr('まずは剣をひと振り、持っておいで。', 'Bring me a blade first.'), 26, 200, { size: 18, color: C.dim });
    const D = game.drill;
    text(g, tr('盾の稽古  SHIELD PARRY DRILL', 'SHIELD PARRY DRILL'), 26, 344, { size: 20, color: C.gold });
    text(g, tr('木人がゆっくり打ってくる。当たる瞬間に盾を押し出してジャスト受けを決めよう。', 'Push your shield forward the instant the dummy strikes for a Perfect Parry.'), 26, 376, { size: 15, color: C.ink, maxW: W - 52 });
    if (D && D.ready()) {
      btn(26, 404, W - 52, 66, D.active ? tr('稽古をやめる', 'Stop Drill') : tr('盾の稽古をはじめる', 'Start Shield Drill'), () => {
        if (D.active) D.stop(false);
        else D.start(game.npcs && game.npcs.byId.gando ? game.npcs.byId.gando.folk.pos : null);
        ui.closeMenu();
      }, { sub: D.active ? 'STOP THE DRILL' : 'START THE DRILL', size: 21, color: C.goldBright });
    }
    btn(26, 558, W - 52, 54, tr('閉じる', 'Close'), () => ui.closeMenu(), { sub: 'CLOSE', size: 18 });
  }

  function setPage(p) {
    if (!PAGES.some((x) => x.id === p) && !HIDDEN_PAGES.includes(p)) p = 'bag';
    page = p; sel = null; hoverIdx = -1; dirty = true;
    ctx.events.emit('ui:menu', { open, page });
  }

  function hideLasers() {
    for (const side of HANDS) {
      lasers[side].beam.visible = false;
      lasers[side].dot.visible = false;
    }
  }

  function hitIndexAt(px, py) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) return i;
    }
    return -1;
  }

  // ── open / close (TIME FREEZES WHILE OPEN!) ──
  const WAPI = {
    get open() { return open; },
    get page() { return page; },
    panel,
    map,
    openMenu(p = 'bag', opts = {}) {
      if (ctx.game?.cine?.active) return false;      // 物語の場面のあいだは開かない（字幕の板と重なり、場面も止まらない）
      if (p) page = PAGES.some((x) => x.id === p) || HIDDEN_PAGES.includes(p) ? p : 'bag';
      open = true; dirty = true; sel = null; hoverIdx = -1; byGesture = !!opts.gesture;
      map.invalidate();
      document.body.classList.add('awui-menu-open');
      if (!ctx.paused) ctx.setPaused(true, 'menu');
      ctx.events.emit('ui:menu', { open: true, page });
      return true;
    },
    closeMenu() {
      if (!open) return;
      open = false; byGesture = false; hoverIdx = -1;
      panel.mesh.visible = false;
      hideLasers();
      document.body.classList.remove('awui-menu-open');
      if (ctx.paused && ctx.pauseReason === 'menu') ctx.setPaused(false, 'menu');
      ctx.events.emit('ui:menu', { open: false, page });
    },
    redraw() { dirty = true; },
    click(x, y) {
      if (dirty || !hits.length) draw();
      const idx = hitIndexAt(x, y);
      if (idx >= 0) {
        try { hits[idx].action(); } catch (e) { /* ignore */ }
        ctx.events.emit('ui:click', {});
        dirty = true;
        return true;
      }
      return false;
    },
    update(dt, vr) {
      if (msgT > 0) { msgT -= dt; if (msgT <= 0) { msg = ''; dirty = true; } }
      const input = ctx.input;
      if (vr && input) {
        if (input.justPressed && input.justPressed('y')) { if (open) WAPI.closeMenu(); else WAPI.openMenu(page || 'bag'); }
        gestureTick(dt);
      }
      if (!open) { hideLasers(); return; }
      redrawT -= dt;
      if (page === 'map' && redrawT <= 0) { redrawT = 0.35; dirty = true; }
      if (page === 'stats' && redrawT <= 0) { redrawT = 1; dirty = true; }
      panel.mesh.visible = !!vr;
      if (vr) placeAndLaserPointer(dt);
      else hideLasers();
      if (dirty) draw();
    },
  };

  // Raising left wrist toward eyes opens the Item Box in VR
  const _g = new THREE.Vector3(), _hf = new THREE.Vector3();
  function gestureTick(dt) {
    const input = ctx.input, L = input.hands && input.hands.left;
    const realXR = !!(ctx.renderer && ctx.renderer.xr && ctx.renderer.xr.isPresenting);
    if (!realXR || !L || !L.tracked) { gestureT = 0; return; }
    const heldLeft = ctx.items && ctx.items.held && ctx.items.held.left;
    _h.copy(input.head.pos);
    _d.subVectors(L.pos, _h);
    const dist = _d.length();
    _d.normalize();
    _g.set(0, 0, -1).applyQuaternion(input.head.quat);
    _n.set(1, 0, 0).applyQuaternion(L.quat);
    _hf.set(0, 0, -1).applyQuaternion(L.quat);
    const looking = _g.dot(_d) > 0.93;
    const raised = L.pos.y > _h.y - 0.5 && dist > 0.18 && dist < 0.55;
    const turned = Math.abs(_n.dot(_d)) > 0.7 && Math.abs(_hf.dot(_d)) < 0.6;
    const facing = !heldLeft && looking && raised && turned;
    if (!open) {
      gestureT = facing ? gestureT + dt : 0;
      if (gestureT > 0.6) { gestureT = 0; WAPI.openMenu('bag', { gesture: true }); }
    } else if (byGesture) {
      gestureOff = (looking && raised) ? 0 : gestureOff + dt;
      if (gestureOff > 1.8) { gestureOff = 0; WAPI.closeMenu(); }
    }
  }

  /** Beat Saber–style dual laser pointer raycast against the floating 3D menu panel! */
  function placeAndLaserPointer(dt) {
    const input = ctx.input;
    _h.copy(input.head.pos);
    const yaw = input.head.yaw || 0;
    // Place comfortably at 1.05 m ahead, slightly below eye level
    _t.set(_h.x + Math.sin(yaw) * 1.05, _h.y - 0.08, _h.z - Math.cos(yaw) * 1.05);
    if (!panel.mesh.visible || panel.mesh.position.distanceToSquared(_t) > 2.2) panel.mesh.position.copy(_t);
    panel.mesh.position.lerp(_t, 1 - Math.exp(-dt / 0.18));
    panel.mesh.lookAt(_h);
    panel.mesh.updateMatrixWorld();

    // Panel plane normal (+Z in panel local space) & origin
    panel.mesh.getWorldPosition(_pPos);
    panel.mesh.getWorldQuaternion(_q);
    _pNorm.set(0, 0, 1).applyQuaternion(_q).normalize();

    if (pressCool > 0) pressCool -= dt;
    let newHover = -1;
    let hoverHand = null;

    for (const side of HANDS) {
      const hd = input.hands?.[side];
      const L = lasers[side];
      if (!hd || !hd.tracked) { L.beam.visible = false; L.dot.visible = false; continue; }

      // Laser originates from aim ray of controller
      _orig.copy(hd.aimPos || hd.pos);
      _dir.set(0, 0, -1).applyQuaternion(hd.aimQuat || hd.quat).normalize();

      // Ray-plane intersection
      const denom = _dir.dot(_pNorm);
      let beamLen = 1.6;
      let hitOnPanel = false;
      let u = 0, v = 0;
      if (Math.abs(denom) > 1e-4) {
        const dist = _hitW.copy(_pPos).sub(_orig).dot(_pNorm) / denom;
        if (dist > 0.05 && dist < 3.5) {
          _hitW.copy(_orig).addScaledVector(_dir, dist);
          _hitL.copy(_hitW);
          panel.mesh.worldToLocal(_hitL);
          u = _hitL.x / panel.wM + 0.5;
          v = 0.5 - _hitL.y / panel.hM;
          if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
            hitOnPanel = true;
            beamLen = dist;
          }
        }
      }

      // Render glowing Beat Saber laser beam from controller tip
      L.beam.visible = true;
      L.beam.position.copy(_orig);
      L.beam.quaternion.copy(hd.aimQuat || hd.quat);
      L.beam.scale.set(1, 1, beamLen);

      if (hitOnPanel) {
        L.dot.visible = true;
        L.dot.position.set(_hitL.x, _hitL.y, 0.004);
        const px = u * panel.w, py = v * panel.h;
        const idx = hitIndexAt(px, py);
        if (idx >= 0) {
          newHover = idx;
          hoverHand = side;
        }
        const trig = side === 'left' ? 'triggerL' : 'triggerR';
        if (input.justPressed?.(trig) && pressCool <= 0) {
          pressCool = 0.22;
          if (WAPI.click(px, py)) {
            try { input.haptic(side, 0.22, 18); } catch {}
          }
        }
      } else {
        L.dot.visible = false;
      }
    }

    if (newHover !== hoverIdx) {
      hoverIdx = newHover;
      dirty = true;
      if (hoverIdx >= 0 && hoverHand) {
        try { input.haptic(hoverHand, 0.08, 10); } catch {}
      }
    }
  }

  return WAPI;
}
