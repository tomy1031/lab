// js/main.js — POWDER LINE: the renderer, the WebXR session, the frame loop and the flow of a run
// (menu → stand and calibrate → 3-2-1 → ride → finish → results), in VR (Meta Quest) and on a PC or phone.
//
// In VR the game never moves your head. It moves the ground: a "dolly" carries your play space so that the
// spot where you stood at calibration (your feet) is always on the rider's position on the snow, and your
// head moves inside it exactly as you move. Lean, crouch, extend, turn — the headset sees it and the rider
// does it; the screen shows what that does on the snow.
import * as THREE from 'three';
import { SPECS, getCourse } from './courses.js';
import { Run, BOARDS, chainMult, rubberBand } from './physics.js';
import { Body, StickRider } from './body.js';
import { Bot } from './bot.js';
import { missions, countStars, comment, RIVAL, STARS } from './missions.js';
import { World } from './world.js';
import { Avatar, Board } from './rider.js';
import { Sound } from './audio.js';
import { Keys, XRInput } from './input.js';
import { VRHud, fmtTime } from './hud.js';
import { Post } from './post.js';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const STORE = 'powderline.v1';

export const LESSONS = {
  lean: { title: '体を かたむけて 曲がる', vr: '体ごと 右へ 傾くと 右へ、左へ 傾くと 左へ。傾けるほど 鋭く 曲がる。足もとの 輪の 点が あなたの 頭', pc: '← → で 曲がる。バルーンを 体で 割って いこう', touch: '左下の パッドを 左右に すべらせて 曲がる。バルーンを 体で 割って いこう' },
  edge: { title: 'エッジで 鋭く 曲がる', vr: '深く 傾けた まま 少し がまん。板が 青く、つぎに 金色に 光ったら、もどした とき 前へ おし出される', pc: '曲がりながら Shift（か Q / E）で エッジを 立てる。光ったら はなすと、前へ おし出される', touch: 'パッドを はしまで たおすと エッジが 立つ。光ったら もどすと、前へ おし出される' },
  tuck: { title: 'しゃがむと 速い', vr: 'ひざを 曲げて 低く かまえると 空気の 抵抗が へって 速くなる。輪を くぐると さらに 加速', pc: '↑（W）で しゃがんで 加速。輪を くぐると さらに 加速', touch: 'まっすぐ すべると 自動で しゃがんで 加速。輪を くぐると さらに 加速' },
  ollie: { title: 'オーリー（ジャンプ）', vr: 'しゃがんで → すばやく 伸び上がると 跳ぶ（足は 床から はなさなくて よい）。トリガーでも 跳べる', pc: 'スペースを 押して ためて、はなすと 跳ぶ。丸太を 越えよう', touch: '「ジャンプ」を 押して ためて、はなすと 跳ぶ。丸太を 越えよう' },
  kicker: { title: 'キッカーと グラブ', vr: '台の 先の オレンジの 線で 伸び上がると 高く 跳ぶ。空中で 手を 足もとへ 下ろし グリップを にぎると グラブ', pc: '台の 先（オレンジの 線）で スペースを はなすと 高く 跳ぶ。空中で Z / X を 押しつづけて グラブ', touch: '台の 先（オレンジの 線）で「ジャンプ」を はなす。空中で「グラブ」を 押しつづける' },
  spin: { title: 'スピンと フリップ', vr: '空中で 体ごと 回ると、板も 同じだけ 回る。着地までに 板を まっすぐ（か 真うしろ）に もどそう', pc: '空中で ← → で 横に、↑ ↓ で たてに 回る。はなすと 自分で まっすぐに もどる', touch: '空中で パッドを 左右で 横に、上下で たてに 回る。はなすと 自分で まっすぐに もどる' },
  boost: { title: 'ブースト', vr: 'バルーンや 技で ゲージが たまる。A / X を 押している あいだ 一気に 加速。雪だるまも はじき飛ばす', pc: 'バルーンや 技で ゲージが たまる。X を 押している あいだ 一気に 加速。雪だるまも はじき飛ばす', touch: 'バルーンや 技で ゲージが たまる。「ブースト」を 押している あいだ 一気に 加速。雪だるまも はじき飛ばす' },
  brake: { title: 'ブレーキと 着地', vr: '体を 山側（後ろ）へ 引くと 減速。着地の 瞬間に ひざを 曲げると ソフトランディング', pc: '↓（S）で 減速。着地の 瞬間に スペースで ソフトランディング', touch: '「ブレーキ」で 減速。着地の 瞬間に「ジャンプ」で ソフトランディング' },
};

const DEFAULTS = { stance: 'regular', view: 'fixed', vignette: 1, jump: 'both', control: 'body', sens: 1, music: true, sound: true, ghost: true, feetRing: true, look: 'clear', mode: 'rival', board: 'all' };
const OPTIONS = {
  look: [['clear', 'くっきり'], ['retro', 'レトロ（荒い 画面）']],
  stance: [['regular', 'レギュラー（左足前）'], ['goofy', 'グーフィー（右足前）'], ['forward', '正面向き']],
  view: [['fixed', '斜面に 固定'], ['follow', '進行方向に 回る']],
  vignette: [[0, 'なし'], [1, '弱'], [2, '強']],
  jump: [['both', '体＋トリガー'], ['body', '体だけ'], ['button', 'トリガーだけ']],
  control: [['body', '体で 滑る'], ['stick', 'スティック（座って）']],
  sens: [[1, 'ふつう'], [1.35, '大きめ'], [0.75, '小さめ']],
};
const LABEL = { look: '画面の 見た目（PC・スマホ）', stance: 'スタンス', view: '視点の 向き', vignette: '視野しぼり', jump: 'ジャンプ', control: '操作', sens: '曲がりやすさ' };

function load() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } }
function save(d) { try { localStorage.setItem(STORE, JSON.stringify(d)); } catch { /* private mode */ } }

class App {
  constructor() {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('shot') }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(innerWidth, innerHeight);
    r.toneMapping = THREE.NeutralToneMapping; // keeps the snow white and the colours bright
    r.toneMappingExposure = 1.0;
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType('local-floor');
    r.xr.setFoveation(0.5);
    $('stage').appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 3000);
    this.dolly = new THREE.Group(); // your play space, carried down the mountain
    this.dolly.add(this.camera);
    this.scene.add(this.dolly);
    this.post = new Post(r); // PC and phone only
    this.store = load();
    this.store.records = this.store.records || {}; // { score, total, rank, time, stars: [..], ghost } per course
    this.settings = { ...DEFAULTS, ...(this.store.settings || {}) };
    this.world = new World(this);
    this.sound = new Sound();
    this.sound.muted = !this.settings.sound;
    this.sound.musicOn = this.settings.music;
    this.keys = new Keys();
    this.xr = new XRInput(this);
    this.hud = new VRHud(this);
    this.hud.attachWrist(this.xr.hands[0].grip);
    this.body = new Body();
    this.stick = new StickRider();
    this.board = new Board(); // VR: the board under your feet
    this.scene.add(this.board.group);
    this.avatar = new Avatar(); // PC: you, seen from behind
    this.scene.add(this.avatar.group);
    this.ghost = new Avatar({ ghost: true });
    this.scene.add(this.ghost.group);
    this.foe = new Avatar({ look: 'rival' });
    this.scene.add(this.foe.group);
    this.foe.group.visible = false;
    this.foe.board.paint('#ff4f9a', '#3a2a8c');
    this.touchUI = matchMedia('(pointer: coarse)').matches;
    this.keys.touchUI = this.touchUI;
    document.body.classList.toggle('touch', this.touchUI);
    this.xrActive = false;
    this.autopilot = params.has('auto');
    this.state = 'title';
    this.t = 0;
    this.clock = new THREE.Clock();
    this.rigYaw = 0;
    this.headingS = 0;
    this.chase = { yaw: 0, pos: new THREE.Vector3(), init: false, roll: 0, shake: 0, look: 0 };
    this.hapT = 0;
    this.fade = 0;
    this.it = {};
    this.courseId = params.get('course') || this.store.last || 'practice';
    if (!SPECS.find((s) => s.id === this.courseId)) this.courseId = 'practice';
    this.applyLook();
    this.applyBoard();
    this.loadCourse(this.courseId);
    addEventListener('resize', () => this.resize());
    this.resize();
    r.setAnimationLoop((time, frame) => this.frame(frame));
    this.dom();
  }

  // ---- courses and runs ----
  loadCourse(id) {
    this.courseId = id;
    this.course = getCourse(id);
    this.world.load(this.course, { signMode: this.signMode(), lessons: LESSONS });
    this.newRun(this.state === 'title');
    this.store.last = id; save(this.store);
  }
  signMode() { return this.xrActive ? 'vr' : this.touchUI ? 'touch' : 'pc'; }

  newRun(demo = false) {
    const stance = this.settings.stance === 'goofy' ? 'goofy' : 'regular';
    this.demo = demo;
    this.run = new Run(this.course, { stance, board: this.boardSpec(), tumble: !this.xrActive });
    this.bot = new Bot(this.course, { seed: 1 + Math.floor(Math.random() * 1000), arcade: !this.xrActive });
    this.world.resetRun();
    this.world.powder.tint.set(this.course.theme.night ? this.course.theme.snow : '#ffffff');
    this.chase.init = this.chase.placed = false;
    // the rival: another run on the same snow, ridden by the autopilot
    this.rival = null;
    if (!demo && this.settings.mode === 'rival' && RIVAL.level[this.courseId]) {
      const run = new Run(this.course, { tumble: true, rival: true });
      run.rider.pos.x += this.startX(1); run.rider.pos.y = this.course.height(run.rider.pos.x, run.rider.pos.z);
      this.run.rider.pos.x += this.startX(-1); this.run.rider.pos.y = this.course.height(this.run.rider.pos.x, this.run.rider.pos.z);
      this.rival = { run, bot: new Bot(this.course, { seed: 7 + Math.floor(Math.random() * 1000), arcade: true, greedy: false, wide: 2.6 }), level: RIVAL.level[this.courseId], lead: 0, leadT: 0, bump: 0 };
    }
    this.foe.group.visible = !!this.rival;
    this.lastMult = 1;
    this.avBeep = 0;
    this.ghostTrack = !demo && !this.rival && this.settings.ghost ? this.best()?.ghost || null : null;
    this.ghost.group.visible = false;
    if (demo) { this.run.countdown(0.01); }
  }
  startX(side) { return side * -1.7; } // the rival lines up on your left

  stars() { return countStars(this.store.records); }
  boardSpec() { const b = BOARDS.find((x) => x.id === this.settings.board); return b && b.need <= this.stars() ? b : BOARDS[0]; }
  applyBoard() { const b = this.boardSpec(); this.board.paint(b.top, b.base); this.avatar.board.paint(b.top, b.base); }
  applyLook() { this.post.setRetro(this.settings.look === 'retro'); document.body.classList.toggle('retro', this.settings.look === 'retro'); }

  // tests and screenshots: run on without drawing (`until` stops early)
  fast(seconds, until = null, dt = 1 / 60) {
    for (let t = 0; t < seconds; t += dt) { if (until && until(this)) return true; this.update(dt); }
    return false;
  }

  // tests and screenshots: put the rider at s (metres down the course), moving
  jumpTo(s, speed = 14, x = null) {
    const r = this.run.rider;
    r.reset(s, x ?? this.course.cx(s), speed);
    this.chase.init = false; this.chase.placed = false;
    if (this.run.state === 'ready' || this.run.state === 'count') { this.run.state = 'ride'; if (this.state === 'count') this.state = 'ride'; }
  }

  best(id = this.courseId) { return this.store.records[id] || null; }

  startRun() {
    this.sound.init();
    this.newRun(false);
    this.sound.startMusic(this.course.theme.music);
    this.finishPlace = null;
    if (this.xrActive) {
      this.hud.hidePanel();
      if (this.settings.control === 'stick') { this.state = 'count'; this.run.countdown(3); this.provisional(); }
      else this.beginCalib('count');
    } else {
      this.state = 'count';
      this.run.countdown(3);
      this.showDOM('hud');
    }
  }

  // ---- VR: stand, look downhill, hold still → calibrate ----
  beginCalib(next) {
    this.state = 'calib';
    this.calibNext = next;
    this.calibT = 0;
    this.calibRef = null;
    this.hud.hidePanel();
    this.hud.bigText('まっすぐ 立って', '斜面の 下（滑る 方）を 見て、少し じっと して ください');
  }

  // a provisional frame from where you stand now (before calibrating), so the slope is in front of you
  provisional() {
    const h = this.headPose;
    if (!h) return;
    this.body.calibrate({ x: h.x, y: Math.max(1.2, h.y), z: h.z, yaw: h.yaw });
  }

  // ---- the frame loop ----
  frame(xrFrame) {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.update(dt, xrFrame);
    this.draw(dt);
  }

  update(dt, xrFrame = null) {
    this.t += dt;
    if (this.xrActive && xrFrame) this.readXR(xrFrame);
    if (this.xrActive) this.updateVR(dt);
    else this.updatePC(dt);
    const r = this.run.rider;
    this.updateRival(dt);
    const cam = this.camera.getWorldPosition(new THREE.Vector3());
    const W = this.world, moving = this.state !== 'pause';
    W.update(moving ? dt : 0, this.t, cam, r, r.vel);
    W.updateShadow(r);
    W.trails[0].update(r, this.course);
    W.shadow2.visible = !!this.rival;
    if (this.rival) { W.updateShadow(this.rival.run.rider, W.shadow2); W.trails[1].update(this.rival.run.rider, this.course); }
    W.slide?.update(moving ? dt : 0, this.t, this.demo ? null : this.run.av, r, W.powder, this.state === 'ride');
    this.sound.setHeat(Math.min(1, this.run.chain / 28));
    this.sound.tick();
    this.updateGhost();
    this.keys.endFrame();
  }

  draw(dt) {
    if (this.xrActive) this.renderer.render(this.scene, this.camera);
    else {
      const rush = this.run.rider.turbo ? 1 : this.run.rider.boost > 0 ? 0.55 : Math.max(0, (this.run.rider.speed - 21) / 30);
      this.post.rush += ((this.demo || this.state === 'pause' ? 0 : rush) - this.post.rush) * Math.min(1, dt * 6);
      this.post.render(this.scene, this.camera, dt, this.t);
    }
  }

  // the rival rides the same rules; it waits for nobody, but it is never far
  updateRival(dt) {
    const R = this.rival, st = this.state;
    if (!R) return;
    const me = this.run.rider, he = R.run.rider;
    let it = this.foeIt || { lean: 0, crouch: 0.3 };
    if (st !== 'pause' && st !== 'calib' && st !== 'vrmenu') {
      if (R.run.state === 'ready' && this.run.state === 'count') R.run.countdown(this.run.count);
      rubberBand(me, he, R.level);
      it = this.foeIt = R.bot.update(dt, R.run);
      for (const e of R.run.update(dt, it)) {
        if (e.type === 'smash' || e.type === 'smashed') { if (e.o && !me.smashed.has(e.o)) { me.smashed.add(e.o); this.world.smashMan(e.o, e.turbo); } }
        if (e.type === 'land' && e.quality !== 'hop') this.landingSpray(e.impact * 0.6, he);
        if (e.type === 'finish' && !this.finishPlace) { this.finishPlace = 2; this.popText(`${RIVAL.name}が 先に ゴール`, '', '#ffb1e0'); }
      }
      if (st === 'ride' && !he.air && he.speed > 4) this.spray(he, it, dt * 0.6);
      R.gap = me.s - he.s;
      if (st === 'ride') { this.bump(dt, me, he, R); this.leadChange(dt, R); }
    }
    this.foe.group.visible = st !== 'title';
    this.foe.pose(he, it, dt);
  }
  // shoulder to shoulder: you push each other apart (in VR only the rival is pushed: the game never shoves you)
  bump(dt, me, he, R) {
    R.bump = Math.max(0, R.bump - dt);
    const dx = me.pos.x - he.pos.x, dz = me.pos.z - he.pos.z;
    if (R.bump > 0 || Math.abs(dx) > 0.95 || Math.abs(dz) > 1.2 || Math.abs(me.pos.y - he.pos.y) > 1 || me.crash > 0 || he.crash > 0) return;
    const sd = dx >= 0 ? 1 : -1;
    he.vel.x -= sd * (this.xrActive ? 5 : 3.4); if (!this.xrActive) me.vel.x += sd * 2.4;
    R.bump = 0.6;
    this.sound.graze(); this.haptic(null, 0.5, 60); this.chase.shake = Math.max(this.chase.shake, 0.25);
  }
  // overtaking either way is told once, when it is clear
  leadChange(dt, R) {
    const lead = R.gap > 2.5 ? 1 : R.gap < -2.5 ? -1 : 0;
    if (this.run.time < 4 || !lead || lead === R.lead) { R.leadT = 0; if (!R.lead && lead) R.lead = lead; return; }
    R.leadT += dt;
    if (R.leadT < 0.35) return;
    R.lead = lead; R.leadT = 0;
    this.sound.lead1(lead > 0);
    this.popText(lead > 0 ? `${RIVAL.name}を 抜いた！` : `${RIVAL.name}に 抜かれた`, '', lead > 0 ? '#5fd8c8' : '#ffb1e0');
  }

  readXR(xrFrame) {
    const ref = this.renderer.xr.getReferenceSpace();
    const pose = ref && xrFrame.getViewerPose(ref);
    if (pose) {
      const { position: p, orientation: o } = pose.transform;
      const q = new THREE.Quaternion(o.x, o.y, o.z, o.w);
      const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
      this.headPose = { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(-f.x, -f.z), q };
    }
    this.xr.read();
  }

  hands() {
    return this.xr.hands.map((h) => ({ side: h.side, x: h.grip.position.x, y: h.grip.position.y, z: h.grip.position.z, grip: h.isHand ? 0 : h.btn.grip, trigger: h.btn.trigger, tracked: h.connected && h.grip.visible !== false }));
  }

  updateVR(dt) {
    const head = this.headPose;
    if (!head) return;
    if (!this.body.cal) this.provisional();
    const st = this.state;
    // the menu board and the laser
    if (this.hud.panel.mesh.visible) {
      if (this.needPanel) { this.hud.placePanel(head, head.yaw, 1.2); this.needPanel = false; }
      const hits = this.xr.point([this.hud.panel.mesh], true);
      let hover = null;
      for (const { hand, hit } of hits) {
        const b = this.hud.panel.hitButton(hit.uv);
        if (b) { hover = b.id; if (hand.pressedNow('trigger')) { this.sound.click(); hand.pulse(0.3, 30); this.onButton(b.id); return; } }
      }
      this.hud.panel.setHover(hover);
    } else this.xr.point([], false);
    const anyPressed = (k) => this.xr.hands.some((h) => h.pressedNow(k));
    if (st === 'calib') {
      // wait until the head is still for a moment, then take the frame
      if (!this.calibRef) this.calibRef = { ...head };
      const moved = Math.hypot(head.x - this.calibRef.x, head.y - this.calibRef.y, head.z - this.calibRef.z) + Math.abs(head.yaw - this.calibRef.yaw) * 0.3;
      if (moved > 0.06) { this.calibRef = { ...head }; this.calibT = 0; }
      this.calibT += dt;
      if (this.calibT > 1.2) {
        this.body.calibrate(head);
        this.headingS = this.run.rider.heading;
        this.hud.bigText('');
        if (this.calibNext === 'count') { this.state = 'count'; this.run.countdown(3); }
        else this.state = this.calibNext;
      }
    }
    let it = { lean: 0, crouch: 0, brake: 0, pop: 0, spin: 0, grab: null, absorb: 0 };
    const r = this.run.rider;
    if (st === 'count' || st === 'ride' || st === 'finish') {
      if (this.settings.control === 'stick') {
        const L = this.xr.L, R = this.xr.R;
        it = this.stick.update(dt, { lx: L.axes[0], ly: L.axes[1], rx: R.axes[0], jump: R.btn.trigger, grabL: L.btn.grip > 0.6, grabR: R.btn.grip > 0.6 }, r.air);
      } else {
        it = { ...this.body.update(dt, head, this.hands(), r.air, { stance: this.settings.stance, jump: this.settings.jump }) };
        if (this.settings.jump !== 'body' && !r.air && this.xr.hands.some((h) => h.pressedNow('trigger'))) it.pop = Math.max(it.pop, 0.75);
        it.lean *= this.settings.sens;
      }
      it.boost = this.xr.hands.some((h) => h.btn.a > 0.5);
      if (this.autopilot) it = this.bot.update(dt, this.run);
      if (st === 'count') { it.pop = 0; }
      this.it = it;
      const ev = this.run.update(dt, it, this.bodyPoints(head));
      this.handle(ev);
      if (st === 'ride' && anyPressed('b')) this.pause();
    } else if (st === 'vrmenu' && anyPressed('a')) this.startRun();
    else if (st === 'pause' && anyPressed('b')) this.resume();
    this.placeRig(dt);
    this.board.place(r);
    this.board.group.visible = r.crash <= 0;
    this.avatar.group.visible = false;
    const cal = this.body.cal;
    this.hud.yawRate = this.yawRate || 0;
    this.hud.update(dt, cal ? { x: cal.x, z: cal.z, yaw: cal.yaw } : { x: 0, z: 0, yaw: 0 }, this.body, r, this.run, this.settings);
    this.ride(dt, it);
  }

  // where you are in the world: feet on the rider, the calibrated downhill straight ahead
  placeRig(dt) {
    const r = this.run.rider, cal = this.body.cal;
    if (!cal) return;
    let yaw = -cal.yaw;
    if (this.settings.view === 'follow') {
      if (!r.air && r.speed > 1) {
        let d = r.heading - this.headingS;
        d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        this.headingS += d * Math.min(1, dt / 0.2);
      }
      yaw += this.headingS;
    }
    this.yawRate = Math.abs(yaw - this.rigYaw) / Math.max(dt, 1e-3);
    this.rigYaw = yaw;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // R(yaw)·(cal.x, 0, cal.z)
    const ox = c * cal.x + s * cal.z, oz = -s * cal.x + c * cal.z;
    this.dolly.rotation.set(0, yaw, 0);
    this.dolly.position.set(r.pos.x - ox, r.pos.y, r.pos.z - oz);
    this.dolly.updateMatrixWorld(true);
  }

  // your body and hands in the world, for popping balloons
  bodyPoints(head) {
    const r = this.run.rider;
    const hw = this.dolly.localToWorld(new THREE.Vector3(head.x, head.y, head.z));
    const body = { x: (hw.x + r.pos.x) / 2, y: (hw.y + r.pos.y) / 2 + 0.15, z: (hw.z + r.pos.z) / 2 };
    const hands = this.xr.hands.filter((h) => h.connected).map((h) => { const p = h.world(); return { x: p.x, y: p.y, z: p.z, side: h.side }; });
    return { body, hands };
  }

  updatePC(dt) {
    const r = this.run.rider, st = this.state;
    let it;
    if (this.demo || this.autopilot) it = this.bot.update(dt, this.run);
    else it = st === 'ride' || st === 'count' ? this.keys.intent(dt, r) : st === 'finish' ? { lean: 0, steer: 0, crouch: 0.1, brake: this.run.failed ? 0 : 0.5 } : { lean: 0, crouch: 0 };
    if (st === 'count') it.pop = 0;
    this.it = it;
    if (st !== 'pause' && st !== 'results') {
      const ev = this.run.update(dt, it);
      this.handle(ev);
    }
    if (this.demo && this.run.state === 'done') this.newRun(true);
    if (!this.demo) {
      if (this.keys.took('Escape')) { if (this.state === 'ride' || this.state === 'count') this.pause(); else if (this.state === 'pause') this.resume(); }
      if (this.keys.took('KeyR') && (this.state === 'ride' || this.state === 'results' || this.state === 'pause')) this.startRun();
      if (this.keys.took('Enter') && this.state === 'results') this.startRun();
      if (this.keys.took('KeyV')) { this.settings.look = this.settings.look === 'retro' ? 'clear' : 'retro'; this.saveSettings(); }
    }
    if (st !== 'pause') this.avatar.pose(r, it, dt);
    this.avatar.group.visible = !(r.crash > 5) && (r.invuln <= 0 || r.crash > 0 || Math.floor(this.t * 12) % 3 > 0);
    this.board.group.visible = false;
    this.chaseCam(dt);
    this.ride(dt, it);
    this.pcHud(dt);
  }

  // close behind and low, swinging wide of the turn, rolling with it, wider at speed; during the count it
  // comes round from the front; it shakes when you land hard or the avalanche is near
  chaseCam(dt) {
    const run = this.run, r = run.rider, p = r.pos, cam = this.camera, C = this.chase;
    if (!C.init) { C.yaw = r.heading; C.roll = 0; C.init = true; C.air = 0; }
    if (!r.air && r.speed > 1) {
      let d = r.heading - C.yaw;
      d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      C.yaw += d * Math.min(1, dt * 4.2);
    }
    C.air += ((r.air ? Math.min(1, Math.max(0, p.y - this.course.height(p.x, p.z) - 0.6) / 4) : 0) - C.air) * Math.min(1, dt * 4);
    const tall = innerHeight > innerWidth;
    let y = C.yaw, back = 4.1 + C.air * 1.6 + (r.turbo ? 0.5 : 0) + (tall ? 1.1 : 0), up = 1.95 + C.air * 0.9 + (tall ? 0.5 : 0);
    // the count: from in front of you to behind
    const k = this.state === 'count' ? Math.min(1, Math.max(0, run.count / 3)) : 0, e = k * k * (3 - 2 * k);
    y += e * 2.7; up -= e * 0.75; back -= e * 0.7;
    // look back up the hill (B, or the right stick pressed)
    const gp = this.state === 'ride' && [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected);
    const lookBack = this.state === 'ride' && !this.demo && (this.keys.has('KeyB') || !!gp?.buttons[11]?.pressed);
    const want = new THREE.Vector3(p.x + Math.sin(y) * back, p.y + up, p.z + Math.cos(y) * back);
    if (lookBack) want.set(p.x - Math.sin(y) * 4, p.y + 2.2, p.z - Math.cos(y) * 4);
    // keep out of the trees: slide sideways past a trunk's branches
    for (const o of this.course.obstaclesNear(-want.z)) {
      if (o.kind !== 'tree') continue;
      const dx = want.x - o.x, dz = want.z + o.s, R = 2.3 * (o.scale || 1);
      if (dx * dx + dz * dz < R * R) want.x = o.x + (p.x >= o.x ? 1 : -1) * Math.sqrt(R * R - dz * dz);
    }
    const g = this.course.height(want.x, want.z) + 0.9;
    if (want.y < g) want.y = g;
    if (!C.placed || lookBack !== C.back || e > 0) { C.pos.copy(want); C.placed = true; C.back = lookBack; }
    // carried along with the rider, so the distance stays the same at any speed
    C.pos.x += r.vel.x * dt * (r.crash > 5 || this.state === 'pause' || this.state === 'results' ? 0 : 0.92); C.pos.z += r.vel.z * dt * (r.crash > 5 || this.state === 'pause' || this.state === 'results' ? 0 : 0.92);
    C.pos.lerp(want, Math.min(1, dt * 7));
    C.pos.y += (want.y - C.pos.y) * Math.min(1, dt * 5);
    if (C.pos.y < g - 0.3) C.pos.y = g - 0.3;
    cam.position.copy(C.pos);
    // the avalanche rumbles
    const av = run.av && !this.demo && this.state === 'ride' ? Math.max(0, 1 - run.av.gap / 34) * 0.35 : 0;
    C.shake = Math.max(0, C.shake - dt * 1.7);
    const sh = (C.shake * C.shake * 0.5 + av * 0.16 + (r.turbo ? 0.02 : 0)) * (this.state === 'pause' ? 0 : 1);
    cam.position.x += Math.sin(this.t * 61) * sh * 0.5; cam.position.y += Math.sin(this.t * 73 + 1) * sh * 0.6;
    if (lookBack) cam.lookAt(p.x + Math.sin(y) * 9, p.y + 1.4, p.z + Math.cos(y) * 9);
    else {
      const ahead = 6 * (1 - e), side = -r.edge * 0.8;
      cam.lookAt(p.x - Math.sin(C.yaw) * ahead + Math.cos(C.yaw) * side * -0.6, p.y + 0.75 + C.air * 0.2, p.z - Math.cos(C.yaw) * ahead);
    }
    C.roll += (-r.edge * 0.11 * (r.air || r.crash > 0 ? 0 : 1) - C.roll) * Math.min(1, dt * 5);
    cam.rotateZ(C.roll);
    const fov = (tall ? 74 : 62) + Math.min(13, r.speed * 0.45) + (r.turbo ? 11 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
  }

  // snow thrown out of the turn by the board, more the harder it carves or brakes
  spray(r, it, dt) {
    const P = this.world.powder, hard = Math.abs(r.edge), brake = it.brake || 0;
    const fx = -Math.sin(r.heading), fz = -Math.cos(r.heading), side = r.edge > 0 ? -1 : 1; // spray flies out of the turn
    const n = (Math.max(0, hard - 0.12) * 9 + brake * 9 + 0.3) * Math.min(r.speed, 26) * dt * 3.2 + Math.random();
    for (let i = 1; i < n; i++) {
      const k = Math.random(), out = 1 + Math.random() * (1.5 + hard * 5 + brake * 2), sd = brake > 0.4 && hard < 0.2 ? (Math.random() < 0.5 ? 1 : -1) : side;
      P.emit(r.pos.x - fx * (k * 0.9 - 0.1) - fz * side * 0.14, r.pos.y + 0.06, r.pos.z - fz * (k * 0.9 - 0.1) + fx * side * 0.14,
        -fz * sd * out + r.vel.x * 0.45, 0.6 + Math.random() * (1.4 + hard * 2.6 + brake), fx * sd * out + r.vel.z * 0.45, 0.45 + Math.random() * 0.45, '#ffffff', 0.1 + Math.random() * (0.16 + hard * 0.3 + brake * 0.2));
    }
    // sparks: a stored push (blue, then gold), and the boost
    const col = r.turbo ? (Math.random() < 0.5 ? '#8ff6ff' : '#ffffff') : r.carveLevel === 2 ? '#ffc21f' : r.carveLevel === 1 ? '#4fb4ff' : null;
    if (col) for (let i = Math.random(); i < dt * (r.turbo ? 90 : 80); i++) {
      P.emit(r.pos.x - fx * 0.8 + (Math.random() - 0.5) * 0.3, r.pos.y + 0.08, r.pos.z - fz * 0.8 + (Math.random() - 0.5) * 0.3, r.vel.x * 0.5 + (Math.random() - 0.5) * 5, 1 + Math.random() * 3, r.vel.z * 0.5 + (Math.random() - 0.5) * 5, 0.2 + Math.random() * 0.2, col, 0.035 + Math.random() * 0.045, 1);
    }
  }

  // feedback while riding: sound, vibration, spray off the edge
  ride(dt, it) {
    const run = this.run, r = run.rider;
    const active = this.state === 'ride' || this.state === 'finish' || (this.demo && run.state === 'ride');
    const gap = run.av && !this.demo && (this.state === 'ride' || this.state === 'finish') ? run.av.gap : 999;
    this.sound.ride(this.demo ? 0 : r.speed, r.edge, r.air, it.brake || 0, active && r.crash <= 0 && !this.demo, { turbo: r.turbo, ice: r.onIce, gap });
    if (active && !r.air && r.crash <= 0 && r.speed > 3) this.spray(r, it, dt);
    if (active && r.crash > 0 && r.crash < 5 && r.tumble) for (let i = 0; i < dt * 60; i++) this.world.powder.emit(r.pos.x + (Math.random() - 0.5), r.pos.y + 0.3, r.pos.z + (Math.random() - 0.5), (Math.random() - 0.5) * 4, 1 + Math.random() * 3, r.vel.z * 0.5, 0.7, '#ffffff', 0.4);
    // vibration in VR: the edge biting into the snow, more as you carve harder and faster
    if (this.xrActive && active) {
      this.hapT -= dt;
      if (this.hapT <= 0 && !r.air && r.crash <= 0) {
        this.hapT = 0.07;
        let k = Math.min(0.6, (0.04 + Math.abs(r.edge) * 0.45 + (it.brake || 0) * 0.3) * Math.min(1, r.speed / 14));
        if (gap < 40) k = Math.max(k, 0.5 * (1 - gap / 40));
        if (r.turbo) k = Math.max(k, 0.35);
        if (k > 0.03) this.xr.pulse(null, k, 80);
      }
    }
    // the avalanche is close: a warning, not too often
    if (gap < 22 && this.state === 'ride') { this.avBeep -= dt; if (this.avBeep <= 0) { this.avBeep = 4; this.sound.alarm(); this.popText('なだれが 近い！', this.xrActive ? 'しゃがんで 加速' : '', '#ff6a6a'); } } else this.avBeep = Math.max(0, this.avBeep - dt);
    // white: a fall in VR, or the avalanche
    const want = r.crash > 0 && (this.xrActive || r.crash > 5) && this.state !== 'results' && this.state !== 'vrmenu' && !this.demo ? 1 : 0;
    this.fade += (want - this.fade) * Math.min(1, dt * (want ? 9 : 3));
    this.hud.fade.visible = this.xrActive && this.fade > 0.01;
    this.hud.fade.material.opacity = this.fade * 0.92;
    const f = $('fade');
    if (f) f.style.opacity = this.xrActive ? 0 : (this.fade * 0.9).toFixed(3);
  }

  // what happened this frame
  handle(ev) {
    const S = this.sound, W = this.world, me = !this.demo, C = this.chase;
    for (const e of ev) {
      switch (e.type) {
        case 'count': S.count(e.n); this.say(String(e.n)); break;
        case 'go': if (me) S.count(0); this.say('GO!'); if (this.state === 'count') this.state = 'ride'; setTimeout(() => this.say(''), 700); break;
        case 'pop': if (me) { S.pop(); this.haptic(null, 0.45, 40); } break;
        case 'land':
          if (e.quality === 'hop') break;
          if (me) { S.land(e.impact, e.quality); this.haptic(null, Math.min(1, 0.35 + e.impact / 10), 90); C.shake = Math.max(C.shake, Math.min(0.8, e.impact / 14)); }
          this.landingSpray(e.impact);
          break;
        case 'trick':
          if (!me || !(e.pts > 0 || e.quality === 'bail')) break;
          this.popText(e.name || 'エア', e.pts ? `${{ perfect: 'ピタリ着地！ ', sketchy: 'ぐらり… ' }[e.quality] || ''}+${e.pts}${e.again ? '（くり返し）' : ''}` : '', e.quality === 'sketchy' ? '#ffb36b' : e.quality === 'bail' ? '#ff6a6a' : e.quality === 'perfect' ? '#fff3b0' : '#ffd23f');
          if (e.pts) S.trick(e.pts);
          break;
        case 'soft': if (me) { this.popText('ソフトランディング', `+${e.pts}`, '#5fd8c8', true); S.soft(); } break;
        case 'balloon':
          W.collect(e.i);
          if (!me) break;
          S.balloon(e.kind);
          if (e.hand) this.haptic(e.hand, 0.7, 45);
          if (e.kind === 'gold') this.popText('金の バルーン', `+${e.pts}`, '#ffd23f'); else if (e.hand) this.popText('タッチ！', `+${e.pts}`, '#9fe6ff', true);
          break;
        case 'ring': W.passRing(e.i); if (me) { S.ring(); this.haptic(null, 0.5, 80); this.popText('リング', `+${e.pts}`, '#ff8fc8', true); } break;
        case 'nearMiss': if (me) { S.near(); this.haptic(e.side < 0 ? 'L' : 'R', 0.6, 60); this.popText('ニアミス', `+${e.pts}`, '#9fe6ff', true); } break;
        case 'smashed':
          W.smashMan(e.o, e.turbo);
          if (this.rival) this.rival.run.rider.smashed.add(e.o);
          if (me) { S.smash(); this.haptic(null, 0.8, 70); C.shake = Math.max(C.shake, 0.3); this.popText(e.turbo ? 'ドカーン！' : '雪だるま', `+${e.pts}`, '#ffffff', true); }
          break;
        case 'hare': if (me) { S.hare(); this.popText('ゆきうさぎ', `+${e.pts}`, '#ffe3f1', true); } break;
        case 'charge': if (me) { S.charge(e.level); this.haptic(null, 0.3 + e.level * 0.2, 40); } break;
        case 'carve': if (me) { S.carved(e.level); this.haptic(null, 0.6, 70); } break;
        case 'turbo': if (me) { S.turbo(); this.haptic(null, 0.7, 120); } break;
        case 'mult': if (me && e.mult > this.lastMult) { S.mult(e.mult); this.popText(`コンボ ×${e.mult}`, '', '#ff8fc8', true); } this.lastMult = e.mult; break;
        case 'chainEnd': this.lastMult = 1; break;
        case 'crash': if (me && e.why !== 'avalanche') { S.crash(); this.haptic(null, 1, 250); C.shake = 1; } break;
        case 'graze': if (me) { S.graze(); this.haptic(null, 0.6, 60); } break;
        case 'swallowed': if (me) { S.crash(); this.haptic(null, 1, 600); this.say('のまれた……', '', '#ffffff'); this.state = 'finish'; S.stopMusic(); S.lost(); } break;
        case 'finish':
          if (!me) break;
          if (!this.finishPlace) this.finishPlace = 1;
          S.stopMusic(); S.finish();
          this.say(this.rival ? (this.finishPlace === 1 ? 'WIN!' : 'FINISH') : 'FINISH', fmtTime(e.time));
          this.state = 'finish';
          break;
        case 'done': if (me) this.results(); break;
      }
    }
  }

  landingSpray(impact, r = this.run.rider) {
    for (let i = 0; i < 12 + impact * 5; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * (1.5 + impact * 0.35);
      this.world.powder.emit(r.pos.x, r.pos.y + 0.1, r.pos.z, Math.cos(a) * s + r.vel.x * 0.5, 0.8 + Math.random() * (1.6 + impact * 0.12), Math.sin(a) * s + r.vel.z * 0.5, 0.5 + Math.random() * 0.4, '#ffffff', 0.25 + Math.random() * 0.35);
    }
  }

  haptic(side, k, ms) { if (this.xrActive) this.xr.pulse(side === 'hand' ? null : side, k, ms); }

  say(text, sub = '', color = '') {
    if (this.xrActive) this.hud.bigText(text, sub, color || undefined);
    const b = $('big');
    if (b) { b.innerHTML = text ? `<b${color ? ` style="color:${color}"` : ''}>${text}</b>${sub ? `<small>${sub}</small>` : ''}` : ''; b.classList.toggle('show', !!text); }
  }

  // tricks in the middle; `small` = the little things that keep a combo going, in a quieter line below
  popText(text, sub, color, small = false) {
    if (this.xrActive) { this.hud.pop(text, color, sub, small); return; }
    const box = $(small ? 'pops2' : 'pops');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'pop';
    el.style.color = color;
    el.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
    box.appendChild(el);
    setTimeout(() => el.remove(), small ? 1000 : 1600);
    while (box.children.length > (small ? 2 : 3)) box.firstChild.remove();
  }

  updateGhost() {
    const g = this.ghostTrack;
    if (!g || this.demo || !(this.state === 'ride' || this.state === 'finish')) { this.ghost.group.visible = false; return; }
    const t = this.run.time;
    const n = g.length / 7;
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (g[m * 7] <= t) lo = m; else hi = m - 1; }
    if (lo >= n - 1) { this.ghost.group.visible = false; return; }
    const a = lo * 7, b = a + 7, k = Math.min(1, Math.max(0, (t - g[a]) / Math.max(1e-3, g[b] - g[a])));
    const s = [];
    for (let i = 0; i < 7; i++) s.push(g[a + i] + (g[b + i] - g[a + i]) * (i === 4 ? 0 : k));
    s[4] = g[a + 4];
    this.ghost.group.visible = true;
    this.ghost.poseGhost(s, this.course);
  }

  // ---- pause, results ----
  pause() {
    this.state = 'pause';
    this.sound.ride(0, 0, false, 0, false);
    this.post.rush = 0;
    if (this.xrActive) { this.needPanel = true; this.hud.showPanel(this.pauseSpec()); }
    else this.showDOM('pause');
  }
  resume() {
    this.state = this.run.state === 'count' ? 'count' : 'ride';
    if (this.xrActive) this.hud.hidePanel(); else this.showDOM('hud');
  }

  results() {
    const run = this.run, rank = run.rank(), marks = run.marks(), id = this.courseId;
    const best = this.best();
    const won = this.rival && !run.failed ? this.finishPlace === 1 : this.rival ? false : null;
    const had = best?.stars || [0, 0, 0], starsBefore = this.stars();
    const got = missions(id).map((m) => (m.done({ failed: run.failed, total: marks.total, stats: run.stats, won }) ? 1 : 0));
    const stars = got.map((g, i) => (g || had[i] ? 1 : 0));
    const time = run.failed ? 999 : run.finishedAt;
    const newBest = !run.failed && (!best || marks.total > (best.total || 0) || (marks.total === best.total && run.score > best.score));
    const newTime = !run.failed && (!best || time < best.time);
    const rec = { score: Math.max(run.score, best?.score || 0), total: Math.max(marks.total, best?.total || 0), time: Math.min(time, best?.time || 999), rank: rankMax(rank, best?.rank), stars, ghost: newTime ? run.track : best?.ghost };
    this.store.records[id] = rec;
    save(this.store);
    const all = this.stars();
    const unlocked = BOARDS.filter((b) => b.need > starsBefore && b.need <= all);
    this.lastResult = { rank, marks, newBest, newTime, score: run.score, time: run.finishedAt, won, failed: run.failed, got, had, stars, unlocked, text: comment(marks.total, run.failed) };
    this.state = 'results';
    this.sound.stopMusic();
    got.forEach((g, i) => { if (g && !had[i]) setTimeout(() => this.state === 'results' && this.sound.star(0), 500 + i * 380); });
    this.say('');
    this.refreshMenu();
    if (this.xrActive) { this.needPanel = true; this.hud.showPanel(this.resultsSpec()); }
    else { this.fillResults(); this.showDOM('results'); }
  }

  statsRows() {
    const run = this.run, s = run.stats, L = this.lastResult;
    return [
      ['スコア', `${run.score}`],
      ['タイム', L.failed ? '—' : `${fmtTime(run.finishedAt)}（めやす ${fmtTime(this.course.par)}）`],
      ['バルーン', `${s.balloons} / ${run.balloons.length}（金 ${s.gold}${this.xrActive ? `・タッチ ${s.touches}` : ''}）`],
      ['わざ', `${s.tricks} 回・ピタリ ${s.perfect}・ソフト着地 ${s.soft}`],
      ['最大コンボ', `${s.bestChain}（×${chainMult(s.bestChain)}）`],
      ['ニアミス・雪だるま・うさぎ', `${s.near}・${s.smash}・${s.hares}`],
      ['最高速度・最長エア', `${Math.round(s.maxSpeed * 3.6)} km/h・${s.bestAir.toFixed(1)} 秒`],
      ['転倒', `${s.crashes} 回`],
    ];
  }

  // ---- VR panels ----
  menuSpec() {
    const c = this.course, b = this.best(), foe = RIVAL.level[c.spec.id];
    return {
      title: 'POWDER LINE', sub: `体で 滑る VR スノーボード　★ ${this.stars()} / ${STARS}`,
      lines: [`【${c.name}】${c.sub}`, b ? `ベスト ${b.total} 点（${b.rank}）・${b.time < 999 ? fmtTime(b.time) : '—'}　${starText(b.stars)}` : 'まだ 記録が ありません'],
      buttons: [
        ...SPECS.map((s) => ({ id: 'course:' + s.id, label: s.name, on: s.id === this.courseId })),
        { id: 'board', label: `板：${this.boardSpec().name}` },
        { id: 'start', label: 'スタート（A / X）', primary: true, wide: true },
        { id: 'mode', label: foe ? (this.settings.mode === 'rival' ? `ライバル戦：${RIVAL.name}` : 'ひとりで すべる') : 'ライバルなし', on: !!foe && this.settings.mode === 'rival', wide: true },
        { id: 'settings', label: '設定' }, { id: 'exitvr', label: 'VR を 終わる' },
      ],
    };
  }
  settingsSpec() {
    const S = this.settings;
    const opt = (k) => (OPTIONS[k].find(([v]) => v === S[k]) || OPTIONS[k][0])[1];
    return {
      title: '設定', sub: 'ボタンを 押すと 切りかわります',
      buttons: [
        ...Object.keys(OPTIONS).filter((k) => k !== 'look').map((k) => ({ id: 'opt:' + k, label: `${LABEL[k]}：${opt(k)}`, wide: true })),
        { id: 'tog:music', label: `音楽 ${S.music ? 'ON' : 'OFF'}`, on: S.music }, { id: 'tog:ghost', label: `ゴースト ${S.ghost ? 'ON' : 'OFF'}`, on: S.ghost },
        { id: 'tog:feetRing', label: `足もとの 輪 ${S.feetRing ? 'ON' : 'OFF'}`, on: S.feetRing }, { id: 'tog:sound', label: `効果音 ${S.sound ? 'ON' : 'OFF'}`, on: S.sound },
        { id: 'menu', label: '◀ もどる', primary: true, wide: true },
      ],
    };
  }
  pauseSpec() {
    return {
      title: 'ひと休み', sub: this.course.name,
      lines: [`${fmtTime(this.run.time)}　${this.run.score} 点`, 'B / Y で つづける'],
      buttons: [{ id: 'resume', label: 'つづける', primary: true, wide: true }, { id: 'retry', label: 'はじめから' }, { id: 'recal', label: '立ち位置を 合わせる' }, { id: 'settings', label: '設定' }, { id: 'menu', label: 'コース選択' }],
    };
  }
  resultsSpec() {
    const L = this.lastResult, M = L.marks, next = this.nextCourse();
    return {
      title: `${this.course.name}　${L.failed ? '' : `${M.total} 点 `}ランク ${L.rank}`,
      sub: `${L.won === true ? `${RIVAL.name}に 勝った！　` : L.won === false && !L.failed ? `${RIVAL.name}に 負けた…　` : ''}${L.text}${L.newBest ? '　ベスト更新！' : ''}`,
      stats: [
        ['タイム', `${M.time} / 30`], ['バルーン', `${M.balloon} / 30`], ['テクニック', `${M.tech} / 40`],
        ...missions(this.courseId).map((m, i) => [`${L.stars[i] ? '★' : '☆'} ${m.text}`, L.got[i] && !L.had[i] ? 'NEW' : '']),
        ...this.statsRows().slice(0, 2),
        ...L.unlocked.map((b) => [`新しい 板「${b.name}」`, b.note]),
      ],
      buttons: [{ id: 'retry', label: 'もう一度', primary: true }, { id: 'course:' + next.id + ':go', label: `つぎ：${next.name}` }, { id: 'menu', label: 'コース選択', wide: true }],
    };
  }
  nextCourse() { return SPECS[(SPECS.findIndex((s) => s.id === this.courseId) + 1) % SPECS.length]; }
  setMode(m) { this.settings.mode = m; this.saveSettings(); this.refreshMenu(); }
  // the next board you have unlocked
  cycleBoard() {
    const open = BOARDS.filter((b) => b.need <= this.stars()), i = open.findIndex((b) => b.id === this.boardSpec().id);
    this.setBoard(open[(i + 1) % open.length].id);
  }
  setBoard(id) {
    const b = BOARDS.find((x) => x.id === id);
    if (!b || b.need > this.stars()) return;
    this.settings.board = id;
    this.saveSettings(); this.applyBoard(); this.refreshMenu();
    if (this.state === 'title') this.newRun(true);
  }

  onButton(id) {
    if (id.startsWith('course:')) {
      const [, cid, go] = id.split(':');
      if (cid !== this.courseId) this.loadCourse(cid);
      if (go) return this.startRun();
      if (this.xrActive) { this.state = 'vrmenu'; this.hud.showPanel(this.menuSpec()); }
      return;
    }
    if (id.startsWith('opt:')) {
      const k = id.slice(4), list = OPTIONS[k];
      const i = list.findIndex(([v]) => v === this.settings[k]);
      this.settings[k] = list[(i + 1) % list.length][0];
      this.saveSettings();
      return this.hud.showPanel(this.settingsSpec());
    }
    if (id.startsWith('tog:')) {
      const k = id.slice(4);
      this.settings[k] = !this.settings[k];
      this.saveSettings();
      return this.hud.showPanel(this.settingsSpec());
    }
    switch (id) {
      case 'start': return this.startRun();
      case 'mode': this.setMode(this.settings.mode === 'rival' ? 'solo' : 'rival'); return this.hud.showPanel(this.menuSpec());
      case 'board': this.cycleBoard(); return this.hud.showPanel(this.menuSpec());
      case 'retry': return this.startRun();
      case 'settings': this.settingsFrom = this.state; return this.hud.showPanel(this.settingsSpec());
      case 'menu':
        if (this.settingsFrom === 'pause' && this.state === 'pause') { this.settingsFrom = null; return this.hud.showPanel(this.pauseSpec()); }
        this.settingsFrom = null;
        this.toMenu();
        return;
      case 'resume': return this.resume();
      case 'recal': this.hud.hidePanel(); return this.beginCalib('ride');
      case 'exitvr': this.renderer.xr.getSession()?.end(); return;
    }
  }

  saveSettings() {
    this.store.settings = this.settings;
    save(this.store);
    this.sound.setMuted(!this.settings.sound);
    this.sound.setMusic(this.settings.music);
    this.run.stance = this.settings.stance === 'goofy' ? 'goofy' : 'regular';
    this.applyLook();
    this.syncDOMSettings();
  }

  toMenu() {
    this.sound.stopMusic();
    this.say('');
    this.refreshMenu();
    if (this.xrActive) {
      this.state = 'vrmenu';
      this.newRun(false);
      this.needPanel = true;
      this.hud.showPanel(this.menuSpec());
    } else {
      this.state = 'title';
      this.newRun(true);
      this.showDOM('start');
    }
  }

  // ---- VR session ----
  async enterVR() {
    this.sound.init();
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
      await this.renderer.xr.setSession(session);
      session.addEventListener('end', () => this.onVREnd());
      try { if (session.updateTargetFrameRate && session.supportedFrameRates?.includes(90)) await session.updateTargetFrameRate(90); } catch { /* keep the default */ }
    } catch (e) {
      this.toast('VR を 開始 できませんでした：' + (e.message || e));
      return;
    }
    this.xrActive = true;
    this.showDOM('none');
    this.world.setSignMode('vr');
    this.camera.position.set(0, 0, 0);
    this.camera.rotation.set(0, 0, 0);
    this.body.cal = null;
    this.state = 'vrmenu';
    this.newRun(false);
    this.needPanel = true;
    this.hud.showPanel(this.menuSpec());
  }

  onVREnd() {
    this.xrActive = false;
    this.hud.hidePanel();
    this.hud.bigText('');
    this.xr.point([], false);
    this.dolly.position.set(0, 0, 0);
    this.dolly.rotation.set(0, 0, 0);
    this.world.setSignMode(this.signMode());
    this.resize();
    this.toMenu();
  }

  // ---- PC / phone page ----
  resize() {
    if (this.renderer.xr.isPresenting) return;
    this.camera.aspect = innerWidth / innerHeight;
    // a phone held upright: the picture sits a little higher, clear of the pad, the buttons and the gauge
    if (this.touchUI && innerHeight > innerWidth) this.camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.085, innerWidth, innerHeight);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.post.free();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  showDOM(which) {
    for (const id of ['start', 'hud', 'results', 'pause']) $(id).classList.toggle('hidden', id !== which && !(id === 'hud' && which === 'pause'));
    $('topbar').classList.toggle('hidden', which === 'none' || which === 'start');
    $('touch').classList.toggle('hidden', which !== 'hud' || !this.touchUI);
    if (which === 'start') $('start').scrollTop = 0;
  }

  // the numbers and bars while riding (the bars every frame, the text ten times a second)
  pcHud(dt) {
    if (this.state === 'title' || this.demo) return;
    const run = this.run, r = run.rider, len = this.course.length, k = (s) => `${(Math.min(1, Math.max(0, s / len)) * 100).toFixed(1)}%`;
    $('h-fuel').style.transform = `scaleX(${r.fuel.toFixed(3)})`;
    $('h-gauge').classList.toggle('full', r.fuel > 0.98); $('h-gauge').classList.toggle('on', r.turbo); $('h-gauge').classList.toggle('low', r.fuel < 0.12);
    $('m-me').style.left = k(r.s);
    if (this.rival) $('m-foe').style.left = k(this.rival.run.rider.s);
    if (run.av) $('m-av').style.width = k(run.av.s);
    const ch = $('h-chain'), on = run.chain >= 3;
    ch.classList.toggle('on', on);
    if (on) $('h-chainbar').style.transform = `scaleX(${Math.min(1, Math.max(0, run.chainT / 3.6)).toFixed(3)})`;
    if (r.fuel > 0.98 && !this.wasFull) this.sound.full();
    this.wasFull = r.fuel > (this.wasFull ? 0.9 : 0.98);
    if (r.air !== this.btnAir) { this.btnAir = r.air; $('t-x').textContent = r.air ? 'グラブ' : 'ブースト'; }
    this.pcT = (this.pcT || 0) - dt;
    if (this.pcT > 0) return;
    this.pcT = 0.1;
    $('h-time').textContent = fmtTime(run.finishedAt || run.time);
    $('h-score').textContent = run.score;
    $('h-speed').textContent = Math.round(r.speed * 3.6);
    $('h-balloons').textContent = `${run.stats.balloons} / ${run.balloons.length}`;
    $('h-course').textContent = this.course.name;
    if (on) { $('h-mult').textContent = `×${run.mult}`; $('h-n').textContent = `${run.chain} コンボ`; }
    const pl = $('h-place');
    if (this.rival) { const g = this.rival.gap || 0; pl.className = g >= 0 ? 'first' : 'second'; pl.innerHTML = `<b>${g >= 0 ? 1 : 2}</b>位<small>${RIVAL.name} ${g >= 0 ? 'は うしろ' : 'は 前'} ${Math.abs(g).toFixed(0)} m</small>`; }
    else if (run.av) { const g = Math.max(0, run.av.gap); pl.className = g < 22 ? 'danger' : ''; pl.innerHTML = `なだれ <b>${g.toFixed(0)}</b> m`; }
    else pl.innerHTML = '';
    $('m-foe').classList.toggle('hidden', !this.rival); $('m-av').classList.toggle('hidden', !run.av);
  }

  fillResults() {
    const L = this.lastResult, M = L.marks;
    $('r-title').textContent = this.course.name;
    $('r-rank').textContent = L.rank;
    $('r-rank').dataset.rank = L.rank;
    $('r-total').innerHTML = L.failed ? '<b>—</b>' : `<b>${M.total}</b>点`;
    $('r-win').textContent = L.won === true ? `${RIVAL.name}に 勝った！` : L.won === false && !L.failed ? `${RIVAL.name}に 負けた…` : L.failed ? 'なだれに のまれた' : '';
    $('r-win').className = L.won === true ? 'win' : L.won === false || L.failed ? 'lose' : '';
    $('r-score').textContent = `${L.text}${L.newBest ? '　ベスト更新！' : ''}${L.newTime ? '　最速タイム！' : ''}`;
    $('r-marks').innerHTML = [['タイム', M.time, 30], ['バルーン', M.balloon, 30], ['テクニック', M.tech, 40]].map(([t, v, m]) => `<div><span>${t}</span><i><u style="width:${(v / m) * 100}%"></u></i><b>${v}<small> / ${m}</small></b></div>`).join('');
    $('r-stars').innerHTML = missions(this.courseId).map((m, i) => `<li class="${L.stars[i] ? 'got' : ''}${L.got[i] && !L.had[i] ? ' new' : ''}">${m.text}${L.got[i] && !L.had[i] ? '<em>NEW</em>' : ''}</li>`).join('')
      + L.unlocked.map((b) => `<li class="board">新しい 板「${b.name}」が 使えます（${b.note}）</li>`).join('');
    $('r-stats').innerHTML = this.statsRows().map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('');
    const next = this.nextCourse();
    $('r-next').textContent = `つぎ：${next.name}`;
    $('r-next').onclick = () => { this.loadCourse(next.id); this.startRun(); };
  }

  // the parts of the start page that change: courses with your best, the mode, the boards
  refreshMenu() {
    const list = $('courses');
    list.innerHTML = '';
    for (const s of SPECS) {
      const b = document.createElement('button');
      b.className = 'course';
      b.dataset.id = s.id;
      const best = this.best(s.id), st = best?.stars || [0, 0, 0];
      b.innerHTML = `<span class="lv lv${s.level}">${s.id === 'slide' ? 'なだれ' : ['練習', '初級', '中級', '上級'][s.level]}</span><b>${s.name}</b><span class="st" aria-label="★ ${st.reduce((a, x) => a + x, 0)} / 3">${st.map((x) => `<i class="${x ? 'on' : ''}">★</i>`).join('')}</span><small>${s.sub}</small>`
        + `<em>${best ? `ベスト ${best.total} 点（${best.rank}）${best.time < 999 ? `・${fmtTime(best.time)}` : ''}` : ''}</em>`
        + `<ul class="ms">${missions(s.id).map((m, i) => `<li class="${st[i] ? 'got' : ''}">${m.text}</li>`).join('')}</ul>`;
      b.onclick = () => { this.sound.click(); if (s.id !== this.courseId) { this.state = 'title'; this.loadCourse(s.id); } this.markCourse(); };
      list.appendChild(b);
    }
    this.markCourse();
    for (const b of document.querySelectorAll('#mode [data-mode]')) { b.classList.toggle('on', b.dataset.mode === this.settings.mode); b.setAttribute('aria-pressed', b.dataset.mode === this.settings.mode); }
    const all = this.stars(), now = this.boardSpec().id;
    $('stars').textContent = `★ ${all} / ${STARS}`;
    $('boards').innerHTML = '';
    for (const d of BOARDS) {
      const open = d.need <= all, b = document.createElement('button');
      b.className = `bd${d.id === now ? ' on' : ''}`; b.dataset.board = d.id; b.disabled = !open;
      b.innerHTML = `<i style="background:linear-gradient(90deg, ${d.top} 60%, ${d.base})"></i><b>${d.name}</b><small>${open ? d.note : `★ ${d.need} で 使える`}</small>`;
      b.onclick = () => { this.sound.click(); this.setBoard(d.id); };
      $('boards').appendChild(b);
    }
  }

  dom() {
    this.refreshMenu();
    for (const b of document.querySelectorAll('#mode [data-mode]')) b.onclick = () => { this.sound.click(); this.setMode(b.dataset.mode); };
    // settings
    const box = $('settings');
    box.innerHTML = '';
    for (const k of Object.keys(OPTIONS)) {
      const l = document.createElement('label');
      l.innerHTML = `<span>${LABEL[k]}</span>`;
      const sel = document.createElement('select');
      sel.id = 'set-' + k;
      for (const [v, t] of OPTIONS[k]) { const o = document.createElement('option'); o.value = String(v); o.textContent = t; sel.appendChild(o); }
      sel.onchange = () => { const v = OPTIONS[k].find(([x]) => String(x) === sel.value)[0]; this.settings[k] = v; this.saveSettings(); };
      l.appendChild(sel);
      box.appendChild(l);
    }
    for (const k of ['music', 'sound', 'ghost', 'feetRing']) {
      const l = document.createElement('label');
      l.className = 'tog';
      l.innerHTML = `<input type="checkbox" id="set-${k}"> <span>${{ music: '音楽', sound: '効果音', ghost: 'ゴースト（最速の 自分）', feetRing: '足もとの 輪（VR）' }[k]}</span>`;
      box.appendChild(l);
      l.querySelector('input').onchange = (e) => { this.settings[k] = e.target.checked; this.saveSettings(); };
    }
    this.syncDOMSettings();
    $('btn-pc').onclick = () => this.startRun();
    $('btn-vr').onclick = () => this.enterVR();
    $('btn-retry').onclick = () => this.startRun();
    $('btn-menu').onclick = () => this.toMenu();
    $('p-resume').onclick = () => this.resume();
    $('p-retry').onclick = () => this.startRun();
    $('p-menu').onclick = () => this.toMenu();
    $('btn-pause').onclick = () => (this.state === 'pause' ? this.resume() : this.pause());
    $('btn-sound').onclick = () => { this.settings.sound = !this.settings.sound; this.saveSettings(); };
    this.touchPad();
    document.addEventListener('visibilitychange', () => { if (document.hidden && !this.xrActive && this.state === 'ride') this.pause(); });
    // touch buttons act as keys
    for (const el of document.querySelectorAll('#touch [data-key]')) {
      const k = el.dataset.key;
      const on = (e) => { e.preventDefault(); this.sound.init(); this.keys.down.add(k); };
      const off = (e) => { e.preventDefault(); this.keys.down.delete(k); };
      el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
    }
    const note = $('vr-note');
    if (navigator.xr && navigator.xr.isSessionSupported) {
      navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
        $('btn-vr').disabled = !ok;
        $('start').classList.toggle('novr', !ok);
        note.textContent = ok ? 'Meta Quest などの VR ゴーグルで そのまま 入れます。まわりに 半径 1 m ほどの 空間を。' : 'この ブラウザでは VR が 使えません。PC・スマホで どうぞ（Quest の ブラウザなら VR で 入れます）。';
      }).catch(() => { note.textContent = 'VR の 確認に 失敗しました。PC・スマホで どうぞ。'; });
    } else { $('start').classList.add('novr'); note.textContent = 'この ブラウザでは VR が 使えません（WebXR なし）。PC・スマホで どうぞ。'; }
    this.offline();
    $('loading').classList.add('hidden');
    if (params.has('play')) this.startRun();
    else this.showDOM('start');
  }

  // the steering pad on a phone: put a finger down anywhere in the lower left and slide it
  touchPad() {
    const pad = $('pad'), knob = $('knob'), R = 58;
    let id = null, x0 = 0, y0 = 0;
    const set = (dx, dy) => { knob.style.transform = `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px)`; };
    const clampR = (v) => Math.max(-R, Math.min(R, v));
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this.sound.init();
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY;
      try { pad.setPointerCapture(id); } catch { /* a synthetic event */ }
      this.keys.touch = 0; pad.classList.add('on');
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = clampR(e.clientX - x0), dy = clampR(e.clientY - y0);
      // past the end of the travel the centre follows the finger, so turning back is always quick
      if (Math.abs(e.clientX - x0) > R) x0 = e.clientX - dx;
      const v = dx / R;
      this.keys.touch = Math.abs(v) < 0.08 ? 0 : v;
      this.keys.touchY = dy / R;
      set(dx, dy);
    });
    const up = (e) => { if (e.pointerId !== id) return; id = null; this.keys.touch = null; this.keys.touchY = 0; pad.classList.remove('on'); set(0, 0); };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  }

  markCourse() {
    for (const b of document.querySelectorAll('#courses .course')) b.classList.toggle('on', b.dataset.id === this.courseId);
  }

  syncDOMSettings() {
    for (const k of Object.keys(OPTIONS)) { const el = $('set-' + k); if (el) el.value = String(this.settings[k]); }
    for (const k of ['music', 'sound', 'ghost', 'feetRing']) { const el = $('set-' + k); if (el) el.checked = !!this.settings[k]; }
    const b = $('btn-sound'); if (b) b.textContent = this.settings.sound ? '音 ON' : '音 OFF';
  }

  toast(msg, action) {
    const t = $('toast');
    t.textContent = msg;
    if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { action.run(); t.classList.add('hidden'); }; t.appendChild(b); }
    t.classList.remove('hidden');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => t.classList.add('hidden'), action ? 15000 : 5000);
  }

  // the published build registers the service worker, which keeps every file for offline use
  offline() {
    const el = $('offline'), txt = $('offline-text');
    if (!window.PL_BUILD || !('serviceWorker' in navigator)) {
      txt.textContent = window.PL_BUILD ? 'この ブラウザは オフライン保存に 対応していません' : '開発版（オフライン保存は 公開版で 有効）';
      return;
    }
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then((reg) => {
      const ready = () => { el.classList.add('ok'); txt.textContent = `オフラインでも 遊べます（版 ${window.PL_BUILD}）`; };
      if (reg.active) ready();
      navigator.serviceWorker.ready.then(ready);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) this.toast('新しい 版が あります。', { label: '更新する', run: () => w.postMessage('SKIP_WAITING') });
        });
      });
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded || !hadController || this.xrActive) return;
        reloaded = true;
        location.reload();
      });
    }).catch(() => { txt.textContent = 'オフライン保存に 失敗しました（オンラインでは 遊べます）'; });
  }
}

const starText = (st = []) => [0, 1, 2].map((i) => (st[i] ? '★' : '☆')).join('');
function rankMax(a, b) { const o = ['S', 'A', 'B', 'C']; if (!b) return a; return o.indexOf(a) <= o.indexOf(b) ? a : b; }

window.__app = new App();
