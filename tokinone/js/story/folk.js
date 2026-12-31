// 人びとの 手帳・店・日記。会った 人だけが のる
const E = { now: '#8cc4ff', war: '#ffab6a', dawn: '#8fd3a0' };
/** [名前, 時代, ひとこと, （しるし, かわった あとの ひとこと）] */
export const FOLK = {
  baba: ['ばあちゃん', 'now', 'あなたを 育てて くれた 人。まいにち 夕方、丘の 鐘を 鳴らす', ['truth', '六十年 待って いた エルシー。……スープは、ほんとうは じょうず']],
  elsie: ['エルシー', 'war', '火事の 村で 会った、鐘守の むすめ。泣き虫', ['decided', '自分の 時代へ 帰り、まいにち 鐘を 鳴らすと きめた'], ['truth', 'あなたの ばあちゃん']],
  johan: ['ヨハン', 'war', '村の 若い 兵士。足が ふるえても、立って いた', ['told', 'ヨハンじいさんの、若い ころ。足は むかしから ふるえて いた'], ['roi', '友だちの ロイを 助けた。足は まだ ふるえる']],
  mia: ['ミア', 'dawn', '花の すきな 女の子。あしたが だいすき', ['miagone', 'ある 朝、目を さまさなかった。オルドの むすめ']],
  ordo: ['オルド', 'dawn', '時計職人。ミアの おとうさん', ['tower', 'ミアを なくした。鐘を 止めようと して、エルシーの 父を うばった'], ['clear', '自分の 手で、時を うごかした。いまは 町の 時計を なおして いる']],
  moku: ['モック', 'dawn', 'ミアの 遊び友だちの からくり人形。かくれんぼの 名人', ['found', '九百四十年 かくれて いた。丘の 木の 下で 花を 待つ'], ['moku2', '千年の かくれんぼを おえた。ばあちゃんの スープを おかわりする']],
  post: ['郵便屋', 'war', '戦で とどかなかった 手紙を、いまも もって いる'],
  nagi: ['ナギ', 'war', '港の 男の子。父の 船が 帰るのを 待つ', ['sea', '父が 帰って きた。船乗りに なるのが ゆめ']],
  martha: ['マーサ', 'war', '港の おかみさん。船長の 夫を 半月 待って いた。「おつかれさま」と 言った'],
  tosan: ['ナギの 父', 'war', '灯台の 光を たよりに、あらしの 海から 帰って きた'],
  roi: ['ロイ', 'war', 'ヨハンの 友だち。北の 砦で 仲間を かばった'],
  king: ['王さま', 'war', 'アルデ城の 王さま。旅人の 剣を くれた'],
};
export const folkText = (g, id) => { const [n, e, t, ...m] = FOLK[id]; let s = t; for (const [k, v] of m) if (g.save.flags[k]) s = v; return [n, E[e], s]; };
/** 店。list: [[品, ねだん, できるか, すること]] */
export async function shop(g, who, hello) {
  const S = g.st; await g.say(who, hello || 'いらっしゃい。なにに する？'); for (;;) { S.fruit ??= 0; S.gem ??= 0; S.armor ??= 0; S.whet ??= 0; const A = ['皮の よろい', 'くさりかたびら', '銀の よろい', '星の よろい'], L = [[`薬草　20`, 20, S.herb < 9, () => { S.herb++; }], S.armor < 4 && [`${A[S.armor]}（まもり＋4）　${[90, 220, 460, 900][S.armor]}`, [90, 220, 460, 900][S.armor], 1, () => { S.armor++; }], [`とぎ石（こうげき＋2）　${80 + S.whet * 70}`, 80 + S.whet * 70, S.whet < 6, () => { S.whet++; }], [`いのちの 実（たいりょく＋12）　${70 + S.fruit * 60}`, 70 + S.fruit * 60, S.fruit < 8, () => { S.fruit++; S.mhp += 12; S.hp = S.mhp; }], ['やめる', 0, 1, null]].filter(Boolean);
    const i = await g.ui.choose(L.map((l) => l[0]), `おかね ${S.gold} ゴールド`), q = L[i]; if (!q[3]) break; if (!q[2]) { await g.say(who, 'それは、もう いっぱい みたいですね。'); if (g.auto_) break; continue; } if (S.gold < q[1]) { await g.say(who, 'あら、おかねが たりない みたい。'); if (g.auto_) break; continue; } S.gold -= q[1]; q[3](); g.sfx('coin'); g.ui.sk = ''; g.ui.note(`${q[0].split('　')[0]} を 買った！`, 2); await g.say(who, 'まいど ありがとう！'); if (g.auto_) break; } await g.say(who, 'また 来てね。');
}
