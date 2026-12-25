// js/items/moves.js — 武器ごとの型。k: 腕の動き（input.js の SWINGS）、mul: 威力、range / half: 届く距離と左右の角度、
// step: 踏みこむ距離、style: 風の色、tilt: 斬撃の傾き（0 = 横、90 = 縦。カメラの揺れと切り口に使う）
export const MOVES = {
  sword: {
    ja: '旅人の剣', style: 'wind', stop: 0.05,
    light: [
      { k: 'cutR', mul: 1.0, range: 2.5, half: 72, step: 0.9, tilt: 12 },
      { k: 'cutL', mul: 1.0, range: 2.5, half: 72, step: 0.7, tilt: -8 },
      { k: 'rise', mul: 1.15, range: 2.5, half: 60, step: 0.7, tilt: -50, launch: 3.6 },
      { k: 'cleave', mul: 1.9, range: 2.8, half: 46, step: 1.0, tilt: 90, finish: true, stun: 0.9, push: 5 },
    ],
    dash: { k: 'lungeCut', mul: 1.5, range: 2.8, half: 60, step: 3.4, tilt: 10, stun: 0.6, name: '疾風斬り' },
    charge: { id: 'spin', name: '旋風斬り', en: 'GALE SPIN' },
  },
  spear: {
    ja: '風切りの槍', style: 'leaf', stop: 0.045,
    light: [
      { k: 'jab', mul: 0.8, range: 3.4, half: 16, step: 0.5, thrust: true, tilt: 0 },
      { k: 'jab2', mul: 0.8, range: 3.4, half: 16, step: 0.4, thrust: true, tilt: 0 },
      { k: 'sweep', mul: 1.5, range: 3.2, half: 100, step: 0.2, tilt: 6, push: 4 },
      { k: 'lunge', mul: 1.7, range: 4.4, half: 14, step: 2.6, thrust: true, tilt: 0, finish: true, stun: 0.8, pierce: true, push: 4 },
    ],
    dash: { k: 'lunge', mul: 1.6, range: 4.2, half: 16, step: 4.2, thrust: true, tilt: 0, pierce: true, stun: 0.6, name: '疾風突き' },
    charge: { id: 'pierce', name: '風穿ち', en: 'WIND PIERCER' },
  },
  greatsword: {
    ja: '岩断ちの大剣', style: 'gold', stop: 0.085,
    light: [
      { k: 'heavyR', mul: 1.0, range: 3.3, half: 100, step: 0.8, tilt: 10, heavy: true, push: 5, stun: 0.45 },
      { k: 'heavyL', mul: 1.1, range: 3.3, half: 100, step: 0.8, tilt: -10, heavy: true, push: 5, stun: 0.45 },
      { k: 'slam', mul: 1.8, range: 3.6, half: 50, step: 1.2, tilt: 90, heavy: true, finish: true, quake: 3.4, stun: 1.2, push: 6 },
    ],
    dash: { k: 'slam', mul: 1.6, range: 3.6, half: 55, step: 3.4, tilt: 90, heavy: true, quake: 3.0, stun: 1.0, name: '岩砕き' },
    charge: { id: 'quake', name: '地裂き', en: 'EARTH REND' },
  },
  twinblade: {
    ja: '双つ羽', style: 'rose', stop: 0.028,
    light: [
      { k: 'quickR', mul: 0.8, range: 2.1, half: 70, step: 0.6, tilt: 15 },
      { k: 'quickR', mul: 0.8, range: 2.1, half: 70, step: 0.5, tilt: -15, off: true },
      { k: 'quickUp', mul: 0.9, range: 2.1, half: 60, step: 0.5, tilt: -50, launch: 3.2 },
      { k: 'quickUp', mul: 0.9, range: 2.1, half: 60, step: 0.5, tilt: 50, off: true },
      { k: 'cross', mul: 2.3, range: 2.5, half: 60, step: 1.0, tilt: 45, both: true, finish: true, stun: 0.8, push: 4 },
    ],
    dash: { k: 'cross', mul: 1.8, range: 2.5, half: 65, step: 3.8, tilt: 45, both: true, name: 'つばめ返し' },
    charge: { id: 'dance', name: '羽つむじ', en: 'FEATHER WHIRL' },
  },
  torch: {
    ja: '枝の松明', style: 'fire', stop: 0.05,
    light: [
      { k: 'cutR', mul: 1.0, range: 2.1, half: 65, step: 0.8, tilt: 12 },
      { k: 'cutL', mul: 1.0, range: 2.1, half: 65, step: 0.7, tilt: -8 },
      { k: 'cleave', mul: 1.8, range: 2.3, half: 46, step: 0.9, tilt: 90, finish: true, stun: 0.8, push: 4 },
    ],
    dash: { k: 'cleave', mul: 1.5, range: 2.3, half: 50, step: 3.0, tilt: 90, stun: 0.6, name: '火の粉打ち' },
    charge: { id: 'spin', name: '火の輪', en: 'EMBER RING' },
  },
};
/** 持ち替えの順番（マウスホイール） */
export const CYCLE = ['sword', 'spear', 'greatsword', 'twinblade', 'torch', 'boomerang'];
export const ARTS = {
  flurry: { name: '乱れ斬り', en: 'FLURRY RUSH' }, issen: { name: '一閃', en: 'ISSEN' }, plunge: { name: '兜割り', en: 'HELM SPLITTER' },
  storm: { name: '蒼嵐の舞', en: 'AZURE TEMPEST' }, swap: { name: '持ち替え斬り', en: 'SWITCH STRIKE' }, counter: { name: '返し斬り', en: 'RIPOSTE' },
};
