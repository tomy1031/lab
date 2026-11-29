// js/ui/wrist.js — Breath of the Wild–inspired Time-Stopping Item Box & Adventure Menu (800×640).
// Opening FREEZES world time (ctx.setPaused(true, 'menu')) so you can calmly pick Left Hand & Right Hand
// equipment, eat food to heal, replay 3D Wind Memories, check the Island Map, or adjust settings — even mid-combat!
// Works identically in VR (floating 3D panel ahead of the left wrist/view, direct finger touch) and PC (overlay click).
import * as THREE from 'three';
import { makePanel, card, text, C, roundRect, wrap } from './text.js';
import { drawIcon } from './icons.js';
import { createMapPainter } from './map.js';

const PAGES = [
  { id: 'bag', name: 'アイテム', en: 'ITEM BOX' },
  { id: 'story', name: '記憶・物語', en: 'MEMORIES' },
  { id: 'map', name: '地図', en: 'MAP' },
  { id: 'stats', name: '記録', en: 'LOG' },
  { id: 'settings', name: '設定', en: 'CONFIG' },
  { id: 'rest', name: '休む', en: 'REST' },
];
const HIDDEN_PAGES = ['smith'];

const BAG_FILTERS = [
  { id: 'all', name: 'すべて' },
  { id: 'gear', name: '武器・盾・弓' },
  { id: 'tool', name: '翼・道具' },
  { id: 'food', name: '食料・回復' },
];

const SETTING_ORDER = ['turnMode', 'snapAngle', 'smoothTurnSpeed', 'vignette', 'moveDirection', 'stepSensitivity', 'strideScale', 'armAssist',
  'armOnlyWalk', 'stickMove', 'seated', 'duckDepth', 'combatFreq', 'parryWindow', 'talkGesture', 'jumpView', 'climbAssist', 'edgeGuard', 'knockback', 'stickyGear', 'gripToggle', 'dominantHand', 'hudMode', 'quality',
  'weightKg', 'volMaster', 'volSfx', 'volMusic', 'runBeat', 'haptics'];
const STEP_OVERRIDE = { strideScale: 0.1, weightKg: 5, volMaster: 0.1, volSfx: 0.1, volMusic: 0.1, haptics: 0.25, smoothTurnSpeed: 30 };
const FALLBACK_DEFS = {
  turnMode: { options: ['snap', 'smooth'], label: '向きを変える', en: 'TURN' }, snapAngle: { options: [30, 45], label: 'スナップ角度', en: 'SNAP' },
  smoothTurnSpeed: { min: 30, max: 240, label: 'スムーズターン', en: 'SMOOTH' }, vignette: { options: [1, 0, 2], label: 'ビネット', en: 'VIGNETTE', names: { 0: 'なし', 1: '弱', 2: '強' } },
  moveDirection: { options: ['head', 'hands'], label: '進む向き', en: 'DIRECTION' }, stepSensitivity: { options: ['mid', 'low', 'high'], label: '足踏みの感度', en: 'STEP SENS.' },
  strideScale: { min: 0.7, max: 1.5, label: '速さの倍率', en: 'STRIDE' }, armAssist: { label: '腕ふりアシスト', en: 'ARM ASSIST' }, armOnlyWalk: { label: '腕ふりだけで歩く', en: 'ARM ONLY' },
  stickMove: { label: 'スティックで歩く', en: 'STICK' }, seated: { label: '座って遊ぶ', en: 'SEATED' }, duckDepth: { options: ['normal', 'shallow'], label: 'しゃがみの深さ', en: 'DUCK' },
  edgeGuard: { label: '崖の縁で止まる', en: 'EDGE GUARD' }, knockback: { label: 'ノックバック', en: 'KNOCKBACK' }, gripToggle: { label: 'グリップ切り替え式', en: 'GRIP TOGGLE' }, stickyGear: { label: '武器は手から離れない', en: 'STICKY GEAR' },
  dominantHand: { options: ['right', 'left'], label: '利き手', en: 'HAND' }, hudMode: { options: ['float', 'wrist'], label: 'HUD', en: 'HUD' },
  quality: { options: ['auto', 'low', 'mid', 'high'], label: '画質', en: 'QUALITY' }, weightKg: { min: 25, max: 200, label: '体重 kg', en: 'WEIGHT' },
  volMaster: { min: 0, max: 1, label: '音量', en: 'VOLUME' }, volSfx: { min: 0, max: 1, label: '効果音', en: 'SFX' }, volMusic: { min: 0, max: 1, label: '音楽', en: 'MUSIC' },
  runBeat: { label: '走りの拍', en: 'RUN BEAT' }, haptics: { min: 0, max: 1, label: '振動', en: 'HAPTICS' },
  combatFreq: { options: ['low', 'normal', 'high'], label: '戦いの頻度', en: 'COMBAT', names: { low: '少なめ', normal: 'ふつう', high: '多め' } },
};
const VALUE_NAMES = { snap: 'スナップ', smooth: 'スムーズ', head: '頭', hands: '手', mid: '中', low: '低', high: '高', normal: 'ふつう', shallow: '浅い',
  right: '右', left: '左', float: 'うく板', wrist: '腕輪', auto: '自動' };

export function createWrist(ctx, S, ui) {
  const panel = makePanel(ctx, 800, 640, 0.44, { mipmaps: false, renderOrder: 70, depthTest: false });
  ctx.scene.add(panel.mesh);
  panel.mesh.visible = false;
  // hover dot for touching finger in VR
  const dot = new THREE.Mesh(new THREE.RingGeometry(0.004, 0.008, 16), new THREE.MeshBasicMaterial({ color: 0x5ceeff, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  dot.renderOrder = 71; dot.visible = false;
  panel.mesh.add(dot);
  const map = createMapPainter(ctx);

  let page = 'bag', bagFilter = 'all', open = false, hits = [], dirty = true, redrawT = 0, sel = null, msg = '', msgT = 0;
  let gestureT = 0, gestureOff = 0, byGesture = false, lastDepth = 1, pressCool = 0, settingsCol = 0;
  const _tip = new THREE.Vector3(), _loc = new THREE.Vector3(), _h = new THREE.Vector3(), _n = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3();
  const G = () => ctx.game;

  // ── drawing helpers ──
  function btn(x, y, w, h, label, action, opts = {}) {
    const fill = opts.fill || (opts.on ? 'rgba(92, 238, 255, 0.16)' : 'rgba(18, 24, 34, 0.82)');
    const stroke = opts.stroke || (opts.on ? C.cyan : C.line);
    card(panel.g, x, y, w, h, opts.r ?? 5, fill, stroke, !!opts.on || !!opts.corners);
    if (label) text(panel.g, label, x + w / 2, y + h / 2 + (opts.sub ? -1 : 7), { size: opts.size || 20, weight: opts.weight || 700, align: 'center', color: opts.color || (opts.on ? C.white : C.ink), maxW: w - 14 });
    if (opts.sub) text(panel.g, opts.sub, x + w / 2, y + h / 2 + 18, { size: 11, align: 'center', color: opts.on ? C.cyan : C.dim, weight: 600, maxW: w - 14 });
    if (action) hits.push({ x, y, w, h, action });
  }

  function draw() {
    const g = panel.g, W = panel.w, H = panel.h;
    hits = [];
    g.clearRect(0, 0, W, H);
    // Sleek BotW obsidian glass frame
    card(g, 2, 2, W - 4, H - 4, 8, 'rgba(9, 13, 20, 0.94)', 'rgba(232, 208, 142, 0.42)', true);

    // Subtle top status strip: TIME FROZEN + Close button
    g.fillStyle = 'rgba(232, 208, 142, 0.06)';
    g.fillRect(4, 4, W - 8, 30);
    text(g, '◆ WINDWALKER  ·  蒼風の記憶', 18, 24, { size: 13, weight: 700, color: C.gold, serif: true });
    text(g, '⏸ TIME FROZEN — 時間停止中', W / 2, 24, { size: 13, weight: 700, align: 'center', color: C.cyan });
    btn(W - 96, 6, 84, 24, '✕ 閉じる', () => W.closeMenu(), { size: 13, r: 4, fill: 'rgba(239, 59, 74, 0.18)', stroke: 'rgba(239, 59, 74, 0.5)', color: '#ffb5bc' });

    // Top navigation tabs (BotW clean hairline style)
    const tabY = 40, tabH = 48;
    const tw = (W - 28) / PAGES.length;
    PAGES.forEach((p, i) => {
      const on = p.id === page;
      btn(14 + i * tw + 2, tabY, tw - 4, tabH, p.name, () => setPage(p.id), { on, sub: p.en, size: 17 });
    });

    // Horizontal gold divider
    g.fillStyle = C.lineDim;
    g.fillRect(14, 94, W - 28, 1.5);

    try {
      if (page === 'bag') drawBag(g, W, H);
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

  // ── Equip helpers (Direct Left Hand & Right Hand equipping!) ──
  function equipToHand(itemId, hand) {
    const game = G(), inv = game && game.inventory, items = ctx.items;
    if (!inv || !items || items.isStub || !inv.has(itemId)) return;
    const d = inv.def(itemId);
    if (!d) return;
    if (d.stack > 1) {
      // Consumable: take 1 into hand
      inv.remove(itemId, 1);
      if (items.held[hand]) items.stow(hand, null);
      items.createInHand(itemId, hand, 'bag', null);
    } else {
      items.equip(itemId, hand);
      inv.markOut(itemId);
    }
    const sideLabel = hand === 'left' ? '左手' : '右手';
    say(`${d.name} を${sideLabel}に装備した`);
    ctx.events.emit('inventory:change', { hand, itemId });
    dirty = true;
  }

  function unequipHand(hand) {
    const items = ctx.items;
    if (!items || items.isStub || !items.held?.[hand]) return;
    const id = items.held[hand].id;
    items.unequip?.(hand) || items.stow?.(hand, null);
    say(`${hand === 'left' ? '左手' : '右手'}を外した (${name(id)})`);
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
    say('左手と右手の装備を入れ替えた');
    dirty = true;
  }

  function consumeFromBox(itemId) {
    const game = G(), inv = game && game.inventory;
    if (!game || !inv || !inv.has(itemId)) return;
    const d = inv.def(itemId);
    if (!d) return;
    if (itemId === 'flask') {
      game.eat('flask', 'drink');
      say('息吹の水筒を飲んだ — HP +2');
    } else if (d.food) {
      inv.remove(itemId, 1);
      game.eat(itemId, 'eat');
      const hpTxt = d.food.hp === 'full' ? 'HP 全回復' : d.food.hp ? `HP +${d.food.hp}` : '';
      const stTxt = d.food.stamina === 'full' ? '追い風 全回復' : d.food.stamina ? `追い風 +${d.food.stamina}` : '';
      say(`${d.name} を食べた ${[hpTxt, stTxt].filter(Boolean).join(' · ')}`);
      if (!inv.has(itemId)) sel = null;
    }
    dirty = true;
  }

  // ── PAGE 1: BotW Item Box (左手・右手 個別装備 + 即時回復) ──
  function drawBag(g, W, H) {
    const game = G(), inv = game && game.inventory, items = ctx.items;
    if (!inv) return;
    const heldL = items && items.held && items.held.left ? items.held.left.id : null;
    const heldR = items && items.held && items.held.right ? items.held.right.id : null;

    // 1. Equipped Left Hand / Right Hand Bar
    const eqY = 104, eqH = 74;
    const drawHandBox = (x, w, hand, id, label, accent) => {
      card(g, x, eqY, w, eqH, 6, 'rgba(18, 25, 36, 0.88)', id ? accent : C.lineDim, !!id);
      text(g, label, x + 14, eqY + 21, { size: 12, weight: 700, color: accent });
      if (id) {
        drawIcon(g, id, x + 42, eqY + 46, 42);
        const d = inv.def(id);
        text(g, d ? d.name : id, x + 76, eqY + 46, { size: 19, weight: 700, color: C.white, maxW: w - 154 });
        text(g, (d && d.en) || '', x + 76, eqY + 64, { size: 11, color: C.dim, maxW: w - 154 });
        btn(x + w - 74, eqY + 20, 62, 34, '外す', () => unequipHand(hand), { size: 14, r: 4, fill: 'rgba(255,255,255,0.06)', stroke: C.lineDim });
      } else {
        text(g, '素手  EMPTY', x + 20, eqY + 50, { size: 17, color: C.dim });
      }
    };
    drawHandBox(16, 336, 'left', heldL, '◀ 左手  LEFT HAND', C.cyan);
    btn(360, eqY + 14, 80, 46, '⇄ 入替', () => swapHands(), { sub: 'SWAP', size: 15, r: 6 });
    drawHandBox(448, 336, 'right', heldR, '▶ 右手  RIGHT HAND', C.goldBright);

    // 2. Category Filter Tabs + Currencies
    const fltY = 188;
    BAG_FILTERS.forEach((f, i) => {
      btn(16 + i * 116, fltY, 110, 30, f.name, () => { bagFilter = f.id; dirty = true; }, { on: bagFilter === f.id, size: 14, r: 4 });
    });
    // Key collectibles summary on the right
    drawIcon(g, 'shard', 520, fltY + 15, 22);
    text(g, `${inv.count('shard')}`, 536, fltY + 21, { size: 16, weight: 700, color: C.goldBright });
    drawIcon(g, 'aetherseed', 610, fltY + 15, 22);
    text(g, `${inv.count('aetherseed')}/24`, 626, fltY + 21, { size: 16, weight: 700, color: C.cyan });
    drawIcon(g, 'pearl', 710, fltY + 15, 22);
    text(g, `${inv.count('pearl')}`, 726, fltY + 21, { size: 16, weight: 700, color: C.white });

    // 3. BotW Item Box Grid (6 cols × 3 rows)
    const rawList = inv.list().filter((e) => e.id !== 'aetherseed' && e.id !== 'pearl' && e.id !== 'shard');
    const orderRank = { sword: 1, shield: 2, bow: 3, glider: 4, spear: 5, torch: 6, windfan: 7, flask: 8, bomb: 9, arrow: 10, waybell: 11 };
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
    const gx0 = 16, gy0 = 228;
    filtered.slice(0, 18).forEach((e, i) => {
      const x = gx0 + (i % cols) * (cw + gap);
      const y = gy0 + Math.floor(i / cols) * (ch + gap);
      const on = sel === e.id;
      const isL = heldL === e.id, isR = heldR === e.id;
      card(g, x, y, cw, ch, 6, on ? 'rgba(92, 238, 255, 0.14)' : 'rgba(15, 20, 30, 0.78)', on ? C.cyan : (isL || isR ? C.gold : 'rgba(232,208,142,0.18)'), on);
      drawIcon(g, e.id, x + cw / 2, y + 36, 48);
      const d = inv.def(e.id);
      if (d && d.stack > 1) {
        text(g, `×${e.count}`, x + cw - 8, y + 22, { size: 16, weight: 800, align: 'right', color: C.white });
      }
      // Crisp L / R equipped badges
      if (isL) {
        roundRect(g, x + 6, y + 6, 22, 20, 3); g.fillStyle = C.cyan; g.fill();
        text(g, 'L', x + 17, y + 21, { size: 13, weight: 800, align: 'center', color: '#080b11', shadow: false });
      }
      if (isR) {
        roundRect(g, x + (isL ? 30 : 6), y + 6, 22, 20, 3); g.fillStyle = C.goldBright; g.fill();
        text(g, 'R', x + (isL ? 41 : 17), y + 21, { size: 13, weight: 800, align: 'center', color: '#080b11', shadow: false });
      }
      text(g, d ? d.name : e.id, x + cw / 2, y + ch - 10, { size: 13, weight: 600, align: 'center', color: on ? C.white : C.ink, maxW: cw - 10 });
      hits.push({ x, y, w: cw, h: ch, action: () => { sel = e.id; dirty = true; } });
    });

    // 4. Bottom Detail & Direct Hand Equip Bar
    const footY = 514;
    card(g, 16, footY, W - 32, 112, 6, 'rgba(14, 19, 28, 0.92)', C.line);
    if (sel && inv.has(sel)) {
      const d = inv.def(sel);
      drawIcon(g, sel, 56, footY + 56, 56);
      text(g, `${d ? d.name : sel}`, 98, footY + 34, { size: 22, weight: 700, color: C.goldBright, maxW: 320 });
      text(g, `${(d && d.en) || ''}`, 98, footY + 54, { size: 12, color: C.dim, maxW: 320 });
      const lines = wrap(g, (d && d.desc) || '', 315, 14, 500);
      text(g, lines[0] || '', 98, footY + 78, { size: 14, color: C.ink, weight: 500 });
      if (lines[1]) text(g, lines[1], 98, footY + 97, { size: 14, color: C.ink, weight: 500 });

      // Action buttons on right side
      const bx = 424;
      if (sel === 'waybell') {
        btn(bx, footY + 24, 344, 62, '🔔 道しるべの鈴を鳴らす', () => { ui.closeMenu(); ui.guide(); }, { sub: 'SEND LIGHT RIBBON TO OBJECTIVE', size: 19, on: true });
      } else {
        const isFood = !!(d && (d.cat === 'food' || sel === 'flask'));
        if (isFood) {
          btn(bx, footY + 12, 344, 44, sel === 'flask' ? '💧 いま飲む（HP +2）' : '🍎 いま食べる（即回復）', () => consumeFromBox(sel), {
            size: 17, fill: 'rgba(56, 230, 154, 0.2)', stroke: C.green, color: '#c8ffe6',
          });
          btn(bx, footY + 62, 168, 38, '◀ 左手に持つ', () => equipToHand(sel, 'left'), { size: 15, stroke: C.cyan });
          btn(bx + 176, footY + 62, 168, 38, '▶ 右手に持つ', () => equipToHand(sel, 'right'), { size: 15, stroke: C.goldBright });
        } else {
          btn(bx, footY + 18, 168, 74, '◀ 左手に装備', () => equipToHand(sel, 'left'), {
            sub: heldL === sel ? 'EQUIPPED (L)' : 'EQUIP LEFT HAND', size: 18,
            fill: heldL === sel ? 'rgba(92, 238, 255, 0.24)' : 'rgba(92, 238, 255, 0.12)', stroke: C.cyan, color: C.white, corners: true,
          });
          btn(bx + 176, footY + 18, 168, 74, '▶ 右手に装備', () => equipToHand(sel, 'right'), {
            sub: heldR === sel ? 'EQUIPPED (R)' : 'EQUIP RIGHT HAND', size: 18,
            fill: heldR === sel ? 'rgba(255, 227, 148, 0.26)' : 'rgba(232, 208, 142, 0.14)', stroke: C.goldBright, color: C.white, corners: true,
          });
        }
      }
    } else {
      text(g, 'アイテムを選んで「左手」または「右手」に装備してください', W / 2, footY + 62, { size: 17, align: 'center', color: C.dim });
    }
  }

  // ── PAGE 2: Story & 6 Immersive 3D Wind Memories (蒼風の記憶) ──
  function drawStory(g, W, H) {
    const game = G(), Q = game && game.quest, M = game && game.memories;
    const rung = Q ? Object.values(Q.towers).filter(Boolean).length : 0;
    const foundN = M ? M.foundCount() : 0;

    // Main Story Progress Card
    card(g, 16, 106, W - 32, 86, 6, 'rgba(15, 21, 32, 0.86)', C.line, true);
    text(g, '物語  ·  蒼風の記憶（MEMORIES OF THE AZURE WIND）', 32, 132, { size: 14, weight: 700, color: C.gold, serif: true });
    text(g, (Q && Q.objective && Q.objective.text) ? `現在の目標：${Q.objective.text}` : '四つの鐘塔と六つの記憶を巡り、凪の心臓を鎮めよう', 32, 162, { size: 20, weight: 700, color: C.white, maxW: 520 });
    text(g, `鐘塔  ${rung} / 4`, W - 180, 142, { size: 17, weight: 700, color: C.goldBright });
    text(g, `記憶  ${foundN} / 6`, W - 180, 170, { size: 17, weight: 700, color: C.cyan });

    text(g, '島に散った六つの記憶 — 光の柱に触れると、その場で過去の回想が立体再現されます', 20, 218, { size: 14, color: C.dim });

    // 2 cols × 3 rows Memory Cards
    const list = (M && M.list) || [];
    const cw = 378, ch = 122, gap = 12;
    list.forEach((m, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 16 + col * (cw + gap), y = 230 + row * (ch + gap);
      const found = M.isFound(m.id);
      card(g, x, y, cw, ch, 6, found ? 'rgba(18, 30, 44, 0.9)' : 'rgba(14, 18, 26, 0.72)', found ? C.cyan : C.lineDim, found);
      text(g, `記憶 ${m.num}`, x + 16, y + 26, { size: 13, weight: 700, color: found ? C.cyan : C.dim });
      text(g, found ? `「${m.title}」` : '「？？？ — 未発見の記憶」', x + 76, y + 28, { size: 18, weight: 700, color: found ? C.white : C.dim, maxW: 280, serif: true });
      text(g, found ? `${m.place}  ·  ${m.en}` : `手がかり：${m.place}`, x + 16, y + 54, { size: 13, color: found ? C.gold : C.dim, maxW: cw - 32 });
      const descLines = wrap(g, found ? m.beats[0].line : m.clue, cw - 32, 13, 500);
      text(g, descLines[0] || '', x + 16, y + 78, { size: 13, color: C.ink, weight: 500 });
      if (found) {
        btn(x + cw - 154, y + ch - 38, 140, 28, '▶ 回想を追体験', () => {
          ui.closeMenu();
          M.play(m.id, { replay: true });
        }, { size: 13, on: true, r: 4 });
      } else {
        text(g, '未解放 · 現地で光の柱に触れる', x + 16, y + ch - 14, { size: 12, color: C.dim });
      }
    });
  }

  // ── PAGE 3: Map ──
  function drawMap(g, W, H) {
    map.draw(g, 150, 106, 490, S);
    const o = G() && G().quest && G().quest.objective;
    text(g, o && o.text ? `★ ${o.text}` : '★ 目的地なし', 24, 622, { size: 17, color: C.goldBright, maxW: 440 });
    text(g, '⌂ 村・集落   ◆ 記憶   ▲ 鐘塔   ● 祠', W - 24, 622, { size: 15, color: C.dim, align: 'right' });
  }

  // ── PAGE 4: Stats / Adventure Log ──
  function drawStats(g, W, H) {
    const game = G(), st = game && game.stats;
    if (!st) return;
    const d = st.today ? st.today() : { steps: 0, kcal: 0, activeSec: 0, distance: 0 };
    text(g, '今日の旅の記録  TODAY', 26, 126, { size: 16, color: C.gold });
    const big = (x, y, v, unit, label) => {
      text(g, v, x, y, { size: 42, weight: 800, color: C.white });
      text(g, unit, x + g.measureText(v).width + 8, y, { size: 18, color: C.gold });
      text(g, label, x, y + 24, { size: 14, color: C.dim, weight: 500 });
    };
    big(30, 180, d.steps.toLocaleString(), '歩', '歩数 STEPS');
    big(230, 180, (d.distance || 0).toFixed(2), 'km', '旅した距離 DISTANCE');
    big(430, 180, Math.round(d.kcal).toString(), 'kcal', '消費目安 ESTIMATE');
    big(630, 180, Math.floor(d.activeSec / 60).toString(), '分', 'アクティブ ACTIVE');

    text(g, `最高ケイデンス ${st.session.bestCadence || 0} spm`, 30, 244, { size: 17, color: C.cyan });
    text(g, `現在の運動強度 ${st.met.toFixed(1)} MET`, 320, 244, { size: 17, color: C.cyan });

    // Last 7 days bar chart
    text(g, '7 日間の歩数  LAST 7 DAYS', 26, 294, { size: 15, color: C.dim });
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
      const bx = 54 + i * 102, bh = 135 * x.v / max;
      roundRect(g, bx, 466 - bh, 56, Math.max(4, bh), 4);
      g.fillStyle = i === 6 ? C.goldBright : 'rgba(92, 238, 255, 0.55)'; g.fill();
      text(g, x.label, bx + 28, 490, { size: 14, align: 'center', color: C.dim, weight: 500 });
      if (x.v) text(g, x.v >= 1000 ? `${(x.v / 1000).toFixed(1)}k` : `${x.v}`, bx + 28, 458 - bh, { size: 14, align: 'center', color: C.ink });
    });

    text(g, `累計 ${st.steps.toLocaleString()} 歩 · ${st.distance.toFixed(1)} km · ${Math.round(st.kcal)} kcal · ${Object.keys(st.days).length} 日`, 26, 536, { size: 17, color: C.ink, maxW: W - 52 });
    btn(26, 558, 240, 56, '今日はここまで', () => { ui.startCooldown(); }, { sub: 'COOL DOWN', size: 18 });
    const app = ctx.app;
    if (app && typeof app.toTitle === 'function') {
      btn(W - 266, 558, 240, 56, 'タイトルへ戻る', () => {
        try { game.save && game.save(); } catch (e) { /* ignore */ }
        ui.closeMenu();
        try { const r = app.toTitle(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ }
      }, { sub: 'BACK TO TITLE', size: 18 });
    }
  }

  // ── PAGE 5: Settings ──
  function settingDefs() { return (ctx.settings && ctx.settings.defs) || FALLBACK_DEFS; }
  function fmt(key, v, d) {
    if (typeof v === 'boolean') return v ? 'オン' : 'オフ';
    if (d && d.names && d.names[v] != null) return d.names[v];
    if (VALUE_NAMES[v] != null) return VALUE_NAMES[v];
    if (typeof v === 'number') {
      if (key.startsWith('vol') || key === 'haptics') return `${Math.round(v * 100)}%`;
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
      text(g, d.label || k, 30, y + 25, { size: 18, color: C.ink, maxW: 320 });
      text(g, d.en || '', 360, y + 25, { size: 12, color: C.dim, weight: 500, maxW: 140 });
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
    btn(26, 574, 280, 48, settingsCol === pages - 1 ? '← 最初のページ' : '次のページ →', () => { settingsCol = (settingsCol + 1) % pages; dirty = true; }, { size: 18 });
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
    set.set(k, +nv.toFixed(3)); dirty = true;
  }

  // ── PAGE 6: Rest & Supply ──
  function drawRest(g, W, H) {
    const game = G();
    if (!game) return;
    const near = game.checkpoints && game.checkpoints.nearLit(12);
    const inv = game.inventory;
    const goTo = (h, label) => () => {
      if (ctx.world && typeof ctx.world.setTimeOfDay === 'function') ctx.world.setTimeOfDay(h);
      ctx.events.emit('ui:toast', { text: `${label}まで休んだ`, sub: 'RESTED · HP 回復', kind: 'info', ms: 2500 });
      game.vitals.heal('full');
      game.requestSave && game.requestSave(true);
      ui.closeMenu();
    };
    text(g, near ? `${near.name} — ひと休み` : '焚き火・時刻を進める', 26, 130, { size: 22, color: C.goldBright });
    btn(26, 148, 240, 72, '朝まで休む', goTo(7, '朝'), { sub: 'MORNING 7:00', size: 21 });
    btn(280, 148, 240, 72, '夕方まで休む', goTo(17, '夕方'), { sub: 'EVENING 17:00', size: 21 });
    btn(534, 148, 240, 72, '夜まで休む', goTo(21, '夜'), { sub: 'NIGHT 21:00', size: 21 });

    // Supply exchange
    text(g, `旅の支度  —  光のかけら ${inv.count('shard')}`, 26, 266, { size: 18, color: C.gold });
    const buy = (cost, fn, okMsg) => () => {
      if (inv.count('shard') < cost) { say('光のかけらが足りない NOT ENOUGH SHARDS'); return; }
      if (fn() === false) { say('これ以上持てない FULL'); return; }
      inv.remove('shard', cost); say(okMsg);
    };
    const row = (y, icon, label, sub, cost, fn, okMsg) => {
      card(g, 26, y, W - 52, 62, 6, 'rgba(14, 19, 28, 0.72)', C.lineDim);
      drawIcon(g, icon, 62, y + 31, 42);
      text(g, label, 102, y + 29, { size: 19, color: C.ink });
      text(g, sub, 102, y + 50, { size: 13, color: C.dim, weight: 500 });
      btn(W - 180, y + 8, 140, 46, `◆ ${cost}`, buy(cost, fn, okMsg), { size: 18, color: C.goldBright });
    };
    row(282, 'arrow', '矢 ×10', 'ARROWS', 20, () => inv.add('arrow', 10) > 0 || false, '矢を 10 本そろえた');
    row(354, 'bomb', '爆ぜ実 ×3', 'BURSTFRUIT', 30, () => inv.add('bomb', 3) > 0 || false, '爆ぜ実を 3 つ手に入れた');
    row(426, 'apple', '陽りんご ×3', 'SUN APPLES', 15, () => inv.add('apple', 3) > 0 || false, '陽りんごを 3 つ手に入れた');
    btn(26, 540, W - 52, 62, '今日はここまで（60 秒クールダウン＆記録まとめ）', () => ui.startCooldown(), { sub: 'COOL DOWN & SUMMARY', size: 19 });
  }

  // ── Gando's Smithy Page ──
  function drawSmith(g, W, H) {
    const game = G();
    if (!game) return;
    const inv = game.inventory;
    text(g, 'ガンド爺の鍛冶場 — 鍛え直し＆盾の稽古', 26, 130, { size: 22, color: C.fireA });
    text(g, `光のかけら ${inv.count('shard')}`, W - 26, 130, { size: 18, color: C.goldBright, align: 'right' });
    const buy = (cost, fn, okMsg) => () => {
      if (inv.count('shard') < cost) { say('かけらが足りない NOT ENOUGH SHARDS'); return; }
      if (fn() === false) return;
      inv.remove('shard', cost); say(okMsg);
    };
    const row = (y, icon, label, sub, cost, fn, okMsg, disabled) => {
      card(g, 26, y, W - 52, 64, 6, 'rgba(14, 19, 28, 0.72)', C.lineDim);
      drawIcon(g, icon, 62, y + 32, 44);
      text(g, label, 102, y + 30, { size: 20, color: disabled ? C.dim : C.ink });
      text(g, sub, 102, y + 52, { size: 13, color: C.dim, weight: 500 });
      if (!disabled) btn(W - 180, y + 8, 140, 48, `◆ ${cost}`, buy(cost, fn, okMsg), { size: 18, color: C.goldBright });
      else text(g, 'MAX', W - 110, y + 40, { size: 18, align: 'center', color: C.dim });
    };
    const ts = inv.temper.sword | 0, tp = inv.temper.spear | 0;
    const cost = (n) => [60, 90, 120][n];
    row(152, 'sword', `旅人の剣を鍛え直す（+1）  ${ts}/3`, 'TEMPER WAYFARER BLADE', cost(ts), () => { inv.temper.sword++; ctx.events.emit('temper', { itemId: 'sword', level: inv.temper.sword }); }, '剣がさらに鋭くなった！', ts >= 3 || !inv.has('sword'));
    row(228, 'spear', `風切りの槍を鍛え直す（+1）  ${tp}/3`, 'TEMPER WINDCUTTER SPEAR', cost(tp), () => { inv.temper.spear++; ctx.events.emit('temper', { itemId: 'spear', level: inv.temper.spear }); }, '槍がさらに鋭くなった！', tp >= 3 || !inv.has('spear'));
    const D = game.drill;
    text(g, '盾の稽古  SHIELD PARRY DRILL', 26, 344, { size: 20, color: C.gold });
    text(g, '木人がゆっくり打ってくる。当たる瞬間に盾を押し出してジャスト受けを決めよう。', 26, 376, { size: 16, color: C.ink, maxW: W - 52 });
    if (D && D.ready()) {
      btn(26, 404, W - 52, 66, D.active ? '稽古をやめる' : '盾の稽古をはじめる', () => {
        if (D.active) D.stop(false);
        else D.start(game.npcs && game.npcs.byId.gando ? game.npcs.byId.gando.folk.pos : null);
        ui.closeMenu();
      }, { sub: D.active ? 'STOP THE DRILL' : 'START THE DRILL', size: 22, color: C.goldBright });
    }
    btn(26, 558, W - 52, 54, '閉じる', () => ui.closeMenu(), { sub: 'CLOSE', size: 18 });
  }

  function setPage(p) {
    if (!PAGES.some((x) => x.id === p) && !HIDDEN_PAGES.includes(p)) p = 'bag';
    page = p; sel = null; dirty = true;
    ctx.events.emit('ui:menu', { open, page });
  }

  // ── open / close (TIME FREEZES WHILE OPEN!) ──
  const W = {
    get open() { return open; },
    get page() { return page; },
    panel,
    map,
    openMenu(p = 'bag', opts = {}) {
      if (p) page = PAGES.some((x) => x.id === p) || HIDDEN_PAGES.includes(p) ? p : 'bag';
      const wasOpen = open;
      open = true; dirty = true; sel = null; byGesture = !!opts.gesture;
      map.invalidate();
      document.body.classList.add('awui-menu-open');
      // Freeze world time while selecting items / reading memories / checking map!
      if (!ctx.paused) ctx.setPaused(true, 'menu');
      if (!wasOpen) ctx.events.emit('ui:menu', { open: true, page });
      else ctx.events.emit('ui:menu', { open: true, page });
      return true;
    },
    closeMenu() {
      if (!open) return;
      open = false; byGesture = false;
      panel.mesh.visible = false; dot.visible = false;
      document.body.classList.remove('awui-menu-open');
      // Resume world time if we were the ones who paused it!
      if (ctx.paused && ctx.pauseReason === 'menu') ctx.setPaused(false, 'menu');
      ctx.events.emit('ui:menu', { open: false, page });
    },
    redraw() { dirty = true; },
    click(x, y) {
      if (dirty || !hits.length) draw();
      for (let i = hits.length - 1; i >= 0; i--) {
        const h = hits[i];
        if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
          try { h.action(); } catch (e) { /* ignore */ }
          ctx.events.emit('ui:click', {});
          dirty = true;
          return true;
        }
      }
      return false;
    },
    update(dt, vr) {
      if (msgT > 0) { msgT -= dt; if (msgT <= 0) { msg = ''; dirty = true; } }
      const input = ctx.input;
      if (vr && input) {
        // Y button toggles the time-stopping Item Box & Adventure Menu!
        if (input.justPressed && input.justPressed('y')) { if (open) W.closeMenu(); else W.openMenu(page || 'bag'); }
        gestureTick(dt);
      }
      if (!open) return;
      redrawT -= dt;
      if (page === 'map' && redrawT <= 0) { redrawT = 0.35; dirty = true; }
      if (page === 'stats' && redrawT <= 0) { redrawT = 1; dirty = true; }
      if (dirty) draw();
      panel.mesh.visible = !!vr;
      if (vr) placeAndTouch(dt);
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
      if (gestureT > 0.6) { gestureT = 0; W.openMenu('bag', { gesture: true }); }
    } else if (byGesture) {
      gestureOff = (looking && raised) ? 0 : gestureOff + dt;
      if (gestureOff > 1.8) { gestureOff = 0; W.closeMenu(); }
    }
  }

  function placeAndTouch(dt) {
    const input = ctx.input, L = input.hands.left, R = input.hands.right;
    _h.copy(input.head.pos);
    // Comfortably centered 0.58 m in front of the player while time is frozen
    const yaw = input.head.yaw || 0;
    _t.set(_h.x + Math.sin(yaw) * 0.58, _h.y - 0.08, _h.z - Math.cos(yaw) * 0.58);
    if (!panel.mesh.visible || panel.mesh.position.distanceToSquared(_t) > 1.5) panel.mesh.position.copy(_t);
    panel.mesh.position.lerp(_t, 1 - Math.exp(-dt / 0.14));
    panel.mesh.lookAt(_h);
    panel.mesh.updateMatrixWorld();
    if (!R || !R.tracked) { dot.visible = false; return; }
    _tip.set(0, 0, -0.06).applyQuaternion(R.quat).add(R.pos);
    _loc.copy(_tip);
    panel.mesh.worldToLocal(_loc);
    const u = _loc.x / panel.wM + 0.5, v = 0.5 - _loc.y / panel.hM, depth = _loc.z;
    const inside = u >= 0 && u <= 1 && v >= 0 && v <= 1;
    if (pressCool > 0) pressCool -= dt;
    if (inside && depth < 0.08 && depth > -0.05) {
      dot.visible = true;
      dot.position.set(_loc.x, _loc.y, 0.002);
      const triggerTap = input.justPressed && input.justPressed('triggerR');
      if (((lastDepth > 0.012 && depth <= 0.006) || triggerTap) && pressCool <= 0) {
        pressCool = 0.25;
        if (W.click(u * panel.w, v * panel.h)) { try { input.haptic('right', 0.35, 20); } catch (e) { /* ignore */ } }
      }
    } else dot.visible = false;
    lastDepth = inside ? depth : 1;
  }

  return W;
}
