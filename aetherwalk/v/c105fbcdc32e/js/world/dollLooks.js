// js/world/dollLooks.js — 島の人びとの見た目（dolls.js が読む）。名前は NPC の id と同じ。
// build 体つき / skin 肌 / face 顔（iris 目の色、male 男性の目鼻、tilt 目じり、w・h 目の大きさ） / hair 髪 / outfit 服 / extra かざり・持ちもの / idle ふだんの立ち方
// 髪：bangs [[角度°, 毛先の高さ, 幅, 流す向き]…]、side [[角度°, 長さ, 幅, ふくらみ]…]、back 後ろ髪、tails 結んだ髪、bun [角度, 高さ, 大きさ, 布の色]、spikes はねた髪
const soft = [[-52, 0.5, 0.017, -0.1], [-34, 0.56, 0.02, -0.12], [-17, 0.575, 0.021, -0.06], [0, 0.565, 0.019, 0.07], [16, 0.58, 0.021, 0.1], [33, 0.555, 0.02, 0.14], [52, 0.5, 0.017, 0.12]];
const swept = [[-56, 0.5, 0.018, -0.16], [-38, 0.6, 0.022, -0.26], [-18, 0.655, 0.024, -0.3], [2, 0.64, 0.023, -0.28], [22, 0.6, 0.021, 0.16], [42, 0.54, 0.02, 0.2], [58, 0.48, 0.016, 0.12]];
const blunt = [[-54, 0.54, 0.018], [-39, 0.565, 0.018], [-24, 0.57, 0.018], [-9, 0.572, 0.018], [6, 0.572, 0.018], [21, 0.57, 0.018], [36, 0.566, 0.018], [51, 0.545, 0.018]];
const boyish = [[-50, 0.6, 0.024, -0.2], [-28, 0.64, 0.027, -0.1], [-6, 0.62, 0.027, 0.14], [18, 0.66, 0.027, 0.2], [42, 0.6, 0.024, 0.18]];
const shortBack = [[180, 0.72, 0.09, -0.5, 0.04], [150, 0.66, 0.085, -0.4, 0.038], [210, 0.66, 0.085, -0.4, 0.038], [165, 0.5, 0.075, -0.8, 0.036], [195, 0.5, 0.075, -0.8, 0.036], [180, 0.36, 0.06, -1.1, 0.034], [125, 0.6, 0.07, -0.3, 0.034], [235, 0.6, 0.07, -0.3, 0.034], [100, 0.7, 0.06, 0.1, 0.03], [260, 0.7, 0.06, 0.1, 0.03], [140, 0.86, 0.075, 0.6, 0.036], [220, 0.86, 0.075, 0.6, 0.036], [180, 0.92, 0.08, 0.7, 0.036]];

export const LOOKS = {
  // ミナ：風の子。はちみつ色の髪が、毛先へいくほど空の色になる。白い服に、空へとける すそ
  mina: {
    build: 'f', skin: 0xf4cfb4, idle: 'clasp',
    face: { iris: 0x2f9fc4, iris2: 0x9ff4e0, tilt: 0.05, w: 21.5, h: 20.6, blush: 1.15 },
    hair: { color: 0xe9bd72, tip: 0x9fe6f0, lite: 0xfff0c2, dark: 0xa8703a, bangs: soft, side: [[62, 0.33, 0.021, 0.012], [78, 0.27, 0.021, 0.02], [96, 0.2, 0.022, 0.018]], back: { len: 0.68, n: 10, layers: 2, spread: 1.5, w: 0.036, wave: 0.015, flare: 1.16, z: 0.115 }, tails: [{ at: [-104, 0.66], len: 0.33, w: 0.0165, out: [-0.012, -0.045], side: 'l', braid: true, tie: 0x7fdcf0, lift: 0 }], ahoge: true },
    outfit: { top: 0xf8f4ea, trim: 0xe4be66, neckline: 0.004, vneck: 0.03, sleeve: 'puff', sleeveCol: 0xffffff, glove: 0x9adcea, gloveTo: 0.72, belt: 0x4fb4d0, beltH: 0.017, buckle: 0xffdc82, legs: 0xf4f1ea, sock: 0xffffff, sockTo: 0.62, boot: 0xb98356, bootH: 0.74, bootTrim: 0xf4e6c8,
      skirts: [{ to: 0.46, r: 0.25, col: 0xffffff, fade: 0x9fe2f2, trim: 0xffffff, folds: 13, amp: 0.09, wave: 0.012 }, { to: 0.6, r: 0.262, col: 0xf8f4ea, fade: 0xdff4f6, trim: 0xe4be66, folds: 9, amp: 0.12, open: 0.5, tail: 0.2, out: 0.006 }],
      cape: { col: 0x6cc7e0, fade: 0x3f9cc8, trim: 0xf0d48a, short: 0.135, r: 0.195, open: 0.62, point: 0.07, n: 8 }, bow: 0x5fc2dc, bowTip: 0xc8f4fa, bowLen: 0.42, bowSize: 1.15, pendant: 0x7ff0ff },
    extra: { flowers: [[-62, 0.74, 0.03, 0xffffff, 0xffd86a], [-80, 0.66, 0.024, 0x9fe4ff, 0xffffff], [-46, 0.82, 0.019, 0xfff0c0]], leaves: [[-92, 0.72, 0.04, 0x7cc48a], [-52, 0.7, 0.035, 0x8ad29a]] },
  },
  // おさないミナ（記憶の中）：短い髪、だぶだぶの白い服、花ひとつ
  mina_kid: {
    build: 'child', skin: 0xf6d2b8, idle: 'clasp',
    face: { iris: 0x2f9fc4, iris2: 0x9ff4e0, tilt: 0.02, w: 23, h: 21.5, blush: 1.4 },
    hair: { color: 0xeec47c, tip: 0xc8ecd8, lite: 0xfff0c2, dark: 0xb07c40, bangs: soft, side: [[64, 0.12, 0.022, 0.016], [82, 0.09, 0.022, 0.022]], back: { len: 0.2, n: 9, layers: 2, spread: 1.4, w: 0.036, wave: 0.01, flare: 1.2, z: 0.11 }, ahoge: true },
    outfit: { top: 0xfbf7ee, trim: 0x9fdcea, neckline: 0.004, sleeve: 'puff', sleeveCol: 0xffffff, belt: 0x6cc7e0, beltH: 0.014, buckle: 0xffdc82, legs: 0xf4f1ea, sock: 0xffffff, sockTo: 0.5, boot: 0xb98356, bootH: 0.8, bootTrim: 0xf4e6c8,
      skirts: [{ to: 0.42, r: 0.24, col: 0xffffff, fade: 0xbfe8f2, trim: 0x9fdcea, folds: 10, amp: 0.1 }], bow: 0x7fd0e4, bowTip: 0xc8f4fa, bowLen: 0.24, bowSize: 1.1 },
    extra: { flowers: [[-62, 0.76, 0.032, 0xffffff, 0xffd86a]] },
  },
  // トワ：ミナの妹。横で結んだ栗色の髪、空色の上着、長いえり巻き。よく動く
  towa: {
    build: 'teen', skin: 0xf2c8a6, idle: 'back',
    face: { iris: 0xd2813a, iris2: 0xffd98a, tilt: 0.1, w: 21.5, h: 20, freckles: true, blush: 1.2 },
    hair: { color: 0x9a5a34, tip: 0xc98850, lite: 0xe0a56a, dark: 0x5a3020, bangs: swept, side: [[66, 0.15, 0.021, 0.014], [84, 0.11, 0.02, 0.018]], low: 0.24, tails: [{ at: [118, 0.86], len: 0.34, w: 0.034, out: [0.085, 0.05], side: 'r', n: 7, tie: 0xffd35a, lift: 0.045 }], ahoge: true },
    outfit: { top: 0x5bbfdc, trim: 0xfff4d8, neckline: 0.018, sleeve: 'short', glove: 0x8a5a38, gloveTo: 0.78, belt: 0x8a5230, beltH: 0.018, buckle: 0xffd76a, legs: 0x34425e, sock: 0x34425e, sockTo: 0.42, boot: 0x9a6238, bootH: 0.7, bootTrim: 0xfff4d8, placket: 0xfff4d8,
      skirts: [{ to: 0.64, r: 0.175, col: 0x3d5276, folds: 7, amp: 0.05, rows: 6 }, { to: 0.7, r: 0.196, col: 0x5bbfdc, trim: 0xfff4d8, folds: 8, amp: 0.09, open: 0.3, out: 0.008, rows: 7 }], scarf: 0xffc94f, scarfTrim: 0xff9a5a, scarfLen: 0.46 },
    extra: { ribbon: [[116, 0.875, 0.055, 0xffc94f, 'r', 0.13]] },
  },
  // リナ：薬草とくだものを売る人。緑の三つ編み、花のかご
  lina: {
    build: 'f', skin: 0xf0c4a0, idle: 'carry',
    face: { iris: 0x5a9a4c, iris2: 0xd8f09a, tilt: -0.02, blush: 1.2 },
    hair: { color: 0xc87848, tip: 0xe2a070, bangs: soft, side: [[70, 0.12, 0.02, 0.012]], low: 0.22, tails: [{ at: [-150, 0.4], len: 0.36, w: 0.022, out: [-0.075, -0.13], side: 'l', braid: true, tie: 0x7cc46a, lift: 0 }, { at: [150, 0.4], len: 0.36, w: 0.022, out: [0.075, -0.13], side: 'r', braid: true, tie: 0x7cc46a, lift: 0 }] },
    outfit: { top: 0xfff6e2, trim: 0x8cc06a, neckline: 0.012, sleeve: 'puff', sleeveCol: 0xfff6e2, belt: 0x6a9a50, legs: 0xf4f1ea, sock: 0xfff6e2, sockTo: 0.5, boot: 0x8a5a38, bootH: 0.78, skirts: [{ to: 0.34, r: 0.25, col: 0x6fa862, trim: 0xf6e8b8, folds: 11, band: true }], apron: 0xfff8ea, apronTo: 0.48, apronR: 0.21, bow: 0xfff8ea },
    extra: { kerchief: 0xf2b84c, basket: 0xf6e8c8, flowers: [[58, 0.74, 0.022, 0xffffff]] },
  },
  // ハナ：宿の女主人。まとめ髪、青い服に白い前掛け
  hana: {
    build: 'f', skin: 0xf0c2a0, idle: 'clasp', scale: 1.02,
    face: { iris: 0x8a5a3a, iris2: 0xf0c890, tilt: -0.05, h: 17.5, blush: 1.1 },
    hair: { color: 0x7a3f2c, tip: 0xa2603f, bangs: swept, side: [[70, 0.1, 0.018, 0.01]], low: 0.3, bun: [180, 0.78, 0.055, 0xfff6e2] },
    outfit: { top: 0x5a86b8, trim: 0xfff6e2, neckline: 0.016, sleeve: 'long', collar: 0xfff6e2, belt: 0x33547e, legs: 0x4a3a38, boot: 0x6b4630, bootH: 0.8, skirts: [{ to: 0.2, r: 0.255, col: 0x5a86b8, trim: 0xf4dca0, folds: 10 }], apron: 0xfffaf0, apronTo: 0.36, apronR: 0.215, bib: true, bow: 0xfffaf0 },
    extra: {},
  },
  // ミオとソラ：双子。耳つきのずきん
  mio: {
    build: 'child', skin: 0xf6d0b2, idle: 'back',
    face: { iris: 0xc8588a, iris2: 0xffc8dc, w: 21, h: 20.5, ey: 104, by: 136, blush: 1.7, my: 46 },
    hair: { color: 0x8a5038, tip: 0xb87a54, bangs: blunt, side: [[60, 0.05, 0.02, 0.004]], low: 0.24 },
    outfit: { top: 0xffc4d4, trim: 0xfff6ea, sleeve: 'long', legs: 0xf4f1ea, sock: 0xfff6ea, sockTo: 0.5, boot: 0xb06a50, bootH: 0.78, skirts: [{ to: 0.5, r: 0.17, col: 0xffa8c2, trim: 0xfff6ea, folds: 8 }], scarf: 0xfff6ea, scarfLen: 0.16 },
    extra: { hood: [0xff9fbe, 0xfff0f4, true] },
  },
  sora: {
    build: 'child', skin: 0xf6d0b2, idle: 'fists',
    face: { iris: 0x3f8ac8, iris2: 0xb0e6ff, w: 20, h: 18.6, ey: 104, by: 135, bt: 4, blush: 1.4, my: 46 },
    hair: { color: 0x8a5038, tip: 0xb87a54, bangs: boyish, low: 0.3 },
    outfit: { top: 0xffd968, trim: 0xfff6ea, sleeve: 'long', belt: 0x8a5a38, legs: 0x4a6a9a, loose: 0.006, boot: 0xb06a50, bootH: 0.74, skirts: [{ to: 0.76, r: 0.128, col: 0xffd968, trim: 0xfff6ea, folds: 6, amp: 0.05, rows: 5 }], scarf: 0x5bbfdc, scarfLen: 0.2 },
    extra: { hood: [0xf6bc3e, 0xfff4d4, true] },
  },
  // セラ：森の学者。深い緑の長い髪、めがね、葉の外套
  sera: {
    build: 'f', skin: 0xecc8a8, idle: 'hold', scale: 1.03,
    face: { iris: 0x4c9a72, iris2: 0xd0f0b0, tilt: 0.12, h: 17, bw: 20 },
    hair: { color: 0x2f5a48, tip: 0x6fae7e, lite: 0x84c49a, dark: 0x16302a, bangs: [[-50, 0.46, 0.02, -0.1], [-30, 0.58, 0.022, -0.26], [-10, 0.66, 0.022, -0.3], [12, 0.62, 0.023, 0.26], [32, 0.55, 0.021, 0.22], [52, 0.46, 0.02, 0.1]], side: [[66, 0.42, 0.024, 0.01], [84, 0.38, 0.024, 0.014]], back: { len: 0.78, n: 9, layers: 2, spread: 1.4, w: 0.04, wave: 0.004, flare: 1.05 } },
    outfit: { top: 0xf2ead2, trim: 0xd8b45a, sleeve: 'wide', sleeveCol: 0x4f8a68, belt: 0x8a6a3a, buckle: 0xb8f0a0, legs: 0x3a4a40, boot: 0x5e4630, bootH: 0.8, skirts: [{ to: 0.12, r: 0.24, col: 0xf2ead2, trim: 0xd8b45a, folds: 12, amp: 0.08 }, { to: 0.16, r: 0.25, col: 0x4f8a68, fade: 0x2f6a58, trim: 0xd8b45a, folds: 9, open: 0.62, out: 0.008 }], cape: { col: 0x5fa078, fade: 0x2f6a58, short: 0.2, r: 0.22, open: 0.7, point: 0.1 } },
    extra: { glasses: 0xd8b45a, staff: [0x8a6a45, 'crook', 0x9ff0a0], leaves: [[-70, 0.78, 0.05, 0x9ad27a], [-60, 0.72, 0.045, 0xb8e08a], [70, 0.78, 0.05, 0x9ad27a]] },
  },
  // ユキメ：雪山のとりでの長。銀の短い髪、毛皮のえり
  yukime: {
    build: 'f', skin: 0xf0d2c4, idle: 'folded', scale: 1.05,
    face: { iris: 0x6a78d8, iris2: 0xd8e4ff, tilt: 0.16, h: 16.6, bt: 3.6, blush: 0.6 },
    hair: { color: 0xc4d2ea, tip: 0xf4f8ff, lite: 0xffffff, dark: 0x7a88b4, bangs: [[-52, 0.42, 0.02, -0.06], [-34, 0.5, 0.021, -0.16], [-14, 0.6, 0.023, -0.28], [10, 0.63, 0.024, 0.3], [30, 0.56, 0.022, 0.3], [50, 0.44, 0.021, 0.12]], side: [[68, 0.13, 0.026, 0.012], [90, 0.1, 0.026, 0.012]], low: 0.16, spikes: [[180, 0.3, 0.05, -1.3, 0.036], [155, 0.32, 0.05, -1.3, 0.036], [205, 0.32, 0.05, -1.3, 0.036], [130, 0.34, 0.05, -1.4, 0.034], [230, 0.34, 0.05, -1.4, 0.034]] },
    outfit: { top: 0x3f5a96, trim: 0xe8c878, sleeve: 'long', glove: 0xf4f8ff, gloveTo: 0.86, belt: 0xf0f4ff, buckle: 0x9fe4ff, legs: 0x2c3a60, sock: 0x2c3a60, sockTo: 0.1, boot: 0xe8ecf8, bootH: 0.6, bootTrim: 0xffffff, placket: 0xe8c878, skirts: [{ to: 0.3, r: 0.22, col: 0x3f5a96, trim: 0xe8c878, folds: 8, open: 0.34, amp: 0.06 }], cape: { col: 0xeef4ff, fade: 0x8fb0e8, to: 0.2, r: 0.26, open: 1.1, n: 11 }, fur: 0xffffff, thick: 0.012, pauldron: 0xc8d4ea },
    extra: {},
  },
  // レオン：冒険者の組合の長。かつての騎士
  leon: {
    build: 'm', skin: 0xdba27a, idle: 'hips',
    face: { male: true, iris: 0x4a7ab0, scar: true, bt: 6, tilt: 0.03 }, jaw: 0.2,
    hair: { color: 0xb8863e, tip: 0xe0b05c, bangs: boyish, low: 0.22, spikes: shortBack }, nose: 1.4,
    outfit: { top: 0x8a3038, trim: 0xe4bc5c, sleeve: 'long', glove: 0x6b4630, gloveTo: 0.7, belt: 0x5a3a26, beltH: 0.026, buckle: 0xe4bc5c, legs: 0x4a4038, loose: 0.006, boot: 0x5a3a28, bootH: 0.6, skirts: [{ to: 0.62, r: 0.215, col: 0x8a3038, trim: 0xe4bc5c, folds: 8, open: 0.24, amp: 0.05 }], pauldron: 0xb8c0cc, cape: { col: 0x33466e, to: 0.16, r: 0.3, open: 1.25, n: 11, trim: 0xe4bc5c }, collar: 0xe8dcc0, thick: 0.012 },
    extra: { beard: [0xa87838, 0.022, 1, 0.8] },
  },
  // マルコ：陽気な道具屋
  marco: {
    build: 'big', skin: 0xe4ae86, idle: 'fists',
    face: { male: true, iris: 0x6a4a2a, tilt: -0.06, blush: 1.6 }, nose: 1.8,
    hair: { color: 0x5a3626, low: 0.26, line: 0.84 },
    outfit: { belly: 0.85, top: 0xf4e8cc, trim: 0xc87838, sleeve: 'long', legs: 0x6a5038, loose: 0.012, boot: 0x5a3a28, bootH: 0.7, apron: 0x3f8a80, apronTo: 0.5, apronR: 0.27, bib: true, scarf: 0xd86a48, scarfLen: 0.14 },
    extra: { brim: [0.2, 0.09, 0x3f8a80, 0xffd76a], beard: [0x5a3626, 0, 0.1, 1.4], pack: 0xb08a52 },
  },
  // ガンド：鍛冶屋の親方。ミナたちの父がわり
  gando: {
    build: 'big', skin: 0xd8996e, idle: 'fists', scale: 1.0,
    face: { male: true, iris: 0x7a5a3a, wrinkle: true, bt: 8, brow: 0xe8e4dc, tilt: -0.02, blush: 1.4, h: 10.5 }, nose: 2, jaw: 0.25,
    hair: { color: 0xe8e4dc, tip: 0xffffff, dark: 0xa8a4a8, style: 'full', line: 0.98, low: 0.3, vol: 0.012 },
    outfit: { belly: 0.35, top: 0xe8dcc0, trim: 0xb8783a, sleeve: 'short', glove: 0x5a3a28, gloveTo: 0.72, belt: 0x4a3022, beltH: 0.028, buckle: 0xd8a848, legs: 0x5a4a3e, loose: 0.01, boot: 0x4a3024, bootH: 0.66, apron: 0x8a5230, apronTo: 0.42, apronR: 0.27, bib: true },
    extra: { beard: [0xf0ece4, 0.17, 1.1, 1.6], hammer: true, goggles: true, band: 0x6b4630, bandT: 0.72 },
  },
  // クロ：衛兵の隊長
  kuro: {
    build: 'm', skin: 0xdcab86, idle: 'plain',
    face: { male: true, iris: 0x4a5a78, tilt: 0.1, bt: 5.5 }, jaw: 0.12, nose: 1.3,
    hair: { color: 0x2a2a3a, tip: 0x4a4e68, bangs: boyish, low: 0.22, spikes: shortBack },
    outfit: { top: 0x46587e, trim: 0xd8dce8, sleeve: 'long', glove: 0x8a94a8, gloveTo: 0.62, belt: 0x5a3a26, buckle: 0xd8dce8, legs: 0x3a4258, boot: 0x8a94a8, bootH: 0.52, bootTrim: 0xd8dce8, skirts: [{ to: 0.64, r: 0.2, col: 0x46587e, trim: 0xd8dce8, folds: 6, open: 0.2, amp: 0.05 }], pauldron: 0xaab4c8, thick: 0.014, scarf: 0xb84848, scarfLen: 0.36 },
    extra: { helm: [0xaab4c8, 0xd8b45a, 0xb84848] },
  },
  // レン：森の弓使い
  ren: {
    build: 'm', skin: 0xeabf98, idle: 'folded', scale: 0.99,
    face: { male: true, iris: 0x4f8a4a, tilt: 0.12, h: 13.5, w: 18 }, nose: 1.1,
    hair: { color: 0xa88a50, tip: 0xd8be80, bangs: [[-52, 0.46, 0.021, -0.1], [-32, 0.56, 0.024, -0.2], [-10, 0.6, 0.025, -0.26], [14, 0.58, 0.025, 0.24], [36, 0.54, 0.023, 0.2], [54, 0.46, 0.02, 0.1]], side: [[72, 0.13, 0.022, 0.012]], low: 0.24, tails: [{ at: [180, 0.52], len: 0.22, w: 0.024, out: [0, 0.05], side: 'b', n: 5, tie: 0x8a5a38, lift: 0 }] },
    outfit: { top: 0x5e8a52, trim: 0xe0c888, sleeve: 'long', sleeveCol: 0xeadfc0, glove: 0x7a5232, gloveTo: 0.72, belt: 0x6b4630, buckle: 0xe0c888, legs: 0x5a4e3a, boot: 0x6b4630, bootH: 0.56, skirts: [{ to: 0.62, r: 0.2, col: 0x5e8a52, trim: 0xe0c888, folds: 7, open: 0.3, amp: 0.07 }], cape: { col: 0x3f6a48, to: 0.36, r: 0.27, open: 1.0, n: 10, trim: 0xe0c888 } },
    extra: { quiver: true },
  },
  // ルカ：隊商の長
  ruka: {
    build: 'm', skin: 0xb8784e, idle: 'hips',
    face: { male: true, iris: 0xc08a30, tilt: 0.06, bt: 5.6 }, nose: 1.5, jaw: 0.08,
    hair: { color: 0x2e2028, tip: 0x5a3c40, bangs: [[-44, 0.66, 0.024, -0.2], [44, 0.62, 0.024, 0.2]], side: [[78, 0.12, 0.024, 0.01]], low: 0.16, spikes: [[180, 0.3, 0.07, -1.3, 0.04], [150, 0.3, 0.07, -1.3, 0.04], [210, 0.3, 0.07, -1.3, 0.04]] },
    outfit: { top: 0xf0dcae, trim: 0xd8a040, sleeve: 'wide', sleeveCol: 0xf0dcae, vneck: 0.06, belt: 0xb84838, beltH: 0.04, legs: 0xd8c090, loose: 0.02, boot: 0x7a4a2c, bootH: 0.7, skirts: [{ to: 0.34, r: 0.23, col: 0xb84838, trim: 0xf0c060, folds: 9, open: 0.7, amp: 0.07, band: true }], cape: { col: 0xb84838, short: 0.16, r: 0.25, open: 0.75 }, pendant: 0xffb040 },
    extra: { kerchief: 0xb84838, beard: [0x2e2028, 0.026, 0.7, 0.7] },
  },
  // ドラン：語り部の長老
  doran: {
    build: 'elder', skin: 0xc98e66, idle: 'hold', hunch: 0.16,
    face: { male: true, iris: 0x8a7a6a, wrinkle: true, h: 9.5, bt: 7.5, brow: 0xe4e0dc, tilt: -0.08 }, nose: 1.9,
    hair: { color: 0xdedad8, tip: 0xffffff, dark: 0xa09ca8, line: 0.98, low: 0.14, side: [[84, 0.2, 0.026, 0.01]], back: { len: 0.4, n: 7, layers: 1, spread: 1.2, w: 0.038 } },
    outfit: { top: 0xb06a48, trim: 0xf0cc80, sleeve: 'wide', belt: 0x6a3a2a, legs: 0x4a3a30, boot: 0x5a3a28, bootH: 0.86, skirts: [{ to: 0.1, r: 0.24, col: 0xb06a48, fade: 0x8a4a3a, trim: 0xf0cc80, folds: 10, band: true }], cape: { col: 0xe8d4a4, short: 0.2, r: 0.25, open: 0.6, trim: 0xb06a48 }, pendant: 0xff9a5a },
    extra: { beard: [0xeae6e2, 0.26, 0.85, 1.5], staff: [0x7a5a3a, 'crook', 0xffb060] },
  },
  // ザジ：崖登りの名人
  zaji: {
    build: 'm', skin: 0xa86a44, idle: 'hips',
    face: { male: true, iris: 0x3a8a8a, tilt: 0.04, h: 13.5, w: 18 }, nose: 1.3,
    hair: { color: 0x3a2620, tip: 0x7a5038, bangs: [[-40, 0.72, 0.024, -0.2], [-14, 0.74, 0.026, -0.1], [14, 0.74, 0.026, 0.1], [40, 0.72, 0.024, 0.2]], low: 0.24, spikes: shortBack.map(([a, t, l, u, w]) => [a, t, l * 1.2, u + 0.4, w]) },
    outfit: { top: 0xd87838, trim: 0xfff0d0, sleeve: 'none', glove: 0x5a3a28, gloveTo: 0.66, belt: 0x4a5a6a, beltH: 0.024, buckle: 0xd8dce8, legs: 0x5e6a52, loose: 0.012, boot: 0x5a3a28, bootH: 0.68, scarf: 0x3a8a8a, scarfLen: 0.24, vneck: 0.05 },
    extra: { band: 0x3a8a8a, bandT: 0.72, pack: 0x7a6a42 },
  },
  // トト：港番の釣り人
  toto: {
    build: 'elder', skin: 0xd8a078, idle: 'hold', hunch: 0.06,
    face: { male: true, iris: 0x4a7a9a, wrinkle: true, h: 9.5, tilt: -0.08, brow: 0xd8d4cc, blush: 1.7, bt: 6.5 }, nose: 1.9,
    hair: { color: 0xd8d4cc, low: 0.22, line: 0.95 },
    outfit: { belly: 0.3, top: 0xf0ece0, trim: 0x3f6a9a, sleeve: 'long', belt: 0x8a6a45, legs: 0x4a6a8a, loose: 0.014, boot: 0xd8a040, bootH: 0.56, cape: { col: 0x3f6a9a, short: 0.17, r: 0.225, open: 0.4 }, scarf: 0xe06a4a, scarfLen: 0.12 },
    extra: { brim: [0.23, 0.075, 0xe8cc80, 0x3f6a9a], beard: [0xe8e4dc, 0.075, 0.95, 1.2], rod: true },
  },
  // アリア：はるか昔の風の巫女（ミナによく似ている）
  aria: {
    build: 'f', skin: 0xf2d0ba, idle: 'pray', scale: 1.04,
    face: { iris: 0x58c8c0, iris2: 0xeaffe8, tilt: 0.08, h: 18.4, mark: 0x5fd8e8 },
    hair: { color: 0xdfe8ee, tip: 0x8fd8ee, lite: 0xffffff, dark: 0x8aa0c0, bangs: [[-50, 0.44, 0.02, -0.06], [-32, 0.55, 0.021, -0.14], [-14, 0.62, 0.021, -0.16], [14, 0.62, 0.021, 0.16], [32, 0.55, 0.021, 0.14], [50, 0.44, 0.02, 0.06]], side: [[64, 0.5, 0.024, 0.006], [82, 0.44, 0.024, 0.012]], back: { len: 0.94, n: 10, layers: 2, spread: 1.5, w: 0.038, wave: 0.008, flare: 1.12, z: 0.12 } },
    outfit: { top: 0xffffff, trim: 0xf0cc70, sleeve: 'wide', sleeveCol: 0xffffff, belt: 0x3f9ac0, beltH: 0.03, buckle: 0x9ffcff, legs: 0xf4f1ea, boot: 0xf0e4cc, bootH: 0.85, skirts: [{ to: 0.08, r: 0.26, col: 0xffffff, fade: 0xa8e4f4, trim: 0xf0cc70, folds: 12 }, { to: 0.22, r: 0.265, col: 0xe8fafe, fade: 0x74c8e4, trim: 0xf0cc70, folds: 9, open: 0.8, out: 0.008, tail: 0.1 }], cape: { col: 0xdff6fc, fade: 0x74c8e4, to: 0.1, r: 0.3, open: 1.3, n: 11 }, pendant: 0x7ff0ff },
    extra: { band: 0xf0cc70, bandT: 0.72, bandW: 0.006, flowers: [[-64, 0.76, 0.024, 0x9fe4ff], [64, 0.76, 0.024, 0x9fe4ff]] },
  },
  // 風渡りの騎士（影の王になる前）
  knight: {
    build: 'm', skin: 0xe4b896, idle: 'plain', scale: 1.05,
    face: { male: true, iris: 0x7a62c8, tilt: 0.12, h: 13.5, w: 18 }, nose: 1.2,
    hair: { color: 0x3a3350, tip: 0x7a6aa8, bangs: [[-52, 0.44, 0.022, -0.1], [-30, 0.54, 0.025, -0.2], [-6, 0.56, 0.025, -0.24], [18, 0.58, 0.025, 0.24], [40, 0.5, 0.023, 0.2]], side: [[74, 0.14, 0.024, 0.01]], low: 0.18, back: { len: 0.32, n: 8, layers: 2, spread: 1.4, w: 0.036, wave: 0.006 } },
    outfit: { top: 0x3a4a7a, trim: 0xe8cc80, sleeve: 'long', glove: 0xb8c4dc, gloveTo: 0.58, belt: 0x5a4038, buckle: 0xe8cc80, legs: 0x2e3656, boot: 0xb8c4dc, bootH: 0.5, bootTrim: 0xe8cc80, skirts: [{ to: 0.5, r: 0.23, col: 0x3a4a7a, trim: 0xe8cc80, folds: 8, open: 0.26, amp: 0.06 }], pauldron: 0xc8d4ea, thick: 0.014, cape: { col: 0x5fb8dc, fade: 0x2f6aa8, to: 0.08, r: 0.33, open: 1.2, n: 12, trim: 0xe8cc80 }, collar: 0xe8cc80 },
    extra: {},
  },
  // 影の王：風を止めた騎士のなれのはて。角のかぶと、仮面、さけた長い外套
  shade: {
    build: 'm', skin: 0x3a3444, idle: 'plain', scale: 1.06,
    face: { male: true, iris: 0xff5a70 }, hair: { color: 0x2a2438, tip: 0x5a4a70, bangs: [], low: 0.1, back: { len: 0.7, n: 9, layers: 2, spread: 1.6, w: 0.04, wave: 0.02, flare: 1.3, z: 0.13 } },
    outfit: { top: 0x3a3650, trim: 0xb89a6a, sleeve: 'long', glove: 0x6a6480, gloveTo: 0.5, belt: 0x2a2234, buckle: 0xb89a6a, legs: 0x2a2638, boot: 0x5a5470, bootH: 0.42, bootTrim: 0xb89a6a, skirts: [{ to: 0.14, r: 0.27, col: 0x2e2a42, fade: 0x0e0c16, folds: 9, open: 0.3, tail: 0.16, amp: 0.13 }], pauldron: 0x7a7492, thick: 0.026, cape: { col: 0x2a2540, fade: 0x08060e, to: -0.02, r: 0.42, open: 1.0, n: 13, trim: 0x5a4a70 }, collar: 0xb89a6a },
    extra: { helm: [0x5a5470, 0xb89a6a, 0x6a3a5a], horns: 0x8a7e9c, mask: 0x2c283a },
  },
  pilgrim: {
    build: 'm', skin: 0xe0b090, idle: 'hold',
    face: { male: true, iris: 0x6a5a4a }, hair: { color: 0x6a4a36, bangs: boyish, low: 0.22 },
    outfit: { top: 0xb8a078, trim: 0xf0dcb0, sleeve: 'long', belt: 0x6b4630, legs: 0x5a5040, boot: 0x5a3a28, bootH: 0.7, skirts: [{ to: 0.24, r: 0.23, col: 0xb8a078, trim: 0xf0dcb0, folds: 8 }], cape: { col: 0x6f8a78, short: 0.28, r: 0.26, open: 0.5 } },
    extra: { brim: [0.24, 0.085, 0xd8c08a, 0x8a5a38], staff: [0x8a6a45, 'crook', 0xffe08a] },
  },
  keeper: {
    build: 'f', skin: 0xe8bc98, idle: 'pray',
    face: { iris: 0x6a9ac0, tilt: 0.04 }, hair: { color: 0x6a4a3a, bangs: blunt, side: [[68, 0.24, 0.022, 0.006]], low: 0.2 },
    outfit: { top: 0xf6f2e6, trim: 0x7fd8ec, sleeve: 'wide', sleeveCol: 0xf6f2e6, belt: 0xe4be66, legs: 0xf4f1ea, boot: 0xa8784a, bootH: 0.85, skirts: [{ to: 0.1, r: 0.25, col: 0xf6f2e6, fade: 0xc8ecf4, trim: 0x7fd8ec, folds: 10 }], cape: { col: 0xf6f2e6, short: 0.2, r: 0.23, open: 0.6 } },
    extra: { hood: [0xf6f2e6, 0x7fd8ec, false] },
  },
  villager: {
    build: 'f', skin: 0xecc09a, idle: 'clasp',
    face: { iris: 0x7a5a3a }, hair: { color: 0x9a6a44, bangs: swept, side: [[70, 0.18, 0.022, 0.012]], back: { len: 0.34, n: 8, layers: 1, w: 0.038 } },
    outfit: { top: 0xf0dcae, trim: 0xfff6e2, sleeve: 'puff', belt: 0x8a5a38, legs: 0xf4f1ea, boot: 0x7a4a2c, bootH: 0.78, skirts: [{ to: 0.28, r: 0.25, col: 0xb86a58, trim: 0xf6e2b0, folds: 10 }], apron: 0xfff6e2 },
    extra: {},
  },
};
