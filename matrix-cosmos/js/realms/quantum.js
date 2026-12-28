// js/realms/quantum.js — Realm 02: 量子力学 (2 Deep Perspective-Shift Screens — Gimmick Chests Removed!)
//   1) ① 消えるしま模様 : Translucent Double-Slit! Fire single photons -> zebra interference stripes build up;
//      flip Peeping Eye ON -> YOUR act of knowing immediately collapses the stripes into 2 plain blobs!
//   2) ② 見る人で変わる（ウィグナーの友人）:
//      - Inside Room (YOUR perspective): The Fox is 100% solid & decided on the roof!
//      - Outside Room (FRIEND's perspective): Pull back outside the sealed glass lab -> YOU + THE FOX TOGETHER are still a shimmering wave superposition!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SUBS = [
  { id: 'slit', tab: '① 消えるしま模様' },
  { id: 'wigner', tab: '② 見る人で変わる' },
];

export class QuantumRealm {
  constructor(app) {
    this.app = app;
    this.id = 'quantum';
    this.shortLabel = '02 視点と量子';
    this.title = '02 // だれが見るかで、答えが変わる？';
    this.group = new THREE.Group();

    this.subIdx = 0;
    this.peeping = false;
    this.fireRate = 0.65;
    this._fireAcc = 0;
    this._hitCount = 0;

    this.outsideBlend = 0.0; // 0 = Inside room (Your view: 100% solid decided), 1 = Outside room (Friend's view: YOU + FOX are still a wave!)
    this.targetOutside = 0.0;
    this._mixers = [];

    this._buildDoubleSlit();
    this._buildWignersFriend();
    this.setSub(0, false);
  }

  // ---- Sub-Screen 0: Translucent Double-Slit Peeping Experiment ----
  _buildDoubleSlit() {
    this.slitGroup = new THREE.Group();
    this.group.add(this.slitGroup);

    this.scrCanvas = document.createElement('canvas');
    this.scrCanvas.width = 512;
    this.scrCanvas.height = 256;
    this.scrCtx = this.scrCanvas.getContext('2d');
    this.scrTex = new THREE.CanvasTexture(this.scrCanvas);
    this.scrTex.colorSpace = THREE.SRGBColorSpace;
    this._clearScreen();

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.2),
      new THREE.MeshBasicMaterial({ map: this.scrTex, toneMapped: false })
    );
    screenMesh.position.set(0, 1.48, -4.6);
    const screenFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(4.44, 2.24, 0.05)),
      new THREE.LineBasicMaterial({ color: '#38bdf8' })
    );
    screenFrame.position.copy(screenMesh.position);
    this.slitGroup.add(screenMesh, screenFrame);

    // Translucent dark-glass slit barrier so zebra stripes shine unmistakably behind both slits!
    const wallMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, transparent: true, opacity: 0.38 });
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.0, 0.12), wallMat); leftWall.position.set(-1.35, 1.45, -2.7);
    const midWall = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.0, 0.12), wallMat); midWall.position.set(0, 1.45, -2.7);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.0, 0.12), wallMat); rightWall.position.set(1.35, 1.45, -2.7);
    this.slitGroup.add(leftWall, midWall, rightWall);

    this.eyeGroup = new THREE.Group();
    this.eyeGroup.position.set(0.92, 2.32, -2.55);
    this.eyeGroup.add(
      new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), new THREE.MeshBasicMaterial({ color: '#ef4444' })),
      new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 10, 32), new THREE.MeshBasicMaterial({ color: '#fca5a5' }))
    );
    this.eyeGroup.visible = false;
    this.slitGroup.add(this.eyeGroup);

    this.waveRingL = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.24, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    this.waveRingR = this.waveRingL.clone();
    this.waveRingL.position.set(-0.45, 1.35, -2.7);
    this.waveRingR.position.set(0.45, 1.35, -2.7);
    this.flyPhoton = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), new THREE.MeshBasicMaterial({ color: '#fbbf24' }));
    this.slitGroup.add(this.waveRingL, this.waveRingR, this.flyPhoton);

    this.slitBadge = makeBadge('調べない：しま模様', {
      w: 1.75, h: 0.22, color: '#38bdf8', bg: 'rgba(10,16,30,0.88)', border: '#38bdf8', fontSize: 28,
    });
    this.slitBadge.position.set(0, 2.78, -4.6);
    this.slitGroup.add(this.slitBadge);
  }

  _clearScreen() {
    const c = this.scrCtx;
    c.fillStyle = '#090e1a';
    c.fillRect(0, 0, 512, 256);
    this._hitCount = 0;
    this.scrTex.needsUpdate = true;
  }

  _firePhotonHit(count = 1) {
    const c = this.scrCtx;
    for (let n = 0; n < count; n++) {
      let xNorm = 0;
      if (this.peeping) {
        const slit = Math.random() < 0.5 ? -0.26 : 0.26;
        xNorm = slit + (Math.random() + Math.random() + Math.random() - 1.5) * 0.14;
      } else {
        for (let tries = 0; tries < 24; tries++) {
          const cand = (Math.random() * 2 - 1) * 0.92;
          if (Math.random() < Math.exp(-cand * cand * 3.0) * Math.pow(Math.cos(cand * Math.PI * 5.5), 2)) {
            xNorm = cand; break;
          }
        }
      }
      c.fillStyle = this.peeping ? 'rgba(251, 191, 36, 0.88)' : 'rgba(56, 189, 248, 0.88)';
      c.beginPath();
      c.arc((xNorm * 0.5 + 0.5) * 512, 20 + Math.random() * 216, 3.4, 0, Math.PI * 2);
      c.fill();
      this._hitCount++;
    }
    this.scrTex.needsUpdate = true;
  }

  // ---- Sub-Screen 1: Wigner's Friend — Reality Depends on WHOSE Perspective Is Observing! ----
  _buildWignersFriend() {
    const assets = this.app.assets;
    this.wignerStage = new THREE.Group();
    this.group.add(this.wignerStage);

    // Sealed Glass Lab Box enclosing BOTH the Fox AND You (when viewed from outside!)
    this.labGlass = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.8, 4.4),
      new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })
    );
    this.labGlass.position.set(0, 1.4, -2.5);
    this.labEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(4.4, 2.8, 4.4)),
      new THREE.LineBasicMaterial({ color: '#38bdf8' })
    );
    this.labEdges.position.copy(this.labGlass.position);
    this.wignerStage.add(this.labGlass, this.labEdges);

    // Furniture inside the room (Bench on left, Table on right)
    const bench = assets.spawn('bench'); bench.scale.setScalar(0.75); bench.position.set(-1.35, 0, -2.8); bench.rotation.y = 0.5;
    const table = assets.spawn('table'); table.position.set(1.35, 0, -2.8);
    this.wignerStage.add(bench, table);

    // INSIDE VIEW (Your Perspective): 100% Solid Decided Fox sitting on the Bench!
    const solidFox = assets.spawnAnimated('fox', 'Idle', 0);
    this.solidFox = solidFox.root;
    this.solidFox.scale.setScalar(0.88);
    this.solidFox.position.set(-1.35, 0.42, -2.8);
    this.solidFox.rotation.y = 0.5;
    if (solidFox.mixer) this._mixers.push(solidFox.mixer);
    this.wignerStage.add(this.solidFox);

    // OUTSIDE VIEW (Friend's Perspective): BOTH "You looking left + Fox on bench" AND "You looking right + Fox on table" exist simultaneously as shimmering quantum waves!
    this.superGroup = new THREE.Group();
    const gFoxL = assets.makeGhost(assets.spawn('fox'), '#38bdf8', 0.52);
    gFoxL.scale.setScalar(0.88); gFoxL.position.set(-1.35, 0.42, -2.8); gFoxL.rotation.y = 0.5;
    const gYouL = assets.makeGhost(assets.spawn('child'), '#38bdf8', 0.52);
    gYouL.scale.setScalar(1.1); gYouL.position.set(-0.55, 0, -1.2); gYouL.rotation.y = 2.6;

    const gFoxR = assets.makeGhost(assets.spawn('fox'), '#f59e0b', 0.52);
    gFoxR.scale.setScalar(0.88); gFoxR.position.set(1.35, 0.78, -2.8); gFoxR.rotation.y = -0.5;
    const gYouR = assets.makeGhost(assets.spawn('child'), '#f59e0b', 0.52);
    gYouR.scale.setScalar(1.1); gYouR.position.set(0.55, 0, -1.2); gYouR.rotation.y = -2.6;

    this.superGroup.add(gFoxL, gYouL, gFoxR, gYouR);
    this.superGroup.visible = false;
    this.wignerStage.add(this.superGroup);

    this.wignerBadge = makeBadge('中のあなた：キツネは左', {
      w: 1.82, h: 0.22, color: '#0284c7', fontSize: 27,
    });
    this.wignerBadge.position.set(0, 2.48, -2.6);
    this.wignerStage.add(this.wignerBadge);
  }

  setSub(idx, playSound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = SUBS[this.subIdx].id;
    this.slitGroup.visible = id === 'slit';
    this.wignerStage.visible = id === 'wigner';
    if (id === 'slit') {
      this._clearScreen();
      this._firePhotonHit(180);
    } else {
      this.targetOutside = 0.0;
      this.outsideBlend = 0.0;
    }
    if (playSound) this.app.audio.chime(480 + this.subIdx * 90, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 130.8, cutoff: 280, shimmer: 0.22, shimmerFreq: 528 });
    this.setSub(this.subIdx, false);
  }

  exit() {
    this.app.env.state.darkTarget = 0;
  }

  setSlider(v) {
    if (SUBS[this.subIdx].id === 'slit') this.fireRate = THREE.MathUtils.clamp(v, 0.05, 1.0);
    else this.targetOutside = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id.startsWith('sub:')) {
      const idx = SUBS.findIndex((s) => s.id === id.slice(4));
      if (idx >= 0) this.setSub(idx, true);
      return;
    }
    if (id === 'act:peep') {
      this.peeping = !this.peeping;
      this.eyeGroup.visible = this.peeping;
      this._clearScreen();
      this._firePhotonHit(200);
      this.slitBadge.userData.updateText(
        this.peeping ? '調べる：2本のかたまり' : '調べない：しま模様',
        this.peeping ? '#ef4444' : '#38bdf8', 'rgba(10,16,30,0.88)', this.peeping ? '#ef4444' : '#38bdf8'
      );
      this.app.audio.chime(this.peeping ? 360 : 740, !this.peeping);
    } else if (id === 'act:burst') {
      this._firePhotonHit(140);
      this.app.audio.click(640);
    } else if (id === 'act:wigner') {
      this.targetOutside = this.targetOutside > 0.5 ? 0.0 : 1.0;
      this.app.audio.chime(this.targetOutside > 0.5 ? 740 : 480, true);
    } else if (id === 'act:next') {
      this.setSub(this.subIdx + 1, true);
    }
  }

  getUIState() {
    const id = SUBS[this.subIdx].id;
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));

    if (id === 'slit') {
      return {
        task: this.peeping ? 'センサーを消して、しま模様が戻るか見る' : '「どちらの穴か調べる」を押して、模様をくらべる',
        headline: this.peeping
          ? '「どちらの穴を通ったか」が分かるようにすると、しま模様が消えて、2本のかたまりになります。'
          : '1粒ずつ飛ばしても、たまっていくと「しま模様」になります。穴が1つだけなら、この模様は出ません。',
        detail: { mark: 'sci', text: '電子や光の粒、大きな分子でも確かめられている実験です。1粒は1か所にぽつんと当たるのに、たくさん集めると波の模様が出ます。\n模様が消えるのは、人が見たからではありません。どちらを通ったかの記録が、センサーなどに残るからです。\n粒が「本当は何をしているのか」は、今も考え方が分かれています。' },
        subTabs,
        slider: { label: '粒を飛ばす速さ', value: this.fireRate, readout: `${this._hitCount} 粒` },
        actions: [
          { id: 'act:peep', label: this.peeping ? 'センサーを消す' : 'どちらの穴か調べる', hot: true, active: this.peeping },
          { id: 'act:burst', label: '140粒まとめて飛ばす' },
          { id: 'act:next', label: '次へ：見る人で変わる ▶' },
        ],
      };
    }

    const out = this.outsideBlend > 0.5;
    return {
      task: out ? '部屋の中に戻って、見くらべる' : '「部屋の外の友人になる」を押す',
      headline: out
        ? '外の友人には、まだ結果が届いていません。友人の計算では、キツネもあなたも、2通りが重なったままです。'
        : 'あなたは部屋の中で、キツネが左のベンチにいるのを見ました。あなたにとっては、もう決まっています。',
      detail: { mark: 'model', text: '「ウィグナーの友人」という、頭の中でする実験です。同じ出来事が、中の人には「決まった」、外の人には「まだ決まっていない」と書ける。量子力学の式は、この2つをどちらも許します。\n本物のキツネや人で試した人はいません。どう受けとめるかは、今も議論が続いています。2通りに重なって見える絵は、想像をたすけるための工夫です。' },
      subTabs,
      slider: { label: '部屋の中 ↔ 部屋の外', value: this.targetOutside, readout: out ? '外の友人' : '中のあなた' },
      actions: [
        { id: 'act:wigner', label: out ? '部屋の中へ戻る' : '部屋の外の友人になる', hot: true, active: out },
        { id: 'act:next', label: '最初へ：二重スリット ▶' },
      ],
    };
  }

  update(dt, t, input) {
    for (const m of this._mixers) m.update(dt);
    const id = SUBS[this.subIdx].id;

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.onAction(id === 'slit' ? 'act:peep' : 'act:wigner');
        h.haptic(0.45, 30);
      }
    }

    if (id === 'slit') {
      this.app.env.state.darkTarget = 0.88;
      this._fireAcc += dt * (4 + this.fireRate * 40);
      if (this._fireAcc >= 1) {
        const n = Math.min(8, Math.floor(this._fireAcc));
        this._fireAcc -= n;
        if (this._hitCount < 1600) this._firePhotonHit(n);
      }
      const pPhase = (t * (1.2 + this.fireRate * 2)) % 1;
      this.flyPhoton.position.z = THREE.MathUtils.lerp(-1.1, -4.55, pPhase);
      this.flyPhoton.position.x = this.peeping ? (Math.sin(t * 9) > 0 ? 0.45 : -0.45) : 0;
      this.waveRingL.visible = this.waveRingR.visible = !this.peeping;
      if (!this.peeping) {
        const wp = (t * 1.4) % 1;
        this.waveRingL.scale.setScalar(0.5 + wp * 6.5);
        this.waveRingR.scale.setScalar(0.5 + wp * 6.5);
        this.waveRingL.material.opacity = (1 - wp) * 0.65;
        this.waveRingR.material.opacity = (1 - wp) * 0.65;
      }
    } else {
      this.outsideBlend = THREE.MathUtils.lerp(this.outsideBlend, this.targetOutside, Math.min(1, dt * 4));
      const k = this.outsideBlend;
      this.app.env.state.darkTarget = k * 0.68;

      // Pull the entire room backward along -Z so YOU step outside the sealed glass lab into the Friend's perspective!
      this.wignerStage.position.set(0, -k * 0.15, -k * 3.8);
      this.labGlass.visible = this.labEdges.visible = k > 0.15;
      this.solidFox.visible = k < 0.45;
      this.superGroup.visible = k >= 0.45;

      const isOut = k >= 0.45;
      if (isOut !== this._lastWignerOut) {
        this._lastWignerOut = isOut;
        this.wignerBadge.userData.updateText(
          isOut ? '外の友人：まだ2通り' : '中のあなた：キツネは左',
          isOut ? '#fbbf24' : '#0284c7',
          isOut ? 'rgba(10,16,30,0.9)' : 'rgba(255,255,255,0.95)',
          isOut ? '#fbbf24' : '#0284c7'
        );
      }
    }
  }
}
