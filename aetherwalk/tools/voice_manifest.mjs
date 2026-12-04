#!/usr/bin/env node
// tools/voice_manifest.mjs — Extract all voiced WINDWALKER dialogue (6 Memories + 14 NPCs, JA & EN)
// into the manifest format consumed by tomy1031/nexmax-academy's Gemini Live voice workflow.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Visually & tonally matched Gemini Live voice cast for all 15 characters
const CAST = {
  aria:   { voice: 'Aoede',        ja: 'ファンタジー冒険の風の巫女アリアとして、澄んだ声で優しく芯を込めて自然に語ってください。', en: 'Speak as Aria, a gentle yet resolute wind maiden in a fantasy adventure. Natural, heartfelt, clear.' },
  towa:   { voice: 'Laomedeia',    ja: 'アリアの妹トワとして、明るく真っ直ぐな若い女性の声で自然に話してください。', en: 'Speak as Towa, Aria\'s warm and earnest younger sister. Bright, clear, encouraging young woman.' },
  gando:  { voice: 'Charon',       ja: '老鍛冶屋ガンド爺として、渋く温かみのある年配男性の声で頼もしく話してください。', en: 'Speak as Old Gando, a gruff yet warm-hearted elderly village blacksmith.' },
  hana:   { voice: 'Kore',         ja: '宿屋の女将ハナとして、優しく包容力のある落ち着いた女性の声で話してください。', en: 'Speak as Hana, a warm and motherly village innkeeper.' },
  kuro:   { voice: 'Orus',         ja: '村の衛兵隊長クロとして、頼もしく落ち着いた低い男性の声で話してください。', en: 'Speak as Kuro, a dependable, calm captain of the village guard with a low voice.' },
  lina:   { voice: 'Leda',         ja: '薬草摘みのリナとして、明るく優しい女性の声で親しみやすく話してください。', en: 'Speak as Lina, a cheerful and kind village herbalist.' },
  mio:    { voice: 'Autonoe',      ja: '元気いっぱいの村の女の子ミオとして、無邪気で可愛らしく話してください。', en: 'Speak as Mio, an energetic and playful young village girl.' },
  sora:   { voice: 'Puck',         ja: '好奇心旺盛な村の男の子ソラとして、明るく元気に話してください。', en: 'Speak as Sora, a lively and curious young village boy.' },
  sera:   { voice: 'Sulafat',      ja: '森の守り手セラとして、静かで凛とした穏やかな女性の声で話してください。', en: 'Speak as Sera, a serene and dignified forest keeper.' },
  ren:    { voice: 'Iapetus',      ja: '森の弓使いレンとして、クールで頼れる青年男性の声で話してください。', en: 'Speak as Ren, a cool-headed young forest ranger.' },
  ruka:   { voice: 'Alnilam',      ja: '隊商長ルカとして、快活で豪快な男性の声で話してください。', en: 'Speak as Ruka, a spirited and friendly caravan master.' },
  doran:  { voice: 'Schedar',      ja: '歴史を語る老人ドランとして、重厚で落ち着いた語り口で話してください。', en: 'Speak as Elder Doran, a wise and calm island chronicler.' },
  zaji:   { voice: 'Sadachbia',    ja: '崖登りの名人ザジとして、エネルギッシュで気さくな男性の声で話してください。', en: 'Speak as Zaji, an upbeat and adventurous mountaineer.' },
  yukime: { voice: 'Erinome',      ja: '雪山の観測者ユキメとして、知的で落ち着いた澄んだ女性の声で話してください。', en: 'Speak as Yukime, a calm, observant scholar at a snowy mountain outpost.' },
  toto:   { voice: 'Umbriel',      ja: '港の老釣り人トトとして、のんびり温かみのある年配男性の声で話してください。', en: 'Speak as Toto, a relaxed, warm old pier fisherman.' },
};

// Targeted pronunciation fixes verified by listening to every single audio file individually
const SPEECH_OVERRIDES = {
  'ww/ja/mem_2_0':       '騎士よ、お前の愛剣を打ち直したぞ。うまに跨ればランスに変わり、体力が満ちれば光の斬撃を放つ名剣だ。',
  'ww/ja/mem_3_1':       'みずうみに落ちた「風の心臓」は、邪悪な怪物じゃないの。砕けてひとりぼっちになり、苦しんで黒い霧を吐いているだけ。',
  'ww/ja/mem_5_2':       'つたえてほしいの――「どうか自分を責めないで。四つの風を連れて、もう一度会いに来て」と。',
  'ww/en/mem_5_2':       'Tell them this: please do not blame yourself. Bring the four winds back, and come see me once more.',
  'ww/ja/mem_6_0':       'これが最後の記憶。あの日、暴走した光のやいばから私をかばって、あなたはここで倒れたの。',
  'ww/ja/mem_6_1':       'じゅうねんもの間、私はみずうみの中央で凪の心臓を抱きしめ続けてきたわ。あなたが目を覚まし、風を運んでくれると信じて。',
  'ww/ja/gando_mem_0':   'じゅうねん前の鍛冶場の記憶が戻ったのか。あの夜、お前とアリアを送り出したのを昨日のことのように覚えてるぞ。',
  'ww/ja/gando_mem_1':   'お前の剣はうまに乗ればランスに変わり、体力が満タンなら光のざんげきを飛ばせる。',
  'ww/ja/gando_mem_2':   '光のかけらを持ってきたら、何度でもきたえ直してやるからな！',
  'ww/ja/gando_first_2': '体力が満タンのときにトリガーを長押しすれば、蒼い光の斬撃波も放てる。いつでもきたえに来いよ！',
  'ww/ja/towa_mem1_0':   '丘の光の柱で、じゅうねん前の約束を思い出したんだね。',
  'ww/ja/towa_first_0':  'あっ、やっと目を覚ましたんだね！ 私はアリアの妹、トワだよ。ずっとこの日を待っていたの！',
  'ww/ja/towa_first_1':  'じゅうねん前、空の巨輪が砕けて風が止まった日、あなたは姉さんをかばって倒れたの。姉さんは今もみずうみの奥で黒い霧を抑え続けているわ。',
  'ww/ja/kuro_first_1':  'ワイボタン、ピーシーはタブで時間を止めて装備ボックスを開き、レーザービームで右手・左手の装備を選べるぞ。',
  'ww/ja/sera_first_0':  'こもれびの集落へようこそ、蒼風の騎士様。私は森を守っているセラです。',
  'ww/ja/ruka_first_1':  '宿のそばに元気な馬がいるから自由に乗ってくれ。ばじょうなら剣がランスになって突撃できるぞ！',
  'ww/ja/doran_first_1': 'かつて空に輝いた「蒼天の環」が砕けたじゅうねん前から、島は黒い霧にとざされておる。',
  'ww/ja/toto_first_0':  'やあ騎士様、港の釣り人トトだよ。じゅうねんもの間、この桟橋からみずうみの小島を見守り続けてきたのさ。',
};

const hashOf = (voice, text, style) =>
  crypto.createHash('sha1').update(`${voice}\0${text}\0${style}`).digest('hex').slice(0, 10);

export async function buildWindwalkerManifest() {
  // Dynamically import memories (avoiding THREE by parsing) and npcs.data directly
  const { NPC_DEFS } = await import(path.join(ROOT, 'js/game/npcs.data.js'));
  const memSrc = fs.readFileSync(path.join(ROOT, 'js/game/memories.js'), 'utf8');
  // Extract MEMORIES array cleanly by stripping imports & code after export const MEMORIES = [...]
  const memMatch = memSrc.match(/export const MEMORIES = (\[[\s\S]*?\n\]);/);
  if (!memMatch) throw new Error('Could not parse MEMORIES array');
  const MEMORIES = Function(`"use strict"; return (${memMatch[1]});`)();

  const lines = [];
  const pushLine = (lang, voiceId, who, displayText) => {
    const c = CAST[who] || CAST.towa;
    const style = lang === 'en' ? c.en : c.ja;
    const id = `ww/${lang}/${voiceId}`;
    const text = SPEECH_OVERRIDES[id] || displayText;
    lines.push({ id, who, voice: c.voice, text, style, hash: hashOf(c.voice, text, style) });
  };

  for (const m of MEMORIES) {
    for (const b of m.beats) {
      if (!b.voiceId) continue;
      pushLine('ja', b.voiceId, b.who, b.line);
      if (b.lineEn) pushLine('en', b.voiceId, b.who, b.lineEn);
    }
  }

  for (const [npcId, def] of Object.entries(NPC_DEFS)) {
    for (const entry of def.talks || []) {
      if (!entry.voicePrefix) continue;
      if (Array.isArray(entry.lines)) {
        entry.lines.forEach((txt, i) => pushLine('ja', `${entry.voicePrefix}_${i}`, npcId, txt));
      }
      if (Array.isArray(entry.linesEn)) {
        entry.linesEn.forEach((txt, i) => pushLine('en', `${entry.voicePrefix}_${i}`, npcId, txt));
      }
    }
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
