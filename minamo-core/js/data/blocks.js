// js/data/blocks.js — ポーズの 部品。ひとつの 部品が「説明 → とどまって 呼吸 → もどる」までを もつ。
// これを js/data/programs.js が、パターンと 時間に 合わせて つなぐ。
//
// 拍の 書き方:
//   { s, p, t }                     ことば s を 言いながら、t 秒で ポーズ p へ（p が 配列なら 順に）
//   { b, i, o, cue, pi, po, at }    呼吸を b 回（吸う i 秒・吐く o 秒）。cue 回は「吸って・吐いて」を 言う。pi/po で うごきを 合わせる。at: { 何回目: ことば }
//   { b, seq: [[吸う姿, 吐く姿], …] }  呼吸ごとに 組を 順に くり返す（左右 こうたいの うごき）。out: { 何回目: ことば } は 吐く ときに 言う。h1/h2: 吸った あと・吐いた あとに 止める 秒。free: 呼吸の 目じるしを 出さない
//   { w }                           w 秒 しずかに 待つ
//   { cal }                         手の 灯りを、いまの 姿勢に 合わせなおす（体の 向きも 部品の turn に もどす）
//   d（拍に つける）                 言いはじめてから うごくまでの 秒（ふつうは .35）。lin: 途中で 止まらず、なめらかに 円を かく
//   turn（拍に つける）             その 拍の 間だけ、先生の 体を この 角度で 見せる
// 部品の look: 目線が そちらへ 向いたら、先生が 見える 場所へ 来る（'down' 床・'up' 空・'side' 横）。turn: 先生の 体を 横向きに 見せる 角度。
// 呼吸は 1 分に 約 6 回（吸う 4 秒・吐く 6 秒）。
import { say, REST, FLOW, on, hold, flow } from './kit.js';
import { QIGONG_BLOCKS } from './qigong.js';
import { TAICHI_BLOCKS } from './taichi.js';
import { PILATES_BLOCKS } from './pilates.js';
export { say, REST, FLOW };

/* at: はじまる 姿勢（sit すわる・mat ひざ立ち/よつんばい・stand 立つ・long 足を のばして すわる・lie あおむけ）
   n: [短い, 長い] とどまる 呼吸の 数（左右が ある ときは 片側）。 make(c, n): c.first = はじめての 説明、false なら 二周目 */
export const BLOCKS = {
  // ── すわって
  neck: { zone: 'sit', at: 'sit', name: ['首をほぐす', 'Neck Release'], n: [2, 5], make: (c, n) => [say('a05', 'neckR', 6), hold(c, n, { 0: c.first && 'a06' }), say('center', 'sit', 5), say('a08', 'neckL', 6), hold(c, n), say('center', 'sit', 5)],
    prac: { base: 'sit', seq: ['neckR', 'neckR', 'sit', 'neckL', 'neckL', 'sit'], say: ['a05', 'a06'] } },
  shoulder: { zone: 'sit', at: 'sit', name: ['肩を回す', 'Shoulder Rolls'], n: [3, 9], make: (c, n) => [say('a09', 'shoulderUp', 5), say('a10', ['shoulderBack', 'sit'], 6), flow(n, c.first ? 1 : 0, 'shoulderUp', ['shoulderBack', 'sit'], { 1: 'good', 4: 'k3' }, REST)],
    prac: { base: 'sit', seq: ['shoulderUp', 'shoulderBack', 'sit'], say: ['a09', 'a10'] } },
  sideSit: { zone: 'sit', at: 'sit', palms: 'side', name: ['すわって横を伸ばす', 'Seated Side Stretch'], n: [2, 5], make: (c, n) => [say('a11', 'reachR', 6), say('a12', 'sideSitR', 6), hold(c, n), say('center', ['reachR', 'sit'], 7), say('a13', 'reachL', 6), say('a14', 'sideSitL', 6), hold(c, n), say('center', ['reachL', 'sit'], 7)],
    prac: { base: 'sit', seq: ['reachR', 'sideSitR', 'sideSitR', 'reachR', 'sit', 'reachL', 'sideSitL', 'sideSitL', 'reachL', 'sit'], say: ['a11', 'a12'] } },
  twist: { zone: 'sit', at: 'sit', look: 'side', name: ['やさしくねじる', 'Gentle Twist'], n: [2, 5], make: (c, n) => [say('a15', 'twistSetR', 6), say('a16', 'twistR', 7), hold(c, n), say('center', ['twistSetR', 'sit'], 7), say('a17', 'twistSetL', 6), say('a18', 'twistL', 7), hold(c, n), say('center', ['twistSetL', 'sit'], 7)],
    prac: { base: 'sit', seq: ['twistSetR', 'twistR', 'twistR', 'sit', 'twistSetL', 'twistL', 'twistL', 'sit'], say: ['a15', 'a16'] } },
  // ── ひざを ついて
  cat: { zone: 'mat', at: 'mat', turn: 72, look: 'down', name: ['ねこと牛', 'Cat and Cow'], n: [4, 11], make: (c, n) => [say('c04', ['kneel', 'fours'], 7), ...on(c.first, say('c05')), say('c06', 'cow', 5), say('c07', 'cat', 6), flow(n, c.first ? 1 : 0, 'cow', 'cat', { 1: c.first && 'c08', 4: 'k2', 7: 'k4' })],
    prac: { base: 'fours', seq: ['cow', 'cat'], say: ['c06', 'c07'] } },
  lunge: { zone: 'mat', at: 'mat', turn: 52, name: ['ひざ立ちのランジ', 'Low Lunge'], n: [2, 5], make: (c, n) => [say('l01', ['kneel', 'lungeSetR'], 8), ...on(c.first, say('l06')), say('l02', 'lungeR', 6), hold(c, n), say('l05', ['lungeSetR', 'kneel'], 7), say('l03', 'lungeSetL', 5), say('l04', 'lungeL', 6), hold(c, n), say('l05', ['lungeSetL', 'kneel'], 7)],
    prac: { base: 'kneel', seq: ['lungeSetR', 'lungeR', 'lungeR', 'lungeSetR', 'kneel', 'lungeSetL', 'lungeL', 'lungeL', 'lungeSetL', 'kneel'], say: ['l01', 'l02', 'l06'] } },
  // ── 立って
  sky: { zone: 'stand', at: 'stand', palms: 1, name: ['空をなでる', 'Sweep the Sky'], n: [3, 8], make: (c, n) => [say('b04', 'armsUp', 6), say('b05', 'mountain', 6), flow(n, c.first ? 1 : 0, 'armsUp', 'mountain', { 1: 'b06', 4: 'good' })],
    prac: { base: 'stand', seq: ['armsUp', 'mountain'], say: ['b04', 'b05'] } },
  side: { zone: 'stand', at: 'stand', palms: 'side', name: ['立って横を伸ばす', 'Standing Side Stretch'], n: [2, 4], make: (c, n) => [say('b07', 'sideR', 6), hold(c, n, { 0: c.first && 'b08' }), say('center', ['armsUp', 'mountain'], 7), say('b09', 'sideL', 6), hold(c, n), say('center', ['armsUp', 'mountain'], 7)],
    prac: { base: 'stand', seq: ['sideR', 'sideR', 'mountain', 'sideL', 'sideL', 'mountain'], say: ['b07', 'b08'] } },
  fold: { zone: 'stand', at: 'stand', turn: 56, name: ['背中を長く', 'Half Forward Fold'], n: [2, 5], make: (c, n) => [say('b10', 'fold', 6), say('b11'), hold(c, n, { 0: c.first && 'b12' }), say('b13', 'stand', 6)],
    prac: { base: 'stand', seq: ['fold', 'fold', 'stand'], say: ['b10', 'b11'] } },
  chair: { zone: 'stand', cap: 1, at: 'stand', turn: 50, palms: 1, name: ['いすのポーズ', 'Chair Pose'], n: [1, 3], make: (c, n) => [say('b14', 'chair', 6), ...on(c.first, say('b15')), hold(c, n, {}, { cue: 1 }), say('b16', 'mountain', 5), { b: 1, ...REST }],
    prac: { base: 'stand', seq: ['chair', 'chair', 'mountain'], say: ['b14', 'b15'] } },
  warrior: { zone: 'stand', cap: 1, at: 'stand', look: 'side', palms: 1, name: ['戦士のポーズ', 'Warrior Two'], n: [2, 4], make: (c, n) => [say('b17', 'wideR', 6), say('b18', 'warriorR', 6), ...on(c.first, say('b19')), hold(c, n, {}, { cue: 1 }), say('b20', ['wideR', 'wideL'], 8), say('b21', 'warriorL', 6), hold(c, n), say('b22', ['wideL', 'mountain'], 8)],
    prac: { base: 'stand', seq: ['wideR', 'warriorR', 'warriorR', 'wideR', 'wideL', 'warriorL', 'warriorL', 'wideL', 'mountain'], say: ['b17', 'b18', 'b19'] } },
  tree: { zone: 'stand', cap: 1, at: 'stand', name: ['木のポーズ', 'Tree Pose'], n: [2, 4], make: (c, n) => [say('b23', 'treeR', 6), ...on(c.first, say('b24')), say('b25', 'treePrayR', 5), hold(c, n), say('center', ['treeR', 'stand'], 6), say('b26', ['treeL', 'treePrayL'], 9), hold(c, n), say('center', ['treeL', 'stand'], 6)],
    prac: { base: 'stand', seq: ['treeR', 'treePrayR', 'treePrayR', 'treeR', 'stand', 'treeL', 'treePrayL', 'treePrayL', 'treeL', 'stand'], say: ['b23', 'b24', 'b25'] } },
  // ── 床に すわって
  fly: { zone: 'floor', at: 'sit', turn: 26, name: ['ちょうちょ', 'Butterfly'], n: [3, 9], make: (c, n) => [say('c10', 'fly', 6), say('c11', 'flyFold', 7), hold(c, n, { 1: 'soften' })],
    prac: { base: 'sit', seq: ['fly', 'flyFold', 'flyFold'], say: ['c10', 'c11'] } },
  long: { zone: 'floor', at: 'long', turn: 58, name: ['足を伸ばして前へ', 'Seated Forward Fold'], n: [3, 9], make: (c, n) => [say('c13', 'longFold', 7), hold(c, n, { 0: c.first && 'c14' })],
    prac: { base: 'longSit', seq: ['longSit', 'longFold', 'longFold'], say: ['c12', 'c13'] } },
  // ── あおむけ
  hug: { zone: 'lie', at: 'lie', turn: 78, look: 'up', name: ['ひざをかかえる', 'Knees to Chest'], n: [3, 9], make: (c, n) => [say('c17', 'hugKnees', 6), hold(c, n, { 1: c.first && 'c18' }, { i: 4, o: 6.5 })],
    prac: { base: 'lieBent', seq: ['lieBent', 'hugKnees', 'hugKnees', 'hugKnees'], say: ['c17', 'c18'] } },
  lieTwist: { zone: 'lie', at: 'lie', turn: 78, look: 'up', name: ['寝てねじる', 'Lying Twist'], n: [2, 7], make: (c, n) => [say('m01', 'lieTee', 6), say('m02', 'lieTwistR', 7), hold(c, n), say('m03', 'lieTee', 6), say('m04', 'lieTwistL', 7), hold(c, n), say('m03', 'lieTee', 6)],
    prac: { base: 'lieTee', seq: ['lieTwistR', 'lieTwistR', 'lieTee', 'lieTwistL', 'lieTwistL', 'lieTee'], say: ['m01', 'm02'] } },
};

Object.assign(BLOCKS, QIGONG_BLOCKS, TAICHI_BLOCKS, PILATES_BLOCKS);

/** ひとつずつ 練習できる ポーズ。seq: くり返す うごき、say: はじめに 言う ことば */
export const PRACTICE = Object.entries(BLOCKS).map(([id, b]) => ({ id, g: b.g || 'yoga', name: b.name, look: b.look, turn: b.turn, palms: b.palms, ...b.prac }));

// ── 姿勢の つなぎ
const POST = [[/^(sit|neck|shoulder|reach|sideSit|twist|pushUp|sitPray|sitUp)/, 'sit'], [/^fly/, 'fly'], [/^long/, 'long'], [/^(lie|hug|rest|lean|pBridge|onSide)/, 'lie'], [/^prone/, 'prone'], [/^(kneel|fours|cow|cat|lunge|halfKneel|rise|bird|plank|child)/, 'mat']];
/** ポーズの 名前 → いまの 姿勢 */
export const postureOf = (name) => POST.find(([r]) => r.test(name))?.[1] || 'stand';
const CAL = { cal: 1 };
/** いまの 姿勢（とポーズ）から、つぎの 姿勢へ。立つ・すわる・寝る・起きるを、声と うごきで 案内する */
export function bridge(pose, to) {
  const from = postureOf(pose), up = () => ({ ...say('t01', ['kneel', 'halfKneelR', 'riseR', 'upright'], 11), turn: 42 }), down = () => ({ ...say('t02', ['riseR', 'halfKneelR', 'kneel', 'sit'], 11), turn: 42 }), rise = () => ({ ...say('t05', ['lieBent', 'lieSideL', 'pushUpL', 'sit'], 12), turn: 60 });
  // うつぶせからは、いちど ひと休みの ポーズを とおって すわる
  if (from === 'prone' && !/^(prone|fours|child)$/.test(to)) return [say('pd0', 'child', 7), say('c09', ['fours', 'kneel', 'sit'], 8), CAL, ...bridge('sit', to)];
  if (to === 'stand') return from === 'stand' ? [] : [...(from === 'lie' ? [rise()] : []), up(), CAL];
  if (to === 'lie') return from === 'lie' ? [] : [...(from === 'stand' ? [down()] : []), /^(fly|long)$/.test(from) ? say('c15', ['longSit', 'leanBack', 'lieBent'], 11) : say('t03', ['longSit', 'leanBack', 'lieBent'], 11), { w: 3 }, say('c16'), { w: 2 }];
  const low = from === 'stand' ? [down(), CAL] : from === 'lie' ? [rise(), CAL] : [];
  const four = say('c04', ['kneel', 'fours'], 7), onFour = /^(fours|cow|cat|bird|plank)/.test(pose);
  if (to === 'fours') return onFour ? [] : from === 'prone' ? [say('pa2', ['proneSet', 'fours'], 7)] : [...low, four];
  if (to === 'prone') return from === 'prone' ? [] : [...(onFour || pose === 'child' ? [] : [...low, four]), say('pb0', ['fours', 'prone'], 8)];
  if (to === 'child') return onFour || from === 'prone' ? [] : [...low, four];
  if (to === 'long') return from === 'long' ? [] : [...low, from === 'fly' ? say('c12', ['fly', 'longSit'], 7) : say('t04', 'longSit', 6)];
  if (to === 'sit' && /^(fours|cow|cat|bird|plank|child)/.test(pose)) return [say('c09', ['fours', 'kneel', 'sit'], 8), CAL];
  return low;
}

/** だいたいの 長さ（秒）。dur(id) は 声の 長さ */
export const beatSec = (b, dur) => (b.s ? Math.max(dur(b.s) + .82, b.p ? b.t + 1.32 + Math.max(0, (b.d || 0) - .35) : 0) : b.b ? b.b * (b.i + b.o + (b.h1 || 0) + (b.h2 || 0)) + .5 : b.w || 0);
export const secondsOf = (beats, dur) => beats.reduce((n, b) => n + beatSec(b, dur), 0);
