// 序章：村の 朝。あたりまえの 一日の はじまり（あとで ぜんぶ、意味が かわる）
import { MP, HOME, local, height, V, T, U, BABA, L, TREE, ask, at, field, know, people, vr, talk, go, use, useAll, meet, item, propMesh, humOff } from './lib.js'; import { carry, seek } from './gim.js';
export const ch0 = {
  chores: { name: '村の 朝', recap: '十八の 誕生日の 朝。ばあちゃんに、丘の「時の鐘」を 鳴らす ことを たのまれた。', async set(g) { await g.era('now', { tree: TREE.now, field: false }); g.peace = true; await people.now(g); field(g, 'village'); g.player.bell.visible = true; at(g, local(HOME, .3, 6.2), local(HOME, 0, 3)); const h = local(HOME, 0, 4.4); this.b = await g.person('baba', h.x, h.z, { name: BABA, old: 1, yaw: HOME.ry }); const n = V(-139.5, 0, 172.5); this.n = await g.person('nagiold', n.x, n.z, { name: 'ナギじいさん', old: .5, to: V(-150, 0, 168) }); this.k = []; for (const [x, z, s] of [[-176, 153, .95], [-120.5, 181, 1.05], [-137, 147.5, .9]]) { const k = await g.person('kid', x, z, { name: '村の 子', scale: s, to: V(-150, 0, 165), pose: 'kneel' }); this.k.push(k); } },
    async run(g) { const b = this.b, G = g.people.find((p) => p.gid === 'johanold'), W = { B: b, G, N: this.n, K: this.k[0], K2: this.k[1], K3: this.k[2] }; g.noSword = true;
      await talk(g, W, `
        B: ああ、ちょっと まっておくれ。
        B微: 丘へ 行く まえに、この スープを ヨハンじいさんに とどけて やって くれるかい。
        B: 井戸の そばに いるから。……こぼすんじゃ ないよ。`); meet(g, 'baba');
      const pot = propMesh('cpot', .62), hp = b.handPos('right').clone(); hp.y -= .1; await carry(g, pot, hp, G.pos.clone().add(V(-.9, 0, .4)), { goal1: 'ばあちゃんから スープを うけとろう', goal2: '井戸の そばの ヨハンじいさんに とどけよう', label: 'スープを うけとる', put: 'スープを わたす', r: 2.4, r2: 2.6 }); G.faceTo(g.player.head);
      await talk(g, W, `
        G微: おお、すまんのう。どれ……。
        @s sip
        @w .7
        G苦: ………………にがい。
        G笑: うむ！ 六十年 かわらん 味じゃ。はじめの 年は もっと ひどくて、石かと 思ったがのう。
        ? なんで 六十年も つくってるの？／それでも 食べるんだ
        0> G: さあのう。わしも 一度 きいたんじゃが、わらう だけじゃった。
        0> G微: 「ちゃんと『おかえり』を 言うためだよ」とな。……だれに 言うんじゃろうな。
        1> G笑: 食べるとも。これを のまんと、一日が はじまらんのじゃ。
        1> G微: ばあさんは 言っておった。「おかえりを 言う 日の ための 練習」とな。
        G: そうじゃ、ナギの やつが おまえさんを さがしとったぞ。港から 魚を 売りに 来とる。`); meet(g, 'johan'); ask(g, 'ばあちゃんは、だれに「おかえり」を 言うのだろう');
      await go(g, 'ナギじいさんに あいさつしよう', this.n.pos, 2.4);
      await talk(g, W, `
        N笑: よう！ 十八だってな。大きく なったもんだ！
        N: 祝いだ、これを やる。海の 塩で つくった 薬さ。
        @i 薬草を 1こ もらった！
        N微: おれが おまえより ずっと 小さかった ころ、灯台の 下で とうちゃんの 船を まってたんだ。
        N: あらしで、だれもが「もう 帰らん」と 言った。
        ? 帰って きた？／それで？
        N笑: 帰って きたとも！ 「おかえり」って 言えた、あの日の ことは、六十年 たっても わすれねえ。
        N微: だから おれは、この 言葉が 世界で いちばん すきなのさ。`); g.st.herb = Math.min(9, g.st.herb + 1);
      const kid = g.people.find((p) => p.gid === 'kid' && !this.k.includes(p)) || this.k[0]; W.K = kid; await go(g, '村の 子に よばれて いる。行って みよう', kid.pos, 2.4); kid.faceTo(g.player.head);
      await talk(g, W, `
        K笑: ねえ、かくれんぼ しよう！ みんな もう かくれてるよ！
        K: ルールは ね、「もう いいよ」って 言ったら、見つかるまで ぜったい うごいちゃ だめ。
        ? 出て きても いいんじゃ ない？／きびしいね
        K: だめだよ！ むかしから、ずーっと そういう きまり なの！`);
      await talk(g, W, `
        : （いち、に、さん……。……きゅう、じゅう）
        村の 子たち: もう いいよー！`); const found = ['あーあ、見つかっちゃった！', 'えへへ。ここ、いい ところ だったのに！', 'もう！ くしゃみ しなければ 見つからなかった のに！']; let fi = 0; for (const k of this.k) k.setPose('kneel'); await seek(g, 'かくれて いる 三人を さがそう', this.k.map((k) => ({ who: k, do: async () => { k.basePose = 'idle'; k.setPose('up').express({ joy: .9 }); await g.say(k, found[fi++]); k.setPose('idle'); } }))); 
      const last = this.k.at(-1); W.K = last; await talk(g, W, `
        村の 子笑: ぜんいん 見つかった！ つよーい！
        村の 子: でもね、いちばん じょうず なのは、丘の 石の 人形 なんだよ。
        村の 子: ずーっと まえから かくれてて、まだ だれにも 見つけて もらって ないんだって。
        ? だれが 言ってたの？／見つけて あげたら？
        0> 村の 子: きみの ばあちゃん！
        1> 村の 子: だめなの。「見つける ひとは、もう きまってる」って、きみの ばあちゃんが 言ってた。
        : （丘の 木の 下の、コケだらけの 石の 人形の ことだ）
        村の 子笑: じゃあ、またね！ 鐘、がんばって！`); ask(g, '丘の 石の 人形を「見つける ひと」とは、だれか'); g.noSword = false; g.peace = false; } },
};
