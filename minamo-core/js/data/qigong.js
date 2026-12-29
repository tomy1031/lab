// js/data/qigong.js — 気功（八段錦）の 部品と パターン。
// 八段錦の 呼吸は「ひらく・上げる ときに 吸い、のばす・ふり返る・下ろす ときに 吐く」で そろえてある。
import './poses_qigong.js';
import { say, on } from './kit.js';
export const Q1 = { i: 5, o: 6 }, Q2 = { i: 4.2, o: 5.2 };
/** 左右 こうたいの うごき。seq: [[吸う ときの 姿, 吐く ときの 姿], …] */
export const alt = (n, seq, at = {}, r = Q2) => { const a = {}; for (const k in at) if (at[k] && +k < n - 1) a[k] = at[k]; if (n > 2) a[n - 1] = 'last'; return { b: n, ...r, seq, at: a }; };
const B = (name, n, make, prac, o = {}) => ({ g: 'qigong', zone: 'stand', at: 'stand', even: 1, name, n, make, prac: { base: 'qStand', ...prac }, ...o });

export const QIGONG_BLOCKS = {
  swing: B(['体を回す', 'Loose Turning'], [6, 16], (c, n) => [say('q96', 'swingR', 4), ...on(c.first, say('q97', 'swingL', 3)), { b: n, i: 1.9, o: 1.9, free: 1, seq: [['swingR', 'swingL']], at: { 3: c.word(), 9: 'k4' } }, { ...say('q09', 'qStand', 4) }], { seq: ['swingR', 'swingL'], say: ['q96', 'q97'], fast: 1 }, { even: 0 }),
  q1: B(['一 空をささえる', '1 Hold Up the Sky'], [2, 6], (c, n) => [say('q10', 'qLow', 4), say('q11', ['qChest', 'qSky'], 7), say('q12', ['qOpen', 'qStand'], 6), { ...alt(n, [[['qLow', 'qChest', 'qSky'], ['qOpen', 'qStand']]], { 1: 'good', 3: c.word() }, Q1) }], { seq: [['qLow', 'qChest', 'qSky'], ['qOpen', 'qStand']], say: ['q11', 'q12'] }, { even: 0, palms: 0 }),
  q2: B(['二 弓を引く', '2 Draw the Bow'], [2, 6], (c, n) => [say('q20', 'qHorse', 6), ...on(c.first, say('q07')), say('q21', 'qCross', 5), say('q22', 'bowR', 6), say('q23', 'qCross', 5), alt(n, [['qCross', 'bowL'], ['qCross', 'bowR']], { 2: c.word() }), say('q09', ['qHorse', 'qStand'], 6)], { base: 'qHorse', seq: ['qCross', 'bowR', 'qCross', 'bowL'], say: ['q21', 'q22'] }),
  q3: B(['三 片手を上げる', '3 Raise One Hand'], [2, 6], (c, n) => [say('q30'), say('q31', 'oneUpR', 6), say('q32', 'qStand', 5), alt(n, [['oneUpL', 'qStand'], ['oneUpR', 'qStand']], { 2: c.word() })], { seq: ['oneUpR', 'qStand', 'oneUpL', 'qStand'], say: ['q31', 'q32'] }),
  q4: B(['四 うしろを見る', '4 Look Behind'], [2, 6], (c, n) => [say('q40'), say('q41', 'lookR', 6), say('q42', 'qStand', 5), alt(n, [['qStand', 'lookL'], ['qStand', 'lookR']], { 0: c.first && 'q43', 2: c.word() })], { seq: ['qStand', 'lookR', 'qStand', 'lookL'], say: ['q41', 'q43'] }),
  q5: B(['五 体をゆらす', '5 Sway the Body'], [2, 6], (c, n) => [say('q50', ['qHorse', 'sway0'], 7), say('q51', 'swayR', 6), say('q52', 'sway0', 5), alt(n, [['sway0', 'swayL'], ['sway0', 'swayR']], { 0: c.first && 'q53', 2: c.word() }), say('q09', ['qHorse', 'qStand'], 6)], { base: 'sway0', seq: ['sway0', 'swayR', 'sway0', 'swayL'], say: ['q50', 'q51'] }),
  q6: B(['六 背中から足へ', '6 Down the Back and Legs'], [2, 5], (c, n) => [say('q60'), say('q61', 'palmsUp', 5), say('q62', ['backRub', 'legFold'], 8), say('q63', ['qReach', 'palmsUp'], 6), { ...alt(n, [['palmsUp', ['backRub', 'legFold']], [['qReach', 'palmsUp'], ['backRub', 'legFold']]], { 1: c.word() }, { i: 5, o: 7 }) }, say('q09', ['qReach', 'qStand'], 6)], { seq: ['palmsUp', ['backRub', 'legFold'], ['qReach', 'palmsUp'], ['backRub', 'legFold']], say: ['q61', 'q62'] }, { even: 0, turn: 34 }),
  q7: B(['七 こぶしを出す', '7 Slow Fists'], [2, 6], (c, n) => [say('q70', ['qHorse', 'qFist'], 6), say('q71', 'punchR', 5), say('q72', 'qFist', 5), alt(n, [['qFist', 'punchL'], ['qFist', 'punchR']], { 2: c.word() }), say('q09', ['qHorse', 'qStand'], 6)], { base: 'qFist', seq: ['qFist', 'punchR', 'qFist', 'punchL'], say: ['q71', 'q72'] }, { turn: 22 }),
  q8: B(['八 かかとを下ろす', '8 Lift the Heels'], [3, 8], (c, n) => [say('q80', 'heelsDn', 4), ...on(c.first, say('q08')), say('q81', 'heelsUp', 5), say('q82', 'heelsDn', 5), alt(n, [['heelsUp', 'heelsDn']], { 1: 'q94', 4: c.word() })], { base: 'heelsDn', seq: ['heelsUp', 'heelsDn'], say: ['q81', 'q08'] }, { even: 0 }),
};

const EIGHT = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'];
const words = ['k1', 'q06', 'k3', 'good', 'q94', 'k4', 'q95', 'k6', 'soften'];
const open = { name: ['しずかに立つ', 'Stand Quietly'], make: (P, { br, brief }) => [say(P.hello, 'stand', 3), say('q03', 'qStand', 4), ...on(!brief, say('q04'), say('nopain')), { b: br, i: 4, o: 6, cue: Math.min(2, br) }] };
/** おわり：両手を 下腹に 重ねて、しずまるのを まつ */
const close = { name: ['しずまる', 'Settling'], make: (P, { last }) => [say('q90', 'dantian', 6), say('q91'), { b: last, i: 4, o: 6.5, cue: 1, eyes: 1 }, say('q92')], max: 9 };
const base = { g: 'qigong', base: 'stand', words, open, close, mins: [5, 10, 15], std: 10, music: 'morning', sky: ['dawn', 'morning'] };
export const QIGONG_PATTERNS = [
  { ...base, id: 'bdj', icon: 'eight', title: ['八段錦', 'Eight Brocades'], sub: ['八つのゆっくりした動き。八百年以上前から伝わる気功', 'Eight slow movements, a qigong handed down for over 800 years'], hello: 'q01', sky: ['dawn', 'morning', 'day'], mins: [10, 15, 20, 30], std: 15, all: 1, seq: EIGHT, sets: [[['同じくらいずつ', 'Evenly'], EIGHT], [['肩と背中', 'Shoulders & back'], ['q1', 'q2', 'q3', 'q4', 'q6', 'q8', 'q7', 'q5']], [['足腰', 'Legs & core'], ['q5', 'q7', 'q8', 'q2', 'q6', 'q1', 'q3', 'q4']]], even: 1 },
  { ...base, id: 'qneck', icon: 'shoulder', title: ['肩と首の気功', 'Shoulders & Neck'], sub: ['かたまった肩を、大きく動かす', 'Big easy movements for stiff shoulders'], hello: 'q02', sky: ['morning', 'day'], seq: ['swing', 'q1', 'q2', 'q3', 'q4'], sets: [[['肩', 'Shoulders'], ['swing', 'q1', 'q3', 'q2', 'q4']], [['首と背中', 'Neck & back'], ['q4', 'swing', 'q1', 'q3', 'q2']]] },
  { ...base, id: 'qlegs', icon: 'legs', title: ['足腰の気功', 'Legs & Core'], sub: ['しっかり立つ力を、ゆっくり育てる', 'Slowly build steady legs'], hello: 'q02', sky: ['day', 'dusk'], seq: ['swing', 'q2', 'q5', 'q6', 'q7', 'q8'], sets: [[['足', 'Legs'], ['q7', 'q8', 'q2', 'q5', 'q6', 'swing']], [['腰と背中', 'Hips & back'], ['q5', 'q6', 'swing', 'q8', 'q7', 'q2']]] },
  { ...base, id: 'qstand', icon: 'stand', title: ['静かに立つ', 'Standing Still'], sub: ['玉をだいて立つだけ。立ったままの瞑想', 'Just stand, holding a ball of air. A standing meditation'], hello: 'q02', sky: null, music: 'night', mins: [3, 5, 10, 15], std: 5, seq: [], sets: [], note: ['大きな玉をだくように立って、雲が流れるのをながめます。', 'Stand as if holding a big ball, and watch the clouds drift by.'],
    solo: (n) => { const at = {}; for (const [i, w] of [[1, 'q06'], [5, 'q94'], [10, 'q95'], [17, 'k3'], [26, 'k4'], [36, 'k2'], [48, 'k1'], [62, 'q95'], [76, 'k6']]) if (i < n - 2) at[i] = w; return [[['玉をだいて立つ', 'Hold the Ball'], () => [say('q02', 'stand', 3), say('q03', 'qStand', 4), say('q05', 'qBall', 6), say('q93'), { b: Math.max(1, n), i: 4, o: 6.5, at }]], [close.name, () => close.make({}, { last: 2 })]]; } },
];
