// 表紙：鐘まつりの 夕方。町を 見おろす 丘に 立つ 人と、のぼって いく 灯りと、風と、花びら
import * as T from 'three'; import { U } from './core/gfx.js'; import { height } from './world/map.js'; import { V, clamp, lerp, smooth } from './core/util.js'; import { Person, loadPerson } from './game/person.js'; import { TREE } from './story/lib.js'; import { EVENING, LAMPS_NOW, TOWN, WIN, skyLanterns, townGlow } from './story/stage.js';
export const DUSK = { ...EVENING, flowers: 1.0, tint: '#ffece6', hemiI: 2.35, den: .0021 };
/** 旅の あとは、おなじ 場所に べつの 人が 立って いる */
export async function titleScene(g) {
  const clear = !!g.save.flags.clear, w = g.world, S = V(-70.35, 0, 95.75); await w.setEra('now', { tree: clear ? TREE.bloom : TREE.now, look: DUSK }); g.setBell(true); WIN.value = 1; g.glow = townGlow(g, LAMPS_NOW, .1);
  const P = new Person(await loadPerson(clear ? 'baba' : 'elsie'), { name: '', old: clear ? 1 : 0 }); P.pos.copy(S).setY(height(S.x, S.z)); P.yaw = P.tyaw = 1.02; g.stage.scene.add(P.root); P.setPose(clear ? 'idle' : 'hope'); P.express({ fun: .45, sorrow: .12 }); const tw = V(S.x + .28 * 30, P.pos.y + 2.4, S.z + .98 * 30); P.look = () => tw;
  const cam = g.stage.camera, y0 = height(-67.2, 94.8), still = matchMedia('(prefers-reduced-motion:reduce)').matches; let t = 0, gust = 0, k0 = still ? 1 : 0, turn = 9, sl = 0; const tgt = V(), pos = V(), ey = V();
  const upd = (dt) => {
    t += dt; k0 = Math.min(1, k0 + dt / 7.5); const e = 1 - (1 - k0) ** 3, wide = innerWidth > innerHeight, as = innerWidth / innerHeight, sw = still ? 0 : Math.sin(t * .11) * .22;
    // 横ながは 右に、たてながは まん中に 人を おく。町は いつも 見える
    if (wide) { const q = clamp((as - 1.25) / .5); pos.set(-67.15 + sw * .55, y0 + lerp(3.0, 1.42, e) + (still ? 0 : Math.sin(t * .17) * .04), 94.7 + sw * .6); tgt.set(lerp(-150, -141, q), y0 + lerp(10, -12.5, e), lerp(152, 153, q)); cam.fov = lerp(46, 40, e); }
    else { pos.set(-66.6 + sw * .3, y0 + lerp(2.8, 1.45, e), 93.9 + sw * .3); tgt.set(-150, y0 + lerp(8, -16, e), 147); cam.fov = 52; }
    cam.position.copy(pos); cam.lookAt(tgt); cam.updateProjectionMatrix(); w.shAt?.set?.(S.x, S.y, S.z);
    // ときどき、こちらを ふりむく
    turn -= dt; if (turn < 0) turn = 13; ey.copy(cam.position); P.look = turn < 3.2 && !still ? () => ey : () => tw; P.express(turn < 3.2 ? { fun: .75, sorrow: 0 } : { fun: .4, sorrow: .12 });
    P.update(dt, w.ground); gust = Math.max(0, Math.sin(t * .31) * .6 + Math.sin(t * .83 + 1) * .4); for (const m of [P.meshes[0], P.lines[0]]) { const d = m.material.userData.drag; if (d) d.value = [.034 + gust * .055, .010 + gust * .022, .030 + gust * .045]; }
    if (!still && (sl -= dt) < 0) { sl = .7 + Math.random() * .8; skyLanterns(g, V(-98, 0, 126), 1, 26, 1); }
    if (!still && Math.random() < dt * (1.6 + gust * 6)) g.fx.add(V(pos.x - 3 - Math.random() * 13, y0 - .6 + Math.random() * 4.4, pos.z + 6 - Math.random() * 6), { k: 3, c: clear ? ['#ffc4d8', '#ffe6ee', '#fff6f0'][Math.random() * 3 | 0] : ['#ffd9a0', '#ffc48a', '#fff0d0'][Math.random() * 3 | 0], a: .95, s0: .026 + Math.random() * .03, vx: 1.0 + gust, vy: -.16, vz: .5, sway: .7, rv: 2, life: 7, fi: .1 });
    g.bellM.rotation.z = Math.sin(t * 1.5) * .03 * (1 + gust);
  };
  upd.end = () => { P.root.removeFromParent(); g.bellM.rotation.z = 0; g.waits.length = 0; }; upd.person = P; upd.jump = () => { k0 = 1; }; upd(0); return upd;
}
