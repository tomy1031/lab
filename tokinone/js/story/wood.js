// 第四章 森：九百四十年の かくれんぼ
import { MP, height, V, clamp, T, U, L, EVE, NIGHT, TREE, ask, at, bellAt, boss, diary, fight, flag, go, item, know, meet, out, pal, propMesh, solved, statue, talk, treeP, use, useAll, vr, withElsie } from './lib.js'; import { chimes, lever, mirrors } from './gim.js'; import { kareki } from './bosses.js'; import { mail } from './mail.js'; import { shaft } from './stage.js'; import { flowers } from '../world/dungeon.js';
const H = MP.hollow, DUSK = { sky: 'war', rot: .1, tint: '#d8c890', sun: '#ffb860', sunI: 2.1, dir: [.80, .22, .5], hemiS: '#cfd8a8', hemiG: '#6a6238', hemiI: 1.5, fog: '#8a8a58', fogSun: '#e8c070', den: .0085 };
const flies = (g) => { g.fx.em = [...g.fx.em, { type: 'fly', p: V(0, 0, 0), fn: (f, dt) => { const c = g.player.head; if (Math.random() < dt * 12) f.add(V(c.x + (Math.random() - .5) * 18, c.y + (Math.random() - .4) * 3, c.z + (Math.random() - .5) * 18), { k: 0, c: '#d8ff8a', s0: .045, s1: .03, life: 3.4, sway: .9, vy: .12, fi: .4 }); } }]; };
/** ミアの 花の しるしが ついた 石 */
const mark = (g, x, z, on) => { const G = new T.Group(), y = g.world.ground(x, z, 1e9); G.position.set(x, y, z); const r = propMesh('rockA', .62); r.position.y = .05; G.add(r); if (on) for (let i = 0; i < 6; i++) { const p = new T.Mesh(new T.SphereGeometry(.075, 10, 8), new T.MeshBasicMaterial({ color: i ? '#ffb8d4' : '#ffe27a' })); p.scale.z = .35; p.position.set(i ? Math.sin(i * 1.257) * .13 : 0, 1.05 + (i ? Math.cos(i * 1.257) * .13 : 0), .62); G.add(p); } else for (let i = 0; i < 4; i++) { const p = new T.Mesh(new T.SphereGeometry(.12, 8, 6), new T.MeshToonMaterial({ color: '#6f9a3e' })); p.scale.y = .5; p.position.set(Math.sin(i * 1.9) * .35, .9 + (i % 2) * .12, Math.cos(i * 1.9) * .3); G.add(p); } g.stage.scene.add(G); return G; };
export const wood = {
  wd1: { name: '夕ぐれの 森', recap: 'のこる 鐘は、深い 森の「朝の鐘」。そこには、千年近く かくれて いる モックが いる。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: DUSK }); at(g, V(-203, 0, -72), V(-222, 0, -92)); await withElsie(g, -201.6, -70.6); g.snd.music('wood', { v: .75 }); g.fieldMusic = null; g.lockMusic = true; flies(g); await mail(g); },
    async run(g) { const l = g.elsie, W = { L: l }; g.noWild = true; await talk(g, W, `
        L: ……ずっと 夕ぐれだ。ここだけ、夜に ならない みたい。
        L: モック、ほんとうに いるかな。
        ? よんで みよう
        : 「もう いいかい？」
        @w 2
        @s boku
        ？？？: …………モウ、イイヨ。
        L驚: ……！ いまの！
        L泣: いる。……ほんとうに、いる！ あっちだ！`); await go(g, '声の する ほうへ、森の 道を 進もう', V(-222, 0, -92), 6); await fight(g, [['kino', -230, -98], ['koke', -226, -102], ['koke', -219, -98], ['kino', -224, -104]], { quiet: 1 }); const A = [[-232, -107], [-239, -117], [-246, -127]]; for (let r = 0; r < 3; r++) { const [cx, cz] = A[r]; const P = [[-4.4, 1.6], [0, -3.6], [4.2, 1.2]].map(([a, b]) => [cx + a, cz + b]), ok = [1, 0, 2][r]; let done = false; const gs = P.map(([x, z], i) => mark(g, x, z, i === ok)); gs.forEach((q) => { q.lookAt(cx, q.position.y, cz); }); if (!r) await talk(g, W, `
        L: 道が 三つに わかれてる。……どの 道も、おなじに 見える。
        L驚: あ、待って。石に、花の 絵が かいて ある！
        L泣: ミアちゃんの 花だ。……だれかが、道しるべを のこして くれたんだ。`); const ps = gs.map((q, i) => g.thing({ m: q, pos: () => q.position, dy: .8, r: 2.4, label: 'この 道を 行く', use: async () => { if (i === ok) { done = true; g.sfx('sparkle'); } else { g.sfx('close'); await g.player.fade(1, .5, '#5a5a38'); at(g, V(cx + 5, 0, cz + 5), V(cx, 0, cz)); await g.player.fade(0, .6); await g.say(l, ['あれ？ もとの ところに もどっちゃった。', '花の 絵の ある 石を さがそう！'][Math.random() * 2 | 0]); } } })); g.ui.setGoal(`花の しるしの 石を さがそう（${r}／3）`, V(cx, 0, cz)); g.hint = gs[ok].position; await g.until(() => done || (g.fast && ((done = true)))); g.hint = null; g.ui.setGoal(null); ps.forEach((q) => g.drop(q)); if (r === 0) { await fight(g, [['kino', cx - 6, cz - 8], ['tomo', cx - 9, cz - 5]], { quiet: 1 }); await g.say('', '「もう いいかい？」'); g.sfx('boku'); await g.say('？？？', '……モウ、イイヨ。'); await g.say(l, '近く なってる！', { joy: .5 }); } if (r === 1) await talk(g, W, `
        L切: ……ねえ。モックは、しってるのかな。
        L切: ミアちゃんが、もう いない こと。
        ? しらないと 思う／しって いるかも
        L切: ……なんて、言えば いいんだろう。`); } const dp = V(H[0] + Math.sin(Math.atan2(12, 24)) * 6.4, 0, H[1] + Math.cos(Math.atan2(12, 24)) * 6.4); await go(g, '大きな 木の まえへ', V(H[0] + 7, 0, H[1] + 13), 4); await talk(g, W, `
        L驚: ……なんて、大きな 木。
        : 木の ねもとに、大きな うろが ある。／声は、この 中から きこえた。`); await use(g, dp, 'うろの 中へ 入る', { goal: '木の うろへ 入ろう', r: 3.2 }); await out(g); }, cut: 1 },
  wd2: { name: 'みーつけた', recap: '深い 森で「もう いいかい？」と 呼ぶと、「モウ、イイヨ」と 声が かえって きた。モックは、いまも かくれて いる。', async set(g) { const D = this.D = await g.enter({ theme: 'tree', era: 'war', gates: 'XY', map: `
    ####t####
    #...P...#
    #.......#
    ####.####
 #######.########
 #..............#
 t......C.......#
 #..............#
 #..o........o..#
 #######X########
       #.#
  ######.#######
  #............t
  #.F...A......#
  #............#
  #.......r....#
  #.....B...T..#
  #............#
  ######Y#######
       #.#
   #####.#####
   #.........#
   #..o...o..#
   t....M....#
   #..o...o..#
   #.........#
   ###########`, extra: (k, { spots }) => { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, r = 2.5 + (i % 3) * .55; flowers(k, spots.M.x + Math.sin(a) * r, spots.M.z + Math.cos(a) * r, .8, 12, i * 3 + 1); } } }), S = D.spots; this.sh = shaft(g, S.M.x, D.Y, S.M.z, D.H); at(g, S.P, V(S.P.x, D.Y, S.P.z + 9)); await withElsie(g, S.P.x - 1.2, S.P.z + .6, { y: D.Y }); g.snd.music('wood', { v: .6 }); g.fieldMusic = null; g.lockMusic = true; this.k = await g.moku(S.M.x, S.M.z, { y: D.Y, moss: 1, lit: .15, pose: 'hide', look: false, yaw: 0 }); },
    async run(g) { const l = g.elsie, D = this.D, S = D.spots, k = this.k, W = { L: l, K: k }, Y = { y: D.Y }; g.noWild = true; await talk(g, W, `
        L: 木の 中が、部屋に なってる……。
        L: 根っこが、九百年も かけて、つつんで いったんだ。`); await go(g, 'うろの おくへ', V(S.C.x, D.Y, S.C.z - 2.4), 2.6); await fight(g, [['kino', S.C.x - 5, S.C.z, Y], ['kino', S.C.x + 5, S.C.z + 1, Y], ['tomo', S.C.x, S.C.z + 4, Y]], { quiet: 1 }); await talk(g, W, `
        L: 小さな 鐘が、つるに つるして ある。
        : （木の 皮に、むかしの 子どもの 字。／　「にんぎょうさんの うた」）
        L切: ……だれかが、モックの ために つくったんだ。さびしく ない ように。
        L: 順番は、もう わかるよね。`); await chimes(g, [-2.7, -.9, .9, 2.7].map((x) => V(S.C.x + x, D.Y, S.C.z + .4)), { goal: '「にんぎょうさんの うた」を 鳴らそう', ry: 0 }); g.sfx('boku'); await talk(g, W, `
        ？？？: ……ソノ ウタ。……ダレ、デスカ。
        L泣: モック！ いま、行くからね！`); await g.openGate('X'); await go(g, 'もっと おくへ', V(D.X(8), D.Y, D.Z(12)), 2.4); await fight(g, [['kino', D.X(4), D.Z(15), Y], ['tomo', D.X(11), D.Z(14), Y], ['koke', D.X(9), D.Z(17), Y], ['koke', D.X(5), D.Z(17), Y]], { quiet: 1 }); await mirrors(g, D, { from: 'F', dir: [0, 1], to: 'T', cells: [{ at: 'A', s: 0 }, { at: 'B', s: 0 }], want: [1, 1], goal: '光を、木の 芯まで とどけよう', col: '#e8ff9a' }); this.sh.on(); await g.openGate('Y'); g.snd.music(null, { out: 2 }); await go(g, 'いちばん おくへ', V(S.M.x, D.Y, S.M.z - 3.6), 2.0); await g.say('', '根っこの かげに、\nまるい せなかが 見えた。'); await use(g, S.M, 'そっと 近づく', { goal: 'まるい せなかに 近づこう', r: 1.9 }); g.snd.music('moku', { v: .6, in: 3 }); k.wake(.7); k.look = () => g.player.head; k.setPose('hide'); await g.wait(1.2); k.faceTo(g.player.head); await talk(g, W, `
        K: ……モウ、イイヨ？
        @w 1
        L泣: モック……！ わたし！ エルシーだよ！`); k.wake(1); k.basePose = 'idle'; k.setPose('idle'); await talk(g, W, `
        K: エルシー。……ソレニ、旅ノ 人。
        K: ヒサシブリ、デス。スコシ、コケガ ハエ マシタ。
        K: ミアハ、ドコ デスカ。
        @w 1.4
        L泣: …………。
        K: カクレンボハ、マダ ツヅイテ イマス。モック、ウゴイテ イマセン。
        K: 三十四万 三千 百 ニチ。イチドモ、デス。
        ? みーつけた／…………
        0> K: ……アリガトウ。デモ、ソレハ ミアガ 言ウ ヤクソク デス。
        1> K: ……ヤサシイ カオ、デスネ。
        @w 1
        L泣: モック。あのね。……ミアちゃんは、ね。
        L泣: あの、つぎの 朝に……。
        @w 1.6
        K: …………ハイ。
        K: モック、ワカッテ イマシタ。
        L驚: え……。
        K: ミアガ ネボウヲ シテモ、三十四万 三千 百 ニチハ、カカリ マセン。
        L泣: じゃあ、どうして……。どうして、ずっと かくれてたの！
        @w 1
        K: ヤクソク デス カラ。
        @w 1.6
        L泣: …………うわあああん！`); l.setPose('cry'); k.setPose('hug'); await g.wait(2); await talk(g, W, `
        K: エルシー。イタイノ、イタイノ、トンデイケ。
        K: ミアノ オマジナイ デス。
        ? モックの となりに すわる
        @w 1
        K: 旅ノ 人。オシエテ クダサイ。
        K: ミアノ 種ハ、花ニ ナリ マシタカ。
        ? まだ。でも、大きな 木に なったよ
        K: ……オオキナ 木。
        K: アシタヲ、マッテ イルノ デスネ。……ミアト、オナジ デス。`); l.setPose('idle'); k.setPose('idle'); g.save.flags.found = 1; meet(g, 'moku'); solved(g, 'モックは、いまも どこかに かくれて いるのか'); await talk(g, W, `
        K: ……エルシー。旅ノ 人。
        K: 見セタイ モノガ、アリマス。モックノ、九百四十年 デス。
        L泣: ……うん。見る。ぜんぶ、見るよ。`); await out(g); }, cut: 1 },
  wd3: { name: '朝の鐘', recap: 'うろの おくで、モックを 見つけた。ミアが いない ことを 知って いて、それでも 約束を まもって いた。外で、森の ヌシが あばれだした。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: DUSK }); const c = V(-250, 0, -133); at(g, V(H[0] + 6.4, 0, H[1] + 11), c); await withElsie(g, H[0] + 4.6, H[1] + 11.6); this.k = pal(g, await g.moku(H[0] + 8, H[1] + 9.6, { moss: 1, to: c })); g.snd.music(null); g.fieldMusic = null; g.lockMusic = true; flies(g); },
    async run(g) { const l = g.elsie, k = this.k, W = { L: l, K: k }; g.noWild = true; const c = V(-248.5, 0, -131), m = await boss(g, 'kareki', c.x - 3, c.z + 6, kareki(), { hits: 56, pow: .2, y: 21, bound: { x: c.x, z: c.z, r: 9 } }); g.sfx('roar'); g.player.bound = { x: c.x, z: c.z, r: 12 }; await talk(g, W, `
        カレキノヌシ: ……ウゴクナ。サクナ。カレルナ。……トワニ、ユウグレデ アレ。
        L怒: 花は、さいたら 枯れるよ。……でも、また さくもん！
        K: ソノ トオリ デス、エルシー。`); g.ui.note('のびる 根は、赤い しるしから 出る', 4); await m.begin(); g.player.bound = null; await talk(g, W, `
        L: ……枯れ木から、小さな 芽が 出てる。
        K: ヌシモ、コワカッタ ダケ デス。`); const B = bellAt(g, 'wood'); const b = B.pos; await go(g, '朝の鐘の ところへ 行こう', b, 3); l.busy = k.busy = 1; l.walkTo(V(b.x - 1.6, 0, b.z + 1.0)); k.walkTo(V(b.x + 1.5, 0, b.z + 1.2)); await g.wait(1.6); l.faceTo(g.player.head); k.faceTo(g.player.head); await talk(g, W, `
        L: これが、朝の鐘。……ひもを 引くね。
        @s close
        L悲: ……鳴らない。中の 玉が、くさって なくなってる。
        L悲: どうしよう。あと 一つ なのに……。
        @w 1
        K: ……鐘ニハ、心ガ イリマス。
        @s sparkle
        : モックが、むねの 小さな 窓を あけた。／青く 光る 石が、入って いる。
        K: 時ノ石ノ、カケラ デス。ミアノ オトウサンガ、イレテ クレマシタ。
        K: コレナラ、鳴リマス。
        L驚: だめだよ！ それを とったら、モックは……！
        K: ウゴケナク ナリマス。デモ、ダイジョウブ。
        K: モックハ、マツノガ トクイ デス。
        @w 1.2
        L泣: …………。
        K: ソレニ、モウ ヒトリデハ アリマセン。
        K: ミアノ 木ノ 下デ、マッテモ イイ デスカ。
        ? ……うん／いっしょに 行こう`); await g.holdHand(k, 'right', async () => { await g.wait(1.4); await talk(g, W, `
        K: コレガ、モックノ 心 デス。
        K: アタタカイ デショウ。……ミアノ 手ト、オナジ デス。
        @w .8`); }, { dy: -.1 }); await item(g, '「モックの 心」を うけとった'); g.sfx('close'); B.G.visible = true; const hl = new T.Mesh(new T.SphereGeometry(.12, 14, 10), new T.MeshBasicMaterial({ color: '#8fd8ff' })); hl.position.set(0, -.12, 0); B.G.add(hl); l.setPose('rope'); await B.pull(1, 'みんなで、朝の鐘を 鳴らそう'); l.setPose('idle'); g.snd.music('hope', { v: .7, in: 2 }); await g.wave(V(b.x, 25, b.z), { sec: 4, r: 300, g0: 0, g1: 0, col: '#c8ff9a' }); await talk(g, W, `
        L泣: ……きれいな 音。
        K: ミアニ、キコエ マシタカ。
        L泣: うん。……ぜったい、きこえたよ。
        : 九百年 つづいた 夕ぐれが、おわる。／森に、夜が おりて……そして、朝が 来る。`); know(g, '森の「朝の鐘」は、モックの 心で 鳴る'); await out(g, '#0a1020', 2.4); }, cut: 1 },
  wd4: { name: '花を 待つ', recap: 'モックは、自分の 心（時の石の かけら）を 朝の鐘に あげた。もうすぐ うごけなく なる。ミアの 木の 下で、花を 待ちたいと いう。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: NIGHT }); at(g, V(-64, 0, 82), treeP); await withElsie(g, -62.4, 81.4); this.k = await g.moku(-65.6, 80, { moss: 1, to: treeP, lit: .75 }); flies(g); g.snd.music('moku', { v: .6 }); g.fieldMusic = null; g.lockMusic = true; },
    async run(g) { const l = g.elsie, k = this.k, W = { L: l, K: k }; g.noWild = true; g.noSword = true; g.peace = true; const sp = V(MP.tree[0] + 2.9, 0, MP.tree[1] + 1.9); k.walkTo(sp, { speed: .8, near: .12 }); await go(g, 'モックと いっしょに、丘の 木へ', sp, 3.0); await Promise.race([g.until(() => !k.dest), g.wait(9)]); k.stop(); k.pos.x = sp.x; k.pos.z = sp.z; k.tyaw = .9; await g.wait(1); await talk(g, W, `
        K: ……コレガ、ミアノ 木。
        K: オオキク、ナリ マシタネ。`); k.basePose = 'sit'; k.setPose('sit'); await g.wait(1); await talk(g, W, `
        : モックは、木の 下に すわった。／目の 光が、ゆっくり 弱く なって いく。
        K: オネガイガ、アリマス。
        K: ハナガ サイタラ、オコシテ クダサイ。
        K: ミアニ、オシエテ アゲタイ デス。……「アシタノ 色」ヲ。
        ? やくそくする`); k.wake(.35); await talk(g, W, `
        K: ヤクソク。……ヤクソクハ、イイ モノ デス。
        K: 待ツ トキ、サビシク アリマセン。
        L泣: モック。……ありがとう。ありがとうね。
        K: オヤスミ ナサイ。
        @w 1
        K: ……モウ、イイ……ヨ…………。`); k.wake(0); k.basePose = 'sleep'; k.setPose('sleep'); k.look = null; g.snd.music(null, { out: 5 }); await g.wait(3); l.setPose('cry'); await g.wait(1.6); await g.say('', '（……丘の 木の 下の、\n　コケだらけの 石の 人形。\n　だれが つくったか、だれも しらない 人形）'); await g.wait(1); await talk(g, W, `
        L切: ……旅人さん。
        L切: わたし、毎日 ここへ 来るよ。鐘を 鳴らすたびに、話しかける。
        L微: 花が さいたら、だれかが ちゃんと、おこしに 来る。
        L微: ……そう 伝えて いく。ずーっと、伝えて いくね。`); know(g, '丘の 石の 人形は、花を 待つ モック だった'); g.save.flags.mokusit = 1; g.save.flags.wood = 1; diary(g, 'moku'); await out(g, '#000', 2.4); }, cut: 1 },
};
