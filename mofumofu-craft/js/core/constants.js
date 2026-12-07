// js/core/constants.js — Palette, bilingual JA/EN item & block catalog, recipes,
// 7 floating sky islands, 9 original plush residents, and 9 guided quests.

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

export const BLOCK_SIZE = 1.0;
export const EYE_HEIGHT_STANDING = 1.55;
export const EYE_HEIGHT_SEATED_OFFSET = 0.35;
export const MAX_REACH = 9.0;
export const REMOVE_HOLD_SEC = 0.55;

export const DYE_COLORS = [
  { id: 'cream', name: 'クリーム', nameEn: 'Cream', hex: '#FFF6EB' },
  { id: 'pink', name: 'さくら', nameEn: 'Sakura', hex: '#FFC7DC' },
  { id: 'sky', name: 'そら色', nameEn: 'Sky Blue', hex: '#8ED0F9' },
  { id: 'lavender', name: 'ラベンダー', nameEn: 'Lavender', hex: '#C7BAFA' },
  { id: 'mint', name: 'ミント', nameEn: 'Mint', hex: '#B4F0D7' },
  { id: 'honey', name: 'はちみつ', nameEn: 'Honey', hex: '#FFE29E' },
];

export const ITEMS = {
  // === Tools ===
  axe: {
    id: 'axe', name: '木の斧', nameEn: 'Wood Axe', short: '木の斧', shortEn: 'Axe',
    icon: '🪓', kind: 'tool', category: 'tools', color: '#D9A978',
    desc: '木をやさしく切って木材を集めます', descEn: 'Gently chop sakura trees for warm wood',
  },
  pickaxe: {
    id: 'pickaxe', name: '石のつるはし', nameEn: 'Crystal Pick', short: 'つるはし', shortEn: 'Pickaxe',
    icon: '⛏️', kind: 'tool', category: 'tools', color: '#9EC5E8',
    desc: '岩や水晶を採掘します', descEn: 'Mine rounded stones and glowing crystals',
  },
  watering_can: {
    id: 'watering_can', name: 'ジョウロ', nameEn: 'Watering Can', short: 'ジョウロ', shortEn: 'Water',
    icon: '🚿', kind: 'tool', category: 'tools', color: '#73B8EC',
    desc: '畑の作物に水をあげて育てます', descEn: 'Water farm crops so they grow 3x faster',
  },
  dye_brush: {
    id: 'dye_brush', name: '色かえブラシ', nameEn: 'Dye Brush', short: '色ブラシ', shortEn: 'Dye',
    icon: '🖌️', kind: 'tool', category: 'tools', color: '#FFA8CF',
    desc: 'ブロックや家具の色をふわふわ塗り替えます', descEn: 'Recolor plush blocks and furniture in pastel hues',
  },

  // === Raw Materials ===
  wood: {
    id: 'wood', name: '木材', nameEn: 'Wood', icon: '🪵', kind: 'material', category: 'materials',
    color: '#D4A06A', desc: '島に生える木からとれるあたたかい木材', descEn: 'Warm timber gathered from sakura trees',
  },
  cotton: {
    id: 'cotton', name: '綿', nameEn: 'Fluffy Cotton', icon: '☁️', kind: 'material', category: 'materials',
    color: '#FFF9F4', desc: 'もふもふしたやわらかい綿', descEn: 'Cloud-soft cotton puffs for plush crafting',
  },
  stone: {
    id: 'stone', name: '石', nameEn: 'Soft Stone', icon: '🪨', kind: 'material', category: 'materials',
    color: '#BEB9CE', desc: '洞窟や崖からとれるまるい石', descEn: 'Smooth rounded stone from sky cliffs & caves',
  },
  flower: {
    id: 'flower', name: '花', nameEn: 'Blossom', icon: '🌸', kind: 'material', category: 'materials',
    color: '#FFB7D5', desc: '草原に咲くやさしい香りの花', descEn: 'Sweet pastel wildflowers from the meadows',
  },
  crystal: {
    id: 'crystal', name: '水晶', nameEn: 'Sky Crystal', icon: '💎', kind: 'material', category: 'materials',
    color: '#7AE8FF', desc: '洞窟で光るふしぎな水晶', descEn: 'Luminous cyan & pink crystal from Crystal Cave',
  },
  star_shard: {
    id: 'star_shard', name: '星のかけら', nameEn: 'Star Shard', icon: '⭐', kind: 'material', category: 'materials',
    color: '#FFE37A', desc: '星の空島でみつかる光のかけら', descEn: 'Radiant stardust shard from Star & Castle islands',
  },
  carrot: {
    id: 'carrot', name: 'にんじん', nameEn: 'Sweet Carrot', icon: '🥕', kind: 'material', category: 'materials',
    color: '#FF9E57', desc: '畑で育てた甘いにんじん', descEn: 'Plump sweet carrot grown on your sky farm',
  },
  seed: {
    id: 'seed', name: '畑の種', nameEn: 'Farm Seeds', short: '畑の種', shortEn: 'Seeds',
    icon: '🌱', kind: 'seed', category: 'materials', color: '#9EDB74',
    desc: '畑の土に植えてジョウロで育てよう', descEn: 'Plant in Farm Soil and water to harvest',
  },

  // === Solid Full-Cube Building Blocks ===
  grass: {
    id: 'grass', name: '芝生ブロック', nameEn: 'Plush Grass', short: '芝生', shortEn: 'Grass',
    icon: '🟩', kind: 'block', category: 'blocks', color: '#9EDB74', texture: 'grass', sound: 'cotton', dyeable: false,
    desc: 'もふもふの芝生とやわらかい土のブロック', descEn: 'Lush fluffy grass over warm peach fleece soil',
  },
  cream_plush: {
    id: 'cream_plush', name: 'クリーム綿', nameEn: 'Cream Plush', short: 'クリーム綿', shortEn: 'Cream',
    icon: '⬜', kind: 'block', category: 'blocks', color: '#FFF6EB', texture: 'plush', sound: 'cotton', dyeable: true,
    desc: 'ミルク色のふわふわ壁ブロック', descEn: 'Milk-white sherpa fleece wall block',
  },
  pink_plush: {
    id: 'pink_plush', name: 'さくら綿', nameEn: 'Sakura Plush', short: 'さくら綿', shortEn: 'Sakura',
    icon: '🩷', kind: 'block', category: 'blocks', color: '#FFC7DC', texture: 'plush_two_tone', sound: 'cotton', dyeable: true,
    desc: 'さくら色のぬいぐるみみたいなブロック', descEn: 'Two-tone pink & cream stuffed plush block',
  },
  sky_plush: {
    id: 'sky_plush', name: 'そら色綿', nameEn: 'Sky Plush', short: 'そら色綿', shortEn: 'Sky',
    icon: '🩵', kind: 'block', category: 'blocks', color: '#8ED0F9', texture: 'plush', sound: 'cotton', dyeable: true,
    desc: '空色のやさしい建築ブロック', descEn: 'Dreamy sky-blue fluffy building cube',
  },
  lavender_plush: {
    id: 'lavender_plush', name: 'ラベンダー綿', nameEn: 'Lavender Plush', short: 'ラベンダー', shortEn: 'Lavender',
    icon: '🟪', kind: 'block', category: 'blocks', color: '#C7BAFA', texture: 'plush', sound: 'cotton', dyeable: true,
    desc: 'ラベンダー色のやさしい綿ブロック', descEn: 'Cozy lavender fleece cushion block',
  },
  wood_plank: {
    id: 'wood_plank', name: '木の板', nameEn: 'Honey Wood', short: '木の板', shortEn: 'Wood',
    icon: '🟫', kind: 'block', category: 'blocks', color: '#DFB07E', texture: 'wood', sound: 'wood', dyeable: true,
    desc: '床や壁にぴったりな木の板ブロック', descEn: 'Warm hand-carved honey timber planks',
  },
  soft_stone: {
    id: 'soft_stone', name: 'やわらか石', nameEn: 'Pastel Stone', short: 'やわらか石', shortEn: 'Stone',
    icon: '🩶', kind: 'block', category: 'blocks', color: '#C9C4DA', texture: 'stone', sound: 'stone', dyeable: true,
    desc: '角がまるくて温かい石ブロック', descEn: 'Rounded lavender-gray pastel cobble',
  },
  cloud_block: {
    id: 'cloud_block', name: 'くもブロック', nameEn: 'Cloud Puff', short: 'くも', shortEn: 'Cloud',
    icon: '☁️', kind: 'block', category: 'blocks', color: '#FFFFFF', texture: 'cloud', sound: 'cotton', dyeable: true,
    desc: 'ふわふわ浮かぶ雲のブロック', descEn: 'Billowing pure white cloud block',
  },
  flower_block: {
    id: 'flower_block', name: 'おはなブロック', nameEn: 'Daisy Turf', short: 'おはな', shortEn: 'Daisy',
    icon: '🌼', kind: 'block', category: 'blocks', color: '#B5E48C', texture: 'flower', sound: 'cotton', dyeable: false,
    desc: '小さな花がちりばめられた飾りブロック', descEn: 'Meadow grass speckled with pastel daisies',
  },
  bridge_plank: {
    id: 'bridge_plank', name: 'くもの橋板', nameEn: 'Cloud Bridge', short: 'くも橋', shortEn: 'Bridge',
    icon: '🌉', kind: 'block', category: 'blocks', color: '#B7DCF8', texture: 'bridge', sound: 'wood', dyeable: true,
    desc: '空島どうしをつなぐ丈夫でかわいい橋ブロック', descEn: 'Pastel sky & cream woven sky-bridge block',
  },
  crystal_block: {
    id: 'crystal_block', name: '水晶ブロック', nameEn: 'Crystal Cube', short: '水晶', shortEn: 'Crystal',
    icon: '💠', kind: 'block', category: 'blocks', color: '#86ECFF', texture: 'crystal', sound: 'crystal',
    emissive: '#38B8E8', emissiveIntensity: 0.48, dyeable: true,
    desc: 'ほのかに光る半透明の水晶ブロック', descEn: 'Translucent glowing sky crystal cube',
  },
  star_block: {
    id: 'star_block', name: '星光ブロック', nameEn: 'Starlight Cube', short: '星光', shortEn: 'Starlight',
    icon: '🌟', kind: 'block', category: 'blocks', color: '#FFF0A8', texture: 'star', sound: 'crystal',
    emissive: '#FFD65A', emissiveIntensity: 0.62, dyeable: false,
    desc: '夜もやさしく照らす星あかりブロック', descEn: 'Golden star-emblem block that glows at night',
  },
  farm_soil: {
    id: 'farm_soil', name: '畑の土', nameEn: 'Farm Soil', short: '畑の土', shortEn: 'Soil',
    icon: '🌾', kind: 'block', category: 'blocks', color: '#C7966B', texture: 'farm', sound: 'cotton', dyeable: false,
    desc: '種を植えて作物を育てられるふかふかの土', descEn: 'Soft tilled garden soil ready for seeds',
  },

  // === Sculpted Architectural Parts & Furniture ===
  roof_block: {
    id: 'roof_block', name: 'もふもふ屋根', nameEn: 'Plush Roof', short: 'もふ屋根', shortEn: 'Roof',
    icon: '🏠', kind: 'prop', category: 'blocks', color: '#FFB7D1', sound: 'cotton', dyeable: true, isRoof: true,
    desc: '角がまるい三角屋根パーツ（Rキーで回転）', descEn: 'Rounded pitched plush roof tile (Press R to rotate)',
  },
  stairs: {
    id: 'stairs', name: 'まるい階段', nameEn: 'Soft Stairs', short: '階段', shortEn: 'Stairs',
    icon: '🪜', kind: 'prop', category: 'blocks', color: '#EFE3D5', sound: 'wood', dyeable: true,
    desc: 'のぼりやすい段差ブロック（Rキーで回転）', descEn: 'Gentle rounded steps (Press R to rotate)',
  },
  fence: {
    id: 'fence', name: '木の柵', nameEn: 'Wood Fence', short: '木の柵', shortEn: 'Fence',
    icon: '🚧', kind: 'prop', category: 'blocks', color: '#DFB07E', sound: 'wood', dyeable: true,
    desc: '庭や畑を囲むかわいい柵（Rキーで回転）', descEn: 'Cozy wooden garden fence (Press R to rotate)',
  },
  window_block: {
    id: 'window_block', name: 'あたたかい窓', nameEn: 'Warm Window', short: '窓', shortEn: 'Window',
    icon: '🪟', kind: 'prop', category: 'blocks', color: '#FFF2CC', sound: 'wood', dyeable: true,
    desc: 'ほのかに明かりが灯るアーチ窓（Rキーで回転）', descEn: 'Glowing framed window (Press R to rotate)',
  },
  lantern: {
    id: 'lantern', name: 'あったかランプ', nameEn: 'Cozy Lantern', short: 'ランプ', shortEn: 'Lantern',
    icon: '🏮', kind: 'prop', category: 'furniture', color: '#FFD270', sound: 'crystal', isLamp: true, dyeable: false,
    desc: 'おうちや道をやさしく照らすランプ', descEn: 'Warm glowing lamp for homes and sky paths',
  },
  bed: {
    id: 'bed', name: 'もふもふベッド', nameEn: 'Fluffy Bed', short: 'ベッド', shortEn: 'Bed',
    icon: '🛏️', kind: 'prop', category: 'furniture', color: '#FFC2D9', sound: 'cotton', dyeable: true,
    desc: 'ふわふわ布団のやさしいベッド', descEn: 'Cloud-soft quilted pastel bed',
  },
  table: {
    id: 'table', name: '木のテーブル', nameEn: 'Round Table', short: 'テーブル', shortEn: 'Table',
    icon: '🪑', kind: 'prop', category: 'furniture', color: '#DFB07E', sound: 'wood', dyeable: true,
    desc: 'ティータイムにぴったりな丸いテーブル', descEn: 'Cozy round wooden table for tea time',
  },
  flowerpot: {
    id: 'flowerpot', name: '植木鉢', nameEn: 'Flower Pot', short: '植木鉢', shortEn: 'Pot',
    icon: '🪴', kind: 'prop', category: 'furniture', color: '#FF9EC7', sound: 'cotton', dyeable: true,
    desc: 'おうちを彩るかわいいお花入りの鉢', descEn: 'Terracotta pot with a blooming pastel flower',
  },
  chest: {
    id: 'chest', name: '収納箱', nameEn: 'Storage Chest', short: '収納箱', shortEn: 'Chest',
    icon: '📦', kind: 'prop', category: 'furniture', color: '#D49E68', sound: 'wood', dyeable: false,
    desc: '大事な素材をしまっておける木の箱', descEn: 'Warm wooden treasure & supply chest',
  },
  workbench: {
    id: 'workbench', name: '作業台', nameEn: 'Workbench', short: '作業台', shortEn: 'Bench',
    icon: '🔨', kind: 'prop', category: 'furniture', color: '#D8A36D', sound: 'wood', dyeable: false,
    desc: '近づくとクラフト画面を開ける作業台', descEn: 'Click to open the crafting recipe screen',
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
  axe: 1,
  pickaxe: 1,
  watering_can: 1,
  dye_brush: 1,
  cream_plush: 12,
  pink_plush: 8,
  sky_plush: 6,
  wood_plank: 8,
  roof_block: 6,
  lantern: 2,
  bridge_plank: 8,
  fence: 4,
  window_block: 2,
  wood: 6,
  cotton: 6,
  stone: 4,
  flower: 3,
  seed: 4,
};

export const RECIPES = [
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
  { id: 'r_lantern', category: 'furniture', out: 'lantern', count: 2, in: { wood: 1, cotton: 1 } },
  { id: 'r_bed', category: 'furniture', out: 'bed', count: 1, in: { wood: 2, cotton: 4 } },
  { id: 'r_table', category: 'furniture', out: 'table', count: 1, in: { wood: 3 } },
  { id: 'r_flowerpot', category: 'furniture', out: 'flowerpot', count: 2, in: { stone: 1, flower: 2 } },
  { id: 'r_chest', category: 'furniture', out: 'chest', count: 1, in: { wood: 4 } },
  { id: 'r_workbench', category: 'furniture', out: 'workbench', count: 1, in: { wood: 4, stone: 2 } },
  { id: 'r_seed', category: 'tools', out: 'seed', count: 3, in: { flower: 1 } },
  { id: 'r_axe', category: 'tools', out: 'axe', count: 1, in: { wood: 2, stone: 1 } },
  { id: 'r_pickaxe', category: 'tools', out: 'pickaxe', count: 1, in: { wood: 2, stone: 2 } },
  { id: 'r_watering_can', category: 'tools', out: 'watering_can', count: 1, in: { stone: 2, crystal: 1 } },
  { id: 'r_dye_brush', category: 'tools', out: 'dye_brush', count: 1, in: { wood: 1, flower: 2, cotton: 1 } },
];

// 7 Playable Floating Sky Islands!
export const ISLANDS = [
  {
    id: 'village',
    name: 'はじまりの村', nameEn: 'Starter Village',
    subtitle: '建築の拠点・作業台と畑', subtitleEn: 'Cozy hub with workbench, cottages & farm',
    center: { x: 0, y: 0, z: 0 },
    radius: 11,
    spawn: { x: 0, y: 1, z: 6 },
    housePlot: { minX: -5, maxX: 0, minZ: -6, maxZ: -1, y: 1 },
  },
  {
    id: 'meadow',
    name: '花の草原', nameEn: 'Flower Meadow',
    subtitle: '木材・綿・花・種が集まる穏やかな島', subtitleEn: 'Sakura trees, fluffy cotton & wildflower hills',
    center: { x: 24, y: 0, z: -2 },
    radius: 8,
    spawn: { x: 18, y: 1, z: -2 },
  },
  {
    id: 'crystal',
    name: '水晶の洞窟', nameEn: 'Crystal Cave',
    subtitle: '石と光る水晶を採掘できる探索エリア', subtitleEn: 'Bright crystal grotto with cyan & pink gems',
    center: { x: -24, y: 1, z: -8 },
    radius: 8,
    spawn: { x: -18, y: 2, z: -6 },
  },
  {
    id: 'star',
    name: '星の空島', nameEn: 'Star Sky Island',
    subtitle: '雲と星の大樹が輝く特別な空島', subtitleEn: 'Giant Cloud-Star Tree & golden stardust',
    center: { x: 8, y: 4, z: -26 },
    radius: 8,
    spawn: { x: 8, y: 5, z: -20 },
  },
  {
    id: 'windmill',
    name: '風車の丘', nameEn: 'Windmill Hill',
    subtitle: '大きな風車と段々畑が広がる風の島', subtitleEn: 'Breezy terraced farms & grand twin windmill',
    center: { x: -18, y: 2, z: 18 },
    radius: 8,
    spawn: { x: -14, y: 3, z: 14 },
  },
  {
    id: 'rainbow',
    name: '虹の滝の島', nameEn: 'Rainbow Falls',
    subtitle: '二段の滝と水晶の池がきらめく癒やしの島', subtitleEn: 'Double turquoise waterfalls & lakeside pavilion',
    center: { x: 20, y: 2, z: 18 },
    radius: 8,
    spawn: { x: 16, y: 3, z: 14 },
  },
  {
    id: 'castle',
    name: '雲のお城の島', nameEn: 'Cloud Castle Island',
    subtitle: '空のてっぺんに佇むパステルのお城', subtitleEn: 'Walkable pastel fairy castle high in the clouds',
    center: { x: -14, y: 6, z: -28 },
    radius: 9,
    spawn: { x: -14, y: 7, z: -21 },
  },
];

// 9 Original Plush Residents across all 7 islands!
export const RESIDENTS_DATA = [
  {
    id: 'mokku',
    name: 'モック', nameEn: 'Mokku',
    role: 'くまの大工', roleEn: 'Bear Carpenter',
    species: 'bear', island: 'village',
    home: { x: 2.5, y: 1.0, z: -0.5 },
    primaryColor: '#D6A474', accentColor: '#FFF3E2', outfitColor: '#73B8EC',
    greetings: [
      'やあ！ボクはくまの大工モック。もふもふの島へようこそ！',
      '左側の花で囲まれた場所が、キミのおうちエリアだよ。',
      'ブロックを手に取って、好きなように置いてみてね！',
    ],
    greetingsEn: [
      'Hi! I am Mokku the Bear Carpenter. Welcome to our fluffy sky island!',
      'The flower-framed spot on the left is your very own home plot.',
      'Grab a plush block and start building anything you imagine!',
    ],
  },
  {
    id: 'fuwari',
    name: 'フワリ', nameEn: 'Fuwari',
    role: 'ひつじの園芸家', roleEn: 'Sheep Gardener',
    species: 'sheep', island: 'village',
    home: { x: 6.2, y: 1.0, z: 3.5 },
    primaryColor: '#FFF8F2', accentColor: '#FFD7E5', outfitColor: '#9EDB74',
    greetings: [
      'ふわぁ〜、こんにちは！ひつじの園芸家フワリです♪',
      '畑の土に「畑の種」を植えて、ジョウロで水をあげてみてね！',
      '「色かえブラシ」を使うと、ブロックや家具の色も変えられるよ。',
    ],
    greetingsEn: [
      'Fluffy hello! I am Fuwari the Sheep Gardener!',
      'Plant seeds in the soft farm soil and sprinkle them with your Watering Can!',
      'Try the Dye Brush to paint your blocks and furniture in pastel shades!',
    ],
  },
  {
    id: 'piyo',
    name: 'ピヨ', nameEn: 'Piyo',
    role: 'ひよこの郵便係', roleEn: 'Chick Mail Carrier',
    species: 'chick', island: 'village',
    home: { x: -4.2, y: 1.0, z: 5.2 },
    primaryColor: '#FFE066', accentColor: '#FF9E57', outfitColor: '#BBAFE7',
    greetings: [
      'ピヨッ！ひよこの郵便係ピヨだよ！お手紙とお手伝いを届けるよ！',
      'おうちができたら、みんなに見せてあげてね♪',
      '7つの島ぜんぶに素敵な仲間がいるよ！探検してみよう！',
    ],
    greetingsEn: [
      'Peep! I am Piyo the Mail Carrier! Delivering cozy letters across the clouds!',
      'Show everyone once you build your first little house!',
      'All 7 floating islands have friendly neighbors waiting to meet you!',
    ],
  },
  {
    id: 'mimi',
    name: 'ミミ', nameEn: 'Mimi',
    role: 'うさぎのパン職人', roleEn: 'Bunny Baker',
    species: 'bunny', island: 'village',
    home: { x: -2.0, y: 1.0, z: 2.2 },
    primaryColor: '#FFF9F7', accentColor: '#FFD1E4', outfitColor: '#FFA8CC',
    greetings: [
      'わぁ、こんにちは！ふわふわうさぎのミミだよ♪',
      'さくら綿ブロックとクリーム綿を並べると、お菓子のおうちみたいになるの！',
      'いつでもなでてくれたら嬉しいな♪',
    ],
    greetingsEn: [
      'Hello there! I am Mimi the Fluffy Bunny Baker!',
      'Mixing Sakura Plush and Cream Plush makes houses look like pastel cake!',
      'Give me a gentle pat anytime you pass by!',
    ],
  },
  {
    id: 'konta',
    name: 'コンタ', nameEn: 'Konta',
    role: 'きつねの探検家', roleEn: 'Fox Explorer',
    species: 'fox', island: 'crystal',
    home: { x: -19.5, y: 2.0, z: -6.5 },
    primaryColor: '#F3B48A', accentColor: '#FFF7F0', outfitColor: '#7AE8FF',
    greetings: [
      'おっ、ここまで来たんだね！きつねの探検家コンタだよ。',
      '奥の洞窟で光っている水晶は、つるはしで採掘できるんだ！',
      '北の「星の空島」や「雲のお城の島」にも橋をかけて行けるよ！',
    ],
    greetingsEn: [
      'Hey, you made it! I am Konta the Fox Explorer!',
      'Use your pickaxe to mine the glowing cyan & pink crystals in this grotto!',
      'From here you can also explore Star Sky Island and Cloud Castle!',
    ],
  },
  {
    id: 'moko',
    name: 'モコ', nameEn: 'Moko',
    role: 'アルパカの仕立て屋', roleEn: 'Alpaca Tailor',
    species: 'alpaca', island: 'meadow',
    home: { x: 22.5, y: 1.0, z: -1.5 },
    primaryColor: '#F8F0FF', accentColor: '#FFD2E6', outfitColor: '#BBAFE7',
    greetings: [
      'もこもこ〜♪ アルパカの仕立て屋モコです！',
      '花の草原は綿とお花がいっぱい。カラフルなブロックをたくさん作れるよ！',
      '南の「虹の滝の島」もすっごくきれいだから寄ってみてね。',
    ],
    greetingsEn: [
      'Fluffy greetings! I am Moko the Alpaca Tailor!',
      'Flower Meadow is bursting with cotton and blossoms for colorful crafting!',
      'Rainbow Falls Island to the south is breathtaking — do visit!',
    ],
  },
  {
    id: 'popo',
    name: 'ポポ', nameEn: 'Popo',
    role: 'ふくろうの星読み', roleEn: 'Owl Stargazer',
    species: 'owl', island: 'star',
    home: { x: 6.8, y: 5.0, z: -23.5 },
    primaryColor: '#D6CCF2', accentColor: '#FFF8EB', outfitColor: '#FFE072',
    greetings: [
      'ホーホッ♪ ふくろうの星読みポポじゃよ。星の空島へようこそ。',
      'Tキーかメニューで「星の夜」にすると、大樹の星がまばゆく光るぞい！',
      '星のかけらで「星光ブロック」をクラフトしてみるがよい♪',
    ],
    greetingsEn: [
      'Hoo-hoo! I am Popo the Owl Stargazer. Welcome to Star Sky Island!',
      'Press T or switch to Starlight Night to see the Cloud-Star Tree shimmer!',
      'Craft Starlight Cubes with Star Shards to light up your sky village!',
    ],
  },
  {
    id: 'chai',
    name: 'チャイ', nameEn: 'Chai',
    role: 'こいぬの風車番', roleEn: 'Puppy Miller',
    species: 'puppy', island: 'windmill',
    home: { x: -16.5, y: 3.0, z: 16.5 },
    primaryColor: '#E8BE96', accentColor: '#FFF8F0', outfitColor: '#73B8EC',
    greetings: [
      'ワンッ！風車の丘のチャイだよ！ここの風は最高にきもちいいんだ！',
      '段々畑のにんじんもすくすく育ってるよ！いっしょに育てよう！',
      '大きな風車がまわるのを見ていると、なんだかほっとするね♪',
    ],
    greetingsEn: [
      'Woof! I am Chai, keeper of Windmill Hill! Feel this soft sky breeze!',
      'Our terraced carrot gardens love the sunshine here — farm with me!',
      'Watching the big pastel windmill turn makes every day peaceful!',
    ],
  },
  {
    id: 'luna',
    name: 'ルナ', nameEn: 'Luna',
    role: 'ねこのお城ガイド', roleEn: 'Cat Castle Guide',
    species: 'cat', island: 'castle',
    home: { x: -14.0, y: 7.0, z: -24.5 },
    primaryColor: '#FFF8FC', accentColor: '#FFC4DE', outfitColor: '#8ED0F9',
    greetings: [
      'にゃ〜ん♪ 雲のお城の案内役ルナよ。空のてっぺんへようこそ！',
      'お城の中庭からぜんぶの浮遊島が見渡せるの。記念写真にぴったりよ♪',
      'お城のまわりにもキミだけの塔や庭園を増築してみてね！',
    ],
    greetingsEn: [
      'Meow~ I am Luna, guide of Cloud Castle! Welcome to the top of the sky!',
      'From this courtyard you can gaze over all 7 floating islands — perfect for photos!',
      'Feel free to build your own royal garden or pastel towers right here!',
    ],
  },
];

// 9 Guided Quests (First 20 Minutes + 7-Island Exploration)
export const QUESTS = [
  {
    id: 'q1_meet',
    title: '① モックにあいさつしよう', titleEn: '1. Say Hello to Mokku',
    desc: 'くまの大工「モック」に近づいて話しかけよう（クリック／トリガー）',
    descEn: 'Walk up to Mokku the Bear Carpenter and click/trigger to say hi',
    target: 1,
    reward: { wood: 4, cotton: 4 },
    rewardText: '木材×4・綿×4', rewardTextEn: 'Wood ×4, Cotton ×4',
  },
  {
    id: 'q2_craft',
    title: '② 素材を集めてクラフトしよう', titleEn: '2. Gather & Craft a Block',
    desc: 'メニューまたは作業台でブロックを1回作ろう',
    descEn: 'Open the Menu (E) or Workbench and craft any block once',
    target: 1,
    reward: { cream_plush: 6, roof_block: 4, lantern: 1 },
    rewardText: 'クリーム綿×6・屋根×4・ランプ×1', rewardTextEn: 'Cream Plush ×6, Roof ×4, Lantern ×1',
  },
  {
    id: 'q3_house',
    title: '③ 小さなおうちを建てよう', titleEn: '3. Build Your Cozy House',
    desc: '壁や屋根のブロックを6個以上置いて、あったかランプを1個飾ろう',
    descEn: 'Place at least 6 building blocks and hang 1 Cozy Lantern',
    target: 7,
    reward: { bridge_plank: 14, bed: 1 },
    rewardText: 'くもの橋板×14・もふもふベッド×1', rewardTextEn: 'Cloud Bridge ×14, Fluffy Bed ×1',
  },
  {
    id: 'q4_meadow',
    title: '④ 橋をかけて「花の草原」へ', titleEn: '4. Cross to Flower Meadow',
    desc: '東の島へくもの橋をつないで渡り、モコに会おう',
    descEn: 'Bridge or visit Flower Meadow to the east and meet Moko',
    target: 1,
    reward: { seed: 4, flower: 4 },
    rewardText: '畑の種×4・花×4', rewardTextEn: 'Seeds ×4, Blossoms ×4',
  },
  {
    id: 'q5_farm',
    title: '⑤ 畑で作物を育てよう', titleEn: '5. Grow & Harvest a Crop',
    desc: '種を植えてジョウロで水をあげ、作物を1回収穫しよう',
    descEn: 'Plant seeds in farm soil, water them, and harvest 1 ripe crop',
    target: 1,
    reward: { bridge_plank: 12, flowerpot: 2 },
    rewardText: 'くもの橋板×12・植木鉢×2', rewardTextEn: 'Cloud Bridge ×12, Flower Pot ×2',
  },
  {
    id: 'q6_crystal',
    title: '⑥ 「水晶の洞窟」で水晶を採ろう', titleEn: '6. Mine Sky Crystals',
    desc: '西の水晶の洞窟へ渡り、つるはしで水晶を3つ採掘しよう',
    descEn: 'Visit Crystal Cave to the west and mine 3 glowing crystals',
    target: 3,
    reward: { crystal_block: 4, bridge_plank: 14 },
    rewardText: '水晶ブロック×4・くもの橋板×14', rewardTextEn: 'Crystal Cube ×4, Cloud Bridge ×14',
  },
  {
    id: 'q7_star',
    title: '⑦ 「星の空島」を見つけよう', titleEn: '7. Reach Star Sky Island',
    desc: '北の星の空島へ到達し、雲と星の大樹とポポに出会おう',
    descEn: 'Reach Star Sky Island to the north and find the Cloud-Star Tree',
    target: 1,
    reward: { star_block: 6, star_shard: 4 },
    rewardText: '星光ブロック×6・星のかけら×4', rewardTextEn: 'Starlight Cube ×6, Star Shard ×4',
  },
  {
    id: 'q8_hills',
    title: '⑧ 「風車の丘」か「虹の滝の島」へ', titleEn: '8. Visit Windmill Hill or Rainbow Falls',
    desc: '南に広がる新しい2つの空島を探索しよう',
    descEn: 'Explore the new breezy Windmill Hill or Rainbow Falls to the south',
    target: 1,
    reward: { pink_plush: 8, sky_plush: 8 },
    rewardText: 'さくら綿×8・そら色綿×8', rewardTextEn: 'Sakura Plush ×8, Sky Plush ×8',
  },
  {
    id: 'q9_castle',
    title: '⑨ 「雲のお城の島」へ到達しよう', titleEn: '9. Discover Cloud Castle Island',
    desc: '空のてっぺんに佇む雲のお城を訪れ、ルナに会おう',
    descEn: 'Ascend to Cloud Castle Island and greet Luna the Cat Guide',
    target: 1,
    reward: { star_block: 8, crystal_block: 8, lantern: 4 },
    rewardText: '星光ブロック×8・水晶×8・ランプ×4', rewardTextEn: 'Starlight ×8, Crystal ×8, Lantern ×4',
  },
];
