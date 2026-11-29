// js/realms/quantum.js — Realm 02: 量子力学 (3 Focused Sub-Screens — Zero-Math, Real Shock!)
//   1) ① 覗き見で縞が消える : Interactive Double-Slit! Fire single photons -> zebra interference stripes appear;
//      flip the Peeping Eye ON and YOUR act of knowing immediately destroys the stripes into 2 plain blobs!
//   2) ② 見るまで未決定     : Red Fox exists simultaneously in 6 places (bench, tree, roof, walking through stone wall!)
//      when unobserved / looking away -> snaps to 1 solid fox the instant you look!
//   3) ③ 双子の宝箱         : Open your chest -> Owl or Golden Apple pops out & far chest snaps to exact opposite!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

const SUBS = [
  { id: 'slit', tab: '① 覗き見で縞が消える' },
  { id: 'fox', tab: '② 見るまで未決定' },
  { id: 'chest', tab: '③ 双子の宝箱' },
];

const FOX_SPOTS = [
  { pos: [0.0, 0.0, -2.5], rot: 0.2, clip: 'Idle', label: '道のまん中' },
  { pos: [-1.85, 0.44, -3.1], rot: 0.65, clip: 'Idle', label: 'ベンチの上' },
  { pos: [-2.3, 0.0, -4.8], rot: 1.2, clip: 'Walk', label: 'リンゴの木の下' },
  { pos: [0.2, 2.32, -5.8], rot: -0.3, clip: 'Idle', label: '家の屋根の上！' },
  { pos: [2.25, 0.0, -3.4], rot: -0.8, clip: 'Walk', tunnel: true, label: '壁をすり抜けた向こう側！' },
  { pos: [1.3, 0.0, -2.2], rot: -0.5, clip: 'Run', label: '街灯のそば' },
];

export class QuantumRealm {
  constructor(app) {
    this.app = app;
    this.id = 'quantum';
    this.shortLabel = '02 見ないと未決定';
    this.title = '02 // 見るまで世界は決まらない';
    this.group = new THREE.Group();

    this.subIdx = 0; // Start on ① Interactive Double-Slit Peeping Shock!
    this.peeping = false;
    this.fireRate = 0.65;
    this._fireAcc = 0;
    this._hitCount = 0;

    this.looking = false;
    this.gazeAuto = false;
    this.chosenIdx = 0;
    this.spread = 0.85;

    this.chestOpen = false;
    this.yoursIsOwl = true;
    this.chestDist = 0.5;
    this._lidAngle = 0;
    this._mixers = [];

    this._buildDoubleSlit();
    this._buildFoxCourtyard();
    this._buildTwinChests();
    this.setSub(0, false);
  }

  // ---- Sub-Screen 0: Interactive Double-Slit Peeping Experiment ----
  _buildDoubleSlit() {
    this.slitGroup = new THREE.Group();
    this.group.add(this.slitGroup);

    // Tall detection screen with live canvas showing individual photon hits building Zebra Stripes vs 2 Blobs!
    this.scrCanvas = document.createElement('canvas');
    this.scrCanvas.width = 512;
    this.scrCanvas.height = 256;
    this.scrCtx = this.scrCanvas.getContext('2d');
    this.scrTex = new THREE.CanvasTexture(this.scrCanvas);
    this.scrTex.colorSpace = THREE.SRGBColorSpace;
    this._clearScreen();

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.1),
      new THREE.MeshBasicMaterial({ map: this.scrTex, toneMapped: false })
    );
    screenMesh.position.set(0, 1.45, -4.6);
    const screenFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(4.24, 2.14, 0.05)),
      new THREE.LineBasicMaterial({ color: '#38bdf8' })
    );
    screenFrame.position.copy(screenMesh.position);
    this.slitGroup.add(screenMesh, screenFrame);

    // Barrier wall with TWO crisp open doorways (slits at x = -0.45 and +0.45) — translucent dark glass so zebra stripes stay clearly visible!
    const wallMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, transparent: true, opacity: 0.42 });
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.1, 0.14), wallMat);
    leftWall.position.set(-1.35, 1.45, -2.7);
    const midWall = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.1, 0.14), wallMat);
    midWall.position.set(0, 1.45, -2.7);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.1, 0.14), wallMat);
    rightWall.position.set(1.35, 1.45, -2.7);
    this.slitGroup.add(leftWall, midWall, rightWall);

    // Peeping Sensor Eye right beside the right slit (glows red when ON!)
    this.eyeGroup = new THREE.Group();
    this.eyeGroup.position.set(0.95, 2.35, -2.55);
    const eyeOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#ef4444' })
    );
    const eyeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.02, 10, 32),
      new THREE.MeshBasicMaterial({ color: '#fca5a5' })
    );
    this.eyeGroup.add(eyeOrb, eyeRing);
    this.eyeGroup.visible = false;
    this.slitGroup.add(this.eyeGroup);

    // Expanding wave rings (visible when NOT peeping) + flying particle marble (visible when peeping)
    this.waveRingL = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.24, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    this.waveRingR = this.waveRingL.clone();
    this.waveRingL.position.set(-0.45, 1.35, -2.7);
    this.waveRingR.position.set(0.45, 1.35, -2.7);
    this.slitGroup.add(this.waveRingL, this.waveRingR);

    this.flyPhoton = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    this.flyPhoton.position.set(0, 1.35, -1.2);
    this.slitGroup.add(this.flyPhoton);

    this.slitBadge = makeBadge('覗き見 OFF：1粒が波になり「しま模様」を作る！', {
      w: 1.75, h: 0.22, color: '#38bdf8', bg: 'rgba(10,16,30,0.88)', border: '#38bdf8', fontSize: 28,
    });
    this.slitBadge.position.set(0, 2.74, -4.6);
    this.slitGroup.add(this.slitBadge);
  }

  _clearScreen() {
    const c = this.scrCtx;
    c.fillStyle = '#090e1a';
    c.fillRect(0, 0, 512, 256);
    c.strokeStyle = 'rgba(148,163,184,0.18)';
    c.lineWidth = 1;
    for (let x = 32; x < 512; x += 64) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke();
    }
    this._hitCount = 0;
    this.scrTex.needsUpdate = true;
  }

  _firePhotonHit(count = 1) {
    const c = this.scrCtx;
    for (let n = 0; n < count; n++) {
      let xNorm = 0;
      if (this.peeping) {
        // 2 plain classical blobs behind the two slits!
        const slit = Math.random() < 0.5 ? -0.26 : 0.26;
        xNorm = slit + (Math.random() + Math.random() + Math.random() - 1.5) * 0.14;
      } else {
        // Rejection-sampled true Double-Slit Interference: cos^2(k*x) * sinc^2(x)
        for (let tries = 0; tries < 24; tries++) {
          const cand = (Math.random() * 2 - 1) * 0.92;
          const env = Math.exp(-cand * cand * 3.2);
          const stripes = Math.pow(Math.cos(cand * Math.PI * 5.5), 2);
          if (Math.random() < env * stripes) { xNorm = cand; break; }
        }
      }
      const px = (xNorm * 0.5 + 0.5) * 512;
      const py = 24 + Math.random() * 208;
      c.fillStyle = this.peeping ? 'rgba(251, 191, 36, 0.85)' : 'rgba(56, 189, 248, 0.85)';
      c.beginPath();
      c.arc(px, py, 3.2, 0, Math.PI * 2);
      c.fill();
      this._hitCount++;
    }
    this.scrTex.needsUpdate = true;
  }

  // ---- Sub-Screen 1: Unobserved Fox Courtyard ----
  _buildFoxCourtyard() {
    const assets = this.app.assets;
    this.foxGroup = new THREE.Group();
    this.group.add(this.foxGroup);

    const house = assets.spawn('house'); house.scale.setScalar(0.38); house.position.set(0.2, 0, -6.2);
    const bench = assets.spawn('bench'); bench.scale.setScalar(0.8); bench.position.set(-1.85, 0, -3.1); bench.rotation.y = 0.65;
    const tree = assets.spawn('apple_tree'); tree.scale.setScalar(0.85); tree.position.set(-2.5, 0, -5.0);
    const lamp = assets.spawn('lamp'); lamp.scale.setScalar(0.82); lamp.position.set(1.65, 0, -2.35);
    this.wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.35, 2.4),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.7 })
    );
    this.wall.position.set(1.75, 0.675, -3.4);
    this.foxGroup.add(house, bench, tree, lamp, this.wall);

    const solid = assets.spawnAnimated('fox', 'Idle', 0);
    this.solidFox = solid.root;
    this.solidFox.scale.setScalar(0.85);
    this.solidPlay = solid.play;
    if (solid.mixer) this._mixers.push(solid.mixer);
    this.solidFox.visible = false;
    this.foxGroup.add(this.solidFox);

    this.spotRing = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.46, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706', side: THREE.DoubleSide })
    );
    this.spotRing.position.y = 0.02;
    this.spotRing.visible = false;
    this.foxGroup.add(this.spotRing);

    this.foxBadge = makeBadge('ここ！', { w: 0.85, h: 0.18, color: '#b45309', fontSize: 34 });
    this.foxBadge.visible = false;
    this.foxGroup.add(this.foxBadge);

    this.ghostFoxes = FOX_SPOTS.map((sp, i) => {
      const g = assets.spawnAnimated('fox', sp.clip, i * 0.45);
      g.root.scale.setScalar(0.82);
      assets.makeGhost(g.root, i === 4 ? '#f59e0b' : '#0284c7', 0.45);
      g.root.position.set(...sp.pos);
      g.root.rotation.y = sp.rot;
      if (g.mixer) this._mixers.push(g.mixer);
      this.foxGroup.add(g.root);

      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.37, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      ripple.position.set(sp.pos[0], sp.pos[1] + 0.02, sp.pos[2]);
      this.foxGroup.add(ripple);

      return { root: g.root, ripple, spec: sp, phase: i * 1.05 };
    });
  }

  // ---- Sub-Screen 2: Entangled Twin Chests Across Distance ----
  _buildTwinChests() {
    const assets = this.app.assets;
    this.chestGroup = new THREE.Group();
    this.group.add(this.chestGroup);

    const makeChestNode = (x, z, tagText) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      const chest = assets.spawn('chest');
      chest.scale.setScalar(0.82);
      const lid = chest.getObjectByName('lid');

      const owlAnim = assets.spawnAnimated('owl', 'Fly', 0.2);
      owlAnim.root.scale.setScalar(1.0);
      owlAnim.root.position.y = 0.6;
      owlAnim.root.visible = false;
      if (owlAnim.mixer) this._mixers.push(owlAnim.mixer);

      const apple = assets.spawn('apple');
      apple.scale.setScalar(0.62);
      apple.position.y = 0.32;
      apple.visible = false;

      const badge = makeBadge(tagText, { w: 0.92, h: 0.18, color: '#0f172a', fontSize: 32 });
      badge.position.y = 1.28;

      grp.add(chest, owlAnim.root, apple, badge);
      this.chestGroup.add(grp);
      return { grp, lid, owl: owlAnim.root, apple, badge };
    };

    this.chestNear = makeChestNode(-1.1, -1.8, '手元の宝箱（未決定）');
    this.chestNear.grp.rotation.y = 0.35;
    this.chestFar = makeChestNode(1.6, -4.5, '遠くの双子箱（未決定）');
    this.chestFar.grp.rotation.y = -0.35;

    this.linkGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1.1, 0.35, -1.8),
      new THREE.Vector3(1.6, 0.35, -4.5),
    ]);
    this.linkLine = new THREE.Line(
      this.linkGeo,
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.7 })
    );
    this.chestGroup.add(this.linkLine);
  }

  setSub(idx, playSound = true) {
    this.subIdx = (idx + SUBS.length) % SUBS.length;
    const id = SUBS[this.subIdx].id;
    this.slitGroup.visible = id === 'slit';
    this.foxGroup.visible = id === 'fox';
    this.chestGroup.visible = id === 'chest';

    if (id === 'slit') {
      this._clearScreen();
      this._firePhotonHit(140); // pre-seed crisp pattern so user immediately sees zebra bands!
    }
    if (playSound) this.app.audio.chime(480 + this.subIdx * 90, true);
  }

  setLooking(lookNow) {
    if (lookNow === this.looking) return;
    this.looking = lookNow;
    if (this.looking) {
      let next = Math.floor(Math.random() * FOX_SPOTS.length);
      if (next === this.chosenIdx) next = (next + 1) % FOX_SPOTS.length;
      this.chosenIdx = next;
      const sp = FOX_SPOTS[this.chosenIdx];
      this.solidFox.position.set(...sp.pos);
      this.solidFox.rotation.y = sp.rot;
      this.solidPlay(sp.clip === 'Walk' ? 'Idle' : sp.clip);
      this.spotRing.position.set(sp.pos[0], sp.pos[1] + 0.02, sp.pos[2]);
      this.foxBadge.position.set(sp.pos[0], sp.pos[1] + 1.12, sp.pos[2]);
      this.foxBadge.userData.updateText(sp.label, '#b45309');
      this.app.audio.chime(784, true);
    } else {
      this.app.audio.chime(392, false);
    }
    this.solidFox.visible = this.looking;
    this.spotRing.visible = this.looking;
    this.foxBadge.visible = this.looking;
  }

  toggleChests() {
    this.chestOpen = !this.chestOpen;
    if (this.chestOpen) {
      this.yoursIsOwl = Math.random() < 0.5;
      this.chestNear.owl.visible = this.yoursIsOwl;
      this.chestNear.apple.visible = !this.yoursIsOwl;
      this.chestFar.owl.visible = !this.yoursIsOwl;
      this.chestFar.apple.visible = this.yoursIsOwl;
      this.chestNear.badge.userData.updateText(this.yoursIsOwl ? '手元：フクロウ！' : '手元：金のリンゴ！', '#0284c7');
      this.chestFar.badge.userData.updateText(!this.yoursIsOwl ? '遠く：フクロウ！' : '遠く：金のリンゴ！', '#d97706');
      this.app.audio.chime(660, true);
    } else {
      this.chestNear.owl.visible = this.chestNear.apple.visible = false;
      this.chestFar.owl.visible = this.chestFar.apple.visible = false;
      this.chestNear.badge.userData.updateText('手元の宝箱（未決定）', '#0f172a');
      this.chestFar.badge.userData.updateText('遠くの双子箱（未決定）', '#0f172a');
      this.app.audio.click(480);
    }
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
    const id = SUBS[this.subIdx].id;
    if (id === 'slit') this.fireRate = THREE.MathUtils.clamp(v, 0.05, 1.0);
    else if (id === 'fox') {
      this.spread = THREE.MathUtils.clamp(v, 0.1, 1.0);
      if (v < 0.18 && !this.looking) this.setLooking(true);
      else if (v > 0.25 && this.looking && !this.gazeAuto) this.setLooking(false);
    } else {
      this.chestDist = THREE.MathUtils.clamp(v, 0, 1);
    }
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
      this._firePhotonHit(180);
      this.slitBadge.userData.updateText(
        this.peeping ? '覗き見 ON：どちらを通ったか見た瞬間、しま模様が消えた！' : '覗き見 OFF：1粒が波になり「しま模様」を作る！',
        this.peeping ? '#ef4444' : '#38bdf8',
        'rgba(10,16,30,0.88)',
        this.peeping ? '#ef4444' : '#38bdf8'
      );
      this.app.audio.chime(this.peeping ? 360 : 740, !this.peeping);
    } else if (id === 'act:burst') {
      this._firePhotonHit(120);
      this.app.audio.click(640);
    } else if (id === 'act:look') {
      this.gazeAuto = false;
      this.setLooking(!this.looking);
      this.spread = this.looking ? 0.1 : 0.85;
    } else if (id === 'act:gaze') {
      this.gazeAuto = !this.gazeAuto;
      this.app.audio.click(640);
    } else if (id === 'act:chest') {
      this.toggleChests();
    } else if (id === 'act:next') {
      this.setSub(this.subIdx + 1, true);
    }
  }

  getUIState() {
    const id = SUBS[this.subIdx].id;
    const subTabs = SUBS.map((s, i) => ({ id: `sub:${s.id}`, label: s.tab, active: i === this.subIdx }));

    if (id === 'slit') {
      return {
        headline: this.peeping
          ? '「どっちの穴を通ったか」を覗いた瞬間、波のしま模様が消えて2本の塊に変わった！'
          : '1粒ずつ飛ばしているのに、見ないと2つの穴を同時に通って「しま模様」を作る！',
        subTabs,
        slider: { label: '粒を飛ばす速さ', value: this.fireRate, readout: `${this._hitCount} 粒命中` },
        actions: [
          { id: 'act:peep', label: this.peeping ? '🙈 覗き見センサーを消す' : '👁 穴を覗き見する！（縞が消える）', hot: true, active: this.peeping },
          { id: 'act:burst', label: '✦ 120粒まとめて飛ばす' },
          { id: 'act:next', label: '次へ：見るまで未決定 ▶' },
        ],
      };
    }

    if (id === 'fox') {
      const headline = this.looking
        ? `パッと見た瞬間、「${FOX_SPOTS[this.chosenIdx].label}」の1匹だけに決まった！`
        : '見ていない間、キツネは「屋根にも壁の向こうにも」同時に存在している';
      return {
        headline,
        subTabs,
        slider: { label: '世界の広がり', value: this.looking ? 0.08 : this.spread, readout: this.looking ? '1匹に確定' : '6か所に同時存在' },
        actions: [
          { id: 'act:look', label: this.looking ? '🙈 目を閉じる（分身する）' : '👁 パッと見る！（1匹に決まる）', hot: true, active: this.looking },
          { id: 'act:gaze', label: this.gazeAuto ? '👀 よそ見連動 ON' : '👀 よそ見連動 OFF', active: this.gazeAuto },
          { id: 'act:next', label: '次へ：双子の宝箱 ▶' },
        ],
      };
    }

    return {
      headline: this.chestOpen
        ? 'いくら離しても、手元を開けた瞬間に「遠くの箱」も反対の中身に決まる—最初から1つだった！'
        : '2つの宝箱を遠くへ引き離してから、手元の箱を開けてみよう',
      subTabs,
      slider: { label: '2つの箱の距離', value: this.chestDist, readout: `${Math.round(3 + this.chestDist * 97)} m（宇宙の果てまで）` },
      actions: [
        { id: 'act:chest', label: this.chestOpen ? '🎁 宝箱をとじる' : '🎁 手元の宝箱をあける！', hot: true, active: this.chestOpen },
        { id: 'act:next', label: '最初へ：二重スリット ▶' },
      ],
    };
  }

  update(dt, t, input) {
    for (const m of this._mixers) m.update(dt);
    const id = SUBS[this.subIdx].id;

    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      if (h.triggerDown && !this.app.lastHudHit) {
        this.onAction(id === 'slit' ? 'act:peep' : id === 'fox' ? 'act:look' : 'act:chest');
        h.haptic(0.5, 35);
      }
    }

    if (id === 'slit') {
      this.app.env.state.darkTarget = 0.88;
      this._fireAcc += dt * (4 + this.fireRate * 40);
      if (this._fireAcc >= 1) {
        const n = Math.min(8, Math.floor(this._fireAcc));
        this._fireAcc -= n;
        if (this._hitCount < 1400) this._firePhotonHit(n);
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
    } else if (id === 'fox') {
      this.app.env.state.darkTarget = this.looking ? 0.0 : 0.42;
      if (this.gazeAuto) {
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(input.headQuat);
        this.setLooking(fwd.dot(new THREE.Vector3(0, 0, -1)) > 0.86);
      }
      this.ghostFoxes.forEach((gf) => {
        gf.root.visible = !this.looking;
        gf.ripple.visible = !this.looking;
        if (!this.looking) {
          if (gf.spec.tunnel) {
            gf.root.position.x = 1.75 + Math.sin(t * 1.5) * 0.85;
            gf.root.rotation.y = Math.cos(t * 1.5) >= 0 ? Math.PI / 2 : -Math.PI / 2;
          }
          const pulse = (t * 0.9 + gf.phase) % 1;
          gf.ripple.scale.setScalar(0.7 + pulse * 1.4 * this.spread);
          gf.ripple.material.opacity = (1 - pulse) * 0.5;
        }
      });
    } else {
      this.app.env.state.darkTarget = 0.25;
      const farX = THREE.MathUtils.lerp(1.2, 4.2, this.chestDist);
      const farZ = THREE.MathUtils.lerp(-3.2, -9.5, this.chestDist);
      this.chestFar.grp.position.set(farX, 0, farZ);
      const posArr = this.linkGeo.attributes.position.array;
      posArr[3] = farX; posArr[5] = farZ;
      this.linkGeo.attributes.position.needsUpdate = true;

      this._lidAngle = THREE.MathUtils.lerp(this._lidAngle, this.chestOpen ? -1.45 : 0, Math.min(1, dt * 8));
      if (this.chestNear.lid) this.chestNear.lid.rotation.x = this._lidAngle;
      if (this.chestFar.lid) this.chestFar.lid.rotation.x = this._lidAngle;
      if (this.chestOpen) {
        this.chestNear.apple.rotation.y = t * 1.5;
        this.chestFar.apple.rotation.y = -t * 1.5;
      }
    }
  }
}
