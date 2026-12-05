// js/game/prologue.js — Real-Time 3D / VR Interactive Conversation Prologue.
// Stages 4 atmospheric live 3D chapters across Yura Island with 14 fully voiced (JA & EN Gemini Live)
// character-to-character dialogue beats, active-speaker 3D spotlight & overhead nameplate,
// listener head/body turning, smooth PC speaker-framing camera, 360° Meta Quest VR standing immersion
// with floating VR dialogue board, automatic conversation flow after each voice clip, and pure WebAudio
// prologue.mp3 BGM (with automatic ducking while characters speak).
import * as THREE from 'three';
import { heightAt, fx, flash } from './util.js';
import { isEn } from '../core/i18n.js';
import { makePanel, card, text, C, wrap } from '../ui/text.js';

const DEG = Math.PI / 180;

const SPEAKER_META = {
  mina:  { ja: 'ミナ', en: 'Mina', roleJa: '幼なじみ', roleEn: 'Childhood Friend', color: '#ffe394', hex: 0xffe394 },
  gando: { ja: 'ガンド爺', en: 'Old Gando', roleJa: '町の鍛冶屋', roleEn: 'Town Blacksmith', color: '#ffb347', hex: 0xffb347 },
  towa:  { ja: 'トワ', en: 'Towa', roleJa: 'ミナの妹', roleEn: "Mina's Sister", color: '#5ceeff', hex: 0x5ceeff },
  hana:  { ja: 'ハナ', en: 'Hana', roleJa: 'ミドリノ町の宿屋', roleEn: 'Greenfield Innkeeper', color: '#8ef5b4', hex: 0x8ef5b4 },
  leon:  { ja: 'レオン', en: 'Leon', roleJa: '冒険者ギルド長', roleEn: 'Guild Master', color: '#ffd166', hex: 0xffd166 },
  marco: { ja: 'マルコ', en: 'Marco', roleJa: '道具・武器屋', roleEn: 'Shopkeeper', color: '#f7c873', hex: 0xf7c873 },
  kuro:  { ja: 'クロ', en: 'Kuro', roleJa: '町の衛兵隊長', roleEn: 'Guard Captain', color: '#9ec5ff', hex: 0x9ec5ff },
};

export const PROLOGUE_SCENES = [
  {
    id: 'quiet_town',
    timeOfDay: 10.2,
    anchor: { x: -24.0, z: 461.0 },
    camDist: 4.1,
    camYaw: -28,
    camPitch: -10,
    lightIntensity: 0,
    fxKind: 'petal',
    fxColor: 0xfff0b8,
    era: { ja: '第1章 / 全4章 · 一年前のミドリノ町（朝）', en: 'CHAPTER 1 / 4 · ONE YEAR AGO IN GREENFIELD TOWN' },
    title: { ja: '旅立ちの前の約束', en: 'A Promise Before the Battle' },
    actors: [
      { id: 'mina', key: 'char_oracle', offset: [0.1, -0.15], yaw: 0, scale: 1.05, clip: 'Idle' },
      { id: 'gando', key: 'char_smith', offset: [-1.45, -0.35], yaw: -24, scale: 1.05, clip: 'Idle' },
      { id: 'kuro', key: 'char_guard', offset: [1.55, -0.45], yaw: 24, scale: 1.02, clip: 'Idle' },
      { id: 'towa', key: 'char_mage', offset: [-0.7, -1.45], yaw: -10, scale: 0.96, clip: 'Idle' },
    ],
    beats: [
      {
        speaker: 'gando',
        voiceId: 'mem_v4_2_0',
        ja: 'お前のために特製の剣を鍛え直したぞ。馬に乗れば長いランスに変わり、体力が満タンなら光の斬撃を飛ばせるんだ。',
        en: 'I forged a special blade for you. On horseback it becomes a long lance, and at full health it fires a wave of light.',
      },
      {
        speaker: 'mina',
        voiceId: 'mem_v4_2_1',
        ja: 'ガンドさん、クロさん、町の防衛をお願いします。私たちは橋の向こうで魔物の親玉を食い止めてきます！',
        en: 'Gando, Kuro, please keep the townspeople safe. We will hold the monsters back at the lake bridge!',
      },
      {
        speaker: 'gando',
        voiceId: 'mem_v4_2_2',
        ja: '無茶はするなよ。二人とも絶対に生きてミドリノ町へ帰ってこい！ 町の灯りはわしらが守り抜く！',
        en: 'Do not be reckless. Both of you swear you will come back to Greenfield alive! We will guard the town!',
      },
    ],
  },
  {
    id: 'shadow_raid',
    timeOfDay: 21.8,
    anchor: { x: -23.0, z: 459.0 },
    camDist: 4.6,
    camYaw: 12,
    camPitch: -10,
    lightColor: 0xff4568,
    lightIntensity: 2.0,
    portal: true,
    fxKind: 'ember',
    fxColor: 0xff4d6d,
    era: { ja: '第2章 / 全4章 · 嵐の夜', en: 'CHAPTER 2 / 4 · THE NIGHT OF THE RAID' },
    title: { ja: 'ミナの決断と、トワへの託し', en: "Mina's Sacrifice" },
    actors: [
      { id: 'mina', key: 'char_oracle', offset: [0.0, -0.25], yaw: 0, scale: 1.06, clip: 'Idle' },
      { id: 'towa', key: 'char_mage', offset: [-1.45, 0.55], yaw: -32, scale: 0.96, clip: 'Idle' },
      { id: 'gando', key: 'char_smith', offset: [1.6, 0.65], yaw: 34, scale: 1.04, clip: 'Idle' },
      { id: 'raider1', key: 'char_knight', offset: [-1.45, -1.25], yaw: -18, scale: 1.16, clip: 'Walk', shadow: true, color: 0xff2b55 },
      { id: 'raider2', key: 'char_knight', offset: [1.45, -1.3], yaw: 18, scale: 1.16, clip: 'Walk', shadow: true, color: 0x9b2bff },
      { id: 'raider3', key: 'char_guard', offset: [0.0, -2.1], yaw: 0, scale: 1.24, clip: 'Idle', shadow: true, color: 0xff1f44 },
    ],
    beats: [
      {
        speaker: 'mina',
        voiceId: 'mem_v4_1_0',
        ja: '魔王の魔物たちが町に攻めてきたの……！ 私が湖の城へ行くから、みんなを逃がして。ケガをしたあなたはここでしっかり休んで！',
        en: "The Shadow King's monsters are attacking our town! I will go to Lake Castle to buy time—please rest here until your wounds heal!",
      },
      {
        speaker: 'towa',
        voiceId: 'mem_v4_1_1',
        ja: 'お姉ちゃん、一人で魔王の城に行くなんてダメだよ！ ……わかった、騎士さんが目を覚ますまで私が絶対にここで看病するからね！',
        en: "Mina, you cannot go to the Shadow King's castle alone! ...Okay, I promise I will take care of our friend here until they wake up!",
      },
      {
        speaker: 'mina',
        voiceId: 'mem_v4_1_2',
        ja: 'ごめんね、トワ。目が覚めたら伝えて――「4つの結界塔を壊せば、湖の城への橋が開く。必ず助けに来て」って！',
        en: 'Thank you, Towa. When they wake up, tell them: "Break the 4 Barrier Towers to open the bridge to Lake Castle, and come rescue me!"',
      },
    ],
  },
  {
    id: 'bridge_recovery',
    timeOfDay: 23.4,
    anchor: { x: 0.0, z: 156.5 },
    camDist: 4.2,
    camYaw: 0,
    camPitch: -10,
    lightColor: 0x5ceeff,
    lightIntensity: 1.25,
    healingCircle: true,
    fxKind: 'shard',
    fxColor: 0x7ef2ff,
    era: { ja: '第3章 / 全4章 · 鏡湖の桟橋と一年の祈り', en: 'CHAPTER 3 / 4 · A YEAR OF PRAYERS AT MIRROR LAKE' },
    title: { ja: '光の橋の向こうから届く声', en: 'A Voice Across the Moonlit Lake' },
    actors: [
      { id: 'mina', key: 'char_oracle', offset: [0.0, -0.55], yaw: 0, scale: 1.05, clip: 'Idle', shadow: true, color: 0x9ef5ff, opacity: 0.9 },
      { id: 'towa', key: 'char_mage', offset: [-1.4, 0.1], yaw: -26, scale: 0.98, clip: 'Idle' },
      { id: 'hana', key: 'char_townswoman', offset: [1.45, 0.05], yaw: 26, scale: 1.02, clip: 'Idle' },
    ],
    beats: [
      {
        speaker: 'mina',
        voiceId: 'mem_v4_6_0',
        ja: 'あの日、魔王の一撃から私をかばって、あなたはこの桟橋で倒れたの。私が城へ行く代わりに、あなたの命だけは救ったわ。',
        en: "That day, you took the Shadow King's strike for me right here on this pier. I surrendered myself so they would spare your life.",
      },
      {
        speaker: 'mina',
        voiceId: 'mem_v4_6_1',
        ja: 'あれから1年、私は城の中からずっと祈っていたよ。あなたが元気になって、もう一度この桟橋に立ってくれる日を。',
        en: 'For an entire year inside the castle, I prayed you would recover and stand on this pier once more.',
      },
      {
        speaker: 'mina',
        voiceId: 'mem_v4_6_2',
        ja: 'さあ、4つの塔を解放して光の橋を渡って来て！ 一緒に魔王を倒して、みんなでミドリノ町へ帰ろう！',
        en: 'Unlock all 4 towers and cross the bridge of light! Let us defeat the Shadow King and go home to Greenfield together!',
      },
    ],
  },
  {
    id: 'awakening_morning',
    timeOfDay: 9.2,
    useSpawn: true,
    camDist: 4.3,
    camYaw: 0,
    camPitch: -10,
    lightIntensity: 0,
    fxKind: 'petal',
    fxColor: 0xa6ffdb,
    era: { ja: '第4章 / 全4章 · そして今日、目覚めの朝', en: 'CHAPTER 4 / 4 · THIS MORNING ON AWAKENING HILL' },
    title: { ja: '仲間たちとの再会、冒険の始まり', en: 'Waking Up Among Friends' },
    actors: [
      { id: 'towa', key: 'char_mage', offset: [-0.35, -0.35], yaw: -6, scale: 0.98, clip: 'Idle' },
      { id: 'hana', key: 'char_townswoman', offset: [0.95, -0.35], yaw: 18, scale: 1.02, clip: 'Idle' },
      { id: 'leon', key: 'char_knight', offset: [-1.55, -0.55], yaw: -24, scale: 1.06, clip: 'Idle' },
      { id: 'marco', key: 'char_merchant', offset: [1.95, -0.75], yaw: 30, scale: 1.02, clip: 'Idle' },
      { id: 'horse', key: 'horse', offset: [2.75, -1.65], yaw: 52, scale: 1.28, clip: 'Idle' },
    ],
    beats: [
      {
        speaker: 'towa',
        voiceId: 'v4_towa_first_0',
        ja: 'あっ……やっと目を覚ましたんだね！ ミナの妹のトワだよ。1年間ずっと心配してたんだから！',
        en: "Oh... you are finally awake! I am Towa, Mina's younger sister. We have been looking after you for a whole year!",
      },
      {
        speaker: 'towa',
        voiceId: 'v4_towa_first_1',
        ja: '1年前、魔王軍が町を襲ったとき、あなたは橋でみんなを守って倒れてしまったの。姉のミナは今も湖の城に囚われているわ。',
        en: "One year ago, you fell on the lake bridge saving everyone from the Shadow King's monsters, and Mina was taken to Lake Castle.",
      },
      {
        speaker: 'hana',
        voiceId: 'v4_hana_first_0',
        ja: 'おかえりなさい！ 宿屋のハナよ。1年間よく頑張ったわね、目が覚めて本当に安心したわ。',
        en: 'Welcome back! I am Hana of the Greenfield Inn. I am so relieved to see you awake after a whole year.',
      },
      {
        speaker: 'leon',
        voiceId: 'v4_leon_first_0',
        ja: 'おお、ようやく目を覚ましたか！ 俺はミドリノ町の冒険者ギルド長、レオンだ。',
        en: 'You are finally awake! I am Leon, Master of the Greenfield Adventurers\' Guild.',
      },
      {
        speaker: 'towa',
        voiceId: 'v4_towa_first_2',
        ja: 'まずはミドリノ町の「冒険者ギルド」と「道具・武器屋」に寄って、それから4つの結界塔を目指そう！ 1〜4キー（または音声）で魔法も使えるよ！',
        en: 'Visit the Adventurers\' Guild and Shop right here in Greenfield Town, then head for the 4 Barrier Towers! Try your magic with keys 1–4 or voice casting too!',
      },
    ],
  },
];

function makeOverheadTag(name, role, color = '#ffe394') {
  const cv = document.createElement('canvas');
  cv.width = 420; cv.height = 96;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(8, 13, 24, 0.90)';
  g.beginPath();
  g.roundRect(8, 8, 404, 80, 18);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = color;
  g.font = 'bold 30px "Noto Sans JP", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`💬 ${name}`, 210, 38);
  g.fillStyle = '#d7e6f7';
  g.font = '600 17px system-ui, sans-serif';
  g.fillText(role, 210, 70);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(1.45, 0.34, 1);
  return sp;
}

export function createPrologue(ctx, G) {
  const stage = new THREE.Group();
  stage.name = 'game:prologue-3d';
  stage.visible = false;
  if (ctx.scene) ctx.scene.add(stage);

  // Floating 3D VR conversation board (always crystal clear & comfortably placed in Meta Quest VR!)
  let vrPanel = null;
  try {
    vrPanel = makePanel(ctx, 1024, 300, 1.46, { mipmaps: false, renderOrder: 76, depthTest: false });
    vrPanel.mesh.name = 'ui:prologue-vr-board';
    vrPanel.mesh.visible = false;
    if (ctx.scene) ctx.scene.add(vrPanel.mesh);
  } catch { /* headless / stub */ }

  let active = false;
  let sceneIdx = 0;
  let beatIdx = 0;
  let sceneT = 0;
  let beatT = 0;
  let fxTimer = 0;
  let actors = []; // [{ def, holder, inst, halo, basePos, baseY, baseYaw }]
  let props = [];
  let speakerTag = null;
  let savedState = null;
  let audioMuted = false;
  let autoPlay = true;
  let autoTimer = 0; // countdown (seconds) to auto-advance after voice ends
  let voiceEnded = false;
  let curCamYaw = 0;
  let targetCamYaw = 0;
  let vrInputCool = 0;

  const _h = new THREE.Vector3();
  const _v = new THREE.Vector3();
  const _t = new THREE.Vector3();

  function currentScene() { return PROLOGUE_SCENES[sceneIdx]; }
  function currentBeat() {
    const sc = currentScene();
    return sc.beats[Math.max(0, Math.min(sc.beats.length - 1, beatIdx))];
  }
  function isLastBeat() {
    return sceneIdx >= PROLOGUE_SCENES.length - 1 && beatIdx >= currentScene().beats.length - 1;
  }

  function clearStage() {
    while (stage.children.length) stage.remove(stage.children[0]);
    actors = [];
    props = [];
    speakerTag = null;
  }

  function anchorOf(sc) {
    if (sc.useSpawn && ctx.world?.spawnPoints?.player) {
      const sp = ctx.world.spawnPoints.player;
      const yawRad = (sp.yaw || 0) * DEG;
      const dist = sc.camDist || 4.3;
      return {
        x: sp.x + Math.sin(yawRad) * dist,
        z: sp.z - Math.cos(yawRad) * dist,
        camX: sp.x,
        camZ: sp.z,
        camYaw: sp.yaw || 0,
      };
    }
    const yawRad = (sc.camYaw || 0) * DEG;
    const dist = sc.camDist || 4.3;
    return {
      x: sc.anchor.x,
      z: sc.anchor.z,
      camX: sc.anchor.x - Math.sin(yawRad) * dist,
      camZ: sc.anchor.z + Math.cos(yawRad) * dist,
      camYaw: sc.camYaw || 0,
    };
  }

  function makeFallbackMesh(color) {
    const g = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: color || 0xffe394 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.35, 8), mat);
    body.position.y = 0.7;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), mat);
    head.position.y = 1.56;
    g.add(body, head);
    return { root: g, update() {}, play() {} };
  }

  function buildStageProps(sc, ax, ay, az, camYaw = 0) {
    const yr = camYaw * DEG;
    const sinY = Math.sin(yr), cosY = Math.cos(yr);
    const localToWorld = (rx, bz) => [ax + rx * cosY - bz * sinY, az + rx * sinY + bz * cosY];

    if ((sc.lightIntensity ?? 0) > 0) {
      const [lx, lz] = localToWorld(0, 1.3);
      const light = new THREE.PointLight(sc.lightColor || 0xffe4a8, sc.lightIntensity, 16, 1.8);
      light.position.set(lx, ay + 3.0, lz);
      stage.add(light);
      props.push({ kind: 'light', mesh: light });
    }

    if (sc.portal) {
      const [px, pz] = localToWorld(0, -0.75);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 1.4, 11.5, 18, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xff2654, transparent: true, opacity: 0.24,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        })
      );
      beam.position.set(px, ay + 5.7, pz);
      stage.add(beam);
      props.push({ kind: 'spin', mesh: beam, speed: 1.4 });

      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.3 + i * 0.5, 0.05, 8, 28),
          new THREE.MeshBasicMaterial({
            color: i === 1 ? 0xa33dff : 0xff355e, transparent: true, opacity: 0.72,
            depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
          })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(px, ay + 0.35 + i * 1.2, pz);
        stage.add(ring);
        props.push({ kind: 'ring', mesh: ring, baseY: ring.position.y, phase: i * 2.1 });
      }
    }

    if (sc.healingCircle) {
      const [cx, cz] = localToWorld(0, -0.15);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.25, 1.85, 36).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x5ceeff, transparent: true, opacity: 0.56,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        })
      );
      ring.position.set(cx, ay + 0.08, cz);
      stage.add(ring);
      props.push({ kind: 'spin', mesh: ring, speed: 0.5 });

      const swordGroup = new THREE.Group();
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 1.2, 0.028),
        new THREE.MeshBasicMaterial({ color: 0xc2f7ff })
      );
      blade.position.y = 0.6;
      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.065, 0.075),
        new THREE.MeshLambertMaterial({ color: 0xe8c468, emissive: 0x4a3910 })
      );
      guard.position.y = 1.2;
      const hilt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.03, 0.25, 6),
        new THREE.MeshLambertMaterial({ color: 0x4b2e1b })
      );
      hilt.position.y = 1.35;
      swordGroup.add(blade, guard, hilt);
      swordGroup.position.set(cx, ay, cz + 0.25);
      swordGroup.rotation.z = 0.08;
      stage.add(swordGroup);
      props.push({ kind: 'static', mesh: swordGroup });
    }
  }

  function updateSpeakerSpotlight() {
    const beat = currentBeat();
    const meta = SPEAKER_META[beat.speaker] || SPEAKER_META.mina;
    const L = isEn(ctx) ? 'en' : 'ja';

    if (speakerTag) {
      stage.remove(speakerTag);
      speakerTag.material.map?.dispose?.();
      speakerTag.material.dispose();
      speakerTag = null;
    }

    const sc = currentScene();
    const anc = anchorOf(sc);
    const activeActor = actors.find((a) => a.def.id === beat.speaker) || actors[0];

    for (const a of actors) {
      const isSpk = a === activeActor;
      if (a.halo) {
        a.halo.visible = isSpk;
        a.halo.material.color.setHex(meta.hex);
      }
      // Subtle natural body turn: listeners face the speaker, speaker faces the player!
      if (isSpk) {
        a.targetYaw = a.baseYaw;
      } else if (activeActor && !a.def.shadow && a.def.id !== 'horse') {
        const dx = activeActor.basePos.x - a.basePos.x;
        const dz = activeActor.basePos.z - a.basePos.z;
        const lookAtSpk = (Math.atan2(dx, -dz) / DEG);
        // Blend 45% toward speaker, 55% toward player so faces remain visible
        const diff = ((lookAtSpk - a.baseYaw + 540) % 360) - 180;
        a.targetYaw = a.baseYaw + diff * 0.45;
      } else {
        a.targetYaw = a.baseYaw;
      }
    }

    if (activeActor) {
      speakerTag = makeOverheadTag(meta[L], L === 'en' ? meta.roleEn : meta.roleJa, meta.color);
      speakerTag.position.set(activeActor.basePos.x, activeActor.baseY + 2.28, activeActor.basePos.z);
      stage.add(speakerTag);

      // Gentle desktop camera framing toward the active speaker (never moves VR head!)
      const dx = activeActor.basePos.x - anc.camX;
      const dz = activeActor.basePos.z - anc.camZ;
      const spkYaw = Math.atan2(dx, -dz) / DEG;
      const diff = ((spkYaw - anc.camYaw + 540) % 360) - 180;
      targetCamYaw = anc.camYaw + Math.max(-18, Math.min(18, diff * 0.65));
    } else {
      targetCamYaw = anc.camYaw;
    }
  }

  function drawVrBoard() {
    if (!vrPanel) return;
    const sc = currentScene();
    const beat = currentBeat();
    const meta = SPEAKER_META[beat.speaker] || SPEAKER_META.mina;
    const L = isEn(ctx) ? 'en' : 'ja';
    const g = vrPanel.g, W = vrPanel.w, H = vrPanel.h;
    g.clearRect(0, 0, W, H);
    card(g, 6, 6, W - 12, H - 12, 14, 'rgba(8, 12, 22, 0.93)', meta.color || C.goldLine, true);
    g.fillStyle = meta.color || C.gold;
    g.fillRect(6, 18, 8, H - 36);

    // Chapter header & conversation counter
    text(g, `${sc.era[L]}  —  ${sc.title[L]}`, 32, 36, { size: 17, weight: 700, color: C.cyan, maxW: W - 210 });
    const beatCounter = L === 'en'
      ? `LINE ${beatIdx + 1} / ${sc.beats.length}`
      : `会話 ${beatIdx + 1} / ${sc.beats.length}`;
    text(g, beatCounter, W - 32, 36, { size: 18, weight: 700, align: 'right', color: C.gold });

    // Speaker name & role
    const spkLine = `${meta[L]}（${L === 'en' ? meta.roleEn : meta.roleJa}）`;
    text(g, spkLine, 32, 78, { size: 25, weight: 800, color: meta.color || C.goldBright, serif: true });

    // Main spoken dialogue (large & super readable in VR!)
    const quoted = L === 'en' ? `"${beat.en}"` : `「${beat.ja}」`;
    const lines = wrap(g, quoted, W - 64, 24, 600).slice(0, 3);
    lines.forEach((ln, i) => text(g, ln, 32, 122 + i * 36, { size: 24, color: '#fffaf0', weight: 600 }));

    // Controls footer
    const autoTxt = autoPlay ? (L === 'en' ? 'Auto: ON' : '自動進行: ON') : (L === 'en' ? 'Auto: OFF' : '自動進行: OFF');
    const navHint = isLastBeat()
      ? (L === 'en' ? `Trigger / A: Start Adventure   ·   X: ${autoTxt}   ·   B: Close` : `トリガー / A：冒険をはじめる   ·   X：${autoTxt}   ·   B：閉じる`)
      : (L === 'en' ? `Trigger / A: Next Line   ·   L-Trig: Back   ·   X: ${autoTxt}   ·   B: Close` : `トリガー / A：次のセリフへ   ·   左トリガー：戻る   ·   X：${autoTxt}   ·   B：閉じる`);
    text(g, navHint, 32, H - 22, { size: 17, weight: 700, color: C.cyan });
    vrPanel.flush();
  }

  function emitUiState() {
    const sc = currentScene();
    const beat = currentBeat();
    const meta = SPEAKER_META[beat.speaker] || SPEAKER_META.mina;
    const L = isEn(ctx) ? 'en' : 'ja';
    drawVrBoard();
    ctx.events?.emit?.('prologue:scene', {
      active,
      idx: sceneIdx,
      total: PROLOGUE_SCENES.length,
      beatIdx,
      beatTotal: sc.beats.length,
      isLast: isLastBeat(),
      muted: audioMuted,
      autoPlay,
      era: sc.era[L],
      title: sc.title[L],
      speaker: `${meta[L]}（${L === 'en' ? meta.roleEn : meta.roleJa}）`,
      speakerColor: meta.color,
      quote: L === 'en' ? `"${beat.en}"` : `「${beat.ja}」`,
      line: beat[L],
    });
  }

  function enterBeat(bIdx) {
    const sc = currentScene();
    beatIdx = Math.max(0, Math.min(sc.beats.length - 1, bIdx | 0));
    beatT = 0;
    voiceEnded = false;
    autoTimer = 0;

    const beat = currentBeat();
    const L = isEn(ctx) ? 'en' : 'ja';
    const lineText = beat[L] || beat.ja;

    updateSpeakerSpotlight();
    emitUiState();

    // Play real Gemini Live voice clip via WebAudio (works identically on PC & Meta Quest VR!)
    ctx.audio?.resume?.();
    const voices = ctx.audio?.voices;
    let playedVoice = false;
    const myScene = sceneIdx;
    const myBeat = beatIdx;

    if (beat.voiceId && voices && ctx.settings?.get?.('voiceOver') !== false) {
      playedVoice = voices.play(beat.voiceId, lineText, {
        onEnded: () => {
          if (!active || sceneIdx !== myScene || beatIdx !== myBeat) return;
          voiceEnded = true;
          if (autoPlay && !isLastBeat()) autoTimer = 0.85;
        },
      });
    }

    // Fallback reading-time auto-advance when voice is muted/unavailable
    if (!playedVoice) {
      const est = Math.max(4.2, Math.min(9.0, 2.2 + lineText.length * 0.085));
      voiceEnded = true;
      if (autoPlay && !isLastBeat()) autoTimer = est;
    }
  }

  function enterScene(i, startBeat = 0) {
    sceneIdx = Math.max(0, Math.min(PROLOGUE_SCENES.length - 1, i | 0));
    sceneT = 0;
    fxTimer = 0.25;
    clearStage();

    const sc = currentScene();
    const anc = anchorOf(sc);
    const ax = anc.x, az = anc.z;
    const ay = heightAt(ctx, ax, az);
    curCamYaw = anc.camYaw || 0;
    targetCamYaw = curCamYaw;

    if (ctx.world?.setTimeOfDay) ctx.world.setTimeOfDay(sc.timeOfDay);
    if (ctx.player?.teleport) {
      ctx.player.teleport(anc.camX, anc.camZ, anc.camYaw);
    } else if (ctx.rig) {
      const cy = heightAt(ctx, anc.camX, anc.camZ);
      ctx.rig.position.set(anc.camX, cy, anc.camZ);
    }
    if (!ctx.flags?.xr && ctx.input?.virtual?.setLook) {
      ctx.input.virtual.setLook(anc.camYaw, sc.camPitch || -10);
    }

    try { ctx.world?.update?.(0.016, ctx); } catch {}
    buildStageProps(sc, ax, ay, az, anc.camYaw);

    const yr = (anc.camYaw || 0) * DEG;
    const sinY = Math.sin(yr), cosY = Math.cos(yr);
    const pf = ctx.world?.polyfork;

    for (const a of sc.actors) {
      const px = ax + a.offset[0] * cosY - a.offset[1] * sinY;
      const pz = az + a.offset[0] * sinY + a.offset[1] * cosY;
      const py = heightAt(ctx, px, pz);
      const baseYaw = (anc.camYaw || 0) + 180 + (a.yaw || 0);

      const holder = new THREE.Group();
      holder.position.set(px, py, pz);
      holder.rotation.y = -(baseYaw * DEG);
      stage.add(holder);

      // Dynamic active-speaker spotlight halo (shown under whoever is currently speaking!)
      let halo = null;
      if (!a.shadow && a.id !== 'horse') {
        halo = new THREE.Mesh(
          new THREE.RingGeometry(0.52, 0.78, 28).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: 0xffe394, transparent: true, opacity: 0.65,
            side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
          })
        );
        halo.position.y = 0.06;
        halo.visible = false;
        holder.add(halo);
      }

      const entry = {
        def: a,
        holder,
        inst: null,
        halo,
        basePos: new THREE.Vector3(px, py, pz),
        baseY: py,
        baseYaw,
        curYaw: baseYaw,
        targetYaw: baseYaw,
      };

      const spawnNow = () => {
        if (!pf) return null;
        return a.shadow
          ? pf.spawnGhost(a.key, { color: a.color || 0xff2b55, opacity: a.opacity ?? 0.84, clip: a.clip || 'Idle', scale: a.scale || 1 })
          : pf.spawnAnimated(a.key, { clip: a.clip || 'Idle', scale: a.scale || 1 });
      };

      const inst = spawnNow();
      if (inst) {
        entry.inst = inst;
        holder.add(inst.root);
      } else {
        const fb = makeFallbackMesh(a.color || 0xffe394);
        entry.inst = fb;
        holder.add(fb.root);
        if (pf && pf.whenLoaded) {
          pf.whenLoaded(a.key, () => {
            if (!active || !actors.includes(entry)) return;
            const inst2 = spawnNow();
            if (inst2) {
              holder.remove(fb.root);
              holder.add(inst2.root);
              entry.inst = inst2;
            }
          });
        }
      }
      actors.push(entry);
    }

    fx(ctx, sc.fxKind || 'petal', _v.set(ax, ay + 2.4, az), { count: 22, color: sc.fxColor, speed: 1.7, life: 4 });
    enterBeat(startBeat);
  }

  function start({ idx = 0, beat = 0 } = {}) {
    ctx.audio?.resume?.();
    if (active) { enterScene(idx, beat); return true; }

    const pl = ctx.player;
    savedState = {
      x: pl?.pos?.x ?? ctx.rig?.position?.x ?? 0,
      z: pl?.pos?.z ?? ctx.rig?.position?.z ?? 510,
      yaw: ((pl?.yaw || 0) * 180) / Math.PI,
      timeOfDay: ctx.world?.time ?? 7.5,
      fromLanding: typeof document !== 'undefined' && document.body.classList.contains('landing'),
    };

    if (ctx.ui?.menuOpen) ctx.ui.closeMenu();
    active = true;
    stage.visible = true;
    if (typeof document !== 'undefined') document.body.classList.add('aw-prologue-open');

    // Pure WebAudio prologue.mp3 playback via music.js (works natively on Desktop, Mobile & Meta Quest VR!)
    ctx.audio?.setBgmDuck?.(false);
    ctx.audio?.music?.kick?.();

    enterScene(idx, beat);
    return true;
  }

  function stop({ startGame = false } = {}) {
    if (!active) return false;
    active = false;
    stage.visible = false;
    if (vrPanel) vrPanel.mesh.visible = false;
    ctx.audio?.voices?.stop?.();
    clearStage();
    if (typeof document !== 'undefined') document.body.classList.remove('aw-prologue-open');

    if (G?.quest?.flags) {
      G.quest.flags.prologueSeen = 1;
      G.requestSave?.(false);
    }
    // Seamlessly transition WebAudio BGM from prologue.mp3 back to world music
    ctx.audio?.music?.kick?.();

    if (startGame) {
      const sp = ctx.world?.spawnPoints?.player;
      if (sp && ctx.player?.teleport) ctx.player.teleport(sp.x, sp.z, sp.yaw ?? 0);
      if (ctx.world?.setTimeOfDay) ctx.world.setTimeOfDay(7.25);
      if (savedState?.fromLanding && typeof document !== 'undefined') {
        const pcBtn = document.getElementById('pc-preview');
        if (pcBtn) pcBtn.click();
      }
    } else if (savedState) {
      if (ctx.world?.setTimeOfDay) ctx.world.setTimeOfDay(savedState.timeOfDay);
      if (ctx.player?.teleport) ctx.player.teleport(savedState.x, savedState.z, savedState.yaw);
    }
    savedState = null;
    ctx.events?.emit?.('prologue:end', { startGame });
    return true;
  }

  function next() {
    if (!active) return;
    const sc = currentScene();
    if (beatIdx < sc.beats.length - 1) {
      enterBeat(beatIdx + 1);
    } else if (sceneIdx < PROLOGUE_SCENES.length - 1) {
      enterScene(sceneIdx + 1, 0);
    } else {
      stop({ startGame: true });
    }
  }

  function prev() {
    if (!active) return;
    if (beatIdx > 0) {
      enterBeat(beatIdx - 1);
    } else if (sceneIdx > 0) {
      const prevSc = PROLOGUE_SCENES[sceneIdx - 1];
      enterScene(sceneIdx - 1, prevSc.beats.length - 1);
    }
  }

  function toggleMute() {
    audioMuted = !audioMuted;
    ctx.audio?.music?.kick?.();
    emitUiState();
    return audioMuted;
  }

  function toggleAuto() {
    autoPlay = !autoPlay;
    if (autoPlay && voiceEnded && !isLastBeat()) autoTimer = 0.6;
    if (!autoPlay) autoTimer = 0;
    emitUiState();
    return autoPlay;
  }

  function update(dt) {
    if (!active || dt <= 0) return;
    sceneT += dt;
    beatT += dt;
    const sc = currentScene();
    const beat = currentBeat();
    const anc = anchorOf(sc);

    // Auto-advance naturally after character finishes speaking
    if (autoPlay && autoTimer > 0) {
      autoTimer -= dt;
      if (autoTimer <= 0) {
        autoTimer = 0;
        next();
        return;
      }
    }

    // Animate 3D characters, smooth listener turning, and active-speaker lively gesture bob
    for (const a of actors) {
      if (a.inst && a.inst.update) a.inst.update(dt);
      const isSpk = a.def.id === beat.speaker;
      const diff = ((a.targetYaw - a.curYaw + 540) % 360) - 180;
      a.curYaw += diff * (1 - Math.exp(-dt * 5.5));
      a.holder.rotation.y = -(a.curYaw * DEG);
      // Expressive subtle nod/breath bounce while speaking
      const spkBob = isSpk && !voiceEnded ? Math.abs(Math.sin(beatT * 6.5)) * 0.045 : 0;
      a.holder.position.y = a.baseY + spkBob;
      if (a.halo && a.halo.visible) {
        const s = 1 + Math.sin(beatT * 4.5) * 0.06;
        a.halo.scale.set(s, s, 1);
      }
    }

    if (speakerTag) {
      speakerTag.position.y += Math.sin(beatT * 3.2) * 0.0008;
    }

    for (const p of props) {
      if (p.kind === 'spin') p.mesh.rotation.y += dt * (p.speed || 1);
      else if (p.kind === 'ring') {
        p.mesh.rotation.z += dt * 1.1;
        p.mesh.position.y = p.baseY + Math.sin(sceneT * 2.2 + p.phase) * 0.25;
      }
    }

    // Ambient particles & high stormy sky lightning
    fxTimer -= dt;
    if (fxTimer <= 0) {
      fxTimer = sc.portal ? 0.95 : 1.6;
      const ay = heightAt(ctx, anc.x, anc.z);
      fx(ctx, sc.fxKind || 'petal', _v.set(anc.x + (Math.random() - 0.5) * 3, ay + 2.2, anc.z + (Math.random() - 0.5) * 3), {
        count: sc.portal ? 16 : 10, color: sc.fxColor, speed: sc.portal ? 3.0 : 1.5, life: 3.0,
      });
      if (sc.portal && Math.random() < 0.35) {
        flash(ctx, _v.set(anc.x, ay + 7.2, anc.z - 1), { color: 0xff3b5c, size: 5, life: 0.22 });
      }
    }

    // Smooth speaker-framing camera on Desktop PC (in Meta Quest VR the user looks around freely 360°!)
    const vr = !!(ctx.flags?.xr || ctx.renderer?.xr?.isPresenting);
    if (!vr && ctx.input?.virtual?.setLook) {
      const yawDiff = ((targetCamYaw - curCamYaw + 540) % 360) - 180;
      curCamYaw += yawDiff * (1 - Math.exp(-dt * 2.8));
      const sway = Math.sin(sceneT * 0.32) * 2.2;
      const bob = Math.sin(sceneT * 0.22) * 1.0;
      ctx.input.virtual.setLook(curCamYaw + sway, (sc.camPitch || -10) + bob);
    }

    // Meta Quest VR floating 3D conversation board & intuitive controller inputs
    if (vr && vrPanel) {
      _h.copy(ctx.input.head.pos);
      const yaw = ctx.input.head.yaw || 0;
      _t.set(_h.x + Math.sin(yaw) * 1.75, _h.y - 0.44, _h.z - Math.cos(yaw) * 1.75);
      if (!vrPanel.mesh.visible) vrPanel.mesh.position.copy(_t);
      vrPanel.mesh.position.lerp(_t, 1 - Math.exp(-dt / 0.22));
      vrPanel.mesh.lookAt(_h);
      vrPanel.mesh.visible = true;

      if (vrInputCool > 0) vrInputCool -= dt;
      if (vrInputCool <= 0 && ctx.input?.justPressed) {
        if (ctx.input.justPressed('triggerR') || ctx.input.justPressed('a')) { vrInputCool = 0.32; next(); }
        else if (ctx.input.justPressed('triggerL')) { vrInputCool = 0.32; prev(); }
        else if (ctx.input.justPressed('x')) { vrInputCool = 0.32; toggleAuto(); }
        else if (ctx.input.justPressed('b')) { vrInputCool = 0.32; stop({ startGame: false }); }
      }
    } else if (vrPanel) {
      vrPanel.mesh.visible = false;
    }
  }

  ctx.loop?.addHook?.('prologue', (dt) => update(dt), 'pre');
  ctx.events?.on?.('settings:change', (p) => { if (active && p?.key === 'lang') { updateSpeakerSpotlight(); emitUiState(); } });

  return {
    scenes: PROLOGUE_SCENES,
    get active() { return active; },
    get sceneIdx() { return sceneIdx; },
    get beatIdx() { return beatIdx; },
    get muted() { return audioMuted; },
    get autoPlay() { return autoPlay; },
    start,
    stop,
    goTo: (i) => enterScene(i, 0),
    next,
    prev,
    toggleMute,
    toggleAuto,
    update,
  };
}
