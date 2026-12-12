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

    // 4. Recommended Sunny House Plot Marker (visible before player lays down the Blueprint scroll!)
    this.housePlotGroup = this._buildHousePlotFrame();
    this.housePlotGroup.visible = false;
    scene.add(this.housePlotGroup);

    // 4b. Dragon Quest Builders Live Blueprint Footprint Preview (follows cursor while holding 📜 Blueprint!)
    this.blueprintPreviewGroup = this._buildBlueprintPreview();
    this.blueprintPreviewGroup.visible = false;
    scene.add(this.blueprintPreviewGroup);

    // 4c. Laid-Down 3D Blueprint Parchment Mat + Interactive 9-Slot Layer-by-Layer Ghost Pool!
    this.blueprintMatGroup = this._buildBlueprintMat();
    this.blueprintMatGroup.visible = false;
    scene.add(this.blueprintMatGroup);

    this.blueprintGhostGroup = new THREE.Group();
    this.blueprintGhostGroup.visible = false;
    this._bpGhostSlots = [];
    this._bpActiveCells = [];
    this._bpHoveredKey = null;
    this._buildBlueprintGhostPool();
    scene.add(this.blueprintGhostGroup);

    // 5. Shimmering Rainbow Light Arches for each unlocked Sky Bridge!
    this.bridgeGroup = new THREE.Group();
    scene.add(this.bridgeGroup);
    this._bridgeMeshes = new Map();
    this._archReveals = new Map(); // islandId -> progress 0..1
    this._buildBridgeArches();
  }

  _makeBlueprintMatTexture(isPreview = false) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    // Rounded sky-blue architectural parchment backing
    ctx.fillStyle = isPreview ? 'rgba(116, 208, 255, 0.42)' : 'rgba(62, 152, 232, 0.78)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 484, 484, 30);
    ctx.fill();

    // Crisp outer double blueprint frame
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 150, 0.92)';
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.roundRect(28, 28, 456, 456, 22);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp 3x3 voxel grid lines (matches exact 3x3 house footprint!)
    const pad = 42;
    const inner = 512 - pad * 2;
    const cell = inner / 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 5;
    ctx.strokeRect(pad, pad, inner, inner);
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(pad + cell * i, pad);
      ctx.lineTo(pad + cell * i, pad + inner);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pad, pad + cell * i);
      ctx.lineTo(pad + inner, pad + cell * i);
      ctx.stroke();
    }

    // Center lantern icon hint (dx=1, dz=1)
    ctx.fillStyle = 'rgba(255, 235, 130, 0.48)';
    ctx.beginPath();
    ctx.arc(256, 256, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFF5B0';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Front Doorway chevron arrow at bottom-center (dx=1, dz=2 -> +Z front!)
    const dx = 256;
    const dy = pad + cell * 2.5;
    ctx.fillStyle = '#FFE87A';
    ctx.beginPath();
    ctx.moveTo(dx, dy - 34);
    ctx.lineTo(dx + 34, dy + 16);
    ctx.lineTo(dx + 14, dy + 16);
    ctx.lineTo(dx + 14, dy + 38);
    ctx.lineTo(dx - 14, dy + 38);
    ctx.lineTo(dx - 14, dy + 16);
    ctx.lineTo(dx - 34, dy + 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildHousePlotFrame() {
    const g = new THREE.Group();
    // Highlights recommended sunny flat plot around DEFAULT_BLUEPRINT_ORIGIN (-3, 1, -4) -> center (-1.5, 1.03, -2.5)
    g.position.set(-1.5, 1.03, -2.5);

    this._plotFloorMat = new THREE.MeshBasicMaterial({
      color: '#FFF1B8',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), this._plotFloorMat);
    floor.rotation.x = -Math.PI / 2;
    g.add(floor);

    this._plotBorderMat = new THREE.MeshBasicMaterial({
      color: '#FFD85E',
      transparent: true,
      opacity: 0.9,
    });
    const barThick = 0.1;
    const north = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.05, barThick), this._plotBorderMat);
    north.position.set(0, 0.025, -1.7);
    const south = north.clone(); south.position.z = 1.7;
    const west = new THREE.Mesh(new THREE.BoxGeometry(barThick, 0.05, 3.5), this._plotBorderMat);
    west.position.set(-1.7, 0.025, 0);
    const east = west.clone(); east.position.x = 1.7;
    g.add(north, south, west, east);

    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 0.65, 10);
    const postMat = new THREE.MeshStandardMaterial({
      color: '#FFE084',
      emissive: '#FFC947',
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const capGeo = new THREE.OctahedronGeometry(0.13, 0);
    const capMat = new THREE.MeshBasicMaterial({ color: '#9BE4FF' });
    this._plotCaps = [];
    for (const [cx, cz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(cx, 0.32, cz);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(cx, 0.82, cz);
      g.add(post, cap);
      this._plotCaps.push(cap);
    }
    return g;
  }

  _buildBlueprintPreview() {
    const g = new THREE.Group();
    const tex = this._makeBlueprintMatTexture(true);
    this._bpPreviewMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: '#B8F6FF',
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.36, 3.36), this._bpPreviewMat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.05;
    g.add(plane);

    // Translucent 3x3x3 wireframe volume box showing the cozy cottage size at a glance!
    const volGeo = new THREE.BoxGeometry(3.0, 3.0, 3.0);
    this._bpPreviewEdgeMat = new THREE.LineBasicMaterial({
      color: '#FFF4A8',
      transparent: true,
      opacity: 0.92,
    });
    const wire = new THREE.LineSegments(new THREE.EdgesGeometry(volGeo), this._bpPreviewEdgeMat);
    wire.position.y = 1.5;
    g.add(wire);
    return g;
  }

  _buildBlueprintMat() {
    const g = new THREE.Group();
    const tex = this._makeBlueprintMatTexture(false);
    this._bpMatPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.38, 3.38),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this._bpMatPlane.rotation.x = -Math.PI / 2;
    this._bpMatPlane.position.y = 0.035;
    g.add(this._bpMatPlane);

    // 4 cute blue-and-gold blueprint corner stakes around the 3x3 parchment mat
    const stakeGeo = new THREE.CylinderGeometry(0.055, 0.07, 0.55, 10);
    const stakeMat = new THREE.MeshStandardMaterial({
      color: '#72C4FA',
      emissive: '#3D9CE8',
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const gemGeo = new THREE.OctahedronGeometry(0.11, 0);
    const gemMat = new THREE.MeshBasicMaterial({ color: '#FFE67A' });
    this._bpMatGems = [];
    for (const [cx, cz] of [[-1.65, -1.65], [1.65, -1.65], [-1.65, 1.65], [1.65, 1.65]]) {
      const st = new THREE.Mesh(stakeGeo, stakeMat);
      st.position.set(cx, 0.27, cz);
      const gm = new THREE.Mesh(gemGeo, gemMat);
      gm.position.set(cx, 0.68, cz);
      g.add(st, gm);
      this._bpMatGems.push(gm);
    }
    return g;
  }

  _buildBlueprintGhostPool() {
    const boxGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const edgeGeo = new THREE.EdgesGeometry(boxGeo);
    for (let i = 0; i < 9; i++) {
      const wrap = new THREE.Group();
      const fillMat = new THREE.MeshBasicMaterial({
        color: '#FFF4DA',
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.92,
      });
      const cube = new THREE.Mesh(boxGeo, fillMat);
      const edges = new THREE.LineSegments(edgeGeo, edgeMat);

      // Lantern silhouette (shown only when cell.kind === 'lantern')
      const lanternGroup = new THREE.Group();
      const lCoreMat = new THREE.MeshBasicMaterial({
        color: '#FFE678',
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      });
      const lBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.52, 12), lCoreMat);
      const lCap = new THREE.Mesh(
        new THREE.ConeGeometry(0.36, 0.24, 12),
        new THREE.MeshBasicMaterial({ color: '#FFC654', transparent: true, opacity: 0.7, depthWrite: false }),
      );
      lCap.position.y = 0.35;
      const lRing = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.48, 24),
        new THREE.MeshBasicMaterial({ color: '#FFF08A', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
      );
      lRing.rotation.x = -Math.PI / 2;
      lRing.position.y = -0.4;
      lanternGroup.add(lBody, lCap, lRing);
      lanternGroup.visible = false;

      wrap.add(cube, edges, lanternGroup);
      wrap.visible = false;
      this.blueprintGhostGroup.add(wrap);
      this._bpGhostSlots.push({
        wrap,
        cube,
        edges,
        fillMat,
        edgeMat,
        lanternGroup,
        lCoreMat,
        cell: null,
        baseY: 0,
      });
    }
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

  /** Show live 3x3 Blueprint Mat placement preview at `origin` (turns mint-blue if valid, coral if blocked). */
  setBlueprintPreview(origin, valid = true) {
    if (!origin) {
      this._bpPreviewActive = false;
      this.blueprintPreviewGroup.visible = false;
      return;
    }
    this._bpPreviewActive = true;
    this.blueprintPreviewGroup.position.set(origin.x + 1.5, origin.y, origin.z + 1.5);
    this._bpPreviewMat.color.set(valid ? '#B8F6FF' : '#FF9EB6');
    this._bpPreviewEdgeMat.color.set(valid ? '#FFF4A8' : '#FF7C9C');
    this.blueprintPreviewGroup.visible = this.visible;
  }

  /** Show or hide the laid-down 3D Blueprint Parchment Mat on the ground at `origin`. */
  setBlueprintMat(origin, active = true) {
    if (!origin || !active) {
      this._bpMatActive = false;
      this.blueprintMatGroup.visible = false;
      return;
    }
    this._bpMatActive = true;
    this.blueprintMatGroup.position.set(origin.x + 1.5, origin.y, origin.z + 1.5);
    this.blueprintMatGroup.visible = this.visible;
  }

  /** Populate the interactive 9-slot 3D Blueprint Ghost Pool with the missing cells of the active layer. */
  setBlueprintCells(cells = []) {
    this._bpActiveCells = Array.isArray(cells) ? cells : [];
    const hasAny = this._bpActiveCells.length > 0;
    this._bpGhostsActive = hasAny;
    this.blueprintGhostGroup.visible = this.visible && hasAny;

    for (let i = 0; i < this._bpGhostSlots.length; i++) {
      const slot = this._bpGhostSlots[i];
      const cell = this._bpActiveCells[i] || null;
      slot.cell = cell;
      if (!cell) {
        slot.wrap.visible = false;
        continue;
      }
      slot.wrap.visible = true;
      slot.baseY = cell.y + 0.5;
      slot.wrap.position.set(cell.x + 0.5, slot.baseY, cell.z + 0.5);
      const isLantern = cell.kind === 'lantern';
      slot.cube.visible = !isLantern;
      slot.edges.visible = !isLantern;
      slot.lanternGroup.visible = isLantern;
      if (!isLantern) {
        slot.fillMat.color.set(cell.color || '#FFF4DA');
      }
    }
  }

  setHoveredBlueprintCell(cell) {
    this._bpHoveredKey = cell ? `${cell.x},${cell.y},${cell.z}` : null;
  }

  /**
   * Exact Ray-AABB intersection against the active layer's glowing 3D Blueprint Ghost cells!
   * Returns `{ cell, dist }` for the closest hit within `maxDist`, or null.
   */
  raycastBlueprint(origin, dir, maxDist = 9.0) {
    if (!this._bpGhostsActive || !this._bpActiveCells.length || !origin || !dir) return null;
    let best = null;
    let bestT = maxDist;

    for (const cell of this._bpActiveCells) {
      const minX = cell.x + 0.02;
      const maxX = cell.x + 0.98;
      const minY = cell.y + 0.02;
      const maxY = cell.y + 0.98;
      const minZ = cell.z + 0.02;
      const maxZ = cell.z + 0.98;

      let tmin = 0.05;
      let tmax = bestT;

      // X slab
      if (Math.abs(dir.x) < 1e-6) {
        if (origin.x < minX || origin.x > maxX) continue;
      } else {
        const inv = 1 / dir.x;
        let t1 = (minX - origin.x) * inv;
        let t2 = (maxX - origin.x) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      // Y slab
      if (Math.abs(dir.y) < 1e-6) {
        if (origin.y < minY || origin.y > maxY) continue;
      } else {
        const inv = 1 / dir.y;
        let t1 = (minY - origin.y) * inv;
        let t2 = (maxY - origin.y) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      // Z slab
      if (Math.abs(dir.z) < 1e-6) {
        if (origin.z < minZ || origin.z > maxZ) continue;
      } else {
        const inv = 1 / dir.z;
        let t1 = (minZ - origin.z) * inv;
        let t2 = (maxZ - origin.z) * inv;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (tmin >= 0.05 && tmin < bestT) {
        bestT = tmin;
        best = { cell, dist: tmin };
      }
    }
    return best;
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
      ctx.font = '900 30px "Hiragino Maru Gothic ProN", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 1, w - 68);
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

    // 4. Recommended Sunny House Plot Marker (before blueprint is laid down!)
    const b = 0.5 + 0.5 * Math.sin(this._t * 3.0);
    this.housePlotGroup.visible = this.visible && !!this._plotActive;
    if (this.housePlotGroup.visible) {
      this._plotFloorMat.opacity = 0.16 + b * 0.14;
      this._plotBorderMat.opacity = 0.72 + b * 0.26;
      for (let i = 0; i < this._plotCaps.length; i++) {
        this._plotCaps[i].rotation.y = this._t * 2.1 + i;
        this._plotCaps[i].position.y = 0.82 + Math.sin(this._t * 3.2 + i) * 0.07;
      }
    }

    // 4b. Live Blueprint Footprint Preview
    this.blueprintPreviewGroup.visible = this.visible && !!this._bpPreviewActive;

    // 4c. Laid-down DQB Blueprint Parchment Mat & interactive layer-by-layer holographic ghosts!
    this.blueprintMatGroup.visible = this.visible && !!this._bpMatActive;
    if (this.blueprintMatGroup.visible) {
      for (let i = 0; i < this._bpMatGems.length; i++) {
        this._bpMatGems[i].rotation.y = this._t * 2.4 + i;
        this._bpMatGems[i].position.y = 0.68 + Math.sin(this._t * 3.1 + i) * 0.06;
      }
    }

    this.blueprintGhostGroup.visible = this.visible && !!this._bpGhostsActive;
    if (this.blueprintGhostGroup.visible) {
      for (let i = 0; i < this._bpGhostSlots.length; i++) {
        const s = this._bpGhostSlots[i];
        if (!s.cell) continue;
        const key = `${s.cell.x},${s.cell.y},${s.cell.z}`;
        const hovered = key === this._bpHoveredKey;
        if (s.cell.kind === 'lantern') {
          s.lCoreMat.opacity = hovered ? 0.88 : (0.5 + b * 0.28);
          s.wrap.position.y = s.baseY + Math.sin(this._t * 3.6) * 0.05;
          s.wrap.scale.setScalar(hovered ? 1.15 : (1.0 + b * 0.06));
        } else {
          s.fillMat.color.set(hovered ? '#FFF9B0' : (s.cell.color || '#FFF4DA'));
          s.fillMat.opacity = hovered ? 0.68 : (0.28 + b * 0.16);
          s.edgeMat.color.set(hovered ? '#FFE054' : '#FFFFFF');
          s.wrap.position.y = s.baseY + Math.sin(this._t * 2.6 + i * 0.7) * 0.025;
          s.wrap.scale.setScalar(hovered ? 1.04 : 1.0);
        }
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
