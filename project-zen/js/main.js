// js/main.js — Project ZEN (docs/DESIGN.md): start-up, the WebXR session and the game loop.
//   1 hands and head → 2 time (how much you move) → 3 figures, needles, things in game time → 4 what touched what →
//   5 the recorder → 6 sound, vibration, light follow time → render
import * as THREE from 'three';
import { TIME, COLORS, BODY, PALM, HIT, FOE, ITEMS, GROUND, readParams } from './config.js';
import { TimeCtl, sat } from './time.js';
import { makeRng } from './rng.js';
import { buildWorlds, WORLDS } from './gfx/worlds.js';
import { loadModels } from './gfx/models.js';
import { shared } from './gfx/materials.js';
import { Sparks, Rings, Trail, BrushLine, makeVignette } from './gfx/fx.js';
import { HandState, HandView, readXRSource } from './input/hands.js';
import { Desktop } from './input/desktop.js';
import { Hitstop } from './feel/hitstop.js';
import { Haptics } from './feel/haptics.js';
import { AudioEngine } from './audio/engine.js';
import { Sfx } from './audio/sfx.js';
import { Music } from './audio/music.js';
import { Figure } from './game/figure.js';
import { Needle, Spray, Prints, Word, Orbs, PalmRing, Bubble, typefaces } from './game/parts.js';
import { Recorder } from './game/recorder.js';
import { Emblem, Bell, Enso, vertical } from './game/title.js';
import { Self } from './game/self.js';
import { Past, Ghost } from './game/ghost.js';
import { Cat } from './game/cat.js';
import { CHAPTERS, LIST, OLD, OLD_WORLDS, at, endlessWave } from './game/scenes.js';
import { Item } from './objects/items.js';
import { Tiles, perch } from './gfx/sky.js';
import { SPEC } from './objects/weapon-mesh.js';
import { t, english, setLang, missing } from './i18n.js';
import { Hanabi } from './gfx/hanabi.js';
import { Catching, CATCH } from './game/catch.js';

const params = readParams(), $ = (id) => document.getElementById(id), V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const rwT = (g) => g.hands.some((h) => h.auto && h.holding?.spec.spring && (h.holding.left ?? 1) > 0);   // is somebody turning the watch back?
const KEY = 'zen.v2', load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; if (s.best && !s.n24) for (const k of [22, 21]) if (s.best[k]) { s.best[k + 1] = s.best[k]; delete s.best[k]; } s.n24 = 1; if (!s.id) { const by = (o, n) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [n[k] || k, v])); s.best = by(s.best, OLD); s.mark = by(s.mark, OLD_WORLDS); s.fast = by(s.fast, OLD_WORLDS); s.at = OLD[s.at] || null; s.open = OLD_WORLDS[s.open] || null; s.id = 1; } return s; /* scene 21 is new: older best times move up by one. Then everything got a name, so that nothing moves any more */ } catch { return {}; } }, save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };
// closest distance between segments
function seg(p1, q1, p2, q2) {
  const d1 = V().subVectors(q1, p1), d2 = V().subVectors(q2, p2), r = V().subVectors(p1, p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), cl = (x) => Math.min(1, Math.max(0, x)); let s = 0, t = 0;
  if (a > 1e-9) { const c = d1.dot(r); if (e <= 1e-9) s = cl(-c / a); else { const b = d1.dot(d2), den = a * e - b * b; s = den > 1e-9 ? cl((b * f - c * e) / den) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = cl(-c / a); } else if (t > 1) { t = 1; s = cl((b - c) / a); } } } else if (e > 1e-9) t = cl(f / e);
  return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t));
}
const ROUND = ['blank', 'bamboo', 'station', 'roof', 'clock', 'sea', 'upside', 'night', 'snow'];   // 無尽 goes round these, four steps at a time
const TIPS = {
  veil: { xr: '動くと、雪にまぎれる。足跡を見て、止まる', pc: '動くと、雪にまぎれる。足跡を見て、止まる' },
  rain: { xr: '止まった雨を、手で強く払う。粒が、弾になって飛ぶ', pc: '左クリックで、雨を払う。粒が、弾になって飛ぶ' },
  watch: { xr: '時計を握り、トリガーを引いたまま動くと、時が戻る', pc: '時計を取り、Q を押したまま動くと、時が戻る' },
  cat: { xr: '時計で、斬られる前まで戻す', pc: '時計を取り、Q を押したまま動く。斬られる前まで' },
  twin: { xr: '二人は、同時に砕く。戻せば、さっきの自分が隣で撃つ', pc: '二人は、同時に砕く。戻せば、さっきの自分が隣で撃つ' },
  wave: { xr: '波は、あなたの動きで来る。時計で、海へ戻す', pc: '波は、あなたの動きで来る。時計を取り、Q で海へ戻す' },
  lamp: { xr: '灯を高く上げるほど、遠くまで見える', pc: '灯は左手に。右ボタンで高く上げると、遠くまで見える' }, rin: { xr: '鈴を振ると、音の届いた所が見える', pc: '鈴は左手に。Q で鳴らすと、音の届いた所が見える' }, dark: { xr: '砕くたび、灯がともる', pc: '砕くたび、灯がともる' },
  catch: { xr: '飛んでいる弾を、手を握ってつかむ。投げれば、返る', pc: '弾を見て、左クリックでつかむ。もう一度で投げ返す' },
  dew: { xr: '手を握って、雨を集める。大きいほど、広く弾ける', pc: '左クリックで雨をつかむ。見まわすと大きくなり、もう一度で投げる' },
  hanabi: { xr: '火の粉をつかんで、投げる', pc: '火の粉を見て左クリックで取る。もう一度で投げる' },
  toss: { xr: '雲に落ちる前に、つかむ', pc: '雲に落ちる前に、見て左クリックで取る' },
  poles: { xr: '押せば、落ちる', pc: '押せば、落ちる。拳を掌で止めても、落ちる' }, gate: { xr: '同じ形になって、くぐる', pc: 'A と D で横へ、C でしゃがんで、くぐる' }, tiles: { xr: '朱い石は、落ちる。次の石へ', pc: '朱い石は、落ちる。WASD で次の石へ' },
  flip: { xr: '動いているあいだだけ、止まる', pc: '動いているあいだだけ、止まる' }, daruma: { xr: '見られているあいだは、動かない', pc: '見られているあいだは、何も押さない' },
  choose: { xr: 'ひとつ、つかむ', pc: 'ひとつ、見て左クリックで取る' },
  ceil: { xr: '上の敵を砕くと、硝子が下の敵に降る', pc: '上の敵を砕くと、硝子が下の敵に降る' }, gong: { xr: '鐘に当てると、響きが弾を消す', pc: '鐘に当てると、響きが弾を消す' },
  train: { xr: '列車は、弾を遮る。線路の上の敵は、砕ける', pc: '列車は、弾を遮る。線路の上の敵は、砕ける' },
  bamboo: { xr: '竹も斬れる。倒れた先の敵は、砕ける', pc: '刀を持ったまま竹を見て左クリック ・ 倒れた先の敵は砕ける' }, pendulum: { xr: '振り子は、あなたの動きで来る', pc: '振り子は、あなたの動きで来る' },
  dodge: { xr: '朱い針の線から、体をずらす', pc: 'WASD で体をずらす ・ 止まれば時も止まる' }, punch: { xr: '握って、突く', pc: '近づいたら、左クリックで突く' },
  throw: { xr: '石を握って、腕を振って離す', pc: '石を見て左クリックでつかむ。もう一度で投げる' }, palm: { xr: '針へ掌を向ける（トリガー）', pc: '針を見て、右ボタンを押し続ける' },
  gun: { xr: '銃を握って、トリガー。弾が切れたら投げる', pc: '銃を見て左クリックで取る。もう一度で撃つ' }, star: { xr: '手裏剣は、振って離すだけ。貫いて飛ぶ', pc: '左クリックで取り、左クリックで投げる。貫いて飛ぶ' },
  fan: { xr: '投げた鉄扇は、手に戻る', pc: '投げた鉄扇は、手に戻る' }, bow: { xr: '弓を握り、もう一方の手で弦をつかんで引く', pc: '弓を取り、左クリックで射る' }, bomb: { xr: '集まっている所へ', pc: '集まっている所へ' }, hush: { xr: '投げた所だけ、時が止まる', pc: '投げた所だけ、時が止まる' },
  push: { xr: '止めた針を、前へ突き出して返す', pc: '止めたまま、左クリックで撃ち返す' }, guard: { xr: '一撃目は盾が割れる。もう一撃', pc: '一撃目は盾が割れる。もう一撃' }, master: { xr: '一つずつでは、止められる。続けて、三つより多く', pc: '一つずつでは、止められる。続けて、三つより多く' },
};

class Game {
  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(innerWidth, innerHeight); r.xr.enabled = true; r.xr.setReferenceSpaceType('local-floor'); r.toneMapping = THREE.NeutralToneMapping; $('stage').appendChild(r.domElement);
    const s = this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.04, 420);
    this.rig = new THREE.Group(); s.add(this.rig); this.rig.add(this.camera); this.rawHead = { pos: V(), quat: new THREE.Quaternion() };
    this.world = buildWorlds(s, r); this.world.set('blank');
    this.store = load(); this.rng = makeRng(params.seed ?? (Date.now() & 0xffff) + 1);
    this.time = new TimeCtl(); this.hitstop = new Hitstop(); this.haptics = new Haptics(); this.audio = new AudioEngine(); this.sfx = new Sfx(this.audio); this.music = new Music(this.sfx);
    this.head = { pos: new THREE.Vector3(0, 1.6, 0), quat: new THREE.Quaternion(), fwd: new THREE.Vector3(0, 0, -1) }; this.headPrev = V().copy(this.head.pos);
    this.hands = [new HandState('left'), new HandState('right')]; this.views = [new HandView(s, 'left'), new HandView(s, 'right')];
    this.palms = [0, 1].map(() => ({ ring: new PalmRing(s, PALM.radius), energy: 1, on: false, held: [], pos: V(), dir: V(), spent: false }));
    this.sparks = new Sparks(s, 700); this.rings = new Rings(s); this.trails = [new Trail(s), new Trail(s)]; this.vignette = makeVignette(); this.camera.add(this.vignette);
    this.hanabi = new Hanabi(s); this.circle = new Enso(s); this.circle.set(0); this.self = new Self(s);
    this.lines = Array.from({ length: 6 }, () => new BrushLine(s, COLORS.shu, 1, 0.003));
    this.say = new Word(s, 0.2, 'title'); this.tip = new Word(s, 0.078, 'text'); this.koan = new Word(s, 0.42, 'koan'); this.gloss = new Word(s, 0.3, 'gloss'); this.emblem = new Emblem(s); this.bell = new Bell(s); this.enso = new Enso(s); this.sit = 0; this.eyeY = 1.6; this.ptr = 0; this.idleT = 1; this.orbs = new Orbs(s); this.rec = new Recorder(s);
    this.foes = []; this.needles = []; this.items = []; this.bubbles = []; this.spray = new Spray(s); this.prints = new Prints(s); this.falls = []; this.ghosts = []; this.past = new Past(); this.cat = null; this.ties = [0, 1].map(() => new BrushLine(s, COLORS.ai, 1, 0.004)); this.pulse = 0; this.log = []; this.clock = 0; this.T = TIME.Tmin; this.hurtPulse = 0; this.bPrev = [false, false];
    this.desktop = new Desktop(r.domElement); this.desktop.free = params.test; this.mode = 'none'; this.state = 'title'; this.manual = false; this.last = performance.now();
    this.haptics.alt = () => {}; addEventListener('pointermove', (e) => { this.ptr += Math.hypot(e.movementX || 0, e.movementY || 0); this.look = (e.clientX / innerWidth - 0.5); }); this.titleScene();
    addEventListener('resize', () => { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); r.setSize(innerWidth, innerHeight); if (this.state === 'title') this.placeTitle(this.emblem.k); });
    r.setAnimationLoop((t, f) => { const n = performance.now(), dt = Math.min(TIME.dtMax, Math.max(1e-4, (n - this.last) / 1000)); this.last = n; if (!this.manual || f) this.step(dt, f); r.render(s, this.camera); });
  }
  note(type, o = {}) { this.log.push({ type, t: +this.clock.toFixed(2), gt: +(this.sceneT || 0).toFixed(2), ...o }); if (this.log.length > 600) this.log.splice(0, 200); }

  // ---------- sessions ----------
  async enterVR() {
    this.audio.start(); const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
    s.addEventListener('end', () => this.title()); await this.renderer.xr.setSession(s); try { this.renderer.xr.setFoveation(1); } catch { /* */ }
    this.mode = 'xr'; this.centred = false; $('start').classList.add('hidden'); this.emblem.hide(); this.wait = 'hub';
  }
  startPC() { this.audio.start(); this.eyeY = 1.6; this.mode = 'pc'; this.desktop.enabled = true; this.desktop.reset(); $('start').classList.add('hidden'); $('help').classList.remove('hidden'); this.lock(); this.emblem.show(new THREE.Vector3(0, 1.6, -1.5), 1.2, this.head.pos, 1); this.emblem.burst(); this.sfx.bell(new THREE.Vector3(0, 1.6, -1), 0.5); this.play(this.on); }
  lock() { try { this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* headless */ } }
  title() { this.mode = 'none'; this.state = 'title'; this.desktop.enabled = false; this.clearScene(); this.orbs.clear(); this.rec.hide(); this.say.opacity = this.tip.opacity = 0; Word.night = false; this.rig.position.set(0, 0, 0); this.rig.quaternion.identity(); this.titleScene(); $('start').classList.remove('hidden'); $('help').classList.add('hidden'); try { document.exitPointerLock?.(); } catch { /* */ } }
  // the page: rain over a city at its own speed, then it stops; it moves on only as far as you move the pointer, and out of
  // the hanging drops comes the character 禅
  titleScene() { this.koan.opacity = 0; this.bell.hide(); this.enso.set(0); this.world.set('roof'); this.world.clear(true); this.titleT = 0; this.placeTitle(0); }
  placeTitle(k) { const wide = innerWidth > innerHeight * 1.1; this.emblem.show(new THREE.Vector3(wide ? 1.0 : 0, wide ? 2.0 : 2.45, -3.2), wide ? 2.5 : 1.5, new THREE.Vector3(wide ? 0.35 : 0, 1.7, 0), k); }
  // VR begins in a world that does not wait for you: rain, a city, and a bell that keeps ringing. Take hold of it.
  intro() { this.state = 'intro'; this.clearScene(); this.rec.hide(); this.emblem.hide(); this.world.set('roof'); this.world.clear(true); this.music.set('blank'); this.recentreNow(); const h = this.head.pos; this.bell.show(h.clone().add(new THREE.Vector3(0, -0.16, -0.48))); this.words('', '鐘を、つかんで止める'); this.inscribe(CHAPTERS[0].koan); this.note('intro'); }
  stopBell(h) { this.bell.held = true; this.introDone = true; this.sfx.catchBell(this.bell.pos); this.hitstop.trigger('heavy'); this.haptics.play('both', 'stop'); this.haptics.play(h.idx, 'push'); this.rings.spawn(this.bell.pos, this.head.pos, 0.6, 0.9); this.sparks.burst(this.bell.pos, 30, 1.2, new THREE.Color(0xffffff), null, 0.6, 0.012); this.note('stopbell'); this.hub(true); this.inscribe(['動いているのは', 'あなたの心だ']); }
  // calligraphy standing in the world, off to the left
  inscribe(cols, x = this.world.name === 'blank' ? -4.15 : -3.3) { this.koan.set(vertical(cols)); this.gloss.set(english() ? t(cols.join(' ')) : ''); const h = this.head.pos, k = this.world.rail ? 0.68 : 1; this.koan.at(new THREE.Vector3(h.x + x * k, h.y + 1.0, h.z - 6.4 * k), new THREE.Vector3(h.x, h.y + 0.8, h.z)); this.gloss.at(this.koan.mesh.position.clone().add(new THREE.Vector3(0, -this.koan.mesh.scale.y * this.koan.fit[1] - this.gloss.mesh.scale.y * this.gloss.fit[1] - 0.16, 0)), new THREE.Vector3(h.x, h.y + 0.8, h.z)); this.koan.opacity = 0.92; }
  // the way you face becomes "ahead", where you stand the centre
  recentre() {
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.rawHead.quat), yaw = Math.atan2(-f.x, -f.z), q = new THREE.Quaternion().setFromAxisAngle(Y, -yaw);
    this.rig.quaternion.copy(q); this.rig.position.set(-this.rawHead.pos.x, 0, -this.rawHead.pos.z).applyQuaternion(q); this.rig.updateMatrixWorld(true); this.time.reset(); for (const h of this.hands) { h.history.length = 0; h.prevSource = 'none'; }
  }
  toRig(h) { const q = this.rig.quaternion, t = this.rig.position; h.pos.applyQuaternion(q).add(t); h.quat.premultiply(q); h.aimQuat?.premultiply(q); h.palmNormal.applyQuaternion(q); h.edgeDir.applyQuaternion(q); h.fingerDir.applyQuaternion(q); if (h.joints) for (const k in h.joints) h.joints[k] = V().fromArray(h.joints[k]).applyQuaternion(q).add(t).toArray(); }

  // ---------- choosing: orbs at your hands ----------
  // where you are (a scene), and the furthest world that is open to you
  get on() { return Math.max(0, at(this.store.at)); }
  get open() { return Math.max(0, CHAPTERS.findIndex((c) => c.world === this.store.open), LIST[this.on].chapter); }
  unlock(c) { if (c > CHAPTERS.findIndex((w) => w.world === this.store.open)) this.store.open = CHAPTERS[c].world; }
  yawOfHead() { return Math.atan2(-this.head.fwd.x, -this.head.fwd.z); }
  hub(frozen = false) {
    this.state = 'hub'; Word.night = !frozen && LIST[this.on].world === 'night'; this.clearScene(); this.rec.hide(); this.koan.opacity = 0; this.music.set('blank'); if (!frozen) { this.bell.hide(); this.world.set(LIST[this.on].world); if (this.mode === 'xr') this.recentreNow(); }
    const no = this.on, open = this.open, sp = [{ id: 'go', label: no ? t('つづき　{0}', t(CHAPTERS[LIST[no].chapter].name)) : t('はじめる'), big: true, ghost: true, r: 0.13, off: [0, -0.1, 0.5] }];
    const ids = CHAPTERS.map((c, i) => [i, c.name]).filter(([i]) => i <= open); if (ids.length > 1) ids.forEach(([i, n], k) => {   // the worlds in an arc below you; more than seven of them: in two rows, the second one nearer and lower
      const c = CHAPTERS[i], two = ids.length > 7, half = Math.ceil(ids.length / 2), row = two && k >= half ? 1 : 0, len = two ? (row ? ids.length - half : half) : ids.length, a = ((row ? k - half : k) - (len - 1) / 2) * (row ? 0.36 : 0.3), xr = this.mode === 'xr', R = row ? 0.4 : 0.54 - (two ? 0 : 0.04), m = this.store.mark?.[c.world];
      sp.push({ id: 'ch' + i, label: this.store.done && !this.store.been?.[c.world] && !OLD_WORLDS.includes(c.world) ? t(n) + '\n' + t('はじめて') : t(n), color: c.hue, rings: [m?.brush, m?.bare], off: [Math.sin(a) * R, (xr ? -0.53 : -0.86) - (row ? 0.14 : 0), Math.cos(a) * R + (xr ? 0.02 : -0.02)] }); });
    if (this.store.done || open >= 3) sp.push({ id: 'endless', label: t('無尽') + (this.store.endless ? ' ' + this.store.endless : ''), color: COLORS.ai, off: [0.3, -0.24, 0.36] });
    this.offer(sp); this.words(this.mode === 'pc' ? '見て、クリック' : '触れて、砕く', ''); this.emblem.show(this.orbs.list[0].m.position, 0.38, this.head.pos, 0);
  }
  recentreNow() { this.recentre(); this.head.pos.copy(this.rawHead.pos).applyQuaternion(this.rig.quaternion).add(this.rig.position); this.head.quat.copy(this.rawHead.quat).premultiply(this.rig.quaternion); this.head.fwd.set(0, 0, -1).applyQuaternion(this.head.quat); }
  pick(id) {
    this.sfx.select(); this.haptics.play('both', 'select'); if (this.state === 'hub') { if (id === 'go') { this.emblem.burst(); this.sfx.shatterCup(this.head.pos); this.haptics.play('both', 'push'); } else this.emblem.hide(); } this.bell.hide(); this.koan.opacity = 0; this.orbs.clear(); this.rec.hide(); this.note('pick', { id });
    if (id === 'go') this.play(this.on); else if (id.startsWith('ch')) this.play(LIST.findIndex((s) => s.chapter === +id.slice(2)));
    else if (id === 'endless') this.play(-1); else if (id === 'next') this.play(this.no + 1); else if (id === 'again') this.play(this.endless ? -1 : LIST.findIndex((s) => s.chapter === this.def.chapter)); else if (id === 'hub') this.hub(); else if (id === 'resume') this.resume();
  }
  words(text, tip, head = '') { text = t(text); tip = t(tip); this.say.set(text, head); this.tip.set(tip || ''); this.sayT = 0; const f = V().set(0, 0, -1), h = this.head.pos; const over = ['show', 'end'].includes(this.state); this.say.at(h.clone().addScaledVector(f, 2.1).add(new THREE.Vector3(0, this.world.name === 'snow' && !over ? 0.1 : 0.5 /* in the snow a bell hangs up there */, 0)), h); const n = String(tip || '').split('\n').length; /* once it is over there are things to touch down there: what it came to is written right under the title */ this.tip.at(h.clone().addScaledVector(f, over ? 2.1 : 1.5).add(new THREE.Vector3(0, over ? 0.36 - 0.044 * n : -0.52, 0)), h); this.say.opacity = 1; this.tip.opacity = tip ? 1 : 0; for (const m of [this.say.mesh, this.tip.mesh]) m.material.depthTest = this.mode === 'xr'; /* on a flat screen what you hold must not cover the words */ }

  // ---------- scenes ----------
  // on: the next scene follows in the same place, so what is falling goes on falling, and what you held comes apart in your hand
  clearScene(on = false) { this.falls = []; for (const q of this.ghosts) q.remove(); this.ghosts = []; this.past.clear(); this.cat?.remove(); this.cat = null; this.brink = null; this.film = 0; for (const l of this.ties) l.hide(); this.spray.clear(); this.hanabi.clear(); if (!on) this.prints.clear(); if (on) for (const i of this.items) if (i.alive) { this.sparks.burst(i.pos, 16, 0.7, new THREE.Color(COLORS.ai), new THREE.Vector3(0, 0.5, 0), 0.9, 0.014); this.sfx.kintsugi(i.pos, 0); } const falling = on ? this.foes.filter((f) => f.dead && !f.gone) : []; this.foes = this.foes.filter((f) => !falling.includes(f)); this.back = null; this.glass = null; this.quiet = false; this.circle.set(0); for (const f of this.foes) f.remove(); for (const n of this.needles) n.remove(); for (const i of this.items) i.remove(); for (const b of this.bubbles) b.remove(); this.bubbles = []; this.pulse = 0; this.foes = falling; this.needles = []; this.items = []; for (const h of this.hands) { h.holding = null; h.stuck = null; h.nock = null; } for (const p of this.palms) { p.held = []; p.energy = 1; p.spent = false; } for (const l of this.lines) l.hide(); }
  // no: a scene, by its number or its name; −1: 無尽
  play(no, keep = false) {
    if (typeof no === 'string') no = at(no);
    this.endless = no < 0; this.no = no; if (this.endless && !keep) { this.wave = 1; this.store.endlessWas = this.store.endless || 0; }
    const def = this.def = this.endless ? { ...endlessWave(this.wave, this.rng), world: ROUND[(this.wave * 4) % ROUND.length], chapter: CHAPTERS.length - 1, lv: 6, index: 0, lit: 0.35 } : LIST[no]; if (this.endless && def.world === 'snow' && this.wave > 8) def.foes = def.foes.map((q, i) => i % 2 && q.k !== 'master' ? { ...q, veil: true } : q); if (this.endless && def.world === 'upside') { def.tower = 4; def.foes = def.foes.map((q, i) => i % 2 && ['throw', 'gun', 'smg', 'star', 'fan'].includes(q.k) ? { ...q, a: q.a * 0.35, d: 7.2, enter: 'grow', ceil: true } : q); }
    if (!keep) { this.rec.clear(); this.lived = 0; this.whole = !this.endless && def.index === 0; this.run = { hits: 0, held: 0 }; this.sat = false; } this.begin(def, keep);
  }
  begin(def, on = false) {
    this.clearScene(on && def.world === this.world.name); this.orbs.clear(); this.state = 'play'; this.sceneT = 0; this.shattered = 0; this.faith = null; this.blown = false; this.gazed = 0; this.halfSaid = false; Word.night = def.world === 'night'; this.prints.marks = def.world === 'snow'; this.world.set(def.world); this.world.clear(false); this.music.set(def.world);
    this.queue = def.foes.map((f) => def.world === 'sky' ? perch(f) : f).map((f) => ({ at: 0, after: 0, ...f, first: (f.first ?? 0.3) + 0.25 * this.ease })); this.shots = (def.shots || []).slice(); this.total = def.foes.length; this.time.reset(); this.time.prevHead = null;
    const o = this.head.pos, base = new THREE.Vector3(o.x, o.y, o.z);
    this.twin = !!def.twin || this.endless; if (def.cat) this.cat = new Cat(this.scene, o.x + def.cat[0], o.z + def.cat[1]); this.film = def.film || 0; if (!def.film) this.lay(def.items); this.fest = def.hanabi ? { next: 0, n: 0, every: def.hanabi } : null; this.up = def.toss ? def.toss.slice() : null; this.nextUp = 0; if (this.up) this.tosses();
    for (const sh of this.shots) { const p = new THREE.Vector3(...sh.from), aim = this.head.pos.clone(); aim.x += 0.14 * Math.max(0, this.ease - 1) * (sh.from[0] > 0 ? 1 : -1); /* hit again and again: they go by, closer to your ear than to your face */ if (sh.to) aim.copy(this.head.pos).add(new THREE.Vector3(...sh.to)); /* one that goes by, within reach */ const n = new Needle(this.scene, p, aim.sub(p), sh.v, 'foe', null, sh.style || 'needle'); n.flown = sh.flown || 0; n.sync(); this.needles.push(n); }
    this.chosen = false; this.world.reset(this.ease ? { ...def, wave: def.wave && def.wave * (1 + 0.12 * this.ease), tiles: def.tiles && { ...def.tiles, every: def.tiles.every * (1 + 0.15 * this.ease) }, gates: def.gates && { ...def.gates, v: def.gates.v * (1 - 0.08 * this.ease) } } : def, this.eyeY); this.rec.mark(); if (!def.choice) this.spawn(); this.sit = 0; this.enso.set(0); this.bell.hide(); if (!this.endless && def.index === 0) this.inscribe(CHAPTERS[def.chapter].koan); else this.koan.opacity = 0; const tip = TIPS[def.tip], head = this.endless ? t('無尽') : t('{0}　{1}', t(CHAPTERS[def.chapter].name), english() ? def.index + 1 : '一二三四五六七八九'[def.index]), say = this.endless ? t('{0} の波', this.wave) + (def.form ? (english() ? ': ' : '　') + t(def.form) : '') : def.say; this.words(say, tip ? tip[this.mode === 'xr' ? 'xr' : 'pc'] : '', head); if (!this.endless && this.lostAt === def && this.lost >= 4) this.words(say, this.mode === 'xr' ? '腰を下ろして、動かない。それでもいい' : 'C でしゃがんで、動かない。それでもいい', head); if (this.endless && this.store.endlessWas && this.wave === this.store.endlessWas + 1) this.words(say, 'ここから先は、はじめて', head); this.note('scene', { no: this.no });
    if (!this.endless && this.mode !== 'none') { this.store.at = def.id; (this.store.been ||= {})[def.world] = 1; this.unlock(def.chapter); save(this.store); }
  }
  // things that hang within reach
  lay(list = []) { const o = this.head.pos; for (const [t, x, y, z] of list) { const it = new Item(this.scene, t, new THREE.Vector3(o.x + x, o.y + y, o.z + z), 0); it.rest = true; if (it.isBlade || it.spec.aim) it.quat.copy(this.restPose(it)); this.items.push(it); } }
  // 無尽: things hang before you; nobody comes until you have taken one of them (or have waited 6 s of the world)
  choosing() {
    const h = this.hands.find((q) => q.holding); if (!h && this.sceneT < 6) return; this.chosen = true; const it = h?.holding; for (const o of this.items.slice()) if (o !== it) { this.sparks.burst(o.pos, 14, 0.8, new THREE.Color(COLORS.ai), null, 0.6, 0.014); o.remove(); } this.items = it ? [it] : [];
    if (it?.type === 'star') for (let i = 0; i < 3; i++) { const s = new Item(this.scene, 'star', this.head.pos.clone().add(new THREE.Vector3(-0.3 + i * 0.1, -0.36, -0.42)), 0); s.rest = true; this.items.push(s); }
    for (const q of this.queue) q.at += this.sceneT; this.note('choose', { item: it?.type || null }); this.spawn();
  }
  spawn() { const rl = this.world.rail; for (const q of this.queue.slice()) if (this.sceneT >= q.at && this.shattered >= q.after) { const a = (q.a || 0) * Math.PI / 180, d = q.d || 4; if (rl && rl.band(-Math.cos(a) * d, 0.3) && rl.over(Math.sin(a) * d, 2.5)) continue; this.queue.splice(this.queue.indexOf(q), 1); this.foes.push(new Figure(this.scene, q, this.rng)); this.sfx.kintsugi(this.foes.at(-1).pos.clone().setY(1), 0); } }

  // 命拾い: with a watch in your hand that still has time in it, the blow stops where it is, a hair before you. Turn it back
  hit(at, why) {
    if (this.state !== 'play' || this.god) return; if (this.brink) return 'brink';
    if (!['retry', 'cat'].includes(why) && this.hands.some((h) => h.holding?.spec.spring && (h.holding.left ?? h.holding.spec.spring) > 0.25)) { this.brink = { t: 0, at: at.clone(), why }; this.hurtPulse = 0.7; this.haptics.play('both', 'stop'); this.sfx.graze(at); this.sfx.catchBell(at); this.rings.spawn(at, this.head.pos, 0.1, 0.8); this.words('まだ、戻せる', this.mode === 'xr' ? '時計のトリガーを引いたまま、動く' : 'Q を押したまま、動く'); this.note('brink', { why }); return 'brink'; }
    return this.fallen(at, why);
  }
  // you had it, and let it go
  waver(dt) { const b = this.brink; b.t += dt; if (b.t < 20 && this.hands.some((h) => h.holding?.spec.spring && h.holding.left !== 0)) return; this.brink = null; this.fallen(b.at, b.why); }
  fallen(at, why) {
    this.state = 'dead'; this.deadT = 0; this.deaths = (this.deaths || 0) + 1; this.lost = this.lostAt === this.def ? this.lost + 1 : 1; this.lostAt = this.def; if (this.run) this.run.hits++; this.note('hit', { why });
    this.hurtPulse = 1; this.haptics.play('both', 'hurt'); this.sfx.hurt(at); this.sparks.burst(at.clone().addScaledVector(this.head.fwd, 0.6), 60, 1.6, new THREE.Color(COLORS.shu), null, 1, 0.014); this.orbs.clear(); this.enso.set(0); this.words(why === 'cat' ? '猫は、戻らない' : '念', '');
  }
  afterHit(dt) {
    this.deadT += dt; if (this.deadT < 0.45) return;
    if (!this.rewinding) { this.rewinding = true; this.rec.startRewind(); for (const f of this.foes) { f.rig.group.visible = false; if (f.pane) f.pane.visible = false; } for (const n of this.needles) n.group.visible = false; this.spray.clear(); for (const l of this.lines) l.hide(); this.sfx.graze(this.head.pos); }
    if (this.rec.rewind(dt)) { this.rewinding = false; if (this.endless) { this.finishEndless(); return; } this.begin(this.def); }
  }
  // how long it took you to live through it: 14 seconds of the world, and all the time you stood still in between
  howLong() { const s = Math.round(this.lived || 0), m = Math.floor(s / 60); const w = this.rec.seconds.toFixed(1); return m ? t('{0} 秒を、{1} 分 {2} 秒かけて', w, m, s % 60) : t('{0} 秒を、{1} 秒かけて', w, s); }
  finishEndless() { const old = this.store.endlessWas || 0, best = Math.max(this.store.endless || 0, this.wave - 1); this.store.endless = best; save(this.store); this.clearScene(); this.state = 'show'; this.words(t('{0} 波', this.wave - 1), this.wave - 1 > old ? old ? t('いちばん遠く（これまで {0} 波）', old) : 'いちばん遠く' : this.wave - 1 === old ? 'いちばん遠くと、同じ' : t('いちばん遠くまで、あと {0} 波', best - this.wave + 1)); this.offer([{ id: 'again', label: t('もう一度'), big: true, color: 0xff5a3c, off: [0.1, -0.32, 0.42] }, { id: 'hub', label: t('もどる'), off: [-0.24, -0.34, 0.38] }]); }
  cleared() {
    this.state = 'clear'; this.clearT = 0; this.world.daruma?.finish(); if (this.def.dawn) this.words('夜が、明ける', ''); this.hitstop.trigger('heavy'); this.sfx.finish(this.head.pos); this.note('clear', { no: this.no, gt: this.sceneT });
    if (!this.endless) { const b = this.store.best ||= {}; const t = +this.sceneT.toFixed(2); const id = this.def.id; this.record = !b[id] || t < b[id]; if (this.record) b[id] = t; save(this.store); }
  }
  afterClear(dt) {
    const t0 = this.clearT; this.clearT += dt; if (this.quiet && t0 < 1.5 && this.clearT >= 1.5) this.wordsThere('自他不二', '', this.quiet);   // once he has gone up
    if (this.clearT < (this.quiet ? 4.6 : this.def.dawn ? 4.4 : this.def.daruma ? 2.4 : this.foes.some((f) => f.rig.wreck?.hit.by === 'cut' && f.rig.wreck.t < 0.3) && (this.def.last || this.endless) ? 2.4 : 1.15)) return;
    if (this.endless) { this.wave++; this.store.endless = Math.max(this.store.endless || 0, this.wave - 1); save(this.store); this.play(-1, true); return; }
    if (!this.def.last) { this.play(this.no + 1, true); return; }
    // the end of a world: your bout, in miniature, at its true speed
    this.clearScene(); this.state = 'show'; if (this.def.dawn) Word.night = false; /* it is day now: dark letters again */ const end = this.no === LIST.length - 1; if (end) { this.store.done = true; this.store.at = LIST[0].id; } else if (this.no >= 0) this.store.at = LIST[this.no + 1].id; this.unlock(Math.min(CHAPTERS.length - 1, this.def.chapter + 1)); save(this.store);
    const deed = this.marks(); if (end) return this.ending(deed);
    const c = this.def.chapter, W = this.def.world, sec = +this.rec.seconds.toFixed(1), was = (this.store.fast ||= {})[W], better = this.whole && was && sec < was; if (this.whole && !(was <= sec)) { this.store.fast[W] = sec; save(this.store); } const best = this.store.fast[W];
    this.rec.startDiorama(this.head.pos.clone().add(new THREE.Vector3(0, -0.36, -0.66))); this.words(this.howLong(), (deed ? deed + '\n' : better ? t('いちばん短い　') : '') + t('「{0}」 {1}', t(CHAPTERS[c].koan.join(' ')).replace('\n', ' '), t(CHAPTERS[c].src)));
    this.offer([end ? { id: 'endless', label: t('無尽'), big: true, color: 0xff5a3c, off: [0.27, -0.34, 0.36] } : { id: 'next', label: t('次へ\n{0}', t(CHAPTERS[this.def.chapter + 1].name)), big: true, color: 0xff5a3c, off: [0.27, -0.34, 0.36] }, { id: 'again', label: best ? t('もう一度\n最短 {0} 秒', best) : t('もう一度'), off: [-0.27, -0.34, 0.36] }, { id: 'hub', label: t('もどる'), off: [-0.36, -0.2, 0.32] }]);
  }
  // a whole world lived through in one stroke (never broken), or with nothing in your hands: a ring stays around its orb. Says what is new, or what is near
  marks() {
    if (!this.whole || this.sat) return ''; const c = this.def.world, m = (this.store.mark ||= {})[c] ||= {}, { hits, held } = this.run, now = [!hits && !m.brush && '一筆　一度も砕けずに', !held && !m.bare && '素手　何も持たずに'].filter(Boolean);
    if (!hits) m.brush = 1; if (!held) m.bare = 1; save(this.store); this.note('marks', { c, brush: !hits, bare: !held }); if (now.length) { this.sfx.kintsugi(this.head.pos, 0.3); return now.map((x) => t(x)).join('\n'); }
    return !m.brush && hits < 3 ? t('砕けたのは {0} 度。なければ、一筆', hits) : m.brush && !m.bare ? t('次は、何も持たずに') : '';
  }
  // the bell is struck once more; the city and the rain go on as before. All of it took one breath.
  ending(deed = '') { this.state = 'end'; Word.night = false; this.endT = 0; this.world.set('roof'); this.world.clear(true); this.music.set('blank'); const h = this.head.pos; this.bell.show(h.clone().add(new THREE.Vector3(0, -0.1, -0.7)), 0.03); this.sfx.bell(this.bell.pos, 0.9, 6, 392); this.haptics.play('both', 'stop'); this.words(this.sat ? '坐して、終わる' : 'ひと息の、あいだのこと', deed); this.inscribe(['日日是好日']); this.note('end', { sat: !!this.sat }); }
  afterEnd(dt) { const a = this.endT; this.endT += dt; if (a < 5 && this.endT >= 5) this.offer([{ id: 'endless', label: t('無尽'), big: true, color: 0xff5a3c, off: [0.27, -0.34, 0.36] }, { id: 'hub', label: t('もどる'), off: [-0.27, -0.32, 0.36] }]); }
  // sit down and keep still, and a circle closes around you. Nothing that comes at you was ever anyone else.
  sitting(dt) {
    if (this.endless) return;
    const low = this.head.pos.y < this.eyeY * 0.76, on = low && this.time.still; this.sit = on ? this.sit + dt : Math.max(0, this.sit - dt * 3); this.enso.set((this.sit - 1.5) / 9, this.head.pos); if (this.sit < 10.5) return;
    this.glass = null; this.circle.set(0); this.state = 'sat'; this.satT = 0; this.sat = true; this.queue = []; for (const n of this.needles) this.breakNeedle(n); this.needles = []; for (const l of this.lines) l.hide(); for (const f of this.foes) f.gassho(); this.store.sat = (this.store.sat || 0) + 1; save(this.store); this.sfx.bell(this.head.pos.clone().add(new THREE.Vector3(0, 0, -1)), 0.9, 5, 392); this.haptics.play('both', 'still'); this.words('坐', ''); this.note('sit');
  }
  afterSat(dt) { this.satT += dt; const c = this.ctx(); for (const f of this.foes) f.update(dt, c); for (const f of this.foes) if (f.gone) f.remove(); this.foes = this.foes.filter((f) => !f.gone); if (this.satT > 3 && !this.foes.length) { this.enso.set(0); this.sit = 0; this.cleared(); } }
  // one question at a time. Nobody shoots while shots from another side (more than 35° away) are still on their way,
  // because one palm cannot face two ways; and never more in the air than the palm can hold (PALM.cap, and one to dodge)
  crossfire(f) {
    const h = this.head.pos, at = (p) => V().subVectors(p, h).normalize(), a = at(f.world('chest')), wide = (p) => at(p).angleTo(a) > 0.61, load = (o) => ({ smg: 5, shotgun: 6, fan: 3, master: 3 })[o.kind] || 1;
    const up = this.foes.filter((o) => o !== f && o.alive && o.ranged && ['shoulder', 'aim', 'fire', 'stop'].includes(o.state)), air = this.needles.filter((n) => n.owner === 'foe' && !n.held && (h.x - n.pos.x) * n.dir.x + (h.z - n.pos.z) * n.dir.z > 0);
    return up.some((o) => wide(o.world('chest'))) || air.some((n) => wide(n.pos)) || air.length + up.reduce((s, o) => s + load(o), 0) + load(f) > PALM.cap + 1 - Math.min(1, this.ease);
  }
  // 香厳: a thrown stone struck the bamboo, and with that one sound he forgot all he knew
  bamboo(it) { it.rang = true; this.sfx.bell(it.pos, 0.9, 4, 784); this.sfx.wood(it.pos); this.rings.spawn(it.pos, this.head.pos, 0.8, 0.9); this.words('一撃、所知を忘ず', ''); const b = new Bubble(this.scene, this.head.pos, 9, 5, 0x9fd0b8, 0.24); b.hush = true; this.bubbles.push(b); this.store.bamboo = true; save(this.store); this.note('bamboo'); }
  offer(specs) { if (this.mode !== 'xr') specs = specs.map((s) => ({ ...s, off: [s.off[0] * 1.25, s.off[1] * 0.5, s.off[2] + 0.22] })); this.orbs.show(specs, this.head.pos, 0); }
  pause() { if (this.state !== 'play') return; this.state = 'paused'; this.words('間', ''); this.offer([{ id: 'resume', label: t('つづける'), big: true, color: 0xff5a3c, off: [0.1, -0.3, 0.42] }, { id: 'hub', label: t('もどる'), off: [-0.24, -0.32, 0.38] }]); }
  resume() { this.state = 'play'; this.say.opacity = 0; if (this.glass) this.glass.hint = false; if (this.mode === 'pc') this.lock(); }

  // ---------- the frame ----------
  step(dt, xf = null) {
    this.clock += dt; this.input(dt, xf); this.headPrev.copy(this.lastHead || this.head.pos); this.lastHead = this.head.pos.clone();
    const p = this.head.pos, q = this.head.quat;
    this.T = this.time.update(dt, { head: { pos: p.toArray(), quat: q.toArray() }, hands: this.hands.map((h) => ({ pos: h.tracked ? h.pos.toArray() : null, tracked: h.tracked, source: h.source })), exhale: this.letRun() }); this.pulse = Math.max(0, this.pulse - dt); if (this.pulse > 0) this.T = Math.max(this.T, 0.6);   // a shot carries the world with it for a moment
    if (this.time.events.includes('still') && this.state === 'play') this.haptics.play('both', 'still');
    if (this.film && this.state === 'play') this.T = Math.max(this.T, 0.85); /* once, the world does not wait for you */ if (this.def?.flip && this.state === 'play' && !this.back && !rwT(this)) this.T = TIME.Tmin + 0.36 * (1 - sat(this.T, TIME.Tmin, 0.45)); /* あべこべ */ const hs = this.hitstop.update(dt); if (!this.hitstop.active) for (const h of this.hands) h.stuck = null;
    let T = this.T * hs; if (this.state === 'dead') T = 0; else if (this.state === 'paused') T = 0; else if (this.state === 'clear') T = Math.max(T, 0.55 * hs); else if (this.state === 'show') T = Math.max(T, 0.35); else if (this.state === 'intro' || this.state === 'end') T = 1; else if (this.state === 'title') { this.titleT += dt; const v = this.titleT < 1.5 ? 1 : Math.min(1, this.ptr / dt / 1500); this.ptr = 0; this.idleT += (Math.max(0.012, v) - this.idleT) * (1 - Math.exp(-dt / (v > this.idleT ? 0.06 : 0.22))); T = this.idleT; }
    if (this.brink) T = Math.min(T, rwT(this) ? T : 0); this.Tw = T; const gdt = dt * T, rw = this.state === 'play' && !this.glass ? this.winder(dt) : null, g0 = rw ? Math.min(gdt, this.sceneT, rw.left) : 0; if (!rw && this.back) this.forward(); if (this.brink && !rw && this.state === 'play') this.waver(dt);
    if (['play', 'dead', 'clear'].includes(this.state)) this.lived = (this.lived || 0) + dt;
    if (this.state === 'play') rw ? this.rewind(dt, g0, rw) : this.fight(dt, gdt); else if (this.state === 'clear') { for (const f of this.foes) f.update(gdt, this.ctx()); this.moveNeedles(gdt); this.spray.update(gdt); this.hanabi.update(gdt); this.afterClear(dt); } else if (this.state === 'dead') this.afterHit(dt); else if (this.state === 'show') this.rec.diorama(dt); else if (this.state === 'sat') this.afterSat(dt); else if (this.state === 'end') this.afterEnd(dt);
    if (this.state !== 'play' && this.state !== 'paused') for (const q of this.palms) q.ring.update(dt, false);
    this.emblem.update(this.state === 'title' ? gdt * 0.36 + dt * 0.045 : gdt * 0.7 + dt * 0.45, dt);
    if (this.bell.update(this.state === 'intro' ? gdt : this.state === 'end' ? gdt * 0.5 : 0) && this.state === 'intro') this.sfx.bell(this.bell.pos, 0.55);
    if (this.state === 'intro') { const h = this.hands.find((x) => x.tracked && x.pos.distanceTo(this.bell.pos) < 0.13); if (h) this.stopBell(h); }
    if (this.state === 'play' && this.koan.mesh.visible && this.sceneT > 3) this.koan.opacity = Math.max(0, this.koan.opacity - gdt * 0.5);
    const o = this.orbs.list.length ? this.orbs.update(dt, this.hands) : null; if (o) this.pick(o.id); else if (this.mode === 'pc' && this.orbs.list.length) this.orbs.gaze(this.head.pos, this.head.fwd);
    // words fade once you begin to move
    this.sayT = (this.sayT || 0) + dt; this.say.tick(dt); this.koan.tick(dt); this.gloss.opacity = this.koan.opacity; this.gloss.tick(dt); if (this.sayT > 0.25) this.tip.tick(dt); if (this.state === 'play') { this.say.opacity = Math.max(0, Math.min(this.say.opacity, 1 - (this.sayT - 1.6) / 0.8 * (this.sceneT > 0.25 ? 1 : 0.15))); if (this.tip.text && !this.glass && !(this.def.choice && !this.chosen) && (this.sceneT > 3 || this.shattered >= Math.max(1, this.total - 1))) this.tip.opacity = Math.max(0, this.tip.opacity - dt); }
    this.lights(dt);
    // 6 sound, vibration, light
    const st = 1 - sat(T, TIME.Tmin, 0.55); this.dusk = (this.dusk || 0) + ((rw || this.brink ? 1 : 0) - (this.dusk || 0)) * (1 - Math.exp(-dt * 7)); this.world.update(rw ? -g0 : gdt, st, this.dusk); for (const f of this.foes) { if (f.spec.veil) f.veil(1 - sat(T, 0.14, 0.46), dt); /* nobody stands like a stone: a sway is still standing still */ if (['snow', 'sea', 'night'].includes(this.world.name) && gdt > 0) { const p = this.prints.step(f), W = this.world.name; if (p && W === 'sea') { this.world.ripple(p, 0.62); this.sfx.drip(p, false); } else if (p && W === 'night') { if (f.steps = ((f.steps || 0) + 1) % 2) this.world.echo(p.setY(0.9), 0.28); } else if (p) { this.sfx.snow(p); if (f.hid > 0.4) this.sparks.burst(p, 5, 0.6, new THREE.Color(0x9db8e6), new THREE.Vector3(0, 0.7, 0), 0.6, 0.012); } } } const hg = this.world.hang; if (hg && hg.y < 900) for (const f of this.foes) if (f.flip && f.alive) f.ride(hg.y); for (const e of this.world.take()) if (this.mode !== 'none' && this.state !== 'paused') { if (e.type === 'thunder') this.sfx.thunder(e.p); else if (e.type === 'swing') this.sfx.whoosh(e.p, 4); else if (e.type === 'tick') this.sfx.click(e.p); else if (e.type === 'dock') { this.sfx.boom(e.p); this.haptics.play('both', 'push'); this.sparks.burst(e.p, 50, 2.2, new THREE.Color(this.world.def().light), new THREE.Vector3(0, -1, 1), 1.1, 0.03); } else if (e.type === 'horn') this.sfx.horn(e.p); else if (e.type === 'surf') { this.sfx.surf(e.p, e.k); this.haptics.play('both', 'rail'); } else if (e.type === 'crack') this.sfx.crack(e.p, 0.5, 3); else if (e.type === 'fall') { this.sfx.topple(e.p); this.haptics.play('both', 'push'); } else if (e.type === 'gate') { this.sfx.whoosh(e.p, 1.6); if (e.kind === 'none') this.words('門が、無い', this.mode === 'xr' ? '拳で、破る' : '近づいたら、左クリックで突く'); } else if (e.type === 'joint') { this.sfx.joint(e.p); if (this.state === 'play') this.haptics.play('both', 'rail'); } }
    if (this.mode !== 'none' && this.state !== 'paused') { const w = this.world.touch(dt, this.hands); if (w.length) { const rain = this.world.isRain(); if (rain && this.state === 'play') this.fling(this.drink(w)); for (const e of w.slice(0, 4)) { if (rain) this.sparks.burst(e.p, 3, 0.5, new THREE.Color(0x7f98b8), null, 0.35, 0.008); this.sfx.drip(e.p, rain); } this.touches = (this.touches || 0) + w.length; for (const i of [0, 1]) if (w.some((e) => e.hand === i)) this.haptics.play(i, 'drop'); } } this.sparks.update(this.state === 'dead' ? dt * 0.3 : rw ? 0 : gdt); this.rings.update(dt);
    this.audio.setListener(p, this.head.fwd, V().copy(Y).applyQuaternion(q)); this.audio.sync(T, { dt, still: this.time.still && this.state === 'play', hands: this.hands.map((h) => ({ speed: h.tracked ? h.speed : 0, pos: h.pos })), paused: this.state === 'paused' || this.mode === 'none', air: this.world.name, loud: this.world.loud });
    this.music.update(rw ? -g0 : gdt, { level: ['play', 'clear'].includes(this.state) ? (this.endless ? Math.min(3, this.wave * 0.4) : this.def.index * (this.def.chapter ? 1 : 0.7)) + 0.9 * this.shattered / Math.max(1, this.total) + (this.def.last ? 0.5 : 0) : 0, foes: this.foes.filter((f) => f.alive).length, active: this.mode !== 'none' && this.state !== 'paused' }); this.haptics.update(dt, gdt, { active: this.state === 'play' });
    this.hands.forEach((h, i) => { this.views[i].update(h, dt); if (this.state === 'title') this.views[i].group.visible = false; if (h.tracked) this.trails[i].push(h.disp, h.vel, dt, h.shape, p); }); this.self.update(this.head, this.hands, this.eyeY, dt, this.state !== 'title' && this.mode !== 'none');
    this.hurtPulse = Math.max(0, this.hurtPulse - dt * 1.6); this.vignette.material.uniforms.uHurt.value = this.hurtPulse; this.unseen(dt); shared.uClock.value = this.clock;
  }
  letRun() { if (this.mode === 'pc' || this.manual) return this.desktop.exhale; const [L, R] = this.hands; return L.source === 'hand' && R.source === 'hand' && [L, R].every((h) => h.tracked && h.shape === 'open' && !h.holding && h.pos.y < this.head.pos.y - 0.62); }

  input(dt, xf) {
    const hs = this.hands;
    if (xf && this.mode === 'xr') {
      const ref = this.renderer.xr.getReferenceSpace(), vp = xf.getViewerPose(ref);
      if (vp) { const p = vp.transform.position, o = vp.transform.orientation; this.rawHead.pos.set(p.x, p.y, p.z); this.rawHead.quat.set(o.x, o.y, o.z, o.w); if (this.wait === 'hub' && p.y > 0.3) { this.wait = null; this.eyeY = p.y; this.introDone ? this.hub() : this.intro(); } this.head.pos.copy(this.rawHead.pos).applyQuaternion(this.rig.quaternion).add(this.rig.position); this.head.quat.copy(this.rawHead.quat).premultiply(this.rig.quaternion); }
      const seen = new Set();
      for (const src of xf.session.inputSources) { const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1; if (i < 0) continue; seen.add(i); readXRSource(hs[i], src, xf, ref, dt, { otherHandPos: null }); if (hs[i].lost === 0) this.toRig(hs[i]); }
      for (const i of [0, 1]) if (!seen.has(i)) { hs[i].lost += dt; if (hs[i].lost > 0.2) hs[i].tracked = false; }
    } else if (this.mode === 'pc' || this.manual) { this.desktop.low = this.state === 'hub'; /* out of the way of the orbs */ this.desktop.update(dt, hs); this.head.pos.copy(this.desktop.head); this.head.quat.copy(this.desktop.quat); this.camera.position.copy(this.head.pos); this.camera.quaternion.copy(this.head.quat); } else { this.camera.position.set(0, 1.6, 0); this.yaw0 = (this.yaw0 || 0) + ((this.look || 0) * -0.12 - (this.yaw0 || 0)) * (1 - Math.exp(-dt * 3)); this.head.pos.set(0, 1.6, 0); this.head.quat.setFromEuler(new THREE.Euler(0.13, this.yaw0, 0, 'YXZ')); this.camera.quaternion.copy(this.head.quat); for (const h of hs) h.tracked = false; }
    this.head.fwd.set(0, 0, -1).applyQuaternion(this.head.quat);
    hs.forEach((h, i) => {
      h.finish(dt, this.clock); this.haptics.setActuator(i, h.actuator);
      const tr = h.source === 'desktop' ? (i === 1 ? !!this.desktop.fire : this.desktop.keys.has('KeyQ')) : h.source === 'hand' ? h.shape === 'fist' && (h.tracker.feat?.thumbCurl ?? 0) > 0.62 : (h.buttons?.trigger ?? 0) > 0.5; h.trig = tr && !h.trWas; h.auto = tr; h.trWas = tr;
      if (h.holding && this.state === 'play' && h.holding.spec.gun) { h.holding.cool -= dt; if (h.trig || (h.auto && h.holding.spec.gun.auto && h.holding.ammo > 0)) this.fire(h); }
      if (h.source !== 'desktop' && h.gripChanged && this.state === 'play') { if (h.grip) h.shutAt = this.clock, this.grab(h); else if (h.nock) this.loose(h); else if (h.holding) this.release(h); }
      const b = !!h.buttons?.b || !!h.buttons?.a; if (b && !this.bPrev[i]) this.state === 'paused' ? this.pick('resume') : this.pause(); this.bPrev[i] = b;
    });
    const L = hs[0]; if (L.source === 'hand' && L.tracked) { const to = V().subVectors(this.head.pos, L.pos), face = to.length() < 0.45 && L.shape === 'open' && L.palmNormal.dot(to.normalize()) > 0.8; this.palmFace = face ? (this.palmFace || 0) + dt : 0; if (this.palmFace > 1) { this.palmFace = -2; this.pause(); } }
    for (const e of this.desktop.take()) { if (e === 'pause') this.state === 'paused' ? this.pick('resume') : this.pause(); else if (e === 'retry' && this.state === 'play') this.hit(this.head.pos.clone(), 'retry'); else if (e === 'act') this.act(); else if (e === 'drop' && this.state === 'play' && hs[1].holding) this.release(hs[1], this.head.fwd.clone().multiplyScalar(9).add(new THREE.Vector3(0, 0.3, 0))); }
  }
  // PC: one button
  act() {
    if (this.orbs.list.length) { const o = this.orbs.gaze(this.head.pos, this.head.fwd) || this.orbs.list[0]; return this.pick(o.id); }
    if (this.state !== 'play') return; const p = this.palms[0], h = this.hands[1], hp = this.head.pos, f = this.head.fwd;
    // a watch, a lamp, a bell go into the other hand, whatever you hold
    if (!this.hands[0].holding) { const it = this.items.find((x) => x.spec.left && (x.state === 'rest' || x.state === 'ground') && x.pos.distanceTo(hp) < 1.6 && V().subVectors(x.pos, hp).normalize().angleTo(f) < 0.3); if (it) { it.grab(this.hands[0], this.clock); this.sfx.grab(it.pos); this.note('grab', { item: it.type }); return; } }
    if (p.on && p.held.length) { this.desktop.push(); return this.pushPalm(0, f); }
    const wall = this.world.gates?.list.find((q) => !q.P && !q.broken && q.z > -1.25 && q.z < hp.z); if (wall) return this.desktop.punch(hp.clone().add(new THREE.Vector3(0, -0.2, -1)));
    let near = null; for (const e of this.foes) if (e.solid) { const c = e.world('chest'), d = c.distanceTo(hp), a = V().subVectors(c, hp).normalize().angleTo(f); if (d < 1.45 && a < 0.7 && (!near || d < near.d)) near = { d, c, e }; }
    const w = h.holding, sees = !w || w.type === 'slug' ? this.shotSeen(hp, f) : null; if (w && sees && this.snatch(h, sees.n)) return; if (w?.spec.gun && w.ammo > 0) return; if (w?.spec.bow && w.ammo > 0) { this.shootBow(w, f, 0.45); return; } if (w?.isBlade) return this.desktop.punch(near?.c || null);
    if (w) return this.release(h, f.clone().multiplyScalar(9).add(new THREE.Vector3(0, 0.3, 0)));
    if (near) return this.desktop.punch(near.c);
    let best = null; for (const it of this.items) if (it.alive && it.state !== 'held' && it.state !== 'flying') { const to = V().subVectors(it.pos, hp), d = to.length(), a = to.normalize().angleTo(f); if (d < 2.6 && a < 0.42 && (!best || a < best.a)) best = { it, a }; }
    if (sees && (!best || sees.a < best.a) && this.snatch(h, sees.n)) return; if (this.def.gather && !best) return this.cup(h);
    if (best) { best.it.grab(h, this.clock); this.sfx.grab(h.pos); if (this.run && !best.it.spec.left && !best.it.spec.own) this.run.held++; this.note('grab', { item: best.it.type }); return; }
    this.desktop.punch(null);
  }

  // hit again and again in the same scene: fewer of them ask at once, and they wait a little longer. Nobody says so
  get ease() { return !this.endless && this.lostAt === this.def ? Math.min(4, this.lost || 0) : 0; }
  // ---------- what the figures may know and do ----------
  ctx() {
    return { head: this.head.pos, foes: this.foes, event: (t, f) => this.foeEvent(t, f),
      mayAttack: (f) => { if (f.flip && !(this.world.hang?.y < 6.5)) return false; const cap = this.def.cap || Math.max(1, Math.min(3, 1 + Math.floor((this.def.lv + 1) / 2)) - Math.floor(this.ease / 2)), busy = this.foes.filter((o) => o !== f && o.alive && o.threat).length; return this.state === 'play' && busy < cap && !(f.ranged && (this.crossfire(f) || this.world.rail?.blocks(f.pos, this.head.pos))); }, rail: this.world.rail, hang: this.world.hang,
      shoot: (f, p, aim) => this.shoot(f, p, aim), dodge: (f) => { const c = f.world('chest'), n = this.needles.find((x) => x.owner === 'player' && !x.held && x.speed < 12 && x.pos.distanceTo(c) < 3.2 && V().subVectors(c, x.pos).normalize().dot(x.dir) > 0.96) || this.items.find((x) => x.state === 'flying' && x.vel.length() > 3 && x.pos.distanceTo(c) < 2.6); return n ? (this.rng() < 0.5 ? -1 : 1) : 0; },
      // what is flying at his front (a palm faces one way)
      incoming: (f, r) => { const c = f.world('chest'), front = new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw)), near = (p, v, sp) => { const to = V().subVectors(c, p), d = to.length(); return d < r + sp * 0.12 && v.dot(to) > 0 && v.dot(front) < -0.35 * v.length(); }; return [...this.needles.filter((n) => n.owner === 'player' && !n.held && !n.gone && near(n.pos, n.dir, n.speed)), ...this.items.filter((i) => i.state === 'flying' && i.owner === 'player' && !['bomb', 'hush'].includes(i.type) && i.vel.length() > 2 && near(i.pos, i.vel, 5))]; },
      smash: (it) => { this.sfx.catchBell(it.pos); this.dropItem(it, true); },
      sendBack: (f, list) => { for (const n of list) { n.rally = (n.rally || 0) + 1; n.fire(V().subVectors(this.head.pos, n.pos), FOE.needle * (1.15 + 0.15 * n.rally), 'foe', f); } const p = list[0].pos; this.sfx.whoosh(p, 3); this.sfx.hit('palm', p, 1); this.rings.spawn(p, this.head.pos, 0.3, 0.4); this.note('mpush', { n: list.length, rally: Math.max(...list.map((n) => n.rally)) }); } };
  }
  foeEvent(t, f) { this.note(t, { id: f.id }); const p = f.world('chest'); if (['aim', 'windup', 'strike', 'land'].includes(t)) this.world.echo(p, t === 'land' ? 0.7 : 0.42); if (t === 'aim' || t === 'windup') this.sfx.ready(t === 'aim' || f.kind === 'blade' ? f.kind : 'fist', p, this.head.pos, V().subVectors(p, this.head.pos).angleTo(this.head.fwd) < 0.8); else if (t === 'strike') this.sfx.whoosh(p, 1.4); else if (t === 'leap' || t === 'hop') this.sfx.whoosh(p, 2.6); else if (t === 'perched') this.sfx.thud(f.pos); else if (t === 'plunge') { this.sfx.whoosh(p, 1.1); this.sparks.burst(f.pos, 16, 1, new THREE.Color(this.world.def().light), null, 0.8, 0.03); } else if (t === 'fallen') this.shatterFoe(f, new THREE.Vector3(0, -1, 0), p, 'fall'); else if (t === 'land') { this.sfx.thud(f.pos); this.sparks.burst(f.pos.clone().setY(0.05), 24, 1.6, new THREE.Color(this.world.def().floor), null, 0.6, 0.035); } else if (t === 'mstop') { this.sfx.catchBell(p); this.rings.spawn(f.world('haL'), this.head.pos, 0.2, 0.5); } }
  shoot(f, p, aim) {
    const lv = this.def.lv * 0.13, d = V().subVectors(aim, p), dist = d.length(); d.normalize();
    if (f.isGun) { const n = f.kind === 'shotgun' ? 6 : 1, sp = (f.kind === 'smg' ? 4.6 : f.kind === 'shotgun' ? 4.3 : 5.4) + lv; for (let i = 0; i < n; i++) { const e = d.clone(); if (n > 1) e.add(new THREE.Vector3(Math.sin(i * 2.4), Math.cos(i * 2.4) * 0.6, Math.sin(i * 1.3) * 0.4).multiplyScalar(i ? 0.1 : 0)); this.needles.push(new Needle(this.scene, p, e, sp, 'foe', f, 'bullet')); } this.world.echo(p, 0.75); this.sfx.shot(p, n > 1 ? 1 : 0); this.sparks.burst(p, 8, 1.2, new THREE.Color(0xffffff), d.clone().multiplyScalar(2), 0.25, 0.03); this.note('shoot', { id: f.id, k: f.kind }); return; }
    if (f.kind === 'star') { const sp = 3.9 + lv, s = f.rng() < 0.5 ? -1 : 1, side = new THREE.Vector3().crossVectors(d, Y).normalize().multiplyScalar(s), a = 0.55, T = dist / sp; for (const k of [1, 0.45]) this.needles.push(new Needle(this.scene, p, d.clone().multiplyScalar(Math.cos(a * k)).addScaledVector(side, Math.sin(a * k)), sp, 'foe', f, 'star', side.clone().multiplyScalar(-2 * Math.sin(a * k) / T))); this.sfx.whoosh(p, 3); this.note('shoot', { id: f.id, k: f.kind }); return; }
    const base = V().subVectors(aim, p).normalize(), sp = f.kind === 'fan' ? [-0.13, 0, 0.13] : f.kind === 'master' ? (f.hp > 2 || f.spec.hp ? [-0.05, 0.05] : [-0.1, 0, 0.1]) : [0]; for (const a of sp) this.needles.push(new Needle(this.scene, p, base.clone().applyAxisAngle(Y, a), FOE.needle + 0.13 * this.def.lv, 'foe', f)); this.sfx.whoosh(p, 2.4); this.note('shoot', { id: f.id }); }

  // 有時: "do not think that time only flies away". While you squeeze the watch, moving takes time back: every shot returns by the way it
  // came to whoever fired it, they walk backwards, the splinters draw together. You, and what is yours, go on forwards.
  winder(dt) { let w = null; for (const h of this.hands) { const it = h.holding; if (!it?.spec.spring) continue; it.left ??= it.spec.spring; it.squeeze = h.auto && it.left > 0 ? (it.squeeze || 0) + dt : 0; if (it.squeeze > 0.1) w = it; } return w; }
  rewind(dt, g, w) {
    this.brink = null; if (!this.back) { this.back = { n: 0, acc: 0 }; if (this.say.text === t('まだ、戻せる')) this.words('', ''); if (this.twin) this.summon(); this.sfx.whoosh(w.pos, 1.2); this.sfx.catchBell(w.pos); this.rings.spawn(w.pos, this.head.pos, 0.13, 0.5); this.note('back'); }
    const k = this.back; this.sceneT -= g; w.left -= g; w.ammo = Math.ceil(8 * w.left / w.spec.spring - 1e-6); w.showAmmo(); w.mesh.userData.turn(-g * 3); k.acc += g; if (k.acc > 0.09) { k.acc = 0; this.sfx.click(w.pos); this.haptics.play(w.hands[0]?.idx ?? 1, 'still'); }
    for (const f of this.foes) if (f.dead) f.rig.wreck?.unwind(g); else if (f.wreck && f.spec.pair) { f.wreck.unwind(g, 1); if (this.sceneT <= f.brokeAt) { f.whole(); f.open = 0; f.unwind(this.sceneT); } } else f.unwind(this.sceneT);
    if (this.cat?.unwind(g, this.sceneT)) { this.sfx.kintsugi(this.cat.eye, 0); this.sfx.mew(this.cat.eye); this.haptics.play('both', 'catch'); this.sparks.burst(this.cat.eye, 40, 0.8, new THREE.Color(0x8fb4ff), new THREE.Vector3(0, 0.4, 0), 1, 0.014); this.note('catback'); }
    for (const q of this.ghosts) { if (q === this.back.ghost) q.from = this.sceneT; const on = q.has(this.sceneT); if (on) q.pose(this.sceneT, dt); q.show(on); }
    for (const n of this.needles.slice()) { if (n.held || n.gone) continue; if (n.owner !== 'foe') { n.update(g); continue; } const home = n.unwind(g), d = n.dir.clone().negate(), on = this.foes.find((f) => f.solid && f !== n.from && !f.pane && f.rig.partList.some((p) => seg(n.prev, n.pos, p.wa, p.wb) < p.r + 0.03)) || (home && n.from?.solid ? n.from : null); if (on) { on.pane = on.pane && (on.pane.parent?.remove(on.pane), null); this.shatterFoe(on, d, on === n.from ? on.world('chest') : n.pos.clone(), 'back'); k.n++; } if (on || home) n.remove(); }
    this.needles = this.needles.filter((n) => !n.gone); this.spray.update(g, (d) => this.splash(d)); for (const it of this.items) this.moveItem(it, dt, g); this.items = this.items.filter((i) => i.alive);
    this.doPalms(dt, g); this.needleHits(); this.strikes(dt); this.threats(); this.rec.capture(g, this); if (w.left <= 1e-6) { this.sfx.wood(w.pos); this.haptics.play('both', 'clash'); }
    if (this.over()) this.cleared();
  }
  over() { if (this.world.gates?.left || this.faith) return false; return !this.queue.length && !this.foes.some((f) => f.alive) && (!this.cat || (this.cat.alive && !this.film)); }
  // 倩女離魂 (js/game/ghost.js): who you were until now stays behind
  summon() { const from = this.sceneT - 3.4, keep = (l) => l.filter((x) => x.at >= from); if (this.past.frames.length < 12) return; while (this.ghosts.length > 1) this.ghosts.shift().remove(); const h = this.head.pos, turn = (p) => Math.atan2(p.x - h.x, h.z - p.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    // where: next to whoever is still to be broken, on the side of the one he will break, so that you see him do it. Not in the other's place
    const one = this.foes.find((f) => f.alive && f.spec.pair && f.state === 'gather'), mate = one && this.foes.find((f) => f !== one && f.solid && f.spec.pair === one.spec.pair), A = mate ? turn(mate.pos) : Math.atan2(this.head.fwd.x, -this.head.fwd.z), s = mate ? Math.sign(wrap(turn(one.pos) - A)) || 1 : 1;
    const at = (a) => new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), off = [0.58, 1.2, -0.58].map((k) => at(A + s * k)).find((p) => this.ghosts.every((o) => o.off.distanceTo(p) > 0.55)) || at(A + s * 0.58), q = new Ghost(this.scene, off, { frames: keep(this.past.frames), acts: keep(this.past.acts) }, this.eyeY); this.ghosts.push(q); this.back.ghost = q; this.sparks.burst(q.head.clone().setY(1.1), 40, 0.9, new THREE.Color(0x4f7fe0), null, 0.8, 0.02); this.note('ghost'); }
  haunt(dt, gdt) {
    const t = this.sceneT; for (const q of this.ghosts) {
      if (!q.has(t)) { if (q.rig.group.visible) { q.show(false); this.sparks.burst(q.head.clone().setY(1.1), 60, 0.8, new THREE.Color(0x4f7fe0), new THREE.Vector3(0, 0.5, 0), 1.2, 0.02); } continue; }
      const e = q.next(t, 0.45); let aim = null; if (e) { const p = e.p.clone().add(q.off), f = this.mark(p, e.dir); if (f) aim = { hand: e.hand, k: 1 - (e.at - t) / 0.45, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, f.world('chest'), Y)) }; }
      q.pose(t, dt, aim); q.show(true); for (const a of q.between(t - gdt, t)) this.again(q, a);
      const c = q.chest(); for (const n of this.needles) if (n.owner === 'foe' && !n.held && !n.gone && (seg(n.prev, n.pos, q.head, c) < 0.17)) { this.rings.spawn(n.pos, this.head.pos, 0.12, 0.4); this.breakNeedle(n); this.note('ghostshield'); }
    }
  }
  mark(p, dir) { return this.target(p, dir, 40) || this.target(p, dir, 80); }
  // he does it again: at whoever is still there
  again(q, a) {
    this.note('again', { kind: a.kind }); if (a.kind === 'blow') { const c = q.chest(), f = this.foes.filter((o) => o.solid && o.world('chest').distanceTo(c) < 1.5).sort((x, y) => x.pos.distanceTo(q.head) - y.pos.distanceTo(q.head))[0]; if (f) this.shatterFoe(f, V().subVectors(f.world('chest'), c).normalize(), f.world('chest'), 'ghost'); return; }
    const p = a.p.clone().add(q.off), f = this.mark(p, a.dir), d = (sp) => f ? V().subVectors(this.lead(f, p, sp), p).normalize() : a.dir.clone();
    if (a.kind === 'shot') { const g = SPEC[a.type].gun, n0 = this.needles.length; this.bullets(p, d(g.speed), g); for (const n of this.needles.slice(n0)) n.seek = f; this.sfx.shot(p, g.n > 1 ? 1 : 0); }
    else if (a.kind === 'arrow') { this.needles.push(new Needle(this.scene, p, d(a.v), a.v, 'player', null, 'arrow')); this.sfx.twang(p); }
    else if (a.kind === 'push') { const e = d(FOE.needleBack), s = V().crossVectors(e, Y).normalize(); for (let k = 0; k < Math.min(6, a.n); k++) this.needles.push(new Needle(this.scene, p.clone().addScaledVector(s, (k % 3 - (a.n > 1 ? 1 : 0)) * 0.07), e.clone().addScaledVector(s, k ? (k % 2 ? 0.05 : -0.05) : 0), FOE.needleBack, 'player')); for (const n of this.needles.slice(-Math.min(6, a.n))) n.seek = f; this.sfx.hit('palm', p, 1); this.rings.spawn(p, this.head.pos, 0.3, 0.4); }
    else { const it = new Item(this.scene, a.type, p, 0); it.ghost = true; const v = Math.max(a.v, it.spec.min || 6), to = f ? V().subVectors(this.lead(f, p, v), p) : a.dir.clone().multiplyScalar(6), t = to.length() / v; to.y += 0.5 * (it.spec.g ?? ITEMS.gravity) * t * t; it.throwFrom(to.setLength(v), this.clock); it.pierced = 0; this.items.push(it); this.sfx.whoosh(p, 3); }
  }
  forward() { const q = this.back.ghost; if (q && q.to - q.from < 0.3) { q.remove(); this.ghosts = this.ghosts.filter((x) => x !== q); } this.past.take(this.sceneT); this.cat?.forward(); this.back = null; for (const f of this.foes) if (!f.dead) f.wreck?.rewound(); for (const n of this.needles) n.tint(); for (const f of this.foes) f.rig.wreck?.rewound(); }
  // inside a 止玉 time all but stops, whatever you do
  hushed(p) { return this.bubbles.some((b) => b.hush && b.has(p)) ? 0.04 : 1; }
  fight(dt, gdt) {
    this.sceneT += gdt; if (this.def.choice && !this.chosen) this.choosing(); else this.spawn(); const ctx = this.ctx(), cat = this.cat, onCat = cat && { ...ctx, head: cat.eye, cat: true }; if (this.twin) { this.past.step(this.sceneT, this.head, this.hands); this.haunt(dt, gdt); } for (const b of this.bubbles) if (b.update(gdt)) { b.remove(); b.gone = true; } this.bubbles = this.bubbles.filter((b) => !b.gone);
    for (const f of this.foes) { if (f.open > 0) f.open -= gdt; f.update(gdt * (f.dead ? 1 : this.hushed(f.world('chest'))), f.spec.prey && cat?.alive ? onCat : ctx); } this.foes = this.foes.filter((f) => !f.gone); if (this.items.some((i) => i.spec.spring) || this.film) for (const f of this.foes) if (!f.dead) f.remember(this.sceneT); if (this.glass) this.face(dt, gdt);
    this.moveNeedles(gdt); this.late(); this.fireworks(gdt); if (this.up) { this.tosses(); this.refill(); } this.spray.update(gdt, (d) => this.splash(d)); for (const it of this.items) this.moveItem(it, dt, gdt); this.items = this.items.filter((i) => i.alive);
    this.sitting(dt); if (this.state !== 'play') return; this.doPalms(dt, gdt); this.needleHits(); this.fists(); this.strikes(dt); this.worldHits(gdt); this.landings(gdt); this.threats(); this.tied(); if (cat) this.mind(gdt); this.rec.capture(gdt, this);
    if (this.state === 'play' && gdt > 0 && (this.def.twin || this.cat || this.def.wave)) this.wind(gdt * 0.22);   // where you cannot do without it, going forward winds it, slowly
    if (this.state === 'play') this.ground(dt); if (this.state === 'play' && this.over()) this.def.tiles && !this.faith ? this.edge() : this.cleared();
  }
  // ---------- what a place asks of you ----------
  // the sea is over you; a wall is in the plane of your face; the stone you stand on is gone; he has turned round and you moved
  ground(dt) {
    const w = this.world, h = this.head.pos, front = () => h.clone().addScaledVector(this.head.fwd.clone().setY(0).normalize(), 0.4);
    if (w.wave?.over && !this.god) { this.hit(front(), 'wave'); return; }
    const g = w.gates; if (g?.list.length) { const q = g.passing(h.z); if (q) { q.done = true; q.when = q.z; const [, a, b] = this.body(); if (g.fits(q, h, [a, a.clone().lerp(b, 0.6)])) { this.sfx.whoosh(h, 2.2); this.sfx.kintsugi(h, 0); this.haptics.play('both', 'near'); this.note('gate', { kind: q.kind }); } else if (!this.god) { this.hit(front(), 'gate'); return; } } }
    const t = w.tiles; if (t && !this.god) {
      if (this.faith) return this.leapOf(dt); const i = Tiles.under(h.x, h.z), out = Math.max(Math.abs(h.x), Math.abs(h.z)) > 1.12; this.noFloor = (out || (i >= 0 && t.gone(i, w.now))) ? (this.noFloor || 0) + dt : 0; if (this.noFloor > 0.12) { this.noFloor = 0; this.sfx.whoosh(h, 0.9); this.hit(h.clone().setY(0.4), 'fall'); return; }
      const k = i < 0 ? 0 : t.warn(i, w.now); if (k > 0.35 && this.clock - (this.shook || 0) > 0.22 - 0.12 * k) { this.shook = this.clock; this.haptics.play('both', 'near'); } }
  }
  // 百尺竿頭に一歩を進む: everything has fallen but the stone you stand on. Step off it
  edge() { const h = this.head.pos, i = Math.max(0, Tiles.under(h.x, h.z)), [x, z] = Tiles.spot(i); this.faith = { t: 0, x: h.x, z: h.z, sx: x, sz: z }; for (const n of this.needles) this.breakNeedle(n); this.needles = []; this.world.tiles.part(this.world.now, i); this.sfx.bell(h, 0.7, 5, 392); this.words('百尺竿頭に、一歩を進む', this.mode === 'xr' ? '何も無い所へ、踏み出す' : 'WASD で、何も無い所へ踏み出す'); this.note('edge'); }
  leapOf(dt) {
    const q = this.faith, h = this.head.pos, w = this.world; q.t += dt; if (q.dir) { q.k += dt; if (q.k > 1.5) { this.faith = null; this.cleared(); } return; } const out = Math.max(Math.abs(h.x - q.sx), Math.abs(h.z - q.sz)); if (out < 0.36 && q.t < 9) return;
    q.dir = out < 0.36 ? this.head.fwd.clone().setY(0).normalize() : new THREE.Vector3(h.x - q.sx, 0, h.z - q.sz).normalize(); q.k = 0; w.tiles.open(new THREE.Vector3(h.x, 0, h.z), q.dir, w.now); this.pulse = 1.6; this.sfx.catchBell(h); this.sfx.kintsugi(h, 0); this.haptics.play('both', 'stop'); this.sparks.burst(new THREE.Vector3(h.x, 0.05, h.z), 60, 1.2, new THREE.Color(0x9fd6ff), new THREE.Vector3(0, 0.4, 0), 1.2, 0.02); this.words('道が、ある', ''); this.note('step', { by: out < 0.36 ? 'wait' : 'step' });
  }
  // what gives light, by real time: a lamp in your hand, a bell you shake, the day; and 達磨, who has his own clock
  lights(dt) {
    const w = this.world, L = w.lanterns, h = this.head.pos; if (L) {
      const lamps = this.items.filter((i) => i.spec.light), lamp = lamps.find((i) => i.state === 'held') || lamps.find((i) => i.state === 'flying') || lamps[0], u = shared.uLamp.value; if (lamp) { const k = lamp.state === 'held' ? sat(lamp.pos.y, h.y - 0.62, h.y + 0.02) : lamp.state === 'flying' ? 0.7 : 0.12, to = this.state === 'play' ? 1.3 + 4.2 * k ** 1.8 : 1.5; this.reach = (this.reach || 1) + (to - (this.reach || 1)) * (1 - Math.exp(-dt * 9)); u.set(lamp.mesh.position.x, lamp.mesh.position.y - 0.08, lamp.mesh.position.z, this.reach); } else { this.reach = 0; u.set(h.x, h.y - 0.4, h.z, this.state === 'play' ? 0.85 : 1.2); }
      if (this.state === 'play' && this.def.blow && !this.blown && this.shattered >= this.def.blow) { this.blown = true; L.blow(w.now); this.sfx.whoosh(h.clone().add(new THREE.Vector3(0, 0.4, -3)), 0.6); this.words('灯が、消える', TIPS.dark[this.mode === 'xr' ? 'xr' : 'pc']); this.note('blow'); }
      if (this.state === 'clear' && this.def.dawn) w.dawn = Math.min(1, w.dawn + dt / 3.4);
      if (this.state === 'play') for (const q of this.hands) { const it = q.holding; if (!it?.spec.ring) continue; const v = q.vel.dot(it.shakeDir ||= V().set(0, 1, 0)), sp = q.vel.length(); it.still = (it.still || 0) + dt; const turned = sp > 0.75 && q.vel.clone().normalize().dot(it.shakeDir) < 0.2; if (sp > 0.75) it.shakeDir.copy(q.vel).normalize(); if (it.still > 0.3 && (q.trig || (turned && v < 0))) { it.still = 0; w.echo(it.pos, 1); this.sfx.rin(it.pos); this.haptics.play(q.idx, 'catch'); this.pulse = Math.max(this.pulse, 0.12); this.note('rin'); } }
    }
    const D = w.daruma; if (D?.play) { if (this.state === 'play') { const e = Math.min(3, this.ease); for (const x of D.update(dt, e)) { if (typeof x === 'number') { this.sfx.beat(new THREE.Vector3(0, 3, -9), x, x === 9); if (x === 9) this.haptics.play('both', 'stop'); } else this.note(x); } const k = D.watch(dt, this.T, e); this.gazed = k; if (k > 0.25 && this.clock - (this.shook || 0) > 0.1) { this.shook = this.clock; this.haptics.play('both', 'near'); } if (k >= 1 && !this.god) { D.over = 0; const from = new THREE.Vector3(0, 3.6, -13.4); this.sfx.crack(h, 1, 4); this.sparks.burst(from, 40, 2, new THREE.Color(COLORS.shu), new THREE.Vector3(0, -1, 6), 0.8, 0.05); this.hit(h.clone().addScaledVector(this.head.fwd, 0.4), 'daruma'); } } else if (this.state === 'clear') D.update(dt); this.hurtPulse = Math.max(this.hurtPulse, 0.5 * (D.watching && this.state === 'play' ? this.gazed : 0)); }
  }
  // a thread between two who are one; it goes red while one of them lies there
  tied() { const done = new Set(); let i = 0; for (const f of this.foes) { const p = f.spec.pair; if (!p || !f.alive || f.state === 'grow' || done.has(p)) continue; const o = this.foes.find((x) => x !== f && x.spec.pair === p && x.alive && x.state !== 'grow'); if (!o || i >= this.ties.length) continue; done.add(p); const low = Math.max(f.open || 0, o.open || 0), at = (x) => x.state === 'gather' ? x.pos.clone().setY(0.25) : x.world('chest'); this.ties[i++].set([at(f), at(o)], 1, low > 0 ? 0.95 : 0.4); } for (; i < this.ties.length; i++) this.ties[i].hide(); }
  // the cat at your side: it looks at who comes for it. Lost, and no time left to turn back: you begin again
  mind(gdt) {
    const c = this.cat, near = this.foes.filter((f) => f.solid && f.spec.prey).sort((a, b) => a.pos.distanceTo(c.eye) - b.pos.distanceTo(c.eye))[0]; c.update(gdt, near ? near.world('head') : this.head.pos);
    if (this.film && c.alive && near?.state === 'recover') this.lose(V().subVectors(c.eye, near.pos).setY(-0.1).normalize(), c.eye.clone());   // the one stroke you are to undo
    if (this.film && (!c.alive || this.sceneT > this.film)) { this.film = 0; this.lay(this.def.items); this.words(c.alive ? '間に合った' : '猫が、斬られた', TIPS.cat[this.mode === 'xr' ? 'xr' : 'pc']); }
    if (c.alive || this.film) { this.missed = false; return; } const some = this.foes.some((f) => f.alive) || this.queue.length; if (!some && !this.missed) { this.missed = true; this.words('猫が、いない', TIPS.cat[this.mode === 'xr' ? 'xr' : 'pc']); }
    const left = Math.max(0, ...this.items.filter((i) => i.spec.spring).map((i) => i.left ?? i.spec.spring)) + (some ? 1.2 : 0); if (this.sceneT - c.at > left) this.fallen(c.eye.clone(), 'cat');
  }
  lose(dir, at) { const c = this.cat; if (this.god || !c?.smash(dir, at, this.sceneT)) return; this.sfx.shatterCup(at); this.sfx.crack(at, 1, 7); this.haptics.play('both', 'hurt'); this.hitstop.trigger('heavy'); this.sparks.burst(at, 60, 1.6, new THREE.Color(0xf6f7fb), dir.clone().multiplyScalar(0.8), 1.2, 0.03); this.note('catlost'); }
  // each one you break winds the watch a little
  wind(s) { for (const it of this.items) if (it.spec.spring) { it.left = Math.min(it.spec.spring, (it.left ?? it.spec.spring) + s); const n = Math.ceil(8 * it.left / it.spec.spring - 1e-6); if (n !== it.ammo) { it.ammo = n; it.showAmmo(); } } }
  body() { const h = this.head.pos; return [h, h.clone().setY(h.y - BODY.torso[0]), h.clone().setY(h.y - BODY.torso[1])]; }
  moveNeedles(gdt) {
    // what who you were sends, and what goes back to one of two, bends a little after whoever it is for: he may have taken a step meanwhile
    for (const n of this.needles) if (n.seek?.solid && !n.held) { const to = n.seek.world('chest').sub(n.pos).normalize(), a = to.angleTo(n.dir); if (a > 1e-3 && a < 0.9) n.dir.lerp(to, Math.min(1, 0.9 * gdt / a)).normalize(); }
    for (const n of this.needles) n.update(gdt * (n.owner === 'foe' ? this.hushed(n.pos) : 1)); for (const n of this.needles) if (n.gone) n.remove(); this.needles = this.needles.filter((n) => !n.gone); }

  // the palm stops what flies into it; push (or let go) and it flies back
  doPalms(dt, gdt) {
    this.hands.forEach((h, i) => {
      const p = this.palms[i], to = V().subVectors(h.pos, this.head.pos), reach = to.length(); let up = false;
      if (h.tracked && (!h.holding || (h.source === 'desktop' && h.holding.spec.left))) { if (h.source === 'desktop') up = !!h.palmUp; else if (h.source === 'controller') up = h.buttons.trigger >= 0.4 && h.buttons.grip < 0.5; else up = h.shape === 'open' && reach > 0.32 && h.pos.y > this.head.pos.y - 0.5 && h.palmNormal.dot(to.clone().normalize()) > 0.5; }
      if (p.spent && !up) p.spent = false; const on = up && !p.spent && p.energy > 0.02, was = p.on; p.on = on; p.dir.copy(h.source === 'desktop' ? this.head.fwd : to.normalize()); p.pos.copy(h.pos).addScaledVector(p.dir, PALM.ahead);
      if (on) p.energy = Math.max(0, p.energy - gdt / PALM.drain); else p.energy = Math.min(1, p.energy + gdt / PALM.refill + dt * 0.12); if (p.energy <= 0.02 && up) p.spent = true;
      if (on && !this.back) for (const n of this.needles) if (n.owner === 'foe' && !n.held && p.held.length < PALM.cap && n.dir.dot(p.dir) < -0.2 && seg(n.prev, n.pos, p.pos, p.pos) < PALM.radius) { const k = p.held.length; n.hold(p, new THREE.Vector3([0, -0.1, 0.1, -0.05, 0.06, 0][k], [0.06, -0.03, -0.02, 0.13, 0.14, -0.12][k], -0.03 * (k % 3))); p.held.push(n); p.ring.pulse = 1; p.energy = Math.min(1, p.energy + 0.12); this.sfx.catchBell(n.pos); this.haptics.play(i, 'stop'); this.note('stop'); }
      p.held = p.held.filter((n) => !n.gone && n.held === p); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), p.dir);
      for (const n of p.held) { const g = n.off.clone().applyQuaternion(q).add(p.pos); n.pos.lerp(g, 1 - Math.exp(-dt * 14)); n.prev.copy(n.pos); n.dir.lerp(p.dir, 1 - Math.exp(-dt * 5)).normalize(); n.sync(); }
      if (p.held.length && h.source !== 'desktop' && (h.vel.dot(p.dir) > PALM.push || (was && !on))) this.pushPalm(i, h.vel.length() > 0.7 ? h.vel.clone().normalize().lerp(p.dir, 0.5) : p.dir); else if (p.held.length && h.source === 'desktop' && was && !on) this.pushPalm(i, this.head.fwd);
      p.ring.update(dt, on, p.pos, p.dir, p.energy);
    });
  }
  // where a figure will be when something that fast gets there (everyone keeps moving)
  lead(f, p, speed) { const c = f.world('chest'); return f.vel ? c.addScaledVector(f.vel, Math.min(0.9, c.distanceTo(p) / speed)) : c; }
  target(pos, dir, cone, skip = null) { let b = null; for (const f of this.foes) if (f.solid && !skip?.has(f) && !this.world.rail?.blocks(f.pos, pos)) { const a = V().subVectors(f.world('chest'), pos).normalize().angleTo(dir) * 180 / Math.PI; if (a < cone && (!b || a < b.a)) b = { a, f }; } return b?.f || null; }
  // one for each of them first; what is left goes to the same ones again, spread to both sides and lower: whoever rolls away from one shot rolls into the next
  pushPalm(i, dir) {
    const p = this.palms[i]; this.share(p.held, dir, PALM.cone);
    if (p.held.length) { this.sfx.hit('palm', p.pos, 1); this.haptics.play(i, 'push'); this.rings.spawn(p.pos, this.head.pos, 0.3, 0.4); this.past.act(this.sceneT, 'push', { hand: i, p: p.pos.clone(), dir: dir.clone().normalize(), n: p.held.length }); this.note('push', { n: p.held.length }); } p.held = []; p.spent = true; }
  share(list, dir, cone) { const used = new Set(), many = new Map(); for (const n of list) { const f = this.target(n.pos, dir, cone, used) || this.target(n.pos, dir, cone); if (!f) { n.fire(dir, FOE.needleBack, 'player'); continue; } used.add(f); const k = many.get(f) || 0; many.set(f, k + 1);
      const to = V().subVectors(this.lead(f, n.pos, FOE.needleBack), n.pos), side = V().crossVectors(to, Y).normalize(); const [x, y] = [[0, 0], [0.45, -0.5], [-0.45, -0.5], [0.95, -0.75], [-0.95, -0.75], [0, -0.7]][k % 6]; to.y += y; n.fire(to.addScaledVector(side, x), FOE.needleBack, 'player'); if (f.spec.pair) n.seek = f; } }

  needleHits() {
    const [h, ta, tb] = this.body();
    for (const n of this.needles) {
      if (n.held || n.gone || (this.back && n.owner === 'foe')) continue;
      for (const hd of this.hands) if (n.owner === 'foe' && hd.holding) { const it = hd.holding; if (it.type === 'slug') { if (seg(n.prev, n.pos, hd.pos, hd.pos) < 0.14 && this.snatch(hd, n)) break; } if (it.type === 'drop' && it.n > 3) { if (seg(n.prev, n.pos, it.pos, it.pos) < it.r + 0.1) { this.breakNeedle(n); this.soak(it, -4); this.sfx.drip(it.pos, true); this.haptics.play(hd.idx, 'catch'); this.note('swallow'); break; } continue; } const [a, b] = it.isBlade ? it.blade() : [it.pos, it.pos]; if (seg(n.prev, n.pos, a, b) < it.r + 0.06) { this.breakNeedle(n); this.haptics.play(hd.idx, 'clash'); this.sfx.clash(n.pos); if (!it.isBlade && !it.spec.aim) this.dropItem(it, true); this.note('cut'); break; } }
      if (n.gone) continue;
      if (n.owner === 'foe') { const d = seg(n.prev, n.pos, h, h); n.nearest = Math.min(n.nearest, d); if (d < BODY.headR || seg(n.prev, n.pos, ta, tb) < BODY.torsoR) { if (this.hit(n.pos.clone(), 'needle') !== 'brink') this.breakNeedle(n); return; } if (this.cat?.alive && seg(n.prev, n.pos, this.cat.a, this.cat.b) < 0.14) { this.lose(n.dir, n.pos.clone()); this.breakNeedle(n); continue; } if (n.nearest < BODY.near && d > n.nearest + 0.02 && !n.passed) { n.passed = true; this.sfx.graze(n.pos); this.haptics.play(n.pos.x < h.x ? 0 : 1, 'near'); this.note('near'); } }
      for (const f of this.foes) if (f.solid && !(n.owner === 'foe' && (n.from === f && n.flown < 1.2))) { if (f.pane && f.pane.position.distanceTo(n.pos) < 0.42) { this.shatterFoe(f, n.dir, n.pos); this.breakNeedle(n); break; } if (f.rig.partList.some((p) => seg(n.prev, n.pos, p.wa, p.wb) < p.r + 0.03)) { this.shatterFoe(f, n.dir, n.pos, n.owner === 'foe' ? 'own' : 'needle'); this.breakNeedle(n); break; } }
    }
  }
  breakNeedle(n) { this.sparks.burst(n.pos, 14, 1.4, new THREE.Color(n.owner === 'foe' ? COLORS.shu : COLORS.gold), null, 0.7, 0.018); n.remove(); }
  fists() {
    const [h, ta, tb] = this.body();
    // blades: the whole edge cuts; a palm or your own blade stops it
    for (const f of this.foes) { const e = f.edge(); if (!e) { f.lastEdge = null; continue; } const was = f.lastEdge || e; f.lastEdge = e; const stop = (dir) => { f.stagger(dir, 0.5); this.sfx.clash(e[1]); this.sparks.burst(e[1], 26, 2, new THREE.Color(0xffffff), null, 0.5, 0.02); this.hitstop.trigger('strong'); this.note('clash'); };
      const m = this.palms.find((q) => q.on && seg(e[0], e[1], q.pos, q.pos) < PALM.radius * 0.8); if (m) { m.ring.pulse = 1; m.energy = Math.max(0.05, m.energy - 0.35); stop(m.dir); this.haptics.play('both', 'stop'); continue; }
      const b = this.hands.find((q) => q.holding?.isBlade && seg(e[0], e[1], ...q.holding.blade()) < 0.075); if (b) { stop(V().subVectors(f.pos, this.head.pos)); this.haptics.play(b.idx, 'clash'); continue; }
      const cut = (p, q, r) => seg(e[0], e[1], p, q) < r || seg(was[1], e[1], p, q) < r; if (this.cat?.alive && cut(this.cat.a, this.cat.b, 0.12)) this.lose(V().subVectors(e[1], was[1]).setY(-0.2).add(V().set(0, 0, 1e-3)).normalize(), this.cat.eye.clone()); if (cut(h, h, BODY.headR + 0.02) || cut(ta, tb, BODY.torsoR)) { this.hit(e[1], 'blade'); return; } }
    for (const f of this.foes) { const p = f.fist(); if (!p) { f.lastFist = null; continue; } const a = f.lastFist || p; f.lastFist = p; let stopped = false; this.palms.forEach((m, i) => { if (!stopped && m.on && seg(a, p, m.pos, m.pos) < PALM.radius * 0.85) { stopped = true; m.ring.pulse = 1; m.energy = Math.max(0.05, m.energy - 0.3); f.stagger(m.dir, 0.55); this.sfx.catchBell(p); this.haptics.play(i, 'stop'); this.note('stopfist'); } }); if (!stopped && this.cat?.alive && seg(a, p, this.cat.a, this.cat.b) < 0.12 + FOE.fistR) this.lose(V().subVectors(p, a).add(V().set(0, 0, 1e-3)).normalize(), p.clone()); if (!stopped && (seg(a, p, h, h) < BODY.headR + FOE.fistR || seg(a, p, ta, tb) < BODY.torsoR + FOE.fistR)) { this.hit(p, 'fist'); return; } }
  }

  shatterFoe(f, dir, at, by = 'hand', how = {}) {
    const mate = f.spec.pair && this.foes.find((o) => o !== f && o.spec.pair === f.spec.pair && o.alive); if (f.spec.pair) f.hp = mate && !(mate.open > 0) ? 2 : 1;   // two who are one: both must lie broken at the same time
    const jade = new THREE.Color(f.tint || COLORS.glass), hit = { at, by: how.n ? 'cut' : ['boom', 'pendulum', 'bamboo'].includes(by) ? by : 'hit', ...how }, burst = (p, d) => { this.sfx.crack(p, 1, 9); this.sfx.kintsugi(p, 0.05); this.sparks.burst(p, 90, 2.6, jade, d, 1.5, 0.05); };
    if (hit.by === 'cut') hit.done = (p) => { burst(p, dir.clone().multiplyScalar(0.6)); this.sfx.hit('fist', p, 0.6, false); }; const r = f.struck(dir, hit);
    if (r === 'pane') { this.sfx.shatterCup(at); this.sparks.burst(at, 60, 2, new THREE.Color(0x8fd0e8), dir.clone().multiplyScalar(0.8), 1.1, 0.04); this.hitstop.trigger('strong'); }
    else if ((r === 'kill' ? f.rig.wreck : f.wreck)?.halves) { this.sfx.slice(at); this.sfx.clash(at); this.sparks.burst(at, 30, 1.8, new THREE.Color(0xffffff), dir.clone().multiplyScalar(1.4), 0.6, 0.016); this.hitstop.trigger(r === 'reform' ? 'heavy' : 'strong'); this.note('halved', { id: f.id }); }
    else { this.sfx.hit('fist', at, 1, true); burst(at, dir.clone().multiplyScalar(1.6)); this.sparks.burst(at, 24, 1.6, new THREE.Color(0xffffff), dir.clone(), 0.8, 0.022); this.hitstop.trigger(r === 'reform' ? 'heavy' : 'strong'); }
    if (r === 'reform' && f.spec.pair) { f.lie(this.sceneT, 0.75); this.sfx.catchBell(at); if (this.items.filter((i) => i.state === 'rest' || i.state === 'come').length < 2) this.loot(f, at.clone()); /* and something to try it again with */ if (!this.halfSaid) { this.halfSaid = true; this.words('片方だけでは、戻る', ''); } } else if (r === 'reform' && f.hp === 1) this.faceMirror(f); else if (r === 'reform') { const a = this.rng.range(-0.9, 0.9); f.reformAt(a, this.rng.range(3.6, 5.2)); } if (r === 'kill' && mate) { mate.finish(); this.shattered++; if (mate.loot) this.loot(mate, mate.pos.clone().setY(1)); this.sfx.kintsugi(mate.pos.clone().setY(1), 0); this.note('pair'); } if (r === 'kill') { this.world.echo(at, 0.8); if (this.world.lanterns) this.world.lanterns.light(this.world.now, at, this.def.lamps ?? 3); if (this.world.wave) { this.world.ripple(f.pos, 2.4); this.sfx.drip(f.pos.clone(), true); } this.wind((this.def.wind ?? 0.5) * (this.world.name === 'sea' && !this.hands.some((h) => h.holding && !h.holding.spec.left) ? 2 : 1)); /* by the sea, with nothing in the other hand, twice as much */ this.shattered++; this.music.strike(this.shattered, this.total, at); if (f.loot && !this.def.bare) this.loot(f, at); if (f.flip) this.pour(f); } this.note(r, { id: f.id, by, kind: f.kind });
  }
  // the folded city: break one who stands overhead, and his glass comes down on whoever is below him, a second and a half later — of YOUR time
  pour(f) {
    const c = f.world('chest'), G = 4.4, v = 0.9, t = (Math.sqrt(v * v + 2 * G * Math.max(0.2, c.y - 1.2)) - v) / G, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), under = this.foes.filter((o) => o.solid && !o.flip && flat(o.pos, c) < 3.6).sort((a, b) => flat(a.pos, c) - flat(b.pos, c))[0], w = f.rig.wreck;
    const to = under ? under.pos.clone().addScaledVector(under.vel || V(), t * 0.85) : c.clone(), r = () => Math.random() - 0.5; if (w) { w.life = t + 1.5; for (const d of w.list) { const p = d.mesh.position; d.wait *= 0.6; d.v.set((to.x - p.x) / t + r() * 0.8, -v + r() * 0.9, (to.z - p.z) / t + r() * 0.8); d.v0.copy(d.v); } }
    this.falls.push({ t, at: to.setY(0) }); this.note('pour', { under: !!under });
  }
  landings(gdt) {
    for (const q of this.falls) { q.t -= gdt; if (q.t > 0) continue; q.done = true; const p = q.at.clone().setY(1.2); this.sfx.shatterCup(p); this.sparks.burst(q.at.clone().setY(0.1), 40, 1.8, new THREE.Color(COLORS.glass), new THREE.Vector3(0, 0.8, 0), 0.9, 0.03);
      for (const f of this.foes.slice()) if (f.solid && !f.flip && Math.hypot(f.pos.x - q.at.x, f.pos.z - q.at.z) < 1.1) { const at = f.world('chest'), d = new THREE.Vector3(0, -1, -0.2).normalize(); if (f.pane) this.shatterFoe(f, d, f.pane.position.clone(), 'pour'); if (f.alive) this.shatterFoe(f, d, f.world('head'), 'pour'); } }
    this.falls = this.falls.filter((q) => !q.done);
  }
  // The end of the last one. Everything else goes: the others, the shots, whatever you hold. He gathers right in front of you, and does
  // what you do. Strike and he strikes; there is nothing to win. Put your palm to his, and he goes up as snow.
  faceMirror(f) {
    this.queue = []; for (const o of this.foes) if (o !== f && o.alive) o.gassho(); for (const n of this.needles) this.breakNeedle(n); this.needles = []; for (const l of this.lines) l.hide();
    for (const it of this.items.slice()) { this.sparks.burst(it.pos, 26, 0.7, new THREE.Color(0x9db8e6), new THREE.Vector3(0, 0.5, 0), 1.4, 0.02); this.dropItem(it, false); it.remove(); } this.items = [];
    const n = this.head.fwd.clone().setY(0).normalize().negate(), c = this.head.pos.clone().addScaledVector(n, -0.55); this.glass = { f, n, p: c, t: 0, real: 0, hold: 0, clash: 0, hint: false }; f.hands.L.p.set(-0.2, 0.85, 0.08); f.hands.R.p.set(0.2, 0.85, 0.08);
    this.music.set('blank'); this.sfx.catchBell(c); this.face(0, 0); this.wordsThere('鏡', ''); this.note('mirror', { id: f.id });
  }
  wordsThere(a, b, g = this.glass) { const h = this.head.pos, at = (y) => g.p.clone().addScaledVector(g.n, -1.45).setY(h.y + y); this.words(a, b); this.say.at(at(1.0), h); this.tip.at(at(0.29), h); }
  face(dt, gdt) {
    const g = this.glass, f = g.f, h = this.head; g.t += gdt + dt * 0.25; const k = Math.min(1, g.t / 1.1), e = k * k * (3 - 2 * k), side = (p) => V().subVectors(p, g.p).dot(g.n);
    if (k >= 1) g.real += dt; let touch = null;
    for (const q of this.hands) { if (!q.tracked || k < 1) continue; const s = side(q.pos), v = -q.vel.dot(g.n), on = g.p.clone().addScaledVector(V().subVectors(q.pos, g.p).addScaledVector(g.n, -s), 1);
      if (v > HIT.v && s < 0.08 && q.cooldown <= 0) { q.cooldown = 0.4; q.stuck = on.clone().addScaledVector(g.n, 0.04); g.clash++; g.hold = 0; this.sfx.clash(on); this.sfx.hit('palm', on, 1); this.haptics.play(q.idx, 'clash'); this.hitstop.trigger('strong'); this.rings.spawn(on, h.pos, 0.13, 0.4); this.sparks.burst(on, 18, 1.2, new THREE.Color(0x6f8fd8), null, 0.7, 0.014); this.note('mirrorclash'); }
      else if ((s < 0.13 || (q.palmUp && q.source === 'desktop' && h.fwd.dot(g.n) < -0.7)) && q.vel.length() < 0.7 && Math.abs(on.y - h.pos.y) < 0.75) touch ||= { q, on };
      if (s < 0.03) q.disp.addScaledVector(g.n, 0.03 - s); }
    f.mirror(dt, { pos: h.pos, quat: h.quat, eye: this.eyeY || 1.6, hands: this.hands.map((q) => q.tracked ? q.disp : null) }, g, e);
    const was = g.hold; g.hold = touch ? g.hold + dt : Math.max(0, g.hold - dt * 2); if (touch) { g.on = touch.on; if (Math.floor(was / 0.16) !== Math.floor(g.hold / 0.16)) this.haptics.play(touch.q.idx, 'still'); if (was === 0) { this.sfx.kintsugi(touch.on, 0); this.rings.spawn(touch.on, h.pos, 0.07, 0.5); } }
    // a circle closes around the two hands; his blue turns to snow
    const c = Math.min(1, g.hold / 1.1); this.circle.set(c); if (g.on) { this.circle.m.position.copy(g.on); this.circle.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), g.n); this.circle.m.scale.setScalar(0.24); } f.rig.mat.userData.uniforms.uGlass.value.set(f.tint).lerp(new THREE.Color(0xbfd2f2), c * 0.8);
    if (!g.hint && (g.clash >= 2 || g.real > 3.5)) { g.hint = true; this.wordsThere(g.clash ? '打てば、打ち返される' : '同じ、掌', this.mode === 'xr' ? '掌を、合わせる' : '右ボタンを押して、掌を合わせる'); }
    if (c < 1) return; const at = f.world('chest'); this.words('', ''); this.glass = null; this.quiet = g; this.circle.set(0); f.rise(g.on); this.shattered++; this.music.strike(1, 1, at); this.haptics.play('both', 'stop'); this.sfx.catchBell(at); this.rings.spawn(at, h.pos, 0.45, 1.4);
    this.sparks.burst(at, 150, 0.9, new THREE.Color(0x6f8fd8), new THREE.Vector3(0, 1.1, 0), 3, 0.026); this.sparks.burst(at, 90, 0.7, new THREE.Color(0xc4d6f4), new THREE.Vector3(0, 0.8, 0), 3, 0.03); this.note('kill', { id: f.id, by: 'palm', kind: 'master' });
  }
  // the weapon of a shattered figure comes to you, turning slowly: take it out of the air
  loot(f, at) { const free = this.items.filter((i) => i.state === 'rest' || i.state === 'come'); if (free.length >= 4) this.dropItem(free[0], true); const it = new Item(this.scene, f.loot, at, 0); it.state = 'come'; it.from = at.clone(); it.t = 0; const s = free.some((i) => (i.goalX || i.pos.x - this.head.pos.x) > 0.1) ? -1 : 1; it.goalX = s * (0.27 + 0.06 * (free.length > 1 ? 1 : 0)); it.goalY = -0.3 - 0.07 * (free.length % 2); this.items.push(it); }
  burst(it, hush) {
    const p = it.pos.clone(); this.dropItem(it, false); it.remove(); const b = new Bubble(this.scene, p, hush ? 2.3 : 2.0, hush ? 5 : 0.7, hush ? 0x6fb6ee : COLORS.shu, hush ? 0.26 : 0.42, hush ? 0xffffff : 0xffa62e); b.hush = hush; this.bubbles.push(b); this.note(hush ? 'hush' : 'boom');
    if (hush) { this.sfx.catchBell(p); this.sfx.kintsugi(p, 0.05); return; }
    this.sfx.boom(p); this.haptics.play('both', 'hurt'); this.sparks.burst(p, 80, 4, new THREE.Color(COLORS.shu), null, 0.9, 0.04); for (const n of this.needles) if (n.pos.distanceTo(p) < 2) this.breakNeedle(n); for (const f of this.foes.slice()) if (f.solid && f.world('chest').distanceTo(p) < 2.15) { if (f.pane) this.shatterFoe(f, V().subVectors(f.world('chest'), p), f.pane.position.clone(), 'boom'); if (f.alive) this.shatterFoe(f, V().subVectors(f.world('chest'), p).add(new THREE.Vector3(0, 0.5, 0)), f.world('chest'), 'boom', { from: p }); }
  }
  // where a pointed weapon really points: along it, bent a little toward a figure that is almost on the line
  aimFrom(h, p, dir, cone, sp = 24) { if (h.source === 'desktop') { const f = this.target(this.head.pos, this.head.fwd, 5); return V().subVectors(f ? this.lead(f, p, sp) : this.head.pos.clone().addScaledVector(this.head.fwd, 12), p).normalize(); } const f = this.target(p, dir, cone), g = this.toBell(p, dir, cone + 3, f); return g ? g.normalize() : f ? V().subVectors(this.lead(f, p, sp), p).normalize() : dir.clone(); }
  // the bell, if it is nearer to where you aim than any figure (f)
  toBell(p, dir, cone, f = null) { const go = this.world.gong; if (!go) return null; const d = V().subVectors(go.p, p), a = d.angleTo(dir); return a * 180 / Math.PI < cone && !(f && V().subVectors(f.world('chest'), p).angleTo(dir) < a) ? d : null; }
  fire(h) {
    const it = h.holding, g = it.spec.gun; if (it.cool > 0) return; if (it.ammo <= 0) { if (h.trig) { this.sfx.click(h.pos); this.haptics.play(h.idx, 'grab'); if (h.source === 'desktop') this.release(h, this.head.fwd.clone().multiplyScalar(9).add(new THREE.Vector3(0, 0.3, 0))); } return; }
    it.cool = g.gap; it.useAmmo(); this.pulse = Math.max(this.pulse, 0.28); const p = it.pos.clone().addScaledVector(it.forward(), it.type === 'shotgun' ? 0.5 : 0.24).add(new THREE.Vector3(0, 0.06, 0)), d = this.aimFrom(h, p, it.forward(), 6);
    this.bullets(p, d, g); this.past.act(this.sceneT, 'shot', { hand: h.idx, p, dir: d, type: it.type });
    this.world.echo(p, 0.6); this.sfx.shot(p, g.n > 1 ? 1 : 0); this.haptics.play(h.idx, g.n > 1 ? 'push' : 'fist'); this.sparks.burst(p, 10, 1.5, new THREE.Color(COLORS.gold), d.clone().multiplyScalar(3), 0.25, 0.022); it.quat.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).applyQuaternion(it.quat), g.n > 1 ? 0.5 : 0.22)); this.note('fire', { k: it.type });
  }
  bullets(p, d, g) { for (let i = 0; i < g.n; i++) { const e = d.clone(); if (g.spread) e.add(new THREE.Vector3(this.rng() - 0.5, this.rng() - 0.5, this.rng() - 0.5).multiplyScalar(g.spread * 2 * (i || g.n === 1 ? 1 : 0))); this.needles.push(new Needle(this.scene, p, e, g.speed, 'player', null, 'bullet')); } }
  shootBow(it, dir, draw) { if (it.ammo <= 0) return; it.useAmmo(); this.pulse = Math.max(this.pulse, 0.28); const h = it.hands[0], p = it.pos.clone().addScaledVector(dir, 0.1), k = Math.min(1, draw / 0.42), d = this.aimFrom(h, p, dir, 7, 9 + 13 * k); this.needles.push(new Needle(this.scene, p, d, 9 + 13 * k, 'player', null, 'arrow')); this.past.act(this.sceneT, 'arrow', { hand: h.idx, p, dir: d, type: it.type, v: 9 + 13 * k }); this.sfx.twang(p); this.haptics.play('both', 'fist'); this.note('arrow', { k: +k.toFixed(2) }); }
  loose(h) { const it = h.nock; h.nock = null; if (!it.hands[0]) return; const d = V().subVectors(it.pos, h.pos), L = d.length(); it.mesh.userData.draw(0, it.ammo > 1); if (L > 0.14) this.shootBow(it, d.normalize(), L - 0.1); }

  strikes(dt) {
    for (const h of this.hands) {
      if (!h.tracked || h.disabled > 0 || h.cooldown > 0) continue; const it = h.holding; if (this.palms[h.idx].on) continue;
      let a = h.dispPrev, b = h.disp, r = HIT.r, v = h.vel.clone(), blade = null; if (it) { if (it.hands[0] !== h) continue; if (it.isBlade) { blade = it.blade(); v = V().subVectors(it.tip, it.prevTip).divideScalar(dt); r = 0.05; a = it.prevTip; b = it.tip; } else { a = it.prevPos; b = it.pos; r = it.r + 0.02; } }
      if (v.length() < HIT.v) continue; if (Math.abs(this.sceneT - (h.blowAt ?? -9)) > 0.35) { h.blowAt = this.sceneT; this.past.act(this.sceneT, 'blow', { hand: h.idx }); }
      const wall = this.world.gates?.list.length && this.world.gates.shut(a, b); if (wall && v.z < -0.5) { const at = b.clone().setZ(wall.z); this.world.gates.smash(wall, at, v.clone().normalize()); h.cooldown = HIT.cool; h.stuck = h.disp.clone(); this.haptics.play(h.idx, 'push'); this.sfx.boom(at); this.sfx.crack(at, 1, 9); this.hitstop.trigger('heavy'); this.sparks.burst(at, 90, 2.6, new THREE.Color(this.world.def().light), v.clone().normalize().multiplyScalar(1.5), 1.4, 0.04); this.words('大道、無門', ''); this.note('nogate'); continue; }
      if (blade && this.world.grove) { const c = this.world.grove.cut(blade[0], blade[1], it.prevTip, v, this.foes.filter((f) => f.solid).map((f) => f.pos)); if (c) { this.sfx.slice(c); this.haptics.play(h.idx, 'clash'); this.hitstop.trigger('strong'); this.sparks.burst(c, 16, 1.2, new THREE.Color(0xeef3d8), v.clone().setLength(0.8), 0.7, 0.014); h.cooldown = HIT.cool; this.note('bamboocut'); continue; } }
      for (const f of this.foes) { if (!f.solid) continue; const on = f.pane ? seg(a, b, f.pane.position, f.pane.position) < 0.36 : f.rig.partList.some((p) => seg(a, b, p.wa, p.wb) < p.r + r || (blade && seg(blade[0], blade[1], p.wa, p.wb) < p.r + r)); if (!on) continue; const d = v.clone().normalize(); h.cooldown = HIT.cool; h.stuck = h.disp.clone(); this.haptics.play(h.idx, blade ? 'clash' : 'fist'); this.shatterFoe(f, d, b.clone(), it ? it.type : 'hand', it?.type === 'katana' ? { n: V().subVectors(blade[1], blade[0]).cross(v).normalize(), at: blade[0].clone().lerp(blade[1], 0.6) } : { power: Math.min(1.7, 0.6 + v.length() * 0.22) }); if (it?.spec.pop) this.pop(it); break; }
    }
  }
  // the place itself: a cut stalk coming down, a pendulum the height of a house. Both run on your time, and spare nobody
  worldHits(gdt) {
    const smash = (a, b, r, dir, by) => { for (const f of this.foes.slice()) if (f.solid && f.state !== 'grow' && f.rig.partList.some((p) => seg(a, b, p.wa, p.wb) < p.r + r)) { const at = f.world('chest'); if (f.pane) this.shatterFoe(f, dir, f.pane.position.clone(), by); if (f.alive) this.shatterFoe(f, dir, at, by); } };
    if (this.world.grove) for (const s of this.world.grove.update(gdt)) { if (s.landed) { this.sfx.topple(s.b); this.haptics.play('both', 'push'); this.sparks.burst(s.a.clone().lerp(s.b, 0.6), 40, 1.5, new THREE.Color(0x86b896), null, 0.8, 0.03); this.note('topple'); } if (s.steep > 0.35) smash(s.a, s.b, 0.16, s.dir.clone().setY(-0.4), 'bamboo'); }
    const rl = this.world.rail; if (rl && gdt > 0) {
      for (const f of this.foes.slice()) if (f.solid && rl.hits(f.pos, 0.12, 0.03)) { const at = f.world('chest'), d = new THREE.Vector3(-1, 0.3, 0.15).normalize(); this.sfx.boom(at); this.haptics.play('both', 'push'); if (f.pane) this.shatterFoe(f, d, f.pane.position.clone(), 'train'); if (f.alive) this.shatterFoe(f, d, at, 'train');
        // what is left of him is thrown ahead of the train and out over your platform, not under the wheels
        for (const q of f.rig.debris || []) { q.v.x -= 5 + Math.random() * 6; q.v.y += 0.6 + Math.random() * 1.6; q.v.z += 4 + Math.random() * 4; } this.sparks.burst(at.clone().add(new THREE.Vector3(-1.2, 0.2, 1.9)), 70, 3, new THREE.Color(f.tint || COLORS.glass), new THREE.Vector3(-5, 1.4, 3.4), 1.4, 0.05); }
      for (const n of this.needles) if (!n.held && !n.gone && rl.hits(n.pos)) { this.sfx.clash(n.pos); this.breakNeedle(n); this.note('trainwall'); }
      for (const it of this.items) if (it.state === 'flying' && rl.hits(it.pos, it.r)) { if (it.type === 'bomb' || it.type === 'hush') { this.burst(it, it.type === 'hush'); continue; } const s = it.pos.z > -6.7 ? 1 : -1; it.pos.z = -6.7 + s * (1.8 + it.r); it.vel.set(it.vel.x * 0.4 - 3, Math.max(1.2, it.vel.y), s * Math.max(1.2, Math.abs(it.vel.z) * 0.45)); if (it.back) it.back.t = 1; this.sfx.clash(it.pos); this.sparks.burst(it.pos, 16, 2, new THREE.Color(0xffffff), new THREE.Vector3(-2, 0.5, s), 0.5, 0.02); this.note('trainwall'); }
    }
    const go = this.world.gong; if (go && gdt > 0) {
      for (const n of this.needles) if (n.owner === 'player' && !n.held && !n.gone && seg(n.prev, n.pos, go.p, go.p) < go.r) { this.breakNeedle(n); this.gong(n.pos, n.dir.z); }
      for (const it of this.items) if (it.state === 'flying' && !it.struck && seg(it.prevPos, it.pos, go.p, go.p) < go.r + it.r) { if (it.type === 'bomb' || it.type === 'hush') { this.gong(it.pos, it.vel.z); this.burst(it, it.type === 'hush'); continue; } it.struck = true; this.gong(it.pos, it.vel.z); it.vel.multiplyScalar(-0.35); it.vel.y += 1; if (it.back) it.back.t = 1; }
      // the sound goes out as fast as you move: shots on their way fall as snow, panes break, whoever stands is pushed back
      if (!go.ready) { for (const n of this.needles) if (n.owner === 'foe' && !n.held && !n.gone && go.passed(n.pos)) { this.breakNeedle(n); this.note('gongshot'); } for (const f of this.foes.slice()) if (f.solid && go.passed(f.world('chest'))) { const d = V().subVectors(f.pos, go.p).setY(0).normalize(); if (f.pane) this.shatterFoe(f, d, f.pane.position.clone(), 'gong'); else if (!['leap', 'drop', 'grow', 'stop'].includes(f.state)) f.stagger(d, 0.7); this.note('gongfoe', { id: f.id }); } if (go.passed(this.head.pos)) { this.haptics.play('both', 'push'); this.rings.spawn(this.head.pos.clone().add(new THREE.Vector3(0, 0, -0.6)), this.head.pos, 0.5, 0.6); this.note('gongyou'); } }
    }
    const z = this.world.hazard; if (z && gdt > 0 && z.p.distanceTo(z.was) > 1e-4) { const v = V().subVectors(z.p, z.was).normalize(); smash(z.was, z.p, z.r, v.clone().setY(0.3), 'pendulum'); for (const n of this.needles) if (!n.held && !n.gone && Math.abs(n.pos.z - z.p.z) < 0.35 && n.pos.distanceTo(z.p) < z.r) this.breakNeedle(n); }
  }
  gong(at, vz) { const go = this.world.gong; if (!go.ready) { this.sfx.clash(at); return; } this.world.strike(vz > 0 ? -1 : 1); this.sfx.bell(go.p, 1.6, 7, 131); this.sfx.bell(go.p, 0.7, 5, 262); this.hitstop.trigger('heavy'); this.haptics.play('both', 'stop'); this.sparks.burst(at, 40, 1.8, new THREE.Color(0xffffff), new THREE.Vector3(0, 0.4, 1.4), 1, 0.02); this.note('gong'); }
  // 門の外、何の音ぞ: strike the rain that hangs in the air and it flies. A drop takes a shot out of the air; three of them take a figure.
  // One blow sends five at most, and they spread: near you that is often enough, five metres away it takes several. They must reach that far: when they
  // did not, you could cut down every shot of a distant gun for ever and neither of you could win
  fling(list) {
    let n = 0; const b = (this.blow ||= [{}, {}]); for (const e of list) { const B = b[e.hand]; if (this.clock - (B.at ?? -9) > 0.3) { B.n = 0; B.at = this.clock; } if (e.v < 1.5 || B.n >= 5 || e.dir.dot(V().subVectors(e.p, this.head.pos).normalize()) < -0.15) continue; n++; B.n++; if (this.hands[e.hand].source === 'desktop') e.dir.copy(this.head.fwd); const f = this.target(e.p, e.dir, 24), d = f ? this.lead(f, e.p, 7.5).sub(e.p).normalize().lerp(e.dir, 0.12) : e.dir.clone(), r = () => (Math.random() - 0.5) * 0.42; this.spray.add(e.p, d.add(new THREE.Vector3(r(), r() + 0.02, r()))); }
    if (n && this.clock - (this.flungAt || -1) > 0.25) { this.flungAt = this.clock; const e = list[0]; this.sfx.whoosh(e.p, 2.2); this.haptics.play(e.hand, 'clash'); this.note('fling'); }
  }
  splash(d) {
    const n = this.needles.find((q) => q.owner === 'foe' && !q.held && !q.gone && seg(d.prev, d.pos, q.prev, q.pos) < 0.17); if (n) { d.gone = true; this.sfx.drip(n.pos, true); this.breakNeedle(n); this.note('raincut'); return; }
    for (const f of this.foes) { if (!f.solid) continue; const pane = f.pane && f.pane.position.distanceTo(d.pos) < 0.42; if (!pane && !f.rig.partList.some((p) => seg(d.prev, d.pos, p.wa, p.wb) < p.r + 0.05)) continue; d.gone = true; const dir = d.vel.clone().normalize(); this.sparks.burst(d.pos, 5, 1.1, new THREE.Color(0x3f6fd6), null, 0.5, 0.012); this.sfx.drip(d.pos, true);
      if (this.sceneT - (f.wetT ?? -9) > 1.2) f.wet = 0; f.wetT = this.sceneT; f.wet = (f.wet || 0) + 1; if (f.wet >= 3) { f.wet = 0; this.shatterFoe(f, dir, d.pos.clone(), 'rain', { power: 0.8 }); } return; }
  }
  // what is about to come, as a thin vermilion line that fills from the figure to you
  threats() { let i = 0; for (const f of this.foes) { const t = f.threat; if (!t || !f.alive || i >= this.lines.length) continue; const a = t.from, b = t.kind === 'needle' ? a.clone().lerp(t.to, Math.min(1, 0.12 + 0.88 * t.k)) : t.to; this.lines[i++].set([a, b], 1, 0.12 + 0.5 * t.k); } for (; i < this.lines.length; i++) this.lines[i].hide(); }

  // 気配: whoever is about to strike from outside your view, and whatever flies at you from there, glows in the corner of your eye, on that side.
  // Look that way and it is gone: then you see him
  unseen(dt) {
    const h = this.head.pos, inv = this.head.quat.clone().invert(), at = [], put = (p, k) => { const v = V().subVectors(p, h).normalize().applyQuaternion(inv), a = Math.acos(Math.max(-1, Math.min(1, -v.z))); if (a < 0.72) return; const s = V().set(Math.abs(v.x) < 0.05 ? 0.05 * (v.x < 0 ? -1 : 1) : v.x, v.y * 0.4, 0).normalize(); at.push([s, k * Math.min(1, (a - 0.72) / 0.14)]); };
    if (this.state === 'play' && !this.back) { for (const f of this.foes) if (f.alive && f.threat && !(f.hid > 0.4)) put(f.world('chest'), 0.45 + 0.55 * f.threat.k); for (const n of this.needles) { if (n.owner !== 'foe' || n.held || n.gone) continue; const d = V().subVectors(h, n.pos), l = d.length(); if (l < 5 && d.dot(n.dir) > 0.8 * l) put(n.pos, 1); } }
    at.sort((a, b) => b[1] - a[1]); if (this.mode === 'xr') this.vignette.material.uniforms.uEdge.value.set(0.79, 0.6); /* a headset shows about 48–55° to each side */ this.vignette.material.uniforms.uFrom.value.forEach((u, i) => { const side = i ? -1 : 1, t = at.find(([s]) => s.x * side > 0); if (t) { u.x = t[0].x; u.y = t[0].y; } u.w += ((t ? t[1] : 0) - u.w) * (1 - Math.exp(-dt * 9)); if (u.w < 0.01) u.w = 0; });
  }

  // ---------- things ----------
  grab(h) { const o = this.hands[1 - h.idx], bow = o.holding; if (bow?.spec.bow && bow.ammo > 0 && !h.holding && h.pos.distanceTo(bow.pos) < 0.42) { h.nock = bow; this.sfx.grab(h.pos); this.haptics.play(h.idx, 'grab'); return; }
    let b = null; for (const it of this.items) if (it.alive && it.state !== 'held') for (const g of it.gripPoints()) { const d = g.distanceTo(h.pos); if (d < (it.state === 'come' ? 0.3 : it.state === 'drift' ? 0.24 : ITEMS.grabDist) && (!b || d < b.d)) b = { it, d }; } const shot = h.holding ? null : this.shotAt(h.pos, CATCH.r); if (shot && (!b || shot.d < b.d) && this.snatch(h, shot.n)) return; if (!b && this.def.gather && !h.holding) return this.cup(h); if (!b) return; b.it.grab(h, this.clock); this.haptics.play(h.idx, 'grab'); this.sfx.grab(h.pos); this.haptics.holding[h.idx] = true; if (this.run && !b.it.spec.left && !b.it.spec.own) this.run.held++; /* what a scene is about is not a weapon: 素手 */ this.note('grab', { item: b.it.type }); }
  release(h, v = null) {
    const it = h.holding; if (!it) return; if (it.type === 'slug') return this.volley(h, it, v || h.throwVelocity(this.clock)); this.haptics.holding[h.idx] = false; if (!it.release(h)) return; v ||= h.throwVelocity(this.clock).multiplyScalar(HIT.throwBoost); const sp = v.length();
    if (sp > 1.6) { const f = this.target(it.pos, v.clone().normalize(), ITEMS.aimAssist), bell = this.toBell(it.pos, v, ITEMS.aimAssist, f); if (bell) { const fl = Math.max(sp, it.spec.min || 0, 8), t = bell.length() / fl; bell.y += 0.5 * (it.spec.g ?? ITEMS.gravity) * t * t; v.copy(bell.normalize().multiplyScalar(fl)); this.sfx.whoosh(it.pos, 3); } else if (f) { const fl = Math.max(sp, it.spec.min || 6), to = V().subVectors(this.lead(f, it.pos, fl), it.pos), t = to.length() / fl; to.y += 0.5 * (it.spec.g ?? ITEMS.gravity) * t * t; v.copy(to.normalize().multiplyScalar(Math.max(sp, it.spec.min || 6))); } else if (it.spec.min && sp < it.spec.min) v.setLength(it.spec.min); this.sfx.whoosh(it.pos, 3); }
    it.throwFrom(v, this.clock); it.pierced = 0; if (sp > 1.6 && !it.spec.spring) this.past.act(this.sceneT, 'throw', { hand: h.idx, p: it.pos.clone(), dir: v.clone().normalize(), type: it.type, v: v.length() }); it.back = it.spec.back ? { h, t: 0, v: Math.max(sp, 6) } : null; if (h.source === 'desktop' && it.type === 'star') { const n = this.items.find((x) => x.type === 'star' && x.state === 'rest'); if (n) { n.grab(h, this.clock); } } this.note('throw', { item: it.type, v: +sp.toFixed(1) });
  }
  dropItem(it, smash) { for (const h of it.hands.slice()) { it.release(h); this.haptics.holding[h.idx] = false; } if (smash) { this.sfx.shatterCup(it.pos); this.sparks.burst(it.pos, 24, 1.4, new THREE.Color(0x7d8894), null, 0.9, 0.025); it.remove(); } }
  // blades hang upright and guns point ahead, so nothing turns through your face
  restPose(it) { const s = it.pos.x > this.head.pos.x ? 1 : -1; return new THREE.Quaternion().setFromEuler(it.isBlade ? new THREE.Euler(0.95, 0, -0.25 * s) : new THREE.Euler(0.12, 0.3 * s, 0)); }
  moveItem(it, dt, gdt) {
    if (it.spec.spring && !this.back) it.mesh.userData.turn(gdt);
    if (it.state === 'held') { it.follow(dt, it.hands[0]); it.sync(); const nk = this.hands.find((q) => q.nock === it); if (nk) { const d = V().subVectors(it.pos, nk.pos); if (d.length() > 0.08) it.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), d, new THREE.Vector3(0, 1, 0).applyQuaternion(it.hands[0].quat))); it.sync(); it.mesh.userData.draw(Math.min(0.5, Math.max(0, d.length() - 0.1))); } return; }
    if (it.state === 'drift') return this.drift(it, gdt);
    if (it.state === 'come') { it.t += gdt; const k = Math.min(1, it.t / 1.15), e = 1 - Math.pow(1 - k, 2.2), g = this.head.pos.clone().add(new THREE.Vector3(it.goalX, it.goalY, -0.44)); it.pos.lerpVectors(it.from, g, e); it.pos.y += Math.sin(Math.PI * e) * 0.45; it.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0.3, 1, 0.2).normalize(), gdt * 5 * (1 - k))); if ((it.isBlade || it.spec.aim) && k > 0.5) it.quat.slerp(this.restPose(it), 1 - Math.exp(-dt * 12)); it.sync(); if (k >= 1) { it.state = 'rest'; it.home.copy(it.pos); this.rings.spawn(it.pos, this.head.pos, 0.09, 0.4); } return; }
    if (it.state === 'rest') { it.mesh.position.copy(it.pos).add(new THREE.Vector3(0, Math.sin(this.sceneT * 1.4 + it.id) * 0.012, 0)); if (it.isBlade || it.spec.aim) { it.quat.slerp(this.restPose(it), 1 - Math.exp(-dt * 4)); it.mesh.quaternion.copy(it.quat); } else it.mesh.rotation.y += gdt * 0.5; return; }
    if (it.back && it.state === 'flying') {   // the iron fan: out, round, and home to the hand
      const b = it.back; b.t += gdt; const h = b.h.pos; if (b.t > 0.55) { const to = V().subVectors(h, it.pos); it.vel.lerp(to.clone().setLength(Math.max(5, b.v)), 1 - Math.exp(-gdt * Math.min(12, 2.5 + b.t * 2.5))); if (to.length() < 0.28) { if (!b.h.holding) { it.grab(b.h, this.clock); this.sfx.grab(h); this.haptics.play(b.h.idx, 'catch'); this.note('return'); } else { it.state = 'rest'; it.home.copy(it.pos); } it.back = null; return; } }
    }
    const e = it.physics(gdt, this.clock); it.sync(); if (it.spec.pop && (e || it.bounced || it.state === 'ground' || it.age > 2.4)) return this.pop(it); if (it.type === 'ember' && gdt > 0) this.sparks.burst(it.pos, 2, 0.3, new THREE.Color(0xffc35a), null, 0.5, 0.01); if ((it.type === 'bomb' || it.type === 'hush') && (e || it.bounced || it.age > 2.4)) return this.burst(it, it.type === 'hush'); if (e === 'shatter' || (it.ghost && (e || it.state === 'ground' || it.age > 2.2))) { this.dropItem(it, true); return; } if (e === 'land') this.sfx.thud(it.pos);
    if (it.state === 'flying' && GROUND.y < 0 && it.pos.y < -3) { it.state = 'ground'; it.outside = 1; it.vel.set(0, 0, 0); }   // down there are only clouds: it comes back to you
    if (it.state === 'flying' && !it.rang && this.world.stalk(it.pos)) this.bamboo(it);
    if (it.state === 'flying' && it.vel.length() > 1.5) for (const f of this.foes) if (f.solid && !it.hitSet.has(f)) { const pane = f.pane && seg(it.prevPos, it.pos, f.pane.position, f.pane.position) < 0.42; if (pane || f.rig.partList.some((p) => seg(it.prevPos, it.pos, p.wa, p.wb) < p.r + it.r + 0.05)) { it.hitSet.add(f); if (it.spec.pop) return this.pop(it); if (it.type === 'bomb' || it.type === 'hush') return this.burst(it, it.type === 'hush'); this.shatterFoe(f, it.vel.clone().normalize(), it.pos.clone(), 'throw:' + it.type, it.type === 'fan' ? { n: new THREE.Vector3(0.12, 1, 0.1).normalize() } : {}); if (it.type === 'teacup') this.dropItem(it, true); else if (it.spec.pierce && ++it.pierced < it.spec.pierce) { /* straight through */ } else { it.vel.multiplyScalar(it.type === 'kettle' ? 0.6 : -0.2); it.vel.y += 1.4; } break; } }
    // a thing lying out of reach comes back to hang at your hand
    if (it.state === 'ground') { it.outside += gdt; if (it.outside > 1.6 && (it.spec.ammo && !it.ammo)) { this.dropItem(it, true); return; } if (it.outside > 1.6) { it.home.copy(this.head.pos).add(new THREE.Vector3(it.id % 2 ? 0.27 : -0.27, -0.38, -0.42)); it.goHome(); this.sfx.kintsugi(it.pos, 0); this.rings.spawn(it.pos, this.head.pos, 0.08, 0.4); } }
  }
}

Object.assign(Game.prototype, Catching);
await Promise.all([loadModels(), typefaces()]);
const game = new Game();
if (params.test) window.__app = { ready: true, game, t, missing, TIPS, Needle, Item, LIST, CHAPTERS, get state() { return game.state; }, get T() { return game.Tw; }, get log() { return game.log; }, run(n = 1, dt = TIME.testDt) { game.manual = true; for (let i = 0; i < n; i++) game.step(dt); }, draw() { game.renderer.render(game.scene, game.camera); }, info: () => ({ calls: game.renderer.info.render.calls, tris: game.renderer.info.render.triangles }) };
const vr = $('btn-vr'), pc = $('btn-pc'), note = $('vr-note');
pc.addEventListener('click', () => game.startPC()); vr.addEventListener('click', () => game.enterVR().catch((e) => { note.textContent = t('VR を始められませんでした: ') + e.message; }));
let said = ''; const tell = (s) => { said = s; note.textContent = t(s); }, noVR = () => { vr.disabled = true; tell('この端末では VR に入れません。マウスとキーボードで遊べます。'); };
if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then((ok) => { if (!ok) return noVR(); vr.disabled = false; tell('Meta Quest のブラウザで。コントローラーでも、手だけでも。'); }).catch(noVR); else noVR();
$('loading').classList.add('hidden');
$('btn-lang').addEventListener('click', () => { setLang(english() ? 'ja' : 'en'); if (said) tell(said); const u = new URL(location.href); u.searchParams.delete('lang'); history.replaceState(null, '', u); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && game.mode === 'pc' && !params.test) game.pause(); });
game.renderer.domElement.addEventListener('click', () => { if (game.mode === 'pc' && !document.pointerLockElement && !params.test) game.lock(); });
if (window.PROJECT_ZEN_BUILD && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* online only */ });
