// js/realms/headless.js — SECRET REALM S2: ダグラス・E・ハーディング「頭がない」体感
// Unlocked ONLY via VR/PC debug command.
// Warm sunlit low-poly mountain terrace with Apple Trees, Red Fox, Standing Mirror, Cafe Table, and a Friendly Person:
// 1) Look down: your own body (jacket, arms, legs) ends at an open collar with ZERO head!
// 2) 4-Stop Pointing Hand (Tree/Fox -> Mirror 2m away -> Your Chest -> 180° back at YOUR OWN EYES = 0cm Open Sky & World!)
// 3) Face-to-No-Face Paper Tube with the person across the table!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

export class HeadlessRealm {
  constructor(app) {
    this.app = app;
    this.id = 'headless';
    this.secret = true;
    this.shortLabel = 'S2 頭がない';
    this.title = 'SECRET S2 // ダグラス・ハーディング：いま見ているここに頭はない';
    this.group = new THREE.Group();

    this.mode = 'point'; // 'point' | 'tube'
    this.val = 0.0;
    this.targetVal = 0.0;
    this._mixers = [];

    this._buildTerraceWorld();
    this._buildHeadlessBody();
    this._buildMirror();
    this._buildPointingHand();
    this._buildPaperTube();
    this.setMode('point');
  }

  _buildTerraceWorld() {
    const assets = this.app.assets;

    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5, 4.7, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.75 })
    );
    stone.position.y = -0.03;
    this.group.add(stone);

    // Distant serene snow-capped peaks
    const mtnMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, flatShading: true });
    for (const pk of [[-12, -24, 9.5, 11.5], [-3, -26, 10.5, 13.8], [6, -25, 9.8, 12.2], [14, -22, 8.5, 9.6]]) {
      const [x, z, r, h] = pk;
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mtnMat);
      m.position.set(x, h * 0.42, z);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.355, h * 0.34, 6), snowMat);
      cap.position.set(x, h * 0.755, z);
      this.group.add(m, cap);
    }

    // Real Low-Poly Apple Trees, Bench, and resting Red Fox!
    const treeL = assets.spawn('apple_tree');
    treeL.scale.setScalar(0.85);
    treeL.position.set(-2.9, 0, -4.4);
    const treeR = assets.spawn('apple_tree');
    treeR.scale.setScalar(0.95);
    treeR.position.set(2.5, 0, -4.0);
    const bench = assets.spawn('bench');
    bench.scale.setScalar(0.75);
    bench.position.set(2.2, 0, -2.8);
    bench.rotation.y = -0.65;

    const foxAnim = assets.spawnAnimated('fox', 'Idle', 0.2);
    foxAnim.root.scale.setScalar(0.85);
    foxAnim.root.position.set(1.55, 0, -3.1);
    foxAnim.root.rotation.y = -0.5;
    if (foxAnim.mixer) this._mixers.push(foxAnim.mixer);

    this.group.add(treeL, treeR, bench, foxAnim.root);
  }

  // First-person headless body directly beneath your viewpoint (look down -> torso, legs, open collar, NO head!)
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
    // Open golden ring right at the collar showing empty sky where a head is imagined to be!
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.008, 10, 36).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706' })
    );
    collar.position.set(0, -0.22, 0.05);

    this.bodyGroup.add(chest, shoulders, legL, legR, collar);
    this.group.add(this.bodyGroup);
  }

  // Real Polyfork Standing Dressing Mirror 2m to the left — showing your face ONLY exists 2m away in glass!
  _buildMirror() {
    const assets = this.app.assets;
    this.mirrorGroup = new THREE.Group();
    this.mirrorGroup.position.set(-1.85, 0, -2.05);
    this.mirrorGroup.rotation.y = 0.62;

    const mirror = assets.spawn('mirror');
    mirror.scale.setScalar(1.18);
    // Reflected person rendered flat on the front mirror glass plane (2m away from you!)
    const refl = assets.spawn('adult');
    refl.scale.set(0.84, 0.84, 0.14);
    refl.position.set(0, 0.08, 0.055);

    const badge = makeBadge('鏡の顔（2m向こうにあるだけ）', { w: 1.05, h: 0.19, color: '#0284c7', fontSize: 30 });
    badge.position.set(0, 2.12, 0.06);

    this.mirrorGroup.add(mirror, refl, badge);
    this.group.add(this.mirrorGroup);
  }

  // Sculpted 3D Pointing Hand moving smoothly across 4 unmistakable targets:
  // 0.0 (Tree & Fox) -> 0.33 (Mirror 2m away) -> 0.66 (Your own Chest) -> 1.0 (180° straight into YOUR OWN EYES = 0cm!)
  _buildPointingHand() {
    this.pointGroup = new THREE.Group();
    this.group.add(this.pointGroup);

    this.handRig = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: '#f3dcc4', roughness: 0.45 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.6 });
    // Note: Object3D.lookAt() points +Z toward target, so extend finger & golden ray along +Z!
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.09, 16).rotateX(Math.PI / 2), cuffMat);
    cuff.position.z = -0.07;
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.045, 0.095), skinMat);
    const indexFinger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.13, 14).rotateX(Math.PI / 2), skinMat);
    indexFinger.position.set(-0.02, 0.008, 0.1);
    const tipDot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), new THREE.MeshBasicMaterial({ color: '#d97706' }));
    tipDot.position.set(-0.02, 0.008, 0.175);

    const ray = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.02, 0.008, 0.18), new THREE.Vector3(-0.02, 0.008, 1.55)]),
      new THREE.LineBasicMaterial({ color: '#d97706', transparent: true, opacity: 0.82 })
    );
    this.handRig.add(cuff, palm, indexFinger, tipDot, ray);
    this.pointGroup.add(this.handRig);

    // Wide golden clarity halo that blooms around your entire field of view when pointing at 0.00m HERE!
    this.openHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.014, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.0 })
    );
    this.openHalo.position.set(0, 1.54, -1.05);
    this.pointGroup.add(this.openHalo);
  }

  // Face-to-No-Face Paper Tube across the Cafe Table with a Friendly Person!
  _buildPaperTube() {
    const assets = this.app.assets;
    this.tubeGroup = new THREE.Group();
    this.group.add(this.tubeGroup);

    const table = assets.spawn('table');
    table.position.set(0, 0, -1.35);
    const person = assets.spawn('adult');
    person.position.set(0, 0, -2.05);
    this.tubeGroup.add(table, person);

    this.tubeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 1.38, 36, 1, true).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#fffbeb', roughness: 0.7, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.tubeMesh.position.set(0, 1.54, -1.1);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.009, 10, 48), new THREE.MeshBasicMaterial({ color: '#d97706' }));
    rim.position.z = 0.69;
    this.tubeMesh.add(rim);
    this.tubeGroup.add(this.tubeMesh);
  }

  setMode(m) {
    this.mode = m;
    this.pointGroup.visible = m === 'point';
    this.tubeGroup.visible = m === 'tube';
    this.targetVal = 0.0;
    this.val = 0.0;
    this.app.audio.chime(m === 'point' ? 528 : 659, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.skyHorizon.set('#f8fafc');
    this.app.env.state.skyZenith.set('#bae6fd');
    this.app.audio.setAtmosphere({ baseFreq: 130.8, cutoff: 300, shimmer: 0.28, shimmerFreq: 528 });
  }

  exit() {}

  setSlider(v) {
    this.targetVal = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:self') {
      this.setMode('point');
      this.targetVal = this.val > 0.85 ? 0.0 : 1.0;
      this.app.audio.chime(this.targetVal > 0.5 ? 784 : 440, true);
    } else if (id === 'act:step') {
      if (this.mode !== 'point') this.setMode('point');
      const stops = [0.0, 0.34, 0.67, 1.0];
      const next = stops.find((s) => s > this.targetVal + 0.12) ?? 0.0;
      this.targetVal = next;
      this.app.audio.click(520 + next * 320);
    } else if (id === 'act:tube') {
      if (this.mode === 'tube') this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
      else { this.setMode('tube'); this.targetVal = 0.92; }
    }
  }

  getUIState() {
    const k = this.val;
    if (this.mode === 'tube') {
      return {
        headline: k > 0.55
          ? '筒の向こう端には「相手の顔」。こちら端（0cm）は完全に空っぽの窓！'
          : '向かいの人と紙の筒をのぞき込んでみよう',
        slider: { label: '筒をのぞく', value: this.targetVal, readout: k > 0.55 ? '0cm 空っぽの窓' : '外から見る' },
        actions: [
          { id: 'act:self', label: '👆 指差し実験へ戻る' },
          { id: 'act:tube', label: k > 0.55 ? '◎ 筒から離れる' : '◎ 筒をのぞき込む！', hot: true, active: true },
        ],
      };
    }

    let headline = '① 外の木とキツネを指差す：そこには「色と形のあるモノ」がある';
    let readout = '① 外のモノ';
    if (k > 0.84) {
      headline = '④ 自分の顔の方を指差す：0cmのここには頭も目もなく、山と空が広がるだけ！';
      readout = '④ ここ（頭がない！）';
    } else if (k > 0.52) {
      headline = '③ 自分の胸と足を指差す：下を見れば服と体がある（でも首から上は空っぽ！）';
      readout = '③ 自分の胸・足';
    } else if (k > 0.2) {
      headline = '② 横の鏡を指差す：あなたの「顔」があるのは、2m向こうのガラスの中だけ';
      readout = '② 2m先の鏡';
    }

    return {
      headline,
      slider: { label: '指差す場所', value: this.targetVal, readout },
      actions: [
        { id: 'act:step', label: '👆 次の場所を指差す' },
        { id: 'act:self', label: k > 0.84 ? '👆 外を指し直す' : '👇 いま見ている「ここ」を指す！', hot: true, active: k > 0.84 },
        { id: 'act:tube', label: '◎ ふたりで筒をのぞく' },
      ],
    };
  }

  update(dt, t, input) {
    for (const m of this._mixers) m.update(dt);

    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetVal = THREE.MathUtils.clamp(this.targetVal + stickY * dt * 0.45, 0, 1);

    // VR Magic: Bringing YOUR OWN real hand close to your face (<38cm) immediately points at 0.00m Headless Clarity!
    let handNearFace = false;
    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      if (this.mode === 'point' && h.pos.distanceTo(input.head) < 0.38) handNearFace = true;
      if (h.triggerDown && !this.app.lastHudHit) {
        this.onAction(this.mode === 'point' ? 'act:step' : 'act:tube');
        h.haptic(0.4, 28);
      }
    }

    const goal = handNearFace ? 1.0 : this.targetVal;
    this.val = THREE.MathUtils.lerp(this.val, goal, Math.min(1, dt * 5));
    const k = this.val;

    // Anchor headless first-person torso directly under viewer's head
    const headLocal = this.group.worldToLocal(input.head.clone());
    this.bodyGroup.position.copy(headLocal);

    if (this.mode === 'point') {
      // Smoothly aim the 3D Pointing Hand across the 4 experiential targets!
      let targetLook;
      let handPos;
      if (k < 0.33) {
        const u = k / 0.33;
        handPos = new THREE.Vector3(THREE.MathUtils.lerp(0.28, -0.25, u), 1.38, -0.78);
        targetLook = new THREE.Vector3().lerpVectors(new THREE.Vector3(1.55, 0.9, -3.1), new THREE.Vector3(-1.85, 1.35, -2.05), u);
      } else if (k < 0.67) {
        const u = (k - 0.33) / 0.34;
        handPos = new THREE.Vector3(THREE.MathUtils.lerp(-0.25, 0.12, u), THREE.MathUtils.lerp(1.38, 1.25, u), -0.72);
        targetLook = new THREE.Vector3().lerpVectors(new THREE.Vector3(-1.85, 1.35, -2.05), new THREE.Vector3(0, 0.85, 0.05), u);
      } else {
        const u = (k - 0.67) / 0.33;
        handPos = new THREE.Vector3(THREE.MathUtils.lerp(0.12, 0.0, u), THREE.MathUtils.lerp(1.25, 1.48, u), THREE.MathUtils.lerp(-0.72, -0.46, u));
        targetLook = new THREE.Vector3().lerpVectors(new THREE.Vector3(0, 0.85, 0.05), headLocal.clone().add(new THREE.Vector3(0, 0, 0.15)), u);
      }
      this.handRig.position.copy(handPos);
      this.handRig.lookAt(targetLook);

      this.openHalo.material.opacity = THREE.MathUtils.smoothstep(k, 0.78, 1.0) * 0.65;
      this.openHalo.scale.setScalar(0.75 + k * 0.45);
    } else {
      // Slide paper tube right up to viewer's open window!
      this.tubeMesh.position.z = THREE.MathUtils.lerp(-1.15, -0.35, k);
    }
  }
}
