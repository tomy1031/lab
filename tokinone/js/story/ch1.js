// 第一章：六十年まえ。知らない 丘／火事の 村／鐘守の 小屋／橋／地下牢／止まった 父／夜／鐘の 帰り道
import { MP, HOME, C0, cas, local, height, V, clamp, T, U, L, TREE, NIGHT, ask, at, chapter, diary, field, fight, flag, go, item, know, meet, out, people, propMesh, solved, talk, use, useAll, vr, withElsie, humOff, campfire, quiet } from './lib.js'; import { picture } from './kami.js'; import { braziers, fixBridge, lever, stars, stir } from './gim.js'; import { shogun } from './bosses.js'; import { shop } from './folk.js'; import { mail } from './mail.js'; import { VIEW, TOWN, townEye, EVENING, HUTP, lights, fires, bellCart, bellFrame, drive, progress, pull, voice } from './stage.js'; import { rel } from './ch0.js'; import { where, lerp, FU, journey } from './lib.js';
const near = (g, p, r) => Math.hypot(g.player.pos.x - p.x, g.player.pos.z - p.z) < r;
/** 影で できた 柵（近づけない） */
export function barrier(g, p, ry, w = 6, h = 5) { const G = new T.Group(); G.position.copy(p); G.rotation.y = ry; const m = new T.MeshBasicMaterial({ color: '#6a3ab8', transparent: true, opacity: .8 }); for (let i = 0; i < 9; i++) { const b = new T.Mesh(new T.ConeGeometry(.16, h * (.75 + .25 * Math.sin(i * 2.3)), 6), m); b.position.set(-w / 2 + w * i / 8, h * .42, 0); G.add(b); } g.stage.scene.add(G); const c = { x: p.x, z: p.z, hx: w / 2 + .4, hz: .6, c: Math.cos(ry), s: -Math.sin(ry), y0: p.y - 4, y1: p.y + 9 }; c.s = Math.sin(ry); g.world.solid.add(g.world.solid.cells, c, w); g.thing({ m: G, r: 0, pos: () => p }); g.until((dt) => { m.opacity = .6 + .25 * Math.sin(g.t * 3); if (Math.random() < dt * 16) g.fx.add(V(p.x + Math.cos(ry) * (Math.random() - .5) * w, p.y + Math.random() * h * .8, p.z - Math.sin(ry) * (Math.random() - .5) * w), { k: 1, c: '#5a3a98', a: .5, s0: .2, s1: .5, life: 1.2, vy: .6 }); return !G.parent; }); return { open: () => { c.y1 = -1e6; g.stage.scene.remove(G); g.sfx('pop'); } }; }
export const ch1 = {
  // ───────── 知らない 丘。町が ない。さけび声。鐘と、お父さんが つれて いかれる
  c1: { name: '知らない 丘', recap: '鐘まつりの 夜、影の 兵が 町を おそい、時が 止まった。ばあちゃんは 手を にぎった まま 止まり、あなたは 光の 中へ 引っぱられた。', async set(g) { await g.era('war', { tree: TREE.war, field: false, bell: false }); const pl = g.player; pl.bell.visible = true; g.peace = true; g.noWild = true; g.fieldMusic = null; g.lockMusic = false; g.snd.music(null, { out: 1 }); pl.eye = .34; at(g, VIEW, V(VIEW.x - 6, 0, VIEW.z - 2)); pl.pitch = -.35; const x = MP.bell[0], z = MP.bell[1], c = this.c = bellCart(g, 1.25, 1.55); this.pts = [V(-68, 0, 83), V(-60, 0, 75.5), V(-49, 0, 66.5), V(-30, 0, 57), V(-10, 0, 52), V(4, 0, 50)]; const F = this.F = await g.person('chichi', -69.6, 85.6, { name: 'お父さん', to: VIEW, look: false }), E = this.E = await g.person('elsie', -71.6, 88.0, { name: '女の子', to: F.pos, look: false }); F.express({ angry: .5, sorrow: .4 }); E.express({ sorrow: .9, o: .4 }); this.D = await g.person('soldier', -67.2, 84.6, { name: '影の将軍', dark: 1, scale: 1.75, to: E.pos, look: false }); this.S = [await g.person('soldier', -66.6, 87.4, { name: '影の 兵', dark: 1, to: F.pos, look: false }), await g.person('soldier', -72.6, 83.6, { name: '影の 兵', dark: 1, to: F.pos, look: false })]; for (const q of [this.D, ...this.S]) { q.noFocus = 1; q.express({ angry: 1 }); } this.dr = drive(g, c, this.pts, () => (this.go ? 1 : 0), [], 2.7); },
    async run(g) { const pl = g.player, E = this.E, F = this.F, D = this.D, W = { E, F, D }; pl.lock++; await g.wait(1.4); await talk(g, W, `
        : ……草の においが する。`); { let t = 0; g.until((dt) => { t += dt * (g.fast ? 20 : 1); pl.eye = lerp(.34, 1.58, clamp(t / 2.6) ** 2 * (3 - 2 * clamp(t / 2.6))); pl.pitch *= 1 - dt * 1.4; return t > 2.6; }); } await g.wait(1.6); await talk(g, W, `
        : 鐘の丘だ。／……でも、なにかが ちがう。`); await g.dir.show(townEye, { sec: 2.6, fov: 44 }); await talk(g, W, `
        : 町が、ない。／あんなに たくさん あった 屋根が、ひとつも ない。`); pl.lock--; g.sfx('roar'); await g.wait(.5); await g.ui.say('？？？', 'やめて！ かえして！\nお父さんを、つれて いかないで！'); g.snd.music('war', { v: .8, in: .4 }); E.setPose('reach'); const bp = V(-70.4, 0, 86.4); await g.dir.show(() => F.headPos(V()), { sec: 1.0, fov: 40 }); g.ui.setGoal('声の するほうへ！｜だれかが、助けを もとめて いる', bp); await g.goto(bp, 5.2); g.ui.setGoal(null); pl.lock++; await talk(g, W, `
        F怒: エルシー、はなれろ！ この 鐘は、わたしが まもる！
        E泣: やだ！ やだあ！`); await g.dir.show(() => D.headPos(V()), { sec: .6, fov: 40, keep: 1 }); await g.ui.say('影の将軍', '……鐘を まもる 男よ。\nいっしょに 来い。'); g.dir.end(); g.sfx('swing'); g.sfx('slam'); E.setPose('scared'); E.busy = 1; E.pos.set(E.pos.x - .9, E.pos.y, E.pos.z + .5); E.basePose = 'kneel'; E.setPose('kneel'); F.basePose = 'kneel'; F.setPose('kneel'); g.dir.shake(.04, .5); F.look = () => pl.head; await g.wait(.6); await talk(g, W, `
        F: ……そこの 人！ だれだか 知らんが、たのむ！
        F悲: その子を……むすめを、たのむ！`); this.go = 1; F.noGround = 1; F.basePose = 'sit'; F.setPose('sit'); const c = this.c, ride = (q, x, y, z) => g.until(() => { c.updateMatrixWorld(true); q.pos.copy(V(x, y, z).applyMatrix4(c.matrixWorld)); q.yaw = q.tyaw = c.rotation.y + Math.PI; q.root.rotation.y = q.yaw; return !q.root.parent; }); ride(F, 0, .56, -1.15); D.walkTo(V(4, 0, 50), { speed: 2.9 }); this.S.forEach((q, i) => { q.busy = 1; q.walkTo(V(4 + i, 0, 51), { speed: 3.0 }); }); g.sfx('rumble'); await g.wait(.6); E.basePose = 'idle'; E.setPose('reach'); E.walkTo(V(-65.4, 0, 80.6), { speed: 3.2 }); await g.dir.show(() => c.position.clone().setY(c.position.y + 1.6), { sec: 2.4, fov: 40 }); E.stop(); E.setPose('scared'); await talk(g, W, `
        E泣: お父さあん！！`); pl.lock--; g.peace = false; const k = [await g.spawn('kage', E.pos.x + 1.6, E.pos.z + 3.4, { lv: 1, sight: 60, leash: 90 }), await g.spawn('kage', E.pos.x - 3.2, E.pos.z + 1.6, { lv: 1, sight: 60, leash: 90 })]; if (g.fast) k.forEach((m) => { m.hp = 1; }); g.ui.setGoal('女の子を 助けよう！｜影の 兵が、のこって いた', E.pos); g.snd.music('battle', { in: .1 }); g.lockMusic = true; await g.until(() => k.every((m) => !m.alive)); g.lockMusic = false; g.ui.setGoal(null); g.snd.music('memory', { v: .5, in: 2 }); for (const q of [F, D, ...this.S]) g.dismiss(q); this.dr.stop(); g.stage.scene.remove(c); await g.wait(.6); E.basePose = 'sitcry'; E.setPose('sitcry').express({ sorrow: 1, blink: .5 }); await go(g, '女の子の そばへ 行こう', E.pos, 2.0); await talk(g, W, `
        E泣: ……つれて いかれちゃった。お父さんが。鐘が。
        ? だいじょうぶ？／なにが あったの？
        E悲: 影の 兵が、きゅうに 来たの。「鐘を よこせ」って。
        E悲: お父さんは、鐘を まもる 人だから……はなさなかった。
        E泣: そしたら、鐘と いっしょに、車に のせられて。`); E.basePose = 'idle'; E.setPose('idle').express({ sorrow: .5 }); E.name = L; E.look = () => pl.head; await talk(g, W, `
        E: ……ごめん。たすけて くれたのに、お礼も 言ってない。
        E: わたしは エルシー。この 丘の、鐘守の 子。
        E: あなたは……どこの 人？
        ? 町は、どこへ いったの？／わからない。気が ついたら、ここに いた
        0> E驚: 町？ ……ここには、村しか ないよ？
        1> E驚: まいごの、旅人さん？
        : （鐘を ぬすまれて、女の子が のこされて……。／　どこかで、聞いた 話だ）`); g.sfx('boom'); this.f2 = 1; await g.dir.show(townEye, { sec: 2, fov: 36 }); E.express({ o: .6, sorrow: .6 }); await talk(g, W, `
        E驚: 村が……！ 村が、もえてる！
        E: ヨハンが いるの。小さい 子も いるの！
        E: ねえ、おねがい！ いっしょに 来て！`); meet(g, 'elsie'); know(g, '影の 兵が、丘の 鐘と、エルシーの お父さんを つれて いった'); await out(g, '#000', .8); }, cut: 1 },
  // ───────── 火事の 村：水。ふるえる 足。かぶとの へこみ。玄関の 石
  johan: { name: '火事の 村', recap: '知らない 丘で 目を さました。影の 兵が、鐘と、鐘守の お父さんを つれて いく。のこされた 女の子 エルシーが、村が もえて いると さけんだ。', async set(g) { await g.era('war', { tree: TREE.war, field: false, bell: false }); g.peace = true; g.noWild = true; const h = this.h = V(-138, 0, 150), f = Math.atan2(-12, 16), at2 = (r, a) => V(h.x + Math.sin(f + a) * r, 0, h.z + Math.cos(f + a) * r); this.d = at2(4.2, 0); this.dir = at2; at(g, V(-117, 0, 139.5), h); await withElsie(g, -118.4, 141.0); this.J = await g.person('johan', at2(7.4, .42).x, at2(7.4, .42).z, { name: 'ヨハン', pose: 'scared', to: h, look: false }); this.J.express({ sorrow: .8, o: .3 }); this.M = await g.person('woman2', at2(6.4, -.5).x, at2(6.4, -.5).z, { name: '村の お母さん', pose: 'cry', to: h, look: false }); this.O = await g.person('man', at2(9.4, -.2).x, at2(9.4, -.2).z, { name: '村の 人', to: h, look: false }); this.fr = fires(g, [[at2(3.6, .34).x, .9, at2(3.6, .34).z, 1.25], [at2(3.4, -.40).x, .9, at2(3.4, -.40).z, 1.25], [at2(3.0, 0).x, 1.0, at2(3.0, 0).z, 1.5]]); fires(g, [[h.x, 3.4, h.z, 1.6], [h.x + 1.4, 2.6, h.z - 1, 1.2]]); field(g, null); g.snd.music('war', { v: .85 }); for (let i = 0; i < 4; i++) { const b = propMesh('bucket', .95), p = at2(6.2 + (i % 2) * .5, .1 + i * .13); b.position.set(p.x, height(p.x, p.z), p.z); g.stage.scene.add(b); g.thing({ m: b, r: 0, pos: () => p }); } },
    async run(g) { const l = g.elsie, J = this.J, M = this.M, W = { E: l, J, M, O: this.O }, pl = g.player, h = this.h, fr = this.fr; g.noSword = true; M.noTurn = 0; await go(g, 'もえて いる 家へ 急ごう！｜中に、だれか いるかも しれない', this.dir(7.6, 0), 2.6); await talk(g, W, `
        M泣: だれか！ 中に、中に うちの子が いるんです！
        E驚: ヨハン！ ヨハン、なに してるの！
        J悲: だ、だめだ……。足が、うごかない……。
        E: 旅人さん、水！ バケツが あるの、火を けそう！`); let left = 3; const lab = pl.xr ? '水を かける' : '水を かける'; const splash = async (f) => { g.sfx('splash'); const o = V(pl.head.x, pl.head.y - .2, pl.head.z); for (let i = 0; i < 34; i++) { const t = .45 + Math.random() * .2; g.fx.add(o.clone(), { k: 0, c: '#a8dcff', a: .8, s0: .10, s1: .05, vx: (f.p.x - o.x) / t + (Math.random() - .5), vy: (f.p.y - o.y) / t + 4.2 * t + (Math.random() - .5), vz: (f.p.z - o.z) / t + (Math.random() - .5), g: 9, life: t + .1 }); } await g.wait(.42); f.out(); g.sfx('fire'); pl.buzz('right', .8, 120); left--; };
      await useAll(g, '火を けそう！', fr.map((f) => ({ pos: V(f.p.x, 0, f.p.z), label: lab, r: 4.2, do: () => splash(f) }))); l.busy = 1; l.walkTo(this.dir(5.6, .5), { speed: 4 }); await talk(g, W, `
        E: 入れるよ！ ヨハン、おねがい！ わたしじゃ、はりが もちあがらない！
        J悲: む、むりだ。見ろよ、この 足。ふるえて、うごかないんだ。
        ? ふるえた まま、行けば いい／いっしょに 行こう
        0> J驚: ……ふるえた、まま？
        1> J驚: ……いいのか？ こんな、おれでも？
        J: …………。
        J怒: ……くそっ。くそおっ！`); J.look = null; J.basePose = 'idle'; J.setPose('idle').express({ angry: .8 }); J.busy = 1; J.walkTo(h, { near: .8, speed: 4.4 }); await g.dir.show(() => J.headPos(V()), { sec: 1.6, fov: 50, ease: .4 }); J.root.visible = false; J.far = -1; g.sfx('boom'); g.sfx('slam'); g.dir.shake(.06, .9); for (let i = 0; i < 40; i++) g.fx.add(V(h.x + (Math.random() - .5) * 3, height(h.x, h.z) + 1 + Math.random() * 2.4, h.z + (Math.random() - .5) * 3), { k: i % 3 ? 1 : 0, c: i % 3 ? '#6a5a54' : '#ffb04a', a: .7, s0: .3, s1: 1.6, vy: 1.6, vx: (Math.random() - .5) * 4, vz: (Math.random() - .5) * 4, life: 1.8 }); await g.wait(.9); await talk(g, W, `
        E驚: はりが、落ちた……！ ヨハン！！`); await g.wait(1.4); g.dismiss(J); const J2 = W.J = this.J = await g.person('johand', h.x, h.z, { name: 'ヨハン', look: false, emo: { sorrow: .4, o: .3 } }), K = W.K = await g.person('kid', h.x + .5, h.z, { name: '小さな 子', look: false, emo: { sorrow: .7 } }); J2.busy = K.busy = 1; J2.walkTo(this.dir(5.8, .1), { speed: 2.2 }); K.walkTo(this.dir(6.0, -.34), { speed: 2.4 }); await g.dir.show(() => J2.headPos(V()), { sec: 2.6, fov: 44, ease: .6 }); M.basePose = 'idle'; M.setPose('hug'); await talk(g, W, `
        K泣: おかあさあん！
        M泣: ああ……！ ありがとう。ありがとう、ヨハンさん……！
        J: ……いっ、てえ。頭に、はりが 落ちて きやがった。
        J: かぶとが なきゃ、しんでたな。`); await g.dir.show(() => J2.headPos(V()).add(V(0, .16, 0)), { sec: 1.6, fov: 26 }); await talk(g, W, `
        : （かぶとに、大きな へこみが できて いる。／　……あの へこみを、知って いる）
        J笑: へへ。見ろよ。まだ、ふるえてら。
        J切: でも……立ってるな、おれ。
        E笑: うん。立ってる！`); g.save.flags.dent = 1; ask(g, 'ヨハンの かぶとの へこみを、どこかで 見た ことが ある'); g.st.shield = true; await talk(g, W, `
        J: 旅の 人。これ、やるよ。おれの 盾だ。
        J微: おれは 村を まもる。あんたは、エルシーを たのむ。`); await item(g, 'たてがみの 盾を うけとった！'); g.ui.note(vr(g) ? '左手の 盾を 前に 出すと、\n攻撃を ふせげる' : pl.touch ? '「盾」ボタンで 攻撃を ふせぐ' : '右クリックで 盾を かまえる', 5); meet(g, 'johan'); g.snd.music('memory', { v: .5, in: 2 }); this.O.faceTo(pl.head); await talk(g, W, `
        O: ……なあ。さっきから、日が しずまないと 思わないか。
        M: ええ。ずっと、夕方の まま……。
        E悲: 鐘が、鳴らないからだ。
        E: 夕方の 鐘が 鳴らないと、一日が おわらないの。夜も、あしたも、来ない。`); know(g, '鐘が ぬすまれて、村は ずっと 夕方の ままに なって いる'); const ds = local(HOME, 0, 4.15); l.busy = 0; FU.uClr.value.set(ds.x, ds.z, 2.3); M.basePose = 'idle'; M.setPose('idle'); await go(g, '自分の 家を さがそう｜ここが 鐘の町なら、家は この あたりの はず', ds, 1.9); await g.dir.show(V(ds.x, height(ds.x, ds.z) + .1, ds.z), { sec: 1.6, fov: 44 }); await talk(g, W, `
        : （玄関の 石だ。鐘の しるしが、ほって ある。／　まいにち、ふんで 出かけた、あの 石だ）
        : （……家は、ない。／　石だけが、ある）`); await g.wait(.6); await talk(g, W, `
        E: その 石？ むかしから あるよ。だれも、なにも たててないけど。
        E微: ……旅人さん、顔が まっ青だよ。うちで、すこし 休もう？`); ask(g, '町が なくて、家の 石だけが ある。ここは、どこなのか'); await out(g); }, cut: 1 },
  // ───────── 鐘守の 小屋：日記の 日づけ。ここは 六十年まえ
  house: { name: '鐘守の 小屋', recap: '村の 火事を けし、こわがりの ヨハンが、小さな 子を 助けだした。鐘が 鳴らないせいで、夕方が おわらない。エルシーの 家で、ひと休み する。', async set(g) { await g.era('war', { tree: TREE.war, field: false, bell: false }); g.noWild = true; g.peace = true; at(g, local(HUTP, .5, 7.2), local(HUTP, 0, 3)); const p = local(HUTP, -.8, 6.2); await withElsie(g, p.x, p.z); field(g, null); g.snd.music('memory', { v: .5 }); },
    async run(g) { const l = g.elsie, W = { E: l }, H = (x, z) => { const p = local(HUTP, x, z); p.y = height(HUTP.x, HUTP.z) + .18; return p; }, pl = g.player; g.noSword = true; g.ui.place('鐘守の 小屋', '丘の とちゅう'); l.busy = 1; l.walkTo(local(HUTP, 0, 4.4), { near: .35 }).then(() => l.walkTo(local(HUTP, .05, 1.6), { near: .35 })).then(() => l.walkTo(local(HUTP, .7, -.5))); await go(g, '小屋へ 入ろう｜エルシーと お父さんの 家', H(-.2, 1.2), 1.6); { const q = H(.7, -.5), d = Math.hypot(l.pos.x - q.x, l.pos.z - q.z); if (d > 2.4) { l.stop(); l.pos.set(H(.4, .6).x, q.y, H(.4, .6).z); l.walkTo(q, { near: .3 }); } await g.wait(.9); l.stop(); } l.faceTo(local(HUTP, -1.75, .2)); await talk(g, W, `
        E悲: 火が、きえてる。……あたりまえか。`); { const q = H(-2.35, -.55); q.y += .75; g.dir.show(q, { sec: 1, fov: 50, ease: 1.2, keep: 1 }); } await g.wait(1.2); await talk(g, W, `
        E切: あれが、お父さんの いす。`); g.dir.end(); l.faceTo(pl.head); await talk(g, W, `
        E: 朝ね、あそこで スープを のんで、「いってくる」って 出て いったの。
        E悲: わたし、ねぼけてて……。
        E泣: 「いってらっしゃい」って、言わなかった。
        @w 1.2
        E切: ……まだ、のこってる。お父さんの スープ。
        E: はんぶんこ、しよ。`); g.sfx('sip'); await g.wait(.9); await talk(g, W, `
        : （つめたい。……でも、おいしい）
        E泣: ……おいしいね。`); const sp = H(.15, -2.35); await use(g, sp, '古い 本を 手に とる', { goal: 'たなの 上の 本を 見て みよう｜表紙に、鐘の 絵が ある', r: 2.0, dy: 1.1 }); g.sfx('page'); l.faceTo(pl.head); await talk(g, W, `
        E: それ、『鐘の 日記』。お父さんが、まいばん 書いてるの。
        日記: 「きょうも 鳴った。あしたも 鳴らす」
        日記: 「きょうも 鳴った。あしたも 鳴らす」
        E微: ふふ。まいにち おなじ こと しか 書いて ない。
        日記: 「きょうも 鳴った。／夜、旅の 男が 来た。手から、油の においが した」
        日記: 「『鐘が 鳴る たびに、むすめが 消えて いく』／そう 言って、男は 泣いた」
        日記: 「わたしには、スープを 出す ことしか できなかった」
        E: ……おとといの 夜だ。わたし、ねてた。`); ask(g, '鐘守の お父さんを たずねて 来た、油の においの 男は だれか'); await g.wait(.4); g.sfx('page'); await talk(g, W, `
        : （いちばん 上に、日づけが 書いて ある。／　「王国暦 八〇〇年」）
        ? 八〇〇年って、いつの こと？
        E: ……ことし だよ？`); g.snd.music(null, { out: .6 }); g.sfx('heart'); await g.wait(1.2); await talk(g, W, `
        : （まつりの 塔には、「王国暦 八六〇年」と 書いて あった）
        : （町の ない 丘。石だけの 家。／　ぬすまれた 鐘。かぶとの へこみ。八〇〇年……）`); for (const Q = ['夢の 中だ', '遠い 国だ', '六十年まえだ']; ;) { const q = Q[await g.ui.choose(Q, '……ここは')], a = q[0] === '遠'; if (q[0] === '六') break; Q.splice(Q.indexOf(q), 1); await talk(g, W, a ? `
        : （ちがう。丘も、石の輪も、／　知って いる ものばかりだ）` : `
        : （ほっぺたを、つねった。／　……いたい。夢じゃ ない）`); } g.sfx('bell', 98); await g.wait(.8); g.snd.music('theme', { v: .55, in: 1.5 }); await chapter(g, '第一章　六十年まえ', '王国暦 八〇〇年\n鐘が 鳴らなく なった 日'); await where(g); solved(g, '町が なくて、家の 石だけが ある。ここは、どこなのか'); solved(g, 'ヨハンの かぶとの へこみを、どこかで 見た ことが ある'); know(g, 'ここは、六十年まえの 世界。ヨハンは、若い ころの ヨハンじいさんだった'); g.snd.music('memory', { v: .5, in: 2 }); await talk(g, W, `
        : （……鐘を ぬすまれて。お父さんを つれて いかれて。／　ひとりで のこされた、女の子）`); g.save.flags.knew = 1; { const h = g.player.head, L = l.pos, d = Math.hypot(L.x - h.x, L.z - h.z) || 1, k = Math.min(1.25, d * .62), p = V(h.x + (L.x - h.x) / d * k, h.y - .02, h.z + (L.z - h.z) / d * k), yw = Math.atan2(h.x - p.x, h.z - p.z), A = picture(g, 2, p, yw, .95, { top: 1 }); g.sfx('page'); g.dir.show(p, { sec: .4, fov: 52, keep: 1 }); await g.wait(2.2); await g.ui.say('', '「わたしが、とりかえして くる！」'); A.to = 0; const B = picture(g, 4, p, yw, .95, { top: 1 }); g.sfx('page'); await g.wait(2.0); await g.ui.say('', '──「女の子は、\n帰って きませんでした」'); B.to = 0; await g.wait(1.0); g.dir.end(); } await talk(g, W, `
        E: 旅人さん？ ……どうしたの。こわい 顔 して。`); const c = await g.ui.choose(['六十年あとから 来た、と 話す', 'なんでもない、と 言う']); flag(g, 'told', c ? 0 : 1); await talk(g, W, c ? `
        E: ……ふうん。へんな 旅人さん。
        E切: でも、いっしょに いて くれて、よかった。` : `
        E驚: …………六十年、あと？
        E笑: ふ、ふふっ。あははは！ 旅人さん、頭 うった？
        E微: ……ありがと。ちょっと わらったら、元気 でた。
        : （「きみは、帰って こない」とは、／　……言えなかった）`); await talk(g, W, `
        E: ね。わたし、行く。
        E怒: お城に、影の 軍が いるの。お父さんと 鐘を、とりかえしに 行く。
        ? いっしょに 行く／ひとりで 行っちゃ だめだ
        E泣: ……いいの？ ほんとに？
        : （紙しばいの 女の子は、「たった ひとりで」行った。／　じゃあ、いま ここに いる 自分は……？）`); ask(g, '紙しばいの 女の子は「たった ひとりで」行ったはず。旅人は、なぜ 出て こなかったのか'); await talk(g, W, `
        E: そうだ。火の まほう、教えるね。鐘守の 家に つたわる、火だね。
        E笑: 『ヒノ』だよ！`); g.st.magic = Math.max(1, g.st.magic); await item(g, 'まほう「ヒノ」を おぼえた！'); g.ui.note(vr(g) ? '左トリガーを おして ためて、\nはなすと 火の玉が とぶ' : pl.touch ? '「魔法」ボタンを おして ためて、\nはなすと 火の玉が とぶ' : 'Q を おして ためて、\nはなすと 火の玉が とぶ', 6); diary(g, 'first'); await out(g); }, cut: 1 },
  // ───────── 城へ
  castle: { name: '影に ふさがれた 城', recap: '橋で、にげて きた 人びとを 助けた。みんなは、ヨハンの いる 村へ もどって いった。鐘と お父さんを とりかえしに、お城へ 向かう。', async set(g) { await g.era('war', { tree: TREE.war, bell: false }); at(g, V(60, 0, 40), V(92, 0, 38)); await withElsie(g, 58.4, 41.4); },
    async run(g) { const l = g.elsie, W = { L: l }; field(g, 'war'); g.noWild = false; const gt = cas(0, 38), s = await g.person('soldier', cas(5.6, 41).x, cas(5.6, 41).z, { name: '傷ついた 兵士', pose: 'kneel', to: cas(0, 60) }); s.express({ sorrow: .6 }); const B = barrier(g, (() => { const p = cas(0, 36.4); p.y = height(p.x, p.z); return p; })(), C0.ry, 7.4, 5.5); g.ui.setGoal('お城へ 行こう｜影の 軍が、鐘と お父さんを つれて いった', cas(3.4, 42.4)); await g.until(() => { return near(g, cas(3.4, 42.4), 3.4) || (g.fast && (g.player.place(cas(2, 43), 0), true)); }); quiet(g); await g.until(() => !g.ui.busy); g.noWild = true; g.ui.setGoal(null); l.express({ sorrow: .5 }); W.S = s;
      await talk(g, W, `
        L驚: 門が、影で ふさがれてる……！
        S悲: う……。きみたち、にげろ。中には 影の将軍が いる。
        S: 町の みんなは、城の 地下牢に つかまった……。
        L: ねえ、鐘を 見なかった？ 車に のった、大きな 鐘！
        S: ……中庭だ。男が ひとり、鐘に しがみついて いた。
        L泣: お父さんだ……！
        L怒: 行かなきゃ。……どこからなら、入れるの？
        S: 堀の わきに、古い 水路が ある。そこから、牢の うらへ 出られる はずだ。
        ? 助けに 行こう
        L: うん。みんなも、お父さんも。`); s.busy = 1; know(g, '町の 人びとが、城の 地下牢に つかまって いる'); const w = cas(-22, 39.5); await use(g, () => w, '水路へ 入る', { goal: '堀の わきの、古い 水路へ 行こう｜門は、影で ふさがれて いる', r: 3.4 }); g.sfx('splash'); await out(g); }, cut: 1 },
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
      const free = async (gate, w, lines, why) => { await g.openGate(gate); w.basePose = 'idle'; w.setPose('idle').express({ joy: .8 }); w.look = () => g.player.head; await go(g, `ひらいた 牢へ 行こう｜${why}`, w.pos, 2.5); w.faceTo(g.player.head); await talk(g, W, lines); w.busy = 1; };
      await fight(g, [['kage', D.X(8), D.Z(2), Y], ['kage', D.X(12), D.Z(3), Y]], { quiet: 1 }); await lever(g, V(D.X(12), D.Y, D.Z(1) - .9), 0, { goal: 'レバーを 引いて、牢を あけよう' });
      await free('G', this.p[0], `
        A泣: ああ……ありがとう。もう だめかと 思って いました。
        A: おくに、子どもが つれて いかれたんです。どうか……！`, '助けて くれた 人を、まって いる');
      await fight(g, [['kage', D.X(12), D.Z(7), Y], ['tomo', D.X(13), D.Z(6), Y]], { quiet: 1 }); await lever(g, V(D.X(12) - 1.2, D.Y, D.Z(5)), Math.PI / 2, { goal: '次の レバーを さがそう' });
      await free('H', this.p[1], `
        B泣: うわああん！ こわかったよう……！
        L切: もう だいじょうぶ。……だいじょうぶ、だいじょうぶ。
        L微: お父さんがね、こわい ときに いつも 言って くれるの。
        B微: ……うん。だいじょうぶ、だいじょうぶ。`, '子どもの 泣き声が する');
      await fight(g, [['kage', D.X(5), D.Z(7), Y], ['kage', D.X(3), D.Z(9), Y], ['tomo', D.X(8), D.Z(8), Y]], { quiet: 1 }); await lever(g, S.L, 0, { goal: '左の 部屋の レバーを 引こう' });
      this.p[2].faceTo(g.player.head); await go(g, '右下の 牢へ 行こう', V(D.X(14), D.Y, D.Z(11)), 3.2); await free('I', this.p[2], `
        D笑: 助かりましたあ！ わたし、郵便屋です！
        D悲: 手紙を とどける とちゅうで、つかまっちゃって……。でも ほら、かばんは ぶじ！
        D: 戦の せいで、とどけられない 手紙が いっぱい なんです。
        D微: お礼に、これを。……あとで 町で 会いましょうね！
        @i 薬草を 2こ もらった！`, 'だれかが、手を ふって いる'); g.st.herb = Math.min(9, g.st.herb + 2); meet(g, 'post'); g.save.flags.post = 1;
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
        L怒: お父さんを、むかえに 行く。`); await go(g, '階段を 上がって、中庭へ｜お父さんが、そこに いる', S.E, 1.6); await out(g); }, cut: 1 },
  // ───────── 影の将軍。止められた お父さん。鳴らせば、傷の 時も うごく
  shogun: { name: '止まった 人', recap: '地下牢の 人びとを 助けだした。この 先の 中庭に、鐘と、エルシーの お父さんが いる。', async set(g) { await g.era('war', { tree: TREE.war, field: false, bell: false }); at(g, cas(0, 31), cas(0, 10)); const p = cas(1.6, 32); await withElsie(g, p.x, p.z); field(g, null); g.snd.music(null, { out: 1 }); g.noWild = true; const q = this.q = cas(-13.5, 18.5), ry = C0.ry + 1.1; this.B = bellFrame(g, q, ry); const e = this.B.end(.1), f = V(q.x + Math.sin(ry) * .62, 0, q.z + Math.cos(ry) * .62); this.F = await g.person('chichi', f.x, f.z, { name: 'お父さん', pose: 'rope', yaw: ry + Math.PI, look: false }); this.F.express({ fun: .25 }); for (let i = 0; i < 30; i++) this.F.update(.05, g.world.ground); this.F.frozen = 1; this.F.stay = 1; const sh = this.shard = new T.Mesh(new T.ConeGeometry(.055, .62, 5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#4a2a9a' })); this.F.b.upperChest.getWorldPosition(sh.position); sh.position.add(V(Math.sin(ry + Math.PI) * .30, .02, Math.cos(ry + Math.PI) * .30)); sh.rotation.y = ry + Math.PI + Math.PI; g.stage.scene.add(sh); g.thing({ m: sh, r: 0, pos: () => q }); this.P = []; for (const [n, a, r, o] of [['woman', .9, 4.2, { pose: 'scared' }], ['man2', -.7, 4.6, { pose: 'reach' }], ['maid', 1.9, 5.0, { pose: 'cry' }]]) { const w = await g.person(n, q.x + Math.sin(ry + a) * r, q.z + Math.cos(ry + a) * r, { name: '町の 人', to: q, look: false, ...o }); for (let i = 0; i < 30; i++) w.update(.05, g.world.ground); w.frozen = 1; this.P.push(w); } U.uWaveC.value.set(q.x, height(q.x, q.z) + 1, q.z); U.uWaveR.value = 8.6; U.uGrayIn.value = .94; U.uGray.value = 0; void e; },
    async run(g) { const l = g.elsie, F = this.F, B = this.B, q = this.q, court = cas(0, 21), W = { E: l, F }, pl = g.player; g.noWild = true; await go(g, '城の 中庭へ｜鐘と お父さんは、この 先に いる はず', court, 9); await g.dir.show(() => F.headPos(V()), { sec: 2.2, fov: 32 }); await talk(g, W, `
        E驚: お父さん……！ 鐘も ある！
        E: お父さん！ お父さあん！`); g.snd.music(null, { out: .4 }); g.sfx('roar'); g.dir.shake(.05, .8); const far = cas(0, 13.5), m = await g.spawn('shogun', far.x, far.z, { hits: 40, pow: .22, sight: 90, leash: 200, y: 22 }); m.script = () => { m.wantMv = 0; m.wantYaw = Math.atan2(g.player.head.x - m.pos.x, g.player.head.z - m.pos.z); }; W.S = voice('影の将軍', () => m.center(V()).setY(m.pos.y + 2.7)); await g.dir.show(() => m.center(V()), { sec: 1.0, fov: 54, ease: .5 }); l.setPose('scared'); await talk(g, W, `
        S: ……鐘は、もう 鳴らぬ。
        S: 時は、わが 主の もの。あしたなど、来なくて よい。`); l.setPose('idle').express({ angry: .7 }); await talk(g, W, `
        E怒: かってに きめないで！ お父さんを、かえして！`); g.boss = m; g.lockMusic = true; g.snd.music('boss', { in: .1 }); g.ui.note('赤い 輪の 外へ よけて、\nすきを ねらおう！', 4); m.script = shogun(); if (g.fast) m.hp = 1; let mp = m.pos.clone(); g.until(() => { if (m.alive) mp = m.pos.clone(); return !m.alive; }); pl.bound = { x: court.x, z: court.z, r: 22 }; await g.until(() => !m.alive); g.boss = null; pl.bound = null; for (const x of g.mons) if (x !== m && x.alive) x.hurt(9999); g.snd.music(null, { out: 1.5 }); await g.wait(1.2); { const d = V(mp.x - pl.head.x, 0, mp.z - pl.head.z), n = d.length() || 1; if (n < 3) mp = V(pl.head.x + d.x / n * 3, 0, pl.head.z + d.z / n * 3); } const S2 = W.S = await g.person('soldier', mp.x, mp.z, { name: '影の将軍', dark: 1, scale: 1.7, pose: 'kneel', to: pl.head, look: false }); S2.stay = 1; g.dir.emote(S2, '…', 2); await talk(g, W, `
        S: ……その 男に、さわるな。
        S: 時が うごけば、その 男は 死ぬ。
        E驚: え……？
        S: 鐘から 手を はなさず、刃を うけた。だから、止めた。
        S: 止まって いれば、だれも 死なぬ。……なぜ、わからぬ。`); g.sfx('pop'); g.fx.burst(S2.headPos(V()), 40, { c: ['#c9a6ff', '#7a5ad0'], sp: 2.4, s0: .16, up: 1.4, life: 1.2 }); g.dismiss(S2); await g.wait(.8); g.lockMusic = false; FU.uClr.value.set(q.x, q.z, 4.2); g.noSword = true; ask(g, '影の 主は なぜ、人を「殺す」のでは なく「止める」のか'); l.busy = 1; const near1 = V(F.pos.x + Math.sin(F.yaw + 1.25) * 1.05, 0, F.pos.z + Math.cos(F.yaw + 1.25) * 1.05); l.walkTo(near1, { near: .2, speed: 4.6 }); await go(g, 'お父さんの ところへ 行こう', V(F.pos.x, 0, F.pos.z), 2.4); l.stop(); { const d = V(pl.head.x - F.pos.x, 0, pl.head.z - F.pos.z).normalize(), s = (l.pos.x - F.pos.x) * d.z - (l.pos.z - F.pos.z) * d.x > 0 ? 1 : -1; const e = V(F.pos.x + d.z * s * .98 + d.x * .25, 0, F.pos.z - d.x * s * .98 + d.z * .25); l.walkTo(e, { near: .12, speed: 3 }); await g.wait(1.0); l.stop(); l.stay = 1; l.noTurn = 1; } l.faceTo(F.pos); g.snd.music('still', { v: .6, in: 2 }); await talk(g, W, `
        E: お父さん。……お父さん？`); await g.dir.show(() => F.headPos(V()).add(V(0, -.22, 0)), { sec: 2.6, fov: 34 }); await talk(g, W, `
        : （石のように、うごかない。／　むねに、黒い 刃が ささって いる）
        : （鐘の ひもを、にぎった ままだ。／　……すこし、わらって いる）
        E泣: 生きてる。……止まってる だけ。止まってる だけだよね？
        @w 1.4
        E: 鐘を 鳴らせば、みんなの 時が、うごくんだ。
        E悲: ……お父さんの、傷の 時も。
        @w 1`); const a = await g.ui.choose(['鳴らさなくても いいよ', 'エルシーが、きめて いい', '……（なにも 言えない）']); await talk(g, W, [`
        E泣: …………うん。
        E切: このままなら、ずっと いっしょに いられる。まいにち、会いに 来られる。`, `
        E泣: ……ずるいよ。そんなの、きめられないよ。`, `
        E泣: …………。`][a]); await g.wait(2.2); l.express({ sorrow: .7 }); await talk(g, W, `
        E: ……お父さんね、きのう 言ったの。
        E: 「あした、鐘守の うたを 教える」って。
        @w 1.2
        E切: 止まってたら……あした、来ないね。
        @w 1.6
        E: ほんとは ね、わかってるの。お父さんなら、どうするか。
        E泣: 夕方だもん。……鳴らさなきゃ。
        E: おねがい。いっしょに、にぎって。`); l.setPose('rope'); F.root.updateMatrixWorld(true); const h = await g.grabAt(() => B.end(.55), { label: 'エルシーと いっしょに、ひもを にぎる', r: .4 }), H = pl.hands[h], y0 = H.wp.y; let t = 0; g.sfx('heart'); await g.wait(1.6); g.ui.label(vr(g) ? '下へ ひっぱる' : ''); await g.until((dt) => { t += dt; B.pull = vr(g) ? clamp((y0 - H.wp.y) / .22) : clamp(t / 1.3); return B.pull > .95 || (g.fast && t > .2); }); g.ui.label(''); B.pull = 0; pl.buzz(h, 1, 200); g.release(h); B.ring(); await g.wait(1.0); g.snd.music('theme', { v: .6, in: 2 }); { let k = 0; const c = new T.Color('#ffd27a'); U.uGray.value = 0; await g.until((dt) => { k += dt / 2.4 * (g.fast ? 20 : 1); U.uGrayIn.value = .94 * (1 - clamp(k)); U.uWaveR.value = 8.6 + 300 * clamp(k) ** 2; U.uWaveCol.value.copy(c).multiplyScalar(.9 * (1 - clamp(k))); return k >= 1; }); U.uWaveR.value = -10; U.uGrayIn.value = 0; U.uWaveCol.value.set(0, 0, 0); } for (const w of this.P) { w.frozen = 0; w.basePose = 'idle'; w.setPose('idle').express({ o: .4 }); } F.frozen = 0; g.sfx('pop'); g.stage.scene.remove(this.shard); await g.wait(.8); l.setPose('idle'); F.basePose = 'kneel'; F.setPose('kneel').express({ sorrow: .3, fun: .2 }); await g.wait(1.0); F.noTurn = 1; F.faceTo(l.pos); F.look = () => l.headPos(V()); l.basePose = 'kneelreach'; l.setPose('kneelreach').express({ sorrow: 1 }); l.look = () => F.headPos(V()); l.stay = 1; g.snd.music('memory', { v: .55, in: 1.5 }); await talk(g, W, `
        F: ……いまのは。
        F: だれが……鳴らした。
        E泣: …………わたし。
        F笑: そうか。
        F微: ……いい 音だった。
        @w 1.6
        E泣: お父さん。うた。うた、まだ 教わって ない。
        F微: ああ。……あしたな。
        E泣: うん。あした。ぜったい、あしただよ。
        @w 1.8
        F: ……夕方の 鐘が 鳴った。帰らんとな。
        E泣: ……うん。
        @w 1.2
        E: …………いってらっしゃい、お父さん。
        F笑: ああ。……いって きます。`); await g.wait(1.6); F.express({ blink: 1, fun: .5 }); F.look = null; F.basePose = 'sit'; await g.wait(3.0); await g.ui.say('', '── その 夕方、\nようやく、日が しずんだ。'); solved(g, '影の 主は なぜ、人を「殺す」のでは なく「止める」のか'); know(g, 'エルシーは、お父さんの 傷の 時が うごくと 知って いて、鐘を 鳴らした'); diary(g, 'bell'); await out(g, '#000', 3.2); }, cut: 1 },
  // ───────── はじめての 夜
  king: { name: 'はじめての 夜', recap: 'エルシーは 鐘を 鳴らした。止まって いた 人びとが うごきだし、お父さんは「いい 音だった」と 言って、「いって きます」と 言った。長い 長い 夕方が おわった。', async set(g) { await g.era('war', { tree: TREE.war, field: false, bell: false, look: NIGHT }); g.peace = true; g.noWild = true; at(g, cas(0, 25), cas(0, 12)); const p = cas(1.5, 26); await withElsie(g, p.x, p.z); g.snd.music('camp', { v: .5 }); g.fieldMusic = null; const k = cas(0, 17); this.K = await g.person('king', k.x, k.z, { name: '王さま', to: cas(0, 25) }); for (const [n, x, z] of [['soldier', -3.2, 16], ['soldier', 3.4, 16], ['woman', -4.6, 19.5], ['man', 4.8, 19]]) { const q = cas(x, z); await g.person(n, q.x, q.z, { name: n === 'soldier' ? '兵士' : '町の 人', to: cas(0, 24) }); } },
    async run(g) { const l = g.elsie, K = this.K, W = { E: l, K }, pl = g.player; g.noSword = true; g.ui.place('アルデ城', '三日ぶりの 夜'); await g.wait(1.0); await g.dir.show(V(pl.head.x - 20, pl.head.y + 26, pl.head.z + 30), { sec: 2.4, fov: 66 }); await talk(g, W, `
        : 空に、星が 出て いる。／だれもが、だまって 上を 見て いた。
        K: ……夜だ。夜が、来た。
        K: 鐘守の むすめよ。そなたの 父は、さいごまで ひもを はなさなかった。
        K切: この 国の 夕方を、まもって くれたのだ。
        E切: …………。
        E: あの。……影の 軍は、どこから 来たんですか。
        K: 北の、黒い 塔じゃ。千年まえから、あそこに ある。
        K: だれが、なんの ために 建てたのか……だれも 知らぬ。
        E: ……そう、ですか。
        K: 旅の 人よ。これを もって いくが よい。旅人の 剣じゃ。`); g.st.sword = Math.max(1, g.st.sword); pl.setSword(g.st.sword); g.st.herb = Math.min(9, g.st.herb + 3); await item(g, '旅人の 剣と、薬草を 3こ もらった！'); know(g, '影の 軍は、北の 黒い 塔から 来る。塔は 千年まえから ある'); await talk(g, W, `
        K微: あすの 朝、みなで 鐘を はこぼう。……丘へ、帰して やらねばな。
        E: はい。……おねがい、します。`); meet(g, 'king'); await out(g); }, cut: 1 },
  town: { name: '城下町の 夜', recap: '長い 夕方が おわり、三日ぶりに 夜が 来た。城下町の 人びとが、エルシーと あなたを まって いた。', async set(g) { await g.era('war', { tree: TREE.war, field: false, bell: false, look: NIGHT }); g.peace = true; g.noWild = true; at(g, V(135.4, 0, 15.6), V(139.4, 0, 9.6)); await withElsie(g, 137.4, 15.4); g.snd.music('camp', { v: .55 }); await campfire(g, 139.4, 9.6); this.P = {}; const A = [['post', 145.4, 11.6, '郵便屋'], ['merchant', 148.2, 3.4, '旅の 商人'], ['woman', 141.8, 8.8, '町の 人'], ['boy', 137.0, 9.2, '町の 子'], ['soldier', 151, -1, '兵士'], ['maid', 136.4, 4.6, '宿の 娘'], ['man2', 139.8, 7.6, '荷車の 男']]; for (const [n, x, z, q] of A) this.P[n] = await g.person(n, x, z, { name: q, to: V(139.4, 0, 9.6), emo: { fun: .4 } }); },
    async run(g) { const l = g.elsie, P = this.P, W = { E: l, Y: P.post, A: P.woman, K: P.boy, P: P.man2, M: P.maid }; g.noSword = true; await go(g, 'たき火の そばへ 行こう｜町の 人が、手を ふって いる', V(137.0, 0, 11.8), 1.0); l.busy = 1; l.walkTo(V(140.9, 0, 10.9), { near: .3, speed: 2.4 }).then(() => l.faceTo(g.player.head)); await talk(g, W, `
        A: ……鐘守さん。こっちへ、おいで。火に、あたりなさい。
        P: 腹、へってるだろ。……パンを やいた。小麦が すこし しか なくて、小さいけどな。
        E切: …………いただきます。
        @w .8
        E泣: ……おいしい。
        P切: …………そうか。
        P: おれ、きめたよ。村で、パン屋を やる。ずっと、つづける。
        K: ねえ、おねえちゃん。あした、鐘 鳴る？
        E: ……鳴るよ。
        E微: ぜったい、鳴らす。`); l.busy = 0; know(g, '荷車の 男が、村で パン屋を やると きめた'); g.talkTo(P.soldier, ['あなたがたの おかげで、家に 帰れます。', '……北の 砦の 仲間たちは、まだ 帰って こないんです。雪の 中で、どうして いるだろう。']); g.thing({ who: P.merchant, pos: () => P.merchant.pos, dy: 1, r: 2.4, label: '買い物を する', use: () => shop(g, P.merchant, 'いらっしゃい。旅の したくは だいじですよ。') }); g.ui.note('商人から 薬草や よろいを 買えます', 4);
      await go(g, '郵便屋さんと 話そう｜地下牢の お礼を 言いたいらしい', P.post.pos, 2.3); P.post.faceTo(g.player.head); await talk(g, W, `
        Y: 恩人さん！ じつは、おねがいが あるんです。
        Y悲: この 五つの 手紙。道が あぶなくて、まだ とどけられて ないんです。
        Y: 旅の とちゅうで あて先の 人に 会ったら、わたして もらえませんか。
        ? まかせて／やって みる
        Y笑: ありがとう！ 「とどかない 手紙は ない」。それが 郵便屋の 合言葉です！
        @i とどかなかった 手紙を 五つ あずかった`); g.save.flags.mail = 1; know(g, '郵便屋から 手紙を 五つ あずかった。あて先の 人は、道ばたに いる'); await go(g, '宿の 娘に、部屋を たのもう', P.maid.pos, 2.3); await talk(g, W, `
        M: お部屋、とって ありますよ。お代は いりません。
        M: 鐘守さんは……あら。ひとりで、外へ 行っちゃいました。`); g.dismiss(l); await out(g); }, cut: 1 },
  roof: { name: '時計の 親子', recap: '城下町の 夜。エルシーが、ひとりで 星を 見て いる。', async set(g) { await g.era('war', { tree: TREE.war, field: false, bell: false, look: NIGHT }); g.peace = true; g.noWild = true; at(g, V(137.0, 0, 17.6), V(143, 0, 6)); const l = await withElsie(g, 142.7, 8.38, { pose: 'sit', look: false }), fy = height(143, 6) + .735; l.busy = 1; l.stay = 1; l.noTurn = 1; l.noGround = 1; l.pos.set(142.7, fy - .45, 8.44); l.root.position.copy(l.pos); l.yaw = l.tyaw = -.12; const lh = propMesh('lantern', 1.1); lh.position.set(141.75, fy, 8.1); g.stage.scene.add(lh); g.thing({ m: lh, r: 0, pos: () => lh.position }); g.fx.em = [...g.fx.em, { type: 'lamp', p: V(141.6, fy + .55, 9.2) }]; g.snd.music('camp', { v: .7 }); g.fieldMusic = null; },
    async run(g) { const l = g.elsie, W = { E: l }; g.noSword = true; await go(g, 'エルシーの となりへ 行こう｜ひとりで、噴水の ふちに すわって いる', V(142.6, 0, 10.2), 1.5); l.look = () => g.player.head; await talk(g, W, `
        E切: ……あ。旅人さんも、ねむれないの？
        E: 夜って、こんなに しずか だったんだね。
        E: ねえ。鐘守って、どう 思う？
        E切: まいにち、おなじ 鐘を 鳴らす だけ。……わたしね、お父さんに 言っちゃった ことが あるの。「つまんない」って。
        ? お父さんは なんて？
        E微: わらってた。「おなじじゃ ないぞ」って。
        E: 「きのうより、一日ぶん さきに すすんでる」って。
        E切: そのときは、わかんなかった。
        @w 1.4
        E泣: ……いま、ちょっとだけ、わかる。
        @w 1
        E: あ。見て。『時計の 親子』だ。`); l.look = null; const yaw = Math.atan2(143, 281); g.ui.setGoal('星を つないで、星座を 見つけよう'); await stars(g, yaw, [[-16, 24], [-11, 38], [-3, 33], [3, 40], [9, 30], [17, 26]]); g.ui.setGoal(null); l.look = () => g.player.head; await talk(g, W, `
        E微: 大きいのが お父さん、小さいのが 女の子。
        E: 女の子がね、お父さんを 時計から ひっぱって いこうと してるんだって。むかしから ある 星座なの。
        ? どこへ？／なぜ？
        E微: さあ。……お花見、とか？
        E笑: ふふっ。
        @w 1
        E: 旅人さんには、待ってる 人、いる？
        ? ばあちゃんが、待ってる
        E: ……そっか。じゃあ、帰らなきゃ ね。
        E微: 鐘が 帰ったら、つぎは 旅人さんの 番だよ。わたし、手つだう。
        @w 1
        E: 鐘が 帰ったら、わたしが 鐘守だ。
        E切: ……ちゃんと、つづけられるかな。`); { const q = await g.ui.choose(['つづけられるよ', '（なにも 言えない）']); g.save.flags.lie = q ? 0 : 1; await talk(g, W, q ? `
        E: ……そこは、「うん」って 言って ほしかったな。
        E微: なんてね。` : `
        E笑: ほんと？ えへへ。……言ったね。やくそくだよ。
        : （紙しばいの つづきが、頭を よぎった。／　……言えなかった）`); } await talk(g, W, `
        E眠: ……ふあ。もうちょっとだけ、ここに いよ……。
        : エルシーは、はじめて ぐっすり ねむった。`); diary(g, 'stars1'); know(g, '『時計の 親子』という 星座が ある'); await out(g, '#000', 2); }, cut: 1 },
  // ───────── 鐘の 帰り道。ともる 明かり。そして、ふたりとも 落ちる
  song: { name: '鐘の 帰り道', recap: 'つぎの 日の 夕方。村の 人も、町の 人も、みんなで 鐘を 車に のせて、丘へ はこんで いく。', async set(g) { await g.era('war', { tree: TREE.war, field: false, bell: false, mended: 1, look: EVENING }); g.peace = true; g.noWild = true; at(g, V(-108, 0, 134), V(-92, 0, 114)); await withElsie(g, -106.4, 135.2); g.fieldMusic = null; g.snd.music('port', { v: .55 }); const P = this.P = {}; for (const [k, n, x, z, q] of [['P', 'man2', -101, 126, '荷車の 男'], ['J', 'johand', -100, 128, 'ヨハン'], ['S', 'soldier', -103, 126, '兵士'], ['M', 'woman2', -104, 130, '村の お母さん'], ['K', 'kid', -103, 131, '小さな 子'], ['Y', 'post', -102, 131, '郵便屋'], ['T', 'boy', -106, 130, '町の 子']]) P[k] = await g.person(n, x, z, { name: q, emo: { fun: .5 } }); },
    async run(g) { const l = g.elsie, P = this.P, W = { E: l, ...P }, pl = g.player, pts = [V(-104, 0, 128), V(-92, 0, 113), V(-80, 0, 102.5), V(-70, 0, 95)]; g.noSword = true; const cart = bellCart(g, 1.25, 1.55), D = drive(g, cart, pts, () => Math.max(.01, progress(pts, pl.pos) + (this.go ? .15 : 0)), [[P.P, -.55, 4.2], [P.Y, .55, 4.2], [P.S, -.55, 5.3], [P.J, .75, -2.5], [P.M, -2.2, -1.2], [P.K, 2.2, -.9], [P.T, 2.1, .9]], 1.9); await talk(g, W, `
        E: 見て。……みんな、来て くれた。
        J: いくぞ！ せえの、えーんやこーら！`); this.go = 1; l.atkT = 1e9; const nw = g.noWild; await journey(g, 'みんなと 鐘を はこぼう｜日が しずむ まえに、丘へ 帰して あげる', V(-73, 0, 98), 6.5, W, [[.08, `
        P: どっこいしょー！
        K笑: えーんやこーら！`], [.26, `
        E微: お父さんも、いっしょに 帰ろうね。
        : （車の よこに、お父さんの 青い マフラーが／　むすんで ある）`], [.52, `
        : （ひもを ひく 人たち。歌う 子ども。大きな 鐘。／　……この 絵を、見た ことが ある）`], [.74, `
        J: なあ、旅の 人。おれ、この 日の こと、じいさんに なっても わすれねえよ。`]]); g.noWild = nw; D.stop(); await out(g, '#000', .9); g.stage.scene.remove(cart); g.setBell(true); const put = (q, p, to) => { q.stop(); q.busy = 1; q.pos.set(p.x, height(p.x, p.z), p.z); q.faceTo(to); q.yaw = q.tyaw; q.stay = 1; }, bp = V(MP.bell[0], 0, MP.bell[1]); at(g, V(bp.x - 3.6, 0, bp.z + 5.2), bp); const fr = V(bp.x - 2.35, 0, bp.z + 3.35); put(l, fr, pl.pos); [['P', 1.2, 4.4], ['J', 1.8, -3.0], ['S', -.4, 5.6], ['M', .4, -4.4], ['K', 1.0, -1.4], ['Y', 2.4, 3.0], ['T', 1.4, 1.7]].forEach(([k, f, r]) => put(P[k], rel(f, r), bp)); g.snd.music('memory', { v: .4, in: 2 }); pl.lock = 0; await pl.fade(0, 1.2); await talk(g, W, `
        E: ……ちゃんと、ついた。
        E: こんどは、わたしが 鳴らすね。ひとりで。`); l.stay = 0; await l.walkTo(V(bp.x - .1, 0, bp.z + .55), { near: .3, speed: 2.4 }); l.faceTo(bp); await g.wait(.5); g.dir.show(V(bp.x, height(bp.x, bp.z) + 2.6, bp.z), { sec: 1.2, fov: 46, keep: 1 }); l.setPose('rope'); await g.wait(1.4); g.toll(); await g.wait(2.6); l.setPose('idle'); g.dir.end(); await l.walkTo(fr, { near: .3, speed: 2.6 }); l.faceTo(pl.head); await talk(g, W, `
        E: ……いこ。見はらし。`); l.walkTo(rel(1.0, -1.05), { speed: 3 }); for (const q of Object.values(P)) { q.faceTo(TOWN); } await go(g, '見はらしへ 行こう｜鐘が 鳴ったら、村に 明かりが つく', VIEW, 1.4); const Lg = lights(g, 1, 6); g.snd.music('theme', { v: .7, in: 2 }); await g.dir.show(townEye, { sec: 4.6, fov: 40 }); await Lg; l.stop(); l.faceTo(pl.head); await talk(g, W, `
        K笑: おかあさん、明かり！ うちにも、明かりが ついたよ！
        M笑: ええ。……さあ、帰りましょう。ごはんに しましょうね。
        E微: ……みんな、うちへ 帰って いく。
        E: お父さんは、まいにち、これを 見てたんだ。`); [['M', -14], ['K', -13], ['P', -15], ['S', -16], ['Y', -17], ['T', -15]].forEach(([k, r], i) => { const q = rel(15 + i * 1.6, r + i * 3.2 + 12); P[k].stay = 0; P[k].walkTo(q, { speed: 1.7 }); }); await g.wait(1.6); await talk(g, W, `
        E: さてと。……つぎは、旅人さんの 番！
        E: 鈴が 光った とき、石の輪も 光ったの、おぼえてる？
        E微: 鐘が 鳴って いる うちなら、きっと、帰れるよ。
        ? 帰っても、いいの？／きみは、ひとりに なる
        0> E切: いいに きまってるでしょ。……待ってる 人が、いるんだもん。
        1> E切: ヨハンも、パン屋さんも いるもん。……へいき。
        E笑: ほら、行こう。夕方の 鐘は、もう 鳴ったんだよ。`); l.busy = 0; l.stay = 0; const rp = V(MP.ring[0], 0, MP.ring[1]); P.J.stay = 0; P.J.walkTo(V(rp.x - 6.5, 0, rp.z + 5.5), { speed: 2.4 }); await go(g, '石の輪へ 行こう｜ばあちゃんの 待つ、六十年あとへ 帰る', V(rp.x - 3.0, 0, rp.z + 1.6), 1.9); l.busy = 1; { const q = V(pl.head.x + 1.1, 0, pl.head.z - .5); l.walkTo(q, { near: .3 }); } await use(g, V(rp.x - 1.6, 0, rp.z + .9), '鈴を 鳴らす', { goal: '石の輪に むかって、鈴を 鳴らそう', r: 3.2 }); for (let i = 0; i < 3; i++) { g.sfx('hand', 1046 + i * 90); pl.buzz('left', .5, 60); await g.wait(.34); } g.openPortal('ring', '#8fd0ff'); await g.dir.show(V(rp.x, height(rp.x, rp.z) + 2, rp.z), { sec: 1.6, fov: 56 }); l.stop(); l.faceTo(pl.head); await talk(g, W, `
        E笑: ひらいた！
        E切: ……あの ね。旅人さん。
        E: いっしょに いて くれて、ありがとう。
        E微: いってらっしゃ`); g.snd.music(null, { out: .2 }); g.sfx('stop'); g.sfx('rumble'); g.dir.shake(.06, 4); pl.buzz('left', 1, 500); pl.buzz('right', 1, 500); g.rings.ring.material.uniforms.c.value.set('#ffb03a'); await g.wait(1.0); g.ui.say('', '北の 塔から、低い 鐘の 音が した。\n光の 色が、かわって いく……！'); await g.wait(2.0); g.ui.cur?.r(); g.ui.cur = null; g.ui.talkP.show(false); g.snd.music('war', { v: .9, in: .2 }); pl.lock++; l.setPose('reach').express({ o: .7, sorrow: .5 }); await talk(g, W, `
        E驚: 旅人さん！？ 体が……！ 引っぱられてる！`); await g.dir.show(V(rp.x, height(rp.x, rp.z) + 2, rp.z), { sec: .3, fov: 66, keep: 1, ease: .5 }); g.sfx('warp'); const pu = pull(g, V(rp.x - .4, 0, rp.z + .2), 3.4, { ease: (k) => k * k }); l.walkTo(V(rp.x - .9, 0, rp.z + 1.2), { speed: 3.4, near: .1 }); await g.wait(1.1); g.ui.say(L, 'だめ！ はなさない！', l); await g.wait(1.5); g.ui.cur?.r(); g.ui.cur = null; g.ui.talkP.show(false); g.dir.end(); P.J.stop(); P.J.setPose('reach').express({ o: .8 }); await g.dir.show(() => P.J.headPos(V()), { sec: .3, fov: 40, ease: .4 }); g.ui.say('ヨハン', 'エルシー！！', P.J); await g.wait(1.0); g.ui.cur?.r(); g.ui.cur = null; g.ui.talkP.show(false); await pl.fade(1, .7, '#fff2d6'); await pu; pl.lock--; g.snd.music(null, { out: 1 }); await g.wait(1.4); await g.ui.say('', '── 女の子は、帰って きませんでした。'); await g.wait(.5); await g.ui.say('', '（……ちがう。\n　帰れなく したのは、自分だ）'); solved(g, '紙しばいの 女の子は「たった ひとりで」行ったはず。旅人は、なぜ 出て こなかったのか'); know(g, '六十年まえの 夕方、エルシーは 旅人の 手を つかんだ まま、門に 落ちた。だから「帰って こなかった」'); ask(g, '町の 人は なぜ、旅人の ことを 紙しばいに 入れなかったのか'); }, cut: 1 },
};
