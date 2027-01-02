// 第四章 海：ナギと 父の 船、ミアの あかり、鐘を はこんだ ふたりの 旅人
import { bellShape } from '../game/toon.js'; import { MP, height, V, clamp, T, U, L, EVE, NIGHT, TREE, ask, at, bellAt, boss, diary, field, fight, flag, go, item, know, meet, out, pal, propMesh, solved, talk, throughAt, use, useAll, vr, waveHand, withElsie } from './lib.js'; import { boat, braziers, carry, fixBridge, lever, mirrors, mkBoat } from './gim.js'; import { kani } from './bosses.js'; import { shop } from './folk.js'; import { mail } from './mail.js'; import { traveller } from './stage.js';
const STORM = { sky: 'stars', rot: 0, tint: '#7682a8', sun: '#a4b2e0', sunI: 1.15, hemiS: '#8c9cc8', hemiG: '#5c6070', hemiI: 1.65, fog: '#303c5a', fogSun: '#3e4c6e', den: .0046 };
/** 灯台の 光：ゆっくり まわる、長い 光の すじ */
export function beam(g, k = 1) { const G = new T.Group(); G.position.set(C[0], height(...C) + 23.9, C[1]); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { k: { value: k } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k; varying vec2 u; void main(){ float a=pow(1.-u.y,1.7)*.42; gl_FragColor=vec4(vec3(1.,.90,.62)*a*k,1.); }' }); for (const s of [0, Math.PI]) { const c = new T.Mesh(new T.CylinderGeometry(9, .5, 170, 20, 1, true).translate(0, 85, 0).rotateX(Math.PI / 2 + .06), m); c.rotation.y = s; G.add(c); } const gl = new T.Mesh(new T.SphereGeometry(1.7, 16, 12), new T.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false })); G.add(gl); g.stage.scene.add(G); g.thing({ m: G, r: 0, pos: () => V(0, -99, 0) }); g.until((dt) => { G.rotation.y += dt * .42; return !G.parent; }); return G; }
const R = MP.rock, C = MP.light, wind = (g) => { let t = 0; g.until((dt) => { t -= dt; if (t < 0) { t = 5 + Math.random() * 4; g.sfx('wind'); } return g.gen0 !== g.save.beat; }); g.gen0 = g.save.beat; g.fx.em = [...g.fx.em, { type: 'rain', p: V(0, 0, 0), fn: (f, dt) => { const c = g.player.head; for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) f.add(V(c.x + (Math.random() - .5) * 16, c.y + 4, c.z + (Math.random() - .5) * 16), { k: 0, c: '#a8c0f0', s0: .024, s1: .02, life: .7, vy: -9, vx: 1.6, a: .7 }); } }]; };
/** 父の 船：ほばしらと 灯り */
export function mkShip(lit = 1) { const G = mkBoat(); const wd = new T.MeshLambertMaterial({ color: '#6b4a30' }), sl = new T.MeshLambertMaterial({ color: '#efe6d2', side: T.DoubleSide }); const m = new T.Mesh(new T.CylinderGeometry(.045, .06, 2.7, 8), wd); m.position.set(0, 1.5, .2); G.add(m); const y = new T.Mesh(new T.CylinderGeometry(.03, .03, 1.7, 6).rotateZ(Math.PI / 2), wd); y.position.set(0, 2.6, .2); G.add(y); const s = new T.Mesh(new T.PlaneGeometry(1.55, 1.5, 6, 6), sl), p = s.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .28 * (1 - (p.getX(i) / .78) ** 2) * (1 - (p.getY(i) / .9) ** 2 * .6)); s.geometry.computeVertexNormals(); s.position.set(0, 1.82, .24); G.add(s); if (lit) { const l = propMesh('lantern', .8); l.position.set(0, .9, 2.0); G.add(l); const q = new T.Mesh(new T.SphereGeometry(.10, 10, 8), new T.MeshBasicMaterial({ color: '#ffd890', fog: false })); q.position.set(0, 1.15, 2.0); G.add(q); G.userData.lamp = q; } G.scale.setScalar(1.7); return G; }
export const sea = {
  sea1: { name: '海で 待つ子', recap: '四つの 鐘を 鳴らす 旅が はじまった。まずは 海。港では、ナギと いう 男の子が 父の 船を 待って いる。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: STORM }); at(g, V(139.6, 0, 196), V(130, 0, 240)); await withElsie(g, 141, 195); g.snd.music('port', { v: .7 }); g.fieldMusic = null; g.lockMusic = true; const n = this.n = await g.person('nagi', 128, 268, { name: 'ナギ', yaw: 0, look: false }); n.y0 = 1; this.f = await g.person('man', 122.5, 246, { name: '漁師', gray: .6, to: V(130, 0, 238) }); this.w = await g.person('woman', 133.6, 238.5, { old: .2, gray: .5, name: '港の おかみさん', to: V(130, 0, 230) }); await mail(g); wind(g); },
    async run(g) { const l = g.elsie, n = this.n, W = { L: l, N: n, F: this.f, A: this.w }; g.noWild = true; const la = propMesh('lantern', .55); g.stage.scene.add(la); g.thing({ m: la, r: 0, pos: () => n.pos }); g.until(() => { n.handPos('right', la.position); la.position.y -= .22; return !la.parent; }); g.fx.em = [...g.fx.em, { type: 'lamp', p: V(128.2, g.world.ground(128, 268, 60) + 1.2, 268.4), s: .4 }]; g.thing({ who: this.w, pos: () => this.w.pos, dy: 1, r: 2.4, label: '買い物を する', use: () => shop(g, this.w, 'こんな あらしの 日に、よく 来たねえ。') }); await talk(g, W, `
        L: 潮の においだ。……ミアちゃんと 来た 海だね。
        L切: あのころは、家も 桟橋も なかったのにね。`); await go(g, '港の 人に 話を きこう', this.f.pos, 2.4); await talk(g, W, `
        F: よせよせ、海へは 出られんぞ。灯台の 火が 消えて、もう 半月に なる。
        F: 三日まえに 出た 船も、あれっきりだ。……ナギの おやじの 船も な。
        L切: ナギ……。書庫の 本に いた 子だ。
        F: 桟橋の 先に いるよ。だれが なんと 言っても、うごかんのだ。`); await go(g, '桟橋の 先の 男の子に 話しかけよう', n.pos, 2.2); n.look = () => g.player.head; n.faceTo(g.player.head); await talk(g, W, `
        N: ……だれ？ 危ないよ。波が 来る。
        ? なにを してるの？／ナギ だよね？
        N: とうちゃんを 待ってる。
        N: この あかりを 消さないで いれば、とうちゃんは 海から 見えるんだ。
        N悲: みんな、もう 帰らないって 言う。
        N怒: でも、おれ、見てないもん。帰らない ところ なんて、見てない。
        N: だから、待つ。
        @w .8
        L切: …………。
        L切: わたしも ね。お父さんを、門の ところで ずっと 待ってた。
        N: ……帰って きた？
        @w 1.2
        L切: ……ううん。
        L怒: でも、まだ わからないなら、待って いい。
        L怒: わたしたちが、むかえに 行ける ように する。やくそく。`); meet(g, 'nagi'); n.express({ fun: .3 }); await talk(g, W, `
        N: ……岬の 灯台に 火が つけば、船は きっと 帰れる。
        N: 中に ね、光の 石が あるんだ。でも、だれも つけ方を しらない。
        N: それと……鐘。海の 岩の 上に、鐘の 台が ある。
        N: きりの 夜は、鐘の 音が 道しるべに なるんだって。……でも、台だけで、鐘は ないんだ。
        L驚: 鐘が ない！？`); await go(g, '漁師に、海の 鐘の ことを きこう', this.f.pos, 2.5); await talk(g, W, `
        F: 昼の鐘か？ ありゃ、歌の 中の 話さ。
        F: 「はじめの むかし、ふたりの 旅人、／洞くつより 鐘を はこびて、岩に つるす」とな。
        F: だが 見ての とおり、台は からっぽ。……だれも、つるしに 来なかったんだろうよ。
        L: ふたりの……旅人？
        @w .8
        L驚: ……ねえ。もしかして、それ。
        ? わたしたちの こと？
        L笑: だよね！？ まだ、はこんで ないから、ないんだ！
        : （……歌に なって いるのに、まだ やって いない。／　へんな 話だ。でも、そうと しか 思えない）
        L: まずは、灯台だね。火を つけなくちゃ。
        F: むりだよ。レンズが、あらしで われちまった。
        F: 新しい レンズを つんだ 船は、来たんだが……東の 浜に、うちあげられた まま だ。
        F切: おかみさんの 亭主の 船でな。……だれも、中を 見に 行けんのだ。
        ? わたしたちが 行きます
        F: ……そうか。気を つけてな。`); ask(g, '「ふたりの 旅人」が 鐘を はこんだ、という 歌の 意味'); know(g, '灯台の レンズは、東の 浜に うちあげられた 船の 中に ある'); await out(g); }, cut: 1 },
  light: { name: '岬の 灯台', recap: 'マーサは「待つのは、おわる ことも ある」と 教えて くれた。レンズを もって、岬の 灯台へ 向かう。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: STORM }); at(g, V(150, 0, 234), V(186, 0, 258)); await withElsie(g, 148.6, 233); g.snd.music('sea', { v: .6 }); g.fieldMusic = null; g.lockMusic = true; wind(g); },
    async run(g) { const l = g.elsie, W = { L: l }; g.noWild = true; const cp = V(196, 0, 270); await go(g, '岬の 灯台へ 行こう', V(176, 0, 249), 5); await fight(g, [['kani', 184, 256], ['kani', 180, 262], ['kage', 188, 254]], { note: 'ハサミンが あらわれた！' }); await go(g, '岬の 灯台へ 行こう', cp, 7); await fight(g, [['kage', 200, 272], ['kage', 192, 274], ['tomo', 198, 264], ['kani', 203, 270]]); const d = V(C[0] - 3.4 * .62, 0, C[1] - 3.4 * .79); const ry = Math.atan2(186 - C[0], 258 - C[1]), dp = V(C[0] + Math.sin(ry) * 4.4, 0, C[1] + Math.cos(ry) * 4.4), sp = V(C[0] + Math.sin(ry + .62) * 4.9, 0, C[1] + Math.cos(ry + .62) * 4.9); await use(g, sp, '石に ほられた 字を 読む', { goal: '灯台の 前の 石を しらべよう', r: 3.0 }); await talk(g, W, `
        石の 字: 「よるの ふねが、まいごに ならない ように」
        石の 字: 「ミア」
        @w 1.6
        L泣: ……これ。
        L泣: ミアちゃんの、ことば だ。
        : （岬で、ミアが 言って いた。／　「ここに、大きな あかりが あったら いいのに」）
        L切: オルドさんが、つくったんだ。……塔の 主に なった あとに。
        L苦: ……どうして。
        L怒: お父さんを うばった 人が、どうして、船の あかりなんて つくるの。
        @w 1.2
        ? わすれられなかったんだよ／（だまって いる）
        L泣: ……やだ。
        L泣: きらいで いさせてよ。
        @w 1.4
        L切: ……行こう。ナギが、待ってる。`); know(g, '岬の 灯台は、オルドが ミアの ねがいを おぼえて いて 建てた'); g.save.flags.miasea = 1; await use(g, dp, '灯台に 入る', { goal: '灯台の 中へ 入ろう', r: 3.0 }); g.sfx('door'); await out(g); }, cut: 1 },
  sea2: { name: 'ミアの あかり', recap: '灯台の 石には「ミア」の 名前。千年前の ねがいを おぼえて いて、オルドが 建てた ものだった。レンズを はめて、あかりを ともそう。', async set(g) { const D = this.D = await g.enter({ theme: 'hall', era: 'war', gates: 'XY', cell: 2.8, look: { lamp: null, glow: '#ffe0a0', hemiI: 1.8, fog: '#2c3040' }, map: `
##t#####t##
#....P....#
#..c....b.#
#.........#
#.........#
#####X#####
#.........#
#F.....A..#
t.........t
#.D....B..#
#.........#
#.E....T..#
#.........#
#####Y#####
#.........#
#...o.o...#
t....S....t
#.........#
###########` }), S = D.spots; at(g, S.P, V(S.P.x, D.Y, S.P.z + 9)); await withElsie(g, S.P.x + 1.2, S.P.z + .8, { y: D.Y }); g.snd.music('cave', { v: .6 }); g.fieldMusic = null; g.lockMusic = true; },
    async run(g) { const l = g.elsie, D = this.D, S = D.spots, W = { L: l }, Y = { y: D.Y }; g.noWild = true; await talk(g, W, `
        L: まっくら……。ほこりの においが する。
        L驚: 影だ！ 灯台の 火を 消したのは、こいつらだ！`); await fight(g, [['kage', D.X(3), D.Z(3), Y], ['kage', D.X(7), D.Z(3), Y], ['tomo', D.X(5), D.Z(4), Y]]); await g.openGate('X'); await go(g, '灯台の おくへ 進もう', V(D.X(5), D.Y, D.Z(7)), 2.4); await fight(g, [['tomo', D.X(4), D.Z(10), Y], ['tomo', D.X(8), D.Z(10), Y], ['kage', D.X(5), D.Z(12), Y]], { quiet: 1 }); await talk(g, W, `
        L: 鏡だ。時の石の 洞くつで 見たのと、おなじ しかけ。
        L切: ……オルドさんも、あの 洞くつへ 行ったのかな。`); await mirrors(g, D, { from: 'F', dir: [0, 1], to: 'T', cells: [{ at: 'A', s: 0 }, { at: 'B', s: 0 }, { at: 'D', s: 0 }, { at: 'E', s: 0 }], want: [1, 0, 0, 1], goal: '四まいの 鏡で、光を てっぺんへ とどけよう', col: '#ffe0a0' }); await g.openGate('Y'); await go(g, '光の 部屋へ', S.S, 2.2); g.sfx('sparkle'); g.fx.burst(V(S.S.x, D.Y + 1.6, S.S.z), 60, { k: 2, c: ['#ffe9a0', '#fff', '#ffc4da'], sp: 2.4, s0: .14, life: 1.6 }); g.snd.music('hope', { v: .7, in: 1.5 }); await talk(g, W, `
        : レンズを はめると、光が、／灯台の てっぺんまで のぼって いく。
        L笑: ついた……！ ついたよ、旅人さん！
        L切: 見てる？ ミアちゃん。……あかり、ついたよ。
        @w .8
        @s sparkle
        : 鈴が、ふるえて 光りはじめた。／光の 石と、ひびきあって いる。
        L驚: 門が、ひらこうと してる。……ミアちゃんの いた、はじまりの時代に！
        L: 鈴の 光、二回ぶん、とって おいたよね。
        L: いまが、その ときだと 思う。
        ? 行こう。鐘を はこびに
        L笑: うん！ 歌の とおりに しなくちゃ！`); g.save.flags.lit = 1; const p = V(S.S.x, D.Y, S.S.z + 2.2); await throughAt(g, p, S.S, { goal: '門を くぐって、はじまりの時代へ', col: '#ffd27a', white: '#fff2d6' }); }, cut: 1 },
  sea3: { name: '潮の 洞くつ', recap: '灯台に、ミアの あかりが ともった。「ふたりの 旅人が 鐘を はこんだ」歌の とおり、はじまりの時代の 海の 岩へ やって きた。', async set(g) { const D = this.D = await g.enter({ theme: 'sea', era: 'dawn', gates: 'XZ', bridge: 'W', map: `
  ####t####
  #...P...#
  #.......#
  ###...###
    #...#
 ####...######
 #...........t
 #.~~~...r...#
 #.~~~.......#
 #.~~~....x..#
 #...........#
 ######W######
      #W#
      #W#
 ######.#########
 #......X.......#
 t..L...#.......#
 #......#.......#
 ########...1...t
        #.......#
        #.......#
        #.......#
        ####Z####
          #...#
          #.K.#
          #####` }), S = D.spots; at(g, S.P, V(S.P.x, D.Y, S.P.z + 9)); await withElsie(g, S.P.x + 1.3, S.P.z + .8, { y: D.Y }); g.snd.music('sea', { v: .6 }); g.fieldMusic = null; g.lockMusic = true; const bl = this.bl = bellMesh(); bl.position.copy(S.K).y += .1; bl.rotation.z = .5; g.stage.scene.add(bl); g.thing({ m: bl, r: 0, pos: () => S.K }); },
    async run(g) { const l = g.elsie, D = this.D, S = D.spots, W = { L: l }, Y = { y: D.Y }; g.noWild = true; await talk(g, W, `
        : 門の むこうは、海の 岩の 島。／潮が ひいて、洞くつが 口を あけて いた。
        L: 「洞くつより 鐘を はこびて」……ここだね。
        L微: ふふ。歌の とおりに うごくのって、へんな 気分。`); await go(g, '洞くつの おくへ 進もう', V(D.X(6), D.Y, D.Z(7)), 2.6); await fight(g, [['kani', D.X(10), D.Z(7), Y], ['kani', D.X(8), D.Z(10), Y], ['kani', D.X(5), D.Z(10), Y]], { quiet: 1 }); await fixBridge(g, D, 'W', V(D.X(6), D.Y, D.Z(10) + .8), { goal: 'ながされた 橋を、鈴で もとに もどそう', col: '#7a6a4a' }); await go(g, '橋を わたろう', V(D.X(6), D.Y, D.Z(15)), 2.4); await fight(g, [['kani', D.X(3), D.Z(15), Y], ['kani', D.X(4), D.Z(17), Y], ['tomo', D.X(2), D.Z(16), Y]], { quiet: 1 }); await lever(g, S.L, 0, { goal: 'さびた レバーを 引こう' }); await g.openGate('X'); await go(g, '大きな 洞の 中へ', V(D.X(10), D.Y, D.Z(16)), 2.4); g.shutGate('X'); const b = await boss(g, 'ookani', S[1].x, S[1].z + 3, kani(), { hits: 50, pow: .2, y: D.Y, bound: { x: D.X(11.5), z: D.Z(18), r: 9 } }); g.sfx('roar'); await talk(g, W, `
        L驚: お、おおきい……！ カニ！？
        シオクイ: ギチギチギチ……！
        L怒: 鐘は、あの むこうだ！ 気を つけて！`); g.ui.note('突進は 横に、\n広がる 輪は ジャンプで よけよう', 4); g.player.bound = { x: D.X(11.5), z: D.Z(18), r: 10.6 }; await b.begin(); g.player.bound = null; g.snd.music('sea', { v: .6, in: 2 }); await g.openGate('Z'); await go(g, '洞くつの いちばん おくへ', S.K, 2.2); await talk(g, W, `
        L驚: あった……！ 鐘だ！
        L: だれが、いつ つくったんだろう。
        : （ふちに、小さな 字が ある。／　「まつ ひとの ために」）
        L微: ……うん。ぴったりの 場所へ、つれて いって あげる。`); await use(g, S.K, 'ふたりで 鐘を もちあげる', { goal: '鐘を もちあげよう' }); g.sfx('item'); await item(g, '「昼の鐘」を 見つけた！'); await out(g); }, cut: 1 },
  sea4: { name: 'はこんだ ふたり', recap: '潮の 洞くつで「昼の鐘」を 見つけた。岩の 上の 台まで、ふたりで はこぶ。', async set(g) { await g.era('dawn', { field: false, seaBell: 1, look: EVE }); const s = V(R[0] + 6.4, 0, R[1] - 2.6); at(g, s, V(R[0], 0, R[1])); await withElsie(g, s.x + .8, s.z - 1.2); g.snd.music('dawn', { v: .5 }); g.fieldMusic = null; g.lockMusic = true; const c = V(C[0] - 5, 0, C[1] - 5), S = [['mia', c.x + 4, c.z + 4.4], ['elsie', c.x + 5.4, c.z + 2.2], ['man', c.x, c.z]]; this.far = []; for (const [n, x, z] of S) { const p = await g.person(n, x, z, { name: '', look: false, to: V(R[0], 0, R[1]) }); p.far = 200; this.far.push(p); } const k = await g.moku(c.x + 2.2, c.z + 5.4, { to: V(R[0], 0, R[1]), look: false }); k.far = 200; this.far.push(k); this.me = traveller(g, c.x + 4.7, c.z + 3.3, V(R[0], 0, R[1])); },
    async run(g) { const l = g.elsie, W = { L: l, M: 'x' }; delete W.M; g.noWild = true; g.noSword = true; const bl = bellMesh(), from = V(g.player.pos.x - .7, 0, g.player.pos.z + .5); from.y = g.world.ground(from.x, from.z, 1e9); const top = V(R[0] + .2, 0, R[1]); top.y = g.world.ground(R[0], R[1], 1e9); await talk(g, W, `
        L: 夕日だ。……きれい。
        L: もう ひとがんばり。あの 台の 上まで、はこぼう！`); l.busy = 1; await carry(g, bl, from, top, { goal1: '鐘を もとう', goal2: '岩の 上の 台まで はこぼう', label: 'もちあげる', put: '鐘を つるす', r2: 2.4, during: async () => { l.busy = 0; } }); g.stage.scene.remove(bl); const B = bellAt(g, 'sea'); g.sfx('close'); await g.wait(.6); l.busy = 1; await Promise.race([l.walkTo(V(R[0] - 1.6, 0, R[1] - 2.0)), g.wait(3)]); await talk(g, W, `
        L笑: できた！ ……ちゃんと、つるせた！
        L: ねえ、一回だけ 鳴らして みよう？ 六十年前……ううん、ずーっと あとの ナギに とどく ように。`); await B.pull(1, '鐘の ひもを 引いて みよう'); await g.wait(2.4); const cp = V(C[0], 0, C[1]); l.faceTo(cp); l.look = () => V(C[0], height(...C) + 1, C[1]); await talk(g, W, `
        L微: いい 音……。
        @w 1
        L驚: ……あれ？ 岬に、だれか いる。`); for (const p of this.far) { p.setPose('wave'); p.basePose = 'wave'; } this.me.wave = 1; g.snd.music('mia', { v: .7, in: 2 }); { const m = this.far[0], q = () => V(m.pos.x + 1.4, m.pos.y + .7, m.pos.z - .6), D = Math.hypot(m.pos.x - g.player.head.x, m.pos.z - g.player.head.z), f = Math.max(5, 2 * Math.atan(3.4 / D) * 57.3); l.busy = 0; await g.dir.show(q, { sec: 1.4, fov: 40, ease: 1.6 }); await g.dir.show(q, { sec: 2.6, fov: f, ease: 2.6, keep: 1 }); } await talk(g, W, `
        L驚: あれ……わたしだ。それに、旅人さん。
        @w 1.4
        L泣: ……ミアちゃん。
        L泣: ミアちゃんが、いる。元気に、手を ふってる。`); g.dir.end(); await talk(g, W, `
        ? 会いに 行く？／…………
        @w .8
        L切: ……ううん。だめ。
        L切: あの子は いま、わたしたちと いっしょに いる。
        L切: ……それで、いいんだ。
        @w .8
        L泣: でも。手を ふる くらいは、いいよね。`); l.setPose('wave'); await waveHand(g); await g.wait(1.2); await talk(g, W, `
        L泣: ミアちゃーん！ あかり、ついたよー！
        L泣: ずーっと あとの 夜にも、ちゃんと ついてるよー！`); { const m = this.far[0], D = Math.hypot(m.pos.x - g.player.head.x, m.pos.z - g.player.head.z); g.dir.show(() => V(m.pos.x + .6, m.pos.y + .7, m.pos.z), { sec: 1, fov: Math.max(4, 2 * Math.atan(2.2 / D) * 57.3), ease: 2, keep: 1 }); } await g.wait(2); await talk(g, W, `
        : 小さな 影が、とびはねながら、／いつまでも 手を ふって いた。`); solved(g, '海の 岩の 上で 手を ふって いた ふたりは、だれか'); solved(g, '「ふたりの 旅人」が 鐘を はこんだ、という 歌の 意味'); know(g, 'ミアの 見た「岩の 上の ふたり」は、鐘を はこんだ じぶんたち だった'); g.dir.end(); l.basePose = 'idle'; l.setPose('idle'); l.look = () => g.player.head; l.faceTo(g.player.head); await talk(g, W, `
        L切: 「きっと、いい 人だよ」って、言って くれたんだ。
        L微: ……いい 人に、ならなくちゃね。
        L: 行こう。ナギが 待ってる。`); l.busy = 0; await throughAt(g, V(R[0] - 5.5, 0, R[1] + 5.2), V(R[0], 0, R[1]), { goal: '門を くぐって、ナギの いる 時代へ', col: '#7fd4ff' }); }, cut: 1 },
  sea5: { name: '昼の鐘', recap: 'はじまりの時代で、昼の鐘を 岩に つるした。灯台の あかりも ついた。あとは、あらしの 海へ 出て、鐘を 鳴らす だけ。', async set(g) { await g.era('war', { tree: TREE.war, field: false, lightLit: 1, noSkiff: 1, look: STORM }); at(g, V(128, 0, 262), V(140, 0, 300)); await withElsie(g, 126.8, 261); g.snd.music('sea', { v: .8 }); g.fieldMusic = null; g.lockMusic = true; this.n = await g.person('nagi', 128.2, 268, { name: 'ナギ', to: V(128, 0, 262) }); this.f = await g.person('man', 125.6, 257, { name: '漁師', gray: .6, to: V(128, 0, 266) }); wind(g); beam(g); },
    async run(g) { const l = g.elsie, n = this.n, W = { L: l, N: n, F: this.f }; g.noWild = true; g.noSword = true; await go(g, 'ナギの ところへ 行こう', n.pos, 2.3); await talk(g, W, `
        N笑: 見て！ 灯台が ついた！ ほんとうに ついた！
        F驚: それに、見ろ！ 岩の 上に 鐘が ある！ ……いつからだ？
        F: いや、まてよ。むかしから、あった ような……。
        L笑: ふふっ。むかしから、あったんですよ。
        N怒: 岩まで、舟を 出す！ 鐘を 鳴らせば、とうちゃんに きこえる！
        F: ばか 言え、この 波だぞ！
        L: わたしたちも 行きます。
        ? いっしょに 行こう
        N: ……うん！`); const bt = mkBoat(), pr = V(130.9, 0, 276); const pts = [pr, V(134, 0, 300), V(156, 0, 326), V(190, 0, 346), V(222, 0, 366), V(R[0] - 21.6, 0, R[1] - 4.4)]; bt.position.copy(pr); g.stage.scene.add(bt); g.thing({ m: bt, r: 0, pos: () => pr }); await go(g, 'ナギの 舟に のろう', V(129.4, 0, 274), 2.2); const splash = () => { g.sfx('splash'); for (let i = 0; i < 26; i++) g.fx.add(V(bt.position.x + (Math.random() - .5) * 3, .5, bt.position.z + (Math.random() - .5) * 3), { k: 0, c: '#d8f0ff', s0: .05, life: .9, vy: 2.5 + Math.random() * 2, g: 6 }); g.player.buzz('left', .6, 200); g.player.buzz('right', .6, 200); }; const B = await boat(g, pts, { boat: bt, crew: [n, l], goal: '岩の 島まで こいで いこう', speed: 4.0, events: [[.08, () => talk(g, W, `
        N: しっかり つかまって！ 波は、ななめに こえるんだ！
        L驚: ナ、ナギ、すごい……！`)], [.30, () => { splash(); return talk(g, W, `
        L驚: きゃあっ！
        N: だいじょうぶ！ とうちゃんに ならったんだ！`); }], [.55, () => talk(g, W, `
        N切: ……ほんとうは、こわいよ。
        N: 波じゃ なくて。岩に ついて、鳴らして、それでも 帰って こなかったら、って。
        L切: ……うん。
        L: そしたら、いっしょに 泣こう。わたし、泣くの とくいだから。
        N微: ……へんな ねえちゃん。`)], [.80, () => { splash(); return talk(g, W, `
        N: 見えた！ 岩だ！`); }]] }); B.leave(V(R[0] - 15.4, 0, R[1] - 3.2), V(R[0], 0, R[1])); n.pos.set(R[0] - 14, height(R[0] - 14, R[1] - 5), R[1] - 5); l.pos.set(R[0] - 14.4, height(R[0] - 14.4, R[1] - 1.4), R[1] - 1.4); g.noSword = false; const be = bellAt(g, 'sea'); n.look = () => g.player.head; pal(g, n); await fight(g, [['kage', R[0] - 5, R[1] - 6], ['kage', R[0] + 4, R[1] - 6], ['tomo', R[0] - 2, R[1] + 6], ['tomo', R[0] + 5, R[1] + 3]], { note: '影が 鐘を まもって いる！' }); g.noSword = true; n.busy = l.busy = 1; n.walkTo(V(R[0] - 1.6, 0, R[1] + 1.2)); l.walkTo(V(R[0] - 1.4, 0, R[1] - 1.6)); await be.pull(1, '昼の鐘を 鳴らそう'); n.faceTo(V(200, 0, 460)); await talk(g, W, `
        N: とうちゃーん！ こっちだー！
        @w 1
        N悲: ……もう一回！`); await be.pull(1); await g.wait(1.6); await talk(g, W, `
        N悲: …………。
        N泣: ……きこえてるよね？ とうちゃん。
        ? もう一回／きっと、きこえてる`); await be.pull(1); g.snd.music(null, { out: 3 }); await g.wait(2.4); const S = mkShip(), p0 = V(R[0] - 20, 0, R[1] + 60), p1 = V(R[0] - 34, 0, R[1] + 4); S.position.copy(p0); g.stage.scene.add(S); g.thing({ m: S, r: 0, pos: () => S.position }); let k = 0; g.until((dt) => { k = Math.min(1, k + dt / (g.fast ? 1 : 26)); S.position.lerpVectors(p0, p1, 1 - (1 - k) ** 1.6); S.position.y = Math.sin(g.t * 1.2) * .1; S.rotation.y = Math.atan2(p1.x - p0.x, p1.z - p0.z); S.rotation.z = Math.sin(g.t) * .05; return !S.parent; }); n.setPose('point'); g.sfx('horn'); g.ui.setGoal('沖の ほうを 見よう', () => S.position); await talk(g, W, `
        N驚: ……あ。
        N驚: あかり だ。海に、あかりが ある。`); g.snd.music('hope', { v: .9, in: 1 }); await talk(g, W, `
        N泣: とうちゃんの 船だ！
        N泣: とうちゃーん！ とうちゃーーん！`); g.ui.setGoal(null); await g.wait(3); await out(g, '#fff', 2); g.dismiss(n); }, cut: 1 },
  sea6: { name: 'おかえり', recap: '昼の鐘を 鳴らすと、あらしの 海の むこうに、船の あかりが 見えた。', async set(g) { await g.era('war', { tree: TREE.war, field: false, lightLit: 1, portLit: 1, noSkiff: 1, look: { sky: 'morning', rot: 0, dir: [.86, .22, .46], sun: '#ffd8b0', sunI: 2.4, tint: '#ffe2d0', fog: '#e8c0a8', fogSun: '#ffd8b0', den: .003, hemiS: '#d0d0f0', hemiI: 1.5 } }); at(g, V(127.0, 0, 260.2), V(128, 0, 270)); await withElsie(g, 125.6, 259.4); beam(g, .55); g.fieldMusic = null; g.lockMusic = true; g.snd.music('hope', { v: .7 }); const s = mkShip(); s.position.set(133.6, 0, 274); s.rotation.y = Math.PI; g.stage.scene.add(s); g.thing({ m: s, r: 0, pos: () => s.position }); this.t = await g.person('tosan', 128.2, 273, { name: 'ナギの 父', to: V(128, 0, 262), look: false }); this.n = await g.person('nagi', 128, 264.2, { name: 'ナギ', to: V(128, 0, 274), look: false }); for (const [n, x, z] of [['man', 124.6, 254], ['woman', 131, 254.5]]) await g.person(n, x, z, { name: '港の 人', to: V(128, 0, 270), emo: { joy: .7 }, talk: ['見ろよ、あの 灯台を！ みんな、帰って これる！', '昼の鐘の 音、村の はしまで きこえたよ。'] }); await mail(g); },
    async run(g) { const l = g.elsie, n = this.n, t = this.t, W = { L: l, N: n, T: t }; g.noWild = true; g.noSword = true; await g.wait(1.4); t.walkTo(V(128.1, 0, 266.6), { speed: 1.1 }); await g.wait(4.2); n.express({ sorrow: 1, joy: .4 }); await talk(g, W, `
        T: ……ナギ。
        @w 1.2
        N泣: …………おそいよ。
        T切: ああ。すまん。あらしの 中で、どっちが 陸か わからなく なった。
        T: もう だめだと 思った ときに、あかりが 見えて、鐘が きこえた。
        T微: ……おまえの 顔が、うかんだよ。
        @w 1.2
        T笑: ただいま、ナギ。
        @w 1.6
        N泣: ……おかえり！ とうちゃん、おかえり！！`); n.walkTo(V(128.05, 0, 266.0), { speed: 3.6, near: .1 }); await g.wait(1.4); n.setPose('hug'); t.setPose('hug'); g.sfx('heart'); await g.wait(2.6); l.express({ sorrow: .7, fun: .4 }); l.faceTo(g.player.head); await talk(g, W, `
        L泣: ……よかった。ほんとうに、よかった。
        @w 1
        L泣: うれしいのにね。なみだが 出るの。
        L切: ……いいなあって、思っちゃった。
        ? 手を つなぐ／だまって となりに いる`); await g.holdHand(l, 'right', async () => { await g.wait(1.6); await talk(g, W, `
        L切: わたしね。いま、わかった。
        L切: お父さんに 会いたいのも、ほんとう だけど。
        L微: わたし、「おかえり」って、言いたかったんだ。
        L微: だれかが 帰って くるのを、待って……「おかえり」って。
        @w 1`); }); ask(g, 'エルシーは いつか、だれかに「おかえり」を 言えるのか'); n.setPose('idle'); t.setPose('idle'); n.look = t.look = () => g.player.head; await go(g, 'ナギたちと 話そう', V(128, 0, 264), 3); n.faceTo(g.player.head); t.faceTo(g.player.head); meet(g, 'tosan'); await talk(g, W, `
        T: あなたがたが、鐘を 鳴らして くれたのか。……なんと お礼を 言えば いいか。
        N笑: おれ、きめた！ 大きく なったら 船乗りに なる！
        N笑: それで、灯台の 火と 鐘を、おれが まもる！
        L笑: うん。……ナギなら、ぜったい できるよ。
        T: これは、海で とれた しんじゅだ。お守りに してくれ。
        @i しんじゅの お守り：／最大の たいりょくが ふえた！`); g.st.mhp += 14; g.st.hp = g.st.mhp; await talk(g, W, `
        L: ナギ。おねがいが あるの。
        L: こんど、丘の 鐘が 鳴ったら……海の 鐘も、鳴らして くれる？
        N笑: まかせろ！ いちばん でっかい 音で 鳴らす！`); g.save.flags.sea = 1; know(g, '海の「昼の鐘」を とりもどした。ナギと 父が 鳴らして くれる'); diary(g, 'nagi'); g.lockMusic = false; await out(g); }, cut: 1 },
};
export function bellMesh(s = .62) { const G = new T.Group(), m = bellShape(1, ['#8fd2cf', '#3f7f8c', '#d2f4ea']); m.position.y = .06; G.add(m); G.scale.setScalar(s); return G; }
