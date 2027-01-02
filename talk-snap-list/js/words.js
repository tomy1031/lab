// Reading her words without Gemini. Used for two things:
//   nameAsSaid()  holds Gemini to the words she really said when it writes a name
//   readTalk()    writes the thing down when Gemini heard her but did not use a tool
// All of it works on the written-down speech only, in English and Japanese.

const CJK = '[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー々]';
const GAPS = new RegExp(`(?<=${CJK}|[、。「」])\\s+(?=${CJK}|[、。「」0-9０-９])|(?<=[0-9０-９])\\s+(?=${CJK})`, 'gu');
/** Speech comes in pieces; Japanese sometimes with a space between all words. */
export const tidy = (s) => String(s || '').replace(/['‘’]/g, '’').replace(GAPS, '').replace(/\s+/g, ' ').trim();

const plain = (s) => s.replace(/’/g, "'"); // inside this file all apostrophes are ’ ; what goes on the list has '

const SKIP = /[\s\p{P}\p{S}]/u;
/** Letters only, in lower case, and where each one stood in the text. */
function flatMap(text) {
  let s = '', i = 0; const at = [];
  for (const ch of String(text || '')) {
    for (const c of ch.normalize('NFKC').toLowerCase()) if (!SKIP.test(c)) { s += c; for (let k = 0; k < c.length; k++) at.push([i, i + ch.length]); }
    i += ch.length;
  }
  return { s, at };
}
export const flat = (text) => flatMap(text).s;

// ---- numbers ----

const SMALL = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const N_EN = `\\d{1,5}|(?:${Object.keys(TENS).join('|')})(?:[ -](?:${SMALL.slice(0, 9).join('|')}))?|${[...SMALL].reverse().join('|')}|half a dozen|(?:a )?dozen|a (?:pair|couple)`;
const JA = { ひとつ: 1, ふたつ: 2, みっつ: 3, よっつ: 4, いつつ: 5, むっつ: 6, ななつ: 7, やっつ: 8, ここのつ: 9, とお: 10 };
const KAN = '一二三四五六七八九';
const N_JA = `[0-9０-９]{1,5}|[${KAN}十百]+(?=つ|個|コ|こ|枚|本|匹|冊|台|着|足|袋|箱|セット|点|人|組|束|缶|杯|パック|$)|${Object.keys(JA).join('|')}`;
const UNIT = '(?:つ|個|コ|ケ|こ|枚|まい|本|ほん|ぼん|ぽん|匹|ひき|びき|ぴき|冊|さつ|台|だい|着|足|袋|箱|セット|点|人|組|束|缶|杯|パック)';

export function number(word) {
  const w = String(word).normalize('NFKC').toLowerCase().trim();
  if (/^\d+$/.test(w)) return Number(w);
  if (w in JA) return JA[w];
  if (/^half a dozen$/.test(w)) return 6;
  if (/dozen$/.test(w)) return 12;
  if (/^a (pair|couple)$/.test(w)) return 2;
  const [t, o] = w.split(/[ -]/);
  if (TENS[t]) return TENS[t] + (o ? SMALL.indexOf(o) + 1 : 0);
  if (SMALL.includes(w)) return SMALL.indexOf(w) + 1;
  const m = w.match(/^([一二三四五六七八九])?(百)?([一二三四五六七八九])?(十)?([一二三四五六七八九])?$/);
  if (!m) return 0;
  const d = (c) => (c ? KAN.indexOf(c) + 1 : 0);
  if (m[2]) return (d(m[1]) || 1) * 100 + (m[4] ? (d(m[3]) || 1) * 10 + d(m[5]) : d(m[3]));
  if (m[4]) return (d(m[1] || m[3]) || 1) * 10 + d(m[5]);
  return d(m[1]);
}

// ---- English ----

const re = (s, f = 'iu') => new RegExp(s, f);
const EN = {
  // what people say before they come to the thing itself
  lead: re(`^(?:um+|uh+|er+|hmm+|okay|ok|so|well|all ?right|right|now|and|then|also|plus|first|(?:hey|hi|hello) mimi|hey|mimi|let’s see|yeah|yes|oh|ah|like|(?:the )?(?:next|last)(?: one)?(?:’s| is)?|here(?:’s| is| are| we have| i have)|there(?:’s| is| are)|(?:this|that|it|these|those)(?: one| ones)?(?:’s|’re| here is| is| are| was)|(?:this|that|these|those)(?: one| ones)?(?: here)?|(?:i|we)(?:’ve| have)(?: got| here)?|(?:i|we) got|a|an|the|some|my|our|another)(?=[\\s,.!]|$)[\\s,.!]*`),
  title: re(`\\b(?:(?:name|title)(?: (?:of|for) (?:this|it|that)(?: one)?)?(?:’s| is| should be|:)|called|call (?:it|that|this(?: one)?)|named)\\s+["“]?(.+?)["”]?(?=\\s*(?:[,.;!?\\n]|$| and (?:it|there|they)\\b| it’s\\b| it is\\b| it has\\b| there’s\\b| there (?:is|are)\\b))`),
  ofThem: re(`(?:\\b(?:and|there(?:’s| is| are)|(?:i|we)(?:’ve| have)(?: got)?|got|about|like)\\s+)*\\b(${N_EN}) of (?:them|these|those|it)\\b(?: here| in total)?`),
  onlyNumber: re(`^(?:(?:and|there(?:’s| is| are)|(?:i|we)(?:’ve| have)(?: got)?|got|it’s|that’s|they’re|quantity(?: is)?|total(?: of)?|times|x|about|only|just|like|all|maybe)\\s+)*(${N_EN})(?:\\s+(?:pieces?|pcs|items?|units?|in total|total|altogether|left|here|in stock|please|of (?:them|these|those|it)))*$`),
  lastNumber: re(`^(.*\\p{L}{2,})(?<!\\b(?:size|number|no|for|level|of|chapter|part|version|age|aged|and|there’s|got|have))\\s+(${N_EN})$`),
  leadNumber: re(`^(${N_EN})(?: of)?(?: the| these| those)?\\s+(?=\\p{L})`),
  fix: re(`^(?:(?:no|wait|actually|sorry|oh|oops|i mean|i meant|make (?:it|that)|change (?:it|that) to|not that|it’s|that’s|there(?:’s| are)|there’s|should be)[\\s,.]+)+(${N_EN})(?:\\s+\\p{L}+|\\s+of (?:them|these|those))?$`),
  more: re('^(?:(?:oh|and|also|plus|um|uh|so)[\\s,]+)*(?=(?:it|it’s|it’ll|they|they’re)\\b)(?!(?:it’s|it is|they’re|they are)\\s+(?:a|an|the|my|some|called)\\b)'),
  next: /(?<=[.!?;])\s+(?=(?:(?:okay|ok|so|and|then|now|next)[\s,]+)*(?:(?:and|then|next|plus)[\s,]+(?:a|an|the|some|another)\b|this is\b|this one\b|these are\b|next\b|here’s\b|another\b))/iu,
  cut: /\s*[,.;!?\n]+\s*|\s+(?=(?:it’s|it is|it has|it was|it comes|it also|they’re|they are|they have|which|that’s|that is|that has|with|made of|made from|comes in|and it|and they|and there|for\s)\b)/iu,
  trim: re('^(?:(?:and|but|so|um|uh|like|it’s|it is|they’re|they are|that’s|which is)\\s+)+'),
  chat: re('^(?:|(?:what|where|when|who|why|how|can|could|would|will|do|does|did|are|is|am|should|may|have) .*|thank(?:s| you).*|(?:hold|hang) (?:on|up).*|give me .*|wait.*|(?:one|just a|just one) (?:sec|second|moment|minute).*|let me .*|never ?mind.*|stop.*|(?:that’s|that is) (?:it|all|right|good|great|correct|everything|fine|cute|nice).*|(?:i’m|i am|we’re) .*|test(?:ing)?\\b.*|yes|yeah|yep|no|nope|oops|sorry.*|good|great|nice|perfect|cool|wow|done|next|bye.*|good (?:morning|night|job|evening).*|i (?:don’t|do not|can’t|think|guess|need|want|will|love|like|just|was|know|see)\\b.*|you .*|(?:hi|hey|hello)(?: there| mimi| hello)*|don’t.*|there you go.*|come on.*|look at .*|excuse me.*|be right back.*|it|this|that|one|it works.*)$'),
};

const clean = (s, lead) => { let was; do { was = s; s = s.replace(lead, ''); } while (s !== was && s); return s.trim(); };
const bare = (s) => s.replace(/^[\s\p{P}]+|[\s,.;:!?、。]+$/gu, '');

function oneEn(part) {
  let text = part, qty = 0, name = '', rest;
  const take = (n) => { if (!qty) qty = number(n) || 0; };
  const t = text.match(EN.title);
  text = text.replace(EN.ofThem, (_, n) => { take(n); return ','; });
  if (t) { name = t[1]; rest = [text.slice(0, text.indexOf(t[0])), text.slice(text.indexOf(t[0]) + t[0].length)].map((s) => clean(s, EN.lead)).join(', '); } else rest = text;
  const bits = rest.split(EN.cut).map((s) => s?.trim()).filter(Boolean);
  const features = [];
  // "… with stars, five" said without a pause: the last word is the number
  const end = bits[bits.length - 1] || '', tail = !qty && !EN.onlyNumber.test(end) && end.match(EN.lastNumber);
  if (tail) { take(tail[2]); bits[bits.length - 1] = tail[1]; }
  for (let b of bits) {
    const only = b.match(EN.onlyNumber);
    if (only) { take(only[1]); continue; }
    if (!name) {
      if (/^(?:no|nope|yes|yeah|yep|wait|sorry|oops|actually)$/iu.test(b)) continue;
      let was;
      do { was = b; const m = b.match(EN.leadNumber); if (m && number(m[1]) > 1) { take(m[1]); b = b.slice(m[0].length); } b = b.replace(EN.lead, ''); } while (b !== was && b);
      if (!b) continue;
      const is = b.match(/^(\S+(?:\s+\S+){0,5}?)\s+(?:is|are|has|have)\s+(.+)$/iu);
      if (is) { name = is[1]; features.push(is[2]); } else name = b;
      continue;
    }
    b = bare(b.replace(EN.trim, ''));
    if (b && !/^(?:and|so|okay|ok|um|uh|yeah|yes)$/iu.test(b)) features.push(b);
  }
  name = bare(name);
  return name ? { name, features, qty: qty || 1 } : qty ? { name: '', features, qty } : null;
}

// ---- Japanese ----

const HK = '[\\p{Script=Han}\\p{Script=Katakana}ー]';
const JP = {
  lead: re(`^(?:えーっと|えっとね?|ええっと|ええと|えーと|えと|あのー|あのう|うーんと?|んーと?|次は|つぎは|これは|これが|これね|こちらは|こちらが|こっちは|これ、|ほら、?|ミミ(?:ちゃん)?、|(?:で|はい|あと|まず|次|つぎ|それと|それから|じゃあ?|では|あ|ああ|あの|その|えー?|うん|これ)(?=[、,\\s])|(?:あと|それと|それから)(?=${HK}))[、,\\s]*`),
  title: [
    re('(?:名前|商品名|タイトル|題名)(?:は|が|:|：)[、\\s]*[「『]?(.+?)[」』]?(?=(?:です|だよ|といいます|って(?:言|い)います|にして|で、|[、。,.!！?？\\n]|$))'),
    re('[「『](.+?)[」』]'),
    re('(?:^|[、。])([^、。]+?)(?:って(?:呼んで|いう名前|書いて|入れて)|という名前)'),
  ],
  onlyNumber: re(`^(?:これが|これは|全部で|ぜんぶで|数は|数量は|個数は|合計で?|それが|で)*(${N_JA})${UNIT}?(?:くらい|ぐらい|ほど|ずつ)?(?:あります|ありました|あるよ|ある|です|だよ|だね|ね|よ|ください|入って(?:ます|います|る|いる)|かな)*$`),
  endNumber: re(`(?:が|を)?(${N_JA})${UNIT}(?:くらい|ぐらい)?(?:あります|あるよ|ある|です|だよ|だね|ね|よ)*$`),
  fix: re(`^(?:(?:あ|いや|えっと|ごめん|ごめんなさい|ちがう|違う|ちがった|違った|じゃなくて|やっぱり|やっぱ|まちがえた|間違えた|そうじゃなくて)[、。,\\s]*)+(?:[^、。]{1,12}は)?(${N_JA})${UNIT}?(?:です|だよ|だった|でした|ね|よ)*$`),
  next: re(`(?<=[。.!！?？])\\s*(?=(?:あと|それと|それから|次|つぎ|これは|こちらは|こっちは))`),
  cut: /[、。,.!！?？\n\s]+/u,
  end: re(`(?:という(?:名前|商品|もの)?(?:です|だよ)?|っていう(?:の|やつ|もの)?(?:です|だよ)?|って(?:言|い)います|といいます|です(?:ね|よ)?|でーす|だよ|だね|なんだけど|なんですけど|があって|があります|がある|(?<=${HK})(?:が|は|で))$`),
  chat: re('^(?:|はい|うん|ううん|いいえ|いや|ありがと.*|ごめん.*|すみません.*|こんにちは.*|こんばんは.*|おはよう.*|もしもし.*|ちょっと(?:待|まっ).*|待って.*|まって.*|え+|あれ.?|よし|オッケー|ok|おーけー|終わり.*|おわり.*|おしまい.*|以上.*|次|つぎ|聞こえ.*|きこえ.*|テスト.*|(?:これ)?(?:何|なん|なに).*|どこ.*|どう.*|なに.*|何.*|いい(?:ね|よ|感じ).*|すごい.*|かわいい(?:ね|よ)?|よろしく.*|ミミ(?:ちゃん)?|.*(?:か|の|かな|っけ)[?？]|.*[?？])$'),
};

function oneJa(part) {
  let qty = 0, name = '', rest = part;
  const take = (n) => { if (!qty) qty = number(n) || 0; };
  for (const r of JP.title) { const t = part.match(r); if (t) { name = t[1]; const i = part.indexOf(t[0]); rest = `${part.slice(0, i)}、${part.slice(i + t[0].length)}`; break; } }
  const features = [], titled = !!name;
  for (let b of rest.split(JP.cut).filter(Boolean)) {
    const only = b.match(JP.onlyNumber);
    if (only) { take(only[1]); continue; }
    if (!name) {
      b = clean(b, JP.lead);
      const n = b.match(JP.endNumber);
      if (n && n.index > 0) { take(n[1]); b = b.slice(0, n.index); }
      b = bare(b.replace(JP.end, ''));
      if (b && !JP.chat.test(b)) name = b;
      continue;
    }
    if (titled) b = clean(b, JP.lead).replace(/^(?:です|だよ|で|って|と|にして|ね|よ)+$/u, '');
    b = bare(b);
    if (b && !/^(?:です|だよ|ね|よ|えっと|あと|で|はい|うん)$/u.test(b)) features.push(b);
  }
  name = bare(name);
  return name ? { name, features, qty: qty || 1 } : qty ? { name: '', features, qty } : null;
}

// ---- both ----

const isChat = (text, lang) => {
  const s = lang === 'ja' ? bare(clean(text, JP.lead)) + (/[?？]\s*$/.test(text) ? '?' : '') : bare(clean(text, /^(?:um+|uh+|okay|ok|so|well|oh|hey|mimi|and|now|no|nope|yes|yeah)(?=[\s,.!]|$)[\s,.!]*/iu));
  if (lang === 'ja') return JP.chat.test(s);
  return /\?\s*$/.test(text) || EN.chat.test(s) || !clean(s, EN.lead).replace(/[\s\p{P}]/gu, '');
};

/** → { kind: 'chat' } · { kind: 'qty', qty } · { kind: 'more', features } · { kind: 'items', items: [{ name, features, qty, text }] } */
export function readTalk(raw, lang = 'en') {
  const text = tidy(raw), W = lang === 'ja' ? JP : EN, one = lang === 'ja' ? oneJa : oneEn;
  const end = text.replace(/[\s.,!。、！]+$/u, '');
  const fix = end.match(W.fix);
  if (fix) return { kind: 'qty', qty: number(fix[1]) };
  const only = clean(end, W.lead).match(W.onlyNumber) || end.match(W.onlyNumber);
  if (only) return { kind: 'qty', qty: number(only[1]) };
  if (lang !== 'ja' && EN.more.test(end) && !EN.title.test(end)) return { kind: 'more', features: [plain(end.replace(EN.more, ''))] };
  const titled = lang === 'ja' ? JP.title.some((r) => r.test(text)) : EN.title.test(text);
  if (!titled && isChat(text, lang)) return { kind: 'chat' };
  const items = [];
  for (const part of text.split(W.next)) {
    const p = part && one(part);
    if (!p) continue;
    if (!p.name) { if (items.length) { const last = items[items.length - 1]; if (last.qty === 1) last.qty = p.qty; last.features.push(...p.features); } continue; }
    if (items.length && !titled && isChat(part, lang)) continue;
    items.push({ name: plain(p.name.slice(0, 80)), features: p.features.map(plain), qty: p.qty, text: part.trim() });
  }
  return items.length ? { kind: 'items', items } : { kind: 'chat' };
}

/** How close the nearest stretch of the text comes to these letters: 1 = it is in there. */
export function closeness(name, text) {
  const n = flat(name), t = flat(text);
  if (!n || !t) return 0;
  if (t.includes(n)) return 1;
  let row = new Array(t.length + 1).fill(0);
  for (let i = 1; i <= n.length; i++) {
    const next = [i];
    for (let j = 1; j <= t.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (n[i - 1] === t[j - 1] ? 0 : 1));
    row = next;
  }
  return 1 - Math.min(...row) / n.length;
}

const NOT_NAME = {
  en: /\b(?:i|we|you|this|that|these|those|it|is|are|was|look|got|have|found|here|there|called|see|and|next|one|so|okay|ok|um|uh|like)\b/iu,
  ja: /これ|それ|この|その|あの|ある|です|ます|見て|ほら|次|えっと|を|(?:は|が|で|て)$/u,
};

/**
 * The name in the words she said. Gemini may shorten ("hair clip"), tidy up or translate; then her own words win.
 * → { name, features, how }: 'same' (those very words) · 'more' (hers, with words Gemini had cut off) · 'title' (she said
 *   what it is called) · 'near' (heard a little differently) · 'hers' (Gemini used other words) · '' (nothing to check against)
 */
export function nameAsSaid(name, raw, lang = 'en', features = []) {
  const r = check(name, raw, lang, features);
  return { ...r, name: plain(r.name) };
}
function check(name, raw, lang, features) {
  const given = tidy(name), text = tidy(raw);
  if (!text) return { name: given, features, how: '' };
  const talk = readTalk(text, lang), own = talk.kind === 'items' ? talk.items : [];
  const n = flat(given), f = flatMap(text);
  const keep = (to) => { const k = flat(to); return features.filter((x) => { const y = flat(x); return !y || n.includes(y) || !k.includes(y); }); };

  // she said what it is called: "the name is …", 「名前は…」
  const title = lang === 'ja' ? JP.title.map((r) => text.match(r)).find(Boolean) : text.match(EN.title);
  if (title && own.length === 1) { const to = own[0].name; return { name: to, features: flat(to) === n ? features : keep(to), how: 'title' }; }

  const i = n ? f.s.indexOf(n) : -1;
  if (i >= 0) {
    let [a] = f.at[i], b = f.at[i + n.length - 1][1];
    const letter = /[\p{Script=Latin}\d’]/u;
    const wordTo = (i, step) => { let k = 0; while (letter.test(text[i + (step > 0 ? 0 : -1)] || '')) { i += step; if (++k > 3) return -1; } return i; }; // "clip" → "clips"
    if (letter.test(text[a])) { const x = wordTo(a, -1); if (x >= 0) a = x; }
    if (letter.test(text[b - 1])) { const x = wordTo(b, 1); if (x >= 0) b = x; }
    let said = bare(text.slice(a, b));
    // words right before it that belong to the name: "pink strawberry hair clip", not "strawberry hair clip"
    const p = own.find((x) => flat(x.name).includes(n));
    if (p) {
      const pm = flatMap(p.name), at = pm.s.indexOf(n), before = at > 0 ? p.name.slice(0, pm.at[at][0]).trim() : '';
      if (before && !NOT_NAME[lang === 'ja' ? 'ja' : 'en'].test(before) && (lang === 'ja' ? before.length <= 10 : before.split(/\s+/).length <= 3)) said = bare(`${p.name.slice(0, pm.at[at][0])}${said}`);
    }
    if (flat(said) === n) return { name: given, features, how: 'same' }; // same words: Gemini's capitals are fine
    if (/^\p{Lu}\p{Ll}/u.test(said) && /^\p{Ll}/u.test(given)) said = said[0].toLowerCase() + said.slice(1); // only the start of the sentence
    return { name: said, features: keep(said), how: 'more' };
  }
  if (n.length >= 4 && closeness(given, text) >= 0.75) return { name: given, features, how: 'near' }; // heard a little differently: Gemini's spelling
  if (!own.length) return { name: given, features, how: '' };
  // other words altogether: take hers, from the product that fits these features best
  const score = (x) => features.reduce((s, y) => s + closeness(y, x.text), 0);
  const best = own.reduce((m, x) => (score(x) > score(m) ? x : m), own[0]);
  return { name: best.name, features: keep(best.name), how: 'hers' };
}

const STOP = new Set('a an the and or of it its is are was with there theres this that these those them i we have got has so um uh okay ok oh for in on to'.split(' '));
/** The words that carry meaning; for Japanese, pairs of letters. */
export function wordsOf(text, lang) {
  if (lang === 'ja') { const s = flat(text); return [...new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2)))]; }
  return [...new Set(tidy(text).toLowerCase().replace(/’/g, '').split(/[^\p{L}\d]+/u).filter((w) => w && !STOP.has(w) && !number(w)))];
}
