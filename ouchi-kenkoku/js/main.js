// main.js — 画面・入力・1 コマごとの 流れ。
import * as THREE from 'three';
import { prebuild } from './character.js';
import { Room, SLOTS, HOME } from './room.js';
import { MR } from './mr.js';
import { UI } from './ui.js';
import { Game, loadSave, newSave, wipe } from './game.js';
import { Town } from './kingdom.js';
import { Actor } from './actor.js';
import { audio } from './audio.js';
import { HeadsetCamera, VisionError, keyStore, testKey, judge } from './vision.js';
import { TIME, FADE } from './mat.js';
import { ERAS, eraOf } from './story.js';
import { initOffline } from './offline.js';

const $ = (id) => document.getElementById(id), V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0, 0); renderer.xr.enabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .05, 30); const sky = new THREE.Color('#fbeee0');
scene.add(new THREE.HemisphereLight('#fff8f0', '#cdb4c0', 1.95)); const key = new THREE.DirectionalLight('#fff0dc', 1.9); key.position.set(.8, 2, 1); scene.add(key);
const ui = new UI(scene), room = new Room(); scene.add(room.group); const mr = new MR(renderer, scene, camera), cam = new HeadsetCamera();

// ── 画面で あそぶ 環境 ──
class RoomEnv {
  constructor() { this.mode = 'room'; this.room = room; this.head = { pos: new V3(), dir: new V3(), quat: camera.quaternion, speed: 0 }; const p = (this.p = { active: false, o: new V3(), d: new V3(), pos: new V3(), hit: null, down: false, justDown: false, tap: false, drag: 0, onHero: false }); this.pointers = [p]; this.anchors = new Map(); this.az = 0; this.el = .36; this.zoom = 1; this.at = new V3(0, .5, -.5); this.dist = 1.7; this.nd = new THREE.Vector2(); this.rc = new THREE.Raycaster(); this.touch = new Map(); this._bind(); }
  _bind() {
    const c = renderer.domElement, P = this.p, set = (e) => { this.nd.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); P.active = true; };
    c.addEventListener('pointerdown', (e) => { if (!game) return; c.setPointerCapture?.(e.pointerId); this.touch.set(e.pointerId, [e.clientX, e.clientY]); if (this.touch.size > 1) { P.down = false; return; } set(e); this.ray(); this.s = { x: e.clientX, y: e.clientY, t: performance.now(), m: 0 }; P.onHero = !!game && game.hero.g.visible && game.tapHero(P) != null; P.onItem = !!game && game.items.some((i) => game._hitSphere(P, i.m.position, i.r) != null); P.down = true; P.justDown = true; });
    c.addEventListener('pointermove', (e) => { const o = this.touch.get(e.pointerId); if (this.touch.size > 1 && o) { const [a, b] = [...this.touch.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); o[0] = e.clientX; o[1] = e.clientY; const d1 = Math.hypot(a[0] - b[0], a[1] - b[1]); this.zoom = clamp(this.zoom * (d0 / Math.max(d1, 1)), .5, 1.7); return; } set(e); if (P.down && this.s && o) { const dx = e.clientX - o[0], dy = e.clientY - o[1]; o[0] = e.clientX; o[1] = e.clientY; this.s.m += Math.hypot(dx, dy); P.drag = Math.min(1, P.drag + Math.hypot(dx, dy) * .02); if (!P.onHero && !P.onItem) { this.az = clamp(this.az - dx * .005, -1.25, 1.35); this.el = clamp(this.el + dy * .004, .04, 1.15); } } });
    const up = (e) => { this.touch.delete(e.pointerId); if (P.down && this.s && this.s.m < 9 && performance.now() - this.s.t < 500 && e.type === 'pointerup') P.tap = true; P.down = false; P.onHero = P.onItem = false; if (e.pointerType !== 'mouse') this.off = 2; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(e.deltaY * .0012), .5, 1.7); }, { passive: false });
    addEventListener('keydown', (e) => { if (!game || mr.session || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k) { this.az = clamp(this.az + k[0], -1.25, 1.35); this.el = clamp(this.el + k[1], .04, 1.15); } if (e.key === 'm') game.menuKey(); });
  }
  ray() { this.rc.setFromCamera(this.nd, camera); this.p.o.copy(this.rc.ray.origin); this.p.d.copy(this.rc.ray.direction); this.p.pos.copy(this.p.o); }
  castPlanes(o, d) { this.rc.set(o, d); const h = this.rc.intersectObjects(room.surf, false)[0]; return h ? { t: h.distance, p: h.point.clone() } : null; }
  frame(dt) {
    const g = game, h = g?.hero, tall = camera.aspect < .8; let f = this.want || new V3(0, .52, -.5), D = this.wantD || 1.7; if (g && h) { if (g.seek) { f = new V3(0, .55, -.45); D = 2.15; } else if (g.aiming) { f = new V3(0, .42, -.4); D = 2.3; } else if (g.focus || g.tidying || g.flag.visible) { const c = g.focus || g.flag.position; f = c.clone().lerp(h.pos, h.pos.distanceTo(c) > .4 ? 0 : tall ? .46 : g.focus ? .24 : 0); f.y = c.y + .1; D = tall ? 1.1 : g.focus ? .84 : 1.05; } else if (g.homePos && !h.hover) { const far = h.pos.distanceTo(g.homePos) > .4; f = far && g.busy ? h.pos.clone() : g.homePos.clone().lerp(h.pos, tall ? .46 : .4); f.y += tall ? .08 : .12; D = tall ? Math.min(1.7, 1.08 + g.towns.size * .08) : Math.min(1.45, 1.04 + g.towns.size * .06); if (far && !g.busy) D = Math.max(D, .8 + h.pos.distanceTo(g.homePos) * .75); } else if (h.ch.pose === 'sit' && h.hover) { f = null; } else { f = h.pos.clone().add(new V3(0, .1, 0)); D = 1.0; } }
    if (f && !this.at0) { this.at0 = true; this.at.copy(f); this.dist = D; } if (f) { this.at.lerp(f, 1 - Math.exp(-2.6 * dt)); this.dist += (D - this.dist) * (1 - Math.exp(-2.6 * dt)); } const z = this.dist * this.zoom * (camera.aspect < .8 ? 1.35 : 1), c = Math.cos(this.el); camera.position.set(this.at.x + Math.sin(this.az) * c * z, this.at.y + Math.sin(this.el) * z, this.at.z + Math.cos(this.az) * c * z); camera.position.x = clamp(camera.position.x, -1.95, 2.6); camera.position.z = Math.max(camera.position.z, -1.5); camera.lookAt(this.at.x, this.at.y - .05, this.at.z); camera.updateMatrixWorld(); this.head.pos.copy(camera.position); camera.getWorldDirection(this.head.dir); this.ray();
    const p = this.p; p.hit = null; if (g && (g.aiming || g.tidying)) { const L = [...room.surf]; for (const q of room.piles) if (q) L.push(...q.items); const h2 = this.rc.intersectObjects(L, false)[0]; if (h2) { const m = h2.object, n = h2.face.normal.clone().transformDirection(m.matrixWorld); let pile = m.userData.pile; if (!pile) for (const q of room.piles) if (q && Math.hypot(q.group.position.x - h2.point.x, q.group.position.z - h2.point.z) < .2 && Math.abs(q.group.position.y - h2.point.y) < .12) pile = q; p.hit = { p: pile ? pile.group.position.clone() : h2.point.clone(), n, pile, item: m.userData.pile ? m : null }; if (p.hit.item) p.hit.p = g.tidying ? h2.point.clone() : p.hit.p; } renderer.domElement.style.cursor = p.hit?.pile ? 'pointer' : 'default'; } else { if (g && !g.busy && p.active && !p.onHero) { const o = this.rc.intersectObjects(room.piles.flatMap((q) => q?.items || []), false)[0]?.object.userData.pile; if (o) p.hit = { p: o.group.position.clone(), n: new V3(0, 1, 0), pile: o, item: null }; } renderer.domElement.style.cursor = g && h?.g.visible && g.tapHero(p) != null ? 'grab' : p.hit ? 'pointer' : 'default'; }
  }
  /** 札が 画面の はしで 切れない ように、よこへ 少し ずらす */
  fit(o, hw) { const v = o.position.clone().applyMatrix4(camera.matrixWorldInverse), m = Math.max(0, -v.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * .97 - hw), x = clamp(v.x, -m, m) - v.x; if (x) o.position.addScaledVector(v.setFromMatrixColumn(camera.matrixWorld, 0), x); }
  after() { const p = this.p; p.justDown = false; p.tap = false; p.drag *= .9; if (this.off && !--this.off) p.active = false; }
  hideSpots() { return [new V3(1.52, .34, -.8), new V3(.66, .9, -1.76), new V3(.36, .02, -1.55), new V3(-1.35, .34, -1.24), new V3(-1.62, .1, -1.32), new V3(1.05, .02, -1.12)]; }
  canShoot() { return true; } async anchor() { return null; } async restore() { return null; } forget() {} async drop(p) { return p; }
  async capture(hide, show) { hide(); camera.lookAt(game.flag.position); camera.updateMatrixWorld(); renderer.render(scene, camera); const s = renderer.domElement, c = document.createElement('canvas'); c.width = 960; c.height = Math.round((960 * s.height) / s.width); c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); const fy = THREE.MathUtils.degToRad(camera.fov), out = { url: c.toDataURL('image/jpeg', .82), w: c.width, h: c.height, cam: { pos: camera.position.clone(), quat: camera.quaternion.clone(), fy, fx: 2 * Math.atan(Math.tan(fy / 2) * camera.aspect) } }; show(); return out; }
}
const roomEnv = new RoomEnv();
Object.assign(mr, { canShoot: () => cam.ready, capture: async () => { const pos = mr.head.pos.clone(), quat = mr.head.quat.clone(), s = cam.shot(); s.cam = { pos, quat, fx: THREE.MathUtils.degToRad(72), fy: THREE.MathUtils.degToRad(58) }; return s; } });

// ── 題の 画面の うしろ ──
const T = { n: 1 }; // 自動の 試験で 早送りする ための 回数
let game = null, demo = null, clock = performance.now(), slow = 0, scaleLv = 0;
function startDemo() { stopDemo(); room.group.visible = true; scene.background = sky; const s = loadSave() || newSave(), t = new Town('home', s.home ? eraOf(s.points) : 2); t.group.position.set(...HOME); scene.add(t.group); const a = new Actor('mukumo', .19, scene); a.put(new V3(.24, HOME[1], -.47), -.2); a.ch.wear(s.wear); a.ch.pose = 'wave'; a.ch.look = camera.position; a.face = camera.position; room.group.updateMatrixWorld(); SLOTS.forEach((_, i) => { if (!s.towns.some((q) => q.slot === i)) room.addPile(i, 6, i + 1, false); else room.removePile(i); }); const extra = s.towns.filter((q) => q.slot != null).map((q) => { const w = new Town(q.kind, q.lv); w.group.position.set(...SLOTS[q.slot].p); scene.add(w.group); return w; }); demo = { t, a, extra, u: 0 }; /* 題の 文字の ない がわに、町と むくもを 大きく */ const n = s.towns.length * .05; if (innerWidth <= 640) { roomEnv.want = new V3(.1, .06, -.42); roomEnv.wantD = 1.4 + n; } else { roomEnv.want = new V3(-.31, .47, -.44); roomEnv.wantD = 1.2 + n; } }
function stopDemo() { if (!demo) return; demo.t.group.removeFromParent(); demo.a.g.removeFromParent(); demo.extra.forEach((e) => e.group.removeFromParent()); demo = null; roomEnv.want = roomEnv.wantD = null; }

function begin(env) { stopDemo(); audio.start(); FADE.value = 1; const save = loadSave() || newSave(); game = new Game({ scene, ui, env, save }); game.onSave = chip; ui.mr = env === mr; document.body.className = env === mr ? 'mr' : 'play'; key.intensity = env === mr ? 1.9 : .35; chip(); audio.level(save.towns.length); game.run(); }
function finish() { if (game) { game.dispose(); game = null; } ui.mr = false; ui.panel.visible = false; document.body.className = 'title'; audio.suspend(); key.intensity = .35; startDemo(); resume(); }
function chip() { const s = game?.save; if (s) $('chip').textContent = `${ERAS[eraOf(s.points + Math.min(4, Math.floor(s.love / 14)))]}　町 ${s.towns.length}`; }
function resume() { const s = loadSave(); $('cont').textContent = s?.home ? `つづきから：${ERAS[eraOf(s.points)]}・${s.days || 1}日め・町 ${s.towns.length}` : ''; }

async function startMR() {
  const b = $('goMR'); b.disabled = true; $('mrErr').textContent = ''; try { room.group.visible = false; scene.background = null; renderer.shadowMap.enabled = false; stopDemo(); audio.start(); await mr.start(); $('safe').close(); mr.onEnd = () => { renderer.shadowMap.enabled = true; room.group.visible = true; finish(); }; let n = 0; await new Promise((r) => { const f = () => { if (++n > 12 || !mr.session) r(); else mr.nextFrame().then(f); }; f(); }); if (mr.session) begin(mr); } catch (e) { console.warn(e); renderer.shadowMap.enabled = true; room.group.visible = true; startDemo(); $('mrErr').textContent = `MR を はじめられませんでした（${e.message || e}）`; } finally { b.disabled = false; }
}

// ── 1 コマ ──
function size() { if (renderer.xr.isPresenting) return; renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } addEventListener('resize', size); size();
renderer.setAnimationLoop((_, frame) => {
  const now = performance.now(), dt = Math.min(.05, (now - clock) / 1000), raw = now - clock; clock = now; TIME.value += dt; const xr = renderer.xr.isPresenting; if (xr) mr.frame(dt, frame); else roomEnv.frame(dt);
  if (demo) { demo.u += dt; roomEnv.az = Math.sin(demo.u * .22) * .32; demo.t.update(dt, demo.u); demo.extra.forEach((e) => e.update(dt, demo.u)); demo.a.ch.pose = demo.u % 9 < 3 ? 'wave' : 'stand'; demo.a.update(dt, camera.position); }
  for (let i = 0; i < T.n; i++) { if (game) game.update(dt); room.update(dt); ui.update(dt); } if (xr && game) ui.place(mr.head, game.quiet || game.hero.g.visible === false ? game.front(.8).setY(mr.head.pos.y - .22) : game.flag.visible ? game.flag.position.clone().add(new V3(0, .2, 0)) : game.hero.ch.topWorld(), dt, false, !!(game.aiming || game.seek)); if (!xr) roomEnv.after();
  // 重い ときは 毛の 層から 軽くする
  if (xr && game) { slow = slow * .985 + (raw > 17 ? .015 : 0); if (slow > .45 && scaleLv < 3) { scaleLv++; slow = 0; game.q = [1, .8, .6, .5][scaleLv]; } }
  renderer.render(scene, camera);
});

// ── ボタンと せってい ──
$('bMR').onclick = () => $('safe').showModal(); $('goMR').onclick = startMR; $('bRoom').onclick = () => begin(roomEnv); $('bSet').onclick = () => { openSet(); }; $('bHow').onclick = () => $('how').showModal(); document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
$('hMenu').onclick = () => game?.menuKey(); $('hLog').onclick = () => game?.fire({ id: 'log' }); $('hEnd').onclick = finish; const snd = () => { $('hSnd').textContent = audio.on ? '♪ オン' : '♪ オフ'; $('hSnd').setAttribute('aria-pressed', audio.on); }; $('hSnd').onclick = () => { audio.toggle(); snd(); }; snd();
function openSet() { $('key').value = keyStore.get(); $('useK').hidden = !keyStore.other() || keyStore.other() === keyStore.get(); $('keyMsg').textContent = ''; $('occ').checked = mr.occlude; $('set').showModal(); } const msg = (id, t, ok) => { $(id).textContent = t; $(id).className = ok ? 'ok' : 'ng'; };
$('useK').onclick = () => { $('key').value = keyStore.other(); msg('keyMsg', 'ことばタウンの キーを 入れました。「ほぞんして ためす」を 押してください', true); };
$('saveK').onclick = async () => { const k = $('key').value.trim(); keyStore.set(k); if (!k) return msg('keyMsg', 'キーを 消しました', true); msg('keyMsg', 'ためして います…', true); try { await testKey(k); msg('keyMsg', '✓ Gemini Decision 2 に つながりました', true); } catch (e) { msg('keyMsg', `✗ ${{ key: 'キーが 正しく ないか、この API に つかえません', network: 'ネットに つながりません', busy: 'こんで います。すこし まって ください' }[e.code] || 'つながりませんでした'}（${e.message}）`); } };
$('occ').onchange = () => { mr.occlude = $('occ').checked; };
$('camB').onclick = async () => { msg('camMsg', 'カメラの 許可を まって います…', true); try { const l = await cam.open(); $('camV').srcObject = cam.video.srcObject; $('camV').hidden = false; $('camV').play(); $('camT').hidden = false; msg('camMsg', `✓ 「${l || 'カメラ'}」に つながりました。下に へやが うつって いれば OK`, true); } catch (e) { msg('camMsg', `✗ カメラを つかえません（${e.name || ''} ${e.message || e}）。写真なしでも あそべます`); } };
$('camT').onclick = async () => { if (!keyStore.get()) return msg('camMsg', 'さきに API キーを ほぞんして ください'); if (!confirm('いま うつって いる 写真を 1枚、Google の Gemini に おくります。いいですか？')) return; try { const s = cam.shot(), t = performance.now(); msg('camMsg', 'しらべて います…', true); const r = await judge(s); msg('camMsg', `✓ ${((performance.now() - t) / 1000).toFixed(1)}秒：${r.found.length ? r.found.map((f) => `${f.kind} ${Math.round(f.p * 100)}%`).join('、') : 'ちらかった 物は 見つかりませんでした'}／片づき ${Math.round(r.tidy * 100)}%${r.danger.length ? '／注意 ' + r.danger.join('、') : ''}`, true); } catch (e) { msg('camMsg', `✗ ${e instanceof VisionError ? e.code : ''} ${e.message}`); } };
$('wipe').onclick = () => { if (confirm('国の 記録を ぜんぶ 消して、はじめから に しますか？')) { wipe(); $('set').close(); startDemo(); resume(); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.suspend(); else if (game) audio.resume(); });

// ── 起動 ──
(async () => {
  initOffline(({ state: st, done, total }) => { $('off').textContent = st === 'ready' ? '✈ ネットなしでも あそべます（写真の 判定は のぞく）' : st === 'caching' ? `保存中… ${done}/${total}` : ''; });
  await Promise.all([document.fonts.load('800 40px "Kenkoku Maru"', 'むくも').catch(() => {}), prebuild((v) => { $('bar').style.width = `${v * 100}%`; })]); key.intensity = .35; startDemo(); resume(); $('load').remove(); $('bRoom').disabled = false; const ok = await MR.supported(); $('bMR').disabled = !ok; $('bMR').querySelector('small').textContent = ok ? 'あなたの 部屋が 国に なる' : 'Meta Quest 3 / 3S の ブラウザで ひらいてね'; if (ok) $('bMR').classList.add('main'); else $('bRoom').classList.add('main'); $('camBox').hidden = !ok; window.app = { T, V3, scene, camera, renderer, mr, room, roomEnv, ui, cam, audio, get game() { return game; }, begin, finish };
})();
