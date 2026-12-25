// js/game/interiors.js — Enterable 3D Building Interiors (PC 3D & Meta Quest VR).
// Adds glowing front-door portals to Adventurers' Guilds, Shops, Blacksmith Forges & Inns across Yura Island.
// Stepping through a door transitions smoothly into a richly furnished, warm-lit 3D interior room with
// solid floor/wall bounds, animated 3D interior NPCs (with Gemini Live voices), fireplace/forge flames,
// interactive stations (Guild / Shop / Forge / Inn Bed Rest), and a glowing Exit Door back to town!
import * as THREE from 'three';
import { heightAt, emit, fx, toast } from './util.js';
import { isEn, t } from '../core/i18n.js';
import { buildRoom } from './rooms.js';
import { NPC_DEFS } from './npcs.data.js';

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
  let room = null, host = null, hostT = 0;      // いまの部屋・店の人
  let nearAction = null;
  let animT = 0;
  let vrCool = 0;
  let savedFog = null;

  function clearRoom() {
    while (roomGroup.children.length) roomGroup.remove(roomGroup.children[0]);
    room?.dispose(); room = null; host = null; if (ctx.world) ctx.world.room = null;
    roomActors = [];
    stations = [];
  }

  function spawnInteriorNpc(door, x, y, z, yawDeg = 180) {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = -(yawDeg * DEG);
    roomGroup.add(holder);

    const pf = ctx.world?.polyfork;
    const spawnNow = () => pf?.spawnAnimated?.(door.npcKey, { clip: 'Idle', scale: 1 }) || null;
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
    roomActors.push(entry); return entry;
  }

  function buildInteriorRoom(door) {
    clearRoom();
    const smith = door.type === 'smithy', W = 10, D = 9.2, H = 3.6, x0 = ROOM_X, y0 = ROOM_Y, z0 = ROOM_Z, cz = -2.5;
    const h = ctx.world?.time ?? 10;
    room = buildRoom(ctx, { type: door.type, W, D, H, night: h < 5.5 || h > 18.6, lamps: [[-2.5, -1.2], [2.5, -1.2], [0, 2.3]], rug: [0, 0.9, 3.4, 4],
      extra(K) {      // 南の壁：外へ出る扉
        const z = D / 2; K.box(1.7, 2.45, 0.12, 0, 1.22, z - 0.09, K.dark); K.box(1.34, 2.2, 0.14, 0, 1.1, z - 0.11, K.wood); for (const y of [0.55, 1.65]) K.box(1.36, 0.09, 0.16, 0, y, z - 0.12, [0.2, 0.19, 0.21]); K.box(0.07, 0.2, 0.22, 0.5, 1.08, z - 0.12, [0.85, 0.64, 0.26]);
        K.F.push(K.part(new THREE.PlaneGeometry(0.6, 0.36).rotateY(Math.PI), { pos: [0, 1.95, z - 0.19], color: [1.1, 0.95, 0.66] }));
      } });
    room.group.position.set(x0, y0, z0); roomGroup.add(room.group);
    if (ctx.world) ctx.world.room = room.light;
    const ringM = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fefff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    ringM.name = 'glow-exit'; ringM.position.set(x0, y0 + 0.03, z0 + D / 2 - 0.8); roomGroup.add(ringM);
    host = smith ? spawnInteriorNpc(door, x0 - 1.55, y0, z0 - 1.35, 150) : spawnInteriorNpc(door, x0, y0, z0 + cz - 0.78, 180);

    stations.push({ id: 'exit', x: x0, z: z0 + D / 2 - 0.8, r: 1.7, label: `${door.town}へ出る`, enLabel: `Exit to ${door.townEn}`, action: () => exit() });
    const desk = (id, label, enLabel, action) => stations.push({ id, x: x0, z: z0 + cz + 1, r: 2.4, label, enLabel, action });
    if (door.type === 'guild') desk('guild_counter', `${door.npcName}に、依頼を聞く`, `Ask ${door.npcEn} about work`, () => openService(door, 'guild'));
    else if (door.type === 'shop') desk('shop_counter', `${door.npcName}の店を見る`, `Browse ${door.npcEn}'s shop`, () => openService(door, 'shop'));
    else if (smith) stations.push({ id: 'smithy_anvil', x: x0 - 0.6, z: z0 - 0.6, r: 2.6, label: `${door.npcName}に、武器をあずける`, enLabel: `Hand your gear to ${door.npcEn}`, action: () => openService(door, 'smith') });
    else {
      desk('inn_counter', `${door.npcName}に、宿をたのむ`, `Ask ${door.npcEn} for a room`, () => restAtInn(door));
      stations.push({ id: 'inn_bed', x: x0 + W / 2 - 1.5, z: z0 - 1.9, r: 1.7, label: 'ベッドで休む', enLabel: 'Rest in the bed', action: () => restAtInn(door) });
    }

    bounds = {
      minX: x0 - W / 2 + 0.65,
      maxX: x0 + W / 2 - 0.65,
      minZ: z0 + (smith ? -0.55 : cz + 0.75),      // カウンターの手前まで
      maxZ: z0 + D / 2 - 0.65,
      floorY: y0,
    };
  }

  /** 店の人が、その人の言葉で迎える */
  function playInteriorGreeting(door) {
    const id = door.npcKey.replace(/^doll_/, ''), D = NPC_DEFS[id], st = G.quest?.stage || 0; const e = D && (D.talks.find((x) => x.id === (st >= 6 ? 'after' : 'idle')) || D.talks[D.talks.length - 1]);
    if (host?.inst) { host.inst.setPose?.(id === 'gando' ? 'nod' : 'wave', 0.3); host.inst.face?.(e?.say[0][2] || 'smile'); hostT = 3.2; }
    if (!e) return; const [ja, en] = e.say[0], line = t(ctx, ja, en);
    emit(ctx, 'ui:bark', { id: 'host_' + id, name: t(ctx, D.name, D.en), line, sec: Math.max(3, 1.6 + ja.length * 0.1) });
    if (ctx.settings?.get?.('voiceOver') !== false) ctx.audio?.play?.('voice', { pitch: D.pitch, n: Math.min(8, Math.round(ja.length / 5)), gain: 0.5 });
  }

  function openService(door, page) {
    emit(ctx, 'npc:menu', { page, id: door.id });
  }

  function restAtInn(door) {
    if (G.vitals) {
      G.vitals.heal('full');
      G.vitals.addMp('full');
      G.vitals.addStamina(50);
    }
    fx(ctx, 'heal', new THREE.Vector3(ctx.player?.pos?.x || ROOM_X, ROOM_Y + 1.2, ctx.player?.pos?.z || ROOM_Z), { count: 28, color: 0x8ef5b4, speed: 2.2 });
    toast(ctx,
      t(ctx, 'ぐっすり、ねむった', 'Slept like a stone'),
      t(ctx, '体力と魔力が、すべてもどった', 'Health and magic fully restored'),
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
      pl.teleport(ROOM_X, ROOM_Z + 1.0, 0, ROOM_Y);
    }
    if (!ctx.flags?.xr && ctx.input?.virtual?.setLook) {
      ctx.input.virtual.setLook(0, -4);
    }

    if (typeof document !== 'undefined') document.body.classList.add('aw-indoor');
    emit(ctx, 'interior:enter', { id: door.id, type: door.type, name: door.name, en: door.en });
    toast(ctx,
      t(ctx, `${door.name}`, `${door.en}`),
      t(ctx, door.town, door.townEn),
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

    if (typeof document !== 'undefined') document.body.classList.remove('aw-indoor');
    if (!ctx.flags?.xr && ctx.input?.virtual) ctx.input.virtual.hidden = false;
    emit(ctx, 'interior:exit', { id: prev.id, town: prev.town });
    toast(ctx,
      t(ctx, `${prev.town} へ出た`, `Stepped out into ${prev.townEn}`),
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
      room?.tick(dt); const cam = ctx.input?.head?.pos;
      for (const a of roomActors) { if (cam) a.inst?.lookAt?.(cam); a.inst?.update?.(dt); }
      if (hostT > 0 && (hostT -= dt) <= 0 && host?.inst) { host.inst.setPose?.('plain', 0.5); host.inst.face?.('neutral'); }
      if (!ctx.flags?.xr && !G.cine?.active && ctx.input?.virtual) ctx.input.virtual.hidden = true;      // 建物の中では武器をしまう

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
