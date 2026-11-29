// js/realms/quantum.js — Realm 02: 見ないと決まらない世界 (Zero-Jargon Embodied Quantum Mechanics)
// 1) Look Away / Close Eyes -> A living Red Fox dissolves into 6 simultaneous foxes (on bench, under tree, on house roof, AND walking straight through a solid stone wall!).
//    Look! -> SNAP! Reality immediately picks ONE solid Red Fox in ONE spot!
// 2) Twin Hinged Treasure Chests: Open yours -> Snowy Owl or Golden Apple pops out, and the far chest INSTANTLY opens with the opposite!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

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
    this.title = '02 // 見るまで場所は決まらない';
    this.group = new THREE.Group();

    this.looking = false; // start UNOBSERVED so user immediately sees 6 simultaneous ghost foxes!
    this.gazeAuto = false; // optional VR/PC head-turn auto-look mode
    this.chosenIdx = 0;
    this.spread = 0.85;
    this.chestOpen = false;
    this.yoursIsOwl = true;
    this._lidAngle = 0;
    this._mixers = [];

    this._buildCourtyard();
    this._buildQuantumFoxes();
    this._buildEntangledChests();
  }

  _buildCourtyard() {
    const assets = this.app.assets;

    const house = assets.spawn('house');
    house.scale.setScalar(0.38);
    house.position.set(0.2, 0, -6.2);
    this.group.add(house);

    const bench = assets.spawn('bench');
    bench.scale.setScalar(0.8);
    bench.position.set(-1.85, 0, -3.1);
    bench.rotation.y = 0.65;
    this.group.add(bench);

    const tree = assets.spawn('apple_tree');
    tree.scale.setScalar(0.85);
    tree.position.set(-2.5, 0, -5.0);
    this.group.add(tree);

    const lamp = assets.spawn('lamp');
    lamp.scale.setScalar(0.82);
    lamp.position.set(1.65, 0, -2.35);
    this.group.add(lamp);

    // Solid Stone Wall on the right (no door — yet a ghost fox walks right through it via Quantum Tunneling!)
    this.wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.35, 2.4),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.7 })
    );
    this.wall.position.set(1.75, 0.675, -3.4);
    this.group.add(this.wall);
  }

  _buildQuantumFoxes() {
    const assets = this.app.assets;

    // 1 Solid Real Fox (shown ONLY when you look!)
    const solid = assets.spawnAnimated('fox', 'Idle', 0);
    this.solidFox = solid.root;
    this.solidFox.scale.setScalar(0.85);
    this.solidPlay = solid.play;
    if (solid.mixer) this._mixers.push(solid.mixer);
    this.solidFox.visible = false;
    this.group.add(this.solidFox);

    // Crisp golden ring under the solid fox when observed
    this.spotRing = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.46, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706', side: THREE.DoubleSide })
    );
    this.spotRing.position.y = 0.02;
    this.spotRing.visible = false;
    this.group.add(this.spotRing);

    this.foxBadge = makeBadge('ここ！', { w: 0.68, h: 0.16, color: '#b45309', fontSize: 36 });
    this.foxBadge.visible = false;
    this.group.add(this.foxBadge);

    // 6 Translucent Shimmering Ghost Foxes (shown simultaneously when NOT looking!)
    this.ghostFoxes = FOX_SPOTS.map((sp, i) => {
      const g = assets.spawnAnimated('fox', sp.clip, i * 0.45);
      g.root.scale.setScalar(0.82);
      assets.makeGhost(g.root, i === 4 ? '#f59e0b' : '#0284c7', 0.42);
      g.root.position.set(...sp.pos);
      g.root.rotation.y = sp.rot;
      if (g.mixer) this._mixers.push(g.mixer);
      this.group.add(g.root);

      //Expanding probability water ripple under each ghost fox
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.37, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      ripple.position.set(sp.pos[0], sp.pos[1] + 0.02, sp.pos[2]);
      this.group.add(ripple);

      return { root: g.root, ripple, spec: sp, phase: i * 1.05 };
    });
  }

  _buildEntangledChests() {
    const assets = this.app.assets;

    const makeChestNode = (x, z, tagText) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      const chest = assets.spawn('chest');
      chest.scale.setScalar(0.75);
      const lid = chest.getObjectByName('lid');

      const owlAnim = assets.spawnAnimated('owl', 'Fly', 0.2);
      owlAnim.root.scale.setScalar(0.95);
      owlAnim.root.position.y = 0.55;
      owlAnim.root.visible = false;
      if (owlAnim.mixer) this._mixers.push(owlAnim.mixer);

      const apple = assets.spawn('apple');
      apple.scale.setScalar(0.55);
      apple.position.y = 0.28;
      apple.visible = false;

      const badge = makeBadge(tagText, { w: 0.66, h: 0.15, color: '#0f172a', fontSize: 32 });
      badge.position.y = 1.18;

      grp.add(chest, owlAnim.root, apple, badge);
      this.group.add(grp);
      return { grp, lid, owl: owlAnim.root, apple, badge };
    };

    this.chestNear = makeChestNode(-1.12, -1.55, '手元の宝箱');
    this.chestNear.grp.rotation.y = 0.45;
    this.chestFar = makeChestNode(-3.2, -5.8, '遠くの双子箱');
    this.chestFar.grp.rotation.y = 0.35;

    // Subtle glowing thread linking the two twin chests
    const pts = [new THREE.Vector3(-1.12, 0.35, -1.55), new THREE.Vector3(-3.2, 0.35, -5.8)];
    this.linkLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55 })
    );
    this.group.add(this.linkLine);
  }

  setLooking(lookNow) {
    if (lookNow === this.looking) return;
    this.looking = lookNow;
    if (this.looking) {
      // Pick a new random spot weighted so every click surprises you (bench, roof, beyond wall, tree...)!
      let next = Math.floor(Math.random() * FOX_SPOTS.length);
      if (next === this.chosenIdx) next = (next + 1) % FOX_SPOTS.length;
      this.chosenIdx = next;
      const sp = FOX_SPOTS[this.chosenIdx];
      this.solidFox.position.set(...sp.pos);
      this.solidFox.rotation.y = sp.rot;
      this.solidPlay(sp.clip === 'Walk' ? 'Idle' : sp.clip);

      this.spotRing.position.set(sp.pos[0], sp.pos[1] + 0.02, sp.pos[2]);
      this.foxBadge.position.set(sp.pos[0], sp.pos[1] + 1.05, sp.pos[2]);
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
      // Instant opposite across space!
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
    this.looking = false;
    this.solidFox.visible = this.spotRing.visible = this.foxBadge.visible = false;
    this.app.audio.setAtmosphere({ baseFreq: 130.8, cutoff: 280, shimmer: 0.22, shimmerFreq: 528 });
  }

  exit() {}

  setSlider(v) {
    this.spread = THREE.MathUtils.clamp(v, 0.1, 1.0);
    if (v < 0.18 && !this.looking) this.setLooking(true);
    else if (v > 0.25 && this.looking && !this.gazeAuto) this.setLooking(false);
  }

  onAction(id) {
    if (id === 'act:look') {
      this.gazeAuto = false;
      this.setLooking(!this.looking);
      this.spread = this.looking ? 0.1 : 0.85;
    } else if (id === 'act:gaze') {
      this.gazeAuto = !this.gazeAuto;
      this.app.audio.click(640);
    } else if (id === 'act:chest') {
      this.toggleChests();
    }
  }

  getUIState() {
    let headline = '見ていない間、キツネは「屋根にも壁の向こうにも」同時にいる';
    if (this.looking) {
      headline = `パッと見た瞬間、「${FOX_SPOTS[this.chosenIdx].label}」の1匹だけに決まった！`;
    } else if (this.gazeAuto) {
      headline = 'よそ見すると分身し、正面を向くと1匹に決まる！';
    }

    return {
      headline,
      slider: {
        label: '世界の広がり',
        value: this.looking ? 0.08 : this.spread,
        readout: this.looking ? '1匹に確定' : '6か所に同時存在',
      },
      actions: [
        { id: 'act:look', label: this.looking ? '🙈 目を閉じる（分身する）' : '👁 パッと見る！（1匹に決まる）', hot: true, active: this.looking },
        { id: 'act:chest', label: this.chestOpen ? '🎁 宝箱をとじる' : '🎁 ふたごの宝箱をあける', active: this.chestOpen },
        { id: 'act:gaze', label: this.gazeAuto ? '👀 よそ見連動 ON' : '👀 よそ見連動 OFF', active: this.gazeAuto },
      ],
    };
  }

  update(dt, t, input) {
    for (const m of this._mixers) m.update(dt);

    // Optional real head-gaze quantum collapse: look away (>26°) -> wave ghosts; look at yard -> solid fox!
    if (this.gazeAuto) {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(input.headQuat);
      const toYard = new THREE.Vector3(0, 0, -1);
      const lookingAtYard = fwd.dot(toYard) > 0.86;
      this.setLooking(lookingAtYard);
    }

    // VR hands: touch chest to open, or press trigger to blink/look!
    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      if (h.triggerDown && !this.app.lastHudHit) {
        if (h.pos.distanceTo(this.chestNear.grp.position) < 0.75) {
          this.toggleChests();
        } else {
          this.gazeAuto = false;
          this.setLooking(!this.looking);
        }
        h.haptic(0.5, 35);
      }
    }

    // Subtle twilight mood when unobserved, crisp daylight when observed!
    this.app.env.state.darkTarget = this.looking ? 0.0 : 0.42;

    // Ghost foxes gentle motion & quantum tunneling straight through the solid stone wall!
    this.ghostFoxes.forEach((gf) => {
      gf.root.visible = !this.looking;
      gf.ripple.visible = !this.looking;
      if (!this.looking) {
        if (gf.spec.tunnel) {
          // Walk smoothly back and forth RIGHT THROUGH the solid stone wall at x = 1.75!
          gf.root.position.x = 1.75 + Math.sin(t * 1.5) * 0.85;
          gf.root.rotation.y = Math.cos(t * 1.5) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        const pulse = (t * 0.9 + gf.phase) % 1;
        gf.ripple.scale.setScalar(0.7 + pulse * 1.4 * this.spread);
        gf.ripple.material.opacity = (1 - pulse) * 0.5;
        gf.root.userData.ghostMat.opacity = 0.28 + 0.18 * Math.sin(t * 3 + gf.phase);
      }
    });

    // Animate hinged chest lids smoothly
    const targetLid = this.chestOpen ? -1.15 : 0.0;
    this._lidAngle = THREE.MathUtils.lerp(this._lidAngle, targetLid, Math.min(1, dt * 8));
    if (this.chestNear.lid) this.chestNear.lid.rotation.x = this._lidAngle;
    if (this.chestFar.lid) this.chestFar.lid.rotation.x = this._lidAngle;
    if (this.chestOpen) {
      this.chestNear.apple.rotation.y = t * 1.5;
      this.chestFar.apple.rotation.y = t * 1.5;
    }
  }
}
