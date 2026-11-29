// js/realms/headless.js — SECRET REALM S2: Douglas E. Harding (The Headless Way / 頭がない世界)
// Recreates Harding's Himalayan terrace awakening & 3 direct perceptual experiments in VR:
// 1) Two-Way Pointing Experiment (pointing outward at objects vs inward at 0.00m where there is NO head — only open sky & mountains!)
// 2) The Paper Tube / Single-Window Experiment (Face at the far end of the tube, pure open capacity at YOUR end!)
// 3) Harding's Onion-Layer Distance Scale (100,000km -> 2m Mirror Face -> 0.00m Pure Openness)
import * as THREE from 'three';
import { makeHoloLabel } from '../hud3d.js';

const ONION_LAYERS = [
  { dist: '100,000 km', name: '青い星（宇宙から見た姿）', note: '遠く離れた距離から見れば、あなたは小さな青い地球の1点。' },
  { dist: '2.0 m (鏡)', name: '顔と頭のある人間（三人称の姿）', note: '鏡の向こう 2m にある姿。私たちはこの「遠くの像」を自分だと思い込んでいる。' },
  { dist: '1 cm', name: '皮膚と細胞（ミクロの境界）', note: '数ミリまで近づくと「顔」は消え、ただの有機的な細胞の風景になる。' },
  { dist: '10⁻¹⁰ m', name: '原子の空洞（素粒子の雲）', note: 'さらに近づくと固体は消え、ほとんどが空っぽの空間だけが残る。' },
  { dist: '0.00 m (ここ)', name: '頭がない！ 世界を満たす透明な空間', note: '距離ゼロのここには、顔も頭も境界もない。山と空と世界がそのまま広がる器。' },
];

export class HeadlessRealm {
  constructor(app) {
    this.app = app;
    this.id = 'headless';
    this.secret = true;
    this.shortLabel = 'S2 頭がない世界';
    this.title = 'HEADLESS WAY // ダグラス・ハーディング「頭がない」体感';
    this.group = new THREE.Group();

    this.mode = 'pointing'; // 'pointing' | 'tube' | 'onion'
    this.sliderVal = 0.0;
    this.targetVal = 0.0;

    this._buildHimalayanTerrace();
    this._buildFirstPersonHeadlessTorso();
    this._buildVirtualMirror();
    this._buildPointingExperiment();
    this._buildPaperTubeExperiment();
    this._buildOnionLayersExperiment();
    this.setMode('pointing');
  }

  // Serene sunlit terrace overlooking distant Himalayan snow-capped peaks & floating clouds
  // (Honoring Harding's iconic "I lost a head and gained a world" terrace moment!)
  _buildHimalayanTerrace() {
    this.scenery = new THREE.Group();
    this.group.add(this.scenery);

    // Minimalist stone terrace ring under feet
    const terrace = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.3, 0.06, 48),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 })
    );
    terrace.position.y = -0.02;
    this.scenery.add(terrace);

    // Distant serene mountain range silhouette encircling the horizon
    const mtnMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, flatShading: true });
    const peaks = [
      { x: -12, z: -24, r: 9.5, h: 11.5 },
      { x: -3.5, z: -26, r: 10.5, h: 13.8 },
      { x: 5.5, z: -25, r: 9.8, h: 12.2 },
      { x: 14, z: -22, r: 8.5, h: 9.6 },
      { x: -18, z: -14, r: 7.5, h: 8.2 },
      { x: 18, z: -13, r: 7.8, h: 8.5 },
    ];
    for (const pk of peaks) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(pk.r, pk.h, 6), mtnMat);
      m.position.set(pk.x, pk.h * 0.42, pk.z);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(pk.r * 0.352, pk.h * 0.34, 6), snowMat);
      cap.position.set(pk.x, pk.h * 0.754, pk.z);
      this.scenery.add(m, cap);
    }

    // Soft minimalist drifting clouds
    this.clouds = [];
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72 });
    for (let i = 0; i < 8; i++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(1.4 + (i % 3) * 0.7, 16, 12), cloudMat);
      c.scale.set(2.4, 0.48, 1.0);
      c.position.set(-16 + i * 4.8, 7.5 + (i % 3) * 1.4, -18 - (i % 2) * 5);
      this.clouds.push(c);
      this.scenery.add(c);
    }
  }

  // Subtle first-person khaki-toned lower torso & shoulders ending smoothly at the collar with NO HEAD above!
  // Looking down in VR (or tilting camera down) immediately reproduces Harding's revelation!
  _buildFirstPersonHeadlessTorso() {
    this.torsoGroup = new THREE.Group();
    const clothMat = new THREE.MeshStandardMaterial({ color: '#d6c7b2', roughness: 0.75 });
    const collarMat = new THREE.MeshBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.55 });

    // Chest & shoulders positioned directly below viewer head (no neck, no head — wide open collar!)
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.58, 20), clothMat);
    chest.position.set(0, -0.58, 0.04);
    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.34, 8, 16).rotateZ(Math.PI / 2), clothMat);
    shoulders.position.set(0, -0.34, 0.04);
    // Open translucent halo ring right at the collar where a head is "supposed" to be — completely empty!
    const openCollar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.008, 10, 36).rotateX(Math.PI / 2), collarMat);
    openCollar.position.set(0, -0.22, 0.04);

    this.torsoGroup.add(chest, shoulders, openCollar);
    this.group.add(this.torsoGroup);
  }

  // Virtual Mirror standing to the left (2m away) showing why we confuse the 2m-away reflection with 0m-here!
  _buildVirtualMirror() {
    this.mirrorGroup = new THREE.Group();
    this.mirrorGroup.position.set(-1.95, 1.38, -1.75);
    this.mirrorGroup.rotation.y = 0.65;
    this.group.add(this.mirrorGroup);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.52, 0.04),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.3 })
    );
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 1.44),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.78 })
    );
    glass.position.z = 0.025;

    // Stylized "Mirrored Head" seen ONLY over there inside the 2m-away mirror!
    const refHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 20, 16),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })
    );
    refHead.position.set(0, 0.24, 0.08);
    const refTorso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.15, 0.36, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#d6c7b2', roughness: 0.75 })
    );
    refTorso.position.set(0, -0.18, 0.08);
    const eMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eMat); eL.position.set(-0.04, 0.26, 0.19);
    const eR = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eMat); eR.position.set(0.04, 0.26, 0.19);

    const mLab = makeHoloLabel('鏡の中の顔（距離 2m 向こう）\n顔があるのは「あちら側」だけ', { w: 0.92, h: 0.18, color: '#0f172a', fontSize: 22 });
    mLab.position.set(0, 0.92, 0.02);

    this.mirrorGroup.add(frame, glass, refHead, refTorso, eL, eR, mLab);
  }

  // ---- Experiment 1: Two-Way Pointing Experiment (指差し実験) ----
  _buildPointingExperiment() {
    this.pointGroup = new THREE.Group();
    this.group.add(this.pointGroup);

    // Clean sculptural pointing hand/finger floating in front of viewer that swings from pointing OUTWARD -> pointing BACK AT YOU!
    this.fingerRig = new THREE.Group();
    this.fingerRig.position.set(0.18, 1.42, -0.78);
    const palm = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 16, 12),
      new THREE.MeshStandardMaterial({ color: '#f1dfc8', roughness: 0.45 })
    );
    const finger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.015, 0.14, 14).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#f1dfc8', roughness: 0.45 })
    );
    finger.position.z = -0.095;
    const tipGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#0284c7' })
    );
    tipGlow.position.z = -0.17;
    // Dotted line showing direction of attention (outward to mountain vs inward to 0.00m openness!)
    const rayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, -0.18),
      new THREE.Vector3(0, 0, -1.6),
    ]);
    this.pointRay = new THREE.Line(rayGeo, new THREE.LineBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0.75 }));
    this.fingerRig.add(palm, finger, tipGlow, this.pointRay);
    this.pointGroup.add(this.fingerRig);

    // Translucent "Imagined Head" wireframe ghost floating at the pointing target — dissolves into pure sky!
    this.imaginedHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 18, 14),
      new THREE.MeshBasicMaterial({ color: '#dc2626', wireframe: true, transparent: true, opacity: 0.45 })
    );
    this.imaginedHead.position.set(0, 1.54, -1.75);
    this.pointGroup.add(this.imaginedHead);

    // Radiant golden clarity ring expanding around your entire field of view when pointing inward!
    this.openRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.012, 10, 64),
      new THREE.MeshBasicMaterial({ color: '#d97706', transparent: true, opacity: 0.0 })
    );
    this.openRing.position.set(0, 1.54, -1.15);
    this.pointGroup.add(this.openRing);

    this.pointLabel = makeHoloLabel('① 外の世界を指差す：色・形・境界のある「物」がある\n② 自分の顔の方を指差す：距離0cmに頭はなく、空と山だけ！', {
      w: 1.65, h: 0.22, color: '#0f172a', fontSize: 22,
    });
    this.pointLabel.position.set(0, 2.22, -2.05);
    this.pointGroup.add(this.pointLabel);
  }

  // ---- Experiment 2: The Paper Tube / Face-to-No-Face Window (紙の筒の実験) ----
  _buildPaperTubeExperiment() {
    this.tubeGroup = new THREE.Group();
    this.group.add(this.tubeGroup);

    // Facing serene person holding the far end of the paper tube
    const other = new THREE.Group();
    other.position.set(0, 0, -1.95);
    const skinMat = new THREE.MeshStandardMaterial({ color: '#f5e6d3', roughness: 0.4 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 18), skinMat);
    head.position.y = 1.56;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.56, 10, 20), bodyMat);
    torso.position.y = 1.04;
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), eyeMat); eL.position.set(-0.05, 1.58, 0.135);
    const eR = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), eyeMat); eR.position.set(0.05, 1.58, 0.135);
    // Gentle smile arc
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 8, 16, Math.PI), eyeMat);
    smile.position.set(0, 1.515, 0.138);
    smile.rotation.z = Math.PI;
    other.add(head, torso, eL, eR, smile);
    this.tubeGroup.add(other);

    // Open-ended cream Paper Tube connecting Other's face directly to YOUR open space!
    this.paperTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 1.45, 36, 1, true).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    this.paperTube.position.set(0, 1.56, -1.05);
    const tubeRimNear = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.008, 10, 48),
      new THREE.MeshBasicMaterial({ color: '#d97706' })
    );
    tubeRimNear.position.set(0, 0, 0.725);
    this.paperTube.add(tubeRimNear);
    this.tubeGroup.add(this.paperTube);

    this.tubeLabel = makeHoloLabel('紙の筒の実験：向こうの端には「相手の顔」がある\nこちらの端（0cm）は完全に空っぽだからこそ、相手を受け入れられる', {
      w: 1.72, h: 0.22, color: '#0f172a', fontSize: 22,
    });
    this.tubeLabel.position.set(0, 2.25, -1.85);
    this.tubeGroup.add(this.tubeLabel);
  }

  // ---- Experiment 3: Harding's Onion Layers of Distance (距離ごとの自己の階層) ----
  _buildOnionLayersExperiment() {
    this.onionGroup = new THREE.Group();
    this.onionGroup.position.set(0, 1.54, -2.15);
    this.group.add(this.onionGroup);

    const cols = ['#0284c7', '#d97706', '#ec4899', '#6366f1', '#0ea5e9'];
    this.shells = cols.map((col, idx) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.45 + idx * 0.28, 28, 20),
        new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.35 })
      );
      this.onionGroup.add(m);
      return m;
    });

    this.onionLabel = makeHoloLabel('距離ごとの自分の姿（玉ねぎの皮）', { w: 1.45, h: 0.2, color: '#0f172a', fontSize: 26 });
    this.onionLabel.position.set(0, 1.25, 0);
    this.onionGroup.add(this.onionLabel);
  }

  setMode(m) {
    this.mode = m;
    this.pointGroup.visible = m === 'pointing';
    this.tubeGroup.visible = m === 'tube';
    this.onionGroup.visible = m === 'onion';
    this.mirrorGroup.visible = m !== 'tube';
    this.targetVal = m === 'pointing' ? 0.15 : 0.0;
    this.app.audio.chime(m === 'pointing' ? 528 : m === 'tube' ? 587 : 660, true);
  }

  enter() {
    this.app.env.resetPhysics();
    this.app.env.state.darkTarget = 0.0;
    // Clear Himalayan sunlit morning sky!
    this.app.env.state.skyHorizon.set('#f5f7fa');
    this.app.env.state.skyZenith.set('#bae6fd');
    this.app.env.state.accent.set('#0284c7');
    this.app.audio.setAtmosphere({ baseFreq: 130.8, cutoff: 320, shimmer: 0.28, shimmerFreq: 528 });
  }

  exit() {}

  setSlider(v) {
    this.targetVal = THREE.MathUtils.clamp(v, 0, 1);
  }

  onAction(id) {
    if (id === 'act:pointing') this.setMode('pointing');
    else if (id === 'act:tube') this.setMode('tube');
    else if (id === 'act:onion') this.setMode('onion');
    else if (id === 'act:toggle_point') {
      this.targetVal = this.targetVal > 0.5 ? 0.0 : 1.0;
      this.app.audio.chime(this.targetVal > 0.5 ? 784 : 440, true);
    }
  }

  getUIState() {
    if (this.mode === 'pointing') {
      const inward = this.sliderVal > 0.65;
      return {
        telemetry: `HEADLESS [指差し実験]  |  指先の向き: ${inward ? 'ここ (0.00 m — 頭がない！)' : '外の世界 (山・物)'}`,
        insight: inward
          ? '【頭がない発見】指を自分の顔へ向けてみて。そこには顔も境界もなく、山と空がそのまま開けている！'
          : 'まずは外の山や鏡を指差してみよう。次にスライダー（または自分の手）を自分自身へ180°向けてみて。',
        slider: { label: '指差す先：外の世界 ↔ 自分の中心', value: this.targetVal, readout: inward ? '0.00 m (無)' : '外の対象' },
        actions: [
          { id: 'act:toggle_point', label: inward ? '👆 外を指す' : '👇 自分を指す (頭がない!)', hot: true, active: inward },
          { id: 'act:tube', label: '◎ 紙の筒実験' },
          { id: 'act:onion', label: '🧅 距離の玉ねぎ層' },
        ],
      };
    }
    if (this.mode === 'tube') {
      const inside = this.sliderVal > 0.6;
      return {
        telemetry: `HEADLESS [紙の筒の実験]  |  距離: ${inside ? '0.00 m (筒の中：顔と無の対面)' : '外から俯瞰'}`,
        insight: inside
          ? '向こうの端には「相手の顔」がある。こちらの端（あなた）は完全に空っぽの窓——だから相手をそのまま映せる。'
          : 'スライダーを右へ（VRでは顔を筒の口に近づけて）覗き込んでみよう。',
        slider: { label: '筒を覗き込む', value: this.targetVal, readout: inside ? '対面 (0 cm)' : '外側' },
        actions: [
          { id: 'act:pointing', label: '👆 指差し実験' },
          { id: 'act:tube', label: '◎ 紙の筒実験', active: true, hot: true },
          { id: 'act:onion', label: '🧅 距離の玉ねぎ層' },
        ],
      };
    }
    const idx = Math.min(ONION_LAYERS.length - 1, Math.round(this.sliderVal * (ONION_LAYERS.length - 1)));
    const layer = ONION_LAYERS[idx];
    return {
      telemetry: `HEADLESS [距離の階層]  |  観察距離: ${layer.dist}  |  ${layer.name}`,
      insight: layer.note,
      slider: { label: '観察距離 (遠く ↔ 0.00 m)', value: this.targetVal, readout: layer.dist },
      actions: [
        { id: 'act:pointing', label: '👆 指差し実験' },
        { id: 'act:tube', label: '◎ 紙の筒実験' },
        { id: 'act:onion', label: '🧅 距離の玉ねぎ層', active: true, hot: true },
      ],
    };
  }

  update(dt, t, input) {
    const stickY = (input.R.valid ? -input.R.axes[1] : 0) + (input.L.valid ? -input.L.axes[1] : 0);
    if (Math.abs(stickY) > 0.12) this.targetVal = THREE.MathUtils.clamp(this.targetVal + stickY * dt * 0.45, 0, 1);

    // VR Magic: If you physically bring YOUR OWN hand close to your face in VR during Pointing mode,
    // it automatically triggers the 0.00m "Headless Clarity" awakening!
    let handNearFace = false;
    for (const h of [input.L, input.R]) {
      if (!h.valid) continue;
      if (this.mode === 'pointing' && h.pos.distanceTo(input.head) < 0.36) handNearFace = true;
      if (h.triggerDown && !this.app.lastHudHit) {
        if (this.mode === 'pointing') this.onAction('act:toggle_point');
        else this.targetVal = this.targetVal > 0.5 ? 0 : 1;
        h.haptic(0.35, 25);
      }
    }

    const goal = handNearFace ? 1.0 : this.targetVal;
    this.sliderVal = THREE.MathUtils.lerp(this.sliderVal, goal, Math.min(1, dt * 5));

    // Keep first-person headless torso smoothly anchored directly beneath the viewer's head!
    const headLocal = this.group.worldToLocal(input.head.clone());
    this.torsoGroup.position.set(headLocal.x, headLocal.y, headLocal.z);

    // Gentle cloud drift
    this.clouds.forEach((c, i) => {
      c.position.x += dt * (0.14 + (i % 3) * 0.05);
      if (c.position.x > 22) c.position.x = -22;
    });

    if (this.mode === 'pointing') {
      const k = this.sliderVal;
      // Guiding finger smoothly rotates 180° from pointing OUTWARD (-Z) to pointing INWARD (+Z straight at your eyes!)
      this.fingerRig.rotation.y = k * Math.PI;
      this.fingerRig.position.set(THREE.MathUtils.lerp(0.22, 0.0, k), 1.44, THREE.MathUtils.lerp(-0.85, -0.52, k));
      this.pointRay.material.color.set(k > 0.5 ? '#d97706' : '#0284c7');

      // The "imagined solid head" dissolves completely into pure open transparency as k -> 1!
      this.imaginedHead.visible = k < 0.92;
      this.imaginedHead.material.opacity = (1 - k) * 0.45;
      this.imaginedHead.scale.setScalar(1 + k * 2.2);
      this.imaginedHead.rotation.y = t * 0.5;

      // Expansive golden clarity ring opens wide around the mountains & sky
      this.openRing.material.opacity = THREE.MathUtils.smoothstep(k, 0.5, 1.0) * 0.55;
      this.openRing.scale.setScalar(0.6 + k * 0.95);
    } else if (this.mode === 'tube') {
      // Slide paper tube smoothly right up to the viewer's eye window (z = -1.05 -> z = -0.32)
      this.paperTube.position.z = THREE.MathUtils.lerp(-1.12, -0.45, this.sliderVal);
    } else {
      // Onion layers peel past the viewer one by one as observer distance shrinks to 0.00m!
      const pos = this.sliderVal * (ONION_LAYERS.length - 1);
      this.shells.forEach((s, i) => {
        const d = pos - i;
        s.visible = d < 1.25;
        const sc = Math.max(0.15, Math.pow(2.4, d));
        s.scale.setScalar(sc);
        s.rotation.y = t * (0.2 + i * 0.07) * (i % 2 === 0 ? 1 : -1);
        s.material.opacity = THREE.MathUtils.clamp(0.42 - Math.max(0, d) * 0.36, 0.02, 0.45);
      });
      const idx = Math.min(ONION_LAYERS.length - 1, Math.round(pos));
      if (this._lastOnionIdx !== idx) {
        this._lastOnionIdx = idx;
        this.onionLabel.userData.updateText(`${ONION_LAYERS[idx].dist}：${ONION_LAYERS[idx].name}`, idx === 4 ? '#b45309' : '#0f172a');
      }
    }
  }
}
