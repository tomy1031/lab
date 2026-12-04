// js/game/npcs.data.js — The 14 named characters of Yura Island across 5 living settlements.
// Every character's name, gender, pitch, model, and Gemini Live voice match visually and tonally.
// Grounded, deeply connected to the 10-year Great Stillness story, with full JA / EN localization & voiceIds.

const LEFT_JA = ['', '三', '二', '一'];
const LEFT_EN = ['', 'three', 'two', 'one'];

export const NPC_DEFS = {
  // ── 風見の村 (Windhaven Village) ──
  gando: {
    name: 'ガンド爺', en: 'OLD GANDO · SMITH', kind: 'elder', pitch: 0.72, idle: 'work',
    talks: [
      {
        id: 'mem_forge_done', when: (s) => s.hasMem('mem_forge') && !s.said('mem_forge_done'),
        voicePrefix: 'gando_mem',
        lines: [
          '……十年前の鍛冶場の記憶が戻ったのか。あの夜、お前とアリアを送り出したのを昨日のことのように覚えてるぞ。',
          'お前の剣は馬に乗ればランスに変わり、体力が満タンなら光の斬撃を飛ばせる。',
          '光のかけらを持ってきたら、何度でも鍛え直してやるからな！',
        ],
        linesEn: [
          '...So you remembered that night at the forge ten years ago. I remember sending you and Aria off like it was yesterday.',
          'Your blade transforms into a lance on horseback, and fires a charged beam when your hearts are full.',
          'Bring me Light Shards anytime, and I will temper your blade even sharper!',
        ],
        action: 'smith',
      },
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'gando_first',
        lines: [
          'おおっ、十年眠っていた騎士様が本当に目を覚ましたのか！ わしは鍛冶屋のガンドだ。',
          '右肩の後ろに剣、左肩の後ろに盾を背負えるように整えておいたぞ。馬に乗れば剣はランスに変形する！',
          '体力が満タンのときにトリガーを長押しすれば、蒼い光の斬撃波も放てる。いつでも鍛えに来いよ！',
        ],
        linesEn: [
          'By the wind—the knight who slept for ten years is finally awake! I am Old Gando, the village smith.',
          'Your sword rests over your right shoulder and your shield over your left. Ride a horse, and that sword becomes a lance!',
          'Hold the trigger at full health to unleash an Azure Wind Beam. Come by anytime to temper your gear!',
        ],
        action: 'smith',
      },
      {
        id: 'drilled', when: (s) => s.drill >= 1 && !s.said('drilled'),
        voicePrefix: 'gando_drill',
        lines: [
          'いい筋だ！ 盾はただ構えるだけじゃなく、当たる瞬間に前へ押し出すんだ。',
          'そうすりゃ魔物も大きくひるんで、反撃の隙ができるぞ。',
        ],
        linesEn: [
          'Fine form! Do not just hold the shield—shove it forward the instant a blow lands.',
          'That sends monsters reeling wide open for a counterattack.',
        ],
        action: 'smith',
      },
      {
        id: 'shield', when: (s) => s.has('shield') && s.has('sword') && s.drill === 0,
        lines: ['ちゃんといい盾を持ってるな。', 'そこの木人で、盾の弾き返し（パリィ）を練習してみるか？'],
        linesEn: ['You have a sturdy shield there.', 'Care to practice shield parrying on the wooden dummy?'],
        ask: '盾の練習をする？', askEn: 'Practice shield parrying?', yes: 'drill', no: 'smith',
      },
      {
        id: 'n4', when: (s) => s.n >= 4,
        lines: ['四つすべての鐘が鳴ったか！ 村の風車も十年ぶりに勢いよく回ってるぞ！', '鏡の湖に光の橋が架かったはずだ。アリアを必ず連れ戻してこいよ！'],
        linesEn: ['All four bells have rung! The windmill is spinning again for the first time in ten years!', 'The light bridge across Mirror Lake is open. Go bring Aria home!'],
        action: 'smith',
      },
      {
        id: 'n1', when: (s) => s.n >= 1,
        lines: ['鐘の音が村まで届いたぞ！ 風が少しずつ戻ってきたな。', '光のかけらが貯まったら、剣や槍を鍛え直してやるよ。'],
        linesEn: ['We heard the bell all the way in the village! The wind is returning.', 'Bring Light Shards whenever you want your blade strengthened.'],
        action: 'smith',
      },
      {
        id: 'idle', when: () => true,
        lines: ['光のかけらがあれば、剣や槍をもっと強く鍛えられるぞ。', '鍛冶場の横の青い光の柱に触れれば、十年前の出陣前夜を思い出せるはずだ。'],
        linesEn: ['Bring Light Shards to forge your sword even stronger.', 'Touch the blue pillar beside my forge to recall the night before your battle ten years ago.'],
        action: 'smith',
      },
    ],
  },
  towa: {
    name: 'トワ', en: 'TOWA · ARIA\'S SISTER', kind: 'adult', pitch: 1.35, idle: 'idle',
    appear: () => true,
    talks: [
      {
        id: 'n4', when: (s) => s.n >= 4,
        voicePrefix: 'towa_n4',
        lines: [
          'やったよ！ 四つの鐘が全部鳴って、鏡の湖に光の橋が架かった！',
          '湖の中央の小島で、姉のアリアが十年間ずっとあなたを待ち続けているよ。',
          '村のみんなで祈ってる。どうか姉さんを助け出して！',
        ],
        linesEn: [
          'You did it! All four bells rang, and the bridge of light has appeared across Mirror Lake!',
          'On the central islet, my sister Aria has been waiting ten whole years for you.',
          'The whole village is praying for you. Please bring her back safely!',
        ],
      },
      {
        id: 'mem1', when: (s) => s.hasMem('mem_awakening') && !s.said('mem1'),
        voicePrefix: 'towa_mem1',
        lines: [
          '……丘の光の柱で、十年前の約束を思い出したんだね。',
          '空の環が砕けた日、あなたは姉さんを庇って倒れ、姉さんはあなたを救うため十年の眠りにつかせたの。',
          '四つの鐘の塔を鳴らせば湖の封印が解けるよ。姉さんを一緒に助けに行こう！',
        ],
        linesEn: [
          '...So you saw our ten-year-old promise in the pillar of light.',
          'When the Sky-Ring broke, you fell saving my sister, and she put you in a ten-year slumber to heal you.',
          'Ring all four Bell Towers to open the seal on Mirror Lake. Let us go save Aria together!',
        ],
      },
      {
        id: 'n1', when: (s) => s.n >= 1,
        lines: (s) => [
          '今の鐘の音、聞こえたよ！ 島の風が息を吹き返してる！',
          s.n === 1 ? '高い鐘の塔はあと三つ。西の森と東の峡谷、それに北の雪山にあるよ。' : `残りの鐘の塔はあと${LEFT_JA[s.n] || '少し'}つだね！`,
          '馬に乗ったり、木や崖を登ってパラセールで飛んだりして自由に旅してね！',
        ],
        linesEn: (s) => [
          'I heard the bell! The island winds are breathing again!',
          s.n === 1 ? 'Three Bell Towers remain: the western forest, eastern canyon, and northern snow peaks.' : `Only ${LEFT_EN[s.n] || 'a few'} Bell Towers left!`,
          'Ride a horse, climb trees and cliffs, and glide freely across the island!',
        ],
      },
      {
        id: 'camp', when: () => true,
        voicePrefix: 'towa_first',
        lines: [
          'あっ……やっと目を覚ましたんだね！ 私はアリアの妹、トワだよ。ずっとこの日を待っていたの！',
          '十年前、空の巨輪が砕けて風が止まった日、あなたは姉さんを庇って倒れたの。姉さんは今も湖の奥で黒い霧を抑え続けているわ。',
          'まずは道ばたの青い光の柱に触れて記憶を取り戻して。それからすぐ先の鐘の塔を鳴らしてみよう！',
        ],
        linesEn: [
          'Oh... you finally woke up! I am Towa, Aria\'s younger sister. I have waited ten years for this day!',
          'Ten years ago, when the Sky-Ring shattered, you fell protecting Aria. She is still holding back the dark mist at the center of the lake.',
          'Touch the glowing blue memory pillar on the hill first, then climb the nearby Bell Tower to awaken the wind!',
        ],
      },
    ],
  },
  mio: {
    name: 'ミオ', en: 'MIO · VILLAGE GIRL', kind: 'child', pitch: 1.68, idle: 'run', twin: 'sora',
    talks: [
      {
        id: 'n1', when: (s) => s.n >= 1,
        lines: ['わーい、鐘の音が聞こえたよ！', '止まってた風車もくるくる回りだしたの！'],
        linesEn: ['Yay, we heard the bell!', 'The windmill is finally spinning round and round again!'],
      },
      {
        id: 'camp', when: () => true,
        voicePrefix: 'mio_first',
        lines: [
          'ねえねえ！ アリアお姉ちゃんのパラセール持ってるんでしょ！？',
          '高い木や崖の上まで登ってジャンプしたら、空をふわっと飛べるんだって！ 見せてー！',
        ],
        linesEn: [
          'Hey, hey! You have Lady Aria\'s paraglider, right?!',
          'Climb a tall tree or cliff and leap off—they say you can soar through the sky! Show me!',
        ],
      },
    ],
  },
  sora: {
    name: 'ソラ', en: 'SORA · VILLAGE BOY', kind: 'child', pitch: 1.48, idle: 'run', twin: 'mio',
    talks: [
      {
        id: 'n1', when: (s) => s.n >= 1,
        lines: ['すごいね！ 村のみんなも元気が出てきたよ！', '僕も大きくなったら蒼風の騎士みたいになるんだ！'],
        linesEn: ['Awesome! Everyone in the village is cheering up!', 'When I grow up, I want to be an Azure Knight just like you!'],
      },
      {
        id: 'camp', when: () => true,
        voicePrefix: 'sora_first',
        lines: [
          '村の入口に鞍のついた馬がいるよ！ 近づくだけで簡単に乗れるんだって！',
          '馬に乗ってる時は、降りるボタンを長押ししないと降りないから安心だよ。剣が長いランスになるのもカッコいいんだ！',
        ],
        linesEn: [
          'There is a saddled horse right by the village gate! Just walk up and press to hop right on!',
          'You have to hold the dismount button to get off so you never fall by mistake—and your sword turns into a huge lance!',
        ],
      },
    ],
  },
  hana: {
    name: 'ハナ', en: 'HANA · INNKEEPER', kind: 'adult', pitch: 1.24, idle: 'idle',
    talks: [
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'hana_first',
        lines: [
          'おかえりなさい、騎士様！ 宿屋「風見亭」のハナよ。十年もよく耐えて戻ってきてくれたわね。',
          '焚き火のある村の中なら黒い魔物は入ってこないから安心して。',
          'さあ温かいスープをどうぞ。体力が満タンなら、剣から光の斬撃も放てるようになるわよ！',
        ],
        linesEn: [
          'Welcome back, Sir Knight! I am Hana of the Windhaven Inn. Ten long years—thank goodness you returned.',
          'Shadow monsters cannot enter villages lit by bonfires, so you are always safe here.',
          'Have some warm soup to fill your hearts—at full health, your sword unleashes a beam of light!',
        ],
        action: 'heal',
      },
      {
        id: 'n2', when: (s) => s.n >= 2,
        lines: ['風が戻ってきて、旅人や商人も少しずつ村に帰ってきたわ。', 'あなたが頑張ってくれてるおかげね。しっかり休んでいって！'],
        linesEn: ['With the winds returning, travelers are coming back to our village.', 'It is all thanks to you. Rest up anytime!'],
        action: 'heal',
      },
      {
        id: 'idle', when: () => true,
        lines: ['おかえりなさい！ 冒険でケガしてない？', 'いつでも話しかけてね。体力を全回復してあげるわ。'],
        linesEn: ['Welcome back! Are you hurt from your journey?', 'Talk to me anytime and I will restore your health completely.'],
        action: 'heal',
      },
    ],
  },
  kuro: {
    name: 'クロ', en: 'KURO · VILLAGE GUARD', kind: 'adult', pitch: 0.85, idle: 'idle',
    talks: [
      {
        id: 'mem_forge', when: (s) => s.hasMem('mem_forge') && !s.said('mem_forge'),
        lines: [
          '十年前、あんたとアリア様を送り出した日のことを思い出したんだな……。',
          'あの日は村を守るだけで精一杯だった。今度こそ、アリア様を連れ戻してくれ！',
        ],
        linesEn: [
          'So you remembered the night we saw you and Lady Aria off ten years ago...',
          'Back then, protecting the village was all I could do. This time, bring Lady Aria home!',
        ],
      },
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'kuro_first',
        lines: [
          '久しぶりだな、相棒！ 村の衛兵隊長のクロだ。外は黒い魔物だらけだから気をつけろよ。',
          'Yボタン（PCはTab）で時間を止めて装備ボックスを開き、レーザービームで右手・左手の装備を選べるぞ。',
          'フックショットは木にも建物にも崖にも引っ掛けられる。木登りもうまく使って戦え！',
        ],
        linesEn: [
          'Good to see you awake, partner! I am Kuro, captain of the guard. Watch out for shadow beasts beyond the gate.',
          'Press Y (or Tab on PC) to freeze time, open your Item Box, and aim your laser beam to equip left and right hands.',
          'Your Hookshot latches onto trees, roofs, rocks, and cliffs—and you can climb trees directly too!',
        ],
      },
      {
        id: 'idle', when: () => true,
        lines: ['右後ろのホルスターに剣、左後ろに盾をしまえるぞ。', '木にも崖にも登れるから、高い所を取って戦うのがコツだ！'],
        linesEn: ['Stow your sword over your right shoulder and your shield over your left.', 'Climb trees or cliffs to grab the high ground in battle!'],
      },
    ],
  },
  lina: {
    name: 'リナ', en: 'LINA · HERBALIST', kind: 'adult', pitch: 1.32, idle: 'idle',
    talks: [
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'lina_first',
        lines: [
          'まあ、本当に目覚められたのですね！ 薬草摘みのリナです。ちょうど甘いりんごが採れたところなの。',
          '体力が減ったら装備ボックスからすぐ食べられますよ。満タンを保てば剣のチャージ攻撃も撃てますからね！',
          'はい、旅のお供にどうぞ！',
        ],
        linesEn: [
          'Oh, you really have awakened! I am Lina the herbalist, and I just picked fresh Sun Apples.',
          'Eat them straight from your Item Box anytime—keeping your hearts full unlocks your sword\'s charged beam!',
          'Here, take one for the road!',
        ],
        action: 'gift_apple',
      },
      {
        id: 'idle', when: () => true,
        lines: ['落ちているりんごやきのこは、近づくだけで自動でカバンに入りますよ。', 'ブーメランを投げれば遠くのアイテムも一気に回収できて便利です！'],
        linesEn: ['Apples and mushrooms magnet right into your bag when you walk nearby.', 'Throw your Boomerang to fetch distant items right back to your hand!'],
      },
    ],
  },

  // ── 木漏れ日の集落 (Canopy Hamlet — Forest) ──
  sera: {
    name: 'セラ', en: 'SERA · FOREST KEEPER', kind: 'adult', pitch: 1.28, idle: 'idle',
    talks: [
      {
        id: 'mem_forest', when: (s) => s.hasMem('mem_forest') && !s.said('mem_forest'),
        lines: [
          '森の記憶を思い出してくださったのですね。',
          '湖の「凪の心臓」は本当は砕けて苦しんでいるだけ――アリア様はそう信じて、今も湖で守り続けています。',
          '森の鐘を鳴らし、どうか真実の風を届けてください。',
        ],
        linesEn: [
          'You remembered what happened here in the forest.',
          'The Stillheart in the lake is not evil, only shattered and suffering—Lady Aria believes that even now.',
          'Ring the Forest Bell and carry the healing wind to the lake.',
        ],
      },
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'sera_first',
        lines: [
          '木漏れ日の集落へようこそ、蒼風の騎士様。私は森を守っているセラです。',
          'この森の高い木々は、直接登ることもフックショットで飛び移ることもできますよ。',
          '祠の前の青い光の柱に、十年前アリア様が気づいた「核の正体」が残っています。',
        ],
        linesEn: [
          'Welcome to Canopy Hamlet, Azure Knight. I am Sera, keeper of the Whispering Forest.',
          'You can climb the tall trees here directly or zip from trunk to trunk with your Hookshot.',
          'Touch the blue pillar before the shrine to witness the truth Lady Aria discovered ten years ago.',
        ],
      },
      {
        id: 'idle', when: () => true,
        lines: ['森は霧が深いですが、道しるべの鈴を鳴らせば進む方向へ光の帯が伸びますよ。', '奥の大樹のそばには、青く光る森の聖獣が佇んでいます。'],
        linesEn: ['The forest mist is thick, but ringing your Waybell sends a ribbon of light toward your goal.', 'Near the Elder Tree, the spectral stag still watches over the woods.'],
      },
    ],
  },
  ren: {
    name: 'レン', en: 'REN · FOREST ARCHER', kind: 'adult', pitch: 0.96, idle: 'idle',
    talks: [
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'ren_first',
        lines: [
          'あんたが噂の騎士か。俺は森の弓使い、レンだ。奥には光弾を撃ってくる浮遊魔物がいるぞ。',
          '木に登って上から弓で狙うか、ブーメランやチャージ斬撃で動きを止めると戦いやすいぜ。',
        ],
        linesEn: [
          'So you are the awakened knight. I am Ren, ranger of these woods. Watch out for floating shadow wisps ahead.',
          'Climb a tree for a vantage point with your bow, or stun them with your Boomerang and charged sword beam.',
        ],
      },
      {
        id: 'idle', when: () => true,
        lines: ['フックショットで高い木の上へ飛び乗って、そのままパラセールで滑空すると最高だぜ！'],
        linesEn: ['Zipping up into a tall tree with the Hookshot and launching straight into a glide feels incredible!'],
      },
    ],
  },

  // ── 茜の隊商宿 (Madder Outpost — Canyon) ──
  ruka: {
    name: 'ルカ', en: 'RUKA · CARAVAN MASTER', kind: 'adult', pitch: 0.98, idle: 'idle',
    talks: [
      {
        id: 'mem_canyon', when: (s) => s.hasMem('mem_canyon') && !s.said('mem_canyon'),
        lines: [
          '……十年前の峡谷の戦いを思い出したのか。あんたとアリアが殿を務めてくれたから、俺たちは生き延びたんだ。',
          '峡谷の鐘を鳴らして、また自由に馬を走らせる日を取り戻してくれ！',
        ],
        linesEn: [
          '...You remembered our stand in the canyon ten years ago. We survived because you and Aria held the line.',
          'Ring the Canyon Bell and bring back the days when caravans rode free!',
        ],
      },
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'ruka_first',
        lines: [
          '茜の隊商宿へようこそ！ 隊商長のルカだ。あんたが生きて戻ってくれて本当に嬉しいぜ！',
          '宿のそばに元気な馬がいるから自由に乗ってくれ。馬上なら剣がランスになって突撃できるぞ！',
        ],
        linesEn: [
          'Welcome to Madder Outpost! I am Ruka, Caravan Master. Seeing you back on your feet makes my day!',
          'Take the saddled horse by the inn whenever you want—on horseback your sword becomes a jousting lance!',
        ],
      },
      {
        id: 'idle', when: () => true,
        lines: ['焚き火の上昇気流にパラセールで乗れば、赤い崖の上へ一気に飛べるぜ！'],
        linesEn: ['Open your Paraglider over a bonfire updraft to soar straight up the canyon cliffs!'],
      },
    ],
  },
  doran: {
    name: 'ドラン', en: 'DORAN · ELDER CHRONICLER', kind: 'elder', pitch: 0.78, idle: 'idle',
    talks: [
      {
        id: 'all_mem', when: (s) => s.memCount >= 6,
        lines: [
          '六つの記憶をすべて取り戻したか……！',
          '十年前の大沈黙、アリアの犠牲、そしてお前が交わした約束のすべてが今ひとつに結ばれたな。',
          'さあ祈りの桟橋へ。物語の結末を見届けてくれ！',
        ],
        linesEn: [
          'You have recovered all six memories...!',
          'The Great Stillness, Aria\'s sacrifice, and your promise ten years ago are whole again.',
          'Go now to Prayer Pier and bring this story to its dawn!',
        ],
      },
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'doran_first',
        lines: [
          'ほう、蒼風の騎士が帰ってきたか。わしは島の歴史を語り継ぐドランじゃ。',
          'かつて空に輝いた「蒼天の環」が砕けた十年前から、島は黒い霧に閉ざされておる。',
          '島じゅうの六つの青い光の柱を巡れば、失われたお前の記憶がすべて蘇るぞ。',
        ],
        linesEn: [
          'Ah, the Azure Knight returns. I am Doran, chronicler of Yura Island.',
          'Ever since the Sky-Ring shattered ten years ago, dark mist has stilled our winds.',
          'Seek all six glowing memory pillars across the island to piece together everything you lost.',
        ],
      },
      {
        id: 'idle', when: () => true,
        lines: (s) => [`これまでに取り戻した記憶は ${s.memCount} / 6 つじゃな。`, '五つの集落と祈りの桟橋のそばで、青い光の柱を探してみるといい。'],
        linesEn: (s) => [`You have recovered ${s.memCount} of 6 memories so far.`, 'Look for glowing blue pillars near each settlement and Prayer Pier.'],
      },
    ],
  },
  zaji: {
    name: 'ザジ', en: 'ZAJI · MOUNTAINEER', kind: 'adult', pitch: 0.92, idle: 'idle', demo: 'climb_mesa',
    talks: [
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'zaji_first',
        lines: [
          'よっ、相棒！ 崖登りのザジだ！ 急な崖も太い木も、手を伸ばして掴めばどこでも自由に登れるぜ！',
          'てっぺんまで登ったらそのまま飛び出してパラセールを開きな。最高に気持ちいいぞ！',
        ],
        linesEn: [
          'Hey partner! Zaji the mountaineer here! Reach out and grab any steep cliff or tree trunk to climb freely!',
          'Once you crest the top, leap straight into your Paraglider—there is nothing like it!',
        ],
      },
      {
        id: 'again', when: () => true,
        lines: ['フックショットで岩や木に飛びついてから登り始めるのもおすすめだぜ！'],
        linesEn: ['Try hooking onto a rock or tree first, then climbing right up from there!'],
      },
    ],
  },

  // ── 白銀の観測所 & 祈りの港 (Frost Watch & Pier Hamlet) ──
  yukime: {
    name: 'ユキメ', en: 'YUKIME · FROST OBSERVER', kind: 'adult', pitch: 1.25, idle: 'idle',
    talks: [
      {
        id: 'mem_peaks', when: (s) => s.hasMem('mem_peaks') && !s.said('mem_peaks'),
        lines: [
          'アリア様の残した言葉を見てくださったのですね。',
          '四つの鐘を鳴らせば、凪の心臓を浄化してアリア様を救い出せる――古文書はそう告げています。',
        ],
        linesEn: [
          'You witnessed the message Lady Aria left behind.',
          'When all four bells chime, the Stillheart can be purified and Lady Aria freed—just as the ancient codex foretold.',
        ],
      },
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'yukime_first',
        lines: [
          'よくぞ雪山の観測所まで登ってこられましたね、騎士様。観測者のユキメです。',
          '氷をまとった魔物には炎が効果的ですよ。観測所の横の青い光に、アリア様の大切な伝言が残っています。',
        ],
        linesEn: [
          'You climbed all the way to Frost Watch, Sir Knight. I am Yukime, observatory keeper.',
          'Fire works best against frost-armored foes. Beside this lodge lies the message Lady Aria left for you.',
        ],
      },
      {
        id: 'idle', when: () => true,
        lines: ['雪の峰からパラセールで滑空すると、ユラ島全体と鏡の湖が一望できますよ。'],
        linesEn: ['Gliding off these snowy peaks gives you a breathtaking view of all Yura Island and Mirror Lake.'],
      },
    ],
  },
  toto: {
    name: 'トト', en: 'TOTO · PIER FISHERMAN', kind: 'elder', pitch: 0.82, idle: 'sit',
    talks: [
      {
        id: 'n4', when: (s) => s.n >= 4,
        voicePrefix: 'toto_n4',
        lines: [
          'おおっ！ 四つの鐘がそろって、湖の真ん中へ光の橋が現れたぞ！',
          '桟橋の最後の記憶を見てから渡るといい。アリア様が待ってるぞ、行ってこい！',
        ],
        linesEn: [
          'Look at that! All four bells chimed, and the bridge of light spans Mirror Lake!',
          'Witness the final memory right here on the pier, then go bring Lady Aria home!',
        ],
      },
      {
        id: 'first', when: (s) => !s.met,
        voicePrefix: 'toto_first',
        lines: [
          'やあ騎士様、港の釣り人トトだよ。十年もの間、この桟橋から湖の小島を見守り続けてきたのさ。',
          '四つの鐘がすべて鳴れば光の橋が架かる。桟橋のたもとの青い光に、あの日最後の記憶が残ってるよ。',
        ],
        linesEn: [
          'Ah, Sir Knight—I am Toto the fisherman. For ten years I have kept watch over that islet from this pier.',
          'Ring all four bells to summon the light bridge. The final memory from that fateful night glows right beside this dock.',
        ],
      },
      {
        id: 'idle', when: () => true,
        lines: (s) => [`これまでに鳴った鐘は ${s.n} / 4 つだね。`, '風が戻れば、湖の魚もまた元気に跳ねだすさ。'],
        linesEn: (s) => [`${s.n} of 4 Bell Towers have rung so far.`, 'Once the wind returns, the lake fish will leap again!'],
      },
    ],
  },
};
export const NPC_IDS = Object.keys(NPC_DEFS);
