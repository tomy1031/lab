// js/courses.js — the five runs: a practice slope with lessons, three courses (easy → hard) and the avalanche.
// Every place, name and layout here is original to POWDER LINE.
import { Course } from './course.js';

const TAU = Math.PI * 2;

// sky [zenith, horizon], the fog the far slope melts into, sun, bounce light, snow in the light and in the
// shade, far ranges (rock, snow in the sun), clouds 0…1, music
export const THEMES = {
  noon: {
    sky: ['#1f63d2', '#bfe1ff'], fog: '#cfe5fb', fogDensity: 0.0030, sun: [0.55, 0.72, 0.25], sunColor: '#fff4dc', sunI: 3.4,
    hemi: ['#cfe2ff', '#7d9fe0', 1.7], snow: '#fbfdff', shade: '#a9c4f0', shadow: '#7f9fdc', trees: 1, treeTint: '#2f7450', mountains: ['#6f86b4', '#ffffff'],
    clouds: 0.5, cloudColor: '#ffffff', snowfall: 0.2, music: { root: 62, tempo: 132, mood: 'bright' },
  },
  morning: {
    sky: ['#2f78e0', '#ffdcc0'], fog: '#f1e2ea', fogDensity: 0.0030, sun: [-0.72, 0.46, -0.2], sunColor: '#ffdcae', sunI: 4.4,
    hemi: ['#dbe2ff', '#8f93d8', 1.75], snow: '#fffbf7', shade: '#b3b4ec', shadow: '#8088cf', trees: 1.15, treeTint: '#2d6e4b', mountains: ['#6d78b8', '#fff2e6'],
    clouds: 0.62, cloudColor: '#ffe9da', snowfall: 0.15, music: { root: 64, tempo: 138, mood: 'bright' },
  },
  glacier: {
    sky: ['#155aa8', '#b5ecf5'], fog: '#bfe8f3', fogDensity: 0.0031, sun: [0.6, 0.6, 0.15], sunColor: '#f2fbff', sunI: 3.6,
    hemi: ['#d2f3ff', '#5fa2c6', 1.65], snow: '#f3fdff', shade: '#83c4e0', shadow: '#5fa0cc', trees: 0.45, treeTint: '#2a6560', mountains: ['#5b8fb0', '#f2fdff'],
    clouds: 0.35, cloudColor: '#eaffff', snowfall: 0.35, ice: true, music: { root: 57, tempo: 142, mood: 'cool' },
  },
  dusk: {
    sky: ['#3b3a86', '#ff9f6b'], fog: '#eeb09c', fogDensity: 0.0034, sun: [0.42, 0.26, -0.86], sunColor: '#ffdcb0', sunI: 4.0,
    hemi: ['#c2cbff', '#6a6cc0', 1.75], snow: '#fff4ec', shade: '#a49fe0', shadow: '#6a62b4', trees: 0.9, treeTint: '#2b5a55', mountains: ['#5d4f88', '#ffc9a8'],
    clouds: 0.75, cloudColor: '#ffb08c', snowfall: 0.7, music: { root: 52, tempo: 156, mood: 'chase' },
  },
  aurora: {
    sky: ['#040a20', '#233f7c'], fog: '#1b2f66', fogDensity: 0.0042, sun: [0.35, 0.7, 0.35], sunColor: '#a9c4ff', sunI: 2.0,
    hemi: ['#5a76cc', '#1c2450', 1.5], snow: '#d5e2ff', shade: '#4a5fa6', shadow: '#33468c', trees: 1.1, treeTint: '#1d4a4a', mountains: ['#22315f', '#8fa6e0'],
    clouds: 0, snowfall: 0.5, night: true, aurora: true, stars: true, music: { root: 59, tempo: 146, mood: 'night' },
  },
};

const practice = {
  id: 'practice', name: 'れんしゅうゲレンデ', en: 'PRACTICE', level: 0, seed: 3, theme: THEMES.noon, par: 64, goalTech: 3000,
  sub: '曲がる・エッジ・しゃがむ・ジャンプ・グラブ・スピン・ブースト・ブレーキを、看板に そって 順に 練習',
  length: 960,
  slope: [[-60, 3], [-10, 6], [10, 11], [280, 11], [300, 14], [410, 14], [430, 12], [900, 12], [950, 10], [980, -2], [1160, -4]],
  cx: [[0, 0]],
  hw: [[-60, 13], [0, 15], [950, 15], [1000, 22]],
  build(C, H) {
    H.cabin(-16, -1, 8); H.cabin(-6, 1, 9, 1.15);
    H.sign(16, 'R', 'lean');
    H.line(40, 140, 5, (s) => 7 * Math.sin((TAU * (s - 40)) / 100));
    H.sign(152, 'R', 'edge');
    H.line(172, 268, 6, (s) => 7.5 * Math.sin((TAU * (s - 172)) / 64), (s) => (s > 262 ? 'blue' : 'red'));
    H.sign(284, 'R', 'tuck');
    H.ring(322); H.ring(357); H.ring(392, 0, 1.5, 2.1);
    H.sign(414, 'R', 'ollie');
    H.log(454, -7.5, 7.5); H.line(454, 454, 1, () => 0, 'blue', 2.1);
    H.log(494, -7.5, 7.5); H.line(494, 494, 1, () => 0, 'blue', 2.1);
    H.sign(520, 'R', 'kicker');
    H.kicker(572, 0, { len: 7, h: 1.4, w: 6, balloons: 'red', n: 5, arc: 15 });
    H.sign(620, 'R', 'spin');
    H.kicker(680, 0, { len: 8.5, h: 2.0, w: 7, balloons: 'gold', n: 6, arc: 16 });
    H.sign(738, 'R', 'boost');
    for (const [s, o] of [[786, -1.6], [798, 0], [810, 1.6], [826, 0.9], [826, -0.9]]) H.snowman(s, o);
    H.hare(846, -5);
    H.sign(856, 'R', 'brake');
    H.line(880, 945, 6.5, () => -5);
    H.crowd(940, 975);
  },
};

const hill = {
  id: 'hill', name: 'ゆきうさぎの丘', en: 'SNOWHARE HILL', level: 1, seed: 11, theme: THEMES.morning, par: 74, goalTech: 4000,
  sub: '初級：朝の 広い 斜面。ゆきうさぎ、分かれ道、うねり、雪だるま、3つの キッカー',
  length: 1300,
  slope: [[-60, 3], [-10, 6], [10, 12], [40, 14], [300, 14], [340, 12], [420, 13], [640, 13], [700, 15], [900, 15], [960, 13], [1200, 15], [1290, 12], [1320, -2], [1520, -4]],
  cx: [[0, 0], [120, 0], [200, 12], [270, 0], [700, 0], [780, -12], [860, 8], [940, 0], [1300, 0]],
  hw: [[-60, 14], [0, 20], [400, 20], [430, 27], [650, 27], [690, 21], [1290, 21], [1340, 26]],
  build(C, H) {
    H.cabin(-34, -1, 8, 1.1); H.cabin(-12, 1, 9); H.cabin(6, -1, 10, 0.9);
    H.line(20, 110, 6, (s) => 5 * Math.sin((s - 20) / 14));
    for (const [s, o] of [[84, -7], [148, 6], [186, -7], [342, 9], [404, -9], [676, 5], [812, -9], [848, 9], [934, -6], [1056, -7], [1212, 6]]) H.hare(s, o);
    for (const [s, o] of [[284, -3], [290, 0], [296, 3]]) H.snowman(s, o);
    H.ring(62); H.ring(104, 3);
    H.line(130, 222, 6, () => -3);
    H.kicker(252, 0, { len: 7, h: 1.3, w: 7, balloons: 'red', n: 5, arc: 15 });
    H.rollers(300, 392, 0.32, 16);
    H.line(306, 386, 8, () => 0, (s) => (s > 380 ? 'blue' : 'red'));
    H.island(440, 640, 0, 9, 3);
    H.line(470, 612, 7, () => -17, (s) => (s > 600 ? 'gold' : 'red'));
    H.kicker(532, 17, { len: 6, h: 1.2, w: 5, balloons: 'red', n: 4, arc: 14 });
    H.ring(592, 17); H.ring(620, 17);
    H.kicker(722, 0, { len: 8, h: 1.8, w: 8, balloons: 'gold', n: 6, arc: 16 });
    H.ring(800, -7); H.ring(830, 5); H.ring(860, -5); H.ring(890, 6);
    H.rollers(960, 1062, 0.3, 18);
    H.line(966, 1056, 9, () => 4, (s) => (s > 1050 ? 'blue' : 'red'));
    H.tree(1002, -8); H.tree(1032, 7); H.rock(1082, -4, 1.1); H.rock(1100, 6, 0.9);
    H.kicker(1160, 0, { len: 7.5, h: 1.6, w: 7, balloons: 'gold', n: 5, arc: 16 });
    H.ring(1240); H.ring(1270);
    for (const [s, o] of [[900, -4], [916, 4], [1134, 5], [1226, -4], [1252, 4]]) H.snowman(s, o);
    for (let i = 0; i < 5; i++) H.snowman(560 + i * 12, 14 + (i % 2 ? 6 : 0));
    H.crowd(1284, 1330);
    H.cabin(1328, 1, 9); H.cabin(1346, -1, 9, 1.2);
  },
};

const glacier = {
  id: 'glacier', name: 'こおりの谷', en: 'GLACIER GORGE', level: 2, seed: 23, theme: THEMES.glacier, par: 88, goalTech: 6500,
  sub: '中級：すべる 青い 氷、氷の ほらあな、氷柱、崖の ドロップ、3本に 分かれる 道',
  length: 1600,
  slope: [[-60, 3], [-10, 7], [10, 13], [40, 16], [250, 17], [300, 15], [500, 18], [700, 18], [760, 15], [1000, 18], [1200, 18], [1260, 16], [1590, 16], [1620, -2], [1820, -4]],
  cx: [[0, 0], [100, 0], [180, -14], [280, -14], [350, 9], [420, 9], [480, 0], [720, 0], [800, 16], [870, 16], [950, 0], [1250, 0], [1330, -12], [1400, -12], [1460, 0]],
  hw: [[-60, 14], [0, 17], [480, 17], [510, 27], [720, 27], [750, 17], [990, 17], [1020, 34], [1200, 34], [1230, 18], [1590, 18], [1640, 24]],
  build(C, H) {
    H.line(30, 96, 6, (s) => 4 * Math.sin((s - 30) / 10));
    H.ring(74);
    H.ice(100, 142, 3, 6);
    H.icewall(130, 176, -1); H.icewall(130, 176, 1);
    H.cave(182, 292);
    H.ice(196, 286, 0, 8);
    H.line(192, 272, 5, () => 0, (s) => (s > 268 ? 'gold' : 'red'));
    H.pillar(304, -5); H.pillar(322, 6); H.pillar(344, -2); H.pillar(366, 5);
    H.line(300, 372, 12, (s) => (Math.round((s - 300) / 12) % 2 ? -1 : 2));
    H.kicker(442, 0, { len: 7.5, h: 1.6, w: 7, balloons: 'red', n: 5, arc: 16 });
    H.island(512, 720, 0, 10, 3.5);
    H.ledge(622, -17, { len: 48, h: 3.0, w: 10, balloons: 'gold', n: 6, arc: 17 });
    H.line(540, 708, 8, () => 17, (s) => (s > 690 ? 'blue' : 'red'));
    H.ring(600, 17); H.ring(650, 17);
    H.rollers(762, 880, 0.4, 15);
    H.line(770, 870, 10, () => 0);
    H.kicker(932, 0, { len: 8, h: 1.9, w: 8, balloons: 'gold', n: 6, arc: 17 });
    H.island(1032, 1190, -13, 4, 3); H.island(1032, 1190, 13, 4, 3);
    H.pillar(1070, -1.5, 0.8); H.pillar(1100, 2, 0.8); H.pillar(1132, -1.5, 0.8);
    H.line(1060, 1180, 10, () => 0.5, (s) => (s > 1170 ? 'gold' : 'blue'));
    H.kicker(1110, -25, { len: 6.5, h: 1.4, w: 5, balloons: 'red', n: 4, arc: 15 });
    H.ring(1080, 25); H.ring(1120, 25); H.ring(1160, 25);
    H.drop(1282, 40, 4.5, 22, 22);
    H.line(1250, 1278, 7, () => 0);
    H.moguls(1352, 1452, 0.4, 7.5);
    H.line(1360, 1446, 8, (s) => 5 * Math.sin((s - 1360) / 9));
    H.kicker(1522, 0, { len: 8, h: 2.0, w: 8, balloons: 'gold', n: 6, arc: 17 });
    H.ring(1585);
    H.arch(402); H.arch(420); H.arch(1216); H.arch(1234);
    H.ice(560, 612, 17, 6); H.ice(668, 712, 17, 5); H.ice(880, 916, -3, 6); H.ice(1206, 1250, 0, 7);
    for (const [s, o] of [[150, 6], [496, -5], [1330, 5], [1470, -6], [1486, 5]]) H.hare(s, o);
    for (const [s, o] of [[394, -4], [490, 5], [900, 5], [1476, -3], [1484, 0], [1492, 3]]) H.snowman(s, o);
    H.crowd(1590, 1636);
  },
};

const aurora = {
  id: 'aurora', name: 'オーロラの峰', en: 'AURORA RIDGE', level: 3, seed: 37, theme: THEMES.aurora, par: 100, goalTech: 7500,
  sub: '上級：夜の 急斜面。林の スラローム・コブ・崖・キッカーの 連続',
  length: 1900,
  slope: [[-60, 3], [-10, 7], [10, 14], [40, 18], [300, 19], [340, 21], [600, 21], [640, 18], [880, 19], [1100, 21], [1300, 21], [1340, 18], [1600, 20], [1890, 18], [1920, -2], [2120, -4]],
  cx: [[0, 0], [80, 0], [160, 13], [240, -10], [320, 7], [400, 0], [600, 0], [680, -15], [760, 10], [840, 0], [1100, 0], [1180, 14], [1260, -8], [1330, 0], [1650, 0], [1720, -10], [1800, 0], [1900, 0]],
  hw: [[-60, 13], [0, 15], [600, 15], [630, 25], [840, 25], [870, 15], [1360, 15], [1390, 26], [1590, 26], [1620, 15], [1890, 15], [1940, 22]],
  build(C, H) {
    H.lanterns(0, 1900, 26);
    H.cabin(-26, 1, 8, 1.1); H.cabin(-8, -1, 9);
    H.ice(588, 624, 0, 6); H.ice(1096, 1130, 0, 5); H.ice(1330, 1376, -2, 6); H.ice(1604, 1642, 0, 6);
    for (const [s, o] of [[322, 4], [356, -4], [860, -5], [1100, 5], [1206, -4], [1360, 5], [1626, 4]]) H.snowman(s, o);
    for (const [s, o] of [[96, 5], [410, -6], [580, 6], [940, 6], [1330, -6], [1810, 6]]) H.hare(s, o);
    H.crowd(1892, 1938); H.cabin(1934, -1, 9, 1.2);
    H.line(30, 90, 6, (s) => 3 * Math.sin((s - 30) / 9));
    const slalom = [[112, -4], [134, 4], [156, -3], [178, 5], [200, -4], [222, 3], [244, -5], [266, 4], [288, -3]];
    for (const [s, o] of slalom) H.tree(s, o, 0.9);
    for (const [s, o] of slalom) H.line(s, s, 1, () => -o * 1.1, 'red');
    H.kicker(382, 0, { len: 8, h: 1.8, w: 6, balloons: 'gold', n: 6, arc: 17 });
    H.moguls(432, 562, 0.5, 7);
    H.line(440, 556, 9, (s) => 4 * Math.sin((s - 440) / 12));
    H.island(642, 842, 0, 9, 3.5);
    for (const [s, o] of [[680, -14], [702, -18], [724, -13], [746, -18], [768, -14], [790, -18]]) H.tree(s, o, 0.85);
    H.line(670, 800, 11, (s) => (Math.round((s - 670) / 11) % 2 ? -16.5 : -15), (s) => (s > 790 ? 'gold' : 'blue'));
    H.kicker(712, 16, { len: 7, h: 1.6, w: 6, balloons: 'red', n: 5, arc: 16 });
    H.ledge(800, 16, { len: 40, h: 2.6, w: 8, balloons: 'gold', n: 5, arc: 17 });
    H.drop(900, 48, 5, 26, 26);
    H.line(870, 896, 6, () => 0);
    H.rollers(962, 1082, 0.45, 16);
    H.line(968, 1076, 8, () => -3, (s) => (s > 1070 ? 'blue' : 'red'));
    H.kicker(1150, 0, { len: 8.5, h: 2.1, w: 7, balloons: 'gold', n: 6, arc: 18 });
    H.rock(1226, -5, 1.4); H.rock(1252, 4, 1.2); H.rock(1290, -2, 1.0);
    H.island(1392, 1582, 0, 9, 3.5);
    H.pillar(1430, -15, 0.8); H.pillar(1460, -18, 0.8); H.pillar(1490, -14, 0.8); H.pillar(1520, -17, 0.8);
    H.ring(1445, -16); H.ring(1505, -16); H.ring(1560, -16);
    H.kicker(1452, 16, { len: 6.5, h: 1.5, w: 6, balloons: 'red', n: 4, arc: 16 });
    H.kicker(1522, 16, { len: 6.5, h: 1.6, w: 6, balloons: 'blue', n: 4, arc: 16 });
    const slalom2 = [[1660, 3], [1684, -4], [1708, 4], [1732, -3], [1756, 4], [1780, -4]];
    for (const [s, o] of slalom2) H.tree(s, o, 0.9);
    for (const [s, o] of slalom2) H.line(s, s, 1, () => -o, 'red');
    H.kicker(1852, 0, { len: 9, h: 2.3, w: 9, balloons: 'gold', n: 7, arc: 18 });
  },
};

// the snow above has let go: a wall of white comes down behind you the whole way
const slide = {
  id: 'slide', name: 'なだれの尾根', en: 'WHITE ROAR', level: 3, seed: 53, theme: THEMES.dusk, par: 98, goalTech: 4600,
  sub: 'うしろから 雪崩が せまる。のみこまれたら おしまい。ブーストを のこして にげきれ',
  avalanche: { gap: 42, far: 62, v0: 13, v1: 18.3 },
  length: 1720,
  slope: [[-60, 14], [-20, 14], [10, 15], [120, 17], [400, 17], [440, 15], [560, 18], [820, 18], [860, 16], [1100, 20], [1340, 20], [1380, 17], [1640, 19], [1700, 14], [1740, -1], [1940, -4]],
  cx: [[0, 0], [90, 0], [170, 14], [260, -10], [340, 0], [600, 0], [820, 0], [900, -16], [990, 12], [1070, 0], [1330, 0], [1400, 12], [1480, -8], [1560, 0], [1740, 0]],
  hw: [[-60, 20], [0, 20], [90, 17], [420, 17], [470, 27], [690, 27], [730, 17], [1080, 17], [1120, 26], [1310, 26], [1350, 16], [1680, 16], [1740, 28]],
  build(C, H) {
    H.line(24, 96, 6, (s) => 4 * Math.sin((s - 24) / 12));
    H.ring(120, 2); H.ring(158, 12 - 14);
    H.line(180, 330, 6, () => 0, (s) => (s > 324 ? 'blue' : 'red'));
    H.tree(206, 4); H.tree(238, -4); H.rock(276, 3, 1.2); H.tree(306, -3);
    H.kicker(384, 0, { len: 7.5, h: 1.6, w: 8, balloons: 'red', n: 5, arc: 17 });
    // left: quick but full of logs and rocks. right: longer round, rings to keep you going
    H.island(480, 680, 0, 9, 3.5);
    H.log(540, -24, -11); H.log(584, -24, -11); H.rock(612, -14, 1.1); H.rock(634, -19, 1.2); H.log(662, -24, -11);
    H.line(500, 672, 8, () => -17, (s) => (s > 664 ? 'gold' : 'blue'));
    H.ring(520, 17); H.ring(568, 16); H.ring(616, 18); H.ring(660, 17);
    H.kicker(742, 0, { len: 8, h: 2.0, w: 9, balloons: 'gold', n: 6, arc: 19 });
    H.rollers(800, 866, 0.35, 16);
    for (const [s, o] of [[884, -3], [904, 4], [926, -4], [948, 3], [972, -3], [996, 4], [1022, -4]]) H.tree(s, o, 0.95);
    for (const [s, o] of [[884, 3], [904, -3], [926, 3], [948, -4], [972, 4], [996, -3], [1022, 3]]) H.line(s, s, 1, () => o, 'blue');
    H.ice(1048, 1092, 0, 7);
    H.island(1130, 1300, 0, 8, 3.2);
    H.ledge(1236, 16, { len: 46, h: 3.2, w: 9, balloons: 'gold', n: 6, arc: 19 });
    H.line(1150, 1290, 9, () => -15);
    for (const [s, o] of [[1186, -16], [1194, -13], [1202, -17], [1210, -14]]) H.snowman(s, o);
    H.moguls(1370, 1450, 0.4, 7.5);
    H.line(1376, 1446, 8, (s) => 4 * Math.sin((s - 1376) / 9), 'blue');
    H.rock(1476, -5, 1.3); H.rock(1500, 4, 1.4); H.tree(1522, -5); H.ring(1548, 3); H.ring(1580, -2);
    // the last leap
    H.drop(1652, 48, 6, 26, 30);
    H.line(1610, 1646, 6, () => 0, 'red');
    H.crowd(1732, 1762); H.cabin(1748, -1, 10, 1.2); H.cabin(1766, 1, 10);
  },
};

// SPECS order = the order on the menu
export const SPECS = [practice, hill, glacier, aurora, slide];
const cache = new Map();
export function getCourse(id) {
  if (!cache.has(id)) cache.set(id, new Course(SPECS.find((c) => c.id === id) || SPECS[1]));
  return cache.get(id);
}
