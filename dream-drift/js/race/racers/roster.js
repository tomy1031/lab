// race/racers/roster.js — the eight racers: names, colours, stats (1–5), voices and texts, and the files they need.

export const CHARACTERS = [
  { id: 'luna', name: 'ルナ', species: '月の パイロット', type: 'バランス', body: '#e84a86', belly: '#fff1dc', head: '#ffd9c2', accent: '#c9b8ff',
    kart: '#ff5fa2', kart2: '#ffffff', kartName: 'ムーンホッパー', speed: 3, accel: 4, handling: 4, weight: 0.95, voice: 1.25,
    line: '「こわい」より「おもしろそう」', bio: '月の うらがわから 家出して きた 女の子。まけずぎらいで、ブレーキの 場所を ときどき わすれる。',
    quotes: { pick: 'どこまでも とばすよ！', win: 'ね、言ったでしょ！', lose: 'もう 1回！ もう 1回だけ！', hit: 'うわあっ!?', pass: 'おっさきー！' } },
  { id: 'bolt', name: 'ボルト', species: 'おんぼろ ロボット', type: 'スピード', body: '#3f78ff', belly: '#d7e3ff', head: '#f1e6cf', accent: '#30e8ff',
    kart: '#2f6bff', kart2: '#d7e3ff', kartName: 'ゼロワン', speed: 5, accel: 2, handling: 3, weight: 1.25, voice: 0.85,
    line: '勝つ 確率は 120 パーセント（けいさん まちがい）', bio: '古い テレビが 頭の ロボット。自信 まんまんだが、計算は だいたい まちがって いる。右うでは 拾った 部品。',
    quotes: { pick: 'カチカチ… 優勝と 出ました', win: '計算どおり デス！', lose: '計算 しなおし デス…', hit: 'ガガガ ピー!?', pass: '予定どおり デス' } },
  { id: 'chili', name: 'チリばあ', species: '伝説の レーサー', type: 'テクニック', body: '#d8322e', belly: '#ffe9c9', head: '#f2c4a0', accent: '#ffd23f',
    kart: '#ff6a1f', kart2: '#ffe36e', kartName: 'ホットチリ', speed: 3, accel: 4, handling: 5, weight: 0.9, voice: 1.05,
    line: '78さい、まだまだ アクセル 全開', bio: 'むかし 世界を 7回 とった 伝説の レーサー。ふだんは あみものと からい 料理。コーナーでは だれよりも こわい。',
    quotes: { pick: 'わかいのに 手本を 見せてやろうかね', win: 'ひゃっひゃっ、まだ 本気じゃ ないよ', lose: 'めがねが くもった だけさ', hit: 'これっ！ あぶないだろ！', pass: 'おそい おそい！' } },
  { id: 'garu', name: 'ガルー', species: 'もじゃもじゃ かいじゅう', type: 'パワー', body: '#4fae5c', belly: '#d9e89a', head: '#4fae5c', accent: '#ff8fb8',
    kart: '#2fb257', kart2: '#ffd23f', kartName: 'ツノトラック', speed: 5, accel: 3, handling: 2, weight: 1.3, voice: 0.75,
    line: 'こわい 顔の、とても やさしい かいじゅう', bio: '森の おくで 花を 育てて いる。体は 大きいのに 泣き虫で、ぶつかると 先に あやまる。ツノの 花は お守り。',
    quotes: { pick: 'あの… がんばります…', win: 'か、勝っちゃった…！', lose: 'ぐすん… 花に 水を あげてくる', hit: 'ふえぇ！', pass: 'ごめんね、ごめんね！' } },
  { id: 'abuku', name: 'アブク船長', species: '金魚の せんすい士', type: 'オールラウンド', body: '#f3ead6', belly: '#ffffff', head: '#ff7a4d', accent: '#e0954a',
    kart: '#19b8b0', kart2: '#fff6e6', kartName: 'バスタブ・マリン', speed: 4, accel: 3, handling: 4, weight: 1.05, voice: 1.35,
    line: 'りくの 上も、海の つづきで ある！', bio: '大きな せんすい服を 動かして いるのは、ヘルメットの 中の 小さな 金魚。りくを たんけん中の 船長で、いばって いるが さびしがりや。',
    quotes: { pick: 'しゅつぱつ しんこう！', win: 'この りくは わがはいの ものである！', lose: 'ブクブクブク…', hit: '水が！ 水が ゆれる！', pass: 'みちを あけよ〜！' } },
  { id: 'doron', name: 'ドロン', species: '消えた 手品師', type: 'ダッシュ', body: '#3a2a6b', belly: '#ffffff', head: '#ffffff', accent: '#ffcf4a',
    kart: '#7a3df0', kart2: '#ffcf4a', kartName: 'びっくりマジック号', speed: 3, accel: 5, handling: 3, weight: 0.9, voice: 1.1,
    line: '消える 手品は 大せいこう。…もどれない', bio: '自分を 消す 手品に せいこうして、もどり方を わすれた 手品師。見えるのは ぼうしと 仮面と 手ぶくろだけ。はくしゅが 大すき。',
    quotes: { pick: 'さあ、ショーの はじまり！', win: 'はくしゅを どうぞ！', lose: 'いまのも 手品… の つもり', hit: 'タネが こぼれた！', pass: 'はい、消えた！' } },
  { id: 'popo', name: 'ポポ', species: 'わたげの 精', type: 'かるさ', body: '#fff6cf', belly: '#ffffff', head: '#ffffff', accent: '#8fd14f',
    kart: '#ffd400', kart2: '#8a5a34', kartName: 'どんぐり号', speed: 2, accel: 5, handling: 5, weight: 0.8, voice: 1.5,
    line: '「ポ。」', bio: '風に のって やってきた わたげの 精。ことばは「ポ」だけ。いつも ねむそうで、ぶつかると わたげが とんでしまう（すぐ はえる）。',
    quotes: { pick: 'ポ。', win: 'ポ♪ ポポポ♪', lose: 'ポ……', hit: 'ポッ!!', pass: 'ポ〜' } },
  { id: 'goro', name: 'ゴロ', species: '石の 番人', type: 'ヘビー', body: '#8f8a7c', belly: '#b9b29d', head: '#9a9484', accent: '#6fd6b0',
    kart: '#c8342b', kart2: '#d9b25a', kartName: 'ロックローラー', speed: 4, accel: 2, handling: 3, weight: 1.4, voice: 0.6,
    line: '千年 ねむって、いま いちばん 速さに 夢中', bio: '森の 奥で 千年 ねむって いた 石の 番人。頭に 小鳥が 住んで いるので、ほんとうは ゆっくり 走りたい… はずが、いちばん 熱く なる。',
    quotes: { pick: '………… 走る。', win: '……… 楽しい。', lose: '……… 千年 練習 する。', hit: '…… む。', pass: '…… どいた どいた。' } },
];

// the files (under assets/) one racer needs before buildKart(c) can be called
const KARTS = ['luna', 'bolt', 'chili', 'garu'];
export const racerAssets = (c) => (KARTS.includes(c.id) ? [`racers/karts/${c.id}.glb`] : []);

export const charById = (id) => CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];

// physics multipliers from the 1–5 stats
export function statMultipliers(c) {
  return {
    speed: 0.97 + (c.speed - 1) * 0.015,      // 0.97 … 1.03
    accel: 0.86 + (c.accel - 1) * 0.07,       // 0.86 … 1.14
    handling: 0.88 + (c.handling - 1) * 0.06, // 0.88 … 1.12
    weight: c.weight,
  };
}
