// とどかなかった 手紙：旅の とちゅうで、あて先の 人に 会ったら とどける（寄り道）
import { V, know, meet, talk } from './lib.js';
/** [しるし, 時代, 人, 名前, x, z, 向き, 手紙と 会話, お礼] */
const M = [
  ['a', 'war', 'man', '船大工', 140.6, 239.4, [130, 232], `
    A: おれに 手紙？ ……妹からだ。戦が はじまってから、ずっと 心配して いたんだ。
    手紙: 「兄さんへ。橋の 村は 無事です。／赤ちゃんが 生まれました。兄さんの 名前を もらいました」
    A泣: ……そうか。そうかあ。
    A笑: ありがとうよ。はやく 船を なおして、会いに いかんとな！`, ['gold', 120]],
  ['b', 'war', 'soldier', '見はりの 兵士', 126, -170, [110, -152], `
    A: こんな 山道に、手紙だって？
    手紙: 「足は、ちゃんと あたためて いますか。／くつ下を あんで います。はやく とりに 来なさい」
    A微: ……母さんだ。戦の さなかに、くつ下の 話かよ。
    A笑: ははっ。……帰る 理由が、できちゃったな。`, ['fruit', 1]],
  ['c', 'war', 'woman', '森の 薬師', -201, -78, [-190, -60], `
    A: まあ。こんな おくまで、わざわざ。
    手紙: 「先生の 薬で、むすめの 熱が 下がりました。／むすめが 花の 絵を かいたので、いれておきます」
    A微: ……へたな 花ねえ。……ふふ。ほんとうに、へた。
    A泣: いやだわ。年を とると、すぐ これ。`, ['herb', 4]],
  ['d', 'war', 'man', '橋の 番人', 52, 45, [40, 44], `
    A: 手紙？ おれに？ ……差出人は、おれだ。
    手紙: 「一年後の おれへ。／まだ 橋の 番を して いるか。やめたいと 言って いたが」
    A: 去年、町で 書いたんだ。……やめたかったんだよ、こんな 仕事。
    ? いまは？
    A微: ……戦の あいだ、みんなが この 橋で にげた。おれが まもったんだ。
    A笑: やめるもんか。来年の おれにも、書いて やろう！`, ['gold', 180]],
  ['e', 'war', 'gran', '宿の おばあさん', 153.6, 12.6, [146, 8], `
    A: おや、字が 読めなくてねえ。読んで くれるかい？
    手紙: 「ばあちゃんへ。となりの 国で、パン屋に なりました。／ばあちゃんの パンの 味には、まだ かないません」
    A微: ……あの はなたれが、パン屋に。
    A笑: 味が ちがうのは、あたりまえさ。あたしのは、いつも こげてるんだもの！
    : （こげた ものは、／　どうやら、わすれられない 味に なるらしい）`, ['fruit', 1]],
];
export async function mail(g) {
  const S = g.save; if (!S.flags.mail) return; for (const [k, era, who, name, x, z, to, txt, gift] of M) { if (g.world.id !== era || S.mail[k]) continue; const gr = /ばあさん/.test(name) ? .85 : /薬師|船大工/.test(name) ? .55 : 0, p = await g.person(who, x, z, { name, gray: gr > .7 ? 0 : gr, old: gr > .7 ? .6 : 0, to: V(to[0], 0, to[1]) }); const mk = g.fx.em; g.fx.em = [...mk, { type: 'mail', p: V(x, 0, z), fn: (f, dt) => { if (!S.mail[k] && Math.random() < dt * 3) f.add(V(p.pos.x, p.pos.y + 2.1, p.pos.z), { k: 0, c: '#ffe9a0', s0: .09, life: 1.2, vy: .25 }); } }]; g.thing({ who: p, pos: () => p.pos, dy: 1, r: 2.4, label: '手紙を とどける', off: () => S.mail[k], use: async () => { p.faceTo(g.player.head); g.sfx('item'); await talk(g, { A: p }, txt); S.mail[k] = 1; const n = Object.keys(S.mail).length, T = g.st; if (gift[0] === 'gold') { T.gold += gift[1]; g.ui.note(`お礼に ${gift[1]} ゴールド もらった`, 3); } else if (gift[0] === 'herb') { T.herb = Math.min(9, T.herb + gift[1]); g.ui.note('お礼に 薬草を もらった', 3); } else { T.mhp += 12; T.hp = T.mhp; g.ui.note('お礼に いのちの 実を もらった\n最大の たいりょくが ふえた', 3); } g.sfx('coin'); if (n >= M.length) { know(g, '郵便屋の 手紙を、五つ すべて とどけた'); await g.say('', '五つの 手紙を、ぜんぶ とどけた！\n「とどかない 手紙は、ない」。'); S.flags.mailall = 1; } g.store(); } }); }
}
export const MAILN = M.length;
