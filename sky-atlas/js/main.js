// js/main.js — SKY ATLAS: fly over real places of the world in VR (Meta Quest) or on a screen, also with no
// network once an area has been downloaded. This file wires the renderer, the world (terrain + buildings +
// sky), the flight, VR and the menu page together.
import * as THREE from 'three';
import { Frame, clamp } from './geo.js';
import { Plan, credits } from './plan.js';
import { Loader } from './tiles.js';
import { Terrain } from './terrain.js';
import { Buildings, loadBuildings, fetchBuildings } from './buildings.js';
import { Sky } from './sky.js';
import { Flight, MODES, SPEEDS } from './flight.js';
import { MODE_ORDER } from './modes.js';
import { Air } from './air.js';
import { Props } from './props.js';
import { Sound } from './audio.js';
import { XRInput, ScreenInput } from './input.js';
import { MenuPanel, WristHud, CreditBar, CaptionPanel, Vignette, Pointers, makeHand } from './vrui.js';
import { Sights } from './sights.js';
import { Guide } from './guide.js';
import { Feel } from './feel.js';
import { spotsOf, stamps, TOTAL } from './spots.js';
import { AreaStore, PRESETS } from './areas.js';
import { UI } from './ui.js';
import { OSM_CREDIT } from './sources.js';
import { Google3D, googleKey, glog } from './google3d.js';

const QUALITY = {
  low: { name: '軽い', splitK: 1.1, bDist: 2200, scale: 0.85 },
  normal: { name: 'ふつう', splitK: 1.5, bDist: 3200, scale: 1.0 },
  high: { name: 'きれい', splitK: 2.2, bDist: 4500, scale: 1.0 },
};
const SETTINGS_KEY = 'sky-atlas:settings';
const DEFAULTS = { mode: 'point', speed: 'normal', vignette: true, snap: true, radius: 25, year: 2024, hires: true, buildings: true, quality: 'normal', clouds: true, sound: true, g3d: true, marks: true };
const params = new URLSearchParams(location.search);

class App {
  constructor() {
    this.settings = { ...DEFAULTS };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch { /* defaults */ }
    if (params.get('quality') in QUALITY) this.settings.quality = params.get('quality');
    if (this.settings.mode === 'wings') this.settings.mode = 'bird'; // renamed
    if (!MODES[this.settings.mode]) this.settings.mode = 'point';
    if (MODES[params.get('mode')]) this.settings.mode = params.get('mode');
    this.store = new AreaStore();
    this.online = navigator.onLine !== false;
    this.state = 'menu'; // menu | screen | vr
    this.area = null;
    this.world = null;
    this.menuOpen = false;

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(innerWidth, innerHeight);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType('local-floor');
    document.getElementById('stage').appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc9def0);
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 400000);
    this.rig = new THREE.Group();
    this.rig.name = 'rig';
    this.rig.add(this.camera);
    this.camera.position.set(0, 1.6, 0);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.rig);
    this.sky = new Sky(this.scene);
    this.flight = new Flight(this.rig);
    this.flight.speedSetting = this.settings.speed;
    this.sound = new Sound();
    this.sound.on = this.settings.sound;
    this.loader = new Loader(8);

    // VR things
    this.xin = new XRInput();
    this.menu = new MenuPanel(this);
    this.rig.add(this.menu.mesh);
    this.hud = new WristHud();
    this.hands = { L: makeHand('L'), R: makeHand('R') };
    for (const s of ['L', 'R']) { this.hands[s].visible = false; this.rig.add(this.hands[s]); }
    this.hands.L.add(this.hud.mesh);
    this.hud.mesh.position.set(0, 0.06, 0.07);
    this.hud.mesh.rotation.x = -1.0;
    this.vignette = new Vignette();
    this.camera.add(this.vignette.mesh);
    this.pointers = new Pointers(this.rig);
    this.snapReady = true;
    this.props = new Props(this);
    // the attribution line at the lower edge of the view in VR, and the words about a place you reach
    this.creditBar = new CreditBar();
    this.caption = new CaptionPanel();
    this.rig.add(this.creditBar.mesh, this.caption.mesh);
    this.sights = new Sights(this);
    this.guide = new Guide(this);
    this.feel = new Feel(this);
    this.g3d = new Google3D({ scene: this.scene, camera: this.camera, renderer: r, onChange: (st, err) => this.onGoogle(st, err) });
    this.g3d.setQuality(this.settings.quality);

    this.sin = new ScreenInput(r.domElement);
    this.setMode(this.settings.mode);
    this.clock = new THREE.Clock();
    this.t = 0;
    this.ui = new UI(this);

    addEventListener('resize', () => this.resize());
    addEventListener('online', () => { this.online = true; this.ui.render(); });
    addEventListener('offline', () => { this.online = false; this.ui.render(); });
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.state === 'screen') this.stop();
      if (e.code === 'KeyM' && this.state === 'screen' && !e.target.closest?.('input')) this.toggleScreenMenu();
      if (e.code === 'KeyG' && !e.repeat && this.state === 'screen') { if (this.guide.on) this.guide.stop(); else this.startGuide(); }
    });
    r.setAnimationLoop((t, frame) => this.loop(frame));
  }

  saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* ignore */ } }
  setSetting(k, v) {
    if (k === 'mode') { this.settings.mode = v; this.setMode(v); }
    else if (k === 'speed') { this.flight.speedSetting = v; this.settings.speed = v; }
    else this.settings[k] = v;
    if (k === 'sound') this.sound.on = v;
    if (k === 'quality') this.g3d.setQuality(v);
    if (k === 'g3d' && v && this.state !== 'menu') this.startGoogle();
    if (k === 'quality' && this.world) {
      this.world.terrain.splitK = QUALITY[v].splitK;
      if (this.world.buildings) this.world.buildings.drawDist = QUALITY[v].bDist;
    }
    this.saveSettings();
    if (this.menu.visible) this.menu.redraw();
    this.ui.render();
  }

  // switch the way of flying (keeps where you look on a screen; seats you where you stand in VR).
  // On a screen the heading modes turn the rig (so the broom / cockpit / carpet face the way you go) and
  // the camera looks relative to it; the free modes keep the rig still and the camera looks around.
  setMode(mode) {
    const f = this.flight, was = f.M, now = MODES[mode] || MODES.point;
    if (!this.renderer.xr.isPresenting) {
      const look = (was.heading ? this.rig.rotation.y : 0) + this.sin.yaw; // where the camera looks now
      if (now.heading) { f.heading = look; this.rig.rotation.y = look; this.sin.yaw = 0; }
      else { this.rig.rotation.y = 0; this.sin.yaw = look; }
    }
    f.mode = mode;
    this.resetMode();
  }
  resetMode() {
    const f = this.flight, xr = this.renderer.xr.isPresenting;
    this.rig.updateMatrixWorld();
    const head = xr ? this.xin.head.clone() : new THREE.Vector3(0, 1.6, 0);
    f.setMode(f.mode, { xr, inp: xr ? this.xin : null, sin: this.sin, headLocal: head, headWorld: head.clone().applyMatrix4(this.rig.matrixWorld) });
    this.props.set(f.mode, head);
    if (this.menu.visible) this.menu.redraw();
  }

  resize() {
    if (this.renderer.xr.isPresenting) return;
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  // ---- the world ----
  isSaved(area) { const rec = this.store.get(area.id); return !!(rec && rec.done); }

  loadArea(areaIn) {
    const plan = new Plan(areaIn);
    const area = plan.area;
    if (this.area && this.area.id === area.id && this.world) return this.world;
    this.unloadWorld();
    const frame = new Frame(area.lat, area.lon);
    const q = QUALITY[this.settings.quality] || QUALITY.normal;
    this.loader.clear();
    const terrain = new Terrain({ scene: this.scene, frame, plan, loader: this.loader, renderer: this.renderer, splitK: q.splitK });
    const world = (this.world = { area, plan, frame, terrain, buildings: null, t0: performance.now(), spawned: false, google: false });
    this.g3d.setPlace(area.lat, area.lon);
    this.area = area;
    this.flight.limit = plan.limit;
    // the ground: the elevation data, and with Google's 3D tiles never below their surface (roofs, bridges)
    this.flight.groundAt = (x, z) => { const h = terrain.heightAt(x, z).h; return world.google ? this.g3d.groundAt(x, z, h) : h; };
    this.flight.groundAtFull = (x, z) => terrain.heightAt(x, z);
    this.flight.air = world.air = new Air(area);
    this.props.setAir(world.air, this.flight.groundAtFull);
    this.guide.on = false;
    this.sights.setArea(world);
    // OpenStreetMap buildings: always loaded, hidden while Google's 3D tiles (which have the buildings) show
    this.ensureBuildings(world);
    this.spawn();
    this.ui.render();
    return world;
  }

  ensureBuildings(world) {
    if (!world.plan.buildings || world.bStarted) return;
    world.bStarted = true;
    const area = world.area, terrain = world.terrain, q = QUALITY[this.settings.quality] || QUALITY.normal;
    (async () => {
      let data = await loadBuildings(area);
      if (!data && this.online) {
        try { await fetchBuildings(world.plan, { store: true }); data = await loadBuildings(area); } catch (e) { if (!world.google) this.toast('OpenStreetMap の建物を読み込めませんでした。無料の公開サーバーが混んでいるようです（' + (e.message || e) + '）', 7000); }
      }
      if (data && this.world === world) {
        world.buildings = new Buildings({ scene: this.scene, data, heightAt: (x, z) => terrain.heightAt(x, z), drawDist: q.bDist });
        world.buildings.group.visible = !world.google;
      }
    })();
  }

  // ---- Google's 3D tiles (online only; one root request per page load, see google3d.js) ----
  googleWanted() {
    return this.settings.g3d && this.online && !!googleKey.get() && this.g3d.state !== 'error' && this.g3d.state !== 'expired';
  }
  // called when flying starts: the first time, this opens the Google session
  startGoogle() {
    if (this.g3d.tiles) return;
    if (!this.googleWanted()) {
      glog('not starting:', !this.settings.g3d ? 'switched off in the menu' : !this.online ? 'offline' : !googleKey.get() ? 'no key saved in this browser' : `state ${this.g3d.state} (${this.g3d.error})`);
      return;
    }
    if (this.area) this.g3d.setPlace(this.area.lat, this.area.lon);
    this.g3d.start(googleKey.get());
  }
  // a new key: forget the old session (the next flight opens a new one)
  resetGoogle() {
    this.g3d.dispose();
    if (this.world) this.applyView(true);
  }
  onGoogle(st, err) {
    if (err) this.toast(err, 9000);
    else if (st === 'ok') this.toast('Google 3D の地図を表示しました');
    if ((st === 'error' || st === 'expired') && this.world) this.ensureBuildings(this.world);
    this.ui?.render();
  }
  // Google's tiles or the open-data map (they are never drawn together)
  applyView(force = false) {
    const w = this.world;
    const on = !!(this.settings.g3d && this.g3d.showing);
    if (this.g3d.tiles) this.g3d.tiles.group.visible = on;
    if (!w || (w.google === on && !force)) return;
    w.google = on;
    glog(on ? 'map: Google 3D on screen' : 'map: open-data map on screen', `(${this.mapLabel()})`);
    w.terrain.group.visible = !on;
    w.terrain.imagery = !on; // elevation only: still needed for the ground and the start height
    if (w.buildings) w.buildings.group.visible = !on;
    if (!on) this.ensureBuildings(w);
    this.ui.render();
  }

  unloadWorld() {
    if (!this.world) return;
    this.world.terrain.dispose();
    this.world.buildings?.dispose();
    this.world = null;
  }

  // put the rig at the area's start point
  spawn() {
    const w = this.world;
    if (!w) return;
    const s = w.area.start || {};
    const head = ((s.heading ?? 0) * Math.PI) / 180, back = s.back ?? 2500;
    const x = -Math.sin(head) * back, z = Math.cos(head) * back;
    const g = w.terrain.heightAt(x, z).h;
    const y = s.alt != null ? Math.max(s.alt, g + 150) : g + 900;
    this.rig.position.set(x, y, z);
    this.flight.vel.set(0, 0, 0);
    const f = this.flight;
    if (this.state === 'vr') { this.rig.rotation.y = -head; }
    else if (f.M.heading) { f.heading = -head; this.rig.rotation.y = -head; this.sin.yaw = 0; this.sin.pitch = -0.2; }
    else { this.rig.rotation.y = 0; this.sin.yaw = -head; this.sin.pitch = -0.2; }
    w.spawned = s.alt != null || w.terrain.heightAt(x, z).z >= 0;
    w.spawnAt = { x, z, head };
    this.resetMode();
  }
  respawn() { this.spawn(); this.toggleMenu(false); }

  // ---- the famous spots, the stamp book, the guided flight ----
  // a flight begins here: say where you are and what there is to see
  arrive() {
    const own = this.sights.own, n = own.length, got = own.filter((it) => it.got).length;
    this.sights.begin();
    this.sights.wait = 7;
    if (n && !this.guide.on) this.say({ title: this.area.name, sub: this.area.sub, line: got === n ? 'スタンプは、ぜんぶそろっています。' : `名所が ${n} つ。光の線が立っている所です。`, count: `${got} / ${n}` }, 6.5);
  }
  startGuide() {
    if (!this.world || !this.sights.items.length) return;
    this.toggleMenu(false);
    if (this.state === 'menu') return;
    this.spawn();
    this.guide.start();
    this.arrive();
    this.say({ title: 'ゆっくり案内', sub: this.area.name, line: `名所をひとまわりします。${this.anyKey()}を押すと、いつでも自分で飛べます。` }, 7);
  }
  // on to the next spot: its name, and which way to look. → false while other words are still up
  guideNext(it) {
    if (it.said) return true;
    if (this.t < this.sayUntil) return false;
    const w = this.way(it.az, this.lookDeg || 0)[1];
    this.say({ it, title: `つぎは ${it.spot.name}`, sub: it.spot.local, line: w === '前' ? 'このまま、まっすぐ行った先です。' : `${w}のほうです。` }, 5);
    return true;
  }
  guideEnd() { this.say({ title: '案内はここまで', line: `${this.anyKey()}を押したら、あとは好きなように飛んでください。` }, 9); this.sound.chime('soft'); }
  anyKey() { return this.state === 'vr' ? 'どれかボタン' : matchMedia('(pointer: coarse)').matches ? '右下のボタン' : 'W などのキー'; }

  onSpot(it) {
    const s = it.spot, mine = this.sights.items.filter((q) => q.spot.home === s.home), fresh = this.sights.stamp(it);
    const got = mine.filter((q) => q.got).length, all = fresh && got === mine.length;
    this.say({ it, mark: s.mark, title: s.name, sub: s.local, line: s.line, count: `${got} / ${mine.length}` }, 10);
    this.sights.wait = 6;
    this.sound.chime(fresh ? 'got' : 'soft');
    if (!fresh) return;
    this.feel.knock(0.55, 90);
    if (all) this.after = { mark: s.mark, title: 'ぜんぶそろいました！', sub: s.home, line: 'ここの名所は、ひととおりまわりました。次はどこへ行きましょう。', count: `${got} / ${mine.length}` };
  }
  say(d, sec) {
    this.saying = d;
    this.sayUntil = this.t + sec;
    if (this.state === 'vr') this.caption.say(d, sec);
    else this.ui.say(d, sec);
  }
  stampBook() {
    return { here: this.sights.own.slice(0, 12).map((it) => ({ mark: it.spot.mark, name: it.spot.name, got: it.got })), got: stamps.count(), total: TOTAL };
  }
  // which way a compass direction lies from where you look: an arrow and a word
  way(az, deg) {
    const i = ((Math.round((az * 180 / Math.PI - deg) / 45) % 8) + 8) % 8;
    return [['↑', '前'], ['↗', '右前'], ['→', '右'], ['↘', '右うしろ'], ['↓', 'うしろ'], ['↙', '左うしろ'], ['←', '左'], ['↖', '左前']][i];
  }

  // ---- play ----
  startScreen(area, guide = false) {
    if (area) this.loadArea(area);
    if (!this.world) return;
    this.state = 'screen';
    this.sin.enabled = true;
    this.startGoogle();
    this.spawn();
    this.arrive();
    this.ui.showSheet(false);
    if (guide) this.startGuide();
  }

  stop() {
    if (this.renderer.xr.isPresenting) { this.exitVR(); return; }
    this.state = 'menu';
    this.guide.stop();
    this.ui.say(null);
    this.sin.enabled = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.ui.showSheet(true);
  }
  toggleScreenMenu() { this.stop(); }

  async startVR(area, guide = false) {
    if (!navigator.xr) return;
    let session;
    try {
      session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    } catch (e) {
      this.toast('VR を始められませんでした：' + (e.message || e));
      return;
    }
    const q = QUALITY[this.settings.quality] || QUALITY.normal;
    this.renderer.xr.setFramebufferScaleFactor(q.scale);
    this.renderer.xr.setFoveation(0.5);
    await this.renderer.xr.setSession(session);
    Google3D.setXRSession(session);
    this.state = 'vr';
    this.sin.enabled = false;
    if (area) this.loadArea(area);
    else if (!this.world) this.loadArea(this.defaultArea());
    this.startGoogle();
    this.camera.position.set(0, 0, 0);
    this.camera.rotation.set(0, 0, 0);
    this.spawn();
    this.arrive();
    this.toggleMenu(false);
    this.creditBar.follow.reset();
    if (guide) this.startGuide();
    for (const s of ['L', 'R']) this.hands[s].visible = true;
    session.addEventListener('end', () => {
      Google3D.setXRSession(null);
      this.state = 'menu';
      this.guide.stop();
      for (const s of ['L', 'R']) this.hands[s].visible = false;
      this.creditBar.show(false);
      this.caption.show(false);
      this.toggleMenu(false);
      this.pointers.set('L', false); this.pointers.set('R', false);
      this.vignette.update(1, 0, false);
      this.camera.position.set(0, 1.6, 0);
      this.rig.rotation.y = 0;
      this.ui.showSheet(true);
      this.resize();
    });
    session.addEventListener('visibilitychange', () => { if (session.visibilityState !== 'visible') this.toggleMenu(true); });
    this.ui.showSheet(false);
  }
  exitVR() { this.renderer.xr.getSession()?.end(); }

  defaultArea() {
    const saved = this.store.list.find((a) => a.done);
    if (saved) return saved;
    return this.ui.areaFromPreset(PRESETS[0]);
  }

  // VR menu: places you can go. cat: all | saved | city | sight | nature
  areaChoices(cat = 'all') {
    const out = [], used = new Set();
    for (const p of PRESETS) {
      const saved = this.ui.savedFor(p);
      const done = saved && saved.done;
      if (done) used.add(saved.id);
      if (cat !== 'all' && cat !== 'saved' && p.cat !== cat) continue;
      const own = spotsOf(p.name), got = stamps.count(own), sub = got ? `${p.sub}・スタンプ ${got} / ${own.length}` : p.sub;
      if (done) out.push({ id: saved.id, name: saved.name, sub, offline: true, key: saved });
      else if (this.online && cat !== 'saved') { const a = this.ui.areaFromPreset(p); out.push({ id: a.id, name: a.name, sub, offline: false, key: a }); }
    }
    if (cat === 'all' || cat === 'saved') {
      for (const rec of this.store.list) if (rec.done && !used.has(rec.id)) out.push({ id: rec.id, name: rec.name, sub: rec.sub || `${rec.r} km`, offline: true, key: rec });
    }
    out.sort((a, b) => b.offline - a.offline);
    return cat === 'saved' ? out.filter((o) => o.offline) : out;
  }
  get currentId() { return this.area && this.area.id; }
  flyTo(area) {
    this.loadArea(area);
    this.spawn();
    this.toggleMenu(false);
    this.arrive();
  }

  toggleMenu(on = !this.menuOpen) {
    this.menuOpen = on && this.state === 'vr';
    if (this.menuOpen) {
      this.guide.stop();
      this.caption.show(false);
      // in front of your face, level
      const h = this.xin.head, q = this.xin.headQuat;
      const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
      f.y = 0;
      if (f.lengthSq() < 1e-4) f.set(0, 0, -1);
      f.normalize();
      this.menu.mesh.position.copy(h).addScaledVector(f, 1.25);
      this.menu.mesh.position.y = h.y - 0.12;
      this.menu.mesh.lookAt(new THREE.Vector3(h.x, h.y - 0.12, h.z).applyMatrix4(this.rig.matrixWorld));
    }
    this.menu.show(this.menuOpen);
  }

  // which map is on screen, and why it isn't Google's
  mapLabel() {
    return '地図：' + this.g3d.label({ on: this.settings.g3d, online: this.online, key: !!googleKey.get() });
  }

  creditsShort() {
    if (!this.world) return '';
    if (this.world.google) return this.g3d.credit();
    const p = this.world.plan;
    const parts = ['Sentinel-2 cloudless by EOX', 'Terrain Tiles (AWS)'];
    if (p.aerial) parts.splice(1, 0, p.aerial.id === 'gsi' ? '国土地理院' : p.aerial.name);
    if (p.buildings) parts.push('© OpenStreetMap contributors');
    return parts.join(' · ');
  }
  credits() {
    if (!this.world) return [];
    if (this.world.google) return [this.g3d.credit() || 'Google Maps', '高さの判定：Terrain Tiles（AWS Open Data）'];
    const c = credits(this.world.plan);
    if (this.world.plan.buildings) c.push(OSM_CREDIT);
    return c;
  }

  toast(msg, ms = 4000) {
    this.ui.toast(msg, ms);
    this.toastMsg = msg;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toastMsg = ''; }, ms);
  }

  // ---- the frame ----
  loop(frame) {
    const dt = Math.min(0.1, this.clock.getDelta());
    this.t += dt;
    const w = this.world;
    const xr = this.renderer.xr.isPresenting;
    const camWorld = new THREE.Vector3();
    if (xr && frame) {
      this.xin.read(frame, this.renderer.xr.getReferenceSpace(), dt);
      this.rig.updateMatrixWorld();
      const headWorld = this.xin.head.clone().applyMatrix4(this.rig.matrixWorld);
      if (this.xin.was('*', 5)) this.toggleMenu();
      // hands
      for (const s of ['L', 'R']) {
        const h = this.xin.hands[s], m = this.hands[s];
        m.visible = h.on;
        if (h.on) { m.position.copy(h.pos); m.quaternion.copy(h.quat); }
      }
      if (this.menuOpen) {
        this.flight.coast(dt, 3);
        this.flight.move(dt);
        this.pickMenu();
      } else {
        this.pointers.set('L', false); this.pointers.set('R', false);
        // right stick: snap (or smooth) turn — except in the glider, where it is the control stick
        const guided = this.guide.on;
        const sx = this.flight.mode === 'glider' && !guided ? 0 : this.xin.hands.R.stick[0];
        if (this.settings.snap) {
          if (Math.abs(sx) > 0.7 && this.snapReady) { this.flight.turn(-Math.sign(sx) * Math.PI / 6, headWorld); this.snapReady = false; }
          if (Math.abs(sx) < 0.3) this.snapReady = true;
        } else if (sx) {
          this.flight.turn(-sx * dt * 1.4, headWorld);
          this.flight.yawRate = Math.max(this.flight.yawRate, Math.abs(sx) * 1.4);
        }
        // a guided flight: any button gives the controls back (turning with the stick is fine)
        if (guided && this.guide.t > 0.4 && this.xin.pressed.length) this.guide.stop();
        if (w && w.terrain.started) {
          if (this.guide.on) { this.flight.yawRate = this.flight.accel = 0; this.guide.update(dt); }
          else this.flight.update(dt, { xr: true, inp: this.xin, headLocal: this.xin.head, headWorld });
        }
      }
      this.rig.updateMatrixWorld();
      camWorld.copy(this.xin.head).applyMatrix4(this.rig.matrixWorld);
      const motion = Math.abs(this.flight.yawRate) * 0.9 + Math.min(1, this.flight.accel / 60) + Math.min(0.4, this.flight.speed / 600);
      this.vignette.update(dt, motion, this.settings.vignette && !this.menuOpen);
    } else {
      if (this.state === 'screen' && w) {
        const f = this.flight;
        if (this.guide.on && this.guide.t > 0.4 && this.sin.busy()) this.guide.stop();
        if (this.guide.on) {
          this.sin.yaw += this.sin.axis(['ArrowRight'], ['ArrowLeft']) * dt * 1.2;
          if (w.terrain.started) this.guide.update(dt);
          this.guide.face(dt, this.sin, this.rig.rotation.y, this.camera.getWorldPosition(camWorld));
        } else {
          if (w.terrain.started) f.update(dt, { xr: false, sin: this.sin, headLocal: this.camera.position });
          this.rig.rotation.y = f.M.heading ? f.heading : 0;
        }
        this.camera.rotation.set(this.sin.pitch, this.sin.yaw, 0);
      } else if (w) this.attract(dt);
      this.camera.updateMatrixWorld();
      this.camera.getWorldPosition(camWorld);
    }
    if (w) {
      // once the coarse elevation is in, lift a spawn that guessed its height
      if (!w.spawned && w.terrain.heightAt(w.spawnAt.x, w.spawnAt.z).z >= 0) this.spawn();
      w.terrain.update(camWorld, xr ? 3 : 6);
      w.buildings?.update(camWorld);
    }
    if (this.settings.g3d) this.g3d.update(dt, w ? camWorld : null, (x, z) => (w ? w.terrain.heightAt(x, z) : { h: 0, z: -1 }));
    this.applyView();
    if (w) {
      const came = this.sights.update(dt, camWorld, { active: this.state !== 'menu', marks: this.settings.marks, xr, still: this.menuOpen, reach: this.guide.on ? 1.3 : 1 });
      if (came) this.onSpot(came);
    }
    if (xr) {
      this.creditBar.follow.update(dt, this.xin.head, this.xin.headQuat);
      this.caption.update(dt, this.xin.head, this.xin.headQuat);
    }
    if (this.after && this.t > this.sayUntil && this.state !== 'menu') { this.say(this.after, 8); this.after = null; this.sound.chime('all'); }
    this.sky.update(camWorld, dt, this.settings.clouds);
    // the mode's props (broom, basket, cockpit…) and sound
    const f = this.flight;
    this.props.setActive(this.state !== 'menu');
    if (this.state !== 'menu') this.props.update(dt, f, xr ? this.xin : null, xr ? this.xin.head : this.camera.position, xr);
    this.sound.update(dt, {
      speed: this.state === 'menu' ? 0 : f.speed,
      fire: this.state === 'menu' || this.guide.on ? 0 : f.mode === 'balloon' ? f.st.burner || 0 : f.mode === 'jetpack' ? f.st.thr || 0 : f.mode === 'glider' ? f.st.motor || 0 : 0,
      fireTone: f.mode === 'jetpack' ? 'jet' : f.mode === 'glider' ? 'motor' : 'burner',
      vario: f.mode === 'glider' && this.state !== 'menu' && !this.guide.on,
      climb: f.st.vy || 0,
    });
    this.feel.update(dt, f, xr ? this.xin : null, this.state !== 'menu' && !this.menuOpen && !this.guide.on);
    this.updateHud(camWorld);
    this.renderer.render(this.scene, this.camera);
    if (!this.firstFrame) { this.firstFrame = true; document.getElementById('loading').classList.add('hidden'); }
  }

  // the menu page's background: a slow circle around the area
  attract(dt) {
    const w = this.world;
    const a = this.t * 0.03;
    const R0 = 3500;
    const g = w.terrain.heightAt(0, 0).h;
    const x = Math.sin(a) * R0, z = Math.cos(a) * R0;
    const gy = w.terrain.heightAt(x, z).h;
    this.rig.position.set(x, Math.max(g, gy) + 900, z);
    this.rig.rotation.y = 0;
    this.sin.yaw = a + Math.PI * 0.15;
    this.sin.pitch = -0.25;
    this.camera.rotation.set(this.sin.pitch, this.sin.yaw, 0);
  }

  pickMenu() {
    let best = null;
    for (const s of ['L', 'R']) {
      const h = this.xin.hands[s];
      if (!h.on) { this.pointers.set(s, false); continue; }
      const o = h.ray.o.clone().applyMatrix4(this.rig.matrixWorld);
      const d = h.ray.d.clone().transformDirection(this.rig.matrixWorld);
      const hit = this.menu.pick(o, d);
      const local = hit ? this.rig.worldToLocal(hit.point.clone()) : null;
      this.pointers.set(s, true, h.ray.o, h.ray.d, hit ? hit.distance : 1.0, local);
      if (hit && hit.button && (!best || hit.distance < best.hit.distance)) best = { s, hit };
      if (hit && this.xin.was(s, 0) && hit.button) { this.sound.tick(1100, 0.05); this.xin.buzz(s, 0.5, 30); hit.button.onClick?.(); if (this.menu.visible) this.menu.redraw(); }
    }
    if (this.menu.setHover(best ? best.hit.button.id : null)) { this.sound.tick(); this.xin.buzz(best.s, 0.15, 14); }
  }

  updateHud(cam) {
    if (!this.world) return;
    // a few times a second is enough (redrawing the wrist panel costs a texture upload)
    if (this.t - (this.hudT || 0) < 0.2) return;
    this.hudT = this.t;
    const f = this.flight;
    const deg = ((-(this.rig.rotation.y + (this.state === 'vr' ? new THREE.Euler().setFromQuaternion(this.xin.headQuat, 'YXZ').y : this.sin.yaw)) * 180) / Math.PI % 360 + 360) % 360;
    this.lookDeg = deg;
    const dirs = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
    if (f.msg) { this.flash = f.msg; this.flashT = this.t + 2.5; f.msg = ''; }
    const flash = this.flashT > this.t ? this.flash : '';
    const msg = this.toastMsg || flash || (f.edge ? 'このエリアの端です' : this.world.terrain.started ? '' : '地図を読み込み中…');
    const d = {
      name: this.world.area.name,
      dir: dirs[Math.round(deg / 45) % 8],
      kmh: Math.round(f.speed * 3.6),
      alt: Math.round(cam.y),
      agl: Math.round(Math.max(0, cam.y - f.ground)),
      msg,
      mode: this.guide.on ? 'ゆっくり案内' : f.M.name,
      info: this.guide.on ? '' : f.info,
      next: '',
    };
    // the next place to see, and which way it lies
    const next = this.guide.on ? this.guide.spot : this.sights.next();
    if (next && next.g != null) {
      const [arrow] = this.way(next.az, deg);
      d.next = `${arrow} ${next.spot.name}　${next.hd < 1000 ? `${Math.max(10, Math.round(next.hd / 10) * 10)} m` : `${(next.hd / 1000).toFixed(1)} km`}`;
    }
    const it = this.saying && this.saying.it;
    if (it) {
      const w = this.way(it.az, deg), t = w[1] === '前' ? '' : w.join(' ');
      if (this.state === 'vr') this.caption.setWay(t); else this.ui.sayWay(t);
    }
    if (this.state === 'vr') this.hud.set(d);
    else if (this.state === 'screen') this.ui.hud(d, this.world.terrain.stats);
    // the data credit (Google's changes with the tiles on screen)
    const credit = this.creditsShort(), label = this.mapLabel();
    this.ui.credit(credit, label);
    const bar = this.state === 'vr';
    if (bar !== this.creditBar.visible) this.creditBar.show(bar);
    // which map is showing: said for a while when it changes, and whenever the menu is open; the credit always
    const kind = label.replace(/[\d ]+秒.*/, '');
    if (kind !== this.labelKind) { this.labelKind = kind; this.labelT = this.t + 12; }
    if (bar) this.creditBar.set(credit, this.menuOpen || this.t < this.labelT ? label : '');
  }
}

const app = new App();
window.__app = app;

// offline: the published build registers a service worker that caches the whole game
if ('serviceWorker' in navigator && window.SA_BUILD && !params.has('nosw')) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const ready = () => app.ui.swState('ok');
    if (reg.active) ready();
    navigator.serviceWorker.ready.then(ready);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) app.ui.swState('update', () => { nw.postMessage('SKIP_WAITING'); });
      });
    });
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading && app.ui.wantReload) { reloading = true; location.reload(); } });
  }).catch(() => app.ui.swState('none'));
} else app.ui.swState(window.SA_BUILD ? 'none' : 'dev');

export { QUALITY, MODES, SPEEDS };
