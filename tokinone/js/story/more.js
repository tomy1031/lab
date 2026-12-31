// 物語の 厚み：橋の 人びと、オルドの 工房、止まった 港、帰らなかった 船、吹雪の 兵士、モックの 九百四十年、みんなの スープ、くりかえす きのう、六十年ぶんの お礼
import { MP, HOME, COT, Bpos, local, height, V, clamp, T, U, L, BABA, TREE, EVE, NIGHT, NOON, ask, at, bellAt, campfire, diary, field, fight, flag, go, humOff, item, know, meet, out, pal, people, propMesh, ringPos, solved, talk, treeP, use, useAll, vr, withElsie, slide } from './lib.js'; import { braziers, carry, fixBridge, lever, mkBoat, rewind, seek, windKey } from './gim.js'; import { stopped } from './ch3.js'; import { SNOW, snow } from './mount.js'; import { gear, ghost, MORN, petals } from './fin.js'; import { mail } from './mail.js'; import { ramp } from '../core/gfx.js'; import { shaft } from './stage.js';
const F = MP.fort, C = MP.light, R = MP.rock;
export const more = {
  // ───────── 第一章：橋の 人びと
  bridge: { name: '橋の 人びと', recap: 'ここは、六十年まえの 世界だった。エルシーと いっしょに、鐘と お父さんを とりかえしに、お城へ 向かう。', async set(g) { await g.era('war', { tree: TREE.war, field: false, bell: false }); at(g, V(-4, 0, 76), V(31, 0, 44)); await withElsie(g, -5.6, 77.4); field(g, 'war'); const P = this.P = {}; for (const [k, n, x, z, q, pose] of [['o', 'gran', 3.6, 52.6, '旅の おばあさん', 'kneel'], ['m', 'man2', 8.2, 58.6, '荷車の 男', 'hips'], ['k', 'boy', 1.8, 54.2, '泣いて いる 子', 'sitcry'], ['w', 'maid', 6.0, 60.6, '町の 娘', 'think']]) P[k] = await g.person(n, x, z, { name: q, pose, to: V(2, 0, 60), emo: { sorrow: .6 }, old: k === 'o' ? .6 : 0 }); },
    async run(g) { const l = g.elsie, P = this.P, W = { L: l, O: P.o, M: P.m, K: P.k, A: P.w }; g.noWild = true; await go(g, '橋を わたって、お城へ 向かおう｜鐘と お父さんは、お城に いる', V(4.6, 0, 57.2), 2.2); await talk(g, W, `
        L: あれ……人が いる。にげて きたのかな。
        M: とまれ！ ……なんだ、子どもか。橋の むこうは あぶないぞ。
        M悲: おれたちは、城へ にげようと したんだ。だが、門が しまって いて……もどって きた。
        M: 日は しずまないし、道は 影だらけだ。
        A悲: 村も、もう だめだって。……どこへ 行けば いいの。
        L切: …………。
        O: おなかが すいたねえ。この子も、朝から なにも 食べて いないんだよ。
        ? なにか できる ことは？
        M: 荷車が、橋を わたった 所で 影に おそわれた。……食べものは、ぜんぶ あの中だ。
        L怒: とって くる！ ね、旅人さん！`); const B = MP.bridge; g.noWild = true; await go(g, '橋の むこうの 荷車を とりもどそう｜みんな、朝から なにも 食べて いない', V(56, 0, 40.4), 5); await fight(g, [['kage', 64, 37], ['koke', 66, 42]], { note: '影の 兵が、荷車を とりかこんで いる！' }); await fight(g, [['kage', 68, 38], ['koke', 65, 44], ['koke', 63, 35]]); void B; const bp = V(63, 0, 41); bp.y = g.world.ground(bp.x, bp.z, 1e9); const b = propMesh('basket', 1.7); await carry(g, b, bp, V(4.6, height(4.6, 55.6), 55.6), { goal1: '食べものの かごを もとう', goal2: 'かごを、みんなの ところへ はこぼう', label: 'かごを もつ', put: 'かごを わたす', r2: 3.0 }); P.k.basePose = 'idle'; P.k.setPose('idle'); for (const p of Object.values(P)) p.express({ joy: .5 }); await talk(g, W, `
        K笑: パンだ！
        O微: ありがとう、ありがとうねえ。
        @w .6
        L: ……あの。村は、だめじゃ ないです。
        M: え？
        L: 家は、こわれちゃったけど。井戸は まだ つかえます。
        L: それに、兵士が ひとり、ちゃんと 村を まもってます。
        A: ひとり……？ つよい 人なの？
        ? つよいよ／こわがりだよ
        0> L笑: うん。……足は ふるえてるけど、にげないで 立ってるの。
        1> L笑: すごく こわがり。……でも、にげないで 立ってるの。
        O微: ……ふるえながら 立って いるのかい。それは、つよい 人だねえ。
        M: よし。……もどって みるか、村へ。
        K: おねえちゃんは、こないの？
        L: わたしは、鐘と お父さんを むかえに 行くの。
        L微: 鐘が 鳴ったら、日が しずむから。……そしたら、ちゃんと 夜が 来るから。
        K笑: うん！ まってる！
        M微: ……この パン、うまいな。おれも、こういうの やけたらなあ。`); for (const [k, x, z] of [['o', -30, 104], ['m', -28, 106], ['k', -31, 106], ['w', -27, 103]]) { P[k].busy = 1; P[k].walkTo(V(x, 0, z), { speed: 1.7 }); } await g.wait(1.4); await talk(g, W, `
        L切: ……えらそうな こと、言っちゃった。
        L切: まだ、いっかいも 鳴らせて ないのに。
        ? きっと 鳴らせる／いっしょに 鳴らそう
        L微: ……うん！ 行こう、お城へ！`); know(g, '橋で 会った 人びとが、ヨハンの いる 村へ もどった'); await go(g, '橋を わたろう', V(56, 0, 40), 5); const near = V(B[0] + 1, 0, B[1]); void near; await talk(g, W, `
        L: この 川の 水、六十年 たっても 流れてる？
        ? 流れてるよ
        L笑: そっか。……よかった。`); await out(g); }, cut: 1 },
  // ───────── 第二章：オルドの 工房
  work: { name: 'オルドの 工房', recap: '洞くつの「時の石」を 手に いれた。オルドの 工房で、時計の しあげを 手つだう。', async set(g) { await g.era('dawn', { field: false, look: EVE }); g.peace = true; const f = local(COT, -3.4, 8.2); at(g, f, local(COT, -3.4, 5.4)); await withElsie(g, local(COT, -1.4, 8.8).x, local(COT, -1.4, 8.8).z); const o = local(COT, -3.6, 5.0), m = local(COT, .6, 5.4), k = local(COT, 1.8, 5.8); this.o = await g.person('ordo', o.x, o.z, { name: 'オルド', to: f }); this.m = await g.person('mia', m.x, m.z, { name: 'ミア', to: f, emo: { joy: .5 } }); this.k = await g.moku(k.x, k.z, { to: f }); g.snd.music('home', { v: .6 }); g.fieldMusic = null; const p = this.cp = local(COT, -5.4, 6.0); p.y = height(p.x, p.z); const ck = propMesh('gclock', .95); ck.position.copy(p); ck.rotation.y = COT.ry; g.stage.scene.add(ck); g.thing({ m: ck, r: 0, pos: () => p }); g.world.solid.add(g.world.solid.cells, { x: p.x, z: p.z, r: .6, y0: p.y - 1, y1: p.y + 2 }, 1); this.ck = ck; },
    async run(g) { const l = g.elsie, o = this.o, m = this.m, k = this.k, W = { L: l, O: o, M: m, K: k }, p = this.cp; g.noSword = true; g.noWild = true; await talk(g, W, `
        O驚: これだ……！ ほんとうに、とって きて くれたのか。
        O微: ありがとう。……すまないが、もう すこしだけ 手を かして くれないか。
        O: 歯車が、三つ。わたしの 目では、もう 小さすぎてね。
        ? いいよ
        M笑: わたしも てつだう！
        O: ミアは すわって いなさい。……見て いて くれるのが、いちばんの 手つだいだ。`); const say = [`
        O: うまいものだ。……きみは、いい 手を して いる。
        M笑: おとうさんの 手はね、いつも あぶらの においが するの！
        O照: こら、ミア。
        @e L 驚
        @w 1.2
        : （エルシーが、オルドの 手を 見て いる）
        ? どうしたの？／（だまって いる）
        L切: ……ううん。なんでも ない。`, `
        O: ミアの 母親もね、この 音が すきだった。
        O切: チク、タク……。きいて いると、ねむくなると 言ってね。
        L切: ……お母さんは？
        O切: ミアが 二つの ときに。……さいごまで、わらって いた。
        O切: 「また あしたね」と 言って、ねむったんだ。
        @w 1.2
        M: わたしの「また あした」はね、おかあさんの まねなの！`, `
        O: これで、歯車は ぜんぶだ。`]; const sp = [local(COT, -7.6, 7.6), local(COT, 2.6, 8.6), local(COT, -1.0, 11.4)], nm = ['木の 根もとの 歯車を ひろおう', '花の かげの 歯車を ひろおう', '石の そばの 歯車を ひろおう']; for (let i = 0; i < 3; i++) { const q = sp[i]; q.y = height(q.x, q.z); const gm = gear(.17 + i * .03); gm.rotation.x = -1.2; await carry(g, gm, q, p.clone().add(V(0, 0, 0)), { y0: .18, h: .3, goal1: nm[i], goal2: '歯車を、オルドの 時計に はめよう', label: '歯車を ひろう', put: '歯車を はめる', r2: 2.4 }); gm.position.copy(p).add(V(Math.sin(COT.ry) * .42 + (i - 1) * .22 * Math.cos(COT.ry), 1.15 + (i % 2) * .2, Math.cos(COT.ry) * .42 - (i - 1) * .22 * Math.sin(COT.ry))); gm.rotation.set(0, COT.ry, 0); g.thing({ m: gm, r: 0, pos: () => p }); g.until((dt) => { gm.rotation.z += dt * (i % 2 ? 1.2 : -1.2); return !gm.parent; }); g.sfx('gear'); await talk(g, W, say[i]); } await talk(g, W, `
        @s clock 0
        @s clock 1
        M: あ！ チクと タクも、いっしょに 鳴ってる！
        L: チクと、タク？
        M笑: わたしの ともだち！ 五つの 誕生日に、おとうさんが つくって くれた、ふたごの 時計なの！
        O微: ねぼうすけの ミアを、おこす 係だ。……チクは せっかち、タクは のんびり。
        K: モックハ、ソノ ツギニ、ウマレ マシタ。
        O: モックの むねには、時の石の かけらが 入って いる。
        O: まえに いちどだけ、あの 洞くつで ひろった、小さな 石だ。だから この子は、ミアより ずっと 長く 生きる。
        @w 1
        M: じゃあ、モックは、ずーっと あしたまで いけるんだね！
        K: ……ミアモ、イッショデス。
        M笑: うん！
        @w 1.4
        O切: ……旅の 人。ひとつ、きいても いいか。
        O切: 時間は、おおければ おおいほど……よい ものだと、思うかね。
        ? そう 思う／それだけじゃ ない／わからない
        0> O微: ……そうだろう。そう、だよな。
        1> O: …………。
        1> O切: ……いや。わかって いる。わかって いるんだ。
        2> O切: ……わたしもだ。わからないから、手を うごかして いる。`); know(g, 'チクと タクは、オルドが ミアの 五つの 誕生日に つくった ふたごの 時計'); know(g, 'モックの むねには、時の石の かけらが 入って いる'); await talk(g, W, `
        M眠: ふあ……。
        O: ミア、すこし 横に なりなさい。夜に なったら、起こして あげる。
        M: ほんと？ やくそくだよ？ 二つめ、やるんだからね！`); await out(g); }, cut: 1 },
  // ───────── 第三章：止まった 港
  still: { name: '止まった 港', recap: '書庫で、二つの ことが わかった。四つの 鐘が そろえば、影は 消える。そして、エルシーの 父を うばったのは、オルドの 影だった。帰る まえに、エルシーは「待った まま 止まった 子」に 会いに 行く。', async set(g) { await g.era('gray', { tree: TREE.gray, field: false }); at(g, V(131.5, 0, 226), V(128, 0, 250)); await withElsie(g, 133, 225); g.snd.music('gray', { v: .7 }); g.fieldMusic = null; g.lockMusic = true; const n = this.n = await stopped(g, 'nagi', 128, 268, { yaw: 0 }); n.name = 'ナギ'; await stopped(g, 'man', 122.5, 244, { pose: 'point', to: V(128, 0, 262) }); await stopped(g, 'woman', 134, 240, { pose: 'think', to: V(128, 0, 262) }); const la = propMesh('lantern', .55); n.handPos('right', la.position); la.position.y -= .22; g.stage.scene.add(la); g.thing({ m: la, r: 0, pos: () => n.pos }); },
    async run(g) { const l = g.elsie, n = this.n, W = { L: l, N: n }; g.noWild = true; await talk(g, W, `
        : お城の 外の 石の輪から、南へ。／波の ない 海が、見えて きた。
        L悲: 波が……止まってる。
        L悲: 音が しない 海って、こんなに さみしいんだね。`); await go(g, '桟橋の ほうへ 歩こう', V(128, 0, 250), 4); g.sfx('roar'); await fight(g, [['kage', 124, 256], ['kage', 132, 256], ['tomo', 128, 252], ['kage', 121, 250]], { note: '影が、止まった 人たちの まわりを 歩いて いる！' }); await fight(g, [['tomo', 124, 244], ['tomo', 133, 246], ['ishi', 128, 242]]); await go(g, '桟橋の 先へ 行こう', V(128, 0, 266), 2.6); await talk(g, W, `
        L切: ……いた。この子だ。
        : 小さな 男の子が、火の 消えた あかりを 持って、／海を 見て いる。
        L悲: まだ、こんなに 小さいのに。
        L悲: ずっと、ここで……。`); await use(g, () => n.pos, 'あかりを しらべる', { goal: '男の子の あかりを しらべよう', r: 2.4 }); await talk(g, W, `
        : （ヒノの まほうを ためして みた。／　……火が、つかない。時が 止まって いるからだ）
        : （足もとに、紙が 一まい おちて いる）
        紙の 字: 「とうちゃんへ。／おれは ここに います。／くらかったら、名前を よんで ください」
        紙の 字: 「ずっと、います」
        @w 1.6
        L泣: …………。`); l.setPose('cry'); await g.wait(1.4); l.setPose('idle'); l.faceTo(n.pos); await talk(g, W, `
        L泣: ナギ。きこえないと 思うけど、きいて。
        L泣: わたしたち、これから そっちへ 行くからね。
        L怒: お父さんの 船、ぜったい、帰れる ように するから。
        L切: だから……もう ちょっとだけ、待ってて。
        @w .8
        ? ナギの となりで、海を 見る`); await g.wait(1.6); l.faceTo(g.player.head); await talk(g, W, `
        L: ……ねえ、旅人さん。
        L: 「待つ」って、止まってる ことだと 思ってた。
        L: でも、ちがうね。この子は 止まってるのに……ずっと、待ってる。
        L切: 待つのって、すごく、すごく、つよい ことなんだ。`); know(g, '止まった 港の ナギは、「ずっと、います」と 父に 手紙を 書いて いた'); await out(g); }, cut: 1 },
  // ───────── 第四章 海：帰らなかった 船
  wreck: { name: '帰らなかった 船', recap: '灯台の レンズは、あらしで われて しまった。新しい レンズを つんだ 船が、東の 浜に うちあげられて いると いう。', async set(g) { const D = this.D = await g.enter({ theme: 'sea', era: 'war', gates: 'XY', bridge: 'W', look: { fog: '#22303a', hemiS: '#c6d6e0', hemiG: '#80694e', glow: '#a8e4e0', pal: { moss: ['floor', '#8c6c4e', 4.2], cobble: ['floor', '#a08260', 3.4] } }, map: `
 #####t#####
 #....P....#
 #.c......b#
 #.........#
 ####.######
    #.#
 ####.#####t##
 #...........#
 #..b.....L..#
 #.~~~~......#
 #.~~~~..c...#
 #...........#
 ###X#########
   #.#
 ###.######
 #........#
 t..c.....#
 #.....2..#
 ######W###
      #W#
      #W#
 ######.###t##
 #...........#
 #..r........#
 t.....1.....#
 #.........b.#
 #...........#
 ######Y######
      #.#
    ###.###
    #..S..#
    #B....#
    #######` }), S = D.spots; at(g, S.P, V(S.P.x, D.Y, S.P.z + 9)); await withElsie(g, S.P.x + 1.4, S.P.z + .8, { y: D.Y }); g.snd.music('cave', { v: .7 }); g.fieldMusic = null; g.lockMusic = true; const ln = this.ln = new T.Mesh(new T.SphereGeometry(.24, 24, 16), new T.MeshStandardMaterial({ color: '#cfefff', roughness: .05, metalness: .1, emissive: '#5a9ab8' })); ln.scale.z = .45; ln.position.copy(S.S).y += 1.05; const cr = propMesh('crate', 1.1); cr.position.copy(S.S); g.stage.scene.add(ln, cr); g.thing({ m: ln, r: 0, pos: () => S.S }); g.thing({ m: cr, r: 0, pos: () => S.S }); const bk = this.bk = propMesh('tome', 1.5); bk.position.copy(S.B).y += .05; g.stage.scene.add(bk); g.thing({ m: bk, r: 0, pos: () => S.B }); },
    async run(g) { const l = g.elsie, D = this.D, S = D.spots, W = { L: l }, Y = { y: D.Y }; g.noWild = true; await talk(g, W, `
        : 浜に うちあげられた、大きな 船の 中。／木が、ぎい、と 鳴る。
        L悲: ……だれか、いますかー？
        @w 1
        L悲: ……へんじ、ないね。`); await go(g, '船の おくへ 進もう', V(D.X(5), D.Y, D.Z(7)), 2.6); await fight(g, [['kani', D.X(8), D.Z(7), Y], ['kani', D.X(10), D.Z(9), Y], ['kani', D.X(4), D.Z(8), Y]], { quiet: 1 }); await lever(g, S.L, 0, { goal: '船の レバーを 引いて、とびらを あけよう' }); await g.openGate('X'); await go(g, '下の 部屋へ', V(D.X(4), D.Y, D.Z(15)), 2.6); await fight(g, [['tomo', D.X(6), D.Z(16), Y], ['tomo', D.X(8), D.Z(15), Y], ['kage', S[2].x, S[2].z, Y], ['kage', D.X(8), D.Z(17), Y]], { quiet: 1 }); await fixBridge(g, D, 'W', V(D.X(7), D.Y, D.Z(17) + .5), { goal: 'おれた 床を、鈴で もとに もどそう', col: '#8a7a62' }); await go(g, 'さらに おくへ', V(D.X(6), D.Y, D.Z(22)), 2.6); await fight(g, [['kage', D.X(3), D.Z(24), Y], ['kage', D.X(9), D.Z(24), Y], ['kani', D.X(5), D.Z(26), Y], ['kani', D.X(10), D.Z(23), Y], ['tomo', S[1].x, S[1].z, Y]], { note: '影が、船に すみついて いる！' }); await g.openGate('Y'); await use(g, S.S, 'レンズを 手に とる', { goal: 'いちばん おくの 箱を しらべよう', r: 2.4 }); g.stage.scene.remove(this.ln); await item(g, '「灯台の レンズ」を 見つけた！'); await use(g, S.B, '船長の 日誌を 読む', { goal: '床に おちて いる 本を 読もう', dy: .4, r: 2.2 }); g.snd.music('memory', { v: .55, in: 2 }); await g.dir.show(() => V(S.B.x, S.B.y + .12, S.B.z), { sec: 1.0, fov: 44, keep: 1 }); await talk(g, W, `
        日誌: 「灯台の レンズを はこぶ。これが とどけば、／港の 船は みんな 帰れる」
        日誌: 「あらし。……舵が きかない。／レンズだけは、箱に つめて しばった」
        日誌: 「船員は みな、小舟で 先に 出した」`); g.dir.end(); await talk(g, W, `
        L切: ……船長さんは？
        日誌: 「マーサへ。／帰れなくて、すまない。／「待つな」とは、書けなかった」
        日誌: 「待って いて くれて、ありがとう」
        @w 2
        L泣: …………。
        L泣: マーサさんって……港の、おかみさんだ。
        @w 1
        L悲: 言った ほうが、いいのかな。
        L悲: 待ってる 人に……もう、帰らないって。
        ? 日誌を とどけよう／エルシーが きめて いい
        L切: ……うん。わたしが 言う。
        L切: わたしも、ほんとうの ことを、言って ほしかったから。`); know(g, '帰らなかった 船長は、レンズを まもり、妻の マーサに 日誌を のこした'); await out(g); }, cut: 1 },
  martha: { name: '待つ人、マーサ', recap: 'しずんだ 船で、灯台の レンズと、船長の 日誌を 見つけた。日誌は、港の おかみさん マーサへ 書かれて いた。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: EVE }); at(g, V(134.6, 0, 231), V(133.6, 0, 238.5)); await withElsie(g, 136.2, 230.4); g.snd.music('port', { v: .45 }); g.fieldMusic = null; g.lockMusic = true; this.w = await g.person('woman', 133.6, 238.5, { old: .2, gray: .5, name: 'おかみさん', to: V(134.6, 0, 231) }); await g.person('nagi', 128, 268, { name: 'ナギ', yaw: 0, look: false }); await mail(g); },
    async run(g) { const l = g.elsie, w = this.w, W = { L: l, A: w }; g.noWild = true; g.noSword = true; await go(g, 'おかみさんの ところへ 行こう', w.pos, 2.4); await talk(g, W, `
        A微: おや、おかえり。……どうしたんだい、そんな 顔して。
        L切: マーサさん。……これ、船の 中に ありました。
        @s page
        : おかみさんは、日誌を うけとって、／ゆっくり、ゆっくり 読んだ。
        @w 2.4
        A: …………。
        A微: ……あの人の 字だ。へたくそだねえ。
        @w 1.4
        A切: 半月、毎晩 ごはんを 二つ つくってた。
        A切: 「帰らない」って、だれも 言って くれなくてね。
        L泣: ごめんなさい……。わたし……。
        A: なんで あやまるんだい。
        A泣: ……ありがとう。やっと、泣ける。`); w.setPose('cry'); g.snd.music(null, { out: 2 }); await g.wait(3); w.setPose('idle').express({ fun: .4, sorrow: .4 }); await talk(g, W, `
        A切: ……「おかえり」は、言えなかったけど。
        A微: 「おつかれさま」って、言って やらなきゃね。
        A微: あんたの はこんだ レンズは、ちゃんと とどいたよって。
        @w 1.2
        L泣: ……はい。
        A: さあ、行きな！ はやく あかりを つけて おやり。
        A怒: あの子の 父ちゃんは、まだ 帰れるかも しれないんだ！`); w.setPose('point'); know(g, '待つ ことは、おわる ことも ある。マーサは「おつかれさま」と 言った'); meet(g, 'martha'); await talk(g, W, `
        @w .6
        L切: ……旅人さん。
        L切: 帰って こない 人も、いるんだね。
        ? うん
        L切: でも。待ってた ことは、なくならないんだ。
        L怒: 行こう、灯台へ！`); await out(g); }, cut: 1 },
  // ───────── 第四章 山：吹雪の 兵士たち
  storm: { name: '吹雪の 中の 声', recap: '北の 砦へ のぼる 山道。はげしい 吹雪に なった。どこかで、人の 声が する。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: { ...SNOW, den: .055, fog: '#dce4f0', fogSun: '#e8eef6' } }); at(g, V(118, 0, -166), V(134, 0, -190)); await withElsie(g, 116.6, -165); this.G = pal(g, await g.person('johan', 119.6, -164, { name: 'ヨハン', to: V(134, 0, -190) })); g.snd.music('snow', { v: .5 }); g.fieldMusic = null; g.lockMusic = true; snow(g, 3); let t = 0; g.until((dt) => { t -= dt; if (t < 0) { t = 3 + Math.random() * 3; g.sfx('wind'); } return this.off; }); this.off = 0; this.S = []; for (const [x, z, q] of [[133, -168, '若い 兵士'], [118, -190, 'ひげの 兵士'], [142, -186, '料理番の 兵士']]) this.S.push(await g.person('soldier', x, z, { name: q, pose: 'kneel', look: false })); },
    async run(g) { const l = g.elsie, G = this.G, S = this.S, W = { L: l, G }; g.noWild = true; await talk(g, W, `
        L驚: まっ白……！ なんにも 見えない！
        G: はなれるな！ この 吹雪で はぐれたら、もどれないぞ！
        ？？？: ……おーい……。
        L驚: いまの、声……？
        G: 砦から にげて きた 兵士だ！ まだ、生きてる！
        L: でも、こんなに まっ白じゃ、どこに いるか……。
        ? 鈴を 鳴らそう
        L驚: ……そっか！ むこうから、来て もらえば いいんだ！`); const txt = [`
        A: す、鈴の 音……？ こっちか！？
        A泣: 人だ……！ たすかった……！
        L: だいじょうぶ、だいじょうぶ。いっしょに 行こう。
        A: おれ、来月 結婚するんです。……それだけ 考えて、歩いてました。`, `
        A: ……まぼろしの 音かと 思ったわい。
        A: 足が もう うごかんのだ。先に 行け、わしは……。
        G怒: 立て！ おれが 肩を かす！ ……もう、だれも おいて いかない。
        A: ……おまえ、ヨハンか？ にげた、ヨハンか。
        @w .8
        G切: ……ああ。にげた、ヨハンだ。もどって きた。
        A微: ……そうか。よく、もどった。`, `
        A: その 音、あったかいなあ……。なべの ふたの 音に 似てる……。
        L: ねちゃ だめ！ おきて！
        A: 帰ったら、なべいっぱいの シチューを つくるんだ……。みんなの 分……。
        L微: うん。つくろう。わたしも、手つだうから！`]; for (let i = 0; i < 3; i++) { const s = S[i], p = V(s.pos.x + (g.player.pos.x - s.pos.x) * .30, 0, s.pos.z + (g.player.pos.z - s.pos.z) * .30); await go(g, `声の する ほうへ 進もう（${i}／3）`, p, 2.6); if (i) await fight(g, i === 1 ? [['yuki', p.x + 5, p.z - 4], ['yuki', p.x - 5, p.z - 3]] : [['kori', p.x + 5, p.z - 4], ['kori', p.x - 5, p.z - 5], ['yuki', p.x, p.z - 7]], { quiet: 1 }); g.ui.label(''); await use(g, () => g.player.pos, '鈴を 鳴らす', { r: 9, goal: 'ここで 鈴を 鳴らそう' }); for (let k = 0; k < 4; k++) { g.sfx('hand', 1046 + (k % 2) * 200); g.player.buzz('left', .5, 80); g.fx.ring(V(g.player.pos.x, g.player.pos.y + .2, g.player.pos.z), 3 + k * 2, '#ffe6a8', 1); await g.wait(.5); } s.basePose = 'idle'; s.setPose('idle'); await Promise.race([s.walkTo(V(g.player.pos.x + 1.4, 0, g.player.pos.z - 1.2), { speed: 2.2 }), g.wait(9)]); s.stop(); s.look = () => g.player.head; s.faceTo(g.player.head); await talk(g, { ...W, A: s }, txt[i]); pal(g, s); } const hc = V(134, 0, -196); await go(g, '岩かげの たき火へ、みんなを つれて いこう', hc, 5); const c = await campfire(g, 135, -198); await talk(g, { ...W, A: S[0], B: S[1], C: S[2] }, `
        : 岩かげで、火を おこした。／六人で かこむと、すこし せまい。
        C: ……なあ。帰ったら、なにが したい？
        A微: 結婚式。……はらが いっぱいに なるまで 食べたい。
        B: まごに、雪だるまを つくって やりたいのう。
        C微: おれは、シチューだ。
        L切: （……「あした したいこと」。／　ミアちゃんの ノートと、おなじだ）
        B: 若いの。砦に、ロイが いる。
        B切: わしらを にがす ために、一人で 残った。……たのむ。
        G怒: ……ああ。そのために、来たんだ。
        A: ここの 火は、わたしたちが まもります。帰りの 道しるべに、してください！`); void c; this.off = 1; know(g, '吹雪で まよった 三人の 兵士を、鈴の 音で みちびいた'); await out(g, '#fff', 1); }, cut: 1 },
  // ───────── 第四章 森：モックの 九百四十年
  m940: { name: 'モックの 九百四十年', recap: 'うろの おくで、モックを 見つけた。モックは、かくれて いた あいだの ことを、見せたいと いう。', async set(g) { const D = this.D = await g.enter({ theme: 'tree', era: 'war', gates: 'X', look: { hemiI: 1.9 }, map: `
 ####t####
 #...P...#
 #.......#
 #...A...#
 t.......t
 #.......#
 #...B...#
 t.......t
 #.......#
 #...C...#
 t.......t
 #.......#
 #...D...#
 t.......t
 ####X####
    #E#
    ###` }), S = D.spots; at(g, S.P, V(S.P.x, D.Y, S.P.z + 9)); await withElsie(g, S.P.x - 1.3, S.P.z + .6, { y: D.Y }); this.k = pal(g, await g.moku(S.P.x + 1.5, S.P.z + .8, { y: D.Y, moss: 1 })); g.snd.music('moku', { v: .65 }); g.fieldMusic = null; g.lockMusic = true; for (const k of 'ABCD') { const p = S[k]; shaft(g, p.x, D.Y, p.z + 1.3, D.H, { col: '#dcffa8' }).on(); g.fx.em = [...g.fx.em, { type: 'mem', p, fn: (f, dt) => { if (Math.random() < dt * 9) f.add(V(p.x + (Math.random() - .5) * 2, D.Y + Math.random() * 2, p.z + (Math.random() - .5) * 2), { c: '#d8ff9a', s0: .05, life: 2, vy: .3 }); } }]; } },
    async run(g) { const l = g.elsie, k = this.k, D = this.D, S = D.spots, W = { L: l, K: k }, Y = { y: D.Y }; g.noWild = true; g.noSword = true; await talk(g, W, `
        K: コチラガ、出口 デス。
        K: ……トチュウニ、オモイデガ アリマス。見マスカ？
        L切: ……うん。見せて。`); const mem = async (n, f) => { await go(g, 'みどりの 光に ふれよう｜モックが かくれて いた あいだの、思い出', S[n], 2.6); g.sfx('sparkle'); const c = S[n], q = V(c.x, D.Y, c.z + 1.3); l.busy = k.busy = 1; l.walkTo(V(c.x - 2.1, 0, c.z - .5), { near: .3, speed: 2.6 }).then(() => l.faceTo(q)); k.walkTo(V(c.x + 2.2, 0, c.z - .4), { near: .3, speed: 2.4 }).then(() => k.faceTo(q)); slide(g, c.x, c.z - 1.9); l.noFocus = k.noFocus = 1; g.dir.show(V(q.x, D.Y + .72, q.z), { sec: 1, fov: 52, ease: 1.4, keep: 1 }); await g.wait(1.2); await f(q); g.dir.end(); l.noFocus = k.noFocus = 0; l.busy = k.busy = 0; }; const M = async (p, moss) => { const q = await g.moku(p.x, p.z, { ...Y, moss, lit: 1, pose: 'hide', look: false, yaw: Math.PI, name: '' }); return q; };
      await mem('A', async (p) => { const q = await M(p, 0), n = new T.Group(), tm = (c) => new T.MeshToonMaterial({ color: c, gradientMap: ramp() }), br = tm('#8a6238'), ye = tm('#ffd95a'), or = tm('#e8842a'), bk = tm('#2a2020'), ch = []; for (let i = 0; i < 3; i++) { const t = new T.Mesh(new T.TorusGeometry(.17 + i * .012, .035, 7, 18).rotateX(Math.PI / 2), br); t.position.y = i * .035; t.rotation.set((i - 1) * .10, i, .06 * i); n.add(t); } for (let i = 0; i < 5; i++) { const c = new T.Group(), a = i / 5 * 6.283, s = (r, m, x, y, z) => { const q_ = new T.Mesh(new T.SphereGeometry(r, 12, 9), m); q_.position.set(x, y, z); c.add(q_); return q_; }; s(.052, ye, 0, 0, 0); s(.036, ye, 0, .066, .012); s(.007, bk, -.017, .074, .043); s(.007, bk, .017, .074, .043); s(.012, or, 0, .062, .050).scale.set(1, .6, 1.5); c.position.set(Math.sin(a) * .085, .07, Math.cos(a) * .085); c.rotation.y = Math.PI; n.add(c); ch.push(c); } n.position.set(p.x, D.Y + 1.475, p.z); g.stage.scene.add(n); g.until(() => { ch.forEach((c, i) => { c.position.y = .115 + Math.max(0, Math.sin(g.t * 7 + i * 1.9)) * .04; }); return !n.parent; }); for (let i = 0; i < 3; i++) g.wait(.6 + i * .5).then(() => g.snd.c && g.snd.osc(2400 + i * 200, .12, { type: 'sine', v: .05, to: 3000 })); await talk(g, W, `
        : 【一年め】
        K: ハルニ、トリガ キマシタ。
        K: アタマノ 上ニ、巣ヲ ツクリ マシタ。
        L驚: ええっ、頭に？
        K: ウゴクト、タマゴガ オチマス。……チョウド ヨカッタ デス。
        K: ヒナハ、五羽。ゲンキニ トンデ イキマシタ。`); g.stage.scene.remove(n); g.dismiss(q); });
      await mem('B', async (p) => { const q = await M(p, 1), a = await ghost(g, 'kid', p.x - 1.5, p.z - .9, { ...Y, yaw: .9, pose: 'point' }), b = await ghost(g, 'girl', p.x + 1.4, p.z - .8, { ...Y, yaw: -.9, pose: 'both' }); g.sfx('win'); await talk(g, W, `
        : 【百二十年め】
        子ども: みーつけた！ へんな 人形！
        L驚: ……見つかってる！
        K: ハイ。デモ、ミアジャ ナイ ノデ、ウゴキマセン デシタ。
        K: コドモタチハ、マイニチ キマシタ。花ノ カンムリヲ、クレマシタ。
        K: 石ニ 花ノ 絵ヲ カイテ、小サナ 鐘モ、ツルシテ クレマシタ。
        L切: ……あの 道しるべ。この子たちだったんだ。
        @w .8
        K: ……オオキク ナッテ、オジイサンニ ナッテ、
        K: アル日カラ、キマセン デシタ。
        L切: …………。`); a.k = b.k = 0; g.dismiss(q); });
      await mem('C', async (p) => { const q = await M(p, 1); for (let i = 0; i < 30; i++) g.fx.add(V(p.x + (Math.random() - .5) * 3, D.Y + 3 + Math.random(), p.z + (Math.random() - .5) * 3), { k: 3, c: '#c9a04a', s0: .07, s1: .07, life: 4, vy: -.8, sway: .6, rv: 2, a: .9 }); await talk(g, W, `
        : 【五百年め】
        K: 木ノ ネガ、ノビテ キマシタ。セマク ナリマシタ。
        L悲: 苦しくなかった？
        K: イイエ。アタタカイ デス。
        K: ……木モ、サビシカッタノカモ シレマセン。
        K: ヨルハ、ミアノ ウタヲ ウタイ マシタ。スコシ、ジョウズニ ナリマシタ。`); g.dismiss(q); });
      await mem('D', async (p) => { const q = await M(p, 1); await talk(g, W, `
        : 【九百四十年め】
        K: 目ガ、アマリ 見エナク ナリマシタ。
        K: 「ミーツケタ」ヲ、モウ キケナイト ワカッテ イマシタ。
        K: デモ、ヤクソク デス カラ。
        @w 1
        K: ……ソウシタラ。
        K: 「モウ イイカイ」ト、キコエ マシタ。
        @w 1.4`); l.noFocus = 0; g.dir.end(); l.faceTo(g.player.head); await talk(g, W, `
        L泣: ……っ。`); g.dismiss(q); }); l.setPose('heart'); await talk(g, W, `
        K: 九百四十年ハ、ナガカッタ デス。
        K: デモ、ナニモ ナイ 九百四十年デハ、アリマセン デシタ。
        K: 待ッテ イル アイダニモ、イロイロ アリマス。
        @w 1.2
        L切: ……そっか。
        L微: 待ってる あいだも、ちゃんと、生きてるんだ。
        : （エルシーは、なにかを たしかめる ように、／　その 言葉を くりかえした）`); l.setPose('idle'); know(g, '「待って いる あいだにも、いろいろ ある」――モック'); diary(g, 'm940'); g.sfx('rumble'); g.player.buzz('left', .7, 500); g.player.buzz('right', .7, 500); await talk(g, W, `
        L驚: ゆれてる……！？
        K: 木ノ ヌシ、デス。森ノ 時ガ ウゴクノヲ、コワガッテ イマス。
        K: 外ヘ。鐘ハ、外ニ アリマス。
        L: かくれんぼは……いいの？
        K: ミツカリ マシタ カラ。……「ミツケタ」ハ、マダ デスガ。`); await g.openGate('X'); await go(g, '外へ 出よう', S.E, 1.7); await out(g); }, cut: 1 },
  // ───────── 第四章：みんなの スープ
  prep: { name: 'みんなの スープ', recap: '三つの 鐘が 鳴る ように なった。あしたの 夕方、四つの 鐘を 鳴らす。そのまえに、エルシーは「みんなに スープを つくりたい」と いう。', async set(g) { await g.era('war', { tree: TREE.war, field: false }); g.peace = true; g.noWild = true; at(g, V(-140, 0, 153), V(-150, 0, 160)); await withElsie(g, -141.6, 152); field(g, 'village'); const P = this.P = {}; for (const [k, n, x, z, q, to] of [['n', 'nagi', -128.5, 168, 'ナギ', [-140, 160]], ['g', 'johan', -154.6, 150.6, 'ヨハン', [-140, 153]], ['r', 'roi', -156.4, 151.8, 'ロイ', [-140, 153]], ['o', 'gran', -171, 172, 'ひとりの おばあさん', [-160, 170]], ['k', 'kid', -146.2, 178.5, '橋で 会った 子', [-150, 168]], ['y', 'post', -136.5, 148, '郵便屋', [-146, 156]]]) P[k] = await g.person(n, x, z, { name: q, to: V(to[0], 0, to[1]), old: k === 'o' ? .6 : 0 }); await mail(g); },
    async run(g) { const l = g.elsie, P = this.P, W = { L: l, N: P.n, G: P.g, R: P.r, O: P.o, K: P.k, Y: P.y }; g.noSword = true; await talk(g, W, `
        L: ねえ、旅人さん。きょう、みんなに スープを つくりたいの。
        L切: あしたは……どう なるか、わからないから。
        ? いいね。なにが いる？
        L微: えっと、薪と、お塩と、やさいと、お肉か お魚と……。
        L照: ……それと、じょうずに つくれる 人。
        L笑: うそうそ！ わたしが つくるの！ みんなに おねがいしに 行こう！`); const wood = propMesh('log', .5); let n = 0; const got = (t) => { n++; g.ui.note(`${t}（${n}／5）`, 2.6); g.sfx('item'); }; await useAll(g, 'スープの 材料を あつめよう', [
        { pos: () => P.g.pos, label: 'ヨハンに たのむ', dy: 1, do: async () => { await talk(g, W, `
          L: ヨハン！ 薪、すこし わけて！
          G: 薪？ ……まさか、おまえが つくるのか？ うわさの、あの スープを？
          L怒: なに その 顔！
          R笑: いいじゃないか。おれも 食べて みたい。
          G: ……ロイ。おまえは しらないんだ。
          G微: まあ、いいさ。ほらよ。……にがくても、のこさねえよ。`); got('薪を もらった'); } },
        { pos: () => P.n.pos, label: 'ナギに たのむ', dy: 1, do: async () => { await talk(g, W, `
          N笑: 魚！ とうちゃんと とってきた！
          N: 塩も あるよ。海の 塩は ね、しょっぱいけど、すこし あまいんだ。
          L: ありがとう、ナギ。お父さんは？
          N微: 舟の したく。……ねえ、きいて。とうちゃん、いびきが すっごく うるさいの！
          N笑: きのう、ぜんぜん ねむれなかった！
          L笑: あははっ。……よかったね。
          N照: ……うん。`); got('魚と 塩を もらった'); } },
        { pos: () => P.k.pos, label: '子どもに 話しかける', dy: 1, do: async () => { await talk(g, W, `
          K笑: あ！ 橋の おねえちゃん！
          K: 鐘、きこえたよ！ 「きょうも おわった」って、思ったよ！
          L泣: ……ほんとう？
          K: うん。そしたら、ちゃんと あしたが 来た！
          @w .8
          L泣: …………。
          L笑: うん。……うん！ 来たね！
          K: これ、あげる。井戸の そばで そだてた、にんじん！`); got('にんじんを もらった'); } },
        { pos: () => P.y.pos, label: '郵便屋に たのむ', dy: 1, do: async () => { await talk(g, W, `
          Y: 粉と、香草ですか？ ちょうど、森の 薬師さんから あずかってます！
          Y: 「まえに 手紙を とどけて くれた お礼に」って。
          Y微: 手紙って、ふしぎですよね。とどけた ほうが、もらっちゃうんです。`); got('香草を もらった'); } },
        { pos: () => P.o.pos, label: 'おばあさんに 話しかける', dy: 1, do: async () => { await talk(g, W, `
          O: ……わたしは いいよ。ひとりが 気楽でね。
          O切: 息子が 戦に 行ってから、大ぜいの ごはんは、つらくてねえ。
          L切: …………。
          L: あの。……わたしも、ひとりです。
          L: お父さんの いすが、あいてるんです。
          L: よかったら……となりに、すわって くれませんか。
          @w 1.6
          O切: …………。
          O微: ……あんたの スープは、どんな 味だい。
          L照: ……にがい、です。
          O笑: あっはっは！ そりゃあ、行かなくちゃね。
          O: たまねぎを もって いくよ。にがいのは、これで だいぶ ちがう。`); got('たまねぎを もらった'); } }]); void wood; await talk(g, W, `
        L泣: ……ぜんぶ、あつまっちゃった。
        L切: ねえ、旅人さん。わたし、鐘守に なった 日ね。
        L切: 世界に、ひとりぼっちだと 思ったの。
        @w .8
        L微: ……ぜんぜん、ちがったね。
        ? ちがったね
        L笑: よーし！ つくるぞー！ こがさないぞー！`); know(g, 'スープの 材料は、みんなが すこしずつ もって きて くれた'); await out(g); }, cut: 1 },
  // ───────── 最終章：くりかえす きのう
  loop: { name: 'くりかえす きのう', recap: '塔の 歯車の 階を こえた。扉の 先に、なぜか、なつかしい 丘が 見える。……ミアが いる。', async set(g) { await g.era('dawn', { field: false }); g.peace = true; at(g, V(-60.5, 0, 82), V(-68, 0, 74)); g.player.ribMat.color.set('#8fa9bd'); g.snd.music('dawn', { v: .6 }); g.fieldMusic = null; g.lockMusic = true; this.m = await g.person('mia', -68, 74, { name: 'ミア', pose: 'kneel', yaw: -1.2, look: false, emo: { fun: .7 } }); const mt = this.m.meshes[0].material.clone(); mt.transparent = true; mt.opacity = .42; mt.alphaTest = .177; this.m.meshes.forEach((q) => { q.material = mt; }); },
    async run(g) { const m = this.m, W = { M: m, O: 'オルドの 声' }; delete W.O; g.noWild = true; g.noSword = true; g.peace = true; g.save.flags.loop = 0; const once = async (i) => { m.pos.set(-68, height(-68, 74), 74); m.basePose = 'kneel'; m.setPose('kneel').express({ fun: .7 }); m.look = null; m.yaw = m.tyaw = -1.2; await go(g, i ? 'もう いちど、ミアに 話しかけよう' : '花を つむ 女の子に 話しかけよう', m.pos, 2.3); m.basePose = 'idle'; m.setPose('idle'); m.faceTo(g.player.head); m.look = () => g.player.head; }; const back = async () => { g.sfx('rewind'); g.snd.duck(.15); await g.player.fade(1, .5, '#fff'); at(g, V(-60.5, 0, 82), V(-68, 0, 74)); for (let i = 0; i < 4; i++) { g.sfx('clock', i % 2); await g.wait(.22); } g.player.lock = 0; await g.player.fade(0, .7); g.snd.duck(.85); };
      await talk(g, W, `
        : 花の におい。あたたかい 風。／……ここは、塔の 中の はず なのに。`); await once(0); await talk(g, W, `
        M笑: こんにちは！ あなたたち、だあれ？
        M: わたし、ミア。おとうさんは ね、せかいで いちばんの 時計を つくって いるの！
        ? ミア……！／ひさしぶり
        M笑: ねえ。「あした」って、どんな 色だと おもう？
        ? 花の 色
        M笑: すてき！ でも わたしはね、花の 色だと おもうの。
        : （……会話が、かみあって いない）
        M笑: きょうは ね、とっても げんきなの！ せきも、ぜんぜん 出ないの！
        M笑: また あしたね！`); await back(); await once(1); await talk(g, W, `
        M笑: こんにちは！ あなたたち、だあれ？
        : （おなじ 言葉。おなじ 笑顔。／　風の 向きまで、さっきと おなじだ）
        M: わたし、ミア。おとうさんは ね、せかいで いちばんの 時計を つくって いるの！
        ? もう 知ってるよ／ミア、きいて
        M笑: ねえ。「あした」って、どんな 色だと おもう？`); g.sfx('bell', 98); await talk(g, W, `
        オルドの 声: ……その 花畑で、止まれ。
        オルドの 声: ミアが 咳も せず、わらって いる。
        オルドの 声: 時は 止まった。……もう、これより うすくは ならない。
        @w .8
        : （ミアの 体の むこうに、花が すけて 見える）
        : （足もとの つぼみは、ずっと つぼみの まま。／　空の 雲も、おなじ 所を まわって いる）
        M笑: また あしたね！`); await back(); await once(2); g.snd.music('mia', { v: .5, in: 2 }); await talk(g, W, `
        M笑: こんにちは！ あなたたち、だあれ？
        ? もう、三回めだよ
        @w 1.4
        M: わたし、ミア。おとうさんは ね……。
        @w 1.2
        M: おとうさんは……。
        M驚: …………ねえ。
        M切: わたし、これ、なんかい いった？
        @w 1
        ? たくさん
        M切: ……そっか。
        M切: ねえ。「また あしたね」って 言うとね、いつも、ここに もどっちゃうの。
        M切: あしたに、行きたいのに。
        @w 1
        ? 「あした」は、ほんとうに あるよ`); await talk(g, W, `
        M: ……ほんとう？ どんな 色？`); await g.ui.choose(['花の 色', '夕日のあとの、朝の 色', 'きみの リボンの 色']); await talk(g, W, `
        M笑: ……えへへ。見て みたいな。
        @w .8
        M: わたしはね、ほんとうの ミアじゃ ないの。おとうさんが、わすれない ように つくった、きのうの ミア。
        M: 鐘が 鳴ると、すこしずつ 消えるの。……でもね、いやじゃ なかったよ。
        M笑: だって、鐘が 鳴ると、あしたが 来る でしょ？
        @w 1
        M切: おとうさん、わたしを 見る とき、いつも 泣いてるの。
        M切: わたしが なにか 言っても、もう、きこえないんだって。
        @w 1.2
        M微: ……だから、つたえて。
        M微: 「きのう」は、もう いいよって。
        ? つたえる
        M笑: ありがとう！
        M: ……あ、そうだ。もう ひとつ、おねがい。
        M: モックに ね、「みーつけた」って 言って あげて。わたしの かわりに。
        ? やくそくする
        M笑: ……じゃあね。
        M笑: また、あした！`); m.setPose('wave'); const mt = m.meshes[0].material.clone(); mt.transparent = true; m.meshes.forEach((q) => { q.material = mt; }); m.shadow.visible = false; let t = 0; g.sfx('sparkle'); await g.until((dt) => { t += dt * (g.fast ? 8 : 1); mt.opacity = .42 * (1 - clamp(t / 2.6)); mt.alphaTest = .42 * mt.opacity + .001; for (let i = 0; i < 2; i++) if (Math.random() < dt * 50) g.fx.add(V(m.pos.x + (Math.random() - .5) * .8, m.pos.y + Math.random() * 1.2, m.pos.z + (Math.random() - .5) * .8), { k: Math.random() < .5 ? 3 : 0, c: '#ffd3e4', s0: .07, life: 2, vy: .8, sway: .4 }); return t > 2.8; }); g.dismiss(m); g.sfx('crack'); await talk(g, W, `
        : 花畑が、しずかに ほどけて いく。／つぼみが 一つ、ふっと ひらいた。`); know(g, 'オルドは 塔の 中に「きのう」を つくり、くりかえして いた。きのうの ミアは「もう いいよ」と 言った。オルドには、その 声が きこえない'); g.save.flags.loop = 1; await out(g, '#fff', 1.4); }, cut: 1 },
  // ───────── 最終章：六十年ぶんの お礼
  thanks: { name: '六十年ぶんの お礼', recap: '『鐘の 日記』を 読みおえた。ばあちゃんに たのまれて、六十年ぶんの お礼の 手紙を とどけに 行く。', async set(g) { await g.era('now', { tree: TREE.bloom, field: false, look: NOON }); g.peace = true; g.player.ribMat.color.set('#2f8fe0'); g.noWild = true; at(g, V(127, 0, 240), V(128, 0, 262)); this.k = pal(g, await g.moku(125.4, 239.4, { moss: 2, lit: 1, name: 'モック' })); const n = this.n = await g.person('nagiold', 128, 266, { name: 'ナギじいさん', old: .5, yaw: 0, look: false }); void n; this.c = []; for (const [w, x, z, q] of [['kid', 126, 262.6, 'ナギの まご'], ['nagi', 129.8, 262.0, 'ナギの まご']]) this.c.push(await g.person(w, x, z, { name: q, scale: .92, to: V(128, 0, 270), emo: { joy: .7 } })); g.snd.music('port', { v: .7 }); g.fieldMusic = null; g.lockMusic = true; const s = mkBoat(); s.position.set(131.2, 0, 279); g.stage.scene.add(s); g.thing({ m: s, r: 0, pos: () => s.position }); },
    async run(g) { const n = this.n, k = this.k, W = { N: n, K: k, A: this.c[0], B: this.c[1] }; g.noSword = true; await talk(g, W, `
        : ばあちゃんの 引き出しには、／六十年ぶんの、お礼の 手紙が 入って いた。
        : 「はずかしくて、わたせなかったのさ。／　……かわりに、とどけて おくれ」
        K: ユウビン デス。モック、ハジメテノ オシゴト デス。`); await go(g, 'ナギじいさんに 手紙を とどけよう', n.pos, 2.4); n.look = () => g.player.head; n.faceTo(g.player.head); await talk(g, W, `
        B笑: じいちゃん、お客さん！ ……わあ、石が あるいてる！
        K: コンニチハ。モック デス。
        N: おう。……手紙？ エルシーの ばあさんから？
        @s page
        手紙: 「ナギへ。／海で うたって くれて、ありがとう。／あの うた、ちゃんと きこえて いたよ」
        手紙: 「あなたが『おかえり』を 言うたび、／わたしも、すこしずつ 元気に なりました」
        @w 1.6
        N: …………。
        N照: ……なんだよ。きこえてたのかよ。はずかしいだろ。
        A笑: じいちゃん、泣いてるー！
        N: 塩水だ！ 海の そばは、目に 塩が 入るんだよ！
        @w .8
        N微: ……鐘、鳴らして いくか？ いまは 岸からでも 鳴らせる ように したんだ。
        N: ほら、灯台も 見て いけ。……六十年、まもったぞ。`); await item(g, 'ナギじいさんから、海の しんじゅを もらった'); g.sfx('bell', 294); await g.wait(1.6); await out(g, '#fff', 1); at(g, V(F[0] + 1.4, 0, F[1] + 9), V(F[0], 0, F[1])); const gs = await g.person('johanold', F[0] + 5.4, F[1] + 3.4, { name: 'ヨハンじいさん', old: .6, look: false, pose: 'kneel', to: V(F[0] + 6.6, 0, F[1] + 1.6) }); k.pos.set(F[0] + 2.8, height(F[0] + 2.8, F[1] + 9.6), F[1] + 9.6); const st = propMesh('rockA', .6); st.position.set(F[0] + 6.8, height(F[0] + 6.8, F[1] + 1.4) + .05, F[1] + 1.4); g.stage.scene.add(st); g.thing({ m: st, r: 0, pos: () => st.position }); for (let i = 0; i < 9; i++) { const q = new T.Mesh(new T.SphereGeometry(.05, 8, 6), new T.MeshToonMaterial({ color: ['#ffd3e4', '#fff3c0', '#bcd4ff'][i % 3] })); q.position.set(st.position.x - .5 + Math.sin(i * 2.4) * .32, st.position.y + .08, st.position.z + .5 + Math.cos(i * 1.9) * .25); g.stage.scene.add(q); g.thing({ m: q, r: 0, pos: () => st.position }); } W.G = gs; g.snd.music('snow', { v: .45 }); g.player.lock = 0; await g.player.fade(0, 1.2); await go(g, 'ヨハンじいさんに 手紙を とどけよう', gs.pos, 2.4); gs.basePose = 'idle'; gs.setPose('idle'); gs.look = () => g.player.head; gs.faceTo(g.player.head); await talk(g, W, `
        G: おお、来たか。……ちょうど、ロイの やつに 話して おった ところじゃ。
        : 小さな 石に、花が そなえて ある。／「ロイ　よく わらい、よく こわがった 男」
        @s page
        手紙: 「ヨハンへ。／あなたは 六十年、一日も かかさず、／わたしの スープを のんで くれました」
        手紙: 「じょうずに つくれるように なった 日、／こっそり、こがした スープを 出しました」
        手紙: 「あなたは だまって のんで、／『うむ、いつもの 味じゃ』と 言いました」
        手紙: 「……気づいて いましたね？」
        @w 1.8
        G照: …………わはは。ばれて おったか。
        G: 気づくとも。となりで ロイが、ふきだしとったわ。
        G微: あれは 待って いる 味じゃ、とな。……だから、なにも 言わなんだ。
        @w 1
        G: のう、ロイ。……まにあったぞ。あの子は、ちゃんと 帰って きた。`); g.sfx('bell', 220); await g.wait(1.6); await item(g, 'ヨハンじいさんから、くつ下を もらった。あたたかい'); await out(g, '#fff', 1); g.dismiss(gs); const H = MP.hollow; at(g, V(H[0] + 11, 0, H[1] + 12), V(H[0] + 7.5, 0, H[1] + 6)); k.pos.set(H[0] + 9.4, height(H[0] + 9.4, H[1] + 12.6), H[1] + 12.6); const B = bellAt(g, 'wood'); const hl = new T.Mesh(new T.SphereGeometry(.12, 14, 10), new T.MeshBasicMaterial({ color: '#8fd8ff' })); hl.position.set(0, -.12, 0); B.G.add(hl); const pg = await g.person('post', B.pos.x + 3.0, B.pos.z + 2.4, { name: '郵便屋の まご', to: V(H[0] + 11, 0, H[1] + 12) }); W.Y = pg; g.snd.music('moku', { v: .6 }); g.player.lock = 0; await g.player.fade(0, 1.2); await go(g, '森の 鐘の ところへ', B.pos, 4.4); k.busy = 1; k.walkTo(V(B.pos.x + 1.4, 0, B.pos.z + 1.3)); await talk(g, W, `
        Y: あ、いらっしゃい！ この 鐘は、うちの 家が ずっと 鳴らして いるんです。
        Y: ばあちゃんの 口ぐせで。「とどかない 音は、ない」。
        @w .6
        K: …………モックノ、心 デス。
        K: 六十年、鳴ッテ イマシタ。……キコエテ、イマシタ。
        @s page
        手紙: 「モックへ。／待つのは、さみしい ことだと 思って いました」
        手紙: 「でも、あなたの となりで 待って いたら、／そうでも ありませんでした」
        手紙: 「ありがとう。／また、かくれんぼを しましょう。こんどは、わたしが おに」
        @w 1.6
        K: …………。
        K: 目カラ、油ガ、モレマス。
        ? ふいて あげる
        K: ……コレハ、ウレシイ トキノ 油 デス。`); g.ui.setGoal('朝の鐘を 鳴らそう'); await B.pull(1, '朝の鐘を 鳴らそう'); g.ui.setGoal(null); await g.wait(1.2); await talk(g, W, `
        : 海の 鐘。山の 鐘。森の 鐘。／みんな、六十年、だれかが 鳴らして いた。
        K: 旅ノ 人。……サイゴノ 一通ガ、アリマス。
        K: アテ名ハ、「あなたへ」。
        @s page
        手紙: 「あなたへ。／さいしょの 日、泣いて いた わたしに、／あなたは『いっしょに』と 言いました」
        手紙: 「あの 一言で、六十年、歩けました」
        手紙: 「だから、こんどは わたしが 言います」
        手紙: 「夕方、丘で 待って います。／いっしょに、鐘を 鳴らしましょう」
        @w 1.6`); know(g, 'エルシーの 六十年ぶんの 手紙を、ナギ・ヨハン・モックに とどけた'); await out(g, '#ffe8c8', 2); }, cut: 1 },
};
