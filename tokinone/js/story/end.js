// 第五章と 最終章：別れ／町じゅうの うそ／のめない スープ／「おいで」／玄関の 石に おいた 一杯
import { MP, HOME, Bpos, FU, local, height, TOWER, V, clamp, lerp, smooth, T, U, L, BABA, TREE, NIGHT, ask, at, chapter, diary, elsieAge, go, humOff, item, journey, know, listen, out, pal, propMesh, ringPos, shell, solved, statue, talk, treeP, use, useAll, vr, where, withElsie } from './lib.js'; import { stars, windKey } from './gim.js'; import { toki } from './bosses.js'; import { VIEW, TOWN, townEye, EVENING, LAMPS_NOW, C, lights, skyLanterns, allStop, voice, WIN } from './stage.js'; import { rel } from './ch0.js'; import { picture } from './kami.js'; import { ghost, petals, MORN } from './fin.js'; import { townGlow, bowlMesh } from './stage.js';
const J = 'ヨハンじいさん', N = 'ナギじいさん', PAN = 'パン屋さん';
/** 祭りの 夕方、丘に いた 人たち。[しるし, 人, 前, 右, 名前, 姿勢, 年] */
const HILL = [['B', 'baba', 1.05, 0, BABA, 'reach', 1], ['G', 'johanold', 2.6, 1.5, J, 'guard', .8], ['N', 'nagiold', 1.2, 2.6, N, 'guard', .15], ['P', 'man2', -1.4, 2.2, PAN, 'guard', 0], ['W', 'woman2', 2.5, -1.7, '花屋さん', 'guard', 0], ['M', 'maid', -.4, -2.7, 'あめ屋の 娘', 'guard', 0], ['A', 'girl', -2.3, -1.2, 'リコ', 'scared', 0], ['K', 'boy', -2.6, .4, 'トト', 'scared', 0]];
export async function hillFolk(g, o = {}) { const P = {}; for (const [k, n, f, r, q, pose, old] of HILL) { if (o.only && !o.only.includes(k)) continue; const p = rel(f, r), out_ = rel(f * 4, r * 4), w = P[k] = await g.person(n, p.x, p.z, { name: q, pose: o.idle ? 'idle' : pose, old, to: k === 'B' ? VIEW : o.idle ? VIEW : out_, look: false }); w.express(k === 'B' ? { fun: .4, sorrow: .3 } : { G: { angry: .5 }, N: { angry: .4, fun: .2 }, P: { angry: .6 }, W: { sorrow: .3, angry: .3 }, M: { sorrow: .5 }, A: { sorrow: .7 }, K: { sorrow: .7, o: .3 } }[k]); if (k === 'B') { const e = V(VIEW.x, height(VIEW.x, VIEW.z) + 1.66, VIEW.z); w.look = () => e; } for (let i = 0; i < 40; i++) w.update(.05, null); w.stay = 1; } return P; }
/** 止まった 夕方の 丘 */
export const frozenHill = async (g, o = {}) => { await g.era('now', { tree: o.tree || TREE.now, field: false, look: EVENING }); await statue(g); const P = await hillFolk(g); WIN.value = 1; townGlow(g, LAMPS_NOW, .1); allStop(g); g.world.sky.u.uClock.value = 1; { const d = g.world.sky.u.uCDir.value; d.set(MP.tower[0] - VIEW.x, 0, MP.tower[1] - VIEW.z).normalize().setY(.42).normalize(); } g.fx.still = .98; return P; };
const topY = () => height(...MP.tower) + TOWER.top;
/** 塔の うえの 食卓：いすが 二つ、さめない スープが 二つ */
function table(g, y, o = {}) { const G = new T.Group(); G.position.set(6, y, -271.4); const add = (n, x, h, z, s, ry = 0) => { const m = propMesh(n, s); m.position.set(x, h, z); m.rotation.y = ry; m.castShadow = true; G.add(m); return m; }; add('table', 0, 0, 0, 1.0); add('stool', 0, 0, -1.15, 1); add('stool', 0, 0, 1.15, .95); const B = []; for (const z of [-.34, .34]) { const b = bowlMesh(1.35); b.position.set(0, .862, z); b.rotation.y = z * 3; G.add(b); B.push(b); } add('candles', -.36, .86, .05, .6); g.stage.scene.add(G); g.thing({ m: G, r: 0, pos: () => G.position }); g.world.solid.add(g.world.solid.cells, { x: 6, z: -271.4, r: .75, y0: y - 1, y1: y + 2 }, 1); const S = { G, B, flow: o.flow ? 1 : 0, y }; const puff = []; for (const z of [-.34, .34]) for (let i = 0; i < 5; i++) { const m = new T.Mesh(new T.PlaneGeometry(.10 + i * .035, .12 + i * .03), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .20 - i * .03, depthWrite: false, side: T.DoubleSide, map: puffTex() })); m.position.set(Math.sin(i * 1.7 + z) * .03, 1.03 + i * .075, z + Math.cos(i * 2.1) * .02); G.add(m); puff.push([m, i, m.position.clone()]); } g.until((dt) => { S.t = (S.t || 0) + dt * S.flow; for (const [m, i, p] of puff) { const q = (S.t * .35 + i / 5) % 1; m.lookAt(g.player.head); if (S.flow > .01) { m.position.set(p.x + Math.sin(S.t * 1.3 + i) * .03, 1.02 + q * .42, p.z); m.material.opacity = .24 * Math.sin(q * Math.PI) * S.flow * (S.cool ?? 1); } } return !G.parent; }); return S; }
/** チクと タク：ミアの 五つの 誕生日の、小さな めざまし時計 */
function toy(c) { const G = new T.Group(), L = (q, o = {}) => new T.MeshLambertMaterial({ color: q, ...o }), gold = L('#e8b54a', { emissive: '#4a2c06' }), A = (geo, m, x, y, z, rx = 0, rz = 0) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = true; G.add(q); return q; }; A(new T.CylinderGeometry(.105, .105, .075, 28), L(c), 0, .14, 0, Math.PI / 2); A(new T.TorusGeometry(.105, .013, 8, 30), gold, 0, .14, .036); A(new T.CircleGeometry(.092, 28), L('#fff6e2', { emissive: '#5a5040' }), 0, .14, .0385); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; A(new T.BoxGeometry(i % 3 ? .005 : .008, i % 3 ? .010 : .018, .003), L('#5a3a2a'), Math.sin(a) * .076, .14 + Math.cos(a) * .076, .040, 0, -a); } for (const x of [-1, 1]) { A(new T.CylinderGeometry(.010, .014, .06, 8), gold, x * .058, .028, 0, 0, x * .42); A(new T.SphereGeometry(.036, 14, 10, 0, 7, 0, 1.6), gold, x * .058, .245, 0, 0, -x * .5); } A(new T.TorusGeometry(.026, .006, 6, 16), gold, 0, .285, 0); const hd = (l, w) => { const q = new T.Group(); q.position.set(0, .14, .043); const b = new T.Mesh(new T.BoxGeometry(w, l, .004), L('#3a2436')); b.position.y = l / 2 - .008; q.add(b); G.add(q); return q; }; G.h = hd(.048, .010); G.m = hd(.074, .007); G.h.rotation.z = -.9; G.m.rotation.z = .3; G.tick = () => { G.m.rotation.z -= Math.PI / 30; G.h.rotation.z -= Math.PI / 360; G.rotation.z = -G.rotation.z || .05; }; return G; }
const topLight = (g, k = 1.7) => { const h = g.stage.hemi; h.color.set('#e6cdc6'); h.groundColor.set('#8a7a86'); h.intensity = k; };
let pt_; const puffTex = () => { if (pt_) return pt_; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return pt_ = new T.CanvasTexture(c); };
/** ゆめの 中の 塔の うえ */
const tower_ = async (g, edge) => { await g.era('war', { tree: TREE.war, field: false, look: { ...EVENING, tint: '#e8d4ec' } }); g.peace = g.noWild = g.lockMusic = true; g.fieldMusic = null; topLight(g, 1.8); const y = topY(); at(g, edge ? V(6.1, y, -254.9) : V(7.9, y, -269.6), edge ? V(3.4, 0, -254.2) : V(6, 0, -271.6)); g.player.bell.visible = false; g.snd.music('tower', { v: .4, in: 3 }); };
export const end = {
  // ───────── 旅の とちゅうの、ゆめ：塔の うえで、だれかが 鐘を きいて いる
  yume1: { name: 'ゆめ', recap: 'たき火の そばで、ねむった。', next: (g) => (g.save.flags.sea ? 'toMt' : 'toSea'), async set(g) { await tower_(g); this.t = table(g, topY(), { flow: 0 }); this.t.B[1].visible = false; const y = topY(), o = this.o = await g.person('ordo', 6.0, -272.6, { name: 'オルド', y, yaw: 0, look: false, pose: 'idle' }); o.stay = o.noTurn = o.noStep = 1; o.express({ fun: .3, sorrow: .3 }); },
    async run(g) { const o = this.o, W = { O: o }, y = topY(), pl = g.player; g.noSword = true; pl.lock++; g.dir.show(V(6, y + 1.2, -271.7), { sec: 1, fov: 52, keep: 1 }); await g.wait(1.4); await talk(g, W, `
        : （ゆめを、みて いる）
        : （高い 塔の うえ。だれかが、夕ごはんの したくを して いる）`); g.dir.show(V(6, y + 1.2, -271.7), { sec: .1, fov: 46, keep: 1 }); o.setPose('reach'); await g.wait(1.0); this.t.B[1].visible = true; g.sfx('plant'); await g.wait(.8); o.setPose('idle'); await talk(g, W, `
        O微: さあ、できたよ。
        @w 2.2
        : （むかいの いすには、だれも いない）
        @w 1.2`); g.snd.duck(.2, 1); g.sfx('bell', g.save.flags.sea ? 294 : 220); await g.wait(1.4); o.look = () => V(-40, y + 1, 0); o.yaw_ = 0; o.tyaw = -.35; o.express({ o: .3, sorrow: .4 }); await g.wait(1.6); await talk(g, W, `
        : （とおくで、鐘が 鳴った。／　きのう、鳴らした 鐘の 音だ）
        O: ……ひとつ、ふえたか。
        @w 1.4
        O苦: うるさい ことだ。
        : （そう 言って、その人は、音が 消える まで、／　ずっと そちらを 見て いた）`); g.snd.duck(.85, 2); await g.wait(.6); await out(g, '#000', 2); pl.lock--; g.dir.end(); }, cut: 1 },
  yume2: { name: 'ゆめの つづき', recap: 'たき火の そばで、ねむった。', next: () => 'toWood', async set(g) { await tower_(g, 1); const y = topY(); this.t = table(g, y, { flow: 0 }); const o = this.o = await g.person('ordo', 3.5, -254.3, { name: 'オルド', y, look: false, pose: 'idle' }); o.stay = o.noTurn = o.noStep = 1; o.faceTo(VIEW); o.yaw = o.tyaw; o.express({ sorrow: .35 }); },
    async run(g) { const o = this.o, W = { O: o }, y = topY(), pl = g.player, eye = () => V(3.5, y + 1.42, -254.3); g.noSword = true; pl.lock++; g.dir.show(eye, { sec: 1, fov: 48, keep: 1 }); await g.wait(1.6); await talk(g, W, `
        : （また、あの ゆめだ）
        : （その人は、塔の はしに 立って、／　南の 丘を 見て いる）`); await g.dir.show(V(-62, height(-62, 84) + 6, 84), { sec: 2.6, fov: 30, ease: 1.8 }); g.dir.show(eye, { sec: .1, fov: 44, keep: 1 }); await g.wait(1.2); await talk(g, W, `
        O: ……おそいな。
        @w 2.6
        O: きょうは、鳴らないのか。
        @w 2`); g.snd.duck(.2, 1); g.sfx('bell', 196); await g.wait(1.0); o.express({ sorrow: .1, fun: .25, blink: .7 }); await g.wait(2.0); await talk(g, W, `
        : （丘から、夕方の 鐘。）
        : （その人の かたが、すこし、さがった）
        @w 1
        O: …………うるさい 鐘だ。
        : （そう 言った 顔が、／　すこしだけ、わらって いる ように 見えた）`); ask(g, '塔の うえの 人は、なぜ、きらいな はずの 鐘を 待って いたのか'); g.snd.duck(.85, 2); await out(g, '#000', 2); pl.lock--; g.dir.end(); }, cut: 1 },
  // ───────── 別れ：鐘は、もう 鳴った
  part: { name: '第五章　いってらっしゃい', recap: '四つの 鐘が そろい、影の 軍は 消えた。石の輪を ひらけるのは、あと 一回。……鐘は、もう 鳴った。', async set(g) { await g.era('war', { tree: TREE.war, field: false, mended: 1, look: EVENING }); g.peace = true; g.noWild = true; await statue(g, { moss: 1 }); at(g, VIEW, TOWN); const p = rel(.9, -1.05), l = await withElsie(g, p.x, p.z); l.faceTo(TOWN); l.yaw = l.tyaw; l.busy = 1; lights(g, 1, .2, { dim: .92 }); g.lockMusic = true; g.fieldMusic = null; g.snd.music('farewell', { v: .55, in: 3 }); },
    async run(g) { const l = g.elsie, pl = g.player, W = { E: l }, F = g.save.flags; g.noSword = true; await chapter(g, '第五章　いってらっしゃい', '王国暦 八〇〇年 秋\n夕方の 鐘が、鳴った あと'); await g.dir.show(townEye, { sec: 2.8, fov: 44 }); await talk(g, W, `
        E: ……明かり、ついてるね。
        E: ヨハンと ロイさん、もう 帰り道かな。
        E微: ナギは、ぜったい お父さんと けんかしながら 帰ってる。
        ? ぜったい そうだね／いびきの ことでね
        E笑: ふふっ。
        @w 1.4
        E: あしたの 夕ごはん、なにに しようかな。にんじん、まだ のこってるし。
        ? スープ？／また、こがすよ
        0> E笑: うん、スープ。……れんしゅう、しなきゃ。
        1> E怒: いいの！ れんしゅう するんだから！
        @w 1.6
        E: 石の輪が ひらくの、あと 一回だね。
        E: わたしね、泣かないって きめたの。けんかも したし、泣くのも いっぱい したから。
        E微: だから、きょうは……ふつうに する。`); l.busy = 0; g.elsie.atkT = 1e9; const rp = V(MP.ring[0], 0, MP.ring[1]), nw = g.noWild; await journey(g, '石の輪まで、いっしょに 歩こう｜鐘が 鳴ったら、帰る 時間', V(rp.x - 3.0, 0, rp.z + 1.6), 1.9, W, [[.14, `
        E: あ。モックに、葉っぱ のってる。……えへへ、とって あげない。`], [.42, `
        E: オルドさんの こと。まだ、ゆるせないの。
        E: ……たぶん、六十年 たっても。`], [.68, `
        E: でも、とめて あげて。やっつけるんじゃ なくて。
        E切: ……とめて、あげて。`]]); g.noWild = nw; l.busy = 1; { const q = V(pl.head.x - 1.4, 0, pl.head.z + .9); l.walkTo(q, { near: .3 }); } await g.wait(.8); for (let i = 0; i < 3; i++) { g.sfx('hand', 1046 + i * 90); pl.buzz('left', .5, 60); await g.wait(.34); } const gp = g.openPortal('ring', '#8fd0ff'); l.stop(); l.faceTo(pl.head); l.look = () => pl.head; await g.wait(1.2); await talk(g, W, `
        E: ……ひらいた。
        E: ねえ。さいごに、ひとつだけ きいて いい？
        E: あなたの おばあちゃんって、どんな 人？
        ? スープを こがす 人／うたが へたな 人／「どこに いても、だよ」が 口ぐせの 人
        E笑: あははっ、なにそれ。……わたし みたい。
        @w 1.6`); g.snd.duck(.15, 1.5); l.express({ o: .15 }); const rb = V(); l.look = () => (vr(g) ? pl.hands.right.wp : rb.copy(pl.head).setY(pl.head.y - .45)); await g.wait(1.0); await g.dir.show(() => l.headPos(V()).add(V(0, -.13, 0)), { sec: 1.4, fov: 26, keep: 1 }); await talk(g, W, `
        : エルシーの 目が、剣の リボンで 止まった。／古い、古い、青い 布。
        : （エルシーの 首の マフラーと、おなじ 色だ。／　……はしの ほつれ方まで、おなじだった）`); g.dir.end(); l.look = () => pl.head; await g.wait(1.4); await talk(g, W, `
        E無: …………。
        E: ……その リボン。いい 色だね。
        ? ばあちゃんに、もらったんだ
        @w 1.2
        E切: ……そっか。
        E切: ……そっかあ。`); g.snd.duck(.85, 2); await g.wait(1); await talk(g, W, `
        E笑: ふふ。なんでも ない！ ……なんでも、ないよ。
        E: ね。手、かして。`); await g.holdHand(l, 'right', async () => { await g.wait(1.6); await g.say(l, 'うん。……この手だ。', { sorrow: .4, fun: .5 }); await g.wait(.8); await g.say(l, ['井戸の そばの 朝も、', '丘の 夕日も、', '台所の においも、'][F.q1 ?? 1] + 'ちゃんと とって おくね。', { fun: .5, sorrow: .3 }); await talk(g, W, `
        E: 誕生日には、せを はかって あげる。まいとし。
        ? ……だれの？
        E笑: ひみつ！`); await g.wait(1); }); await g.wait(.6); await talk(g, W, `
        E: いってらっしゃい。
        ? いってきます
        @w .8
        E: うん。……あのね。
        E: 鐘が 鳴ったら、
        @w 1
        E微: 帰って おいで。`); l.setPose('wave'); g.ui.setGoal('石の輪を くぐろう｜自分の 時代へ、帰る', gp); await g.goto(gp, 1.5); g.ui.setGoal(null); pl.lock++; g.sfx('warp'); await pl.fade(1, 2.2, '#ffffff'); pl.lock--; }, cut: 1 },
  // ───────── 止まった 夕方。だれも にげなかった わけ
  c5: { name: '最終章　おかえり', recap: '六十年の 道で 見た。エルシーは まいにち 鐘を 鳴らし、赤んぼうの あなたを 見つけ、育てた。ばあちゃんは、エルシーだった。', async set(g) { this.P = await frozenHill(g); at(g, ringPos(2.3), VIEW); g.lockMusic = true; g.fieldMusic = null; g.snd.music('still', { v: .6 }); g.noWild = true; },
    async run(g) { const P = this.P, pl = g.player, W = {}; g.noSword = true; await chapter(g, '最終章　おかえり', '王国暦 八六〇年\n時の 止まった、あの 夕方'); await where(g); await talk(g, W, `
        : もどって きた。／手が はなれた、あの 場所に。`); const mid = rel(-3.4, 2.6); await go(g, 'みんなの ところへ 行こう｜あの とき、だれも にげなかった', mid, 3.0); await talk(g, W, `
        : みんな、あの ときの まま、止まって いる。／……だれかを、まんなかに かくす ように、輪に なって。
        : （まんなかに いたのは、自分だ）`); const front = (k, d = 1.45) => { const p = P[k]; return V(p.pos.x + Math.sin(p.yaw) * d, 0, p.pos.z + Math.cos(p.yaw) * d); }, pos = (k) => () => front(k); /* 読む あいだだけ、その人の まわりに 色が もどる */ const color = async (c, on) => { let t = 0; if (on) { U.uWaveC.value.set(c.x, height(c.x, c.z) + 1.1, c.z); U.uGrayIn.value = 0; } await g.until((dt) => { t += dt * (g.fast ? 8 : 1); const k = smooth(0, 1.1, t); U.uWaveR.value = on ? lerp(0, 4.4, k) : lerp(4.4, 0, k); return t > 1.1; }); if (!on) { U.uGrayIn.value = 1; U.uWaveR.value = -10; } }; const see = async (k) => { const f = front(k, 1.5); g.player.lock++; await g.walkIn?.(f); g.player.lock--; g.sfx('sparkle'); await Promise.all([color(P[k].pos, 1), g.dir.show(() => P[k].headPos(V()), { sec: 1.3, fov: 40, ease: .7, keep: 1 })]); }, off = async (k) => { await color(P[k].pos, 0); g.dir.end(); }; await useAll(g, 'みんなの 顔を、よく 見よう', [
        { pos: pos('G'), label: 'ヨハンじいさんの 顔を 見る', dy: 1, r: 1.5, do: async () => { await see('G'); await talk(g, W, `
          : いちばん まえで、つえを かまえて いる。／足が……ふるえた かたちの まま、止まって いる。
          : かぶとの ふちに、紙が はさんで あった。
          手紙: 「旅の 人へ。／おれの 盾は、役に 立ったか。／足は、まだ ふるえとる。　ヨハン」`); await off('G'); } },
        { pos: pos('N'), label: 'ナギじいさんの 顔を 見る', dy: 1, r: 1.5, do: async () => { await see('N'); await talk(g, W, `
          : 影を にらんで、すこし わらって いる。
          : むねの ポケットに、小さな 紙。
          手紙: 「旅人さんへ。おれの ほうが、ずいぶん 年上に なっちまった。／灯台の 火は、六十年、消して ないぞ」`); await off('N'); } },
        { pos: pos('P'), label: 'パン屋さんの 顔を 見る', dy: 1, r: 1.5, do: async () => { await see('P'); await talk(g, W, `
          : まえかけの ポケットから、古い 紙が のぞいて いる。
          手紙: 「二代目へ、三代目へ。いつか、八六〇年の まつりの 日、／十八の 子が 店に 来る。だまって、三日ぶん わたせ」
          手紙: 「あの人は、食べる ひまも なく、走りつづけて くれたんだ」`); await off('P'); } }]); g.snd.music('memory', { v: .55, in: 3 }); await g.wait(1); await talk(g, W, `
        : （三日ぶんの パン。海の きず薬。剣の かまえ方。／　……みんな、旅の したくだった）
        @w 1.4
        : （女の子は、帰って きて いた。／　「帰って こなかった」は、うそだった）
        : （町じゅうが、六十年 つきつづけた、うそだった）
        @w 1.4`); await g.dir.show(townEye, { sec: 3, fov: 44 }); await talk(g, W, `
        : （これは、女の子を しのぶ まつりじゃ ない）
        @w 1
        : （自分を、送りだす ための まつりだったんだ）`); g.snd.music('theme', { v: .6, in: 2 }); solved(g, '影が 来たとき、町の 人は なぜ、だれも にげなかったのか'); solved(g, '町の 人は なぜ、旅人の ことを 紙しばいに 入れなかったのか'); solved(g, 'エルシーは 自分の 時代へ 帰る。なのに、なぜ「帰って こなかった」と つたわって いるのか'); know(g, '鐘まつりは、町じゅうが あなたを 送りだす ための まつりだった'); const B = P.B; await go(g, 'ばあちゃんの ところへ 行こう｜手を のばした まま、待って いる', rel(-.4, 0), .7); await see('B'); await talk(g, W, `
        : ばあちゃんは、手を のばした まま、止まって いる。
        : （もう かた方の 手に、手紙を にぎって いた）
        手紙: 「これを 読む ころ、おまえは もう、／気づいて いるね」
        手紙: 「うそを ついて、ごめんよ。／町の みんなに、わたしが たのんだんだ」
        手紙: 「しって いたら、おまえは 旅に 出られない。／おまえが 来て くれなかったら、／わたしは あの丘で、ひとりだった」
        手紙: 「六十年は、長かったよ。／でも、さみしくは なかった。／一回 鳴らす たび、おまえに 一日、近づいたからね」
        手紙: 「あの人を、とめて おくれ。／やっつけるんじゃ なくてね」
        手紙: 「鐘が 鳴ったら、帰って おいで。／　　　　　　　　　　エルシー」`); const h = await g.grabAt(() => B.handPos('right').clone(), { label: 'ばあちゃんの 手を にぎる', r: .36 }); g.sfx('heart'); await g.wait(1.0); await g.ui.say('', '……まだ、あたたかい。'); g.release(h); await g.ui.choose(['いってきます']); know(g, 'オルドを とめれば、時は また うごきだす'); await out(g, '#0a0f2a', 1.6); }, cut: 1 },
  // ───────── 塔の うえ：さめない スープ。敵が、勝つ
  final: { name: 'さめない スープ', recap: '黒い 塔の いちばん 上。千年、時を 止めようと してきた オルドが、そこに いる。', async set(g) { await frozenHill(g); U.uGray.value = .62; U.uGrayIn.value = .62; const y = topY(); at(g, V(6, y, -256.5), V(6, 0, -272)); g.world.sky.u.uClock.value = .9; g.lockMusic = true; g.snd.music(null); topLight(g); this.t = table(g, y); this.o = await g.person('ordo', 6, -273.0, { name: 'オルド', y, yaw: 0, look: false, pose: 'idle' }); this.o.free = 1; this.o.stay = 1; this.o.express({ sorrow: .5 }); },
    async run(g) { const pl = g.player, y = topY(), tb = this.t, o = this.o, W = { O: o }; g.noWild = true; g.peace = true; g.noSword = true; pl.bound = { x: 6, z: -268, r: 15.4 }; pl.noJump = false; await g.wait(.8); await go(g, 'テーブルの ところへ 行こう｜塔の いちばん 上に、食卓が ある', V(6, y, -269.3), 1.1); await g.dir.show(V(6, y + 1.06, -271.4), { sec: 2.8, fov: 27 }); await talk(g, W, `
        : テーブルに、スープが 二つ。／湯気が、のぼる とちゅうで 止まって いる。
        O: ……すわりなさい、と 言いたいが。
        O: その 席は、あの子の 席でね。
        O: 千年、まいにち ならべて いる。いつまでも さめない、スープだ。
        ? のまないの？／だれが のむの？
        O切: …………。
        O: のむ 人が、いないんだ。
        @w 1.6
        O: 花畑が、消えた。……きみか。
        ? ミアは、「あしたへ 行きたい」って
        O無: …………。
        @w 1.2
        ? 「きのうは、もう いいよ」って
        O怒: ……だまれ。
        O怒: あの子の ことばを、あの子で ない 者が、言うな。
        @w 1.2
        O切: わるい ことだと、わかって いる。はじめから、わかって いた。
        O: 世界と、あの子。わたしは、あの子を えらんだ。なんど やりなおしても、そうする。
        O怒: 止めよう。……こんどは、ぜんぶだ。`); g.peace = false; g.noSword = false; g.save.flags.armed = true; g.sfx('roar'); g.fx.burst(V(o.pos.x, y + 1, o.pos.z), 60, { c: ['#ffcf7a', '#6a5ac0', '#2a1a4a'], sp: 4, s0: .5, life: 1 }); g.dismiss(o); const m = await g.spawn('toki', 6, -274, { hits: 84, pow: .2, sight: 99, leash: 99, y, bound: { x: 6, z: -268, r: 13 } }); m.free = 1; g.boss = m; g.snd.music('final', { in: .1, v: .95 }); m.script = toki({ stop: .34 }); g.ui.setGoal('オルドを とめよう｜「やっつけるんじゃ なくて、とめて あげて」'); if (g.fast) m.hp = 1; await g.until(() => m.stopped || !m.alive); g.ui.setGoal(null); g.boss = null;
      // ── 時が、ぜんぶ 止まる。負け
      pl.lock++; for (const q of g.orbs) g.stage.scene.remove(q.m); g.orbs = []; g.peace = true; const mp = m.pos.clone(); g.sfx('stop'); g.snd.music(null, { out: .2 }); { let t = 0; await g.until((dt) => { t += dt * (g.fast ? 10 : 1); U.uGray.value = U.uGrayIn.value = lerp(.62, 1, clamp(t / .5)); return t > .5; }); } g.fx.still = .99; g.world.sky.u.uClock.value = 1; m.alive = false; g.fx.list.splice(0); m.remove?.(); g.mons = g.mons.filter((q) => q !== m); await g.wait(1.4); await talk(g, W, `
        : ……からだが、うごかない。`); g.sfx('crack'); pl.bell.visible = false; await g.wait(.8); await talk(g, W, `
        : （手くびの 鈴が、われた。／　……光が、きえて いく）
        : （声も、出ない。まばたきも、できない）`); await g.wait(1.6); const O = W.O = await g.person('ordo', mp.x, mp.z, { name: 'オルド', y, look: false, emo: { sorrow: .3 } }); O.free = 1; O.stay = 1; O.noTurn = 1; g.dir.who = O; await talk(g, W, `
        O: ……止まった。
        O: 止まったぞ、ミア。……こんどこそ、ぜんぶだ。`); await pl.fade(1, 1.2, '#0a0c16'); const sit = V(6, y, -272.9); O.basePose = 'idle'; O.pos.set(sit.x, y, -272.55); O.faceTo(V(6, 0, -270)); O.noGround = 1; O.basePose = 'sit'; O.setPose('sit').express({ fun: .5, sorrow: .3 }); const M = await ghost(g, 'mia', 6, -270.25, { y, yaw: Math.PI, op: .8, pose: 'sit' }); M.noGround = 1; M.express({ joy: .7 }); M.look = () => O.headPos(V()); M.free = 1; M.keepV = .95; g.until((dt) => { M.keepV += ((M.frozen ? 0 : .95) - M.keepV) * Math.min(1, dt * 1.1); return !M.root.parent; }); g.player.bound = null; at(g, V(7.95, y, -269.5), V(6, 0, -271.7)); pl.lock = 1; await g.wait(.6); await pl.fade(0, 1.6); g.sfx('sparkle'); await g.wait(1.0); await talk(g, W, `
        O微: さあ、ミア。ごはんに しよう。`); M.setPose('up'); await g.wait(.75); M.frozen = 1; g.sfx('stop'); await g.wait(1.8); await talk(g, W, `
        O微: スープが、できたよ。
        @w 2.4
        O: …………ミア？
        @w 1.6
        : （金いろの ミアが、灰いろに なって いく。／　手を あげかけた まま、うごかない）
        O: 「わあい」と、言って おくれ。いつもの ように。
        O: 「また あしたね」と……。
        @w 2.2
        O無: …………そうか。
        O悲: おまえも、止まったのか。`); await g.wait(2.0); O.look = () => V(6, y + 1.5, -200); await talk(g, W, `
        O: ……しずかだ。
        O: わたしは、これが ほしかった はずだ。
        @w 2.6
        O: もう すぐ、夕方だな。
        O: 夕方に なると……鳴るんだ。あの、うるさい 鐘が。
        @w 3.4
        O無: …………。
        @w 2.4
        O: 鳴らない、のか。
        @w 1.6
        O悲: ……ああ。わたしが、止めた。
        @w 2.4
        O泣: まいにち、待って いたのに。`); solved(g, '塔の うえの 人は、なぜ、きらいな はずの 鐘を 待って いたのか'); await g.wait(1.4); O.look = null; const cp = V(6.40, y + .865, -271.66), c1 = toy('#c8473e'), c2 = toy('#3f6fb4'); c1.position.copy(cp); c2.position.set(6.34, y + .865, -271.30); c1.rotation.y = 1.0; c2.rotation.y = 1.25; g.stage.scene.add(c1, c2); g.thing({ m: c1, r: 0, pos: () => cp }); g.thing({ m: c2, r: 0, pos: () => cp }); await talk(g, W, `
        : （あなたの かばんから、小さな 時計が 二つ、／　ころがりでて いた）
        O驚: ……チク。タク。
        O: 五つの 誕生日に、つくって やった……。
        O: …………うらに、なにか 書いて ある。
        @w 1.2
        O: わたしの 字の、下に。……あの子の、字だ。`); await g.wait(1); g.dir.show(cp, { sec: 2.4, fov: 26, keep: 1 }); await g.wait(1.6); await talk(g, W, `
        手紙: 「おとうさんへ。／はやく、あしたに なあれ」`); g.dir.end(); await g.wait(3.0); O.express({ sorrow: 1, blink: .6 }); await talk(g, W, `
        O泣: …………。
        O泣: ねる まえに、いつも、言って いたな。
        O泣: わたしは……きいて いなかった。時計ばかり、見て いた。
        @w 2.4
        O: ……そうか。
        O微: おまえは、ずっと、あしたに 行きたかったのか。`); await g.wait(1.8); await talk(g, W, `
        : オルドは、小さな 時計の、ねじを まいた。`); O.setPose('sit'); for (let i = 0; i < 5; i++) { g.sfx('gear'); c1.rotation.y += .02; await g.wait(.42); } g.dir.show(cp, { sec: 1.2, fov: 30, ease: .8 }); await talk(g, W, `
        O微: ……いいよ、ミア。
        @w 1
        O泣: 行こう。……あしたに。`); await g.wait(1.6);
      // ── 時が、うごく：小さな 時計から
      for (let i = 0; i < 6; i++) { g.sfx('clock', i % 2); (i % 2 ? c2 : c1).tick(); await g.wait(.52); } U.uWaveC.value.copy(cp); U.uGrayIn.value = 0; U.uWaveR.value = .2; { let t = 0; const cl = g.until((dt) => { t += dt; if (Math.floor(t * 1.9) !== this.ck) { this.ck = Math.floor(t * 1.9); if (t < 14) g.sfx('clock', this.ck % 2); (this.ck % 2 ? c2 : c1).tick(); } return t > 14; }); void cl; let q = 0; await g.until((dt) => { q += dt * (g.fast ? 10 : 1); U.uWaveR.value = .2 + 5.2 * smooth(0, 4, q); U.uWaveCol.value.set(1, .82, .45).multiplyScalar(.35 * (1 - q / 5)); tb.flow = smooth(1, 4, q); return q > 4.6; }); } g.fx.still = 0; await talk(g, W, `
        : スープの 湯気が、ゆれた。`); M.frozen = 0; M.setPose('sit'); await g.wait(1.2); O.look = () => V(6, y + 3, -200); g.sfx('bell', 294); await g.wait(1.0); await talk(g, W, `
        O驚: ……！ 鐘だ。
        : 海から、昼の鐘。`); g.sfx('bell', 220); await g.wait(.9); await g.ui.say('', '山から、夜の鐘。\n森から、朝の鐘。'); g.sfx('bell', 330); await g.wait(1.0); g.sfx('bell', 196); await g.ui.say('', 'そして、丘から。\n夕方の 鐘が、いくつも、いくつも……。'); await g.wait(.5); let n = 1, t = 0, nx = 0; const bp = V(MP.bell[0], 40, MP.bell[1]), D = Math.hypot(bp.x - 6, bp.z + 268); void D; g.snd.music('theme', { v: 1, in: 1.2 }); g.ui.note('塔が せきとめて いた、六十年ぶんの 鐘の 音', 5); await g.until((dt) => { t += dt * (g.fast ? 8 : 1); const k = clamp(t / 8.6); U.uWaveR.value = 5.4 + 760 * k * k; U.uWaveCol.value.set(1, .82, .45).multiplyScalar(.9 * (1 - k)); g.world.sky.u.uClock.value = 1 - clamp(k * 1.3); if (t > nx) { nx = t + lerp(.75, .10, Math.min(1, k * 1.3)); if (!g.fast) g.snd.c && g.snd.bell([196, 220, 247, 294, 330, 392][Math.random() * 6 | 0], .20, 3); pl.buzz('left', .4 + k * .5, 40); pl.buzz('right', .4 + k * .5, 40); } n = Math.round(1 + 21914 * k ** 2.4); if (Math.floor(t * 14) !== this.cn) { this.cn = Math.floor(t * 14); g.ui.label(`${n.toLocaleString()} 回`); } return t >= 9; }); g.ui.label(''); U.uGray.value = U.uGrayIn.value = 0; U.uWaveR.value = -10; U.uWaveCol.value.set(0, 0, 0); g.freeze(false); await talk(g, W, `
        : エルシーが 鳴らしつづけた、／二万一千九百十五回の、夕方の 鐘。`); O.look = () => M.headPos(V()); M.basePose = 'sit'; M.setPose('wave'); await g.wait(1.8); await talk(g, W, `
        : 金いろの ミアが、手を ふって いる。／……声は、しない。
        O泣: ああ。
        O微: ……また、あした。`); M.k = 0; g.sfx('sparkle'); await g.wait(2.6); solved(g, 'お父さんは、もう 帰って こないのか'); know(g, '時を 止めた オルドが、ミアの「はやく あしたに なあれ」を 読み、自分の 手で 時を うごかした'); pl.lock--; await out(g, '#fff6e0', 2); }, cut: 1 },
  // ───────── さめて いく スープ
  mia: { name: 'また あした', recap: '時を うごかしたのは、止めた 本人だった。千年ぶりに、スープが さめて いく。', async set(g) { await g.era('now', { tree: TREE.bloom, field: false, look: EVENING }); const y = topY(); at(g, V(7.3, y, -269.2), V(6, 0, -272)); g.world.sky.u.uClock.value = 0; WIN.value = 1; townGlow(g, LAMPS_NOW, .1); g.lockMusic = true; g.peace = true; g.noSword = true; g.noWild = true; g.player.bound = { x: 6, z: -268, r: 15.4 }; g.player.bell.visible = false; this.t = table(g, y, { flow: 1 }); this.o = await g.person('ordo', 6, -272.55, { name: 'オルド', y, yaw: 0, look: false, pose: 'sit' }); this.o.noGround = 1; this.o.stay = 1; this.o.noTurn = 1; elsieAge(this.o, .35); this.o.express({ sorrow: .4, fun: .3 }); topLight(g, 1.9); g.snd.music('mia', { v: .6, in: 3 }); },
    async run(g) { const o = this.o, W = { O: o }, y = topY(), pl = g.player; await g.wait(1.6); g.sfx('sip'); await g.wait(1.2); await talk(g, W, `
        O: ……さめて いく。
        O微: 千年ぶりに、スープが さめて いく。
        @w 1.4
        O: …………うまいな。
        O微: すこし、塩が たりんが。
        @w 1.6
        ? （ミアの 貝がらを、わたす）`); { const q = shell(1.6), sp = V(6.0, y + 1.0, -271.4); q.position.copy(sp); g.stage.scene.add(q); g.thing({ m: q, r: 0, pos: () => sp }); g.sfx('wind'); await g.wait(1.2); g.snd.music('sea', { v: .3, in: 1 }); await g.ui.say('貝がら', '「おとうさーん！ きこえますかー！」'); o.express({ o: .7, sorrow: .6 }); await g.wait(.8); await g.ui.say('貝がら', '「うみ、とっても おっきいよ！」'); await g.wait(1.0); await g.ui.say('貝がら', '「……おとうさん。また あしたね」'); await g.wait(2.0); } await talk(g, W, `
        O泣: …………この 声だ。
        O泣: わすれて いた。千年、つくりなおして……ほんとうの 声を、わすれて いた。
        @w 2`); g.snd.music('mia', { v: .6, in: 2 }); await talk(g, W, `
        ? 鐘守の 子は、「ゆるせない」って
        @w 1
        O: ……そうか。
        O: それで いい。ゆるさなくて、いい。
        O: わたしも、わたしを、ゆるさない。
        ? 「でも、とめて あげて」って
        O無: …………。
        @w 1.6
        : （オルドの 髪に、白い ものが まじって いる。／　千年ぶりに、年を とりはじめたのだ）
        @w 1
        ? こっちに 来て。見せたい ものが ある
        O: …………？`); o.noGround = 0; o.basePose = 'idle'; o.setPose('idle'); o.pos.set(7.2, y, -272.0); o.stay = 0; o.walkTo(V(3.9, y, -254.2), { speed: 1.7 }).then(() => o.faceTo(V(MP.tree[0], 0, MP.tree[1]))); await go(g, '塔の はしへ 行こう｜オルドに、花を 見せて あげたい', V(2.5, y, -255.8), 1.2); { const q = V(3.6, y, -253.5); if (Math.hypot(o.pos.x - q.x, o.pos.z - q.z) > 2.2) { o.stop(); o.pos.set(q.x, y, q.z); } o.faceTo(V(MP.tree[0], 0, MP.tree[1])); o.stay = 1; o.look = () => V(MP.tree[0], y - 20, MP.tree[1]); } const tr = V(MP.tree[0], height(...MP.tree) + 8, MP.tree[1]); g.snd.music('ending', { v: .55, in: 3 }); await g.dir.show(tr, { sec: 2.2, fov: 58, ease: 1.6 }); await g.dir.show(tr, { sec: 3.6, fov: 14, ease: 2.6, keep: 1 }); await talk(g, W, `
        : 遠い 丘で、木が、空いっぱいに、／花を さかせて いる。
        @w 1.2`); g.dir.end(); await talk(g, W, `
        O驚: ……ミアの、種だ。
        O泣: 「おとうさんと、花を 見る」。……三つめ、だったな。
        O切: 千年も、待たせて しまった。
        @w 1.6
`); o.look = () => g.player.head; o.faceTo(g.player.head); await g.wait(.8); await talk(g, W, `
        O: 時の石だ。もう、いらない。……人形に、かえして やって くれ。
        O: あの子の ことだ。いまも、うごかずに いるのだろう。`); await item(g, '「時の石」を うけとった'); await talk(g, W, `
        O: わたしは、もう すこし ここで、花を 見て いく。
        O微: きみは、帰りなさい。……鐘が、鳴ったのだろう？
        ? うん。帰る`); o.look = () => V(MP.tree[0], y - 20, MP.tree[1]); await g.wait(1.6); g.player.bound = null; await out(g, '#fff6e0', 2); }, cut: 1 },
  // ───────── 「──で」
  home: { name: 'おかえり', recap: '時は また うごきだした。あとは、帰るだけ。', async set(g) { await g.era('now', { tree: TREE.bloom, field: false, look: EVENING }); g.lockMusic = true; g.peace = true; g.noWild = true; WIN.value = 1; g.glow = townGlow(g, LAMPS_NOW, .1); await statue(g); this.P = await hillFolk(g); { const q = rel(-4.6, -2.2); this.S = await g.person('merchant', q.x, q.z, { name: '紙しばい屋さん', to: VIEW }); } for (const [k, p] of Object.entries(this.P)) if (k !== 'B') { p.basePose = 'idle'; p.setPose('idle').express({ sorrow: .2, o: .2 }); p.faceTo(TOWN); } petals(g, 26); skyLanterns(g, V(-88, 0, 113), 40, 26); g.player.bell.visible = false; at(g, ringPos(2.3), VIEW); g.snd.music(null, { out: 1 }); g.fieldMusic = null; },
    async run(g) { const P = this.P, B = P.B, W = { ...P }, pl = g.player; g.noSword = true; await g.wait(.8); await talk(g, W, `
        : 風の 音が する。／草の におい。人の 声。
        : ……夕方だ。あの日の、つづきだ。`); await go(g, '見はらしへ 帰ろう｜鐘が 鳴ったら、帰る', rel(-2.6, 3.4), 2.6); await talk(g, W, `
        P: 影が……消えた？
        W: 見て！ 町が、もえて ない。明かりが、ついてる！
        A驚: ……あ。`); g.dir.emote(P.A, '！', 1.6); for (const p of [P.A, P.K, P.G, P.N, P.P, P.W, P.M]) { p.faceTo(pl.head); p.look = () => pl.head; } await talk(g, W, `
        A泣: 鐘の 人だ。……帰って きた！
        : （だれも、さわがなかった。／　みんな、だまって、道を あけた）`); const side = { G: [2.6, 2.6], N: [1.4, 3.4], P: [-1.0, 3.6], W: [2.6, -2.9], M: [-.4, -3.6], A: [.8, -3.0], K: [2.0, -3.9] }; for (const k in side) { const q = rel(...side[k]); P[k].walkTo(q, { speed: 2.4 }).then(() => P[k].faceTo(VIEW)); } await g.wait(1.4); await go(g, 'ばあちゃんの ところへ 行こう｜手を のばした まま、待って いる', VIEW, 1.0); B.blinkHold = 1; B.express({ blink: 1, sorrow: .3 }); await g.dir.show(() => B.headPos(V()), { sec: 1.4, fov: 40 }); await talk(g, W, `
        : ばあちゃんは、手を のばした まま、／目を、ぎゅっと つぶって いる。`); const h = await g.grabAt(() => B.handPos('right').clone(), { label: '手を にぎる', r: .36 }); g.sfx('heart'); pl.buzz(h, .4, 120); await g.wait(1.6); B.express({ sorrow: .5, fun: .4 }); B.look = () => pl.head; await g.wait(1.8); await talk(g, W, `
        B: …………おいで。`); await g.wait(1.6); await g.ui.choose(['ただいま']); g.snd.music('ending', { v: .9, in: 1.5 }); B.express({ sorrow: .7, joy: .4 }); await g.dir.show(() => B.headPos(V()), { sec: .9, fov: 27, ease: 2.2, keep: 1 }); await talk(g, W, `
        B泣: ……おかえり。`); await g.wait(1.8); g.dir.end(); g.release(h); await g.holdHand(B, 'right', async () => { await g.wait(1.4); await talk(g, W, `
        B微: 六十年と……ほんの、すこしだ。
        B泣: うん。……この手だ。ちっとも、かわらないねえ。
        B笑: わたしは、こんなに しわしわに なったのにねえ。
        @w 1
        ? ……エルシー`); B.express({ o: .5, sorrow: .6 }); await g.wait(2.0); await talk(g, W, `
        B泣: …………。
        B泣: その 名前で よばれるのは……六十年ぶりだよ。`); await g.wait(1.6); }); g.sfx('cheer'); for (const k of ['A', 'K', 'P', 'W', 'M']) P[k].setPose('up').express({ joy: 1 }); await talk(g, W, `
        A笑: おかえりー！！
        P笑: 帰って きたぞーっ！！`); for (const k of ['A', 'K', 'P', 'W', 'M']) P[k].setPose('idle'); P.G.stay = 0; await talk(g, W, `
        G: ……やれやれ。もう、足が 限界じゃ。
        G微: 旅の 人。わしの 盾は、役に 立ったかの。
        ? うん。なんども
        G泣: ……そうか。そうか。`); P.N.stay = 0; await talk(g, W, `
        N笑: ひさしぶりだな、旅人さん！ おれの ほうが、ずいぶん 年上に なっちまった！
        N: まったく、まいった。おまえが 赤んぼうの ときから、言いたくて 言いたくて。
        P笑: うちなんか、三代 がまんしたんだぞ！`); P.K.stay = 0; P.K.walkTo(rel(.9, -1.3), { speed: 3 }); await g.wait(1.0); await talk(g, W, `
        K: ねえ、ねえ。……紙しばいの 女の子は？ 帰って きたの？
        @w .8
        A微: うん。
        A笑: ほら。……そこに、いるよ。`); await g.dir.show(() => B.headPos(V()), { sec: 2.4, fov: 36 }); const S = W.S = this.S; S.stay = 0; await talk(g, W, `
        S: ごめんよ、ちょっと 通して おくれ。
        S切: じいさんの 代から、しまって あったんだ。……さいごの、一まい。
        S: やっと。やっと、出せる。`); { const y = S.pos.y + 1.12, p = V(S.pos.x + Math.sin(S.yaw) * .42, y, S.pos.z + Math.cos(S.yaw) * .42), Q = picture(g, 6, p, S.yaw, .92); S.stay = S.noStep = 1; S.setPose('cradle'); g.sfx('page'); await g.dir.show(p, { sec: 2.6, fov: 34, ease: 1.8, keep: 1 }); g.dir.show(V(p.x, p.y - .17, p.z), { sec: .1, fov: 37, keep: 1 }); await g.wait(.6); await talk(g, W, `
        紙しばい: 六十年と、すこし たった、ある 夕方。
        紙しばい: 女の子は、帰って きました。
        @w 1
        紙しばい: ひとりじゃ、ありませんでした。
        @w 2`); Q.to = 0; g.dir.end(); S.setPose('idle'); } solved(g, 'エルシーの こがした スープは、なぜ、ばあちゃんの スープと おなじ 味なのか'); know(g, '紙しばいの 女の子は、帰って きて いた。ばあちゃんは、エルシーだった'); g.save.flags.truth = 1; await talk(g, W, `
        B笑: さあ、帰ろう。スープが できてるよ。
        B: ……そのまえに。ひとつ、おこして やって おくれ。
        B微: 花が、さいたからね。`); }, },
  bloom: { name: 'みーつけた', recap: '「ただいま」が 言えた。丘の 木に、はじめて 花が さいた。木の 下で、モックが まって いる。', async set(g) { await g.era('now', { tree: TREE.bloom, field: false, look: EVENING }); g.lockMusic = true; g.peace = true; WIN.value = 1; townGlow(g, LAMPS_NOW, .1); petals(g); g.player.bell.visible = false; at(g, VIEW, treeP); const p = rel(-1.2, 1.2); await g.person('baba', p.x, p.z, { name: BABA, old: 1, to: treeP, emo: { fun: .7 } }); await statue(g, { name: 'モック' }); },
    async run(g) { const k = g.people.find((p) => p.gid === 'moku'), b = g.people.find((p) => p.gid === 'baba'), W = { K: k, B: b }; g.noWild = true; g.noSword = true; k.name = 'モック'; b.stay = 0; b.held = null; b.basePose = 'idle'; b.setPose('idle'); b.busy = 1; b.walkTo(V(k.pos.x + 1.5, 0, k.pos.z + 1.3), { speed: 1.6 }); await go(g, '木の 下の、石の 人形の そばへ', k.pos, 1.9); g.snd.music('moku', { v: .55, in: 2 }); await use(g, () => k.pos, '時の石を、むねの 窓に いれる', { goal: 'モックの むねに、時の石を いれよう｜「見つけて あげて」と、ミアに たのまれた', r: 2.4 }); g.sfx('sparkle'); g.fx.burst(V(k.pos.x, k.pos.y + .65, k.pos.z), 30, { k: 2, c: ['#8fd8ff', '#fff'], sp: 1.4, s0: .08, life: 1 }); k.wake(.3); await g.wait(.8); await windKey(g, k); k.wake(.8); await g.wait(1); await talk(g, W, `
        K: …………。
        K: ……モウ、イイヨ？
        @w 1`); await g.ui.choose(['「モック、みーつけた！」']); k.wake(1); k.look = () => g.player.head; k.faceTo(g.player.head); await g.wait(1); await talk(g, W, `
        K: ……ミツカリ、マシタ。
        K: モック、マケ デス。
        @w 1
        ? ミアに、たのまれたんだ
        K: ミアニ。……アエ マシタカ。
        ? 「また、あした」って、手を ふってた
        @w 1.2
        K: ……ソウ、デスカ。
        K: ソレハ、トテモ……トテモ、ヨカッタ デス。`); k.look = () => V(MP.tree[0], k.pos.y + 7, MP.tree[1]); k.basePose = 'idle'; k.setPose('idle'); await g.wait(1.4); await talk(g, W, `
        K: コレガ、ミアノ 花。
        @w 1.2
        K: アシタノ、色。
        K: ……ミアノ 言ッタ トオリ デシタ。
        @w 1.4`); b.stop(); b.faceTo(k.pos); k.look = () => b.headPos(V()); await talk(g, W, `
        K: ……エルシー。
        K: シワ、フエ マシタ。
        B笑: うるさいねえ！ あんたは、コケだらけじゃ ないか！
        @w 1
        B泣: ……おはよう、モック。`); k.look = () => g.player.head; solved(g, '丘の 石の 人形を「見つける ひと」とは、だれか'); know(g, '千年の かくれんぼは おわった。モックは、ミアの 花を 見た'); g.save.flags.moku2 = 1; await talk(g, W, `
        K: 旅ノ 人。スープノ ニオイガ シマス。
        @w .8
        K: ……キョウハ、コゲテ イマセン。
        B照: おや。……はなの いい 人形だねえ。
        ? 帰ろう。いっしょに
        K: ハイ。モックモ、「タダイマ」ヲ 言ッテ ミタイ デス。`); await out(g, '#fff', 1.6); }, cut: 1 },
  // ───────── 玄関の 石に おいた、一杯。そして、つぎの 夕方の 鐘
  end: { name: 'あしたの 鐘', recap: '六十年ぶんの お礼の 手紙を、みんなに とどけた。その日の 夕方。', async set(g) { await g.era('now', { tree: TREE.bloom, field: false, fest: false, look: EVENING }); g.peace = true; g.noSword = true; g.noWild = true; g.lockMusic = true; g.player.bell.visible = false; g.snd.music('home', { v: .55 }); g.fieldMusic = null; at(g, local(HOME, 1.6, 8.4), local(HOME, 0, 4)); const h = local(HOME, -.5, 4.9); this.b = await g.person('baba', h.x, h.z, { name: BABA, old: 1, to: local(HOME, 0, 4.15) }); this.b.stay = 1; const kp = local(HOME, 2.6, 6.0); this.k = pal(g, await g.moku(kp.x, kp.z, { moss: 2, lit: 1, name: 'モック', to: local(HOME, 0, 4) })); this.k.busy = 1; const st = local(HOME, .15, 4.15), y = height(HOME.x, HOME.z) + .13; this.bw = bowlMesh(1.35); this.bw.position.set(st.x, y, st.z); this.bw.visible = false; g.stage.scene.add(this.bw); g.thing({ m: this.bw, r: 0, pos: () => st }); petals(g, 14); },
    async run(g) { const b = this.b, k = this.k, bp = V(MP.bell[0], 0, MP.bell[1]), pl = g.player, W = { B: b, K: k }, st = this.bw.position.clone(); await go(g, 'ばあちゃんの ところへ 行こう', b.pos, 2.4); await g.wait(.6); b.basePose = 'kneel'; b.setPose('kneel'); await g.wait(1.0); this.bw.visible = true; g.sfx('plant'); await g.dir.show(st, { sec: 1.8, fov: 34 }); b.basePose = 'idle'; b.setPose('idle'); await talk(g, W, `
        : ばあちゃんが、玄関の 石の 上に、／スープを ひとつ、おいた。
        ? だれの ぶん？
        B: ……さあね。
        @w 1
        B: 町の 時計を なおしに 来てる 人が、いるだろう。
        B: 朝から、なにも 食べて ないらしくてね。
        @w 1.6
        ? ……ゆるしたの？
        B: ゆるした わけじゃ ないよ。
        B切: 六十年、かんがえたけどね。……ゆるせないものは、ゆるせない。
        @w 2
        B: でも、はらが へってる 人には、スープを 出すんだ。
        B微: ……お父さんが、そう して いたからね。`); await g.wait(1.4); await talk(g, W, `
        B笑: さ。鐘の 時間だよ。`); g.snd.music('ending', { v: .8, in: 3 }); await out(g, '#3a2430', 1.6); g.dismiss(k); const p0 = Bpos(-.9, .8); b.pos.set(p0.x, height(p0.x, p0.z), p0.z); b.faceTo(bp); b.yaw = b.tyaw; this.k = W.K = await g.moku(-55.0, 92.4, { moss: 2, lit: 1, name: 'モック', to: bp }); at(g, V(-64.6, 0, 90.6), bp); pl.lock = 0; await pl.fade(0, 1.6); await talk(g, W, `
        B: これで、二万一千九百十六回めだ。`); await talk(g, W, g.save.flags.lie ? `
        B微: ……お城の 夜に、言って くれただろう。「つづけられるよ」って。
        B笑: ほんとに、つづけられたよ。` : `
        B: ……お城の 夜。「つづけられるかな」って きいたら、おまえ、だまってたね。
        B笑: ふふ。つづけられたよ、ちゃんと。`); await go(g, 'ばあちゃんと いっしょに、鐘を 鳴らそう｜きょうは おしまい。帰って おいで', bp, 1.7); b.setPose('rope'); await g.pullRope(1); for (const f of [294, 220, 330]) { await g.wait(.9); g.sfx('bell', f); } b.setPose('idle'); b.look = () => pl.head; b.faceTo(pl.head); lights(g, 1, 8); await g.wait(2.2); await talk(g, W, `
        B笑: いい 音だ。……すこし、すわろうか。`); const bn = V(-66.83, 0, 97.08), fw = Math.atan2(TOWN.x - bn.x, TOWN.z - bn.z), seat = (r) => V(bn.x - Math.cos(fw) * r, 0, bn.z + Math.sin(fw) * r), be = seat(-.34), me = seat(.36); await go(g, '見はらしの ベンチへ 行こう｜六十年まえに、ばあちゃんが つくった ベンチ', V(me.x + Math.sin(fw) * .7, 0, me.z + Math.cos(fw) * .7), 1.7); await pl.fade(1, .8, '#1a1020'); b.stop(); b.busy = 1; b.noGround = 1; { const y = height(bn.x, bn.z); b.pos.set(be.x + Math.sin(fw) * .06, y, be.z + Math.cos(fw) * .06); b.root.position.copy(b.pos); } b.tyaw = b.yaw = fw; b.basePose = 'sit'; b.setPose('sit'); b.look = null; b.stay = b.noTurn = 1; { const q = seat(-1.75); this.k.pos.set(q.x, height(q.x, q.z), q.z); this.k.yaw = this.k.tyaw = fw; this.k.busy = 1; this.k.look = () => V(TOWN.x, 60, TOWN.z); } pl.lock++; at(g, me, TOWN); if (!vr(g)) pl.eye = 1.12; skyLanterns(g, V(-96, 0, 120), 46, 30); g.glow = townGlow(g, LAMPS_NOW, .1); lights(g, 1, 3, { dim: .74 }); await pl.fade(0, 1.4); await g.wait(1.6); b.look = () => pl.head; await talk(g, W, `
        B: ごらん。いちばん星だ。
        B: ミアちゃんと 数えた 夜、九十九まで だったねえ。
        B微: ……百こめを、いっしょに 見つけようか。`); g.ui.setGoal('百こめの 星を 見つけよう'); await stars(g, Math.atan2(-(TOWN.x - me.x), -(TOWN.z - me.z)), [[4, 26]]); g.ui.setGoal(null); await talk(g, W, `
        B笑: 百！
        K: ヒャク。……カゾエ マシタ。
        @w 1.6
        B: ねえ。……あの日の つづきを、聞かせて おくれ。`); await g.wait(1.4); b.look = () => V(TOWN.x, 40, TOWN.z); g.dir.show(townEye, { sec: 1, fov: 52, ease: 3, keep: 1 }); await g.wait(2.6); const Cr = [['トキノネ', '時の鐘と、帰り道の歌'], ['あなたと、エルシー', '六十年と、ほんの すこしの 物語'], ['ナギと 父　ヨハンと ロイ', 'オルドと ミア　そして、モック'], ['鐘の町の みなさん', '六十年の、やさしい うそ'], ['世界の 素材', 'Poly Haven（CC0）'], ['人物', 'VRoid CC0 モデルを 改変'], ['つくった 場所', 'lab の 実験室']]; for (const [x, y] of Cr) { await g.ui.banner(x, y, 4.4); await g.wait(.7); } g.save.flags.clear = 1; g.store(); await pl.fade(1, 2, '#0a0c1e'); g.dir.end(); pl.eye = 1.58; pl.lock = 1; await g.wait(1); await g.era('now', { tree: TREE.bloom, field: false, fest: false, look: MORN }); g.peace = g.noWild = g.noSword = g.lockMusic = true; this.bw = bowlMesh(1.35); this.bw.position.copy(st); g.stage.scene.add(this.bw); g.thing({ m: this.bw, r: 0, pos: () => st });
      // ── さいごに：朝の 玄関
      at(g, local(HOME, .9, 6.0), local(HOME, 0, 4.1)); pl.pitch = -.5; pl.lock = 1; await pl.fade(0, 2.4); this.bw.soup.visible = false; { const G = new T.Group(), m = new T.MeshLambertMaterial({ color: '#d8a440', emissive: '#3a2206' }), c = new T.Mesh(new T.TorusGeometry(.036, .011, 6, 22).rotateX(Math.PI / 2), m); G.add(c); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = new T.Mesh(new T.BoxGeometry(.012, .016, .012), m); q.position.set(Math.cos(a) * .046, 0, Math.sin(a) * .046); q.rotation.y = -a; G.add(q); } for (let i = 0; i < 3; i++) { const q = new T.Mesh(new T.BoxGeometry(.066, .010, .007), m); q.rotation.y = i * Math.PI / 3; G.add(q); } G.position.set(st.x + .02, st.y + .062, st.z + .02); G.scale.setScalar(1.35); G.rotation.set(.16, .4, .10); g.stage.scene.add(G); g.thing({ m: G, r: 0, pos: () => st }); } await g.dir.show(st, { sec: 1.6, fov: 34, keep: 1 }); g.sfx('sparkle'); await talk(g, {}, `
        : 玄関の 石の 上の、おわんは、からっぽだった。
        : きれいに あらって あって、／小さな 歯車が ひとつ、そえて ある。
        @w 1.4`); g.dir.end(); await g.ui.banner('また、あした。', 'おわり', 5); await pl.fade(1, 2.4, '#000'); }, cut: 1 },
};
