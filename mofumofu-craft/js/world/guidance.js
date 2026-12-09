// js/world/guidance.js — 3D Spatial Affordances: Objective Sky Beacon, Flowing Stardust Trail,
// Single-Focus 3D Action Signpost, Glowing Ep.3 House Plot Frame & Animated Rainbow Bridge Arches!
import * as THREE from 'three';
import { SKY_BRIDGES } from './bridges.js';

export class GuidanceSystem {
  constructor(scene) {
    this.scene = scene;
    this._t = 0;
    this.targetPos = null;
    this.visible = true;
    this._rainbowTrailTimer = 0;

    // 1. Objective Sky Beacon (soft golden light pillar + floating star crystal + pulsing ground halo)
    this.beaconGroup = new THREE.Group();
    this.beaconGroup.visible = false;

    const beamGeo = new THREE.CylinderGeometry(0.18, 0.42, 16, 14, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#FFE87A',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.beam = new THREE.Mesh(beamGeo, beamMat);
    this.beam.position.y = 8.4;

    const starGeo = new THREE.OctahedronGeometry(0.36, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: '#FFF49E',
      emissive: '#FFC93C',
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });
    this.star = new THREE.Mesh(starGeo, starMat);
    this.star.position.y = 2.75;

    const haloGeo = new THREE.TorusGeometry(0.56, 0.055, 8, 28);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#9BE5FF',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.halo = new THREE.Mesh(haloGeo, haloMat);
    this.halo.rotation.x = Math.PI / 2;
    this.halo.position.y = 2.75;

    const ringGeo = new THREE.RingGeometry(0.62, 0.88, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#FFE26A',
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.groundRing = new THREE.Mesh(ringGeo, ringMat);
    this.groundRing.rotation.x = -Math.PI / 2;
    this.groundRing.position.y = 0.08;

    this.beaconGroup.add(this.beam, this.star, this.halo, this.groundRing);
    scene.add(this.beaconGroup);

    // 2. Flowing 3D Stardust Firefly Trail (6 delicate foot-level glowing orbs drifting from feet -> target!)
    this.trailGroup = new THREE.Group();
    this.trailOrbs = [];
    const trailCols = ['#FFE97A', '#FFA8D6', '#84DCFF', '#C4A8FF', '#94ECC0', '#FFD87A'];
    const orbGeo = new THREE.SphereGeometry(0.068, 10, 8);
    const glowRingGeo = new THREE.SphereGeometry(0.12, 8, 6);
    for (let i = 0; i < 6; i++) {
      const wrap = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({
        color: trailCols[i],
        transparent: true,
        opacity: 0.9,
      });
      const glowMat = new THREE.MeshBasicMaterial({
        color: trailCols[i],
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      wrap.add(new THREE.Mesh(orbGeo, coreMat), new THREE.Mesh(glowRingGeo, glowMat));
      wrap.visible = false;
      this.trailGroup.add(wrap);
      this.trailOrbs.push({ wrap, coreMat, glowMat, baseCol: trailCols[i], phase: i / 6 });
    }
    scene.add(this.trailGroup);

    // 3. Single-Focus World-Space 3D Action Signpost (floats ONLY over the current active objective!)
    this._signCanvas = document.createElement('canvas');
    this._signCanvas.width = 512;
    this._signCanvas.height = 112;
    this._signCtx = this._signCanvas.getContext('2d');
    this._signTex = new THREE.CanvasTexture(this._signCanvas);
    this._signTex.colorSpace = THREE.SRGBColorSpace;
    this.signSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this._signTex,
      transparent: true,
      depthTest: false,
      toneMapped: false,
    }));
    this.signSprite.scale.set(2.55, 0.56, 1);
    this.signSprite.renderOrder = 12;
    this.signSprite.visible = false;
    this._signText = '';
    this._signBaseY = 2.4;
    scene.add(this.signSprite);

    // 4. Ep.3 Glowing Ground Build Plot Frame (x: -5..0, z: -6..-1 -> width 6, depth 6, center -2.0, -3.0)
    this.housePlotGroup = this._buildHousePlotFrame();
    this.housePlotGroup.visible = false;
    scene.add(this.housePlotGroup);

    // 5. Shimmering Rainbow Light Arches for each unlocked Sky Bridge!
    this.bridgeGroup = new THREE.Group();
    scene.add(this.bridgeGroup);
    this._bridgeMeshes = new Map();
    this._archReveals = new Map(); // islandId -> progress 0..1
    this._buildBridgeArches();
  }

  _buildHousePlotFrame() {
    const g = new THREE.Group();
    // Covers voxels x=-5..0 (world -5..1) and z=-6..-1 (world -6..0)
    g.position.set(-2.0, 1.04, -3.0);

    // Soft glowing translucent ground carpet
    this._plotFloorMat = new THREE.MeshBasicMaterial({
      color: '#FFF1B8',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.85, 5.85), this._plotFloorMat);
    floor.rotation.x = -Math.PI / 2;
    g.add(floor);

    // Luminous perimeter border bars
    this._plotBorderMat = new THREE.MeshBasicMaterial({
      color: '#FFD85E',
      transparent: true,
      opacity: 0.88,
    });
    const barThick = 0.12;
    const north = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.06, barThick), this._plotBorderMat);
    north.position.set(0, 0.03, -2.95);
    const south = north.clone(); south.position.z = 2.95;
    const west = new THREE.Mesh(new THREE.BoxGeometry(barThick, 0.06, 6.0), this._plotBorderMat);
    west.position.set(-2.95, 0.03, 0);
    const east = west.clone(); east.position.x = 2.95;
    g.add(north, south, west, east);

    // 4 cute pastel corner posts with floating star orbs
    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.85, 10);
    const postMat = new THREE.MeshStandardMaterial({
      color: '#FFE084',
      emissive: '#FFC947',
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const capGeo = new THREE.OctahedronGeometry(0.16, 0);
    const capMat = new THREE.MeshBasicMaterial({ color: '#FFB4DA' });
    this._plotCaps = [];
    for (const [cx, cz] of [[-2.95, -2.95], [2.95, -2.95], [-2.95, 2.95], [2.95, 2.95]]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(cx, 0.42, cz);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(cx, 1.02, cz);
      g.add(post, cap);
      this._plotCaps.push(cap);
    }

    // 5 Holographic "Place Here!" Starter Blueprint Guides (4 foundation blocks + 1 glowing lantern silhouette!)
    const ghostGeo = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    const ghostEdges = new THREE.EdgesGeometry(ghostGeo);
    this._plotBlockMat = new THREE.MeshBasicMaterial({
      color: '#9BE8FF',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const ghostLineMat = new THREE.LineBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.9,
    });
    this._plotBlockGuides = [];
    // Cozy L-shape corner inside plot (local offsets relative to center (-2.0, 1.04, -3.0))
    const blockOffsets = [
      [-0.5, 0.48, -0.5],
      [0.5, 0.48, -0.5],
      [1.5, 0.48, -0.5],
      [-0.5, 0.48, 0.5],
    ];
    for (const [bx, by, bz] of blockOffsets) {
      const bg = new THREE.Group();
      bg.position.set(bx, by, bz);
      bg.add(new THREE.Mesh(ghostGeo, this._plotBlockMat), new THREE.LineSegments(ghostEdges, ghostLineMat));
      g.add(bg);
      this._plotBlockGuides.push(bg);
    }

    // Glowing golden Lantern placement silhouette right at the cozy front entrance!
    const lg = new THREE.Group();
    lg.position.set(0.5, 0.42, 0.5);
    this._plotLanternCoreMat = new THREE.MeshBasicMaterial({
      color: '#FFE678',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const lBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.52, 12), this._plotLanternCoreMat);
    const lCap = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.24, 12),
      new THREE.MeshBasicMaterial({ color: '#FFC654', transparent: true, opacity: 0.58, depthWrite: false }),
    );
    lCap.position.y = 0.36;
    const lRing = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.48, 24),
      new THREE.MeshBasicMaterial({ color: '#FFF08A', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    lRing.rotation.x = -Math.PI / 2;
    lRing.position.y = -0.38;
    lg.add(lBody, lCap, lRing);
    g.add(lg);
    this._plotLanternGuide = lg;
    this._ep3Blocks = 0;
    this._ep3Lamps = 0;

    return g;
  }

  _buildBridgeArches() {
    const rainbowCols = ['#FFA8CE', '#FFE084', '#A4F0D0', '#96D8FF', '#CBB8FF'];
    for (const br of SKY_BRIDGES) {
      const g = new THREE.Group();
      const midX = (br.from.x + br.to.x) * 0.5 + 0.5;
      const midY = (br.from.y + br.to.y) * 0.5 + 0.6;
      const midZ = (br.from.z + br.to.z) * 0.5 + 0.5;
      const dx = br.to.x - br.from.x;
      const dz = br.to.z - br.from.z;
      const dist = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);

      const openGroup = new THREE.Group();
      openGroup.position.set(midX, midY, midZ);
      openGroup.rotation.y = yaw;

      const archRadius = Math.max(2.6, Math.min(6.2, dist * 0.42));
      rainbowCols.forEach((hex, idx) => {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(archRadius - idx * 0.14, 0.075, 8, 28, Math.PI),
          new THREE.MeshBasicMaterial({
            color: hex,
            transparent: true,
            opacity: 0.56,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        arc.rotation.y = Math.PI / 2;
        openGroup.add(arc);
      });

      // Glowing star orbs at start & end of the bridge
      const orbGeo = new THREE.SphereGeometry(0.24, 12, 10);
      const orbMat = new THREE.MeshBasicMaterial({ color: br.color || '#FFF0A0' });
      for (const end of [br.from, br.to]) {
        const orb = new THREE.Mesh(orbGeo, orbMat);
        orb.position.set(end.x + 0.5, end.y + 1.55, end.z + 0.5);
        g.add(orb);
      }

      openGroup.visible = false;
      g.visible = false;
      g.add(openGroup);
      this.bridgeGroup.add(g);
      this._bridgeMeshes.set(br.toIsland, { root: g, openGroup });
    }
  }

  syncBridges(unlockedIslandIds) {
    const unlocked = new Set(unlockedIslandIds || ['village']);
    for (const [islandId, entry] of this._bridgeMeshes.entries()) {
      const open = unlocked.has(islandId);
      entry.root.visible = open;
      entry.openGroup.visible = open;
      if (open && !this._archReveals.has(islandId)) {
        entry.openGroup.scale.setScalar(1);
      }
    }
  }

  /** Play elastic scale-in reveal on a freshly built Rainbow Sky Bridge arch! */
  playBridgeArchReveal(islandId) {
    const entry = this._bridgeMeshes.get(islandId);
    if (!entry) return;
    entry.root.visible = true;
    entry.openGroup.visible = true;
    entry.openGroup.scale.setScalar(0.01);
    this._archReveals.set(islandId, 0);
  }

  /** Briefly pulse the stardust trail in rainbow colors (ideal VR cue when a new bridge opens!). */
  pulseRainbow(seconds = 3.5) {
    this._rainbowTrailTimer = Math.max(this._rainbowTrailTimer, seconds);
  }

  setTarget(pos) {
    if (!pos) {
      this.targetPos = null;
      this.beaconGroup.visible = false;
      for (const o of this.trailOrbs) o.wrap.visible = false;
      return;
    }
    const next = new THREE.Vector3(pos.x, pos.y, pos.z);
    if (!this.targetPos) {
      this.beaconGroup.position.copy(next);
    }
    this.targetPos = next;
    this.beaconGroup.visible = this.visible;
  }

  setHousePlotVisible(show) {
    this._plotActive = !!show;
    this.housePlotGroup.visible = this._plotActive && this.visible;
  }

  setHousePlotProgress(blocks = 0, lamps = 0) {
    this._ep3Blocks = blocks;
    this._ep3Lamps = lamps;
  }

  /** Render ONE crisp pastel world-space 3D action signpost over the current active objective. */
  setSignpost(pos, text) {
    if (!pos || !text) {
      this._signActive = false;
      this.signSprite.visible = false;
      return;
    }
    this._signActive = true;
    this.signSprite.visible = this.visible;
    this._signBaseY = pos.y;
    this.signSprite.position.set(pos.x, pos.y, pos.z);

    if (this._signText !== text) {
      this._signText = text;
      const ctx = this._signCtx;
      const w = this._signCanvas.width;
      const h = this._signCanvas.height;
      ctx.clearRect(0, 0, w, h);

      // Crisp high-readability pastel pill (calibrated below bloom threshold so text stays razor sharp!)
      ctx.save();
      ctx.fillStyle = 'rgba(46, 56, 98, 0.88)';
      ctx.strokeStyle = '#FFD35E';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.roundRect(14, 14, w - 28, h - 28, 42);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 32px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 1);
      ctx.restore();
      this._signTex.needsUpdate = true;
    }
  }

  /** Compute compass direction arrow and distance relative to player position & look yaw. */
  getCompassInfo(playerPos, cameraForward) {
    if (!this.targetPos || !playerPos) return null;
    const dx = this.targetPos.x - playerPos.x;
    const dz = this.targetPos.z - playerPos.z;
    const dist = Math.hypot(dx, dz);

    let arrow = '↑';
    if (cameraForward && dist > 1.2) {
      const fx = cameraForward.x;
      const fz = cameraForward.z;
      const fLen = Math.hypot(fx, fz) || 1;
      const nfx = fx / fLen;
      const nfz = fz / fLen;
      const ndx = dx / dist;
      const ndz = dz / dist;
      const dot = nfx * ndx + nfz * ndz;
      const cross = nfx * ndz - nfz * ndx;
      const angle = Math.atan2(cross, dot);
      const deg = (angle * 180) / Math.PI;
      if (deg >= -22.5 && deg < 22.5) arrow = '↑';
      else if (deg >= 22.5 && deg < 67.5) arrow = '↗';
      else if (deg >= 67.5 && deg < 112.5) arrow = '→';
      else if (deg >= 112.5 && deg < 157.5) arrow = '↘';
      else if (deg >= -67.5 && deg < -22.5) arrow = '↖';
      else if (deg >= -112.5 && deg < -67.5) arrow = '←';
      else if (deg >= -157.5 && deg < -112.5) arrow = '↙';
      else arrow = '↓';
    }
    return { dist: Math.round(dist), arrow };
  }

  update(dt, playerPos = null) {
    this._t += dt;
    if (this._rainbowTrailTimer > 0) this._rainbowTrailTimer = Math.max(0, this._rainbowTrailTimer - dt);

    // 1. Objective Beacon pulse
    if (this.targetPos && this.beaconGroup.visible) {
      this.beaconGroup.position.lerp(this.targetPos, Math.min(1, dt * 8));
      this.star.rotation.y = this._t * 1.9;
      this.star.position.y = 2.75 + Math.sin(this._t * 3.1) * 0.24;
      this.halo.position.y = this.star.position.y;
      this.halo.rotation.z = this._t * 1.4;
      const pulse = 0.85 + 0.25 * Math.sin(this._t * 3.6);
      this.groundRing.scale.setScalar(pulse);
      this.beam.material.opacity = 0.18 + 0.08 * Math.sin(this._t * 2.4);
    }

    // 2. Flowing Stardust Trail hugging the ground from player feet -> active target (auto-hides within 3.5m!)
    const showTrail = this.visible && this.targetPos && playerPos;
    if (showTrail) {
      const dx = this.targetPos.x - playerPos.x;
      const dz = this.targetPos.z - playerPos.z;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist < 3.5) {
        for (const o of this.trailOrbs) o.wrap.visible = false;
      } else {
        const fadeNear = Math.min(1, (horizDist - 3.5) / 2.2);
        const dirX = dx / horizDist;
        const dirZ = dz / horizDist;
        const startX = playerPos.x + dirX * 1.6;
        const startY = playerPos.y + 0.22;
        const startZ = playerPos.z + dirZ * 1.6;
        const endDist = Math.min(horizDist - 1.1, 14.0);
        const endX = playerPos.x + dirX * endDist;
        const endY = this.targetPos.y + 0.22;
        const endZ = playerPos.z + dirZ * endDist;
        const rainbowActive = this._rainbowTrailTimer > 0;

        for (let i = 0; i < this.trailOrbs.length; i++) {
          const o = this.trailOrbs[i];
          const u = (this._t * 0.42 + o.phase) % 1;
          const arcY = Math.sin(u * Math.PI) * 0.24 + Math.sin(this._t * 3.5 + i) * 0.05;
          const sway = Math.sin(u * Math.PI * 2 + this._t * 2.2) * 0.26;
          const px = startX + (endX - startX) * u - dirZ * sway;
          const py = startY + (endY - startY) * u + arcY;
          const pz = startZ + (endZ - startZ) * u + dirX * sway;
          o.wrap.position.set(px, py, pz);
          o.wrap.visible = true;
          const edgeFade = Math.sin(u * Math.PI);
          const sc = (0.68 + 0.48 * edgeFade) * (rainbowActive ? 1.32 : 1.0);
          o.wrap.scale.setScalar(sc);
          o.coreMat.opacity = Math.min(0.95, fadeNear * edgeFade * 1.15);
          o.glowMat.opacity = Math.min(0.38, fadeNear * edgeFade * (rainbowActive ? 0.6 : 0.34));
          if (rainbowActive) {
            o.coreMat.color.setHSL(((this._t * 0.7 + i * 0.16) % 1), 0.9, 0.74);
            o.glowMat.color.copy(o.coreMat.color);
          } else {
            o.coreMat.color.set(o.baseCol);
            o.glowMat.color.set(o.baseCol);
          }
        }
      }
    } else {
      for (const o of this.trailOrbs) o.wrap.visible = false;
    }

    // 3. Gentle float on the single 3D Action Signpost
    this.signSprite.visible = this.visible && !!this._signActive;
    if (this.signSprite.visible) {
      this.signSprite.position.y = this._signBaseY + Math.sin(this._t * 2.8) * 0.08;
    }

    // 4. Breathing glow on Ep.3 House Plot Frame + 3D Blueprint Placement Guides!
    this.housePlotGroup.visible = this.visible && !!this._plotActive;
    if (this.housePlotGroup.visible) {
      const b = 0.5 + 0.5 * Math.sin(this._t * 3.0);
      this._plotFloorMat.opacity = 0.15 + b * 0.14;
      this._plotBorderMat.opacity = 0.72 + b * 0.26;
      for (let i = 0; i < this._plotCaps.length; i++) {
        this._plotCaps[i].rotation.y = this._t * 2.1 + i;
        this._plotCaps[i].position.y = 1.02 + Math.sin(this._t * 3.2 + i) * 0.08;
      }
      if (this._plotBlockGuides) {
        this._plotBlockMat.opacity = 0.22 + b * 0.18;
        for (let i = 0; i < this._plotBlockGuides.length; i++) {
          const bg = this._plotBlockGuides[i];
          bg.visible = i >= (this._ep3Blocks || 0);
          if (bg.visible) {
            bg.position.y = 0.48 + Math.sin(this._t * 2.8 + i * 0.9) * 0.04;
          }
        }
      }
      if (this._plotLanternGuide) {
        this._plotLanternGuide.visible = (this._ep3Lamps || 0) < 1;
        const focusLantern = (this._ep3Blocks || 0) >= 4;
        const sc = focusLantern ? (1.12 + b * 0.14) : 0.85;
        this._plotLanternGuide.scale.setScalar(sc);
        this._plotLanternGuide.position.y = 0.42 + Math.sin(this._t * 3.6) * (focusLantern ? 0.08 : 0.03);
        this._plotLanternCoreMat.opacity = focusLantern ? (0.48 + b * 0.34) : 0.22;
      }
    }

    // 5. Elastic reveal animation for newly unlocked Rainbow Bridge Light Arches
    for (const [islandId, p] of Array.from(this._archReveals.entries())) {
      const next = Math.min(1, p + dt * 1.35);
      const entry = this._bridgeMeshes.get(islandId);
      if (entry) {
        // Elastic ease-out pop (0 -> 1.06 -> 1.0)
        const s = next < 0.75
          ? (next / 0.75) * 1.06
          : 1.06 - ((next - 0.75) / 0.25) * 0.06;
        entry.openGroup.scale.setScalar(Math.max(0.01, s));
      }
      if (next >= 1) this._archReveals.delete(islandId);
      else this._archReveals.set(islandId, next);
    }
  }
}
