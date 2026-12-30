// 第二章：あしたを 待つ子（はじまりの時代）。かくれんぼ、海、時の石の 洞くつ、九十九の 星
import { MP, HOME, COT, local, height, V, clamp, T, U, L, EVE, NIGHT, ask, at, diary, field, fight, boss, flag, go, item, know, listen, meet, out, pal, propMesh, shell, talk, treeP, use, useAll, vr, withElsie, humOff, waveHand } from './lib.js'; import { mirrors, seek, stars } from './gim.js'; import { iwao } from './bosses.js';
export const STARS = [[-16, 24], [-11, 38], [-3, 33], [3, 40], [9, 30], [17, 26]];
export const ch2 = {
  hide: { name: 'かくれんぼ', recap: 'はじまりの時代の 丘で、「あしたは 花の 色」だと いう 女の子 ミアに 出会った。', async set(g) { await g.era('dawn', { field: false }); at(g, V(-65.5, 0, 77), V(-68, 0, 74)); await withElsie(g, -63.8, 76); field(g, 'dawn'); this.m = await g.person('mia', -68, 74, { name: 'ミア', yaw: 1.2, emo: { joy: .6 } }); g.noWild = true; g.peace = true; },
    async run(g) { const l = g.elsie, m = this.m || g.people.find((p) => p.gid === 'mia'); g.noWild = true; g.peace = true; g.noSword = true; const k = await g.moku(-49, 92, { pose: 'idle' }), W = { L: l, M: m, K: k }; await talk(g, W, `
        M笑: そうだ！ わたしの ともだちも、しょうかいするね。
        M笑: モックー！ おいでー！
        @s boku`); k.walkTo(V(-70.4, 0, 75.4)); k.faceTo(m.pos); await g.wait(4.2); k.faceTo(g.player.head); g.snd.music('moku', { v: .7 });
      await talk(g, W, `
        K: ……ハジメ マシテ。モック デス。
        L驚: わっ、しゃべった！ 木の 人形？
        M笑: おとうさんが つくって くれたの！ わたしが ひとりで さびしく ないように って。
        K: モックハ、ミアノ トモダチ デス。
        K: トクイナ コト。カクレンボ デス。
        M笑: いっしょに かくれんぼ しよう！ おねがい！
        ? いいよ／おには だれ？
        0> M笑: やったあ！ じゃあ、あなたが おに！
        1> M笑: あなたが おに！ ……えへへ、いま きめた！
        M: ルールは ひとつ だけ。
        M: 「もう いいよ」って 言ったら、見つかるまで ぜったい うごいちゃ だめ。
        : （……この きまり。／　村の 子が 言って いた のと、おなじだ）
        K: ヤクソク デス。`); meet(g, 'moku'); await g.player.fade(1, .8, '#000');
      m.pos.set(-75.5, height(-75.5, 89), 89); m.basePose = 'kneel'; m.setPose('kneel'); m.faceTo(V(-85, 0, 95)); l.busy = 1; l.stop(); l.pos.set(-46.4, height(-46.4, 71.5), 71.5); l.basePose = 'kneel'; l.setPose('kneel'); l.faceTo(V(-40, 0, 68)); k.pos.set(-63.5, height(-63.5, 96.5), 96.5); k.basePose = 'hide'; k.setPose('hide'); k.faceTo(V(-60, 0, 110)); await talk(g, W, `
        : （いち、に、さん……。……きゅう、じゅう）
        みんな: もう いいよー！`); await g.player.fade(0, .8);
      await seek(g, 'かくれて いる 三人を さがそう', [{ who: m, do: async () => { m.basePose = 'idle'; m.setPose('up').express({ joy: 1 }); await g.say(m, 'きゃー！ 見つかっちゃった！'); m.setPose('idle'); } }, { who: l, do: async () => { l.basePose = 'idle'; l.setPose('idle').express({ joy: .8 }); await g.say(l, 'ええっ、もう？ 石の輪の うら、いいと 思ったのにな。'); } }, { who: k, do: async () => { k.faceTo(g.player.head); await g.say(k, '…………。'); await g.say(k, '……ミツカリ マシタ。モック、マケ デス。'); k.basePose = 'idle'; k.setPose('up'); await g.wait(.8); k.setPose('idle'); } }]); l.busy = 0; m.busy = 0; m.walkTo(V(-67.6, 0, 88.0)); k.walkTo(V(-69.2, 0, 89.4)); await go(g, 'ミアたちの ところへ', V(-67.4, 0, 88.6), 3.0); await g.wait(.6); m.faceTo(g.player.head); k.faceTo(g.player.head); l.faceTo(m.pos);
      await talk(g, W, `
        M笑: あははっ！ たのしい！ こんなに 走ったの、ひさしぶり！
        M: けほ、けほっ。
        L驚: だいじょうぶ？
        M微: うん。いつもの ことだから。
        M: ……あのね、わたし、ノートに かいてるの。「あした したいこと」。
        M笑: 一つめ。うみを 見る！
        M笑: 二つめ。おとうさんと、ほしを かぞえる！
        M: 三つめは……。
        @w .8
        M微: おとうさんと、花を 見る。
        ? ぜんぶ、やろう／三つめが いちばん かんたんそう
        0> M驚: ほんとう！？ ……やくそくだよ？
        1> M切: ううん。いちばん むずかしいの。おとうさん、ずっと 時計を つくってるから。
        L微: じゃあ、ひとつずつ、やろう。わたしたちも 手つだう！
        M笑: うん！ ……ねえ、これ 見て！
        M: さいごの 一つぶの 種。どんな 花か、だれも しらないの。
        M笑: これが さいたら、三つめが できるの。いっしょに うえよう！`); know(g, 'ミアの「あした したいこと」は 三つ。海を 見る、父と 星を 数える、父と 花を 見る'); } },
  plant: { name: 'さいごの 種', recap: 'ミアと、からくり人形の モックと かくれんぼを した。ミアの「あした したいこと」を、ひとつずつ かなえる ことに した。', async set(g) { await g.era('dawn', { field: false }); at(g, V(-65.6, 0, 88.5), V(-68, 0, 74)); await withElsie(g, -64, 89); field(g, 'dawn'); this.m = await g.person('mia', -67, 86.5, { name: 'ミア', emo: { joy: .5 } }); await g.moku(-68.2, 88, {}); },
    async run(g) { const l = g.elsie, m = this.m || g.people.find((p) => p.gid === 'mia'), k = g.people.find((p) => p.gid === 'moku'); g.noWild = true; g.peace = true; g.noSword = true; k?.walkTo(V(-73.2, 0, 71)); m.busy = 1; m.walkTo(V(-70, 0, 74.4), { near: .3 }); const tp = treeP.clone(); g.ui.setGoal('丘の 上に、種を うえよう', tp); await g.goto(tp, 1.7); g.ui.setGoal(null); m.faceTo(tp); m.setPose('kneel'); const y = height(tp.x, tp.z); const hole = new T.Mesh(new T.CircleGeometry(.17, 18).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#3a2618' })); hole.position.set(tp.x, y + .03, tp.z); const lift = vr(g) ? 0 : .25; let h = await g.grabAt(() => V(tp.x, y + .12 + lift, tp.z), { label: '土を ほる', r: .42 }); g.sfx('plant'); g.stage.scene.add(hole); g.fx.burst(hole.position, 12, { k: 1, c: '#5a3e28', sp: 1.2, up: 1.2, s0: .06, s1: .05, g: 6, a: .9, life: .6 }); await g.wait(.5); g.release(h); const seed = new T.Mesh(new T.SphereGeometry(.022, 10, 8), new T.MeshBasicMaterial({ color: '#ffe6a0' })); m.root.updateMatrixWorld(true); seed.position.copy(m.handPos('right')).y += .05; g.stage.scene.add(seed); await g.say(m, 'はい、種。そっとね。'); h = await g.grabAt(() => seed.position.clone(), { label: '種を うけとる', r: .34 }); let t = 0; await g.until((dt) => { t += dt; const q = g.player.hands[h].wp; if (vr(g)) seed.position.copy(q); else seed.position.lerpVectors(m.handPos('right'), hole.position, clamp(t / 1.2)); return vr(g) ? seed.position.y < y + .32 && Math.hypot(seed.position.x - tp.x, seed.position.z - tp.z) < .4 || t > 14 : t > 1.2; }); g.release(h); seed.position.copy(hole.position).y += .03; g.sfx('sparkle'); await g.wait(.8); hole.material.color.set('#6b4c30'); g.sfx('plant'); g.stage.scene.remove(seed); await g.say(m, 'はやく あしたに なあれ。', { joy: 1 }); m.setPose('idle').express({ fun: .4, blink: .3 }); await g.wait(.6); 
      const W = { L: l, M: m, K: k }; k.faceTo(m.pos); await talk(g, W, `
        K: タネ、ネムリ マシタ。
        M笑: ちがうよ。種は ね、ねむってるんじゃ なくて、あしたを まってるの！
        K: アシタヲ、マッテ イル。……オボエ マシタ。
        M眠: ……ちょっと、つかれちゃった。
        L微: おうちまで 送るよ。おいで、ミアちゃん。`); know(g, '丘に、ミアと いっしょに 種を うえた'); g.save.flags.seed = 1; g.player.lock++; await g.player.fade(1, 1.4, '#000'); await g.say('', '眠って しまった ミアを おぶって、\n北の 山の 家へ 歩いた。'); }, cut: 1 },
  cape: { name: 'はじめての 海', recap: '時計職人の オルドは、むすめの ミアの ために「時を ゆっくりに する 時計」を 作って いる。ミアの「したいこと」の 一つめ、海を 見に 行く。', async set(g) { await g.era('dawn', { field: false, seaBell: 1, look: EVE }); at(g, V(134, 0, 199), V(128, 0, 246)); await withElsie(g, 135.6, 198); this.m = await g.person('mia', 132.6, 197, { name: 'ミア', emo: { joy: .7 } }); this.k = await g.moku(131.6, 195.5, {}); pal(g, this.m); pal(g, this.k); g.noWild = true; field(g, 'dawn'); },
    async run(g) { const l = g.elsie, m = this.m, k = this.k, W = { L: l, M: m, K: k }; g.noWild = true; g.noSword = true; await talk(g, W, `
        : 石の輪を くぐって、島の 南へ 出た。／しおの においが する。
        M驚: ……ざあ、ざあって、きこえる。なんの 音？
        L微: 走らないで、ゆっくり 行こう。もう すぐだよ。`); await go(g, '音の する ほうへ 行こう', V(127, 0, 243), 6);
      m.busy = 1; k.busy = 1; m.walkTo(V(125.5, 0, 251.5)); k.walkTo(V(123.6, 0, 250)); g.snd.music('sea', { v: .7, in: 3 }); await g.wait(2.6); m.setPose('both').express({ joy: 1, o: .4 }); await talk(g, W, `
        M驚: うわあ……！
        M笑: うみだ！ うみだよ、モック！ ほんとうに ある！
        K: ミズガ、タクサン。……オワリガ、アリマセン。
        M: ねえ、この むこうには なにが あるの？
        ? べつの 島が ある／まだ しらない ところ
        0> M驚: べつの 島！ そこにも、だれか いるの？
        1> M笑: じゃあ、あした 行って みないとね！
        L微: ふふ。わたしも、こんなに ちゃんと 見たの、はじめてかも。
        M笑: あ！ なにか、キラキラ おちてる！`); m.setPose('idle'); m.busy = 0; const sp = [[120.5, 252], [128.5, 255.5], [135.5, 253.5]].map(([x, z], i) => { const q = shell(1.5, ['#ffe3d6', '#fff2c8', '#e6e0ff'][i]); q.position.set(x, g.world.ground(x, z, 1e9) + .05, z); g.stage.scene.add(q); return q; }); const say = ['きれい！ もようが、おひさま みたい！', 'これは、ちいさい！ あかちゃんかな？', 'わあ、これ いちばん おっきい！']; await useAll(g, 'ミアと 貝がらを ひろおう', sp.map((q, i) => ({ m: q, pos: q.position, label: '貝がらを ひろう', dy: .4, r: 2.2, do: async () => { g.sfx('item'); await g.say(m, say[i], { joy: .9 }); } }))); await talk(g, W, `
        L: 貝がらを 耳に あてると、海の 音が するんだって。
        M笑: ほんとう！？ ……ざあって いってる！
        M: じゃあ、わたしの 声も、はいるかな。
        @w .5
        M笑: 「おとうさーん！ きこえますかー！」
        M笑: 「うみ、とっても おっきいよ！」
        @w .8
        M微: 「……おとうさん。また あしたね」
        @s hand
        : （鈴が、小さく ひびいた。／　声が 貝がらに すいこまれて いく）
        M笑: はい、あげる！ なくさないで ね。
        @i 「ミアの 貝がら」を もらった`); g.save.flags.shell = 1; know(g, 'ミアの 貝がらには、ミアの 声が 入って いる');
      m.busy = k.busy = 0; await g.say(l, 'あっちの 岬から、もっと 遠くまで 見えるよ。行って みよう！', { joy: .5 }); let q1 = 0; const cp = V(MP.light[0] - 5, 0, MP.light[1] - 5); g.ui.setGoal('岬の 先まで 歩こう', cp); await g.until(() => { if (!q1 && Math.hypot(g.player.pos.x - cp.x, g.player.pos.z - cp.z) < 48 && !g.ui.busy) { q1 = 1; talk(g, W, `
        M: ねえ、エルシーおねえちゃん。おとうさん、いる？
        L切: ……いたよ。鐘を 鳴らす 人だったの。
        M切: いまは？
        L切: とおくに 行っちゃった。
        M: ……じゃあ、かいがらで よんで みる？
        L微: ふふ。……うん。こんど、やって みる。`); } return Math.hypot(g.player.pos.x - cp.x, g.player.pos.z - cp.z) < 4 && !g.ui.busy || (g.fast && (g.player.place(V(cp.x, 0, cp.z), 0), true)); }); await g.until(() => !g.ui.busy); g.ui.setGoal(null); m.busy = k.busy = l.busy = 1; m.walkTo(V(cp.x + 4, 0, cp.z + 4.4)); k.walkTo(V(cp.x + 2.2, 0, cp.z + 5.4)); l.walkTo(V(cp.x + 5.4, 0, cp.z + 2.2)); const R = V(MP.rock[0], 0, MP.rock[1]); await g.wait(2.6); for (const p of [m, k, l]) p.faceTo(R); const f1 = await g.person('elsie', R.x - 4.4, R.z - 5.0, { name: '', look: false, to: cp }), f2 = await g.person('man', R.x - 5.4, R.z - 4.2, { name: '', look: false, to: cp }); f1.far = f2.far = 170;
      await talk(g, W, `
        L微: 夕日だ……。
        M: まっかだね。……もう すぐ、よるに なっちゃう。
        M: よるに なったら、うみは まっくら？ ふね、まいごに ならない？
        L: うーん。……なる、かも。
        M笑: じゃあ、ここに 大きな あかりが あったら いいのに！
        M笑: そしたら ね、よるの ふねが、まいごに ならないで 帰れるの！
        K: アカリ。……ナラバ、カエレル。オボエ マシタ。
        @s bell 294
        @w 1.6
        M驚: ……？ いま、鐘の 音が した！
        L驚: うみの ほうから……。あ、あの 岩の 島。だれか、いる。
        M笑: ふたり いるよ！ 手、ふってる！ おーい！ おーーい！`); f1.setPose('wave'); f2.setPose('wave'); m.setPose('wave'); l.setPose('wave'); k.setPose('wave'); await waveHand(g); await g.wait(1); await talk(g, W, `
        L微: だれだろうね。こんな 時間に、あんな ところで。
        M笑: きっと、いい 人だよ。手、ふって くれたもん！`); g.dismiss(f1); g.dismiss(f2); m.basePose = l.basePose = k.basePose = 'idle'; ask(g, '海の 岩の 上で 手を ふって いた ふたりは、だれか'); await talk(g, W, `
        @w .6
        M眠: ……一つめ、できた。
        M微: あしたは、二つめ！ ね、おねえちゃん！`); diary(g, 'sea1'); g.save.flags.wish1 = 1; await out(g); await g.say('', 'つぎの 朝。オルドの ねがいを かなえる ため、\n西の 洞くつへ 向かった。'); }, cut: 1 },
  cave: { name: '時の石', recap: 'ミアと 海を 見た。岬で ミアは「ここに 大きな あかりが あったら いいのに」と 言った。きょうは、西の 洞くつへ「時の石」を とりに 行く。', async set(g) { const D = this.D = await g.enter({ theme: 'cave', era: 'dawn', gates: 'XY', map: `
##########
#P...#####
#..r.#####
#....t####
##.#######
##.#######
#F....A..#
#......x.#
#....r...#
#T....B..#
###X######
###.######
###.########
#K......C..#
#..........#
#...L......#
#.o....x...#
#........r.#
#...E...D..#
#..........#
######Y#####
#####...####
####.....###
###.......##
###...1...##
###.......##
####.....###
#####...####
#####.S.####
############` }), S = D.spots; at(g, S.P, V(D.X(2), D.Y, D.Z(4))); await withElsie(g, S.P.x + 1.6, S.P.z + .6, { y: D.Y }); g.snd.music('cave', { v: .75 }); g.fieldMusic = null; g.lockMusic = true; const st = this.st = new T.Mesh(new T.OctahedronGeometry(.17), new T.MeshBasicMaterial({ color: '#b98cff' })); st.position.copy(S.S).y += 1.15; g.stage.scene.add(st); g.thing({ m: st, r: 0, pos: () => S.S }); g.until((dt) => { st.rotation.y += dt * 1.4; if (Math.random() < dt * 14) g.fx.add(st.position, { k: 2, c: '#c9a6ff', s0: .12, life: 1, vy: .4, vx: Math.random() - .5, vz: Math.random() - .5 }); return !st.parent; }); },
    async run(g) { const l = g.elsie, D = this.D, S = D.spots, W = { L: l }, Y = { y: D.Y }; g.noWild = true; await talk(g, W, `
        L驚: うわあ……。石が 光ってる。
        L: きらきらして、星空の 中を 歩いてる みたい。`); await go(g, '洞くつの おくへ 進もう', V(D.X(2), D.Y, D.Z(6)), 3); await fight(g, [['ishi', D.X(5), D.Z(7), Y], ['koke', D.X(3), D.Z(8), Y], ['koke', D.X(7), D.Z(8), Y]], { quiet: 1 }); await talk(g, W, `
        L: 門が しまってる。……あ、見て。光の すじが 出てる！
        L微: あの 石まで、光を とどければ いいのかな。鏡を まわして みよう。`); await mirrors(g, D, { from: 'F', dir: [0, 1], to: 'T', cells: [{ at: 'A', s: 0 }, { at: 'B', s: 1 }], want: [1, 0], goal: '鏡を まわして、光を 石まで とどけよう' }); await g.openGate('X'); await g.say(l, 'ひらいた！ すごいね、旅人さん！', { joy: .8 });
      await go(g, 'さらに おくへ', V(D.X(4), D.Y, D.Z(14)), 3); await fight(g, [['kino', D.X(6), D.Z(15), Y], ['kino', D.X(2), D.Z(16), Y], ['ishi', D.X(8), D.Z(16), Y], ['tomo', D.X(5), D.Z(18), Y]], { quiet: 1 }); await g.say(l, 'こんどは 鏡が 三まい！ ……目が まわりそう。'); await mirrors(g, D, { from: 'K', dir: [0, 1], to: 'L', cells: [{ at: 'C', s: 0 }, { at: 'D', s: 1 }, { at: 'E', s: 0 }], want: [1, 0, 1], goal: '三まいの 鏡で、光を とどけよう' }); await g.openGate('Y');
      await go(g, '光の 門の 先へ', V(D.X(6), D.Y, D.Z(22)), 2.4); g.shutGate('Y'); const b = await boss(g, 'iwao', S[1].x, S[1].z, iwao(), { hits: 42, pow: .2, y: D.Y, bound: { x: S[1].x, z: S[1].z, r: 9.2 } }); g.sfx('roar'); await talk(g, W, `
        L驚: 岩が……うごいた！？
        イワオウ: ……ナガレル モノヲ、トメル ナ。
        L怒: 来るよ、旅人さん！`); g.ui.note('赤い しるしの 外へ よけよう', 3.5); g.player.bound = { x: S[1].x, z: S[1].z, r: 10.4 }; await b.begin(); g.player.bound = null; ask(g, '岩の 魔物の 言葉「ながれる ものを、止めるな」とは'); g.snd.music('cave', { v: .6, in: 2 });
      await go(g, '時の石を 手に とろう', S.S, 1.7); const h = await g.grabAt(() => this.st.position.clone(), { label: '時の石を とる', r: .34 }); g.release(h); g.stage.scene.remove(this.st); await item(g, '「時の石」を 手に いれた！'); l.faceTo(g.player.head); await talk(g, W, `
        L微: これで、ミアちゃんの お父さんが よろこぶね。
        @w .8
        L切: ……ねえ、旅人さん。
        L切: もし 大切な 人が、いなくなるって わかったら……。
        L切: わたしも、時を 止めたいって 思うかな。
        ? 思うかもしれない／わからない
        L切: ……うん。わたしも、わからない。
        L切: お父さんの いる 朝で、止まって くれたら。……そう 思った ことは、あるよ。
        @w 1
        L微: 帰ろう。二つめの やくそくが まってる！`); await out(g); }, cut: 1 },
  count: { name: '九十九の 星', recap: 'オルドの 時計づくりを 手つだった。あと すこしで 完成する。夜に なって、ミアが 目を さました。', async set(g) { await g.era('dawn', { field: false, look: NIGHT }); g.peace = true; const f = local(COT, -1.2, 9); at(g, f, local(COT, -3.4, 5.4)); await withElsie(g, local(COT, .8, 9.6).x, local(COT, .8, 9.6).z); const o = local(COT, -3.6, 5.4), m = local(COT, 1.0, 5.6), k = local(COT, 2.4, 6.0); this.o = await g.person('ordo', o.x, o.z, { name: 'オルド', to: f }); this.m = await g.person('mia', m.x, m.z, { name: 'ミア', to: f, emo: { fun: .5 } }); this.k = await g.moku(k.x, k.z, { to: f }); g.snd.music('mia', { v: .6 }); g.fieldMusic = null; },
    async run(g) { const l = g.elsie, o = this.o, m = this.m, k = this.k, W = { L: l, O: o, M: m, K: k }; g.noSword = true; g.noWild = true; await talk(g, W, `
        O: あと すこしだ。……あと すこしで、時計が うごく。
        M: ……おとうさん。
        M微: あのね。ほし、かぞえに いこう？
        O切: ミア。おとうさんは いま、いそがしいんだ。これが できれば、時間は いくらでも……
        M切: …………うん。そうだよね。
        ? いって あげて／星は、こんやしか 見えないよ
        O苦: しかし……。
        L切: オルドさん。わたし、お父さんに「あした やろう」って 言ったまま、できなかった こと、いっぱい あります。
        L切: ……あしたは、来るけど。きょうは、もう 来ないから。
        @w 1.4
        O: …………。`); g.sfx('close'); await talk(g, W, `
        : オルドは、手に もって いた 時計を、／そっと 台の 上に おいた。
        O微: ……そうだな。いこう、ミア。
        M驚: え……。いいの！？
        M笑: やったあ！ モック、きいた！？ おとうさんが、時計を おいた！
        K: オドロキ デス。`); const c = local(COT, 0, 15.5), pt = (x, z) => { const q = local(COT, x, z); return q; }; m.walkTo(pt(-.9, 14.4)); o.walkTo(pt(-2.1, 14.2)); k.walkTo(pt(.5, 14.6)); l.busy = 1; l.walkTo(pt(3.2, 14.6)); await go(g, 'みんなで 星の 見える ところへ', pt(1.8, 14.2), 2.2); await g.wait(1.4); for (const p of [m, o, k, l]) { p.stop(); p.faceTo(pt(0, 30)); p.basePose = 'sit'; p.setPose('sit'); }
      await talk(g, W, `
        M笑: わあ……！ いっぱい！
        M: いち、に、さん、し……。
        O微: ミア、あれは もう 数えたよ。
        M笑: えー！ じゃあ、おとうさんが おぼえてて！
        M: ねえ、見て！ あの ほしと、あの ほし、つないだら 人の かたちに なるよ！`); const F = pt(0, 40), pp = g.player.pos, yaw = Math.atan2(-(F.x - pp.x), -(F.z - pp.z)); g.ui.setGoal('ミアの 言う 星を つなごう'); await stars(g, yaw, STARS); g.ui.setGoal(null); await talk(g, W, `
        M笑: できた！ おっきいのが おとうさん。ちっちゃいのが、わたし！
        M笑: わたしが ね、おとうさんを 時計から ひっぱって、お花見に つれて いくところ！
        O笑: ははは。……わたしは、ひっぱられて いるのか。
        L驚: （……旅人さん。これ）
        : （『時計の 親子』。／　六十年前の 城下町で 見た、むかしから ある 星座。／　……名前を つけたのは、ミアだったんだ）
        M: きゅうじゅうはち……きゅうじゅうきゅう。
        O: つぎで 百だ。
        @w 1
        M微: ……百こめは ね、あした かぞえる。
        O: どうして？ すぐ そこに あるのに。
        M笑: たのしみを、とって おくの！ そしたら、あしたも いっしょに 見られるでしょ？
        @w 1.6
        O切: …………ああ。そうだな。
        O微: あした、いっしょに 数えよう。`); know(g, '星座『時計の 親子』に 名前を つけたのは、ミア'); know(g, 'ミアと オルドは、星を 九十九 数えた。百こめは「あした」'); g.save.flags.wish2 = 1; await g.wait(.6); m.faceTo(k.pos); k.faceTo(m.pos); await talk(g, W, `
        M: モック。あしたは ね、いちばん むずかしい ところに かくれてね！
        M笑: わたしが、ぜったい 見つけて あげるから。
        M: 見つけるまで、うごいちゃ だめだよ？
        K: ヤクソク。モック、ウゴキ マセン。
        K: ミアガ、「ミーツケタ」ト 言ウマデ。
        M笑: うん！`); k.basePose = 'idle'; k.setPose('bow'); await g.wait(.9); k.setPose('idle'); k.walkTo(pt(-16, 26), { speed: 1.9 }); await talk(g, W, `
        L微: え、もう 行くの？ ……はりきってるなあ。
        : モックは、夜の 森の ほうへ、／とことこ 歩いて いった。
        O微: 旅の 人。こんやは 泊まって いって くれ。
        O: ……星は、いいものだな。わすれて いたよ。`); diary(g, 'stars2'); await out(g, '#000', 2); }, cut: 1 },
};
