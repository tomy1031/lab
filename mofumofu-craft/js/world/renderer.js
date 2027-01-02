// js/world/renderer.js — The islands: pillow blocks, cottages, windmills, trees, furniture and flowers.
// The builders below shape everything out of small meshes; it is then melted per island (plush.js), so an island costs
// a handful of draw calls: blocks (blocks.js), scenery, furniture, and the few trees you can shake.
import * as THREE from 'three';
import { ISLANDS, ITEMS } from '../core/constants.js';
import { createRoundedBoxGeometry, applyPlushFresnel } from './textures.js';
import { parseKey } from './voxel.js';
import { BlockField, regionOf } from './blocks.js';
import { BuiltLife, Dots, GroundShadows, Sparks, puffTexture } from './fx.js';
import { plushKit } from './plush.js';

const FULL = 30, FULL_OUT = 35;   // metres from an island's shore where its scenery turns coarser
const TOUCH = 12, TOUCH_OUT = 15; // closer than this, trees and bushes move on their own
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
  constructor(scene, voxelWorld, resources, landmarks, { onChange = null } = {}) {
    this.scene = scene;
    this.world = voxelWorld;
    this.resources = resources;
    this.landmarks = landmarks;
    this.onChange = onChange; // the still picture changed: the sun's shadows must be drawn again

    this.kit = plushKit();
    this.textures = this.kit.textures;
    this.roundedBoxGeo = createRoundedBoxGeometry(0.996, 0.15, 1);
    this.propBoxGeo = createRoundedBoxGeometry(0.96, 0.12, 1);
    this.warmGlowTex = this._makeGlowTexture();
    this.daisyTex = this._makeDaisyTexture();

    this.blocks = new BlockField(voxelWorld, this.kit, this.roundedBoxGeo);
    this.sceneryGroup = new THREE.Group();
    this.resourceGroup = new THREE.Group();
    this.liveGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    scene.add(this.blocks.group, this.sceneryGroup, this.resourceGroup, this.liveGroup, this.fxGroup);

    this.puffs = new Dots(scene, { capacity: 200, map: puffTexture() });
    this.glows = new Dots(scene, { capacity: 400, map: this.warmGlowTex, additive: true, order: 5 });
    this.groundShadows = new GroundShadows(scene);
    this.built = new BuiltLife(scene, this.puffs.mesh.material.uniforms.uMap.value);
    this.sparks = new Sparks(scene);
    this._fixedGlows = [];

    this.regions = ISLANDS.map((isl, i) => ({ i, center: isl.center, radius: isl.radius, full: true, touch: null, props: new Map(), resources: [], sceneryParts: [], lowParts: [], resItems: [] }));
    this.resourceMeshes = new Map();
    this.windmillBlades = [];
    this.hangingStars = null;
    this.clockGears = [];
    this.auroraRings = [];
    this._placePops = [];
    this._propCache = new Map();
    this._t = 0;
    this._v1 = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._m1 = new THREE.Matrix4(); this._q1 = new THREE.Quaternion(); this._e1 = new THREE.Euler();

    this._buildAmbientLights();
    this._buildLandmarks();
    this._buildResources();
    this._mountScenery();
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

  /** One warm light that glides to wherever the player is: the village, the crystal cave or the star tree. */
  _buildAmbientLights() {
    this.glowSpots = [
      { p: new THREE.Vector3(3.9, 3.7, -1.2), c: new THREE.Color('#FFD37A'), k: 3.6 },
      { p: new THREE.Vector3(-25.0, 3.8, -9.5), c: new THREE.Color('#7AE8FF'), k: 3.0 },
      { p: new THREE.Vector3(8.5, 9.5, -27.5), c: new THREE.Color('#FFE37A'), k: 2.8 },
    ];
    this.glowLight = new THREE.PointLight('#FFD37A', 3.6, 18, 1.5);
    this.glowLight.position.copy(this.glowSpots[0].p);
    this._glowAt = this.glowSpots[0];
    this.scene.add(this.glowLight);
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

    return g;
  }

  /** A piece of furniture, melted once per colour; its lamp glow comes along. */
  _propPiece(id, dye) {
    const key = `${id}|${dye || ''}`;
    let p = this._propCache.get(key);
    if (!p) {
      const g = this._createPropMesh(id, dye);
      const parts = this.kit.collect(g);
      p = { geo: this.kit.weld(parts), glow: parts.left.filter((o) => o.isSprite).map((o) => ({ y: o.position.y, size: o.scale.x, alpha: o.material.opacity })) };
      this._propCache.set(key, p);
    }
    return p;
  }

  _syncProps(r) {
    const items = [];
    r.glows = [];
    for (const [key, b] of r.props) {
      const { x, y, z } = parseKey(key), p = this._propPiece(b.id, b.dye);
      items.push({ geo: p.geo, x: x + 0.5, y: y + 0.5, z: z + 0.5, turn: b.rot || 0 });
      for (const g of p.glow) r.glows.push({ x: x + 0.5, y: y + 0.5 + g.y, z: z + 0.5, size: g.size, color: '#FFE082', alpha: g.alpha });
    }
    if (r.propMesh) { this.sceneryGroup.remove(r.propMesh); r.propMesh.geometry.dispose(); r.propMesh = null; }
    if (items.length) r.propMesh = this._still(this.kit.join(items));
  }

  _still(geo) {
    const m = new THREE.Mesh(geo, this.kit.material);
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    this.sceneryGroup.add(m);
    return m;
  }

  syncVoxels(force = false) {
    const w = this.world;
    if (!force && !w.dirty) return;
    w.dirty = false;
    const blocks = new Set(), props = new Set();
    const isProp = (id) => !!id && ITEMS[id]?.kind === 'prop';

    if (w.reloaded) {
      w.reloaded = false;
      for (const r of this.regions) { r.props.clear(); blocks.add(r.i); props.add(r.i); }
      for (const r of this.blocks.regions) r.box = null;
      for (const [key, b] of w.blocks) {
        const { x, y, z } = parseKey(key);
        if (isProp(b.id)) this.regions[regionOf(x, z)].props.set(key, b);
        else this.blocks.grow(x, y, z);
      }
      this._syncFlora(null);
    } else {
      for (const [x, y, z, prev, next] of w.edits) {
        const r = this.regions[regionOf(x, z)], key = `${x},${y},${z}`;
        if (isProp(prev) || isProp(next)) {
          if (isProp(next)) r.props.set(key, w.blocks.get(key)); else r.props.delete(key);
          props.add(r.i);
        }
        if ((prev && !isProp(prev)) || (next && !isProp(next))) {
          this.blocks.grow(x, y, z);
          for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) blocks.add(regionOf(x + dx, z + dz));
        }
      }
      this._syncFlora(w.edits);
    }
    w.edits.length = 0;

    for (const i of blocks) this.blocks.rebuild(i);
    if (props.size) {
      for (const i of props) this._syncProps(this.regions[i]);
      this.glows.clear();
      for (const g of this._fixedGlows) this.glows.add(g);
      for (const r of this.regions) for (const g of r.glows || []) this.glows.add(g);
    }
    if (blocks.size || props.size) this.onChange?.();
  }

  /** Melt what the builders made, once per island: a full version and a coarser one for far away. */
  _mountScenery() {
    for (const r of this.regions) {
      const res = r.resItems.length ? this.kit.join(r.resItems) : null;
      r.fullMesh = r.sceneryParts.length ? this._still(this.kit.weld(r.sceneryParts)) : null;
      r.lowMesh = r.lowParts.length ? this._still(this.kit.weld(r.lowParts)) : null;
      r.resMesh = res ? this._still(res) : null;
      r.sceneryParts = r.lowParts = r.resItems = null;
    }
  }

  /** Detail follows the player (or the title camera). */
  _focus(p) {
    this.blocks.focus(p);
    let spot = this.glowSpots[0], sd = Infinity;
    for (const g of this.glowSpots) { const d = g.p.distanceToSquared(p); if (d < sd) { sd = d; spot = g; } }
    this._glowAt = spot;
    for (const r of this.regions) {
      const d = Math.hypot(p.x - r.center.x, (p.y - r.center.y) * 0.7, p.z - r.center.z) - r.radius;
      r.dist = d;
      const full = d < (r.full ? FULL_OUT : FULL), touch = d < (r.touch ? TOUCH_OUT : TOUCH);
      if (full === r.full && touch === r.touch) continue;
      r.full = full; r.touch = touch;
      if (r.fullMesh) r.fullMesh.visible = full;
      if (r.lowMesh) r.lowMesh.visible = !full;
      if (r.resMesh) r.resMesh.visible = full && !touch;
      for (const m of r.resources) m.userData.shown = touch;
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

    g.updateMatrixWorld(true);
    const top = new THREE.Vector3(1.0, 4.3, -0.7).applyMatrix4(g.matrixWorld);
    for (let i = 0; i < 3; i++) this.puffs.add({ x: top.x, y: top.y, z: top.z, size: 0.62, alpha: 0.85, kind: 1, phase: i * 0.8 + lm.x });

    return g;
  }

  _buildLandmarks() {
    for (const lm of this.landmarks) {
      const g = this._buildLandmark(lm);
      if (!g) continue;
      const r = this.regions[regionOf(lm.x ?? (lm.x1 + lm.x2) / 2, lm.z ?? (lm.z1 + lm.z2) / 2)];
      const live = new Set();
      g.traverse((o) => { if (o.userData.live) o.traverse((c) => live.add(c)); });
      const skip = (o) => live.has(o);
      this.kit.collect(g, { world: true, skip, out: r.sceneryParts });
      this.kit.collect(g, { world: true, skip, low: true, out: r.lowParts });
      for (const o of r.sceneryParts.left) {
        const p = o.getWorldPosition(new THREE.Vector3());
        if (o.isSprite) this._fixedGlows.push({ x: p.x, y: p.y, z: p.z, size: o.scale.x, color: '#FFE080', alpha: o.material.opacity });
      }
      r.sceneryParts.left = []; r.lowParts.left = [];
      this.scene.add(g); // moving parts keep their own mesh, at the place the builder gave them
      g.updateMatrixWorld(true);
      for (const o of live) if (o.userData.live) this.liveGroup.attach(o);
      this.scene.remove(g);
    }
    for (const list of [this.windmillBlades, this.clockGears]) {
      list.forEach((o, i) => { const m = this.kit.bake(o); this.liveGroup.remove(o); this.liveGroup.add(m); list[i] = m; });
    }
  }

  _buildLandmark(lm) {
    {
      if (lm.kind === 'cottage') {
        return this._buildCottage(lm);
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
        rotor.userData.live = true;
        this.windmillBlades.push(rotor);
        return g;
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
        return g;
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
        const ropeMat = new THREE.MeshBasicMaterial({ color: '#FFF4E8' });
        for (let i = 0; i < steps; i++) {
          const a = pts[i], b = pts[i + 1];
          const bit = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, a.distanceTo(b)), ropeMat);
          bit.position.copy(a).lerp(b, 0.5);
          bit.lookAt(b);
          g.add(bit);
        }
        return g;
      } else if (lm.kind === 'bridge_arch') {
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const mat = new THREE.MeshStandardMaterial({ color: '#ECE6F5', map: this.textures.stone, roughness: 0.85 });
        const arc1 = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.35, 8, 22, Math.PI), mat);
        arc1.position.set(0, -2.5, -0.8);
        const arc2 = arc1.clone(); arc2.position.z = 0.0;
        g.add(arc1, arc2);
        return g;
      } else if (lm.kind === 'arch') {
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const mat = new THREE.MeshStandardMaterial({ color: '#FFF5EA', map: this.textures.stone, roughness: 0.85 });
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 2.9, 10), mat); pL.position.set(-1.45, 1.45, 0);
        const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 2.9, 10), mat); pR.position.set(1.45, 1.45, 0);
        const arc = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.32, 8, 20, Math.PI), mat);
        arc.position.set(0, 2.8, 0);
        g.add(pL, pR, arc);
        return g;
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
        const cord = new THREE.CylinderGeometry(0.02, 0.02, 1, 4);
        cord.translate(0, -0.5, 0);
        const piece = (geo, m) => this.kit.weld(this.kit.collect(new THREE.Mesh(geo, m)));
        const cords = new THREE.InstancedMesh(piece(cord, stringMat), this.kit.material, 10);
        const stars = new THREE.InstancedMesh(piece(starGeo, starMat), this.kit.material, 10);
        const list = [];
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2, r = 2.6 + (i % 2) * 0.9;
          list.push({ p: new THREE.Vector3(lm.x + Math.cos(ang) * r, lm.y + 4.5, lm.z + Math.sin(ang) * r), len: 0.85 + (i % 3) * 0.52, phase: i * 0.78 });
        }
        for (const m of [cords, stars]) { m.boundingSphere = new THREE.Sphere(new THREE.Vector3(lm.x, lm.y + 3, lm.z), 5); this.liveGroup.add(m); }
        this.hangingStars = { cords, stars, list };
        return g;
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
        rotor.userData.live = true;
        this.windmillBlades.push(rotor);
        return g;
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
        return g;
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
          new THREE.MeshBasicMaterial({ color: '#94F2FF' }),
        );
        halo.position.set(0, 5.0, -2.8);
        halo.rotation.z = -0.2;
        g.add(halo);

        return g;
      } else if (lm.kind === 'hotspring_pool') {
        // Steaming turquoise cloud spa pool with floating golden yuzu & plush boulder rim!
        const g = new THREE.Group();
        g.position.set(lm.x, lm.y, lm.z);
        const water = new THREE.Mesh(
          new THREE.CylinderGeometry(2.35, 2.35, 0.16, 18),
          new THREE.MeshStandardMaterial({ color: '#8CF4FF', emissive: '#38D4EC', emissiveIntensity: 0.42, roughness: 0.15 }),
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
        for (let i = 0; i < 8; i++) {
          this.puffs.add({ x: lm.x + Math.cos(i * 2.4) * 1.5, y: lm.y + 0.25, z: lm.z + Math.sin(i * 2.4) * 1.5, size: 1.15, alpha: 0.6, kind: 1, phase: i * 0.31 });
        }
        return g;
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
        return g;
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
        return g;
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
        return g;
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
        gear1.userData.live = gear2.userData.live = true;
        this.clockGears.push(gear1, gear2);
        return g;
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
          rMesh.userData.live = true;
          g.add(rMesh);
          this.auroraRings.push({ mesh: rMesh, speed: (i % 2 === 0 ? 1 : -1) * (0.28 + i * 0.12) });
        });
        const coreStar = new THREE.Mesh(createFivePointStarGeometry(0.9, 0.4, 0.24), new THREE.MeshStandardMaterial({ color: '#FFFFEA', emissive: '#FFE066', emissiveIntensity: 1.6 }));
        coreStar.position.y = 3.2;
        g.add(coreStar);
        return g;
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
        const halo = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.18, 8, 36), new THREE.MeshBasicMaterial({ color: '#FFE88A' }));
        halo.position.set(0, 3.8, -0.5);
        g.add(ped, body, head, crown, halo);
        return g;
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

    const shape = (r) => {
      const g = new THREE.Group();

      if (r.kind === 'tree') {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.48, 2.2, 9),
          new THREE.MeshStandardMaterial({ color: '#C69062', map: this.textures.wood, roughness: 0.86 }),
        );
        trunk.position.y = 1.1;
        g.add(trunk);
        // Lush 10-puff cotton-candy sakura blossom canopy!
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

      return g;
    };

    // One shape per kind. Up close each is a mesh of its own (it wobbles and regrows), further away it sits in the island's.
    const kinds = new Map();
    for (const r of this.resources) {
      let k = kinds.get(r.kind);
      if (!k) {
        const g = shape(r);
        kinds.set(r.kind, (k = { geo: this.kit.weld(this.kit.collect(g)), low: this.kit.collect(g, { low: true }) }));
      }
      const reg = this.regions[regionOf(r.x, r.z)];
      const m = new THREE.Mesh(k.geo, this.kit.material);
      m.position.set(r.x, r.y, r.z);
      m.castShadow = m.receiveShadow = true;
      m.visible = false;
      this.resourceGroup.add(m);
      this.resourceMeshes.set(r.id, m);
      reg.resources.push(m);
      reg.resItems.push({ geo: k.geo, x: r.x, y: r.y, z: r.z });
      const at = new THREE.Matrix4().makeTranslation(r.x, r.y, r.z);
      for (const p of k.low) reg.lowParts.push({ ...p, m4: at.clone().multiply(p.m4) });
      if (/tree/.test(r.kind)) this.groundShadows.add(r.x, r.y, r.z, 1.9);
      else if (r.kind !== 'flower') this.groundShadows.add(r.x, r.y, r.z, 0.95);
    }
  }

  /** Little daisies on the grass of every island: two crossed cards each, one draw call for all of them. */
  _buildMeadowFlora() {
    const spots = [];
    for (const [key, b] of this.world.blocks) {
      if (b.id !== 'grass' && b.id !== 'flower_block') continue;
      const { x, y, z } = parseKey(key);
      if (this.world.has(x, y + 1, z)) continue;
      if (x >= -4 && x <= -1 && z >= -5 && z <= -2) continue;
      const h = Math.abs(Math.sin(x * 73.1 + z * 151.7) * 43758.5) % 1;
      if (h < 0.34) spots.push({ cx: x, cy: y, cz: z, x: x + 0.22 + h * 1.4, y: y + 1.0, z: z + 0.22 + ((h * 17) % 1) * 0.56, h });
    }
    const pos = [], uv = [], index = [];
    for (const [ax, az] of [[0.27, 0], [0, 0.27]]) {
      const o = pos.length / 3;
      pos.push(-ax, 0, -az, ax, 0, az, ax, 0.54, az, -ax, 0.54, -az);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: this.daisyTex, alphaTest: 0.35, side: THREE.DoubleSide }), Math.max(1, spots.length));
    mesh.count = spots.length;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.flora = { mesh, spots, at: new Map(spots.map((s, i) => [`${s.cx},${s.cy},${s.cz}`, i])) };
  }

  /** A daisy needs its grass under it and air above it. */
  _syncFlora(edits) {
    const { mesh, spots, at } = this.flora, m = new THREE.Matrix4(), w = this.world;
    const set = (i) => {
      const s = spots[i], below = w.get(s.cx, s.cy, s.cz)?.id;
      const ok = (below === 'grass' || below === 'flower_block') && !w.has(s.cx, s.cy + 1, s.cz);
      m.makeRotationY(s.h * Math.PI * 2).scale(this._v1.setScalar(ok ? 0.78 + (i % 4) * 0.14 : 0));
      m.setPosition(s.x, s.y, s.z);
      mesh.setMatrixAt(i, m);
    };
    if (!edits) spots.forEach((_, i) => set(i));
    else for (const [x, y, z] of edits) for (const cy of [y, y - 1]) { const i = at.get(`${x},${cy},${z}`); if (i !== undefined) set(i); }
    mesh.instanceMatrix.needsUpdate = true;
  }

  spawnBurst(x, y, z, colorHex = '#FFFFFF', count = 10, kind = 'puff') {
    this.sparks.burst(x, y, z, colorHex, count, kind);
  }

  /** Lightweight 0.24s elastic squash-pop & pastel ground ripple when placing a block/prop! */
  spawnPlacePop(x, y, z, colorHex = '#FFF4E8') {
    let pp = this._placePops.find((p) => p.life >= 1);
    if (!pp) {
      if (this._placePops.length >= 6) return;
      const flat = { transparent: true, depthWrite: false };
      const ring = new THREE.Mesh(this._ringGeo || (this._ringGeo = new THREE.RingGeometry(0.32, 0.52, 20)), new THREE.MeshBasicMaterial({ ...flat, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      const pulse = new THREE.Mesh(this.propBoxGeo, new THREE.MeshBasicMaterial({ ...flat, blending: THREE.AdditiveBlending }));
      this.fxGroup.add(ring, pulse);
      this._placePops.push((pp = { ring, pulse, life: 1 }));
    }
    pp.life = 0;
    pp.ring.visible = pp.pulse.visible = true;
    pp.ring.material.color.set(colorHex); pp.pulse.material.color.set(colorHex);
    pp.ring.position.set(x + 0.5, y + 0.04, z + 0.5);
    pp.pulse.position.set(x + 0.5, y + 0.5, z + 0.5);
  }

  /** The story buildings that stand ({ id, origin, w, d }): each gets its bit of life. */
  showBuilt(list) { this.built.show(list); }

  raycastResources(origin, dir, maxDist = 7.5) {
    let best = null, bestDist = maxDist;
    const l = Math.hypot(dir.x, dir.y, dir.z) || 1, dx = dir.x / l, dy = dir.y / l, dz = dir.z / l;
    for (const r of this.resources) {
      if (r.cooldown > 0) continue;
      const tree = r.kind === 'tree', radius = tree ? 1.3 : 0.85;
      const ox = r.x - origin.x, oy = r.y + (tree ? 1.5 : 0.65) - origin.y, oz = r.z - origin.z;
      const tca = ox * dx + oy * dy + oz * dz;
      if (tca < 0.1 || tca > bestDist) continue;
      if (ox * ox + oy * oy + oz * oz - tca * tca <= radius * radius) { bestDist = tca; best = r; }
    }
    return best ? { resource: best, dist: bestDist, point: new THREE.Vector3(best.x, best.y + (best.kind === 'tree' ? 1.5 : 0.65), best.z) } : null;
  }

  update(dt, eye, vr = false) {
    this._t += dt;
    this.glows.gain.value = vr ? 0.5 : 1;
    this.puffs.time.value = this.glows.time.value = this._t;
    this.built.update(dt, this._t);
    this._focus(eye);
    this.syncVoxels(false);

    // The one warm light fades over to the next place instead of jumping.
    const gl = this.glowLight, at = this._glowAt;
    if (gl.position.equals(at.p)) gl.intensity += (at.k - gl.intensity) * Math.min(1, dt * 3);
    else if ((gl.intensity -= dt * 6) <= 0) { gl.intensity = 0; gl.position.copy(at.p); gl.color.copy(at.c); }

    for (const rotor of this.windmillBlades) rotor.rotation.z -= dt * 0.55;
    for (let i = 0; i < this.clockGears.length; i++) this.clockGears[i].rotation.x += dt * (i % 2 === 0 ? 0.65 : -0.85);
    for (const ar of this.auroraRings) {
      ar.mesh.rotation.y += dt * ar.speed;
      ar.mesh.rotation.z += dt * ar.speed * 0.4;
    }

    const hs = this.hangingStars;
    if (hs && hs.stars.boundingSphere.center.distanceToSquared(eye) < 3600) {
      const m = this._m1, q = this._q1, e = this._e1;
      hs.list.forEach((s, i) => {
        q.setFromEuler(e.set(Math.cos(this._t * 1.3 + s.phase) * 0.08, 0, Math.sin(this._t * 1.6 + s.phase) * 0.12));
        hs.cords.setMatrixAt(i, m.compose(s.p, q, this._v1.set(1, s.len, 1)));
        this._v2.set(0, -s.len - 0.2, 0).applyQuaternion(q).add(s.p);
        hs.stars.setMatrixAt(i, m.compose(this._v2, q, this._v1.set(1, 1, 1)));
      });
      hs.cords.instanceMatrix.needsUpdate = hs.stars.instanceMatrix.needsUpdate = true;
    }

    for (const r of this.resources) {
      const m = this.resourceMeshes.get(r.id);
      if (r.cooldown > 0) {
        if (m.userData.up !== false) { m.userData.up = false; this.onChange?.(); }
        r.cooldown = Math.max(0, r.cooldown - dt);
        m.scale.setScalar(r.cooldown > 1.5 ? 0.01 : Math.max(0.01, 1 - r.cooldown / 1.5));
        m.visible = m.userData.shown && r.cooldown <= 1.5;
        if (r.cooldown === 0) { r.hp = r.maxHp; m.userData.up = true; m.scale.setScalar(1); this.onChange?.(); }
      } else {
        m.visible = !!m.userData.shown;
        if (r.wobble > 0) {
          r.wobble = Math.max(0, r.wobble - dt * 4.5);
          m.rotation.z = Math.sin(r.wobble * 22) * 0.18 * r.wobble;
          const s = 1 + Math.sin(r.wobble * Math.PI) * 0.12;
          m.scale.set(s, 2 - s, s);
        } else if (m.rotation.z !== 0 || m.scale.x !== 1) {
          m.rotation.z = 0;
          m.scale.set(1, 1, 1);
        }
      }
    }

    this.sparks.update(dt, eye);
    for (const pp of this._placePops) {
      if (pp.life >= 1) continue;
      const u = (pp.life = Math.min(1, pp.life + dt / 0.25));
      if (u >= 1) { pp.ring.visible = pp.pulse.visible = false; continue; }
      // Expanding pastel landing ripple + squash-to-overshoot pop
      pp.ring.scale.setScalar(0.8 + u * 1.45);
      pp.ring.material.opacity = 0.82 * (1 - u);
      const sx = 1.18 - u * 0.16 + Math.sin(u * Math.PI) * 0.08;
      pp.pulse.scale.set(sx, 0.78 + u * 0.28 + Math.sin(u * Math.PI) * 0.1, sx);
      pp.pulse.material.opacity = 0.34 * (1 - u);
    }
  }
}
