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
const hash = (...a) => crypto.createHash('sha1').update(a.join('\0')).digest('hex').slice(0, 10);
export function build() {
  const lines = [];
  for (const lang of ['ja', 'en']) for (const [id, [ja, en, say]] of Object.entries(LINES)) {
    const text = lang === 'ja' ? (say || ja) : en;
    lines.push({ id: `yoga/${lang}/${id}`, who: 'haru', voice: VOICE, text, displayText: lang === 'ja' ? ja : en, style: STYLE[lang], hash: hash(VOICE, text, STYLE[lang]) });
  }
  return lines;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const lines = build(), f = process.argv[2];
  if (f) { const m = JSON.parse(fs.readFileSync(f, 'utf8')); m.lines = [...m.lines.filter((l) => !l.id.startsWith('yoga/')), ...lines]; m.count = m.lines.length; fs.writeFileSync(f, JSON.stringify(m, null, 1) + '\n'); }
  console.log(`yoga: ${lines.length} lines`);
}
