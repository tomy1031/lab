// js/game/npcs.data.js — The 14 named characters of Yura Island across 5 living settlements.
// Dialogues react to rung Bell Towers (s.n), story stage (s.stage), and recovered Wind Memories (s.memCount, s.hasMem).
// Actions: 'smith', 'drill', 'heal', 'gift_apple', 'memory:<id>'.

const LEFT = ['', '三', '二', '一'];

export const NPC_DEFS = {
  // ── 風見の村 (Windhaven Village) ──
  gando: {
    name: 'ガンド爺', en: 'OLD GANDO · SMITH', kind: 'elder', pitch: 0.72, idle: 'work',
    talks: [
      { id: 'mem_forge_done', when: (s) => s.hasMem('mem_forge') && !s.said('mem_forge_done'),
        lines: ['……あの日の鍛造が見えたのか。', 'アリアの剣を継ぐ者が、ついに目覚めたんじゃな。', 'お前の剣はわしが何度でも鍛え直してやる。'], action: 'smith' },
      { id: 'first', when: (s) => !s.met,
        lines: ['おお、目覚めたか風渡りよ！', '鍛冶場の横の光る記憶に触れてみるといい。', '剣の鍛え直しも、盾の稽古もいつでも来い。'], action: 'smith' },
      { id: 'drilled', when: (s) => s.drill >= 1 && !s.said('drilled'),
        lines: ['受けるな、迎えにいけ。', '当たる瞬間に押し出すんじゃ。'], action: 'smith' },
      { id: 'shield', when: (s) => s.has('shield') && s.has('sword') && s.drill === 0,
        lines: ['木霊の盾を持っとるな。', '木人でジャスト受けの稽古をつけてやろうか？'], ask: '稽古をするか？', yes: 'drill', no: 'smith' },
      { id: 'n4', when: (s) => s.n >= 4,
        lines: ['四つとも鳴ったか……アリアも空で喜んどる。', '最後の戦い、村のみんなと岸から鈴で送るぞ。'], action: 'smith' },
      { id: 'n1', when: (s) => s.n >= 1,
        lines: ['鐘の音が戻ってきたのう。風車も回り始めた。', '光のかけらがあれば、剣を鍛え直すぞ。'], action: 'smith' },
      { id: 'idle', when: () => true,
        lines: ['かけらがあれば、剣や槍を鍛え直すぞ。', '盾の稽古も、いつでもつけてやる。'], action: 'smith' },
    ],
  },
  towa: {
    name: 'トワ', en: 'TOWA · WINDWARDEN APPRENTICE', kind: 'adult', pitch: 1.35, idle: 'idle',
    appear: () => true, // Present in Windhaven Village from the very start to guide the story!
    talks: [
      { id: 'n4', when: (s) => s.n >= 4,
        lines: ['光の橋がかかった……ねえさまの記憶の通りだ。', '凪の心臓は敵じゃない。みんなで鈴を鳴らすよ。', 'あなたの歩みで、あの子に風を届けて！'] },
      { id: 'mem1', when: (s) => s.hasMem('mem_awakening') && !s.said('mem1'),
        lines: ['……ねえさま（アリア）の記憶が見えたんだね。', '百年前、天環が砕けた日にねえさまは湖へ向かったの。', '四つの鐘塔と、島に散った六つの記憶をたどってほしいの。'] },
      { id: 'n1', when: (s) => s.n >= 1,
        lines: (s) => ['聞こえた？ 島がひとつ深く息をしたよ。',
          s.n === 1 ? 'あと三つ。森、峡谷、それから雪の観測所へ。' : `あと${LEFT[s.n] || '少し'}つ。風がどんどん強くなってる！`, '空を翔びながら先で待ってるね。'] },
      { id: 'camp', when: () => true,
        lines: ['あなたが風渡り！？ 本当に目覚めてくれたんだ！', '背中のパラセールで崖から翔べるよ。', 'まずは丘の風見の鐘塔と、光の記憶を探してみよう！'] },
    ],
  },
  mio: {
    name: 'ミオ', en: 'MIO · VILLAGE TWIN', kind: 'child', pitch: 1.65, idle: 'run', twin: 'sora',
    talks: [
      { id: 'n1', when: (s) => s.n >= 1, lines: ['鐘の音、村まで響いたよ！', '風車の羽根がくるくる回ってるの！'] },
      { id: 'camp', when: () => true, lines: ['ねえねえ、空を飛ぶパラセール持ってるの！？', '崖の上から翔ぶところ、今度見せてね！'] },
    ],
  },
  sora: {
    name: 'ソラ', en: 'SORA · VILLAGE TWIN', kind: 'child', pitch: 1.5, idle: 'run', twin: 'mio',
    talks: [
      { id: 'n1', when: (s) => s.n >= 1, lines: ['ガンド爺もハナさんも笑顔になったよ。', '鐘の音、もっとたくさん聞きたいな。'] },
      { id: 'camp', when: () => true, lines: ['村の灯のまわりは、魔物が来ないんだって。', '道の途中で光ってる記憶、見つけた？'] },
    ],
  },
  hana: {
    name: 'ハナ', en: 'HANA · INNKEEPER', kind: 'adult', pitch: 1.18, idle: 'idle',
    talks: [
      { id: 'first', when: (s) => !s.met,
        lines: ['ようこそ風見の村へ！ 私は宿屋「風見亭」のハナよ。', '長旅で疲れたら、いつでもここで休んでいってね。', '温かいスープで体力を回復してあげるわ。'], action: 'heal' },
      { id: 'n2', when: (s) => s.n >= 2,
        lines: ['旅人や商人が少しずつ村に戻ってきたわ。', 'あなたの足音が、この島を目覚めさせてるのね。'], action: 'heal' },
      { id: 'idle', when: () => true,
        lines: ['おかえりなさい、風渡りさん。', '無理は禁物よ。少し休んで体力を整えてね。'], action: 'heal' },
    ],
  },
  kuro: {
    name: 'クロ', en: 'KURO · VILLAGE CAPTAIN', kind: 'adult', pitch: 0.85, idle: 'idle',
    talks: [
      { id: 'mem_forge', when: (s) => s.hasMem('mem_forge') && !s.said('mem_forge'),
        lines: ['鍛冶場の記憶を見たか……。', 'あの日、俺は村を守るので精一杯だった。', '今度こそ、お前が島の風を取り戻す番だ。'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['村の外には「凪」の魔物がうろついている。', 'Tab（またはYボタン）で時間を止めて装備を切り替えろ。', '左手と右手を自由に選んで戦うんだぞ。'] },
      { id: 'idle', when: () => true,
        lines: ['高い崖でも掴んで登れる。頂上からパラセールで一気に翔べ。', '村の守りは俺に任せて、先へ進んでくれ。'] },
    ],
  },
  lina: {
    name: 'リナ', en: 'LINA · HERBALIST', kind: 'adult', pitch: 1.4, idle: 'idle',
    talks: [
      { id: 'first', when: (s) => !s.met,
        lines: ['あら、旅の方！ ちょうど陽りんごが採れたところなの。', 'お腹が減ったり傷ついたら、アイテムボックスから食べてね。', 'はい、旅の餞別にひとつどうぞ！'], action: 'gift_apple' },
      { id: 'idle', when: () => true,
        lines: ['西の「囁きの森」には光るきのこが咲くのよ。', '落ちてる実やきのこは近づくだけでカバンに入るわ。'] },
    ],
  },

  // ── 木漏れ日の集落 (Canopy Hamlet — Forest) ──
  sera: {
    name: 'セラ', en: 'SERA · FOREST ORACLE', kind: 'adult', pitch: 1.25, idle: 'idle',
    talks: [
      { id: 'mem_forest', when: (s) => s.hasMem('mem_forest') && !s.said('mem_forest'),
        lines: ['大樹の鹿が、あなたを導いたのですね。', 'アリア様は凪の心臓を「哀しみの欠片」と呼んでいました。', '森の鐘塔を鳴らし、どうか真実へ歩みを進めてください。'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['木漏れ日の集落へようこそ、風渡りよ。', '奥の大樹ヨルハのそばに、蒼い精霊鹿が佇んでいます。', '古祠の前の光に触れれば、森の記憶が蘇るでしょう。'] },
      { id: 'idle', when: () => true,
        lines: ['森の霧は深いですが、道しるべの鈴が光を繋いでくれます。', '森の鐘が響けば、木々も再び歌い始めるはずです。'] },
    ],
  },
  ren: {
    name: 'レン', en: 'REN · FOREST ARCHER', kind: 'adult', pitch: 0.98, idle: 'idle',
    talks: [
      { id: 'first', when: (s) => !s.met,
        lines: ['森の魔物は闇に紛れて光弾を撃ってくる。', '風弓を構えて狙い撃つか、盾で弾き返すのがコツだ。', '矢が足りなくなったら焚き火や集落で補充しな。'] },
      { id: 'idle', when: () => true,
        lines: ['大樹ヨルハの上から見下ろす森は絶景だぞ。', '崖も木も、掴んで登ってパラセールで滑空してみな。'] },
    ],
  },

  // ── 茜の隊商宿 (Madder Outpost — Canyon) ──
  ruka: {
    name: 'ルカ', en: 'RUKA · CARAVAN MASTER', kind: 'adult', pitch: 1.02, idle: 'idle',
    talks: [
      { id: 'mem_canyon', when: (s) => s.hasMem('mem_canyon') && !s.said('mem_canyon'),
        lines: ['……茜の記憶を見てくれたのか。', 'アリアが時間を稼いでくれたおかげで、俺たちは生き延びた。', '茜の鐘が鳴れば、また島じゅうを隊商が巡れるようになる。'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['茜の隊商宿へよく来たな！ 俺は隊商長のルカだ。', 'この先の台地は急だが、崖を直接よじ登ることもできるぞ。', '焚き火の上昇気流を使えば、パラセールで一気に高く舞える！'] },
      { id: 'idle', when: () => true,
        lines: ['風穴のアーチの夕陽は島一番の眺めだ。', '旅の支度は宿の焚き火で整えていきな。'] },
    ],
  },
  doran: {
    name: 'ドラン', en: 'DORAN · CHRONICLER', kind: 'elder', pitch: 0.78, idle: 'idle',
    talks: [
      { id: 'all_mem', when: (s) => s.memCount >= 6,
        lines: ['六つの蒼風の記憶をすべて集めたか……！', '百年前の約束は、いまお前の手で結ばれようとしている。', 'さあ祈りの桟橋へ。物語の終幕を見届けてくれ。'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['ほう、旅の風渡りか。わしは島の歴史を記す語り部ドラン。', '空に浮かぶ壊れた天環は、かつて島へ風を運ぶ心臓だった。', '六つの記憶を巡れば、なぜ天環が砕けたかが見えてくるぞ。'] },
      { id: 'idle', when: (s) => true,
        lines: (s) => [`いま取り戻した記憶は ${s.memCount} / 6 つじゃな。`, '記憶の柱は、五つの集落と桟橋の近くで光を放っておる。'] },
    ],
  },
  zaji: {
    name: 'ザジ', en: 'ZAJI · CLIFF CLIMBER', kind: 'adult', pitch: 0.95, idle: 'idle', demo: 'climb_mesa',
    talks: [
      { id: 'first', when: (s) => !s.met,
        lines: ['どんな崖だって、近づいて掴めば自由に登れるぞ！', 'PCなら崖の前でE（VRは手を伸ばしてグリップ）だ。', '途中でSpaceを押せば跳び登り。追い風切れには気をつけろよ。'] },
      { id: 'again', when: () => true,
        lines: ['崖の上まで登り切ったら、そこからパラセールで飛び出せ！', '峡谷の風に乗って翔ぶ気分は最高だぜ。'] },
    ],
  },

  // ── 白銀の観測所 & 祈りの港 (Frost Watch & Pier Hamlet) ──
  yukime: {
    name: 'ユキメ', en: 'YUKIME · FROST WARDEN', kind: 'adult', pitch: 1.22, idle: 'idle',
    talks: [
      { id: 'mem_peaks', when: (s) => s.hasMem('mem_peaks') && !s.said('mem_peaks'),
        lines: ['アリア様の最後の言葉が、あなたに届いたのですね。', '「倒すな、風で抱きしめて」……それが凪を鎮める真実です。', '霜の鐘塔を鳴らせば、氷鏡の空にオーロラが蘇ります。'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['よくぞこの白銀の観測所まで登ってこられました。', '霜の番人は氷の鎧を纏いますが、松明の火かジャスト受けで崩れます。', '観測所のそばに、アリア様の残した記憶が眠っています。'] },
      { id: 'idle', when: () => true,
        lines: ['雪の峰からの滑空は、島全体を一望できますよ。', 'どうか無理をせず、焚き火で暖まってお行きください。'] },
    ],
  },
  toto: {
    name: 'トト', en: 'TOTO · PIER FISHERMAN', kind: 'elder', pitch: 0.82, idle: 'sit',
    talks: [
      { id: 'n4', when: (s) => s.n >= 4,
        lines: ['おお……四つの鐘がそろって、湖に光の橋がかかったぞ！', '桟橋の先の記憶を見たか？ あの子が待っておる。', '行ってこい、風渡り！'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['やあ旅人さん。ここは鏡の湖を見渡す祈りの港だよ。', '四つの鐘がすべて響いたとき、あの小島へ光の橋が現れるのさ。', '桟橋のたもとで、不思議な蒼い光が揺れてるよ。'] },
      { id: 'idle', when: (s) => true,
        lines: (s) => [`これまでに聞こえた鐘は ${s.n} / 4 つだね。`, '風が戻れば、湖の魚もまた跳ねはじめるよ。'] },
    ],
  },
};
export const NPC_IDS = Object.keys(NPC_DEFS);
