// js/data/tutorial.js — ヘンディ先輩のことば。
//
// GUIDE（第 1 章）：一手ずつの台本ではなく、「今の盤面」から選ぶ。上から見て、最初に if が成り立つものを出す。
//   だから、バグをすぐ直しても、残しても、話がつながる。OK を押すページはない（遊びながら読む）。
//   at    : いつ出るか（設計書に出すメモ）
//   if    : (D, x) → 出すかどうか。x = { n: 残っているバグの数（大きさの合計）, canFix: 今ひとつでも直せるか, hit: 本番障害が出たか }
//   allow : できる操作。'place'（次の工程を置く） 'review' 'card'（手札） 'fix' 'endTurn'。光るのもこれだけ。
//   say   : %n は残りのバグの数。
// BOSS（第 1 章）：相手のターンに社長が言うこと（カードは出さない）。
// HINTS：第 2 章から。1 回だけ出す。if があるものは自分のターンに条件がそろったとき（操作すると消える）、
//   on があるものは、そのできごとが起きたとき（OK で消える）。chapter より前の章では出ない。

import { CARD_BY_ID } from './cards.js';

const turn = (n) => (D) => D.turn === n && !D.released;
const placed = (D, id) => D.placed.some((s) => s && s.id === id);

export const GUIDE = [
  // ---------- ターン 1：設計を置く → バグが出る → 直す？ 残す？ ----------
  { id: 'g_design', at: 'ターン 1・はじめ', if: (D) => turn(1)(D) && !placed(D, 'st_des'), allow: ['place'],
    say: '{一緒|いっしょ}に{作|つく}りましょう。まず「**{設計|せっけい}**」です。{光|ひか}っているカードを{押|お}して、「{置|お}く」。',
    en: 'Let\'s build it together. Design comes first: press the glowing card, then "Place".' },
  { id: 'g_choice', at: 'ターン 1・バグがいる', if: (D, x) => turn(1)(D) && x.n > 0, allow: ['review', 'endTurn'],
    say: '{出|で}ました、**バグ**です！ {今|いま}「レビュー」で{直|なお}すなら、{工数|こうすう}（{働|はたら}く{時間|じかん}）は **1**。{後|あと}にするなら「ターン{終了|しゅうりょう}」。どうしますか？',
    en: 'There it is: a bug! "Review" it now for just 1 Effort (working time) — or leave it for later with "End Turn". Your choice.' },
  { id: 'g_cheap', at: 'ターン 1・直した', if: turn(1), allow: ['endTurn'],
    say: 'たった **1** で{直|なお}りました！ {早|はや}いと{安|やす}いんです。「ターン{終了|しゅうりょう}」で、{次|つぎ}に{進|すす}みましょう。',
    en: 'Fixed for only 1! Early is cheap. Press "End Turn" to move on.' },
  // ---------- ターン 2：製造。バグが 3 つ。全部は直せない ----------
  { id: 'g_watch', at: 'ターン 2・バグを残してきた', if: (D, x) => turn(2)(D) && !placed(D, 'st_pg') && x.n > 0, allow: ['place'],
    say: 'さっきのバグ、まだいますね。{次|つぎ}の「**{製造|せいぞう}**」を{置|お}くと…{見|み}ていてください。',
    en: 'That bug is still there. Now place the next stage, "Coding"... and keep an eye on it.' },
  { id: 'g_code', at: 'ターン 2・はじめ', if: (D) => turn(2)(D) && !placed(D, 'st_pg'), allow: ['place'],
    say: '{次|つぎ}は「**{製造|せいぞう}**」。コードを{書|か}く{工程|こうてい}です。',
    en: 'Next is "Coding", the stage where we write the program.' },
  { id: 'g_three', at: 'ターン 2・まだ直せる', if: (D, x) => turn(2)(D) && x.canFix, allow: ['review', 'card', 'endTurn'],
    say: 'コードは、バグが{一番|いちばん}{多|おお}い{所|ところ}です。「レビュー」と、{手札|てふだ}の「セルフレビュー」で{直|なお}せます。{全部|ぜんぶ}{直|なお}せるかな？',
    en: 'Code gets the most bugs. Use "Review" and the "Self Review" card in your hand. Can you fix them all?' },
  { id: 'g_left', at: 'ターン 2・もう直せない', if: turn(2), allow: ['endTurn'],
    say: 'あと **%n つ**。でも、もう{直|なお}せません。「ターン{終了|しゅうりょう}」にしましょう。',
    en: '%n still there, but nothing more can be done now. End the turn.' },
  // ---------- ターン 3：テスト。残したバグが 2 倍 → 見つかる → 高い ----------
  { id: 'g_test', at: 'ターン 3・はじめ', if: (D) => turn(3)(D) && !placed(D, 'st_tst'), allow: ['place'],
    say: '{残|のこ}したバグは、{次|つぎ}の{工程|こうてい}で **2 {倍|ばい}**になります。「**テスト**」を{置|お}いてみましょう。',
    en: 'A bug you leave doubles at the next stage. Place "Testing" and see.' },
  { id: 'g_caught', at: 'ターン 3・直せる', if: (D, x) => turn(3)(D) && x.canFix, allow: ['fix', 'card', 'endTurn'],
    say: '「テスト」が{見|み}つけました！ もう{増|ふ}えません。でも、{今|いま}{直|なお}すと{工数|こうすう}は**バグの{数|かず}だけ**かかります。バグを{押|お}してください。',
    en: 'Testing caught them! They stop growing — but fixing now costs 1 Effort for every bug you see. Press a bug.' },
  { id: 'g_later', at: 'ターン 3・工数が足りない', if: (D, x) => turn(3)(D) && x.n > 0, allow: ['endTurn'],
    say: '{工数|こうすう}が{足|た}りません。{見|み}つけたバグは{増|ふ}えないので、{次|つぎ}のターンに{直|なお}しましょう。',
    en: 'Not enough Effort. Caught bugs do not grow, so fix the rest next turn.' },
  { id: 'g_clean', at: 'ターン 3・バグ 0', if: turn(3), allow: ['endTurn'],
    say: 'きれいになりました！ {次|つぎ}のターンは、いよいよリリースです。',
    en: 'All clean! Next turn we release.' },
  // ---------- ターン 4〜：リリース。残して出す？ ----------
  { id: 'g_risk', at: 'リリースの前・バグがいる', if: (D, x) => !D.released && x.n > 0 && (x.canFix || D.canPlace(D.ptr)), allow: ['fix', 'card', 'place', 'endTurn'],
    say: '「**リリース**」できます。でも、バグを{残|のこ}して{出|だ}すと、お{客|きゃく}さまの{店|みせ}で{止|と}まります。{先|さき}に{直|なお}しますか？',
    en: 'You can release now. But if you ship with bugs, it will stop working at the client\'s shop. Fix them first?' },
  { id: 'g_release', at: 'リリースの前・バグ 0', if: (D) => !D.released && D.canPlace(D.ptr), allow: ['place'],
    say: 'バグは 0。さあ、「**リリース**」です！',
    en: 'No bugs. Go on: "Release"!' },
  { id: 'g_wait', at: 'リリースの前・何もできない', if: (D) => !D.released, allow: ['endTurn'],
    say: '{工数|こうすう}がなくなりました。「ターン{終了|しゅうりょう}」で、{次|つぎ}のターンに{続|つづ}けましょう。',
    en: 'Out of Effort. End the turn and go on with the next one.' },
  { id: 'g_down', at: 'リリース直後・本番障害', if: (D, x) => x.hit && D.releaseTurn === D.turn, allow: ['endTurn'],
    say: '{残|のこ}したバグが「**{本番障害|ほんばんしょうがい}**」になりました。{使|つか}う{人|ひと}が{困|こま}って、お{客|きゃく}さまの**{信頼|しんらい}**が{減|へ}ります。「ターン{終了|しゅうりょう}」。',
    en: 'The bugs you left became a "Production Incident". Users are in trouble, and the client\'s Trust will drop. End the turn.' },
  { id: 'g_ops', at: 'リリース直後', if: (D) => D.releaseTurn === D.turn, allow: ['endTurn'],
    say: '{出|だ}せました！ でも、ここからが「**{運用|うんよう}**」。{毎日|まいにち}ちゃんと{動|うご}くように{守|まも}る{仕事|しごと}です。あと 1 ターン！',
    en: 'It is out! Now "Operation" begins: keeping it running every day. One more turn!' },
  { id: 'g_last', at: '最後のターン', if: () => true, allow: ['endTurn'],
    say: 'あと{少|すこ}し。「ターン{終了|しゅうりょう}」で{完成|かんせい}です！',
    en: 'Almost there. End the turn and it is done!' },
];

export const BOSS = [
  { if: (D) => D.turn === 1, say: '「まだか？ {早|はや}く、{早|はや}く！」' },
  { if: (D) => D.turn === 2, say: '「コードができたなら、もう{出|だ}せるじゃろ？」' },
  { if: (D, x) => D.turn === 3 && x.n > 0, say: '「ほう、バグがいたのか。{出|だ}さなくてよかったのう」' },
  { if: (D) => D.turn === 3, say: '「テストは{大事|だいじ}なんじゃな」' },
  { if: (D, x) => D.released && x.hit, say: '「おい、ページが{止|と}まったぞ！」' },
  { if: (D) => D.released, say: '「おお、{動|うご}いとる！ いいぞ！」' },
  { if: () => true, say: '「あと{少|すこ}しか。{楽|たの}しみじゃ」' },
];

// 案内役の名前（吹き出しの表示用）
export const SPEAKERS = {
  hendy: { name: 'ヘンディ{先輩|せんぱい}', en: 'Hendy', art: { icon: 'person', icon2: 'magnifier', bg: 'blue', pattern: 'rays' } },
  yamada: { name: '{山田|やまだ}さん', en: 'Yamada', art: { icon: 'person', icon2: 'phone', bg: 'blue', pattern: 'dots' } },
  kami: { name: '{神|かみ}{社長|しゃちょう}', en: 'President Kami', art: { icon: 'boss', bg: 'purple', pattern: 'rays' } },
};

const card = (id) => CARD_BY_ID[id];
const inHand = (D, f) => D.p.hand.some((h) => f(card(h.id), h.id) && !D.playProblem(h.uid));
const isNew = (D) => D.e.field.some((t) => t.isNew);
const vague = (D) => D.e.field.some((t) => card(t.id).tag === 'aimai');
const next = (D) => D.track[D.ptr] && !D.released && card(D.track[D.ptr]);

export const HINTS = [
  // ---------- 第 2 章：トラブル・報告・なかま・そなえ・承認を、必要になったときに 1 つずつ ----------
  { id: 'c_start', at: '第 2 章のはじめ', chapter: 'ch2', if: (D) => D.turn === 1 && D.ptr === 0 && !D.e.field.length && D.track[0] === 'st_rd',
    say: 'ここからは、{自分|じぶん}で{考|かんが}えて{進|すす}めます。{新|あたら}しい{工程|こうてい}は「**{要件定義|ようけんていぎ}**」。「{何|なに}を{作|つく}るか」をお{客|きゃく}さまと{決|き}めます。',
    en: 'From here on, you decide. The new first stage is "Requirements": agree with the client on what to build.' },
  { id: 'c_new', at: 'NEW のトラブルがいて「すぐ報告」がある', chapter: 'ch2', if: (D) => isNew(D) && inHand(D, (c, id) => id === 's_report'),
    say: '**トラブル**です。{毎|まい}ターン、「**{強|つよ}さ**」の{数|かず}だけ{信頼|しんらい}が{減|へ}ります。でも{出|で}たばかり（NEW）なら、「**すぐ{報告|ほうこく}**」のカードで{消|け}せます。{悪|わる}い{知|し}らせほど{早|はや}く、です。',
    en: 'A Trouble! Every turn it takes Trust equal to its Strength. While it is NEW, the card "Report at Once" removes it. Bad news first, and fast.' },
  { id: 'c_trouble', at: 'トラブルがいる', chapter: 'ch2', if: (D) => D.e.field.length > 0,
    say: '**トラブル**です。{毎|まい}ターン、「**{強|つよ}さ**」の{数|かず}だけ、お{客|きゃく}さまの{信頼|しんらい}が{減|へ}ります。{信頼|しんらい}が 0 になると{負|ま}けです。',
    en: 'A Trouble! Every turn it takes Trust equal to its Strength. At 0 Trust you lose.' },
  { id: 'c_why', at: '「あいまい」がいて質問カードがある', chapter: 'ch2', if: (D) => vague(D) && inHand(D, (c, id) => id === 's_hearing' || id === 's_5w1h'),
    say: '「あいまい」（はっきりしない）なトラブルは、**{質問|しつもん}**で{消|き}えます。{緑|みどり}の{質問|しつもん}カードを{押|お}して、トラブルを{押|お}しましょう。',
    en: 'A "Vague" trouble goes away when you ask. Press a green question card, then the trouble.' },
  { id: 'c_fuwa', at: '「ふんわり要望」がいて次が設計', chapter: 'ch2', if: (D) => D.e.field.some((t) => t.id === 't_fuwa') && next(D)?.group === 'design',
    say: '「ふんわり{要望|ようぼう}」（はっきりしないお{願|ねが}い）がいる{間|あいだ}は、{要件定義|ようけんていぎ}と{設計|せっけい}にバグが 1 つ{多|おお}く{入|はい}ります。{先|さき}に{消|け}すと{安心|あんしん}です。',
    en: 'While "Vague Request" is there, Requirements and Design get one more bug. Better to clear it first.' },
  { id: 'c_respond', at: 'トラブルがいて動けるなかまがいる', chapter: 'ch2', if: (D) => D.e.field.length > 0 && D.p.team.some((u) => !u.acted && !u.tired),
    say: '**なかま**を{押|お}して、トラブルを{押|お}しましょう。{問題|もんだい}に{向|む}かって{動|うご}くことを「**{対応|たいおう}**」と{言|い}います。{仕事|しごと}でよく{使|つか}う{言葉|ことば}です。',
    en: 'Press a Member, then the trouble. Acting on a problem is called 「対応」 (taiou) — you will hear it every day at work.' },
  { id: 'c_unit', at: 'トラブルがいて出せるなかまがある', chapter: 'ch2', if: (D) => D.e.field.length > 0 && !D.p.team.length && inHand(D, (c) => c.kind === 'unit'),
    say: '{青|あお}いカードは**なかま**です。チームに{出|だ}すと、{毎|まい}ターン、トラブルを{弱|よわ}くしてくれます。',
    en: 'Blue cards are Members. On your team, each can weaken a trouble every turn.' },
  { id: 'c_approve', at: '承認できる設計がある', chapter: 'ch2', if: (D) => D.placed.some((s, i) => s && !s.approved && card(s.id).group === 'design' && D.canApprove(i)),
    say: '{工程|こうてい}を{押|お}して「**{承認|しょうにん}**」（{工数|こうすう} 1）。お{客|きゃく}さまの OK のハンコです。これがあると、{後|あと}で「{言|い}ってない！」と{言|い}われてもこわされません。',
    en: 'Press a stage, then "Approve" (1 Effort): the client\'s OK stamp. With it, a later "I never said that!" cannot break the stage.' },
  { id: 'c_guard', at: 'ふせられるそなえがある', chapter: 'ch2', if: (D) => !D.p.back.some((b) => b.down) && inHand(D, (c) => c.kind === 'guard'),
    say: 'ピンクのカードは**そなえ**です。{先|さき}にうら{向|む}きで{置|お}いておくと、{相手|あいて}のターンに{使|つか}えます。',
    en: 'Pink cards are Guards. Set one face-down now, and you can use it on the enemy\'s turn.' },
  { id: 'h_skip', on: 'canSkip', chapter: 'ch2',
    say: '{工程|こうてい}は**とばす**こともできます。でも、とばした{所|ところ}にはバグが 2 つ{入|はい}って、テストでも{見|み}つかりません。{急|いそ}ぐときほど、{順番|じゅんばん}どおりに。',
    en: 'You may skip a stage — but a skipped one gets 2 bugs that no test can find. The more you hurry, the more the order matters.' },
  // ---------- 第 3 章から ----------
  { id: 'h_deadline', on: 'deadlineNear', chapter: 'ch3',
    say: 'もうすぐ**{納期|のうき}**（お{客|きゃく}さまと{約束|やくそく}した{日|ひ}）です。それまでにリリースできないと、{毎|まい}ターン{信頼|しんらい}が{減|へ}ります（2、3、4…と{増|ふ}えます）。',
    en: 'The Deadline — the day you promised the client — is close. If you have not released by then, you lose Trust every turn (2, 3, 4...).' },
  { id: 'h_fullv', on: 'start', chapter: 'ch4',
    say: '{本物|ほんもの}の V{字|じ}のペア：{詳細設計|しょうさいせっけい}⇔{単体|たんたい}テスト、{基本設計|きほんせっけい}⇔{結合|けつごう}テスト、{要件定義|ようけんていぎ}⇔{受入|うけいれ}テスト。{上|うえ}の{工程|こうてい}のバグほど、{見|み}つかるのが{遅|おそ}くなります。',
    en: 'Pairs on the full V: Detailed Design ⇔ Unit Test, Basic Design ⇔ Integration Test, Requirements ⇔ Acceptance Test. Higher bugs are found later.' },
  { id: 'h_change', on: 'firstChangeEvent', chapter: 'ch6',
    say: '「{変更|へんこう}」のイベントは、{承認|しょうにん}ずみの{工程|こうてい}にもバグを{入|い}れます。{止|と}められるのは「{変更管理|へんこうかんり}」だけ。そして{変更管理|へんこうかんり}には、{承認|しょうにん}ずみの{工程|こうてい}が{必要|ひつよう}です。',
    en: '"Change" events add bugs even to approved stages. Only "Change Control" stops them — and it needs an approved stage.' },
  { id: 'h_retest', on: 'bugAfterTest', chapter: 'ch6',
    say: 'テストのあとに{入|はい}ったバグは、{見|み}つかっていません（ガラスに{入|はい}っていないバグです）。「{再|さい}テスト」で{見|み}つけるか、{製造|せいぞう}のバグなら「レビュー」で{直|なお}しましょう。',
    en: 'Bugs that get in after the test are not found yet (not under glass). Find them with "Regression Test", or review them if they are in Coding.' },
  { id: 'h_plot', on: 'firstPlot', chapter: 'ch7',
    say: '{相手|あいて}がカードをふせました。「**たくらみ**」です。あなたがリリースを{置|お}くときなどに{使|つか}ってきます。「リハーサル」でこわすか、「ダブルチェック」で{止|と}められます。',
    en: 'The enemy set a card: a Plot. It triggers when you release, for example. Break it with "Rehearsal" or negate it with "Double Check".' },
  { id: 'h_ops', on: 'start', chapter: 'ch8',
    say: 'この{章|しょう}はリリースのあとから{始|はじ}まります。6 ターン、{信頼|しんらい}を{守|まも}りましょう。「{監視|かんし}」を{置|お}くと、トラブルが{出|で}たとき、すぐ{弱|よわ}くできます。',
    en: 'This chapter starts after the release. Protect your Trust for 6 turns. "Monitoring" weakens troubles the moment they appear.' },
];

// 前の版で第 1 章をクリアした人は、もう知っていること
export const KNOWN_FROM_OLD_CH1 = ['c_new', 'c_trouble', 'c_unit', 'c_respond', 'c_guard'];
