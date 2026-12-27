// js/missions.js — three stars to earn on every course (they unlock the boards), and who your rival is.
// No three.js, so it is tested in Node.

// セツ: an original character. `level` = how hard the rubber band pulls; a course without a number has no rival
// (the practice slope, and the avalanche, which is rival enough)
export const RIVAL = { name: 'セツ', level: { hill: 1, glacier: 2, aurora: 3 } };

// each: the text, and whether a finished run (its stats and mark, and whether you beat the rival) earned it
const over = (n) => ({ text: `${n}点 以上で ゴール`, done: (r) => !r.failed && r.total >= n });
const beat = { text: `ライバルの ${RIVAL.name}に 勝つ`, done: (r) => r.won === true, rival: true };
export const MISSIONS = {
  practice: [over(50), { text: '雪だるまを 4つ はじき飛ばす', done: (r) => r.stats.smash >= 4 }, { text: 'ころばずに 80点 以上', done: (r) => r.total >= 80 && r.stats.crashes === 0 }],
  hill: [over(60), beat, { text: 'ゆきうさぎに 5回 会う', done: (r) => r.stats.hares >= 5 }],
  glacier: [over(60), beat, { text: 'ころばずに ゴール', done: (r) => r.stats.crashes === 0 }],
  aurora: [over(60), beat, { text: 'コンボを ×3 まで のばす', done: (r) => r.stats.bestChain >= 28 }],
  slide: [{ text: 'なだれから にげきる', done: (r) => !r.failed }, over(70), { text: 'ころばずに にげきる', done: (r) => !r.failed && r.stats.crashes === 0 }],
};
export const missions = (id) => MISSIONS[id] || [];
export const STARS = Object.values(MISSIONS).reduce((n, m) => n + m.length, 0);

// stars kept over all the runs so far: { courseId: { stars: [0/1, 0/1, 0/1] } }
export const countStars = (records) => Object.keys(MISSIONS).reduce((n, id) => n + (records?.[id]?.stars || []).reduce((a, b) => a + (b ? 1 : 0), 0), 0);

// a word for the mark
export function comment(total, failed) {
  if (failed) return 'なだれに のまれた…… もう一度！';
  return total >= 90 ? 'かんぺき！ 山の 主' : total >= 72 ? 'すばらしい すべり！' : total >= 50 ? 'いい ライン！' : total >= 30 ? 'まだまだ のびる' : 'まずは ゴール、おつかれさま';
}
