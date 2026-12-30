// 第一章：泣き虫の 鐘守（六十年前）。エルシーの 家、城の 地下牢、影の将軍、城下町の 夜
import { MP, HOME, C0, cas, local, height, V, clamp, T, U, L, TREE, NIGHT, ask, at, chapter, diary, field, fight, flag, go, item, know, meet, out, people, propMesh, solved, talk, use, useAll, vr, withElsie, humOff, campfire } from './lib.js'; import { braziers, fixBridge, lever, stars, stir } from './gim.js'; import { shogun } from './bosses.js'; import { shop } from './folk.js'; import { mail } from './mail.js';
const near = (g, p, r) => Math.hypot(g.player.pos.x - p.x, g.player.pos.z - p.z) < r;
/** 影で できた 柵（近づけない） */
export function barrier(g, p, ry, w = 6, h = 5) { const G = new T.Group(); G.position.copy(p); G.rotation.y = ry; const m = new T.MeshBasicMaterial({ color: '#6a3ab8', transparent: true, opacity: .8 }); for (let i = 0; i < 9; i++) { const b = new T.Mesh(new T.ConeGeometry(.16, h * (.75 + .25 * Math.sin(i * 2.3)), 6), m); b.position.set(-w / 2 + w * i / 8, h * .42, 0); G.add(b); } g.stage.scene.add(G); const c = { x: p.x, z: p.z, hx: w / 2 + .4, hz: .6, c: Math.cos(ry), s: -Math.sin(ry), y0: p.y - 4, y1: p.y + 9 }; c.s = Math.sin(ry); g.world.solid.add(g.world.solid.cells, c, w); g.thing({ m: G, r: 0, pos: () => p }); g.until((dt) => { m.opacity = .6 + .25 * Math.sin(g.t * 3); if (Math.random() < dt * 16) g.fx.add(V(p.x + Math.cos(ry) * (Math.random() - .5) * w, p.y + Math.random() * h * .8, p.z - Math.sin(ry) * (Math.random() - .5) * w), { k: 1, c: '#5a3a98', a: .5, s0: .2, s1: .5, life: 1.2, vy: .6 }); return !G.parent; }); return { open: () => { c.y1 = -1e6; g.stage.scene.remove(G); g.sfx('pop'); } }; }
export const ch1 = {
  house: { name: 'お父さんの 日記', recap: '六十年前の 村で、若い ころの ヨハンじいさんに 会い、盾を もらった。お城へ 行く まえに、エルシーが 家に よりたいと いう。', async set(g) { await g.era('war', { tree: TREE.war, field: false }); g.noWild = true; at(g, V(-160, 0, 176), local(HOME, 0, 3)); const l = await withElsie(g, -161.5, 178); field(g, 'war'); this.l = l; },
    async run(g) { const l = g.elsie, W = { L: l }; g.noWild = true; g.noSword = true; l.faceTo(g.player.head); await talk(g, W, `
        L切: ねえ、旅人さん。ちょっとだけ、よっても いい？
        L切: あれ、わたしの 家。……きのうから、まだ 入って ないの。`); l.busy = 1; l.walkTo(local(HOME, .9, 4.6)); await go(g, 'エルシーの 家へ 行こう', local(HOME, 0, 5), 2.6); l.faceTo(local(HOME, 0, 0));
      await talk(g, W, `
        : （ここは……。／　ばあちゃんの 家と、おなじ 場所だ）
        L微: どうしたの？ へんな 顔して。
        ? ばあちゃんの 家に にてる／なんでもない
        0> L笑: へえ！ じゃあ、おばあちゃんとは しゅみが 合いそう。
        1> L微: ふうん？ ……へんな 旅人さん。
        L悲: ……いっしょに、入って くれる？`); l.walkTo(local(HOME, .6, -.2)); await go(g, '家の 中へ 入ろう', (() => { const p = local(HOME, -.2, 1.2); p.y = 10; return p; })(), 1.6); l.faceTo(local(HOME, -1.75, .2)); g.snd.music('memory', { v: .5, in: 3 });
      await talk(g, W, `
        @w .8
        L悲: 火が、きえてる。……あたりまえか。
        L切: あれが、お父さんの いす。
        L切: 朝ね、あそこで スープを のんで、「いってくる」って 出て いったの。
        L悲: わたし、ねぼけてて……。
        L泣: 「いってらっしゃい」って、言わなかった。
        @w 1.6`);
      const sp = local(HOME, .15, -2.35); sp.y = 10; await use(g, sp, '古い 本を 手に とる', { goal: 'たなの 上の、古い 本を 見て みよう', r: 2.0, dy: 1.1 }); l.faceTo(g.player.head); l.express({ o: .4 });
      await talk(g, W, `
        L驚: それ……『鐘の 日記』だ。お父さんが、まいばん 書いてた。
        日記: 「きょうも 鳴った。あしたも 鳴らす」
        日記: 「きょうも 鳴った。あしたも 鳴らす」
        L微: ふふ。まいにち おなじ こと しか 書いて ない。
        日記: 「きょう、エルシーが はじめて 一人で 鐘を 鳴らした。／へたくそで、いい 音だった」
        L切: …………。
        日記: 「きょうも 鳴った。／夜、旅の 男が 来た。手から、油の においが した」
        日記: 「『鐘が 鳴る たびに、むすめが 消えて いく』／そう 言って、男は 泣いた」
        L驚: ……おとといの 夜だ。わたし、ねてた。
        日記: 「わたしには、スープを 出す ことしか できなかった」
        @w .8
        日記: 「あしたは、エルシーに うたを 教える。やくそくだ」
        @w 1.2
        L泣: ……これが、さいごの ページだ。
        @w 1.8`); ask(g, 'お父さんを たずねて 来た、油の においの 男は だれか'); l.setPose('cry'); await g.wait(1.6); await g.ui.choose(['そばに いる', '背中を さする']); g.sfx('heart'); g.player.buzz('right', .3, 200); await g.wait(1.4); l.setPose('idle');
      await talk(g, W, `
        L切: ……ありがと。
        L微: わたしも、書く。きょうの ぶん。
        日記: 「きょうは、鳴らなかった。たくさん 泣いた。／へんな 旅人さんに 会った。あした、鐘の 舌を とりかえす」
        L笑: よし！ ……おなか、すいたね。スープ、つくって あげる！
        L微: お父さんの まねだけど。……つくるの、はじめて なんだ。`); diary(g, 'first'); know(g, 'エルシーは、お父さんの『鐘の 日記』の 続きを 書きはじめた');
      const pot = local(HOME, -2.85, -2.3), py = g.world.ground(pot.x + 1, pot.z, 10) + .62; g.fx.em = [...g.fx.em, { type: 'hearth', p: V(pot.x, py - .35, pot.z), s: .4 }]; l.walkTo(local(HOME, -1.7, -1.2)).then(() => l.faceTo(pot)); g.snd.music('home', { v: .6, in: 2 }); await go(g, 'かまどの そばへ 行こう', (() => { const p = local(HOME, -1.5, -1.9); p.y = 10; return p; })(), 1.5); await g.say(l, 'まぜるの、手つだって！', { joy: .7 }); await stir(g, V(pot.x + Math.sin(HOME.ry + 1.2) * .25, py, pot.z + Math.cos(HOME.ry + 1.2) * .25)); for (let i = 0; i < 16; i++) g.fx.add(V(pot.x, py + .2, pot.z), { k: 1, c: '#3a3436', a: .7, s0: .15, s1: .7, vy: .9, vx: (Math.random() - .5) * .5, vz: (Math.random() - .5) * .5, life: 2.2 });
      await talk(g, W, `
        L驚: あっ！ こ、こげてる！？
        L悲: ……まっくろだ。
        @s sip
        @w .8
        : ……にがい。／……あれ？ この 味、しってる。
        ? でも、あたたかい／おかわり
        0> L切: ……お父さんも、いつも そう 言って くれた。
        1> L驚: ええっ！？ ……むり しなくて いいよ？
        L笑: ふふっ。へんなの。
        L微: きょうは、とまって いって。あしたの 朝、お城へ 行こう。
        @hum
        : その夜、エルシーは となりの 部屋で、／おそくまで 日記を 書いて いた。`); g.save.flags.soup1 = 1; await out(g); }, cut: 1 },
  castle: { name: '影に ふさがれた 城', recap: '橋で、にげて きた 人びとを 助けた。みんなは、ヨハンの いる 村へ もどって いった。鐘の「舌」を とりかえしに、お城へ 向かう。', async set(g) { await g.era('war', { tree: TREE.war }); at(g, V(60, 0, 40), V(92, 0, 38)); await withElsie(g, 58.4, 41.4); },
    async run(g) { const l = g.elsie, W = { L: l }; field(g, 'war'); g.noWild = false; const gt = cas(0, 38), s = await g.person('soldier', cas(5.6, 41).x, cas(5.6, 41).z, { name: '傷ついた 兵士', pose: 'kneel', to: cas(0, 60) }); s.express({ sorrow: .6 }); const B = barrier(g, (() => { const p = cas(0, 36.4); p.y = height(p.x, p.z); return p; })(), C0.ry, 7.4, 5.5); g.ui.setGoal('お城へ 行こう', cas(0, 41)); await g.until(() => { return near(g, cas(0, 41), 7) || (g.fast && (g.player.place(cas(0, 42), 0), true)); }); await g.until(() => !g.ui.busy); g.noWild = true; g.ui.setGoal(null); l.express({ sorrow: .5 }); W.S = s;
      await talk(g, W, `
        L驚: 門が、影で ふさがれてる……！
        S悲: う……。きみたち、にげろ。中には 影の将軍が いる。
        S: 町の みんなは、城の 地下牢に つかまった……。
        L怒: 地下牢……！ どこから 入れるの？
        S: 堀の わきに、古い 水路が ある。そこから、牢の うらへ 出られる はずだ。
        ? 助けに 行こう
        L微: うん。みんなで、いっしょに 出よう。`); s.busy = 1; know(g, '町の 人びとが、城の 地下牢に つかまって いる'); const w = cas(-22, 39.5); await use(g, () => w, '水路へ 入る', { goal: '堀の わきの、古い 水路へ 行こう', r: 3.4 }); g.sfx('splash'); await out(g); }, cut: 1 },
  jail: { name: '城の 地下牢', recap: '城の 門は、影で ふさがれて いた。つかまった 町の 人びとを 助けるため、古い 水路から 地下牢へ 入った。', async set(g) { const D = this.D = await g.enter({ theme: 'jail', era: 'war', gates: 'XGHIY', bridge: 'W', map: `
######t##############
#P..B#........##.a.##
#....X........G....t#
#...C#..#t##..##...##
######..#  #..#######
     #..#  #...#.e.##
  ####..####...H...t#
  #........#...#...##
  t...1....#..##t####
  #.....LM.t..#
  ####WW####.########
     #WW#  #.....I..#
     #WW#  #######.dt
 #####..####   #...#
 #.........#   #####
 t..2..R...#
 #.....#...#
 ###Y###t###
   #.#
   #E#
   ###` }); const S = D.spots; at(g, S.P, S.B); const l = await withElsie(g, S.P.x + 1, S.P.z + 1.4, { y: D.Y }); g.snd.music('cave', { v: .75 }); g.fieldMusic = null; g.lockMusic = true; this.p = []; for (const [n, k, q] of [['woman', 'a', '町の 人'], ['kid', 'e', '町の 子'], ['post', 'd', '郵便屋']]) { const c = D.rows.findIndex((r) => r.includes(k)), x = D.X(D.rows[c].indexOf(k)), z = D.Z(c); const w = await g.person(n, x, z, { name: q, y: D.Y, pose: n === 'kid' ? 'sitcry' : 'kneel', yaw: 1.6 }); w.express({ sorrow: .7 }); this.p.push(w); } },
    async run(g) { const l = g.elsie, D = this.D, S = D.spots, W = { L: l, A: this.p[0], B: this.p[1], D: this.p[2] }, Y = { y: D.Y }; g.noWild = true;
      await talk(g, W, `
        L悲: うう、まっくら。……ねえ、手、つないでて いい？
        L驚: あ、火ばちだ。ヒノの まほうで、火を つけて みて！`); g.ui.note(vr(g) ? '左トリガーを ためて、火ばちに 投げよう\n近くで A ボタンでも つけられる' : 'Q を ためて 投げるか、近くで E', 5); await braziers(g, [S.B, S.C], '火ばちに 火を ともそう'); await g.openGate('X'); await g.say(l, 'ひらいた！', { joy: .7 });
      const free = async (gate, w, lines) => { await g.openGate(gate); w.basePose = 'idle'; w.setPose('idle').express({ joy: .8 }); const q = g.player.pos; await Promise.race([w.walkTo(V(q.x, 0, q.z), { near: 1.7, speed: 3.8 }), g.wait(7)]); w.stop(); w.faceTo(g.player.head); await talk(g, W, lines); w.busy = 1; };
      await fight(g, [['kage', D.X(8), D.Z(2), Y], ['kage', D.X(12), D.Z(3), Y]], { quiet: 1 }); await lever(g, V(D.X(12), D.Y, D.Z(1) - .9), 0, { goal: 'レバーを 引いて、牢を あけよう' });
      await free('G', this.p[0], `
        A泣: ああ……ありがとう。もう だめかと 思って いました。
        A: おくに、子どもが つれて いかれたんです。どうか……！`);
      await fight(g, [['kage', D.X(12), D.Z(7), Y], ['tomo', D.X(13), D.Z(6), Y]], { quiet: 1 }); await lever(g, V(D.X(12) - 1.2, D.Y, D.Z(5)), Math.PI / 2, { goal: '次の レバーを さがそう' });
      await free('H', this.p[1], `
        B泣: うわああん！ こわかったよう……！
        L切: もう だいじょうぶ。……だいじょうぶ、だいじょうぶ。
        : （……その 言葉。／　ばあちゃんの 口ぐせだ）
        L微: お父さんがね、こわい ときに いつも 言って くれたの。
        B微: ……うん。だいじょうぶ、だいじょうぶ。`);
      await fight(g, [['kage', D.X(5), D.Z(7), Y], ['kage', D.X(3), D.Z(9), Y], ['tomo', D.X(8), D.Z(8), Y]], { quiet: 1 }); await lever(g, S.L, 0, { goal: '左の 部屋の レバーを 引こう' });
      this.p[2].faceTo(g.player.head); await go(g, '右下の 牢へ 行こう', V(D.X(14), D.Y, D.Z(11)), 3.2); await free('I', this.p[2], `
        D笑: 助かりましたあ！ わたし、郵便屋です！
        D悲: 手紙を とどける とちゅうで、つかまっちゃって……。でも ほら、かばんは ぶじ！
        D: 戦の せいで、とどけられない 手紙が いっぱい なんです。
        D微: お礼に、これを。……あとで 町で 会いましょうね！
        @i 薬草を 2こ もらった！`); g.st.herb = Math.min(9, g.st.herb + 2); meet(g, 'post'); g.save.flags.post = 1;
      l.express({ sorrow: .4 }); await go(g, '南の 通路へ 進もう', V(D.X(6), D.Y, D.Z(9)), 3.0); await talk(g, W, `
        L悲: 橋が、くずれてる……。
        @s hand
        L驚: 旅人さん、鈴が 光ってる！ ……もしかして。`); await fixBridge(g, D, 'W', V(D.X(5.5), D.Y, D.Z(9) + .6), { goal: '鈴を 鳴らして みよう' });
      await talk(g, W, `
        L驚: すごい……！ こわれる まえに、もどった！
        L微: その 鈴、時を 少しだけ よびもどせるんだ。`); g.save.flags.rewind = 1; know(g, '小さな 鈴は、こわれた ものの 時を よびもどせる');
      await go(g, '橋を わたって、おくへ 進もう', V(D.X(6), D.Y, D.Z(14)), 2.6); g.sfx('roar'); g.ui.note('牢番が あらわれた！', 2.5); await fight(g, [['kage', S[2].x, S[2].z, { ...Y, lv: g.st.lv + 1 }], ['kage', D.X(8), D.Z(15), Y], ['tomo', D.X(3), D.Z(16), Y], ['tomo', D.X(9), D.Z(14), Y]]); await lever(g, S.R, 0, { goal: 'さいごの レバーを 引こう' }); await g.openGate('Y');
      await talk(g, W, `
        L: この 先が、城の 中庭だ。……将軍が いる。
        L怒: お父さんの 鐘を、かえして もらう。`); await go(g, '階段を 上がって、中庭へ', S.E, 1.6); await out(g); }, cut: 1 },
  shogun: { name: '影の将軍', recap: '地下牢の 人びとを 助けだした。この 先の 中庭に、鐘の「舌」を ぬすんだ 影の将軍が いる。', async set(g) { await g.era('war', { tree: TREE.war, field: false }); at(g, cas(0, 31), cas(0, 10)); const p = cas(1.6, 32); await withElsie(g, p.x, p.z); field(g, 'war'); g.noWild = true; },
    async run(g) { const l = g.elsie, court = cas(0, 21), W = { L: l, S: '影の将軍' }; g.noWild = true; delete W.S; await go(g, '城の 中庭へ', court, 9); g.fieldMusic = null; g.snd.music(null, { out: .6 }); g.sfx('roar'); const far = cas(0, 13.5), m = await g.spawn('shogun', far.x, far.z, { hits: 40, pow: .22, sight: 90, leash: 200, y: 22 }); m.script = () => { m.wantMv = 0; m.wantYaw = Math.atan2(g.player.head.x - m.pos.x, g.player.head.z - m.pos.z); }; await g.wait(1.2); l.setPose('scared'); await talk(g, W, `
        影の将軍: ……鐘は、もう 鳴らぬ。
        影の将軍: 時は、わが 主の もの。あしたなど、来なくて よい。`); l.setPose('idle').express({ angry: .7 }); await g.say(l, 'そんなの、だれも たのんでない！ 舌を かえして！'); g.boss = m; g.lockMusic = true; g.snd.music('boss', { in: .1 }); g.ui.note('赤い 輪の 外へ よけて、\nすきを ねらおう！', 4); m.script = shogun(); if (g.fast) m.hp = 1; g.player.bound = { x: court.x, z: court.z, r: 22 }; await g.until(() => !m.alive); g.boss = null; g.player.bound = null; for (const q of g.mons) if (q !== m && q.alive) q.hurt(9999); g.snd.music(null, { out: 1.5 }); await g.wait(1.4); await g.say('影の将軍', '主よ……。どうか、あの子を……。'); await item(g, '「鐘の 舌」を とりもどした！'); g.lockMusic = false; field(g, 'war'); l.faceTo(g.player.head); await talk(g, W, `
        L笑: やった……！ これで 鐘が 鳴らせる！
        L微: でも……「あの子」って、だれの ことだろう？`); ask(g, '影の 主が 言う「あの子」とは、だれか'); } },
  town: { name: '城下町の 夜', recap: '影の将軍を たおし、王さまから 旅人の 剣を もらった。その夜、城下町では ささやかな お祝いが ひらかれた。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: NIGHT }); g.peace = true; g.noWild = true; at(g, V(133, 0, 23), V(143, 0, 6)); await withElsie(g, 131.5, 24.5); g.snd.music('port', { v: .55 }); await campfire(g, 137.5, 14.5); this.P = {}; const A = [['post', 139.6, 17.6, '郵便屋'], ['merchant', 147.4, 11.4, '旅の 商人'], ['woman', 134.6, 11.5, '町の 人'], ['kid', 135.6, 16.8, '町の 子'], ['soldier', 150, 3, '兵士'], ['maid', 129.5, 17.2, '宿の 娘'], ['man', 139.2, 10.6, 'パン屋']]; for (const [n, x, z, q] of A) this.P[n] = await g.person(n, x, z, { name: q, to: V(137.5, 0, 14.5), emo: { fun: .6 } }); },
    async run(g) { const l = g.elsie, P = this.P, W = { L: l, Y: P.post, A: P.woman, K: P.kid, P: P.man, M: P.maid }; g.noSword = true; await talk(g, W, `
        A笑: 来た来た！ 町の 恩人さんたちだよ！
        P笑: 牢から 出られた お祝いだ。パンを やいたぞ。小麦が すこし しか ないから、小さいけどな。
        L笑: いただきます！ ……おいしい！
        K: ねえ、鐘守の おねえちゃん。あした、鐘 鳴る？
        L微: 鳴るよ。ぜったい 鳴らす。`);
      g.talkTo(P.soldier, ['あなたがたの おかげで、家に 帰れます。', '……北の 砦の 仲間たちは、まだ 帰って こないんです。雪の 中で、どうして いるだろう。']); g.thing({ who: P.merchant, pos: () => P.merchant.pos, dy: 1, r: 2.4, label: '買い物を する', use: () => shop(g, P.merchant, 'いらっしゃい。旅の したくは だいじですよ。') }); g.ui.note('商人から 薬草や よろいを 買えます', 4);
      await go(g, '郵便屋さんと 話そう', P.post.pos, 2.3); P.post.faceTo(g.player.head); await talk(g, W, `
        Y: 恩人さん！ じつは、おねがいが あるんです。
        Y悲: この 五つの 手紙。戦で 道が あぶなくて、まだ とどけられて ないんです。
        Y: 旅の とちゅうで あて先の 人に 会ったら、わたして もらえませんか。
        ? まかせて／やって みる
        Y笑: ありがとう！ 「とどかない 手紙は ない」。それが 郵便屋の 合言葉です！
        @i とどかなかった 手紙を 五つ あずかった`); g.save.flags.mail = 1; know(g, '郵便屋から 手紙を 五つ あずかった。あて先の 人は、道ばたに いる'); await go(g, '宿の 娘に、部屋を たのもう', P.maid.pos, 2.3); await talk(g, W, `
        M笑: お部屋、とって ありますよ。お代は いりません！
        M: 鐘守さんは……あら、屋根の 上に のぼって いっちゃいました。`); g.dismiss(l); await out(g); }, cut: 1 },
  roof: { name: '時計の 親子', recap: '城下町の お祝いの 夜。ねむれない エルシーが、ひとりで 空を 見て いる。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: NIGHT }); g.peace = true; g.noWild = true; at(g, V(131.5, 0, 65), V(127, 0, 59)); const l = await withElsie(g, 126.4, 59.6, { pose: 'sit', look: false }); l.busy = 1; l.faceTo(V(110, 0, 34)); l.yaw = l.tyaw; g.snd.music('camp', { v: .7 }); g.fieldMusic = null; },
    async run(g) { const l = g.elsie, W = { L: l }; g.noSword = true; await go(g, 'エルシーの となりへ 行こう', l.pos, 2.2); l.look = () => g.player.head; await talk(g, W, `
        L微: ……あ、旅人さんも ねむれないの？
        L切: 屋根から おりて、ここまで 来ちゃった。町が あかるくて、星が 見えなくて。
        L: ねえ。鐘守って、どう 思う？
        L切: まいにち、おなじ 鐘を 鳴らす だけ。……わたし、お父さんに 言っちゃった ことが あるの。「つまんない」って。
        ? お父さんは なんて？
        L微: わらってた。「おなじじゃ ないぞ」って。
        L: 「きのうより、一日ぶん さきに すすんでる」って。
        L切: そのときは、わかんなかった。
        @w 1
        L驚: あ、見て！ 『時計の 親子』だ！`); l.look = null; const yaw = Math.atan2(17, 25); g.ui.setGoal('星を つないで、星座を 見つけよう'); await stars(g, yaw, [[-16, 24], [-11, 38], [-3, 33], [3, 40], [9, 30], [17, 26]]); g.ui.setGoal(null); l.look = () => g.player.head; await talk(g, W, `
        L笑: 大きいのが お父さん、小さいのが 女の子。
        L: 女の子が、お父さんを 時計から ひっぱって いこうと してるんだって。むかしから ある 星座なの。
        ? どこへ？／なぜ？
        L微: さあ。……お花見、とか？
        L笑: ふふっ。
        @w 1
        L切: ねえ、旅人さん。六十年あとにも、この 星、ある？
        ? あるよ。おなじ 星が
        L笑: そっか。じゃあ、おなじ 空を 見てるんだ。
        L眠: ……ふあ。ねむく なってきた。もうちょっとだけ、ここに いよ……。
        : エルシーは、となりで すぐに ねむって しまった。`); diary(g, 'stars1'); know(g, '『時計の 親子』という 星座が ある'); await out(g, '#000', 2); }, cut: 1 },
};
