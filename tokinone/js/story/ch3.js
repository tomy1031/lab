// 第三章の 追加：止まった 城の 書庫。待ったまま 止まった 人たちと、四つの 鐘
import { T, V, U, L, TREE, ask, at, diary, fight, flag, go, item, know, meet, out, propMesh, solved, talk, use, useAll, vr, withElsie } from './lib.js'; import { chimes, lever } from './gim.js';
export const stopped = async (g, n, x, z, o = {}) => { const p = await g.person(n, x, z, { name: '', look: false, ...o }); for (let i = 0; i < 30; i++) p.update(.05, null); p.frozen = 1; return p; };
export const ch3 = {
  books: { name: '止まった 城の 書庫', recap: '時が 止まった 百年後の 世界。エルシーが いないと、鐘が 鳴らず、時が 止まって しまう。どうすれば いいのか、城の 書庫で しらべる。', async set(g) { const D = this.D = await g.enter({ theme: 'hall', era: 'gray', gates: 'XY', map: `
##################
#P....###s..s..s##
#.....t##........#
#..o...X....o....#
#.....###........#
#.L...###s..s..s.#
#######t########.#
               #.#
        ########.#
        #........#
        t...C....#
        #........#
        ####Y#####
           #.#
         ###.####
         #.....#
         t..B..#
         #.....#
         #######` }), S = D.spots, Y = { y: D.Y }; at(g, S.P, V(D.X(4), D.Y, D.Z(4))); await withElsie(g, S.P.x + 1.2, S.P.z + 1.2, Y); g.snd.music('still', { v: .7 }); g.fieldMusic = null; g.lockMusic = true; await stopped(g, 'soldier', D.X(3), D.Z(2), { ...Y, yaw: 1, pose: 'guard' }); await stopped(g, 'man', D.X(10), D.Z(2) - .4, { ...Y, yaw: Math.PI, pose: 'think' }); await stopped(g, 'woman', D.X(13), D.Z(4) + .5, { ...Y, yaw: 0, pose: 'point' }); await stopped(g, 'kid', D.X(15), D.Z(3), { ...Y, yaw: -1.2, pose: 'sit' }); g.player.bell.visible = true; },
    async run(g) { const l = g.elsie, D = this.D, S = D.spots, W = { L: l }, Y = { y: D.Y }; g.noWild = true; await talk(g, W, `
        : 石の輪を くぐって、止まった お城へ 来た。
        L悲: 門番さんも、本を 読んでる 人も……みんな、止まってる。
        L: ここの 書庫には、島の できごとが ぜんぶ 書いて あるんだって。
        L: 801年まで なら……なにか わかるかも。`); await lever(g, S.L, 0, { goal: 'レバーを 引いて、書庫の 門を あけよう' }); await g.openGate('X'); await go(g, '書庫へ 入ろう', V(D.X(9), D.Y, D.Z(3)), 2.2); g.sfx('roar'); await fight(g, [['kage', D.X(12), D.Z(2), Y], ['tomo', D.X(14), D.Z(3), Y], ['tomo', D.X(11), D.Z(4), Y]], { note: '影が、記録を まもって いる！' });
      const bk = (c, r) => V(D.X(c), D.Y, D.Z(r) + (r < 3 ? .9 : -.9)); await useAll(g, 'のこされた 記録を 読もう', [
        { pos: bk(9, 1), label: '青い 本を 読む', r: 2.3, do: () => talk(g, W, `
          記録: 「港の 記録。800年 秋。／ナギと いう 子が、父の 船を 待って いる」
          記録: 「冬。まだ 待って いる」
          記録: 「801年 春。まだ、待って いる」
          @w .8
          L切: ……この あと、時が 止まったんだ。
          L悲: じゃあ、この子は いまも、待ってる とちゅうの まま。`) },
        { pos: bk(12, 5), label: '白い 本を 読む', r: 2.3, do: () => talk(g, W, `
          記録: 「北の 砦の 記録。800年 秋。／兵士 ロイ、仲間を かばい、雪の 中に 立つ」
          記録: 「その日より、砦の 時、うごかず」
          L驚: ロイ……。ヨハンの 友だちの 名前だ。`) },
        { pos: bk(15, 1), label: '緑の 本を 読む', r: 2.3, do: () => talk(g, W, `
          記録: 「深い 森の 記録。大きな 木の うろから、／ときどき 声が する」
          記録: 「声は いつも、おなじ ことを 言う。／『モウ、イイヨ』と」
          @w 1
          L驚: ……それって。
          L泣: モックだ。モック、まだ かくれてるんだ。
          L泣: ミアちゃんが「見つけるまで、うごいちゃ だめ」って 言ったから……！`) }]);
      l.setPose('idle'); await talk(g, W, `
        @w .6
        L切: みんな、だれかを 待ってる。
        L切: 待ったまま、止まっちゃったんだ。
        ? 助けに 行こう／どうすれば いい？
        L: ……うん。なにか、方法が ある はず。
        @w .8
        L切: …………もう 一さつ、あるね。「丘の 記録」。
        ? 読んで みよう／むりに 読まなくて いい
        L無: ……ううん。読む。`); await use(g, bk(15, 5), '黒い 本を 読む', { goal: 'エルシーと、黒い 本を 読もう', r: 2.5 }); l.faceTo(bk(15, 5)); g.snd.music(null, { out: 2 }); await talk(g, W, `
        記録: 「丘の 記録。800年 秋。／影の 軍、時の鐘の 舌を うばう」
        記録: 「鐘守は、ひもを はなさなかった。／その 朝、死す」
        @w 1
        記録: 「影の 主は、黒い 塔に 住む 男。／もとは、時計職人 だったと いう」
        @w 1.8
        L無: …………。
        : （お父さんの 日記に、書いて あった。／　「手から、油の においが した」）
        L切: ……あの 夜の、お客さん。
        L切: オルドさん、だったんだ。
        @w 1.4
        L悲: お父さん、スープを 出したんだよ。
        L怒: ……なのに。
        @w 1.8
        ? エルシー……／（となりに 立つ）
        L無: ……ごめん。いまは、しゃべりたく ない。
        : （エルシーは、泣かなかった。／　会って から、はじめての ことだった）`); g.snd.music('still', { v: .7, in: 3 }); know(g, 'エルシーの 父を うばったのは、オルドの 影の 軍だった'); solved(g, 'お父さんを たずねて 来た、油の においの 男は だれか'); diary(g, 'oil'); await talk(g, W, `
        @w .6
        L無: ……おくに、もう 一つ 部屋が ある。行こう。`); ask(g, '待ったまま 止まって いる 三人を、どうすれば 助けられるか'); await go(g, '書庫の おくへ 進もう', V(D.X(12), D.Y, D.Z(10)), 3.4); await talk(g, W, `
        L: とびらに、鐘の 絵が 四つ。……それに、小さな 鐘が ならんでる。
        : （順番に 鳴らす、しかけの ようだ。／　もしかして、あの うた？）`); const c = S.C; await chimes(g, [-2.7, -.9, .9, 2.7].map((x) => V(c.x + x, D.Y, c.z - .8)), { goal: '四つの 鐘を、鐘守の うたの 順番で 鳴らそう', hint: '低い 鐘から、だんだん 高く……\nうたを 思い出そう', ry: 0 }); await g.openGate('Y'); await talk(g, W, `
        L驚: ひらいた！ やっぱり、鐘守の うただ！
        L切: ……お父さんの、うただ。`); const b = S.B; const bm = propMesh('books', 2.2); bm.position.set(b.x, D.Y + .9, b.z); const tb = new T.Mesh(new T.CylinderGeometry(.5, .6, .9, 14), new T.MeshLambertMaterial({ color: '#8c8a94' })); tb.position.set(b.x, D.Y + .45, b.z); g.stage.scene.add(tb, bm); g.thing({ m: tb, r: 0, pos: () => b }); g.world.solid.add(g.world.solid.cells, { x: b.x, z: b.z, r: .6, y0: D.Y - 1, y1: D.Y + 2 }, 1); await use(g, b, '古い 本を ひらく', { m: bm, goal: '台の 上の 古い 本を 読もう', dy: 1.1 }); g.snd.music('memory', { v: .6, in: 2 }); await talk(g, W, `
        『四つの 鐘の 書』: 「丘に 朝の鐘。海に 昼の鐘。／森に 夕の鐘。山に 夜の鐘」
        『四つの 鐘の 書』: 「ひとつ 鳴れば、時は 一日 すすむ」
        『四つの 鐘の 書』: 「四つ そろえば、その 音は 島の はてまで／とどき、あらゆる 影を はらう」
        L驚: 四つ……！ 時の鐘の ほかに、三つも あったんだ。
        L: 海に、ナギ。山に、ロイさん。森に、モック。
        L驚: ……三人とも、鐘の そばで 待ってる！
        L怒: 六十年前に もどって、鐘を ぜんぶ 鳴らせば いいんだ。
        L微: そしたら、影の 軍も きえて、三人の ことも たすけられる！`); know(g, '四つの 鐘（丘・海・森・山）が そろうと、島じゅうの 影が 消える'); know(g, '海の ナギ、山の ロイ、森の モックが、待った まま 止まる'); solved(g, '待ったまま 止まって いる 三人を、どうすれば 助けられるか'); g.save.flags.four = 1; await talk(g, W, `
        @w .8
        L切: ……でも。わたしが 帰らないと、その あとの 鐘を、だれも 鳴らさない。
        L微: ううん。なんでも ない。もどろう、丘へ。`); await out(g); }, cut: 1 },
};
