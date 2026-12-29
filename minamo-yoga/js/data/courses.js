// js/data/courses.js — レッスンの 進み方。
// 拍の 書き方:
//   { s, p, t }                     ことば s を 言いながら、t 秒で ポーズ p へ（p が 配列なら 順に）
//   { b, i, o, cue, pi, po, at }    呼吸を b 回（吸う i 秒・吐く o 秒）。cue 回は「吸って・吐いて」を 言う。pi/po で うごきを 合わせる。at: { 何回目: ことば }
//   { w }                           w 秒 しずかに 待つ
// 節の look: 目線が そちらへ 向いたら、先生が 見える 場所へ 来る（'down' 床・'up' 空・'side' 横）。turn: 先生の 体を 横向きに 見せる 角度。
// 呼吸は 1 分に 約 6 回（吸う 4 秒・吐く 6 秒）。夜は 少しずつ 長くする。
const say = (s, p, t = 5) => ({ s, p, t });
const REST = { i: 4, o: 6 };

export const COURSES = [
  { id: 'night', icon: 'moon', sky: ['dusk', 'night'], music: 'night', nature: 'night', base: 'sit',
    title: ['ねるまえの、ほどける時間', 'Unwind Before Sleep'], sub: ['床で、ゆっくり。最後は星空の下で休みます', 'On the floor, ending under the stars'],
    parts: [
      { name: ['すわって呼吸', 'Settle and breathe'], beats: [say('c01', 'sit', 3), say('c02'), say('nopain'), say('c03'), { b: 4, ...REST, cue: 2 }] },
      { name: ['ねこと牛', 'Cat and Cow'], look: 'down', turn: 72, low: 1, beats: [say('c04', ['kneel', 'fours'], 7), say('c05'), say('c06', 'cow', 5), say('c07', 'cat', 6), { b: 5, i: 4.5, o: 6, cue: 2, pi: 'cow', po: 'cat', at: { 2: 'c08', 4: 'last' } }, say('c09', ['fours', 'kneel'], 6)] },
      { name: ['ちょうちょ', 'Butterfly'], turn: 26, beats: [say('c10', 'fly', 6), say('c11', 'flyFold', 7), { b: 4, ...REST, cue: 1, at: { 2: 'soften' } }] },
      { name: ['足を伸ばして前へ', 'Seated Forward Fold'], turn: 58, beats: [say('c12', ['fly', 'longSit'], 7), say('c13', 'longFold', 7), { b: 4, ...REST, cue: 1, at: { 1: 'c14', 3: 'keep' } }] },
      { name: ['ひざをかかえる', 'Knees to Chest'], look: 'up', turn: 78, beats: [say('c15', ['longSit', 'leanBack', 'lieBent'], 11), { w: 3 }, say('c16'), { w: 2 }, say('c17', 'hugKnees', 6), { b: 4, i: 4, o: 6.5, cue: 1, at: { 1: 'c18' } }] },
      { name: ['星をながめる', 'Rest Under the Stars'], look: 'up', turn: 78, dim: 1, beats: [say('c19', ['lieBent', 'rest'], 8), { b: 1, i: 4, o: 7 }, say('c20'), { b: 1, i: 4, o: 7 }, say('c21'), { b: 1, i: 4, o: 7 }, say('c22'), { b: 8, i: 4, o: 7, still: 1 }, say('c23'), { w: 3 }, say('c24'), { w: 2 }, say('c25')] },
    ] },
  { id: 'morning', icon: 'sun', sky: ['dawn', 'morning'], music: 'morning', nature: 'morning', base: 'stand',
    title: ['朝の、めざめのヨガ', 'Morning Wake-Up'], sub: ['立って、大きく。朝日といっしょに', 'Standing and wide, with the sunrise'],
    parts: [
      { name: ['山のポーズ', 'Mountain Pose'], beats: [say('b01', 'stand', 3), say('b02'), say('b03', 'mountain', 4), say('nopain'), { b: 3, ...REST, cue: 2 }] },
      { name: ['空をなでる', 'Sweep the Sky'], palms: 1, beats: [say('b04', 'armsUp', 6), say('b05', 'mountain', 6), { b: 4, i: 4.5, o: 6, cue: 1, pi: 'armsUp', po: 'mountain', at: { 1: 'b06', 3: 'last' } }] },
      { name: ['体の横を伸ばす', 'Standing Side Stretch'], palms: 'side', beats: [say('b07', 'sideR', 6), { b: 3, ...REST, at: { 0: 'b08', 1: 'keep' } }, say('center', ['armsUp', 'mountain'], 7), say('b09', 'sideL', 6), { b: 3, ...REST, at: { 1: 'soften' } }, say('center', ['armsUp', 'mountain'], 7)] },
      { name: ['背中を長く', 'Half Forward Fold'], turn: 56, beats: [say('b10', 'fold', 6), say('b11'), { b: 3, ...REST, at: { 0: 'b12' }, cue: 0 }, say('b13', 'stand', 6)] },
      { name: ['いすのポーズ', 'Chair Pose'], turn: 50, palms: 1, beats: [say('b14', 'chair', 6), say('b15'), { b: 2, ...REST, cue: 1 }, say('b16', 'mountain', 5), { b: 1, ...REST }] },
      { name: ['戦士のポーズ', 'Warrior Two'], look: 'side', palms: 1, beats: [say('b17', 'wideR', 6), say('b18', 'warriorR', 6), say('b19'), { b: 3, ...REST, cue: 1 }, say('b20', ['wideR', 'wideL'], 8), say('b21', 'warriorL', 6), { b: 3, ...REST, at: { 1: 'soften' } }, say('b22', ['wideL', 'mountain'], 8)] },
      { name: ['木のポーズ', 'Tree Pose'], beats: [say('b23', 'treeR', 6), say('b24'), say('b25', 'treePrayR', 5), { b: 3, ...REST, cue: 0 }, say('center', ['treeR', 'stand'], 6), say('b26', ['treeL', 'treePrayL'], 9), { b: 3, ...REST, at: { 1: 'good' } }] },
      { name: ['しめくくり', 'Closing'], beats: [say('b27', 'standPray', 6), { b: 3, ...REST, cue: 1 }, say('b28')] },
    ] },
  { id: 'seated', icon: 'seat', sky: ['day', 'dusk'], music: 'kalimba', nature: 'day', base: 'sit',
    title: ['すわったまま、首と肩', 'Seated Neck & Shoulders'], sub: ['いすでも床でも。いちばんやさしいコース', 'Chair or floor. The gentlest place to start'],
    parts: [
      { name: ['すわって呼吸', 'Settle and breathe'], beats: [say('a01', 'sit', 3), say('a02'), say('a03'), say('nopain'), say('a04'), { b: 3, ...REST, cue: 2 }] },
      { name: ['首をほぐす', 'Neck Release'], beats: [say('a05', 'neckR', 6), { b: 3, ...REST, at: { 0: 'a06' } }, say('center', 'sit', 5), say('a08', 'neckL', 6), { b: 3, ...REST, at: { 1: 'keep' } }, say('center', 'sit', 5)] },
      { name: ['肩を回す', 'Shoulder Rolls'], beats: [say('a09', 'shoulderUp', 5), say('a10', ['shoulderBack', 'sit'], 6), { b: 4, ...REST, cue: 2, pi: 'shoulderUp', po: ['shoulderBack', 'sit'], at: { 2: 'good', 3: 'last' } }] },
      { name: ['体の横を伸ばす', 'Seated Side Stretch'], palms: 'side', beats: [say('a11', 'reachR', 6), say('a12', 'sideSitR', 6), { b: 3, ...REST, at: { 1: 'soften' } }, say('center', ['reachR', 'sit'], 7), say('a13', 'reachL', 6), say('a14', 'sideSitL', 6), { b: 3, ...REST, at: { 1: 'keep' } }, say('center', ['reachL', 'sit'], 7)] },
      { name: ['やさしくねじる', 'Gentle Twist'], look: 'side', beats: [say('a15', 'twistSetR', 6), say('a16', 'twistR', 7), { b: 3, ...REST }, say('center', ['twistSetR', 'sit'], 7), say('a17', 'twistSetL', 6), say('a18', 'twistL', 7), { b: 3, ...REST }, say('center', ['twistSetL', 'sit'], 7)] },
      { name: ['手を合わせる', 'Palms Together'], beats: [say('a19', 'sitPray', 6), say('a20'), { b: 4, i: 4, o: 6.5, cue: 1, eyes: 1 }, say('a21')] },
    ] },
  { id: 'breath', icon: 'wave', sky: null, music: 'kalimba', nature: null, base: 'sit',
    title: ['呼吸だけ、3分', 'Just Breathe, 3 min'], sub: ['すわっても、寝ていても', 'Sitting, standing, or lying down'],
    parts: [
      { name: ['光の輪と呼吸', 'Breathe with the Ring'], look: 'up', beats: [say('d01', 'sit', 3), say('d02'), say('d03'), { b: 5, ...REST, cue: 2 }, say('d04'), { b: 7, i: 4, o: 6.5 }, say('d05'), { b: 1, i: 5, o: 7 }, say('d06')] },
    ] },
];

// ひとつずつ 練習できる ポーズ。seq: くり返す うごき、say: はじめに 言う ことば
export const PRACTICE = [
  { id: 'neck', name: ['首をほぐす', 'Neck Release'], base: 'sit', seq: ['neckR', 'neckR', 'sit', 'neckL', 'neckL', 'sit'], say: ['a05', 'a06'] },
  { id: 'shoulder', name: ['肩を回す', 'Shoulder Rolls'], base: 'sit', seq: ['shoulderUp', 'shoulderBack', 'sit'], say: ['a09', 'a10'] },
  { id: 'sideSit', name: ['すわって横を伸ばす', 'Seated Side Stretch'], base: 'sit', seq: ['reachR', 'sideSitR', 'sideSitR', 'reachR', 'sit', 'reachL', 'sideSitL', 'sideSitL', 'reachL', 'sit'], say: ['a11', 'a12'] },
  { id: 'twist', name: ['やさしくねじる', 'Gentle Twist'], base: 'sit', seq: ['twistSetR', 'twistR', 'twistR', 'sit', 'twistSetL', 'twistL', 'twistL', 'sit'], say: ['a15', 'a16'] },
  { id: 'sky', name: ['空をなでる', 'Sweep the Sky'], base: 'stand', seq: ['armsUp', 'mountain'], say: ['b04', 'b05'] },
  { id: 'side', name: ['立って横を伸ばす', 'Standing Side Stretch'], base: 'stand', seq: ['sideR', 'sideR', 'mountain', 'sideL', 'sideL', 'mountain'], say: ['b07', 'b08'] },
  { id: 'fold', name: ['背中を長く', 'Half Forward Fold'], base: 'stand', turn: 56, seq: ['fold', 'fold', 'stand'], say: ['b10', 'b11'] },
  { id: 'chair', name: ['いすのポーズ', 'Chair Pose'], base: 'stand', turn: 50, seq: ['chair', 'chair', 'mountain'], say: ['b14', 'b15'] },
  { id: 'warrior', name: ['戦士のポーズ', 'Warrior Two'], base: 'stand', seq: ['wideR', 'warriorR', 'warriorR', 'wideR', 'wideL', 'warriorL', 'warriorL', 'wideL', 'mountain'], say: ['b17', 'b18', 'b19'] },
  { id: 'tree', name: ['木のポーズ', 'Tree Pose'], base: 'stand', seq: ['treeR', 'treePrayR', 'treePrayR', 'treeR', 'stand', 'treeL', 'treePrayL', 'treePrayL', 'treeL', 'stand'], say: ['b23', 'b24', 'b25'] },
  { id: 'cat', name: ['ねこと牛', 'Cat and Cow'], base: 'fours', turn: 72, look: 'down', seq: ['cow', 'cat'], say: ['c06', 'c07'] },
  { id: 'fly', name: ['ちょうちょ', 'Butterfly'], base: 'sit', turn: 26, seq: ['fly', 'flyFold', 'flyFold'], say: ['c10', 'c11'] },
  { id: 'long', name: ['足を伸ばして前へ', 'Seated Forward Fold'], base: 'longSit', turn: 58, seq: ['longSit', 'longFold', 'longFold'], say: ['c12', 'c13'] },
  { id: 'hug', name: ['ひざをかかえる', 'Knees to Chest'], base: 'lieBent', turn: 78, look: 'up', seq: ['lieBent', 'hugKnees', 'hugKnees', 'hugKnees'], say: ['c17', 'c18'] },
];

/** だいたいの 長さ（秒）。dur(id) は 声の 長さ */
export const secondsOf = (c, dur) => c.parts.reduce((n, p) => n + p.beats.reduce((m, b) => m + (b.s ? Math.max(dur(b.s) + .9, b.p ? b.t + .4 : 0) : b.b ? b.b * (b.i + b.o) + .5 : b.w), 0), 0);
