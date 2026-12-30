// 最終章の 追加：歯車の 階、オルドの 千年、チクと タク、モックを おこす、鐘の 日記
import { MP, HOME, Bpos, local, height, TOWER, V, clamp, T, U, L, BABA, TREE, NIGHT, ask, at, boss, diary, fight, flag, go, humOff, item, know, meet, out, pal, people, propMesh, solved, statue, talk, treeP, use, useAll, vr } from './lib.js'; import { carry, fixBridge, lever, windKey } from './gim.js'; import { chiku, taku } from './bosses.js';
const toon = (c) => new T.MeshToonMaterial({ color: c });
export function gear(r = .5, col = '#c9973a') { const n = Math.max(8, Math.round(r * 18)), sh = new T.Shape(); for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * 6.2832, q = r * ((i % 4) < 2 ? 1 : .84); sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } const ho = new T.Path(); ho.absarc(0, 0, r * .3, 0, 6.283, true); sh.holes.push(ho); return new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: false }).translate(0, 0, -.06), new T.MeshStandardMaterial({ color: col, roughness: .4, metalness: .35, emissive: '#3a2206' })); }
/** ねて いる 人に かける ふとん（w×d、y=ベッドの 高さ、z=まん中） */
const quilt = (w, d, y, z) => { const G = new T.PlaneGeometry(w, d, 30, 26).rotateX(-Math.PI / 2), P = G.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const u = P.getX(i), v = P.getZ(i), e = Math.exp(-((u / .37) ** 4)), side = Math.max(0, Math.abs(u) - w * .43); P.setY(i, .015 + e * (.40 + .05 * Math.cos(v * 3)) + .012 * Math.sin(u * 19 + v * 7) + .010 * Math.sin(v * 23 - u * 5) - side * 1.6); const k = (Math.floor((u + 9) / .17) + Math.floor((v + 9) / .17)) % 2 ? 1 : .80, m = Math.abs(v + d / 2) < .13 ? [.93, .88, .78] : [.60 * k, .33 * k, .27 * k]; C.push(...m); } G.setAttribute('color', new T.Float32BufferAttribute(C, 3)); G.computeVertexNormals(); const q = new T.Mesh(G, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); q.position.set(0, y, z); return q; };
/** 思い出の すがた：金いろの、すきとおった 人。op=うすさ（あとから p.op で 変えられる）、dark=影 */
export async function ghost(g, n, x, z, o = {}) { const p = await g.person(n, x, z, { name: '', look: false, ...o }); const mt = p.meshes[0].material.clone(); mt.transparent = true; mt.opacity = 0; mt.emissive = new T.Color(o.dark ? '#5a2f9a' : '#ffcf8a'); mt.emissiveIntensity = o.glow ?? (o.dark ? .22 : .28); if (o.dark) mt.color.set('#0c0818'); p.op = o.op ?? .82; let op = p.op; p.meshes.forEach((m) => { m.material = mt; }); p.shadow.visible = false; let t = 0; p.k = 1; g.until((dt) => { t = clamp(t + dt * (p.k ? .9 : -.9)); op += (p.op - op) * Math.min(1, dt * 1.6); mt.opacity = op * t; mt.alphaTest = .42 * mt.opacity + .001; if (Math.random() < dt * 9) g.fx.add(V(p.pos.x + (Math.random() - .5) * .7, p.pos.y + Math.random() * 1.6, p.pos.z + (Math.random() - .5) * .7), { c: '#ffe6b0', s0: .05, life: 1.4, vy: .4 }); if (!p.k && t <= 0) { g.dismiss(p); return true; } return !p.root.parent; }); return p; }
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
  t2: { name: 'オルドの 千年', recap: '黒い 塔の 中ほど。ろうかの とちゅうに、金いろの 光が ゆれて いる。だれかの 思い出の ようだ。', async set(g) { calm(g); const D = this.D = await g.enter({ theme: 'tower', era: 'now', sky: 1, h: 3.2, look: { sky: 'stars', tint: '#8f9ae0', hemiI: 3.0, fog: '#2a2450', den: .008, pal: { black: ['slate', '#8f86b8', 4], blackm: ['marble', '#a49ccc', 4] } }, map: `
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
 #.......#
 ####t####` }), S = D.spots; at(g, S.P, V(S.P.x, D.Y, S.P.z + 9)); g.snd.music('memory', { v: .75 }); g.fieldMusic = null; g.lockMusic = true; for (const k of 'ABCD') { const p = S[k]; g.fx.em = [...g.fx.em, { type: 'mem', p, fn: (f, dt) => { if (Math.random() < dt * 9) f.add(V(p.x + (Math.random() - .5) * 2, D.Y + Math.random() * 2, p.z + (Math.random() - .5) * 2), { c: '#ffd890', s0: .05, life: 2, vy: .3 }); } }]; } },
    async run(g) { const D = this.D, S = D.spots, Y = { y: D.Y }; g.noWild = true; g.noSword = true; await talk(g, {}, `
        ？？？: ……ねえ。見て あげて。
        ？？？: おとうさんが、ずっと ひとりで してた こと。`); const mem = async (k, f) => { const p = S[k]; await go(g, '金いろの 光に ふれよう', p, 2.6); g.sfx('sparkle'); await f(V(p.x, D.Y, p.z + 1.3)); }; const O = async (p, o = {}) => ghost(g, 'ordo', p.x + (o.dx || 0), p.z, { ...Y, name: 'オルド', yaw: Math.PI, glow: .14, ...o });
      const M = async (p, op, q = {}) => ghost(g, 'mia', p.x + (q.dx || 0), p.z + (q.dz || 0), { ...Y, name: 'ミア', yaw: Math.PI, op, glow: .16, ...q }), thin = async (m, op) => { g.sfx('bell', 196); await g.wait(.9); m.op = op; g.sfx('hand', 700); g.fx.burst(V(m.pos.x, m.pos.y + .7, m.pos.z), 22, { c: ['#ffe6b0', '#ffd3e4'], sp: .7, s0: .05, life: 1.4 }); await g.wait(1.2); };
      await mem('A', async (p) => { const tb = propMesh('crate', .9); tb.position.set(p.x + .1, D.Y, p.z - .1); const b1 = propMesh('bowl', 1.1), b2 = propMesh('bowl', 1.1); b1.position.set(p.x - .16, D.Y + .72, p.z - .1); b2.position.set(p.x + .32, D.Y + .72, p.z - .1); g.stage.scene.add(tb, b1, b2); const o = await O(p, { dx: -.95, yaw: 1.9, pose: 'kneel' }), m = await M(p, .92, { dx: 1.05, yaw: -1.9, pose: 'kneel', emo: { joy: .6 } }); await talk(g, { O: o, M: m }, `
        : 【塔が できた、つぎの日】
        O微: ミア。スープが できたよ。
        M笑: わあい！ ……また あしたね！
        O: ああ。……スープが できたよ。
        M笑: わあい！ ……また あしたね！
        : （オルドが つくった「きのうの ミア」。／　おなじ 言葉だけを、くりかえして いる）
        O微: ……それで いい。おまえが、いれば いい。
        @w 1`); await thin(m, .74); await talk(g, { O: o, M: m }, `
        O驚: …………ミア？
        : （どこかで 鐘が 鳴った。／　ミアの 手が、すけて いる）`); o.k = m.k = 0; await g.wait(1); g.stage.scene.remove(tb, b1, b2); });
      await mem('B', async (p) => { const o = await O(p, { dx: -.5, pose: 'think' }), m = await M(p, .80, { dx: .55, pose: 'point' }); await talk(g, { O: o }, `
        : 【百年め】
        O: ……九十七。九十八。
        O: 九十九。
        @w 1.4
        O切: 百こめは……あした、だったな。`); await thin(m, .66); await talk(g, { O: o }, `
        O悲: ……また、鳴った。
        O悲: あしたが 来る たびに、おまえが うすく なる。`); o.k = m.k = 0; await g.wait(1); });
      await mem('C', async (p) => { const o = await O(p, { dx: -.4, pose: 'give' }); const lh = propMesh('lantern', 1.3); lh.position.set(p.x + .8, D.Y, p.z - .5); g.stage.scene.add(lh); const m = await M(p, .60, { dx: 1.3, dz: .1, yaw: -2.4, pose: 'reach', emo: { joy: .7 } }); await talk(g, { O: o }, `
        : 【三百年め】
        O: 岬に、灯台を 建てた。
        O: 「よるの ふねが、まいごに ならない ように」。……おまえの ことば だったな。
        O苦: ……わたしは、なにを して いるんだ。
        @w 1
        O切: ……わからん。ただ、つくって やりたかった。
        : （その あかりで、ナギの 父は 帰って きた）`); o.k = m.k = 0; await g.wait(1); g.stage.scene.remove(lh); });
      await mem('D', async (p) => { const o = await O(p, { dx: -.6, yaw: 1.7, pose: 'kneel' }), m = await M(p, .52, { dx: .6, yaw: -1.7, emo: { joy: .7 } }); m.say(3); await talk(g, { O: o }, `
        : 【六百年め】
        O微: ミア。きょうは、なにを して あそぼうか。
        @w 2.6
        : （ミアの 口が、うごいて いる。／　……なにも、きこえない）
        O悲: …………声が。
        O泣: 声が、きこえない。／あんなに、まいにち きいて いた のに！
        @w 1
        O怒: 鐘を、止めなければ。……ぜんぶ、消えて しまう まえに。`); const k = await ghost(g, 'ordo', p.x - .9, p.z - 1.2, { ...Y, dark: 1, op: .92, yaw: Math.PI, pose: 'hunch', scale: 1.25 }); g.sfx('roar'); g.player.buzz('left', .6, 400); g.player.buzz('right', .6, 400); await g.wait(1.2); await talk(g, { O: o }, `
        オルドの 影: ……アシタナド、クルナ。
        O驚: わたしの 影が……しゃべった？
        オルドの 影: アシタナド、クルナ。アシタナド、クルナ。
        @w 1.2
        O無: …………。
        O: ……行け。鐘を、止めて こい。`); k.k = 0; o.k = m.k = 0; await g.wait(1.2); });
      await talk(g, {}, `
        ？？？: ……つぎのは、見るの、つらいよ。
        ？？？: でも、見て あげて。おとうさんも、わすれた ことが ないから。`); g.save.flags.ordo1000 = 1; know(g, 'オルドは 塔の 中に「きのうの ミア」を つくった。鐘が 鳴る たびに、ミアは うすく なり、声も 消えた'); const e = V(D.X(4), D.Y, D.Z(14.6)); g.fx.em = [...g.fx.em, { type: 'mem', p: e, fn: (f, dt) => { if (Math.random() < dt * 26) f.add(V(e.x + (Math.random() - .5) * 2.2, D.Y + Math.random() * 2.4, e.z + (Math.random() - .5) * 1.4), { c: '#ffd890', s0: .07, life: 2, vy: .4 }); } }]; await go(g, 'さいごの 光に ふれよう', e, 1.8); g.sfx('warp'); await out(g, '#fff', 1.6); }, cut: 1 },
  /** 六十年前の、鐘守の 家。父と オルドが 会った 夜 */
  visit: { name: '鐘守の 家の 夜', recap: 'オルドは、塔に「きのうの ミア」を つくって いた。鐘が 鳴る たびに、ミアは うすく なる。さいごの 光の 中に、知って いる 家が 見えた。', async set(g) { await g.era('war', { tree: TREE.war, field: false, look: NIGHT }); g.peace = true; g.noSword = true; g.lockMusic = true; g.fieldMusic = null; g.player.ribMat.color.set('#8fa9bd'); g.snd.music('home', { v: .45, in: 3 }); const p = local(HOME, .95, 2.0); p.y = 10; at(g, p, local(HOME, -.75, .2)); const t = local(HOME, -.75, .35); const F = async (n, x, z, o) => { const q = local(HOME, x, z); return ghost(g, n, q.x, q.z, { y: 10, to: t, op: .96, glow: .07, ...o }); }; this.o = await F('ordo', -1.85, .25, { name: 'オルド', pose: 'idle' }); this.f = await F('chichi', .15, -.45, { name: 'エルシーの 父' }); const bd = this.bp = local(HOME, 2.45, -1.42), l = this.l = await ghost(g, 'elsie', bd.x, bd.z, { y: 10, yaw: HOME.ry, op: .96, glow: .07, emo: { blink: 1 } }); { const G = new T.Group(); G.position.y = .60; G.rotation.x = -Math.PI / 2; l.root.add(G); G.add(l.body); l.free = 1; l.root.add(quilt(1.36, 1.26, .51, -.42)); } const y = g.world.ground(t.x, t.z, 10) + .92, q = local(HOME, -1.1, .3); const bw = propMesh('bowl', 1.15); bw.position.set(q.x, y, q.z); g.stage.scene.add(bw); g.thing({ m: bw, r: 0, pos: () => q }); },
    async run(g) { const o = this.o, f = this.f, l = this.l, W = { O: o, F: f }; g.noWild = true; g.player.lock++; await g.wait(1.6); await talk(g, W, `
        : （ここは……六十年前の、エルシーの 家だ）
        : 【九百四十年め、秋の 夜】
        F笑: さあ、どうぞ。きょうのは、あんまり こげてませんよ。
        O無: …………。
        F微: 手、いい においですね。油だ。……時計屋さん ですか。
        @w 1
        O: ……鐘を、やめて くれないか。
        F驚: え？
        O悲: 鐘が 鳴る たびに、むすめが 消えて いくんだ。
        O悲: もう、声も きこえない。……つぎは、顔だ。
        @w 1.6
        F切: …………むすめさん、どんな 子ですか。
        O切: 花の すきな 子だ。
        F微: うちのは、星が すきで。……そこで、ねてます。`); o.faceTo(this.bp); f.faceTo(this.bp); g.player.lock--; await go(g, 'ねて いる エルシーを、そっと 見て みよう', (() => { const p = local(HOME, 1.3, -.5); p.y = 10; return p; })(), 1.5); await g.wait(1.4); await g.say('', '（ねむって いる。\n　あしたの 朝、お父さんが\n　いなくなる ことを、まだ しらない）'); o.faceTo(f.pos); f.faceTo(o.pos); await talk(g, W, `
        @w .6
        O苦: なら、わかる だろう。鐘を やめれば、あなたも あの子と、ずっと いられる。
        O苦: あしたが 来れば、いつか かならず、どちらかが いなくなる。
        @w 2
        F切: ……いま、すこし 迷いました。
        F切: でも、だめなんです。
        @w .8
        F微: あした、あの子に うたを 教える やくそく なので。
        O無: ……やくそく。
        F笑: 「鐘なんて つまんない」って、言われてるんですけどね。はは。
        @w 1.6
        O切: …………。
        O: ……ごちそうさま。あたたかかった。
        : （オルドは、スープを のこさず のんで、出て いった）`); await out(g, '#000', 1.4); g.player.lock--; o.k = f.k = 0; l.k = 0; g.snd.music(null, { out: 1.5 }); const c = Bpos(3.4, 3.6), s = Bpos(6.6, 8.2); at(g, s, c); const o2 = await ghost(g, 'ordo', c.x, c.z, { name: 'オルド', op: .96, glow: .10, to: Bpos(0, 0) }); g.snd.music('tower', { v: .5, in: 2 }); await g.player.fade(0, 1.4); await go(g, 'オルドの そばへ 行こう', c, 3.4); g.player.lock++; const k = await ghost(g, 'ordo', c.x - 1.5, c.z + .9, { dark: 1, op: .94, pose: 'hunch', scale: 1.3, to: s }); g.sfx('roar'); await g.wait(1.2); await talk(g, { O: o2 }, `
        オルドの 影: ……アシタナド、クルナ。
        @w .8
        O苦: あの男は、鐘の ひもを はなさない だろう。
        O苦: わかって いる。……おまえを 行かせれば、どうなるか。
        オルドの 影: アシタナド、クルナ。
        @w 2
        O無: …………。`); o2.setPose('cry'); o2.express({ blink: 1, sorrow: .8 }); await g.wait(1.4); await g.say('', '（オルドは、両手で 顔を おおった）'); await g.wait(1); await g.say(o2, '…………行け。'); g.sfx('roar'); k.k = 0; await g.wait(2.2); await g.say('', '（つぎの 朝、エルシーは\n　「いってらっしゃい」を 言えなかった）'); await g.wait(1.4); o2.k = 0; g.save.flags.visit = 1; know(g, 'オルドは エルシーの 父に「鐘を やめて」と たのんだ。父は「あした、うたを 教える やくそく」と ことわった'); await out(g, '#fff', 2); g.player.lock--; }, cut: 1 },
  /** 夕ぐれの 鐘を 待つ オルド */
  t2b: { name: '丘の 鐘', recap: 'オルドは、エルシーの 父に「鐘を やめて」と たのみに 行った。ことわられ、どうなるか わかって いて、影を 行かせた。', async set(g) { calm(g); const D = this.D = await g.enter({ theme: 'tower', era: 'now', gates: 'X', sky: 1, h: 3.2, look: { sky: 'stars', tint: '#8f9ae0', hemiI: 3.0, fog: '#2a2450', den: .008, pal: { black: ['slate', '#8f86b8', 4], blackm: ['marble', '#a49ccc', 4] } }, map: `
 ####t####
 #...P...#
 #.......#
 t.......t
 #.......#
 #...F...#
 t.......t
 #.......#
 ####X####
    #E#
    ###` }), S = D.spots; at(g, S.P, V(S.P.x, D.Y, S.P.z + 9)); g.snd.music('memory', { v: .75 }); g.fieldMusic = null; g.lockMusic = true; const p = S.F; g.fx.em = [...g.fx.em, { type: 'mem', p, fn: (f, dt) => { if (Math.random() < dt * 9) f.add(V(p.x + (Math.random() - .5) * 2, D.Y + Math.random() * 2, p.z + (Math.random() - .5) * 2), { c: '#ffd890', s0: .05, life: 2, vy: .3 }); } }]; },
    async run(g) { const D = this.D, S = D.spots, Y = { y: D.Y }; g.noWild = true; g.noSword = true; const p = S.F; await go(g, '金いろの 光に ふれよう', p, 2.6); g.sfx('sparkle'); const o = await ghost(g, 'ordo', p.x - .5, p.z + 1.3, { ...Y, name: 'オルド', yaw: Math.PI, pose: 'kneel' }), m = await ghost(g, 'mia', p.x + .6, p.z + 1.4, { ...Y, yaw: Math.PI, op: .46 }); await talk(g, { O: o }, `
        : 【九百四十一年め】
        O: ……もう、鳴らない。もう 消えないよ、ミア。
        @w 1.6
        @s bell 196
        @w 1.2
        O驚: …………鳴った？
        O: だれだ。……あの男は、もう いない のに。
        @s bell 196
        O: 雨の 日も。雪の 日も。
        @s bell 196
        O怒: うるさい。……うるさい、はず なのに。
        @w 1.4
        O切: ……なぜ、わたしは。
        O切: 夕ぐれに なると、あの 音を 待って いるのだ。`); o.k = m.k = 0; await g.wait(1); await talk(g, {}, `
        ？？？: おとうさんも ね、待ってたんだよ。
        ？？？: だれかが「もう いいよ」って、言って くれるの。`); know(g, 'オルドは、丘の 鐘を にくみながら、毎日 その 音を 待って いた'); await g.openGate('X'); await go(g, '塔の 上へ', S.E, 1.7); await out(g); }, cut: 1 },
  t3: { name: 'チクと タク', recap: 'オルドの 千年を 見た。むすめを 消さない ために、父を うばい、それでも 毎日、丘の 鐘を 待って いた。いちばん 上は、もう すぐ。', async set(g) { calm(g); const D = this.D = await g.enter({ theme: 'tower', era: 'now', gates: 'X', map: `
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
  supper: { name: '鐘の 日記', recap: '「ただいま」が 言えた。家の 中では、こげた スープと、たなの 上の 古い 本が 待って いる。', async set(g) { await g.era('now', { tree: TREE.bloom, field: false, look: MORN }); g.peace = true; g.lockMusic = true; g.fieldMusic = null; g.player.ribMat.color.set('#2f8fe0'); g.snd.music('home', { v: .7 }); const p = local(HOME, .55, 1.6); p.y = 10; at(g, p, local(HOME, -.35, .2)); const b = local(HOME, -1.35, .55); this.b = await g.person('baba', b.x, b.z, { name: BABA, old: 1, y: 10, to: p, emo: { fun: .8 } }); const k = local(HOME, .9, -1.3); this.k = await g.moku(k.x, k.z, { y: 10, moss: 2, lit: 1, name: 'モック', pose: 'sit', to: p }); const tb = local(HOME, -.35, .5), y = g.world.ground(tb.x, tb.z, 10) + .92; this.bw = propMesh('bowl', 1.15); this.bw.position.set(tb.x + .2, y, tb.z + .1); this.bk = propMesh('tome', 1.0); this.bk.position.set(tb.x - .13, y, tb.z - .1); this.bk.rotation.y = .35; g.stage.scene.add(this.bw, this.bk); g.thing({ m: this.bw, r: 0, pos: () => tb }); g.thing({ m: this.bk, r: 0, pos: () => tb }); },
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
        : ページを めくる。めくる。／はじめて 歩いた 日。はじめて うたった 日。／……ぜんぶ、書いて ある。
        @w .6
        : （一まいだけ、やぶれて いる。／　のこった はしに、「行かせたくない」と 読める）
        @w 1.2
        B無: …………。
        @w .8`); await P('「二万一千九百十五日目。\nあしたは、あの子の 十八の 誕生日。\nスープは、ちゃんと こがして おこう」'); await g.wait(.8); await talk(g, W, `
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
