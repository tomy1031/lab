// js/realms/noos.js — SECRET REALM S1: ヌース（奥行きと内外の反転）
// Unlocked ONLY via VR/PC debug command. Zero esoteric jargon (no ψ numbers!).
// Grounded in a real Cafe Table, Coffee Cup, Facing Person, House, Tree, and Lighthouse:
// 1) Turn a 2-meter Pole toward your own nose -> Watch "2 meters of Depth" collapse into a 0cm SINGLE DOT!
// 2) Step into the Facing Person's Eyes -> Watch YOUR invisible dot-of-depth become THEIR wide horizontal line!
// 3) Flip Inside-Out -> Dissolve the "tiny head cage" and feel the entire town & sky wrap inside YOUR own seeing!
import * as THREE from 'three';
import { makeBadge } from '../hud3d.js';

export class NoosRealm {
  constructor(app) {
    this.app = app;
    this.id = 'noos';
    this.secret = true;
    this.shortLabel = 'S1 ヌース反転';
    this.title = 'SECRET S1 // ヌース：奥行きと内・外の反転';
    this.group = new THREE.Group();

    this.stage = new THREE.Group();
    this.group.add(this.stage);

    this.mode = 'rod'; // 'rod' | 'swap' | 'insideout'
    this.val = 0.0;
    this.targetVal = 0.0;

    this._buildEverydayCafe();
    this._buildDepthRod();
    this._buildInsideOutWorld();
    this.setMode('rod');
  }

  _buildEverydayCafe() {
    const assets = this.app.assets;
    this.cafeGroup = new THREE.Group();
    this.stage.add(this.cafeGroup);

    // Cafe Table & Coffee Cup right at midpoint z = -1.7
    const table = assets.spawn('table');
    table.scale.setScalar(1.05);
    table.position.set(0, 0, -1.7);
    const cup = assets.spawn('cup');
    cup.scale.setScalar(1.35);
    cup.position.set(0, 0.83, -1.7);
    this.cafeGroup.add(table, cup);

    // Facing Person ("相手") at z = -3.4 looking straight at you (+Z)
    this.otherPerson = assets.spawn('adult');
    this.otherPerson.position.set(0, 0, -3.4);
    this.cafeGroup.add(this.otherPerson);

    // Avatar standing at YOUR spot (z = 0, hidden when you are in your own eyes, visible when you fly into the Other Person's eyes!)
    this.selfAvatar = assets.spawn('child');
    this.selfAvatar.scale.setScalar(1.15);
    this.selfAvatar.position.set(0, 0, 0.15);
    this.selfAvatar.rotation.y = Math.PI;
    this.selfAvatar.visible = false;
    this.cafeGroup.add(this.selfAvatar);

    // Background everyday landmarks aligned along your line of sight (-Z)
    const tree = assets.spawn('apple_tree');
    tree.scale.setScalar(0.75);
    tree.position.set(-2.6, 0, -5.2);
    const house = assets.spawn('house');
    house.scale.setScalar(0.38);
    house.position.set(3.2, 0, -6.5);
    house.rotation.y = -0.5;
    const lh = assets.spawn('lighthouse');
    lh.scale.setScalar(0.38);
    lh.position.set(0, 0, -14.0);
    this.cafeGroup.add(tree, house, lh);
  }

  // ---- Discovery 1 & 2: The 2-Meter Measuring Rod that vanishes into a SINGLE DOT when turned into Depth! ----
  _buildDepthRod() {
    this.rodGroup = new THREE.Group();
    // Place exactly at eye level (y = 1.56) so pointing straight at camera (0, 1.56, 0.55) collapses 2m into ONE DOT!
    this.rodGroup.position.set(0, 1.54, -1.7);
    this.stage.add(this.rodGroup);

    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 2.0, 16).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706' })
    );
    const capGeo = new THREE.SphereGeometry(0.055, 16, 12);
    const capL = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: '#0284c7' }));
    capL.position.x = -1.0;
    const capR = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: '#dc2626' }));
    capR.position.x = 1.0;
    this.rodGroup.add(bar, capL, capR);

    this.rodBadge = makeBadge('横に向けると「2mの長さ」が見える', { w: 1.25, h: 0.2, color: '#0284c7', fontSize: 32 });
    this.rodBadge.position.set(0, 2.02, -1.7);
    this.stage.add(this.rodBadge);
  }

  // ---- Discovery 3: Dissolving the "Skull Cage" & Inverting Outside Town into Your Own Inner Sphere! ----
  _buildInsideOutWorld() {
    const assets = this.app.assets;
    this.invGroup = new THREE.Group();
    this.group.add(this.invGroup);

    // Translucent "Skull / Brain Cage" around the viewer ("自分の頭の中に意識が閉じ込められている思い込み")
    this.skullCage = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#475569', wireframe: true, transparent: true, opacity: 0.35 })
    );
    this.skullCage.position.set(0, 1.56, 0.35);
    this.invGroup.add(this.skullCage);

    // Ring of everyday town objects (Houses, Trees, Lamps, Benches) that Conformal-Invert from "Outside You" to "Inside Your Awareness Sphere"!
    this.invItems = [];
    const keys = ['house', 'apple_tree', 'lamp', 'bench', 'clock_tower', 'sapling'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const key = keys[i % keys.length];
      const m = assets.spawn(key);
      const baseScale = key === 'house' ? 0.22 : key === 'clock_tower' ? 0.18 : 0.45;
      m.scale.setScalar(baseScale);
      this.invGroup.add(m);
      this.invItems.push({ mesh: m, a, baseScale });
    }

    // Luminous Golden Sphere of Awareness expanding from tiny center to embrace the entire world!
    this.awareSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 32, 24),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', wireframe: true, transparent: true, opacity: 0.22 })
    );
    this.awareSphere.position.set(0, 1.5, -1.7);
    this.invGroup.add(this.awareSphere);
  }

  setMode(m) {
    this.mode = m;
    this.cafeGroup.visible = m !== 'insideout';
    this.rodGroup.visible = m !== 'insideout';
    this.rodBadge.visible = m !== 'insideout';
    this.invGroup.visible = m === 'insideout';
    this.targetVal = 0.0;
    this.val = 0.0;
    this.stage.position.set(0, 0, 0);
    this.stage.rotation.set(0, 0, 0);
    this.selfAvatar.visible = false;
    this.app.audio.chime(m === 'rod' ? 528 : m === 'swap' ? 660 : 784, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.audio.setAtmosphere({ baseFreq: 108, cutoff: 260, shimmer: 0.25, shimmerFreq: 528 });
  }

  exit() {
    this.app.env.state.inversion = 0;
  }

  setSlider(v) {
    this.targetVal = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:rod') {
      if (this.mode === 'rod') this.targetVal = this.targetVal > 0.5 ? 0 : 1;
      else { this.setMode('rod'); this.targetVal = 1.0; }
    } else if (id === 'act:swap') {
      if (this.mode === 'swap') this.targetVal = this.targetVal > 0.5 ? 0 : 1;
      else { this.setMode('swap'); this.targetVal = 1.0; }
    } else if (id === 'act:insideout') {
      if (this.mode === 'insideout') this.targetVal = this.targetVal > 0.5 ? 0 : 1;
      else { this.setMode('insideout'); this.targetVal = 1.0; }
    }
  }

  getUIState() {
    const k = this.val;
    if (this.mode === 'rod') {
      return {
        headline: k > 0.75
          ? '2mの棒を自分の目に向けると、長さは消えて「0cmの1点」になる！'
          : '横に向けると2mある棒を、自分の目の方向（奥行き）へ向けてみよう',
        slider: { label: '棒の向き（幅 ↔ 奥行）', value: this.targetVal, readout: k > 0.8 ? '0cm の点！' : '横幅 2.0m' },
        actions: [
          { id: 'act:rod', label: k > 0.5 ? '↔ 横（幅）へ戻す' : '● 自分に向ける（点に消える）', hot: true, active: true },
          { id: 'act:swap', label: '⇄ 相手の目に入る' },
          { id: 'act:insideout', label: '🌐 内と外を裏返す' },
        ],
      };
    }
    if (this.mode === 'swap') {
      return {
        headline: k > 0.7
          ? '相手の目に入ると、あなたには「点」だった奥行きが「横の長さ」として現れる！'
          : 'あなたの奥行き（見えない線）を、横と相手の目から見てみよう',
        slider: { label: '自分の目 ↔ 相手の目', value: this.targetVal, readout: k > 0.8 ? '相手の目' : k > 0.3 ? '横から見る' : '自分の目' },
        actions: [
          { id: 'act:rod', label: '● 棒を自分に向ける' },
          { id: 'act:swap', label: k > 0.5 ? '⇄ 自分の目へ戻る' : '⇄ 相手の目へ入る！', hot: true, active: true },
          { id: 'act:insideout', label: '🌐 内と外を裏返す' },
        ],
      };
    }
    return {
      headline: k > 0.65
        ? '頭の中に自分がいたのではなく、「見えている街と空まるごと」があなたの内側だった！'
        : '「大きな街の中に小さな自分の頭がある」という思い込みを裏返してみよう',
      slider: { label: '頭の中の私 ↔ 街が私の内側', value: this.targetVal, readout: k > 0.65 ? '反転完了！' : 'いつもの感覚' },
      actions: [
        { id: 'act:rod', label: '● 棒を自分に向ける' },
        { id: 'act:swap', label: '⇄ 相手の目に入る' },
        { id: 'act:insideout', label: k > 0.5 ? '🌐 もとに戻す' : '🌐 内と外を裏返す！', hot: true, active: true },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetVal = THREE.MathUtils.clamp(this.targetVal + stickY * dt * 0.48, 0, 1);

    for (const h of [input.L, input.R]) {
      if (h.valid && h.triggerDown && !this.app.lastHudHit) {
        this.targetVal = this.targetVal > 0.5 ? 0 : 1;
        h.haptic(0.45, 30);
      }
    }

    this.val = THREE.MathUtils.lerp(this.val, this.targetVal, Math.min(1, dt * 4.5));
    const k = this.val;

    if (this.mode === 'rod') {
      // Rotate the 2m bar from X-axis (Width) -> Z-axis pointing dead straight at the viewer's eye!
      this.rodGroup.rotation.y = k * (Math.PI / 2);
      const isDot = k > 0.82;
      if (isDot !== this._lastDot) {
        this._lastDot = isDot;
        this.rodBadge.userData.updateText(
          isDot ? '奥行＝長さゼロの「1点」に潰れた！' : '横＝「2mの長さ（幅）」が見える',
          isDot ? '#dc2626' : '#0284c7'
        );
      }
    } else if (this.mode === 'swap') {
      // Keep the rod aligned along YOUR depth axis (Z), then orbit the entire stage around midpoint z = -1.7!
      // At k = 0.5..0.85 (side/diagonal view), you literally see your invisible depth rod stretched 2m between you and the other person!
      this.rodGroup.rotation.y = Math.PI / 2;
      const ang = k * (Math.PI * 0.65);
      const pivotZ = -1.7;
      this.stage.position.set(-Math.sin(ang) * pivotZ, 0, pivotZ - Math.cos(ang) * pivotZ);
      this.stage.rotation.y = ang;
      this.selfAvatar.visible = k > 0.15;
      this.rodBadge.rotation.y = -ang;
      this.rodBadge.userData.updateText('あなたには点だった奥行きが、横からは2mの線に見える！', '#b45309');
    } else {
      // Mode 3: Skull Cage dissolves & expands into Awareness Sphere enclosing the inverted town!
      this.app.env.state.inversion = k;
      this.skullCage.scale.setScalar(1 + k * 8);
      this.skullCage.material.opacity = (1 - k) * 0.38;
      this.awareSphere.scale.setScalar(0.25 + k * 6.5);
      this.awareSphere.rotation.y = t * 0.15;

      for (const item of this.invItems) {
        const r = THREE.MathUtils.lerp(6.2, 2.6, k);
        const yCurve = k * 1.45 * (1 + Math.sin(item.a * 2) * 0.3);
        item.mesh.position.set(Math.cos(item.a) * r, yCurve, -1.7 + Math.sin(item.a) * r);
        item.mesh.rotation.z = -Math.cos(item.a) * k * 0.45;
        item.mesh.rotation.x = Math.sin(item.a) * k * 0.45;
      }
    }
  }
}
