// 第三章の 追加：止まった 城の 書庫。待ったまま 止まった 人たちと、四つの 鐘
import { T, V, U, L, TREE, ask, at, diary, fight, flag, go, item, know, meet, out, propMesh, solved, talk, use, useAll, vr, withElsie } from './lib.js'; import { chimes, lever } from './gim.js'; import { VIEW, TOWN, townEye, sheet } from './stage.js'; import { rel } from './ch0.js'; import { MP, FU, chapter, where, handsFade, through, treeP, height } from './lib.js';
export const stopped = async (g, n, x, z, o = {}) => { const p = await g.person(n, x, z, { name: '', look: false, ...o }); for (let i = 0; i < 30; i++) p.update(.05, null); p.frozen = 1; return p; };
/** 字の ほって ある 石 */
function stele(g, p, to, L) { const G = new T.Group(), m = new T.Mesh(new T.BoxGeometry(1.0, 1.35, .24), new T.MeshLambertMaterial({ color: '#8f8c92' })), S = sheet(g, .92, 1.26, 512); m.position.y = .55; m.castShadow = true; G.add(m); S.draw((x, W, H) => { x.fillStyle = '#8b888e'; x.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 10},.05)`; x.fillRect(Math.random() * W, Math.random() * H, 3 + Math.random() * 16, 2 + Math.random() * 5); } x.textAlign = 'center'; L.forEach((t, i) => { x.font = `700 ${i === 1 ? 104 : 66}px "Kaisei Decol",serif`; for (const [d, c] of [[4, 'rgba(255,255,255,.45)'], [0, '#38343c']]) { x.fillStyle = c; x.fillText(t, W / 2, H * (.24 + i * .27) + d, W - 60); } }); }); S.m.material = new T.MeshLambertMaterial({ map: S.m.material.map }); S.m.position.set(0, .55, .122); G.add(S.m); G.position.set(p.x, height(p.x, p.z) - .08, p.z); G.rotation.y = Math.atan2(to.x - p.x, to.z - p.z); G.rotation.x = -.06; g.stage.scene.add(G); g.thing({ m: G, r: 0, pos: () => G.position }); g.world.solid.add(g.world.solid.cells, { x: p.x, z: p.z, r: .55, y0: G.position.y - 1, y1: G.position.y + 2 }, 1); return G; }
/** 色の ある 丘（木の まわりだけ、時が ながれて いる） */
const grayHill = async (g) => { await g.era('gray', { tree: TREE.gray, field: false }); U.uWaveC.value.set(MP.tree[0], 40, MP.tree[1]); U.uWaveR.value = 17; U.uGrayIn.value = 0; U.uGray.value = .92; };
export const ch3 = {
  // ───────── 町が、できなかった 未来。「……しってたの？」
  c3: { name: '鐘の 鳴らない 未来', recap: 'ミアを なくした オルドは、時を 止める ために、時計を 黒い 塔に かえた。塔の 時計が うごき、ふたりは また、べつの 時代へ 引っぱられた。', async set(g) { await grayHill(g); at(g, VIEW, TOWN); const p = rel(1.1, -1.2); const l = await withElsie(g, p.x, p.z); l.free = 1; g.snd.music('gray', { v: .7 }); g.fieldMusic = null; for (const [n, f, r, po] of [['man2', 24, 2.0, 'idle'], ['boy', 19.6, 3.6, 'wave'], ['woman2', 21.5, 4.6, 'point'], ['johand', 28, .6, 'reach']]) { const q = rel(f, r); await stopped(g, n, q.x, q.z, { pose: po, to: V(MP.tree[0], 0, MP.tree[1]) }); } this.slab = stele(g, V(-73.4, 0, 82.4), treeP, ['八〇〇年 秋', 'エルシー', 'いなくなる']); },
    async run(g) { const l = g.elsie, pl = g.player, W = { E: l }; g.noWild = true; g.noSword = true; pl.lock++; await g.wait(1); await talk(g, W, `
        E悲: ……さむい。
        E: ねえ、旅人さん。……音が、しない。`); await g.dir.show(townEye, { sec: 4, fov: 46 }); await talk(g, W, `
        : 灰が、空の とちゅうで 止まって いる。／小さな 屋根が、灰に うまって いる。
        E悲: あれ……ヨハンの 家だ。わたしの、村だ。
        : （町が、ない。／　……ちがう。ここでは、町が、できなかったんだ）`); pl.lock--; await chapter(g, '第三章　鐘の 鳴らない 未来', '八〇一年の まま\n止まって しまった 世界'); await where(g); l.faceTo(treeP); await talk(g, W, `
        E驚: 旅人さん、うしろ！ 丘の 木だけ、色が ある！`); await go(g, '色の ある 木へ 行こう｜ほかの ものは、ぜんぶ 止まって いる', treeP, 5.4); await talk(g, W, `
        E: この木……ミアちゃんの 種だ。
        E微: わたしたちが うえた 種が、こんなに 大きく なったんだ。
        : （せくらべの 木だ。まいとし、ばあちゃんが 傷を つけて くれた。／　……傷は、ひとつも ない）
        : （だれが 植えたか、だれも しらない 木。／　植えたのは、じぶんたちだった）`); know(g, '丘の 大きな 木は、ミアと うえた 種が そだった もの'); const slab = this.slab, st = slab.position; await use(g, V(st.x, 0, st.z), '石に ほられた 字を 読む', { goal: '鐘の あった 所の 石を 読もう｜字が ほって ある', dy: .6, r: 2.4 }); l.busy = 1; { const d = V(st.x - pl.head.x, 0, st.z - pl.head.z).normalize(); l.walkTo(V(pl.head.x + d.z * 1.1 + d.x * .5, 0, pl.head.z - d.x * 1.1 + d.z * .5), { near: .15, speed: 2.4 }); } { const D = () => Math.hypot(pl.pos.x - st.x, pl.pos.z - st.z); if (!vr(g)) { let q = 0; g.until((dt) => { const e = 2.0 - D(), w = Math.min(Math.max(0, e), dt * 1.6), k = w / Math.max(.3, D()); pl.rig.position.x += (pl.pos.x - st.x) * k; pl.rig.position.z += (pl.pos.z - st.z) * k; return (q += dt) > 1.4 || e <= .02; }); } } await g.dir.show(() => V(st.x, st.y + .62, st.z), { sec: 1.6, fov: 46, keep: 1 }); g.snd.music(null, { out: 2 }); await talk(g, W, `
        石の 字: 「王国暦 八〇〇年 秋。／鐘守の 子 エルシー、鐘を とりもどす」
        石の 字: 「その 夕方、いなくなる」
        石の 字: 「あとに、鐘を 鳴らす 者 なし。／八〇一年。時、止まる」
        @w 1.6`); g.dir.end(); l.stop(); l.busy = 0; l.faceTo(st); await talk(g, W, `
        E: ……わたしだ。
        E: 「その 夕方、いなくなる」。……あの日だ。みんなで、鐘を はこんだ 日。
        @w 1.4`); l.faceTo(pl.head); l.look = () => pl.head; await talk(g, W, `
        E: 旅人さん。
        E: 六十年あとから、来たんだよね。
        E: ……しってたの？ わたしが、帰って こないって。`); const a = await g.ui.choose(['……しってた', '（うなずく）']); void a; await g.wait(.8); await talk(g, W, `
        E: ……いつから。
        ? はじめて 会った 日から
        E無: …………。
        @w 1.2`); await talk(g, W, g.save.flags.lie ? `
        E: 「つづけられるよ」って、言ったよね。お城の 夜に。
        E切: ……わたし、いなくなるのに。
        @w .8` : `
        E: お城の 夜。だまってたの……そういう ことだったんだ。
        @w .8`); await talk(g, W, `
        E怒: なんで、言わなかったの。
        E怒: わたし、ヨハンに「いってきます」も 言ってない。お父さんの いすも、日記も、そのままで……！
        E泣: 言って くれたら、手なんか、つかまなかったのに！
        @w 1.4`); const c = await g.ui.choose(['ごめん', 'こわがらせると、思った', '言うのが、こわかった']); await talk(g, W, [`
        E泣: ……あやまって ほしいんじゃ ない。`, `
        E泣: こわいよ！ いまの ほうが、ずっと こわいよ！`, `
        E泣: …………。`][c]); await g.wait(1); await talk(g, W, `
        E泣: ……うそ。
        E: しってても、つかんだ。わたし、きっと つかんだもん。
        E泣: ……それが、いちばん くやしい。`); const far = rel(4.6, 3.4); l.busy = 1; l.look = null; l.walkTo(far, { speed: 1.5 }); g.snd.music('memory', { v: .4, in: 3 }); await g.wait(3.4); await g.ui.say('', 'エルシーは、背中を むけて、\n丘の はしへ 歩いて いった。'); await g.wait(1.4); l.stop(); l.faceTo(TOWN); g.sfx('sparkle'); g.sfx('hand', 700); pl.buzz('left', .6, 400); pl.buzz('right', .6, 400); await handsFade(g, .34); await g.ui.say('', '手が、すけて いる。'); await g.ui.say('', '（八〇一年で 時が 止まったら、町は できない。\n　……自分も、生まれて こない）'); know(g, '鐘を 鳴らす 人が いないと、時は 八〇一年で 止まり、町も、あなたも うまれない'); await use(g, () => l.pos, 'エルシーを よぶ', { goal: 'エルシーの ところへ 行こう', r: 3.0 }); l.faceTo(pl.head); l.look = () => pl.head; g.dir.emote(l, '！', 1.6); l.express({ o: .8 }); await talk(g, W, `
        E驚: ……ちょっと。なに、それ。手が……！
        E泣: やだ。やだやだやだ、消えないで！`); await g.holdHand(l, 'right', async () => { await handsFade(g, .62, 1.4); await g.wait(.6); await talk(g, W, `
        E泣: ……おこってるよ。まだ、すっごく おこってるからね。
        E泣: だから……消えちゃ、だめ。
        ? うん／おこられに、もどって くる
        E: …………ばか。`); await handsFade(g, 1, 1.4); }); l.express({ sorrow: .3 }); await talk(g, W, `
        @w .6
        E: 鐘を 鳴らす 人が いないから、こう なったんだよね。
        E怒: じゃあ、なにか 方法が ある はず。お城の 書庫に、島の できごとが ぜんぶ 書いて あるって、お父さんが 言ってた。
        E: 行こう。……けんかの つづきは、あとで する。`); solved(g, '鐘を とりかえした 女の子は、なぜ 帰って こなかったのか'); await out(g); }, cut: 1 },
  books: { name: '止まった 城の 書庫', recap: '鐘を 鳴らす 人が いなくなり、八〇一年で 時が 止まった 未来。どうすれば いいのか、お城の 書庫で しらべる。', async set(g) { const D = this.D = await g.enter({ theme: 'hall', era: 'gray', gates: 'XY', map: `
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
        L: 八〇一年まで なら、記録が ある はず。……なにか、わかるかも。`); await lever(g, S.L, 0, { goal: 'レバーを 引いて、書庫の 門を あけよう｜時を うごかす 方法を しらべる' }); await g.openGate('X'); await go(g, '書庫へ 入ろう', V(D.X(9), D.Y, D.Z(3)), 2.2); g.sfx('roar'); await fight(g, [['kage', D.X(12), D.Z(2), Y], ['tomo', D.X(14), D.Z(3), Y], ['tomo', D.X(11), D.Z(4), Y]], { note: '影が、記録を まもって いる！' });
      const bk = (c, r) => V(D.X(c), D.Y, D.Z(r) + (r < 3 ? .9 : -.9)); await useAll(g, 'のこされた 記録を 読もう', [
        { pos: bk(9, 1), label: '青い 本を 読む', r: 2.3, do: () => talk(g, W, `
          記録: 「港の 記録。八〇〇年 秋。／ナギと いう 子が、父の 船を 待って いる」
          記録: 「冬。まだ 待って いる」
          記録: 「八〇一年 春。まだ、待って いる」
          @w .8
          L切: ……この あと、時が 止まったんだ。
          L悲: じゃあ、この子は いまも、待ってる とちゅうの まま。`) },
        { pos: bk(12, 5), label: '白い 本を 読む', r: 2.3, do: () => talk(g, W, `
          記録: 「北の 砦の 記録。八〇〇年 秋。／兵士 ロイ、仲間を かばい、雪の 中に 立つ」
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
        記録: 「丘の 記録。八〇〇年 秋。／影の 軍、鐘と 鐘守を うばう」
        記録: 「鐘守は、さいごまで ひもを はなさなかった」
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
        L切: ……お父さんの、うただ。`); const b = S.B; const bm = propMesh('tome', 2.2); bm.position.set(b.x, D.Y + .9, b.z); const tb = new T.Mesh(new T.CylinderGeometry(.5, .6, .9, 14), new T.MeshLambertMaterial({ color: '#8c8a94' })); tb.position.set(b.x, D.Y + .45, b.z); g.stage.scene.add(tb, bm); g.thing({ m: tb, r: 0, pos: () => b }); g.world.solid.add(g.world.solid.cells, { x: b.x, z: b.z, r: .6, y0: D.Y - 1, y1: D.Y + 2 }, 1); await use(g, b, '古い 本を ひらく', { m: bm, goal: '台の 上の 古い 本を 読もう', dy: 1.1 }); g.snd.music('memory', { v: .6, in: 2 }); await talk(g, W, `
        『四つの 鐘の 書』: 「丘に 夕の鐘。海に 昼の鐘。／森に 朝の鐘。山に 夜の鐘」
        『四つの 鐘の 書』: 「夕の鐘が 鳴れば、時は 一日 すすむ」
        『四つの 鐘の 書』: 「四つ そろえば、その 音は 島の はてまで／とどき、あらゆる 影を はらう」
        L驚: 四つ……！ 丘の 鐘の ほかに、三つも あったんだ。
        L: 海に、ナギ。山に、ロイさん。森に、モック。
        L驚: ……三人とも、鐘の そばで 待ってる！
        L怒: わたしの 時代に もどって、鐘を ぜんぶ 鳴らせば いいんだ。
        L微: そしたら、影の 軍も きえて、三人の ことも たすけられる！`); know(g, '四つの 鐘（丘・海・森・山）が そろうと、島じゅうの 影が 消える'); know(g, '海の ナギ、山の ロイ、森の モックが、待った まま 止まる'); solved(g, '待ったまま 止まって いる 三人を、どうすれば 助けられるか'); g.save.flags.four = 1; await talk(g, W, `
        @w .8
        L切: ……でも。その あとの 鐘は、だれが 鳴らすんだろう。
        L: ううん。なんでも ない。もどろう、丘へ。`); await out(g); }, cut: 1 },
  // ───────── たき火：帰る、と きめる
  fire: { name: '二万一千九百十五回', recap: '木を ねらう 時計の 番人を たおした。エルシーは、なにかを 決めた 顔を して いる。', async set(g) { await grayHill(g); at(g, V(-66.5, 0, 80), V(-70, 0, 78)); await withElsie(g, -64, 80); },
    async run(g) { const l = g.elsie, pl = g.player, W = { E: l }; g.noWild = true; g.noSword = true; g.peace = true; const c = V(-68.6, 0, 80.5), fp = propMesh('firepit', .7); FU.uClr.value.set(c.x, c.z, 1.9); fp.position.set(c.x, g.world.ground(c.x, c.z, 60) - .02, c.z); g.stage.scene.add(fp); g.thing({ m: fp, r: 0, pos: () => c }); g.fx.still = 0; g.fx.em = [...g.fx.em, { type: 'fire', p: fp.position.clone().setY(fp.position.y + .25), s: .5 }]; g.snd.music('farewell', { v: .6, in: 3 }); l.busy = 1; await Promise.race([l.walkTo(V(-70.2, 0, 81.2)), g.wait(4)]); l.stop(); l.faceTo(c); l.basePose = 'sit'; l.setPose('sit').express({ sorrow: .2 }); await go(g, 'たき火の そばへ 行こう', c, 2.2); pl.lock++; await g.wait(1.4); l.look = () => pl.head; await talk(g, W, `
        E: ……けんかの つづき、していい？
        ? いいよ
        E: 「言ってくれたら、手なんか つかまなかった」って、言ったでしょ。
        E切: あれ、いちばん 言っちゃ いけない ことだった。……ごめん。
        ? こっちも、だまってて ごめん
        E微: うん。……これで、おしまい。
        @w 1.4
        E: それでね。きめた ことが あるの。
        E: わたし、帰る。……自分の 時代に。
        E: ナギも、ロイさんも、モックも、鐘の そばで 待ってる。四つの 鐘を 鳴らして、みんなを 助けて。
        E: そのあとは……わたしが、鐘を 鳴らす。
        E: まいにち、夕方に。あなたが 生まれる 日まで。あなたが、旅に 出る 日まで。`); const q = await g.ui.choose(['六十年も？', 'ひとりで？']); await talk(g, W, q ? `
        E微: ひとりだけど……ひとりじゃ ないよ。` : `
        E微: うん。二万一千九百十五回。……さっき、かぞえたんだ。`); await talk(g, W, `
        E: だって、一回 鳴らす たびに、
        E笑: あなたの いる あしたに、一日 近づくんだから。
        @w 2
        : （「帰って こなかった」のでは、なかった。／　……この子は、帰るんだ）
        : （じゃあ、どうして 町の 人は みんな、／　「帰って こなかった」と 言うのだろう）`); ask(g, 'エルシーは 自分の 時代へ 帰る。なのに、なぜ「帰って こなかった」と つたわって いるのか'); await talk(g, W, `
        E: でもね。鈴の 光が、もう 弱いの。
        E: 石の輪を ひらけるのは……たぶん、あと 四回。
        E: 一回めで、わたしの 時代へ。さいごの 一回で、あなたは 自分の 時代へ。
        E: のこりの 二回は、とって おこう。きっと、いる ときが 来る。
        @w .8
        E切: ぜんぶ つかったら……もう、いっしょに 旅は できないね。`); know(g, '石の輪を ひらけるのは、あと 四回'); await g.wait(1.2); await talk(g, W, `
        E笑: ほら、そんな 顔 しない！ 行こう、旅人さん。`); know(g, 'エルシーは 自分の 時代へ 帰り、まいにち 夕方の 鐘を 鳴らすと きめた'); pl.lock--; l.basePose = 'idle'; l.setPose('idle'); l.busy = 0; await through(g, 'ring', 'war', { goal: '石の輪を くぐろう｜エルシーの 時代へ 帰って、三人を 助ける' }); }, cut: 1 },
};
