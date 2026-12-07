// js/xr/rig.js — WebXR (Meta Quest 3/3S) + PC Desktop + Touch Player Rig.
// Features: Fluffy plush VR hands with glowing cloud wristband watch, held item preview,
// parabolic teleport arc, snap turn, seated mode, handedness swap, smooth desktop FPS + auto cloud-rescue.
import * as THREE from 'three';
import { EYE_HEIGHT_STANDING, EYE_HEIGHT_SEATED_OFFSET, ITEMS } from '../core/constants.js';
import { applyPlushFresnel, addFurShells } from '../world/textures.js';

export class PlayerRig {
  constructor(renderer, scene, camera, voxelWorld, state, audio) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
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
    this._blockTextures = null;
    this._miniBoxGeo = null;

    this._initVRControllers();
    this.updateHeldVisual(state.getSelectedItemId());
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
      roughness: 0.92,
      emissive: '#FFEBF5',
      emissiveIntensity: 0.18,
    }), '#FFFFFF', 1.85, 0.45);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), furMat);
    palm.scale.set(1.02, 0.84, 1.28);
    addFurShells(palm, '#FFF9F5', null, 3, 0.06);
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), furMat);
    thumb.position.set(withWatch ? 0.056 : -0.056, 0.015, -0.01);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.062, 0.15, 10), furMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.z = 0.11;
    addFurShells(wrist, '#FFF9F5', null, 2, 0.05);
    g.add(palm, thumb, wrist);

    if (withWatch) {
      // Glowing pastel cloud wristband watch (05_VR操作とメニュー.jpg & 06_クラフトと持ち物.jpg!)
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.062, 0.014, 8, 20),
        new THREE.MeshStandardMaterial({ color: '#9FD6FF', emissive: '#58B4FF', emissiveIntensity: 0.65 }),
      );
      band.position.z = 0.095;
      const wc = document.createElement('canvas');
      wc.width = 128; wc.height = 128;
      const wctx = wc.getContext('2d');
      wctx.fillStyle = '#6DC4FF';
      wctx.fillRect(0, 0, 128, 128);
      wctx.strokeStyle = '#E0FAFF';
      wctx.lineWidth = 10;
      wctx.strokeRect(8, 8, 112, 112);
      // Cute white cloud silhouette emblem
      wctx.fillStyle = '#FFFFFF';
      for (const [cx, cy, r] of [[44, 72, 18], [64, 58, 23], [86, 72, 17], [56, 76, 16], [74, 76, 16]]) {
        wctx.beginPath(); wctx.arc(cx, cy, r, 0, Math.PI * 2); wctx.fill();
      }
      const wTex = new THREE.CanvasTexture(wc);
      wTex.colorSpace = THREE.SRGBColorSpace;
      const face = new THREE.Mesh(
        new THREE.BoxGeometry(0.062, 0.02, 0.062),
        new THREE.MeshStandardMaterial({ map: wTex, emissiveMap: wTex, emissive: '#A8ECFF', emissiveIntensity: 0.75 }),
      );
      face.position.set(0, 0.06, 0.095);
      g.add(band, face);
    } else {
      // Delicate glowing pastel cyan wrist ring (matches image.png right hand!)
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.058, 0.006, 8, 20),
        new THREE.MeshBasicMaterial({ color: '#B4F0FF', transparent: true, opacity: 0.85 }),
      );
      ring.position.z = 0.085;
      g.add(ring);
    }
    return g;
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

  updateHeldVisual(itemId) {
    if (this.heldItemId === itemId) return;
    this.heldItemId = itemId;

    const makeMini = () => {
      const item = ITEMS[itemId] || ITEMS.cream_plush;
      const g = new THREE.Group();
      if (item.kind === 'tool') {
        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.02, 0.3, 8),
          new THREE.MeshStandardMaterial({ color: '#C79263', roughness: 0.8 }),
        );
        handle.rotation.x = -0.45;
        g.add(handle);
        const headCol = item.id === 'watering_can' ? '#73B8EC' : item.id === 'dye_brush' ? this.state.getCurrentDye().hex : '#92DCFF';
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
        let furTex = tex;
        if (item.id === 'pink_plush' && this._blockTextures?.plush_pink_top) {
          const sideMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
            map: this._blockTextures.plush_two_tone,
            normalMap: nMap,
            normalScale: new THREE.Vector2(0.62, 0.62),
            emissive: new THREE.Color('#FFF2F8'),
            emissiveIntensity: 0.1,
            roughness: 0.9,
          }), '#FFF6FA', 1.85, 0.4);
          const topMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
            map: this._blockTextures.plush_pink_top,
            normalMap: nMap,
            normalScale: new THREE.Vector2(0.65, 0.65),
            emissive: new THREE.Color('#FFF2F8'),
            emissiveIntensity: 0.12,
            roughness: 0.9,
          }), '#FFF6FA', 1.85, 0.42);
          const botMat = new THREE.MeshStandardMaterial({
            map: this._blockTextures.plush_cream_bottom,
            roughness: 0.9,
          });
          mat = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
          furTex = [
            this._blockTextures.plush_two_tone,
            this._blockTextures.plush_two_tone,
            this._blockTextures.plush_pink_top,
            this._blockTextures.plush_cream_bottom,
            this._blockTextures.plush_two_tone,
            this._blockTextures.plush_two_tone,
          ];
        } else {
          const isTwoTone = item.id === 'pink_plush' || item.id === 'grass' || item.id === 'wood_plank';
          mat = applyPlushFresnel(new THREE.MeshStandardMaterial({
            map: tex,
            normalMap: nMap,
            normalScale: new THREE.Vector2(0.62, 0.62),
            color: tex && isTwoTone ? 0xffffff : (item.color || '#FFF6EB'),
            emissive: item.emissive ? new THREE.Color(item.emissive) : new THREE.Color('#FFF2F8'),
            emissiveIntensity: item.emissive ? 0.55 : 0.1,
            roughness: 0.9,
          }), '#FFF6FA', 1.85, 0.4);
        }
        const m = new THREE.Mesh(geo, mat);
        m.scale.setScalar(0.162);
        // True 3D fluffy multi-shell fur around held plush blocks (just like image.png!)
        if (item.sound === 'cotton') {
          addFurShells(m, item.color || '#FFF6EB', furTex, 3, 0.068);
        }
        g.add(m);
      }
      return g;
    };

    while (this.desktopHeldAnchor.children.length) this.desktopHeldAnchor.remove(this.desktopHeldAnchor.children[0]);
    this.desktopHeldAnchor.add(makeMini());

    while (this.vrHeldAnchor.children.length) this.vrHeldAnchor.remove(this.vrHeldAnchor.children[0]);
    this.vrHeldAnchor.add(makeMini());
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

    // Off-hand A/X toggles 3D Wrist Menu; Dominant B/Y rotates block 90°
    if (off.aDown) callbacks?.onToggleWristMenu?.();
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
