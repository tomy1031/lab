// js/game/prologue.js — Real-Time 3D Spatial Opening Prologue (PC 3D & Meta Quest VR).
// Stages 4 live animated 3D scenes right across Yura Island (Greenfield Square, Night Raid,
// Moonlit Lake Pier, Awakening Hill Sunrise) with real rigged 3D characters, dynamic sky/time,
// 3D particles & lighting, floating VR cinema board, and the user's audio/prologue.mp3 theme!
import * as THREE from 'three';
import { heightAt, fx, flash } from './util.js';
import { isEn } from '../core/i18n.js';
import { makePanel, card, text, C, wrap } from '../ui/text.js';

const DEG = Math.PI / 180;

export const PROLOGUE_SCENES = [
  {
    id: 'quiet_town',
    timeOfDay: 10.4,
    anchor: { x: -24.0, z: 461.0 },
    camDist: 4.6,
    camYaw: -28, // looking NW into open Greenfield Town plaza (Blacksmith, cottages & windmills; zero NPC photobombing!)
    camPitch: -11,
    panAmp: 8,
    lightIntensity: 0, // crisp natural morning sun, zero whiteout
    fxKind: 'petal',
    fxColor: 0xfff0b8,
    era: { ja: 'プロローグ 1 / 4 · 一年前のミドリノ町（朝）', en: 'PROLOGUE 1 / 4 · ONE YEAR AGO IN GREENFIELD TOWN' },
    title: { ja: '穏やかだった、いつもの毎日', en: 'Quiet Days in Greenfield Town' },
    text: {
      ja: '緑の草原に囲まれたユラ島。南の「ミドリノ町」には、鍛冶屋のガンド爺、宿屋のハナ、そして薬草と焼きたてパンが自慢の幼なじみ・ミナが暮らしていた。',
      en: 'On peaceful Yura Island, you lived as a young guard in Greenfield Town alongside blacksmith Old Gando, innkeeper Hana, and your childhood friend Mina.',
    },
    speaker: { ja: 'ミナ（幼なじみ）', en: 'Mina (Childhood Friend)' },
    quote: {
      ja: '「今日も気持ちいい風だね！　稽古が終わったら、町の広場で焼きたてのパンを一緒に食べようね」',
      en: '"What a lovely breeze today! Once your sword practice is done, let\'s share fresh bread in the square!"',
    },
    // offset = [right, forward] relative to camera yaw; yaw = relative offset from facing camera (0 = straight at camera)
    actors: [
      { key: 'char_oracle', offset: [0.0, 0.0], yaw: 0, scale: 1.05, clip: 'Idle', halo: 0xffe394 },
      { key: 'char_smith', offset: [-1.65, -0.55], yaw: -22, scale: 1.05, clip: 'Idle' },
      { key: 'char_townswoman', offset: [1.65, -0.45], yaw: 22, scale: 1.02, clip: 'Idle' },
      { key: 'char_girl', offset: [-0.85, -1.75], yaw: -10, scale: 0.94, clip: 'Walk' },
    ],
  },
  {
    id: 'shadow_raid',
    timeOfDay: 21.8,
    anchor: { x: -23.0, z: 459.0 }, // open north plaza of Greenfield Town (clear of campfire & tent!) facing Barrier Tower
    camDist: 5.1,
    camYaw: 12, // looking NNE across Greenfield Square toward Barrier Tower & Lake Castle
    camPitch: -11,
    panAmp: 7,
    lightColor: 0xff4568,
    lightIntensity: 2.1,
    portal: true,
    fxKind: 'ember',
    fxColor: 0xff4d6d,
    era: { ja: 'プロローグ 2 / 4 · 嵐の夜', en: 'PROLOGUE 2 / 4 · THE NIGHT OF THE ATTACK' },
    title: { ja: '影の王の襲撃と、さらわれたミナ', en: 'The Shadow King\'s Raid' },
    text: {
      ja: 'ある嵐の夜、魔物を率いた「影の王」が湖の城を占拠。4つの塔に結界を張って橋を閉ざし、町のみんなをかばったミナを連れ去ってしまった。',
      en: 'One stormy night, the Shadow King\'s army seized Lake Castle, sealed the bridge with four Barrier Towers, and carried Mina away when she shielded the townsfolk.',
    },
    speaker: { ja: 'ガンド爺（町の鍛冶屋）', en: 'Old Gando (Town Blacksmith)' },
    quote: {
      ja: '「みんな、町の柵の中へ逃げろ！　……くそっ、ミナが湖の城へ連れ去られたぞ！」',
      en: '"Everyone, get behind the town gates! ...Damn it—they took Mina straight to Lake Castle!"',
    },
    actors: [
      { key: 'char_oracle', offset: [0.0, -0.2], yaw: 0, scale: 1.06, clip: 'Idle', halo: 0xff4b6e },
      { key: 'char_knight', offset: [-1.45, -1.1], yaw: -18, scale: 1.16, clip: 'Walk', shadow: true, color: 0xff2b55 },
      { key: 'char_knight', offset: [1.45, -1.15], yaw: 18, scale: 1.16, clip: 'Walk', shadow: true, color: 0x9b2bff },
      { key: 'char_guard', offset: [0.0, -2.0], yaw: 0, scale: 1.24, clip: 'Idle', shadow: true, color: 0xff1f44 },
      { key: 'char_smith', offset: [-2.1, 0.9], yaw: -140, scale: 1.02, clip: 'Idle' },
      { key: 'char_guard', offset: [2.05, 0.95], yaw: 140, scale: 1.02, clip: 'Idle' },
    ],
  },
  {
    id: 'bridge_recovery',
    timeOfDay: 23.4,
    anchor: { x: 0.0, z: 156.5 }, // clear lakeside pier past the well, overlooking Mirror Lake, snowy peaks & aurora
    camDist: 4.5,
    camYaw: 0,
    camPitch: -11,
    panAmp: 8,
    lightColor: 0x5ceeff,
    lightIntensity: 1.25,
    healingCircle: true,
    fxKind: 'shard',
    fxColor: 0x7ef2ff,
    era: { ja: 'プロローグ 3 / 4 · 石橋の防衛戦と一年の眠り', en: 'PROLOGUE 3 / 4 · THE STAND ON THE BRIDGE' },
    title: { ja: 'みんなを守って倒れたあの日', en: 'Falling to Protect Everyone' },
    text: {
      ja: 'あなたは町のみんなを逃がすため、橋の上にひとり踏みとどまって魔物の先鋒を撃退。深い傷を負って倒れ、丘の上で1年間ずっと休養し続けていた。',
      en: 'You held the stone bridge alone so everyone could escape, drove back the vanguard, and collapsed wounded—resting for a full year while Towa and Hana cared for you.',
    },
    speaker: { ja: 'ハナ（ミドリノ町の宿屋）', en: 'Hana (Greenfield Innkeeper)' },
    quote: {
      ja: '「……よかった、やっと目が覚めたのね。一年もの間、ずっと心配していたのよ。もう焦らなくて大丈夫だからね」',
      en: '"...Thank goodness, you finally woke up. We worried about you for a whole year. Take it one step at a time—you\'re safe now."',
    },
    actors: [
      { key: 'char_mage', offset: [-1.1, -0.2], yaw: -22, scale: 0.98, clip: 'Idle', halo: 0x5ceeff },
      { key: 'char_townswoman', offset: [1.15, -0.25], yaw: 22, scale: 1.02, clip: 'Idle' },
      { key: 'char_fisherman', offset: [-2.25, -1.0], yaw: -35, scale: 1.0, clip: 'Idle' },
    ],
  },
  {
    id: 'awakening_morning',
    timeOfDay: 9.2, // crisp golden morning sky with sun cleanly out of the actors' faces
    useSpawn: true, // exact Awakening Hill player spawn framed by the stone pillars overlooking Greenfield Town!
    camDist: 4.7,
    camYaw: 0,
    camPitch: -10,
    panAmp: 9,
    lightIntensity: 0, // crisp natural morning sun, zero whiteout
    fxKind: 'petal',
    fxColor: 0xa6ffdb,
    era: { ja: 'プロローグ 4 / 4 · そして今日、目覚めの朝', en: 'PROLOGUE 4 / 4 · THIS MORNING' },
    title: { ja: '剣と魔法を手に、ミナを救い出そう', en: 'Sword, Magic, and the Journey Ahead' },
    text: {
      ja: '5つの町は結界に守られ、冒険者ギルドや道具・武器屋も開いている。剣・魔法・愛馬とともに強くなり、4つの結界塔を解放してミナを救い出そう！',
      en: 'Five monster-free towns await with Adventurers\' Guilds and Shops. Take up sword, magic, and horse—grow stronger, unlock the four Barrier Towers, and bring Mina home!',
    },
    speaker: { ja: 'レオン（冒険者ギルド団長）', en: 'Leon (Adventurers\' Guild Master)' },
    quote: {
      ja: '「おかえり！　準備ができたらギルドとお店に寄ってくれ。剣も魔法もレベルアップも、俺たちがしっかり支えるぜ！」',
      en: '"Welcome back! Stop by the Guild and Shop whenever you\'re ready—we\'ll help you gear up, level up, and bring Mina back!"',
    },
    actors: [
      { key: 'char_knight', offset: [-1.3, -0.25], yaw: -18, scale: 1.06, clip: 'Idle', halo: 0xffe394 },
      { key: 'char_mage', offset: [0.0, -0.95], yaw: 0, scale: 0.98, clip: 'Idle' },
      { key: 'char_merchant', offset: [1.25, -0.25], yaw: 18, scale: 1.02, clip: 'Idle' },
      { key: 'horse', offset: [2.45, -1.15], yaw: 52, scale: 1.28, clip: 'Idle' },
    ],
  },
];

export function createPrologue(ctx, G) {
  const stage = new THREE.Group();
  stage.name = 'game:prologue-3d';
  stage.visible = false;
  if (ctx.scene) ctx.scene.add(stage);

  // Floating 3D subtitle board for Meta Quest VR immersion (hidden on desktop)
  let vrPanel = null;
  try {
    vrPanel = makePanel(ctx, 960, 270, 1.38, { mipmaps: false, renderOrder: 76, depthTest: false });
    vrPanel.mesh.name = 'ui:prologue-vr-board';
    vrPanel.mesh.visible = false;
    if (ctx.scene) ctx.scene.add(vrPanel.mesh);
  } catch { /* headless / stub */ }

  let active = false;
  let sceneIdx = 0;
  let sceneT = 0;
  let fxTimer = 0;
  let actors = [];
  let props = [];
  let savedState = null; // { x, z, yaw, timeOfDay, wasPaused, pauseReason, fromMode }
  let audioMuted = false;
  let fadeTimer = null;
  let vrInputCool = 0;

  const _h = new THREE.Vector3();
  const _v = new THREE.Vector3();
  const _t = new THREE.Vector3();

  function getAudioEl() {
    return typeof document !== 'undefined' ? document.getElementById('aw-pro-audio') : null;
  }

  function fadeAudio(targetVol, ms, onDone) {
    const a = getAudioEl();
    if (!a) { if (onDone) onDone(); return; }
    clearInterval(fadeTimer);
    const steps = 16;
    const startVol = a.volume;
    let n = 0;
    fadeTimer = setInterval(() => {
      n++;
      const k = Math.min(1, n / steps);
      a.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * k));
      if (k >= 1) { clearInterval(fadeTimer); if (onDone) onDone(); }
    }, Math.max(15, ms / steps));
  }

  function clearStage() {
    while (stage.children.length) stage.remove(stage.children[0]);
    actors = [];
    props = [];
  }

  function anchorOf(sc) {
    if (sc.useSpawn && ctx.world?.spawnPoints?.player) {
      const sp = ctx.world.spawnPoints.player;
      const yawRad = (sp.yaw || 0) * DEG;
      // Place actors 4.6 m in front of the player's Awakening Hill spawn
      return {
        x: sp.x + Math.sin(yawRad) * 4.6,
        z: sp.z - Math.cos(yawRad) * 4.6,
        camX: sp.x,
        camZ: sp.z,
        camYaw: sp.yaw || 0,
      };
    }
    const yawRad = (sc.camYaw || 0) * DEG;
    return {
      x: sc.anchor.x,
      z: sc.anchor.z,
      camX: sc.anchor.x - Math.sin(yawRad) * (sc.camDist || 6),
      camZ: sc.anchor.z + Math.cos(yawRad) * (sc.camDist || 6),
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

    // Only add key light on night/twilight scenes (daytime scenes stay crisp under natural sun!)
    if ((sc.lightIntensity ?? 0) > 0) {
      const [lx, lz] = localToWorld(0, 1.3);
      const light = new THREE.PointLight(sc.lightColor || 0xffe4a8, sc.lightIntensity, 16, 1.8);
      light.position.set(lx, ay + 3.0, lz);
      stage.add(light);
      props.push({ kind: 'light', mesh: light });
    }

    if (sc.portal) {
      // Dramatic swirling dark-crimson abduction vortex right behind Mina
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
      // Gentle luminous cyan-gold healing ward + hero sword planted upright in the ground
      const [cx, cz] = localToWorld(0, -0.2);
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
      swordGroup.position.set(cx, ay, cz);
      swordGroup.rotation.z = 0.08;
      stage.add(swordGroup);
      props.push({ kind: 'static', mesh: swordGroup });
    }
  }

  function drawVrBoard() {
    if (!vrPanel) return;
    const sc = PROLOGUE_SCENES[sceneIdx];
    const L = isEn(ctx) ? 'en' : 'ja';
    const g = vrPanel.g, W = vrPanel.w, H = vrPanel.h;
    g.clearRect(0, 0, W, H);
    card(g, 6, 6, W - 12, H - 12, 12, 'rgba(8, 12, 22, 0.92)', C.goldLine, true);
    g.fillStyle = C.gold;
    g.fillRect(6, 18, 7, H - 36);
    text(g, sc.era[L], 32, 38, { size: 18, weight: 700, color: C.cyan });
    text(g, sc.title[L], 32, 72, { size: 28, weight: 800, color: C.goldBright, serif: true, maxW: W - 180 });
    text(g, `${sceneIdx + 1} / ${PROLOGUE_SCENES.length}`, W - 32, 42, { size: 20, weight: 700, align: 'right', color: C.gold });

    const lines = wrap(g, sc.text[L], W - 64, 21, 500).slice(0, 2);
    lines.forEach((ln, i) => text(g, ln, 32, 112 + i * 30, { size: 21, color: '#f5f0e4', weight: 500 }));

    text(g, `${sc.speaker[L]}  ${sc.quote[L]}`, 32, 188, { size: 20, weight: 700, color: C.goldBright, maxW: W - 64 });
    const navHint = sceneIdx >= PROLOGUE_SCENES.length - 1
      ? (L === 'en' ? 'Trigger / A: Wake Up & Start Adventure   ·   B: Back' : 'トリガー / A：この丘から冒険をはじめる   ·   B：戻る')
      : (L === 'en' ? 'Trigger / A: Next Scene   ·   B: Close' : 'トリガー / A：次のシーンへ   ·   B：閉じる');
    text(g, navHint, 32, H - 22, { size: 18, weight: 700, color: C.cyan });
    vrPanel.flush();
  }

  function emitUiState() {
    const sc = PROLOGUE_SCENES[sceneIdx];
    const L = isEn(ctx) ? 'en' : 'ja';
    drawVrBoard();
    ctx.events?.emit?.('prologue:scene', {
      active,
      idx: sceneIdx,
      total: PROLOGUE_SCENES.length,
      muted: audioMuted,
      era: sc.era[L],
      title: sc.title[L],
      text: sc.text[L],
      speaker: sc.speaker[L],
      quote: sc.quote[L],
    });
  }

  function enterScene(i) {
    sceneIdx = Math.max(0, Math.min(PROLOGUE_SCENES.length - 1, i | 0));
    sceneT = 0;
    fxTimer = 0.1;
    clearStage();

    const sc = PROLOGUE_SCENES[sceneIdx];
    const anc = anchorOf(sc);
    const ax = anc.x, az = anc.z;
    const ay = heightAt(ctx, ax, az);

    // Move camera/rig right into the real 3D location!
    if (ctx.world?.setTimeOfDay) ctx.world.setTimeOfDay(sc.timeOfDay);
    if (ctx.player?.teleport) {
      ctx.player.teleport(anc.camX, anc.camZ, anc.camYaw);
    } else if (ctx.rig) {
      const cy = heightAt(ctx, anc.camX, anc.camZ);
      ctx.rig.position.set(anc.camX, cy, anc.camZ);
    }
    if (!ctx.flags?.xr && ctx.input?.virtual?.setLook) {
      ctx.input.virtual.setLook(anc.camYaw, sc.camPitch || 0);
    }

    // Ensure town buildings around this location stream in immediately
    try { ctx.world?.update?.(0.016, ctx); } catch {}

    buildStageProps(sc, ax, ay, az, anc.camYaw);

    const yr = (anc.camYaw || 0) * DEG;
    const sinY = Math.sin(yr), cosY = Math.cos(yr);
    const pf = ctx.world?.polyfork;
    for (const a of sc.actors) {
      const px = ax + a.offset[0] * cosY - a.offset[1] * sinY;
      const pz = az + a.offset[0] * sinY + a.offset[1] * cosY;
      const py = heightAt(ctx, px, pz);
      const holder = new THREE.Group();
      holder.position.set(px, py, pz);
      holder.rotation.y = -(((anc.camYaw || 0) + 180 + (a.yaw || 0)) * DEG);
      stage.add(holder);

      if (a.halo) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.55, 0.78, 24).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: a.halo, transparent: true, opacity: 0.52,
            side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
          })
        );
        ring.position.y = 0.06;
        holder.add(ring);
      }

      const entry = { def: a, holder, inst: null, pos: new THREE.Vector3(px, py, pz) };
      const spawnNow = () => {
        if (!pf) return null;
        return a.shadow
          ? pf.spawnGhost(a.key, { color: a.color || 0xff2b55, opacity: 0.84, clip: a.clip || 'Idle', scale: a.scale || 1 })
          : pf.spawnAnimated(a.key, { clip: a.clip || 'Idle', scale: a.scale || 1 });
      };

      const inst = spawnNow();
      if (inst) {
        entry.inst = inst;
        holder.add(inst.root);
      } else {
        const fb = makeFallbackMesh(a.color || a.halo || 0xffe394);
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

    // Gentle atmospheric particles on scene entry (no blinding white flash)
    fx(ctx, sc.fxKind || 'petal', _v.set(ax, ay + 2.4, az), { count: 24, color: sc.fxColor, speed: 1.8, life: 4 });
    emitUiState();
  }

  function start({ idx = 0 } = {}) {
    if (active) { enterScene(idx); return true; }
    // Snapshot player position & world time so exiting cleanly restores them (unless starting game on Scene 4)
    const pl = ctx.player;
    savedState = {
      x: pl?.pos?.x ?? ctx.rig?.position?.x ?? 0,
      z: pl?.pos?.z ?? ctx.rig?.position?.z ?? 510,
      yaw: ((pl?.yaw || 0) * 180) / Math.PI,
      timeOfDay: ctx.world?.time ?? 7.5,
      wasPaused: !!ctx.paused,
      pauseReason: ctx.pauseReason,
      fromLanding: document.body.classList.contains('landing'),
    };

    if (ctx.ui?.menuOpen) ctx.ui.closeMenu();
    active = true;
    stage.visible = true;
    document.body.classList.add('aw-prologue-open');

    // Pause regular world simulation gently while keeping 3D animations & world visuals alive
    ctx.audio?.setBgmDuck?.(true);

    // Play user's prologue.mp3 with smooth fade-in
    const a = getAudioEl();
    if (a) {
      a.currentTime = 0;
      a.muted = audioMuted;
      a.volume = 0.02;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
      if (!audioMuted) fadeAudio(0.65, 900);
    }

    enterScene(idx);
    return true;
  }

  function stop({ startGame = false } = {}) {
    if (!active) return false;
    active = false;
    stage.visible = false;
    if (vrPanel) vrPanel.mesh.visible = false;
    clearStage();
    document.body.classList.remove('aw-prologue-open');

    // Fade out prologue.mp3 cleanly and restore world BGM
    const a = getAudioEl();
    if (a && !a.paused) {
      fadeAudio(0, 350, () => { try { a.pause(); } catch {} });
    }
    ctx.audio?.setBgmDuck?.(false);

    if (startGame) {
      // Keep the player standing right on Awakening Hill at golden morning sunrise!
      const sp = ctx.world?.spawnPoints?.player;
      if (sp && ctx.player?.teleport) ctx.player.teleport(sp.x, sp.z, sp.yaw ?? 0);
      if (ctx.world?.setTimeOfDay) ctx.world.setTimeOfDay(7.25);
      if (savedState?.fromLanding) {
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
    if (sceneIdx < PROLOGUE_SCENES.length - 1) enterScene(sceneIdx + 1);
    else stop({ startGame: true });
  }

  function prev() {
    if (!active) return;
    if (sceneIdx > 0) enterScene(sceneIdx - 1);
  }

  function toggleMute() {
    audioMuted = !audioMuted;
    const a = getAudioEl();
    if (a) {
      a.muted = audioMuted;
      if (!audioMuted && a.paused && active) { a.volume = 0.65; a.play().catch(() => {}); }
    }
    emitUiState();
    return audioMuted;
  }

  function update(dt) {
    if (!active || dt <= 0) return;
    sceneT += dt;
    const sc = PROLOGUE_SCENES[sceneIdx];
    const anc = anchorOf(sc);

    // Update animated 3D actors
    for (const a of actors) {
      if (a.inst && a.inst.update) a.inst.update(dt);
    }
    // Update rotating portal rings / lights
    for (const p of props) {
      if (p.kind === 'spin') p.mesh.rotation.y += dt * (p.speed || 1);
      else if (p.kind === 'ring') {
        p.mesh.rotation.z += dt * 1.1;
        p.mesh.position.y = p.baseY + Math.sin(sceneT * 2.2 + p.phase) * 0.25;
      }
    }

    // Periodic ambient 3D particles & atmospheric flashes
    fxTimer -= dt;
    if (fxTimer <= 0) {
      fxTimer = sc.portal ? 0.9 : 1.5;
      const ay = heightAt(ctx, anc.x, anc.z);
      fx(ctx, sc.fxKind || 'petal', _v.set(anc.x + (Math.random() - 0.5) * 3, ay + 2.2, anc.z + (Math.random() - 0.5) * 3), {
        count: sc.portal ? 18 : 12, color: sc.fxColor, speed: sc.portal ? 3.2 : 1.6, life: 3.0,
      });
      if (sc.portal && Math.random() < 0.35) {
        flash(ctx, _v.set(anc.x, ay + 7.2, anc.z - 1), { color: 0xff3b5c, size: 5, life: 0.22 });
      }
    }

    // Gentle cinematic camera sweep on Desktop (in VR the user looks around freely 360°!)
    const vr = !!(ctx.flags?.xr || ctx.renderer?.xr?.isPresenting);
    if (!vr && ctx.input?.virtual?.setLook) {
      const pan = Math.sin(sceneT * 0.28) * (sc.panAmp || 12);
      const bob = Math.sin(sceneT * 0.19) * 1.8;
      ctx.input.virtual.setLook((anc.camYaw || 0) + pan, (sc.camPitch || 0) + bob);
    }

    // Meta Quest VR floating 3D cinema board & controller navigation
    if (vr && vrPanel) {
      _h.copy(ctx.input.head.pos);
      const yaw = ctx.input.head.yaw || 0;
      _t.set(_h.x + Math.sin(yaw) * 1.85, _h.y - 0.42, _h.z - Math.cos(yaw) * 1.85);
      if (!vrPanel.mesh.visible) vrPanel.mesh.position.copy(_t);
      vrPanel.mesh.position.lerp(_t, 1 - Math.exp(-dt / 0.24));
      vrPanel.mesh.lookAt(_h);
      vrPanel.mesh.visible = true;

      if (vrInputCool > 0) vrInputCool -= dt;
      if (vrInputCool <= 0 && ctx.input?.justPressed) {
        if (ctx.input.justPressed('triggerR') || ctx.input.justPressed('a')) { vrInputCool = 0.35; next(); }
        else if (ctx.input.justPressed('b')) { vrInputCool = 0.35; stop({ startGame: false }); }
        else if (ctx.input.justPressed('triggerL')) { vrInputCool = 0.35; prev(); }
      }
    } else if (vrPanel) {
      vrPanel.mesh.visible = false;
    }
  }

  // Register in main loop pre-hook so 3D prologue animates even on the Title Screen or when paused!
  ctx.loop?.addHook?.('prologue', (dt) => update(dt), 'pre');
  ctx.events?.on?.('settings:change', (p) => { if (active && p?.key === 'lang') emitUiState(); });

  return {
    scenes: PROLOGUE_SCENES,
    get active() { return active; },
    get sceneIdx() { return sceneIdx; },
    get muted() { return audioMuted; },
    start,
    stop,
    goTo: enterScene,
    next,
    prev,
    toggleMute,
    update,
  };
}
