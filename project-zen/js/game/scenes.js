// js/game/scenes.js — the campaign: short, hand-placed situations. Each is a question you can read while the world
// stands still. a = angle (deg, 0 ahead, + right), d = metres, at = game seconds, after = number already shattered.
// Things hang within reach: L / R (left / right hand side) and rows of them. Figures arrive by growing, dropping or running in.
const f = (k, a, d, o = {}) => ({ k, a, d, ...o }), drop = { enter: 'drop' }, run = { enter: 'run' }, aim = { steady: true, rest: [1.6, 2.4] };   // steady: does not roll away from what you send back
const R = (t, i = 0) => [t, 0.26 + i * 0.09, -0.35 - i * 0.03, -0.42 + i * 0.05], L = (t, i = 0) => [t, -0.26 - i * 0.09, -0.35 - i * 0.03, -0.42 + i * 0.05];
const stars = (n) => Array.from({ length: n }, (_, i) => ['star', 0.12 + i * 0.1, -0.33 - (i % 2) * 0.05, -0.44 + i * 0.03]);

export const CHAPTERS = [
  { world: 'blank', hue: 0xdfe3ea, lv: 0, koan: ['風が動くのか', '旗が動くのか'], src: '無門関 第二十九則', name: '白', scenes: [
    { id: 'dodge', say: '動いた分だけ、時が動く', tip: 'dodge', shots: [{ from: [0.05, 1.55, -2.1], v: 1.5 }, { from: [-1.6, 1.5, -3.2], v: 1.7 }], foes: [f('walk', 8, 2, { first: 1.2, at: 2.2 })] },
    { id: 'punch', say: '拳で、砕く', tip: 'punch', foes: [f('walk', -14, 1.9, { first: 1 }), f('walk', 26, 3, { first: 0.6 })] },
    { id: 'throw', say: 'つかんで、投げる', tip: 'throw', foes: [f('throw', 0, 4.4, { first: 1.6 }), f('throw', 24, 5.2, { after: 1, first: 0.8 })], items: [R('pebble'), L('teacup'), R('pebble', 1)] },
    { id: 'gun', say: '撃たれる前に', tip: 'gun', foes: [f('gun', -10, 5, { first: 1.6 }), f('walk', 16, 3.4), f('gun', 28, 5.4, { after: 1, first: 0.8 })], items: [R('pistol')] },
  ] },
  { world: 'bamboo', hue: 0x7fbf80, lv: 1, koan: ['一撃に', '所知を忘ず'], src: '香厳撃竹', name: '竹', scenes: [
    { id: 'palm', say: '掌をかざすと、止まる', tip: 'palm', foes: [f('throw', 0, 5, { first: 1.2, rest: [1.4, 2] }), f('gun', 20, 5.6, { after: 1, first: 1, rest: [1.4, 2], steady: true })] },   // steady: does not roll away; what you push back here hits
    { id: 'star', say: '手裏剣', tip: 'star', foes: [f('star', -20, 5.4, { first: 1.4 }), f('walk', 10, 3.6), f('star', 26, 5.8, { after: 1 }), f('dash', -4, 6, { after: 2, ...run })], items: stars(4) },
    { id: 'bamboo', say: '竹のあいだから', tip: 'bamboo', foes: [f('blade', 0, 3.6), f('dash', -40, 5, { at: 1.5, ...run }), f('star', 18, 6, { first: 1, strafe: 0.7 }), f('dash', 42, 5, { after: 2, ...run })], items: [R('katana')] },
    { id: 'above', say: '上', foes: [f('walk', 0, 3.4), f('blade', -22, 2.8, { at: 1.2, ...drop }), f('leap', 24, 4.6, { after: 1 }), f('star', 0, 6.4, { after: 2, ...drop })], items: [L('katana'), ...stars(2)] },
  ] },
  { world: 'station', hue: 0xe0b94e, lv: 2, koan: ['前後', '際断せり'], src: '正法眼蔵 現成公案', name: '駅', scenes: [
    // train: when the first one passes you (s; −: it is passing already). d 6–7 straight ahead is ON the track, 10–11 the far platform
    { id: 'train', say: '列車が過ぎるまで', tip: 'train', train: -3.2, foes: [f('walk', 12, 3, { first: 0.8 }), f('gun', -26, 11, { first: 1.6 }), f('gun', 22, 11, { first: 2.4 }), f('dash', -4, 4, { after: 1, ...run }), f('gun', -16, 6.9, { after: 2, first: 1 }), f('gun', 18, 6.9, { after: 2, first: 1.8 })], items: [R('pistol'), L('pebble'), L('teacup', 1), R('pebble', 1)] },
    { id: 'guard', say: '硝子の盾', tip: 'guard', train: 6, foes: [f('guard', 0, 3), f('gun', -24, 7.2, { first: 1.2 }), f('guard', 22, 4.2, { after: 1 }), f('shotgun', -8, 10.2, { after: 2 })], items: [R('shotgun')] },
    // shots: already in the air when it begins. to: where they go, seen from your eyes (none: at you). bare: whoever breaks leaves nothing behind
    { id: 'catch', say: '弾を、つかむ', tip: 'catch', train: 60, bare: true, shots: [{ from: [0.62, 1.42, -1.5], to: [0.3, -0.2, 0], v: 1.6 }, { from: [-0.5, 1.5, -1.9], to: [-0.3, -0.22, 0], v: 1.7 }, { from: [0.12, 1.66, -3], v: 1.8 }, { from: [1.1, 1.4, -2.9], to: [0.36, -0.3, 0], v: 1.8 }].map((s) => ({ ...s, style: 'bullet', flown: 1.6 })), foes: [f('gun', -30, 5.6, { first: 1.4, ...aim }), f('gun', 24, 6, { first: 2.8, ...aim }), f('walk', 0, 4, { after: 1 }), f('smg', -42, 5.8, { after: 2, first: 1.2, ...aim }), f('guard', 16, 4, { after: 3 }), f('gun', 6, 10.4, { after: 4, first: 1.2, ...aim }), f('shotgun', 38, 5.8, { after: 5, first: 1.2, ...aim })] },
    { id: 'fan', say: '戻ってくる刃', tip: 'fan', train: 9, foes: [f('walk', -24, 3.8), f('gun', 0, 6.7, { first: 1.2 }), f('walk', 24, 3.8), f('smg', 24, 10.8, { after: 2 }), f('smg', -30, 7.6, { after: 3 })], items: [R('fan')] },
  ] },
  { world: 'roof', hue: 0x7f9fc8, lv: 3, koan: ['門の外', '何の音ぞ'], src: '碧巌録 第四十六則', name: '雨', scenes: [
    { id: 'rain', say: '雨粒が、止まっている', tip: 'rain', foes: [f('smg', 0, 6.4, { first: 1 }), f('dash', -24, 5, run), f('blade', 22, 3.6), f('gun', -44, 6, { after: 1, first: 0.8 }), f('leap', 10, 5, { after: 2 }), f('smg', 34, 7.2, { after: 2, first: 0.8 })], items: [L('pistol'), R('pebble')] },
    // gather: a hand that closes in this rain holds water, more the farther it goes
    { id: 'dew', say: '雨粒を、つかむ', tip: 'dew', gather: true, bare: true, foes: [f('walk', -7, 3.7), f('walk', 9, 4), f('blade', 1, 4.6), f('gun', -36, 6.2, { after: 1, first: 1.4 }), f('guard', 22, 4.2, { after: 3 }), f('guard', 34, 4.4, { after: 3 }), f('gun', 28, 6.4, { after: 3, first: 1 }), f('dash', -16, 6, { after: 5, ...run }), f('dash', -30, 6, { after: 5, ...run }), f('smg', 0, 7, { after: 6, first: 0.8 })] },
    { id: 'bow', say: '弦を引く', tip: 'bow', foes: [f('gun', -20, 7, { first: 1.2, strafe: 0.8 }), f('gun', 20, 7, { first: 2, strafe: 0.8 }), f('guard', 0, 4.4, { at: 0.6 }), f('star', 0, 7.2, { at: 0.6, first: 1.4 }), f('dash', 30, 6, { after: 1, ...run }), f('smg', -12, 8, { after: 2, first: 0.8 }), f('guard', 16, 4.6, { after: 3 }), f('gun', 16, 7.6, { after: 3, first: 0.8 }), f('dash', -32, 6, { after: 4, ...run })], items: [L('bow')] },
    { id: 'roofs', say: '屋上へ、次々に', foes: [f('walk', -12, 3), f('blade', 22, 3, { at: 1, ...drop }), f('gun', -50, 6, { first: 1 }), f('gun', 50, 6, { at: 2, first: 0.8 }), f('leap', 0, 5, { after: 1, ...drop }), f('guard', -25, 4, { after: 2 }), f('smg', -25, 7, { after: 2, first: 0.8 }), f('shotgun', 8, 6, { after: 4 }), f('blade', 0, 3.4, { after: 5, ...drop })], items: [R('smg'), L('bokken')] },
  ] },
  // the pendulum sweeps the plane 5.3 m ahead (± 1.3 m): only put someone there who is meant to be caught by it
  { world: 'clock', hue: 0xc9a35a, lv: 4, koan: ['時は飛び去ると', 'のみ思うな'], src: '正法眼蔵 有時', name: '時計', scenes: [
    { id: 'bomb', say: '炸裂', tip: 'bomb', foes: [f('guard', -9, 4.4), f('guard', 9, 4.4), f('walk', 0, 5), f('fan', 0, 7.4, { first: 1 }), f('smg', 32, 6.6, { after: 2 }), f('walk', 27, 4.8, { after: 3 }), f('guard', 36, 5.2, { after: 3 }), f('dash', -30, 6, { after: 4, ...run }), f('star', -14, 7, { after: 5, first: 0.6 })], items: [R('bomb'), L('bomb')] },
    { id: 'pendulum', say: '流れを読む', tip: 'pendulum', foes: [f('smg', -36, 6, { first: 1.4 }), f('smg', 30, 9, { first: 1.6 }), f('dash', 0, 6, run), f('blade', -60, 4, { after: 1 }), f('leap', 50, 5, { after: 2 })], items: [R('katana'), L('fan')] },
    { id: 'watch', say: '針の雨', tip: 'watch', foes: [f('fan', -29, 8.6, { first: 0.8 }), f('fan', 29, 8.6, { first: 1.7 }), f('shotgun', 0, 8.4, { at: 2.4 }), f('dash', -12, 6, { after: 1, ...run }), f('star', 46, 6.6, { after: 1, first: 0.8 }), f('dash', 14, 6, { after: 2, ...run }), f('guard', 0, 4, { after: 3 }), f('fan', -8, 8.2, { after: 3, first: 0.8 })], items: [R('watch'), L('smg')] },
    // 南泉斬猫. film: for so many seconds the world does not wait for you. prey: goes for the cat (where it sits: x, z), not for you
    { id: 'cat', say: '猫', cat: [0.8, -0.72], film: 2.75, wind: 0.8, foes: [f('blade', 40, 2.1, { prey: true, first: 0 }), f('walk', -22, 3.2, { after: 1 }), f('dash', 40, 5, { prey: true, after: 1, at: 3, ...run }), f('gun', -52, 6.2, { after: 2, first: 1 }), f('blade', 58, 3.4, { prey: true, after: 3 }), f('leap', -30, 5, { after: 4 })], items: [L('watch'), R('pebble'), R('pebble', 1), R('teacup', 2)] },
  ] },
  // wave: seconds of the world until the sea is over you. twin: turn back, and who you were stays beside you. pair: two who are one
  { world: 'sea', hue: 0x3f9fc0, lv: 4.5, koan: ['水と氷の', 'ごとくにて'], src: '白隠 坐禅和讃', name: '海', scenes: [
    { id: 'wave', say: '波が、来る', tip: 'wave', wave: 8.5, wind: 0.9, foes: [f('walk', -12, 3.4), f('gun', 22, 6, { first: 1 }), f('dash', -32, 5, { at: 1.5, ...run }), f('blade', 10, 3.8, { after: 2 }), f('smg', -20, 6.6, { after: 2, first: 1 }), f('guard', 4, 4, { after: 4 }), f('gun', 32, 6.4, { after: 4, first: 0.8 })], items: [L('watch'), R('pistol'), R('pebble', 1)] },
    { id: 'twin', say: 'さっきの自分と、二人で', tip: 'twin', twin: true, wind: 0.8, foes: [f('throw', -62, 5, { pair: 'a', first: 1.6 }), f('throw', 62, 5, { pair: 'a', first: 2.6 }), f('walk', 0, 4, { after: 2 }), f('gun', -48, 6.2, { pair: 'b', after: 3, first: 1.2 }), f('gun', 48, 6.2, { pair: 'b', after: 3, first: 2 })], items: [L('watch'), R('pistol'), R('pistol', 1), R('star', 2)] },
    { id: 'tide', say: '波と、二人', wave: 17, twin: true, wind: 0.9, foes: [f('gun', -54, 6.2, { pair: 'a', first: 1.2 }), f('gun', 54, 6.2, { pair: 'a', first: 2.2 }), f('blade', 0, 4), f('dash', -20, 5.5, { after: 2, ...run }), f('throw', -46, 5.2, { pair: 'b', after: 3, first: 1.4 }), f('throw', 46, 5.2, { pair: 'b', after: 3, first: 2.6 })], items: [L('watch'), R('pistol'), R('pistol', 1), R('star', 2)] },
  ] },
  { world: 'upside', hue: 0xb99acb, lv: 5, koan: ['橋は流れて', '水は流れず'], src: '傅大士', name: '折れる街', scenes: [
    { id: 'hush', say: 'そこだけ、止まる', tip: 'hush', foes: [f('blade', -8, 4), f('blade', 10, 4.2), f('smg', -18, 6.4, { y: 1.4, first: 1 }), f('smg', 18, 6.4, { y: 1.4, first: 1.8 }), f('dash', 0, 6.4, { at: 2, ...run })], items: [R('hush'), L('pistol'), R('star', 1), L('star', 1)] },
    // tower: seconds until the hanging tower has come down (0: it is there); ceil: stands on it, the wrong way up
    { id: 'ceil', say: '空から来る', tip: 'ceil', tower: 3.5, foes: [f('blade', 14, 6), f('gun', 12, 7, { ceil: true, first: 0.6 }), f('gun', -15, 7.2, { ceil: true, first: 2 }), f('guard', -17, 6.4, { at: 2.5 }), f('leap', 0, 5, { after: 2, ...drop }), f('smg', 2, 7.6, { after: 3, ceil: true, first: 1 }), f('shotgun', 5, 6.4, { after: 4, first: 1.4 })], items: [R('smg'), L('pistol')] },
    { id: 'both', say: '上から、下から', tower: 0, foes: [f('gun', -34, 6.4, { y: 1.4, first: 0.6 }), f('gun', 34, 6.4, { y: 1.4, first: 1.2 }), f('fan', 0, 7.4, { at: 1, ceil: true }), f('dash', -40, 5.5, run), f('dash', 40, 5.5, { at: 1.5, ...run }), f('smg', -14, 7.2, { after: 2, ceil: true }), f('guard', 10, 4, { after: 3 }), f('leap', -10, 5, { after: 4 }), f('shotgun', 16, 6.8, { after: 5, ceil: true, first: 0.8 })], items: [L('bow'), ...stars(3)] },
    // flip: the world runs while you are still, and stands while you move
    { id: 'flip', say: 'あべこべ', tip: 'flip', flip: true, foes: [f('walk', -10, 4, { first: 0.8 }), f('gun', 18, 6.4, { first: 1.6 }), f('dash', -26, 6, { after: 1, ...run }), f('throw', 26, 5.4, { after: 2, first: 1.2 }), f('gun', -20, 5.8, { after: 3, first: 1.4 })], items: [R('pistol'), L('bokken'), R('pistol', 1), R('star', 2)] },
  ] },
  // lit: the share of the lanterns that burn. lamps: how many each one you break lights. blow: after so many broken a breath puts them all out. dawn: … and the day breaks
  { world: 'night', hue: 0x4a5fae, lv: 5, koan: ['紙燭を', '吹き滅す'], src: '無門関 第二十八則', name: '夜', scenes: [
    { id: 'lamp', say: '灯を、かざす', tip: 'lamp', lamps: 4, foes: [f('walk', -22, 3.4), f('walk', 38, 3.8, { at: 2 }), f('gun', -44, 6, { after: 1, first: 1 }), f('blade', 12, 4.2, { after: 2 }), f('gun', 28, 6.2, { after: 3, first: 0.8 }), f('dash', -12, 6, { after: 4, ...run }), f('leap', 34, 5, { after: 5 })], items: [L('lamp'), R('pistol'), R('pebble', 1)] },
    { id: 'rin', say: '音で、見る', tip: 'rin', lamps: 2, foes: [f('walk', 30, 3.6), f('gun', -26, 6, { first: 1.6 }), f('blade', -8, 4.2, { after: 1 }), f('guard', 40, 4.4, { after: 2 }), f('dash', 58, 5, { after: 3, ...run }), f('gun', -40, 5.6, { after: 4, first: 1.4 })], items: [L('rin'), R('pistol'), R('katana', 1), R('star', 2)] },
    // hanabi: one opens every so many seconds of the world
    { id: 'hanabi', say: '花火を、つかむ', tip: 'hanabi', hanabi: 3.2, bare: true, lit: 0.1, lamps: 3, foes: [f('walk', -16, 3.8), f('walk', 14, 4.2, { at: 1 }), f('gun', 34, 6, { after: 1, first: 1.4 }), f('blade', -34, 4.4, { after: 2 }), f('guard', 4, 4.2, { after: 3 }), f('gun', -26, 6.2, { after: 3, first: 1.2 }), f('dash', 42, 5.5, { after: 5, ...run }), f('smg', 10, 6.8, { after: 6, first: 1 })] },
    { id: 'dawn', say: '祭りの、夜', lit: 1, blow: 2, lamps: 6, dawn: true, foes: [f('walk', -14, 3.4), f('gun', 24, 6, { first: 1.2 }), f('blade', 0, 4, { after: 2, at: 1 }), f('smg', -34, 6.4, { after: 2, first: 1.6 }), f('dash', 36, 5.5, { after: 3, ...run }), f('fan', 6, 7.2, { after: 4, first: 0.8 }), f('leap', -20, 5, { after: 5 }), f('shotgun', 20, 6, { after: 6 })], items: [R('smg'), L('bokken'), R('hush', 1)] },
  ] },
  // here everyone is put on the pole nearest to where he is wanted (gfx/sky.js, perch). gates: v m/s, [when, what shape]. tiles: one falls every so many seconds, and is back after gone
  { world: 'sky', hue: 0x8fc3f0, lv: 5.5, koan: ['百尺竿頭に', '一歩を進む'], src: '無門関 第四十六則', name: '空', scenes: [
    { id: 'poles', say: '足もとは、雲', tip: 'poles', foes: [f('walk', -14, 4.4), f('guard', 26, 4.4, { at: 1 }), f('gun', 39, 6.5, { first: 1.6 }), f('dash', -40, 6.5, { after: 1 }), f('gun', -39, 6.5, { after: 2, first: 1 }), f('blade', 0, 4.4, { after: 3 }), f('guard', -26, 4.4, { after: 4 }), f('star', 13, 6.5, { after: 5, first: 0.8 })], items: [R('pistol'), L('pebble'), R('pebble', 1)] },
    // toss: [after so many broken, what, x, z, how fast up, how long it has been flying]. What nobody takes falls into the clouds
    { id: 'toss', say: '落ちる前に', tip: 'toss', bare: true, toss: [[0, 'pistol', 0.34, -0.48, 1.56, 1.1], [0, 'star', -0.08, -0.62, 1.7, 1.3], [0, 'katana', -0.38, -0.46, 1.6, 1.0], [0, 'teacup', 0.12, -0.52, 1.44, 0.9], [2, 'shotgun', -0.32, -0.5, 1.6], [2, 'star', 0.3, -0.5, 1.68], [2, 'pebble', 0.02, -0.56, 1.52], [4, 'smg', 0.34, -0.5, 1.6], [4, 'bomb', -0.3, -0.48, 1.66], [6, 'katana', 0.3, -0.48, 1.6], [6, 'pistol', -0.3, -0.5, 1.64]], foes: [f('walk', -14, 4.4), f('gun', 39, 6.5, { first: 1.6 }), f('gun', -39, 6.5, { after: 1, first: 1.2 }), f('guard', 26, 4.4, { after: 2 }), f('blade', 0, 4.4, { after: 3 }), f('star', 13, 6.5, { after: 4, first: 0.8 }), f('walk', -26, 4.4, { after: 5 }), f('smg', -13, 6.5, { after: 6, first: 1 })] },
    { id: 'gate', say: '門を、くぐる', tip: 'gate', gates: { v: 1.35, walls: [[7, 'left'], [11, 'right'], [15, 'low'], [19.5, 'leanR'], [24, 'none']] }, foes: [f('gun', 65, 6.5, { first: 9 }), f('gun', -65, 6.5, { first: 13 })], items: [L('pistol')] },
    { id: 'step', say: '石が、落ちる', tip: 'tiles', tiles: { every: 3, gone: 4.6, first: 3 }, foes: [f('walk', 14, 4.4), f('gun', -39, 6.5, { first: 1.8 }), f('blade', -26, 4.4, { after: 1 }), f('gun', 39, 6.5, { after: 2, first: 1.4 }), f('dash', 0, 6.5, { after: 3 }), f('leap', -13, 6.5, { after: 4 })], items: [R('katana'), L('pistol'), L('pebble', 1)] },
  ] },
  { world: 'snow', hue: 0xc8dcf4, lv: 6, koan: ['好き雪片々', '別処に落ちず'], src: '碧巌録 第四十二則', name: '雪', scenes: [
    { id: 'gong', say: '静かに', tip: 'gong', foes: [f('smg', -24, 6.4, { first: 1 }), f('star', 24, 6.8, { first: 1.6 }), f('guard', 0, 3.6), f('blade', -50, 4, { after: 1 }), f('dash', 50, 5, { after: 2, ...run }), f('shotgun', 0, 6.6, { after: 3, ...drop }), f('leap', -15, 5, { after: 4 })], items: [R('pebble'), L('fan'), R('pebble', 1), L('hush', 1)] },
    // 宝鏡三昧: 銀盌に雪を盛り、明月に鷺を蔵す。 veil: he goes into the snow while you move, and stands there when you stop
    { id: 'veil', say: '止まれば、見える', tip: 'veil', foes: [f('walk', -10, 3.6, { veil: true }), f('walk', 24, 4.4, { veil: true, at: 1 }), f('gun', -34, 6.2, { veil: true, after: 1, first: 1.2 }), f('dash', 14, 6, { veil: true, after: 2, ...run }), f('blade', -6, 4.4, { veil: true, after: 3 }), f('guard', 30, 4.6, { veil: true, after: 4 })], items: [R('pistol'), L('bokken')] },
    // he counts ten beats by his own clock, turns round, and looks (gfx/daruma.js)
    { id: 'daruma', say: '達磨さんが、転んだ', tip: 'daruma', daruma: true, foes: [f('walk', -16, 3.6), f('gun', 26, 6.2, { first: 1.4 }), f('guard', 14, 4.2, { after: 1 }), f('dash', -34, 5.5, { after: 2, ...run }), f('star', -26, 6.4, { after: 3, first: 0.8 }), f('blade', 20, 4, { after: 4 })], items: [R('pistol'), L('fan'), R('pebble', 1)] },
    { id: 'all', say: '全部、使え', foes: [f('dash', -10, 6, run), f('smg', -30, 6.6, { first: 1.6 }), f('dash', 12, 6, { after: 1, ...run }), f('blade', 0, 3, { after: 1, ...drop }), f('fan', 0, 8, { after: 2 }), f('smg', 30, 6.6, { after: 3, first: 1.2 }), f('guard', -20, 4, { after: 4 }), f('shotgun', 0, 6, { after: 5, ...drop }), f('leap', 16, 5, { after: 6, ...drop })], items: [R('shotgun'), L('bomb'), L('smg', 1), R('katana', 1)] },
    { id: 'master', say: '同じ掌を持つ者', tip: 'master', foes: [f('master', 0, 4.6, { first: 0.8, rest: [0.9, 1.4] }), f('blade', -50, 4, { at: 7 }), f('gun', 50, 6, { at: 14 })], items: [R('pistol'), L('pebble'), R('pebble', 1), L('katana', 1)] },
  ] },
];

export const LIST = CHAPTERS.flatMap((c, ci) => c.scenes.map((s, si) => ({ ...s, chapter: ci, index: si, last: si === c.scenes.length - 1, world: c.world, lv: c.lv })));
export const at = (id) => LIST.findIndex((s) => s.id === id);
// the order they had before they had names: what was saved then is still yours (main.js, load)
export const OLD = 'dodge punch throw gun palm star bamboo above train guard fan rain bow roofs bomb pendulum watch hush ceil both gong veil all master'.split(' '), OLD_WORLDS = 'blank bamboo station roof clock upside snow'.split(' ');

// 無尽: endless waves; what comes, how it moves and what you are given all widen with the count
const KINDS = ['walk', 'throw', 'gun', 'dash', 'star', 'blade', 'guard', 'smg', 'leap', 'shotgun', 'fan'], GIFTS = ['pebble', 'pistol', 'bokken', 'star', 'katana', 'fan', 'shotgun', 'bow', 'bomb', 'smg', 'hush', 'watch'];
// … and from the fourth wave on they often come as a body of men with one idea. together: how many more of them than usual stand there at once
const FORMS = [
  { name: '群', kinds: ['walk', 'dash', 'blade', 'walk', 'leap'], together: 2 },
  { name: '射', kinds: ['gun', 'star', 'smg', 'gun', 'fan', 'shotgun'], from: 6 },
  { name: '降', kinds: ['blade', 'gun', 'leap', 'star', 'shotgun'], enter: 'drop', together: -1, apart: 0.7 },
  { name: '盾', kinds: ['guard', 'gun', 'guard', 'smg', 'guard', 'star'], pairs: true },   // someone with a pane, and who shoots stands right behind him
];
export function endlessWave(n, rng) {
  const form = n > 3 && n % 5 && rng() < 0.65 ? rng.pick(FORMS.filter((o) => n >= (o.from || 0))) : null, count = Math.min(10, 2 + Math.floor(n * 0.55)), foes = [], spread = Math.min(70, 26 + n * 5);
  // at once: 2, then 3 from the 4th, 4 from the 9th, 5 from the 15th wave on. Who comes later does not stand about before he acts
  const once = (n < 4 ? 2 : n < 9 ? 3 : n < 15 ? 4 : 5) + (form?.together || 0), cap = n < 3 ? 1 : n < 9 ? 2 : n < 18 ? 3 : 4;
  for (let i = 0; i < count; i++) {
    const row = form?.pairs ? Math.floor(i / 2) : i, rows = form?.pairs ? Math.ceil(count / 2) : count, side = row % 2 ? 1 : -1, slot = Math.ceil(row / 2) * side / Math.max(1, Math.ceil((rows - 1) / 2)), a = slot * spread + rng.range(-6, 6) * (form?.pairs && i % 2 ? 0.3 : 1), k = form ? form.kinds[i % form.kinds.length] : KINDS[Math.floor(rng() * Math.min(KINDS.length, 3 + n))], near = ['walk', 'blade', 'guard'].includes(k);
    const e = rng(); foes.push(f(k, a, near ? rng.range(3, 4) : k === 'dash' || k === 'leap' ? 5 : rng.range(5.4, 6.8), { first: i < once ? (n < 4 ? 1.3 : Math.max(0.6, 1 - n * 0.025)) + i * (n < 9 ? 0.5 : 0.35) : Math.max(0.4, 1.1 - n * 0.03) + rng.range(0, 0.5), enter: form?.enter || (k === 'dash' ? 'run' : n > 2 && e < 0.3 ? 'drop' : 'grow'), ...(i >= once ? { after: i - once + 1 } : form?.apart ? { at: i * form.apart } : {}) }));
  }
  // every fifth wave someone comes who has your palm
  if (n % 5 === 0) foes.splice(0, 1, f('master', 0, 4.8, { hp: 1, first: 1 })); if (n % 5 === 0 && n > 14) foes.splice(once, 1, f('master', 34, 5.2, { hp: 1, first: 0.8, after: 1 }));   // later on, two of them
  // three things hang before you: take one
  const pool = GIFTS.slice(Math.max(0, Math.min(3, n - 5)), 3 + n), pick = () => pool.splice(Math.floor(rng() * pool.length), 1)[0], items = [[pick(), -0.27, -0.34, -0.42], [pick(), 0, -0.3, -0.5], [pick(), 0.27, -0.34, -0.42]];
  return { say: `${n} の波${form ? '　' + form.name : ''}`, tip: n < 3 ? 'choose' : null, foes, items, choice: true, endless: n, cap, form: form?.name || null };
}
