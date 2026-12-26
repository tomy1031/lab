// js/game/story.data.js — 物語のせりふ（文だけ）。[だれ, 日本語, 英語, 声の演技]。場面の動きは storyScenes.js、ミナのひとことは mina.js
// id は `<まとまり>_<番号>`。声を録音するときは tools/voice_manifest.mjs がここを読む。
export const LINES = {
  // ── 焚き火のひととき：休むたびに、ひとつ（塔の数で中身が変わる） ──
  fire_0: [
    ['mina', '火って、ふしぎ。見てるだけで、おなかがすいてくるの。……すかないけど。', "Fire is strange. Just watching it makes me hungry. ...Well, not really.", 'playful'],
    ['mina', 'ねえ。こげたパン、すき？ わたしのは、ぜんぶこげてるから。……すきって、言って。', "Hey. Do you like burnt bread? Mine always burns, so... say you do.", 'shy'],
    ['mina', 'ふふ、言わせちゃった。おやすみ。火の番は、わたしがしてるね。', "Hehe, I made you say it. Good night. I'll keep watch over the fire.", 'gentle'],
  ],
  fire_1: [
    ['mina', '見て。手が、ちょっとだけ見えるの。火にかざすと……ほら。すけて、星みたい。', "Look. You can almost see my hand. If I hold it to the fire... there. It shines through, like stars.", 'wonder'],
    ['mina', 'あなたの手、豆だらけ。……痛い？ 剣って、ほんとは、重いんだね。', "Your hands are covered in blisters. ...Do they hurt? A sword must be so heavy.", 'soft'],
    ['mina', '重くなったら、半分もつよ。わたし、けっこう力もちなんだから。', "When it gets too heavy, I'll carry half. I'm stronger than I look.", 'bright'],
  ],
  fire_2: [
    ['mina', 'ねえ、笑わないでね。……わたしたちが、はじめて会った日のこと、話して？', "Promise not to laugh. ...Will you tell me about the day we first met?", 'hesitant'],
    ['mina', '……わすれたんじゃないよ？ ただ、あなたの声で、ききたいの。', "...It's not that I forgot, okay? I just want to hear it in your voice.", 'hiding something'],
    ['mina', 'うん。……うん。そっか。いい日だったんだね。', "Mm-hm. ...Mm-hm. I see. It must have been a lovely day.", 'on the edge of tears'],
  ],
  fire_3: [
    ['mina', '……あったかい。火じゃなくて、となりが。', "...It's warm. Not the fire. This side of me.", 'very soft'],
    ['mina', 'もしね。もし、わたしが「はじめまして」って言ったら。……おこらないで、いてくれる？', "If... if I ever say \"Nice to meet you\" to you... will you try not to be angry?", 'scared, smiling'],
    ['mina', 'なんて、ね。もう寝なさい、ねぼすけさん。……すきな歌、うたってあげる。', "Just kidding. Go to sleep, sleepyhead. ...I'll sing you the song you like.", 'gentle'],
  ],
  fire_4: [
    ['mina', 'あしたは、お城だね。……ねえ、なにを話そうか。最後みたいで、へんだね。', "Tomorrow is the castle. ...What should we talk about? It feels like a last night. How silly.", 'quiet'],
    ['mina', 'じゃあ、約束。帰ったら、パンを焼くの、手伝って。こがす役は、わたしね。', "Then a promise. When we get home, help me bake. I'll be in charge of burning it.", 'laughing through tears'],
    ['mina', '……手、はなさないで。朝まで。', "...Don't let go of my hand. Not until morning.", 'whisper'],
  ],
  fire_6: [
    ['mina', 'ねえ、きいて。きょう、三つも思い出したの。あなたの寝ぐせと、寝ぐせと、寝ぐせ！', "Guess what. I remembered three things today. Your bed hair, your bed hair, and your bed hair!", 'laughing'],
    ['mina', 'わすれたぶんは、これから作ろう？ 時間は、たっぷりあるんだから。', "We can make new ones for all the ones I lost. We have plenty of time.", 'happy'],
    ['mina', '……おやすみ。また、あしたね。', "...Good night. See you tomorrow.", 'content'],
  ],
  // ── 目覚めの朝：風のあかりとの出会い ──
  st_wake: [
    ['light', '……ねえ。きこえる？', '...Hey. Can you hear me?', 'far away, whisper'],
    ['light', 'よかった。やっと、風が……あなたに、とどいた。', 'Oh, good. The wind... it finally reached you.', 'relief'],
    ['mina', 'ミナだよ。からだは、まだお城の中。でもね、声だけ……風にのって、逃げてきちゃった。', "It's me, Mina. My body is still in the castle. But my voice... I rode the wind and slipped away.", 'playful, a little proud'],
    ['mina', 'いっしょに行こう？ こんどは、わたしが……あなたの道を、てらすから。', "Let's go together. This time, I'll be the one who lights your way.", 'gentle'],
  ],
  // ── 記憶 1：はじめて、風とはなした日 ──
  mem_awakening: [
    ['mina_kid', '……ないてないもん。', "...I'm not crying.", 'sulking child'],
    ['mina_kid', 'みんなね、うそだって言うの。風が、しゃべるわけないって。', 'Everyone says I made it up. They say the wind can\'t talk.', 'hurt'],
    ['narrator', 'きみは何も言わずに、となりへ座った。', 'You said nothing, and sat down beside her.', ''],
    ['mina_kid', '……あなたは、わらわないの？', "...You're not going to laugh?", 'surprised, hopeful'],
    ['mina_kid', 'あっ、いまの！ きこえた？ 「よろしくね」だって！', 'There! Did you hear it? It said "Nice to meet you!"', 'delighted'],
    ['mina_kid', 'じゃあ、この風……半分あげる。ふたりで、はんぶんこ！', "Then this wind... I'll give you half. Half for you, half for me!", 'beaming'],
    ['mina', 'あの日からね。わたしの風は、ずっと半分、あなたのものだったんだよ。', 'Ever since that day, half of my wind has always been yours.', 'present-day Mina, tender'],
  ],
  // ── 記憶 2：ハーブパンの、はじまり ──
  mem_forge: [
    ['gando', 'おい……ミナ。俺の炉で、いったい何を焼いた。', 'Hey... Mina. What exactly did you bake in my forge?', 'low, dangerous'],
    ['mina', 'えっと……パン、です。パンに、なる予定でした。', 'Um... bread. It was going to be bread.', 'tiny voice'],
    ['gando', '炭だな。うちの炭より、いい炭だ。', "That's charcoal. Better charcoal than mine.", 'deadpan'],
    ['mina', 'もうっ！ ……ねえ、あなた。ひとくちだけ。ね？ おねがい。', 'Oh, stop it! ...Hey. Just one bite. Please?', 'embarrassed, then pleading'],
    ['narrator', 'きみは食べた。ぜんぶ、食べた。……ものすごい音がした。', 'You ate it. All of it. ...It made a terrible crunch.', ''],
    ['mina', '……おいしいって、言った。うそつき。すっごい顔、してるのに。', '...You said it was good. Liar. You should see your face.', 'laughing, near tears'],
    ['mina', 'きめた。いつか、ほんとうの「おいしい」を言わせるの。それまで……どこにも行かないでね？', "That's it. One day I'll make you say it and mean it. Until then... don't go anywhere, okay?", 'determined, then soft'],
  ],
  // ── 記憶 3：森でうたった、ないしょの歌 ──
  mem_forest: [
    ['narrator', 'その夜、森はひとつの歌に、耳をすませていた。', 'That night, the whole forest was listening to a single song.', ''],
    ['sera', '……その歌。どこで、おぼえたの？', '...That song. Where did you learn it?', 'shaken'],
    ['mina', 'え？ ……わからない。気がついたら、知ってたの。', "Huh? ...I don't know. I just always knew it.", 'puzzled'],
    ['sera', '風の巫女の歌よ。三百年前、この島の風は、ひとりの女の子が歌って吹かせていたの。', 'It belongs to the Wind Maiden. Three hundred years ago, one girl sang, and that was what made the wind blow.', 'quiet'],
    ['mina', 'すてき。……その子は、それから、どうなったの？', 'How lovely. ...What happened to her, after that?', 'innocent'],
    ['sera', '……大きな嵐の日に、島を守って、風になったわ。', '...On the day of the great storm, she saved the island, and became the wind.', 'sorrow'],
    ['mina', 'そっか。……風になったら、もう、手をつなげないね。', "I see. ...If you become the wind, you can't hold hands anymore.", 'to the player, a small smile'],
  ],
  // ── 記憶 4：市場でえらんだ、おくりもの ──
  mem_canyon: [
    ['ruka', 'いらっしゃい！ ……おや、今日はひとりかい。めずらしいね。', "Welcome! ...Oh? On your own today? That's rare.", 'cheerful'],
    ['mina', 'しーっ！ あの人には、ないしょなの。……おくりもの、だから。', "Shh! It's a secret. ...It's a present.", 'hushed'],
    ['ruka', 'へえ〜え？ おくりもの、ねえ。', 'Ohh? A present, you say.', 'teasing'],
    ['mina', 'ち、ちがうの！ ただ、あの人、いつもすぐ高い所から落ちるから！', "N-not like that! It's just, they're always falling off high places!", 'flustered'],
    ['ruka', 'はいはい。なら、これだね。風をつかむ、青い布。うまく縫えば、空だって歩けるよ。', "Sure, sure. Then this is the one. Blue cloth that catches the wind. Sew it well, and you could walk the sky.", 'warm'],
    ['mina', '……うん。これにする。落ちても、わたしの風が受けとめるの。', "...Yes. This one. Then even if they fall, my wind will catch them.", 'tender'],
    ['narrator', 'その布は、いまも、きみの背にある。風衣――ミナが縫った、翼。', 'You still carry that cloth on your back. The wind cloak: the wings Mina sewed.', ''],
  ],
  // ── 記憶 5：雪の砦の、うそ ──
  mem_peaks: [
    ['yukime', '……では、まことなのだな。あの影は、おまえを連れに来ると。', '...Then it is true. That shadow is coming for you.', 'grave'],
    ['mina', 'はい。風が、教えてくれました。わたしが行けば……島の風は、もう少しだけ、止まらずにいられるって。', 'Yes. The wind told me. If I go... the island\'s wind can keep blowing, for a little longer.', 'calm'],
    ['yukime', 'あの者には、話したのか。', 'Have you told them?', ''],
    ['mina', '言ったら、ぜったい止めるから。……だから、ないしょです。', "If I did, they'd never let me go. ...So it's a secret.", 'laughing it off'],
    ['yukime', '……つらい役を、させてくれる。', '...A cruel thing to ask of me.', 'low'],
    ['mina', '……ほんとは、こわいです。パンも、まだ……いちども、ちゃんと焼けてないのに。', "...Honestly, I'm scared. And I still haven't baked it right. Not even once.", 'voice breaks'],
  ],
  // ── 記憶 6：さいごの、半分 ──
  mem_pier: [
    ['mina', '……ねえ、おぼえてる？ この風、半分あげるって、言ったよね。', '...Hey, do you remember? I said I\'d give you half of this wind.', 'whisper, crying'],
    ['mina', '残りの半分も……ぜんぶ、あげる。', "The other half, too... You can have it all.", 'resolve'],
    ['mina', 'これね、わたしの思い出なの。あなたと見た、ぜんぶ。', "This is my memory. Everything you and I ever saw.", 'gentle'],
    ['mina', 'だから……つぎに会ったら、わたし、あなたのこと……わからないかも、しれない。', "So... the next time we meet, I might not... know who you are.", 'breaking'],
    ['mina', 'でも、だいじょうぶ。また「はじめまして」から……はじめようね。', "But it's all right. We'll just start over, from \"Nice to meet you.\"", 'smiling through tears'],
    ['narrator', 'そしてミナは、一度もふり返らずに、影のほうへ歩いていった。', 'And Mina walked toward the shadow, without once looking back.', ''],
  ],
  // ── 塔が鳴るたびに、ミナがもどってくる（塔の数の順）──
  tower_1: [
    ['mina', 'わあ……！ 見て、見て！ 手が、ある！ ……ちょっと、すけてるけど。', 'Whoa...! Look, look! I have hands! ...A little see-through, though.', 'overjoyed'],
    ['mina', '塔が鳴ると、お城にしばられた風がほどけるの。そのぶん、わたしがもどってくるみたい。', "When a tower rings, the wind bound in the castle comes loose. And a little more of me comes back.", ''],
    ['mina', 'だから、はい。この風、つかって。どこからでも、あなたを空へ押しあげるから。', "So, here. Use this wind. Wherever you are, I'll lift you into the sky.", 'proud'],
    ['mina', 'いいながめ……。この塔、のぼるの、はじめて。……え？ まえにも、いっしょに来た？', "What a view... My first time up a bell tower. ...Huh? We've been here before?", 'light, then puzzled'],
  ],
  tower_2: [
    ['mina', '色が、もどってきた！ ほら、リボンの青。……どう？ ちょっとは、見られるようになった？', "My colors are back! See, the blue of my ribbon. ...Well? Am I a bit more presentable?", 'twirl'],
    ['mina', 'あなたが痛いのを、見てるだけなのは……もう、いや。うまく受けとめたら、わたしが風で手当てするね。', "I can't stand just watching you get hurt. When you read a blow just right, I'll heal you with the wind.", 'earnest'],
    ['mina', 'はやく、トワにも見せたいな。トワ……えっと。……妹。うん。わたしの、妹。', "I can't wait to show Towa. Towa... um. ...My sister. Right. My little sister.", 'falters'],
  ],
  tower_3: [
    ['mina', '……手、出して。', '...Give me your hand.', 'shy'],
    ['mina', 'ほら！ さわれた！ ……あったかい。あったかいって、こんなだった。', "There! I can touch you! ...You're warm. So that's what warm feels like.", 'overwhelmed'],
    ['mina', 'こんどは、いっしょに戦うからね。あなたの剣のうしろから、わたしの風が追いかける。', "From now on, I fight with you. Right behind your sword, my wind will follow.", 'spirited'],
    ['mina', 'ねえ。わたしの、いちばん好きな食べもの……なんだったっけ。……ううん！ なんでもない！', "Hey. My favorite food of all... what was it again? ...No! Never mind!", 'too bright'],
  ],
  tower_4: [
    ['mina', 'ぜんぶの塔が、歌ってる……。ねえ、見て。湖に、橋がかかるよ。', "All the towers are singing... Look. A bridge is forming across the lake.", 'awe'],
    ['mina', '……ごめんね。ずっと、かくしてたことがあるの。', "...I'm sorry. There's something I've been hiding.", 'quiet'],
    ['mina', '塔が鳴るたびに、わたしはもどってくる。でも、もどるたびに……思い出が、こぼれていくの。', 'Each time a tower rings, I come back. But each time I come back... my memories spill away.', ''],
    ['mina', 'あなたの名前が……もう、思い出せないの。', "Your name... I can't remember it anymore.", 'crying'],
    ['mina', 'でもね、ふしぎなの。あなたの手は、あったかい。それだけは、ちゃんとわかる。', "But it's strange. Your hand is warm. That much, I still know.", 'small smile'],
    ['mina', '行こう。……わたしを、むかえに。', "Let's go. ...Let's go and bring me home.", 'resolve'],
  ],
  // ── 桟橋：トワのパン ──
  pier_towa: [
    ['towa', '待って！ ……はあ、はあ。……まにあったぁ。', 'Wait! ...Hah, hah. ...I made it.', 'out of breath'],
    ['towa', 'これ、持っていって。お姉ちゃんの、ハーブパン。……わたしが焼いたの。ちょっと、こげちゃったけど。', "Take this. It's her herb bread. ...I baked it. I burned it a little, though.", 'shy'],
    ['towa', 'さめても、においは残るから。お姉ちゃん、このにおいだけは、ぜったい忘れないから。', "Even when it's cold, the smell stays. She'd never, ever forget that smell.", 'believing'],
    ['towa', '……ふたりで、帰ってきて。約束だよ。', '...Come home, both of you. Promise.', 'holding back tears'],
  ],
  // ── 影の王 ──
  king_meet: [
    ['shadow', '……風の音がする。ひさしいな。', '...I hear the wind. It has been a long time.', 'hollow, ancient'],
    ['mina', 'あなたが、島の風を止めたの？', 'Are you the one who stopped the wind?', 'afraid but firm'],
    ['shadow', '止めねば、行ってしまう。歌も、声も、あの手も……風は、みな連れてゆく。', 'If it is not stopped, they leave. The song, the voice, that hand... the wind takes them all.', 'grief under the anger'],
    ['mina', '……この人、泣いてる。ずっと、ずっと、ひとりで。', "...He's crying. All alone, for so, so long.", 'compassion'],
    ['shadow', 'もう、だれも行かせぬ。風渡りよ。おまえも、ここで……凪になれ。', 'No one shall leave again. Windwalker. You too... be still.', 'commanding'],
  ],
  king_rise: [
    ['shadow', '……まだ、立つか。ならば、王ではなく――', '...Still you stand. Then not as a king, but--', ''],
    ['shadow', 'ひとりの、騎士として。その剣、受けよう。', 'As a knight. I will take that sword of yours.', 'dignity'],
    ['mina', '来るよ……！ いっしょに、とどけよう。わたしたちの風！', "Here he comes...! Let's reach him together. With our wind!", ''],
  ],
  // ── 結末 ──
  end_knight: [
    ['knight', '……なぜだ。なぜ、まだ……風が、吹く。', '...Why. Why does the wind... still blow.', 'spent'],
    ['aria', 'ずっと、吹いていましたよ。あなたの、すぐそばで。', 'It never stopped. It was right beside you, all this time.', 'infinitely gentle'],
    ['knight', 'アリア……。わたしは、おまえの手を……はなして、しまった。', 'Aria... I let go of your hand.', 'broken'],
    ['aria', 'いいえ。ほら――もう一度、つないで。こんどは、いっしょに吹きましょう。', "No. Here... take it again. This time, let's blow together.", 'smile'],
    ['narrator', '三百年ぶりの風が、ふたりを、空へつれていった。', 'And the first wind in three hundred years carried the two of them into the sky.', ''],
  ],
  end_wake: [
    ['narrator', '凪の心臓がほどけて、ミナは、目をあけた。', 'The Heart of Stillness came undone, and Mina opened her eyes.', ''],
    ['mina', '……はじめまして。', '...Nice to meet you.', 'polite, blank'],
    ['mina', 'どなた……ですか？', 'Who... are you?', 'polite, blank'],
    ['mina', 'これ……わたしに？ ……パン？ ふふ。すごく、こげてる。', 'Is this... for me? ...Bread? Heh. It\'s so burnt.', 'curious'],
    ['mina', '……このにおい。', '...This smell.', 'breath catches'],
    ['mina', '焼きたての、ハーブパン。温かいうちに、食べて……。あれ？ どうして……。', 'Fresh herb bread. Eat it while it\'s warm... Huh? Why...', 'words come by themselves'],
    ['mina', 'どうして、わたし……ないてるの？', 'Why am I... crying?', 'tears'],
    ['narrator', '思い出は、消えてしまった。それでも、においは、残っていた。', 'The memories were gone. But the smell had stayed.', ''],
  ],
  end_hill: [
    ['mina', '「ほら、また寝ぼけてる」……って。わたし、あなたに、言ったことある？', '"Look at you, still half asleep." ...Did I ever say that to you?', 'soft wonder'],
    ['mina', 'やっぱり。口が、おぼえてるの。……へんなの。', 'I knew it. My mouth remembers. ...How strange.', 'laughing, teary'],
    ['mina', 'ぜんぶは、まだ思い出せない。でもね。あなたのとなりは、ずっと知ってた場所みたい。', "I can't remember it all yet. But being next to you feels like a place I've always known.", ''],
    ['mina', '……ただいま。', "...I'm home.", 'the whole journey in one word'],
  ],
  // 記憶を6つ集めていたとき、丘の場面の前に入る
  end_all: [
    ['mina', 'これ……ぜんぶ、わたしの思い出？ ひとりで、ひろい集めて、くれたの？', 'Are these... all my memories? You gathered every one of them, for me?', 'stunned'],
    ['mina', '半分こした風。まっくろのパン。森の歌に、青い布。……雪の日の、うそ。', 'The wind we split. The pitch-black bread. The song in the forest, the blue cloth. ...The lie in the snow.', 'counting, trembling'],
    ['mina', '「はじめまして」じゃ、なかった。……ずっと、待っててくれたんだね。', "It was never \"Nice to meet you.\" ...You waited for me, all this time.", 'crying, laughing'],
  ],
};

/** せりふ 1 行。L('mem_forge', 2) → { who, ja, en, id } */
export function L(set, i, o) { const r = LINES[set][i]; return Object.assign({ who: r[0], ja: r[1], en: r[2], id: `${set}_${i}` }, o); }

// ── 旅のあいだの、ミナのひとこと（操作は止めない）。when はどんなときに言うか（mina.js が見る）。n は塔の数 ──
export const BARKS = [
  // 歩きはじめ
  { id: 'b_first', when: 'start', ja: 'ふふ。となりにいるよ。ちいさい光だけど、よーく見ててね。', en: "Hehe. I'm right beside you. Just a little light, so keep an eye out." },
  { id: 'b_town', when: 'town', ja: 'ミドリノ町……。みんな、元気かな。わたしの声、きこえるのは、あなただけみたい。', en: 'Greenfield... I hope everyone is well. It seems only you can hear me.' },
  { id: 'b_tower1', when: 'near_tower', ja: 'あの塔の鐘を、鳴らしてみて。音が、風のむすび目をほどくの。', en: 'Try ringing that tower. The bell unties the knots in the wind.' },
  { id: 'b_camp', when: 'fire', ja: '焚き火の音、すき。……ねえ、ちょっとだけ、やすんでいこう？', en: 'I love the sound of a campfire. ...Hey, can we rest here a little?' },
  { id: 'b_camp2', when: 'fire', n: 2, ja: 'あなたの横顔、火にてらされると……ううん、なんでもないっ。', en: 'When the fire lights your face, you look... no, nothing!' },
  // 地域
  { id: 'b_forest', when: 'region:forest', ja: 'こもれび、きれい……。森の木はね、風が吹くと、いっせいに笑うんだよ。', en: 'The light through the leaves... When the wind blows, the trees all laugh at once, you know.' },
  { id: 'b_canyon', when: 'region:canyon', ja: 'まっかな谷！ 風の声が、いわにぶつかって、うたみたいになってる。', en: 'A bright red canyon! The wind hits the rocks and turns into a song.' },
  { id: 'b_peaks', when: 'region:peaks', ja: 'わっ、ゆき！ ……さむい、のかな。いまのわたし、わからないの。ちょっと、くやしいな。', en: "Whoa, snow! ...Is it cold? I can't tell, like this. It's a bit frustrating." },
  { id: 'b_lake', when: 'region:lake', ja: 'かがみ湖……。ここ、なんだか、むねがいたい。……へんだね。', en: 'Mirror Lake... Something about this place makes my chest ache. ...Strange.' },
  { id: 'b_coast', when: 'region:coast', ja: '海だ！ ねえ、いちばん遠くの波まで、競争しよ！', en: "The sea! Hey, race you to the farthest wave!" },
  // 時刻・天気
  { id: 'b_dusk', when: 'dusk', ja: '夕日……。丘の上から見る約束、したよね。わたし、わすれてないよ。', en: "Sunset... We promised to watch it from the hill. I haven't forgotten." },
  { id: 'b_night', when: 'night', ja: '星がいっぱい。……こわくないよ。あなたの足音が、きこえるから。', en: "So many stars. ...I'm not scared. I can hear your footsteps." },
  { id: 'b_dawn', when: 'dawn', ja: 'おはよう！ パンの焼ける時間だよ。……あ、焼けないんだった。', en: "Good morning! Time to bake the bread. ...Oh, right. I can't." },
  { id: 'b_rain', when: 'rain', ja: '雨のにおい、すきなんだ。ほら、あなたのうしろに、かくれちゃお。', en: 'I like the smell of rain. Here, let me hide behind you.' },
  // 戦い
  { id: 'b_fight1', when: 'fight', ja: '気をつけて！ 目が赤くひかったら、うけとめるか、よけて！', en: 'Careful! When their eyes flash red, block or dodge!' },
  { id: 'b_fight2', when: 'fight', n: 1, ja: '凪のこたち……ほんとは、風だったの。はやく、ほどいてあげて。', en: 'The Nagi... they used to be wind. Please, set them free.' },
  { id: 'b_win1', when: 'win', ja: 'やった！ ……ふう。わたしまで、いきを止めてた。', en: 'You did it! ...Phew. I was holding my breath, too.' },
  { id: 'b_win2', when: 'win', n: 1, ja: 'いまの剣、かっこよかった！ ……って、口に出てた？', en: 'That was amazing with the sword! ...Did I say that out loud?' },
  { id: 'b_win3', when: 'win', n: 3, ja: 'わたしたち、息ぴったりだね。ふふ、なんでだろ。', en: "We're perfectly in sync. Hehe, I wonder why." },
  { id: 'b_low', when: 'low', ja: 'まって、むりしないで……！ ごはん、食べて。ね？ おねがい。', en: "Wait, don't push yourself...! Eat something. Okay? Please." },
  { id: 'b_low2', when: 'low', n: 2, ja: 'もう、あんな思いは、いやなの。……はなれて、いきをととのえて！', en: 'I never want to feel that way again. ...Step back and catch your breath!' },
  { id: 'b_perfect', when: 'perfect', ja: 'いまの、みえてたの!? すごい、風みたい！', en: 'You saw that coming!? Amazing, like the wind itself!' },
  { id: 'b_dead', when: 'respawn', ja: '……よかった。もどってきて、くれた。もう、ひとりにしないでね。', en: "...Thank goodness. You came back. Don't leave me alone again." },
  // 旅
  { id: 'b_glide', when: 'glide', ja: 'きゃーっ、とんでる！ 落ちても平気。わたしの風が、うけとめるから！', en: "Wheee, we're flying! Don't worry about falling. My wind will catch you!" },
  { id: 'b_glide2', when: 'glide', n: 1, ja: 'その青い布、にあってる。……どこかで、見たことあるような。', en: "That blue cloth suits you. ...I feel like I've seen it before." },
  { id: 'b_horse', when: 'horse', ja: 'うまさん、よろしくね。……あ、いま、わたしのこと見えた？', en: 'Nice to meet you, horse. ...Oh, did you see me just now?' },
  { id: 'b_climb', when: 'climb', ja: 'がんばれ、がんばれ！ 下は……見ないほうが、いいかも。', en: "You can do it! Maybe... don't look down." },
  { id: 'b_high', when: 'high', ja: '島がぜんぶ、見える……。ここに風がもどったら、どんな音がするのかな。', en: 'You can see the whole island... I wonder what it will sound like when the wind comes back.' },
  { id: 'b_idle1', when: 'idle', ja: 'ねえねえ。ひま？ わたし、しりとりなら、つよいよ。', en: "Hey, hey. Bored? I'm very good at word games, you know." },
  { id: 'b_idle2', when: 'idle', ja: 'あ、ちょうちょ。……ふふ、わたしの光、花とまちがえてる。', en: 'Oh, a butterfly. ...Hehe, it thinks my light is a flower.' },
  { id: 'b_idle3', when: 'idle', n: 1, ja: '……そんなに見られると、てれるよ。すけてるところ、見ないで。', en: "...You're making me shy. Don't look at the see-through parts." },
  { id: 'b_idle4', when: 'idle', n: 2, ja: 'パンの作りかたね。粉と、水と、ハーブと……それから、えっと。……なんだっけ。', en: 'How to make the bread? Flour, water, herbs... and then, um. ...What was it?' },
  { id: 'b_idle5', when: 'idle', n: 3, ja: '手、つないでもいい？ ……ちょっとだけ。ちゃんと、ここにいるって、わかるから。', en: "Can I hold your hand? ...Just for a bit. So I know I'm really here." },
  { id: 'b_idle6', when: 'idle', n: 3, ja: 'あなたのこと、もっと聞かせて。……ううん。しってる、はずなんだけど。', en: "Tell me more about you. ...No, I mean, I should already know." },
  { id: 'b_idle7', when: 'idle', n: 4, ja: 'こわくないよ。……うそ。ちょっとだけ、こわい。だから、いっしょに行こう。', en: "I'm not scared. ...That's a lie. A little scared. So let's go together." },
  // 記憶の柱・歌碑・発見
  { id: 'b_mem', when: 'near_memory', ja: 'あの光……なつかしい感じがする。ねえ、さわってみて。', en: 'That light... it feels so familiar. Hey, try touching it.' },
  { id: 'b_mem2', when: 'after_memory', ja: 'いまの……わたし？ ……そっか。あなたは、ぜんぶ、おぼえててくれるんだね。', en: 'Was that... me? ...I see. You remember all of it, for me.' },
  { id: 'b_chest', when: 'chest', ja: '宝箱！ なになに、なにが入ってた？ 見せて見せて！', en: "A treasure chest! What was inside? Show me, show me!" },
  { id: 'b_shrine', when: 'shrine', ja: 'やったね！ 歌碑が、うれしそうに鳴ってる。', en: 'You did it! The song stone sounds so happy.' },
  { id: 'b_whale', when: 'whale', ja: '見て！ 風鯨……！ 風がのこってる空にしか、来ないんだよ。', en: "Look! A wind whale...! They only come where the sky still has wind." },
  // 結末のあと
  { id: 'b_after1', when: 'after', ja: 'ただいまって、いい言葉だね。なんども言いたくなっちゃう。', en: "\"I'm home\" is such a nice thing to say. I want to say it over and over." },
  { id: 'b_after2', when: 'after', ja: 'つぎは、どこへ行く？ はじめての場所でも、なつかしい場所でも、いいよ。', en: "Where to next? Somewhere new, somewhere old, I don't mind." },
  { id: 'b_after3', when: 'after', ja: '今朝わたしが焼いたパン、どうだった？ ……その顔！ また、うそついてるでしょ！', en: "How was this morning's bread? ...That face! You're lying again, aren't you!" },
];

// ── 影の王が、剣をまじえながらもらすひとこと（king.js）。[日本語, 英語] ──
export const KING_BARKS = {
  near: ['その構え……。あの日の、わたしに似ている。', 'That stance... You remind me of who I was.'],
  p1: ['よい風だ。だが――まだ、軽い！', 'A good wind. But still -- too light!'],
  p2: ['なぜ、倒れぬ。なぜ、おまえの風は……消えぬ！', "Why won't you fall? Why won't your wind... die!"],
  parry: ['……見事。', '...Well struck.'],
  down: ['ああ……。この、風は……。', 'Ah... This wind...'],
};
