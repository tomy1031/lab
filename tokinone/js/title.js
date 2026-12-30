// 表紙：朝の 丘。大木と 鐘の 前に 立つ 人と、風と、花
import * as T from 'three'; import { U } from './core/gfx.js'; import { height } from './world/map.js'; import { V, clamp, damp, lerp, smooth } from './core/util.js'; import { Person, loadPerson } from './game/person.js'; import { TREE } from './story/lib.js';
export const MORNING = { sky: 'morning', rot: .16, tint: '#ffffff', sun: '#ffe2b4', sunI: 3.4, hemiS: '#c0d2ff', hemiG: '#a8a68c', hemiI: 2.05, fog: '#f4e0cc', fogSun: '#ffe9bc', den: .0023, cloud: .3, flowers: 1.0, grass: '#5c9846', grass2: '#9cb852', grassT: '#d0da7c', leaf: '#6fae4a', leaf2: '#b4c65a' };
/** 旅の あとは、おなじ 場所に べつの 人が 立って いる */
export async function titleScene(g) {
  const clear = !!g.save.flags.clear, w = g.world, S = V(-54.32, 0, 91.05); await w.setEra('now', { tree: clear ? TREE.bloom : { s: 2.9 }, look: MORNING }); g.setBell(true);
  const P = new Person(await loadPerson(clear ? 'baba' : 'elsie'), { name: '', old: clear ? 1 : 0 }); P.pos.copy(S).setY(height(S.x, S.z)); P.yaw = P.tyaw = .72; g.stage.scene.add(P.root); P.setPose(clear ? 'idle' : 'hope'); const far = V(-46, height(S.x, S.z) + 6.5, 112); P.look = () => far; P.emo = { fun: .22 }; Person.eye = null; for (let i = 0; i < 60; i++) P.update(.05, w.ground);
  const cam = g.stage.camera, y0 = P.pos.y, still = matchMedia('(prefers-reduced-motion:reduce)').matches; let t = 0, gust = 0, k0 = still ? 1 : 0; const tgt = V(), pos = V(), dv = P.meshes[0].material.userData;
  const upd = (dt) => {
    t += dt; k0 = Math.min(1, k0 + dt / 6.5); const e = 1 - (1 - k0) ** 3, wide = innerWidth > innerHeight, as = innerWidth / innerHeight, sw = still ? 0 : Math.sin(t * .11) * .28;
    // 横ながは 右に、たてながは まん中に 人を おく
    if (wide) { const q = clamp((as - 1.25) / .5); pos.set(-50.95 + lerp(3.2, 0, e), y0 + lerp(2.6, 1.02, e) + (still ? 0 : Math.sin(t * .17) * .04), 91.95 + sw * .7); tgt.set(-80, y0 + lerp(17, 4.7, e), lerp(84.5, 88.2, q)); cam.fov = lerp(45, 41, e); }
    else { pos.set(-49.9 + lerp(2.6, 0, e), y0 + lerp(2.6, 1.05, e), 91.9 + sw * .4); tgt.set(-80, y0 + lerp(17, 2.6, e), 84.6); cam.fov = 50; }
    cam.position.copy(pos); cam.lookAt(tgt); cam.updateProjectionMatrix();
    P.update(dt, w.ground); gust = Math.max(0, Math.sin(t * .31) * .6 + Math.sin(t * .83 + 1) * .4); for (const m of [P.meshes[0], P.lines[0]]) { const d = m.material.userData.drag; if (d) d.value = [-(.030 + gust * .055), .010 + gust * .022, -(.040 + gust * .045)]; }
    if (!still && Math.random() < dt * (2.4 + gust * 9)) g.fx.add(V(pos.x - 3 - Math.random() * 13, y0 + .3 + Math.random() * 5.5, pos.z + 6 - Math.random() * 6), { k: 3, c: clear || Math.random() < .62 ? ['#ffc4d8', '#ffe6ee', '#fff6f0'][Math.random() * 3 | 0] : ['#cfe07a', '#a9cc58'][Math.random() * 2 | 0], a: .95, s0: .030 + Math.random() * .028, vx: .15, vy: -.10 + gust * .15, vz: -(1.0 + gust * 1.6), sway: .55, rv: 2.2 + Math.random() * 2, life: 9, fi: .08 });
    g.bellM.rotation.z = Math.sin(t * 1.5) * .03 * (1 + gust);
  };
  upd.end = () => { P.root.removeFromParent(); g.bellM.rotation.z = 0; }; upd.person = P; upd.jump = () => { k0 = 1; }; upd(0); return upd;
}
