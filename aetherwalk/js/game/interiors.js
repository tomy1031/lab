// js/game/interiors.js — Enterable 3D Building Interiors (PC 3D & Meta Quest VR).
// Adds glowing front-door portals to Adventurers' Guilds, Shops, Blacksmith Forges & Inns across Yura Island.
// Stepping through a door transitions smoothly into a richly furnished, warm-lit 3D interior room with
// solid floor/wall bounds, animated 3D interior NPCs (with Gemini Live voices), fireplace/forge flames,
// interactive stations (Guild / Shop / Forge / Inn Bed Rest), and a glowing Exit Door back to town!
import * as THREE from 'three';
import { heightAt, emit, fx, toast } from './util.js';
import { isEn, t } from '../core/i18n.js';

const DEG = Math.PI / 180;
const ROOM_X = 520;
const ROOM_Y = 260;
const ROOM_Z = 520;

export const ENTERABLE_DOORS = [
  // ── ミドリノ町 (Greenfield Town — all 4 iconic RPG interiors!) ──
  {
    id: 'guild_meadow', type: 'guild', town: 'ミドリノ町', townEn: 'Greenfield Town',
    name: '冒険者ギルド', en: "Adventurers' Guild",
    x: -42.0, z: 482.2, exitYaw: 135,
    npcKey: 'doll_leon', npcName: 'レオン', npcEn: 'Leon', voiceId: 'v4_leon_idle_0',
    color: 0x5ceeff, badgeColor: '#5ceeff',
  },
  {
    id: 'shop_meadow', type: 'shop', town: 'ミドリノ町', townEn: 'Greenfield Town',
    name: '道具・武器屋', en: 'Item & Gear Shop',
    x: -14.2, z: 483.4, exitYaw: 235,
    npcKey: 'doll_marco', npcName: 'マルコ', npcEn: 'Marco', voiceId: 'v4_marco_idle_0',
    color: 0xffe394, badgeColor: '#ffe394',
  },
  {
    id: 'smithy_meadow', type: 'smithy', town: 'ミドリノ町', townEn: 'Greenfield Town',
    name: '鍛冶屋ガンド', en: "Gando's Blacksmith",
    x: -39.4, z: 468.2, exitYaw: 90,
    npcKey: 'doll_gando', npcName: 'ガンド爺', npcEn: 'Old Gando', voiceId: 'v4_gando_idle_0',
    color: 0xffa64d, badgeColor: '#ffb347',
  },
  {
    id: 'inn_meadow', type: 'inn', town: 'ミドリノ町', townEn: 'Greenfield Town',
    name: 'ミドリノ宿屋', en: 'Greenfield Inn',
    x: -30.0, z: 494.6, exitYaw: 180,
    npcKey: 'doll_hana', npcName: 'ハナ', npcEn: 'Hana', voiceId: 'v4_hana_idle_0',
    color: 0x8ef5b4, badgeColor: '#8ef5b4',
  },
  // ── キノハの町 (Leafwood Town) ──
  {
    id: 'guild_forest', type: 'guild', town: 'キノハの町', townEn: 'Leafwood Town',
    name: '森のギルド支部', en: 'Forest Guild Hall',
    x: -286.6, z: 31.2, exitYaw: 260,
    npcKey: 'doll_leon', npcName: 'レオン', npcEn: 'Leon', voiceId: 'v4_leon_idle_0',
    color: 0x5ceeff, badgeColor: '#5ceeff',
  },
  {
    id: 'inn_forest', type: 'inn', town: 'キノハの町', townEn: 'Leafwood Town',
    name: '木漏れ日の宿屋', en: 'Leafwood Inn',
    x: -302.0, z: 10.2, exitYaw: 5,
    npcKey: 'doll_hana', npcName: 'ハナ', npcEn: 'Hana', voiceId: 'v4_hana_idle_0',
    color: 0x8ef5b4, badgeColor: '#8ef5b4',
  },
  // ── アカネの宿場町 (Redrock Market Town) ──
  {
    id: 'guild_canyon', type: 'guild', town: 'アカネの宿場町', townEn: 'Redrock Market Town',
    name: '峡谷ギルド酒場', en: 'Canyon Guild Tavern',
    x: 318.8, z: 18.0, exitYaw: 95,
    npcKey: 'doll_leon', npcName: 'レオン', npcEn: 'Leon', voiceId: 'v4_leon_idle_0',
    color: 0x5ceeff, badgeColor: '#5ceeff',
  },
  {
    id: 'shop_canyon', type: 'shop', town: 'アカネの宿場町', townEn: 'Redrock Market Town',
    name: '赤岩の道具屋', en: 'Redrock Supply Shop',
    x: 336.4, z: 28.8, exitYaw: 225,
    npcKey: 'doll_marco', npcName: 'マルコ', npcEn: 'Marco', voiceId: 'v4_marco_idle_0',
    color: 0xffe394, badgeColor: '#ffe394',
  },
  // ── シロユキの砦町 (Snowcrest Bastion) ──
  {
    id: 'guild_peaks', type: 'guild', town: 'シロユキの砦町', townEn: 'Snowcrest Bastion',
    name: '雪峰の騎士団詰所', en: 'Snowcrest Bastion Hall',
    x: 20.0, z: -288.6, exitYaw: 180,
    npcKey: 'doll_leon', npcName: 'レオン', npcEn: 'Leon', voiceId: 'v4_leon_idle_0',
    color: 0x5ceeff, badgeColor: '#5ceeff',
  },
  // ── ミナト町 (Harbor Town) ──
  {
    id: 'inn_pier', type: 'inn', town: 'ミナト町', townEn: 'Harbor Town',
    name: '湖畔の旅籠', en: 'Harbor Tavern & Inn',
    x: -12.2, z: 168.5, exitYaw: 135,
    npcKey: 'doll_hana', npcName: 'ハナ', npcEn: 'Hana', voiceId: 'v4_hana_idle_0',
    color: 0x8ef5b4, badgeColor: '#8ef5b4',
  },
];

function makeDoorSign(ja, en, color = '#ffe394') {
  const cv = document.createElement('canvas');
  cv.width = 480; cv.height = 112;
  const g = cv.getContext('2d');
  g.shadowColor = 'rgba(6,14,30,.95)'; g.shadowBlur = 10;
  g.fillStyle = '#fff8e4';
  g.font = '800 36px "Shippori Mincho", "Noto Serif JP", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 2; i++) g.fillText(ja, 240, 46);
  g.fillStyle = color; g.fillRect(200, 74, 80, 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.35, 0.56, 1);
  return sp;
}

function box(w, h, d, color, opts = {}) {
  const mat = opts.basic
    ? new THREE.MeshBasicMaterial({ color, transparent: !!opts.transparent, opacity: opts.opacity ?? 1 })
    : new THREE.MeshLambertMaterial({ color, emissive: opts.emissive || 0x000000 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  return m;
}

function cyl(rt, rb, h, seg, color, opts = {}) {
  const mat = opts.basic
    ? new THREE.MeshBasicMaterial({ color, transparent: !!opts.transparent, opacity: opts.opacity ?? 1 })
    : new THREE.MeshLambertMaterial({ color, emissive: opts.emissive || 0x000000 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  return m;
}

export function createInteriors(ctx, G) {
  const portalGroup = new THREE.Group();
  portalGroup.name = 'game:interior-portals';
  if (ctx.scene) ctx.scene.add(portalGroup);

  const roomGroup = new THREE.Group();
  roomGroup.name = 'game:interior-room';
  roomGroup.visible = false;
  if (ctx.scene) ctx.scene.add(roomGroup);

  // Build glowing front-door portal markers outside every enterable town building
  const portalMeshes = [];
  for (const d of ENTERABLE_DOORS) {
    const gy = heightAt(ctx, d.x, d.z);
    const holder = new THREE.Group();
    holder.position.set(d.x, gy, d.z);

    // Glowing threshold welcome ring on ground
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.92, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: d.color, transparent: true, opacity: 0.65,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      })
    );
    ring.position.y = 0.08;
    holder.add(ring);

    // Subtle rising golden doorway shimmer pillar
    const aura = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.72, 2.0, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: d.color, transparent: true, opacity: 0.14,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      })
    );
    aura.position.y = 1.05;
    holder.add(aura);

    // Crisp floating door sign
    const sign = makeDoorSign(d.name, `ENTER ${d.en.toUpperCase()}`, d.badgeColor);
    sign.position.set(0, 2.55, 0);
    holder.add(sign);

    portalGroup.add(holder);
    portalMeshes.push({ def: d, holder, ring, aura, sign, gy });
  }

  let activeDoor = null;
  let returnPos = null; // { x, z, yaw }
  let bounds = null;    // { minX, maxX, minZ, maxZ, floorY }
  let stations = [];    // [{ id, x, z, r, label, enLabel, action }]
  let roomActors = [];  // animated NPC instances inside the room
  let flickerLights = [];
  let flames = [];
  let nearAction = null;
  let animT = 0;
  let vrCool = 0;
  let savedFog = null;

  function clearRoom() {
    while (roomGroup.children.length) roomGroup.remove(roomGroup.children[0]);
    roomActors = [];
    flickerLights = [];
    flames = [];
    stations = [];
  }

  function addLantern(x, y, z, color = 0xffcf7a, intensity = 2.6, dist = 14) {
    // Hanging brass chain + glowing glass lantern
    roomGroup.add(cyl(0.02, 0.02, 0.6, 6, 0x3a3228, { pos: [x, y + 0.45, z] }));
    roomGroup.add(box(0.28, 0.34, 0.28, color, { pos: [x, y, z], basic: true }));
    roomGroup.add(box(0.34, 0.06, 0.34, 0x4b3b28, { pos: [x, y + 0.19, z] }));
    roomGroup.add(box(0.34, 0.06, 0.34, 0x4b3b28, { pos: [x, y - 0.19, z] }));
    const lt = new THREE.PointLight(color, intensity, dist, 1.5);
    lt.position.set(x, y - 0.25, z);
    roomGroup.add(lt);
    flickerLights.push({ light: lt, base: intensity, phase: Math.random() * 6.28 });
  }

  function addFireplace(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    // Stone chimney & mantle
    g.add(box(2.1, 1.5, 0.9, 0x5c5852, { pos: [0, 0.75, 0] }));
    g.add(box(1.5, 2.8, 0.75, 0x54504a, { pos: [0, 2.85, -0.05] }));
    g.add(box(2.35, 0.16, 1.02, 0x6b4728, { pos: [0, 1.54, 0.04] }));
    // Dark firebox
    g.add(box(1.25, 0.92, 0.6, 0x1c1412, { pos: [0, 0.48, 0.2] }));
    // Glowing logs
    g.add(cyl(0.09, 0.1, 0.85, 6, 0x3b2214, { pos: [0, 0.18, 0.25] }));
    // Animated flickering flame cones
    const f1 = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.78, 7),
      new THREE.MeshBasicMaterial({ color: 0xff6b1a })
    );
    f1.position.set(0, 0.48, 0.26);
    const f2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.56, 7),
      new THREE.MeshBasicMaterial({ color: 0xffe066 })
    );
    f2.position.set(0.05, 0.44, 0.30);
    g.add(f1, f2);
    flames.push(f1, f2);

    const lt = new THREE.PointLight(0xff7e30, 3.0, 12, 1.6);
    lt.position.set(0, 0.85, 0.75);
    g.add(lt);
    flickerLights.push({ light: lt, base: 3.0, phase: 1.3, fire: true });
    roomGroup.add(g);
  }

  function addTableWithBenches(x, y, z) {
    // Oak banquet table
    roomGroup.add(box(2.3, 0.12, 1.15, 0x7a502d, { pos: [x, y + 0.78, z] }));
    for (const lx of [-0.95, 0.95]) {
      for (const lz of [-0.45, 0.45]) {
        roomGroup.add(box(0.11, 0.76, 0.11, 0x5c3a1e, { pos: [x + lx, y + 0.38, z + lz] }));
      }
    }
    // Two wooden benches
    roomGroup.add(box(2.0, 0.09, 0.36, 0x6b4425, { pos: [x, y + 0.44, z - 0.85] }));
    roomGroup.add(box(2.0, 0.09, 0.36, 0x6b4425, { pos: [x, y + 0.44, z + 0.85] }));
    // Mugs / bread on table
    roomGroup.add(cyl(0.08, 0.09, 0.18, 8, 0xd8a852, { pos: [x - 0.5, y + 0.93, z - 0.15] }));
    roomGroup.add(cyl(0.08, 0.09, 0.18, 8, 0xc76c38, { pos: [x + 0.45, y + 0.93, z + 0.18] }));
  }

  function addBookshelf(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.add(box(1.9, 2.3, 0.48, 0x5e3b1f, { pos: [0, 1.15, 0] }));
    const bookColors = [0xc94242, 0x3b78b8, 0x3d8c5a, 0xd6a43e, 0x7b4c9e];
    for (let row = 0; row < 3; row++) {
      const sy = 0.45 + row * 0.62;
      g.add(box(1.72, 0.06, 0.42, 0x7a4f2c, { pos: [0, sy, 0.04] }));
      for (let b = 0; b < 7; b++) {
        const c = bookColors[(row * 3 + b) % bookColors.length];
        g.add(box(0.18, 0.38 + (b % 2) * 0.06, 0.28, c, { pos: [-0.66 + b * 0.22, sy + 0.22, 0.06] }));
      }
    }
    roomGroup.add(g);
  }

  function spawnInteriorNpc(door, x, y, z, yawDeg = 180) {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = -(yawDeg * DEG);
    roomGroup.add(holder);

    const pf = ctx.world?.polyfork;
    const spawnNow = () => pf?.spawnAnimated?.(door.npcKey, { clip: 'Idle', scale: 1.04 }) || null;
    const entry = { holder, inst: null };
    const inst = spawnNow();
    if (inst) {
      entry.inst = inst;
      holder.add(inst.root);
    } else if (pf?.whenLoaded) {
      pf.whenLoaded(door.npcKey, () => {
        if (!activeDoor || activeDoor.id !== door.id) return;
        const i2 = spawnNow();
        if (i2) { holder.add(i2.root); entry.inst = i2; }
      });
    }
    roomActors.push(entry);
  }

  function buildInteriorRoom(door) {
    clearRoom();
    const W = 12.0, D = 10.4, H = 4.4;
    const x0 = ROOM_X, y0 = ROOM_Y, z0 = ROOM_Z;

    // Color theme per building type
    const themes = {
      guild:  { floor: 0x6b492b, wall: 0x8f7556, trim: 0x4a2f19, rug: 0x1e4d6b, rugEdge: 0xd9b35b },
      shop:   { floor: 0x785231, wall: 0x9c8260, trim: 0x54361d, rug: 0x8c2934, rugEdge: 0xebd07f },
      smithy: { floor: 0x524d47, wall: 0x69625a, trim: 0x3b3530, rug: 0x6e3a20, rugEdge: 0xffa64d },
      inn:    { floor: 0x734d2c, wall: 0xa18864, trim: 0x52341b, rug: 0x2c6b4d, rugEdge: 0xe6c87a },
    };
    const th = themes[door.type] || themes.guild;

    // Warm interior hemisphere + ambient light (cozy & clearly lit)
    const amb = new THREE.HemisphereLight(0xffecd0, 0x6b5036, 1.18);
    amb.position.set(x0, y0 + H, z0);
    roomGroup.add(amb);

    // ── Floor, Ceiling & 4 Solid Walls ──
    roomGroup.add(box(W + 0.4, 0.3, D + 0.4, th.floor, { pos: [x0, y0 - 0.15, z0] }));
    roomGroup.add(box(W + 0.4, 0.3, D + 0.4, th.trim, { pos: [x0, y0 + H + 0.15, z0] }));
    // North, South, West, East walls
    roomGroup.add(box(W + 0.4, H, 0.3, th.wall, { pos: [x0, y0 + H / 2, z0 - D / 2] }));
    roomGroup.add(box(W + 0.4, H, 0.3, th.wall, { pos: [x0, y0 + H / 2, z0 + D / 2] }));
    roomGroup.add(box(0.3, H, D + 0.4, th.wall, { pos: [x0 - W / 2, y0 + H / 2, z0] }));
    roomGroup.add(box(0.3, H, D + 0.4, th.wall, { pos: [x0 + W / 2, y0 + H / 2, z0] }));
    // Timber baseboard wainscot & ceiling rafters for rich depth
    roomGroup.add(box(W, 0.95, 0.36, th.trim, { pos: [x0, y0 + 0.48, z0 - D / 2 + 0.04] }));
    roomGroup.add(box(W, 0.95, 0.36, th.trim, { pos: [x0, y0 + 0.48, z0 + D / 2 - 0.04] }));
    roomGroup.add(box(0.36, 0.95, D, th.trim, { pos: [x0 - W / 2 + 0.04, y0 + 0.48, z0] }));
    roomGroup.add(box(0.36, 0.95, D, th.trim, { pos: [x0 + W / 2 - 0.04, y0 + 0.48, z0] }));
    for (let bz = -3.6; bz <= 3.6; bz += 2.4) {
      roomGroup.add(box(W, 0.24, 0.24, th.trim, { pos: [x0, y0 + H - 0.16, z0 + bz] }));
    }
    // Corner wooden pillars
    for (const px of [-W / 2 + 0.25, W / 2 - 0.25]) {
      for (const pz of [-D / 2 + 0.25, D / 2 - 0.25]) {
        roomGroup.add(box(0.34, H, 0.34, th.trim, { pos: [x0 + px, y0 + H / 2, z0 + pz] }));
      }
    }

    // Center decorative rug
    roomGroup.add(box(4.6, 0.03, 5.2, th.rugEdge, { pos: [x0, y0 + 0.015, z0 + 0.3] }));
    roomGroup.add(box(4.2, 0.04, 4.8, th.rug, { pos: [x0, y0 + 0.02, z0 + 0.3] }));

    // Warm sunlit / moonlit framed windows on East & West walls
    const isNight = (ctx.world?.time ?? 10) < 6 || (ctx.world?.time ?? 10) > 19;
    const winCol = isNight ? 0x4e7ab8 : 0xffecc2;
    for (const side of [-1, 1]) {
      const wx = x0 + side * (W / 2 - 0.18);
      roomGroup.add(box(0.08, 1.4, 1.5, winCol, { pos: [wx, y0 + 2.35, z0 - 1.2], basic: true }));
      roomGroup.add(box(0.14, 1.54, 0.12, th.trim, { pos: [wx, y0 + 2.35, z0 - 1.95] }));
      roomGroup.add(box(0.14, 1.54, 0.12, th.trim, { pos: [wx, y0 + 2.35, z0 - 0.45] }));
      roomGroup.add(box(0.14, 0.12, 1.62, th.trim, { pos: [wx, y0 + 3.08, z0 - 1.2] }));
      roomGroup.add(box(0.14, 0.12, 1.62, th.trim, { pos: [wx, y0 + 1.62, z0 - 1.2] }));
      roomGroup.add(box(0.12, 1.4, 0.08, th.trim, { pos: [wx, y0 + 2.35, z0 - 1.2] }));
    }

    // ── Glowing Exit Door on South Wall (z = z0 + D/2) ──
    const dz = z0 + D / 2 - 0.18;
    roomGroup.add(box(1.9, 2.65, 0.24, 0x422814, { pos: [x0, y0 + 1.32, dz] }));
    roomGroup.add(box(1.52, 2.42, 0.28, 0x6b4120, { pos: [x0, y0 + 1.21, dz - 0.02] }));
    roomGroup.add(box(0.1, 0.18, 0.34, 0xf2cd6d, { pos: [x0 + 0.48, y0 + 1.12, dz - 0.04], basic: true }));
    const exitMat = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.82, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x5ceeff, transparent: true, opacity: 0.65,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      })
    );
    exitMat.position.set(x0, y0 + 0.05, dz - 0.85);
    roomGroup.add(exitMat);
    const exitSign = makeDoorSign(`${door.town}へ出る`, `EXIT TO ${door.townEn.toUpperCase()}`, '#5ceeff');
    exitSign.position.set(x0, y0 + 2.95, dz - 0.25);
    roomGroup.add(exitSign);

    stations.push({
      id: 'exit',
      x: x0, z: dz - 0.8, r: 2.35,
      label: `${door.town}へ出る`,
      enLabel: `Exit to ${door.townEn}`,
      action: () => exit(),
    });

    // Hanging overhead lanterns
    addLantern(x0 - 2.6, y0 + 3.45, z0 - 1.2, 0xffd584, 2.4, 14);
    addLantern(x0 + 2.6, y0 + 3.45, z0 - 1.2, 0xffd584, 2.4, 14);
    addLantern(x0, y0 + 3.55, z0 + 2.2, 0xffe1a0, 1.9, 13);

    // ── Reception / Service Counter (North side) + Interior NPC ──
    const counterZ = z0 - 2.45;
    if (door.type !== 'smithy') {
      roomGroup.add(box(4.6, 1.02, 0.85, 0x6b4322, { pos: [x0, y0 + 0.51, counterZ] }));
      roomGroup.add(box(4.85, 0.12, 1.02, 0x8c5a30, { pos: [x0, y0 + 1.06, counterZ] }));
      spawnInteriorNpc(door, x0, y0, counterZ - 1.0, 180);
    }

    // ── Theme-specific 3D Furnishings & Interactive Stations ──
    if (door.type === 'guild') {
      // Quest Bounty Board on North wall behind Leon!
      roomGroup.add(box(3.4, 1.75, 0.14, 0x5c381a, { pos: [x0, y0 + 2.45, z0 - D / 2 + 0.22] }));
      roomGroup.add(box(3.12, 1.48, 0.16, 0x8f663c, { pos: [x0, y0 + 2.45, z0 - D / 2 + 0.24] }));
      const flyerCols = [0xfff2cc, 0xffe0b2, 0xd8f8ff, 0xffd6d6, 0xfff5d6, 0xe4ffd8];
      for (let i = 0; i < 6; i++) {
        const fxOff = -1.05 + (i % 3) * 1.05;
        const fyOff = i < 3 ? 0.34 : -0.32;
        roomGroup.add(box(0.58, 0.52, 0.18, flyerCols[i], { pos: [x0 + fxOff, y0 + 2.45 + fyOff, z0 - D / 2 + 0.25] }));
      }
      // Guild crest banner + fireplace + banquet tables + barrels
      addFireplace(x0 - W / 2 + 0.65, y0, z0 + 1.4, Math.PI / 2);
      addTableWithBenches(x0 + 3.1, y0, z0 + 0.9);
      addBookshelf(x0 + W / 2 - 0.5, y0, z0 - 2.6, -Math.PI / 2);
      for (const [bx, bz] of [[-4.7, -3.7], [-3.8, -4.1], [4.7, 3.6]]) {
        roomGroup.add(cyl(0.36, 0.34, 0.88, 10, 0x6e4726, { pos: [x0 + bx, y0 + 0.44, z0 + bz] }));
      }
      stations.push({
        id: 'guild_counter',
        x: x0, z: counterZ + 1.0, r: 2.9,
        label: `⚔ ${door.npcName}に話す・ギルド受付`,
        enLabel: `⚔ Talk to ${door.npcEn} · Guild Desk`,
        action: () => openService(door, 'guild'),
      });
    } else if (door.type === 'shop') {
      // Potion & Supply Display Shelves (West & East walls)
      for (const side of [-1, 1]) {
        const sx = x0 + side * (W / 2 - 0.62);
        roomGroup.add(box(0.65, 2.2, 3.4, 0x6b4322, { pos: [sx, y0 + 1.1, z0 + 1.2] }));
        const pots = [0xff4757, 0x5ceeff, 0xffd32a, 0x2ed573, 0xff6b81, 0x70a1ff];
        for (let r = 0; r < 2; r++) {
          for (let k = 0; k < 6; k++) {
            roomGroup.add(cyl(0.09, 0.12, 0.28, 8, pots[(r + k) % pots.length], {
              pos: [sx - side * 0.14, y0 + 0.85 + r * 0.72, z0 - 0.1 + k * 0.52],
              basic: true,
            }));
          }
        }
      }
      // Wall Weapon & Shield Display behind Marco
      for (let i = -1; i <= 1; i++) {
        roomGroup.add(box(0.09, 1.25, 0.06, 0xc8e7ff, { pos: [x0 + i * 1.15, y0 + 2.45, z0 - D / 2 + 0.26] }));
        roomGroup.add(box(0.38, 0.08, 0.08, 0xe8c468, { pos: [x0 + i * 1.15, y0 + 1.98, z0 - D / 2 + 0.26] }));
      }
      // Supply crates & fruit basket
      roomGroup.add(box(0.85, 0.75, 0.85, 0x875c32, { pos: [x0 - 3.6, y0 + 0.38, z0 - 3.5] }));
      roomGroup.add(box(0.75, 0.65, 0.75, 0x9c6d3b, { pos: [x0 + 3.6, y0 + 0.33, z0 - 3.5] }));
      stations.push({
        id: 'shop_counter',
        x: x0, z: counterZ + 1.0, r: 2.9,
        label: `🛒 ${door.npcName}のお店で買い物`,
        enLabel: `🛒 Shop with ${door.npcEn}`,
        action: () => openService(door, 'shop'),
      });
    } else if (door.type === 'smithy') {
      // Roaring Blacksmith Furnace on North Wall
      addFireplace(x0, y0, z0 - D / 2 + 0.65, 0);
      // Heavy Iron Anvil right in center + Quenching Barrel
      roomGroup.add(box(0.7, 0.55, 0.55, 0x5c3c22, { pos: [x0 - 0.5, y0 + 0.28, z0 - 1.1] }));
      roomGroup.add(box(1.15, 0.32, 0.44, 0x3b3f47, { pos: [x0 - 0.5, y0 + 0.72, z0 - 1.1] }));
      roomGroup.add(cyl(0.42, 0.4, 0.85, 10, 0x4f3520, { pos: [x0 + 1.35, y0 + 0.42, z0 - 1.2] }));
      roomGroup.add(cyl(0.36, 0.36, 0.04, 10, 0x3aa0d8, { pos: [x0 + 1.35, y0 + 0.82, z0 - 1.2], basic: true }));
      // Glowing blades & ingots on side workbench
      roomGroup.add(box(1.0, 0.85, 2.8, 0x614228, { pos: [x0 + 4.2, y0 + 0.42, z0 + 0.6] }));
      roomGroup.add(box(0.14, 0.1, 1.1, 0xff9e44, { pos: [x0 + 4.1, y0 + 0.92, z0 + 0.2], basic: true }));
      roomGroup.add(box(0.35, 0.14, 0.22, 0xd8dce6, { pos: [x0 + 4.1, y0 + 0.92, z0 + 1.2] }));
      spawnInteriorNpc(door, x0 - 1.8, y0, z0 - 1.4, 145);
      stations.push({
        id: 'smithy_anvil',
        x: x0 - 0.6, z: z0 - 0.8, r: 3.1,
        label: `⚒ ${door.npcName}に装備を鍛えてもらう`,
        enLabel: `⚒ Upgrade Gear with ${door.npcEn}`,
        action: () => openService(door, 'smith'),
      });
    } else if (door.type === 'inn') {
      // Cozy Fireplace + Dining Table + Bookshelf + Two Warm Beds!
      addFireplace(x0 - W / 2 + 0.65, y0, z0 + 1.1, Math.PI / 2);
      addTableWithBenches(x0 - 2.8, y0, z0 + 1.1);
      addBookshelf(x0 - 3.6, y0, z0 - D / 2 + 0.45, 0);
      // Two cozy beds on East side
      for (let i = 0; i < 2; i++) {
        const bx = x0 + 3.55, bz = z0 - 0.3 + i * 2.45;
        roomGroup.add(box(2.15, 0.42, 1.35, 0x6b4322, { pos: [bx, y0 + 0.21, bz] })); // bed frame
        roomGroup.add(box(1.96, 0.22, 1.22, 0xf2ece0, { pos: [bx, y0 + 0.48, bz] })); // mattress
        roomGroup.add(box(1.38, 0.26, 1.24, i === 0 ? 0x9c3240 : 0x2c6e78, { pos: [bx - 0.28, y0 + 0.52, bz] })); // blanket
        roomGroup.add(box(0.42, 0.18, 0.86, 0xfffaf0, { pos: [bx + 0.68, y0 + 0.64, bz] })); // pillow
        roomGroup.add(box(0.14, 1.05, 1.38, 0x523117, { pos: [bx + 1.05, y0 + 0.52, bz] })); // headboard
      }
      stations.push({
        id: 'inn_counter',
        x: x0, z: counterZ + 1.0, r: 2.9,
        label: `♥ ${door.npcName}に話す・宿で休む（全回復）`,
        enLabel: `♥ Talk to ${door.npcEn} · Rest & Full Heal`,
        action: () => restAtInn(door),
      });
      stations.push({
        id: 'inn_bed',
        x: x0 + 2.4, z: z0 + 0.9, r: 2.6,
        label: '🛏 ベッドで休む（HP・MP・スタミナ全回復）',
        enLabel: '🛏 Rest in Bed (Full HP / MP / Stamina)',
        action: () => restAtInn(door),
      });
    }

    bounds = {
      minX: x0 - W / 2 + 0.65,
      maxX: x0 + W / 2 - 0.65,
      minZ: z0 - D / 2 + 0.65,
      maxZ: z0 + D / 2 - 0.65,
      floorY: y0,
    };
  }

  function playInteriorGreeting(door) {
    if (!door.voiceId) return;
    ctx.audio?.resume?.();
    if (ctx.settings?.get?.('voiceOver') === false) return;
    ctx.audio?.voices?.play?.(door.voiceId, '');
  }

  function openService(door, page) {
    playInteriorGreeting(door);
    emit(ctx, 'npc:menu', { page, id: door.id });
  }

  function restAtInn(door) {
    playInteriorGreeting(door);
    if (G.vitals) {
      G.vitals.heal('full');
      G.vitals.addMp('full');
      G.vitals.addStamina(50);
    }
    fx(ctx, 'heal', new THREE.Vector3(ctx.player?.pos?.x || ROOM_X, ROOM_Y + 1.2, ctx.player?.pos?.z || ROOM_Z), { count: 28, color: 0x8ef5b4, speed: 2.2 });
    toast(ctx,
      t(ctx, `${door.name}でぐっすり休んだ！HP・MP・スタミナ全回復！`, `Rested at ${door.en} — HP, MP & Stamina Fully Restored!`),
      t(ctx, 'さあ、また冒険に出かけよう！', 'Refreshed and ready for adventure!'),
      'item', 3200, 'innRest');
  }

  function enter(doorOrId) {
    const door = typeof doorOrId === 'string' ? ENTERABLE_DOORS.find((d) => d.id === doorOrId) : doorOrId;
    if (!door) return false;
    if (G.prologue?.active || G.memories?.active) return false;

    // Safely park horse outside if mounted & close any open outdoor talk box
    if (ctx.player?.riding && ctx.player?.horse?.dismount) {
      try { ctx.player.horse.dismount(); } catch {}
    }
    emit(ctx, 'npc:end', { id: '', finished: false });

    const pl = ctx.player;
    returnPos = {
      x: door.x,
      z: door.z,
      yaw: door.exitYaw ?? 180,
    };

    activeDoor = door;
    buildInteriorRoom(door);
    roomGroup.visible = true;

    // Disable outdoor distance fog inside cozy rooms so walls & lanterns look crisp
    if (ctx.scene?.fog) {
      savedFog = ctx.scene.fog;
      ctx.scene.fog = null;
    }

    // Teleport smoothly just inside the South Exit Door, facing North into the room!
    if (pl?.teleport) {
      pl.teleport(ROOM_X, ROOM_Z + 3.2, 0, ROOM_Y);
    }
    if (!ctx.flags?.xr && ctx.input?.virtual?.setLook) {
      ctx.input.virtual.setLook(0, -4);
    }

    emit(ctx, 'interior:enter', { id: door.id, type: door.type, name: door.name, en: door.en });
    toast(ctx,
      t(ctx, `${door.name}`, `${door.en}`),
      t(ctx, 'Eキーでカウンター・設備を使う / 後ろの扉で外へ出る', 'Press E at counter or exit door behind you'),
      'info', 2800, 'interior');
    playInteriorGreeting(door);
    return true;
  }

  function exit() {
    if (!activeDoor) return false;
    const prev = activeDoor;
    const back = returnPos || { x: prev.x, z: prev.z, yaw: prev.exitYaw ?? 180 };
    activeDoor = null;
    bounds = null;
    nearAction = null;
    roomGroup.visible = false;
    clearRoom();

    if (savedFog && ctx.scene) {
      ctx.scene.fog = savedFog;
      savedFog = null;
    }

    if (ctx.player?.teleport) {
      ctx.player.teleport(back.x, back.z, back.yaw);
    }
    if (!ctx.flags?.xr && ctx.input?.virtual?.setLook) {
      ctx.input.virtual.setLook(back.yaw, 0);
    }

    emit(ctx, 'interior:exit', { id: prev.id, town: prev.town });
    toast(ctx,
      t(ctx, `🌿 ${prev.town} へ出た`, `🌿 Stepped out into ${prev.townEn}`),
      '', 'info', 2000, 'interior');
    return true;
  }

  function interact() {
    if (!nearAction) return false;
    if (nearAction.kind === 'enter') return enter(nearAction.door);
    if (nearAction.kind === 'exit') return exit();
    if (nearAction.kind === 'station' && nearAction.station?.action) {
      nearAction.station.action();
      return true;
    }
    return false;
  }

  function update(dt) {
    if (dt <= 0) return;
    animT += dt;
    if (vrCool > 0) vrCool -= dt;

    const pl = ctx.player?.pos;
    if (!pl) { nearAction = null; return; }

    if (activeDoor) {
      // Animate interior NPCs, flickering hearth flames & lantern warmth
      for (const a of roomActors) a.inst?.update?.(dt);
      for (const fl of flames) {
        fl.scale.y = 0.85 + Math.sin(animT * 11 + fl.position.x * 9) * 0.22;
        fl.scale.x = 0.92 + Math.cos(animT * 8.5) * 0.1;
      }
      for (const l of flickerLights) {
        l.light.intensity = l.base + Math.sin(animT * (l.fire ? 9.5 : 3.2) + l.phase) * (l.fire ? 0.35 : 0.12);
      }

      // Find nearest interactive station or exit door
      let best = null, bd = Infinity;
      for (const st of stations) {
        const d = Math.hypot(pl.x - st.x, pl.z - st.z);
        if (d <= st.r && d < bd) {
          bd = d;
          best = st.id === 'exit'
            ? { kind: 'exit', station: st, label: st.label, enLabel: st.enLabel }
            : { kind: 'station', station: st, label: st.label, enLabel: st.enLabel };
        }
      }
      nearAction = best;
    } else {
      // Gently pulse nearby exterior door portals (and cull distant signs for performance)
      let best = null, bd = 3.5;
      for (const p of portalMeshes) {
        const d = Math.hypot(pl.x - p.def.x, pl.z - p.def.z);
        p.holder.visible = d < 65 && !G.prologue?.active;
        if (!p.holder.visible) continue;
        p.ring.rotation.z = animT * 0.5;
        const nk = Math.max(0, Math.min(1, (13 - d) / 6));     // 近づいたときだけ、名前と入口の光を出す
        p.sign.visible = nk > 0.02 && d > 1.2; p.sign.material.opacity = nk;
        p.ring.material.opacity = 0.12 + 0.42 * nk; p.aura.material.opacity = (0.09 + Math.sin(animT * 2.4 + p.def.x) * 0.03) * nk;
        if (d < bd) {
          bd = d;
          best = {
            kind: 'enter',
            door: p.def,
            label: `${p.def.name}に入る`,
            enLabel: `Enter ${p.def.en}`,
          };
        }
      }
      nearAction = best;
    }

    // Meta Quest VR trigger / A button interaction when near a door or interior station
    if (ctx.flags?.xr && nearAction && vrCool <= 0 && !ctx.ui?.menuOpen && !G.npcs?.talking) {
      if (ctx.input?.justPressed?.('a') || (activeDoor && ctx.input?.justPressed?.('triggerR'))) {
        vrCool = 0.45;
        interact();
      }
    }
  }

  return {
    doors: ENTERABLE_DOORS,
    get active() { return !!activeDoor; },
    get current() { return activeDoor; },
    get bounds() { return bounds; },
    get nearAction() { return nearAction; },
    enter,
    exit,
    interact,
    update,
  };
}
