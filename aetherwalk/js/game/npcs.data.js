// js/game/npcs.data.js — The 14 named characters of Yura Island across 5 living settlements.
// Every character's name, gender, pitch, and model are visually verified to match.
// Early-game dialogue uses clear, grounded, everyday Japanese (no opaque jargon overload) and gradually
// unveils the deeper myth of Aria, the Broken Sky-Ring, and the Stillheart as towers & memories are discovered.

const LEFT = ['', '三', '二', '一'];

export const NPC_DEFS = {
  // ── 風見の村 (Windhaven Village) ──
  gando: {
    name: 'ガンド爺', en: 'OLD GANDO · SMITH', kind: 'elder', pitch: 0.72, idle: 'work',
    talks: [
      { id: 'mem_forge_done', when: (s) => s.hasMem('mem_forge') && !s.said('mem_forge_done'),
        lines: ['……あの日の鍛冶場の光景が見えたのか。', '昔、アリアに預けた剣をあんたが持っているんだな。', '光のかけらを持ってきたら、何度でも鍛え直してやるぞ。'], action: 'smith' },
      { id: 'first', when: (s) => !s.met,
        lines: ['おう、旅のあんちゃん！ よく目が覚めたな。', 'この島は空の大きな輪が壊れてから、ずっと風が止まってるんだ。', '剣を強くしたいときや、盾の練習がしたいときはいつでも来いよ！'], action: 'smith' },
      { id: 'drilled', when: (s) => s.drill >= 1 && !s.said('drilled'),
        lines: ['いい筋だ！ 盾はただ構えるだけじゃなく、当たる瞬間に前へ押し出すんだ。', 'そうすりゃ魔物も大きくひるむぞ。'], action: 'smith' },
      { id: 'shield', when: (s) => s.has('shield') && s.has('sword') && s.drill === 0,
        lines: ['ちゃんといい盾を持ってるな。', 'そこの木人で、盾の弾き返し（パリィ）を練習してみるか？'], ask: '盾の練習をする？', yes: 'drill', no: 'smith' },
      { id: 'n4', when: (s) => s.n >= 4,
        lines: ['四つすべての鐘が鳴ったか！ 村の風車も元気に回ってるぞ。', '湖の真ん中の小島へ渡る道が開いたはずだ。気をつけて行けよ！'], action: 'smith' },
      { id: 'n1', when: (s) => s.n >= 1,
        lines: ['鐘の音が村まで届いたぞ！ 風が少しずつ戻ってきたな。', '光のかけらが貯まったら、剣や槍を鍛え直してやるよ。'], action: 'smith' },
      { id: 'idle', when: () => true,
        lines: ['光のかけらがあれば、剣や槍をもっと強く鍛えられるぞ。', '鍛冶場の横の青い光にも、ぜひ触れてみてくれ。'], action: 'smith' },
    ],
  },
  towa: {
    name: 'トワ', en: 'TOWA · GUIDE', kind: 'adult', pitch: 1.35, idle: 'idle',
    appear: () => true,
    talks: [
      { id: 'n4', when: (s) => s.n >= 4,
        lines: ['やったね！ 四つの鐘が全部鳴って、湖に光の橋が架かったよ！', '湖の小島に、姉のアリアが封じた最後の謎が待ってるはず。', '村のみんなで見守ってるから、どうか気をつけて行ってきて！'] },
      { id: 'mem1', when: (s) => s.hasMem('mem_awakening') && !s.said('mem1'),
        lines: ['……今、光の柱で姉のアリアの姿が見えたんだね。', '昔、空の輪が壊れた日に、姉はみんなを守るために一人で湖へ向かったの。', '島にある四つの鐘の塔と、六つの光の記憶を巡れば、きっと真実がわかるよ！'] },
      { id: 'n1', when: (s) => s.n >= 1,
        lines: (s) => ['今の鐘の音、聞こえたよ！ 風が吹いて気持ちいいね。',
          s.n === 1 ? '高い鐘の塔はあと三つ。森と峡谷、それに北の雪山にあるよ。' : `残りの鐘の塔はあと${LEFT[s.n] || '少し'}つだね！`, '馬に乗ったりパラセールで飛んだりして、自由に旅してね！'] },
      { id: 'camp', when: () => true,
        lines: ['あっ、目を覚ましたんだね！ 私はこの村のトワだよ。', 'まずはすぐ先の高い塔に登って、てっぺんの鐘を鳴らしてみて！', '道ばたの青い光の柱に触れると、昔この島で起きたことも見えるよ。'] },
    ],
  },
  mio: {
    name: 'ミオ', en: 'MIO · VILLAGE GIRL', kind: 'child', pitch: 1.68, idle: 'run', twin: 'sora',
    talks: [
      { id: 'n1', when: (s) => s.n >= 1, lines: ['わーい、鐘の音が聞こえたよ！', '止まってた風車もくるくる回りだしたの！'] },
      { id: 'camp', when: () => true, lines: ['ねえねえ！ 空を飛べるパラセール持ってるの！？', '崖の上からジャンプして、空中で開くと飛べるんだって！ 見せてー！'] },
    ],
  },
  sora: {
    name: 'ソラ', en: 'SORA · VILLAGE BOY', kind: 'child', pitch: 1.48, idle: 'run', twin: 'mio',
    talks: [
      { id: 'n1', when: (s) => s.n >= 1, lines: ['すごいね！ 村のみんなも元気が出てきたよ！', '僕も大きくなったら島じゅうを冒険するんだ！'] },
      { id: 'camp', when: () => true, lines: ['村のはずれに鞍のついた馬がいるよ！', '近づいてEキー（VRはグリップ）で乗って走れるんだって！'] },
    ],
  },
  hana: {
    name: 'ハナ', en: 'HANA · INNKEEPER', kind: 'adult', pitch: 1.24, idle: 'idle',
    talks: [
      { id: 'first', when: (s) => !s.met,
        lines: ['いらっしゃい！ 私は宿屋「風見亭」のハナよ。', '焚き火のある村の中なら魔物は入ってこないから安心してね。', '温かいスープをどうぞ。これで体力もすっかり元気になるわ！'], action: 'heal' },
      { id: 'n2', when: (s) => s.n >= 2,
        lines: ['風が戻ってきて、旅人や商人も少しずつ村に帰ってきたわ。', 'あなたが頑張ってくれてるおかげね。しっかり休んでいって！'], action: 'heal' },
      { id: 'idle', when: () => true,
        lines: ['おかえりなさい！ 冒険でケガしてない？', 'いつでも話しかけてね。体力を全回復してあげるわ。'], action: 'heal' },
    ],
  },
  kuro: {
    name: 'クロ', en: 'KURO · VILLAGE GUARD', kind: 'adult', pitch: 0.85, idle: 'idle',
    talks: [
      { id: 'mem_forge', when: (s) => s.hasMem('mem_forge') && !s.said('mem_forge'),
        lines: ['鍛冶場の昔の出来事を見たんだな……。', 'あの日は村を守るだけで精一杯だった。今度こそ頼んだぞ。', '装備をしっかり整えて進んでくれ。'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['おい、村の外には黒い魔物が出るから気をつけろよ。', 'Tabキー（VRはYボタン）で時間を止めて装備ボックスを開けるぞ。', 'フックショットやブーメラン、弓も左手・右手に自由に持てるんだ。'] },
      { id: 'idle', when: () => true,
        lines: ['フックショットは木や建物、岩や崖に引っ掛けて一気に移動できるぞ。', '急な崖は直接つかんで登ることもできる。村の守りは俺に任せろ！'] },
    ],
  },
  lina: {
    name: 'リナ', en: 'LINA · HERBALIST', kind: 'adult', pitch: 1.32, idle: 'idle',
    talks: [
      { id: 'first', when: (s) => !s.met,
        lines: ['こんにちは、旅の方！ ちょうど甘くて美味しいりんごが採れたの。', '体力が減ったら、装備ボックスから選んですぐ食べられるわよ。', 'はい、おひとつどうぞ！'], action: 'gift_apple' },
      { id: 'idle', when: () => true,
        lines: ['道に落ちてるりんごやきのこは、近づくだけで自動でカバンに入るわ。', 'ブーメランを投げても遠くのアイテムを引き寄せられるから便利よ！'] },
    ],
  },

  // ── 木漏れ日の集落 (Canopy Hamlet — Forest) ──
  sera: {
    name: 'セラ', en: 'SERA · FOREST KEEPER', kind: 'adult', pitch: 1.28, idle: 'idle',
    talks: [
      { id: 'mem_forest', when: (s) => s.hasMem('mem_forest') && !s.said('mem_forest'),
        lines: ['森の記憶を見てくださったのですね。', 'アリア様は、湖の奥の「凪の心臓」は本当は哀しんでいるだけだと言っていました。', '森の鐘塔を鳴らし、どうか湖の真実へ近づいてください。'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['木漏れ日の集落へようこそ。私は森を守っているセラです。', 'この奥の大きな木のそばに、青く光る不思議な鹿がいますよ。', '祠の前の青い光に触れると、昔この森で起きた出来事が見られます。'] },
      { id: 'idle', when: () => true,
        lines: ['森は霧が深いですが、鈴を鳴らせば進む方向へ光の帯が伸びますよ。', '高い木にフックショットを引っ掛けて移動するのも気持ちいいです。'] },
    ],
  },
  ren: {
    name: 'レン', en: 'REN · FOREST ARCHER', kind: 'adult', pitch: 0.96, idle: 'idle',
    talks: [
      { id: 'first', when: (s) => !s.met,
        lines: ['森の奥には光弾を撃ってくる浮遊魔物がいるぞ。', '弓で狙い撃つか、ブーメランで動きを止めると戦いやすい。', '盾でタイミングよく弾き返すのも効果的だぜ。'] },
      { id: 'idle', when: () => true,
        lines: ['西の大樹の上から見る森は最高だぞ。', '崖も木も、フックショットや崖登りで好きな場所へ登ってみな！'] },
    ],
  },

  // ── 茜の隊商宿 (Madder Outpost — Canyon) ──
  ruka: {
    name: 'ルカ', en: 'RUKA · CARAVAN MASTER', kind: 'adult', pitch: 0.98, idle: 'idle',
    talks: [
      { id: 'mem_canyon', when: (s) => s.hasMem('mem_canyon') && !s.said('mem_canyon'),
        lines: ['……峡谷の記憶を見てくれたのか。', 'あの日アリアが時間を稼いでくれたから、俺たちは助かったんだ。', '峡谷の鐘が鳴れば、また馬で島じゅうを旅できるようになるな！'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['茜の隊商宿へようこそ！ 俺は隊商のリーダー、ルカだ。', '宿のそばに馬をつないであるから、よければ乗っていってくれ。', '焚き火の上昇気流にパラセールで乗れば、崖の上へ一気に飛べるぞ！'] },
      { id: 'idle', when: () => true,
        lines: ['東の赤い岩のアーチから見る夕焼けは最高だぜ。', '馬で峡谷を駆け抜けるのも気持ちいいぞ！'] },
    ],
  },
  doran: {
    name: 'ドラン', en: 'DORAN · ELDER CHRONICLER', kind: 'elder', pitch: 0.78, idle: 'idle',
    talks: [
      { id: 'all_mem', when: (s) => s.memCount >= 6,
        lines: ['六つの記憶をすべて見つけたのか……！', '空の壊れた輪「天環」と、湖に眠る心臓の真実がすべて繋がったな。', 'さあ祈りの桟橋へ。島の物語の結末を見届けてくれ。'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['ほう、旅人さんか。わしは島の昔話を集めているドランじゃ。', '空に浮かぶ壊れた輪は、昔「天環」と呼ばれて島に風を運んでおった。', '島じゅうの六つの青い光に触れれば、あの日何が起きたか全部わかるぞ。'] },
      { id: 'idle', when: () => true,
        lines: (s) => [`これまでに見た記憶は ${s.memCount} / 6 つじゃな。`, '五つの村と湖の桟橋の近くで、青い光の柱を探してみるといい。'] },
    ],
  },
  zaji: {
    name: 'ザジ', en: 'ZAJI · MOUNTAIN CLIMBER', kind: 'adult', pitch: 0.92, idle: 'idle', demo: 'climb_mesa',
    talks: [
      { id: 'first', when: (s) => !s.met,
        lines: ['やあ！ どんな急な崖でも、近づいて掴めば自由に登れるぞ！', 'PCなら崖の前でE（VRは手を伸ばしてグリップ）だ。', 'フックショットで崖の上の岩に飛びつくのも最高だぜ！'] },
      { id: 'again', when: () => true,
        lines: ['崖のてっぺんまで登ったら、そのままパラセールで飛び出してみな！', '峡谷の風を全身で感じられるぞ！'] },
    ],
  },

  // ── 白銀の観測所 & 祈りの港 (Frost Watch & Pier Hamlet) ──
  yukime: {
    name: 'ユキメ', en: 'YUKIME · FROST OBSERVER', kind: 'adult', pitch: 1.25, idle: 'idle',
    talks: [
      { id: 'mem_peaks', when: (s) => s.hasMem('mem_peaks') && !s.said('mem_peaks'),
        lines: ['アリア様の最後の言葉を見てくださったのですね。', '「倒すのではなく、風で抱きしめて」……それが湖の小島に眠る真実です。', 'この雪山の鐘を鳴らせば、夜空にオーロラも戻ってくるはずです。'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['よくぞ雪山の観測所まで登ってこられましたね。私はユキメです。', '氷の鎧をまとった魔物には、火のついた松明や炎の矢がよく効きますよ。', '観測所のそばの青い光に、アリア様の残した大切な記憶があります。'] },
      { id: 'idle', when: () => true,
        lines: ['雪の峰からパラセールで滑空すると、島全体が見渡せて絶景ですよ。', '冷えないように焚き火のそばで休んでいってくださいね。'] },
    ],
  },
  toto: {
    name: 'トト', en: 'TOTO · PIER FISHERMAN', kind: 'elder', pitch: 0.82, idle: 'sit',
    talks: [
      { id: 'n4', when: (s) => s.n >= 4,
        lines: ['おおっ！ 四つの鐘がそろって、湖の真ん中へ光の橋が現れたぞ！', '桟橋の先の記憶はもう見たかい？ 最後の舞台が待ってるよ。', '気をつけて行ってきな！'] },
      { id: 'first', when: (s) => !s.met,
        lines: ['やあ旅人さん、わしは港の釣り人トトだよ。', '島の四つの鐘を全部鳴らすと、真ん中の小島へ光の橋が架かるんだ。', '桟橋のすぐそばに青い光の柱が出てるから、覗いてみるといいよ。'] },
      { id: 'idle', when: (s) => true,
        lines: (s) => [`これまでに鳴った鐘は ${s.n} / 4 つだね。`, '風が戻れば、湖の魚もまた元気に跳ねだすさ。'] },
    ],
  },
};
export const NPC_IDS = Object.keys(NPC_DEFS);
