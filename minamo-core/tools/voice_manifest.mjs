#!/usr/bin/env node
// tools/voice_manifest.mjs — 先生の ことばを、nexmax-academy の「Kotoba Town voices (Gemini Live)」が 読む 形に 書き出す。
//   node tools/voice_manifest.mjs [既存の manifest.json]   … 渡した manifest の 中の yoga/ だけを 入れかえる
import crypto from 'node:crypto'; import fs from 'node:fs';
import { LINES } from '../js/data/lines.js';
export const VOICE = 'Achernar';
const STYLE = {
  ja: 'ヨガの先生ハルとして、大人の女性の、やわらかく澄んだ声で、眠る前に話しかけるように静かに、ゆっくり、おだやかに話してください。',
  en: 'Speak as Haru, a yoga teacher: an adult woman with a soft, clear, warm voice. Quiet, slow and soothing, as if speaking to someone about to fall asleep.',
};
// 明るく 高い 声に なりやすかった 行（tools の F0 の 確認で 見つけた）。低めに と 念を おす
const CALM = new Set(['ja/a01', 'ja/a17', 'ja/a18', 'ja/b02', 'ja/b14', 'ja/c15', 'ja/l01', 'ja/l03', 'ja/l05', 'ja/t07', 'en/b05', 'ja/p70', 'ja/q60']);
// 同じ ことばを くり返した・途中で 切れた 行。数を 上げると 録り直す
const TAKE = { 'ja/q03': 1, 'ja/q90': 1, 'ja/pb2': 1, 'ja/p20': 1, 'ja/q23': 1, 'ja/q81': 1, 'ja/q97': 1, 'en/q96': 1, 'en/q08': 1, 'en/z03': 1, 'en/z91': 1, 'en/z92': 1, 'en/z21': 1, 'en/x00': 1, 'en/x50': 1 };
const LOW = { ja: 'とくにこの行は、いつもより低めの声で、息をまぜて、ささやくように落ち着いて。', en: 'For this line, keep the pitch low and even, almost a whisper.' };
const hash = (...a) => crypto.createHash('sha1').update(a.join('\0')).digest('hex').slice(0, 10);
export function build() {
  const lines = [];
  for (const lang of ['ja', 'en']) for (const [id, [ja, en, say]] of Object.entries(LINES)) {
    const text = lang === 'ja' ? (say || ja) : en, style = STYLE[lang] + (CALM.has(`${lang}/${id}`) ? LOW[lang] : '');
    lines.push({ id: `yoga/${lang}/${id}`, who: 'haru', voice: VOICE, text, displayText: lang === 'ja' ? ja : en, style, hash: hash(VOICE, text, style, ...(TAKE[`${lang}/${id}`] ? [String(TAKE[`${lang}/${id}`])] : [])) });
  }
  return lines;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const lines = build(), f = process.argv[2];
  if (f) { const m = JSON.parse(fs.readFileSync(f, 'utf8')); m.lines = [...m.lines.filter((l) => !l.id.startsWith('yoga/')), ...lines]; m.count = m.lines.length; fs.writeFileSync(f, JSON.stringify(m, null, 1) + '\n'); }
  console.log(`yoga: ${lines.length} lines`);
}
