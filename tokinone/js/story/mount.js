// 第四章 山：こわがりの ヨハンと、砦に のこった ロイ
import { MP, height, V, clamp, T, U, L, TREE, ask, at, bellAt, boss, diary, field, fight, flag, go, item, know, meet, out, pal, propMesh, solved, talk, use, useAll, vr, withElsie } from './lib.js'; import { braziers, fixBridge, lever, rewind } from './gim.js'; import { bannin } from './bosses.js'; import { mail } from './mail.js'; import { stopped } from './ch3.js';
const F = MP.fort; export const SNOW = { sky: 'gray', rot: .6, tint: '#e2eaf8', snow: 1, grass: '#aab09c', grass2: '#8f9a90', grassT: '#d9d6bc', path: '#8f8a8c', rock: '#a2abba', leaf: '#4a7258', leaf2: '#6c8f6a', trees: .5, flowers: 0, sun: '#dfe8ff', sunI: 1.5, hemiS: '#dce6fa', hemiG: '#a8b0c4', hemiI: 1.9, fog: '#c2cede', fogSun: '#dbe4f0', den: .0075, top: '#e6ecf6', topH: 30, grassD: .10 };
export const snow = (g, k = 1) => { g.fx.em = [...g.fx.em, { type: 'snow', p: V(0, 0, 0), fn: (f, dt) => { const c = g.player.head; if (c.y < 24 || g.dgn) return; for (let i = 0; i < 2; i++) if (Math.random() < dt * 42 * k) f.add(V(c.x + (Math.random() - .5) * 22, c.y + 3 + Math.random() * 3, c.z + (Math.random() - .5) * 22), { k: 0, c: '#ffffff', s0: .035, s1: .03, life: 5, vy: -.9, vx: -.5, sway: .6, a: .9, fi: .2 }); } }]; };
const hush = () => { U.uWaveC.value.set(F[0], 46, F[1]); U.uWaveR.value = 31; U.uGrayIn.value = .92; U.uGray.value = 0; };
export const mount = {
  mt1: { name: 'こわがりの 山道', recap: '四つの 鐘を 鳴らす 旅。つぎは 北の 山。砦には、ヨハンの 友だち ロイが、仲間を かばって のこって いる。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: SNOW }); at(g, V(88, 0, -116), V(108, 0, -150)); await withElsie(g, 86.6, -114); this.G = pal(g, await g.person('johan', 90.5, -113, { name: 'ヨハン', to: V(108, 0, -150) })); this.G.atkT = 2; this.G.shot = '#cfe0ff'; g.snd.music('snow', { v: .75 }); g.fieldMusic = 'snow'; snow(g); await mail(g); },
    async run(g) { const l = g.elsie, G = this.G, W = { L: l, G }; g.noWild = true; meet(g, 'johan'); await talk(g, W, `
        L: さむい……！ 息が まっしろ。
        G: 北の 砦は、この 坂の 上だ。
        G苦: …………足が、重いな。いや、雪の せいだ。雪の。
        ? こわいの？／休む？
        G: こ、こわくなんか……。
        G切: ……こわいよ。あそこには、もう 行けないと 思ってた。`); const st = [[106, -146, [['yuki', 112, -156], ['yuki', 108, -160], ['kori', 116, -158]], `
        G: ……なあ。ロイの やつ、まだ、砦に いるのか。
        L切: うん。本に 書いて あったの。「仲間を かばい、雪の 中に 立つ」って。
        G切: ……あいつらしいや。ばかで、うるさくて、いつも わらってて……。
        G切: おれの、たった 一人の 友だちだ。`], [128, -180, [['yuki', 134, -190], ['kori', 128, -192], ['yuki', 122, -186], ['kori', 137, -184]], `
        G: 影の 軍が 来た 夜。砦には、十人しか いなかった。
        G悲: おれは……にげたんだ。
        G悲: ロイが、「先に 行って、助けを 呼んで こい」って 言った。
        G泣: おれは、ふりむかなかった。……助けも、呼べなかった。
        @w 1
        L切: ……だから、村に 一人で いたんだね。
        ? いま、行けば いい／にげて、よかったんだよ
        0> G: ……まにあうかな。
        0> L怒: まにあわせるの！
        1> G驚: よかった……？
        1> L: うん。にげたから、いま、助けに 行けるんだよ。
        G: ……ああ。行こう。`]]; for (const [x, z, ms, tx] of st) { g.fieldMusic = null; await go(g, '山道を のぼって、北の 砦へ', V(x, 0, z), 7); await fight(g, ms, { note: '雪の 魔物が あらわれた！' }); await talk(g, W, tx); } await go(g, '砦の 門まで のぼろう', V(F[0], 0, F[1] + 18.5), 3.4); await out(g, '#fff', 1); }, cut: 1 },
  mt2: { name: '止まった 砦', recap: 'ヨハンは むかし、友だちの ロイを のこして、砦から にげた。こんどは、助けに 行く。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: SNOW }); at(g, V(F[0], 0, F[1] + 18.6), V(F[0], 0, F[1])); await withElsie(g, F[0] - 1.4, F[1] + 20.4); this.G = pal(g, await g.person('johan', F[0] + 1.6, F[1] + 20.6, { name: 'ヨハン', to: V(F[0], 0, F[1]) })); g.snd.music('still', { v: .7 }); g.fieldMusic = null; g.lockMusic = true; hush(); const R = this.R = await stopped(g, 'roi', F[0] + 6.4, F[1] + 5.4, { pose: 'guard', to: V(F[0] - 2, 0, F[1] + 11) }); R.name = 'ロイ'; for (const [x, z, p] of [[8.6, 3.0, 'scared'], [6.8, 2.2, 'kneel'], [9.6, 5.2, 'scared']]) await stopped(g, 'soldier', F[0] + x, F[1] + z, { pose: p, to: V(F[0], 0, F[1] + 11) }); const ice = new T.Group(); for (let i = 0; i < 7; i++) { const m = new T.Mesh(new T.ConeGeometry(.34 + (i % 3) * .12, 1.7 + (i % 4) * .5, 6), new T.MeshToonMaterial({ color: '#a8dcff', transparent: true, opacity: .85 })); m.position.set(F[0] + 3.6 + Math.sin(i * 1.3) * 1.3, height(F[0] + 4, F[1] + 7) + .7, F[1] + 7.6 + Math.cos(i * 1.7) * 1.2); m.rotation.set(.5, i, -.6); ice.add(m); } g.stage.scene.add(ice); g.thing({ m: ice, r: 0, pos: () => V(F[0], 0, F[1]) }); },
    async run(g) { const l = g.elsie, G = this.G, R = this.R, W = { L: l, G, R }; g.noWild = true; g.noSword = true; await talk(g, W, `
        L驚: ここから、色が ない。……書庫の あった 世界と、おなじだ。
        : （砦だけ、もう 時が 止まって いる）
        L: 影の 主が、ためしたのかも。……時を 止める、練習を。
        : （手くびの 鈴が 光る。／　鈴の そばなら、うごけるようだ）`); l.look = G.look = null; await go(g, '砦の 中へ 進もう', V(F[0] + 2.6, 0, F[1] + 10.8), 3.4); G.busy = 1; G.walkTo(V(F[0] + 4.8, 0, F[1] + 5.0)); await g.wait(3); G.faceTo(R.pos); await talk(g, W, `
        G驚: ……ロイ。
        @w 1
        : 若い 兵士が、仲間の まえに 立って、／剣を かまえた まま、止まって いる。
        G泣: ばかやろう……。まだ、立ってたのか。
        G泣: あれから、ずっと。……ここに、立ってたのか。
        @w 1.2
        L切: ヨハン……。
        G: ……鐘だ。鐘を 鳴らせば、うごくんだな？
        L: うん。でも、鐘の 綱が 凍りついてる。
        G: 巻き上げ機が、砦の 地下に ある。そいつを うごかせば、綱が おりる。
        G怒: 行くぞ。……こんどは、おれが 先に 行く。`); meet(g, 'roi'); G.busy = 0; const d = V(F[0], 0, F[1] - 6.6); await use(g, d, '砦の 地下へ おりる', { goal: '砦の おくの 扉から、地下へ 行こう', r: 2.8 }); g.sfx('door'); await out(g); }, cut: 1 },
  mt3: { name: '砦の 地下', recap: '砦だけ、もう 時が 止まって いた。ロイは 仲間を かばった まま、うごかない。鐘の 綱を うごかすため、地下へ おりる。', async set(g) { const D = this.D = await g.enter({ theme: 'fort', era: 'war', gates: 'XYZ', bridge: 'W', map: `
 #######t######
 #P..B#.......#
 #....X..r....#
 #..C.#.......#
 ####t###.#####
        #W#
        #W#
        #W#
 ########.####
 #...........t
 #.c..R...b..#
 #...........#
 ######Y######
      #.#
  ####...####
  #.........#
  t.D..1..E.#
  #.........#
  #...F.....#
  ######Z####
       #.#
      ##.###
      #..K.#
      ######` }), S = D.spots; at(g, S.P, V(D.X(5), D.Y, D.Z(2))); await withElsie(g, S.P.x + .8, S.P.z + 1.6, { y: D.Y }); this.G = pal(g, await g.person('johan', S.P.x + 2.4, S.P.z + .8, { name: 'ヨハン', y: D.Y })); this.G.atkT = 2; this.G.shot = '#cfe0ff'; g.snd.music('cave', { v: .7 }); g.fieldMusic = null; g.lockMusic = true; const nt = this.nt = propMesh('books', 1.5); nt.position.copy(S.R).y += .95; const tb = propMesh('crate', 1.0); tb.position.copy(S.R); g.stage.scene.add(nt, tb); g.thing({ m: tb, r: 0, pos: () => S.R }); g.thing({ m: nt, r: 0, pos: () => S.R }); g.world.solid.add(g.world.solid.cells, { x: S.R.x, z: S.R.z, r: .6, y0: D.Y - 1, y1: D.Y + 2 }, 1); },
    async run(g) { const l = g.elsie, G = this.G, D = this.D, S = D.spots, W = { L: l, G }, Y = { y: D.Y }; g.noWild = true; await talk(g, W, `
        G: 門が 凍ってる。火ばちに 火を つければ、とけるはずだ。
        L: 火なら、旅人さんの 出番だね！`); await braziers(g, [S.B, S.C], '火ばちに 火を ともそう'); await g.openGate('X'); await go(g, '地下の おくへ', V(D.X(8), D.Y, D.Z(2)), 2.6); await fight(g, [['yuki', D.X(10), D.Z(1), Y], ['yuki', D.X(12), D.Z(3), Y], ['kori', D.X(11), D.Z(2), Y]], { quiet: 1 }); await talk(g, W, `
        G: くそ、橋が 落ちてる……。
        L微: だいじょうぶ。旅人さんの 鈴は ね、すごいんだよ。`); await fixBridge(g, D, 'W', V(D.X(8), D.Y, D.Z(4) - .4), { goal: '鈴で、橋の 時を まきもどそう', col: '#8a8f9c' }); G.express({ o: .5 }); await talk(g, W, `
        G驚: な……なおった！？
        G: ……その 鈴で、あの 夜にも もどれるのか？
        ? それは、できない
        G切: ……だよな。
        G: いいんだ。もどれなくても、すすめるなら。`); await go(g, '橋を わたって、兵士の 部屋へ', V(D.X(8), D.Y, D.Z(9)), 2.6); await fight(g, [['kage', D.X(4), D.Z(9), Y], ['kage', D.X(10), D.Z(11), Y], ['kori', D.X(6), D.Z(11), Y]], { quiet: 1 }); await use(g, S.R, '机の 上の 手帳を 読む', { goal: '机の 上の 手帳を しらべよう', dy: 1.0, r: 2.4 }); g.snd.music('memory', { v: .55, in: 2 }); await talk(g, W, `
        手帳: 「ヨハンは、ぶじに 村へ ついた だろうか」
        G驚: ……ロイの 字だ。
        手帳: 「あいつは、自分を 弱虫だと 思って いる。／でも、おれは 知って いる」
        手帳: 「入隊の 日、こわくて にげようと したのは、おれの ほうだ。／あいつが 手を にぎって くれた。ふるえた 手で」
        手帳: 「だから おれは、一回だけ、かっこつけて みる」
        @w 1.4
        G泣: ……っ。
        G泣: ばか、やろう……。
        ? 肩に 手を おく／待つ
        @w .8
        L切: …………。
        G: ……わすれてたよ。あいつも、こわがりだった。
        G怒: 行こう。文句を 言って やらなきゃ、気が すまねえ。`); know(g, 'ロイも、ほんとうは こわがり だった。ヨハンを にがす ために 残った'); g.snd.music('cave', { v: .7, in: 2 }); await g.openGate('Y'); await go(g, 'さらに 下へ おりよう', V(D.X(7), D.Y, D.Z(14)), 2.6); await fight(g, [['kori', D.X(4), D.Z(16), Y], ['kori', D.X(10), D.Z(16), Y], ['yuki', D.X(6), D.Z(18), Y], ['yuki', D.X(8), D.Z(17), Y]], { note: '氷の 魔物が あらわれた！' }); await braziers(g, [S.D, S.E, S.F], '火ばちに 火を ともして、氷を とかそう'); await g.openGate('Z'); await lever(g, S.K, 0, { goal: '巻き上げ機の レバーを 引こう' }); g.sfx('gear'); g.sfx('rumble'); await talk(g, W, `
        L笑: うごいた！ 上で、綱が おりる 音が する！
        @s roar
        G驚: ……なんだ、いまの 声は。
        L驚: 氷を とかしたから……なにか、目を さました！？`); await out(g); }, cut: 1 },
  mt4: { name: '夜の鐘', recap: 'ロイの 手帳を 読んだ。ロイも、ほんとうは こわがり だった。鐘の 綱は おりた。だが、砦の 庭で なにかが 目を さました。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: SNOW }); at(g, V(F[0] + 1.5, 0, F[1] + 3), V(F[0], 0, F[1] + 14)); await withElsie(g, F[0] - 1.4, F[1] + 2.2); this.G = pal(g, await g.person('johan', F[0] + 3.4, F[1] + 2.6, { name: 'ヨハン', to: V(F[0], 0, F[1] + 12) })); this.G.atkT = 2; this.G.shot = '#cfe0ff'; g.snd.music('still', { v: .6 }); g.fieldMusic = null; g.lockMusic = true; snow(g, 1.6); hush(); const R = this.R = await stopped(g, 'roi', F[0] + 11.4, F[1] + 3.4, { pose: 'guard', to: V(F[0], 0, F[1] + 9) }); R.name = 'ロイ'; this.S = []; for (const [x, z, p] of [[13.4, 1.6, 'scared'], [12.0, .6, 'kneel'], [14.2, 3.6, 'scared']]) this.S.push(await stopped(g, 'soldier', F[0] + x, F[1] + z, { pose: p, to: V(F[0], 0, F[1] + 9) })); },
    async run(g) { const l = g.elsie, G = this.G, R = this.R, W = { L: l, G, R }; g.noWild = true; const c = V(F[0] - 1, 0, F[1] + 8.6), m = await boss(g, 'bannin', c.x - 4, c.z + 2, bannin(), { hits: 54, pow: .2, y: 46, bound: { x: c.x, z: c.z, r: 8 } }); g.sfx('roar'); g.player.bound = { x: c.x, z: c.z, r: 9.6 }; await talk(g, W, `
        L驚: 氷の 巨人……！
        コオリノ番人: ……トキヨ、ネムレ。スベテ、コオレ……。
        G苦: う……。足が……。
        @w .6
        G怒: ……ふるえてても、いい。
        G怒: ふるえた まま、行く！ ロイの まえに、立つぞ！`); g.ui.note('こおりの つぶては、剣で うちかえせる', 4); G.setPose('guard'); await m.begin(); g.player.bound = null; await talk(g, W, `
        L笑: やった！ ……ヨハン、けが は！？
        G: へいきだ。……それより、鐘を。
        G: なあ。……おれに、鳴らさせて くれないか。
        ? もちろん`); const B = bellAt(g, 'fort'); G.busy = l.busy = 1; G.basePose = 'idle'; await Promise.race([G.walkTo(V(F[0] + .1, 0, F[1] - 2.1)), g.wait(6)]); l.walkTo(V(F[0] - 2.8, 0, F[1] + .6)); G.faceTo(V(F[0], 0, F[1] - 3)); await go(g, 'ヨハンの そばで 見まもろう', V(F[0] + 1.4, 0, F[1] + .4), 2.4); G.setPose('rope'); await talk(g, W, `
        G: …………。
        G切: ロイ。おそくなって、わるかった。`); await g.wait(.6); await B.pull(1, '綱に 手を そえよう'); g.snd.music('hope', { v: .85, in: 1.5 }); U.uWaveCol.value.set(1, .82, .45); let t = 0; const gs = [R, ...this.S]; await g.until((dt) => { t += dt * (g.fast ? 20 : 1); U.uGrayIn.value = .92 * (1 - clamp(t / 3)); U.uWaveCol.value.setRGB(1, .82, .45).multiplyScalar(.9 * (1 - clamp(t / 3))); return t > 3; }); U.uWaveR.value = -10; U.uWaveCol.value.set(0, 0, 0); for (const p of gs) { p.frozen = 0; p.basePose = 'idle'; } G.setPose('idle'); await talk(g, W, `
        : 色が、もどって いく。／雪が、また ふりはじめる。`); R.setPose('guard'); await g.wait(.8); G.walkTo(V(F[0] + 9.6, 0, F[1] + 4.6), { speed: 3 }); await go(g, 'ロイの ところへ 行こう', V(F[0] + 9.4, 0, F[1] + 3.2), 3.2); R.setPose('idle'); R.look = () => G.headPos(); R.faceTo(G.pos); G.faceTo(R.pos); l.busy = 0; for (const s of this.S) { s.setPose('idle').express({ joy: .5 }); s.look = () => g.player.head; } await talk(g, W, `
        R驚: ……あれ？ 影の 軍は……？
        @w 1
        R: ……ヨハン？
        G泣: …………。
        R微: ……おそかったな。
        @w 1.2
        G泣: わるい。……足が、ふるえてて。
        R笑: しってる。
        @w 1
        G泣: いまも、ふるえてる。
        R微: ……でも、来た。
        @w .8
        G泣: ああ。……来たぞ、ロイ。`); G.walkTo(V(F[0] + 10.6, 0, F[1] + 3.8), { near: .1 }); await g.wait(1.2); G.setPose('hug'); R.setPose('hug'); g.sfx('heart'); await g.wait(2.4); G.setPose('idle'); R.setPose('idle'); l.faceTo(g.player.head); await talk(g, W, `
        L泣: ……ずるいなあ。また、泣いちゃった。
        R: あなたがたが、ヨハンを つれて きて くれたんですね。
        R: おれは ロイ。……こいつの、友だちです。
        G照: て、手帳、読んだぞ。
        R驚: ええっ！？ ……わ、わすれろ！ いますぐ わすれろ！
        L笑: あははっ！
        G: ロイ。たのみが ある。丘の 鐘が 鳴ったら、この 鐘も 鳴らしたい。
        R笑: まかせろ。こんどは、二人でだ。
        R: 旅の 人。これは 砦に つたわる、守りの 石です。
        @i 守りの 石：／最大の たいりょくが ふえた！`); g.st.mhp += 14; g.st.hp = g.st.mhp; g.save.flags.roi = 1; know(g, '山の「夜の鐘」を とりもどした。ヨハンと ロイが 鳴らして くれる'); diary(g, 'roi'); await out(g); }, cut: 1 },
};
