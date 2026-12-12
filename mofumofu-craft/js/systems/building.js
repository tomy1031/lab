// js/systems/building.js — Translucent glowing ghost preview, grid snap, 90° rotation,
// multi-block line placement, hold-to-remove confirmation, dye brush & undo/redo.
import * as THREE from 'three';
import { ITEMS, PLACEABLE_KINDS, REMOVE_HOLD_SEC } from '../core/constants.js';

export class BuildingSystem {
  constructor(scene, voxelWorld, state, worldRenderer, audio) {
    this.scene = scene;
    this.world = voxelWorld;
    this.state = state;
    this.renderer = worldRenderer;
    this.audio = audio;

    this.ghostGroup = new THREE.Group();
    this.ghostPool = [];
    this.removeBox = null;
    this.holdTarget = null;
    this.holdTimer = 0;

    if (scene) this._buildGhostMeshes();
  }

  _buildGhostMeshes() {
    const boxGeo = new THREE.BoxGeometry(1.015, 1.015, 1.015);
    const edgeGeo = new THREE.EdgesGeometry(boxGeo);
    const ghostTex = this.renderer?.textures?.ghostFace || null;
    const fillMat = new THREE.MeshBasicMaterial({
      map: ghostTex,
      color: '#B8F6FF',
      transparent: true,
      opacity: ghostTex ? 0.82 : 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: '#E0FCFF',
      transparent: true,
      opacity: 0.95,
    });

    this._ghostFillMat = fillMat;

    // Directional front arrow geometry (shows orientation clearly for roofs, stairs, benches & doors!)
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.3);
    arrowShape.lineTo(-0.22, -0.14);
    arrowShape.lineTo(0.22, -0.14);
    arrowShape.closePath();
    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    const arrowMat = new THREE.MeshBasicMaterial({
      color: '#FFF7AE',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Pool of 6 luminous holographic ghost cubes (1 for single mode, up to 6 for continuous line mode!)
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(boxGeo, fillMat));
      g.add(new THREE.LineSegments(edgeGeo, edgeMat));
      const arrow = new THREE.Mesh(arrowGeo, arrowMat);
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.y = 0.525;
      g.add(arrow);
      g.visible = false;
      this.ghostGroup.add(g);
      this.ghostPool.push(g);
    }

    // Soft pink-coral highlight outline when holding to remove a block
    const remMat = new THREE.MeshBasicMaterial({
      color: '#FF98BA',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const remEdge = new THREE.LineBasicMaterial({ color: '#FFD1E2' });
    this.removeBox = new THREE.Group();
    this.removeBox.add(new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.04, 1.04), remMat));
    this.removeBox.add(new THREE.LineSegments(edgeGeo, remEdge));
    this.removeBox.visible = false;

    this.scene.add(this.ghostGroup, this.removeBox);
  }

  /** Compute target coordinates for single or continuous line placement (up to 4 blocks in line mode). */
  computePlaceCells(hit, playerPos, aimDir) {
    if (!hit) return [];
    const base = { x: hit.placeX, y: hit.placeY, z: hit.placeZ };
    const cells = [];

    const isBlockingPlayer = (x, y, z) => {
      if (!playerPos) return false;
      const dx = Math.abs(playerPos.x - (x + 0.5));
      const dz = Math.abs(playerPos.z - (z + 0.5));
      const footY = playerPos.y;
      return dx < 0.65 && dz < 0.65 && (y === Math.floor(footY) || y === Math.floor(footY + 1.2));
    };

    if (!this.state.lineMode) {
      if (!this.world.has(base.x, base.y, base.z) && !isBlockingPlayer(base.x, base.y, base.z)) {
        cells.push(base);
      }
      return cells;
    }

    // Continuous line placement: extend along dominant horizontal aim axis (or hit normal for bridging!)
    let sx = hit.nx;
    let sy = hit.ny;
    let sz = hit.nz;
    if (sy !== 0 && aimDir) {
      // Aiming at ground/top -> extend forward horizontally
      if (Math.abs(aimDir.x) >= Math.abs(aimDir.z)) {
        sx = aimDir.x >= 0 ? 1 : -1; sy = 0; sz = 0;
      } else {
        sx = 0; sy = 0; sz = aimDir.z >= 0 ? 1 : -1;
      }
    }

    const itemId = this.state.getSelectedItemId();
    const maxCount = Math.min(4, this.state.getCount(itemId));
    for (let i = 0; i < maxCount; i++) {
      const cx = base.x + sx * i;
      const cy = base.y + sy * i;
      const cz = base.z + sz * i;
      if (this.world.has(cx, cy, cz) || isBlockingPlayer(cx, cy, cz)) break;
      cells.push({ x: cx, y: cy, z: cz });
    }
    return cells;
  }

  updatePreview(hit, playerPos, aimDir) {
    const item = this.state.getSelectedItem();
    const showPlace = hit && PLACEABLE_KINDS.has(item.kind) && this.state.hasItem(item.id, 1);

    for (const g of this.ghostPool) g.visible = false;

    if (showPlace) {
      if (this._ghostFillMat && item.color) {
        this._ghostFillMat.color.set('#B8F6FF').lerp(new THREE.Color(item.color), 0.45);
      }
      const cells = this.computePlaceCells(hit, playerPos, aimDir);
      cells.forEach((c, idx) => {
        const g = this.ghostPool[idx];
        if (!g) return;
        g.position.set(c.x + 0.5, c.y + 0.5, c.z + 0.5);
        g.rotation.y = this.state.rotation * Math.PI * 0.5;
        g.visible = true;
      });
    }
  }

  /** Place selected block/prop at raycast hit (supports single or line mode + undo). */
  placeAt(hit, playerPos = null, aimDir = null) {
    const item = this.state.getSelectedItem();
    if (!hit || !PLACEABLE_KINDS.has(item.kind)) return { ok: false, reason: 'not_placeable' };
    if (!this.state.hasItem(item.id, 1)) return { ok: false, reason: 'no_stock' };

    const cells = this.computePlaceCells(hit, playerPos, aimDir);
    if (cells.length === 0) return { ok: false, reason: 'blocked' };

    const edits = [];
    let outsidePlot = false;
    for (const c of cells) {
      if (!this.state.consumeItem(item.id, 1)) break;
      const prev = this.world.get(c.x, c.y, c.z);
      const next = this.world.set(c.x, c.y, c.z, item.id, this.state.rotation, null, false);
      edits.push({ x: c.x, y: c.y, z: c.z, prev: prev ? { ...prev } : null, next: { ...next }, itemId: item.id });
      const rec = this.state.recordBlockPlaced(item.id, c.x, c.y, c.z);
      if (rec?.outsidePlot) outsidePlot = true;
      if (this.renderer) {
        this.renderer.spawnBurst(c.x + 0.5, c.y + 0.5, c.z + 0.5, item.color || '#FFF9F4', 8, 'puff');
        this.renderer.spawnPlacePop?.(c.x, c.y, c.z, item.color || '#FFF4E8');
      }
    }

    if (edits.length > 0) {
      this.state.pushUndo({ type: 'place', edits });
      if (this.audio) this.audio.playPlace(item.sound || 'cotton');
      return { ok: true, count: edits.length, item, outsidePlot };
    }
    return { ok: false, reason: 'none' };
  }

  /**
   * Direct single-cell placement onto a glowing Dragon Quest Builders blueprint guide cell `(x, y, z)`.
   * Allows effortless ground-level building of walls, high roofs (y=3), and interior lantern in PC & VR!
   */
  placeAtCell(x, y, z, preferredItemId = null, playerPos = null) {
    const itemId = preferredItemId || this.state.getSelectedItemId();
    const item = ITEMS[itemId];
    if (!item || !PLACEABLE_KINDS.has(item.kind)) return { ok: false, reason: 'not_placeable' };
    if (this.world.has(x, y, z)) return { ok: false, reason: 'occupied' };
    if (playerPos) {
      const dx = Math.abs(playerPos.x - (x + 0.5));
      const dz = Math.abs(playerPos.z - (z + 0.5));
      const footY = playerPos.y;
      if (dx < 0.62 && dz < 0.62 && (y === Math.floor(footY) || y === Math.floor(footY + 1.2))) {
        return { ok: false, reason: 'blocked' };
      }
    }
    if (!this.state.hasItem(item.id, 1)) return { ok: false, reason: 'no_stock' };
    if (!this.state.consumeItem(item.id, 1)) return { ok: false, reason: 'no_stock' };

    const prev = this.world.get(x, y, z);
    const next = this.world.set(x, y, z, item.id, this.state.rotation, null, false);
    const edits = [{ x, y, z, prev: prev ? { ...prev } : null, next: { ...next }, itemId: item.id }];
    this.state.recordBlockPlaced(item.id, x, y, z);
    this.state.pushUndo({ type: 'place', edits });

    if (this.renderer) {
      this.renderer.spawnBurst(x + 0.5, y + 0.5, z + 0.5, item.color || '#FFF9F4', 9, 'puff');
      this.renderer.spawnPlacePop?.(x, y, z, item.color || '#FFF4E8');
    }
    if (this.audio) this.audio.playPlace(item.sound || 'cotton');
    return { ok: true, count: 1, item, x, y, z };
  }

  /** Dye an existing block/prop with the current pastel dye color. */
  dyeAt(hit) {
    if (!hit || !hit.block) return { ok: false, reason: 'no_hit' };
    const item = ITEMS[hit.block.id];
    if (!item || !item.dyeable) return { ok: false, reason: 'not_dyeable' };
    const dye = this.state.getCurrentDye();
    const res = this.world.dye(hit.x, hit.y, hit.z, dye.hex);
    if (!res) return { ok: false, reason: 'fail' };

    this.state.pushUndo({
      type: 'dye',
      edits: [{ x: hit.x, y: hit.y, z: hit.z, prev: res.prev, next: res.next }],
    });
    if (this.renderer) this.renderer.spawnBurst(hit.x + 0.5, hit.y + 0.6, hit.z + 0.5, dye.hex, 12, 'puff');
    if (this.audio) this.audio.playCraft();
    return { ok: true, dye };
  }

  /**
   * Progressive hold-to-remove tick (Proposal §04: anti-accidental removal with short confirmation).
   * Returns { progress: 0..1, removed: block|null }
   */
  tickHoldRemove(dt, isHolding, hit) {
    if (!isHolding || !hit || !hit.block) {
      this.holdTimer = 0;
      this.holdTarget = null;
      if (this.removeBox) this.removeBox.visible = false;
      return { progress: 0, removed: null };
    }

    const key = `${hit.x},${hit.y},${hit.z}`;
    if (this.holdTarget !== key) {
      this.holdTarget = key;
      this.holdTimer = 0;
    }

    // Protect essential story blocks (bedrock, workbench, village farm soil, unlocked Rainbow Sky Bridges)
    const essentialProtected = hit.block.id === 'workbench' || hit.block.id === 'chest' || hit.block.id === 'farm_soil' || hit.block.id === 'bridge_plank' || hit.block.id === 'star_block';
    if (hit.block.locked && (hit.y < 0 || essentialProtected)) {
      if (this.removeBox) this.removeBox.visible = false;
      return { progress: 0, removed: null, locked: true };
    }

    this.holdTimer += dt;
    const progress = Math.min(1, this.holdTimer / REMOVE_HOLD_SEC);

    if (this.removeBox) {
      this.removeBox.visible = true;
      this.removeBox.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
      const pulse = 1 + progress * 0.08;
      this.removeBox.scale.setScalar(pulse);
    }

    if (this.holdTimer >= REMOVE_HOLD_SEC) {
      this.holdTimer = 0;
      this.holdTarget = null;
      if (this.removeBox) this.removeBox.visible = false;
      const removed = this.removeAt(hit.x, hit.y, hit.z);
      return { progress: 1, removed };
    }

    return { progress, removed: null };
  }

  removeAt(x, y, z) {
    const prev = this.world.remove(x, y, z);
    if (!prev) return null;
    this.state.addItem(prev.id, 1);
    this.state.pushUndo({
      type: 'remove',
      edits: [{ x, y, z, prev: { ...prev }, next: null, itemId: prev.id }],
    });
    const item = ITEMS[prev.id];
    if (this.renderer) {
      this.renderer.spawnBurst(x + 0.5, y + 0.5, z + 0.5, item?.color || '#FFD7E5', 10, 'puff');
    }
    if (this.audio) this.audio.playRemove();
    return prev;
  }

  undo() {
    const entry = this.state.undoStack.pop();
    if (!entry) return false;

    for (let i = entry.edits.length - 1; i >= 0; i--) {
      const e = entry.edits[i];
      if (e.prev) {
        this.world.set(e.x, e.y, e.z, e.prev.id, e.prev.rot, e.prev.dye, e.prev.locked);
        if (entry.type === 'remove') this.state.consumeItem(e.prev.id, 1);
      } else {
        this.world.remove(e.x, e.y, e.z);
        if (entry.type === 'place') this.state.addItem(e.itemId, 1);
      }
    }

    this.state.redoStack.push(entry);
    this.state.emit('undoStack');
    if (this.audio) this.audio.playUiClick();
    return true;
  }
}
