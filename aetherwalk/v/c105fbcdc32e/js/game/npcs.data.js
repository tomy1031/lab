// js/game/npcs.data.js — 島の人びとの言葉。説明ではなく、その人の暮らしと、ミナへの思いが先に立つように書く。
// say の 1 行 = [日本語, 英語, 表情, 姿勢, 話し手（省けば本人。'mina' はとなりのミナ）]。操作の説明は画面の助言に任せる。

const DEFS = {
  // ── ミドリノ町 ──
  leon: {
    name: 'ギルド長レオン', en: 'GUILD MASTER LEON', kind: 'adult', pitch: 0.84, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'guild', say: [['はっはっは！ 見ろ、依頼の板がまっ白だ！ こんなに気持ちのいい暇は、生まれて初めてだぞ！', 'Ha ha ha! Look at the board, blank! I have never been so happily bored in my life!', 'laugh', 'cheer'], ['……まあ、三日で飽きるだろうがな。さあ、好きな旅を選べ。', '...Give me three days and I will be sick of it. Go on, pick yourself a journey.', 'smile']] },
      { id: 'first', when: (s) => !s.met, action: 'guild', say: [['起きたか！ 起きたのか！ おい、だれか酒――いや、朝だった。水だ、水を持ってこい！', 'You are up! You are actually up! Someone bring the ale -- no, it is morning. Water! Bring water!', 'joy', 'cheer'], ['おまえが守った橋の、こちら側。それが、この町だ。だから今度は、町がおまえに力を貸す。', 'This town is the side of the bridge you kept safe. So now it is our turn to lend you a hand.', 'gentle'], ['困りごとの板を作った。字がきたない？ ……俺が書いた。文句は、読めてから言え。', 'I made a board of folk who need help. Terrible handwriting? ...It is mine. Complain once you can read it.', 'shy']] },
      { id: 'n2', when: (s) => s.n >= 2 && !s.said('n2'), action: 'guild', say: [['鐘が、ふたつ。寝ていた風見どりが、けさ回ったんだ。町じゅうで、口をあけて見ていたよ。', 'Two bells now. The old weathercock turned this morning. The whole town stood and gaped.', 'gentle'], ['俺もな、若いころ風渡りを目ざしたんだ。三日であきらめた。……おまえは、あきらめるな。', 'I wanted to be a windwalker once. I gave up in three days. ...Do not you dare.', 'smile']] },
      { id: 'idle', when: () => true, action: 'guild', say: [['よう、風渡り。板はそこだ。読めない字があったら……気合いで読め。', 'Hey, windwalker. The board is right there. If you cannot read a word... read it with spirit.', 'smile']] },
    ],
  },
  marco: {
    name: '道具屋マルコ', en: 'SHOPKEEPER MARCO', kind: 'adult', pitch: 1.0, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'shop', say: [['聞いてくれよ。ミナちゃん、帳面のつけを見て「わたし、こんなに？」って、青くなってさ。', 'Ha ha! Mina saw her tab in my ledger and went white! "I bought THIS much?" Ha ha ha!', 'laugh'], ['払わなくていいって言ったら、おこられた。……ああ、ほんとに帰ってきたんだなって、思ったよ。', 'I told her to forget it and she scolded me. ...That is when it hit me. She is really home.', 'tears']] },
      { id: 'first', when: (s) => !s.met, action: 'shop', say: [['いらっしゃ……ええっ！？ 本物！？ よかった、よかったなあ！ 三割引き！ いや、二割！', 'Welcome -- what?! It is really you?! Oh, I am so glad! Thirty percent off! No, twenty!', 'surprised', 'cheer'], ['これ、見てくれよ。ミナちゃんのつけ。小麦粉、四十七ふくろ。……一年、消してない。', 'Look at this. Mina\'s tab. Flour, forty-seven sacks. ...I have not crossed it out all year.', 'gentle'], ['帰ってきたら、きっちり払ってもらうんだ。だからさ。ちゃんと、つれてきてくれよな。', 'She is going to pay every coin when she comes back. So... you bring her back, all right?', 'smile']] },
      { id: 'n3', when: (s) => s.n >= 3 && !s.said('n3'), action: 'shop', say: [['さっき、だれもいないのに、棚の小麦粉がふわって浮いてさ……。', 'Just now, with nobody there, a sack of flour floated right off my shelf...', 'surprised'], ['ごめん、それわたし。', 'Sorry. That was me.', 'shy', null, 'mina'], ['……四十八ふくろめ、つけとくよ。ミナちゃん。', '...That makes forty-eight. On the tab, Mina.', 'tears']] },
      { id: 'idle', when: () => true, action: 'shop', say: [['はいはい、いらっしゃい！ 旅は荷物で決まるんだ。安心を買っていきな！', 'Come in, come in! A journey is made by what you carry. Buy yourself some peace of mind!', 'joy']] },
    ],
  },
  towa: {
    name: 'トワ', en: 'TOWA · MINA\'S SISTER', kind: 'adult', pitch: 1.35, idle: 'idle', appear: () => true,
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, say: [['お姉ちゃんね、毎朝わたしに「はじめまして」って言うの。わざと。……ひどくない？', 'You know what she does? Every morning she says "Nice to meet you" to me. On purpose. ...Is that not awful?', 'joy'], ['だから、毎朝「おかえり」って言ってあげるんだ。一年ぶん、ためてたから。', 'So every morning I tell her "Welcome home". I have a whole year of them saved up.', 'tears', 'heart']] },
      { id: 'n4', when: (s) => s.n >= 4, say: [['お姉ちゃん、わたしの名前、呼ばなかったね。……ううん、いいの。わかってる。', 'She did not say my name, did she. ...No, it is all right. I understand.', 'sad'], ['わすれちゃっても、お姉ちゃんはお姉ちゃんだもん。わたしが、二人ぶんおぼえてる！', 'Even if she forgets, she is still my sister. I will remember enough for the both of us!', 'joy', 'fists']] },
      { id: 'n3', when: (s) => s.n === 3, say: [['……いま、ほっぺに、だれかさわった。あったかかった。お姉ちゃん、だよね？', '...Someone just touched my cheek. It was warm. That was her, was it not?', 'tears'], ['うん。……トワ、背がのびたね。', 'Mm-hm. ...You have grown so tall, Towa.', 'gentle', null, 'mina'], ['あと、ひとつ。いっしょに、鳴らそう。', 'One more. Let us ring it together.', 'smile']] },
      { id: 'n1', when: (s) => s.n >= 1 && s.n < 3, say: [['きこえた？ 鐘の音！ そのとき、だれかが「トワ」って呼んだ気がして……。', 'Did you hear it? The bell! And right then, I thought someone called my name...', 'surprised'], ['ねえ、そこに、いるんでしょ。……返事しなくていいよ。わたし、かってにしゃべるから。', 'You are there, are you not. ...You do not have to answer. I will just keep talking anyway.', 'gentle'], ['きのうはね、パンが、半分だけこげたの。半分は、成功！', 'Yesterday only half the bread burned. So the other half was a success!', 'joy']] },
      { id: 'first', when: () => true, say: [['……うそ。……うそ、うそ！ 起きてる！ ほんとに、起きてる！', '...No way. ...No way, no way! You are awake! You are really awake!', 'cry', 'cheer'], ['ごめんね、泣かないって決めてたのに。……お姉ちゃんがね、言ってたの。「ねぼすけだから、待っててあげて」って。', 'I am sorry, I swore I would not cry. ...She told me, you see. "That one sleeps in. Wait for them, will you?"', 'tears'], ['お姉ちゃんは、あのお城で眠ってる。四つの塔の鐘が鳴れば、風がもどって、道がひらくの。', 'She is asleep in that castle. If the bells of the four towers ring, the wind will come back and open the way.', 'serious'], ['わたし、毎日パンを焼いて待ってる。……こげてるけど。だから、ふたりで帰ってきてね。', 'I will be baking bread every day till then. ...Burnt bread. So come home, both of you.', 'smile', 'heart']] },
    ],
  },
  gando: {
    name: '鍛冶屋ガンド', en: 'BLACKSMITH GANDO', kind: 'elder', pitch: 0.72, idle: 'work',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'smith', say: [['ミナのやつ、俺の炉でまた炭を焼きおった。……うまかったぞ。だれにも言うな。', 'That girl baked charcoal in my forge again. ...It was delicious. Tell no one.', 'gentle'], ['で、その剣だ。戦が終わっても、刃は手入れしてやれ。ともだちだろうが。', 'Now, that sword. The fighting may be done, but you still look after a friend.', 'smile']] },
      { id: 'first', when: (s) => !s.met, action: 'smith', say: [['……ふん。やっと起きたか。一年も寝おって。腕がなまっとるだろう。', '...Hmph. Up at last. A whole year in bed. Your arm must be made of dough.', 'serious', 'folded'], ['剣は、打ち直しておいた。毎日だ。……眠れん夜は、槌をふるうに限るからな。', 'I reforged your sword. Every single day. ...On nights a man cannot sleep, there is always the hammer.', 'gentle'], ['いいか。剣は、力でふるな。風を切るんじゃない、風にのせるんだ。……ミナの受け売りだがな。', 'Listen. Do not swing with strength. Do not cut the wind. Ride it. ...That is Mina\'s line, not mine.', 'smile']] },
      { id: 'shield', when: (s) => s.has('shield') && s.has('sword') && s.drill === 0, ask: '木人を相手に、盾のけいこをする？', askEn: 'Practise with the shield on the dummy?', yes: 'drill', no: 'smith', say: [['その盾、かざりか？ 相手の剣が光るとき、押し返せ。くずれた相手は、すきだらけだ。', 'Is that shield for show? When their blade flashes, shove it back. A foe off balance is wide open.', 'serious', 'folded']] },
      { id: 'n4', when: (s) => s.n >= 4 && !s.said('n4'), action: 'smith', say: [['行くのか。……持っていけ。炉の火だ。言葉のかわりだと思え。', 'So you are going. ...Then take the fire of my forge with you. Call it what I cannot say.', 'gentle'], ['ふたりぶんの飯を、用意しておく。冷めんうちに、もどれ。', 'There will be supper for two on the table. Be back before it goes cold.', 'serious']] },
      { id: 'idle', when: () => true, action: 'smith', say: [['光のかけらを持ってきたか。貸してみろ。その剣、まだまだ化けるぞ。', 'Brought me light shards? Hand it over. That blade has a long way to go yet.', 'smile']] },
    ],
  },
  hana: {
    name: '宿屋のハナ', en: 'INNKEEPER HANA', kind: 'adult', pitch: 1.24, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'heal', say: [['ふふ。となりの部屋から、笑い声がするの。それだけで、スープがおいしくできるのよ。', 'Heh. I can hear laughing from the next room. That alone makes the soup turn out right.', 'joy'], ['さ、すわって。きょうは、おかわり自由。', 'Now sit. Seconds are free today.', 'smile']] },
      { id: 'first', when: (s) => !s.met, action: 'heal', say: [['まあ、歩いてる……。ちゃんと、歩いてる。ごめんなさいね、一年、寝顔ばかり見ていたものだから。', 'Oh, you are walking... Really walking. Forgive me. I have looked at nothing but your sleeping face for a year.', 'tears', 'heart'], ['ミナちゃんの部屋、あかりを消していないの。帰ってきて、まっくらじゃ、さびしいでしょう？', 'I have never put out the lamp in Mina\'s room. It would be sad to come home to the dark, would it not?', 'gentle'], ['さあ、食べて。野菜ごろごろのスープ。旅は、おなかから始まるの。', 'Now eat. Soup with great big vegetables. Every journey starts in the belly.', 'smile', 'carry']] },
      { id: 'idle', when: () => true, action: 'heal', say: [['おかえりなさい。……この言葉、好きなの。何度でも言わせてね。', 'Welcome home. ...I love saying that. Let me say it as often as I can.', 'gentle']] },
    ],
  },
  kuro: {
    name: '衛兵隊長クロ', en: 'GUARD CAPTAIN KURO', kind: 'adult', pitch: 0.85, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, say: [['ミナどのに、あやまったんだ。あの夜のことを。そうしたら……パンを、くれた。', 'I apologised to Mina. For that night. And she... gave me bread.', 'gentle'], ['固かった。だが、うまかった。……俺は一生、この町の門を守る。', 'It was hard as rock. It was good. ...I will guard this gate for the rest of my life.', 'smile']] },
      { id: 'first', when: (s) => !s.met, say: [['……生きて、いたか。……すまない。あの夜、俺は、足がすくんで動けなかった。', '...You lived. ...I am sorry. That night my legs would not move.', 'sad'], ['おまえは走り、ミナどのは追い、俺は立っていた。だから、決めたんだ。二度と、立ちつくさんと。', 'You ran. Mina ran after you. I stood there. So I made up my mind. Never again.', 'serious', 'fists'], ['門の内は、俺が守る。おまえは、うしろを見ずに行け。', 'I will hold the gate. You go, and do not look back.', 'smile']] },
      { id: 'n1', when: (s) => s.n >= 1 && !s.said('n1'), say: [['鐘を聞いたとき、手がふるえた。こわかったんじゃない。……たぶん、うれしかったんだ。', 'My hands shook when I heard the bell. Not from fear. ...I think I was happy.', 'gentle']] },
      { id: 'idle', when: () => true, say: [['手ごわい剣士は、守りをかためて待つ。受けてから返すか、風のようにまわりこめ。', 'A skilled swordsman waits behind his guard. Take the blow and answer it, or slip around like the wind.', 'serious']] },
    ],
  },
  lina: {
    name: '薬草屋リナ', en: 'HERBALIST LINA', kind: 'adult', pitch: 1.32, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, say: [['見てください、この子！ 一年つぼみだったのに、けさ咲いたんです。……ミナさんが、歌った朝に。', 'Look at this one! A bud for a whole year, and it bloomed today. ...The very morning Mina sang.', 'joy']] },
      { id: 'first', when: (s) => !s.met, action: 'gift_apple', say: [['ひゃっ！？ ……あ、ご、ごめんなさい。葉っぱとお話し中で。あの、聞いてました？', 'Eek!? ...Oh, s-sorry. I was talking to the leaves. Um... you did not hear that, did you?', 'surprised'], ['これ、陽りんごです。風が止まってから、あまくならなくて……でも、この二つだけ、がんばったんです。', 'Here, sun apples. They have not grown sweet since the wind stopped... but these two tried very hard.', 'shy', 'carry']] },
      { id: 'n2', when: (s) => s.n >= 2 && !s.said('n2'), action: 'gift_apple', say: [['畑のみんなが、そよそよ言ってます！ 「風だ、風だ」って！ ……へ、変じゃないですよ？', 'Everyone in the field is rustling! "Wind! Wind!" they say! ...I am not strange, you know?', 'joy', 'cheer'], ['うん。わたしにも、きこえるよ。', 'Mm-hm. I can hear them too.', 'gentle', null, 'mina']] },
      { id: 'idle', when: () => true, say: [['旅のとちゅうで花を見つけたら、教えてくださいね。名前を、つけてあげたいんです。', 'If you find a flower on the road, please tell me. I would like to give it a name.', 'gentle']] },
    ],
  },
  mio: {
    name: 'ミオ', en: 'MIO · TOWN GIRL', kind: 'child', pitch: 1.68, idle: 'run', twin: 'sora',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, say: [['ミナおねえちゃんに、とびかた、おしえてもらったの！ えいって！ ……三センチ、とべた！', 'Mina taught me how to fly! Like this, hup! ...I flew three centimetres!', 'joy', 'cheer']] },
      { id: 'camp', when: () => true, say: [['風渡りごっこ、しよ！ わたしが風渡りで、ソラが、はしご！', 'Let us play windwalkers! I will be the windwalker, and Sora is the ladder!', 'joy', 'cheer'], ['ほんものの塔には、のぼっちゃだめって言われてるの。……かわりに、のぼってきて！', 'They say we must not climb the real tower. ...So you climb it for us!', 'smile']] },
    ],
  },
  sora: {
    name: 'ソラ', en: 'SORA · TOWN BOY', kind: 'child', pitch: 1.48, idle: 'run', twin: 'mio',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, say: [['ぼく、大きくなったら風渡りになる。はしごは、もうやめる。', 'When I grow up I am going to be a windwalker. I am done being the ladder.', 'serious', 'fists']] },
      { id: 'camp', when: () => true, say: [['ぼく、いっつもはしごなんだ……。でもね、ひみつ、知ってるよ。', 'I always have to be the ladder... But I know a secret.', 'sad'], ['夜の湖にね、大きな光る魚がいるんだ。空を、およいでるの。ほんとだよ！', 'At night there are great shining fish at the lake. Swimming in the sky. It is true!', 'surprised']] },
    ],
  },

  // ── キノハの町 ──
  sera: {
    name: '学者セラ', en: 'SCHOLAR SERA', kind: 'adult', pitch: 1.28, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'guild', say: [['本に、最後のページを書き足しました。「巫女アリアと騎士は、いっしょに吹いた」と。', 'I have added the last page to the book. "And Aria and her knight blew on together."', 'tears'], ['三百年、だれも知らなかった結末です。……研究者で、よかった。', 'An ending nobody knew for three hundred years. ...I am so glad I am a scholar.', 'gentle', 'heart']] },
      { id: 'first', when: (s) => !s.met, action: 'guild', say: [['しーっ。いま、森が……あ、いえ。すみません、お客さまですね。セラと申します。', 'Shh. The forest is just... oh, no, forgive me, a visitor. My name is Sera.', 'shy'], ['「風の巫女」をごぞんじですか。三百年まえ、歌で風を吹かせた人。名は、アリア。', 'Do you know of the Wind Maiden? Three hundred years ago she sang the wind into being. Her name was Aria.', 'gentle'], ['彼女のとなりには、いつもひとりの騎士がいた。……その名だけが、どの本からも、けずられているんです。', 'And beside her there was always a knight. ...His name alone has been scratched out of every book.', 'serious']] },
      { id: 'n2', when: (s) => s.n >= 2 && !s.said('n2'), action: 'guild', say: [['見つけました。けずられた、つぎの行。「風が彼女をつれ去った。ならば、風など止めてしまおう」。', 'I found it. The line after the scratched one. "The wind took her from me. Then let there be no wind."', 'surprised'], ['……影の王は、怪物ではなく。泣いている人、なのかもしれません。', '...The Shadow King may not be a monster at all. He may be someone who is weeping.', 'sad']] },
      { id: 'idle', when: () => true, action: 'guild', say: [['森の光るきのこは、歌うと明るくなるんですよ。……た、ためしてませんよ？', 'The glowing mushrooms grow brighter if you sing to them. ...N-not that I have tried.', 'shy']] },
    ],
  },
  ren: {
    name: '弓使いレン', en: 'RANGER REN', kind: 'adult', pitch: 0.96, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'shop', say: [['風がもどって、矢がぜんぶ外れるようになった。……最高だ。腕の見せどころだぜ。', 'The wind is back and now every arrow goes wide. ...It is wonderful. Finally, a challenge.', 'joy']] },
      { id: 'first', when: (s) => !s.met, action: 'shop', say: [['動くな。……よし、逃げた。いや、あんたじゃない。うしろの鹿だ。', 'Do not move. ...Good, it ran. No, not you. The deer behind you.', 'serious'], ['風のない森ってのは、こわいぞ。矢がまっすぐ飛びすぎる。生きものの声も、しない。', 'A forest with no wind is a frightening place. The arrows fly too straight. Nothing makes a sound.', 'serious'], ['峡谷のザジに会ったら言っといてくれ。「木のぼりなら負けねえ」ってな。', 'If you meet Zaji in the canyon, pass this on. "At climbing trees, I win."', 'smile']] },
      { id: 'idle', when: () => true, action: 'shop', say: [['矢は足りてるか？ 光の玉を撃つやつは、盾で打ち返してやると、びっくりするぞ。', 'Enough arrows? The ones that throw lights get a real shock when you bat them back with a shield.', 'smile']] },
    ],
  },

  // ── アカネの宿場町 ──
  ruka: {
    name: '商人ルカ', en: 'MERCHANT RUKA', kind: 'adult', pitch: 0.98, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'shop', say: [['あの青い布、空を歩いたかい？ ……だろう？ おれの目は、たしかなのさ。', 'So, did that blue cloth walk the sky? ...Did I not say so? I have an eye for these things.', 'joy', 'hips']] },
      { id: 'first', when: (s) => !s.met, action: 'shop', say: [['いらっしゃい！ ……おや。その肩の、青い布。ふうん。そうかい、あんたがねえ。', 'Welcome! ...Oh my. That blue cloth on your shoulder. Well, well. So you are the one.', 'surprised'], ['二年まえ、泣きそうな顔で値切った子がいてね。「どうしても、これがいい」ってさ。', 'Two years ago a girl haggled with me, close to tears. "It has to be this one," she said.', 'gentle'], ['わ、わああ！ ルカさん、それ言わないで！', 'W-waah! Ruka, do not tell that story!', 'shy', null, 'mina'], ['だれにあげるんだいって聞いたら、耳までまっ赤。……ふふ。大事にしなよ？', 'I asked who it was for and she went red to the ears. ...Heh. You take good care of it.', 'smile', 'hips']] },
      { id: 'idle', when: () => true, action: 'shop', say: [['見るだけなら、ただ。さわったら半分買ったようなもの。さあ、手をおだし！', 'Looking is free. Touching is half a sale. Now, hold out your hands!', 'joy', 'hips']] },
    ],
  },
  doran: {
    name: '長老ドラン', en: 'ELDER DORAN', kind: 'elder', pitch: 0.78, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'heal', say: [['よい風じゃ。……三百年まえの風も、きっと、こんなふうにやさしかったんじゃろう。', 'A fine wind. ...I expect it was just this gentle, three hundred years ago.', 'gentle']] },
      { id: 'first', when: (s) => !s.met, action: 'heal', say: [['ほう。風のにおいのする若いのが来た。……ふたり、じゃな。', 'Ho. A young one who smells of wind. ...Two of you, I see.', 'surprised'], ['わかるの！？', 'You can tell!?', 'surprised', null, 'mina'], ['年をとると、目はかすむが、いらんものは見えてくる。ふぉっふぉ。茶でも飲んでいけ。', 'With age the eyes grow dim, but you begin to see all sorts of other things. Ho ho. Have some tea.', 'laugh']] },
      { id: 'n3', when: (s) => s.n >= 3 && !s.said('n3'), action: 'heal', say: [['わしの、じいさまの、そのまたじいさまがの。騎士の涙を見たそうじゃ。', 'My grandfather\'s grandfather once saw the knight weep, so they say.', 'gentle'], ['「手をはなしたのは、わたしだ」と。……人はのう、守れなんだものを、忘れられんのじゃよ。', '"I was the one who let go of her hand." ...You see, a person cannot forget the one they could not protect.', 'sad']] },
      { id: 'idle', when: () => true, action: 'heal', say: [['拾った思い出は、重かろう。……重いほうが、風に飛ばされんでよい。', 'Memories are heavy to carry, eh? ...Good. That is what keeps you from blowing away.', 'gentle']] },
    ],
  },
  zaji: {
    name: 'ガイドのザジ', en: 'GUIDE ZAJI', kind: 'adult', pitch: 0.92, idle: 'idle', demo: 'climb_mesa',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, say: [['なあ、次はあの雲の上の島だ。登り口？ 知らん！ だから、おもしろいんだろ！', 'Next up, that island above the clouds. The way up? No idea! That is what makes it fun!', 'joy', 'cheer']] },
      { id: 'first', when: (s) => !s.met, say: [['よっ！ ザジだ！ いま、まっさかさまに落ちたとこだ！ けがはない！ たぶん！', 'Hey! I am Zaji! I just fell straight off that cliff! No injuries! Probably!', 'joy', 'cheer'], ['崖はな、上を見るな。つぎの、手ひとつぶんだけ見るんだ。そしたら、いつのまにか空だ。', 'With a cliff, do not look up. Look one handhold ahead. And before you know it, you are in the sky.', 'serious'], ['……それ、いいことばだね。', '...That is a lovely way to put it.', 'gentle', null, 'mina']] },
      { id: 'again', when: () => true, say: [['レンが「木のぼりなら負けない」って？ はん！ 木なんて、立ってる崖だろ！', 'Ren says he wins at trees? Hah! A tree is just a cliff standing up!', 'laugh', 'hips']] },
    ],
  },

  // ── シロユキの砦町・ミナト町 ──
  yukime: {
    name: '司令官ユキメ', en: 'COMMANDER YUKIME', kind: 'adult', pitch: 1.25, idle: 'idle',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'guild', say: [['ミナに、しかられた。「ひみつを守ってくれて、ありがとう。でも、つらかったでしょう」と。', 'Mina scolded me. "Thank you for keeping my secret. But it must have been so hard," she said.', 'gentle'], ['……ずるい子だ。泣くなというほうが、むりだろう。', '...That is not fair. How could I not cry.', 'tears']] },
      { id: 'mem', when: (s) => s.hasMem('mem_peaks') && !s.said('mem'), action: 'guild', say: [['……見たのだな。あの日の、ふたりの話を。', '...So you saw. What the two of us spoke of that day.', 'sad'], ['「あの人には、言わないで」。わたしは、うなずいた。うなずいて……一年、眠れなかった。', '"Do not tell them." I nodded. I nodded, and... I have not slept for a year.', 'sad'], ['うらんでくれていい。だが、頼む。あの子を、つれもどしてくれ。', 'Hate me if you will. But I beg you. Bring that child back.', 'serious', 'heart']] },
      { id: 'first', when: (s) => !s.met, action: 'guild', say: [['止まれ。……その目。そうか、起きたのか。……よく、この雪をのぼってきた。', 'Halt. ...Those eyes. I see. So you woke. ...You did well to climb through this snow.', 'serious', 'folded'], ['ユキメだ。この砦をあずかっている。火にあたれ。命令だ。', 'I am Yukime. I command this fortress. Sit by the fire. That is an order.', 'gentle'], ['氷のよろいの騎士は、火に弱い。剣が通らぬなら、まず溶かせ。……死ぬな。それも、命令だ。', 'The knights in ice fear fire. If your sword will not bite, melt them first. ...Do not die. That is also an order.', 'serious']] },
      { id: 'idle', when: () => true, action: 'guild', say: [['夜の空を見ていくといい。ここのオーロラは、風が止まっても消えなかった。', 'Stay and look at the night sky. Our aurora never went out, even when the wind did.', 'gentle']] },
    ],
  },
  toto: {
    name: '港番トト', en: 'HARBORMASTER TOTO', kind: 'elder', pitch: 0.82, idle: 'sit',
    talks: [
      { id: 'after', when: (s) => s.stage >= 6, action: 'shop', say: [['一年ぶりに、あかりを消したよ。もう、だれも迷わんからな。……いや、やっぱりつけとくか。', 'I put the lamp out for the first time in a year. Nobody is lost any more. ...No. On second thought, I will leave it lit.', 'smile']] },
      { id: 'n4', when: (s) => s.n >= 4, action: 'heal', say: [['見ろ、光の橋だ……。じいさんの昔ばなしは、ほんとうだったんだなあ。', 'Look at it, a bridge of light... So the old man\'s stories were true.', 'surprised'], ['行っといで。あかりは、つけておく。ふたりぶん、な。', 'Off you go. I will keep the lamp lit. Bright enough for two.', 'gentle']] },
      { id: 'first', when: (s) => !s.met, action: 'shop', say: [['……釣れんよ。風が止まってから、一匹もな。それでも、毎日すわっとる。', '...Not biting. Not one since the wind stopped. I sit here every day all the same.', 'gentle'], ['あの夜、わしは見とったんだ。小さな光が、ひとつ。あんたの胸に、すうっと入っていくのをな。', 'I saw it, that night. One small light. It slipped right into your chest.', 'serious'], ['きれいだった。……あんまりきれいで、いまも毎晩、桟橋にあかりをともしとる。目じるしにな。', 'It was beautiful. ...So beautiful that I still light a lamp on the pier every night. So she can find her way.', 'gentle']] },
      { id: 'idle', when: () => true, action: 'shop', say: [['港の店は、いつでもあけとる。釣りざおは……売っとらん。わしのだ。', 'The harbour shop is always open. The fishing rod is... not for sale. That one is mine.', 'smile']] },
    ],
  },
};

// 会話のしくみ・音声の目録が読む形にそろえる（lines / linesEn / faces / 声の名前）
for (const [id, d] of Object.entries(DEFS)) for (const e of d.talks) { e.lines = e.say.map((l) => l[0]); e.linesEn = e.say.map((l) => l[1]); e.voicePrefix = `v5_${id}_${e.id}`; }
export const NPC_DEFS = DEFS;
export const NPC_IDS = Object.keys(NPC_DEFS);
