// js/world/renderer.js — High-craft InstancedMesh plush voxel renderer with velvet Fresnel rim glow,
// soft shadows, storybook pastel cottages, windmill, market stall, bunting flags, 5-point star cloud tree,
// instanced 3D wildflowers & clover tufts, gatherable nodes & burst particle effects.
import * as THREE from 'three';
import { ITEMS } from '../core/constants.js';
import { createBlockTextures, createRoundedBoxGeometry, applyPlushFresnel } from './textures.js';
import { parseKey } from './voxel.js';

const MAX_INSTANCES_PER_TYPE = 9500;

function createFivePointStarGeometry(outerR = 0.34, innerR = 0.15, depth = 0.12) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
  geo.center();
  return geo;
}

export class WorldRenderer {
  constructor(scene, voxelWorld, resources, landmarks) {
    this.scene = scene;
    this.world = voxelWorld;
    this.resources = resources;
    this.landmarks = landmarks;

    this.textures = createBlockTextures();
    this.roundedBoxGeo = createRoundedBoxGeometry(0.996, 0.15, 1);
    this.propBoxGeo = createRoundedBoxGeometry(0.96, 0.12, 1);
    this.warmGlowTex = this._makeGlowTexture();
    this.daisyTex = this._makeDaisyTexture();

    this.blockGroup = new THREE.Group();
    this.propGroup = new THREE.Group();
    this.resourceGroup = new THREE.Group();
    this.landmarkGroup = new THREE.Group();
    this.floraGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();

    scene.add(this.blockGroup, this.propGroup, this.resourceGroup, this.landmarkGroup, this.floraGroup, this.fxGroup);

    this.instancedMeshes = new Map();
    this.propMeshes = new Map();
    this.resourceMeshes = new Map();
    this.particles = [];
    this.windmillBlades = [];
    this.hangingStars = [];
    this.chimneys = [];
    this.clockGears = [];
    this.auroraRings = [];
    this._t = 0;

    this._initInstancedMeshes();
    this._buildAmbientLights();
    this._buildLandmarks();
    this._buildResources();
    this._buildMeadowFlora();
    this.syncVoxels(true);
  }

  _makeGlowTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,250,210,1)');
    g.addColorStop(0.35, 'rgba(255,218,125,0.55)');
    g.addColorStop(0.7, 'rgba(255,200,110,0.16)');
    g.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _makeDaisyTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = '#7ED25A';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const [bx, tx, ty] of [[64, 42, 74], [64, 86, 78], [64, 64, 58]]) {
      ctx.beginPath(); ctx.moveTo(bx, 122); ctx.quadraticCurveTo(bx, 92, tx, ty); ctx.stroke();
    }
    const drawFlower = (cx, cy, r, petalCol) => {
      ctx.fillStyle = petalCol;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82, r * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFE05C';
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2); ctx.fill();
    };
    drawFlower(64, 44, 18, '#FFFFFF');
    drawFlower(36, 72, 12, '#FFD2E6');
    drawFlower(92, 76, 12, '#FFF9F0');
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _buildAmbientLights() {
    const plazaGlow = new THREE.PointLight('#FFD782', 2.4, 18, 1.5);
    plazaGlow.position.set(2.5, 3.6, -0.5);
    const cottageGlow = new THREE.PointLight('#FFCE70', 2.2, 16, 1.5);
    cottageGlow.position.set(6.0, 3.4, -2.5);
    const crystalGlow = new THREE.PointLight('#7AE8FF', 3.0, 18, 1.4);
    crystalGlow.position.set(-25.0, 3.8, -9.5);
    const starGlow = new THREE.PointLight('#FFE37A', 2.8, 20, 1.4);
    starGlow.position.set(8.5, 9.5, -27.5);
    this.scene.add(plazaGlow, cottageGlow, crystalGlow, starGlow);
  }

  _initInstancedMeshes() {
    for (const item of Object.values(ITEMS)) {
      if (item.kind !== 'block') continue;
      const tex = this.textures[item.texture] || this.textures.plush;

      let mat;
      if (item.id === 'grass') {
        const sideMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          map: this.textures.grass,
          normalMap: this.textures.plushNormal,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughness: 0.9,
        }), '#FFF4EA', 2.1, 0.28);
        const topMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          map: this.textures.grassTop,
          normalMap: this.textures.grassNormal,
          normalScale: new THREE.Vector2(0.62, 0.62),
          roughness: 0.88,
        }), '#EAFFD6', 2.0, 0.28);
        const bottomMat = new THREE.MeshStandardMaterial({ color: '#E8C4A0', roughness: 0.92 });
        mat = [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat];
      } else if (item.id === 'pink_plush') {
        const sideMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          map: this.textures.plush_two_tone,
          normalMap: this.textures.plushNormal,
          normalScale: new THREE.Vector2(0.58, 0.58),
          roughness: 0.92,
        }), '#FFF4FA', 2.0, 0.34);
        const topMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          map: this.textures.plush_pink_top,
          normalMap: this.textures.plushNormal,
          normalScale: new THREE.Vector2(0.62, 0.62),
          roughness: 0.92,
        }), '#FFF6FA', 2.0, 0.36);
        const bottomMat = new THREE.MeshStandardMaterial({
          map: this.textures.plush_cream_bottom,
          roughness: 0.92,
        });
        mat = [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat];
      } else if (item.id === 'crystal_block') {
        mat = new THREE.MeshStandardMaterial({
          map: tex,
          color: 0xffffff,
          emissive: new THREE.Color(item.emissive || '#38B8E8'),
          emissiveIntensity: 0.58,
          roughness: 0.14,
          metalness: 0.12,
          transparent: true,
          opacity: 0.88,
        });
      } else if (item.id === 'star_block') {
        mat = new THREE.MeshStandardMaterial({
          map: tex,
          color: 0xffffff,
          emissive: new THREE.Color(item.emissive || '#FFD65A'),
          emissiveIntensity: 0.72,
          roughness: 0.28,
        });
      } else {
        const isWood = item.texture === 'wood';
        const isStone = item.texture === 'stone';
        const m = new THREE.MeshStandardMaterial({
          map: tex,
          normalMap: isWood ? this.textures.woodNormal : isStone ? this.textures.stoneNormal : this.textures.plushNormal,
          normalScale: isWood ? new THREE.Vector2(0.50, 0.50) : isStone ? new THREE.Vector2(0.45, 0.45) : new THREE.Vector2(0.55, 0.55),
          color: 0xffffff,
          roughness: isWood ? 0.8 : 0.92,
        });
        mat = isWood
          ? m
          : applyPlushFresnel(m, '#FFF6FB', 2.05, isStone ? 0.20 : 0.34);
      }

      const im = new THREE.InstancedMesh(this.roundedBoxGeo, mat, MAX_INSTANCES_PER_TYPE);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = item.id !== 'crystal_block';
      im.receiveShadow = true;
      this.blockGroup.add(im);
      this.instancedMeshes.set(item.id, im);
    }
  }

  /** Build cozy procedural 3D meshes for sculpted architectural parts & furniture. */
  _createPropMesh(id, dyeHex = null) {
    const g = new THREE.Group();
    const item = ITEMS[id] || {};
    const mainCol = new THREE.Color(dyeHex || item.color || '#FFF6EB');
    const plushMat = (col) => applyPlushFresnel(new THREE.MeshStandardMaterial({
      color: col,
      map: this.textures.plush,
      bumpMap: this.textures.plushBump,
      bumpScale: 0.03,
      roughness: 0.86,
    }), '#FFF6FB', 2.5, 0.28);
    const woodMat = new THREE.MeshStandardMaterial({
      color: dyeHex ? mainCol : '#E0AE7C',
      map: this.textures.wood,
      roughness: 0.8,
    });

    if (id === 'roof_block') {
      const m1 = new THREE.Mesh(this.propBoxGeo, plushMat(mainCol));
      m1.scale.set(1.04, 0.5, 1.04); m1.position.y = -0.25;
      const m2 = new THREE.Mesh(this.propBoxGeo, plushMat(mainCol));
      m2.scale.set(1.02, 0.52, 0.55); m2.position.set(0, 0.22, -0.2);
      g.add(m1, m2);
    } else if (id === 'stairs') {
      const s1 = new THREE.Mesh(this.propBoxGeo, plushMat(mainCol));
      s1.scale.set(1.02, 0.48, 1.02); s1.position.y = -0.26;
      const s2 = new THREE.Mesh(this.propBoxGeo, plushMat(mainCol));
      s2.scale.set(1.02, 0.5, 0.5); s2.position.set(0, 0.24, -0.25);
      g.add(s1, s2);
    } else if (id === 'fence') {
      const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.88, 8);
      const pL = new THREE.Mesh(postGeo, woodMat); pL.position.set(-0.34, -0.06, 0);
      const pR = new THREE.Mesh(postGeo, woodMat); pR.position.set(0.34, -0.06, 0);
      const barGeo = new THREE.BoxGeometry(0.98, 0.14, 0.1);
      const b1 = new THREE.Mesh(barGeo, woodMat); b1.position.set(0, 0.16, 0);
      const b2 = new THREE.Mesh(barGeo, woodMat); b2.position.set(0, -0.18, 0);
      g.add(pL, pR, b1, b2);
    } else if (id === 'window_block') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.28), woodMat);
      const paneMat = new THREE.MeshStandardMaterial({
        color: '#FFF4C8',
        emissive: new THREE.Color('#FFD778'),
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.34), paneMat);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.38), woodMat);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.38), woodMat);
      g.add(frame, pane, crossV, crossH);
    } else if (id === 'lantern') {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.62, 8), woodMat);
      post.position.y = -0.18;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.22, 6), new THREE.MeshStandardMaterial({ color: '#8F6A58', roughness: 0.7 }));
      cap.position.y = 0.36;
      const glow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.16, 0.32, 8),
        new THREE.MeshStandardMaterial({
          color: '#FFF8D2',
          emissive: new THREE.Color('#FFCA54'),
          emissiveIntensity: 1.5,
          roughness: 0.2,
        }),
      );
      glow.position.y = 0.14;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.warmGlowTex,
        color: '#FFE082',
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      halo.scale.set(1.35, 1.35, 1);
      halo.position.y = 0.14;
      g.add(post, cap, glow, halo);
    } else if (id === 'bed') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.26, 0.94), woodMat); base.position.y = -0.34;
      const mattress = new THREE.Mesh(this.propBoxGeo, plushMat('#FFF9F4')); mattress.scale.set(0.92, 0.32, 0.92); mattress.position.y = -0.1;
      const blanket = new THREE.Mesh(this.propBoxGeo, plushMat(mainCol)); blanket.scale.set(0.94, 0.26, 0.6); blanket.position.set(0, 0.0, 0.16);
      const pillow = new THREE.Mesh(this.propBoxGeo, plushMat('#FFFFFF')); pillow.scale.set(0.68, 0.22, 0.3); pillow.position.set(0, 0.1, -0.26);
      g.add(base, mattress, blanket, pillow);
    } else if (id === 'table') {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.12, 14), woodMat); top.position.y = 0.14;
      const legGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.62, 6);
      for (const [lx, lz] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]]) {
        const leg = new THREE.Mesh(legGeo, woodMat); leg.position.set(lx, -0.18, lz); g.add(leg);
      }
      g.add(top);
    } else if (id === 'flowerpot') {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.21, 0.36, 10), new THREE.MeshStandardMaterial({ color: '#E39A74', roughness: 0.85 }));
      pot.position.y = -0.3;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 6), new THREE.MeshStandardMaterial({ color: '#7EC459' }));
      stem.position.y = 0.02;
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), plushMat(mainCol));
      bloom.scale.set(1.15, 0.72, 1.15); bloom.position.y = 0.22;
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: '#FFE066' }));
      center.position.y = 0.28;
      g.add(pot, stem, bloom, center);
    } else if (id === 'chest') {
      const body = new THREE.Mesh(this.propBoxGeo, woodMat); body.scale.set(0.88, 0.72, 0.78); body.position.y = -0.12;
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.1), new THREE.MeshStandardMaterial({ color: '#FFE066', roughness: 0.3 }));
      clasp.position.set(0, -0.02, 0.38);
      g.add(body, clasp);
    } else if (id === 'workbench') {
      const top = new THREE.Mesh(this.propBoxGeo, new THREE.MeshStandardMaterial({ color: '#F0CFA0', map: this.textures.wood, roughness: 0.75 }));
      top.scale.set(1.0, 0.24, 0.92); top.position.y = 0.22;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.66, 0.74), woodMat); base.position.y = -0.16;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.38, 6), new THREE.MeshStandardMaterial({ color: '#B57B4C' }));
      handle.rotation.z = Math.PI / 2; handle.rotation.y = 0.4; handle.position.set(-0.1, 0.38, 0.05);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.22), new THREE.MeshStandardMaterial({ color: '#8ED0F9' }));
      head.position.set(0.08, 0.4, -0.02);
      g.add(base, top, handle, head);
    } else if (id === 'music_box') {
      const box = new THREE.Mesh(this.propBoxGeo, woodMat); box.scale.set(0.76, 0.48, 0.62); box.position.y = -0.24;
      const lid = new THREE.Mesh(this.propBoxGeo, plushMat(mainCol)); lid.scale.set(0.74, 0.1, 0.6); lid.position.set(0, 0.14, -0.24); lid.rotation.x = -0.9;
      const key = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 12), new THREE.MeshStandardMaterial({ color: '#FFE066', roughness: 0.3 })); key.position.set(0.42, -0.24, 0);
      const note = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshStandardMaterial({ color: '#FF9EC4', emissive: '#FF9EC4', emissiveIntensity: 0.55 })); note.position.set(0, 0.2, 0.04);
      g.add(box, lid, key, note);
    } else if (id === 'toy_clock') {
      const body = new THREE.Mesh(this.propBoxGeo, woodMat); body.scale.set(0.72, 0.88, 0.46); body.position.y = -0.04;
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 16), new THREE.MeshStandardMaterial({ color: '#FFFDF8', emissive: '#FFF5C4', emissiveIntensity: 0.45 }));
      face.rotation.x = Math.PI / 2; face.position.set(0, 0.08, 0.24);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.3, 4), plushMat('#FFB8D2')); roof.position.y = 0.54; roof.rotation.y = Math.PI / 4;
      g.add(body, face, roof);
    } else if (id === 'plush_sofa') {
      const seat = new THREE.Mesh(this.propBoxGeo, plushMat(mainCol)); seat.scale.set(0.96, 0.36, 0.84); seat.position.set(0, -0.24, 0.06);
      const back = new THREE.Mesh(this.propBoxGeo, plushMat(mainCol)); back.scale.set(0.96, 0.54, 0.26); back.position.set(0, 0.06, -0.32);
      const armL = new THREE.Mesh(this.propBoxGeo, plushMat('#FFF8F2')); armL.scale.set(0.2, 0.34, 0.82); armL.position.set(-0.42, -0.1, 0.04);
      const armR = armL.clone(); armR.position.x = 0.42;
      g.add(seat, back, armL, armR);
    } else if (id === 'bookshelf') {
      const frame = new THREE.Mesh(this.propBoxGeo, woodMat); frame.scale.set(0.94, 0.96, 0.42);
      g.add(frame);
      const bookCols = ['#FF9EC4', '#8ED0F9', '#FFE072', '#A4E27A', '#BBAFE7'];
      for (let row = 0; row < 2; row++) {
        for (let b = 0; b < 5; b++) {
          const bk = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.32, 0.32), new THREE.MeshStandardMaterial({ color: bookCols[(row * 3 + b) % bookCols.length], roughness: 0.72 }));
          bk.position.set(-0.32 + b * 0.16, row === 0 ? -0.22 : 0.2, 0.08);
          g.add(bk);
        }
      }
    } else if (id === 'star_arch') {
      const glowGold = new THREE.MeshStandardMaterial({ color: '#FFF4B8', emissive: '#FFD048', emissiveIntensity: 0.95, roughness: 0.25 });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 8, 20, Math.PI), glowGold);
      arc.position.y = -0.05;
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.5, 8), glowGold); pL.position.set(-0.46, -0.26, 0);
      const pR = pL.clone(); pR.position.x = 0.46;
      const star = new THREE.Mesh(createFivePointStarGeometry(0.24, 0.11, 0.08), glowGold); star.position.y = 0.46;
      g.add(arc, pL, pR, star);
    } else if (id === 'royal_throne') {
      const goldMat = new THREE.MeshStandardMaterial({ color: '#FFE270', emissive: '#FFCC42', emissiveIntensity: 0.45, roughness: 0.32 });
      const seat = new THREE.Mesh(this.propBoxGeo, plushMat(mainCol)); seat.scale.set(0.84, 0.38, 0.78); seat.position.set(0, -0.26, 0.06);
      const back = new THREE.Mesh(this.propBoxGeo, plushMat('#BBAFE7')); back.scale.set(0.76, 0.76, 0.22); back.position.set(0, 0.12, -0.3);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.18, 6), goldMat); crown.position.set(0, 0.56, -0.3);
      g.add(seat, back, crown);
    }

    g.traverse((o) => {
      if (o.isMesh && !o.material.transparent) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return g;
  }

  _isOpaqueSolid(x, y, z) {
    const nb = this.world.get(x, y, z);
    if (!nb) return false;
    const it = ITEMS[nb.id];
    return !!it && it.kind === 'block' && nb.id !== 'crystal_block';
  }

  syncVoxels(force = false) {
    if (!force && !this.world.dirty) return;
    this.world.dirty = false;

    const counts = new Map();
    for (const id of this.instancedMeshes.keys()) counts.set(id, 0);

    const dummy = new THREE.Object3D();
    const colorTmp = new THREE.Color();
    const activePropKeys = new Set();

    for (const [key, b] of this.world.blocks.entries()) {
      const item = ITEMS[b.id];
      if (!item) continue;
      const { x, y, z } = parseKey(key);

      if (item.kind === 'block') {
        if (b.id !== 'crystal_block' &&
          this._isOpaqueSolid(x + 1, y, z) && this._isOpaqueSolid(x - 1, y, z) &&
          this._isOpaqueSolid(x, y + 1, z) && this._isOpaqueSolid(x, y - 1, z) &&
          this._isOpaqueSolid(x, y, z + 1) && this._isOpaqueSolid(x, y, z - 1)) {
          continue;
        }
        const im = this.instancedMeshes.get(b.id);
        if (!im) continue;
        const idx = counts.get(b.id);
        if (idx >= MAX_INSTANCES_PER_TYPE) continue;

        dummy.position.set(x + 0.5, y + 0.5, z + 0.5);
        dummy.rotation.set(0, (b.rot || 0) * Math.PI * 0.5, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        im.setMatrixAt(idx, dummy.matrix);

        if (b.dye) colorTmp.set(b.dye);
        else if (
          b.id === 'cream_plush' || b.id === 'sky_plush' || b.id === 'lavender_plush' ||
          b.id === 'peach_plush' || b.id === 'mint_plush' || b.id === 'macaron_block' || b.id === 'spring_tile'
        ) colorTmp.set(item.color);
        else colorTmp.set(0xffffff);
        im.setColorAt(idx, colorTmp);
        counts.set(b.id, idx + 1);
      } else if (item.kind === 'prop') {
        activePropKeys.add(key);
        const existing = this.propMeshes.get(key);
        const sig = `${b.id}|${b.rot}|${b.dye || ''}`;
        if (!existing || existing.userData.sig !== sig) {
          if (existing) this.propGroup.remove(existing);
          const mesh = this._createPropMesh(b.id, b.dye);
          mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
          mesh.rotation.y = (b.rot || 0) * Math.PI * 0.5;
          mesh.userData.sig = sig;
          this.propGroup.add(mesh);
          this.propMeshes.set(key, mesh);
        }
      }
    }

    for (const [id, im] of this.instancedMeshes.entries()) {
      im.count = counts.get(id) || 0;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }

    for (const [key, mesh] of this.propMeshes.entries()) {
      if (!activePropKeys.has(key)) {
        this.propGroup.remove(mesh);
        this.propMeshes.delete(key);
      }
    }
  }

  /** Cozy Storybook Pastel Cottage (matching 02_浮遊島の村.jpg & 07_協力プレイの村.jpg!) */
  _buildCottage(lm) {
    const g = new THREE.Group();
    g.position.set(lm.x, lm.y, lm.z);
    g.rotation.y = lm.rotY || 0;

    const wallMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
      color: '#FFFDF8',
      map: this.textures.plush,
      bumpMap: this.textures.plushBump,
      bumpScale: 0.015,
      emissive: '#FFF5E8',
      emissiveIntensity: 0.14,
      roughness: 0.86,
    }), '#FFFFFF', 2.4, 0.28);
    const roofMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
      color: lm.roofColor || '#FFB8D2',
      map: this.textures.plush,
      bumpMap: this.textures.plushBump,
      bumpScale: 0.032,
      roughness: 0.82,
    }), '#FFF6FA', 2.3, 0.34);
    const cloudTrimMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: this.textures.cloud, roughness: 0.76 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#D69E6C', map: this.textures.wood, roughness: 0.78 });
    const frameWoodMat = new THREE.MeshStandardMaterial({ color: '#B87E4E', roughness: 0.75 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#FFF8D4',
      emissive: new THREE.Color('#FFD162'),
      emissiveIntensity: 1.55,
      roughness: 0.18,
    });

    // Soft rounded cottage body + stone base trim
    const body = new THREE.Mesh(this.propBoxGeo, wallMat);
    body.scale.set(3.5, 2.35, 3.1);
    body.position.y = 1.18;
    const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(3.68, 0.34, 3.26), new THREE.MeshStandardMaterial({ color: '#DAD4E6', map: this.textures.stone, roughness: 0.85 }));
    baseTrim.position.y = 0.17;
    g.add(body, baseTrim);

    // Thick Pitched Pillowy Roof + scalloped puffy shingle cushions (matching image_4.png!) + cloud ridge puffs
    const roofL = new THREE.Mesh(this.propBoxGeo, roofMat);
    roofL.scale.set(2.55, 0.44, 3.66);
    roofL.position.set(-0.92, 2.86, 0);
    roofL.rotation.z = 0.62;
    const roofR = new THREE.Mesh(this.propBoxGeo, roofMat);
    roofR.scale.set(2.55, 0.44, 3.66);
    roofR.position.set(0.92, 2.86, 0);
    roofR.rotation.z = -0.62;
    g.add(roofL, roofR);

    // Overlapping plump pillowy roof shingles along both slopes!
    const tileMatAlt = applyPlushFresnel(new THREE.MeshStandardMaterial({
      color: new THREE.Color(lm.roofColor || '#FFB8D2').lerp(new THREE.Color('#FFFFFF'), 0.25),
      map: this.textures.plush,
      normalMap: this.textures.plushNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.85,
    }), '#FFFFFF', 2.0, 0.36);
    for (let side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        const dist = 0.48 + row * 0.68;
        const yOff = 3.45 - row * 0.48;
        for (let col = -2; col <= 2; col++) {
          const tile = new THREE.Mesh(this.propBoxGeo, (row + col) % 2 === 0 ? roofMat : tileMatAlt);
          tile.scale.set(0.76, 0.34, 0.78);
          tile.position.set(side * dist, yOff, col * 0.72);
          tile.rotation.z = -side * 0.62;
          g.add(tile);
        }
      }
    }

    for (let i = -3; i <= 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), cloudTrimMat);
      puff.position.set(0, 3.78, i * 0.5);
      g.add(puff);
    }

    // Framed Arched Front Door + golden doorknob + Pastel Striped Awning
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.48, 0.24), frameWoodMat);
    doorFrame.position.set(0, 0.74, 1.5);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.36, 0.3), woodMat);
    door.position.set(0, 0.7, 1.52);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshStandardMaterial({ color: '#FFE066', roughness: 0.25, metalness: 0.4 }));
    knob.position.set(0.32, 0.72, 1.7);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.16, 0.92),
      new THREE.MeshStandardMaterial({ map: this.textures.awning, roughness: 0.72 }),
    );
    awning.position.set(0, 1.62, 1.84);
    awning.rotation.x = 0.36;
    g.add(doorFrame, door, knob, awning);

    // Framed Glowing Round Gable Window with wooden '+' crossbars (03_VRで橋を建築.jpg!)
    const gableRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 8, 20), frameWoodMat);
    gableRing.position.set(0, 2.58, 1.58);
    const gableWin = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.14, 14), glowMat);
    gableWin.rotation.x = Math.PI / 2; gableWin.position.set(0, 2.58, 1.54);
    const gBarV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.12), frameWoodMat); gBarV.position.set(0, 2.58, 1.6);
    const gBarH = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.07, 0.12), frameWoodMat); gBarH.position.set(0, 2.58, 1.6);
    g.add(gableRing, gableWin, gBarV, gBarH);

    // Framed Side Windows with '+' crossbars
    for (const sx of [-1.74, 1.74]) {
      const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.88, 0.88), frameWoodMat); sFrame.position.set(sx, 1.28, 0);
      const sPane = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.68), glowMat); sPane.position.set(sx, 1.28, 0);
      const sV = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.72, 0.07), frameWoodMat); sV.position.set(sx, 1.28, 0);
      const sH = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.07, 0.72), frameWoodMat); sH.position.set(sx, 1.28, 0);
      g.add(sFrame, sPane, sV, sH);
    }

    // Hanging Warm Porch Lanterns with soft radial glow sprite
    for (const lx of [-0.96, 0.96]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), glowMat);
      lamp.position.set(lx, 1.28, 1.78);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.warmGlowTex, color: '#FFE080', transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      halo.scale.set(0.9, 0.9, 1);
      halo.position.set(lx, 1.28, 1.82);
      g.add(lamp, halo);
    }

    // Chimney + gentle animated white smoke puffs
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), new THREE.MeshStandardMaterial({ color: '#D8A284', roughness: 0.85 }));
    chimney.position.set(1.0, 3.6, -0.7);
    g.add(chimney);

    const smokePuffs = [];
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.72 }));
      sp.position.set(1.0, 4.45 + i * 0.65, -0.7);
      g.add(sp);
      smokePuffs.push({ mesh: sp, phase: i * 2.1 });
    }
    this.chimneys.push(smokePuffs);

    g.traverse((o) => {
      if (o.isMesh && !o.material.transparent) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return g;
  }

  _buildLandmarks() {
    for (const lm of this.landmarks) {
      if (lm.kind === 'cottage') {
        this.landmarkGroup.add(this._buildCottage(lm));
      } else if (lm.kind === 'windmill') {
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const tower = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.75, 4.9, 12),
          applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFF7EE', map: this.textures.plush, roughness: 0.86 }), '#FFFFFF', 2.6, 0.25),
        );
        tower.position.y = 2.45;
        const baseRing = new THREE.Mesh(
          new THREE.CylinderGeometry(1.82, 1.92, 0.65, 12),
          new THREE.MeshStandardMaterial({ color: '#D2CCE0', map: this.textures.stone, roughness: 0.85 }),
        );
        baseRing.position.y = 0.32;
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(1.52, 1.75, 12),
          applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFB8D2', map: this.textures.plush, roughness: 0.8 }), '#FFF4FA', 2.4, 0.3),
        );
        cap.position.y = 5.75;
        const door = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 1.45, 0.35),
          new THREE.MeshStandardMaterial({ color: '#C99362', map: this.textures.wood, roughness: 0.8 }),
        );
        door.position.set(0, 0.72, 1.58);
        const win = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.2, 10),
          new THREE.MeshStandardMaterial({ color: '#FFF4C4', emissive: '#FFCC60', emissiveIntensity: 1.1 }),
        );
        win.rotation.x = Math.PI / 2;
        win.position.set(0, 2.5, 1.42);

        const rotor = new THREE.Group();
        rotor.position.set(0, 4.35, 1.32);
        const hub = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshStandardMaterial({ color: '#D9A978' }));
        rotor.add(hub);
        const sailMat = new THREE.MeshStandardMaterial({ color: '#FFF5DD', roughness: 0.72 });
        const armMat = new THREE.MeshStandardMaterial({ color: '#C99362', roughness: 0.8 });
        for (let i = 0; i < 4; i++) {
          const arm = new THREE.Group();
          arm.rotation.z = (i * Math.PI) / 2;
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.95, 0.12), armMat);
          beam.position.y = 1.45;
          const sail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.08), sailMat);
          sail.position.set(0.38, 1.75, 0.02);
          arm.add(beam, sail);
          rotor.add(arm);
        }
        g.add(tower, baseRing, cap, door, win, rotor);
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
        this.windmillBlades.push(rotor);
      } else if (lm.kind === 'market_stall') {
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        g.rotation.y = lm.rotY || 0;
        const woodMat = new THREE.MeshStandardMaterial({ color: '#DDA876', map: this.textures.wood, roughness: 0.82 });
        const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.1), woodMat);
        counter.position.y = 0.45;
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.2, 6), woodMat); pL.position.set(-0.98, 1.1, -0.42);
        const pR = pL.clone(); pR.position.x = 0.98;
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(2.45, 0.14, 1.4),
          new THREE.MeshStandardMaterial({ map: this.textures.awning, roughness: 0.72 }),
        );
        roof.position.set(0, 2.22, 0.05);
        roof.rotation.x = 0.24;
        // Glowing blue crystal ingot crate + cotton basket on counter (07_協力プレイの村.jpg!)
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.55), woodMat);
        crate.position.set(-0.45, 1.05, 0);
        const gemMat = new THREE.MeshStandardMaterial({ color: '#8EF2FF', emissive: '#38B8FF', emissiveIntensity: 0.75, roughness: 0.18 });
        const gem1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), gemMat); gem1.position.set(-0.55, 1.28, 0);
        const gem2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), gemMat); gem2.position.set(-0.32, 1.25, 0.06);
        const cottonBall = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.85 }));
        cottonBall.position.set(0.45, 1.12, 0);
        g.add(counter, pL, pR, roof, crate, gem1, gem2, cottonBall);
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'bunting') {
        const g = new THREE.Group();
        const p1 = new THREE.Vector3(lm.x1, lm.y1, lm.z1);
        const p2 = new THREE.Vector3(lm.x2, lm.y2, lm.z2);
        const cols = ['#FFB3CE', '#9CD8FF', '#FFE68A', '#CDBBFF', '#B5F0C9'];
        const steps = 10;
        const pts = [];
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const pt = p1.clone().lerp(p2, t);
          pt.y -= Math.sin(t * Math.PI) * 0.75;
          pts.push(pt);
          if (i > 0 && i < steps) {
            const flag = new THREE.Mesh(
              new THREE.ConeGeometry(0.18, 0.34, 3),
              new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide }),
            );
            flag.rotation.x = Math.PI;
            flag.position.copy(pt).add(new THREE.Vector3(0, -0.18, 0));
            g.add(flag);
          }
        }
        const rope = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: '#FFF4E8' }),
        );
        g.add(rope);
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'bridge_arch') {
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const mat = new THREE.MeshStandardMaterial({ color: '#ECE6F5', map: this.textures.stone, roughness: 0.85 });
        const arc1 = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.35, 8, 22, Math.PI), mat);
        arc1.position.set(0, -2.5, -0.8);
        const arc2 = arc1.clone(); arc2.position.z = 0.0;
        g.add(arc1, arc2);
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'arch') {
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const mat = new THREE.MeshStandardMaterial({ color: '#FFF5EA', map: this.textures.stone, roughness: 0.85 });
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 2.9, 10), mat); pL.position.set(-1.45, 1.45, 0);
        const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 2.9, 10), mat); pR.position.set(1.45, 1.45, 0);
        const arc = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.32, 8, 20, Math.PI), mat);
        arc.position.set(0, 2.8, 0);
        g.add(pL, pR, arc);
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'cloud_star_tree') {
        // Iconic Giant Cloud-Star Tree with extruded 5-point glowing golden stars (09_タイトルイメージ.jpg!)
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const trunkMat = new THREE.MeshStandardMaterial({ color: '#D3A378', map: this.textures.wood, roughness: 0.88 });
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.55, 4.6, 12), trunkMat);
        trunk.position.y = 2.3;
        g.add(trunk);

        const cloudMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          map: this.textures.cloud,
          roughness: 0.72,
          emissive: '#FFF0F8',
          emissiveIntensity: 0.18,
        }), '#FFFFFF', 2.2, 0.35);
        const puffs = [
          [0, 5.8, 0, 3.1], [-2.5, 5.2, 0.7, 2.15], [2.5, 5.3, -0.5, 2.2],
          [0.5, 5.3, 2.3, 2.0], [-0.6, 5.2, -2.2, 2.05], [0, 7.3, 0, 2.35],
        ];
        for (const [px, py, pz, r] of puffs) {
          const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
          m.scale.set(1.12, 0.78, 1.06);
          m.position.set(px, py, pz);
          g.add(m);
        }

        const starGeo = createFivePointStarGeometry(0.36, 0.16, 0.12);
        const starMat = new THREE.MeshStandardMaterial({
          color: '#FFF5B2',
          emissive: new THREE.Color('#FFD245'),
          emissiveIntensity: 1.45,
          roughness: 0.2,
        });
        const stringMat = new THREE.MeshBasicMaterial({ color: '#FFF8D6' });
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2;
          const r = 2.6 + (i % 2) * 0.9;
          const len = 0.85 + (i % 3) * 0.52;
          const sg = new THREE.Group();
          sg.position.set(Math.cos(ang) * r, 4.5, Math.sin(ang) * r);
          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 4), stringMat);
          cord.position.y = -len * 0.5;
          const star = new THREE.Mesh(starGeo, starMat);
          star.position.y = -len - 0.2;
          sg.add(cord, star);
          g.add(sg);
          this.hangingStars.push({ group: sg, phase: i * 0.78 });
        }
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'grand_windmill') {
        // Tall breezy pastel Windmill for Windmill Hill!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const tower = new THREE.Mesh(
          new THREE.CylinderGeometry(1.45, 2.25, 6.8, 14),
          applyPlushFresnel(new THREE.MeshStandardMaterial({
            color: '#FFF8F0',
            map: this.textures.plush,
            normalMap: this.textures.plushNormal,
            normalScale: new THREE.Vector2(0.38, 0.38),
            roughness: 0.88,
          }), '#FFFFFF', 2.2, 0.3),
        );
        tower.position.y = 3.4;
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(1.9, 2.2, 14),
          applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#9BD6FF', map: this.textures.plush, roughness: 0.8 }), '#FFFFFF', 2.2, 0.34),
        );
        cap.position.y = 7.9;
        const rotor = new THREE.Group();
        rotor.position.set(0, 5.9, 1.65);
        const sailMat = new THREE.MeshStandardMaterial({ color: '#FFF6DE', roughness: 0.72 });
        const armMat = new THREE.MeshStandardMaterial({ color: '#C99362', roughness: 0.8 });
        for (let i = 0; i < 4; i++) {
          const arm = new THREE.Group();
          arm.rotation.z = (i * Math.PI) / 2;
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.8, 0.14), armMat); beam.position.y = 1.9;
          const sail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 0.08), sailMat); sail.position.set(0.45, 2.2, 0.02);
          arm.add(beam, sail);
          rotor.add(arm);
        }
        g.add(tower, cap, rotor);
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
        this.windmillBlades.push(rotor);
      } else if (lm.kind === 'pavilion') {
        // Cozy Rainbow Falls Lakeside Pavilion with fluffy cloud-puff dome!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const woodMat = new THREE.MeshStandardMaterial({ color: '#E3B482', map: this.textures.wood, roughness: 0.8 });
        const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.4, 0.28, 12), woodMat); floor.position.y = 0.14;
        g.add(floor);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.7, 8), woodMat);
          col.position.set(Math.cos(a) * 1.9, 1.5, Math.sin(a) * 1.9);
          g.add(col);
        }
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(2.35, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
          applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFBBD5', map: this.textures.plush, roughness: 0.82 }), '#FFFFFF', 2.1, 0.35),
        );
        dome.position.y = 2.75;
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.72 }));
        finial.position.y = 5.15;
        g.add(dome, finial);
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'grand_castle') {
        // Walkable Pastel Cloud Castle (inspired by 01_世界全景.jpg & 02_浮遊島の村.jpg!)
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const wallMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          color: '#FFF9F4',
          map: this.textures.plush,
          normalMap: this.textures.plushNormal,
          normalScale: new THREE.Vector2(0.32, 0.32),
          roughness: 0.88,
        }), '#FFF4FA', 2.2, 0.28);
        const trimMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          color: '#FFFFFF', map: this.textures.cloud, roughness: 0.86,
        }), '#FFFFFF', 2.0, 0.3);
        const woodDoorMat = new THREE.MeshStandardMaterial({ color: '#D69E6C', map: this.textures.wood, roughness: 0.8 });
        const roofMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          color: '#82C8FA', map: this.textures.plush, normalMap: this.textures.plushNormal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.82,
        }), '#EAF8FF', 2.0, 0.34);
        const pinkRoofMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
          color: '#FFBBD6', map: this.textures.plush, normalMap: this.textures.plushNormal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.82,
        }), '#FFF4FA', 2.0, 0.34);
        const glowMat = new THREE.MeshStandardMaterial({ color: '#FFF6C8', emissive: '#FFCC58', emissiveIntensity: 1.25 });
        const goldMat = new THREE.MeshStandardMaterial({ color: '#FFE580', emissive: '#FFD048', emissiveIntensity: 0.72 });

        // Main plush keep + fluffy cloud-puff parapet
        const keep = new THREE.Mesh(this.propBoxGeo, wallMat);
        keep.scale.set(6.4, 4.4, 4.4); keep.position.y = 2.2;
        g.add(keep);

        for (let bx = -2.7; bx <= 2.7; bx += 0.9) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), trimMat);
          puff.position.set(bx, 4.42, 2.05);
          g.add(puff);
        }

        // Storybook Arched Castle Gate + Warm Transom Window + Porch Lanterns
        const archFrame = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 8, 20, Math.PI), trimMat);
        archFrame.position.set(0, 1.55, 2.22);
        const archBack = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.22, 16, 1, false, 0, Math.PI), glowMat);
        archBack.rotation.z = Math.PI / 2; archBack.rotation.y = Math.PI / 2;
        archBack.position.set(0, 1.55, 2.18);
        const doorRect = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.6, 0.24), woodDoorMat);
        doorRect.position.set(0, 0.8, 2.18);
        const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.56, 0.28), goldMat);
        doorSeam.position.set(0, 0.8, 2.2);
        const roseWin = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.18, 16), glowMat);
        roseWin.rotation.x = Math.PI / 2; roseWin.position.set(0, 3.35, 2.2);
        const roseRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.08, 8, 18), goldMat);
        roseRing.position.set(0, 3.35, 2.24);
        g.add(archFrame, archBack, doorRect, doorSeam, roseWin, roseRing);

        for (const lx of [-1.25, 1.25]) {
          const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), glowMat);
          lamp.position.set(lx, 1.72, 2.38);
          const halo = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.warmGlowTex, color: '#FFE080', transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false,
          }));
          halo.scale.set(1.1, 1.1, 1);
          halo.position.set(lx, 1.72, 2.42);
          g.add(lamp, halo);
        }

        // 5 Fairy Spires with plush collar trims & glowing castle windows!
        const spires = [
          [0, 5.2, -0.4, 1.45, 5.8, roofMat],
          [-3.1, 3.6, 1.4, 1.05, 4.6, pinkRoofMat],
          [3.1, 3.6, 1.4, 1.05, 4.6, pinkRoofMat],
          [-3.2, 4.2, -1.8, 1.1, 5.2, roofMat],
          [3.2, 4.2, -1.8, 1.1, 5.2, roofMat],
        ];
        for (const [tx, ty, tz, r, h, rm] of spires) {
          const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, h, 14), wallMat);
          t.position.set(tx, ty, tz);
          const collar = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, 0.16, 8, 18), trimMat);
          collar.rotation.x = Math.PI / 2;
          collar.position.set(tx, ty + h * 0.5 - 0.08, tz);
          const rf = new THREE.Mesh(new THREE.ConeGeometry(r * 1.38, r * 2.1, 14), rm);
          rf.position.set(tx, ty + h * 0.5 + r * 0.95, tz);
          const fin = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.26, 0), goldMat);
          fin.position.set(tx, ty + h * 0.5 + r * 2.1, tz);
          const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10), glowMat);
          tw.rotation.x = Math.PI / 2;
          tw.position.set(tx, ty + h * 0.12, tz + r * 0.98);
          g.add(t, collar, rf, fin, tw);
        }

        // Glowing celestial cyan halo ring behind the Cloud Castle!
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(6.8, 0.22, 8, 44, Math.PI * 1.12),
          new THREE.MeshBasicMaterial({ color: '#94F2FF', transparent: true, opacity: 0.8 }),
        );
        halo.position.set(0, 5.0, -2.8);
        halo.rotation.z = -0.2;
        g.add(halo);

        g.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'hotspring_pool') {
        // Steaming turquoise cloud spa pool with floating golden yuzu & plush boulder rim!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const water = new THREE.Mesh(
          new THREE.CylinderGeometry(2.35, 2.35, 0.16, 18),
          new THREE.MeshStandardMaterial({ color: '#8CF4FF', emissive: '#38D4EC', emissiveIntensity: 0.42, roughness: 0.15, transparent: true, opacity: 0.88 }),
        );
        g.add(water);
        const rockMat = new THREE.MeshStandardMaterial({ color: '#D6D0E4', map: this.textures.stone, roughness: 0.85 });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + (i % 3) * 0.14, 1), rockMat);
          rk.scale.set(1.2, 0.75, 1.0);
          rk.position.set(Math.cos(a) * 2.45, 0.25, Math.sin(a) * 2.45);
          g.add(rk);
        }
        const yuzuMat = new THREE.MeshStandardMaterial({ color: '#FFE254', roughness: 0.45 });
        for (const [yx, yz] of [[0.6, 0.4], [-0.8, -0.3], [0.2, -0.9], [-0.4, 0.8]]) {
          const yzMesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), yuzuMat);
          yzMesh.position.set(yx, 0.16, yz);
          g.add(yzMesh);
        }
        const steamPuffs = [];
        for (let i = 0; i < 4; i++) {
          const sp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.55 }));
          sp.position.set((i - 1.5) * 0.75, 0.9, ((i % 2) - 0.5) * 0.7);
          g.add(sp);
          steamPuffs.push({ mesh: sp, phase: i * 1.6 });
        }
        this.chimneys.push(steamPuffs);
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'music_gazebo') {
        // Pastel Music Box Gazebo with hanging golden notes & glowing crystal bell!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const woodMat = new THREE.MeshStandardMaterial({ color: '#E8BC8E', map: this.textures.wood, roughness: 0.78 });
        const stage = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 0.34, 14), woodMat); stage.position.y = 0.17;
        g.add(stage);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.1, 8), woodMat);
          col.position.set(Math.cos(a) * 2.25, 1.75, Math.sin(a) * 2.25);
          g.add(col);
        }
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(3.15, 2.0, 12),
          applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#A5EEDB', map: this.textures.plush, roughness: 0.8 }), '#FFFFFF', 2.2, 0.34),
        );
        roof.position.y = 4.25;
        const noteStar = new THREE.Mesh(createFivePointStarGeometry(0.55, 0.24, 0.16), new THREE.MeshStandardMaterial({ color: '#FFF4A8', emissive: '#FFD048', emissiveIntensity: 1.25 }));
        noteStar.position.y = 5.55;
        g.add(roof, noteStar);
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'balloon_dock') {
        // Sky Balloon Harbor Mast + tethered colorful hot-air balloon!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const woodMat = new THREE.MeshStandardMaterial({ color: '#D8A270', map: this.textures.wood, roughness: 0.8 });
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 5.2, 8), woodMat); mast.position.y = 2.6;
        const basket = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), woodMat); basket.position.set(1.8, 2.2, 0);
        const env = new THREE.Mesh(
          new THREE.SphereGeometry(2.15, 14, 12),
          applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFAED0', map: this.textures.awning, roughness: 0.72 }), '#FFFFFF', 2.2, 0.34),
        );
        env.scale.set(1.0, 1.16, 1.0); env.position.set(1.8, 5.5, 0);
        const band = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.16, 8, 20), new THREE.MeshStandardMaterial({ color: '#FFE072', emissive: '#FFCC42', emissiveIntensity: 0.4 }));
        band.rotation.x = Math.PI / 2; band.position.set(1.8, 5.4, 0);
        g.add(mast, basket, env, band);
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'library_dome') {
        // Domed Cloud Library with warm arched glowing windows!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const wallMat = applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFF8F0', map: this.textures.plush, roughness: 0.86 }), '#FFFFFF', 2.2, 0.28);
        const domeMat = applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#9BD6FF', map: this.textures.plush, roughness: 0.78 }), '#EAF8FF', 2.2, 0.34);
        const glowMat = new THREE.MeshStandardMaterial({ color: '#FFF8CE', emissive: '#FFD058', emissiveIntensity: 1.4 });
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.95, 3.0, 14), wallMat); cyl.position.y = 1.5;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(2.9, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat); dome.position.y = 2.95;
        const win = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.24, 14), glowMat); win.rotation.x = Math.PI / 2; win.position.set(0, 1.7, 2.86);
        const finial = new THREE.Mesh(createFivePointStarGeometry(0.45, 0.2, 0.14), glowMat); finial.position.y = 6.2;
        g.add(cyl, dome, win, finial);
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'clock_tower') {
        // Whimsical Wooden Toy Clock Tower with spinning pastel gears!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const wallMat = applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFF5E8', map: this.textures.plush, roughness: 0.86 }), '#FFFFFF', 2.2, 0.28);
        const roofMat = applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFB8D2', map: this.textures.plush, roughness: 0.8 }), '#FFFFFF', 2.2, 0.34);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5.6, 2.4), wallMat); tower.position.y = 2.8;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.05, 2.2, 4), roofMat); cap.position.y = 6.7; cap.rotation.y = Math.PI / 4;
        const face = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.16, 18), new THREE.MeshStandardMaterial({ color: '#FFFDF6', emissive: '#FFF0B8', emissiveIntensity: 0.7 }));
        face.rotation.x = Math.PI / 2; face.position.set(0, 4.1, 1.24);
        const gear1 = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.14, 6, 12), new THREE.MeshStandardMaterial({ color: '#FFE066', roughness: 0.4 }));
        gear1.position.set(1.32, 3.0, 0.6); gear1.rotation.y = Math.PI / 2;
        const gear2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.12, 6, 10), new THREE.MeshStandardMaterial({ color: '#8ED0F9', roughness: 0.4 }));
        gear2.position.set(-1.32, 2.4, 0.6); gear2.rotation.y = Math.PI / 2;
        g.add(tower, cap, face, gear1, gear2);
        this.clockGears.push(gear1, gear2);
        g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'aurora_ring') {
        // Shimmering Triple Pastel Aurora Crystal Rings!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const ringCols = ['#8AF0FF', '#FFB8E4', '#FFE58A'];
        ringCols.forEach((col, i) => {
          const rMesh = new THREE.Mesh(
            new THREE.TorusGeometry(2.4 + i * 0.9, 0.14, 8, 36),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78 }),
          );
          rMesh.position.y = 3.2;
          rMesh.rotation.set(0.35 * i, 0.5 * i, 0.25 * i);
          g.add(rMesh);
          this.auroraRings.push({ mesh: rMesh, speed: (i % 2 === 0 ? 1 : -1) * (0.28 + i * 0.12) });
        });
        const coreStar = new THREE.Mesh(createFivePointStarGeometry(0.9, 0.4, 0.24), new THREE.MeshStandardMaterial({ color: '#FFFFEA', emissive: '#FFE066', emissiveIntensity: 1.6 }));
        coreStar.position.y = 3.2;
        g.add(coreStar);
        this.landmarkGroup.add(g);
      } else if (lm.kind === 'sheep_monument') {
        // Sacred Giant Golden-Crowned Plush Sheep Monument at Sheep Cloud Sanctuary!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const cloudMat = applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: this.textures.cloud, emissive: '#FFF4FA', emissiveIntensity: 0.22, roughness: 0.74 }), '#FFFFFF', 2.0, 0.4);
        const goldMat = new THREE.MeshStandardMaterial({ color: '#FFF2A8', emissive: '#FFD048', emissiveIntensity: 1.35, roughness: 0.25 });
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 1.1, 14), new THREE.MeshStandardMaterial({ color: '#FFF6EA', map: this.textures.stone, roughness: 0.8 })); ped.position.y = 0.55;
        const body = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 12), cloudMat); body.scale.set(1.15, 0.95, 1.25); body.position.y = 2.6;
        const head = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFEBD9', roughness: 0.85 }), '#FFFFFF', 2.0, 0.3)); head.position.set(0, 3.3, 2.0);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.52, 0.55, 6), goldMat); crown.position.set(0, 4.55, 1.95);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.18, 8, 36), new THREE.MeshBasicMaterial({ color: '#FFE88A', transparent: true, opacity: 0.85 }));
        halo.position.set(0, 3.8, -0.5);
        g.add(ped, body, head, crown, halo);
        g.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
        this.landmarkGroup.add(g);
      }
    }
  }

  _buildResources() {
    const sakuraMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
      color: '#FFC2DC',
      map: this.textures.plush,
      bumpMap: this.textures.plushBump,
      bumpScale: 0.035,
      roughness: 0.82,
    }), '#FFF4FA', 2.3, 0.34);
    const sakuraLightMat = applyPlushFresnel(new THREE.MeshStandardMaterial({
      color: '#FFDCEB',
      map: this.textures.plush,
      roughness: 0.8,
    }), '#FFFFFF', 2.2, 0.34);

    for (const r of this.resources) {
      const g = new THREE.Group();
      g.position.set(r.x, r.y, r.z);
      g.userData.resourceId = r.id;

      if (r.kind === 'tree') {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.48, 2.2, 9),
          new THREE.MeshStandardMaterial({ color: '#C69062', map: this.textures.wood, roughness: 0.86 }),
        );
        trunk.position.y = 1.1;
        g.add(trunk);
        // Lush 10-puff cotton-candy sakura blossom canopy + soft grounding shadow disc!
        const clusters = [
          [0, 2.8, 0, 1.32, sakuraMat],
          [-0.95, 2.38, 0.45, 0.94, sakuraLightMat],
          [0.92, 2.42, -0.35, 0.98, sakuraMat],
          [0.14, 3.55, 0.12, 0.92, sakuraLightMat],
          [-0.42, 2.45, -0.82, 0.88, sakuraMat],
          [0.48, 2.35, 0.82, 0.86, sakuraLightMat],
          [-0.55, 3.15, 0.35, 0.78, sakuraLightMat],
          [0.58, 3.1, -0.3, 0.76, sakuraMat],
          [0.0, 2.25, 0.95, 0.72, sakuraMat],
          [-0.88, 2.42, -0.45, 0.74, sakuraLightMat],
        ];
        for (const [cx, cy, cz, rad, mat] of clusters) {
          const sp = new THREE.Mesh(new THREE.SphereGeometry(rad, 11, 9), mat);
          sp.scale.set(1.12, 0.82, 1.12);
          sp.position.set(cx, cy, cz);
          g.add(sp);
        }
        const treeSh = new THREE.Mesh(
          new THREE.CircleGeometry(1.55, 18),
          new THREE.MeshBasicMaterial({ color: '#584878', transparent: true, opacity: 0.18, depthWrite: false }),
        );
        treeSh.rotation.x = -Math.PI / 2; treeSh.position.y = 0.03;
        g.add(treeSh);
      } else if (r.kind === 'cotton') {
        const bush = new THREE.Mesh(
          new THREE.SphereGeometry(0.68, 10, 8),
          applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#A1DF7B', map: this.textures.plush, roughness: 0.88 }), '#EEFFD6', 2.4, 0.25),
        );
        bush.scale.set(1.18, 0.74, 1.18); bush.position.y = 0.42;
        g.add(bush);
        const puffMat = applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: this.textures.cloud, roughness: 0.72 }), '#FFFFFF', 2.0, 0.35);
        for (const [px, py, pz] of [[0, 0.88, 0], [-0.45, 0.65, 0.26], [0.45, 0.66, -0.22], [0.1, 0.6, -0.44]]) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), puffMat);
          puff.position.set(px, py, pz);
          g.add(puff);
        }
      } else if (r.kind === 'flower') {
        const cols = ['#FFB6D4', '#FFF5B8', '#C6B8FF'];
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2;
          const fx = Math.cos(ang) * 0.34;
          const fz = Math.sin(ang) * 0.34;
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.48, 5), new THREE.MeshStandardMaterial({ color: '#7EC459' }));
          stem.position.set(fx, 0.24, fz);
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshStandardMaterial({ color: cols[i % 3], roughness: 0.7 }));
          head.scale.set(1.15, 0.55, 1.15); head.position.set(fx, 0.5, fz);
          g.add(stem, head);
        }
      } else if (r.kind === 'stone') {
        const stoneMat = new THREE.MeshStandardMaterial({ color: '#CCC6DC', map: this.textures.stone, roughness: 0.86 });
        const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 1), stoneMat); b1.position.set(0, 0.45, 0); b1.scale.set(1.18, 0.82, 1.0);
        const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 1), stoneMat); b2.position.set(0.48, 0.28, 0.28);
        g.add(b1, b2);
      } else if (r.kind === 'nectar_flower') {
        // Giant glowing golden-hearted Meadow Nectar bloom cluster!
        const stemMat = new THREE.MeshStandardMaterial({ color: '#78C858' });
        const petalCols = ['#FFE278', '#FFB8DC', '#FFF5B8'];
        const nectarCoreMat = new THREE.MeshStandardMaterial({ color: '#FFF08A', emissive: '#FFBE30', emissiveIntensity: 0.9, roughness: 0.25 });
        for (let i = 0; i < 3; i++) {
          const ang = (i / 3) * Math.PI * 2;
          const fx = Math.cos(ang) * 0.36;
          const fz = Math.sin(ang) * 0.36;
          const h = 0.72 + (i === 0 ? 0.24 : 0);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, h, 6), stemMat);
          stem.position.set(fx, h * 0.5, fz);
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), new THREE.MeshStandardMaterial({ color: petalCols[i], roughness: 0.62 }));
          head.scale.set(1.25, 0.45, 1.25); head.position.set(fx, h + 0.06, fz);
          const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), nectarCoreMat);
          core.position.set(fx, h + 0.16, fz);
          g.add(stem, head, core);
        }
      } else if (r.kind === 'peach_tree') {
        // Warm peach-blossom tree hung with bright glowing pastel peaches!
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.44, 2.0, 9),
          new THREE.MeshStandardMaterial({ color: '#C69062', map: this.textures.wood, roughness: 0.86 }),
        );
        trunk.position.y = 1.0;
        g.add(trunk);
        const canopyMat = applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFD2BD', map: this.textures.plush, roughness: 0.82 }), '#FFF5EE', 2.2, 0.32);
        for (const [cx, cy, cz, rad] of [[0, 2.55, 0, 1.18], [-0.82, 2.2, 0.4, 0.85], [0.82, 2.25, -0.35, 0.85], [0.1, 3.2, 0.1, 0.8]]) {
          const sp = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), canopyMat);
          sp.scale.set(1.12, 0.82, 1.12); sp.position.set(cx, cy, cz);
          g.add(sp);
        }
        const peachMat = new THREE.MeshStandardMaterial({ color: '#FF9F84', emissive: '#FF7058', emissiveIntensity: 0.38, roughness: 0.38 });
        for (const [px, py, pz] of [[-0.65, 1.82, 0.65], [0.68, 1.9, 0.52], [0.05, 1.95, -0.82], [-0.55, 2.55, -0.58], [0.58, 2.6, 0.35]]) {
          const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), peachMat);
          fruit.position.set(px, py, pz);
          g.add(fruit);
        }
      } else if (r.kind === 'breeze_bush') {
        // Sky-blue wind-feather plumes swaying cleanly in the sky breeze!
        const base = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), new THREE.MeshStandardMaterial({ color: '#A4E492', roughness: 0.86 }));
        base.scale.set(1.2, 0.65, 1.2); base.position.y = 0.34;
        g.add(base);
        const featherMat = new THREE.MeshStandardMaterial({ color: '#B4ECFF', emissive: '#64C8FF', emissiveIntensity: 0.55, roughness: 0.35 });
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + 0.3;
          const plume = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.05, 7), featherMat);
          plume.position.set(Math.cos(ang) * 0.28, 0.88 + (i % 2) * 0.14, Math.sin(ang) * 0.28);
          plume.rotation.z = Math.cos(ang) * 0.25;
          plume.rotation.x = Math.sin(ang) * 0.25;
          g.add(plume);
        }
      } else if (r.kind === 'yuzu_tree') {
        // Lush green citrus bush studded with bright glowing yellow Yuzu fruits!
        const bush = new THREE.Mesh(
          new THREE.SphereGeometry(0.78, 10, 8),
          applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#86D678', map: this.textures.plush, roughness: 0.84 }), '#E4FFDA', 2.2, 0.26),
        );
        bush.scale.set(1.16, 0.92, 1.16); bush.position.y = 0.68;
        g.add(bush);
        const yuzuMat = new THREE.MeshStandardMaterial({ color: '#FFE052', emissive: '#FFBA20', emissiveIntensity: 0.55, roughness: 0.32 });
        for (const [yx, yy, yz] of [[0, 1.25, 0.38], [-0.55, 0.85, 0.45], [0.58, 0.9, 0.32], [0.15, 0.88, -0.62], [-0.45, 1.08, -0.35]]) {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), yuzuMat);
          orb.position.set(yx, yy, yz);
          g.add(orb);
        }
      } else if (r.kind === 'candy_bush') {
        // Frosted pink cotton-candy bush studded with glossy Sugar Berries!
        const bush = new THREE.Mesh(
          new THREE.SphereGeometry(0.76, 10, 8),
          applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#FFD4E8', map: this.textures.plush, roughness: 0.8 }), '#FFFFFF', 2.2, 0.35),
        );
        bush.scale.set(1.18, 0.85, 1.18); bush.position.y = 0.6;
        g.add(bush);
        const berryMat = new THREE.MeshStandardMaterial({ color: '#FF6EA6', emissive: '#FF4C8E', emissiveIntensity: 0.5, roughness: 0.22 });
        for (const [bx, by, bz] of [[0, 1.16, 0.24], [-0.52, 0.78, 0.46], [0.54, 0.82, 0.34], [-0.28, 0.88, -0.58], [0.42, 0.95, -0.36]]) {
          const berry = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), berryMat);
          berry.position.set(bx, by, bz);
          g.add(berry);
        }
      } else if (r.kind === 'book_tree') {
        // Soft cloud-blossom library tree adorned with glowing golden Cloud Parchments!
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.4, 1.9, 9),
          new THREE.MeshStandardMaterial({ color: '#D4A576', map: this.textures.wood, roughness: 0.84 }),
        );
        trunk.position.y = 0.95;
        g.add(trunk);
        const cloudMat = applyPlushFresnel(new THREE.MeshStandardMaterial({ color: '#E8F6FF', map: this.textures.cloud, roughness: 0.74 }), '#FFFFFF', 2.0, 0.35);
        for (const [cx, cy, cz, rad] of [[0, 2.45, 0, 1.12], [-0.72, 2.1, 0.35, 0.78], [0.75, 2.15, -0.3, 0.78]]) {
          const sp = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), cloudMat);
          sp.scale.set(1.12, 0.82, 1.12); sp.position.set(cx, cy, cz);
          g.add(sp);
        }
        const scrollMat = new THREE.MeshStandardMaterial({ color: '#FFF2B2', emissive: '#FFD054', emissiveIntensity: 0.65, roughness: 0.35 });
        for (const [sx, sy, sz] of [[-0.6, 1.8, 0.55], [0.62, 1.85, 0.45], [0, 1.9, -0.72]]) {
          const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 10), scrollMat);
          sc.rotation.z = 0.5;
          sc.position.set(sx, sy, sz);
          g.add(sc);
        }
      } else if (r.kind === 'melody_crystal') {
        // Lavender-gold singing chime crystal spires!
        const cMat = new THREE.MeshStandardMaterial({ color: '#E0C4FF', emissive: '#A874FF', emissiveIntensity: 0.95, roughness: 0.16 });
        const gMat = new THREE.MeshStandardMaterial({ color: '#FFF2A6', emissive: '#FFD24C', emissiveIntensity: 0.85, roughness: 0.2 });
        for (const [sx, sy, sz, rad, h, rz, mat] of [
          [0, 0.78, 0, 0.3, 1.5, 0, cMat],
          [-0.36, 0.55, 0.18, 0.22, 1.05, 0.26, gMat],
          [0.36, 0.58, -0.16, 0.22, 1.1, -0.28, cMat],
        ]) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), mat);
          sp.position.set(sx, sy, sz); sp.rotation.z = rz;
          g.add(sp);
        }
      } else if (r.kind === 'crystal' || r.kind === 'star_crystal') {
        const isStar = r.kind === 'star_crystal';
        const cMat = new THREE.MeshStandardMaterial({
          color: isStar ? '#FFF2A6' : '#8AF0FF',
          emissive: new THREE.Color(isStar ? '#FFD24C' : '#3AC4FF'),
          emissiveIntensity: 0.95,
          roughness: 0.14,
          metalness: 0.14,
        });
        const cMat2 = new THREE.MeshStandardMaterial({
          color: isStar ? '#FFD4F0' : '#FFA6E3',
          emissive: new THREE.Color(isStar ? '#FFA2DC' : '#EC6CC8'),
          emissiveIntensity: 0.72,
          roughness: 0.16,
        });
        const spikes = [
          [0, 0.74, 0, 0.36, 1.45, 0, 0, cMat],
          [-0.38, 0.5, 0.22, 0.26, 0.98, 0.28, 0.35, cMat2],
          [0.36, 0.54, -0.2, 0.26, 1.04, -0.32, -0.25, cMat],
          [0.12, 0.36, 0.34, 0.2, 0.72, 0.18, -0.3, cMat2],
        ];
        for (const [sx, sy, sz, rad, h, rz, rx, mat] of spikes) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), mat);
          sp.position.set(sx, sy, sz);
          sp.rotation.set(rx, 0, rz);
          g.add(sp);
        }
      }

      g.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
      this.resourceGroup.add(g);
      this.resourceMeshes.set(r.id, g);
    }
  }

  /** Scatter 160+ adorable 5-petal pastel daisy clusters across all grassy islands (2 crossed-quad draw calls!). */
  _buildMeadowFlora() {
    const spots = [];
    for (const [key, b] of this.world.blocks.entries()) {
      if (b.id !== 'grass' && b.id !== 'flower_block') continue;
      const { x, y, z } = parseKey(key);
      if (this.world.has(x, y + 1, z)) continue;
      if (x >= -4 && x <= -1 && z >= -5 && z <= -2) continue;
      const h = Math.abs(Math.sin(x * 73.1 + z * 151.7) * 43758.5) % 1;
      if (h < 0.34) {
        spots.push({ x: x + 0.22 + (h * 1.4), y: y + 1.0, z: z + 0.22 + (((h * 17) % 1) * 0.56), h });
      }
    }
    if (spots.length === 0) return;

    const planeGeo = new THREE.PlaneGeometry(0.54, 0.54);
    const daisyMat = new THREE.MeshBasicMaterial({
      map: this.daisyTex,
      transparent: true,
      alphaTest: 0.2,
      side: THREE.DoubleSide,
    });
    const instA = new THREE.InstancedMesh(planeGeo, daisyMat, spots.length);
    const instB = new THREE.InstancedMesh(planeGeo, daisyMat, spots.length);
    const dummy = new THREE.Object3D();

    spots.forEach((s, i) => {
      const sc = 0.78 + (i % 4) * 0.14;
      const ry = s.h * Math.PI * 2;
      dummy.position.set(s.x, s.y + 0.24 * sc, s.z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      instA.setMatrixAt(i, dummy.matrix);

      dummy.rotation.set(0, ry + Math.PI * 0.5, 0);
      dummy.updateMatrix();
      instB.setMatrixAt(i, dummy.matrix);
    });
    instA.instanceMatrix.needsUpdate = true;
    instB.instanceMatrix.needsUpdate = true;
    this.floraGroup.add(instA, instB);
  }

  spawnBurst(x, y, z, colorHex = '#FFFFFF', count = 10, kind = 'puff') {
    const geo = kind === 'heart' ? new THREE.OctahedronGeometry(0.12, 0) : new THREE.SphereGeometry(0.11, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'heart' ? 0.6 + Math.random() * 0.5 : 1.1 + Math.random() * 1.8;
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: kind === 'heart' ? 1.5 + Math.random() * 0.7 : 1.4 + Math.random() * 1.8,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        gravity: kind === 'heart' ? -0.4 : 4.2,
      });
    }
  }

  /** Lightweight 0.24s elastic squash-pop & pastel ground ripple when placing a block/prop! */
  spawnPlacePop(x, y, z, colorHex = '#FFF4E8') {
    if (!this.fxGroup) return;
    if (!this._placePops) this._placePops = [];
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.52, 20),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x + 0.5, y + 0.04, z + 0.5);

    const pulse = new THREE.Mesh(
      this.roundedBoxGeo || new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    pulse.position.set(x + 0.5, y + 0.5, z + 0.5);
    pulse.scale.set(1.18, 0.78, 1.18);

    this.fxGroup.add(ring, pulse);
    this._placePops.push({ ring, pulse, life: 0, maxLife: 0.25 });
  }

  raycastResources(origin, dir, maxDist = 7.5) {
    let best = null;
    let bestDist = maxDist;
    const o = new THREE.Vector3(origin.x, origin.y, origin.z);
    const d = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();

    for (const r of this.resources) {
      if (r.cooldown > 0) continue;
      const center = new THREE.Vector3(r.x, r.y + (r.kind === 'tree' ? 1.5 : 0.65), r.z);
      const radius = r.kind === 'tree' ? 1.3 : 0.85;
      const oc = center.clone().sub(o);
      const tca = oc.dot(d);
      if (tca < 0.1 || tca > bestDist) continue;
      const d2 = oc.lengthSq() - tca * tca;
      if (d2 <= radius * radius) {
        bestDist = tca;
        best = { resource: r, dist: tca, point: center };
      }
    }
    return best;
  }

  update(dt) {
    this._t += dt;
    this.syncVoxels(false);

    for (const rotor of this.windmillBlades) rotor.rotation.z -= dt * 0.55;
    for (let i = 0; i < this.clockGears.length; i++) {
      this.clockGears[i].rotation.x += dt * (i % 2 === 0 ? 0.65 : -0.85);
    }
    for (const ar of this.auroraRings) {
      ar.mesh.rotation.y += dt * ar.speed;
      ar.mesh.rotation.z += dt * ar.speed * 0.4;
    }

    for (const hs of this.hangingStars) {
      hs.group.rotation.z = Math.sin(this._t * 1.6 + hs.phase) * 0.12;
      hs.group.rotation.x = Math.cos(this._t * 1.3 + hs.phase) * 0.08;
    }

    // Gentle chimney smoke / hot-spring steam puffs rising
    for (const list of this.chimneys) {
      for (const sp of list) {
        const cycle = (this._t * 0.45 + sp.phase) % 2.4;
        sp.mesh.position.y = (sp.mesh.geometry.parameters.radius > 0.35 ? 0.65 : 4.35) + cycle * 0.85;
        sp.mesh.scale.setScalar(0.55 + cycle * 0.35);
        sp.mesh.material.opacity = Math.max(0, 0.72 * (1 - cycle / 2.4));
      }
    }

    for (const r of this.resources) {
      const m = this.resourceMeshes.get(r.id);
      if (!m) continue;
      if (r.cooldown > 0) {
        r.cooldown = Math.max(0, r.cooldown - dt);
        const regrow = r.cooldown === 0 ? 1 : Math.max(0.01, 1 - r.cooldown / 18);
        m.scale.setScalar(r.cooldown > 1.5 ? 0.01 : Math.min(1, regrow));
        m.visible = r.cooldown <= 1.5;
        if (r.cooldown === 0) r.hp = r.maxHp;
      } else {
        m.visible = true;
        if (r.wobble > 0) {
          r.wobble = Math.max(0, r.wobble - dt * 4.5);
          m.rotation.z = Math.sin(r.wobble * 22) * 0.18 * r.wobble;
          const s = 1 + Math.sin(r.wobble * Math.PI) * 0.12;
          m.scale.set(s, 2 - s, s);
        } else {
          m.rotation.z = 0;
          m.scale.set(1, 1, 1);
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const k = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, k));
    }

    if (this._placePops) {
      for (let i = this._placePops.length - 1; i >= 0; i--) {
        const pp = this._placePops[i];
        pp.life += dt;
        const u = Math.min(1, pp.life / pp.maxLife);
        if (u >= 1) {
          this.fxGroup.remove(pp.ring, pp.pulse);
          pp.ring.material.dispose();
          pp.pulse.material.dispose();
          this._placePops.splice(i, 1);
          continue;
        }
        // Expanding pastel landing ripple + squash-to-overshoot pop
        pp.ring.scale.setScalar(0.8 + u * 1.45);
        pp.ring.material.opacity = 0.82 * (1 - u);
        const sx = 1.18 - u * 0.16 + Math.sin(u * Math.PI) * 0.08;
        const sy = 0.78 + u * 0.28 + Math.sin(u * Math.PI) * 0.1;
        pp.pulse.scale.set(sx, sy, sx);
        pp.pulse.material.opacity = 0.34 * (1 - u);
      }
    }
  }
}
