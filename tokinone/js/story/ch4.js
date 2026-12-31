// 第四章：四つの 鐘。行き先を えらぶ、たき火の 夜、さいごの 夕ごはん、四つの 鐘が そろう 日
import { MP, HOME, Bpos, local, height, V, clamp, T, U, L, BABA, EVE, NIGHT, TREE, MEL, ask, at, boss, campfire, chapter, diary, field, fight, flag, go, humOff, item, journey, know, letter, meet, out, pal, playSong, propMesh, ringPos, solved, statue, talk, use, useAll, vr, where, withElsie } from './lib.js'; import { stir } from './gim.js'; import { kage2 } from './bosses.js'; import { shop } from './folk.js'; import { mail } from './mail.js'; import { EVENING } from './stage.js';
export const toNext = (g) => { const F = g.save.flags; return !F.sea && !F.roi ? F.first || 'toSea' : !F.sea ? 'toSea' : !F.roi ? 'toMt' : 'toWood'; };
const camp = async (g, k, x, z, look) => { await g.era('war', { tree: TREE.war, field: false, look }); g.peace = true; g.noWild = true; const c = await campfire(g, x, z); at(g, V(x + 2.6, 0, z + 1.6), c); const l = await withElsie(g, x - 1.5, z - .4, { to: c, pose: 'sit' }); l.basePose = 'sit'; l.busy = 1; g.snd.music('camp', { v: .7 }); g.fieldMusic = null; g.lockMusic = true; return c; };
export const ch4 = {
  c4: { name: '第四章 四つの 鐘', recap: 'エルシーは 決めた。自分の 時代へ 帰って、あなたが 生まれる 日まで、まいにち 鐘を 鳴らし つづけると。そのまえに、四つの 鐘を そろえて、影を はらい、待って いる 三人を 助ける。', async set(g) { await g.era('war', { tree: TREE.war, field: false }); at(g, ringPos(2.3), V(-80, 0, 100)); const p = ringPos(3.4); await withElsie(g, p.x - .6, p.z + 1.2); this.G = await g.person('johan', -73, 92, { name: 'ヨハン', pose: 'guard', to: V(-90, 0, 106) }); await g.person('soldier', -69, 96, { name: '兵士', pose: 'guard', to: V(-90, 0, 106) }); await g.person('soldier', -77, 88, { name: '兵士', pose: 'guard', to: V(-90, 0, 106) }); g.lockMusic = true; g.snd.music('war', { v: .9 }); },
    next: toNext, async run(g) { const l = g.elsie, G = this.G, W = { L: l, G }; g.noWild = true; await chapter(g, '第四章　四つの 鐘', '王国暦 八〇〇年\nエルシーが いなくなった、つぎの 日の 夕方'); await talk(g, W, `
        G驚: ……エルシー？
        G泣: エルシー！！ おまえ、どこ 行ってたんだ！ 村じゅう、ひと晩 さがしたんだぞ！
        L泣: ヨハン……！ ……ただいま。ただいま！
        G泣: ばか！ ……おかえり。
        : （帰って きた。／　……紙しばいでは、「帰って きませんでした」だったのに）
        @s roar
        G怒: くそ、泣いてる ひまも ない！ 影の 軍が、また 来やがった！
        L微: ……足、ふるえてるよ？
        G: うるさい！ ふるえてても、立ってるだろ！`); await fight(g, [['kage', -90, 106], ['kage', -86, 110], ['kage', -94, 101]]); g.ui.note('まだ 来る！', 2); await fight(g, [['kage', -90, 104], ['kage', -84, 111], ['tomo', -92, 108]]); await g.say(l, 'きりが ない……！ 旅人さん、鐘を！', { angry: .4 }); const bp = V(MP.bell[0], 0, MP.bell[1]); g.peace = true; l.busy = 1; l.walkTo(Bpos(-.9, .7)); await go(g, '鐘を 鳴らして、影を はらおう！｜きりが ない。鐘の 音なら、影は 消える', bp, 1.7); await g.pullRope(1); g.snd.music(null, { out: 2 }); await g.wave(V(bp.x, 36, bp.z), { sec: 4, r: 90, g0: 0, g1: 0, col: '#ffd27a' }); G.basePose = 'idle'; G.setPose('idle'); { const q = Bpos(1.9, 3.6); if (Math.hypot(G.pos.x - q.x, G.pos.z - q.z) > 5) { G.pos.x = Bpos(4.2, 6.4).x; G.pos.z = Bpos(4.2, 6.4).z; } await Promise.race([G.walkTo(q, { speed: 3 }), g.wait(3)]); } G.faceTo(g.player.head); await talk(g, W, `
        G: ……ひいた。でも、消えて ないぞ。丘の 外で、まだ まってやがる。
        L: やっぱり、本の とおりだ。
        L: 一つの 鐘だと、音は 丘の まわりまで しか とどかない。
        L怒: 海と、山と、森。のこり 三つも 鳴らさなくちゃ。
        G: 三つ……？ 山って、まさか 北の 砦か？
        L: うん。……ロイって 人、しってる？
        @w 1
        G驚: ……なんで、その 名前を。
        G切: ……いや。あとで 話す。そこへ 行くなら、おれも 行く。`); know(g, '丘の 鐘だけでは、影は 丘の まわりから しか 消えない'); l.busy = 0; l.faceTo(g.player.head); await talk(g, W, `
        L: いない あいだは、村の みんなが 丘の 鐘を 鳴らして くれるって。……だから、夜も あしたも、ちゃんと 来るよ。
        L: 待った まま 止まっちゃう 三人を、助けに 行こう。
        L: どっちから 行こう？ 海の ナギは、きょうも 待ってる。
        L: 山の 砦は、時が 止まってる はず。
        L切: 森の モックは……さいごに しても いい？ ちょっと だけ、心の じゅんびが したいの。`); const i = await g.ui.choose(['海へ 行く（ナギを 助ける）', '山へ 行く（ロイを 助ける）'], 'どちらから 行く？'); g.save.flags.first = i ? 'toMt' : 'toSea'; await g.say(l, i ? 'わかった。ヨハン、案内して！' : 'わかった。港は、お城の 南だよ！', { joy: .4 }); await out(g); }, cut: 1 },
  toSea: { name: '海への 道', recap: '四つの 鐘を 鳴らす 旅。まずは 南の 海へ。港で、ナギと いう 男の子が 父の 船を 待って いる。', async set(g) { await g.era('war', { tree: TREE.war }); const s = g.save.flags.roi ? V(66, 0, 34) : V(-62, 0, 94), p = V(132, 0, 214); at(g, s, V(92, 0, 60)); await withElsie(g, s.x - 1.4, s.z + 1.2); field(g, 'war'); await mail(g); void p; }, next: () => 'sea1',
    async run(g) { const l = g.elsie, W = { L: l }, c = V(92, 0, 40); if (!g.save.flags.roi) await journey(g, '橋を わたって、南の 港へ 向かおう', c, 9, W, [[.06, `
        L: 海まで、けっこう 歩くよ。だいじょうぶ？
        ? だいじょうぶ／走って いこう
        0> L笑: よし！ じゃあ、出発！
        1> L笑: まけないよー！ ……はあ、はあ。まって。`], [.40, `
        L: ねえ。お父さんって、海が きらいだったんだ。
        ? どうして？
        L笑: およげないの！ 鐘守なのに「カネだから しずむ」って 言うの。
        L微: ……つまんない じょうだん、いっぱい 言う 人だった。`], [.72, `
        L: 橋で 会った みんな、村に ついたかな。
        L微: ヨハン、いまごろ 大いそがしだ。……ふふ。にげる ひま、ないね。`]]); await journey(g, '南の 港へ 向かおう', V(134, 0, 208), 9, W, [[.30, `
        L: 見て、パン屋さん。もう 屋根を なおしてる。
        L微: 町って、すごいね。こわれても、つぎの 朝には、だれかが なおしはじめるんだ。`], [.70, `
        L: ……しおの においが してきた。
        L: ねえ、旅人さん。六十年後の 海にも、船は いる？
        ? いるよ。大きな 港だよ
        L笑: そっか！ じゃあ、ナギの お父さんは……。
        L切: ……ううん。まだ、わからないよね。いそごう！`]]); await out(g); }, cut: 1 },
  toMt: { name: '山への 道', recap: '四つの 鐘を 鳴らす 旅。つぎは 北の 山へ。砦には、ヨハンの 友だち ロイが のこって いる。', async set(g) { await g.era('war', { tree: TREE.war }); const s = g.save.flags.sea ? V(66, 0, 34) : V(-62, 0, 94); at(g, s, V(92, 0, 30)); await withElsie(g, s.x - 1.4, s.z + 1.2); this.G = pal(g, await g.person('johan', s.x + 1.6, s.z + 1.4, { name: 'ヨハン' })); this.G.atkT = 2; this.G.shot = '#cfe0ff'; field(g, 'war'); await mail(g); }, next: () => 'mt1',
    async run(g) { const l = g.elsie, W = { L: l, G: this.G }; await talk(g, W, `
        G: ……よし。行くぞ。
        L: ヨハン、うしろから ついて きてるよ？
        G苦: し、しんがりだ！ 兵士の だいじな 役目だ！`); if (!g.save.flags.sea) await journey(g, '橋を わたって、北へ 向かおう', V(92, 0, 40), 9, W, [[.35, `
        G: なあ、泣き虫。おまえ、よく あの 丘に 一人で いられたな。
        L: ……ひとりじゃ なかったよ。鐘が いたもん。
        G: 鐘は 人じゃ ないだろ。
        L笑: 話しかけると、ちゃんと 返事するよ。ゴーンって。`], [.75, `
        G: ……旅の 人。あんたは、こわいものって あるのか。
        ? ある／ない
        0> G: ……そうか。あんたでも、あるのか。
        0> G微: なんか、ほっとしたぜ。
        1> L笑: あ、うそだ。いま、目が うごいた！`]]); await journey(g, '北の 山へ 向かおう', V(84, 0, -96), 8, W, [[.22, `
        L: お城、だいぶ なおって きたね。
        G: 王さまが、自分で 石を はこんでるらしいぞ。
        L笑: ええっ！ ……いい 王さま だね。`], [.55, `
        G: ロイとは、兵士の 学校で となりの ベッドだった。
        G: 夜に なると、あいつ、へんな 歌を うたうんだ。うるさくて ねむれやしない。
        G切: ……いま 思うと。あれ、おれが 泣いてたからだな。
        L切: …………。
        L微: いい 友だちだね。`], [.86, `
        G: 見えた。……あの 白い 山だ。
        G: あの上に、砦が ある。`]]); await out(g); }, cut: 1 },
  toWood: { name: '森への 道', recap: 'のこる 鐘は、深い 森の「朝の鐘」。千年近く、モックが かくれて いる 森へ 向かう。', async set(g) { await g.era('war', { tree: TREE.war }); at(g, V(-124, 0, 40), V(-150, 0, 0)); await withElsie(g, -122.6, 41); field(g, 'war'); await mail(g); }, next: () => 'wd1',
    async run(g) { const l = g.elsie, W = { L: l }; await talk(g, W, `
        L: おはよう、旅人さん！ ……よく ねむれた？
        L照: わたし、ねごと 言ってなかった？
        ? 言ってなかった／「おかわり」って 言ってた
        1> L驚: うそっ！？ ……は、はずかしい。`); await journey(g, '森の 入り口へ 向かおう', V(-186, 0, -54), 8, W, [[.18, `
        L: ミアちゃんの 種、うえた とき。モックが「タネ、ネムリ マシタ」って 言ったよね。
        L微: ミアちゃん、「あしたを まってるの」って。……あれ、好きだったなあ。`], [.48, `
        L: モックってさ、かくれんぼ、すごく へただと 思わなかった？
        ? 思った／じょうず だった
        L笑: だって、頭に お花 ついてるんだよ！ まる見え！
        L切: ……でも、うごかないのだけは、だれにも まけなかった。`], [.80, `
        L: ……この 森、へんだね。
        L: さっきまで お昼 だったのに。空が、夕ぐれに なってきた。`]]); await out(g, '#3a2a10', 1.6); }, cut: 1 },
  /** 一回めの たき火：お父さん あての 手紙と、スープの 練習 */
  camp1: { name: 'たき火の 夜', recap: '一つめの 鐘を とりもどした。次の 場所へ 向かう 道で、日が くれた。', async set(g) { await camp(g, 1, 62, 27, NIGHT); this.p = await g.person('post', 74, 21, { name: '郵便屋', to: V(62, 0, 27) }); },
    next: () => 'yume1', async run(g) { const l = g.elsie, c = V(62, 0, 27), W = { L: l, Y: this.p }; g.noSword = true; await go(g, 'たき火の そばへ 行こう', c, 2.6); l.look = () => g.player.head; await talk(g, W, `
        L: おなか すいたね。……よし。わたしが つくる！
        ? つくれるの？／たのしみ
        0> L怒: つ、つくれるよ！ ……はじめて だけど。
        1> L笑: えへへ。……つくるの、はじめて なんだ。
        L: お父さんの、まね。やさいを 切って、まぜて……。ねえ、まぜるの 手つだって！`); const pot = propMesh('cpot', .8), py = g.world.ground(c.x, c.z, 60) + .30; pot.position.set(c.x, py, c.z); g.stage.scene.add(pot); g.thing({ m: pot, r: 0, pos: () => c }); await go(g, 'なべを まぜよう', c, 1.7); await stir(g, V(c.x, py + .22, c.z)); await talk(g, W, `
        @s sip
        @w .8
        L驚: あっ！ こ、こげてる！？
        : ……にがい。
        @w .8
        : ……あれ？
        @w 1.2
        : （この 味、しってる。）
        @w 1
        : （まいあさ のんで いた、あの 味だ）
        L悲: ……まずい？
        ? ううん。……おかわり／（だまって、のみほす）
        L驚: え……。ほんとに？
        L笑: ……へんなの。`); ask(g, 'エルシーの こがした スープは、なぜ、ばあちゃんの スープと おなじ 味なのか'); const p = this.p; p.walkTo(V(64.6, 0, 25.0)); await g.say('？？？', 'おーい！ 恩人さーん！'); await g.wait(2.6); p.faceTo(l.pos); l.faceTo(p.pos); await talk(g, W, `
        Y笑: やっと 見つけた！ 鐘守さん あての 手紙が、もう一つ あったんです。
        Y: ただ……あて名が、「丘の 鐘守さま」。日づけは、春です。
        L切: 春……。じゃあ、お父さんに だ。
        @w .8
        ? 読んで みよう／むりに 読まなくて いい
        L切: ……読む。わたしが、いまの 鐘守だもん。`); g.snd.music('memory', { v: .6, in: 2 }); await talk(g, W, `
        手紙: 「鐘守さま。わたしは、北の 山の 木こりです。／この 冬、むすこが 吹雪で 道に まよいました」
        手紙: 「まっ白で、なにも 見えない 中。／むすこは、あなたの 鐘の 音を きいた そうです」
        手紙: 「『きょうも 鳴ってる。じゃあ、あしたも 来る』／そう 思ったら、足が うごいた と」
        手紙: 「まいにち、おなじ 鐘を ありがとう。／おなじ だから、わかったのです」
        @w 1.8
        L泣: …………。
        L泣: お父さん。……きこえた？
        L泣: 「つまんない」なんて、言っちゃって。……ごめんね。
        @w 1.4
        Y切: ……とどけて、よかった。
        Y: 「とどかない 手紙は ない」。おそくなる ことは、あっても。`); know(g, 'お父さんの 鐘は、吹雪の 中の 子を 助けて いた。「おなじ だから、わかった」'); p.walkTo(V(76, 0, 20)); g.snd.music('camp', { v: .7, in: 2 }); l.faceTo(g.player.head); await g.wait(1.6); await talk(g, W, `
        L無: ……ねえ、旅人さん。
        L無: わたし、オルドさんを 助けたく ない。
        @w 1.6
        ? うん／どうして？
        L怒: だって、お父さんを うばったんだよ。
        L切: ……でも。いちばん いやなのは、そこじゃ ないの。
        @w .8
        L悲: 「鐘が 鳴る たびに、むすめが 消えて いく」。／だから、オルドさんは 鐘を 止める。
        L悲: わたしは……鐘が 止まると、あなたが 消えちゃう。／だから、鳴らす。
        @w 1.6
        L泣: おなじ なんだもん。
        L泣: わたしが オルドさんでも、きっと、おなじ ことを した。
        @w 1.8
        ? それでも、鳴らす？
        L無: …………。
        @w 1
        L: 鳴らすよ。
        L切: ミアちゃんが、もう いちど 消えちゃっても。／……それでも、鳴らす。
        L悲: ひどいね、わたしも。
        ? いっしょに 鳴らす／ひどくなんか ない
        0> L切: ……うん。ふたりなら、もてる。
        1> L切: ……ううん。ひどいよ。でも、もう きめたの。`); diary(g, 'anger'); know(g, 'オルドは むすめが 消えない ために 鐘を 止め、エルシーは あなたが 消えない ために 鐘を 鳴らす'); await g.wait(1.4); await talk(g, W, `
        L微: ……へんな 話、しちゃった。
        L微: ねえ、旅人さんの ことも、おしえて。
        L: あなたの 町って、どんな ところ？ いちばん すきな 場所は？`); const q = await g.ui.choose(['井戸の そばの、朝', '丘から 見る 夕日', 'ばあちゃんの 台所']); g.save.flags.q1 = q; await g.say(l, ['井戸の そばの、朝。……うん、いいね。みんなの「おはよう」が きこえそう。', '丘の 夕日。……それ、わたしも いちばん すき！', '台所かあ。……いい においが しそう。'][q], { fun: .7 }); await talk(g, W, `
        L微: おぼえとくね。
        ? どうして？
        L笑: なんとなく！ だって、いつか できるんでしょ？ その 町。
        @hum
        : エルシーの うたが、火の 音に まざる。／……やっぱり、すこし 音が はずれて いる。`); diary(g, 'letter'); await out(g, '#000', 2); }, cut: 1 },
  /** 二回めの たき火：ほんとうは こわい */
  camp2: { name: 'ほんとうは', recap: '海と 山の 鐘を とりもどした。のこりは、森。モックが 待って いる。', async set(g) { await camp(g, 2, -128, 34, NIGHT); }, next: () => 'yume2',
    async run(g) { const l = g.elsie, c = V(-128, 0, 34), W = { L: l }; g.noSword = true; await go(g, 'たき火の そばへ 行こう', c, 2.6); l.look = () => g.player.head; await talk(g, W, `
        L: 海も、山も、できたね。
        L微: ナギも、ヨハンも……みんな、「おかえり」って 言えたんだ。
        @w 1
        L切: …………。
        ? どうしたの？
        L切: ……ねえ。これ、だれにも 言わないでね。
        @w .8
        L悲: わたし、ほんとうは、こわい。
        L悲: 六十年って、かぞえたら すぐだけど。
        L悲: 夕方に なったら、鐘を 鳴らして。ひとりで スープを のんで、ねて。
        L泣: それが、二万回 つづくんだよ。
        L泣: ……とちゅうで、いやに なっちゃったら、どうしよう。
        ? やめても いいんだよ／…………
        0> @w 1
        0> L泣: ……やだ。やめたら、あなたに 会えない。
        1> L切: ……ごめんね。へんな こと 言って。
        @w 1
        L切: ねえ、旅人さん。さみしく なったら、なにを すれば いいと 思う？`); const q = await g.ui.choose(['うたを うたう', 'へたでも、スープを つくる', '手紙を 書く']); g.save.flags.q2 = q; await talk(g, W, [`
        L微: うた。……そっか。へたでも、だれも きいてないし。
        L笑: きいてたら、もっと いいのにね！`, `
        L微: スープ。……うん。おなかが すいてると、もっと さみしいもんね。
        L笑: 六十年も つくったら、さすがに うまく なるよ！`, `
        L驚: 手紙？ だれに？ ……あ。
        L微: 六十年後の、あなたに。……うん。それ、いい。すごく いい。`][q]); await talk(g, W, `
        L: じゃあ、それを する。きめた。
        @w .8
        L微: ……ちょっと、こわく なくなった。
        L: あのね。お母さんは、わたしが 小さい とき、いなくなっちゃったんだけど。
        L微: 名前だけは、おぼえてるの。『リタ』って いうんだ。……きれいな 名前でしょ。
        @w 1.6
        : （……リタ。）
        : （ばあちゃんの、名前だ）
        @w 1
        L: ……旅人さん？ どうしたの？
        ? ……いい 名前だね
        L笑: うん！ いつか、つかわせて もらおうかな。なんてね。
        L: ねえ、もう一回、あの うたを おしえて。
        L: ぜんぶ、おぼえて 帰りたいの。`); await playSong(g); humOff(g, .4); l.say(2.6); await g.wait(3.2); await talk(g, W, `
        L笑: どう？ いま、ぜんぶ あってたよね！？
        ? かんぺき／さいごの 一音が……
        0> L笑: やったあ！ ……えっ、ほんとうは？ はずれてた？ もう！
        1> L照: ……さいごの 一音は、わたしの 味 なの！
        L眠: ……ふあ。
        L眠: 旅人さんが いると、よく ねむれるなあ。
        L眠: ……おやすみ。また、あした。`); diary(g, 'afraid'); await out(g, '#000', 2); }, cut: 1 },
  feast: { name: 'さいごの 夕ごはん', recap: 'みんなが すこしずつ、スープの 材料を もって きて くれた。今夜は、村で みんなと 夕ごはん。あしたの 夕方、四つの 鐘を 鳴らす。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: NIGHT }); g.peace = true; g.noWild = true; const c = await campfire(g, -150, 160); this.c = c; at(g, V(-140, 0, 152.5), c); await withElsie(g, -141.4, 151.4); const P = this.P = {}; const A = [['johan', -147.4, 157.6, 'ヨハン'], ['roi', -146.9, 159.6, 'ロイ'], ['nagi', -152.4, 157.6, 'ナギ'], ['tosan', -153.6, 159.4, 'ナギの 父'], ['post', -152.8, 162.6, '郵便屋'], ['merchant', -157.5, 154.5, '旅の 商人'], ['woman', -148.6, 163.0, '村の 人'], ['kid', -146.2, 161.8, '村の 子']]; for (const [n, x, z, q] of A) P[n] = await g.person(n, x, z, { name: q, to: c, emo: { fun: .6 } }); g.thing({ who: P.merchant, pos: () => P.merchant.pos, dy: 1, r: 2.4, label: '買い物を する', use: () => shop(g, P.merchant, 'あすは 大いくさ ですね。したくは いいですか？') }); g.snd.music('hope', { v: .55 }); g.fieldMusic = null; g.lockMusic = true; const po = propMesh('cpot', 1.0); po.position.set(c.x, c.y + .32, c.z); g.stage.scene.add(po); g.thing({ m: po, r: 0, pos: () => c }); },
    async run(g) { const l = g.elsie, P = this.P, W = { L: l, G: P.johan, R: P.roi, N: P.nagi, T: P.tosan, Y: P.post, K: P.kid, A: P.woman }; g.noSword = true; g.peace = true; await talk(g, W, `
        N笑: あ！ 来た！ ねえちゃん、旅人さん、おそいよ！
        A笑: 村に、こんなに 人が あつまるなんて。……戦の まえ みたい。`); await useAll(g, 'みんなと 話そう', [{ pos: () => P.nagi.pos, label: 'ナギと 話す', dy: 1, do: () => talk(g, W, `
        N: 海の 鐘は、とうちゃんと 二人で 鳴らすんだ！
        T: あしたの 夕方、日が しずむ とき。……もう、まよいません。
        N: ……なあ、旅人さんは、終わったら 帰っちゃうの？
        ? うん。家に 帰る
        N微: そっか。じゃあ、だれかが「おかえり」って 言うんだな。いいな！`) }, { pos: () => P.johan.pos, label: 'ヨハンと 話す', dy: 1, do: () => talk(g, W, `
        G: おれと ロイは、今夜 砦へ のぼる。
        R笑: こいつ、さっきから 三回も「足が ふるえて ない」って 言ってるんですよ。
        G苦: 言うな！ ……ふるえてるよ。わるいか。
        R: わるくない。おれも、ふるえてる。
        G微: ……へへ。じゃあ、二人なら ちょうど いいな。`) }, { pos: () => P.post.pos, label: '郵便屋と 話す', dy: 1, do: () => talk(g, W, `
        Y: 森の 鐘は、わたしが 鳴らします！ 道なら だれより しってますから。
        Y微: ……モックさんの 心、ですよね。大切に 鳴らします。
        Y: 「とどかない 音は、ない」。……いま、つくりました。`) }]); l.busy = 1; await Promise.race([l.walkTo(V(-150.6, 0, 157.8)), g.wait(5)]); l.faceTo(this.c); g.snd.music('camp', { v: .7, in: 2 }); await go(g, 'たき火の そばに すわろう', V(-149.2, 0, 157.6), 2.0); await talk(g, W, `
        L: えっと……。みなさん。スープ、できました。
        @s sip
        @w .8
        G苦: ………………にがい。
        N苦: ……うえ。
        R笑: おれは、すきですよ。砦の めしより うまい。
        K: おかわり！
        L泣: ……え。おかわり？ いま、おかわりって 言った！？
        T微: あたたかい スープは、それだけで いいものだ。
        G微: 泣き虫。……あしたも、つくれよ。のんで やるから。
        : （「うむ、いつもの 味じゃ」。／　……ヨハンじいさんの 声が、きこえた 気が した）
        L泣: ……うん！ まいにち、つくる！`); await out(g, '#000', 1.4); at(g, V(-141.6, 0, 150.2), V(-120, 0, 135)); l.pos.set(-140.2, height(-140.2, 149.4), 149.4); l.stop(); l.basePose = 'idle'; l.setPose('idle'); l.faceTo(g.player.head); l.look = () => g.player.head; g.player.lock = 0; for (const k of ['nagi', 'tosan', 'johan', 'roi', 'post']) g.dismiss(P[k]); await g.player.fade(0, 1.4); await talk(g, W, `
        : みんなが、それぞれの 鐘へ 出発した。
        L: ……しずかに なったね。
        L微: ねえ。もう 一つだけ、きいても いい？
        L切: もし……。もし、ずっと 会えなかった 人に、また 会えたら。
        L: いちばん さいしょに、なにが したい？`); const q = await g.ui.choose(['「ただいま」と 言う', 'いっしょに 星を 見る', 'ずっと 手を つないで いる']); g.save.flags.q3 = q; await talk(g, W, [`
        L微: ……うん。わたしも、それが いちばん ききたい。`, `
        L微: 星。……百こめの 星、いっしょに 見つけたいな。`, `
        L照: ……ずっと？ ふふ。手が、つかれちゃうよ。`][q]); await talk(g, W, `
        L: ……よし。
        L: あしたは、泣かないよ。ぜったい。
        ? うそだ／やくそく？
        L笑: ……がんばる、だけは やくそくする！`); know(g, 'あしたの 夕方、丘・海・山・森の 四つの 鐘を いっしょに 鳴らす'); diary(g, 'feast'); await out(g, '#000', 2); }, cut: 1 },
  army: { name: '四つの 鐘', recap: 'ナギと 父は 海へ、ヨハンと ロイは 山へ、郵便屋は 森へ。あなたと エルシーは、丘の 鐘へ。影の 軍が、さいごの 力で おしよせる。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: { ...EVENING, tint: '#f0c0b4', sunI: 3.0 } }); at(g, V(-64, 0, 90), V(-90, 0, 110)); await withElsie(g, -62.2, 91.4); await statue(g, { moss: 1 }); for (const [x, z] of [[-70, 97], [-77, 89], [-58, 98]]) await g.person('soldier', x, z, { name: '兵士', pose: 'guard', to: V(-92, 0, 112), talk: ['丘は、わたしたちが まもります！'] }); g.lockMusic = true; g.snd.music('war', { v: .95 }); },
    async run(g) { const l = g.elsie, W = { L: l }; g.noWild = true; await talk(g, W, `
        L: 日が、しずむ。……みんな、もう ついてるかな。
        兵士: 来たぞ！ 影の 軍だ！ 数が……数えきれない！
        L怒: 鐘が ぜんぶ そろうまで、ここを まもろう！`); g.snd.music('battle', { in: .1 }); await fight(g, [['kage', -90, 106], ['kage', -86, 110], ['kage', -94, 101], ['tomo', -92, 108]], { quiet: 1 }); await talk(g, W, `
        @s bell 294
        @w 1.2
        L驚: ……！ 南の 海！ 昼の鐘だ！
        L笑: ナギ、ついたんだ！`); await fight(g, [['kage', -90, 104], ['kage', -84, 111], ['tomo', -92, 108], ['tomo', -80, 114], ['kage', -96, 98]], { quiet: 1 }); await talk(g, W, `
        @s bell 220
        @w 1.2
        L笑: 北の 山！ 夜の鐘！ ヨハン！ ロイさん！
        兵士: 影が、弱って きた！`); await fight(g, [['kage', -88, 106], ['kage', -82, 112], ['yuki', -94, 104], ['kino', -78, 114], ['kage', -96, 100]], { quiet: 1 }); await talk(g, W, `
        @s bell 330
        @w 1.2
        L泣: 森の……朝の鐘。モック！
        L: あと 一つ。わたしたちの 鐘！`); g.sfx('roar'); const m = await boss(g, 'shogun', -88, 108, kage2(), { hits: 56, pow: .22, lv: g.st.lv }); await talk(g, W, `
        影の 大将軍: ……ナラスナ。アシタヲ、ヨブナ……！
        L怒: 鐘の まえに 立ちふさがって……！ 旅人さん、いこう！`); g.player.bound = { x: -76, z: 97, r: 24 }; await m.begin(); g.player.bound = null; g.peace = true; const bp = V(MP.bell[0], 0, MP.bell[1]); l.busy = 1; { const q = Bpos(-.9, .7); if (Math.hypot(l.pos.x - q.x, l.pos.z - q.z) > 9) { const a = Bpos(-3.6, 4.6); l.pos.x = a.x; l.pos.z = a.z; } l.walkTo(q, { speed: 3 }); } await go(g, 'さいごの 鐘、丘の「夕の鐘」を 鳴らそう！｜四つ そろえば、影は 消える', bp, 1.7); l.setPose('rope'); await talk(g, W, `
        L切: ……ミアちゃん。ごめんね。
        @w 1
        L怒: お父さん、見てて。……せーの！`); await g.pullRope(1); for (const f of [294, 220, 330]) { g.sfx('bell', f); await g.wait(.35); } g.snd.music('theme', { v: .95, in: 1 }); await g.wave(V(bp.x, 36, bp.z), { sec: 6, r: 760, g0: 0, g1: 0, col: '#ffd27a' }); l.setPose('up').express({ joy: 1 }); await talk(g, W, `
        : 四つの 鐘の 音が、ひとつに なって、／島の はてまで ひろがって いく。
        : 影の 軍が、夕もやの ように／消えて いった。
        兵士: 勝った……！ 勝ったぞーーっ！！
        L泣: ……やった。やったよ、旅人さん！
        @w 1`); l.setPose('idle'); know(g, '四つの 鐘が そろい、六十年まえの 影の 軍は 消えた'); g.save.flags.four4 = 1; diary(g, 'four'); await talk(g, W, `
        L微: …………。
        L切: 鐘……鳴っちゃったね。`); await out(g, '#fff', 2); }, cut: 1 },
};
