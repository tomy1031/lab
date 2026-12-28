// js/realms/headless.js — SECRET REALM S2: ダグラス・E・ハーディング「頭がない」悟りの5大実験
// Authentic embodiment of Douglas E. Harding's "The Headless Way" (headless.org/japanese):
//   1) ① ここを指さす   : Realistic sculpted 3D hand + jointed index finger thrust straight at your own 0cm eyes!
//   2) ② 紙の筒         : Fully sealed opaque paper tunnel at 0cm (blocks 100% of outside!) -> ONLY the other's face exists!
//   3) ③ 回る景色     : Official "Spinning the World" experiment — world sweeps 360° past your fingertip while 0cm HERE is completely STILL!
//   4) ④ 離れて見る : Seamless continuous logarithmic scale zoom (0cm Empty -> Body -> Town -> Earth -> Galaxy) with ZERO hard swaps!
//   5) ⑤ 1つの窓       : Authentic "The Single Eye" — pull two glasses-holes straight onto your face until the center divider VANISHES into ONE boundless Eye!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const EXPERIMENTS = [
  { id: 'point', tab: '① ここを指さす' },
  { id: 'tube', tab: '② 紙の筒' },
  { id: 'spin', tab: '③ 回る景色' },
  { id: 'layers', tab: '④ 離れて見る' },
  { id: 'single', tab: '⑤ 1つの窓' },
];

export class HeadlessRealm {
  constructor(app) {
    this.app = app;
    this.id = 'headless';
    this.secret = true;
    this.shortLabel = 'S2 頭がない';
    this.title = 'SECRET S2 // ダグラス・ハーディングの5つの実験';
    this.group = new THREE.Group();

    this.expIdx = 0;
    this.val = 0.0;
    this.targetVal = 0.0;
    this.spinning = true;
    this._spinAngle = 0;
    this._mixers = [];

    this._buildTerraceWorld();
    this._buildHeadlessBody();
    this._buildMirror();
    this._buildRealisticHand();
    this._buildOpaquePaperTube();
    this._buildSeamlessNestedZoom();
    this._buildSingleEye();
    this.setExperiment(0, false);
  }

  _buildTerraceWorld() {
    const assets = this.app.assets;
    // Pivoted around viewer origin so "Spinning the World" smoothly rotates the entire world 360° around your still 0cm center!
    this.worldSpinPivot = new THREE.Group();
    this.group.add(this.worldSpinPivot);

    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 5.0, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.75 })
    );
    stone.position.y = -0.03;
    this.worldSpinPivot.add(stone);

    // 360° ring of serene snow-capped mountains so spinning the world reveals a complete seamless horizon!
    const mtnMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, flatShading: true });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const dist = 24 + (i % 3) * 3;
      const r = 8.5 + (i % 3) * 1.4;
      const h = 10.5 + (i % 4) * 1.8;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mtnMat);
      m.position.set(x, h * 0.42, z);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.355, h * 0.34, 6), snowMat);
      cap.position.set(x, h * 0.755, z);
      this.worldSpinPivot.add(m, cap);
    }

    const treeL = assets.spawn('apple_tree'); treeL.scale.setScalar(0.85); treeL.position.set(-2.9, 0, -4.4);
    const treeR = assets.spawn('apple_tree'); treeR.scale.setScalar(0.95); treeR.position.set(2.5, 0, -4.0);
    const house = assets.spawn('house'); house.scale.setScalar(0.35); house.position.set(4.5, 0, 1.5); house.rotation.y = -1.6;
    const bench = assets.spawn('bench'); bench.scale.setScalar(0.75); bench.position.set(2.2, 0, -2.8); bench.rotation.y = -0.65;

    const foxAnim = assets.spawnAnimated('fox', 'Idle', 0.2);
    foxAnim.root.scale.setScalar(0.85);
    foxAnim.root.position.set(1.55, 0, -3.1);
    foxAnim.root.rotation.y = -0.5;
    if (foxAnim.mixer) this._mixers.push(foxAnim.mixer);

    this.worldSpinPivot.add(treeL, treeR, house, bench, foxAnim.root);
  }

  _buildHeadlessBody() {
    this.bodyGroup = new THREE.Group();
    const jacketMat = new THREE.MeshStandardMaterial({ color: '#d6c7b2', roughness: 0.75 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 });

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.56, 20), jacketMat);
    chest.position.set(0, -0.56, 0.05);
    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.36, 8, 16).rotateZ(Math.PI / 2), jacketMat);
    shoulders.position.set(0, -0.33, 0.05);
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.72, 12), pantsMat);
    legL.position.set(-0.09, -1.18, 0.05);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.72, 12), pantsMat);
    legR.position.set(0.09, -1.18, 0.05);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.008, 10, 36).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706' })
    );
    collar.position.set(0, -0.22, 0.05);

    this.bodyGroup.add(chest, shoulders, legL, legR, collar);
    this.group.add(this.bodyGroup);
  }

  _buildMirror() {
    const assets = this.app.assets;
    this.mirrorGroup = new THREE.Group();
    this.mirrorGroup.position.set(-1.85, 0, -2.05);
    this.mirrorGroup.rotation.y = 0.62;

    const mirror = assets.spawn('mirror');
    mirror.scale.setScalar(1.18);
    const refl = assets.spawn('adult');
    refl.scale.set(0.84, 0.84, 0.14);
    refl.position.set(0, 0.08, 0.055);
    const badge = makeBadge('鏡の顔（2m向こうのガラスの中だけ）', { w: 1.25, h: 0.19, color: '#0284c7', fontSize: 28 });
    badge.position.set(0, 2.15, 0.06);

    this.mirrorGroup.add(mirror, refl, badge);
    this.worldSpinPivot.add(this.mirrorGroup);
  }

  // ---- Realistic Sculpted 3D Hand + Jointed Index Finger + Nail thrusting straight at your face! ----
  _buildRealisticHand() {
    this.pointGroup = new THREE.Group();
    this.group.add(this.pointGroup);

    this.handRig = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: '#f1c7a6', roughness: 0.52 });
    const skinShade = new THREE.MeshStandardMaterial({ color: '#e5b38c', roughness: 0.58 });
    const nailMat = new THREE.MeshStandardMaterial({ color: '#fde7d9', roughness: 0.25 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78 });

    // Forearm + Wrist extending along -Z (pointing finger extends along +Z so lookAt aims straight at target!)
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.28, 16).rotateX(Math.PI / 2), sleeveMat);
    forearm.position.set(0, -0.008, -0.19);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.06, 16).rotateX(Math.PI / 2), skin);
    wrist.position.set(0, -0.004, -0.06);

    // Sculpted Palm
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.034, 0.092), skin);
    palm.position.set(0, -0.004, 0.008);

    // 3-Segment Sculpted Index Finger with Knuckle Joints & Fingernail!
    const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.038, 8, 14).rotateX(Math.PI / 2), skin);
    seg1.position.set(-0.028, 0.002, 0.072);
    const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0102, 0.032, 8, 14).rotateX(Math.PI / 2), skin);
    seg2.position.set(-0.028, 0.002, 0.115);
    const seg3 = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.024, 8, 14).rotateX(Math.PI / 2), skin);
    seg3.position.set(-0.028, 0.002, 0.15);
    const nail = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.003, 0.014), nailMat);
    nail.position.set(-0.028, 0.011, 0.156);

    // Curled Middle, Ring, Pinky fingers & Tucked Thumb for authentic pointing silhouette!
    for (let i = 0; i < 3; i++) {
      const curl = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.034, 6, 12), skinShade);
      curl.position.set(-0.004 + i * 0.022, -0.018, 0.058 - i * 0.005);
      curl.rotation.x = 1.15;
      this.handRig.add(curl);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.038, 6, 12), skin);
    thumb.position.set(-0.044, -0.014, 0.028);
    thumb.rotation.set(0.65, 0.45, -0.55);

    this.handRig.add(forearm, wrist, palm, seg1, seg2, seg3, nail, thumb);
    this.pointGroup.add(this.handRig);

    // Subtle clarity aura when pointing straight into 0cm HERE
    this.openHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.012, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.0 })
    );
    this.openHalo.position.set(0, 1.54, -1.05);
    this.pointGroup.add(this.openHalo);
  }

  // ---- Experiment 2: Fully Sealed Opaque Paper Tube (blocks 100% of outside when peering at 0cm!) ----
  _buildOpaquePaperTube() {
    const assets = this.app.assets;
    this.tubeGroup = new THREE.Group();
    this.group.add(this.tubeGroup);

    const table = assets.spawn('table');
    table.position.set(0, 0, -1.35);
    const person = assets.spawn('adult');
    person.position.set(0, 0, -2.05);
    this.tubeGroup.add(table, person);

    // Long completely opaque paper tube + wide blackout flange at the near end so ZERO outside world leaks at 0cm!
    this.tubeRig = new THREE.Group();
    this.tubeRig.position.set(0, 1.56, -1.05);

    const tubeMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.85, side: THREE.DoubleSide });
    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.68, 40, 1, true).rotateX(Math.PI / 2), tubeMat);
    // Wide opaque blackout collar around the near end of the tube (r = 0.22 .. 2.8m!) so when pulled to 0cm, 100% of peripheral outside is blocked!
    const blackoutRing = new THREE.Mesh(
      new THREE.RingGeometry(0.215, 2.8, 48),
      new THREE.MeshBasicMaterial({ color: '#09090b', side: THREE.DoubleSide })
    );
    blackoutRing.position.z = 0.84;

    const farRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.01, 10, 48), new THREE.MeshBasicMaterial({ color: '#d97706' }));
    farRim.position.z = -0.84;

    this.tubeRig.add(cylinder, blackoutRing, farRim);
    this.tubeGroup.add(this.tubeRig);
  }

  // ---- Experiment 4: Seamless Continuous Logarithmic Scale Zoom (ZERO hard boundary swaps!) ----
  // All nested layers (Body -> Town -> Earth -> Solar System -> Galaxy) coexist inside ONE continuous parent coordinate tree!
  _buildSeamlessNestedZoom() {
    const assets = this.app.assets;
    this.layersRoot = new THREE.Group();
    this.layersRoot.position.set(0, 1.56, -2.2);
    this.group.add(this.layersRoot);

    this.zoomScaleNode = new THREE.Group();
    this.layersRoot.add(this.zoomScaleNode);

    // Scale 1x (2m): Human Body standing right at origin
    this.zHuman = assets.spawn('adult');
    this.zHuman.scale.setScalar(0.9);
    this.zHuman.position.set(0, -1.0, 0);
    this.zoomScaleNode.add(this.zHuman);

    // Scale 0.08x..1x (Town surrounding the Human in the exact same coordinate space!)
    this.zTown = new THREE.Group();
    for (const [key, x, z, sc, ry] of [
      ['house', -4.2, -2.5, 0.65, 0.4],
      ['house', 4.5, -1.8, 0.6, -0.5],
      ['apple_tree', -2.4, 1.8, 1.1, 0],
      ['apple_tree', 2.8, -3.2, 1.2, 0],
      ['lighthouse', 0, -7.5, 0.7, 0],
      ['clock_tower', -5.5, 2.5, 0.55, 0.8],
    ]) {
      const m = assets.spawn(key);
      m.scale.setScalar(sc);
      m.position.set(x, -1.0, z);
      m.rotation.y = ry;
      this.zTown.add(m);
    }
    this.zoomScaleNode.add(this.zTown);

    // Scale 40m radius curved Blue Earth directly UNDERNEATH the Town so the Town literally sits ON Earth!
    const earthR = 32;
    this.zEarth = new THREE.Mesh(
      new THREE.SphereGeometry(earthR, 48, 36),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.6 })
    );
    this.zEarth.position.set(0, -earthR - 1.0, 0);
    const earthGrid = new THREE.Mesh(
      new THREE.SphereGeometry(earthR + 0.35, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#bae6fd', wireframe: true, transparent: true, opacity: 0.2 })
    );
    this.zEarth.add(earthGrid);
    this.zoomScaleNode.add(this.zEarth);

    // Scale 260m radius Solar System containing Earth!
    this.zSolar = new THREE.Group();
    this.zSolar.position.set(0, -earthR - 1.0, 0);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(28, 32, 24), new THREE.MeshBasicMaterial({ color: '#fbbf24' }));
    sun.position.set(165, 0, -90);
    const earthOrbit = new THREE.Mesh(
      new THREE.TorusGeometry(188, 1.8, 10, 96).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45 })
    );
    earthOrbit.position.copy(sun.position);
    this.zSolar.add(sun, earthOrbit);
    this.zoomScaleNode.add(this.zSolar);

    // Scale 1800m Spiral Milky Way Galaxy containing the Solar System!
    const GN = 520;
    const pts = new Float32Array(GN * 3);
    for (let i = 0; i < GN; i++) {
      const arm = i % 3;
      const r = 180 + (i / GN) * 2200;
      const a = r * 0.0028 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.55;
      pts[i * 3] = Math.cos(a) * r + 165;
      pts[i * 3 + 1] = (Math.random() - 0.5) * 180 - earthR;
      pts[i * 3 + 2] = Math.sin(a) * r - 90;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.zGalaxy = new THREE.Points(gGeo, new THREE.PointsMaterial({ color: '#fef08a', size: 0.08, sizeAttenuation: false }));
    this.zoomScaleNode.add(this.zGalaxy);
  }

  // ---- Experiment 5: Authentic "The Single Eye" (headless.org/japanese/the-single-eye.htm) ----
  // Hold two holes (glasses) OUT in front -> TWO holes with a dark divider between them.
  // Pull them STRAIGHT ONTO YOUR FACE -> the center divider VANISHES and both merge into ONE boundless frameless Eye!
  _buildSingleEye() {
    this.singleGroup = new THREE.Group();
    this.group.add(this.singleGroup);

    this.glassesRig = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.25 });
    const hoodMat = new THREE.MeshBasicMaterial({ color: '#090d16', side: THREE.DoubleSide });

    // Authentic two-hole glasses mask: two circular holes with an opaque center bridge & dark rim
    this.lensL = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.16, 40), hoodMat);
    this.lensL.position.x = -0.135;
    this.lensR = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.16, 40), hoodMat);
    this.lensR.position.x = 0.135;
    const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.016, 12, 48), frameMat);
    rimL.position.x = -0.135;
    const rimR = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.016, 12, 48), frameMat);
    rimR.position.x = 0.135;
    this.bridge = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.14, 0.022), frameMat);
    this.rimL = rimL;
    this.rimR = rimR;
    this.glassesRig.add(this.lensL, this.lensR, rimL, rimR, this.bridge);
    this.singleGroup.add(this.glassesRig);
  }

  setExperiment(idx, playSound = true) {
    this.expIdx = (idx + EXPERIMENTS.length) % EXPERIMENTS.length;
    const id = EXPERIMENTS[this.expIdx].id;

    this.worldSpinPivot.visible = id !== 'layers';
    this.worldSpinPivot.rotation.y = 0;
    this.mirrorGroup.visible = id === 'point' || id === 'spin';
    this.pointGroup.visible = id === 'point' || id === 'spin';
    this.tubeGroup.visible = id === 'tube';
    this.layersRoot.visible = id === 'layers';
    this.singleGroup.visible = id === 'single';

    if (id === 'tube') this.targetVal = 0.96;
    else if (id === 'spin') { this.targetVal = 1.0; this.spinning = true; }
    else this.targetVal = 0.0;
    this.val = this.targetVal;
    if (playSound) this.app.audio.chime(500 + this.expIdx * 65, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.skyHorizon.set('#f8fafc');
    this.app.env.state.skyZenith.set('#bae6fd');
    this.app.audio.setAtmosphere({ baseFreq: 130.8, cutoff: 300, shimmer: 0.28, shimmerFreq: 528 });
    this.setExperiment(this.expIdx, false);
  }

  exit() {
    this.app.env.state.darkTarget = 0;
  }

  setSlider(v) {
    this.targetVal = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = EXPERIMENTS.findIndex((e) => e.id === id.slice(4));
      if (idx >= 0) this.setExperiment(idx, true);
      return;
    }
    if (id === 'act:prev') { this.setExperiment(this.expIdx - 1, true); return; }
    if (id === 'act:next') { this.setExperiment(this.expIdx + 1, true); return; }
    if (id === 'act:main') {
      const cur = EXPERIMENTS[this.expIdx].id;
      if (cur === 'point') {
        const stops = [0.0, 0.34, 0.67, 1.0];
        this.targetVal = stops.find((s) => s > this.targetVal + 0.12) ?? 0.0;
      } else if (cur === 'spin') {
        this.spinning = !this.spinning;
      } else {
        this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
      }
      this.app.audio.chime(560 + this.targetVal * 260, true);
    }
  }

  getUIState() {
    const id = EXPERIMENTS[this.expIdx].id;
    const k = this.val;
    const subTabs = EXPERIMENTS.map((e, i) => ({ id: `sub:${e.id}`, label: e.tab, active: i === this.expIdx }));
    let task = '', headline = '', note = '', slider = { label: '実験', value: this.targetVal, readout: '' }, mainLabel = '';

    if (id === 'point') {
      const n = k > 0.84 ? 3 : k > 0.52 ? 2 : k > 0.2 ? 1 : 0;
      task = ['本当の自分の指でも、向こうの木を指さしてみる', '鏡の中の顔を指さす', '自分の胸や足を指さす', '指を自分の顔へ向けて、そこに何が見えるか確かめる'][n];
      headline = [
        '指の先には、木とキツネ。色と形が見えます。',
        '自分の顔は、2m先の鏡の中にあります。',
        '指の先には、自分の体。下へたどると、足まで見えます。',
        '指は、あなたの方を向いています。指のこちら側には、顔も色も見えません。見えているのは、開いた世界のほうです。',
      ][n];
      note = '頭が本当にないという話ではありません。「今、自分の目に見えているもの」だけを、先入観なしに見る練習です。';
      slider = { label: '指さす場所', value: this.targetVal, readout: ['木とキツネ', '鏡', '胸と足', '自分のほう'][n] };
      mainLabel = n === 3 ? '最初からやり直す' : '次の場所を指さす';
    } else if (id === 'tube') {
      task = k > 0.65 ? '筒の両はしに、顔がいくつあるか数える' : '筒を顔まで引き寄せる';
      headline = k > 0.65
        ? '向こうのはしには、相手の顔。こちらのはしには、何が見えますか。顔は1つしか見えません。'
        : '紙の筒を、自分の顔まで引き寄せて、のぞきこみます。';
      note = '「向かい合う」と言いますが、見えている顔はいつも1つです。相手の場所からは、反対にあなたの顔だけが見えます。';
      slider = { label: '筒を引き寄せる', value: this.targetVal, readout: k > 0.65 ? 'のぞいている' : '外から見る' };
      mainLabel = k > 0.65 ? '筒を離す' : 'のぞきこむ';
    } else if (id === 'spin') {
      task = '回る景色を見ながら、動いていないものをさがす';
      headline = '景色が回っています。では、それを見ている「ここ」は、回っていますか。';
      note = '自分が回った時に「世界が回る」と見るか「自分が回る」と見るか。見たままに言えば、動いて見えるのは景色です。気分が悪くなったら、すぐに止めてください。';
      slider = { label: '回る速さ', value: this.targetVal, readout: this.spinning ? '回転中' : '止まっている' };
      mainLabel = this.spinning ? '回転を止める' : '景色を回す';
    } else if (id === 'layers') {
      const n = k < 0.12 ? 0 : k < 0.35 ? 1 : k < 0.58 ? 2 : k < 0.8 ? 3 : 4;
      task = 'つまみを動かして、切れ目なく遠ざかる';
      headline = ['0cmの所からは、自分の姿は見えません。ここから、だんだん離れていきます。', '2mほど離れると、人が見えます。', 'もっと離れると、街になります。', 'さらに離れると、街は地球の表面でした。', '地球も、太陽系も、銀河の中。どの距離から見るかで、「あなた」の姿は変わります。'][n];
      note = 'ハーディングは、人は見る距離によって、細胞、人、街、星のように姿を変えると考えました。真ん中の0cmにいるのは、だれなのか、という問いです。大きさの並びは科学のとおりですが、縮尺は見やすく変えています。';
      slider = { label: '0cm → 人 → 街 → 地球 → 銀河', value: this.targetVal, readout: ['0cm', '2m　人', '50m　街', '地球', '銀河'][n] };
      mainLabel = k > 0.5 ? '0cmへ戻る' : '銀河まで離れる';
    } else {
      task = k > 0.75 ? '見えている世界のふちを、目でさがしてみる' : 'メガネを顔まで引き寄せる';
      headline = k > 0.75
        ? '2つの穴は、1つになりました。両目で見ているのに、見えている世界は、いつも1つです。'
        : '目の前に、2つの穴のメガネがあります。このまま、顔へ引き寄せてください。';
      note = '左右の目の絵は、頭の中で1つに合わさります。自分の目が2つあることは、見えている景色の中には出てきません。';
      slider = { label: 'メガネを近づける', value: this.targetVal, readout: k > 0.75 ? '1つの窓' : '2つの穴' };
      mainLabel = k > 0.75 ? '顔から離す' : '顔へ引き寄せる';
    }

    return {
      task, headline, subTabs, slider,
      detail: { mark: 'view', text: `ダグラス・ハーディングという哲学者が考えた、自分を観察する実験です。\n${note}` },
      actions: [
        { id: 'act:prev', label: '◀ 前の実験' },
        { id: 'act:main', label: mainLabel, hot: true, active: k > 0.5 },
        { id: 'act:next', label: '次の実験 ▶' },
      ],
    };
  }

  update(dt, t, input) {
    for (const m of this._mixers) m.update(dt);

    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetVal = THREE.MathUtils.clamp(this.targetVal + stickY * dt * 0.45, 0, 1);

    const id = EXPERIMENTS[this.expIdx].id;
    let handNearFace = false;
    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      if (id === 'point' && h.pos.distanceTo(input.head) < 0.38) handNearFace = true;
      if (h.triggerDown && !this.app.lastHudHit) {
        this.onAction('act:main');
        h.haptic(0.4, 28);
      }
    }

    const goal = handNearFace ? 1.0 : this.targetVal;
    this.val = THREE.MathUtils.lerp(this.val, goal, Math.min(1, dt * 4.5));
    const k = this.val;

    const headLocal = this.group.worldToLocal(input.head.clone());
    this.bodyGroup.position.copy(headLocal);
    this.app.env.state.darkTarget = id === 'layers' ? THREE.MathUtils.smoothstep(k, 0.55, 0.85) * 0.94 : 0.0;

    if (id === 'point') {
      let targetLook;
      let handPos;
      if (k < 0.33) {
        const u = k / 0.33;
        handPos = new THREE.Vector3(THREE.MathUtils.lerp(0.24, -0.22, u), 1.4, -0.58);
        targetLook = new THREE.Vector3().lerpVectors(new THREE.Vector3(1.55, 0.9, -3.1), new THREE.Vector3(-1.85, 1.35, -2.05), u);
      } else if (k < 0.67) {
        const u = (k - 0.33) / 0.34;
        handPos = new THREE.Vector3(THREE.MathUtils.lerp(-0.22, 0.08, u), THREE.MathUtils.lerp(1.4, 1.28, u), -0.52);
        targetLook = new THREE.Vector3().lerpVectors(new THREE.Vector3(-1.85, 1.35, -2.05), new THREE.Vector3(0, 0.85, 0.05), u);
      } else {
        const u = (k - 0.67) / 0.33;
        // Thrust realistic sculpted finger straight toward viewer's eyes (26cm away!)
        handPos = new THREE.Vector3(
          THREE.MathUtils.lerp(0.08, 0.028, u),
          THREE.MathUtils.lerp(1.28, headLocal.y - 0.015, u),
          THREE.MathUtils.lerp(-0.52, headLocal.z - 0.36, u)
        );
        targetLook = new THREE.Vector3().lerpVectors(new THREE.Vector3(0, 0.85, 0.05), headLocal.clone(), u);
      }
      this.handRig.position.copy(handPos);
      this.handRig.lookAt(targetLook);
      this.openHalo.material.opacity = THREE.MathUtils.smoothstep(k, 0.78, 1.0) * 0.65;
    } else if (id === 'spin') {
      // Keep realistic sculpted finger thrust straight at viewer's 0cm absent face while entire world spins 360° around!
      this.handRig.position.set(0.028, headLocal.y - 0.02, headLocal.z - 0.36);
      this.handRig.lookAt(headLocal);
      this.openHalo.material.opacity = 0.45;
      if (this.spinning) {
        this._spinAngle += dt * (0.25 + k * 0.65);
        this.worldSpinPivot.rotation.y = this._spinAngle;
      }
    } else if (id === 'tube') {
      // Pull opaque paper tube ALL the way onto camera (headLocal.z) so blackout collar seals 100% of peripheral vision at 0cm!
      this.tubeRig.position.set(
        headLocal.x,
        headLocal.y,
        THREE.MathUtils.lerp(-1.18, headLocal.z - 0.85, k)
      );
    } else if (id === 'layers') {
      // ONE seamless continuous logarithmic scale zoom (ZERO discrete visible swaps!)
      // k = 0 -> huge/transparent 0cm openness; k = 0.15 -> 1.0x Human; k = 1.0 -> 0.001x Galaxy!
      const openFade = THREE.MathUtils.smoothstep(k, 0.0, 0.14);
      const logZoom = Math.pow(0.0012, Math.max(0, (k - 0.14) / 0.86));
      this.zoomScaleNode.scale.setScalar(Math.max(0.0005, logZoom));
      this.zoomScaleNode.visible = openFade > 0.02;
      this.zoomScaleNode.position.y = THREE.MathUtils.lerp(0.0, 0.55, k);
      this.zEarth.rotation.y = t * 0.04;
      this.zGalaxy.rotation.y = t * 0.06;
    } else if (id === 'single') {
      // Pull two glasses holes straight onto camera (z = -0.62 -> headLocal.z + 0.04) so divider passes behind eyes & VANISHES!
      const zNow = THREE.MathUtils.lerp(headLocal.z - 0.62, headLocal.z + 0.04, k);
      this.glassesRig.position.set(headLocal.x, headLocal.y, zNow);
      const spread = THREE.MathUtils.smoothstep(k, 0.55, 0.95);
      const lx = -0.135 - spread * 0.42;
      const rx = 0.135 + spread * 0.42;
      this.lensL.position.x = lx;
      this.lensR.position.x = rx;
      if (this.rimL) this.rimL.position.x = lx;
      if (this.rimR) this.rimR.position.x = rx;
      this.bridge.visible = k < 0.72;
    }
  }
}
