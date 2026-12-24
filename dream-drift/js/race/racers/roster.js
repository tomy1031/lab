// race/racers/roster.js — the eight racers: names, colours, stats (1–5), voices and texts, and the files they need.

export const CHARACTERS = [
  { id: 'luna', name: 'ルナ', species: 'うさぎ', type: 'バランス', body: '#fff4f8', belly: '#ffffff', head: '#fff4f8', accent: '#ff5fa2',
    kart: '#ff5fa2', kart2: '#ffffff', speed: 3, accel: 4, handling: 4, weight: 0.9, voice: 1.25,
    line: 'ふわふわ耳の 星空ライダー', bio: '流れ星を 追いかけて 走りだした 夢見る うさぎ。かた耳が いつも ぺたんと たれている。' },
  { id: 'bolt', name: 'ボルト', species: 'ロボット', type: 'スピード', body: '#5d8cff', belly: '#c9d6ff', head: '#7aa2ff', accent: '#30e8ff',
    kart: '#2f6bff', kart2: '#d7e3ff', speed: 5, accel: 2, handling: 3, weight: 1.25, voice: 0.85,
    line: '計算どおりの 最高速', bio: '顔の 画面で 気持ちが まる見え。最高速の 計算は とくいだけど、負けると すぐ 顔に 出る。' },
  { id: 'momo', name: 'モモ', species: 'ねこ', type: 'テクニック', body: '#ffad5c', belly: '#fff3e0', head: '#ffad5c', accent: '#ff7a1f',
    kart: '#ff8a1f', kart2: '#ffe36e', speed: 3, accel: 4, handling: 5, weight: 0.95, voice: 1.2,
    line: 'しっぽで バランス、コーナーの 名人', bio: '鈴の 音を 鳴らして コーナーを すりぬける きまぐれ ねこ。パーカーの フードが お気に入り。' },
  { id: 'garu', name: 'ガルー', species: 'こどもドラゴン', type: 'パワー', body: '#5ddb76', belly: '#f5f0a8', head: '#5ddb76', accent: '#ffd23f',
    kart: '#2fb257', kart2: '#ffd23f', speed: 5, accel: 3, handling: 2, weight: 1.3, voice: 0.8,
    line: 'ちいさな つばさの パワー派', bio: 'まだ 空は 飛べない けれど、つばさを パタパタ させて 全力で 走る。キバが ちょっと じまん。' },
  { id: 'penta', name: 'ペンタ', species: 'ペンギン', type: 'オールラウンド', body: '#2b3a67', belly: '#ffffff', head: '#2b3a67', accent: '#ff4d4d',
    kart: '#8a5cff', kart2: '#c7f0ff', speed: 4, accel: 3, handling: 4, weight: 1.05, voice: 1.0,
    line: 'こおりの 上でも すべらない', bio: '南の 氷の くにから やってきた。ニット帽と ゴーグルと マフラーは いつも セット。' },
  { id: 'kero', name: 'ケロ', species: 'カエル', type: 'ダッシュ', body: '#86e544', belly: '#f2ffd0', head: '#86e544', accent: '#ff9ec7',
    kart: '#18c4b4', kart2: '#eaffd0', speed: 3, accel: 5, handling: 3, weight: 0.9, voice: 1.15,
    line: 'ぴょんと 飛びだす スタートダッシュ', bio: 'はすの 葉っぱの 帽子が トレードマーク。スタートの 合図と 同時に ぴょーんと 飛びだす。' },
  { id: 'piyo', name: 'ピヨ', species: 'ひよこ', type: 'かるさ', body: '#ffe14d', belly: '#fff6b8', head: '#ffe14d', accent: '#ff9a1f',
    kart: '#ffd400', kart2: '#47b8ff', speed: 2, accel: 5, handling: 5, weight: 0.8, voice: 1.4,
    line: 'かるさは いちばん、小回り じまん', bio: 'たまごの カラの ヘルメットで 安全運転。ちいさな 体で どこでも くるっと 曲がれる。' },
  { id: 'kuma', name: 'クマジロウ', species: 'くま', type: 'ヘビー', body: '#a8744a', belly: '#f1d3a8', head: '#a8744a', accent: '#ffcf4a',
    kart: '#e8343b', kart2: '#ffffff', speed: 4, accel: 2, handling: 3, weight: 1.4, voice: 0.75,
    line: 'どっしり 重くて ぶつかり 強い', bio: 'ほっぺの ばんそうこうは 修行の あかし。おっとり して いるけど、ぶつかりあいでは 負けない。' },
];

// the files (under assets/) one racer needs before buildKart(c) can be called
export const racerAssets = (c) => [];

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
