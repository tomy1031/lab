// 序章：鐘が 鳴ったら、帰って おいで。── 子どもの ころの 夕方／十八の 誕生日／鐘まつり／行列／夕方の 鐘と、影
import { MP, HOME, local, height, V, clamp, lerp, T, U, BABA, TREE, ask, at, field, go, use, useAll, know, vr, talk, meet, item, propMesh, humOff, out, solved, flag, journey, treeP } from './lib.js';
import { VIEW, TOWN, townEye, EVENING, lights, burnFar, skyLanterns, creep, allStop, bellCart, drive, progress, pull, C } from './stage.js'; import { kami, KAMI } from './kami.js';
/** 見はらしに 立って、町の ほうへ f、右へ r の 場所 */
export const rel = (f, r) => { const x = TOWN.x - VIEW.x, z = TOWN.z - VIEW.z, l = Math.hypot(x, z); return V(VIEW.x + x / l * f - z / l * r, 0, VIEW.z + z / l * f + x / l * r); };
const J = 'ヨハンじいさん', N = 'ナギじいさん', PAN = 'パン屋さん', bp = () => V(MP.bell[0], 0, MP.bell[1]);
const GOLD = { ...EVENING, sky: 'dusk' };
export const ch0 = {
  // ───────── 十年まえの 夕方。物語の やくそく（鐘＝おかえり）を、手の ぬくもりで おぼえる
  dusk: { name: '帰り道', recap: '', async set(g) { await g.era('now', { tree: TREE.now, field: false, fest: false, look: GOLD }); g.peace = true; g.noMenu = false; g.noSword = true; g.fieldMusic = null; g.player.bell.visible = false; g.player.eye = 1.06; at(g, VIEW, TOWN); const b = this.b = await g.person('baba', MP.bell[0] - 1.3, MP.bell[1] + 1.1, { name: BABA, old: 1, to: bp(), pose: 'rope' }); b.noTurn = 1; g.player.yaw = Math.atan2(-(MP.bell[0] - VIEW.x), -(MP.bell[1] - VIEW.z)); g.snd.music('memory', { v: .55, in: 3 }); },
    async run(g) { const b = this.b, pl = g.player, W = { B: b }; pl.lock++; await g.wait(.6); g.ui.place('鐘の丘', '子どもの ころの、夕方'); await g.wait(1.6); g.toll(); await g.wait(2.0); b.noTurn = 0; b.basePose = 'idle'; b.setPose('idle').express({ fun: .7 }); const s = rel(1.55, -.5); b.walkTo(s, { near: .15, speed: 2.4 }); await g.wait(1.2); const L = lights(g, 1, 9);
      await talk(g, W, `
        B笑: ほら。きょうも、鳴ったよ。`); b.stop(); b.pos.set(s.x, height(s.x, s.z), s.z); b.faceTo(VIEW); await g.dir.show(townEye, { sec: 2.4, fov: 46 });
      await talk(g, W, `
        B微: 見て ごらん。鐘が 鳴ると、町に 明かりが つく。
        B微: みんな、うちへ 帰る。夜が 来て、ちゃんと あしたに なる。
        ? 鳴らなかったら？／もっと あそびたい
        0> B: 鳴らなかったら、ずうっと 夕方の ままさ。
        0> B: だれも 帰れなくて、あしたも 来ない。……だから、まいにち 鳴らすんだよ。
        1> B笑: ふふ。それは、あしただ。
        1> B微: 鐘が 鳴ったからね。あしたは、ちゃんと 来るよ。
        B: さあ、帰ろう。手を お出し。`); await L; await g.holdHand(b, 'left', async () => { await g.wait(1.2); await talk(g, W, `
        B: いいかい。これだけは、おぼえて おおき。
        B微: 鐘が 鳴ったら、帰って おいで。
        ? うん／どこに いても？
        1> B: どこに いても、だよ。`); await g.wait(1); }); know(g, '鐘が 鳴ったら、みんな うちへ 帰る。夜が 来て、あしたが 来る'); pl.lock--; await out(g, '#fff3dc', 2.4); pl.eye = 1.58; }, cut: 1 },
  // ───────── 十八の 誕生日
  wake: { name: '十八の 誕生日', recap: '', async set(g) { await g.era('now', { tree: TREE.now, field: false }); g.peace = true; g.player.eye = 1.58; g.save.flags.armed = false; g.fieldMusic = null; g.snd.music('home', { v: .8 }); g.player.bell.visible = false; const q = local(HOME, -1.95, -1.75), b = this.b = await g.person('baba', q.x, q.z, { name: BABA, old: 1, yaw: HOME.ry - 2.2, pose: 'stir', y: 10, look: false }); b.express({ fun: .5 }); b.stay = 1; const p = local(HOME, 1.35, -1.2); p.y = 10; at(g, p, local(HOME, -2, -1.5)); },
    async run(g) { const b = this.b, pl = g.player, W = { B: b }; g.noSword = true; pl.lock++; await g.wait(.6); humOff(g); g.ui.place('ばあちゃんの 家', '十年 たって　鐘まつりの 朝'); await g.wait(2.6); await talk(g, W, `
        B: おきたかい、ねぼすけ。
        B笑: 十八さい、おめでとう。`); pl.lock--; g.ui.note(vr(g) ? '左スティックで 歩く\nその場で 足ぶみしても 歩けます' : pl.touch ? '画面の 左下を なぞって 歩く' : 'W A S D で 歩く　マウスで 見まわす', 6); await go(g, 'ばあちゃんの そばへ 行こう', b.pos, 1.65); b.basePose = 'idle'; b.setPose('idle'); b.faceTo(pl.head); b.look = () => pl.head; await g.wait(.5); await talk(g, W, `
        B: きょうが 何の 日か、わかってるね？
        ? 鐘まつり！／……なんだっけ
        0> B笑: そう。年に 一度の、鐘まつりだ。
        1> B: まったく。鐘まつりだよ、鐘まつり。
        B: 十八に なった 子が、夕方の 鐘を 鳴らす。……ことしは、おまえの 番だ。
        B微: まずは、朝ごはん。はらが へっては、鐘は 鳴らせないよ。`);
      const tb = local(HOME, -.35, .5), y = g.world.ground(tb.x, tb.z, 10) + .92, bowl = propMesh('bowl', 1.15); bowl.position.set(tb.x, y, tb.z); g.stage.scene.add(bowl); const soup = new T.Mesh(new T.CircleGeometry(.085, 20).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#c98a3a' })); soup.position.y = .052; bowl.add(soup); await go(g, 'テーブルの スープを のもう', tb, 1.35); const hand = await g.grabAt(() => bowl.position.clone().setY(y + .05), { label: 'おわんを とる', r: .28 }); g.ui.label(vr(g) ? '口もとへ はこんで のむ' : ''); let t = 0; await g.until((dt) => { t += dt; const h = pl.hands[hand]; if (vr(g)) bowl.position.copy(h.wp).y += .06; else bowl.position.copy(pl.head).addScaledVector(pl.look, lerp(.75, .46, clamp(t / 1.4))).y -= lerp(.4, .2, clamp(t / 1.4)); return vr(g) ? (bowl.position.distanceTo(pl.head) < .30 || t > 14) : t > 1.8; }); g.sfx('sip'); await g.wait(.5); g.sfx('sip'); await g.wait(.6); g.ui.label(''); g.release(hand); g.stage.scene.remove(bowl); await talk(g, W, `
        : （すこし、こげて いる。……いつもの 味だ）
        B: さて。これが、おまえの 衣装だよ。`); g.save.flags.armed = true; await item(g, 'まつりの 剣を うけとった！\n柄に、古い 青い リボン'); await talk(g, W, `
        ? なんで 剣なの？／かっこいい！
        0> B: むかし、鐘を とりかえしに 行った 子が いてね。その まねさ。
        1> B笑: だろう？ むかし、鐘を とりかえしに 行った 子の まねさ。
        B: 広場の 紙しばいで、やってるよ。見て おいで。
        B: それと、この 鈴も。鐘を 鳴らす 子の しるしだ。`); pl.bell.visible = true; await item(g, '小さな 鈴を、手くびに つけた！'); await g.wait(.4); await talk(g, W, `
        B切: …………。
        ? どうしたの？／にあう？
        0> B微: いや。……大きく なったなと、思ってさ。
        1> B微: ああ。よく、にあうよ。
        B笑: 夕方に なったら、門の ところで まってるよ。それまで、まつりを 見て おいで。`); meet(g, 'baba'); g.noSword = false; await out(g); }, cut: 1 },
  // ───────── 鐘まつり：紙しばいと、すこしだけ 真剣すぎる お祝い
  chores: { name: '鐘まつり', recap: '十八の 誕生日。きょうは、年に 一度の 鐘まつり。夕方の 鐘を、はじめて 自分が 鳴らす。', async set(g) { await g.era('now', { tree: TREE.now, field: false }); g.peace = true; g.player.bell.visible = true; field(g, 'village'); at(g, V(-166.4, 0, 179.4), V(C.x, 0, C.z)); const P = this.P = {}, K = kamiSpot(); for (const [k, n, x, z, q, o] of [['A', 'girl', -162.6, 176.6, 'リコ', {}], ['B', 'boy', K.x - .4, K.z + .9, 'トト', { to: KAMI }], ['S', 'merchant', -155.0, 173.6, '紙しばい屋さん', { to: V(-152.5, 0, 168.5) }], ['J', 'johanold', -156.2, 164.0, J, { old: .8, to: KAMI }], ['N', 'nagiold', -140.0, 161.9, N, { old: .15, to: V(-150, 0, 165) }], ['P', 'man2', -150, 182.4, PAN, { to: V(-150, 0, 165) }], ['W', 'woman2', -137.6, 176.4, '花屋さん', { to: V(-150, 0, 165) }], ['M', 'maid', -140.4, 159.4, 'あめ屋の 娘', { to: V(-150, 0, 165) }]]) P[k] = await g.person(n, x, z, { name: q, ...o, emo: { fun: .6 } }); P.S.stay = 1; P.B.stay = 1; g.talkTo(P.W, ['おめでとう！ リボン、にあってる。', '……ごめんね、なんだか 泣けて きちゃって。まつりの 日は、いつも こうなの。']); g.talkTo(P.M, ['はい、おまけの あめ！ 夜は 長いから ね。', '……え？ なんでもない なんでもない！']); },
    async run(g) { const P = this.P, W = { ...P, G: P.J, K: P.B }, pl = g.player; g.noSword = true; g.ui.place('鐘の町', '王国暦 八六〇年　鐘まつり'); await g.wait(1.2); await talk(g, W, `
        A笑: いたいた！ ことしの 鐘の 人！
        A: 紙しばい、はじまっちゃうよ。はやく はやく！`); const K = this.K = kami(g); P.A.busy = 1; P.A.walkTo(V(K.seat.x + 1.0, 0, K.seat.z - .1), { near: .2, speed: 3.0 }); await go(g, '紙しばいを 見に 行こう｜広場で、もうすぐ はじまる', K.seat, 1.3); P.A.faceTo(KAMI); P.A.stay = 1; pl.lock++; const eye = K.eye; g.snd.music('memory', { v: .5, in: 2 }); await talk(g, W, `
        S笑: さあさあ、はじまり はじまり！
        S: 『鐘と 女の子』。六十年まえ、この 町で、ほんとうに あった お話だよ。`); const tell = async (ls) => { await g.dir.show(eye, { sec: .5, keep: 1, fov: 34, ease: .8 }); for (const l of ls) await g.ui.say('紙しばい', l); };
      await tell(['丘の 鐘は、まいにち 夕方に 鳴りました。\n「きょうは おしまい。帰って おいで」', '鐘が 鳴ると、みんなは うちへ 帰り、\nちゃんと あしたが 来ました。']); await K.next();
      await tell(['ところが ある日。まっくろな 影の 兵隊が、\n鐘を ぬすんで いきました。', '鐘が 鳴らないので、夕方が おわりません。\nだれも、うちへ 帰れません。']); await K.next();
      await tell(['鐘を まもって いた 女の子が、言いました。\n「わたしが、とりかえして くる！」', '女の子は、剣と 鈴を もって、\nたった ひとりで 行きました。']); await K.next();
      await tell(['三日めの 夕方。……カーン。\n鐘が、帰って きました！', 'みんなで 車に のせて、\n歌いながら 丘へ はこびました。']); await K.next();
      await tell(['でも。\n女の子は、帰って きませんでした。', 'まっても、まっても、\n帰って きませんでした。']); await K.next();
      await tell(['だから わたしたちは、年に 一度、鐘まつりを します。', '鐘の 音を きいて、\nあの子が いつか、帰って こられる ように。']); g.dir.end(); pl.lock--; field(g, 'village'); await talk(g, W, `
        K悲: 女の子、どうして 帰って こなかったの？
        S: さあねえ。……だれも、しらないんだよ。
        A切: わたし、この お話、いっつも 泣いちゃう。`); ask(g, '鐘を とりかえした 女の子は、なぜ 帰って こなかったのか'); know(g, '六十年まえ、影の 兵隊が 丘の 鐘を ぬすみ、ひとりの 女の子が とりかえした'); P.J.lookAway = 1; await talk(g, W, `
        G: ……わしは、どうも この 話は にがてじゃ。`); P.J.lookAway = 0; P.J.busy = 1; const js = V(-160.4, 0, 158.4); P.J.walkTo(js, { near: .3, speed: 1.3 }).then(() => P.J.faceTo(V(-150, 0, 165))); await talk(g, W, `
        A: ねえ、鐘の 人は、みんなに あいさつ しなきゃ だめなんだよ。まつりの きまり！
        A笑: パン屋さんと、ナギじいちゃんと、ヨハンじいちゃん！ リタばあちゃんは、さいごね！
        : （リタは、ばあちゃんの 名前だ）`); P.A.stay = 0; P.A.busy = 0; pal2(g, P.A); await g.wait(1.0);
      await useAll2(g, 'みんなに あいさつ しよう｜鐘を 鳴らす 人の、まつりの きまり', [
        { who: P.P, label: 'あいさつ する', do: async () => { await talk(g, W, `
        P笑: 来たな、主役！ ほら、やきたてだ。
        P: 六十年 つづく 味だぞ。もう ひとつ。……もう ひとつ。ええい、三日ぶん もってけ！
        ? 丘に 行くだけ だよ？／そんなに 食べられないよ
        P驚: …………おっと。
        P笑: ははは、そうだった そうだった！ まあ、もってけ。
        @i パンを 三日ぶん もらった！`); } },
        { who: P.N, label: 'あいさつ する', do: async () => { await talk(g, W, `
        N笑: よう！ でかく なったなあ、おい！
        N: これ、もってけ。海の 塩の きず薬だ。しみるが、よく きくぞ。
        ? けがなんて しないよ／ありがとう
        N微: ははっ。……そうだな。
        N切: そうだと、いいな。
        @i 薬草を 3こ もらった！`); g.st.herb = Math.min(9, g.st.herb + 3); } },
        { who: P.J, label: 'あいさつ する', do: async () => { await talk(g, W, `
        G: おお。……どれ、その 剣、かまえて みい。`); g.noSword = false; const pa = g.peace; g.peace = false; g.save.flags.armed = true; const mk = V(js.x, 0, js.z); g.forceArm = 1; g.ui.note(vr(g) ? '右手の 剣を ふって みよう' : pl.touch ? '「剣」ボタンで 剣を ふる' : 'クリックで 剣を ふる', 5); await practice(g); g.forceArm = 0; g.peace = pa; g.noSword = true; void mk; await talk(g, W, `
        G微: うむ。……腰が ひけとるのう。わしに そっくりじゃ。
        ? その かぶと、へこんでるね／こわく なったら どうする？
        0> G: これか？ 十八の ときに な。火事の 家で、はりが 落ちて きよった。
        0> G笑: 痛かったぞ。……ははは！
        1> G: ふるえた まま、立って おれば よい。
        1> G微: わしは 六十年、それだけで やって きた。
        G: ……よいか。夕方に なっても、わしらの ことは 気に するな。
        ? どういう こと？／うん？
        G: ……さ、門へ 行きなされ。リタばあさんが、まっとるじゃろ。`); } }], P.A);
      solved(g, ''); g.snd.music(null, { out: 2 }); g.sfx('bell', 392); await g.wait(.8); await talk(g, W, `
        A笑: あ！ 行列が はじまるよ！`); await out(g); }, cut: 1 },
  // ───────── 行列：ばあちゃんと 丘へ
  road: { name: '鐘ひき 行列', recap: '鐘まつりの 日。町の みんなは、パンや 薬を たくさん くれた。……まるで、長い 旅に 出る 人へ わたす みたいに。', async set(g) { await g.era('now', { tree: TREE.now, field: false, look: GOLD }); g.peace = true; g.player.bell.visible = true; at(g, V(-121.5, 0, 144.6), V(-104, 0, 128)); const b = this.b = await g.person('baba', -119.6, 146.0, { name: BABA, old: 1, to: V(-121.5, 0, 144.6) }); this.A = await g.person('girl', -115.0, 137.0, { name: 'リコ' }); this.K = await g.person('boy', -113.2, 138.6, { name: 'トト' }); this.M = await g.person('man2', -112, 135.6, { name: PAN }); g.snd.music('port', { v: .6 }); g.fieldMusic = null; void b; },
    async run(g) { const b = this.b, W = { B: b, A: this.A, K: this.K, P: this.M }; g.noSword = true; g.noWild = true; const pts = [V(-113, 0, 137), V(-104, 0, 128), V(-92, 0, 114), V(-80, 0, 103), V(-70, 0, 95.5)], cart = bellCart(g, .62), D = drive(g, cart, pts, () => Math.max(.01, progress(pts, g.player.pos) + (this.go ? .13 : 0)), [[this.M, 0, 2.3], [this.A, -1.0, 1.2], [this.K, 1.0, 1.3]], 2.0); await talk(g, W, `
        B笑: 来たね。……さあ、いっしょに 丘へ のぼろう。`); this.go = 1; g.follow(b); b.atkT = 1e9;
      await journey2(g, '行列と いっしょに、丘へ のぼろう｜日が しずむ まえに、鐘を 鳴らす', V(-72, 0, 97), 7, [[.12, W, `
        A: えーんやこーら！
        K: どっこいしょー！`], [.30, W, `
        B: この 車はね。鐘が 帰って きた 日の、まねなんだよ。
        ? 見たこと あるの？／重そうだね
        0> B微: ……むかしの ことさ。
        1> B笑: ほんものは、もっと 重かった そうだ。`], [.62, W, `
        B: ……こわいかい？
        ? なにが？／ちょっと
        0> B微: 鐘の ひもさ。重いからね。
        1> B微: それで いい。こわくない ほうが、あぶないからね。
        B: ひもを、はなすんじゃ ないよ。`]]);
      const tr = V(MP.tree[0] + 1.6, 0, MP.tree[1] + 2.4); b.busy = 1; b.walkTo(V(tr.x + 1.2, 0, tr.z + .3), { near: .3, speed: 2.4 }); await use(g, tr, '木に せなかを つける', { goal: 'せくらべの 木へ 行こう｜誕生日には、まいとし ここで せを はかる', r: 2.0 }); b.stop(); await talk(g, W, `
        : （木の みきに、よこの 傷が ならんで いる。／　六さい。七さい。八さい……）
        B: ほら、うごくんじゃ ないよ。
        @s mark
        @w .7
        B微: ……十八。
        B切: これで、さいごだ。
        ? さいご？／だいぶ のびたね
        0> B笑: もう のびないだろう？ それとも、まだ のびる 気かい。
        1> B笑: ああ。わたしの せを、とっくに こえちまった。
        : （ばあちゃんは、いちばん 上の 傷を、／　しばらく なでて いた）`); D.stop(); g.save.flags.mark = 1; await out(g); }, cut: 1 },
  // ───────── 夕方の 鐘。明かり。ちょうちん。……そして 影
  bell: { name: '夕方の 鐘', recap: '行列と いっしょに、丘へ のぼった。町じゅうの 人が、あなたの 鳴らす 鐘を まって いる。', async set(g) { await g.era('now', { tree: TREE.now, field: false, look: GOLD }); g.peace = true; g.player.bell.visible = true; g.noWild = true; const [x, z] = MP.bell; at(g, V(x - 4.2, 0, z + 6.6), V(x, 0, z)); const P = this.P = {}; for (const [k, n, dx, dz, q, o] of [['B', 'baba', 0, 0, BABA, { old: 1 }], ['G', 'johanold', 1.5, 4.6, J, { old: .8 }], ['N', 'nagiold', 2.5, 3.0, N, { old: .15 }], ['P', 'man2', -.6, 3.4, PAN, {}], ['W', 'woman2', .2, -3.4, '花屋さん', {}], ['A', 'girl', 1.3, -1.9, 'リコ', {}], ['K', 'boy', 1.4, 1.8, 'トト', {}], ['M', 'maid', 1.6, -4.8, 'あめ屋の 娘', {}]]) { const p = k === 'B' ? V(x - 2.7, 0, z + 2.3) : rel(dx, dz); P[k] = await g.person(n, p.x, p.z, { name: q, to: V(x, 0, z), ...o, emo: { fun: .6 } }); } const c = bellCart(g, .62), cx = x + 2.4, cz = z + 8.4; c.position.set(cx, g.world.ground(cx, cz, 1e9), cz); c.rotation.y = 2.4; field(g, null); g.snd.music('memory', { v: .4, in: 2 }); },
    async run(g) { const P = this.P, W = { ...P }, pl = g.player, b0 = bp(); await talk(g, W, `
        B: さあ。町じゅうが、おまえの 鐘を まってるよ。`); await go(g, '鐘の ひもを 引こう｜夕方の 鐘は「帰って おいで」の 合図', b0, 1.7); g.snd.music(null, { out: 2 }); await g.pullRope(1); await g.wait(1.4); await talk(g, W, `
        B笑: ほら、行って ごらん。町が、見えるよ。`); P.B.busy = 1; { const q = rel(1.1, -.95); P.B.walkTo(q, { near: .2, speed: 3 }); } for (const [k, q] of Object.entries(P)) if (k !== 'B') { q.stay = 1; q.faceTo(TOWN); q.look = null; } await go(g, '見はらしへ 行こう｜鐘が 鳴ると、町に 明かりが つく', VIEW, 1.4); const L = lights(g, 1, 8); g.snd.music('theme', { v: .7, in: 2 }); await g.dir.show(townEye, { sec: 5, fov: 42 }); g.sfx('cheer'); for (const k of ['A', 'K', 'P', 'W', 'M']) P[k].setPose('up').express({ joy: 1 }); skyLanterns(g, V(-88, 0, 113), 60, 26); skyLanterns(g, rel(3, 0), 14, 6); await L; P.B.stop(); P.B.faceTo(pl.head); for (const k of ['A', 'K', 'P', 'W', 'M']) P[k].setPose('idle'); await talk(g, W, `
        A笑: わあ……！ ちょうちん、のぼって いくよ！
        B笑: いい 音だ。……ほんとうに、いい 音だよ。`); { const q = rel(26, 0); await g.dir.show(V(q.x, height(q.x, q.z) + 15, q.z), { sec: 4.4, fov: 60 }); } await talk(g, W, `
        B微: これで、ちゃんと あしたが`); g.snd.music(null, { out: .2 }); g.sfx('rumble'); g.dir.shake(.05, 2.6); pl.buzz('left', 1, 600); pl.buzz('right', 1, 600); await g.wait(1.3); g.sfx('crack'); const tw = V(MP.tower[0], 120, MP.tower[1]), sk = () => V(pl.head.x + (tw.x - pl.head.x) * .4, 92, pl.head.z + (tw.z - pl.head.z) * .4); { const d = g.world.sky.u.uCDir.value; d.set(tw.x - pl.head.x, 0, tw.z - pl.head.z).normalize().setY(.42).normalize(); } let k = 0; const sky = g.until((dt) => { k += dt * .45; g.world.sky.u.uClock.value = Math.min(1, k); U.uDim.value = lerp(.84, .70, Math.min(1, k)); return k >= 1; }); await g.wait(.7); await g.dir.show(sk, { sec: 2.6, fov: 62, ease: .8 }); for (const q of Object.values(P)) { q.look = null; q.faceTo(V(tw.x, 0, tw.z)); } await talk(g, W, `
        : 北の 空に、黒い 時計が うかんで いる。
        K驚: ねえ、あれ なに……？
        G: …………来おったか。`); await sky; g.snd.music('war', { v: .8, in: .3 }); g.sfx('boom'); this.off = burnFar(g, [[-150, 5, 187, 1.3], [-133, 6, 180, 1.1], [-168, 11, 172, 1.2], [-119, 5, 184, 1], [-161, 6, 145, 1.1], [-108, 5, 164, 1]]); await g.wait(.5); await g.dir.show(townEye, { sec: 2.6, fov: 40, ease: .8 }); await talk(g, W, `
        W驚: 町が……！ 町が、もえてる！`); P.A.busy = 1; const ap = rel(3.0, -3.0), ks = [rel(6.6, -4.4), rel(7.4, -1.6)]; P.A.pos.set(ap.x, height(ap.x, ap.z), ap.z); P.A.basePose = 'kneel'; P.A.setPose('kneel').express({ sorrow: .9, o: .4 }); g.sfx('roar'); g.peace = false; const m = []; for (const { x, z } of ks) m.push(await g.spawn('kage', x, z, { lv: 1, sight: 60, leash: 80 })); await g.dir.show(() => m[0].center(), { sec: .7, fov: 50, ease: .7 }); await talk(g, W, `
        A泣: いやあ！ たすけてえ！`); g.save.flags.armed = true; g.ui.setGoal('女の子を まもれ！｜影の 兵が、おそって きた', ap); g.ui.note(vr(g) ? '剣を ふって、当てよう！\n赤く かまえたら よける' : pl.touch ? '「剣」ボタンで 剣を ふる！\n赤く かまえたら よける' : 'クリックで 剣を ふる！\n赤く かまえたら よける', 6); g.snd.music('battle', { in: .1 }); g.lockMusic = true; if (g.fast) m.forEach((q) => { q.hp = 1; }); await g.until(() => m.every((q) => !q.alive)); g.ui.setGoal(null); await g.wait(.5); P.A.basePose = 'idle'; P.A.setPose('idle'); P.A.walkTo(rel(-1.4, -1.2), { near: .3, speed: 4 }); g.sfx('roar'); const c = pl.pos.clone(), E = []; for (let i = 0; i < 6; i++) { let a = i * 1.047 + .3, r = 8.6, x = 0, z = 0; for (let j = 0; j < 8; j++) { x = c.x + Math.sin(a) * r; z = c.z + Math.cos(a) * r; if (!g.people.some((p) => Math.hypot(p.pos.x - x, p.pos.z - z) < 3.4) && !g.world.solid.blocked(x, z, .5)) break; a += .13; r += .5; } const q = await g.spawn('kage', x, z, { lv: 1, sight: 60, leash: 80 }); q.script = () => { q.wantMv = 0; q.wantYaw = Math.atan2(pl.head.x - q.pos.x, pl.head.z - q.pos.z); }; E.push(q); } g.ui.note('……多すぎる！', 2.6); pl.lock++; await g.wait(1.1);
      // だれも にげない
      const ringO = [['G', -.35, 2.5], ['N', .55, 2.6], ['P', 1.35, 2.5], ['W', 2.3, 2.3], ['M', -1.3, 2.3]]; for (const [id, a, r] of ringO) { const q = P[id]; q.busy = 1; const an = pl.fyaw + Math.PI + a, x = pl.head.x + Math.sin(an) * r, z = pl.head.z + Math.cos(an) * r; q.express(id === 'G' || id === 'N' || id === 'P' ? { angry: .7 } : { angry: .3, sorrow: .4 }); q.look = null; q.stay = 1; q.walkTo(V(x, 0, z), { near: .15, speed: 4.2 }).then(() => { q.faceTo(V(pl.head.x + Math.sin(an) * 9, 0, pl.head.z + Math.cos(an) * 9)); q.noTurn = 1; q.basePose = 'guard'; q.setPose('guard'); }); } g.peace = true; await g.wait(1.5); for (const q of ringO) P[q[0]].noTurn = 1; await talk(g, W, `
        G怒: この子の まえに、出るな！ 影ども！
        P怒: ゆびいっぽん、さわらせねえぞ！
        ? みんな、にげて！／なんで にげないの！？
        N笑: にげる？ ……いいや。
        N微: おれたちは、ここで いいんだ。`); ask(g, '影が 来たとき、町の 人は なぜ、だれも にげなかったのか'); g.sfx('stop'); g.snd.music('still', { v: .7, in: 1 }); const D = Math.hypot(b0.x - tw.x, height(b0.x, b0.z) - tw.y, b0.z - tw.z); const w1 = creep(g, tw, 40, D - 16, 5.2, { ease: (q) => q * q, people: [], glow: 1.2 }); await g.dir.show(() => V(b0.x + (tw.x - b0.x) * .2, height(b0.x, b0.z) + 6, b0.z + (tw.z - b0.z) * .2), { sec: 3.2, fov: 60, ease: .8 }); await talk(g, W, `
        : 色の ない 波が、野原を こえて くる。／さわった ものが、つぎつぎに 止まって いく。`); await w1; this.off?.(); const B = P.B; B.busy = 1; B.free = 0; B.look = () => pl.head; const f = pl.fyaw; B.walkTo(V(pl.head.x - Math.sin(f) * .98, 0, pl.head.z - Math.cos(f) * .98), { near: .1, speed: 4.6 }); { let t = 0; await g.until((dt) => { t += dt; return Math.hypot(B.pos.x - pl.head.x, B.pos.z - pl.head.z) < 1.2 || t > 3; }); } B.stop(); B.faceTo(pl.head); const wv = creep(g, tw, D - 16, D + 9, 21, { people: g.people.filter((q) => q !== B), glow: .7 }); void wv; const mo = g.until(() => { for (const q of E) if (Math.hypot(q.pos.x - tw.x, height(q.pos.x, q.pos.z) - tw.y, q.pos.z - tw.z) < U.uWaveR.value) q.iced = 1; return U.uWaveR.value > D + 8 || U.uWaveR.value < 0; }); void mo; await g.holdHand(B, 'right', async () => { await talk(g, W, `
        B: よく おきき。
        B: だいじょうぶ。なにが あっても、だいじょうぶだ。
        B微: どこに いても、だよ。……鐘が 鳴ったら、`); await g.until(() => U.uWaveR.value > D - .4 || g.fast); g.ui.say(BABA, '帰って おい', B); await g.wait(1.0); U.uWaveR.value = D + 12; B.frozen = 1; B.look = null; g.sfx('stop'); g.ui.cur && (g.ui.cur.n = 999); await g.wait(1.4); g.ui.cur?.r(); g.ui.cur = null; g.ui.talkP.show(false); await wv; allStop(g); g.snd.music(null, { out: 1 }); await g.wait(2.4); await g.ui.say('', '……音が、消えた。'); await g.ui.choose(['ばあちゃん？']); await g.wait(1.8); await g.ui.say('', 'へんじは ない。\nにぎった 手だけが、まだ あたたかい。'); await g.wait(1); pl.bell.visible = true; g.sfx('hand', 1046); pl.buzz('left', .6, 200); await g.wait(.9); g.sfx('hand', 1174); await g.ui.say('', '手くびの 鈴が、ひとりでに 鳴って いる。'); const rp = g.openPortal('ring', '#bfe4ff'); await g.dir.show(V(rp.x, rp.y + 2, rp.z), { sec: 1.0, fov: 60, keep: 1 }); g.sfx('gate'); await g.ui.say('', '石の輪が 光った。……体が、引っぱられる！'); }); g.sfx('warp'); g.dir.shake(.04, 5); const rp = g.rings.ring.position; g.until((dt) => { for (let i = 0; i < 3; i++) if (Math.random() < dt * 40) g.fx.add(V(pl.head.x + (Math.random() - .5) * 5, pl.head.y + (Math.random() - .5) * 3, pl.head.z + (Math.random() - .5) * 5), { k: 2, c: '#cfeaff', s0: .08, life: 1.1, vx: (rp.x - pl.head.x) * .7, vz: (rp.z - pl.head.z) * .7 }); return this.gone || !g.rings.ring.visible; }); const pu = pull(g, V(rp.x, 0, rp.z), 4.2, { ease: (q) => q * q * q, via: V(-71.5, 0, 82) }); await g.wait(1.0); g.ui.note('手が、はなれた', 2.4); await g.wait(1.6); await pl.fade(1, 1.4, '#f4fbff'); await pu; this.gone = 1; g.dir.end(); know(g, '黒い 時計が あらわれ、町の 時が 止まった'); g.lockMusic = false; }, cut: 1 },
};
const kamiSpot = () => V(-152.6, 0, 170.2);
const pal2 = (g, p) => { p.atkT = 1e9; p.free = 1; p.busy = 0; g.join(p); return p; };
/** 剣を いちど ふる */
async function practice(g) { const pl = g.player; let n = 0, t = 0; await g.until((dt) => { t += dt; if (vr(g)) { if (pl.tip > 2.2 && !pl.sw_) { pl.sw_ = 1; n++; g.sfx('swing', .8); } if (pl.tip < 1) pl.sw_ = 0; } else if (pl.hit('slash') || (t > .8 && pl.hit('ok'))) { pl.swing(); g.sfx('swing', .8); n++; } return n > 0 || t > 22 || (g.fast && t > .2); }); await g.wait(.7); }
/** 人に あいさつして まわる（順番は 自由）。すんだ 人は、もとの 場所で 手を ふる */
async function useAll2(g, goal, list, guide) { let left = list.length; const n0 = left, [a, w] = goal.split('｜'), up = () => { const q = list.find((x) => !x.done); g.ui.setGoal(`${a}（${n0 - left}／${n0}）｜${w}`, q ? () => q.who.pos : null); }; up(); void guide; await Promise.all(list.map((q) => use(g, () => q.who.pos, q.label, { r: 2.4, dy: 1, do: async () => { g.ui.setGoal(null); q.who.faceTo(g.player.head); await q.do(); q.done = 1; left--; if (left) up(); } }).then(() => { g.hint = null; }))); g.ui.setGoal(null); }
/** 道みち 話しながら 歩く（まものは 出ない） */
async function journey2(g, goal, pos, r, chats) { const nw = g.noWild; await journey(g, goal, pos, r, chats[0][1], chats.map(([k, , s]) => [k, s])); g.noWild = nw; }
