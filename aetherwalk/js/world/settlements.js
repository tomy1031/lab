// js/world/settlements.js — Living Towns, Villages & Wildlife built from Polyfork CC BY 4.0 GLB models.
// Settlements:
//   1. 風見の村 (Windhaven Village)     around camp_meadow (-30, 470)
//   2. 木漏れ日の集落 (Canopy Hamlet)    around camp_forest (-300, 30)
//   3. 茜の隊商宿 (Madder Outpost)      around camp_canyon (330, 20)
//   4. 白銀の観測所 (Frost Watch)       around camp_peaks  (20, -300)
//   5. 祈りの港 (Pier Hamlet)           around pier        (0, 150)
// Plus animated Polyfork wildlife (horses, wild deer, foxes, and the Sacred Spectral Stag by Elder Tree).
import * as THREE from 'three';

const DEG = Math.PI / 180;
const TOWN_VIEW_R = 175;
const WILD_VIEW_R = 68;

export const TOWNS = [
  {
    id: 'town_meadow', name: '風見の村', en: 'WINDHAVEN VILLAGE', x: -30, z: 470, r: 42,
    items: [
      { key: 'smithy', x: -42.5, z: 468.5, yaw: 92, scale: 1.05, colR: 2.6 },
      { key: 'tavern', x: -46.0, z: 486.0, yaw: 38, scale: 0.92, colR: 3.8 },
      { key: 'windmill', x: -57.0, z: 454.0, yaw: 115, scale: 1.05, colR: 3.2 },
      { key: 'cottage', x: -12.5, z: 488.0, yaw: 225, scale: 0.88, colR: 3.0 },
      { key: 'thatched_cottage', x: -13.5, z: 451.0, yaw: 312, scale: 1.0, colR: 2.8 },
      { key: 'thatched_cottage', x: -45.0, z: 449.0, yaw: 145, scale: 0.95, colR: 2.8 },
      { key: 'market_stall', x: -19.5, z: 475.5, yaw: 248, scale: 1.0, colR: 1.3 },
      { key: 'market_stall', x: -37.5, z: 481.5, yaw: 22, scale: 1.0, colR: 1.3 },
      { key: 'well', x: -30.5, z: 481.5, yaw: 15, scale: 1.05, colR: 1.1 },
      { key: 'ox_cart', x: -17.5, z: 464.5, yaw: 295, scale: 0.95, colR: 1.5 },
      { key: 'bench', x: -24.5, z: 477.0, yaw: 215, scale: 0.95, colR: 0.7 },
      { key: 'bench', x: -36.5, z: 462.5, yaw: 35, scale: 0.95, colR: 0.7 },
      { key: 'lamp_post', x: -23.0, z: 472.5, yaw: 0, scale: 1.05, lamp: true },
      { key: 'lamp_post', x: -37.0, z: 475.5, yaw: 90, scale: 1.05, lamp: true },
      { key: 'lamp_post', x: -29.0, z: 459.0, yaw: 180, scale: 1.05, lamp: true },
      { key: 'lamp_post', x: -15.5, z: 481.0, yaw: 270, scale: 1.05, lamp: true },
    ],
  },
  {
    id: 'town_forest', name: '木漏れ日の集落', en: 'CANOPY HAMLET', x: -300, z: 30, r: 36,
    items: [
      { key: 'shrine_hall', x: -316.0, z: 42.0, yaw: 140, scale: 1.1, colR: 2.6 },
      { key: 'thatched_cottage', x: -284.0, z: 44.0, yaw: 215, scale: 1.0, colR: 2.8 },
      { key: 'thatched_cottage', x: -317.0, z: 15.0, yaw: 45, scale: 0.96, colR: 2.8 },
      { key: 'thatched_cottage', x: -286.0, z: 12.0, yaw: 325, scale: 0.95, colR: 2.8 },
      { key: 'market_stall', x: -302.0, z: 42.0, yaw: 180, scale: 1.0, colR: 1.3 },
      { key: 'well', x: -293.5, z: 34.5, yaw: 40, scale: 1.0, colR: 1.1 },
      { key: 'bench', x: -306.0, z: 35.5, yaw: 120, scale: 0.95, colR: 0.7 },
      { key: 'lamp_post', x: -295.0, z: 24.0, yaw: 0, scale: 1.05, lamp: true },
      { key: 'lamp_post', x: -307.0, z: 39.0, yaw: 90, scale: 1.05, lamp: true },
      { key: 'lamp_post', x: -289.0, z: 38.0, yaw: 180, scale: 1.05, lamp: true },
    ],
  },
  {
    id: 'town_canyon', name: '茜の隊商宿', en: 'MADDER OUTPOST', x: 330, z: 20, r: 38,
    items: [
      { key: 'tavern', x: 315.0, z: 36.0, yaw: 140, scale: 0.9, colR: 3.8 },
      { key: 'watchtower', x: 344.0, z: 3.0, yaw: 315, scale: 1.0, colR: 2.2 },
      { key: 'cottage', x: 348.0, z: 30.0, yaw: 255, scale: 0.86, colR: 3.0 },
      { key: 'cottage', x: 315.0, z: 4.0, yaw: 45, scale: 0.86, colR: 3.0 },
      { key: 'market_stall', x: 334.0, z: 34.0, yaw: 195, scale: 1.0, colR: 1.3 },
      { key: 'market_stall', x: 321.0, z: 25.0, yaw: 110, scale: 1.0, colR: 1.3 },
      { key: 'ox_cart', x: 337.0, z: 10.0, yaw: 295, scale: 0.96, colR: 1.5 },
      { key: 'well', x: 327.0, z: 11.0, yaw: 0, scale: 1.0, colR: 1.1 },
      { key: 'bench', x: 336.0, z: 26.0, yaw: 230, scale: 0.95, colR: 0.7 },
      { key: 'lamp_post', x: 323.0, z: 17.0, yaw: 0, scale: 1.05, lamp: true },
      { key: 'lamp_post', x: 338.0, z: 22.0, yaw: 90, scale: 1.05, lamp: true },
      { key: 'lamp_post', x: 330.0, z: 32.0, yaw: 180, scale: 1.05, lamp: true },
    ],
  },
  {
    id: 'town_peaks', name: '白銀の観測所', en: 'FROST WATCH', x: 20, z: -300, r: 32,
    items: [
      { key: 'chapel', x: 5.5, z: -311.0, yaw: 135, scale: 1.05, colR: 2.8 },
      { key: 'watchtower', x: 36.0, z: -309.0, yaw: 230, scale: 0.96, colR: 2.2 },
      { key: 'cottage', x: 16.0, z: -283.0, yaw: 180, scale: 0.85, colR: 3.0 },
      { key: 'bench', x: 13.0, z: -299.0, yaw: 90, scale: 0.95, colR: 0.7 },
      { key: 'lamp_post', x: 14.0, z: -306.0, yaw: 0, scale: 1.05, lamp: true },
      { key: 'lamp_post', x: 28.0, z: -304.0, yaw: 90, scale: 1.05, lamp: true },
    ],
  },
  {
    id: 'town_pier', name: '祈りの港', en: 'PIER HAMLET', x: 0, z: 150, r: 32,
    items: [
      { key: 'boathouse', x: -16.0, z: 148.0, yaw: 85, scale: 1.0, colR: 2.5 },
      { key: 'cottage', x: -16.0, z: 168.0, yaw: 135, scale: 0.86, colR: 3.0 },
      { key: 'market_stall', x: 13.5, z: 160.0, yaw: 235, scale: 1.0, colR: 1.3 },
      { key: 'boat', x: 11.0, z: 136.0, yaw: 315, scale: 1.05, water: true },
      { key: 'bench', x: 7.5, z: 155.0, yaw: 205, scale: 0.95, colR: 0.7 },
      { key: 'lamp_post', x: -6.5, z: 153.0, yaw: 0, scale: 1.05, lamp: true },
      { key: 'lamp_post', x: 6.5, z: 153.0, yaw: 180, scale: 1.05, lamp: true },
    ],
  },
];

// Animated wildlife spawned across the island (Polyfork rigged animals!)
const WILDLIFE = [
  { id: 'horse_path', key: 'horse', x: -8.5, z: 516.0, yaw: 215, scale: 1.04, roam: 1.2, rideable: true },
  { id: 'horse_meadow', key: 'horse', x: -20.5, z: 459.5, yaw: 235, scale: 1.04, roam: 1.8, rideable: true },
  { id: 'horse_canyon', key: 'horse', x: 340.5, z: 14.5, yaw: 280, scale: 1.04, roam: 1.8, rideable: true },
  { id: 'horse_pier', key: 'horse', x: 12.5, z: 165.0, yaw: 185, scale: 1.04, roam: 1.6, rideable: true },
  { id: 'deer_meadow1', key: 'deer', x: 26.0, z: 428.0, yaw: 40, scale: 0.95, roam: 7.5 },
  { id: 'deer_meadow2', key: 'deer', x: -82.0, z: 422.0, yaw: 160, scale: 0.92, roam: 8.0 },
  { id: 'fox_meadow', key: 'fox', x: -6.0, z: 498.0, yaw: 200, scale: 0.95, roam: 5.5 },
  { id: 'fox_forest', key: 'fox', x: -278.0, z: 26.0, yaw: 120, scale: 0.95, roam: 6.0 },
  { id: 'deer_forest', key: 'deer', x: -346.0, z: 54.0, yaw: 80, scale: 0.98, roam: 8.0 },
  { id: 'sacred_stag', key: 'stag', x: -508.0, z: 118.0, yaw: 135, scale: 1.15, roam: 6.0, sacred: true },
];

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
        fx.glows.add({ x: item.x, y: y + 2.55, z: item.z, size: 2.0, color: 0xffca74, mode: 1, intensity: 0.9, flicker: 0.12 });
      }
      entry.pending.push({ item, y });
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

  // Animated wildlife (horses, deer, foxes, Sacred Spectral Stag)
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
        continue; // horse.js drives position, rotation & animations while mounted!
      }
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d < WILD_VIEW_R && !a.loaded) loadAnimal(a);
      const vis = (d < WILD_VIEW_R || !!a.callTarget) && !!a.inst;
      a.group.visible = vis;
      if (!vis) continue;
      // Called horse trots briskly toward the player!
      if (a.callTarget) {
        const dx = a.callTarget.x - a.x, dz = a.callTarget.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.2) {
          a.homeX = a.x; a.homeZ = a.z;
          a.callTarget = null;
          a.inst.play('Idle');
        } else {
          const step = Math.min(dist, 9.0 * dt);
          a.x += (dx / dist) * step;
          a.z += (dz / dist) * step;
          const tyaw = Math.atan2(dx, -dz) / DEG;
          let diff = ((tyaw - a.yaw + 540) % 360) - 180;
          a.yaw += diff * Math.min(1, dt * 7);
          a.y = hf.heightAt(a.x, a.z);
          a.group.position.set(a.x, a.y, a.z);
          a.group.rotation.y = -a.yaw * DEG;
          a.inst.play('Run');
        }
        a.inst.update(dt);
        continue;
      }
      a.phase += dt;
      // Gentle natural grazing / patrolling cycle
      const cycle = a.phase % 9.5;
      const walk = cycle < 4.0 && a.def.roam > 0;
      if (walk) {
        const ang = a.phase * 0.35;
        const tx = a.homeX + Math.cos(ang) * a.def.roam;
        const tz = a.homeZ + Math.sin(ang) * a.def.roam;
        const dx = tx - a.x, dz = tz - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.15) {
          const sp = a.def.key === 'fox' ? 1.3 : 1.1;
          const step = Math.min(dist, sp * dt);
          a.x += (dx / dist) * step;
          a.z += (dz / dist) * step;
          const tyaw = Math.atan2(dx, -dz) / DEG;
          let diff = ((tyaw - a.yaw + 540) % 360) - 180;
          a.yaw += diff * Math.min(1, dt * 4);
          a.y = hf.heightAt(a.x, a.z);
          a.group.position.set(a.x, a.y, a.z);
          a.group.rotation.y = -a.yaw * DEG;
        }
        a.inst.play('Walk');
      } else {
        a.inst.play('Idle');
      }
      a.inst.update(dt);
    }
  }

  return { group, towns: TOWNS, animals, loadAnimal, update };
}
