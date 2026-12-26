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
  house_blueprint: {
    id: 'house_blueprint', name: 'おうちの設計図', nameEn: 'House Blueprint', short: '設計図', shortEn: 'Blueprint',
    icon: '📜', kind: 'blueprint', category: 'tools', color: '#78C8FF',
    desc: '平らな地面にしいて、ガイド通りに自分の手でかわいいおうちを建てよう！',
    descEn: 'Lay this blueprint on flat ground and hand-build your cozy 3×3 house step by step!',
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
  meadow_nectar: {
    id: 'meadow_nectar', name: '花のみつ', nameEn: 'Meadow Nectar', icon: '🍯', kind: 'material', category: 'materials',
    color: '#FFE072', desc: '花の草原の大きな花から採れる甘いみつ', descEn: 'Sweet golden nectar gathered from Flower Meadow blooms',
  },
  peach_fruit: {
    id: 'peach_fruit', name: 'ももの実', nameEn: 'Sky Peach', icon: '🍑', kind: 'material', category: 'materials',
    color: '#FFB49A', desc: 'もも色果樹園の木になる甘くふわふわな実', descEn: 'Juicy pastel peach harvested from Peach Orchard trees',
  },
  wind_feather: {
    id: 'wind_feather', name: 'そよかぜの羽', nameEn: 'Breeze Feather', icon: '🪶', kind: 'material', category: 'materials',
    color: '#A2E2FF', desc: '風車の丘や気球の空港に舞う空の羽根', descEn: 'Silky sky feather found on Windmill Hill & Balloon Harbor',
  },
  yuzu_drop: {
    id: 'yuzu_drop', name: 'ゆずのしずく', nameEn: 'Yuzu Dew', icon: '🍊', kind: 'material', category: 'materials',
    color: '#FFD95A', desc: '虹の滝やふわふわ温泉島で採れる爽やかな香り玉', descEn: 'Fragrant golden yuzu dew from Rainbow Falls & Cloud Springs',
  },
  melody_gem: {
    id: 'melody_gem', name: '音色クリスタル', nameEn: 'Melody Gem', icon: '🎵', kind: 'material', category: 'materials',
    color: '#D2B4FF', desc: 'オルゴール音楽島や時計島で響く不思議な宝石', descEn: 'Musical pastel gem mined on Music Box & Clockwork Isles',
  },
  sugar_berry: {
    id: 'sugar_berry', name: 'シュガーベリー', nameEn: 'Sugar Berry', icon: '🍓', kind: 'material', category: 'materials',
    color: '#FF9EC4', desc: 'スイーツお菓子の島に実る甘酸っぱいベリー', descEn: 'Sweet frosted berry picked on Sweet Pastry Isle',
  },
  cloud_scroll: {
    id: 'cloud_scroll', name: '雲の羊皮紙', nameEn: 'Cloud Parchment', icon: '📖', kind: 'material', category: 'materials',
    color: '#FFF2D6', desc: '雲のとしょかん島の木から採れる星図の紙', descEn: 'Soft starry parchment gathered on Cloud Library Isle',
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
  peach_plush: {
    id: 'peach_plush', name: 'もも綿', nameEn: 'Peach Plush', short: 'もも綿', shortEn: 'Peach',
    icon: '🍑', kind: 'block', category: 'blocks', color: '#FFD2B8', texture: 'plush', sound: 'cotton', dyeable: true,
    desc: 'もも色果樹園のふんわりピーチ綿ブロック', descEn: 'Warm peach-blossom sherpa plush block',
  },
  mint_plush: {
    id: 'mint_plush', name: 'ミント綿', nameEn: 'Mint Plush', short: 'ミント綿', shortEn: 'Mint',
    icon: '🌿', kind: 'block', category: 'blocks', color: '#B4F0D7', texture: 'plush', sound: 'cotton', dyeable: true,
    desc: '虹の滝で染めたさわやかミント綿ブロック', descEn: 'Fresh pastel mint fluffy plush cube',
  },
  macaron_block: {
    id: 'macaron_block', name: 'マカロン綿', nameEn: 'Macaron Plush', short: 'マカロン', shortEn: 'Macaron',
    icon: '🧁', kind: 'block', category: 'blocks', color: '#FFE0B8', texture: 'plush_two_tone', sound: 'cotton', dyeable: true,
    desc: 'お菓子の島みたいな甘い2トーンブロック', descEn: 'Sweet pastel bakery-style two-tone plush block',
  },
  spring_tile: {
    id: 'spring_tile', name: '温泉タイル', nameEn: 'Spring Tile', short: '温泉タイル', shortEn: 'Spa Tile',
    icon: '♨️', kind: 'block', category: 'blocks', color: '#9CEEFF', texture: 'crystal', sound: 'stone', dyeable: true,
    desc: 'ふわふわ温泉島のあったか水色タイル', descEn: 'Warm turquoise cloud-spring spa tile',
  },
  music_box: {
    id: 'music_box', name: 'オルゴール', nameEn: 'Music Box', short: 'オルゴール', shortEn: 'MusicBox',
    icon: '🎵', kind: 'prop', category: 'furniture', color: '#FFC7DC', sound: 'wood', dyeable: true,
    desc: 'かわいい音色がひびきそうな木製オルゴール', descEn: 'Pastel wooden music box crafted on Music Box Isle',
  },
  toy_clock: {
    id: 'toy_clock', name: 'おもちゃ時計', nameEn: 'Toy Clock', short: '時計', shortEn: 'Clock',
    icon: '⏰', kind: 'prop', category: 'furniture', color: '#FFE29E', sound: 'wood', dyeable: true,
    desc: '歯車がかわいいパステルのおもちゃ時計', descEn: 'Cozy pastel wooden toy clock with golden hands',
  },
  plush_sofa: {
    id: 'plush_sofa', name: 'もふソファ', nameEn: 'Plush Sofa', short: 'ソファ', shortEn: 'Sofa',
    icon: '🛋️', kind: 'prop', category: 'furniture', color: '#FFC7DC', sound: 'cotton', dyeable: true,
    desc: 'みんなでくつろげるふわふわクッションソファ', descEn: 'Squishy pastel cloud-plush sofa',
  },
  bookshelf: {
    id: 'bookshelf', name: '雲のほん棚', nameEn: 'Cloud Bookshelf', short: 'ほん棚', shortEn: 'Bookshelf',
    icon: '📚', kind: 'prop', category: 'furniture', color: '#D9A978', sound: 'wood', dyeable: true,
    desc: 'パステル絵本がいっぱい並んだほん棚', descEn: 'Cozy wooden shelf filled with pastel storybooks',
  },
  star_arch: {
    id: 'star_arch', name: '星のアーチ', nameEn: 'Starlight Arch', short: '星アーチ', shortEn: 'StarArch',
    icon: '🌟', kind: 'prop', category: 'furniture', color: '#FFE37A', sound: 'crystal', dyeable: true,
    desc: 'お祭り広場を彩るきらきら光る星のアーチ', descEn: 'Glowing golden starlight archway for festivals',
  },
  royal_throne: {
    id: 'royal_throne', name: 'おうさまチェア', nameEn: 'Royal Plush Chair', short: 'おうさま椅子', shortEn: 'Throne',
    icon: '👑', kind: 'prop', category: 'furniture', color: '#C7BAFA', sound: 'cotton', dyeable: true,
    desc: '雲のお城の主役に贈られるふわふわ玉座', descEn: 'Royal pastel velvet plush throne from Cloud Castle',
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
  { id: 'r_sky_plush', category: 'blocks', out: 'sky_plush', count: 4, in: { wind_feather: 2, cotton: 2 } },
  { id: 'r_lavender_plush', category: 'blocks', out: 'lavender_plush', count: 4, in: { cotton: 2, flower: 1 } },
  { id: 'r_peach_plush', category: 'blocks', out: 'peach_plush', count: 4, in: { peach_fruit: 2, cotton: 2 } },
  { id: 'r_mint_plush', category: 'blocks', out: 'mint_plush', count: 4, in: { yuzu_drop: 2, cotton: 2 } },
  { id: 'r_macaron_block', category: 'blocks', out: 'macaron_block', count: 4, in: { sugar_berry: 2, cotton: 2 } },
  { id: 'r_spring_tile', category: 'blocks', out: 'spring_tile', count: 4, in: { yuzu_drop: 2, crystal: 1, stone: 1 } },
  { id: 'r_wood_plank', category: 'blocks', out: 'wood_plank', count: 4, in: { wood: 2 } },
  { id: 'r_soft_stone', category: 'blocks', out: 'soft_stone', count: 4, in: { stone: 2 } },
  { id: 'r_cloud_block', category: 'blocks', out: 'cloud_block', count: 4, in: { wind_feather: 2, cotton: 2 } },
  { id: 'r_flower_block', category: 'blocks', out: 'flower_block', count: 2, in: { meadow_nectar: 1, flower: 2 } },
  { id: 'r_roof_block', category: 'blocks', out: 'roof_block', count: 4, in: { wood: 2, cotton: 2 } },
  { id: 'r_stairs', category: 'blocks', out: 'stairs', count: 4, in: { wood: 2, stone: 1 } },
  { id: 'r_fence', category: 'blocks', out: 'fence', count: 4, in: { wood: 2 } },
  { id: 'r_window_block', category: 'blocks', out: 'window_block', count: 2, in: { crystal: 2, wood: 2 } },
  { id: 'r_bridge_plank', category: 'blocks', out: 'bridge_plank', count: 6, in: { wood: 2, cotton: 2 } },
  { id: 'r_crystal_block', category: 'blocks', out: 'crystal_block', count: 2, in: { crystal: 2, stone: 1 } },
  { id: 'r_star_block', category: 'blocks', out: 'star_block', count: 2, in: { star_shard: 2, crystal: 1 } },
  { id: 'r_farm_soil', category: 'blocks', out: 'farm_soil', count: 2, in: { wood: 1, flower: 1 } },
  { id: 'r_lantern', category: 'furniture', out: 'lantern', count: 2, in: { wood: 1, cotton: 1 } },
  { id: 'r_bed', category: 'furniture', out: 'bed', count: 1, in: { wood: 2, cotton: 4 } },
  { id: 'r_plush_sofa', category: 'furniture', out: 'plush_sofa', count: 1, in: { sugar_berry: 1, wood: 2, cotton: 2 } },
  { id: 'r_table', category: 'furniture', out: 'table', count: 1, in: { wood: 3 } },
  { id: 'r_bookshelf', category: 'furniture', out: 'bookshelf', count: 1, in: { cloud_scroll: 2, wood: 2 } },
  { id: 'r_music_box', category: 'furniture', out: 'music_box', count: 1, in: { melody_gem: 2, wood: 2 } },
  { id: 'r_toy_clock', category: 'furniture', out: 'toy_clock', count: 1, in: { melody_gem: 2, wood: 2, stone: 1 } },
  { id: 'r_star_arch', category: 'furniture', out: 'star_arch', count: 1, in: { star_shard: 2, wood: 2 } },
  { id: 'r_royal_throne', category: 'furniture', out: 'royal_throne', count: 1, in: { star_shard: 2, wood: 3, cotton: 4 } },
  { id: 'r_flowerpot', category: 'furniture', out: 'flowerpot', count: 2, in: { meadow_nectar: 2, stone: 1 } },
  { id: 'r_chest', category: 'furniture', out: 'chest', count: 1, in: { wood: 4 } },
  { id: 'r_workbench', category: 'furniture', out: 'workbench', count: 1, in: { wood: 4, stone: 2 } },
  { id: 'r_seed', category: 'tools', out: 'seed', count: 3, in: { flower: 1 } },
  { id: 'r_axe', category: 'tools', out: 'axe', count: 1, in: { wood: 2, stone: 1 } },
  { id: 'r_pickaxe', category: 'tools', out: 'pickaxe', count: 1, in: { wood: 2, stone: 2 } },
  { id: 'r_watering_can', category: 'tools', out: 'watering_can', count: 1, in: { stone: 2, crystal: 1 } },
  { id: 'r_dye_brush', category: 'tools', out: 'dye_brush', count: 1, in: { wood: 1, meadow_nectar: 1, cotton: 1 } },
];

// 16 Playable Floating Sky Islands across 5 Story Chapters!
export const ISLANDS = [
  {
    id: 'village', chapter: 1,
    name: 'はじまりの村', nameEn: 'Starter Village',
    subtitle: '建築の拠点・作業台と畑', subtitleEn: 'Cozy hub with workbench, cottages & farm',
    center: { x: 0, y: 0, z: 0 },
    radius: 11,
    spawn: { x: 0, y: 1, z: 6 },
    housePlot: { minX: -5, maxX: 0, minZ: -6, maxZ: -1, y: 1 },
  },
  {
    id: 'meadow', chapter: 1,
    name: '花の草原', nameEn: 'Flower Meadow',
    subtitle: '木材・綿・花・種が集まる穏やかな島', subtitleEn: 'Sakura trees, fluffy cotton & wildflower hills',
    center: { x: 24, y: 0, z: -2 },
    radius: 8,
    spawn: { x: 18, y: 1, z: -2 },
  },
  {
    id: 'windmill', chapter: 2,
    name: '風車の丘', nameEn: 'Windmill Hill',
    subtitle: '大きな風車と段々畑が広がる風の島', subtitleEn: 'Breezy terraced farms & grand twin windmill',
    center: { x: -18, y: 2, z: 18 },
    radius: 8,
    spawn: { x: -14, y: 3, z: 14 },
  },
  {
    id: 'orchard', chapter: 1,
    name: 'もも色果樹園', nameEn: 'Peach Orchard',
    subtitle: 'もも色の木々と甘い香りが広がる果樹の島', subtitleEn: 'Sunlit peach trees, blossoms & picnic benches',
    center: { x: 44, y: 1, z: -8 },
    radius: 7,
    spawn: { x: 40, y: 2, z: -6 },
  },
  {
    id: 'rainbow', chapter: 2,
    name: '虹の滝の島', nameEn: 'Rainbow Falls',
    subtitle: '二段の滝と水晶の池がきらめく癒やしの島', subtitleEn: 'Double turquoise waterfalls & lakeside pavilion',
    center: { x: 20, y: 2, z: 18 },
    radius: 8,
    spawn: { x: 16, y: 3, z: 14 },
  },
  {
    id: 'crystal', chapter: 2,
    name: '水晶の洞窟', nameEn: 'Crystal Cave',
    subtitle: '石と光る水晶を採掘できる探索エリア', subtitleEn: 'Bright crystal grotto with cyan & pink gems',
    center: { x: -24, y: 1, z: -8 },
    radius: 8,
    spawn: { x: -18, y: 2, z: -6 },
  },
  {
    id: 'hotspring', chapter: 2,
    name: 'ふわふわ温泉島', nameEn: 'Fluffy Cloud Springs',
    subtitle: 'ゆずが浮かぶ湯気の露天温泉の島', subtitleEn: 'Steaming turquoise cloud spa with floating yuzu',
    center: { x: -46, y: 2, z: -6 },
    radius: 7,
    spawn: { x: -42, y: 3, z: -4 },
  },
  {
    id: 'music', chapter: 2,
    name: 'オルゴール音楽島', nameEn: 'Music Box Isle',
    subtitle: 'パステル東屋と風鈴が奏でる音楽の島', subtitleEn: 'Pastel music gazebo with twinkling sky chimes',
    center: { x: 0, y: 3, z: 34 },
    radius: 7,
    spawn: { x: 0, y: 4, z: 29 },
  },
  {
    id: 'harbor', chapter: 3,
    name: '気球の空港', nameEn: 'Sky Balloon Harbor',
    subtitle: '熱気球が旅立つ空の港と桟橋', subtitleEn: 'Sky dock where pastel hot-air balloons set sail',
    center: { x: 32, y: 4, z: -28 },
    radius: 8,
    spawn: { x: 28, y: 5, z: -24 },
  },
  {
    id: 'bakery', chapter: 3,
    name: 'スイーツお菓子の島', nameEn: 'Sweet Pastry Isle',
    subtitle: 'マカロンとクリームのお菓子カフェ島', subtitleEn: 'Macaron cottages & sweet pastel cake plaza',
    center: { x: -38, y: 4, z: -28 },
    radius: 7,
    spawn: { x: -34, y: 5, z: -24 },
  },
  {
    id: 'library', chapter: 3,
    name: '雲のとしょかん島', nameEn: 'Cloud Library Isle',
    subtitle: '絵本と星図が並ぶ静かな丸屋根の図書館', subtitleEn: 'Domed cloud library filled with sky picture books',
    center: { x: 42, y: 3, z: 22 },
    radius: 7,
    spawn: { x: 38, y: 4, z: 20 },
  },
  {
    id: 'clockwork', chapter: 3,
    name: 'おもちゃ時計島', nameEn: 'Toy Clockwork Isle',
    subtitle: '木の歯車と大時計がくるくる回る島', subtitleEn: 'Whimsical wooden gear tower & cozy toy plaza',
    center: { x: -40, y: 3, z: 24 },
    radius: 7,
    spawn: { x: -36, y: 4, z: 22 },
  },
  {
    id: 'star', chapter: 4,
    name: '星の空島', nameEn: 'Star Sky Island',
    subtitle: '雲と星の大樹が輝く特別な空島', subtitleEn: 'Giant Cloud-Star Tree & golden stardust',
    center: { x: 8, y: 4, z: -26 },
    radius: 8,
    spawn: { x: 8, y: 5, z: -20 },
  },
  {
    id: 'aurora', chapter: 4,
    name: 'オーロラ水晶島', nameEn: 'Aurora Crystal Isle',
    subtitle: '七色の光の輪が舞う幻想的な水晶島', subtitleEn: 'Shimmering pastel aurora rings & star crystals',
    center: { x: 20, y: 7, z: -50 },
    radius: 7,
    spawn: { x: 18, y: 8, z: -45 },
  },
  {
    id: 'sanctuary', chapter: 5,
    name: 'ひつじ雲の聖域', nameEn: 'Sheep Cloud Sanctuary',
    subtitle: '伝説のひつじ雲モニュメントが佇む聖域', subtitleEn: 'Sacred peak crowned by the Golden Sheep Monument',
    center: { x: -4, y: 9, z: -54 },
    radius: 8,
    spawn: { x: -4, y: 10, z: -48 },
  },
  {
    id: 'castle', chapter: 5,
    name: '雲のお城の島', nameEn: 'Cloud Castle Island',
    subtitle: '空のてっぺんに佇むパステルのお城', subtitleEn: 'Walkable pastel fairy castle high in the clouds',
    center: { x: -14, y: 6, z: -28 },
    radius: 9,
    spawn: { x: -14, y: 7, z: -21 },
  },
];

// 16 Original Plush Residents across all 16 islands!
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
      '16の島に散らばった「5つの星のかけら」をみんなで集めよう！',
    ],
    greetingsEn: [
      'Hi! I am Mokku the Bear Carpenter. Welcome to our fluffy sky island!',
      'The flower-framed spot on the left is your very own home plot.',
      'Let us recover all 5 Star Shards across the 16 floating islands!',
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
      '最北の「ひつじ雲の聖域」は私たちの大切なふるさとよ♪',
    ],
    greetingsEn: [
      'Fluffy hello! I am Fuwari the Sheep Gardener!',
      'Plant seeds in the soft farm soil and sprinkle them with your Watering Can!',
      'Sheep Cloud Sanctuary to the far north is our beloved homeland!',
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
      '16の島ぜんぶに素敵な仲間がいるよ！ストーリー帳を見ながら探検しよう！',
    ],
    greetingsEn: [
      'Peep! I am Piyo the Mail Carrier! Delivering cozy letters across the clouds!',
      'Show everyone once you build your first little house!',
      '16 floating islands await! Check your Story Journal in the menu anytime!',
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
      'お菓子の島のミルクちゃんとは大の仲良しなんだ♪',
    ],
    greetingsEn: [
      'Hello there! I am Mimi the Fluffy Bunny Baker!',
      'Mixing Sakura Plush and Cream Plush makes houses look like pastel cake!',
      'Miruku over on Sweet Pastry Isle is my best baking buddy!',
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
      '西の「ふわふわ温泉島」や北の「オーロラ水晶島」も最高だぞ！',
    ],
    greetingsEn: [
      'Hey, you made it! I am Konta the Fox Explorer!',
      'Use your pickaxe to mine the glowing cyan & pink crystals in this grotto!',
      'Do not miss Fluffy Cloud Springs to the west and Aurora Crystal Isle!',
    ],
  },
  {
    id: 'moko',
    name: 'モコ', nameEn: 'Moko',
    role: 'アルパカの仕立て屋', roleEn: 'Alpaca Tailor',
    species: 'alpaca', island: 'rainbow',
    home: { x: 18.5, y: 3.0, z: 16.5 },
    primaryColor: '#F8F0FF', accentColor: '#FFD2E6', outfitColor: '#BBAFE7',
    greetings: [
      'もこもこ〜♪ アルパカの仕立て屋モコです！',
      '虹の滝のきれいな水しぶきで毛糸を染めると、すっごく可愛いパステル色になるよ！',
      '東の「雲のとしょかん島」には古い絵本がいっぱいあるみたい♪',
    ],
    greetingsEn: [
      'Fluffy greetings! I am Moko the Alpaca Tailor!',
      'Rainbow Falls mist gives our yarn the softest pastel shimmer!',
      'Cloud Library Isle to the east holds picture books about the Star Shards!',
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
      'Tキーかメニューで「星の夜」にすると、大樹とオーロラがまばゆく光るぞい！',
      '星のかけらで「星光ブロック」や「星のアーチ」をクラフトしてみるがよい♪',
    ],
    greetingsEn: [
      'Hoo-hoo! I am Popo the Owl Stargazer. Welcome to Star Sky Island!',
      'Press T or switch to Starlight Night to see the Cloud-Star Tree shimmer!',
      'Craft Starlight Cubes and Star Arches with your Star Shards!',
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
      '西の「おもちゃ時計島」からチクタク楽しい音が聞こえてくるよ♪',
    ],
    greetingsEn: [
      'Woof! I am Chai, keeper of Windmill Hill! Feel this soft sky breeze!',
      'Our terraced carrot gardens love the sunshine here — farm with me!',
      'I can hear cheerful ticking from Toy Clockwork Isle to the west!',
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
      'お城の中庭から16の浮遊島がぜんぶ見渡せるの。記念写真にぴったりよ♪',
      '5つの星かけらを集めて、大音楽祭のフィナーレをいっしょに祝おうね！',
    ],
    greetingsEn: [
      'Meow~ I am Luna, guide of Cloud Castle! Welcome to the top of the sky!',
      'From this courtyard you can gaze over all 16 floating islands!',
      'Unite all 5 Star Shards to celebrate our Grand Sky Festival together!',
    ],
  },
  // --- 7 NEW ORIGINAL PLUSH RESIDENTS ---
  {
    id: 'momo',
    name: 'モモ', nameEn: 'Momo',
    role: 'リスの果樹園長', roleEn: 'Squirrel Orchardist',
    species: 'squirrel', island: 'orchard',
    home: { x: 43.0, y: 2.0, z: -7.5 },
    primaryColor: '#E5A37B', accentColor: '#FFF4E8', outfitColor: '#FFB8C9',
    greetings: [
      'きゅっ♪ リスの果樹園長モモだよ！もも色果樹園へようこそ！',
      '春の陽ざしをあびた桃と木の実がいっぱい実ってるよ♪',
      'もも綿ブロックでおうちを飾ると、ほわっと甘くて可愛いよ！',
    ],
    greetingsEn: [
      'Squeak♪ I am Momo the Squirrel! Welcome to Peach Blossom Orchard!',
      'Sweet sunlit peaches and fluffy blossoms are blooming everywhere!',
      'Peach Plush blocks give any cozy house a warm springtime glow!',
    ],
  },
  {
    id: 'yuzu',
    name: 'ユズ', nameEn: 'Yuzu',
    role: 'カピバラの温泉番', roleEn: 'Capybara Spa Keeper',
    species: 'capybara', island: 'hotspring',
    home: { x: -45.0, y: 3.0, z: -5.5 },
    primaryColor: '#C8A582', accentColor: '#FFF2DC', outfitColor: '#9CE3CF',
    greetings: [
      'のんびり〜…カピバラのユズだよ。ふわふわ温泉島へようこそ〜',
      '頭にゆずをのせて雲の温泉につかると、心がぽかぽかになるよ〜♪',
      '温泉タイルをクラフトして、自分の島にも露天風呂を作ってみてね。',
    ],
    greetingsEn: [
      'Ahhh~ I am Yuzu the Capybara Spa Keeper. Welcome to Fluffy Cloud Springs~',
      'Balancing a fresh yuzu in the warm cloud spa melts all fatigue away~',
      'Craft turquoise Spring Tiles to build a soothing hot spring on your own island!',
    ],
  },
  {
    id: 'riri',
    name: 'リリ', nameEn: 'Riri',
    role: '歌鳥の音楽家', roleEn: 'Songbird Musician',
    species: 'bird', island: 'music',
    home: { x: 0.5, y: 4.0, z: 32.5 },
    primaryColor: '#8ED7FF', accentColor: '#FFF9EC', outfitColor: '#FFD67B',
    greetings: [
      'チュン♪ 歌鳥のリリだよ！オルゴール音楽島へようこそ！',
      '東屋に響くやさしいメロディは、雲の風といっしょに奏でてるの♪',
      '「オルゴール」をクラフトしてお部屋に置くと、とってもおしゃれだよ！',
    ],
    greetingsEn: [
      'Chirp♪ I am Riri the Songbird! Welcome to Music Box Isle!',
      'The gentle sky breeze turns our pastel pavilion into a giant music box!',
      'Craft a Music Box to bring sweet melodies into your cozy room!',
    ],
  },
  {
    id: 'sora',
    name: 'ソラ', nameEn: 'Sora',
    role: 'ペンギン気球船長', roleEn: 'Penguin Airship Captain',
    species: 'penguin', island: 'harbor',
    home: { x: 31.0, y: 5.0, z: -26.5 },
    primaryColor: '#76A4D8', accentColor: '#FFFFFF', outfitColor: '#FF8FB3',
    greetings: [
      '敬礼っ！ペンギン船長ソラだ！気球の空港へようこそ！',
      'ここから色とりどりの熱気球が16の島々へ荷物を届けているんだぞ！',
      'そら色綿ブロックで君だけの空の桟橋を広げてみてくれ！',
    ],
    greetingsEn: [
      'Salute! Captain Sora the Penguin at your service! Welcome to Balloon Harbor!',
      'Our pastel hot-air balloons carry plush cargo to all 16 sky islands!',
      'Expand our sky pier with Sky Plush blocks whenever you like!',
    ],
  },
  {
    id: 'miruku',
    name: 'ミルク', nameEn: 'Miruku',
    role: 'こねこのパティシエ', roleEn: 'Kitten Patissier',
    species: 'kitten', island: 'bakery',
    home: { x: -37.0, y: 5.0, z: -26.5 },
    primaryColor: '#FFF5F9', accentColor: '#FFBCD8', outfitColor: '#FFE38E',
    greetings: [
      'にゃん♪ パティシエのミルクだよ！スイーツお菓子の島へようこそ！',
      'ふわふわのマカロンブロックとクリームソファでお茶会しましょ♪',
      '村のミミちゃんと一緒に新作の雲ケーキを開発中なの！',
    ],
    greetingsEn: [
      'Meow♪ I am Miruku the Kitten Patissier! Welcome to Sweet Pastry Isle!',
      'Let us have a pastel tea party with Macaron Blocks and Plush Sofas!',
      'Mimi and I are inventing a brand-new Cloud Strawberry Shortcake!',
    ],
  },
  {
    id: 'haku',
    name: 'ハク', nameEn: 'Haku',
    role: 'シロクマの司書', roleEn: 'Polar Bear Librarian',
    species: 'polarbear', island: 'library',
    home: { x: 41.0, y: 4.0, z: 21.0 },
    primaryColor: '#F5FAFF', accentColor: '#DCEEFF', outfitColor: '#9AC0EC',
    greetings: [
      'ようこそ、雲のとしょかん島へ。司書のシロクマ・ハクです。',
      'ここには16の空島の成り立ちと、5つの星かけらの絵本が収められています。',
      '「ほん棚」をクラフトすれば、キミのおうちにも静かな書斎ができますよ。',
    ],
    greetingsEn: [
      'Welcome to Cloud Library Isle. I am Haku the Polar Bear Librarian.',
      'Our domed shelves hold every picture book about the 16 sky islands and 5 Star Shards.',
      'Craft cozy Bookshelves to build a peaceful reading nook in your own home.',
    ],
  },
  {
    id: 'toto',
    name: 'トト', nameEn: 'Toto',
    role: 'ハリネズミの時計職人', roleEn: 'Hedgehog Toymaker',
    species: 'hedgehog', island: 'clockwork',
    home: { x: -39.0, y: 4.0, z: 23.0 },
    primaryColor: '#C59E7C', accentColor: '#FFF2E0', outfitColor: '#F6B76E',
    greetings: [
      'チクタク♪ ハリネズミの時計職人トトだよ！おもちゃ時計島へようこそ！',
      'ぜんぶ丸くてやさしい木製歯車で動くから、小さなおともだちも安心なんだ！',
      '「おもちゃ時計」を村の広場に飾ってくれたら嬉しいな♪',
    ],
    greetingsEn: [
      'Tick-tock♪ I am Toto the Hedgehog Toymaker! Welcome to Toy Clockwork Isle!',
      'Every gear here is carved from smooth round pastel wood — safe and cheerful!',
      'Try placing a Toy Clock in your village square — it looks adorable!',
    ],
  },
];

// Full 5-Chapter, 30-Episode Story Campaign (re-exported from story.js)
export { QUESTS, STORY_CHAPTERS } from './story.js';

