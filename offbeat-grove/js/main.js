// js/main.js — OFFBEAT GROVE: renderer, WebXR session, the frame loop and the flow
// menu → play → (pause) → results → menu, both in VR (Meta Quest) and on a PC or phone.
import * as THREE from 'three';
import { store } from './store.js';
import { AudioEngine } from './audio.js';
import { World, LAKE_Y, heightAt } from './world.js';
import { Groove } from './groove.js';
import { Lane } from './lane.js';
import { Targets } from './targets.js';
import { FX } from './fx.js';
import { Input, DeskGloves } from './gloves.js';
import { MenuPanel, PausePanel, ResultsPanel, Hud, Coach, LegendPanel } from './vrui.js';
import { songById } from './songs.js';
import { autoSync, micPermission } from './autosync.js';
import { GenPlayer, TrackPlayer, YTPlayer } from './player.js';
import { ytById, ytBars } from './youtube.js';
import { buildChart, POS } from './chart.js';
import { PlaySession } from './game.js';
import { DomUI } from './dom.js';
import { clamp, smoothstep } from './util.js';

const params = new URLSearchParams(location.search);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();

class App {
  constructor() {
    this.store = store;
    this.params = params;
    for (const k of ['song', 'mode', 'diff', 'guide', 'length']) if (params.get(k)) store.data[k] = params.get(k);
    if (params.get('quality')) store.data.quality = params.get('quality');
    if (params.has('lesson')) store.data.lesson = params.get('lesson') !== '0';
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('shot') }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setSize(innerWidth, innerHeight);
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType('local-floor');
    r.xr.setFoveation(0.5);
    document.getElementById('stage').appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 4000);
    this.fitView();
    this.camera.position.set(0, 1.6, 0);
    this.world = new World(r, this.scene, store.data.quality);
    this.playRoot = new THREE.Group();
    this.scene.add(this.playRoot);
    this.lane = new Lane(this.playRoot);
    this.targets = new Targets(this.playRoot);
    this.fx = new FX(this.playRoot, this.targets.glowT);
    this.groove = new Groove();
    this.fwd = new THREE.Vector2(0, -1);
    this.input = new Input(this.scene);
    this.desk = new DeskGloves(this.input);
    this.audio = new AudioEngine(store);
    this.menu = new MenuPanel(this);
    this.pausePanel = new PausePanel(this);
    this.resultsPanel = new ResultsPanel(this);
    this.hud = new Hud();
    this.legend = new LegendPanel();
    this.scene.add(this.menu.mesh, this.pausePanel.mesh, this.resultsPanel.mesh, this.legend.mesh);
    this.coach = new Coach();
    this.playRoot.add(this.hud.mesh, this.coach.mesh);
    this.state = 'menu';
    this.xr = false;
    this.auto = false;
    this.session = null;
    this.player = null;
    this.preview = null;
    this.track = null;
    this.songT = -999;
    this.simT = null;
    this.duckT = 0;
    this.t = 0;
    this.clock = new THREE.Clock();
    this.dom = new DomUI(this);
    for (const s of ['L', 'R']) this.input.gloves[s].mesh.visible = false;
    window.addEventListener('resize', () => this.resize());
    r.setAnimationLoop((time, frame) => this.frame(time, frame));
    this.dom.ready();
    if (params.has('autoplay')) setTimeout(() => this.startDesk(true), 300);
  }

  // 70° high on a wide screen; an upright phone sees higher, so that both hands' targets still fit side by side
  fitView() {
    const c = this.camera;
    c.aspect = innerWidth / innerHeight;
    c.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / c.aspect)), 70, 96);
    c.updateProjectionMatrix();
  }

  resize() {
    if (this.renderer.xr.isPresenting) return;
    this.fitView();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  // ---- flow ----
  choose(patch) {
    if (patch.song) this.menuMsg = '';
    store.set(patch);
    this.menu.redraw();
    this.dom.sync();
    if (patch.song || patch.drillBpm) this.startPreview();
  }

  startPreview() {
    this.stopPreview();
    if (this.state !== 'menu' || !this.audio.ready || this.params.has('nosound')) return;
    const s = store.data;
    let p;
    if (ytById(s.song)) return; // YouTube songs are previewed in their own player on the page
    if (s.song === 'track') {
      if (!this.track) return;
      p = new TrackPlayer(this.audio, this.track);
      p.start(this.audio.now() + 0.05, this.track.buffer.duration * 0.3, 0);
    } else {
      const song = songById(s.song);
      p = new GenPlayer(this.audio, song, { bpm: song.drill ? s.drillBpm : undefined });
      const b = Math.max(0, p.bars.findIndex((x) => x.e >= 2));
      p.start(this.audio.now() + 0.05, b * p.barDur, 0);
    }
    p.seg.out.gain.value = 0.55;
    this.preview = p;
    this.previewEnd = this.audio.now() + 14;
  }

  stopPreview() {
    if (this.preview) this.preview.stop();
    this.preview = null;
  }

  startDesk(auto) {
    this.audio.ensure();
    this.auto = auto;
    this.start();
  }

  // the beat grid of a YouTube song, once tapped in (js/youtube.js)
  ytSync(song) {
    const k = (store.data.ytSync || {})[song.video];
    return k && typeof k.t0 === 'number' ? k : null;
  }

  // why a YouTube song cannot start yet (or null); 'sync' = its beat is not known yet (found by listening)
  ytBlocker(song) {
    if (!navigator.onLine) return 'インターネットにつながっていません（YouTube の曲はオンラインのときだけ）';
    if (!this.yt || this.yt.song.id !== song.id || !this.yt.ready) return this.yt && this.yt.error ? this.yt.error : 'YouTube のプレーヤーを準備中です。少し待ってからもう一度';
    if (this.syncing) return 'いま曲を聞いて拍を探しています。終わるまで待ってください';
    if (!this.ytSync(song)) return 'sync';
    return null;
  }

  // listen to the YouTube song once with the microphone to find its beat (js/autosync.js); no tapping
  async ytAutoSync(ys) {
    if (this.syncing) return false;
    this.syncing = true;
    this.stopPreview();
    let shown = '';
    const report = (text, f) => {
      this.syncProgress = { text, f };
      const msg = `${text}…（${Math.round(f * 20) * 5}%）`;
      if (msg !== shown) { shown = msg; this.menuMsg = msg; this.menu.redraw(); this.dom.ytStatus(); }
    };
    try {
      const r = await autoSync({ audio: this.audio, yt: this.yt, songBpm: ys.songBpm, onProgress: report });
      const all = { ...(store.data.ytSync || {}) };
      all[ys.video] = { t0: +r.t0.toFixed(3), songBpm: ys.songBpm, how: 'mic' };
      store.set({ ytSync: all });
      this.menuMsg = '';
      this.dom.toast('拍の位置が分かりました', 3000);
      return true;
    } catch (e) {
      this.lastSyncError = e; // (for the tests)
      this.menuMsg = e.message || String(e);
      this.dom.toast(this.menuMsg, 8000);
      return false;
    } finally {
      this.syncing = false;
      this.syncProgress = null;
      this.menu.redraw();
      this.dom.ytStatus();
    }
  }

  start() {
    const s = store.data;
    this.audio.ensure();
    this.stopPreview();
    const ys = ytById(s.song);
    if (ys) {
      const why = this.ytBlocker(ys);
      if (why === 'sync') {
        // first time with this video: listen to it, then start by itself. In VR the microphone question
        // could not be seen, so there it only goes ahead when the microphone is already allowed.
        const go = () => this.ytAutoSync(ys).then((ok) => { if (ok && this.state === 'menu') this.start(); });
        if (!this.xr) go();
        else {
          micPermission().then((p) => {
            if (p === 'granted') go();
            else { this.menuMsg = '最初の1回は VR を出て、ページの「自動で拍あわせ」を押してください（待つだけ・約20秒）'; this.menu.redraw(); }
          });
        }
        return;
      }
      if (why) { this.menuMsg = why; this.menu.redraw(); this.dom.toast(why, 5000); return; }
    }
    this.menuMsg = '';
    if (this.player) this.player.stop();
    this.targets.clear();
    this.fx.clear();
    this.coach.clear();
    this.groove.reset();
    let player, title;
    if (ys) {
      const sync = this.ytSync(ys);
      const bpm = (sync.songBpm || ys.songBpm) * (ys.bpm / ys.songBpm);
      const duration = this.yt.duration();
      player = new YTPlayer(this.audio, this.yt, { bpm, t0: sync.t0, duration, bars: ytBars(duration, sync.t0, bpm) });
      title = `${ys.title}（${ys.artist}）`;
    } else if (s.song === 'track' && this.track) {
      player = new TrackPlayer(this.audio, this.track);
      title = this.track.name;
    } else {
      const song = songById(s.song === 'track' ? 'skank' : s.song);
      player = new GenPlayer(this.audio, song, { length: s.length, bpm: song.drill ? s.drillBpm : undefined, lesson: s.lesson && !this.auto });
      title = song.drill ? `${song.title}（BPM ${s.drillBpm}）` : song.title;
    }
    const seed = parseInt(params.get('seed'), 10) || ((Date.now() / 1000) | 0);
    const notes = buildChart({ bars: player.bars, grid: player.grid, mode: s.mode, diff: s.diff, seated: s.seated, seed });
    // the play area: where you stand, facing where you look
    let eyeY = 1.6;
    if (this.xr) {
      const h = this.input.head;
      eyeY = clamp(h.y, 0.95, 2.1);
      const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.input.headQuat);
      this.playRoot.position.set(h.x, 0, h.z);
      this.playRoot.rotation.set(0, Math.atan2(-f.x, -f.z), 0);
    } else {
      this.playRoot.position.set(0, 0, 0);
      this.playRoot.rotation.set(0, 0, 0);
    }
    // the scoreboard floats above the approach path, where your eyes already are
    this.hud.mesh.position.set(0, eyeY + 0.6, -3.1);
    this.coach.mesh.position.set(0, eyeY + 0.86, -3.07);
    this.coach.mesh.rotation.set(0.14, 0, 0);
    this.fwd.set(-Math.sin(this.playRoot.rotation.y), -Math.cos(this.playRoot.rotation.y));
    this.targets.showZones(eyeY, POS.straight);
    this.hud.mesh.rotation.set(0.12, 0, 0);
    this.session = new PlaySession(this, { notes, player, opts: { ...s }, title, eyeY, auto: this.auto && !this.xr, keys: !this.xr && !this.auto });
    this.player = player;
    this.simT = null;
    this.songT = -999;
    player.start(this.audio.now() + 0.3, 0, 0);
    this.state = 'play';
    this.audio.ambience('play');
    this.panels();
    this.dom.onState();
  }

  pause() {
    if (this.state !== 'play') return;
    this.pausedAt = this.songT;
    this.player.stop();
    this.state = 'paused';
    this.panels();
    this.dom.onState();
  }

  resume() {
    if (this.state !== 'paused') return;
    const p = Math.max(0, this.pausedAt);
    this.session.rewind(p);
    this.simT = null;
    this.player.start(this.audio.now() + 0.15, p, 4);
    this.state = 'play';
    this.panels();
    this.dom.onState();
  }

  finish(res) {
    const s = store.data;
    res.isBest = store.addResult({ song: s.song, mode: s.mode, diff: s.diff, length: s.length }, res);
    if (this.player && this.player.kind === 'youtube') this.player.stop(); // don't leave the video running
    this.lastResults = res;
    this.resultsPanel.res = res;
    this.coach.clear();
    this.targets.clear();
    this.state = 'results';
    this.audio.ambience('menu');
    this.panels();
    this.dom.onState();
  }

  toMenu() {
    if (this.player) this.player.stop();
    this.player = null;
    this.session = null;
    this.coach.clear();
    this.fx.clear();
    this.targets.clear();
    this.state = 'menu';
    this.auto = false;
    this.audio.ambience('menu');
    this.panels();
    this.dom.onState();
  }

  duck(sec = 0.6) { this.duckT = sec; }

  // the practice was played to its end: from now on the songs start straight away
  lessonDone() { store.set({ lesson: false }); }

  // the valley's answer to a good hit: a wave of light runs from the fist through the grass, and an offbeat
  // also sends a seed of light over it that touches the lake exactly one beat later — on the next ウラ — with
  // rings on the water and a far bell
  answer(n, at, grade, midi) {
    const p = this.playRoot.localToWorld(_a.copy(at));
    const off = n.sub !== 'on', best = grade === 'perfect';
    this.world.wave(p.x, p.z, (best ? 1 : 0.6) * (off ? 1 : 0.5));
    if (!off && store.data.mode !== 'on') return;
    const g = this.player.grid, side = n.hand === 'L' ? -1 : 1;
    const lake = this.fwd.y < -0.35;
    if (lake) _b.set(side * (13 + Math.random() * 20), LAKE_Y + 0.1, -64 - Math.random() * 22);
    else {
      _b.set(p.x + this.fwd.x * 38 - this.fwd.y * side * 7, 0, p.z + this.fwd.y * 38 + this.fwd.x * side * 7);
      _b.y = Math.max(LAKE_Y, heightAt(_b.x, _b.z)) + 0.4;
    }
    const x = _b.x, z = _b.z;
    this.fx.seed(at, this.playRoot.worldToLocal(_b), this.songT, n.t + g.spb, lake ? () => this.world.ring(x, z, best ? 1 : 0.65) : null);
    if (this.player.seg && midi) this.audio.echo(this.player.ctxTime(n.t + g.spb), midi, (best ? 1 : 0.6) * (0.5 + 0.5 * this.groove.you), side * 0.55);
  }

  // which VR panels show, placed in front of you
  panels() {
    const xr = this.xr;
    const st = this.state;
    const place = (panel, dist, dy, yaw = 0) => {
      const h = this.input.head;
      const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.input.headQuat);
      f.y = 0;
      if (f.lengthSq() < 1e-4) f.set(0, 0, -1);
      f.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      panel.mesh.position.set(h.x + f.x * dist, h.y + dy, h.z + f.z * dist);
      panel.mesh.lookAt(h.x, h.y + dy * 0.4, h.z);
    };
    const want = { menu: xr && st === 'menu', pause: xr && st === 'paused', results: xr && st === 'results' };
    if (want.menu && !this.menu.visible) { place(this.menu, 1.45, -0.12); place(this.legend, 1.4, -0.1, 0.92); }
    if (want.pause && !this.pausePanel.visible) place(this.pausePanel, 0.95, -0.05);
    if (want.results && !this.resultsPanel.visible) place(this.resultsPanel, 1.45, -0.12);
    this.menu.show(want.menu);
    this.legend.show(want.menu);
    this.pausePanel.show(want.pause);
    this.resultsPanel.show(want.results);
    this.hud.show(st === 'play' || st === 'paused');
    const gl = st === 'play' || st === 'paused' || xr;
    for (const s of ['L', 'R']) if (!gl) this.input.gloves[s].mesh.visible = false;
  }

  // ---- VR ----
  async enterVR() {
    if (this.xr || !navigator.xr) return;
    this.audio.ensure();
    // a YouTube song whose beat is not known yet: listen to it here first (the microphone question shows
    // on the page), then VR needs one more press (the browser only opens VR right after a press)
    const ys = ytById(store.data.song);
    if (ys && !this.ytSync(ys) && this.ytBlocker(ys) === 'sync') {
      if (await this.ytAutoSync(ys)) this.dom.toast('拍の位置が分かりました。もう一度「VR で遊ぶ」を押してください', 8000);
      return;
    }
    let session;
    try {
      session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] });
    } catch (e) {
      this.dom.toast('VR を開始できませんでした：' + e.message);
      return;
    }
    this.stopPreview();
    this.renderer.xr.setFramebufferScaleFactor(store.data.quality === 'low' ? 0.85 : 1.0);
    this.renderer.xr.setReferenceSpace(null);
    await this.renderer.xr.setSession(session);
    this.xr = true;
    this.input.bindSession(session);
    try {
      const rates = session.supportedFrameRates ? [...session.supportedFrameRates] : [];
      if (rates.includes(90) && session.updateTargetFrameRate) session.updateTargetFrameRate(90).catch(() => {});
    } catch { /* fixed frame rate */ }
    session.addEventListener('end', () => this.onXREnd());
    // pausing in VR is the Meta button: it opens the Quest menu, the session loses focus ('visible-blurred' or
    // 'hidden') and the game stops; when the menu closes, the pause panel is waiting in front of you.
    // (The Meta button itself is reserved by the system and never reaches the page as a button press.)
    session.addEventListener('visibilitychange', () => { if (session.visibilityState !== 'visible') this.pause(); });
    this.needPlace = true;
    this.faced = false;
    this.toMenu();
    this.dom.onState();
  }

  // entering VR: whichever way you happen to stand, the lake lies ahead of you. Done once, before the menu
  // shows; the world never turns after that. Returns true when the view changes with the next frame.
  faceLake() {
    const base = this.renderer.xr.getReferenceSpace(), h = this.input.head;
    const f = _a.set(0, 0, -1).applyQuaternion(this.input.headQuat);
    const yaw = Math.atan2(-f.x, -f.z);
    if (this.faced || h.y === 0 || Math.abs(yaw) < 0.12 || Math.hypot(f.x, f.z) < 0.3 || typeof XRRigidTransform === 'undefined') return false;
    this.faced = true;
    try {
      const to = new XRRigidTransform({ x: h.x, y: 0, z: h.z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
      this.renderer.xr.setReferenceSpace(base.getOffsetReferenceSpace(to));
      // the headset's own "reset view" already puts straight ahead ahead: then this offset has to go
      base.addEventListener('reset', () => { if (this.xr) { this.renderer.xr.setReferenceSpace(null); this.needPlace = true; } }, { once: true });
      return true;
    } catch { return false; }
  }

  onXREnd() {
    this.xr = false;
    if (this.state === 'play') this.pause();
    if (this.state !== 'results') this.toMenu();
    this.camera.position.set(0, 1.6, 0);
    this.camera.quaternion.identity();
    this.resize();
    this.panels();
    this.dom.onState();
  }

  xrPointers() {
    const st = this.state;
    const ui = st === 'menu' || st === 'paused' || st === 'results';
    const panels = [this.menu, this.pausePanel, this.resultsPanel].filter((p) => p.visible);
    const hits = {};
    if (ui) {
      for (const side of ['L', 'R']) {
        const r = this.input.rays[side];
        if (!r.on) continue;
        let best = null;
        for (const p of panels) { const h = p.pick(r.o, r.d); if (h && (!best || h.distance < best.distance)) best = { ...h, panel: p }; }
        if (best) hits[side] = best;
      }
      for (const p of panels) {
        const h = (hits.R && hits.R.panel === p && hits.R.button) ? hits.R : (hits.L && hits.L.panel === p && hits.L.button) ? hits.L : null;
        p.setHover(h ? h.button.id : null);
      }
    }
    for (const side of this.input.takeSelects()) {
      const h = hits[side];
      if (ui && h && h.button && h.button.onClick) {
        this.audio.ui();
        this.input.gloves[side].haptic(0.4, 20);
        h.button.onClick();
      }
    }
    this.input.showPointers(ui, hits);
  }

  // ---- PC camera ----
  deskCamera(dt) {
    const c = this.camera;
    this.duckT = Math.max(0, this.duckT - dt);
    const playing = this.state === 'play' || this.state === 'paused';
    // the player's head on a PC (the camera, except in the spectator view)
    const head = this.deskHead || (this.deskHead = new THREE.Object3D());
    const d = this.duckT > 0 ? smoothstep(0, 0.12, this.duckT) * smoothstep(0, 0.15, 0.7 - this.duckT + 0.15) : 0;
    head.position.set(0, 1.6 - d * 0.3, 0);
    head.rotation.set(-0.16, 0, 0, 'YXZ');
    head.updateMatrixWorld();
    if (params.get('view') === 'wide' && playing) {
      c.position.set(0.75, 1.9, 1.25);
      c.lookAt(-0.05, 1.3, -2.6);
    } else if (playing) {
      c.position.copy(head.position);
      c.quaternion.copy(head.quaternion);
    } else {
      c.position.set(0, 1.62, 0.2);
      c.rotation.set(-0.02 + Math.sin(this.t * 0.05) * 0.03, Math.sin(this.t * 0.045) * 0.6, 0, 'YXZ');
    }
    const src = playing ? head : c;
    this.input.head.copy(src.position);
    this.input.headQuat.copy(src.quaternion);
  }

  // things that happen once per beat or ウラ
  onBeat(sess, beat) {
    const b = Math.floor(beat), h = Math.floor(beat + 0.5);
    if (b !== this.lastB) {
      this.lastB = b;
      // the beat, tapped into both hands: the body carries 1 2 3 4 while the fists play in between
      if (this.xr && b >= 0) {
        const lv = (b % 4 === 0 ? 0.3 : 0.2) * sess.guideAt(this.songT);
        if (lv > 0.03) { this.input.gloves.L.tick(lv); this.input.gloves.R.tick(lv); }
      }
    }
    if (h !== this.lastH) {
      this.lastH = h;
      if (this.groove.open > 0.45) this.world.ring((Math.random() - 0.5) * 70, -66 - Math.random() * 60, this.groove.open * 0.4);
    }
    if (this.groove.peak) { // the chorus opens the valley
      const p = this.playRoot.position;
      this.world.wave(p.x, p.z, 1.3, 27);
      this.world.flock();
      for (let i = 0; i < 3; i++) this.world.ring((i - 1) * 24, -78 + Math.abs(i - 1) * 10, 1);
    } else if (this.groove.you > 0.86 && !sess.flew && this.songT > sess.lessonEnd) { sess.flew = true; this.world.flock(); }
  }

  // ---- every frame ----
  frame(time, xrFrame) {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.t += dt;
    const xr = this.renderer.xr.isPresenting;
    if (xr && xrFrame) {
      this.input.readXR(xrFrame, this.renderer.xr.getReferenceSpace(), dt);
      if (this.needPlace && !this.faceLake()) { this.needPlace = false; this.menu.visible = false; this.panels(); }
    } else this.deskCamera(dt);

    if (this.yt) this.yt.sample();
    const p = this.player;
    if (p && p.playing) {
      const disp = xr ? (xrFrame && xrFrame.predictedDisplayTime) || performance.now() + 20 : performance.now() + 12;
      if (p.pump) p.pump();
      this.songT = p.songTime(disp);
      if (this.songT > p.duration) p.stop();
    }
    if (this.preview) {
      if (this.preview.pump) this.preview.pump();
      if (this.audio.now() > this.previewEnd) { this.preview.seg.out.gain.setTargetAtTime(0, this.audio.now(), 0.5); if (this.audio.now() > this.previewEnd + 2) this.stopPreview(); }
    }

    const sess = this.session;
    if (this.state === 'play' && sess) {
      if (xr) {
        sess.update(this.songT, dt);
      } else {
        const cam = this.deskHead || this.camera;
        // PC: simulate in 10 ms steps of song time, so punches land on time even at a low frame rate
        let from = this.simT === null || this.simT > this.songT ? this.songT - dt : this.simT;
        const span = this.songT - from;
        const n = Math.min(60, Math.max(1, Math.ceil(span / 0.01)));
        for (let i = 1; i <= n && this.state === 'play'; i++) {
          const t = from + (span * i) / n;
          this.desk.update(span / n || dt, cam, t);
          sess.update(t, span / n || dt);
        }
        this.simT = this.songT;
      }
    }
    if (xr) this.xrPointers();

    this.targets.update(dt);

    // lane, HUD, and the beat the whole meadow moves to
    const G = this.groove;
    if (sess && (this.state === 'play' || this.state === 'paused')) {
      const g = sess.player.grid;
      const beat = (this.songT - g.t0) / g.spb;
      const bar = beat >= 0 && sess.player.bars[Math.floor(beat / 4)];
      this.lane.set(beat, g.spb, sess.speed, store.data.labels, store.data.mode === 'sync');
      this.lane.fade(1, dt);
      this.hud.set(sess.hud(this.songT));
      G.update(dt, this.t, beat, bar ? bar.e : 0, true);
      if (this.state === 'play') this.onBeat(sess, beat);
      this.targets.pulseZones(G.dip, G.bloom);
    } else {
      this.lane.fade(0, dt);
      const v = this.preview;
      const beat = v && v.playing && v.grid ? (v.songTime(performance.now() + 12) - v.grid.t0) / v.grid.spb : null;
      G.update(dt, this.t, beat, 1, false);
    }
    this.coach.update(this.state === 'paused' ? 0 : dt);
    for (const s of ['L', 'R']) this.input.gloves[s].update(dt);

    const headPos = xr ? this.input.head : this.camera.position;
    _qa.copy(this.playRoot.quaternion).invert();
    this.fx.update(this.state === 'paused' ? 0 : dt, _qb.copy(_qa).multiply(this.input.headQuat), this.songT, _a.copy(headPos).sub(this.playRoot.position).applyQuaternion(_qa));
    const eye = xr && this.renderer.xr.getCamera().cameras[0]; // sizes of points are in pixels of one eye
    const vh = xr ? (eye && eye.viewport && eye.viewport.w) || 1800 : this.renderer.domElement.height;
    this.fx.uScale.value = vh;
    this.world.update(this.t, dt, G, this.fwd, headPos, vh);
    this.audio.tick(dt);
    this.renderer.render(this.scene, this.camera);
  }
}

window.__app = new App();
