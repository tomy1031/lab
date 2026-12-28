// js/realms/lightspeed.js — Realm 01: 光の速さ。自分で走り、自分の手で押して、時間と長さが変わるのを確かめる
//   ① 光を追いかける     : 光が秒速2mの街を走る。どれだけ速く走っても、前へ出した光は同じ速さで離れていく
//   ② 手で押す光時計     : 箱を手で横に押す。光の進む速さは同じなので、斜めに走る分だけカチカチが遅れる
//   ③ 25光年、走って帰る : 往復して戻ると、友だちだけが50年としをとっている（1秒＝1年、2m＝1光年）
// The street is drawn with the exact transform of what a runner sees; the clocks and ages follow js/physics.js.
import * as THREE from 'three';
import { Label, Panel, placePanel, Grabber, Dots, bakeModels, groundGeometry, boostUniforms, boostMaterial, text, clamp, smoothstep } from '../kit.js';
import { gammaOf, relativeSpeed, dopplerOf, runStep, tickRate } from '../physics.js';

const SUBS = [
  { id: 'chase', tab: '① 光を追いかける' },
  { id: 'clock', tab: '② 手で押す光時計' },
  { id: 'trip', tab: '③ 25光年、走って帰る' },
];
const M = 2;           // metres in the scene for one light-second (or light-year)
const ROAD = 25;       // length of the road
const TOP = 2.65;      // hardest push (rapidity) = 0.99 c
const BALL = 0.6;      // the ball is thrown at 0.6 c, seen from the street
const LC = 0.55;       // light speed inside the light clock, m/s
const GAP = 0.3;       // distance between its mirrors, m
const HOME = 1.9;      // the trip ends here, just in front of the friend

const FX = -0.95, FZ = -1.4; // where the friend waits
const AGE = 9.9;            // the friend's age at the start (you see 8: light needs a moment to reach you)

export class LightspeedRealm {
  constructor(app) {
    this.app = app;
    this.id = 'lightspeed';
    this.shortLabel = '01 光の速さ';
    this.title = '01 // 光の速さと時間';
    this.group = new THREE.Group();
    this.ownsMove = true; // W / S run instead of moving the camera
    this.grab = new Grabber(app);
    this.u = boostUniforms();

    this.subIdx = 0;
    this.eta = 0;          // rapidity, + = towards the lighthouse
    this.cruise = null;    // speed held by the slider or the stick; null = running by arm swings
    this.guess = null;
    this.st = { T: 0, s: 0, tau: 0 };

    this._buildStreet();
    this._buildChase();
    this._buildClock();
    this._buildTrip();
    this.setSub(0, false);
  }

  get beta() { return Math.tanh(this.eta); }
  get dockSide() { return this.sub === 'clock' && 'far'; }
  get sub() { return SUBS[this.subIdx].id; }

  // ---- the street (used by ① and ③) ----
  _buildStreet() {
    const a = this.app.assets;
    this.street = new THREE.Group();
    this.group.add(this.street);
    const list = [];
    for (let i = 0; i < 5; i++) {
      const z = -i * 10 - 3, k = i % 2 ? 1 : -1;
      list.push(['house', k * 6.2, z - 2, 0.62, k * -Math.PI / 2], ['apple_tree', -k * 4.3, z - 1, 0.85, i], ['apple_tree', k * 4.6, z - 6.6, 0.7, i * 2]);
      list.push(['lamp', -2.2, z, 0.85, 0], ['lamp', 2.2, z - 5, 0.85, Math.PI]);
      if (i % 2) list.push(['bench', -k * 3.1, z - 5, 0.62, k * Math.PI / 2]);
    }
    list.push(['windmill', -9, -38, 0.6, 0.6]);
    const geo = bakeModels(a, list, 1.3);
    const road = groundGeometry(24, 0, -ROAD * M, 0.8);
    const mat = (this.boostMat = boostMaterial(this.u)), roadMat = boostMaterial(this.u, { road: true });
    this.tiles = [-1, 0, 1].map((k) => {
      const t = new THREE.Group();
      const g1 = new THREE.Mesh(geo, mat), g2 = new THREE.Mesh(road, roadMat);
      g1.frustumCulled = g2.frustumCulled = false;
      t.add(g1, g2);
      t.position.z = -k * ROAD * M;
      t.userData.k = k;
      this.street.add(t);
      return t;
    });
    this.streetTris = geo.attributes.position.count / 3 + road.index.count / 3;

    this.board = new Panel(760, 420, 0.86, (c, W, H) => this._drawBoard(c, W, H), 15);
    this.group.add(this.board.mesh);
  }

  // ---- ① your ruler, the flash and the ball. They belong to the runner, so they are drawn in the runner's own space ----
  _buildChase() {
    this.chase = new THREE.Group();
    this.group.add(this.chase);
    const N = 7;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, N * M), new THREE.MeshBasicMaterial({ color: '#0f172a', fog: false }));
    bar.position.set(0, 0, (-N * M) / 2);
    this.ruler = new THREE.Group();
    this.ruler.position.set(0.62, 1.02, -0.7);
    this.ruler.add(bar);
    for (let i = 0; i <= N; i++) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.03), new THREE.MeshBasicMaterial({ color: '#0f172a', fog: false }));
      tick.position.set(0, 0.002, -i * M);
      this.ruler.add(tick);
      if (i) this.ruler.add(new Label(`${i * M}m`, { cm: 7 + i * 2.2 }).at(0.34 + i * 0.05, 0.04, -i * M).mesh);
    }
    this.ruler.add(new Label('あなたと一緒に動くものさし', { cm: 4.4 }).at(0.34, 0.1, -0.2).mesh);
    this.chase.add(this.ruler);
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshBasicMaterial({ color: '#fde047', toneMapped: false, fog: false }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 14), new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.35, depthWrite: false, fog: false }));
    this.flash.add(halo);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.4, fog: false }));
    this.lapDots = new Dots(80, 0.022, '#eab308');
    this.ruler.add(this.flash, this.ball, this.lapDots.mesh);
    this.flash.visible = this.ball.visible = false;
    this.shot = null;
  }

  // ---- ② the light clock ----
  _buildClock() {
    const a = this.app.assets;
    this.clock = new THREE.Group();
    this.clock.position.set(0, 0, -0.82);
    this.group.add(this.clock);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.03, 0.16), new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.5 }));
    rail.position.y = 0.93;
    const legs = [-1.1, 1.1].map((x) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.93, 0.1), rail.material); l.position.set(x, 0.465, 0); return l; });
    this.clock.add(rail, ...legs);

    const make = (y, color, z) => {
      const g = new THREE.Group();
      g.position.set(0, y, z);
      const mat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.3 });
      for (const k of [0, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.12), mat); m.position.y = k * (GAP + 0.05) - 0.025; g.add(m); }
      const ph = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
      g.add(ph);
      this.clock.add(g);
      const dots = new Dots(170, 0.0075, color, { seg: 6 });
      this.clock.add(dots.mesh);
      const lab = new Label('', { cm: 4.2, color });
      this.clock.add(lab.mesh);
      return { g, ph, dots, lab, y, z, phase: 0, up: 1, ticks: 0, path: 0, laid: 0, x: 0 };
    };
    this.A = make(1.42, '#0284c7', -0.12); // the one that stays
    this.B = make(1.0, '#dc2626', 0);      // the one you push
    this.handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.1, 6, 14).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 }));
    this.handle.position.set(0, 0.965, 0.1);
    this.clock.add(this.handle);
    this.want = 0; this.vx = 0; this.auto = 0; this.autoDir = 1; this.inside = false;
    this.handleItem = this.grab.add({ obj: this.handle, r: 0.09, on: () => this.sub === 'clock', move: (p) => { this.want = clamp(p.x, -1.2, 1.2); this.auto = 0; } });

    // what slides past when your eyes ride inside the box: the ground outside
    this.outside = new THREE.Group();
    const strip = new THREE.Mesh(new THREE.BoxGeometry(9, 0.02, 1.6), new THREE.MeshStandardMaterial({ color: '#a3c585' }));
    strip.position.set(0, -0.01, -1.6);
    this.outside.add(strip);
    for (let i = -2; i <= 2; i++) { const t = a.spawn(i % 2 ? 'lamp' : 'apple_tree'); t.scale.setScalar(0.42); t.position.set(i * 1.5, 0, -1.7); this.outside.add(t); }
    this.clock.add(this.outside);
    this.cabin = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.1, 2.3, 2.4)), new THREE.LineBasicMaterial({ color: '#dc2626' }));
    this.cabin.position.set(0, 1.15, 0.5);
    this.clock.add(this.cabin);

    this.tally = new Panel(820, 380, 0.92, (c, W, H) => this._drawTally(c, W, H), 12);
    this.tally.mesh.position.set(0, 2.12, -0.3);
    this.clock.add(this.tally.mesh);
  }

  // ---- ③ the friend, the boards that show the street's years, both ends of the road ----
  _buildTrip() {
    const a = this.app.assets;
    this.trip = new THREE.Group(); // moves with the street
    this.street.add(this.trip);
    const ends = bakeModels(a, [['lighthouse', 0, -57, 0.75, 0], ['clock_tower', 3.6, 5.5, 0.5, Math.PI], ['bench', -2.9, -2.1, 0.62, Math.PI / 2]], 1.3);
    const endMesh = new THREE.Mesh(ends, this.boostMat);
    endMesh.frustumCulled = false;
    this.trip.add(endMesh);
    const person = (key, s) => {
      const p = a.spawn(key);
      p.traverse((o) => { if (o.isMesh) { o.material = this.boostMat; o.frustumCulled = false; } });
      p.scale.setScalar(s);
      p.position.set(FX, 0, FZ);
      this.trip.add(p);
      return p;
    };
    this.friend = { child: person('child', 1.05), adult: person('adult', 1), elder: person('elder', 1) };
    this.tree = new THREE.Mesh(bakeModels(a, [['apple_tree', 0, 0, 1, 0]], 0.8), this.boostMat);
    this.tree.frustumCulled = false;
    this.tree.position.set(-3.4, 0, -4.2);
    this.trip.add(this.tree);
    this.friendLab = new Label('友だち 8才', { cm: 7 });
    this.group.add(this.friendLab.mesh);

    this.boards = [];
    for (let ly = 5; ly <= ROAD; ly += 5) {
      const canvas = document.createElement('canvas');
      canvas.width = 384; canvas.height = 208;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.81, 6, 4), boostMaterial(this.u, { basic: true, map: tex }));
      m.frustumCulled = false;
      m.position.set(ly === ROAD ? 0 : 2.5, ly === ROAD ? 3.1 : 1.75, -ly * M);
      this.trip.add(m);
      this.boards.push({ ly, ctx: canvas.getContext('2d'), tex, m, shown: null });
    }
    this.graph = [];
  }

  setSub(idx, sound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = this.sub, road = id !== 'clock';
    this.app.faceFront();
    this.street.visible = this.board.mesh.visible = road;
    this.chase.visible = id === 'chase';
    this.clock.visible = id === 'clock';
    this.trip.visible = this.friendLab.mesh.visible = id === 'trip';
    this.app.env.state.floorVisible = !road;
    this.reset();
    if (sound) this.app.audio.chime(500 + this.subIdx * 90, true);
  }

  reset() {
    this.eta = 0; this.cruise = null; this.st = { T: 0, s: 0, tau: 0 };
    this.shot = null; this.guess = null; this.moved = false; this.far = 0;
    this.phase = 'out'; this.graph.length = 0; this.heard = 0; this.turned = false;
    this.flash.visible = this.ball.visible = false; this.lapDots.clear();
    for (const c of [this.A, this.B]) { c.phase = 0; c.up = 1; c.ticks = 0; c.path = 0; c.laid = 0; c.x = 0; c.dots.clear(); }
    this.want = this.vx = this.auto = 0; this.inside = false; this.pushed = false;
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 110, cutoff: 260, shimmer: 0 });
    this.setSub(this.subIdx, false);
  }

  exit() {
    this.app.env.state.darkTarget = 0; this.app.env.state.doppler = 0; this.app.env.state.floorVisible = true;
    this.app.audio.wind?.(0);
  }

  setSlider(v) {
    v = clamp(v, 0, 1);
    if (this.sub === 'clock') { this.auto = v < 0.02 ? 0 : v * 0.96; return; }
    this.cruise = v * TOP;
  }

  onAction(id) {
    if (id.startsWith('sub:')) { const i = SUBS.findIndex((s) => s.id === id.slice(4)); if (i >= 0) this.setSub(i); return; }
    if (id === 'act:next') this.setSub(this.subIdx + 1);
    else if (id === 'act:guessA' || id === 'act:guessB') { this.guess = id.slice(-1); if (Math.abs(this.beta) < 0.6) this.cruise = Math.atanh(0.9); this.app.audio.click(700); }
    else if (id === 'act:fire') this.fire();
    else if (id === 'act:run') { this.cruise = this.cruise ? 0 : Math.atanh(this.sub === 'trip' ? 0.98 : 0.9); this.app.audio.click(620); }
    else if (id === 'act:turn') { this.app.turnAround(); this.app.audio.click(520); }
    else if (id === 'act:again') { this.reset(); if (this._facing() < 0) this.app.turnAround(); this.app.audio.chime(500, true); }
    else if (id === 'act:inside') { this.inside = !this.inside; for (const c of [this.A, this.B]) { c.dots.clear(); c.ticks = 0; c.path = 0; } if (!this.auto) this.auto = 0.8; this.app.audio.chime(this.inside ? 740 : 480, true); }
    else if (id === 'act:auto') { this.auto = this.auto ? 0 : 0.8; }
  }

  fire() {
    this.shot = { s0: this.st.s, T0: this.st.T, tau0: this.st.tau, b: this.beta, lap: 0 };
    this.lapDots.clear();
    this.flash.visible = this.ball.visible = true;
    this.app.audio.photonLaunch(1.4);
  }

  // +1 when you look towards the lighthouse, -1 when you look home
  _facing() {
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.app.input.headQuat);
    const d = new THREE.Vector3(0, 0, -1).transformDirection(this.group.matrixWorld);
    const c = f.x * d.x + f.z * d.z;
    if (Math.abs(c) > 0.25) this._face = c > 0 ? 1 : -1;
    return this._face || 1;
  }

  getUIState() {
    const id = this.sub, b = Math.abs(this.beta);
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));
    const speed = { label: '走る速さ', value: clamp((this.cruise ?? Math.abs(this.eta)) / TOP, 0, 1), readout: `光の ${Math.round(b * 100)}%` };
    const vr = this.app.xrActive;
    const how = vr ? '両腕を振って走る（スティック前でもよい）' : 'つまみを右へ、または W キーで走る';

    if (id === 'chase') {
      const asked = this.guess !== null, shot = this.shot && this.st.tau - this.shot.tau0 > 1.4;
      return {
        task: !asked ? '走りながら前へ光を出すと、光はどう離れていく？ 先に予想する' : !this.shot ? (b < 0.5 ? how : '光とボールを、前へ投げる') : 'もっと速く走って、もう一度投げてくらべる',
        headline: !asked
          ? 'この街の光は、秒速2mでしか進めません。あなたは光の90%の速さで走れます。'
          : !shot
            ? '黄色が光、緑がボールです。右のものさしで、どちらがどう離れるか見てください。'
            : (this.guess === 'B' ? '予想どおり。' : '予想とちがいました。') + 'ボールには追いつけます。光は、どんなに速く走っても、あなたから秒速2mで離れていきます。',
        detail: { mark: 'sci', text: '光の速さは、測る人が動いていても変わりません（本物は秒速約30万km）。\nボールの速さは (u−v)÷(1−uv/c²) で変わりますが、光を入れると答えはいつも c です。\n街の人から見ると、光はあなたのすぐ前をじわじわ進んでいるだけ。どちらも正しいので、「1秒」や「1m」のほうが人によってちがうことになります。それが ② と ③ です。' },
        subTabs, slider: speed,
        actions: !asked
          ? [{ id: 'act:guessA', label: '追いかける分、ゆっくり離れる', hot: true }, { id: 'act:guessB', label: '止まっている時と同じ速さ', hot: true }]
          : [{ id: 'act:run', label: this.cruise ? '止まる' : '光の90%で走る', active: !!this.cruise }, { id: 'act:fire', label: '光とボールを投げる', hot: true }, { id: 'act:next', label: '次へ：なぜ？ 光時計 ▶' }],
      };
    }

    if (id === 'clock') {
      const v = Math.abs(this.vx) / LC, r = tickRate(v, 1);
      return {
        task: this.inside ? '箱の中の目で、外を通りすぎる青い時計を見る' : vr ? 'オレンジの取っ手をにぎり、箱を横へ押す' : 'オレンジの取っ手を横へドラッグする（つまみなら自動）',
        headline: this.inside
          ? '箱の中では、赤い時計はふつうです。遅れて見えるのは外の青い時計のほう。遅れるのは、いつも「動いて見える相手」です。'
          : this.pushed
            ? `光の点は、どちらも同じ間かくで並びます。光は速くなれないので、斜めに走った分だけ「カチ」が遅れます。いま ${r.toFixed(2)} 倍。`
            : '光が鏡のあいだを往復して「カチ」と鳴る時計が2つ。赤いほうを、手で横に動かしてみてください。',
        detail: { mark: 'sci', text: '光が横に v で運ばれると、上下に使える速さは √(c²−v²) しか残りません。だから時計は √(1−v²/c²) 倍に遅れます。\nこれは光時計だけの話ではなく、心臓も電子も、箱の中のすべてが同じ割合で遅れます。\n飛行機に原子時計をのせた実験（1971年）や、GPS衛星（速さの分で1日に約7マイクロ秒の遅れ）で確かめられています。\nこの場面の光は秒速55cmです。' },
        subTabs, slider: { label: '自動で動かす', value: this.auto / 0.96, readout: `光の ${Math.round(v * 100)}%` },
        actions: [
          { id: 'act:inside', label: this.inside ? '目を箱の外へ戻す' : '目を箱の中へ移す', hot: true, active: this.inside },
          { id: 'act:auto', label: this.auto ? '自動を止める' : '自動で動かす', active: !!this.auto },
          { id: 'act:next', label: '次へ：25光年を走る ▶' },
        ],
      };
    }

    const st = this.st, home = this.phase === 'home', far = this.phase === 'back' && !this.turned;
    return {
      task: home ? '友だちを見る。もう一度なら、速さを変えて走ってみる' : far ? (vr ? 'うしろを向いて、走って帰る' : '「うしろを向く」を押して、走って帰る') : this.phase === 'back' ? '友だちの所まで走る' : `灯台まで走る：${how}`,
      headline: home
        ? `あなたは ${st.tau.toFixed(1)}年、街は ${st.T.toFixed(1)}年。同じ道を帰ってきたのに、友だちは ${Math.floor(this.seenAge)}才です。`
        : far
          ? `着きました。あなたの時計では ${st.tau.toFixed(1)}年。25光年の道が、${ROAD / 5}光年ほどに縮んでいたからです。`
          : this.phase === 'back'
            ? '帰り道は、友だちの時間が早送りで見えます。年をとるのが見えるのは、ほとんど帰りです。'
            : b > 0.5
              ? '前の灯台が遠のいて見えるのは、光に向かって走っているから。うしろの友だちは、ほとんど止まって見えます。'
              : '1秒を1年、2mを1光年に見立てた道です。遠くの看板ほど昔の時刻なのは、光が届くまでに時間がかかるからです。',
      detail: { mark: 'sci', text: `光の98%で25光年を往復すると、街では約51年、走った人には約10年（51 ÷ 5.03）です。\n走る人のものさしでは、道のほうが 25 → 5光年 に縮みます。時計が遅れるのと道が縮むのは、同じことを別の側から言ったものです。\n友だちと対等でないのは、あなただけが途中で向きを変えたからです。\n景色のゆがみは計算どおり、色の変化は目安です。明るさの変化は見やすいように弱めています。` },
      subTabs, slider: speed,
      actions: home
        ? [{ id: 'act:again', label: 'はじめから走る', hot: true }, { id: 'act:next', label: '最初へ：光を追いかける ▶' }]
        : [{ id: 'act:run', label: this.cruise ? '止まる' : '光の98%で走る', hot: !far, active: !!this.cruise }, { id: 'act:turn', label: 'うしろを向く', hot: far }, { id: 'act:again', label: 'はじめから' }],
    };
  }

  update(dt, t, input) {
    this.grab.update(dt, t, input);
    if (this.sub === 'clock') return this._updateClock(dt, t, input);
    this._run(dt, input);
    if (this.sub === 'chase') this._updateChase(dt); else this._updateTrip(dt, input);
    const face = this.sub === 'trip' ? this._facing() : 1;
    placePanel(this.app, this.board.mesh, this.sub === 'trip' ? face : -1, face);
    this.board.update(dt);
    const b = this.beta;
    this.u.uBeta.value = b;
    this.u.uEye.value.copy(input.head);
    this.u.uDir.value.set(0, 0, -1).transformDirection(this.group.matrixWorld);
    const e = this.app.env.state;
    e.doppler = b;
    e.dopplerDir.copy(this.u.uDir.value);
    this.app.audio.wind?.(Math.abs(b));
  }

  // pushes add rapidity; speed is tanh of it, so it creeps up to c and never gets there
  _run(dt, input) {
    const trip = this.sub === 'trip', face = trip ? this._facing() : 1;
    let mag = Math.abs(this.eta);
    let swing = 0;
    for (const h of [input.L, input.R]) if (h.valid && !this.app.lastHudHit) swing += Math.max(0, Math.min(3, Math.hypot(h.vel.y, h.vel.z)) - 0.45);
    const stick = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    const key = (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0) - (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0);
    const drive = Math.abs(stick) > 0.12 ? clamp(stick, -1, 1) : key;
    if (drive) this.cruise = clamp((this.cruise ?? mag) + drive * dt * 1.25, 0, TOP);
    else if (this.app.xrActive && swing > 0) { this.cruise = null; mag = Math.min(TOP, mag + swing * dt * 0.75); this.swung = 0; }
    if (this.cruise == null && !swing) { this.swung = (this.swung || 0) + dt; if (this.swung > 0.4) mag = Math.max(0, mag - dt * 0.55); }

    let goal = (this.cruise ?? mag) * face;
    if (trip) {
      const s = this.st.s, room = (face > 0 ? ROAD - s : s - HOME) / Math.max(0.2, gammaOf(this.beta)); // brake before the ends
      if (this.phase === 'home' || room <= 0) goal = 0;
      else goal = Math.sign(goal) * Math.min(Math.abs(goal), 0.25 + room * 1.3);
    }
    this.eta += clamp(goal - this.eta, -dt * 2.6, dt * (this.cruise == null ? 6 : 2.6));
    if (Math.abs(this.eta) > 0.05) this.moved = true; // the clocks wait for your first step
    if (!trip || this.moved) runStep(this.st, this.beta, dt);
    if (trip) this.st.s = clamp(this.st.s, 0, ROAD);
    const s = trip ? this.st.s : ((this.st.s % ROAD) + ROAD) % ROAD;
    this.street.position.z = s * M;
    for (const tile of this.tiles) tile.visible = trip ? tile.userData.k === 0 || (tile.userData.k === 1) : true;
  }

  _updateChase(dt) {
    const q = this.shot;
    if (!q) return;
    const b = this.beta, g = gammaOf(b), T = this.st.T - q.T0, d = q.s0 - this.st.s;
    // where they are now on the runner's own ruler (now = the runner's now)
    q.light = (d + T) * g * (1 + b);
    q.ballAt = (d + BALL * T) / (1 - BALL * b) / g;
    this.flash.position.z = -q.light * M;
    this.ball.position.z = -q.ballAt * M;
    this.ball.position.x = -0.24;
    this.flash.visible = q.light < 9;
    this.ball.visible = q.ballAt > -0.6 && q.ballAt < 9;
    if (Math.floor(q.light * 4) > q.lap && q.light < 9) { q.lap = Math.floor(q.light * 4); this.lapDots.push(0, 0.02, (-q.lap / 4) * M, 1); if (q.lap % 4 === 0) this.app.audio.clockTick(1, true); }
  }

  _updateTrip(dt, input) {
    const st = this.st, b = this.beta;
    this.far = Math.max(this.far, st.s);
    if (this.phase === 'out' && (st.s > ROAD - 0.35 || (this.far > 4 && b < -0.3))) { this.phase = 'back'; this.app.audio.chime(660, true); } // turning back early is fine too
    if (this.phase === 'back') { if (this._facing() < 0) this.turned = true; if (st.s < HOME + 0.1) { this.phase = 'home'; this.cruise = 0; this.app.audio.chime(528, true); } }
    if (this.phase === 'home') { this.cruise = 0; this.st.T -= gammaOf(b) * dt; this.st.tau -= dt; } // the clocks stop for reading
    // what reaches the eye left the friend T - r/c ago
    const head = this.trip.worldToLocal(input.head.clone());
    const see = (x, y, z) => st.T - Math.hypot(x - head.x, y - head.y, z - head.z) / M;
    const age = AGE + see(FX, 1.2, FZ);
    this.seenAge = Math.max(7.2, age);
    this.friend.child.visible = age < 17;
    this.friend.adult.visible = age >= 17 && age < 52;
    this.friend.elder.visible = age >= 52 && age < 96;
    const turn = Math.atan2(head.x - FX, head.z - FZ);
    for (const p of Object.values(this.friend)) p.rotation.y = turn;
    this.tree.scale.setScalar(clamp(0.16 + smoothstep(age, 8, 45) * 0.85, 0.1, 1.05));
    // the age tag floats beside the friend's apparent place
    const p = this.trip.localToWorld(new THREE.Vector3(FX, 1.95, FZ)), rel = p.sub(input.head), a = rel.dot(this.u.uDir.value), r = rel.length();
    p.copy(rel).addScaledVector(this.u.uDir.value, gammaOf(b) * (a + b * r) - a).setLength(Math.min(2.4, gammaOf(b) * (r + b * a))).add(input.head);
    this.friendLab.mesh.position.copy(this.group.worldToLocal(p));
    this.friendLab.set(age > 96 ? '友だちは もういない' : `友だち ${Math.floor(this.seenAge)}才`).face(input.head);
    for (const bd of this.boards) {
      const y = see(bd.m.position.x, bd.m.position.y, bd.m.position.z), s = `${bd.ly}|${y.toFixed(Math.abs(b) > 0.7 ? 0 : 1)}`;
      if (s === bd.shown) continue;
      bd.shown = s;
      const c = bd.ctx;
      c.fillStyle = '#f8fafc'; c.fillRect(0, 0, 384, 208); c.strokeStyle = '#0f172a'; c.lineWidth = 10; c.strokeRect(5, 5, 374, 198);
      text(c, `${bd.ly}光年`, 192, 48, 42, '#475569', 'center');
      text(c, y < -0.5 ? `${Math.round(-y)}年前` : `${Math.max(0, y).toFixed(Math.abs(b) > 0.7 ? 0 : 1)}年`, 192, 130, 82, '#0f172a', 'center');
      bd.tex.needsUpdate = true;
    }
    // hear the friend's clock at the rate you see it
    if (Math.floor(this.seenAge) !== this.heard) { this.heard = Math.floor(this.seenAge); if (Math.abs(b) > 0.05) this.app.audio.clockTick(clamp(dopplerOf(Math.abs(b), -Math.sign(b)) / 3, 0.1, 1.6)); }
    const g = this.graph;
    if (this.phase !== 'home' && (!g.length || st.tau - g[g.length - 1][0] > 0.12) && g.length < 900) g.push([st.tau, this.seenAge - AGE, st.T]);
  }

  _drawBoard(c, W, H) {
    const b = Math.abs(this.beta), g = gammaOf(b);
    text(c, '光の', 30, 52, 32, '#94a3b8'); text(c, `${(b * 100).toFixed(b > 0.95 ? 1 : 0)}%`, 112, 50, 58, '#fde047');
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(330, 34, 390, 30);
    c.fillStyle = '#38bdf8'; c.fillRect(330, 34, 390 * b, 30);
    c.fillStyle = '#fde047'; c.fillRect(717, 24, 6, 50); text(c, '光速', 720, 92, 24, '#fde047', 'right');
    if (this.sub === 'chase') {
      const q = this.shot, on = q && this.flash.visible;
      const row = (y, title, li, ba, span) => {
        text(c, title, 30, y, 27, '#cbd5e1');
        c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(60, y + 48, 640, 4);
        const at = (v) => 60 + clamp(v / span, 0, 1) * 640;
        c.fillStyle = '#38bdf8'; c.beginPath(); c.arc(60, y + 50, 13, 0, 7); c.fill();
        if (!on) return;
        c.fillStyle = '#22c55e'; if (ba >= 0) { c.beginPath(); c.arc(at(ba), y + 50, 12, 0, 7); c.fill(); }
        c.fillStyle = '#fde047'; c.beginPath(); c.arc(at(li), y + 50, 14, 0, 7); c.fill();
      };
      const T = q ? this.st.T - q.T0 : 0, d = q ? q.s0 - this.st.s : 0;
      row(136, on ? `あなたが測ると：光は 秒速 2.0m、ボールは 秒速 ${(relativeSpeed(BALL, b) * M).toFixed(1)}m` : 'あなたが測ると', q?.light ?? 0, q?.ballAt ?? 0, 7);
      row(276, on ? `街の人が見ると：光はあなたより 秒速 ${((1 - b) * M).toFixed(1)}m だけ速い` : '街の人が見ると', d + T, d + BALL * T, 7);
      return;
    }
    text(c, 'あなたの時計', 30, 138, 27, '#94a3b8'); text(c, `${this.st.tau.toFixed(1)}年`, 30, 184, 52, '#38bdf8');
    text(c, '街の時計', 262, 138, 27, '#94a3b8'); text(c, `${this.st.T.toFixed(1)}年`, 262, 184, 52, '#f97316');
    const left = this.phase === 'out' ? ROAD - this.st.s : this.st.s - HOME;
    text(c, '残りの道', 500, 138, 27, '#94a3b8'); text(c, `${Math.max(0, left / g).toFixed(1)}光年`, 500, 184, 46, '#f8fafc');
    // your years across, the friend's years (as seen) up
    const x0 = 66, y0 = 392, w = 640, h = 158, X = Math.max(11, this.st.tau), Y = Math.max(52, this.st.T);
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, y0 - h); c.lineTo(x0, y0 - 8); c.lineTo(x0 + w, y0 - 8); c.stroke();
    text(c, '見えている友だちの年月', x0 + 12, y0 - h + 14, 23, '#94a3b8'); text(c, 'あなたの年月 →', x0 + w, y0 - 26, 22, '#94a3b8', 'right');
    c.strokeStyle = '#f97316'; c.lineWidth = 6; c.beginPath();
    this.graph.forEach(([a, f], i) => { const px = x0 + (a / X) * w, py = y0 - 8 - (clamp(f, 0, Y) / Y) * (h - 12); if (i) c.lineTo(px, py); else c.moveTo(px, py); });
    c.stroke();
  }

  _updateClock(dt, t, input) {
    const held = this.grab.isHeld(this.handleItem), max = LC * 0.96;
    const stick = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stick) > 0.12) this.auto = clamp((this.auto || 0) + stick * dt * 0.5, 0, 0.96);
    const mover = this.inside ? this.A : this.B, still = this.inside ? this.B : this.A;
    let v;
    if (this.auto && !held) {
      if (mover.x > 1.05) this.autoDir = -1; else if (mover.x < -1.05) this.autoDir = 1;
      v = this.auto * LC * this.autoDir;
      this.vx += clamp(v - this.vx, -dt * 6, dt * 6);
    } else {
      const goal = held ? clamp((this.want - mover.x) * 9, -max * 1.8, max * 1.8) : 0;
      if (Math.abs(goal) > max) this.grab.buzz(this.handleItem, 0.6, 18); // it will not go faster
      this.vx += clamp(clamp(goal, -max, max) - this.vx, -dt * 5, dt * 5);
    }
    mover.x = clamp(mover.x + this.vx * dt, -1.22, 1.22);
    still.x += (0 - still.x) * Math.min(1, dt * 4);
    if (Math.abs(this.vx) > 0.2) this.pushed = true;

    const step = (k, rate, sound) => {
      const adv = (LC * rate * dt) / GAP;
      k.phase += adv * k.up;
      if (k.phase >= 1) { k.phase = 2 - k.phase; k.up = -1; }
      if (k.phase <= 0) { k.phase = -k.phase; k.up = 1; k.ticks++; this.app.audio.clockTick(sound, sound > 0.95); }
      k.path += LC * dt; // light always covers the same length in the same time
      k.g.position.x = k.x;
      k.ph.position.y = k.phase * GAP;
      if (k.path - k.laid > 0.03) { k.laid = k.path; k.dots.push(k.x, k.y + k.phase * GAP, k.z + 0.03, 1); }
      k.lab.at(k.x + 0.25, k.y + GAP + 0.03, k.z + 0.02);
      k.lab.set(`${k.ticks} カチ`);
    };
    const rate = tickRate(this.vx, LC);
    step(still, 1, 1);
    step(mover, rate, 0.85 * rate);
    this.handle.position.x = this.inside ? this.A.x : this.B.x;
    this.handle.position.y = this.inside ? this.A.y - 0.06 : 0.965;
    this.outside.visible = this.cabin.visible = this.inside;
    if (this.inside) this.outside.position.x = this.A.x;
    this.tally.mesh.lookAt(input.head);
    this.tally.update(dt);
  }

  _drawTally(c, W, H) {
    const mover = this.inside ? this.A : this.B, still = this.inside ? this.B : this.A;
    const name = (k) => (k === this.A ? ['青（外の時計）', '#38bdf8'] : ['赤（箱の時計）', '#f87171']);
    const len = Math.max(3, still.path), cnt = Math.max(5, still.ticks);
    text(c, '光が進んだ長さ', 30, 40, 29, '#fde047');
    text(c, 'カチの数', 30, 214, 29, '#cbd5e1');
    [still, mover].forEach((k, i) => {
      const [n, col] = name(k);
      const bar = (y, f, s) => { c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(262, y - 17, 400, 34); c.fillStyle = col; c.fillRect(262, y - 17, 400 * clamp(f, 0, 1), 34); text(c, s, 680, y, 30, '#f8fafc'); };
      text(c, n, 30, 88 + i * 50, 28, col); bar(88 + i * 50, k.path / len, `${k.path.toFixed(1)}m`);
      text(c, n, 30, 262 + i * 50, 28, col); bar(262 + i * 50, k.ticks / cnt, `${k.ticks}回`);
    });
  }
}
