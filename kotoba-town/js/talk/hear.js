// Comparing what a learner said with the model answers, without any server. The browser's speech recognition
// writes 「カンボジアから来ました」 for a model written 「カンボジアから きました。」, learners use their own name
// and country, drop particles and shorten long vowels — none of that should count as wrong.
// Pure functions (tests/unit.mjs runs them in Node).

/** Readings of the kanji that speech recognition writes for N5–N4 sentences. 「/」 = more than one reading. */
const READINGS = Object.fromEntries(`
私:わたし 僕:ぼく 俺:おれ 彼:かれ 彼女:かのじょ 誰:だれ 皆さん:みなさん 皆:みんな/みな 人:ひと/じん/にん 方:かた/ほう 友達:ともだち 友だち:ともだち 友:とも 達:たち
何:なに/なん 何時:なんじ 何人:なんにん/なにじん 何歳:なんさい 何階:なんがい/なんかい 何曜日:なんようび 何日:なんにち 何月:なんがつ 何回:なんかい 何番:なんばん 何枚:なんまい 何度:なんど 何語:なにご 何分:なんぷん 何件:なんけん
日本:にほん 日本語:にほんご 日本人:にほんじん 国:くに/こく 語:ご 英語:えいご 中国:ちゅうごく 韓国:かんこく 東京:とうきょう 大阪:おおさか 京都:きょうと 北海道:ほっかいどう 外国:がいこく 外国人:がいこくじん
学生:がくせい 学校:がっこう 大学:だいがく 大学生:だいがくせい 高校:こうこう 先生:せんせい 教室:きょうしつ 教師:きょうし 留学生:りゅうがくせい 勉強:べんきょう 宿題:しゅくだい 試験:しけん 辞書:じしょ 漢字:かんじ 本:ほん 新聞:しんぶん 雑誌:ざっし 手紙:てがみ 写真:しゃしん 映画:えいが 音楽:おんがく 歌:うた 絵:え 趣味:しゅみ 旅行:りょこう 練習:れんしゅう 質問:しつもん 意味:いみ 言葉:ことば 名前:なまえ お名前:おなまえ 名刺:めいし 電話:でんわ 番号:ばんごう 住所:じゅうしょ 時計:とけい 鉛筆:えんぴつ 鍵:かぎ 傘:かさ 靴:くつ 鞄:かばん 服:ふく 机:つくえ 椅子:いす 箱:はこ 紙:かみ 切手:きって 切符:きっぷ 荷物:にもつ 財布:さいふ お金:おかね 金:かね/きん 車:くるま 自転車:じてんしゃ 電車:でんしゃ 地下鉄:ちかてつ 新幹線:しんかんせん 飛行機:ひこうき 船:ふね 駅:えき 道:みち 町:まち 街:まち 店:みせ/てん お店:おみせ
会社:かいしゃ 会社員:かいしゃいん 社員:しゃいん 銀行:ぎんこう 銀行員:ぎんこういん 医者:いしゃ 研究者:けんきゅうしゃ 仕事:しごと 会議:かいぎ 会議室:かいぎしつ 部長:ぶちょう 課長:かちょう 店長:てんちょう 店員:てんいん 事務所:じむしょ 受付:うけつけ 出張:しゅっちょう 残業:ざんぎょう 病院:びょういん 薬:くすり 病気:びょうき 熱:ねつ 頭:あたま 喉:のど 足:あし 手:て 目:め 口:くち 耳:みみ 体:からだ 風邪:かぜ 大丈夫:だいじょうぶ 痛:いた 郵便局:ゆうびんきょく 図書館:としょかん 美術館:びじゅつかん 公園:こうえん 食堂:しょくどう 部屋:へや 家:いえ/うち 家族:かぞく お母さん:おかあさん お父さん:おとうさん お兄さん:おにいさん お姉さん:おねえさん 母:はは 父:ちち 兄:あに 姉:あね 弟:おとうと 妹:いもうと 兄弟:きょうだい 両親:りょうしん 子供:こども 子ども:こども 子:こ 妻:つま 夫:おっと 奥さん:おくさん 主人:しゅじん 男:おとこ 女:おんな 男の人:おとこのひと 女の人:おんなのひと 犬:いぬ 猫:ねこ 花:はな 桜:さくら 花見:はなみ 木:き 山:やま 川:かわ 海:うみ 空:そら 天気:てんき 雨:あめ 雪:ゆき 風:かぜ 春:はる 夏:なつ 秋:あき 冬:ふゆ 夏休み:なつやすみ 冬休み:ふゆやすみ 祭り:まつり 祭:まつ
今:いま 今日:きょう 明日:あした/あす 昨日:きのう 一昨日:おととい 明後日:あさって 今朝:けさ 今晩:こんばん 昨夜:ゆうべ 毎日:まいにち 毎朝:まいあさ 毎晩:まいばん 毎週:まいしゅう 今週:こんしゅう 来週:らいしゅう 先週:せんしゅう 週末:しゅうまつ 今月:こんげつ 来月:らいげつ 先月:せんげつ 今年:ことし 来年:らいねん 去年:きょねん 朝:あさ 昼:ひる 夜:よる 晩:ばん 夕方:ゆうがた 午前:ごぜん 午後:ごご 時間:じかん 時:じ/とき 分:ふん/ぷん/ぶん 半:はん 秒:びょう 年:ねん/とし 月:がつ/げつ/つき 週間:しゅうかん 週:しゅう 日:にち/ひ/か/び 曜日:ようび 月曜日:げつようび 火曜日:かようび 水曜日:すいようび 木曜日:もくようび 金曜日:きんようび 土曜日:どようび 日曜日:にちようび 月曜:げつよう 火曜:かよう 水曜:すいよう 木曜:もくよう 金曜:きんよう 土曜:どよう 日曜:にちよう 誕生日:たんじょうび 昼休み:ひるやすみ 休み:やすみ
円:えん 個:こ 枚:まい 本目:ほんめ 台:だい 回:かい 階:かい/がい 番:ばん 度:ど 歳:さい 才:さい 冊:さつ 杯:はい/ばい/ぱい 匹:ひき 件:けん 目:め 一つ:ひとつ 二つ:ふたつ 三つ:みっつ 四つ:よっつ 五つ:いつつ 六つ:むっつ 七つ:ななつ 八つ:やっつ 九つ:ここのつ 1つ:ひとつ 2つ:ふたつ 3つ:みっつ 4つ:よっつ 5つ:いつつ 6つ:むっつ 7つ:ななつ 8つ:やっつ 9つ:ここのつ 一人:ひとり 二人:ふたり 1人:ひとり 2人:ふたり 4人:よにん 一度:いちど 1度:いちど もう一度:もういちど 一回:いっかい 一番:いちばん 一緒:いっしょ 一日:いちにち/ついたち 一杯:いっぱい 十分:じゅうぶん/じゅっぷん 全部:ぜんぶ 全然:ぜんぜん 少し:すこし 少々:しょうしょう 二十歳:はたち 20歳:はたち/にじゅうさい
上:うえ 下:した 中:なか/ちゅう 外:そと 前:まえ 後:あと/うしろ/ご 後ろ:うしろ 右:みぎ 左:ひだり 隣:となり 近:ちか 近く:ちかく 間:あいだ/かん 横:よこ 北:きた 南:みなみ 東:ひがし 西:にし 所:ところ 所長:しょちょう 地図:ちず 出口:でぐち 入口:いりぐち 入り口:いりぐち 売り場:うりば 売場:うりば 階段:かいだん
行:い 来:き/く/こ 帰:かえ 食:た/しょく 飲:の 見:み 聞:き 聴:き 読:よ 書:か 話:はな/はなし 買:か 売:う 会:あ 待:ま 持:も 立:た 座:すわ 乗:の 降:お/ふ 入:はい/い 出:で/だ 起:お 寝:ね 働:はたら 休:やす 遊:あそ 泳:およ 作:つく 使:つか 教:おし 習:なら 覚:おぼ 忘:わす 知:し 分か:わか 分かり:わかり 思:おも 言:い 呼:よ 貸:か 借:か 返:かえ 送:おく 開:あ/ひら 閉:し 始:はじ 終:お 急:いそ 手伝:てつだ 洗:あら 着:き/つ 脱:ぬ 歩:ある 走:はし 登:のぼ 上が:あが 住:す 生まれ:うまれ 結婚:けっこん 困:こま 疲:つか 直:なお 治:なお 払:はら 吸:す 置:お 撮:と 取:と 切:き 曲が:まが 曲:ま/きょく 止:と 決:き 頑張:がんば 楽し:たのし 間に合:まにあ 気:き 付:つ 気持ち:きもち 元気:げんき 有名:ゆうめい 親切:しんせつ 便利:べんり 不便:ふべん 簡単:かんたん 大変:たいへん 大切:たいせつ 上手:じょうず 下手:へた 静:しず 賑:にぎ 綺麗:きれい 奇麗:きれい 暇:ひま 好:す 嫌:きら/いや 大好き:だいすき 欲:ほ 大き:おおき 小さ:ちいさ 高:たか 安:やす 新し:あたらし 古:ふる 長:なが 短:みじか 暑:あつ 熱い:あつい 寒:さむ 冷:つめ 温か:あたたか 暖か:あたたか 難し:むずかし 易し:やさし 優し:やさし 面白:おもしろ 美味し:おいし 忙し:いそがし 早:はや 速:はや 遅:おそ/おく 多:おお 少な:すくな 良:よ/い 悪:わる 若:わか 甘:あま 辛:から 明る:あかる 暗:くら 重:おも 軽:かる 赤:あか 青:あお 白:しろ 黒:くろ 色:いろ 同:おな 本当:ほんとう 多分:たぶん 時々:ときどき 少:すこ/すく 沢山:たくさん 色々:いろいろ 是非:ぜひ 勿論:もちろん 例え:たとえ 為:ため 事:こと 物:もの 様:よう/さま 際:さい 位:くらい 頃:ころ 程:ほど 次:つぎ 最初:さいしょ 最後:さいご 他:ほか 別々:べつべつ 別:べつ
御飯:ごはん ご飯:ごはん 朝ご飯:あさごはん 昼ご飯:ひるごはん 晩ご飯:ばんごはん 飯:はん 水:みず お茶:おちゃ 茶:ちゃ 紅茶:こうちゃ 牛乳:ぎゅうにゅう お酒:おさけ 酒:さけ 肉:にく 魚:さかな 野菜:やさい 果物:くだもの 卵:たまご お弁当:おべんとう 弁当:べんとう 寿司:すし 焼き鳥:やきとり 枝豆:えだまめ 料理:りょうり 食べ物:たべもの 飲み物:のみもの 味:あじ 買い物:かいもの 食事:しょくじ お土産:おみやげ 土産:みやげ 会計:かいけい 注文:ちゅうもん 予約:よやく 円玉:えんだま
宜し:よろし 願:ねが 致し:いたし 有難う:ありがとう 有り難う:ありがとう 御座い:ござい 失礼:しつれい 初めまして:はじめまして 初め:はじめ 申し:もうし 頂:いただ 下さ:くださ 済み:すみ 出来:でき 居:い 在:あ 無:な 要:い 違:ちが 結構:けっこう お願い:おねがい お大事:おだいじ 大事:だいじ 約束:やくそく 用事:ようじ 用:よう 連絡:れんらく 確認:かくにん 相談:そうだん 説明:せつめい 報告:ほうこく 問題:もんだい 原因:げんいん 画面:がめん 日付:ひづけ 作業:さぎょう 予定:よてい 本日:ほんじつ
`.trim().split(/\s+/).map((e) => { const [k, v] = e.split(':'); return [k, v.split('/')]; }));

const DIGIT = [['ぜろ', 'れい', 'まる'], ['いち'], ['に'], ['さん'], ['よん', 'し', 'よ'], ['ご'], ['ろく'], ['なな', 'しち'], ['はち'], ['きゅう', 'く']];
const KANJI_DIGIT = { 〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const FILLERS = /^(?:ええと|えーと|えっと|えとー?|うーんと?|んー+|あのー+|あのう|まあ|その一)+/;
const PARTICLE = /(から|まで|より|には|では|でも|[はがをにでともへのやか])$/;
/** Sample name and country in the scripts: the learner's own ones are just as right. */
const OWN_WORDS = /リン(?=です|と|さん|。|　| )|カンボジア/g;

const hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const isKanji = (c) => /[一-龥々〆]/.test(c);
const isKana = (c) => /[ぁ-ゖー]/.test(c);

/** 26 → [['にじゅう'], ['ろく']]: the reading in parts, the last digit with its variants (よん／し／よ). */
function numberReading(n) {
  if (!Number.isFinite(n) || n < 0 || n > 99999999) return [];
  if (n === 0) return [DIGIT[0]];
  const out = [];
  const small = (v, last) => {
    for (const [unit, name] of [[1000, 'せん'], [100, 'ひゃく'], [10, 'じゅう']]) {
      const d = Math.floor(v / unit); v %= unit;
      if (d) out.push([(d > 1 ? DIGIT[d][0] : '') + name]);
    }
    if (v) out.push(last ? DIGIT[v] : [DIGIT[v][0]]);
  };
  if (n >= 10000) { small(Math.floor(n / 10000), false); out.push(['まん']); n %= 10000; }
  small(n, true);
  return out;
}

function kanjiNumber(s) {
  if (/^[〇零一二三四五六七八九]{2,}$/.test(s)) return Number([...s].map((c) => KANJI_DIGIT[c]).join(''));
  let total = 0; let part = 0; let d = 0;
  for (const c of s) {
    if (c in KANJI_DIGIT) d = KANJI_DIGIT[c];
    else if (c === '万') { total += (part + d || 1) * 10000; part = 0; d = 0; } else { part += (d || 1) * { 十: 10, 百: 100, 千: 1000 }[c]; d = 0; }
  }
  return total + part + d;
}

/** Kanji → kana readings found in lines that carry both (「青木です」/「あおきです」): names, words of the scene. */
export function readingsFrom(pairs) {
  const out = {};
  for (const { ja, kana } of pairs) {
    if (!ja || !kana || /[～／〜]/.test(ja)) continue;
    const a = ja.normalize('NFKC').replace(/[^\p{L}\p{N}ー々]/gu, ''); const b = hira(kana.normalize('NFKC')).replace(/[^\p{L}\p{N}ー]/gu, '');
    const runs = a.match(/[一-龥々]+/g);
    if (!runs || runs.length > 6 || /\d/.test(a)) continue;
    const re = new RegExp(`^${hira(a).replace(/[一-龥々]+/g, '([ぁ-ゖー]+?)')}$`);
    b.match(re)?.slice(1).forEach((k, i) => { (out[runs[i]] ||= []).includes(k) || out[runs[i]].push(k); });
  }
  return out;
}

/**
 * Text → tokens { opts: [kana…], at, to } (at..to = where it stands in the text). Kanji that nobody can read here
 * become { any: 2 } (two unknown sounds), or stay as they are when the other side has the same kanji (`keep`).
 */
function tokens(text, dict, keep) {
  const src = String(text || '');
  const chars = [...src];
  const wide = chars.map((c) => { const n = hira(c.normalize('NFKC').toLowerCase()); return n.length === 1 ? n : n[0] || ''; });
  const flat = wide.join('');
  const out = [];
  for (let i = 0; i < chars.length;) {
    const c = wide[i];
    if (/[^\p{L}\p{N}ー々＿_]/u.test(c) || !c) { i++; continue; }
    if (c === '＿' || c === '_') { let j = i; while (/[＿_]/.test(wide[j] || '')) j++; out.push({ blank: true, at: i, to: j }); i = j; continue; }
    // the longest known word that starts here
    let hit = 0;
    if (isKanji(c) || /[\dおもご分友男女子]/.test(c)) for (let n = Math.min(6, chars.length - i); n > 0 && !hit; n--) if (dict[flat.slice(i, i + n)]) hit = n;
    if (hit) { out.push({ opts: dict[flat.slice(i, i + hit)], at: i, to: i + hit }); i += hit; continue; }
    const num = flat.slice(i).match(/^(\d[\d,]*|[〇零一二三四五六七八九十百千万]+)/)?.[1];
    if (num) {
      const n = /\d/.test(num) ? Number(num.replace(/,/g, '')) : kanjiNumber(num);
      for (const opts of numberReading(n)) out.push({ opts, at: i, to: i + num.length });
      i += num.length; continue;
    }
    if (isKanji(c)) out.push(keep.has(c) ? { opts: [c], at: i, to: i + 1 } : { any: 2, at: i, to: i + 1 });
    else out.push({ opts: [c], at: i, to: i + 1 });
    i++;
  }
  return out;
}

const VOWEL = {};
for (const [v, row] of Object.entries({ a: 'あかさたなはまやらわがざだばぱゃぁ', i: 'いきしちにひみりぎじぢびぴぃ', u: 'うくすつぬふむゆるぐずづぶぷゅぅゔ', e: 'えけせてねへめれげぜでべぺぇ', o: 'おこそとのほもよろをごぞどぼぽょぉ' })) for (const c of row) VOWEL[c] = v;
const PLAIN = Object.fromEntries([...'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゃゅょぁぃぅぇぉゔ'].map((c, i) => [c, 'かきくけこさしすせそたちつてとはひふへほはひふへほやゆよあいうえおう'[i]]));

/** One reading per token → sounds: long vowels and small っ dropped, each with the place it came from. */
function sounds(list, chosen) {
  const out = [];
  let prev = '';
  list.forEach((t, k) => {
    if (t.blank) { out.push({ blank: true, k }); prev = ''; return; }
    if (t.any) { for (let i = 0; i < t.any; i++) out.push({ any: true, k }); prev = ''; return; }
    for (const c of t.opts[chosen[k] || 0]) {
      if (c === 'っ' || c === 'ー') continue;
      const pv = VOWEL[prev];
      const long = (c === 'う' && (pv === 'o' || pv === 'u')) || (c === 'お' && pv === 'o') || (c === 'い' && (pv === 'e' || pv === 'i')) || (c === 'え' && pv === 'e') || (c === 'あ' && pv === 'a');
      if (long) continue;
      out.push({ c: { ぢ: 'じ', づ: 'ず', を: 'お' }[c] || c, k });
      prev = c;
    }
  });
  return out;
}

function swap(a, b) {
  if (a.any || b.any) return 0.35;
  if (a.c === b.c) return 0;
  const p = PLAIN[a.c] || a.c; const q = PLAIN[b.c] || b.c;
  if (p === q) return 0.3; // か／が, や／ゃ
  if ((a.c === 'は' && b.c === 'わ') || (a.c === 'わ' && b.c === 'は') || (a.c === 'へ' && b.c === 'え') || (a.c === 'え' && b.c === 'へ')) return 0.05;
  return 1;
}

/** Edit distance heard → model. Returns { cost, said } — said[j] = was model sound j heard; fills = heard sounds per blank. */
function align(H, M, soft) {
  const n = H.length; const m = M.length; const w = m + 1;
  const D = new Float32Array((n + 1) * w); const B = new Uint8Array((n + 1) * w); // 1 swap, 2 extra (heard only), 3 missing (model only)
  const miss = (j) => (M[j].blank ? 2.5 : M[j].any ? 0.15 : soft[j] ? 0.2 : 1);
  const extra = (i, j) => (j > 0 && M[j - 1].blank ? 0.03 : H[i].any ? 0.15 : 0.5);
  for (let j = 1; j <= m; j++) { D[j] = D[j - 1] + miss(j - 1); B[j] = 3; }
  for (let i = 1; i <= n; i++) {
    D[i * w] = D[(i - 1) * w] + extra(i - 1, 0); B[i * w] = 2;
    for (let j = 1; j <= m; j++) {
      const a = D[(i - 1) * w + j - 1] + (M[j - 1].blank ? 0.03 : swap(H[i - 1], M[j - 1]));
      const b = D[(i - 1) * w + j] + extra(i - 1, j);
      const c = D[i * w + j - 1] + miss(j - 1);
      const at = i * w + j;
      if (a <= b && a <= c) { D[at] = a; B[at] = 1; } else if (b <= c) { D[at] = b; B[at] = 2; } else { D[at] = c; B[at] = 3; }
    }
  }
  const said = new Array(m).fill(false); const fills = new Map();
  const fill = (i, j) => { if (!fills.has(j)) fills.set(j, []); fills.get(j).unshift(H[i].k); };
  for (let i = n, j = m; i > 0 || j > 0;) {
    const b = B[i * w + j];
    if (b === 1) { i--; j--; said[j] = M[j].blank || swap(H[i], M[j]) < 1; if (M[j].blank) fill(i, j); } else if (b === 2) { i--; if (j > 0 && M[j - 1].blank) fill(i, j - 1); } else j--;
  }
  return { cost: D[n * w + m], said, fills };
}

/**
 * How close `heard` is to `model` (0–1, 1 = said all of it), and the model sentence in the learner's own words:
 * parts [{ t, ok }] — ok false = this piece was not heard. 「＿＿」 in the model stands for anything.
 */
export function compareJa(heard, model, { readings = {} } = {}) {
  const dict = { ...READINGS, ...readings };
  const said = String(heard || '').normalize('NFC').trim(); const text = FILLERS.test(model) ? said : said.replace(FILLERS, '');
  const inBoth = new Set([...text].filter((c) => isKanji(c) && String(model).includes(c)));
  const HT = tokens(text, dict, inBoth); const MT = tokens(model, dict, inBoth);
  const hc = HT.map(() => 0); const mc = MT.map(() => 0);
  const mChars = [...String(model)];
  // a particle at the end of a word (「カンボジアから」, 「コーヒーを」) may be missing
  const soft = new Set();
  for (const m of String(model).matchAll(/[^\s。、？！?!「」]+/g)) { const p = m[0].match(PARTICLE)?.[0] || ''; if (p.length < m[0].length) for (let i = 0; i < p.length; i++) soft.add([...String(model).slice(0, m.index + m[0].length)].length - 1 - i); }
  const wordEnd = (k) => soft.has(MT[k].at);
  const run = () => { const H = sounds(HT, hc); const M = sounds(MT, mc); return { H, M, ...align(H, M, M.map((s) => wordEnd(s.k))) }; };
  let best = run();
  // words with more than one reading (人 = ひと・じん・にん): keep the one that fits best
  if (best.cost > 0.3) for (const [list, chosen] of [[HT, hc], [MT, mc]]) {
    list.forEach((t, k) => {
      for (let o = 1; o < (t.opts?.length || 0); o++) { const was = chosen[k]; chosen[k] = o; const r = run(); if (r.cost < best.cost - 1e-6) best = r; else chosen[k] = was; }
    });
  }
  const weight = best.M.reduce((s, x, j) => s + (x.blank ? 1 : x.any ? 0.5 : wordEnd(x.k) ? 0.6 : 1), 0) || 1;
  const sim = best.H.length ? Math.max(0, 1 - best.cost / Math.max(weight, best.H.length * 0.5)) : 0;
  // back to the written model, word by word: a word counts as said when half of its sounds were heard
  const word = []; let w = 0;
  MT.forEach((t, k) => { if (k && (t.at < MT[k - 1].to ? false : t.blank || MT[k - 1].blank || wordEnd(k) || wordEnd(k - 1) || t.at > MT[k - 1].to)) w++; word.push(w); });
  const heardOf = new Map();
  best.M.forEach((x, j) => { const c = heardOf.get(word[x.k]) || [0, 0]; c[1]++; if (best.said[j]) c[0]++; heardOf.set(word[x.k], c); });
  const fillAt = new Map([...best.fills].map(([j, ks]) => [best.M[j].k, ks]));
  const raw = [...text]; const parts = []; const own = []; const used = new Set(best.H.map((x) => x.k));
  const add = (t, good) => { if (!t) return; const last = parts.at(-1); if (last && last.ok === good) last.t += t; else parts.push({ t, ok: good }); };
  let pos = 0;
  MT.forEach((t, k) => {
    if (t.at < pos) return; // a number: several tokens, one place
    const [got, all] = heardOf.get(word[k]) || [0, 0];
    const good = !all || got / all >= 0.5;
    if (t.at > pos) add(mChars.slice(pos, t.at).join(''), parts.at(-1)?.ok ?? good);
    if (t.blank) { const ks = fillAt.get(k); let mine = ''; if (ks) { let z = ks.at(-1); while (z + 1 < HT.length && !used.has(z + 1)) z++; mine = raw.slice(HT[ks[0]].at, HT[z].to).join('').trim(); own.push(mine); } add(mine || '＿＿', !!ks); } else add(mChars.slice(t.at, t.to).join(''), good);
    pos = t.to;
  });
  add(mChars.slice(pos).join(''), parts.at(-1)?.ok ?? true);
  return { sim, parts, own };
}

const tight = (s) => hira(String(s || '').normalize('NFKC')).replace(/[^\p{L}\p{N}ー＿_]/gu, '').replace(/_/g, '＿');
const sentences = (s) => String(s || '').match(/[^。？！?!]+[。？！?!]*\s*/g) || [];

/** 「いいえ、アメリカじんじゃ ありません。カンボジアじんです。」 → its pieces; a learner may leave some of them out. */
const pieces = (s) => sentences(s).flatMap((x) => { const m = x.match(/^((?:はい|ええ|いいえ|うん|すみません)、\s*)(.+)$/su); return m ? [m[1], m[2]] : [x]; });
const size = (s) => tight(s).replace(/＿+/g, '＿').length;
const NOT = /(ません(でした)?|ない(です)?|なかった(です)?)$/;
const ASKS = /(です|ます|ません|でした|ました|ましょう)か$/;
const YES = /^(はい|ええ|うん)/; const NO = /^(いいえ|いえ|ううん)/;

/** The learner's own word(s) in a blank: 「きょうは いい てんき」 or 「はい、がくせいです」 is not a name or a thing. */
const strange = (own) => own.reduce((s, w) => { const t = tight(w); return s + (/.は./.test(t) && !/^(わたし|私|ぼく|僕|お?なまえ|お?名前)は/.test(t) ? 0.25 : 0) + (/です|ます|ました|ません|ましょう|ください|^(はい|ええ|いいえ)/.test(t) ? 0.3 : 0) + Math.max(0, t.length - 9) * 0.05; }, 0);

/** compareJa, but whole pieces may be missing: they cost half, more when the learner's own part is in them. */
export function compareAnswer(heard, model, o = {}) {
  const list = pieces(model); const n = list.length; const all = size(model) || 1;
  const h = tight(heard); let against = (YES.test(h) && NO.test(tight(model))) || (NO.test(h) && YES.test(tight(model))) ? 0.45 : 0;
  // 「いきます」 for 「いきません」 says the opposite
  const no = tight(list.at(-1)).match(NOT); const hno = h.match(NOT);
  if ((no && !hno) || (hno && !/ません|ない|なかった/.test(tight(model)))) against += 0.2;
  if (ASKS.test(h) && !/か$/.test(tight(model))) against += 0.2;
  let best = null;
  for (let mask = (1 << n) - 1; mask > 0; mask--) {
    const out = list.filter((_, i) => !(mask >> i & 1));
    if (n > 3 && out.length > 2) continue;
    const cost = against + out.reduce((s, x) => s + (0.5 * size(x)) / all + (/＿/.test(x) ? 0.25 : 0), 0);
    if (best && 1 - cost <= best.sim) continue;
    const r = compareJa(heard, list.filter((_, i) => mask >> i & 1).join(''), o);
    const sim = r.sim - cost - strange(r.own);
    if (!best || sim > best.sim) best = { ...r, sim: Math.max(0, sim), mask };
  }
  if (best.mask !== (1 << n) - 1) {
    // show the sentence in full again, with what was left out marked
    const kept = [...best.parts.flatMap((p) => [...p.t].map((c) => [c, p.ok]))]; const parts = [];
    const add = (t, ok) => { const last = parts.at(-1); if (last && last.ok === ok) last.t += t; else parts.push({ t, ok }); };
    list.forEach((x, i) => {
      if (!(best.mask >> i & 1)) { add(x, false); return; }
      // blanks were filled in, so go by the end of the piece (its last mark), not by its length
      const later = list.slice(i + 1).some((_, k) => best.mask >> (i + 1 + k) & 1); const end = [...x.trim()].at(-1);
      let k = later ? kept.findIndex(([c]) => c === end) + 1 || kept.length : kept.length;
      while (later && k < kept.length && /\s/.test(kept[k][0])) k++;
      for (const [c, ok] of kept.splice(0, k)) add(c, ok);
    });
    best.parts = parts;
  }
  best.ja = best.parts.map((p) => p.t).join('').trim();
  best.missed = best.parts.some((p) => !p.ok && /[\p{L}\p{N}]/u.test(p.t));
  return best;
}

/** An example answer with the learner's own part opened up, from the hint 「＿＿です。＿＿から きました。」 */
export function openAnswer(example, hintJa = '') {
  const hints = String(hintJa).split(/[／。？！?!（）()\n]/).filter((h) => /[＿_]/.test(h)).map((h) => tight(h));
  return pieces(example).map((s) => {
    const t = tight(s);
    if (tight(hintJa).includes(t)) return s; // the hint says this part word for word
    for (const h of hints) {
      const re = new RegExp(`^${h.split(/＿+/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '')).join('(.{1,24}?)')}$`, 'u');
      const m = t.match(re);
      if (!m || h.replace(/＿/g, '').length < 2) continue;
      // put the blanks back into the written sentence (it has spaces and katakana)
      let out = s; let ok = true; let from = 0;
      for (const g of m.slice(1)) {
        const chars = [...out]; let hit = null;
        for (let i = from; i < chars.length && !hit; i++) for (let j = i + 1; j <= chars.length; j++) { const k = tight(chars.slice(i, j).join('')); if (k === g && !/\s/.test(chars[i])) { hit = [i, j]; break; } if (k.length > g.length) break; }
        if (!hit) { ok = false; break; }
        out = chars.slice(0, hit[0]).join('') + '＿＿' + chars.slice(hit[1]).join(''); from = hit[0] + 2;
      }
      if (ok) return out;
    }
    return s.replace(OWN_WORDS, '＿＿');
  }).join('');
}

/** From here on it counts as this answer; below, the learner is asked to try again. */
const ACCEPT = 0.56;
const AGAIN = /もう(いちど|一度|いっかい|一回|1度|1回)|もっかい|ゆっくり(おねがい|お願い|いって|言って)/;
const DONT_KNOW = /^(すみません)?(ちょっと)?(わかりません|分かりません|わからない|分からない|わかんない)/;

/**
 * Judge spoken text (the recogniser's best guesses) against a turn's answers.
 * → { kind: 'answer' | 'misfit' | 'repeat' | 'dont_know' | 'english' | 'unsure' | 'nothing', branch, score 0–3, heard, sim, parts, ja, missed }
 */
export function judgeSpoken(guesses, listen, { misfit = null, readings = {} } = {}) {
  const list = (Array.isArray(guesses) ? guesses : [guesses]).map((s) => String(s || '').trim()).filter(Boolean);
  if (!list.length) return { kind: 'nothing', heard: '', score: 0 };
  const first = list[0]; const flat = first.replace(/[\s。、？！]/g, '');
  const models = [];
  listen.branches.forEach((b, i) => {
    for (const ex of new Set([b.exampleJa, ...(i === 0 ? listen.modelAnswers || [] : [])])) if (ex) models.push({ branch: b.id, ex, open: openAnswer(ex, listen.hintJa), main: ex === b.exampleJa });
  });
  let best = { sim: -1 };
  const rate = (heard, m, text, late = 0) => {
    const r = compareAnswer(heard, text, { readings });
    // equal fits: the plain example wins over one with a blank, the branch's own example over a longer model
    const rank = r.sim - (text === m.ex ? 0 : 0.02) - (m.main ? 0 : 0.01) - late * 0.06; // the recogniser's first guess counts most
    if (rank > (best.rank ?? -9)) best = { ...r, rank, heard, branch: m.branch, ex: m.ex };
  };
  list.slice(0, 3).forEach((heard, late) => { if (best.sim >= 0.86) return; for (const m of models) { rate(heard, m, m.ex, late); if (m.open !== m.ex) rate(heard, m, m.open, late); } });
  if (best.sim < 0.8) {
    if (AGAIN.test(flat)) return { kind: 'repeat', heard: first, score: 0 };
    if (DONT_KNOW.test(flat)) return { kind: 'dont_know', heard: first, score: 0 };
    if (/^[\x20-\x7f]+$/.test(first) && /[a-z]{2}/i.test(first)) return { kind: 'english', heard: first, score: 0 };
  }
  if (misfit) { const s = Math.max(...list.map((h) => compareJa(h, misfit.ja, { readings }).sim)); if (s > 0.6 && s > best.sim) return { kind: 'misfit', heard: first, score: 0, sim: s }; }
  // a short yes or no answers a yes/no question, even without the rest of the sentence
  {
    const h = tight(first);
    const yes = /^(はい|ええ|うん)(そう(です)?(よ|ね)?)?$/.test(h); const no = /^(いいえ|いえ|ううん)(そうじゃありません|ちがいます|違います)?$/.test(h);
    const b = (yes && listen.branches.find((x) => /^(はい|ええ|うん)/.test(tight(x.exampleJa)))) || (no && listen.branches.find((x) => /^(いいえ|いえ|ううん)/.test(tight(x.exampleJa))));
    if (b && !(best.sim >= 0.86)) { const r = compareAnswer(first, pieces(b.exampleJa)[0], { readings }); const rest = pieces(b.exampleJa).slice(1).join(''); return { kind: 'answer', branch: b.id, score: h.length > 4 ? 2 : 1, heard: first, sim: 0.5, short: true, parts: [...r.parts.map((p) => ({ ...p, ok: true })), { t: rest, ok: false }], ja: b.exampleJa, missed: true }; }
  }
  const kind = best.sim >= ACCEPT ? 'answer' : 'unsure';
  const score = kind === 'answer' ? (best.sim >= 0.86 ? 3 : best.sim >= 0.62 ? 2 : 1) : 0;
  // far off: show the plain example, not one mixed with stray words
  const show = score >= 2 && !/＿/.test(best.ja) ? best : compareAnswer(best.heard, best.ex, { readings });
  return { kind, branch: best.branch, score, heard: best.heard, sim: best.sim, parts: show.parts, ja: show.ja, missed: show.missed };
}

/** Recognised text for a learner who reads kana: the kanji we know, in kana. */
export function readableKana(text, readings = {}) {
  const dict = { ...READINGS, ...readings }; const chars = [...String(text || '')];
  let out = '';
  for (let i = 0; i < chars.length;) {
    let n = 0;
    if (isKanji(chars[i]) || /[お友子分]/.test(chars[i])) for (let k = Math.min(6, chars.length - i); k > 0 && !n; k--) { const w = chars.slice(i, i + k).join(''); if (dict[w] && /[一-龥々]/.test(w)) n = k; }
    if (!n) { out += chars[i++]; continue; }
    const opts = dict[chars.slice(i, i + n).join('')];
    // 来ました → き, 来る → く; otherwise the first reading, unless it is a guess between several
    const next = chars[i + n] || '';
    const pick = chars[i] === '来' && n === 1 ? (/[るれ]/.test(next) ? 'く' : /[なら]/.test(next) ? 'こ' : 'き') : opts.length === 1 || isKana(next) ? opts[0] : null;
    out += pick ?? chars.slice(i, i + n).join('');
    i += n;
  }
  return out;
}
