// js/core/constants.js — Palette, item/block catalog, recipes, islands, residents, quests.
// All colors and roles faithfully follow the MOFUMOFU CRAFT VR concept document & concept art.

export const PALETTE = {
  sky: '#73B8EC',
  pink: '#FFD7E5',
  milk: '#FFF9F4',
  lavender: '#BBAFE7',
  grass: '#9EDB74',
  grassDeep: '#7EC459',
  soil: '#E5BE9E',
  wood: '#D9A978',
  woodDark: '#A87950',
  stone: '#C6C2D6',
  crystalCyan: '#7AE8FF',
  crystalPink: '#FFA3DF',
  starGold: '#FFE37A',
  lanternWarm: '#FFD270',
  mint: '#AEEED6',
  honey: '#FFE4A3',
};

export const BLOCK_SIZE = 1.0; // 1.0 m per voxel (comfortable VR scale)
export const EYE_HEIGHT_STANDING = 1.55;
export const EYE_HEIGHT_SEATED_OFFSET = 0.35;
export const MAX_REACH = 9.0; // comfortable seated VR laser reach
export const REMOVE_HOLD_SEC = 0.55; // anti-accidental removal hold duration

export const DYE_COLORS = [
  { id: 'cream', name: 'クリーム', hex: '#FFF6EB' },
  { id: 'pink', name: 'さくら', hex: '#FFC7DC' },
  { id: 'sky', name: 'そら色', hex: '#8ED0F9' },
  { id: 'lavender', name: 'ラベンダー', hex: '#C7BAFA' },
  { id: 'mint', name: 'ミント', hex: '#B4F0D7' },
  { id: 'honey', name: 'はちみつ', hex: '#FFE29E' },
];

// Item & block definitions
// kind: 'block' (solid full cube instanced), 'prop' (sculpted voxel object), 'tool', 'material', 'seed'
export const ITEMS = {
  // === Tools ===
  axe: {
    id: 'axe', name: '木の斧', icon: '🪓', kind: 'tool', category: 'tools',
    color: '#D9A978', desc: '木をやさしく切って木材を集めます',
  },
  pickaxe: {
    id: 'pickaxe', name: '石のつるはし', icon: '⛏️', kind: 'tool', category: 'tools',
    color: '#9EC5E8', desc: '岩や水晶を採掘します',
  },
  watering_can: {
    id: 'watering_can', name: 'ジョウロ', icon: '🚿', kind: 'tool', category: 'tools',
    color: '#73B8EC', desc: '畑の作物に水をあげて育てます',
  },
  dye_brush: {
    id: 'dye_brush', name: '色かえブラシ', icon: '🖌️', kind: 'tool', category: 'tools',
    color: '#FFA8CF', desc: 'ブロックや家具の色をふわふわ塗り替えます',
  },

  // === Raw Materials ===
  wood: {
    id: 'wood', name: '木材', icon: '🪵', kind: 'material', category: 'materials',
    color: '#D4A06A', desc: '島に生える木からとれるあたたかい木材',
  },
  cotton: {
    id: 'cotton', name: '綿', icon: '☁️', kind: 'material', category: 'materials',
    color: '#FFF9F4', desc: 'もふもふしたやわらかい綿',
  },
  stone: {
    id: 'stone', name: '石', icon: '🪨', kind: 'material', category: 'materials',
    color: '#BEB9CE', desc: '洞窟や崖からとれるまるい石',
  },
  flower: {
    id: 'flower', name: '花', icon: '🌸', kind: 'material', category: 'materials',
    color: '#FFB7D5', desc: '草原に咲くやさしい香りの花',
  },
  crystal: {
    id: 'crystal', name: '水晶', icon: '💎', kind: 'material', category: 'materials',
    color: '#7AE8FF', desc: '洞窟で光るふしぎな水晶',
  },
  star_shard: {
    id: 'star_shard', name: '星のかけら', icon: '⭐', kind: 'material', category: 'materials',
    color: '#FFE37A', desc: '星の空島でみつかる光のかけら',
  },
  carrot: {
    id: 'carrot', name: 'にんじん', icon: '🥕', kind: 'material', category: 'materials',
    color: '#FF9E57', desc: '畑で育てた甘いにんじん',
  },
  seed: {
    id: 'seed', name: '畑の種', icon: '🌱', kind: 'seed', category: 'materials',
    color: '#9EDB74', desc: '畑の土に植えてジョウロで育てよう',
  },

  // === Solid Full-Cube Building Blocks (instanced rounded plush cubes) ===
  grass: {
    id: 'grass', name: '芝生ブロック', icon: '🟩', kind: 'block', category: 'blocks',
    color: '#9EDB74', texture: 'grass', sound: 'cotton', dyeable: false,
    desc: 'もふもふの芝生とやわらかい土のブロック',
  },
  cream_plush: {
    id: 'cream_plush', name: 'クリーム綿', icon: '⬜', kind: 'block', category: 'blocks',
    color: '#FFF6EB', texture: 'plush', sound: 'cotton', dyeable: true,
    desc: 'ミルク色のふわふわ壁ブロック',
  },
  pink_plush: {
    id: 'pink_plush', name: 'さくら綿', icon: '🩷', kind: 'block', category: 'blocks',
    color: '#FFC7DC', texture: 'plush_two_tone', sound: 'cotton', dyeable: true,
    desc: 'さくら色のぬいぐるみみたいなブロック',
  },
  sky_plush: {
    id: 'sky_plush', name: 'そら色綿', icon: '🩵', kind: 'block', category: 'blocks',
    color: '#8ED0F9', texture: 'plush', sound: 'cotton', dyeable: true,
    desc: '空色のやさしい建築ブロック',
  },
  lavender_plush: {
    id: 'lavender_plush', name: 'ラベンダー綿', icon: '🟪', kind: 'block', category: 'blocks',
    color: '#C7BAFA', texture: 'plush', sound: 'cotton', dyeable: true,
    desc: 'ラベンダー色のやさしい綿ブロック',
  },
  wood_plank: {
    id: 'wood_plank', name: '木の板', icon: '🟫', kind: 'block', category: 'blocks',
    color: '#DFB07E', texture: 'wood', sound: 'wood', dyeable: true,
    desc: '床や壁にぴったりな木の板ブロック',
  },
  soft_stone: {
    id: 'soft_stone', name: 'やわらか石', icon: '🩶', kind: 'block', category: 'blocks',
    color: '#C9C4DA', texture: 'stone', sound: 'stone', dyeable: true,
    desc: '角がまるくて温かい石ブロック',
  },
  cloud_block: {
    id: 'cloud_block', name: 'くもブロック', icon: '☁️', kind: 'block', category: 'blocks',
    color: '#FFFFFF', texture: 'cloud', sound: 'cotton', dyeable: true,
    desc: 'ふわふわ浮かぶ雲のブロック',
  },
  flower_block: {
    id: 'flower_block', name: 'おはなブロック', icon: '🌼', kind: 'block', category: 'blocks',
    color: '#B5E48C', texture: 'flower', sound: 'cotton', dyeable: false,
    desc: '小さな花がちりばめられた飾りブロック',
  },
  bridge_plank: {
    id: 'bridge_plank', name: 'くもの橋板', icon: '🌉', kind: 'block', category: 'blocks',
    color: '#B7DCF8', texture: 'bridge', sound: 'wood', dyeable: true,
    desc: '空島どうしをつなぐ丈夫でかわいい橋ブロック',
  },
  crystal_block: {
    id: 'crystal_block', name: '水晶ブロック', icon: '💠', kind: 'block', category: 'blocks',
    color: '#86ECFF', texture: 'crystal', sound: 'crystal', emissive: '#38B8E8', emissiveIntensity: 0.42, dyeable: true,
    desc: 'ほのかに光る半透明の水晶ブロック',
  },
  star_block: {
    id: 'star_block', name: '星光ブロック', icon: '🌟', kind: 'block', category: 'blocks',
    color: '#FFF0A8', texture: 'star', sound: 'crystal', emissive: '#FFD65A', emissiveIntensity: 0.55, dyeable: false,
    desc: '夜もやさしく照らす星あかりブロック',
  },
  farm_soil: {
    id: 'farm_soil', name: '畑の土', icon: '🌾', kind: 'block', category: 'blocks',
    color: '#C7966B', texture: 'farm', sound: 'cotton', dyeable: false,
    desc: '種を植えて作物を育てられるふかふかの土',
  },

  // === Sculpted Architectural Parts & Furniture (prop voxels) ===
  roof_block: {
    id: 'roof_block', name: 'もふもふ屋根', icon: '🏠', kind: 'prop', category: 'blocks',
    color: '#FFB7D1', sound: 'cotton', dyeable: true, isRoof: true,
    desc: '角がまるい三角屋根パーツ（Rキーで回転）',
  },
  stairs: {
    id: 'stairs', name: 'まるい階段', icon: '🪜', kind: 'prop', category: 'blocks',
    color: '#EFE3D5', sound: 'wood', dyeable: true,
    desc: 'のぼりやすい段差ブロック（Rキーで回転）',
  },
  fence: {
    id: 'fence', name: '木の柵', icon: '🚧', kind: 'prop', category: 'blocks',
    color: '#DFB07E', sound: 'wood', dyeable: true,
    desc: '庭や畑を囲むかわいい柵（Rキーで回転）',
  },
  window_block: {
    id: 'window_block', name: 'あたたかい窓', icon: '🪟', kind: 'prop', category: 'blocks',
    color: '#FFF2CC', sound: 'wood', dyeable: true,
    desc: 'ほのかに明かりが灯るアーチ窓（Rキーで回転）',
  },
  lantern: {
    id: 'lantern', name: 'あったかランプ', icon: '🏮', kind: 'prop', category: 'furniture',
    color: '#FFD270', sound: 'crystal', isLamp: true, dyeable: false,
    desc: 'おうちや道をやさしく照らすランプ',
  },
  bed: {
    id: 'bed', name: 'もふもふベッド', icon: '🛏️', kind: 'prop', category: 'furniture',
    color: '#FFC2D9', sound: 'cotton', dyeable: true,
    desc: 'ふわふわ布団のやさしいベッド',
  },
  table: {
    id: 'table', name: '木のテーブル', icon: '🪑', kind: 'prop', category: 'furniture',
    color: '#DFB07E', sound: 'wood', dyeable: true,
    desc: 'ティータイムにぴったりな丸いテーブル',
  },
  flowerpot: {
    id: 'flowerpot', name: '植木鉢', icon: '🪴', kind: 'prop', category: 'furniture',
    color: '#FF9EC7', sound: 'cotton', dyeable: true,
    desc: 'おうちを彩るかわいいお花入りの鉢',
  },
  chest: {
    id: 'chest', name: '収納箱', icon: '📦', kind: 'prop', category: 'furniture',
    color: '#D49E68', sound: 'wood', dyeable: false,
    desc: '大事な素材をしまっておける木の箱',
  },
  workbench: {
    id: 'workbench', name: '作業台', icon: '🔨', kind: 'prop', category: 'furniture',
    color: '#D8A36D', sound: 'wood', dyeable: false,
    desc: '近づくとクラフト画面を開ける作業台',
  },
};

export const PLACEABLE_KINDS = new Set(['block', 'prop']);

export const DEFAULT_HOTBAR = [
  'cream_plush',
  'pink_plush',
  'sky_plush',
  'wood_plank',
  'roof_block',
  'lantern',
  'bridge_plank',
  'axe',
  'pickaxe',
];

export const INITIAL_INVENTORY = {
  // Starter tools
  axe: 1,
  pickaxe: 1,
  watering_can: 1,
  dye_brush: 1,
  // Starter cozy supplies so player can immediately place a block within 2 minutes!
  cream_plush: 12,
  pink_plush: 8,
  sky_plush: 6,
  wood_plank: 8,
  roof_block: 6,
  lantern: 2,
  bridge_plank: 8,
  fence: 4,
  window_block: 2,
  // Starter materials & seeds
  wood: 6,
  cotton: 6,
  stone: 4,
  flower: 3,
  seed: 4,
};

// Crafting Recipes (素材 → 完成品, clearly shown with icon, have/need, and output count)
export const RECIPES = [
  // Building Blocks
  { id: 'r_cream_plush', category: 'blocks', out: 'cream_plush', count: 4, in: { cotton: 2 } },
  { id: 'r_pink_plush', category: 'blocks', out: 'pink_plush', count: 4, in: { cotton: 2, flower: 1 } },
  { id: 'r_sky_plush', category: 'blocks', out: 'sky_plush', count: 4, in: { cotton: 2, wood: 1 } },
  { id: 'r_lavender_plush', category: 'blocks', out: 'lavender_plush', count: 4, in: { cotton: 2, flower: 1 } },
  { id: 'r_wood_plank', category: 'blocks', out: 'wood_plank', count: 4, in: { wood: 2 } },
  { id: 'r_soft_stone', category: 'blocks', out: 'soft_stone', count: 4, in: { stone: 2 } },
  { id: 'r_cloud_block', category: 'blocks', out: 'cloud_block', count: 4, in: { cotton: 3 } },
  { id: 'r_flower_block', category: 'blocks', out: 'flower_block', count: 2, in: { cotton: 1, flower: 2 } },
  { id: 'r_roof_block', category: 'blocks', out: 'roof_block', count: 4, in: { wood: 2, cotton: 2 } },
  { id: 'r_stairs', category: 'blocks', out: 'stairs', count: 4, in: { wood: 2, stone: 1 } },
  { id: 'r_fence', category: 'blocks', out: 'fence', count: 4, in: { wood: 2 } },
  { id: 'r_window_block', category: 'blocks', out: 'window_block', count: 2, in: { wood: 2, crystal: 1 } },
  { id: 'r_bridge_plank', category: 'blocks', out: 'bridge_plank', count: 6, in: { wood: 2, cotton: 2 } },
  { id: 'r_crystal_block', category: 'blocks', out: 'crystal_block', count: 2, in: { crystal: 2, stone: 1 } },
  { id: 'r_star_block', category: 'blocks', out: 'star_block', count: 2, in: { star_shard: 1, crystal: 1 } },
  { id: 'r_farm_soil', category: 'blocks', out: 'farm_soil', count: 2, in: { wood: 1, flower: 1 } },

  // Furniture
  { id: 'r_lantern', category: 'furniture', out: 'lantern', count: 2, in: { wood: 1, cotton: 1 } },
  { id: 'r_bed', category: 'furniture', out: 'bed', count: 1, in: { wood: 2, cotton: 4 } },
  { id: 'r_table', category: 'furniture', out: 'table', count: 1, in: { wood: 3 } },
  { id: 'r_flowerpot', category: 'furniture', out: 'flowerpot', count: 2, in: { stone: 1, flower: 2 } },
  { id: 'r_chest', category: 'furniture', out: 'chest', count: 1, in: { wood: 4 } },
  { id: 'r_workbench', category: 'furniture', out: 'workbench', count: 1, in: { wood: 4, stone: 2 } },

  // Tools & Seeds
  { id: 'r_seed', category: 'tools', out: 'seed', count: 3, in: { flower: 1 } },
  { id: 'r_axe', category: 'tools', out: 'axe', count: 1, in: { wood: 2, stone: 1 } },
  { id: 'r_pickaxe', category: 'tools', out: 'pickaxe', count: 1, in: { wood: 2, stone: 2 } },
  { id: 'r_watering_can', category: 'tools', out: 'watering_can', count: 1, in: { stone: 2, crystal: 1 } },
  { id: 'r_dye_brush', category: 'tools', out: 'dye_brush', count: 1, in: { wood: 1, flower: 2, cotton: 1 } },
];

// 4 Floating Islands layout (world grid coordinates)
export const ISLANDS = [
  {
    id: 'village',
    name: 'はじまりの村',
    subtitle: '建築の拠点・作業台と畑',
    center: { x: 0, y: 0, z: 0 },
    radius: 11,
    spawn: { x: 0, y: 1, z: 6 },
    housePlot: { minX: -5, maxX: 0, minZ: -6, maxZ: -1, y: 1 },
  },
  {
    id: 'meadow',
    name: '花の草原',
    subtitle: '木材・綿・花・種が集まる穏やかな島',
    center: { x: 24, y: 0, z: -2 },
    radius: 8,
    spawn: { x: 18, y: 1, z: -2 },
  },
  {
    id: 'crystal',
    name: '水晶の洞窟',
    subtitle: '石と光る水晶を採掘できる探索エリア',
    center: { x: -24, y: 1, z: -8 },
    radius: 8,
    spawn: { x: -18, y: 2, z: -6 },
  },
  {
    id: 'star',
    name: '星の空島',
    subtitle: '雲と星の大樹が輝く特別な空島',
    center: { x: 8, y: 4, z: -26 },
    radius: 8,
    spawn: { x: 8, y: 5, z: -20 },
  },
];

// 4 Original Plush Residents (completely original silhouettes & gentle personalities)
export const RESIDENTS_DATA = [
  {
    id: 'mokku',
    name: 'モック',
    role: 'くまの大工',
    species: 'bear',
    island: 'village',
    home: { x: 2.5, y: 1.0, z: -0.5 },
    primaryColor: '#D6A474',
    accentColor: '#FFF3E2',
    outfitColor: '#73B8EC',
    greetings: [
      'やあ！ボクはくまの大工モック。もふもふの島へようこそ！',
      '左側の花で囲まれた場所が、キミのおうちエリアだよ。',
      'ブロックを手に取って、好きなように置いてみてね！',
    ],
  },
  {
    id: 'fuwari',
    name: 'フワリ',
    role: 'ひつじの園芸家',
    species: 'sheep',
    island: 'village',
    home: { x: 6.2, y: 1.0, z: 3.5 },
    primaryColor: '#FFF8F2',
    accentColor: '#FFD7E5',
    outfitColor: '#9EDB74',
    greetings: [
      'ふわぁ〜、こんにちは！ひつじの園芸家フワリです♪',
      '畑の土に「畑の種」を植えて、ジョウロで水をあげてみてね！',
      '「色かえブラシ」を使うと、ブロックや家具の色も変えられるよ。',
    ],
  },
  {
    id: 'piyo',
    name: 'ピヨ',
    role: 'ひよこの郵便係',
    species: 'chick',
    island: 'village',
    home: { x: -5.5, y: 1.0, z: 4.5 },
    primaryColor: '#FFE066',
    accentColor: '#FF9E57',
    outfitColor: '#BBAFE7',
    greetings: [
      'ピヨッ！ひよこの郵便係ピヨだよ！お手紙とお手伝いを届けるよ！',
      'おうちができたら、みんなに見せてあげてね♪',
      '困ったときはメニュー（Eキー／左手首）をのぞいてみてね！',
    ],
  },
  {
    id: 'konta',
    name: 'コンタ',
    role: 'きつねの探検家',
    species: 'fox',
    island: 'crystal',
    home: { x: -19.5, y: 2.0, z: -6.5 },
    primaryColor: '#F3B48A',
    accentColor: '#FFF7F0',
    outfitColor: '#7AE8FF',
    greetings: [
      'おっ、ここまで来たんだね！きつねの探検家コンタだよ。',
      '奥の洞窟で光っている水晶は、つるはしで採掘できるんだ！',
      '北の空に浮かぶ「星の空島」にも、橋をかけて行けるよ！',
    ],
  },
];

// Guided First-20-Minutes Story Quests
export const QUESTS = [
  {
    id: 'q1_meet',
    title: '① モックにあいさつしよう',
    desc: 'くまの大工「モック」に近づいて話しかけよう（クリック／トリガー）',
    target: 1,
    reward: { wood: 4, cotton: 4 },
    rewardText: '木材×4・綿×4',
  },
  {
    id: 'q2_craft',
    title: '② 素材を集めてクラフトしよう',
    desc: '木や綿を採集して、メニューまたは作業台でブロックを1回作ろう',
    target: 1,
    reward: { cream_plush: 6, roof_block: 4, lantern: 1 },
    rewardText: 'クリーム綿×6・屋根×4・ランプ×1',
  },
  {
    id: 'q3_house',
    title: '③ 小さなおうちを建てよう',
    desc: '壁や屋根のブロックを6個以上置いて、あったかランプを1個飾ろう',
    target: 7,
    reward: { bridge_plank: 14, bed: 1 },
    rewardText: 'くもの橋板×14・もふもふベッド×1',
  },
  {
    id: 'q4_meadow',
    title: '④ 橋をかけて「花の草原」へ',
    desc: '東の島へくもの橋をつないで渡り、花や綿を見つけよう',
    target: 1,
    reward: { seed: 4, flower: 4 },
    rewardText: '畑の種×4・花×4',
  },
  {
    id: 'q5_farm',
    title: '⑤ 畑で作物を育てよう',
    desc: '種を植えてジョウロで水をあげ、作物を1回収穫しよう',
    target: 1,
    reward: { bridge_plank: 12, flowerpot: 2 },
    rewardText: 'くもの橋板×12・植木鉢×2',
  },
  {
    id: 'q6_crystal',
    title: '⑥ 「水晶の洞窟」で水晶を採ろう',
    desc: '西の水晶の洞窟へ渡り、つるはしで水晶を3つ採掘しよう',
    target: 3,
    reward: { crystal_block: 4, bridge_plank: 14 },
    rewardText: '水晶ブロック×4・くもの橋板×14',
  },
  {
    id: 'q7_star',
    title: '⑦ 「星の空島」を見つけよう',
    desc: '北の高い空に浮かぶ星の空島へ到達し、星のかけらを見つけよう',
    target: 1,
    reward: { star_block: 6, star_shard: 4 },
    rewardText: '星光ブロック×6・星のかけら×4',
  },
];
