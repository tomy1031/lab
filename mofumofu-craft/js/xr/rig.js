// js/xr/rig.js — WebXR (Meta Quest 3/3S) + PC Desktop + Touch Player Rig.
// Features: Fluffy plush VR hands with glowing cloud wristband watch, held item preview,
// parabolic teleport arc, snap turn, seated mode, handedness swap, smooth desktop FPS + auto cloud-rescue.
import * as THREE from 'three';
import { EYE_HEIGHT_STANDING, EYE_HEIGHT_SEATED_OFFSET, ITEMS } from '../core/constants.js';
import { applyPlushFresnel } from '../world/textures.js';
import { plushKit } from '../world/plush.js';

export class PlayerRig {
  constructor(renderer, scene, camera, voxelWorld, state, audio) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.kit = plushKit();
    this.world = voxelWorld;
    this.state = state;
    this.audio = audio;

    // Player root (moved in world space; camera sits inside it)
    this.root = new THREE.Group();
    this.root.position.set(0.5, 1.0, 6.5);
    this.scene.add(this.root);

    // Yaw/Pitch rig for desktop & VR snap-turn
    this.headPivot = new THREE.Group();
    this.headPivot.position.y = EYE_HEIGHT_STANDING;
    this.root.add(this.headPivot);
    this.headPivot.add(this.camera);

    this.yaw = 0;
    this.pitch = -0.06;
    this.velY = 0;
    this.onGround = true;
    this.lastSafePos = new THREE.Vector3(0.5, 1.0, 6.5);

    // Mode flags
    this.inXR = false;
    this.playing = false;
    this.pointerLocked = false;

    // Input states
    this.keys = new Set();
    this.touchMove = { x: 0, y: 0 };
    this.mousePrimaryDown = false;
    this.mouseSecondaryHeld = false;
    this._snapCooldown = 0;

    // VR controllers & plush hands
    this.controllers = [null, null];
    this.handMeshes = [null, null];
    this.heldMesh = null;
    this.heldItemId = null;
    this.aimRayLine = null;

    // Parabolic teleport arc visual
    this.teleportActive = false;
    this.teleportTarget = null;
    this._buildTeleportVisuals();

    // First-person plush hands in desktop mode (mirrors 04_VRで家を建築.jpg & 05_VR操作とメニュー.jpg!)
    this.desktopHandsGroup = new THREE.Group();
    this.desktopHandsGroup.visible = false;
    this.camera.add(this.desktopHandsGroup);

    // Left fluffy plush paw with glowing sky-blue cloud wristband watch clearly visible!
    this.desktopLeftHand = this._createPlushHandMesh(true);
    this.desktopLeftHand.scale.setScalar(1.38);
    this.desktopLeftHand.position.set(-0.34, -0.23, -0.52);
    this.desktopLeftHand.rotation.set(0.18, 0.48, -0.22);
    this.desktopHandsGroup.add(this.desktopLeftHand);

    // Right fluffy plush paw cradling the real textured rounded block / tool clearly in frame!
    this.desktopHandAnchor = new THREE.Group();
    this.desktopHandAnchor.position.set(0.34, -0.22, -0.54);
    this.desktopHandsGroup.add(this.desktopHandAnchor);

    const paw = this._createPlushHandMesh(false);
    paw.scale.setScalar(1.32);
    paw.position.set(0.06, -0.07, 0.06);
    paw.rotation.set(0.24, -0.38, 0.18);
    this.desktopHandAnchor.add(paw);
    this.desktopHeldAnchor = new THREE.Group();
    this.desktopHeldAnchor.position.set(-0.04, 0.055, -0.05);
    this.desktopHeldAnchor.rotation.set(0.28, -0.58, 0.14);
    this.desktopHandAnchor.add(this.desktopHeldAnchor);

    this._handSwing = 0;
    this._minis = new Map();
    this._heldVisible = true;
    this._lastWatchHandedness = null;
    this._blockTextures = null;
    this._miniBoxGeo = null;

    this._initVRControllers();
    this.updateHeldVisual(state.getSelectedItemId());
  }

  setHeldVisible(visible) {
    this._heldVisible = !!visible;
    if (this.desktopHeldAnchor) this.desktopHeldAnchor.visible = this._heldVisible;
    if (this.vrHeldAnchor) this.vrHeldAnchor.visible = this._heldVisible;
  }

  attachTextures(textures, roundedBoxGeo) {
    this._blockTextures = textures;
    this._miniBoxGeo = roundedBoxGeo;
    const cur = this.heldItemId;
    this.heldItemId = null;
    this.updateHeldVisual(cur);
  }

  triggerHandSwing() {
    this._handSwing = 1.0;
  }

  _createPlushHandMesh(withWatch = false) {
    const g = new THREE.Group();
    const furMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
      color: '#FFF9F5',
      roughness: 0.84,
      emissive: '#FFEBF5',
      emissiveIntensity: 0.16,
    }), '#FFFFFF', 2.2, 0.42);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 14), furMat);
    palm.scale.set(1.02, 0.84, 1.28);
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), furMat);
    thumb.position.set(withWatch ? 0.056 : -0.056, 0.015, -0.01);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.062, 0.15, 14), furMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.z = 0.11;
    const cuff = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), furMat);
    cuff.scale.z = 0.6;
    cuff.position.z = 0.185;
    g.add(palm, thumb, wrist, cuff);

    if (withWatch) {
      // Glowing pastel cloud wristband watch (05_VR操作とメニュー.jpg & 06_クラフトと持ち物.jpg!)
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.062, 0.014, 8, 20),
        new THREE.MeshStandardMaterial({ color: '#9FD6FF', emissive: '#58B4FF', emissiveIntensity: 0.65 }),
      );
      band.position.z = 0.095;
      const face = new THREE.Mesh(
        new THREE.BoxGeometry(0.062, 0.02, 0.062),
        new THREE.MeshStandardMaterial({ map: this.kit.textures.watch, emissive: '#A8ECFF', emissiveIntensity: 0.22 }),
      );
      face.position.set(0, 0.06, 0.095);
      g.add(band, face);
    } else {
      // Delicate glowing pastel cyan wrist ring (matches image.png right hand!)
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.058, 0.006, 8, 20),
        new THREE.MeshBasicMaterial({ color: '#B4F0FF' }),
      );
      ring.position.z = 0.085;
      g.add(ring);
    }
    return this.kit.bake(g, { cast: false });
  }

  _syncControllerHandVisuals() {
    const off = this.getOffController();
    for (const c of this.controllers) {
      if (!c) continue;
      const wantWatch = c === off;
      if (c.hasWatch === wantWatch && c.handMesh) continue;
      if (c.handMesh) c.ctrl.remove(c.handMesh);
      c.handMesh = this._createPlushHandMesh(wantWatch);
      c.hasWatch = wantWatch;
      c.ctrl.add(c.handMesh);
    }
    this._lastWatchHandedness = this.state.settings.handedness;
  }

  _initVRControllers() {
    for (let i = 0; i < 2; i++) {
      const ctrl = this.renderer.xr.getController(i);
      this.root.add(ctrl);
      const handMesh = this._createPlushHandMesh(i === 0);
      ctrl.add(handMesh);

      const stateObj = {
        ctrl,
        handMesh,
        hasWatch: i === 0,
        source: null,
        handedness: i === 0 ? 'left' : 'right',
        triggerHeld: false,
        triggerDown: false,
        squeezeHeld: false,
        squeezeDown: false,
        aDown: false,
        bDown: false,
        _aHeld: false,
        _bHeld: false,
        stickX: 0,
        stickY: 0,
      };

      ctrl.addEventListener('connected', (e) => {
        stateObj.source = e.data;
        stateObj.handedness = e.data.handedness || (i === 0 ? 'left' : 'right');
        this._syncControllerHandVisuals();
      });
      ctrl.addEventListener('disconnected', () => {
        stateObj.source = null;
      });
      this.controllers[i] = stateObj;
    }

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -8),
    ]);
    const lineMat = new THREE.LineBasicMaterial({ color: '#A8ECFF', transparent: true, opacity: 0.72 });
    this.aimRayLine = new THREE.Line(lineGeo, lineMat);
    this.aimRayLine.visible = false;
    this.scene.add(this.aimRayLine);

    this.vrHeldAnchor = new THREE.Group();
    this.vrHeldAnchor.position.set(0, 0.04, -0.14);
    this.vrHeldAnchor.visible = this._heldVisible;

    // VR Wrist Mini-Goal Pill (fades in softly above off-hand watch when player glances at wrist!)
    this._vrWristGoal = this._createMiniPillSprite(480, 96, 0.25, 0.052, '#FFF8DC', '#FFD25A');
    this._vrWristGoal.sprite.position.set(0, 0.135, 0.08);
    this._vrWristGoal.sprite.visible = false;

    // VR First-Time Hand-Back Mini Control Labels (vanish automatically after first move / first trigger!)
    this._vrCueMove = this._createMiniPillSprite(360, 76, 0.18, 0.038, 'rgba(38,52,92,0.88)', '#9FE4FF', '#FFFFFF');
    this._vrCueMove.sprite.position.set(0, 0.095, -0.02);
    this._vrCueMove.sprite.visible = false;

    this._vrCueDom = this._createMiniPillSprite(380, 76, 0.19, 0.038, 'rgba(38,52,92,0.88)', '#FFB8DA', '#FFFFFF');
    this._vrCueDom.sprite.position.set(0, 0.095, -0.02);
    this._vrCueDom.sprite.visible = false;

    this._vrMovedOnce = false;
    this._vrTriggeredOnce = false;
    this._vrSlotCueTimer = 0;
    this._vrSlotCueText = '';
  }

  _createMiniPillSprite(cw, ch, sx, sy, bg, border, fg = '#3C2F4E') {
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(sx, sy, 1);
    sprite.renderOrder = 15;
    return { canvas, ctx, tex, mat, sprite, bg, border, fg, lastText: '' };
  }

  _drawMiniPill(pill, text) {
    if (!pill || pill.lastText === text) return;
    pill.lastText = text;
    const { ctx, canvas, bg, border, fg, tex } = pill;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, (h - 16) * 0.48);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fg;
    const font = (px) => { ctx.font = `900 ${Math.round(px)}px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif`; };
    font(h * 0.36);
    const over = ctx.measureText(text).width / (w - 52);
    if (over > 1) font((h * 0.36) / over);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);
    tex.needsUpdate = true;
  }

  /** Briefly show the VR dominant-hand "A: Next Item" cue when Stage 3 hotbar unlocks. */
  showSlotSwitchCue(text) {
    this._vrSlotCueText = text || '';
    this._vrSlotCueTimer = 4.5;
  }

  /** Update VR off-hand glanceable goal pill and one-time hand-back control cues. */
  updateVrOverlays(dt, goalText, moveCueText, actionCueText, menuOpen) {
    if (!this.inXR) {
      if (this._vrWristGoal) this._vrWristGoal.sprite.visible = false;
      if (this._vrCueMove) this._vrCueMove.sprite.visible = false;
      if (this._vrCueDom) this._vrCueDom.sprite.visible = false;
      return;
    }
    const off = this.getOffController();
    const dom = this.getDominantController();
    if (this._vrWristGoal.sprite.parent !== off.ctrl) off.ctrl.add(this._vrWristGoal.sprite);
    if (this._vrCueMove.sprite.parent !== off.ctrl) off.ctrl.add(this._vrCueMove.sprite);
    if (this._vrCueDom.sprite.parent !== dom.ctrl) dom.ctrl.add(this._vrCueDom.sprite);

    // Wrist glance check: show compact mini-goal when off-hand is within ~0.78m & angled toward head
    if (!menuOpen && goalText) {
      const wPos = new THREE.Vector3();
      const hPos = this.getHeadWorldPos();
      off.ctrl.getWorldPosition(wPos);
      const dist = wPos.distanceTo(hPos);
      const up = new THREE.Vector3(0, 1, 0);
      const wq = new THREE.Quaternion();
      off.ctrl.getWorldQuaternion(wq);
      up.applyQuaternion(wq);
      const toHead = hPos.clone().sub(wPos).normalize();
      const glancing = dist < 0.78 && up.dot(toHead) > 0.25;
      this._vrWristGoal.sprite.visible = glancing;
      if (glancing) this._drawMiniPill(this._vrWristGoal, goalText);
    } else {
      this._vrWristGoal.sprite.visible = false;
    }

    // One-time off-hand movement cue (vanishes after first move/teleport)
    if (!this._vrMovedOnce && !menuOpen && moveCueText) {
      this._vrCueMove.sprite.visible = true;
      this._drawMiniPill(this._vrCueMove, moveCueText);
    } else {
      this._vrCueMove.sprite.visible = false;
    }

    // Dominant-hand cue: initial trigger cue until first trigger, OR timed Stage 3 slot-switch cue
    if (this._vrSlotCueTimer > 0 && !menuOpen && this._vrSlotCueText) {
      this._vrSlotCueTimer = Math.max(0, this._vrSlotCueTimer - dt);
      this._vrCueDom.sprite.visible = true;
      this._drawMiniPill(this._vrCueDom, this._vrSlotCueText);
    } else if (!this._vrTriggeredOnce && !menuOpen && actionCueText) {
      this._vrCueDom.sprite.visible = true;
      this._drawMiniPill(this._vrCueDom, actionCueText);
    } else {
      this._vrCueDom.sprite.visible = false;
    }
  }

  _buildTeleportVisuals() {
    const pts = [];
    for (let i = 0; i <= 20; i++) pts.push(new THREE.Vector3());
    const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
    this.teleportArc = new THREE.Line(
      arcGeo,
      new THREE.LineBasicMaterial({ color: '#9BE4FF', transparent: true, opacity: 0.9 }),
    );
    this.teleportArc.visible = false;

    this.teleportRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.44, 24),
      new THREE.MeshBasicMaterial({ color: '#9BE4FF', side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    this.teleportRing.rotation.x = -Math.PI / 2;
    this.teleportRing.visible = false;

    this.scene.add(this.teleportArc, this.teleportRing);
  }

  updateHeldVisual(itemId, force = false) {
    if (!force && this.heldItemId === itemId) return;
    this.heldItemId = itemId;

    const makeMini = () => {
      const item = ITEMS[itemId] || ITEMS.cream_plush;
      const g = new THREE.Group();

      if (item.id === 'lantern') {
        // Cute glowing miniature Warm Lantern with wooden cap, base, warm amber glass & arch handle!
        const woodMat = new THREE.MeshStandardMaterial({ color: '#B87F52', roughness: 0.78 });
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.028, 12), woodMat);
        base.position.y = -0.055;
        const glow = new THREE.Mesh(
          new THREE.CylinderGeometry(0.056, 0.058, 0.115, 12),
          new THREE.MeshStandardMaterial({
            color: '#FFF4B8',
            emissive: '#FFBE42',
            emissiveIntensity: 1.05,
            roughness: 0.25,
          }),
        );
        glow.position.y = 0.012;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.055, 12), woodMat);
        cap.position.y = 0.092;
        const handle = new THREE.Mesh(
          new THREE.TorusGeometry(0.042, 0.008, 6, 16, Math.PI),
          new THREE.MeshStandardMaterial({ color: '#E8C57B', roughness: 0.45 }),
        );
        handle.position.y = 0.11;
        g.add(base, glow, cap, handle);
      } else if (item.id === 'seed') {
        // Adorable cream cloth seed pouch tied with pastel ribbon + two bright sprout leaves!
        const bagMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          color: '#FFF4DC',
          roughness: 0.85,
        }), '#FFFFFF', 2.0, 0.3);
        const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), bagMat);
        pouch.scale.set(1.02, 1.08, 0.88);
        pouch.position.y = -0.01;
        const neck = new THREE.Mesh(
          new THREE.TorusGeometry(0.042, 0.011, 8, 16),
          new THREE.MeshStandardMaterial({ color: '#FF9EC4', roughness: 0.6 }),
        );
        neck.rotation.x = Math.PI / 2;
        neck.position.y = 0.058;
        const leafMat = new THREE.MeshStandardMaterial({ color: '#84DA56', emissive: '#4AA82E', emissiveIntensity: 0.18, roughness: 0.5 });
        const leafL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), leafMat);
        leafL.scale.set(1.4, 0.55, 0.85);
        leafL.position.set(-0.034, 0.095, 0);
        leafL.rotation.z = 0.45;
        const leafR = leafL.clone();
        leafR.position.x = 0.034;
        leafR.rotation.z = -0.45;
        g.add(pouch, neck, leafL, leafR);
      } else if (item.id === 'watering_can') {
        // Pastel sky-blue cute Watering Can with angled spout & handle!
        const canMat = new THREE.MeshStandardMaterial({ color: '#78C4F5', roughness: 0.42, metalness: 0.08 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.072, 0.115, 14), canMat);
        const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.125, 10), canMat);
        spout.position.set(0, 0.02, -0.085);
        spout.rotation.x = -0.95;
        const rose = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.015, 0.025, 10),
          new THREE.MeshStandardMaterial({ color: '#FFE084', roughness: 0.4 }),
        );
        rose.position.set(0, 0.062, -0.14);
        rose.rotation.x = -0.95;
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.01, 6, 16, Math.PI * 1.15), canMat);
        handle.rotation.y = Math.PI / 2;
        handle.position.set(0, 0.015, 0.055);
        g.add(body, spout, rose, handle);
      } else if (item.id === 'house_blueprint') {
        // Cute rolled pastel sky-blue House Blueprint scroll tied with a pink ribbon & wooden dowels!
        const scrollMat = new THREE.MeshStandardMaterial({
          color: '#72C4FA',
          emissive: '#3D9CE8',
          emissiveIntensity: 0.25,
          roughness: 0.55,
        });
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.21, 16), scrollMat);
        roll.rotation.z = Math.PI * 0.42;
        roll.rotation.y = 0.28;
        const ribbon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.049, 0.049, 0.032, 16),
          new THREE.MeshStandardMaterial({ color: '#FFA4CC', emissive: '#FF7EB6', emissiveIntensity: 0.22, roughness: 0.48 }),
        );
        ribbon.rotation.copy(roll.rotation);
        const capMat = new THREE.MeshStandardMaterial({ color: '#FFF6E8', roughness: 0.72 });
        const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.018, 12), capMat);
        capL.position.set(-0.105, -0.025, 0.03);
        capL.rotation.copy(roll.rotation);
        const capR = capL.clone();
        capR.position.set(0.105, 0.025, -0.03);
        const bow = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.028, 0),
          new THREE.MeshStandardMaterial({ color: '#FFE47A', emissive: '#FFC840', emissiveIntensity: 0.5, roughness: 0.35 }),
        );
        bow.position.set(0, 0.052, 0.01);
        g.add(roll, ribbon, capL, capR, bow);
      } else if (item.id === 'dye_brush') {
        // Wooden brush handle + fluffy plush brush tip tinted in the live selected dye color!
        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.02, 0.22, 10),
          new THREE.MeshStandardMaterial({ color: '#C79263', roughness: 0.8 }),
        );
        handle.rotation.x = -0.45;
        const ferrule = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.019, 0.035, 10),
          new THREE.MeshStandardMaterial({ color: '#E8D8A0', roughness: 0.4 }),
        );
        ferrule.position.set(0, 0.095, -0.048);
        ferrule.rotation.x = -0.45;
        const tip = new THREE.Mesh(
          new THREE.SphereGeometry(0.046, 12, 10),
          new THREE.MeshStandardMaterial({
            color: this.state.getCurrentDye().hex,
            emissive: this.state.getCurrentDye().hex,
            emissiveIntensity: 0.22,
            roughness: 0.72,
          }),
        );
        tip.scale.set(1.0, 1.35, 0.85);
        tip.position.set(0, 0.14, -0.072);
        tip.rotation.x = -0.45;
        g.add(handle, ferrule, tip);
      } else if (item.id === 'roof_block') {
        // Miniature cozy peaked pastel roof!
        const roofMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          color: item.color || '#FFB8D6',
          roughness: 0.82,
        }), '#FFF6FA', 2.0, 0.35);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.125, 4), roofMat);
        cone.rotation.y = Math.PI / 4;
        cone.position.y = 0.025;
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(0.155, 0.032, 0.155),
          new THREE.MeshStandardMaterial({ color: '#FFF8EE', roughness: 0.85 }),
        );
        trim.position.y = -0.045;
        g.add(cone, trim);
      } else if (item.kind === 'tool') {
        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.02, 0.28, 8),
          new THREE.MeshStandardMaterial({ color: '#C79263', roughness: 0.8 }),
        );
        handle.rotation.x = -0.45;
        g.add(handle);
        const headCol = '#92DCFF';
        const head = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.075, 0.15),
          new THREE.MeshStandardMaterial({ color: headCol, roughness: 0.45 }),
        );
        head.position.set(0, 0.12, -0.06);
        g.add(head);
      } else {
        const tex = this._blockTextures && item.texture ? this._blockTextures[item.texture] : null;
        const nMap = this._blockTextures ? this._blockTextures.plushNormal : null;
        const geo = this._miniBoxGeo || new THREE.BoxGeometry(1, 1, 1);
        let mat;
        if (item.id === 'pink_plush' && this._blockTextures?.plush_pink_top) {
          const sideMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
            map: this._blockTextures.plush_two_tone,
            normalMap: nMap,
            normalScale: new THREE.Vector2(0.18, 0.18),
            emissive: new THREE.Color('#FFF2F8'),
            emissiveIntensity: 0.1,
            roughness: 0.86,
          }), '#FFF6FA', 2.1, 0.36);
          const topMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
            map: this._blockTextures.plush_pink_top,
            normalMap: nMap,
            normalScale: new THREE.Vector2(0.18, 0.18),
            emissive: new THREE.Color('#FFF2F8'),
            emissiveIntensity: 0.12,
            roughness: 0.86,
          }), '#FFF6FA', 2.1, 0.38);
          const botMat = new THREE.MeshStandardMaterial({
            map: this._blockTextures.plush_cream_bottom,
            roughness: 0.88,
          });
          mat = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
        } else {
          const isTwoTone = item.id === 'pink_plush' || item.id === 'grass' || item.id === 'wood_plank';
          const isPlush = item.sound === 'cotton';
          mat = applyPlushFresnel(new THREE.MeshStandardMaterial({
            map: isPlush ? null : tex,
            normalMap: isPlush ? null : nMap,
            normalScale: new THREE.Vector2(0.22, 0.22),
            color: !isPlush && tex && isTwoTone ? 0xffffff : (item.color || '#FFF6EB'),
            emissive: item.emissive ? new THREE.Color(item.emissive) : new THREE.Color('#FFF2F8'),
            emissiveIntensity: item.emissive ? 0.55 : 0.1,
            roughness: 0.85,
          }), '#FFF6FA', 2.1, 0.38);
        }
        const m = new THREE.Mesh(geo, mat);
        m.scale.setScalar(0.155);
        g.add(m);
      }
      return g;
    };

    const key = `${itemId}|${itemId === 'dye_brush' ? this.state.getCurrentDye().hex : ''}|${!!this._miniBoxGeo}`;
    let mini = this._minis.get(key);
    if (!mini) this._minis.set(key, (mini = this.kit.bake(makeMini()).geometry));
    for (const a of [this.desktopHeldAnchor, this.vrHeldAnchor]) {
      if (!a.children.length) { const m = new THREE.Mesh(mini, this.kit.material); m.receiveShadow = true; a.add(m); }
      a.children[0].geometry = mini;
    }
  }

  getDominantController() {
    const want = this.state.settings.handedness === 'left' ? 'left' : 'right';
    return this.controllers.find((c) => c.handedness === want) || this.controllers[1];
  }

  getOffController() {
    const dom = this.getDominantController();
    return this.controllers.find((c) => c !== dom) || this.controllers[0];
  }

  pulseHaptic(controllerObj, intensity = 0.35, ms = 35) {
    const act = controllerObj?.source?.gamepad?.hapticActuators?.[0];
    if (act && typeof act.pulse === 'function') {
      act.pulse(intensity, ms).catch?.(() => {});
    }
  }

  /** Teleport player smoothly to a world position (e.g., island warp or teleport arc). */
  teleportTo(x, y, z) {
    this.root.position.set(x, y, z);
    this.velY = 0;
    this.lastSafePos.set(x, y, z);
    if (this.audio) this.audio.playTeleport();
  }

  /** Turn the whole room so that the player looks along `yaw` (only ever on a button press, like a warp). */
  faceYaw(yaw) {
    const d = this.camera.getWorldDirection(this._v || (this._v = new THREE.Vector3()));
    this.root.rotation.y += yaw - Math.atan2(-d.x, -d.z);
  }

  /** Get world-space aim ray { origin, dir } from VR dominant hand OR Desktop center camera. */
  getAimRay() {
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3(0, 0, -1);

    if (this.inXR) {
      const dom = this.getDominantController();
      dom.ctrl.getWorldPosition(origin);
      const q = new THREE.Quaternion();
      dom.ctrl.getWorldQuaternion(q);
      dir.applyQuaternion(q).normalize();
    } else {
      this.camera.getWorldPosition(origin);
      this.camera.getWorldDirection(dir).normalize();
    }
    return { origin, dir };
  }

  getPlayerWorldPos() {
    return this.root.position.clone();
  }

  getHeadWorldPos() {
    const p = new THREE.Vector3();
    this.camera.getWorldPosition(p);
    return p;
  }

  /** Poll VR gamepads, update teleport arc, snap turn, desktop walking & collision. */
  update(dt, callbacks) {
    this.inXR = this.renderer.xr.isPresenting;
    this.desktopHandsGroup.visible = !this.inXR && this.playing;

    // Apply seated mode height offset cleanly
    const baseEye = this.inXR
      ? (this.state.settings.seated ? EYE_HEIGHT_SEATED_OFFSET : 0)
      : EYE_HEIGHT_STANDING;
    this.headPivot.position.y = baseEye;

    if (this.inXR) {
      this._updateVR(dt, callbacks);
    } else {
      this.aimRayLine.visible = false;
      this.teleportArc.visible = false;
      this.teleportRing.visible = false;
      if (this.playing) this._updateDesktop(dt);
    }

    // Gentle cloud-sea safety rescue (Proposal §01: zero punishing fall/death!)
    if (this.root.position.y < -9) {
      this.teleportTo(this.lastSafePos.x, this.lastSafePos.y + 0.5, this.lastSafePos.z);
      callbacks?.onToast?.('☁️ ふわふわの雲がキャッチして元の島に戻してくれたよ！');
    }
  }

  _updateVR(dt, callbacks) {
    if (this._lastWatchHandedness !== this.state.settings.handedness) {
      this._syncControllerHandVisuals();
    }
    const dom = this.getDominantController();
    const off = this.getOffController();

    // Attach held item preview to dominant hand
    if (this.vrHeldAnchor.parent !== dom.ctrl) {
      dom.ctrl.add(this.vrHeldAnchor);
    }

    // Poll XRInputSource gamepads
    for (const c of this.controllers) {
      c.triggerDown = false;
      c.squeezeDown = false;
      c.aDown = false;
      c.bDown = false;
      const gp = c.source?.gamepad;
      if (!gp) {
        c.triggerHeld = false;
        c.squeezeHeld = false;
        c.stickX = 0;
        c.stickY = 0;
        continue;
      }
      const trig = (gp.buttons[0]?.value || 0) > 0.55;
      if (trig && !c.triggerHeld) c.triggerDown = true;
      c.triggerHeld = trig;

      const sq = (gp.buttons[1]?.value || 0) > 0.55;
      if (sq && !c.squeezeHeld) c.squeezeDown = true;
      c.squeezeHeld = sq;

      const btnA = !!gp.buttons[4]?.pressed;
      if (btnA && !c._aHeld) c.aDown = true;
      c._aHeld = btnA;

      const btnB = !!gp.buttons[5]?.pressed;
      if (btnB && !c._bHeld) c.bDown = true;
      c._bHeld = btnB;

      c.stickX = Math.abs(gp.axes[2] || 0) > 0.16 ? gp.axes[2] : 0;
      c.stickY = Math.abs(gp.axes[3] || 0) > 0.16 ? gp.axes[3] : 0;
    }

    // Update aim laser line from dominant hand
    const { origin, dir } = this.getAimRay();
    const posAttr = this.aimRayLine.geometry.attributes.position;
    posAttr.setXYZ(0, origin.x, origin.y, origin.z);
    posAttr.setXYZ(1, origin.x + dir.x * 8, origin.y + dir.y * 8, origin.z + dir.z * 8);
    posAttr.needsUpdate = true;
    this.aimRayLine.visible = true;

    // Off-hand A/X toggles 3D Wrist Menu; Dominant A cycles visible hotbar slots; Dominant B rotates 90°
    if (dom.triggerDown) this._vrTriggeredOnce = true;
    if (off.aDown) callbacks?.onToggleWristMenu?.();
    if (dom.aDown && this.state.getVisibleHotbar().length > 1) {
      this._vrSlotCueTimer = 0;
      this.state.selectHotbar(this.state.hotbarIndex + 1);
      this.audio?.playUiClick();
      this.pulseHaptic(dom, 0.22, 22);
    }
    if (dom.bDown) {
      this.state.rotate90();
      this.pulseHaptic(dom, 0.25, 25);
    }

    // Dominant stick X -> Snap Turn (VR comfort default!)
    this._snapCooldown = Math.max(0, this._snapCooldown - dt);
    const snapDeg = this.state.settings.snapTurn;
    if (snapDeg > 0) {
      if (Math.abs(dom.stickX) > 0.65 && this._snapCooldown <= 0) {
        const rad = THREE.MathUtils.degToRad(snapDeg) * (dom.stickX > 0 ? -1 : 1);
        this.root.rotation.y += rad;
        this._snapCooldown = 0.28;
      }
    } else if (Math.abs(dom.stickX) > 0.16) {
      this.root.rotation.y -= dom.stickX * dt * 1.6;
    }

    // Off-hand stick -> Teleport Arc (default) OR Smooth Locomotion
    if (this.state.settings.locomotion === 'teleport') {
      if (off.stickY < -0.45) {
        this._computeTeleportArc(off);
      } else if (this.teleportActive) {
        if (this.teleportTarget) {
          this.teleportTo(this.teleportTarget.x, this.teleportTarget.y, this.teleportTarget.z);
          this.pulseHaptic(off, 0.3, 30);
          this._vrMovedOnce = true;
        }
        this.teleportActive = false;
        this.teleportTarget = null;
        this.teleportArc.visible = false;
        this.teleportRing.visible = false;
      }
    } else {
      this.teleportArc.visible = false;
      this.teleportRing.visible = false;
      if (Math.abs(off.stickX) > 0.1 || Math.abs(off.stickY) > 0.1) {
        const fwd = new THREE.Vector3();
        this.camera.getWorldDirection(fwd);
        fwd.y = 0;
        if (fwd.lengthSq() > 1e-4) fwd.normalize();
        const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
        const speed = 4.2 * dt;
        const nx = this.root.position.x + (fwd.x * -off.stickY + right.x * off.stickX) * speed;
        const nz = this.root.position.z + (fwd.z * -off.stickY + right.z * off.stickX) * speed;
        const surf = this.world.findSurfaceY(nx, nz, this.root.position.y + 1.2);
        if (surf !== null && Math.abs(surf - this.root.position.y) <= 1.5) {
          this.root.position.set(nx, surf, nz);
          this.lastSafePos.copy(this.root.position);
          this._vrMovedOnce = true;
        }
      }
    }
  }

  _computeTeleportArc(offCtrl) {
    this.teleportActive = true;
    const o = new THREE.Vector3();
    const d = new THREE.Vector3(0, 0, -1);
    const q = new THREE.Quaternion();
    offCtrl.ctrl.getWorldPosition(o);
    offCtrl.ctrl.getWorldQuaternion(q);
    d.applyQuaternion(q).normalize();

    const speed = 10.5;
    const g = 14.0;
    const pts = this.teleportArc.geometry.attributes.position;
    let landing = null;

    for (let i = 0; i <= 20; i++) {
      const t = i * 0.07;
      const px = o.x + d.x * speed * t;
      const py = o.y + d.y * speed * t - 0.5 * g * t * t;
      const pz = o.z + d.z * speed * t;
      pts.setXYZ(i, px, py, pz);

      if (!landing && i > 1) {
        const surf = this.world.findSurfaceY(px, pz, py + 0.8);
        if (surf !== null && py <= surf + 0.35 && py >= surf - 1.2) {
          landing = new THREE.Vector3(px, surf, pz);
        }
      }
    }
    pts.needsUpdate = true;
    this.teleportArc.visible = true;
    this.teleportTarget = landing;
    if (landing) {
      this.teleportRing.position.set(landing.x, landing.y + 0.04, landing.z);
      this.teleportRing.visible = true;
    } else {
      this.teleportRing.visible = false;
    }
  }

  _updateDesktop(dt) {
    // Apply look orientation
    this.headPivot.rotation.set(0, this.yaw, 0);
    this.camera.rotation.set(this.pitch, 0, 0);

    // Subtle hand bob when moving
    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;
    moveF += this.touchMove.y;
    moveR += this.touchMove.x;

    const len = Math.hypot(moveF, moveR);
    if (len > 1) { moveF /= len; moveR /= len; }

    const speed = 5.4;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const dx = (-sinY * moveF + cosY * moveR) * speed * dt;
    const dz = (-cosY * moveF - sinY * moveR) * speed * dt;

    // Gentle step-up voxel collision (allows walking smoothly up 1-block stairs & bridges!)
    const nextX = this.root.position.x + dx;
    const nextZ = this.root.position.z + dz;
    const curY = this.root.position.y;

    const blockedAt = (wx, wz) => {
      const ix = Math.floor(wx);
      const iz = Math.floor(wz);
      const headBlocked = this.world.has(ix, Math.floor(curY + 1.15), iz);
      const chestBlocked = this.world.has(ix, Math.floor(curY + 0.6), iz);
      return headBlocked || chestBlocked;
    };

    if (!blockedAt(nextX, this.root.position.z)) this.root.position.x = nextX;
    if (!blockedAt(this.root.position.x, nextZ)) this.root.position.z = nextZ;

    // Jump & gentle floaty cloud-world gravity
    if ((this.keys.has('Space')) && this.onGround) {
      this.velY = 6.4;
      this.onGround = false;
    }

    this.velY -= 16.0 * dt;
    this.root.position.y += this.velY * dt;

    const surf = this.world.findSurfaceY(this.root.position.x, this.root.position.z, this.root.position.y + 0.6);
    if (surf !== null && this.root.position.y <= surf && this.velY <= 0 && (surf - this.root.position.y) < 1.35) {
      this.root.position.y = surf;
      this.velY = 0;
      this.onGround = true;
      this.lastSafePos.copy(this.root.position);
    } else {
      this.onGround = false;
    }

    // Soft walk bob + cozy swing on place/gather
    const bob = len > 0.1 && this.onGround ? Math.sin(performance.now() * 0.01) * 0.014 : 0;
    if (this._handSwing > 0) this._handSwing = Math.max(0, this._handSwing - dt * 5.2);
    const swing = Math.sin(this._handSwing * Math.PI);
    this.desktopHandAnchor.position.y = -0.22 + bob + swing * 0.055;
    this.desktopHandAnchor.position.z = -0.54 - swing * 0.1;
    this.desktopHandAnchor.rotation.x = -swing * 0.32;
    this.desktopLeftHand.position.y = -0.23 - bob * 0.6;
  }

  addLookDelta(dx, dy) {
    this.yaw -= dx * 0.0024;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * 0.0024));
  }
}
