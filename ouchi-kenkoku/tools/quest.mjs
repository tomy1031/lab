// tools/quest.mjs — Quest 3 の エミュレーター（IWER）と 実際の 部屋を スキャンした データ（SEM）で、MR の 道のりを 動かす 部品
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { open } from './lib.mjs';
const nm = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../node_modules'), IW = path.join(nm, 'iwer/build/iwer.min.js'), SEM = path.join(nm, '@iwer/sem/build/iwer-sem.min.js');
export async function quest({ room = 'living_room', init, ...o } = {}) {
  const scan = fs.readFileSync(path.join(nm, `@iwer/sem/captures/${room}.json`), 'utf8');
  const T = await open({ ...o, init: async (p) => { await p.addInitScript({ path: IW }); await p.addInitScript({ path: SEM }); await p.addInitScript(`(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); const S = window.IWER_SEM || {}; const M = S.SyntheticEnvironmentModule; const s = new M(d); (d.installSEM || d.installSyntheticEnvironmentModule).call(d, M) ; d.sem.loadEnvironment(${scan}); d.position.set(0, 1.45, 0); d.controllers.right.position.set(.2, 1.15, -.25); d.controllers.left.position.set(-.2, 1.15, -.25); window.xrd = d;
    // IWER 2.10 の 深度は「1 - near / 距離」（奥の 限界が 無限の 式）なのに、奥の 限界を 30 m と 申告する。中身に 合わせて 申告を 直す（1e5 m ≒ 無限）。
    const B = window.XRWebGLBinding.prototype, g = B.getDepthInformation; B.getDepthInformation = function (v) { const i = g.call(this, v); if (i) i.depthFar = 1e5; return i; }; })()`); await init?.(p); } }), { ev, page } = T;
  await ev(() => { window.V = app.V3; const Q = app.camera.quaternion.constructor, M = app.scene.matrix.constructor; window.lookQ = (o, t) => new Q().setFromRotationMatrix(new M().lookAt(o, t, new V(0, 1, 0))); window.fr = (n = 2) => new Promise((r) => { const f = () => (n-- > 0 ? app.renderer.xr.getSession().requestAnimationFrame(f) : r()); f(); });
    window.head = (p, t) => { const d = xrd, P = new V(...p); d.position.set(...p); const q = lookQ(P, new V(...t)); d.quaternion.set(q.x, q.y, q.z, q.w); };
    window.aim = async (t, side = 'right') => { const c = xrd.controllers[side]; const T = new V(...t); for (let i = 0; i < 4; i++) { const o = new V(c.position.x, c.position.y, c.position.z), q = lookQ(o, T); c.quaternion.set(q.x, q.y, q.z, q.w); await fr(2); const p = app.mr.pointers.find((x) => x.src?.handedness === side); if (!p) continue; const e = T.clone().sub(p.o), k = e.dot(p.d); T.add(e.sub(p.d.clone().multiplyScalar(k)).multiplyScalar(.9)); } };
    window.trig = async (side = 'right') => { const c = xrd.controllers[side]; c.updateButtonValue('trigger', 1); await fr(3); c.updateButtonValue('trigger', 0); await fr(3); }; });
  T.enter = async () => { await ev(() => document.querySelector('#bMR').click()); await ev(() => document.querySelector('#goMR').click()); await T.until(() => app.game && app.mr.session, null, 20000); await page.waitForTimeout(400); };
  return T;
}
