// js/i18n.js — the game is written in Japanese; this is the same game in English. t('…') gives a line in the language of
// the page (<html lang>, set before anything is drawn: index.html). What has no English entry is returned as it is and
// remembered in `missing`, which tools/lang.mjs wants to find empty.
const EN = {
  // worlds
  '白': 'White', '竹': 'Bamboo', '駅': 'Station', '雨': 'Rain', '時計': 'Clock', '海': 'Sea', '折れる街': 'Folding City', '夜': 'Night', '空': 'Sky', '雪': 'Snow',
  // scenes
  '動いた分だけ、時が動く': 'The world moves as much as you do', '拳で、砕く': 'Break them with your fist', 'つかんで、投げる': 'Grab it, throw it', '撃たれる前に': 'Before he fires',
  '掌をかざすと、止まる': 'Raise your palm, and it stops', '手裏剣': 'Throwing stars', '竹のあいだから': 'From among the bamboo', '上': 'Above',
  '列車が過ぎるまで': 'Until the train has passed', '硝子の盾': 'Shields of glass', '戻ってくる刃': 'The blade that comes back',
  '雨粒が、止まっている': 'The raindrops hang still', '弦を引く': 'Draw the string', '屋上へ、次々に': 'Onto the roof, one by one',
  '炸裂': 'Burst', '流れを読む': 'Read the swing', '針の雨': 'A rain of needles', '猫': 'The cat',
  '波が、来る': 'The wave is coming', 'さっきの自分と、二人で': 'You, and who you just were', '波と、二人': 'The wave and the pair',
  'そこだけ、止まる': 'Only there, time stops', '空から来る': 'They come from the sky', '上から、下から': 'From above, from below', 'あべこべ': 'The wrong way round',
  '灯を、かざす': 'Hold up the lamp', '音で、見る': 'See by sound', '祭りの、夜': 'Festival night',
  '足もとは、雲': 'Clouds beneath your feet', '門を、くぐる': 'Through the gates', '石が、落ちる': 'The stones fall',
  '静かに': 'Quietly', '止まれば、見える': 'Be still, and you see them', '達磨さんが、転んだ': 'While the daruma looks away', '全部、使え': 'Use everything', '同じ掌を持つ者': 'One who has your palm',
  '弾を、つかむ': 'Catch the bullet', '雨粒を、つかむ': 'Catch the rain', '花火を、つかむ': 'Catch the fireworks', '落ちる前に': 'Before it falls',
  // what to do
  '飛んでいる弾を、手を握ってつかむ。投げれば、返る': 'Close your hand on a bullet in flight.\nThrow it, and it goes back', '弾を見て、左クリックでつかむ。もう一度で投げ返す': 'Look at a bullet, left click to catch it.\nClick again to send it back',
  '手を握って、雨を集める。大きいほど、広く弾ける': 'Make a fist and gather the rain.\nThe bigger the drop, the wider it bursts', '左クリックで雨をつかむ。見まわすと大きくなり、もう一度で投げる': 'Left click takes a handful of rain. Look around\nand it grows. Click again to throw it',
  '火の粉をつかんで、投げる': 'Take a spark out of the air, and throw it', '火の粉を見て左クリックで取る。もう一度で投げる': 'Look at a spark, left click to take it.\nClick again to throw it',
  '雲に落ちる前に、つかむ': 'Catch them before they fall into the clouds', '雲に落ちる前に、見て左クリックで取る': 'Look at one and left click,\nbefore it falls into the clouds',
  '動くと、雪にまぎれる。足跡を見て、止まる': 'When you move, they fade into the snow.\nRead the footprints, then stand still',
  '止まった雨を、手で強く払う。粒が、弾になって飛ぶ': 'Sweep the hanging rain hard with your hand:\nthe drops fly like shots', '左クリックで、雨を払う。粒が、弾になって飛ぶ': 'Left click sweeps the rain: the drops fly like shots',
  '時計を握り、トリガーを引いたまま動くと、時が戻る': 'Hold the watch, keep the trigger pulled\nand move: time runs back', '時計を取り、Q を押したまま動くと、時が戻る': 'Take the watch, hold Q and move: time runs back',
  '時計で、斬られる前まで戻す': 'Take the watch, and go back to before the cut', '時計を取り、Q を押したまま動く。斬られる前まで': 'Take the watch, hold Q and move:\nback to before the cut',
  '二人は、同時に砕く。戻せば、さっきの自分が隣で撃つ': 'Break both at the same time. Turn time back,\nand who you were fires beside you',
  '波は、あなたの動きで来る。時計で、海へ戻す': 'The wave comes as you move.\nSend it back out with the watch', '波は、あなたの動きで来る。時計を取り、Q で海へ戻す': 'The wave comes as you move.\nTake the watch and hold Q to send it back',
  '灯を高く上げるほど、遠くまで見える': 'The higher you hold the lamp, the farther you see', '灯は左手に。右ボタンで高く上げると、遠くまで見える': 'The lamp is for your left hand.\nHold the right button to raise it and see farther',
  '鈴を振ると、音の届いた所が見える': 'Shake the bell: you see as far as its sound', '鈴は左手に。Q で鳴らすと、音の届いた所が見える': 'The bell is for your left hand. Q rings it:\nyou see as far as its sound', '砕くたび、灯がともる': 'Each one you break lights the lanterns',
  '押せば、落ちる': 'Push them, and they fall', '押せば、落ちる。拳を掌で止めても、落ちる': 'Push them, and they fall.\nStop a fist with your palm, and they fall too',
  '同じ形になって、くぐる': 'Take the shape of the opening, and pass', 'A と D で横へ、C でしゃがんで、くぐる': 'A and D to step aside, C to crouch: fit the opening',
  '朱い石は、落ちる。次の石へ': 'Red stones fall. Step to the next', '朱い石は、落ちる。WASD で次の石へ': 'Red stones fall. WASD to the next one',
  '動いているあいだだけ、止まる': 'Here time stands still only while you move', '見られているあいだは、動かない': 'While he is looking, do not move', '見られているあいだは、何も押さない': 'While he is looking, press nothing',
  'ひとつ、つかむ': 'Take one', 'ひとつ、見て左クリックで取る': 'Look at one, left click to take it',
  '上の敵を砕くと、硝子が下の敵に降る': 'Break the ones above,\nand the glass rains on those below', '鐘に当てると、響きが弾を消す': 'Hit the great bell: its sound wipes out their shots',
  '列車は、弾を遮る。線路の上の敵は、砕ける': 'The train stops every shot,\nand breaks whoever stands on the track',
  '竹も斬れる。倒れた先の敵は、砕ける': 'Bamboo can be cut too.\nIt breaks whoever it falls on', '刀を持ったまま竹を見て左クリック ・ 倒れた先の敵は砕ける': 'Sword in hand, look at the bamboo and left click.\nIt breaks whoever it falls on',
  '振り子は、あなたの動きで来る': 'The pendulum swings as you move',
  '朱い針の線から、体をずらす': 'Move your body off the red needle’s line', 'WASD で体をずらす ・ 止まれば時も止まる': 'WASD to step aside. Stop, and so does time', '握って、突く': 'Make a fist, and punch', '近づいたら、左クリックで突く': 'When he is close, left click to punch',
  '石を握って、腕を振って離す': 'Grab a stone, swing your arm, let go', '石を見て左クリックでつかむ。もう一度で投げる': 'Look at a stone, left click to grab it.\nClick again to throw',
  '針へ掌を向ける（トリガー）': 'Turn your palm to the needle (trigger)', '針を見て、右ボタンを押し続ける': 'Look at the needle and hold the right button',
  '銃を握って、トリガー。弾が切れたら投げる': 'Grab the gun, pull the trigger.\nWhen it is empty, throw it', '銃を見て左クリックで取る。もう一度で撃つ': 'Look at the gun, left click to take it.\nClick again to fire',
  '手裏剣は、振って離すだけ。貫いて飛ぶ': 'Just swing and let go. They fly right through', '左クリックで取り、左クリックで投げる。貫いて飛ぶ': 'Left click takes one, left click throws it.\nThey fly right through',
  '投げた鉄扇は、手に戻る': 'Throw the iron fan, and it comes back to your hand', '弓を握り、もう一方の手で弦をつかんで引く': 'Hold the bow, and draw the string\nwith your other hand', '弓を取り、左クリックで射る': 'Take the bow, left click to shoot',
  '集まっている所へ': 'Where they stand together', '投げた所だけ、時が止まる': 'Time stops only where you throw it',
  '止めた針を、前へ突き出して返す': 'Thrust your palm forward to send the needle back', '止めたまま、左クリックで撃ち返す': 'Still holding it, left click to send it back',
  '一撃目は盾が割れる。もう一撃': 'The first blow breaks the shield. Then one more', '一つずつでは、止められる。続けて、三つより多く': 'One at a time, he stops them.\nMore than three, one after another',
  // the bell, the choosing, the end
  '鐘を、つかんで止める': 'Take hold of the bell, and stop it', 'つづき　{0}': 'Continue: {0}', 'はじめる': 'Begin', 'はじめて': 'new', '無尽': 'Endless', '見て、クリック': 'Look, and click', '触れて、砕く': 'Touch one to break it', '{0}　{1}': '{0} {1}',
  '{0} の波': 'Wave {0}', '群': 'the crowd', '射': 'the volley', '降': 'the drop', '盾': 'the shields', 'ここから先は、はじめて': 'You have never been this far',
  '腰を下ろして、動かない。それでもいい': 'Sit down, and keep still. That will do, too', 'C でしゃがんで、動かない。それでもいい': 'Crouch with C, and keep still. That will do, too',
  'まだ、戻せる': 'You can still turn back', '時計のトリガーを引いたまま、動く': 'Keep the trigger of the watch pulled, and move', 'Q を押したまま、動く': 'Hold Q, and move', '猫は、戻らない': 'The cat will not come back', '念': 'A stray thought',
  '{0} 秒を、{1} 秒かけて': '{0} seconds, lived in {1}', '{0} 秒を、{1} 分 {2} 秒かけて': '{0} seconds, lived in {1} min {2}', '{0} 波': 'Waves: {0}', 'いちばん遠く（これまで {0} 波）': 'Farther than ever (it was {0})', 'いちばん遠く': 'Farther than ever', 'いちばん遠くと、同じ': 'As far as ever before', 'いちばん遠くまで、あと {0} 波': '{0} short of your farthest',
  'もう一度': 'Again', 'もどる': 'Back', '夜が、明ける': 'Day breaks', '自他不二': 'Self and other: not two', 'いちばん短い　': 'Your fastest.  ', '「{0}」 {1}': '“{0}”  {1}', '次へ\n{0}': 'Next\n{0}', 'もう一度\n最短 {0} 秒': 'Again\nbest {0} s',
  '一筆　一度も砕けずに': 'One Stroke: never once broken', '素手　何も持たずに': 'Empty Hands: nothing picked up', '砕けたのは {0} 度。なければ、一筆': 'Broken {0}×. Without that: One Stroke', '次は、何も持たずに': 'Next time, with empty hands',
  '坐して、終わる': 'Sitting, it ends', 'ひと息の、あいだのこと': 'All within a single breath', '坐': 'Sitting', '一撃、所知を忘ず': 'One strike, and all I knew is gone', '間': 'Pause', 'つづける': 'Resume',
  '門が、無い': 'There is no opening', '拳で、破る': 'Break through with your fist', '百尺竿頭に、一歩を進む': 'From the top of the pole, one more step', '何も無い所へ、踏み出す': 'Step out into nothing', 'WASD で、何も無い所へ踏み出す': 'WASD: step out into nothing', '道が、ある': 'There is a way', '灯が、消える': 'The lights go out',
  '間に合った': 'In time', '猫が、斬られた': 'The cat has been cut down', '猫が、いない': 'There is no cat', '片方だけでは、戻る': 'Break only one, and he comes back', '鏡': 'Mirror', '打てば、打ち返される': 'Strike, and you are struck', '同じ、掌': 'The same palm', '掌を、合わせる': 'Lay your palm on his', '右ボタンを押して、掌を合わせる': 'Hold the right button, and lay your palm on his', '大道、無門': 'The great way has no gate',
  'VR を始められませんでした: ': 'VR could not be started: ', 'この端末では VR に入れません。マウスとキーボードで遊べます。': 'No VR on this device. You can play with mouse and keyboard.', 'Meta Quest のブラウザで。コントローラーでも、手だけでも。': 'In the Meta Quest browser. With controllers, or with nothing but your hands.',
  // the old words (the calligraphy itself stays as it was written; this is what it says)
  '風が動くのか 旗が動くのか': 'Is it the wind that moves?\nIs it the flag?', '動いているのは あなたの心だ': 'What moves\nis your own mind', '一撃に 所知を忘ず': 'One strike,\nand all I knew is gone', '前後 際断せり': 'Before and after\nare cut off', '門の外 何の音ぞ': 'Outside the gate,\nwhat sound is that?', '時は飛び去ると のみ思うな': 'Do not think that time\nonly flies away',
  '水と氷の ごとくにて': 'As it is\nwith water and ice', '橋は流れて 水は流れず': 'The bridge flows,\nthe water does not', '紙燭を 吹き滅す': 'He blew out\nthe candle', '百尺竿頭に 一歩を進む': 'From the top of a hundred-foot pole,\none step more', '好き雪片々 別処に落ちず': 'Fine snow, flake by flake,\nfalling nowhere else', '日日是好日': 'Every day\nis a good day',
  '無門関 第二十九則': 'The Gateless Gate, 29', '香厳撃竹': 'Xiangyan and the bamboo', '正法眼蔵 現成公案': 'Dogen, Genjokoan', '碧巌録 第四十六則': 'The Blue Cliff Record, 46', '正法眼蔵 有時': 'Dogen, Uji', '白隠 坐禅和讃': 'Hakuin, Song of Zazen', '傅大士': 'Fu Dashi', '無門関 第二十八則': 'The Gateless Gate, 28', '無門関 第四十六則': 'The Gateless Gate, 46', '碧巌録 第四十二則': 'The Blue Cliff Record, 42',
};
const KANA = /[\u3040-\u30ff\u3400-\u9fff]/, page = typeof document === 'undefined' ? null : document.documentElement;
export const missing = new Set(), english = () => page?.lang === 'en';
const fill = (s, a) => a.length ? s.replace(/\{(\d)\}/g, (_, i) => a[i]) : s;
export function t(ja, ...a) {
  if (!ja || !english()) return fill(ja, a); const s = EN[ja]; if (s !== undefined) return fill(s, a);
  if (KANA.test(ja)) missing.add(ja); return fill(ja, a);
}
// the page itself carries both languages and shows one of them (index.html); your choice is kept
export function setLang(lang) { page.lang = lang; document.title = page.dataset[lang === 'en' ? 'titleEn' : 'titleJa'] || document.title; try { localStorage.setItem('zen.lang', lang); } catch { /* private mode */ } }
export const entries = EN;
