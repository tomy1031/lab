// js/world/settlements.js — Five Bustling RPG Towns with Adventurers' Guilds, Shops, Inns, Signboards & Tall Steeds.
// Towns (all guaranteed enemy-free safe zones in safezones.js!):
//   1. ミドリノ町 (Greenfield Town — South Capital)      around (-30, 470), r = 62
//   2. キノハの町 (Leafwood Town — West Forest)          around (-300, 30), r = 52
//   3. アカネの宿場町 (Redrock Market Town — East Canyon) around (330, 20),  r = 54
//   4. シロユキの砦町 (Snowcrest Bastion — North Peaks)   around (20, -300), r = 48
//   5. ミナト町 (Harbor Town — Lake Pier)                around (0, 150),   r = 46
import * as THREE from 'three';

const DEG = Math.PI / 180;
const TOWN_VIEW_R = 215;
const WILD_VIEW_R = 76;

export const TOWNS = [
  {
    id: 'town_meadow', name: 'ミドリノ町', en: 'GREENFIELD TOWN', x: -30, z: 470, r: 62,
    signs: [
      { x: -46.0, z: 486.0, yOff: 6.4, title: '⚔ 冒険者ギルド', sub: "ADVENTURERS' GUILD", color: '#5ceeff' },
      { x: -16.5, z: 476.5, yOff: 4.3, title: '🛒 道具・武器屋', sub: 'ITEM & GEAR SHOP', color: '#ffe394' },
      { x: -43.5, z: 468.0, yOff: 5.2, title: '⚒ 鍛冶屋ガンド', sub: 'BLACKSMITH', color: '#ffb347' },
      { x: -30.0, z: 499.0, yOff: 5.5, title: '♥ 宿屋', sub: 'GREENFIELD INN', color: '#8ef5b4' },
    ],
    items: [
      // Adventurers' Guild Hall & Plaza (west-north)
      { key: 'tavern', x: -46.0, z: 486.0, yaw: 42, scale: 1.08, colR: 4.2 },
      { key: 'watchtower', x: -58.0, z: 494.0, yaw: 120, scale: 1.05, colR: 2.3 },
      { key: 'watchtower', x: -6.0, z: 496.0, yaw: 230, scale: 1.05, colR: 2.3 },
      // Blacksmith & Windmill District (west-south)
      { key: 'smithy', x: -43.5, z: 468.0, yaw: 92, scale: 1.08, colR: 2.8 },
      { key: 'windmill', x: -62.0, z: 454.0, yaw: 115, scale: 1.12, colR: 3.3 },
      { key: 'windmill', x: -64.0, z: 476.0, yaw: 85, scale: 0.98, colR: 3.0 },
      // Inn & Residential Row (north & south)
      { key: 'cottage', x: -30.0, z: 499.0, yaw: 180, scale: 1.0, colR: 3.2 },
      { key: 'cottage', x: -10.5, z: 486.0, yaw: 235, scale: 0.96, colR: 3.1 },
      { key: 'cottage', x: -49.0, z: 444.0, yaw: 35, scale: 0.96, colR: 3.1 },
      { key: 'thatched_cottage', x: -11.0, z: 452.0, yaw: 312, scale: 1.04, colR: 2.9 },
      { key: 'thatched_cottage', x: -29.0, z: 442.0, yaw: 10, scale: 1.0, colR: 2.9 },
      { key: 'thatched_cottage', x: 2.0, z: 468.0, yaw: 265, scale: 0.98, colR: 2.9 },
      { key: 'chapel', x: -56.0, z: 464.0, yaw: 85, scale: 1.0, colR: 2.8 },
      // Bustling Market & Shop Street (east of town square)
      { key: 'market_stall', x: -16.5, z: 476.5, yaw: 255, scale: 1.08, colR: 1.4 },
      { key: 'market_stall', x: -17.0, z: 469.5, yaw: 268, scale: 1.05, colR: 1.4 },
      { key: 'market_stall', x: -36.5, z: 484.0, yaw: 22, scale: 1.05, colR: 1.4 },
      { key: 'market_stall', x: -25.0, z: 489.5, yaw: 170, scale: 1.02, colR: 1.4 },
      // Town Square Props (Fountain/Well, Carts, Benches, Street Lamps)
      { key: 'well', x: -30.5, z: 479.0, yaw: 15, scale: 1.15, colR: 1.2 },
      { key: 'ox_cart', x: -13.0, z: 462.0, yaw: 295, scale: 1.0, colR: 1.5 },
      { key: 'ox_cart', x: -40.0, z: 454.0, yaw: 60, scale: 0.95, colR: 1.5 },
      { key: 'bench', x: -24.5, z: 478.0, yaw: 215, scale: 1.0, colR: 0.7 },
      { key: 'bench', x: -36.5, z: 463.0, yaw: 35, scale: 1.0, colR: 0.7 },
      { key: 'bench', x: -34.0, z: 489.0, yaw: 175, scale: 1.0, colR: 0.7 },
      { key: 'lamp_post', x: -23.0, z: 472.5, yaw: 0, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -37.0, z: 475.5, yaw: 90, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -29.0, z: 458.0, yaw: 180, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -15.5, z: 482.0, yaw: 270, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -45.0, z: 478.0, yaw: 45, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -20.0, z: 492.0, yaw: 200, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -42.0, z: 456.0, yaw: 110, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -8.0, z: 472.0, yaw: 270, scale: 1.08, lamp: true },
    ],
  },
  {
    id: 'town_forest', name: 'キノハの町', en: 'LEAFWOOD TOWN', x: -300, z: 30, r: 52,
    signs: [
      { x: -317.0, z: 43.0, yOff: 5.5, title: '⚔ 森のギルド支部', sub: 'FOREST GUILD', color: '#5ceeff' },
      { x: -298.0, z: 45.0, yOff: 4.2, title: '🛒 森の道具屋', sub: 'FOREST SHOP', color: '#ffe394' },
    ],
    items: [
      { key: 'shrine_hall', x: -317.0, z: 43.0, yaw: 140, scale: 1.15, colR: 2.8 },
      { key: 'tavern', x: -282.0, z: 32.0, yaw: 260, scale: 0.98, colR: 3.9 },
      { key: 'smithy', x: -319.0, z: 24.0, yaw: 85, scale: 1.0, colR: 2.6 },
      { key: 'watchtower', x: -278.0, z: 52.0, yaw: 220, scale: 1.02, colR: 2.2 },
      { key: 'thatched_cottage', x: -284.0, z: 46.0, yaw: 215, scale: 1.04, colR: 2.9 },
      { key: 'thatched_cottage', x: -317.0, z: 12.0, yaw: 45, scale: 1.0, colR: 2.9 },
      { key: 'thatched_cottage', x: -286.0, z: 10.0, yaw: 325, scale: 1.0, colR: 2.9 },
      { key: 'cottage', x: -302.0, z: 6.0, yaw: 5, scale: 0.94, colR: 3.0 },
      { key: 'cottage', x: -328.0, z: 34.0, yaw: 95, scale: 0.92, colR: 3.0 },
      { key: 'market_stall', x: -298.0, z: 45.0, yaw: 180, scale: 1.05, colR: 1.3 },
      { key: 'market_stall', x: -306.0, z: 46.0, yaw: 165, scale: 1.02, colR: 1.3 },
      { key: 'well', x: -294.0, z: 34.0, yaw: 40, scale: 1.1, colR: 1.2 },
      { key: 'ox_cart', x: -289.0, z: 22.0, yaw: 300, scale: 0.96, colR: 1.5 },
      { key: 'bench', x: -306.0, z: 35.5, yaw: 120, scale: 1.0, colR: 0.7 },
      { key: 'bench', x: -292.0, z: 41.0, yaw: 210, scale: 1.0, colR: 0.7 },
      { key: 'lamp_post', x: -295.0, z: 24.0, yaw: 0, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -307.0, z: 39.0, yaw: 90, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -289.0, z: 38.0, yaw: 180, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -312.0, z: 20.0, yaw: 45, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -284.0, z: 22.0, yaw: 270, scale: 1.08, lamp: true },
    ],
  },
  {
    id: 'town_canyon', name: 'アカネの宿場町', en: 'REDROCK MARKET TOWN', x: 330, z: 20, r: 54,
    signs: [
      { x: 314.0, z: 36.0, yOff: 6.0, title: '⚔ 峡谷ギルド＆宿', sub: 'CANYON GUILD & INN', color: '#5ceeff' },
      { x: 334.0, z: 35.0, yOff: 4.3, title: '🛒 大市場', sub: 'REDROCK BAZAAR', color: '#ffe394' },
    ],
    items: [
      { key: 'tavern', x: 314.0, z: 36.0, yaw: 140, scale: 1.05, colR: 4.1 },
      { key: 'smithy', x: 312.0, z: 18.0, yaw: 90, scale: 1.05, colR: 2.7 },
      { key: 'watchtower', x: 346.0, z: 2.0, yaw: 315, scale: 1.05, colR: 2.3 },
      { key: 'watchtower', x: 306.0, z: 2.0, yaw: 45, scale: 1.02, colR: 2.3 },
      { key: 'cottage', x: 350.0, z: 30.0, yaw: 255, scale: 0.96, colR: 3.1 },
      { key: 'cottage', x: 316.0, z: 1.0, yaw: 25, scale: 0.94, colR: 3.1 },
      { key: 'cottage', x: 348.0, z: 44.0, yaw: 225, scale: 0.92, colR: 3.1 },
      { key: 'thatched_cottage', x: 331.0, z: -2.0, yaw: 0, scale: 1.0, colR: 2.9 },
      { key: 'windmill', x: 356.0, z: 14.0, yaw: 270, scale: 1.0, colR: 3.1 },
      // Grand Bazaar Stalls
      { key: 'market_stall', x: 334.0, z: 35.0, yaw: 195, scale: 1.08, colR: 1.4 },
      { key: 'market_stall', x: 326.0, z: 36.0, yaw: 175, scale: 1.05, colR: 1.4 },
      { key: 'market_stall', x: 320.0, z: 25.0, yaw: 110, scale: 1.05, colR: 1.4 },
      { key: 'market_stall', x: 342.0, z: 25.0, yaw: 265, scale: 1.05, colR: 1.4 },
      { key: 'ox_cart', x: 338.0, z: 9.0, yaw: 295, scale: 1.0, colR: 1.5 },
      { key: 'ox_cart', x: 322.0, z: 10.0, yaw: 40, scale: 0.96, colR: 1.5 },
      { key: 'well', x: 330.0, z: 20.0, yaw: 0, scale: 1.12, colR: 1.2 },
      { key: 'bench', x: 336.0, z: 26.0, yaw: 230, scale: 1.0, colR: 0.7 },
      { key: 'lamp_post', x: 323.0, z: 17.0, yaw: 0, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: 338.0, z: 22.0, yaw: 90, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: 330.0, z: 32.0, yaw: 180, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: 320.0, z: 31.0, yaw: 120, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: 343.0, z: 13.0, yaw: 260, scale: 1.08, lamp: true },
    ],
  },
  {
    id: 'town_peaks', name: 'シロユキの砦町', en: 'SNOWCREST BASTION', x: 20, z: -300, r: 48,
    signs: [
      { x: 4.5, z: -312.0, yOff: 5.8, title: '⚔ 北の騎士砦ギルド', sub: 'NORTHERN GUILD', color: '#5ceeff' },
      { x: 28.0, z: -292.0, yOff: 4.2, title: '🛒 雪山の武具店', sub: 'PEAKS ARMORY', color: '#ffe394' },
    ],
    items: [
      { key: 'chapel', x: 4.5, z: -312.0, yaw: 135, scale: 1.12, colR: 3.0 },
      { key: 'tavern', x: 36.0, z: -294.0, yaw: 255, scale: 0.96, colR: 3.9 },
      { key: 'smithy', x: 4.0, z: -292.0, yaw: 75, scale: 1.02, colR: 2.7 },
      { key: 'watchtower', x: 36.0, z: -314.0, yaw: 230, scale: 1.05, colR: 2.3 },
      { key: 'watchtower', x: 2.0, z: -278.0, yaw: 40, scale: 1.02, colR: 2.3 },
      { key: 'cottage', x: 18.0, z: -280.0, yaw: 180, scale: 0.95, colR: 3.1 },
      { key: 'cottage', x: 22.0, z: -320.0, yaw: 0, scale: 0.94, colR: 3.1 },
      { key: 'market_stall', x: 28.0, z: -292.0, yaw: 250, scale: 1.04, colR: 1.3 },
      { key: 'market_stall', x: 12.0, z: -286.0, yaw: 120, scale: 1.02, colR: 1.3 },
      { key: 'well', x: 20.0, z: -300.0, yaw: 0, scale: 1.1, colR: 1.2 },
      { key: 'bench', x: 13.0, z: -299.0, yaw: 90, scale: 1.0, colR: 0.7 },
      { key: 'lamp_post', x: 14.0, z: -306.0, yaw: 0, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: 28.0, z: -304.0, yaw: 90, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: 16.0, z: -290.0, yaw: 180, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: 28.0, z: -288.0, yaw: 270, scale: 1.08, lamp: true },
    ],
  },
  {
    id: 'town_pier', name: 'ミナト町', en: 'HARBOR TOWN', x: 0, z: 150, r: 46,
    signs: [
      { x: 14.5, z: 162.0, yOff: 4.3, title: '🛒 港の市場', sub: 'HARBOR MARKET', color: '#ffe394' },
    ],
    items: [
      { key: 'boathouse', x: -16.0, z: 148.0, yaw: 85, scale: 1.06, colR: 2.6 },
      { key: 'boathouse', x: 17.0, z: 148.0, yaw: 275, scale: 1.02, colR: 2.6 },
      { key: 'tavern', x: -16.0, z: 172.0, yaw: 135, scale: 0.96, colR: 3.9 },
      { key: 'cottage', x: 18.0, z: 172.0, yaw: 225, scale: 0.94, colR: 3.0 },
      { key: 'cottage', x: -24.0, z: 160.0, yaw: 95, scale: 0.92, colR: 3.0 },
      { key: 'watchtower', x: 24.0, z: 158.0, yaw: 260, scale: 1.0, colR: 2.2 },
      { key: 'market_stall', x: 14.5, z: 162.0, yaw: 240, scale: 1.05, colR: 1.3 },
      { key: 'market_stall', x: -11.0, z: 162.0, yaw: 120, scale: 1.02, colR: 1.3 },
      { key: 'boat', x: 11.0, z: 136.0, yaw: 315, scale: 1.08, water: true },
      { key: 'boat', x: -11.5, z: 137.0, yaw: 40, scale: 1.05, water: true },
      { key: 'well', x: 0.0, z: 166.0, yaw: 0, scale: 1.08, colR: 1.2 },
      { key: 'bench', x: 7.5, z: 155.0, yaw: 205, scale: 1.0, colR: 0.7 },
      { key: 'lamp_post', x: -6.5, z: 153.0, yaw: 0, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: 6.5, z: 153.0, yaw: 180, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: -9.0, z: 168.0, yaw: 90, scale: 1.08, lamp: true },
      { key: 'lamp_post', x: 9.0, z: 168.0, yaw: 270, scale: 1.08, lamp: true },
    ],
  },
];

// Tall, majestic rideable horses (scale 1.30!) stationed at every town + wildlife across the island
const WILDLIFE = [
  { id: 'horse_path', key: 'horse', x: -8.5, z: 516.0, yaw: 215, scale: 1.30, roam: 1.2, rideable: true },
  { id: 'horse_meadow', key: 'horse', x: -20.5, z: 459.5, yaw: 235, scale: 1.30, roam: 1.8, rideable: true },
  { id: 'horse_forest', key: 'horse', x: -286.0, z: 22.0, yaw: 140, scale: 1.30, roam: 1.6, rideable: true },
  { id: 'horse_canyon', key: 'horse', x: 340.5, z: 14.5, yaw: 280, scale: 1.30, roam: 1.8, rideable: true },
  { id: 'horse_peaks', key: 'horse', x: 26.0, z: -288.0, yaw: 180, scale: 1.30, roam: 1.5, rideable: true },
  { id: 'horse_pier', key: 'horse', x: 12.5, z: 166.0, yaw: 185, scale: 1.30, roam: 1.6, rideable: true },
  { id: 'deer_meadow1', key: 'deer', x: 26.0, z: 428.0, yaw: 40, scale: 0.95, roam: 7.5 },
  { id: 'deer_meadow2', key: 'deer', x: -82.0, z: 422.0, yaw: 160, scale: 0.92, roam: 8.0 },
  { id: 'fox_meadow', key: 'fox', x: -6.0, z: 498.0, yaw: 200, scale: 0.95, roam: 5.5 },
  { id: 'fox_forest', key: 'fox', x: -278.0, z: 26.0, yaw: 120, scale: 0.95, roam: 6.0 },
  { id: 'deer_forest', key: 'deer', x: -346.0, z: 54.0, yaw: 80, scale: 0.98, roam: 8.0 },
  { id: 'sacred_stag', key: 'stag', x: -508.0, z: 118.0, yaw: 135, scale: 1.15, roam: 6.0, sacred: true },
];

/** Create a crisp floating RPG signboard above Guild Halls, Shops, Inns & Forges. */
function makeSignSprite(title, sub, color = '#ffe394') {
  try {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 144;
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(10, 14, 22, 0.88)';
    g.beginPath();
    g.roundRect(10, 10, 492, 124, 16);
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = color;
    g.stroke();
    g.fillStyle = color;
    g.font = '700 44px "Noto Sans JP", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(title, 256, 56);
    g.fillStyle = '#dce6f2';
    g.font = '600 22px system-ui, sans-serif';
    g.fillText(sub, 256, 104);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(4.6, 1.3, 1);
    return sp;
  } catch {
    return null;
  }
}

export function createSettlements(env, polyfork) {
  const group = new THREE.Group();
  group.name = 'aw-settlements';
  const { hf, col, fx } = env;
  const townGroups = [];
  const animals = [];

  for (const t of TOWNS) {
    const tg = new THREE.Group();
    tg.name = t.id;
    tg.visible = false;
    group.add(tg);
    const entry = { def: t, group: tg, loaded: false, pending: [] };
    townGroups.push(entry);

    for (const item of t.items) {
      const y = item.water ? (env.world.lakeLevel - 0.15) : hf.heightAt(item.x, item.z);
      if (item.colR) {
        col.addCollider({ x: item.x, z: item.z, r: item.colR, y0: y - 1, y1: y + 6, kind: 'structure' });
      }
      if (item.lamp && fx && fx.glows) {
        fx.glows.add({ x: item.x, y: y + 2.55, z: item.z, size: 2.2, color: 0xffca74, mode: 1, intensity: 0.95, flicker: 0.12 });
      }
      entry.pending.push({ item, y });
    }
    // Floating landmark signboards for Guild / Shop / Inn / Blacksmith
    for (const s of t.signs || []) {
      const y = hf.heightAt(s.x, s.z);
      const sp = makeSignSprite(s.title, s.sub, s.color);
      if (sp) {
        sp.position.set(s.x, y + (s.yOff || 5.2), s.z);
        tg.add(sp);
      }
    }
  }

  function loadTown(entry) {
    if (entry.loaded) return;
    entry.loaded = true;
    for (const { item, y } of entry.pending) {
      polyfork.whenLoaded(item.key, () => {
        const mesh = polyfork.spawnStatic(item.key, { scale: item.scale || 1, sink: item.water ? 0 : 0.16 });
        if (!mesh) return;
        mesh.position.set(item.x, y, item.z);
        mesh.rotation.y = -(item.yaw || 0) * DEG;
        entry.group.add(mesh);
      });
    }
  }

  // Animated wildlife (tall horses, deer, foxes, Sacred Spectral Stag)
  for (let i = 0; i < WILDLIFE.length; i++) {
    const w = WILDLIFE[i];
    const y0 = hf.heightAt(w.x, w.z);
    const a = {
      def: w,
      idx: i,
      x: w.x, z: w.z, y: y0, yaw: w.yaw,
      homeX: w.x, homeZ: w.z,
      phase: i * 1.73,
      moving: false,
      loaded: false,
      rideable: !!w.rideable,
      mounted: false,
      callTarget: null,
      inst: null,
      group: new THREE.Group(),
    };
    a.group.name = `wild-${w.id}`;
    a.group.position.set(w.x, y0, w.z);
    a.group.rotation.y = -w.yaw * DEG;
    a.group.visible = false;
    group.add(a.group);
    animals.push(a);

    if (w.sacred && fx && fx.glows) {
      fx.glows.add({ x: w.x, y: y0 + 1.8, z: w.z, size: 3.5, color: 0x7fe9ff, intensity: 0.75, flicker: 0.2 });
    }
  }

  function loadAnimal(a) {
    if (a.loaded) return;
    a.loaded = true;
    const w = a.def;
    polyfork.whenLoaded(w.key, () => {
      const inst = w.sacred
        ? polyfork.spawnGhost(w.key, { color: 0x7fe9ff, opacity: 0.72, clip: 'Idle', scale: w.scale, timeOffset: a.idx * 0.4 })
        : polyfork.spawnAnimated(w.key, { clip: 'Idle', scale: w.scale, timeOffset: a.idx * 0.4 });
      if (!inst) return;
      a.inst = inst;
      a.group.add(inst.root);
    });
  }

  function update(view) {
    const { px, pz, dt } = view;
    for (const tg of townGroups) {
      const d = Math.hypot(tg.def.x - px, tg.def.z - pz);
      const vis = d < TOWN_VIEW_R;
      tg.group.visible = vis;
      if (vis && !tg.loaded) loadTown(tg);
    }
    for (const a of animals) {
      if (a.mounted) {
        if (!a.loaded) loadAnimal(a);
        a.group.visible = !!a.inst;
        continue;
      }
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d < WILD_VIEW_R && !a.loaded) loadAnimal(a);
      const vis = (d < WILD_VIEW_R || !!a.callTarget) && !!a.inst;
      a.group.visible = vis;
      if (!vis) continue;
      if (a.callTarget) {
        const dx = a.callTarget.x - a.x, dz = a.callTarget.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.2) {
          a.homeX = a.x; a.homeZ = a.z;
          a.callTarget = null;
          a.inst.play('Idle');
        } else {
          const sp = dist > 8 ? 10.5 : 5.2;
          a.x += (dx / dist) * sp * dt;
          a.z += (dz / dist) * sp * dt;
          a.y = hf.heightAt(a.x, a.z);
          a.yaw = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
          a.group.position.set(a.x, a.y, a.z);
          a.group.rotation.y = -a.yaw * DEG;
          a.inst.play(dist > 8 ? 'Run' : 'Walk');
        }
        a.inst.update(dt);
        continue;
      }
      a.phase += dt * 0.45;
      if (a.def.roam > 0.5 && d > 5.5) {
        const tx = a.homeX + Math.cos(a.phase) * a.def.roam;
        const tz = a.homeZ + Math.sin(a.phase * 0.83) * a.def.roam;
        const dx = tx - a.x, dz = tz - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          const sp = a.def.key === 'fox' ? 1.5 : 1.05;
          a.x += (dx / dist) * sp * dt;
          a.z += (dz / dist) * sp * dt;
          a.y = hf.heightAt(a.x, a.z);
          a.yaw = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
          a.group.position.set(a.x, a.y, a.z);
          a.group.rotation.y = -a.yaw * DEG;
          if (!a.moving) { a.moving = true; a.inst.play('Walk'); }
        }
      } else if (a.moving) {
        a.moving = false;
        a.inst.play('Idle');
      }
      a.inst.update(dt);
    }
  }

  return { group, towns: TOWNS, animals, loadAnimal, update };
}
