// 最終章の 追加：歯車の 階、オルドの 千年、チクと タク、モックを おこす、鐘の 日記
import { MP, HOME, Bpos, local, height, TOWER, V, clamp, T, U, L, BABA, TREE, ask, at, boss, diary, fight, flag, go, humOff, item, know, meet, out, pal, people, propMesh, solved, statue, talk, treeP, use, useAll, vr } from './lib.js'; import { carry, fixBridge, lever, windKey } from './gim.js'; import { chiku, taku } from './bosses.js';
const toon = (c) => new T.MeshToonMaterial({ color: c });
export function gear(r = .5, col = '#c9973a') { const n = Math.max(8, Math.round(r * 18)), sh = new T.Shape(); for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * 6.2832, q = r * ((i % 4) < 2 ? 1 : .84); sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } const ho = new T.Path(); ho.absarc(0, 0, r * .3, 0, 6.283, true); sh.holes.push(ho); return new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: false }).translate(0, 0, -.06), new T.MeshStandardMaterial({ color: col, roughness: .4, metalness: .35, emissive: '#3a2206' })); }
/** 思い出の すがた：金いろの、すきとおった 人 */
export async function ghost(g, n, x, z, o = {}) { const p = await g.person(n, x, z, { name: '', look: false, ...o }); const mt = p.meshes[0].material.clone(); mt.transparent = true; mt.opacity = 0; mt.emissive = new T.Color('#ffcf8a'); mt.emissiveIntensity = .28; p.meshes.forEach((m) => { m.material = mt; }); p.shadow.visible = false; let t = 0; p.k = 1; g.until((dt) => { t = clamp(t + dt * (p.k ? .9 : -.9)); mt.opacity = .82 * t; if (Math.random() < dt * 9) g.fx.add(V(p.pos.x + (Math.random() - .5) * .7, p.pos.y + Math.random() * 1.6, p.pos.z + (Math.random() - .5) * .7), { c: '#ffe6b0', s0: .05, life: 1.4, vy: .4 }); if (!p.k && t <= 0) { g.dismiss(p); return true; } return !p.root.parent; }); return p; }
const gears = (g, D, L_) => { const G = new T.Group(); for (const [x, y, z, r, s, ry] of L_) { const H = new T.Group(), m = gear(r); H.add(m); H.position.set(x, D.Y + y, z); H.rotation.y = ry || 0; m.userData.s = s; G.add(H); } g.stage.scene.add(G); g.thing({ m: G, r: 0, pos: () => V(0, -99, 0) }); g.until((dt) => { G.children.forEach((h) => { h.children[0].rotation.z += dt * h.children[0].userData.s; }); return !G.parent; }); };
const calm = (g) => { g.clearP = 1; g.world.sky.u.uClock.value = 0; U.uGray.value = U.uGrayIn.value = 0; U.uWaveR.value = -10; };
export const fin = {
  t1: { name: '歯車の 階', recap: '黒い 塔の 中で、小さな 声を きいた。「おとうさんを、むかえに きて くれたの？」。光に のって、塔を のぼる。', async set(g) { calm(g); const D = this.D = await g.enter({ theme: 'tower', era: 'now', gates: 'XYZ', bridge: 'W', map: `
#####t#####
#....P....#
#.L.......#
t.........t
#####X#####
    #.#
 ####.####
 #.......#
 #~~~W~~~#
 #~~~W~~~#
 #~~~W~~~#
 #.......#
 ####.####
    #.#
#####.#####
#.........#
t.o.....o.t
#.M..1..N.#
t.o.....o.t
#.........#
#####Y#####
    #.#
#####.#####
#.......G.#
t.........t
#.S.......#
#####Z#####
    #E#
    ###` }), S = D.spots; at(g, S.P, V(S.P.x, D.Y, S.P.z + 9)); g.snd.music('tower', { v: .8 }); g.fieldMusic = null; g.lockMusic = true; g.player.ribMat.color.set('#8fa9bd'); const x = D.X(5); gears(g, D, [[x - 9, 3, D.Z(1), 1.6, .4, 1.57], [x + 13.4, 2.6, D.Z(9), 2.0, .3, 1.57], [x - 13.4, 2.6, D.Z(9), 2.0, -.3, 1.57], [x - 15.6, 2.8, D.Z(17), 1.6, .5, 1.57], [x + 15.6, 2.8, D.Z(17), 1.6, -.5, 1.57]]); },
    async run(g) { const D = this.D, S = D.spots, W = {}, Y = { y: D.Y }; g.noWild = true; await talk(g, W, `
        : 歯車の 音が、ひびいて いる。／チク、タク。チク、タク。
        : （千年 うごきつづけて いる 時計の、中に いる）`); await lever(g, S.L, 0, { goal: 'レバーを 引こう' }); await g.openGate('X'); await fight(g, [['kage', D.X(3), D.Z(7), Y], ['kage', D.X(7), D.Z(7), Y]], { quiet: 1 }); await fixBridge(g, D, 'W', V(D.X(5), D.Y, D.Z(7) + .6), { goal: '鈴で、橋の 時を よびもどそう', col: '#7a6aa0' }); await go(g, '橋を わたろう', V(D.X(5), D.Y, D.Z(15)), 2.4); await fight(g, [['kage', D.X(3), D.Z(16), Y], ['kage', D.X(7), D.Z(16), Y], ['tomo', D.X(2), D.Z(19), Y], ['tomo', D.X(8), D.Z(19), Y], ['ishi', S[1].x, S[1].z, Y]], { note: '塔の 番人たちが あらわれた！' }); await lever(g, S.M, Math.PI / 2, { goal: '左の レバーを 引こう' }); await lever(g, S.N, -Math.PI / 2, { goal: '右の レバーも 引こう' }); await g.openGate('Y'); const sl = new T.Group(); const pz = new T.Mesh(new T.CylinderGeometry(.09, .09, .5, 10).rotateX(Math.PI / 2), toon('#6a5a90')); sl.add(pz); const bx = new T.Mesh(new T.BoxGeometry(1.7, 1.7, .2), toon('#4a4168')); bx.position.z = -.2; sl.add(bx); sl.position.set(S.S.x, D.Y + 1.3, S.S.z + .9); sl.rotation.y = Math.PI; g.stage.scene.add(sl); g.thing({ m: sl, r: 0, pos: () => S.S }); await go(g, '塔の さらに おくへ', V(D.X(5), D.Y, D.Z(23)), 2.4); await talk(g, W, `
        : かべの 時計から、歯車が ひとつ はずれて いる。／これでは、扉が うごかない。`); const m = gear(.42); m.rotation.x = -.4; await carry(g, m, V(S.G.x, D.Y, S.G.z), V(S.S.x, D.Y, S.S.z), { y0: .5, goal1: 'おちて いる 歯車を ひろおう', goal2: '歯車を、かべの 時計に はめよう', label: '歯車を ひろう', put: '歯車を はめる' }); m.position.set(S.S.x, D.Y + 1.3, S.S.z + .82); m.rotation.set(0, 0, 0); g.thing({ m, r: 0, pos: () => S.S }); g.until((dt) => { m.rotation.z += dt * .9; return !m.parent; }); g.sfx('gear'); await g.wait(.5); g.sfx('rumble'); await g.openGate('Z'); await go(g, '扉の 先へ', S.E, 1.7); await out(g); }, cut: 1 },
  t2: { name: 'オルドの 千年', recap: '黒い 塔の 中ほど。ろうかの とちゅうに、金いろの 光が ゆれて いる。だれかの 思い出の ようだ。', async set(g) { calm(g); const D = this.D = await g.enter({ theme: 'tower', era: 'now', gates: 'X', sky: 1, h: 3.2, look: { sky: 'stars', tint: '#8f9ae0', hemiI: 3.0, fog: '#2a2450', den: .008, pal: { black: ['slate', '#8f86b8', 4], blackm: ['marble', '#a49ccc', 4] } }, map: `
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
 #.......#
 #...F...#
 t.......t
 ####X####
    #E#
    ###` }), S = D.spots; at(g, S.P, V(S.P.x, D.Y, S.P.z + 9)); g.snd.music('memory', { v: .75 }); g.fieldMusic = null; g.lockMusic = true; for (const k of 'ABCDF') { const p = S[k]; g.fx.em = [...g.fx.em, { type: 'mem', p, fn: (f, dt) => { if (Math.random() < dt * 9) f.add(V(p.x + (Math.random() - .5) * 2, D.Y + Math.random() * 2, p.z + (Math.random() - .5) * 2), { c: '#ffd890', s0: .05, life: 2, vy: .3 }); } }]; } },
    async run(g) { const D = this.D, S = D.spots, Y = { y: D.Y }; g.noWild = true; g.noSword = true; await talk(g, {}, `
        ？？？: ……ねえ。見て あげて。
        ？？？: おとうさんが、ずっと ひとりで してた こと。`); const mem = async (k, f) => { const p = S[k]; await go(g, '金いろの 光に ふれよう', p, 2.6); g.sfx('sparkle'); await f(V(p.x, D.Y, p.z + 1.3)); }; const O = async (p, o = {}) => ghost(g, 'ordo', p.x + (o.dx || 0), p.z, { ...Y, name: 'オルド', yaw: Math.PI, ...o });
      await mem('A', async (p) => { const tb = propMesh('crate', .9); tb.position.set(p.x + .1, D.Y, p.z - .4); const b1 = propMesh('bowl', 1.1), b2 = propMesh('bowl', 1.1); b1.position.set(p.x - .16, D.Y + .72, p.z - .4); b2.position.set(p.x + .32, D.Y + .72, p.z - .4); g.stage.scene.add(tb, b1, b2); const o = await O(p, { dx: -.9, yaw: 1.9, pose: 'kneel' }); await talk(g, { O: o }, `
        : 【塔が できた、つぎの日】
        O微: ミア。塔が、できたよ。これで、時を 止められる。
        O: ほら。おまえの ぶんの スープも、ある。
        @w 1.2
        O切: …………。
        O悲: となりの いすは、あいた ままだな。`); o.k = 0; await g.wait(1); g.stage.scene.remove(tb, b1, b2); });
      await mem('B', async (p) => { const o = await O(p, { pose: 'think' }); await talk(g, { O: o }, `
        : 【百年め】
        O: ……九十七。九十八。
        O: 九十九。
        @w 1.4
        O切: 百こめは……あした、だったな。
        O悲: あしたが 来ない から、数えられない。
        O切: ……毎晩、九十九で やめて しまう。`); o.k = 0; await g.wait(1); });
      await mem('C', async (p) => { const o = await O(p, { pose: 'give' }); const lh = propMesh('lantern', 1.3); lh.position.set(p.x + .8, D.Y, p.z - .5); g.stage.scene.add(lh); await talk(g, { O: o }, `
        : 【三百年め】
        O: 岬に、灯台を 建てた。
        O: 「よるの ふねが、まいごに ならない ように」。……おまえの ことば だったな。
        O苦: ……わたしは、なにを して いるんだ。
        O苦: 時を 止める 者が、なぜ 船の 帰り道を てらす。
        @w 1
        O切: ……わからん。ただ、つくって やりたかった。
        : （その あかりで、ナギの 父は 帰って きた）`); o.k = 0; await g.wait(1); g.stage.scene.remove(lh); });
      await mem('D', async (p) => { const o = await O(p, { pose: 'cry' }); await talk(g, { O: o }, `
        : 【六百年め】
        O: ミアの 顔は、おぼえて いる。
        O: わらい方も。手の 小ささも。花の においも。
        @w 1.2
        O悲: ……声が。
        O泣: 声が……思い出せない。
        O泣: あんなに、まいにち きいて いた のに！
        @w 1
        O怒: いそがなくては。ぜんぶ わすれて しまう まえに。
        O怒: 影よ、兵に なれ。時を 止めるのだ。……はやく。はやく！`); o.k = 0; await g.wait(1); await talk(g, {}, `
        : （……かばんの 中で、／　ミアの 貝がらが、小さく 鳴った 気が した）`); });
      await mem('F', async (p) => { const o = await O(p, { pose: 'idle' }); g.sfx('bell', 196); await talk(g, { O: o }, `
        : 【九百四十一年め】
        O: ……また、鳴った。丘の 鐘だ。
        O怒: まいにち、まいにち。だれだ。あしたを 呼ぶのは。
        @s bell 196
        O: 雨の 日も。雪の 日も。
        @s bell 196
        O怒: うるさい。……うるさい、はず なのに。
        @w 1.4
        O切: ……なぜ、わたしは。
        O切: 夕ぐれに なると、あの 音を 待って いるのだ。`); o.k = 0; await g.wait(1); });
      await talk(g, {}, `
        ？？？: おとうさんも ね、待ってたんだよ。
        ？？？: だれかが「もう いいよ」って、言って くれるの。`); know(g, 'オルドは ミアの 声を わすれて しまった。そして、丘の 鐘の 音を 待って いた'); g.save.flags.ordo1000 = 1; await g.openGate('X'); await go(g, '塔の 上へ', S.E, 1.7); await out(g); }, cut: 1 },
  t3: { name: 'チクと タク', recap: 'オルドの 千年を 見た。ミアの 声を わすれ、それでも 毎日、丘の 鐘を 待って いた。いちばん 上は、もう すぐ。', async set(g) { calm(g); const D = this.D = await g.enter({ theme: 'tower', era: 'now', gates: 'X', map: `
    ###t###
  ###.....###
 ##....P....##
 #...........#
##...........##
#.............#
t.............t
#......1......#
t.............t
#.............#
##...........##
 #...........#
 ##.........##
  ###.....###
    ###X###
     #...#
     #.E.#
     #####` }), S = D.spots; at(g, S.P, S[1]); g.snd.music('tower', { v: .7 }); g.fieldMusic = null; g.lockMusic = true; const x = D.X(7); gears(g, D, [[x, 3.0, D.Z(0) + 1.9, 1.4, .5, 0], [D.X(0) + 1.9, 2.8, D.Z(7), 1.4, -.5, 1.57], [D.X(14) - 1.9, 2.8, D.Z(7), 1.4, .5, 1.57]]); },
    async run(g) { const D = this.D, S = D.spots, c = S[1]; g.noWild = true; for (let i = 0; i < 6; i++) { g.sfx('clock', i % 2); await g.wait(.32); } const B = { x: c.x, z: c.z, r: 15.5 }, o = { hits: 30, pow: .17, y: D.Y, bound: B, keep: 1 }; const a = await boss(g, 'chiku', c.x - 3.4, c.z + 4, null, o), b = await boss(g, 'taku', c.x + 3.4, c.z + 5, null, o); await talk(g, {}, `
        チク: チク。……ダレカ、キタ。
        タク: タク。……トオサナイ。オトウサンガ、ナク カラ。
        : （ふたごの 時計。／　どこか、おもちゃの ような 顔を して いる）`); g.ui.note('チクは 突進、タクは 青い 玉。\n玉は 剣で うちかえせる', 5); g.snd.music('boss', { in: .1 }); a.script = chiku(); b.script = taku(); if (g.fast) a.hp = b.hp = 1; g.player.bound = { x: c.x, z: c.z, r: 17 }; await g.until(() => { g.boss = a.alive ? a : b.alive ? b : null; return !a.alive && !b.alive; }); g.boss = null; g.player.bound = null; g.snd.music(null, { out: 1.6 }); await g.wait(1.6); const t1 = propMesh('gclock', .42); t1.position.copy(c); const t2 = propMesh('gclock', .42); t2.position.set(c.x + .7, c.y, c.z + .2); g.stage.scene.add(t1, t2); g.thing({ m: t1, r: 0, pos: () => c }); g.thing({ m: t2, r: 0, pos: () => c }); await go(g, 'おちた ものを 見て みよう', c, 2.0); await talk(g, {}, `
        : ちいさな 時計が、二つ。／うらに、字が ほって ある。
        時計の 字: 「ミアへ。五つの 誕生日に。おとうさん より」
        @w 1
        ちいさな 時計: チク。……ミア、オキタ？
        ちいさな 時計: タク。……マダ。……ハヤク、アシタニ、ナアレ。
        @w 1.4
        : （そっと、二つを ならべて おいた）`); g.snd.music('mia', { v: .6, in: 2 }); await g.openGate('X'); await go(g, 'オルドの ところへ', S.E, 1.8); g.sfx('warp'); await out(g, '#fff', 1.6); }, cut: 1 },
  bloom: { name: 'みーつけた', recap: '千年ぶりの あしたが 来た。ミアに たのまれた ことが ある。丘の 木の 下で、モックを 見つけて あげる こと。', async set(g) { await g.era('now', { tree: TREE.bloom, field: false, look: MORN }); U.uDim.value = 1; g.lockMusic = true; g.peace = true; g.player.ribMat.color.set('#2f8fe0'); g.snd.music('theme', { v: .5 }); at(g, ringPos2(), treeP); this.k = await statue(g, { name: 'モック' }); petals(g); },
    async run(g) { const k = this.k, W = { K: k }; g.noWild = true; g.noSword = true; await talk(g, W, `
        : 塔の 石の輪を くぐると、丘に 出た。
        : 大きな 木が、空いっぱいに 花を つけて いる。／……その 下に、石の 人形。`); await go(g, '木の 下の、石の 人形の そばへ', k.pos, 1.9); g.snd.music('moku', { v: .55, in: 2 }); await use(g, () => k.pos, '時の石を、むねの 窓に いれる', { goal: 'モックの むねに、時の石を いれよう', r: 2.4 }); g.sfx('sparkle'); g.fx.burst(V(k.pos.x, k.pos.y + .65, k.pos.z), 30, { k: 2, c: ['#8fd8ff', '#fff'], sp: 1.4, s0: .08, life: 1 }); k.wake(.3); await g.wait(.8); await windKey(g, k); k.wake(.8); await g.wait(1); await talk(g, W, `
        K: …………。
        K: ……モウ、イイヨ？
        @w 1`); await g.ui.choose(['「モック、みーつけた！」']); k.wake(1); k.look = () => g.player.head; k.faceTo(g.player.head); await g.wait(1); await talk(g, W, `
        K: ……ミツカリ、マシタ。
        K: モック、マケ デス。
        @w 1
        ? ミアに、たのまれたんだ
        K: ミアニ。……アエ マシタカ。
        ? わらってたよ。おとうさんと いっしょに
        @w 1.2
        K: ……ソウ、デスカ。
        K: ソレハ、トテモ……トテモ、ヨカッタ デス。`); k.look = () => V(MP.tree[0], k.pos.y + 7, MP.tree[1]); k.basePose = 'idle'; k.setPose('idle'); await g.wait(1.4); await talk(g, W, `
        K: コレガ、ミアノ 花。
        @w 1.2
        K: アシタノ、色。
        K: ……ミアノ 言ッタ トオリ デシタ。
        @w 1`); k.look = () => g.player.head; solved(g, '丘の 石の 人形を「見つける ひと」とは、だれか'); know(g, '千年の かくれんぼは おわった。モックは、ミアの 花を 見た'); g.save.flags.moku2 = 1; await talk(g, W, `
        K: 旅ノ 人。スープノ ニオイガ シマス。……スコシ、コゲテ イマス。
        ? 帰ろう。いっしょに
        K: ハイ。モックモ、「タダイマ」ヲ 言ッテ ミタイ デス。`); await out(g, '#fff', 1.6); }, cut: 1 },
  /** 帰って きた 家で、六十年ぶんの 日記を 読む */
  supper: { name: '鐘の 日記', recap: '「ただいま」が 言えた。家の 中では、こげた スープと、たなの 上の 古い 本が 待って いる。', async set(g) { await g.era('now', { tree: TREE.bloom, field: false, look: MORN }); g.peace = true; g.lockMusic = true; g.fieldMusic = null; g.player.ribMat.color.set('#2f8fe0'); g.snd.music('home', { v: .7 }); const p = local(HOME, .55, 1.6); p.y = 10; at(g, p, local(HOME, -.35, .2)); const b = local(HOME, -1.35, .55); this.b = await g.person('baba', b.x, b.z, { name: BABA, old: 1, y: 10, to: p, emo: { fun: .8 } }); const k = local(HOME, .9, -1.3); this.k = await g.moku(k.x, k.z, { y: 10, moss: 2, lit: 1, name: 'モック', pose: 'sit', to: p }); const tb = local(HOME, -.35, .5), y = g.world.ground(tb.x, tb.z, 10) + .92; this.bw = propMesh('bowl', 1.15); this.bw.position.set(tb.x + .2, y, tb.z + .1); this.bk = propMesh('books', 1.0); this.bk.position.set(tb.x - .25, y, tb.z - .1); g.stage.scene.add(this.bw, this.bk); g.thing({ m: this.bw, r: 0, pos: () => tb }); g.thing({ m: this.bk, r: 0, pos: () => tb }); },
    async run(g) { const b = this.b, k = this.k, W = { B: b, K: k }, F = g.save.flags; g.noSword = true; await talk(g, W, `
        B笑: さあ、おあがり。
        @s sip
        @w .9
        : ……にがい。でも、あたたかい。
        K: ワカイ コロヨリ、ニガイ デス。
        B笑: あっはっは！ この子は、しょうじき だねえ。`); await use(g, () => this.bk.position, '古い 本を ひらく', { goal: 'たなの 上に あった、古い 本を ひらこう', r: 2.6, dy: 0 }); await talk(g, W, `
        B: 「まだ 読んじゃ だめだよ」って、言ってた 本だね。
        B微: もう、いいよ。……いっしょに 読もう。`); g.snd.music('memory', { v: .7, in: 2 }); const P = async (t) => { g.sfx('page'); await g.say('鐘の 日記', t); }; await P('「一日目。\nきょうも、鳴らした。……もう、あいたい」'); await P('「七十日目。\nスープを こがした。ヨハンが、ぜんぶ のんだ」'); await P(['「三百日目。井戸の まわりに 花を うえた。\nあの人の いちばん すきな、朝の 場所」', '「三百日目。丘に、ベンチを つくった。\nあの人の すきな 夕日が、よく 見える」', '「三百日目。台所の 窓を 大きく した。\nあの人の いちばん すきな 場所だから」'][F.q1 ?? 1]); await talk(g, W, `
        ? おぼえて いて くれたんだ
        B微: あたりまえさ。おまえが 言った ことは、ぜんぶ おぼえてるよ。`); await P(['「二千日目。さみしい。だから、うたった。\nだれも きいて いないと 思ったら、\nナギが 海で いっしょに うたって いた」', '「二千日目。さみしい。だから、スープを つくった。\nこげた においで、村の 子が あつまった」', '「二千日目。さみしい。だから、手紙を 書いた。\n六十年後の あなたへ。\n……もう、引き出しが いっぱいだ」'][F.q2 ?? 1]); await P('「七千日目。モックに 花を かざった。\nあなたの 話を したら、\n風で 首が うごいた 気が した」'); k.look = () => b.headPos(); await talk(g, W, `
        K: キコエテ、イマシタ。……マイニチ、デス。
        B驚: ……おや。
        B泣: そうかい。……きいてて、くれたのかい。`); await P('「一万五千三百四十日目。\n木の 下で、赤んぼうが 泣いて いた。\n……やっと、会えた」'); await g.wait(1); await P('「一万五千三百四十一日目。\nおかえりの 練習は、まだ つづく」'); await talk(g, W, `
        : ページを めくる。めくる。／はじめて 歩いた 日。はじめて うたった 日。／……ぜんぶ、書いて ある。`); await P('「二万一千九百十五日目。\nあしたは、あの子の 十八の 誕生日。\nスープは、ちゃんと こがして おこう」'); await g.wait(.8); await talk(g, W, `
        ? ……「ちゃんと こがして」？
        @w 1
        B照: …………ばれちゃったねえ。
        B笑: ほんとうは ね。三十年まえから、じょうずに つくれるんだよ。
        ? じゃあ、どうして！？
        B微: だって。六十年前の わたしの スープは、こげて いただろう？
        B微: 「あれ、この 味 しってる」って……気づいて ほしかったのさ。
        B: 味が、道しるべに なる ようにね。
        @w 1.4
        : （……あの日の、「あれ？」が、よみがえる。／　六十年前、はじめて のんだ、こげた スープ）`); await talk(g, W, `
        B微: ほら。さいごの ページが、まだ 白い。
        B: きょうの ぶんは、おまえが 書いて おくれ。`); const q = await g.ui.choose(['「きょうも 鳴った。あしたも 鳴らす」', '「ただいま」']); g.sfx('page'); await g.say('鐘の 日記', q ? '「ただいま」' : '「きょうも 鳴った。\nあしたも 鳴らす」'); await talk(g, W, [`
        B泣: ……それは、お父さんの 言葉だ。
        B微: ふふ。……また、ここから はじまるんだねえ。`, `
        B泣: …………。
        B微: ……おかえり。何回 言っても、いい ものだねえ。`][q]); g.snd.music('home', { v: .7, in: 2 }); solved(g, 'ばあちゃんは、だれに「おかえり」を 言うのだろう'); solved(g, 'ばあちゃんの「まだ 読んじゃ だめ」な 本は、なにか'); solved(g, 'エルシーは いつか、だれかに「おかえり」を 言えるのか'); diary(g, 'last'); F.diary = 1; await talk(g, W, `
        B: あしたからは、じょうずな スープに しようかね。
        ? こげた ほうが いい／両方 つくって
        B笑: あっはっは！ ……はいはい。`); await out(g, '#000', 2.4); }, cut: 1 },
};
export const MORN = { sky: 'morning', rot: 0, dir: [.86, .26, .46], sun: '#ffe0bc', sunI: 2.9, tint: '#ffe9dc', fog: '#ffdcc4', fogSun: '#ffeccc', den: .0022, hemiS: '#d8dcff', hemiI: 1.6 };
const ringPos2 = () => { const [x, z] = MP.ring, a = Math.atan2(MP.tree[0] - x, MP.tree[1] - z); return V(x + Math.sin(a) * 2.6, 0, z + Math.cos(a) * 2.6); };
export const petals = (g, n = 30) => { g.fx.em = [...g.fx.em, { type: 'petal', p: V(-66, 44, 80), fn: (f, dt) => { if (Math.random() < dt * n) f.add(V(-71 + (Math.random() - .5) * 26, 44 + Math.random() * 14, 73 + (Math.random() - .5) * 26), { k: 3, c: Math.random() < .6 ? '#ffc4da' : '#fff0f5', s0: .05, s1: .05, life: 9, vx: .5, vy: -.9, vz: .5, sway: .8, rv: 3, a: .95, fi: .1 }); } }]; };
