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
    title: 'あの日、ミナが連れ去られた夜',
    en: 'THE NIGHT MINA WAS TAKEN',
    era: '1年前・ミドリノ町の入口（魔王軍が町を襲った夜）',
    eraEn: '1 YEAR AGO · GREENFIELD GATE (THE NIGHT OF THE ATTACK)',
    place: '目覚めの丘・ミドリノ町の入口',
    placeEn: 'Awakening Hill · Greenfield Gate',
    region: 'meadow',
    x: -7.5, z: 504.0,
    clue: '丘からミドリノ町へ下る道ばた。最初の記憶の柱。',
    clueEn: 'Along the road from Awakening Hill down into Greenfield Town.',
    actors: [
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [-0.9, -1.6], yaw: 140, scale: 1.02 },
      { id: 'towa', model: 'char_mage', color: 0xffd76a, offset: [1.1, -1.8], yaw: 225, scale: 0.92 },
    ],
    beats: [
      {
        dur: 6.2, who: 'aria', voiceId: 'mem_v4_1_0',
        speaker: 'ミナ（あなたの幼なじみ・回復役）', en: 'MINA · CHILDHOOD FRIEND & HEALER',
        line: '魔王の魔物たちが町に攻めてきたの……！ 私が湖の城へ行くから、みんなを逃がして。ケガをしたあなたはここでしっかり休んで！',
        lineEn: 'The Shadow King\'s monsters are attacking our town! I will go to Lake Castle to buy time—please rest here until your wounds heal!',
        clip: { aria: 'Idle', towa: 'Walk' }, fx: 'shard',
      },
      {
        dur: 5.8, who: 'towa', voiceId: 'mem_v4_1_1',
        speaker: 'トワ（ミナの妹）', en: 'TOWA · MINA\'S SISTER',
        line: 'お姉ちゃん、一人で魔王の城に行くなんてダメだよ！ ……わかった、騎士さんが目を覚ますまで私が絶対にここで看病するからね！',
        lineEn: 'Mina, you cannot go to the Shadow King\'s castle alone! ...Okay, I promise I will take care of our friend here until they wake up!',
        clip: { aria: 'Idle', towa: 'Idle' }, fx: 'gust',
      },
      {
        dur: 6.2, who: 'aria', voiceId: 'mem_v4_1_2',
        speaker: 'ミナ（あなたの幼なじみ・回復役）', en: 'MINA · CHILDHOOD FRIEND & HEALER',
        line: 'ごめんね、トワ。目が覚めたら伝えて――「4つの結界塔を壊せば、湖の城への橋が開く。必ず助けに来て」って！',
        lineEn: 'Thank you, Towa. When they wake up, tell them: "Break the 4 Barrier Towers to open the bridge to Lake Castle, and come rescue me!"',
        clip: { aria: 'Walk', towa: 'Idle' }, fx: 'petal',
      },
    ],
  },
  {
    id: 'mem_forge',
    num: 'II',
    title: '鍛冶屋ガンドと出陣の約束',
    en: 'THE SWORD AT GANDO\'S SMITHY',
    era: '1年前・ミドリノ町の鍛冶場（魔王軍との決戦前）',
    eraEn: '1 YEAR AGO · GREENFIELD SMITHY (BEFORE THE BATTLE)',
    place: 'ミドリノ町・鍛冶場前',
    placeEn: 'Greenfield Town · Smithy',
    region: 'meadow',
    x: -36.5, z: 463.5,
    clue: 'ミドリノ町の鍛冶屋ガンドのすぐ前。',
    clueEn: 'Right in front of Gando\'s smithy in Greenfield Town.',
    actors: [
      { id: 'gando', model: 'char_smith', color: 0xffb347, offset: [-1.1, -1.5], yaw: 110, scale: 1.0 },
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [0.9, -1.6], yaw: 250, scale: 1.02 },
      { id: 'kuro', model: 'char_guard', color: 0x9fd0ff, offset: [0.0, -2.7], yaw: 180, scale: 1.0 },
    ],
    beats: [
      {
        dur: 6.0, who: 'gando', voiceId: 'mem_v4_2_0',
        speaker: 'ガンド（鍛冶屋・剣の師匠）', en: 'GANDO · SMITH & MENTOR',
        line: 'お前のために特製の剣を鍛え直したぞ。馬に乗れば長いランスに変わり、体力が満タンなら光の斬撃を飛ばせるんだ。',
        lineEn: 'I forged a special blade for you. On horseback it becomes a long lance, and at full health it fires a wave of light.',
        clip: { gando: 'Idle', aria: 'Idle', kuro: 'Idle' }, fx: 'ember',
      },
      {
        dur: 5.5, who: 'aria', voiceId: 'mem_v4_2_1',
        speaker: 'ミナ（あなたの幼なじみ）', en: 'MINA · CHILDHOOD FRIEND',
        line: 'ガンドさん、クロさん、町の防衛をお願いします。私たちは橋の向こうで魔物の親玉を食い止めてきます！',
        lineEn: 'Gando, Kuro, please keep the townspeople safe. We will hold the monsters back at the lake bridge!',
        clip: { gando: 'Idle', aria: 'Walk', kuro: 'Idle' }, fx: 'shard',
      },
      {
        dur: 5.6, who: 'gando', voiceId: 'mem_v4_2_2',
        speaker: 'ガンド（鍛冶屋・剣の師匠）', en: 'GANDO · SMITH & MENTOR',
        line: '無茶はするなよ。二人とも絶対に生きてミドリノ町へ帰ってこい！ 町の灯りはわしらが守り抜く！',
        lineEn: 'Do not be reckless. Both of you swear you will come back to Greenfield alive! We will guard the town!',
        clip: { gando: 'Walk', aria: 'Idle', kuro: 'Idle' }, fx: 'ember',
      },
    ],
  },
  {
    id: 'mem_forest',
    num: 'III',
    title: 'キノハの町と魔法の弱点',
    en: 'SECRETS OF THE MAGIC TOWERS',
    era: '1年前・西のキノハの町（結界塔の調査）',
    eraEn: '1 YEAR AGO · LEAFWOOD TOWN (INVESTIGATING THE TOWERS)',
    place: 'キノハの町・ギルド支部前',
    placeEn: 'Leafwood Town · Forest Guild',
    region: 'forest',
    x: -310.5, z: 34.5,
    clue: '西のキノハの町、森のギルド支部の前。',
    clueEn: 'Outside the Forest Guild hall in Leafwood Town.',
    actors: [
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [-1.1, -1.8], yaw: 120, scale: 1.02 },
      { id: 'sera', model: 'char_dryad', color: 0x8fd98a, offset: [1.1, -1.8], yaw: 240, scale: 0.98 },
      { id: 'stag', model: 'stag', color: 0x7fe9ff, offset: [0.0, -3.4], yaw: 180, scale: 1.1 },
    ],
    beats: [
      {
        dur: 5.8, who: 'sera', voiceId: 'mem_v4_3_0',
        speaker: 'セラ（キノハの町の魔法学者）', en: 'SERA · FOREST SCHOLAR',
        line: 'ミナさん、調べてわかりました。湖の城を覆う結界は、島の東西南北にある4つの塔から魔力を送られています。',
        lineEn: 'Mina, I found the truth. The barrier around Lake Castle is powered by the 4 towers across the island.',
        clip: { aria: 'Idle', sera: 'Idle', stag: 'Idle' }, fx: 'petal',
      },
      {
        dur: 6.0, who: 'aria', voiceId: 'mem_v4_3_1',
        speaker: 'ミナ（あなたの幼なじみ）', en: 'MINA · CHILDHOOD FRIEND',
        line: 'それじゃあ、4つの塔のてっぺんにある装置を解放すれば、結界を消して湖の城へ渡れるのね！',
        lineEn: 'Then if we climb all 4 towers and unlock them, the barrier will vanish and we can cross to Lake Castle!',
        clip: { aria: 'Idle', sera: 'Idle', stag: 'Walk' }, fx: 'shard',
      },
      {
        dur: 5.8, who: 'sera', voiceId: 'mem_v4_3_2',
        speaker: 'セラ（キノハの町の魔法学者）', en: 'SERA · FOREST SCHOLAR',
        line: 'はい！ 森の魔物にはファイアやアイス、盾を構える騎士にはサンダーが効きます。魔法と剣を組み合わせて戦ってください。',
        lineEn: 'Yes! Fire and Ice work wonders on forest monsters, and Thunder shatters enemy guards. Combine sword and magic!',
        clip: { aria: 'Walk', sera: 'Idle', stag: 'Idle' }, fx: 'gust',
      },
    ],
  },
  {
    id: 'mem_canyon',
    num: 'IV',
    title: 'アカネの宿場町の防衛戦',
    en: 'DEFENDING REDROCK MARKET',
    era: '1年前・東のアカネの宿場町（避難の誘導）',
    eraEn: '1 YEAR AGO · REDROCK MARKET TOWN (EVACUATION)',
    place: 'アカネの宿場町・大市場',
    placeEn: 'Redrock Market Town · Bazaar',
    region: 'canyon',
    x: 334.5, z: 24.5,
    clue: '東のアカネの宿場町、大市場の広場。',
    clueEn: 'In the bazaar square of Redrock Market Town.',
    actors: [
      { id: 'ruka', model: 'char_merchant', color: 0xffc46a, offset: [-1.3, -1.7], yaw: 115, scale: 1.0 },
      { id: 'zaji', model: 'char_climber', color: 0xff8f5a, offset: [1.2, -1.7], yaw: 245, scale: 1.0 },
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [0.0, -2.5], yaw: 180, scale: 1.02 },
    ],
    beats: [
      {
        dur: 5.5, who: 'ruka', voiceId: 'mem_v4_4_0',
        speaker: 'ルカ（宿場町の商人頭）', en: 'RUKA · MERCHANT CHIEF',
        line: '魔王軍の騎馬隊が谷を塞いだ！ 町の商人と旅人たちを安全な高台へ逃がす時間を稼いでくれ！',
        lineEn: 'The Shadow King\'s raiders blocked the canyon! Buy us time to get the merchants and travelers up to safety!',
        clip: { ruka: 'Walk', zaji: 'Idle', aria: 'Idle' }, fx: 'dust',
      },
      {
        dur: 5.5, who: 'zaji', voiceId: 'mem_v4_4_1',
        speaker: 'ザジ（崖登りのガイド）', en: 'ZAJI · CANYON GUIDE',
        line: '避難路は俺が確保した！ みんな、馬とフックショットを使ってどんどん上へ登るんだ！',
        lineEn: 'I cleared a path up the cliff! Use horses and your Hookshot to climb above the canyon!',
        clip: { ruka: 'Idle', zaji: 'Run', aria: 'Idle' }, fx: 'gust',
      },
      {
        dur: 5.6, who: 'aria', voiceId: 'mem_v4_4_2',
        speaker: 'ミナ（あなたの幼なじみ）', en: 'MINA · CHILDHOOD FRIEND',
        line: 'ありがとう、みんなのおかげで誰一人ケガせずに済んだわ。次は湖の城で決着をつけましょう！',
        lineEn: 'Thank you both—everyone made it out safely. Now let us head to the lake and end this!',
        clip: { ruka: 'Idle', zaji: 'Idle', aria: 'Run' }, fx: 'shard',
      },
    ],
  },
  {
    id: 'mem_peaks',
    num: 'V',
    title: 'シロユキ砦に残された手紙',
    en: 'THE LETTER AT SNOWCREST',
    era: '1年前・北のシロユキの砦町（最後の作戦会議）',
    eraEn: '1 YEAR AGO · SNOWCREST BASTION (FINAL BRIEFING)',
    place: 'シロユキの砦町・北のギルド前',
    placeEn: 'Snowcrest Bastion · Northern Guild',
    region: 'peaks',
    x: 24.5, z: -295.5,
    clue: '北の雪山、シロユキの砦町のギルド前。',
    clueEn: 'Outside the Northern Guild in Snowcrest Bastion.',
    actors: [
      { id: 'yukime', model: 'char_scout', color: 0xdceeff, offset: [-1.0, -1.8], yaw: 130, scale: 1.0 },
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [1.0, -1.8], yaw: 230, scale: 1.02 },
    ],
    beats: [
      {
        dur: 5.8, who: 'yukime', voiceId: 'mem_v4_5_0',
        speaker: 'ユキメ（北の砦の司令官）', en: 'YUKIME · NORTHERN COMMANDER',
        line: '魔王は4つの塔すべてに強力な魔物を配置しています。レベルを上げ、町の店で武器や指輪を強化してから挑むのが確実です。',
        lineEn: 'The Shadow King stationed strong guards at every tower. Level up and upgrade your gear in town before challenging the castle.',
        clip: { yukime: 'Idle', aria: 'Idle' }, fx: 'gust',
      },
      {
        dur: 5.8, who: 'aria', voiceId: 'mem_v4_5_1',
        speaker: 'ミナ（あなたの幼なじみ）', en: 'MINA · CHILDHOOD FRIEND',
        line: 'ユキメさん、もし私に何かあったら、あの子にこの言葉を伝えてほしいの。',
        lineEn: 'Yukime, if anything happens to me, please make sure our friend hears this message.',
        clip: { yukime: 'Idle', aria: 'Walk' }, fx: 'petal',
      },
      {
        dur: 5.8, who: 'aria', voiceId: 'mem_v4_5_2',
        speaker: 'ミナ（あなたの幼なじみ）', en: 'MINA · CHILDHOOD FRIEND',
        line: '「絶対に無理しないで、仲間と冒険者ギルドの力を借りて強くなって。私、湖の城でずっと信じて待ってるから！」',
        lineEn: '"Do not push yourself alone—grow stronger with the Guild and our friends. I will wait for you at Lake Castle!"',
        clip: { yukime: 'Idle', aria: 'Idle' }, fx: 'shard',
      },
    ],
  },
  {
    id: 'mem_pier',
    num: 'VI',
    title: '湖の橋の上で交わした約束',
    en: 'THE PROMISE ON LAKE BRIDGE',
    era: '1年前・ミナト町の桟橋（あなたが倒れた瞬間）',
    eraEn: '1 YEAR AGO · HARBOR TOWN PIER (THE BATTLE ON THE BRIDGE)',
    place: 'ミナト町・湖の桟橋',
    placeEn: 'Harbor Town · Lake Pier',
    region: 'lake',
    x: 3.5, z: 145.0,
    clue: '中央のミナト町、湖の城を見渡す桟橋のたもと。',
    clueEn: 'At the foot of the pier overlooking Lake Castle in Harbor Town.',
    actors: [
      { id: 'aria', model: 'char_oracle', color: 0x5ceeff, offset: [0.0, -2.2], yaw: 0, scale: 1.05 },
      { id: 'knight', model: 'char_knight', color: 0xffd76a, offset: [-1.4, -2.5], yaw: 45, scale: 1.0 },
    ],
    beats: [
      {
        dur: 6.0, who: 'aria', voiceId: 'mem_v4_6_0',
        speaker: 'ミナ（あなたの幼なじみ）', en: 'MINA · CHILDHOOD FRIEND',
        line: 'あの日、魔王の一撃から私をかばって、あなたはこの桟橋で倒れたの。私が城へ行く代わりに、あなたの命だけは救ったわ。',
        lineEn: 'That day, you took the Shadow King\'s strike for me right here on this pier. I surrendered myself so they would spare your life.',
        clip: { aria: 'Idle', knight: 'Idle' }, fx: 'shard',
      },
      {
        dur: 6.0, who: 'aria', voiceId: 'mem_v4_6_1',
        speaker: 'ミナ（あなたの幼なじみ）', en: 'MINA · CHILDHOOD FRIEND',
        line: 'あれから1年、私は城の中からずっと祈っていたよ。あなたが元気になって、もう一度この桟橋に立ってくれる日を。',
        lineEn: 'For an entire year inside the castle, I prayed you would recover and stand on this pier once more.',
        clip: { aria: 'Walk', knight: 'Idle' }, fx: 'petal',
      },
      {
        dur: 6.2, who: 'aria', voiceId: 'mem_v4_6_2',
        speaker: 'ミナ（あなたの幼なじみ）', en: 'MINA · CHILDHOOD FRIEND',
        line: 'さあ、4つの塔を解放して光の橋を渡って来て！ 一緒に魔王を倒して、みんなでミドリノ町へ帰ろう！',
        lineEn: 'Unlock all 4 towers and cross the bridge of light! Let us defeat the Shadow King and go home to Greenfield together!',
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
