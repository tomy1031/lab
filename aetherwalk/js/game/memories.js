// js/game/memories.js — Immersive 3D Spatial Memory Flashbacks (蒼風の記憶 — Memories of the Azure Wind).
// Six cinematic 3D memories chronicling the Great Stillness 10 years ago, the sacrifice of Aria the Wind Maiden,
// and why you (the Azure Knight) slept for a decade on Awakening Hill. Supports JA/EN and Gemini Live voice playback.
import * as THREE from 'three';
import { heightAt, fx, flash, emit, toast, playerPos } from './util.js';
import { isEn, t } from '../core/i18n.js';

const DEG = Math.PI / 180;

export const MEMORIES = [
  {
    id: 'mem_awakening',
    num: 'I',
    title: '十年前の約束',
    en: 'THE TEN-YEAR PROMISE',
    era: '十年前 — 空の巨輪「蒼天の環」が砕けた夜',
    eraEn: '10 YEARS AGO — THE NIGHT THE SKY-RING SHATTERED',
    place: '目覚めの丘・村の入口',
    placeEn: 'Awakening Hill · Village Path',
    region: 'meadow',
    x: -7.5, z: 504.0,
    clue: '目覚めの石舞台から風見の村へ下る小道のほとり。',
    clueEn: 'Along the path leading down from Awakening Hill to Windhaven Village.',
    actors: [
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [-0.9, -1.6], yaw: 140, scale: 1.02 },
      { id: 'towa', model: 'char_mage', color: 0xffd76a, offset: [1.1, -1.8], yaw: 225, scale: 0.92 },
    ],
    beats: [
      {
        dur: 5.8, who: 'aria', voiceId: 'mem_1_0',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: '空の環が砕けて、黒い霧が島を飲み込んだ……私を庇って倒れたあなたは、この丘の眠りで必ず助かるわ。',
        lineEn: 'The Sky-Ring shattered and the black mist swallowed our island... You fell protecting me, so this sacred slumber will save your life.',
        clip: { aria: 'Idle', towa: 'Walk' }, fx: 'shard',
      },
      {
        dur: 5.4, who: 'towa', voiceId: 'mem_1_1',
        speaker: 'トワ（アリアの妹）', en: 'TOWA · ARIA\'S SISTER',
        line: 'お姉ちゃん、一人で湖へ行くの！？ 騎士様が目覚めるまで、私がずっとこの丘で待ってるから！',
        lineEn: 'Sister, you are going to the lake alone?! I promise I will wait right here on this hill until the knight wakes up!',
        clip: { aria: 'Idle', towa: 'Idle' }, fx: 'gust',
      },
      {
        dur: 6.2, who: 'aria', voiceId: 'mem_1_2',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: 'お願い、目を覚ましたら――四つの鐘の塔を鳴らして、湖の奥で待つ私を助けに来て。剣と翼はここに残すわ。',
        lineEn: 'Please, when you awaken... ring the four Bell Towers and come save me at the heart of the lake. I leave your sword and glider here.',
        clip: { aria: 'Walk', towa: 'Idle' }, fx: 'petal',
      },
    ],
  },
  {
    id: 'mem_forge',
    num: 'II',
    title: '出陣前夜の剣',
    en: 'THE BLADE BEFORE BATTLE',
    era: '十年前 — 決戦前夜、風見の村の鍛冶場',
    eraEn: '10 YEARS AGO — EVE OF BATTLE AT WINDHAVEN FORGE',
    place: '風見の村・鍛冶場前',
    placeEn: 'Windhaven Village · Smithy',
    region: 'meadow',
    x: -36.5, z: 463.5,
    clue: '風見の村、老鍛冶屋ガンドの鍛冶場のすぐそば。',
    clueEn: 'Right outside Old Gando\'s smithy in Windhaven Village.',
    actors: [
      { id: 'gando', model: 'char_smith', color: 0xffb347, offset: [-1.1, -1.5], yaw: 110, scale: 1.0 },
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [0.9, -1.6], yaw: 250, scale: 1.02 },
      { id: 'kuro', model: 'char_guard', color: 0x9fd0ff, offset: [0.0, -2.7], yaw: 180, scale: 1.0 },
    ],
    beats: [
      {
        dur: 5.8, who: 'gando', voiceId: 'mem_2_0',
        speaker: 'ガンド爺（鍛冶屋）', en: 'OLD GANDO · SMITH',
        line: '騎士よ、お前の愛剣を打ち直したぞ。馬に跨ればランスに変わり、体力が満ちれば光の斬撃を放つ名剣だ。',
        lineEn: 'Knight, I have reforged your blade. Mount a steed and it becomes a lance; at full strength, it fires a beam of azure wind.',
        clip: { gando: 'Idle', aria: 'Idle', kuro: 'Idle' }, fx: 'ember',
      },
      {
        dur: 5.4, who: 'aria', voiceId: 'mem_2_1',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: 'ガンド爺、クロ、村のみんなをお願い。私たち二人で湖へ行き、暴走した光の核を必ず封じてくるわ。',
        lineEn: 'Gando, Kuro, please keep the villagers safe. The two of us will ride to the lake and seal the runaway core.',
        clip: { gando: 'Idle', aria: 'Walk', kuro: 'Idle' }, fx: 'shard',
      },
      {
        dur: 5.6, who: 'gando', voiceId: 'mem_2_2',
        speaker: 'ガンド爺（鍛冶屋）', en: 'OLD GANDO · SMITH',
        line: '約束だぞ、二人とも生きて戻ってこい。村の焚き火は、お前たちが帰る日まで絶対に絶やさん！',
        lineEn: 'Swear you will both come back alive. We will never let the village bonfires go out until the day you return!',
        clip: { gando: 'Walk', aria: 'Idle', kuro: 'Idle' }, fx: 'ember',
      },
    ],
  },
  {
    id: 'mem_forest',
    num: 'III',
    title: '森の聖獣と核の正体',
    en: 'THE STAG AND THE CORE',
    era: '十年前 — 囁きの森、木漏れ日の集落',
    eraEn: '10 YEARS AGO — CANOPY HAMLET IN WHISPERING FOREST',
    place: '木漏れ日の集落・古祠前',
    placeEn: 'Canopy Hamlet · Old Shrine',
    region: 'forest',
    x: -310.5, z: 34.5,
    clue: '西の囁きの森、木漏れ日の集落にある古祠の前。',
    clueEn: 'Before the mossy shrine in Canopy Hamlet, western forest.',
    actors: [
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [-1.1, -1.8], yaw: 120, scale: 1.02 },
      { id: 'sera', model: 'char_dryad', color: 0x8fd98a, offset: [1.1, -1.8], yaw: 240, scale: 0.98 },
      { id: 'stag', model: 'stag', color: 0x7fe9ff, offset: [0.0, -3.4], yaw: 180, scale: 1.1 },
    ],
    beats: [
      {
        dur: 5.5, who: 'sera', voiceId: 'mem_3_0',
        speaker: 'セラ（森の守り手）', en: 'SERA · FOREST KEEPER',
        line: 'アリア様、森の風が止まり、動物たちまで怯えています。空の環はなぜ落ちてしまったのですか？',
        lineEn: 'Lady Aria, the forest winds have died and even the animals are trembling. Why did the Sky-Ring fall?',
        clip: { aria: 'Idle', sera: 'Idle', stag: 'Idle' }, fx: 'petal',
      },
      {
        dur: 6.0, who: 'aria', voiceId: 'mem_3_1',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: '湖に落ちた「風の心臓」は、邪悪な怪物じゃないの。砕けてひとりぼっちになり、苦しんで黒い霧を吐いているだけ。',
        lineEn: 'The Windheart that fell into the lake is not an evil monster. It was shattered and left alone, weeping dark mist in pain.',
        clip: { aria: 'Idle', sera: 'Idle', stag: 'Walk' }, fx: 'shard',
      },
      {
        dur: 5.6, who: 'aria', voiceId: 'mem_3_2',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: 'だから滅ぼすのではなく、四つの鐘の音で心を鎮めるの。森の鐘が再び鳴る日を信じていて。',
        lineEn: 'So we must not destroy it—we must soothe it with the four Bell Towers. Hold faith until the forest bell rings again.',
        clip: { aria: 'Walk', sera: 'Idle', stag: 'Idle' }, fx: 'gust',
      },
    ],
  },
  {
    id: 'mem_canyon',
    num: 'IV',
    title: '紅の峡谷の防衛線',
    en: 'STAND AT CRIMSON CANYON',
    era: '十年前 — 魔物の大群が迫った茜の峡谷',
    eraEn: '10 YEARS AGO — THE SIEGE OF MADDER CANYON',
    place: '茜の隊商宿・広場',
    placeEn: 'Madder Outpost · Square',
    region: 'canyon',
    x: 334.5, z: 24.5,
    clue: '東の茜の峡谷、隊商宿の焚き火と市場のあいだ。',
    clueEn: 'Between the bonfire and market stalls at Madder Outpost.',
    actors: [
      { id: 'ruka', model: 'char_merchant', color: 0xffc46a, offset: [-1.3, -1.7], yaw: 115, scale: 1.0 },
      { id: 'zaji', model: 'char_climber', color: 0xff8f5a, offset: [1.2, -1.7], yaw: 245, scale: 1.0 },
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [0.0, -2.5], yaw: 180, scale: 1.02 },
    ],
    beats: [
      {
        dur: 5.2, who: 'ruka', voiceId: 'mem_4_0',
        speaker: 'ルカ（隊商長）', en: 'RUKA · CARAVAN MASTER',
        line: 'アリア、騎士よ！ 黒い魔物の群れが谷を塞いだ！ まだ避難しきれない仲間がいるんだ！',
        lineEn: 'Aria! Knight! A horde of shadow beasts has blocked the canyon, and our people are still evacuating!',
        clip: { ruka: 'Walk', zaji: 'Idle', aria: 'Idle' }, fx: 'dust',
      },
      {
        dur: 5.2, who: 'zaji', voiceId: 'mem_4_1',
        speaker: 'ザジ（崖登りの名人）', en: 'ZAJI · MOUNTAINEER',
        line: '俺が崖の上へ道を作って皆を逃がす！ あんたたちは馬を飛ばして、湖の心臓を止めに行ってくれ！',
        lineEn: 'I will lead everyone up the cliffs to safety! Ride your horses straight to the lake and stop that core!',
        clip: { ruka: 'Idle', zaji: 'Run', aria: 'Idle' }, fx: 'gust',
      },
      {
        dur: 5.5, who: 'aria', voiceId: 'mem_4_2',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: 'ありがとう、二人とも！ さあ行こう――私たちの背中を信じてくれたみんなの明日のために！',
        lineEn: 'Thank you both! Come, my knight—for the tomorrow of everyone who trusted our backs!',
        clip: { ruka: 'Idle', zaji: 'Idle', aria: 'Run' }, fx: 'shard',
      },
    ],
  },
  {
    id: 'mem_peaks',
    num: 'V',
    title: '白銀の古文書',
    en: 'THE FROZEN CODEX',
    era: '十年前 — 北の雪山、白銀の観測所',
    eraEn: '10 YEARS AGO — FROST WATCH OBSERVATORY',
    place: '白銀の観測所',
    placeEn: 'Frost Watch Observatory',
    region: 'peaks',
    x: 24.5, z: -295.5,
    clue: '北の霜の峰、青い屋根の観測所のそば。',
    clueEn: 'Beside the blue-roofed observatory on the northern Frost Peaks.',
    actors: [
      { id: 'yukime', model: 'char_scout', color: 0xdceeff, offset: [-1.0, -1.8], yaw: 130, scale: 1.0 },
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [1.0, -1.8], yaw: 230, scale: 1.02 },
    ],
    beats: [
      {
        dur: 5.6, who: 'yukime', voiceId: 'mem_5_0',
        speaker: 'ユキメ（雪山の観測者）', en: 'YUKIME · FROST OBSERVER',
        line: '古い星図の解読が終わりました。四つの鐘の塔が同時に響けば、湖へ光の橋が架かり、封印を解けます。',
        lineEn: 'I finished decoding the ancient star chart. When all four Bell Towers chime together, a bridge of light opens across the lake.',
        clip: { yukime: 'Idle', aria: 'Idle' }, fx: 'gust',
      },
      {
        dur: 5.8, who: 'aria', voiceId: 'mem_5_1',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: 'でも、今の私ひとりでは封印を維持するのが精一杯。いつか騎士が目覚めたときのために、この記録を残して。',
        lineEn: 'Right now, holding the seal takes everything I have. Leave this record for the day my knight awakens.',
        clip: { yukime: 'Idle', aria: 'Walk' }, fx: 'petal',
      },
      {
        dur: 5.6, who: 'aria', voiceId: 'mem_5_2',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: '伝えてほしいの――『どうか自分を責めないで。四つの風を連れて、もう一度会いに来て』と。',
        lineEn: 'Tell them this: "Please do not blame yourself. Bring the four winds back, and come see me once more."',
        clip: { yukime: 'Idle', aria: 'Idle' }, fx: 'shard',
      },
    ],
  },
  {
    id: 'mem_pier',
    num: 'VI',
    title: '湖畔の別れと真実',
    en: 'FAREWELL AT THE PIER',
    era: '十年前 — 封印の瞬間、祈りの桟橋',
    eraEn: '10 YEARS AGO — THE SEALING AT PRAYER PIER',
    place: '祈りの桟橋',
    placeEn: 'Prayer Pier · Mirror Lake',
    region: 'lake',
    x: 3.5, z: 145.0,
    clue: '鏡の湖を見渡す祈りの桟橋のたもと。',
    clueEn: 'At the foot of Prayer Pier overlooking Mirror Lake.',
    actors: [
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [0.0, -2.2], yaw: 0, scale: 1.05 },
      { id: 'knight', model: 'char_knight', color: 0xffd76a, offset: [-1.4, -2.5], yaw: 45, scale: 1.0 },
    ],
    beats: [
      {
        dur: 5.8, who: 'aria', voiceId: 'mem_6_0',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: '……これが最後の記憶。あの日、暴走した光の刃から私を庇って、あなたはここで倒れたの。',
        lineEn: '...This is our final memory. That day, you stepped in front of the runaway blade of light and fell right here to save me.',
        clip: { aria: 'Idle', knight: 'Idle' }, fx: 'shard',
      },
      {
        dur: 6.0, who: 'aria', voiceId: 'mem_6_1',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: '十年もの間、私は湖の中央で凪の心臓を抱きしめ続けてきたわ。あなたが目を覚まし、風を運んでくれると信じて。',
        lineEn: 'For ten long years, I have held the Stillheart at the center of the lake—believing you would wake and carry the wind back.',
        clip: { aria: 'Walk', knight: 'Idle' }, fx: 'petal',
      },
      {
        dur: 6.0, who: 'aria', voiceId: 'mem_6_2',
        speaker: 'アリア（風の巫女）', en: 'ARIA · WIND MAIDEN',
        line: 'さあ、光の橋を渡って来て。あなたの歩みと四つの鐘の音で、今こそユラ島に本当の朝を取り戻しましょう！',
        lineEn: 'Now cross the bridge of light. With your footsteps and the four bells, let us bring a true dawn back to Yura Island!',
        clip: { aria: 'Idle', knight: 'Idle' }, fx: 'gust',
      },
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
    const distToPillar = Math.hypot(_p.x - def.x, _p.z - def.z);
    const usePlayerFront = replay || distToPillar > 12;
    const yaw = ctx.input?.head?.yaw ?? (ctx.player?.yaw || 0);
    const ax = usePlayerFront ? _p.x + Math.sin(yaw) * 4.2 : def.x;
    const az = usePlayerFront ? _p.z - Math.cos(yaw) * 4.2 : def.z;
    const ay = heightAt(ctx, ax, az);
    const baseYaw = usePlayerFront ? (yaw / DEG + 180) % 360 : 0;

    const pf = ctx.world && ctx.world.polyfork;
    const actors = [];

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
    emit(ctx, 'memory:start', {
      id: def.id, num: def.num,
      title: isEn(ctx) ? def.en : def.title, en: def.en,
      era: isEn(ctx) ? def.eraEn : def.era,
    });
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
    let speakerPos = active.anchor.clone();
    speakerPos.y += 1.5;
    for (const a of active.actors) {
      const c = beat.clip && beat.clip[a.def.id];
      if (c && a.ghost && a.ghost.play) a.ghost.play(c);
      if (a.def.id === beat.who) speakerPos = a.pos.clone().setY(a.pos.y + 1.5);
    }
    if (beat.fx) {
      fx(ctx, beat.fx, _v.copy(active.anchor).setY(active.anchor.y + 1.5), { count: 22, speed: 2.2, life: 3 });
    }
    const enMode = isEn(ctx);
    emit(ctx, 'memory:beat', {
      id: active.def.id, num: active.def.num,
      title: enMode ? active.def.en : active.def.title, en: active.def.en,
      era: enMode ? active.def.eraEn : active.def.era,
      who: beat.who, voiceId: beat.voiceId, pos: speakerPos,
      speaker: enMode ? beat.en : beat.speaker, speakerEn: beat.en,
      line: enMode ? (beat.lineEn || beat.line) : beat.line,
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
      const titleStr = t(ctx, def.title, def.en);
      if (firstTime) {
        list.push(def.id);
        G.vitals && G.vitals.addStamina(60);
        G.vitals && G.vitals.heal(4);
        emit(ctx, 'ui:title', {
          text: t(ctx, `記憶 ${def.num}「${def.title}」`, `Memory ${def.num}: ${def.en}`),
          sub: `MEMORY RECOVERED · ${list.length} / ${MEMORIES.length}`,
          ms: 3400,
        });
        toast(ctx,
          t(ctx, `蒼風の記憶を取り戻した（${list.length}/${MEMORIES.length}）`, `Memory Recovered (${list.length}/${MEMORIES.length})`),
          t(ctx, '追い風が満ちた · メニュー「記憶・物語」でいつでも振り返れます', 'Tailwind restored · Replay anytime from the Memories tab'),
          'quest', 5000);
        G.requestSave && G.requestSave(true);
      } else if (wasReplay) {
        toast(ctx, t(ctx, `記憶「${titleStr}」を振り返った`, `Replayed "${titleStr}"`), def.en, 'info', 2500);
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
      if (!active && !found && d < 2.2) {
        play(p.def.id);
      }
    }
    if ((closest && closest.id) !== (nearMem && nearMem.id)) {
      nearMem = closest;
      emit(ctx, 'memory:near', closest ? {
        id: closest.id, num: closest.num,
        title: t(ctx, closest.title, closest.en), en: closest.en, found: isFound(closest.id),
      } : { id: null });
    }

    if (active) {
      active.beatT += dt;
      const beat = active.def.beats[active.beatIdx];
      const pulse = 0.54 + 0.12 * Math.sin(fxClock * 4.0);
      for (const a of active.actors) {
        if (a.ghost) {
          if (a.ghost.ghostMat) a.ghost.ghostMat.opacity = pulse;
          if (a.ghost.update) a.ghost.update(dt);
        }
      }
      if (active.halo) active.halo.rotation.z += dt * 0.4;
      const inp = ctx.input;
      if (inp && inp.justPressed && active.beatT > 0.45) {
        if (inp.justPressed('triggerR') || inp.justPressed('triggerL')) advanceBeat();
        else if (inp.justPressed('b')) stop(false);
      }
      if (beat) {
        const vDur = beat.voiceId ? (ctx.audio?.voices?.duration?.(beat.voiceId) || 0) : 0;
        const holdDur = Math.max(beat.dur, vDur > 0 ? vDur + 0.9 : beat.dur);
        if (active.beatT >= holdDur) advanceBeat();
      }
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
