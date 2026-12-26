#!/usr/bin/env node
// tools/voice_manifest.mjs — 声のつくせりふを全部（導入・場面・ひとこと・島の人びと、日本語と英語）、
// nexmax-academy の「Kotoba Town voices (Gemini Live)」が読む形に書き出す。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Visually & tonally matched Gemini Live voice cast for all 17 characters
const CAST = {
  narrator: { voice: 'Schedar', ja: 'ファンタジーの物語の語り部として、静かで温かく、余韻のある落ち着いた声で語ってください。', en: 'Speak as the warm, timeless narrator of a fantasy tale. Unhurried, evocative, heartfelt.' },
  mina:    { voice: 'Aoede', ja: '主人公の幼なじみ・ミナとして、澄んだやさしい声で、すぐとなりにいる人へ話すように自然に話してください。', en: 'Speak as Mina, the hero\'s warm, brave childhood friend, a young woman. Clear, gentle, natural, as if talking to someone right beside her.' },
  light:   { voice: 'Aoede', ja: '主人公の幼なじみ・ミナとして、澄んだやさしい声で、すぐとなりにいる人へ話すように自然に話してください。遠くから風にのって届く、かすかなささやき声で。', en: 'Speak as Mina, the hero\'s warm, brave childhood friend, a young woman. Clear, gentle, natural, as if talking to someone right beside her. A faint whisper carried on the wind from far away.' },
  mina_kid: { voice: 'Leda', ja: '七歳くらいの女の子として、あどけない高めの声で自然に話してください。', en: 'Speak as a seven-year-old girl. Small, high, innocent, natural.' },
  knight:  { voice: 'Orus', ja: '三百年の呪いがとけた騎士として、低く静かで、おだやかな声でゆっくり話してください。', en: 'Speak as an old knight freed from a three-hundred-year curse. Low, quiet, at peace, unhurried.' },
  aria:    { voice: 'Achernar', ja: '三百年前に風になった巫女アリアとして、やわらかく透きとおった大人の女性の声で、ゆっくり話してください。', en: 'Speak as Aria, a priestess who became the wind three hundred years ago. A soft, translucent, mature female voice, unhurried.' },
  shadow:  { voice: 'Orus', ja: '影の王として、叫ばず、低く冷たく響く声で、奥に深い悲しみをかくしてゆっくり話してください。', en: 'Speak as the Shadow King. Deep, cold, resonant, unhurried, never shouting, with an old grief hidden underneath.' },
  leon:   { voice: 'Zubenelgenubi', ja: '冒険者ギルド長レオンとして、頼もしく温かみのある力強い男性の声で話してください。', en: 'Speak as Leon, the dependable and encouraging Master of the Adventurers\' Guild. Strong, warm male voice.' },
  marco:  { voice: 'Achird',        ja: '町の道具・武器屋マルコとして、明るく気さくな商人男性の声で親しみやすく話してください。', en: 'Speak as Marco, a cheerful and welcoming town item & gear shopkeeper. Friendly, lively male voice.' },
  towa:    { voice: 'Laomedeia', ja: 'ミナの妹トワとして、明るくまっすぐな少女の声で自然に話してください。', en: 'Speak as Towa, Mina\'s bright, earnest younger sister.' },
  gando:   { voice: 'Charon', ja: 'ぶっきらぼうだが情の深い老鍛冶屋として、渋い年配男性の声で話してください。', en: 'Speak as Old Gando, a gruff but deeply kind elderly blacksmith.' },
  hana:   { voice: 'Kore',          ja: '宿屋の女将ハナとして、優しく包容力のある落ち着いた女性の声で話してください。', en: 'Speak as Hana, a warm and motherly town innkeeper.' },
  kuro:    { voice: 'Algenib', ja: '町の衛兵隊長クロとして、寡黙で実直な、低い男性の声で話してください。', en: 'Speak as Kuro, captain of the town guard. A man of few words, sincere, low voice.' },
  lina:    { voice: 'Despina', ja: '薬草屋のリナとして、内気でおっとりした若い女性の声で話してください。', en: 'Speak as Lina, a shy, soft-spoken young herbalist.' },
  mio:    { voice: 'Autonoe',       ja: '元気いっぱいの町の女の子ミオとして、無邪気で可愛らしく話してください。', en: 'Speak as Mio, an energetic and playful young town girl.' },
  sora:   { voice: 'Puck',          ja: '好奇心旺盛な町の男の子ソラとして、明るく元気に話してください。', en: 'Speak as Sora, a lively and curious young town boy.' },
  sera:   { voice: 'Sulafat',       ja: 'キノハの町の魔法学者セラとして、知的で穏やかな女性の声で話してください。', en: 'Speak as Sera, a calm and knowledgeable scholar at the forest Guild branch.' },
  ren:    { voice: 'Iapetus',       ja: '森の弓使いレンとして、クールで頼れる青年男性の声で話してください。', en: 'Speak as Ren, a cool-headed young forest ranger and outfitter.' },
  ruka:   { voice: 'Alnilam',       ja: '大市場の商人頭ルカとして、快活で豪快な男性の声で話してください。', en: 'Speak as Ruka, a spirited and friendly market town chief merchant.' },
  doran:   { voice: 'Algieba', ja: '町の長老ドランとして、ゆったりとした、少しいたずらっぽい老人の声で話してください。', en: 'Speak as Elder Doran, a very old man. Slow, warm, a little mischievous.' },
  zaji:   { voice: 'Sadachbia',     ja: '峡谷ガイドのザジとして、エネルギッシュで気さくな男性の声で話してください。', en: 'Speak as Zaji, an upbeat and adventurous canyon mountaineer.' },
  yukime: { voice: 'Erinome',       ja: '北の砦の司令官ユキメとして、知的で凛とした澄んだ女性の声で話してください。', en: 'Speak as Yukime, a calm, resolute commander of the northern snow bastion.' },
  toto:   { voice: 'Umbriel',       ja: 'ミナト町の港番トトとして、のんびり温かみのある年配男性の声で話してください。', en: 'Speak as Toto, a relaxed, warm old harbormaster by the lake pier.' },
};

// 行ごとの気持ち（story.data.js の4つめ）を、日本語の声には日本語で伝える
const NOTE_JA = {
  "playful": "いたずらっぽく",
  "shy": "はにかんで",
  "gentle": "やさしく",
  "wonder": "目をみはって",
  "soft": "そっと",
  "bright": "明るく",
  "hesitant": "ためらいながら",
  "hiding something": "何かをかくしている声で",
  "on the edge of tears": "泣きそうになりながら",
  "very soft": "とても小さな声で",
  "scared, smiling": "こわいのに、ほほえんで",
  "quiet": "静かに",
  "laughing through tears": "泣き笑いで",
  "whisper": "ささやいて",
  "laughing": "笑いながら",
  "happy": "うれしそうに",
  "content": "みちたりた声で",
  "far away, whisper": "遠くから、ささやいて",
  "relief": "ほっとして",
  "playful, a little proud": "少し得意そうに、いたずらっぽく",
  "sulking child": "すねた子どもの声で",
  "hurt": "きずついた声で",
  "surprised, hopeful": "おどろいて、期待をこめて",
  "delighted": "大よろこびで",
  "beaming": "満面の笑みで",
  "present-day Mina, tender": "いまのミナが、いとおしそうに",
  "low, dangerous": "低く、すごみをきかせて",
  "tiny voice": "消え入りそうな声で",
  "deadpan": "真顔で、淡々と",
  "embarrassed, then pleading": "はずかしがってから、おねだりするように",
  "laughing, near tears": "笑いながら、泣きそうに",
  "determined, then soft": "きっぱりと、最後はやさしく",
  "shaken": "動揺して",
  "puzzled": "ふしぎそうに",
  "innocent": "むじゃきに",
  "sorrow": "悲しみをこめて",
  "to the player, a small smile": "となりの人へ、小さくほほえんで",
  "cheerful": "ほがらかに",
  "hushed": "声をひそめて",
  "teasing": "からかうように",
  "flustered": "あわてて",
  "warm": "あたたかく",
  "tender": "いとおしそうに",
  "grave": "重々しく",
  "calm": "落ち着いて",
  "laughing it off": "笑ってごまかして",
  "low": "低く",
  "voice breaks": "声をつまらせて",
  "whisper, crying": "泣きながら、ささやいて",
  "resolve": "決意をこめて",
  "breaking": "くずれそうな声で",
  "smiling through tears": "涙をこらえて、ほほえんで",
  "overjoyed": "とびあがるほどうれしそうに",
  "proud": "ほこらしげに",
  "light, then puzzled": "軽やかに、最後はふしぎそうに",
  "twirl": "くるりと回って見せるように、うきうきと",
  "earnest": "まっすぐに",
  "falters": "とちゅうで言葉につまって",
  "overwhelmed": "胸がいっぱいになって",
  "spirited": "元気いっぱいに",
  "too bright": "むりに明るくふるまって",
  "awe": "息をのんで",
  "crying": "泣きながら",
  "small smile": "小さくほほえんで",
  "out of breath": "息を切らして",
  "believing": "信じきった声で",
  "holding back tears": "涙をこらえて",
  "hollow, ancient": "うつろに、遠い昔を思うように",
  "afraid but firm": "こわいけれど、しっかりと",
  "grief under the anger": "怒りの奥に、悲しみをにじませて",
  "compassion": "相手を思いやって",
  "commanding": "威厳をもって",
  "dignity": "気高く",
  "spent": "力つきて",
  "infinitely gentle": "かぎりなくやさしく",
  "broken": "うちひしがれて",
  "smile": "ほほえんで",
  "polite, blank": "ていねいに、知らない人へ話すように",
  "curious": "興味ぶかそうに",
  "breath catches": "はっと息をのんで",
  "words come by themselves": "言葉がひとりでに出てくるように",
  "tears": "涙をうかべて",
  "soft wonder": "そっと、ふしぎそうに",
  "laughing, teary": "笑いながら、涙ぐんで",
  "the whole journey in one word": "長い旅のすべてを、一言にこめて",
  "stunned": "ぼうぜんとして",
  "counting, trembling": "ひとつずつ数えながら、ふるえる声で",
  "crying, laughing": "泣きながら笑って",
  "urgent": "あわてて、きんちょうした声で",
  "worried": "心配そうに",
};
// 島の人の表情 → 声の気持ち [日本語, 英語]
const FACE_NOTE = {
  "laugh": ["笑いながら", "laughing"],
  "smile": ["ほほえんで", "with a smile"],
  "joy": ["うれしそうに", "joyful"],
  "gentle": ["やさしく", "gentle"],
  "shy": ["はずかしそうに", "shy"],
  "tears": ["涙をこらえて", "holding back tears"],
  "surprised": ["おどろいて", "surprised"],
  "sad": ["しみじみと、さびしそうに", "wistful"],
  "cry": ["泣きながら", "crying"],
  "serious": ["真剣に", "serious"],
};
// 旅のあいだの、ミナのひとこと・影の王のひとことの気持ち
const BARK_NOTE = {
  "b_first": "playful",
  "b_town": "quiet",
  "b_tower1": "bright",
  "b_camp": "gentle",
  "b_camp2": "flustered",
  "b_forest": "wonder",
  "b_canyon": "delighted",
  "b_peaks": "light, then puzzled",
  "b_lake": "puzzled",
  "b_coast": "overjoyed",
  "b_dusk": "tender",
  "b_night": "soft",
  "b_dawn": "cheerful",
  "b_rain": "playful",
  "b_fight1": "urgent",
  "b_fight2": "compassion",
  "b_win1": "relief",
  "b_win2": "flustered",
  "b_win3": "happy",
  "b_low": "worried",
  "b_low2": "urgent",
  "b_perfect": "delighted",
  "b_dead": "on the edge of tears",
  "b_glide": "overjoyed",
  "b_glide2": "puzzled",
  "b_horse": "happy",
  "b_climb": "cheerful",
  "b_high": "wonder",
  "b_idle1": "playful",
  "b_idle2": "happy",
  "b_idle3": "shy",
  "b_idle4": "light, then puzzled",
  "b_idle5": "shy",
  "b_idle6": "soft",
  "b_idle7": "scared, smiling",
  "b_mem": "soft wonder",
  "b_mem2": "soft wonder",
  "b_chest": "delighted",
  "b_shrine": "delighted",
  "b_whale": "awe",
  "b_after1": "happy",
  "b_after2": "content",
  "b_after3": "laughing",
};
const KING_NOTE = {
  "near": "low",
  "p1": "commanding",
  "p2": "grief under the anger",
  "parry": "low",
  "down": "spent",
};

// Pre-emptive Japanese pronunciation polish so Gemini Live never misreads numbers/abbreviations/kanji
function polishJaSpeech(s) {
  return String(s)
    .replace(/かがみ湖/g, 'かがみこ')
    .replace(/風渡り/g, 'かぜわたり')
    .replace(/風衣/g, 'かざごろも')
    .replace(/風鯨/g, 'かぜくじら')
    .replace(/風見どり/g, 'かざみどり')
    .replace(/陽りんご/g, 'ひりんご')
    .replace(/歌碑/g, 'かひ')
    .replace(/巫女/g, 'みこ')
    .replace(/凪/g, 'なぎ')
    .replace(/槌/g, 'つち')
    .replace(/戦が/g, 'いくさが')
    .replace(/刃は/g, 'やいばは')
    .replace(/門の内/g, '門のうち')
    .replace(/その名だけ/g, 'その なだけ')
    .replace(/名は、アリア/g, 'なは、アリア')
    .replace(/あの者/g, 'あのもの')
    .replace(/四十七ふくろ/g, 'よんじゅうななふくろ')
    .replace(/四十八ふくろめ/g, 'よんじゅうはちふくろめ')
    .replace(/一年/g, 'いちねん')
    .replace(/四つの/g, 'よっつの')
    .replace(/島の風/g, 'しまの風')
    .replace(/炭/g, 'すみ')
    .replace(/1〜4キー/g, 'いちからよんキー')
    .replace(/レベル4〜6/g, 'レベルよんからろく')
    .replace(/レベル7〜10/g, 'レベルななからじゅう')
    .replace(/レベル10以上/g, 'レベルじゅういじょう')
    .replace(/1年前/g, 'いちねんまえ')
    .replace(/1年間/g, 'いちねんかん')
    .replace(/1年のあいだ/g, 'いちねんのあいだ')
    .replace(/1年も/g, 'いちねんも')
    .replace(/4つの/g, 'よっつの')
    .replace(/5つの/g, 'いつつの')
    .replace(/6つの/g, 'むっつの')
    .replace(/Tab \/ Y/g, 'タブやワイ')
    .replace(/HP/g, 'エイチピー')
    .replace(/MP/g, 'エムピー')
    .replace(/湖/g, 'みずうみ')
    .replace(/馬に乗/g, 'うまに乗')
    .replace(/大きな馬/g, '大きなうま')
    .replace(/鍛え/g, 'きたえ');
}

// 聞いて確かめて直した読み（行ごと）。文頭の「……」は、最初の音が消えることがあるので外す
const SPEECH_OVERRIDES = {
  // 声は「Listen to this!」を笑い声に変えて読んだ。そのほうが合うので、画面の文を声に合わせた（録音のときの指示は、このまま残す）
  'ww/en/v5_marco_after_0': 'Listen to this! Mina saw her tab in my ledger and went white. "I bought THIS much?"',
  'ww/ja/pro_3_2': 'くそっ、ここは俺がくいとめる！ みんなを連れて、みずうみの橋へ逃げろ！ 振り返るな！',
  'ww/ja/st_wake_2': 'ミナ、だよ。体は、まだお城の中。でもね、声だけ……風にのって、逃げてきちゃった。',
  'ww/ja/fire_0_0': 'ひ、って、ふしぎ。見てるだけで、おなかがすいてくるの。……すかないけど。',
  'ww/ja/fire_2_1': '忘れたんじゃないよ？ ただ、あなたの声で、聞きたいの。',
  'ww/ja/fire_2_2': 'うん、うん。そっか。いい日だったんだね。',
  'ww/ja/fire_3_2': 'なんて、ね。もう寝なさい、ネボスケさん。……すきな歌、うたってあげる。',
  'ww/ja/fire_4_2': '手、離さないで。朝まで。',
  'ww/ja/mem_forest_2': 'え？ わからない。気がついたら、知ってたの。',
  'ww/ja/mem_canyon_5': 'うん。これにする。落ちても、わたしの風が受けとめるの。',
  'ww/ja/v5_kuro_first_0': '生きて、いたか。……すまない。あの夜、俺は、足がすくんで動けなかった。',
  'ww/ja/v5_ren_first_0': 'うごくな。……よし、逃げた。いや、あんたじゃない。うしろの鹿だ。',
  'ww/ja/v5_ruka_first_0': 'いらっしゃい！ おや。その肩の、青い布。ふうん。そうかい、あんたがねえ。',
  'ww/ja/v5_yukime_mem_0': '見たのだな。あの日の、ふたりの話を。',
};

const hashOf = (voice, text, style) =>
  crypto.createHash('sha1').update(`${voice}\0${text}\0${style}`).digest('hex').slice(0, 10);

/** 声の演技：その人の基本の声に、その行の気持ちを足す */
const actingFor = (who, lang, note) => {
  const c = CAST[who] || CAST.towa; if (!note) return null;
  const [ja, en] = Array.isArray(note) ? note : [NOTE_JA[note], note];
  if (!ja) throw new Error(`NOTE_JA に無い気持ち: ${note}`);
  return lang === 'en' ? `${c.en} For this line: ${en}.` : `${c.ja}この行は、${ja}。`;
};

export async function buildWindwalkerManifest() {
  const { NPC_DEFS } = await import(path.join(ROOT, 'js/game/npcs.data.js'));
  const { PROLOGUE_ACTS } = await import(path.join(ROOT, 'js/game/prologue.data.js'));
  const { LINES, BARKS, KING_BARKS } = await import(path.join(ROOT, 'js/game/story.data.js'));

  const lines = [];
  const pushLine = (lang, voiceId, who, displayText, customSpeech = null, customStyle = null) => {
    const c = CAST[who] || CAST.towa;
    const style = customStyle || (lang === 'en' ? c.en : c.ja);
    const id = `ww/${lang}/${voiceId}`;
    const text = SPEECH_OVERRIDES[id] || customSpeech || (lang === 'ja' ? polishJaSpeech(displayText) : displayText);
    lines.push({ id, who, voice: c.voice, text, displayText, style, hash: hashOf(c.voice, text, style) });
  };

  // Dedicated 6-Space VR Opening Prologue voices (20 JA + 20 EN = 40 lines!)
  for (const act of PROLOGUE_ACTS) {
    for (const b of act.beats) {
      pushLine('ja', b.id, b.speaker, b.ja, b.jaSpeech || polishJaSpeech(b.ja), b.voiceNoteJa || null);
      pushLine('en', b.id, b.speaker, b.en, b.en, b.voiceNoteEn || null);
    }
  }

  // 記憶・塔・影の王・結末・焚き火の場面のせりふ
  for (const [set, rows] of Object.entries(LINES)) {
    rows.forEach(([who, ja, en, note], i) => { pushLine('ja', `${set}_${i}`, who, ja, null, actingFor(who, 'ja', note)); pushLine('en', `${set}_${i}`, who, en, null, actingFor(who, 'en', note)); });
  }
  // 旅のあいだの、ミナのひとこと
  const both = (id, who, ja, en, note) => { pushLine('ja', id, who, ja, null, actingFor(who, 'ja', note)); pushLine('en', id, who, en, null, actingFor(who, 'en', note)); };
  for (const b of BARKS) both(b.id, 'mina', b.ja, b.en, BARK_NOTE[b.id]);
  for (const [k, [ja, en]] of Object.entries(KING_BARKS)) both(`king_${k}`, 'shadow', ja, en, KING_NOTE[k]);

  // 島の人びと（say = [日本語, 英語, 表情, 姿勢, 話し手]）
  for (const [npcId, def] of Object.entries(NPC_DEFS)) {
    for (const entry of def.talks || []) (entry.say || []).forEach((l, i) => { const who = l[4] || npcId; both(`${entry.voicePrefix}_${i}`, who, l[0], l[1], FACE_NOTE[l[2]]); });
  }

  return { generated: new Date().toISOString(), count: lines.length, lines };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const m = await buildWindwalkerManifest();
  const out = process.argv[2];
  if (out) {
    fs.writeFileSync(out, JSON.stringify(m, null, 1) + '\n');
    console.log(`Wrote ${m.count} lines -> ${out}`);
  } else {
    console.log(`Total lines: ${m.count} (JA: ${m.lines.filter((l) => l.id.includes('/ja/')).length}, EN: ${m.lines.filter((l) => l.id.includes('/en/')).length})`);
  }
}
