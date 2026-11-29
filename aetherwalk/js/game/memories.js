// js/game/memories.js — Immersive 3D Spatial Memory Flashbacks (蒼風の記憶 — Memories of the Azure Wind).
// Instead of walls of text, touching a Memory Echo Pillar materializes luminous translucent 3D spectral actors
// (Polyfork animated ghosts) right in the world around you, playing out the past with particles, chimes, and
// crisp cinematic subtitles.
import * as THREE from 'three';
import { heightAt, fx, flash, emit, toast, playerPos } from './util.js';

const DEG = Math.PI / 180;

export const MEMORIES = [
  {
    id: 'mem_awakening',
    num: 'I',
    title: '目覚めの約束',
    en: 'PROMISE OF AWAKENING',
    place: '目覚めの丘・村の入口',
    region: 'meadow',
    x: -7.5, z: 504.0,
    clue: '目覚めの石舞台から風見の村へ下る小道のほとり。',
    actors: [
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [-0.9, -1.6], yaw: 140, scale: 1.02 },
      { id: 'towa', model: 'char_mage', color: 0xffd76a, offset: [1.1, -1.8], yaw: 225, scale: 0.92 },
    ],
    beats: [
      { dur: 3.8, speaker: 'アリア', en: 'ARIA', line: '……島の風が完全に止まる前に、このパラセールと剣をここに置いていくわ。', clip: { aria: 'Idle', towa: 'Walk' }, fx: 'shard' },
      { dur: 3.8, speaker: 'トワ', en: 'TOWA', line: 'お姉ちゃん、どこへ行くの！？ まだ四つの鐘も止まったままなのに！', clip: { aria: 'Idle', towa: 'Idle' }, fx: 'gust' },
      { dur: 4.4, speaker: 'アリア', en: 'ARIA', line: '大丈夫。いつか必ず、この丘で目を覚ました旅人が風を取り戻してくれるから――', clip: { aria: 'Walk', towa: 'Idle' }, fx: 'petal' },
    ],
  },
  {
    id: 'mem_forge',
    num: 'II',
    title: '最後の鍛造',
    en: 'THE LAST FORGING',
    place: '風見の村・鍛冶場前',
    region: 'meadow',
    x: -36.5, z: 463.5,
    clue: '風見の村、ガンド爺の鍛冶場のすぐそば。',
    actors: [
      { id: 'gando', model: 'char_smith', color: 0xffb347, offset: [-1.1, -1.5], yaw: 110, scale: 1.0 },
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [0.9, -1.6], yaw: 250, scale: 1.02 },
      { id: 'kuro', model: 'char_guard', color: 0x9fd0ff, offset: [0.0, -2.7], yaw: 180, scale: 1.0 },
    ],
    beats: [
      { dur: 3.8, speaker: 'ガンド爺', en: 'GANDO', line: 'アリア、この剣は走る勢いを力に変える。だがお前一人じゃ危険すぎるぞ。', clip: { gando: 'Idle', aria: 'Idle', kuro: 'Idle' }, fx: 'ember' },
      { dur: 3.8, speaker: 'アリア', en: 'ARIA', line: '村のみんなが逃げる時間さえ稼げればいいの。焚き火の明かりを絶やさないで。', clip: { gando: 'Idle', aria: 'Walk', kuro: 'Idle' }, fx: 'shard' },
      { dur: 4.2, speaker: 'ガンド爺', en: 'GANDO', line: '……必ず戻ってこいよ。お前の剣は、ここでいつまでも待ってるからな。', clip: { gando: 'Walk', aria: 'Idle', kuro: 'Idle' }, fx: 'ember' },
    ],
  },
  {
    id: 'mem_forest',
    num: 'III',
    title: '大樹の誓い',
    en: 'OATH OF THE ELDER TREE',
    place: '木漏れ日の集落・古祠前',
    region: 'forest',
    x: -310.5, z: 34.5,
    clue: '囁きの森、木漏れ日の集落の古祠の前。',
    actors: [
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [-1.1, -1.8], yaw: 120, scale: 1.02 },
      { id: 'sera', model: 'char_dryad', color: 0x8fd98a, offset: [1.1, -1.8], yaw: 240, scale: 0.98 },
      { id: 'stag', model: 'stag', color: 0x7fe9ff, offset: [0.0, -3.4], yaw: 180, scale: 1.1 },
    ],
    beats: [
      { dur: 3.8, speaker: 'セラ', en: 'SERA', line: '森の動物たちまで怯えています。空の大きな輪は、どうして壊れてしまったのですか？', clip: { aria: 'Idle', sera: 'Idle', stag: 'Idle' }, fx: 'petal' },
      { dur: 4.0, speaker: 'アリア', en: 'ARIA', line: 'あれはただの災難じゃないの……壊れた輪の心臓が、湖の奥で独りぼっちで泣いているの。', clip: { aria: 'Idle', sera: 'Idle', stag: 'Walk' }, fx: 'shard' },
      { dur: 4.2, speaker: 'アリア', en: 'ARIA', line: '森の鐘がもう一度鳴る日、大樹の鹿がきっと真実への道を照らしてくれるわ。', clip: { aria: 'Walk', sera: 'Idle', stag: 'Idle' }, fx: 'gust' },
    ],
  },
  {
    id: 'mem_canyon',
    num: 'IV',
    title: '茜の別れ',
    en: 'CRIMSON PARTING',
    place: '茜の隊商宿・広場',
    region: 'canyon',
    x: 334.5, z: 24.5,
    clue: '茜の峡谷、隊商宿の焚き火と市場のあいだ。',
    actors: [
      { id: 'ruka', model: 'char_merchant', color: 0xffc46a, offset: [-1.3, -1.7], yaw: 115, scale: 1.0 },
      { id: 'zaji', model: 'char_climber', color: 0xff8f5a, offset: [1.2, -1.7], yaw: 245, scale: 1.0 },
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [0.0, -2.5], yaw: 180, scale: 1.02 },
    ],
    beats: [
      { dur: 3.6, speaker: 'ルカ', en: 'RUKA', line: 'アリア！ 隊商のみんなはまだ谷を抜けきっていないんだ！', clip: { ruka: 'Walk', zaji: 'Idle', aria: 'Idle' }, fx: 'dust' },
      { dur: 3.8, speaker: 'ザジ', en: 'ZAJI', line: '俺が崖の上から見張って道を作る。あんたは湖へ向かってくれ！', clip: { ruka: 'Idle', zaji: 'Run', aria: 'Idle' }, fx: 'gust' },
      { dur: 4.2, speaker: 'アリア', en: 'ARIA', line: 'みんなの明かりを守って……私は湖の奥で、暴走した心臓を止めてくる！', clip: { ruka: 'Idle', zaji: 'Idle', aria: 'Run' }, fx: 'shard' },
    ],
  },
  {
    id: 'mem_peaks',
    num: 'V',
    title: '白銀の祈り',
    en: 'SILVER VIGIL',
    place: '白銀の観測所',
    region: 'peaks',
    x: 24.5, z: -295.5,
    clue: '霜の峰、青い屋根の観測所のそば。',
    actors: [
      { id: 'yukime', model: 'char_scout', color: 0xdceeff, offset: [-1.0, -1.8], yaw: 130, scale: 1.0 },
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [1.0, -1.8], yaw: 230, scale: 1.02 },
    ],
    beats: [
      { dur: 3.8, speaker: 'ユキメ', en: 'YUKIME', line: '四つの鐘が止まれば、島の時間もやがて凍りついてしまいます……。', clip: { yukime: 'Idle', aria: 'Idle' }, fx: 'gust' },
      { dur: 4.0, speaker: 'アリア', en: 'ARIA', line: '凍りついても、記憶は風に溶けて残る。誰かが歩き、登り、翔ぶ限り。', clip: { yukime: 'Idle', aria: 'Walk' }, fx: 'petal' },
      { dur: 4.4, speaker: 'アリア', en: 'ARIA', line: 'その旅人が来たら伝えて――『凪の心臓を倒すな、風で抱きしめて』と。', clip: { yukime: 'Idle', aria: 'Idle' }, fx: 'shard' },
    ],
  },
  {
    id: 'mem_pier',
    num: 'VI',
    title: '凪の真実',
    en: 'TRUTH OF THE STILLHEART',
    place: '祈りの桟橋',
    region: 'lake',
    x: 3.5, z: 145.0,
    clue: '鏡の湖を見渡す祈りの桟橋のたもと。',
    actors: [
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [0.0, -2.2], yaw: 0, scale: 1.05 },
      { id: 'knight', model: 'char_knight', color: 0xffd76a, offset: [-1.4, -2.5], yaw: 45, scale: 1.0 },
    ],
    beats: [
      { dur: 3.8, speaker: 'アリア', en: 'ARIA', line: '……これが最後の記憶。聞こえているのね、新しい風渡り。', clip: { aria: 'Idle', knight: 'Idle' }, fx: 'shard' },
      { dur: 4.2, speaker: 'アリア', en: 'ARIA', line: '湖の向こうにいる『凪の心臓』は、砕けた天環の欠片。風が途絶えて寂しかっただけ。', clip: { aria: 'Walk', knight: 'Idle' }, fx: 'petal' },
      { dur: 4.6, speaker: 'アリア', en: 'ARIA', line: '四つの鐘を鳴らし、みんなの声とあなたの歩みで、もう一度あの子に風を届けて――', clip: { aria: 'Idle', knight: 'Idle' }, fx: 'gust' },
    ],
  },
];

export function createMemories(ctx, G) {
  const root = new THREE.Group();
  root.name = 'game:memories';
  if (ctx.scene) ctx.scene.add(root);

  const stageGroup = new THREE.Group();
  stageGroup.name = 'game:memory-stage';
  root.add(stageGroup);

  const _p = new THREE.Vector3(), _v = new THREE.Vector3();
  const pillars = [];
  let nearMem = null;
  let active = null; // { def, beatIdx, beatT, actors, fxT, anchorPos, anchorYaw }
  let fxClock = 0;

  const foundSet = () => {
    const f = G.quest ? G.quest.flags : {};
    if (!Array.isArray(f.memories)) f.memories = [];
    return f.memories;
  };
  const isFound = (id) => foundSet().includes(id);

  // Build luminous Memory Echo Pillars in the world
  const ringGeo = new THREE.TorusGeometry(0.95, 0.032, 6, 28);
  ringGeo.rotateX(Math.PI / 2);
  const coreGeo = new THREE.OctahedronGeometry(0.24, 0);
  const beamGeo = new THREE.CylinderGeometry(0.18, 0.72, 7.5, 12, 1, true);

  function buildPillars() {
    for (const p of pillars) p.group.removeFromParent();
    pillars.length = 0;
    for (const def of MEMORIES) {
      const y = heightAt(ctx, def.x, def.z);
      const g = new THREE.Group();
      g.position.set(def.x, y, def.z);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x5ceeff, transparent: true, opacity: 0.16,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 3.75;
      g.add(beam);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffd76a, transparent: true, opacity: 0.72,
        depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.12;
      g.add(ring);

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0x8ef3ff, transparent: true, opacity: 0.9,
        depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 1.45;
      g.add(core);

      root.add(g);
      pillars.push({ def, group: g, beam, beamMat, ring, ringMat, core, coreMat, y });
    }
  }

  function clearStage() {
    while (stageGroup.children.length) stageGroup.remove(stageGroup.children[0]);
  }

  function makeFallbackGhost(color) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.35, 8), mat);
    body.position.y = 0.7;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mat);
    head.position.y = 1.55;
    g.add(body, head);
    return { root: g, ghostMat: mat, play() {}, update() {} };
  }

  function play(id, { replay = false } = {}) {
    const def = MEMORIES.find((m) => m.id === id);
    if (!def) return false;
    if (active) stop(false);

    clearStage();
    playerPos(ctx, _p);
    // Anchor the spectral scene right in front of the player (if replaying from menu) or at the pillar itself
    const distToPillar = Math.hypot(_p.x - def.x, _p.z - def.z);
    const usePlayerFront = replay || distToPillar > 12;
    const yaw = ctx.input?.head?.yaw ?? (ctx.player?.yaw || 0);
    const ax = usePlayerFront ? _p.x + Math.sin(yaw) * 4.2 : def.x;
    const az = usePlayerFront ? _p.z - Math.cos(yaw) * 4.2 : def.z;
    const ay = heightAt(ctx, ax, az);
    const baseYaw = usePlayerFront ? (yaw / DEG + 180) % 360 : 0;

    const pf = ctx.world && ctx.world.polyfork;
    const actors = [];

    // Ground memory halo right under the spectral scene
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.35, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x5ceeff, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    );
    halo.position.set(ax, ay + 0.08, az);
    stageGroup.add(halo);

    for (const a of def.actors) {
      const rad = baseYaw * DEG;
      const ox = a.offset[0] * Math.cos(rad) - a.offset[1] * Math.sin(rad);
      const oz = a.offset[0] * Math.sin(rad) + a.offset[1] * Math.cos(rad);
      const px = ax + ox, pz = az + oz;
      const py = heightAt(ctx, px, pz);

      const holder = new THREE.Group();
      holder.position.set(px, py, pz);
      holder.rotation.y = -((a.yaw + baseYaw) * DEG);
      stageGroup.add(holder);

      const entry = { def: a, holder, ghost: null, pos: new THREE.Vector3(px, py, pz) };
      if (pf) {
        const g = pf.spawnGhost(a.model, { color: a.color, opacity: 0.62, clip: 'Idle', scale: a.scale || 1 });
        if (g) {
          entry.ghost = g;
          holder.add(g.root);
        } else {
          // Spawn fallback and upgrade if model loads mid-scene
          const fb = makeFallbackGhost(a.color);
          entry.ghost = fb;
          holder.add(fb.root);
          pf.whenLoaded(a.model, () => {
            if (!active || !active.actors.includes(entry)) return;
            const g2 = pf.spawnGhost(a.model, { color: a.color, opacity: 0.62, clip: 'Idle', scale: a.scale || 1 });
            if (g2) { holder.remove(fb.root); holder.add(g2.root); entry.ghost = g2; }
          });
        }
      } else {
        const fb = makeFallbackGhost(a.color);
        entry.ghost = fb;
        holder.add(fb.root);
      }
      actors.push(entry);
    }

    active = { def, beatIdx: -1, beatT: 0, actors, halo, anchor: new THREE.Vector3(ax, ay, az), replay };
    flash(ctx, _v.set(ax, ay + 1.8, az), { color: 0x5ceeff, size: 6, life: 0.7 });
    fx(ctx, 'petal', _v.set(ax, ay + 2.2, az), { count: 36, speed: 2.0, life: 4 });
    emit(ctx, 'memory:start', { id: def.id, num: def.num, title: def.title, en: def.en });
    advanceBeat();
    return true;
  }

  function advanceBeat() {
    if (!active) return;
    active.beatIdx++;
    active.beatT = 0;
    const beat = active.def.beats[active.beatIdx];
    if (!beat) {
      stop(true);
      return;
    }
    for (const a of active.actors) {
      const c = beat.clip && beat.clip[a.def.id];
      if (c && a.ghost && a.ghost.play) a.ghost.play(c);
    }
    if (beat.fx) {
      fx(ctx, beat.fx, _v.copy(active.anchor).setY(active.anchor.y + 1.5), { count: 22, speed: 2.2, life: 3 });
    }
    emit(ctx, 'memory:beat', {
      id: active.def.id, num: active.def.num, title: active.def.title, en: active.def.en,
      speaker: beat.speaker, speakerEn: beat.en, line: beat.line,
      i: active.beatIdx, of: active.def.beats.length,
    });
  }

  function stop(completed = false) {
    if (!active) return;
    const def = active.def;
    const wasReplay = active.replay;
    active = null;
    clearStage();
    emit(ctx, 'memory:end', { id: def.id, completed });
    if (completed) {
      const list = foundSet();
      const firstTime = !list.includes(def.id);
      if (firstTime) {
        list.push(def.id);
        G.vitals && G.vitals.addStamina(60);
        G.vitals && G.vitals.heal(4);
        emit(ctx, 'ui:title', { text: `記憶 ${def.num}「${def.title}」`, sub: `MEMORY RECOVERED · ${list.length} / ${MEMORIES.length}`, ms: 3400 });
        toast(ctx, `蒼風の記憶を取り戻した（${list.length}/${MEMORIES.length}）`, '追い風が満ちた · メニュー「記憶」でいつでも振り返れます', 'quest', 5000);
        G.requestSave && G.requestSave(true);
      } else if (wasReplay) {
        toast(ctx, `記憶「${def.title}」を振り返った`, def.en, 'info', 2500);
      }
    }
  }

  function tryInteract() {
    if (active) { advanceBeat(); return true; }
    if (nearMem) { play(nearMem.id); return true; }
    return false;
  }

  function update(dt) {
    if (ctx.world && ctx.world.isStub) return;
    if (!pillars.length) buildPillars();
    if (dt <= 0) return;
    fxClock += dt;
    playerPos(ctx, _p);

    // Animate world Memory Echo Pillars & check proximity
    let closest = null, bestD = 4.6;
    for (const p of pillars) {
      const found = isFound(p.def.id);
      const d = Math.hypot(p.def.x - _p.x, p.def.z - _p.z);
      p.group.visible = d < 170;
      if (!p.group.visible) continue;
      const isPlayingThis = !!(active && active.def.id === p.def.id);
      p.beam.visible = !isPlayingThis;
      p.core.visible = !isPlayingThis;
      p.core.rotation.y += dt * 1.4;
      p.core.position.y = 1.45 + Math.sin(fxClock * 2.2 + p.def.x) * 0.16;
      p.ring.rotation.z += dt * 0.7;
      p.ringMat.color.setHex(found ? 0x5ceeff : 0xffd76a);
      p.beamMat.opacity = (found ? 0.08 : 0.16) + 0.04 * Math.sin(fxClock * 3 + p.def.z);
      if (d < bestD) { bestD = d; closest = p.def; }
      // Auto-resonate when walking directly into an undiscovered memory pillar!
      if (!active && !found && d < 2.2) {
        play(p.def.id);
      }
    }
    if ((closest && closest.id) !== (nearMem && nearMem.id)) {
      nearMem = closest;
      emit(ctx, 'memory:near', closest ? { id: closest.id, num: closest.num, title: closest.title, en: closest.en, found: isFound(closest.id) } : { id: null });
    }

    // Active 3D Spatial Memory Flashback tick
    if (active) {
      active.beatT += dt;
      const beat = active.def.beats[active.beatIdx];
      // Subtle floating shimmer on spectral actors
      const pulse = 0.54 + 0.12 * Math.sin(fxClock * 4.0);
      for (const a of active.actors) {
        if (a.ghost) {
          if (a.ghost.ghostMat) a.ghost.ghostMat.opacity = pulse;
          if (a.ghost.update) a.ghost.update(dt);
        }
      }
      if (active.halo) active.halo.rotation.z += dt * 0.4;
      // VR skip/advance with trigger
      const inp = ctx.input;
      if (inp && inp.justPressed && active.beatT > 0.45) {
        if (inp.justPressed('triggerR') || inp.justPressed('triggerL')) advanceBeat();
        else if (inp.justPressed('b')) stop(false);
      }
      if (beat && active.beatT >= beat.dur) advanceBeat();
    }
  }

  return {
    list: MEMORIES,
    get active() { return active; },
    get near() { return nearMem; },
    isFound,
    foundCount: () => foundSet().length,
    play,
    stop,
    advance: advanceBeat,
    tryInteract,
    update,
  };
}
