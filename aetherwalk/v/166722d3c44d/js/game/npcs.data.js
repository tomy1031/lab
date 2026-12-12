// js/game/npcs.data.js — The 16 clear, grounded RPG characters across 5 bustling towns on Yura Island.
// Zero made-up jargon: friendly, polite, immediately understandable conversations + Adventurers' Guild & Shop NPCs.

const LEFT_JA = ['', '3', '2', '1'];
const LEFT_EN = ['', 'three', 'two', 'one'];

export const NPC_DEFS = {
  // ── ミドリノ町 (Greenfield Town — South Capital) ──
  leon: {
    name: 'ギルド長レオン', en: 'GUILD MASTER LEON', kind: 'adult', pitch: 0.84, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_leon_first', when: (s) => !s.met,
        lines: [
          'おお、ようやく目を覚ましたか！ 俺はミドリノ町の冒険者ギルド長、レオンだ。',
          '君が眠っていた1年のあいだ、俺たちは魔物に対抗するためにこのギルドを立ち上げたんだ。',
          '魔物を倒してレベルを上げ、ギルド依頼の報酬でゴールドと経験値を稼ごう。依頼ボードを開くぞ！',
        ],
        linesEn: [
          'You are finally awake! I am Leon, Master of the Greenfield Adventurers\' Guild.',
          'While you recovered over the past year, we built this Guild to stand against the Shadow King\'s monsters.',
          'Level up by fighting monsters and claim Guild quest bounties for Gold and EXP. Let us open the Quest Board!',
        ],
        action: 'guild',
      },
      {
        id: 'idle', voicePrefix: 'v4_leon_idle', when: () => true,
        lines: [
          'よく来たな！ ギルドの依頼は達成したらここで報酬（ゴールド＆経験値）を受け取れるぞ。',
          'さあ、冒険者ギルドの依頼ボードを確認しよう！',
        ],
        linesEn: [
          'Welcome back to the Guild! Turn in completed quests here for Gold and EXP.',
          'Let us check the Adventurers\' Guild Quest Board!',
        ],
        action: 'guild',
      },
    ],
  },
  marco: {
    name: '道具屋マルコ', en: 'SHOPKEEPER MARCO', kind: 'adult', pitch: 1.0, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_marco_first', when: (s) => !s.met,
        lines: [
          'いらっしゃい！ ミドリノ町の道具・武器屋マルコだよ。元気になって本当によかった！',
          'ここではゴールドを使って回復ポーションや矢・爆弾、それに剣・盾・魔力の指輪の永久強化が買えるんだ。',
          '町の中は安全だから、冒険の前にしっかり準備していってね！ お店を開くよ！',
        ],
        linesEn: [
          'Welcome! I am Marco of the Greenfield Item & Gear Shop. So glad you are back on your feet!',
          'Spend Gold here on healing potions, mana potions, arrows, bombs, and permanent sword, shield, and magic ring upgrades.',
          'Towns are completely safe from monsters, so stock up anytime! Opening the shop now!',
        ],
        action: 'shop',
      },
      {
        id: 'idle', voicePrefix: 'v4_marco_idle', when: () => true,
        lines: [
          'いらっしゃいませ！ 旅の道具や装備の強化が必要かな？',
          'さっそく品ぞろえを見ていってくれ！',
        ],
        linesEn: [
          'Welcome! Need potions, arrows, or stronger gear for the road?',
          'Take a look at what is in stock!',
        ],
        action: 'shop',
      },
    ],
  },
  towa: {
    name: 'トワ', en: 'TOWA · MINA\'S SISTER', kind: 'adult', pitch: 1.35, idle: 'idle',
    appear: () => true,
    talks: [
      {
        id: 'n4', voicePrefix: 'v4_towa_n4', when: (s) => s.n >= 4,
        lines: [
          'やったね！ 4つの結界塔がすべて解放されて、湖の城へ光の橋が架かったよ！',
          '中央のミナト町の桟橋から湖の城へ渡れるわ。姉のミナを必ず助け出して！',
        ],
        linesEn: [
          'You did it! All 4 Barrier Towers are unlocked, and the bridge of light to Lake Castle has appeared!',
          'Cross from Harbor Town pier and bring my sister Mina home safely!',
        ],
      },
      {
        id: 'n1', when: (s) => s.n >= 1,
        lines: (s) => [
          '結界塔を1つ解放できたんだね！ すごいよ！',
          s.n === 1 ? '残りの塔はあと3つ（西の森・東の峡谷・北の雪山）。町のギルドやお店で強くなりながら進もう！' : `残りの結界塔はあと${LEFT_JA[s.n] || '少し'}つだよ！`,
        ],
        linesEn: (s) => [
          'You unlocked a Barrier Tower! Well done!',
          s.n === 1 ? 'Three towers left: West Forest, East Canyon, and North Snow Peaks. Level up and gear up in town!' : `Only ${LEFT_EN[s.n] || 'a few'} Barrier Towers left!`,
        ],
      },
      {
        id: 'first', voicePrefix: 'v4_towa_first', when: () => true,
        lines: [
          'あっ……やっと目を覚ましたんだね！ ミナの妹のトワだよ。1年間ずっと心配してたんだから！',
          '1年前、魔王軍が町を襲ったとき、あなたは橋でみんなを守って倒れてしまったの。姉のミナは今も湖の城に囚われているわ。',
          'まずはミドリノ町の「冒険者ギルド」と「道具・武器屋」に寄って、それから4つの結界塔を目指そう！ 1〜4キー（または音声）で魔法も使えるよ！',
        ],
        linesEn: [
          'Oh... you are finally awake! I am Towa, Mina\'s younger sister. We have been looking after you for a whole year!',
          'One year ago, you fell on the lake bridge saving everyone from the Shadow King\'s monsters, and Mina was taken to Lake Castle.',
          'Visit the Adventurers\' Guild and Shop right here in Greenfield Town, then head for the 4 Barrier Towers! Try your magic with keys 1–4 or voice casting too!',
        ],
      },
    ],
  },
  gando: {
    name: '鍛冶屋ガンド', en: 'BLACKSMITH GANDO', kind: 'elder', pitch: 0.72, idle: 'work',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_gando_first', when: (s) => !s.met,
        lines: [
          'おおっ、やっと起きたか！ 鍛冶屋のガンドだ。1年も寝込んでたとは思えん良い目をしてるな！',
          '右後ろに剣、左後ろに盾を背負えるように整えてある。馬に乗れば剣はランスに変形し、HP満タンで長押しすれば光の斬撃も放てるぞ！',
          '強敵の剣士は盾で防御してくるから、強攻撃やファイア・サンダーで防御を崩して戦うんだぞ！',
        ],
        linesEn: [
          'Well look who finally woke up! I am Gando the blacksmith. Glad to see you back in action!',
          'Your sword rests over your right shoulder and shield over your left. Ride a horse to turn it into a lance, or hold trigger at full HP for a Sword Beam!',
          'Tough swordsmen guard frontal slashes—break their stance with heavy swings, Fire, or Thunder!',
        ],
        action: 'smith',
      },
      {
        id: 'shield', voicePrefix: 'v4_gando_shield', when: (s) => s.has('shield') && s.has('sword') && s.drill === 0,
        lines: ['いい盾を持ってるな。そこの木人で、盾の弾き返し（パリィ）を練習していくか？'],
        linesEn: ['That is a fine shield. Want to practice shield parrying on the training dummy?'],
        ask: '盾パリィの練習をする？', askEn: 'Practice shield parrying?', yes: 'drill', no: 'smith',
      },
      {
        id: 'idle', voicePrefix: 'v4_gando_idle', when: () => true,
        lines: ['光のかけらがあればここで剣を鍛えられるぞ。ゴールドならマルコの道具・武器屋でも強化できるからな！'],
        linesEn: ['Bring Light Shards to temper your sword here, or visit Marco\'s shop to upgrade gear with Gold!'],
        action: 'smith',
      },
    ],
  },
  hana: {
    name: '宿屋のハナ', en: 'INNKEEPER HANA', kind: 'adult', pitch: 1.24, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_hana_first', when: (s) => !s.met,
        lines: [
          'おかえりなさい！ 宿屋のハナよ。1年間よく頑張ったわね、目が覚めて本当に安心したわ。',
          '町の中は結界と衛兵のおかげで魔物は絶対に入ってこないから、いつでも休みに来てね。',
          'さあ温かいシチューをどうぞ。HPもMPも全回復してあげるわ！',
        ],
        linesEn: [
          'Welcome back! I am Hana of the Greenfield Inn. I am so relieved to see you awake after a whole year.',
          'Monsters can never enter our towns, so come rest whenever you are tired.',
          'Have some warm stew—it will restore all your HP and MP!',
        ],
        action: 'heal',
      },
      {
        id: 'idle', voicePrefix: 'v4_hana_idle', when: () => true,
        lines: ['おかえりなさい！ 冒険で疲れたら、いつでも話しかけてね。HPとMPを全回復してあげるわ。'],
        linesEn: ['Welcome back! Talk to me anytime to restore all of your HP and MP for free.'],
        action: 'heal',
      },
    ],
  },
  kuro: {
    name: '衛兵隊長クロ', en: 'GUARD CAPTAIN KURO', kind: 'adult', pitch: 0.85, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_kuro_first', when: (s) => !s.met,
        lines: [
          '久しぶりだな！ ミドリノ町の衛兵隊長クロだ。町の中は俺たちが守っているから、魔物は一切入ってこないぞ。',
          '町の外に出ると、東や北へ行くほど高レベルの強い魔物が出る。最初は南の草原でレベルを上げるのがおすすめだ。',
          '1〜4キー（またはマイクをONにして「ヒール」「ファイア」「アイス」「サンダー」と唱える）で魔法も使えるから試してみろよ！',
        ],
        linesEn: [
          'Good to see you awake! I am Kuro, captain of the town guard. Monsters cannot step foot inside any town.',
          'Monsters grow higher level as you travel west, east, and north—level up in Greenfield Plains first.',
          'Try your 4 spells with keys 1–4, or turn on the mic and speak "Heal", "Fire", "Ice", or "Thunder" out loud!',
        ],
      },
      {
        id: 'idle', voicePrefix: 'v4_kuro_idle', when: () => true,
        lines: ['強敵は攻撃のあいだに防御やバックステップをしてくる。アイスで凍らせるか、サンダーで防御を砕くのがコツだぞ！'],
        linesEn: ['Tough monsters guard and backstep in duels. Freeze them with Ice or shatter their guard with Thunder!'],
      },
    ],
  },
  lina: {
    name: '薬草屋リナ', en: 'HERBALIST LINA', kind: 'adult', pitch: 1.32, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_lina_first', when: (s) => !s.met,
        lines: [
          'おはようございます！ 薬草摘みのリナです。目覚めたばかりでお腹が空いているでしょう？',
          '甘い陽りんごをどうぞ！ 体力が減ったらアイテムボックス（Tab / Y）かヒール魔法ですぐ回復できますからね。',
        ],
        linesEn: [
          'Good morning! I am Lina the herbalist. You must be hungry after resting for so long!',
          'Please take these fresh Sun Apples! You can eat from your Item Box (Tab / Y) or cast Heal anytime.',
        ],
        action: 'gift_apple',
      },
      {
        id: 'idle', voicePrefix: 'v4_lina_idle', when: () => true,
        lines: ['魔物のドロップやギルド依頼でゴールドが貯まったら、お隣のマルコさんのお店でポーションや指輪を買ってみてくださいね！'],
        linesEn: ['Once you earn Gold from monsters and Guild quests, visit Marco\'s shop next door for potions and rings!'],
      },
    ],
  },
  mio: {
    name: 'ミオ', en: 'MIO · TOWN GIRL', kind: 'child', pitch: 1.68, idle: 'run', twin: 'sora',
    talks: [
      {
        id: 'camp', voicePrefix: 'v4_mio_camp', when: () => true,
        lines: [
          'ねえねえ！ 高い木や崖を登ってジャンプしたら、パラセールで空を飛べるんでしょ？',
          'フックショットで木の上までビューンって飛ぶのもかっこいいよね！',
        ],
        linesEn: [
          'Hey, hey! If you climb a tall tree or cliff and jump, you can glide through the sky with your Paraglider, right?',
          'Zipping straight up into trees with the Hookshot looks so cool too!',
        ],
      },
    ],
  },
  sora: {
    name: 'ソラ', en: 'SORA · TOWN BOY', kind: 'child', pitch: 1.48, idle: 'run', twin: 'mio',
    talks: [
      {
        id: 'camp', voicePrefix: 'v4_sora_camp', when: () => true,
        lines: [
          '町の入口に大きな馬がいるよ！ 乗るとすっごく見晴らしが高くて気持ちいいんだって！',
          '馬に乗ってる時は降りるボタンを長押ししないと降りないから、戦うときも安心だよ！',
        ],
        linesEn: [
          'There is a tall horse right by the town gate! Riding gives you an awesome high view over the plains!',
          'You have to hold the dismount button to get off, so you will never fall off by accident in battle!',
        ],
      },
    ],
  },

  // ── キノハの町 (Leafwood Town — West Forest) ──
  sera: {
    name: '学者セラ', en: 'SCHOLAR SERA', kind: 'adult', pitch: 1.28, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_sera_first', when: (s) => !s.met,
        lines: [
          'キノハの町へようこそ！ 森のギルド支部で魔法を研究しているセラです。',
          'この森の魔物はレベル4〜6ほどあります。アイス魔法で動きを凍らせると安全に戦えますよ。',
          'ギルドの依頼報告もここで受け付けています。ボードを確認されますか？',
        ],
        linesEn: [
          'Welcome to Leafwood Town! I am Sera, researcher at the Forest Guild branch.',
          'Monsters in these woods are around Lv.4–6. Try freezing them with Ice magic to control the fight!',
          'You can also turn in Adventurers\' Guild quests right here!',
        ],
        action: 'guild',
      },
      {
        id: 'idle', voicePrefix: 'v4_sera_idle', when: () => true,
        lines: ['キノハの町は安全地帯です。ギルド依頼の確認や、森の塔への準備にご活用ください。'],
        linesEn: ['Leafwood Town is a safe zone. Check the Guild board anytime before heading to the Forest Tower.'],
        action: 'guild',
      },
    ],
  },
  ren: {
    name: '弓使いレン', en: 'RANGER REN', kind: 'adult', pitch: 0.96, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_ren_first', when: (s) => !s.met,
        lines: [
          'キノハの町までよく来たな！ 森のレンジャーで道具屋もやってるレンだ。',
          '森の奥には浮遊する魔道士がいる。盾で光弾を弾き返すか、サンダーで一気に落とすのがおすすめだぜ。買い物していくか？',
        ],
        linesEn: [
          'Glad you made it to Leafwood Town! I am Ren—forest ranger and local outfitter.',
          'Watch out for floating Shadow Mages deeper in the woods. Reflect their bolts with your shield or zap them with Thunder! Want to browse the shop?',
        ],
        action: 'shop',
      },
      {
        id: 'idle', voicePrefix: 'v4_ren_idle', when: () => true,
        lines: ['矢やポーションが足りなくなったら声をかけてくれ。森の道具屋を開くぜ！'],
        linesEn: ['Running low on arrows or potions? Let us open the Forest Shop!'],
        action: 'shop',
      },
    ],
  },

  // ── アカネの宿場町 (Redrock Market Town — East Canyon) ──
  ruka: {
    name: '商人ルカ', en: 'MERCHANT RUKA', kind: 'adult', pitch: 0.98, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_ruka_first', when: (s) => !s.met,
        lines: [
          'アカネの宿場町へようこそ！ 大市場の商人頭ルカだ。ここまで来られたとは頼もしいな！',
          '東の峡谷の魔物はレベル7〜10の強敵ぞろいだ。ゴールドが貯まっていたら、ここで剣・盾・魔力の指輪を強化していくといいぞ！',
        ],
        linesEn: [
          'Welcome to Redrock Market Town! I am Ruka, chief merchant of the bazaar.',
          'Eastern canyon monsters are Lv.7–10. Spend your Gold here to upgrade your blade, shield, and Arcane Ring!',
        ],
        action: 'shop',
      },
      {
        id: 'idle', voicePrefix: 'v4_ruka_idle', when: () => true,
        lines: ['大市場へようこそ！ ポーションも武具強化もなんでも揃ってるぞ！'],
        linesEn: ['Welcome to the Redrock Bazaar! Potions and permanent gear upgrades ready whenever you are!'],
        action: 'shop',
      },
    ],
  },
  doran: {
    name: '長老ドラン', en: 'ELDER DORAN', kind: 'elder', pitch: 0.78, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_doran_first', when: (s) => !s.met,
        lines: [
          'ほう、よく来てくれたな。アカネの宿場町の長老ドランじゃ。',
          '1年前の襲撃以来、島の5つの町は互いに連絡を取り合って魔王軍に耐えてきた。',
          '各地に残る6つの記憶の柱を巡れば、あの日何が起きたのかすべて思い出すじゃろう。休んでいくなら回復してやろう！',
        ],
        linesEn: [
          'Ah, welcome traveler. I am Elder Doran of Redrock Market Town.',
          'Since the attack a year ago, all five towns on the island have stood together against the Shadow King.',
          'Visit the 6 glowing memory pillars across the towns to recall everything from that night. Rest up here!',
        ],
        action: 'heal',
      },
      {
        id: 'idle', when: (s) => true,
        lines: (s) => [`これまでに見た記憶は ${s.memCount} / 6 つじゃな。疲れたらいつでも休んで回復していくといい。`],
        linesEn: (s) => [`You have recalled ${s.memCount} of 6 memories. Rest here anytime for a full HP & MP heal.`],
        action: 'heal',
      },
    ],
  },
  zaji: {
    name: 'ガイドのザジ', en: 'GUIDE ZAJI', kind: 'adult', pitch: 0.92, idle: 'idle', demo: 'climb_mesa',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_zaji_first', when: (s) => !s.met,
        lines: [
          'よっ！ 峡谷ガイドのザジだ！ 急な赤い崖も太い木も、手を伸ばして掴めば自由に登れるぜ！',
          'フックショットで一気に上の崖へ飛びついて、頂上からパラセールで滑空するのが最高だぞ！',
        ],
        linesEn: [
          'Hey there! I am Zaji the canyon guide! Grab any steep red cliff or tree trunk to climb freely!',
          'Hookshot up to high ledges and launch into your Paraglider—best shortcut in the canyon!',
        ],
      },
      {
        id: 'again', voicePrefix: 'v4_zaji_again', when: () => true,
        lines: ['高い崖の上にある峡谷の塔も、登攀とフックショットがあればすぐだぜ！'],
        linesEn: ['The Canyon Tower up on the ridge is easy to reach with climbing and your Hookshot!'],
      },
    ],
  },

  // ── シロユキの砦町 & ミナト町 (Snowcrest Bastion & Harbor Town) ──
  yukime: {
    name: '司令官ユキメ', en: 'COMMANDER YUKIME', kind: 'adult', pitch: 1.25, idle: 'idle',
    talks: [
      {
        id: 'first', voicePrefix: 'v4_yukime_first', when: (s) => !s.met,
        lines: [
          'シロユキの砦町までよく登ってこられましたね。北の砦の司令官ユキメです。',
          '雪山の重装騎士はレベル10以上の難敵ですが、ファイア魔法で氷の鎧を溶かし、サンダーで防御を崩せば確実に勝てます。',
          '北のギルド支部で報酬を受け取り、体力を整えてから雪山の塔へ挑んでください！',
        ],
        linesEn: [
          'Impressive climb reaching Snowcrest Bastion. I am Commander Yukime of the Northern Guild.',
          'The Frost Knights here are Lv.10+, but Fire melts their ice armor and Thunder shatters their guard.',
          'Claim your Guild rewards here and prepare before tackling the northern tower!',
        ],
        action: 'guild',
      },
      {
        id: 'idle', voicePrefix: 'v4_yukime_idle', when: () => true,
        lines: ['北のギルド支部へようこそ。依頼の報告はこちらで承ります。'],
        linesEn: ['Welcome to the Northern Guild branch. Let us review your completed quests.'],
        action: 'guild',
      },
    ],
  },
  toto: {
    name: '港番トト', en: 'HARBORMASTER TOTO', kind: 'elder', pitch: 0.82, idle: 'sit',
    talks: [
      {
        id: 'n4', voicePrefix: 'v4_toto_n4', when: (s) => s.n >= 4,
        lines: [
          'おおっ！ 4つの結界塔をすべて解放したな！ 湖の城へ光の橋が現れたぞ！',
          'ミナが待っている。しっかり回復して、いざ決戦だ！',
        ],
        linesEn: [
          'Look! All 4 Barrier Towers are unlocked and the bridge of light to Lake Castle has risen!',
          'Mina is waiting. Rest up, stock up, and bring her home!',
        ],
        action: 'heal',
      },
      {
        id: 'first', voicePrefix: 'v4_toto_first', when: (s) => !s.met,
        lines: [
          'やあ、ミナト町の港番トトだよ。正面の湖の真ん中に見えるのが、ミナが囚われている湖の城さ。',
          '4つの結界塔をすべて解放すれば光の橋が架かる。港の市場で買い物もできるから、準備を整えて挑むんだよ！',
        ],
        linesEn: [
          'Hello there! I am Toto, harbormaster of Harbor Town. Across the water lies Lake Castle where Mina is held.',
          'Unlock all 4 Barrier Towers to raise the bridge of light. Rest here and use the harbor market anytime!',
        ],
        action: 'shop',
      },
      {
        id: 'idle', when: (s) => true,
        lines: (s) => [`これまでに解放した結界塔は ${s.n} / 4 つだね。港のお店もいつでも使ってくれ！`],
        linesEn: (s) => [`${s.n} of 4 Barrier Towers unlocked so far. Feel free to use our harbor shop anytime!`],
        action: 'shop',
      },
    ],
  },
};
export const NPC_IDS = Object.keys(NPC_DEFS);
